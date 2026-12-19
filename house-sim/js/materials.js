// Procedural textures + the material library. No external images are used.
import * as THREE from 'three';

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  return c;
}

// tileable value noise
function noiseField(size, cells, seed) {
  const r = rng(seed);
  const g = new Float32Array(cells * cells);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const out = new Float32Array(size * size);
  const sm = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * cells, y0 = Math.floor(fy), ty = sm(fy - y0);
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells, x0 = Math.floor(fx), tx = sm(fx - x0);
      const a = g[(y0 % cells) * cells + (x0 % cells)], b = g[(y0 % cells) * cells + ((x0 + 1) % cells)];
      const c = g[((y0 + 1) % cells) * cells + (x0 % cells)], d = g[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)];
      out[y * size + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    }
  }
  return out;
}

function fbm(size, seed, octaves = [4, 8, 16, 32, 64], gain = 0.55) {
  const out = new Float32Array(size * size);
  let amp = 1, tot = 0;
  octaves.forEach((cells, i) => {
    const n = noiseField(size, cells, seed + i * 101);
    for (let k = 0; k < out.length; k++) out[k] += n[k] * amp;
    tot += amp;
    amp *= gain;
  });
  for (let k = 0; k < out.length; k++) out[k] /= tot;
  return out;
}

// Paint a canvas from a per-pixel function returning [r,g,b] 0..255
function pixels(size, fn) {
  return canvas(size, (ctx) => {
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const c = fn(x, y);
      const i = (y * size + x) * 4;
      img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
}

function tex(c, srgb = true, aniso = 8) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

function noiseTex(size, seed, base, vary, grain = 0.04, octaves) {
  const n = fbm(size, seed, octaves);
  const r = rng(seed + 7);
  const b = hex(base);
  return pixels(size, (x, y) => mul(b, 1 + (n[y * size + x] - 0.5) * vary + (r() - 0.5) * grain));
}
function grayTex(size, seed, octaves, grain = 0.2) {
  const n = fbm(size, seed, octaves);
  const r = rng(seed + 3);
  return pixels(size, (x, y) => { const v = 255 * Math.min(1, Math.max(0, n[y * size + x] + (r() - 0.5) * grain)); return [v, v, v]; });
}

// ---- pattern painters ----
function tilesCanvas(size, n, color, grout, seed, vary = 0.05, bevel = true) {
  const r = rng(seed);
  const nf = fbm(size, seed + 1, [8, 32, 64]);
  const col = canvas(size, (ctx) => {
    const s = size / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = 1 + (r() - 0.5) * vary;
      const c = mul(hex(color), k);
      ctx.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
      ctx.fillRect(i * s, j * s, s, s);
    }
    // soft clouding
    const img = ctx.getImageData(0, 0, size, size);
    for (let k = 0; k < size * size; k++) {
      const f = 1 + (nf[k] - 0.5) * 0.08;
      img.data[k * 4] *= f; img.data[k * 4 + 1] *= f; img.data[k * 4 + 2] *= f;
    }
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle = grout; ctx.lineWidth = Math.max(1.5, size / 256);
    for (let i = 0; i <= n; i++) {
      ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(size, i * s); ctx.stroke();
    }
  });
  const bump = canvas(size, (ctx) => {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
    const s = size / n;
    ctx.strokeStyle = '#000'; ctx.lineWidth = Math.max(2, size / 200);
    for (let i = 0; i <= n; i++) {
      ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(size, i * s); ctx.stroke();
    }
    void bevel;
  });
  return { col, bump };
}

function woodPlanks(size, planks, base, seed, opts = {}) {
  const r = rng(seed);
  const n1 = fbm(size, seed + 5, [2, 4, 8]);
  const b = hex(base);
  const ph = size / planks;
  const offs = [], tone = [];
  for (let i = 0; i < planks; i++) { offs.push(r() * size); tone.push(0.86 + r() * 0.28); }
  const joints = opts.joints ?? 2;
  const col = pixels(size, (x, y) => {
    const pi = Math.floor(y / ph);
    const xx = (x + offs[pi]) % size;
    // stretched grain
    const g = n1[(Math.floor(y * 6) % size) * size + Math.floor(xx)] ;
    const fine = Math.sin((y + g * 40) * 1.7) * 0.5 + 0.5;
    let k = tone[pi] * (0.9 + g * 0.22 - fine * 0.05);
    const yy = y - pi * ph;
    if (yy < 1.2 || yy > ph - 1.2) k *= 0.62;
    const seg = size / joints;
    const jx = xx % seg;
    if (jx < 1.5) k *= 0.6;
    return mul(b, k);
  });
  const bump = pixels(size, (x, y) => {
    const pi = Math.floor(y / ph);
    const yy = y - pi * ph;
    const xx = (x + offs[pi]) % size;
    const seg = size / joints;
    let v = 220;
    if (yy < 2 || yy > ph - 2 || xx % seg < 2) v = 60;
    return [v, v, v];
  });
  return { col, bump };
}

function roofTiles(size, seed) {
  const r = rng(seed);
  const cols = 8, rows = 8;
  const col = canvas(size, (ctx) => {
    ctx.fillStyle = '#4a5560'; ctx.fillRect(0, 0, size, size);
    const w = size / cols, h = size / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const base = mix(hex(0x6c7f90), hex(0x56697a), r());
      const k = 0.85 + r() * 0.3;
      const c = mul(base, k);
      const g = ctx.createLinearGradient(i * w, 0, (i + 1) * w, 0);
      const cs = (m) => `rgb(${(c[0] * m) | 0},${(c[1] * m) | 0},${(c[2] * m) | 0})`;
      g.addColorStop(0, cs(0.55)); g.addColorStop(0.25, cs(1.08)); g.addColorStop(0.6, cs(0.95)); g.addColorStop(1, cs(0.5));
      ctx.fillStyle = g;
      ctx.fillRect(i * w, j * h, w, h);
      const g2 = ctx.createLinearGradient(0, j * h, 0, (j + 1) * h);
      g2.addColorStop(0, 'rgba(0,0,0,0.0)'); g2.addColorStop(0.85, 'rgba(0,0,0,0.05)'); g2.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = g2; ctx.fillRect(i * w, j * h, w, h);
    }
  });
  const bump = canvas(size, (ctx) => {
    const w = size / cols, h = size / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const g = ctx.createLinearGradient(i * w, 0, (i + 1) * w, 0);
      g.addColorStop(0, '#222'); g.addColorStop(0.3, '#fff'); g.addColorStop(0.7, '#ccc'); g.addColorStop(1, '#111');
      ctx.fillStyle = g; ctx.fillRect(i * w, j * h, w, h);
      const g2 = ctx.createLinearGradient(0, j * h, 0, (j + 1) * h);
      g2.addColorStop(0, 'rgba(0,0,0,0.5)'); g2.addColorStop(0.2, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(255,255,255,0.25)');
      ctx.fillStyle = g2; ctx.fillRect(i * w, j * h, w, h);
    }
  });
  return { col, bump };
}

