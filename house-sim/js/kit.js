// Small furniture / prop kit built on the geometry accumulator.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Local frame: build an object in its own coordinates (x right, y "depth", z up), place with yaw.
export function frame(B, ox, oy, oz = 0, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const tp = (x, y) => [ox + x * c - y * s, oy + x * s + y * c];
  const F = {
    tp,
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

export function bookshelf(F, M, w, h, d = 0.3, mat = M.woodLight, shelves = 4, seed = 1) {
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
      F.geo(i % 2 ? M.leafDark : M.leaf, g, Math.cos(a) * rr, Math.sin(a) * rr, ph + (hh - ph) / 2, a, 1, 1, 0.35);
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
  const th = h - r * 1.25;
  F.cyl(M.bark, 0, 0, -0.2, th + r * 0.4, trunkR * 0.7, 8, trunkR);
  const pts = [[0, 0, 0, 1], [0.55, 0.2, -0.15, 0.72], [-0.5, 0.3, -0.1, 0.75], [0.15, -0.55, -0.2, 0.7], [-0.2, 0.5, 0.35, 0.62], [0.3, 0.1, 0.5, 0.6], [-0.35, -0.3, 0.4, 0.58]];
  pts.forEach(([x, y, z, s], i) => F.blob(i % 2 ? leafB : leafA, x * r, y * r, th + r * 0.75 + z * r, r * s * 0.82, 1, 1, 0.9));
  if (collide) F.collide(-trunkR, trunkR, -trunkR, trunkR, -0.5, th);
}

export function cypress(F, M, h, r = 0.45) {
  F.cyl(M.bark, 0, 0, -0.2, 0.5, 0.07, 6);
  const g = new THREE.ConeGeometry(r, h - 0.3, 9, 3);
  F.geo(M.leafDark, g, 0, 0, 0.3 + (h - 0.3) / 2);
  g.dispose();
  F.blob(M.leafDark, 0, 0, 0.75, r * 0.95, 1, 1, 1.5);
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

// simple, clean car. Front faces local +x. Origin at ground centre.
export function car(F, M, paint = M.carPaint, len = 4.3) {
  const w = 1.78, hw = w / 2, hl = len / 2;
  // body side profile, extruded across the width
  const prof = [[-hl, 0.32], [-hl + 0.05, 0.72], [-hl + 0.35, 0.86], [-hl + 0.75, 0.92], [-hl + 1.25, 1.42], [hl - 1.75, 1.46], [hl - 1.0, 0.98], [hl - 0.2, 0.84], [hl, 0.62], [hl, 0.3], [hl - 0.3, 0.2], [-hl + 0.3, 0.2]];
  const shape = new THREE.Shape(prof.map((p) => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(shape, { depth: w - 0.12, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -(w - 0.12) / 2);
  F.geo(paint, g, 0, 0, 0, 0, 1, 1, 1, true);
  g.dispose();
  // glass house
  const gp = [[-hl + 0.86, 0.95], [-hl + 1.3, 1.385], [hl - 1.8, 1.42], [hl - 1.12, 0.99]];
  const gs = new THREE.Shape(gp.map((p) => new THREE.Vector2(p[0], p[1])));
  const gg = new THREE.ExtrudeGeometry(gs, { depth: w + 0.012, bevelEnabled: false });
  gg.translate(0, 0, -(w + 0.012) / 2);
  F.geo(M.carGlass, gg, 0, 0, 0, 0, 1, 1, 1, true);
  gg.dispose();
  // windscreens
  F.beam(M.carGlass, [hl - 1.73, 0, 1.44], [hl - 1.04, 0, 1.0], w - 0.2, 0.03);
  F.beam(M.carGlass, [-hl + 1.23, 0, 1.4], [-hl + 0.78, 0, 0.95], w - 0.2, 0.03);
  // wheels
  const wheel = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 20);
  const hub = new THREE.CylinderGeometry(0.19, 0.19, 0.225, 14);
  wheel.rotateX(Math.PI / 2); hub.rotateX(Math.PI / 2);
  for (const x of [hl - 0.85, -hl + 0.8]) for (const y of [-hw + 0.08, hw - 0.08]) {
    const s = F.sub(x, y, 0.32);
    s.geo(M.rubber, wheel, 0, 0, 0, 0, 1, 1, 1, true);
    s.geo(M.steel, hub, 0, 0, 0, 0, 1, 1, 1, true);
  }
  wheel.dispose(); hub.dispose();
  // lights + plates
  F.box(M.headLight, hl - 0.02, hl + 0.05, -hw + 0.15, -hw + 0.55, 0.62, 0.76);
  F.box(M.headLight, hl - 0.02, hl + 0.05, hw - 0.55, hw - 0.15, 0.62, 0.76);
  F.box(M.black, hl + 0.03, hl + 0.06, -0.5, 0.5, 0.34, 0.56);
  F.box(M.tailLight, -hl - 0.03, -hl + 0.04, -hw + 0.12, -hw + 0.5, 0.7, 0.84);
  F.box(M.tailLight, -hl - 0.03, -hl + 0.04, hw - 0.5, hw - 0.12, 0.7, 0.84);
  F.box(M.flowerYellow, -hl - 0.065, -hl - 0.05, -0.26, 0.26, 0.42, 0.54);
  F.box(M.flowerYellow, hl + 0.06, hl + 0.075, -0.26, 0.26, 0.4, 0.52);
  // mirrors
  F.rbox(paint, hl - 1.45, hl - 1.3, -hw - 0.2, -hw - 0.03, 0.98, 1.08, 0.03);
  F.rbox(paint, hl - 1.45, hl - 1.3, hw + 0.03, hw + 0.2, 0.98, 1.08, 0.03);
  F.collide(-hl, hl, -hw, hw, 0, 1.45);
}

// a sleeping / sitting cat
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
