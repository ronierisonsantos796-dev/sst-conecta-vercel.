import {protectHandler} from '../server/guard.mjs';
import { getStore } from '../server/redis-store.mjs';
import { participationHandler } from '../server/participation-api.mjs';
export default { fetch: protectHandler(participationHandler(getStore),'participacao',getStore) };
