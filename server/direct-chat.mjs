import {createHash,randomUUID} from 'node:crypto';
export const DM_OPERATIONS=['dm-sync','dm-send','dm-delete'];
const KEY='direct-chat-v1',AGE=7*86400000,MAX_MESSAGES=100,MAX_THREADS=100;
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const clean=(x,max)=>{if(typeof x!=='string')throw fail('Mensagem ou apelido inválido.');const s=x.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim();if(!s||s.length>max)throw fail('Texto deve ter entre 1 e '+max+' caracteres.');return s};
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{12,80}$/.test(x);
function actor(b){if(typeof b.actorToken!=='string'||!(/^[a-f0-9]{64}$/).test(b.actorToken))throw fail('Identificador do perfil inválido.');return createHash('sha256').update('direct:'+b.role+':'+b.actorToken).digest('hex')}
const isSST=b=>b.role==='Profissional de SST';
const findThread=(threads,b,hash)=>isSST(b)?threads.find(t=>t.id===b.threadId):threads.find(t=>t.owner===hash);
function active(rows,now){return (rows||[]).filter(t=>t.updated>now-AGE).map(t=>({...t,messages:t.messages.filter(m=>m.at>now-AGE).slice(-MAX_MESSAGES)}))}
function view(threads,b,hash,revision){
 const thread=findThread(threads,b,hash);
 return {revision:revision||'empty',threads:isSST(b)?threads.slice().sort((a,c)=>c.updated-a.updated).map(t=>({id:t.id,name:t.name,role:t.role,avatar:t.avatar,updated:t.updated,lastRole:t.messages.at(-1)?.role||null})):[],thread:thread?{id:thread.id,name:thread.name,role:thread.role,avatar:thread.avatar,messages:thread.messages.map(m=>({id:m.id,name:m.name,role:m.role,avatar:m.avatar,at:m.at,text:m.text,mine:m.actor===hash}))}:null};
}
export async function processDirect(store,b,clock=Date.now){
 const hash=actor(b),now=clock();
 if(!['Colaborador','RH','CEO','Profissional de SST'].includes(b.role))throw fail('Perfil inválido.',403);
 if(!isSST(b)&&b.threadId)throw fail('Somente SST pode selecionar outras conversas.',403);
 if(b.operation==='dm-sync'){
  if(typeof store.getRevision==='function'&&b.knownDmRevision){const rev=await store.getRevision(KEY)||'empty';if(rev===b.knownDmRevision)return{unchanged:true,revision:rev}}
  const s=await store.getWithMetadata(KEY);return view(active(s?.data?.threads,now),b,hash,s?.etag);
 }
 if(!validId(b.id))throw fail('Identificador de mensagem inválido.');
 const sending=b.operation==='dm-send',name=sending?clean(b.name,40):'',text=sending?clean(b.text,500):'',avatar=sending?b.avatar:'initial';
 if(sending&&!(typeof avatar==='string'&&/^(initial|p[1-9])$/.test(avatar)))throw fail('Avatar inválido.');
 for(let i=0;i<7;i++){
  const s=await store.getWithMetadata(KEY),threads=active(s?.data?.threads,now);
  let t=findThread(threads,b,hash);
  if(!t){
   if(!sending||isSST(b))throw fail('Conversa indisponível. Atualize a lista.',404);
   if(threads.length>=MAX_THREADS)throw fail('Limite de conversas da demonstração atingido.',413);
   t={id:randomUUID(),owner:hash,role:b.role,name,avatar,updated:now,messages:[]};threads.push(t);
  }
  const found=t.messages.find(m=>m.id===b.id);
  if(!sending){
   if(!found)return view(threads,b,hash,s?.etag);
   if(found.actor!==hash)throw fail('Só é possível apagar mensagens próprias.',403);
   t.messages=t.messages.filter(m=>m.id!==b.id);
  }else{
   if(found){if(found.actor!==hash||found.text!==text)throw fail('Identificador já utilizado.',409);return view(threads,b,hash,s?.etag)}
   if(t.messages.some(m=>m.actor===hash&&m.at>now-1500))throw fail('Aguarde um instante antes de enviar outra mensagem.',429);
   t.messages.push({id:b.id,actor:hash,name,role:b.role,text,avatar,at:now});t.messages=t.messages.slice(-MAX_MESSAGES);
   if(!isSST(b)){t.name=name;t.avatar=avatar}
  }
  t.updated=Math.max(t.updated,now);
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
 return (isSST(b)?threads:threads.filter(t=>t.owner===hash)).map(t=>({
  id:t.id,name:isSST(b)?t.name:'Equipe de SST',role:isSST(b)?t.role:'Profissional de SST',
  entries:t.messages.filter(m=>isSST(b)?m.role!=='Profissional de SST':m.role==='Profissional de SST').map(m=>({id:m.id,at:m.at}))
 })).filter(t=>t.entries.length);
}
