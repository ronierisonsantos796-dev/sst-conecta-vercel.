// Comprovantes temporários ficam somente na sessão do dispositivo emissor.
const UNDO_SECONDS=120000,UNDO_SESSION_KEY='sstConectaUndoReceipts_v1';
let undoReceipts=[],undoTimer=null,undoBusy=false,undoRenderingKey='';
try{const r=JSON.parse(sessionStorage.getItem(UNDO_SESSION_KEY)||'[]');if(Array.isArray(r))undoReceipts=r.filter(x=>x&&typeof x.id==='string'&&typeof x.until==='number'&&x.until>Date.now()&&['CEO','RH','Profissional de SST','Colaborador'].includes(x.role));}catch{}
function saveUndoReceipts(){try{sessionStorage.setItem(UNDO_SESSION_KEY,JSON.stringify(undoReceipts))}catch{}}
function pruneUndoReceipts(){
 const count=undoReceipts.length;undoReceipts=undoReceipts.filter(x=>x.until>Date.now());
 if(count!==undoReceipts.length)saveUndoReceipts();
}
function clearUndoReceipts(){
 undoReceipts=[];saveUndoReceipts();renderUndoNotice();
}
function undoCountdown(until){const seconds=Math.max(0,Math.ceil((until-Date.now())/1000));return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')}
function makeUndoToken(){const random=new Uint8Array(32);crypto.getRandomValues(random);return Array.from(random,x=>x.toString(16).padStart(2,'0')).join('')}
function renderUndoNotice(){
 pruneUndoReceipts();
 const banner=$('#undo-banner');if(!banner)return;
 const visible=user&&user.role!=='CEO'?undoReceipts.filter(x=>x.role===user.role&&x.shared===sharedMode):[];
 banner.hidden=!visible.length;
 const key=visible.map(x=>x.id).join('|')+'|'+undoBusy;
 if(key!==undoRenderingKey){
  undoRenderingKey=key;
  banner.innerHTML=visible.map((x,i)=>'<div class="undo-row"><div><strong>'+esc(x.label||'Relato enviado')+'</strong><small>Até 2 min · '+esc(new Date(x.sentAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}))+' · <span id="undo-time-'+i+'">'+undoCountdown(x.until)+'</span></small></div><button type="button" data-undo-id="'+esc(x.id)+'" '+(undoBusy?'disabled':'')+'>'+(x.kind==='record'?'Desfazer':'Desfazer envio')+'</button></div>').join('');
 }
 visible.forEach((x,i)=>{const timer=$('#undo-time-'+i);if(timer)timer.textContent=undoCountdown(x.until)});
 if(visible.length&&!undoTimer)undoTimer=setInterval(renderUndoNotice,1000);
 if(!visible.length&&undoTimer){clearInterval(undoTimer);undoTimer=null}
}
async function submitChannelWithUndo(record,draft){
 if(!user||!canWrite('confidential'))return false;
 if(undoBusy||sharedBusy){notify('Aguarde o processamento atual.');return false}
 undoBusy=true;if(sharedMode)sharedBusy=true;
 try{
  let until;const requestStart=Date.now();
  if(sharedMode){
   if(!draft.token)draft.token=makeUndoToken();
   const resp=await sharedCall('confidential-submit',{record,undoToken:draft.token});
   data=normalizeData(resp.data);if(isCollaborator())refreshFollowups();
   if(!resp.receipt||resp.receipt.id!==record.id||!Number.isFinite(resp.receipt.expiresAt)||!Number.isFinite(resp.receipt.serverNow)){
    notify('Relato recebido, mas a função de desfazer não está disponível. Confira a atualização do servidor.');return true;
   }
   until=requestStart+Math.max(0,Math.min(UNDO_SECONDS,resp.receipt.expiresAt-resp.receipt.serverNow));
  }else{
   if(!await persist(()=>data.confidential.push(record),false))return false;
   until=Date.now()+UNDO_SECONDS;
  }
  const item={id:record.id,role:user.role,shared:sharedMode,token:sharedMode?draft.token:'',sentAt:Date.now(),until};
  undoReceipts=undoReceipts.filter(x=>x.id!==item.id);undoReceipts.push(item);saveUndoReceipts();notify('Relato registrado. Você tem até 2 minutos para desfazer.');return true;
 }catch(e){notify(e.message||'Não foi possível confirmar o envio. Tente novamente.');return false}
 finally{undoBusy=false;if(sharedMode)sharedBusy=false;renderUndoNotice()}
}
async function undoChannelReceipt(id){
 pruneUndoReceipts();
 const r=undoReceipts.find(x=>x.id===id&&x.role===user?.role&&x.shared===sharedMode);
 if(!r){renderUndoNotice();notify('O prazo para desfazer o relato encerrou.');return false}
 if(undoBusy||sharedBusy){notify('Aguarde a sincronização e tente novamente.');return false}
 undoBusy=true;if(sharedMode)sharedBusy=true;renderUndoNotice();
 try{
  if(sharedMode){const resp=await sharedCall('confidential-undo',{id:r.id,undoToken:r.token});data=normalizeData(resp.data);if(isCollaborator())refreshFollowups()}
  else if(!await persist(()=>{data.confidential=data.confidential.filter(x=>x.id!==r.id)},false)){return false}
  undoReceipts=undoReceipts.filter(x=>x.id!==id&&!(!sharedMode&&x.delta?.some(d=>d.group==='confidential'&&d.id===id)));saveUndoReceipts();render();notify('Envio desfeito. O relato foi retirado da lista e dos indicadores.');return true;
 }catch(e){
  if(e.status===410){undoReceipts=undoReceipts.filter(x=>x.id!==id);saveUndoReceipts()}
  notify(e.message||'Não foi possível desfazer. Tente novamente enquanto o prazo estiver aberto.');return false;
 }finally{undoBusy=false;if(sharedMode)sharedBusy=false;renderUndoNotice()}
}
$('#undo-banner').onclick=e=>{const button=e.target.closest('[data-undo-id]');if(button){const r=undoReceipts.find(x=>x.id===button.dataset.undoId);if(r?.kind==='record')undoRecordReceipt(r.id);else undoChannelReceipt(button.dataset.undoId)}};
