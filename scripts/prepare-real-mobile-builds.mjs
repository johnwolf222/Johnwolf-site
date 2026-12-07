import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,copyFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const destination=resolve(process.argv[2]||join(root,'..','jwv-real-mobile-builds'));
assert.ok(!existsSync(destination),'Use a fresh destination to avoid mixed builds');
mkdirSync(destination,{recursive:true});
const env={...process.env};
delete env.BROWSERSTACK_USERNAME;delete env.BROWSERSTACK_ACCESS_KEY;delete env.JWV_REAL_DEVICE_APPROVED;
const exec=(cmd,args,cwd=root)=>execFileSync(cmd,args,{cwd,env,stdio:'inherit'});
const probe=join(root,'src/about/device-texture-evidence.js');
const marker='      setReady(true);\n      start();';
const hook=marker+`
      if (new URLSearchParams(location.search).get('jwv-device-qa') === '1') {
        import('./about/device-texture-evidence.js').then(({installDeviceTextureEvidence})=>{
          if(live && loaded)installDeviceTextureEvidence(renderer,geometry,()=>live&&loaded);
        }).catch(error=>console.error('[device QA] Evidence module failed',error));
      }`;
const instrumentation=`<script>
(() => {
  const supported=window.PerformanceObserver?.supportedEntryTypes||[];
  const t=window.__jwvRealTiming={supported,lcp:[],ready:null,errors:[],contextLosses:0};
  if(supported.includes('largest-contentful-paint')){
    new PerformanceObserver(list=>{
      for(const p of list.getEntries())t.lcp.push({time:p.startTime,size:p.size,tag:p.element?.tagName,cls:p.element?.getAttribute('class')});
    }).observe({type:'largest-contentful-paint',buffered:true});
  }
  const scan=()=>{if(t.ready===null&&document.querySelector('.jw-new-home__head-canvas.is-ready'))t.ready=performance.now();};
  new MutationObserver(scan).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
  addEventListener('error',e=>t.errors.push(e.message||'resource error'),true);
  addEventListener('unhandledrejection',e=>t.errors.push(String(e.reason)));
  addEventListener('webglcontextlost',()=>t.contextLosses++,true);
})();
</script>`;
const manifest={};
for(const [mode,sha,port] of [
  ['baseline','bfc48d6fa164cbf06cc548ca6908d019165844ba',5174],
  ['candidate','683f0393fa756ab63fa6e298f5fd33e9884a6c34',5175]
]){
 const cwd=join(destination,mode);
 exec('git',['worktree','add','--detach',cwd,sha]);
 const head=join(cwd,'src/HomepageHead.jsx');
 let source=readFileSync(head,'utf8');
 assert.equal(source.split(marker).length,2);
 source=source.replace(marker,hook);
 writeFileSync(head,source);
 copyFileSync(probe,join(cwd,'src/about/device-texture-evidence.js'));
 exec('npm',['ci'],cwd);
 exec('npm',['run','build'],cwd);
 const html=join(cwd,'dist/index.html');
 const content=readFileSync(html,'utf8');
 assert.equal(content.split('<head>').length,2);
 writeFileSync(html,content.replace('<head>','<head>'+instrumentation));
 manifest[mode]={sourceCommit:sha,port,worktree:cwd,diagnosticOnly:true};
}
writeFileSync(join(destination,'builds.json'),JSON.stringify(manifest,null,2));
console.log('REAL_DEVICE_BUILDS',JSON.stringify(manifest));
console.log('Serve each worktree using npm run preview -- --host 127.0.0.1 --port <port> --strictPort. Both builds have identical test-only timing and GPU instrumentation.');
