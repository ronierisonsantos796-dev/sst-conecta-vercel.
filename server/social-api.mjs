import {COMM_PUSH_OPERATIONS,processCommunicationPush,communicationActor,sendCommunicationPush} from './webpush.mjs';
import {PROFILE_OPERATIONS,processProfile,validAvatar} from './communication-media.mjs';
import {ROOM_OPERATIONS,processConference} from './conference.mjs';
import { createHash } from 'node:crypto';
import { checkRole,codesConfigured,individualMode,individualIdentity,individualFollowToken } from './access.mjs';
import {CALL_OPERATIONS,processCalls} from './calls.mjs';
import { DM_OPERATIONS,processDirect,directInbox } from './direct-chat.mjs';

export const SOCIAL_API_VERSION=1;
export const CHAT_SYNC_REVISION='notificacoes-celular-2027-01-01';
export const SOCIAL_ROOM='Geral';
export const ONLINE_TTL=120000;
export const HEARTBEAT_MIN=30000;
export const CHAT_LIMIT=100;
export const CHAT_AGE=7*24*60*60*1000;
const PRESENCE_LIMIT=250;
const CHAT_KEY='social-chat-v1',PRESENCE_KEY='social-presence-v1';
const json=(status,obj)=>new Response(JSON.stringify({apiVersion:SOCIAL_API_VERSION,chatSyncRevision:CHAT_SYNC_REVISION,...obj}),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const tokenOK=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const actorHash=(kind,role,token)=>createHash('sha256').update(kind+':'+role+':'+token).digest('hex');
const allowedAvatar=x=>typeof x==='string'&&/^(initial|p[1-9])$/.test(x);
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{12,80}$/.test(x);
const clean=(x,max,field)=>{if(typeof x!=='string')throw fail(field+' inválido(a).');const v=x.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim();if(!v||v.length>max)throw fail(field+' deve ter entre 1 e '+max+' caracteres.');return v};
const recent=(rows,now)=>rows.filter(x=>Number.isFinite(x.at)&&x.at>now-CHAT_AGE).slice(-CHAT_LIMIT);
const active=(rows,now)=>rows.filter(x=>Number.isFinite(x.seen)&&x.seen>now-ONLINE_TTL);
const onlineCount=members=>new Set(members.map(x=>x.device||x.id)).size;
function messageView(rows,actor,now){return recent(rows,now).map(x=>({id:x.id,at:x.at,name:x.name,avatar:x.avatar,text:x.text,mine:x.actor===actor}))}

async function presence(store,b,now,leaving=false){
 if(!tokenOK(b.presenceToken))throw fail('Sessão inválida.');
 const id=actorHash('presence',b.role,b.presenceToken);
 const device=tokenOK(b.deviceToken)?actorHash('device','browser',b.deviceToken):id;
 // Redis processa batimentos e contagem atomicamente, inclusive entradas
 // simultâneas. O caminho CAS permanece para adaptadores legados de teste.
 if(typeof store.updatePresence==='function'){
  const count=await store.updatePresence({now,ttl:ONLINE_TTL,minHeartbeat:HEARTBEAT_MIN,limit:PRESENCE_LIMIT,device,id,leaving});
  if(count===-1)throw fail('Limite de sessões da demonstração alcançado. Tente mais tarde.',429);
  return count;
 }

 for(let tries=0;tries<7;tries++){
  const state=await store.getWithMetadata(PRESENCE_KEY);
  const original=Array.isArray(state?.data?.members)?state.data.members:[];
  const members=active(original,now),own=members.find(x=>x.id===id);
  // Só registra batimentos necessários, mesmo enquanto o chat é atualizado.
  if(leaving&&!own)return onlineCount(members);
  if(!leaving&&own&&own.device===device&&now-own.seen<HEARTBEAT_MIN)return onlineCount(members);
  const next=members.filter(x=>x.id!==id);
  if(!leaving){
   if(next.length>=PRESENCE_LIMIT)throw fail('Limite de sessões da demonstração alcançado. Tente mais tarde.',429);
   next.push({id,device,seen:now});
  }
  const saved=await store.setJSON(PRESENCE_KEY,{members:next},state?{onlyIfMatch:state.etag}:{onlyIfNew:true});
  if(saved.modified)return onlineCount(next);
 }
 throw fail('Muitas conexões simultâneas. Tente novamente.',409);
}
const generalReadKey=actor=>'social-read-v1:'+actor;
async function generalRead(store,actor){const saved=await store.getWithMetadata(generalReadKey(actor));return new Set(Array.isArray(saved?.data?.ids)?saved.data.ids:[])}
async function markGeneralRead(store,b,actor,now){
 if(!Array.isArray(b.ids)||b.ids.length>CHAT_LIMIT||b.ids.some(x=>!validId(x)))throw fail('Mensagens inválidas.');
 const messages=await room(store,b,actor,now),eligible=new Set(messages.filter(x=>!x.mine).map(x=>x.id)),ids=b.ids.filter(x=>eligible.has(x));
 if(!ids.length)return {saved:true};
 for(let i=0;i<7;i++){
  const key=generalReadKey(actor),old=await store.getWithMetadata(key),previous=Array.isArray(old?.data?.ids)?old.data.ids:[],merged=[...new Set([...previous.filter(x=>eligible.has(x)),...ids])].slice(-CHAT_LIMIT);
  if(ids.every(x=>previous.includes(x)))return {saved:true};
  const saved=await store.setJSON(key,{ids:merged},{...(old?{onlyIfMatch:old.etag}:{onlyIfNew:true}),ttlSeconds:8*86400});
  if(saved.modified)return {saved:true};
 }
 throw fail('Não foi possível salvar a leitura.',409);
}
async function room(store,b,actor,now){
 // Chat e dados de SST têm chaves independentes. Nunca envia tokens ou hashes.
 const state=await store.getWithMetadata(CHAT_KEY);
 return messageView(Array.isArray(state?.data?.messages)?state.data.messages:[],actor,now);
}
async function changeRoom(store,b,actor,now){
 if(!validId(b.id))throw fail('Identificador da mensagem inválido.');
 let payload;
 if(b.operation==='social-send'){
  const name=clean(b.name,40,'Apelido').replace(/\s+/g,' ');
  const text=clean(b.text,500,'Mensagem');
  if(!validAvatar(b.avatar,b))throw fail('Avatar inválido.');
  payload={id:b.id,actor,name,avatar:b.avatar,text,at:now};
 }
 for(let tries=0;tries<7;tries++){
  const state=await store.getWithMetadata(CHAT_KEY);
  const original=Array.isArray(state?.data?.messages)?state.data.messages:[];
  let messages=recent(original,now);
  const found=messages.find(x=>x.id===b.id);
  if(b.operation==='social-delete'){
   if(!found)return messageView(messages,actor,now);
   if(found.actor!==actor)throw fail('Só é possível apagar mensagens próprias.',403);
   messages=messages.filter(x=>x.id!==b.id);
  }else{
   // Retry seguro: se o mesmo envio já foi confirmado, não duplica.
   if(found){if(found.actor!==actor||found.text!==payload.text)throw fail('Identificador de mensagem já utilizado.',409);return messageView(messages,actor,now)}
   if(messages.some(x=>x.actor===actor&&x.at>now-2000))throw fail('Aguarde dois segundos antes de enviar outra mensagem.',429);
   messages.push(payload);messages=messages.slice(-CHAT_LIMIT);
  }
  const saved=await store.setJSON(CHAT_KEY,{messages},state?{onlyIfMatch:state.etag}:{onlyIfNew:true});
  if(saved.modified){if(b.operation==='social-send')try{await sendCommunicationPush(store,{type:'message',targetRole:'Colaborador',excludeDirect:communicationActor(b),preview:{name:payload.name,text:payload.text,avatar:payload.avatar,role:b.role,scope:'general',eventId:b.id,group:createHash('sha256').update('notice:'+actor).digest('hex').slice(0,32),at:now}},()=>now)}catch{}return messageView(messages,actor,now);}
 }
 throw fail('Mensagens simultâneas. Tente novamente.',409);
}

export async function processSocial(store,b,clock=Date.now){
 const now=clock(),op=b.operation;
 if(DM_OPERATIONS.includes(op))return processDirect(store,b,clock);
 if(!['social-sync','social-leave','social-send','social-delete','social-read'].includes(op))throw fail('Operação de comunicação inválida.');
 const wantsRoom=b.room===true||op==='social-send'||op==='social-delete'||op==='social-read';
 if(wantsRoom&&b.role!=='Colaborador')throw fail('Chat geral reservado ao perfil Colaborador.',403);
 const wantsInbox=op==='social-sync'&&b.inbox===true;
 const actor=(wantsRoom||(wantsInbox&&b.role==='Colaborador'))?(tokenOK(b.actorToken)?actorHash('chat',b.role,b.actorToken):null):null;
 if((wantsRoom||(wantsInbox&&b.role==='Colaborador'))&&!actor)throw fail('Identificador do perfil inválido.');
 if(op==='social-read')return markGeneralRead(store,b,actor,now);
 if(op==='social-leave')return {online:await presence(store,b,now,true),now};
 if(op==='social-sync'){
  const online=await presence(store,b,now);
  const messages=(wantsRoom||(wantsInbox&&b.role==='Colaborador'))?await room(store,b,actor,now):[];
  const seen=wantsInbox&&b.role==='Colaborador'?await generalRead(store,actor):new Set();
  const inbox=wantsInbox?{general:b.role==='Colaborador'?messages.filter(m=>!m.mine&&!seen.has(m.id)).map((m,i,a)=>({id:m.id,at:m.at,...(i>=a.length-3?{sender:m.name,senderRole:'Colaborador',avatar:m.avatar,preview:Array.from(m.text||'').slice(0,140).join('')}: {})})):[],direct:await directInbox(store,b,clock)}:undefined;
  return {online,now,...(wantsRoom?{messages}:{}),...(wantsInbox?{inbox}:{})};
 }
 // Processa a mensagem em CAS, independentemente da presença.
 const messages=await changeRoom(store,b,actor,now);
 return {messages,now};
}

export function socialHandler(getStore,env=process.env,clock=Date.now){
 return async req=>{
  if(req.method==='GET')return json(200,{service:'SST Conecta · comunicação',pushRevision:'notificacoes-inteligentes-2027-01-02'});
  if(req.method!=='POST')return json(405,{error:'Método não permitido.'});
  if(!codesConfigured(env))return json(503,{error:'PINs da demonstração não configurados no servidor.'});
  let b;
  try{
   if(Number(req.headers.get('content-length')||0)>3100000)return json(413,{error:'Dados muito grandes.'});
   const raw=await req.text();if(Buffer.byteLength(raw)>3100000)return json(413,{error:'Dados muito grandes.'});b=JSON.parse(raw);
   if(!b||typeof b!=='object'||Array.isArray(b))return json(400,{error:'Dados inválidos.'});
  }catch{return json(400,{error:'Dados inválidos.'})}
  if(!['dm-send','profile-set',...ROOM_OPERATIONS,...CALL_OPERATIONS].includes(b.operation)&&Buffer.byteLength(JSON.stringify(b))>16000)return json(413,{error:'Dados muito grandes.'});
  if(!checkRole(b.role,b.code,env,clock()))return json(401,{error:'PIN de perfil incorreto.'});
  if(individualMode(env)){const identity=individualIdentity(b.role,b.code,env,clock());if(!identity)return json(401,{error:'Sessão expirada.'});b={...b,name:identity.name,actorToken:individualFollowToken(identity,env),followToken:individualFollowToken(identity,env),legacyActorTokens:[]};}
  try{return json(200,await (COMM_PUSH_OPERATIONS.includes(b.operation)?processCommunicationPush(getStore(),b,clock):PROFILE_OPERATIONS.includes(b.operation)?processProfile(getStore(),b):ROOM_OPERATIONS.includes(b.operation)?processConference(getStore(),b,clock,env):CALL_OPERATIONS.includes(b.operation)?processCalls(getStore(),b,clock,env):processSocial(getStore(),b,clock)))}
  catch(e){return json(e.status||503,{error:e.status?e.message:'Comunicação temporariamente indisponível.'})}
 };
}
