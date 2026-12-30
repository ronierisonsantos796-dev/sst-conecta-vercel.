import {checkRole,codesConfigured} from './access.mjs';
import {empty} from './state.mjs';
import {reportMetrics,filterReportData,normalizeReportFilter} from './metrics.mjs';
const json=(status,obj)=>new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
export function executiveHandler(getStore,env=process.env,fetcher=globalThis.fetch){
 const limits=new Map();
 return async(req,context)=>{
  if(req.method!=='POST')return json(405,{error:'Método não permitido.'});
  if(!codesConfigured(env))return json(503,{error:'Configure os códigos de perfil no servidor.'});
  let b;try{const raw=await req.text();if(raw.length>2000)return json(413,{error:'Requisição muito grande.'});b=JSON.parse(raw)}catch{return json(400,{error:'Requisição inválida.'})}
  if(!checkRole(b?.role,b?.code,env))return json(401,{error:'Código de perfil incorreto.'});
  if(!['CEO','Profissional de SST'].includes(b.role))return json(403,{error:'Relatório executivo restrito ao CEO e ao profissional de SST.'});
  if(!env.OPENAI_API_KEY)return json(503,{error:'IA online não configurada. O resumo automático continua disponível.'});
  let filters;try{filters=normalizeReportFilter(b.filters)}catch(err){return json(400,{error:err.message})}
  const now=Date.now(),ip=context?.ip||'demo';for(const [k,v] of limits)if(v.until<now)limits.delete(k);
  const limit=limits.get(ip)||{until:now+60000,count:0};if(++limit.count>3)return json(429,{error:'Limite temporário atingido. Aguarde um minuto.'});limits.set(ip,limit);
  try{
   const store=getStore({name:'sst-conecta-v6',consistency:'strong'}),snapshot=await store.getWithMetadata('registros-v6',{type:'json',consistency:'strong'}),metrics=reportMetrics(filterReportData(snapshot?.data||empty(),filters),new Date(),b.role==='CEO'?'strategic':'technical');
   if(!metrics.total&&!metrics.channel.total)return json(422,{error:'Ainda não há registros para análise. Cadastre registros primeiro.'});
   const api=await fetcher('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(44000),body:JSON.stringify({
    model:!env.OPENAI_MODEL||['gpt-5-mini','gpt-5-mini-2025-08-07'].includes(env.OPENAI_MODEL.trim())?'gpt-6.1-terra':env.OPENAI_MODEL.trim(),store:false,max_output_tokens:1900,reasoning:{effort:'low'},
    instructions:(b.role==='CEO'?'Produza uma análise estratégica para a direção, sem mencionar estoque, entrega, movimentação de EPI, DDS ou treinamentos. Priorize tendência de ocorrências, riscos de maior prioridade ainda em aberto e bem-estar agregado. ':'Produza uma análise técnica para o profissional de SST, sem incluir gestão de EPIs, estoque ou movimentações, incluindo indicadores de capacitação quando sustentados pelos números. ')+'Você gera uma análise de SST para um ambiente demonstrativo brasileiro. Use exclusivamente os agregados numéricos fornecidos, em português do Brasil. Não invente dados, causas, metas, tendências, taxas ou resultados. Compare meses somente se houver base suficiente e informe o período; mês atual pode estar incompleto. Não interprete zero como segurança, não diagnostique saúde, não conclua conformidade legal, não faça alegações sobre pessoas. Sugira prioridades gerais de revisão profissional, sem procedimento perigoso. Os indicadores do canal são apenas números, não há acesso aos textos. Estruture em 4 seções com títulos curtos: Síntese executiva; Pontos de atenção; Tendências e limitações; Prioridades recomendadas. Use até 320 palavras e texto simples sem tabelas. Indique quando faltam registros. Documento educacional sujeito a revisão.',
    input:JSON.stringify(metrics)
   })});
   if(!api.ok)return json(502,{error:'A API de IA não respondeu. Confira a configuração ou tente novamente.'});
   const result=await api.json(),answer=(result.output||[]).filter(x=>x.type==='message').flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('\n').trim();
   if(!answer||result.status==='incomplete')return json(502,{error:'A IA não gerou uma análise completa. Tente novamente.'});
   return json(200,{answer:answer.slice(0,7000),metrics,generatedAt:new Date().toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})});
  }catch{return json(502,{error:'Análise por IA temporariamente indisponível. O resumo automático continua disponível.'})}
 };
}
