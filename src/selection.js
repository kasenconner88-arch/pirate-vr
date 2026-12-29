import * as THREE from 'three';
import { FACTIONS, factions } from './faction.js';
import { tex, bakeSky, makeSky, makeOcean, canvasTex, woodMat, glow, lantern, shipCard, harborTown } from './environment.js';
import { sfx } from './audio.js';
import { pulse } from './input.js';

const PW = 1.3, PH = 1.95, DIST = 2.6, CH = 1.36, CY = (PH - CH) / 2; // the artwork is PW x PH; the picture card shows its top CH metres
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const ease = (t) => (t = Math.min(1, Math.max(0, t)), 1 - (1 - t) ** 3);
const THEME = {
  pirates: { side: -1, frame: '#e2a03c', inner: '#c3172a', shade: [.30, .015, .05], tint: [1.25, .16, .17], btn: ['#ff7a45', '#c81f2e', '#6b0b1f'], edge: '#ffb45e', glow: '#ff3b30', body: '#7c1022' },
  marines: { side: 1, frame: '#ecc566', inner: '#1d58d8', shade: [.015, .07, .30], tint: [.2, .5, 1.25], btn: ['#6fd0ff', '#1f6fdc', '#0c2c74'], edge: '#d9f0ff', glow: '#2f7dff', body: '#123a86' },
};
const chamfer = (w, h, c, S = THREE.Shape) => { const s = new S(), x = w / 2, y = h / 2; s.moveTo(-x + c, -y); s.lineTo(x - c, -y); s.lineTo(x, -y + c); s.lineTo(x, y - c); s.lineTo(x - c, y); s.lineTo(-x + c, y); s.lineTo(-x, y - c); s.lineTo(-x, -y + c); s.closePath(); return s; };

// Every painted layer sits at its own depth behind the frame and is ray-cast per eye, so the panel looks like a window.
const PANEL_FRAG = `
varying vec3 vP;varying vec3 vC;uniform sampler2D sky,ship,hero;uniform float t,hov,dim,alpha,flash,side;uniform vec3 shade,gcol,tint;
vec2 at(float d,float s){vec3 r=vP-vC;vec3 p=vC+r*((-d-vC.z)/r.z);return p.xy/(vec2(${PW.toFixed(3)},${PH.toFixed(3)})*(1.+d/${DIST.toFixed(2)})*s)+.5;}
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
vec4 lay(sampler2D m,vec2 u){vec4 c=texture2D(m,u);vec2 e=step(vec2(0.),u)*step(u,vec2(1.));return vec4(c.rgb,c.a*e.x*e.y);}
void main(){
 vec2 q=vP.xy/vec2(${PW.toFixed(3)},${PH.toFixed(3)})+.5;
 vec2 b=at(.95,1.06);float w=smoothstep(.385,.2,b.y);b+=vec2(sin(b.y*70.+t*1.3),sin(b.x*22.+t*1.7)+.5*sin(b.x*47.-t*1.1))*.0022*w*vec2(1.,1.6);
 vec3 c=texture2D(sky,b).rgb;
 float bolt=0.;if(side<0.){float k=floor(t*.45);float f=fract(t*.45);bolt=step(.55,hash(vec2(k,3.)))*(exp(-f*9.)+.6*exp(-abs(f-.16)*30.))*.9;c+=c*bolt*1.6*vec3(.75,.95,1.25)*smoothstep(.45,1.,b.y);}
 else{vec2 o=b-vec2(.29,.9);float a=atan(o.y,o.x);float ry=pow(.5+.5*sin(a*13.+t*.18),3.)*(.5+.5*sin(a*7.-t*.13));c+=vec3(1.,.95,.75)*ry*.2*smoothstep(1.1,.1,length(o));}
 vec2 s=at(.5,1.0);float an=sin(t*.8+side)*.012;vec2 pv=vec2(side<0.?.256:.752,.36);vec2 o=(s-pv)*vec2(.6667,1.);o=mat2(cos(an),-sin(an),sin(an),cos(an))*o;s=o/vec2(.6667,1.)+pv+vec2(0.,sin(t*1.05)*.005);
 vec4 S=lay(ship,s);S.rgb+=S.rgb*bolt*.6;c=mix(c,S.rgb,S.a);
 {float l=dot(c,vec3(.3,.55,.15));c=mix(c,tint*(.18+l*.95)+max(l-.72,0.)*.9,.66);}
 vec2 u=at(.13-.10*hov,1.02+.0*hov);u=(u-vec2(.5,.35))/(1.+.045*hov)+vec2(.5,.35);
 float br=sin(t*1.7+side);u.y+=br*.0022*smoothstep(.35,.75,u.y);u.x+=sin(t*1.5+u.y*9.)*.004*smoothstep(.62,.2,u.y);
 vec2 off=vec2(.012,-.012);float sh=lay(hero,u+off).a;c*=1.-.35*sh;
 vec4 K=lay(hero,u);K.rgb+=K.rgb*bolt*.25;c=mix(c,K.rgb,K.a);
 if(side<0.){vec2 r=vec2(q.x*46.+q.y*7.,q.y*5.+t*4.6);float d=hash(floor(r));vec2 f=fract(r);c+=vec3(.6,.8,.9)*step(.86,d)*smoothstep(.12,.0,abs(f.x-.5))*smoothstep(0.,.5,f.y)*smoothstep(1.,.6,f.y)*.32;}
 else{vec2 r=vec2(q.x*9.+sin(q.y*5.+t*.4)*.5,q.y*14.-t*.35);float d=hash(floor(r));vec2 f=fract(r)-.5;c+=vec3(1.,.97,.8)*step(.8,d)*smoothstep(.13,.0,length(f*vec2(1.,.97)))*(.35+.35*sin(t*2.+d*50.));}
 c=mix(c,shade,smoothstep(.47,.28,q.y)*.6);
 c=mix(c,shade,.55*smoothstep(.32,.7,length((vec2(q.x,(q.y-.65)*1.4))-vec2(.5,0.))));
 vec2 ed=vec2(${(PW / 2).toFixed(3)},${(CH / 2).toFixed(3)})-abs(vP.xy-vec2(0.,${CY.toFixed(4)}));float e=min(ed.x,ed.y);c+=gcol*(.25+.75*hov)*exp(-e*22.)*.55*(1.-dim);
 float sw=q.x+q.y*.45-fract(t*.32)*3.2+.6;c+=vec3(1.,.95,.85)*exp(-sw*sw*90.)*.16*hov;
 c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(.75,.85,1.),dim*.55)*(1.-dim*.45);c+=c*hov*.09;c=mix(c,vec3(1.,.97,.9),flash);
 gl_FragColor=vec4(c,alpha);}`;

