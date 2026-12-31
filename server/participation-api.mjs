import {createHash} from 'node:crypto';
import {checkRole,codesConfigured,individualIdentity,individualFollowToken} from './access.mjs';
import {emptyParticipation,participationView,mutateParticipation} from './participation.mjs';
export const PARTICIPATION_API_VERSION=2;
export const PART_OPERATIONS=['part-read','part-score','part-clock','part-undo'];
const json=(status,obj)=>new Response(JSON.stringify({apiVersion:PARTICIPATION_API_VERSION,...obj}),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
export async function processParticipation(store,b,clock=()=>Date.now(),env=process.env){
 const identity=individualIdentity(b.role,b.code,env,clock());if(identity)b={...b,actorToken:individualFollowToken(identity,env)};
 if(b.operation==='part-clock'||b.operation==='part-undo'&&b.group==='marks')return json(410,{error:'Recurso desativado.'});
 if(b.role==='CEO')return json(403,{error:'Perfil somente de consulta.'});
 if(!PART_OPERATIONS.includes(b.operation))return json(400,{error:'Operação de ranking inválida.'});
 if(typeof b.actorToken!=='string'||!/^[a-f0-9]{64}$/.test(b.actorToken))return json(400,{error:'Identificador do dispositivo inválido.'});
 const actor=createHash('sha256').update(b.role+':'+b.actorToken).digest('hex'),key='participacao-v1';
 for(let tries=0;tries<5;tries++){
  const state=await store.getWithMetadata(key,{type:'json',consistency:'strong'}),original=state?.data||emptyParticipation(),now=clock();
  if(b.operation==='part-read')return json(200,{participation:participationView(original,actor,b.role,now)});
  const next=mutateParticipation(original,actor,b.role,b,now);
  const saved=await store.setJSON(key,next,state?{onlyIfMatch:state.etag}:{onlyIfNew:true});
  if(saved.modified)return json(200,{participation:participationView(next,actor,b.role,now)});
 }
 return json(409,{error:'Registros simultâneos. Tente novamente.'});
}
export function participationHandler(getStore,env=process.env,clock=()=>Date.now()){
 return async function handler(req){
  if(req.method!=='POST')return json(405,{error:'Método não permitido.'});
  if(!codesConfigured(env))return json(503,{error:'PINs demonstrativos não configurados no servidor.'});
  let b;
  try{
   if(Number(req.headers.get('content-length')||0)>25000)return json(413,{error:'Dados muito grandes.'});
   const raw=await req.text();if(Buffer.byteLength(raw)>25000)return json(413,{error:'Dados muito grandes.'});b=JSON.parse(raw);
  }catch{return json(400,{error:'Dados inválidos.'})}
  if(!checkRole(b?.role,b?.code,env))return json(401,{error:'PIN de perfil incorreto.'});
  try{
   // Mesmo armazenamento Redis usado pelo servidor de registros; chaves independentes.
   const store=getStore({name:'sst-conecta-v6',consistency:'strong'});
   return await processParticipation(store,b,clock,env);
  }catch(e){return json(e.status||503,{error:e.status?e.message:'Armazenamento do ranking temporariamente indisponível.'})}
 };
}
