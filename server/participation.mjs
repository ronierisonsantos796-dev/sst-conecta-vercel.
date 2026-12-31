// Isolated educational game data. Never mixed into SST executive totals.
export const PART_ANSWER_KEY=[1,0,2,0,1,2,0,1,2,0,1,2,0,1,2];
export const PART_UNDO_MS=120000;
export const emptyParticipation=()=>({scores:[]});
const partFail=(message,status=400)=>Object.assign(new Error(message),{status});
export function partScore(answers){
 if(!Array.isArray(answers)||answers.length!==10)throw partFail('Conclua as dez questões da missão.');
 const seen=new Set();let score=0;
 for(const item of answers){
  if(!Array.isArray(item)||item.length!==2)throw partFail('Resposta inválida.');
  const [q,a]=item;
  if(!Number.isInteger(q)||q<0||q>=PART_ANSWER_KEY.length||seen.has(q)||!Number.isInteger(a)||a<0||a>2)throw partFail('Resposta inválida.');
  seen.add(q);if(a===PART_ANSWER_KEY[q])score+=100;
 }
 return score;
}
export function partAlias(alias){
 if(typeof alias!=='string')throw partFail('Use um apelido.');
 alias=alias.trim().replace(/\s+/g,' ');
 if(alias.length<2||alias.length>24||!/^[-\p{L}\p{N} _]+$/u.test(alias))throw partFail('Use um apelido de 2 a 24 letras ou números.');
 return alias;
}
const partActive=rows=>rows.filter(x=>!x.withdrawn);
export function participationView(state,actor,role,now=Date.now()){
 const scores=partActive(state.scores);
 const best=new Map();
 for(const x of scores){const prev=best.get(x.actor);if(!prev||x.score>prev.score||x.score===prev.score&&x.at<prev.at)best.set(x.actor,x)}
 const sorted=[...best.values()].sort((a,b)=>b.score-a.score||a.at-b.at||a.id.localeCompare(b.id));
 const scrub=x=>({id:x.id,alias:x.alias,code:x.actor.slice(0,6),at:x.at,score:x.score,...(Number.isSafeInteger(x.durationMs)?{durationMs:x.durationMs}:{})});
 return {
  ranking:sorted.slice(0,30).map((x,i)=>({...scrub(x),rank:i+1,mine:x.actor===actor})),
  personalRank:sorted.findIndex(x=>x.actor===actor)+1,
  myScore:scores.filter(x=>x.actor===actor).sort((a,b)=>b.at-a.at).slice(0,20).map(scrub),
  now
 };
}
export function mutateParticipation(original,actor,role,b,now=Date.now()){
 if(b.operation==='part-clock'||b.operation==='part-undo'&&b.group==='marks')throw partFail('Recurso desativado.',410);
 if(!['part-score','part-undo'].includes(b.operation)||b.operation==='part-undo'&&b.group!=='scores')throw partFail('Operação inválida.');
 if(role==='CEO')throw partFail('Perfil somente de consulta.',403);
 if(!/^[\w-]{8,100}$/.test(String(b.id||'')))throw partFail('Identificador inválido.');
 // Preserve legacy archived records, without reading or changing them.
 const next=structuredClone(original);
 const rows=next.scores,found=rows.find(x=>x.id===b.id);
 if(b.operation==='part-undo'){
  if(!found||found.actor!==actor)throw partFail('Registro indisponível.',403);
  if(found.withdrawn)return next;
  if(now-found.at>=PART_UNDO_MS)throw partFail('O prazo de 2 minutos encerrou.',410);
  found.withdrawn=true;return next;
 }
 if(found){if(found.actor!==actor||found.withdrawn)throw partFail('Identificador indisponível.',409);return next}
 if(rows.length>=5000)throw partFail('Limite de registros da demonstração atingido.',413);
 const alias=partAlias(b.alias),record={id:b.id,actor,alias,at:now};
 record.score=partScore(b.answers);if(b.durationMs!==undefined){if(!Number.isSafeInteger(b.durationMs)||b.durationMs<1||b.durationMs>86400000)throw partFail('Tempo de missão inválido.');record.durationMs=b.durationMs;}
 rows.push(record);return next;
}
