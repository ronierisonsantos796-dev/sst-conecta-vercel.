import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {description,iceConfig} from './calls.mjs';
export const ROOM_OPERATIONS=['room-create','room-request','room-sync','room-decide','room-signal','room-leave'];
const fail=(m,status=400)=>Object.assign(Error(m),{status});
const MAX_MEMBERS=4,MAX_PENDING=8,TTL=1800;
const actor=b=>{if(!['Profissional de SST','Colaborador','RH','CEO'].includes(b.role)||! /^[a-f0-9]{64}$/.test(b.actorToken||''))throw fail('Sessão inválida.',403);return createHash('sha256').update('room:'+b.role+':'+b.actorToken).digest('hex')};
const name=b=>String(b.name||'Visitante').replace(/[\x00-\x1f\x7f]/g,'').trim().slice(0,40)||'Visitante';
const key=c=>'conference-v1:'+c;
const publicMember=m=>({id:m.id,name:m.name,role:m.role,status:m.status});
const pairKey=(a,b)=>[a,b].sort().join(':');
function result(r,me,now,env){
 const host=r.host===me.actor,approved=me.status==='approved'&&!r.closed;
 const members=approved?r.members.filter(m=>m.status==='approved').map(publicMember):[];
 const signals=approved?Object.entries(r.pairs).filter(([k])=>k.split(':').includes(me.id)).map(([k,v])=>({peer:k.split(':').find(id=>id!==me.id),...v})):[];
 return {code:r.code,self:me.id,host,status:r.closed?'ended':me.status,members,pending:host&&!r.closed?r.members.filter(m=>m.status==='pending').map(publicMember):[],signals,...(approved?iceConfig(me.actor,now,env):{})};
}
function remove(r,m){r.members=r.members.filter(x=>x.id!==m.id);for(const k of Object.keys(r.pairs))if(k.split(':').includes(m.id))delete r.pairs[k]}
export async function processConference(store,b,clock=Date.now,env=process.env){
 const hash=actor(b),now=clock(),op=b.operation;
 if(op==='room-create'){
  if(b.role!=='Profissional de SST')throw fail('Somente SST pode criar uma sala.',403);
  const code=randomBytes(6).toString('hex').toUpperCase(),me={actor:hash,id:randomUUID(),name:name(b),role:b.role,status:'approved',seen:now};
  const r={code,host:hash,created:now,closed:false,members:[me],pairs:{}};
  if(!(await store.setJSON(key(code),r,{onlyIfNew:true,ttlSeconds:TTL})).modified)throw fail('Tente criar outra sala.',409);
  return result(r,me,now,env);
 }
 const code=String(b.room||'').toUpperCase();if(!/^[A-F0-9]{12}$/.test(code))throw fail('Código de sala inválido.');
 for(let i=0;i<7;i++){
  const s=await store.getWithMetadata(key(code));if(!s)throw fail('Sala inexistente ou encerrada.',404);
  const r=s.data;let me=r.members.find(m=>m.actor===hash);
  if(now-r.created>=TTL*1000||!r.members.some(m=>m.actor===r.host&&now-m.seen<45000))r.closed=true;
  for(const m of [...r.members])if(m.actor!==r.host&&now-m.seen>=60000&&m.actor!==hash)remove(r,m);
  if(!me){
   if(op!=='room-request'||r.closed)throw fail('Sala inexistente ou encerrada.',404);
   if(r.members.length>=MAX_PENDING+MAX_MEMBERS)throw fail('Sala sem vagas para novas solicitações.',409);
   me={actor:hash,id:randomUUID(),name:name(b),role:b.role,status:'pending',seen:now};r.members.push(me);
  }else if(!r.closed&&me.status!=='denied'&&now-me.seen>=60000&&me.actor!==r.host){if(op!=='room-request')throw fail('Sessão da sala expirada. Solicite entrada novamente.',410);remove(r,me);me={actor:hash,id:randomUUID(),name:name(b),role:b.role,status:'pending',seen:now};r.members.push(me)}
  me.seen=now;
  if(!r.closed&&op==='room-decide'){
   if(r.host!==hash||me.status!=='approved')throw fail('Somente o anfitrião pode decidir.',403);
   const m=r.members.find(x=>x.id===b.member&&x.actor!==hash&&x.status==='pending');
   if(!m||typeof b.approve!=='boolean')throw fail('Solicitação indisponível.',409);
   if(b.approve&&r.members.filter(x=>x.status==='approved').length>=MAX_MEMBERS)throw fail('Sala cheia (4 participantes).',409);
   m.status=b.approve?'approved':'denied';
  }
  if(!r.closed&&op==='room-signal'){
   const peer=r.members.find(m=>m.id===b.peer&&m.id!==me.id&&m.status==='approved');
   if(me.status!=='approved'||!peer)throw fail('Entrada ainda não autorizada.',403);
   const k=pairKey(me.id,peer.id),pair=r.pairs[k]||{},type=me.id<peer.id?'offer':'answer';
   if(type==='answer'&&!pair.offer)throw fail('Oferta não encontrada.',409);
   const d=description(b.description,type);
   if(pair[type]&&pair[type].sdp!==d.sdp)throw fail('Sinal já confirmado.',409);
   pair[type]=d;r.pairs[k]=pair;
  }
  if(op==='room-leave'){
   if(r.host===hash)r.closed=true;else remove(r,me);
   me.status='ended';
  }
  if((await store.setJSON(key(code),r,{onlyIfMatch:s.etag,ttlSeconds:Math.max(1,TTL-Math.floor((now-r.created)/1000))})).modified)return result(r,me,now,env);
 }
 throw fail('Sala ocupada. Tente novamente.',409);
}
