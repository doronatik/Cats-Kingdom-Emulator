// First-person walker: circle-vs-box collisions in plan, floors as height rectangles
// (stairs are just small rectangles), gravity and automatic stepping.
export class Player {
  constructor(colliders, floors, ceilingAt) {
    this.colliders = colliders;
    this.floors = floors;
    this.ceilingAt = ceilingAt;
    this.x = 0; this.y = 0; this.feet = 0;
    this.yaw = 0; this.pitch = 0;
    this.eye = 1.62; this.vz = 0;
    this.radius = 0.24;
    this.bob = 0; this.moving = 0;
  }

  place(x, y, feet, yawDeg, pitchDeg = 0) {
    this.x = x; this.y = y; this.feet = feet; this.vz = 0;
    this.yaw = (yawDeg * Math.PI) / 180; this.pitch = (pitchDeg * Math.PI) / 180;
  }

  floorAt(x, y, feet) {
    let best = -Infinity;
    const lim = feet + 0.32;
    for (const f of this.floors) {
      if (x < f.x0 || x > f.x1 || y < f.y0 || y > f.y1) continue;
      if (f.h <= lim && f.h > best) best = f.h;
    }
    return best;
  }

  resolve() {
    const r = this.radius;
    // where the ceiling is low the walker ducks, and so passes under what a ducked head clears
    const lo = this.feet + 0.33, hi = this.feet + Math.min(1.55, this.ceilingAt(this.x, this.y, this.feet) - 0.06);
    for (let it = 0; it < 3; it++) {
      let hit = false;
      for (const c of this.colliders) {
        if (c.z1 <= lo || c.z0 >= hi) continue;
        const dx = this.x - c.cx, dy = this.y - c.cy;
        if (Math.abs(dx) > c.hx + c.hy + r + 0.01 || Math.abs(dy) > c.hx + c.hy + r + 0.01) continue;
        const lx = dx * c.c + dy * c.s, ly = -dx * c.s + dy * c.c;
        const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qy = Math.max(-c.hy, Math.min(c.hy, ly));
        let ox = lx - qx, oy = ly - qy;
        const d2 = ox * ox + oy * oy;
        if (d2 >= r * r) continue;
        let px, py;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2), k = (r - d) / d;
          px = ox * k; py = oy * k;
        } else {
          // centre is inside the box: leave through the nearest face
          const ex = c.hx - Math.abs(lx), ey = c.hy - Math.abs(ly);
          if (ex < ey) { px = (lx < 0 ? -1 : 1) * (ex + r); py = 0; } else { px = 0; py = (ly < 0 ? -1 : 1) * (ey + r); }
        }
        this.x += px * c.c - py * c.s;
        this.y += px * c.s + py * c.c;
        hit = true;
      }
      if (!hit) break;
    }
  }

  update(dt, fwd, strafe, run) {
    const speed = run ? 4.2 : 2.3;
    let len = Math.hypot(fwd, strafe);
    if (len > 1) { fwd /= len; strafe /= len; len = 1; }
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    // forward = (-sin, -cos) in plan (x east, y south); right = (cos, -sin)
    let mx = (-sy * fwd + cy * strafe) * speed * dt;
    let my = (-cy * fwd - sy * strafe) * speed * dt;
    const dist = Math.hypot(mx, my);
    const steps = Math.max(1, Math.ceil(dist / 0.08));
    for (let i = 0; i < steps; i++) {
      this.x += mx / steps; this.y += my / steps;
      this.resolve();
      const fl = this.floorAt(this.x, this.y, this.feet);
      if (fl > this.feet) this.feet = Math.min(fl, this.feet + 0.35);
    }
    // vertical
    const fl = this.floorAt(this.x, this.y, this.feet);
    if (fl > -1e9) {
      if (this.feet > fl + 0.001) {
        const drop = this.feet - fl;
        if (drop < 0.3) { this.feet = Math.max(fl, this.feet - Math.max(2.2 * dt, drop * 12 * dt)); this.vz = 0; }
        else { this.vz -= 9.8 * dt; this.feet = Math.max(fl, this.feet + this.vz * dt); if (this.feet === fl) this.vz = 0; }
      } else { this.feet = fl; this.vz = 0; }
    }
    // eye height (auto crouch under the roof slopes) + gentle head bob
    const ceil = this.ceilingAt(this.x, this.y, this.feet);
    const target = Math.max(0.95, Math.min(1.62, ceil - 0.12));
    this.eye += (target - this.eye) * Math.min(1, dt * 8);
    this.moving += ((len > 0.05 ? 1 : 0) - this.moving) * Math.min(1, dt * 8);
    this.bob += dist * (run ? 1.9 : 2.6);
  }

  get eyeZ() { return this.feet + this.eye + Math.sin(this.bob) * 0.022 * this.moving; }
}
