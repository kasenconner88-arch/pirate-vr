import * as THREE from 'three';
// Original anime-style characters. buildCharacter(look) returns a rigged, skinned model; avatar.js moves it.
// Models face -Z and are 1.72 m tall to the crown. Limbs are modelled hanging straight down (-Y) in their own space,
// with the palm facing the body and the thumb forward, which is exactly WebXR grip space.
const { sin, cos, PI, abs, min, max, hypot } = Math;
const ss = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const SIDES = [['R', 1], ['L', -1]];
export const ARM = [.255, .235], LEG = [.41, .4], EYE = 1.565, REST_ARM = .6;

export const OPTIONS = {
  hair: ['Spiky', 'Ponytail', 'Swept', 'Twin tails', 'Bob', 'Wild'],
  hairColor: ['#1d2030', '#5a3423', '#d9793a', '#f1cf72', '#e9ecf4', '#4a76d6', '#d86c9c', '#3f9c86'],
  face: ['Grin', 'Calm', 'Fierce', 'Gentle', 'Wink'],
  eyes: ['#3b82c4', '#5d9a3f', '#a8642c', '#8a58c4', '#c98a1e', '#2f9d9d'],
  skin: ['#f8d2b0', '#eeba8f', '#d3945f', '#a56a40', '#6f4530'],
  outfit: ['Drifter', 'Longcoat', 'Sailor', 'Brawler'],
  // main cloth, second cloth, trousers, trim, leather
  colors: [['#1f8f8a', '#f08a2c', '#f0e2c0', '#f7d774', '#6a4128'], ['#2b3358', '#e9e4d8', '#3a3a48', '#d9ae52', '#4b2f22'], ['#f6f3ea', '#2d6fc0', '#24406e', '#f2c14e', '#7a4a2c'], ['#6d4bb0', '#f3d05a', '#33343f', '#7be0c8', '#2b2430'], ['#3f7d44', '#f1ead2', '#5b4632', '#e8a83c', '#4a3020'], ['#e58fb0', '#fff3ea', '#5a6fa8', '#ffd76a', '#80502f']],
  extra: ['None', 'Bandana', 'Goggles', 'Eyepatch', 'Scarf', 'Earrings'],
  body: ['Tall', 'Slim'],
};
export const PRESETS = [
  { name: 'Kaito the Drifter', hair: 0, hairColor: 0, face: 0, eyes: 2, skin: 1, outfit: 0, colors: 0, extra: 0, body: 0 },
  { name: 'Mira the Navigator', hair: 1, hairColor: 2, face: 3, eyes: 1, skin: 0, outfit: 2, colors: 2, extra: 5, body: 1 },
  { name: 'Soren the Blade', hair: 2, hairColor: 4, face: 2, eyes: 3, skin: 0, outfit: 1, colors: 1, extra: 4, body: 0 },
  { name: 'Juno the Brawler', hair: 3, hairColor: 6, face: 4, eyes: 5, skin: 3, outfit: 3, colors: 3, extra: 2, body: 1 },
];
const KEY = 'pirate-vr.look.v1';
/** Drops anything damaged or out of range, so a bad save can never break the model. */
export function cleanLook(o) { const r = {}; for (const [k, v] of Object.entries(OPTIONS)) { const n = o?.[k]; r[k] = Number.isInteger(n) && n >= 0 && n < v.length ? n : PRESETS[0][k]; } return r; }
export function loadLook() { try { return cleanLook(JSON.parse(localStorage.getItem(KEY))); } catch { return cleanLook(PRESETS[0]); } }
export function saveLook(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) { console.warn('Look could not be saved on this device', e); } }

// name, parent, rest position in model space, rest rotation around Z
function skeleton(B) {
  const J = [['hips', null, 0, .92, 0], ['spine', 'hips', 0, 1.04, 0], ['chest', 'spine', 0, 1.18, 0], ['neck', 'chest', 0, 1.395, .004], ['head', 'neck', 0, 1.455, 0], ['hair', 'head', 0, 1.6, .02], ['tail', 'head', 0, 1.62, .1], ['cloth', 'hips', 0, .98, 0]];
  for (const [n, s] of SIDES) {
    const sx = .158 * B.sh, a = s * REST_ARM, at = (y, x = 0, z = 0) => [s * sx + x * cos(a) - y * sin(a), 1.335 + x * sin(a) + y * cos(a), z];
    J.push(['clav' + n, 'chest', s * .03, 1.33, 0], ['uarm' + n, 'clav' + n, ...at(0), a], ['fore' + n, 'uarm' + n, ...at(-ARM[0]), a], ['hand' + n, 'fore' + n, ...at(-ARM[0] - ARM[1]), a]);
    FINGERS.forEach((f, i) => { J.push([`f${i}a${n}`, 'hand' + n, ...at(-ARM[0] - ARM[1] + f.y, -s * f.x, f.z), a], [`f${i}b${n}`, `f${i}a${n}`, ...at(-ARM[0] - ARM[1] + f.y - f.l * .5 * (i ? 1 : .8), -s * f.x, f.z - (i ? 0 : f.l * .3)), a]); });
    J.push(['thigh' + n, 'hips', s * .086 * B.hip, .9, 0], ['shin' + n, 'thigh' + n, s * .086 * B.hip, .49, 0], ['foot' + n, 'shin' + n, s * .086 * B.hip, .09, 0], ['toe' + n, 'foot' + n, s * .086 * B.hip, .03, -.1]);
  }
  return J;
}
const FINGERS = [{ x: .012, y: -.028, z: -.03, l: .058, r: .0105 }, { y: -.083, z: -.027, l: .066, r: .009 }, { y: -.088, z: -.009, l: .074, r: .0092 }, { y: -.086, z: .009, l: .069, r: .0088 }, { y: -.079, z: .026, l: .054, r: .0078 }].map(f => ({ x: 0, ...f }));
const BODIES = [{ sh: 1, waist: 1, hip: 1, bust: 0 }, { sh: .87, waist: .9, hip: 1.05, bust: 1 }];
// y, half width, front depth, back depth, centre z
const TORSO = [[.82, .12, .08, .1, .004], [.9, .13, .085, .104, .004], [.98, .121, .078, .083, 0], [1.06, .106, .07, .068, -.003], [1.14, .116, .078, .074, -.002], [1.22, .137, .09, .088, 0], [1.29, .148, .086, .092, .004], [1.335, .142, .07, .084, .006], [1.365, .108, .056, .068, .006], [1.392, .056, .047, .052, .006], [1.42, .045, .042, .046, .006], [1.475, .044, .04, .044, .004]];
const HEAD = [[-.012, .012, .066, .0, 0], [0, .034, .089, .03, 0], [.014, .053, .098, .055, 0], [.036, .071, .102, .074, 0], [.066, .086, .103, .088, 0], [.1, .096, .102, .102, 0], [.14, .102, .103, .112, 0], [.18, .103, .103, .115, 0], [.22, .096, .095, .108, 0], [.25, .079, .078, .09, 0], [.272, .052, .05, .058, 0], [.284, .016, .015, .018, 0]];
const CHIN = 1.436, HC = new THREE.Vector3(0, CHIN + .158, .004), HR = [.107, .13, .113];
const curve = (K) => (y) => { // smooth interpolation between hand-placed cross sections
  let i = 0; while (i < K.length - 2 && y > K[i + 1][0]) i++; const a = K[max(0, i - 1)], b = K[i], c = K[i + 1], d = K[min(K.length - 1, i + 2)], h = c[0] - b[0], t = min(1, max(0, (y - b[0]) / h)), t2 = t * t, t3 = t2 * t;
  return b.slice(1).map((v, k) => { k++; const m0 = (c[k] - a[k]) / (c[0] - a[0]) * h, m1 = (d[k] - b[k]) / (d[0] - b[0]) * h; return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1; });
};
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
const uvX = (a) => .5 + (abs(a) < 1.3 ? a * .4 / 1.3 : Math.sign(a) * (.4 + (abs(a) - 1.3) * .1 / (PI - 1.3))); // most of the sheet goes to the front of the face

