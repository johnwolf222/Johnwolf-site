import {readFileSync,writeFileSync,existsSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';

// No mesh, material, texture, animation or vertex changes: the browser
// receives exactly the approved GLB bytes after transport decompression.
export function prepareHeadTransport(root){
  const original=join(root,'public/about/head-interactive.glb');
  const delivery=join(root,'public/about/head-interactive.transport.bin');
  if(!existsSync(original)){
    rmSync(delivery,{force:true});
    return null;
  }
  const source=readFileSync(original);
  const compressed=gzipSync(source,{level:9});
  const restored=gunzipSync(compressed);
  if(!source.equals(restored))throw new Error('Head transport changed approved bytes');
  const sha256=createHash('sha256').update(source).digest('hex');
  // Inspect embedded resource sizes without touching the model.
  const jsonLength=source.readUInt32LE(12);
  const gltf=JSON.parse(source.subarray(20,20+jsonLength).toString('utf8'));
  const embeddedImages=(gltf.images||[]).map((image,index)=>({
    index,name:image.name||null,type:image.mimeType||null,
    bytes:gltf.bufferViews?.[image.bufferView]?.byteLength||0
  }));
  const profile={originalBytes:source.length,gzipBytes:compressed.length,
    savedBytes:source.length-compressed.length,sha256,
    extensionsUsed:gltf.extensionsUsed||[],embeddedImages,
    meshCount:gltf.meshes?.length||0,accessorCount:gltf.accessors?.length||0,
    externalResources:[...(gltf.images||[]),...(gltf.buffers||[])].filter(x=>x.uri&&!x.uri.startsWith('data:')).map(x=>x.uri)};
  console.info('HEAD_DELIVERY_PROFILE',JSON.stringify(profile));
  // Avoid adding decode overhead for an insignificant reduction.
  if(compressed.length>source.length*.95 || source.length-compressed.length<262144){
    rmSync(delivery,{force:true});
    console.info('[head] Retaining original delivery; compression savings below threshold.');
    return null;
  }
  writeFileSync(delivery,compressed);
  return '/about/head-interactive.transport.bin';
}
