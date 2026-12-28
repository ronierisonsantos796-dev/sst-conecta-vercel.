// Autorização por PIN no servidor. Só a sessão assinada e temporária (não o PIN) é mantida na aba.
let sharedMode=false,sharedCode='',sharedBusy=false,sharedTimer=null,sharedError='',sharedRevision='';
function emptyData(){return {...Object.fromEntries(GROUPS.map(g=>[g,[]])),history:[]}}
function normalizeData(v){return {...Object.fromEntries([...GROUPS,'history'].map(g=>[g,Array.isArray(v?.[g])?v[g]:[]])),...(v?.metrics?{metrics:v.metrics}:{}),...(Array.isArray(v?.followups)?{followups:v.followups}:{})}}
async function sharedCall(operation,payload={}){
 const r=await fetch('/api/registros',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation,role:user?.role,code:sharedCode,...(user?.role==='Colaborador'?{followToken:getFollowIdentity()?.token}:{}),...payload}),signal:AbortSignal.timeout(20000)});
 let resp;try{resp=await r.json()}catch{throw Error('Servidor compartilhado indisponível. Publique o projeto completo na Vercel.')}
 if(!r.ok)throw Object.assign(Error(resp.error||'Não foi possível sincronizar.'),{status:r.status});return resp;
}
async function sharedRequest(operation,changes=[]){const result=await sharedCall(operation,{changes});if(operation==='read')sharedRevision=result.revision||'';return normalizeData(result.data)}
function buildChanges(before,after){const result=[];for(const g of [...GROUPS,'history']){const a=before[g]||[],b=after[g]||[];if(a.some(v=>!b.some(x=>x.id===v.id)))throw Error('Não é permitido apagar registros compartilhados.');for(const v of b){const old=a.find(x=>x.id===v.id);if(!old)result.push({group:g,value:v});else if(JSON.stringify(old)!==JSON.stringify(v))result.push({group:g,value:v,before:old})}}return result}
async function persistShared(mutator,track=true){
 if(sharedBusy||undoBusy){notify('Aguarde a sincronização atual.');return false}
 sharedBusy=true;const before=cloneValue(data);
 try{
  mutator();const changes=buildChanges(before,data);if(!changes.length)return true;
  if(track){
   const id=uid(),undoToken=makeUndoToken(),start=Date.now(),resp=await sharedCall('record-change',{changes,id,undoToken});
   data=normalizeData(resp.data);rememberSharedRevision(resp,id,undoToken,start,revisionLabel(changes));
  }else data=await sharedRequest('commit',changes);
  sharedError='';if(user?.role==='Colaborador')refreshFollowups();return true;
 }catch(err){data=before;notify(err.message||'Não foi possível salvar no servidor. O registro não foi confirmado.');return false}finally{sharedBusy=false}
}
async function refreshShared(){
 if(!sharedMode||sharedBusy||!user||document.hidden||dialog.open)return false;
 const actor=user;sharedBusy=true;
 try{
  const result=await sharedCall('read',{knownRevision:sharedRevision});
  if(!sharedMode||user!==actor)return false;
  sharedRevision=result.revision||'';
  if(!result.unchanged){const next=normalizeData(result.data);if(JSON.stringify(next)!==JSON.stringify(data)){data=next;render()}}
  sharedError='';const b=$('#sync-state');if(b)b.textContent='Sincronizado · dados compartilhados';return true;
 }catch(e){if(user===actor){sharedError=e.message;const b=$('#sync-state');if(b)b.textContent='Sem sincronização · tente novamente'}return false}
 finally{sharedBusy=false}
}
function beginSync(){
 stopSync();
 if(sharedMode){
  const button=$('#sync-now');if(button){button.hidden=false;button.onclick=async()=>{const ok=await refreshShared();await refreshParticipation();if(sharedError)notify(sharedError);else if(ok)notify('Dados atualizados.');else notify('Aguarde a sincronização atual.')}} 
  sharedTimer=setInterval(()=>{if(user?.role!=='Colaborador')refreshShared();refreshParticipation()},30000);
 }
}
function stopSync(){if(sharedTimer)clearInterval(sharedTimer);sharedTimer=null;const button=$('#sync-now');if(button)button.hidden=true}
function requestedSector(){try{const s=new URLSearchParams(location.search).get('setor');return SECTORS.includes(s)?s:''}catch{return ''}}
// PINs deliberadamente simples, somente para a simulação local.
// O cliente os conhece; não são credenciais seguras nem protegem dados reais.
const LOCAL_PINS=Object.freeze({'CEO':'123','RH':'456','Profissional de SST':'789'});
const LOGIN_ROLES=Object.freeze(['CEO','RH','Profissional de SST','Colaborador']);
function localAuthorized(role,code){return LOGIN_ROLES.includes(role)&&(role==='Colaborador'||(Object.hasOwn(LOCAL_PINS,role)&&String(code)===LOCAL_PINS[role]))}
const PROFILE_PREF='sstConectaLastProfile_v1',SESSION_KEY='sstConectaSession_v1';
const sessionTokenOK=x=>typeof x==='string'&&/^s1\.\d{13}\.[a-f0-9]{48}\.[a-f0-9]{64}$/.test(x);
function profileValid(p){return p&&typeof p.name==='string'&&p.name.trim()&&p.name.length<=40&&LOGIN_ROLES.includes(p.role)&&['local','shared'].includes(p.mode)}
function readLoginSession(){try{const s=JSON.parse(sessionStorage.getItem(SESSION_KEY));return profileValid(s)&&s.mode==='shared'&&(s.role==='Colaborador'||sessionTokenOK(s.session))?s:null}catch{return null}}
function clearLoginSession(){try{sessionStorage.removeItem(SESSION_KEY)}catch{}}
function rememberLoginProfile(name,role,mode){try{localStorage.setItem(PROFILE_PREF,JSON.stringify({name,role,mode}))}catch{}}
function prefillLastProfile(){const p=load(PROFILE_PREF,null);if(!profileValid(p)||requestedSector())return;const f=$('#login-form');f.querySelector('[name=name]').value=p.name;f.querySelector('[name=role]').value=p.role;f.querySelector('[name=mode]').value=p.mode}
function rememberActiveSession(){
 if(!user||!sharedMode||user.role!=='Colaborador'&&!sessionTokenOK(sharedCode))return;
 try{sessionStorage.setItem(SESSION_KEY,JSON.stringify({name:user.name,role:user.role,mode:'shared',session:user.role==='Colaborador'?'':sharedCode,page,thread:page==='direct'&&isSST()?dmSelected:''}))}catch{}
}
async function restoreLoginSession(){
 const s=readLoginSession();if(!s||requestedSector())return false;
 const f=$('#login-form'),b=f.querySelector('button[type=submit]');b.disabled=true;$('#login-error').textContent='Restaurando sua sessão…';
 try{
  sharedRevision='';sharedMode=true;sharedCode=s.session||'';user={name:s.name,role:s.role};
  data=await sharedRequest('read');
  setProfile({name:s.name,role:s.role});beginSync();
  if(s.page==='direct'&&isSST()&&typeof s.thread==='string')dmSelected=s.thread;
  if(allowed(s.page))go(s.page);
  rememberActiveSession();$('#login-error').textContent='';return true;
 }catch(e){
  user=null;sharedCode='';sharedMode=false;stopSync();clearLoginSession();
  prefillLastProfile();updateLoginMode();$('#login-error').textContent='Não foi possível restaurar a sessão. Entre novamente com o mesmo nome e PIN.';
  return false;
 }finally{b.disabled=false}
}
function updateLoginMode(){
 const form=$('#login-form'),mode=form.querySelector('[name=mode]'),role=form.querySelector('[name=role]'),code=form.querySelector('[name=access]'),wrap=$('#access-wrap'),online=mode.value==='shared',required=Object.hasOwn(LOCAL_PINS,role.value);
 wrap.hidden=!required;code.required=required;code.value='';
 code.type='text';code.maxLength=3;code.inputMode='numeric';code.pattern='[0-9]{3}';
 code.placeholder='Digite os 3 números';
 $('#access-label').textContent='PIN de 3 dígitos';
 $('#login-error').textContent='';
 $('#login-note').textContent=online?(required?'Modo compartilhado: informe o PIN demonstrativo do perfil. O PIN fica visível ao digitar. Use apenas dados fictícios.':'Modo compartilhado: colaborador sem PIN. Envie somente registros fictícios.'):required?'Demonstração local: informe a chave do seu perfil. O PIN é ilustrativo, não uma autenticação real.':'Demonstração local: colaborador sem chave. Registros ficam neste navegador. Utilize dados fictícios.';
}
async function enterLogin(e){
 e.preventDefault();
 const form=e.target,f=new FormData(form),name=String(f.get('name')||'Visitante').trim().slice(0,40)||'Visitante',role=String(f.get('role')),mode=f.get('mode'),code=String(f.get('access')||''),b=form.querySelector('button[type=submit]');b.disabled=true;$('#login-error').textContent='';
 try{
   if(!LOGIN_ROLES.includes(role)||!['local','shared'].includes(mode))throw Error('Selecione um perfil e modo válidos.');
   if(mode==='shared'){
     if(role!=='Colaborador'&&!/^[0-9]{3}$/.test(code))throw Error('Informe o PIN de 3 dígitos do perfil.');
     sharedRevision='';sharedMode=true;sharedCode=role==='Colaborador'?'':code;user={name,role};const response=await sharedCall('read',{requestSession:true});sharedRevision=response.revision||'';data=normalizeData(response.data);if(sessionTokenOK(response.session))sharedCode=response.session;
   }else{
     if(!localAuthorized(role,code))throw Error('Chave incorreta para este perfil. Verifique a chave de acesso.');
     sharedMode=false;sharedCode='';data=normalizeData(load(KEY,emptyData()));
   }
   form.querySelector('[name=access]').value='';setProfile({name,role});rememberLoginProfile(name,role,mode);rememberActiveSession();beginSync();restoreSharedChat();
   const s=requestedSector();if(s&&['Colaborador','Profissional de SST'].includes(role))openForm('risks',{sector:s});
 }catch(err){
   user=null;stopSync();sharedMode=false;sharedCode='';form.querySelector('[name=access]').value='';
   $('#login-error').textContent=err.message||'Não foi possível entrar.';
   form.querySelector('[name=access]').focus();
 }finally{b.disabled=false}
}
