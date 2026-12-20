import { getStore } from '../server/redis-store.mjs';
import { executiveHandler } from '../server/executive.mjs';
const handler=executiveHandler(getStore);
export default { fetch: req=>handler(req,{ip:req.headers.get('x-vercel-forwarded-for')||'demo'}) };
