import test from 'node:test';
import assert from 'node:assert/strict';
import { netlifyQAEnv, config } from '../netlify/functions/project-inquiry.mjs';
import { chooseInquiryHandler } from '../server/project-inquiry.js';
const origin='https://wolf-vision-qa.netlify.app';
const env={CONTACT_QA_PRIVATE_VERIFIED:'true',CONTACT_QA_ORIGIN:origin,CONTACT_DIRECT_ENABLED:'true',CONTACT_RATE_LIMIT_READY:'true',CONTACT_RESEND_API_KEY:'fake',CONTACT_INQUIRY_FROM:'from@example.test',CONTACT_INQUIRY_TO:'to@example.test'};
const req=(o)=>new Request(origin+'/api/project-inquiry',{method:'POST',headers:{origin:o,'content-type':'application/json','idempotency-key':'ab100000-aaaa-4000-8000-a00000000001'},body:JSON.stringify({name:'Test',email:'test@example.test',projectType:'Logo design',message:'QA'})});
test('Netlify path has native IP/domain rate rule',()=>assert.deepEqual(config,{path:'/api/project-inquiry',rateLimit:{windowLimit:5,windowSize:60,aggregateBy:['ip','domain']}}));
test('never enable without both exact origin and confirmed private protection',async()=>{for(const patch of [{CONTACT_QA_PRIVATE_VERIFIED:'false'},{CONTACT_QA_ORIGIN:'https://other.example'},{CONTACT_QA_ORIGIN:''}]){const handler=chooseInquiryHandler({env:netlifyQAEnv({...env,...patch}),transport:()=>assert.fail()});assert.equal((await handler(req(origin))).status,503)}});
test('only exact QA origin may send, excluding main site and other Netlify sites',async()=>{let count=0;const handler=chooseInquiryHandler({env:netlifyQAEnv(env),transport:async()=>{count++;return Response.json({id:'mock'})}});for(const wrong of ['https://johnwolfvision.com','https://other.netlify.app'])assert.equal((await handler(req(wrong))).status,403);assert.equal((await handler(req(origin))).status,202);assert.equal(count,1)});
test('public gate fails closed without verified public release and exact business inbox',async()=>{
 const base={...env,CONTACT_QA_ORIGIN:'',CONTACT_QA_PRIVATE_VERIFIED:'false',CONTACT_INQUIRY_TO:'roadgentic@gmail.com'};
 for(const e of [base,{...base,CONTACT_PUBLIC_VERIFIED:'true',CONTACT_INQUIRY_TO:'johnwolfvision@gmail.com'},{...base,CONTACT_PUBLIC_VERIFIED:'true',CONTACT_INQUIRY_TO:'wrong@example.test'},{...base,CONTACT_PUBLIC_VERIFIED:'true',CONTACT_QA_PRIVATE_VERIFIED:'true'}]){
  const h=chooseInquiryHandler({env:netlifyQAEnv(e),transport:()=>assert.fail()});
  assert.equal((await h(req('https://johnwolfvision.com'))).status,503);
 }
});
test('public release permits apex and www only, never the Netlify QA address',async()=>{
 const e={...env,CONTACT_QA_ORIGIN:'',CONTACT_QA_PRIVATE_VERIFIED:'false',CONTACT_PUBLIC_VERIFIED:'true',CONTACT_INQUIRY_TO:'roadgentic@gmail.com'};
 let count=0;const h=chooseInquiryHandler({env:netlifyQAEnv(e),transport:async(_url,opts)=>{assert.deepEqual(JSON.parse(opts.body).to,['roadgentic@gmail.com']);count++;return Response.json({id:'mock'})}});
 for(const wrong of [origin,'https://attacker.test'])assert.equal((await h(req(wrong))).status,403);
 for(const allowed of ['https://johnwolfvision.com','https://www.johnwolfvision.com'])assert.equal((await h(req(allowed))).status,202);
 assert.equal(count,2);
});