function pavers(size, seed) {
  const r = rng(seed);
  const n = 8;
  const col = canvas(size, (ctx) => {
    ctx.fillStyle = '#6f6a63'; ctx.fillRect(0, 0, size, size);
    const s = size / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i += 2) {
      const off = (j % 2) * s;
      const k = 0.85 + r() * 0.3;
      const base = r() < 0.25 ? hex(0xb39f8c) : hex(0xa9a59d);
      const c = mul(base, k);
      ctx.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
      const x = (i * s + off) % size;
      ctx.fillRect(x + 1.5, j * s + 1.5, 2 * s - 3, s - 3);
      if (x + 2 * s > size) ctx.fillRect(x - size + 1.5, j * s + 1.5, 2 * s - 3, s - 3);
    }
    const img = ctx.getImageData(0, 0, size, size);
    const rr = rng(seed + 9);
    for (let k = 0; k < size * size; k++) {
      const f = 1 + (rr() - 0.5) * 0.14;
      img.data[k * 4] *= f; img.data[k * 4 + 1] *= f; img.data[k * 4 + 2] *= f;
    }
    ctx.putImageData(img, 0, 0);
  });
  const bump = canvas(size, (ctx) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
    const s = size / n;
    ctx.fillStyle = '#fff';
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i += 2) {
      const off = (j % 2) * s;
      const x = (i * s + off) % size;
      ctx.fillRect(x + 2, j * s + 2, 2 * s - 4, s - 4);
      if (x + 2 * s > size) ctx.fillRect(x - size + 2, j * s + 2, 2 * s - 4, s - 4);
    }
  });
  return { col, bump };
}

function stoneWall(size, seed) {
  const r = rng(seed);
  const rows = 6;
  const nf = fbm(size, seed + 2, [8, 16, 64]);
  const rects = [];
  const h = size / rows;
  for (let j = 0; j < rows; j++) {
    let x = -r() * 60;
    while (x < size) {
      const w = 70 + r() * 90;
      rects.push([x, j * h, w, h, 0.84 + r() * 0.3, r()]);
      x += w;
    }
  }
  const col = canvas(size, (ctx) => {
    ctx.fillStyle = '#8f8676'; ctx.fillRect(0, 0, size, size);
    for (const [x, y, w, hh, k, hue] of rects) {
      const c = mul(mix(hex(0xd8c8a8), hex(0xcbb894), hue), k);
      ctx.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
      for (const xx of [x, x - size]) ctx.fillRect(xx + 2, y + 2, w - 4, hh - 4);
    }
    const img = ctx.getImageData(0, 0, size, size);
    const rr = rng(seed + 4);
    for (let k = 0; k < size * size; k++) {
      const f = 1 + (nf[k] - 0.5) * 0.25 + (rr() - 0.5) * 0.08;
      img.data[k * 4] *= f; img.data[k * 4 + 1] *= f; img.data[k * 4 + 2] *= f;
    }
    ctx.putImageData(img, 0, 0);
  });
  const bump = canvas(size, (ctx) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
    for (const [x, y, w, hh] of rects) {
      ctx.fillStyle = '#ddd';
      for (const xx of [x, x - size]) ctx.fillRect(xx + 3, y + 3, w - 6, hh - 6);
    }
    const img = ctx.getImageData(0, 0, size, size);
    for (let k = 0; k < size * size; k++) {
      const f = 0.75 + nf[k] * 0.5;
      img.data[k * 4] *= f; img.data[k * 4 + 1] *= f; img.data[k * 4 + 2] *= f;
    }
    ctx.putImageData(img, 0, 0);
  });
  return { col, bump };
}

function grassTex(size, seed) {
  const n = fbm(size, seed, [4, 8, 16, 64, 128], 0.6);
  const r = rng(seed + 1);
  return pixels(size, (x, y) => {
    const v = n[y * size + x];
    const c = mix(hex(0x3f6b25), hex(0x7fa53e), v);
    return mul(c, 0.8 + r() * 0.4);
  });
}

// open field: grass with big soft patches of different greens
function fieldTex(size, seed) {
  const n = fbm(size, seed, [2, 4, 8, 32, 128], 0.6);
  const n2 = fbm(size, seed + 9, [3, 6], 0.5);
  const r = rng(seed + 1);
  return pixels(size, (x, y) => {
    const c = mix(mix(hex(0x5c8a2e), hex(0x8fb04a), n[y * size + x]), hex(0xa9b860), Math.max(0, n2[y * size + x] - 0.55) * 1.2);
    return mul(c, 0.86 + r() * 0.28);
  });
}
function barkTex(size, seed) {
  const n = fbm(size, seed, [4, 16, 64], 0.6);
  const r = rng(seed + 2);
  const col = new Float32Array(size);
  for (let x = 0; x < size; x++) col[x] = r();
  return pixels(size, (x, y) => {
    // long vertical furrows that wander a little
    const xx = (x + Math.round(n[y * size + x] * 10)) % size;
    const furrow = Math.abs(((xx * 14) / size) % 1 - 0.5) * 2;
    const k = 0.55 + furrow * 0.55 + (col[xx] - 0.5) * 0.25 + (n[y * size + x] - 0.5) * 0.35 + (r() - 0.5) * 0.12;
    return mul(hex(0x6a5644), k);
  });
}

