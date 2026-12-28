// Minimal Upstash REST adapter. Only the backend sees the credentials.
// Redis holds a hash with data and a unique revision. Lua performs atomic
// compare-and-set so parallel requests can't silently overwrite one another.
import { randomUUID } from 'node:crypto';
const CAS = `
local current = redis.call('HGET', KEYS[1], 'rev')
if ARGV[1] == 'new' then
  if redis.call('EXISTS', KEYS[1]) ~= 0 then return 0 end
elseif not current or current ~= ARGV[2] then
  return 0
end
redis.call('HSET', KEYS[1], 'rev', ARGV[3], 'data', ARGV[4])
if tonumber(ARGV[5]) and tonumber(ARGV[5]) > 0 then redis.call('EXPIRE', KEYS[1], ARGV[5]) end
return 1
`;
const storageError = message => Object.assign(new Error(message),{status:503});
export function makeRedisStore(env=process.env,fetcher=globalThis.fetch) {
 const endpoint=env.UPSTASH_REDIS_REST_URL||env.KV_REST_API_URL;
 const token=env.UPSTASH_REDIS_REST_TOKEN||env.KV_REST_API_TOKEN;
 let base;
 try {
  base=new URL(endpoint);
  if(base.protocol!=='https:'||!base.hostname.endsWith('.upstash.io')||base.username||base.password||base.search||base.hash||!(base.pathname===''||base.pathname==='/')||!token)throw Error();
 } catch { throw storageError('Banco compartilhado não configurado: conecte o Redis Upstash nas variáveis de ambiente da Vercel.'); }
 const command=async args=>{
  try{
   const response=await fetcher(base.origin,{
    method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(args),signal:AbortSignal.timeout(7000),cache:'no-store'
   });
   if(!response.ok)throw Error();
   const body=await response.json();
   if(body.error||!Object.hasOwn(body,'result'))throw Error();
   return body.result;
  }catch{throw storageError('Banco compartilhado temporariamente indisponível. Confira a conexão Redis e a cota gratuita.');}
 };
 return {
  async getRevision(key) {
   const result=await command(['HGET','sst-conecta:v1:'+key,'rev']);
   if(result!==null&&typeof result!=='string')throw storageError('Resposta inválida do banco compartilhado.');
   return result;
  },
  async getWithMetadata(key) {
   const result=await command(['HMGET','sst-conecta:v1:'+key,'rev','data']);
   if(!Array.isArray(result)||result.length!==2)throw storageError('Resposta inválida do banco compartilhado.');
   const [rev,raw]=result;
   if(rev===null&&raw===null)return null;
   if(typeof rev!=='string'||typeof raw!=='string')throw storageError('Registro do banco inconsistente.');
   let data;try{data=JSON.parse(raw)}catch{throw storageError('Registro do banco inconsistente.')}
   if(!data||typeof data!=='object'||Array.isArray(data))throw storageError('Registro do banco inconsistente.');
   return {data,etag:rev};
  },
  async setJSON(key,data,options) {
   if(!options?.onlyIfNew&&typeof options?.onlyIfMatch!=='string')throw Error('Gravação sem controle de concorrência.');
   const newRev=randomUUID(),serialized=JSON.stringify(data);
   const result=await command(['EVAL',CAS,1,'sst-conecta:v1:'+key,options.onlyIfNew?'new':'match',options.onlyIfMatch||'',newRev,serialized,String(options.ttlSeconds||0)]);
   if(result!==0&&result!==1)throw storageError('Resposta de gravação inválida.');
   return {modified:result===1,etag:result===1?newRev:undefined};
  }
 };
}
export const getStore=()=>makeRedisStore();
