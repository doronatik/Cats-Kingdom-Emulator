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
  const ops = openings.slice().sort((p, q) => p.s0 - q.s0);
  let s = 0;
  ops.forEach((o, i) => {
    piece(s, o.s0, z0, z1, i === 0 ? (m.capA || m.cap) : m.jamb, m.jamb, m.top || null, null);
    if (o.z0 > z0) piece(o.s0, o.s1, z0, o.z0, null, null, m.jamb, null);
    if (o.z1 < z1) piece(o.s0, o.s1, o.z1, z1, null, null, null, m.jamb);
    s = o.s1;
    fit(B, M, a, [ux, uy], rot, t, o);
  });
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
    // dynamic leaf
    const hingeAtEnd = !!o.hingeEnd;
    const hs = hingeAtEnd ? ls1 : ls0;
    const hp = at(hs);
    B.doors.push({
      x: hp[0], y: hp[1], z: o.z0 + 0.005, w: lw - 0.01, h: o.z1 - o.z0 - 0.06,
      a0: hingeAtEnd ? rot + Math.PI : rot, swing: (o.swing || 1) * (hingeAtEnd ? -1 : 1),
      style: o.style || (o.kind === 'entrance' ? 'entrance' : 'interior'),
      cx: at(sc)[0], cy: at(sc)[1],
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
    B.box(Math.min(xn, xb), Math.max(xn, xb), y0, y1, h, h + 0.035, M.wood);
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
    { s0: 1.3, s1: 2.0, z0: 0.95, z1: 2.25, kind: 'window' },
    { s0: 2.35, s1: 3.05, z0: 0.95, z1: 2.25, kind: 'window' },
    { s0: 3.4, s1: 4.1, z0: 0.95, z1: 2.25, kind: 'window' },
  ]);
  W([6.3, 0.2], [6.3, 4.4], 0.2, g0, g1, E, [{ s0: 1.8, s1: 3.6, z0: 0, z1: 2.3, kind: 'slider' }]);
  // stair wall: one piece for all floors, with the two glass-block strips
  W([6.1, 4.4], [6.1, 6.3], 0.2, g0, 7.0, { ...E, capA: int }, [
    { s0: 1.05, s1: 1.45, z0: 2.05, z1: 4.1, kind: 'glassblock' },
    { s0: 1.05, s1: 1.45, z0: 5.0, z1: 6.9, kind: 'glassblock' },
  ]);
  W([5.9, 6.3], [5.9, 9.7], 0.2, g0, g1, { ...E, capA: int }, [{ s0: 1.45, s1: 2.45, z0: 1.05, z1: 2.35, kind: 'window' }]);
  W([5.8, 9.6], [0.2, 9.6], 0.2, g0, g1, E);
  W([0.1, 9.7], [0.1, 2.7], 0.2, g0, g1, E, [
    { s0: 0.3, s1: 1.0, z0: 0.95, z1: 2.25, kind: 'frost' },
    { s0: 3.3, s1: 5.2, z0: 0, z1: 2.3, kind: 'entrance', leaf: 1.0, swing: 1 },
  ]);
  W(dA, dB, 0.2, g0, g1, E, [{ s0: (DL - 2.3) / 2, s1: (DL + 2.3) / 2, z0: 0.95, z1: 2.25, kind: 'window', panes: 3 }]);

  // interior: kitchen / WC partition, WC door wall
  W([1.2, 6.95], [1.2, 9.5], 0.2, 0, g1, I);
  W([0.2, 7.85], [1.1, 7.85], 0.1, 0, g1, I, [{ s0: 0.05, s1: 0.85, z0: 0, z1: 2.1, kind: 'door', swing: -1 }]);
  // WC wall tiles (wainscot) + floor
  B.box(0.2, 1.1, 7.9, 9.5, 0, 0.006, M.bathTile, { bottom: false });

  // ---- stairs ground -> first
  const TR = 0.27;
  const r1 = L1 / 17, r2 = (L2 - L1) / 17;
  const XL = 5.2; // landing edge
  const xStartL = XL - 7 * TR; // 3.31
  const xTopU = XL - 8 * TR; // 3.04
  const hLand1 = 8 * r1, hLand2 = L1 + 8 * r2;
  // lower flight (south half, rising east), solid below
  flight(B, M, xStartL, 1, 5.4, 6.3, 0, 8, r1, TR, 0);
  // landing 1 (solid)
  B.box(XL, 6.0, 4.5, 6.3, 0, hLand1, M.paint, { top: false });
  B.box(XL - 0.025, 6.0, 4.5, 6.3, hLand1, hLand1 + 0.035, M.wood);
  B.floor(XL, 6.05, 4.45, 6.35, hLand1 + 0.035);
  // upper flight (north half, rising west)
  flight(B, M, XL, -1, 4.5, 5.3, hLand1, 9, r1, TR);
  // enclosure under the upper flight (storage): north wall with glass guard above, west end wall
  {
    const a = [xTopU, 4.45], b = [6.0, 4.45];
    const sL = XL - xTopU; // 2.16
    const sCut = sL * (L1 - g1) / (L1 - hLand1);
    B.panel(a, b, 0.1, [[0, 0], [6.0 - xTopU, 0], [6.0 - xTopU, hLand1], [sL, hLand1], [sCut, g1], [0, g1]], I);
    const gTop = hLand1 + 0.95;
    const sG = sL - ((g1 - gTop) / (L1 - hLand1)) * sL;
    B.panel(a, b, 0.012, [[6.0 - xTopU, hLand1], [6.0 - xTopU, gTop], [sL, gTop], [sG, g1], [sCut, g1], [sL, hLand1]], M.glass);
    B.beam(M.steel, [6.0, 4.45, gTop], [XL, 4.45, gTop], 0.04, 0.04);
    B.beam(M.steel, [XL, 4.45, gTop], [xTopU + sG, 4.45, g1], 0.04, 0.04);
    B.collide(xTopU, 6.0, 4.4, 4.5, 0, g1, true);
    // west end
    B.box(xTopU, xTopU + 0.1, 4.5, 5.3, 0, g1, I);
    B.collide(xTopU, xTopU + 0.1, 4.4, 5.35, 0, g1, true);
  }
  // spine wall between the flights, from the ground to the guard of the attic flight
  B.panel([xTopU, 5.35], [XL, 5.35], 0.1, [[0, 0], [XL - xTopU, 0], [XL - xTopU, hLand2 + 0.95], [0, L2 + 0.95]], I);
  for (let i = 0; i < 8; i++) {
    const xa = xTopU + i * TR;
    B.collide(xa, xa + TR, 5.3, 5.4, 0, L2 + 0.95 - (i * TR / 2.16) * (L2 - hLand2), true);
  }
  // kitchen side: solid guard rising with the lower flight, full wall beside the landing
  B.panel([xStartL, 6.35], [5.8, 6.35], 0.1, [[0, 0], [5.8 - xStartL, 0], [5.8 - xStartL, g1], [XL - xStartL, g1], [XL - xStartL, hLand1 + 0.95], [0, r1 + 0.95]], I);
  for (let i = 0; i < 7; i++) {
    const xa = xStartL + i * TR;
    B.collide(xa, xa + TR, 6.3, 6.4, 0, r1 * (i + 1) + 0.95, true);
  }
  B.collide(XL, 5.8, 6.3, 6.4, 0, g1, true);
  // handrails on the spine
  B.beam(M.woodDark, [xStartL, 5.44, r1 + 0.9], [XL, 5.44, hLand1 + 0.9], 0.045, 0.045);
  B.beam(M.woodDark, [XL, 5.26, hLand1 + 0.9], [xTopU, 5.26, L1 + 0.9], 0.045, 0.045);

  // ---- stairs first -> attic (same footprint, stacked)
  flight(B, M, xStartL, 1, 5.4, 6.3, L1, 8, r2, TR);
  B.box(XL, 6.0, 4.5, 6.3, hLand2 - 0.2, hLand2, M.paint, { top: false });
  B.box(XL - 0.025, 6.0, 4.5, 6.3, hLand2, hLand2 + 0.035, M.wood);
  B.floor(XL, 6.05, 4.45, 6.35, hLand2 + 0.035);
  flight(B, M, XL, -1, 4.5, 5.3, hLand2, 9, r2, TR);
  B.beam(M.woodDark, [xStartL, 5.44, L1 + r2 + 0.9], [XL, 5.44, hLand2 + 0.9], 0.045, 0.045);
  B.beam(M.woodDark, [XL, 5.26, hLand2 + 0.9], [xTopU, 5.26, L2 + 0.9], 0.045, 0.045);

  const hole = [[xTopU, 4.5], [6.0, 4.5], [6.0, 6.3], [xStartL, 6.3], [xStartL, 5.35], [xTopU, 5.35]];

  // =========================================================== FIRST FLOOR
  const f0 = L1 - SLAB, f1 = L2 - SLAB; // 2.85 .. 5.80
  const out1 = [[1.7, 0], [6.4, 0], [6.4, 4.4], [6.2, 4.4], [6.2, 6.3], [6.0, 6.3], [6.0, 9.7], [-1.0, 9.7], [-1.0, 6.2], [-0.6, 6.2], [-0.6, 4.2], [0, 4.2], [0, 2.7]];
  B.prism(out1, f0, L1, { top: M.parquet, bottom: M.ceiling, side: null }, [hole]);
  B.floor(-1.0, xTopU, 0, 9.7, L1);
  B.floor(xTopU, 6.4, 0, 4.5, L1);
  B.floor(xTopU, xStartL, 5.35, 6.3, L1);
  B.floor(xTopU, 6.4, 6.3, 9.7, L1);

  const wz = (sill, h) => ({ z0: L1 + sill, z1: L1 + sill + h });
  W([1.7, 0.1], [6.4, 0.1], 0.2, f0, f1, E, [
    { s0: 0.15, s1: 0.95, z0: L1, z1: L1 + 2.1, kind: 'door', frame: M.alu, style: 'glass', swing: 1 },
    { s0: 2.15, s1: 3.15, ...wz(1.0, 1.3), kind: 'window' },
  ]);
  W([6.3, 0.2], [6.3, 4.4], 0.2, f0, f1, E, [{ s0: 2.4, s1: 3.4, ...wz(1.0, 1.3), kind: 'window' }]);
  W([5.85, 6.3], [5.85, 9.7], 0.3, f0, f1, { ...E, capA: int, plus: M.paintWarm }, [{ s0: 1.4, s1: 2.4, ...wz(1.0, 1.0), kind: 'window', panes: 1, frame: M.steel }]);
  W([5.7, 9.6], [-0.8, 9.6], 0.2, f0, f1, E);
  W([-0.9, 9.7], [-0.9, 6.2], 0.2, f0, f1, E, [
    { s0: 0.85, s1: 1.55, ...wz(1.0, 1.3), kind: 'window' },
    { s0: 1.6, s1: 2.3, ...wz(1.0, 1.3), kind: 'window' },
  ]);
  W([-0.8, 6.3], [-0.6, 6.3], 0.2, f0, f1, E);
  W([-0.5, 6.2], [-0.5, 4.2], 0.2, f0, f1, E, [{ s0: 0.55, s1: 1.1, ...wz(0.75, 1.75), kind: 'window', panes: 1 }]);
  W([-0.4, 4.3], [0.2, 4.3], 0.2, f0, f1, { ...E, capB: M.wallTile });
  W([0.1, 4.2], [0.1, 2.7], 0.2, f0, f1, { ...E, plus: M.wallTile }, [{ s0: 0.3, s1: 1.0, ...wz(1.15, 1.15), kind: 'frost' }]);
  W(dA, dB, 0.2, f0, f1, { ...E, plus: M.wallTile }, [{ s0: 1.0, s1: 1.8, ...wz(1.05, 1.15), kind: 'frost' }]);

  const TI = { plus: M.wallTile, minus: int, cap: int, jamb: int };
  const IT = { plus: int, minus: M.wallTile, cap: int, jamb: int };
  const TT = { plus: M.wallTile, minus: M.wallTile, cap: M.wallTile, jamb: int };
  const d21 = { z0: L1, z1: L1 + 2.1, kind: 'door' };
  // parents' room
  W([2.75, 0.2], [2.75, 4.4], 0.1, L1, f1, TI); // plus = west (laundry/bath side)
  W([3.7, 4.4], [6.2, 4.4], 0.2, L1, f1, I);
  W([3.65, 3.8], [3.65, 4.5], 0.1, L1, f1, I);
  W([2.8, 3.75], [3.7, 3.75], 0.1, L1, f1, I, [{ s0: 0.0, s1: 0.8, ...d21, swing: -1, hingeEnd: true }]);
  // bathroom north (to laundry) and south (to hall)
  W([0.5, 2.15], [2.7, 2.15], 0.1, L1, f1, TT, [{ s0: 0.4, s1: 1.2, ...d21, swing: -1 }]);
  W([0.2, 4.35], [2.7, 4.35], 0.1, L1, f1, IT, [{ s0: 0.8, s1: 1.6, ...d21, swing: -1 }]);
  // bedroom north wall, mamad walls
  W([-0.6, 6.3], [2.3, 6.3], 0.2, L1, f1, { plus: M.paintBlue, minus: int, cap: int, jamb: int }, [{ s0: 2.05, s1: 2.85, ...d21, swing: 1, hingeEnd: true }]);
  W([2.4, 6.2], [2.4, 9.5], 0.2, L1, f1, { plus: M.paintBlue, minus: M.paintWarm, cap: int, jamb: int });
  W([2.5, 6.4], [5.7, 6.4], 0.2, L1, f1, { plus: M.paintWarm, minus: int, cap: int, jamb: int }, [{ s0: 0.05, s1: 0.85, ...d21, swing: -1, style: 'steel' }]);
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
  B.prism(outA, a0, L2, { top: M.parquet, bottom: M.ceiling, side: null }, [hole]);
  B.floor(-0.6, xTopU, 0, 6.5, L2);
  B.floor(xTopU, 6.4, 0, 4.5, L2);
  B.floor(-0.6, 2.3, 6.5, 7.9, L2);
  B.floor(xTopU, xStartL, 5.35, 6.3, L2);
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
  B.doors.push({ x: 3.35, y: 6.4, z: L2 + 0.005, w: 0.79, h: 1.6, a0: Math.PI, swing: 1, style: 'glass', cx: 2.95, cy: 6.4 });
  B.box(2.55, 3.35, 6.3, 6.5, L2 + 1.62, U(6.5) - 0.02, ext);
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
  // its west wall, with the door just to the right of the top of the stairs (y 3.45 .. 4.25)
  const cdY0 = 3.45, cdY1 = 4.25, cdH = 2.0;
  B.panel([2.75, 0.2], [2.75, 4.4], 0.1, [[0, L2], [cdY0 - 0.2, L2], [cdY0 - 0.2, L2 + cdH], [cdY1 - 0.2, L2 + cdH], [cdY1 - 0.2, L2], [4.2, L2], [4.2, U(4.4)], [3.8, U(4.0)], [0, U(0.2)]], { plus: int, minus: int, edge: int });
  B.collide(2.7, 2.8, 0.2, cdY0, L2, 9.2, true);
  B.collide(2.7, 2.8, cdY1, 4.4, L2, 9.2, true);
  B.collide(2.7, 2.8, cdY0, cdY1, L2 + cdH, 9.2, true);
  B.box(2.68, 2.82, cdY0 - 0.045, cdY0, L2, L2 + cdH + 0.045, M.white);
  B.box(2.68, 2.82, cdY1, cdY1 + 0.045, L2, L2 + cdH + 0.045, M.white);
  B.box(2.68, 2.82, cdY0, cdY1, L2 + cdH, L2 + cdH + 0.045, M.white);
  B.doors.push({ x: 2.75, y: cdY0 + 0.005, z: L2 + 0.005, w: cdY1 - cdY0 - 0.01, h: cdH - 0.01, a0: Math.PI / 2, swing: -1, style: 'interior', cx: 2.75, cy: (cdY0 + cdY1) / 2 });
  W([2.8, 4.4], [6.2, 4.4], 0.2, L2, U(4.5), I);
  // guard at the open side of the stair hole
  B.box(xStartL - 0.1, xStartL, 5.4, 6.3, L2, L2 + 0.95, int);
  B.collide(xStartL - 0.1, xStartL, 5.35, 6.3, L2, L2 + 0.95, true);
  // low-headroom limits under the roof slopes (keep the walker where H > 1.25)
  B.collide(-0.6, 2.8, 0.2, 0.75, L2, 9, false);
  B.collide(2.8, 6.2, 0.2, 0.75, L2, 9, false);
  B.collide(-0.6, 2.3, 7.2, 7.7, L2, 9, false);

  // =========================================================== ROOF  (1) clay tiles, grey-blue, 52%
  const nPoly = [[1.42, -0.5], [6.9, -0.5], [6.9, 4.0], [-1.1, 4.0], [-1.1, 3.7], [-0.5, 3.7], [-0.5, 2.55]];
  const sPoly = [[6.9, 4.0], [6.9, 6.62], [2.4, 6.62], [2.4, 8.4], [-1.1, 8.4], [-1.1, 4.0]];
  const roofPart = (poly, nSign) => {
    const contour = poly.map((p) => new THREE.Vector2(p[0], p[1]));
    if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    const n = new THREE.Vector3(0, 1, nSign * 0.52).normalize();
    const nb = n.clone().negate();
    for (const t of tris) {
      const pts = t.map((i) => contour[i]);
      B.polyAuto(M.roof, pts.map((p) => P(p.x, p.y, roofTop(p.y))), n);
      B.polyAuto(M.woodLight, pts.map((p) => P(p.x, p.y, roofTop(p.y) - 0.2)), nb);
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
  // exposed rafters under the roof
  for (let x = -0.9; x < 6.9; x += 0.8) {
    const yN = x < -0.5 ? 3.7 : x < 1.42 ? 2.55 - (x + 0.5) * (3.05 / 1.92) : -0.5;
    const yS = x < 2.4 ? 8.4 : 6.62;
    B.beam(M.wood, [x, yN, roofTop(yN) - 0.27], [x, RIDGE_Y, roofTop(RIDGE_Y) - 0.27], 0.07, 0.14);
    B.beam(M.wood, [x, RIDGE_Y, roofTop(RIDGE_Y) - 0.27], [x, yS, roofTop(yS) - 0.27], 0.07, 0.14);
  }
  B.beam(M.wood, [-1.1, RIDGE_Y, 8.82], [6.9, RIDGE_Y, 8.82], 0.1, 0.2);
  // solar collectors on the south slope + pipes
  for (const x of [4.0, 5.15]) {
    const g = new THREE.BoxGeometry(1.0, 0.07, 1.9);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.atan(0.52));
    B.mesh(M.solar, g, new THREE.Matrix4().compose(P(x + 0.5, 5.6, roofTop(5.6) + 0.09), q, new THREE.Vector3(1, 1, 1)));
    const g2 = new THREE.BoxGeometry(1.06, 0.05, 1.96);
    B.mesh(M.aluWhite, g2, new THREE.Matrix4().compose(P(x + 0.5, 5.6, roofTop(5.6) + 0.06), q, new THREE.Vector3(1, 1, 1)));
  }

  // ---- rooms (for the HUD label + minimap) and ceiling lamps
  const room = (name, x0, x1, y0, y1, z) => B.rooms.push({ name, x0, x1, y0, y1, z0: z - 0.4, z1: z + 2.0 });
  room('סלון', 2.4, 6.4, 0, 4.4, 0);
  room('פינת אוכל', 0, 2.4, 0, 4.4, 0);
  room('מבואת כניסה', 0, 3.3, 4.4, 6.95, 0);
  room('שירותי אורחים', 0.2, 1.1, 7.9, 9.5, 0);
  room('מבואת שירותים', 0.2, 1.1, 6.95, 7.9, 0);
  room('מטבח', 1.3, 6.0, 6.3, 9.7, 0);
  room('חדר מדרגות', 3.04, 6.2, 4.4, 6.3, 0);
  room('חדר מדרגות', 3.04, 6.2, 4.4, 6.3, 1.5);
  room('חדר מדרגות', 3.04, 6.2, 4.4, 6.3, 4.4);
  room('חדר הורים', 2.8, 6.4, 0, 4.4, L1);
  room('חדר כביסה', 0, 2.7, 0, 2.15, L1);
  room('מסתור כביסה', 1.7, 3.65, -0.7, 0, L1);
  room('חדר רחצה', 0, 2.7, 2.15, 4.35, L1);
  room('פינת מחשב', -0.6, 3.04, 4.35, 6.3, L1);
  room('חדר שינה', -1.0, 2.3, 6.3, 9.7, L1);
  room('ממ"ד', 2.5, 6.0, 6.4, 9.7, L1);
  room('חלל ללא שימוש', 2.8, 6.4, 0, 4.4, L2);
  room('עליית גג', -0.6, 3.31, 0, 7.9, L2);
  room('מרפסת גג', 2.5, 6.0, 6.5, 9.7, L2 - 0.1);

  const lamp = (x, y, z, power = 1, kind = 'spot') => B.lamps.push({ x, y, z, power, kind });
  lamp(4.4, 2.2, g1, 1.1, 'pendant'); lamp(1.3, 2.6, g1, 0.9, 'dining'); lamp(1.7, 5.4, g1, 0.8); lamp(3.6, 8.0, g1, 1.1); lamp(0.65, 8.7, g1, 0.5);
  lamp(4.5, 2.2, f1, 1.0, 'pendant'); lamp(1.5, 3.3, f1, 0.7); lamp(1.9, 1.1, f1, 0.5); lamp(1.3, 5.3, f1, 0.8); lamp(0.75, 7.9, f1, 0.9, 'pendant'); lamp(4.1, 8.0, f1, 0.9);
  lamp(4.6, 5.35, f1, 0.6);
 lamp(4.5, 3.4, 8.6, 0.7, 'spot');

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
  if (feet < L2 - 0.6) return Infinity;
  if (y < -0.5 || x < -1.1 || x > 6.9) return Infinity;
  if (y > (x < 2.4 ? 8.4 : 6.62)) return Infinity;
  return roofUnder(y) - 0.14 - feet;
}
