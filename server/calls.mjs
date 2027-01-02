import {sendCommunicationPush} from './webpush.mjs';
import {validAvatar} from './communication-media.mjs';
import {createHash,createHmac} from 'node:crypto';
export const CALL_OPERATIONS=['call-config','call-sync','call-start','call-claim','call-answer','call-reject','call-end'];
const KEY='voice-calls-v1',RING=65000,HEARTBEAT=45000,MAX_DURATION=20*60000,HISTORY_DAYS=7,HISTORY_LIMIT=100;
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const isSST=b=>b.role==='Profissional de SST';
const live=c=>['ringing','connecting','answered'].includes(c.status);
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{12,80}$/.test(x);
function actor(b){
 if(!['Colaborador','Profissional de SST'].includes(b.role))throw fail('Ligação reservada ao colaborador e à equipe SST.',403);
 if(typeof b.actorToken!=='string'||!(/^[a-f0-9]{64}$/).test(b.actorToken))throw fail('Sessão inválida.');
 return createHash('sha256').update('voice:'+b.role+':'+b.actorToken).digest('hex');
}
export function description(d,type){
 if(!d||d.type!==type||typeof d.sdp!=='string'||d.sdp.length>24000||!d.sdp.startsWith('v=0')||!/(^|\n)m=audio /m.test(d.sdp)||/(^|\n)m=(?!(?:audio|video) )/m.test(d.sdp))throw fail('Sinal de mídia inválido.');
 return {type,sdp:d.sdp};
}
function finish(c,status,now){
 if(['ringing','connecting'].includes(c.status)&&['expired','ended','rejected'].includes(status)){
  c.missed=status==='rejected'?'rejected':'missed';
  c.missedAt=status==='expired'&&c.status==='ringing'?Math.min(now,c.created+RING):now;
 }
 c.status=status;c.finished=now;delete c.offer;delete c.answer;
}
function recentMissed(history,rows,now){
 const byId=new Map();
 for(const item of Array.isArray(history)?history:[])if(validId(item.id)&&['missed','rejected'].includes(item.outcome)&&Number.isFinite(item.at)&&item.at>now-HISTORY_DAYS*86400000)byId.set(item.id,item);
 for(const c of rows)if(c.missed&&Number.isFinite(c.missedAt)&&c.missedAt>now-HISTORY_DAYS*86400000)byId.set(c.id,{id:c.id,caller:c.caller,name:c.name,avatar:c.avatar||'initial',at:c.missedAt,outcome:c.missed});
 return [...byId.values()].sort((a,b)=>b.at-a.at).slice(0,HISTORY_LIMIT);
}
function cleanup(rows,now){
 return rows.filter(c=>!c.finished||c.finished>now-120000).map(c=>{
  if(c.status==='ringing'&&(now-c.created>=RING||now-c.callerSeen>=HEARTBEAT))finish(c,'expired',now);
  if(['connecting','answered'].includes(c.status)&&(now-c.created>=MAX_DURATION||now-c.callerSeen>=HEARTBEAT||now-c.sstSeen>=HEARTBEAT))finish(c,'expired',now);
  return c;
 });
}
function view(rows,b,hash,now,history=[]){
 const mine=rows.filter(c=>isSST(b)?c.sst===hash:c.caller===hash);
 const c=mine.find(live)||mine.find(c=>c.id===b.id)||mine.at(-1);
 return {now,history:(isSST(b)?history:history.filter(h=>h.caller===hash)).slice(0,50).map(h=>({id:h.id,name:isSST(b)?h.name:'Equipe de SST',avatar:isSST(b)?h.avatar:'initial',at:h.at,outcome:h.outcome})),incoming:isSST(b)?rows.filter(c=>c.status==='ringing').map(c=>({id:c.id,name:c.name,avatar:c.avatar||'initial',created:c.created})):[],
 call:c?{id:c.id,name:c.name,status:c.status,created:c.created,...(isSST(b)&&c.offer?{offer:c.offer}:{}),...(!isSST(b)&&c.answer?{answer:c.answer}:{})}:null};
}
export function iceConfig(hash,now,env){
 const iceServers=[{urls:'stun:stun.l.google.com:19302'}];
 const url=env.SST_TURN_URL,secret=env.SST_TURN_SECRET;
 if(typeof url==='string'&&/^turns?:[\w.\-]+(?::\d{1,5})?(?:\?transport=(udp|tcp))?$/.test(url)&&typeof secret==='string'&&secret.length>=16){
  const username=Math.floor(now/1000+3600)+':'+hash.slice(0,16);
  iceServers.push({urls:url,username,credential:createHmac('sha1',secret).update(username).digest('base64')});
 }
 return {iceServers};
}
export async function processCalls(store,b,clock=Date.now,env=process.env){
 const hash=actor(b),now=clock(),op=b.operation,sst=isSST(b);
 if(op==='call-config')return iceConfig(hash,now,env);
 if(op!=='call-sync'&&!validId(b.id))throw fail('Identificador da ligação inválido.');
 if(op==='call-start'&&sst||['call-claim','call-answer','call-reject'].includes(op)&&!sst)throw fail('Operação não autorizada para este perfil.',403);
 let offer,answer,name,avatar;
 if(op==='call-start'){offer=description(b.offer,'offer');name=String(b.name||'Colaborador').replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,40)||'Colaborador';avatar=validAvatar(b.avatar,b)?b.avatar:'initial'}
 if(op==='call-answer')answer=description(b.answer,'answer');
 for(let i=0;i<7;i++){
  const state=await store.getWithMetadata(KEY),raw=Array.isArray(state?.data?.calls)?state.data.calls:[];
  const before=JSON.stringify(raw),rows=cleanup(raw,now);
  let c=rows.find(x=>x.id===b.id);
  if(op==='call-sync'){
   const own=rows.find(x=>live(x)&&(sst?x.sst===hash:x.caller===hash));
   if(own){const k=sst?'sstSeen':'callerSeen';if(now-own[k]>=10000)own[k]=now}
  }else if(op==='call-start'){
   if(c){if(c.caller!==hash)throw fail('Ligação indisponível.',403)}
   else{
    if(rows.some(x=>live(x)&&x.caller===hash))throw fail('Já existe uma ligação em andamento.',409);
    if(rows.some(x=>x.caller===hash&&now-x.created<4000))throw fail('Aguarde um instante antes de ligar novamente.',429);
    if(rows.filter(live).length>=20||rows.length>=100)throw fail('Equipe ocupada. Tente novamente ou use o chat.',429);
    rows.push({id:b.id,caller:hash,name,avatar,status:'ringing',created:now,callerSeen:now,offer}); 
   }
  }else{
   if(!c)throw fail('Ligação não está mais disponível.',404);
   if(op==='call-claim'){
    if(c.status==='connecting'&&c.sst===hash){}else{
     if(c.status!=='ringing')throw fail('Ligação já atendida ou encerrada.',409);
     if(rows.some(x=>live(x)&&x.sst===hash))throw fail('Encerre sua ligação antes de atender outra.',409);
     c.sst=hash;c.sstSeen=now;c.status='connecting';
    }
   }else if(op==='call-reject'){
    if(c.status!=='ringing')throw fail('Ligação não está mais tocando.',409);
    c.sst=hash;finish(c,'rejected',now);
   }else{
    if((sst?c.sst:c.caller)!==hash)throw fail('Ligação não pertence a esta sessão.',403);
    if(op==='call-end'){if(live(c))finish(c,'ended',now)}
    else if(op==='call-answer'){
     if(c.status!=='connecting'&&c.status!=='answered')throw fail('Ligação encerrada.',409);
     c.answer=answer;c.status='answered';c.sstSeen=now;delete c.offer;
    }
   }
  }
  const history=recentMissed(state?.data?.history,rows,now);
  if(JSON.stringify(rows)===before&&JSON.stringify(history)===JSON.stringify(state?.data?.history||[]))return view(rows,b,hash,now,history);
  const saved=await store.setJSON(KEY,{calls:rows,history},{...(state?{onlyIfMatch:state.etag}:{onlyIfNew:true}),ttlSeconds:(HISTORY_DAYS+1)*86400});
  if(saved.modified){if(op==='call-start'&&!c)try{await sendCommunicationPush(store,{type:'call',targetRole:'Profissional de SST',preview:{name,avatar,role:b.role,callId:b.id,at:now}},clock)}catch{}return view(rows,b,hash,now,history);}
 }
 throw fail('Muitas ligações simultâneas. Tente novamente.',409);
}
