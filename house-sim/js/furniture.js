// Furniture and fittings for every room. Yaw convention for kit pieces: the front faces
// north at yaw 0, east at PI/2, south at PI, west at -PI/2.
import * as THREE from 'three';
import { frame, chair, stool, table, sofa, armchair, bed, nightstand, tableLamp, floorLamp, cabinet, bookshelf, books, plant, cat } from './kit.js';
import { L1, L2 } from './house.js';

const N = 0, E = Math.PI / 2, S = Math.PI, W = -Math.PI / 2;

export function buildFurniture(B, M) {
  B.mirrors = [];
  const mirror = (x, y, z, w, h, nx, ny) => {
    B.mirrors.push({ x: x + nx * 0.012, y: y + ny * 0.012, z, w, h, nx, ny });
    B.picture(M.woodDark, x + nx * 0.004, y + ny * 0.004, z, w + 0.07, h + 0.07, nx, ny);
  };
  const at = (x, y, z = 0, yaw = 0) => frame(B, x, y, z, yaw);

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

  const toilet = (F) => {
    F.rbox(M.whiteGloss, -0.19, 0.19, -0.3, 0.12, 0, 0.4, 0.07);
    F.rbox(M.whiteGloss, -0.2, 0.2, -0.32, 0.12, 0.4, 0.44, 0.02);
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
  cat(at(5.05, 1.2, 0.5, 0.5), M, M.catOrange, 'sleep');
  armchair(at(2.95, 2.0, 0, 2.4), M, M.fabricGreen);
  B.rug(M.rug1, 3.15, 5.65, 1.8, 3.65, 0.012);
  { const F = at(4.4, 2.6, 0);
    F.rbox(M.wood, -0.55, 0.55, -0.3, 0.3, 0.33, 0.38, 0.012); F.box(M.wood, -0.5, 0.5, -0.25, 0.25, 0.12, 0.14);
    for (const [x, y] of [[-0.5, -0.25], [0.5, -0.25], [-0.5, 0.25], [0.5, 0.25]]) F.box(M.iron, x - 0.015, x + 0.015, y - 0.015, y + 0.015, 0, 0.33);
    books(F.sub(0, 0, 0, E), M, -0.1, 0.02, 0.25, 0.14, 0.2, 3);
    plant(F.sub(-0.3, 0.05, 0.38), M, 0.25, 'small'); F.box(M.books[1], 0.1, 0.36, -0.12, 0.08, 0.38, 0.41); F.box(M.books[4], 0.12, 0.34, -0.1, 0.06, 0.41, 0.435);
    F.collide(-0.55, 0.55, -0.3, 0.3, 0, 0.38); }
  // media unit + TV on the stair wall
  { const F = at(4.15, 4.2, 0, N);
    cabinet(F, M, 1.8, 0.38, 0.12, 0.5, M.woodLight, 3, null, { front: M.wood });
    for (const x of [-0.8, 0.8]) F.box(M.iron, x - 0.015, x + 0.015, -0.15, 0.15, 0, 0.12);
    plant(F.sub(0.72, 0, 0.5), M, 0.35, 'small'); books(F, M, -0.85, -0.55, 0.0, 0.5, 0.18, 9); }
  tv(4.15, 4.385, 0.72, 1.3, 0, -1);
  floorLamp(at(2.72, 0.62), M);
  plant(at(5.92, 0.55), M, 1.7, 'tree');
  plant(at(5.75, 4.05), M, 1.1, 'snake');
  frameArt(M.art1, 6.195, 1.05, 1.55, 0.9, 0.65, -1, 0);
  rod(6.15, 1.6, 6.15, 4.2, 2.42); curtain(6.15, 1.65, 6.15, 2.0, 0.03, 2.42); curtain(6.15, 3.8, 6.15, 4.18, 0.03, 2.42);
  rod(2.8, 0.26, 6.0, 0.26, 2.4); curtain(2.82, 0.26, 3.0, 0.26, 0.6, 2.4); curtain(5.8, 0.26, 5.98, 0.26, 0.6, 2.4);

  // ---- dining corner by the diagonal window
  { const F = at(1.3, 2.95, 0, N);
    table(F, M, 1.45, 0.85, 0.75, M.woodLight, M.woodLight);
    chair(F.sub(-0.35, -0.62, 0, S), M, M.fabricBeige); chair(F.sub(0.35, -0.62, 0, S), M, M.fabricBeige);
    chair(F.sub(-0.35, 0.62, 0, N), M, M.fabricBeige); chair(F.sub(0.35, 0.62, 0, N), M, M.fabricBeige);
    chair(F.sub(0.98, 0, 0, W), M, M.fabricBeige);
    F.cyl(M.whiteGloss, 0, 0, 0.75, 0.9, 0.05, 12, 0.07);
    F.blob(M.leafLight, 0, 0, 1.03, 0.12); F.sphere(M.flowerPink, 0.05, 0.03, 1.12, 0.04); F.sphere(M.flowerRed, -0.06, -0.02, 1.1, 0.04); F.sphere(M.flowerYellow, 0, -0.07, 1.14, 0.035);
    B.rug(M.rug3, 0.35, 2.3, 2.05, 3.85, 0.011); }
  plant(at(0.55, 4.05), M, 1.5, 'tree');
  frameArt(M.art3, 0.205, 3.4, 1.55, 0.5, 0.7, 1, 0, M.woodLight);

  // ---- entrance hall
  { const F = at(2.86, 4.92, 0, W);
    F.box(M.wood, -0.45, 0.45, -0.16, 0.16, 0.78, 0.82);
    for (const x of [-0.42, 0.42]) F.box(M.iron, x - 0.012, x + 0.012, -0.14, 0.14, 0, 0.78);
    F.box(M.iron, -0.42, 0.42, -0.14, 0.14, 0.2, 0.215);
    tableLamp(F.sub(-0.28, 0, 0.82), M); F.cyl(M.brass, 0.22, 0, 0.82, 0.84, 0.09, 14);
    F.box(M.fabricBeige, -0.3, 0.05, -0.12, 0.12, 0.215, 0.36); F.collide(-0.45, 0.45, -0.16, 0.16, 0, 0.82); }
  mirror(3.03, 4.92, 1.5, 0.6, 0.9, -1, 0);
  B.rug(M.rug2, 0.55, 2.55, 5.05, 5.95, 0.012);
  B.rug(M.fabricDark, 0.25, 0.75, 5.1, 5.8, 0.013);
  { B.cyl(M.iron, 0.36, 6.62, 0, 0.5, 0.1, 12, 0.11); B.cyl(M.fabricBlue, 0.33, 6.6, 0.3, 0.92, 0.012, 6); B.cyl(M.fabricDark, 0.39, 6.65, 0.3, 0.88, 0.012, 6); }
  for (let i = 0; i < 4; i++) B.box(0.2, 0.25, 6.5 + i * 0.12, 6.52 + i * 0.12, 1.68, 1.7, M.brass);
  B.box(0.21, 0.27, 6.47, 6.6, 1.15, 1.7, M.fabricMustard); B.box(0.21, 0.26, 6.7, 6.88, 1.05, 1.7, M.fabricDark);

  // ---- kitchen
  { // east run (sink under the window) and south run (hob), L-shaped as in the plan
    const base = M.cabinet, top = M.counter;
    const Fe = at(5.5, 7.95, 0, W);
    cabinet(Fe, M, 3.1, 0.6, 0.1, 0.86, base, 5, M.steel, { handleTop: false });
    B.box(5.24, 5.78, 6.4, 9.5, 0, 0.1, M.black);
    B.box(5.17, 5.8, 6.4, 9.5, 0.86, 0.9, top);
    const Fs = at(3.6, 9.2, 0, N);
    cabinet(Fs, M, 3.2, 0.6, 0.1, 0.86, base, 5, M.steel);
    B.box(2.0, 5.2, 8.94, 9.48, 0, 0.1, M.black);
    B.box(2.0, 5.2, 8.87, 9.5, 0.86, 0.9, top);
    // sink + tap
    B.box(5.27, 5.72, 7.95, 8.55, 0.88, 0.905, M.steel); B.box(5.3, 5.69, 7.98, 8.24, 0.9, 0.908, M.alu); B.box(5.3, 5.69, 8.27, 8.52, 0.9, 0.908, M.alu);
    B.cyl(M.chrome, 5.73, 8.25, 0.9, 1.2, 0.014, 8); B.beam(M.chrome, [5.73, 8.25, 1.2], [5.52, 8.25, 1.15], 0.022, 0.022);
    // oven + hob + hood
    B.box(3.2, 3.8, 8.875, 8.9, 0.2, 0.8, M.blackGloss); B.box(3.25, 3.75, 8.86, 8.875, 0.72, 0.74, M.steel);
    B.box(3.2, 3.8, 8.95, 9.42, 0.9, 0.908, M.blackGloss);
    for (const [x, y] of [[3.36, 9.07], [3.64, 9.07], [3.36, 9.3], [3.64, 9.3]]) B.cyl(M.iron, x, y, 0.908, 0.915, 0.075, 16);
    B.cyl(M.steel, 3.64, 9.3, 0.915, 1.03, 0.1, 18); B.cyl(M.black, 3.64, 9.3, 1.03, 1.045, 0.105, 18); B.box(3.72, 3.9, 9.29, 9.31, 0.99, 1.01, M.black);
    B.box(3.15, 3.85, 9.0, 9.5, 1.6, 1.68, M.steel); B.box(3.35, 3.65, 9.2, 9.5, 1.68, 2.85, M.steel);
    // wall cabinets
    cabinet(at(2.55, 9.325, 0, N), M, 1.1, 0.35, 1.45, 2.25, base, 2, M.steel, { collide: false, handleTop: true });
    cabinet(at(4.85, 9.325, 0, N), M, 1.9, 0.35, 1.45, 2.25, base, 4, M.steel, { collide: false, handleTop: true });
    cabinet(at(5.625, 6.95, 0, W), M, 1.1, 0.35, 1.45, 2.25, base, 2, M.steel, { collide: false, handleTop: true });
    // backsplash
    B.box(2.0, 5.8, 9.488, 9.5, 0.9, 1.45, M.wallTile); B.box(5.788, 5.8, 6.4, 9.5, 0.9, 1.05, M.wallTile); B.box(5.788, 5.8, 6.4, 7.75, 1.05, 1.45, M.wallTile);
    // fridge
    const Ff = at(1.66, 9.15, 0, N);
    Ff.rbox(M.steel, -0.35, 0.35, -0.33, 0.33, 0.02, 1.88, 0.02); Ff.box(M.alu, -0.35, 0.35, -0.335, -0.33, 0.7, 0.71);
    Ff.box(M.chrome, 0.26, 0.28, -0.37, -0.335, 0.85, 1.5); Ff.box(M.chrome, 0.26, 0.28, -0.37, -0.335, 0.3, 0.6); Ff.collide(-0.36, 0.36, -0.35, 0.35, 0, 1.9);
    // small things on the counter
    B.cyl(M.steel, 5.5, 6.75, 0.9, 1.12, 0.07, 14, 0.06); B.box(5.42, 5.44, 6.72, 6.78, 0.98, 1.1, M.black);
    B.box(4.45, 4.95, 9.1, 9.45, 0.9, 1.18, M.steel); B.box(4.47, 4.8, 9.095, 9.1, 0.93, 1.15, M.blackGloss);
    B.cyl(M.woodLight, 2.4, 9.25, 0.9, 0.96, 0.15, 18, 0.11);
    for (const [x, y, m] of [[2.36, 9.22, M.lemon], [2.45, 9.29, M.flowerRed], [2.42, 9.2, M.flowerYellow], [2.33, 9.3, M.leafLight]]) at(x, y, 1.0).sphere(m, 0, 0, 0, 0.04);
    plant(at(5.62, 7.4, 0.9), M, 0.3, 'small'); plant(at(5.62, 9.1, 0.9), M, 0.34, 'small');
    // island with stools
    const Fi = at(3.45, 7.6, 0, N);
    Fi.box(M.cabinetDark, -0.85, 0.85, -0.2, 0.36, 0.08, 0.88); Fi.box(M.black, -0.8, 0.8, -0.15, 0.31, 0, 0.08);
    Fi.rbox(M.marble, -0.95, 0.95, -0.46, 0.4, 0.88, 0.93, 0.012);
    for (let i = 0; i < 4; i++) Fi.box(M.cabinetDark, -0.84 + i * 0.42 + 0.005, -0.84 + (i + 1) * 0.42 - 0.005, 0.36, 0.375, 0.1, 0.87);
    Fi.collide(-0.95, 0.95, -0.46, 0.4, 0, 0.93);
    for (const x of [-0.6, 0, 0.6]) stool(Fi.sub(x, -0.62), M);
    Fi.cyl(M.whiteGloss, 0.5, 0, 0.93, 1.0, 0.13, 18, 0.09); Fi.box(M.woodLight, -0.6, -0.2, -0.15, 0.15, 0.93, 0.95);
    for (const x of [-0.45, 0.45]) { Fi.cyl(M.black, x, -0.05, 1.75, 2.85, 0.004, 4); Fi.cyl(M.lampShade, x, -0.05, 1.55, 1.75, 0.11, 16, 0.03); }
  }
  // ---- guest WC
  toilet(at(0.68, 9.15, 0, N));
  { const F = at(0.4, 8.25, 0, E); basin(F, 0.36, false); F.cyl(M.chrome, 0, 0.1, 0.4, 0.8, 0.02, 8); }
  mirror(0.205, 8.25, 1.5, 0.36, 0.55, 1, 0);
  B.box(1.08, 1.1, 8.3, 8.6, 0.95, 0.97, M.chrome); B.box(1.075, 1.095, 8.33, 8.57, 0.6, 0.96, M.fabricWhite);
  B.cyl(M.whiteGloss, 0.95, 9.38, 0, 0.3, 0.07, 10);

  // =========================================================== FIRST FLOOR
  // ---- parents' room
  bed(at(4.75, 1.3, L1, S), M, 1.6, 2.0, M.fabricGreen, M.wood);   // head on the north wall under the window
  nightstand(at(3.72, 0.45, L1, S), M); nightstand(at(5.78, 0.45, L1, S), M);
  B.rug(M.rug3, 3.5, 6.0, 1.2, 3.2, L1 + 0.012);
  { const F = at(5.0, 4.0, L1, N);   // wardrobe on the south wall
    cabinet(F, M, 2.4, 0.6, 0, 2.4, M.white, 4, M.steel); }
  { const F = at(3.03, 1.75, L1, E);  // dresser on the west wall
    cabinet(F, M, 1.2, 0.42, 0.1, 0.85, M.wood, 3, M.brass, { drawer: true });
    F.box(M.wood, -0.6, 0.6, -0.21, 0.21, 0, 0.1); tableLamp(F.sub(-0.42, 0, 0.85), M); plant(F.sub(0.42, 0, 0.85), M, 0.3, 'small'); }
  mirror(2.805, 1.75, L1 + 1.5, 0.7, 0.9, 1, 0);
  armchair(at(5.7, 2.95, L1, -2.2), M, M.fabricRose);
  rod(3.6, 0.26, 5.1, 0.26, L1 + 2.45); curtain(3.62, 0.26, 3.85, 0.26, L1 + 0.5, L1 + 2.45); curtain(4.85, 0.26, 5.08, 0.26, L1 + 0.5, L1 + 2.45);
  rod(6.15, 2.3, 6.15, 3.9, L1 + 2.45); curtain(6.15, 2.32, 6.15, 2.6, L1 + 0.05, L1 + 2.45); curtain(6.15, 3.6, 6.15, 3.88, L1 + 0.05, L1 + 2.45);

  // ---- bathroom
  { const x0 = 1.95, x1 = 2.69, y0 = 2.45, y1 = 4.05, z = L1, t = 0.06, h = 0.56;
    const m = M.whiteGloss;
    B.box(x0, x1, y0, y0 + t, z, z + h, m); B.box(x0, x1, y1 - t, y1, z, z + h, m); B.box(x0, x0 + t, y0 + t, y1 - t, z, z + h, m); B.box(x1 - t, x1, y0 + t, y1 - t, z, z + h, m);
    B.box(x0 + t, x1 - t, y0 + t, y1 - t, z, z + 0.12, m);
    B.box(x0 + t, x1 - t, y0 + t, y1 - t, z + 0.12, z + 0.4, M.water, { bottom: false, px: false, nx: false, plus: false, minus: false });
    B.collide(x0, x1, y0, y1, z, z + h);
    B.box(x0 - 0.005, x0 + 0.005, y0, 3.3, z + h, z + 2.0, M.glass);
    B.cyl(M.chrome, 2.6, 2.3, z + 0.7, z + 0.74, 0.03, 8); B.beam(M.chrome, [2.63, 2.25, z + 1.2], [2.63, 2.25, z + 2.0], 0.02, 0.02); B.beam(M.chrome, [2.63, 2.25, z + 2.0], [2.45, 2.6, z + 2.0], 0.02, 0.02); B.cyl(M.chrome, 2.45, 2.6, z + 1.96, z + 1.99, 0.1, 14);
    B.box(2.0, 2.65, 4.07, 4.28, z, z + 0.56, M.wallTile); }
  { const F = at(0.45, 2.98, L1, E); basin(F, 0.55, true); }
  mirror(0.205, 2.97, L1 + 1.5, 0.45, 0.7, 1, 0);
  toilet(at(0.55, 4.0, L1, E));
  B.rug(M.fabricTeal, 1.2, 1.85, 2.9, 3.4, L1 + 0.012);
  B.box(1.75, 1.77, 2.21, 2.25, L1 + 1.25, L1 + 1.3, M.chrome); B.beam(M.chrome, [1.2, 2.23, L1 + 1.5], [1.72, 2.23, L1 + 1.5], 0.015, 0.015); B.box(1.25, 1.65, 2.215, 2.245, L1 + 0.95, L1 + 1.5, M.fabricWhite);
  { const F = at(1.75, 4.22, L1, N); F.box(M.woodLight, -0.15, 0.15, -0.07, 0.07, 0, 0.5); for (let i = 0; i < 3; i++) F.rbox(i % 2 ? M.fabricTeal : M.fabricWhite, -0.13, 0.13, -0.06, 0.06, 0.5 + i * 0.07, 0.57 + i * 0.07, 0.02); }

  // ---- laundry room
  const machine = (F, dryer) => {
    F.rbox(M.whiteGloss, -0.3, 0.3, -0.3, 0.3, 0, 0.85, 0.02);
    const g = new THREE.CylinderGeometry(0.19, 0.19, 0.03, 22); g.rotateX(Math.PI / 2);
    F.geo(M.steel, g, 0, -0.3, 0.45); g.dispose();
    const g2 = new THREE.CylinderGeometry(0.15, 0.15, 0.04, 22); g2.rotateX(Math.PI / 2);
    F.geo(dryer ? M.blackGloss : M.carGlass, g2, 0, -0.305, 0.45); g2.dispose();
    F.box(M.paintGrey, -0.27, 0.27, -0.305, -0.3, 0.72, 0.82); F.cyl(M.steel, 0.18, -0.31, 0.74, 0.8, 0.025, 10);
    F.collide(-0.3, 0.3, -0.3, 0.3, 0, 0.9);
  };
  machine(at(2.38, 1.15, L1, W), false); machine(at(2.38, 1.78, L1, W), true);
  B.box(2.05, 2.7, 0.83, 2.1, L1 + 0.86, L1 + 0.9, M.woodLight);
  B.box(2.4, 2.7, 0.83, 2.1, L1 + 1.5, L1 + 1.53, M.woodLight);
  for (const [y, m, h] of [[1.0, M.fabricBlue, 0.25], [1.25, M.flowerYellow, 0.2], [1.48, M.whiteGloss, 0.28], [1.85, M.flowerPink, 0.18]]) B.box(2.48, 2.64, y - 0.07, y + 0.07, L1 + 1.53, L1 + 1.53 + h, m);
  { const F = at(2.4, 1.9, L1 + 0.9); F.cyl(M.woodLight, 0, 0, 0, 0.5, 0.2, 14, 0.23); F.sphere(M.fabricWhite, 0.03, 0, 0.5, 0.18, 1, 1, 0.5); F.sphere(M.fabricBlue, -0.08, 0.05, 0.53, 0.1, 1, 1, 0.6); }
  B.box(2.25, 2.6, 0.92, 1.2, L1 + 0.9, L1 + 1.0, M.fabricWhite);

  // ---- hall + computer corner ("pinat machshev")
  { const F = at(-0.07, 5.3, L1, W);           // desk against the west wall, under the tall window
    F.box(M.woodLight, -0.75, 0.75, -0.3, 0.3, 0.72, 0.75);
    for (const x of [-0.72, 0.72]) F.box(M.white, x - 0.015, x + 0.015, -0.28, 0.28, 0, 0.72);
    cabinet(F.sub(0.5, 0.02), M, 0.4, 0.5, 0.05, 0.6, M.white, 1, M.steel, { drawer: true, collide: false });
    F.box(M.black, -0.32, 0.32, 0.14, 0.16, 0.86, 1.25); F.cyl(M.black, 0, 0.16, 0.75, 0.9, 0.015, 6); F.box(M.black, -0.12, 0.12, 0.08, 0.22, 0.75, 0.76);
    F.box(M.black, -0.22, 0.22, -0.16, -0.02, 0.75, 0.765); F.rbox(M.black, 0.3, 0.36, -0.14, -0.04, 0.75, 0.78, 0.01);
    tableLamp(F.sub(-0.58, 0.1, 0.75), M); plant(F.sub(0.6, 0.12, 0.75), M, 0.28, 'small');
    F.collide(-0.75, 0.75, -0.3, 0.3, 0, 0.75); }
  B.picture(M.screenOn, -0.225 + 0.005, 5.3, L1 + 1.055, 0.6, 0.35, 1, 0);
  { const F = at(0.62, 5.3, L1, 1.9);            // office chair
    F.cyl(M.iron, 0, 0, 0.02, 0.06, 0.28, 5); F.cyl(M.iron, 0, 0, 0.06, 0.42, 0.025, 8);
    F.rbox(M.fabricDark, -0.23, 0.23, -0.22, 0.22, 0.42, 0.5, 0.04); F.rbox(M.fabricDark, -0.21, 0.21, 0.17, 0.23, 0.55, 1.0, 0.04);
    F.collide(-0.23, 0.23, -0.22, 0.23, 0, 1.0); }
  bookshelf(at(2.3, 4.57, L1, S), M, 0.75, 1.1, 0.28, M.woodLight, 3, 2);
  B.rug(M.rug1, 0.5, 2.6, 4.85, 6.0, L1 + 0.012);
  frameArt(M.art1, 1.0, 6.195, L1 + 1.55, 0.6, 0.45, 0, -1, M.woodLight);
  frameArt(M.art3, 0.45, 6.195, L1 + 1.55, 0.3, 0.45, 0, -1, M.woodLight);

  // ---- bedroom (south-west)
  bed(at(0.25, 9.0, L1, W), M, 0.9, 2.0, M.fabricBlue, M.woodLight);
  cat(at(0.5, 9.0, L1 + 0.56, 1.2), M, M.catBlack, 'sleep');
  { const F = at(-0.48, 7.65, L1, W);           // desk under the two west windows
    F.box(M.woodLight, -0.65, 0.65, -0.28, 0.28, 0.72, 0.75);
    for (const [x, y] of [[-0.6, -0.24], [0.6, -0.24], [-0.6, 0.24], [0.6, 0.24]]) F.box(M.woodLight, x - 0.02, x + 0.02, y - 0.02, y + 0.02, 0, 0.72);
    F.box(M.black, -0.18, 0.18, -0.1, 0.12, 0.75, 0.765); F.beam(M.black, [-0.18, 0.12, 0.76], [-0.18, 0.2, 0.98], 0.01, 0.01); F.box(M.screenOn, -0.18, 0.18, 0.14, 0.15, 0.78, 1.0);
    books(F, M, 0.25, 0.6, 0.12, 0.75, 0.16, 4); tableLamp(F.sub(-0.5, 0.1, 0.75), M);
    F.collide(-0.65, 0.65, -0.28, 0.28, 0, 0.75); }
  chair(at(0.05, 7.65, L1, W), M, M.fabricMustard, M.woodLight);
  cabinet(at(1.98, 8.5, L1, W), M, 1.8, 0.6, 0, 2.3, M.white, 4, M.steel);
  bookshelf(at(-0.05, 6.56, L1, S), M, 1.3, 1.5, 0.28, M.white, 4, 5);
  B.rug(M.rug2, 0.2, 1.6, 7.0, 8.4, L1 + 0.012);
  { const F = at(0.95, 6.8, L1); F.sphere(M.fabricMustard, 0, 0, 0.2, 0.36, 1, 1, 0.65); F.sphere(M.fabricMustard, 0, 0.1, 0.4, 0.26, 1, 0.8, 0.7); F.collide(-0.3, 0.3, -0.3, 0.3, 0, 0.5); }
  frameArt(M.art2, 0.4, 9.495, L1 + 1.6, 0.7, 0.5, 0, -1, M.white);
  rod(-0.76, 7.1, -0.76, 9.1, L1 + 2.45); curtain(-0.76, 7.12, -0.76, 7.38, L1 + 0.6, L1 + 2.45, M.curtain); curtain(-0.76, 8.87, -0.76, 9.08, L1 + 0.6, L1 + 2.45, M.curtain);

  // ---- mamad (protected room) used as a study / guest room
  sofa(at(3.8, 9.0, L1, N), M, 2.0, M.fabricTeal, [M.fabricWhite, M.fabricMustard]);
  { const F = at(5.38, 7.5, L1, E);
    F.box(M.wood, -0.7, 0.7, -0.3, 0.3, 0.72, 0.75); for (const x of [-0.66, 0.66]) F.box(M.iron, x - 0.015, x + 0.015, -0.27, 0.27, 0, 0.72);
    F.box(M.alu, -0.2, 0.2, -0.05, 0.2, 0.75, 0.765); F.beam(M.alu, [-0.2, 0.2, 0.76], [-0.2, 0.3, 1.0], 0.01, 0.01); F.box(M.screenOn, -0.2, 0.2, 0.22, 0.23, 0.78, 1.02);
    books(F, M, -0.65, -0.35, 0.1, 0.75, 0.16, 6); F.collide(-0.7, 0.7, -0.3, 0.3, 0, 0.75); }
  chair(at(4.8, 7.5, L1, E), M, M.fabricDark, M.iron);
  bookshelf(at(2.67, 7.9, L1, E), M, 1.4, 2.0, 0.3, M.wood, 5, 7);
  B.rug(M.rug1, 3.0, 4.9, 7.0, 8.3, L1 + 0.012);
  B.box(5.6, 5.7, 6.75, 7.05, L1 + 1.9, L1 + 2.3, M.aluWhite);   // filtration unit
  frameArt(M.art1, 4.3, 9.495, L1 + 1.6, 0.9, 0.6, 0, -1, M.black);

  // =========================================================== ATTIC
  sofa(at(2.22, 2.25, L2, W), M, 2.1, M.fabricBeige, [M.fabricTeal, M.fabricRose]);
  B.rug(M.rug2, 0.35, 1.75, 1.25, 3.25, L2 + 0.012);
  { const F = at(1.05, 2.25, L2); F.rbox(M.woodLight, -0.4, 0.4, -0.4, 0.4, 0.22, 0.27, 0.02); for (const [x, y] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) F.cyl(M.woodLight, x, y, 0, 0.22, 0.02, 8); books(F, M, -0.3, 0, 0, 0.27, 0.2, 2); F.collide(-0.4, 0.4, -0.4, 0.4, 0, 0.27); }
  for (const [x, y, m] of [[0.75, 3.9, M.fabricMustard], [-0.05, 5.6, M.fabricBlue]]) { const F = at(x, y, L2); F.sphere(m, 0, 0, 0.2, 0.38, 1, 1, 0.62); F.sphere(m, 0, 0.12, 0.42, 0.26, 1, 0.8, 0.7); F.collide(-0.3, 0.3, -0.3, 0.3, 0, 0.5); }
  // ---- closed, unused roof space (north-east): used the way such spaces usually are - storage
  { const box = (x, y, z, w, d, h, yaw = 0, m = M.cardboard) => { const F = at(x, y, L2 + z, yaw); F.box(m, -w / 2, w / 2, -d / 2, d / 2, 0, h); F.box(M.paintWarm, -w / 2 - 0.002, w / 2 + 0.002, -0.03, 0.03, h - 0.001, h + 0.002); if (z === 0) F.collide(-w / 2, w / 2, -d / 2, d / 2, 0, h); };
    box(3.25, 1.1, 0, 0.6, 0.45, 0.4, 0.1); box(3.27, 1.12, 0.4, 0.5, 0.4, 0.35, -0.15); box(3.95, 1.05, 0, 0.55, 0.5, 0.45, -0.05); box(4.6, 1.0, 0, 0.45, 0.4, 0.32, 0.2);
    box(4.62, 1.02, 0.32, 0.4, 0.35, 0.3, -0.1); box(5.25, 1.1, 0, 0.6, 0.5, 0.5, 0.05);
    // steel shelving on the east gable wall
    { const F = at(5.93, 2.6, L2, W);
      for (const x of [-0.75, 0.75]) for (const y of [-0.2, 0.2]) F.box(M.steel, x - 0.015, x + 0.015, y - 0.015, y + 0.015, 0, 1.7);
      for (const z of [0.15, 0.65, 1.15, 1.65]) F.box(M.steel, -0.77, 0.77, -0.22, 0.22, z, z + 0.025);
      for (const [x, z, w, h, m] of [[-0.45, 0.175, 0.5, 0.32, M.cardboard], [0.25, 0.175, 0.55, 0.3, M.plasticGrey], [-0.3, 0.675, 0.6, 0.3, M.cardboard], [0.42, 0.675, 0.4, 0.36, M.plasticGreen], [-0.4, 1.175, 0.45, 0.28, M.plasticGrey], [0.2, 1.175, 0.5, 0.25, M.cardboard], [0.0, 1.675, 0.7, 0.22, M.cardboard]]) F.box(m, x - w / 2, x + w / 2, -0.18, 0.18, z, z + h);
      F.collide(-0.77, 0.77, -0.22, 0.22, 0, 1.9); }
    // two suitcases, a rolled rug and a folded ladder against the south wall
    { const F = at(5.3, 4.05, L2, S); F.rbox(M.fabricDark, -0.25, 0.25, -0.12, 0.12, 0.04, 0.72, 0.05); F.rbox(M.fabricTeal, 0.32, 0.72, -0.1, 0.1, 0.04, 0.58, 0.05); F.box(M.steel, -0.08, 0.08, -0.02, 0.02, 0.72, 0.8); F.collide(-0.27, 0.74, -0.14, 0.14, 0, 0.75); }
    { const g = new THREE.CylinderGeometry(0.11, 0.11, 1.5, 14); g.rotateZ(Math.PI / 2); at(4.1, 4.12, L2).geo(M.rug1, g, 0, 0, 0.11); g.dispose(); }
    { const F = at(3.35, 4.2, L2, 0); for (const x of [-0.2, 0.2]) F.beam(M.alu, [x, 0.05, 0], [x, -0.1, 1.9], 0.03, 0.05); for (let z = 0.25; z < 1.8; z += 0.28) F.beam(M.alu, [-0.2, 0.05 - z * 0.079, z], [0.2, 0.05 - z * 0.079, z], 0.03, 0.02); }
  }
  // low storage under the north slope, day-bed under the south slope
  B.box(1.95, 2.65, 0.3, 0.72, L2, L2 + 0.42, M.woodLight); B.box(1.5, 1.9, 0.75, 1.1, L2, L2 + 0.42, M.white);
  { const F = at(0.8, 7.2, L2, N); F.box(M.woodLight, -1.0, 1.0, -0.42, 0.42, 0, 0.22); F.rbox(M.fabricWhite, -0.98, 0.98, -0.4, 0.4, 0.22, 0.38, 0.05); F.rbox(M.fabricRose, -0.95, -0.5, -0.3, 0.3, 0.36, 0.48, 0.05); F.rbox(M.fabricGreen, 0.1, 0.95, -0.38, 0.38, 0.37, 0.42, 0.03); }
  bookshelf(at(-0.24, 5.9, L2, E), M, 1.1, 0.95, 0.28, M.woodLight, 2, 3);
  // telescope by the west window
  { const F = at(0.55, 3.2, L2, 0); for (const a of [0, 2.1, 4.2]) F.beam(M.iron, [0, 0, 1.0], [Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0], 0.02, 0.02); F.beam(M.whiteGloss, [0.25, 0.1, 0.92], [-0.3, -0.12, 1.25], 0.09, 0.09); F.collide(-0.25, 0.25, -0.25, 0.25, 0, 1.2); }

  // ---- roof terrace: solar tank, AC condensers (as marked on the roof plan), a small sitting corner
  { const z = L2 - 0.1;
    const Ft = at(3.2, 8.95, z);
    for (const x of [-0.45, 0.45]) { Ft.box(M.steel, x - 0.02, x + 0.02, -0.3, 0.3, 0, 0.5); }
    const g = new THREE.CylinderGeometry(0.3, 0.3, 1.2, 20); g.rotateZ(Math.PI / 2);
    Ft.geo(M.whiteGloss, g, 0, 0, 0.8); g.dispose(); Ft.collide(-0.6, 0.6, -0.3, 0.3, 0, 1.1);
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
    } else {
      B.cyl(M.white, l.x, l.y, l.z - 0.03, l.z + 0.02, 0.11, 18);
      B.cyl(M.bulb, l.x, l.y, l.z - 0.036, l.z - 0.03, 0.085, 18);
    }
  }
}
