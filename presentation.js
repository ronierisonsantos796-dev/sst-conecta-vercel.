// Institutional video with an embedded Portuguese voiceover, music and captions.
// No browser speech is needed for video playback; accessibility speech is paused while the video plays.
const PRESENTATION_SCENES=__PRESENTATION_SCRIPT__;
const PRESENTATION_MEDIA='apresentacao/sst-conecta.mp4?v=__MEDIA_REVISION__';
let presentationVideo=null,presentationHost=null,presentationDialog=false,presentationAssetCache=null;
// Media ships inside the built HTML, so local demonstration and deployed snapshots
// can play even when the separate MP4 endpoint was not uploaded.
function embeddedMediaURL(id,mime){
 const encoded=document.getElementById?.(id)?.content?.textContent?.trim();
 if(!encoded||typeof URL==='undefined'||typeof URL.createObjectURL!=='function'||typeof atob!=='function'||typeof Blob==='undefined')return '';
 try{
  const parts=[];
  for(let offset=0;offset<encoded.length;offset+=32768){
   const decoded=atob(encoded.slice(offset,offset+32768)),bytes=new Uint8Array(decoded.length);
   for(let i=0;i<decoded.length;i++)bytes[i]=decoded.charCodeAt(i);
   parts.push(bytes);
  }
  return URL.createObjectURL(new Blob(parts,{type:mime}));
 }catch{return ''}
}
function presentationAssets(){
 if(presentationAssetCache)return presentationAssetCache;
 const movie=embeddedMediaURL('presentation-embedded-video','video/mp4');
 return presentationAssetCache={
  movie:movie||PRESENTATION_MEDIA,embedded:!!movie,
  cover:embeddedMediaURL('presentation-embedded-cover','image/webp')||'apresentacao/capa.webp?v=__MEDIA_REVISION__',
  captions:embeddedMediaURL('presentation-embedded-captions','text/vtt')||'apresentacao/legendas.vtt?v=__MEDIA_REVISION__'
 };
}
const PRESENTATION_CUES=[];let presentationDuration=0;
const PRESENTATION_CHAPTERS=PRESENTATION_SCENES.map((s,i)=>{
 const start=presentationDuration;
 for(const [a,b,text] of s.cues)PRESENTATION_CUES.push({start:start+a,end:start+b,text});
 presentationDuration+=s.duration;
 return {title:s.title,start,index:i};
});
function presentationTime(seconds){return Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')}
function presentationMarkup(){
 const assets=presentationAssets();
 return '<section class="presentation-panel" aria-label="Vídeo de apresentação do SST Conecta">'+
 '<div class="presentation-media"><video id="presentation-video" controls playsinline preload="metadata" poster="'+assets.cover+'" aria-label="Apresentação animada do SST Conecta">'+
 '<source src="'+assets.movie+'" type="video/mp4"><track kind="captions" label="Português" srclang="pt-BR" src="'+assets.captions+'">Seu navegador não reproduz este vídeo. Consulte a transcrição abaixo.</video></div>'+
 '<div class="presentation-player-tools"><button type="button" id="presentation-voice" class="primary">▶ Assistir apresentação</button><button class="secondary" type="button" id="presentation-reload">↻ Recarregar vídeo</button><a class="secondary presentation-download" href="'+assets.movie+'" target="_blank" rel="noopener">Abrir vídeo diretamente</a><a class="secondary presentation-download" href="'+assets.movie+'" download="SST-Conecta-Video-Institucional-Narrado.mp4">↓ Baixar vídeo narrado</a>'+(assets.embedded?'<a class="secondary presentation-download" href="'+PRESENTATION_MEDIA+'" target="_blank" rel="noopener">Abrir arquivo online (alternativa)</a>':'')+'</div>'+
 '<p class="presentation-note" id="presentation-status" role="status">'+(assets.embedded?'Vídeo integrado · disponível inclusive na demonstração local.':'Narração, música e legendas em português já incluídas no vídeo.')+'</p>'+
 '<h2>Capítulos</h2><div class="presentation-chapters">'+PRESENTATION_CHAPTERS.map(ch=>'<button type="button" class="presentation-chapter" data-presentation-seek="'+ch.start+'"><span class="presentation-time">'+presentationTime(ch.start)+'</span><strong>'+esc(ch.title)+'</strong><span aria-hidden="true">▶</span></button>').join('')+'</div>'+
 '<details class="presentation-transcript"><summary>Transcrição do vídeo</summary>'+PRESENTATION_SCENES.map((s,i)=>'<section><h3>'+esc(s.title)+'</h3><p>'+esc(s.cues.map(c=>c[2]).join(' '))+'</p></section>').join('')+'</details></section>';
}
function presentationPage(){
 return heading('Apresentação do SST Conecta','Conheça a plataforma de segurança e saúde no trabalho em uma apresentação de '+presentationTime(presentationDuration)+'.')+presentationMarkup();
}
function presentingWithVoice(){return !!(presentationVideo&&!presentationVideo.paused&&!presentationVideo.ended)}
function pausePresentation(){
 if(presentationVideo&&!presentationVideo.paused)try{presentationVideo.pause()}catch{}
}
function stopPresentation(){
 pausePresentation();presentationVideo=null;presentationHost=null;
 if(presentationDialog){presentationDialog=false;dialog.classList?.remove('presentation-dialog')}
}
function updatePresentationPlayer(message){
 if(!presentationHost||!presentationVideo)return;
 const b=presentationHost.querySelector('#presentation-voice'),s=presentationHost.querySelector('#presentation-status');
 const playing=!presentationVideo.paused&&!presentationVideo.ended;
 if(b)b.textContent=playing?'⏸ Pausar apresentação':'▶ Assistir apresentação';
 if(s)s.textContent=message||(presentationAssets().embedded?'Vídeo integrado · narração e legendas em português.':'Narração, música e legendas em português já incluídas no vídeo.');
}
function bindPresentation(host,inDialog=false){
 const video=host?.querySelector('#presentation-video');
 if(!video||typeof video.play!=='function')return;
 stopPresentation();presentationVideo=video;presentationHost=host;presentationDialog=inDialog;
 if(inDialog)dialog.classList?.add('presentation-dialog');
 video.addEventListener('play',()=>{if(video===presentationVideo){stopNarration();updatePresentationPlayer()}});
 for(const event of ['pause','ended','volumechange'])video.addEventListener(event,()=>{if(video===presentationVideo)updatePresentationPlayer()});
 video.addEventListener('timeupdate',()=>{
  if(video!==presentationVideo)return;
  const active=PRESENTATION_CHAPTERS.findLastIndex(ch=>ch.start<=video.currentTime);
  for(const b of host.querySelectorAll('.presentation-chapter'))b.classList.toggle('current',Number(b.dataset.presentationSeek)===PRESENTATION_CHAPTERS[active]?.start);
 });
 const mediaError=()=>{if(video===presentationVideo){pausePresentation();updatePresentationPlayer('Não foi possível carregar o vídeo. Toque em Recarregar vídeo ou Abrir vídeo diretamente. Se persistir, confira a implantação da Vercel.')}}; 
 video.addEventListener('error',mediaError);
 video.querySelector?.('source')?.addEventListener('error',mediaError);
 video.addEventListener('loadedmetadata',()=>{if(video===presentationVideo)updatePresentationPlayer()});
 video.addEventListener('waiting',()=>{if(video===presentationVideo)updatePresentationPlayer('Carregando o vídeo… aguarde um instante.')});
 video.addEventListener('playing',()=>{if(video===presentationVideo)updatePresentationPlayer()});
 const retry=host.querySelector('#presentation-reload');
 if(retry)retry.onclick=()=>{if(video!==presentationVideo)return;video.load();updatePresentationPlayer('Recarregando vídeo...');};
 if(video.error)mediaError();
 const button=host.querySelector('#presentation-voice');
 if(button)button.onclick=()=>{
  if(!video.paused&&!video.ended){video.pause();return}
  stopNarration();
  if(video.ended)video.currentTime=0;
  video.muted=false;
  try{if(video.error)video.load();Promise.resolve(video.play()).catch(e=>{if(video===presentationVideo)updatePresentationPlayer(e?.name==='NotAllowedError'?'Toque no controle de reprodução do vídeo para liberar o áudio.':'Não foi possível iniciar o vídeo. Use Recarregar vídeo ou Abrir vídeo diretamente.')})}catch{mediaError()}
 };
 for(const b of host.querySelectorAll('[data-presentation-seek]'))b.onclick=()=>{const t=Number(b.dataset.presentationSeek)||0;try{video.currentTime=t}catch{updatePresentationPlayer('Aguarde o carregamento do vídeo antes de selecionar o capítulo.')}};
}
function initPresentation(){
 const btn=$('#presentation-login');if(btn)btn.onclick=()=>{showDialog('Conheça o SST Conecta',presentationMarkup());bindPresentation($('#dialog-body'),true)};
 dialog.addEventListener('close',()=>{if(presentationDialog)stopPresentation()});
 dialog.addEventListener('cancel',()=>{if(presentationDialog)stopPresentation()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&presentationVideo)pausePresentation()});
}
