// Geometry accumulator: everything static is merged into one mesh per material.
// Plan coordinates: x = east, y = south (metres, origin = NW corner of the house
// bounding box), z = height above the ground-floor level (+-0.00 = 45.20).
// three.js coordinates: (x, z, y).
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

export const P = (x, y, z) => new THREE.Vector3(x, z, y);

export class Builder {
  constructor() {
    this.buckets = new Map(); // material -> arrays
    this.colliders = []; // {cx,cy,hx,hy,c,s,z0,z1,wall}
    this.floors = []; // {x0,x1,y0,y1,h, poly?}
  }

  bucket(mat) {
    let b = this.buckets.get(mat);
    if (!b) {
      b = { pos: [], nor: [], uv: [], idx: [] };
      this.buckets.set(mat, b);
    }
    return b;
  }

  // Quad given in three.js coordinates, counter-clockwise seen from the normal side.
  quad(mat, a, b, c, d) {
    if (!mat) return;
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
    this.poly(mat, [a, b, c, d], n);
  }

  // Convex polygon fan
  poly(mat, pts, n) {
    if (!mat) return;
    const bk = this.bucket(mat);
    const s = mat.userData.uvScale || 1;
    let t;
    if (Math.abs(n.y) > 0.9) t = new THREE.Vector3(1, 0, 0);
    else t = new THREE.Vector3().crossVectors(UP, n).normalize();
    const bt = new THREE.Vector3().crossVectors(n, t);
    const base = bk.pos.length / 3;
    for (const p of pts) {
      bk.pos.push(p.x, p.y, p.z);
      bk.nor.push(n.x, n.y, n.z);
      bk.uv.push(p.dot(t) / s, p.dot(bt) / s);
    }
    for (let i = 1; i < pts.length - 1; i++) bk.idx.push(base, base + i, base + i + 1);
  }

