import {preventiveMetrics} from './final-features.mjs';
// Only fixed labels and numeric aggregates leave the server for the executive profile/AI.
export const CHANNEL_CATEGORIES=['Condição insegura','Respeito e convivência','Organização do trabalho','Sugestão de prevenção','Outro'];
export const CHANNEL_STATUSES=['Recebido','Em análise','Encerrado'];
export function actionPerformance(d,now=new Date()){
 const actions=Array.isArray(d?.actions)?d.actions:[],risks=Array.isArray(d?.risks)?d.risks:[],day=new Date(now).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
 const completed=actions.filter(x=>x.status==='Concluído'),open=actions.filter(x=>x.status!=='Concluído'),linked=new Set(actions.filter(x=>x.sourceGroup==='risks').map(x=>x.sourceId));
 const onTime=completed.filter(x=>x.completedOn&&x.when&&x.completedOn<=x.when).length;
 const riskCovered=risks.filter(x=>linked.has(x.id)).length;
 return {total:actions.length,completed:completed.length,open:open.length,overdue:open.filter(x=>x.when&&x.when<day).length,highOpen:open.filter(x=>x.priority==='Alta').length,onTime,verified:completed.filter(x=>String(x.verification||'').trim()).length,risks:risks.length,riskCovered,completionRate:actions.length?Math.round(100*completed.length/actions.length):null,onTimeRate:completed.length?Math.round(100*onTime/completed.length):null,riskCoverage:risks.length?Math.round(100*riskCovered/risks.length):null};
}
export function reportMetrics(d,now=new Date(),scope='technical'){
 const a=g=>Array.isArray(d[g])?d[g]:[], count=(g,k,labels)=>labels.map(l=>[l,a(g).filter(x=>x[k]===l).length]);
 const strategic=scope==='strategic';
 const groups=[['risks','Riscos'],['incidents','Ocorrências'],['wellbeing','Bem-estar'],['psych','Percepções psicossociais'],['surveys','Questionários psicossociais'],...(!strategic?[['trainings','Capacitações']]:[])];
 const totals=groups.map(([g,l])=>[l,a(g).length]),months=[];
 for(let i=5;i>=0;i--){const x=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-i,1)),k=x.toISOString().slice(0,7);months.push([k,0,0,0])}
 for(const [g] of groups)for(const x of a(g)){const raw=String(x.date||''),m=raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/),key=m?m[3]+'-'+m[2]:raw.slice(0,7);const row=months.find(y=>y[0]===key);if(row){row[1]++;if(g==='risks')row[2]++;if(g==='incidents')row[3]++}}
 const surveyed=a('surveys').length;
 return {scope:strategic?'strategic':'technical',actionPerformance:actionPerformance(d,now),preventive:preventiveMetrics(d,now),totals,total:totals.reduce((s,x)=>s+x[1],0),openRisks:a('risks').filter(x=>x.status!=='Concluído').length,openHighRisks:a('risks').filter(x=>x.status!=='Concluído'&&x.priority==='Alta').length,
 riskStatus:count('risks','status',['Aberto','Em andamento','Concluído']),riskPriority:count('risks','priority',['Alta','Média','Baixa']),riskCategory:count('risks','category',['Acidente','Físico','Químico','Biológico','Ergonômico','Psicossocial','Outro']),
 riskSector:count('risks','sector',['Produção','Manutenção','Expedição','Administrativo','Logística','Outro']),
 incidents:count('incidents','type',['Acidente','Incidente','Quase acidente']),
 wellbeing:count('wellbeing','mood',['Bem','Regular','Precisa de atenção']),psych:count('psych','level',['Adequado','Atenção','Prioritário']),surveyed,
 factors:['Carga e ritmo','Autonomia','Apoio da liderança','Convivência e respeito','Clareza de funções','Pausas e recuperação'].map((l,i)=>[l,a('surveys').filter(x=>Number(x.answers?.[i])>=1&&Number(x.answers?.[i])<=2).length]),
 ...(!strategic?{trainings:count('trainings','type',['Treinamento','DDS'])}:{}),
 months:months.map(([m,v])=>[m.slice(5)+'/'+m.slice(0,4),v]),trend:months.map(([m,_,risks,occurrences])=>[m.slice(5)+'/'+m.slice(0,4),risks,occurrences]),channel:{total:a('confidential').length,status:count('confidential','status',CHANNEL_STATUSES)}};
}

