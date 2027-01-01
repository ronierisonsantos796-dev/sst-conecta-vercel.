// Preventive controls and encrypted, short-retention operational snapshots.
import {createHash,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {requestCompany} from './tenant.mjs';
export const SECTORS=['Produção','Manutenção','Expedição','Administrativo','Logística','Outro','Geral / empresa'];
export const CHECK_ITEMS=['Organização e circulação','Máquinas e proteções','Instalações elétricas','Sinalização e saídas','Condições ambientais','Procedimentos e proteção'];
export const CHECK_RESULTS=['Conforme','Não conforme','Não se aplica'];
export const PREVENTION_GROUPS=['inspections','nonconformities','cipa'];
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const text=(s,max=500)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const bad=()=>Object.assign(Error('Preencha os campos obrigatórios e confira a situação do registro.'),{status:400});
export function validatePreventive(g,v){
 if(!PREVENTION_GROUPS.includes(g))return;
 if(!text(v.title,150)||!SECTORS.includes(v.sector)||!text(v.owner,150)||!validDate(v.eventDate)||!text(v.description,1000))throw bad();
 if(g==='inspections'){
  if(CHECK_ITEMS.some((_,i)=>!CHECK_RESULTS.includes(v['item'+i]))||!['Planejada','Realizada'].includes(v.status)||(v.status==='Realizada'&&CHECK_ITEMS.every((_,i)=>v['item'+i]==='Não se aplica')))throw bad();
 }
 if(g==='nonconformities'){
  if(!['Alta','Média','Baixa'].includes(v.priority)||!['Aberto','Em andamento','Concluído'].includes(v.status)||!validDate(v.due)||v.due<v.eventDate||!['','inspections'].includes(v.sourceGroup)||typeof v.sourceId!=='string'||!!v.sourceGroup!==!!v.sourceId||v.sourceId.length>100)throw bad();
  if(v.status==='Concluído'&&(!validDate(v.closedOn)||v.closedOn<v.eventDate||v.closedOn>day()||!text(v.verification,1000)))throw bad();
  if(v.status!=='Concluído'&&(v.closedOn||v.verification))throw bad();
 }
 if(g==='cipa'&&(!['Reunião','Ata','Mandato','Ação preventiva','Eleição'].includes(v.type)||!['Planejado','Realizado','Em andamento'].includes(v.status)||(v.due!==''&&(!validDate(v.due)||v.due<v.eventDate))))throw bad();
}
const day=(now=Date.now())=>new Date(now).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
export function preventiveMetrics(d,now=new Date()){
 const arr=g=>Array.isArray(d?.[g])?d[g]:[],ins=arr('inspections'),nc=arr('nonconformities'),cipa=arr('cipa'),done=ins.filter(x=>x.status==='Realizada'),open=nc.filter(x=>x.status!=='Concluído'),today=day(now);
 const checks=done.flatMap(x=>CHECK_ITEMS.map((_,i)=>x['item'+i])).filter(x=>x==='Conforme'||x==='Não conforme'),conform=checks.filter(x=>x==='Conforme').length;
 const docs=arr('documents'),due=x=>validDate(x)&&x>=today&&x<=day(+new Date(today+'T12:00:00Z')+30*86400000),training=arr('trainings');
 return {inspections:ins.length,inspectionsDone:done.length,checks:checks.length,conform,conformityRate:checks.length?Math.round(100*conform/checks.length):null,nonconformities:nc.length,ncOpen:open.length,ncOverdue:open.filter(x=>x.due<today).length,ncCritical:open.filter(x=>x.priority==='Alta').length,cipaPending:cipa.filter(x=>x.status!=='Realizado').length,asoDue:docs.filter(x=>x.type==='ASO'&&due(x.validUntil)).length,trainingDue:training.filter(x=>due(x.validUntil)).length,attendance:arr('attendance').length};
}
// Snapshots are limited to operational metadata and photos, not private chats,
// medical files, confidential or psychosocial reports. Same Redis: not a disaster backup.
const BACKUP_GROUPS=['risks','incidents','trainings','employees','documents','actions','company','inspections','nonconformities','cipa','attendance'];
const master=env=>[env.SST_SESSION_SECRET,env.UPSTASH_REDIS_REST_TOKEN,env.KV_REST_API_TOKEN].find(x=>typeof x==='string'&&x.length>=32);
const backupKey=(env,d)=>{const secret=master(env);if(!secret)throw Error('Proteção das cópias não configurada.');return createHash('sha256').update('sst-snapshot-v1\0'+requestCompany()+'\0'+d+'\0'+secret).digest()};
const slot=d=>'operational-snapshot-v1:'+d;
export function backupDates(now=Date.now()){return Array.from({length:7},(_,i)=>day(now-i*86400000))}
export async function captureOperational(store,state,env,now=Date.now()){
 const d=day(now),key=slot(d);if(await store.getRevision(key))return true;
 const value={schema:'sst-conecta-operacional-v1',createdAt:new Date(now).toISOString(),records:Object.fromEntries(BACKUP_GROUPS.map(g=>[g,Array.isArray(state[g])?state[g]:[]]))};
 const raw=Buffer.from(JSON.stringify(value));if(raw.length>3_200_000)return false;
 const compressed=gzipSync(raw);if(compressed.length>1_800_000)return false;
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',backupKey(env,d),iv);cipher.setAAD(Buffer.from(requestCompany()+'|'+d));
 const sealed=Buffer.concat([cipher.update(compressed),cipher.final()]);
 const saved=await store.setJSON(key,{date:d,createdAt:value.createdAt,iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:sealed.toString('base64')},{onlyIfNew:true,ttlSeconds:7*86400});return saved.modified||!!await store.getRevision(key);
}
export async function listOperational(store,now=Date.now()){const dates=backupDates(now),found=await Promise.all(dates.map(d=>store.getRevision(slot(d))));return dates.filter((_,i)=>found[i]);}
export async function readOperational(store,env,d,now=Date.now()){
 if(!backupDates(now).includes(d))throw Object.assign(Error('Data de cópia inválida.'),{status:400});
 const stored=(await store.getWithMetadata(slot(d)))?.data;if(!stored||stored.date!==d)throw Object.assign(Error('Cópia indisponível.'),{status:404});
 try{const cipher=createDecipheriv('aes-256-gcm',backupKey(env,d),Buffer.from(stored.iv,'base64'));cipher.setAAD(Buffer.from(requestCompany()+'|'+d));cipher.setAuthTag(Buffer.from(stored.tag,'base64'));const raw=gunzipSync(Buffer.concat([cipher.update(Buffer.from(stored.ciphertext,'base64')),cipher.final()]),{maxOutputLength:3_200_000});const snapshot=JSON.parse(raw.toString('utf8'));if(snapshot?.schema!=='sst-conecta-operacional-v1'||!Number.isFinite(Date.parse(snapshot.createdAt))||day(Date.parse(snapshot.createdAt))!==d||!snapshot.records||Object.keys(snapshot.records).length!==BACKUP_GROUPS.length||!BACKUP_GROUPS.every(g=>Array.isArray(snapshot.records[g])))throw Error('Formato inválido');return snapshot}catch{throw Object.assign(Error('Não foi possível abrir a cópia protegida. Confira o segredo do servidor.'),{status:409})}
}
