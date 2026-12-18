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
    rbox(mat, x0, x1, y0, y1, z0, z1, r = 0.04) {
      const w = Math.abs(x1 - x0), d = Math.abs(y1 - y0), h = Math.abs(z1 - z0);
      const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, d / 2.01, h / 2.01));
      const [cx, cy] = tp((x0 + x1) / 2, (y0 + y1) / 2);
      B.put(mat, g, cx, cy, oz + (z0 + z1) / 2, yaw, 1, 1, 1, true);
      g.dispose();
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
export function chair(F, M, seat = M.fabricGrey, legs = M.woodLight) {
  for (const [x, y] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) F.cyl(legs, x, y, 0, 0.44, 0.018, 8);
  F.rbox(seat, -0.22, 0.22, -0.22, 0.22, 0.43, 0.5, 0.03);
  F.rbox(seat, -0.22, 0.22, 0.17, 0.23, 0.5, 0.9, 0.03);
  F.collide(-0.22, 0.22, -0.22, 0.23, 0, 0.9);
}

export function stool(F, M) {
  F.cyl(M.steel, 0, 0, 0, 0.02, 0.2, 16);
  F.cyl(M.steel, 0, 0, 0.02, 0.68, 0.02, 8);
  F.cyl(M.leather, 0, 0, 0.68, 0.74, 0.17, 18);
  F.collide(-0.17, 0.17, -0.17, 0.17, 0, 0.74);
}

export function table(F, M, w, d, h = 0.75, top = M.wood, legs = M.woodDark) {
  F.rbox(top, -w / 2, w / 2, -d / 2, d / 2, h - 0.04, h, 0.012);
  const ix = w / 2 - 0.07, iy = d / 2 - 0.07;
  for (const [x, y] of [[-ix, -iy], [ix, -iy], [-ix, iy], [ix, iy]]) F.box(legs, x - 0.025, x + 0.025, y - 0.025, y + 0.025, 0, h - 0.04);
  F.collide(-w / 2, w / 2, -d / 2, d / 2, 0, h);
}

export function sofa(F, M, w, fab = M.fabricGrey, cushions = [M.fabricMustard, M.fabricBlue]) {
  const d = 0.92;
  F.rbox(fab, -w / 2, w / 2, -d / 2, d / 2, 0.1, 0.4, 0.06);
  F.rbox(fab, -w / 2, w / 2, d / 2 - 0.22, d / 2, 0.3, 0.82, 0.08);
  F.rbox(fab, -w / 2, -w / 2 + 0.2, -d / 2, d / 2, 0.3, 0.62, 0.07);
  F.rbox(fab, w / 2 - 0.2, w / 2, -d / 2, d / 2, 0.3, 0.62, 0.07);
  const n = Math.max(2, Math.round((w - 0.4) / 0.75));
  const cw = (w - 0.4) / n;
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + 0.2 + i * cw;
    F.rbox(fab, x0 + 0.01, x0 + cw - 0.01, -d / 2 + 0.02, d / 2 - 0.22, 0.38, 0.5, 0.05);
    F.rbox(fab, x0 + 0.02, x0 + cw - 0.02, d / 2 - 0.36, d / 2 - 0.2, 0.48, 0.8, 0.07);
  }
  cushions.forEach((c, i) => {
    const x = i % 2 === 0 ? -w / 2 + 0.42 : w / 2 - 0.42;
    F.sub(x, 0.12, 0.66, i % 2 ? -0.25 : 0.25).rbox(c, -0.2, 0.2, -0.07, 0.07, -0.19, 0.19, 0.06);
  });
  for (const [x, y] of [[-w / 2 + 0.08, -d / 2 + 0.08], [w / 2 - 0.08, -d / 2 + 0.08], [-w / 2 + 0.08, d / 2 - 0.08], [w / 2 - 0.08, d / 2 - 0.08]]) F.cyl(M.woodDark, x, y, 0, 0.1, 0.025, 8);
  F.collide(-w / 2, w / 2, -d / 2, d / 2, 0, 0.8);
}

