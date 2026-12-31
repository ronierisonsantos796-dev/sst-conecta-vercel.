import {protectHandler} from '../server/guard.mjs';
import { getStore } from '../server/redis-store.mjs';
import { socialHandler } from '../server/social-api.mjs';
export default { fetch: protectHandler(socialHandler(getStore),'social',getStore) };
