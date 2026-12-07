import { TextureLoader } from 'three';

// Restrict the WebKit compatibility path to this approved model loader.
// Three's built-in image-element path avoids createImageBitmap during
// document teardown. GLTFLoader still applies the original glTF texture
// sampler, color space, orientation, materials and mesh attributes.
// This is a candidate until pixel sampling and visitor tests pass.
function installWebKitTextureCompatibility(loader){
  const ua=typeof navigator==='undefined'?'':navigator.userAgent;
  const webkit=/AppleWebKit/i.test(ua)&&(!/Chrome|Chromium|Edg|OPR/i.test(ua)||/iPhone|iPad|iPod/i.test(ua));
  if(!webkit||loader.userData?.jwvWebKitTextureCompatibility)return;
  loader.userData={...loader.userData,jwvWebKitTextureCompatibility:true};
  loader.register(parser=>{
    if(parser.textureLoader?.isImageBitmapLoader){
      const t=new TextureLoader(parser.options.manager);
      t.setCrossOrigin(parser.options.crossOrigin);
      t.setWithCredentials(parser.options.withCredentials);
      t.setRequestHeader(parser.options.requestHeader);
      t.setPriority(parser.options.priority);
      t.setCache(parser.options.cache);
      parser.textureLoader=t;
    }
    return {name:'JWV_webkit_head_texture_compatibility'};
  });
}

// Lossless transport for the SHA-pinned model. Unsupported browsers or
// failed transport requests use the unchanged GLB, with the same loader.
export async function loadApprovedHead(loader,path){
  installWebKitTextureCompatibility(loader);
  const optimized=typeof __JW_QUALIFIED_HEAD__==='string'?__JW_QUALIFIED_HEAD__:null;
  if(optimized){
    try{return await loader.loadAsync(optimized);}
    catch(error){console.warn('[head] Qualified GLB unavailable; restoring exact original delivery.',error);}
  }
  const transport=typeof __JW_HEAD_TRANSPORT__==='string'?__JW_HEAD_TRANSPORT__:null;
  if(!transport||typeof DecompressionStream!=='function')return loader.loadAsync(path);
  try{
    const response=await fetch(transport,{credentials:'same-origin'});
    if(!response.ok)throw new Error('Head transport HTTP '+response.status);
    const encoded=await response.arrayBuffer();
    const prefix=new Uint8Array(encoded,0,Math.min(encoded.byteLength,4));
    let bytes;
    // Some delivery hosts may transparently remove the gzip encoding.
    if(prefix[0]===0x1f&&prefix[1]===0x8b){
      bytes=await new Response(new Blob([encoded]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }else{
      bytes=encoded;
    }
    if(bytes.byteLength<20||new DataView(bytes).getUint32(0,true)!==0x46546c67||new DataView(bytes).getUint32(8,true)!==bytes.byteLength)throw new Error('Invalid decompressed GLB');
    const resourcePath=new URL('.',new URL(path,window.location.href)).href;
    return await loader.parseAsync(bytes,resourcePath);
  }catch(error){
    console.warn('[head] Lossless transport unavailable; using approved original.',error);
    return loader.loadAsync(path);
  }
}
