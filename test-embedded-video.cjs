const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
process.chdir(__dirname);
const html=fs.readFileSync('public/index.html','utf8');
const map={
 'presentation-embedded-video':['sst-conecta.mp4','video/mp4'],
 'presentation-embedded-cover':['capa.webp','image/webp'],
 'presentation-embedded-captions':['legendas.vtt','text/vtt']
},encoded={},blobs=new Map();
for(const [id,[name]] of Object.entries(map)){
 const match=html.match(new RegExp('<template id="'+id+'">([A-Za-z0-9+/=]+)</template>'));
 assert(match,id+' is required');encoded[id]=match[1];assert.deepEqual(Buffer.from(encoded[id],'base64'),fs.readFileSync('public/apresentacao/'+name));
}
const context={document:{getElementById:id=>({content:{textContent:encoded[id]}})},URL:{createObjectURL(blob){const key='blob:local/'+blobs.size;blobs.set(key,blob);return key}},Blob,atob,Uint8Array,esc:String};
const scenes=fs.readFileSync('src/presentation-data.json','utf8');
const ctx=vm.createContext(context);vm.runInContext(fs.readFileSync('src/presentation.js','utf8').replace('__PRESENTATION_SCRIPT__',scenes),ctx);
(async()=>{
 const assets=vm.runInContext('presentationAssets()',ctx);assert.equal(assets.embedded,true);
 for(const [i,[name,type]] of Object.values(map).entries()){
  const b=blobs.get('blob:local/'+i);assert.equal(b.type,type);
  assert.deepEqual(Buffer.from(await b.arrayBuffer()),fs.readFileSync('public/apresentacao/'+name));
 }
 const markup=vm.runInContext('presentationMarkup()',ctx);
 assert(markup.includes('src="blob:local/0"'));assert(markup.includes('poster="blob:local/1"'));assert(markup.includes('src="blob:local/2"'));
 assert(markup.includes('download="SST-Conecta-Video-Institucional-Narrado.mp4"'));
 assert(vm.runInContext('presentationAssets()',ctx)===assets);assert.equal(blobs.size,3);
 assert(JSON.parse(fs.readFileSync('public/release.json')).embeddedVideo);
 assert(JSON.parse(fs.readFileSync('vercel.json')).headers[0].headers.some(h=>h.key==='Content-Security-Policy'&&h.value.includes("media-src 'self' blob:")));
 console.log('OK: MP4, capa e legendas extraídos byte a byte do HTML, URLs Blob válidas e navegação sem dependência do arquivo externo.');
})().catch(e=>{console.error(e);process.exitCode=1});
