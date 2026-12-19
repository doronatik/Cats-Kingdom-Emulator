import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Builder, P } from './geo.js';
import { makeMaterials } from './materials.js';
import { buildHouse, ceilingAt, L1, L2 } from './house.js';
import { buildSite, ZA, ZB, ARC, NW, NE, SE } from './site.js';
import { buildFurniture } from './furniture.js';
import { buildNeighbor } from './neighbor.js';
import { Player } from './player.js';
import { buildCats } from './cats.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
if (isTouch) document.body.classList.add('touch');

// ------------------------------------------------------------------ renderer
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isTouch ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, 1, 0.06, 900);
camera.rotation.order = 'YXZ';

// ------------------------------------------------------------------ world
// Everything that comes from the plan modules lives in one group, so that a newer version of
// those modules can be built and swapped in while the page stays open (see "live update" below).
let M, B, world, doors = [], mirrors = [], updateCats = () => {}, ceilAt = ceilingAt;
function buildWorld(mods) {
  const m = mods.makeMaterials(renderer), b = new mods.Builder(), g = new THREE.Group();
  mods.buildHouse(b, m); mods.buildSite(b, m); mods.buildFurniture(b, m); mods.buildNeighbor(b, m);
  b.build(g);
  const cats = mods.buildCats(g);
  return { m, b, g, cats, doors: makeDoors(b, m, g), mirrors: makeMirrors(b, g), ceilingAt: mods.ceilingAt };
}
function useWorld(w) {
  const old = world ? { g: world, m: M, mirrors } : null;
  w.doors.forEach((o, i) => { if (doors[i]) o.a = doors[i].a; });
  M = w.m; B = w.b; world = w.g; doors = w.doors; mirrors = w.mirrors; updateCats = w.cats; ceilAt = w.ceilingAt;
  scene.add(world);
  if (old) {
    scene.remove(old.g);
    const seen = new Set();
    const drop = (mat) => { if (!mat || seen.has(mat)) return; seen.add(mat); for (const v of Object.values(mat)) if (v && v.isTexture) v.dispose(); mat.dispose?.(); };
    for (const o of old.mirrors) o.r.dispose?.();
    old.g.traverse((o) => { o.geometry?.dispose(); for (const mat of [].concat(o.material || [])) drop(mat); });
    for (const v of Object.values(old.m)) if (v && v.isMaterial) drop(v);
  }
}

// ------------------------------------------------------------------ sky, sun, ambient
const sky = new Sky();
sky.scale.setScalar(4000);
scene.add(sky);
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
const SM = isTouch ? 2048 : 4096;
sun.shadow.mapSize.set(SM, SM);
Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 110 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xcfe2ff, 0x8a7a62, 0.6);
scene.add(hemi);
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
const envSky = new Sky();
envSky.scale.setScalar(4000);
envScene.add(envSky);
// what glossy things mirror below the horizon: ground, and a dark band of far trees
const envGround = new THREE.Mesh(new THREE.CircleGeometry(600, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2b3320 }));
envGround.position.y = -2;
const envBand = new THREE.Mesh(new THREE.CylinderGeometry(300, 300, 34, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x1f2a18, side: THREE.BackSide }));
envBand.position.y = 12;
envScene.add(envGround, envBand);
let envRT = null;
// neutral room light for everything that is not in SHINY, so indoor gloss does not mirror the sky
const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;

const TOD = [
  { name: 'בוקר', az: 68, el: 27, sun: 0xfff0dc, si: 3.3, hemi: 1.0, env: 0.3, sky: 0.16, exp: 0.66, lamp: 0.5, turb: 5, ray: 1.6 },
  { name: 'צהריים', az: -18, el: 63, sun: 0xfffaf2, si: 3.4, hemi: 1.1, env: 0.3, sky: 0.16, exp: 0.6, lamp: 0.35, turb: 4, ray: 1.1 },
  { name: 'שקיעה', az: -84, el: 9, sun: 0xffb070, si: 2.6, hemi: 0.75, env: 0.24, sky: 0.18, exp: 0.78, lamp: 1.0, turb: 8, ray: 2.6 },
  { name: 'לילה', az: -40, el: 38, sun: 0x9fb4e0, si: 0.22, hemi: 0.14, env: 0.05, sky: 0.03, exp: 0.95, lamp: 1.9, turb: 2, ray: 0.2, night: true },
];
// glossy things that should mirror the sky strongly even though the ambient share of it is kept low
const shiny = () => [[M.glass, 1.6], [M.carPaint, 0.6], [M.carPaint2, 0.6], [M.carPaint3, 0.6], [M.carGlass, 2.2], [M.glassDark, 2.2], [M.water, 4], [M.solar, 3]];
let tod = 0;
const lampPool = [];
for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffdfb8, 0, 9.5, 1.7); scene.add(l); lampPool.push(l); }

