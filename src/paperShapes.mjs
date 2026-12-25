import * as THREE from 'three';

// One set per mounted renderer. The vertex shader bends each card using
// its own uniforms without modifying the underlying grid.
export function createPaperShapes() {
  const grid = new THREE.PlaneGeometry(1, 1, 28, 28);
  // Rounded outline follows the same softly clipped artwork corners.
  const points = [];
  const radius = .025;
  for (const [x, y, angle] of [[1, 1, 0], [-1, 1, Math.PI/2],
    [-1, -1, Math.PI], [1, -1, 3*Math.PI/2]]) {
    for (let step = 0; step <= 6; step++) {
      const t = angle + step * Math.PI / 12;
      points.push(new THREE.Vector3(x * (.502-radius) + radius*Math.cos(t),
        y * (.502-radius) + radius*Math.sin(t), .012));
    }
  }
  const border = new THREE.BufferGeometry().setFromPoints(points);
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
