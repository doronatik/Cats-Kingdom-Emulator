// Small furniture / prop kit built on the geometry accumulator.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { P } from './geo.js';

function rngOf(x, y, z) {
  let s = (Math.imul((x * 1000) | 0, 73856093) ^ Math.imul((y * 1000) | 0, 19349663) ^ Math.imul((z * 1000) | 0, 83492791)) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A clump of leaves: many small alpha-tested cards scattered through an ellipsoid (plan coords, z up).
// The shading normals radiate from `shade` so the whole crown lights like one soft volume.
export function foliage(B, mat, c, rad, o = {}) {
  const r = rngOf(c[0], c[1], c[2]);
  const rm = Math.max(rad[0], rad[1], rad[2]);
  const size = o.size || Math.max(0.05, Math.min(1.15, rm * 0.8));
  const n = o.n || Math.round(Math.max(10, Math.min(60, (o.dense || 1) * 15 * (rm / size) * (rm / size) * 0.9)));
  const shade = o.shade || [c[0], c[1], c[2] - rad[2] * 0.4];
  const sc = P(shade[0], shade[1], shade[2]);
  const pos = [], nor = [], uv = [];
  const u = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3(), t = new THREE.Vector3();
  const UVS = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let i = 0; i < n; i++) {
    // direction on the ellipsoid (a bit fewer cards underneath), most cards near the surface
    let dz = r() * 2 - 1; if (dz < -0.45) dz = r() * 2 - 1;
    const a = r() * Math.PI * 2, rr = Math.sqrt(Math.max(0, 1 - dz * dz));
    d.set(Math.cos(a) * rr, Math.sin(a) * rr, dz);
    const f = i < n * 0.25 ? 0.25 + r() * 0.35 : 0.62 + r() * 0.4;
    const p = P(c[0] + d.x * rad[0] * f, c[1] + d.y * rad[1] * f, c[2] + d.z * rad[2] * f);
    // card plane: roughly facing outwards, tilted at random
    q.set(d.x + (r() - 0.5) * 1.5, d.z + (r() - 0.5) * 1.5 + 0.25, d.y + (r() - 0.5) * 1.5).normalize();
    t.set(r() - 0.5, r() - 0.5, r() - 0.5);
    u.crossVectors(q, t).normalize(); v.crossVectors(q, u);
    const h = size * 0.5 * (0.75 + r() * 0.5);
    const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sv]) => new THREE.Vector3(p.x + (u.x * su + v.x * sv) * h, p.y + (u.y * su + v.y * sv) * h, p.z + (u.z * su + v.z * sv) * h));
    const ns = cs.map((k) => { const m = k.clone().sub(sc).normalize(); m.y += 0.45; return m.normalize(); });
    // both windings, same normals: lit like a volume from either side
    for (const tri of [[0, 1, 2], [0, 2, 3], [2, 1, 0], [3, 2, 0]]) for (const k of tri) {
      pos.push(cs[k].x, cs[k].y, cs[k].z); nor.push(ns[k].x, ns[k].y, ns[k].z); uv.push(UVS[k][0], UVS[k][1]);
    }
  }
  B.raw(mat, pos, nor, uv);
}