function setTime(i) {
  tod = ((i % TOD.length) + TOD.length) % TOD.length;
  const t = TOD[tod];
  const az = (t.az * Math.PI) / 180, el = (t.el * Math.PI) / 180;
  // azimuth measured from south (+z) towards east (+x)
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const centre = new THREE.Vector3(3, 3, 4.5);
  sun.position.copy(centre).addScaledVector(dir, 55);
  sun.target.position.copy(centre);
  sun.color.set(t.sun); sun.intensity = t.si;
  hemi.intensity = t.hemi;
  hemi.color.set(t.night ? 0x27324d : 0xdbe6fb); hemi.groundColor.set(t.night ? 0x14161c : 0xc4bcae);
  for (const s of [sky, envSky]) {
    const u = s.material.uniforms;
    u.turbidity.value = t.turb; u.rayleigh.value = t.ray; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.8;
    u.sunPosition.value.copy(t.night ? new THREE.Vector3(0, -1, 0) : dir);
  }
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(envScene, 0.02);
  scene.environment = roomEnv;
  scene.environmentIntensity = t.env;
  for (const [m, k] of shiny()) { m.envMap = envRT.texture; m.envMapIntensity = t.sky * k; }
  scene.background = t.night ? new THREE.Color(0x05070d) : null;
  sky.visible = !t.night;
  M.lampShade.emissiveIntensity = 0.5 + t.lamp * 1.1;
  M.bulb.emissiveIntensity = 1 + t.lamp * 2.5;
  M.glassBlock.emissiveIntensity = t.night ? 0.03 : 0.35;
  M.screenOn.emissiveIntensity = 0.55;
  $('tod').textContent = t.name;
}

// ------------------------------------------------------------------ doors (open when you come close)
const makeDoors = (B, M, scene) => B.doors.map((d) => {
  const g = new THREE.Group();
  g.position.copy(P(d.x, d.y, d.z));
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const w = d.w, h = d.h;
  if (d.style === 'glass') {
    const fr = M.alu, t = 0.045;
    add(new THREE.BoxGeometry(w, 0.07, t), fr, w / 2, 0.035, 0); add(new THREE.BoxGeometry(w, 0.07, t), fr, w / 2, h - 0.035, 0);
    add(new THREE.BoxGeometry(0.07, h, t), fr, 0.035, h / 2, 0); add(new THREE.BoxGeometry(0.07, h, t), fr, w - 0.035, h / 2, 0);
    const gl = add(new THREE.BoxGeometry(w - 0.14, h - 0.14, 0.01), M.glass, w / 2, h / 2, 0); gl.castShadow = false;
    add(new THREE.BoxGeometry(0.02, 0.14, 0.09), M.steel, w - 0.06, Math.min(1.05, h * 0.5), 0);
  } else {
    const wd = d.style === 'wood', mat = d.style === 'entrance' ? M.woodDark : d.style === 'steel' ? M.paintGrey : wd ? M.wood : M.white;
    add(new THREE.BoxGeometry(w, h, 0.045), mat, w / 2, h / 2, 0);
    if (d.style === 'entrance') {
      for (let i = 1; i < 5; i++) add(new THREE.BoxGeometry(w - 0.16, 0.012, 0.052), M.black, w / 2, (h * i) / 5, 0);
      add(new THREE.BoxGeometry(0.03, 0.9, 0.11), M.steel, w - 0.1, 1.15, 0);
    } else if (d.style === 'steel') {
      add(new THREE.BoxGeometry(0.16, 0.03, 0.1), M.steel, w - 0.14, 1.05, 0);
      add(new THREE.BoxGeometry(w - 0.1, 0.05, 0.06), M.alu, w / 2, h - 0.2, 0); add(new THREE.BoxGeometry(w - 0.1, 0.05, 0.06), M.alu, w / 2, 0.2, 0);
    } else {
      add(new THREE.BoxGeometry(w - 0.2, h * 0.38, 0.05), wd ? M.woodDark : M.aluWhite, w / 2, h * 0.72, 0);
      add(new THREE.BoxGeometry(w - 0.2, h * 0.38, 0.05), wd ? M.woodDark : M.aluWhite, w / 2, h * 0.26, 0);
      add(new THREE.BoxGeometry(0.13, 0.022, 0.11), M.steel, w - 0.1, Math.min(1.02, h * 0.62), 0);
    }
  }
  scene.add(g);
  return { d, g, a: 0 };
});

