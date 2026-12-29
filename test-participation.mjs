import assert from 'node:assert/strict';
import {handlerWithStore} from './server/state.mjs';
import {participationHandler} from './server/participation-api.mjs';
import {PART_ANSWER_KEY} from './server/participation.mjs';
const env={SST_CODE_CEO:'123',SST_CODE_RH:'456',SST_CODE_SST:'789'};
const roles={'CEO':'123','RH':'456','Profissional de SST':'789','Colaborador':''};
const stores=new Map();let now=Date.UTC(2026,11,19,14,0,0);
const store={async getWithMetadata(key){const r=stores.get(key);return r?structuredClone(r):null},async setJSON(key,data,cond){const r=stores.get(key);if(cond.onlyIfNew&&r||cond.onlyIfMatch!==undefined&&cond.onlyIfMatch!==r?.etag)return{modified:false};stores.set(key,{data:structuredClone(data),etag:String(Number(r?.etag||0)+1)});return{modified:true}}};
const api=handlerWithStore(()=>store,env,()=>now),a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64);
async function req(role,actorToken,operation,extra={}){const r=await api(new Request('https://demo.test',{method:'POST',body:JSON.stringify({operation,role,code:roles[role],actorToken,...extra})}));return{status:r.status,...await r.json()}}
const good=PART_ANSWER_KEY.slice(0,10).map((x,i)=>[i,x]),bad=good.map(([q,x],i)=>[q,i<2?(x+1)%3:x]);
assert.equal((await req('CEO',a,'part-read')).status,403);
assert.equal((await req('Colaborador','bad','part-read')).status,400);
assert.equal((await req('Colaborador',a,'part-read')).participation.ranking.length,0);
assert.equal((await req('Colaborador',a,'part-score',{id:'score-0001',alias:'Alfa',answers:good})).status,200);
now+=1000;
assert.equal((await req('Colaborador',b,'part-score',{id:'score-0002',alias:'Beta',answers:bad})).status,200);
assert.equal((await req('Colaborador',b,'part-score',{id:'score-0003',alias:'Beta',answers:good})).status,200);
const ranking=(await req('RH',c,'part-read')).participation;
assert.deepEqual(ranking.ranking.map(x=>[x.alias,x.score,x.rank]),[['Alfa',1000,1],['Beta',1000,2]]);
assert(!JSON.stringify(ranking).includes(a));assert(!JSON.stringify(ranking).includes(b));
assert.equal((await req('Colaborador',a,'part-score',{id:'score-0004',alias:'Alfa',answers:good.map(()=>[0,1])})).status,400);
assert.equal((await req('Colaborador',a,'part-undo',{id:'score-0003',group:'scores'})).status,403);
assert.equal((await req('Colaborador',b,'part-undo',{id:'score-0003',group:'scores'})).status,200);
assert.equal((await req('Colaborador',a,'part-read')).participation.ranking[1].score,800);
// Old attendance data is kept intact, private, and cannot be modified.
const legacy=[{id:'old-mark-001',actor:'legacy',alias:'Arquivo antigo',at:now,action:'Entrada'}];
const archived=stores.get('participacao-v1');archived.data.marks=structuredClone(legacy);
const direct=participationHandler(()=>store,env,()=>now);
async function directReq(role,actorToken,operation,extra={}){const r=await direct(new Request('https://demo.test/api/participacao',{method:'POST',body:JSON.stringify({role,code:roles[role],actorToken,operation,...extra})}));return {status:r.status,...await r.json()}}
for(const call of [req,directReq]){
 for(const role of ['Colaborador','RH','Profissional de SST']){
  const r=await call(role,a,'part-read');assert.equal(r.status,200);
  for(const field of ['myMarks','teamMarks','lastAction','marks'])assert(!(field in r.participation));
  assert(!JSON.stringify(r).includes('Arquivo antigo'));
  assert.equal((await call(role,a,'part-clock',{id:'new-mark-001',alias:'Alfa',action:'Entrada'})).status,410);
  assert.equal((await call(role,a,'part-undo',{id:'old-mark-001',group:'marks'})).status,410);
 }
 assert.equal((await call('CEO',a,'part-read')).status,403);
}
assert.equal((await directReq('Colaborador',a,'part-score',{id:'score-new-001',alias:'Alfa',answers:good})).status,200);
assert.deepEqual(stores.get('participacao-v1').data.marks,legacy);
now+=120000;
assert.equal((await req('Colaborador',a,'part-undo',{id:'score-new-001',group:'scores'})).status,410);
assert.equal((await directReq('Colaborador',a,'bad-op')).status,400);
assert.equal((await directReq('Colaborador','bad','part-read')).status,400);
assert.equal((await req('CEO',a,'read')).data.metrics.total,0);
assert(!stores.has('registros-v6'));assert(stores.has('participacao-v1'));
console.log('OK: classificação por melhor pontuação e empate, dois dispositivos, validação de respostas, privacidade, ponto desativado, histórico preservado, undo e base SST intacta.');
