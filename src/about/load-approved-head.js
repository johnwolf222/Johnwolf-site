// Lossless transport for the SHA-pinned model. Unsupported browsers or
// failed transport requests use the unchanged GLB, with the same loader.
export async function loadApprovedHead(loader,path){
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
