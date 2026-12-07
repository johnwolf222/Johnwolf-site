// Only enabled in an explicitly generated experimental build.
export async function loadMobileProgressiveHead(loader, fallback) {
  if (typeof __JW_PROGRESSIVE_HEAD__ === 'undefined' || !__JW_PROGRESSIVE_HEAD__ ||
      window.innerWidth > 800) return {gltf:await fallback(), upgrade:null};
  try {
    const gltf = await loader.loadAsync('/about/mobile-head-first.glb');
    const textures = new Set();
    gltf.scene.traverse(node => {
      if (!node.isMesh) return;
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        for (const value of Object.values(material || {}))
          if (value?.isTexture) textures.add(value);
      }
    });
    if (!textures.size || [...textures].some(t => t.image?.width !== 1024 || t.image?.height !== 1024))
      throw new Error('Unexpected progressive texture binding');
    performance.mark('jw-mobile-head-preview-parsed');
    return {gltf, upgrade: async (isLive) => {
      // Upgrade only the existing texture sources; never remount the model.
      const image = new Image();
      image.decoding = 'async';
      image.src = '/about/mobile-head-full.webp';
      await image.decode();
      if (!isLive()) return false;
      if (image.naturalWidth !== 4096 || image.naturalHeight !== 4096)
        throw new Error('Unexpected full texture dimensions');
      for (const texture of textures) {
        texture.image = image;
        texture.needsUpdate = true;
      }
      return true;
    }};
  } catch(error) {
    console.warn('[head] Mobile progressive asset unavailable; retaining approved full model',error);
    return {gltf:await fallback(),upgrade:null};
  }
}
