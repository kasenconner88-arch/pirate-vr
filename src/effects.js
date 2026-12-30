import * as THREE from 'three';
import { canvasTex } from './environment.js';
import { wind } from './nature.js';
import { SEA } from './island.js';
import { sfx } from './audio.js';
const { sin, cos, PI, min, max, random } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);
/** What feet leave behind: prints in soft ground, dust, and drops and rings in water. Works for anyone who walks. */
export class Traces {
  constructor(parent) {
    this.M = new THREE.Matrix4(); this.n = this.d = this.r = 0; const foot = canvasTex(64, 128, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 40, 21, 34, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(32, 102, 16, 20, 0, 0, 7); g.fill(); });
    this.prints = new THREE.InstancedMesh(new THREE.PlaneGeometry(.12, .27).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: foot, color: '#2e1c0c', transparent: true, opacity: .34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 70); this.prints.instanceMatrix.array.fill(0); this.prints.frustumCulled = false;
    this.drops = Array.from({ length: 90 }, () => ({ p: V(0, -99, 0), v: V(0, 0, 0), g: 0, t: 0 })); const g = this.dg = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(270), 3)); g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(360), 4)); g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(90), 1));
    this.cloud = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 tint;attribute float size;varying vec4 c;void main(){c=tint;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=min(90.,size*700./-m.z);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.35,d));}' })); this.cloud.frustumCulled = false;
    this.rings = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(this.rg ||= new THREE.RingGeometry(.86, 1, 28).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, depthWrite: false })); m.visible = false; m.t = 9; parent.add(m); return m; }); parent.add(this.prints, this.cloud);
  }
  #drop(p, v, g, t, size, c, a) { const d = this.drops[this.d = (this.d + 1) % 90]; d.p.copy(p); d.v.copy(v); d.g = g; d.t = d.T = t; d.s = size; d.c = c; d.a = a; }
  ring(x, z, r, y = SEA + .02) { const m = this.rings[this.r = (this.r + 1) % 14]; m.position.set(x, y, z); m.t = 0; m.r = r; m.visible = true; }
  splash(x, z, k) { this.ring(x, z, .5 + k * .8); if (k > .6) this.ring(x, z, .3 + k * .4); for (let i = 0; i < 4 + k * 16; i++) { const a = random() * 6.28, s = .4 + random() * (.8 + k); this.#drop(V(x, SEA + .04, z), V(cos(a) * s, 1 + random() * (1 + 2.4 * k), sin(a) * s), 8, .5 + random() * .35, .012 + random() * .02, [.85, .96, 1], .85); } }
  /** A soft white cloud, for chests that open and vanish. */
  puff(p, k) { for (let i = 0; i < 16; i++) { const a = i * 2.4, s = (.5 + random() * .9) * k; this.#drop(p.clone(), V(cos(a) * s, .3 + random() * .9, sin(a) * s), .5, .7 + random() * .5, .16 * k, [.95, .96, 1], .5); } }
  /** p: where the sole touched, k: 0 walking to 1 running or landing. */
  step(p, yaw, surface, k) {
    if (surface === 'shallow' || surface === 'deep') return this.splash(p.x, p.z, .15 + k * .5);
    if (['sand', 'mud', 'dirt'].includes(surface)) { this.M.makeRotationY(yaw).setPosition(p.x, p.y + .014, p.z); if (surface === 'dirt') this.M.scale(V(.86, 1, .86)); this.prints.setMatrixAt(this.n = (this.n + 1) % 70, this.M); this.prints.instanceMatrix.needsUpdate = true; }
    const c = { sand: [.8, .66, .42], dirt: [.62, .44, .26], grass: [.42, .6, .26], mud: [.3, .2, .11] }[surface]; if (c && k > .3) for (let i = 0; i < 2 + k * 4; i++) { const a = random() * 6.28, soft = surface === 'sand' || surface === 'dirt'; this.#drop(V(p.x, p.y + .03, p.z), V(cos(a) * .5, .4 + random() * .7, sin(a) * .5), soft ? .6 : 6, .45, soft ? .09 : .018, c, soft ? .28 : .9); }
  }
  update(dt) {
    for (const m of this.rings) if (m.visible) { m.t += dt * 1.1; const s = m.r * (.25 + m.t); m.scale.set(s, 1, s); m.material.opacity = .6 * (1 - m.t); if (m.t >= 1) m.visible = false; }
    const { position: P, tint: C, size: Z } = this.dg.attributes; this.drops.forEach((d, i) => { if (d.t > 0) { d.t -= dt; d.v.y -= d.g * dt; d.p.addScaledVector(d.v, dt); C.setXYZW(i, ...d.c, d.a * max(0, d.t / d.T)); Z.setX(i, d.s * (d.g < 1 ? 2 - d.t / d.T : 1)); P.setXYZ(i, d.p.x, d.p.y, d.p.z); } else P.setY(i, -99); }); P.needsUpdate = C.needsUpdate = Z.needsUpdate = true;
  }
}

/** Clear nights with a passing thunderstorm every few minutes, and gulls over the harbour. */
export class Weather {
  constructor(parent, sky, hemi, moon) {
    Object.assign(this, { sky, hemi, moon, home: 0, storm: 0, clock: 0, flash: 0, bolt: 6, h0: hemi.intensity, m0: moon.intensity });
    const q = [], e = []; for (let i = 0; i < 900; i++) { const x = random() * 18, y = random() * 11, z = random() * 18; q.push(x, y, z, x, y, z); e.push(0, 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('end', new THREE.Float32BufferAttribute(e, 1));
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: wind.t, k: { value: 0 } }, vertexShader: 'attribute float end;uniform float t;varying float a;void main(){vec3 p=position;p.y=mod(p.y-t*13.,11.);p.xz=mod(p.xz-cameraPosition.xz+vec2(p.y*.1,0.),18.)-9.;a=smoothstep(9.,5.,length(p.xz))*(1.-end*.8);p.xz+=cameraPosition.xz;p.y+=cameraPosition.y-4.+end*.42;p.x+=end*.045;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'uniform float k;varying float a;void main(){gl_FragColor=vec4(.72,.84,1.,a*k*.6);}' })); this.rain.frustumCulled = false; this.rain.visible = false; parent.add(this.rain);
    const b = [], f = []; for (const s of [-1, 1]) for (const [x, z, w] of [[0, -.16, 0], [0, .14, 0], [.42, -.06, .5], [.42, -.06, .5], [0, .14, 0], [.4, .1, .5], [.42, -.06, .5], [.4, .1, .5], [.95, .12, 1]]) { b.push(s * x, 0, z); f.push(w); } b.push(-.07, 0, 0, .07, 0, 0, 0, .02, -.32, -.06, 0, .05, .06, 0, .05, 0, 0, .34); f.push(0, 0, 0, 0, 0, 0); const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(b, 3)); bg.setAttribute('flap', new THREE.Float32BufferAttribute(f, 1));
    this.gulls = new THREE.InstancedMesh(bg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: wind.t }, vertexShader: 'attribute float flap;uniform float t;varying float s;void main(){float i=float(gl_InstanceID);vec3 p=position;float g=smoothstep(-.3,.4,sin(t*.5+i*2.));p.y+=flap*(.18+g*.34*sin(t*7.+i*1.9-flap));s=.75+flap*.25;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}', fragmentShader: 'varying float s;void main(){gl_FragColor=vec4(vec3(.66,.76,.94)*s,1.);}' }), 6); this.gulls.frustumCulled = false; this.M = new THREE.Matrix4(); parent.add(this.gulls);
  }
  gull(i, t) { const a = t * (.16 + i * .013) + i * 1.05, r = 13 + i * 4; return V(this.home - 27 + cos(a) * r, 5 + i * 1.3 + sin(t * .3 + i), 101 + sin(a) * r * .8); }
  update(dt, t, indoors, p) {
    this.clock += dt; const on = this.clock % 420 > 260 && this.clock % 420 < 340; this.storm += ((on ? 1 : 0) - this.storm) * (1 - Math.exp(-dt / 5)); const s = this.storm = this.storm < .004 && !on ? 0 : this.storm;
    wind.k.value = 1 + s * 1.5; this.rain.visible = s > .15 && !indoors; this.rain.material.uniforms.k.value = min(1, max(0, s - .15) * 1.6);
    if (s > .7 && (this.bolt -= dt) < 0) { this.bolt = 13 + random() * 9; this.flash = 1; const a = random() * 6.28, d = 60 + random() * 160; sfx.thunder({ x: p.x + cos(a) * d, y: 40, z: p.z + sin(a) * d }, d / 200, d / 130); } this.flash = max(0, this.flash - dt * 2.2);
    const u = this.sky.material.uniforms; u.storm.value = s; u.flash.value = this.flash * .8; u.t.value = t; this.hemi.intensity = this.h0 * (1 - .3 * s) + this.flash * .8; this.moon.intensity = this.m0 * (1 - .72 * s) + this.flash * 1.6;
    for (let i = 0; i < 6; i++) { const q = this.gull(i, t), n = this.gull(i, t + .1); this.M.lookAt(n, q, THREE.Object3D.DEFAULT_UP); this.M.multiply(new THREE.Matrix4().makeRotationZ(.25)).multiply(new THREE.Matrix4().makeRotationY(PI)).setPosition(q); this.gulls.setMatrixAt(i, this.M); } this.gulls.instanceMatrix.needsUpdate = true;
  }
}
