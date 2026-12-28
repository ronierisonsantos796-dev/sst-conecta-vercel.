import assert from 'node:assert/strict';
import {socialHandler} from './server/social-api.mjs';
let revision=0,now=Date.now();const values=new Map();
const store={async getWithMetadata(k){return values.has(k)?structuredClone(values.get(k)):null},async getRevision(k){return values.get(k)?.etag||null},async setJSON(k,d,o){const c=values.get(k);if(o.onlyIfNew?!!c:c?.etag!==o.onlyIfMatch)return{modified:false};const etag=String(++revision);values.set(k,{data:structuredClone(d),etag});return{modified:true,etag}}};
const h=socialHandler(()=>store,{SST_CODE_CEO:'123',SST_CODE_RH:'456',SST_CODE_SST:'789'},()=>now);
const A={role:'Colaborador',code:'',actorToken:'a'.repeat(64),name:'Ana',avatar:'p4'},B={role:'Colaborador',code:'',actorToken:'b'.repeat(64),name:'Bruno',avatar:'p9'},RH={role:'RH',code:'456',actorToken:'c'.repeat(64),name:'RH',avatar:'p2'},CEO={role:'CEO',code:'123',actorToken:'d'.repeat(64),name:'CEO',avatar:'p1'},SST={role:'Profissional de SST',code:'789',actorToken:'e'.repeat(64),name:'SST',avatar:'p3'};
async function call(p,operation,extra={},status=200){const res=await h(new Request('https://app.example/api/social',{method:'POST',body:JSON.stringify({...p,operation,...extra})}));const j=await res.json();assert.equal(res.status,status,JSON.stringify(j));return j}
assert.equal((await call(A,'dm-sync')).thread,null);assert.deepEqual((await call(SST,'dm-sync')).threads,[]);
const sent=await Promise.all([A,B,RH,CEO].map((p,i)=>call(p,'dm-send',{id:'message-000000-'+i,text:'Oi SST '+p.name})));
const manager=await call(SST,'dm-sync');assert.equal(manager.threads.length,4);assert(!JSON.stringify(manager).includes(A.actorToken));assert(!JSON.stringify(manager).includes('owner'));
const threadA=sent[0].thread.id,threadB=sent[1].thread.id;
assert.equal((await call(A,'dm-sync')).thread.messages.length,1);
await call(B,'dm-sync',{threadId:threadA},403);await call(B,'dm-send',{threadId:threadA,id:'attacking-id-1234',text:'Invadir'},403);await call(A,'dm-sync',{code:'123'},401);
for(const t of manager.threads){const r=await call(SST,'dm-send',{threadId:t.id,id:'reply-id-'+t.id,text:'Olá '+t.name+', estamos à disposição.'});assert.equal(r.thread.messages.length,2)}
const ownA=await call(A,'dm-sync');assert.equal(ownA.thread.messages[1].text,'Olá Ana, estamos à disposição.');assert.equal(ownA.thread.messages[1].mine,false);assert(!JSON.stringify(ownA).includes('Bruno'));
assert.equal((await call(RH,'dm-sync')).thread.messages[1].text,'Olá RH, estamos à disposição.');assert.equal((await call(CEO,'dm-sync')).thread.messages[1].text,'Olá CEO, estamos à disposição.');
await call(A,'dm-delete',{id:ownA.thread.messages[1].id},403);
await call(SST,'dm-delete',{threadId:threadB,id:sent[1].thread.messages[0].id},403);
await call(A,'dm-delete',{id:sent[0].thread.messages[0].id});assert.equal((await call(SST,'dm-sync',{threadId:threadA})).thread.messages.length,1);
now+=2000;const one=await call(A,'dm-send',{id:'new-id-123456789',text:'Nova dúvida'});const retry=await call(A,'dm-send',{id:'new-id-123456789',text:'Nova dúvida'});assert.equal(one.thread.messages.length,retry.thread.messages.length);
assert((await call(A,'dm-sync',{knownDmRevision:retry.revision})).unchanged);
assert.deepEqual((await call(A,'social-sync',{presenceToken:'f'.repeat(64),room:true})).messages,[]);
await call(RH,'social-sync',{presenceToken:'1'.repeat(64),room:true},403);
console.log('OK: chats diretos de colaborador, RH e CEO com SST, isolamento, resposta, concorrência, apagar próprio e chat geral separado.');
