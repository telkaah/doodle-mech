// Shared helpers. Loaded first; everything here is a global.
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); Shelf.made += c.width * c.height; return c; };
const freeCanvas = c => { c.width = c.height = 0; }; // gives the memory back now, not when the browser gets round to it. Only for a canvas nobody else holds

// ---------- the picture shelf ----------
// Every cache of drawn pictures is a Shelf: a Map that notes when each entry was last asked for. Phones refuse canvases past a total of a few hundred MB, so Shelf.tidy()
// (called by View) lets go of what has not been asked for longest while all shelves together hold more than Shelf.LIMIT pixels. It is drawn again when somebody asks.
// An entry marked `spent` was only needed to make another picture and goes at once. `quick` shelves hold pictures that take a moment to draw (single frames, hit flashes): they go first.
class Shelf extends Map {
  constructor(quick = false) { super(); this.quick = quick; Shelf.all.push(this); }
  get(k) { const v = super.get(k); if (v !== null && typeof v === 'object') { v.usedAt = Shelf.now; if (v.spent) v.spent = false; } return v; }
  set(k, v) { if (v !== null && typeof v === 'object') v.usedAt = Shelf.now; return super.set(k, v); }
}
Shelf.all = []; Shelf.now = 0; Shelf.made = 0; Shelf.LIMIT = 26e6; // 26 million pixels = 100 MB
Shelf.pics = (v, out, deep = 0) => { // the canvases inside an entry. Getters are left alone: they would draw
  if (v === null || typeof v !== 'object' || ArrayBuffer.isView(v) || deep > 4) return out; if (v.getContext) { out.add(v); return out; } if (Array.isArray(v) ? typeof v[0] === 'number' : Object.getPrototypeOf(v) !== Object.prototype) return out;
  for (const k of Object.keys(v)) { const d = Object.getOwnPropertyDescriptor(v, k); if (d.value !== undefined) Shelf.pics(d.value, out, deep + 1); } return out;
};
// since = keep everything used after this moment (ms). Returns the pixels that are left.
Shelf.tidy = (since = Shelf.now - 4000, limit = Shelf.LIMIT) => {
  const l = [], seen = new Set(); let sum = 0; Shelf.made = 0;
  for (const s of Shelf.all) for (const [k, v] of s.entries()) { if (v && v.spent) { s.delete(k); continue; } const c = Shelf.pics(v, new Set()); if (!c.size) continue; let n = 0; for (const q of c) if (!seen.has(q)) { seen.add(q); n += q.width * q.height; } sum += n; l.push([s, k, v, n]); }
  if (sum <= limit) return sum; const at = o => o[2].usedAt - (o[0].quick ? 60000 : 0);
  for (const o of l.sort((a, b) => at(a) - at(b))) { if (sum <= limit) break; if (o[2].usedAt >= since) continue; o[0].delete(o[1]); if (o[2].free) o[2].free(); sum -= o[3]; } return sum;
};
// A list of n frames, each drawn by draw(i) the first time it is shown. draw may not depend on the order.
// slow: the frames take long, so View prepares them one by one before they are shown; all(list of numbers) draws several in one go and returns them.
const onDemand = (n, draw, { slow = false, all = null, shelf = slow ? SLOWFRAMES : FRAMES } = {}) => {
  const l = [], keys = Array.from({ length: n }, () => ({})), keep = (i, pic) => { const e = { pic, free: () => freeCanvas(pic) }; shelf.set(keys[i], e); return e; }; for (let i = 0; i < n; i++) Object.defineProperty(l, i, { enumerable: true, get: () => (shelf.get(keys[i]) || keep(i, draw(i))).pic });
  Object.defineProperty(l, 'slow', { value: slow }); if (all) Object.defineProperty(l, 'all', { value: () => { const m = [...keys.keys()].filter(i => !shelf.get(keys[i])); if (m.length) all(m).forEach((c, j) => keep(m[j], c)); } }); return l;
};
const FRAMES = new Shelf(true), SLOWFRAMES = new Shelf();
// g.filter for browsers that have none (Safari before 18): a copy of picture c, brighter, more saturated, with more contrast
const canFilter = () => 'filter' in CanvasRenderingContext2D.prototype;
const toned = (c, br, sat, con) => {
  const o = mkCanvas(c.width, c.height), g = o.getContext('2d'); g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, o.width, o.height), p = d.data, cut = v => v < 0 ? 0 : v > 255 ? 255 : v, off = 127.5 * (1 - con);
  for (let i = 0; i < p.length; i += 4) { const r = cut(p[i] * br), e = cut(p[i + 1] * br), b = cut(p[i + 2] * br), l = (.213 * r + .715 * e + .072 * b) * (1 - sat); p[i] = cut(l + r * sat) * con + off; p[i + 1] = cut(l + e * sat) * con + off; p[i + 2] = cut(l + b * sat) * con + off; }
  g.putImageData(d, 0, 0); return o;
};
// Seeded random generator: const r = rng(5); r() -> 0..1
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const rgbHex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
const mixRgb = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mixHex = (a, b, t) => rgbHex(mixRgb(hexRgb(a), hexRgb(b), t));
const rgba = (hex, a) => { const c = hexRgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5); // -.5...5, index (y&3)*4+(x&3)

// Signed distance to a polygon given as flat [x,y,x,y,...]. Negative inside.
// Also leaves the outward surface direction in sdPoly.nx / sdPoly.ny (unit vector towards the nearest edge from inside).
function sdPoly(p, x, y) {
  const n = p.length; let best = 1e18, bx = 0, by = 0, s = 1;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const ex = p[j] - p[i], ey = p[j + 1] - p[i + 1], wx = x - p[i], wy = y - p[i + 1];
    const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1)), dx = wx - ex * t, dy = wy - ey * t, d = dx * dx + dy * dy;
    if (d < best) { best = d; bx = dx; by = dy; }
    const c1 = y >= p[i + 1], c2 = y < p[j + 1], c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  const d = Math.sqrt(best) || 1e-6; sdPoly.nx = bx / d * s; sdPoly.ny = by / d * s; return d * s;
}
// Value noise that tiles vertically every `period` cells. Returns 0..1
function noiseTile(seed) {
  const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 974711) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  return (x, y, period) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const y0 = ((yi % period) + period) % period, y1 = (y0 + 1) % period;
    return lerp(lerp(h(xi, y0), h(xi + 1, y0), u), lerp(h(xi, y1), h(xi + 1, y1), u), v);
  };
}

// Era packs register themselves here: ERAS[0]..ERAS[4]. See CONTRACT.md
const ERAS = [];