  // Oriented box. Centre (plan cx,cy), size along local x (len), local across (thick), z0..z1,
  // rot = plan angle of local x axis (radians, atan2(dy,dx)).
  // mats: single material or {px,nx,top,bottom,plus,minus} where plus = side (-dy,dx).
  obox(cx, cy, len, thick, z0, z1, rot, mats, faces) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const hx = len / 2, hy = thick / 2;
    const corner = (lx, ly, z) => P(cx + lx * c - ly * s, cy + lx * s + ly * c, z);
    const m = mats.isMaterial ? { px: mats, nx: mats, top: mats, bottom: mats, plus: mats, minus: mats } : mats;
    const f = faces || {};
    // plus side: local +y
    const A = corner(-hx, -hy, z0), B = corner(hx, -hy, z0), C = corner(hx, hy, z0), D = corner(-hx, hy, z0);
    const A1 = corner(-hx, -hy, z1), B1 = corner(hx, -hy, z1), C1 = corner(hx, hy, z1), D1 = corner(-hx, hy, z1);
    if (f.plus !== false) this.quad(m.plus, D, C, C1, D1);
    if (f.minus !== false) this.quad(m.minus, B, A, A1, B1);
    if (f.px !== false) this.quad(m.px, C, B, B1, C1);
    if (f.nx !== false) this.quad(m.nx, A, D, D1, A1);
    if (f.top !== false) this.quad(m.top, A1, D1, C1, B1);
    if (f.bottom !== false) this.quad(m.bottom, A, B, C, D);
  }

  // Axis aligned box from extents.
  box(x0, x1, y0, y1, z0, z1, mats, faces) {
    this.obox((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), z0, z1, 0, mats, faces);
  }

  // Box + collider
  solid(x0, x1, y0, y1, z0, z1, mats, faces) {
    this.box(x0, x1, y0, y1, z0, z1, mats, faces);
    this.collide(x0, x1, y0, y1, z0, z1);
  }

  collide(x0, x1, y0, y1, z0, z1, wall = false) {
    this.colliders.push({
      cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, hx: Math.abs(x1 - x0) / 2, hy: Math.abs(y1 - y0) / 2,
      c: 1, s: 0, z0, z1, wall,
    });
  }

  collideO(cx, cy, len, thick, z0, z1, rot, wall = false) {
    this.colliders.push({ cx, cy, hx: len / 2, hy: thick / 2, c: Math.cos(rot), s: Math.sin(rot), z0, z1, wall });
  }

  floor(x0, x1, y0, y1, h, extra) {
    this.floors.push(Object.assign({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), h }, extra));
  }

  // Extruded plan polygon (array of [x,y]), optional holes; z0..z1.
  prism(pts, z0, z1, mats, holes = []) {
    const m = mats.isMaterial ? { side: mats, top: mats, bottom: mats } : mats;
    const contour = pts.map((p) => new THREE.Vector2(p[0], p[1]));
    const hs = holes.map((h) => h.map((p) => new THREE.Vector2(p[0], p[1])));
    // triangulateShape wants contour CW/CCW consistent; normalise
    if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
    hs.forEach((h) => { if (!THREE.ShapeUtils.isClockWise(h)) h.reverse(); });
    const tris = THREE.ShapeUtils.triangulateShape(contour, hs);
    const all = contour.concat(...hs);
    const up = new THREE.Vector3(0, 1, 0), down = new THREE.Vector3(0, -1, 0);
    for (const t of tris) {
      const a = all[t[0]], b = all[t[1]], c = all[t[2]];
      // In plan (x, y south) CCW in 2D math sense becomes CW when seen from above in three (z = y).
      if (m.top) this.polyAuto(m.top, [P(a.x, a.y, z1), P(c.x, c.y, z1), P(b.x, b.y, z1)], up);
      if (m.bottom) this.polyAuto(m.bottom, [P(a.x, a.y, z0), P(b.x, b.y, z0), P(c.x, c.y, z0)], down);
    }
    if (m.side) {
      const ring = (r, flip) => {
        for (let i = 0; i < r.length; i++) {
          let a = r[i], b = r[(i + 1) % r.length];
          if (flip) [a, b] = [b, a];
          this.quad(m.side, P(b.x, b.y, z0), P(a.x, a.y, z0), P(a.x, a.y, z1), P(b.x, b.y, z1));
        }
      };
      ring(contour, false);
      hs.forEach((h) => ring(h, false));
    }
  }

  // Vertical panel defined by an elevation polygon: wall runs from plan point a to b (centreline),
  // poly = [[s, z], ...] (s = distance along a->b), thickness t. Used for sloped-top walls.
  panel(a, b, t, poly, mats, holes = []) {
    const m = mats.isMaterial ? { plus: mats, minus: mats, edge: mats } : mats;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux; // plus side
    const contour = poly.map((p) => new THREE.Vector2(p[0], p[1]));
    if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
    const hs = holes.map((h) => { const r = h.map((p) => new THREE.Vector2(p[0], p[1])); if (!THREE.ShapeUtils.isClockWise(r)) r.reverse(); return r; });
    const tris = THREE.ShapeUtils.triangulateShape(contour, hs);
    const allPts = contour.concat(...hs);
    const pt = (v, off) => P(a[0] + ux * v.x + nx * off, a[1] + uy * v.x + ny * off, v.y);
    const nPlus = new THREE.Vector3(nx, 0, ny), nMinus = new THREE.Vector3(-nx, 0, -ny);
    for (const tr of tris) {
      const A = allPts[tr[0]], B = allPts[tr[1]], C = allPts[tr[2]];
      if (m.plus) this.polyAuto(m.plus, [pt(A, t / 2), pt(B, t / 2), pt(C, t / 2)], nPlus);
      if (m.minus) this.polyAuto(m.minus, [pt(A, -t / 2), pt(B, -t / 2), pt(C, -t / 2)], nMinus);
    }
    if (m.edge) {
      for (const ring of [contour, ...hs]) for (let i = 0; i < ring.length; i++) {
        const A = ring[i], B = ring[(i + 1) % ring.length];
        const q = [pt(A, -t / 2), pt(B, -t / 2), pt(B, t / 2), pt(A, t / 2)];
        const n = new THREE.Vector3().subVectors(q[1], q[0]).cross(new THREE.Vector3().subVectors(q[3], q[0])).normalize();
        // make the normal point away from the polygon interior
        const mid = new THREE.Vector2((A.x + B.x) / 2, (A.y + B.y) / 2);
        const e = new THREE.Vector2(B.x - A.x, B.y - A.y);
        const out2 = new THREE.Vector2(e.y, -e.x); // outward for CCW contour
        const out3 = new THREE.Vector3(ux * out2.x, out2.y, uy * out2.x);
        if (n.dot(out3) < 0) { q.reverse(); n.negate(); }
        this.poly(m.edge, q, n);
        void mid;
      }
    }
  }

  // Flat quad with its own 0..1 UVs (a,b,c,d counter-clockwise seen from the front).
  plane(mat, a, b, c, d) {
    const bk = this.bucket(mat);
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
    const base = bk.pos.length / 3;
    const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    [a, b, c, d].forEach((p, i) => {
      bk.pos.push(p.x, p.y, p.z);
      bk.nor.push(n.x, n.y, n.z);
      bk.uv.push(uv[i][0], uv[i][1]);
    });
    bk.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  // Horizontal rectangle (facing up) with own UVs, e.g. rugs.
  rug(mat, x0, x1, y0, y1, z) {
    this.plane(mat, P(x0, y1, z), P(x1, y1, z), P(x1, y0, z), P(x0, y0, z));
  }

  // Picture on a wall: centre (x,y,z), width w, height h, facing plan direction (nx,ny).
  picture(mat, x, y, z, w, h, nx, ny) {
    const tx = -ny, ty = nx; // tangent so that (t, up, n) is right handed in three coords
    const a = P(x - tx * w / 2, y - ty * w / 2, z - h / 2), b = P(x + tx * w / 2, y + ty * w / 2, z - h / 2);
    const c = P(x + tx * w / 2, y + ty * w / 2, z + h / 2), d = P(x - tx * w / 2, y - ty * w / 2, z + h / 2);
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a));
    if (n.x * nx + n.z * ny < 0) this.plane(mat, b, a, d, c); else this.plane(mat, a, b, c, d);
  }

  // polygon with winding fixed to match the wanted normal
  polyAuto(mat, pts, n) {
    const c = new THREE.Vector3().subVectors(pts[1], pts[0]).cross(new THREE.Vector3().subVectors(pts[2], pts[0]));
    if (c.dot(n) < 0) pts = pts.slice().reverse();
    this.poly(mat, pts, n);
  }

  // Arbitrary three geometry placed with a matrix (keeps its own UVs unless worldUV).
  mesh(mat, geometry, matrix, worldUV = false) {
    const bk = this.bucket(mat);
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    const nm = new THREE.Matrix3().getNormalMatrix(matrix);
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    const base = bk.pos.length / 3;
    const s = mat.userData.uvScale || 1;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(matrix);
      n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      bk.pos.push(v.x, v.y, v.z);
      bk.nor.push(n.x, n.y, n.z);
      if (worldUV || !uv) {
        let t;
        if (Math.abs(n.y) > 0.9) t = new THREE.Vector3(1, 0, 0);
        else t = new THREE.Vector3().crossVectors(UP, n).normalize();
        const bt = new THREE.Vector3().crossVectors(n, t);
        bk.uv.push(v.dot(t) / s, v.dot(bt) / s);
      } else bk.uv.push(uv.getX(i), uv.getY(i));
      bk.idx.push(base + i);
    }
    if (g !== geometry) g.dispose();
  }

  // Raw triangles (three.js coordinates) with explicit normals and uvs.
  raw(mat, pos, nor, uv) {
    const bk = this.bucket(mat);
    const base = bk.pos.length / 3;
    for (let i = 0; i < pos.length; i++) { bk.pos.push(pos[i]); bk.nor.push(nor[i]); }
    for (let i = 0; i < uv.length; i++) bk.uv.push(uv[i]);
    for (let i = 0; i < pos.length / 3; i++) bk.idx.push(base + i);
  }

  // Convenience: place a geometry at plan position with yaw (plan angle) and scale.
  put(mat, geometry, x, y, z, yaw = 0, sx = 1, sy = 1, sz = 1, worldUV = false) {
    const m = new THREE.Matrix4().compose(
      P(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(UP, -yaw),
      new THREE.Vector3(sx, sy, sz),
    );
    this.mesh(mat, geometry, m, worldUV);
  }

  cyl(mat, x, y, z0, z1, r, seg = 16, rTop) {
    const g = new THREE.CylinderGeometry(rTop ?? r, r, z1 - z0, seg);
    this.put(mat, g, x, y, (z0 + z1) / 2);
    g.dispose();
  }

  // Beam between two 3D points (plan coords [x,y,z]) with rectangular section w x h.
  beam(mat, a, b, w, h) {
    const A = P(a[0], a[1], a[2]), B = P(b[0], b[1], b[2]);
    const len = A.distanceTo(B);
    const g = new THREE.BoxGeometry(w, h, len);
    const m = new THREE.Matrix4();
    const mid = A.clone().add(B).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), B.clone().sub(A).normalize());
    // keep the section upright for (mostly) horizontal beams
    const dir = B.clone().sub(A).normalize();
    if (Math.abs(dir.y) < 0.99) {
      const mm = new THREE.Matrix4().lookAt(A, B, UP);
      q.setFromRotationMatrix(mm);
    }
    m.compose(mid, q, new THREE.Vector3(1, 1, 1));
    this.mesh(mat, g, m, true);
    g.dispose();
  }

  build(scene) {
    const meshes = [];
    for (const [mat, bk] of this.buckets) {
      if (!bk.pos.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(bk.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(bk.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(bk.uv, 2));
      g.setIndex(bk.idx);
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, mat);
      const ud = mat.userData;
      mesh.castShadow = ud.cast !== false;
      mesh.receiveShadow = ud.receive !== false;
      if (ud.renderOrder) mesh.renderOrder = ud.renderOrder;
      scene.add(mesh);
      meshes.push(mesh);
    }
    return meshes;
  }
}
