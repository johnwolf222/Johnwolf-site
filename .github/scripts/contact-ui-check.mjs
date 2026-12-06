import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
const OUTPUT='tools-wheel-ui-artifacts';
await mkdir(OUTPUT,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader']});
try{
 for(const [width,height] of [[1440,900],[1024,768],[820,1180],[600,800],[430,932],[390,844],[320,568]]){
  const mobile=width<=600;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'});
  try{
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded',timeout:45000});
   const section=page.locator('#contact'),tab=section.getByRole('button',{name:'Start a Project',exact:true});
   const dialog=section.locator('dialog'),form=dialog.locator('form');
   await page.locator('.header a[href="#contact"]').click();
   await page.waitForTimeout(1100);
   await tab.scrollIntoViewIfNeeded();
   if(await dialog.isVisible()||await tab.getAttribute('aria-expanded')!=='false')throw Error('Form must start collapsed');
   const b=await tab.boundingBox();
   if(!b||b.height<44||b.x<0||b.x+b.width>width+1)throw Error('Tab is not a visible usable target');
   await page.screenshot({path:OUTPUT+'/contact-collapsed-'+width+'x'+height+'.png'});
   if(mobile){
    const client=await page.context().newCDPSession(page);
    const x=Math.round(b.x+b.width/2),y=Math.round(b.y+b.height/2);
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let i=1;i<=5;i++)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-i*13}]});
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await client.detach();
   }else await tab.click();
   const awaitOpened=async()=>{
    await dialog.waitFor({state:'visible',timeout:10000});
    // Wait on the real animation lifecycle, not a wall-clock delay that can
    // expire before the compositor renders the last frame under software GL.
    await dialog.evaluate(async el=>{
     await Promise.all(el.getAnimations().map(animation=>animation.finished));
    });
    await page.waitForFunction(()=>{
     const el=document.getElementById('contact-project-drawer');
     if(!el?.open)return false;
     const r=el.getBoundingClientRect();
     return r.top>=-1&&Math.abs(r.bottom-innerHeight)<=2;
    },{},{timeout:10000});
   };
   await awaitOpened();
   if(await tab.getAttribute('aria-expanded')!=='true')throw Error('Tab open state not announced');
   const m=await dialog.evaluate(el=>{
    const r=node=>{const b=node.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height}};
    const form=el.querySelector('form'),submit=form.querySelector('.contact-submit');
    const controls=[...form.querySelectorAll('input:not([type=file]),select,textarea,button')].map(n=>({tag:n.tagName,...r(n),fontSize:parseFloat(getComputedStyle(n).fontSize)}));
    return {sheet:r(el),form:r(form),controls,bg:getComputedStyle(el).backgroundImage,submitBg:getComputedStyle(submit).backgroundColor,headingColor:getComputedStyle(form.querySelector('h3')).color,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight,body: r(el.querySelector('.contact-form__body')),action:r(el.querySelector('.contact-form__action')),initialSubmit:r(submit),topBackground:getComputedStyle(el.querySelector('.contact-drawer__top')).backgroundColor,focused:document.activeElement.id};
   });
   if(m.sheet.left<-.5||m.sheet.right>width+.5||m.sheet.top<0||m.sheet.bottom>height+1)throw Error('Drawer escapes viewport '+JSON.stringify(m));
   if(m.initialSubmit.bottom>height+1||m.initialSubmit.top<m.sheet.top||m.body.bottom>m.action.top+1||m.topBackground!=='rgba(0, 0, 0, 0)'||m.focused!=='contact-form-heading')throw Error('Editorial sheet action or initial focus is incorrect '+JSON.stringify(m));
   if(!m.bg.includes('gradient')||m.submitBg!=='rgb(255, 255, 255)'||m.headingColor!=='rgb(255, 255, 255)')throw Error('Purple sheet theme missing');
   if(await form.locator('.contact-field__icon').count()!==5)throw Error('Reference field icons missing');
   if(!await form.getByRole('button',{name:/Add Attachments/}).isVisible())throw Error('Attachment action missing');
   for(const c of m.controls){if(c.width<1||c.left<m.form.left-1||c.right>m.form.right+1)throw Error('Control outside form');if(c.tag!=='TEXTAREA'&&c.height<44)throw Error('Touch target too short');if(width<=720&&c.tag!=='BUTTON'&&c.fontSize<16)throw Error('iOS font below 16px');}
   await form.locator('[name=name]').fill('Layout test');
   await form.locator('[name=email]').fill('layout@example.invalid');
   await form.locator('[name=projectType]').selectOption('Logo design');
   await form.locator('[name=message]').fill('Local interface validation only; never submit.');
   await form.locator('input[type=file]').setInputFiles(['brief.txt','notes.txt','reference.txt'].map(name=>({name,mimeType:'text/plain',buffer:Buffer.from('local fixture')})));
   if(await form.locator('.contact-files__selected li').count()!==3)throw Error('File picker count failed');
   await form.locator('.contact-files__selected button').first().click();
   if(await form.locator('.contact-files__selected li').count()!==2)throw Error('Removal failed');
   const submit=form.getByRole('button',{name:'Submit Project',exact:true});
   const sb=await submit.boundingBox();if(!sb||sb.y+sb.height>height+1)throw Error('Submit is not reachable');
   await page.screenshot({path:OUTPUT+'/contact-submit-'+width+'x'+height+'.png'});
   const close=dialog.getByRole('button',{name:'Close project form'});await close.click();
   await dialog.waitFor({state:'hidden',timeout:10000});
   if(await tab.getAttribute('aria-expanded')!=='false')throw Error('Collapse state not announced');
   await tab.click();await awaitOpened();
   if(await form.locator('[name=name]').inputValue()!=='Layout test'||await form.locator('.contact-files__selected li').count()!==2)throw Error('Draft lost on collapse');
   await page.screenshot({path:OUTPUT+'/contact-expanded-'+width+'x'+height+'.png'});
   await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden',timeout:10000});
   if(await tab.getAttribute('aria-expanded')!=='false')throw Error('Escape did not collapse');
   if(errors.length)throw Error('Page errors '+JSON.stringify(errors));
   console.log('CONTACT DRAWER PASS',JSON.stringify({width,height,opening:mobile?'touch swipe':'click',collapsed:true,reopened:true,fieldsPreserved:true,submitReachable:true,errors}));
  }finally{await page.close();}
 }
}finally{await browser.close();}
