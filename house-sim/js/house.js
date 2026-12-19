// The house, built from the permit drawings (ground floor, first floor, attic, roof).
// All numbers are metres taken from the plan dimensions. Origin = NW corner of the
// 6.40 x 9.70 bounding box, x = east, y = south, z = height above +-0.00 (=45.20).
import * as THREE from 'three';
import { P } from './geo.js';

export const L1 = 3.10; // first floor level
export const L2 = 6.05; // attic level
export const SLAB = 0.25;
export const RIDGE_Y = 4.0;
export const roofTop = (y) => 9.2 - 0.52 * Math.abs(y - RIDGE_Y);
export const roofUnder = (y) => roofTop(y) - 0.2;

// ---------------------------------------------------------------- walls
// Wall along centreline a->b. "plus" side is (-dy,dx): for the clockwise perimeter that is the interior.
// openings: [{s0,s1,z0,z1,kind}] kind: window | frost | door | open | slider | entrance | glassblock
export function wall(B, M, a, b, t, z0, z1, mats, openings = []) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len = Math.hypot(dx, dy), rot = Math.atan2(dy, dx);
  const ux = dx / len, uy = dy / len;
  const m = Object.assign({ cap: mats.minus, jamb: mats.plus }, mats);
  const piece = (s0, s1, zz0, zz1, capA, capB, top, bottom) => {
    if (s1 - s0 < 1e-4 || zz1 - zz0 < 1e-4) return;
    const sc = (s0 + s1) / 2;
    const cx = a[0] + ux * sc, cy = a[1] + uy * sc;
    B.obox(cx, cy, s1 - s0, t, zz0, zz1, rot, { plus: m.plus, minus: m.minus, px: capB, nx: capA, top: top, bottom: bottom });
    B.collideO(cx, cy, s1 - s0, t, zz0, zz1, rot, true);
  };
  const ops = openings.slice().sort((p, q) => p.s0 - q.s0 || p.z0 - q.z0);
  let s = 0;
  for (let i = 0; i < ops.length;) {
    // openings that share the same span are stacked one above the other
    let j = i;
    while (j + 1 < ops.length && Math.abs(ops[j + 1].s0 - ops[i].s0) < 1e-6 && Math.abs(ops[j + 1].s1 - ops[i].s1) < 1e-6) j++;
    const o = ops[i];
    piece(s, o.s0, z0, z1, i === 0 ? (m.capA || m.cap) : m.jamb, m.jamb, m.top || null, null);
    let zz = z0;
    for (let k = i; k <= j; k++) {
      const q = ops[k];
      if (q.z0 > zz) piece(q.s0, q.s1, zz, q.z0, null, null, m.jamb, k > i ? m.jamb : null);
      zz = q.z1;
      fit(B, M, a, [ux, uy], rot, t, q);
    }
    if (zz < z1) piece(o.s0, o.s1, zz, z1, null, null, null, m.jamb);
    s = o.s1;
    i = j + 1;
  }
  piece(s, len, z0, z1, ops.length ? m.jamb : (m.capA || m.cap), m.capB || m.cap, m.top || null, null);
}

// frames, glass, sills, dynamic doors for an opening
function fit(B, M, a, u, rot, t, o) {
  const [ux, uy] = u;
  const nx = -uy, ny = ux;
  const w = o.s1 - o.s0, h = o.z1 - o.z0, sc = (o.s0 + o.s1) / 2;
  const at = (s, off = 0) => [a[0] + ux * s + nx * off, a[1] + uy * s + ny * off];
  const bar = (s0, s1, zz0, zz1, th, mat, off = 0) => {
    const c = at((s0 + s1) / 2, off);
    B.obox(c[0], c[1], s1 - s0, th, zz0, zz1, rot, mat);
  };
  const F = o.frame || M.alu;
  const fw = 0.05, fd = 0.07;
  const frame = () => {
    bar(o.s0, o.s1, o.z0, o.z0 + fw, fd, F);
    bar(o.s0, o.s1, o.z1 - fw, o.z1, fd, F);
    bar(o.s0, o.s0 + fw, o.z0 + fw, o.z1 - fw, fd, F);
    bar(o.s1 - fw, o.s1, o.z0 + fw, o.z1 - fw, fd, F);
  };
  const sill = () => {
    const c = at(sc, -0.06);
    B.obox(c[0], c[1], w + 0.12, t + 0.08, o.z0 - 0.045, o.z0, rot, M.coping);
  };
  if (o.kind === 'window' || o.kind === 'frost') {
    frame();
    const panes = o.panes || (w > 0.9 ? 2 : 1);
    for (let i = 1; i < panes; i++) {
      const sm = o.s0 + (w * i) / panes;
      bar(sm - 0.025, sm + 0.025, o.z0 + fw, o.z1 - fw, fd, F);
    }
    if (o.transom) bar(o.s0 + fw, o.s1 - fw, o.z0 + h * o.transom - 0.02, o.z0 + h * o.transom + 0.02, fd, F);
    for (let i = 1; i < (o.bars || 0); i++) bar(o.s0 + fw, o.s1 - fw, o.z0 + (h * i) / o.bars - 0.015, o.z0 + (h * i) / o.bars + 0.015, fd, F);
    bar(o.s0 + fw, o.s1 - fw, o.z0 + fw, o.z1 - fw, 0.012, o.kind === 'frost' ? M.glassFrost : M.glass);
    sill();
    const c = at(sc);
    B.collideO(c[0], c[1], w, 0.06, o.z0, o.z1, rot, true);
  } else if (o.kind === 'glassblock') {
    bar(o.s0, o.s1, o.z0, o.z1, 0.1, M.glassBlock);
    const c = at(sc);
    B.collideO(c[0], c[1], w, 0.1, o.z0, o.z1, rot, true);
  } else if (o.kind === 'slider') {
    frame();
    // fixed leaf on the first half, sliding leaf parked behind it -> the second half is open
    const half = w / 2;
    const s0 = o.openFirst ? o.s0 + half : o.s0, s1 = s0 + half;
    for (const off of [-0.02, 0.025]) {
      bar(s0, s1, o.z0 + fw, o.z0 + fw + 0.06, 0.03, F, off);
      bar(s0, s1, o.z1 - fw - 0.06, o.z1 - fw, 0.03, F, off);
      bar(s0, s0 + 0.05, o.z0 + fw, o.z1 - fw, 0.03, F, off);
      bar(s1 - 0.05, s1, o.z0 + fw, o.z1 - fw, 0.03, F, off);
      bar(s0 + 0.05, s1 - 0.05, o.z0 + fw + 0.06, o.z1 - fw - 0.06, 0.01, M.glass, off);
    }
    const c = at((s0 + s1) / 2);
    B.collideO(c[0], c[1], half, 0.08, o.z0, o.z1, rot, true);
    // threshold track
    bar(o.s0, o.s1, o.z0 - 0.01, o.z0 + 0.015, t, M.aluWhite);
  } else if (o.kind === 'door' || o.kind === 'entrance') {
    const lw = o.leaf || w; // leaf width
    const ls0 = sc - lw / 2, ls1 = sc + lw / 2;
    const fr = o.frame || (o.kind === 'entrance' ? M.alu : M.white);
    const dz = o.kind === 'entrance' ? 0.09 : t + 0.02;
    bar(ls0 - 0.04, ls0, o.z0, o.z1, dz, fr);
    bar(ls1, ls1 + 0.04, o.z0, o.z1, dz, fr);
    bar(ls0, ls1, o.z1 - 0.05, o.z1, dz, fr);
    if (o.kind === 'entrance') {
      // side lights
      for (const [p0, p1] of [[o.s0, ls0 - 0.04], [ls1 + 0.04, o.s1]]) {
        if (p1 - p0 < 0.08) continue;
        bar(p0, p1, o.z0, o.z0 + 0.06, dz, fr);
        bar(p0, p1, o.z1 - 0.05, o.z1, dz, fr);
        bar(p0, p0 + 0.04, o.z0, o.z1, dz, fr);
        bar(p0 + 0.04, p1, o.z0 + 0.06, o.z1 - 0.05, 0.012, M.glassFrost);
        const c = at((p0 + p1) / 2);
        B.collideO(c[0], c[1], p1 - p0, 0.08, o.z0, o.z1, rot, true);
      }
    }
    if (o.noLeaf) return;   // a cased opening: frame only
    // dynamic leaf
    const hingeAtEnd = !!o.hingeEnd;
    const hs = hingeAtEnd ? ls1 : ls0;
    const hp = at(hs);
    B.doors.push({
      x: hp[0], y: hp[1], z: o.z0 + 0.005, w: lw - 0.01, h: o.z1 - o.z0 - 0.06,
      a0: hingeAtEnd ? rot + Math.PI : rot, swing: (o.swing || 1) * (hingeAtEnd ? -1 : 1),
      style: o.style || (o.kind === 'entrance' ? 'entrance' : 'interior'),
      cx: at(sc)[0], cy: at(sc)[1], max: o.max,
    });
  }
}

