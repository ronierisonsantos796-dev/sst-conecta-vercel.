// Canal direto entre cada perfil e a equipe SST, independente do canal geral.
let dmTimer=null,dmMounted=false,dmEpoch=0,dmBusy=false,dmSending=false,dmSelected='',dmRevision='',dmThreads=[],dmThread=null,dmError='',dmSignature='',dmListSignature='',dmPending=null,dmMutation=0,dmSearch='',dmArchiveFilter=false,dmShowArchivedContact=false;
function stopDirectChat(){dmEpoch++;if(dmTimer)clearInterval(dmTimer);dmTimer=null;dmMounted=false;dmBusy=false;dmSending=false;dmSelected='';dmRevision='';dmThreads=[];dmThread=null;dmError='';dmSignature='';dmListSignature='';dmPending=null;dmMutation=0;dmSearch='';dmArchiveFilter=false;dmShowArchivedContact=false}
function leaveDirectPage(){dmMounted=false;if(dmTimer)clearInterval(dmTimer);dmTimer=null}
function enterDirectPage(){if(page!=='direct'||!sharedMode)return;refreshDirect();if(!dmTimer)dmTimer=setInterval(()=>{if(!document.hidden)refreshDirect()},8000)}
const dmContext=()=>isSST()?{threadId:dmSelected}:{}; 
function directPage(){
 const disabled=sharedMode?'':' disabled',sst=isSST();
 return heading(sst?'Conversas com SST':'Conversar com SST',sst?'Atenda mensagens de colaboradores, RH e CEO.':'Canal direto com a equipe de Segurança do Trabalho.')+
 (vcAllowed()?'<div class="vc-direct-link"><button class="primary" type="button" data-go="calls">☎ '+(sst?'Central de ligações':'Ligar para SST')+'</button></div>':'')+
 sharedChatNotice()+
 '<section class="panel dm-layout'+(sst?' dm-manager':'')+'">'+(sst?'<aside class="dm-sidebar"><div class="dm-sidebar-head"><h2>Conversas</h2><small id="dm-total">0</small></div><div class="dm-filterbar"><input id="dm-search" type="search" aria-label="Pesquisar contatos" placeholder="Pesquisar conversas" maxlength="80"><div class="dm-tabs" role="group" aria-label="Filtrar conversas"><button type="button" id="dm-active" aria-pressed="true">Ativas</button><button type="button" id="dm-archived" aria-pressed="false">Arquivadas</button></div></div><div id="dm-threads" class="dm-threads"></div></aside>':'')+
 '<div class="dm-room"><div class="social-room-head"><div id="dm-photo" class="dm-contact-photo social-avatar">'+(sst?'✉':'S')+'</div><div><h2 id="dm-title">'+(sst?'Selecione uma conversa':'Equipe de SST')+'</h2><small id="dm-subtitle">'+(sst?'Mensagens diretas':'Conversa privada da demonstração')+'</small></div><div class="dm-head-actions"><button id="dm-refresh" type="button" class="secondary"'+disabled+'>↻ Atualizar</button><button id="dm-options" type="button" class="secondary dm-options" aria-label="Opções da conversa" title="Opções da conversa" disabled>⋮</button></div></div><div id="dm-status" class="social-room-meta" role="status">'+(sharedMode?'Conectando…':'Modo local')+'</div>'+
 '<div class="social-thread" id="dm-thread" role="region" tabindex="0" aria-label="Conversa com SST"><div id="dm-list" role="log" aria-live="polite"></div></div>'+
 '<form id="dm-form" class="social-form"><label for="dm-input" class="social-compose-label">Sua mensagem</label><div class="social-compose"><textarea id="dm-input" maxlength="500" rows="2" placeholder="Digite uma mensagem..." required></textarea><button id="dm-send" class="primary" type="submit"'+disabled+'>Enviar</button></div><div class="social-form-foot"><small>Use apenas informações fictícias.</small><small id="dm-length">0/500</small></div><p id="dm-error" class="form-error" role="alert"></p></form></div></section>';
}
function dmMessageMarkup(m){return '<article class="social-message'+(m.mine?' mine':'')+'">'+socialAvatarMarkup(m.avatar,m.name)+'<div class="social-message-body"><div class="social-message-meta"><strong>'+esc(m.mine?'Você':m.name)+'</strong><small>'+esc(m.role)+'</small><time>'+esc(socialTime(m.at))+'</time></div><div class="social-bubble">'+esc(m.text)+'</div>'+(m.mine?'<button type="button" class="social-remove" data-dm-delete="'+esc(m.id)+'">Apagar</button>':'')+'</div></article>'}
function updateDirect(scroll=false){
 if(!dmMounted||page!=='direct')return;
 if(dmThread&&!document.hidden&&(!dmThread.archived||isSST()||dmShowArchivedContact))markMessageRead('direct',dmThread.id,dmThread.messages.filter(dmIncoming));
 const status=$('#dm-status');if(status)status.textContent=!sharedMode?'Modo local · chat indisponível':dmError||'Atualização automática · a cada 8 segundos';
 if(isSST()){
  const list=$('#dm-threads'),filtered=dmThreads.filter(t=>!!t.archived===dmArchiveFilter&&dmNormalize(t.name+' '+t.role).includes(dmNormalize(dmSearch))),sig=JSON.stringify(filtered)+dmSelected+dmArchiveFilter+JSON.stringify(messageUnreadGroups().map(x=>[x.id,x.count]));
  for(const [id,active] of [['#dm-active',!dmArchiveFilter],['#dm-archived',dmArchiveFilter]]){$(id).classList.toggle('selected',active);$(id).setAttribute('aria-pressed',String(active))}
  if(list&&sig!==dmListSignature){list.innerHTML=filtered.length?filtered.map(t=>'<button type="button" data-dm-thread="'+esc(t.id)+'" class="dm-thread-choice'+(t.id===dmSelected?' selected':'')+'">'+socialAvatarMarkup(t.avatar,t.name)+'<span><strong>'+esc(t.name)+'</strong><small>'+esc(t.role)+'</small>'+threadUnreadMarkup(t.id)+'<small class="'+(t.lastRole&&t.lastRole!=='Profissional de SST'?'dm-await':'')+'">'+(t.lastRole&&t.lastRole!=='Profissional de SST'?'Aguardando SST':t.archived?'Arquivada':'Conversa atualizada')+'</small></span></button>').join(''):'<p class="dm-none">'+(dmSearch?'Nenhum contato encontrado.':dmArchiveFilter?'Nenhuma conversa arquivada.':'Nenhuma conversa ativa.')+'</p>';dmListSignature=sig}
  $('#dm-total').textContent=filtered.length;
  $('#dm-title').textContent=dmThread?.name||'Selecione uma conversa';$('#dm-subtitle').textContent=dmThread?.role||'Mensagens diretas';
  $('#dm-photo').innerHTML=dmThread?socialAvatarMarkup(dmThread.avatar,dmThread.name):'✉';
 }
 const archivedClosed=!!dmThread?.archived&&!isSST()&&!dmShowArchivedContact;
 const locked=!sharedMode||(isSST()&&!dmThread)||dmSending||archivedClosed;
 $('#dm-options').disabled=!sharedMode||!dmThread||dmSending;
 $('#dm-send').disabled=locked;$('#dm-input').disabled=false;$('#dm-input').placeholder=isSST()&&!dmThread?'Selecione uma conversa para responder.':'Digite uma mensagem...';
 const list=$('#dm-list'),thread=$('#dm-thread'),messages=archivedClosed?[]:dmThread?.messages||[];
 const sig=JSON.stringify(messages)+'|'+dmSelected+'|'+sharedMode+'|'+archivedClosed;
 if(list&&thread&&(sig!==dmSignature)){
  const near=(thread.scrollHeight||0)-(thread.scrollTop||0)-(thread.clientHeight||0)<100;
  list.innerHTML=archivedClosed?'<div class="social-empty"><strong>Conversa arquivada</strong><p>O histórico continua disponível.</p><button type="button" class="secondary" data-dm-open-archived>Ver conversa arquivada</button></div>':messages.length?messages.map(dmMessageMarkup).join(''):'<div class="social-empty"><span aria-hidden="true">✉</span><strong>'+(!sharedMode?'Conecte-se no modo compartilhado':isSST()&&!dmThread?'Selecione uma conversa':'Nenhuma mensagem ainda')+'</strong><p>'+(!sharedMode?'A conversa requer internet.':isSST()&&!dmThread?'Peça que o colaborador, RH ou CEO envie a primeira mensagem. Depois selecione a conversa acima ou à esquerda.':'Envie a primeira mensagem.')+'</p></div>';
  dmSignature=sig;if(scroll||near)thread.scrollTop=thread.scrollHeight;
 }
}
function applyDirect(j){if(!j.unchanged){dmThreads=Array.isArray(j.threads)?j.threads:[];dmThread=j.thread||null;if(isSST()&&dmSelected&&!dmThread){dmSelected='';rememberActiveSession()}if(!dmThread?.archived)dmShowArchivedContact=false}dmRevision=j.revision||'';dmError=''}
const dmIncoming=m=>isSST()?m.role!=='Profissional de SST':m.role==='Profissional de SST';
const dmNormalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
function dmDeselect(){dmSelected='';dmThread=null;dmRevision='';dmSignature='';dmPending=null;dmMutation++;rememberActiveSession();updateDirect(true)}
function dmSetFilter(archive){if(dmSending)return;dmArchiveFilter=archive;dmListSignature='';updateDirect()}
function dmMarkUnread(){
 const t=dmThread,m=t?.messages.filter(dmIncoming).at(-1);if(!m||dmSending)return;
 if($('#dm-input')?.value.trim()){notify('Conclua ou limpe o rascunho antes de marcar como não lida.');return}
 // Stop observing the thread before flagging unread, otherwise the next
 // render would immediately mark it read again.
 dialog.close();
 if(isSST())dmDeselect();else go(isCEO()?'reports':'dashboard');
 markDirectUnread(t,m);
 notify('Conversa marcada como não lida.');
}
function openDmOptions(){
 if(!dmThread||!sharedMode||dmSending)return;
 const t=dmThread,rawName=isSST()?t.name:'Equipe de SST';
 const options=[['dm-clear','Limpar conversa','Ocultar mensagens anteriores somente para você.'],['dm-remove','Excluir conversa','Remover o histórico da sua visualização e o contato da lista.'],[t.archived?'dm-restore':'dm-archive',t.archived?'Desarquivar':'Arquivar conversa',t.archived?'Voltar à lista de conversas ativas.':'Guardar o atendimento sem limpar as mensagens.'],['dm-unread','Marcar como não lida','Lembrar de responder depois.']];
 showDialog('Opções de conversa','<p class="muted">'+esc(rawName)+'</p><div class="dm-option-list">'+options.map(([id,title,desc])=>'<button type="button" id="'+id+'" class="dm-option'+(id==='dm-remove'?' dm-option-danger':'')+'"'+(id==='dm-unread'&&(t.archived||!t.messages.some(dmIncoming))?' disabled':'')+'><strong>'+title+'</strong><small>'+desc+'</small></button>').join('')+'</div><div class="dialog-actions"><button type="button" class="secondary" id="dm-option-close">Fechar</button></div>');
 $('#dm-option-close').onclick=()=>dialog.close();
 for(const [id] of options){$('#'+id).onclick=()=>{if(dmThread?.id!==t.id||dmSending){dialog.close();return}if(id==='dm-unread'){dmMarkUnread();return}const action=id.slice(3);if(action==='clear'||action==='remove'){confirmDmManagement(action,t);return}dialog.close();manageDm(action==='restore'?'restore':'archive',t)}}
}
function confirmDmManagement(action,t){
 const deleting=action==='remove';
 showDialog(deleting?'Excluir conversa':'Limpar conversa','<p>'+(deleting?'Remover esta conversa da sua lista e ocultar as mensagens anteriores? Se chegar uma nova mensagem, a conversa volta automaticamente.':'Ocultar as mensagens anteriores desta conversa na sua visualização? O contato continua disponível.')+'</p><p class="muted">O outro participante mantém o histórico. Esta ação não apaga relatos nem registros de SST.</p><div class="dialog-actions"><button class="secondary" type="button" id="dm-manage-cancel">Cancelar</button><button class="danger" type="button" id="dm-manage-confirm">'+(deleting?'Excluir':'Limpar')+'</button></div>');
 $('#dm-manage-cancel').onclick=()=>dialog.close();$('#dm-manage-confirm').onclick=()=>{dialog.close();if(dmThread?.id===t.id)manageDm(action,t)};
}
async function manageDm(action,t){
 if(dmSending||dmThread?.id!==t.id||!sharedMode)return;
 const epoch=dmEpoch,selected=dmSelected;dmSending=true;dmMutation++;updateDirect();
 try{
  const j=await socialCall('dm-manage',{...dmContext(),action,through:t.sequence});
  if(epoch!==dmEpoch||selected!==dmSelected)return;
  applyDirect(j);
  if(action==='clear'||action==='remove'||action==='archive'){markMessageRead('direct',t.id,t.messages.filter(dmIncoming))}
  if(isSST()){
   if(action==='remove'||action==='archive'){dmDeselect();if(page==='direct'&&$('#dm-input')){$('#dm-input').value='';$('#dm-length').textContent='0/500'}}
   else if(action==='restore')dmArchiveFilter=false;
  }else if(action==='archive'){dmShowArchivedContact=false}
  dmListSignature='';dmSignature='';updateDirect(true);refreshSocial(true);
  notify(({clear:'Conversa limpa somente para você.',remove:'Conversa excluída da sua visualização.',archive:'Conversa arquivada.',restore:'Conversa desarquivada.'})[action]);
 }catch(e){if(epoch===dmEpoch)notify(e.message||'Não foi possível alterar a conversa.')}
 finally{if(epoch===dmEpoch){dmSending=false;updateDirect();}}
}

