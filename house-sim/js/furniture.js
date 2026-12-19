// Furniture and fittings for every room. Yaw convention for kit pieces: the front faces
// north at yaw 0, east at PI/2, south at PI, west at -PI/2.
import * as THREE from 'three';
import { frame, chair, stool, table, sofa, armchair, rockingChair, bed, nightstand, tableLamp, floorLamp, cabinet, bookshelf, books, plant, cat } from './kit.js';
import { P } from './geo.js';
import { L1, L2 } from './house.js';

const N = 0, E = Math.PI / 2, S = Math.PI, W = -Math.PI / 2;

export function buildFurniture(B, M) {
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
    F.box(m, -w / 2, -w / 2 + t, -d / 2, d / 2, 0, h); F.box(m, w / 2 - t, w / 2, -d / 2, d / 2, 0, h);
    F.box(m, -w / 2 + t, w / 2 - t, -d / 2, d / 2, 0, t); F.box(m, -w / 2 + t, w / 2 - t, -d / 2, d / 2, h - t, h);
    for (let i = 1; i < cols; i++) { const p = t + i * (c + dv) - dv; F.box(m, -w / 2 + p, -w / 2 + p + dv, -d / 2, d / 2, t, h - t); }
    for (let i = 1; i < rows; i++) { const p = t + i * (c + dv) - dv; F.box(m, -w / 2 + t, w / 2 - t, -d / 2 + 0.001, d / 2 - 0.001, p, p + dv); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const x0 = -w / 2 + t + j * (c + dv) + 0.006, x1 = x0 + c - 0.012, z = t + i * (c + dv), k = i * cols + j + seed, q = k % 16;
      if (q === 1 || q === 14) { F.box(q === 1 ? M.fabricBeige : M.fabricGrey, x0 + 0.01, x1 - 0.01, -d / 2 + 0.02, d / 2 - 0.03, z, z + c - 0.05); F.box(M.woodDark, (x0 + x1) / 2 - 0.05, (x0 + x1) / 2 + 0.05, -d / 2 + 0.012, -d / 2 + 0.02, z + c - 0.13, z + c - 0.11); }
      else if (q === 7 || q === 12) plant(F.sub((x0 + x1) / 2, 0, z), M, 0.26, 'small');
      else if (q === 10) { for (let b = 0; b < 4; b++) F.box(M.books[(b * 3 + 1) % M.books.length], x0 + 0.03, x1 - 0.05, -0.1, 0.09, z + b * 0.035, z + b * 0.035 + 0.032); }
      else books(F, M, x0, x1 - ((k * 7) % 3) * 0.05, 0.03, z, 0.2, 3 + k * 4);
    }
    F.collide(-w / 2, w / 2, -d / 2, d / 2, 0, h);
  };

  // folded curtain panel between two plan points
  const curtain = (x0, y0, x1, y1, z0, z1, mat = M.curtain) => {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(3, Math.round(len / 0.07));
    const ux = (x1 - x0) / len, uy = (y1 - y0) / len, rot = Math.atan2(uy, ux);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, off = (i % 2 ? 1 : -1) * 0.014;
      B.obox(x0 + ux * len * t - uy * off, y0 + uy * len * t + ux * off, len / n + 0.012, 0.012, z0, z1, rot + (i % 2 ? 0.35 : -0.35), mat);
    }
  };
  const rod = (x0, y0, x1, y1, z) => B.beam(M.iron, [x0, y0, z], [x1, y1, z], 0.02, 0.02);

  const toilet = (F, open = false) => {
    F.rbox(M.whiteGloss, -0.19, 0.19, -0.3, 0.12, 0, open ? 0.37 : 0.4, 0.07);
    if (open) { // seat down, lid up against the cistern, the bowl and its water visible
      const ring = new THREE.TorusGeometry(0.145, 0.036, 10, 28); ring.rotateX(Math.PI / 2);
      F.geo(M.whiteGloss, ring, 0, -0.09, 0.385, 0, 1, 0.75, 1.25, false); ring.dispose();
      F.sphere(M.paintGrey, 0, -0.09, 0.372, 0.13, 1, 1.25, 0.05); F.sphere(M.water, 0, -0.1, 0.378, 0.085, 1, 1.2, 0.05);
      F.rbox(M.whiteGloss, -0.185, 0.185, 0.075, 0.115, 0.42, 0.85, 0.018);
    } else F.rbox(M.whiteGloss, -0.2, 0.2, -0.32, 0.12, 0.4, 0.44, 0.02);
    F.rbox(M.whiteGloss, -0.2, 0.2, 0.12, 0.3, 0, 0.82, 0.03);
    F.box(M.chrome, -0.04, 0.04, 0.17, 0.25, 0.82, 0.835);
    F.collide(-0.2, 0.2, -0.32, 0.3, 0, 0.82);
  };
  const basin = (F, w = 0.5, withCab = true) => {
    if (withCab) cabinet(F, M, w, 0.42, 0.25, 0.8, M.woodLight, 2, M.steel);
    F.rbox(M.whiteGloss, -w / 2 - 0.02, w / 2 + 0.02, -0.23, 0.21, 0.8, 0.88, 0.03);
    F.rbox(M.paintGrey, -w / 2 + 0.06, w / 2 - 0.06, -0.17, 0.1, 0.872, 0.884, 0.005);
    F.cyl(M.chrome, 0, 0.14, 0.88, 1.02, 0.012, 8);
    F.beam(M.chrome, [0, 0.14, 1.02], [0, 0.02, 1.0], 0.02, 0.02);
    if (!withCab) F.collide(-w / 2, w / 2, -0.23, 0.21, 0.3, 0.9);
  };
  const tv = (x, y, z, w, nx, ny) => {
    const h = w * 0.57;
    const F = at(x, y, z, Math.atan2(ny, nx) + Math.PI / 2); // local -y = facing direction
    F.box(M.black, -w / 2, w / 2, -0.02, 0.02, 0, h);
    B.picture(M.screen, x + nx * 0.022, y + ny * 0.022, z + h / 2, w - 0.03, h - 0.03, nx, ny);
  };
  const frameArt = (mat, x, y, z, w, h, nx, ny, fr = M.black) => {
    const F = at(x, y, z, Math.atan2(ny, nx) + Math.PI / 2);
    F.box(fr, -w / 2 - 0.02, w / 2 + 0.02, -0.012, 0.012, -h / 2 - 0.02, h / 2 + 0.02);
    B.picture(mat, x + nx * 0.014, y + ny * 0.014, z, w, h, nx, ny);
  };

  // =========================================================== GROUND FLOOR
  // ---- living room
  sofa(at(4.4, 1.25, 0, S), M, 2.35, M.fabricGrey, [M.fabricMustard, M.fabricBlue]);
  rockingChair(at(2.75, 1.7, 0, 2.4), M, M.fabricGrey, M.oak);
  B.rug(M.rug1, 3.15, 5.65, 1.8, 3.65, 0.012);
  { // two round coffee tables: oak, and a smaller black one
    const F = at(4.2, 2.65, 0);
    F.cyl(M.oak, 0, 0, 0.37, 0.41, 0.45, 40);
    for (const a of [0.5, 2.6, 4.7]) F.beam(M.oak, [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.37], [Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0], 0.035, 0.035);
    plant(F.sub(-0.12, 0.08, 0.41), M, 0.25, 'small'); F.box(M.books[1], 0.02, 0.28, -0.2, 0.0, 0.41, 0.44); F.box(M.books[4], 0.04, 0.26, -0.18, -0.02, 0.44, 0.465);
    F.collide(-0.38, 0.38, -0.38, 0.38, 0, 0.41);
    const G = at(4.95, 2.95, 0);
    G.cyl(M.black, 0, 0, 0.46, 0.485, 0.27, 32);
    for (const a of [0.2, 2.3, 4.4]) G.beam(M.black, [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.46], [Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0], 0.018, 0.018);
    G.cyl(M.whiteGloss, 0.05, -0.03, 0.485, 0.56, 0.045, 14, 0.035);
    G.collide(-0.23, 0.23, -0.23, 0.23, 0, 0.485); }
  // media unit + TV on the stair wall
  { const F = at(4.15, 4.2, 0, N);
    cabinet(F, M, 1.8, 0.38, 0.12, 0.5, M.woodLight, 3, null, { front: M.wood });
    for (const x of [-0.8, 0.8]) F.box(M.iron, x - 0.015, x + 0.015, -0.15, 0.15, 0, 0.12);
    plant(F.sub(0.72, 0, 0.5), M, 0.35, 'small'); books(F, M, -0.85, -0.55, 0.0, 0.5, 0.18, 9); }
  tv(4.15, 4.385, 0.72, 1.3, 0, -1);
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
    F.cyl(M.oak, 0, 0, 0.71, 0.75, 0.6, 48);
    F.cyl(M.oak, 0, 0, 0.05, 0.71, 0.07, 16, 0.06); F.cyl(M.oak, 0, 0, 0, 0.05, 0.3, 28, 0.26);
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
    // West end of the south run: tall oven unit in the corner, then the fridge.
    const base = M.cabinet, top = M.counter;
    cabinet(at(5.5, 6.975, 0, W), M, 1.15, 0.6, 0.1, 0.86, base, 2, M.steel, { handleTop: false });
    cabinet(at(5.5, 7.9, 0, W), M, 0.7, 0.6, 0.1, 0.66, base, 2, M.steel);
    B.box(5.182, 5.2, 7.556, 8.244, 0.666, 0.854, base);
    // dishwasher with a silver front, at the south end of the east run next to the corner
    B.box(5.2, 5.8, 8.25, 9.5, 0.1, 0.86, base); B.collide(5.18, 5.8, 8.25, 9.5, 0, 0.86);
    B.box(5.178, 5.2, 8.276, 8.884, 0.106, 0.854, M.steel); B.box(5.175, 5.178, 8.3, 8.86, 0.795, 0.84, M.blackGloss);
    B.box(5.148, 5.162, 8.36, 8.8, 0.735, 0.75, M.chrome); for (const y of [8.38, 8.78]) B.box(5.16, 5.178, y - 0.008, y + 0.008, 0.735, 0.75, M.chrome);
    B.box(5.24, 5.78, 6.4, 9.5, 0, 0.1, M.black);
    // counter with a cut-out for the sink
    const sx0 = 5.28, sx1 = 5.72, sy0 = 7.58, sy1 = 8.22, sb = 0.7, syc = (sy0 + sy1) / 2;
    B.box(5.17, 5.8, 6.4, sy0, 0.86, 0.9, top); B.box(5.17, 5.8, sy1, 9.5, 0.86, 0.9, top);
    B.box(5.17, sx0, sy0, sy1, 0.86, 0.9, top); B.box(sx1, 5.8, sy0, sy1, 0.86, 0.9, top);
    const Fs = at(3.925, 9.2, 0, N);
    cabinet(Fs, M, 2.55, 0.6, 0.1, 0.86, base, 4, M.steel);
    B.box(2.65, 5.2, 8.94, 9.48, 0, 0.1, M.black);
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
    // tall oven unit: cupboard below, built-in oven, and the microwave behind a lift-up door that reaches the top of the wall cabinets
    { const F = at(1.61, 9.2, 0, N);
      F.box(base, -0.3, 0.3, -0.3, 0.3, 0.1, 2.25); F.box(M.black, -0.28, 0.28, -0.26, 0.28, 0, 0.1);
      F.box(base, -0.294, 0.294, -0.318, -0.3, 0.106, 0.674); F.box(M.steel, -0.1, 0.1, -0.335, -0.318, 0.622, 0.634);
      F.box(M.blackGloss, -0.294, 0.294, -0.32, -0.3, 0.7, 1.3); F.box(M.steel, -0.294, 0.294, -0.323, -0.32, 1.215, 1.295);
      F.box(M.black, -0.07, 0.07, -0.325, -0.323, 1.235, 1.275); for (const x of [-0.2, 0.2]) F.cyl(M.steel, x, -0.33, 1.243, 1.267, 0.02, 12);
      for (const x of [-0.22, 0.22]) F.box(M.steel, x - 0.008, x + 0.008, -0.35, -0.32, 1.15, 1.166); F.box(M.steel, -0.24, 0.24, -0.362, -0.346, 1.15, 1.166);
      F.box(base, -0.294, 0.294, -0.318, -0.3, 1.32, 2.244); F.box(M.steel, -0.12, 0.12, -0.335, -0.318, 1.352, 1.364);
      F.collide(-0.3, 0.3, -0.32, 0.3, 0, 2.25); }
    // wall cabinets (none over the gas hob; no extractor hood)
    cabinet(at(3.5, 9.325, 0, N), M, 1.7, 0.35, 1.45, 2.25, base, 3, M.steel, { collide: false, handleTop: true });
    cabinet(at(5.625, 6.95, 0, W), M, 1.1, 0.35, 1.45, 2.25, base, 2, M.steel, { collide: false, handleTop: true });
    cabinet(at(2.3, 9.2, 0, N), M, 0.7, 0.6, 1.93, 2.25, base, 2, M.steel, { collide: false, handleTop: true });
    // backsplash
    B.box(2.0, 5.8, 9.488, 9.5, 0.9, 1.45, M.wallTile); B.box(5.788, 5.8, 6.4, 9.5, 0.9, 1.05, M.wallTile); B.box(5.788, 5.8, 6.4, 7.75, 1.05, 1.45, M.wallTile);
    // fridge, between the oven unit and the counter
    const Ff = at(2.3, 9.15, 0, N);
    Ff.rbox(M.steel, -0.35, 0.35, -0.33, 0.33, 0.02, 1.88, 0.02); Ff.box(M.alu, -0.35, 0.35, -0.335, -0.33, 0.7, 0.71);
    Ff.box(M.chrome, 0.26, 0.28, -0.37, -0.335, 0.85, 1.5); Ff.box(M.chrome, 0.26, 0.28, -0.37, -0.335, 0.3, 0.6); Ff.collide(-0.36, 0.36, -0.35, 0.35, 0, 1.9);
    // small things on the counter
    B.cyl(M.steel, 5.5, 6.75, 0.9, 1.12, 0.07, 14, 0.06); B.box(5.42, 5.44, 6.72, 6.78, 0.98, 1.1, M.black);
    B.cyl(M.woodLight, 3.1, 9.25, 0.9, 0.96, 0.15, 18, 0.11);
    for (const [x, y, m] of [[3.06, 9.22, M.lemon], [3.15, 9.29, M.flowerRed], [3.12, 9.2, M.flowerYellow], [3.03, 9.3, M.leafLight]]) at(x, y, 1.0).sphere(m, 0, 0, 0, 0.04);
    plant(at(5.62, 7.25, 0.9), M, 0.3, 'small'); plant(at(5.66, 9.37, 0.9), M, 0.26, 'small');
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
  toilet(at(0.68, 9.15, 0, N));
  { const F = at(0.4, 8.25, 0, E); basin(F, 0.36, false); F.cyl(M.chrome, 0, 0.1, 0.4, 0.8, 0.02, 8); }
  mirror(0.205, 8.25, 1.5, 0.36, 0.55, 1, 0);
  B.box(1.08, 1.1, 8.3, 8.6, 0.95, 0.97, M.chrome); B.box(1.075, 1.095, 8.33, 8.57, 0.6, 0.96, M.fabricWhite);
  B.cyl(M.whiteGloss, 0.95, 9.38, 0, 0.3, 0.07, 10);

  // =========================================================== FIRST FLOOR
  // ---- parents' room
  bed(at(5.39, 1.3, L1, S), M, 1.6, 2.0, M.fabricGreen, M.wood);   // against the east wall, head on the north wall
  nightstand(at(4.33, 0.45, L1, S), M);
  B.rug(M.rug3, 3.0, 4.5, 2.45, 3.6, L1 + 0.012);
  cabinet(at(5.9, 3.39, L1, W), M, 2.0, 0.6, 0, 2.4, M.white, 4, M.steel);   // wardrobe against the east wall, south of the bed
  { const F = at(4.4, 4.02, L1, S);   // desk on the south wall, left of the door; clear of the wardrobe doors and of the room door
    F.box(M.woodLight, -0.6, 0.6, -0.28, 0.28, 0.72, 0.75);
    for (const [x, y] of [[-0.56, -0.24], [0.56, -0.24], [-0.56, 0.24], [0.56, 0.24]]) F.box(M.woodLight, x - 0.02, x + 0.02, y - 0.02, y + 0.02, 0, 0.72);
    F.box(M.alu, -0.18, 0.18, -0.12, 0.1, 0.75, 0.765); F.box(M.screenOn, -0.18, 0.18, -0.15, -0.14, 0.78, 1.0); F.box(M.alu, -0.185, 0.185, -0.16, -0.15, 0.765, 1.005);
    tableLamp(F.sub(-0.45, -0.12, 0.75), M); F.collide(-0.6, 0.6, -0.28, 0.28, 0, 0.75); }
  chair(at(4.4, 3.5, L1, S), M, M.fabricRose, M.woodLight);
  cubes(at(4.4, 4.15, L1 + 1.3, N), 3, 2, M.woodLight, 5, 0.3);   // storage cubes on the wall above the desk
  mirror(2.805, 2.9, L1 + 1.3, 0.6, 1.5, 1, 0);   // full-length mirror on the west wall
  rod(3.6, 0.26, 5.1, 0.26, L1 + 2.45); curtain(3.62, 0.26, 3.85, 0.26, L1 + 0.5, L1 + 2.45); curtain(4.85, 0.26, 5.08, 0.26, L1 + 0.5, L1 + 2.45);

  // ---- first-floor bathrooms: the family one (door from the lobby) and the en-suite north of it (door from the bedroom)
  const machine = (F, dryer) => {
    F.rbox(M.whiteGloss, -0.3, 0.3, -0.3, 0.3, 0, 0.85, 0.02);
    const g = new THREE.CylinderGeometry(0.19, 0.19, 0.03, 22); g.rotateX(Math.PI / 2);
    F.geo(M.steel, g, 0, -0.3, 0.45); g.dispose();
    const g2 = new THREE.CylinderGeometry(0.15, 0.15, 0.04, 22); g2.rotateX(Math.PI / 2);
    F.geo(dryer ? M.blackGloss : M.carGlass, g2, 0, -0.305, 0.45); g2.dispose();
    F.box(M.paintGrey, -0.27, 0.27, -0.305, -0.3, 0.72, 0.82); F.cyl(M.steel, 0.18, -0.31, 0.74, 0.8, 0.025, 10);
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
    cabinet(F, M, w, 0.42, 0.25, 0.8, M.woodLight, 3, M.steel);
    F.rbox(M.whiteGloss, -w / 2 - 0.01, w / 2 + 0.01, -0.235, 0.215, 0.8, 0.84, 0.012);
    F.rbox(M.whiteGloss, -0.27, 0.27, -0.2, 0.14, 0.84, 0.95, 0.05); F.rbox(M.paintGrey, -0.21, 0.21, -0.14, 0.08, 0.942, 0.954, 0.005);
    F.cyl(M.chrome, 0, 0.175, 0.84, 1.08, 0.012, 8); F.beam(M.chrome, [0, 0.175, 1.08], [0, 0.03, 1.06], 0.02, 0.02);
    F.cyl(M.whiteGloss, 0.48, 0.05, 0.84, 0.96, 0.03, 10); F.cyl(M.chrome, 0.48, 0.05, 0.96, 0.99, 0.012, 6);   // soap
    for (let i = 0; i < 3; i++) F.rbox(i % 2 ? M.fabricTeal : M.fabricWhite, -0.58, -0.36, -0.12, 0.12, 0.84 + i * 0.05, 0.89 + i * 0.05, 0.02); }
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
    F.box(M.woodLight, -0.65, 0.65, -0.28, 0.28, 0.72, 0.75);
    for (const [x, y] of [[-0.6, -0.24], [0.6, -0.24], [-0.6, 0.24], [0.6, 0.24]]) F.box(M.woodLight, x - 0.02, x + 0.02, y - 0.02, y + 0.02, 0, 0.72);
    F.box(M.black, -0.18, 0.18, -0.12, 0.1, 0.75, 0.765); F.box(M.screenOn, -0.18, 0.18, -0.15, -0.14, 0.78, 1.0); F.box(M.black, -0.185, 0.185, -0.16, -0.15, 0.765, 1.005);
    books(F, M, 0.25, 0.6, -0.14, 0.75, 0.16, 4); tableLamp(F.sub(-0.5, -0.1, 0.75), M);
    F.collide(-0.65, 0.65, -0.28, 0.28, 0, 0.75); }
  chair(at(1.49, 8.15, L1, E), M, M.fabricMustard, M.woodLight);
  cabinet(at(0.12, 6.65, L1, S), M, 1.8, 0.5, 0, 2.3, M.white, 4, M.steel);   // wardrobe on the north wall, 50 cm from the foot of the bed
  B.rug(M.rug2, 0.35, 1.4, 7.3, 8.8, L1 + 0.012);
  frameArt(M.art2, -0.24, 9.495, L1 + 1.6, 0.7, 0.5, 0, -1, M.white);
  rod(-0.76, 7.1, -0.76, 9.1, L1 + 2.45); curtain(-0.76, 7.12, -0.76, 7.38, L1 + 0.6, L1 + 2.45, M.curtain); curtain(-0.76, 8.87, -0.76, 9.08, L1 + 0.6, L1 + 2.45, M.curtain);

  // ---- mamad (protected room): a bedroom
  bed(at(4.69, 8.89, L1, W), M, 1.2, 2.0, M.fabricTeal, M.wood);            // a bed-and-a-half (1.2 m) in the south-east corner, along the south wall, head to the east
  cabinet(at(2.81, 8.45, L1, E), M, 1.2, 0.6, 0, 2.3, M.white, 2, M.steel);  // wardrobe on the west wall
  { const F = at(5.09, 6.79, L1, N);                                          // desk on the north wall
    F.box(M.wood, -0.6, 0.6, -0.28, 0.28, 0.72, 0.75); for (const x of [-0.56, 0.56]) F.box(M.iron, x - 0.015, x + 0.015, -0.25, 0.25, 0, 0.72);
    F.box(M.alu, -0.2, 0.2, -0.16, 0.08, 0.75, 0.765); F.box(M.screenOn, -0.2, 0.2, -0.19, -0.18, 0.78, 1.02); F.box(M.alu, -0.205, 0.205, -0.2, -0.19, 0.765, 1.025);
    books(F, M, 0.25, 0.55, -0.14, 0.75, 0.16, 6); tableLamp(F.sub(-0.45, -0.1, 0.75), M); F.collide(-0.6, 0.6, -0.28, 0.28, 0, 0.75); }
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
    { const F = at(1.9, 1.15, z); F.cyl(M.woodLight, 0, 0, 0, 0.5, 0.2, 14, 0.23); F.cyl(M.fabricWhite, 0, 0, 0.5, 0.54, 0.21, 14, 0.17); F.collide(-0.22, 0.22, -0.22, 0.22, 0, 0.55); }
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
    F.box(M.woodLight, -0.6, 0.6, -0.26, 0.26, 0.72, 0.75);
    for (const [x, y] of [[-0.56, -0.22], [0.56, -0.22], [-0.56, 0.22], [0.56, 0.22]]) F.box(M.woodLight, x - 0.02, x + 0.02, y - 0.02, y + 0.02, 0, 0.72);
    F.box(M.black, -0.11, 0.11, -0.22, -0.08, 0.75, 0.762); F.box(M.black, -0.025, 0.025, -0.18, -0.16, 0.76, 0.95);
    F.box(M.black, -0.29, 0.29, -0.165, -0.14, 0.87, 1.22); F.box(M.screenOn, -0.275, 0.275, -0.14, -0.137, 0.885, 1.205);
    F.box(M.black, -0.2, 0.2, 0.02, 0.15, 0.75, 0.765); F.rbox(M.black, 0.28, 0.34, 0.04, 0.14, 0.75, 0.775, 0.012);
    books(F, M, -0.56, -0.38, -0.12, 0.75, 0.16, 6);
    F.collide(-0.6, 0.6, -0.26, 0.26, 0, 0.75); }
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
    } else if (l.kind === 'flush') { // ceiling-mounted round fitting
      B.cyl(M.white, l.x, l.y, l.z - 0.035, l.z + 0.01, 0.24, 28);
      B.cyl(M.bulb, l.x, l.y, l.z - 0.075, l.z - 0.035, 0.17, 28, 0.2);
    } else {
      B.cyl(M.white, l.x, l.y, l.z - 0.03, l.z + 0.02, 0.11, 18);
      B.cyl(M.bulb, l.x, l.y, l.z - 0.036, l.z - 0.03, 0.085, 18);
    }
  }
}
