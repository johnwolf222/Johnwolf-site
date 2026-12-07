import {defineConfig} from 'vite';
import {criticalMobileShell} from './scripts/critical-mobile-shell.mjs';
import {resolve, dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync, mkdirSync, readFileSync, copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {prepareHeadTransport} from './scripts/prepare-head-transport.mjs';
import {prepareCaseMediaDimensions} from './scripts/prepare-case-media-dimensions.mjs';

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
function qualifiedDelivery(){
  const manifestFile=join(root,'public/about/qualified-delivery.json');
  if(!existsSync(manifestFile))return {head:null,riches:null};
  const m=JSON.parse(readFileSync(manifestFile,'utf8'));
  const hash=file=>createHash('sha256').update(readFileSync(join(root,'public',file))).digest('hex');
  if(m.head.sourceSha256!=='ff224134d9e690c946e2121a5187588f6fe0dff5e2daa379f18de29889fa7c2f'||
     m.head.derivedSha256!=='64641f9d906c3b91daaa987d5353aba7f3a20e5fb55aac65dbfcffdec97c5d06'||
     hash('about/head-interactive.glb')!==m.head.sourceSha256||
     hash('about/head-qualified-64641f9d.glb')!==m.head.derivedSha256||
     hash('brands/riches-approved-vertical.png')!==m.riches.sourceSha256||
     hash('brands/riches-qualified.webp')!==m.riches.derivedSha256||
     !m.riches.exactPixelsAndMetadata)throw new Error('Qualified delivery integrity verification failed');
  console.info('[delivery] Verified original and derived asset hashes.');
  return {head:'/about/head-qualified-64641f9d.glb',riches:'/brands/riches-qualified.webp'};
}
export default defineConfig(()=>{
  ensureApprovedModel();
  prepareCaseMediaDimensions(root);
  const delivery=qualifiedDelivery();
  const transport=prepareHeadTransport(root);
  return {
    plugins:[criticalMobileShell()],
    define:{__JW_HEAD_TRANSPORT__:JSON.stringify(transport),__JW_QUALIFIED_HEAD__:JSON.stringify(delivery.head),__JW_QUALIFIED_RICHES__:JSON.stringify(delivery.riches)},
    build:{rollupOptions:{input:{main:resolve(root,'index.html'),about:resolve(root,'about.html')}}}
  };
});
