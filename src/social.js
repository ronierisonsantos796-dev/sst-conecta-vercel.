// Comunicação coletiva demonstrativa. Sessões online, não identidades reais.
const SOCIAL_AVATARS=['initial','p1','p2','p3','p4','p5','p6','p7','p8','p9'];
const SOCIAL_AVATAR_DATA=__SOCIAL_AVATAR_DATA__;
const SOCIAL_AVATAR_NAMES=['Inicial do nome','Personagem 1','Personagem 2','Personagem 3','Personagem 4','Personagem 5','Personagem 6','Personagem 7','Personagem 8','Personagem 9'];
let socialIdentity=null,socialPresenceToken='',socialTimer=null,socialEpoch=0,socialBusy=false,socialSending=false,socialMounted=false,socialOnline=null,socialError='',socialMessages=[],socialMessageSignature='',socialPending=null,socialTick=0,socialMutation=0;
const socialAllowed=()=>user?.role==='Colaborador';
const socialAvatarOK=x=>SOCIAL_AVATARS.includes(x);
const socialName=s=>String(s||'Visitante').trim().slice(0,40)||'Visitante';
function socialAvatarMarkup(avatar,name,klass='social-avatar'){
 const id=socialAvatarOK(avatar)?avatar:'initial';
 return '<span class="'+klass+'" aria-hidden="true">'+(id==='initial'?esc(socialName(name).slice(0,1).toLocaleUpperCase('pt-BR')):'<img src="'+SOCIAL_AVATAR_DATA[id]+'" data-avatar-id="'+id+'" alt="" width="80" height="80">')+'</span>';
}
// Identificador estável deste navegador (compartilhado por abas) e da aba
// (conservado em F5). Não é uma conta nem um identificador de pessoas reais.
function presenceIdentity(key,storage){try{const saved=storage.getItem(key);if(/^[a-f0-9]{64}$/.test(saved||''))return saved;const fresh=makeUndoToken();storage.setItem(key,fresh);return fresh}catch{return makeUndoToken()}}
let browserPresenceToken='';
function browserPresence(){try{const saved=localStorage.getItem('sstConectaBrowserPresence_v1');if(/^[a-f0-9]{64}$/.test(saved||''))return browserPresenceToken=saved}catch{}return browserPresenceToken||(browserPresenceToken=presenceIdentity('sstConectaBrowserPresence_v1',localStorage))}
function getSocialIdentity(){
 if(!user)return null;if(socialIdentity)return socialIdentity;
 const key='sstConectaSocial_'+encodeURIComponent(user.role+'|'+user.name.trim().toLocaleLowerCase('pt-BR'));
 const saved=load(key,null),token=/^[a-f0-9]{64}$/.test(saved?.token||'')?saved.token:makeUndoToken();
 socialIdentity={key,token,avatar:socialAvatarOK(saved?.avatar)?saved.avatar:'p1'};
 try{localStorage.setItem(key,JSON.stringify({token,avatar:socialIdentity.avatar}))}catch{}
 return socialIdentity;
}
function updateSocialHeader(){
 if(!user)return;
 const el=$('#avatar');if(el){const id=getSocialIdentity();el.innerHTML=socialAvatarMarkup(id.avatar,user.name,'social-profile-photo');el.setAttribute?.('aria-label','Alterar avatar do perfil');}
 const status=$('#social-online');if(status){
  const txt=!sharedMode?'Modo local':socialOnline===null?'Online: —':socialOnline+' online';
  if(status.textContent!==txt)status.textContent=txt;
  status.classList?.toggle('connected',sharedMode&&socialOnline!==null);
  status.setAttribute?.('title',!sharedMode?'Não há comunicação entre dispositivos no modo local.':socialOnline===null?'Contagem ainda não confirmada pelo servidor.':'Navegadores ativos nos últimos 2 minutos (contagem aproximada).');
 }
}
function chooseSocialAvatar(id){
 if(!user||!socialAvatarOK(id))return;
 const identity=getSocialIdentity();identity.avatar=id;
 try{localStorage.setItem(identity.key,JSON.stringify({token:identity.token,avatar:id}))}catch{}
 updateSocialHeader();if(socialMounted&&page==='social'){const photo=$('.social-compose-avatar');if(photo)photo.outerHTML=socialAvatarMarkup(id,user.name,'social-compose-avatar');updateSocialView()}
}
function openSocialProfile(){
 if(!user)return;
 const identity=getSocialIdentity(),name=socialName(user.name);
 showDialog('Seu avatar','<div class="social-profile-preview">'+socialAvatarMarkup(identity.avatar,name,'social-profile-large')+'<div><strong>'+esc(name)+'</strong><small>'+esc(user.role)+'</small></div></div><p class="muted">Escolha uma imagem cartoon para seu perfil. Sua escolha aparece nas próximas mensagens e fica salva neste navegador.</p><div class="social-avatar-grid" id="social-avatar-grid">'+SOCIAL_AVATARS.map((x,i)=>'<button type="button" class="social-avatar-choice'+(identity.avatar===x?' selected':'')+'" aria-pressed="'+(identity.avatar===x)+'" data-avatar-choice="'+x+'" aria-label="'+SOCIAL_AVATAR_NAMES[i]+'">'+socialAvatarMarkup(x,name,'social-choice-photo')+'<small>'+SOCIAL_AVATAR_NAMES[i]+'</small></button>').join('')+'</div><div class="dialog-actions"><button type="button" class="primary" id="social-avatar-done">Concluir</button></div>');
 $('#social-avatar-done').onclick=()=>dialog.close();
 $('#social-avatar-grid').onclick=e=>{
  const choice=e.target.closest?.('[data-avatar-choice]');if(!choice)return;
  chooseSocialAvatar(choice.dataset.avatarChoice);
  for(const b of $('#social-avatar-grid').querySelectorAll('[data-avatar-choice]')){const chosen=b.dataset.avatarChoice===identity.avatar;b.classList.toggle('selected',chosen);b.setAttribute('aria-pressed',String(chosen))}
  const preview=$('.social-profile-preview');if(preview)preview.innerHTML=socialAvatarMarkup(identity.avatar,name,'social-profile-large')+'<div><strong>'+esc(name)+'</strong><small>'+esc(user.role)+'</small></div>';
 };
}
async function socialCall(op,extra={}){
 const identity=getSocialIdentity();
 const res=await fetch('/api/social',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({operation:op,role:user.role,code:sharedCode,presenceToken:socialPresenceToken,deviceToken:browserPresence(),actorToken:identity.token,...extra}),signal:AbortSignal.timeout(15000)});
 let j;try{j=await res.json()}catch{throw Error('Chat online ainda não disponível. Publique os arquivos atualizados na Vercel.')}
 if(!res.ok)throw Object.assign(Error(j?.error||'Comunicação temporariamente indisponível.'),{status:res.status});
 if(j?.apiVersion!==1)throw Error('Servidor de comunicação incompatível. Atualize a Vercel.');
 return j;
}
function stopSocial(){
 // Encerramento é best effort; se a rede cair, a sessão expira em 120 s.
 if(user&&sharedMode&&socialPresenceToken){
  try{fetch('/api/social',{method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,body:JSON.stringify({operation:'social-leave',role:user.role,code:sharedCode,presenceToken:socialPresenceToken,deviceToken:browserPresence()})}).catch(()=>{})}catch{}
 }
 resetMessageInbox();socialEpoch++;if(socialTimer)clearInterval(socialTimer);socialTimer=null;socialIdentity=null;socialPresenceToken='';socialBusy=false;socialSending=false;socialMounted=false;socialOnline=null;socialError='';socialMessages=[];socialMessageSignature='';socialPending=null;socialTick=0;socialMutation=0;
}
function startSocial(){
 if(!user)return;getSocialIdentity();socialPresenceToken=presenceIdentity('sstConectaTabPresence_v1',sessionStorage);updateSocialHeader();
 if(!sharedMode)return;
 refreshSocial();
 socialTimer=setInterval(()=>refreshSocial(),15000);
}
async function refreshSocial(force=false){
 if(!user||!sharedMode||socialBusy||socialSending||(!force&&document.hidden))return;
 if(globalThis.navigator?.onLine===false){socialOnline=null;socialError='Sem internet. Reconecte-se para atualizar.';updateSocialHeader();updateSocialView();return}
 const epoch=socialEpoch,mutation=socialMutation,room=page==='social'&&socialAllowed();socialBusy=true;
 try{
  const j=await socialCall('social-sync',{room,inbox:true});
  if(epoch!==socialEpoch)return;
  socialOnline=Number.isInteger(j.online)&&j.online>=0?j.online:null;
  if(room&&mutation===socialMutation&&!socialSending&&Array.isArray(j.messages))socialMessages=j.messages;
  socialError='';updateSocialHeader();updateSocialView();if(j.inbox)applyMessageInbox(j.inbox);
 }catch(e){if(epoch===socialEpoch){socialOnline=null;socialError=e.message||'Não foi possível conectar.';updateSocialHeader();updateSocialView()}}
 finally{if(epoch===socialEpoch)socialBusy=false}
}
function enterSocialPage(){
 if(page==='social'&&socialAllowed()&&sharedMode)refreshSocial(true)
}
let sharedChatReturn=null;
function sharedChatNotice(){
 return sharedMode?'':'<div class="notice warn chat-connect-notice"><strong>Você está no modo local.</strong><p>Você pode digitar uma mensagem, mas ela só será enviada após entrar no modo online.</p><button type="button" class="primary" data-shared-chat>Entrar no modo compartilhado · online</button></div>';
}
function switchSharedChat(){
 if(!user||sharedMode||!['social','direct'].includes(page))return;
 const profile={...user},destination=page,input=$(page==='social'?'#social-message':'#dm-input');
 sharedChatReturn={profile,destination,draft:input?.value||''};
 setProfile(null);
 const form=$('#login-form');form.querySelector('[name=name]').value=profile.name;form.querySelector('[name=role]').value=profile.role;form.querySelector('[name=mode]').value='shared';updateLoginMode();
}
function restoreSharedChat(){
 const pending=sharedChatReturn;if(!pending||!user)return;
 if(pending.profile.role!==user.role||pending.profile.name!==user.name){sharedChatReturn=null;return}
 if(!sharedMode)return;
 sharedChatReturn=null;go(pending.destination);
 const input=$(pending.destination==='social'?'#social-message':'#dm-input');
 if(input){input.value=pending.draft;input.oninput?.();input.focus?.()}
}
function socialPage(){
 const disabled=!sharedMode?' disabled':'';
 return heading('Chat dos colaboradores','Converse com a equipe no canal geral.')+sharedChatNotice()+
 '<section class="social-room panel" aria-label="Canal geral dos colaboradores"><div class="social-room-head"><div class="social-room-mark" aria-hidden="true">#</div><div><h2>Geral</h2><small>Conversa coletiva · todos os colaboradores</small></div><button class="secondary" type="button" id="social-refresh"'+disabled+' aria-label="Atualizar mensagens">↻ Atualizar</button></div>'+
 '<div class="social-room-meta"><span id="social-room-status" role="status">'+(sharedMode?'Conectando…':'Modo local · o chat requer o acesso compartilhado')+'</span><span>Últimas 100 mensagens</span></div>'+
 '<div class="social-thread" id="social-thread" role="region" aria-label="Mensagens do canal geral" tabindex="0"><div id="social-list" role="log" aria-live="polite" aria-relevant="additions"><div class="social-empty">'+(sharedMode?'Carregando conversa…':'Entre no modo Compartilhado · online para conversar com outras pessoas.')+'</div></div></div>'+
 '<form id="social-form" class="social-form"><label for="social-message" class="social-compose-label">Sua mensagem</label><div class="social-compose">'+socialAvatarMarkup(getSocialIdentity().avatar,user.name,'social-compose-avatar')+'<textarea name="message" id="social-message" maxlength="500" rows="2" placeholder="Digite uma mensagem..." required></textarea><button id="social-send" type="submit" class="primary"'+disabled+'>Enviar</button></div><div class="social-form-foot"><small>Canal público da demonstração. Use apelidos e dados fictícios.</small><small id="social-length">0/500</small></div><p id="social-send-error" role="alert" class="form-error"></p></form></section>';
}
function socialTime(t){return new Date(t).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}
function socialMessageMarkup(m){
 return '<article class="social-message'+(m.mine?' mine':'')+'">'+socialAvatarMarkup(m.avatar,m.name)+'<div class="social-message-body"><div class="social-message-meta"><strong>'+esc(m.mine?'Você':m.name)+'</strong><time datetime="'+new Date(m.at).toISOString()+'">'+esc(socialTime(m.at))+'</time></div><div class="social-bubble">'+esc(m.text)+'</div>'+(m.mine?'<button type="button" class="social-remove" data-social-delete="'+esc(m.id)+'">Apagar</button>':'')+'</div></article>';
}
function updateSocialView(scroll=false){
 if(!user||page!=='social'||!socialMounted)return;
 if(!document.hidden)markMessageRead('general','',socialMessages.filter(m=>!m.mine));
 const status=$('#social-room-status');if(status)status.textContent=!sharedMode?'Modo local · o chat requer o acesso compartilhado':socialError?socialError:socialOnline===null?'Conectando…':socialOnline+' navegador(es) online no aplicativo';
 const list=$('#social-list'),thread=$('#social-thread');if(!list||!thread)return;
 const signature=JSON.stringify(socialMessages)+'|'+(sharedMode?'shared':'local')+'|'+(socialOnline===null?'pending':'ready');
 if(signature!==socialMessageSignature){
  const nearBottom=(thread.scrollHeight||0)-(thread.scrollTop||0)-(thread.clientHeight||0)<100,prior=thread.scrollTop||0,initial=!socialMessageSignature;
  if(socialMessages.length)list.innerHTML=socialMessages.filter(m=>m&&Number.isFinite(m.at)).map(socialMessageMarkup).join('');
  else list.innerHTML='<div class="social-empty"><span aria-hidden="true">✉</span><strong>'+(!sharedMode?'Chat compartilhado indisponível no modo local':socialOnline===null?'Aguardando conexão':'Nenhuma mensagem ainda')+'</strong><p>'+(!sharedMode?'Saia e entre pelo modo Compartilhado · online.':socialOnline===null?'Atualize para tentar novamente.':'Seja a primeira pessoa a iniciar a conversa!')+'</p></div>';
  socialMessageSignature=signature;
  thread.scrollTop=(scroll||initial||nearBottom)?thread.scrollHeight:prior;
 }
}
function bindSocialPage(){
 socialMounted=true;socialMessageSignature='';
 const form=$('#social-form'),input=$('#social-message');if(!form||!input)return;
 $('#social-refresh').onclick=()=>refreshSocial(true);
 input.oninput=()=>{$('#social-length').textContent=(input.value||'').length+'/500'};
 form.onsubmit=async e=>{e.preventDefault();await sendSocialMessage(input)};
 $('#social-list').onclick=e=>{
  const b=e.target.closest?.('[data-social-delete]');if(!b)return;
  const id=b.dataset.socialDelete;
  showDialog('Apagar mensagem','<p>Deseja retirar esta mensagem do chat geral?</p><div class="dialog-actions"><button type="button" class="secondary" id="social-delete-cancel">Cancelar</button><button type="button" class="danger" id="social-delete-confirm">Apagar mensagem</button></div>');
  $('#social-delete-cancel').onclick=()=>dialog.close();
  $('#social-delete-confirm').onclick=async()=>{dialog.close();await deleteSocialMessage(id)};
 };
 updateSocialView(true);
}
async function sendSocialMessage(input){
 if(!socialAllowed()||socialSending)return;
 if(!sharedMode){const err=$('#social-send-error');if(err)err.textContent='Entre no modo compartilhado online para enviar. Seu texto continua no campo.';return}
 const text=String(input.value||'').trim();if(!text||text.length>500)return;
 const identity=getSocialIdentity(),epoch=socialEpoch;
 // Não reutiliza um ID para texto diferente; permite retry após erro de rede.
 if(!socialPending||socialPending.text!==text)socialPending={id:uid(),text};
 socialMutation++;socialSending=true;const b=$('#social-send'),err=$('#social-send-error');if(b)b.disabled=true;if(err)err.textContent='';
 try{
  const j=await socialCall('social-send',{id:socialPending.id,text,name:socialName(user.name),avatar:identity.avatar});
  if(epoch!==socialEpoch)return;
  socialMessages=Array.isArray(j.messages)?j.messages:socialMessages;socialPending=null;
  if(input.value.trim()===text){input.value='';if(page==='social')$('#social-length').textContent='0/500'}
  updateSocialView(true);
 }catch(e){if(epoch===socialEpoch&&err)err.textContent=e.message||'Não foi possível enviar. Tente novamente.'}
 finally{if(epoch===socialEpoch){socialSending=false;if(b)b.disabled=false}}
}
async function deleteSocialMessage(id){
 if(!socialAllowed()||!sharedMode||socialSending)return;
 socialMutation++;socialSending=true;const epoch=socialEpoch;
 try{const j=await socialCall('social-delete',{id});if(epoch!==socialEpoch)return;socialMessages=Array.isArray(j.messages)?j.messages:socialMessages;updateSocialView();notify('Mensagem apagada.')}
 catch(e){if(epoch===socialEpoch)notify(e.message||'Não foi possível apagar.')}
 finally{if(epoch===socialEpoch)socialSending=false}
}
function initSocial(){
 document.addEventListener('click',e=>{if(e.target.closest?.('[data-shared-chat]'))switchSharedChat()});
 const avatar=$('#avatar');if(avatar)avatar.onclick=openSocialProfile;
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshSocial(true)});
 window.addEventListener?.('online',()=>refreshSocial(true));
 window.addEventListener?.('offline',()=>{if(user&&sharedMode){socialOnline=null;socialError='Sem internet.';updateSocialHeader();updateSocialView()}});
}
