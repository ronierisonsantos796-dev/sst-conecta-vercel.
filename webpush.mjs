// Web Push standards: RFC 8291 (aes128gcm), RFC 8292 (VAPID).
import {generateKeyPairSync,createPrivateKey,sign,createECDH,randomBytes,createHmac,createCipheriv} from 'node:crypto';
import {ownerHash} from './followups.mjs';
export const PUSH_OPERATIONS=['push-key','push-subscribe','push-unsubscribe'];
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
export async function sendFollowPush(store,owner,clock=Date.now,fetcher=globalThis.fetch){
 if(!owner)return{accepted:0,attempted:0};
 const rows=(await store.getWithMetadata(SUBS))?.data?.rows||[];
 const targets=rows.filter(x=>x.owner===owner&&safePushEndpoint(x.endpoint)).slice(-5);
 if(!targets.length)return{accepted:0,attempted:0};
 const k=await keys(store),expired=[];
 const result=await Promise.all(targets.map(async sub=>{
  try{const response=await fetcher(sub.endpoint,{method:'POST',redirect:'error',headers:{Authorization:authorization(sub.endpoint,k,clock()),TTL:'86400',Urgency:'normal','Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream'},body:encryptPush(sub,'{"type":"followup"}'),signal:AbortSignal.timeout(6000)});
   if(response.status===404||response.status===410)expired.push(sub.endpoint);
   return response.ok;
  }catch{return false}
 }));
 if(expired.length)try{await update(store,SUBS,old=>({rows:(old?.rows||[]).filter(x=>!expired.includes(x.endpoint)||x.owner!==owner)}))}catch{}
 return{accepted:result.filter(Boolean).length,attempted:targets.length};
}
