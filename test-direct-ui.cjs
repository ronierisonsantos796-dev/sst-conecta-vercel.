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
 async function sync(c){await new Promise(r=>setImmediate(r));await c.run('refreshDirect()')}
 for(const c of all){assert(c.run('allowed("direct")'));c.run('go("direct")');await sync(c);assert(c.el('#content').innerHTML.includes('dm-form'))}
 assert(!ceo.run('allowed("social")'));assert(!ceo.run('allowed("dashboard")'));
 for(const [i,c] of [a,b,rh,ceo].entries()){
  await c.run('sendDirect("dm-send",{id:"message-1234567-'+i+'",text:"Olá SST, '+c.name+'",name:user.name,avatar:"p4"})');
  assert(c.el('#dm-list').innerHTML.includes('Olá SST'));
 }
 await sync(sst);assert.equal(sst.run('dmThreads.length'),4);
 assert(sst.el('#dm-threads').innerHTML.includes('CEO'));assert(sst.el('#dm-threads').innerHTML.includes('RH'));
 for(const c of [a,b,rh,ceo]){
  sst.run('dmSelected=dmThreads.find(t=>t.name==='+JSON.stringify(c.name)+').id;dmRevision=""');
  await sync(sst);
  assert(sst.el('#dm-list').innerHTML.includes('Olá SST, '+c.name));
  await sst.run('sendDirect("dm-send",{id:"reply-"+dmThread.id,text:"Resposta SST a "+dmThread.name,name:user.name,avatar:"p3"})');
  await sync(c);assert(c.el('#dm-list').innerHTML.includes('Resposta SST a '+c.name));
 }
 assert(!a.el('#dm-list').innerHTML.includes('Resposta SST a Bruno'));
 assert(!ceo.el('#dm-list').innerHTML.includes('Resposta SST a Ana'));
 for(const c of all)c.run('setProfile(null);clearTimeout(toastTimer)');
 console.log('OK: quatro perfis na interface simulada, fila SST, resposta para cada perfil e isolamento das conversas.');
})().catch(e=>{console.error(e);process.exitCode=1})
