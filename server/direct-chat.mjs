import {sendCommunicationPush} from './webpush.mjs';
import {validAvatar,validateAttachment,attachmentKey,saveDmAttachment,loadDmAttachment,deleteDmAttachment} from './communication-media.mjs';
import {createHash,randomUUID} from 'node:crypto';
export const DM_OPERATIONS=['dm-sync','dm-send','dm-delete','dm-manage','dm-read','dm-unread','dm-attend','dm-rate','dm-attachment-get'];
const KEY='direct-chat-v1',MAX_MESSAGES=1000,MAX_THREADS=100;
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const clean=(x,max)=>{if(typeof x!=='string')throw fail('Mensagem ou apelido inválido.');const s=x.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim();if(!s||s.length>max)throw fail('Texto deve ter entre 1 e '+max+' caracteres.');return s};
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{12,80}$/.test(x);
function actor(b){if(typeof b.actorToken!=='string'||!(/^[a-f0-9]{64}$/).test(b.actorToken))throw fail('Identificador do perfil inválido.');return createHash('sha256').update('direct:'+b.role+':'+b.actorToken).digest('hex')}
const isSST=b=>b.role==='Profissional de SST';
const SERVICE_STATES=['pending','active','resolved'];
function service(t){
 const last=t.messages.at(-1);
 return {status:SERVICE_STATES.includes(t.serviceStatus)?t.serviceStatus:last?.role==='Profissional de SST'?'active':'pending',cycle:Number.isSafeInteger(t.serviceCycle)&&t.serviceCycle>0?t.serviceCycle:1,rating:Array.isArray(t.ratings)?t.ratings.find(r=>r.cycle===(t.serviceCycle||1))?.value||null:null};
}
function setService(t,status,now){
 const old=service(t);
 t.serviceCycle=old.cycle+(old.status==='resolved'&&status!=='resolved'?1:0);
 t.serviceStatus=status;
 t.serviceUpdated=now;
}
function readByReceiver(t,m){
 const through=m.role==='Profissional de SST'
  ?Math.max(t.views.find(v=>v.actor===t.owner)?.readThrough||0,t.ownerAnsweredThrough||0)
  :Math.max(t.sstReadThrough||0,t.sstAnsweredThrough||0);
 return m.seq<=through;
}
// A posse dos tokens anteriores comprova autoria; nomes nunca servem para isso.
function actorHashes(b,hash){
 const hashes=new Set([hash]);
 if(!isSST(b)||!Array.isArray(b.legacyActorTokens))return hashes;
 for(const token of b.legacyActorTokens.slice(0,24))if(typeof token==='string'&&/^[a-f0-9]{64}$/.test(token))hashes.add(actor({...b,actorToken:token}));
 return hashes;
}
const findThread=(threads,b,hash)=>isSST(b)?threads.find(t=>t.id===b.threadId):threads.find(t=>t.owner===hash);
// Existing records have no sequence. Assign one in their current order and
// retain the high-water mark even when a message expires or is removed.
function active(rows,now){
 return (rows||[]).map(t=>{
  let sequence=Number.isSafeInteger(t.sequence)?t.sequence:0;
  const messages=t.messages.map((m,i)=>{
   if(!Number.isSafeInteger(m.seq))return {...m,seq:i+1};
   return m;
  });
  sequence=Math.max(sequence,0,...messages.map(m=>m.seq));
  const migrated=Number.isSafeInteger(t.sequence);
  const latestSST=Math.max(0,...messages.filter(m=>m.role==='Profissional de SST').map(m=>m.seq));
  const latestOwner=Math.max(0,...messages.filter(m=>m.role!=='Profissional de SST').map(m=>m.seq));
  const views=Array.isArray(t.views)?t.views:[];
  // Only the owner and authorized SST staff can have a view on this thread.
  // Migrate older read receipts without depending on a specific staff alias.
  const sstReadThrough=Math.max(0,Number.isSafeInteger(t.sstReadThrough)?t.sstReadThrough:0,...views.filter(v=>v.actor!==t.owner).map(v=>Number.isSafeInteger(v.readThrough)?v.readThrough:0));
  return {...t,serviceStatus:service(t).status,serviceCycle:service(t).cycle,sequence,views,messages,sstReadThrough:Math.min(sequence,sstReadThrough),
   sstAnsweredThrough:Math.max(latestSST,migrated&&Number.isSafeInteger(t.sstAnsweredThrough)?t.sstAnsweredThrough:0),
   ownerAnsweredThrough:Math.max(latestOwner,migrated&&Number.isSafeInteger(t.ownerAnsweredThrough)?t.ownerAnsweredThrough:0)};
 });
}
const incoming=(b,m)=>isSST(b)?m.role!=='Profissional de SST':m.role==='Profissional de SST';
function answeredThrough(t,b){return isSST(b)?t.sstAnsweredThrough||0:t.ownerAnsweredThrough||0}
function preferences(t,hash){
 let v=t.views.find(v=>v.actor===hash);
 if(!v){if(t.views.length>=250)throw fail('Limite de preferências por conversa atingido.',413);v={actor:hash};t.views.push(v)}
 return v;
}
function readState(t,b,hash){
 const v=t.views.find(v=>v.actor===hash)||{};
 const answered=answeredThrough(t,b),through=Math.max(v.readThrough||0,answered,isSST(b)?t.sstReadThrough||0:0);
 return {through,forced:v.unreadId&&answered<=(v.unreadAtSequence??-1)?v.unreadId:''};
}
function personal(t,hash){
 const v=t.views.find(v=>v.actor===hash)||{};
 return {hidden:t.sequence<=(v.hiddenThrough??-1),archived:t.sequence<=(v.archiveThrough??-1),messages:t.messages.filter(m=>m.seq>(v.clearThrough??-1))};
}
function view(threads,b,hash,revision){
 const thread=findThread(threads,b,hash),p=thread?personal(thread,hash):null,authors=actorHashes(b,hash);
 return {revision:revision||'empty',threads:isSST(b)?threads.slice().sort((a,c)=>c.updated-a.updated).flatMap(t=>{
  const x=personal(t,hash);
  return x.hidden?[]:[{id:t.id,name:t.name,role:t.role,avatar:t.avatar,updated:t.updated,archived:x.archived,lastRole:x.messages.at(-1)?.role||null,service:service(t)}];
 }):[],thread:thread&&!p.hidden?{id:thread.id,name:thread.name,role:thread.role,avatar:thread.avatar,sequence:thread.sequence,archived:p.archived,service:service(thread),messages:p.messages.map(m=>({id:m.id,name:m.name,role:m.role,avatar:m.avatar,at:m.at,seq:m.seq,text:m.text,...(m.attachment?{attachment:m.attachment}:{}),mine:authors.has(m.actor),read:readByReceiver(thread,m)}))}:null};
}
function manage(t,b,hash){
 const action=b.action;
 if(!['clear','remove','archive','restore'].includes(action))throw fail('Ação de conversa inválida.');
 if(!Number.isSafeInteger(b.through)||b.through<0||b.through>t.sequence)throw fail('Atualize a conversa antes de continuar.',409);
 let v=t.views.find(v=>v.actor===hash);
 if(!v){
  if(t.views.length>=250)throw fail('Limite de preferências por conversa atingido.',413);
  v={actor:hash};t.views.push(v);
 }
 // Use only the high-water mark shown to the requester: messages that arrive
 // between confirmation and commit remain visible and can reopen the contact.
 const n=b.through;
 if(action==='clear'||action==='remove')v.clearThrough=Math.max(v.clearThrough??-1,n);
 if(action==='remove'){v.hiddenThrough=Math.max(v.hiddenThrough??-1,n);v.archiveThrough=-1}
 if(action==='archive')v.archiveThrough=Math.max(v.archiveThrough??-1,n);
 if(action==='restore')v.archiveThrough=-1;
}
export async function processDirect(store,b,clock=Date.now){
 const hash=actor(b),now=clock(),authors=actorHashes(b,hash);
 if(!['Colaborador','RH','CEO','Profissional de SST'].includes(b.role))throw fail('Perfil inválido.',403);
 if(!isSST(b)&&b.threadId)throw fail('Somente SST pode selecionar outras conversas.',403);
 if(b.operation==='dm-sync'){
  if(typeof store.getRevision==='function'&&b.knownDmRevision){const rev=await store.getRevision(KEY)||'empty';if(rev===b.knownDmRevision)return{unchanged:true,revision:rev}}
  const s=await store.getWithMetadata(KEY);return view(active(s?.data?.threads,now),b,hash,s?.etag);
 }
 if(b.operation==='dm-attachment-get'){
  const s=await store.getWithMetadata(KEY),t=findThread(active(s?.data?.threads,now),b,hash),p=t&&personal(t,hash);
  const m=p&&!p.hidden&&p.messages.find(m=>m.id===b.id&&m.attachment);if(!m)throw fail('Anexo indisponível.',404);
  const f=await loadDmAttachment(store,attachmentKey(m.actor,m.id,m.attachment.digest));if(!f)throw fail('Anexo indisponível.',404);
  return {attachment:f};
 }
 const managing=b.operation==='dm-manage',reading=b.operation==='dm-read',unreading=b.operation==='dm-unread',attending=b.operation==='dm-attend',rating=b.operation==='dm-rate';
 if(attending&&!isSST(b)||rating&&isSST(b))throw fail('Perfil sem permissão para esta ação.',403);
 if(!managing&&!reading&&!attending&&!rating&&!validId(b.id))throw fail('Identificador de mensagem inválido.');
 const sending=b.operation==='dm-send',name=sending?clean(b.name,40):'',text=sending?(b.attachment&&!String(b.text||'').trim()?'':clean(b.text,500)):'',avatar=sending?b.avatar:'initial';
 if(sending&&!validAvatar(avatar,b))throw fail('Avatar inválido.');
 const attachment=sending&&b.attachment?validateAttachment(b.attachment):null;
 for(let i=0;i<7;i++){
  const s=await store.getWithMetadata(KEY),threads=active(s?.data?.threads,now);
  let t=findThread(threads,b,hash),removedAttachment=null;
  if(!t){
   if(!sending||isSST(b))throw fail('Conversa indisponível. Atualize a lista.',404);
   if(threads.length>=MAX_THREADS)throw fail('Limite de conversas da demonstração atingido.',413);
   t={id:randomUUID(),owner:hash,role:b.role,name,avatar,updated:now,sequence:0,views:[],messages:[]};threads.push(t);
  }
  if(attending||rating){
   if(personal(t,hash).hidden)throw fail('Conversa indisponível.',404);
   const current=service(t);
   if(attending){
    if(!SERVICE_STATES.includes(b.status))throw fail('Situação inválida.');
    if(b.through!==t.sequence||b.cycle!==current.cycle||b.previous!==current.status)throw fail('O atendimento mudou. Atualize a conversa.',409);
    if(current.status===b.status)return view(threads,b,hash,s?.etag);
    if(current.status==='resolved'&&b.status!=='pending'||current.status==='active'&&b.status==='pending')throw fail('Transição de atendimento inválida.',409);
    setService(t,b.status,now);
    if(b.status==='resolved'){
     const v=preferences(t,hash);v.readThrough=t.sequence;t.sstReadThrough=t.sequence;delete v.unreadId;delete v.unreadAtSequence;
    }
   }else{
    if(!Number.isInteger(b.value)||b.value<1||b.value>5)throw fail('Avalie de 1 a 5.');
    if(current.status!=='resolved'||b.cycle!==current.cycle)throw fail('O atendimento precisa estar concluído.',409);
    if(current.rating!==null)throw fail('Este atendimento já foi avaliado.',409);
    t.ratings=[...(Array.isArray(t.ratings)?t.ratings:[]),{cycle:current.cycle,value:b.value,at:now}].slice(-50);
   }
  }else if(reading||unreading){
   if(personal(t,hash).hidden)throw fail('Conversa indisponível.',404);
   const old=t.views.find(v=>v.actor===hash)||{},state=readState(t,b,hash);
   if(reading){
    if(!Number.isSafeInteger(b.through)||b.through<0||b.through>t.sequence)throw fail('Atualize a conversa antes de continuar.',409);
    const forced=t.messages.find(m=>m.id===old.unreadId);
    if(b.through<=state.through&&(!forced||forced.seq>b.through||!state.forced))return view(threads,b,hash,s?.etag);
    const v=preferences(t,hash);v.readThrough=Math.max(v.readThrough||0,b.through);if(isSST(b))t.sstReadThrough=Math.max(t.sstReadThrough||0,b.through);
    if(forced&&forced.seq<=b.through){delete v.unreadId;delete v.unreadAtSequence}
   }else{
    const m=personal(t,hash).messages.find(m=>m.id===b.id&&incoming(b,m));
    if(!m)throw fail('Mensagem indisponível.',404);
    const v=preferences(t,hash);v.unreadId=m.id;v.unreadAtSequence=t.sequence;
   }
  }else if(managing){
   manage(t,b,hash);
  }else{
  const found=t.messages.find(m=>m.id===b.id);
  if(!sending){
   if(!found)return view(threads,b,hash,s?.etag);
   if(!authors.has(found.actor))throw fail('Só é possível apagar mensagens próprias.',403);
   if(found.attachment)removedAttachment=attachmentKey(found.actor,found.id,found.attachment.digest);
   t.messages=t.messages.filter(m=>m.id!==b.id);
  }else{
   if(found){if(!authors.has(found.actor)||found.text!==text||found.attachment?.digest!==attachment?.digest)throw fail('Identificador já utilizado.',409);return view(threads,b,hash,s?.etag)}
   if(t.messages.some(m=>authors.has(m.actor)&&m.at>now-1500))throw fail('Aguarde um instante antes de enviar outra mensagem.',429);
   if(t.messages.length>=MAX_MESSAGES)throw fail('Limite do histórico desta conversa atingido. Remova mensagens próprias que não precisa manter.',413);
   const prior=service(t);
   if(isSST(b))setService(t,'active',now);
   else if(prior.status==='resolved'||!t.serviceStatus)setService(t,prior.status==='active'?'active':'pending',now);
   let meta;
   if(attachment){
    const {base64,...rest}=attachment;meta=rest;
    const key=attachmentKey(hash,b.id,rest.digest);
    await saveDmAttachment(store,key,attachment);
   }
   t.messages.push({id:b.id,actor:hash,name,role:b.role,text,avatar,at:now,seq:++t.sequence,...(meta?{attachment:meta}:{})});
   const v=preferences(t,hash);v.readThrough=t.sequence;delete v.unreadId;delete v.unreadAtSequence;
   if(isSST(b)){t.sstAnsweredThrough=t.sequence;t.sstReadThrough=t.sequence}else t.ownerAnsweredThrough=t.sequence;
   if(!isSST(b)){t.name=name;t.avatar=avatar}
  }
  if(!reading&&!unreading)t.updated=Math.max(t.updated,now);
  }
  if(Buffer.byteLength(JSON.stringify(threads))>2_000_000)throw fail('Limite de armazenamento das conversas atingido. Não foi possível salvar a nova mensagem.',413);
  const result=await store.setJSON(KEY,{threads},s?{onlyIfMatch:s.etag}:{onlyIfNew:true});
  if(result.modified){if(sending)try{await sendCommunicationPush(store,{type:'message',preview:{name,text,avatar,role:b.role,scope:'direct',threadId:t.id,eventId:b.id,at:now,attachment:attachment?(attachment.audio?'audio':'file'):null},...(isSST(b)?{targetDirect:t.owner}:{targetRole:'Profissional de SST'})},clock)}catch{}if(removedAttachment&&typeof store.removeJSON==='function'){try{await deleteDmAttachment(store,removedAttachment)}catch{}}return view(threads,b,hash,result.etag);}
 }
 throw fail('Muitas mensagens simultâneas. Tente novamente.',409);
}

// Metadados mínimos para o sino; o texto só é consultado ao abrir conversa autorizada.
export async function directInbox(store,b,clock=Date.now){
 const hash=actor(b),now=clock(),s=await store.getWithMetadata(KEY);
 const threads=active(s?.data?.threads,now);
 return (isSST(b)?threads:threads.filter(t=>t.owner===hash)).flatMap(t=>{
  const p=personal(t,hash);if(p.hidden||p.archived)return [];
  const seen=readState(t,b,hash);
  return [{id:t.id,name:isSST(b)?t.name:'Equipe de SST',role:isSST(b)?t.role:'Profissional de SST',
   entries:p.messages.filter(m=>incoming(b,m)&&(m.seq>seen.through||m.id===seen.forced)).map((m,i,a)=>({id:m.id,at:m.at,seq:m.seq,...(i>=a.length-3?{sender:m.name,senderRole:m.role,avatar:m.avatar,preview:Array.from(m.text||'').slice(0,140).join('')||(m.attachment?(m.attachment.audio?'Mensagem de voz':'Arquivo anexado'):'Nova mensagem')}:{}),...(m.id===seen.forced?{forceUnread:true}:{})}))}];
 }).filter(t=>t.entries.length);
}
