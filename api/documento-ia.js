import {getStore} from '../server/redis-store.mjs';
import {documentAIHandler} from '../server/document-ai.mjs';
export default {fetch:documentAIHandler(getStore)};
