import {createHash} from 'node:crypto';
const fail=(m,status=400)=>Object.assign(Error(m),{status});
const hash=x=>createHash('sha256').update(x).digest('hex');
export const PROFILE_OPERATIONS=['profile-set','profile-get','profile-image'];
export const photoRef=b=>{if(!/^[a-f0-9]{64}$/.test(b.actorToken||''))throw fail('Sessão inválida.');return 'photo-'+hash('profile:'+b.role+':'+b.actorToken)};
export const validAvatar=(v,b)=>/^(initial|p[1-9])$/.test(v||'')||v===photoRef(b);
export async function processProfile(store,b){
 const ref=photoRef(b),key='profile:'+ref;
 if(b.operation==='profile-image'){
  if(!/^photo-[a-f0-9]{64}$/.test(b.ref||''))throw fail('Foto inválida.');
  const s=await store.getWithMetadata('profile:'+b.ref);
  return {image:s?.data?.image||null};
 }
 if(b.operation==='profile-get'){const s=await store.getWithMetadata(key);return {avatar:s?.data?.avatar||null,image:s?.data?.image||null}}
 const old=await store.getWithMetadata(key);
 let image=old?.data?.image||null,avatar=b.avatar;
 if(b.image!==undefined){
  if(typeof b.image!=='string'||b.image.length>35000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(b.image))throw fail('Foto inválida ou muito grande.');
  const bytes=Buffer.from(b.image.split(',')[1],'base64');
  if(bytes.length<50||bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217)throw fail('Envie uma foto JPEG válida.');
  image=b.image;avatar=ref;
 }else if(!/^(initial|p[1-9])$/.test(avatar||''))throw fail('Avatar inválido.');
 const result=await store.setJSON(key,{avatar,image},old?{onlyIfMatch:old.etag}:{onlyIfNew:true});
 if(!result.modified)throw fail('Perfil alterado em outro dispositivo. Tente novamente.',409);
 return {avatar,image};
}
export function validateAttachment(a){
 if(!a||typeof a.name!=='string'||typeof a.base64!=='string'||a.base64.length>2796204||! /^[A-Za-z0-9+/]+={0,2}$/.test(a.base64))throw fail('Anexo inválido ou maior que 2 MB.',413);
 const name=a.name.replace(/[\x00-\x1f\x7f/\\]/g,'_').trim().slice(0,120);
 const bytes=Buffer.from(a.base64,'base64');if(!name||!bytes.length||bytes.length>2097152)throw fail('Anexo inválido ou maior que 2 MB.',413);
 const aliases={'audio/x-wav':'audio/wav','audio/mp3':'audio/mpeg','audio/x-m4a':'audio/mp4','audio/m4a':'audio/mp4','audio/x-aac':'audio/aac'};
 const rawMime=String(a.mime||'').split(';')[0].toLowerCase(),mimeCandidate=aliases[rawMime]||rawMime;
 const audio=/^audio\/(webm|ogg|mp4|mpeg|wav|aac|flac|3gpp|opus)$/i.test(mimeCandidate);
 if(!audio&&!/\.(pdf|png|jpe?g|webp|gif|txt|csv|docx?|xlsx?|pptx?|zip)$/i.test(name))throw fail('Formato de arquivo não permitido.');
 const mime=audio?mimeCandidate:'application/octet-stream';
 return {name,mime,bytes:bytes.length,digest:hash(bytes),base64:bytes.toString('base64'),audio};
}
export const attachmentKey=(actor,id,digest)=>'dm-file:'+actor+':'+id+':'+digest;

// Anexos maiores são persistidos em blocos pequenos. O manifesto somente é
// gravado depois dos blocos; o formato inline anterior continua legível.
const ATTACHMENT_CHUNK=240000;
export async function saveDmAttachment(store,key,file){
 if(await store.getWithMetadata(key))return;
 if(file.base64.length<=ATTACHMENT_CHUNK){const saved=await store.setJSON(key,file,{onlyIfNew:true});if(!saved.modified&&!await store.getWithMetadata(key))throw fail('Não foi possível guardar o anexo.',503);return}
 const {base64,...metadata}=file,n=Math.ceil(base64.length/ATTACHMENT_CHUNK);
 for(let i=0;i<n;i+=4){await Promise.all(Array.from({length:Math.min(4,n-i)},(_,j)=>i+j).map(async part=>{
  const partKey=key+':part:'+part,value=base64.slice(part*ATTACHMENT_CHUNK,(part+1)*ATTACHMENT_CHUNK);
  const saved=await store.setJSON(partKey,{base64:value},{onlyIfNew:true});if(!saved.modified){const old=await store.getWithMetadata(partKey);if(old?.data?.base64!==value)throw fail('Não foi possível guardar o anexo.',503)}
 }))}
 const saved=await store.setJSON(key,{...metadata,parts:n},{onlyIfNew:true});
 if(!saved.modified&&!await store.getWithMetadata(key))throw fail('Não foi possível guardar o anexo.',503);
}
export async function loadDmAttachment(store,key){
 const f=await store.getWithMetadata(key);if(!f)return null;if(typeof f.data.base64==='string')return f.data;
 const {parts,...metadata}=f.data;if(!Number.isInteger(parts)||parts<1||parts>12)throw fail('Anexo indisponível.',404);
 const chunks=[];for(let i=0;i<parts;i+=4){const group=await Promise.all(Array.from({length:Math.min(4,parts-i)},(_,j)=>store.getWithMetadata(key+':part:'+(i+j))));for(const v of group){if(typeof v?.data?.base64!=='string')throw fail('Anexo indisponível.',404);chunks.push(v.data.base64)}}
 const base64=chunks.join(''),bytes=Buffer.from(base64,'base64');if(bytes.length!==metadata.bytes||hash(bytes)!==metadata.digest)throw fail('Anexo indisponível.',404);return {...metadata,base64};
}
export async function deleteDmAttachment(store,key){
 if(typeof store.removeJSON!=='function')return;
 const f=await store.getWithMetadata(key);if(!f)return;
 if(!await store.removeJSON(key,f.etag))return;
 const n=f.data.parts;if(Number.isInteger(n)&&n>0&&n<=12)for(let i=0;i<n;i+=4){await Promise.all(Array.from({length:Math.min(4,n-i)},(_,j)=>i+j).map(async part=>{const k=key+':part:'+part,v=await store.getWithMetadata(k);if(v)await store.removeJSON(k,v.etag)}))}
}