// Plain-weave cloth, neutral so the material colour tints it: over/under threads, slubs and a matching height map.
function weaveTex(size, seed, period = 4) {
  const n = fbm(size, seed, [4, 16, 64]);
  const r = rng(seed + 1);
  const cells = size / period, wr = [], wf = [];
  for (let i = 0; i < cells; i++) { wr.push(0.96 + r() * 0.08); wf.push(0.96 + r() * 0.08); }
  const at = (x, y) => {
    const cx = Math.floor(x / period), cy = Math.floor(y / period);
    const fx = (x % period + 0.5) / period - 0.5, fy = (y % period + 0.5) / period - 0.5;
    const over = (cx + cy) % 2 === 0;
    const h = over ? Math.cos(Math.PI * fx) * (0.75 + 0.25 * Math.cos(Math.PI * fy * 2)) : Math.cos(Math.PI * fy) * (0.75 + 0.25 * Math.cos(Math.PI * fx * 2));
    return { h, tone: over ? wr[cx] : wf[cy] };
  };
  const col = pixels(size, (x, y) => { const a = at(x, y); const v = 255 * Math.min(1, (0.87 + 0.13 * a.h) * a.tone * (0.94 + n[y * size + x] * 0.12)); return [v, v, v]; });
  const bump = pixels(size, (x, y) => { const v = 255 * at(x, y).h; return [v, v, v]; });
  return { col, bump };
}

// Furniture timber: one continuous board with long wavy grain, a few cathedral arches and pores; no plank joints.
function veneerTex(size, base, seed, contrast = 0.2) {
  const lo = fbm(size, seed, [2, 4, 8]), fine = fbm(size, seed + 9, [64, 128]);
  const r = rng(seed + 3);
  const b = hex(base);
  const arcs = []; for (let i = 0; i < 3; i++) arcs.push([r() * size, r() * size, 0.6 + r() * 0.8]);
  const ring = (x, y) => {
    let d = y + (lo[(y % size) * size + ((x >> 3) % size)] - 0.5) * size * 0.35;      // slow drift along the board
    for (const [ax, ay, k] of arcs) { let dx = Math.abs(x - ax); dx = Math.min(dx, size - dx); let dy = Math.abs(y - ay); dy = Math.min(dy, size - dy); d += (size * 0.07 * k) / (1 + (dx * dx) / (size * size * 0.02) + (dy * dy) / (size * size * 0.0012)); }
    return d;
  };
  const f = (x, y) => { const d = ring(x, y); const g = 0.5 + 0.5 * Math.sin(d * 0.55); return 0.6 * g * g + 0.4 * (0.5 + 0.5 * Math.sin(d * 0.13 + 1.3)); };
  const col = pixels(size, (x, y) => {
    const g = f(x, y), pore = fine[y * size + ((x >> 2) % size)];
    const k = 1 + contrast * (0.5 - g) + (pore - 0.5) * 0.1 + (lo[y * size + x] - 0.5) * 0.1;
    return mul(b, k).map((v) => Math.min(255, v));
  });
  const bump = pixels(size, (x, y) => { const v = 255 * (0.75 - 0.4 * f(x, y) * fine[y * size + ((x >> 2) % size)]); return [v, v, v]; });
  return { col, bump };
}

// Leather / faux leather grain height map
function leatherBump(size, seed) {
  const a = fbm(size, seed, [48, 96], 0.7), bfield = fbm(size, seed + 5, [24, 64], 0.6);
  return pixels(size, (x, y) => { const v = 255 * Math.min(1, Math.abs(a[y * size + x] - 0.5) * 3.2 + bfield[y * size + x] * 0.35); return [v, v, v]; });
}

function rugTex(size, seed, a, b, c) {
  return canvas(size, (ctx) => {
    const r = rng(seed), S = size, fr = S * 0.03;
    ctx.fillStyle = '#e8e0d0'; ctx.fillRect(0, 0, S, S);
    // fringe on the two short ends
    ctx.strokeStyle = '#d8cfbc'; ctx.lineWidth = 1;
    for (let x = 0; x < S; x += 3) { ctx.beginPath(); ctx.moveTo(x + r() * 1.5, 0); ctx.lineTo(x + r() * 1.5, fr); ctx.moveTo(x + r() * 1.5, S - fr); ctx.lineTo(x + r() * 1.5, S); ctx.stroke(); }
    ctx.fillStyle = a; ctx.fillRect(0, fr, S, S - 2 * fr);
    // border bands
    const bands = [[0.0, b, 0.035], [0.035, a, 0.012], [0.047, c, 0.02], [0.067, b, 0.008]];
    for (const [o, colr, wd] of bands) { ctx.strokeStyle = colr; ctx.lineWidth = S * wd; const q = S * (o + wd / 2); ctx.strokeRect(q, fr + q, S - 2 * q, S - 2 * fr - 2 * q); }
    // small repeating motif in the border
    ctx.fillStyle = a;
    for (let i = 0; i < 26; i++) { const t = (i + 0.5) / 26; for (const [x, y] of [[t * S, fr + S * 0.0175], [t * S, S - fr - S * 0.0175], [S * 0.0175, fr + t * (S - 2 * fr)], [S - S * 0.0175, fr + t * (S - 2 * fr)]]) { ctx.beginPath(); ctx.moveTo(x, y - S * 0.009); ctx.lineTo(x + S * 0.009, y); ctx.lineTo(x, y + S * 0.009); ctx.lineTo(x - S * 0.009, y); ctx.fill(); } }
    // field: lattice of diamonds with a centre medallion
    const x0 = S * 0.1, x1 = S * 0.9, y0 = fr + S * 0.1, y1 = S - fr - S * 0.1, n = 6;
    ctx.lineWidth = S / 200;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const cx = x0 + ((x1 - x0) * (i + 0.5)) / n, cy = y0 + ((y1 - y0) * (j + 0.5)) / n, sx = (x1 - x0) / n / 2.3, sy = (y1 - y0) / n / 2.3;
      ctx.strokeStyle = (i + j) % 2 ? b : c;
      ctx.beginPath(); ctx.moveTo(cx, cy - sy); ctx.lineTo(cx + sx, cy); ctx.lineTo(cx, cy + sy); ctx.lineTo(cx - sx, cy); ctx.closePath(); ctx.stroke();
      ctx.fillStyle = (i + j) % 2 ? c : b; ctx.fillRect(cx - S / 170, cy - S / 170, S / 85, S / 85);
    }
    ctx.fillStyle = b; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(S / 2, S * 0.36); ctx.lineTo(S * 0.62, S / 2); ctx.lineTo(S / 2, S * 0.64); ctx.lineTo(S * 0.38, S / 2); ctx.fill();
    ctx.fillStyle = a; ctx.beginPath(); ctx.moveTo(S / 2, S * 0.41); ctx.lineTo(S * 0.58, S / 2); ctx.lineTo(S / 2, S * 0.59); ctx.lineTo(S * 0.42, S / 2); ctx.fill();
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.03, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    // yarn: knot rows, colour drift, speckle
    const img = ctx.getImageData(0, 0, S, S), lo = fbm(S, seed + 2, [3, 6]);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = y * S + x, f = (0.9 + r() * 0.2) * (0.93 + lo[k] * 0.14) * (y % 2 ? 0.97 : 1.02);
      img.data[k * 4] *= f; img.data[k * 4 + 1] *= f; img.data[k * 4 + 2] *= f;
    }
    ctx.putImageData(img, 0, 0);
  });
}

