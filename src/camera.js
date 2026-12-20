// Request permission only after an explicit button click; terminate the stream upon closing/replacing a dialog.
let cameraStream=null,cameraEpoch=0,cameraVideo=null;
function stopCamera(){
 cameraEpoch++;
 if(cameraStream){for(const track of cameraStream.getTracks())track.stop();cameraStream=null}
 if(cameraVideo){try{cameraVideo.srcObject=null}catch{}cameraVideo=null}
}
function cameraFields(name){
 return '<div class="field-full photo-field"><strong>Fotografia fictícia (opcional)</strong><div class="camera-controls"><button id="open-live-camera" type="button" class="primary">📷 Abrir câmera</button><button id="remove-photo" type="button" class="secondary" hidden>Remover foto</button></div><div id="camera-live" class="camera-live" hidden><video id="camera-video" autoplay muted playsinline aria-label="Prévia da câmera"></video><div class="camera-controls"><button id="take-live-photo" type="button" class="primary" disabled>Tirar foto</button><button id="close-live-camera" type="button" class="secondary">Fechar câmera</button></div></div><div id="camera-fallback" hidden><label class="photo-picker">Usar câmera do celular<input type="file" name="photo-camera" accept="image/*" capture="environment"></label></div><p id="camera-status" role="status" class="muted">A câmera só será aberta com sua autorização. Não fotografe pessoas ou dados reais.</p><img class="photo" id="photo-preview" hidden alt="Prévia da fotografia capturada"></div>';
}
function bindLiveCamera(onPhoto,onRemove,hasPhoto){
 const open=$('#open-live-camera'),live=$('#camera-live'),video=$('#camera-video'),take=$('#take-live-photo'),close=$('#close-live-camera'),status=$('#camera-status'),fallback=$('#camera-fallback'),remove=$('#remove-photo');
 if(!open||!live||!video||!take||!close||!status||!fallback||!remove)return;
 remove.hidden=!hasPhoto;
 const update=(msg)=>{status.textContent=msg};
 const shut=()=>{stopCamera();live.hidden=true;open.disabled=false;take.disabled=true};
 open.onclick=async()=>{
  shut();const epoch=++cameraEpoch;open.disabled=true;update('Aguardando autorização para usar a câmera…');
  if(!globalThis.navigator?.mediaDevices?.getUserMedia){open.disabled=false;fallback.hidden=false;update('Câmera direta indisponível. Use o botão de câmera do celular, se oferecido pelo dispositivo.');return}
  try{
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}},audio:false});
   if(epoch!==cameraEpoch||!dialog.open){for(const track of stream.getTracks())track.stop();return}
   cameraStream=stream;cameraVideo=video;video.srcObject=stream;live.hidden=false;take.disabled=true;fallback.hidden=true;update('Câmera aberta. Enquadre e clique em Tirar foto.');
   video.onloadedmetadata=()=>{if(epoch===cameraEpoch&&video.videoWidth>0)take.disabled=false};
   if(video.videoWidth>0)take.disabled=false;
   await video.play?.();
  }catch(e){if(epoch!==cameraEpoch)return;shut();fallback.hidden=false;update('Não foi possível abrir a câmera. Confira a permissão e tente novamente ou use a câmera do celular.')}
 };
 close.onclick=()=>{shut();update('Câmera fechada.')};
 take.onclick=()=>{
  if(!cameraStream||!video.videoWidth||!video.videoHeight)return;
  try{
   const c=document.createElement('canvas'),scale=Math.min(1,1000/Math.max(video.videoWidth,video.videoHeight));
   c.width=Math.round(video.videoWidth*scale);c.height=Math.round(video.videoHeight*scale);
   const cx=c.getContext('2d');cx.drawImage(video,0,0,c.width,c.height);let image='';
   for(const q of [.72,.55,.38,.22]){image=c.toDataURL('image/jpeg',q);if(image.length<=850000)break}
   if(image.length>850000)throw Error('Foto muito grande.');
   onPhoto(image);remove.hidden=false;shut();update('Fotografia capturada. Confira a prévia e salve o registro.');
  }catch(e){update('Não foi possível capturar. Tente novamente.')}
 };
 remove.onclick=()=>{shut();onRemove();remove.hidden=true;update('Fotografia removida.')};
}
window.addEventListener?.('pagehide',stopCamera);
