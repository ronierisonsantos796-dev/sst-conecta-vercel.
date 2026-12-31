import {companyId,validCompanyId} from './tenant.mjs';
import { timingSafeEqual, createHmac, randomBytes, pbkdf2Sync, createHash } from 'node:crypto';
// Somente para a demonstração acadêmica: três PINs distintos. Acesso de
// colaborador é aberto, mas a função de registros mantém permissões no servidor.
export const roleEnv=Object.freeze({'CEO':'SST_CODE_CEO','Profissional de SST':'SST_CODE_SST','RH':'SST_CODE_RH'});
export function safeEqual(a,b){if(typeof a!=='string'||typeof b!=='string'||!a||!b)return false;const A=Buffer.from(a),B=Buffer.from(b);return A.length===B.length&&timingSafeEqual(A,B)}
export function codesConfigured(env=process.env){if(individualMode(env))return accountsFromEnv(env)!==null&&!!sessionKey(env);const keys=Object.values(roleEnv).map(k=>env[k]);return keys.every(k=>typeof k==='string'&&/^[0-9]{3}$/.test(k))&&new Set(keys).size===keys.length}
// Sessão de duas horas, sem gravar PIN no navegador. Assinatura ligada ao
// perfil e PIN atuais; a credencial Redis fica exclusivamente no servidor.
const SESSION_AGE=2*60*60*1000;
const sessionKey=env=>[env.SST_SESSION_SECRET,env.UPSTASH_REDIS_REST_TOKEN,env.KV_REST_API_TOKEN].find(x=>typeof x==='string'&&x.length>=32);
const sign=(role,body,env)=>createHmac('sha256',sessionKey(env)).update(JSON.stringify(['sst-session-v1',role,env[roleEnv[role]],body])).digest('hex');
export function issueSession(role,code,env=process.env,now=Date.now()){
 if(individualMode(env))return null;
 if(!codesConfigured(env)||!Object.hasOwn(roleEnv,role)||!safeEqual(env[roleEnv[role]],code)||!sessionKey(env))return null;
 const body='s1.'+(now+SESSION_AGE)+'.'+randomBytes(24).toString('hex');return body+'.'+sign(role,body,env);
}
export function checkRole(role,code,env=process.env,now=Date.now()){
 if(individualMode(env))return !!individualIdentity(role,code,env,now);
 if(!codesConfigured(env))return false;if(role==='Colaborador')return code===''||code==null;
 if(!Object.hasOwn(roleEnv,role))return false;if(safeEqual(env[roleEnv[role]],code))return true;
 if(typeof code!=='string'||!sessionKey(env)||!/^s1\.\d{13}\.[a-f0-9]{48}\.[a-f0-9]{64}$/.test(code))return false;
 const parts=code.split('.'),expires=Number(parts[1]);return expires>now&&expires<=now+SESSION_AGE&&safeEqual(parts[3],sign(role,parts.slice(0,3).join('.'),env));
}

