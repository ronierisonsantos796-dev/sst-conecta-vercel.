import { getStore } from '../server/redis-store.mjs';
import { participationHandler } from '../server/participation-api.mjs';
export default { fetch: participationHandler(getStore) };
