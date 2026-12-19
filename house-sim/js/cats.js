// The three cats of the house, modelled by hand: lofted bodies with painted coats and short
// shell fur, a sculpted head, and a little life (eating, breathing, a twitching tail).
// Model space of a cat: +x = towards the head, +y = up.
import * as THREE from 'three';
import { P } from './geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t, o) => { o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; return o; };

// ---------------------------------------------------------------- noise + painted textures
function hash(x, y) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// value noise, periodic in x with period px (so it closes around a body)
function pn(x, y, px) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px;
  const a = hash(x0, yi), b = hash(x1, yi), c = hash(x0, yi + 1), d = hash(x1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function paint(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data, o = [0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    fn((x + 0.5) / w, 1 - (y + 0.5) / h, o);
    const i = (y * w + x) * 4;
    d[i] = o[0] * 255; d[i + 1] = o[1] * 255; d[i + 2] = o[2] * 255; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
// fine streaks along the lie of the coat
const ticking = (u, v, o, amt = 0.34) => { const k = 1 - amt * 0.3 + amt * 0.6 * (0.55 * pn(u * 150, v * 46, 150) + 0.45 * pn(u * 64, v * 90 + 7, 64)); o[0] *= k; o[1] *= k; o[2] *= k; };

let HAIR = null, WHITE = null;
function shared() {
  if (HAIR) return;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const ctx = c.getContext('2d'), img = ctx.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) { const v = hash(i % 256, (i / 256) | 0) * 255; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  HAIR = new THREE.CanvasTexture(c); HAIR.wrapS = HAIR.wrapT = THREE.RepeatWrapping;
  const w = document.createElement('canvas'); w.width = w.height = 2; const wc = w.getContext('2d'); wc.fillStyle = '#fff'; wc.fillRect(0, 0, 2, 2);
  WHITE = new THREE.CanvasTexture(w);
}

// ---------------------------------------------------------------- coats
const COAT = {
  tabby: { base: [0.52, 0.45, 0.35], dark: [0.085, 0.07, 0.055], belly: [0.72, 0.63, 0.5], muzzle: [0.93, 0.9, 0.85], bridge: [0.63, 0.46, 0.31], pale: [0.74, 0.66, 0.52], rough: 0.85, ear: 0x6a5846, earIn: 0xc59c8c, nose: 0xc77f74, n: 13, cut: 0.3 },
  ginger: { base: [0.83, 0.53, 0.24], dark: [0.64, 0.35, 0.13], belly: [0.93, 0.77, 0.55], muzzle: [0.96, 0.91, 0.83], bridge: [0.82, 0.5, 0.27], pale: [0.92, 0.71, 0.46], rough: 0.85, ear: 0xb5682e, earIn: 0xe2a488, nose: 0xcb8068, n: 14, cut: 0.15 },
};
const BLACK = [0.062, 0.062, 0.07], WHITEF = [0.95, 0.94, 0.92];

// striped coats: u goes round the body (0 = spine), v along it
function stripedBody(c, kind) {
  return (u, v, o) => {
    const th = u * 6.2832, dors = Math.cos(th);
    mix3(c.belly, c.base, sstep(-0.95, -0.25, dors), o);
    let s = Math.sin(v * c.n * 6.2832 + 1.4 * Math.sin(th * 2 + v * 7) + 3.6 * (pn(u * 5, v * 6, 5) - 0.5));
    s = sstep(c.cut, c.cut + 0.4, s) * (0.35 + 0.65 * sstep(0.3, 0.5, pn(u * 7 + 3, v * 11, 7))); // narrow, broken stripes
    if (kind === 'body') { s *= sstep(-0.9, -0.3, dors); s = Math.max(s, sstep(0.9, 0.975, dors)); }
    if (kind === 'tail') s = Math.max(s, sstep(0.86, 0.93, v));
    mix3(o, c.dark, s * 0.94, o);
    ticking(u, v, o);
  };
}
function tuxedoBody(kind) {
  return (u, v, o) => {
    const th = u * 6.2832, away = Math.abs(th - Math.PI); // 0 on the belly line
    let w = 0;
    if (kind === 'body') {
      const half = 0.55 + 0.45 * sstep(0.12, 0.4, v) + 0.75 * sstep(0.62, 0.85, v) + 0.6 * sstep(0.9, 1, v);
      w = sstep(-0.12, 0.12, half + 0.5 * (pn(u * 7, v * 7, 7) - 0.5) - away);
    } else if (kind === 'front') w = 1;
    else if (kind === 'hind') w = sstep(0.5, 0.62, v + 0.2 * (pn(u * 6, v * 5, 6) - 0.5));
    mix3(BLACK, WHITEF, w, o);
    ticking(u, v, o, 0.22 + 0.1 * w);
  };
}
// head: d = direction from the centre of the skull (x forward, y up, z side)
function headDir(u, v, d) { const t = (1 - v) * Math.PI, f = u * 6.2832, s = Math.sin(t); d[0] = -s * Math.cos(f); d[1] = Math.cos(t); d[2] = -s * Math.sin(f); }
const ang = (d, x, y, z) => { const l = Math.hypot(x, y, z); return Math.acos(Math.max(-1, Math.min(1, (d[0] * x + d[1] * y + d[2] * z) / l))); };
const EYE = [0.86, 0.15, 0.42];
function stripedHead(c, eyesClosed) {
  const d = [0, 0, 0];
  return (u, v, o) => {
    headDir(u, v, d);
    const az = Math.atan2(Math.abs(d[2]), d[0]), el = Math.asin(d[1]);
    o[0] = c.base[0]; o[1] = c.base[1]; o[2] = c.base[2];
    // lines over the forehead and down the nape, bars on the cheeks
    let s = sstep(0.25, 0.7, Math.sin(Math.abs(d[2]) * 40 + 1.2 + 1.5 * (pn(u * 9, v * 9, 9) - 0.5))) * sstep(0.2, 0.45, d[1]);
    s = Math.max(s, sstep(0.3, 0.7, Math.sin((el * 1.3 + az * 0.9) * 13)) * sstep(0.55, 0.9, az) * sstep(0.3, 0.0, d[1]) * sstep(-0.75, -0.4, d[1]));
    mix3(o, c.dark, s * 0.92, o);
    // pale spectacles, liner, bridge of the nose, white muzzle and chin
    const ae = ang(d, EYE[0], EYE[1], Math.sign(d[2] || 1) * EYE[2]);
    mix3(o, c.pale, sstep(0.42, 0.27, ae) * 0.8, o);
    mix3(o, c.bridge, sstep(0.3, 0.14, az) * sstep(-0.3, -0.1, el) * sstep(0.6, 0.35, el), o);
    mix3(o, c.muzzle, sstep(0.62, 0.36, ang(d, 0.8, -0.6, 0)), o);
    mix3(o, c.dark, sstep(0.27, 0.235, ae) * 0.95, o);
    if (eyesClosed) { mix3(o, c.base, sstep(0.215, 0.19, ae), o); mix3(o, c.dark, sstep(0.2, 0.17, ae) * sstep(0.035, 0.012, Math.abs(d[1] - EYE[1] + 0.03)) * 0.9, o); }
    ticking(u * 0.6, v * 3, o, 0.25);
  };
}
function tuxedoHead() {
  const d = [0, 0, 0];
  return (u, v, o) => {
    headDir(u, v, d);
    const az = Math.atan2(Math.abs(d[2]), d[0]), el = Math.asin(d[1]);
    // white blaze: a point between the eyes that opens over the muzzle, chin and throat
    const half = el > 0.6 ? 0 : el > 0.15 ? 0.17 * (0.6 - el) / 0.45 : el > -0.2 ? 0.17 + 0.6 * (0.15 - el) / 0.35 : 0.77 + 1.4 * Math.min(1, (-0.2 - el) / 0.6);
    const w = sstep(-0.05, 0.05, half + 0.08 * (pn(u * 14, v * 14, 14) - 0.5) - az);
    mix3(BLACK, WHITEF, w, o);
    const ae = ang(d, EYE[0], EYE[1], Math.sign(d[2] || 1) * EYE[2]);
    mix3(o, [0.2, 0.19, 0.2], sstep(0.2, 0.17, ae) * sstep(0.03, 0.01, Math.abs(d[1] - EYE[1] + 0.03)), o); // closed lids
    ticking(u * 0.6, v * 3, o, 0.2);
  };
}

// ---------------------------------------------------------------- geometry
function gridIndex(rows, cols, flip) {
  const idx = [];
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols; j++) {
    const a = i * (cols + 1) + j, b = a + 1, c = a + cols + 1, d = c + 1;
    if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  return idx;
}
function weldSeam(geo, rows, cols) {
  const n = geo.attributes.normal;
  for (let i = 0; i < rows; i++) {
    const a = i * (cols + 1), b = a + cols;
    const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
  }
}
const crom = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function sample(ctrl, s, o) {
  const n = ctrl.length - 1, f = Math.min(n - 1e-6, Math.max(0, s * n)), i = Math.floor(f), t = f - i;
  const a = ctrl[Math.max(0, i - 1)], b = ctrl[i], c = ctrl[i + 1], d = ctrl[Math.min(n, i + 2)];
  for (let k = 0; k < 6; k++) o[k] = crom(a[k], b[k], c[k], d[k], t);
  return o;
}
// A tube swept along control points [x, y, z, rSide, rBack, rBelly]; "up" picks where the back is.
class Loft {
  constructor(nR, nS) {
    this.nR = nR; this.nS = nS;
    const n = nR * (nS + 1);
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < nR; i++) for (let j = 0; j <= nS; j++) { uv[(i * (nS + 1) + j) * 2] = j / nS; uv[(i * (nS + 1) + j) * 2 + 1] = i / (nR - 1); }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.geo.setIndex(gridIndex(nR, nS, true));
  }
  set(ctrl, up0 = [0, 1, 0], capA = 0.12, capB = 0.12) {
    const { nR, nS, pos } = this, q = [0, 0, 0, 0, 0, 0], qa = [0, 0, 0, 0, 0, 0], qb = [0, 0, 0, 0, 0, 0];
    const T = V(0, 0, 0), up = V(up0[0], up0[1], up0[2]), side = V(0, 0, 1), tmp = V(0, 0, 0);
    for (let i = 0; i < nR; i++) {
      const s = i / (nR - 1);
      sample(ctrl, s, q); sample(ctrl, Math.max(0, s - 0.01), qa); sample(ctrl, Math.min(1, s + 0.01), qb);
      T.set(qb[0] - qa[0], qb[1] - qa[1], qb[2] - qa[2]).normalize();
      tmp.crossVectors(T, up);
      if (tmp.lengthSq() > 1e-6) side.copy(tmp).normalize();
      up.crossVectors(side, T).normalize();
      let k = 1;
      if (capA && s < capA) k = Math.sqrt(Math.max(0, 1 - (1 - s / capA) ** 2));
      if (capB && s > 1 - capB) k = Math.sqrt(Math.max(0, 1 - (1 - (1 - s) / capB) ** 2));
      const rS = Math.max(0.0004, q[3] * k), rU = Math.max(0.0004, q[4] * k), rD = Math.max(0.0004, q[5] * k);
      for (let j = 0; j <= nS; j++) {
        const th = (j / nS) * 6.2832, c = Math.cos(th), sn = Math.sin(th), ru = c >= 0 ? rU : rD, o = (i * (nS + 1) + j) * 3;
        pos[o] = q[0] + up.x * c * ru + side.x * sn * rS;
        pos[o + 1] = q[1] + up.y * c * ru + side.y * sn * rS;
        pos[o + 2] = q[2] + up.z * c * ru + side.z * sn * rS;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
    weldSeam(this.geo, nR, nS);
    this.geo.attributes.normal.needsUpdate = true;
    this.geo.computeBoundingSphere();
  }
}

// base skin + a few alpha-tested shells pushed out along the normals = short fur
function furred(geo, map, o) {
  shared();
  const base = new THREE.MeshStandardMaterial({ map, roughness: o.rough, color: new THREE.Color().setScalar(0.66) });
  const mesh = new THREE.Mesh(geo, base);
  mesh.castShadow = true; mesh.receiveShadow = true;
  const n = 5, hair = HAIR.clone(); hair.repeat.set(o.rep[0], o.rep[1]); hair.needsUpdate = true;
  for (let k = 1; k <= n; k++) {
    const m = new THREE.MeshStandardMaterial({ map, roughness: o.rough, alphaMap: hair, alphaTest: 0.3 + 0.52 * (k / n),
      displacementMap: WHITE, displacementScale: 0, displacementBias: (o.len * k) / n, color: new THREE.Color().setScalar(0.66 + 0.34 * (k / n)) });
    m.userData.noAO = true;
    const sh = new THREE.Mesh(geo, m);
    sh.receiveShadow = true; sh.userData.shell = true;
    mesh.add(sh);
  }
  return mesh;
}

// ---------------------------------------------------------------- head
const bump = (d, x, y, z, amp, w) => { const a = ang(d, x, y, z); return amp * Math.exp(-(a * a) / (2 * w * w)); };
function skullR(d, cheek) {
  const az = Math.abs(d[2]);
  let r = 1 / Math.sqrt((d[0] / 0.05) ** 2 + (d[1] / 0.043) ** 2 + (d[2] / 0.05) ** 2);
  r += bump(d, 0.88, -0.47, 0, 0.02, 0.42) + bump(d, 0.8, -0.42, az > 0 ? 0.42 * Math.sign(d[2]) : 0, 0.005, 0.25);
  r += bump(d, 0.62, -0.78, 0, 0.004, 0.3) + bump(d, 0.25, -0.45, 0.86 * Math.sign(d[2] || 1), cheek, 0.45);
  r += bump(d, 0.6, 0.8, 0, 0.003, 0.5) + bump(d, -1, 0.1, 0, 0.004, 0.7);
  r -= bump(d, EYE[0], EYE[1], EYE[2] * Math.sign(d[2] || 1), 0.0025, 0.2);
  return r;
}
function eyeTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#1a140e'; x.fillRect(0, 0, 128, 64);
  x.save(); x.translate(64, 32); x.scale(1, 1);
  const g = x.createRadialGradient(0, 0, 2, 0, 0, 18);
  g.addColorStop(0, '#d3dc8e'); g.addColorStop(0.55, '#a5c275'); g.addColorStop(0.9, '#5f8a55'); g.addColorStop(1, '#1b1a14');
  x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, 18, 18, 0, 0, 6.2832); x.fill();
  x.fillStyle = '#050505'; x.beginPath(); x.ellipse(0, 0, 3.4, 12, 0, 0, 6.2832); x.fill();
  x.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeHead(o) {
  const g = new THREE.Group(), nU = 48, nV = 30, d = [0, 0, 0];
  const pos = new Float32Array((nV + 1) * (nU + 1) * 3), uv = new Float32Array((nV + 1) * (nU + 1) * 2);
  for (let i = 0; i <= nV; i++) for (let j = 0; j <= nU; j++) {
    const u = j / nU, v = i / nV, k = i * (nU + 1) + j;
    headDir(u, v, d);
    const r = skullR(d, o.cheek);
    pos[k * 3] = d[0] * r; pos[k * 3 + 1] = d[1] * r; pos[k * 3 + 2] = d[2] * r; uv[k * 2] = u; uv[k * 2 + 1] = v;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(gridIndex(nV + 1, nU, false));
  geo.computeVertexNormals(); weldSeam(geo, nV + 1, nU);
  g.add(furred(geo, paint(512, 256, o.paint), { rough: o.rough, rep: [26, 13], len: 0.004 }));
  const at = (x, y, z, k = 1) => { const l = Math.hypot(x, y, z); d[0] = x / l; d[1] = y / l; d[2] = z / l; const r = skullR(d, o.cheek) * k; return V(d[0] * r, d[1] * r, d[2] * r); };
  // ears: half-cone shells, a pink lining inside
  const earGeo = new THREE.CylinderGeometry(0.004, 0.03, 0.043, 14, 3, true, Math.PI, Math.PI);
  earGeo.translate(0, 0.0215, 0); earGeo.scale(1.08, 1, 0.55);
  const earOut = new THREE.MeshStandardMaterial({ color: o.ear, roughness: 0.9, side: THREE.DoubleSide });
  const earIn = new THREE.MeshStandardMaterial({ color: o.earIn, roughness: 0.8, side: THREE.BackSide });
  g.userData.ears = [];
  for (const sgn of [-1, 1]) {
    const e = new THREE.Group();
    const m1 = new THREE.Mesh(earGeo, earOut), m2 = new THREE.Mesh(earGeo, earIn);
    m2.scale.set(0.9, 0.93, 0.9); m1.castShadow = true;
    e.add(m1, m2);
    e.position.copy(at(-0.12, 0.72, 0.66 * sgn, 0.86));
    e.quaternion.setFromUnitVectors(V(0, 1, 0), V(-0.12, 0.86, 0.5 * sgn).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -0.5 * sgn));
    e.userData.q0 = e.quaternion.clone();
    g.add(e); g.userData.ears.push(e);
  }
  // nose leather
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: o.nose, roughness: 0.45 }));
  nose.scale.set(0.0055, 0.0045, 0.0075); nose.position.copy(at(0.97, -0.24, 0, 0.985)); g.add(nose);
  // eyes (open ones only)
  if (o.eyes) {
    const et = eyeTexture(), em = new THREE.MeshStandardMaterial({ map: et, roughness: 0.06, emissive: 0xffffff, emissiveMap: et, emissiveIntensity: 0.12 });
    for (const sgn of [-1, 1]) {
      const dir = V(EYE[0], EYE[1], EYE[2] * sgn).normalize();
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 20, 14), em);
      e.position.copy(at(dir.x, dir.y, dir.z)).addScaledVector(dir, -0.0086);
      e.quaternion.setFromUnitVectors(V(1, 0, 0), dir);
      g.add(e);
    }
  }
  // whiskers
  const wp = [];
  for (const sgn of [-1, 1]) for (let i = 0; i < 7; i++) {
    const a = at(0.86, -0.34 - 0.05 * (i % 3), (0.26 + 0.03 * (i % 2)) * sgn, 1.02);
    const b = a.clone().add(V(0.012 - 0.01 * (i % 3), 0.03 - 0.014 * i + 0.02 * (i % 2), 0.072 * sgn));
    wp.push(a.x, a.y, a.z, b.x, b.y, b.z);
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
  g.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0xf3efe6, transparent: true, opacity: 0.8 })));
  return g;
}
// put the head at c, nose along f, crown along u
function poseHead(h, c, f, u) {
  const F = V(f[0], f[1], f[2]).normalize(), U = V(u[0], u[1], u[2]);
  const S = new THREE.Vector3().crossVectors(F, U).normalize(); U.crossVectors(S, F).normalize();
  h.matrixAutoUpdate = true;
  h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(F, U, S));
  h.position.set(c[0], c[1], c[2]);
}

