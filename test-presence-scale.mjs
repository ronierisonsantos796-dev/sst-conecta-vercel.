import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {makeRedisStore} from './server/redis-store.mjs';
import {socialHandler,ONLINE_TTL} from './server/social-api.mjs';
// Mock do protocolo REST com um simulador atômico do script de presença.
// Cada chamada EVAL inteira é aplicada sem await entre operações.
const env={SST_CODE_CEO:'123',SST_CODE_RH:'456',SST_CODE_SST:'789',KV_REST_API_URL:'https://demo.upstash.io',KV_REST_API_TOKEN:'test-only'};
let now=Date.now(),evalCount=0;
const members=new Map();
const fakeFetch=async(url,options)=>{
 assert.equal(url,'https://demo.upstash.io');
 const [op,...a]=JSON.parse(options.body);
 if(op==='HMGET')return Response.json({result:[null,null]});
 assert.equal(op,'EVAL');evalCount++;
 const [script,n,key,t,ttl,min,limit,device,id,mode]=a;
 assert.equal(n,1);assert.equal(key,'sst-conecta:v1:social-presence-v2');
 assert(script.includes("redis.call('ZREMRANGEBYSCORE'")&&script.includes("redis.call('ZRANGE'"));
 assert(/^[a-f0-9]{64}$/.test(device)&&/^[a-f0-9]{64}$/.test(id));
 const time=Number(t),member=device+':'+id;
 for(const [k,v] of members)if(v<=time-Number(ttl))members.delete(k);
 if(mode==='leave')members.delete(member);
 else if(!members.has(member)||time-members.get(member)>=Number(min)){
  if(!members.has(member)&&members.size>=Number(limit))return Response.json({result:-1});
  members.set(member,time);
 }
 return Response.json({result:new Set([...members.keys()].map(k=>k.slice(0,64))).size});
};
const handle=socialHandler(()=>makeRedisStore(env,fakeFetch),env,()=>now);
const token=()=>randomBytes(32).toString('hex');
const clients=Array.from({length:30},()=>({role:'Colaborador',code:'',presenceToken:token(),actorToken:token(),deviceToken:token(),operation:'social-sync',inbox:true}));
async function send(b){const r=await handle(new Request('http://localhost/api/social',{method:'POST',body:JSON.stringify(b)}));return {status:r.status,...await r.json()}}
let replies=await Promise.all(clients.map(send));
assert(replies.every(r=>r.status===200));
assert.equal(evalCount,30);
assert.equal(Math.max(...replies.map(r=>r.online)),30);
// Após uma nova rodada todas as telas mostram o total final.
replies=await Promise.all(clients.map(send));
assert(replies.every(r=>r.status===200&&r.online===30));
const browser=clients[0],tabs=Array.from({length:5},()=>({...browser,presenceToken:token()}));
replies=await Promise.all(tabs.map(send));assert(replies.every(r=>r.status===200&&r.online===30));
await send({...tabs[0],operation:'social-leave'});assert.equal((await send(browser)).online,30);
const others=Array.from({length:70},()=>({...browser,presenceToken:token(),deviceToken:token()}));
replies=await Promise.all(others.map(send));assert(replies.every(r=>r.status===200));
assert.equal((await send(browser)).online,100);
now+=ONLINE_TTL+1;assert.equal((await send(browser)).online,1);
console.log('OK: 30/30 conexões concorrentes, 30 online em todos os clientes na segunda leitura; 5 abas do mesmo navegador não aumentam o total; 100 navegadores simulados, logout de aba e expiração (REST simulado).');
