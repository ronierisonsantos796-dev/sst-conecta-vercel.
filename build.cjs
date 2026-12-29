const fs=require('node:fs'),crypto=require('node:crypto');process.chdir(__dirname);const base='src/',out='public/';
// Distribuição confiável: as mídias-fonte são copiadas no build, mesmo com public/ limpo.
const assetRoot=base+'assets/',mediaRoot=out+'apresentacao/',avatarRoot=out+'avatars/';
fs.mkdirSync(mediaRoot,{recursive:true});fs.mkdirSync(avatarRoot,{recursive:true});
const avatarData={};
for(let i=1;i<=9;i++){
 const name='p'+i+'.webp',raw=fs.readFileSync(assetRoot+'avatars/'+name);
 if(raw.length<100||raw.toString('ascii',8,12)!=='WEBP')throw Error('Avatar inválido: '+name);
 fs.writeFileSync(avatarRoot+name,raw);
 avatarData['p'+i]='data:image/webp;base64,'+raw.toString('base64');
}
for(const name of ['sst-conecta.mp4','capa.webp','legendas.vtt']){
 const src=assetRoot+'apresentacao/'+name,raw=fs.readFileSync(src);
 if(name.endsWith('.mp4')&&(raw.length<100000||raw.toString('ascii',4,8)!=='ftyp'))throw Error('Vídeo MP4 indisponível ou inválido.');
 if(name.endsWith('.webp')&&raw.toString('ascii',8,12)!=='WEBP')throw Error('Capa de vídeo inválida.');
 if(name.endsWith('.vtt')&&!raw.toString('utf8').startsWith('WEBVTT'))throw Error('Legendas inválidas.');
 fs.writeFileSync(mediaRoot+name,raw);
}
const mediaRevision=crypto.createHash('sha256').update(fs.readFileSync(mediaRoot+'sst-conecta.mp4')).digest('hex').slice(0,12);
const dataImage=name=>'data:image/webp;base64,'+fs.readFileSync(base+'assets/'+name+'.webp').toString('base64');
let h=fs.readFileSync(base+'index.html','utf8'),css=fs.readFileSync(base+'styles.css','utf8').replace('__MASCOT_DATA__',dataImage('tecnico')).replace('__INTRO_WALK__',dataImage('intro-walk')).replace('__INTRO_ADJUST__',dataImage('intro-adjust')).replace('__INTRO_WAVE__',dataImage('intro-wave')).replace('__BRAND_DATA__','data:image/png;base64,'+fs.readFileSync(base+'assets/brand-mark.png').toString('base64'));
h=h.replace(/<link rel="stylesheet" href="styles.css"><script src="seed.js" defer><\/script><script src="normas.js" defer><\/script><script src="app.js" defer><\/script>/,'<style>'+css+'</style>');
h=h.replace('id="login" class="login-screen" hidden','id="login" class="login-screen"');
h=h.replace('<form id="login-form">','<div id="load-message" class="load-message" role="status">Carregando SST Conecta…</div><noscript><div class="load-message boot-error">Habilite o JavaScript para utilizar o aplicativo.</div></noscript><form id="login-form">');
h=h.replace('<option>Profissional de SST</option><option>RH</option><option>Colaborador</option>','<option>Profissional de SST</option><option>CEO</option><option>RH</option><option>Colaborador</option>');
h=h.replace('<button class="primary full">Entrar na demonstração</button>','<label>Modo de acesso<select name="mode"><option value="shared">Compartilhado · online</option><option value="local">Local · demonstração com PIN</option></select></label><label id="access-wrap"><span id="access-label">Código do perfil</span><input type="text" name="access" maxlength="3" inputmode="numeric" pattern="[0-9]{3}" autocomplete="off" placeholder="Digite os 3 números"></label><p id="login-error" class="form-error" role="alert"></p><button type="submit" class="primary full" disabled>Entrar na demonstração</button>');
h=h.replace('<small>Não é uma autenticação real. Use apenas informações fictícias. Não utilize senhas ou dados pessoais.</small>','<small id="login-note">Ambiente de demonstração. Use somente dados fictícios.</small>');
h=h.replace('Protótipo acadêmico · Dados fictícios · Armazenamento neste navegador','SST Conecta · Utilize apenas dados fictícios');
h=h.replace('name="question" maxlength="600"','name="question" maxlength="3000"');
const boot=`window.sstReady=false;function showStartupError(){if(window.sstReady)return;const el=document.getElementById('load-message');if(el){el.hidden=false;el.classList.add('boot-error');el.textContent='Não foi possível iniciar o SST Conecta. Atualize a página (Ctrl + F5).';}const l=document.getElementById('login'),a=document.getElementById('app');if(l)l.hidden=false;if(a)a.hidden=true;}window.addEventListener('error',showStartupError);window.addEventListener('load',()=>{if(!window.sstReady)showStartupError()});`;
let files=['nr-details.js','normas.js','dds.js','shared.js','app.js','undo.js','revisions.js','extra.js','game.js','participation-ui.js','accessibility.js','camera.js','intro.js','pwa.js','presentation.js','social.js','message-inbox.js','followups.js','direct-chat.js','voice-call.js','firstaid.js'];
let bundle="'use strict';\n"+fs.readFileSync("server/metrics.mjs","utf8").replace(/^export /gm,"")+"\n"+fs.readFileSync("server/participation.mjs","utf8").replace(/^export /gm,"")+"\n"+files.map(f=>fs.readFileSync(base+f,'utf8').replace('__PRESENTATION_SCRIPT__',()=>JSON.stringify(JSON.parse(fs.readFileSync(base+'presentation-data.json','utf8')))).replace('__SOCIAL_AVATAR_DATA__',()=>JSON.stringify(avatarData)).replaceAll('__MEDIA_REVISION__',mediaRevision)).join('\n')+`
const loginForm=$('#login-form');
const modeSelect=loginForm.querySelector('[name=mode]');
modeSelect.value=typeof location!=='undefined'&&location.protocol==='https:'?'shared':'local';
modeSelect.addEventListener('change',updateLoginMode);loginForm.querySelector('[name=role]').addEventListener('change',updateLoginMode);
prefillLastProfile();updateLoginMode();$('#load-message').hidden=true;loginForm.querySelector('button[type=submit]').disabled=false;window.sstReady=true;
if(!readLoginSession())initIntro();initPwa();initCorporateTheme();initAccessibility();initPresentation();initSocial();initMessageInbox();initFollowups();initVoiceCalls();initFirstAid();restoreLoginSession();
`;
if(/<\/script/i.test(bundle))throw Error('unexpected script close');
// Inline the actual movie, poster and captions as inert text. Only decode on opening the player.
const mediaTemplates=[
 ['presentation-embedded-video','sst-conecta.mp4'],
 ['presentation-embedded-cover','capa.webp'],
 ['presentation-embedded-captions','legendas.vtt']
].map(([id,name])=>'<template id="'+id+'">'+fs.readFileSync(mediaRoot+name).toString('base64')+'</template>').join('\n');
h=h.replace('</body>',mediaTemplates+'\n<script>'+boot+'</script>\n<script>'+bundle+'</script>\n</body>');
fs.writeFileSync(out+'index.html',h);fs.writeFileSync('bundle-v7_0.js',bundle);
const hashes=[boot,bundle].map(s=>"'sha256-"+crypto.createHash('sha256').update(s).digest('base64')+"'");
const csp="default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' "+hashes.join(' ')+"; connect-src 'self'; media-src 'self' blob:; manifest-src 'self'; worker-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'";
const headers=[
 {source:"/(.*)",headers:[{key:"X-Content-Type-Options",value:"nosniff"},{key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},{key:"Permissions-Policy",value:"camera=(self), microphone=(self)"},{key:"X-Frame-Options",value:"DENY"},{key:"Content-Security-Policy",value:csp}]},
 {source:"/",headers:[{key:"Cache-Control",value:"no-cache"}]},
 {source:"/index.html",headers:[{key:"Cache-Control",value:"no-cache"}]},
 {source:"/sw.js",headers:[{key:"Cache-Control",value:"no-cache"}]},
 {source:"/manifest.webmanifest",headers:[{key:"Content-Type",value:"application/manifest+json"},{key:"Cache-Control",value:"no-cache"}]}
];
const release={release:'ia-conversa-instalacao-clean-2026-12-28',mediaRevision,embeddedVideo:true,features:['animacao-pensando','contexto-ampliado','conexao-ia-diagnostico','instalacao-compacta','sem-registro-ponto','conversa-livre-sst','dds-completo','sem-qr-code','assistente-ferramentas','chat','avatares','apresentacao','ligacoes','primeiros-socorros','notificacoes-chat','sem-gestao-epis','trilha-instrumental','sessao-identidade','presenca-por-navegador','presenca-atomica','gestao-conversas-privada','identidade-corporativa','tema-escuro','logo-proprio','intro-marca-animada','apresentacao-corporativa','simbolo-pessoas-conectadas'],videoBytes:fs.statSync(mediaRoot+'sst-conecta.mp4').size};
fs.writeFileSync(out+'release.json',JSON.stringify(release,null,2)+'\n');
headers.push({source:'/release.json',headers:[{key:'Cache-Control',value:'no-store'}]});
headers.push({source:'/apresentacao/sst-conecta.mp4',headers:[{key:'Content-Type',value:'video/mp4'},{key:'Cache-Control',value:'no-cache'}]});
headers.push({source:'/apresentacao/legendas.vtt',headers:[{key:'Content-Type',value:'text/vtt; charset=utf-8'}]});
const conf={$schema:"https://openapi.vercel.sh/vercel.json",framework:null,buildCommand:"node build.cjs",outputDirectory:"public",functions:{"api/*.js":{maxDuration:60}},headers};
fs.writeFileSync('vercel.json',JSON.stringify(conf,null,2)+'\n');
if(fs.existsSync(out+'_headers'))fs.unlinkSync(out+'_headers');
console.log('Arquivo HTML autocontido:',Buffer.byteLength(h),'bytes');
