// Shared helpers. Loaded first; everything here is a global.
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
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
