// Deployed API boundary. Privileged demonstration PINs may only be exchanged
// for a short-lived signed session, not used directly on operational routes.
import {createHash} from 'node:crypto';
import {checkRole,codesConfigured,individualMode,roleEnv,issueSession,individualIdentity} from './access.mjs';
import {withCompany} from './tenant.mjs';
const json=(status,error,retry)=>new Response(JSON.stringify({error}),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...(retry?{'Retry-After':String(retry)}:{})}});
export const PIN_FAILURE_LIMIT=8,PIN_WINDOW_SECONDS=600;
export function protectHandler(handler,route,getStore,env=process.env,clock=Date.now){
 return async(req,ctx={})=>{
  ctx={...ctx,ip:ctx?.ip||req.headers.get('x-vercel-forwarded-for')?.split(',')[0]||'unknown'};
  if(req.method!=='POST')return handler(req,ctx);
  if(individualMode(env)){
   let b;try{const raw=await req.clone().text();if(Buffer.byteLength(raw)>3_200_000)return json(413,'Dados muito grandes.');b=JSON.parse(raw)}catch{return json(400,'Formato inválido.')}
   const identity=individualIdentity(b?.role,b?.code,env,clock());
   if(!identity)return json(401,'Sessão individual inválida ou expirada. Entre novamente.');
   return withCompany(identity.companyId,()=>handler(req,ctx));
  }
  // Do not bypass the downstream authorization: this layer only restricts raw PINs.
  let b;try{
   if(Number(req.headers.get('content-length')||0)>3_200_000)return json(413,'Dados muito grandes.');
   const raw=await req.clone().text();if(Buffer.byteLength(raw)>3_200_000)return json(413,'Dados muito grandes.');
   b=JSON.parse(raw);
  }catch{return handler(req,ctx)}
  if(!b||!Object.hasOwn(roleEnv,b.role)||typeof b.code!=='string'||!/^\d{3}$/.test(b.code))return handler(req,ctx);
  if(route!=='registros'||b.operation!=='read'||b.requestSession!==true)return json(401,'Entre novamente para obter uma sessão assinada.');
  if(!codesConfigured(env))return json(503,'Acesso compartilhado ainda não configurado.');
  try{
   const now=clock(),valid=checkRole(b.role,b.code,env,now);
   // Trust the hosting platform's forwarded address; do not use arbitrary
   // client-supplied device tokens for throttling PIN guesses.
   const ip=String(ctx?.ip||req.headers.get('x-vercel-forwarded-for')?.split(',')[0]||'unknown').trim().slice(0,128);
   const bucket=createHash('sha256').update('pin-network-v1:'+ip).digest('hex');
   if(!await getStore().guardPinAttempt(bucket,valid,PIN_FAILURE_LIMIT,PIN_WINDOW_SECONDS))return json(429,'Muitas tentativas de acesso. Aguarde 10 minutos.',PIN_WINDOW_SECONDS);
   if(!valid)return json(401,'Código de acesso incorreto para este perfil.');
   if(!issueSession(b.role,b.code,env,now))return json(503,'Sessões seguras não configuradas. O administrador deve definir SST_SESSION_SECRET.');
   return handler(req,ctx);
  }catch{return json(503,'Não foi possível verificar o acesso com segurança. Tente novamente em instantes.')}
 };
}
