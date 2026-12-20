process.chdir(__dirname);
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('src/intro.js','utf8');
function setup(reduced=false,withAudio=true){
 let now=0,serial=0,plays=0,closes=0,focused=0;const timers=new Map();
 const el=()=>({hidden:true,inert:false,textContent:'',attrs:{},classList:{values:new Set(),add(x){this.values.add(x)},remove(x){this.values.delete(x)}},focus(){focused++},querySelector(){return{focus(){focused++}}},setAttribute(k,v){this.attrs[k]=v}});
 const nodes={'#intro':el(),'#skip-intro':el(),'#intro-sound':el(),'#login':el()};
 nodes['#login'].hidden=false;nodes['#intro-sound'].hidden=false;
 const audio=class{constructor(){this.state='suspended';this.destination={};this.currentTime=0}async resume(){this.state='running'}async close(){this.state='closed';closes++}createGain(){return{gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}createOscillator(){return{frequency:{value:0},connect(){},start(){plays++},stop(){}}}};
 const window={matchMedia:()=>({matches:reduced}),...(withAudio?{AudioContext:audio}:{})};
 const fakeDate={now:()=>now};
 const context=vm.createContext({window,$:s=>nodes[s],Date:fakeDate,console,setTimeout:(f,delay)=>{const k=++serial;timers.set(k,{f,at:now+delay});return k},clearTimeout:k=>timers.delete(k)});
 vm.runInContext(code+'\ninitIntro();',context);
 function tick(to){for(;;){const ready=[...timers.entries()].filter(([k,v])=>v.at<=to).sort((a,b)=>a[1].at-b[1].at)[0];if(!ready)break;const [k,v]=ready;timers.delete(k);now=v.at;v.f()}now=to}
 return{nodes,tick,get plays(){return plays},get closes(){return closes},get focused(){return focused},get timerCount(){return timers.size}}
}
(async()=>{
 const auto=setup();assert.equal(auto.nodes['#intro'].hidden,false);assert.equal(auto.nodes['#login'].inert,true);assert.equal(auto.plays,0);
 auto.tick(2999);assert.equal(auto.nodes['#intro'].hidden,false);assert.equal(auto.plays,0);auto.tick(4600);assert(auto.nodes['#intro'].classList.values.has('intro-leaving'));auto.tick(5000);assert.equal(auto.nodes['#intro'].hidden,true);assert.equal(auto.nodes['#login'].inert,false);assert.equal(auto.timerCount,0);
 const skip=setup();skip.tick(1000);skip.nodes['#skip-intro'].onclick();assert.equal(skip.nodes['#intro'].hidden,true);assert.equal(skip.nodes['#login'].inert,false);assert.equal(skip.timerCount,0);
 const escape=setup();let prevented=false;escape.nodes['#intro'].onkeydown({key:'Escape',preventDefault(){prevented=true}});assert(prevented);assert(escape.nodes['#intro'].hidden);
 const reduced=setup(true);assert(reduced.nodes['#intro'].hidden);assert.equal(reduced.nodes['#login'].inert,false);assert.equal(reduced.timerCount,0);
 const unsupported=setup(false,false);assert(unsupported.nodes['#intro-sound'].hidden);unsupported.nodes['#skip-intro'].onclick();
 const sound=setup();sound.tick(1500);await sound.nodes['#intro-sound'].onclick();assert.equal(sound.nodes['#intro-sound'].attrs['aria-pressed'],'true');assert.equal(sound.plays,0);sound.tick(3000);assert.equal(sound.plays,3);sound.tick(5000);assert.equal(sound.closes,1);
 const off=setup();off.tick(1000);await off.nodes['#intro-sound'].onclick();await off.nodes['#intro-sound'].onclick();assert.equal(off.nodes['#intro-sound'].attrs['aria-pressed'],'false');off.tick(5000);assert.equal(off.plays,0);
 console.log('OK: intro de 5 s, fade, pular, Esc, preferência de movimento reduzido, áudio opt-in no momento da marca, cancelar áudio e liberar login (DOM e AudioContext simulados).')
})().catch(e=>{console.error(e);process.exitCode=1});
