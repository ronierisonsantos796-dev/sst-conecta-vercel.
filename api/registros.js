import {protectHandler} from '../server/guard.mjs';
import { getStore } from '../server/redis-store.mjs';
import { handlerWithStore } from '../server/state.mjs';
export default { fetch: protectHandler(handlerWithStore(getStore),'registros',getStore) };
