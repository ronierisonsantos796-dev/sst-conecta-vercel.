import {createHash} from 'node:crypto';
import {individualMode,codesConfigured,authenticateIndividual,individualFollowToken} from './access.mjs';
const json=(status,obj)=>new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
// Per-account and per-network limits shared across instances. No raw login,
// password, IP or credential is persisted.
async function reserve(store,key,cap,now){
 for(let i=0;i<12;i++){
  const old=await store.getWithMetadata(key),v=old?.data,active=v&&v.until>now,count=active?Number(v.count):0;
  if(!Number.isInteger(count)||count<0||count>=cap)return false;
  const saved=await store.setJSON(key,{count:count+1,until:active?v.until:now+600000},{...(old?{onlyIfMatch:old.etag}:{onlyIfNew:true}),ttlSeconds:600});
  if(saved.modified)return true;
  await new Promise(r=>setTimeout(r,10+Math.floor(Math.random()*40)));
 }return false;
}
export function authHandler(getStore,env=process.env,clock=()=>Date.now()){
 return async(req,ctx={})=>{
  const individual=individualMode(env);
  if(req.method==='GET')return json(200,{mode:individual?'individual':'demo',configured:individual?codesConfigured(env):true});
  if(req.method!=='POST')return json(405,{error:'Método não permitido.'});
  if(!individual)return json(403,{error:'Acesso individual ainda não ativado pelo administrador.'});
  if(!codesConfigured(env))return json(503,{error:'Contas individuais ainda não configuradas.'});
  let b;try{const raw=await req.text();if(raw.length>2500)return json(413,{error:'Requisição muito grande.'});b=JSON.parse(raw)}catch{return json(400,{error:'Dados inválidos.'})}
  if(typeof b?.login!=='string'||b.login.length>60||typeof b.password!=='string'||b.password.length>256)return json(400,{error:'Dados inválidos.'});
  try{
   const store=getStore(),now=clock(),key=(kind,v)=>'auth-rate:'+createHash('sha256').update(kind+':'+v).digest('hex');
   const ip=ctx?.ip||req.headers.get('x-vercel-forwarded-for')?.split(',')[0]||'unknown';
   if(!await reserve(store,key('network',ip),50,now)||!await reserve(store,key('account',b.login.trim().toLowerCase()),8,now))return json(429,{error:'Muitas tentativas. Aguarde alguns minutos.'});
   const result=authenticateIndividual(b.login,b.password,env,now,b.otp);
   if(!result)return json(401,{error:'Usuário ou senha incorretos.'});
   if(result.mfaRequired)return json(401,{error:'Informe o código de 6 dígitos do seu autenticador.',mfaRequired:true});
   if(result.mfaCounter!==undefined){
    const key='mfa-replay:'+createHash('sha256').update(result.identity.login+':'+result.mfaCounter).digest('hex');
    const reserved=await store.setJSON(key,{used:true},{onlyIfNew:true,ttlSeconds:120});
    if(!reserved.modified)return json(401,{error:'Código já utilizado. Aguarde o próximo código.',mfaRequired:true});
    delete result.mfaCounter;
   }
   return json(200,{...result,...(result.identity.role==='Colaborador'?{followToken:individualFollowToken(result.identity,env)}:{})});
  }catch{return json(503,{error:'Autenticação temporariamente indisponível.'})}
 };
}