// ---------------------------------------------------------------- stairs
// A straight flight. x0 = x of the first riser, dir = +1 (east) / -1 (west), rows y0..y1,
// zStart = level of the floor it starts from, n risers of height r; the n-th riser lands on the
// landing/floor. solid = fill to zFloor instead of a sloped soffit.
function flight(B, M, x0, dir, y0, y1, zStart, n, r, tread, solid) {
  const prof = [];
  const run = (n - 1) * tread;
  // profile in (s, z): s from 0 at first riser
  prof.push([0, zStart]);
  for (let i = 1; i < n; i++) {
    prof.push([(i - 1) * tread, zStart + i * r]);
    prof.push([i * tread, zStart + i * r]);
  }
  if (solid !== undefined) {
    prof.push([run, solid]);
    prof.push([0, solid]);
  } else {
    prof.push([run, zStart + (n - 1) * r - 0.2]);
    prof.push([0, zStart - 0.2]);
  }
  const yc = (y0 + y1) / 2;
  const a = [x0, yc], b = [x0 + dir * run, yc];
  B.panel(a, b, y1 - y0, prof, M.paint);
  for (let i = 1; i < n; i++) {
    const xa = x0 + dir * (i - 1) * tread, xb = x0 + dir * i * tread;
    const h = zStart + i * r;
    const xn = xa - dir * 0.025; // nosing
    B.box(Math.min(xn, xb), Math.max(xn, xb), y0, y1, h, h + 0.035, M.stairStone);   // polished stone tread on a white riser
    B.floor(Math.min(xa, xb), Math.max(xa, xb), y0 - 0.05, y1 + 0.05, h + 0.035);
  }
}