export function armchair(F, M, fab = M.fabricGreen) {
  F.rbox(fab, -0.4, 0.4, -0.4, 0.4, 0.14, 0.42, 0.07);
  F.rbox(fab, -0.4, 0.4, 0.22, 0.4, 0.3, 0.85, 0.08);
  F.rbox(fab, -0.4, -0.26, -0.4, 0.4, 0.3, 0.6, 0.06);
  F.rbox(fab, 0.26, 0.4, -0.4, 0.4, 0.3, 0.6, 0.06);
  for (const [x, y] of [[-0.33, -0.33], [0.33, -0.33], [-0.33, 0.33], [0.33, 0.33]]) F.cyl(M.woodLight, x, y, 0, 0.14, 0.02, 8);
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

// bed with its head at local +y
export function bed(F, M, w, len = 2.0, cover = M.fabricBlue, frameMat = M.woodLight) {
  F.box(frameMat, -w / 2 - 0.03, w / 2 + 0.03, -len / 2, len / 2 + 0.03, 0.12, 0.3);
  F.rbox(frameMat, -w / 2 - 0.03, w / 2 + 0.03, len / 2, len / 2 + 0.08, 0.1, 1.05, 0.03);
  F.rbox(M.fabricWhite, -w / 2, w / 2, -len / 2 + 0.02, len / 2, 0.3, 0.52, 0.07);
  F.rbox(cover, -w / 2 - 0.02, w / 2 + 0.02, -len / 2, len / 2 - 0.55, 0.36, 0.56, 0.07);
  const n = w > 1.2 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? 0 : (i ? 0.38 : -0.38) * (w / 1.6);
    F.rbox(M.fabricWhite, x - 0.3, x + 0.3, len / 2 - 0.45, len / 2 - 0.06, 0.5, 0.64, 0.07);
  }
  for (const [x, y] of [[-w / 2, -len / 2 + 0.05], [w / 2, -len / 2 + 0.05], [-w / 2, len / 2], [w / 2, len / 2]]) F.box(frameMat, x - 0.03, x + 0.03, y - 0.03, y + 0.03, 0, 0.12);
  F.collide(-w / 2 - 0.03, w / 2 + 0.03, -len / 2, len / 2 + 0.08, 0, 0.6);
}

export function nightstand(F, M, lampOn = true) {
  F.box(M.woodLight, -0.22, 0.22, -0.2, 0.2, 0.08, 0.5);
  F.box(M.woodDark, -0.2, 0.2, -0.205, -0.2, 0.3, 0.47);
  F.box(M.woodDark, -0.2, 0.2, -0.205, -0.2, 0.11, 0.28);
  for (const [x, y] of [[-0.18, -0.16], [0.18, -0.16], [-0.18, 0.16], [0.18, 0.16]]) F.cyl(M.woodDark, x, y, 0, 0.08, 0.015, 6);
  if (lampOn) tableLamp(F.sub(0, 0.03, 0.5), M);
  F.collide(-0.22, 0.22, -0.2, 0.2, 0, 0.5);
}

export function tableLamp(F, M) {
  F.cyl(M.brass, 0, 0, 0, 0.02, 0.07, 14);
  F.cyl(M.brass, 0, 0, 0.02, 0.28, 0.012, 8);
  F.cyl(M.lampShade, 0, 0, 0.26, 0.46, 0.12, 18, 0.085);
}

export function floorLamp(F, M) {
  F.cyl(M.iron, 0, 0, 0, 0.03, 0.15, 16);
  F.cyl(M.iron, 0, 0, 0.03, 1.5, 0.014, 8);
  F.cyl(M.lampShade, 0, 0, 1.42, 1.75, 0.2, 20, 0.15);
  F.collide(-0.1, 0.1, -0.1, 0.1, 0, 1.7);
}

// cabinet with door lines; front at local -y
export function cabinet(F, M, w, d, z0, z1, mat = M.cabinet, doors = 2, handle = M.steel, opts = {}) {
  F.box(mat, -w / 2, w / 2, -d / 2, d / 2, z0, z1);
  const dw = w / doors;
  for (let i = 0; i < doors; i++) {
    const x0 = -w / 2 + i * dw;
    F.box(opts.front || mat, x0 + 0.006, x0 + dw - 0.006, -d / 2 - 0.018, -d / 2, z0 + 0.006, z1 - 0.006);
    if (handle) {
      if (opts.drawer) F.box(handle, x0 + dw * 0.3, x0 + dw * 0.7, -d / 2 - 0.035, -d / 2 - 0.018, z1 - 0.07, z1 - 0.055);
      else {
        const hx = i % 2 === 0 ? x0 + dw - 0.05 : x0 + 0.05;
        const hz = opts.handleTop ? z0 + 0.12 : (z0 + z1) / 2;
        F.box(handle, hx - 0.006, hx + 0.006, -d / 2 - 0.035, -d / 2 - 0.018, hz - 0.07, hz + 0.07);
      }
    }
  }
  if (opts.collide !== false) F.collide(-w / 2, w / 2, -d / 2 - 0.02, d / 2, z0, z1);
}

