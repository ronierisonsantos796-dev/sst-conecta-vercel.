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
  const track={kind:'audio',enabled:true,stopped:false,stop(){this.stopped=true}};
  const stream={getTracks:()=>[track],getAudioTracks:()=>[track]};
  class Peer{constructor(){this.iceGatheringState='complete';this.connectionState='new';}addTrack(){} async createOffer(){return{type:'offer',sdp:'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'}}async createAnswer(){return{type:'answer',sdp:'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'}}async setLocalDescription(d){this.localDescription=d}async setRemoteDescription(d){this.remoteDescription=d;this.connectionState='connected';this.onconnectionstatechange?.()} close(){this.connectionState='closed'}}
  const ctx=vm.createContext({navigator:{mediaDevices:{getUserMedia:async()=>stream}},RTCPeerConnection:Peer,document,localStorage:storage(),sessionStorage:storage(),window,structuredClone,crypto:require('node:crypto').webcrypto,URL,URLSearchParams,Blob,AbortSignal,setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},console,location:{protocol:'https:',search:''},fetch:async(url,opts)=>url==='/api/social'?handle(new Request('http://localhost/api/social',{method:'POST',body:opts.body})):new Response(JSON.stringify({data:{},revision:'mock'}))});
  const run=s=>vm.runInContext(s,ctx);
  run(bundle);assert(window.sstReady);
  run('sharedMode=true;sharedCode='+JSON.stringify(code)+';setProfile({name:'+JSON.stringify(name)+',role:'+JSON.stringify(role)+'})');
  return{run,el:s=>document.querySelector(s),name};
 }

 const a=client('Ana'),b=client('Bruno'),rh=client('RH','RH','456'),ceo=client('CEO','CEO','123'),sst=client('SST','Profissional de SST','789');
 const all=[a,b,rh,ceo,sst];
 await new Promise(r=>setImmediate(r));
 assert(a.run('allowed("calls")'));assert(sst.run('allowed("calls")'));assert(!ceo.run('allowed("calls")'));assert(!rh.run('allowed("calls")'));
 a.run('go("calls")');sst.run('go("calls")');
 assert(a.el('#content').innerHTML.includes('tel:192'));assert(a.el('#vc-body').innerHTML.includes('Ligar para SST'));
 await a.run('vcDial()');assert.equal(a.run('vcCall.status'),'ringing');
 await sst.run('vcLastSync=0;vcSync()');assert.equal(sst.run('vcIncoming.length'),1);
 assert(sst.el('#vc-body').innerHTML.includes('Atender'));
 await sst.run('vcDial(vcIncoming[0].id)');
 await a.run('vcSync()');assert(a.run('vcConnected'));assert(sst.run('vcConnected'));
 assert(a.run('vcPC.remoteDescription.type')==='answer');
 await a.run('vcEnd()');await sst.run('vcSync()');
 assert(!a.run('vcStream'));assert(!sst.run('vcId'));assert(!sst.run('vcStream'));
 a.run('go("firstaid")');assert(a.run('FA_LESSONS.length')===23);assert(a.el('#content').innerHTML.includes('Convulsão'));
 a.run('faQuery="convulsao";faRefresh()');assert(a.el('#fa-list').innerHTML.includes('convulsao'));
 a.run('faId="convulsao";faStep=1;faRefresh()');assert(a.el('#fa-lesson').innerHTML.includes('Como ajudar'));
 a.run('faMode="text";faRefresh()');assert.equal((a.el('#fa-lesson').innerHTML.match(/class="fa-reading"/g)||[]).length,4);
 assert(rh.run('allowed("firstaid")'));assert(!ceo.run('allowed("firstaid")'));
 for(const c of all)c.run('setProfile(null);clearTimeout(toastTimer)');
 console.log('OK: interface de ligação entre 2 clientes simulados, mídia simulada, atendimento, encerramento, navegação, 23 temas, pesquisa, 4 etapas e texto completo.');
})().catch(e=>{console.error(e);process.exitCode=1})
