// SST Conecta – deploy reproducível do frontend empresarial de 31/12/2026.
// O código-fonte original em src/ não precisa ser enviado. Atualize server/ e api/ conforme o guia.
// Este build distribui exclusivamente a versão empacotada do frontend.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const vm = require('node:vm');
const root = path.join(__dirname, 'public');
const records = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'sst-frontend.json.gz'))));
const files = new Map();
for (const item of records) {
  if (!/^[\w.-]+(?:\/[\w.-]+)*$/.test(item.path) || item.path.split('/').some(s=>s==='.'||s==='..')) throw Error('Caminho inválido');
  if (files.has(item.path)) throw Error('Arquivo duplicado');
  const bytes = Buffer.from(item.data,'base64');
  if (crypto.createHash('sha256').update(bytes).digest('hex') !== item.sha256) throw Error('Arquivo corrompido: '+item.path);
  if (item.path.endsWith('.js')) new vm.Script(bytes.toString('utf8'), {filename:item.path});
  files.set(item.path,bytes);
}
for (const name of ['index.html','sw.js','release.json','manifest.webmanifest','apresentacao/sst-conecta.mp4']) if(!files.has(name)) throw Error('Arquivo ausente: '+name);
const html = files.get('index.html').toString('utf8');
for (const match of html.matchAll(/<script src="\/([^"]+)"><\/script>/g)) if(!files.has(match[1])) throw Error('Script ausente: '+match[1]);
if (/<script\s*>/i.test(html)) throw Error('Script inline inesperado');
for (const [name,bytes] of files) {
  const file=path.join(root,name);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,bytes);
}
console.log('SST Conecta:',JSON.parse(files.get('release.json')).release,'|',files.size,'arquivos verificados.');
