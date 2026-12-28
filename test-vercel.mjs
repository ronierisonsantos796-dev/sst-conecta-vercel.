import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeRedisStore} from './server/redis-store.mjs';
import {PART_ANSWER_KEY} from './server/participation.mjs';
// No real requests or keys: emulate the Redis REST protocol and CAS atomicity.
Object.assign(process.env,{UPSTASH_REDIS_REST_URL:'https://demo.upstash.io',UPSTASH_REDIS_REST_TOKEN:'dummy-test-token',SST_CODE_CEO:'123',SST_CODE_RH:'456',SST_CODE_SST:'789'});
delete process.env.OPENAI_API_KEY;
const hashes=new Map(),calls=[];
const originalFetch=globalThis.fetch;
let offline=false;
const fakeFetch=async(url,options)=>{
 assert.equal(url,'https://demo.upstash.io');
 assert.equal(options.headers.Authorization,'Bearer dummy-test-token');
 assert.equal(options.method,'POST');assert.equal(options.cache,'no-store');
 if(offline)return new Response('temporarily unavailable',{status:503});
 const [op,...args]=JSON.parse(options.body);calls.push(op);
 let result;
 if(op==='HGET'){const [key,field]=args;result=hashes.get(key)?.[field]??null}
 else if(op==='HMGET'){const [key,...fields]=args;result=fields.map(field=>hashes.get(key)?.[field]??null)}
 else if(op==='EVAL'){
  const [script,keyCount,key,mode,old,rev,data]=args;
  assert.equal(keyCount,1);assert(script.includes("redis.call('HGET'")&&script.includes("redis.call('HSET'"));
  const current=hashes.get(key);
  if(mode==='new'?!!current:current?.rev!==old)result=0;
  else{hashes.set(key,{rev,data});result=1;}
 }else throw Error('Unknown op '+op);
 return Response.json({result});
};
globalThis.fetch=fakeFetch;
try{
 const {default:records}=await import('./api/registros.js');
 const {default:part}=await import('./api/participacao.js');
 const {default:assistant}=await import('./api/assistente.js');
 const {default:executive}=await import('./api/executivo.js');
 const roles={'CEO':'123','RH':'456','Profissional de SST':'789','Colaborador':''};
 const request=async(handler,role,operation,extra={})=>{
  const response=await handler.fetch(new Request('https://example.vercel.app/api/test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role,operation,code:roles[role],...extra})}));
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  return {status:response.status,...await response.json()};
 };
 assert.throws(()=>makeRedisStore({}),/Banco compartilhado não configurado/);
 assert.throws(()=>makeRedisStore({UPSTASH_REDIS_REST_URL:'https://wrong.example',UPSTASH_REDIS_REST_TOKEN:'test'}),/Banco compartilhado não configurado/);
 // New installation starts at zero and its healthy database is not written by a read.
 const a=await request(records,'CEO','read');assert.equal(a.status,200);assert.equal(a.data.metrics.openRisks,0);assert.equal(a.revision,'empty');assert.equal(hashes.size,0);
 const before=calls.length;
 assert.equal((await request(records,'CEO','read',{knownRevision:a.revision})).unchanged,true);
 assert.deepEqual(calls.slice(before),['HGET']);
 assert.equal((await request(records,'CEO','read',{code:'456'})).status,401);
 const risk=id=>({id,date:'19/12/2026',description:'Risco fictício',sector:'Produção',category:'Acidente',priority:'Alta',status:'Aberto'});
 const results=await Promise.all(['r1','r2','r3'].map(id=>request(records,'Colaborador','commit',{changes:[{group:'risks',value:risk(id)}]})));
 assert(results.every(r=>r.status===200));
 const report=await request(records,'CEO','read',{knownRevision:'empty'});
 assert.equal(report.data.metrics.openRisks,3);assert.equal(report.data.risks.length,0);
 assert.equal((await request(records,'Profissional de SST','read')).data.risks.length,3);
 assert.equal((await request(records,'RH','read')).data.risks.length,0);
 const prior=calls.length;
 assert.equal((await request(records,'CEO','read',{knownRevision:report.revision})).unchanged,true);
 assert.deepEqual(calls.slice(prior),['HGET']);
 const marks={actorToken:'a'.repeat(64),alias:'Teste',id:'ponto-0001',action:'Entrada'};
 const attempt=await request(part,'Colaborador','part-clock',marks);
 assert.equal(attempt.status,200,JSON.stringify(attempt));
 assert.equal(attempt.participation.myMarks.length,1);
 assert.equal((await request(part,'RH','part-read',{actorToken:'b'.repeat(64)})).participation.teamMarks.length,1);
 const score=await request(part,'Colaborador','part-score',{actorToken:marks.actorToken,alias:marks.alias,id:'score-0001',answers:PART_ANSWER_KEY.slice(0,10).map((x,i)=>[i,x])});
 assert.equal(score.status,200);assert.equal(score.participation.ranking[0].score,1000);
 assert.equal((await request(records,'CEO','read')).data.metrics.openRisks,3);
 assert.equal(hashes.size,2);
 assert.equal((await request(assistant,'RH','ask',{question:'NR-6'})).status,503);
 assert.equal((await request(executive,'CEO','analyze')).status,503);
 offline=true;assert.equal((await request(records,'CEO','read')).status,503);offline=false;
 // Confirm the Vercel manifest points to public static files and includes all five endpoints.
 const config=JSON.parse(fs.readFileSync('vercel.json','utf8'));
 assert.equal(config.outputDirectory,'public');
 assert.equal(config.buildCommand,'node build.cjs');
 assert.equal(fs.readdirSync('api').filter(x=>x.endsWith('.js')).length,5);
 const html=fs.readFileSync('public/index.html','utf8');
 for(const route of ['registros','executivo','assistente','social'])assert(html.includes('/api/'+route));
 assert(html.includes("fetch('/api/'+route"));
 assert(!html.includes('/.netlify/functions/'));assert(!html.includes('dummy-test-token'));
 console.log('OK: rotas Vercel, Redis REST simulado, concorrência, leitura econômica, permissões, ranking e ponto, fallback de IA, falhas sem perda de dados.');
}finally{globalThis.fetch=originalFetch}
