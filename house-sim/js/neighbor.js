// The attached southern neighbour (the existing house on the south half of the lot), modelled from
// its own plans and elevations in the permit set, plus the continuation of the plot boundary.
// Same axes as the rest: x = east, y = south, z = height above +-0.00. The shell is a facade only:
// windows are dark glass and nobody walks in there.
import * as THREE from 'three';
import { Builder, P } from './geo.js';
import { wall } from './house.js';
import { fenceRun, ZB, NE, SE, SW } from './site.js';
import { frame, car, plant, shrub } from './kit.js';

// plan lines (outer faces)
const yN = 9.72, yAB = 12.1, yBC = 14.5, yS = 18.9;   // party wall, the two steps of the west front, south wall
const xA = -1.36, xB = -1.62, xC = -1.92;             // west front: north part, entrance part, living-room part
const xE = 5.35, xK = 5.74, yK = 13.85;               // east wall, kitchen block (0.4 m proud), its south end
const yT = 12.2, xT0 = -0.4, xT1 = 2.0;               // attic north wall; stair tower between the two roof terraces
const RIDGE = 15.5;
const zMain = (y) => 9.2 - 0.52 * Math.abs(y - RIDGE); // main roof, 52 %
const zStair = (y) => 9.2 - 0.52 * Math.abs(y - 12.37); // roof over the stair tower

function copyInto(src, dst, remap) {
  for (const [mat, bk] of src.buckets) {
    const m = remap(mat);
    if (!m) continue;
    const pos = [], nor = [], uv = [];
    for (const k of bk.idx) {
      pos.push(bk.pos[k * 3], bk.pos[k * 3 + 1], bk.pos[k * 3 + 2]);
      nor.push(bk.nor[k * 3], bk.nor[k * 3 + 1], bk.nor[k * 3 + 2]);
      uv.push(bk.uv[k * 2], bk.uv[k * 2 + 1]);
    }
    if (pos.length) dst.raw(m, pos, nor, uv);
  }
}

// a rectangular tiled roof plane (z = zf(y)) with boarded underside and fascia
function tiles(T, M, x0, x1, y0, y1, zf, ridgeEdge) {
  const dz = (zf(y1) - zf(y0)) / (y1 - y0);
  const n = new THREE.Vector3(0, 1, -dz).normalize();
  const q = (d) => [P(x0, y0, zf(y0) + d), P(x1, y0, zf(y0) + d), P(x1, y1, zf(y1) + d), P(x0, y1, zf(y1) + d)];
  T.polyAuto(M.roof, q(0), n);
  T.polyAuto(M.woodLight, q(-0.2), n.clone().negate());
  const side = (ax, ay, bx, by, out) => T.polyAuto(M.woodDark, [P(ax, ay, zf(ay) - 0.2), P(bx, by, zf(by) - 0.2), P(bx, by, zf(by) + 0.01), P(ax, ay, zf(ay) + 0.01)], out);
  side(x0, y0, x0, y1, new THREE.Vector3(-1, 0, 0));
  side(x1, y0, x1, y1, new THREE.Vector3(1, 0, 0));
  if (ridgeEdge !== y0) side(x0, y0, x1, y0, new THREE.Vector3(0, 0, -1));
  if (ridgeEdge !== y1) side(x0, y1, x1, y1, new THREE.Vector3(0, 0, 1));
}

