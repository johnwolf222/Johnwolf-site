import {defineConfig} from 'vite';
import {resolve, dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync, mkdirSync, readFileSync, copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const root=dirname(fileURLToPath(import.meta.url));
const target=join(root,'public/about/head-interactive.glb');
const approvedSha='42fa6e31d60018fba35e2d553ae7f67e0b10924f';

function gitBlobSha(file){
  const bytes=readFileSync(file);
  return createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
}
function ensureApprovedModel(){
  const choices=[
    process.env.JOHN_WOLF_APPROVED_HEAD,
    resolve(root,'../john-wolf-3d-head/web/public/head-interactive.glb'),
    '/workspaces/john-wolf-3d-head/web/public/head-interactive.glb'
  ].filter(Boolean);
  if(existsSync(target)){
    if(gitBlobSha(target)!==approvedSha)throw new Error('About model differs from the approved head');
    return;
  }
  for(const candidate of choices){
    if(!existsSync(candidate))continue;
    if(gitBlobSha(candidate)!==approvedSha)throw new Error('Found a head model with the wrong SHA at '+candidate);
    mkdirSync(dirname(target),{recursive:true});
    copyFileSync(candidate,target);
    console.info('[about] Exact approved 3D head model copied from '+candidate);
    return;
  }
  console.warn('[about] Original approved 3D head missing. Set JOHN_WOLF_APPROVED_HEAD or copy web/public/head-interactive.glb from the original repository.');
}
const qualified=join(root,'public/about/head-qualified-64641f9d.glb');
function verifyQualifiedModel(){
  if(!existsSync(qualified)||createHash('sha256').update(readFileSync(qualified)).digest('hex')!=='64641f9d906c3b91daaa987d5353aba7f3a20e5fb55aac65dbfcffdec97c5d06')throw new Error('Lossless model integrity failure');
}
// Keep route matching synchronous, including direct links. The complete
// narratives and media descriptors belong to the on-demand reader only.
const catalog = JSON.parse(readFileSync(join(root,'src/content/approved-case-studies.json'),'utf8'));
const routes = catalog.studies.map(({id,name}) => ({id,name}));
function vendorChunk(id) {
  if (!id.includes('/node_modules/')) return;
  if (id.endsWith('/three/build/three.core.js')) return 'three-core';
  if (id.endsWith('/three/build/three.module.js')) return 'three-webgl';
  if (id.includes('/gsap/')) return 'motion';
  if (/\/(react|react-dom|scheduler)\//.test(id)) return 'react-runtime';
}
function verifyReaderSplit() {
  return {
    name:'verify-reader-split',
    apply:'build',
    generateBundle(_, bundle) {
      const entry = Object.values(bundle).find(item => item.type==='chunk' && item.isEntry && item.name==='main');
      if (!entry) this.error('Missing homepage entry');
      const visited = new Set();
      function visit(chunk) {
        if (!chunk || visited.has(chunk.fileName)) return;
        visited.add(chunk.fileName);
        if (chunk.moduleIds.some(id => /\/(CaseStudyReader\.jsx|approved-case-studies\.json)$/.test(id)))
          throw new Error('Full case studies entered the initial homepage bundle');
        chunk.imports.forEach(name => visit(bundle[name]));
      }
      visit(entry);
      this.info('Verified homepage static imports exclude the case reader and full catalog');
    }
  };
}
export default defineConfig({
  define:{__JW_STUDY_ROUTES__:JSON.stringify(routes)},
  plugins:[verifyReaderSplit(),{name:'approved-about-model',configResolved:()=>{ensureApprovedModel();verifyQualifiedModel();}}],
  build:{rollupOptions:{output:{manualChunks:vendorChunk},input:{main:resolve(root,'index.html'),about:resolve(root,'about.html')}}}
});