// ---------------------------------------------------------------- a cat = lofted parts + a head
function part(group, ctrl, map, o) {
  const L = new Loft(o.rings || 26, o.segs || 14);
  L.set(ctrl, o.up, o.capA, o.capB);
  const m = furred(L.geo, map, { rough: o.rough, rep: o.rep || [8, 10], len: o.len || 0.005 });
  group.add(m);
  return { L, ctrl, o };
}
const setShells = (g, on) => g.traverse((m) => { if (m.userData.shell) m.visible = on; });

// ---- 1. the brown tabby, eating from a bowl without a pause
function tabbyEating() {
  const g = new THREE.Group(), c = COAT.tabby;
  const body = stripedBody(c, 'body'), leg = paint(128, 128, stripedBody({ ...c, n: 5 }, 'leg')), tailT = paint(128, 256, stripedBody({ ...c, n: 8 }, 'tail'));
  const torsoC = [
    [-0.215, 0.105, 0, 0.05, 0.05, 0.05], [-0.15, 0.125, 0, 0.088, 0.078, 0.09], [-0.03, 0.128, 0, 0.1, 0.08, 0.098],
    [0.09, 0.13, 0, 0.086, 0.075, 0.088], [0.155, 0.135, 0, 0.068, 0.06, 0.07], [0.205, 0.128, 0, 0.05, 0.047, 0.052], [0.25, 0.108, 0, 0.04, 0.04, 0.042],
  ];
  const torso = part(g, torsoC.map((r) => r.slice()), paint(512, 512, body), { rings: 40, segs: 24, rough: c.rough, rep: [5, 5], len: 0.007, capA: 0.1, capB: 0 });
  for (const s of [-1, 1]) {
    part(g, [[0.12, 0.1, 0.05 * s, 0.034, 0.036, 0.036], [0.08, 0.045, 0.068 * s, 0.028, 0.03, 0.03], [0.145, 0.022, 0.06 * s, 0.02, 0.02, 0.02], [0.19, 0.016, 0.055 * s, 0.023, 0.016, 0.016]], leg, { up: [1, 0, 0], rough: c.rough, rep: [3, 4], capA: 0, capB: 0.25 });
    part(g, [[-0.15, 0.11, 0.055 * s, 0.045, 0.06, 0.06], [-0.05, 0.065, 0.095 * s, 0.036, 0.055, 0.055], [-0.115, 0.03, 0.1 * s, 0.022, 0.026, 0.026], [-0.02, 0.016, 0.092 * s, 0.022, 0.016, 0.016]], leg, { up: [0, 1, 0], rough: c.rough, rep: [3, 5], capA: 0.1, capB: 0.2 });
  }
  const tailC = [[-0.2, 0.1, 0, 0.022, 0.022, 0.022], [-0.27, 0.04, 0.005, 0.02, 0.02, 0.02], [-0.33, 0.02, 0.05, 0.019, 0.019, 0.019], [-0.365, 0.019, 0.13, 0.017, 0.017, 0.017], [-0.335, 0.018, 0.21, 0.015, 0.015, 0.015]];
  const tail = part(g, tailC.map((r) => r.slice()), tailT, { rings: 22, segs: 10, rough: c.rough, rep: [2, 7], capA: 0, capB: 0.12 });
  const head = makeHead({ paint: stripedHead(c, false), cheek: 0.009, rough: c.rough, ear: c.ear, earIn: c.earIn, nose: c.nose, eyes: true });
  g.add(head);
  // turquoise collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.057, 0.0055, 8, 28), new THREE.MeshStandardMaterial({ color: 0x29a9b4, roughness: 0.7 }));
  collar.position.set(0.19, 0.133, 0); collar.quaternion.setFromUnitVectors(V(0, 0, 1), V(0.9, -0.25, 0).normalize()); collar.castShadow = true; g.add(collar);
  // bowl with kibble
  const prof = [[0.0, 0.004], [0.05, 0.004], [0.066, 0.012], [0.072, 0.042], [0.069, 0.044], [0.062, 0.02], [0.046, 0.012], [0, 0.012]].map((p) => new THREE.Vector2(p[0], p[1]));
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.25, side: THREE.DoubleSide }));
  bowl.position.set(0.335, 0, 0); bowl.castShadow = true; bowl.receiveShadow = true; g.add(bowl);
  const kib = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.0055, 0), new THREE.MeshStandardMaterial({ color: 0x7a4f2a, roughness: 0.9, flatShading: true }), 70);
  const mt = new THREE.Matrix4();
  for (let i = 0; i < 70; i++) { const r = 0.05 * Math.sqrt(hash(i, 3)), a = hash(i, 7) * 6.2832; mt.makeRotationFromEuler(new THREE.Euler(hash(i, 1) * 6, hash(i, 2) * 6, 0)); mt.setPosition(0.335 + r * Math.cos(a), 0.016 + 0.012 * hash(i, 9) * (1 - r / 0.05), r * Math.sin(a)); kib.setMatrixAt(i, mt); }
  kib.receiveShadow = true; g.add(kib);

  const f0 = [0.5, -0.87, 0], hc = [0.262, 0.1, 0];
  const update = (t) => {
    // quick nibbles, and every few seconds a short lift of the head to swallow
    const cyc = (t % 6.5) / 6.5, lift = sstep(0.8, 0.86, cyc) * sstep(1.0, 0.94, cyc);
    const nib = Math.sin(t * 20) * 0.5 + Math.sin(t * 13.1) * 0.5;
    const dx = -0.006 * lift, dy = 0.022 * lift + 0.003 * nib * (1 - lift), pitch = 0.3 * lift + 0.05 * nib * (1 - lift);
    poseHead(head, [hc[0] + dx, hc[1] + dy, hc[2] + 0.004 * Math.sin(t * 1.7)], [f0[0] + pitch * 0.87, f0[1] + pitch * 0.5, 0.04 * Math.sin(t * 1.7)], [0.87, 0.5, 0]);
    for (const [i, w] of [[5, 0.35], [6, 1]]) { torso.ctrl[i][0] = torsoC[i][0] + dx * w; torso.ctrl[i][1] = torsoC[i][1] + dy * w; }
    torso.L.set(torso.ctrl, [0, 1, 0], 0.1, 0);
    const sw = Math.sin(t * 1.3) * 0.5 + Math.sin(t * 2.9) * 0.2;
    tail.ctrl[3][2] = tailC[3][2] + 0.012 * sw; tail.ctrl[4][2] = tailC[4][2] + 0.03 * sw; tail.ctrl[4][0] = tailC[4][0] + 0.03 * sw; tail.ctrl[4][1] = tailC[4][1] + 0.012 * Math.max(0, sw);
    tail.L.set(tail.ctrl, [0, 1, 0], 0, 0.12);
  };
  update(0);
  return { g, update };
}