// ------------------------------------------------------------------ mirrors (real planar reflections, only while you are near)
const makeMirrors = (B, scene) => (B.mirrors || []).map((m) => {
  const r = new Reflector(m.round ? new THREE.CircleGeometry(m.w / 2, 48) : new THREE.PlaneGeometry(m.w, m.h), { textureWidth: isTouch ? 384 : 768, textureHeight: isTouch ? 512 : 1024, color: 0xdfe6e8, clipBias: 0.003 });
  r.position.copy(P(m.x, m.y, m.z));
  r.rotation.y = Math.atan2(m.nx, m.ny);
  scene.add(r);
  return { m, r };
});

// ------------------------------------------------------------------ player + input
useWorld(buildWorld({ makeMaterials, Builder, buildHouse, buildSite, buildFurniture, buildNeighbor, buildCats, ceilingAt }));
const player = new Player(B.colliders, B.floors, ceilAt);
const SPOTS = {
  gate: [-2.6, 1.0, ZB, -110, 2],
  living: [2.3, 5.3, 0, -70, -3],
  kitchen: [2.1, 7.0, 0, -110, -8],
  first: [1.9, 5.3, L1, 90, -4],
  attic: [2.95, 5.95, L2, 0, -4],
  garden: [9.6, 3.6, ZA, 95, -2],
  terrace: [4.6, 8.4, L2 - 0.1, 20, -4],
};
function go(name) { const s = SPOTS[name]; if (s) { player.place(s[0], s[1], s[2], s[3], s[4]); camFeet = player.feet; } }
let camFeet = 0;
go('gate');

const keys = new Set();
const joy = { x: 0, y: 0 };
let started = false, runLock = false;

// drone: a free-flying camera around the house. The walker stays where it stood and gets the view back afterwards.
let drone = null, lift = 0;
const droneBody = new Player(B.colliders, [], () => Infinity); // only borrows the wall collisions
function setDrone(on) {
  if (!!drone === !!on) return;
  if (on) {
    // take off above the walker when outdoors, otherwise from a vantage point south-west of the house
    const out = player.x < -0.3 || player.x > 6.7 || player.y < -0.3 || player.y > 10 || (player.feet > L2 - 0.6 && player.x > 2.4 && player.y > 6.4);
    drone = out ? { x: player.x, y: player.y, z: player.feet + 4, vx: 0, vy: 0, vz: 0, back: [player.yaw, player.pitch] }
      : { x: -8.5, y: 15, z: 9.5, vx: 0, vy: 0, vz: 0, back: [player.yaw, player.pitch] };
    if (!out) { const dx = 3 - drone.x, dy = 4.5 - drone.y, dz = 3.5 - drone.z; player.yaw = Math.atan2(-dx, -dy); player.pitch = Math.atan2(dz, Math.hypot(dx, dy)); }
    else player.pitch = Math.min(player.pitch, -0.25);
  } else { [player.yaw, player.pitch] = drone.back; drone = null; lift = 0; }
  document.body.classList.toggle('drone', !!drone);
  $('btn-drone').classList.toggle('on', !!drone);
}
function flyDrone(dt, f, s, up, fast) {
  const sp = fast ? 13 : 5.5, cp = Math.cos(player.pitch), sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
  // forward goes where the camera looks, sideways stays level
  const tx = (-sy * cp * f + cy * s) * sp, ty = (-cy * cp * f - sy * s) * sp, tz = (Math.sin(player.pitch) * f) * sp + up * (fast ? 7 : 3.6);
  const k = Math.min(1, dt * 4.5);
  drone.vx += (tx - drone.vx) * k; drone.vy += (ty - drone.vy) * k; drone.vz += (tz - drone.vz) * k;
  const n = Math.max(1, Math.ceil((Math.hypot(drone.vx, drone.vy) * dt) / 0.15));
  droneBody.colliders = B.colliders; droneBody.radius = 0.3;
  for (let i = 0; i < n; i++) {
    drone.x += (drone.vx * dt) / n; drone.y += (drone.vy * dt) / n;
    droneBody.x = drone.x; droneBody.y = drone.y; droneBody.feet = drone.z - 0.94; // collision band = 0.6 m around the camera
    droneBody.resolve();
    drone.x = droneBody.x; drone.y = droneBody.y;
  }
  drone.z += drone.vz * dt;
  const floor = drone.x > -20 && drone.x < 14 && drone.y > -14 && drone.y < 12 ? 0.35 : -0.25;
  if (drone.z < floor) { drone.z = floor; drone.vz = 0; }
  if (drone.z > 70) { drone.z = 70; drone.vz = 0; }
  drone.x = Math.max(-140, Math.min(140, drone.x)); drone.y = Math.max(-140, Math.min(140, drone.y));
}

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  keys.add(e.code);
  if (!started) return;
  if (e.code === 'KeyM') toggle('mapwrap');
  if (e.code === 'KeyT') setTime(tod + 1);
  if (e.code === 'KeyH') toggle('help');
  if (e.code === 'KeyF') fullscreen();
  if (e.code === 'KeyR') setDrone(!drone);
  const n = { Digit1: 'gate', Digit2: 'living', Digit3: 'first', Digit4: 'attic', Digit5: 'garden', Digit6: 'terrace' }[e.code];
  if (n) { setDrone(false); go(n); }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const toggle = (id) => $(id).classList.toggle('hidden');
