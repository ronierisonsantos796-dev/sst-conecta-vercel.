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
 const audio=/^audio\/(webm|ogg|mp4|mpeg|wav|x-wav|aac)(;.*)?$/i.test(a.mime||'');
 if(!audio&&!/\.(pdf|png|jpe?g|webp|gif|txt|csv|docx?|xlsx?|pptx?|zip)$/i.test(name))throw fail('Formato de arquivo não permitido.');
 const mime=audio?a.mime.split(';')[0].toLowerCase():'application/octet-stream';
 return {name,mime,bytes:bytes.length,digest:hash(bytes),base64:bytes.toString('base64'),audio};
}
export const attachmentKey=(actor,id,digest)=>'dm-file:'+actor+':'+id+':'+digest;
