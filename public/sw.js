// Network-first for app navigations. Only cache static offline assets.
// Never intercept POST requests, Vercel Functions or authenticated data.
const CACHE='sst-conecta-offline-vercel-v1';
const OFFLINE=['/offline.html','/icons/icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(OFFLINE))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sst-conecta-offline-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/'))return;
 if(r.mode==='navigate'){
  e.respondWith(fetch(r).catch(()=>caches.match('/offline.html').then(v=>v||Response.error())));
 }else if(OFFLINE.includes(u.pathname)){
  e.respondWith(fetch(r).catch(()=>caches.match(u.pathname).then(v=>v||Response.error())));
 }
});