// ---- soft shapes
function cushionGeo(w, d, h, o = {}) {
  const n = o.n || 12, p = o.p ?? 2.5, pinch = o.pinch ?? 0.04, crown = o.crown ?? 0, N = n + 1;
  const pos = [], idx = [];
  const e = (s) => Math.sin((s * Math.PI) / 2);
  for (const side of [1, -1]) for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const u = e(-1 + (2 * i) / n), v = e(-1 + (2 * j) / n);
    const t = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), p)), 1 / p) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), p)), 1 / p);
    let y = side * (h / 2) * t;
    if (side > 0) y += crown * (1 - u * u) * (1 - v * v);
    pos.push((w / 2) * u * (1 - pinch * (1 - v * v)), y, (d / 2) * v * (1 - pinch * (1 - u * u)));
  }
  const top = (i, j) => j * N + i, bot = (i, j) => (i === 0 || j === 0 || i === n || j === n ? top(i, j) : N * N + j * N + i);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    idx.push(top(i, j), top(i, j + 1), top(i + 1, j), top(i, j + 1), top(i + 1, j + 1), top(i + 1, j));
    idx.push(bot(i, j), bot(i + 1, j), bot(i, j + 1), bot(i, j + 1), bot(i + 1, j), bot(i + 1, j + 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function drapeGeo(w, len, drop, o = {}) {
  const r = Math.min(o.r ?? 0.05, drop * 0.9), amp = o.amp ?? 0.01, foot = o.foot ?? false, nx = o.nx || 30, nz = o.nz || 30;
  const R = rngOf(o.seed || 1, w, len);
  const waves = []; for (let i = 0; i < 7; i++) waves.push([(R() - 0.5) * 16, (R() - 0.5) * 16, R() * 6.28, 0.4 + R()]);
  const wr = (x, z) => { let s = 0; for (const [kx, kz, ph, a] of waves) s += a * Math.sin(kx * x + kz * z + ph); return s / 5; };
  const q = (Math.PI * r) / 2;
  const bend = (s, half) => {            // distance along the cloth from the centre line -> [position, fall, how far down the hang 0..1]
    const a = Math.abs(s) - (half - r), sg = Math.sign(s);
    if (a <= 0) return [s, 0, 0];
    if (a < q) return [sg * (half - r + r * Math.sin(a / r)), -r * (1 - Math.cos(a / r)), (0.25 * a) / q];
    return [sg * half, -r - (a - q), 0.25 + 0.75 * Math.min(1, (a - q) / Math.max(1e-3, drop - r))];
  };
  const S = w / 2 - r + q + drop - r, T0 = foot ? -(len / 2 - r + q + drop - r) : -len / 2;
  const pos = [], idx = [], N = nx + 1;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const s = -S + (2 * S * i) / nx, t = T0 + ((len / 2 - T0) * j) / nz;
    let [x, dy1, h1] = bend(s, w / 2), z = t, dy2 = 0, h2 = 0;
    if (foot && t < 0) [z, dy2, h2] = bend(t, len / 2);
    const hang = Math.max(h1, h2);
    let y = Math.max(-drop, dy1 + dy2) + amp * wr(x, z) * (1 - hang);
    x += Math.sign(s) * 0.011 * Math.sin(z * 17 + 1.3) * h1 + 0.006 * Math.sin(y * 40) * h2;
    z -= 0.011 * Math.sin(x * 17 + 0.4) * h2;
    pos.push(x, y, z);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * N + i, b = (j + 1) * N + i, c = j * N + i + 1, d = (j + 1) * N + i + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Local frame: build an object in its own coordinates (x right, y "depth", z up), place with yaw.
export function frame(B, ox, oy, oz = 0, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const tp = (x, y) => [ox + x * c - y * s, oy + x * s + y * c];
  const F = {
    tp, B, oz,
    // tapered limb between two local points [x, y, z]
    limb(mat, a, b, ra, rb, seg = 7) {
      const [ax, ay] = tp(a[0], a[1]), [bx, by] = tp(b[0], b[1]);
      const A = P(ax, ay, oz + a[2]), Bp = P(bx, by, oz + b[2]);
      const len = A.distanceTo(Bp);
      const g = new THREE.CylinderGeometry(rb, ra, len, seg, 1);
      const m = new THREE.Matrix4().compose(A.clone().add(Bp).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bp.clone().sub(A).normalize()), new THREE.Vector3(1, 1, 1));
      B.mesh(mat, g, m, false);
      g.dispose();
    },
    // leaves in an ellipsoid around a local point
    leaves(mat, x, y, z, rx, ry, rz, o) {
      const [cx, cy] = tp(x, y);
      const sh = o && o.shade ? [...tp(o.shade[0], o.shade[1]), oz + o.shade[2]] : undefined;
      foliage(B, mat, [cx, cy, oz + z], [rx, ry, rz], { ...o, shade: sh });
    },
    box(mat, x0, x1, y0, y1, z0, z1) {
      const [cx, cy] = tp((x0 + x1) / 2, (y0 + y1) / 2);
      B.obox(cx, cy, Math.abs(x1 - x0), Math.abs(y1 - y0), oz + z0, oz + z1, yaw, mat);
    },
    rbox(mat, x0, x1, y0, y1, z0, z1, r = 0.04, seg = 3) {
      const w = Math.abs(x1 - x0), d = Math.abs(y1 - y0), h = Math.abs(z1 - z0);
      const g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, d / 2.01, h / 2.01));
      const [cx, cy] = tp((x0 + x1) / 2, (y0 + y1) / 2);
      B.put(mat, g, cx, cy, oz + (z0 + z1) / 2, yaw, 1, 1, 1, true);
      g.dispose();
    },
    // solid of revolution; prof = [[radius, height], ...] from the bottom up
    lathe(mat, prof, x = 0, y = 0, z = 0, seg = 24) {
      const g = new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(Math.max(r, 1e-4), h)), seg);
      F.geo(mat, g, x, y, z, 0, 1, 1, 1, true); g.dispose();
    },
    // round rod through local points [x, y, z]; bends are smoothed
    tube(mat, pts, r = 0.01, seg = 8, straight = false) {
      const v = pts.map((p) => new THREE.Vector3(p[0], p[2], p[1]));
      const c = straight || v.length < 3 ? new THREE.CatmullRomCurve3(v, false, 'catmullrom', 0) : new THREE.CatmullRomCurve3(v, false, 'catmullrom', 0.5);
      const g = new THREE.TubeGeometry(c, Math.max(2, (v.length - 1) * (straight ? 1 : 6)), r, seg, false);
      F.geo(mat, g, 0, 0, 0, 0, 1, 1, 1, true); g.dispose();
    },
    // plan outline [[x, y], ...] (local) extruded from z0 to z1 with softened edges; o.lean tilts it back about its base
    extrude(mat, pts, z0, z1, o = {}) {
      const b = Math.min(o.bevel ?? 0.008, (z1 - z0) / 2.2);
      const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, -y)));
      const g = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0 - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: o.bevelSeg ?? 2, curveSegments: 4 });
      g.translate(0, 0, b); g.rotateX(-Math.PI / 2);
      if (o.lean) g.rotateX(o.lean);
      F.geo(mat, g, o.x || 0, o.y || 0, z0, o.yaw || 0, 1, 1, 1, true); g.dispose();
    },
    // upholstery: a w x d pad, h thick, centred on (x, y, z). o.p = how square the edges are (2.2 pillow .. 6 seat pad),
    // o.pinch draws the seams in between the corners, o.crown domes the top, o.lean stands it up leaning back (towards +y),
    // o.tilt just tips it, o.roll and o.yaw turn it.
    cushion(mat, x, y, z, w, d, h, o = {}) {
      const g = cushionGeo(w, d, h, o);
      if (o.lean !== undefined) g.rotateX(-(Math.PI / 2 - o.lean)); else if (o.tilt) g.rotateX(o.tilt);
      if (o.roll) g.rotateZ(o.roll);
      if (o.yaw) g.rotateY(-o.yaw);
      F.geo(mat, g, x, y, z, 0, 1, 1, 1, true); g.dispose();
    },
    // cloth laid over a w x len top whose surface is at height z: hangs `drop` over both long sides (and the -y end if o.foot)
    drape(mat, x, y, z, w, len, drop, o = {}) {
      const g = drapeGeo(w, len, drop, o);
      F.geo(mat, g, x, y, z, o.yaw || 0, 1, 1, 1, true); g.dispose();
    },
    cyl(mat, x, y, z0, z1, r, seg = 14, rTop) {
      const [cx, cy] = tp(x, y);
      B.cyl(mat, cx, cy, oz + z0, oz + z1, r, seg, rTop);
    },
    sphere(mat, x, y, z, r, sx = 1, sy = 1, sz = 1, detail = 12) {
      const g = new THREE.SphereGeometry(r, detail, Math.max(6, detail - 4));
      const [cx, cy] = tp(x, y);
      B.put(mat, g, cx, cy, oz + z, yaw, sx, sz, sy, true);
      g.dispose();
    },
    blob(mat, x, y, z, r, sx = 1, sy = 1, sz = 1) {
      if (mat.userData.foliage) { F.leaves(mat.userData.small || mat, x, y, z, r * sx * 1.1, r * sy * 1.1, r * sz * 1.1); return; }
      const g = new THREE.IcosahedronGeometry(r, 1);
      const [cx, cy] = tp(x, y);
      B.put(mat, g, cx, cy, oz + z, yaw + x * 3.1 + z, sx, sz, sy, true);
      g.dispose();
    },
    geo(mat, g, x, y, z, yawLocal = 0, sx = 1, sy = 1, sz = 1, worldUV = true) {
      const [cx, cy] = tp(x, y);
      B.put(mat, g, cx, cy, oz + z, yaw + yawLocal, sx, sy, sz, worldUV);
    },
    beam(mat, a, b, w, h) {
      const [ax, ay] = tp(a[0], a[1]), [bx, by] = tp(b[0], b[1]);
      B.beam(mat, [ax, ay, oz + a[2]], [bx, by, oz + b[2]], w, h);
    },
    collide(x0, x1, y0, y1, z0, z1) {
      const [cx, cy] = tp((x0 + x1) / 2, (y0 + y1) / 2);
      B.collideO(cx, cy, Math.abs(x1 - x0), Math.abs(y1 - y0), oz + z0, oz + z1, yaw);
    },
    picture(mat, x, y, z, w, h, nx, ny) {
      const [cx, cy] = tp(x, y);
      B.picture(mat, cx, cy, oz + z, w, h, nx * c - ny * s, nx * s + ny * c);
    },
    rug(mat, x0, x1, y0, y1, z = 0.012) {
      // axis aligned only when yaw is a multiple of 90deg; good enough for rugs
      const [ax, ay] = tp(x0, y0), [bx, by] = tp(x1, y1);
      B.rug(mat, Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by), oz + z);
    },
    sub(x, y, z = 0, yawLocal = 0) {
      const [cx, cy] = tp(x, y);
      return frame(B, cx, cy, oz + z, yaw + yawLocal);
    },
  };
  return F;
}

// ---- reusable pieces. Convention: object origin on the floor, "front" faces local -y.
export const isMetal = (m) => m.metalness > 0.3 || (m.color && m.color.r + m.color.g + m.color.b < 0.25 && !m.map);
// the upright-grain twin of a furniture timber, for tall side panels and legs
const upright = (M, m) => (m === M.fOak ? M.fOakV : m === M.fWoodLight ? M.fWoodLightV : m === M.fWoodDark ? M.fWoodDarkV : m === M.fWood ? M.fWoodV : m);

// Upholstered side chair: padded seat, curved raked back, splayed tapered legs (slim rods if the legs are metal).
export function chair(F, M, seat = M.fabricGrey, legs = M.woodLight) {
  const metal = isMetal(legs), r = metal ? 0.011 : 0.019, lm = upright(M, legs);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) F.limb(lm, [sx * 0.205, sy * 0.2, 0], [sx * 0.165, sy * 0.16, 0.435], r * 0.72, r, 8);
  if (metal) { for (const y of [-0.16, 0.16]) F.box(legs, -0.165, 0.165, y - 0.009, y + 0.009, 0.415, 0.433); for (const x of [-0.165, 0.165]) F.box(legs, x - 0.009, x + 0.009, -0.16, 0.16, 0.415, 0.433); }
  else { for (const y of [-0.17, 0.17]) F.box(legs, -0.16, 0.16, y - 0.011, y + 0.011, 0.375, 0.43); for (const x of [-0.17, 0.17]) F.box(legs, x - 0.011, x + 0.011, -0.16, 0.16, 0.375, 0.43); }
  F.box(metal ? legs : M.shadow, -0.2, 0.2, -0.2, 0.19, 0.43, 0.442);
  F.cushion(seat, 0, -0.005, 0.478, 0.45, 0.44, 0.075, { p: 5, pinch: 0.02, crown: 0.01 });
  // back: an arc of padded shell, leaning 9 degrees
  const R = 0.62, hw = 0.21, t = 0.045, am = Math.asin(hw / R), pts = [];
  for (let i = 0; i <= 8; i++) { const a = -am + (2 * am * i) / 8; pts.push([R * Math.sin(a), R * Math.cos(a) - R]); }
  for (let i = 8; i >= 0; i--) { const a = -am + (2 * am * i) / 8; pts.push([(R - t) * Math.sin(a), (R - t) * Math.cos(a) - R]); }
  F.extrude(seat, pts, 0.455, 0.93, { bevel: 0.016, bevelSeg: 3, lean: 0.15, y: 0.2 });
  F.collide(-0.22, 0.22, -0.22, 0.23, 0, 0.9);
}

