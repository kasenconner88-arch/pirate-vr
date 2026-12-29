import * as THREE from 'three';
// After-images: frozen copies of a character's pose, tinted, that fade within a third of a second.
export class Ghosts {
  constructor(parent, n = 3) { this.parent = parent; this.list = Array.from({ length: n }, () => ({ mesh: null, t: 1 })); }
  spawn(model, color) {
    const src = model.group.children.find(o => o.isSkinnedMesh), g = this.list.reduce((a, b) => b.t > a.t ? b : a); this.#drop(g); src.skeleton.update();
    const sk = new THREE.Skeleton(src.skeleton.bones, src.skeleton.boneInverses); sk.update(); sk.computeBoneTexture(); sk.update = () => {}; // the pose stays as it was
    g.mesh = new THREE.SkinnedMesh(src.geometry, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })); g.mesh.bind(sk, new THREE.Matrix4()); g.mesh.frustumCulled = false; g.t = 0; this.parent.add(g.mesh);
  }
  #drop(g) { if (!g.mesh) return; g.mesh.removeFromParent(); g.mesh.material.dispose(); g.mesh.skeleton.dispose(); g.mesh = null; } // the geometry belongs to the character
  update(dt) { for (const g of this.list) if (g.mesh) { g.t += dt * 3; if (g.t >= 1) this.#drop(g); else g.mesh.material.opacity = .4 * (1 - g.t); } }
  dispose() { this.list.forEach(g => this.#drop(g)); }
}
