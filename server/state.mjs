import {createHash,randomUUID} from 'node:crypto';
import {validatePreventive,captureOperational,listOperational,readOperational,PREVENTION_GROUPS} from './final-features.mjs';
import {PART_OPERATIONS,processParticipation} from './participation-api.mjs';
import {checkRole,codesConfigured,safeEqual,issueSession,individualIdentity,individualFollowToken} from './access.mjs';
import {FOLLOW_WRITES,registerFollowups,managerFollowups,ownFollowups,prepareFollowup,ownerHash} from './followups.mjs';
import {PUSH_OPERATIONS,processPush,sendFollowPush} from './webpush.mjs';
import {reportMetrics,filterReportData,normalizeReportFilter,CHANNEL_CATEGORIES,CHANNEL_STATUSES} from './metrics.mjs';
export const GROUPS=['risks','incidents','wellbeing','psych','surveys','epis','trainings','confidential','documents','employees','actions','company','inspections','nonconformities','cipa','attendance'];
const ALL=[...GROUPS,'history'],general=r=>r==='CEO'||r==='Profissional de SST';
export const empty=()=>Object.fromEntries(ALL.map(g=>[g,[]]));
const norm=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
export function visible(data,role){
 if(role==='CEO')return {...empty(),company:Array.isArray(data.company)?data.company:[],metrics:reportMetrics(data,new Date(),'strategic')};
 if(role==='Profissional de SST')return {...Object.fromEntries(ALL.map(g=>[g,Array.isArray(data[g])?data[g]:[]])),epis:[],audit:Array.isArray(data._audit)?data._audit:[],history:(data.history||[]).filter(h=>h.group!=='epis'),followups:managerFollowups(data,role)};
 const allowed=role==='RH'?['wellbeing','psych','surveys','confidential']:[];
 return {...Object.fromEntries(ALL.map(g=>[g,g==='company'?(Array.isArray(data.company)?data.company:[]):allowed.includes(g)?data[g]:[]])),...(role==='RH'?{followups:managerFollowups(data,role)}:{})};
}
function canWrite(role,g){if(g==='epis'||g==='attendance')return false;return role==='Profissional de SST'||role==='RH'&&['wellbeing','psych','surveys','confidential'].includes(g)||role==='Colaborador'&&['risks','incidents','wellbeing','psych','surveys','confidential'].includes(g)}
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const DOC_TYPES=['ASO','Certificado de treinamento','Documento de SST','Outro'];
const INV_FIELDS=['investigationStatus','investigationFacts','investigationEvidence','investigationFactors','investigationActions','investigationOwner','investigationDue','investigationVerification'];
const validDate=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s};
const required=(v,keys)=>keys.every(k=>typeof v[k]==='string'&&v[k].trim());
const normalizeState=original=>({...original,...Object.fromEntries(ALL.map(g=>[g,Array.isArray(original?.[g])?original[g]:[]]))});
const PROOF_LIMIT=20_000_000,PROOF_CHUNK=1_000_000,PROOF_KEYS=['proofId','proofName','proofMime','proofBytes'];
const proofMeta=d=>PROOF_KEYS.map(k=>d?.[k]??null);
const proofKey=(id,p)=>'training-proof:'+createHash('sha256').update(JSON.stringify([id,p])).digest('hex');
const proofType=bytes=>bytes.subarray(0,5).toString('ascii')==='%PDF-'?'application/pdf':bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'image/jpeg':bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'image/png':'';
function checkProofMeta(d){
 if(d.receivedOn!==undefined&&d.receivedOn!==''&&(d.type!=='Certificado de treinamento'||!validDate(d.receivedOn)))throw fail('Data de recebimento inválida.');
 if(!PROOF_KEYS.some(k=>Object.hasOwn(d,k)))return;
 if(!DOC_TYPES.includes(d.type)||!['Colaborador','Empresa'].includes(d.scope)||typeof d.proofId!=='string'||!/^[a-f0-9]{64}$/.test(d.proofId)||typeof d.proofName!=='string'||!d.proofName.trim()||d.proofName.length>120||/[\\/:*?"<>|\x00-\x1f\x7f]/.test(d.proofName)||!['application/pdf','image/jpeg','image/png'].includes(d.proofMime)||!Number.isInteger(d.proofBytes)||d.proofBytes<1||d.proofBytes>PROOF_LIMIT)throw fail('Metadados de comprovante inválidos.');
 if(!d.proofName.toLowerCase().endsWith(d.proofMime==='application/pdf'?'.pdf':d.proofMime==='image/jpeg'?'.jpg':'.png'))throw fail('Extensão do comprovante inválida.');
}
const validProofRef=(id,proofId)=>typeof id==='string'&&id.length>0&&id.length<=100&&typeof proofId==='string'&&/^[a-f0-9]{64}$/.test(proofId);
const chunkKey=(id,p,i,staged=false)=>proofKey(id,p)+(staged?':tmp:':':chunk:')+i;
const chunkCount=n=>Math.ceil(n/PROOF_CHUNK);
function chunkBytes(base64,expected){
 if(typeof base64!=='string'||base64.length>Math.ceil(PROOF_CHUNK/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))throw fail('Parte do arquivo inválida.');
 const bytes=Buffer.from(base64,'base64');
 if(bytes.length!==expected||bytes.toString('base64')!==base64)throw fail('Parte do arquivo inválida.');
 return bytes;
}
async function stageProofChunk(store,b){
 if(b.role!=='Profissional de SST')throw fail('Acesso exclusivo do perfil SST.',403);
 const {documentId,proofId,proofBytes,index,base64}=b;
 if(!validProofRef(documentId,proofId)||!Number.isInteger(proofBytes)||proofBytes<=PROOF_CHUNK||proofBytes>PROOF_LIMIT||!Number.isInteger(index)||index<0||index>=chunkCount(proofBytes))throw fail('Envio de comprovante inválido.');
 chunkBytes(base64,Math.min(PROOF_CHUNK,proofBytes-index*PROOF_CHUNK));
 const key=chunkKey(documentId,proofId,index,true),value={proofBytes,index,base64};
 const saved=await store.setJSON(key,value,{onlyIfNew:true,ttlSeconds:3600});
 if(!saved.modified){const old=await store.getWithMetadata(key);if(JSON.stringify(old?.data)!==JSON.stringify(value))throw fail('Parte já enviada com dados diferentes.',409)}
 return json(200,{ok:true,index});
}
async function runChunkBatch(n,fn){
 // Limita conexões simultâneas ao Redis; não carrega o banco inteiro em uma única resposta.
 for(let i=0;i<n;i+=4)await Promise.all(Array.from({length:Math.min(4,n-i)},(_,j)=>fn(i+j)));
}
async function storeChunkedProof(store,d,u){
 if(d.proofBytes<=PROOF_CHUNK||u.chunks!==chunkCount(d.proofBytes)||u.base64!==undefined)throw fail('Envio de comprovante inválido.');
 const key=proofKey(d.id,d.proofId),meta=proofMeta(d),value={documentId:d.id,proofId:d.proofId,meta,chunks:u.chunks};
 const prior=await store.getWithMetadata(key);
 if(prior){if(JSON.stringify(prior.data)!==JSON.stringify(value))throw fail('Comprovante já existe com conteúdo diferente.',409);return}
 // Valida todas as partes antes de gravar a referência definitiva.
 const parts=new Array(u.chunks);
 await runChunkBatch(u.chunks,async i=>{
  const temp=await store.getWithMetadata(chunkKey(d.id,d.proofId,i,true)),v=temp?.data;
  if(!v||v.proofBytes!==d.proofBytes||v.index!==i)throw fail('Envio incompleto. Selecione o comprovante novamente.',409);
  const bytes=chunkBytes(v.base64,Math.min(PROOF_CHUNK,d.proofBytes-i*PROOF_CHUNK));
  if(i===0&&proofType(bytes)!==d.proofMime)throw fail('PDF, JPG ou PNG inválido.');
  parts[i]=v;
 });
 await runChunkBatch(u.chunks,async i=>{
  const k=chunkKey(d.id,d.proofId,i),v=parts[i],saved=await store.setJSON(k,v,{onlyIfNew:true});
  if(!saved.modified){const existing=await store.getWithMetadata(k);if(JSON.stringify(existing?.data)!==JSON.stringify(v))throw fail('Parte definitiva conflitante.',409)}
 });
 const saved=await store.setJSON(key,value,{onlyIfNew:true});
 if(!saved.modified){const old=await store.getWithMetadata(key);if(JSON.stringify(old?.data)!==JSON.stringify(value))throw fail('Comprovante já existe com conteúdo diferente.',409)}
}
async function storeNewProof(store,original,next,b){
 // Não se aceita referência a arquivo que não foi enviado junto da alteração.
 const oldDocs=new Map(original.documents.map(d=>[d.id,d]));
 for(const d of next.documents){const old=oldDocs.get(d.id);if(d.proofId&&old?.proofId===d.proofId&&(old.employeeId!==d.employeeId||old.scope!==d.scope))throw fail('Retire ou substitua o comprovante ao mudar o titular.');}
 const added=next.documents.filter(d=>d.proofId&&JSON.stringify(proofMeta(d))!==JSON.stringify(proofMeta(oldDocs.get(d.id))));
 const u=b.proofUpload;
 if(!added.length&&!u)return;
 const repeated=!added.length&&u?next.documents.find(d=>d.id===u.documentId&&d.proofId===u.proofId):null;
 if((added.length!==1&&!repeated)||!u||b.role!=='Profissional de SST'||b.operation!=='record-change')throw fail('Envie o comprovante junto ao documento.',400);
 const d=added[0]||repeated;
 if(u.documentId!==d.id||u.proofId!==d.proofId)throw fail('Comprovante sem vínculo válido.');
 if(u.chunked===true)return await storeChunkedProof(store,d,u);
 if(typeof u.base64!=='string'||u.base64.length>Math.ceil(PROOF_CHUNK/3)*4||! /^[A-Za-z0-9+/]+={0,2}$/.test(u.base64))throw fail('Comprovante inválido ou muito grande.',400);
 const bytes=Buffer.from(u.base64,'base64');
 if(bytes.length!==d.proofBytes||bytes.length>PROOF_CHUNK||bytes.toString('base64')!==u.base64||proofType(bytes)!==d.proofMime)throw fail('Use o envio em partes para arquivos maiores.',400);
 const key=proofKey(d.id,d.proofId),value={documentId:d.id,proofId:d.proofId,meta:proofMeta(d),base64:u.base64};
 const saved=await store.setJSON(key,value,{onlyIfNew:true});
 // Uma tentativa repetida com o mesmo identificador só é permitida se os bytes forem idênticos.
 if(!saved.modified){const old=await store.getWithMetadata(key);if(JSON.stringify(old?.data)!==JSON.stringify(value))throw fail('Comprovante já existe com conteúdo diferente.',409)}
}
async function readProof(store,key,b){
 if(b.role!=='Profissional de SST')throw fail('Acesso exclusivo do perfil SST.',403);
 const state=await store.getWithMetadata(key),doc=state?.data?.documents?.find(d=>d.id===b.documentId&&d.proofId&&d.proofId===b.proofId);
 if(!doc)throw fail('Comprovante indisponível.',404);
 const blob=await store.getWithMetadata(proofKey(doc.id,doc.proofId));
 if(!blob?.data||JSON.stringify(blob.data.meta)!==JSON.stringify(proofMeta(doc)))throw fail('Arquivo indisponível no armazenamento.',404);
 if(blob.data.chunks){
  if(blob.data.chunks!==chunkCount(doc.proofBytes))throw fail('Comprovante inválido.',404);
  if(b.operation==='proof-read')return json(200,{chunks:blob.data.chunks,bytes:doc.proofBytes});
  const i=b.index;
  if(!Number.isInteger(i)||i<0||i>=blob.data.chunks)throw fail('Parte inválida.');
  const chunk=await store.getWithMetadata(chunkKey(doc.id,doc.proofId,i)),v=chunk?.data;
  if(!v||v.proofBytes!==doc.proofBytes||v.index!==i)throw fail('Parte indisponível.',404);
  chunkBytes(v.base64,Math.min(PROOF_CHUNK,doc.proofBytes-i*PROOF_CHUNK));
  return json(200,{base64:v.base64,index:i});
 }
 if(b.operation==='proof-read-chunk')throw fail('Comprovante não dividido.');
 return json(200,{base64:blob.data.base64});
}
export async function documentForAnalysis(store,documentId,proofId){
 const state=await store.getWithMetadata('registros-v6'),doc=state?.data?.documents?.find(d=>d.id===documentId&&d.proofId===proofId);
 if(!doc||!validProofRef(documentId,proofId))throw fail('Documento não encontrado.',404);
 if(doc.proofBytes>10_000_000)throw fail('A análise por IA aceita arquivos de até 10 MB. O anexo original permanece salvo.',413);
 const blob=await store.getWithMetadata(proofKey(doc.id,doc.proofId));
 if(!blob?.data||JSON.stringify(blob.data.meta)!==JSON.stringify(proofMeta(doc)))throw fail('Arquivo indisponível.',404);
 let bytes;
 if(blob.data.chunks){
  if(blob.data.chunks!==chunkCount(doc.proofBytes))throw fail('Arquivo inválido.',404);
  const chunks=new Array(blob.data.chunks);
  await runChunkBatch(chunks.length,async i=>{
   const part=await store.getWithMetadata(chunkKey(doc.id,doc.proofId,i));const v=part?.data;
   if(!v||v.index!==i||v.proofBytes!==doc.proofBytes)throw fail('Arquivo incompleto.',404);
   chunks[i]=chunkBytes(v.base64,Math.min(PROOF_CHUNK,doc.proofBytes-i*PROOF_CHUNK));
  });
  bytes=Buffer.concat(chunks);
 }else bytes=Buffer.from(blob.data.base64,'base64');
 if(bytes.length!==doc.proofBytes||proofType(bytes)!==doc.proofMime)throw fail('Arquivo inválido.',404);
 return {mime:doc.proofMime,filename:doc.proofName,base64:bytes.toString('base64')};
}
const shape={inspections:['title','sector','owner','eventDate','description','status','photo','item0','item1','item2','item3','item4','item5'],nonconformities:['title','sector','owner','eventDate','description','priority','status','due','sourceGroup','sourceId','closedOn','verification','photo'],cipa:['title','sector','owner','eventDate','description','type','status','due'],attendance:['trainingId','login','name','title','trainingDate','type','confirmedAt'],actions:['what','why','where','when','who','how','cost','sector','priority','status','sourceGroup','sourceId','completedOn','verification'],company:['name','logo'],employees:['name','registration','jobTitle','sector','status','hired','whatsapp','email'],documents:['type','title','reference','sector','issued','validUntil','owner','note','scope','employeeId','receivedOn','proofId','proofName','proofMime','proofBytes'],risks:['description','sector','category','priority','immediate','photo','status'],incidents:['type','description','sector','occurred','severity','immediate','photo',...INV_FIELDS],wellbeing:['sector','mood','note'],psych:['topic','level'],surveys:['answers'],epis:['type','item','ca','quantity','sector','destination','replaceDate','note'],trainings:['type','title','sector','planned','participants','status','hours','validUntil','note'],confidential:['category','description','status'],history:['recordId','group','text','role']};
function validate(g,v){if(!v||typeof v!=='object'||Array.isArray(v)||typeof v.id!=='string'||!v.id||v.id.length>100||typeof v.date!=='string'||v.date.length>50)throw fail('Registro inválido.');for(const [k,x] of Object.entries(v)){if(!['id','date',...shape[g]].includes(k))throw fail('Campo de registro inválido.');if(k==='answers'){if(!Array.isArray(x)||x.length!==6||x.some(a=>!Number.isInteger(a)||a<1||a>4))throw fail('Questionário inválido.');continue}if(typeof x!=='string'&&typeof x!=='number')throw fail('Valor inválido.');if(k==='logo'&&g==='company'){if(typeof x!=='string'||x.length>180000||x!==''&&!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x))throw fail('Logotipo inválido.')}else if(k==='photo'){if(typeof x!=='string'||x.length>850000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x))throw fail('Fotografia inválida ou muito grande.')}else if(String(x).length>1000)throw fail('Campo muito longo.')}
 validatePreventive(g,v);
 if(g==='company'&&(v.id!=='company-profile'||typeof v.name!=='string'||!v.name.trim()||v.name.length>80||typeof v.logo!=='string'||v.logo&&(!Buffer.from(v.logo.split(',')[1]||'','base64').subarray(0,3).equals(Buffer.from([255,216,255])))))throw fail('Identidade empresarial inválida.');
 if(g==='actions'){
  if(!required(v,['what','why','where','who','how'])||!validDate(v.when)||!['Baixa','Média','Alta'].includes(v.priority)||!['Aberto','Em andamento','Concluído'].includes(v.status)||!['Produção','Manutenção','Expedição','Administrativo','Logística','Outro','Geral / empresa'].includes(v.sector)||typeof v.cost!=='string'||!v.cost.trim()||!['','risks','incidents','inspections','nonconformities'].includes(v.sourceGroup)||typeof v.sourceId!=='string'||(!!v.sourceGroup!==!!v.sourceId)||v.sourceId.length>100)throw fail('Plano de ação inválido: preencha os sete campos 5W2H.');
  if(v.status==='Concluído'&&(!validDate(v.completedOn)||v.completedOn>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})||!required(v,['verification'])))throw fail('Informe a data de conclusão e a evidência de acompanhamento.');
  if(v.status!=='Concluído'&&(v.completedOn||v.verification))throw fail('Conclusão incompatível com a situação.');
 }
 if(g==='employees'&&((v.whatsapp&&(!/^[+0-9() .-]+$/.test(v.whatsapp)||!/^\d{10,15}$/.test(v.whatsapp.replace(/\D/g,''))))||(v.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email))))throw fail('Contato inválido.');
 if(g==='employees'&&(!required(v,['name','jobTitle'])||v.name.length>100||v.jobTitle.length>100||!['Produção','Manutenção','Expedição','Administrativo','Logística','Outro'].includes(v.sector)||!['Ativo','Inativo'].includes(v.status)||(v.hired&&!validDate(v.hired))))throw fail('Cadastro de colaborador inválido.');
 if(g==='documents'&&(!required(v,['title','reference','owner'])||!DOC_TYPES.includes(v.type)||!['Produção','Manutenção','Expedição','Administrativo','Logística','Outro','Geral / empresa'].includes(v.sector)||!validDate(v.issued)||!validDate(v.validUntil)||v.validUntil<v.issued))throw fail('Documento inválido: confira a categoria, referência, responsável e datas.');
 if(g==='documents'&&(!['Colaborador','Empresa'].includes(v.scope)||v.scope==='Empresa'&&(['ASO','Certificado de treinamento'].includes(v.type)||v.employeeId)||v.scope==='Colaborador'&&(typeof v.employeeId!=='string'||!v.employeeId||v.employeeId.length>100)))throw fail('Selecione um titular válido para o documento.');
 if(g==='documents')checkProofMeta(v);
 if(g==='incidents'&&INV_FIELDS.some(k=>Object.hasOwn(v,k))){
  if(!['Em investigação','Ações planejadas','Em acompanhamento','Concluída'].includes(v.investigationStatus)||!required(v,['investigationFacts','investigationFactors','investigationActions','investigationOwner'])||!validDate(v.investigationDue)||v.investigationStatus==='Concluída'&&!required(v,['investigationVerification']))throw fail('Investigação incompleta ou inválida.');
  if(INV_FIELDS.some(k=>Object.hasOwn(v,k)&&typeof v[k]!=='string'))throw fail('Campo de investigação inválido.');
 }
 if(g==='confidential'&&(!CHANNEL_CATEGORIES.includes(v.category)||typeof v.description!=='string'||!v.description.trim()||v.description.length>500||!CHANNEL_STATUSES.includes(v.status)))throw fail('Relato inválido.');
 if(g==='surveys'&&!Array.isArray(v.answers))throw fail('Questionário incompleto.');
 if(g==='epis'&&(!['Entrada','Entrega'].includes(v.type)||!Number.isInteger(Number(v.quantity))||Number(v.quantity)<1))throw fail('Movimentação de EPI inválida.');
 if(g==='trainings'&&(!Number.isInteger(Number(v.participants))||Number(v.participants)<0))throw fail('Participações inválidas.');
}
export function applyChanges(original,changes,role){if(!Array.isArray(changes)||changes.length>12||!changes.length)throw fail('Alterações inválidas.');const data=structuredClone(normalizeState(original));for(const ch of changes){const g=ch?.group,v=ch?.value;if(!ALL.includes(g))throw fail('Módulo inválido.');if(g==='epis'||g==='attendance'||g==='history'&&['epis','attendance'].includes(v?.group))throw fail('Módulo desativado.',403);if(['documents','employees'].includes(g)&&role!=='Profissional de SST')throw fail('Módulo exclusivo do perfil SST.',403);if(g==='incidents'&&role!=='Profissional de SST'&&INV_FIELDS.some(k=>Object.hasOwn(v||{},k)))throw fail('Investigação exclusiva do perfil SST.',403);validate(g,v);
 if(g==='history'){if(v.group==='confidential')throw fail('Histórico de relatos não permitido.',403);if(role==='CEO'||(role!=='Profissional de SST'&&!canWrite(role,v.group))||ch.before||v.role!==role)throw fail('Alteração de histórico não autorizada.',403);if(!data[v.group]?.some(r=>r.id===v.recordId))throw fail('Registro de origem não encontrado.')}
 else if(!canWrite(role,g))throw fail('Seu perfil não pode alterar este módulo.',403);
 if(role!=='Profissional de SST'&&!(role==='RH'&&g==='confidential')&&ch.before)throw fail('Seu perfil não pode alterar registros existentes.',403);
 if(role==='Colaborador'&&g==='risks'&&(v.status!=='Aberto'))throw fail('Somente SST pode atualizar o status.',403);
 const i=data[g].findIndex(x=>x.id===v.id);
 if(g==='confidential'){
   if(i<0&&v.status!=='Recebido')throw fail('Novo relato deve iniciar como recebido.');
   if(i>=0&&(!['RH','Profissional de SST'].includes(role)||Object.keys(v).some(k=>k!=='status'&&v[k]!==data[g][i][k])||Object.keys(data[g][i]).some(k=>k!=='status'&&v[k]!==data[g][i][k])))throw fail('Somente o status do relato pode ser alterado.',403);
 }
 if(i>=0){if(JSON.stringify(data[g][i])===JSON.stringify(v))continue;if(!ch.before||JSON.stringify(ch.before)!==JSON.stringify(data[g][i]))throw fail('Outro usuário alterou este registro. Feche e abra novamente antes de tentar.',409);data[g][i]=v}
 else{if(ch.before)throw fail('O registro mudou. Atualize e tente novamente.',409);data[g].push(v)}
 if(data[g].length>2500)throw fail('Limite de registros do protótipo atingido.',413);
 }
 validateState(data);
 return data}