export function stool(F, M) {
  F.lathe(M.steel, [[0.2, 0], [0.2, 0.012], [0.05, 0.03], [0.022, 0.06], [0.02, 0.66], [0.06, 0.68]], 0, 0, 0, 20);
  F.cushion(M.leather, 0, 0, 0.715, 0.36, 0.36, 0.07, { p: 3, pinch: 0 });
  F.collide(-0.17, 0.17, -0.17, 0.17, 0, 0.74);
}

export function table(F, M, w, d, h = 0.75, top = M.wood, legs = M.woodDark) {
  F.rbox(top, -w / 2, w / 2, -d / 2, d / 2, h - 0.035, h, 0.008, 2);
  const ix = w / 2 - 0.06, iy = d / 2 - 0.06, lm = upright(M, legs);
  for (const [x, y] of [[-ix, -iy], [ix, -iy], [-ix, iy], [ix, iy]]) F.limb(lm, [x * 1.03, y * 1.03, 0], [x, y, h - 0.035], 0.016, 0.024, 8);
  for (const y of [-iy, iy]) F.box(legs, -ix, ix, y - 0.01, y + 0.01, h - 0.1, h - 0.035);
  for (const x of [-ix, ix]) F.box(legs, x - 0.01, x + 0.01, -iy, iy, h - 0.1, h - 0.035);
  F.collide(-w / 2, w / 2, -d / 2, d / 2, 0, h);
}

// Sofa: plinth on turned feet, rolled arms, loose seat and back cushions, scatter cushions and a knitted throw.
export function sofa(F, M, w, fab = M.fabricGrey, cushions = [M.fabricMustard, M.fabricBlue]) {
  const d = 0.92, aw = 0.2;
  for (const [x, y] of [[-w / 2 + 0.09, -d / 2 + 0.09], [w / 2 - 0.09, -d / 2 + 0.09], [-w / 2 + 0.09, d / 2 - 0.09], [w / 2 - 0.09, d / 2 - 0.09]]) F.limb(M.woodDark, [x * 1.02, y * 1.04, 0], [x, y, 0.13], 0.014, 0.026, 10);
  F.rbox(fab, -w / 2 + 0.03, w / 2 - 0.03, -d / 2 + 0.025, d / 2 - 0.02, 0.12, 0.31, 0.04);
  F.rbox(fab, -w / 2 + 0.02, w / 2 - 0.02, d / 2 - 0.21, d / 2, 0.14, 0.8, 0.095);
  for (const s of [-1, 1]) F.rbox(fab, s * (w / 2 - aw), s * (w / 2), -d / 2, d / 2 - 0.03, 0.14, 0.61, 0.095);
  const n = Math.max(2, Math.round((w - 2 * aw) / 0.75)), cw = (w - 2 * aw) / n;
  for (let i = 0; i < n; i++) {
    const xc = -w / 2 + aw + (i + 0.5) * cw;
    F.cushion(fab, xc, -0.125, 0.385, cw - 0.006, d - 0.25, 0.17, { p: 5, pinch: 0.012, crown: 0.018 });
    F.cushion(fab, xc, d / 2 - 0.285, 0.665, cw - 0.03, 0.42, 0.19, { p: 3.2, pinch: 0.03, lean: 0.24, crown: 0.012 });
  }
  cushions.forEach((c, i) => {
    const s = i % 2 ? 1 : -1;
    F.cushion(c, s * (w / 2 - aw - 0.2), 0.02, 0.655, 0.42, 0.42, 0.14, { p: 2.2, pinch: 0.07, lean: 0.38, yaw: s * 0.5, roll: s * 0.08 });
  });
  if (w > 2.1) { // a throw folded over the right arm
    F.drape(M.knit, w / 2 - aw / 2, -0.12, 0.612, aw + 0.012, 0.42, 0.3, { r: 0.085, amp: 0.004, seed: 3, yaw: 0, nx: 26, nz: 10 });
  }
  F.collide(-w / 2, w / 2, -d / 2, d / 2, 0, 0.8);
}

export function armchair(F, M, fab = M.fabricGreen) {
  for (const [x, y] of [[-0.33, -0.33], [0.33, -0.33], [-0.33, 0.33], [0.33, 0.33]]) F.limb(M.woodLight, [x * 1.04, y * 1.04, 0], [x, y, 0.15], 0.013, 0.022, 8);
  F.rbox(fab, -0.38, 0.38, -0.38, 0.38, 0.14, 0.32, 0.04);
  F.rbox(fab, -0.4, 0.4, 0.22, 0.4, 0.16, 0.85, 0.085);
  for (const s of [-1, 1]) F.rbox(fab, s * 0.26, s * 0.4, -0.4, 0.38, 0.16, 0.6, 0.065);
  F.cushion(fab, 0, -0.1, 0.39, 0.51, 0.6, 0.16, { p: 5, pinch: 0.012, crown: 0.016 });
  F.cushion(fab, 0, 0.16, 0.66, 0.5, 0.42, 0.17, { p: 3.2, lean: 0.22, crown: 0.01 });
  F.collide(-0.4, 0.4, -0.4, 0.4, 0, 0.85);
}

// rocking armchair: thin bent-oak side frames on curved runners, grey seat and back cushions
export function rockingChair(F, M, fab = M.fabricGrey, wood = M.oak) {
  const rz = (y) => 0.02 + 0.11 * ((y - 0.04) / 0.46) ** 2;
  for (const x of [-0.31, 0.31]) {
    const ys = [-0.44, -0.3, -0.16, -0.02, 0.12, 0.26, 0.4, 0.52];
    for (let i = 0; i < ys.length - 1; i++) F.beam(wood, [x, ys[i], rz(ys[i])], [x, ys[i + 1], rz(ys[i + 1])], 0.034, 0.03);
    F.beam(wood, [x, -0.3, rz(-0.3)], [x, -0.37, 0.57], 0.034, 0.034);          // front upright
    F.beam(wood, [x, 0.36, rz(0.36)], [x, 0.3, 0.6], 0.034, 0.034);             // rear upright
    F.beam(wood, [x, -0.42, 0.565], [x, 0.33, 0.61], 0.05, 0.022);              // arm
    F.beam(wood, [x, -0.34, 0.33], [x, 0.31, 0.27], 0.03, 0.03);                // seat rail
    F.beam(wood, [x * 0.8, 0.2, 0.3], [x * 0.8, 0.55, 1.02], 0.03, 0.03);       // back stile
  }
  for (const [y, z] of [[-0.33, 0.33], [0.3, 0.27], [0.36, rz(0.36) + 0.02]]) F.box(wood, -0.31, 0.31, y - 0.015, y + 0.015, z - 0.015, z + 0.015);
  F.beam(fab, [0, -0.37, 0.4], [0, 0.22, 0.345], 0.54, 0.085);                  // seat cushion
  F.beam(fab, [0, 0.16, 0.36], [0, 0.5, 1.0], 0.54, 0.085);                     // back cushion
  F.beam(fab, [0, 0.4, 0.86], [0, 0.48, 1.02], 0.44, 0.07);                     // head pillow
  F.collide(-0.33, 0.33, -0.4, 0.46, 0, 0.9);
}