function wrap(g, text, max) { const L = ['']; for (const w of text.split(' ')) { const t = L.at(-1) ? L.at(-1) + ' ' + w : w; if (g.measureText(t).width > max) L.push(w); else L[L.length - 1] = t; } return L; }
function fancy(g, text, x, y, px, stops, stroke, light) {
  g.font = `${px}px "Germania One"`; g.textAlign = 'center'; g.lineJoin = 'round';
  g.save(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = px * .16; g.shadowOffsetY = px * .05; g.strokeStyle = stroke; g.lineWidth = px * (light ? .09 : .12); g.strokeText(text, x, y); g.restore();
  g.fillStyle = stroke; g.fillText(text, x, y + px * .045); const q = g.createLinearGradient(0, y - px * .72, 0, y); stops.forEach((s, i) => q.addColorStop(i / (stops.length - 1), s)); g.fillStyle = q; g.fillText(text, x, y);
}

class Panel {
  constructor(f, screen) {
    this.f = f; this.th = THEME[f.id]; this.screen = screen; this.hov = 0; this.dim = 0; this.press = 0; this.nudge = 0; const th = this.th;
    this.group = new THREE.Group(); const g = this.group;
    this.home = { p: new THREE.Vector3(th.side * .735, 0, -DIST + .07), ry: -th.side * .24 };
    for (const k of ['sky', 'ship', 'hero']) tex[`${f.art}-${k}`].colorSpace = THREE.NoColorSpace;
    this.u = { sky: { value: tex[f.art + '-sky'] }, ship: { value: tex[f.art + '-ship'] }, hero: { value: tex[f.art + '-hero'] }, t: { value: 0 }, hov: { value: 0 }, dim: { value: 0 }, alpha: { value: 1 }, flash: { value: 0 }, side: { value: th.side }, shade: { value: new THREE.Vector3(...th.shade) }, tint: { value: new THREE.Vector3(...th.tint) }, gcol: { value: new THREE.Color(th.glow).convertLinearToSRGB() } };
    this.art = new THREE.Mesh(new THREE.ShapeGeometry(chamfer(PW, CH, .07)).translate(0, CY, 0), new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, vertexShader: 'varying vec3 vP;varying vec3 vC;void main(){vP=position;vC=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: PANEL_FRAG }));
    this.art.renderOrder = 2; g.add(this.art);
    // frame
    const ring = (w, h, c, t) => { const s = chamfer(w, h, c); s.holes.push(chamfer(w - t * 2, h - t * 2, c * .9, THREE.Path)); return s; };
    const metal = this.metal = new THREE.MeshStandardMaterial({ color: th.frame, metalness: .9, roughness: .28, emissive: th.glow, emissiveIntensity: 0, transparent: true });
    const inner = new THREE.MeshStandardMaterial({ color: th.inner, metalness: .35, roughness: .4, transparent: true });
    const ex = (s, d, b, m, z) => { const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: b, bevelThickness: b, bevelSegments: 2 }), m); o.position.set(0, CY, z); o.renderOrder = 3; g.add(o); return o; };
    ex(ring(PW + .07, CH + .07, .095, .03), .035, .006, inner, -.02); ex(ring(PW + .014, CH + .014, .075, .01), .045, .004, metal, -.01); ex(ring(PW + .105, CH + .105, .11, .015), .04, .006, metal, -.022);
    // plaque that carries the description and button
    const plaque = new THREE.Mesh(new THREE.ShapeGeometry(chamfer(PW + .06, PH - CH + .03, .06)), new THREE.MeshBasicMaterial({ color: th.side < 0 ? '#2b0710' : '#07163c', transparent: true, toneMapped: false })); plaque.position.set(0, -CH / 2 - .055, -.012); plaque.renderOrder = 2; g.add(plaque);
    for (const x of [-1, 1]) for (const y of [-1, 1]) { const o = new THREE.Mesh(new THREE.OctahedronGeometry(.036, 0), metal); o.scale.z = .5; o.position.set(x * (PW / 2 + .012), CY + y * (CH / 2 + .008), .035); o.renderOrder = 4; g.add(o); }
    // medallion
    this.medal = new THREE.Group(); this.medal.position.set(0, PH / 2 - CH + .045, .06); g.add(this.medal);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(.13, .14, .03, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: th.body, metalness: .5, roughness: .35, transparent: true })), rimM = new THREE.Mesh(new THREE.TorusGeometry(.135, .013, 12, 48), metal);
    const emb = new THREE.Mesh(new THREE.PlaneGeometry(.235, .235), new THREE.MeshBasicMaterial({ map: tex['emblem-' + f.id], transparent: true, toneMapped: false })); tex['emblem-' + f.id].colorSpace = THREE.SRGBColorSpace; emb.position.z = .02; [disc, rimM].forEach(o => { o.renderOrder = 5; }); emb.renderOrder = 6; this.medal.add(disc, rimM, emb);
    // title and description
    const plane = (t, w, h, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.position.set(0, y, .03); m.renderOrder = 7; g.add(m); };
    plane(canvasTex(1024, 256, (c) => fancy(c, f.title, 512, 196, 210, th.side < 0 ? ['#ff8a70', '#f5273a', '#b80d26'] : ['#8cc9ff', '#2f86ff', '#1450d2'], '#ffffff', 1)), PW, PW / 4, PH / 2 + .19);
    plane(canvasTex(1024, 200, (c) => { c.font = '700 45px "Barlow Semi Condensed"'; c.fillStyle = '#fff'; c.textAlign = 'center'; wrap(c, f.text, 965).forEach((l, i) => c.fillText(l, 512, 52 + i * 56)); }), PW, PW * 200 / 1024, -PH / 2 + .365);
    // button
    const BW = .9, BH = .175; this.btn = new THREE.Group(); this.btn.position.set(0, -PH / 2 + .115, .055); g.add(this.btn);
    const cap = new THREE.Mesh(new THREE.ExtrudeGeometry(chamfer(BW, BH, .045), { depth: .03, bevelSize: .01, bevelThickness: .01, bevelSegments: 2 }), metal); cap.position.z = -.035; cap.renderOrder = 8;
    const lab = canvasTex(1024, 200, (c, w, h) => { fancy(c, 'SELECT', w / 2, h / 2 + 46, 132, ['#ffffff', '#fff4d8'], th.side < 0 ? '#4a0615' : '#071f55'); c.fillStyle = '#fff4d8'; for (const s of [-1, 1]) { c.save(); c.translate(w / 2 + s * 330, h / 2); c.rotate(Math.PI / 4); c.fillRect(-15, -15, 30, 30); c.restore(); } }, false);
    this.bu = { map: { value: lab }, hov: this.u.hov, bh: { value: 0 }, t: this.u.t, alpha: this.u.alpha, pr: { value: 0 }, a: { value: new THREE.Color(th.btn[0]).convertLinearToSRGB() }, b: { value: new THREE.Color(th.btn[1]).convertLinearToSRGB() }, d: { value: new THREE.Color(th.btn[2]).convertLinearToSRGB() } };
    const face = new THREE.Mesh(new THREE.ShapeGeometry(chamfer(BW - .025, BH - .025, .036)), new THREE.ShaderMaterial({ transparent: true, uniforms: this.bu, vertexShader: `varying vec2 q;void main(){q=position.xy/vec2(${BW - .025},${BH - .025})+.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: 'varying vec2 q;uniform sampler2D map;uniform vec3 a,b,d;uniform float bh,t,alpha,pr;void main(){vec3 c=q.y>.5?mix(b,a,(q.y-.5)*1.5):mix(d,b,q.y*2.);c+=.10*step(.5,q.y);c*=1.+bh*.28-pr*.25;float s=q.x*2.2+q.y*.5-fract(t*.55)*5.+.8;c+=exp(-s*s*22.)*(.12+.5*bh);vec2 e=min(q,1.-q)*vec2(4.5,1.);c+=smoothstep(.09,.0,min(e.x,e.y))*(.15+.45*bh);vec4 l=texture2D(map,q);c=mix(c,l.rgb/max(l.a,.001),l.a);gl_FragColor=vec4(c,alpha);}' }));
    face.position.z = .009; face.renderOrder = 9; this.btn.add(cap, face); lab.premultiplyAlpha = false;
    // halo behind the panel
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(PW + 1, PH + 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: this.u.gcol, k: { value: .2 }, t: this.u.t }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;uniform vec3 c;uniform float k,t;void main(){vec2 d=max(abs(p)-vec2(${PW / 2 - .05},${PH / 2 - .05}),0.);float a=smoothstep(.52,.0,length(d));a*=a;gl_FragColor=vec4(c*a*k*(1.+.12*sin(t*3.)),1.);}` }));
    this.halo.position.z = -.05; this.halo.renderOrder = 1; g.add(this.halo);
    // invisible hit areas: the button's is larger than it looks, for comfortable aiming
    const hit = (w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, transparent: true })); m.position.set(x, y, z); g.add(m); return m; };
    this.targets = [
      { mesh: hit(PW + .14, PH + .4, 0, .13, .06), onHover: (on) => on && this.#enter(), onClick: () => { this.nudge = 1; } },
      { mesh: hit(BW + .14, BH + .07, 0, -PH / 2 + .115, .075), onHover: (on) => on && this.#enter(), onDown: () => { this.down = true; }, onUp: () => { this.down = false; }, onClick: (p) => screen.select(this, p) },
    ];
    this.mats = []; g.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial || o.material?.isMeshBasicMaterial && o.material.colorWrite) this.mats.push(o.material); });
    this.place(0);
  }
  #enter() { if (this.screen.hoverId !== this.f.id) sfx.hover(this.f.id); this.screen.hoverId = this.f.id; }
  place(pull, chosen = 0) {
    const g = this.group, h = this.home; g.position.copy(h.p); g.position.z += .1 * pull; g.rotation.set(0, h.ry * (1 - .25 * pull), 0); g.scale.setScalar(1 + .03 * pull);
    if (chosen) { g.position.lerp(new THREE.Vector3(0, -.12, -2.42), chosen); g.rotation.y *= 1 - chosen; }
  }
  setAlpha(a) { this.u.alpha.value = a; this.mats.forEach(m => { m.opacity = a; }); this.group.visible = a > .003; }
  update(dt, t, over, overBtn, otherOver) {
    this.u.t.value = t + (this.th.side > 0 ? 40 : 0); this.hov = damp(this.hov, over ? 1 : 0, 8, dt); this.dim = damp(this.dim, otherOver ? .55 : 0, 7, dt); this.press = damp(this.press, this.down ? 1 : 0, 26, dt); this.nudge = Math.max(0, this.nudge - dt * 2.2);
    this.u.hov.value = this.hov; this.u.dim.value = this.dim; this.bu.bh.value = damp(this.bu.bh.value, overBtn ? 1 : over ? .35 : 0, 12, dt); this.bu.pr.value = this.press;
    const b = this.bu.bh.value, idle = Math.sin(t * 2.4) * .006; this.btn.scale.setScalar(1 + .075 * b + idle - .06 * this.press + Math.sin(this.nudge * 18) * .05 * this.nudge); this.btn.position.z = .055 + .035 * b - .055 * this.press;
    this.metal.emissiveIntensity = .28 * this.hov; this.halo.material.uniforms.k.value = (.1 + .6 * this.hov) * (1 - this.dim) * this.u.alpha.value; this.medal.rotation.y = Math.sin(t * 1.2) * .12 + this.hov * Math.sin(t * 2.6) * .25; this.medal.scale.setScalar(.74 + .1 * this.hov);
  }
}

