process.chdir(__dirname);
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const storage=()=>{const m=new Map;return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
class El{
 constructor(){this.innerHTML='';this.textContent='';this.hidden=false;this.style={};this.classList={remove(){},toggle(){}};this.open=false;this.children=[];this.value='';this.el=new Map;this.attrs={}}
 querySelector(s){if(!this.el.has(s))this.el.set(s,new El);return this.el.get(s)}
 addEventListener(){} focus(){} showModal(){this.open=true} close(){this.open=false} append(...x){this.children.push(...x)} replaceChildren(){this.children=[]} setAttribute(k,v){this.attrs[k]=v}
}
const values=new Map();let n=0;
const store={async getWithMetadata(k){return values.has(k)?structuredClone(values.get(k)):null},async setJSON(k,d,o){const cur=values.get(k);if(o.onlyIfNew?!!cur:cur?.etag!==o.onlyIfMatch)return{modified:false};const etag=String(++n);values.set(k,{data:structuredClone(d),etag});return{modified:true,etag}}};
(async()=>{
 const env={SST_CODE_CEO:'123',SST_CODE_RH:'456',SST_CODE_SST:'789',KV_REST_API_TOKEN:'test-only-long-random-key-91d43a92702bf36d'};
 const {issueSession,checkRole}=await import('./server/access.mjs');
 const now=Date.now(),token=issueSession('Profissional de SST','789',env,now);
 assert(token&&checkRole('Profissional de SST',token,env,now+1));
 assert(!checkRole('RH',token,env,now+1));
 assert(!checkRole('Profissional de SST',token.slice(0,-1)+(token.at(-1)==='a'?'b':'a'),env,now+1));
 assert(!checkRole('Profissional de SST',token,env,now+2*60*60*1000));
 assert(!checkRole('Profissional de SST',token,{...env,SST_CODE_SST:'654'},now+1));
 assert.equal(issueSession('Profissional de SST','000',env,now),null);
 assert.equal(issueSession('Profissional de SST','789',{SST_CODE_CEO:'123',SST_CODE_RH:'456',SST_CODE_SST:'789'},now),null);
 const {socialHandler}=await import('./server/social-api.mjs'),{handlerWithStore}=await import('./server/state.mjs');
 const social=socialHandler(()=>store,env),records=handlerWithStore(()=>store,env);
 const bundle=fs.readFileSync('bundle-v7_0.js','utf8');
 function client(ls=storage(),ss=storage()){
  const elements=new Map(),window={scrollTo(){}};
  const document={querySelector:s=>{if(!elements.has(s))elements.set(s,new El);return elements.get(s)},addEventListener(){},createElement:()=>new El,createTextNode:x=>x,hidden:false};
  const ctx=vm.createContext({document,localStorage:ls,sessionStorage:ss,window,structuredClone,crypto:require('node:crypto').webcrypto,URL,URLSearchParams,Blob,AbortSignal,FormData:class{constructor(f){this.f=f} get(k){return this.f.fields[k]??null}},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},console,location:{protocol:'https:',search:''},fetch:async(url,opts)=>{const request=new Request('http://localhost'+url,{method:'POST',body:opts.body});return url==='/api/social'?social(request):records(request)}});
  const run=s=>vm.runInContext(s,ctx);run(bundle);assert(window.sstReady);
  async function login(name,role,access){const f=document.querySelector('#login-form');f.fields={name,role,access,mode:'shared'};ctx.event={target:f,preventDefault(){}};await run('enterLogin(event)');assert.equal(run('user.name'),name);assert.equal(run('user.role'),role)}
  return {run,login,ls,ss,el:s=>document.querySelector(s)}
 }
 const settle=async()=>{for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));};
 const col=client(),sst=client();await col.login('Ana','Colaborador','');await sst.login('rony','Profissional de SST','789');await settle();
 const saved=JSON.parse(sst.ss.getItem('sstConectaSession_v1'));assert.equal(saved.name,'rony');assert(saved.session.startsWith('s1.'));assert(!Object.values(saved).includes('789'));
 const actor=sst.run('getSocialIdentity().token'),presence=sst.run('socialPresenceToken');
 assert.equal(sst.run('sharedCode'),saved.session);
 col.run('go("direct")');await settle();await col.run('sendDirect("dm-send",{id:"message-test-00001",text:"Olá",name:user.name,avatar:"p1"})');
 sst.run('go("direct")');await settle();sst.run('dmSelected=dmThreads[0].id;dmRevision="";rememberActiveSession()');await sst.run('refreshDirect()');await settle();
 await sst.run('sendDirect("dm-send",{id:"message-test-00002",text:"Ciente",name:user.name,avatar:"p3"})');assert(sst.el('#dm-list').innerHTML.includes('Você'));
 // Recarregar a página: mesma aba, mesmo navegador, nenhuma chamada de logout.
 const reload=client(sst.ls,sst.ss);await settle();assert.equal(reload.run('user.name'),'rony');assert.equal(reload.run('page'),'direct');assert.equal(reload.run('dmSelected'),sst.run('dmSelected'));assert.equal(reload.run('getSocialIdentity().token'),actor);assert.equal(reload.run('socialPresenceToken'),presence);await reload.run('refreshDirect()');await settle();
 assert(reload.run('dmThread.messages.find(m=>m.id==="message-test-00002").mine'));assert(reload.el('#dm-list').innerHTML.includes('Você'));
 // Três abas do mesmo navegador, inclusive outro perfil, continuam uma presença.
 const tab2=client(sst.ls),tab3=client(sst.ls);await tab2.login('rony','Profissional de SST','789');await tab3.login('Teste RH','RH','456');await settle();await reload.run('refreshSocial(true)');assert.equal(reload.run('socialOnline'),2); // o navegador de Ana e o de Rony
 tab2.run('setProfile(null)');await settle();await reload.run('refreshSocial(true)');assert.equal(reload.run('socialOnline'),2); // outras abas ainda ativas
 reload.run('setProfile(null)');await settle();assert.equal(reload.ss.getItem('sstConectaSession_v1'),null);
 const afterLogout=client(reload.ls,reload.ss);await settle();assert.equal(afterLogout.run('user'),null);assert.equal(afterLogout.el('#login-form').querySelector('[name=name]').value,'Teste RH'); // última preferência neste navegador
 // Mesmo nome em navegador diferente não recebe autoria.
 const different=client();await different.login('rony','Profissional de SST','789');different.run('go("direct")');await settle();different.run('dmSelected=dmThreads[0].id;dmRevision=""');await different.run('refreshDirect()');assert(!different.run('dmThread.messages.find(m=>m.id==="message-test-00002").mine'));
 for(const c of [col,sst,tab3,different])c.run('setProfile(null)');
 console.log('OK: PIN não gravado, sessão assinada com expiração/perfil, renovação F5, autoria preservada, retorno à conversa, logout, três abas = um navegador, isolamento de autoria.');
})().catch(e=>{console.error(e);process.exitCode=1})