function glassBlockTex(size) {
  return canvas(size, (ctx) => {
    ctx.fillStyle = '#e9eef0'; ctx.fillRect(0, 0, size, size);
    const n = 2, s = size / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const g = ctx.createRadialGradient(i * s + s / 2, j * s + s / 2, s * 0.1, i * s + s / 2, j * s + s / 2, s * 0.7);
      g.addColorStop(0, '#f4fbff'); g.addColorStop(1, '#a9c6d2');
      ctx.fillStyle = g;
      ctx.fillRect(i * s + 5, j * s + 5, s - 10, s - 10);
    }
  });
}

function artTex(size, seed, palette) {
  const r = rng(seed);
  return canvas(size, (ctx) => {
    ctx.fillStyle = palette[0]; ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = palette[1 + Math.floor(r() * (palette.length - 1))];
      ctx.globalAlpha = 0.55 + r() * 0.4;
      ctx.beginPath();
      if (r() < 0.5) ctx.arc(r() * size, r() * size, size * (0.08 + r() * 0.25), 0, 7);
      else ctx.rect(r() * size, r() * size, size * (0.1 + r() * 0.4), size * (0.05 + r() * 0.3));
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
}

function screenTex() {
  return canvas(256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#0b1020'); g.addColorStop(1, '#16223a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  });
}

// A card of leaves: colour everywhere (so filtered edges never go dark) + alpha only where a leaf is.
function leafCardTex(size, seed, base, big) {
  const r = rng(seed);
  const b = hex(base);
  const col = canvas(size, (ctx) => {
    ctx.fillStyle = `rgb(${mul(b, 0.8).map((v) => v | 0).join(',')})`;
    ctx.fillRect(0, 0, size, size);
  });
  const msk = canvas(size, (ctx) => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size); });
  const cc = col.getContext('2d'), mc = msk.getContext('2d');
  const n = big ? 30 : 230;
  const leaves = [];
  for (let i = 0; i < n; i++) {
    // denser towards the middle, ragged outline
    const a = r() * Math.PI * 2, d = Math.pow(r(), 0.62) * 0.455 * size * (0.82 + 0.18 * Math.sin(a * 3 + seed));
    leaves.push({ x: size / 2 + Math.cos(a) * d, y: size / 2 + Math.sin(a) * d, rot: r() * Math.PI * 2, l: size * (big ? 0.2 : 0.075) * (0.7 + r() * 0.6), shade: r() });
  }
  leaves.sort((p, q) => p.shade - q.shade); // dark ones behind, light ones in front
  for (const lf of leaves) {
    const k = 0.55 + lf.shade * 0.75;
    const c = mix(mul(b, k), [b[0] * k + 26, b[1] * k + 22, b[2] * k * 0.8], lf.shade * 0.6).map((v) => Math.max(0, Math.min(255, v)) | 0);
    const w = lf.l * (big ? 0.36 : 0.42);
    for (const [ctx, fill] of [[cc, `rgb(${c.join(',')})`], [mc, '#fff']]) {
      ctx.save();
      ctx.translate(lf.x, lf.y); ctx.rotate(lf.rot);
      ctx.beginPath();
      ctx.moveTo(-lf.l / 2, 0);
      ctx.quadraticCurveTo(0, -w, lf.l / 2, 0);
      ctx.quadraticCurveTo(0, w, -lf.l / 2, 0);
      ctx.fillStyle = fill; ctx.fill();
      if (ctx === cc) { ctx.strokeStyle = `rgba(${Math.min(255, c[0] + 40)},${Math.min(255, c[1] + 40)},${c[2]},0.55)`; ctx.lineWidth = Math.max(1, size / 256); ctx.beginPath(); ctx.moveTo(-lf.l / 2, 0); ctx.lineTo(lf.l / 2, 0); ctx.stroke(); }
      ctx.restore();
    }
  }
  const cd = cc.getImageData(0, 0, size, size).data, md = mc.getImageData(0, 0, size, size).data;
  const out = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) { out[i * 4] = cd[i * 4]; out[i * 4 + 1] = cd[i * 4 + 1]; out[i * 4 + 2] = cd[i * 4 + 2]; out[i * 4 + 3] = md[i * 4]; }
  // hand-made mip chain that keeps the leaf coverage constant, so crowns do not thin out with distance
  const TH = 102; // = alphaTest 0.4
  const cover = (d) => { let c = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > TH) c++; return c / (d.length / 4); };
  const want = cover(out);
  const mips = [{ data: out, width: size, height: size }];
  let prev = out, w = size;
  while (w > 1) {
    const nw = w >> 1, d = new Uint8Array(nw * nw * 4);
    for (let y = 0; y < nw; y++) for (let x = 0; x < nw; x++) for (let k = 0; k < 4; k++) {
      const i = (y * 2 * w + x * 2) * 4 + k;
      d[(y * nw + x) * 4 + k] = (prev[i] + prev[i + 4] + prev[i + w * 4] + prev[i + w * 4 + 4]) >> 2;
    }
    let lo = 0.5, hi = 8;
    for (let it = 0; it < 12; it++) {
      const m = (lo + hi) / 2; let c = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] * m > TH) c++;
      if (c / (nw * nw) < want) lo = m; else hi = m;
    }
    for (let i = 3; i < d.length; i += 4) d[i] = Math.min(255, d[i] * hi);
    mips.push({ data: d, width: nw, height: nw });
    prev = d; w = nw;
  }
  const t = new THREE.DataTexture(out, size, size, THREE.RGBAFormat);
  t.mipmaps = mips;
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function makeMaterials(renderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const T = (c, srgb = true) => tex(c, srgb, aniso);
  const M = {};
  const std = (o, ud = {}) => { const m = new THREE.MeshStandardMaterial(o); Object.assign(m.userData, ud); return m; };

  const plasterBump = T(grayTex(256, 11, [16, 32, 64, 128], 0.5), false);
  // (2) pigmented plaster, light earth tone
  M.plaster = std({ map: T(noiseTex(512, 1, 0xdcc7a4, 0.16, 0.05)), bumpMap: plasterBump, bumpScale: 0.6, roughness: 0.95 }, { uvScale: 2.4 });
  M.plasterTrim = std({ map: T(noiseTex(256, 2, 0xc9b38e, 0.12, 0.05)), bumpMap: plasterBump, bumpScale: 0.5, roughness: 0.95 }, { uvScale: 2 });
  M.plasterPastel = std({ map: T(noiseTex(512, 7, 0xe7dcc2, 0.14, 0.05)), bumpMap: plasterBump, bumpScale: 0.6, roughness: 0.95 }, { uvScale: 2.4 });
  M.neighbor = std({ map: T(noiseTex(256, 3, 0xe9e4d8, 0.08, 0.04)), roughness: 0.95 }, { uvScale: 3 });
  M.paint = std({ map: T(noiseTex(256, 4, 0xece7dc, 0.035, 0.02)), bumpMap: plasterBump, bumpScale: 0.12, roughness: 0.92 }, { uvScale: 2 });
  M.paintWarm = std({ map: T(noiseTex(256, 5, 0xe9e0cf, 0.035, 0.02)), roughness: 0.92 }, { uvScale: 2 });
  M.paintSage = std({ map: T(noiseTex(256, 6, 0xb9c8b4, 0.04, 0.02)), roughness: 0.92 }, { uvScale: 2 });
  M.paintBlue = std({ map: T(noiseTex(256, 7, 0xb5c9dc, 0.04, 0.02)), roughness: 0.92 }, { uvScale: 2 });
  M.paintGrey = std({ map: T(noiseTex(256, 8, 0x8d9499, 0.04, 0.02)), roughness: 0.92 }, { uvScale: 2 });
  M.ceiling = std({ color: 0xf3f1ec, roughness: 0.97 });
  M.concrete = std({ map: T(noiseTex(256, 9, 0xa8a59f, 0.2, 0.08)), roughness: 0.95 }, { uvScale: 2 });

  let t = tilesCanvas(1024, 2, 0xe6ddcc, '#c2b8a6', 21, 0.035);   // large polished cream porcelain
  M.floorTile = std({ map: T(t.col), bumpMap: T(t.bump, false), bumpScale: 0.1, roughness: 0.3, metalness: 0.0 }, { uvScale: 1.6 });   // polished, but not so glossy that highlights sparkle on the move
  M.stairStone = std({ map: T(noiseTex(256, 85, 0xa58f73, 0.16, 0.04, [3, 6, 12, 24])), roughness: 0.3 }, { uvScale: 1.3 });   // polished beige stone treads
  t = tilesCanvas(512, 4, 0x9fb3b8, '#e8ecec', 22, 0.12);
  M.bathTile = std({ map: T(t.col), bumpMap: T(t.bump, false), bumpScale: 0.3, roughness: 0.25 }, { uvScale: 0.8 });
  t = tilesCanvas(512, 4, 0xf2f1ec, '#c9c9c4', 23, 0.03);
  M.wallTile = std({ map: T(t.col), bumpMap: T(t.bump, false), bumpScale: 0.3, roughness: 0.2 }, { uvScale: 1.2 });
  t = tilesCanvas(512, 4, 0xcbb9a0, '#8f8371', 24, 0.1);
  M.terraceTile = std({ map: T(t.col), bumpMap: T(t.bump, false), bumpScale: 0.4, roughness: 0.75 }, { uvScale: 1.6 });
  t = tilesCanvas(512, 3, 0xc7bca9, '#9a8f7e', 25, 0.12);
  M.patioTile = std({ map: T(t.col), bumpMap: T(t.bump, false), bumpScale: 0.5, roughness: 0.8 }, { uvScale: 1.5 });

  // entrance court: 30 cm cream tiles laid on the skew to the house, with 2 x 2 grey accent squares
  t = tilesCanvas(1024, 8, 0xd6cdb9, '#a39a89', 27, 0.07);
  { const c = t.col.getContext('2d'), q = 1024 / 8;
    for (const [i0, j0] of [[3, 3]]) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const g = 128 + ((i * 3 + j * 5 + i0) % 3) * 5; c.fillStyle = `rgb(${g + 3},${g + 1},${g - 3})`;
      c.fillRect((i0 + i) * q + 2, (j0 + j) * q + 2, q - 4, q - 4);
    } }
  M.courtTile = std({ map: T(t.col), bumpMap: T(t.bump, false), bumpScale: 0.4, roughness: 0.78 }, { uvScale: 2.4 });
  M.courtTile.map.rotation = M.courtTile.bumpMap.rotation = Math.PI / 6;
  M.succulent = std({ color: 0x86a3a4, roughness: 0.7 });

  let w = woodPlanks(1024, 8, 0xb98a5a, 31, { joints: 2 });
  M.parquet = std({ map: T(w.col), bumpMap: T(w.bump, false), bumpScale: 0.25, roughness: 0.42 }, { uvScale: 1.5 });
  w = woodPlanks(512, 4, 0x8a5a36, 32, { joints: 1 });
  M.wood = std({ map: T(w.col), bumpMap: T(w.bump, false), bumpScale: 0.2, roughness: 0.6 }, { uvScale: 1.2 });
  w = woodPlanks(512, 3, 0x6e4526, 33, { joints: 1 });
  M.woodDark = std({ map: T(w.col), roughness: 0.55 }, { uvScale: 1.2 });
  w = woodPlanks(512, 3, 0xd3b48c, 34, { joints: 1 });
  M.woodLight = std({ map: T(w.col), roughness: 0.55 }, { uvScale: 1.2 });
  w = woodPlanks(512, 3, 0xc39a62, 37, { joints: 1 });
  M.oak = std({ map: T(w.col), bumpMap: T(w.bump, false), bumpScale: 0.15, roughness: 0.5 }, { uvScale: 1.0 });
  w = woodPlanks(512, 4, 0xf1eee6, 36, { joints: 1 });
  M.woodWhite = std({ map: T(w.col), bumpMap: T(w.bump, false), bumpScale: 0.25, roughness: 0.7 }, { uvScale: 1.2 });
  w = woodPlanks(512, 5, 0x7a5233, 35, { joints: 1 });
  M.deck = std({ map: T(w.col), bumpMap: T(w.bump, false), bumpScale: 0.6, roughness: 0.75 }, { uvScale: 0.7 });

  // furniture timbers: continuous veneer; the ...V variants run the grain vertically on upright faces
  const ven = (base, seed, rough, contrast) => { const v = veneerTex(512, base, seed, contrast); return std({ map: T(v.col), bumpMap: T(v.bump, false), bumpScale: 0.12, roughness: rough }, { uvScale: 1.1 }); };
  const upright = (m) => { const c = m.clone(); for (const k of ['map', 'bumpMap']) { c[k] = m[k].clone(); c[k].rotation = Math.PI / 2; c[k].needsUpdate = true; } return c; };
  M.fWood = ven(0x94623c, 131, 0.5, 0.26); M.fWoodV = upright(M.fWood);
  M.fWoodDark = ven(0x5e3d24, 132, 0.45, 0.3); M.fWoodDarkV = upright(M.fWoodDark);
  M.fWoodLight = ven(0xd9bd96, 133, 0.5, 0.16); M.fWoodLightV = upright(M.fWoodLight);
  M.fOak = ven(0xc9a36c, 134, 0.45, 0.2); M.fOakV = upright(M.fOak);
  M.brickTile = std({ map: T(canvas(256, (ctx) => {
    const r = rng(86); ctx.fillStyle = '#efe8da'; ctx.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 4; j++) for (let i = -1; i < 2; i++) {
      const x = i * 128 + (j % 2) * 64, y = j * 64, k = 0.9 + r() * 0.2;
      ctx.fillStyle = `rgb(${(214 * k) | 0},${(194 * k) | 0},${(164 * k) | 0})`;
      for (const xx of [x, x + 256]) { ctx.beginPath(); ctx.roundRect(xx + 3, y + 3, 122, 58, 5); ctx.fill(); }
      for (let q = 0; q < 26; q++) { ctx.fillStyle = `rgba(${r() < 0.5 ? '90,70,50' : '240,225,200'},${0.05 + r() * 0.08})`; ctx.fillRect(x + 4 + r() * 118, y + 4 + r() * 54, 2 + r() * 7, 1 + r() * 3); }
    }
  })), roughness: 0.75 }, { uvScale: 0.26 });
  M.frostPane = std({ color: 0xd6d2be, roughness: 0.22 });
  M.laminate = std({ color: 0xf4f3ef, roughness: 0.38 });          // white furniture board
  M.shadow = std({ color: 0x1b1a19, roughness: 1 });               // reveals and shadow gaps between doors
  M.ceramic = std({ color: 0xf2efe8, roughness: 0.22 });
  M.ceramicBlue = std({ color: 0x3e6a80, roughness: 0.25 });
  M.ceramicSand = std({ color: 0xcdb99a, roughness: 0.6 });
  M.paper = std({ color: 0xefe8d6, roughness: 0.9 });
  M.gold = std({ color: 0xd7b56a, roughness: 0.35, metalness: 0.8 });
  M.blackMetal = std({ color: 0x1b1c1e, roughness: 0.45, metalness: 0.6 });
  M.plasticWhite = std({ color: 0xf3f3f1, roughness: 0.35 });

  const rt = roofTiles(1024, 41);
  // (1) clay roof tiles, grey-blue
  M.roof = std({ map: T(rt.col), bumpMap: T(rt.bump, false), bumpScale: 2.2, roughness: 0.75, side: THREE.DoubleSide }, { uvScale: 2.4 });
  const pv = pavers(1024, 51);
  M.pavers = std({ map: T(pv.col), bumpMap: T(pv.bump, false), bumpScale: 0.6, roughness: 0.9 }, { uvScale: 1.6 });
  const sw = stoneWall(1024, 61);
  M.stone = std({ map: T(sw.col), bumpMap: T(sw.bump, false), bumpScale: 1.2, roughness: 0.9 }, { uvScale: 2.2 });
  M.coping = std({ map: T(noiseTex(256, 62, 0xd9d2c2, 0.15, 0.08)), roughness: 0.8 }, { uvScale: 1 });
  M.grass = std({ map: T(grassTex(1024, 71)), roughness: 1 }, { uvScale: 3.5 });
  M.grassFar = std({ map: T(grassTex(512, 72)), roughness: 1, color: 0xd6dcc0 }, { uvScale: 9 });
  M.rock = std({ map: T(noiseTex(256, 77, 0xb5a892, 0.32, 0.22, [8, 32, 64])), roughness: 0.95 }, { uvScale: 0.7 });
  M.soil = std({ map: T(noiseTex(256, 73, 0x5a4332, 0.4, 0.2)), roughness: 1 }, { uvScale: 1 });
  M.asphalt = std({ map: T(noiseTex(512, 74, 0x4a4b4d, 0.18, 0.25, [16, 64, 128])), roughness: 0.95 }, { uvScale: 3 });
  M.sidewalk = std({ map: T(tilesCanvas(512, 4, 0xb4b0a8, '#8a867e', 75, 0.12).col), roughness: 0.9 }, { uvScale: 1.6 });
  M.gravel = std({ map: T(noiseTex(512, 76, 0xbdb6a8, 0.5, 0.5, [64, 128])), roughness: 1 }, { uvScale: 1.2 });

  M.white = std({ color: 0xf5f4f0, roughness: 0.5 });
  M.whiteGloss = std({ color: 0xfbfbfb, roughness: 0.12, metalness: 0.0 });
  M.cabinet = std({ color: 0xe9e6df, roughness: 0.45 });
  M.closetGrey = std({ color: 0xb4b6b7, roughness: 0.5 });        // service closets
  M.cabinetDark = std({ color: 0x39424a, roughness: 0.5 });
  M.counter = std({ map: T(noiseTex(256, 81, 0xe9dfc9, 0.1, 0.14, [64, 128])), roughness: 0.28 }, { uvScale: 0.6 });   // cream stone
  M.marble = std({ map: T(noiseTex(512, 82, 0xeeeae4, 0.16, 0.03, [3, 6, 12, 24])), roughness: 0.15 }, { uvScale: 1.5 });
  M.steel = std({ color: 0xc9ccd0, roughness: 0.28, metalness: 0.9 });
  M.chrome = std({ color: 0xe8eaec, roughness: 0.08, metalness: 1 });
  M.alu = std({ color: 0x3a3d40, roughness: 0.45, metalness: 0.7 });
  M.aluWhite = std({ color: 0xe9e9e6, roughness: 0.4, metalness: 0.3 });
  M.black = std({ color: 0x141414, roughness: 0.5 });
  M.blackGloss = std({ color: 0x0a0a0c, roughness: 0.08, metalness: 0.4 });
  M.rubber = std({ color: 0x1a1a1a, roughness: 0.9 });
  M.iron = std({ color: 0x2b2d30, roughness: 0.55, metalness: 0.6 });
  M.ironGrey = std({ color: 0x53575c, roughness: 0.6, metalness: 0.15 }); // dark grey painted iron (fence, gates)
  M.brass = std({ color: 0xc9a45a, roughness: 0.3, metalness: 0.9 });

  const wv = weaveTex(512, 90), wvCol = T(wv.col), wvBump = T(wv.bump, false);
  const fab = (seed, color, o = {}) => std({ color, map: wvCol, bumpMap: wvBump, bumpScale: o.bump ?? 0.7, roughness: o.rough ?? 0.96 }, { uvScale: o.scale ?? 0.36 });
  M.fabricGrey = fab(91, 0x8f9499);
  M.fabricBeige = fab(92, 0xcfc2ab);
  M.fabricBlue = fab(93, 0x4c6a8c);
  M.fabricMustard = fab(94, 0xc79a3a);
  M.fabricGreen = fab(95, 0x5f7a5a);
  M.fabricWhite = fab(96, 0xf1eee8);
  M.fabricRose = fab(97, 0xc98d8d);
  M.fabricDark = fab(98, 0x2f3338);
  M.fabricTeal = fab(99, 0x3f8a8a);
  M.fabricTurquoise = fab(98, 0x2bb3ad);
  M.linen = fab(0, 0xf4f1ea, { scale: 0.2, bump: 0.5 });          // bed linen: finer weave
  M.linenGrey = fab(0, 0xb9bcc0, { scale: 0.2, bump: 0.5 });
  M.knit = fab(0, 0xd8c9ae, { scale: 0.7, bump: 2.2 });            // chunky throw blanket
  M.knitGrey = fab(0, 0x8a8f94, { scale: 0.7, bump: 2.2 });
  M.wicker = fab(0, 0xb89868, { scale: 1.1, bump: 3.0, rough: 0.8 });
  M.leather = std({ color: 0x6a4630, roughness: 0.5, bumpMap: T(leatherBump(256, 88), false), bumpScale: 0.6 }, { uvScale: 0.25 });
  M.curtain = std({ map: T(noiseTex(256, 101, 0xe9e4da, 0.06, 0.12, [64, 128])), roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.93 }, { uvScale: 0.6 });
  M.rug1 = std({ map: T(rugTex(512, 111, '#b9a68c', '#6e3b2f', '#3f4d5c')), roughness: 1 }, { ownUV: true });
  M.rug2 = std({ map: T(rugTex(512, 112, '#3f5873', '#e6dcc8', '#c79a3a')), roughness: 1 }, { ownUV: true });
  M.rug3 = std({ map: T(rugTex(512, 113, '#d9cfc0', '#8a8f7a', '#b5766a')), roughness: 1 }, { ownUV: true });
  { const pile = wvBump.clone(); pile.repeat.set(70, 90); pile.needsUpdate = true; for (const m of [M.rug1, M.rug2, M.rug3]) { m.bumpMap = pile; m.bumpScale = 1.5; } }

  // glass: no diffuse at all, only mirror-like reflection added on top of a slightly tinted view
  M.glass = new THREE.MeshStandardMaterial({ color: 0x0b1114, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  Object.assign(M.glass.userData, { cast: false, receive: false, renderOrder: 5 });
  M.glassFrost = new THREE.MeshPhysicalMaterial({ color: 0xf2f6f7, roughness: 0.7, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
  Object.assign(M.glassFrost.userData, { cast: false, renderOrder: 5 });
  M.glassBlock = std({ map: T(glassBlockTex(256)), roughness: 0.2, emissive: 0x9fb8c4, emissiveIntensity: 0.35 }, { uvScale: 0.4, cast: false });
  M.mirror = std({ color: 0xf2f6f8, roughness: 0.02, metalness: 1, envMapIntensity: 1.4 });
  M.screen = std({ map: T(screenTex()), roughness: 0.12, metalness: 0.3 }, { ownUV: true });
  M.screenOn = std({ color: 0x111111, emissive: 0x4a78b8, emissiveIntensity: 0.55, roughness: 0.2 });
  M.lampShade = std({ color: 0xfff3da, emissive: 0xffd9a0, emissiveIntensity: 1.3, roughness: 0.9, side: THREE.DoubleSide }, { cast: false });
  M.bulb = std({ color: 0xffffff, emissive: 0xffe2b0, emissiveIntensity: 2.2 }, { cast: false });
  M.water = new THREE.MeshPhysicalMaterial({ color: 0x9fd3de, roughness: 0.05, transparent: true, opacity: 0.55 });
  Object.assign(M.water.userData, { cast: false });

  // foliage: alpha-tested cards of leaves. `.userData.small` is the large-leaf variant used for shrubs and pot plants.
  M.wind = { value: 0 };
  const leafMat = (seed, a, big) => {
    const m = new THREE.MeshStandardMaterial({ map: leafCardTex(big ? 256 : 512, seed, a, big), alphaTest: 0.4, roughness: 0.8, metalness: 0 });
    Object.assign(m.userData, { foliage: true, noAO: true });
    if (!big) {
      // a little sway and rustle in the tree crowns
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = M.wind;
        sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          float wph = position.x * 0.31 + position.z * 0.23;
          transformed.x += sin(uTime * 1.15 + wph) * 0.03 + sin(uTime * 3.1 + position.y * 2.1 + wph * 5.0) * 0.012;
          transformed.z += cos(uTime * 0.9 + wph * 1.4) * 0.025 + cos(uTime * 2.6 + position.x * 2.3) * 0.01;`);
      };
      m.customProgramCacheKey = () => 'leafwind';
    }
    return m;
  };
  const leaf = (seed, a) => { const m = leafMat(seed, a, false); m.userData.small = leafMat(seed + 50, a, true); return m; };
  M.leaf = leaf(121, 0x4d7a2c);
  M.leafDark = leaf(122, 0x35592a);
  M.leafOlive = leaf(123, 0x76895c);
  M.leafLight = leaf(124, 0x7da23f);
  M.leafRed = leaf(127, 0xa2402e);
  M.leafSolid = std({ map: T(noiseTex(128, 126, 0x3f6b2c, 0.5, 0.3, [8, 16, 32])), roughness: 0.8 }, { uvScale: 0.4 });
  M.field = std({ map: T(fieldTex(1024, 76)), roughness: 1 }, { uvScale: 26 });
  M.bark = std({ map: T(barkTex(256, 125)), roughness: 1 }, { ownUV: true });
  M.cardboard = std({ map: T(noiseTex(128, 131, 0xb48e60, 0.18, 0.1, [8, 64])), roughness: 0.95 }, { uvScale: 0.8 });
  M.terracotta = std({ color: 0xb5673f, roughness: 0.85 });
  M.flowerRed = std({ color: 0xd2364a, roughness: 0.8 });
  M.flowerYellow = std({ color: 0xf2c230, roughness: 0.8 });
  M.flowerPink = std({ color: 0xe58fb4, roughness: 0.8 });
  M.flowerPurple = std({ color: 0x8e5fc2, roughness: 0.8 });
  M.lemon = std({ color: 0xf3d73a, roughness: 0.6 });

  M.carPaint = std({ color: 0x7c141b, roughness: 0.28, metalness: 0.35 });
  M.carPaint2 = std({ color: 0x8b8a87, roughness: 0.34, metalness: 0.35 }); // metallic grey
  M.carPaint3 = std({ color: 0x2b3a4a, roughness: 0.3, metalness: 0.45 });
  M.glassDark = std({ color: 0x1b262d, roughness: 0.06, metalness: 0.55 });
  M.carGlass = std({ color: 0x10161b, roughness: 0.05, metalness: 0.6 });
  M.tailLight = std({ color: 0x7a0d10, emissive: 0x400000, roughness: 0.3 });
  M.headLight = std({ color: 0xf4f6f8, emissive: 0x555555, roughness: 0.1 });
  M.plasticGreen = std({ color: 0x2f6b3a, roughness: 0.7 });
  M.plasticGrey = std({ color: 0x70757a, roughness: 0.7 });
  M.solar = std({ color: 0x0f1b33, roughness: 0.15, metalness: 0.6 });

  M.art1 = std({ map: T(artTex(256, 201, ['#efe6d6', '#c7613c', '#2f4a5e', '#d9a441', '#7f9a85'])), roughness: 0.8 }, { ownUV: true });
  M.art2 = std({ map: T(artTex(256, 202, ['#1f2d3a', '#e0b23f', '#d9d2c2', '#8a3a3a', '#4f7a8a'])), roughness: 0.8 }, { ownUV: true });
  M.art3 = std({ map: T(artTex(256, 203, ['#f3efe6', '#7d9c78', '#c98d8d', '#3c4f6b'])), roughness: 0.8 }, { ownUV: true });
  M.books = [0x8a3a3a, 0x2f4a5e, 0xd9a441, 0x4f7a5a, 0xe9e4da, 0x6a4a7a, 0x1f1f1f, 0xb5673f, 0x9aa7ad, 0x27384a, 0xc9c0a8, 0x7d2f3a, 0x3d5b4f].map((c) => std({ color: c, roughness: 0.7 }));
  M.catOrange = std({ map: T(noiseTex(64, 301, 0xd98a3a, 0.5, 0.2, [8, 16])), roughness: 1 }, { uvScale: 0.2 });
  M.catGrey = std({ map: T(noiseTex(64, 302, 0x7d8085, 0.4, 0.2, [8, 16])), roughness: 1 }, { uvScale: 0.2 });
  M.catBlack = std({ color: 0x1b1b1d, roughness: 0.9 });
  M.catEye = std({ color: 0x9ad13a, emissive: 0x3a5a10, roughness: 0.2 });
  M.pink = std({ color: 0xe8a0a8, roughness: 0.8 });
  return M;
}
