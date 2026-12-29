const A11Y_VOICE_KEY='sstConectaVoiceEnabled_v1';
let voiceEnabled=load(A11Y_VOICE_KEY,false)===true;
let speechEpoch=0,speechChannel='',speechReading=false;
const voiceSupported=()=>typeof window.speechSynthesis?.speak==='function'&&typeof globalThis.SpeechSynthesisUtterance==='function';
function speechText(text){
 return String(text??'').replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g,'$1')
  .replace(/https?:\/\/[^\s]+/g,' link da fonte ')
  .replace(/\*\*|__|```|`/g,'').replace(/^\s*(?:#{1,6}|[>*-])\s+/gm,'')
  .replace(/\bNR\s*[-–]\s*(\d+)/gi,'NR $1').replace(/\s+/g,' ').trim();
}
function speechChunks(text,max=180){
 const result=[];let rest=speechText(text);
 while(rest.length>max){
  const head=rest.slice(0,max+1);
  let split=Math.max(head.lastIndexOf('. ')+1,head.lastIndexOf('? ')+1,head.lastIndexOf('! ')+1,head.lastIndexOf('; ')+1);
  if(split<max*.45)split=head.lastIndexOf(' ');
  if(split<1)split=max;
  result.push(rest.slice(0,split).trim());rest=rest.slice(split).trim();
 }
 if(rest)result.push(rest);return result;
}
function stopNarration(channel){
 if(channel&&speechChannel!==channel)return;
 speechEpoch++;speechReading=false;speechChannel='';
 try{window.speechSynthesis?.cancel?.()}catch{}
}
function speakNarrative(text,channel='navigation'){
 if(!voiceEnabled||!voiceSupported()||!text||presentingWithVoice())return false;
 const chunks=speechChunks(text);if(!chunks.length)return false;
 stopNarration();
 const epoch=speechEpoch,synth=window.speechSynthesis;
 const voices=synth.getVoices?.()||[],br=voices.find(v=>String(v.lang).toLowerCase()==='pt-br')||voices.find(v=>String(v.lang).toLowerCase().startsWith('pt'));
 speechChannel=channel;speechReading=channel==='game'||channel==='chat';
 let index=0;
 function next(){
  if(epoch!==speechEpoch||!voiceEnabled)return;
  if(index>=chunks.length){speechReading=false;speechChannel='';return}
  try{
   const u=new SpeechSynthesisUtterance(chunks[index++]);
   u.lang='pt-BR';u.rate=.95;if(br)u.voice=br;
   u.onend=next;
   u.onerror=()=>{if(epoch===speechEpoch){speechReading=false;speechChannel=''}};
   synth.speak(u);
  }catch{if(epoch===speechEpoch){speechReading=false;speechChannel=''}}
 }
 next();return true;
}
function speakNavigation(text){return speakNarrative(text,'navigation')}
function voiceButtons(){
 for(const id of ['#voice-login','#voice-header','#voice-chat']){
  const b=$(id);if(!b)continue;
  b.textContent=voiceEnabled?'🔊 Narração: ligada':'🔈 Narração: desligada';
  b.setAttribute?.('aria-pressed',String(voiceEnabled));
  b.setAttribute?.('aria-label',voiceEnabled?'Desativar narração por voz':'Ativar narração por voz');
 }
 const stop=$('#chat-stop-voice');if(stop)stop.hidden=!voiceEnabled;
}
function toggleVoice(){
 if(!voiceEnabled&&!voiceSupported()){notify('Este navegador não oferece narração por voz. Você ainda pode usar o leitor de tela do dispositivo.');return}
 voiceEnabled=!voiceEnabled;
 try{localStorage.setItem(A11Y_VOICE_KEY,JSON.stringify(voiceEnabled))}catch{}
 voiceButtons();
 const chatOpen=user&&!isCEO()&&!$('#chat').hidden;
 if(chatOpen)renderChat();
 if(user&&page==='game')render();
 if(!voiceEnabled){stopNarration();return}
 if(chatOpen){
  const last=chatHistory.slice().reverse().find(x=>x.role==='assistant');
  if(last){readChatResponse(last);return}
 }
 if(user&&page==='game'&&gameState&&!gameState.finished){speakMissionQuestion('Narração por voz ativada. ');return}
 speakNavigation('Narração por voz ativada. '+(user?'Você está na aba '+($('#breadcrumb')?.textContent||''):'Tela de acesso do SST Conecta.'));
}
function announcePage(){
 const n=navs.find(x=>x[0]===page);
 if(!n)return;
 const label='Você está na aba '+(page==='reports'&&isCEO()?'Relatório estratégico':n[2])+'. ';
 if(page==='game'&&gameState&&!gameState.finished)speakMissionQuestion(label);
 else speakNavigation(label);
}
function chatAnswerForSpeech(message){
 let answer=String(message?.text||'');
 // Também reconhece mensagens de fallback guardadas pela versão anterior.
 if(message?.mode==='local'){
  const legacyMarker=/\n\s*\n(?:Resposta alternativa da biblioteca|Biblioteca local):\s*\n/i;
  const match=legacyMarker.exec(answer);if(match)answer=answer.slice(match.index+match[0].length);
 }
 // Nunca verbalizar o aviso técnico, mesmo se veio em uma resposta marcada como IA.
 return answer.replace(/IA n[aã]o dispon[ií]vel ou n[aã]o configurada[.!;:]?\s*;?/gi,'').trim();
}
function readChatResponse(message){
 if(!message||message.role!=='assistant')return;
 const answer=chatAnswerForSpeech(message);if(!answer)return;
 const titles=(message.sources||[]).map(x=>x.title).filter(Boolean);
 speakNarrative('Resposta do SST Assistente. '+answer+(titles.length?' Fontes consultadas: '+titles.join('. '):''),'chat');
}
function initAccessibility(){
 voiceButtons();
 $('#voice-login').onclick=toggleVoice;$('#voice-header').onclick=toggleVoice;$('#voice-chat').onclick=toggleVoice;
 $('#chat-stop-voice').onclick=()=>stopNarration('chat');
 document.addEventListener('focusin',e=>{
  // Keep a multi-part question/answer readable without cutting it at every focus change.
  if(!voiceEnabled||speechReading)return;
  const t=e.target,tag=t?.tagName?.toLowerCase();
  if(!tag||!['button','input','select','textarea','a'].includes(tag)||['voice-login','voice-header','voice-chat','chat-stop-voice'].includes(t.id))return;
  const label=t.getAttribute?.('aria-label')||t.labels?.[0]?.textContent||(['button','a'].includes(tag)?t.textContent:'');
  if(label)speakNavigation(label.trim().replace(/\s+/g,' ').slice(0,160));
 });
}