async function refreshDirect(){
 if(!user||!sharedMode||page!=='direct'||dmBusy||dmSending)return;
 const epoch=dmEpoch,selected=dmSelected,mutation=dmMutation;dmBusy=true;
 try{const j=await socialCall('dm-sync',{...dmContext(),knownDmRevision:dmRevision});if(epoch!==dmEpoch||selected!==dmSelected||mutation!==dmMutation)return;applyDirect(j);updateDirect()}
 catch(e){if(epoch===dmEpoch){dmError=e.message;updateDirect()}}
 finally{if(epoch===dmEpoch){dmBusy=false;if(page==='direct'&&selected!==dmSelected)refreshDirect()}}
}
function bindDirect(){
 dmMounted=true;dmSignature='';dmListSignature='';
 $('#dm-refresh').onclick=refreshDirect;$('#dm-options').onclick=openDmOptions;
 if(isSST()){$('#dm-search').value=dmSearch;$('#dm-search').oninput=()=>{dmSearch=$('#dm-search').value;updateDirect()};$('#dm-active').onclick=()=>dmSetFilter(false);$('#dm-archived').onclick=()=>dmSetFilter(true)}
 $('#dm-input').oninput=()=>{$('#dm-length').textContent=$('#dm-input').value.length+'/500'};
 $('#dm-form').onsubmit=async e=>{e.preventDefault();const input=$('#dm-input'),text=input.value.trim();if(!text||text.length>500||dmThread?.archived&&!isSST()&&!dmShowArchivedContact)return;if(!sharedMode){$('#dm-error').textContent='Entre no modo compartilhado online para enviar.';return}if(isSST()&&!dmThread){$('#dm-error').textContent='Selecione uma conversa para enviar a resposta.';return}const identity=getSocialIdentity();if(!dmPending||dmPending.text!==text||dmPending.selected!==dmSelected)dmPending={id:uid(),text,selected:dmSelected};await sendDirect('dm-send',{id:dmPending.id,text,name:socialName(user.name),avatar:identity.avatar},input)};
 if(isSST())$('#dm-threads').onclick=e=>{const b=e.target.closest?.('[data-dm-thread]');if(!b||dmSending)return;const selected=b.dataset.dmThread;if(selected===dmSelected)return;const first=!dmSelected;dmSelected=selected;rememberActiveSession();dmRevision='';dmThread=null;dmSignature='';dmPending=null;if(!first)$('#dm-input').value='';$('#dm-length').textContent=($('#dm-input').value||'').length+'/500';updateDirect(true);refreshDirect()};
 $('#dm-list').onclick=e=>{if(e.target.closest?.('[data-dm-open-archived]')){dmShowArchivedContact=true;updateDirect(true);return}const b=e.target.closest?.('[data-dm-delete]');if(!b||dmSending)return;const id=b.dataset.dmDelete;showDialog('Apagar mensagem','<p>Retirar sua mensagem desta conversa?</p><div class="dialog-actions"><button class="secondary" type="button" data-cmd="close" id="dm-cancel">Cancelar</button><button class="danger" type="button" id="dm-confirm">Apagar</button></div>');$('#dm-cancel').onclick=()=>dialog.close();$('#dm-confirm').onclick=async()=>{dialog.close();await sendDirect('dm-delete',{id})}};
 updateDirect(true);
}
async function sendDirect(operation,extra,input){
 if(dmSending||!sharedMode||!user||(isSST()&&!dmThread))return;
 const epoch=dmEpoch,selected=dmSelected;dmSending=true;dmMutation++;updateDirect();const error=$('#dm-error');error.textContent='';
 try{const j=await socialCall(operation,{...dmContext(),...extra});if(epoch!==dmEpoch||selected!==dmSelected)return;applyDirect(j);if(operation==='dm-send'){dmPending=null;if(input?.value.trim()===extra.text){input.value='';if(page==='direct')$('#dm-length').textContent='0/500'}}updateDirect(true)}
 catch(e){if(epoch===dmEpoch)error.textContent=e.message||'Não foi possível enviar.'}
 finally{if(epoch===dmEpoch){dmSending=false;updateDirect()}}
}