// bed with its head at local +y: timber frame and headboard, mattress, duvet with a turned-back top, pillows, a throw at the foot
export function bed(F, M, w, len = 2.0, cover = M.fabricBlue, frameMat = M.woodLight, opts = {}) {
  const hw = w / 2, hl = len / 2, mt = 0.5, fv = upright(M, frameMat), dbl = w > 1.3;
  for (const [x, y] of [[-hw, -hl + 0.04], [hw, -hl + 0.04], [-hw, hl + 0.03], [hw, hl + 0.03]]) F.box(fv, x - 0.03, x + 0.03, y - 0.03, y + 0.03, 0, 0.14);
  for (const s of [-1, 1]) F.rbox(frameMat, s * hw - 0.02 + (s > 0 ? 0.01 : -0.01), s * hw + 0.02 + (s > 0 ? 0.01 : -0.01), -hl, hl, 0.13, 0.34, 0.008, 1);
  F.rbox(frameMat, -hw - 0.03, hw + 0.03, -hl, -hl + 0.035, 0.13, 0.36, 0.008, 1);
  F.box(M.shadow, -hw + 0.01, hw - 0.01, -hl + 0.035, hl, 0.2, 0.26);
  if (opts.headboard === false) F.rbox(frameMat, -hw - 0.03, hw + 0.03, hl - 0.035, hl, 0.13, 0.36, 0.008, 1);   // youth bed: a plain rail at the head, like the foot
  else {
    // headboard: two posts, a framed panel and a cap rail
    for (const s of [-1, 1]) F.rbox(fv, s * (hw + 0.03) - 0.035, s * (hw + 0.03) + 0.035, hl - 0.012, hl + 0.07, 0, 1.03, 0.008, 1);
    F.rbox(frameMat, -hw, hw, hl - 0.006, hl + 0.05, 0.2, 1.03, 0.006, 1);
    F.rbox(frameMat, -hw - 0.075, hw + 0.075, hl - 0.022, hl + 0.08, 1.02, 1.05, 0.01, 1);
    F.rbox(frameMat, -hw, hw, hl - 0.016, hl + 0.05, 0.6, 0.645, 0.006, 1);
  }
  // mattress and fitted sheet
  F.rbox(M.linen, -hw + 0.008, hw - 0.008, -hl + 0.04, hl - 0.004, 0.26, mt, 0.05);
  // duvet from the foot up to the pillows, hanging over both sides and the foot
  const dEnd = hl - 0.6, dLen = dEnd + hl - 0.03;
  F.drape(cover, 0, dEnd - dLen / 2, mt + 0.055, w + 0.075, dLen, 0.21, { foot: true, r: 0.06, amp: 0.014, seed: w * 7 + len, nx: dbl ? 34 : 28, nz: 34 });
  F.cushion(M.linen, 0, dEnd - 0.07, mt + 0.085, w + 0.06, 0.26, 0.075, { p: 3, pinch: 0.01, n: 10 });   // the sheet turned back over the duvet
  // pillows
  const pw = dbl ? Math.min(0.72, hw - 0.05) : Math.min(0.72, w - 0.16);
  for (const x of dbl ? [-hw / 2 - 0.005, hw / 2 + 0.005] : [0]) {
    F.cushion(M.linen, x, hl - 0.25, mt + 0.085, pw, 0.44, 0.17, { p: 2.3, pinch: 0.06, tilt: -0.14, yaw: x * 0.08 });
    if (dbl) F.cushion(cover, x, hl - 0.44, mt + 0.2, pw - 0.08, 0.4, 0.15, { p: 2.3, pinch: 0.06, lean: 0.55 });
  }
  if (!dbl || w < 1.5) F.cushion(M.fabricMustard, dbl ? 0 : 0.08, hl - 0.52, mt + 0.19, 0.36, 0.36, 0.13, { p: 2.2, pinch: 0.07, lean: 0.6, yaw: 0.2 });
  // knitted throw across the foot
  F.drape(dbl ? M.knit : M.knitGrey, 0, -hl + 0.42, mt + 0.066, w + 0.09, 0.46, 0.17, { r: 0.065, amp: 0.008, seed: w * 3 + 2, nx: dbl ? 34 : 28, nz: 10 });
  F.collide(-hw - 0.03, hw + 0.03, -hl, hl + 0.08, 0, 0.6);
}

export function nightstand(F, M, lampOn = true) {
  const m = M.woodLight;
  for (const [x, y] of [[-0.18, -0.15], [0.18, -0.15], [-0.18, 0.15], [0.18, 0.15]]) F.limb(upright(M, m), [x * 1.08, y * 1.08, 0], [x, y, 0.11], 0.01, 0.017, 8);
  F.rbox(m, -0.22, 0.22, -0.196, 0.2, 0.1, 0.49, 0.006, 1);
  F.rbox(m, -0.235, 0.235, -0.215, 0.205, 0.49, 0.512, 0.006, 1);
  F.box(M.shadow, -0.212, 0.212, -0.2, -0.196, 0.108, 0.484);
  for (const [z0, z1] of [[0.112, 0.292], [0.3, 0.48]]) {
    F.rbox(m, -0.208, 0.208, -0.216, -0.199, z0, z1, 0.004, 1);
    F.sphere(M.blackMetal, 0, -0.226, (z0 + z1) / 2 + 0.03, 0.012, 1, 0.8, 1, 10);
  }
  if (lampOn) tableLamp(F.sub(0.03, 0.04, 0.512), M);
  // a couple of books and a glass
  F.box(M.books[9], -0.2, -0.04, -0.17, -0.05, 0.512, 0.536); F.box(M.paper, -0.197, -0.043, -0.167, -0.053, 0.5125, 0.5335);
  F.box(M.books[11], -0.19, -0.05, -0.165, -0.06, 0.536, 0.556);
  F.collide(-0.22, 0.22, -0.2, 0.2, 0, 0.5);
}

export function tableLamp(F, M, base = M.ceramic) {
  F.lathe(base, [[0.001, 0], [0.058, 0], [0.062, 0.012], [0.045, 0.03], [0.07, 0.09], [0.076, 0.14], [0.06, 0.2], [0.028, 0.24], [0.016, 0.255], [0.001, 0.255]], 0, 0, 0, 22);
  F.cyl(M.brass, 0, 0, 0.255, 0.33, 0.007, 8);
  const g = new THREE.CylinderGeometry(0.095, 0.14, 0.2, 28, 1, true);
  F.geo(M.lampShade, g, 0, 0, 0.38, 0, 1, 1, 1, true); g.dispose();
  F.sphere(M.bulb, 0, 0, 0.36, 0.028, 1, 1, 1.3, 8);
}

export function floorLamp(F, M) {
  F.lathe(M.blackMetal, [[0.001, 0], [0.15, 0], [0.15, 0.012], [0.02, 0.03], [0.012, 0.06], [0.012, 1.45], [0.001, 1.45]], 0, 0, 0, 20);
  const g = new THREE.CylinderGeometry(0.15, 0.2, 0.3, 28, 1, true);
  F.geo(M.lampShade, g, 0, 0, 1.58, 0, 1, 1, 1, true); g.dispose();
  F.sphere(M.bulb, 0, 0, 1.55, 0.035, 1, 1, 1.3, 8);
  F.collide(-0.1, 0.1, -0.1, 0.1, 0, 1.7);
}

