// Retornos privados por dispositivo (protótipo). Não usa apelido como credencial.
const FOLLOW_NAMES={risks:'Comunicação de risco',incidents:'Acidente / incidente',wellbeing:'Bem-estar',psych:'Percepção psicossocial',surveys:'Questionário psicossocial',confidential:'Canal confidencial'};
let followItems=[],followBusy=false,followTimer=null,followIdentity=null,followRevision='',followError='',followGeneration=0,followWriteBusy=false,followLoaded=false;
const isCollaborator=()=>user?.role==='Colaborador';
const canFollowManager=g=>Object.hasOwn(FOLLOW_NAMES,g)&&(isSST()||isRH()&&['wellbeing','psych','surveys','confidential'].includes(g));
function getFollowIdentity(){
 if(!isCollaborator())return null;
 const key='sstFollowup_v1_'+encodeURIComponent(String(user.name||'Visitante').trim().toLocaleLowerCase('pt-BR'));
 if(followIdentity?.key===key)return followIdentity;
 const saved=load(key,{}),token=/^[a-f0-9]{64}$/.test(saved?.token||'')?saved.token:makeUndoToken();
 followIdentity={key,token,read:Array.isArray(saved?.read)?saved.read:[],push:typeof saved?.push==='string'?saved.push:''};
 saveFollowIdentity();
 return followIdentity;
}
function saveFollowIdentity(){if(!followIdentity)return;try{localStorage.setItem(followIdentity.key,JSON.stringify({token:followIdentity.token,read:followIdentity.read,push:followIdentity.push}))}catch{}}
function stopFollowups(){followGeneration++;if(followTimer)clearInterval(followTimer);followTimer=null;followItems=[];followIdentity=null;followBusy=false;followRevision='';followError='';followLoaded=false;followWriteBusy=false}
function startFollowups(){
 if(!isCollaborator())return;getFollowIdentity();
 if(sharedMode){refreshFollowups();followTimer=setInterval(()=>{if(!document.hidden)refreshFollowups()},45000);
  try{if(new URLSearchParams(location.search).get('retornos')==='1')go('followups')}catch{}
 }
}
function followEvents(x){return [...(x.seenAt?['seen:'+x.group+':'+x.id+':'+x.seenAt]:[]),...(x.replies||[]).map(r=>'reply:'+x.group+':'+x.id+':'+r.id)]}
function unreadFollowups(){if(!isCollaborator())return 0;const read=new Set(getFollowIdentity().read);return followItems.reduce((n,x)=>n+followEvents(x).filter(id=>!read.has(id)).length,0)}
function updateFollowBadge(){const badge=$('#notification-count');if(badge&&isCollaborator()){const n=unreadFollowups();badge.textContent=n>99?'99+':String(n)}}
async function refreshFollowups(){
 if(!sharedMode||!isCollaborator()||followBusy)return;
 const generation=followGeneration;followBusy=true;
 try{
  const j=await sharedCall('follow-read',{knownFollowRevision:followRevision});
  if(generation!==followGeneration)return;
  const previous=unreadFollowups();if(Array.isArray(j.items))followItems=j.items;
  followRevision=j.revision||'';followError='';const current=unreadFollowups();
  if(followLoaded&&current>previous)notify('Você recebeu um retorno sobre um relato. Consulte o sino.');
  followLoaded=true;updateFollowBadge();if(['followups','risks','incidents','wellbeing','psych','confidential'].includes(page)&&!dialog.open)render();
 }catch(e){if(generation===followGeneration){followError=e.message||'Não foi possível atualizar seus relatos.';if(page==='followups'&&!dialog.open)render()}}
 finally{if(generation===followGeneration)followBusy=false}
}
function followStatus(x){return x?.replies?.length?'Respondido':x?.seenAt?'Visualizado':'Recebido'}
function followPill(x){const status=followStatus(x);return '<span class="follow-pill '+(status==='Respondido'?'replied':status==='Visualizado'?'seen':'waiting')+'">'+(status==='Recebido'?'◷ ':status==='Visualizado'?'✓ ':'✓✓ ')+status+'</span>'}
function followDate(at){return new Date(at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'})}
function followTimeline(x){
 return '<div class="follow-timeline"><div><span class="follow-dot"></span><strong>Recebido</strong><small>Registro cadastrado.</small></div>'+ (x?.seenAt?'<div><span class="follow-dot confirmed"></span><strong>Visualizado por '+esc(x.seenBy==='RH'?'RH':'SST')+'</strong><small>'+esc(followDate(x.seenAt))+'</small></div>':'')+(x?.replies||[]).map(r=>'<div><span class="follow-dot confirmed"></span><strong>Resposta de '+esc(r.role==='RH'?'RH':'SST')+'</strong><small>'+esc(followDate(r.at))+'</small><p class="follow-reply-text">'+esc(r.text)+'</p></div>').join('')+'</div>';
}
function managerFollow(g,id){return (data.followups||[]).find(x=>x.group===g&&x.id===id)}
function followButton(g,id){if(!canFollowManager(g))return '';return button('Dar retorno','follow-manage',idattrs(g,id),'primary')}
function followCard(g,x,actions){
 return '<article class="follow-record-card"><div class="follow-record-meta"><span>'+esc(x.type||x.category||FOLLOW_NAMES[g])+'</span>'+followPill(managerFollow(g,x.id))+'</div><p class="follow-card-desc">'+esc(x.description||'Registro')+'</p><div class="follow-record-meta"><span>'+esc(x.sector||'')+'</span><span>'+esc(dateDisplay(x.occurred||x.date))+'</span></div><div class="follow-record-actions">'+actions+'</div></article>';
}
function openManagerFollow(g,id){
 if(!canFollowManager(g)||!findRecord(g,id))return;
 if(!sharedMode){showDialog('Dar retorno',notice('Entre em Compartilhado · online para enviar vistos e respostas ao colaborador.',true));return}
 const x=findRecord(g,id),m=managerFollow(g,id);
 const linked=m?.linked;
 showDialog('Acompanhamento do relato', '<div class="follow-dialog-header">'+followPill(m)+'<small>'+esc(FOLLOW_NAMES[g])+' · '+esc(dateDisplay(x.date))+'</small></div>'+ (['risks','incidents','confidential'].includes(g)?'<p class="follow-card-desc">'+esc(x.description||'')+'</p>':'<p class="muted">Registro fictício · '+esc(String(id).slice(-8))+'</p>')+followTimeline(m)+notice(linked?'O retorno ficará disponível somente para o dispositivo/perfil que enviou este registro.':'Registro antigo ou sem vínculo de acompanhamento: o retorno ficará registrado para a gestão, mas não será enviado ao autor.',!linked)+(!m?.seenAt?'<button type="button" class="secondary full" id="follow-seen">✓ Marcar como visualizado</button>':'')+'<form id="follow-reply-form" class="list"><label>Resposta da equipe<textarea required maxlength="1000" name="reply" rows="4" placeholder="Informe o encaminhamento ou a orientação..."></textarea></label><p class="muted">Não inclua dados pessoais, nomes ou informações médicas.</p><p id="follow-manage-error" class="form-error" role="alert"></p><div class="dialog-actions"><button type="button" class="secondary" data-cmd="close">Fechar</button><button class="primary" type="submit">Enviar resposta</button></div></form>');
 const eventId=uid();const seen=$('#follow-seen');if(seen&&!m?.seenAt)seen.onclick=()=>writeFollow(g,id,'follow-seen');
 $('#follow-reply-form').onsubmit=async e=>{e.preventDefault();const text=String(new FormData(e.target).get('reply')||'').trim();if(text)await writeFollow(g,id,'follow-reply',{text,eventId})};
}
async function writeFollow(g,id,operation,extra={}){
 if(!canFollowManager(g)||!sharedMode)return;if(followWriteBusy||sharedBusy){notify('Aguarde a sincronização e tente novamente.');return}
 followWriteBusy=true;sharedBusy=true;const error=$('#follow-manage-error');
 try{
  const j=await sharedCall(operation,{group:g,recordId:id,...extra});data=normalizeData(j.data);
  render();openManagerFollow(g,id);
  notify(j.push?.accepted>0?'Retorno salvo. Notificação encaminhada.':managerFollow(g,id)?.linked?'Retorno salvo na caixa do colaborador.':'Retorno salvo. Sem vínculo com o aparelho do autor.');
 }catch(e){if(error)error.textContent=e.message||'Não foi possível registrar o retorno.'}
 finally{followWriteBusy=false;sharedBusy=false}
}
function ownCards(group=null){
 const xs=followItems.filter(x=>!group||x.group===group),read=new Set(getFollowIdentity()?.read||[]);
 if(!sharedMode)return notice('Acompanhamento e notificações estão disponíveis no modo compartilhado.');
 if(!xs.length)return '<div class="panel empty">'+(followError?esc(followError):followLoaded?'Nenhum relato vinculado a este aparelho e apelido ainda.':'Carregando seus relatos…')+'</div>';
 return '<div class="follow-own-list">'+xs.map(x=>'<article class="panel follow-own-card"><div class="follow-record-meta"><strong>'+esc(FOLLOW_NAMES[x.group])+'</strong>'+followPill(x)+'</div><p class="follow-card-desc">'+esc(x.label)+'</p><small class="muted">'+esc(dateDisplay(x.date))+(x.sector?' · '+esc(x.sector):'')+(x.status?' · '+esc(x.status):'')+'</small>'+ (followEvents(x).some(id=>!read.has(id))?'<span class="follow-new">Novo retorno</span>':'')+followTimeline(x)+'</article>').join('')+'</div>';
}
function followPage(){
 const n=unreadFollowups();
 return heading('Meus relatos e retornos','Acompanhe as comunicações enviadas por você neste navegador.',button('↻ Atualizar','follow-refresh','','secondary'))+
 '<section class="panel follow-notification-settings"><div><h2>Notificações no aparelho</h2><p>'+(!sharedMode?'Disponíveis apenas no modo compartilhado.':'Receba um aviso quando SST ou RH visualizar ou responder a um relato, até com o aplicativo fechado, se o aparelho permitir.')+'</p><small id="follow-push-status" class="muted">'+(getFollowIdentity()?.push?'Notificações solicitadas neste aparelho.':'Ativação opcional.')+'</small></div><div class="follow-record-actions">'+button('Ativar notificações','follow-push-enable','', 'primary')+button('Desativar','follow-push-disable','','secondary')+'</div></section>'+
 '<div class="follow-inbox-head"><h2>Seus registros'+(n?' · '+n+' novidades':'')+'</h2>'+button('Marcar retornos como lidos','follow-ack','','secondary')+'</div>'+ownCards()+notice('Somente novos envios desta versão podem ser vinculados. Use o mesmo navegador e apelido. Não use dados reais; este é um protótipo, não uma conta individual autenticada.');
}
function ackFollowups(){const identity=getFollowIdentity();if(!identity)return;identity.read=[...new Set([...identity.read,...followItems.flatMap(followEvents)])].slice(-10000);saveFollowIdentity();updateFollowBadge();render()}
function pushStatus(text){const e=$('#follow-push-status');if(page==='followups'&&e)e.textContent=text;else notify(text)}
function pushSupported(){return !!(globalThis.isSecureContext&&globalThis.navigator?.serviceWorker&&globalThis.PushManager&&globalThis.Notification)}
function pushKeyBytes(s){const raw=atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'='));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
let pushBusy=false;
async function enableFollowPush(){
 if(!sharedMode||!isCollaborator()){pushStatus('Entre no modo Compartilhado · online.');return}
 if(!pushSupported()){pushStatus('Navegador incompatível. No iPhone, instale na tela inicial pelo Safari; no Android, use Chrome.');return}
 if(pushBusy)return;
 pushBusy=true;const generation=followGeneration,identity=getFollowIdentity();
 try{
  const perm=await Notification.requestPermission();
  if(perm!=='granted'){pushStatus('Permissão não concedida. Confira as configurações de notificações do aparelho.');return}
  const k=await sharedCall('push-key');
  const reg=await Promise.race([navigator.serviceWorker.ready,new Promise((_,rej)=>setTimeout(()=>rej(Error('Atualize a página e tente novamente.')),10000))]);
  if(generation!==followGeneration)return;
  let sub=await reg.pushManager.getSubscription();
  if(sub&&sub.options?.applicationServerKey){const existing=new Uint8Array(sub.options.applicationServerKey),wanted=pushKeyBytes(k.publicKey);if(existing.length!==wanted.length||existing.some((n,i)=>n!==wanted[i])){await sub.unsubscribe();sub=null}}
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:pushKeyBytes(k.publicKey)});
  if(generation!==followGeneration)return;
  await sharedCall('push-subscribe',{subscription:sub.toJSON()});
  if(generation!==followGeneration)return;
  identity.push=sub.endpoint;saveFollowIdentity();pushStatus('Notificações ativadas neste aparelho.');
 }catch(e){pushStatus(e.message||'Não foi possível ativar notificações.')}
 finally{pushBusy=false}
}
async function disableFollowPush(){
 if(!sharedMode||!isCollaborator()||pushBusy)return;
 pushBusy=true;const identity=getFollowIdentity();
 try{
  const reg=await navigator.serviceWorker?.getRegistration();const sub=await reg?.pushManager?.getSubscription();
  const endpoint=sub?.endpoint||identity.push;
  if(endpoint)await sharedCall('push-unsubscribe',{endpoint});
  if(sub)await sub.unsubscribe();
  identity.push='';saveFollowIdentity();pushStatus('Notificações desativadas. Os retornos continuam no aplicativo.');
 }catch(e){pushStatus(e.message||'Não foi possível desativar.')}
 finally{pushBusy=false}
}
function initFollowups(){
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&isCollaborator())refreshFollowups()});
 globalThis.navigator?.serviceWorker?.addEventListener?.('message',e=>{if(e.data?.type==='followup'&&isCollaborator()){go('followups');refreshFollowups()}});
 window.addEventListener?.('online',()=>refreshFollowups());
}

