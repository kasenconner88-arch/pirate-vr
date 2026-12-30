import * as THREE from 'three';
// Sky, ocean and shared props. Custom shaders here work directly in display colours.
export const tex = {};
export async function loadTextures(names, onProgress) {
  let n = 0; const l = new THREE.TextureLoader();
  await Promise.all(names.map(async k => { const t = await l.loadAsync(new URL(`../assets/${k}.webp`, import.meta.url).href); t.anisotropy = 8; tex[k] = t; onProgress?.(++n / names.length); }));
}
const DIR = 'vec2 skyUv(vec3 d){return vec2(atan(d.x,-d.z)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5);}';
/** Paints the sky once into a texture. mood: 0 storm on the left and clear on the right, -1 pirate sunset, 1 marine morning, 2 starry night. */
export function bakeSky(renderer, mood) {
  const rt = new THREE.WebGLRenderTarget(4096, 2048, { depthBuffer: false });
  const m = new THREE.ShaderMaterial({ uniforms: { mood: { value: mood } }, depthTest: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `
varying vec2 u;uniform float mood;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
float dens(vec3 d,float s){vec3 q=vec3(d.x,d.y*2.1,d.z);float band=smoothstep(.62,.02,d.y);float c=fbm(q*3.2+vec3(3.,s*5.,1.))+.32*fbm(q*9.);return smoothstep(mix(.72,.5,s),mix(.86,.72,s),c*mix(.86,1.12,band));}
void main(){float az=(u.x-.5)*6.2831853,el=(u.y-.5)*3.14159265;vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));
float y=max(d.y,0.);float s=mood<-.5?.55:mood>.5?0.:smoothstep(.45,-.45,d.x+.12*(fbm(d*3.)-.5));
vec3 stormTop=vec3(.035,.06,.13),stormMid=vec3(.12,.21,.32),stormLow=vec3(1.,.5,.2);
vec3 dayTop=vec3(.05,.27,.62),dayMid=vec3(.25,.6,.9),dayLow=vec3(1.,.88,.68);
vec3 st=mix(mix(stormLow,stormMid,smoothstep(0.,.26,y)),stormTop,smoothstep(.2,.8,y));
vec3 dy=mix(mix(dayLow,dayMid,smoothstep(0.,.24,y)),dayTop,smoothstep(.2,.85,y));
vec3 c=mix(dy,st,s);
vec3 sun=normalize(mood>.5?vec3(.5,.42,-.8):vec3(.1,.07,-1.));float sd=max(dot(d,sun),0.);
c+=mix(vec3(1.,.9,.62),vec3(1.,.45,.16),s)*(pow(sd,9.)*.4+pow(sd,90.)*.55);c=mix(c,vec3(1.,.97,.86),smoothstep(.9992,.9996,sd));
if(d.y>-.02){float k=dens(d,s),l=dens(normalize(d+sun*.055+vec3(0.,.03,0.)),s);float lit=clamp(k-l+.38,0.,1.);lit=mix(lit,smoothstep(.25,.62,lit),.7);
vec3 cs=mix(vec3(.6,.73,.9),vec3(.1,.13,.21),s),cl=mix(vec3(1.,.98,.94),mix(vec3(.3,.39,.49),vec3(1.,.55,.3),pow(sd,2.)*smoothstep(.55,.05,y)),s);
c=mix(c,mix(cs,cl,lit)+pow(sd,14.)*vec3(.5,.28,.1),k*smoothstep(-.01,.05,d.y)*.96);}
if(mood>1.5){ // clear night over Rookie Island: deep blue, a bright band on the sea line, stars, moon, low clouds
c=mix(mix(vec3(.16,.46,.86),vec3(.05,.13,.40),smoothstep(0.,.16,y)),vec3(.018,.03,.13),smoothstep(.1,.62,y));
vec3 g=d*130.,id=floor(g);float r=h(id+3.3);c+=vec3(.85,.92,1.)*step(.985,r)*smoothstep(.34,.05,length(fract(g)-.5))*smoothstep(.06,.25,y)*(.35+.65*h(id));
vec3 mo=normalize(vec3(-.45,.62,-.55));float md=dot(d,mo);c+=vec3(.45,.6,1.)*(pow(max(md,0.),60.)*.28);c=mix(c,vec3(.97,.98,1.)-.12*smoothstep(.45,.7,n(d*60.)),smoothstep(.9986,.9989,md));
float k=smoothstep(.56,.72,fbm(vec3(d.x*4.,d.y*13.,d.z*4.)+9.)+.10)*smoothstep(-.01,.03,d.y)*smoothstep(.24,.07,d.y);c=mix(c,mix(vec3(.14,.32,.66),vec3(.55,.76,1.),smoothstep(.02,.16,d.y)),k*.7);}
gl_FragColor=vec4(clamp(c,0.,1.),1.);}` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; const cam = new THREE.Camera(), old = renderer.getRenderTarget(), xr = renderer.xr.enabled; renderer.xr.enabled = false; // paint with the plain camera even during a VR session
  renderer.setRenderTarget(rt); renderer.render(q, cam); renderer.setRenderTarget(old); renderer.xr.enabled = xr; m.dispose(); q.geometry.dispose();
  return rt.texture;
}
let puffs; const cloudTex = () => puffs ||= (() => { const N = 256, R = (n) => { const a = Array.from({ length: n * n }, () => Math.random()); return (x, y) => { const u = x * n / N, v = y * n / N, i = Math.floor(u), j = Math.floor(v), f = (t) => t * t * (3 - 2 * t), a0 = f(u - i), b0 = f(v - j), g = (p, q) => a[(q % n) * n + p % n]; return (g(i, j) * (1 - a0) + g(i + 1, j) * a0) * (1 - b0) + (g(i, j + 1) * (1 - a0) + g(i + 1, j + 1) * a0) * b0; }; }, O = [4, 8, 16, 32, 64].map(R), d = new Uint8Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d[y * N + x] = 255 * O.reduce((s, o, k) => s + o(x, y) * .5 ** (k + 1), .015); const t = new THREE.DataTexture(d, N, N, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
/** clouds: a layer that drifts by and closes up when `storm` rises to 1. */
export function makeSky(map, clouds = false) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, defines: clouds ? { CLOUDS: 1 } : {}, uniforms: { map: { value: map }, flash: { value: 0 }, storm: { value: 0 }, t: { value: 0 }, puffs: { value: clouds ? cloudTex() : null } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform sampler2D map;uniform sampler2D puffs;uniform float flash,storm,t;${DIR}void main(){vec3 n=normalize(d);vec3 c=texture2D(map,skyUv(n)).rgb;
#ifdef CLOUDS
if(n.y>0.){float a=atan(n.x,-n.z)*.63662;float k=texture2D(puffs,vec2(a+t*.0022,n.y*1.9)).r*.62+texture2D(puffs,vec2(a*3.+t*.005,n.y*5.+t*.0006)).r*.38;float up=texture2D(puffs,vec2(a+t*.0022-.012,n.y*1.9+.035)).r;float D=smoothstep(.55-storm*.42,.74-storm*.36,k)*smoothstep(.0,.09,n.y)*mix(smoothstep(.62,.3,n.y),1.,storm);vec3 q=mix(mix(vec3(.07,.17,.42),vec3(.50,.66,.95),clamp(.5+(k-up)*3.2,0.,1.)),vec3(.05,.075,.13)+.16*(k-.3),storm);c=mix(c,q,D*mix(.62,.97,storm));}
#endif
c+=c*flash*2.2*smoothstep(.2,-.8,n.x)*vec3(.8,.95,1.2);gl_FragColor=vec4(c,1.);}` }));
  m.renderOrder = -10; m.frustumCulled = false; return m;
}
/** White words floating in the air, one size of [text, y, pixels] per line. */
export function banner(w) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(1024, 320, () => {}), transparent: true, depthWrite: false })); m.scale.set(w, w * .3125, 1); m.visible = false; m.write = (...lines) => { const key = lines.join(); if (key === m.key) return; m.key = key; const t = m.material.map, g = t.image.getContext('2d'); g.clearRect(0, 0, 1024, 320); g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = '#0b0a10'; g.fillStyle = '#fff'; for (const [s, y, z] of lines) { g.font = `700 ${z}px "Barlow Semi Condensed"`; g.strokeText(s, 512, y, 1000); g.fillText(s, 512, y, 1000); } t.needsUpdate = true; }; return m; }
/** shore: { map, area } terrain heights, so the water clears and foams towards a beach. */
export function makeOcean(map, level, bright = 0, shore = null) {
  const geo = new THREE.PlaneGeometry(780, 780, 39, 39).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { map: { value: map }, t: { value: 0 }, bright: { value: bright }, pond: { value: new THREE.Vector3() }, sm: { value: shore?.map }, sa: { value: new THREE.Vector4(...(shore?.area || [0, 0, 1, 1])) } }, transparent: !!shore, defines: shore ? { SHORE: level.toFixed(2) } : {},
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w;uniform sampler2D map;uniform float t;${DIR}
vec2 wv(vec2 p,vec2 d,float k,float s,float a){float f=dot(p,d)*k+t*s;return d*a*(cos(f)+.35*cos(2.*f+1.3));}
uniform sampler2D sm;uniform vec4 sa;uniform vec3 pond;uniform float bright;vec2 cell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y);vec2 o=fract(sin(vec2(dot(i+g,vec2(127.1,311.7)),dot(i+g,vec2(269.5,183.3))))*43758.5453);float d=length(g+.5+.42*sin(t*.35+6.283*o)-f);if(d<a){b=a;a=d;}else b=min(b,d);}return vec2(a,b);}
void main(){vec3 v=w-cameraPosition;float L=length(v);if(bright>1.5){ // drawn, cartoon water: flat blue with drifting white foam lines
vec2 q=w.xz*.052+vec2(sin(w.z*.05+t*.12),cos(w.x*.06+t*.1))*.35;vec2 e=cell(q);float ln=smoothstep(.055,.03+.02*smoothstep(40.,200.,L),e.y-e.x)*smoothstep(330.,60.,L);
vec3 u=v/L;vec3 c=mix(vec3(.04,.30,.62),vec3(.10,.46,.82),smoothstep(.2,.75,e.x));c=mix(c,vec3(.20,.56,.90),smoothstep(50.,300.,L)*.6);c=mix(c,vec3(.72,.92,1.),ln*.85);if(pond.z>0.)c=mix(c,vec3(.13,.17,.62)+.05*sin(w.x*.4+w.z*.3+t*.7),step(length(w.xz-pond.xy),pond.z)); // still, deep blue water
vec3 z=texture2D(map,skyUv(normalize(vec3(u.x,.012,u.z)))).rgb;c=mix(c,z,smoothstep(180.,390.,L));float al=1.;
#ifdef SHORE
vec2 du=(w.xz-sa.xy)/sa.zw;if(du.x>0.&&du.x<1.&&du.y>0.&&du.y<1.){float hh=texture2D(sm,du).r,dp=SHORE-(hh*12.-11.),sl=smoothstep(.1,.35,12.*(abs(texture2D(sm,du+vec2(2./sa.z,0.)).r-hh)+abs(texture2D(sm,du+vec2(0.,2./sa.w)).r-hh))); // waves break on slopes, not on flats
c=mix(c,vec3(.13,.66,.76),smoothstep(3.,.2,dp)*.62);float wb=sin(w.x*.55+t*.2)*.55+sin(w.z*.47-t*.17)*.55;float fo=smoothstep(.80,.97,sin(dp*4.6+t*.85+wb))*smoothstep(1.5,.3,dp)*.75*sl+smoothstep(.16+.05*sin(t*1.3+wb*3.),.04,dp)*.8;c=mix(c,vec3(.93,.99,1.),clamp(fo,0.,.9));al=mix(.38,1.,smoothstep(.05,1.7,dp));al=max(al,fo*.9);}
#endif
gl_FragColor=vec4(c,al);return;}v/=L;vec2 p=w.xz+vec2(sin(w.z*.21+t*.3),cos(w.x*.17+t*.25))*.7;float far=1./(1.+L*.022);
vec2 g=wv(p,vec2(.8,.6),.32,.7,.13)+wv(p,vec2(-.5,.86),.55,.95,.11)+wv(p,vec2(.2,-.98),1.1,1.4,.09)+(wv(p,vec2(.93,-.36),2.3,2.,.08)+wv(p,vec2(-.7,-.7),4.1,2.7,.06))*far;
g*=mix(.35,1.,far);vec3 n=normalize(vec3(-g.x,1.,-g.y));vec3 r=reflect(v,n);r.y=abs(r.y)+.015;vec3 sky=texture2D(map,skyUv(normalize(r))).rgb;
float fr=.06+.94*pow(1.-max(dot(-v,n),0.),4.);float sx=mix(smoothstep(-.6,.6,v.x),1.,bright);
vec3 deep=mix(vec3(.02,.13,.19),vec3(.02,.26,.46),sx),shal=mix(vec3(.06,.33,.38),vec3(.08,.55,.7),sx);
float crest=smoothstep(.1,.36,g.x*.6-g.y);vec3 c=mix(deep,shal,crest*.8);c=mix(c,sky,clamp(fr,0.,.9));
float foam=smoothstep(.27,.33,g.x+g.y*.4)*far;c=mix(c,vec3(.86,.96,.97),foam*.5);
vec3 hz=texture2D(map,skyUv(normalize(vec3(v.x,.012,v.z)))).rgb;c=mix(c,hz,smoothstep(120.,380.,L)*.85);gl_FragColor=vec4(c,1.);}` }));
  m.position.y = level; if (shore) m.renderOrder = -5; /* water first, then the glows and labels in front of it */ m.onBeforeRender = () => { m.material.uniforms.t.value = performance.now() / 1000; }; return m;
}
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let wood; export function woodTex() {
  return wood ||= canvasTex(1024, 1024, (g) => {
    for (let i = 0; i < 8; i++) {
      const x = i * 128, l = 34 + ((i * 37) % 11); g.fillStyle = `hsl(${22 + i % 3 * 3} 38% ${l}%)`; g.fillRect(x, 0, 128, 1024);
      for (let k = 0; k < 46; k++) { g.strokeStyle = `rgba(${k % 3 ? '30,12,6' : '255,205,150'},${.05 + Math.random() * .13})`; g.lineWidth = 1 + Math.random() * 3; const a = x + Math.random() * 128; g.beginPath(); g.moveTo(a, 0); g.bezierCurveTo(a + 9, 340, a - 9, 680, a, 1024); g.save(); g.beginPath(); g.rect(x, 0, 128, 1024); g.clip(); g.beginPath(); g.moveTo(a, 0); g.bezierCurveTo(a + 9, 340, a - 9, 680, a, 1024); g.stroke(); g.restore(); }
      g.fillStyle = 'rgba(12,5,4,.85)'; g.fillRect(x, 0, 6, 1024); const j = (i * 389) % 900; g.fillRect(x, j, 128, 6); g.fillStyle = '#1c100c'; for (const [a, b] of [[24, -18], [104, -18], [24, 24], [104, 24]]) { g.beginPath(); g.arc(x + a, j + b, 5, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(255,220,170,.12)'; g.fillRect(x + 6, 0, 4, 1024);
    }
  });
}
export function woodMat(rx = 1, ry = 1, color = '#ffffff') { const t = woodTex().clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, color, roughness: .8 }); }
let glowT; export function glow(size, color, k = 1) {
  glowT ||= canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.25, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color, transparent: true, opacity: k, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); return s;
}
export function lantern() {
  const g = new THREE.Group(), iron = new THREE.MeshStandardMaterial({ color: '#2a2020', roughness: .5, metalness: .6 });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .2, 6), new THREE.MeshBasicMaterial({ color: '#ffc561' })));
  for (const y of [-.12, .12]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(y > 0 ? .05 : .1, .1, .05, 6), iron); c.position.y = y; g.add(c); }
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.012, .22, .012), iron), a = i / 6 * Math.PI * 2; b.position.set(Math.sin(a) * .08, 0, Math.cos(a) * .08); g.add(b); }
  g.add(glow(1.1, '#ff9a3c', .8)); return g;
}
export function shipCard(name, h) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(h * 2 / 3, h).translate(0, h * (985 / 1536 - .5), 0), new THREE.MeshBasicMaterial({ map: tex[name], transparent: true, toneMapped: false, alphaTest: .03 }));
  tex[name].colorSpace = THREE.NoColorSpace; m.material = new THREE.ShaderMaterial({ transparent: true, uniforms: { map: { value: tex[name] }, haze: { value: new THREE.Color('#8fa0ae').convertLinearToSRGB() } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D map;uniform vec3 haze;void main(){vec4 c=texture2D(map,u);if(c.a<.03)discard;gl_FragColor=vec4(mix(c.rgb,haze,.16),c.a);}' });
  return m;
}

/** Harbour town seen from above. Mostly instanced, so the whole town costs only a handful of draw calls. */
export function harborTown() {
  const g = new THREE.Group(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = (x, y, z) => new THREE.Vector3(x, y, z), up = V(0, 1, 0), col = new THREE.Color();
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, ...o }), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  add(new THREE.CylinderGeometry(58, 64, 3, 64), std('#e6cf9a'), 0, -1.6, 0); add(new THREE.CylinderGeometry(53, 54, .3, 64), std('#7fae58'), 0, -.1, 0);
  const pave = canvasTex(1024, 1024, (c) => { c.fillStyle = '#b9a88e'; c.fillRect(0, 0, 1024, 1024); for (let r = 14; r < 730; r += 26) { const n = Math.max(6, Math.round(r * 6.28 / 34)); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r, b = a + 6.283 / n * .9; c.fillStyle = `hsl(${34 + (i * 7 + r) % 9} ${20 + (i * 5) % 9}% ${60 + (i * 13 + r) % 14}%)`; c.beginPath(); c.arc(512, 512, r + 23, a, b); c.arc(512, 512, r, b, a, true); c.fill(); } } });
  add(new THREE.CircleGeometry(17.5, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: pave, roughness: .9 }), 0, .1, 0);
  const road = std('#cdbb9c'); for (let i = 0; i < 6; i++) { const o = add(new THREE.BoxGeometry(3.6, .12, 42), road, Math.sin(i * Math.PI / 3) * 34, .08, Math.cos(i * Math.PI / 3) * 34); o.rotation.y = i * Math.PI / 3; }
  for (const r of [24.8, 38.5]) add(new THREE.RingGeometry(r - 1.5, r + 1.5, 72).rotateX(-Math.PI / 2), road, 0, .12, 0);
  // fountain
  const stone = std('#eee6d6'), water = new THREE.MeshStandardMaterial({ color: '#49c4e6', roughness: .1, metalness: .2 }); add(new THREE.CylinderGeometry(4.6, 4.9, .9, 32), stone, 0, .5, 0); add(new THREE.CylinderGeometry(4.1, 4.1, .1, 32), water, 0, .95, 0); add(new THREE.CylinderGeometry(.5, .8, 3.4, 16), stone, 0, 1.8, 0); add(new THREE.CylinderGeometry(2, .7, .5, 24), stone, 0, 3.3, 0); add(new THREE.CylinderGeometry(1.8, 1.8, .1, 24), water, 0, 3.56, 0); add(new THREE.SphereGeometry(.7, 16, 12), std('#e0ab4a', { metalness: .8, roughness: .3 }), 0, 4.3, 0);
  // buildings
  const facade = canvasTex(512, 256, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 256); c.fillStyle = 'rgba(60,50,80,.16)'; c.fillRect(0, 124, 512, 9); c.fillRect(0, 238, 512, 18); c.fillRect(0, 0, 512, 12); for (let i = 0; i < 5; i++) for (const y of [30, 148]) { const x = 26 + i * 98, door = i === 2 && y > 100; c.fillStyle = '#fffdf4'; c.beginPath(); c.roundRect(x - 7, y - 7, 72, door ? 120 : 84, [36, 36, 4, 4]); c.fill(); c.fillStyle = door ? '#6b4128' : '#34547e'; c.beginPath(); c.roundRect(x, y, 58, door ? 110 : 70, [29, 29, 2, 2]); c.fill(); if (!door) { c.fillStyle = '#8fc4ec'; c.beginPath(); c.moveTo(x + 6, y + 60); c.lineTo(x + 40, y + 12); c.lineTo(x + 52, y + 24); c.lineTo(x + 22, y + 64); c.fill(); c.fillStyle = '#fffdf4'; c.fillRect(x + 26, y, 6, 70); } } });
  const B = [], D = []; let k = 0;
  for (const [r, n] of [[21, 12], [31.5, 18], [45, 25]]) for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI * 2; if ([0, 1, 2, 3, 4, 5].some(j => Math.abs(Math.atan2(Math.sin(a - j * Math.PI / 3), Math.cos(a - j * Math.PI / 3))) * r < 3)) continue; k++; const w = 5.6 + (k * 7 % 4) * .55, h = 4.6 + (k * 5 % 4) * 1.1; (k % 9 === 4 ? D : B).push({ x: Math.sin(a) * r, z: Math.cos(a) * r, a: a + Math.PI, w, d: 5, h, k }); }
  const walls = ['#ffe9a8', '#f7c9a0', '#fff4e2', '#bfe0ef', '#e6c5e6', '#f6d870'], roofs = ['#d0413a', '#2f79b8', '#3c9a86', '#8b4fa6', '#e07a34'];
  const inst = (geo, m, list, f, colr) => { const o = new THREE.InstancedMesh(geo, m, list.length); list.forEach((b, i) => { Q.setFromAxisAngle(up, b.a); const [p, s] = f(b); o.setMatrixAt(i, M.compose(p, Q, s)); if (colr) o.setColorAt(i, col.set(colr[b.k % colr.length])); }); o.computeBoundingSphere(); g.add(o); };
  const roof = new THREE.CylinderGeometry(.32, .76, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed(); roof.computeVertexNormals();
  inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: facade, roughness: .85 }), B, b => [V(b.x, b.h / 2, b.z), V(b.w, b.h, b.d)], walls); inst(roof, std('#fff'), B, b => [V(b.x, b.h + 1.1, b.z), V(b.w, 2.2, b.d)], roofs); inst(new THREE.BoxGeometry(1, 1, 1), stone, B, b => [V(b.x + Math.cos(b.a) * b.w * .28, b.h + 1.7, b.z - Math.sin(b.a) * b.w * .28), V(.7, 2, .7)]);
  inst(new THREE.CylinderGeometry(.5, .5, 1, 20), new THREE.MeshStandardMaterial({ map: facade, roughness: .85 }), D, b => [V(b.x, b.h / 2, b.z), V(b.w, b.h, b.w)], walls); inst(new THREE.CylinderGeometry(.54, .54, .5, 20), stone, D, b => [V(b.x, b.h, b.z), V(b.w, 1, b.w)]); inst(new THREE.SphereGeometry(.5, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), std('#fff', { roughness: .45 }), D, b => [V(b.x, b.h + .2, b.z), V(b.w, b.w * 1.05, b.w)], ['#e07a34', '#2f9aa8', '#e0ab4a']); inst(new THREE.ConeGeometry(.3, 2, 8), std('#e0ab4a', { metalness: .8, roughness: .3 }), D, b => [V(b.x, b.h + b.w * .52 + 1, b.z), V(1, 1, 1)]);
  // trees and harbour piers
  const T = Array.from({ length: 80 }, (_, i) => { const a = i * 2.39996, r = [15.6, 26.6, 36.2, 50.5][i % 4]; return { x: Math.sin(a) * r, z: Math.cos(a) * r, a, k: i, s: .8 + (i * 7 % 5) * .13 }; });
  inst(new THREE.CylinderGeometry(.14, .2, 1.6, 6), std('#7a5232'), T, b => [V(b.x, .8, b.z), V(1, 1, 1)]); inst(new THREE.IcosahedronGeometry(1.15, 1), std('#fff', { flatShading: true }), T, b => [V(b.x, 2.2, b.z), V(b.s, b.s * 1.15, b.s)], ['#4f9c43', '#6fb54a', '#3d8a4a']);
  const pier = woodMat(1, 6); for (const a of [2.45, 3.14, 3.85]) { const o = add(new THREE.BoxGeometry(4, .5, 24), pier, Math.sin(a) * 68, -.6, Math.cos(a) * 68); o.rotation.y = a; }
  return g;
}