function fullscreen() {
  try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); } catch (e) { /* not allowed here */ }
}

// mouse look: pointer lock when the frame allows it, otherwise drag
let locked = false;
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; document.body.classList.toggle('locked', locked); });
const look = (dx, dy, k) => {
  player.yaw -= dx * k;
  player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - dy * k));
};
addEventListener('mousemove', (e) => { if (locked) look(e.movementX, e.movementY, 0.0022); });
let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') {
    if (!locked) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* drag fallback */ } }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  } else if (!drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: true };
});
addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId || locked) return;
  look(e.clientX - drag.x, e.clientY - drag.y, drag.touch ? 0.0055 : 0.004);
  drag.x = e.clientX; drag.y = e.clientY;
});
const endDrag = (e) => { if (drag && drag.id === e.pointerId) drag = null; };
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);

// touch joystick
{ const pad = $('joy'), knob = $('knob');
  let id = null, cx = 0, cy = 0;
  const set = (e) => {
    const R = 46; let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    joy.x = dx / R; joy.y = -dy / R;
  };
  pad.addEventListener('pointerdown', (e) => { id = e.pointerId; const r = pad.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; pad.setPointerCapture(id); set(e); e.preventDefault(); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e); });
  const up = (e) => { if (e.pointerId === id) { id = null; joy.x = joy.y = 0; knob.style.transform = ''; } };
  pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
}

// buttons
// the quick-jump list: every room, grouped by floor (rebuilt when a newer house is swapped in)
function fillPlaces() {
  const box = $('places');
  box.textContent = '';
  let floor = null;
  for (const s of B.spots || []) {
    if (s.floor !== floor) { floor = s.floor; const h = document.createElement('div'); h.className = 'grp'; h.textContent = floor; box.append(h); }
    const b = document.createElement('button');
    b.textContent = s.name;
    b.addEventListener('click', () => { setDrone(false); player.place(...s.at); camFeet = player.feet; box.classList.add('hidden'); });
    box.append(b);
  }
}
fillPlaces();
// a press anywhere outside the open list closes it
document.addEventListener('pointerdown', (e) => {
  const box = $('places');
  if (!box.classList.contains('hidden') && !box.contains(e.target) && !$('btn-places').contains(e.target)) box.classList.add('hidden');
}, true);
$('btn-places').addEventListener('click', () => toggle('places'));
$('btn-time').addEventListener('click', () => setTime(tod + 1));
$('btn-map').addEventListener('click', () => toggle('mapwrap'));
$('btn-help').addEventListener('click', () => toggle('help'));
$('btn-full').addEventListener('click', fullscreen);
$('btn-drone').addEventListener('click', () => setDrone(!drone));
for (const [id, v] of [['alt-up', 1], ['alt-down', -1]]) {
  const b = $(id), off = () => { if (lift === v) lift = 0; };
  b.addEventListener('pointerdown', (e) => { lift = v; b.setPointerCapture(e.pointerId); e.preventDefault(); });
  b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
}
$('btn-reload').addEventListener('click', () => checkVersion(true));
$('btn-run').addEventListener('click', () => { runLock = !runLock; $('btn-run').classList.toggle('on', runLock); });
$('help').addEventListener('click', () => $('help').classList.add('hidden'));
$('start').addEventListener('click', () => {
  started = true;
  $('intro').classList.add('hidden');
  document.body.classList.add('started');
  if (!isTouch) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* drag fallback */ } }
});

