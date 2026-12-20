import handler from '../server/assistente.mjs';
export default { fetch: req=>handler(req,{ip:req.headers.get('x-vercel-forwarded-for')||'demo'}) };
