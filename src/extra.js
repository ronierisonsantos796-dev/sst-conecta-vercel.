// Recursos integrados da versão 6.0; todos os indicadores são calculados a partir dos registros.
function publicLink(base,sector){const u=new URL(base);if(u.protocol!=='https:')throw new Error('Informe o endereço HTTPS publicado na Vercel.');u.username='';u.password='';u.hash='';u.search='';u.searchParams.set('setor',sector);u.searchParams.set('modo','compartilhado');return u.href}
function makeQR(value){const q=new QRFactory(-1,0);q.addData(value);q.make();return q}
function qrDialog(sector='Produção'){
 const base=typeof location!=='undefined'&&location.protocol==='https:'?location.origin+location.pathname:'';
 showDialog('QR Code de comunicação',notice('Publique o projeto completo e ative o modo compartilhado antes de divulgar os códigos. O QR leva ao formulário do setor, após login do colaborador. Não contém senhas.')+'<form id="qr-form" class="list"><label>Endereço HTTPS do aplicativo<input name="url" type="url" required value="'+esc(base)+'" placeholder="https://seu-site.vercel.app/"></label>'+field(['sector','Setor','select',SECTORS],sector)+'<button class="primary">Gerar QR Code</button></form><div id="qr-result" class="qr-result"></div>');
 const form=$('#qr-form');form.onsubmit=e=>{e.preventDefault();try{const f=new FormData(e.target),url=publicLink(f.get('url'),f.get('sector')),q=makeQR(url),count=q.getModuleCount(),scale=7,quiet=4,c=document.createElement('canvas');c.width=c.height=(count+quiet*2)*scale;const cx=c.getContext('2d');cx.fillStyle='#ffffff';cx.fillRect(0,0,c.width,c.height);cx.fillStyle='#000000';for(let r=0;r<count;r++)for(let col=0;col<count;col++)if(q.isDark(r,col))cx.fillRect((col+quiet)*scale,(r+quiet)*scale,scale,scale);const img=document.createElement('img');img.src=c.toDataURL('image/png');img.alt='QR Code para comunicar risco no setor '+f.get('sector');const out=$('#qr-result');out.replaceChildren(img);const a=document.createElement('a');a.href=img.src;a.download='SST-QR-'+normalizeText(f.get('sector')).replace(/ /g,'-')+'.png';a.textContent='Baixar QR Code PNG';out.append(a);const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener';link.textContent=url;out.append(link)}catch(err){$('#qr-result').textContent=err.message}};if(base&&form.requestSubmit)form.requestSubmit();
}
function trainingPage(){const t=data.trainings;return heading('Treinamentos e DDS','Planeje, registre participantes fictícios e acompanhe prazos.',isSST()?button('Novo registro','new','data-group="trainings"'):'')+notice('Controle ilustrativo. A capacitação real e sua comprovação dependem dos requisitos das NRs aplicáveis; este registro não emite certificados válidos.')+'<div class="stats">'+stat('Treinamentos',t.filter(x=>x.type==='Treinamento').length,'Registros','▣')+stat('DDS',t.filter(x=>x.type==='DDS').length,'Diálogos cadastrados','◉')+stat('Participações',t.filter(x=>x.status==='Realizado').reduce((n,x)=>n+(Number(x.participants)||0),0),'Atividades realizadas','✓')+stat('Prazo vencido',t.filter(x=>x.status==='Planejado'&&isoDate(x.planned)<isoDate(today())).length,'Atividades planejadas','◷')+'</div>'+panel('Registros',table(['Tema','Tipo','Setor','Data','Participações','Situação','Ações'],t.slice().reverse().map(x=>[esc(x.title),esc(x.type),esc(x.sector),esc(dateDisplay(x.planned)),esc(x.participants),pill(x.status),'<div class="table-actions">'+button('Detalhes','detail',idattrs('trainings',x.id),'secondary')+deleteButton('trainings',x.id)+'</div>'])))}
function totalsAll(){return reportMetrics(data).totals}
function graphBars(series=[]){let max=Math.max(1,...series.map(x=>x[1]));return '<div class="analytics-bars">'+series.map(([l,n])=>'<div><span>'+esc(l)+'</span><div class="analytics-track"><i style="width:'+n/max*100+'%"></i></div><b>'+n+'</b></div>').join('')+'</div>'}
function activeMetrics(){
 const m=(isCEO()?data.metrics:null)||reportMetrics(data,new Date(),isCEO()?'strategic':'technical');
 if(!isCEO()||m.scope==='strategic')return m;
 // Keep the CEO screen safe during a staged deployment of the new backend.
 const {epis,trainings,months,...rest}=m;
 const totals=(m.totals||[]).filter(([label])=>!['Mov. EPIs','Capacitações'].includes(label));
 return {...rest,scope:'strategic-pending-server',totals,total:totals.reduce((sum,[,v])=>sum+v,0),months:[]};
}
let executiveResult=null,executiveBusy=false,executiveError='';
function autoSummary(m){
 const high=m.openHighRisks,attention=m.wellbeing[2][1];
 if(!m.total&&!m.channel.total)return 'Nenhum registro foi enviado. Os indicadores aparecerão automaticamente após os primeiros cadastros. A base vazia não comprova ausência de riscos.';
 return 'A base contém '+m.total+' registros no escopo deste relatório, dos quais '+m.openRisks+' são riscos ainda não concluídos. Há '+(high??'número não disponível de')+' comunicações abertas de prioridade alta e '+attention+' avaliações de bem-estar com necessidade de atenção. O canal recebeu '+m.channel.total+' relatos fictícios. Priorize a revisão dos registros de maior prioridade e acompanhe os indicadores agregados com as áreas responsáveis. Os dados não permitem inferir causas ou comprovar conformidade.';
}
function executivePanel(m,printing=false){
 const fresh=executiveResult&&JSON.stringify(executiveResult.metrics)===JSON.stringify(m),body=fresh?executiveResult.answer:autoSummary(m);
 const label=fresh?'Análise gerada pela IA · '+esc(executiveResult.generatedAt):'Resumo automático dos indicadores · sem IA';
 return '<section class="panel executive-panel"><div class="executive-head"><div><h2>'+(isCEO()?'Síntese para a direção':'Análise técnica de SST')+'</h2><p>'+label+'</p></div>'+(!printing&&sharedMode?button(executiveBusy?'Gerando análise…':'✦ Gerar análise com IA','executive',executiveBusy?'disabled':''):'')+'</div><div class="exec-copy">'+esc(body)+'</div>'+(!printing?'<p class="muted">'+(sharedMode?'A IA recebe somente números consolidados. Verifique a análise antes de usar.':'Modo local: síntese automática disponível; a IA online exige publicação, código de perfil e chave de API.')+'</p>':'')+(!printing&&executiveError?notice(esc(executiveError),true):'')+(!printing&&executiveResult&&!fresh?notice('Indicadores atualizados. Gere a análise novamente para refletir os novos dados.'): '')+'</section>';
}
async function generateExecutive(){
 if(!isGeneral()||!sharedMode||executiveBusy||page!=='reports')return;
 if(isCEO()&&data.metrics?.scope!=='strategic'){notify('Aguarde a atualização do servidor para gerar a análise estratégica.');return;}
 const actor=user,code=sharedCode;executiveBusy=true;executiveError='';render();
 try{const r=await fetch('/api/executivo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:actor.role,code}),signal:AbortSignal.timeout(55000)});const j=await r.json();if(!r.ok)throw Error(j.error||'IA indisponível.');if(user===actor&&sharedCode===code)executiveResult=j}
 catch(e){if(user===actor)executiveError=e.message||'IA indisponível. O resumo automático continua disponível.'}
 finally{executiveBusy=false;if(user===actor&&page==='reports')render()}
}
function trendChart(series=[]){
 const max=Math.max(1,...series.flatMap(x=>x.slice(1)));
 return '<div class="trend-legend"><span><i class="trend-key risks"></i>Riscos comunicados</span><span><i class="trend-key events"></i>Acidentes e incidentes</span></div><div class="trend-chart" role="group" aria-label="Últimos seis meses, registros por mês">'+series.map(([month,risks,events])=>'<div class="trend-month"><div class="trend-pair"><div class="trend-unit"><b>'+risks+'</b><i class="trend-key risks" style="height:'+risks/max*100+'px"></i></div><div class="trend-unit"><b>'+events+'</b><i class="trend-key events" style="height:'+events/max*100+'px"></i></div></div><small>'+esc(month)+'</small></div>').join('')+'</div>';
}
function peopleDashboard(){
 const m=reportMetrics(data),pending=m.channel.status[0][1]+m.channel.status[1][1];
 return heading('Painel de pessoas','Bem-estar, organização do trabalho e comunicações reservadas.','<button class="secondary" data-go="wellbeing">Avaliação de bem-estar</button><button class="secondary" data-go="psych">Riscos psicossociais</button><button class="secondary" data-go="clock">Registro de ponto</button>')+
 '<div class="stats">'+stat('Avaliações de bem-estar',m.wellbeing.reduce((n,x)=>n+x[1],0),'Respostas registradas','♡')+stat('Bem-estar · atenção',m.wellbeing[2][1],'Respostas que pedem atenção','◉')+stat('Questionários',m.surveyed,'Respostas psicossociais','▤')+stat('Relatos pendentes',pending,'Recebidos ou em análise','✉')+'</div>'+
 '<div class="two-col">'+panel('Bem-estar organizacional',graphBars(m.wellbeing))+panel('Percepções psicossociais',graphBars(m.psych))+'</div><div class="two-col">'+panel('Fatores psicossociais',graphBars(m.factors),'Base: '+m.surveyed+' questionário(s). Respostas de atenção; não diagnóstico.')+panel('Canal confidencial · situação',graphBars(m.channel.status))+'</div>'+
 notice('Indicadores de pessoas, sem gráficos operacionais gerais. Use exclusivamente registros fictícios.')+
 '<div class="actions"><button class="secondary" data-go="confidential">Canal confidencial</button><button class="secondary" data-go="library">Biblioteca de NRs</button><button class="secondary" data-go="game">Missão SST</button></div>';
}
function reportAnalytics(printing=false){
 const m=activeMetrics(),strategy=isCEO(),done=m.riskStatus[2][1],total=m.riskStatus.reduce((n,x)=>n+x[1],0),rate=total?Math.round(done/total*100):null,pending=m.channel.status[0][1]+m.channel.status[1][1];
 const title=strategy?'SST Conecta · Relatório estratégico':'SST Conecta · Relatório técnico';
 const kpis=strategy?stat('Acidentes registrados',m.incidents[0][1],'Total da base','✚')+stat('Riscos pendentes',m.openRisks,'Aguardam conclusão','⚠')+stat('Alta prioridade em aberto',m.openHighRisks??'—','Requerem revisão','◉')+stat('Relatos pendentes',pending,'Recebidos ou em análise','✉'):
 stat('Total de registros',m.total,'Módulos operacionais','▦')+stat('Riscos pendentes',m.openRisks,'Aguardam conclusão','⚠')+stat('Alta prioridade em aberto',m.openHighRisks??'—','Requerem revisão','◉')+stat('Relatos recebidos',m.channel.total,'Canal · total','✉');
 const status=panel('Situação das comunicações','<div class="donut" style="--pct:'+(rate||0)+'%"><strong>'+(rate===null?'—':rate+'%')+'</strong><small>Concluídos</small></div>'+graphBars(m.riskStatus),'Conclusão das comunicações de risco registradas.');
 const trend=panel('Evolução de riscos e ocorrências',m.trend?trendChart(m.trend):strategy?'<p class="muted">Disponível após atualizar os dados do servidor.</p>':graphBars(m.months),'Últimos 6 meses · mês atual pode estar incompleto.');
 const common='<div class="two-col">'+panel('Riscos por setor',graphBars(m.riskSector))+panel('Acidentes e incidentes',graphBars(m.incidents))+'</div><div class="two-col">'+panel('Bem-estar organizacional',graphBars(m.wellbeing))+panel('Percepções psicossociais',graphBars(m.psych))+'</div><div class="two-col">'+panel('Fatores psicossociais · atenção',graphBars(m.factors),'Base: '+m.surveyed+' questionário(s). Não diagnóstico.')+panel('Canal confidencial · situação',graphBars(m.channel.status),'Indicadores agregados; sem textos ou identidades.')+'</div>';
 const technical=strategy?'':'<div class="two-col">'+panel('Volume por módulo',graphBars(m.totals))+panel('Evolução de todos os registros',graphBars(m.months),'Últimos 6 meses.')+'</div><div class="two-col">'+panel('Prioridades preliminares',graphBars(m.riskPriority))+panel('Tipos de risco',graphBars(m.riskCategory))+'</div><div class="two-col">'+panel('Treinamentos e DDS',graphBars(m.trainings))+'</div>';
 return '<div class="analytics-title"><h1>'+title+'</h1><p>'+today()+' | Dados fictícios</p></div><div class="stats">'+kpis+'</div><div class="two-col">'+trend+status+'</div>'+executivePanel(m,printing)+common+technical+'<p class="muted">Dados demonstrativos. A ausência de registro não comprova ausência de risco. Os resultados não substituem avaliação técnica nem documentação oficial.</p>';
}
function analyticsReport(){
 if(!isGeneral())return '';
 return heading(isCEO()?'Relatório estratégico':'Relatório técnico de SST',isCEO()?'Indicadores consolidados de prevenção e saúde organizacional para tomada de decisão.':'Indicadores completos para acompanhamento operacional e gestão de SST.',button('Salvar PDF','print')+(isCEO()?' '+button('Consultar relatos reservados','view-exec-channel','','secondary'):'')+(isSST()?' '+button('CSV para Power BI','bi-csv','','secondary'):''))+'<div class="analytics-report">'+reportAnalytics()+'</div><div id="print-report" class="print-only">'+reportAnalytics(true)+'</div>';
}
function viewExecChannel(){
 if(!isCEO()||page!=='reports')return;
 const rs=data.confidential||[];
 showDialog('Consulta reservada · canal confidencial',notice('Somente leitura. Os textos abaixo não são enviados à IA nem incluídos no relatório PDF ou CSV. Use somente dados fictícios.')+table(['Data','Tema','Relato fictício','Status'],rs.slice().reverse().map(x=>[esc(dateDisplay(x.date)),esc(x.category),'<div class="channel-text">'+esc(x.description)+'</div>',pill(x.status)])));
}
function channelPage(){
 if(!allowed('confidential'))return '';
 const h=heading('Canal confidencial de comunicação','Comunique situações fictícias de forma reservada, sem identificar pessoas.',button('+ Enviar relato','channel-new'))+notice(sharedMode?'Canal acadêmico: o conteúdo fica restrito aos perfis CEO, RH e SST autorizados pelo servidor. Não há garantia de anonimato absoluto. Use apenas situações fictícias, sem nomes, dados pessoais ou médicos.':'Simulação local: o conteúdo fica no navegador, sem proteção real entre perfis. Não envie relatos reais ou informações pessoais.',true);
 if(!canReadChannel())return h+panel('Envie uma comunicação','<p>Selecione um tema e descreva uma situação fictícia. O registro será recebido pela equipe autorizada. Somente os seus novos relatos aparecem no acompanhamento.</p>')+ownCards('confidential');
 const rs=data.confidential||[];
 return h+'<div class="stats">'+CHANNEL_STATUSES.map(s=>stat(s,rs.filter(r=>r.status===s).length,'Relatos fictícios','✉')).join('')+'</div>'+panel('Caixa de relatos reservados',table(['Data','Tema','Relato fictício','Status','Tratamento'],rs.slice().reverse().map(x=>[esc(dateDisplay(x.date)),esc(x.category),'<div class="channel-text">'+esc(x.description)+'</div>',pill(x.status)+' '+followPill(managerFollow('confidential',x.id)),'<div class="table-actions">'+followButton('confidential',x.id)+button('Atualizar status','channel-status',idattrs('confidential',x.id),'secondary')+deleteButton('confidential',x.id)+'</div>'])));
}
function openChannel(){
 if(!allowed('confidential')||!canWrite('confidential'))return;
 showDialog('Enviar relato confidencial',notice('Somente cenário fictício. Não informe nomes, contato, setor específico, diagnóstico ou fatos reais. Nenhum nome de login será anexado. Um código privado permite acompanhar o retorno neste navegador. Após enviar, você terá 2 minutos para desfazer o envio neste dispositivo.',true)+'<form id="channel-form" class="list">'+field(['category','Tema','select',CHANNEL_CATEGORIES])+field(['description','Descreva a situação fictícia','textarea'])+'<button class="primary" type="submit">Enviar relato</button></form>');
 const draft={id:uid(),token:null};
 $('#channel-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),description=String(f.get('description')||'').trim(),category=f.get('category');if(!description||description.length>500||!CHANNEL_CATEGORIES.includes(category))return;const b=e.target.querySelector('button');b.disabled=true;if(await submitChannelWithUndo({id:draft.id,date:today(),category,description,status:'Recebido'},draft)){dialog.close();render();}else b.disabled=false};
}
function updateChannelStatus(id){
 if(!canReadChannel()||!allowed('confidential'))return;const x=findRecord('confidential',id);if(!x)return;
 showDialog('Atualizar tratamento','<form id="channel-status-form" class="list">'+field(['status','Situação do relato','select',CHANNEL_STATUSES],x.status)+'<div class="dialog-actions">'+deleteButton('confidential',id)+'<button class="primary">Salvar status</button></div></form>');
 $('#channel-status-form').onsubmit=async e=>{e.preventDefault();const status=new FormData(e.target).get('status');if(!CHANNEL_STATUSES.includes(status))return;if(await persist(()=>{findRecord('confidential',id).status=status})){dialog.close();render();notify('Status atualizado.')}};
}
function biRows(){const header=['id','categoria','data_iso','setor','tipo','status','prioridade','quantidade'];let result=[header];const add=(g,cat)=>{for(const x of data[g])result.push([x.id||'',cat,isoDate(x.date||x.occurred||x.planned),x.sector||'',x.type||x.category||'',x.status||'',x.priority||x.severity||'',1])};for(const [g,c] of [['risks','Risco'],['incidents','Ocorrência'],['trainings','Capacitação']])add(g,c);for(const m of ['Bem','Regular','Precisa de atenção'])result.push(['','Bem-estar','','',m,'','',data.wellbeing.filter(x=>x.mood===m).length]);for(const [t,i] of QUESTIONS.map(([t],i)=>[t,i]))result.push(['','Psicossocial atenção','','',t,'','',data.surveys.filter(s=>Number(s.answers?.[i])<=2).length]);return result}
function biCSV(){if(!isSST())return;const sanitize=v=>{let s=String(v??'');if(/^[\s\t\r]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+biRows().map(r=>r.map(sanitize).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download='sst-conecta-power-bi.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);notify('CSV exportado para importação no Power BI.')}