// Cabinet / wardrobe; front at local -y. Doors stand proud of the carcass with shadow gaps between them and carry bar pulls.
// opts: front (door material), drawer, handleTop (wall cabinet: pull at the bottom edge), collide, shaker (framed doors), hm (handle length)
export function cabinet(F, M, w, d, z0, z1, mat = M.cabinet, doors = 2, handle = M.steel, opts = {}) {
  const front = opts.front || mat, tall = z1 - z0 > 1.5, fy = -d / 2, pl = z0 === 0 ? 0.07 : 0, g = 0.002;
  F.box(mat, -w / 2, w / 2, fy + 0.002, d / 2, z0 + pl, z1);
  if (pl) F.box(M.shadow, -w / 2 + 0.012, w / 2 - 0.012, fy + 0.045, d / 2 - 0.01, 0, pl);
  F.box(M.shadow, -w / 2 + 0.003, w / 2 - 0.003, fy - 0.003, fy + 0.003, z0 + pl + 0.003, z1 - 0.003);
  const dw = w / doors;
  const py = fy - 0.021 - (opts.shaker ? 0.007 : 0);
  const pu = (x, z, len, vertical) => {
    const a = vertical ? [x, py - 0.03, z - len / 2] : [x - len / 2, py - 0.03, z], b = vertical ? [x, py - 0.03, z + len / 2] : [x + len / 2, py - 0.03, z];
    F.limb(handle, a, b, 0.0055, 0.0055, 8);
    for (const q of [0.12, 0.88]) { const px = a[0] + (b[0] - a[0]) * q, pz = a[2] + (b[2] - a[2]) * q; F.limb(handle, [px, py, pz], [px, py - 0.03, pz], 0.0045, 0.0045, 6); }
  };
  for (let i = 0; i < doors; i++) {
    const x0 = -w / 2 + i * dw, x1 = x0 + dw, a = z0 + pl + g, b = z1 - g;
    F.rbox(front, x0 + g, x1 - g, fy - 0.021, fy - 0.003, a, b, 0.003, 1);
    if (opts.shaker) { // recessed centre panel: a raised frame around it
      const fw = Math.min(0.07, dw * 0.18, (b - a) * 0.3);
      F.box(front, x0 + g, x1 - g, fy - 0.028, fy - 0.021, a, a + fw); F.box(front, x0 + g, x1 - g, fy - 0.028, fy - 0.021, b - fw, b);
      F.box(front, x0 + g, x0 + g + fw, fy - 0.028, fy - 0.021, a + fw, b - fw); F.box(front, x1 - g - fw, x1 - g, fy - 0.028, fy - 0.021, a + fw, b - fw);
      F.box(M.cabinet, x0 + g + fw, x1 - g - fw, fy - 0.0215, fy - 0.021, a + fw, b - fw);   // the recessed panel reads a shade darker
    }
    if (!handle) continue;
    const hx = i % 2 === 0 ? x1 - 0.045 : x0 + 0.045;
    if (opts.drawer) pu((x0 + x1) / 2, b - Math.min(0.06, (b - a) * 0.3), opts.hm || Math.min(0.16, dw * 0.45), false);
    else if (opts.hbar) pu((x0 + x1) / 2, opts.handleTop ? a + 0.04 : b - 0.04, opts.hm || Math.min(0.16, dw * 0.45), false);
    else if (tall) pu(hx, z0 + 1.05, 0.3, true);
    else if (opts.handleTop) pu(hx, a + 0.1, 0.13, true);
    else pu(hx, b - 0.12, 0.14, true);
  }
  if (opts.collide !== false) F.collide(-w / 2, w / 2, -d / 2 - 0.02, d / 2, z0, z1);
}

// A row of books standing on a shelf: boards and spine in the cover colour, paper block, title bands; the odd gap and leaning volume.
export function books(F, M, x0, x1, y, z, depth = 0.16, seed = 1) {
  const R = rngOf(seed * 1.37 + x0, y + seed, z);
  let x = x0;
  while (x < x1 - 0.03) {
    const w = 0.018 + R() * 0.028, h = 0.165 + R() * 0.085, dp = depth * (0.8 + R() * 0.2);
    if (R() < 0.06) { x += 0.015 + R() * 0.04; continue; }
    const m = M.books[(R() * M.books.length) | 0], yf = y - depth / 2 + R() * 0.018;
    F.box(M.paper, x + 0.0018, x + w - 0.0018, yf + 0.003, yf + dp - 0.002, z, z + h - 0.003);
    F.box(m, x, x + 0.0018, yf, yf + dp, z, z + h); F.box(m, x + w - 0.0018, x + w, yf, yf + dp, z, z + h); F.box(m, x + 0.0018, x + w - 0.0018, yf, yf + 0.003, z, z + h);
    const q = R();
    if (q < 0.65) { const zb = z + h * (0.55 + R() * 0.2); F.box(q < 0.3 ? M.gold : q < 0.5 ? M.paper : M.black, x + 0.002, x + w - 0.002, yf - 0.0008, yf, zb, zb + 0.015 + R() * 0.03); }
    x += w + 0.0012;
  }
}

export function bookshelf(F, M, w, h, d = 0.3, mat = M.woodLight, shelves = 4, seed = 1, metal = null) {
  const mv = upright(M, mat);
  if (metal) { // black metal fittings: front uprights, top and bottom rails, a bracket under each shelf end
    for (const x0 of [-w / 2 - 0.003, w / 2 - 0.019]) F.box(metal, x0, x0 + 0.022, -d / 2 - 0.006, -d / 2 + 0.014, 0, h + 0.003);
    F.box(metal, -w / 2, w / 2, -d / 2 - 0.006, -d / 2 + 0.014, h - 0.019, h + 0.003); F.box(metal, -w / 2, w / 2, -d / 2 - 0.006, -d / 2 + 0.014, 0, 0.038);
    for (let i = 1; i < shelves; i++) { const z = 0.04 + (i * (h - 0.07)) / shelves; for (const x0 of [-w / 2 + 0.019, w / 2 - 0.064]) F.box(metal, x0, x0 + 0.045, -d / 2 - 0.005, -d / 2 + 0.003, z - 0.035, z + 0.026); }
  }
  F.box(mv, -w / 2, -w / 2 + 0.025, -d / 2, d / 2, 0, h);
  F.box(mv, w / 2 - 0.025, w / 2, -d / 2, d / 2, 0, h);
  F.box(mv, -w / 2, w / 2, d / 2 - 0.012, d / 2, 0, h);
  for (let i = 0; i <= shelves; i++) {
    const z = 0.04 + (i * (h - 0.07)) / shelves;
    F.box(mat, -w / 2 + 0.025, w / 2 - 0.025, -d / 2, d / 2 - 0.012, z, z + 0.025);
    if (i < shelves) {
      const k = (i + seed) % 4, zt = z + 0.025;
      if (k === 2) {
        plant(F.sub(-w / 4, 0, zt), M, 0.22, 'small', M.ceramic);
        books(F, M, 0, w / 2 - 0.05, 0.02, zt, 0.17, seed + i * 3);
      } else if (k === 0 && w > 0.5) { // a short row held by a vase, and a stack lying flat
        books(F, M, -w / 2 + 0.04, -0.02, 0.02, zt, 0.17, seed + i * 5);
        F.lathe(M.ceramicBlue, [[0.001, 0], [0.035, 0], [0.05, 0.05], [0.045, 0.1], [0.02, 0.15], [0.026, 0.17], [0.02, 0.17], [0.014, 0.15]], 0.04, 0, zt, 16);
        for (let b = 0; b < 3; b++) { F.box(M.books[(seed + b * 3 + i) % M.books.length], w / 2 - 0.23 + b * 0.008, w / 2 - 0.05, -0.1, 0.07, zt + b * 0.032, zt + b * 0.032 + 0.03); F.box(M.paper, w / 2 - 0.228 + b * 0.008, w / 2 - 0.052, -0.103, 0.068, zt + b * 0.032 + 0.004, zt + b * 0.032 + 0.026); }
      } else books(F, M, -w / 2 + 0.04, w / 2 - 0.04 - ((i * 13 + seed) % 4) * 0.08, 0.02, zt, 0.17, seed + i * 5);
    }
  }
  F.collide(-w / 2, w / 2, -d / 2, d / 2, 0, h);
}

// flower pot with a rolled rim, standing in its saucer
function pot(F, mat, r, h, M) {
  F.lathe(mat, [[0.001, 0], [r * 0.7, 0], [r * 0.72, 0.006], [r * 0.97, h * 0.86], [r * 1.07, h * 0.87], [r * 1.07, h], [r * 0.95, h], [r * 0.93, h * 0.9], [0.001, h * 0.9]], 0, 0, 0, 22);
  F.cyl(M.soil, 0, 0, h * 0.9, h * 0.93, r * 0.92, 18);
  if (r > 0.08) F.lathe(mat, [[0.001, 0], [r * 0.85, 0], [r * 0.95, 0.02], [r * 0.9, 0.02], [r * 0.8, 0.008], [0.001, 0.008]], 0, 0, 0, 22);
}

