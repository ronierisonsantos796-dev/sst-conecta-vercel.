// Central de mensagens: leitura persistida por perfil/apelido neste navegador.
// Não lê nem envia conteúdo de outras conversas. Sem push para chat com app fechado.
let messageInbox={general:[],direct:[]},messageInboxReady=false,messageRead=null,messageCenterOpen=false;
const messageKey=(kind,thread,id)=>kind+'|'+thread+'|'+id;
function resetMessageInbox(){messageInbox={general:[],direct:[]};messageInboxReady=false;messageRead=null;messageCenterOpen=false}
function readMessageKeys(){
 if(messageRead)return messageRead;
 if(!user)return new Set();
 const key=getSocialIdentity().key+'_messages_read';
 const saved=load(key,[]);
 messageRead=new Set(Array.isArray(saved)?saved.filter(x=>typeof x==='string'):[]);
 return messageRead;
}
function markMessageRead(kind,thread,entries){
 if(!user||!sharedMode||!Array.isArray(entries))return;
 const read=readMessageKeys();let changed=false;
 for(const m of entries){if(typeof m.id!=='string')continue;const k=messageKey(kind,thread,m.id);if(!read.has(k)){read.add(k);changed=true}}
 if(!changed)return;
 const arr=[...read].slice(-12000);messageRead=new Set(arr);
 try{localStorage.setItem(getSocialIdentity().key+'_messages_read',JSON.stringify(arr))}catch{}
 updateNotificationBell();
}
// An explicit unread action removes just the latest incoming message's
// read flag and adds its metadata to the local inbox until the next poll.
function markDirectUnread(t,m){
 const read=readMessageKeys();read.delete(messageKey('direct',t.id,m.id));
 try{localStorage.setItem(getSocialIdentity().key+'_messages_read',JSON.stringify([...read].slice(-12000)))}catch{}
 let group=messageInbox.direct.find(x=>x.id===t.id);
 if(!group){group={id:t.id,name:isSST()?t.name:'Equipe de SST',role:isSST()?t.role:'Profissional de SST',entries:[]};messageInbox.direct.push(group)}
 if(!group.entries.some(x=>x.id===m.id))group.entries.push({id:m.id,at:m.at});
 updateNotificationBell();if(page==='direct'&&dmMounted)updateDirect();
}
function messageUnreadGroups(){
 if(!user||!sharedMode)return [];
 const read=readMessageKeys(),groups=[];
 function add(kind,id,name,role,entries){
  const unseen=(entries||[]).filter(x=>!read.has(messageKey(kind,id,x.id)));
  if(unseen.length)groups.push({kind,id,name,role,count:unseen.length,at:Math.max(...unseen.map(x=>x.at||0))});
 }
 if(socialAllowed())add('general','','Chat dos colaboradores','Canal geral',messageInbox.general);
 for(const t of messageInbox.direct)add('direct',t.id,t.name,t.role,t.entries);
 return groups.sort((a,b)=>b.at-a.at);
}
function threadUnreadMarkup(id){
 const n=messageUnreadGroups().find(t=>t.kind==='direct'&&t.id===id)?.count||0;
 return n?'<small class="dm-unread">'+n+' nova'+(n===1?'':'s')+'</small>':'';
}
function messageUnreadCount(){return messageUnreadGroups().reduce((n,g)=>n+g.count,0)}
function reportPendingCount(){return !user?0:isSST()||isRH()?pendingFollowCount():isCollaborator()?unreadFollowups():0}
function priorityNotificationItems(){return user&&isSST()?alerts().filter(a=>managerFollow(a.group,a.id)?.seenAt):[]}
function reportNotificationCount(){return reportPendingCount()+priorityNotificationItems().length}
function updateNotificationBell(){
 if(!user)return;
 const n=messageUnreadCount()+reportNotificationCount(),bell=$('#notifications'),badge=$('#notification-count');
 if(badge)badge.textContent=n>99?'99+':String(n);
 if(bell){bell.hidden=false;bell.classList?.toggle('has-unread',n>0);bell.setAttribute?.('aria-label','Notificações'+(n?' · '+n+' pendentes':''))}
 if(messageCenterOpen&&dialog.open&&$('#message-center-list'))renderMessageCenter();
}
function applyMessageInbox(inbox){
 const previous=new Set(messageUnreadGroups().flatMap(g=>(g.kind==='general'?messageInbox.general:messageInbox.direct.find(t=>t.id===g.id)?.entries||[]).map(x=>messageKey(g.kind,g.id,x.id))));
 messageInbox={general:Array.isArray(inbox.general)?inbox.general:[],direct:Array.isArray(inbox.direct)?inbox.direct:[]};
 // Só marcar o conteúdo que de fato está carregado na tela visível.
 if(!document.hidden&&page==='social'&&socialMounted)markMessageRead('general','',socialMessages.filter(m=>!m.mine));
 if(!document.hidden&&page==='direct'&&dmMounted&&dmThread&&(!dmThread.archived||isSST()||dmShowArchivedContact))markMessageRead('direct',dmThread.id,dmThread.messages.filter(m=>isSST()?m.role!=='Profissional de SST':m.role==='Profissional de SST'));
 const read=readMessageKeys();
 const fresh=messageUnreadGroups().some(g=>(g.kind==='general'?messageInbox.general:messageInbox.direct.find(t=>t.id===g.id)?.entries||[]).some(m=>!read.has(messageKey(g.kind,g.id,m.id))&&!previous.has(messageKey(g.kind,g.id,m.id))));
 if(messageInboxReady&&fresh)notify('Você recebeu uma nova mensagem. Toque no sino para abrir.');
 messageInboxReady=true;updateNotificationBell();
 if(page==='direct'&&dmMounted)updateDirect();
}
function renderMessageCenter(){
 const list=$('#message-center-list');if(!list)return;
 const groups=messageUnreadGroups(),reports=reportPendingCount(),priority=priorityNotificationItems();
 const total=groups.reduce((n,g)=>n+g.count,0);
 const section=(title,count,body)=>'<section class="notification-category"><h3>'+title+' <span>'+count+'</span></h3>'+body+'</section>';
 const messages=groups.map((g,i)=>'<button class="notification-row" type="button" data-inbox-index="'+i+'"><span class="notification-symbol">'+navIcon('direct')+'</span><span><strong>'+esc(g.name)+'</strong><small>'+esc(g.role)+' · '+g.count+' mensagem'+(g.count===1?' nova':'s novas')+'</small></span><span class="notification-pill">'+g.count+'</span></button>').join('');
 list.innerHTML=section('Mensagens',total,messages||'<p class="muted inbox-empty">'+(sharedMode?(messageInboxReady?'Nenhuma mensagem nova.':'Sincronizando mensagens…'):'Entre no modo compartilhado para receber mensagens.')+'</p>')+
 ((isSST()||isRH()||isCollaborator())?section('Ocorrências e retornos',reports,'<button type="button" class="notification-row" data-inbox-reports><span class="notification-symbol">'+navIcon('followmanage')+'</span><span><strong>'+(isCollaborator()?'Meus relatos e retornos':'Central de retornos')+'</strong><small>'+reports+' pendência'+(reports===1?'':'s')+'</small></span><span class="notification-pill">'+reports+'</span></button>'):'')+
 (isSST()?section('Alertas prioritários',priority.length,priority.length?priority.map((a,i)=>'<button type="button" class="notification-row notification-priority" data-inbox-alert="'+i+'"><span class="notification-symbol">'+navIcon('risks')+'</span><span><strong>'+esc(a.title)+'</strong><small>'+esc(a.text)+'</small></span></button>').join(''):'<p class="muted inbox-empty">Nenhum alerta adicional de alta prioridade.</p>'):'');
 list.onclick=e=>{
  const b=e.target.closest?.('[data-inbox-index],[data-inbox-reports],[data-inbox-alert]');if(!b)return;
  if(b.dataset.inboxAlert!==undefined&&isSST()){const item=priority[Number(b.dataset.inboxAlert)];if(item){messageCenterOpen=false;dialog.close();go('risks')}return}
  const group=groups[Number(b.dataset.inboxIndex)];
  if(b.dataset.inboxReports!==undefined){messageCenterOpen=false;dialog.close();go(isCollaborator()?'followups':'followmanage');return}
  if(!group)return;
  if(group.kind==='direct'&&dmSending){notify('Aguarde o envio atual antes de abrir outra conversa.');return}
  if(group.kind==='direct'&&isSST()&&page==='direct'&&dmSelected!==group.id&&$('#dm-input')?.value.trim()){notify('Conclua ou limpe seu rascunho antes de trocar de conversa.');return}
  messageCenterOpen=false;dialog.close();
  if(group.kind==='general'){go('social');return}
  if(isSST()&&dmSelected!==group.id){dmArchiveFilter=false;dmSearch='';dmSelected=group.id;dmRevision='';dmThread=null;dmSignature='';dmPending=null;dmMutation++}
  go('direct');refreshDirect();
 };
}
function openNotificationCenter(){
 messageCenterOpen=true;
 showDialog('Notificações','<p class="muted">Mensagens, ocorrências e alertas. Toque para abrir o atendimento.</p><div id="message-center-list" class="notification-list"></div><div class="dialog-actions"><button type="button" class="secondary" id="message-center-refresh">Atualizar</button><button type="button" class="primary" data-cmd="close">Fechar</button></div><p class="muted inbox-note">Mensagens são verificadas automaticamente enquanto o aplicativo está aberto e conectado.</p>');
 renderMessageCenter();$('#message-center-refresh').onclick=()=>refreshSocial(true);
 if(sharedMode)refreshSocial(true);
}
function initMessageInbox(){
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&user&&sharedMode){refreshSocial(true);if(page==='direct')refreshDirect()}});
}
