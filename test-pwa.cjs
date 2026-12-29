const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const path=require('node:path');process.chdir(__dirname);
(async()=>{
 // Manifest, HTML references, icons and CSP.
 const manifest=JSON.parse(fs.readFileSync('public/manifest.webmanifest','utf8'));
 assert.equal(manifest.display,'standalone');assert.equal(manifest.start_url,'/');assert.equal(manifest.scope,'/');assert.equal(manifest.lang,'pt-BR');
 for(const i of manifest.icons){const png=fs.readFileSync('public'+i.src);assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');const [w,h]=i.sizes.split('x').map(Number);assert.equal(png.readUInt32BE(16),w);assert.equal(png.readUInt32BE(20),h)}
 assert(manifest.icons.some(x=>x.sizes==='192x192'));assert(manifest.icons.some(x=>x.sizes==='512x512'&&x.purpose==='maskable'));
 const html=fs.readFileSync('public/index.html','utf8'),headers=fs.readFileSync('vercel.json','utf8');
 assert(html.includes('rel="manifest" href="manifest.webmanifest"'));assert(html.includes('id="install-login"'));assert(html.includes('class="login-utilities"'));assert(html.includes('class="side-link install-compact" id="install-sidebar"'));assert(!html.includes('install-primary'));assert(html.includes('id="mobile-nav"'));assert(html.includes('capture="environment"'));assert(headers.includes("worker-src 'self'"));
 for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))assert(headers.includes(crypto.createHash('sha256').update(m[1]).digest('base64')));
 // Browser install event, iOS fallback, offline status.
 const nodes={},elem=()=>({hidden:false,onclick:null});const $=s=>nodes[s]??(nodes[s]=elem());
 const listeners={};let prompted=0,registration='',guide='',refreshes=0,notification='';
 const nav={userAgent:'iPhone',platform:'iPhone',onLine:true,serviceWorker:{register:async url=>{registration=url}}};
 const window={matchMedia:()=>({matches:false,addEventListener(){}}),addEventListener(n,f){listeners[n]=f}};
 const ctx=vm.createContext({$,window,navigator:nav,isSecureContext:true,location:{protocol:'https:'},sharedMode:true,refreshShared(){refreshes++},showDialog(t,h){guide=h},notify(m){notification=m},console});
 vm.runInContext(fs.readFileSync('src/pwa.js','utf8')+'\ninitPwa()',ctx);
 assert.equal(registration,'/sw.js');assert.equal($('#install-login').hidden,false);
 await $('#install-login').onclick();assert(guide.includes('iPhone ou iPad'));
 let prevented=false;listeners.beforeinstallprompt({preventDefault(){prevented=true},prompt:async()=>{prompted++},userChoice:Promise.resolve({outcome:'accepted'})});
 await $('#install-login').onclick();assert(prevented);assert.equal(prompted,1);assert(!$('#install-login').textContent.includes('Aplicativo instalado'));
 listeners.beforeinstallprompt({preventDefault(){},prompt:async()=>{},userChoice:Promise.resolve({outcome:'dismissed'})});guide='';await $('#install-sidebar').onclick();assert(guide.includes('iPhone ou iPad'));
 listeners.appinstalled();assert.equal($('#install-login').hidden,false);assert($('#install-login').textContent.includes('Aplicativo instalado'));assert(!html.includes('id="install-footer"'));assert.equal($('#install-sidebar').hidden,false);assert(notification.includes('instalado'));
 nav.onLine=false;listeners.offline();assert.equal($('#offline-banner').hidden,false);nav.onLine=true;listeners.online();assert.equal($('#offline-banner').hidden,true);assert(refreshes>0);
 // Service worker only caches public fallback, never API requests or records.
 let cached=[],deleted=[],claimed=false,online=true,events={},response;
 const sw=vm.createContext({URL,Response,Promise,self:{location:{origin:'https://demo.test'},clients:{claim(){claimed=true}},addEventListener(n,f){events[n]=f}},caches:{open:async()=>({addAll:async urls=>{cached=urls}}),keys:async()=>['sst-conecta-offline-v6','other-cache'],delete:async k=>deleted.push(k),match:async u=>new Response('offline '+u)},fetch:async()=>{if(!online)throw Error('offline');return new Response('online')}});
 vm.runInContext(fs.readFileSync('public/sw.js','utf8'),sw);
 const wait=async name=>{let p;events[name]({waitUntil(v){p=v}});await p};await wait('install');assert.deepEqual(Array.from(cached),['/offline.html','/icons/icon-192.png']);await wait('activate');assert(claimed);assert.deepEqual(deleted,['sst-conecta-offline-v6']);
 async function request(method,url,mode){response=undefined;events.fetch({request:{method,url,mode},respondWith(p){response=p}});return response?await(await response).text():null}
 assert.equal(await request('POST','https://demo.test/api/registros','cors'),null);
 assert.equal(await request('GET','https://demo.test/api/registros','cors'),null);
 assert.equal(await request('GET','https://demo.test/','navigate'),'online');online=false;assert.equal(await request('GET','https://demo.test/','navigate'),'offline /offline.html');assert.equal(await request('GET','https://demo.test/icons/icon-192.png','cors'),'offline /icons/icon-192.png');
 console.log('OK: manifesto, ícones, CSP, prompt de instalação e alternativa iOS, status offline, service worker network-first; nenhuma chamada de dados em cache.');
})().catch(e=>{console.error(e);process.exitCode=1})
