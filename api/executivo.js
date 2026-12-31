import {protectHandler} from '../server/guard.mjs';
import { getStore } from '../server/redis-store.mjs';
import { executiveHandler } from '../server/executive.mjs';
const handler=executiveHandler(getStore);
export default { fetch:protectHandler(handler,'executivo',getStore) };
