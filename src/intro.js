// The visual intro never blocks initialization. Reduced-motion users skip it.
// A short synthesized, original chime is opt-in only (no autoplay, no network).
const INTRO_DURATION=5000, INTRO_FADE_START=4600, INTRO_BRAND_AT=3000;
function initIntro(){
 const intro=$('#intro'),skip=$('#skip-intro'),sound=$('#intro-sound'),login=$('#login');
 if(!intro||!skip||!login||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
 const started=Date.now();let closed=false,fadeTimer,endTimer,soundTimer,context=null,enabled=false,startingSound=false,tones=[];
 const Audio=window.AudioContext||window.webkitAudioContext;
 function silence(){
   clearTimeout(soundTimer);
   for(const t of tones){try{t.stop()}catch{}}
   tones=[];
   if(context){try{Promise.resolve(context.close()).catch(()=>{})}catch{}context=null}
 }
 function finish(){
   if(closed)return;
   closed=true;clearTimeout(fadeTimer);clearTimeout(endTimer);silence();
   intro.hidden=true;intro.classList.remove('intro-leaving');login.inert=false;
   if(!login.hidden)login.querySelector('input[name=name]')?.focus();
 }
 function playChime(){
   if(closed||!enabled||!context||context.state!=='running')return;
   const now=context.currentTime;
   [523.25,659.25,783.99].forEach((f,i)=>{
     const o=context.createOscillator(),v=context.createGain(),at=now+i*.11;
     o.type='sine';o.frequency.value=f;v.gain.setValueAtTime(.0001,at);v.gain.exponentialRampToValueAtTime(.035,at+.025);v.gain.exponentialRampToValueAtTime(.0001,at+.28);o.connect(v);v.connect(context.destination);o.start(at);o.stop(at+.3);tones.push(o)
   });
 }
 function setSound(on){enabled=on;if(sound){sound.textContent=on?'♪ Som ativado':'♪ Ativar som';sound.setAttribute('aria-pressed',String(on))}}
 intro.hidden=false;login.inert=true;
 skip.onclick=finish;
 intro.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();finish()}};
 if(sound){
   if(!Audio){sound.hidden=true}else{
     sound.onclick=async()=>{
       if(closed||startingSound)return;
       if(enabled){setSound(false);silence();return}
       startingSound=true;try{context=new Audio();await context.resume();if(closed){silence();return}setSound(true);const wait=Math.max(0,INTRO_BRAND_AT-(Date.now()-started));soundTimer=setTimeout(playChime,wait)}
       catch{setSound(false);silence()}finally{startingSound=false}
     };
   }
 }
 fadeTimer=setTimeout(()=>{if(!closed)intro.classList.add('intro-leaving')},INTRO_FADE_START);
 endTimer=setTimeout(finish,INTRO_DURATION);
 skip.focus({preventScroll:true});
}
