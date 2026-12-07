// Preserve the original full-resolution fallback; only delivery changes.
export async function loadQualifiedHead(loader,original){
  try{return await loader.loadAsync('/about/head-qualified-64641f9d.glb');}
  catch(error){console.warn('[head] Lossless model unavailable; restoring approved original.',error);return loader.loadAsync(original);}
}