export function books(F, M, x0, x1, y, z, depth = 0.16, seed = 1) {
  let x = x0, i = seed;
  while (x < x1 - 0.03) {
    const w = 0.022 + ((i * 37) % 5) * 0.006, h = 0.19 + ((i * 53) % 7) * 0.012;
    if ((i * 7) % 11 !== 0) F.box(M.books[(i * 5) % M.books.length], x, x + w, y - depth / 2, y + depth / 2, z, z + h);
    x += w + 0.002;
    i++;
  }
}

export function bookshelf(F, M, w, h, d = 0.3, mat = M.woodLight, shelves = 4, seed = 1, metal = null) {
  if (metal) { // black metal fittings: front uprights, top and bottom rails, a bracket under each shelf end
    for (const x0 of [-w / 2 - 0.003, w / 2 - 0.019]) F.box(metal, x0, x0 + 0.022, -d / 2 - 0.006, -d / 2 + 0.014, 0, h + 0.003);
    F.box(metal, -w / 2, w / 2, -d / 2 - 0.006, -d / 2 + 0.014, h - 0.019, h + 0.003); F.box(metal, -w / 2, w / 2, -d / 2 - 0.006, -d / 2 + 0.014, 0, 0.038);
    for (let i = 1; i < shelves; i++) { const z = 0.04 + (i * (h - 0.07)) / shelves; for (const x0 of [-w / 2 + 0.019, w / 2 - 0.064]) F.box(metal, x0, x0 + 0.045, -d / 2 - 0.005, -d / 2 + 0.003, z - 0.035, z + 0.026); }
  }
  F.box(mat, -w / 2, -w / 2 + 0.025, -d / 2, d / 2, 0, h);
  F.box(mat, w / 2 - 0.025, w / 2, -d / 2, d / 2, 0, h);
  F.box(mat, -w / 2, w / 2, d / 2 - 0.012, d / 2, 0, h);
  for (let i = 0; i <= shelves; i++) {
    const z = 0.04 + (i * (h - 0.07)) / shelves;
    F.box(mat, -w / 2 + 0.025, w / 2 - 0.025, -d / 2, d / 2 - 0.012, z, z + 0.025);
    if (i < shelves) {
      if ((i + seed) % 3 === 2) {
        plant(F.sub(-w / 4, 0, z + 0.025), M, 0.22, 'small');
        books(F, M, 0, w / 2 - 0.05, 0.02, z + 0.025, 0.17, seed + i * 3);
      } else books(F, M, -w / 2 + 0.04, w / 2 - 0.04 - ((i * 13 + seed) % 4) * 0.08, 0.02, z + 0.025, 0.17, seed + i * 5);
    }
  }
  F.collide(-w / 2, w / 2, -d / 2, d / 2, 0, h);
}

export function plant(F, M, h = 1.2, kind = 'bush', pot = M.terracotta) {
  if (kind === 'small') {
    F.cyl(pot, 0, 0, 0, 0.1, 0.05, 10, 0.065);
    F.blob(M.leaf, 0, 0, 0.17, 0.09, 1, 1, 1.1);
    F.blob(M.leafLight, 0.04, 0.02, 0.2, 0.06);
    return;
  }
  const pr = Math.min(0.22, h * 0.16), ph = Math.min(0.4, h * 0.3);
  F.cyl(pot, 0, 0, 0, ph, pr * 0.75, 14, pr);
  F.cyl(M.soil, 0, 0, ph - 0.02, ph - 0.01, pr * 0.92, 14);
  if (kind === 'tree') {
    F.cyl(M.bark, 0, 0, ph, h * 0.62, 0.018, 6);
    const r = h * 0.2;
    F.blob(M.leaf, 0, 0, h * 0.72, r, 1, 1, 1.15);
    F.blob(M.leafDark, r * 0.6, 0.1, h * 0.62, r * 0.7);
    F.blob(M.leafLight, -r * 0.5, -0.12, h * 0.82, r * 0.7);
    F.blob(M.leaf, 0.05, 0.2, h * 0.9, r * 0.55);
  } else if (kind === 'snake') {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, rr = pr * 0.55 * ((i % 3) / 2.5 + 0.2);
      const hh = h * (0.6 + ((i * 7) % 5) * 0.09);
      const g = new THREE.ConeGeometry(0.035, hh - ph, 4);
      F.geo(M.leafSolid, g, Math.cos(a) * rr, Math.sin(a) * rr, ph + (hh - ph) / 2, a, 1, 1, 0.35);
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
