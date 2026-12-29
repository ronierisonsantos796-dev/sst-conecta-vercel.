const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='sstConectaDemo_v6',GROUPS=['risks','incidents','wellbeing','psych','surveys','epis','trainings','confidential'],STATUSES=['Aberto','Em andamento','Concluído'],SECTORS=['Produção','Manutenção','Expedição','Administrativo','Logística','Outro'];
const today=()=>new Date().toLocaleDateString('pt-BR'),uid=()=>globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(16).slice(2);
function load(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function sessionLoad(){try{return JSON.parse(sessionStorage.getItem('sstConectaProfile'))}catch{return null}}
function cloneValue(v){return JSON.parse(JSON.stringify(v))}
const initial=load(KEY,{});
let data=Object.fromEntries(GROUPS.map(g=>[g,Array.isArray(initial?.[g])?initial[g]:[]]));data.history=Array.isArray(initial?.history)?initial.history:[];
let user=null,page='dashboard',search='',filter='',toastTimer;
const navs=[['dashboard','▦','Visão geral'],['presentation','▶','Apresentação'],['social','✉','Chat dos colaboradores'],['followups','✓','Meus relatos e retornos'],['followmanage','✓','Central de retornos'],['direct','▣','Conversar com SST'],['calls','☎','Ligação com SST'],['firstaid','✚','Primeiros socorros'],['risks','⚠','Comunicação de riscos'],['incidents','✚','Acidentes e incidentes'],['wellbeing','♡','Bem-estar'],['psych','◉','Riscos psicossociais'],['trainings','◷','Treinamentos e DDS'],['confidential','✉','Canal confidencial'],['reports','▤','Relatório executivo'],['library','▣','Biblioteca de NRs'],['game','★','Missão SST · jogo']];
const isSST=()=>user?.role==='Profissional de SST',isCEO=()=>user?.role==='CEO',isRH=()=>user?.role==='RH',isGeneral=()=>isSST()||isCEO(),isManager=()=>isGeneral()||isRH();
function allowed(p){if(!user)return false;if(p==='social')return socialAllowed();if(p==='followups')return isCollaborator();if(p==='followmanage')return isSST()||isRH();if(p==='direct')return true;if(p==='calls')return vcAllowed();if(p==='firstaid')return !isCEO();if(isSST())return navs.some(n=>n[0]===p);if(isCEO())return p==='reports';if(p==='presentation')return true;if(isRH())return ['dashboard','wellbeing','psych','confidential','library','game'].includes(p);return ['dashboard','risks','incidents','wellbeing','psych','confidential','library','game'].includes(p)}
function canWrite(g){return isSST()&&g!=='epis'&&GROUPS.includes(g)||(isRH()&&['wellbeing','psych','surveys','confidential'].includes(g))||(user?.role==='Colaborador'&&['risks','incidents','wellbeing','psych','surveys','confidential'].includes(g))}
const canReadChannel=()=>isSST()||isRH();
function notify(msg){speakNavigation(msg);clearTimeout(toastTimer);$('#toast').textContent=msg;$('#toast').style.display='block';toastTimer=setTimeout(()=>$('#toast').style.display='none',4000)}
async function persist(mutator,track=true){
 if(sharedMode)return await persistShared(mutator,track);
 const before=cloneValue(data);
 try{mutator();const delta=localDelta(before,data);localStorage.setItem(KEY,JSON.stringify(data));if(track&&delta.length)rememberLocalRevision(delta);return true}
 catch(e){data=before;notify(e.message||'Não foi possível guardar os dados. Libere espaço ou use uma fotografia menor.');return false}
}
function setProfile(u){stopVoiceCalls();faMounted=false;stopDirectChat();stopFollowups();stopSocial();stopPresentation();stopNarration();resetParticipation();stopCamera();if(user&&u&&user.role!==u.role)clearUndoReceipts();user=u;aiStatus='idle';aiProbe=null;aiOptOut=false;chatTask='free';gameState=null;executiveResult=null;executiveError='';$('#chat').hidden=true;if(u){if(!sharedMode){data=normalizeData(load(KEY,emptyData()));if(isCEO())data={...emptyData(),confidential:data.confidential,metrics:reportMetrics(data,new Date(),'strategic')}}chatHistory=sharedMode?[]:load(chatHistoryStorageKey(),[]);if(!Array.isArray(chatHistory))chatHistory=[];aiEnabled=sharedMode&&u.role!=='Colaborador'&&u.role!=='CEO';aiCode=aiEnabled?sharedCode:'';$('#app').hidden=false;$('#chat-launch').hidden=isCEO();$('#user-name').textContent=u.name;$('#user-role').textContent=u.role;$('#avatar').textContent=u.name.slice(0,1).toUpperCase();go(isCEO()?'reports':'dashboard');$('#login').hidden=true;$('#sync-state').textContent=sharedMode?'Sincronizado · dados compartilhados':'Dados locais · apenas neste navegador';renderUndoNotice();startSocial();startFollowups();startVoiceCalls()}else{clearLoginSession();clearUndoReceipts();setMobileMenu(false);stopSync();sharedMode=false;sharedCode='';data=normalizeData(load(KEY,emptyData()));$('#app').hidden=true;$('#login').hidden=false;$('#chat').hidden=true;$('#chat-launch').hidden=true;aiCode='';aiEnabled=false;chatHistory=[];$('#login-form').querySelector('[name=access]').value='';updateLoginMode();speakNavigation('Tela de acesso do SST Conecta.')}}
$('#login-form').addEventListener('submit',enterLogin);
$('#logout').onclick=()=>{if(sharedBusy||aiBusy||executiveBusy||undoBusy||partBusy||socialSending||followWriteBusy||pushBusy||dmSending){notify('Aguarde o processamento atual.');return}setProfile(null)};
let mobileMenuOpen=false;
function setMobileMenu(open){
 mobileMenuOpen=!!open;
 const mobile=window.matchMedia?.('(max-width: 760px)').matches===true;
 const side=$('.sidebar');side.classList.toggle('show',mobileMenuOpen&&mobile);
 side.inert=mobile&&!mobileMenuOpen;
 $('#mobile-overlay').hidden=!(mobile&&mobileMenuOpen);
 $('#toggle-menu').setAttribute?.('aria-expanded',String(mobile&&mobileMenuOpen));
 $('#mobile-menu-button')?.setAttribute?.('aria-expanded',String(mobile&&mobileMenuOpen));
}
$('#toggle-menu').onclick=()=>setMobileMenu(!mobileMenuOpen);
$('#mobile-overlay').onclick=()=>setMobileMenu(false);
window.matchMedia?.('(max-width: 760px)').addEventListener?.('change',()=>setMobileMenu(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mobileMenuOpen)setMobileMenu(false)});
// Original line-icon system shared by navigation and quick actions.
const NAV_PATHS={
 dashboard:'<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
 presentation:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 8 6 4-6 4z"/>',
 social:'<path d="M4 5h13a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H9l-5 4v-4a3 3 0 0 1-2-3V8a3 3 0 0 1 2-3z"/><path d="M7 10h9M7 13h6"/>',
 followups:'<path d="M7 3h10l3 4v14H4V3zM9 13l2 2 5-5"/>',
 followmanage:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M9 3h6v4H9zM8 13l3 3 5-6"/>',
 direct:'<path d="M4 8h16v11H10l-5 3v-3H4zM4 5h9"/><path d="M8 12h8M8 15h5"/>',
 calls:'<path d="m7 3-3 2c-1 1 0 5 3 9s7 7 10 7l3-3-4-4-3 2-5-5 2-3z"/>',
 firstaid:'<rect x="3" y="6" width="18" height="15" rx="2"/><path d="M8 6V3h8v3M12 10v7M8.5 13.5h7"/>',
 risks:'<path d="M12 3 2.5 20h19zM12 9v5M12 17h.01"/>',
 incidents:'<path d="M4 4h16v16H4zM12 8v8M8 12h8"/>',
 wellbeing:'<path d="M20 5c-3-3-7-1-8 2-2-3-6-5-9-1-4 5 4 11 9 15 5-4 13-10 8-16z"/>',
 psych:'<path d="M8 20v-3a7 7 0 1 1 8-1v4M8 21h8M12 7v5M9 9h6"/>',
 trainings:'<path d="m2 9 10-5 10 5-10 5zM5 11v6l7 3 7-3v-6M22 9v7"/>',
 confidential:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v3"/>',
 reports:'<path d="M4 3v18h17M8 17v-5M13 17V8M18 17V5"/>',
 library:'<path d="M3 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-3H3zM21 4h-6a3 3 0 0 0-3 3v14a4 4 0 0 1 4-3h5z"/>',
 game:'<path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3v3a4 4 0 0 0 4 4M17 5h4v3a4 4 0 0 1-4 4M12 14v6M8 21h8"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>'
};
function navIcon(key){return '<svg class="ui-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(NAV_PATHS[key]||NAV_PATHS.dashboard)+'</svg>'}
const NAV_GROUPS=[['Visão e gestão',['dashboard','reports','presentation']],['Comunicação',['direct','calls','social','followups','followmanage','confidential']],['Prevenção e saúde',['risks','incidents','wellbeing','psych','firstaid']],['Capacitação e aprendizado',['trainings','library','game']]];
function initCorporateTheme(){
 const key='sstConectaTheme_v1';
 const change=theme=>{
  const dark=theme==='dark';
  if(document.documentElement?.setAttribute)document.documentElement.setAttribute('data-theme',dark?'dark':'light');
  for(const id of ['#theme-toggle','#theme-login']){const el=$(id);if(el){el.textContent=dark?'☀ Modo claro':'◐ Modo escuro';el.setAttribute?.('aria-pressed',String(dark))}}
  try{localStorage.setItem(key,dark?'dark':'light')}catch{}
 };
 let theme='light';try{theme=localStorage.getItem(key)==='dark'?'dark':'light'}catch{}
 change(theme);
 for(const id of ['#theme-toggle','#theme-login']){const el=$(id);if(el)el.onclick=()=>{theme=theme==='dark'?'light':'dark';change(theme)}}
}
function renderMobileNav(){
 const preferred=isCEO()?['reports','direct']:isRH()?['dashboard','wellbeing','psych','direct']:isSST()?['dashboard','risks','direct','reports']:['dashboard','risks','direct','followups'];
 const titles={dashboard:'Início',risks:'Riscos',incidents:'Ocorrências',reports:'Relatórios',wellbeing:'Bem-estar',psych:'Psicossocial',confidential:'Canal',followups:'Retornos',social:'Chat',direct:'Chat SST'};
 const items=preferred.filter(allowed).map(p=>{const n=navs.find(item=>item[0]===p);return '<button type="button" data-go="'+p+'" class="'+(page===p?'current':'')+'" '+(page===p?'aria-current="page"':'')+'><span aria-hidden="true">'+navIcon(p)+'</span><small>'+titles[p]+'</small></button>'});
 $('#mobile-nav').innerHTML=items.join('')+'<button type="button" id="mobile-menu-button" aria-expanded="false"><span aria-hidden="true">'+navIcon('menu')+'</span><small>Menu</small></button>';
 $('#mobile-menu-button').onclick=()=>setMobileMenu(!mobileMenuOpen);setMobileMenu(false);
}
function go(p){if(!allowed(p))p=isCEO()?'reports':'dashboard';if(p!=='presentation')stopPresentation();if(p!=='social')socialMounted=false;if(p!=='direct')leaveDirectPage();if(p!=='firstaid'){faMounted=false;stopNarration('firstaid')}if(p==='calls')stopNarration();if(p==='social'||p==='direct'||p==='calls'||p==='firstaid'){ $('#chat').hidden=true;stopNarration('chat'); }$('#chat-launch').hidden=isCEO()||p==='social'||p==='direct'||p==='calls'||p==='firstaid'||!$('#chat').hidden;page=p;search='';filter='';setMobileMenu(false);render();$('#content').focus({preventScroll:true});window.scrollTo(0,0);announcePage();enterParticipationPage();enterSocialPage();if(p==='followups')refreshFollowups();enterDirectPage();rememberActiveSession()}
function nav(){const label=n=>n[0]==='direct'&&isSST()?'Conversas com SST':n[0]==='reports'?(isCEO()?'Relatório estratégico':'Relatório técnico'):n[2]; $('#menu').innerHTML=NAV_GROUPS.map(([title,keys])=>{const items=keys.map(k=>navs.find(n=>n[0]===k)).filter(n=>n&&allowed(n[0]));return items.length?'<section class="nav-group" aria-label="'+title+'"><h2 class="side-label">'+title+'</h2>'+items.map(n=>'<button class="nav-btn '+(page===n[0]?'active':'')+'" data-go="'+n[0]+'" '+(page===n[0]?'aria-current="page"':'')+'><span class="ico" aria-hidden="true">'+navIcon(n[0])+'</span><span>'+label(n)+'</span></button>').join('')+'</section>':''}).join('');$('#breadcrumb').textContent=label(navs.find(n=>n[0]===page)||['','','']);updateNotificationBell();renderMobileNav() }
function pill(x){const green=['Concluído','Conforme','Baixa','Bem','Adequado'],amber=['Aberto','Média','Regular','Atenção'],red=['Alta','Não conforme','Prioritário','Precisa de atenção','Atrasada'];return '<span class="pill '+(green.includes(x)?'green':amber.includes(x)?'amber':red.includes(x)?'red':x==='Em andamento'?'blue':'')+'">'+esc(x||'—')+'</span>'}
const button=(txt,cmd,attrs='',kind='primary')=>'<button type="button" class="'+kind+'" data-cmd="'+cmd+'" '+attrs+'>'+txt+'</button>';
const heading=(title,sub,buttons='')=>'<div class="welcome"><div><h1>'+esc(title)+'</h1><p>'+esc(sub)+'</p></div><div class="actions">'+buttons+'</div></div>';
const notice=(txt,warn=false)=>'<div class="notice'+(warn?' warn':'')+'">'+txt+'</div>';
const panel=(title,body,sub='')=>'<section class="panel"><h2>'+title+'</h2>'+(sub?'<p>'+sub+'</p>':'')+body+'</section>';
const stat=(title,num,sub,icon)=>'<div class="stat"><div class="stat-top">'+title+'<span class="mini">'+icon+'</span></div><strong>'+num+'</strong><small>'+sub+'</small></div>';
const table=(headers,rows)=>'<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+headers.length+'" class="empty">Nenhum registro encontrado.</td></tr>')+'</tbody></table></div>';
const progress=(label,n,max,color='var(--teal)',suffix='')=>'<div><div class="progress-row"><span>'+esc(label)+'</span><strong>'+n+suffix+'</strong></div><div class="track" role="img" aria-label="'+esc(label+': '+n+suffix)+'"><i style="width:'+(max?Math.min(100,n/max*100):0)+'%;background:'+color+'"></i></div></div>';
function isoDate(s){if(!s)return '';if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;const m=String(s).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);return m?m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'):''}
function dateDisplay(s){const iso=isoDate(s);return iso?iso.split('-').reverse().join('/'):String(s||'—')}
function alerts(){return [
 ...data.risks.filter(x=>x.priority==='Alta'&&x.status!=='Concluído').map(x=>({title:'Risco de prioridade alta',text:x.description+' · '+x.sector,group:'risks',id:x.id}))
]}
const idattrs=(g,id)=>'data-group="'+g+'" data-id="'+esc(id)+'"';
function alertList(){return '<div class="list">'+(alerts().length?alerts().map(a=>'<div class="alert"><div><strong>'+esc(a.title)+'</strong><small>'+esc(a.text)+'</small></div>'+button('Ver','detail',idattrs(a.group,a.id),'secondary')+'</div>').join(''):'<div class="empty">Nenhuma pendência.</div>')+'</div>'}
function quickAction(title,desc,key){return '<button type="button" class="quick-card" data-go="'+key+'"><span class="quick-icon">'+navIcon(key)+'</span><span class="quick-copy"><strong>'+esc(title)+'</strong><small>'+esc(desc)+'</small></span><span class="quick-arrow" aria-hidden="true">›</span></button>'}
function quickGroup(title,items){const filtered=items.filter(x=>allowed(x[2]));return filtered.length?'<section class="quick-section"><h2>'+esc(title)+'</h2><div class="quick-grid">'+filtered.map(x=>quickAction(...x)).join('')+'</div></section>':''}
function collaboratorHome(){
 return '<section class="employee-hero"><div><p class="hero-profile">Portal do colaborador</p><h1>Olá, '+esc(user.name)+'!</h1><p>Comunique riscos, acompanhe seus relatos e cuide do seu bem-estar.</p><button class="hero-action" type="button" data-go="risks">'+navIcon('risks')+' Comunicar risco</button></div><span class="employee-mascot" role="img" aria-label="Mascote SST Conecta"></span></section>'+
 quickGroup('Ações rápidas',[['Meus relatos e retornos','Acompanhe os vistos e as respostas','followups'],['Conversar com SST','Atendimento direto da equipe','direct'],['Registrar ocorrência','Acidente, incidente ou quase acidente','incidents']])+
 quickGroup('Comunicação e bem-estar',[['Ligação com SST','Atendimento por voz','calls'],['Bem-estar','Compartilhe sua percepção','wellbeing'],['Riscos psicossociais','Avalie os fatores do trabalho','psych'],['Canal confidencial','Envie um relato reservado','confidential'],['Chat dos colaboradores','Converse com a equipe','social']])+
 quickGroup('Aprender e prevenir',[['Primeiros socorros','Orientações por slides e leitura','firstaid'],['Biblioteca de NRs','Consulte as normas','library'],['Missão SST','Aprenda e avance no ranking','game'],['Apresentação','Conheça a plataforma','presentation']]);
}
function dashboard(){
 if(isRH())return peopleDashboard();
 if(!isGeneral())return collaboratorHome();
 const done=data.risks.filter(x=>x.status==='Concluído').length;
 const totals=totalsAll(),max=Math.max(1,...totals.map(t=>t[1]));
 const chart='<div class="chart">'+totals.map(([l,n])=>'<div class="bar-item"><b>'+n+'</b><div style="height:'+n/max*130+'px"></div><small>'+l+'</small></div>').join('')+'</div>';
 const sectors=[...new Set(data.risks.map(x=>x.sector))].sort();
 const bySector='<div class="progress-rows">'+(sectors.length?sectors.map(s=>progress(s,data.risks.filter(x=>x.sector===s).length,data.risks.length)).join(''):'<div class="empty">Sem registros.</div>')+'</div>';
 const recent=[...data.risks.map(x=>({...x,kind:'Risco',title:x.description})),...data.incidents.map(x=>({...x,kind:'Ocorrência',title:x.description}))].sort((a,b)=>isoDate(b.date||b.due).localeCompare(isoDate(a.date||a.due))).slice(0,6);
 return heading('Visão geral','Acompanhe os registros e a evolução das medidas de prevenção.',(isSST()?button('+ Comunicar risco','new','data-group="risks"')+' ':'')+button('Relatório visual','report','','secondary')+(isSST()&&!sharedMode?' '+button('Limpar dados locais','reset','','secondary'):''))+
 '<div class="stats">'+stat('Riscos em aberto',data.risks.filter(x=>x.status!=='Concluído').length,'Aguardam tratamento','⚠')+stat('Ocorrências',data.incidents.length,'Acidentes e incidentes','✚')+stat('Prioridade alta',data.risks.filter(x=>x.priority==='Alta'&&x.status!=='Concluído').length,'Riscos em aberto','◷')+stat('Riscos concluídos',done,'De '+data.risks.length+' comunicações','✓')+'</div>'+
 quickGroup('Central operacional',[['Central de retornos','Veja os relatos e responda','followmanage'],['Conversas com SST','Atenda colaboradores, RH e CEO','direct'],['Acidentes e incidentes','Acompanhe as ocorrências','incidents'],['Ligação com SST','Central de chamadas','calls']])+
 '<div class="two-col">'+panel('Registros por categoria',chart,'Total de registros cadastrados')+panel('Prioridades dos riscos','<div class="progress-rows">'+['Alta','Média','Baixa'].map((l,i)=>progress(l,data.risks.filter(x=>x.priority===l).length,data.risks.length,['#b73b43','#d6a040','#18805b'][i])).join('')+'</div>','Comunicações por classificação')+'</div>'+
 '<div class="two-col">'+panel('Riscos por setor',bySector,'Participação no total das comunicações')+panel('Situação das comunicações','<div class="progress-rows">'+STATUSES.map((x,i)=>progress(x,data.risks.filter(r=>r.status===x).length,data.risks.length,['#d6a040','#367caa','#18805b'][i])).join('')+'</div>')+'</div>'+
 panel('Pendências e notificações',alertList())+panel('Atividades recentes',table(['Registro','Categoria','Data','Situação'],recent.map(x=>[esc(x.title),esc(x.kind),esc(dateDisplay(x.date||x.due)),pill(x.status||x.result||'Registrado')])) );
}
const config={
 risks:{title:'Comunicação de riscos',sub:'Registre condições de risco e acompanhe o tratamento.',new:'Nova comunicação',label:'Risco',fields:[['description','Descrição da situação','textarea'],['sector','Setor','select',SECTORS],['category','Tipo de risco','select',['Acidente','Físico','Químico','Biológico','Ergonômico','Psicossocial','Outro']],['priority','Prioridade preliminar','select',['Baixa','Média','Alta']],['immediate','Medida adotada (opcional)','textarea',null,true],['photo','Fotografia fictícia (opcional)','file',null,true]]},
 incidents:{title:'Acidentes e incidentes',sub:'Registre ocorrências para apoiar o aprendizado e a prevenção.',new:'Registrar ocorrência',label:'Ocorrência',fields:[['type','Tipo de ocorrência','select',['Acidente','Incidente','Quase acidente']],['description','Descrição do ocorrido','textarea'],['sector','Setor','select',SECTORS],['occurred','Data da ocorrência','date'],['severity','Gravidade preliminar','select',['Baixa','Média','Alta']],['immediate','Medida imediata (opcional)','textarea',null,true],['photo','Fotografia fictícia (opcional)','file',null,true]]},
 wellbeing:{title:'Bem-estar',sub:'Registre uma percepção geral sem identificar colaboradores.',new:'Nova avaliação',label:'Bem-estar',fields:[['sector','Setor','select',SECTORS],['mood','Percepção geral','select',['Bem','Regular','Precisa de atenção']],['note','Comentário fictício e não identificável (opcional)','textarea',null,true]]}
};
config.trainings={title:'Treinamentos e DDS',new:'Registrar capacitação',label:'Capacitação',fields:[['type','Tipo','select',['Treinamento','DDS']],['title','Tema','text'],['sector','Setor','select',SECTORS],['planned','Data','date'],['participants','Participantes (quantidade)','number'],['status','Situação','select',['Planejado','Realizado']],['hours','Duração em horas (opcional)','number',null,true],['validUntil','Revisão / validade prevista (opcional)','date',null,true],['note','Observações (opcional)','textarea',null,true]]};
function groupPage(g){
 const c=config[g],canView=isGeneral(),add=canWrite(g)?button('+ '+c.new,'new','data-group="'+g+'"'):'';
 let html=heading(c.title,c.sub,add+(g==='risks'?' '+button('Analisar situação com IA','assistant-tool','data-task="risk"','secondary'):'')+(g==='incidents'&&isSST()?' '+button('Rascunho de relatório','assistant-tool','data-task="report"','secondary'):''));
 if(g==='incidents')html+=notice('Registro acadêmico: não substitui investigação formal, procedimentos internos nem comunicações oficiais aplicáveis.');
 if(!canView&&g!=='wellbeing')return html+notice('Envie um registro e acompanhe o visto e a resposta em Meus relatos.')+ownCards(g);
 if(g==='wellbeing'){
  html+=notice('Use somente dados fictícios. Não informe nomes, diagnósticos ou informações pessoais. Os indicadores são agregados.');
  if(!isManager())return html+ownCards(g);
  return html+panel('Percepções gerais','<div class="progress-rows">'+['Bem','Regular','Precisa de atenção'].map((m,i)=>progress(m,data.wellbeing.filter(x=>x.mood===m).length,data.wellbeing.length,['#18805b','#d6a040','#b73b43'][i])).join('')+'</div>','Total: '+data.wellbeing.length+' avaliações fictícias')+peopleRecordPanel('wellbeing','Gerenciar avaliações fictícias');
 }
 let opts=g==='risks'?STATUSES:['Acidente','Incidente','Quase acidente'];
 html+='<div class="toolbar"><input id="search-list" value="'+esc(search)+'" placeholder="Buscar registros..." aria-label="Buscar registros"><select id="filter-list" aria-label="Filtrar registros"><option value="">Todos os registros</option>'+opts.map(x=>'<option '+(filter===x?'selected':'')+'>'+x+'</option>').join('')+'</select></div>';
 const records=data[g].filter(x=>(!filter||[x.status,x.result,x.type].includes(filter))&&normalizeText(Object.values(x).filter(v=>typeof v==='string'&&v.length<2500).join(' ')).includes(normalizeText(search))).slice().reverse();
 const act=x=>'<div class="table-actions">'+followButton(g,x.id)+button('Detalhes','detail',idattrs(g,x.id),'secondary')+((isSST()&&(g==='risks'))?button('Status','status',idattrs(g,x.id),'secondary'):'')+deleteButton(g,x.id)+'</div>';
 let headers,rows;
 if(g==='risks'){headers=['Descrição','Setor','Tipo','Prioridade','Data','Status','Ações'];rows=records.map(x=>[esc(x.description)+(x.photo?' <small>📎</small>':''),esc(x.sector),esc(x.category||'—'),pill(x.priority),esc(dateDisplay(x.date)),pill(x.status)+' '+followPill(managerFollow(g,x.id)),act(x)])}
 if(g==='incidents'){headers=['Descrição','Tipo','Setor','Data','Gravidade','Ações'];rows=records.map(x=>[esc(x.description),esc(x.type),esc(x.sector),esc(dateDisplay(x.occurred||x.date)),pill(x.severity)+' '+followPill(managerFollow(g,x.id)),act(x)])}
 return html+'<section class="panel follow-records" id="record-table">'+table(headers,rows)+'<div class="follow-mobile">'+(records.length?records.map(x=>followCard(g,x,act(x))).join(''):'<div class="empty">Nenhum registro encontrado.</div>')+'</div></section>';
}
const QUESTIONS=[
 ['Carga e ritmo','A carga de trabalho é compatível com o tempo disponível?'],
 ['Autonomia','Existe autonomia adequada para organizar o trabalho?'],
 ['Apoio da liderança','É possível contar com apoio da liderança quando necessário?'],
 ['Convivência e respeito','O ambiente favorece relações respeitosas?'],
 ['Clareza de funções','As responsabilidades e expectativas são claras?'],
 ['Pausas e recuperação','As pausas e períodos de recuperação são suficientes?']
];
function psychPage(){
 let h=heading('Riscos psicossociais','Percepções sobre fatores ligados à organização do trabalho.',canWrite('surveys')?button('+ Responder questionário','survey')+' '+button('Registrar percepção','psych-single','','secondary'):'')+notice('Questionário educativo próprio, não validado, não diagnóstico e não substitui avaliação técnica. Não coleta nomes ou setor. Novos envios têm um código privado para acompanhamento no mesmo navegador. Use respostas fictícias.');
 if(!isManager())return h+ownCards('psych')+ownCards('surveys');
 const total=data.surveys.length,legacy=data.psych.length;
 h+='<div class="stats">'+stat('Questionários',total,'Respostas fictícias','◉')+stat('Percepções anteriores',legacy,'Registros individuais antigos','▤')+'</div>';
 const agg=QUESTIONS.map(([topic],i)=>{let n=data.surveys.filter(s=>Number(s.answers?.[i])<=2).length;return progress(topic,total?Math.round(n/total*100):0,100,n?'#d6a040':'#18805b','%')}).join('');
 h+=panel('Fatores que merecem atenção','<div class="progress-rows">'+agg+'</div>',total?'Percentual de respostas “raramente” ou “nunca” por pergunta. Base: '+total+' questionário(s).':'Sem questionários respondidos. Os indicadores serão atualizados após a primeira resposta.');
 h+=panel('Encaminhamentos demonstrativos','<p>Discuta os resultados agregados, investigue as condições organizacionais e envolva trabalhadores na definição de medidas preventivas. Não use respostas para classificar indivíduos.</p>');
 if(legacy)h+=panel('Percepções por tema','<div class="progress-rows">'+[...new Set(data.psych.map(x=>x.topic))].map(t=>progress(t,data.psych.filter(x=>x.topic===t).length,legacy)).join('')+'</div>','Registros de percepções, sem identificação individual.');
 return h+peopleRecordPanel('psych','Gerenciar percepções fictícias')+peopleRecordPanel('surveys','Gerenciar questionários fictícios');
}
function libraryPage(){return heading('Biblioteca de Normas Regulamentadoras','Encontre a norma por número ou assunto, e consulte o texto oficial.',button('Abrir SST Assistente','chat'))+notice('Índice referenciado à lista oficial do MTE. As descrições são resumos temáticos, não a íntegra normativa. Confira revisões e anexos em <a href="'+NORMAS_OFICIAIS+'" target="_blank" rel="noopener">gov.br · Normas Regulamentadoras Vigentes</a>.')+'<div class="toolbar"><input id="nr-search" aria-label="Pesquisar NRs" placeholder="Ex.: NR-6, EPI, ergonomia, CIPA" value="'+esc(search)+'"></div><div id="nr-cards" class="cards3">'+nrCards()+'</div>'}
function nrCards(){const q=search.trim(),matches=q?lookupNR(q):NRS;const exact=/^(?:nr\s*[-–]?\s*)?0?\d{1,2}$/i.test(q);const found=q?(exact?NRS.filter(n=>n[0]===Number(q.match(/\d+/)[0])):NRS.filter(n=>matches.includes(n)||normalizeText('NR '+n[0]+' '+n[1]+' '+n[2]).includes(normalizeText(q)))):NRS;return found.length?found.map(n=>'<section class="panel nr-card"><span class="pill '+(n[4]?'red':'blue')+'">NR-'+n[0]+(n[4]?' · Revogada':'')+'</span><h2>'+esc(n[1])+'</h2><p>'+esc(NR_DETAILS[n[0]][0])+'</p><button class="secondary" data-cmd="ask-nr" data-nr="'+n[0]+'">Consultar no assistente</button><a href="'+NORMAS_OFICIAIS+'" target="_blank" rel="noopener">Fonte oficial MTE ↗</a></section>').join(''):'<div class="empty">Nenhuma NR encontrada. Tente outro termo.</div>'}
function render(){if(!allowed(page))page=isCEO()?'reports':'dashboard';nav();if(page==='presentation'&&presentationVideo?.isConnected&&!presentationDialog)return;if(page==='social'&&socialMounted){updateSocialView();return;}if(page==='direct'&&dmMounted){updateDirect();return;}if(page==='firstaid'&&faMounted)return;$('#content').innerHTML=page==='dashboard'?dashboard():page==='presentation'?presentationPage():page==='social'?socialPage():page==='followups'?followPage():page==='followmanage'?followManagePage():page==='direct'?directPage():page==='calls'?voiceCallPage():page==='firstaid'?firstAidPage():page==='psych'?psychPage():page==='reports'?analyticsReport():page==='confidential'?channelPage():page==='library'?libraryPage():page==='game'?gamePage():page==='trainings'?trainingPage():groupPage(page);if(page==='presentation')bindPresentation($('#content'));if(page==='social')bindSocialPage();if(page==='direct')bindDirect();if(page==='calls')vcUpdate();if(page==='firstaid'){faMounted=true;bindFirstAid()}}
const dialog=$('#dialog');
function showDialog(title,html){pausePresentation();stopCamera();$('#dialog-title').textContent=title;$('#dialog-body').innerHTML=html;if(!dialog.open)dialog.showModal();speakNavigation('Janela: '+title+'.')}
$('#close-dialog').onclick=()=>dialog.close();dialog.addEventListener('close',stopCamera);dialog.addEventListener('cancel',stopCamera);
function field([name,label,type,options,optional],value=''){const common='name="'+name+'" '+(optional?'':'required')+' ';let input;if(type==='textarea')input='<textarea '+common+' maxlength="500">'+esc(value)+'</textarea>';else if(type==='select')input='<select '+common+'>'+options.map(o=>'<option '+(o===value?'selected':'')+'>'+esc(o)+'</option>').join('')+'</select>';else if(type==='file')return cameraFields(name);else input='<input type="'+type+'" '+common+' value="'+esc(type==='date'?isoDate(value):value)+'" '+(type==='number'?'min="0" max="100000000" step="0.01"':'maxlength="150"')+'>';return '<label class="'+(type==='textarea'||type==='file'?'field-full':'')+'">'+esc(label)+input+'</label>'}
function findRecord(g,id){return data[g]?.find(x=>String(x.id)===String(id))}
function historyFor(g,id){return data.history.filter(h=>h.group===g&&String(h.recordId)===String(id))}
function addHistory(g,id,text){data.history.push({id:uid(),recordId:id,group:g,text,date:new Date().toISOString(),role:user.role})}
async function compressImage(file){if(!file?.size)return '';if((file.type&&!file.type.startsWith('image/'))||file.size>15*1024*1024)throw new Error('Escolha uma foto PNG, JPG ou WebP de até 15 MB.');const url=URL.createObjectURL(file);try{let img=new Image();img.src=url;await img.decode();const scale=Math.min(1,1000/Math.max(img.width,img.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const cx=canvas.getContext('2d');cx.fillStyle='white';cx.fillRect(0,0,canvas.width,canvas.height);cx.drawImage(img,0,0,canvas.width,canvas.height);let jpeg=canvas.toDataURL('image/jpeg',.72);for(const q of [.55,.38,.22]){if(jpeg.length<=850000)break;jpeg=canvas.toDataURL('image/jpeg',q)}if(jpeg.length>850000)throw Error('Limite de tamanho');return jpeg}catch{throw new Error('Não foi possível abrir a foto. Use outra imagem.')}finally{URL.revokeObjectURL(url)}}
let photoVersion=0;
function openForm(g,preset={},editing=null){
 if(!config[g]||!canWrite(g)||(editing&&!isSST()))return;
 const raw=config[g],c=raw,existing=editing||{},values={...existing,...preset};if(g==='incidents'&&!values.occurred)values.occurred=today();
 showDialog(editing?'Editar '+c.label:c.new,'<form id="edit-form"><div class="form-grid">'+c.fields.map(f=>field(f,values[f[0]])).join('')+'</div><div class="form-error" role="alert" id="form-error"></div><div class="dialog-actions">'+(editing?deleteButton(g,editing.id):'')+'<button type="button" class="secondary" data-cmd="close">Cancelar</button><button class="primary" type="submit">Salvar registro</button></div></form>');
 let photo=existing.photo||'',file=$('#edit-form input[name=photo]'),camera=$('#edit-form input[name=photo-camera]'),pv=$('#photo-preview'),version=++photoVersion;let pending=Promise.resolve(),photoError='';
 if(pv&&photo?.startsWith('data:image/jpeg;base64,')){pv.src=photo;pv.hidden=false}
 for(const picker of [file,camera])if(picker)picker.onchange=()=>{const f=picker.files[0];if(!f)return;for(const other of [file,camera])if(other&&other!==picker)other.value='';const token=++photoVersion;photoError='';pending=compressImage(f).then(img=>{if(token!==photoVersion)return;photo=img;pv.src=img;pv.hidden=false;const remove=$('#remove-photo');if(remove)remove.hidden=false;$('#form-error').textContent=''}).catch(err=>{if(token===photoVersion){photoError=err.message;$('#form-error').textContent=photoError;picker.value=''}})};
 if(c.fields.some(f=>f[2]==='file'))bindLiveCamera(img=>{++photoVersion;pending=Promise.resolve();photoError='';photo=img;pv.src=img;pv.hidden=false;$('#form-error').textContent=''},()=>{++photoVersion;pending=Promise.resolve();photoError='';photo='';pv.hidden=true;pv.removeAttribute?.('src');if(camera)camera.value='';$('#form-error').textContent=''},!!photo);
 $('#edit-form').onsubmit=async e=>{e.preventDefault();const form=e.target,b=form.querySelector('[type=submit]');b.disabled=true;await pending;if(!dialog.open||$('#edit-form')!==form)return;if(photoError){$('#form-error').textContent=photoError+' Escolha outra foto ou reabra o formulário para continuar sem ela.';b.disabled=false;return}let obj=Object.fromEntries([...new FormData(form)].filter(([k])=>k!=='photo'&&k!=='photo-camera').map(([k,v])=>[k,String(v).trim()]));const invalid=c.fields.some(([name,,type,,optional])=>type!=='file'&&!optional&&!obj[name]);if(invalid){$('#form-error').textContent='Preencha todos os campos obrigatórios.';b.disabled=false;return}
 obj={...values,...obj,id:editing?.id||uid(),date:editing?.date||today()};if(photo)obj.photo=photo;else delete obj.photo;if(g==='risks'){if(!editing)obj.status='Aberto';}if(g==='trainings'&&(!Number.isInteger(Number(obj.participants))||Number(obj.participants)<0)){ $('#form-error').textContent='Informe uma quantidade inteira de participantes.';b.disabled=false;return}if(g==='wellbeing'){delete obj.photo}
 if(await persist(()=>{if(editing){const i=data[g].findIndex(x=>String(x.id)===String(editing.id));data[g][i]=obj}else data[g].push(obj);if(!['wellbeing','psych','surveys'].includes(g))addHistory(g,obj.id,editing?'Registro editado.':'Registro cadastrado.')})){dialog.close();render();notify(sharedMode?'Registro salvo e compartilhado.':'Registro salvo neste navegador.')}else b.disabled=false;
 };
}
function recordName(g,x){return x?.description||x?.title||x?.item||config[g]?.label||'Registro'}
function openDetails(g,id){if(!isSST()||!allowed(g))return;const x=findRecord(g,id);if(!x||!config[g])return;const fields=config[g].fields.filter(f=>f[2]!=='file').map(f=>[f[1],x[f[0]]]);if(g==='risks')fields.push(['Status',x.status]);fields.push(['Data de registro',x.date||'—']);const histories=historyFor(g,id);
 const detail='<dl class="details">'+fields.map(([l,v])=>'<div><dt>'+esc(l)+'</dt><dd>'+esc(v||'—')+'</dd></div>').join('')+'</dl>';
 const photo=typeof x.photo==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x.photo)?'<h3>Fotografia</h3><img class="photo" alt="Evidência anexada ao registro" src="'+x.photo+'">':'';
 const timeline='<h3>Histórico de alterações</h3><div class="timeline">'+(histories.length?histories.slice().reverse().map(h=>'<div><strong>'+esc(h.text)+'</strong><small>'+esc(new Date(h.date).toLocaleString('pt-BR'))+' · '+esc(h.role)+'</small></div>').join(''):'<small>Registro importado da versão anterior, sem histórico de alterações.</small>')+'</div>';
 let buttons=isSST()?followButton(g,id)+button('Editar','edit',idattrs(g,id),'secondary')+(g==='risks'?button('Atualizar status','status',idattrs(g,id),'secondary'):''):'';
 showDialog(recordName(g,x),detail+photo+(canFollowManager(g)?followPill(managerFollow(g,id)):'')+timeline+'<div class="dialog-actions">'+buttons+deleteButton(g,id)+'</div>');
}
function openStatus(g,id){if(!isSST()||g!=='risks')return;const x=findRecord(g,id);if(!x)return;showDialog('Atualizar status','<form id="status-form"><p class="muted">'+esc(recordName(g,x))+'</p>'+field(['status','Novo status','select',STATUSES],x.status)+field(['reason','Observação da alteração (opcional)','textarea',null,true])+'<div class="dialog-actions">'+deleteButton(g,id)+'<button type="button" class="secondary" data-cmd="close">Cancelar</button><button class="primary">Salvar atualização</button></div></form>');$('#status-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),next=f.get('status'),reason=f.get('reason').trim();if(await persist(()=>{const record=findRecord(g,id);if(!record)throw Error('Registro indisponível.');const old=record.status;record.status=next;addHistory(g,id,old+' → '+next+(reason?' · '+reason:''))})){dialog.close();render();notify('Status atualizado e registrado no histórico.')}}}
function openSurvey(){if(!canWrite('surveys'))return;showDialog('Questionário psicossocial',notice('Responda usando um cenário fictício. Instrumento educativo, não diagnóstico.')+'<form id="survey-form" class="list">'+QUESTIONS.map(([_,q],i)=>'<div class="question"><label for="q'+i+'">'+esc(q)+'</label><select required id="q'+i+'" name="q'+i+'"><option value="" selected disabled>Selecione</option><option value="4">Sempre</option><option value="3">Frequentemente</option><option value="2">Raramente</option><option value="1">Nunca</option></select></div>').join('')+'<div class="dialog-actions"><button class="primary">Enviar questionário</button></div></form>');$('#survey-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),answers=QUESTIONS.map((_,i)=>Number(f.get('q'+i)));if(answers.some(x=>x<1||x>4))return;if(await persist(()=>data.surveys.push({id:uid(),date:today(),answers}))){dialog.close();render();notify('Questionário registrado. Acompanhe o retorno no mesmo navegador.')}}}
function singlePsych(){if(!canWrite('psych'))return;showDialog('Registrar percepção',notice('Não inclua nomes, setor ou informações pessoais.')+'<form id="psych-form" class="list">'+field(['topic','Tema','select',['Organização do trabalho','Apoio da liderança','Relações interpessoais','Demandas e ritmo']])+field(['level','Percepção','select',['Adequado','Atenção','Prioritário']])+'<button class="primary">Salvar percepção</button></form>');$('#psych-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);if(await persist(()=>data.psych.push({id:uid(),date:today(),topic:f.get('topic'),level:f.get('level')}))){dialog.close();render();notify('Percepção registrada.')}}}
function resetDemo(){if(!isSST()||sharedMode)return;showDialog('Limpar registros locais','<p>Isso apagará todos os registros locais e fotos da versão atual neste navegador. A versão anterior não será alterada. Você poderá desfazer por até 2 minutos nesta sessão.</p><div class="dialog-actions">'+button('Cancelar','close','','secondary')+button('Limpar','confirm-reset','','danger')+'</div>')}
$('#notifications').onclick=openNotificationCenter;
document.addEventListener('click',async e=>{const b=e.target.closest('[data-go],[data-cmd]');if(!b)return;if(b.dataset.go){go(b.dataset.go);return}const {cmd,group:g,id,nr}=b.dataset;if(isCEO()&&!['print','executive','close','view-exec-channel'].includes(cmd))return;if(cmd==='follow-manage')openManagerFollow(g,id);if(cmd==='follow-manager-refresh'){await refreshShared();render()}if(cmd==='follow-refresh')await refreshFollowups();if(cmd==='follow-ack')ackFollowups();if(cmd==='follow-push-enable')await enableFollowPush();if(cmd==='follow-push-disable')await disableFollowPush();if(cmd==='executive')await generateExecutive();if(cmd==='view-exec-channel')viewExecChannel();if(cmd==='channel-new')openChannel();if(cmd==='channel-status')updateChannelStatus(id);if(cmd==='new')openForm(g);if(cmd==='detail')openDetails(g,id);if(cmd==='record-delete')openDeleteRecord(g,id);if(cmd==='edit'){const x=findRecord(g,id);if(x)openForm(g,{},x);else notify('Registro indisponível.');}if(cmd==='status')openStatus(g,id);if(cmd==='close')dialog.close();if(cmd==='report')go('reports');if(cmd==='print'&&isGeneral()&&page==='reports')window.print();if(cmd==='survey')openSurvey();if(cmd==='psych-single')singlePsych();if(cmd==='chat')openChat();if(cmd==='assistant-tool')openChat(b.dataset.task);if(cmd==='ask-nr'){openChat('nr');sendChat('O que é a NR-'+nr+'?','nr')}if(cmd==='reset')resetDemo();if(cmd==='confirm-reset'&&isSST()&&!sharedMode){if(await persist(()=>{data=emptyData()})){dialog.close();render();notify('Todos os registros locais foram zerados.')}}if(cmd==='game-start')startGame();if(cmd==='game-answer')answerGame(Number(b.dataset.answer));if(cmd==='game-next')nextGame();if(cmd==='game-reset')resetGame();if(cmd==='game-read'&&page==='game')speakMissionQuestion();if(cmd==='game-read-feedback'&&page==='game')speakMissionFeedback();if(cmd==='game-stop-voice')stopNarration('game');if(cmd==='part-alias')openPartAlias();if(cmd==='part-refresh'){await refreshParticipation();render()}if(cmd==='game-publish')await publishMission();if(cmd==='part-undo')confirmPartUndo(id,b.dataset.partGroup);if(cmd==='bi-csv')biCSV();});
document.addEventListener('input',e=>{if(e.target.id==='search-list'){search=e.target.value;const d=document.createElement('div');d.innerHTML=groupPage(page);$('#record-table').innerHTML=d.querySelector('#record-table').innerHTML}if(e.target.id==='nr-search'){search=e.target.value;$('#nr-cards').innerHTML=nrCards()}});
document.addEventListener('change',e=>{if(e.target.id==='follow-manager-filter'){followManageFilter=e.target.value;render()}if(e.target.id==='filter-list'){filter=e.target.value;const d=document.createElement('div');d.innerHTML=groupPage(page);$('#record-table').innerHTML=d.querySelector('#record-table').innerHTML}});
let chatHistory=[],chatTask='free';
let aiEnabled=false,aiBusy=false,aiCode='',aiStatus='idle',aiProbe=null,aiOptOut=false;
const AI_STATUS_LABELS={idle:'IA online ainda não testada',checking:'Verificando conexão…',ready:'IA configurada · envie uma pergunta',connected:'IA online conectada',not_configured:'IA não configurada · biblioteca local',access_required:'Acesso à IA necessário · biblioteca local',quota:'API sem saldo · biblioteca local',credentials:'Chave da API inválida · biblioteca local',provider_config:'Configuração da IA incompatível',daily_limit:'Limite diário alcançado',rate_limit:'Limite temporário da IA',error:'IA não conectada · biblioteca local',local:'Biblioteca local · sem IA online'};
function chatHistoryStorageKey(){return 'sstConectaChat_v7:'+encodeURIComponent(user?.role||'')+':'+encodeURIComponent(user?.name||'')}
function saveChat(){if(sharedMode||!user)return;try{localStorage.setItem(chatHistoryStorageKey(),JSON.stringify(chatHistory.slice(-40)))}catch{}}
const CHAT_TOOLS={
 free:{label:'Conversa livre',hint:'Pergunte qualquer coisa sobre SST...',chips:['Faça um DDS sobre frio e calor no trabalho','Como prevenir acidentes?','Explique a NR-1']},
 nr:{label:'Consultar NRs',hint:'Digite sua dúvida sobre as NRs...',chips:['O que é a NR-1?','Explique a NR-17','Qual a finalidade da NR-35?']},
 dds:{label:'Criar DDS',hint:'Informe o tema e a atividade...',chips:['DDS sobre ruído na produção','DDS sobre organização do local de trabalho']},
 risk:{label:'Analisar situação de risco',hint:'Descreva uma situação fictícia...',chips:['Piso molhado em área de circulação','Máquina sem proteção aparente']},
 prevention:{label:'Sugerir medidas preventivas',hint:'Qual risco você deseja controlar?',chips:['Ruído na produção','Risco de queda em circulação']},
 report:{label:'Elaborar relatório técnico',hint:'Descreva a ocorrência fictícia...',chips:['Relato de piso escorregadio','Rascunho de análise de quase acidente']},
 trends:{label:'Analisar indicadores',hint:'Solicite a análise do seu painel...',chips:['Analisar todas as tendências']}
};
function chatTaskAllowed(task){return Object.hasOwn(CHAT_TOOLS,task)&&!isCEO()&&(task!=='trends'||isSST()||isRH())}
function renderChatTools(){
 if(!chatTaskAllowed(chatTask))chatTask='free';
 const tool=CHAT_TOOLS[chatTask],select=$('#chat-task');
 select.innerHTML=Object.entries(CHAT_TOOLS).filter(([k])=>chatTaskAllowed(k)).map(([k,t])=>'<option value="'+k+'">'+esc(t.label)+'</option>').join('');
 select.value=chatTask;select.disabled=aiBusy;
 $('#chat-form input').placeholder=tool.hint;
 $('#chat-suggestions').innerHTML=tool.chips.map(q=>'<button type="button" data-q="'+esc(q)+'"'+(aiBusy?' disabled':'')+'>'+esc(q)+'</button>').join('');
}
function answerAssistantLocal(task,q,history=[]){
 if(task==='free'){
  if(isDDSRequest(q))return localDDS(q);
  const t=normalizeText(q).trim();
  if(/^(oi|ola|bom dia|boa tarde|boa noite|tudo bem|e ai)[!?,. ]*$/.test(t))return {text:'Olá! Estou aqui para ajudar você com segurança do trabalho. A biblioteca local oferece explicações de NRs e alguns modelos de DDS. Para conversar livremente comigo sobre qualquer tema de SST, ative a IA online.',sources:[]};
  if(/^(obrigad[oa]|valeu|entendi|ok|perfeito)[!?,. ]*$/.test(t))return {text:'Por nada! Se quiser aprender mais sobre segurança do trabalho, estou à disposição.',sources:[]};
  if(/\b(dds|dss|dialogo diario de seguranca)\b/.test(t))return {text:'DDS significa Diálogo Diário de Segurança. É um momento breve de comunicação e educação preventiva, normalmente antes ou durante a jornada, para discutir os perigos da atividade, reforçar os controles, ouvir os trabalhadores e combinar encaminhamentos. Um DDS não substitui as capacitações exigidas pelas NRs. Para receber um texto pronto, peça por exemplo: Faça um DDS sobre frio e calor no trabalho.',sources:[]};
  if(/\b(relatorio|parecer)\b/.test(t))return answerAssistantLocal('report',q,history);
  if(/\b(analise|analisar|avaliar|avaliacao)\b.*\b(risco|riscos|situacao)\b/.test(t))return answerAssistantLocal('risk',q,history);
  if(/\b(prevencao|prevenir|medidas preventivas|controle|controlar)\b/.test(t))return answerAssistantLocal('prevention',q,history);
  return answerLocal(q,history);
 }
 if(task==='dds')return localDDS(q);
 if(task==='nr')return answerLocal(q,history);
 if(task==='trends')return {text:assistantTrendSummary(assistantMetrics(data,user?.role)),sources:[]};
 const topics=lookupNR(q).filter(n=>!n[4]),refs=topics.length?'\nPossíveis normas para consultar: '+topics.map(n=>'NR-'+n[0]+' · '+n[1]).join('; ')+'. Confirme a aplicabilidade.':'\nIdentifique a atividade e consulte as NRs aplicáveis antes de concluir.';
 const heading='Tema/situação informada: '+q+'\n\n';
 const templates={

 risk:'Roteiro de avaliação preliminar — não é laudo\n\n'+heading+'1. Descrever tarefa, local, fonte do perigo e pessoas potencialmente expostas, sem identificação.\n2. Levantar duração, frequência, circunstâncias e possíveis consequências.\n3. Conferir controles existentes e evidências de inspeção; não pressupor que estejam ausentes ou adequados.\n4. Solicitar avaliação técnica, medições quando necessárias e revisão de controles. Não atribuir nível de risco sem evidências.\n5. Se houver perigo imediato, afaste-se da situação insegura e acione a equipe responsável conforme procedimento da empresa.',
 prevention:'Plano preliminar de prevenção\n\n'+heading+'1. Eliminação: avaliar se o perigo pode ser eliminado.\n2. Substituição: avaliar alternativa menos perigosa.\n3. Engenharia e proteção coletiva: verificar possibilidade de controlar a fonte e a exposição.\n4. Organização do trabalho: revisar procedimentos, capacitação, manutenção, sinalização e comunicação.\n5. Proteção individual: avaliar conforme risco e requisitos aplicáveis, como complemento dos demais controles.\n\nDefinir responsável, prazo, evidência de execução e verificação da eficácia com a equipe técnica.',
 report:'Rascunho de relatório técnico — para revisão profissional\n\n'+heading+'Data e setor: [preencher]\nObjetivo: registrar a situação e subsidiar a avaliação de SST.\nDescrição: [confirmar os fatos informados e evidências disponíveis]\nPerigos e exposição: [avaliar]\nControles existentes: [verificar]\nCausas: não determinadas; investigar sem presumir culpa.\nRecomendações: [medidas avaliadas pela equipe, responsáveis e prazos]\nAcompanhamento: [evidências e verificação da eficácia]\nConclusão: pendente de análise técnica.\nResponsável pela revisão: [preencher].'
 };
 return {text:(templates[task]||templates.risk)+refs+'\n\nModelo local editável, sem geração por IA. Não substitui documentos ou avaliações obrigatórias.',sources:[{title:'MTE · Normas vigentes',url:NORMAS_OFICIAIS}]};
}
$('#chat-task').onchange=e=>{if(!aiBusy&&chatTaskAllowed(e.target.value)){chatTask=e.target.value;renderChatTools();$('#chat-form input').focus()}};
function renderChat(){
 renderChatTools();
 $('#chat-mode').textContent=aiStatus==='idle'&&!aiEnabled?AI_STATUS_LABELS.local:AI_STATUS_LABELS[aiStatus]||AI_STATUS_LABELS.error;
 $('#chat-toggle-ai').textContent=aiStatus==='connected'||aiStatus==='ready'?'Desativar IA':aiStatus==='checking'?'Verificando…':'Ativar IA online';
 $('#chat-toggle-ai').disabled=aiBusy||aiStatus==='checking';
 const messages=$('#chat-messages');messages.replaceChildren();
 const list=chatHistory.length?chatHistory:[{role:'assistant',text:'Olá! Sou o SST Assistente, seu técnico virtual de Segurança e Saúde no Trabalho. Sou um assistente educacional, não um profissional humano. Escreva naturalmente, como em uma conversa. Posso explicar NRs, elaborar um DDS completo, sugerir prevenção, esclarecer dúvidas e preparar relatórios. Você pode fazer novas perguntas ou pedir que eu melhore a resposta anterior. Os atalhos são opcionais. Quando a IA online estiver conectada, suas perguntas e mensagens anteriores serão usadas para dar continuidade à conversa. Sem a chave da API configurada, só posso consultar a biblioteca e os modelos locais.',sources:[]}];
 list.forEach(m=>{const el=document.createElement('div');el.className='message '+(m.role==='user'?'user':'assistant');const label=document.createElement('small');label.className=m.role==='user'?'':'assistant-signature';label.textContent=m.role==='user'?'Você':m.mode==='ai'?'Técnico virtual · IA online':m.task==='trends'?'Técnico virtual · Resumo automático':m.task&&m.task!=='nr'&&m.task!=='free'?'Técnico virtual · Modelo local':'Técnico virtual · Biblioteca';el.append(label);if(m.statusNotice){const warning=document.createElement('small');warning.className='chat-status-note';warning.textContent=m.statusNotice;el.append(warning)}el.append(document.createTextNode(m.text));for(const s of m.sources||[]){try{const u=new URL(s.url);if(u.protocol!=='https:'||!(u.hostname==='gov.br'||u.hostname.endsWith('.gov.br')))continue;const a=document.createElement('a');a.href=u.href;a.target='_blank';a.rel='noopener';a.textContent=s.title||u.hostname;el.append(a)}catch{}}if(m.role==='assistant'&&chatHistory.length&&globalThis.navigator?.clipboard?.writeText){const copy=document.createElement('button');copy.type='button';copy.className='secondary chat-copy';copy.textContent='Copiar resposta';copy.onclick=async()=>{try{await navigator.clipboard.writeText(m.text+'\n'+(m.sources||[]).map(x=>x.url).join('\n'));copy.textContent='Copiado'}catch{copy.textContent='Selecione o texto para copiar'}};el.append(copy)}if(m.role==='assistant'&&voiceEnabled){const read=document.createElement('button');read.type='button';read.className='secondary read-response';read.textContent='🔊 Ouvir resposta';read.setAttribute?.('aria-label','Ouvir esta resposta do SST Assistente');read.onclick=()=>readChatResponse(m);el.append(read)}messages.append(el)});
 if(aiBusy){const div=document.createElement('div');div.className='message assistant-thinking';div.setAttribute?.('role','status');div.setAttribute?.('aria-live','polite');div.innerHTML='<span class="thinking-indicator" aria-hidden="true"><i></i><i></i><i></i></span><span>'+ (chatTask==='trends'?'Analisando indicadores…':'Pensando…')+'</span>';messages.append(div)}messages.scrollTop=messages.scrollHeight;$('#chat-form button').disabled=aiBusy;$('#chat-form input').disabled=false
}
function updateChatViewport(){
 const panel=$('#chat'),vv=window.visualViewport;if(!panel||!vv||!panel.style?.setProperty)return;
 panel.style.setProperty('--chat-visible-height',Math.round(vv.height)+'px');
 panel.style.setProperty('--chat-visible-top',Math.round(vv.offsetTop)+'px');
 panel.classList.toggle('chat-compact',vv.height<500&&window.matchMedia?.('(max-width: 760px)').matches===true);
}
window.visualViewport?.addEventListener?.('resize',updateChatViewport);
window.visualViewport?.addEventListener?.('scroll',updateChatViewport);
function assistantSignature(){return user?user.role+'|'+user.name+'|'+sharedMode:''}
function checkAiReady(code=aiCode){
 if(!user||isCEO()||aiProbe)return aiProbe;
 const actor=user,signature=assistantSignature();aiStatus='checking';renderChat();
 const promise=(async()=>{
  try{
   const r=await fetch('/api/assistente',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'status',role:actor.role,code}),signal:AbortSignal.timeout(10000)});
   const j=await r.json();
   if(user!==actor||assistantSignature()!==signature)return false;
   if(!r.ok||typeof j.available!=='boolean')throw Error('Servidor de IA não atualizado.');
   aiStatus=j.available?'ready':Object.hasOwn(AI_STATUS_LABELS,j.code)?j.code:'error';
   aiEnabled=j.available&&!aiOptOut;
   if(j.available)aiCode=code;
   return aiEnabled;
  }catch{
   if(user===actor&&assistantSignature()===signature)aiStatus='error';
   return false;
  }finally{
   if(user===actor&&assistantSignature()===signature){aiProbe=null;if(!$('#chat').hidden)renderChat()}
  }
 })();
 aiProbe=promise;return promise;
}
function openChat(task){
 if(!user||isCEO())return;
 if(!aiBusy&&typeof task==='string'&&chatTaskAllowed(task))chatTask=task;
 pausePresentation();stopNarration();
 if(sharedMode&&aiCode==='')aiCode=sharedCode;
 $('#chat').hidden=false;$('#chat-launch').hidden=true;updateChatViewport();renderChat();$('#chat-form input').focus();
 if(sharedMode&&aiStatus==='idle'&&!aiOptOut)void checkAiReady(aiCode);
 if(!chatHistory.length)speakNavigation('SST Assistente. Escreva livremente sua dúvida sobre segurança do trabalho.')
}
$('#chat-launch').onclick=openChat;$('#close-chat').onclick=()=>{stopNarration('chat');$('#chat').hidden=true;$('#chat-launch').hidden=isCEO()||!user};
$('#chat-clear').onclick=()=>{if(aiBusy)return;stopNarration('chat');chatHistory=[];saveChat();renderChat()};
function openAiCode(){
 showDialog('Ativar IA online',notice('Peça ao administrador o código de acesso da IA. Se você é profissional de SST ou RH, entre no modo Compartilhado — online com seu PIN para usar a IA configurada no servidor. Nunca digite a chave da API OpenAI aqui.')+'<form id="ai-settings" class="list"><label>Código de acesso da demonstração<input name="code" required type="password" autocomplete="off" maxlength="160"></label><button class="primary">Verificar conexão</button></form>');
 $('#ai-settings').onsubmit=async e=>{e.preventDefault();aiCode=new FormData(e.target).get('code');aiOptOut=false;dialog.close();await checkAiReady(aiCode);if(aiStatus==='ready')notify('IA configurada. Envie sua pergunta.');};
}
$('#chat-toggle-ai').onclick=async()=>{
 if(aiBusy||aiProbe)return;
 if(aiEnabled&&['ready','connected'].includes(aiStatus)){aiEnabled=false;aiOptOut=true;aiStatus='local';aiCode='';renderChat();return}
 aiOptOut=false;
 if(sharedMode&&user.role!=='Colaborador'){aiCode=sharedCode;await checkAiReady(aiCode);return}
 if(sharedMode&&user.role==='Colaborador'&&aiStatus!=='access_required'){await checkAiReady('');if(aiStatus!=='access_required')return;}
 openAiCode()
};
function conversationContext(history){let remaining=36000;const out=[];for(const m of history.filter(m=>m.task!=='trends').slice(-16).reverse()){if(remaining<=0)break;const text=String(m.text).slice(0,Math.min(5200,remaining));out.unshift({...m,text});remaining-=text.length}return out}
async function sendChat(q,task=chatTask){
 if(!user||isCEO()||!chatTaskAllowed(task))return;
 q=String(q).trim();if(!q||aiBusy||q.length>3000)return;
 if(aiProbe){const actor=user;await aiProbe;if(user!==actor||aiBusy)return}
 // Explicit DDS requests work from the conversation and any educational shortcut.
 if(task!=='trends'&&isDDSRequest(q))task='dds';
 if(task==='free'&&(isSST()||isRH())&&/\b(analise|analisar|mostre|compare|resuma|ver)\b.*\b(indicadores|meu painel|nossos registros|tendencias)\b/.test(normalizeText(q)))task='trends';
 stopNarration();chatTask=task;
 const history=conversationContext(chatHistory);
 chatHistory.push({role:'user',text:q,task});saveChat();
 let response,mode='local';
 const fallback=()=>answerAssistantLocal(task,q,history);
 if(aiEnabled&&(task!=='trends'||sharedMode)){
  aiBusy=true;renderChat();
  try{
   const context=task==='trends'?[]:history.map(({role,text,task})=>({role,text:String(text).slice(0,5200),task}));
   const res=await fetch('/api/assistente',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:task==='trends'?'Analisar indicadores agregados':q,task,code:task==='trends'||(sharedMode&&user.role!=='Colaborador')?sharedCode:aiCode,role:user.role,context}),signal:AbortSignal.timeout(59000)});
   let json;try{json=await res.json()}catch{throw new Error('Servidor de IA indisponível. Confira a publicação na Vercel.')}
   if(!res.ok)throw Object.assign(new Error(json.error|| (res.status===401?'Código de acesso inválido.':res.status===429?'Limite temporário de consultas atingido.':'IA não disponível ou não configurada.')),{code:json.code||'error'});
   if(!json.answer)throw new Error('Resposta indisponível.');
   aiStatus='connected';
   if(json.verified===false&&json.mode!=='ai'){response={...fallback(),statusNotice:json.answer};mode='local'}
   else{response={text:json.answer,sources:json.sources||[],...(json.statusNotice?{statusNotice:json.statusNotice}:{})};mode=json.mode==='aggregate'?'local':'ai'}
  }catch(err){aiStatus=Object.hasOwn(AI_STATUS_LABELS,err.code)?err.code:'error';response={...fallback(),statusNotice:err.message||'Falha na consulta.'}}
  finally{aiBusy=false}
 }else response=fallback();
 const message={role:'assistant',mode,task,...response};
 chatHistory.push(message);chatTask='free';saveChat();renderChat();if(!$('#chat').hidden)readChatResponse(message);
}
$('#chat-form').onsubmit=e=>{e.preventDefault();const input=$('#chat-form input'),q=input.value;if(aiBusy||!q.trim())return;input.value='';sendChat(q)};$('#chat-suggestions').onclick=e=>{if(e.target.dataset.q)sendChat(e.target.dataset.q)};

