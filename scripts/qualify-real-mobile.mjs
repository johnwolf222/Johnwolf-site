import {mkdir,writeFile,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
// Real-device sessions may incur charges. Never start automatically.
assert.equal(process.env.JWV_REAL_DEVICE_APPROVED,'YES','Explicit approval and confirmed plan required');
const username=process.env.BROWSERSTACK_USERNAME,key=process.env.BROWSERSTACK_ACCESS_KEY;
assert.ok(username&&key,'Configure provider credentials securely, never commit them');
const tunnel=process.env.BROWSERSTACK_LOCAL_IDENTIFIER;
assert.ok(tunnel,'Start a private BrowserStack Local tunnel first');
const matrix=JSON.parse(process.env.JWV_DEVICE_MATRIX||'[]');
assert.ok(matrix.length>=2&&matrix.length<=4&&matrix.some(d=>d.browserName==='safari')&&matrix.some(d=>d.browserName==='chrome'),'Select exact available iPhone Safari and Android Chrome configurations');
for(const d of matrix)assert.ok(d.deviceName&&d.osVersion&&['safari','chrome'].includes(d.browserName));
const count=Number(process.env.JWV_PAIR_COUNT||5);
assert.ok(Number.isInteger(count)&&count>=1&&count<=10);
const base=process.env.JWV_BASE_URL||'http://localhost:5174/';
const candidate=process.env.JWV_CANDIDATE_URL||'http://localhost:5175/';
for(const url of [base,candidate])assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname),'Only private locally served QA builds permitted');
const out='real-mobile-evidence';
await mkdir(out,{recursive:true});
const auth='Basic '+Buffer.from(username+':'+key).toString('base64');
const hub='https://hub-cloud.browserstack.com/wd/hub';
const run=randomUUID();
async function request(url,method='GET',body){
 const creating=url===hub+'/session'&&method==='POST';
 const timeout=creating?240000:90000;
 const res=await fetch(url,{method,headers:{Authorization:auth,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(timeout)});
 const data=await res.json();
 if(!res.ok){const category=data?.value?.error||data?.error||'request rejected';throw Error('Provider HTTP '+res.status+' '+String(category).slice(0,100));}
 if(data.value?.error)throw Error('WebDriver '+data.value.error);
 return data;
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const results=[];
if(process.env.JWV_PRIOR_EVIDENCE){
 const prior=JSON.parse(await readFile(process.env.JWV_PRIOR_EVIDENCE,'utf8'));
 assert.equal(count,1,'Prior smoke evidence only supports one observation per mode');
 assert.equal(prior.length,1);
 const p=prior[0];
 assert.equal(p.mode,'baseline');assert.equal(p.device.deviceName,'iPhone 13');assert.equal(p.device.osVersion,'18');
 assert.equal(p.provider.hashedId,p.sessionId);assert.equal(p.provider.device,'iPhone 13');
 assert.equal(p.gpu.pass,true);assert.equal(p.coldTransferVerified,true);assert.equal(p.startup.timing.contextLosses,0);
 assert.ok(!p.error&&!p.providerError&&!p.cleanupFailed);
 const verified=await request('https://api.browserstack.com/automate/sessions/'+encodeURIComponent(p.sessionId)+'.json');
 assert.equal(verified.automation_session?.device,'iPhone 13');
 assert.equal(verified.automation_session?.hashed_id,p.sessionId);
 assert.ok(!/running|queued/i.test(String(verified.automation_session?.status)),'Prior session still active');
 p.reusedFromRun=47935333654;p.providerFinalStatus=verified.automation_session?.status;
 results.push(p);
 await writeFile(out+'/results.json',JSON.stringify(results,null,2));
 console.log('REUSED_VERIFIED_BASELINE',JSON.stringify({device:p.device,ready:p.startup.timing.ready,gpu:p.gpu.pass,status:p.providerFinalStatus}));
}
async function waitForRelease(){
 const until=Date.now()+90000;
 do{
   const p=await request('https://api.browserstack.com/automate/plan.json');
   assert.equal(p.automate_plan,'Free','Free plan required');
   if(p.parallel_sessions_running===0&&p.queued_sessions===0)return;
   await sleep(3000);
 }while(Date.now()<until);
 throw Error('Provider still reports active or queued sessions; stop without duplicate allocation');
}
async function session(device,mode,i){
 const name=device.deviceName+' '+mode+' '+(i+1);
 await waitForRelease();
 console.log('DEVICE_SESSION_REQUEST',JSON.stringify({name,device,mode,run}));
 const began=Date.now();
 let response;
 try{response=await request(hub+'/session','POST',{capabilities:{alwaysMatch:{
   browserName:device.browserName,pageLoadStrategy:'normal',
   'bstack:options':{deviceName:device.deviceName,osVersion:device.osVersion,realMobile:true,local:true,localIdentifier:tunnel,idleTimeout:60,projectName:'JWV mobile qualification',buildName:run,sessionName:name}
 },firstMatch:[{}]}});}catch(error){
   const failure={run,device,mode,pair:i+1,stage:'session-creation',elapsedMs:Date.now()-began,error:String(error.message||error)};
   await writeFile(out+'/session-creation-failure.json',JSON.stringify(failure,null,2));
   console.log('DEVICE_SESSION_CREATION_FAILED',JSON.stringify(failure));
   throw error;
 }
 const id=response.value?.sessionId||response.sessionId;
 assert.ok(id,'Missing provider session ID');
 console.log('DEVICE_SESSION_CREATED',JSON.stringify({id,device,mode,elapsedMs:Date.now()-began}));
 const path=hub+'/session/'+encodeURIComponent(id);
 const cmd=async(s,method='GET',body)=>(await request(path+s,method,body)).value;
 const evidence={device,mode,pair:i+1,sessionId:id};
 const file=out+'/'+device.deviceName.replace(/[^a-z0-9]/gi,'-')+'-'+mode+'-'+i;
 try{
   const url=new URL(mode==='baseline'?base:candidate);
   url.searchParams.set('jwv-device-qa','1');
   await cmd('/timeouts','POST',{pageLoad:60000,script:30000});
   await cmd('/url','POST',{url:url.href});
   console.log('DEVICE_NAVIGATION_COMPLETE',JSON.stringify({id,mode}));
   const deadline=Date.now()+75000;
   while(Date.now()<deadline){
     const ready=await cmd('/execute/sync','POST',{script:'return !!document.querySelector(".jw-new-home__head-canvas.is-ready") && !!window.__jwvDeviceQA?.probe;',args:[]});
     if(ready)break;
     await sleep(500);
   }
   console.log('DEVICE_COLLECT_STARTUP',JSON.stringify({id,mode}));
   evidence.startup=await cmd('/execute/sync','POST',{script:`return {ready:!!document.querySelector('.jw-new-home__head-canvas.is-ready'),headCount:document.querySelectorAll('.jw-continuous-head').length,timing:window.__jwvRealTiming||null,ua:navigator.userAgent,dpr:devicePixelRatio,viewport:[innerWidth,innerHeight],resources:performance.getEntriesByType('resource').filter(r=>/head.*(glb|webp|svg)/.test(r.name)).map(r=>({name:r.name,bytes:r.transferSize,start:r.startTime,end:r.responseEnd}))};`,args:[]});
   assert.equal(evidence.startup.ready,true);
   assert.equal(evidence.startup.headCount,1);
   assert.ok(Number.isFinite(evidence.startup.timing?.ready),'Missing pre-navigation timing instrumentation');
   assert.equal(evidence.startup.timing.contextLosses,0,'WebGL context lost during startup');
   const model=evidence.startup.resources.find(r=>/\.glb(?:\?|$)/.test(r.name));
   evidence.coldTransferVerified=Boolean(model?.bytes>0);
   await writeFile(file+'.png',Buffer.from(await cmd('/screenshot'),'base64'));
   // Diagnostic executed only AFTER startup timings and screenshot collection.
   evidence.gpu=await cmd('/execute/async','POST',{script:'const done=arguments[arguments.length-1]; if(!window.__jwvDeviceQA?.probe){done({pass:false,error:"missing GPU probe"});return;} window.__jwvDeviceQA.probe().then(done,e=>done({pass:false,error:String(e)}));',args:[]});
   assert.equal(evidence.gpu.pass,true,'GPU texture diagnostic did not pass');
   assert.doesNotMatch(evidence.gpu.renderer||'',/swiftshader|llvmpipe|software/i);
   assert.ok(evidence.coldTransferVerified,'Cold model transfer not evidenced; GPU result preserved separately');
 }catch(e){evidence.error=String(e.message||e);}
 finally{
   try{await cmd('','DELETE');}catch{evidence.cleanupFailed=true;}
   try{
     const details=await request('https://api.browserstack.com/automate/sessions/'+encodeURIComponent(id)+'.json');
     const s=details.automation_session;
     evidence.provider={device:s?.device,os:s?.os,osVersion:s?.os_version,hashedId:s?.hashed_id,status:s?.status};
     assert.equal(s?.device,device.deviceName,'Provider device identity mismatch');
     const requested=String(device.osVersion).split('.')[0];
     assert.equal(String(s?.os_version).split('.')[0],requested,'Provider OS major version mismatch');
     assert.equal(s?.hashed_id,id,'Provider session identity mismatch');
     assert.ok(device.browserName==='safari'?/ios/i.test(s?.os):/android/i.test(s?.os));
   }catch(e){evidence.providerError=String(e.message||e);}
   results.push(evidence);
   await writeFile(file+'.json',JSON.stringify(evidence,null,2));
   await writeFile(out+'/results.json',JSON.stringify(results,null,2));
   console.log('REAL_DEVICE_SESSION',JSON.stringify({device:evidence.device,mode:evidence.mode,sessionId:evidence.sessionId,provider:evidence.provider,error:evidence.error,providerError:evidence.providerError,cleanupFailed:evidence.cleanupFailed,coldTransferVerified:evidence.coldTransferVerified,startup:evidence.startup?.timing,gpu:evidence.gpu?{pass:evidence.gpu.pass,renderer:evidence.gpu.renderer,textureEvidence:evidence.gpu.textureEvidence?.map(t=>({sourceDimensions:t.sourceDimensions,gpuDimensions:t.gpuDimensions,top:t.top,bottom:t.bottom,pass:t.pass}))}:null}));
 }
 return !evidence.error&&!evidence.providerError&&!evidence.cleanupFailed;
}
let passed=true;
qualification: for(const device of matrix)for(let i=0;i<count;i++){
 const order=i%2?['candidate','baseline']:['baseline','candidate'];
 for(const mode of order){
   if(results.some(r=>r.device.deviceName===device.deviceName&&r.device.osVersion===device.osVersion&&r.mode===mode&&r.pair===i+1&&!r.error&&!r.providerError&&!r.cleanupFailed))continue;
   if(!await session(device,mode,i)){passed=false;break qualification;}
 }
 if(!passed)break;
}
const median=values=>{const a=[...values].sort((a,b)=>a-b),mid=Math.floor(a.length/2);return a.length%2?a[mid]:(a[mid-1]+a[mid])/2;};
const summary={run,count,passed,reusedPriorBaseline:results.some(r=>r.reusedFromRun),comparisonLimitation:'Single smoke sample per device/mode; reused baseline is not interleaved, and native LCP may be unavailable on Safari.',devices:[]};
for(const device of matrix){
 const group=results.filter(r=>r.device.deviceName===device.deviceName&&r.device.osVersion===device.osVersion);
 const modes={};
 for(const mode of ['baseline','candidate']){
   const rows=group.filter(r=>r.mode===mode&&!r.error&&!r.providerError);
   const timings=rows.map(r=>r.startup.timing);
   const lcp=timings.map(t=>t.lcp?.at(-1)?.time).filter(Number.isFinite);
   const ready=timings.map(t=>t.ready).filter(Number.isFinite);
   modes[mode]={count:rows.length,medianLcp:lcp.length===count?median(lcp):null,medianReady:ready.length===count?median(ready):null,
     lcpRange:lcp.length?[Math.min(...lcp),Math.max(...lcp)]:null,readyRange:ready.length?[Math.min(...ready),Math.max(...ready)]:null};
 }
 summary.devices.push({device,modes});
 if(modes.baseline.count!==count||modes.candidate.count!==count)summary.passed=false;
}
await writeFile(out+'/summary.json',JSON.stringify(summary,null,2));
console.log('REAL_MOBILE_EVIDENCE',JSON.stringify(summary));
if(!summary.passed)process.exitCode=1;
// "passed" means the evidence collection succeeded, not release acceptance.
