import { getStore } from '../server/redis-store.mjs';
import { handlerWithStore } from '../server/state.mjs';
export default { fetch: handlerWithStore(getStore) };
