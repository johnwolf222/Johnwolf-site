import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
const OUTPUT='tools-wheel-ui-artifacts';
await mkdir(OUTPUT,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader']});
try{
 for(const [width,height] of [[1440,900],[1024,768],[820,1180],[600,800],[430,932],[390,844],[320,568]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:width<=600,hasTouch:width<=600,reducedMotion:'reduce'});
  try{
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded',timeout:45000});
   const section=page.locator('#contact');
   await section.waitFor({state:'attached'});
   await page.locator('.header a[href="#contact"]').click();
   await page.waitForTimeout(800);
   const m=await section.evaluate(el=>{
    const rect=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
    const copy=el.querySelector('.contact-copy'),form=el.querySelector('form');
    const controls=[...form.querySelectorAll('input:not([type=file]),select,textarea,button')].map(n=>({tag:n.tagName,...rect(n),fontSize:parseFloat(getComputedStyle(n).fontSize)}));
    const headline=copy.querySelector('h2'),accent=headline.querySelector('i'),submit=form.querySelector('.contact-submit');
    return {headline:{font:getComputedStyle(headline).fontFamily,weight:getComputedStyle(headline).fontWeight,color:getComputedStyle(accent).color,style:getComputedStyle(accent).fontStyle,accentWeight:getComputedStyle(accent).fontWeight},submit:{radius:parseFloat(getComputedStyle(submit).borderRadius),color:getComputedStyle(submit).color},section:rect(el),copy:rect(copy),form:rect(form),controls,columns:getComputedStyle(el).gridTemplateColumns,fieldColumns:getComputedStyle(form.querySelector('.contact-field-pair')).gridTemplateColumns};
   });
   if(!m.headline.font.includes('DM Sans')||m.headline.weight!=='500'||m.headline.accentWeight!=='700'||m.headline.style!=='normal'||m.headline.color!=='rgb(135, 80, 241)'||m.submit.radius<100)throw Error('Contact typography or glass action diverges from approved visual system '+JSON.stringify(m));
   if(m.section.left<-.5||m.section.right>width+.5||m.form.left<0||m.form.right>width+.5||m.copy.left<0||m.copy.right>width+.5)throw Error('Contact exceeds viewport '+JSON.stringify(m));
   if(width>960){if(m.copy.right>m.form.left-20)throw Error('Desktop columns overlap');}
   else if(m.copy.bottom>m.form.top-20||Math.abs(m.copy.left-m.form.left)>2||Math.abs(m.copy.width-m.form.width)>2)throw Error('Stacked layout is not aligned '+JSON.stringify(m));
   for(const c of m.controls){if(c.width<1||c.left<m.form.left-1||c.right>m.form.right+1)throw Error('Control outside card '+JSON.stringify(c));if(c.tag!=='TEXTAREA'&&c.height<44)throw Error('Touch target too short '+JSON.stringify(c));if(width<=720&&c.tag!=='BUTTON'&&c.fontSize<16)throw Error('iOS input font below 16px');}
   await section.locator('summary').first().click();
   if(!await section.locator('details').first().evaluate(el=>el.open))throw Error('Service accordion did not open');
   await section.locator('summary').first().click();
   const form=section.locator('form');
   if(!await form.getByRole('button',{name:'Start a Project',exact:true}).isVisible())throw Error('Approved Start a Project CTA missing');
   await form.locator('[name=name]').fill('Layout test');
   await form.locator('[name=email]').fill('layout@example.invalid');
   await form.locator('[name=projectType]').selectOption('Logo design');
   await form.locator('[name=message]').fill('Local interface validation only; never submit.');
   const picker=form.locator('input[type=file]');
   await picker.setInputFiles(['brief.txt','notes.txt','reference.txt'].map(name=>({name,mimeType:'text/plain',buffer:Buffer.from('local fixture')})));
   if(await form.locator('.contact-files__selected li').count()!==3)throw Error('File picker count failed');
   const remove=form.locator('.contact-files__selected button').first();
   const rb=await remove.boundingBox();if(!rb||rb.width<44||rb.height<44)throw Error('Remove control too small');
   await remove.click();
   if(await form.locator('.contact-files__selected li').count()!==2)throw Error('Removal failed');
   await form.locator('.contact-form__intro').scrollIntoViewIfNeeded();
   await page.screenshot({path:OUTPUT+'/contact-form-'+width+'x'+height+'.png'});
   await section.locator('.contact-copy').scrollIntoViewIfNeeded();
   await page.screenshot({path:OUTPUT+'/contact-intro-'+width+'x'+height+'.png'});
   if(errors.length)throw Error('Page errors '+JSON.stringify(errors));
   console.log('CONTACT UI PASS',JSON.stringify({width,height,columns:m.columns,fieldColumns:m.fieldColumns,controls:m.controls.length,formWidth:m.form.width,errors}));
  }finally{await page.close();}
 }
}finally{await browser.close();}