// A ferramenta de tendências do assistente recebe somente contagens.
// RH: participação em bem-estar/psicossocial, sem respostas ou classificações individuais.
// SST: volumes de riscos e ocorrências, sem descrições ou registros confidenciais.
export function assistantMetrics(d,role,now=new Date()){
 if(!['RH','Profissional de SST'].includes(role))return null;
 const rh=role==='RH',groups=rh?[['wellbeing','Avaliações de bem-estar'],['psych','Percepções psicossociais'],['surveys','Questionários psicossociais']]:[['risks','Comunicações de risco'],['incidents','Ocorrências']];
 const records=g=>Array.isArray(d?.[g])?d[g]:[];
 const totals=groups.map(([g,label])=>[label,records(g).length]);
 const months=Array.from({length:6},(_,i)=>[new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-5+i,1)).toISOString().slice(0,7),0]);
 for(const [g] of groups)for(const x of records(g)){
  const raw=String(x.date||''),m=raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/),key=m?m[3]+'-'+m[2]:raw.slice(0,7);
  const row=months.find(y=>y[0]===key);if(row)row[1]++;
 }
 const result={scope:rh?'RH · participação em bem-estar e psicossocial':'SST · riscos e ocorrências',totals,total:totals.reduce((sum,x)=>sum+x[1],0),months};
 if(!rh){result.openRisks=records('risks').filter(x=>x.status!=='Concluído').length;result.highOpenRisks=records('risks').filter(x=>x.status!=='Concluído'&&x.priority==='Alta').length;const a=actionPerformance(d,now),p=preventiveMetrics(d,now);result.prevention={actionsOverdue:a.overdue,actionsHighOpen:a.highOpen,ncOverdue:p.ncOverdue,ncHighOpen:p.ncCritical,inspectionsDone:p.inspectionsDone,conformityRate:p.conformityRate}}
 return result;
}
export function assistantTrendSummary(m){
 if(!m)return 'A análise de indicadores está disponível apenas para RH e SST, nos respectivos escopos.';
 if(!m.total&&!m.prevention)return 'Ainda não há registros no escopo '+m.scope+'. Não é possível identificar tendências. Os indicadores serão preenchidos conforme os registros forem enviados.';
 const months=m.months.map(([k,v])=>k.slice(5)+'/'+k.slice(0,4)+': '+v);
 const compare=m.months.slice(-3,-1),[first,last]=compare;
 let conclusion='Não há base suficiente nos dois últimos meses completos para inferir uma tendência.';
 if(first[1]>=5&&last[1]>=5)conclusion='Nos dois últimos meses completos, o volume de registros '+(last[1]>first[1]?'aumentou':last[1]<first[1]?'diminuiu':'se manteve')+' ('+first[1]+' → '+last[1]+'). Isso descreve registros, não a incidência real nem a eficácia de medidas.';
 return 'Resumo automático de indicadores — '+m.scope+'\n\nTotal acumulado: '+m.total+'\n'+m.totals.map(([l,n])=>l+': '+n).join('\n')+'\n\nÚltimos seis meses (mês atual possivelmente incompleto):\n'+months.join(' · ')+'\n\n'+conclusion+(typeof m.openRisks==='number'?'\n\nRiscos em aberto: '+m.openRisks+'; prioridade alta em aberto: '+m.highOpenRisks+'. Revise as pendências com a equipe responsável.':'\n\nAcompanhe a participação e avalie os fatores organizacionais em conjunto com RH e SST.')+(m.prevention?'\n\nPrevenção: '+m.prevention.actionsOverdue+' ações atrasadas, '+m.prevention.ncOverdue+' não conformidades atrasadas, '+m.prevention.ncHighOpen+' não conformidades de prioridade alta e '+m.prevention.inspectionsDone+' inspeções realizadas. Priorize a revisão dos riscos e prazos pendentes.':'')+'\n\nSem nomes, textos de relatos ou dados médicos. Dados; não comprovam conformidade nem ausência de risco.';
}

// Filters are applied to the data before aggregation. A category without a
// sector is excluded from a sector-specific view, rather than attributed to it.
export const REPORT_SECTORS=['Produção','Manutenção','Expedição','Administrativo','Logística','Outro','Geral / empresa'];
export const REPORT_INCIDENT_TYPES=['Acidente','Incidente','Quase acidente'];
export function reportDate(value){
 const raw=String(value||'');const m=raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
 const iso=m?m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'):raw.slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return '';
 const n=new Date(iso+'T00:00:00Z');return Number.isFinite(+n)&&n.toISOString().slice(0,10)===iso?iso:'';
}
export function normalizeReportFilter(v={}){
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Filtro inválido.');
 const sector=v.sector||'',start=v.start||'',end=v.end||'',type=v.type||'';
 if(sector&&!REPORT_SECTORS.includes(sector)||type&&!REPORT_INCIDENT_TYPES.includes(type)||start&&reportDate(start)!==start||end&&reportDate(end)!==end||start&&end&&start>end)throw Error('Filtros inválidos. Confira o setor e o intervalo de datas.');
 return {sector,start,end,type};
}
export function filterReportData(data,filters={}){
 const f=normalizeReportFilter(filters),out={...data};
 for(const g of ['risks','incidents','wellbeing','psych','surveys','trainings','confidential','documents','employees','actions','inspections','nonconformities','cipa']){
  out[g]=(Array.isArray(data[g])?data[g]:[]).filter(x=>{
   const date=reportDate(g==='incidents'?(x.occurred||x.date):g==='trainings'?(x.planned||x.date):g==='documents'?(x.issued||x.date):g==='employees'?(x.hired||x.date):['inspections','nonconformities','cipa'].includes(g)?(x.eventDate||x.date):x.date);
   if(f.sector&&x.sector!==f.sector)return false;
   if((f.start||f.end)&&(!date||f.start&&date<f.start||f.end&&date>f.end))return false;
   return g!=='incidents'||!f.type||x.type===f.type;
  });
 }
 out.attendance=(Array.isArray(data.attendance)?data.attendance:[]).filter(a=>out.trainings.some(t=>t.id===a.trainingId));
 return out;
}