export function plant(F, M, h = 1.2, kind = 'bush', potMat = M.terracotta) {
  if (kind === 'small') {
    pot(F, potMat, 0.058, 0.1, M);
    F.blob(M.leaf, 0, 0, 0.17, 0.09, 1, 1, 1.1);
    F.blob(M.leafLight, 0.04, 0.02, 0.2, 0.06);
    return;
  }
  const pr = Math.min(0.22, h * 0.16), ph = Math.min(0.4, h * 0.3);
  pot(F, potMat, pr, ph, M);
  if (kind === 'tree') {
    F.limb(M.bark, [0, 0, ph * 0.9], [0.02, 0.01, h * 0.45], 0.02, 0.016, 7); F.limb(M.bark, [0.02, 0.01, h * 0.45], [-0.01, 0, h * 0.66], 0.016, 0.011, 7);
    const r = h * 0.2;
    F.blob(M.leaf, 0, 0, h * 0.72, r, 1, 1, 1.15);
    F.blob(M.leafDark, r * 0.6, 0.1, h * 0.62, r * 0.7);
    F.blob(M.leafLight, -r * 0.5, -0.12, h * 0.82, r * 0.7);
    F.blob(M.leaf, 0.05, 0.2, h * 0.9, r * 0.55);
  } else if (kind === 'snake') { // sansevieria: stiff blades fanning out from the soil
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4, rr = pr * 0.6 * ((i % 4) / 4 + 0.1), hh = (h - ph) * (0.55 + ((i * 7) % 5) * 0.11);
      const g = new THREE.ConeGeometry(0.036, hh, 5); g.scale(1, 1, 0.22); g.translate(0, hh / 2, 0); g.rotateZ(-(0.04 + ((i * 5) % 4) * 0.045 + rr * 0.8));
      F.geo(M.leafSolid, g, Math.cos(a) * rr, Math.sin(a) * rr, ph * 0.9, a, 1, 1, 1);
      g.dispose();
    }
  } else {
    const r = (h - ph) * 0.42;
    F.blob(M.leaf, 0, 0, ph + r * 0.9, r);
    F.blob(M.leafDark, r * 0.5, r * 0.3, ph + r * 0.7, r * 0.7);
    F.blob(M.leafLight, -r * 0.45, -r * 0.3, ph + r * 1.3, r * 0.65);
    F.blob(M.leaf, r * 0.1, -r * 0.5, ph + r * 1.6, r * 0.5);
  }
  F.collide(-pr, pr, -pr, pr, 0, Math.min(h, 1.2));
}

export function tree(F, M, h, r, leafA = M.leaf, leafB = M.leafDark, trunkR = 0.11, collide = true) {
  const R = rngOf(F.tp(0, 0)[0], F.tp(0, 0)[1], h);
  const th = h - r * 1.25;              // clear trunk
  const cz = th + r * 0.8;              // crown centre
  const far = !collide && r > 3;        // horizon trees: fewer, bigger cards
  // trunk: three slightly wandering segments with a flared foot
  const k = trunkR * (1 + r * 0.12);
  const j1 = [(R() - 0.5) * 0.12 * h * 0.3, (R() - 0.5) * 0.12 * h * 0.3, th * 0.45];
  const j2 = [j1[0] + (R() - 0.5) * 0.1 * h * 0.3, j1[1] + (R() - 0.5) * 0.1 * h * 0.3, th * 0.95];
  F.limb(M.bark, [0, 0, -0.25], [0, 0, 0.18], k * 1.7, k * 1.15, 9);
  F.limb(M.bark, [0, 0, 0.15], j1, k * 1.15, k * 0.9, 9);
  F.limb(M.bark, j1, j2, k * 0.9, k * 0.72, 8);
  // crown lobes, each fed by a branch
  const lobes = [[0, 0, 0.1, 1], [0.6, 0.2, -0.15, 0.74], [-0.55, 0.3, -0.1, 0.76], [0.15, -0.6, -0.2, 0.72], [-0.2, 0.55, 0.3, 0.64], [0.35, 0.1, 0.5, 0.62], [-0.38, -0.32, 0.4, 0.6], [0.5, -0.38, 0.2, 0.56], [-0.62, -0.1, -0.32, 0.55]];
  const rot = R() * Math.PI * 2, cr = Math.cos(rot), sr = Math.sin(rot);
  lobes.forEach(([lx, ly, lz, s], i) => {
    const x = (lx * cr - ly * sr) * r * (0.9 + R() * 0.25) + j2[0], y = (lx * sr + ly * cr) * r * (0.9 + R() * 0.25) + j2[1];
    const z = cz + lz * r, lr = r * s * 0.8 * (0.9 + R() * 0.2);
    if (!far && i) F.limb(M.bark, j2, [x * 0.85, y * 0.85, z - lr * 0.35], k * 0.42, k * 0.12, 5);
    else if (!far) F.limb(M.bark, j2, [j2[0], j2[1], z], k * 0.7, k * 0.2, 6);
    const o = { shade: [j2[0], j2[1], cz - r * 0.5], dense: 2.2 };
    if (far) { o.n = 16; o.size = Math.min(3.0, lr * 1.35); }
    F.leaves(i % 2 ? leafB : leafA, x, y, z, lr, lr, lr * 0.82, o);
  });
  if (collide) F.collide(-k, k, -k, k, -0.5, th);
}

// A big old olive: short, very thick, gnarled trunk that splits low into heavy boughs; wide silvery crown.
// The crown is kept to the north of local y = +1.6 so it does not grow into a wall on that side.
export function oliveTree(F, M) {
  const R = rngOf(F.tp(0, 0)[0], F.tp(0, 0)[1], 7);
  const knot = (x, y, z, r, sz = 1) => { const g = new THREE.SphereGeometry(r, 9, 7); F.geo(M.bark, g, x, y, z, R() * 3, 1, sz, 1, false); g.dispose(); };
  // flared, lumpy foot and a twisting trunk
  F.limb(M.bark, [0, 0, -0.3], [0.03, 0.02, 0.22], 0.52, 0.4, 11);
  F.limb(M.bark, [0.03, 0.02, 0.2], [-0.05, 0.06, 0.62], 0.4, 0.36, 11);
  F.limb(M.bark, [-0.05, 0.06, 0.6], [0.04, -0.03, 1.0], 0.36, 0.33, 10);
  F.limb(M.bark, [0.04, -0.03, 0.98], [0.0, 0.0, 1.32], 0.33, 0.3, 10);
  for (const [x, y, z, r, sz] of [[0.34, 0.1, 0.1, 0.24, 0.9], [-0.3, 0.2, 0.08, 0.22, 0.8], [-0.08, -0.36, 0.12, 0.23, 0.85], [0.27, -0.17, 0.5, 0.17, 1.5], [-0.3, -0.05, 0.75, 0.15, 1.6], [0.1, 0.31, 0.9, 0.14, 1.4], [0.02, 0, 1.36, 0.32, 0.75]]) knot(x, y, z, r, sz);
  // heavy boughs -> branches -> leaf clumps
  const boughs = [[-1.25, -0.5, 2.5], [1.2, -0.75, 2.7], [0.2, 0.75, 2.75], [-0.5, -1.35, 2.9], [1.3, 0.55, 2.45], [-1.2, 0.7, 2.6]];
  const shade = [0, -0.2, 2.2];
  boughs.forEach(([bx, by, bz], i) => {
    const mid = [bx * 0.45 + (R() - 0.5) * 0.25, by * 0.45 + (R() - 0.5) * 0.25, 1.3 + (bz - 1.3) * 0.6];
    F.limb(M.bark, [0, 0, 1.3], mid, 0.19, 0.13, 8);
    F.limb(M.bark, mid, [bx, by, bz], 0.13, 0.07, 7);
    knot(mid[0], mid[1], mid[2], 0.14);
    for (let k = 0; k < 3; k++) {
      const a = R() * Math.PI * 2, d = 0.55 + R() * 0.5;
      let x = bx + Math.cos(a) * d, y = by + Math.sin(a) * d; const z = bz + 0.35 + R() * 0.95, lr = 0.72 + R() * 0.3;
      y = Math.min(y, 1.4 - lr);
      F.limb(M.bark, [bx, by, bz], [x, y, z - lr * 0.3], 0.065, 0.02, 5);
      F.leaves(k === 1 ? M.leaf : M.leafOlive, x, y, z, lr * 1.15, lr * 1.15, lr * 0.8, { shade, dense: 2.4, size: 0.62 });
    }
    F.leaves(M.leafOlive, bx * 0.8, Math.min(by * 0.8, 0.55), bz + 0.75, 0.85, 0.85, 0.6, { shade, dense: 2.2, size: 0.62 });
  });
  F.leaves(M.leafOlive, 0, -0.1, 4.05, 1.25, 1.2, 0.75, { shade, dense: 2.4, size: 0.62 });
  F.collide(-0.36, 0.36, -0.36, 0.36, -0.5, 1.5);
}

