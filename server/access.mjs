import { timingSafeEqual } from 'node:crypto';
// Somente para a demonstração acadêmica: três PINs distintos. Acesso de
// colaborador é aberto, mas a função de registros mantém permissões no servidor.
export const roleEnv=Object.freeze({'CEO':'SST_CODE_CEO','Profissional de SST':'SST_CODE_SST','RH':'SST_CODE_RH'});
export function safeEqual(a,b){if(typeof a!=='string'||typeof b!=='string'||!a||!b)return false;const A=Buffer.from(a),B=Buffer.from(b);return A.length===B.length&&timingSafeEqual(A,B)}
export function codesConfigured(env=process.env){const keys=Object.values(roleEnv).map(k=>env[k]);return keys.every(k=>typeof k==='string'&&/^[0-9]{3}$/.test(k))&&new Set(keys).size===keys.length}
export function checkRole(role,code,env=process.env){if(!codesConfigured(env))return false;if(role==='Colaborador')return code===''||code==null;return Object.hasOwn(roleEnv,role)&&safeEqual(env[roleEnv[role]],code)}
