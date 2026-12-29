// Network-first for app navigations. Only cache static offline assets.
// Never intercept POST requests, Vercel Functions or authenticated data.
const CACHE='sst-conecta-offline-vercel-v10';
const OFFLINE=['/offline.html','/icons/icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(OFFLINE)).then(()=>self.skipWaiting?.())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sst-conecta-offline-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/'))return;
 if(r.mode==='navigate'){
  e.respondWith(fetch(r,{cache:'no-store'}).catch(()=>caches.match('/offline.html').then(v=>v||Response.error())));
 }else if(OFFLINE.includes(u.pathname)){
  e.respondWith(fetch(r).catch(()=>caches.match(u.pathname).then(v=>v||Response.error())));
 }
});

// Aviso genérico: nenhum detalhe de saúde, relato ou nome aparece na tela bloqueada.
self.addEventListener('push',event=>{
 event.waitUntil(self.registration.showNotification('SST Conecta',{body:'Você recebeu uma atualização sobre um relato. Abra o aplicativo para consultar.',icon:'/icons/icon-192.png',badge:'/icons/icon-192.png',tag:'sst-conecta-retorno',data:{url:'/?retornos=1'}}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const client of clients){if(new URL(client.url).origin===self.location.origin){client.postMessage({type:'followup'});return client.focus()}}
  return self.clients.openWindow('/?retornos=1');
 })());
});
