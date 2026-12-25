import {chooseInquiryHandler} from '../../server/project-inquiry.js';
// Private QA remains opt-in. Public delivery requires its own explicit release gate.
export function netlifyQAEnv(env) {
 const verified = env.CONTACT_QA_PRIVATE_VERIFIED === 'true' && /^https:\/\/[a-z0-9-]+\.netlify\.app$/i.test(env.CONTACT_QA_ORIGIN || '');
 const publicRelease=env.CONTACT_PUBLIC_VERIFIED==='true' && !env.CONTACT_QA_ORIGIN && env.CONTACT_QA_PRIVATE_VERIFIED!=='true';
 return {...env, CONTACT_DIRECT_ENABLED: (verified || publicRelease) && env.CONTACT_DIRECT_ENABLED==='true' ? 'true' : 'false', CONTACT_QA_ORIGIN: verified ? env.CONTACT_QA_ORIGIN : '', CONTACT_INQUIRY_TO: publicRelease && env.CONTACT_INQUIRY_TO!=='johnwolfvision@gmail.com' ? '' : env.CONTACT_INQUIRY_TO};
}
export default (request) => chooseInquiryHandler({env:netlifyQAEnv(process.env)})(request);
export const config = {path:'/api/project-inquiry',rateLimit:{windowLimit:5,windowSize:60,aggregateBy:['ip','domain']}};
