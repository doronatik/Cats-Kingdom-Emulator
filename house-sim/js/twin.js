// The attached southern neighbour: the same house mirrored about the party line (y = 9.7), with its
// own front yard, plus the continuation of the plot boundary to the south and to the east.
import { Builder } from './geo.js';
import { buildHouse } from './house.js';
import { buildSite, fenceRun, ZB, NE, SE, SW } from './site.js';
import { frame, car } from './kit.js';

const MY = 9.7;
const my = (y) => 2 * MY - y;

function copyMirrored(src, dst, remap, keep) {
  for (const [mat, bk] of src.buckets) {
    const m = remap(mat);
    if (!m) continue;
    const pos = [], nor = [], uv = [], P = bk.pos, N = bk.nor, U = bk.uv;
    for (let i = 0; i < bk.idx.length; i += 3) {
      const a = bk.idx[i], b = bk.idx[i + 1], c = bk.idx[i + 2];
      if (keep && !keep((P[a * 3] + P[b * 3] + P[c * 3]) / 3, (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3, (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3)) continue;
      for (const k of [a, c, b]) { // mirrored, so the winding flips
        pos.push(P[k * 3], P[k * 3 + 1], 2 * MY - P[k * 3 + 2]);
        nor.push(N[k * 3], N[k * 3 + 1], -N[k * 3 + 2]);
        uv.push(U[k * 2], U[k * 2 + 1]);
      }
    }
    if (pos.length) dst.raw(m, pos, nor, uv);
  }
}

export function buildTwin(B, M) {
  // ---- the house itself
  const H = new Builder();
  buildHouse(H, M);
  copyMirrored(H, B, (m) => (m === M.glass ? M.glassDark : m === M.solar ? null : m));
  // the doors of the real house are separate moving leaves; here they are simply shut
  for (const d of H.doors) {
    if (d.style !== 'entrance' && d.style !== 'glass') continue;
    const cx = d.x + Math.cos(d.a0) * d.w / 2, cy = my(d.y + Math.sin(d.a0) * d.w / 2);
    B.obox(cx, cy, d.w, 0.045, d.z, d.z + d.h, -d.a0, d.style === 'entrance' ? M.woodDark : M.glassDark);
  }
  B.box(6.28, 6.32, my(3.8), my(2.9), 0.05, 2.25, M.glassDark); // the open half of the sliding door
  B.collide(-1.0, 6.4, MY + 0.02, my(0), -2, 12, true);

  // ---- its front yard: entrance steps + pergola, carport, east pergola (taken from this plot, mirrored)
  const S = new Builder();
  S.doors = []; S.lamps = []; S.rooms = [];
  buildSite(S, M);
  const skip = new Set([M.pavers, M.concrete, M.grass, M.grassFar, M.stone, M.field, M.asphalt, M.sidewalk]);
  copyMirrored(S, B, (m) => (skip.has(m) ? null : m), (x, y, z) => {
    if (y > 9.56) return false;
    if (x > -1.75 && x < 0.3 && y > 2.9 && y <= 6.62) return true;                          // entrance
    if (x > -4.88 && x < 0.3 && y > 6.62) return !(x > -4.7 && x < -0.2 && y > 7.15 && y < 9.15 && z < 0.9); // carport without the car
    return x > 6.35 && x < 8.85 && y > -0.35 && y < 4.95;                                   // east pergola and terrace
  });
  car(frame(B, -2.4, my(8.15), ZB, 0), M, M.carPaint2, 4.3);

  // ---- the plot line continued: street front to the south, the road front to the east
  const S2 = [-6.2, 22.4], SE2 = [9.9, 22.4];
  const at = (t) => [SW[0] + (S2[0] - SW[0]) * t, SW[1] + (S2[1] - SW[1]) * t];
  const gate = (a, b) => { // sliding driveway gate bay
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), rot = Math.atan2(dy, dx), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    B.obox(a[0], a[1], 0.12, 0.12, -1, 1.0, rot, M.alu);
    B.obox(cx, cy, len, 0.05, ZB + 0.05, ZB + 0.13, rot, M.alu);
    B.obox(cx, cy, len, 0.05, 0.86, 0.94, rot, M.alu);
    for (let z = ZB + 0.17; z < 0.84; z += 0.115) B.obox(cx, cy, len - 0.04, 0.02, z, z + 0.085, rot, M.alu);
    B.collideO(cx, cy, len + 0.1, 0.2, -1.5, 1.3, rot, true);
  };
  gate(at(0.012), at(0.26)); gate(at(0.26), at(0.5));
  { const p = at(0.5), q = at(0.6); // pedestrian gate between two stone posts
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy), rot = Math.atan2(dy, dx);
    for (const e of [p, q]) { B.obox(e[0], e[1], 0.3, 0.3, -1, 1.25, rot, M.stone); B.obox(e[0], e[1], 0.36, 0.36, 1.25, 1.31, rot, M.coping); }
    B.obox((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, len - 0.3, 0.04, ZB + 0.06, ZB + 0.12, rot, M.iron);
    B.obox((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, len - 0.3, 0.04, 1.02, 1.08, rot, M.iron);
    for (let s = 0.22; s < len - 0.2; s += 0.11) B.cyl(M.iron, p[0] + (dx / len) * s, p[1] + (dy / len) * s, ZB + 0.1, 1.05, 0.009, 6);
  }
  fenceRun(B, M, at(0.6), S2, 0.9, 1.5);
  fenceRun(B, M, S2, [0, 22.4], 0.25, 1.35, { mat: M.plaster });
  fenceRun(B, M, [0, 22.4], SE2, 1.4, 1.95);
  fenceRun(B, M, SE, SE2, 1.4, 1.95);
  // along the north road, past the corner of this plot
  fenceRun(B, M, NE, [27.5, -3.0], 1.4, 1.95);
  fenceRun(B, M, [27.5, -3.0], [46, -3.0], 1.4, 1.95, { slat: M.aluWhite });
  fenceRun(B, M, [27.5, -3.0], [27.2, 12], 1.4, 1.95);
}
