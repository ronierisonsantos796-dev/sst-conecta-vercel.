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
 const {socialHandler}=await import('./server/social-api.mjs');
 const handle=socialHandler(()=>store,{SST_CODE_CEO:'123',SST_CODE_RH:'456',SST_CODE_SST:'789'});
 const bundle=fs.readFileSync('bundle-v7_0.js','utf8');
 function client(name,role='Colaborador',code=''){
  const elements=new Map();
  const document={querySelector:s=>{if(!elements.has(s))elements.set(s,new El);return elements.get(s)},addEventListener(){},createElement:()=>new El,createTextNode:x=>x,hidden:false};
  const window={scrollTo(){}};
  const ctx=vm.createContext({document,localStorage:storage(),sessionStorage:storage(),window,structuredClone,crypto:require('node:crypto').webcrypto,URL,URLSearchParams,Blob,AbortSignal,setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},console,location:{protocol:'https:',search:''},fetch:async(url,opts)=>url==='/api/social'?handle(new Request('http://localhost/api/social',{method:'POST',body:opts.body})):new Response(JSON.stringify({data:{},revision:'mock'}))});
  const run=s=>vm.runInContext(s,ctx);
  run(bundle);assert(window.sstReady);
  run('sharedMode=true;sharedCode='+JSON.stringify(code)+';setProfile({name:'+JSON.stringify(name)+',role:'+JSON.stringify(role)+'})');
  return{run,el:s=>document.querySelector(s),name};
 }


 const a=client('Ana'),b=client('Bruno'),rh=client('RH','RH','456'),ceo=client('CEO','CEO','123'),sst=client('SST','Profissional de SST','789');
 const all=[a,b,rh,ceo,sst];
 async function sync(c){await new Promise(r=>setImmediate(r));await c.run('refreshSocial(true)')}
 async function direct(c){await new Promise(r=>setImmediate(r));await c.run('refreshDirect()')}
 for(const c of all)await sync(c);
 for(const [i,c] of [a,b,rh,ceo].entries()){
  c.run('go("direct")');await direct(c);
  await c.run('sendDirect("dm-send",{id:"inbox-message-1234-'+i+'",text:"PRIVATE '+c.name+'",name:user.name,avatar:"p3"})');
  c.run('go("'+(c===ceo?'reports':'dashboard')+'")');
 }
 await sync(sst);assert.equal(sst.run('messageUnreadCount()'),4);
 assert(sst.el('#toast').textContent.includes('nova mensagem'));
 assert.equal(sst.run('page'),'dashboard');assert.equal(+sst.el('#notification-count').textContent,4);
 sst.run('openNotificationCenter()');assert(sst.el('#message-center-list').innerHTML.includes('Ana'));
 assert(!sst.el('#message-center-list').innerHTML.includes('PRIVATE'));
 let idx=sst.run('messageUnreadGroups().findIndex(g=>g.name==="Ana")');
 sst.el('#message-center-list').onclick({target:{closest:()=>({dataset:{inboxIndex:String(idx)}})}});
 await direct(sst);assert.equal(sst.run('page'),'direct');
 assert(sst.el('#dm-list').innerHTML.includes('PRIVATE Ana'));assert.equal(sst.run('messageUnreadCount()'),3);
 await sst.run('sendDirect("dm-send",{id:"inbox-reply-1234",text:"Resposta para Ana",name:user.name,avatar:"p2"})');
 for(const c of [a,b,rh,ceo])await sync(c);
 assert.equal(a.run('messageUnreadCount()'),1);assert.equal(b.run('messageUnreadCount()'),0);
 assert.equal(rh.run('messageUnreadCount()'),0);assert.equal(ceo.run('messageUnreadCount()'),0);
 assert(!b.el('#toast').textContent.includes('nova mensagem'));
 a.run('openNotificationCenter()');assert(a.el('#message-center-list').innerHTML.includes('Equipe de SST'));
 a.el('#message-center-list').onclick({target:{closest:()=>({dataset:{inboxIndex:'0'}})}});
 await direct(a);assert.equal(a.run('messageUnreadCount()'),0);
 assert(a.el('#dm-list').innerHTML.includes('Resposta para Ana'));a.run('go("dashboard")');
 // read marker remains after session restart, and sender does not get a notification for own message.
 a.run('setProfile(null);sharedMode=true;sharedCode="";setProfile({name:"Ana",role:"Colaborador"})');await sync(a);
 assert.equal(a.run('messageUnreadCount()'),0);
 b.run('go("social")');await sync(b);b.el('#social-message').value='Mensagem geral';
 await b.run('sendSocialMessage($("#social-message"))');b.run('go("dashboard")');
 await sync(a);await sync(b);await sync(ceo);
 assert.equal(a.run('messageUnreadCount()'),1);assert.equal(b.run('messageUnreadCount()'),0);
 assert.equal(ceo.run('messageUnreadCount()'),0);assert.equal(ceo.el('#notifications').hidden,false);
 a.run('go("social")');await sync(a);assert.equal(a.run('messageUnreadCount()'),0);
 for(const c of all)c.run('setProfile(null);clearTimeout(toastTimer)');
 console.log('OK: alerta fora do chat, sino agregado, fila por conversa, retorno privado, leitura por conversa, persistência após sair, chat geral e acesso CEO.');
})().catch(e=>{console.error(e);process.exitCode=1})