function validateState(data){
 // Dados legados sem vínculo continuam intactos. Novos cadastros exigem titular.
 const employees=data.employees||[],ids=new Set(employees.map(e=>e.id));
 for(const d of data.documents||[]){
   if(d.scope==='Colaborador'&&!ids.has(d.employeeId))throw fail('Colaborador vinculado a documentos: mantenha o cadastro ou marque como inativo.',409);
   if(d.scope==='Empresa'&&d.employeeId)throw fail('Vínculo de documento inválido.');
 }
 for(const nc of data.nonconformities||[])if(nc.sourceGroup==='inspections'&&!data.inspections.some(x=>x.id===nc.sourceId))throw fail('A inspeção possui não conformidade vinculada.',409);
 for(const a of data.attendance||[])if(!data.trainings.some(x=>x.id===a.trainingId))throw fail('O treinamento possui presença confirmada. Preserve o registro.',409);
 if((data.company||[]).length>1)throw fail('Só uma identidade por empresa.');
 for(const a of data.actions||[])if(a.sourceGroup&&!data[a.sourceGroup]?.some(x=>x.id===a.sourceId))throw fail('Registro vinculado a plano de ação. Mantenha o registro de origem ou desvincule a ação.',409);
 if(ALL.some(g=>data[g].length>2500))throw fail('Limite de registros do protótipo atingido.',413);
 if(Buffer.byteLength(JSON.stringify(data))>3_000_000)throw fail('Limite de armazenamento da demonstração atingido. Evite fotos grandes.',413);

}
function canDelete(role,g){return g!=='company'&&g!=='epis'&&g!=='attendance'&&GROUPS.includes(g)&&(role==='Profissional de SST'||role==='RH'&&['wellbeing','psych','surveys','confidential'].includes(g))}
const activeRecordGrants=(data,now)=>(Array.isArray(data._recordUndo)?data._recordUndo:[]).filter(x=>x&&x.until>now);
const fingerprint=v=>v===null?null:createHash('sha256').update(JSON.stringify(v)).digest('hex');
function inverseChanges(old,next){
 const delta=[];
 for(const g of ALL){
  const a=new Map(old[g].map(v=>[v.id,v])),b=new Map(next[g].map(v=>[v.id,v]));
  for(const id of new Set([...a.keys(),...b.keys()])){
   const before=a.get(id)||null,after=b.get(id)||null;
   if(JSON.stringify(before)!==JSON.stringify(after))delta.push({g,id,before,expected:fingerprint(after)});
  }
 }
 return delta;
}
function prepareRevision(original,b,now){
 if(b.role==='CEO')throw fail('Perfil somente de consulta.',403);
 if(typeof b.id!=='string'||!b.id||b.id.length>100||!validToken(b.undoToken))throw fail('Comprovante inválido.');
 const hash=undoHash(b.undoToken),grants=activeRecordGrants(original,now),found=grants.find(x=>x.id===b.id);
 if(found){
  if(!sameGrant(found,b.role,hash)||found.withdrawn)throw fail('Comprovante indisponível.',409);
  return {next:original,receipt:receipt(found,now),unchanged:true};
 }
 let next;
 if(b.operation==='record-delete'){
  const g=b.group,id=b.recordId;
  if(!canDelete(b.role,g))throw fail('Seu perfil não pode excluir este registro.',403);
  if(typeof id!=='string'||!id||id.length>100)throw fail('Registro inválido.');
  const current=original[g].find(x=>x.id===id);
  if(!current||JSON.stringify(current)!==JSON.stringify(b.before))throw fail('O registro mudou. Atualize antes de excluir.',409);
  next=structuredClone(original);
  next[g]=next[g].filter(x=>x.id!==id);
  next.history=next.history.filter(x=>!(x.group===g&&x.recordId===id));
 }else{
  // O caminho de envio confidencial continua separado para preservar o direito de retirada.
  if(Array.isArray(b.changes)&&b.changes.some(x=>x.group==='confidential'&&!x.before))throw fail('Use o envio reservado de relatos.');
  next=applyChanges(original,b.changes,b.role);
 }
 const delta=inverseChanges(original,next);
 const entry={id:b.id,role:b.role,hash,until:now+UNDO_WINDOW_MS,delta};
 next._recordUndo=[...grants,entry];
 validateState(next);
 return {next,receipt:receipt(entry,now)};
}
function prepareRecordUndo(original,b,now){
 if(b.role==='CEO')throw fail('Perfil somente de consulta.',403);
 if(typeof b.id!=='string'||!validToken(b.undoToken))throw fail('Comprovante indisponível.',410);
 const grants=activeRecordGrants(original,now),entry=grants.find(x=>x.id===b.id);
 if(!sameGrant(entry,b.role,undoHash(b.undoToken)))throw fail('Prazo de 5 segundos encerrado ou comprovante indisponível.',410);
 if(entry.invalidated)throw fail('O emissor retirou este relato. Não é possível restaurá-lo.',409);
 if(entry.withdrawn)return {next:original,unchanged:true};
 if(entry.delta.some(d=>d.g==='epis'||d.g==='history'&&(d.before?.group==='epis'||original.history.some(h=>h.id===d.id&&h.group==='epis'))))throw fail('Módulo desativado.',403);
 const next=structuredClone(original);
 for(const d of entry.delta){
  const current=next[d.g].find(x=>x.id===d.id)||null;
  if(fingerprint(current)!==d.expected)throw fail('Outra alteração foi feita neste registro. Desfaça a mais recente primeiro ou atualize a lista.',409);
  if(d.g==='confidential'&&d.before&&activeGrants(original,now).some(x=>x.id===d.id&&x.withdrawn))throw fail('O emissor retirou este relato. Não é possível restaurá-lo.',409);
 }
 for(const d of entry.delta){
  const i=next[d.g].findIndex(x=>x.id===d.id);
  if(d.before){if(i<0)next[d.g].push(d.before);else next[d.g][i]=d.before}
  else if(i>=0)next[d.g].splice(i,1);
 }
 // Não apague um cadastro que já tem histórico posterior de terceiros.
 for(const d of entry.delta.filter(x=>x.g!=='history'&&!x.before)){
  if(next.history.some(h=>h.group===d.g&&h.recordId===d.id))throw fail('Este registro possui alterações posteriores.',409);
 }
 next._recordUndo=grants.map(x=>x.id===entry.id?{...x,withdrawn:true,delta:[]}:x);
 validateState(next);
 return {next};
}
const json=(status,obj)=>new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
// Comprovantes efêmeros internos: nunca retornados na leitura de registros.
export const UNDO_WINDOW_MS=5000;
const undoHash=token=>createHash('sha256').update(token).digest('hex');
const validToken=token=>typeof token==='string'&&/^[a-f0-9]{64}$/.test(token);
const activeGrants=(data,now)=>(Array.isArray(data._confidentialUndo)?data._confidentialUndo:[]).filter(x=>x&&typeof x.until==='number'&&x.until>now);
const sameGrant=(entry,role,hash)=>entry&&entry.role===role&&safeEqual(entry.hash,hash);
const receipt=(entry,now)=>({id:entry.id,expiresAt:entry.until,serverNow:now});
function prepareConfidentialSubmit(original,b,now){
 if(!canWrite(b.role,'confidential'))throw fail('Seu perfil não pode enviar relatos.',403);
 if(!validToken(b.undoToken))throw fail('Comprovante inválido.');
 const v=b.record;validate('confidential',v);
 if(v.status!=='Recebido')throw fail('Novo relato deve iniciar como recebido.');
 const hash=undoHash(b.undoToken),grants=activeGrants(original,now),found=grants.find(x=>x.id===v.id);
 if(found){
   if(!sameGrant(found,b.role,hash)||found.withdrawn||!original.confidential.some(x=>x.id===v.id))throw fail('Este comprovante não está mais disponível.',409);
   return {next:original,receipt:receipt(found,now),unchanged:true};
 }
 if(original.confidential.some(x=>x.id===v.id))throw fail('Este relato já foi registrado. Não envie novamente.',409);
 const next=applyChanges(original,[{group:'confidential',value:v}],b.role),entry={id:v.id,role:b.role,hash,until:now+UNDO_WINDOW_MS};
 next._confidentialUndo=[...grants,entry];
 if(Buffer.byteLength(JSON.stringify(next))>3_000_000)throw fail('Limite de armazenamento da demonstração atingido.',413);
 return {next,receipt:receipt(entry,now)};
}
function prepareConfidentialUndo(original,b,now){
 if(!canWrite(b.role,'confidential'))throw fail('Seu perfil não pode desfazer relatos.',403);
 if(typeof b.id!=='string'||!validToken(b.undoToken))throw fail('Não é possível desfazer este envio.',410);
 const grants=activeGrants(original,now),entry=grants.find(x=>x.id===b.id);
 if(!sameGrant(entry,b.role,undoHash(b.undoToken)))throw fail('Prazo de 5 segundos encerrado ou comprovante indisponível.',410);
 if(entry.withdrawn)return {next:original,unchanged:true};
 const next=structuredClone(original);
 next.confidential=next.confidential.filter(x=>x.id!==b.id);
 next._confidentialUndo=grants.map(x=>x.id===b.id?{...x,withdrawn:true}:x);
 next._recordUndo=activeRecordGrants(original,now).map(x=>x.delta?.some(d=>d.g==='confidential'&&d.id===b.id)?{...x,invalidated:true,delta:[]}:x);
 return {next};
}
const WRITE_OPERATIONS=['record-change','record-delete','confidential-submit'];
const WRITE_RECEIPT_MS=10*60*1000;
const writeId=b=>b.operation==='confidential-submit'?b.record?.id:b.id;
function writeReceipts(state,now){return (Array.isArray(state._writeReceipts)?state._writeReceipts:[]).filter(x=>x&&x.at+WRITE_RECEIPT_MS>now).slice(-200);}
function writeReceiptFor(state,b,now){
 const id=b.operation==='record-confirm'?b.id:writeId(b);
 if(typeof id!=='string'||id.length>100||!validToken(b.undoToken))throw fail('Comprovante inválido.');
 const found=writeReceipts(state,now).find(x=>x.id===id&&x.operation===(b.operation==='record-confirm'?b.originalOperation:b.operation));
 if(!found)return null;
 if(!sameGrant(found,b.role,undoHash(b.undoToken)))throw fail('Comprovante indisponível.',403);
 if(found.withdrawn)throw fail('O registro foi desfeito.',409);
 return found;
}
export function handlerWithStore(getStore,env=process.env,clock=()=>Date.now()){
 return async function handler(req){
  if(req.method!=='POST')return json(405,{error:'Método não permitido.'});
  if(!codesConfigured(env))return json(503,{error:'Modo compartilhado não configurado: defina os três PINs de perfil distintos (3 números cada) no servidor.'});
  if(Number(req.headers.get('content-length')||0)>3_000_000)return json(413,{error:'Registro muito grande.'});
  let b;try{const raw=await req.text();if(Buffer.byteLength(raw)>3_000_000)return json(413,{error:'Registro muito grande.'});b=JSON.parse(raw)}catch{return json(400,{error:'Dados inválidos.'})}
  if(!checkRole(b?.role,b?.code,env,clock()))return json(401,{error:'Código de acesso incorreto para este perfil.'});
  try{
   const store=getStore({name:'sst-conecta-v6',consistency:'strong'}),key='registros-v6';
   const identity=individualIdentity(b.role,b.code,env,clock());
   if(identity&&b.role==='Colaborador')b.followToken=individualFollowToken(identity,env);
   if(['backup-list','backup-read','backup-now','backup-verify'].includes(b.operation)){
    if(b.role!=='Profissional de SST'||!identity)throw fail('Entre com conta individual SST para acessar cópias automáticas.',403);
    if(b.operation==='backup-list')return json(200,{dates:await listOperational(store,clock())});
    if(b.operation==='backup-read')return json(200,{snapshot:await readOperational(store,env,b.date,clock())});
    if(b.operation==='backup-verify'){
     const snapshot=await readOperational(store,env,b.date,clock());
     const counts=Object.fromEntries(Object.entries(snapshot.records).map(([group,items])=>[group,items.length]));
     return json(200,{verified:true,createdAt:snapshot.createdAt,counts,total:Object.values(counts).reduce((sum,n)=>sum+n,0)});
    }
    const current=await store.getWithMetadata(key);if(!await captureOperational(store,normalizeState(current?.data||empty()),env,clock()))throw fail('Cópia não disponível: limite de tamanho ou armazenamento.',503);
    return json(200,{dates:await listOperational(store,clock())});
   }
   if(b.operation==='attendance-list'||b.operation==='attendance-ack'){
    if(!identity||!['Colaborador','Profissional de SST'].includes(identity.role))throw fail('Confirmação exclusiva de contas individuais.',403);
    if(b.operation==='attendance-list'){
     const current=normalizeState((await store.getWithMetadata(key))?.data||empty());
     const rows=current.trainings.filter(x=>x.status==='Realizado').map(x=>({id:x.id,title:x.title,type:x.type,sector:x.sector,planned:x.planned}));
     return json(200,{trainings:rows,attendance:current.attendance.filter(x=>identity.role==='Profissional de SST'||x.login===identity.login)});
    }
    if(identity.role!=='Colaborador'||b.confirm!==true||typeof b.trainingId!=='string'||!b.trainingId||b.trainingId.length>100)throw fail('Confirmação inválida.',403);
    for(let i=0;i<5;i++){
     const old=await store.getWithMetadata(key),state=normalizeState(old?.data||empty()),existing=state.attendance.find(x=>x.trainingId===b.trainingId&&x.login===identity.login);
     if(existing)return json(200,{receipt:existing,repeated:true});
     const training=state.trainings.find(x=>x.id===b.trainingId&&x.status==='Realizado');
     if(!training)throw fail('Atividade indisponível para confirmação.',404);
     const row={id:randomUUID(),date:new Date(clock()).toISOString(),trainingId:training.id,login:identity.login,name:identity.name,title:String(training.title||'Atividade').slice(0,150),type:String(training.type||'Treinamento'),trainingDate:String(training.planned||training.date||''),confirmedAt:new Date(clock()).toISOString()};
     state.attendance.push(row);state._audit=[...(state._audit||[]),{id:randomUUID(),date:row.confirmedAt,role:identity.role,actor:identity.name,accountId:identity.login,group:'attendance',recordId:row.id,action:'Confirmação de presença'}].slice(-1000);
     validateState(state);const saved=await store.setJSON(key,state,old?{onlyIfMatch:old.etag}:{onlyIfNew:true});
     if(saved.modified){try{await captureOperational(store,state,env,clock())}catch{}return json(200,{receipt:row})}
    }
    throw fail('Conflito de sincronização. Tente novamente.',409);
   }
   if(b.operation==='report-query'){
    if(!general(b.role))return json(403,{error:'Relatório restrito ao seu perfil.'});
    let filters;try{filters=normalizeReportFilter(b.filters)}catch(err){return json(400,{error:err.message})}
    const snapshot=await store.getWithMetadata(key);
    return json(200,{metrics:reportMetrics(filterReportData(snapshot?.data||empty(),filters),new Date(clock()),b.role==='CEO'?'strategic':'technical')});
   }

   if(b.operation==='record-confirm'){
    if(b.role==='CEO'||!WRITE_OPERATIONS.includes(b.originalOperation))throw fail('Operação não permitida.',403);
    const snapshot=await store.getWithMetadata(key),state=snapshot?.data||empty(),now=clock(),found=writeReceiptFor(state,b,now);
    return json(200,found?{confirmed:true,data:visible(state,b.role),revision:snapshot?.etag||'empty',receipt:receipt(found,now)}:{confirmed:false});
   }
   if(b.operation==='proof-upload-chunk')return await stageProofChunk(store,b);
   if(['proof-read','proof-read-chunk'].includes(b.operation))return await readProof(store,key,b);
   if(PART_OPERATIONS.includes(b.operation))return await processParticipation(store,b,clock,env);
   if(PUSH_OPERATIONS.includes(b.operation))return json(200,await processPush(store,b,clock));
   if(b.operation==='follow-read'){if(b.role!=='Colaborador')return json(403,{error:'Área exclusiva do colaborador.'});if(!ownerHash(b.followToken))return json(400,{error:'Identificador de acompanhamento inválido.'});if(typeof store.getRevision==='function'&&b.knownFollowRevision){const rev=await store.getRevision(key)||'empty';if(rev===b.knownFollowRevision)return json(200,{revision:rev,unchanged:true});}const state=await store.getWithMetadata(key);return json(200,{items:ownFollowups(state?.data||empty(),b),revision:state?.etag||'empty'});}
   if(b.operation==='read'){
    // Polling does not download the database (including photos) if its revision is unchanged.
    if(b.requestSession!==true&&typeof store.getRevision==='function'&&typeof b.knownRevision==='string'&&/^(empty|[0-9a-f-]{36})$/.test(b.knownRevision)){
     const revision=await store.getRevision(key)||'empty';
     if(revision===b.knownRevision)return json(200,{unchanged:true,revision});
    }
    const state=await store.getWithMetadata(key,{type:'json',consistency:'strong'});
    const session=b.requestSession===true?issueSession(b.role,b.code,env,clock()):null;
    return json(200,{data:visible(state?.data||empty(),b.role),revision:state?.etag||'empty',...(session?{session}: {}),...(identity?{identity,followToken:b.role==='Colaborador'?b.followToken:undefined}:{})});
   }
   if(b.proofUpload&&b.operation!=='record-change')throw fail('Comprovante inválido.');
   if(!['commit','confidential-submit','confidential-undo','record-change','record-delete','record-undo',...FOLLOW_WRITES].includes(b.operation))return json(400,{error:'Operação inválida.'});
   for(let tries=0;tries<10;tries++){
    if(tries)await new Promise(resolve=>setTimeout(resolve,20+Math.floor(Math.random()*Math.min(400,25*2**tries))));
    const state=await store.getWithMetadata(key,{type:'json',consistency:'strong'}),original=normalizeState(state?.data||empty()),now=clock();
    if(Array.isArray(original._recordUndo))original._recordUndo=activeRecordGrants(original,now);
    let result;
    if(WRITE_OPERATIONS.includes(b.operation)){
     const found=writeReceiptFor(original,b,now);
     if(found)return json(200,{data:visible(original,b.role),revision:state?.etag||'empty',receipt:receipt(found,now),confirmed:true});
    }
    if(b.operation==='confidential-submit')result=prepareConfidentialSubmit(original,b,now);
    else if(b.operation==='confidential-undo')result=prepareConfidentialUndo(original,b,now);
    else if(FOLLOW_WRITES.includes(b.operation))result=prepareFollowup(original,b,now);
    else if(b.operation==='record-undo')result=prepareRecordUndo(original,b,now);
    else if(['record-change','record-delete'].includes(b.operation))result=prepareRevision(original,b,now);
    else result={next:applyChanges(original,b.changes,b.role)};
    if(!result.unchanged){
     if(!['confidential-submit','confidential-undo'].includes(b.operation)){
      const trail=inverseChanges(original,result.next).filter(x=>x.g!=='history'&&x.g!=='confidential'&&x.g!=='wellbeing'&&x.g!=='psych'&&x.g!=='surveys'&&x.g!=='epis').map(x=>({id:randomUUID(),date:new Date(now).toISOString(),role:b.role,actor:identity?.name||'Perfil demonstrativo',accountId:identity?.login||'',group:x.g,recordId:x.id,action:b.operation==='record-undo'?'Desfazer':!x.before?'Criação':x.expected===null?'Exclusão':'Alteração'}));
      if(trail.length)result.next._audit=[...(Array.isArray(original._audit)?original._audit:[]),...trail].slice(-1000);
     }
     registerFollowups(original,result.next,b,now);
     let confirmations=writeReceipts(original,now);
     if(WRITE_OPERATIONS.includes(b.operation)&&result.receipt)confirmations=[...confirmations,{id:writeId(b),operation:b.operation,role:b.role,hash:undoHash(b.undoToken),at:now,until:result.receipt.expiresAt}].slice(-200);
     if(['record-undo','confidential-undo'].includes(b.operation)&&validToken(b.undoToken))confirmations=confirmations.map(x=>x.id===b.id&&sameGrant(x,b.role,undoHash(b.undoToken))?{...x,withdrawn:true}:x);
     if(confirmations.length||Array.isArray(original._writeReceipts))result.next._writeReceipts=confirmations;
     if(Array.isArray(result.next._confidentialUndo))result.next._confidentialUndo=activeGrants(result.next,now);
     if(Array.isArray(result.next._recordUndo))result.next._recordUndo=activeRecordGrants(result.next,now);
     validateState(result.next);
    }
    const response=(push,revision=state?.etag||'empty')=>json(200,{data:visible(result.next,b.role),revision,...(result.receipt?{receipt:result.receipt}:{}),...(push?{push}:{})});
    if(result.unchanged)return response();
    if(['record-change','commit'].includes(b.operation))await storeNewProof(store,original,result.next,b);
    const saved=await store.setJSON(key,result.next,state?{onlyIfMatch:state.etag}:{onlyIfNew:true});
    if(saved.modified){if(identity){try{await captureOperational(store,state?original:result.next,env,clock())}catch{}}let push;if(FOLLOW_WRITES.includes(b.operation)){try{push=await sendFollowPush(store,result.pushOwner,clock)}catch{push={attempted:0,accepted:0,unavailable:true}}}return response(push,saved.etag);}
   }
   return json(409,{error:'Vários registros sendo enviados. Tente novamente.'});
  }catch(err){return json(err.status||503,{error:err.status?err.message:'Armazenamento compartilhado temporariamente indisponível.'})}
 };
}
