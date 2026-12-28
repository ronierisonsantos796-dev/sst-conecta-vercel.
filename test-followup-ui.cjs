process.chdir(__dirname);
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const storage=()=>{const m=new Map;return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
class El{constructor(){this.innerHTML='';this.textContent='';this.hidden=false;this.style={};this.classList={remove(){},toggle(){}};this.open=false;this.children=[];this.value='';this.el=new Map}
querySelector(s){if(!this.el.has(s))this.el.set(s,new El);return this.el.get(s)}addEventListener(){}focus(){}showModal(){this.open=true}close(){this.open=false}append(...x){this.children.push(...x)}replaceChildren(){this.children=[]}setAttribute(){}}
(async()=>{
 const {handlerWithStore}=await import('./server/state.mjs');let rev=0;const db=new Map(),store={async getWithMetadata(k){return db.has(k)?structuredClone(db.get(k)):null},async setJSON(k,d,o){const old=db.get(k);if(o.onlyIfNew?!!old:old?.etag!==o.onlyIfMatch)return{modified:false};const etag=String(++rev);db.set(k,{data:structuredClone(d),etag});return{modified:true,etag}}};
 const handle=handlerWithStore(()=>store,{SST_CODE_CEO:'123',SST_CODE_RH:'456',SST_CODE_SST:'789'});
 const bundle=fs.readFileSync('bundle-v7_0.js','utf8');
 function client(name,role,code){
  const elements=new Map(),document={querySelector:s=>{if(!elements.has(s))elements.set(s,new El);return elements.get(s)},addEventListener(){},createElement:()=>new El,createTextNode:x=>x,hidden:false};
  const window={scrollTo(){}};
  const ctx=vm.createContext({document,localStorage:storage(),sessionStorage:storage(),window,structuredClone,crypto:require('node:crypto').webcrypto,URL,URLSearchParams,Blob,AbortSignal,setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},console,location:{protocol:'https:',search:''},fetch:async(url,o)=>url==='/api/registros'?handle(new Request('http://localhost/api/registros',{method:'POST',body:o.body})):new Response(JSON.stringify({apiVersion:1,online:1,data:{}}))});
  const run=s=>vm.runInContext(s,ctx);run(bundle);run('sharedMode=true;sharedCode='+JSON.stringify(code)+';setProfile({name:'+JSON.stringify(name)+',role:'+JSON.stringify(role)+'})');
  return{run,el:s=>document.querySelector(s)};
 }
 const a=client('Ana','Colaborador',''),b=client('Bruno','Colaborador',''),m=client('Segurança','Profissional de SST','789');
 await new Promise(r=>setImmediate(r));
 assert(a.run('allowed("followups")'));assert(!a.run('allowed("followmanage")'));assert(m.run('allowed("followmanage")'));assert(!m.run('allowed("followups")'));
 const ok=await a.run('persist(()=>data.incidents.push({id:"test-incident-1",date:"27/12/2026",description:"Relato fictício",type:"Incidente",sector:"Manutenção",severity:"Alta"}))');assert(ok);
 await new Promise(r=>setImmediate(r));await a.run('refreshFollowups()');await m.run('refreshShared()');m.run('go("incidents")');
 assert(m.el('#content').innerHTML.includes('follow-mobile'));assert(m.el('#content').innerHTML.includes('Dar retorno'));
 m.run('go("followmanage")');assert(m.el('#content').innerHTML.includes('Relato fictício'));m.run('openManagerFollow("incidents","test-incident-1")');assert(m.el('#dialog-body').innerHTML.includes('Marcar como visualizado'));
 await m.run('writeFollow("incidents","test-incident-1","follow-seen")');await a.run('refreshFollowups()');await b.run('refreshFollowups()');
 assert.equal(a.run('unreadFollowups()'),1);assert.equal(b.run('unreadFollowups()'),0);a.run('go("followups")');assert(a.el('#content').innerHTML.includes('Visualizado por SST'));assert(a.el('#content').innerHTML.includes('Ativar notificações'));
 await m.run('writeFollow("incidents","test-incident-1","follow-reply",{text:"Em análise <b>teste</b>",eventId:"reply-123456789"})');await a.run('refreshFollowups()');assert.equal(a.run('unreadFollowups()'),2);assert(a.el('#content').innerHTML.includes('Em análise &lt;b&gt;teste&lt;/b&gt;'));assert(a.el('#content').innerHTML.includes('Respondido'));
 a.run('ackFollowups()');assert.equal(a.run('unreadFollowups()'),0);assert.equal(String(a.el('#notification-count').textContent),'0');
 assert(!b.run('JSON.stringify(followItems)').includes('Relato fictício'));
 // Service worker notification and click tested with synthetic push event.
 let listeners={},shown,opened;
 const sw=vm.createContext({URL,self:{location:{origin:'https://app.example'},registration:{async showNotification(title,opts){shown={title,...opts}}},clients:{async matchAll(){return[]},async openWindow(u){opened=u}},addEventListener(n,f){listeners[n]=f}}});
 vm.runInContext(fs.readFileSync('public/sw.js','utf8'),sw);
 let p;listeners.push({waitUntil(v){p=v}});await p;assert(shown.body.includes('atualização'));assert(!shown.body.includes('Relato fictício'));listeners.notificationclick({notification:{close(){}},waitUntil(v){p=v}});await p;assert.equal(opened,'/?retornos=1');
 for(const c of [a,b,m])c.run('setProfile(null)');
 console.log('OK: interface simulada com dois colaboradores e SST, cartão móvel, central, vistos, resposta, sino, lido e evento push do service worker.');
})().catch(e=>{console.error(e);process.exitCode=1});