export function buildNeighbor(B, M) {
  const PL = M.plasterPastel, FR = M.aluWhite;
  const N = { plus: PL, minus: PL, cap: PL, jamb: PL };
  const PN = { plus: PL, minus: PL, edge: PL };
  const H = new Builder();
  H.doors = []; H.rooms = []; H.lamps = [];

  const zb = -0.9, zG = 2.9, zF = 5.9;
  const win = (s0, s1, z0, z1, o = {}) => ({ s0, s1, z0, z1, kind: 'window', frame: FR, ...o });
  // a wall in two storey bands, each with its own openings; walk it with the inside on the left-hand normal
  const W2 = (a, b, gf = [], ff = [], top = zF) => {
    wall(H, M, a, b, 0.2, zb, zG, N, gf);
    wall(H, M, a, b, 0.2, zG, top, N, ff);
  };
  const W1 = (a, b, z0, z1, ops = []) => wall(H, M, a, b, 0.2, z0, z1, N, ops);
  const glazed = (a, b, pts) => { // glass + frame for a shaped opening of a panel
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
    H.panel(a, b, 0.012, pts, M.glassDark);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      H.beam(FR, [a[0] + ux * p[0], a[1] + uy * p[0], p[1]], [a[0] + ux * q[0], a[1] + uy * q[0], q[1]], 0.05, 0.07);
    }
  };

  // ------------------------------------------------------------------ walls, ground + first floor
  // party wall (north)
  W2([xA, yN + 0.1], [xK, yN + 0.1], [], [], 6.5);
  W1([xT0, yN + 0.1], [xT1, yN + 0.1], 6.5, 7.91);
  W1([xT1, yN + 0.1], [xK, yN + 0.1], 6.5, 7.1);
  // east: kitchen block with the shelter room above it
  W2([xK - 0.1, yN], [xK - 0.1, yK], [win(0.83, 1.83, 1.07, 2.2), win(2.73, 3.73, 1.07, 2.2)], [win(0.83, 1.83, 4.2, 5.2, { frame: M.steel })], 7.1);
  W2([xK, yK - 0.1], [xE, yK - 0.1], [], [], 7.1);
  // east: living room with two glazed doors to the paved terrace, two windows above
  W2([xE - 0.1, yK - 0.2], [xE - 0.1, yS],
    [win(0.55, 2.4, 0, 2.2, { panes: 2, transom: 0.37 }), win(2.8, 4.6, 0, 2.2, { panes: 2, transom: 0.37 })],
    [win(0.65, 1.45, 4.17, 5.26, { panes: 1 }), win(3.3, 4.55, 4.17, 5.26)]);
  // south
  W2([xE, yS - 0.1], [xC, yS - 0.1], [win(4.55, 6.75, 1.0, 2.2, { panes: 3 })], [win(0.35, 2.45, 4.15, 5.25), win(3.55, 4.65, 4.15, 5.25)]);
  W1([xE, yS - 0.1], [xB, yS - 0.1], zF, 7.22);
  W1([xB, yS - 0.1], [xC, yS - 0.1], zF, 6.5);
  // west, living-room part: glazed door below, wide window above, parapet band on top
  W2([xC + 0.1, yS], [xC + 0.1, yBC], [win(1.2, 3.3, 0, 2.2, { panes: 2, transom: 0.37 })], [win(1.2, 3.3, 4.14, 5.22)], 6.5);
  W2([xC, yBC + 0.1], [xB, yBC + 0.1], [], [], 6.5);
  // west, entrance part
  W2([xB + 0.1, yBC + 0.2], [xB + 0.1, yAB], [{ s0: 0.95, s1: 2.0, z0: 0, z1: 2.2, kind: 'open' }], [win(1.28, 1.7, 3.55, 5.23, { panes: 1 })]);
  W2([xB, yAB + 0.1], [xA, yAB + 0.1], [], [], 6.5);
  // west, north part (WC below, bathroom above)
  W2([xA + 0.1, yAB + 0.2], [xA + 0.1, yN], [win(1.7, 2.17, 1.07, 2.24, { panes: 1, kind: 'frost' })],
    [win(1.0, 1.48, 4.14, 5.25, { panes: 1, kind: 'frost' }), win(1.67, 2.15, 4.14, 5.25, { panes: 1, kind: 'frost' })], 6.5);

  // entrance door: timber leaf with a long pull handle
  H.box(xB + 0.07, xB + 0.12, 12.72, 13.73, 0.02, 2.18, M.woodDark);
  for (const y of [12.7, 13.72]) H.box(xB + 0.03, xB + 0.14, y, y + 0.04, 0, 2.2, FR);
  H.box(xB + 0.03, xB + 0.14, 12.7, 13.76, 2.16, 2.2, FR);
  H.box(xB + 0.0, xB + 0.025, 13.5, 13.53, 0.75, 1.55, M.steel);
  for (const z of [0.8, 1.5]) H.box(xB + 0.0, xB + 0.07, 13.5, 13.53, z, z + 0.03, M.steel);
  H.box(xB - 0.02, xB, 12.3, 12.45, 1.65, 1.8, M.lampShade);

  // ------------------------------------------------------------------ attic: gables, knee walls
  const zr = (y) => zMain(y) - 0.2;
  W1([xB, yT + 0.1], [xE, yT + 0.1], zF, 7.27);
  { // west gable with the two shaped windows
    const a = [xB + 0.1, yS], b = [xB + 0.1, yT];
    const h1 = [[2.43, 7.0], [3.28, 7.0], [3.28, 8.59], [2.43, 8.15]];
    const h2 = [[3.6, 7.0], [4.45, 7.0], [4.45, 8.1], [3.6, 8.55]];
    H.panel(a, b, 0.2, [[0, zF], [6.7, zF], [6.7, zr(yT)], [3.4, zr(RIDGE)], [0, zr(yS)]], PN, [h1, h2]);
    glazed(a, b, h1); glazed(a, b, h2);
  }
  { // east gable with the two plaster ornaments
    const a = [xE - 0.1, yT], b = [xE - 0.1, yS];
    H.panel(a, b, 0.2, [[0, zF], [6.7, zF], [6.7, zr(yS)], [3.3, zr(RIDGE)], [0, zr(yT)]], PN);
    const a2 = [xE + 0.005, yT], b2 = [xE + 0.005, yS];
    H.panel(a2, b2, 0.03, [[2.26, 7.04], [3.12, 7.04], [3.12, 8.55], [2.26, 8.11]], M.plasterTrim);
    H.panel(a2, b2, 0.03, [[3.4, 7.04], [4.23, 7.04], [4.23, 8.16], [3.4, 8.6]], M.plasterTrim);
  }
  // main roof: ridge east-west over the attic room
  const rx0 = xB - 0.5, rx1 = xE + 0.5;
  tiles(H, M, rx0, rx1, 11.54, RIDGE, zMain, RIDGE);
  tiles(H, M, rx0, rx1, RIDGE, 19.46, zMain, RIDGE);
  H.beam(M.roof, [rx0, RIDGE, 9.2], [rx1, RIDGE, 9.2], 0.24, 0.1);
  for (const y of [11.9, 13.1, 14.3, RIDGE, 16.7, 17.9, 19.1]) H.beam(M.wood, [rx0 + 0.03, y, zMain(y) - 0.28], [rx1 - 0.03, y, zMain(y) - 0.28], 0.09, 0.14);

  // stair tower between the roof terraces: lean-to roof that runs into the main roof
  {
    const zt = (y) => (y < 10.4 ? 7.91 : 7.93 + (y - 10.4) * 0.52);
    const a = [xT0 + 0.1, yT], b = [xT0 + 0.1, yN];
    const hw = [[1.55, 6.6], [2.0, 6.6], [2.0, 7.15], [1.55, 7.15]];
    H.panel(a, b, 0.2, [[0, zF], [2.48, zF], [2.48, 7.91], [1.8, 7.91], [0, zt(yT)]], PN, [hw]);
    glazed(a, b, hw);
    H.panel([xT1 - 0.1, yN], [xT1 - 0.1, yT], 0.2, [[0, zF], [2.48, zF], [2.48, zt(yT)], [0.68, 7.91], [0, 7.91]], PN);
    H.box(xT0, xT1, yN, 10.45, 7.85, 7.93, M.concrete);
    tiles(H, M, xT0 - 0.3, xT1 + 0.3, 10.25, 12.37, zStair, 12.37);
    tiles(H, M, xT0 - 0.3, xT1 + 0.3, 12.37, 13.93, zStair, 12.37);
    H.beam(M.roof, [xT0 - 0.3, 12.37, 9.2], [xT1 + 0.3, 12.37, 9.2], 0.24, 0.1);
    for (const [x, s] of [[xT0, -1], [xT1, 1]]) H.polyAuto(PL, [P(x, yT, 7.45), P(x, 13.93, 8.3), P(x, 12.37, 9.02), P(x, yT, 8.9)], new THREE.Vector3(s, 0, 0));
  }

  // roof terraces either side of the tower, parapets and copings
  H.box(xA + 0.2, xT0, yN + 0.2, yT, 5.85, 5.95, M.terraceTile);
  H.box(xT1, xK - 0.2, yN + 0.2, yT, 5.85, 5.95, M.terraceTile);
  H.box(xA - 0.03, xA + 0.23, yN, yAB + 0.2, 6.5, 6.55, M.coping);
  H.box(xA, xT0, yN - 0.02, yN + 0.22, 6.5, 6.55, M.coping);
  H.box(xB - 0.03, xA, yAB - 0.03, yAB + 0.2, 6.5, 6.55, M.coping);
  H.box(xT1, xK + 0.03, yN - 0.02, yN + 0.22, 7.1, 7.15, M.coping);
  H.box(xK - 0.23, xK + 0.03, yN, yK + 0.03, 7.1, 7.15, M.coping);
  H.box(xE, xK - 0.2, yT + 0.2, yK, 7.06, 7.12, M.concrete);
  // parapet band of the living-room block, with the narrow ledge behind it
  H.box(xC - 0.04, xC, yBC - 0.04, yS + 0.04, 5.74, 6.5, PL);
  H.box(xC, xB, yS, yS + 0.04, 5.74, 6.5, PL);
  H.box(xC - 0.07, xC + 0.23, yBC - 0.05, yS + 0.05, 6.5, 6.55, M.coping);
  H.box(xC + 0.2, xB, yBC + 0.2, yS - 0.2, 6.0, 6.08, M.concrete);
  // solar water heater and collectors on the east roof terrace
  {
    const g = new THREE.CylinderGeometry(0.27, 0.27, 1.1, 16);
    g.rotateZ(Math.PI / 2);
    H.mesh(M.whiteGloss, g, new THREE.Matrix4().makeTranslation(2.95, 6.72, 10.55));
    g.dispose();
    for (const x of [2.6, 3.3]) H.box(x - 0.03, x + 0.03, 10.3, 10.8, 5.95, 6.5, M.steel);
    const n = new THREE.Vector3(0, 0.866, 0.5);
    for (const x of [3.6, 4.6]) {
      H.polyAuto(M.solar, [P(x, 11.9, 6.1), P(x + 0.92, 11.9, 6.1), P(x + 0.92, 10.43, 6.95), P(x, 10.43, 6.95)], n);
      H.box(x + 0.02, x + 0.9, 10.43, 10.48, 5.95, 6.93, M.steel);
    }
  }

  // laundry screen on the east wall of the first floor
  H.box(xE, xE + 0.5, 13.87, 16.15, 3.0, 3.08, PL);
  H.box(xE + 0.44, xE + 0.5, 13.87, 16.15, 3.88, 3.96, PL);
  H.box(xE, xE + 0.5, 16.09, 16.15, 3.08, 3.96, PL);
  for (let y = 13.87; y < 16.05; y += 0.325) H.box(xE + 0.44, xE + 0.5, y, y + 0.2, 3.08, 3.88, PL);
  // flower box with rails under the wide west window, planter ledge under the south window
  H.box(xC - 0.3, xC, 15.35, 17.95, 3.5, 3.78, PL);
  for (const z of [3.9, 4.02]) H.box(xC - 0.3, xC - 0.275, 15.35, 17.95, z, z + 0.025, M.iron);
  for (const y of [15.35, 17.925]) H.box(xC - 0.3, xC, y, y + 0.025, 3.78, 4.045, M.iron);
  H.box(-1.5, 0.9, yS, yS + 0.3, 0.55, 0.95, PL);

  copyInto(H, B, (m) => (m === M.glass ? M.glassDark : m));
  B.collide(xC, xK, yN, yS, -2, 12, true);
  for (const y of [15.7, 16.3, 16.9, 17.5]) shrub(frame(B, xC - 0.15, y, 3.74), M, 0.2, M.leaf, M.leafDark, M.flowerRed);
  for (const x of [-1.1, -0.35, 0.45]) shrub(frame(B, x, yS + 0.15, 0.9), M, 0.22, M.leafLight, M.leaf, M.flowerPink);

  // ------------------------------------------------------------------ timber pergolas (+2.7)
  const wood = M.wood;
  for (const y of [12.15, 15.25, 18.35]) B.box(-3.06, -2.94, y - 0.06, y + 0.06, -0.05, 2.56, wood);
  B.box(-3.07, -2.93, 12.0, 18.5, 2.56, 2.72, wood);
  for (let y = 12.22; y < 18.46; y += 0.52) B.box(-3.3, y < yBC ? xB : xC, y - 0.03, y + 0.03, 2.72, 2.86, wood);
  for (const y of [13.85, 16.25, 18.65]) B.box(7.24, 7.36, y - 0.06, y + 0.06, -0.05, 2.6, wood);
  B.box(7.23, 7.37, 13.6, 18.9, 2.6, 2.76, wood);
  for (let y = 13.75; y < 18.85; y += 0.52) B.box(xE, 7.6, y - 0.03, y + 0.03, 2.76, 2.9, wood);

  // ------------------------------------------------------------------ the yard
  const bx = (y) => SW[0] - (1.42 / 12.05) * (y - SW[1]); // the street boundary, continued south
  const S2 = [bx(21.75), 21.75], SE2 = [10.0, 21.5];
  // raised paved terrace along the west front, steps down to the street gate, planting strip
  B.prism([[-5.0, 14.2], [-3.3, 14.2], [-3.3, 12.0], [-1.3, 12.0], [-1.3, 14.6], [-1.85, 14.6], [-1.85, 18.95], [-5.0, 18.95]], -1.0, -0.05, { top: M.patioTile, side: M.stone, bottom: null });
  for (let i = 1; i <= 3; i++) B.box(-3.3 - 0.32 * i, -3.3 - 0.32 * (i - 1), 12.25, 14.0, -1.0, -0.05 - 0.15 * i, M.coping, { bottom: false });
  B.prism([[-5.0, 14.2], [-5.0, 18.95], [bx(18.95) + 0.1, 18.95], [bx(14.2) + 0.1, 14.2]], -1.0, -0.2, { top: M.soil, side: M.stone, bottom: null });
  B.box(-5.0, xC, 18.55, 18.72, -0.05, 0.4, PL); B.box(-5.03, xC, 18.52, 18.75, 0.4, 0.45, M.coping);
  for (const [x, y, r] of [[-3.75, 14.32, 0.26], [-4.3, 14.38, 0.3], [-4.85, 14.3, 0.24], [-5.35, 14.5, 0.28]]) frame(B, x, y, -0.35).sphere(M.coping, 0, 0, 0.1, r, 1.25, 0.9, 0.7);
  for (const [y, m, f] of [[15.3, M.leafOlive, null], [16.4, M.leaf, M.flowerPurple], [17.5, M.leafDark, null], [18.4, M.leafLight, M.flowerYellow]]) shrub(frame(B, bx(y) + 0.75, y, -0.2), M, 0.42, m, M.leafDark, f);
  plant(frame(B, -1.1, 12.4, -0.05), M, 1.1, 'bush');
  plant(frame(B, -1.25, 14.05, -0.05), M, 0.8, 'tree');
  B.rug(M.fabricDark, xB - 0.75, xB - 0.05, 12.95, 13.5, -0.04);
  // bin / meter niche at the street corner of the plot
  B.box(-4.1, -3.96, 9.85, 11.92, -1.0, 0.7, M.stone); B.box(-4.13, -3.93, 9.85, 11.95, 0.7, 0.75, M.coping);
  B.box(bx(11.86), -3.96, 11.8, 11.92, -1.0, 0.7, M.stone); B.box(bx(11.86) - 0.02, -3.93, 11.77, 11.95, 0.7, 0.75, M.coping);
  { const F = frame(B, -4.55, 11.3, ZB, 0); F.box(M.plasticGreen, -0.3, 0.3, -0.35, 0.35, 0.12, 1.0); F.box(M.plasticGreen, -0.33, 0.33, -0.38, 0.38, 1.0, 1.07); }
  for (const y of [10.15, 10.5]) { B.cyl(M.aluWhite, -4.38, y, ZB, ZB + 0.95, 0.15, 12); B.cyl(M.steel, -4.38, y, ZB + 0.95, ZB + 1.07, 0.05, 8); }
  // paved terrace on the east side, a few plants in the back garden
  B.box(xE, 8.35, 13.5, 18.75, -0.3, -0.05, M.patioTile, { bottom: false });
  for (const [x, y, m, f] of [[9.6, 11.2, M.leaf, M.flowerRed], [9.45, 13.4, M.leafLight, null], [9.2, 16.0, M.leafOlive, M.flowerYellow], [9.0, 18.6, M.leaf, null], [6.6, 20.9, M.leafDark, M.flowerPink]]) shrub(frame(B, x, y, -0.14), M, 0.5, m, M.leafDark, f);
  plant(frame(B, xE + 0.45, 18.35, -0.05), M, 1.2, 'tree');

  // parking along the south boundary: a ramp from the street, the roofed bay, the open bay
  const zP = -0.5;
  B.box(-5.3, 3.95, 18.95, 21.72, -1.0, zP, M.pavers, { bottom: false });
  B.polyAuto(M.pavers, [P(bx(18.95) + 0.05, 18.95, ZB + 0.01), P(bx(21.72) + 0.05, 21.72, ZB + 0.01), P(-5.3, 21.72, zP), P(-5.3, 18.95, zP)], new THREE.Vector3(-0.12, 1, 0).normalize());
  B.box(3.95, 4.1, 18.95, 21.6, -1.0, 0.7, M.stone); B.box(3.92, 4.13, 18.92, 21.6, 0.7, 0.75, M.coping);
  { // heating-oil tank by the south wall
    const g = new THREE.CylinderGeometry(0.3, 0.3, 1.0, 14);
    g.rotateZ(Math.PI / 2);
    B.mesh(M.plasticGrey, g, new THREE.Matrix4().makeTranslation(4.6, 0.55, 19.25));
    g.dispose();
    for (const x of [4.25, 4.95]) B.box(x - 0.03, x + 0.03, 19.0, 19.5, -0.14, 0.3, M.iron);
  }
  { // roofed parking bay: tiled mono-pitch on steel posts (+2.6 at the house side)
    const zc = (y) => 2.5 - (y - 18.85) * 0.17;
    tiles(B, M, -6.35, -2.2, 18.85, 21.7, zc);
    for (const x of [-6.2, -4.3, -2.35]) for (const y of [19.02, 21.5]) B.box(x - 0.05, x + 0.05, y - 0.05, y + 0.05, -0.7, zc(y) - 0.2, M.alu);
    for (const y of [19.02, 21.5]) B.box(-6.3, -2.25, y - 0.04, y + 0.04, zc(y) - 0.32, zc(y) - 0.2, M.alu);
  }
  car(frame(B, -3.9, 20.3, zP, Math.PI), M, M.carPaint2, 4.3);
  car(frame(B, 1.5, 20.3, zP, Math.PI), M, M.carPaint, 4.1);

  // ------------------------------------------------------------------ the plot line, continued
  const at = (y) => [bx(y), y];
  const gate = (a, b) => { // sliding driveway gate bay
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), rot = Math.atan2(dy, dx), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    for (const e of [a, b]) B.obox(e[0], e[1], 0.12, 0.12, -1, 1.0, rot, M.alu);
    B.obox(cx, cy, len, 0.05, ZB + 0.05, ZB + 0.13, rot, M.alu);
    B.obox(cx, cy, len, 0.05, 0.86, 0.94, rot, M.alu);
    for (let z = ZB + 0.17; z < 0.84; z += 0.115) B.obox(cx, cy, len - 0.04, 0.02, z, z + 0.085, rot, M.alu);
    B.collideO(cx, cy, len + 0.1, 0.2, -1.5, 1.3, rot, true);
  };
  fenceRun(B, M, at(11.9), at(12.45), 0.9, 1.5);
  { const p = at(12.45), q = at(13.6); // pedestrian gate between two stone posts
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy), rot = Math.atan2(dy, dx);
    for (const e of [p, q]) { B.obox(e[0], e[1], 0.3, 0.3, -1, 1.25, rot, M.stone); B.obox(e[0], e[1], 0.36, 0.36, 1.25, 1.31, rot, M.coping); }
    B.obox((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, len - 0.3, 0.04, ZB + 0.06, ZB + 0.12, rot, M.iron);
    B.obox((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, len - 0.3, 0.04, 1.02, 1.08, rot, M.iron);
    for (let s = 0.22; s < len - 0.2; s += 0.11) B.cyl(M.iron, p[0] + (dx / len) * s, p[1] + (dy / len) * s, ZB + 0.1, 1.05, 0.009, 6);
    B.collideO((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, len, 0.2, -1.5, 1.3, rot, true);
  }
  fenceRun(B, M, at(13.6), at(18.9), 0.9, 1.5);
  gate(at(18.96), at(21.6));
  fenceRun(B, M, S2, SE2, 1.0, 1.7);
  fenceRun(B, M, SE, SE2, 1.4, 1.95);
  // along the north road, past the corner of this plot
  fenceRun(B, M, NE, [27.5, -3.0], 1.4, 1.95);
  fenceRun(B, M, [27.5, -3.0], [46, -3.0], 1.4, 1.95, { slat: M.aluWhite });
  fenceRun(B, M, [27.5, -3.0], [27.2, 12], 1.4, 1.95);
}