// ---- 2. the tuxedo, flat on his back on the sofa with a paw in the air
function tuxedoOnBack() {
  const g = new THREE.Group(), rough = 0.6;
  const front = paint(128, 128, tuxedoBody('front')), hind = paint(128, 128, tuxedoBody('hind')), blackT = paint(128, 128, tuxedoBody('tail'));
  const down = [0, -1, 0]; // the back lies on the cushion
  const torsoC = [
    [-0.225, 0.06, 0, 0.045, 0.045, 0.05], [-0.15, 0.07, 0.005, 0.083, 0.062, 0.068], [-0.02, 0.074, 0.012, 0.092, 0.066, 0.074],
    [0.1, 0.072, 0.006, 0.08, 0.062, 0.07], [0.175, 0.062, 0, 0.052, 0.05, 0.052], [0.225, 0.055, 0, 0.04, 0.04, 0.04],
  ];
  const torso = part(g, torsoC.map((r) => r.slice()), paint(512, 512, tuxedoBody('body')), { rings: 40, segs: 24, up: down, rough, rep: [5, 5], len: 0.006, capA: 0.1, capB: 0 });
  // right fore leg straight up, the wrist flopped; left fore leg folded over the chest
  const armC = [[0.115, 0.095, -0.05, 0.034, 0.034, 0.034], [0.105, 0.19, -0.056, 0.024, 0.024, 0.024], [0.108, 0.275, -0.052, 0.019, 0.019, 0.019], [0.132, 0.305, -0.05, 0.022, 0.017, 0.017], [0.158, 0.296, -0.048, 0.022, 0.016, 0.016]];
  const arm = part(g, armC.map((r) => r.slice()), front, { up: [1, 0, 0], rings: 22, rough, rep: [3, 6], capA: 0, capB: 0.16 });
  part(g, [[0.115, 0.095, 0.05, 0.034, 0.034, 0.034], [0.135, 0.165, 0.07, 0.024, 0.024, 0.024], [0.17, 0.175, 0.062, 0.02, 0.02, 0.02], [0.2, 0.15, 0.055, 0.022, 0.017, 0.017]], front, { up: [1, 0, 0], rough, rep: [3, 4], capA: 0, capB: 0.2 });
  for (const s of [-1, 1]) part(g, [[-0.15, 0.085, 0.05 * s, 0.045, 0.05, 0.05], [-0.1, 0.155, 0.105 * s, 0.034, 0.04, 0.04], [-0.175, 0.15, 0.125 * s, 0.021, 0.022, 0.022], [-0.235, 0.175, 0.118 * s, 0.022, 0.016, 0.016]], hind, { up: [1, 0, 0], rough, rep: [3, 5], capA: 0.08, capB: 0.2 });
  const tailC = [[-0.215, 0.05, 0, 0.02, 0.02, 0.02], [-0.3, 0.022, 0.015, 0.019, 0.019, 0.019], [-0.38, 0.02, 0.06, 0.017, 0.017, 0.017], [-0.45, 0.019, 0.05, 0.015, 0.015, 0.015]];
  const tail = part(g, tailC.map((r) => r.slice()), blackT, { rings: 20, segs: 10, rough, rep: [2, 7], capA: 0, capB: 0.12 });
  const head = makeHead({ paint: tuxedoHead(), cheek: 0.005, rough, ear: 0x121214, earIn: 0x5e4646, nose: 0xe0a7a6, eyes: false });
  poseHead(head, [0.262, 0.05, 0.004], [0.5, 0.86, 0.06], [0.86, -0.5, 0]);
  g.add(head);
  // toe beans on the raised paw
  const bean = new THREE.MeshStandardMaterial({ color: 0xe3a3a8, roughness: 0.6 });
  for (const [x, y, z, r] of [[0.15, 0.284, -0.048, 0.007], [0.166, 0.287, -0.058, 0.0042], [0.17, 0.288, -0.05, 0.0042], [0.168, 0.288, -0.041, 0.0042]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), bean); b.position.set(x, y, z); b.scale.y = 0.6; g.add(b); }
  const update = (t) => {
    const br = Math.sin(t * 2.1);
    for (const i of [1, 2, 3]) { torso.ctrl[i][5] = torsoC[i][5] * (1 + 0.04 * br); torso.ctrl[i][3] = torsoC[i][3] * (1 + 0.012 * br); }
    torso.L.set(torso.ctrl, down, 0.1, 0);
    const tw = Math.pow(Math.max(0, Math.sin(t * 0.9)), 14) * Math.sin(t * 17) * 0.006; // the odd dream twitch
    for (const i of [2, 3, 4]) arm.ctrl[i][0] = armC[i][0] + tw * (i - 1);
    arm.L.set(arm.ctrl, [1, 0, 0], 0, 0.16);
    const sw = Math.sin(t * 0.8) * Math.sin(t * 0.23);
    tail.ctrl[3][2] = tailC[3][2] + 0.035 * sw; tail.ctrl[2][2] = tailC[2][2] + 0.01 * sw;
    tail.L.set(tail.ctrl, [0, 1, 0], 0, 0.12);
  };
  update(0);
  return { g, update };
}

