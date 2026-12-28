// Revisões temporárias de registros fictícios, independentes de outros cadastros.
const REVISION_LABELS={risks:'Riscos',incidents:'Ocorrências',wellbeing:'Bem-estar',psych:'Percepção psicossocial',surveys:'Questionário psicossocial',epis:'EPIs',trainings:'Treinamentos e DDS',confidential:'Canal confidencial'};
function canDeleteRecord(g){return GROUPS.includes(g)&&(isSST()||isRH()&&['wellbeing','psych','surveys','confidential'].includes(g))}
const sameRecord=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function localDelta(before,after){
 const delta=[];
 for(const g of [...GROUPS,'history']){
  const a=new Map((before[g]||[]).map(v=>[v.id,v])),b=new Map((after[g]||[]).map(v=>[v.id,v]));
  for(const id of new Set([...a.keys(),...b.keys()])){
   const old=a.get(id)||null,v=b.get(id)||null;
   if(!sameRecord(old,v))delta.push({group:g,id,before:old,value:v});
  }
 }
 return delta;
}
function revisionLabel(changes){
 const rows=changes.filter(x=>x.group!=='history'),x=rows[0];
 if(!x)return 'Alteração realizada';
 if(rows.length>1)return 'Registros atualizados';
 return (REVISION_LABELS[x.group]||'Registro')+' · '+(!x.value?'exclusão':x.before?'alteração':'cadastro');
}
function rememberRevision(item){
 undoReceipts=undoReceipts.filter(x=>x.id!==item.id);
 undoReceipts.unshift(item);saveUndoReceipts();renderUndoNotice();
}
function rememberLocalRevision(delta){
 if(!user||isCEO())return;
 rememberRevision({kind:'record',id:uid(),label:revisionLabel(delta),role:user.role,shared:false,sentAt:Date.now(),until:Date.now()+UNDO_SECONDS,delta});
}
function rememberSharedRevision(resp,id,token,start,label){
 if(resp.receipt?.id!==id||!Number.isFinite(resp.receipt.expiresAt)||!Number.isFinite(resp.receipt.serverNow)){
  notify('Alteração confirmada, mas sem comprovante de desfazer. Verifique a versão do servidor.');return;
 }
 rememberRevision({kind:'record',id,label,role:user.role,shared:true,token,sentAt:Date.now(),until:start+Math.max(0,Math.min(UNDO_SECONDS,resp.receipt.expiresAt-resp.receipt.serverNow))});
}
function restoreLocalRevision(r){
 const next=cloneValue(data);
 for(const d of r.delta){
  const current=next[d.group].find(v=>v.id===d.id)||null;
  if(!sameRecord(current,d.value))throw Error('Outra alteração foi feita neste registro. Desfaça a mais recente primeiro.');
 }
 for(const d of r.delta){
  const i=next[d.group].findIndex(v=>v.id===d.id);
  if(d.before){if(i<0)next[d.group].push(d.before);else next[d.group][i]=d.before}
  else if(i>=0)next[d.group].splice(i,1);
 }
 for(const d of r.delta.filter(x=>x.group!=='history'&&!x.before)){
  if(next.history.some(h=>h.group===d.group&&h.recordId===d.id))throw Error('Este registro possui alterações posteriores.');
 }
 if(!stockValid(next.epis))throw Error('Não é possível desfazer: o estoque de EPIs ficaria negativo.');
 localStorage.setItem(KEY,JSON.stringify(next));data=next;
}
async function undoRecordReceipt(id){
 pruneUndoReceipts();
 const r=undoReceipts.find(x=>x.id===id&&x.kind==='record'&&x.role===user?.role&&x.shared===sharedMode);
 if(!r||isCEO()){renderUndoNotice();notify('O prazo para desfazer encerrou.');return false}
 if(sharedBusy||undoBusy){notify('Aguarde a sincronização atual.');return false}
 undoBusy=true;if(sharedMode)sharedBusy=true;renderUndoNotice();
 try{
  if(sharedMode){data=normalizeData((await sharedCall('record-undo',{id:r.id,undoToken:r.token})).data);if(isCollaborator())refreshFollowups();}
  else restoreLocalRevision(r);
  undoReceipts=undoReceipts.filter(x=>x.id!==id);saveUndoReceipts();render();notify('Alteração desfeita. Indicadores atualizados.');return true;
 }catch(e){if(e.status===410){undoReceipts=undoReceipts.filter(x=>x.id!==id);saveUndoReceipts()}notify(e.message||'Não foi possível desfazer.');return false}
 finally{undoBusy=false;if(sharedMode)sharedBusy=false;renderUndoNotice()}
}
function deleteButton(g,id){return canDeleteRecord(g)?button('Excluir','record-delete',idattrs(g,id),'danger'):''}
function peopleRecordPanel(g,title){
 if(!canDeleteRecord(g))return '';
 // Não revelar respostas individuais de questionários, comentários de bem-estar ou identidade.
 return panel(title,table(['Data do registro','Identificador','Ações'],data[g].slice().reverse().map(x=>[
  esc(dateDisplay(x.date)),esc(String(x.id).slice(-8)),followPill(managerFollow(g,x.id))+' '+followButton(g,x.id)+' '+deleteButton(g,x.id)
 ])),'Somente registros fictícios. As respostas individuais permanecem fora desta lista.');
}
function openDeleteRecord(g,id){
 if(!canDeleteRecord(g))return;
 const record=findRecord(g,id);if(!record){notify('Registro indisponível.');return}
 const before=cloneValue(record),label=REVISION_LABELS[g]||'Registro';
 showDialog('Excluir registro', '<p>Confirma a exclusão deste registro de <strong>'+esc(label)+'</strong>?</p>'+
  '<p class="muted">'+esc(['wellbeing','psych','surveys','confidential'].includes(g)?'Registro de '+dateDisplay(record.date):recordName(g,record)+' · '+dateDisplay(record.date))+'</p>'+
  notice('O registro e seu histórico vinculado serão retirados da lista e dos gráficos. Você terá até 2 minutos para desfazer.',true)+
  '<div class="dialog-actions"><button type="button" class="secondary" data-cmd="close">Cancelar</button><button type="button" class="danger" id="confirm-record-delete">Excluir registro</button></div>');
 const b=$('#confirm-record-delete');b.onclick=async()=>{b.disabled=true;if(await deleteRecord(g,id,before)){dialog.close();render();notify('Registro excluído. Você tem até 2 minutos para desfazer.')}else b.disabled=false};
}
async function deleteRecord(g,id,before){
 if(!canDeleteRecord(g))return false;
 if(sharedBusy||undoBusy){notify('Aguarde a sincronização atual.');return false}
 if(!sameRecord(findRecord(g,id)||null,before)){notify('O registro mudou. Atualize antes de excluir.');return false}
 if(sharedMode){
  sharedBusy=true;
  try{
   const actionId=uid(),undoToken=makeUndoToken(),start=Date.now();
   const resp=await sharedCall('record-delete',{id:actionId,group:g,recordId:id,before,undoToken});
   data=normalizeData(resp.data);if(isCollaborator())refreshFollowups();rememberSharedRevision(resp,actionId,undoToken,start,(REVISION_LABELS[g]||'Registro')+' · exclusão');return true;
  }catch(e){notify(e.message||'Não foi possível excluir.');return false}
  finally{sharedBusy=false}
 }
 if(g==='epis'&&!stockValid(data.epis.filter(x=>x.id!==id))){notify('Não é possível excluir: o estoque de EPIs ficaria negativo.');return false}
 return persist(()=>{data[g]=data[g].filter(x=>x.id!==id);data.history=data.history.filter(x=>!(x.group===g&&x.recordId===id))});
}
