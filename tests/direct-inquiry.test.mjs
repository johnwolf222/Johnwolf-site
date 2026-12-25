import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseInquiryHandler } from '../server/project-inquiry.js';

const env={CONTACT_DIRECT_ENABLED:'true',CONTACT_RATE_LIMIT_READY:'true',
 CONTACT_RESEND_API_KEY:'TEST-NOT-A-KEY',CONTACT_INQUIRY_FROM:'inquiries@example.test',
 CONTACT_INQUIRY_TO:'owner@example.test'};
const id='ab100000-aaaa-4000-8000-a00000000001';
const domain='https://johnwolfvision.com';
const good={name:'Test Person',email:'person@example.test',projectType:'Brand identity',message:'Test-only project'};
const create=(input=good,override={})=>new Request(domain+'/api/project-inquiry',{method:'POST',
 headers:{origin:domain,'sec-fetch-site':'same-origin','content-type':'application/json','idempotency-key':id,...override},
 body:typeof input==='string'?input:JSON.stringify(input)});
const failIfCalled=()=>{assert.fail('Transport should not have been invoked')};

test('GET disabled is non-cacheable; POST refuses until anti-abuse and transport config ready',async()=>{
 const h=chooseInquiryHandler({env:{...env,CONTACT_RATE_LIMIT_READY:'false'},transport:failIfCalled});
 const status=await h(new Request(domain+'/api/project-inquiry'));
 assert.equal(status.headers.get('cache-control'),'no-store');
 assert.deepEqual(await status.json(),{ready:false});
 assert.equal((await h(create())).status,503);
});
test('GET ready leaks no configuration', async()=>{
 const h=chooseInquiryHandler({env,transport:failIfCalled});
 assert.deepEqual(await (await h(new Request(domain+'/api/project-inquiry'))).json(),{ready:true});
});
test('invalid origin, cross-site header, unsupported method/media and bad key stop before provider', async()=>{
 let attempts=0;
 const h=chooseInquiryHandler({env,transport:()=>{attempts++;return new Response('',{status:503});}});
 assert.equal((await h(create(good,{origin:'https://elsewhere.example'}))).status,403);
 assert.equal((await h(create(good,{'sec-fetch-site':'cross-site'}))).status,403);
 assert.equal((await h(new Request(domain+'/api/project-inquiry',{method:'PUT'}))).status,405);
 assert.equal((await h(create(good,{'content-type':'multipart/form-data'}))).status,415);
 assert.equal((await h(create(good,{'idempotency-key':'bad-key'}))).status,400);
 assert.equal(attempts,0);
});
test('payload restrictions reject files, honeypot, invalid JSON, header injection and oversize body',async()=>{
 let attempts=0;
 const h=chooseInquiryHandler({env,transport:()=>{attempts++;return new Response('',{status:503});}});
 for(const input of [{...good,attachments:['file.txt']},{...good,faxNumber:'spam'},'{invalid',{...good,email:'bad\r\nmail@example.test'},{...good,name:''}])
  assert.equal((await h(create(input))).status,400);
 assert.equal((await h(create({...good,message:'x'.repeat(22000)}))).status,413);
 assert.equal(attempts,0);
});
test('202 requires JSON email-service ID; destination and subject cannot be set by visitor',async()=>{
 const observed=[];
 const h=chooseInquiryHandler({env,transport:async(url,request)=>{observed.push([url,request]);return Response.json({id:'fake-local-receipt'});}});
 for(let i=0;i<2;i++) assert.deepEqual(await (await h(create(good, {origin:'https://www.johnwolfvision.com'}))).json(),{accepted:true});
 const [url,request]=observed[0], body=JSON.parse(request.body);
 assert.equal(url,'https://api.resend.com/emails');
 assert.deepEqual(body.to,['owner@example.test']);
 assert.equal(body.reply_to,good.email);
 assert.equal(body.subject,'New John Wolf Vision project inquiry');
 assert.equal(request.headers['Idempotency-Key'],'jwv-inquiry/'+id);
 assert.equal(observed[1][1].headers['Idempotency-Key'],request.headers['Idempotency-Key']);
 assert.equal((await h(create({...good,to:'attacker@example.test'}))).status,400);
});
test('reject superficially successful replies; provider rejection/throw reports uncertain delivery', async()=>{
 for(const transport of [async()=>Response.json({}),async()=>new Response('',{status:429}),async()=>{throw Error('request unavailable');}]){
  const h=chooseInquiryHandler({env,transport});
  const response=await h(create());
  assert.equal(response.status,502);
  assert.deepEqual(await response.json(),{accepted:false,code:'delivery_unconfirmed'});
 }
});


test('native Resend integration key works without legacy key; explicit key takes precedence',async()=>{
 for(const legacy of ['', 'EXPLICIT-TEST-KEY']){
  const h=chooseInquiryHandler({env:{...env,CONTACT_RESEND_API_KEY:legacy,RESEND_API_KEY:'NATIVE-TEST-KEY'},transport:async(url,request)=>{
   assert.equal(request.headers.Authorization,'Bearer '+(legacy||'NATIVE-TEST-KEY'));
   return Response.json({id:'fake-local-receipt'});
  }});
  assert.equal((await h(create())).status,202);
 }
});
test('preview origin is constrained to its own deployment and is unavailable in production',async()=>{
 const preview='https://jwv-test-abc.vercel.app';
 const config={...env,VERCEL_URL:'jwv-test-abc.vercel.app'};
 const ok=async()=>Response.json({id:'fake-local-receipt'});
 const h=chooseInquiryHandler({env:{...config,VERCEL_ENV:'preview'},transport:ok});
 assert.equal((await h(create(good,{origin:preview}))).status,202);
 assert.equal((await h(create(good,{origin:'https://other.vercel.app'}))).status,403);
 assert.equal((await h(create(good,{origin:preview,'sec-fetch-site':'cross-site'}))).status,403);
 const live=chooseInquiryHandler({env:{...config,VERCEL_ENV:'production'},transport:failIfCalled});
 assert.equal((await live(create(good,{origin:preview}))).status,403);
});
