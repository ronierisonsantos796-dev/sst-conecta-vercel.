import assert from 'node:assert/strict';import handler,{assistantHandler} from './server/assistente.mjs';
process.env.OPENAI_API_KEY='mock';process.env.SST_CODE_CEO='123';process.env.SST_CODE_RH='456';process.env.SST_CODE_SST='789';process.env.SST_CHAT_ACCESS_CODE='temp-code-123456';
let received;const old=globalThis.fetch;
globalThis.fetch=async(url,opts)=>{received=JSON.parse(opts.body);return new Response(JSON.stringify({output:[{type:'message',content:[{type:'output_text',text:'Resposta educativa de teste',annotations:[{type:'url_citation',url:'https://www.gov.br/teste',title:'Fonte oficial'},{type:'url_citation',url:'https://example.com/invalida',title:'Não oficial'}]}]}]}),{status:200})};
try{const make=(c)=>new Request('https://example.vercel.app/api/assistente',{method:'POST',body:JSON.stringify({question:'Explique NR-6',code:c})});assert.equal((await handler(make('incorreto'),{ip:'1'})).status,401);const anon=new Request('https://example.vercel.app/api/assistente',{method:'POST',body:JSON.stringify({question:'NR-6',code:'',role:'Colaborador'})});assert.equal((await handler(anon,{ip:'anon'})).status,401);const r=await handler(make('temp-code-123456'),{ip:'2'});assert.equal(r.status,200);const b=await r.json();assert.equal(b.sources.length,1);assert.equal(received.max_tool_calls,4);assert(received.max_output_tokens>=3000);assert.deepEqual(received.tools[0].filters.allowed_domains,['gov.br']);console.log('OK: autorização, pesquisa oficial, orçamento de resposta ampliado, citações filtradas (API simulada).')}finally{globalThis.fetch=old}


// Tools, input isolation, server counts, scoped access and empty-state behavior.
const env={OPENAI_API_KEY:'test',SST_CODE_CEO:'123',SST_CODE_RH:'456',SST_CODE_SST:'789',SST_CHAT_ACCESS_CODE:'test-secret-789'};
let callCount=0,dbReads=0,payload;
const mock=async(_url,opts)=>{callCount++;payload=JSON.parse(opts.body);return new Response(JSON.stringify({output:[{type:'message',content:[{type:'output_text',text:'Resposta simulada',annotations:[{type:'url_citation',url:'https://www.gov.br/mte',title:'MTE'}]}]}]}))};
const records={risks:[{status:'Aberto',priority:'Alta',description:'TEXTO_RISCO_PRIVADO'}],incidents:[{description:'TEXTO_OCORRENCIA_PRIVADO'}],wellbeing:[{mood:'Precisa de atenção',note:'TEXTO_SAUDE_PRIVADO'}],psych:[],surveys:[{answers:[1,1],author:'PESSOA_PRIVADA'}],confidential:[{description:'RELATO_SECRETO'}]};
const h=assistantHandler(()=>({getWithMetadata:async key=>{assert.equal(key,'registros-v6');dbReads++;return {data:records}}}),env,mock);
let n=0;
const req=(task,role='Profissional de SST',code='789',extra={})=>h(new Request('https://example.vercel.app/api/assistente',{method:'POST',body:JSON.stringify({task,role,code,question:'Situação fictícia',...extra})}),{ip:'test-task-'+n++});
for(const [task,needle] of [['nr','Responda a dúvida'],['dds','roteiro original de DDS'],['risk','análise preliminar'],['prevention','hierarquia de controles'],['report','rascunho de relatório técnico']]){
 const res=await req(task);assert.equal(res.status,200);assert((await res.json()).verified);assert(payload.instructions.includes(needle));assert.deepEqual(payload.tools[0].filters.allowed_domains,['gov.br']);
}
assert.equal((await req('invalid')).status,400);
assert.equal((await req('trends','Colaborador','test-secret-789')).status,403);
assert.equal((await req('trends','RH','test-secret-789')).status,403);
assert.equal((await req('trends','CEO','123')).status,403);
assert.equal(dbReads,0);
let res=await req('trends','RH','456',{question:'INJECAO_PRIVADA',metrics:{fake:1000},context:[{role:'user',text:'HISTORICO_PRIVADO'}]});
assert.equal(res.status,200);assert((await res.json()).answer.includes('participação em bem-estar e psicossocial'));
assert(!payload.tools);let metrics=JSON.parse(payload.input);assert.equal(metrics.total,2);assert(!Object.hasOwn(metrics,'openRisks'));
assert(!/PRIVAD|SECRETO|INJECAO|fake|Ocorrências|Comunicações de risco|answers/.test(JSON.stringify(payload)));
res=await req('trends');assert.equal(res.status,200);metrics=JSON.parse(payload.input);assert.equal(metrics.total,2);assert.equal(metrics.highOpenRisks,1);assert(!/PRIVAD|SECRETO|Questionários psicossociais|Bem-estar/.test(JSON.stringify(metrics)));
const prior=callCount;const emptyHandler=assistantHandler(()=>({getWithMetadata:async()=>null}),env,mock);
const emptyRes=await emptyHandler(new Request('https://example.vercel.app/api/assistente',{method:'POST',body:JSON.stringify({task:'trends',role:'RH',code:'456',question:'Analisar'})}),{ip:'empty'});
assert.equal((await emptyRes.json()).mode,'aggregate');assert.equal(callCount,prior);
console.log('OK: seis ferramentas, papéis autenticados, tendências limitadas a agregados, RH isolado, dados privados e dados inventados pelo cliente não enviados à IA, base vazia sem chamada externa.');

