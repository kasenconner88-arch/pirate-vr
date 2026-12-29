import * as THREE from 'three';
import { sfx, unlock } from './audio.js';
// Pointing and clicking, shared by both VR controllers and the mouse / touch screen.
// A target is { mesh, onHover(isOver, pointer), onDown(), onUp(), onClick(pointer) }.
export class Pointers {
  constructor(renderer, camera, rig) {
    this.renderer = renderer; this.camera = camera; this.targets = []; this.ray = new THREE.Raycaster(); this.enabled = true; this.beams = true; // beams: draw the light ray from each controller
    this.xr = [0, 1].map(i => this.#controller(i, rig));
    this.mouse = { kind: 'mouse', active: false, ndc: new THREE.Vector2(), over: null, down: null };
    const el = renderer.domElement;
    const at = (e) => { const r = el.getBoundingClientRect(); this.mouse.ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); this.mouse.active = true; };
    el.addEventListener('pointermove', at);
    el.addEventListener('pointerleave', () => { this.mouse.active = false; });
    el.addEventListener('pointerdown', (e) => { unlock(); at(e); this.#cast(this.mouse); this.#press(this.mouse); });
    window.addEventListener('pointerup', () => { this.#release(this.mouse); });
    window.addEventListener('pointercancel', () => { this.mouse.down?.onUp?.(); this.mouse.down = null; });
  }
  setTargets(list) { for (const p of [...this.xr, this.mouse]) { if (p.over) p.over.onHover?.(false, p); p.over = null; p.down = null; } this.targets = list; }
  #controller(i, rig) {
    const node = this.renderer.xr.getController(i), grip = this.renderer.xr.getControllerGrip(i); rig.add(node, grip);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.0012, .003, 1, 8, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -.5), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color('#ffd98a') }, k: { value: .5 } },
      vertexShader: 'varying float z;void main(){z=-position.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying float z;uniform vec3 c;uniform float k;void main(){gl_FragColor=vec4(c,k*smoothstep(0.,.05,z)*(1.-z*.55));}' }));
    const dot = new THREE.Group();
    dot.add(new THREE.Mesh(new THREE.CircleGeometry(.011, 24), new THREE.MeshBasicMaterial({ color: '#fff', depthTest: false, transparent: true, toneMapped: false })), new THREE.Mesh(new THREE.RingGeometry(.018, .023, 32), new THREE.MeshBasicMaterial({ color: '#ffcf6b', depthTest: false, transparent: true, toneMapped: false })));
    dot.children.forEach(m => { m.renderOrder = 60; }); dot.visible = false; node.add(beam, dot); const model = controllerModel(); grip.add(model);
    const p = { kind: 'xr', node, grip, model, beam, dot, source: null, over: null, down: null };
    node.visible = grip.visible = false;
    node.addEventListener('connected', (e) => { p.source = e.data.profiles.some(n => n.includes('hand')) ? null : e.data; /* controllers only: a tracked hand points at nothing and presses nothing */ });
    node.addEventListener('disconnected', () => { p.source = null; if (p.over) p.over.onHover?.(false, p); p.over = p.down = null; });
    node.addEventListener('selectstart', () => { if (!p.source) return; unlock(); this.#cast(p); this.#press(p); });
    node.addEventListener('selectend', () => this.#release(p));
    return p;
  }
  #cast(p) {
    let hit = null;
    if (this.enabled && this.targets.length) {
      if (p.kind === 'xr') { p.node.updateWorldMatrix(true, false); this.ray.ray.origin.setFromMatrixPosition(p.node.matrixWorld); this.ray.ray.direction.set(0, 0, -1).transformDirection(p.node.matrixWorld); }
      else { this.camera.updateMatrixWorld(); this.ray.setFromCamera(p.ndc, this.camera); }
      hit = this.ray.intersectObjects(this.targets.map(t => t.mesh), false)[0] || null;
    }
    p.uv = hit?.uv || null; const over = hit && this.targets.find(t => t.mesh === hit.object);
    if (over !== p.over) { const old = p.over; p.over = over || null; old?.onHover?.(false, p); if (over) { over.onHover?.(true, p); pulse(p, .25, 25); } }
    return hit;
  }
  #press(p) { if (!this.enabled || !p.over) return; p.down = p.over; sfx.press(); pulse(p, .6, 40); p.down.onDown?.(p); }
  #release(p) { const d = p.down; p.down = null; if (!d) return; d.onUp?.(p); if (this.enabled && p.over === d) d.onClick?.(p); }
  update() {
    const xr = this.renderer.xr.isPresenting;
    for (const p of this.xr) {
      if (!xr || !p.source) { p.dot.visible = false; continue; }
      const hit = this.#cast(p), d = hit ? hit.distance : 3;
      p.beam.visible = this.beams; p.beam.scale.z = d; p.beam.material.uniforms.k.value = hit ? .95 : .4;
      p.dot.visible = !!hit; if (hit) { p.dot.position.set(0, 0, -d + .004); p.dot.scale.setScalar(d / 2.2 * (p.down ? .7 : 1)); }
    }
    if (!xr && this.mouse.active) { this.#cast(this.mouse); this.renderer.domElement.style.cursor = this.mouse.over ? 'pointer' : ''; }
    else if (this.mouse.over) { this.mouse.over.onHover?.(false, this.mouse); this.mouse.over = null; }
  }
  isHovered(t) { return this.mouse.over === t || this.xr.some(p => p.over === t); }
}
export function pulse(p, strength, ms) { const h = p?.source?.gamepad?.hapticActuators?.[0]; try { h?.pulse?.(strength, ms)?.catch?.(() => {}); } catch { /* no haptics */ } }

function controllerModel() {
  const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: '#2a2430', roughness: .55 }), gold = new THREE.MeshStandardMaterial({ color: '#e0a944', roughness: .3, metalness: .85 });
  const add = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
  add(new THREE.CapsuleGeometry(.017, .075, 6, 16), dark, 0, -.012, .035, 1.25);
  add(new THREE.CylinderGeometry(.027, .024, .022, 24), dark, 0, .008, -.022, .25);
  add(new THREE.TorusGeometry(.0265, .0025, 8, 32), gold, 0, .017, -.02, Math.PI / 2 + .25);
  add(new THREE.CylinderGeometry(.007, .006, .014, 12), gold, .007, .026, -.024, .25);
  add(new THREE.TorusGeometry(.0185, .003, 8, 24), gold, 0, -.024, .07, 1.25 + Math.PI / 2);
  add(new THREE.BoxGeometry(.012, .022, .014), gold, 0, -.014, -.038, .4);
  return g;
}
