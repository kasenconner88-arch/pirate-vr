import * as THREE from 'three';
import { factions } from './faction.js';
import { loadTextures, tex } from './environment.js';
import { Pointers } from './input.js';
import { SelectionScreen } from './selection.js';
import { World, prepareWorld } from './world.js';
import { unlock } from './audio.js';

const $ = (i) => document.getElementById(i), msg = $('msg');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFramebufferScaleFactor(1.2); renderer.xr.setFoveation(.5);
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .08, 900), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.y = 1.6;
const pointers = new Pointers(renderer, camera, rig);

// Full-view fade, attached to the head so it covers both eyes.
const shroud = new THREE.Mesh(new THREE.SphereGeometry(.4, 24, 16), new THREE.MeshBasicMaterial({ color: '#000', side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false })); shroud.renderOrder = 999; shroud.frustumCulled = false; camera.add(shroud);
const fade = { v: 1, from: 1, goal: 1, k: 1, dur: 1, done: null,
  to(goal, dur) { this.done?.(); Object.assign(this, { from: this.v, goal, dur, k: 0 }); return new Promise(r => { this.done = r; }); },
  update(dt) { if (this.k < 1) { this.k = Math.min(1, this.k + dt / this.dur); const e = this.k * this.k * (3 - 2 * this.k); this.v = this.from + (this.goal - this.from) * e; if (this.k === 1) { const d = this.done; this.done = null; d?.(); } } shroud.material.opacity = this.v; shroud.visible = this.v > .001; } };

let stage = null, recenterIn = 0;
function show(make) {
  if (stage) { scene.remove(stage.group); stage.dispose(); }
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  if (!renderer.xr.isPresenting) { camera.position.set(0, 1.6, 0); camera.rotation.set(0, 0, 0); } else recenterIn = 3;
  stage = make(); scene.add(stage.group); const pm = new THREE.PMREMGenerator(renderer), m = stage.skyMap; m.mapping = THREE.EquirectangularReflectionMapping; scene.environment?.dispose(); scene.environment = pm.fromEquirectangular(m).texture; scene.environmentIntensity = .9; pm.dispose();
}
function openSelection() { show(() => new SelectionScreen({ renderer, pointers, fade, onDone: enterWorld })); fade.to(0, .8); }
function enterWorld() { show(() => new World({ renderer, pointers, rig, camera, fade, onLeave: () => fade.to(1, .6).then(() => { factions.clear(); openSelection(); }) })); stage.start(); fade.to(0, 1.4); }

// Face the player towards the scene and put the panels at their own eye height (standing or seated).
function recenter() {
  const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), yaw = Math.atan2(-d.x, -d.z), p = camera.position;
  rig.rotation.y = -yaw; const o = new THREE.Vector3(p.x, 0, p.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw); rig.position.set(-o.x, 0, -o.z); stage.setEyeHeight?.(THREE.MathUtils.clamp(p.y, .95, 2));
}
function resize() {
  if (renderer.xr.isPresenting) return; const w = innerWidth, h = innerHeight, a = w / h; renderer.setSize(w, h); camera.aspect = a;
  const need = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(74 / 2)) / a) * 180 / Math.PI; camera.fov = Math.min(100, Math.max(60, need)); camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// VR session
const btn = $('vr');
async function setupVR() {
  let ok = false; try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch { /* blocked by the embedding page */ }
  btn.disabled = !ok; btn.textContent = ok ? 'Enter VR' : 'VR unavailable'; $('hint').textContent = ok ? 'Point with either controller and pull the trigger' : 'Open this page in the Meta Quest Browser to play in VR';
}
btn.addEventListener('click', async () => {
  unlock(); btn.disabled = true;
  try { const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'layers'] }); await renderer.xr.setSession(s); }
  catch (e) { console.error(e); $('hint').textContent = `VR could not start: ${e.message}`; } finally { btn.disabled = false; }
});
renderer.xr.addEventListener('sessionstart', () => { $('bar').hidden = true; recenterIn = 3; stage?.redraw?.(); renderer.xr.getReferenceSpace()?.addEventListener?.('reset', () => { recenterIn = 2; }); });
renderer.xr.addEventListener('sessionend', () => { $('bar').hidden = false; rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); camera.position.set(0, 1.6, 0); camera.rotation.set(0, 0, 0); camera.scale.set(1, 1, 1); stage?.setEyeHeight?.(1.6); stage?.redraw?.(); resize(); });
navigator.xr?.addEventListener?.('devicechange', setupVR);

let last = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
  if (recenterIn && renderer.xr.isPresenting && --recenterIn === 0) recenter();
  pointers.update(); stage?.update(dt); fade.update(dt); renderer.render(scene, camera);
});

try {
  if (new URLSearchParams(location.search).has('reset')) factions.clear();
  const font = (n, f, w) => new FontFace(n, `url(${new URL(`../fonts/${f}.woff2`, import.meta.url)})`, { weight: w }).load().then(x => document.fonts.add(x));
  await Promise.all([font('Germania One', 'germania-one', '400'), font('Barlow Semi Condensed', 'barlow-600', '600'), font('Barlow Semi Condensed', 'barlow-700', '700'), font('Merriweather', 'merriweather-700', '700'), font('Source Sans 3', 'source-sans-600', '600'), font('Source Sans 3', 'source-sans-400', '400'), loadTextures(['pirate-sky', 'pirate-ship', 'pirate-hero', 'marine-sky', 'marine-ship', 'marine-hero', 'emblem-pirates', 'emblem-marines'], (k) => { $('fill').style.width = `${k * 40}%`; })]);
  await prepareWorld((k) => { $('fill').style.width = `${40 + k * 60}%`; });
  for (const k of ['emblem-pirates', 'emblem-marines']) tex[k].colorSpace = THREE.SRGBColorSpace;
  if (factions.current) enterWorld(); else openSelection();
  $('load').remove(); $('bar').hidden = false; await setupVR();
} catch (e) { console.error(e); msg.textContent = `The game could not load: ${e.message}. Reload the page to try again.`; }
window.game = { factions, pointers, get stage() { return stage; }, renderer, camera, rig, fade };
