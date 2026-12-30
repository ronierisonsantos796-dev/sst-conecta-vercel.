import {getStore} from '../server/redis-store.mjs';
import {authHandler} from '../server/auth.mjs';
export default {fetch:authHandler(getStore)};
