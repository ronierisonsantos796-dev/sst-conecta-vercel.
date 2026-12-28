import assert from 'node:assert/strict';
import { socialHandler,ONLINE_TTL,CHAT_AGE,HEARTBEAT_MIN } from './server/social-api.mjs';
const env={SST_CODE_CEO:'123',SST_CODE_RH:'456',SST_CODE_SST:'789'};
let now=1766400000000, revision=0, writes=0;
const values=new Map([['registros',{data:{sentinel:1},etag:'original'}]]);
const store={
 async getWithMetadata(key){const val=values.get(key);return val?structuredClone(val):null},
 async setJSON(key,data,options){const cur=values.get(key);if(options.onlyIfNew?!!cur:cur?.etag!==options.onlyIfMatch)return{modified:false};const etag=String(++revision);values.set(key,{data:structuredClone(data),etag});writes++;return{modified:true,etag}}
};
const handle=socialHandler(()=>store,env,()=>now);
const A={role:'Colaborador',code:'',presenceToken:'a'.repeat(64),actorToken:'b'.repeat(64)};
const B={role:'Colaborador',code:'',presenceToken:'c'.repeat(64),actorToken:'d'.repeat(64)};
const C={role:'CEO',code:'123',presenceToken:'e'.repeat(64),actorToken:'f'.repeat(64)};
async function call(profile,operation,extra={},status=200){const res=await handle(new Request('http://localhost/api/social',{method:'POST',body:JSON.stringify({...profile,operation,...extra})}));assert.equal(res.status,status);const body=await res.json();assert.equal(body.apiVersion,1);return body}
let r=await call(A,'social-sync',{room:true});assert.equal(r.online,1);assert.deepEqual(r.messages,[]);
let before=writes;assert.equal((await call(A,'social-sync')).online,1);assert.equal(writes,before);
assert.equal((await call(B,'social-sync',{room:true})).online,2);
r=await call(C,'social-sync');assert.equal(r.online,3);assert.equal('messages' in r,false);
await call(C,'social-sync',{room:true},403);
await call({...C,code:'999'},'social-sync',{},401);
await call({...A,actorToken:'bad'},'social-sync',{room:true},400);
const first={id:'message-alpha-0001',name:'Ana',avatar:'p4',text:'Bom dia! <script>teste</script>'};
const second={id:'message-bravo-0001',name:'Bruno',avatar:'p9',text:'Bom dia, equipe.'};
await Promise.all([call(A,'social-send',first),call(B,'social-send',second)]);
r=await call(B,'social-sync',{room:true});assert.equal(r.messages.length,2);assert.equal(r.messages.find(m=>m.id===first.id).mine,false);assert.equal(r.messages.find(m=>m.id===second.id).mine,true);
assert.equal(r.messages.find(m=>m.id===first.id).avatar,'p4');assert.equal(r.messages.find(m=>m.id===first.id).text,first.text);
for(const m of r.messages)assert.deepEqual(Object.keys(m).sort(),['at','avatar','id','mine','name','text']);
assert.equal(JSON.stringify(r).includes(A.actorToken),false);
assert.equal((await call(A,'social-send',first)).messages.length,2);
await call(A,'social-send',{...first,id:'message-alpha-0002'},429);
await call(B,'social-delete',{id:first.id},403);
await call(C,'social-send',first,403);
await call(A,'social-send',{...first,avatar:'bad'},400);
await call(A,'social-send',{...first,text:'a'.repeat(501)},400);
assert.equal((await call(A,'social-delete',{id:first.id})).messages.length,1);
assert.equal((await call(B,'social-sync',{room:true})).messages.length,1);
assert.equal((await call(C,'social-leave')).online,2);
now+=HEARTBEAT_MIN+1;await call(A,'social-sync');
now+=ONLINE_TTL+1;assert.equal((await call(B,'social-sync')).online,1);
now+=CHAT_AGE+1;r=await call(B,'social-sync',{room:true});assert.deepEqual(r.messages,[]);assert.equal(r.online,1);
assert.deepEqual(values.get('registros'),{data:{sentinel:1},etag:'original'});
assert.equal((await handle(new Request('http://localhost/api/social'))).status,405);
const missing=socialHandler(()=>store,{});assert.equal((await missing(new Request('http://localhost/api/social',{method:'POST',body:'{}'}))).status,503);
console.log('Chat: permissões, mensagens concorrentes, retries, avatares, exclusão, presença e expiração aprovados.');
