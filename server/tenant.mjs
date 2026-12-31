// A company's namespace is derived only from a verified individual session.
// The default company retains the historical keys; new companies start empty.
import {AsyncLocalStorage} from 'node:async_hooks';
const scope=new AsyncLocalStorage();
export const validCompanyId=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9-]{1,39}$/.test(v);
export const companyId=a=>a?.companyId||'default';
export const requestCompany=()=>scope.getStore()||'default';
export function withCompany(id,fn){if(!validCompanyId(id))throw Error('Empresa inválida.');return scope.run(id,fn)}
export function redisNamespace(id=requestCompany()){if(!validCompanyId(id))throw Error('Empresa inválida.');return 'sst-conecta:v1:'+(id==='default'?'':'tenant:'+id+':')}