// Optional individually authenticated mode. The deployment must provision
// unique accounts with salted PBKDF2 password hashes, not raw passwords.
export const individualMode=env=>env.SST_AUTH_MODE==='individual';
const ALL_ROLES=['CEO','Profissional de SST','RH','Colaborador'];
const LOGIN_RE=/^[a-z0-9._-]{3,60}$/;
let cachedAccountsRaw,cachedAccountsValue;
export function accountsFromEnv(env=process.env){
 const raw=env.SST_ACCOUNTS_JSON;
 if(raw===cachedAccountsRaw&&cachedAccountsValue!==undefined)return cachedAccountsValue;
 let result=null;
 try{
  const rows=JSON.parse(raw);if(!Array.isArray(rows)||rows.length<1||rows.length>200)throw Error();
  const ids=new Set();
  for(const a of rows){
   if(!a||!LOGIN_RE.test(a.login)||ids.has(a.login)||typeof a.name!=='string'||!a.name.trim()||a.name.length>40||!ALL_ROLES.includes(a.role)||typeof a.hash!=='string'||!/^pbkdf2-sha256:600000:[a-f0-9]{32}:[a-f0-9]{64}$/.test(a.hash))throw Error();
   if(a.companyId!==undefined&&!validCompanyId(a.companyId)||a.companyName!==undefined&&(typeof a.companyName!=='string'||!a.companyName.trim()||a.companyName.length>80))throw Error();
   if(a.totp!==undefined&&(typeof a.totp!=='string'||! /^[A-Z2-7]{32}$/.test(a.totp)))throw Error();
   ids.add(a.login);
  }
  const companies=new Set(rows.map(companyId));
  for(const id of companies){const members=rows.filter(a=>companyId(a)===id);if(!members.some(a=>a.role==='Profissional de SST')||new Set(members.map(a=>a.companyName||'')).size>1)throw Error();}
  result=rows;
 }catch{}
 cachedAccountsRaw=raw;cachedAccountsValue=result;return result;
}
const accountSign=(a,body,env)=>createHmac('sha256',sessionKey(env)).update(JSON.stringify(['sst-account-v1',a.login,a.name,a.role,a.hash,companyId(a),a.companyName||'',...(a.totp?[a.totp]:[]),body])).digest('hex');
export function totpCounter(secret,code,now=Date.now()){
 if(typeof secret!=='string'||! /^[A-Z2-7]{32}$/.test(secret)||typeof code!=='string'||! /^\d{6}$/.test(code))return null;
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let value=0,bits=0;const raw=[];
 for(const c of secret){value=(value<<5)|alphabet.indexOf(c);bits+=5;if(bits>=8){bits-=8;raw.push((value>>bits)&255)}}
 const t=Math.floor(now/30000);
 for(const counter of [t,t-1,t+1]){if(counter<0)continue;const buf=Buffer.alloc(8);buf.writeBigUInt64BE(BigInt(counter));const mac=createHmac('sha1',Buffer.from(raw)).update(buf).digest(),offset=mac[mac.length-1]&15;const n=(mac.readUInt32BE(offset)&0x7fffffff)%1_000_000;if(safeEqual(String(n).padStart(6,'0'),code))return counter}
 return null;
}
export function authenticateIndividual(login,password,env=process.env,now=Date.now(),otp=''){
 if(!individualMode(env)||!codesConfigured(env)||typeof login!=='string'||typeof password!=='string'||password.length>256)return null;
 const user=login.trim().toLowerCase(),a=accountsFromEnv(env).find(x=>x.login===user);
 const salt=a?a.hash.split(':')[2]:'574fcb90d34b410c94bc6eebf54135bc';
 const actual=pbkdf2Sync(password,Buffer.from(salt,'hex'),600000,32,'sha256').toString('hex');
 if(!a||!safeEqual(actual,a.hash.split(':')[3]))return null;
 const mfaCounter=a.totp?totpCounter(a.totp,otp,now):null;if(a.totp&&mfaCounter===null)return {mfaRequired:true};
 const body='s2.'+Buffer.from(a.login).toString('base64url')+'.'+(now+SESSION_AGE)+'.'+randomBytes(24).toString('hex');
 const identity={login:a.login,name:a.name,role:a.role,companyId:companyId(a),companyName:a.companyName||(companyId(a)==='default'?'Empresa principal':companyId(a))};
 return {identity,session:body+'.'+accountSign(a,body,env),...(mfaCounter!==null?{mfaCounter}:{})};
}
export function individualIdentity(role,code,env=process.env,now=Date.now()){
 if(!individualMode(env)||!sessionKey(env)||typeof code!=='string'||!/^s2\.[A-Za-z0-9_-]{4,80}\.\d{13}\.[a-f0-9]{48}\.[a-f0-9]{64}$/.test(code))return null;
 const p=code.split('.'),login=Buffer.from(p[1],'base64url').toString('utf8'),a=accountsFromEnv(env)?.find(x=>x.login===login);
 if(!a||a.role!==role||Number(p[2])<=now||Number(p[2])>now+SESSION_AGE||!safeEqual(p[4],accountSign(a,p.slice(0,4).join('.'),env)))return null;
 return {login:a.login,name:a.name,role:a.role,companyId:companyId(a),companyName:a.companyName||(companyId(a)==='default'?'Empresa principal':companyId(a))};
}
// A server-owned stable opaque identifier redirects new collaborator followups
// to the account instead of trusting a browser-supplied token.
export function individualFollowToken(identity,env=process.env){
 return createHmac('sha256',sessionKey(env)).update('sst-follow-account:'+(companyId(identity)==='default'?'':companyId(identity)+':')+identity.login).digest('hex');
}
