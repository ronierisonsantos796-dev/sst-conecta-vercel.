import {createHash,randomUUID} from 'node:crypto';

export const FOLLOW_GROUPS=['risks','incidents','wellbeing','psych','surveys','confidential'];
export const FOLLOW_WRITES=['follow-seen','follow-reply'];
const tokenValid=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
export const ownerHash=t=>tokenValid(t)?createHash('sha256').update('followup:'+t).digest('hex'):null;
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
export const followManager=(role,g)=>FOLLOW_GROUPS.includes(g)&&(role==='Profissional de SST'||role==='RH'&&['wellbeing','psych','surveys','confidential'].includes(g));
const entries=d=>Array.isArray(d._followups)?d._followups:[];
const record=(d,g,id)=>d[g]?.find(r=>r.id===id);
const existing=(d,g,id)=>entries(d).find(x=>x.group===g&&x.id===id);
const publicEntry=x=>({group:x.group,id:x.id,seenAt:x.seenAt||null,seenBy:x.seenBy||null,replies:(x.replies||[]).map(({id,at,role,text})=>({id,at,role,text})),linked:!!x.owner});
function label(g,r){return ({risks:r.description,incidents:r.description,wellbeing:'Avaliação de bem-estar',psych:r.topic,surveys:'Questionário psicossocial',confidential:'Relato reservado'})[g]||'Registro'}
export function managerFollowups(d,role){return entries(d).filter(x=>followManager(role,x.group)&&record(d,x.group,x.id)).map(publicEntry)}
// Ownership is registered atomically with submission, never inferred from a name or an old record.
export function registerFollowups(original,next,b,now){
 if(b.role!=='Colaborador'||!['commit','record-change','confidential-submit'].includes(b.operation))return;
 const owner=ownerHash(b.followToken);if(!owner)return;
 const rows=entries(next).slice();
 for(const g of FOLLOW_GROUPS)for(const r of next[g]){
  if(record(original,g,r.id)||rows.some(x=>x.group===g&&x.id===r.id))continue;
  rows.push({group:g,id:r.id,owner,createdAt:now,seenAt:null,replies:[]});
 }
 if(rows.length>20000)throw fail('Limite de acompanhamentos da demonstração atingido.',413);
 next._followups=rows;
}
export function ownFollowups(d,b){
 if(b.role!=='Colaborador')throw fail('Área exclusiva do colaborador.',403);
 const hash=ownerHash(b.followToken);if(!hash)throw fail('Identificador do acompanhamento indisponível.');
 return entries(d).filter(x=>x.owner===hash&&record(d,x.group,x.id)).map(x=>{
  const r=record(d,x.group,x.id);
  return {...publicEntry(x),date:r.date,label:String(label(x.group,r)).slice(0,500),status:r.status||null,sector:r.sector||null};
 }).reverse();
}
export function prepareFollowup(original,b,now){
 if(!followManager(b.role,b.group))throw fail('Seu perfil não pode dar retorno neste módulo.',403);
 if(typeof b.recordId!=='string'||b.recordId.length>100||!record(original,b.group,b.recordId))throw fail('Registro indisponível. Atualize a lista.',404);
 const next=structuredClone(original),rows=entries(next).slice();
 let x=existing(next,b.group,b.recordId);
 if(!x){x={group:b.group,id:b.recordId,owner:null,createdAt:now,seenAt:null,replies:[]};rows.push(x)}
 if(b.operation==='follow-seen'&&x.seenAt)return{next:original,unchanged:true};
 if(b.operation==='follow-reply'){
  if(typeof b.eventId!=='string'||!(/^[a-zA-Z0-9-]{12,100}$/).test(b.eventId))throw fail('Identificador inválido.');
  if(typeof b.text!=='string'||!b.text.trim()||b.text.trim().length>1000)throw fail('Escreva uma resposta de até 1.000 caracteres.');
  const text=b.text.trim();
  const old=x.replies.find(y=>y.id===b.eventId);
  if(old){if(old.text!==text||old.role!==b.role)throw fail('Identificador já utilizado.',409);return{next:original,unchanged:true}}
  if(x.replies.length>=30)throw fail('Limite de 30 respostas por relato atingido.',413);
  x.replies.push({id:b.eventId,at:now,role:b.role,text});
 }
 if(!x.seenAt){x.seenAt=now;x.seenBy=b.role}
 next._followups=rows;
 return {next,pushOwner:x.owner};
}