// ------------------------------------------------------------------ minimap
const map = $('map'), mctx = map.getContext('2d');
const MB = { x0: -6.4, x1: 12.6, y0: -3.8, y1: 10.6 };
function drawMap() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = map.clientWidth, H = map.clientHeight;
  if (map.width !== W * dpr) { map.width = W * dpr; map.height = H * dpr; }
  const s = Math.min(W / (MB.x1 - MB.x0), H / (MB.y1 - MB.y0)) * dpr;
  const X = (x) => (x - MB.x0) * s, Y = (y) => (y - MB.y0) * s;
  mctx.clearRect(0, 0, map.width, map.height);
  // plot
  mctx.beginPath();
  [NW, NE, SE, ...ARC].forEach((p, i) => (i ? mctx.lineTo(X(p[0]), Y(p[1])) : mctx.moveTo(X(p[0]), Y(p[1]))));
  mctx.closePath();
  mctx.fillStyle = 'rgba(120,160,95,0.55)'; mctx.fill();
  mctx.strokeStyle = 'rgba(255,255,255,0.7)'; mctx.lineWidth = dpr; mctx.stroke();
  const lo = player.feet + 0.45, hi = player.feet + 1.5;
  for (const pass of [0, 1]) for (const c of B.colliders) {
    if (!!c.wall !== !!pass) continue;
    if (c.z1 <= lo || c.z0 >= hi) continue;
    if (c.cx < MB.x0 || c.cx > MB.x1 || c.cy < MB.y0 || c.cy > MB.y1) continue;
    mctx.save();
    mctx.translate(X(c.cx), Y(c.cy));
    mctx.rotate(Math.atan2(c.s, c.c));
    mctx.fillStyle = c.wall ? '#20262c' : 'rgba(150,120,90,0.75)';
    mctx.fillRect(-c.hx * s, -Math.max(c.hy * s, c.wall ? dpr * 0.8 : 0), c.hx * 2 * s, Math.max(c.hy * 2 * s, c.wall ? dpr * 1.6 : 0));
    mctx.restore();
  }
  // player
  mctx.save();
  const v = drone || player;
  mctx.translate(X(Math.max(MB.x0, Math.min(MB.x1, v.x))), Y(Math.max(MB.y0, Math.min(MB.y1, v.y))));
  mctx.rotate(-player.yaw);
  mctx.fillStyle = '#ffcf3f'; mctx.strokeStyle = '#3a2a00'; mctx.lineWidth = dpr;
  mctx.beginPath(); mctx.moveTo(0, -7 * dpr); mctx.lineTo(4.5 * dpr, 5 * dpr); mctx.lineTo(0, 2.5 * dpr); mctx.lineTo(-4.5 * dpr, 5 * dpr); mctx.closePath();
  mctx.fill(); mctx.stroke();
  mctx.restore();
}

function whereAmI() {
  const z = player.feet;
  for (const r of B.rooms) if (player.x >= r.x0 && player.x <= r.x1 && player.y >= r.y0 && player.y <= r.y1 && z >= r.z0 && z <= r.z1) return r.name;
  if (z > L2 - 0.6 && player.x > 2.4 && player.y > 6.4) return 'מרפסת חתולים';
  if (z > 2) return '';
  if (player.x < 0.2 && player.y > 6.6) return 'חניה מקורה';
  if (player.x < 0 && player.y > 4.1 && player.x > -2.0 && player.y < 6.6) return 'כניסה לבית';
  if (player.x < 1.75) return player.y < 0 ? 'גינה' : player.y > 1.7 ? 'חניה' : 'שביל כניסה';
  if (player.x > 6.4 && player.x < 8.8 && player.y > -0.3 && player.y < 4.9) return 'פרגולה';
  return 'גינה';
}
const floorName = () => (player.feet > L2 - 0.6 ? 'עליית גג' : player.feet > L1 - 0.6 ? "קומה א'" : player.feet > 1.0 ? 'מדרגות' : 'קומת קרקע');

