// Minimal Upstash REST adapter. Only the backend sees the credentials.
// Redis holds a hash with data and a unique revision. Lua performs atomic
// compare-and-set so parallel requests can't silently overwrite one another.
import {redisNamespace} from './tenant.mjs';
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
// Presença usa conjunto ordenado independente e um único script atômico.
// O membro contém hash do navegador + hash da aba/perfil. Nenhum PIN ou
// identificador original chega ao Redis. Removemos somente presenças expiradas.
const PRESENCE_ATOMIC = `
local now = tonumber(ARGV[1])
local ttl = tonumber(ARGV[2])
local minHeartbeat = tonumber(ARGV[3])
local limit = tonumber(ARGV[4])
local member = ARGV[5] .. ':' .. ARGV[6]
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - ttl)
if ARGV[7] == 'leave' then
  redis.call('ZREM', KEYS[1], member)
else
  local seen = redis.call('ZSCORE', KEYS[1], member)
  if not seen then
    if redis.call('ZCARD', KEYS[1]) >= limit then return -1 end
  end
  if not seen or now - tonumber(seen) >= minHeartbeat then
    redis.call('ZADD', KEYS[1], now, member)
    redis.call('EXPIRE', KEYS[1], math.ceil(ttl / 1000) + 60)
  end
end
local entries = redis.call('ZRANGE', KEYS[1], 0, -1)
local devices = {}
local count = 0
for _, entry in ipairs(entries) do
  local device = string.sub(entry, 1, 64)
  if not devices[device] then devices[device] = true; count = count + 1 end
end
return count
`;
const storageError = message => Object.assign(new Error(message),{status:503});
export function makeRedisStore(env=process.env,fetcher=globalThis.fetch) {
 const prefix=redisNamespace();
 // Installation-wide AI quotas remain global; no business records share them.
 const physicalKey=key=>/^(?:assistente-publico-|doc-ai-limit:)\d{4}-\d{2}-\d{2}$/.test(key)?'sst-conecta:v1:'+key:prefix+key;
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
  async guardPinAttempt(bucket,valid,limit,windowSeconds) {
   if(!/^[a-f0-9]{64}$/.test(bucket))throw Error('Identificador inválido.');
   const script=`local n=tonumber(redis.call('GET',KEYS[1]) or '0')
if n >= tonumber(ARGV[2]) then return 0 end
if ARGV[1] == 'fail' then
  n=redis.call('INCR',KEYS[1])
  if n == 1 then redis.call('EXPIRE',KEYS[1],tonumber(ARGV[3])) end
end
return 1`;
   const result=await command(['EVAL',script,1,'sst-conecta:v1:pin-attempt:'+bucket,valid?'valid':'fail',String(limit),String(windowSeconds)]);
   if(result!==0&&result!==1)throw storageError('Verificação de acesso indisponível.');
   return result===1;
  },
  async updatePresence({now,ttl,minHeartbeat,limit,device,id,leaving}) {
   const result=await command(['EVAL',PRESENCE_ATOMIC,1,prefix+'social-presence-v2',String(now),String(ttl),String(minHeartbeat),String(limit),device,id,leaving?'leave':'join']);
   if(!Number.isInteger(result)||result< -1||result>limit)throw storageError('Resposta de presença inválida.');
   return result;
  },
  async getRevision(key) {
   const result=await command(['HGET',physicalKey(key),'rev']);
   if(result!==null&&typeof result!=='string')throw storageError('Resposta inválida do banco compartilhado.');
   return result;
  },
  async getWithMetadata(key) {
   const result=await command(['HMGET',physicalKey(key),'rev','data']);
   if(!Array.isArray(result)||result.length!==2)throw storageError('Resposta inválida do banco compartilhado.');
   const [rev,raw]=result;
   if(rev===null&&raw===null)return null;
   if(typeof rev!=='string'||typeof raw!=='string')throw storageError('Registro do banco inconsistente.');
   let data;try{data=JSON.parse(raw)}catch{throw storageError('Registro do banco inconsistente.')}
   if(!data||typeof data!=='object'||Array.isArray(data))throw storageError('Registro do banco inconsistente.');
   return {data,etag:rev};
  },
  async removeJSON(key,etag) {
   if(typeof etag!=='string')throw Error('Exclusão sem controle de concorrência.');
   const result=await command(['EVAL',"if redis.call('HGET',KEYS[1],'rev') == ARGV[1] then return redis.call('DEL',KEYS[1]) else return 0 end",1,physicalKey(key),etag]);
   return result===1;
  },
  async setJSON(key,data,options) {
   if(!options?.onlyIfNew&&typeof options?.onlyIfMatch!=='string')throw Error('Gravação sem controle de concorrência.');
   const newRev=randomUUID(),serialized=JSON.stringify(data);
   const result=await command(['EVAL',CAS,1,physicalKey(key),options.onlyIfNew?'new':'match',options.onlyIfMatch||'',newRev,serialized,String(options.ttlSeconds||0)]);
   if(result!==0&&result!==1)throw storageError('Resposta de gravação inválida.');
   return {modified:result===1,etag:result===1?newRev:undefined};
  }
 };
}
export const getStore=()=>makeRedisStore();
