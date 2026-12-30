import * as THREE from 'three';
import { canvasTex } from './environment.js';
import { buildCharacter, buildSword, ARM, LEG, EYE } from './character.js';
import { buildApe } from './ape.js';
// Moves a character. Feet are planted in the world and only leave the ground to take a step, so they never slide.
// In VR the head and hands follow the player; everywhere else the same body walks, runs, jumps and fights by itself.
const { sin, cos, PI, abs, min, max, hypot, exp } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, wrap = (a) => Math.atan2(sin(a), cos(a)), damp = (k, dt) => 1 - exp(-k * dt);
const HIP = .905, ANKLE = .09, UP = V(0, 1, 0), t0 = V(), t1 = V(), t2 = V(), t3 = V(), q0 = Q(), q1 = Q(), q2 = Q(), m0 = new THREE.Matrix4(), eu = new THREE.Euler();
const SWINGS = [ // right arm for each cut: [upper x, upper z, elbow, wrist, chest twist] at wind-up, contact and follow-through
  [[2.5, .55, 1.3, .5, -.55], [1.25, .1, .2, 0, .25], [.35, -.65, .45, -.4, .7]], [[1.2, -.95, 1.2, 0, .75], [1.45, .2, .15, 0, 0], [1.1, 1.0, .5, 0, -.7]], [[.2, .5, .7, -.3, -.4], [1.4, .1, .15, 0, .1], [2.6, -.2, .5, .6, .35]],
];
const PUNCH = [[-.55, .35, 2.05, 0, -.45], [1.5, .02, .08, 0, .5], [1.1, .15, .7, 0, .2]], HOOK = [[.5, 1.45, 1.5, 0, -.7], [1.5, .35, 1.35, 0, .75], [1.4, -.55, 1.5, 0, .95]], UPPER = [[-.85, .25, 1.9, 0, -.65], [1.75, .05, 1.25, 0, .5], [2.75, .1, .75, 0, .7]], COMBO = [PUNCH, PUNCH, HOOK, UPPER];
const free = (o) => o.traverse(m => { m.geometry?.type !== undefined && !m.isSprite && m.geometry.dispose(); m.material?.dispose(); });
let blob;
// Wind you can see: a disc over each hand for flying.
const wind = { value: 0 }, windy = (alpha) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: wind }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float t;void main(){float a=${alpha};gl_FragColor=vec4(vec3(.62,1.,.88)*a,1.);}` });
let gust; const makeGust = () => { gust ||= { disc: new THREE.CircleGeometry(.62, 40).rotateX(-PI / 2), blades: windy('(.25+.75*pow(abs(sin(atan(u.y-.5,u.x-.5)*2.+t*31.)),6.))*smoothstep(.5,.42,length(u-.5))*.75') }; const g = new THREE.Group(); g.add(new THREE.Mesh(gust.disc, gust.blades), new THREE.Mesh(gust.disc, gust.blades)); g.children.forEach(m => { m.frustumCulled = false; }); return g; };
export class Avatar {
  constructor(look, { ground = () => 0, sheet = 512, local = false } = {}) {
    this.ground = ground; this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; this.downed = false; this.fall = 0; this.flinch = 0; this.pos = V(); this.yaw = 0; this.scale = 1; this.phase = Math.random(); this.speed = 0; this.vel = V(); this.last = null; this.flip = 0; this.t = Math.random() * 9; this.dip = 0; this.dipV = 0; this.airK = 0; this.air = false; this.swing = null; this.combo = 0; this.stance = null; this.local = local; this.sheet = sheet; this.run = 0;
    this.feet = [1, -1].map((s, i) => ({ s, i, n: s > 0 ? 'R' : 'L', p: V(), from: V(), yaw: 0, fromYaw: 0, down: true, k: 1, lift: 0, pitch: 0 })); this.whirl = 0; this.arms = null; /* 'steer' or 'swim' */ this.hair = { x: 0, z: 0, vx: 0, vz: 0 }; this.curl = { R: .25, L: .25 }; this.gear = []; this.sword = buildSword(); this.sword.visible = false; this.trail = makeTrail(); blob ||= canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, 'rgba(8,10,30,.45)'); q.addColorStop(1, 'rgba(8,10,30,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }); this.shade = new THREE.Mesh(new THREE.PlaneGeometry(.95, .95).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); this.root.add(this.shade); this.setLook(look);
  }
  setLook(look) { this.sword.removeFromParent(); if (this.model) { this.root.remove(this.model.group); this.model.dispose(); } this.look = look; this.hunch = look.hunch || 0; this.model = look.ape ? buildApe(look.ape) : buildCharacter(look, this.sheet); this.b = this.model.bones; this.root.add(this.model.group); this.b.handR.add(this.sword); this.sword.position.set(-.012, -.062, 0); for (const p of this.gear) this.b[p.bone].add(p.object); if (this.local) this.b.head.scale.setScalar(.0001); this.blink = false; } // your own head is hidden in VR so it never blocks the view
  /** Another sword in the hand (colours from data.js). */
  setSword(model) { const old = this.sword; this.sword = buildSword(model); this.sword.visible = old.visible; this.sword.position.copy(old.position); old.removeFromParent(); free(old); this.b.handR.add(this.sword); }
  /** Replaces everything worn. parts come from gear.js. */
  wear(parts) { for (const p of this.gear) { p.object.removeFromParent(); free(p.object); } this.gear = parts; for (const p of parts) this.b[p.bone].add(p.object); }
  /** step: which blow of a combo of four: straight, straight, hook, uppercut. */
  punch(dur = .34, step = this.combo % 2) { if (this.swing && this.swing.t < this.swing.dur * .7) return false; this.combo++; this.swing = { t: 0, dur, m: COMBO[step], side: step % 2 ? -1 : 1, step }; return true; }
  /** Plays a whole-body move from skills.js: { time, pose }. */
  perform({ time, pose }) { this.move = { t: 0, dur: time, keys: pose }; this.swing = null; }
  place(x, y, z, yaw) { this.pos.set(x, y, z); this.yaw = yaw; this.last = null; }
  attack(dur = .5) { if (this.sword.visible && (!this.swing || this.swing.t > .3)) { const step = this.combo++ % 3; this.swing = { t: 0, dur, m: SWINGS[step], step }; return true; } }
  home(f, o) { const c = cos(this.yaw), s = sin(this.yaw), x = f.s * .1 * this.scale; o.set(this.pos.x + c * x, 0, this.pos.z - s * x); o.y = this.ground(o.x, o.z, this.pos.y); return o; }
  /** tracked: { head:{p,q}, hands:{R:{p,q,curl},L:...} } in world space, or null when nobody is wearing a headset. */
  update(dt, tracked = null) {
    if (!dt) return; const S = this.scale, b = this.b, root = this.root; this.t += dt; this.model.group.rotation.y = 0; this.model.group.visible = !this.faded; root.scale.setScalar(S);
    if (!this.last || hypot(this.pos.x - this.last.x, this.pos.z - this.last.z) > 3) { this.last = this.pos.clone(); this.vel.set(0, 0, 0); for (const f of this.feet) { this.home(f, f.p); f.yaw = this.yaw; f.down = true; f.k = 1; } }
    t0.set((this.pos.x - this.last.x) / dt, 0, (this.pos.z - this.last.z) / dt); this.vel.lerp(t0, damp(12, dt)); this.last.copy(this.pos); const v = this.speed = hypot(this.vel.x, this.vel.z) / S, run = this.run = ss(2.4, 4.2, v);
    this.#feet(dt, v, run); this.shade.position.y = (this.ground(this.pos.x, this.pos.z, this.pos.y) - this.pos.y) / S + .025;
    // landing spring
    this.dipV += (-170 * this.dip - 17 * this.dipV) * dt; this.dip += this.dipV * dt; const move = ss(.2, 1.2, v), ph = this.phase * 2 * PI, A = this.airK;
    this.fall = min(1, max(0, this.fall + (this.downed ? 2.4 : -3) * dt)); this.flinch *= exp(-9 * dt); const down = this.fall * this.fall; root.position.copy(this.pos); root.position.y += down * .13 * S; root.rotation.set(down * PI / 2 + this.flip, this.yaw, 0); if (this.flip) root.position.add(t0.set(0, HIP * S, 0)).sub(t0.applyEuler(root.rotation)); /* a flip turns around the hips */ const c = cos(this.yaw), s = sin(this.yaw), fwd = (-this.vel.x * s - this.vel.z * c) / S, side = (this.vel.x * c - this.vel.z * s) / S;
    // pelvis
    let hy = HIP - .004 - .028 * move - .035 * run + (1 - A) * move * mix(.016, .035, run) * cos(ph * 2 + (run > .5 ? PI : 0)) + this.dip + sin(this.t * 1.7) * .003 - (this.sword.visible && !tracked ? .035 * (1 - move) : 0) - this.hunch * .22 - (this.actK = this.move ? keyed(this, dt) : null, this.actK ? this.actK[9] * this.actK.w : 0), hx = 0, hz = 0, neck = null;
    if (tracked) { t1.set(0, -(EYE - 1.455), .085).applyQuaternion(tracked.head.q).multiplyScalar(S).add(tracked.head.p); neck = root.worldToLocal(root.updateMatrixWorld() || t1.clone()); const d = 1.455 - neck.y; hy = min(hy, HIP - max(0, d) * .92); hz = max(0, d) * .32; hx = neck.x * .3; hz += neck.z * .3; }
    for (const f of this.feet) if (f.down && !this.air && !this.fall) { root.worldToLocal(t1.copy(f.p)); const dx = t1.x - hx - f.s * .086, dz = t1.z - hz, L = (LEG[0] + LEG[1]) * .995, r = L * L - dx * dx - dz * dz, reach = t1.y + ANKLE + f.heel + Math.sqrt(max(.04, r)) + .02; hy = min(hy, max(.35, reach)); }
    b.hips.position.set(hx, hy, hz); const tw = move * mix(.12, .2, run) * sin(ph); b.hips.rotation.set(-run * .1 - ss(0, .5, .92 - hy) * .25 * (tracked ? 1 : 0), tw * .6, move * .03 * sin(ph));
    // spine and head
    let lean = -.04 * move - .2 * run * Math.sign(fwd || 1) - A * .08 + this.dip * 1.4, roll = -side * .02, twist = -tw * 1.5; const breath = sin(this.t * 1.7) * .012, sw = this.swing; let cut = null;
    if (sw) { sw.t += dt; const k = sw.t / sw.dur; if (k >= 1) this.swing = null; else cut = pose(sw.m, k); if (cut) { twist += cut[4] * (sw.side || 1); lean -= .12; } }
    if (this.actK) { twist += this.actK[7] * this.actK.w; lean -= this.actK[8] * this.actK.w; } lean += this.flinch * .4 - this.hunch;
    if (neck) { const h = t2.set(hx, hy, hz), y = max(.2, neck.y - h.y); lean = -Math.atan2(-(neck.z - h.z), y); roll = -Math.atan2(neck.x - h.x, y); lean = min(.4, max(-1.3, lean)) - b.hips.rotation.x; twist = -b.hips.rotation.y; }
    b.spine.rotation.set(lean * .55, twist * .45, roll * .5); b.chest.rotation.set(lean * .45 + breath, twist * .55, roll * .5); b.neck.rotation.set(0, 0, 0);
    root.updateMatrixWorld(); if (tracked) q0.copy(tracked.head.q); else q0.setFromEuler(eu.set(sin(this.t * .6) * .03 - (this.nod || 0), this.yaw + (this.lookYaw || 0) + sin(this.t * .37) * .06 * (1 - move), 0, 'YXZ'));
    b.chest.getWorldQuaternion(q1).invert(); q0.premultiply(q1); b.neck.quaternion.identity().slerp(q0, .4); b.head.quaternion.copy(q1.copy(b.neck.quaternion).invert()).multiply(q0); if (this.fall) { b.neck.quaternion.identity(); b.head.quaternion.identity(); }
    this.#legs(); this.#arms(dt, tracked, move, run, ph, cut); this.#springs(dt); this.#fingers(dt, tracked);
    const bl = this.t % 3.7 < .12; if (bl !== this.blink) this.model.setBlink(this.blink = bl); this.trail.update(this.sword, root, dt);
    if (this.whirl || this.gust) { const g = this.gust ||= makeGust(), w = this.whirl; if (!g.parent) root.add(g); wind.value = this.t; g.visible = w === 3; ['handR', 'handL'].forEach((n, i) => { const m = g.children[i]; m.visible = w === 3; if (m.visible) { root.worldToLocal(b[n].getWorldPosition(m.position)); m.position.y += .12; } }); if (w === 2 && !tracked && !this.local) this.model.group.rotation.y = this.t * 24; }
  }
  #feet(dt, v, run) {
    const S = this.scale, moving = v > .25, duty = mix(.62, .38, run), f = max(.85, v * duty / mix(.54, .84, run)); this.airK += ((this.air ? 1 : 0) - this.airK) * damp(this.air ? 9 : 16, dt); if (moving) this.phase = (this.phase + f * dt) % 1;
    for (const ft of this.feet) {
      const p = (this.phase + ft.i * .5) % 1, o = this.feet[1 - ft.i]; this.home(ft, t1); ft.heel ??= 0;
      if (this.air) { // legs tuck under the body, one higher than the other
        ft.down = false; ft.k = 0; t1.y = this.pos.y + (ft.i ? .1 : .26) * S; t1.x += sin(this.yaw) * (ft.i ? .16 : -.12) * S; t1.z += cos(this.yaw) * (ft.i ? .16 : -.12) * S; ft.p.lerp(t1, damp(14, dt)); ft.p.x += this.vel.x * dt * .9; ft.p.z += this.vel.z * dt * .9; ft.yaw = this.yaw; ft.pitch += (-.5 - ft.pitch) * damp(10, dt); ft.heel = 0; ft.wasAir = true; continue;
      }
      if (ft.wasAir) { ft.wasAir = false; ft.down = ft.was = true; ft.p.copy(t1); ft.pitch = 0; ft.k = 1; }
      if (moving) {
        if (p < duty) { const far = hypot(ft.p.x - t1.x, ft.p.z - t1.z) / S; if (far > (ft.down ? .64 : .5)) { ft.down = false; ft.p.lerp(t1, damp(18, dt)); ft.p.y += .02 * S; ft.yaw = this.yaw; continue; } // left behind by a sudden turn: quick recovery step
          if (!ft.down) { ft.down = true; ft.p.y = this.ground(ft.p.x, ft.p.z, this.pos.y); } const k = ss(.6, 1, p / duty); ft.heel = k * .075; ft.pitch = -k * .75 * (1 - .3 * run); } // heel peels off late in the step
        else {
          if (ft.down) { ft.down = false; ft.from.copy(ft.p); ft.fromYaw = ft.yaw; } const k = (p - duty) / (1 - duty), e = k * k * (3 - 2 * k), left = (1 - k) * (1 - duty) / f + duty / (2 * f);
          t1.x += this.vel.x * left; t1.z += this.vel.z * left; const gy = this.ground(t1.x, t1.z, this.pos.y); ft.p.x = mix(ft.from.x, t1.x, e); ft.p.z = mix(ft.from.z, t1.z, e); ft.p.y = mix(ft.from.y, gy, e) + sin(PI * min(1, k * 1.06)) * mix(.07, .26, run) * (1 - k * .35) * S; ft.yaw = ft.fromYaw + wrap(this.yaw - ft.fromYaw) * e; ft.heel = .075 * (1 - ss(0, .3, k)); ft.pitch = mix(mix(-.75, -1.25, run) * (1 - ss(.15, .75, k)), .28, ss(.55, .95, k)); ft.k = 1;
        }
      } else {
        ft.heel += (0 - ft.heel) * damp(14, dt); ft.pitch += (0 - ft.pitch) * damp(14, dt); const off = hypot(t1.x - ft.p.x, t1.z - ft.p.z) / S, turn = abs(wrap(this.yaw - ft.yaw));
        if (ft.down && (off > .11 || turn > .55) && o.down) { ft.down = false; ft.k = 0; ft.from.copy(ft.p); ft.fromYaw = ft.yaw; }
        if (!ft.down) { if (ft.k >= 1) { ft.k = 0; ft.from.copy(ft.p); ft.fromYaw = ft.yaw; } ft.k = min(1, ft.k + dt / .26); const e = ft.k * ft.k * (3 - 2 * ft.k); ft.p.lerpVectors(ft.from, t1, e); ft.p.y += sin(PI * ft.k) * .055 * S; ft.yaw = ft.fromYaw + wrap(this.yaw - ft.fromYaw) * e; if (ft.k >= 1) ft.down = true; }
      }
    }
  }
  jump() { this.air = true; this.dipV -= .5; }
  land(speed) { this.air = false; this.dipV -= min(2.6, speed * .32); }
  #legs() {
    const S = this.scale, b = this.b; if (this.fall) { for (const f of this.feet) { b['thigh' + f.n].rotation.set(f.i ? .12 : .5, 0, f.s * .12); b['shin' + f.n].rotation.set(f.i ? -.2 : -.85, 0, 0); b['foot' + f.n].rotation.set(0, 0, 0); } return; }
    for (const f of this.feet) {
      const n = f.n, th = b['thigh' + n], q = q2.setFromEuler(eu.set(f.pitch, f.yaw + (-f.s * .12), 0, 'YXZ')); // toes point slightly out
      const T = t3.set(0, ANKLE * S, 0).applyAxisAngle(t0.set(cos(f.yaw), 0, -sin(f.yaw)), f.pitch * .35).add(f.p); T.y += f.heel * S; limb(th, b['shin' + n], T, t1.set(-sin(f.yaw + -f.s * .1), .0, -cos(f.yaw + -f.s * .1)), LEG[0] * S, LEG[1] * S, -1);
      setWorld(b['foot' + n], q); b['toe' + n].rotation.x = f.down ? -f.pitch * .8 : 0;
    }
  }
  #arms(dt, tr, move, run, ph, cut) {
    const S = this.scale, b = this.b;
    for (const [n, s] of [['R', 1], ['L', -1]]) {
      const cl = b['clav' + n], up = b['uarm' + n], fo = b['fore' + n], ha = b['hand' + n], h = tr?.hands?.[n]; cl.rotation.set(0, 0, 0);
      if (h) {
        const T = t3.set(0, .062 * S, 0).applyQuaternion(h.q).add(h.p); cl.updateWorldMatrix(true, true); up.getWorldPosition(t0); // the shoulder reaches with the hand before the elbow locks
        t1.subVectors(T, t0).applyQuaternion(cl.parent.getWorldQuaternion(q0).invert()); const L = (ARM[0] + ARM[1]) * S, far = ss(.75, 1.1, t1.length() / L); cl.rotation.set(0, s * -t1.z / L * .35 * far, s * (max(0, t1.y / L) * .45 + far * .06)); cl.updateWorldMatrix(false, true);
        b.chest.getWorldQuaternion(q0); t1.set(s * .55, -.75, .55).applyQuaternion(q0); t2.set(0, .5, 0).applyQuaternion(h.q); t1.addScaledVector(t2, .5); limb(up, fo, T, t1, ARM[0] * S, ARM[1] * S, 1);
        // share the wrist's twist with the forearm
        fo.getWorldQuaternion(q0); q1.copy(q0).invert().multiply(h.q); const tw = 2 * Math.atan2(q1.y, q1.w); q2.setFromAxisAngle(UP, wrap(tw) * .45); fo.quaternion.multiply(q2); fo.updateWorldMatrix(false, true); setWorld(ha, h.q); continue;
      }
      let ux, uz, el, wx = 0; const sg = s > 0 ? -1 : 1, swing = sin(ph) * sg; // arms swing against the legs
      ux = move * swing * mix(.42, .85, run) + sin(this.t * 1.1 + s) * .02; uz = .13 + .05 * run; el = mix(.16, mix(.35 + .15 * swing, 1.65, run), move); const A = this.airK; ux = mix(ux, s > 0 ? .5 : -.35, A); uz = mix(uz, .95, A); el = mix(el, .7, A) + this.hunch * .5; uz += this.hunch * .55; ux += this.hunch * .8;
      if (!move && !A && this.stance === 'cross') { ux = .62; uz = -.12; el = 1.75; } if (!move && !A && this.stance === 'hip' && s < 0) { ux = -.42; uz = .75; el = 1.55; } if (this.stance === 'wave' && s > 0) { ux = .3; uz = 2.2; el = .75 + sin(this.t * 7) * .35; }
      if (this.sword.visible && s > 0 && !this.fall) { const g = 1 - run * .6; ux = mix(ux, .42, g); uz = mix(uz, .22, g); el = mix(el, .95, g); wx = -.15; } if (cut && !this.fall && s === (this.swing?.side || 1)) [ux, uz, el, wx] = cut; else if (this.arms) [ux, uz, el] = this.arms === 'steer' ? [.95, -.12, .7] : [1.15 + .45 * sin(this.t * 3.4 + (s > 0 ? 0 : PI)), .55 + .3 * cos(this.t * 3.4), .5]; else if (this.whirl) [ux, uz, el] = this.whirl === 1 ? [this.t * 21 + (s > 0 ? 0 : PI), .3, .1] : this.whirl === 2 ? [0, 1.5, .1] : [.1, 2.75, .2]; else if (this.fist && !this.sword.visible && !run && !this.fall) { ux = .55; uz = .1; el = 1.75; } // guard up
      const A2 = !this.fall && this.actK; if (A2) { const o = s > 0 ? 1 : 4; ux = mix(ux, A2[o], A2.w); uz = mix(uz, A2[o + 1], A2.w); el = mix(el, A2[o + 2], A2.w); wx = mix(wx, 0, A2.w); }
      const k = this.whirl === 1 && !A2 ? 1 : damp(cut || A2 ? 40 : 16, dt); q0.setFromEuler(eu.set(ux, 0, s * uz, 'ZXY')); up.quaternion.slerp(q0, k); q0.setFromEuler(eu.set(el, this.stance === 'cross' && !move ? s * 1.0 : this.stance === 'hip' && s < 0 && !move ? -s * .9 : 0, 0, 'YXZ')); fo.quaternion.slerp(q0, k); q0.setFromEuler(eu.set(wx, 0, 0)); ha.quaternion.slerp(q0, k);
    }
  }
  #springs(dt) { // hair, coat tails and sash trail behind the movement
    const h = this.hair, c = cos(this.yaw), s = sin(this.yaw), lx = this.vel.x * c - this.vel.z * s, lz = this.vel.x * s + this.vel.z * c, n = Math.ceil(dt / .02), d = dt / n, wind = sin(this.t * 1.3) * .03 + sin(this.t * 2.9) * .015, yr = wrap(this.yaw - (this.oldYaw ?? this.yaw)) / dt; this.oldYaw = this.yaw;
    const tx = max(-.9, min(.7, lz * .13 - this.dipV * .12)) + wind, tz = max(-.5, min(.5, -lx * .09 - yr * .03)) + wind * .6; for (let i = 0; i < n; i++) { h.vx += ((tx - h.x) * 70 - h.vx * 9) * d; h.vz += ((tz - h.z) * 70 - h.vz * 9) * d; h.x += h.vx * d; h.z += h.vz * d; }
    const b = this.b; b.tail.rotation.set(h.x, 0, h.z); b.hair.rotation.set(h.x * .35, 0, h.z * .4); b.cloth.rotation.set(h.x * .8, 0, h.z * .7); for (const p of this.gear) { if (p.sway) p.object.rotation.set(max(-1.1, h.x * 1.1 - .03), 0, h.z * .5); if (p.sheath) p.object.visible = !this.sword.visible; }
  }
  #fingers(dt, tr) { for (const [n, s] of [['R', 1], ['L', -1]]) { const w = tr?.hands?.[n]?.curl ?? (n === 'R' && this.sword.visible || this.fist || this.swing?.side ? 1 : this.actK ? .5 : .22 + this.run * .5), c = this.curl[n] += (w - this.curl[n]) * damp(18, dt); for (let i = 0; i < 5; i++) { const point = tr?.hands?.[n]?.point && i === 1 ? .1 : 1; this.b[`f${i}a${n}`].rotation.z = -s * c * (i ? 1.35 : .5) * point; this.b[`f${i}b${n}`].rotation.z = -s * c * (i ? 1.7 : .9) * point; } } }
  dispose() { this.wear([]); this.model.dispose(); this.shade.geometry.dispose(); this.shade.material.dispose(); this.root.removeFromParent(); this.trail.mesh.removeFromParent(); this.trail.mesh.geometry.dispose(); this.trail.mesh.material.dispose(); this.sword.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
}
function pose(m, k) { const e = (x) => x * x * (3 - 2 * x), l = (a, b, t) => a.map((x, i) => mix(x, b[i], t)); return k < .3 ? m[0] : k < .5 ? l(m[0], m[1], e((k - .3) / .2)) : k < .7 ? l(m[1], m[2], e((k - .5) / .2)) : m[2]; }
/** The pose of a move at this moment, eased between its keys; w fades it in and out of whatever the body was doing. */
function keyed(a, dt) { const c = a.move, k = min(1, (c.t += dt) / c.dur); if (c.t >= c.dur) { a.move = null; return null; } let i = 0; while (i < c.keys.length - 2 && k >= c.keys[i + 1][0]) i++; const p = c.keys[i], q = c.keys[i + 1], e = ss(p[0], q[0], k), o = p.map((v, j) => mix(v, q[j], e)); o.w = min(ss(0, .07, c.t), ss(0, .18, c.dur - c.t)); return o; }
/** Turns a bone to a world rotation. */
function setWorld(bone, q) { bone.parent.getWorldQuaternion(q0).invert(); bone.quaternion.copy(q0).multiply(q); bone.updateWorldMatrix(false, true); }
const X = V(), Y = V(), Z = V(), E = V(), D = V(), P = V(), O = V(), qa = Q();
/** Two-bone reach that keeps both bones at their real length. zs: which way the joint points along the limb's own Z. */
function limb(up, lo, target, pole, la, lb, zs) {
  up.parent.updateWorldMatrix(true, false); up.updateWorldMatrix(false, false); O.setFromMatrixPosition(up.matrixWorld); D.subVectors(target, O); const d = min((la + lb) * .9985, max(abs(la - lb) + .02, D.length())); D.normalize(); P.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
  const ca = min(1, max(-1, (la * la + d * d - lb * lb) / (2 * la * d))), sa = Math.sqrt(1 - ca * ca); E.copy(O).addScaledVector(D, la * ca).addScaledVector(P, la * sa); const T = D.multiplyScalar(d).add(O);
  const aim = (bone, a, b) => { Y.subVectors(a, b).normalize(); Z.copy(P).multiplyScalar(zs).addScaledVector(Y, -Y.dot(P) * zs).normalize(); X.crossVectors(Y, Z); qa.setFromRotationMatrix(m0.makeBasis(X, Y, Z)); setWorld(bone, qa); }; aim(up, O, E); aim(lo, E, T);
}
/** Light ribbon that follows a fast blade. */
function makeTrail() {
  const n = 12, g = new THREE.BufferGeometry(), p = new Float32Array(n * 6), a = new Float32Array(n * 2), ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1)); g.setIndex(ix);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute float a;varying float k;void main(){k=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float k;void main(){gl_FragColor=vec4(vec3(.65,.9,1.)*k*.7,1.);}' })); mesh.frustumCulled = false; mesh.visible = false; const old = V(), now = V(), b = V(), body = V(); let hot = 0, fresh = true;
  return { mesh, speed: 0, update(sword, root, dt) { if (!sword.visible) { mesh.visible = false; fresh = true; return; } if (mesh.parent !== root.parent) root.parent?.add(mesh); sword.updateWorldMatrix(true, false); now.copy(sword.tip).applyMatrix4(sword.matrixWorld); b.copy(sword.base).applyMatrix4(sword.matrixWorld); if (fresh) { for (let i = 0; i < n; i++) { now.toArray(p, i * 6); b.toArray(p, i * 6 + 3); } old.copy(now); body.copy(root.position); fresh = false; } this.speed = old.add(root.position).sub(body).distanceTo(now) / dt; old.copy(now); body.copy(root.position); /* only the arm counts, not how fast you run */ hot = max(hot - dt * 5, ss(4.5, 9, this.speed)); p.copyWithin(6, 0, (n - 1) * 6); now.toArray(p, 0); b.toArray(p, 3); for (let i = 0; i < n; i++) { a[i * 2] = hot * (1 - i / (n - 1)); a[i * 2 + 1] = 0; } mesh.visible = hot > .01; g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true; } };
}
