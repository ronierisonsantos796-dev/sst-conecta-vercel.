// Only fixed labels and numeric aggregates leave the server for the executive profile/AI.
export const CHANNEL_CATEGORIES=['Condição insegura','Respeito e convivência','Organização do trabalho','Sugestão de prevenção','Outro'];
export const CHANNEL_STATUSES=['Recebido','Em análise','Encerrado'];
export function reportMetrics(d,now=new Date(),scope='technical'){
 const a=g=>Array.isArray(d[g])?d[g]:[], count=(g,k,labels)=>labels.map(l=>[l,a(g).filter(x=>x[k]===l).length]);
 const strategic=scope==='strategic';
 const groups=[['risks','Riscos'],['incidents','Ocorrências'],['wellbeing','Bem-estar'],['psych','Percepções psicossociais'],['surveys','Questionários psicossociais'],...(!strategic?[['epis','Mov. EPIs'],['trainings','Capacitações']]:[])];
 const totals=groups.map(([g,l])=>[l,a(g).length]),months=[];
 for(let i=5;i>=0;i--){const x=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-i,1)),k=x.toISOString().slice(0,7);months.push([k,0,0,0])}
 for(const [g] of groups)for(const x of a(g)){const raw=String(x.date||''),m=raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/),key=m?m[3]+'-'+m[2]:raw.slice(0,7);const row=months.find(y=>y[0]===key);if(row){row[1]++;if(g==='risks')row[2]++;if(g==='incidents')row[3]++}}
 const n=x=>Number.isFinite(Number(x))?Math.max(0,Number(x)):0,entries=a('epis').filter(x=>x.type==='Entrada').reduce((s,x)=>s+n(x.quantity),0),deliveries=a('epis').filter(x=>x.type==='Entrega').reduce((s,x)=>s+n(x.quantity),0);
 const surveyed=a('surveys').length;
 return {scope:strategic?'strategic':'technical',totals,total:totals.reduce((s,x)=>s+x[1],0),openRisks:a('risks').filter(x=>x.status!=='Concluído').length,openHighRisks:a('risks').filter(x=>x.status!=='Concluído'&&x.priority==='Alta').length,
 riskStatus:count('risks','status',['Aberto','Em andamento','Concluído']),riskPriority:count('risks','priority',['Alta','Média','Baixa']),riskCategory:count('risks','category',['Acidente','Físico','Químico','Biológico','Ergonômico','Psicossocial','Outro']),
 riskSector:count('risks','sector',['Produção','Manutenção','Expedição','Administrativo','Logística','Outro']),
 incidents:count('incidents','type',['Acidente','Incidente','Quase acidente']),
 wellbeing:count('wellbeing','mood',['Bem','Regular','Precisa de atenção']),psych:count('psych','level',['Adequado','Atenção','Prioritário']),surveyed,
 factors:['Carga e ritmo','Autonomia','Apoio da liderança','Convivência e respeito','Clareza de funções','Pausas e recuperação'].map((l,i)=>[l,a('surveys').filter(x=>Number(x.answers?.[i])>=1&&Number(x.answers?.[i])<=2).length]),
 ...(!strategic?{epis:[['Unidades em estoque',Math.max(0,entries-deliveries)],['Unidades entregues',deliveries]],trainings:count('trainings','type',['Treinamento','DDS'])}:{}),
 months:months.map(([m,v])=>[m.slice(5)+'/'+m.slice(0,4),v]),trend:months.map(([m,_,risks,occurrences])=>[m.slice(5)+'/'+m.slice(0,4),risks,occurrences]),channel:{total:a('confidential').length,status:count('confidential','status',CHANNEL_STATUSES)}};
}