// ---- 3. the ginger, asleep in a tight curl on the rocking chair
function gingerCurled() {
  const g = new THREE.Group(), c = COAT.ginger, R = 0.105, y0 = 0.05;
  const at = (deg, r, y) => { const a = (deg * Math.PI) / 180; return [r * Math.cos(a), y, r * Math.sin(a)]; };
  const row = (deg, r, y, rs, ru, rd) => [...at(deg, r, y), rs, ru, rd];
  const torsoC = [row(-4, R, 0.04, 0.045, 0.04, 0.038), row(30, R, y0, 0.075, 0.062, 0.049), row(85, R + 0.004, y0 + 0.003, 0.08, 0.068, 0.052), row(145, R, y0 + 0.002, 0.074, 0.064, 0.05), row(200, R - 0.004, y0 - 0.003, 0.062, 0.055, 0.046), row(238, R - 0.008, 0.042, 0.046, 0.044, 0.04), row(258, R - 0.01, 0.04, 0.036, 0.036, 0.036)];
  const torso = part(g, torsoC.map((r) => r.slice()), paint(512, 512, stripedBody(c, 'body')), { rings: 44, segs: 22, rough: c.rough, rep: [5, 6], len: 0.007, capA: 0.08, capB: 0 });
  const leg = paint(128, 128, stripedBody({ ...c, n: 5 }, 'leg'));
  // a hind foot and a fore paw tucked into the middle of the curl
  part(g, [row(20, 0.06, 0.03, 0.03, 0.03, 0.028), row(350, 0.05, 0.024, 0.024, 0.022, 0.022), row(318, 0.062, 0.02, 0.022, 0.017, 0.017)], leg, { rough: c.rough, rep: [3, 4], capA: 0.15, capB: 0.2 });
  part(g, [row(205, 0.055, 0.03, 0.028, 0.028, 0.026), row(240, 0.04, 0.022, 0.022, 0.02, 0.02), row(280, 0.04, 0.018, 0.022, 0.016, 0.016)], leg, { rough: c.rough, rep: [3, 4], capA: 0.15, capB: 0.2 });
  // the tail wraps round the outside, its tip under the chin
  const tailC = [row(2, R + 0.03, 0.03, 0.021, 0.021, 0.021), row(-22, R + 0.062, 0.022, 0.02, 0.02, 0.02), row(-50, R + 0.066, 0.02, 0.019, 0.019, 0.019), row(-78, R + 0.058, 0.019, 0.017, 0.017, 0.017), row(-100, R + 0.045, 0.018, 0.015, 0.015, 0.015)];
  const tail = part(g, tailC.map((r) => r.slice()), paint(128, 256, stripedBody({ ...c, n: 8, dark: [0.7, 0.4, 0.16] }, 'leg')), { rings: 24, segs: 10, rough: c.rough, rep: [2, 7], capA: 0, capB: 0.12 });
  const head = makeHead({ paint: stripedHead(c, true), cheek: 0.011, rough: c.rough, ear: c.ear, earIn: c.earIn, nose: c.nose, eyes: false });
  const hp = at(276, R - 0.012, 0.047), ta = (276 * Math.PI) / 180;
  poseHead(head, hp, [-Math.sin(ta) - 0.25 * Math.cos(ta), -0.22, Math.cos(ta) - 0.25 * Math.sin(ta)], [0.2 * Math.cos(ta), 1, 0.2 * Math.sin(ta)]);
  g.add(head);
  const update = (t) => {
    const br = Math.sin(t * 1.7);
    for (const i of [1, 2, 3, 4]) { torso.ctrl[i][4] = torsoC[i][4] * (1 + 0.045 * br); torso.ctrl[i][3] = torsoC[i][3] * (1 + 0.015 * br); }
    torso.L.set(torso.ctrl, [0, 1, 0], 0.08, 0);
    const fl = Math.pow(Math.max(0, Math.sin(t * 0.37 + 1)), 30) * Math.sin(t * 24) * 0.25; // an ear flick now and then
    const e = head.userData.ears[1]; e.quaternion.copy(e.userData.q0).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), fl));
  };
  update(0);
  return { g, update };
}

// ---------------------------------------------------------------- placement in the house (plan x, y, height, facing)
export function buildCats(scene) {
  const cats = [];
  const place = (cat, x, y, z, yaw) => { cat.g.position.copy(P(x, y, z)); cat.g.rotation.y = yaw; cat.pos = cat.g.position; scene.add(cat.g); cats.push(cat); };
  // bowl against the wall in front of the fridge; the cat faces it from the open floor
  place(tabbyEating(), 1.668, 8.136, 0, Math.atan2(-0.86, -0.51));
  place(tuxedoOnBack(), 4.5, 1.44, 0.5, Math.PI);
  place(gingerCurled(), 2.804, 1.759, 0.42, 0.9);   // asleep on the rocking chair in the living room
  let last = -1;
  return (t, cam) => {
    for (const c of cats) {
      const d = c.pos.distanceTo(cam), near = d < 4.5;
      if (near !== c.near) { c.near = near; setShells(c.g, near); }
      if (d < 9) c.update(t);
    }
    last = t;
  };
}
