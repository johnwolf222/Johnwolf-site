import * as THREE from 'three';

// One set per mounted renderer. The vertex shader bends each card using
// its own uniforms without modifying the underlying grid.
export function createPaperShapes() {
  const grid = new THREE.PlaneGeometry(1, 1, 28, 28);
  const border = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-.502, -.502, .012),
    new THREE.Vector3(.502, -.502, .012),
    new THREE.Vector3(.502, .502, .012),
    new THREE.Vector3(-.502, .502, .012),
  ]);
  const stroke = new THREE.LineBasicMaterial({
    color: 0x8750f1, transparent: true, opacity: 1,
    depthTest: false, depthWrite: false,
  });
  return {
    createCard(material, index) {
      const mesh = new THREE.Mesh(grid, material);
      mesh.userData.galleryIndex = index;
      const outline = new THREE.LineLoop(border, stroke);
      outline.visible = false;
      outline.renderOrder = 1000;
      mesh.add(outline);
      return { mesh, outline };
    },
    dispose() {
      grid.dispose();
      border.dispose();
      stroke.dispose();
    },
  };
}
