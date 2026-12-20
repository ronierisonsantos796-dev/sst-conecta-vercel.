// Instalação progressiva: Chromium usa prompt; outros browsers exibem instruções.
let pwaInstallEvent=null;
function pwaStandalone(){
 return !!(window.matchMedia?.('(display-mode: standalone)').matches||globalThis.navigator?.standalone===true);
}
function updateInstallUI(){
 const installed=pwaStandalone(),onlineProtocol=typeof location!=='undefined'&&['https:','http:'].includes(location.protocol);
 for(const button of [$('#install-login'),$('#install-sidebar')]){
  if(!button)continue;button.hidden=installed||!onlineProtocol;
 }
}
async function requestPwaInstall(){
 if(pwaStandalone())return;
 if(pwaInstallEvent){
  const event=pwaInstallEvent;pwaInstallEvent=null;
  try{await event.prompt();await event.userChoice;updateInstallUI();return}catch{/* mostrar instruções manuais */}
 }
 const ios=/iPad|iPhone|iPod/i.test(globalThis.navigator?.userAgent||'')||(globalThis.navigator?.platform==='MacIntel'&&globalThis.navigator?.maxTouchPoints>1);
 showDialog('Instalar SST Conecta', '<div class="install-guide"><img src="/icons/icon-192.png" alt="" width="76" height="76"><p>Abra o endereço publicado no navegador do seu aparelho para adicionar o SST Conecta à tela inicial.</p>'+ (ios?'<h3>iPhone ou iPad</h3><ol><li>Abra no Safari.</li><li>Toque em Compartilhar.</li><li>Escolha Adicionar à Tela de Início e confirme.</li></ol>':'<h3>Android</h3><ol><li>Abra no Chrome.</li><li>Toque nos três pontos.</li><li>Escolha Instalar aplicativo ou Adicionar à tela inicial.</li></ol><h3>Computador</h3><p>No Chrome ou Edge, use o ícone de instalação na barra de endereço ou o menu Aplicativos.</p>')+'<p class="muted">A opção depende do navegador. Registros compartilhados e IA necessitam de internet.</p></div>');
}
function updateNetworkStatus(){
 const offline=globalThis.navigator?.onLine===false;
 $('#offline-banner').hidden=!offline;
 if(!offline&&sharedMode)refreshShared();
}
function initPwa(){
 $('#install-login').onclick=requestPwaInstall;$('#install-sidebar').onclick=requestPwaInstall;
 updateInstallUI();
 window.addEventListener?.('beforeinstallprompt',e=>{e.preventDefault();pwaInstallEvent=e;updateInstallUI()});
 window.addEventListener?.('appinstalled',()=>{pwaInstallEvent=null;updateInstallUI();$('#install-login').hidden=true;$('#install-sidebar').hidden=true;notify('SST Conecta instalado.')});
 window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change',updateInstallUI);
 window.addEventListener?.('online',updateNetworkStatus);window.addEventListener?.('offline',updateNetworkStatus);
 updateNetworkStatus();
 if(globalThis.navigator?.serviceWorker&&globalThis.isSecureContext){
  globalThis.navigator.serviceWorker.register('/sw.js').catch(()=>{/* o aplicativo online funciona mesmo sem SW */});
 }
}
