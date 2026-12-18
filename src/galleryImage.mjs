// Reuse the gallery's same-origin image. A cached image may be complete
// before the renderer mounts. Never take ownership of the DOM element.
export function galleryImage(image, path, signal) {
  if (!image || signal.aborted || image.getAttribute('src') !== path ||
      !path.startsWith('/') || path.startsWith('//')) return Promise.resolve(null);
  return new Promise(resolve => {
    function finish(value) {
      image.removeEventListener('load', loaded);
      image.removeEventListener('error', failed);
      signal.removeEventListener('abort', failed);
      resolve(value);
    }
    function failed() { finish(null); }
    function loaded() {
      finish(image.naturalWidth && image.naturalHeight &&
        image.getAttribute('src') === path ? image : null);
    }
    if (image.complete) return loaded();
    image.addEventListener('load', loaded);
    image.addEventListener('error', failed);
    signal.addEventListener('abort', failed);
  });
}