class Builder {
  constructor(bones) { this.id = Object.fromEntries(bones.map((b, i) => [b[0], i])); this.p = []; this.n = []; this.c = []; this.uv = []; this.si = []; this.sw = []; this.ix = []; }
  vert(p, col, w, uv = [0, 0], n) { const i = this.p.length / 3; this.p.push(p.x, p.y, p.z); this.c.push(col.r, col.g, col.b); this.uv.push(...uv); this.n.push(...(n || [0, 0, 0])); const q = w.filter(x => x[1] > .002).sort((a, b) => b[1] - a[1]).slice(0, 4), t = q.reduce((s, x) => s + x[1], 0); for (let k = 0; k < 4; k++) { this.si.push(q[k] ? this.id[q[k][0]] : 0); this.sw.push(q[k] ? q[k][1] / t : 0); } return i; }
  /** Skins a surface over a stack of cross sections. rows: {c:[x,y,z], rx, rf, rb, gap, col}; angle 0 is the front. */
  tube({ rows, seg = 16, w, M, u = [1, 0, 0], v = [0, 0, 1], capA, capB, mod, paint, uv, bias = 1, closedUv, trimW }) {
    rows = rows.flatMap((r, i) => (r.i = i, i && rows[i - 1].col !== r.col ? [{ ...rows[i - 1], col: r.col, i }, r] : [r])); // repeat a ring where the colour changes, for a crisp edge
    const P = new THREE.Vector3(), col = new THREE.Color(), base = this.p.length / 3, open = rows.some(r => r.gap) || closedUv, cols = open ? seg + 1 : seg, grid = [];
    const vert = (r, i, a, k = 1) => { const m = k * (mod ? mod(a, i, r) : 1), x = sin(a) * r.rx * m, z = -cos(a) * (cos(a) > 0 ? r.rf : r.rb ?? r.rf) * m; P.set(r.c[0] + u[0] * x + v[0] * z, r.c[1] + u[1] * x + v[1] * z, r.c[2] + u[2] * x + v[2] * z); const wt = w(P), t = uv ? uv(a, r, P) : undefined; col.set(r.col); if (paint) { const q = paint(a, i, r); typeof q === 'number' ? col.multiplyScalar(q) : q && col.set(q); } if (M) P.applyMatrix4(M); return this.vert(P, col, wt, t); };
    rows.forEach((r, i) => { const g = r.gap || 0; grid.push(Array.from({ length: cols }, (_, j) => { if (trimW && (j < 2 || j > seg - 2)) return vert(r, r.i, j === 0 ? g : j === 1 ? g + trimW : j === seg ? 2 * PI - g : 2 * PI - g - trimW); let t = (trimW ? (j - 2) / (seg - 4) : j / seg) * 2 - 1; t = Math.sign(t) * abs(t) ** bias; return vert(r, r.i, open && !closedUv ? PI + t * (PI - g - (trimW ? trimW + .002 : 0)) : t * PI); })); });
    const a = new THREE.Vector3(...rows[0].c), b = new THREE.Vector3(...rows.at(-1).c), flip = new THREE.Vector3(...u).cross(new THREE.Vector3(...v)).dot(b.sub(a)) < 0, tri = (x, y, z) => flip ? this.ix.push(x, z, y) : this.ix.push(x, y, z);
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < seg; j++) { const k = open ? j + 1 : (j + 1) % seg, A = grid[i][j], B = grid[i][k], C = grid[i + 1][j], D = grid[i + 1][k]; tri(A, B, C); tri(B, D, C); }
    for (const [on, i, s] of [[capA, 0, 1], [capB, rows.length - 1, 0]]) if (on) { const m = vert(rows[i], rows[i].i, 0, 0); for (let j = 0; j < seg; j++) { const k = open ? j + 1 : (j + 1) % seg; s ? tri(m, grid[i][k], grid[i][j]) : tri(m, grid[i][j], grid[i][k]); } }
    if (closedUv) (this.seams ||= []).push(...grid.map(g => [g[0], g[seg]])); return base;
  }
  /** A tapered lock (hair, ribbons, sash ends) along points; it is widest across `side`. */
  strand(pts, wid, th, col, w, { seg = 6, n = 9, out = HC, taper = 1, tip = 0, base = .62 } = {}) {
    const cv = new THREE.CatmullRomCurve3(pts), P = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), S = new THREE.Vector3(), q = new THREE.Vector3(), c = new THREE.Color(), g = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n; cv.getPoint(t, P); cv.getTangent(t, T); N.copy(P).sub(out); if (out === HC && P.y < HC.y) N.y *= .2; N.addScaledVector(T, -N.dot(T)).normalize(); S.crossVectors(T, N).normalize();
      const k = max(tip, taper ? min(1, base + t * 1.5) * (1 - t ** 2.4) : 1); g.push(Array.from({ length: seg }, (_, j) => { const a = j / seg * 2 * PI, x = cos(a), y = sin(a); q.copy(P).addScaledVector(S, x * wid * k).addScaledVector(N, y * th * k * (y > 0 ? 1.25 : .7)); c.set(col).multiplyScalar(.8 + .24 * max(0, y) + .14 * sin(t * PI)); return this.vert(q, c, w(t, q)); }));
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg; this.ix.push(g[i][j], g[i + 1][j], g[i][k], g[i][k], g[i + 1][j], g[i + 1][k]); }
    const e = this.vert(cv.getPoint(1), c.set(col), w(1, P)), s = this.vert(cv.getPoint(0), c.set(col), w(0, P)); for (let j = 0; j < seg; j++) { this.ix.push(g[n][j], e, g[n][(j + 1) % seg]); this.ix.push(g[0][(j + 1) % seg], s, g[0][j]); }
  }
  /** Any three.js geometry fixed to one bone: buttons, buckles, blades. */
  solid(geo, col, bone, M) { const g = geo, p = g.attributes.position, n = this.p.length / 3, v = new THREE.Vector3(), c = new THREE.Color(col); for (let i = 0; i < p.count; i++) this.vert(v.fromBufferAttribute(p, i).applyMatrix4(M), c, [[bone, 1]]); const id = g.index; for (let i = 0; i < (id ? id.count : p.count); i++) this.ix.push(n + (id ? id.getX(i) : i)); g.dispose(); }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('uv', f(this.uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', f(this.sw, 4)); g.setIndex(this.ix); g.computeVertexNormals();
    const n = g.attributes.normal; for (const [a, b] of this.seams || []) { const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
    return g;
  }
}

// ---- painted face and torso ----
function paintSkin(look, W, closed) {
  const c = document.createElement('canvas'); c.width = W * 2; c.height = W; const g = c.getContext('2d'), k = W / 1024, skin = new THREE.Color(OPTIONS.skin[look.skin]), css = (m, a = 1) => { const q = skin.clone().convertLinearToSRGB(); return `rgba(${[q.r * m[0], q.g * m[1], q.b * m[2]].map(x => Math.round(min(1, x) * 255))},${a})`; };
  g.fillStyle = OPTIONS.skin[look.skin]; g.fillRect(0, 0, W * 2, W); g.scale(k, k); g.lineCap = g.lineJoin = 'round';
  const line = css([.62, .45, .42]), soft = css([.86, .7, .66]), ink = '#231722', hair = OPTIONS.hairColor[look.hairColor], girl = look.body === 1;
  const E = { Grin: { lid: .1, brow: .12, y: 6 }, Calm: { lid: .3, brow: 0, y: 0 }, Fierce: { lid: .34, brow: .42, y: -12 }, Gentle: { lid: .04, brow: -.16, y: 12 }, Wink: { lid: .06, brow: .02, y: 10 } }[OPTIONS.face[look.face]], ey = 574, name = OPTIONS.face[look.face];
  for (const s of [-1, 1]) {
    g.save(); g.translate(512 + s * 130, ey); g.scale(s * 1.4, 1.4); // x now runs from the nose outwards
    const b = g.createRadialGradient(24, 104, 4, 24, 104, 62); b.addColorStop(0, css([1.05, .62, .58], girl ? .5 : .28)); b.addColorStop(1, css([1.05, .62, .58], 0)); g.fillStyle = b; g.fillRect(-60, 40, 170, 130);
    const shut = closed || (name === 'Wink' && s > 0), top = -58 + E.lid * 60, h = girl ? 62 : 54;
    if (shut) { g.strokeStyle = ink; g.lineWidth = 11; g.beginPath(); g.moveTo(-54, 14); g.quadraticCurveTo(4, name === 'Wink' && !closed ? -24 : 44, 66, 6); g.stroke(); if (girl) { g.lineWidth = 6; for (const [x, y] of [[50, 16], [64, 8]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16, y + 9); g.stroke(); } } }
    else {
      const eye = () => { g.beginPath(); g.moveTo(-56, 12); g.bezierCurveTo(-44, top - 4, 30, top - 12, 64, top + 40); g.bezierCurveTo(62, 26, 46, h - 6, 12, h); g.bezierCurveTo(-22, h, -46, 38, -56, 12); g.closePath(); };
      eye(); g.fillStyle = '#fffdf9'; g.fill(); g.save(); g.clip();
      const iris = new THREE.Color(OPTIONS.eyes[look.eyes]), I = (m) => '#' + iris.clone().multiplyScalar(m).getHexString(), q = g.createLinearGradient(0, -54, 0, 58); q.addColorStop(0, I(.12)); q.addColorStop(.45, I(.7)); q.addColorStop(1, I(2.4)); g.fillStyle = I(.1); g.beginPath(); g.ellipse(-2, 4, 41, 55, 0, 0, 7); g.fill(); g.fillStyle = q; g.beginPath(); g.ellipse(-2, 4, 36, 50, 0, 0, 7); g.fill();
      g.fillStyle = '#120c18'; g.beginPath(); g.ellipse(-2, 2, 16, 24, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(-2, 34, 25, 15, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(60,40,80,.28)'; g.beginPath(); g.moveTo(-70, top - 30); g.lineTo(80, top - 30); g.lineTo(80, top + 48); g.quadraticCurveTo(10, top + 6, -70, top + 52); g.fill();
      g.restore(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-2 - s * 14, -16, 13, 16, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(-2 + s * 14, 26, 6, 7, 0, 0, 7); g.fill(); // light comes from the same side in both eyes
      g.fillStyle = ink; g.beginPath(); g.moveTo(-62, 16); g.bezierCurveTo(-46, top - 14, 30, top - 24, 70, top + 26); g.lineTo(girl ? 90 : 76, top + (girl ? 22 : 38)); g.quadraticCurveTo(74, top + 48, 62, top + 48); g.bezierCurveTo(32, top + 2, -36, top + 10, -62, 16); g.fill(); if (girl) { g.beginPath(); g.moveTo(58, top + 12); g.lineTo(84, top - 4); g.lineTo(72, top + 26); g.fill(); }
      g.strokeStyle = 'rgba(50,28,36,.75)'; g.lineWidth = 4; g.beginPath(); g.moveTo(-18, h + 1); g.quadraticCurveTo(22, h + 4, 48, 34); g.stroke(); g.strokeStyle = line; g.lineWidth = 3; g.beginPath(); g.moveTo(-34, top - 14); g.quadraticCurveTo(14, top - 32, 58, top + 0); g.stroke();
    }
    g.save(); g.translate(4, -84 - E.y * .8); g.rotate(-E.brow); g.fillStyle = '#' + new THREE.Color(hair).multiplyScalar(.45).getHexString(); g.beginPath(); const t = girl ? 6 : 11; g.moveTo(-58, 4); g.quadraticCurveTo(0, -20 - t, 72, 8); g.quadraticCurveTo(4, -14 + t, -58, 4 + t * 1.3); g.fill(); g.restore(); g.restore();
  }
  g.fillStyle = soft; g.beginPath(); g.moveTo(512, 672); g.lineTo(532, 694); g.lineTo(510, 700); g.fill(); g.strokeStyle = line; g.lineWidth = 4; g.beginPath(); g.moveTo(504, 699); g.quadraticCurveTo(514, 704, 524, 698); g.stroke();
  const m = 800; g.strokeStyle = '#6a2f35'; g.lineWidth = 6;
  if (name === 'Grin' || name === 'Wink') { const w = name === 'Grin' ? 82 : 58; g.beginPath(); g.moveTo(512 - w, m - 14); g.quadraticCurveTo(512, m + 8, 512 + w, m - 14); g.quadraticCurveTo(512 + w * .62, m + 50, 512, m + 52); g.quadraticCurveTo(512 - w * .62, m + 50, 512 - w, m - 14); g.closePath(); g.fillStyle = '#7d2632'; g.fill(); g.save(); g.clip(); g.fillStyle = '#fff'; g.fillRect(400, m - 20, 224, name === 'Grin' ? 44 : 28); g.fillStyle = '#e4707a'; g.beginPath(); g.ellipse(512, m + 56, 40, 20, 0, 0, 7); g.fill(); g.restore(); g.stroke(); if (name === 'Grin') { g.lineWidth = 2.5; g.strokeStyle = 'rgba(80,40,50,.35)'; for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(512 + i * 26, m - 4); g.lineTo(512 + i * 25, m + 22); g.stroke(); } } }
  else { const d = { Calm: 5, Fierce: -9, Gentle: 20 }[name], w = name === 'Gentle' ? 42 : 36; g.beginPath(); g.moveTo(512 - w, m); g.quadraticCurveTo(512, m + d, 512 + w, m - (name === 'Fierce' ? 5 : 0)); g.stroke(); g.strokeStyle = soft; g.lineWidth = 5; g.beginPath(); g.moveTo(494, m + 28); g.lineTo(530, m + 28); g.stroke(); }
  // torso: y 0.82 to 1.48 m
  g.translate(1024, 0); const Y = (y) => 1024 * (1 - (y - .82) / .66), S = (pts, lw, st) => { g.strokeStyle = st; g.lineWidth = lw; for (const s of [-1, 1]) { g.beginPath(); pts.forEach(([x, y], i) => i % 2 || i === 0 ? i ? 0 : g.moveTo(512 + s * x, Y(y)) : g.quadraticCurveTo(512 + s * pts[i - 1][0], Y(pts[i - 1][1]), 512 + s * x, Y(y))); g.stroke(); } };
  S([[14, 1.372], [110, 1.352], [250, 1.372]], 8, soft); S([[16, 1.368], [110, 1.347], [236, 1.366]], 3, line);
  if (!girl) { for (const [lw, st] of [[14, soft], [4, line]]) { S([[6, 1.225], [150, 1.185], [285, 1.262]], lw, st); S([[96, 1.19], [128, 1.1], [92, .98]], lw * .7, st); for (const y of [1.152, 1.1, 1.05]) S([[8, y], [50, y - .01], [92, y + .006]], lw * .7, st); } g.fillStyle = soft; g.fillRect(507, Y(1.3), 10, Y(1.02) - Y(1.3)); g.fillStyle = line; g.fillRect(510, Y(1.215), 4, Y(1.03) - Y(1.215)); g.beginPath(); g.ellipse(512, Y(1.012), 6, 10, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---- hair ----
const onHead = (az, el, k = 1) => new THREE.Vector3(HC.x + sin(az) * cos(el) * HR[0] * k, HC.y + sin(el) * HR[1] * k, HC.z - cos(az) * cos(el) * HR[2] * k);
function hairStyle(b, style, col, rnd) {
  const line = (a) => mix(mix(.62, -.05, ss(.45, 1.15, a)), -.62, ss(1.25, 2.1, a)); // hairline height around the head
  const root = [['head', 1]], n = 30, m = 9, c = new THREE.Color(), grid = [];
  for (let i = 0; i <= m; i++) grid.push(Array.from({ length: n }, (_, j) => { const az = (j / n * 2 - 1) * PI, el = mix(line(abs(az)), PI / 2, (i / m) ** .8), k = i ? 1.045 : 1.0; c.set(col).multiplyScalar(.62 + .25 * i / m); return b.vert(onHead(az, el, k), c, root); }));
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; b.ix.push(grid[i][j], grid[i + 1][j], grid[i][k], grid[i][k], grid[i + 1][j], grid[i + 1][k]); }
  const sw = (bone, p = 2, amt = .85) => (t) => [['head', 1 - amt * t ** p], [bone, amt * t ** p]], V = (x, y, z) => new THREE.Vector3(x, y, z), tint = () => c.set(col).multiplyScalar(.9 + rnd() * .22).clone();
  const lay = (a0, e0, a1, e1, drop, w, o = {}) => { const p = [0, .33, .66, 1].map((t, i) => onHead(mix(a0, a1, t), mix(e0, e1, t), [1.02, o.lift || 1.13, o.lift || 1.12, 1.07][i])); if (drop) { const l = p.at(-1), d = V(l.x - HC.x, 0, l.z - HC.z).normalize(); p.push(V(l.x + d.x * drop * (o.flare ?? .12), l.y - drop * .55, l.z + d.z * drop * (o.flare ?? .12)), V(l.x + d.x * drop * (o.curl ?? .05), l.y - drop, l.z + d.z * drop * (o.curl ?? .05))); } b.strand(p, w, o.th || .013, tint(), sw(o.bone || 'hair', 2, o.amt ?? .7), { n: o.n || 9 }); };
  const spike = (az, el, len, w, up = .25, side = 0) => { const p = onHead(az, el, .98), d = p.clone().sub(HC).normalize(), s = V(cos(az), 0, sin(az)); b.strand([p, p.clone().addScaledVector(d, len * .4).addScaledVector(s, side * len * .1), p.clone().addScaledVector(d, len * .78).add(V(0, up * len * .3, len * .1)).addScaledVector(s, side * len * .35), p.clone().addScaledVector(d, len).add(V(0, up * len * .55, len * .3)).addScaledVector(s, side * len * .7)], w, w * .55, tint(), sw('hair', 2, .55), { n: 7, base: 1 }); };
  const bangs = (list) => list.forEach(([a0, a1, e1, w]) => lay(a0, 1.0, a1, e1, 0, w, { lift: 1.16, amt: .35, n: 8 })), j = (x) => (rnd() - .5) * x;
  const tail = (org, dir, len, k, spread, bone = 'tail') => { for (let i = 0; i < k; i++) { const a = i / k * 2 * PI, r = i ? spread : 0, o = org.clone().add(V(cos(a) * r * .35, sin(a) * r * .35, 0)), L = len * (.8 + rnd() * .3); b.strand([o, o.clone().addScaledVector(dir, .06).add(V(cos(a) * r, sin(a) * r * .6 + .012, 0)), o.clone().addScaledVector(dir, .1).add(V(cos(a) * r * 1.6, -L * .45, sin(a) * r)), o.clone().addScaledVector(dir, .07 + rnd() * .04).add(V(cos(a) * r * .8, -L, sin(a) * r * .6))], .027, .017, tint(), (t) => [['head', 1 - min(1, t * 1.6)], [bone, min(1, t * 1.6)]], { n: 11, out: org }); } };
  if (style === 0 || style === 5) { // spikes; "wild" adds a long mane
    for (const [el, k, len] of [[1.5, 6, .08], [1.25, 8, .1], [1.0, 11, .105], [.7, 13, .105], [.35, 13, .1], [.0, 9, .085]]) for (let i = 0; i < k; i++) { const az = (i + .5) / k * 2 * PI - PI + j(.2); if (cos(az) > (el > .9 ? 1.1 : el > .6 ? .55 : .1)) continue; spike(az, el + j(.12), len * (.85 + rnd() * .4), .036, el > .9 ? .35 : -.35, j(1.6)); }
    bangs([[-.75, -.98, .02, .024], [-.5, -.62, .2, .026], [-.22, -.3, .1, .026], [0, .06, .24, .025], [.26, .36, .12, .026], [.52, .66, .22, .025], [.78, 1, .0, .024]]); for (const s of [-1, 1]) lay(s * 1.1, .7, s * 1.28, -.05, .05, .02);
    for (let i = 0; i < (style ? 15 : 9); i++) { const t = i / (style ? 14 : 8) * 2 - 1, a = PI + t * (style ? 1.75 : 1.2); lay(a, .5, a + j(.15), -.25, style ? .3 + rnd() * .14 : .06 + rnd() * .04, .034, { flare: style ? .3 : .35, curl: style ? .22 : .55, bone: style ? 'tail' : 'hair' }); }
  } else if (style === 1) {
    for (let i = 0; i < 22; i++) { const a = (i + .5) / 22 * 2 * PI - PI, e = line(abs(a)) + .04; lay(a, e, PI * Math.sign(a) * (cos(a) > -.2 ? .8 : .97), mix(.75, .55, abs(a) / PI), 0, .03, { lift: 1.09, amt: 0 }); }
    b.solid(new THREE.TorusGeometry(.03, .012, 8, 18), '#f2c14e', 'head', new THREE.Matrix4().makeRotationX(-.5).setPosition(0, HC.y + .085, HC.z + .118)); tail(V(0, HC.y + .087, HC.z + .12), V(0, .15, 1), .5, 9, .035);
    bangs([[-.5, -.85, .02, .024], [-.3, -.5, .16, .026], [-.08, -.18, .22, .024], [.2, .42, .12, .028], [.42, .82, .0, .026]]); for (const s of [-1, 1]) lay(s * .8, .75, s * 1.12, .0, .2, .017, { flare: .05, curl: -.02 });
  } else if (style === 2) {
    for (let i = 0; i < 13; i++) { const t = i / 12; lay(-.6 + t * .5, .75 + t * .5, .9 + t * 1.6, .45 + j(.1), .03, .034, { lift: 1.22 - t * .05, flare: .8, curl: 1.2 }); } bangs([[-.45, .28, .02, .03], [-.35, .55, -.04, .03], [-.2, .85, -.1, .03], [-.5, .02, .18, .026], [-.55, -.5, .3, .024], [-.7, -.85, .15, .022]]);
    for (let i = 0; i < 18; i++) { const a = .95 + i / 17 * (2 * PI - 1.9); lay(a, .8, a + .06, line(PI - abs(a - PI)) - .02, .015, .028, { lift: 1.08, amt: .1 }); }
  } else if (style === 3) {
    for (let i = 0; i < 20; i++) { const a = (i + .5) / 20 * 2 * PI - PI, s = Math.sign(a) || 1; lay(s * (abs(a) < 1.5 ? .06 : PI - .06), abs(a) < 1.5 ? .75 + .65 * abs(a) / 1.5 : 1.5 - .95 * (abs(a) - 1.5) / 1.6, s * 1.75, .5 + j(.2), 0, .032, { lift: 1.1, amt: 0 }); lay(a, 1.2, a, line(abs(a)) + .02, 0, .028, { lift: 1.06, amt: 0 }); }
    for (const s of [-1, 1]) { const o = V(s * .108, HC.y + .062, HC.z + .035); b.solid(new THREE.SphereGeometry(.026, 12, 8), '#7be0c8', 'head', new THREE.Matrix4().setPosition(o)); tail(o, V(s * .9, .2, .3), .36, 7, .032); }
    bangs([[-.12, -.72, .04, .026], [-.08, -.45, .2, .026], [-.04, -.18, .26, .024], [.04, .2, .25, .024], [.08, .46, .19, .026], [.12, .74, .03, .026]]); for (const s of [-1, 1]) lay(s * .8, .8, s * 1.1, 0, .1, .018, { flare: .1 });
  } else {
    for (let r = 0; r < 2; r++) for (let i = 0; i < 17; i++) { const a = PI + (i / 16 * 2 - 1) * (2.05 - r * .15); lay(a, 1.15 - r * .35, a + j(.06), -.05, .1 + rnd() * .03 - r * .02, .036, { flare: .3, curl: -.28, lift: 1.13 + r * .04, amt: .5, th: .016 }); }
    bangs([[-.7, -.92, .0, .027], [-.45, -.6, .16, .03], [-.2, -.3, .2, .03], [.05, .02, .19, .03], [.3, .34, .2, .03], [.52, .64, .15, .03], [.74, .95, .0, .027]]);
  }
}

// ---- body and clothes ----
function build(look, sheet) {
  const B = BODIES[look.body], bones = skeleton(B), b = new Builder(bones), sk = new Builder(bones), girl = look.body === 1, outfit = look.outfit, skin = OPTIONS.skin[look.skin], [MAIN, SECOND, PANTS, TRIM, LEATHER] = OPTIONS.colors[look.colors];
  let seed = 11 + look.hair * 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, dark = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const tc = curve(TORSO.map(([y, rx, f, r, z]) => { const wst = ss(1.2, 1.07, y) * ss(.95, 1.05, y), hip = ss(1.0, .92, y); return [y, rx * mix(mix(1, B.waist, wst), B.hip, hip) * mix(1, B.sh, ss(1.1, 1.26, y) * ss(1.4, 1.37, y)), f + B.bust * .026 * Math.exp(-(((y - 1.225) / .045) ** 2)), r, z]; }));
  const torsoW = (p) => { const N = [[.94, 'hips'], [1.09, 'spine'], [1.24, 'chest'], [1.365, 'chest'], [1.42, 'neck'], [1.48, 'head']]; let i = 0; while (i < N.length - 2 && p.y > N[i + 1][0]) i++; const t = ss(N[i][0], N[i + 1][0], p.y), k = ss(.08, .16, abs(p.x)) * ss(1.2, 1.29, p.y) * .55, s = p.x > 0 ? 'R' : 'L', out = {}; out[N[i][1]] = (1 - t) * (1 - k); out[N[i + 1][1]] = (out[N[i + 1][1]] || 0) + t * (1 - k); out['clav' + s] = k; return Object.entries(out); };
  const tr = (y, off = 0, o = {}) => { const [rx, f, r, z] = tc(y); return { c: [0, y, z], rx: rx + off, rf: f + off, rb: r + off, ...o }; };
  const fold = (amt, k = 5, tw = 26) => (a, i, r) => 1 + amt * (sin(a * k + r.c[1] * tw) * .6 + sin(a * (k + 4) - r.c[1] * tw * 1.7) * .4), shade = (a, i, r) => .93 + .07 * sin(a * 5 + r.c[1] * 26) + (cos(a) > 0 ? .02 : 0);
  const arm = (s) => new THREE.Matrix4().makeRotationZ(s * REST_ARM).setPosition(s * .158 * B.sh, 1.335, 0), leg = (s) => new THREE.Matrix4().setPosition(s * .086 * B.hip, .9, 0);
  const armW = (n) => (p) => { const y = p.y, u = ss(.05, -.045, y), e = ss(-.215, -.295, y), h = ss(-.475, -.505, y); return [['clav' + n, 1 - u], ['uarm' + n, u * (1 - e)], ['fore' + n, e * (1 - h)], ['hand' + n, h]]; };
  const legW = (n) => (p) => { const y = p.y, u = ss(.05, -.09, y), e = ss(-.36, -.46, y), h = ss(-.76, -.82, y); return [['hips', 1 - u], ['thigh' + n, u * (1 - e)], ['shin' + n, e * (1 - h)], ['foot' + n, h]]; };
  const armR = curve([[-.5, .0165, .0225, .0225, 0], [-.44, .021, .026, .026, 0], [-.36, .031, .034, .034, 0], [-.3, .034, .036, .036, 0], [-.255, .031, .034, .036, 0], [-.18, .036, .039, .037, 0], [-.1, .041, .045, .042, 0], [-.03, .046, .05, .049, 0], [.02, .043, .046, .046, 0], [.05, .02, .022, .022, 0]].map(r => r.map((v, i) => i && girl ? v * .88 : v)));
  const legR = curve([[-.82, .029, .034, .036, 0], [-.74, .031, .032, .036, .004], [-.62, .043, .037, .052, .006], [-.5, .046, .04, .052, .004], [-.41, .045, .047, .042, 0], [-.3, .054, .058, .05, 0], [-.15, .068, .072, .068, 0], [-.02, .076, .08, .085, 0], [.05, .06, .06, .07, 0]]);
  // skin: the face and torso use the painted sheet, everything else plain colour
  const hw = curve(HEAD), face = [], headRows = [...steps(-.012, .05, 9), ...steps(.056, .15, 18), ...steps(.158, .284, 13)].map(h => { const [rx, f, r] = hw(h); return { c: [0, CHIN + h, 0], rx: max(.001, rx), rf: max(.001, f), rb: max(.001, r), col: '#fff', h }; });
  sk.tube({ rows: headRows, seg: 56, w: () => [['head', 1]], closedUv: true, bias: 1.35, capB: true, capA: true, uv: (a, r) => [uvX(a) * .5, (r.h + .02) / .31], mod: (a, i, r) => { const h = r.h, x = abs(a); let d = 0; d += .15 * Math.exp(-((a / .085) ** 2)) * ss(.128, .082, h) * ss(.068, .08, h); d -= .035 * Math.exp(-(((x - .4) / .26) ** 2)) * Math.exp(-(((h - .118) / .024) ** 2)); d += .02 * Math.exp(-((a / .3) ** 2)) * Math.exp(-(((h - .012) / .014) ** 2)); return 1 + d; } });
  const headEnd = sk.p.length / 3, bare = outfit === 0 && !girl; const ty = [...steps(bare ? .95 : 1.2, 1.33, 14), 1.35, 1.365, 1.38, 1.395, 1.41, 1.43, 1.455, 1.475];
  sk.tube({ rows: ty.map(y => tr(y, 0, { col: '#fff' })), seg: 40, w: torsoW, closedUv: true, bias: 1.2, uv: (a, r) => [.5 + uvX(a) * .5, (r.c[1] - .82) / .66], mod: (a, i, r) => bare ? 1 + .035 * Math.exp(-(((abs(a) - .6) / .4) ** 2)) * ss(1.2, 1.235, r.c[1]) * ss(1.34, 1.27, r.c[1]) : 1 });
  const glove = outfit === 3 ? LEATHER : outfit === 1 ? dark(LEATHER, .8) : null;
  for (const [n, s] of SIDES) {
    const M = arm(s), W = armW(n), hand = glove || skin;
    b.tube({ M, w: W, seg: 14, capA: true, rows: steps(.05, -.49, 22).map(y => { const [rx, f, r, z] = armR(y); return { c: [0, y, z], rx, rf: f, rb: r, col: skin }; }) });
    const H = -ARM[0] - ARM[1], hb = [['hand' + n, 1]]; // hand: palm, then jointed fingers
    b.tube({ M, w: () => hb, seg: 14, capA: true, capB: true, rows: [[.012, .0165, .0225], [-.01, .0165, .024], [-.035, .0165, .033], [-.06, .016, .038], [-.082, .0135, .0375], [-.093, .009, .033]].map(([y, rx, rz]) => ({ c: [0, H + y, 0], rx, rf: rz, col: hand })) });
    FINGERS.forEach((f, i) => { const dy = i ? -1 : -.8, dz = i ? 0 : -.6, L = f.l; b.tube({ M, seg: 8, capA: true, capB: true, w: (p) => { const t = ((H + f.y - p.y) / (L * -dy)); const k = ss(.38, .62, t); return [[`f${i}a${n}`, 1 - k], [`f${i}b${n}`, k]]; }, rows: [-.12, .1, .3, .44, .5, .56, .72, .9, .98, 1.02].map((t, q) => { const r = f.r * [.9, 1, .98, 1, 1.02, .98, .93, .86, .62, .2][q]; return { c: [-s * f.x, H + f.y + dy * L * t, f.z + dz * L * t], rx: r, rf: r, col: outfit === 3 && t > .5 ? skin : hand }; }) }); });
    if (glove) b.tube({ M, w: W, seg: 14, rows: [[-.4, .036, 1], [-.408, .04, 1], [-.45, .032, .9], [-.485, .026, .9], [-.5, .027, .9]].map(([y, r, k]) => ({ c: [0, y, 0], rx: r, rf: r + .004, col: k === 1 ? TRIM : glove })) });
    const LM = leg(s), LW = legW(n), short = outfit === 0 ? -.44 : outfit === 2 ? -.2 : -.8;
    b.tube({ M: LM, w: LW, seg: 14, rows: steps(-.12, -.82, 24).map(y => { const [rx, f, r, z] = legR(y); return { c: [0, y, z], rx, rf: f, rb: r, col: outfit === 2 && y < -.33 ? '#f7f4ee' : skin }; }) });
    // trousers
    const puff = [.02, .008, .03, .026][outfit], rows = steps(.06, short, outfit === 0 ? 14 : outfit === 2 ? 9 : 22).map((y, i, all) => { const [rx, f, r, z] = legR(y), t = i / (all.length - 1), low = outfit === 1 ? mix(.012, .01, t) : outfit === 3 ? .02 + .018 * sin(min(1, max(0, (-y - .25) / .5)) * PI) : puff * (.6 + t), k = ss(.06, -.02, y); return { c: [0, y, z], rx: rx + low * k, rf: f + low * k, rb: r + low * k, col: PANTS }; });
    b.tube({ M: LM, w: LW, seg: 20, rows, mod: fold(outfit === 1 ? .022 : .035, 4, 30), paint: (a, i, r) => outfit === 3 && abs(abs(a) - PI / 2) < .28 && (a > 0) === (s > 0) ? TRIM : outfit === 1 && r.c[1] < -.36 ? .9 * shade(a, i, r) : shade(a, i, r) });
    const e = rows.at(-1), ring = (y, r0, off, h, col, w = LW, m = LM, seg = 20) => b.tube({ M: m, w, seg, rows: [[0, 0], [.15, off], [.85, off], [1, 0]].map(([t, o]) => ({ c: [0, y - h * t, r0.c[2]], rx: r0.rx + o, rf: r0.rf + o, rb: (r0.rb ?? r0.rf) + o, col })) });
    if (outfit === 0) ring(short + .045, e, .013, .06, dark(PANTS, .8)); if (outfit === 2) ring(short + .012, e, .006, .018, TRIM);
    // footwear: soles, then sandals or boots
    const FM = new THREE.Matrix4().setPosition(s * .086 * B.hip, 0, 0), FW = (p) => { const t = ss(-.07, -.115, p.z); return [['foot' + n, 1 - t], ['toe' + n, t]]; }, foot = (keys, col, o = {}) => b.tube({ M: FM, u: [1, 0, 0], v: [0, 1, 0], w: FW, seg: 16, capA: true, capB: true, rows: keys.map(([z, y, rx, up, dn]) => ({ c: [s * .006 * ss(.03, -.12, z), y, z], rx, rf: dn, rb: up, col })), ...o });
    const boot = outfit !== 0, sole = boot ? '#2a1c18' : '#a9794a';
    foot([[.062, .012, .02, .011, .011], [.054, .012, .034, .012, .012], [.01, .012, .036, .012, .012], [-.05, .012, .04, .012, .012], [-.1, .012, .047, .012, .012], [-.15, .013, .043, .012, .012], [-.178, .014, .026, .011, .011]], sole);
    if (boot) {
      foot([[.058, .05, .016, .03, .035], [.048, .055, .032, .045, .045], [.01, .06, .037, .06, .05], [-.03, .055, .038, .048, .045], [-.075, .042, .042, .036, .032], [-.115, .036, .045, .03, .026], [-.15, .032, .038, .024, .022], [-.172, .03, .02, .014, .016]], outfit === 3 ? '#e9e4da' : LEATHER, { paint: (a, i) => outfit === 3 ? (i > 4 ? MAIN : 1) : i > 5 ? .8 : 1 });
      const top = [0, -.45, -.5, -.68][outfit], by = steps(top, -.86, 14); b.tube({ M: LM, w: LW, seg: 18, rows: by.map((y, i) => { const [rx, f, r, z] = legR(max(-.8, y)), o = .011 + .012 * ss(.25, 0, i / 14) + (i > 11 ? .004 : 0); return { c: [0, y, z], rx: rx + o, rf: f + o, rb: r + o, col: i < 2 ? TRIM : LEATHER }; }), mod: fold(.02, 3, 60) });
      if (outfit < 3) for (const y of [-.72, -.8]) { const [rx, f, r, z] = legR(y); ring(y, { c: [0, 0, z], rx: rx + .012, rf: f + .012, rb: r + .013 }, .006, .018, dark(LEATHER, .6)); b.solid(new THREE.BoxGeometry(.018, .022, .008), TRIM, 'shin' + n, LM.clone().multiply(new THREE.Matrix4().setPosition(s * (rx + .018), y - .009, z)).multiply(new THREE.Matrix4().makeRotationY(PI / 2))); }
      else for (let i = 0; i < 4; i++) b.solid(new THREE.BoxGeometry(.05, .007, .01), TRIM, 'foot' + n, FM.clone().multiply(new THREE.Matrix4().makeRotationX(.5).setPosition(0, .1 - i * .012, -.03 - i * .02)));
    } else {
      foot([[.045, .045, .018, .022, .02], [.036, .05, .028, .03, .026], [0, .055, .031, .05, .03], [-.04, .05, .032, .036, .026], [-.08, .04, .037, .024, .016], [-.115, .034, .039, .014, .01], [-.13, .032, .034, .008, .008]], skin);
      for (let i = 0; i < 5; i++) { const x = s * (.026 - (i ? .012 + i * .0125 : 0)) * -1, r = i ? .0085 - i * .0006 : .012; b.solid(new THREE.SphereGeometry(r, 10, 8).scale(1, .85, 1.7), skin, 'toe' + n, FM.clone().multiply(new THREE.Matrix4().setPosition(x + s * .006, .031, -.14 + i * .006 - (i ? 0 : .003)))); }
      for (const k of [-1, 1]) b.strand([[0, .046, -.128], [k * .02, .06, -.1], [k * .036, .046, -.055], [k * .037, .024, -.02]].map(p => new THREE.Vector3(...p).applyMatrix4(FM)), .007, .005, LEATHER, () => [['foot' + n, 1]], { out: new THREE.Vector3(s * .086, 0, -.06), taper: 0 });
    }
  }
  // hips, belt or sash
  b.tube({ w: torsoW, seg: 28, capB: true, rows: steps(1.03, .835, 8).map((y, i) => tr(y, i > 6 ? -.012 : .013, { col: PANTS })), mod: fold(.012), paint: shade });
  const cw = (t) => [['hips', 1 - .8 * t], ['cloth', .8 * t]];
  if (outfit === 0) {
    b.tube({ w: torsoW, seg: 32, rows: [[1.072, .008], [1.066, .024], [1.045, .03], [1.02, .031], [.995, .03], [.975, .024], [.968, .01]].map(([y, o]) => tr(y, o, { col: SECOND })), mod: (a, i, r) => 1 + .02 * sin(r.c[1] * 190 + a * 2), paint: (a, i, r) => .9 + .1 * sin(r.c[1] * 190 + a * 2) });
    const k = new THREE.Vector3(.13, 1.02, -.05); b.solid(new THREE.SphereGeometry(.03, 12, 10).scale(.8, 1.1, 1), SECOND, 'hips', new THREE.Matrix4().setPosition(k)); for (const [dx, dz, L] of [[.06, -.02, .34], [.085, .03, .27]]) b.strand([k.clone(), k.clone().add(new THREE.Vector3(dx * .7, -L * .25, dz)), k.clone().add(new THREE.Vector3(dx, -L * .6, dz * 1.6)), k.clone().add(new THREE.Vector3(dx * 1.1, -L, dz * 1.2))], .042, .008, SECOND, cw, { out: new THREE.Vector3(0, .9, 0), taper: 0, n: 10 });
  } else {
    const y = outfit === 2 ? 1.03 : 1.01; b.tube({ w: torsoW, seg: 28, rows: [[.02, .01], [.018, .02], [-.018, .02], [-.02, .01]].map(([d, o]) => tr(y + d, o + (outfit === 1 ? .004 : 0), { col: LEATHER })) }); const [, f, , z] = tc(y), at = (x, dy, dz) => new THREE.Matrix4().setPosition(x, y + dy, z - f - .022 + dz);
    b.solid(new THREE.TorusGeometry(.02, .0055, 6, 4).rotateZ(PI / 4).scale(1.15, 1, 1), TRIM, 'hips', at(0, 0, 0)); b.solid(new THREE.BoxGeometry(.006, .026, .006), TRIM, 'hips', at(0, 0, -.002)); for (const s of [-1, 1]) b.solid(new THREE.BoxGeometry(.045, .055, .03), dark(LEATHER, 1.25), 'hips', new THREE.Matrix4().makeRotationY(-s * 1.0).setPosition(s * .118 * B.hip, y - .035, -.062)), b.solid(new THREE.SphereGeometry(.006, 8, 6), TRIM, 'hips', new THREE.Matrix4().setPosition(s * .132 * B.hip, y - .035, -.074));
  }
  // tops
  const sleeve = (len, off, col, cuff, flare = 0) => SIDES.forEach(([n, s]) => { const M = arm(s), rows = steps(.058, -len, Math.round(len * 44)).map((y, i, all) => { const [rx, f, r, z] = armR(max(-.5, y)), t = i / (all.length - 1), o = off * ss(.07, .0, y) + .003 + flare * t * t; return { c: [0, y, z], rx: rx + o, rf: f + o, rb: r + o, col }; }); b.tube({ M, w: armW(n), seg: 18, capA: true, rows, mod: fold(.03, 3, 44), paint: shade }); const e = rows.at(-1); if (cuff) b.tube({ M, w: armW(n), seg: 18, rows: [[.03, .002], [.028, .008], [-.006, .01 + flare * .3], [-.008, 0]].map(([d, o]) => ({ c: [0, e.c[1] + d, e.c[2]], rx: e.rx + o, rf: e.rf + o, rb: e.rb + o, col: cuff })) }); });
  // an open-fronted shell; the edge columns become the trim
  const shell = (ys, off, col, gap, trim, o = {}) => b.tube({ w: o.w || torsoW, seg: 40, trimW: .12, rows: ys.map((y, i) => tr(max(.83, y), typeof off === 'function' ? off(y) : off, { col: o.hem && i > ys.length - 3 ? trim : col, gap: typeof gap === 'function' ? gap(y) : gap, c: [0, y, tc(max(.83, y))[3]] })), mod: fold(o.fold ?? .014, 5, 24), paint: (a, i, r) => a <= r.gap + .1201 || a >= 2 * PI - r.gap - .1201 ? trim : shade(a, i, r) });
  const collar = (off, h, col, gap, lean = .02) => b.tube({ w: torsoW, seg: 28, rows: [[1.372, off * .5, 0], [1.39, off + .006, 0], [1.39 + h * .6, off + lean * .7, 0], [1.39 + h, off + lean, 0], [1.39 + h * .96, off + lean + .006, 0], [1.392, off + .013, 0]].map(([y, o]) => { const [rx, f, r, z] = tc(min(1.4, y)); return { c: [0, y, z + .004], rx: rx + o, rf: f + o, rb: r + o, gap, col }; }) });
  const button = (y, x, off, col = TRIM, r = .0075) => { const [rx, f, , z] = tc(y), a = Math.asin(x / rx); b.solid(new THREE.SphereGeometry(r, 10, 6).scale(1, 1, .55), col, y > 1.17 ? 'chest' : 'spine', new THREE.Matrix4().setPosition(x, y, z - cos(a) * (f + off) - .002)); };
  if (outfit === 0) {
    if (girl) b.tube({ w: torsoW, seg: 32, rows: steps(1.3, 1.04, 12).map(y => tr(y, .006, { col: dark(SECOND, 1.1) })), mod: fold(.008), paint: (a, i) => i < 1 ? TRIM : 1 });
    shell(steps(1.383, .99, 18), (y) => .013 + .012 * ss(1.15, .99, y), MAIN, (y) => mix(.72, .5, ss(1.1, 1.36, y)), TRIM, { hem: 1 }); sleeve(.045, .016, MAIN, TRIM); collar(.012, .035, MAIN, .85, .026); for (const y of [1.25, 1.19, 1.13, 1.07]) for (const s of [-1, 1]) button(y, s * .078, .021);
    b.strand([[-.055, 1.385, -.035], [-.03, 1.33, -.085], [0, 1.3, -.096], [.03, 1.33, -.085], [.055, 1.385, -.035]].map(p => new THREE.Vector3(...p)), .0025, .0025, LEATHER, () => [['chest', 1]], { taper: 0, n: 12 }); b.solid(new THREE.ConeGeometry(.008, .034, 6).rotateX(PI), '#fdf6e4', 'chest', new THREE.Matrix4().setPosition(0, 1.284, -.1));
  } else if (outfit === 1) {
    b.tube({ w: torsoW, seg: 32, rows: steps(1.37, 1.0, 14).map((y, i) => tr(y, .007, { col: SECOND, gap: i < 6 ? .34 * (1 - i / 6) + .001 : .001 })), mod: fold(.012), paint: shade }); for (const y of [1.2, 1.15, 1.1, 1.055]) button(y, 0, .009, dark(SECOND, .55), .006); collar(.004, .032, SECOND, .45, .012);
    const w = (p) => { const q = p.clone(), t = ss(.98, .7, p.y); if (!t) return torsoW(q); const s = p.x > 0 ? 'R' : 'L', k = ss(0, .07, abs(p.x)); return [['hips', 1 - t * .85], ['thigh' + s, t * .5 * k], ['cloth', t * .85 - t * .5 * k]]; };
    shell([...steps(1.385, 1.0, 16), ...steps(.97, .46, 16)], (y) => .02 + .022 * ss(1.06, .95, y) + .045 * ss(.95, .5, y), MAIN, (y) => mix(mix(.42, .3, ss(1.1, 1.36, y)), .5, ss(1, .5, y)), TRIM, { hem: 1, w, fold: .02 }); sleeve(.45, .017, MAIN, SECOND, .012); collar(.02, .062, MAIN, .7, .03);
    for (const s of [-1, 1]) { b.solid(new THREE.CapsuleGeometry(.03, .05, 4, 12).rotateZ(PI / 2).scale(1, .5, 1.15), TRIM, 'clav' + (s > 0 ? 'R' : 'L'), new THREE.Matrix4().makeRotationZ(-s * .35).setPosition(s * .145 * B.sh, 1.375, .004)); for (const y of [1.27, 1.21, 1.15, 1.09]) button(y, s * .066, .024, TRIM, .009); }
  } else if (outfit === 2) {
    b.tube({ w: torsoW, seg: 34, rows: steps(1.372, 1.0, 16).map((y, i) => tr(y, .009 + .012 * ss(1.2, 1.05, y), { col: i > 14 ? SECOND : MAIN, gap: i < 5 ? .42 * (1 - i / 5) + .001 : .001 })), mod: fold(.014), paint: shade }); sleeve(.2, .024, MAIN, SECOND, .008);
    b.tube({ w: torsoW, seg: 32, rows: [[1.4, .008, .5], [1.392, .022, .46], [1.365, .026, .42], [1.335, .028, .36], [1.312, .0275, .3], [1.3, .027, .26], [1.268, .024, .16]].map(([y, o, gap], i) => tr(y, o, { col: i === 5 ? '#ffffff' : SECOND, gap })) }); const k = new THREE.Vector3(0, 1.262, -tc(1.262)[1] - .026); b.solid(new THREE.SphereGeometry(.015, 10, 8), TRIM, 'chest', new THREE.Matrix4().setPosition(k)); for (const s of [-1, 1]) { b.strand([k, k.clone().add(new THREE.Vector3(s * .03, .016, -.008)), k.clone().add(new THREE.Vector3(s * .062, .004, .004))], .017, .008, TRIM, () => [['chest', 1]], { tip: .5, out: new THREE.Vector3(0, 1.25, .2) }); b.strand([k, k.clone().add(new THREE.Vector3(s * .014, -.045, -.004)), k.clone().add(new THREE.Vector3(s * .026, -.1, .012))], .015, .005, TRIM, () => [['chest', .7], ['spine', .3]], { tip: .7, out: new THREE.Vector3(0, 1.25, .2) }); }
    b.tube({ w: (p) => { const t = ss(1, .8, p.y), s = p.x > 0 ? 'R' : 'L', k = ss(0, .06, abs(p.x)) * .6; return [['hips', 1 - t * k], ['thigh' + s, t * k]]; }, seg: 40, rows: steps(1.03, .76, 9).map((y, i) => tr(max(.9, y), .014 + .062 * i / 9, { c: [0, y, .004], col: i > 8 ? TRIM : PANTS })), mod: (a, i) => 1 + .05 * (i / 9) * sin(a * 16), paint: (a, i) => .88 + .12 * sin(a * 16) });
  } else {
    b.tube({ w: torsoW, seg: 32, rows: steps(1.33, 1.0, 12).map(y => tr(y, .007, { col: SECOND })), mod: fold(.01), paint: shade }); shell(steps(1.38, 1.09, 13), (y) => .018 + .012 * sin(ss(1.38, 1.09, y) * PI), MAIN, (y) => mix(.5, .3, ss(1.1, 1.36, y)), TRIM, { hem: 1 }); sleeve(.36, .021, MAIN, TRIM);
    b.tube({ w: torsoW, seg: 30, capB: false, rows: [[1.36, .03, 0, .7], [1.39, .056, .02, .66], [1.41, .062, .034, .62], [1.398, .046, .04, .62], [1.37, .034, .03, .7]].map(([y, o, dz, gap]) => { const [rx, f, r, z] = tc(min(1.39, y)); return { c: [0, y, z + dz], rx: rx + o, rf: f + o * .4, rb: r + o * 1.2, gap, col: MAIN }; }), paint: (a, i) => i > 2 ? TRIM : 1 }); for (const s of [-1, 1]) b.strand([[s * .05, 1.375, -.062], [s * .052, 1.33, -.106], [s * .048, 1.27, -.122]].map(p => new THREE.Vector3(...p)), .004, .004, '#fff', () => [['chest', 1]], { taper: 0 });
  }
  // ears, hair, accessories
  for (const s of [-1, 1]) { b.solid(new THREE.SphereGeometry(.026, 12, 10).scale(.42, 1.15, .72), skin, 'head', new THREE.Matrix4().makeRotationY(-s * .35).setPosition(s * .101, CHIN + .105, .012)); b.solid(new THREE.SphereGeometry(.016, 10, 8).scale(.4, 1.1, .6), dark(skin, .72), 'head', new THREE.Matrix4().makeRotationY(-s * .35).setPosition(s * .108, CHIN + .106, .008)); }
  hairStyle(b, look.hair, OPTIONS.hairColor[look.hairColor], rnd);
  const X = OPTIONS.extra[look.extra], band = (h, wid, off, col, tilt = 0, th = .006) => b.tube({ w: () => [['head', 1]], seg: 32, rows: [[-1, 0], [-.9, th], [.9, th], [1, 0]].map(([k, o]) => { const [rx, f, r] = hw(h + k * wid); return { c: [0, CHIN + h + k * wid, 0], rx: rx + off + o, rf: f + off + o, rb: r + off + o, col }; }), v: [0, tilt, 1] });
  if (X === 'Bandana') { band(.196, .021, .016, SECOND, -.12, .007); const k = new THREE.Vector3(0, CHIN + .175, .14); b.solid(new THREE.SphereGeometry(.017, 10, 8), SECOND, 'head', new THREE.Matrix4().setPosition(k)); for (const s of [-1, 1]) b.strand([k, k.clone().add(new THREE.Vector3(s * .03, -.03, .05)), k.clone().add(new THREE.Vector3(s * .05, -.11, .07)), k.clone().add(new THREE.Vector3(s * .04, -.18, .06))], .02, .004, SECOND, (t) => [['head', 1 - t], ['tail', t]], { tip: .4 }); }
  if (X === 'Goggles') { band(.222, .012, .02, LEATHER, -.1); for (const s of [-1, 1]) { const M = new THREE.Matrix4().makeRotationY(-s * .36).multiply(new THREE.Matrix4().makeRotationX(.22)).setPosition(s * .043, CHIN + .232, -.122); b.solid(new THREE.CylinderGeometry(.034, .037, .026, 20).rotateX(PI / 2), TRIM, 'head', M); b.solid(new THREE.SphereGeometry(.029, 16, 8).scale(1, 1, .4), '#8fe4ff', 'head', M.clone().multiply(new THREE.Matrix4().setPosition(0, 0, -.012))); } }
  if (X === 'Eyepatch') { band(.165, .004, .012, '#241a20', .55, .003); b.solid(new THREE.SphereGeometry(.031, 16, 10).scale(1, 1.05, .38), '#241a20', 'head', new THREE.Matrix4().makeRotationY(.42).setPosition(-.041, CHIN + .117, -.099)); }
  if (X === 'Scarf') { b.tube({ w: torsoW, seg: 28, rows: [[1.432, .008], [1.44, .03], [1.42, .046], [1.392, .05], [1.368, .038], [1.36, .012]].map(([y, o]) => { const [rx, f, r, z] = tc(1.41); return { c: [0, y, z], rx: rx + o, rf: f + o, rb: r + o, col: '#c9a24a' }; }), mod: (a, i) => 1 + .05 * sin(a * 3 + i * 1.7), paint: (a, i) => .88 + .12 * sin(a * 3 + i * 1.7) }); const k = new THREE.Vector3(-.03, 1.4, .09); for (const [x, L] of [[-.05, .42], [.03, .34]]) b.strand([k, k.clone().add(new THREE.Vector3(x * .5, -.05, .05)), k.clone().add(new THREE.Vector3(x, -L * .6, .075)), k.clone().add(new THREE.Vector3(x * 1.3, -L, .085))], .036, .007, '#c9a24a', (t) => [['chest', 1 - t * .6], ['cloth', t * .6]], { taper: 0, out: new THREE.Vector3(0, 1.2, -.1) }); }
  if (X === 'Earrings') for (const s of [-1, 1]) { b.solid(new THREE.TorusGeometry(.011, .0028, 6, 16).rotateY(PI / 2), '#ffd15c', 'head', new THREE.Matrix4().setPosition(s * .107, CHIN + .066, .008)); }
  const G = sk.geometry(), N = G.attributes.normal, P = G.attributes.position; for (let i = 0; i < headEnd; i++) { const x = P.getX(i), y = P.getY(i) - HC.y + .02, z = P.getZ(i) - .02, l = hypot(x * .9, y * .8, z * 1.1), k = z < 0 ? .85 : .5, nx = mix(N.getX(i), x * .9 / l, k), ny = mix(N.getY(i), y * .8 / l, k), nz = mix(N.getZ(i), z * 1.1 / l, k), q = hypot(nx, ny, nz); N.setXYZ(i, nx / q, ny / q, nz / q); } // rounder shading keeps the painted face clean
  return { bones, body: b.geometry(), skin: G, maps: [paintSkin(look, sheet, false), paintSkin(look, sheet, true)] };
}

const ramp = new THREE.DataTexture(new Uint8Array([120, 175, 235, 255]), 4, 1, THREE.RedFormat); ramp.magFilter = ramp.minFilter = THREE.NearestFilter; ramp.needsUpdate = true;
/** sheet: painted-face resolution. Returns { group, bones, setBlink, setDetail, dispose }. */
export function buildCharacter(look, sheet = 512) {
  const d = build(cleanLook(look), sheet), group = new THREE.Group(), B = {}, W = {}; // W: rest pose in model space
  for (const [n, par, x, y, z, rz = 0] of d.bones) { const o = B[n] = new THREE.Bone(); o.name = n; W[n] = new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, z); const L = par ? W[par].clone().invert().multiply(W[n]) : W[n]; L.decompose(o.position, o.quaternion, o.scale); (par ? B[par] : group).add(o); }
  B.head.scale.setScalar(1.1);
  const sk = new THREE.Skeleton(d.bones.map(b => B[b[0]]), d.bones.map(b => W[b[0]].clone().invert()));
  const body = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, side: THREE.DoubleSide }), skin = new THREE.MeshToonMaterial({ map: d.maps[0], gradientMap: ramp });
  const line = new THREE.MeshBasicMaterial({ color: '#1c1320', side: THREE.BackSide }); line.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * .0032;'); };
  const mk = (g, m) => { const o = new THREE.SkinnedMesh(g, m); o.bind(sk, new THREE.Matrix4()); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, 0), 1.7); group.add(o); return o; };
  mk(d.body, body); mk(d.skin, skin); const lines = [mk(d.body, line), mk(d.skin, line)]; lines.forEach(l => { l.castShadow = false; });
  return { group, bones: B, setBlink: (on) => { skin.map = d.maps[on ? 1 : 0]; }, setDetail: (on) => lines.forEach(l => { l.visible = on; }), dispose() { d.body.dispose(); d.skin.dispose(); d.maps.forEach(t => t.dispose()); [body, skin, line].forEach(m => m.dispose()); sk.dispose(); } };
}

