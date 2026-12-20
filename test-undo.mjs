import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {handlerWithStore,UNDO_WINDOW_MS} from './server/state.mjs';
const env={SST_CODE_CEO:'123',SST_CODE_SST:'789',SST_CODE_RH:'456'};
const roles={'Colaborador':'','RH':'456','Profissional de SST':'789','CEO':'123'};
let now=Date.UTC(2026,11,19,20,0,0),value=null,etag=0;
const store={async getWithMetadata(){return value?{data:structuredClone(value),etag:String(etag)}:null},async setJSON(k,next,cond){if((cond.onlyIfNew&&value)||(cond.onlyIfMatch!==undefined&&cond.onlyIfMatch!==String(etag)))return{modified:false};value=structuredClone(next);etag++;return{modified:true,etag:String(etag)}}};
const handler=handlerWithStore(()=>store,env,()=>now);
async function go(role,operation,extra={}){const r=await handler(new Request('https://sst.test/api/registros',{method:'POST',body:JSON.stringify({role,code:roles[role],operation,...extra})}));return {status:r.status,...await r.json()}}
const record=id=>({id,date:'19/12/2026',description:'Relato fictício '+id,category:'Outro',status:'Recebido'});
const a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64),d='d'.repeat(64);
const submit=(id,token,role='Colaborador')=>go(role,'confidential-submit',{record:record(id),undoToken:token});
const cancel=(id,token,role='Colaborador')=>go(role,'confidential-undo',{id,undoToken:token});
assert.equal(UNDO_WINDOW_MS,120000);
const results=await Promise.all([submit('a',a),submit('b',b)]);
assert(results.every(x=>x.status===200));assert.equal(results[0].receipt.expiresAt,now+120000);
assert.equal(results[0].data.confidential.length,0);
assert.equal(value.confidential.length,2);
const retry=await submit('a',a);assert.equal(retry.status,200);assert.equal(value.confidential.length,2);assert.equal(retry.receipt.expiresAt,now+120000);
const hash=createHash('sha256').update(a).digest('hex');
for(const role of Object.keys(roles)){
 const r=await go(role,'read');assert(!JSON.stringify(r).includes('_confidentialUndo'));assert(!JSON.stringify(r).includes(hash));assert(!JSON.stringify(r).includes(a));assert.equal(r.receipt,undefined);
}
assert.equal((await go('CEO','read')).data.metrics.channel.total,2);
assert.equal((await cancel('a',b)).status,410);
assert.equal((await cancel('a',a,'RH')).status,410);
assert.equal((await cancel('a',a,'Profissional de SST')).status,410);
assert.equal((await cancel('a',a,'CEO')).status,403);
const original=(await go('RH','read')).data.confidential.find(x=>x.id==='a');
assert.equal((await go('RH','commit',{changes:[{group:'confidential',value:{...original,status:'Em análise'},before:original}]})).status,200);
now+=119999;
assert.equal((await cancel('a',a)).status,200);
assert.equal((await go('CEO','read')).data.metrics.channel.total,1);
assert.equal((await go('RH','read')).data.confidential.some(x=>x.id==='a'),false);
assert.equal((await cancel('a',a)).status,200); // retry after lost undo response, no double deletion
assert.equal((await submit('a',a)).status,409); // cancelled id cannot be replayed while receipt is active
now+=1;
assert.equal((await cancel('b',b)).status,410);
assert.equal((await go('CEO','read')).data.metrics.channel.total,1);
assert.equal((await submit('c',c,'RH')).status,200);assert.equal((await cancel('c',c,'RH')).status,200);
assert.equal((await submit('d',d,'Profissional de SST')).status,200);assert.equal((await cancel('d',d,'Profissional de SST')).status,200);
assert.equal((await submit('e','123','Colaborador')).status,400);
assert.equal((await go('Colaborador','commit',{changes:[{group:'confidential',value:record('legacy')}]})).status,200);
assert.equal((await cancel('legacy',a)).status,410);
assert.equal((await go('CEO','read')).data.metrics.channel.total,2);
// Comprovante interno não pode ser injetado como campo no registro comum.
assert.equal((await go('Colaborador','commit',{changes:[{group:'confidential',value:{...record('bad'),_confidentialUndo:[]}}]})).status,400);
console.log('OK: dois envios concorrentes, recibo privado, expiração exata em 120s, tentativa de outro perfil bloqueada, desfazimento e atualização de indicadores, retry idempotente, legado preservado.');
