import handler from '../server/assistente.mjs';
import {getStore} from '../server/redis-store.mjs';
import {protectHandler} from '../server/guard.mjs';
const protectedHandler=protectHandler(handler,'assistente',getStore);
export default {fetch:req=>protectedHandler(req,{ip:req.headers.get('x-vercel-forwarded-for')?.split(',')[0]||'unknown'})};
