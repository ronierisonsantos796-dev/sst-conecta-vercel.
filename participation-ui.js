// Local and shared participant identity. This is a demo device key, not employee authentication.
const PART_LOCAL_KEY='sstConectaParticipation_v1';
let partView=null,partBusy=false,partError='',partEpoch=0,partIdentity=null,clockTicker=null,partTransport=null;
const partTime=t=>new Date(t).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'medium'});
const partClockTime=t=>new Date(t).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',second:'2-digit'});
function getPartIdentity(){
 if(!user||isCEO())throw Error('Perfil somente de consulta.');
 if(partIdentity)return partIdentity;
 const key='sstConectaParticipant_'+encodeURIComponent(user.role+'|'+user.name.trim().toLocaleLowerCase('pt-BR'));
 const saved=load(key,null);
 const token=/^[a-f0-9]{64}$/.test(saved?.token||'')?saved.token:makeUndoToken();
 let alias;try{alias=partAlias(saved?.alias)}catch{alias='Participante '+token.slice(0,4).toUpperCase()}
 partIdentity={key,token,alias};
 try{localStorage.setItem(key,JSON.stringify({token,alias}))}catch{}
 return partIdentity;
}
function resetParticipation(){
 partEpoch++;partTransport=null;partIdentity=null;partView=null;partError='';partBusy=false;stopClockTicker();
}
function stopClockTicker(){if(clockTicker){clearInterval(clockTicker);clockTicker=null}}
function updateClockTicker(){
 stopClockTicker();
 if(page==='clock'&&user&&allowed('clock')){
  const tick=()=>{const el=$('#clock-now');if(el)el.textContent=partClockTime(Date.now())};
  tick();clockTicker=setInterval(tick,1000);
 }
}
function partLocalState(){const v=load(PART_LOCAL_KEY,null);return v&&Array.isArray(v.scores)&&Array.isArray(v.marks)?v:emptyParticipation()}
function localPartRead(){const identity=getPartIdentity();return participationView(partLocalState(),identity.token,user.role)}
function partViewSignature(v){if(!v)return '';const {now,...rest}=v;return JSON.stringify(rest)}
// Detect backend version via a read-only handshake. Never retry a write on another route.
const PART_DEPLOY_ERROR='O servidor de ponto e ranking não está disponível. Confira a implantação completa na Vercel e a configuração do banco compartilhado.';
async function partHttp(route,operation,payload={}){
 const r=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation,role:user?.role,code:sharedCode,...payload}),signal:AbortSignal.timeout(20000)});
 let j;try{j=await r.json()}catch{throw Object.assign(Error(PART_DEPLOY_ERROR),{missing:true,status:r.status})}
 if(!r.ok){
  const missing=[404,405].includes(r.status)||(r.status===400&&/opera[cç][aã]o inv[aá]lida/i.test(j.error||''));
  throw Object.assign(Error(missing?PART_DEPLOY_ERROR:j.error||'Não foi possível sincronizar ponto e ranking.'),{missing,status:r.status});
 }
 if(!j.participation||!Array.isArray(j.participation.myMarks)||!Array.isArray(j.participation.ranking))throw Object.assign(Error(PART_DEPLOY_ERROR),{missing:true});
 return j;
}
async function partCall(operation,payload={}){
 if(!partTransport){
  const probe={actorToken:payload.actorToken};
  let found;
  try{found=await partHttp('participacao','part-read',probe);partTransport='participacao'}
  catch(e){
   if(!e.missing)throw e;
   // Prior compatible deployment used the registros function. Only probe by reading.
   try{found=await partHttp('registros','part-read',probe);partTransport='registros'}
   catch(old){if(old.missing)throw Error(PART_DEPLOY_ERROR);throw old}
  }
  if(operation==='part-read')return found;
 }
 try{return await partHttp(partTransport,operation,payload)}
 catch(e){if(e.missing)partTransport=null;throw e}
}
async function refreshParticipation(){
 if(!user||isCEO()||!['game','clock'].includes(page)||partBusy||dialog.open||document.hidden)return;
 const epoch=partEpoch;
 try{
  const identity=getPartIdentity();
  if(!sharedMode){partView=localPartRead();partError='';return}
  partBusy=true;const j=await partCall('part-read',{actorToken:identity.token});
  if(epoch!==partEpoch)return;
  const changed=partViewSignature(partView)!==partViewSignature(j.participation)||!!partError;
  partView=j.participation;partError='';
  if(changed&&['game','clock'].includes(page)&&!dialog.open)render();
 }catch(e){if(epoch===partEpoch){const msg=e.message||'Não foi possível carregar os registros.';if(partError!==msg){partError=msg;if(['game','clock'].includes(page)&&!dialog.open)render()}}}
 finally{if(epoch===partEpoch)partBusy=false}
}
function enterParticipationPage(){
 if(!['game','clock'].includes(page)){stopClockTicker();return}
 if(!sharedMode){try{partView=localPartRead()}catch(e){partError=e.message}render()}
 else refreshParticipation();
 updateClockTicker();
}
async function submitParticipation(operation,payload){
 if(!user||isCEO()||partBusy){notify('Aguarde a sincronização e tente novamente.');return false}
 const epoch=partEpoch,identity=getPartIdentity(),body={operation,actorToken:identity.token,alias:identity.alias,...payload};
 partBusy=true;
 try{
  let view;
  if(sharedMode)view=(await partCall(operation,body)).participation;
  else{
   const next=mutateParticipation(partLocalState(),identity.token,user.role,body,Date.now());
   localStorage.setItem(PART_LOCAL_KEY,JSON.stringify(next));
   view=participationView(next,identity.token,user.role);
  }
  if(epoch!==partEpoch)return false;
  partView=view;partError='';return true;
 }catch(e){if(epoch===partEpoch){partError=e.message||'Não foi possível salvar.';notify(partError)}return false}
 finally{if(epoch===partEpoch)partBusy=false}
}
function openPartAlias(){
 if(!user||isCEO())return;
 const identity=getPartIdentity();
 showDialog('Apelido da demonstração',notice('Use um apelido fictício, não seu nome completo ou matrícula. Ele aparece no ranking e nas marcações de ponto.')+'<form id="part-alias-form" class="list"><label>Apelido fictício<input name="alias" required minlength="2" maxlength="24" value="'+esc(identity.alias)+'"></label><p id="part-alias-error" class="form-error" role="alert"></p><button type="submit" class="primary">Salvar apelido</button></form>');
 $('#part-alias-form').onsubmit=e=>{e.preventDefault();try{identity.alias=partAlias(new FormData(e.target).get('alias'));localStorage.setItem(identity.key,JSON.stringify({token:identity.token,alias:identity.alias}));dialog.close();render()}catch(err){$('#part-alias-error').textContent=err.message}};
}
function partStatus(){return partError?notice(esc(partError)+' '+button('Tentar novamente','part-refresh','','secondary'),true):!partView&&sharedMode?notice('Carregando dados compartilhados…'):''}
function rankingPanel(){
 const rank=partView?.ranking||[],mine=partView?.personalRank||0;
 const person=getPartIdentity();
 return panel('Ranking da Missão SST',
 '<div class="part-toolbar"><span>Seu apelido: <strong>'+esc(person.alias)+'</strong>'+(mine?' · Posição '+mine+'º':'')+'</span>'+button('Alterar apelido','part-alias','','secondary')+' '+button('Atualizar ranking','part-refresh','','secondary')+'</div>'+
 partStatus()+
 (rank.length?'<div class="ranking-list">'+rank.map(x=>'<div class="rank-row '+(x.mine?'rank-mine':'')+'"><span class="rank-place rank-place-'+x.rank+'">'+(x.rank===1?'🥇':x.rank===2?'🥈':x.rank===3?'🥉':x.rank+'º')+'</span><div><strong>'+esc(x.alias)+(x.mine?' · você':'')+'</strong><small>Participante '+esc(x.code.toUpperCase())+'</small></div><b>'+x.score.toLocaleString('pt-BR')+' pts</b></div>').join('')+'</div>':'<div class="empty">Nenhuma pontuação registrada. Seja o primeiro a concluir uma missão!</div>')+
 (partView?.myScore?.length?'<div class="rank-history"><h3>Minhas pontuações recentes</h3>'+table(['Pontos','Data e hora','Ações'],partView.myScore.slice(0,5).map(x=>[esc(x.score),esc(partTime(x.at)),partUndoButton(x,'scores')]))+'</div>':''),
 (sharedMode?'Classificação compartilhada entre dispositivos.':'Classificação local neste navegador.')+' Melhor resultado por participante; empate pela primeira obtenção da pontuação.');
}
function partUndoButton(x,g){return Date.now()-(x.at||0)<PART_UNDO_MS?button('Desfazer','part-undo','data-id="'+esc(x.id)+'" data-part-group="'+g+'"','secondary'):'—'}
async function publishMission(){
 if(!allowed('game')||!gameState?.finished||gameState.published||gameState.withdrawn||gameState.publishing)return;
 const mission=gameState;
 mission.publishing=true;render();
 const answers=mission.round.map((q,i)=>[q.bankIndex,q.options[mission.answers[i].index].originalIndex]);
 if(await submitParticipation('part-score',{id:mission.id,answers})){
  mission.published=true;notify('Pontuação publicada no ranking.');
 }
 mission.publishing=false;if(gameState===mission&&page==='game')render();
}
function clockPage(){
 if(!allowed('clock'))return '';
 const identity=getPartIdentity(),v=partView,own=v?.myMarks||[],last=v?.lastAction||'';
 const next=partNextAction(last),state=!last||last==='Saída'?'Fora do expediente':last==='Início do intervalo'?'Em intervalo':'Em expediente';
 const actions=PART_ACTIONS.map((a,i)=>button(['Registrar entrada','Iniciar intervalo','Retornar do intervalo','Registrar saída'][i],'clock-mark','data-action="'+esc(a)+'" '+(!v||!next.includes(a)?'disabled':''),next.includes(a)?'primary':'secondary')).join('');
 const rows=own.map((x,i)=>[esc(x.action),esc(partTime(x.at)),i===0?partUndoButton(x,'marks'):'—']);
 return heading('Registro de ponto','Simule entrada, intervalo, retorno e saída.',button('Alterar apelido','part-alias','','secondary')+button('Atualizar','part-refresh','','secondary'))+
 notice('Registro demonstrativo. Não é um sistema oficial de ponto, folha de pagamento ou controle de jornada. Use somente apelidos e situações fictícias.',true)+partStatus()+
 '<div class="clock-hero"><div><span>Horário de Brasília</span><strong id="clock-now">'+partClockTime(Date.now())+'</strong><small>'+esc(new Date().toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'full'}))+'</small></div><div><span>Participante</span><b>'+esc(identity.alias)+'</b><small>'+esc(v?state:'Aguardando dados')+'</small></div></div>'+
 panel('Bater ponto','<div class="clock-actions">'+actions+'</div>',sharedMode?'Horário confirmado pelo servidor no momento do registro.':'Horário do seu dispositivo · modo local.')+
 panel('Minhas marcações',table(['Tipo','Data e hora','Ações'],rows),'Até 50 marcações recentes. A última pode ser desfeita durante 2 minutos.')+
 (isRH()?panel('Marcações da equipe',table(['Apelido fictício','Código','Tipo','Data e hora'],(v?.teamMarks||[]).map(x=>[esc(x.alias),esc(x.code.toUpperCase()),esc(x.action),esc(partTime(x.at))])),'Visão de RH · até 150 registros recentes.'): '');
}
async function markClock(action){
 if(!allowed('clock')||!PART_ACTIONS.includes(action)||!partNextAction(partView?.lastAction).includes(action))return;
 const id=uid();
 if(await submitParticipation('part-clock',{id,action})){notify('Ponto registrado: '+action+'.');render()}
 else render();
}
function confirmPartUndo(id,group){
 if(!['scores','marks'].includes(group)||!user||isCEO())return;
 showDialog('Desfazer registro', '<p>Deseja retirar este '+(group==='marks'?'registro de ponto':'resultado do ranking')+'?</p><div class="dialog-actions"><button type="button" class="secondary" data-cmd="close">Cancelar</button><button id="confirm-part-undo" type="button" class="danger">Desfazer</button></div>');
 $('#confirm-part-undo').onclick=async()=>{const b=$('#confirm-part-undo');b.disabled=true;if(await submitParticipation('part-undo',{id,group})){if(group==='scores'&&gameState?.id===id){gameState.published=false;gameState.withdrawn=true;}dialog.close();render();notify('Registro desfeito.')}else b.disabled=false};
}