export function cypress(F, M, h, r = 0.45) {
  F.limb(M.bark, [0, 0, -0.2], [0, 0, h * 0.5], 0.09, 0.05, 7);
  const n = Math.max(5, Math.round(h / (r * 1.5)));
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), z = 0.45 + t * (h - 0.75), rr = r * (1 - Math.pow(t, 1.7) * 0.82) * (i ? 1 : 0.8);
    F.leaves(i % 3 === 1 ? M.leaf : M.leafDark, 0, 0, z, rr, rr, Math.max(rr, (h / n) * 0.75), { shade: [0, 0, z - 0.3], size: Math.max(0.3, rr * 0.9), n: 20 });
  }
  F.collide(-r * 0.6, r * 0.6, -r * 0.6, r * 0.6, -0.5, h);
}

export function shrub(F, M, r = 0.4, a = M.leaf, b = M.leafDark, flower) {
  F.blob(a, 0, 0, r * 0.7, r, 1, 1, 0.85);
  F.blob(b, r * 0.6, r * 0.2, r * 0.6, r * 0.7);
  F.blob(a, -r * 0.55, -r * 0.25, r * 0.55, r * 0.72);
  if (flower) for (let i = 0; i < 9; i++) {
    const an = i * 2.4, rr = r * (0.5 + (i % 3) * 0.2);
    F.sphere(flower, Math.cos(an) * rr, Math.sin(an) * rr, r * (0.9 + ((i * 3) % 4) * 0.12), 0.045, 1, 1, 1, 6);
  }
}