// ------------------------------------------------------------------ ambient occlusion (dropped automatically on slow devices)
let composer = null, gtao = null;
if (!new URLSearchParams(location.search).has('noao')) {
  try {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    gtao = new GTAOPass(scene, camera, 4, 4);
    gtao.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.3, thickness: 1.2, scale: 1.1, samples: isTouch ? 8 : 16, distanceFallOff: 1, screenSpaceRadius: false });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 8, radiusExponent: 1.5, rings: 2, samples: 16 });
    gtao.blendIntensity = 0.85;   // a little softer and smoother: the occlusion noise crawls less while the camera moves
    // see-through and far things must not occlude
    const over = gtao._overrideVisibility.bind(gtao);
    gtao._overrideVisibility = function () {
      over();
      const cache = this._visibilityCache;
      scene.traverse((o) => { if (o.visible && (o === sky || o.isReflector || (o.isMesh && o.material && (o.material.transparent || o.material.userData.noAO)))) { o.visible = false; cache.push(o); } });
    };
    composer.addPass(gtao);
    composer.addPass(new OutputPass());
  } catch (e) { composer = null; }
}

// ------------------------------------------------------------------ resize + loop
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
  camera.aspect = w / h;
  camera.fov = w < h ? 82 : 72;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
setTime(0);

