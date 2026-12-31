import {protectHandler} from '../server/guard.mjs';
import {getStore} from '../server/redis-store.mjs';
import {documentAIHandler} from '../server/document-ai.mjs';
export default {fetch:protectHandler(documentAIHandler(getStore),'documento-ia',getStore)};