// ---------------------------------------------------------------- car
// smooth curve through sorted [x, v] keys (Catmull-Rom / Hermite)
function curve(keys) {
  return (x) => {
    const n = keys.length;
    if (x <= keys[0][0]) return keys[0][1];
    if (x >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 1; while (keys[i][0] < x) i++;
    const p0 = keys[i - 1], p1 = keys[i], pm = keys[Math.max(0, i - 2)], pn = keys[Math.min(n - 1, i + 1)];
    const h = p1[0] - p0[0], t = (x - p0[0]) / h;
    const m0 = ((p1[1] - pm[1]) / (p1[0] - pm[0])) * h, m1 = ((pn[1] - p0[1]) / (pn[0] - p0[0])) * h;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p0[1] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * p1[1] + (t3 - t2) * m1;
  };
}
// polyline of control points -> k points per segment, then a little smoothing
function ringOf(ctrl, k, closed, passes) {
  let pts = [];
  for (let i = 0; i < ctrl.length - 1; i++) for (let a = 0; a < k; a++) pts.push([ctrl[i][0] + ((ctrl[i + 1][0] - ctrl[i][0]) * a) / k, ctrl[i][1] + ((ctrl[i + 1][1] - ctrl[i][1]) * a) / k]);
  pts.push(ctrl[ctrl.length - 1].slice());
  // mirror to the other side
  const full = pts.concat(pts.slice(closed ? 1 : 0, -1).reverse().map((p) => [-p[0], p[1]]));
  let r = full;
  for (let it = 0; it < passes; it++) {
    const n = r.length;
    r = r.map((p, i) => {
      if (!closed && (i === 0 || i === n - 1)) return p;
      const a = r[(i + n - 1) % n], b = r[(i + 1) % n];
      return [p[0] * 0.5 + (a[0] + b[0]) * 0.25, p[1] * 0.5 + (a[1] + b[1]) * 0.25];
    });
  }
  return r; // [[side, up], ...]
}
// skin a stack of rings; rows[i] = { x, ring }, matOf(i, q) picks the material of each quad
function skin(F, rows, closed, matOf, caps) {
  const R = rows[0].ring.length, pos = [];
  for (const row of rows) for (const p of row.ring) pos.push(row.x, p[1], p[0]);
  const byMat = new Map();
  const add = (m, ...ix) => { if (!byMat.has(m)) byMat.set(m, []); byMat.get(m).push(...ix); };
  const qn = closed ? R : R - 1;
  for (let i = 0; i < rows.length - 1; i++) for (let q = 0; q < qn; q++) {
    const a = i * R + q, b = i * R + ((q + 1) % R), c = (i + 1) * R + ((q + 1) % R), d = (i + 1) * R + q;
    add(matOf(i, q), a, b, c, a, c, d);
  }
  if (caps) for (const [i, m, dir] of [[0, caps[0], -1], [rows.length - 1, caps[1], 1]]) {
    let cy = 0; for (const p of rows[i].ring) cy += p[1] / R;
    const ci = pos.length / 3; pos.push(rows[i].x + dir * 0.012, cy, 0);
    for (let q = 0; q < R; q++) { const a = i * R + q, b = i * R + ((q + 1) % R); if (dir > 0) add(m, a, b, ci); else add(m, b, a, ci); }
  }
  const all = new THREE.BufferGeometry();
  all.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const idx = []; for (const v of byMat.values()) idx.push(...v);
  all.setIndex(idx); all.computeVertexNormals();
  // make sure the surface faces outwards (check a vertex on top of the middle ring)
  const mid = Math.floor(rows.length / 2) * R + Math.floor(R / 4) + (closed ? Math.floor(R / 4) : 0);
  const flip = all.attributes.normal.getY(mid) < 0;
  if (flip) { const nr = all.attributes.normal; for (let k = 0; k < nr.count; k++) nr.setXYZ(k, -nr.getX(k), -nr.getY(k), -nr.getZ(k)); }
  for (const [m, ix] of byMat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', all.attributes.position); g.setAttribute('normal', all.attributes.normal);
    if (flip) for (let k = 0; k < ix.length; k += 3) { const t = ix[k]; ix[k] = ix[k + 1]; ix[k + 1] = t; }
    g.setIndex(ix);
    F.geo(m, g, 0, 0, 0, 0, 1, 1, 1, true);
  }
  all.dispose();
}

// A compact hatchback built from lofted sections. Front faces local +x. Origin at ground centre.
export function car(F, M, paint = M.carPaint, len = 4.3) {
  const W = 1.8, hw = W / 2, hl = len / 2, RW = 0.33, RA = 0.385;
  const xf = hl - 0.88, xr = -hl + 0.85;
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const wOf = (x) => hw * (1 - 0.17 * Math.pow(clamp((Math.abs(x) - (hl - 0.8)) / 0.8), 2.4));
  const zbOf = (x) => 0.19 + 0.1 * Math.pow(clamp((Math.abs(x) - (hl - 0.45)) / 0.45), 2);
  const top = curve([[-hl, 0.86], [-hl + 0.12, 1.0], [-hl + 0.45, 1.04], [-0.3, 1.02], [hl - 1.2, 1.0], [hl - 0.7, 0.93], [hl - 0.2, 0.8], [hl, 0.7]]);
  const cabH = curve([[-hl + 0.1, 0], [-hl + 0.42, 0.3], [-hl + 0.85, 0.43], [-0.25, 0.485], [hl - 2.0, 0.47], [hl - 1.62, 0.33], [hl - 1.18, 0]]);
  const arch = (x) => { let z = 0; for (const xw of [xf, xr]) { const d = Math.abs(x - xw); if (d < RA) z = Math.max(z, RW + Math.sqrt(RA * RA - d * d)); } return z; };

  // ---- body
  const xs = new Set();
  for (let x = -hl; x <= hl + 1e-6; x += 0.045) xs.add(+x.toFixed(4));
  for (const xw of [xf, xr]) for (const e of [-RA - 0.004, -RA + 0.004, RA - 0.004, RA + 0.004]) xs.add(+(xw + e).toFixed(4));
  xs.add(hl); xs.add(-hl + 0.03); xs.add(hl - 0.03);
  const X = [...xs].sort((a, b) => a - b);
  const rows = X.map((x) => {
    const w = wOf(x), zt = top(x), zs = zt - 0.045;
    const zb = Math.max(zbOf(x), arch(x));
    const zm = Math.max(0.52, zb + 0.1), zu = Math.max(zs - 0.12, zm + 0.04);
    const ctrl = [[0, zb], [0.72 * w, zb], [w - 0.02, zb + 0.05], [w, zm], [w - 0.015, zu], [w - 0.05, Math.max(zs, zu + 0.03)], [0.7 * w, zt - 0.012], [0, zt]];
    let ring = ringOf(ctrl, 3, true, 2);
    // round the nose and the tail a little
    const e = clamp((Math.abs(x) - (hl - 0.06)) / 0.06);
    if (e > 0) { const k = 1 - 0.12 * e * e; const cz = (zb + zt) / 2; ring = ring.map((p) => [p[0] * k, cz + (p[1] - cz) * k]); }
    return { x, ring };
  });
  const NR = rows[0].ring.length, H = (NR + 2) / 2 - 1; // H = index of the top-centre point
  const jOf = (q) => { const a = q <= H ? q : NR - q, b = (q + 1) % NR <= H ? (q + 1) % NR : NR - ((q + 1) % NR); return Math.min(a, b); };
  skin(F, rows, true, (i, q) => {
    const j = jOf(q), x = (X[i] + X[i + 1]) / 2;
    if (j < 3) return M.black;
    if (j < 7) return M.rubber;                                    // lower cladding, follows the wheel arches
    if (x > hl - 0.36 && x < hl - 0.03 && j >= 11 && j < 15) return M.headLight;
    if (x < -hl + 0.2 && x > -hl + 0.02 && j >= 10 && j < 15) return M.tailLight;
    return paint;
  }, [paint, paint]);
  const sideAt = (x) => { let best = rows[0]; for (const r of rows) if (Math.abs(r.x - x) < Math.abs(best.x - x)) best = r; return best.ring[9][0]; };

  // ---- cabin (glass house)
  const CX = [];
  for (let x = -hl + 0.1; x <= hl - 1.18 + 1e-6; x += 0.05) CX.push(+x.toFixed(4));
  const crow = CX.map((x) => {
    const zs = top(x) - 0.045, Hh = Math.max(0, cabH(x)), wb = wOf(x) - 0.06, wr = wb - 0.15 * Math.min(1, Hh / 0.45);
    const ctrl = [[wb, zs - 0.03], [wb - 0.012, zs + 0.12 * Hh], [wr + 0.035, zs + 0.8 * Hh], [wr, zs + 0.93 * Hh], [wr - 0.09, zs + 0.985 * Hh], [0.5 * wr, zs + 0.998 * Hh], [0, zs + Hh]];
    return { x, ring: ringOf(ctrl, 2, false, 1) };
  });
  const CR = crow[0].ring.length, CH = (CR - 1) / 2;
  skin(F, crow, false, (i, q) => {
    const j = Math.min(q <= CH ? q : CR - 1 - q, q + 1 <= CH ? q + 1 : CR - 2 - q), x = (CX[i] + CX[i + 1]) / 2;
    const pillar = Math.abs(x + 0.29) < 0.045 || Math.abs(x - (-hl + 1.02)) < 0.05;
    if ((j === 2 || j === 3) && x > -hl + 0.5 && x < hl - 1.38 && !pillar) return M.carGlass;      // side windows
    if (j >= 7 && x > hl - 1.98 && x < hl - 1.22) return M.carGlass;                               // windscreen
    if (j >= 7 && x < -hl + 0.8 && x > -hl + 0.16) return M.carGlass;                              // rear window
    return paint;
  });

  // ---- wheels
  const tread = new THREE.CylinderGeometry(RW - 0.008, RW - 0.008, 0.2, 28); tread.rotateX(Math.PI / 2);
  const shoulder = new THREE.TorusGeometry(RW - 0.026, 0.026, 8, 28);
  const disc = new THREE.CylinderGeometry(0.218, 0.218, 0.03, 28); disc.rotateX(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(0.04, 0.055, 0.03, 14); hub.rotateX(Math.PI / 2);
  const gap = new THREE.CylinderGeometry(0.047, 0.047, 0.006, 12); gap.rotateX(Math.PI / 2);
  const well = new THREE.CylinderGeometry(RA - 0.03, RA - 0.03, W - 0.5, 20); well.rotateX(Math.PI / 2);
  for (const x of [xf, xr]) {
    F.geo(M.black, well, x, 0, RW);
    for (const side of [1, -1]) {
      const s = F.sub(x, side * (hw - 0.112), RW, side > 0 ? 0 : Math.PI);
      s.geo(M.rubber, tread, 0, 0, 0);
      s.geo(M.rubber, shoulder, 0, 0.078, 0); s.geo(M.rubber, shoulder, 0, -0.078, 0);
      s.geo(M.chrome, disc, 0, 0.088, 0);
      s.geo(M.steel, hub, 0, 0.108, 0);
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + 0.3; s.geo(M.black, gap, Math.cos(a) * 0.128, 0.102, Math.sin(a) * 0.128, 0, 1.0, 1.25, 1); }
    }
  }
  for (const g of [tread, shoulder, disc, hub, gap, well]) g.dispose();

  // ---- details: grille, plates, door seams, handles, mirrors
  F.rbox(M.black, hl - 0.03, hl + 0.016, -0.46, 0.46, 0.43, 0.6, 0.02);
  F.rbox(M.black, hl - 0.03, hl + 0.012, -0.56, 0.56, 0.3, 0.38, 0.015);
  F.box(M.flowerYellow, hl + 0.016, hl + 0.022, -0.26, 0.26, 0.455, 0.565);
  F.box(M.steel, hl + 0.016, hl + 0.021, -0.05, 0.05, 0.63, 0.67);
  F.box(M.flowerYellow, -hl - 0.02, -hl - 0.012, -0.26, 0.26, 0.6, 0.71);
  F.rbox(M.black, -hl - 0.014, -hl + 0.03, -0.5, 0.5, 0.3, 0.42, 0.015);
  for (const side of [1, -1]) {
    for (const x of [hl - 1.3, -0.29, -hl + 1.22]) { const y = sideAt(x); F.box(M.black, x - 0.004, x + 0.004, side * (y - 0.03), side * (y + 0.0015), 0.37, 0.93); }
    for (const x of [-0.12, -hl + 1.4]) { const y = sideAt(x); F.rbox(M.steel, x - 0.07, x + 0.07, side * (y - 0.02), side * (y + 0.012), 0.845, 0.875, 0.01); }
    const ym = wOf(hl - 1.36);
    F.rbox(paint, hl - 1.46, hl - 1.3, side * (ym - 0.02), side * (ym + 0.17), 0.97, 1.07, 0.035);
    F.box(M.carGlass, hl - 1.463, hl - 1.458, side * (ym + 0.03), side * (ym + 0.16), 0.985, 1.055);
  }
  F.collide(-hl, hl, -hw, hw, 0, 1.45);
}

export function cat(F, M, fur = M.catOrange, pose = 'sleep') {
  if (pose === 'sleep') {
    F.sphere(fur, 0, 0, 0.07, 0.13, 1.25, 0.95, 0.55);
    F.sphere(fur, 0.15, -0.06, 0.075, 0.07, 1, 1, 0.9);
    const g = new THREE.TorusGeometry(0.13, 0.022, 6, 14, Math.PI * 1.1);
    g.rotateX(Math.PI / 2);
    F.geo(fur, g, -0.02, -0.02, 0.03, 2.4, 1, 1, 1, true);
    g.dispose();
    for (const s of [-1, 1]) { const c = new THREE.ConeGeometry(0.025, 0.05, 4); F.geo(fur, c, 0.16 + s * 0.035, -0.06 + s * 0.02, 0.15); c.dispose(); }
  } else {
    F.sphere(fur, 0, 0, 0.13, 0.11, 0.9, 1.05, 1.25);
    F.sphere(fur, 0, -0.07, 0.3, 0.075);
    for (const s of [-1, 1]) {
      const c = new THREE.ConeGeometry(0.028, 0.06, 4); F.geo(fur, c, s * 0.045, -0.06, 0.385); c.dispose();
      F.sphere(M.catEye, s * 0.03, -0.135, 0.31, 0.013);
      F.cyl(fur, s * 0.045, -0.09, 0, 0.14, 0.022, 6);
    }
    F.sphere(M.pink, 0, -0.145, 0.285, 0.009);
    const g = new THREE.TorusGeometry(0.11, 0.018, 6, 12, Math.PI);
    g.rotateX(Math.PI / 2);
    F.geo(fur, g, 0.08, 0.08, 0.02, 0.8, 1, 1, 1, true);
    g.dispose();
  }
}
