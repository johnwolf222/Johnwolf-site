const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
(async()=>{for(const gpu of [false,true]){
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:gpu?['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--no-sandbox','--disable-gpu','--disable-webgl']});
 try{for(const [w,h] of [[390,844],[1440,900]]){
  const p=await b.newPage({viewport:{width:w,height:h},isMobile:w===390,hasTouch:w===390,reducedMotion:gpu?'no-preference':'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/i.test(m.text()))errors.push(m.text())});
  await p.goto(process.env.QA_URL||'http://127.0.0.1:4185',{waitUntil:'domcontentloaded'});
  await p.locator('.jw-projects-journey').waitFor({state:'attached'});
  if(gpu)await p.waitForFunction(()=>document.body.classList.contains('jw-live-paper-ready'),{timeout:60000});
  await p.evaluate(()=>{const n=document.querySelector('.jw-projects-journey');window.scrollTo({top:n.getBoundingClientRect().top+scrollY+.1*innerHeight,behavior:'instant'})});
  await p.waitForFunction(()=>document.querySelector('.jw-projects-stage').dataset.galleryInteractive==='true');
  await p.waitForFunction(()=>[...document.querySelectorAll('.jw-projects-stage__card img')].every(i=>i.complete&&i.naturalWidth>0));
  const radius=await p.locator('.jw-projects-stage__card img').first().evaluate(e=>getComputedStyle(e).borderRadius);
  assert.equal(radius,w===390?'5px':'6px');
  assert.equal(await p.locator('.jw-projects-stage__dots button').count(),7);
  await p.screenshot({path:(process.env.QA_OUTPUT||'/tmp')+'/rounded-'+(gpu?'gpu':'dom')+'-'+w+'.png',timeout:30000});
  assert.equal(errors.length,0,errors.join(';'));
  console.log('PASS',gpu?'WebGL':'DOM',w,h,radius);
  await p.close();
 }}finally{await b.close()}
}})().catch(e=>{console.error(e);process.exit(1)})
