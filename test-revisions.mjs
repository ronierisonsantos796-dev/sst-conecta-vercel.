import assert from 'node:assert/strict';
import {handlerWithStore} from './server/state.mjs';
import {reportMetrics} from './server/metrics.mjs';
import {randomBytes,randomUUID} from 'node:crypto';
const env={SST_CODE_CEO:'123',SST_CODE_SST:'789',SST_CODE_RH:'456'};
const codes={'CEO':'123','RH':'456','Profissional de SST':'789','Colaborador':''};
const SST='Profissional de SST',COL='Colaborador',RH='RH';
let value=null,etag=0,now=Date.now();
const store={async getWithMetadata(){return value?{data:structuredClone(value),etag:String(etag)}:null},async setJSON(k,next,cond){if((cond.onlyIfNew&&value)||(cond.onlyIfMatch!==undefined&&cond.onlyIfMatch!==String(etag)))return{modified:false};value=structuredClone(next);etag++;return{modified:true}}};
const handler=handlerWithStore(()=>store,env,()=>now);
async function req(role,operation,payload={}){const r=await handler(new Request('https://demo.test',{method:'POST',body:JSON.stringify({role,code:codes[role],operation,...payload})}));return{status:r.status,...await r.json()}}
const token=()=>({id:randomUUID(),undoToken:randomBytes(32).toString('hex')});
const change=(role,changes,t=token())=>req(role,'record-change',{changes,...t}).then(r=>({...r,t}));
const remove=(role,group,before,t=token())=>req(role,'record-delete',{group,recordId:before.id,before,...t}).then(r=>({...r,t}));
const undo=(role,t)=>req(role,'record-undo',t);
const date='19/12/2026';
const items={
 risks:{id:'risk',date,description:'Risco fictício',sector:'Produção',category:'Acidente',priority:'Alta',status:'Aberto'},
 incidents:{id:'incident',date,type:'Incidente',description:'Teste',sector:'Produção',occurred:date,severity:'Baixa'},
 wellbeing:{id:'well',date,sector:'Produção',mood:'Bem'},
 psych:{id:'psych',date,topic:'Apoio',level:'Adequado'},
 surveys:{id:'survey',date,answers:[3,3,3,3,3,3]},
 epis:{id:'epi',date,type:'Entrada',item:'Luva',ca:'DEMO',quantity:10},
 trainings:{id:'dds',date,type:'DDS',title:'DDS fictício',sector:'Produção',planned:date,participants:2,status:'Realizado'},
 confidential:{id:'conf',date,category:'Outro',description:'Relato fictício',status:'Recebido'}
};
for(const [g,v] of Object.entries(items)){
 if(g==='confidential'){assert.equal((await req(COL,'confidential-submit',{record:v,undoToken:'a'.repeat(64)})).status,200);continue}
 const role=['epis','trainings'].includes(g)?SST:COL;
 const r=await change(role,[{group:g,value:v}]);assert.equal(r.status,200,g);assert.equal(r.receipt.expiresAt,now+120000);
 assert.equal(value[g].length,1);assert.equal((await undo('CEO',r.t)).status,403);assert.equal((await undo(role===COL?RH:COL,r.t)).status,410);
 assert.equal((await undo(role,r.t)).status,200);assert.equal(value[g].length,0);assert.equal((await undo(role,r.t)).status,200);
 assert.equal((await change(role,[{group:g,value:v}])).status,200);
}
for(const [g,v] of Object.entries(items)){
 assert.equal((await remove(COL,g,v)).status,403,g);assert.equal((await remove('CEO',g,v)).status,403,g);
 if(!['wellbeing','psych','surveys','confidential'].includes(g))assert.equal((await remove(RH,g,v)).status,403,g);
 const role=['wellbeing','psych','surveys','confidential'].includes(g)?RH:SST;
 const d=await remove(role,g,v);assert.equal(d.status,200,g);assert.equal(value[g].length,0);
 assert.equal((await undo(role,d.t)).status,200,g);assert.equal(value[g].length,1);
}
const h={id:'history',recordId:'dds',group:'trainings',text:'Cadastro de teste',date,role:SST};
assert.equal((await req(SST,'commit',{changes:[{group:'history',value:h}]})).status,200);
const before=structuredClone(value.trainings[0]), after={...before,title:'DDS alterado',participants:4};
const edit=await change(SST,[{group:'trainings',before,value:after}]);assert.equal(edit.status,200);
assert.equal((await remove(SST,'trainings',before)).status,409);
const deleted=await remove(SST,'trainings',after);assert.equal(deleted.status,200);
assert.equal(value.history.length,0);assert.equal(reportMetrics(value).trainings.reduce((sum,[,n])=>sum+n,0),0);
assert.equal((await undo(SST,edit.t)).status,409);assert.equal((await undo(SST,deleted.t)).status,200);
assert.equal(value.history.length,1);assert.equal((await undo(SST,edit.t)).status,200);assert.equal(value.trainings[0].title,before.title);
const delivery={...items.epis,id:'delivery',type:'Entrega',quantity:2};assert.equal((await change(SST,[{group:'epis',value:delivery}])).status,200);
assert.equal((await remove(SST,'epis',items.epis)).status,409);
const del=await remove(SST,'epis',delivery);assert.equal(del.status,200);
assert.equal((await remove(SST,'epis',items.epis)).status,200);assert.equal((await undo(SST,del.t)).status,409);
now+=60000;const conf=await remove(RH,'confidential',items.confidential);assert.equal(conf.status,200);
assert.equal((await req(COL,'confidential-undo',{id:'conf',undoToken:'a'.repeat(64)})).status,200);
assert.equal((await undo(RH,conf.t)).status,409);
now+=60000;assert.equal((await undo(RH,conf.t)).status,409);
const exp=await remove(SST,'trainings',before);assert.equal(exp.status,200);
now+=120000;assert.equal((await undo(SST,exp.t)).status,410);
for(const role of Object.keys(codes)){const r=await req(role,'read');assert(!JSON.stringify(r).includes('_recordUndo'));assert(!JSON.stringify(r).includes(exp.t.undoToken));}
assert.equal(value.trainings.length,0);
console.log('OK: 8 grupos, exclusão e restauração com permissões, undo de cadastro/edição, expiração, concorrência, histórico e estoque; retirada confidencial não pode ser revertida pela gestão.');
