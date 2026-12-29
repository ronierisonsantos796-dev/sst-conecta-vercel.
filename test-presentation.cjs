const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');process.chdir(__dirname);
const scenes=JSON.parse(fs.readFileSync('src/presentation-data.json','utf8'));
const videoPath='public/apresentacao/sst-conecta.mp4';
assert(fs.statSync(videoPath).size>100000);
assert.equal(fs.readFileSync(videoPath).subarray(4,8).toString(),'ftyp');
assert(fs.readFileSync('public/apresentacao/legendas.vtt','utf8').includes('00:01:40.000'));assert(!/registro de ponto|bater ponto/i.test(fs.readFileSync('public/apresentacao/legendas.vtt','utf8')));assert(!/registro de ponto|bater ponto/i.test(fs.readFileSync('src/presentation-data.json','utf8')));
assert(fs.existsSync('public/apresentacao/capa.webp'));
const spoken=[],listeners={},chapter={dataset:{presentationSeek:'61.2'},classList:{toggle(){}}};
let cancelled=0,loaded=0;
const elements={voice:{setAttribute(){},textContent:''},status:{textContent:''},retry:{}};
const video={paused:true,ended:false,currentTime:0,isConnected:true,
 load(){loaded++},addEventListener(k,fn){listeners[k]=fn},
 pause(){this.paused=true;listeners.pause?.()},
 play(){this.paused=false;listeners.play?.();return Promise.resolve()}};
const host={querySelector(s){return {'#presentation-video':video,'#presentation-voice':elements.voice,'#presentation-status':elements.status,'#presentation-reload':elements.retry}[s]},querySelectorAll(){return [chapter]}};
const context={host,video,spoken,chapter,esc:String,heading:(a,b)=>a+b,voiceSupported:()=>true,
 window:{speechSynthesis:{speak:u=>spoken.push(u),cancel(){cancelled++},getVoices:()=>[{lang:'pt-BR'}]}},
 SpeechSynthesisUtterance:class{constructor(t){this.text=t}},dialog:{classList:{add(){},remove(){}},addEventListener(){}},
 document:{addEventListener(){}},$:()=>null,speechChannel:'',speechReading:false,stopNarration(ch){if(!ch||context.speechChannel===ch){context.window.speechSynthesis.cancel();context.speechChannel='';context.speechReading=false}}};
const ctx=vm.createContext(context),run=s=>vm.runInContext(s,ctx);
run(fs.readFileSync('src/presentation.js','utf8').replace('__PRESENTATION_SCRIPT__',JSON.stringify(scenes)));
assert.equal(run('presentationDuration'),100);assert.equal(run('PRESENTATION_CHAPTERS.length'),8);
assert(run('presentationMarkup()').includes('legendas.vtt'));
assert(run('presentationMarkup()').includes('Transcrição do vídeo'));
assert(run('presentationMarkup()').includes('Abrir vídeo diretamente'));
assert(run('PRESENTATION_MEDIA').startsWith('apresentacao/sst-conecta.mp4?v='));
run('bindPresentation(host)');
listeners.error();assert(elements.status.textContent.includes('Recarregar vídeo'));elements.retry.onclick();assert.equal(loaded,1);
video.play();assert.equal(spoken.length,0,'embedded audio means no browser narration');
assert(run('presentingWithVoice()'));assert.equal(elements.voice.textContent,'⏸ Pausar apresentação');
elements.voice.onclick();assert(video.paused);
elements.voice.onclick();assert(!video.paused);assert.equal(spoken.length,0);
chapter.onclick();assert.equal(video.currentTime,61.2);listeners.timeupdate();assert.equal(spoken.length,0);
video.pause();assert(!run('presentingWithVoice()'));assert(cancelled>0);
run('stopPresentation()');assert.equal(run('presentationVideo'),null);
assert(fs.readFileSync('src/app.js','utf8').includes("if(isCEO())return p==='reports';if(p==='presentation')return true;"));
console.log('OK: 100 s, 8 capítulos, mídia/legendas, transcrição, voz incorporada ao MP4 e ausência de síntese duplicada, pausa/seek, encerramento e CEO preservado (DOM e reprodução simulados).');
