import { timingSafeEqual, createHmac, randomBytes } from 'node:crypto';
// Somente para a demonstração acadêmica: três PINs distintos. Acesso de
// colaborador é aberto, mas a função de registros mantém permissões no servidor.
export const roleEnv=Object.freeze({'CEO':'SST_CODE_CEO','Profissional de SST':'SST_CODE_SST','RH':'SST_CODE_RH'});
export function safeEqual(a,b){if(typeof a!=='string'||typeof b!=='string'||!a||!b)return false;const A=Buffer.from(a),B=Buffer.from(b);return A.length===B.length&&timingSafeEqual(A,B)}
export function codesConfigured(env=process.env){const keys=Object.values(roleEnv).map(k=>env[k]);return keys.every(k=>typeof k==='string'&&/^[0-9]{3}$/.test(k))&&new Set(keys).size===keys.length}
// Sessão de duas horas, sem gravar PIN no navegador. Assinatura ligada ao
// perfil e PIN atuais; a credencial Redis fica exclusivamente no servidor.
const SESSION_AGE=2*60*60*1000;
const sessionKey=env=>[env.SST_SESSION_SECRET,env.UPSTASH_REDIS_REST_TOKEN,env.KV_REST_API_TOKEN].find(x=>typeof x==='string'&&x.length>=32);
const sign=(role,body,env)=>createHmac('sha256',sessionKey(env)).update(JSON.stringify(['sst-session-v1',role,env[roleEnv[role]],body])).digest('hex');
export function issueSession(role,code,env=process.env,now=Date.now()){
 if(!codesConfigured(env)||!Object.hasOwn(roleEnv,role)||!safeEqual(env[roleEnv[role]],code)||!sessionKey(env))return null;
 const body='s1.'+(now+SESSION_AGE)+'.'+randomBytes(24).toString('hex');return body+'.'+sign(role,body,env);
}
export function checkRole(role,code,env=process.env,now=Date.now()){
 if(!codesConfigured(env))return false;if(role==='Colaborador')return code===''||code==null;
 if(!Object.hasOwn(roleEnv,role))return false;if(safeEqual(env[roleEnv[role]],code))return true;
 if(typeof code!=='string'||!sessionKey(env)||!/^s1\.\d{13}\.[a-f0-9]{48}\.[a-f0-9]{64}$/.test(code))return false;
 const parts=code.split('.'),expires=Number(parts[1]);return expires>now&&expires<=now+SESSION_AGE&&safeEqual(parts[3],sign(role,parts.slice(0,3).join('.'),env));
}
