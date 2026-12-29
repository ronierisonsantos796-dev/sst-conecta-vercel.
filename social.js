import { getStore } from '../server/redis-store.mjs';
import { socialHandler } from '../server/social-api.mjs';
export default { fetch: socialHandler(getStore) };