let followManageFilter='Todos';
function managerRecords(){return Object.keys(FOLLOW_NAMES).filter(canFollowManager).flatMap(g=>(data[g]||[]).map(x=>({g,x,m:managerFollow(g,x.id)}))).reverse()}
function pendingFollowCount(){return managerRecords().filter(({m})=>!m?.seenAt).length}
function followManagePage(){
 const all=managerRecords(),pending=pendingFollowCount(),selected=all.filter(({m})=>followManageFilter==='Todos'||followStatus(m)===followManageFilter);
 const filters='<label class="follow-filter">Filtrar por acompanhamento<select id="follow-manager-filter">'+['Todos','Recebido','Visualizado','Respondido'].map(s=>'<option '+(s===followManageFilter?'selected':'')+'>'+s+'</option>').join('')+'</select></label>';
 return heading('Central de retornos','Confirme a leitura e responda aos relatos dos colaboradores.',button('↻ Atualizar','follow-manager-refresh','','secondary'))+
 notice(sharedMode?'O visto e a resposta são enviados apenas ao autor vinculado ao registro. Acompanhamento não modifica o status operacional.':'Entre no modo compartilhado para dar retorno.',!sharedMode)+(isSST()&&alerts().length?panel('Riscos de prioridade alta',alertList()):'')+
 '<div class="stats">'+stat('Aguardando leitura',pending,'Registros recebidos','◷')+stat('Visualizados',all.filter(({m})=>m?.seenAt&&!m.replies?.length).length,'Sem resposta','✓')+stat('Respondidos',all.filter(({m})=>m?.replies?.length).length,'Com resposta','✓✓')+'</div>'+filters+
 '<div class="follow-own-list">'+(selected.length?selected.map(({g,x,m})=>'<article class="panel follow-own-card"><div class="follow-record-meta"><strong>'+esc(FOLLOW_NAMES[g])+'</strong>'+followPill(m)+'</div><p class="follow-card-desc">'+esc(['risks','incidents','confidential'].includes(g)?x.description: 'Registro fictício · '+String(x.id).slice(-8))+'</p><small class="muted">'+esc(dateDisplay(x.date))+(x.sector&&['risks','incidents'].includes(g)?' · '+esc(x.sector):'')+'</small><div class="follow-record-actions">'+followButton(g,x.id)+(g==='risks'||g==='incidents'?button('Detalhes','detail',idattrs(g,x.id),'secondary'):'')+'</div></article>').join(''):'<section class="panel empty">Nenhum relato nesta situação.</section>')+'</div>';
}
