// Instalação progressiva: nunca ocultar a ação só porque o browser não oferece um prompt.
let pwaInstallEvent=null,pwaInstalledThisSession=false;
function pwaStandalone(){
 return pwaInstalledThisSession||!!(window.matchMedia?.('(display-mode: standalone)').matches||globalThis.navigator?.standalone===true);
}
function installButtons(){return [$('#install-login'),$('#install-sidebar')].filter(Boolean)}
function updateInstallUI(){
 const installed=pwaStandalone();
 for(const button of installButtons()){
  button.hidden=false;
  button.textContent=installed?'✓ Aplicativo instalado':'↓ Instalar app';
  button.setAttribute?.('aria-label',installed?'SST Conecta instalado':'Instalar o SST Conecta');
 }
}
async function requestPwaInstall(){
 if(typeof setMobileMenu==="function")setMobileMenu(false);
 if(pwaStandalone()){
  showDialog('SST Conecta instalado','<div class="install-guide"><p>O aplicativo já está instalado ou foi instalado nesta sessão. Abra o ícone SST Conecta na tela inicial, no menu de aplicativos ou na área de trabalho.</p><p class="muted">Use o mesmo endereço e perfil para acessar seus registros compartilhados.</p></div>');return;
 }
 if(pwaInstallEvent){
  const event=pwaInstallEvent;pwaInstallEvent=null;
  try{await event.prompt();const choice=await event.userChoice;if(choice?.outcome==='accepted'){updateInstallUI();return}}catch{/* instruções manuais abaixo */}
 }
 const ios=/iPad|iPhone|iPod/i.test(globalThis.navigator?.userAgent||'')||(globalThis.navigator?.platform==='MacIntel'&&globalThis.navigator?.maxTouchPoints>1);
 const publicURL='https://sst-conecta-vercel.vercel.app/';
 const offlineFile=typeof location==='undefined'||location.protocol!=='https:';
 showDialog('Baixar / instalar SST Conecta','<div class="install-guide"><img src="/icons/icon-192.png" alt="" width="76" height="76">'+
 (offlineFile?'<p>Para instalar, abra a versão publicada: <a href="'+publicURL+'" target="_blank" rel="noopener">'+publicURL+'</a>.</p>':'')+
 '<p>Adicione o SST Conecta à tela inicial do seu aparelho, sem precisar procurar na loja de aplicativos.</p>'+
 (ios?'<h3>iPhone ou iPad</h3><ol><li>Abra o endereço no Safari.</li><li>Toque em Compartilhar.</li><li>Escolha Adicionar à Tela de Início e confirme.</li></ol>':
 '<h3>Android</h3><ol><li>Abra o endereço no Chrome.</li><li>Toque nos três pontos.</li><li>Escolha Instalar aplicativo ou Adicionar à tela inicial.</li></ol><h3>iPhone ou iPad</h3><p>No Safari, use Compartilhar → Adicionar à Tela de Início.</p><h3>Computador</h3><p>No Chrome ou Edge, procure o ícone de instalação na barra de endereço ou a opção Instalar aplicativo no menu do navegador.</p>')+
 '<p class="muted">É um aplicativo web instalável (PWA), não um arquivo APK. Se estiver em um navegador interno de outro app, abra o endereço diretamente no Chrome ou Safari. Dados compartilhados e IA online precisam de internet.</p></div>');
}
function updateNetworkStatus(){
 const offline=globalThis.navigator?.onLine===false;
 $('#offline-banner').hidden=!offline;
 if(!offline&&sharedMode)refreshShared();
}
function initPwa(){
 for(const button of installButtons())button.onclick=requestPwaInstall;
 updateInstallUI();
 window.addEventListener?.('beforeinstallprompt',e=>{e.preventDefault();pwaInstallEvent=e;updateInstallUI()});
 window.addEventListener?.('appinstalled',()=>{pwaInstallEvent=null;pwaInstalledThisSession=true;updateInstallUI();notify('SST Conecta instalado.')});
 window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change',updateInstallUI);
 window.addEventListener?.('online',updateNetworkStatus);window.addEventListener?.('offline',updateNetworkStatus);
 updateNetworkStatus();
 if(globalThis.navigator?.serviceWorker&&globalThis.isSecureContext){
  globalThis.navigator.serviceWorker.register('/sw.js').catch(()=>{/* o aplicativo online funciona mesmo sem SW */});
 }
}