/** A cutlass held along the hand's -Z, the way a real handle sits in a fist. */
export const toon = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: ramp, ...o });
export function buildSword({ blade: steel = '#e8f2ff', guard = '#e6b04a', grip: wrap = '#5a3222', shine = '#33465c' } = {}) {
  const g = new THREE.Group(), add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const p = [], ix = [], n = 18, L = .74; for (let i = 0; i <= n; i++) { const t = i / n, z = -.075 - L * t, y = .085 * t * t, w = .02 * (1 + .35 * sin(t * PI)) * (t > .86 ? 1 - ((t - .86) / .14) ** 1.5 * .97 : 1), k = .0036 * (1 - t * .5); p.push(k, y + w * .35, z, 0, y + w, z, -k, y + w * .35, z, 0, y - w, z); } for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; ix.push(a, a + 4, b, b, a + 4, b + 4); }
  const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); blade.setIndex(ix); const flat = blade.toNonIndexed(); flat.computeVertexNormals(); blade.dispose(); add(flat, toon(steel, { side: THREE.DoubleSide, emissive: shine }));
  const gold = toon(guard), grip = toon(wrap); add(new THREE.CylinderGeometry(.0125, .0145, .125, 12).rotateX(PI / 2), grip); for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(.0138, .0022, 6, 14), gold, 0, 0, -.045 + i * .022); add(new THREE.SphereGeometry(.019, 14, 10), gold, 0, 0, .072); add(new THREE.CylinderGeometry(.036, .03, .012, 20).rotateX(PI / 2).scale(.62, 1.35, 1), gold, 0, 0, -.07);
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -.04, -.07], [0, -.062, -.03], [0, -.056, .03], [0, -.02, .072]].map(a => new THREE.Vector3(...a))), 14, .005, 8), gold); g.tip = new THREE.Vector3(0, .085, -.075 - L); g.base = new THREE.Vector3(0, .02, -.2); return g;
}