export class SelectionScreen {
  /** onDone(factionId) runs when the exit animation has finished and the view is fully faded. */
  constructor({ renderer, pointers, fade, onDone }) {
    Object.assign(this, { pointers, fade, onDone }); this.group = new THREE.Group(); this.hoverId = null; this.phase = 'in'; this.clock = 0; this.t = 0; const g = this.group;
    this.skyMap = bakeSky(renderer, 1); this.sky = makeSky(this.skyMap); g.add(this.sky, makeOcean(this.skyMap, -17, 1));
    g.add(new THREE.HemisphereLight('#bfe0ff', '#6a5a48', .8)); const key = new THREE.DirectionalLight('#fff0d2', 1.9); key.position.set(1.5, 3, 2.5); const warm = new THREE.DirectionalLight('#ffc08a', .5); warm.position.set(-3, 1, 1); g.add(key, warm);
    this.#deck();
    this.ui = new THREE.Group(); this.ui.position.y = 1.4; g.add(this.ui);
    this.panels = Object.values(FACTIONS).map(f => new Panel(f, this)); this.panels.forEach(p => this.ui.add(p.group));
    const head = (s, a, b) => canvasTex(1536, 256, (c) => { fancy(c, s, 768, 172, 150, a, b); c.fillStyle = a[1]; const w = Math.min(560, c.measureText(s).width / 2 + 40); for (const k of [-1, 1]) { const q = c.createLinearGradient(768 + k * w, 0, 768 + k * (w + 180), 0); q.addColorStop(0, '#ffe0a0'); q.addColorStop(1, 'rgba(255,224,160,0)'); c.fillStyle = q; c.fillRect(k > 0 ? 768 + w : 768 - w - 180, 116, 180, 6); } });
    this.head = new THREE.Mesh(new THREE.PlaneGeometry(1.8, .3), new THREE.MeshBasicMaterial({ map: head('PICK A SIDE!', ['#ffffff', '#ffffff', '#ffe9b8'], '#1c1020'), transparent: true, depthWrite: false, toneMapped: false })); this.head.position.set(0, 1.43, -DIST + .05); this.head.renderOrder = 7; this.ui.add(this.head);
    this.welcome = Object.fromEntries(Object.values(FACTIONS).map(f => [f.id, head(`YOU ARE A ${f.member}`, f.id === 'pirates' ? ['#fff3d0', '#ffc65c', '#f0642c'] : ['#ffffff', '#d6efff', '#69b9f7'], f.id === 'pirates' ? '#3a0713' : '#06193f')]));
    this.#motes(); this.#burst(); this.pointers.enabled = false; pointers.setTargets(this.panels.flatMap(p => p.targets));
  }
  // a stone balcony high above the harbour town
  #deck() {
    const g = new THREE.Group(), stone = new THREE.MeshStandardMaterial({ color: '#d9ccb4', roughness: .8 }), brass = new THREE.MeshStandardMaterial({ color: '#d9a548', metalness: .85, roughness: .35 }), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    add(new THREE.BoxGeometry(9, .3, 6), stone, 0, -.17, -.4); add(new THREE.BoxGeometry(8.8, .02, 5.8), woodMat(4, 2), 0, -.01, -.4); add(new THREE.BoxGeometry(8.6, .05, .08), brass, 0, .84, -3.3); add(new THREE.BoxGeometry(8.6, .04, .05), brass, 0, .1, -3.3); for (const s of [-1, 1]) { add(new THREE.BoxGeometry(.08, .05, 6), brass, s * 4.4, .84, -.4); add(new THREE.BoxGeometry(.05, .04, 6), brass, s * 4.4, .1, -.4); }
    const post = new THREE.LatheGeometry([[.05, 0], [.085, .1], [.045, .22], [.095, .4], [.045, .6], [.07, .72]].map(a => new THREE.Vector2(...a)), 12), pts = []; for (let i = -10; i <= 10; i++) pts.push([i * .42, -3.3]); for (let i = 0; i < 13; i++) pts.push([-4.4, -2.9 + i * .42], [4.4, -2.9 + i * .42]);
    const im = new THREE.InstancedMesh(post.scale(.26, 1, .26), brass, pts.length), M = new THREE.Matrix4(); pts.forEach((p, i) => im.setMatrixAt(i, M.makeTranslation(p[0], .1, p[1]))); im.computeBoundingSphere(); g.add(im);
    this.lanterns = []; for (const s of [-1, 1]) { add(new THREE.BoxGeometry(.5, 1.1, .5), stone, s * 4.4, .5, -3.3); add(new THREE.BoxGeometry(.62, .1, .62), stone, s * 4.4, 1.08, -3.3); const l = lantern(); l.position.set(s * 4.4, 1.34, -3.3); l.scale.setScalar(1.5); g.add(l); this.lanterns.push(l); }
    const town = harborTown(); town.position.set(0, -15.6, -47); g.add(town);
    const a = shipCard('pirate-ship', 46), b = shipCard('marine-ship', 46); a.position.set(-74, -17.2, -100); b.position.set(74, -17.2, -100); a.rotation.y = .6; b.rotation.y = -.6; this.ships = [a, b]; g.add(a, b); this.deck = g; this.group.add(g);
  }
  #motes() {
    const n = 150, p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * 9; p.set([x, Math.random() * 4, -1.6 - Math.random() * 4], i * 3); new THREE.Color(x < 0 ? '#ffd08a' : '#ffffff').convertLinearToSRGB().toArray(c, i * 3); s[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1));
    this.mote = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, uniforms: { t: { value: 0 } }, vertexShader: 'attribute float s;uniform float t;varying vec3 c;void main(){c=color*(.4+.4*sin(t*(1.+s*3.)+s*40.));vec3 p=position;p.y=mod(p.y+t*(.12+s*.25),4.);p.x+=sin(t*.6+s*30.)*.25;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=(6.+14.*s)*2./-m.z;}', fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*smoothstep(.5,.0,d),1.);}' })); this.mote.frustumCulled = false; this.group.add(this.mote);
  }
  #burst() {
    const n = 220, d = new Float32Array(n * 3), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = .5 + Math.random(); d.set([Math.cos(a) * r, Math.sin(a) * r * 1.2, .2 + Math.random() * .5], i * 3); p.set([Math.cos(a) * PW * .5, Math.sin(a) * PH * .5, 0], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('d', new THREE.BufferAttribute(d, 3));
    this.sparks = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, c: { value: new THREE.Color() } }, vertexShader: 'attribute vec3 d;uniform float k;void main(){vec3 p=position+d*(1.-exp(-k*2.6))*1.1;p.y-=k*k*.35;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=30.*exp(-k*1.3)/-m.z*2.;}', fragmentShader: 'uniform vec3 c;uniform float k;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4((c+smoothstep(.2,.0,d))*smoothstep(.5,.0,d)*exp(-k*1.2),1.);}' })); this.sparks.visible = false; this.sparks.frustumCulled = false; this.sparks.renderOrder = 10; this.ui.add(this.sparks);
    this.ring = glow(1, '#fff', 0); this.ring.renderOrder = 1; this.ui.add(this.ring);
  }
  setEyeHeight(y) { this.ui.position.y = y - .2; this.deck.position.y = Math.min(0, y - 1.5); } // seated or shorter: the deck drops, so the panels never sink into the boards
  select(panel, pointer) {
    if (this.phase !== 'idle') return;
    this.phase = 'chosen'; this.clock = 0; this.chosen = panel; this.pointers.enabled = false; this.saved = factions.choose(panel.f.id);
    sfx.select(panel.f.id); pulse(pointer, 1, 180); setTimeout(() => pulse(pointer, .7, 260), 260);
    this.sparks.material.uniforms.c.value.set(panel.th.glow).convertLinearToSRGB(); this.sparks.position.copy(panel.group.position).add(new THREE.Vector3(0, 0, .1)); this.sparks.rotation.y = panel.group.rotation.y; this.sparks.visible = true; this.ring.material.color.set(panel.th.glow); this.ring.position.set(0, 0, -2.5);
  }
  update(dt) {
    this.t += dt; this.clock += dt; const t = this.t, c = this.clock;
    this.mote.material.uniforms.t.value = t; 
    this.ships.forEach((s, i) => { s.rotation.z = Math.sin(t * .55 + i * 2) * .018; s.position.y = -17.2 + Math.sin(t * .7 + i) * .35; }); 
    const over = this.panels.map(p => p.targets.some(x => this.pointers.isHovered(x))); if (!over.some(Boolean) && this.phase === 'idle') this.hoverId = null;
    this.panels.forEach((p, i) => {
      const ch = this.phase === 'chosen'; p.update(dt, t, ch ? p === this.chosen : over[i], ch ? p === this.chosen : this.pointers.isHovered(p.targets[1]), ch ? p !== this.chosen : over[1 - i] && !over[i]);
      if (this.phase === 'in') { const a = ease((c - .25 - i * .18) / 1); p.place(0); p.group.position.y = -.5 * (1 - a); p.group.rotation.y += p.th.side * .9 * (1 - a); p.setAlpha(a); }
      else if (!ch) { p.place(p.hov); p.group.position.y = Math.sin(t * .9 + i * 1.6) * .006; }
      else if (p === this.chosen) { const a = ease((c - .18) / .95); p.place(1, a); const punch = Math.exp(-c * 5) * Math.sin(c * 22) * .05; p.group.scale.multiplyScalar(1 + punch + .06 * a); p.u.flash.value = Math.exp(-c * 6) * .75; p.halo.material.uniforms.k.value = .7 + 1.2 * Math.exp(-c * 1.6); p.metal.emissiveIntensity = .3 + 1.3 * Math.exp(-c * 2); }
      else { const a = ease(c / .6); p.place(0); p.group.position.z -= .7 * a; p.group.position.y = -.25 * a; p.setAlpha(1 - a); }
    });
    if (this.phase === 'in') { this.head.material.opacity = ease((c - .1) / .8); if (c > 1.45) { this.phase = 'idle'; this.pointers.enabled = true; } }
    if (this.phase === 'chosen') {
      this.sparks.material.uniforms.k.value = c; this.ring.scale.setScalar(2 + 5 * ease(c / .9)); this.ring.material.opacity = .8 * Math.exp(-c * 1.8);
      if (c > .35 && this.head.material.map !== this.welcome[this.chosen.f.id]) this.head.material.map = this.welcome[this.chosen.f.id]; this.head.material.opacity = c < .35 ? 1 - c / .35 : ease((c - .35) / .4); this.head.scale.setScalar(c < .35 ? 1 : 1.12 - .12 * ease((c - .35) / .4));
      if (c > 2.3 && !this.leaving) { this.leaving = true; sfx.whoosh(); this.fade.to(1, .9).then(() => this.onDone(this.chosen.f.id)); }
    }
  }
  dispose() { this.pointers.setTargets([]); this.group.traverse(o => { o.geometry?.dispose(); const m = o.material; if (m) { if (m.map?.isCanvasTexture) m.map.dispose(); m.dispose?.(); } }); Object.values(this.welcome).forEach(x => x.dispose()); this.skyMap.renderTarget?.dispose(); this.skyMap.dispose(); }
}
