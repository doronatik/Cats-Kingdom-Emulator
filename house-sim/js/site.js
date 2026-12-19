// The plot (north half of the lot), its boundary fence, pergolas, parking, garden and surroundings.
import * as THREE from 'three';
import { P } from './geo.js';
import { frame, table, chair, plant, tree, oliveTree, cypress, shrub, car, cat, sofa } from './kit.js';

export const ZA = -0.10; // garden level  (45.10 - 45.20)
export const ZB = -0.65; // street / parking / entry path level (44.55)

// plot boundary, clockwise from the north-west corner
export const NW = [-0.6, -3.0], NE = [11.8, -3.0], SE = [10.85, 9.7], SW = [-5.33, 9.7];
export const ARC = [[-5.33, 9.7], [-5.14, 7.1], [-4.9, 5.2], [-4.53, 3.27], [-4.33, 2.4], [-4.04, 1.47], [-3.18, -0.06], [-2.31, -1.15], [-0.6, -3.0]];

// stone (or plaster) boundary wall with a slatted fence on top
export function fenceRun(B, M, a, b, zBase, zTop, opt = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), rot = Math.atan2(dy, dx);
  const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
  const g0 = opt.ground ?? -1.0;
  const wallMat = opt.mat || M.stone;
  if (!opt.fenceOnly) {
    B.obox(cx, cy, len + 0.2, 0.2, g0, zBase, rot, wallMat);
    B.obox(cx, cy, len + 0.26, 0.28, zBase, zBase + 0.05, rot, M.coping);
  }
  if (opt.panel && zTop > zBase + 0.1) {
    // wide sheet-metal boards with a narrow gap between them, on square posts
    const n = Math.max(1, Math.round(len / 2.2)), k = Math.max(1, Math.round((zTop - zBase - 0.05) / opt.panel)), gap = 0.07, h = (zTop - zBase - 0.05 - k * gap) / k;
    for (let i = 0; i <= n; i++) { const t = i / n; B.obox(a[0] + dx * t, a[1] + dy * t, 0.07, 0.07, zBase + 0.05, zTop + 0.02, rot, opt.post || M.alu); }
    for (let i = 0; i < k; i++) { const z = zBase + 0.05 + gap + i * (h + gap); B.obox(cx, cy, len + (opt.fenceOnly ? 0.06 : 0), 0.03, z, z + h, rot, opt.slat || M.deck); }
  } else if (zTop > zBase + 0.1) {
    const n = Math.max(1, Math.round(len / 1.6));
    for (let i = 0; i <= n; i++) {
      const t = i / n; B.obox(a[0] + dx * t, a[1] + dy * t, 0.06, 0.06, zBase + 0.05, zTop + 0.03, rot, opt.post || M.alu);
    }
    const slat = opt.slat || M.deck;
    for (let z = zBase + 0.1; z < zTop - 0.04; z += 0.115) B.obox(cx, cy, len, 0.022, z, z + 0.09, rot, slat);
  }
  if (!opt.fenceOnly) B.collideO(cx, cy, len + 0.2, 0.24, -1.5, Math.max(zTop, zBase) + 0.3, rot, true);
}