export function buildHouse(B, M) {
  B.doors = [];
  B.rooms = [];
  B.lamps = [];
  const ext = M.plaster, int = M.paint;
  const E = { plus: int, minus: ext, cap: ext, jamb: int }; // exterior wall, interior on the plus side
  const I = { plus: int, minus: int, cap: int, jamb: int };
  const W = (a, b, t, z0, z1, mats, ops) => wall(B, M, a, b, t, z0, z1, mats, ops);

  // diagonal (chamfer) wall geometry: outer line (0,2.7) -> (1.7,0)
  const DL = Math.hypot(1.7, 2.7);
  const dn = [2.7 / DL, 1.7 / DL]; // inward normal
  const dA = [0 + dn[0] * 0.1, 2.7 + dn[1] * 0.1], dB = [1.7 + dn[0] * 0.1, 0 + dn[1] * 0.1];

  // =========================================================== GROUND FLOOR
  const g0 = -0.8, g1 = L1 - SLAB; // 2.85
  // floor slab + finish
  B.prism([[1.7, 0], [6.4, 0], [6.4, 4.4], [6.2, 4.4], [6.2, 6.3], [6.0, 6.3], [6.0, 9.7], [0, 9.7], [0, 2.7]], -0.3, 0, { top: M.floorTile, bottom: null, side: null });
  B.floor(0, 6.4, 0, 9.7, 0);

  W([1.7, 0.1], [6.4, 0.1], 0.2, g0, g1, E, [
    { s0: 1.39, s1: 1.91, z0: 0.95, z1: 2.25, kind: 'window' },
    { s0: 2.44, s1: 2.96, z0: 0.95, z1: 2.25, kind: 'window' },
    { s0: 3.49, s1: 4.01, z0: 0.95, z1: 2.25, kind: 'window' },
  ]);
  W([6.3, 0.2], [6.3, 4.4], 0.2, g0, g1, E, [{ s0: 1.8, s1: 3.6, z0: 0, z1: 2.3, kind: 'slider' }]);
  // stair wall: one piece for all floors, with the tall narrow window of the flight to the attic
  W([6.1, 4.4], [6.1, 6.3], 0.2, g0, 7.0, { ...E, capA: int }, [
    { s0: 1.0, s1: 1.5, z0: 5.05, z1: 6.9, kind: 'window', panes: 1, bars: 6 },
  ]);
  W([5.9, 6.3], [5.9, 9.7], 0.2, g0, g1, { ...E, capA: int }, [{ s0: 1.45, s1: 2.45, z0: 1.05, z1: 2.35, kind: 'window' }]);
  W([5.8, 9.6], [0.2, 9.6], 0.2, g0, g1, E);
  W([0.1, 9.7], [0.1, 2.7], 0.2, g0, g1, E, [
    { s0: 0.3, s1: 1.0, z0: 0.95, z1: 2.25, kind: 'frost' },
    { s0: 3.3, s1: 5.2, z0: 0, z1: 2.3, kind: 'entrance', leaf: 1.0, swing: 1 },
  ]);
  W(dA, dB, 0.2, g0, g1, E, [{ s0: (DL - 2.3) / 2, s1: (DL + 2.3) / 2, z0: 0.95, z1: 2.25, kind: 'window', panes: 2 }]);

  // interior: kitchen / WC partition, WC door wall
  W([1.2, 6.95], [1.2, 9.5], 0.2, 0, g1, I);
  // service-closet room off the entrance hall: a cased opening (white frame, no leaf) right at the corner of the kitchen partition
  W([0.2, 6.95], [1.1, 6.95], 0.1, 0, g1, I, [{ s0: 0.14, s1: 0.88, z0: 0, z1: 2.1, kind: 'door', noLeaf: true }]);
  // the WC door is inside, at its far end: opens into the WC, hinged on the right (west)
  W([0.2, 7.85], [1.1, 7.85], 0.1, 0, g1, I, [{ s0: 0.27, s1: 0.87, z0: 0, z1: 2.1, kind: 'door', swing: 1, max: 1.57 }]);
  // WC wall tiles (wainscot) + floor
  B.box(0.2, 1.1, 7.9, 9.5, 0, 0.006, M.bathTile, { bottom: false });

  // ---- stairs ground -> first
  // Dog-leg stair: every storey starts in the north half (rising east) and returns in the south half
  // (rising west), so on a floor the flight up is on the left and the flight down on the right.
  const TR = 0.27;
  const r1 = L1 / 17, r2 = (L2 - L1) / 17;
  const XL = 5.2; // landing edge
  const xStartL = XL - 8 * TR; // 3.04, first riser of the north flights
  const xTopU = XL - 7 * TR; // 3.31, top riser of the south flights
  const hLand1 = 9 * r1, hLand2 = L1 + 9 * r2;
  const SP = 5.45; // spine wall between the two halves
  // first flight (north half, rising east) and landing 1: hollow below, that is the pantry
  flight(B, M, xStartL, 1, 4.5, 5.4, 0, 9, r1, TR);
  B.box(XL, 6.0, 4.5, 6.3, hLand1 - 0.2, hLand1, M.paint, { top: false });
  B.box(XL - 0.025, 6.0, 4.5, 6.3, hLand1, hLand1 + 0.035, M.stairStone);
  B.floor(XL, 6.05, 4.45, 6.35, hLand1 + 0.035);
  // return flight (south half, rising west)
  flight(B, M, XL, -1, 5.5, 6.3, hLand1, 8, r1, TR);
  // kitchen side: the space under the return flight is open to the kitchen; the wall only closes
  // the flight above its soffit line and the solid landing
  {
    const PI = { plus: int, minus: int, edge: int };
    const sX = XL - xTopU; // 1.89
    const soff = (x) => hLand1 - 0.2 + ((XL - x) / TR) * r1;
    B.panel([xTopU, 6.35], [5.8, 6.35], 0.1, [[0, soff(xTopU)], [sX, soff(XL)], [sX, 0], [5.8 - xTopU, 0], [5.8 - xTopU, g1], [0, g1]], PI);
    B.collide(XL, 5.8, 6.3, 6.4, 0, g1, true);
    for (let i = 0; i < 7; i++) {
      const xb = XL - i * TR;
      B.collide(xb - TR, xb, 6.3, 6.4, Math.max(soff(xb), 1.6), g1, true);
    }
    // ---- pantry under the stairs. A low door in the kitchen's under-stair space (facing west) leads
    // under the low end of the return flight; turn left under the landing, and left again to the
    // storage under the first flight.
    const PX = 4.5, dH = 1.38, zs = soff(PX), y0 = SP + 0.05, y1 = 6.3;
    const j0 = 0.08, j1 = 0.72; // door jambs along the wall, measured from y0
    B.panel([PX, y0], [PX, y1], 0.08, [[0, 0], [j0, 0], [j0, dH], [j1, dH], [j1, 0], [y1 - y0, 0], [y1 - y0, zs], [0, zs]], PI);
    B.collide(PX - 0.04, PX + 0.04, y0, y0 + j0, 0, zs, true);
    B.collide(PX - 0.04, PX + 0.04, y0 + j1, y1, 0, zs, true);
    B.collide(PX - 0.04, PX + 0.04, y0 + j0, y0 + j1, dH, zs, true);
    B.box(PX - 0.06, PX + 0.06, y0 + j0 - 0.04, y0 + j0, 0, dH + 0.04, M.white);
    B.box(PX - 0.06, PX + 0.06, y0 + j1, y0 + j1 + 0.04, 0, dH + 0.04, M.white);
    B.box(PX - 0.06, PX + 0.06, y0 + j0, y0 + j1, dH, dH + 0.04, M.white);
    // the leaf hangs on the south jamb and opens out, towards the kitchen
    B.doors.push({ x: PX, y: y0 + j1 - 0.005, z: 0.005, w: j1 - j0 - 0.01, h: dH - 0.01, a0: -Math.PI / 2, swing: -1, style: 'interior', cx: PX, cy: y0 + (j0 + j1) / 2 });
    // kitchen side of the pantry, below the soffit
    B.panel([PX, 6.35], [XL, 6.35], 0.1, [[0, 0], [XL - PX, 0], [XL - PX, soff(XL)], [0, zs]], PI);
    B.collide(PX, XL, 6.3, 6.4, 0, zs, true);
    B.box(5.8, 6.0, 6.3, 6.31, 0, hLand1 - 0.2, int);
    B.collide(XL, 6.05, 6.3, 6.4, 0, hLand1, true);
    // only a crawl space under the first flight west of here
    B.collide(4.86, 4.9, 4.5, SP - 0.05, 0, 1.0, true); // thin and low, so it never meets a walker on the treads above
  }
  // living-room side: a solid full-height wall, so the living room cannot be seen from the flight
  // (it starts two treads in: the first two steps stand open to the living room)
  const xLW = xStartL + 2 * TR;
  B.panel([xLW, 4.45], [6.0, 4.45], 0.1, [[0, 0], [6.0 - xLW, 0], [6.0 - xLW, g1], [0, g1]], { plus: int, minus: int, edge: int });
  B.collide(xLW, 6.0, 4.4, 4.5, 0, g1, true);
  // spine between the flights: a solid wall up to the string of the flight that climbs from the
  // first-floor lobby; that flight and the return flight above it only have a railing, so the
  // stair well is open on the first floor. At the attic the landing keeps a solid guard.
  const xG = 3.9; // the attic landing covers the north flight up to here
  const PS = { plus: int, minus: int, edge: int };
  // The flight from the lobby to the attic starts three treads further east than the flight below it, so the
  // door of the north-east bedroom stays clear; the three risers are made up by a stepped turn (four platforms).
  const xStartU = xStartL + 3 * TR, hU = (k) => L1 + k * r2;
  const sL1 = XL - xStartL, sU = xStartU - xStartL;
  B.panel([xStartL, SP], [XL, SP], 0.1, [[0, 0], [sL1, 0], [sL1, hU(6) + 0.03], [sU, hU(1) + 0.03], [sU, L1 + 0.03], [0, L1 + 0.03]], PS);
  B.panel([xTopU, SP], [xG, SP], 0.1, [[0, L2 - SLAB], [xG - xTopU, L2 - SLAB], [xG - xTopU, L2 + 0.95], [0, L2 + 0.95]], PS);
  // railing: timber handrail on slim iron balusters; zb / zh = foot and handrail height at x
  const railing = (xa, xb, y, zb, zh) => {
    const n = Math.max(1, Math.round(Math.abs(xb - xa) / 0.12));
    for (let i = 1; i < n; i++) {
      const x = xa + ((xb - xa) * i) / n;
      B.box(x - 0.007, x + 0.007, y - 0.007, y + 0.007, zb(x), zh(x) - 0.02, M.iron);
    }
    B.beam(M.woodDark, [xa, y, zh(xa)], [xb, y, zh(xb)], 0.055, 0.05);
  };
  const post = (x, y, z0, z1) => { B.box(x - 0.035, x + 0.035, y - 0.035, y + 0.035, z0, z1, M.woodDark); };
  const nose1 = (x) => L1 + r2 + ((x - xStartU) / TR) * r2; // nosing line of the flight from the lobby
  const nose2 = (x) => hLand2 + r2 + ((XL - x) / TR) * r2; // nosing line of the return flight to the attic
  railing(xStartU + 0.035, XL - 0.035, SP, (x) => nose1(x) + 0.02, (x) => nose1(x) + 0.92);
  post(xStartU + 0.035, SP, L1, nose1(xStartU) + 0.97);
  railing(xTopU + 0.035, xStartU + 0.035, SP, () => L1 + 0.03, () => L1 + 0.92);   // level guard beside the well of the flight below
  post(xTopU + 0.035, SP, L1, L1 + 0.97);
  post(XL - 0.035, SP, hLand2, hLand2 + 1.1);
  railing(XL - 0.035, xG, SP + 0.08, (x) => nose2(x) - r2, (x) => nose2(x) + 0.92);
  post(XL - 0.035, SP + 0.08, hLand2, hLand2 + 1.1);
  B.collide(xStartL, xTopU, SP - 0.05, SP + 0.05, 0, L2 - SLAB, true);
  B.collide(xTopU, xG, SP - 0.05, SP + 0.05, 0, L2 + 0.95, true);
  for (let i = 0; i < 7; i++) {
    const xa = xTopU + i * TR;
    B.collide(xa, xa + TR, SP - 0.05, SP + 0.05, 0, L2 + 0.95 - (i / 7) * (L2 - hLand2), true);
  }
  // handrails on the spine
  B.beam(M.woodDark, [xStartL, SP - 0.09, r1 + 0.9], [XL, SP - 0.09, hLand1 + 0.9], 0.045, 0.045);
  B.beam(M.woodDark, [XL, SP + 0.09, hLand1 + 0.9], [xTopU, SP + 0.09, L1 + 0.9], 0.045, 0.045);

  // ---- stairs first -> attic (same footprint, stacked)
  flight(B, M, xStartU, 1, 4.5, 5.4, L1, 6, r2, TR);
  { // winders: four wedge treads fanning around the end of the spine
    const C = [XL, SP], cs = [[XL, 4.5], [6.0, 4.5], [6.0, SP], [6.0, 6.3], [XL, 6.3]];
    for (let i = 0; i < 4; i++) {
      const k = 6 + i, tri = [C, cs[i], cs[i + 1]];
      B.prism(tri, hU(6) - 0.2, hU(k), { bottom: M.paint, side: M.paint });
      B.prism(tri, hU(k), hU(k) + 0.035, { top: M.stairStone, side: M.stairStone });
    }
    // walking surface: 0.1 m cells, each at the height of the wedge its centre lies on
    const sector = (x, y) => { const dx = x - XL, dy = y - SP; return dy < 0 ? (-dy * 0.8 > dx * (SP - 4.5) ? 0 : 1) : (dy * 0.8 > dx * (6.3 - SP) ? 3 : 2); };
    for (let j = 0; j < 18; j++) {
      const y0 = 4.5 + j * 0.1, yc = y0 + 0.05; let i0 = 0;
      for (let i = 1; i <= 8; i++) {
        if (i < 8 && sector(XL + i * 0.1 + 0.05, yc) === sector(XL + i0 * 0.1 + 0.05, yc)) continue;
        B.floor(XL + i0 * 0.1, XL + i * 0.1 + (i === 8 ? 0.05 : 0), y0 - (j === 0 ? 0.05 : 0), y0 + 0.1 + (j === 17 ? 0.05 : 0), hU(6 + sector(XL + i0 * 0.1 + 0.05, yc)) + 0.035);
        i0 = i;
      }
    } }
  flight(B, M, XL, -1, 5.5, 6.3, hLand2, 8, r2, TR);
  B.beam(M.woodDark, [xG, SP + 0.09, nose2(xG) + 0.9 - r2], [xTopU, SP + 0.09, L2 + 0.9], 0.045, 0.045);

  const hole = [[xStartU, 4.5], [6.0, 4.5], [6.0, 6.3], [xTopU, 6.3], [xTopU, SP], [xStartU, SP]];

  // =========================================================== FIRST FLOOR
  const f0 = L1 - SLAB, f1 = L2 - SLAB; // 2.85 .. 5.80
  const out1 = [[1.7, 0], [6.4, 0], [6.4, 4.4], [6.2, 4.4], [6.2, 6.3], [6.0, 6.3], [6.0, 9.7], [-1.0, 9.7], [-1.0, 6.2], [-0.6, 6.2], [-0.6, 4.2], [0, 4.2], [0, 2.7]];
  B.prism(out1, f0, L1, { top: M.parquet, bottom: M.ceiling, side: null }, [hole]);
  // faces of the slab around the stair hole (the west one is the top riser of the return flight)
  B.box(xStartL, 6.0, 4.5, 4.51, f0, L1, int);
  B.box(xTopU, 6.0, 6.29, 6.3, f0, L1, int);
  B.box(xTopU, xTopU + 0.01, SP, 6.3, f0, L1, int);
  B.box(xStartU, xStartU + 0.01, 4.5, SP, f0, L1 - 0.2, int);
  B.floor(xStartL, xStartU, 4.5, SP, L1);
  B.floor(-1.0, xStartL, 0, 9.7, L1);
  B.floor(xStartL, 6.4, 0, 4.5, L1);
  B.floor(xStartL, xTopU, SP, 6.3, L1);
  B.floor(xStartL, 6.4, 6.3, 9.7, L1);

  const wz = (sill, h) => ({ z0: L1 + sill, z1: L1 + sill + h });
  W([1.7, 0.1], [6.4, 0.1], 0.2, f0, f1, E, [
    { s0: 0.15, s1: 0.95, z0: L1, z1: L1 + 2.1, kind: 'door', frame: M.alu, style: 'glass', swing: -1, max: 1.05 },   // opens out onto the laundry hideaway, as far as its screen allows
    { s0: 2.15, s1: 3.15, ...wz(1.0, 1.3), kind: 'window' },
  ]);
  W([6.3, 0.2], [6.3, 4.4], 0.2, f0, f1, E, [{ s0: 1.65, s1: 2.65, ...wz(1.0, 1.3), kind: 'window' }]);   // moved north so that half of it is clear of the wardrobe
  W([5.85, 6.3], [5.85, 9.7], 0.3, f0, f1, { ...E, capA: int, plus: M.paintWarm }, [{ s0: 1.4, s1: 2.4, ...wz(1.0, 1.0), kind: 'window', panes: 1, frame: M.steel }]);
  W([5.7, 9.6], [-0.8, 9.6], 0.2, f0, f1, E);
  W([-0.9, 9.7], [-0.9, 6.2], 0.2, f0, f1, E, [
    { s0: 0.85, s1: 1.55, ...wz(1.0, 1.3), kind: 'window' },
    { s0: 1.6, s1: 2.3, ...wz(1.0, 1.3), kind: 'window' },
  ]);
  W([-0.8, 6.3], [-0.6, 6.3], 0.2, f0, f1, E);
  W([-0.5, 6.2], [-0.5, 4.2], 0.2, f0, f1, E, [{ s0: 0.55, s1: 1.1, ...wz(0.75, 1.75), kind: 'window', panes: 1 }]);
  W([-0.4, 4.3], [0.2, 4.3], 0.2, f0, f1, { ...E, capB: M.wallTile });
  W([0.1, 4.2], [0.1, 2.7], 0.2, f0, f1, { ...E, plus: M.wallTile }, [{ s0: 0.3, s1: 1.0, ...wz(1.15, 1.15), kind: 'window' }]);
  W(dA, dB, 0.2, f0, f1, { ...E, plus: M.wallTile }, [{ s0: 1.55, s1: 1.95, ...wz(1.5, 0.5), kind: 'frost' }]);   // a small high window, clear of the toilet

  const TI = { plus: M.wallTile, minus: int, cap: int, jamb: int };
  const IT = { plus: int, minus: M.wallTile, cap: int, jamb: int };
  const TT = { plus: M.wallTile, minus: M.wallTile, cap: M.wallTile, jamb: int };
  const d21 = { z0: L1, z1: L1 + 2.1, kind: 'door' };
  // parents' room
  W([2.75, 2.1], [2.75, 4.4], 0.1, L1, f1, TI); // plus = west (family bathroom)
  // the en-suite takes a strip 0.7 m wide off the bedroom; its door opens inwards, hinged on the north (right-hand) side
  W([3.45, 0.2], [3.45, 2.2], 0.1, L1, f1, TI, [{ s0: 0.15, s1: 0.95, ...d21, swing: 1 }]);
  W([2.7, 2.15], [3.5, 2.15], 0.1, L1, f1, IT);
  B.box(2.7, 3.4, 0.2, 2.1, L1, L1 + 0.006, M.bathTile, { bottom: false });
  W([3.7, 4.4], [6.2, 4.4], 0.2, L1, f1, I);
  // the bedroom door stands in line with the bathroom door beside it (no recess)
  W([2.8, 4.35], [3.7, 4.35], 0.1, L1, f1, I, [{ s0: 0.0, s1: 0.8, ...d21, swing: -1, hingeEnd: true }]);
  // bathroom north (to laundry) and south (to hall)
  W([0.5, 2.15], [2.7, 2.15], 0.1, L1, f1, TT);   // closed: two separate bathrooms
  W([0.2, 4.35], [2.7, 4.35], 0.1, L1, f1, IT, [{ s0: 1.65, s1: 2.45, ...d21, swing: -1, hingeEnd: true }]);   // next to the bedroom door; opens inwards, hinged on the east
  // bedroom north wall, mamad walls
  W([-0.6, 6.3], [2.3, 6.3], 0.2, L1, f1, { plus: M.paintBlue, minus: int, cap: int, jamb: int }, [{ s0: 2.05, s1: 2.85, ...d21, swing: 1, hingeEnd: true }]);
  W([2.4, 6.2], [2.4, 9.5], 0.2, L1, f1, { plus: M.paintBlue, minus: M.paintWarm, cap: int, jamb: int });
  // the mamad's north wall steps back at its west end: the steel door stands in a recess half a metre deep and opens outwards
  W([3.6, 6.4], [5.7, 6.4], 0.2, L1, f1, { plus: M.paintWarm, minus: int, cap: int, jamb: int });
  W([3.5, 6.3], [3.5, 7.0], 0.2, L1, f1, { plus: int, minus: M.paintWarm, cap: int, jamb: int });
  W([2.5, 6.9], [3.4, 6.9], 0.2, L1, f1, { plus: M.paintWarm, minus: int, cap: int, jamb: int }, [{ s0: 0.05, s1: 0.85, ...d21, swing: -1, style: 'steel' }]);
  // tiled floors: bathroom + laundry
  B.prism([[0.2, 2.7], [0.2, 4.3], [2.7, 4.3], [2.7, 0.2], [1.85, 0.2]], L1, L1 + 0.006, { top: M.bathTile, bottom: null, side: null });

  // laundry screen balcony ("mistor kvisa") on the north wall
  {
    const x0 = 1.7, x1 = 3.65, y0 = -0.65;
    B.box(x0, x1, y0, 0, L1 - 0.2, L1 - 0.02, M.plasterTrim);
    B.floor(x0, x1, y0, 0, L1 - 0.02);
    const z0 = L1 - 0.02, z1 = L1 + 1.05;
    for (let x = x0 + 0.03; x <= x1; x += 0.09) B.box(x - 0.015, x + 0.015, y0, y0 + 0.03, z0, z1, M.aluWhite);
    for (let y = y0 + 0.09; y < -0.02; y += 0.09) {
      B.box(x0, x0 + 0.03, y - 0.015, y + 0.015, z0, z1, M.aluWhite);
      B.box(x1 - 0.03, x1, y - 0.015, y + 0.015, z0, z1, M.aluWhite);
    }
    B.box(x0, x1, y0, y0 + 0.04, z1, z1 + 0.04, M.aluWhite);
    B.box(x0, x0 + 0.04, y0, 0, z1, z1 + 0.04, M.aluWhite);
    B.box(x1 - 0.04, x1, y0, 0, z1, z1 + 0.04, M.aluWhite);
    B.collide(x0, x1, y0 - 0.05, y0 + 0.03, z0, z1, true);
    B.collide(x0 - 0.05, x0 + 0.03, y0, 0, z0, z1, true);
    B.collide(x1 - 0.03, x1 + 0.05, y0, 0, z0, z1, true);
    // clothes lines + a few towels
    for (const y of [-0.5, -0.35, -0.2]) B.beam(M.steel, [x0 + 0.03, y, L1 + 0.95], [x1 - 0.03, y, L1 + 0.95], 0.006, 0.006);
    B.box(2.0, 2.45, -0.505, -0.495, L1 + 0.3, L1 + 0.95, M.fabricWhite);
    B.box(2.6, 2.95, -0.355, -0.345, L1 + 0.45, L1 + 0.95, M.fabricBlue);
    B.box(3.05, 3.4, -0.505, -0.495, L1 + 0.5, L1 + 0.95, M.fabricRose);
  }

  // =========================================================== ATTIC
  const a0 = L2 - SLAB; // 5.80
  const outA = [[1.7, 0], [6.4, 0], [6.4, 4.4], [6.2, 4.4], [6.2, 6.5], [2.3, 6.5], [2.3, 7.9], [-0.6, 7.9], [-0.6, 4.2], [0, 4.2], [0, 2.7]];
  const holeA = [[xG, 4.5], [6.0, 4.5], [6.0, 6.3], [xTopU, 6.3], [xTopU, SP], [xG, SP]];
  B.prism(outA, a0, L2, { top: M.parquet, bottom: M.ceiling, side: null }, [holeA]);
  // faces of the slab around the stair hole
  B.box(xG, 6.0, 4.5, 4.51, a0, L2, int);
  B.box(xTopU, 3.36, 6.29, 6.3, a0, L2, int);
  B.box(xTopU, xTopU + 0.01, SP, 6.3, a0, L2, int);
  B.floor(xStartL, xG, 4.5, SP, L2);
  B.floor(-0.6, xStartL, 0, 6.5, L2);
  B.floor(xStartL, 6.4, 0, 4.5, L2);
  B.floor(-0.6, 2.3, 6.5, 7.9, L2);
  B.floor(xStartL, xTopU, SP, 6.3, L2);
  B.floor(2.5, 3.4, 6.3, 6.5, L2);
  // flat roofs: terrace over the mamad (+5.95) and the low south-west roof
  B.prism([[2.3, 6.5], [6.0, 6.5], [6.0, 9.7], [2.3, 9.7]], a0, L2 - 0.1, { top: M.terraceTile, bottom: M.ceiling, side: null });
  B.prism([[-1.0, 6.2], [-0.6, 6.2], [-0.6, 7.9], [2.3, 7.9], [2.3, 9.7], [-1.0, 9.7]], a0, L2 - 0.1, { top: M.gravel, bottom: M.ceiling, side: null });
  B.floor(2.5, 6.0, 6.5, 9.7, L2 - 0.1);

  const U = (y) => roofUnder(y) + 0.04;
  // north knee wall (H = 1.00)
  W([1.7, 0.1], [6.4, 0.1], 0.2, a0, U(0.2), E);
  // east gable
  B.panel([6.3, 0.2], [6.3, 4.4], 0.2, [[0, a0], [4.2, a0], [4.2, U(4.4)], [3.8, U(4.0)], [0, U(0.2)]], { plus: int, minus: ext, edge: ext });
  B.collide(6.2, 6.4, 0.2, 4.4, a0, 9, true);
  B.panel([6.1, 4.4], [6.1, 6.3], 0.2, [[0, 7.0], [1.9, 7.0], [1.9, U(6.3)], [0, U(4.4)]], { plus: int, minus: ext, edge: ext });
  B.collide(6.0, 6.2, 4.4, 6.3, 7.0, 9, true);
  // plaster ornament on the east gable (as in the elevation)
  B.panel([6.41, 2.6], [6.41, 3.5], 0.03, [[0, 6.9], [0.9, 6.9], [0.9, 7.75], [0, 7.3]], M.plasterTrim);
  // wall between the stair and the terrace (H = 1.80 under the roof) with the terrace door
  W([6.2, 6.4], [3.35, 6.4], 0.2, a0, U(6.5) - 0.02, E);
  W([2.55, 6.4], [2.3, 6.4], 0.2, a0, U(6.5) - 0.02, E);
  B.doors.push({ x: 2.555, y: 6.4, z: L2 + 0.005, w: 0.79, h: 1.6, a0: 0, swing: 1, style: 'wood', cx: 2.95, cy: 6.4 }); // a wooden door; opens out onto the terrace, hinged on the right (west)
  B.box(2.55, 3.35, 6.3, 6.5, L2 + 1.62, U(6.5) - 0.02, ext);
  B.box(2.55, 3.35, 6.3, 6.5, a0, L2, { px: ext, nx: ext, top: M.coping, bottom: ext, plus: ext, minus: int });   // threshold: closes the wall under the door leaf
  // wall between the west attic and the terrace, continuing as a parapet
  B.panel([2.4, 6.5], [2.4, 7.9], 0.2, [[0, a0], [1.4, a0], [1.4, U(7.9)], [0, U(6.5)]], { plus: int, minus: ext, edge: ext });
  B.collide(2.3, 2.5, 6.5, 7.9, a0, 9, true);
  const parTop = L2 - 0.1 + 1.05;
  const par = (x0, x1, y0, y1, top = parTop) => {
    B.box(x0, x1, y0, y1, a0, top, ext);
    B.box(x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, top, top + 0.04, M.coping);
    B.collide(x0, x1, y0, y1, a0, top + 0.04, true);
  };
  par(2.3, 2.5, 7.9, 9.7);
  par(5.8, 6.0, 6.5, 9.7);
  par(2.5, 5.8, 9.5, 9.7);
  par(-1.0, -0.85, 6.2, 9.7, L2 + 0.2);
  par(-0.85, 2.3, 9.55, 9.7, L2 + 0.2);
  // south knee wall of the west attic (H = 1.00)
  W([2.3, 7.8], [-0.6, 7.8], 0.2, a0, U(7.7), E);
  // west gable walls with the two trapezoid windows
  {
    // x = -0.6 .. -0.4, y 7.9 -> 4.2
    const s = (y) => 7.9 - y;
    const hole2 = [[s(5.3), 6.95], [s(4.45), 6.95], [s(4.45), U(4.45) - 0.35], [s(5.3), U(5.3) - 0.35]];
    B.panel([-0.5, 7.9], [-0.5, 4.2], 0.2, [[0, a0], [3.7, a0], [3.7, U(4.2)], [0, U(7.9)]], { plus: int, minus: ext, edge: int }, [hole2]);
    B.collide(-0.6, -0.4, 4.2, 7.9, a0, 9, true);
    B.panel([-0.5, 7.9], [-0.5, 4.2], 0.012, hole2, M.glass);
    frameQuad(B, M, [-0.5, 7.9], [-0.5, 4.2], hole2);
  }
  W([-0.6, 4.3], [0.2, 4.3], 0.2, a0, U(4.2), E);
  {
    // x = 0 .. 0.2, y 4.2 -> 2.7
    const s = (y) => 4.2 - y;
    const hole1 = [[s(4.1), 6.95], [s(3.35), 6.95], [s(3.35), U(3.35) - 0.35], [s(4.0), U(4.0) - 0.35], [s(4.1), U(4.1) - 0.35]];
    B.panel([0.1, 4.2], [0.1, 2.7], 0.2, [[0, a0], [1.5, a0], [1.5, U(2.7)], [0.2, U(4.0)], [0, U(4.2)]], { plus: int, minus: ext, edge: int }, [hole1]);
    B.collide(0, 0.2, 2.7, 4.2, a0, 9.2, true);
    B.panel([0.1, 4.2], [0.1, 2.7], 0.012, hole1, M.glass);
    frameQuad(B, M, [0.1, 4.2], [0.1, 2.7], hole1);
  }
  // attic part of the diagonal wall
  B.panel(dA, dB, 0.2, [[0, a0], [DL, a0], [DL, U(0.1)], [0, U(2.75)]], { plus: int, minus: ext, edge: ext });
  B.collideO((dA[0] + dB[0]) / 2, (dA[1] + dB[1]) / 2, DL, 0.2, a0, 9, Math.atan2(dB[1] - dA[1], dB[0] - dA[0]), true);
  // closed, unused roof space in the north-east ("halal sagur lelo shimush")
  // its west wall, with the door to the north-west room
  const cdY0 = 2.45, cdY1 = 3.25, cdH = 2.0;
  B.panel([2.75, 0.2], [2.75, 4.4], 0.1, [[0, L2], [cdY0 - 0.2, L2], [cdY0 - 0.2, L2 + cdH], [cdY1 - 0.2, L2 + cdH], [cdY1 - 0.2, L2], [4.2, L2], [4.2, U(4.4)], [3.8, U(4.0)], [0, U(0.2)]], { plus: int, minus: int, edge: int });
  B.collide(2.7, 2.8, 0.2, cdY0, L2, 9.2, true);
  B.collide(2.7, 2.8, cdY1, 4.4, L2, 9.2, true);
  B.collide(2.7, 2.8, cdY0, cdY1, L2 + cdH, 9.2, true);
  B.box(2.68, 2.82, cdY0 - 0.045, cdY0, L2, L2 + cdH + 0.045, M.white);
  B.box(2.68, 2.82, cdY1, cdY1 + 0.045, L2, L2 + cdH + 0.045, M.white);
  B.box(2.68, 2.82, cdY0, cdY1, L2 + cdH, L2 + cdH + 0.045, M.white);
  // hinged at its south jamb, opening east into the bedroom
  B.doors.push({ x: 2.75, y: cdY1 - 0.005, z: L2 + 0.005, w: cdY1 - cdY0 - 0.01, h: cdH - 0.01, a0: -Math.PI / 2, swing: 1, style: 'interior', cx: 2.75, cy: (cdY0 + cdY1) / 2 });
  // its south wall, with the door on the right at the top of the stairs
  W([2.8, 4.4], [6.2, 4.4], 0.2, L2, U(4.5), I, [{ s0: 0.15, s1: 1.0, z0: L2, z1: L2 + 2.0, kind: 'door', swing: -1, max: 1.6 }]);
  // guard at the open side of the stair hole
  B.box(xG, xG + 0.1, 4.5, SP + 0.05, a0, L2 + 0.95, int);
  B.collide(xG, xG + 0.1, 4.5, SP + 0.05, L2, L2 + 0.95, true);
  // wall that splits the west attic into a north and a south room
  W([-0.4, 4.4], [2.7, 4.4], 0.2, L2, U(4.5), I);
  // the south room is closed towards the landing: a short wall, then a door set at an angle to the terrace corner
  B.panel([2.7, 4.5], [2.7, 5.3], 0.1, [[0, L2], [0.8, L2], [0.8, U(5.3)], [0, U(4.5)]], I);
  B.collide(2.65, 2.75, 4.5, 5.3, L2, 9.2, true);
  {
    const a = [2.7, 5.3], b = [2.42, 6.4], dh = 1.74;
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, rot = Math.atan2(dy, dx);
    const s0 = 0.13, s1 = 0.98;
    const at = (q) => [a[0] + ux * q, a[1] + uy * q];
    B.panel(a, b, 0.1, [[0, L2], [s0, L2], [s0, L2 + dh], [s1, L2 + dh], [s1, L2], [len, L2], [len, U(b[1])], [0, U(a[1])]], I);
    for (const [q0, q1, z0] of [[0, s0, L2], [s1, len, L2], [s0, s1, L2 + dh]]) { const c = at((q0 + q1) / 2); B.collideO(c[0], c[1], q1 - q0, 0.1, z0, 9.2, rot, true); }
    for (const q of [s0 - 0.022, s1 + 0.022]) { const c = at(q); B.obox(c[0], c[1], 0.045, 0.14, L2, L2 + dh + 0.045, rot, M.white); }
    { const c = at((s0 + s1) / 2); B.obox(c[0], c[1], s1 - s0, 0.14, L2 + dh, L2 + dh + 0.045, rot, M.white); }
    const h = at(s0 + 0.005), c = at((s0 + s1) / 2);
    B.doors.push({ x: h[0], y: h[1], z: L2 + 0.005, w: s1 - s0 - 0.01, h: dh - 0.01, a0: rot, swing: 1, style: 'interior', cx: c[0], cy: c[1] });
  }
  // low-headroom limits under the roof slopes (keep the walker where H > 1.25)
  B.collide(-0.6, 2.8, 0.2, 0.75, L2, 9, false);
  B.collide(2.8, 6.2, 0.2, 0.75, L2, 9, false);
  B.collide(-0.6, 2.3, 7.2, 7.7, L2, 9, false);

  // =========================================================== ROOF  (1) clay tiles, grey-blue, 52%
  const nPoly = [[1.42, -0.5], [6.9, -0.5], [6.9, 4.0], [-1.1, 4.0], [-1.1, 3.7], [-0.5, 3.7], [-0.5, 2.55]];
  const sPoly = [[6.9, 4.0], [6.9, 6.62], [2.4, 6.62], [2.4, 8.4], [-1.1, 8.4], [-1.1, 4.0]];
  // roof window over the bed of the attic bedroom, between two rafters of the north slope
  const SKY = { x0: 3.98, x1: 4.62, y0: 1.6, y1: 2.7 };
  const skyHole = () => [[SKY.x0, SKY.y0], [SKY.x0, SKY.y1], [SKY.x1, SKY.y1], [SKY.x1, SKY.y0]].map((p) => new THREE.Vector2(p[0], p[1]));
  const roofPart = (poly, nSign) => {
    const contour = poly.map((p) => new THREE.Vector2(p[0], p[1]));
    if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
    const hs = [];
    if (nSign < 0) { const h = skyHole(); if (!THREE.ShapeUtils.isClockWise(h)) h.reverse(); hs.push(h); }
    const tris = THREE.ShapeUtils.triangulateShape(contour, hs);
    const allPts = contour.concat(...hs);
    const n = new THREE.Vector3(0, 1, nSign * 0.52).normalize();
    const nb = n.clone().negate();
    for (const t of tris) {
      const pts = t.map((i) => allPts[i]);
      B.polyAuto(M.roof, pts.map((p) => P(p.x, p.y, roofTop(p.y))), n);
      B.polyAuto(M.wood, pts.map((p) => P(p.x, p.y, roofTop(p.y) - 0.2)), nb);
    }
    // fascia
    for (let i = 0; i < contour.length; i++) {
      const p = contour[i], q = contour[(i + 1) % contour.length];
      if (Math.abs(p.y - RIDGE_Y) < 1e-6 && Math.abs(q.y - RIDGE_Y) < 1e-6) continue;
      const a = P(p.x, p.y, roofTop(p.y) - 0.2), b = P(q.x, q.y, roofTop(q.y) - 0.2);
      const c = P(q.x, q.y, roofTop(q.y) + 0.01), d = P(p.x, p.y, roofTop(p.y) + 0.01);
      const e = new THREE.Vector2(q.x - p.x, q.y - p.y);
      const out = new THREE.Vector3(e.y, 0, -e.x).normalize();
      B.polyAuto(M.woodDark, [a, b, c, d], out);
    }
  };
  roofPart(nPoly, -1);
  roofPart(sPoly, 1);
  // ridge cap
  B.beam(M.roof, [-1.1, RIDGE_Y, 9.2], [6.9, RIDGE_Y, 9.2], 0.24, 0.1);
  // The timber ceiling is painted white inside the attic rooms and left brown elsewhere
  // (landing, stair, eaves). Room outlines run along the wall centre lines.
  const whiteRooms = [
    [[0.1, 2.75], [1.75, 0.1], [2.75, 0.1], [2.75, 4.4], [0.1, 4.4]], // north-west room
    [[2.75, 0.1], [6.3, 0.1], [6.3, 4.4], [2.75, 4.4]], // bedroom
    [[-0.5, 4.4], [2.7, 4.4], [2.7, 5.3], [2.42, 6.4], [2.4, 6.5], [2.4, 7.8], [-0.5, 7.8]], // south room
  ];
  const inPoly = (poly, x, y) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const isWhite = (x, y) => whiteRooms.some((p) => inPoly(p, x, y));
  {
    const clipY = (poly, yLim, keepBelow) => { // Sutherland-Hodgman against y = yLim
      const out = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const ia = keepBelow ? a[1] <= yLim : a[1] >= yLim, ib = keepBelow ? b[1] <= yLim : b[1] >= yLim;
        if (ia) out.push(a);
        if (ia !== ib) { const t = (yLim - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, yLim]); }
      }
      return out;
    };
    for (const room of whiteRooms) for (const nSign of [-1, 1]) {
      const part = clipY(room, RIDGE_Y, nSign < 0);
      if (part.length < 3) continue;
      const contour = part.map((p) => new THREE.Vector2(p[0], p[1]));
      if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
      const hs = [];
      if (nSign < 0 && inPoly(room, (SKY.x0 + SKY.x1) / 2, (SKY.y0 + SKY.y1) / 2)) { const h = skyHole(); if (!THREE.ShapeUtils.isClockWise(h)) h.reverse(); hs.push(h); }
      const all = contour.concat(...hs);
      const nb = new THREE.Vector3(0, -1, -nSign * 0.52).normalize();
      for (const t of THREE.ShapeUtils.triangulateShape(contour, hs)) {
        B.polyAuto(M.woodWhite, t.map((i) => P(all[i].x, all[i].y, roofTop(all[i].y) - 0.215)), nb);
      }
    }
  }
  {
    // roof window: white lining through the roof build-up, grey frame on the tiles, glass
    const { x0, x1, y0, y1 } = SKY, len = y1 - y0;
    const zt = (y) => roofTop(y) + 0.05, zb = (y) => roofTop(y) - 0.225;
    for (const x of [x0 + 0.01, x1 - 0.01]) B.panel([x, y0], [x, y1], 0.02, [[0, zb(y0)], [len, zb(y1)], [len, zt(y1)], [0, zt(y0)]], M.white);
    B.box(x0, x1, y0, y0 + 0.02, zb(y0), zt(y0), M.white);
    B.box(x0, x1, y1 - 0.02, y1, zb(y1), zt(y1), M.white);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.atan(0.52));
    const sl = len * Math.hypot(1, 0.52), yc = (y0 + y1) / 2, xc = (x0 + x1) / 2;
    const put = (mat, w, h, l, x, y, dz) => B.mesh(mat, new THREE.BoxGeometry(w, h, l), new THREE.Matrix4().compose(P(x, y, roofTop(y) + dz), q, new THREE.Vector3(1, 1, 1)));
    put(M.glass, x1 - x0 - 0.04, 0.012, sl - 0.04, xc, yc, 0.03);
    for (const x of [x0 - 0.02, x1 + 0.02]) put(M.alu, 0.07, 0.07, sl + 0.11, x, yc, 0.045);
    for (const y of [y0 - 0.02, y1 + 0.02]) put(M.alu, x1 - x0 + 0.11, 0.07, 0.07, xc, y, 0.045);
  }
  // exposed rafters under the roof, cut where they pass from a white room to brown timber
  const rafter = (x, ya, yb) => {
    const n = Math.max(1, Math.round(Math.abs(yb - ya) / 0.02)), dy = (yb - ya) / n;
    let s = 0, w = isWhite(x, ya + dy / 2);
    for (let i = 1; i <= n; i++) {
      const wi = i < n ? isWhite(x, ya + (i + 0.5) * dy) : !w;
      if (wi === w) continue;
      const y0 = ya + s * dy, y1 = ya + i * dy;
      B.beam(w ? M.woodWhite : M.woodDark, [x, y0, roofTop(y0) - 0.27], [x, y1, roofTop(y1) - 0.27], 0.07, 0.14);
      s = i; w = wi;
    }
  };
  for (let x = -0.9; x < 6.9; x += 0.8) {
    const yN = x < -0.5 ? 3.7 : x < 1.42 ? 2.55 - (x + 0.5) * (3.05 / 1.92) : -0.5;
    const yS = x < 2.4 ? 8.4 : 6.62;
    rafter(x, yN, RIDGE_Y);
    rafter(x, RIDGE_Y, yS);
  }
  B.beam(M.woodDark, [-1.1, RIDGE_Y, 8.82], [0.1, RIDGE_Y, 8.82], 0.1, 0.2);
  B.beam(M.woodWhite, [0.1, RIDGE_Y, 8.82], [6.3, RIDGE_Y, 8.82], 0.1, 0.2);
  B.beam(M.woodDark, [6.3, RIDGE_Y, 8.82], [6.9, RIDGE_Y, 8.82], 0.1, 0.2);
  // solar collectors on the south slope + pipes
  for (const x of [4.0, 5.15]) {
    const g = new THREE.BoxGeometry(1.0, 0.07, 1.9);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.atan(0.52));
    B.mesh(M.solar, g, new THREE.Matrix4().compose(P(x + 0.5, 5.6, roofTop(5.6) + 0.09), q, new THREE.Vector3(1, 1, 1)));
    const g2 = new THREE.BoxGeometry(1.06, 0.05, 1.96);
    B.mesh(M.aluWhite, g2, new THREE.Matrix4().compose(P(x + 0.5, 5.6, roofTop(5.6) + 0.06), q, new THREE.Vector3(1, 1, 1)));
  }
  // the hot-water tank lies on the tiles just north of the collectors, below the ridge
  { const ty = 4.42, tz = roofTop(ty) + 0.4, tx = 5.08;
    const g = new THREE.CylinderGeometry(0.3, 0.3, 1.3, 22); g.rotateZ(Math.PI / 2);
    B.mesh(M.whiteGloss, g, new THREE.Matrix4().makeTranslation(tx, tz, ty)); g.dispose();
    for (const s of [-1, 1]) {
      const c = new THREE.SphereGeometry(0.3, 18, 10); c.scale(0.35, 1, 1);
      B.mesh(M.whiteGloss, c, new THREE.Matrix4().makeTranslation(tx + s * 0.65, tz, ty)); c.dispose();
      B.box(tx + s * 0.45 - 0.02, tx + s * 0.45 + 0.02, ty - 0.3, ty + 0.3, roofTop(ty + 0.3) - 0.02, tz - 0.22, M.steel);
      B.beam(M.steel, [tx + s * 0.3, ty + 0.2, tz - 0.24], [tx + s * 0.3, 4.82, roofTop(4.82) + 0.12], 0.025, 0.025);
    }
  }

  // ---- rooms (for the HUD label + minimap) and ceiling lamps
  const room = (name, x0, x1, y0, y1, z) => B.rooms.push({ name, x0, x1, y0, y1, z0: z - 0.4, z1: z + 2.0 });
  room('סלון', 2.4, 6.4, 0, 4.4, 0);
  room('פינת אוכל', 0, 2.4, 0, 4.4, 0);
  room('מבואת כניסה', 0, 3.3, 4.4, 6.95, 0);
  room('שירותי אורחים', 0.2, 1.1, 7.9, 9.5, 0);
  room('ארונות שירות', 0.2, 1.1, 7.0, 7.9, 0);
  room('מטבח', 1.3, 6.0, 6.3, 9.7, 0);
  room('מזווה', 4.54, 6.0, 4.5, 6.3, 0);
  room('חדר מדרגות', 3.04, 6.2, 4.4, 6.3, 0);
  room('חדר מדרגות', 3.04, 6.2, 4.4, 6.3, 1.5);
  room('חדר מדרגות', 3.04, 6.2, 4.4, 6.3, 4.4);
  room('שירותי עדיה', 2.7, 3.45, 0, 2.15, L1); room('חדר עדיה', 2.8, 6.4, 0, 4.4, L1);
  room('שירותי עדיה', 0, 2.7, 0, 2.15, L1);
  room('מסתור כביסה', 1.7, 3.65, -0.7, 0, L1);
  room('חדר רחצה', 0, 2.7, 2.15, 4.35, L1);
  room('לובי', -0.6, 3.04, 4.35, 6.3, L1);
  room('חדר ירדן', -1.0, 2.3, 6.3, 9.7, L1);
  room('חדר איתן', 2.5, 6.0, 6.9, 9.7, L1); room('חדר איתן', 3.5, 6.0, 6.4, 6.9, L1);
  room('חדר הורים', 2.8, 6.4, 0, 4.4, L2);
  room('מבואת עליית הגג', 2.75, 3.95, 4.4, 6.5, L2);
  room('שירותי הורים', -0.6, 2.75, 0, 4.4, L2);
  room('חדר רז', -0.6, 2.75, 4.4, 7.9, L2);
  room('מרפסת חתולים', 2.5, 6.0, 6.5, 9.7, L2 - 0.1);

  // quick jumps: a standing point in every room, [x, y, feet, facing in degrees (0 = north, 90 = west), pitch]
  B.spots = [
    ['בחוץ', 'שער הכניסה', -2.6, 1.0, -0.65, -110, 2], ['בחוץ', 'חניה', -3.1, 5.2, -0.65, 180, -3],
    ['בחוץ', 'גינה', 9.6, 3.6, -0.1, 95, -2], ['בחוץ', 'פרגולה', 6.9, 2.9, -0.1, -90, -4],
    ['קומת קרקע', 'מבואת כניסה', 0.9, 5.6, 0, -90, -3], ['קומת קרקע', 'סלון', 2.3, 5.3, 0, -70, -3], ['קומת קרקע', 'פינת אוכל', 2.25, 4.05, 0, 40, -8],
    ['קומת קרקע', 'מטבח', 2.1, 7.0, 0, -110, -8], ['קומת קרקע', 'מזווה', 5.5, 5.75, 0, 0, -6], ['קומת קרקע', 'שירותי אורחים', 0.75, 8.45, 0, 180, -8],
    ["קומה א'", 'לובי', 1.9, 5.3, L1, 90, -4], ["קומה א'", 'חדר עדיה', 3.7, 3.1, L1, -50, -6], ["קומה א'", 'חדר ירדן', 0.8, 7.45, L1, 150, -8],
    ["קומה א'", 'חדר איתן', 3.8, 7.4, L1, -120, -6], ["קומה א'", 'חדר רחצה', 2.2, 3.9, L1, 50, -10], ["קומה א'", 'שירותי עדיה', 2.35, 0.75, L1, 75, -10],
    ['עליית הגג', 'מבואה', 2.95, 5.95, L2, 0, -4], ['עליית הגג', 'חדר הורים', 3.4, 3.5, L2, -55, -6], ['עליית הגג', 'שירותי הורים', 1.7, 2.9, L2, 50, -8],
    ['עליית הגג', 'חדר רז', 1.4, 5.6, L2, 150, -6], ['עליית הגג', 'מרפסת חתולים', 4.6, 8.4, L2 - 0.1, 20, -4],
  ].map(([floor, name, ...at]) => ({ floor, name, at }));

  const lamp = (x, y, z, power = 1, kind = 'spot', slope = 0) => B.lamps.push({ x, y, z, power, kind, slope });
  lamp(4.4, 2.2, g1, 1.1, 'flush'); lamp(1.4, 3.0, g1, 0.9, 'flush'); lamp(1.7, 5.4, g1, 0.8, 'ring'); lamp(3.6, 7.9, g1, 1.1, 'flush'); lamp(0.65, 8.7, g1, 0.5);
  lamp(4.5, 2.2, f1, 1.0, 'pendant'); lamp(1.5, 3.3, f1, 0.7); lamp(1.9, 1.1, f1, 0.5); lamp(1.3, 5.3, f1, 0.8); lamp(0.75, 7.9, f1, 0.9, 'flush'); lamp(4.1, 8.0, f1, 0.9);
  lamp(4.6, 5.35, f1, 0.6);
  // attic bedrooms: ceiling-mounted fittings on the sloping ceiling, between two rafters
  lamp(4.3, 2.6, roofTop(2.6) - 0.215, 0.9, 'flush', 0.52); lamp(1.1, 5.8, roofTop(5.8) - 0.215, 0.9, 'flush', -0.52);
  lamp(1.5, 3.0, 8.42, 0.7, 'spot'); lamp(5.6, 5.5, 1.42, 0.35, 'flush');

  return { hole, hLand1, hLand2, xStartL, xTopU };
}

// thin dark frame around a quad opening in a panel
function frameQuad(B, M, a, b, pts) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    B.beam(M.alu, [a[0] + ux * p[0], a[1] + uy * p[0], p[1]], [a[0] + ux * q[0], a[1] + uy * q[0], q[1]], 0.05, 0.07);
  }
}

// clear height under the roof (for auto-crouching in the attic); Infinity elsewhere
export function ceilingAt(x, y, feet) {
  // the pantry under the ground-floor stairs, and the approach to its low door
  if (feet < 0.5 && x > 4.02 && x < 6.05 && y > 4.45 && y < 6.35) {
    if (x >= 5.2) return (9 * L1) / 17 - 0.2;                                  // under the landing
    if (y < 5.45) return (8 * L1) / 17 - 0.2 - ((5.2 - x) / 0.27) * (L1 / 17); // under the first flight
    return 1.38;                                                               // door height
  }
  if (feet < L2 - 0.6) return Infinity;
  if (y < -0.5 || x < -1.1 || x > 6.9) return Infinity;
  if (y > (x < 2.4 ? 8.4 : 6.62)) return Infinity;
  return roofUnder(y) - 0.14 - feet;
}