// Free, unrestricted educational conversation and DDS drafting; no menu selection required.
const ddsResponse=await req('free','Profissional de SST','789',{question:'Quero que faça um dss sobre frio/calor no trabalho'});
assert.equal(ddsResponse.status,200);assert((await ddsResponse.json()).verified);
assert(payload.instructions.includes('pronto para ser lido em voz alta'));
assert(payload.instructions.includes('não apenas uma lista de sugestões'));
assert(payload.instructions.includes('o formato de DDS'));
assert(payload.max_output_tokens>=5000);assert.equal(payload.tool_choice,'required');
const revised=await req('free','Profissional de SST','789',{question:'Deixe mais curto e com uma linguagem simples',context:[{role:'user',text:'Faça um DDS sobre calor',task:'dds'},{role:'assistant',text:'Bom dia, equipe! Vamos conversar sobre calor no trabalho.',task:'dds'},{role:'assistant',text:'AGREGADO_PRIVADO',task:'trends'}]});
assert.equal(revised.status,200);assert(payload.input.some(m=>m.content.includes('Bom dia, equipe!')));assert(!JSON.stringify(payload.input).includes('AGREGADO_PRIVADO'));
const noSourceHandler=assistantHandler(()=>null,env,async()=>new Response(JSON.stringify({output:[{type:'message',content:[{type:'output_text',text:'Texto educativo de demonstração',annotations:[]}]}]})));
const noSource=(question,task='free')=>noSourceHandler(new Request('https://example.vercel.app/api/assistente',{method:'POST',body:JSON.stringify({task,role:'Profissional de SST',code:'789',question})}),{ip:'sem-fonte-'+n++});
const draft=await(await noSource('DDS sobre respeito e trabalho em equipe')).json();assert.equal(draft.mode,'ai');assert.equal(draft.verified,false);assert(draft.statusNotice.includes('sem citação oficial'));
const exact=await(await noSource('Qual o limite de tolerância da NR-15?')).json();assert.equal(exact.verified,false);assert.notEqual(exact.mode,'ai');
const thermalUnverified=await(await noSource('Faça DDS sobre frio e calor')).json();assert.notEqual(thermalUnverified.mode,'ai');
console.log('OK: conversa livre, DSS reconhecido, prompt de DDS completo, contexto entre ferramentas sem indicadores privados, texto criativo sem fonte identificado e consultas de segurança sem fonte bloqueadas.');
// Real readiness diagnosis does not consume API credits. Ordinary turns need not search.
const managerStatus=await req('free','Profissional de SST','789',{operation:'status'});
assert.deepEqual(await managerStatus.json(),{available:true,code:'configured',guest:false});
const unconfigured=assistantHandler(()=>null,{...env,OPENAI_API_KEY:''},async()=>{throw Error('Must not call provider')});
const noKey=await unconfigured(new Request('https://demo.test/api/assistente',{method:'POST',body:JSON.stringify({operation:'status',role:'Profissional de SST',code:'789'})}));
assert.deepEqual(await noKey.json(),{available:false,code:'not_configured'});
for(const q of ['Olá, tudo bem?','Me dê ideias de temas para DDS','Gostaria de algo mais criativo','Obrigado']){
 const d=await(await noSource(q)).json();assert.equal(d.mode,'ai',q);
}
await req('free','Profissional de SST','789',{question:'Pode explicar melhor?',context:[{role:'user',text:'Explique NR-10',task:'free'},{role:'assistant',text:'Resposta com fonte oficial',task:'free'},{role:'user',text:'Obrigado',task:'free'}]});
assert.equal(payload.tool_choice,'required');
await req('free','Profissional de SST','789',{question:'Deixe mais criativo',context:Array.from({length:18},(_,i)=>({role:i%2?'assistant':'user',text:'Tema criativo '+i,task:'free'}))});
assert.equal(payload.tool_choice,'auto');assert.equal(payload.input.length,17);assert.equal(payload.input[0].content,'Tema criativo 2');
const quotaHandler=assistantHandler(()=>null,env,async()=>new Response(JSON.stringify({error:{code:'insufficient_quota',message:'SECRET'}}),{status:429}));
const quota=await quotaHandler(new Request('https://demo.test/api/assistente',{method:'POST',body:JSON.stringify({question:'Olá',role:'Profissional de SST',code:'789'})}),{ip:'quota'});
assert.equal(quota.status,503);const qbody=await quota.json();assert.equal(qbody.code,'quota');assert(!JSON.stringify(qbody).includes('SECRET'));
const db=new Map();let paid=0;
const publicStore={async getWithMetadata(k){return db.get(k)||null},async setJSON(k,data,cond){const old=db.get(k);if(cond.onlyIfNew&&old||cond.onlyIfMatch!==undefined&&cond.onlyIfMatch!==old?.etag)return {modified:false};db.set(k,{data,etag:String(Number(old?.etag||0)+1)});return {modified:true}}};
const publicAI=assistantHandler(()=>publicStore,{...env,SST_AI_COLABORADOR:'1',SST_AI_LIMITE_DIARIO:'2'},async()=>{paid++;return new Response(JSON.stringify({output:[{type:'message',content:[{type:'output_text',text:'Olá, tudo bem?',annotations:[]}]}]}))});
const pub=(operation,i)=>publicAI(new Request('https://demo.test/api/assistente',{method:'POST',body:JSON.stringify({operation,role:'Colaborador',code:'',question:'Oi'})}),{ip:'guest-'+i});
assert.deepEqual(await(await pub('status',0)).json(),{available:true,code:'configured',guest:true});assert.equal(paid,0);
const attempts=await Promise.all([pub('ask',1),pub('ask',2),pub('ask',3)]);
assert.deepEqual(attempts.map(x=>x.status).sort(),[200,200,429]);assert.equal(paid,2);
assert.equal((await req('free','Colaborador','',{operation:'status'})).status,200);
assert.equal((await req('free','Colaborador','')).status,401);
console.log('OK: diagnóstico sem cobrança, conversa natural sem fontes desnecessárias, continuidade em temas técnicos, 16 mensagens, erros de saldo e cota pública atômica opcional.');
