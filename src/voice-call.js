// Chamada VoIP 1:1, sinalização temporária; áudio via WebRTC, sem gravação.
let vcTimer=null,vcEpoch=0,vcPollBusy=false,vcBusy=false,vcId='',vcCall=null,vcIncoming=[],vcPC=null,vcStream=null,vcConnected=false,vcMuted=false,vcError='',vcLast='',vcStarted=0,vcRemoteSet=false,vcLastSync=0,vcSignature='',vcBodyEl=null,vcBannerSignature='';
const vcAllowed=()=>isSST()||isCollaborator();
const vcLive=c=>c&&['ringing','connecting','answered'].includes(c.status);
function vcRelease(){
 if(vcPC){vcPC.ontrack=null;vcPC.onconnectionstatechange=null;vcPC.close();vcPC=null}
 if(vcStream){vcStream.getTracks().forEach(t=>t.stop());vcStream=null}
 const audio=$('#vc-remote');if(audio)audio.srcObject=null;
 vcConnected=false;vcMuted=false;vcRemoteSet=false;
}
function stopVoiceCalls(){
 if(user&&sharedMode&&vcId) socialCall('call-end',{id:vcId}).catch(()=>{});
 vcEpoch++;if(vcTimer)clearInterval(vcTimer);vcTimer=null;vcRelease();vcId='';vcCall=null;vcIncoming=[];vcBusy=false;vcPollBusy=false;vcError='';vcLast='';vcSignature='';vcBodyEl=null;vcBannerSignature='';vcLastSync=0;
 const b=$('#vc-banner');if(b)b.hidden=true;
}
function startVoiceCalls(){
 if(!user||!vcAllowed()||!sharedMode)return;
 vcTimer=setInterval(()=>{if(vcId||(!document.hidden&&isSST()))vcSync()},3000);
 if(isSST())vcSync();
}
function vcApply(j){
 vcIncoming=Array.isArray(j.incoming)?j.incoming:[];
 if(j.call&&j.call.id===vcId){
  vcCall=j.call;
  if(!vcLive(vcCall)){
   vcLast=({ended:'Ligação encerrada.',rejected:'A equipe recusou a ligação. Envie uma mensagem.',expired:'Ligação expirou ou perdeu a conexão. Tente novamente.'})[vcCall.status]||'Ligação encerrada.';
   vcRelease();vcId='';vcCall=null;vcStarted=0;
  }
 }
}
async function vcSync(){
 if(!user||!sharedMode||!vcAllowed()||vcPollBusy||vcBusy)return;
 if(!vcId&&(!isSST()||Date.now()-vcLastSync<9000))return;
 const epoch=vcEpoch,id=vcId;vcPollBusy=true;vcLastSync=Date.now();
 try{
  const j=await socialCall('call-sync',{id});
  if(epoch!==vcEpoch||id!==vcId||vcBusy)return;
  vcError='';vcApply(j);
  if(id&&vcId===id&&j.call?.id!==id){vcLast='A ligação expirou. Tente novamente.';vcId='';vcRelease()}
  if(vcPC&&!isSST()&&vcCall?.answer&&!vcRemoteSet){vcRemoteSet=true;await vcPC.setRemoteDescription(vcCall.answer)}
  if(vcId&&!vcConnected&&Date.now()-vcStarted>100000)await vcEnd('Não foi possível conectar o áudio. Tente novamente pelo chat.');
 }catch(e){if(epoch===vcEpoch){vcError=e.message;if(vcId&&Date.now()-vcStarted>100000&&!vcConnected)await vcEnd('Tempo de conexão esgotado.');}}
 finally{if(epoch===vcEpoch){vcPollBusy=false;vcUpdate()}}
}
function vcEmergency(){
 return '<section class="vc-emergency"><div><strong>Emergência? Não espere pela equipe interna.</strong><p>Acione o atendimento de urgência ou resgate. As ligações internas dependem de internet e disponibilidade.</p></div><div class="vc-actions"><a class="danger vc-tel" href="tel:192">SAMU 192</a><a class="secondary vc-tel" href="tel:193">Bombeiros 193</a></div></section>';
}
function voiceCallPage(){
 return heading('Ligação com SST','Converse por voz com a equipe de Segurança do Trabalho.')+vcEmergency()+
 (!sharedMode?notice('Para ligar entre aparelhos, entre no modo Compartilhado · online.',true):'')+
 '<section class="panel vc-panel"><div class="vc-contact"><span class="avatar-mascot vc-mascot" aria-hidden="true"></span><div><h2>'+(isSST()?'Central de atendimento por voz':'Equipe de Segurança do Trabalho')+'</h2><p>Áudio ao vivo · sem gravação pelo aplicativo</p></div></div><div id="vc-body"></div><p class="muted vc-note">Abra o aplicativo em ambos os aparelhos, mantenha-o aberto e permita o microfone. Use apenas uma identidade fictícia. Este canal não substitui atendimento de emergência.</p><button type="button" class="secondary" data-go="direct">Conversar por mensagem</button></section>';
}
function vcUpdate(){
 const banner=$('#vc-banner'),body=page==='calls'?$('#vc-body'):null;
 if(!user||!vcAllowed()){if(banner)banner.hidden=true;return}
 const incoming=vcIncoming.map(c=>'<div class="vc-incoming"><div><strong>'+esc(c.name)+'</strong><small>Ligação recebida</small></div><div class="vc-actions"><button class="primary" data-vc="accept" data-id="'+esc(c.id)+'" '+(vcBusy||vcId?'disabled':'')+'>Atender</button><button class="secondary" data-vc="reject" data-id="'+esc(c.id)+'" '+(vcBusy?'disabled':'')+'>Recusar</button></div></div>').join('');
 const status=vcBusy?'Preparando microfone…':vcConnected?'Em ligação':vcId?vcCall?.status==='ringing'?'Chamando a equipe…':'Conectando áudio…':vcLast||'Nenhuma ligação em andamento.';
 const controls=vcId?'<div class="vc-actions"><button type="button" class="secondary" data-vc="mute" '+(vcBusy||!vcStream?'disabled':'')+'>'+ (vcMuted?'Ativar microfone':'Silenciar microfone')+'</button><button type="button" class="danger" data-vc="end">Encerrar</button><button type="button" class="secondary" data-vc="play">Reproduzir áudio</button></div>':isSST()?'<p class="muted">As chamadas de colaboradores aparecem aqui enquanto estiver conectado.</p>':'<button type="button" class="primary vc-big" data-vc="start" '+(!sharedMode||vcBusy?'disabled':'')+'>☎ Ligar para SST</button>';
 const markup='<div class="vc-state"><span class="vc-dot'+(vcConnected?' active':'')+'"></span><strong>'+esc(status)+'</strong></div>'+controls+(vcError?'<p class="form-error" role="alert">'+esc(vcError)+'</p>':'')+(isSST()?incoming:'');
 if(body&&(body!==vcBodyEl||vcSignature!==markup)){vcBodyEl=body;vcSignature=markup;body.innerHTML=markup;}
 if(banner){const html=page!=='calls'&&(vcId||vcIncoming.length)?'<div class="vc-banner-inner"><strong>'+esc(vcId?status:'☎ Ligação recebida: '+vcIncoming[0].name)+'</strong><button class="primary" data-go="calls">'+(vcId?'Ver ligação':'Ver / atender')+'</button>'+(vcId?'<button class="danger" data-vc="end">Encerrar</button>':'')+'</div>':'';if(vcBannerSignature!==html){vcBannerSignature=html;banner.innerHTML=html;}banner.hidden=!html}
}
async function vcPrepare(epoch){
 if(!globalThis.navigator?.mediaDevices?.getUserMedia||!globalThis.RTCPeerConnection)throw Error('Chamada não disponível neste navegador. Abra pelo Chrome, Edge ou Safari atualizado em HTTPS.');
 const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
 if(epoch!==vcEpoch){stream.getTracks().forEach(t=>t.stop());throw Error('Sessão encerrada.')}
 vcStream=stream;
 const cfg=await socialCall('call-config');
 if(epoch!==vcEpoch)throw Error('Sessão encerrada.');
 const pc=new RTCPeerConnection({iceServers:cfg.iceServers});vcPC=pc;
 stream.getAudioTracks().forEach(t=>pc.addTrack(t,stream));
 pc.ontrack=e=>{const a=$('#vc-remote');if(a){a.srcObject=e.streams[0]||new MediaStream([e.track]);a.play().catch(()=>{vcError='Toque em Reproduzir áudio para ouvir a ligação.';vcUpdate()})}};
 pc.onconnectionstatechange=()=>{if(vcPC!==pc)return;vcConnected=pc.connectionState==='connected';if(['failed','closed'].includes(pc.connectionState))vcEnd('Conexão de áudio interrompida. Tente novamente.');else vcUpdate()};
 return pc;
}
async function vcGather(pc,desc){
 await pc.setLocalDescription(desc);
 if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
  const done=()=>{clearTimeout(t);pc.removeEventListener('icegatheringstatechange',check);resolve()};
  const check=()=>{if(pc.iceGatheringState==='complete')done()};
  const t=setTimeout(done,8000);pc.addEventListener('icegatheringstatechange',check);check();
 });
 return {type:pc.localDescription.type,sdp:pc.localDescription.sdp};
}
async function vcDial(id=null){
 if(vcBusy||vcId||!sharedMode||!vcAllowed()||(id?!isSST():isSST()))return;
 const epoch=vcEpoch;stopNarration();vcBusy=true;vcError='';vcLast='';vcUpdate();
 let callId=id||uid();
 try{
  const pc=await vcPrepare(epoch);
  if(epoch!==vcEpoch)return;
  if(id){
   const claimed=await socialCall('call-claim',{id});
   if(epoch!==vcEpoch)return;
   vcId=id;vcCall=claimed.call;vcStarted=Date.now();vcIncoming=claimed.incoming||[];
   await pc.setRemoteDescription(claimed.call.offer);
   const answer=await vcGather(pc,await pc.createAnswer());
   if(epoch!==vcEpoch)return;
   const result=await socialCall('call-answer',{id,answer});if(epoch===vcEpoch)vcApply(result);
  }else{
   const offer=await vcGather(pc,await pc.createOffer());
   if(epoch!==vcEpoch)return;
   vcId=callId;vcStarted=Date.now();
   const result=await socialCall('call-start',{id:callId,offer,name:socialName(user.name)});if(epoch===vcEpoch)vcApply(result);
  }
 }catch(e){if(epoch===vcEpoch){if(vcId)await socialCall('call-end',{id:vcId}).catch(()=>{});vcId='';vcCall=null;vcRelease();vcError=e.name==='NotAllowedError'?'Permita o microfone nas configurações do navegador e tente novamente.':e.message||'Não foi possível iniciar a ligação.';}}
 finally{if(epoch===vcEpoch){vcBusy=false;vcUpdate();vcSync()}}
}
async function vcEnd(message='Ligação encerrada.'){
 const id=vcId,epoch=++vcEpoch;vcId='';vcCall=null;vcRelease();vcLast=message;vcBusy=false;vcPollBusy=false;vcUpdate();
 if(id&&user&&sharedMode)try{await socialCall('call-end',{id})}catch(e){if(epoch===vcEpoch){vcError='Áudio encerrado neste aparelho. A ligação remota expira automaticamente.';vcUpdate()}}
}
async function vcReject(id){if(vcBusy||!sharedMode||!isSST())return;vcBusy=true;vcUpdate();const epoch=vcEpoch;try{const j=await socialCall('call-reject',{id});if(epoch===vcEpoch)vcApply(j)}catch(e){if(epoch===vcEpoch)vcError=e.message}finally{if(epoch===vcEpoch){vcBusy=false;vcUpdate()}}}
function initVoiceCalls(){
 window.addEventListener?.('pagehide',()=>{if(vcId&&user&&sharedMode){try{const identity=getSocialIdentity();fetch('/api/social',{method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,body:JSON.stringify({operation:'call-end',role:user.role,code:sharedCode,actorToken:identity.token,id:vcId})}).catch(()=>{})}catch{}vcEpoch++;vcRelease();vcId='';vcCall=null;vcBusy=false;vcPollBusy=false;vcLast='Ligação encerrada ao sair da página.';}});
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-vc]');if(!b||!user||!vcAllowed()||b.disabled)return;const a=b.dataset.vc;
 if(a==='start')vcDial();if(a==='accept')vcDial(b.dataset.id);if(a==='reject')vcReject(b.dataset.id);if(a==='end')vcEnd();if(a==='mute'&&vcStream){vcMuted=!vcMuted;vcStream.getAudioTracks().forEach(t=>t.enabled=!vcMuted);vcUpdate()}if(a==='play')$('#vc-remote')?.play().then(()=>{vcError='';vcUpdate()}).catch(()=>{});
 });
}
