import * as THREE from 'three';
import { glow } from './environment.js';
import { buildSword, toon, HAIR_THICK } from './character.js';
import { ITEMS } from './data.js';
// What the equipped items look like on a body: [{ bone, object, sheath?, sway? }]. Head gear hangs on the head bone, which is hidden for your own eyes in VR, and the cape hangs behind you, so nothing ever blocks the view.
const { sin, cos, PI, min, max } = Math, mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };
const WEAR = {
  bandana(c, T) { const k = 1 + max(0, T - .008) * 7.2, g = new THREE.Group(), m = toon(c, { side: THREE.DoubleSide }), band = mesh(new THREE.CylinderGeometry(.124, .128, .042, 28, 1, true).scale(.92, 1, 1.06), m, 0, .163, .008); band.rotation.x = -.1; g.add(band, mesh(new THREE.SphereGeometry(.02, 10, 8), m, 0, .155, .145)); for (const s of [-1, 1]) { const t = mesh(new THREE.BoxGeometry(.03, .15, .006).translate(0, -.075, 0), m, s * .012, .155, .15); t.rotation.set(-.35, 0, s * .28); g.add(t); } g.scale.set(k, 1, k); return [{ bone: 'head', object: g }]; },
  tidecape(c) {
    const geo = new THREE.PlaneGeometry(1, 1, 16, 14), p = geo.attributes.position, col = [], a = new THREE.Color(c), b = new THREE.Color('#e8f4ff'); for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, t = .5 - p.getY(i), w = .17 + t * .16; p.setXYZ(i, sin(u * 1.15) * w, -t * .92, (1 - cos(u * 1.15)) * -w * .85 + t * .1 + sin(u * 11) * .016 * t); const k = t > .9 || Math.abs(u) > .92 ? b : a; col.push(k.r, k.g, k.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); const g = new THREE.Group(), clasp = toon('#e6b04a'); g.position.set(0, .185, .115); g.add(mesh(geo, toon('#ffffff', { side: THREE.DoubleSide, vertexColors: true }))); const top = new THREE.Group(); for (const s of [-1, 1]) top.add(mesh(new THREE.SphereGeometry(.018, 12, 10), clasp, s * .125, .19, .055)); return [{ bone: 'chest', object: g, sway: 1 }, { bone: 'chest', object: top }];
  },
  pauldron(c) { const g = new THREE.Group(), m = toon(c, { side: THREE.DoubleSide }), dark = toon('#5a3a2c'); [[.078, .012], [.071, -.022], [.064, -.052]].forEach(([r, y]) => g.add(mesh(new THREE.SphereGeometry(r, 20, 8, 0, PI * 2, 0, PI * .5).scale(1, .72, 1), m, 0, y, 0), mesh(new THREE.TorusGeometry(r, .005, 6, 24).rotateX(PI / 2), dark, 0, y, 0))); return [{ bone: 'uarmL', object: g }]; },
};
/** hair: the hairstyle, because a headband goes around it. */
export function gearFor({ sword, accessory, melee }, hair = 0) {
  const parts = accessory ? WEAR[accessory](ITEMS[accessory].color, min(.034, HAIR_THICK[hair])) : [], hot = ITEMS[melee].glow;
  if (sword) { const o = buildSword(ITEMS[sword].model); o.rotation.set(-.55, PI, 0, 'YXZ'); o.position.set(-.165, .035, -.1); parts.push({ bone: 'hips', object: o, sheath: true }); }
  if (hot) for (const n of ['R', 'L']) { const g = new THREE.Group(), a = glow(.15, hot, .7), b = glow(.07, '#ffe08a', .6); a.position.y = b.position.y = -.07; g.add(a, b, mesh(new THREE.TorusGeometry(.031, .006, 8, 20).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: hot }), 0, .012, 0)); parts.push({ bone: 'hand' + n, object: g }); } return parts;
}
