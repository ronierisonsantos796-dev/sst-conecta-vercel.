// Web Push standards: RFC 8291 (aes128gcm), RFC 8292 (VAPID).
import {createHash,generateKeyPairSync,createPrivateKey,sign,createECDH,randomBytes,createHmac,createCipheriv} from 'node:crypto';
import {ownerHash} from './followups.mjs';
export const PUSH_OPERATIONS=['push-key','push-subscribe','push-unsubscribe'];
export const COMM_PUSH_OPERATIONS=['comm-push-key','comm-push-subscribe','comm-push-status','comm-push-preview','comm-push-quiet','comm-push-test','comm-push-unsubscribe'];
const ROLES=['Colaborador','Profissional de SST','RH','CEO'];
export function communicationActor(b){
 if(!ROLES.includes(b.role)||typeof b.actorToken!=='string'||!/^[a-f0-9]{64}$/.test(b.actorToken))throw fail('Identificador do perfil inválido.');
 return createHash('sha256').update('direct:'+b.role+':'+b.actorToken).digest('hex');
}
const KEYS='webpush-keys-v1',SUBS='webpush-subs-v1';
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const b64=x=>Buffer.from(x).toString('base64url');
const decode=x=>Buffer.from(x,'base64url');
const extract=(salt,x)=>createHmac('sha256',salt).update(x).digest();
const expand=(prk,info,n)=>createHmac('sha256',prk).update(info).update(Buffer.from([1])).digest().subarray(0,n);
const update=async(store,key,fn)=>{
 for(let i=0;i<7;i++){const s=await store.getWithMetadata(key),next=fn(s?.data);if(next===null)return s?.data;const saved=await store.setJSON(key,next,s?{onlyIfMatch:s.etag}:{onlyIfNew:true});if(saved.modified)return next}
 throw fail('Muitas atualizações simultâneas. Tente novamente.',409);
};
async function keys(store){
 const state=await store.getWithMetadata(KEYS);
 if(state?.data?.privateJwk)return state.data;
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),privateJwk=pair.privateKey.export({format:'jwk'});
 const publicKey=b64(Buffer.concat([Buffer.from([4]),decode(privateJwk.x),decode(privateJwk.y)]));
 return update(store,KEYS,old=>old?.privateJwk?null:{privateJwk,publicKey});
}
export function safePushEndpoint(input){
 if(typeof input!=='string'||input.length>2048)return false;
 try{const u=new URL(input),h=u.hostname;
  return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&!u.hash&&u.pathname.length>1&&
  (h==='fcm.googleapis.com'||h==='updates.push.services.mozilla.com'||h==='push.services.mozilla.com'||h==='web.push.apple.com'||h.endsWith('.push.apple.com')||h.endsWith('.notify.windows.com'));
 }catch{return false}
}
function cleanSubscription(s){
 if(!s||!safePushEndpoint(s.endpoint)||typeof s.keys?.p256dh!=='string'||typeof s.keys?.auth!=='string'||!/^[A-Za-z0-9_-]+$/.test(s.keys.p256dh)||!/^[A-Za-z0-9_-]+$/.test(s.keys.auth))throw fail('Assinatura de notificações inválida ou navegador não compatível.');
 const pub=decode(s.keys.p256dh),auth=decode(s.keys.auth);
 if(pub.length!==65||pub[0]!==4||auth.length!==16)throw fail('Chaves de notificações inválidas.');
 try{const e=createECDH('prime256v1');e.generateKeys();e.computeSecret(pub)}catch{throw fail('Chaves de notificações inválidas.')}
 return{endpoint:s.endpoint,keys:{p256dh:b64(pub),auth:b64(auth)}};
}
export async function processPush(store,b,clock=Date.now){
 if(b.role!=='Colaborador')throw fail('Notificações reservadas ao colaborador.',403);
 const owner=ownerHash(b.followToken);if(!owner)throw fail('Identificador de acompanhamento inválido.');
 if(b.operation==='push-key')return{publicKey:(await keys(store)).publicKey};
 if(b.operation==='push-subscribe'){
  const sub=cleanSubscription(b.subscription);
  await update(store,SUBS,old=>{
   const rows=(old?.rows||[]).filter(x=>x.endpoint!==sub.endpoint&&x.updated>clock()-180*86400000);
   if(rows.length>=1000)throw fail('Limite de notificações da demonstração atingido.',413);
   return{rows:[...rows,{...sub,owner,updated:clock()}]};
  });
  return{enabled:true};
 }
 if(b.operation==='push-unsubscribe'){
  if(!safePushEndpoint(b.endpoint))throw fail('Assinatura inválida.');
  await update(store,SUBS,old=>({rows:(old?.rows||[]).filter(x=>!(x.endpoint===b.endpoint&&x.owner===owner))}));
  return{enabled:false};
 }
 throw fail('Operação inválida.');
}
// Registration is scoped to the authenticated profile and tenant. One profile
// per browser subscription; re-registration replaces its previous destination.
export async function processCommunicationPush(store,b,clock=Date.now){
 const direct=communicationActor(b),match=x=>x.role===b.role&&x.direct===direct;
 if(b.operation==='comm-push-key')return{publicKey:(await keys(store)).publicKey};
 if(b.operation==='comm-push-subscribe'){
  const sub=cleanSubscription(b.subscription);
  const owner=b.role==='Colaborador'?ownerHash(b.followToken):null;
  if(b.role==='Colaborador'&&!owner)throw fail('Identificador de retorno inválido.');
  await update(store,SUBS,old=>{
   const rows=(old?.rows||[]).filter(x=>x.endpoint!==sub.endpoint&&x.updated>clock()-180*86400000);
   if(rows.length>=1000)throw fail('Limite de dispositivos cadastrados atingido.',413);
   const previous=(old?.rows||[]).find(x=>x.endpoint===sub.endpoint&&match(x));
   return{rows:[...rows,{...sub,role:b.role,direct,...(owner?{owner}:{}),preview:previous?.preview===true,quietUntil:Number.isFinite(previous?.quietUntil)?previous.quietUntil:0,updated:clock()}]};
  });
  return{enabled:true};
 }
 if(!safePushEndpoint(b.endpoint))throw fail('Assinatura inválida.');
 if(b.operation==='comm-push-status'){
  const rows=(await store.getWithMetadata(SUBS))?.data?.rows||[];
  const row=rows.find(x=>x.endpoint===b.endpoint&&match(x));
  return{enabled:!!row,preview:row?.preview===true,previewSupported:true,testSupported:true,quietSupported:true,quietUntil:Number.isFinite(row?.quietUntil)&&row.quietUntil>clock()?row.quietUntil:0};
 }
 if(b.operation==='comm-push-preview'){
  if(typeof b.preview!=='boolean')throw fail('Preferência inválida.');
  await update(store,SUBS,old=>{const rows=old?.rows||[];if(!rows.some(x=>x.endpoint===b.endpoint&&match(x)))throw fail('Ative as notificações neste aparelho.',404);return{rows:rows.map(x=>x.endpoint===b.endpoint&&match(x)?{...x,preview:b.preview}:x)}});
  return{enabled:true,preview:b.preview,previewSupported:true};
 }
 if(b.operation==='comm-push-quiet'){
  if(![0,60,480].includes(b.minutes))throw fail('Escolha uma duração válida.');
  const until=b.minutes?clock()+b.minutes*60000:0;
  await update(store,SUBS,old=>{const rows=old?.rows||[];if(!rows.some(x=>x.endpoint===b.endpoint&&match(x)))throw fail('Ative as notificações neste aparelho.',404);return{rows:rows.map(x=>x.endpoint===b.endpoint&&match(x)?{...x,quietUntil:until}:x)}});
  return{enabled:true,quietUntil:until,quietSupported:true};
 }
 if(b.operation==='comm-push-test'){
  const now=clock();
  const state=await update(store,SUBS,old=>{
   const rows=old?.rows||[],row=rows.find(x=>x.endpoint===b.endpoint&&match(x));
   if(!row)throw fail('Ative novamente as notificações neste aparelho.',404);
   if(Number.isFinite(row.lastTest)&&now-row.lastTest<15000)throw fail('Aguarde 15 segundos para testar novamente.',429);
   return{rows:rows.map(x=>x.endpoint===b.endpoint&&match(x)?{...x,lastTest:now}:x)};
  });
  const target=state.rows.find(x=>x.endpoint===b.endpoint&&match(x));
  const result=await deliverPush(store,[target],'test',clock,globalThis.fetch);
  return{accepted:result.accepted===1};
 }
 if(b.operation==='comm-push-unsubscribe'){
  await update(store,SUBS,old=>({rows:(old?.rows||[]).filter(x=>!(x.endpoint===b.endpoint&&match(x)))}));
  return{enabled:false};
 }
 throw fail('Operação inválida.');
}
function authorization(endpoint,k,now){
 const aud=new URL(endpoint).origin,head=b64(JSON.stringify({typ:'JWT',alg:'ES256'}));
 const payload=b64(JSON.stringify({aud,exp:Math.floor(now/1000)+3600,sub:'https://sst-conecta-vercel.vercel.app'}));
 const unsigned=head+'.'+payload,signature=sign('sha256',Buffer.from(unsigned),{key:createPrivateKey({key:k.privateJwk,format:'jwk'}),dsaEncoding:'ieee-p1363'});
 return 'vapid t='+unsigned+'.'+b64(signature)+', k='+k.publicKey;
}
export function encryptPush(subscription,message){
 const client=decode(subscription.keys.p256dh),auth=decode(subscription.keys.auth),e=createECDH('prime256v1');const pub=e.generateKeys(),secret=e.computeSecret(client);
 const ikm=expand(extract(auth,secret),Buffer.concat([Buffer.from('WebPush: info\0'),client,pub]),32);
 const salt=randomBytes(16),prk=extract(salt,ikm),cek=expand(prk,Buffer.from('Content-Encoding: aes128gcm\0'),16),nonce=expand(prk,Buffer.from('Content-Encoding: nonce\0'),12);
 const cipher=createCipheriv('aes-128-gcm',cek,nonce),plaintext=Buffer.concat([Buffer.from(message),Buffer.from([2])]);
 const record=Buffer.concat([cipher.update(plaintext),cipher.final(),cipher.getAuthTag()]);
 const rs=Buffer.alloc(4);rs.writeUInt32BE(4096);
 return Buffer.concat([salt,rs,Buffer.from([pub.length]),pub,record]);
}
// Only include a short preview of a committed message or incoming call on an opted-in device.
function clipped(value,max){const chars=Array.from(String(value||'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim());return chars.length>max?chars.slice(0,max-1).join('')+'…':chars.join('')}
const validNoticeId=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{12,80}$/.test(x);
function pushPayload(type,sub,preview){
 const payload={type};
 // Navigation contains only validated opaque IDs; message content and profile
 // information are sent only to recipients that enabled previews.
 if(type==='message'&&preview?.scope==='direct'&&validNoticeId(preview.threadId))Object.assign(payload,{scope:'direct',threadId:preview.threadId,group:preview.threadId});
 if(type==='message'&&preview?.scope==='general'&&validNoticeId(preview.group))Object.assign(payload,{scope:'general',group:preview.group});
 if(type==='call'&&validNoticeId(preview?.callId))Object.assign(payload,{callId:preview.callId});
 if((type==='call'||type==='message')&&Number.isFinite(preview?.at))payload.at=preview.at;
 if(type==='message'&&validNoticeId(preview?.eventId))payload.eventId=preview.eventId;
 if(type==='call'&&validNoticeId(preview?.callId))payload.eventId=preview.callId;
 if(sub.preview===true&&preview&&(type==='message'||type==='call')){
  const sender=clipped(preview.name,40);if(sender)payload.sender=sender;
  if(ROLES.includes(preview.role))payload.senderRole=preview.role;
  if(/^p[1-9]$/.test(preview.avatar||''))payload.avatar=preview.avatar;
  if(type==='message'&&sender)payload.body=clipped(preview.text,180)||(preview.attachment==='audio'?'Mensagem de voz':preview.attachment==='file'?'Arquivo anexado':'Nova mensagem');
  if(type==='call'&&sender)payload.callKind='voice';
 }
 return payload;
}
async function deliverPush(store,targets,type,clock,fetcher,preview){
 if(!targets.length)return{accepted:0,attempted:0};
 const k=await keys(store),expired=[];
 const result=await Promise.all(targets.map(async sub=>{
  try{
   const response=await fetcher(sub.endpoint,{method:'POST',redirect:'error',headers:{Authorization:authorization(sub.endpoint,k,clock()),TTL:type==='call'?'45':type==='test'?'120':'86400',Urgency:['call','message','test'].includes(type)?'high':'normal','Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream'},body:encryptPush(sub,JSON.stringify(pushPayload(type,sub,preview))),signal:AbortSignal.timeout(5000)});
   if(response.status===404||response.status===410)expired.push(sub);
   return response.ok;
  }catch{return false}
 }));
 // Remove only the exact expired registration, not a newly registered profile.
 if(expired.length)try{await update(store,SUBS,old=>({rows:(old?.rows||[]).filter(x=>!expired.some(e=>e.endpoint===x.endpoint&&e.direct===x.direct&&e.owner===x.owner&&e.updated===x.updated))}))}catch{}
 return{accepted:result.filter(Boolean).length,attempted:targets.length};
}
export async function sendFollowPush(store,owner,clock=Date.now,fetcher=globalThis.fetch){
 if(!owner)return{accepted:0,attempted:0};
 const rows=(await store.getWithMetadata(SUBS))?.data?.rows||[];
 return deliverPush(store,rows.filter(x=>x.owner===owner&&safePushEndpoint(x.endpoint)).slice(-5),'followup',clock,fetcher);
}
// Called only after a successful new message/call commit. Recipient is derived
// from the stored conversation/operation, never from a supplied destination.
// Confidential reports stay generic; chat and caller previews require device opt-in.
export async function sendCommunicationPush(store,{type,targetRole,targetDirect,excludeDirect,preview},clock=Date.now,fetcher=globalThis.fetch){
 if(!['message','call'].includes(type)||(!targetDirect&&!ROLES.includes(targetRole)))return{accepted:0,attempted:0};
 const rows=(await store.getWithMetadata(SUBS))?.data?.rows||[];
 const targets=rows.filter(x=>x.direct&&(!targetRole||x.role===targetRole)&&(!targetDirect||x.direct===targetDirect)&&x.direct!==excludeDirect&&(type!=='message'||!(Number.isFinite(x.quietUntil)&&x.quietUntil>clock()))&&safePushEndpoint(x.endpoint)).slice(-100);
 // Bounded fanout per request; batches avoid opening 1000 connections at once.
 let accepted=0,attempted=0;
 for(let i=0;i<targets.length;i+=100){
  const r=await deliverPush(store,targets.slice(i,i+100),type,clock,fetcher,preview);accepted+=r.accepted;attempted+=r.attempted;
 }
 return{accepted,attempted};
}
