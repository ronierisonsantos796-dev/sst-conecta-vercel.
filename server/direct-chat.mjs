import {createHash,randomUUID} from 'node:crypto';
export const DM_OPERATIONS=['dm-sync','dm-send','dm-delete','dm-manage'];
const KEY='direct-chat-v1',AGE=7*86400000,MAX_MESSAGES=100,MAX_THREADS=100;
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const clean=(x,max)=>{if(typeof x!=='string')throw fail('Mensagem ou apelido inválido.');const s=x.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim();if(!s||s.length>max)throw fail('Texto deve ter entre 1 e '+max+' caracteres.');return s};
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{12,80}$/.test(x);
function actor(b){if(typeof b.actorToken!=='string'||!(/^[a-f0-9]{64}$/).test(b.actorToken))throw fail('Identificador do perfil inválido.');return createHash('sha256').update('direct:'+b.role+':'+b.actorToken).digest('hex')}
const isSST=b=>b.role==='Profissional de SST';
const findThread=(threads,b,hash)=>isSST(b)?threads.find(t=>t.id===b.threadId):threads.find(t=>t.owner===hash);
// Existing records have no sequence. Assign one in their current order and
// retain the high-water mark even when a message expires or is removed.
function active(rows,now){
 return (rows||[]).filter(t=>t.updated>now-AGE).map(t=>{
  let sequence=Number.isSafeInteger(t.sequence)?t.sequence:0;
  const messages=t.messages.map((m,i)=>{
   if(!Number.isSafeInteger(m.seq))return {...m,seq:i+1};
   return m;
  });
  sequence=Math.max(sequence,0,...messages.map(m=>m.seq));
  return {...t,sequence,views:Array.isArray(t.views)?t.views:[],messages:messages.filter(m=>m.at>now-AGE).slice(-MAX_MESSAGES)};
 });
}
function personal(t,hash){
 const v=t.views.find(v=>v.actor===hash)||{};
 return {hidden:t.sequence<=(v.hiddenThrough??-1),archived:t.sequence<=(v.archiveThrough??-1),messages:t.messages.filter(m=>m.seq>(v.clearThrough??-1))};
}
function view(threads,b,hash,revision){
 const thread=findThread(threads,b,hash),p=thread?personal(thread,hash):null;
 return {revision:revision||'empty',threads:isSST(b)?threads.slice().sort((a,c)=>c.updated-a.updated).flatMap(t=>{
  const x=personal(t,hash);
  return x.hidden?[]:[{id:t.id,name:t.name,role:t.role,avatar:t.avatar,updated:t.updated,archived:x.archived,lastRole:x.messages.at(-1)?.role||null}];
 }):[],thread:thread&&!p.hidden?{id:thread.id,name:thread.name,role:thread.role,avatar:thread.avatar,sequence:thread.sequence,archived:p.archived,messages:p.messages.map(m=>({id:m.id,name:m.name,role:m.role,avatar:m.avatar,at:m.at,text:m.text,mine:m.actor===hash}))}:null};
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
 const hash=actor(b),now=clock();
 if(!['Colaborador','RH','CEO','Profissional de SST'].includes(b.role))throw fail('Perfil inválido.',403);
 if(!isSST(b)&&b.threadId)throw fail('Somente SST pode selecionar outras conversas.',403);
 if(b.operation==='dm-sync'){
  if(typeof store.getRevision==='function'&&b.knownDmRevision){const rev=await store.getRevision(KEY)||'empty';if(rev===b.knownDmRevision)return{unchanged:true,revision:rev}}
  const s=await store.getWithMetadata(KEY);return view(active(s?.data?.threads,now),b,hash,s?.etag);
 }
 const managing=b.operation==='dm-manage';
 if(!managing&&!validId(b.id))throw fail('Identificador de mensagem inválido.');
 const sending=b.operation==='dm-send',name=sending?clean(b.name,40):'',text=sending?clean(b.text,500):'',avatar=sending?b.avatar:'initial';
 if(sending&&!(typeof avatar==='string'&&/^(initial|p[1-9])$/.test(avatar)))throw fail('Avatar inválido.');
 for(let i=0;i<7;i++){
  const s=await store.getWithMetadata(KEY),threads=active(s?.data?.threads,now);
  let t=findThread(threads,b,hash);
  if(!t){
   if(!sending||isSST(b))throw fail('Conversa indisponível. Atualize a lista.',404);
   if(threads.length>=MAX_THREADS)throw fail('Limite de conversas da demonstração atingido.',413);
   t={id:randomUUID(),owner:hash,role:b.role,name,avatar,updated:now,sequence:0,views:[],messages:[]};threads.push(t);
  }
  if(managing){
   manage(t,b,hash);
  }else{
  const found=t.messages.find(m=>m.id===b.id);
  if(!sending){
   if(!found)return view(threads,b,hash,s?.etag);
   if(found.actor!==hash)throw fail('Só é possível apagar mensagens próprias.',403);
   t.messages=t.messages.filter(m=>m.id!==b.id);
  }else{
   if(found){if(found.actor!==hash||found.text!==text)throw fail('Identificador já utilizado.',409);return view(threads,b,hash,s?.etag)}
   if(t.messages.some(m=>m.actor===hash&&m.at>now-1500))throw fail('Aguarde um instante antes de enviar outra mensagem.',429);
   t.messages.push({id:b.id,actor:hash,name,role:b.role,text,avatar,at:now,seq:++t.sequence});t.messages=t.messages.slice(-MAX_MESSAGES);
   if(!isSST(b)){t.name=name;t.avatar=avatar}
  }
  t.updated=Math.max(t.updated,now);
  }
  if(Buffer.byteLength(JSON.stringify(threads))>2_000_000)throw fail('Limite de mensagens da demonstração atingido.',413);
  const result=await store.setJSON(KEY,{threads},s?{onlyIfMatch:s.etag}:{onlyIfNew:true});
  if(result.modified)return view(threads,b,hash,result.etag);
 }
 throw fail('Muitas mensagens simultâneas. Tente novamente.',409);
}

// Metadados mínimos para o sino; o texto só é consultado ao abrir conversa autorizada.
export async function directInbox(store,b,clock=Date.now){
 const hash=actor(b),now=clock(),s=await store.getWithMetadata(KEY);
 const threads=active(s?.data?.threads,now);
 return (isSST(b)?threads:threads.filter(t=>t.owner===hash)).flatMap(t=>{
  const p=personal(t,hash);if(p.hidden||p.archived)return [];
  return [{id:t.id,name:isSST(b)?t.name:'Equipe de SST',role:isSST(b)?t.role:'Profissional de SST',
   entries:p.messages.filter(m=>isSST(b)?m.role!=='Profissional de SST':m.role==='Profissional de SST').map(m=>({id:m.id,at:m.at}))}];
 }).filter(t=>t.entries.length);
}