let lastT = performance.now();
let frame = 0, expNow = 0.6;
const dbg = { free: null };
const perf = { t: 0, n: 0, level: 0 };
function tick() {
  const now = performance.now();
  const rawDt = (now - lastT) / 1000; lastT = now;
  const dt = Math.min(0.05, rawDt);
  frame++;
  if (started) {
    let f = joy.y, s = joy.x;
    if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
    if (keys.has('KeyD')) s += 1;
    if (keys.has('KeyA')) s -= 1;
    if (keys.has('ArrowLeft')) player.yaw += 1.9 * dt;
    if (keys.has('ArrowRight')) player.yaw -= 1.9 * dt;
    const run = runLock || keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(joy.x, joy.y) > 0.97;
    if (drone) {
      const up = lift + (keys.has('Space') || keys.has('KeyE') ? 1 : 0) - (keys.has('KeyC') || keys.has('KeyQ') ? 1 : 0);
      flyDrone(dt, f, s, up, run);
      player.update(dt, 0, 0, false);
    } else player.update(dt, f, s, run);
  }
  M.wind.value = now / 1000;
  camFeet += (player.feet - camFeet) * Math.min(1, dt * 13);
  camera.position.set(player.x, camFeet + (player.eyeZ - player.feet), player.y);
  camera.rotation.set(player.pitch, player.yaw, 0);
  if (drone) { camera.position.set(drone.x, drone.z, drone.y); camera.rotation.z = Math.max(-0.12, Math.min(0.12, -(drone.vx * Math.cos(player.yaw) - drone.vy * Math.sin(player.yaw)) * 0.012)); }
  if (dbg.free) { camera.position.copy(P(...dbg.free.pos)); camera.lookAt(P(...dbg.free.look)); }

  // doors
  for (const o of doors) {
    const d = o.d;
    const near = Math.hypot(player.x - d.cx, player.y - d.cy) < 1.75 && Math.abs(player.feet - d.z) < 1.3;
    const target = near ? 1 : 0;
    o.a += (target - o.a) * Math.min(1, dt * (near ? 5 : 3));
    o.g.rotation.y = -(d.a0 + d.swing * o.a * (d.max ?? 1.75));
  }
  // The nearest lamps get the real lights. A light stays on its lamp for as long as that lamp is among the nearest,
  // and every lamp is weighted down to nothing as it comes level with the first lamp left without a light - so a light
  // only ever changes lamp while it is dark, and nothing blinks as the order of the lamps shuffles on the move.
  {
    const t = TOD[tod], N = lampPool.length;
    const list = B.lamps.map((l) => ({ l, d: Math.hypot(l.x - player.x, l.y - player.y) + Math.abs(l.z - 1.6 - player.feet - 1) * 2.2 })).sort((a, b) => a.d - b.d);
    const cut = list.length > N ? list[N].d : 1e9;
    const top = list.slice(0, N).filter((e) => e.d <= 13);
    const free = [];
    for (const pl of lampPool) { const e = top.find((q) => q.l === pl.userData.lamp); if (e) e.pl = pl; else free.push(pl); }
    free.sort((a, b) => b.intensity - a.intensity);   // re-use the darkest first
    for (const pl of free) pl.userData.target = 0;
    for (const e of top) if (!e.pl) {
      // a light moves to a new lamp only once it has faded out where it was; until then the newcomer simply waits
      if (!free.length || free[free.length - 1].intensity > 0.06) continue;
      const pl = free.pop(); e.pl = pl; pl.userData.lamp = e.l; pl.intensity = 0;
      pl.position.copy(P(e.l.x, e.l.y, e.l.z - (e.l.kind === 'spot' || e.l.kind === 'flush' || e.l.kind === 'ring' ? 0.25 : 0.75)));
    }
    for (const e of top) if (e.pl) e.pl.userData.target = 5.5 * e.l.power * t.lamp * Math.max(0, Math.min(1, (13 - e.d) / 5)) * Math.max(0, Math.min(1, (cut - e.d) / 1.0));
  }
  if (frame % 6 === 1) {
    $('room').textContent = drone ? 'רחפן' : whereAmI();
    $('floor').textContent = drone ? `גובה ${Math.max(0, drone.z + 0.65).toFixed(1)} מ'` : floorName();
    if (!$('mapwrap').classList.contains('hidden')) drawMap();
  }
  for (const pl of lampPool) { const tg = pl.userData.target || 0; pl.intensity += (tg - pl.intensity) * Math.min(1, dt * (tg < pl.intensity ? 6 : 4)); if (tg === 0 && pl.intensity < 0.06) pl.intensity = 0; }

  // eye adaptation: brighter exposure indoors
  const inside = !drone && player.x > -1 && player.x < 6.4 && player.y > 0 && player.y < 9.7 && !(player.feet > L2 - 0.6 && player.x > 2.4 && player.y > 6.4) && !(player.feet < 1 && player.x < 0);
  const want = TOD[tod].exp * (inside ? (TOD[tod].night ? 1.0 : 1.4) : 1);
  expNow += (want - expNow) * Math.min(1, dt * 2.2);
  renderer.toneMappingExposure = expNow;
  for (const o of mirrors) {
    const m = o.m;
    o.r.visible = Math.abs(m.z - 1.5 - player.feet) < 1.2 && Math.hypot(m.x - player.x, m.y - player.y) < 5.5 && (player.x - m.x) * m.nx + (player.y - m.y) * m.ny > 0.05;
  }

  // quality governor: if the device cannot keep up, drop the costly extras one by one
  if (started && document.visibilityState === 'visible' && rawDt < 0.5) {
    perf.t += rawDt; perf.n++;
    if (perf.n >= 80) {
      const fps = perf.n / perf.t; perf.t = 0; perf.n = 0;
      if (fps < 26 && perf.level < 3) {
        perf.level++;
        if (perf.level === 1) composer = null;
        else if (perf.level === 2) { renderer.setPixelRatio(1); resize(); }
        else { sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
      }
    }
  }
  updateCats(now / 1000, camera.position);
  if (composer) composer.render(dt); else renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

// state survives a republish while the page is open
const hot = self.claude?.hot;

// ------------------------------------------------------------------ live update
// While the page is open it looks for a newly deployed version. A change in the plan modules
// (house, garden, furniture, cats ...) is built and swapped in on the spot: you stay where you
// stand. Only a change to the page shell itself needs a real reload, which returns you to the same place.
const KEEP = 'house-sim:state';
const WORLD = ['geo', 'materials', 'kit', 'house', 'site', 'furniture', 'neighbor', 'cats'];
const SHELL = [location.href.split(/[?#]/)[0], ...['main', 'player'].map((n) => new URL(`./${n}.js`, import.meta.url).href)];
const FILES = [...WORLD.map((n) => new URL(`./${n}.js`, import.meta.url).href), ...SHELL];
const toast = (text) => { const t = $('toast'); t.textContent = text || ''; t.classList.toggle('hidden', !text); };
let busy = false;
async function reload() {
  busy = true;
  toast('טוען גרסה חדשה…');
  try { sessionStorage.setItem(KEEP, JSON.stringify({ x: player.x, y: player.y, feet: player.feet, yaw: player.yaw, pitch: player.pitch, tod, started, at: Date.now() })); } catch {}
  try { await Promise.all(FILES.map((f) => fetch(f, { cache: 'reload' }).catch(() => null))); } catch {}
  location.reload();
}
function kept() {
  try { const d = JSON.parse(sessionStorage.getItem(KEEP) || 'null'); sessionStorage.removeItem(KEEP); return d && Date.now() - d.at < 120000 ? d : null; } catch { return null; }
}
// the plan modules, fetched afresh and linked to each other (not to the copies already loaded)
async function freshModules() {
  const src = new Map(), urls = new Map();
  await Promise.all(WORLD.map(async (n) => { const r = await fetch(new URL(`./${n}.js`, import.meta.url), { cache: 'reload' }); if (!r.ok) throw new Error(n); src.set(n, await r.text()); }));
  const link = (n, path = []) => {
    if (urls.has(n)) return urls.get(n);
    if (!src.has(n) || path.includes(n)) throw new Error('module ' + n);
    const code = src.get(n).replace(/(\bfrom\s*|\bimport\s*)(['"])\.\/([\w-]+)\.js\2/g, (m, kw, q, dep) => kw + q + link(dep, [...path, n]) + q);
    const u = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    urls.set(n, u);
    return u;
  };
  const mods = {};
  try { for (const n of WORLD) Object.assign(mods, await import(link(n))); } finally { for (const u of urls.values()) URL.revokeObjectURL(u); }
  return mods;
}
async function hotSwap() {
  busy = true;
  toast('מעדכן את הבית…');
  try {
    const mods = await freshModules();
    await new Promise((r) => setTimeout(r, 60)); // let the note paint before the build blocks the frame
    const w = buildWorld(mods);
    useWorld(w);
    player.colliders = B.colliders; player.floors = B.floors; player.ceilingAt = ceilAt;
    for (const pl of lampPool) pl.userData.lamp = null;
    setTime(tod);
    fillPlaces();
    toast('הבית עודכן'); setTimeout(() => toast(''), 1800);
    busy = false;
    return true;
  } catch (e) { console.warn('live update failed', e); busy = false; return false; }
}
const stamps = () => Promise.all(FILES.map((f) => fetch(f, { method: 'HEAD', cache: 'no-store' }).then((x) => (x.ok ? (x.headers.get('etag') || '').replace(/^W\//, '') + (x.headers.get('last-modified') || '') : '')).catch(() => '')));
let base = null, seen = '';
// force = the reload button: act at once, and reload the page when there is nothing to swap in
async function checkVersion(force) {
  if (busy || (!force && document.visibilityState !== 'visible')) return;
  const now = await stamps();
  const ok = now.every((v) => v);
  if (!ok || !base) { if (ok) base = now; if (force) reload(); return; }
  const changed = now.map((v, i) => v !== base[i]);
  if (!changed.some(Boolean)) { seen = ''; if (force) reload(); return; }
  const key = now.join('|');
  if (!force && key !== seen) { seen = key; return; } // wait until two checks agree: the deploy has settled
  if (changed.slice(WORLD.length).some(Boolean) || !(await hotSwap())) return reload();
  base = now; seen = '';
}
function watchVersion() {
  checkVersion();
  setInterval(checkVersion, 15000);
  document.addEventListener('visibilitychange', () => checkVersion());
}

function boot(d) {
  if (!(d && typeof d.x === 'number')) { d = kept(); if (d?.started) { started = true; $('intro').classList.add('hidden'); document.body.classList.add('started'); } }
  if (d && typeof d.x === 'number') { player.x = d.x; player.y = d.y; player.feet = d.feet; player.yaw = d.yaw; player.pitch = d.pitch; camFeet = d.feet; setTime(d.tod | 0); }
  $('loading').classList.add('hidden');
  requestAnimationFrame(tick);
  if (!hot) watchVersion();
}
hot?.snapshot?.(() => ({ x: player.x, y: player.y, feet: player.feet, yaw: player.yaw, pitch: player.pitch, tod }));
if (hot?.ready) hot.ready(boot); else boot(hot?.data ?? {});

// debugging / automated checks
window.__sim = { setDrone, get drone() { return drone; }, dbg, player, go, setTime, TOD, hemi, sun, get M() { return M; }, scene, camera, renderer, get B() { return B; }, hotSwap, start: () => $('start').click() };
