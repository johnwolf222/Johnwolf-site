import {chooseInquiryHandler} from '../../server/project-inquiry.js';
// This adapter is private QA only. No live credentials or recipient in source.
export function netlifyQAEnv(env) {
 const verified = env.CONTACT_QA_PRIVATE_VERIFIED === 'true' && /^https:\/\/[a-z0-9-]+\.netlify\.app$/i.test(env.CONTACT_QA_ORIGIN || '');
 return {...env, CONTACT_DIRECT_ENABLED: verified && env.CONTACT_DIRECT_ENABLED==='true' ? 'true' : 'false', CONTACT_QA_ORIGIN: verified ? env.CONTACT_QA_ORIGIN : ''};
}
export default (request) => chooseInquiryHandler({env:netlifyQAEnv(process.env)})(request);
export const config = {path:'/api/project-inquiry',rateLimit:{windowLimit:5,windowSize:60,aggregateBy:['ip','domain']}};