export function buildSite(B, M) {
  // ------------------------------------------------------------ ground
  B.box(-220, 220, -220, 220, -1.2, -0.78, M.grassFar, { bottom: false, px: false, nx: false, plus: false, minus: false });
  B.floor(-220, 220, -220, 220, ZB);
  // The plot sits on a street corner: the street on the west and a two-lane road right along the north side.
  const RN0 = -12.4, RN1 = -5.2;     // north road, kerb to kerb (7.2 m)
  B.box(-18.8, -6.8, RN0, 120, -1.0, -0.76, M.asphalt, { bottom: false });
  B.box(-6.8, 140, RN0, RN1, -1.0, -0.76, M.asphalt, { bottom: false });
  B.box(-6.8, -1.2, RN1, 120, -1.0, -0.68, M.sidewalk, { bottom: false });
  B.box(-1.2, 140, RN1, -3.0, -1.0, -0.68, M.sidewalk, { bottom: false });
  B.box(-18.8, 140, RN0 - 2.0, RN0, -1.0, -0.68, M.sidewalk, { bottom: false });
  for (const [x0, x1, y0, y1] of [[-6.95, -6.8, RN1, 120], [-6.8, 140, RN1 - 0.15, RN1], [-18.8, 140, RN0, RN0 + 0.15]]) B.box(x0, x1, y0, y1, -1.0, -0.66, M.coping, { bottom: false });
  // lane markings: dashed centre lines, solid edge lines, a stop line where the street meets the road
  for (let y = 0; y < 110; y += 6) B.box(-12.9, -12.75, y, y + 3, -0.762, -0.754, M.white, { bottom: false });
  for (let x = -4; x < 132; x += 6) B.box(x, x + 3, (RN0 + RN1) / 2 - 0.075, (RN0 + RN1) / 2 + 0.075, -0.762, -0.754, M.white, { bottom: false });
  B.box(-6.6, 140, RN1 - 0.42, RN1 - 0.3, -0.762, -0.754, M.white, { bottom: false });
  B.box(-6.6, 140, RN0 + 0.3, RN0 + 0.42, -0.762, -0.754, M.white, { bottom: false });
  B.box(-12.6, -7.1, RN1 + 0.5, RN1 + 0.8, -0.762, -0.754, M.white, { bottom: false });
  // west of the street there is no building at all: an open green field
  B.box(-230, -18.8, -230, 230, -1.0, -0.74, M.field, { bottom: false, px: false, nx: false, plus: false, minus: false });
  B.box(-19.0, -18.8, RN0 - 2.0, 120, -1.0, -0.66, M.coping, { bottom: false });
  // beyond the north road: a strip of park, then houses
  B.box(-18.8, 140, -60, RN0 - 2.0, -1.0, -0.6, M.grass, { bottom: false });
  B.box(11.0, 120, -3.0, 60, -1.0, -0.14, M.grass, { bottom: false });
  B.box(0, 11.2, 9.7, 18.95, -1.0, -0.14, M.grass, { bottom: false });
  B.box(3.95, 11.2, 18.95, 21.72, -1.0, -0.14, M.grass, { bottom: false });
  B.box(0, 11.2, 21.72, 60, -1.0, -0.14, M.grass, { bottom: false });
  B.box(-6.9, 0, 9.7, 21.9, -1.0, ZB, M.pavers, { bottom: false });

  // the plot: west zone (pavers, 44.55) and garden zone (lawn, 45.10)
  // The paving stops at the line of the house's north face (y = 0): everything north of it is garden.
  B.prism([[1.75, 0], [1.75, 9.7], ...ARC.slice(0, 7)], -1.0, ZB, { top: M.courtTile, side: M.concrete, bottom: null });
  const GX0 = -1.05, GX1 = 0.0, GY = -0.9;   // steps up to the garden, cut into its south edge right by the house corner
  B.prism([NW, [11.8, -3], [10.85, 9.7], [1.75, 9.7], [1.75, 0], [GX1, 0], [GX1, GY], [GX0, GY], [GX0, 0], ARC[6], ARC[7]], -1.0, ZA, { top: M.grass, side: M.stone, bottom: null });
  B.floor(1.75, 12, 0, 9.7, ZA);
  B.floor(GX1, 12, -3.0, 0, ZA);
  B.floor(GX0, GX1, -3.0, GY, ZA);
  B.floor(-3.3, GX0, -3.0, 0, ZA);
  B.collide(GX0 - 0.06, GX0, GY, 0.0, -1.0, ZA, true);
  B.collide(GX1, GX1 + 0.06, GY, 0.0, -1.0, ZA, true);
  // the garden's edge is a rockery ("masla'a"): rough limestone boulders in two courses, no blocks
  { const rock = (x, y, z, rx, ry, rz, seed) => {
      const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
        const hs = Math.sin(vx * 12.9898 + vy * 78.233 + vz * 37.719 + seed * 4.37) * 43758.5453;
        const k = 1 + 0.2 * Math.sin(vx * 2.3 + seed) * Math.cos(vz * 1.9 + seed * 1.3) + 0.13 * Math.sin(vy * 3.1 + seed * 2.1) + (hs - Math.floor(hs) - 0.5) * 0.09;
        p.setXYZ(i, vx * k, Math.max(-0.8, Math.min(0.86, vy * k)), vz * k);
      }
      g.computeVertexNormals();
      B.put(M.rock, g, x, y, z, seed * 1.7, rx, rz, ry, true);
      g.dispose();
    };
    let sd = 11; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (const [xa, xb] of [[-3.0, GX0], [GX1, 1.5]]) {
      B.box(xa + 0.12, Math.min(xb, 1.3) - 0.12, -0.02, 0.04, ZB, ZA - 0.04, M.soil);
      // a boulder right at each side of the steps
      { const xe = xa < -1 ? xb - 0.23 : xa + 0.23; rock(xe, 0.17, ZB + 0.12, 0.25, 0.26, 0.27, 7 + xe); rock(xe, 0.02, ZA - 0.09, 0.24, 0.2, 0.19, 3 + xe); }
      B.collide(xa - 0.2, Math.min(xb, 1.3), -0.06, 0.42, -1.0, ZA, true);
      for (let x = xa < -1 ? xa + 0.3 : xa + 0.62; x < (xa < -1 ? xb - 0.42 : xb - 0.25); ) {   // lower course, big boulders
        const rx = 0.27 + R() * 0.12, far = x > 0.9 ? 0.6 : 1;
        rock(x, (0.2 + R() * 0.06) * far, ZB + 0.1 + R() * 0.05, rx, (0.25 + R() * 0.07) * far, 0.24 + R() * 0.06, R() * 40);
        x += rx * 1.45 + R() * 0.08;
      }
      for (let x = xa < -1 ? xa + 0.22 : xa + 0.52; x < (xa < -1 ? xb - 0.3 : xb - 0.15); ) {   // upper course, set back into the bank
        const rx = 0.2 + R() * 0.1;
        rock(x, 0.02 + R() * 0.05, ZA - 0.1 + R() * 0.05, rx, 0.2 + R() * 0.05, 0.17 + R() * 0.05, R() * 40);
        x += rx * 1.5 + R() * 0.06;
      }
    }
  }
  [[0, -0.3, -0.51], [-0.3, -0.6, -0.37], [-0.6, GY, -0.235]].forEach(([y1, y0, h]) => {
    B.box(GX0, GX1, y0 - 0.3, y1, -1.0, h, M.patioTile, { bottom: false });
    B.floor(GX0, GX1, y0, y1, h);
  });

  // paved terrace under the east pergola + paths
  B.box(6.4, 9.75, -0.3, 4.9, -0.3, ZA + 0.025, M.patioTile, { bottom: false });
  B.floor(6.4, 9.75, -0.3, 4.9, ZA + 0.025);
  B.box(2.4, 6.4, -1.55, -0.35, -0.3, ZA + 0.02, M.patioTile, { bottom: false });
  B.box(6.4, 7.5, -1.55, -0.3, -0.3, ZA + 0.02, M.patioTile, { bottom: false });
  for (let i = 0; i < 5; i++) B.box(6.55, 7.25, 5.25 + i * 0.85, 5.85 + i * 0.85, -0.3, ZA + 0.02, M.patioTile, { bottom: false });
  // planting beds
  B.box(2.6, 11.5, -2.85, -2.2, -0.3, ZA + 0.03, M.soil, { bottom: false });
  B.prism([[10.6, -2.2], [11.55, -2.2], [10.75, 9.5], [9.9, 9.5]], -0.3, ZA + 0.03, { top: M.soil, side: M.soil, bottom: null });

  // ------------------------------------------------------------ entrance: two broad steps parallel to the front door,
  // rising west -> east to the landing; the court tiles run on over them, each nose finished with a stone strip
  const wood = M.wood;
  { const LX = -1.1, TX = -1.5, LY0 = 4.2, LY1 = 6.6, zL = -0.15, zT = -0.40, ct = M.courtTile;
    B.box(TX, LX + 0.3, LY0, LY1, -1.0, zT, ct, { bottom: false }); B.floor(TX, LX, LY0, LY1, zT);
    B.box(LX, 0, LY0, LY1, -1.0, zL, ct, { bottom: false }); B.floor(LX, 0.05, LY0, LY1, zL);
    for (const [x, z] of [[TX, zT], [LX, zL]]) B.box(x - 0.012, x + 0.035, LY0 - 0.005, LY1 + 0.005, z - 0.035, z + 0.004, M.coping);
    B.box(-0.05, 0.0, 4.5, 6.4, zL, 0.0, M.coping);                       // door threshold
    // the open ends of the landing are too high to step onto
    for (const y of [LY0, LY1 - 0.05]) B.collide(LX, 0, y, y + 0.05, -1, zL, true);
    B.rug(M.fabricDark, -0.8, -0.32, 5.07, 5.83, zL + 0.012);             // door mat

    // ---- the pots that crowd both sides of the door
    const pot = (F, mat, r, h) => {
      F.lathe(mat, [[0.001, 0], [r * 0.7, 0], [r * 0.72, 0.006], [r * 0.97, h * 0.86], [r * 1.07, h * 0.87], [r * 1.07, h], [r * 0.95, h], [r * 0.93, h * 0.9], [0.001, h * 0.9]], 0, 0, 0, 18);
      F.cyl(M.soil, 0, 0, h * 0.9, h * 0.93, r * 0.92, 14); F.collide(-r, r, -r, r, 0, h + 0.25);
    };
    // blue-grey finger succulent ("chalk sticks"): upturned fingers spilling over the rim
    const fingers = (F, z, n, len, seed) => { for (let i = 0; i < n; i++) {
      const a = i * 2.4 + seed, k = 0.55 + ((i * 7 + seed * 3) % 5) * 0.11, out = 0.35 + ((i * 3) % 4) * 0.3, r0 = 0.02 + (i % 3) * 0.025;
      const c = Math.cos(a), sn = Math.sin(a), m = [c * (r0 + len * k * out * 0.6), sn * (r0 + len * k * out * 0.6), z + len * k * 0.25];
      F.limb(M.succulent, [c * r0, sn * r0, z - 0.01], m, 0.011, 0.01, 5); F.limb(M.succulent, m, [m[0] + c * len * k * out * 0.3, m[1] + sn * len * k * out * 0.3, m[2] + len * k * 0.55], 0.01, 0.004, 5);
    } };
    // leafy pot plant with blossom
    const leafy = (F, z, r, a, b, flower, seed = 0) => {
      F.blob(a, 0, 0, z + r * 0.75, r); F.blob(b, r * 0.55, r * 0.25, z + r * 0.6, r * 0.7); F.blob(a, -r * 0.5, -r * 0.35, z + r * 0.95, r * 0.68); F.blob(b, -r * 0.15, r * 0.55, z + r * 1.15, r * 0.55);
      if (flower) for (let i = 0; i < 7; i++) { const q = i * 2.4 + seed, d = r * (0.35 + (i % 3) * 0.25); F.sphere(flower, Math.cos(q) * d, Math.sin(q) * d, z + r * (1.25 + (i % 4) * 0.13), 0.028, 1, 1, 0.8, 6); }
    };
    // north of the door, on the landing: a blue glazed pot with a jade plant by the jamb, a succulent at the head of the steps
    { const F = frame(B, -0.26, 4.42, zL); pot(F, M.ceramicBlue, 0.17, 0.3);
      for (const z of [0.07, 0.15, 0.23]) F.cyl(M.ceramic, 0, 0, z, z + 0.02, 0.17 * (0.78 + z), 18);
      F.limb(M.bark, [0, 0, 0.27], [0.02, 0.01, 0.5], 0.022, 0.016, 6);
      for (const [x, y, z, r] of [[0, 0, 0.58, 0.13], [0.11, 0.05, 0.5, 0.1], [-0.1, -0.06, 0.52, 0.1], [0.02, -0.1, 0.68, 0.09], [-0.04, 0.1, 0.66, 0.09]]) F.blob(M.leafSolid, x, y, z, r); }
    { const F = frame(B, -0.68, 4.4, zL); pot(F, M.terracotta, 0.13, 0.2); fingers(F, 0.2, 16, 0.32, 1); }
    // ... and down on the court, hard against the wall and the end of the steps
    { const F = frame(B, -1.0, 3.95, ZB); pot(F, M.ceramicSand, 0.17, 0.26); fingers(F, 0.26, 20, 0.4, 3); }
    { const F = frame(B, -1.3, 3.7, ZB); pot(F, M.terracotta, 0.11, 0.16); fingers(F, 0.16, 12, 0.26, 5); }
    { const F = frame(B, -0.36, 3.86, ZB); pot(F, M.terracotta, 0.19, 0.3); leafy(F, 0.3, 0.26, M.leaf, M.leafLight, M.flowerPink, 1); }
    { const F = frame(B, -0.72, 3.42, ZB); pot(F, M.plasticGrey, 0.2, 0.3); leafy(F, 0.3, 0.3, M.leafLight, M.leaf, M.flowerPink, 4); }
    { const F = frame(B, -0.27, 3.3, ZB); pot(F, M.terracotta, 0.16, 0.26); leafy(F, 0.26, 0.24, M.leafDark, M.leaf, null); }
    { const F = frame(B, -1.12, 3.1, ZB, 0.5);                            // dark trough with a burgundy-leaved plant
      F.rbox(M.blackMetal, -0.28, 0.28, -0.13, 0.13, 0, 0.26, 0.015); F.box(M.soil, -0.26, 0.26, -0.11, 0.11, 0.24, 0.262);
      for (const [x, y, z, r] of [[-0.14, 0, 0.42, 0.15], [0.1, 0.03, 0.46, 0.17], [0.0, -0.04, 0.6, 0.13], [0.2, -0.02, 0.36, 0.1]]) F.blob(M.leafRed, x, y, z, r);
      F.collide(-0.28, 0.28, -0.13, 0.13, 0, 0.6); }
    for (const y of [2.98, 3.62]) {                                        // white troughs along the foot of the wall
      const F = frame(B, -0.11, y, ZB, Math.PI / 2);
      F.rbox(M.whiteGloss, -0.28, 0.28, -0.085, 0.085, 0, 0.15, 0.015); F.box(M.soil, -0.26, 0.26, -0.07, 0.07, 0.14, 0.152);
      for (let i = 0; i < 5; i++) F.blob(i % 2 ? M.leaf : M.leafLight, -0.2 + i * 0.1, 0, 0.21 + (i % 3) * 0.02, 0.075);
      F.collide(-0.28, 0.28, -0.085, 0.085, 0, 0.3); }
    // a little wooden plant stand in front of the dining-room window, with a white bowl and a clay pot
    { const F = frame(B, 0.33, 1.59, ZB, -Math.atan2(2.7, 1.7));
      for (const [y, z] of [[0.08, 0.42], [-0.12, 0.24]]) { F.box(wood, -0.42, 0.42, y - 0.09, y + 0.09, z, z + 0.025); }
      for (const x of [-0.38, 0.38]) { F.box(wood, x - 0.02, x + 0.02, 0.13, 0.17, 0, 0.42); F.box(wood, x - 0.02, x + 0.02, -0.21, -0.17, 0, 0.24); F.beam(wood, [x, -0.19, 0.22], [x, 0.15, 0.4], 0.04, 0.025); }
      { const Q = F.sub(-0.18, 0.08, 0.445); pot(Q, M.ceramic, 0.14, 0.15); leafy(Q, 0.15, 0.16, M.leaf, M.leafDark, null); }
      { const Q = F.sub(0.22, 0.08, 0.445); pot(Q, M.terracotta, 0.1, 0.17); fingers(Q, 0.17, 9, 0.2, 2); }
      F.collide(-0.42, 0.42, -0.21, 0.17, 0, 0.7); }
    // south of the door: a tall thin-stemmed plant with dark pink leaves, a geranium, a small pot by the jamb
    { const F = frame(B, -0.3, 6.38, zL); pot(F, M.terracotta, 0.15, 0.24);
      for (let i = 0; i < 7; i++) { const a = i * 2.4, tip = [Math.cos(a) * (0.1 + (i % 3) * 0.06), Math.sin(a) * (0.1 + (i % 3) * 0.06), 0.6 + (i % 4) * 0.13];
        F.limb(M.bark, [Math.cos(a) * 0.04, Math.sin(a) * 0.04, 0.22], tip, 0.006, 0.004, 5);
        for (let k = 0; k < 3; k++) F.blob(k % 2 ? M.leafRed : M.leafDark, tip[0] * (0.55 + k * 0.22), tip[1] * (0.55 + k * 0.22), 0.22 + (tip[2] - 0.22) * (0.55 + k * 0.22), 0.045); } }
    { const F = frame(B, -0.75, 6.36, zL); pot(F, M.ceramicSand, 0.16, 0.25); leafy(F, 0.25, 0.22, M.leaf, M.leafLight, M.flowerRed, 2); }
    plant(frame(B, -0.13, 6.5, zL), M, 0.22, 'small', M.ceramic);
  }
  // house number light
  B.box(-0.03, 0, 4.25, 4.4, 1.6, 1.75, M.lampShade);

  // wooden pergola on the east terrace (+2.95): no posts - it hangs off the house, its outer beam held by diagonal iron
  // ties that come down from anchor plates high on the east wall
  B.box(9.3, 9.46, -0.3, 4.95, 2.62, 2.8, wood);
  B.box(6.4, 6.46, -0.1, 4.7, 2.62, 2.8, wood);
  for (let y = -0.15; y < 4.85; y += 0.42) B.box(6.4, 9.8, y - 0.03, y + 0.03, 2.8, 2.95, wood);
  for (let x = 6.9; x < 9.7; x += 0.5) B.box(x - 0.02, x + 0.02, -0.3, 4.95, 2.95, 2.99, wood);
  { const F = frame(B, 0, 0, 0, 0);
    for (const y of [0.48, 1.74, 3.0, 4.26]) {
      F.beam(M.iron, [6.42, y, 4.75], [9.38, y, 2.84], 0.03, 0.03);
      F.box(M.iron, 6.4, 6.415, y - 0.05, y + 0.05, 4.66, 4.84); F.box(M.iron, 6.41, 6.46, y - 0.02, y + 0.02, 4.71, 4.79);
      for (const z of [4.69, 4.81]) F.sphere(M.steel, 6.417, y, z, 0.008, 1, 1, 1, 6);
      F.box(M.iron, 9.33, 9.43, y - 0.025, y + 0.025, 2.8, 2.87);
    }
    // festoon lights: two strings crossing in an X under the pergola; from the wall end of one of them the string
    // runs on across the lawn to the tree in the south-east corner of the garden and is tied round its trunk
    const zt = 2.6;
    const string = (a, b, sag, first = 0.5) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(4, Math.round(L / 0.5));
      const pt = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - 4 * sag * t * (1 - t)];
      F.tube(M.blackMetal, Array.from({ length: n + 1 }, (_, i) => pt(i / n)), 0.004, 5);
      for (let d = first * 0.36; d < L - 0.12; d += 0.36) {
        const [x, y, z] = pt(d / L);
        F.cyl(M.blackMetal, x, y, z - 0.04, z + 0.003, 0.011, 8);
        F.sphere(M.bulb, x, y, z - 0.064, 0.027, 1, 1, 1.15, 8);
      }
      for (const q of [a, b]) F.sphere(M.blackMetal, q[0], q[1], q[2], 0.012, 1, 1, 1, 6);
    };
    const nw = [6.47, -0.02, zt], sw = [6.47, 4.62, zt], ne = [9.29, -0.15, zt], se = [9.29, 4.8, zt];
    string(nw, se, 0.26); string(ne, sw, 0.19, 1);
    const tx = 9.75, ty = 8.1, tz = ZA + 1.8, k = Math.hypot(tx - sw[0], ty - sw[1]);
    string(sw, [tx - (tx - sw[0]) / k * 0.2, ty - (ty - sw[1]) / k * 0.2, tz], 0.16);
    const g = new THREE.TorusGeometry(0.2, 0.005, 5, 20); g.rotateX(Math.PI / 2); F.geo(M.blackMetal, g, tx, ty, tz, 0, 1, 1, 1, true); g.dispose(); }

  // outdoor dining set + lounge under the pergola
  { const F = frame(B, 7.45, 1.25, ZA + 0.025, 0);
    table(F, M, 0.9, 1.7, 0.74, M.deck, M.iron);
    for (const [x, y, a] of [[-0.75, -0.42, Math.PI / 2], [-0.75, 0.42, Math.PI / 2], [0.75, -0.42, -Math.PI / 2], [0.75, 0.42, -Math.PI / 2]]) chair(F.sub(x, y, 0, a), M, M.fabricBeige, M.iron);
    plant(F.sub(0, 0, 0.74), M, 0.3, 'small'); }
  sofa(frame(B, 7.6, 4.42, ZA + 0.025, Math.PI), M, 1.9, M.fabricBeige, [M.fabricTeal, M.fabricMustard]);
  table(frame(B, 8.05, 3.3, ZA + 0.025), M, 0.55, 0.8, 0.36, M.deck, M.iron);
  // barbecue
  { const F = frame(B, 8.35, 5.6, ZA + 0.02, 0);
    F.box(M.iron, -0.35, 0.35, -0.25, 0.25, 0.75, 0.9); F.box(M.black, -0.36, 0.36, -0.26, 0.26, 0.9, 1.12);
    for (const [x, y] of [[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]]) F.cyl(M.iron, x, y, 0, 0.75, 0.02, 6);
    F.box(M.steel, -0.25, 0.25, -0.3, -0.26, 1.0, 1.03); F.box(M.wood, 0.36, 0.7, -0.2, 0.2, 0.84, 0.87);
    F.collide(-0.36, 0.7, -0.26, 0.26, 0, 1.1); }
  // sun loungers on the lawn
  for (const y of [6.3, 7.4]) {
    const F = frame(B, 9.3, y, ZA, 0.12);
    F.box(M.woodLight, -0.95, 0.5, -0.32, 0.32, 0.26, 0.31); F.beam(M.woodLight, [0.5, 0, 0.29], [1.0, 0, 0.62], 0.64, 0.05);
    F.rbox(M.fabricWhite, -0.93, 0.48, -0.29, 0.29, 0.31, 0.38, 0.03); F.beam(M.fabricWhite, [0.5, 0, 0.35], [0.98, 0, 0.67], 0.58, 0.07);
    for (const [x, yy] of [[-0.85, -0.28], [-0.85, 0.28], [0.6, -0.28], [0.6, 0.28]]) F.box(M.woodLight, x - 0.03, x + 0.03, yy - 0.03, yy + 0.03, 0, 0.27);
    F.collide(-0.95, 1.0, -0.32, 0.32, 0, 0.5);
  }
  cat(frame(B, 9.25, 7.38, ZA + 0.38, 0.6), M, M.catGrey, 'sleep');
  // raised vegetable beds by the south fence
  for (const x of [7.4, 8.9]) {
    const F = frame(B, x, 8.95, ZA);
    F.box(M.deck, -0.6, 0.6, -0.35, 0.35, 0, 0.35); F.box(M.soil, -0.56, 0.56, -0.31, 0.31, 0.3, 0.36);
    for (let i = 0; i < 5; i++) { F.blob(i % 2 ? M.leafLight : M.leaf, -0.42 + i * 0.21, (i % 2) * 0.16 - 0.08, 0.45, 0.11); if (i % 2 === 0) F.sphere(M.flowerRed, -0.42 + i * 0.21, 0.1, 0.5, 0.035); }
    F.collide(-0.6, 0.6, -0.35, 0.35, 0, 0.5);
  }
  // trees and shrubs in the garden
  // the old olive tree stands in the north-west corner of the garden (its canopy is trimmed on the house side)
  oliveTree(frame(B, -0.6, -2.0, ZA), M);
  // west of it, by the street wall: a 1.5 m shrub, green with red young leaves
  { const F = frame(B, -1.8, -0.75, ZA);
    for (const [x, y] of [[0, 0], [0.09, 0.05], [-0.08, 0.06], [0.02, -0.09]]) F.limb(M.bark, [x, y, 0], [x * 3, y * 3, 0.6], 0.03, 0.018, 5);
    for (const [x, y, z, r, m] of [[0, 0, 0.55, 0.5, M.leaf], [0.3, 0.15, 0.75, 0.42, M.leafDark], [-0.3, -0.12, 0.7, 0.42, M.leaf], [0.05, -0.3, 0.92, 0.4, M.leafDark], [-0.1, 0.25, 0.98, 0.38, M.leaf],
      [0.08, 0, 1.24, 0.26, M.leafRed], [-0.26, 0.1, 1.12, 0.22, M.leafRed], [0.3, -0.15, 1.08, 0.22, M.leafRed], [0.38, 0.26, 0.9, 0.18, M.leafRed], [-0.42, -0.24, 0.86, 0.18, M.leafRed], [-0.05, -0.42, 0.7, 0.16, M.leafRed]]) F.blob(m, x, y, z, r);
    F.collide(-0.3, 0.3, -0.3, 0.3, 0, 1.2); }
  tree(frame(B, 10.1, -1.2, ZA), M, 3.4, 1.25, M.leaf, M.leafLight, 0.1);
  for (let i = 0; i < 12; i++) { const a = i * 2.39996, r = 0.5 + (i % 4) * 0.22; frame(B, 10.1, -1.2, ZA).sphere(M.lemon, Math.cos(a) * r, Math.sin(a) * r, 2.0 + (i % 5) * 0.28, 0.05, 1, 1, 1.2, 8); }
  tree(frame(B, 9.75, 8.1, ZA), M, 3.9, 1.5, M.leafOlive, M.leafDark, 0.16);
  for (const [x, y, f] of [[5.0, -2.55, M.flowerPink], [5.9, -2.5, M.flowerPurple], [7.3, -2.5, null], [8.6, -2.55, M.flowerRed]]) shrub(frame(B, x, y, ZA), M, 0.42, M.leaf, M.leafDark, f);
  for (const [x, y] of [[10.95, 0.6], [10.8, 2.5], [10.65, 4.4]]) shrub(frame(B, x, y, ZA), M, 0.5, M.leafLight, M.leaf, M.flowerYellow);
  shrub(frame(B, 10.45, 6.0, ZA), M, 0.45, M.leafDark, M.leaf, M.flowerPink);
  // herb pots by the kitchen window, hose reel ("galgalon") on the north wall
  for (let i = 0; i < 3; i++) plant(frame(B, 6.25 + (i % 2) * 0.1, 7.6 + i * 0.5, ZA), M, 0.45 + i * 0.1, 'bush');
  { const F = frame(B, 2.3, -0.12, ZA);
    F.cyl(M.plasticGrey, 0, 0, 0.5, 0.9, 0.2, 16); const g = new THREE.TorusGeometry(0.2, 0.03, 6, 18); F.geo(M.plasticGreen, g, 0, -0.04, 0.7, 0, 1, 1, 1, true); g.dispose(); }

  // ------------------------------------------------------------ parking
  // covered parking 4.80 x 3.00: a flat metal pergola (dark grey frame and slats), fixed to the house wall
  { const x0 = -4.85, x1 = -0.02, y0 = 6.72, y1 = 9.62, zT = 1.75, mt = M.ironGrey;
    for (const [x, y] of [[x0 + 0.06, y0 + 0.06], [x0 + 0.06, y1 - 0.06], [-2.4, y1 - 0.06]]) { B.box(x - 0.05, x + 0.05, y - 0.05, y + 0.05, ZB, zT - 0.16, mt); B.collide(x - 0.06, x + 0.06, y - 0.06, y + 0.06, -1, zT, true); }
    for (const y of [y0, y1 - 0.1]) B.box(x0, x1, y, y + 0.1, zT - 0.16, zT, mt);
    for (const x of [x0, -2.45, x1 - 0.1]) B.box(x, x + 0.1, y0 + 0.1, y1 - 0.1, zT - 0.16, zT, mt);
    for (let x = x0 + 0.14; x < x1 - 0.2; x += 0.2) if (Math.abs(x + 2.4) > 0.12) B.box(x, x + 0.15, y0 + 0.1, y1 - 0.1, zT - 0.07, zT - 0.03, mt);
  }
  // the two gas cylinders stand behind the car port's parking bay, at its south end
  for (const x of [-0.21, -0.58]) { B.cyl(M.steel, x, 9.42, ZB, 0.25, 0.16, 16); B.cyl(M.steel, x, 9.42, 0.25, 0.33, 0.09, 12, 0.05); B.cyl(M.brass, x, 9.42, 0.33, 0.4, 0.03, 8); }
  B.collide(-0.76, -0.03, 9.24, 9.6, -1, 0.4);

  // ------------------------------------------------------------ boundary walls + fence
  const fence = (a, b, zBase, zTop, opt) => fenceRun(B, M, a, b, zBase, zTop, opt);
  // the fence on top of the walls is dark grey iron all round
  const IR = { slat: M.ironGrey, post: M.ironGrey };
  fence(NW, NE, 1.4, 1.95, IR);                // north  [46.60]
  fence(NE, SE, 1.4, 1.95, IR);                // east   [46.60]
  fence(SE, [6.0, 9.7], 0.8, 1.75, IR);        // south, garden side [46.00]
  fence([0, 9.7], SW, 0.25, 1.35, { mat: M.plaster, ...IR });   // south, parking side
  // street side: a wall 2 m high above the pavement, the iron fence above it
  const SW0 = ZB + 2.0, SW1 = SW0 + 0.6;
  fence(NW, ARC[7], SW0, SW1, IR);
  fence(ARC[7], ARC[6], SW0, SW1, IR);
  // between the pedestrian gate and the driveway gate: a block wall about 1.05 m high, and on it a fence of wide
  // dark grey boards up to 2 m; the wall is interrupted by the gate of the bin enclosure (below)
  const GN = [-5.09, 6.72];   // north end of the driveway gate, in line with the car port
  const W0 = ZB + 1.05, W1 = ZB + 2.0, PF = { ...IR, panel: 0.42, fenceOnly: true };
  const BP1 = [-4.093, 1.64], BP2 = [-4.413, 2.76];
  fence(ARC[5], BP1, W0, W0);
  fence(BP2, ARC[3], W0, W0);
  fence(ARC[3], ARC[2], W0, W0);
  fence(ARC[2], GN, W0, W0);
  fence(ARC[5], ARC[4], W0, W1, PF); fence(ARC[4], ARC[3], W0, W1, PF); fence(ARC[3], ARC[2], W0, W1, PF); fence(ARC[2], GN, W0, W1, PF);
  B.collideO((ARC[5][0] + ARC[3][0]) / 2, (ARC[5][1] + ARC[3][1]) / 2, 2.0, 0.3, W0, W1 + 0.3, Math.atan2(ARC[3][1] - ARC[5][1], ARC[3][0] - ARC[5][0]), true);
  B.collideO((GN[0] + ARC[3][0]) / 2, (GN[1] + ARC[3][1]) / 2, 3.6, 0.3, W0, W1 + 0.3, Math.atan2(GN[1] - ARC[3][1], GN[0] - ARC[3][0]), true);
  { // ---- bin enclosure ("mistor ashpa"): three sides of the same blockwork and height as the wall, an iron gate to the street
    const zT = W0, xe = -2.85, yn = 1.52, ys = 2.88, t = 0.2;
    const U = (g, z0, z1, mat) => B.prism([[-4.15 , yn - g], [xe + g, yn - g], [xe + g, ys + g], [-4.47, ys + g], [-4.47, ys - t - g], [xe - t - g, ys - t - g], [xe - t - g, yn + t + g], [-4.15, yn + t + g]],
      z0, z1, { top: mat, side: mat, bottom: null });
    U(0, -1.0, zT, M.stone); U(0.035, zT, zT + 0.05, M.coping);
    B.collide(-4.2, xe, yn, yn + t, -1.5, zT + 0.3, true); B.collide(-4.5, xe, ys - t, ys, -1.5, zT + 0.3, true); B.collide(xe - t, xe, yn, ys, -1.5, zT + 0.3, true);
    // gate in the street wall
    const dx = BP2[0] - BP1[0], dy = BP2[1] - BP1[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, rot = Math.atan2(dy, dx);
    const a = [BP1[0] + ux * 0.1, BP1[1] + uy * 0.1], len = L - 0.2, cx = a[0] + ux * len / 2, cy = a[1] + uy * len / 2, gT = W0 - 0.02;
    B.obox(cx, cy, len + 0.02, 0.28, W0, W0 + 0.05, rot, M.coping);   // the coping runs on over the gate
    B.obox(cx, cy, len - 0.03, 0.03, ZB + 0.05, gT, rot, M.ironGrey);
    for (const z of [ZB + 0.05, ZB + 0.52, gT - 0.06]) B.obox(cx, cy, len - 0.03, 0.055, z, z + 0.06, rot, M.ironGrey);
    for (const sd of [0.045, len - 0.045]) B.obox(a[0] + ux * sd, a[1] + uy * sd, 0.06, 0.055, ZB + 0.05, gT, rot, M.ironGrey);
    for (const sg of [-1, 1]) B.obox(cx + ux * (len / 2 - 0.14) + uy * 0.04 * sg, cy + uy * (len / 2 - 0.14) - ux * 0.04 * sg, 0.03, 0.04, ZB + 0.62, ZB + 0.76, rot, M.steel); // handle
    for (const z of [ZB + 0.3, gT - 0.3]) B.obox(a[0] + ux * 0.02 + uy * 0.03, a[1] + uy * 0.02 - ux * 0.03, 0.05, 0.04, z, z + 0.09, rot, M.iron); // hinges, street side
    B.collideO(cx, cy, len + 0.2, 0.24, -1.5, W1 + 0.3, rot, true);
    // the green wheelie bin inside, as tall as the enclosure, its front to the gate
    const F = frame(B, -3.6, 2.2, ZB, -Math.PI / 2), G = M.plasticGreen;
    const body = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2 * 0.8, 1, 4, 1); body.rotateY(Math.PI / 4);
    F.geo(G, body, 0, 0, 0.52, 0, 0.58, 0.92, 0.7, false); body.dispose();
    F.box(G, -0.3, 0.3, -0.37, 0.37, 0.97, 1.0);                          // rim
    F.rbox(G, -0.31, 0.31, -0.39, 0.37, 1.0, 1.06, 0.02);                 // lid
    F.box(G, -0.26, 0.26, 0.37, 0.43, 0.93, 0.97); F.box(M.black, -0.24, 0.24, 0.42, 0.45, 0.93, 0.96); // grab bar at the back
    F.box(G, -0.2, 0.2, -0.41, -0.39, 1.005, 1.035);                      // lid grip
    // planter boxes with trailing greenery on top of the enclosure wall, as on site
    for (const [px, py, yw] of [[-2.95, 2.0, Math.PI / 2], [-3.45, 2.78, Math.PI]]) {
      const Q = frame(B, px, py, zT + 0.05, yw);
      Q.rbox(M.whiteGloss, -0.3, 0.3, -0.08, 0.08, 0, 0.13, 0.015); Q.box(M.soil, -0.28, 0.28, -0.065, 0.065, 0.12, 0.134);
      for (let i = 0; i < 7; i++) { const x = -0.26 + i * 0.087; Q.blob(i % 2 ? M.leaf : M.leafLight, x, -0.02, 0.2, 0.085); Q.blob(i % 3 ? M.leafDark : M.leaf, x + 0.03, -0.13, 0.06 - (i % 3) * 0.07, 0.075); }
    }
    const wh = new THREE.CylinderGeometry(0.1, 0.1, 0.05, 14); wh.rotateZ(Math.PI / 2);
    for (const x of [-0.27, 0.27]) F.geo(M.black, wh, x, 0.3, 0.1, 0, 1, 1, 1, false); wh.dispose();
    F.box(M.black, -0.27, 0.27, 0.29, 0.31, 0.09, 0.11);                  // axle
  }
  // pedestrian gate ("sha'ar") between ARC[6] and ARC[5]
  { const a = ARC[6], b = ARC[5];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), rot = Math.atan2(dy, dx), ux = dx / len, uy = dy / len;
    const gT = ZB + 2.0; // the gate is as high as the wall: a closed, dark grey iron leaf
    for (const s of [0.0, len]) { const x = a[0] + ux * s, y = a[1] + uy * s; B.obox(x, y, 0.3, 0.3, -1, gT + 0.1, rot, M.stone); B.obox(x, y, 0.36, 0.36, gT + 0.1, gT + 0.16, rot, M.coping); }
    const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    B.obox(cx, cy, len - 0.3, 0.035, ZB + 0.04, gT, rot, M.ironGrey);
    for (const z of [ZB + 0.04, gT - 0.07]) B.obox(cx, cy, len - 0.3, 0.06, z, z + 0.07, rot, M.ironGrey);
    for (const s of [0.17, len / 2, len - 0.17]) B.obox(a[0] + ux * s, a[1] + uy * s, 0.05, 0.06, ZB + 0.04, gT, rot, M.ironGrey);
    for (const sg of [-1, 1]) B.obox(cx + ux * 0.12 + uy * 0.05 * sg, cy + uy * 0.12 - ux * 0.05 * sg, 0.03, 0.05, ZB + 1.0, ZB + 1.16, rot, M.steel); // handle
    B.collideO(cx, cy, len + 0.3, 0.3, -1.5, gT + 0.3, rot, true);
    // letter box + intercom on the post
    B.obox(a[0] + ux * 0.02 + uy * 0.2, a[1] + uy * 0.02 - ux * 0.2, 0.26, 0.1, 0.55, 0.9, rot, M.iron); }
  // sliding driveway gate, only in front of the car port (two leaves)
  { const pts = [GN, [(GN[0] + ARC[0][0]) / 2, (GN[1] + ARC[0][1]) / 2], ARC[0]];
    for (let i = 0; i < 2; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), rot = Math.atan2(dy, dx);
      const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
      // closed dark grey panels, like the pedestrian gate
      B.obox(a[0], a[1], 0.12, 0.12, -1, 1.0, rot, M.ironGrey);
      B.obox(cx, cy, len, 0.05, ZB + 0.05, ZB + 0.13, rot, M.ironGrey);
      B.obox(cx, cy, len, 0.05, 0.86, 0.94, rot, M.ironGrey);
      B.obox(cx, cy, len - 0.04, 0.025, ZB + 0.13, 0.86, rot, M.ironGrey);
      B.collideO(cx, cy, len + 0.1, 0.2, -1.5, 1.3, rot, true);
    }
    B.obox(SW[0], SW[1], 0.3, 0.3, -1, 1.1, 0, M.stone); }

  // ------------------------------------------------------------ neighbours and context (plain, uncoloured)
  const house = (x0, x1, y0, y1, h, ridgeAlongX = true, mat = M.neighbor, z0 = -1) => {
    B.box(x0, x1, y0, y1, z0, h, mat, { bottom: false, top: false });
    B.collide(x0, x1, y0, y1, -2, h + 4, true);
    const ov = 0.5;
    if (ridgeAlongX) {
      const yc = (y0 + y1) / 2, rise = 0.52 * (yc - y0 + ov);
      const zE = h - 0.1, zR = zE + rise;
      B.polyAuto(M.roof, [P(x0 - ov, y0 - ov, zE), P(x1 + ov, y0 - ov, zE), P(x1 + ov, yc, zR), P(x0 - ov, yc, zR)], new THREE.Vector3(0, 1, -0.52).normalize());
      B.polyAuto(M.roof, [P(x0 - ov, yc, zR), P(x1 + ov, yc, zR), P(x1 + ov, y1 + ov, zE), P(x0 - ov, y1 + ov, zE)], new THREE.Vector3(0, 1, 0.52).normalize());
      for (const x of [x0, x1]) B.polyAuto(mat, [P(x, y0, h - 0.2), P(x, y1, h - 0.2), P(x, yc, zR - 0.52 * ov - 0.02)], new THREE.Vector3(x === x0 ? -1 : 1, 0, 0));
    } else {
      const xc = (x0 + x1) / 2, rise = 0.52 * (xc - x0 + ov);
      const zE = h - 0.1, zR = zE + rise;
      B.polyAuto(M.roof, [P(x0 - ov, y0 - ov, zE), P(x0 - ov, y1 + ov, zE), P(xc, y1 + ov, zR), P(xc, y0 - ov, zR)], new THREE.Vector3(-0.52, 1, 0).normalize());
      B.polyAuto(M.roof, [P(xc, y0 - ov, zR), P(xc, y1 + ov, zR), P(x1 + ov, y1 + ov, zE), P(x1 + ov, y0 - ov, zE)], new THREE.Vector3(0.52, 1, 0).normalize());
      for (const y of [y0, y1]) B.polyAuto(mat, [P(x0, y, h - 0.2), P(x1, y, h - 0.2), P(xc, y, zR - 0.52 * ov - 0.02)], new THREE.Vector3(0, 0, y === y0 ? -1 : 1));
    }
  };
  const win = (x, y, z, w, h, nx, ny) => B.picture(M.carGlass, x + nx * 0.01, y + ny * 0.01, z, w, h, nx, ny);
  // the attached southern twin
  // (built in neighbor.js from its own plans)
  // east neighbour (lot 84), houses across the street and beyond
  house(15.5, 24.5, -0.5, 9.5, 6.0, false);
  for (const y of [1.5, 4.5, 7.5]) { win(15.5, y, 1.5, 1.2, 1.3, -1, 0); win(15.5, y, 4.5, 1.0, 1.2, -1, 0); }
  house(14, 23, 14, 24, 6.0, true); house(3, 11, 25, 34, 6.0, false);
  house(8, 18, -46, -37, 6.0, true); house(26, 36, -46, -37, 6.0, true); house(30, 39, 2, 12, 6, false);
  for (const x of [11, 15, 29, 33]) { win(x, -37, 1.5, 1.2, 1.3, 0, 1); win(x, -37, 4.4, 1.0, 1.2, 0, 1); }

  // public green: trees, path, bench
  B.box(-10, 80, -21.2, -19.8, -0.7, -0.58, M.gravel, { bottom: false });
  const T = (x, y, h, r, a = M.leaf, b = M.leafDark, z = -0.6) => tree(frame(B, x, y, z), M, h, r, a, b, 0.14, false);
  T(1.5, -17.5, 5.5, 2.0); T(7.5, -25.5, 6.5, 2.4, M.leafDark, M.leaf); T(13.5, -18.0, 5.0, 1.9, M.leafOlive, M.leaf); T(20, -24.5, 7, 2.6); T(27, -17.5, 5.5, 2.0, M.leafLight, M.leaf);
  T(-9.5, -24, 6, 2.2, M.leaf, M.leafLight); T(34, -25, 6.5, 2.3); T(-14, -17.6, 5.2, 1.9, M.leafDark, M.leaf); T(44, -18.5, 6, 2.2);
  { const F = frame(B, 6.0, -19.3, -0.6, 0);
    F.box(M.deck, -0.8, 0.8, -0.2, 0.2, 0.4, 0.45); F.box(M.deck, -0.8, 0.8, 0.16, 0.2, 0.45, 0.85);
    F.box(M.iron, -0.7, -0.65, -0.2, 0.2, 0, 0.4); F.box(M.iron, 0.65, 0.7, -0.2, 0.2, 0, 0.4); }
  // street trees, lamps, a parked car, neighbours' gardens
  for (const y of [25.5, 37, 49]) T(-5.6, y, 5.2, 1.7, M.leaf, M.leafDark, -0.68);
  for (const [x, y] of [[13.5, 2], [13.2, 8], [18, 12], [12.5, 13.5], [8, 20.5], [2, 25.5], [30, 1]]) T(x, y, 4.5 + ((x * 7) % 3), 1.6 + ((y * 3) % 2) * 0.4, M.leaf, M.leafOlive, -0.14);
  const streetLamp = (x, y, ax, ay) => {
    B.cyl(M.iron, x, y, -0.7, 5.2, 0.06, 8, 0.045);
    B.beam(M.iron, [x, y, 5.15], [x + ax * 1.3, y + ay * 1.3, 5.3], 0.07, 0.07);
    B.obox(x + ax * 1.3, y + ay * 1.3, 0.6, 0.24, 5.2, 5.3, Math.atan2(ay, ax), M.aluWhite);
  };
  streetLamp(-6.3, 26, -1, 0); streetLamp(-6.3, 52, -1, 0);
  for (const x of [-4.5, 22, 48]) streetLamp(x, RN1 + 0.5, 0, -1);
  for (const x of [9, 35]) streetLamp(x, RN0 - 0.5, 0, 1);
  // the family's grey Hyundai, parked at the kerb in front of the house
  { const F = frame(B, -7.78, 0.4, -0.76, Math.PI / 2), len = 4.4;
    car(F, M, M.carPaint2, len);
    F.sphere(M.chrome, len / 2 - 0.03, 0, 0.6, 0.05, 0.25, 1.5, 0.85); F.sphere(M.chrome, -len / 2 + 0.03, 0, 0.84, 0.045, 0.25, 1.5, 0.85); }
  car(frame(B, -8.0, 21.5, -0.76, Math.PI / 2), M, M.carPaint3, 4.4);
  car(frame(B, 21.0, RN1 - 1.25, -0.76, Math.PI), M, M.carPaint3, 4.25);
  // west of the street: nothing but a strawberry field, long low green rows running away from the road
  for (let x = -20.2; x > -110; x -= 1.5) B.box(x - 0.42, x + 0.42, -70, 120, -0.76, -0.56, M.leafSolid, { bottom: false });
  // far trees for the horizon
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2, r = 85 + (i % 5) * 9;
    if (Math.cos(a) * r < -18) continue; // no trees over the field in the west
    tree(frame(B, Math.cos(a) * r, Math.sin(a) * r, -0.8), M, 9 + (i % 4) * 2, 4.5 + (i % 3), i % 2 ? M.leafDark : M.leaf, M.leafOlive, 0.3, false);
  }
}
