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
 function client(name){
  const elements=new Map();
  const document={querySelector:s=>{if(!elements.has(s))elements.set(s,new El);return elements.get(s)},addEventListener(){},createElement:()=>new El,createTextNode:x=>x,hidden:false};
  const window={scrollTo(){}};
  const ctx=vm.createContext({document,localStorage:storage(),sessionStorage:storage(),window,structuredClone,crypto:require('node:crypto').webcrypto,URL,URLSearchParams,Blob,AbortSignal,setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},console,location:{protocol:'https:',search:''},fetch:async(url,opts)=>url==='/api/social'?handle(new Request('http://localhost/api/social',{method:'POST',body:opts.body})):new Response(JSON.stringify({data:{},revision:'mock'}))});
  const run=s=>vm.runInContext(s,ctx);
  run(bundle);assert(window.sstReady);
  run('sharedMode=true;sharedCode="";setProfile({name:'+JSON.stringify(name)+',role:"Colaborador"})');
  return{run,el:s=>document.querySelector(s),name};
 }
 const a=client('Ana'),b=client('Bruno');
 async function sync(c){await new Promise(r=>setImmediate(r));await c.run('refreshSocial(true)')}
 await sync(a);await sync(b);assert.equal(a.el('#social-online').textContent,'2 online');assert.equal(b.el('#social-online').textContent,'2 online');
 for(const c of [a,b]){assert(c.run('allowed("social")'));c.run('go("social")');await sync(c);assert(c.el('#content').innerHTML.includes('Chat dos colaboradores'))}
 assert(a.el('#social-list').innerHTML.includes('Nenhuma mensagem'));
 a.run('openSocialProfile()');assert(a.el('#dialog-body').innerHTML.includes('data-avatar-choice="p9"'));
 a.run('chooseSocialAvatar("p4");dialog.close()');assert(a.el('#avatar').innerHTML.includes('data-avatar-id="p4"'));
 a.el('#social-message').value='Olá, equipe! <script>teste</script>';
 await a.run('sendSocialMessage($("#social-message"))');assert.equal(a.el('#social-message').value,'');assert(a.el('#social-list').innerHTML.includes('&lt;script&gt;'));
 b.el('#social-message').value='rascunho';await sync(b);assert.equal(b.el('#social-message').value,'rascunho');assert(b.el('#social-list').innerHTML.includes('Olá, equipe!'));assert(b.el('#social-list').innerHTML.includes('data-avatar-id="p4"'));assert(!b.el('#social-list').innerHTML.includes('<script>'));
 b.run('chooseSocialAvatar("p9")');b.el('#social-message').value='Bom dia, Ana!';await b.run('sendSocialMessage($("#social-message"))');await sync(a);assert(a.el('#social-list').innerHTML.includes('Bom dia, Ana!'));
 await a.run('deleteSocialMessage(socialMessages.find(m=>m.mine).id)');await sync(b);assert(!b.el('#social-list').innerHTML.includes('Olá, equipe!'));
 a.run('setProfile(null);clearTimeout(toastTimer)');await sync(b);assert.equal(b.el('#social-online').textContent,'1 online');
 a.run('setProfile({name:"Ana",role:"Colaborador"});go("social")');assert(a.el('#avatar').innerHTML.includes('data-avatar-id="p4"'));assert(a.el('#content').innerHTML.includes('modo Compartilhado'));assert(a.el('#social-online').textContent==='Modo local');
 assert(!/<textarea[^>]*disabled/.test(a.el('#content').innerHTML));assert(a.el('#content').innerHTML.includes('data-shared-chat'));assert(/id="social-send"[^>]*disabled/.test(a.el('#content').innerHTML));
 for(const role of ['CEO','RH','Profissional de SST']){a.run('setProfile({name:"Gestor",role:'+JSON.stringify(role)+'})');assert(!a.run('allowed("social")'))}
 a.run('setProfile(null);clearTimeout(toastTimer)');b.run('setProfile(null);clearTimeout(toastTimer)');
 for(let i=1;i<=9;i++){const file=fs.readFileSync('public/avatars/p'+i+'.webp');assert.equal(file.subarray(8,12).toString(),'WEBP');assert.equal(a.run('SOCIAL_AVATAR_DATA.p'+i),'data:image/webp;base64,'+file.toString('base64'))}
 console.log('OK: dois clientes JavaScript simulados usando a mesma API, avatares persistentes, mensagens, rascunho, escape HTML, exclusão, contagem e acesso local/por perfil.');
})().catch(e=>{console.error(e);process.exitCode=1})
