import * as THREE from 'three';
import { FACTIONS, factions } from './faction.js';
import { tex, bakeSky, makeSky, makeOcean, canvasTex, woodMat, lantern, shipCard } from './environment.js';
// Starter port for each faction: the place the selection screen fades into. Replace or extend this with the real game.
export class World {
  constructor({ renderer, pointers, rig, camera, onLeave }) {
    const id = this.id = factions.current, f = FACTIONS[id], pir = id === 'pirates'; Object.assign(this, { renderer, pointers, rig, camera, onLeave }); this.t = 0; this.keys = new Set(); const g = this.group = new THREE.Group();
    this.skyMap = bakeSky(renderer, pir ? -1 : 1); g.add(makeSky(this.skyMap), makeOcean(this.skyMap, -1.1, pir ? 0 : 1));
    g.add(new THREE.HemisphereLight(pir ? '#ffc9a0' : '#d6ecff', '#6b5138', pir ? 1.1 : 1)); const sun = new THREE.DirectionalLight(pir ? '#ffc08c' : '#fff2d2', pir ? 2.2 : 2); sun.position.set(pir ? -5 : 7, 8, 6); g.add(sun);
    const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, ...o }), add = (geo, m, x, y, z, ry = 0, p = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; p.add(o); return o; };
    const gold = std('#e0ab4a', { metalness: .8, roughness: .35 }), dark = woodMat(.2, 1, '#9a7460');
    // island
    const isl = new THREE.CylinderGeometry(17, 24, 2.4, 56, 3), v = isl.attributes.position; for (let i = 0; i < v.count; i++) { const a = Math.atan2(v.getZ(i), v.getX(i)), r = Math.hypot(v.getX(i), v.getZ(i)); if (r > 1) { const k = 1 + .05 * Math.sin(a * 5) + .04 * Math.sin(a * 9 + 1); v.setX(i, v.getX(i) * k); v.setZ(i, v.getZ(i) * k); } } isl.computeVertexNormals(); add(isl, std(pir ? '#d9a868' : '#efdcae'), 0, -1.22, -27);
    add(new THREE.CylinderGeometry(12.5, 13.2, .12, 48), std(pir ? '#5f7a3d' : '#6fae4f'), 0, .02, -28); add(new THREE.BoxGeometry(2.6, .06, 14), pir ? woodMat(1, 4, '#caa27c') : std('#e7e2d4'), 0, .07, -20);
    // pier
    add(new THREE.BoxGeometry(3.4, .16, 16), woodMat(1.6, 5), 0, -.08, -5); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.13, .15, 3, 10), dark, s * 1.75, -.7, 2.5 - i * 3);
    for (const [x, z] of [[-1.75, -.5], [1.75, -6.5], [-1.75, -9.5], [1.75, 2.5]]) { const l = lantern(); l.position.set(x, .98, z); g.add(l); }
    // banners
    this.cloth = []; const flag = canvasTex(512, 768, (c) => { c.fillStyle = pir ? '#8e1428' : '#173f8c'; c.beginPath(); c.moveTo(0, 0); c.lineTo(512, 0); c.lineTo(512, 768); c.lineTo(256, 640); c.lineTo(0, 768); c.fill(); c.strokeStyle = '#f0c05a'; c.lineWidth = 22; c.beginPath(); c.moveTo(24, 0); c.lineTo(24, 726); c.lineTo(256, 608); c.lineTo(488, 726); c.lineTo(488, 0); c.stroke(); c.drawImage(tex['emblem-' + id].image, 66, 90, 380, 380); });
    const banner = (x, z, s) => { const y = 4.4 * s; add(new THREE.CylinderGeometry(.07, .09, y, 10), dark, x, y / 2, z); add(new THREE.SphereGeometry(.14, 16, 12), gold, x, y + .1, z); add(new THREE.BoxGeometry(1.7 * s, .07, .07), gold, x, y - .25, z + .1); const m = add(new THREE.PlaneGeometry(1.5 * s, 2.25 * s, 8, 14), new THREE.MeshStandardMaterial({ map: flag, side: THREE.DoubleSide, alphaTest: .5, roughness: .9 }), x, y - .25 - 1.125 * s, z + .12); m.userData = { base: m.geometry.attributes.position.array.slice(), h: 1.125 * s }; this.cloth.push(m); };
    banner(-2.5, -13, 1); banner(2.5, -13, 1); banner(-3.4, -22, 1.3); banner(3.4, -22, 1.3);
    // palms
    const leaf = new THREE.PlaneGeometry(.75, 2.6, 2, 8); { const p = leaf.attributes.position; for (let i = 0; i < p.count; i++) { const k = (p.getY(i) + 1.3) / 2.6, w = Math.sin(Math.PI * Math.min(1, k * .92 + .08)); p.setXYZ(i, p.getX(i) * w, .55 * k - 1.35 * k * k - Math.abs(p.getX(i)) * .45, k * 2.5); } leaf.computeVertexNormals(); } const lm = std(pir ? '#4d7a35' : '#4fa03f', { side: THREE.DoubleSide }), bark = std('#8d6641');
    const palm = (x, z, h) => { const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, -.2, z), new THREE.Vector3(x + .2, h * .6, z), new THREE.Vector3(x + h * .22, h, z + .3)); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 12, .15, 8), bark)); for (let i = 0; i < 9; i++) { const o = add(leaf, lm, x + h * .22, h, z + .3, i * .7 + x); o.rotation.x = i % 2 ? .15 : -.12; } };
    [[-9, -18, 5], [9.5, -19, 5.6], [-13, -24, 6.2], [13, -25, 5.4], [-7, -36, 6.6], [8, -37, 6.4], [-5.5, -15.5, 4.3]].forEach(a => palm(...a));
    const doorT = std('#1a1216'), win = new THREE.MeshBasicMaterial({ color: '#ffcc70' });
    if (pir) { // shanty town and lookout
      const wall = woodMat(1.4, .8, '#c79c78'), roof = std('#8e2430'), roof2 = std('#1f6f74');
      const hut = (x, z, w, h, d, ry, r) => { const o = new THREE.Group(); o.position.set(x, 0, z); o.rotation.y = ry; g.add(o); add(new THREE.BoxGeometry(w, h, d), wall, 0, h / 2, 0, 0, o); const s = new THREE.Shape(); s.moveTo(-w / 2 - .4, 0); s.lineTo(0, h * .62); s.lineTo(w / 2 + .4, 0); add(new THREE.ExtrudeGeometry(s, { depth: d + .7, bevelEnabled: false }), r, 0, h, -d / 2 - .35, 0, o); add(new THREE.BoxGeometry(.95, 1.9, .1), doorT, 0, .95, d / 2 + .02, 0, o); for (const k of [-1, 1]) { add(new THREE.BoxGeometry(.75, .75, .08), dark, k * w * .32, h * .55, d / 2 + .02, 0, o); add(new THREE.BoxGeometry(.58, .58, .1), win, k * w * .32, h * .55, d / 2 + .03, 0, o); } for (const a of [-1, 1]) add(new THREE.BoxGeometry(.18, h, .18), dark, a * w / 2, h / 2, d / 2, 0, o); };
      hut(-7, -25, 4.4, 2.9, 3.6, .5, roof); hut(7, -25, 4.4, 2.9, 3.6, -.5, roof2); hut(0, -33, 8, 4.4, 5, 0, roof); hut(-11, -30, 3.6, 2.6, 3, .9, roof2); hut(11, -31, 3.6, 2.6, 3, -.9, roof);
      add(new THREE.CylinderGeometry(.2, .3, 11, 10), dark, 5.5, 5.5, -32.5); add(new THREE.CylinderGeometry(1.1, .8, 1.1, 12, 1), wall, 5.5, 9.6, -32.5);
    } else { // fortress
      const wall = std('#f3f6fc', { roughness: .7 }), trim = std('#1f4c9c'), roof = std('#23539f'); const box = (w, h, d, m, x, y, z) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z);
      box(9, 4.2, 1.2, wall, -7.2, 2.1, -31); box(9, 4.2, 1.2, wall, 7.2, 2.1, -31); box(23.4, .35, 1.4, trim, 0, 3.9, -31); box(5.4, 1.4, 1.2, wall, 0, 4.7, -31); for (let i = 0; i < 16; i++) box(.75, .6, 1.2, wall, -11.4 + i * 1.52, i > 5 && i < 10 ? 5.7 : 4.5, -31);
      const tower = (x, z, r, h) => { add(new THREE.CylinderGeometry(r, r * 1.12, h, 24), wall, x, h / 2, z); add(new THREE.CylinderGeometry(r * 1.16, r * 1.16, .5, 24), trim, x, h, z); add(new THREE.ConeGeometry(r * 1.25, r * 1.9, 24), roof, x, h + .25 + r * .95, z); add(new THREE.SphereGeometry(.16, 12, 8), gold, x, h + .3 + r * 1.9, z); for (let k = 0; k < Math.floor(h / 2.3); k++) box(.4, .85, .2, std('#143064'), x, 1.9 + k * 2.1, z + r * 1.04); };
      tower(-11.8, -30.5, 1.9, 7); tower(11.8, -30.5, 1.9, 7); tower(-3.4, -31, 1.25, 6.2); tower(3.4, -31, 1.25, 6.2); tower(0, -37, 3.4, 12); box(12, 6, 6, wall, 0, 3, -37); box(12.4, .4, 6.4, trim, 0, 6.1, -37);
      const sh = add(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ map: tex['emblem-marines'], transparent: true }), 0, 4.75, -30.37); sh.scale.setScalar(.85);
    }
    const br = new THREE.LatheGeometry([[0, 0], [.26, 0], [.34, .28], [.34, .55], [.26, .82], [0, .82]].map(a => new THREE.Vector2(...a)), 18), bm = woodMat(2, 1); [[-1.2, -8.8], [-1.25, -7.9], [4.5, -17], [5.2, -17.5], [-4.6, -19]].forEach(([x, z]) => add(br, bm, x, 0, z)); [[1.1, -9.6, .8], [1.2, -10.5, .6], [-5.4, -19.4, .9]].forEach(([x, z, s]) => add(new THREE.BoxGeometry(s, s, s), dark, x, s / 2, z, x));
    this.ship = shipCard(f.art + '-ship', 34); this.ship.position.set(pir ? -30 : 30, -1.3, -34); this.ship.rotation.y = pir ? .72 : -.72; g.add(this.ship);
    this.#sign(f, pir, add, dark); this.pos = new THREE.Vector3();
    this.kd = (e) => { if (!e.metaKey && !e.ctrlKey) this.keys.add(e.code); }; this.ku = (e) => this.keys.delete(e.code); addEventListener('keydown', this.kd); addEventListener('keyup', this.ku);
    let last = null; const el = renderer.domElement; this.pd = (e) => { last = [e.clientX, e.clientY]; }; this.pm = (e) => { if (!last || renderer.xr.isPresenting) return; this.yaw = (this.yaw || 0) + (e.clientX - last[0]) * .004; this.pitch = THREE.MathUtils.clamp((this.pitch || 0) + (e.clientY - last[1]) * .003, -1, 1); last = [e.clientX, e.clientY]; camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); }; this.pu = () => { last = null; }; el.addEventListener('pointerdown', this.pd); addEventListener('pointermove', this.pm); addEventListener('pointerup', this.pu);
  }
  // notice board: shows the saved faction and offers a (two-step) change
  #sign(f, pir, add, dark) {
    const b = new THREE.Group(); b.position.set(1.25, 0, -2.3); b.rotation.y = -.5; this.group.add(b); for (const x of [-.55, .55]) add(new THREE.BoxGeometry(.08, 1.9, .08), dark, x, .95, -.05, 0, b); add(new THREE.BoxGeometry(1.24, .92, .06), dark, 0, 1.42, 0, 0, b);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 720; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; let hov = false, armed = 0;
    const draw = () => {
      g.fillStyle = '#efdfbd'; g.fillRect(0, 0, 1024, 720); g.strokeStyle = pir ? '#8e1428' : '#173f8c'; g.lineWidth = 16; g.strokeRect(22, 22, 980, 676); g.textAlign = 'center'; g.fillStyle = '#4a3323'; g.font = '700 50px "Barlow Semi Condensed"'; g.fillText('Your faction', 512, 112); g.fillStyle = pir ? '#8e1428' : '#173f8c'; g.font = '170px "Germania One"'; g.fillText(f.title, 512, 262);
      g.fillStyle = '#4a3323'; g.font = '600 42px "Barlow Semi Condensed"'; g.fillText(this.renderer.xr.isPresenting ? 'Left stick to walk, right stick to turn' : 'WASD to walk, drag to look around', 512, 350); g.fillText('Your choice is saved for next time', 512, 404);
      g.fillStyle = armed ? '#b3261e' : hov ? '#6d4a30' : '#4a3323'; g.beginPath(); g.roundRect(152, 470, 720, 160, 22); g.fill(); g.fillStyle = '#fff6e0'; g.font = '700 62px "Barlow Semi Condensed"'; g.fillText(armed ? 'Select again to confirm' : 'Change faction', 512, 572); t.needsUpdate = true;
    }; draw(); this.redraw = draw;
    const face = add(new THREE.PlaneGeometry(1.16, .816), new THREE.MeshBasicMaterial({ map: t }), 0, 1.42, .035, 0, b); void face;
    const hit = add(new THREE.PlaneGeometry(.88, .25), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 0, 1.42 + .408 - 550 / 720 * .816, .05, 0, b);
    this.targets = [{ mesh: hit, onHover: (on) => { hov = on; if (!on) armed = 0; draw(); }, onClick: () => { if (!armed) { armed = 1; draw(); return; } this.pointers.enabled = false; this.onLeave(); } }];
  }
  start() { this.pointers.setTargets(this.targets); this.pointers.enabled = true; this.redraw(); }
  update(dt) {
    this.t += dt; const t = this.t; this.ship.rotation.z = Math.sin(t * .6) * .02; this.ship.position.y = -1.3 + Math.sin(t * .8) * .15;
    for (const m of this.cloth) { const p = m.geometry.attributes.position, b = m.userData.base; for (let i = 0; i < p.count; i++) { const k = (m.userData.h - b[i * 3 + 1]) / (2 * m.userData.h); p.setZ(i, Math.sin(t * 2.2 + b[i * 3] * 2 + k * 4 + m.position.x) * .14 * k); } p.needsUpdate = true; m.geometry.computeVertexNormals(); }
    // movement
    let x = 0, y = 0, turn = 0; const xr = this.renderer.xr.isPresenting;
    if (xr) for (const s of this.renderer.xr.getSession()?.inputSources || []) { const a = s.gamepad?.axes; if (!a || a.length < 4) continue; if (s.handedness === 'left') { x = a[2]; y = a[3]; } else if (s.handedness === 'right') turn = a[2]; }
    else { const k = (...c) => c.some(q => this.keys.has(q)) ? 1 : 0; x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'); y = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp'); }
    if (Math.abs(turn) < .4) this.turned = false; else if (!this.turned) { this.turned = true; const h = this.camera.getWorldPosition(new THREE.Vector3()), a = -Math.sign(turn) * Math.PI / 6; this.rig.position.sub(h).applyAxisAngle(THREE.Object3D.DEFAULT_UP, a).add(h); this.rig.rotation.y += a; }
    if (Math.hypot(x, y) > .15) {
      const d = this.camera.getWorldDirection(new THREE.Vector3()); d.y = 0; d.normalize(); const r = new THREE.Vector3(-d.z, 0, d.x), mv = r.multiplyScalar(x).addScaledVector(d, -y).multiplyScalar(2.6 * dt), h = this.camera.getWorldPosition(this.pos);
      const ok = (a, b) => (Math.abs(a) < 1.55 && b < 2.7 && b > -13) || Math.hypot(a, b + 27) < 15.2 && b > (this.id === 'pirates' ? -29.8 : -29.5) && !(this.id === 'pirates' && Math.abs(Math.abs(a) - 7) < 3 && Math.abs(b + 25) < 2.9);
      if (ok(h.x + mv.x, h.z + mv.z)) this.rig.position.add(mv); else if (ok(h.x + mv.x, h.z)) this.rig.position.x += mv.x; else if (ok(h.x, h.z + mv.z)) this.rig.position.z += mv.z;
    }
  }
  dispose() { removeEventListener('keydown', this.kd); removeEventListener('keyup', this.ku); this.renderer.domElement.removeEventListener('pointerdown', this.pd); removeEventListener('pointermove', this.pm); removeEventListener('pointerup', this.pu); this.pointers.setTargets([]); this.group.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); this.skyMap.renderTarget?.dispose(); this.skyMap.dispose(); }
}
