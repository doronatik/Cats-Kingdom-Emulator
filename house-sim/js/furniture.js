// Furniture and fittings for every room. Yaw convention for kit pieces: the front faces
// north at yaw 0, east at PI/2, south at PI, west at -PI/2.
import * as THREE from 'three';
import { frame, isMetal, chair, stool, table, sofa, armchair, rockingChair, bed, nightstand, tableLamp, floorLamp, cabinet, bookshelf, books, plant, cat } from './kit.js';
import { P } from './geo.js';
import { L1, L2 } from './house.js';

const N = 0, E = Math.PI / 2, S = Math.PI, W = -Math.PI / 2;

export function buildFurniture(B, M) {
  // furniture is built from the veneer timbers, not the structural plank textures
  M = Object.assign(Object.create(M), { wood: M.fWood, woodLight: M.fWoodLight, woodDark: M.fWoodDark, oak: M.fOak });
  B.mirrors = [];
  const mirror = (x, y, z, w, h, nx, ny) => {
    B.mirrors.push({ x: x + nx * 0.012, y: y + ny * 0.012, z, w, h, nx, ny });
    B.picture(M.woodDark, x + nx * 0.004, y + ny * 0.004, z, w + 0.07, h + 0.07, nx, ny);
  };
  const at = (x, y, z = 0, yaw = 0) => frame(B, x, y, z, yaw);
  // round wall mirror in a slim black frame; (nx, ny) = the wall's normal into the room
  const roundMirror = (x, y, zc, R, nx, ny) => {
    B.mirrors.push({ x: x + nx * 0.014, y: y + ny * 0.014, z: zc, w: 2 * R, h: 2 * R, nx, ny, round: true });
    const g = new THREE.CylinderGeometry(R + 0.02, R + 0.02, 0.012, 48);
    B.mesh(M.black, g, new THREE.Matrix4().compose(P(x + nx * 0.006, y + ny * 0.006, zc), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, ny)), new THREE.Vector3(1, 1, 1)));
    g.dispose();
  };
  // cube shelving unit ("kaveret"): cols x rows open cells holding books, boxes and a plant or two
  const cubes = (F, cols, rows, m = M.woodLight, seed = 0, d = 0.39) => {
    const t = 0.036, c = 0.335, dv = 0.016, w = 2 * t + cols * c + (cols - 1) * dv, h = 2 * t + rows * c + (rows - 1) * dv;
    const mv = m === M.woodLight ? M.fWoodLightV : m;
    F.box(mv, -w / 2, -w / 2 + t, -d / 2, d / 2, 0, h); F.box(mv, w / 2 - t, w / 2, -d / 2, d / 2, 0, h); F.box(mv, -w / 2 + t, w / 2 - t, d / 2 - 0.006, d / 2, t, h - t);
    F.box(m, -w / 2 + t, w / 2 - t, -d / 2, d / 2, 0, t); F.box(m, -w / 2 + t, w / 2 - t, -d / 2, d / 2, h - t, h);
    for (let i = 1; i < cols; i++) { const p = t + i * (c + dv) - dv; F.box(mv, -w / 2 + p, -w / 2 + p + dv, -d / 2, d / 2, t, h - t); }
    for (let i = 1; i < rows; i++) { const p = t + i * (c + dv) - dv; F.box(m, -w / 2 + t, w / 2 - t, -d / 2 + 0.001, d / 2 - 0.001, p, p + dv); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const x0 = -w / 2 + t + j * (c + dv) + 0.006, x1 = x0 + c - 0.012, z = t + i * (c + dv), k = i * cols + j + seed, q = k % 16;
      if (q === 1 || q === 14) { F.rbox(q === 1 ? M.wicker : M.fabricGrey, x0 + 0.008, x1 - 0.008, -d / 2 + 0.02, d / 2 - 0.03, z, z + c - 0.04, 0.015, 2); F.box(M.shadow, (x0 + x1) / 2 - 0.05, (x0 + x1) / 2 + 0.05, -d / 2 + 0.016, -d / 2 + 0.021, z + c - 0.12, z + c - 0.095); }
      else if (q === 7 || q === 12) plant(F.sub((x0 + x1) / 2, 0, z), M, 0.26, 'small', q === 7 ? M.ceramic : M.terracotta);
      else if (q === 10) { for (let b = 0; b < 4; b++) F.box(M.books[(b * 3 + 1) % M.books.length], x0 + 0.03, x1 - 0.05, -0.1, 0.09, z + b * 0.035, z + b * 0.035 + 0.032); }
      else books(F, M, x0, x1 - ((k * 7) % 3) * 0.05, 0.03, z, 0.2, 3 + k * 4);
    }
    F.collide(-w / 2, w / 2, -d / 2, d / 2, 0, h);
  };

  // pleated curtain panel between two plan points: a continuous wavy sheet, fuller towards the hem
  const curtain = (x0, y0, x1, y1, z0, z1, mat = M.curtain) => {
    const len = Math.hypot(x1 - x0, y1 - y0), waves = Math.max(2, Math.round(len / 0.08)), n = waves * 8, rows = 6;
    const ux = (x1 - x0) / len, uy = (y1 - y0) / len, pos = [], idx = [];
    for (let j = 0; j <= rows; j++) {
      const t = j / rows, z = z1 - (z1 - z0) * t, a = 0.024 * (0.7 + 0.45 * t);
      for (let i = 0; i <= n; i++) {
        const s = i / n, ph = s * waves * Math.PI * 2, off = a * Math.sin(ph) + 0.006 * Math.sin(ph * 0.37 + t * 3), al = len * s + 0.008 * t * Math.sin(ph * 0.5 + 1);
        const p = P(x0 + ux * al - uy * off, y0 + uy * al + ux * off, z); pos.push(p.x, p.y, p.z);
      }
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    B.mesh(mat, g, new THREE.Matrix4(), true); g.dispose();
    B.beam(mat, [x0, y0, z1 - 0.03], [x1, y1, z1 - 0.03], 0.06, 0.035);   // gathered heading
  };
  const rod = (x0, y0, x1, y1, z) => {
    const F = at(0, 0, 0), ux = (x1 - x0) / Math.hypot(x1 - x0, y1 - y0), uy = (y1 - y0) / Math.hypot(x1 - x0, y1 - y0);
    F.limb(M.blackMetal, [x0, y0, z], [x1, y1, z], 0.011, 0.011, 8);
    for (const [x, y] of [[x0, y0], [x1, y1]]) F.sphere(M.blackMetal, x, y, z, 0.02, 1, 1, 1, 8);
    for (const q of [0.06, 0.94]) { const x = x0 + (x1 - x0) * q, y = y0 + (y1 - y0) * q; F.limb(M.blackMetal, [x, y, z], [x + uy * 0.06, y - ux * 0.06, z], 0.007, 0.007, 6); F.limb(M.blackMetal, [x, y, z], [x - uy * 0.06, y + ux * 0.06, z], 0.007, 0.007, 6); }
  };

  // close-coupled toilet: pedestal and elongated bowl, seat and lid, cistern with a push button on its lid
  const toilet = (F, open = false) => {
    const bowl = new THREE.LatheGeometry([[0.001, 0], [0.125, 0], [0.132, 0.02], [0.115, 0.1], [0.125, 0.2], [0.165, 0.31], [0.182, 0.375], [0.178, 0.392], [0.001, 0.392]].map(([r, h]) => new THREE.Vector2(r, h)), 28);
    F.geo(M.whiteGloss, bowl, 0, -0.085, 0, 0, 1, 1, 1.22, true); bowl.dispose();
    F.rbox(M.whiteGloss, -0.115, 0.115, 0.0, 0.3, 0, 0.36, 0.03);
    if (open) { // seat down, lid up against the cistern, the bowl and its water visible
      const ring = new THREE.TorusGeometry(0.145, 0.034, 10, 28); ring.rotateX(Math.PI / 2);
      F.geo(M.whiteGloss, ring, 0, -0.085, 0.398, 0, 1, 0.55, 1.22, false); ring.dispose();
      F.sphere(M.paintGrey, 0, -0.085, 0.385, 0.13, 1, 1.22, 0.05); F.sphere(M.water, 0, -0.095, 0.391, 0.085, 1, 1.2, 0.05);
      F.cushion(M.whiteGloss, 0, 0.098, 0.635, 0.36, 0.44, 0.028, { p: 3, pinch: 0, lean: 0.07, n: 10 });
    } else F.cushion(M.whiteGloss, 0, -0.085, 0.418, 0.375, 0.465, 0.05, { p: 3.2, pinch: 0, n: 10 });
    F.rbox(M.whiteGloss, -0.19, 0.19, 0.125, 0.3, 0.36, 0.8, 0.03);
    F.rbox(M.whiteGloss, -0.198, 0.198, 0.115, 0.3, 0.795, 0.822, 0.01, 2);
    F.cyl(M.chrome, 0, 0.21, 0.822, 0.83, 0.032, 20); F.cyl(M.steel, -0.012, 0.21, 0.83, 0.833, 0.014, 12);
    F.collide(-0.2, 0.2, -0.32, 0.3, 0, 0.82);
  };
  // counter-top vessel basin (rim at z + 0.09) and a tall mixer tap behind it
  const vessel = (F, x, y, z, r = 0.17, sy = 0.82) => {
    const g = new THREE.LatheGeometry([[0.001, 0], [r * 0.55, 0], [r * 0.93, 0.06], [r, 0.085], [r * 0.965, 0.09], [r * 0.93, 0.082], [r * 0.6, 0.03], [r * 0.12, 0.016], [0.001, 0.016]].map(([a, h]) => new THREE.Vector2(a, h)), 32);
    F.geo(M.whiteGloss, g, x, y, z, 0, 1, 1, sy, true); g.dispose();
    F.cyl(M.chrome, x, y, z + 0.016, z + 0.019, 0.02, 14);
    const ty = y + r * sy + 0.05;
    F.cyl(M.chrome, x, ty, z, z + 0.02, 0.026, 16);
    F.tube(M.chrome, [[x, ty, z + 0.02], [x, ty, z + 0.2], [x, ty - 0.02, z + 0.25], [x, ty - 0.09, z + 0.255], [x, ty - 0.13, z + 0.225]], 0.011, 8);
    F.limb(M.chrome, [x + 0.012, ty, z + 0.12], [x + 0.06, ty, z + 0.14], 0.007, 0.006, 6);
  };
  const basin = (F, w = 0.5, withCab = true) => {
    if (withCab) cabinet(F, M, w, 0.42, 0.25, 0.8, M.woodLight, 2, M.blackMetal);
    F.rbox(M.whiteGloss, -w / 2 - 0.02, w / 2 + 0.02, -0.23, 0.21, 0.8, 0.835, 0.012, 2);
    vessel(F, 0, -0.03, 0.835, Math.min(0.17, w / 2 - 0.02), 0.85);
    if (!withCab) F.collide(-w / 2, w / 2, -0.23, 0.21, 0.3, 0.9);
  };
  const tv = (x, y, z, w, nx, ny) => {
    const h = w * 0.57;
    const F = at(x, y, z, Math.atan2(ny, nx) + Math.PI / 2); // local -y = facing direction
    F.rbox(M.blackMetal, -w / 2, w / 2, -0.02, 0.008, 0, h, 0.006, 1);
    F.box(M.blackMetal, -0.2, 0.2, 0.008, 0.015, h * 0.3, h * 0.7);
    B.picture(M.screen, x + nx * 0.0215, y + ny * 0.0215, z + h / 2 + 0.003, w - 0.014, h - 0.02, nx, ny);
  };
  // framed print with a mount
  const frameArt = (mat, x, y, z, w, h, nx, ny, fr = M.black) => {
    const F = at(x, y, z, Math.atan2(ny, nx) + Math.PI / 2), b = 0.018, m = Math.min(w, h) * 0.1;
    F.box(fr, -w / 2 - b, w / 2 + b, -0.03, 0.01, h / 2, h / 2 + b); F.box(fr, -w / 2 - b, w / 2 + b, -0.03, 0.01, -h / 2 - b, -h / 2);
    F.box(fr, -w / 2 - b, -w / 2, -0.03, 0.01, -h / 2, h / 2); F.box(fr, w / 2, w / 2 + b, -0.03, 0.01, -h / 2, h / 2);
    B.picture(M.paper, x + nx * 0.014, y + ny * 0.014, z, w, h, nx, ny);
    B.picture(mat, x + nx * 0.0155, y + ny * 0.0155, z, w - 2 * m, h - 2 * m, nx, ny);
  };
  // ---- desk things. A desk "faces" its wall: local -y is the wall side, the sitter is on +y.
  const desk = (F, w, d, top = M.woodLight, legs = top, drawers = 0) => {
    F.rbox(top, -w / 2, w / 2, -d / 2, d / 2, 0.72, 0.75, 0.005, 1);
    if (isMetal(legs)) for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) {
      for (const y of [-d / 2 + 0.04, d / 2 - 0.04]) F.box(legs, x - 0.012, x + 0.012, y - 0.012, y + 0.012, 0, 0.72);
      F.box(legs, x - 0.012, x + 0.012, -d / 2 + 0.04, d / 2 - 0.04, 0.696, 0.72); F.box(legs, x - 0.012, x + 0.012, -d / 2 + 0.04, d / 2 - 0.04, 0, 0.02);
    } else {
      const ix = w / 2 - 0.05, iy = d / 2 - 0.05, lv = legs === M.woodLight ? M.fWoodLightV : legs === M.wood ? M.fWoodV : legs;
      for (const [x, y] of [[-ix, -iy], [ix, -iy], [-ix, iy], [ix, iy]]) F.limb(lv, [x, y, 0], [x, y, 0.72], 0.013, 0.021, 8);
      for (const y of [-iy, iy]) F.box(legs, -ix, ix, y - 0.009, y + 0.009, 0.65, 0.72);
      for (const x of [-ix, ix]) F.box(legs, x - 0.009, x + 0.009, -iy, iy, 0.65, 0.72);
    }
    if (drawers) { // shallow drawer under the top, on the sitter's side
      const s = drawers; F.box(top, s * (w / 2 - 0.5), s * (w / 2 - 0.1), -d / 2 + 0.06, d / 2 - 0.02, 0.62, 0.72);
      F.box(M.shadow, s * (w / 2 - 0.498), s * (w / 2 - 0.102), d / 2 - 0.02, d / 2 - 0.017, 0.625, 0.716); F.rbox(top, s * (w / 2 - 0.495), s * (w / 2 - 0.105), d / 2 - 0.018, d / 2 - 0.004, 0.628, 0.714, 0.003, 1);
      F.sphere(M.blackMetal, s * (w / 2 - 0.3), d / 2 + 0.004, 0.67, 0.011, 1, 0.8, 1, 8);
    }
    F.collide(-w / 2, w / 2, -d / 2, d / 2, 0, 0.75);
  };
  const monitor = (F, x, yb, w = 0.56) => {   // yb = back of the panel; the screen faces +y
    const h = w * 0.58;
    F.rbox(M.blackMetal, x - 0.11, x + 0.11, yb - 0.03, yb + 0.13, 0.75, 0.76, 0.004, 1);
    F.box(M.blackMetal, x - 0.022, x + 0.022, yb - 0.012, yb, 0.76, 0.98);
    F.rbox(M.black, x - w / 2, x + w / 2, yb, yb + 0.022, 0.86, 0.86 + h, 0.005, 1);
    F.box(M.screenOn, x - w / 2 + 0.008, x + w / 2 - 0.008, yb + 0.022, yb + 0.0235, 0.872, 0.852 + h);
  };
  const keyboard = (F, x, y, m = M.black) => {
    F.rbox(m, x - 0.21, x + 0.21, y - 0.065, y + 0.065, 0.75, 0.764, 0.005, 1);
    for (let r = 0; r < 4; r++) F.box(m === M.black ? M.alu : M.plasticGrey, x - 0.2, x + 0.2, y - 0.056 + r * 0.03, y - 0.034 + r * 0.03, 0.764, 0.767);
    F.cushion(m, x + 0.3, y + 0.01, 0.764, 0.06, 0.1, 0.032, { p: 2.4, pinch: 0, n: 6 });
  };
  const laptop = (F, x, y) => {   // hinge towards -y
    F.rbox(M.steel, x - 0.16, x + 0.16, y - 0.11, y + 0.11, 0.75, 0.762, 0.005, 1);
    F.box(M.alu, x - 0.14, x + 0.14, y - 0.085, y + 0.02, 0.762, 0.7635); F.box(M.alu, x - 0.05, x + 0.05, y + 0.04, y + 0.095, 0.762, 0.7632);
    F.extrude(M.steel, [[-0.16, 0], [0.16, 0], [0.16, 0.007], [-0.16, 0.007]], 0.76, 0.975, { x, y: y - 0.11, lean: -0.3, bevel: 0.002, bevelSeg: 1 });
    F.extrude(M.screenOn, [[-0.15, 0.007], [0.15, 0.007], [0.15, 0.0085], [-0.15, 0.0085]], 0.77, 0.965, { x, y: y - 0.11, lean: -0.3, bevel: 0 });
  };
  const penCup = (F, x, y) => {
    F.lathe(M.blackMetal, [[0.001, 0], [0.035, 0], [0.035, 0.09], [0.031, 0.09], [0.031, 0.006], [0.001, 0.006]], x, y, 0.75, 14);
    for (const [dx, dy, m] of [[0.01, 0.0, M.flowerYellow], [-0.012, 0.008, M.fabricBlue], [0.0, -0.014, M.flowerRed], [-0.006, -0.004, M.black]]) F.limb(m, [x + dx, y + dy, 0.76], [x + dx * 2.2, y + dy * 2.2, 0.9], 0.0035, 0.0035, 5);
  };

  // =========================================================== GROUND FLOOR
  // ---- living room
  sofa(at(4.4, 1.25, 0, S), M, 2.35, M.fabricGrey, [M.fabricMustard, M.fabricBlue]);
  rockingChair(at(2.75, 1.7, 0, 2.4), M, M.fabricGrey, M.oak);
  { // two round coffee tables: oak, and a smaller black one
    const F = at(4.2, 2.65, 0);
    F.lathe(M.oak, [[0.001, 0.37], [0.435, 0.37], [0.45, 0.38], [0.45, 0.4], [0.44, 0.41], [0.001, 0.41]], 0, 0, 0, 48);
    for (const a of [0.5, 2.6, 4.7]) F.limb(M.fOakV, [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0], [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.37], 0.014, 0.022, 8);
    plant(F.sub(-0.12, 0.08, 0.41), M, 0.25, 'small', M.ceramic);
    F.box(M.books[1], 0.02, 0.28, -0.2, 0.0, 0.41, 0.44); F.box(M.paper, 0.023, 0.277, -0.203, -0.003, 0.414, 0.436); F.box(M.books[4], 0.04, 0.26, -0.18, -0.02, 0.44, 0.465); F.box(M.paper, 0.043, 0.257, -0.183, -0.023, 0.444, 0.461);
    F.collide(-0.38, 0.38, -0.38, 0.38, 0, 0.41);
    const G = at(4.95, 2.95, 0);
    G.lathe(M.blackMetal, [[0.001, 0.46], [0.262, 0.46], [0.27, 0.466], [0.27, 0.48], [0.262, 0.485], [0.001, 0.485]], 0, 0, 0, 36);
    for (const a of [0.2, 2.3, 4.4]) G.limb(M.blackMetal, [Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0], [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.46], 0.008, 0.008, 6);
    G.lathe(M.ceramic, [[0.001, 0], [0.036, 0], [0.04, 0.08], [0.036, 0.08], [0.033, 0.008], [0.001, 0.008]], 0.05, -0.03, 0.485, 14);
    G.collide(-0.23, 0.23, -0.23, 0.23, 0, 0.485); }
  // media unit + TV on the stair wall
  { const F = at(4.6, 4.2, 0, N);
    cabinet(F, M, 1.8, 0.38, 0.12, 0.5, M.woodLight, 3, null, { front: M.wood });
    for (const x of [-0.8, 0.8]) for (const y of [-0.13, 0.13]) F.limb(M.blackMetal, [x * 1.04, y * 1.15, 0], [x, y, 0.12], 0.008, 0.012, 8);
    F.rbox(M.blackMetal, -0.4, 0.4, -0.04, 0.05, 0.5, 0.56, 0.02);   // soundbar
    plant(F.sub(0.72, 0, 0.5), M, 0.35, 'small'); books(F, M, -0.85, -0.55, 0.0, 0.5, 0.18, 9); }
  tv(4.6, 4.385, 0.72, 1.3, 0, -1);
  // oak bookcases (2 m high) to the left of the sofa, against the north wall
  bookshelf(at(2.2, 0.36, 0, S), M, 0.55, 2.0, 0.3, M.oak, 5, 11, M.black);
  bookshelf(at(2.75, 0.36, 0, S), M, 0.55, 2.0, 0.3, M.oak, 5, 12, M.black);
  plant(at(5.92, 0.55), M, 1.7, 'tree');
  plant(at(5.75, 4.05), M, 1.1, 'snake');
  frameArt(M.art1, 6.195, 1.05, 1.55, 0.9, 0.65, -1, 0);
  rod(6.15, 1.6, 6.15, 4.2, 2.42); curtain(6.15, 1.65, 6.15, 2.0, 0.03, 2.42); curtain(6.15, 3.8, 6.15, 4.18, 0.03, 2.42);
  rod(3.04, 0.26, 6.0, 0.26, 2.4); curtain(3.05, 0.26, 3.12, 0.26, 0.6, 2.4); curtain(5.8, 0.26, 5.98, 0.26, 0.6, 2.4);

  // ---- dining corner by the diagonal window
  { // round oak table with six turquoise chairs pushed in; the one the ginger cat sleeps on stands a little further out
    const F = at(1.4, 3.0, 0, N);
    F.lathe(M.oak, [[0.001, 0.708], [0.58, 0.708], [0.6, 0.722], [0.6, 0.74], [0.59, 0.75], [0.001, 0.75]], 0, 0, 0, 56);
    F.lathe(M.fOakV, [[0.001, 0], [0.3, 0], [0.3, 0.018], [0.17, 0.045], [0.08, 0.12], [0.062, 0.36], [0.07, 0.62], [0.15, 0.708], [0.001, 0.708]], 0, 0, 0, 28);
    F.lathe(M.ceramicSand, [[0.001, 0], [0.05, 0], [0.075, 0.07], [0.06, 0.16], [0.03, 0.2], [0.036, 0.215], [0.028, 0.215], [0.022, 0.2]], 0, 0, 0.75, 20);   // vase with a few branches
    for (const [dx, dy, hh] of [[0.05, 0.02, 0.5], [-0.06, 0.04, 0.44], [0.0, -0.07, 0.56]]) { F.limb(M.bark, [0, 0, 0.94], [dx, dy, 0.75 + hh], 0.004, 0.003, 5); F.blob(M.leafOlive, dx, dy, 0.75 + hh, 0.1, 1, 1, 1.2); }
    F.collide(-0.5, 0.5, -0.5, 0.5, 0, 0.75);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + (i * Math.PI) / 3, r = i === 4 ? 0.8 : 0.62;
      chair(F.sub(-Math.sin(a) * r, Math.cos(a) * r, 0, a), M, M.fabricTurquoise, M.black);
    } }
  { // split air-conditioner high on the west wall, above the dining corner
    const F = at(0.2, 3.5, 2.4, E);
    F.rbox(M.white, -0.46, 0.46, -0.21, 0, 0, 0.3, 0.05);
    F.box(M.ironGrey, -0.4, 0.4, -0.2, -0.05, 0.3, 0.303);           // intake grille on top
    F.box(M.ironGrey, -0.41, 0.41, -0.2, -0.09, -0.004, 0.004);      // outlet slot underneath
    F.rbox(M.white, -0.42, 0.42, -0.225, -0.2, 0.015, 0.075, 0.01);   // louvre flap
    F.box(M.steel, 0.3, 0.38, -0.213, -0.209, 0.2, 0.215);
    B.box(0.2, 0.235, 3.02, 3.07, 2.7, 2.85, M.white);                // pipe trunking up to the ceiling
  }
  frameArt(M.art3, 0.205, 3.4, 1.55, 0.5, 0.7, 1, 0, M.woodLight);

  // ---- entrance hall
  B.rug(M.rug2, 0.55, 2.55, 5.05, 5.95, 0.012);
  B.rug(M.fabricDark, 0.25, 0.75, 5.1, 5.8, 0.013);
  { B.cyl(M.iron, 0.36, 6.62, 0, 0.5, 0.1, 12, 0.11); B.cyl(M.fabricBlue, 0.33, 6.6, 0.3, 0.92, 0.012, 6); B.cyl(M.fabricDark, 0.39, 6.65, 0.3, 0.88, 0.012, 6); }
  for (let i = 0; i < 4; i++) B.box(0.2, 0.25, 6.5 + i * 0.12, 6.52 + i * 0.12, 1.68, 1.7, M.brass);
  B.box(0.21, 0.27, 6.47, 6.6, 1.15, 1.7, M.fabricMustard); B.box(0.21, 0.26, 6.7, 6.88, 1.05, 1.7, M.fabricDark);

  // ---- kitchen
  { // east run (sink under the window) and south run (gas hob in the south-east corner); cream stone tops.
    // West end of the south run: tall oven unit in the corner, then the fridge. White framed (Shaker) fronts with black bar pulls.
    const base = M.laminate, top = M.counter, hd = M.blackMetal, SH = { shaker: true, hbar: true };
    cabinet(at(5.5, 6.975, 0, W), M, 1.15, 0.6, 0.1, 0.86, base, 2, hd, SH);
    cabinet(at(5.5, 7.9, 0, W), M, 0.7, 0.6, 0.1, 0.66, base, 2, hd, SH);
    B.box(5.182, 5.2, 7.556, 8.244, 0.666, 0.854, base);
    // dishwasher with a silver front, at the south end of the east run next to the corner
    B.box(5.2, 5.8, 8.25, 9.5, 0.1, 0.86, base); B.collide(5.18, 5.8, 8.25, 9.5, 0, 0.86);
    B.box(5.178, 5.2, 8.276, 8.884, 0.106, 0.854, M.steel); B.box(5.175, 5.178, 8.3, 8.86, 0.795, 0.84, M.blackGloss);
    B.box(5.148, 5.162, 8.36, 8.8, 0.735, 0.75, M.chrome); for (const y of [8.38, 8.78]) B.box(5.16, 5.178, y - 0.008, y + 0.008, 0.735, 0.75, M.chrome);
    B.box(5.24, 5.78, 6.4, 9.5, 0, 0.1, M.brickTile);
    // counter with a cut-out for the sink
    const sx0 = 5.28, sx1 = 5.72, sy0 = 7.58, sy1 = 8.22, sb = 0.7, syc = (sy0 + sy1) / 2;
    B.box(5.17, 5.8, 6.4, sy0, 0.86, 0.9, top); B.box(5.17, 5.8, sy1, 9.5, 0.86, 0.9, top);
    B.box(5.17, sx0, sy0, sy1, 0.86, 0.9, top); B.box(sx1, 5.8, sy0, sy1, 0.86, 0.9, top);
    // south run, from the fridge eastwards: a door, a stack of three drawers, a double unit and a single door up to the hob corner
    const sr = (xc, w, z0, z1, n, o) => cabinet(at(xc, 9.2, 0, N), M, w, 0.6, z0, z1, base, n, hd, { ...SH, ...o });
    sr(2.95, 0.6, 0.1, 0.86, 1);
    sr(3.475, 0.45, 0.1, 0.5, 1, { drawer: true }); sr(3.475, 0.45, 0.5, 0.68, 1, { drawer: true, collide: false }); sr(3.475, 0.45, 0.68, 0.86, 1, { drawer: true, collide: false });
    sr(4.15, 0.9, 0.1, 0.86, 2); sr(4.9, 0.6, 0.1, 0.86, 1);
    B.collide(2.65, 5.2, 8.88, 9.5, 0.1, 0.86);
    B.box(2.65, 5.2, 8.94, 9.48, 0, 0.1, M.brickTile);
    B.box(2.65, 5.2, 8.87, 9.5, 0.86, 0.9, top);
    // sink: a recessed stainless bowl with a rim, a drain and a swan-neck mixer tap
    B.box(sx0, sx1, sy0, sy1, sb - 0.012, sb, M.steel);
    B.box(sx0, sx0 + 0.012, sy0, sy1, sb, 0.9, M.steel); B.box(sx1 - 0.012, sx1, sy0, sy1, sb, 0.9, M.steel);
    B.box(sx0, sx1, sy0, sy0 + 0.012, sb, 0.9, M.steel); B.box(sx0, sx1, sy1 - 0.012, sy1, sb, 0.9, M.steel);
    B.box(sx0 - 0.018, sx0 + 0.012, sy0 - 0.018, sy1 + 0.018, 0.9, 0.904, M.steel); B.box(sx1 - 0.012, sx1 + 0.018, sy0 - 0.018, sy1 + 0.018, 0.9, 0.904, M.steel);
    B.box(sx0, sx1, sy0 - 0.018, sy0 + 0.012, 0.9, 0.904, M.steel); B.box(sx0, sx1, sy1 - 0.012, sy1 + 0.018, 0.9, 0.904, M.steel);
    B.cyl(M.chrome, 5.5, syc, sb, sb + 0.004, 0.045, 20); B.cyl(M.black, 5.5, syc, sb + 0.004, sb + 0.006, 0.026, 14);
    { const tx = 5.762, ty = syc;
      B.cyl(M.chrome, tx, ty, 0.9, 0.94, 0.026, 16); B.cyl(M.chrome, tx, ty, 0.94, 1.2, 0.014, 12);
      const arc = [[tx, 1.2], [tx - 0.025, 1.27], [tx - 0.08, 1.31], [tx - 0.15, 1.305], [tx - 0.2, 1.26], [tx - 0.215, 1.19]];
      for (let i = 0; i < arc.length - 1; i++) B.beam(M.chrome, [arc[i][0], ty, arc[i][1]], [arc[i + 1][0], ty, arc[i + 1][1]], 0.026, 0.026);
      B.beam(M.chrome, [tx, ty + 0.02, 0.95], [tx - 0.02, ty + 0.1, 0.985], 0.016, 0.016); }
    B.cyl(M.whiteGloss, 5.755, 8.13, 0.904, 1.04, 0.022, 10); B.cyl(M.black, 5.755, 8.13, 1.04, 1.07, 0.008, 6);   // soap
    // gas hob set diagonally in the south-east corner of the worktop: steel plate, four burners with cast-iron pan supports, knobs in front
    { const F = at(5.3, 9.0, 0, -Math.PI / 4);
      F.box(M.steel, -0.3, 0.3, -0.24, 0.24, 0.9, 0.908);
      for (const [x, y] of [[-0.15, -0.1], [0.15, -0.1], [-0.15, 0.13], [0.15, 0.13]]) {
        F.cyl(M.black, x, y, 0.908, 0.922, 0.05, 16); F.cyl(M.brass, x, y, 0.922, 0.93, 0.032, 14);
        F.box(M.iron, x - 0.1, x + 0.1, y - 0.006, y + 0.006, 0.936, 0.948); F.box(M.iron, x - 0.006, x + 0.006, y - 0.1, y + 0.1, 0.936, 0.948);
        for (const [dx, dy] of [[-0.1, 0], [0.1, 0], [0, -0.1], [0, 0.1]]) F.box(M.iron, x + dx - 0.006, x + dx + 0.006, y + dy - 0.006, y + dy + 0.006, 0.908, 0.94);
      }
      for (let i = 0; i < 4; i++) F.cyl(M.black, -0.135 + i * 0.09, -0.215, 0.908, 0.93, 0.016, 10);
      F.cyl(M.steel, 0.15, 0.13, 0.948, 1.06, 0.1, 18); F.cyl(M.black, 0.15, 0.13, 1.06, 1.075, 0.105, 18); F.box(M.black, -0.05, 0.06, 0.12, 0.14, 1.02, 1.04); }
    // tall oven unit: two drawers, the built-in oven, and two cupboards above it up to the top of the wall cabinets
    { const F = at(1.61, 9.2, 0, N);
      F.box(M.brickTile, -0.28, 0.28, -0.26, 0.28, 0, 0.1);
      cabinet(F, M, 0.6, 0.6, 0.1, 0.4, base, 1, hd, { ...SH, drawer: true, collide: false });
      cabinet(F, M, 0.6, 0.6, 0.4, 0.7, base, 1, hd, { ...SH, drawer: true, collide: false });
      F.box(base, -0.3, 0.3, -0.298, 0.3, 0.7, 1.34);
      F.rbox(M.blackGloss, -0.296, 0.296, -0.322, -0.3, 0.71, 1.33, 0.004, 1);
      F.box(M.black, -0.23, 0.23, -0.3235, -0.322, 0.78, 1.13);                       // oven window
      F.box(M.screenOn, -0.05, 0.05, -0.3235, -0.322, 1.245, 1.275);                  // clock
      for (const x of [-0.19, 0.19]) F.limb(M.steel, [x, -0.322, 1.26], [x, -0.342, 1.26], 0.017, 0.015, 14);
      F.limb(M.steel, [-0.24, -0.36, 1.18], [0.24, -0.36, 1.18], 0.008, 0.008, 8); for (const x of [-0.2, 0.2]) F.limb(M.steel, [x, -0.322, 1.18], [x, -0.36, 1.18], 0.006, 0.006, 6);
      cabinet(F, M, 0.6, 0.6, 1.34, 1.86, base, 1, hd, { ...SH, handleTop: true, collide: false });
      cabinet(F, M, 0.6, 0.6, 1.86, 2.25, base, 1, hd, { ...SH, handleTop: true, collide: false });
      F.collide(-0.3, 0.3, -0.32, 0.3, 0, 2.25); }
    // wall cabinets (none over the gas hob; no extractor hood). South run: two rows of lift-up flaps with frosted panes.
    { const F = at(3.5, 9.325, 0, N), w = 1.7, d = 0.35, fy = -d / 2;
      F.box(base, -w / 2, w / 2, fy + 0.002, d / 2, 1.45, 2.25);
      F.box(M.shadow, -w / 2 + 0.003, w / 2 - 0.003, fy - 0.003, fy + 0.003, 1.453, 2.247);
      for (let c = 0; c < 2; c++) for (let r = 0; r < 2; r++) {
        const x0 = -w / 2 + (c * w) / 2 + 0.002, x1 = x0 + w / 2 - 0.004, a = 1.45 + r * 0.4 + 0.002, b = a + 0.396, fw = 0.05, xm = (x0 + x1) / 2;
        F.box(base, x0, x1, fy - 0.024, fy - 0.003, a, a + fw); F.box(base, x0, x1, fy - 0.024, fy - 0.003, b - fw, b);
        F.box(base, x0, x0 + fw, fy - 0.024, fy - 0.003, a + fw, b - fw); F.box(base, x1 - fw, x1, fy - 0.024, fy - 0.003, a + fw, b - fw);
        F.box(M.frostPane, x0 + fw, x1 - fw, fy - 0.014, fy - 0.003, a + fw, b - fw);
        F.limb(M.steel, [xm - 0.2, fy - 0.048, a + 0.025], [xm + 0.2, fy - 0.048, a + 0.025], 0.006, 0.006, 8);
        for (const q of [-0.17, 0.17]) F.limb(M.steel, [xm + q, fy - 0.024, a + 0.025], [xm + q, fy - 0.048, a + 0.025], 0.004, 0.004, 6);
      } }
    cabinet(at(5.625, 6.95, 0, W), M, 1.1, 0.35, 1.45, 2.25, base, 2, hd, { ...SH, collide: false, handleTop: true });
    cabinet(at(2.3, 9.2, 0, N), M, 0.7, 0.6, 1.86, 2.25, base, 2, hd, { ...SH, collide: false, handleTop: true });
    // splashback: small beige bricks
    B.box(2.0, 5.8, 9.488, 9.5, 0.9, 1.45, M.brickTile); B.box(5.788, 5.8, 6.4, 9.5, 0.9, 1.05, M.brickTile); B.box(5.788, 5.8, 6.4, 7.75, 1.05, 1.45, M.brickTile);
    // fridge between the oven unit and the counter: stainless, freezer on top, in a dark niche; snapshots held by magnets on both doors
    { const Ff = at(2.3, 9.15, 0, N);
      Ff.box(M.black, -0.35, -0.336, -0.3, 0.35, 0, 1.86); Ff.box(M.black, 0.336, 0.35, -0.3, 0.35, 0, 1.86); Ff.box(M.black, -0.35, 0.35, -0.3, 0.35, 1.81, 1.86);
      Ff.rbox(M.steel, -0.33, 0.33, -0.3, 0.33, 0.03, 1.79, 0.012, 2); Ff.box(M.shadow, -0.31, 0.31, -0.29, 0.3, 0, 0.04);
      Ff.rbox(M.steel, -0.33, 0.33, -0.362, -0.305, 0.05, 1.19, 0.012, 2); Ff.rbox(M.steel, -0.33, 0.33, -0.362, -0.305, 1.205, 1.79, 0.012, 2);
      Ff.box(M.shadow, -0.326, 0.326, -0.356, -0.3, 1.186, 1.208);
      for (const [z0, z1] of [[0.76, 1.15], [1.24, 1.58]]) { Ff.limb(M.steel, [0.275, -0.395, z0], [0.275, -0.395, z1], 0.011, 0.011, 8); for (const z of [z0 + 0.04, z1 - 0.04]) Ff.limb(M.steel, [0.275, -0.362, z], [0.275, -0.395, z], 0.007, 0.007, 6); }
      Ff.box(M.black, -0.02, 0.03, -0.3632, -0.362, 1.5, 1.66);
      let sd = 11; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
      for (let i = 0; i < 17; i++) {
        const px = -0.24 + R() * 0.4, pz = i < 5 ? 1.3 + R() * 0.2 : 0.62 + R() * 0.48, sw = 0.03 + R() * 0.022, sh = sw * (R() < 0.5 ? 0.75 : 1.3);
        Ff.box(M.paper, px - sw, px + sw, -0.3634, -0.362, pz - sh, pz + sh); Ff.box(M.books[(i * 5 + 2) % M.books.length], px - sw + 0.005, px + sw - 0.005, -0.3642, -0.3634, pz - sh + 0.005, pz + sh - 0.005);
      }
      Ff.collide(-0.36, 0.36, -0.35, 0.35, 0, 1.9); }
    // small things on the counter
    B.cyl(M.steel, 5.5, 6.75, 0.9, 1.12, 0.07, 14, 0.06); B.box(5.42, 5.44, 6.72, 6.78, 0.98, 1.1, M.black);
    { const F = at(3.1, 9.25, 0.9);
      F.lathe(M.fWoodLight, [[0.001, 0], [0.07, 0], [0.15, 0.065], [0.142, 0.065], [0.07, 0.012], [0.001, 0.012]], 0, 0, 0, 24);
      for (const [x, y, m] of [[-0.04, -0.03, M.lemon], [0.05, 0.04, M.flowerRed], [0.02, -0.05, M.flowerYellow], [-0.07, 0.05, M.leafLight]]) F.sphere(m, x, y, 0.055, 0.04);
      const K = at(3.62, 9.27, 0.9);   // kettle on its base, and a coffee machine
      K.cyl(M.blackMetal, 0, 0, 0, 0.02, 0.085, 20);
      K.lathe(M.blackGloss, [[0.001, 0.02], [0.078, 0.02], [0.08, 0.04], [0.068, 0.19], [0.05, 0.225], [0.02, 0.24], [0.001, 0.24]], 0, 0, 0, 22);
      K.tube(M.black, [[0.07, 0, 0.19], [0.12, 0, 0.18], [0.125, 0, 0.1], [0.078, 0, 0.06]], 0.009, 6); K.limb(M.blackGloss, [-0.065, 0, 0.18], [-0.1, 0, 0.2], 0.014, 0.008, 8);
      const C = at(3.95, 9.3, 0.9);
      C.rbox(M.plasticGrey, -0.08, 0.08, -0.13, 0.11, 0, 0.27, 0.02); C.box(M.blackGloss, -0.07, 0.07, -0.132, -0.13, 0.12, 0.26); C.box(M.steel, -0.07, 0.07, -0.15, -0.06, 0.0, 0.012); C.cyl(M.whiteGloss, 0, -0.105, 0.012, 0.07, 0.028, 12);
    }
    plant(at(5.62, 7.25, 0.9), M, 0.3, 'small', M.ceramic); plant(at(5.66, 9.37, 0.9), M, 0.26, 'small');
  }
  // ---- pantry under the stairs: shelves on the east wall under the landing, crates under the first flight
  { const sh = M.woodLight;
    for (const z of [0.32, 0.7, 1.06]) B.box(5.78, 6.0, 4.55, 6.25, z, z + 0.028, sh);
    for (const y of [4.55, 5.4, 6.22]) B.box(5.78, 5.81, y, y + 0.03, 0, 1.09, sh);
    B.collide(5.78, 6.0, 4.5, 6.3, 0, 1.3);
    const jar = [M.flowerYellow, M.terracotta, M.fabricWhite, M.flowerRed, M.leafOlive, M.woodDark];
    for (let i = 0; i < 20; i++) {
      const z = [0.348, 0.728, 1.088][i % 3], y = 4.66 + (i * 0.37) % 1.5, k = i % jar.length;
      if (i % 4 === 3) B.box(5.82, 5.97, y - 0.07, y + 0.07, z, z + 0.2, jar[k]);
      else { B.cyl(M.glass, 5.89, y, z, z + 0.15, 0.045, 10); B.cyl(jar[k], 5.89, y, z + 0.005, z + 0.12, 0.04, 10); B.cyl(M.steel, 5.89, y, z + 0.15, z + 0.165, 0.047, 10); }
    }
    for (const y of [4.75, 5.15, 5.7]) B.box(5.8, 5.98, y - 0.16, y + 0.16, 0.01, 0.26, M.woodDark); // crates on the floor
    // storage under the first flight
    B.box(4.35, 4.85, 4.58, 5.0, 0, 0.36, M.woodDark); B.box(4.4, 4.8, 4.62, 4.96, 0.36, 0.6, M.fabricWhite);
    B.box(4.3, 4.8, 5.05, 5.36, 0, 0.3, M.plasticGrey);
    for (let i = 0; i < 6; i++) B.cyl(M.plasticGreen, 3.95 + (i % 3) * 0.11, 4.7 + ((i / 3) | 0) * 0.11, 0, 0.3, 0.045, 8);
  }
  B.collide(1.42, 2.0, 7.75, 8.62, 0, 0.4); // the cat eating by the fridge (model in cats.js)
  // ---- guest WC
  toilet(at(0.72, 9.15, 0, N));
  // small wall-hung hand basin on the west wall, clear of the door leaf
  { const F = at(0.345, 8.62, 0, E);
    F.rbox(M.whiteGloss, -0.16, 0.16, -0.155, 0.143, 0.79, 0.83, 0.012, 2);
    vessel(F, 0, -0.035, 0.83, 0.105, 0.85);
    F.cyl(M.chrome, 0, 0.06, 0.45, 0.79, 0.018, 8);
    F.collide(-0.16, 0.16, -0.155, 0.143, 0.3, 0.9); }
  mirror(0.205, 8.53, 1.5, 0.22, 0.5, 1, 0);
  B.box(1.08, 1.1, 8.3, 8.6, 0.95, 0.97, M.chrome); B.box(1.075, 1.095, 8.33, 8.57, 0.6, 0.96, M.fabricWhite);
  // service-closet room: floor-to-ceiling grey closets on the west wall, lower and upper doors with small knobs at the split
  { const F = at(0.35, 7.4, 0, E), d = 0.3, zs = 1.25, zt = 2.5;
    cabinet(F, M, 0.8, d, 0, zs, M.closetGrey, 2, null);
    cabinet(F, M, 0.8, d, zs, zt, M.closetGrey, 2, null, { collide: false });
    F.box(M.closetGrey, -0.4, 0.4, -d / 2 - 0.02, d / 2, zt, 2.85);
    for (const x of [-0.045, 0.045]) for (const z of [zs - 0.07, zs + 0.07]) {
      F.limb(M.steel, [x, -d / 2 - 0.02, z], [x, -d / 2 - 0.036, z], 0.005, 0.005, 6); F.sphere(M.steel, x, -d / 2 - 0.04, z, 0.013, 1, 0.8, 1, 10); }
    F.collide(-0.4, 0.4, -d / 2 - 0.02, d / 2, 0, 2.85); }
  B.cyl(M.whiteGloss, 0.95, 9.38, 0, 0.3, 0.07, 10);

  // =========================================================== FIRST FLOOR
  // ---- parents' room
  bed(at(5.39, 1.3, L1, S), M, 1.6, 2.0, M.fabricGreen, M.wood);   // against the east wall, head on the north wall
  nightstand(at(4.33, 0.45, L1, S), M);
  B.rug(M.rug3, 3.0, 4.5, 2.45, 3.6, L1 + 0.012);
  cabinet(at(5.9, 3.39, L1, W), M, 2.0, 0.6, 0, 2.4, M.white, 4, M.steel);   // wardrobe against the east wall, south of the bed
  { const F = at(4.4, 4.02, L1, S);   // desk on the south wall, left of the door; clear of the wardrobe doors and of the room door
    desk(F, 1.2, 0.56, M.woodLight, M.woodLight, 1); laptop(F, 0.05, -0.03); tableLamp(F.sub(-0.45, -0.12, 0.75), M, M.ceramicSand); penCup(F, 0.45, -0.17); }
  chair(at(4.4, 3.5, L1, S), M, M.fabricRose, M.woodLight);
  cubes(at(4.4, 4.15, L1 + 1.3, N), 3, 2, M.woodLight, 5, 0.3);   // storage cubes on the wall above the desk
  mirror(2.805, 2.9, L1 + 1.3, 0.6, 1.5, 1, 0);   // full-length mirror on the west wall
  rod(3.6, 0.26, 5.1, 0.26, L1 + 2.45); curtain(3.62, 0.26, 3.85, 0.26, L1 + 0.5, L1 + 2.45); curtain(4.85, 0.26, 5.08, 0.26, L1 + 0.5, L1 + 2.45);

  // ---- first-floor bathrooms: the family one (door from the lobby) and the en-suite north of it (door from the bedroom)
  const machine = (F, dryer) => {
    F.rbox(M.plasticWhite, -0.3, 0.3, -0.29, 0.3, 0.015, 0.85, 0.018, 2);
    for (const [x, y] of [[-0.25, -0.24], [0.25, -0.24], [-0.25, 0.25], [0.25, 0.25]]) F.cyl(M.black, x, y, 0, 0.02, 0.022, 8);
    const ring = new THREE.TorusGeometry(0.185, 0.028, 10, 32), glass = new THREE.SphereGeometry(0.165, 20, 12);
    F.geo(M.steel, ring, 0, -0.293, 0.42); F.geo(dryer ? M.blackGloss : M.carGlass, glass, 0, -0.275, 0.42, 0, 1, 1, 0.3); ring.dispose(); glass.dispose();
    F.box(M.shadow, -0.298, 0.298, -0.2925, -0.29, 0.698, 0.702);
    F.box(M.blackGloss, 0.0, 0.14, -0.2925, -0.29, 0.74, 0.81); F.limb(M.steel, [0.21, -0.29, 0.775], [0.21, -0.31, 0.775], 0.03, 0.027, 18);
    F.rbox(M.plasticWhite, -0.27, -0.08, -0.296, -0.288, 0.725, 0.825, 0.004, 1);
    F.collide(-0.3, 0.3, -0.3, 0.3, 0, 0.9);
  };
  // corner shower cabin against the east wall; ys = the y of its glazed front, the opposite side is a wall
  const shower = (x0, x1, y0, y1, z, ys) => {
    const gh = 2.0, yw = ys === y0 ? y1 : y0, yc = (y0 + y1) / 2;
    B.box(x0, x1, y0, y1, z, z + 0.04, M.whiteGloss); B.cyl(M.chrome, (x0 + x1) / 2, yc, z + 0.04, z + 0.043, 0.04, 12);
    B.box(x0 - 0.005, x0 + 0.005, y0, y1, z + 0.04, z + gh, M.glass);                   // fixed side pane
    B.box(x0, x1, ys - 0.005, ys + 0.005, z + 0.04, z + gh, M.glass);                   // front: pane and door
    for (const [p, q] of [[[x0, y0], [x0, y1]], [[x0, ys], [x1, ys]]]) B.beam(M.chrome, [p[0], p[1], z + gh], [q[0], q[1], z + gh], 0.02, 0.02);
    B.cyl(M.chrome, x0, ys, z + 0.04, z + gh, 0.012, 8); B.cyl(M.chrome, x0 + 0.42, ys, z + 0.04, z + gh, 0.006, 6);
    B.cyl(M.chrome, x1 - 0.12, ys + (ys === y0 ? -0.03 : 0.03), z + 0.95, z + 1.2, 0.01, 6);   // door handle
    B.cyl(M.chrome, x1 - 0.03, yc, z + 1.05, z + 2.08, 0.011, 8); B.beam(M.chrome, [x1 - 0.03, yc, z + 2.08], [x1 - 0.32, yc, z + 2.08], 0.02, 0.02);
    B.cyl(M.chrome, x1 - 0.32, yc, z + 2.04, z + 2.07, 0.1, 16); B.box(x1 - 0.06, x1 - 0.012, yc - 0.07, yc + 0.07, z + 1.05, z + 1.13, M.chrome);
    B.box(x1 - 0.1, x1 - 0.012, yw + (yw === y0 ? 0.03 : -0.31), yw + (yw === y0 ? 0.31 : -0.03), z + 1.25, z + 1.27, M.glass);   // shelf with bottles
    for (const [k, m] of [[0, M.fabricTeal], [1, M.flowerYellow], [2, M.whiteGloss]]) B.cyl(m, x1 - 0.06, yw + (yw === y0 ? 0.08 + k * 0.08 : -0.08 - k * 0.08), z + 1.27, z + 1.42 - k * 0.02, 0.025, 8);
    B.collide(x0, x1, y0, y1, z, z + gh);
  };
  // family bathroom: shower in the north-east corner, toilet by the north wall, a wide vanity in the south-west corner
  shower(1.9, 2.7, 2.2, 3.0, L1, 3.0);
  toilet(at(0.637, 2.645, L1, Math.atan2(2.7, -1.7)));   // back to the short diagonal wall
  { const F = at(0.9, 4.08, L1, N), w = 1.3;
    cabinet(F, M, w, 0.42, 0.25, 0.8, M.woodLight, 3, M.blackMetal);
    F.rbox(M.whiteGloss, -w / 2 - 0.01, w / 2 + 0.01, -0.235, 0.215, 0.8, 0.84, 0.012, 2);
    vessel(F, 0, -0.045, 0.84, 0.2, 0.78);
    F.cyl(M.whiteGloss, 0.48, 0.05, 0.84, 0.96, 0.03, 10); F.cyl(M.chrome, 0.48, 0.05, 0.96, 0.99, 0.012, 6);   // soap
    for (let i = 0; i < 3; i++) F.cushion(i % 2 ? M.fabricTeal : M.fabricWhite, -0.47, 0, 0.865 + i * 0.048, 0.24, 0.26, 0.052, { p: 4, pinch: 0, n: 8 }); }
  roundMirror(0.9, 4.3, L1 + 1.55, 0.36, 0, -1);
  B.rug(M.fabricTeal, 1.15, 1.8, 3.1, 3.55, L1 + 0.012);
  B.beam(M.chrome, [0.212, 3.0, L1 + 1.7], [0.212, 3.1, L1 + 1.7], 0.03, 0.03); B.box(0.215, 0.25, 2.92, 3.18, L1 + 1.1, L1 + 1.7, M.fabricWhite);   // towel on a hook
  // en-suite: shower in the south-east corner, toilet on the south wall, basin on a cabinet against the diagonal wall
  shower(2.5, 3.4, 1.2, 2.1, L1, 1.2);
  toilet(at(1.4, 1.8, L1, N));
  { const DG = Math.hypot(1.7, 2.7), nx = 2.7 / DG, ny = 1.7 / DG, yawD = Math.atan2(2.7, -1.7);
    const dW = (t, off) => [1.811 - (1.7 / DG) * t + nx * off, 0.2 + (2.7 / DG) * t + ny * off];   // t from the north end of the diagonal wall, off into the room
    const bp = dW(0.58, 0.22), mp = dW(0.58, 0);
    basin(at(bp[0], bp[1], L1, yawD), 0.6, true);
    roundMirror(mp[0], mp[1], L1 + 1.5, 0.27, nx, ny); }
  B.rug(M.fabricWhite, 2.3, 3.0, 0.55, 1.05, L1 + 0.012);

  // ---- hall (first-floor lobby): a reading corner
  plant(at(1.1, 6.05, L1), M, 1.1, 'snake');
  cubes(at(0.335, 4.6, L1, S), 4, 4);   // light-brown cube shelving ("kaveret", 4 x 4) with books on the north wall, pushed up to the west wall
  B.rug(M.rug1, 0.5, 2.6, 4.85, 6.0, L1 + 0.012);
  frameArt(M.art1, 1.0, 6.195, L1 + 1.55, 0.6, 0.45, 0, -1, M.woodLight);
  frameArt(M.art3, 0.45, 6.195, L1 + 1.55, 0.3, 0.45, 0, -1, M.woodLight);

  // ---- bedroom (south-west)
  bed(at(-0.24, 8.38, L1, N), M, 0.9, 2.0, M.fabricBlue, M.woodLight);   // along the window wall, head to the south
  { const F = at(2.02, 8.15, L1, E);            // desk on the east wall, parallel to the bed
    desk(F, 1.3, 0.56, M.woodLight, M.woodLight, -1); laptop(F, 0, -0.03);
    books(F, M, 0.3, 0.58, -0.16, 0.75, 0.16, 4); F.box(M.blackMetal, 0.28, 0.3, -0.24, -0.08, 0.75, 0.9); tableLamp(F.sub(-0.5, -0.12, 0.75), M, M.ceramicBlue); }
  chair(at(1.49, 8.15, L1, E), M, M.fabricMustard, M.woodLight);
  cabinet(at(0.12, 6.65, L1, S), M, 1.8, 0.5, 0, 2.3, M.white, 4, M.steel);   // wardrobe on the north wall, 50 cm from the foot of the bed
  B.rug(M.rug2, 0.35, 1.4, 7.3, 8.8, L1 + 0.012);
  frameArt(M.art2, -0.24, 9.495, L1 + 1.6, 0.7, 0.5, 0, -1, M.white);
  rod(-0.76, 7.1, -0.76, 9.1, L1 + 2.45); curtain(-0.76, 7.12, -0.76, 7.38, L1 + 0.6, L1 + 2.45, M.curtain); curtain(-0.76, 8.87, -0.76, 9.08, L1 + 0.6, L1 + 2.45, M.curtain);

  // ---- mamad (protected room): a bedroom
  bed(at(4.69, 8.89, L1, W), M, 1.2, 2.0, M.fabricTeal, M.wood, { headboard: false });   // a youth bed (1.2 m, no headboard) in the south-east corner, along the south wall, head to the east
  cabinet(at(2.81, 8.9, L1, E), M, 1.2, 0.6, 0, 2.3, M.white, 2, M.steel);   // wardrobe on the west wall, tight in the south-west corner
  { const F = at(5.09, 6.79, L1, N);                                          // desk on the north wall
    desk(F, 1.2, 0.56, M.wood, M.blackMetal); laptop(F, 0, -0.03);
    books(F, M, 0.3, 0.56, -0.16, 0.75, 0.16, 6); F.box(M.blackMetal, 0.28, 0.3, -0.24, -0.08, 0.75, 0.9); tableLamp(F.sub(-0.45, -0.12, 0.75), M); penCup(F, 0.2, 0.12); }
  chair(at(5.09, 7.32, L1, N), M, M.fabricDark, M.iron);
  cubes(at(4.04, 6.7, L1, S), 2, 4, M.woodLight, 3);                          // storage cubes on the north wall, beside the desk
  B.rug(M.rug1, 3.35, 4.75, 7.2, 8.15, L1 + 0.012);
  B.box(5.6, 5.7, 7.2, 7.5, L1 + 1.9, L1 + 2.3, M.aluWhite);   // filtration unit
  frameArt(M.art1, 4.5, 9.495, L1 + 1.6, 0.9, 0.6, 0, -1, M.black);

  // =========================================================== ATTIC
  // ---- north-west room: bathroom with the laundry corner
  { const z = L2;
    // tiled floor inside the room outline (west wall, the diagonal wall, north, east, south)
    B.prism([[0.2, 4.3], [0.2, 2.758], [1.811, 0.2], [2.7, 0.2], [2.7, 4.3]], z, z + 0.008, { top: M.bathTile, bottom: null, side: null });
    // shower in the south-east corner: tiled walls, glass to the north and (partly) to the west
    const x0 = 1.8, x1 = 2.7, y0 = 3.4, y1 = 4.3, gh = 2.0;
    B.box(x0, x1, y0, y1, z, z + 0.035, M.whiteGloss);
    B.cyl(M.chrome, 2.25, 3.85, z + 0.035, z + 0.038, 0.04, 12);
    B.box(x1 - 0.012, x1, y0, y1, z, z + 2.15, M.wallTile); B.box(x0, x1, y1 - 0.012, y1, z, z + 2.15, M.wallTile);
    B.box(x0, x1, y0 - 0.005, y0 + 0.005, z + 0.035, z + gh, M.glass);
    B.box(x0 - 0.005, x0 + 0.005, y0, y0 + 0.36, z + 0.035, z + gh, M.glass);
    B.beam(M.chrome, [x0, y0, z + gh], [x1, y0, z + gh], 0.02, 0.02); B.beam(M.chrome, [x0, y0, z + gh], [x0, y1, z + gh], 0.02, 0.02);
    B.beam(M.chrome, [x0, y0, z + 0.03], [x0, y0, z + gh], 0.02, 0.02);
    B.collide(x0, x1, y0 - 0.03, y0 + 0.03, z, z + gh, true); B.collide(x0 - 0.03, x0 + 0.03, y0, y0 + 0.36, z, z + gh, true);
    B.cyl(M.chrome, 2.66, 3.85, z + 1.0, z + 1.05, 0.035, 10);
    B.beam(M.chrome, [2.66, 3.85, z + 1.05], [2.66, 3.85, z + 2.1], 0.02, 0.02); B.beam(M.chrome, [2.66, 3.85, z + 2.1], [2.38, 3.85, z + 2.1], 0.02, 0.02);
    B.cyl(M.chrome, 2.38, 3.85, z + 2.05, z + 2.08, 0.11, 16);
    B.rug(M.fabricTeal, 1.15, 1.72, 3.7, 4.2, z + 0.016);
    // toilet with its back to the diagonal wall, and to its right the basin on a utility cabinet
    const yawD = Math.atan2(2.7, -1.7); // facing square off the diagonal wall, into the room
    const DG = Math.hypot(1.7, 2.7);
    const dW = (t, off) => [(1.7 / DG) * t + (2.7 / DG) * off, 2.7 - (2.7 / DG) * t + (1.7 / DG) * off]; // t along the wall's outer line, off into the room
    const tp = dW(0.75, 0.52), bp = dW(1.45, 0.42), mp = dW(1.45, 0.2);
    toilet(at(tp[0], tp[1], z, yawD), true);
    // a white planter standing on the cistern; its climber spreads over the whole wall behind
    { const pp = dW(0.75, 0.31), F = at(pp[0], pp[1], z + 0.835, yawD);
      F.rbox(M.whiteGloss, -0.18, 0.18, -0.07, 0.07, 0, 0.13, 0.015); F.box(M.soil, -0.165, 0.165, -0.055, 0.055, 0.12, 0.134);
      let sd = 5; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
      const wp = (t, h, out = 0.014) => { const p = dW(t, 0.2 + out); return [p[0], p[1], z + h]; };
      const vines = [
        [[0.66, 0.96, 0.1], [0.58, 1.14], [0.5, 1.4], [0.35, 1.65], [0.2, 1.95], [0.1, 2.15]],
        [[0.75, 0.96, 0.1], [0.75, 1.14], [0.78, 1.45], [0.7, 1.7], [0.62, 1.88]],
        [[0.85, 0.96, 0.1], [0.92, 1.14], [1.0, 1.4], [1.06, 1.62], [1.25, 1.7], [1.45, 1.655], [1.7, 1.55], [1.9, 1.42], [2.1, 1.3], [2.3, 1.19], [2.5, 1.07], [2.72, 0.97]],
        [[0.62, 0.96, 0.1], [0.52, 1.12], [0.4, 1.2], [0.25, 1.1], [0.12, 1.25], [0.09, 1.6]],
        [[0.6, 0.96, 0.12], [0.5, 1.0, 0.05], [0.42, 0.9], [0.3, 0.7], [0.2, 0.45], [0.12, 0.28]],
        [[0.9, 0.96, 0.12], [0.99, 1.0, 0.05], [1.04, 0.85], [1.03, 0.55], [1.06, 0.3]],
        [[1.02, 1.5], [0.92, 1.72], [0.86, 1.86]],
        [[1.85, 1.45], [1.9, 1.15], [1.95, 0.85], [2.05, 0.6]],
        [[2.3, 1.19], [2.36, 0.95], [2.45, 0.72]],
        [[0.3, 1.72], [0.42, 1.95], [0.5, 2.03]],
      ];
      for (const v of vines) for (let i = 0; i < v.length - 1; i++) {
        const [t0, h0, o0 = 0.014] = v[i], [t1, h1, o1 = 0.014] = v[i + 1], len = Math.hypot(t1 - t0, h1 - h0), n = Math.max(1, Math.round(len / 0.13));
        B.beam(M.leafSolid, wp(t0, h0, o0), wp(t1, h1, o1), 0.012, 0.012);
        for (let k = 0; k < n; k++) {
          const f = (k + 0.5) / n, t = t0 + (t1 - t0) * f + (R() - 0.5) * 0.06, h = h0 + (h1 - h0) * f + (R() - 0.5) * 0.06;
          const overMirror = t > 1.1 && t < 1.8 && h > 1.5, p = wp(t, h, 0.04 + (o0 + o1) / 2 - 0.014);
          at(p[0], p[1], p[2]).blob(R() < 0.5 ? M.leaf : M.leafLight, 0, 0, 0, overMirror ? 0.045 : 0.065 + R() * 0.03);
        }
      }
    }
    basin(at(bp[0], bp[1], z, yawD), 0.6, true);
    // large round mirror over the basin, in a slim black frame
    { const nx = 2.7 / DG, ny = 1.7 / DG, zc = z + 1.3, R = 0.32;
      B.mirrors.push({ x: mp[0] + nx * 0.014, y: mp[1] + ny * 0.014, z: zc, w: 2 * R, h: 2 * R, nx, ny, round: true });
      const g = new THREE.CylinderGeometry(R + 0.022, R + 0.022, 0.012, 48);
      B.mesh(M.black, g, new THREE.Matrix4().compose(P(mp[0] + nx * 0.006, mp[1] + ny * 0.006, zc), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, ny)), new THREE.Vector3(1, 1, 1)));
      g.dispose(); }
    // washing machine under the slope in the north-east corner, laundry basket beside it
    machine(at(2.36, 0.64, z, S), false);
    { const F = at(1.9, 1.15, z); F.lathe(M.wicker, [[0.001, 0], [0.19, 0], [0.2, 0.02], [0.235, 0.5], [0.225, 0.5], [0.19, 0.03], [0.001, 0.03]], 0, 0, 0, 20); F.cushion(M.fabricWhite, 0, 0, 0.47, 0.4, 0.4, 0.12, { p: 2.2, pinch: 0, n: 8 }); F.collide(-0.22, 0.22, -0.22, 0.22, 0, 0.55); }
    // towels on a rail by the shower
    B.beam(M.chrome, [1.0, 4.26, z + 1.25], [1.6, 4.26, z + 1.25], 0.018, 0.018); B.box(1.08, 1.5, 4.235, 4.285, z + 0.75, z + 1.27, M.fabricWhite);
  }
  { const F = at(1.5, 6.95, L2); const m = M.fabricBlue; F.sphere(m, 0, 0, 0.2, 0.38, 1, 1, 0.62); F.sphere(m, 0, 0.12, 0.42, 0.26, 1, 0.8, 0.7); F.collide(-0.3, 0.3, -0.3, 0.3, 0, 0.5); }
  // ---- the closed roof space (north-east), furnished as a bedroom: bed under the north slope
  bed(at(4.6, 1.75, L2, S), M, 1.6, 2.0, M.fabricTeal, M.woodLight);
  nightstand(at(3.52, 0.98, L2, S), M); nightstand(at(5.68, 0.98, L2, S), M);
  B.rug(M.rug3, 3.2, 6.0, 1.9, 3.7, L2 + 0.012);
  cabinet(at(5.05, 4.0, L2, N), M, 2.2, 0.6, 0, 2.3, M.white, 4, M.steel);   // white four-door wardrobe on the south wall, beside the door
  frameArt(M.art2, 6.195, 2.9, L2 + 1.4, 0.9, 0.6, -1, 0, M.woodLight);
  // ---- south attic room: bed along the west wall (head to the south), desk with a monitor at its foot on the north wall, wardrobe to the right
  bed(at(0.1, 6.4, L2, N), M, 0.9, 2.0, M.fabricGreen, M.woodLight);
  { const F = at(1.04, 4.77, L2, N);   // desk on the north wall, up against the wardrobe
    desk(F, 1.2, 0.52, M.woodLight, M.woodLight); monitor(F, 0, -0.17, 0.58); keyboard(F, -0.02, 0.1);
    books(F, M, -0.56, -0.38, -0.14, 0.75, 0.16, 6); F.box(M.blackMetal, -0.38, -0.36, -0.22, -0.06, 0.75, 0.9); penCup(F, 0.48, -0.14); }
  chair(at(1.04, 5.2, L2, N), M, M.fabricGrey, M.woodLight);
  cabinet(at(2.15, 4.75, L2, S), M, 1.0, 0.5, 0, 2.2, M.white, 2, M.steel);   // against the east wall
  bookshelf(at(2.16, 6.95, L2, W), M, 1.0, 0.95, 0.28, M.woodLight, 2, 3);
  B.rug(M.rug2, 0.75, 2.0, 5.45, 6.6, L2 + 0.012);

  // ---- roof terrace: AC condensers (as marked on the roof plan), a small sitting corner
  { const z = L2 - 0.1;
    for (const x of [4.35, 5.2]) { const F = at(x, 9.2, z, N); F.rbox(M.aluWhite, -0.38, 0.38, -0.16, 0.16, 0.08, 0.68, 0.02); const f = new THREE.CylinderGeometry(0.22, 0.22, 0.02, 20); f.rotateX(Math.PI / 2); F.geo(M.alu, f, -0.08, -0.165, 0.38); f.dispose(); F.collide(-0.38, 0.38, -0.16, 0.16, 0, 0.7); }
    table(at(4.6, 7.55, z), M, 0.6, 0.6, 0.55, M.deck, M.iron);
    chair(at(3.95, 7.55, z, E), M, M.fabricBeige, M.iron); chair(at(5.25, 7.55, z, W), M, M.fabricBeige, M.iron);
    plant(at(5.5, 6.85, z), M, 1.0, 'bush'); plant(at(2.85, 7.3, z), M, 0.8, 'snake'); }

  // =========================================================== lamp fixtures
  for (const l of B.lamps) {
    if (l.kind === 'pendant') {
      B.cyl(M.black, l.x, l.y, l.z - 0.5, l.z, 0.005, 4);
      B.cyl(M.lampShade, l.x, l.y, l.z - 0.78, l.z - 0.5, 0.22, 22, 0.1);
      B.cyl(M.bulb, l.x, l.y, l.z - 0.72, l.z - 0.62, 0.04, 8);
    } else if (l.kind === 'dining') {
      for (const dx of [-0.35, 0.35]) B.cyl(M.black, l.x + dx, l.y, l.z - 1.05, l.z, 0.004, 4);
      B.box(l.x - 0.5, l.x + 0.5, l.y - 0.04, l.y + 0.04, l.z - 1.11, l.z - 1.05, M.black);
      B.box(l.x - 0.48, l.x + 0.48, l.y - 0.03, l.y + 0.03, l.z - 1.12, l.z - 1.11, M.bulb);
    } else if (l.kind === 'flush' && l.slope) { // the same fitting, lying flat against a sloping ceiling
      const n = new THREE.Vector3(0, 1, -l.slope).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      const put = (mat, g, d) => { B.mesh(mat, g, new THREE.Matrix4().compose(P(l.x, l.y, l.z).addScaledVector(n, d), q, new THREE.Vector3(1, 1, 1))); g.dispose(); };
      put(M.white, new THREE.CylinderGeometry(0.24, 0.24, 0.045, 28), -0.0125);
      put(M.bulb, new THREE.CylinderGeometry(0.2, 0.17, 0.04, 28), -0.055);
    } else if (l.kind === 'ring') { // flush round fitting with a black rim
      B.cyl(M.black, l.x, l.y, l.z - 0.07, l.z + 0.01, 0.235, 36);
      B.cyl(M.bulb, l.x, l.y, l.z - 0.074, l.z - 0.07, 0.185, 36);
    } else if (l.kind === 'flush') { // ceiling-mounted round fitting
      B.cyl(M.white, l.x, l.y, l.z - 0.035, l.z + 0.01, 0.24, 28);
      B.cyl(M.bulb, l.x, l.y, l.z - 0.075, l.z - 0.035, 0.17, 28, 0.2);
    } else {
      B.cyl(M.white, l.x, l.y, l.z - 0.03, l.z + 0.02, 0.11, 18);
      B.cyl(M.bulb, l.x, l.y, l.z - 0.036, l.z - 0.03, 0.085, 18);
    }
  }
}
