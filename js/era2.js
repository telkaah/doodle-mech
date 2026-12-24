// ERA 2, "16-bit": bevelled, dithered, hue-shifted pixel art. One art pixel = 2x2 logical px.
{
const PX = 2;
const hex = h => hexRgb(h);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const css = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const WHITE = [255, 255, 255], INK = [20, 10, 38];
const snap = v => Math.round(v / PX) * PX;

// ---------------------------------------------------------------- colour ramps
const rampCache = new Map();
// 0..5 = shadow (drifting violet-blue) .. base (3) .. highlight (warm yellow); .line = outline
function ramp(col) {
  let r = rampCache.get(col); if (r) return r;
  const c = hex(col);
  r = [mix(mul(c, .36), [42, 22, 98], .42), mix(mul(c, .57), [52, 42, 128], .28), mix(mul(c, .8), [70, 60, 160], .13), c,
    mix(c, [255, 236, 150], .32), mix(c, [255, 252, 224], .68)];
  r.line = mix(mul(c, .2), INK, .55); rampCache.set(col, r); return r;
}

// ---------------------------------------------------------------- model renderer
// Grid of texels. `u` = model units per texel.
function grid(m, u) {
  const [x0, y0, x1, y1] = m.box, half = Math.ceil(Math.max(-x0, x1) / u) + 3, top = Math.floor(y0 / u) - 3, bot = Math.ceil(y1 / u) + 3;
  const gw = half * 2, gh = bot - top, n = gw * gh;
  return { u, half, top, gw, gh, part: new Int16Array(n).fill(-1), lv: new Float32Array(n), col: new Array(n), glow: new Uint8Array(n) };
}
const WINGED = { wasp: 1, boss_hive: 1, boss_mantis: 1, courier: 1 };
// Per-frame and per-lean polygon animation
function transform(name, q, frame, lean) {
  let p = q.p;
  if (WINGED[name] && q.c === 'w' && frame & 1) p = p.map((v, i) => i & 1 ? v * .84 - 1 : v * .97);
  if (name === 'jelly' && q.c === 'b') p = p.map((v, i) => i & 1 ? v : v + Math.sin(p[i + 1] * .3 + frame * TAU / 4) * 1.8);
  if (name === 'tank' && q.c === 'w') p = p.map((v, i) => i & 1 ? v + [0, 2.7, 5.4, 8.1][frame] - 3 : v);
  if (name === 'shot_missile' || !lean) return p;
  return p.map((v, i) => i & 1 ? v : leanX(v, q.z, lean));
}
const leanX = (x, z, l) => x * (1 - (Math.sign(x) === Math.sign(l) ? .11 : .03) * Math.abs(l)) + (z - 11) * l * .34;

function render(name, u, frame, lean) {
  const m = MODELS[name], G = grid(m, u), { gw, gh, half, top, part, lv } = G;
  const parts = m.parts.map((q, i) => ({ q, i, p: transform(name, q, frame, lean) })).sort((a, b) => a.q.z - b.q.z || a.i - b.i);
  const isShot = m.group === 'bullets';
  const inner = new Float32Array(gw * gh);
  parts.forEach((o, k) => {
    const p = o.p; let ax = 1e9, ay = 1e9, bx = -1e9, by = -1e9;
    for (let i = 0; i < p.length; i += 2) { ax = Math.min(ax, p[i]); bx = Math.max(bx, p[i]); ay = Math.min(ay, p[i + 1]); by = Math.max(by, p[i + 1]); }
    const w = bx - ax, h = by - ay, cx = (ax + bx) / 2, cy = (ay + by) / 2, size = Math.min(w, h);
    const bevel = clamp(size * .34, u * 1.2, Math.max(7, u * 4)), thr = size < u * 2.4 ? u * .45 : u * .2;
    o.cx = cx; o.cy = cy; o.w = w; o.h = h;
    const i0 = Math.max(0, Math.floor(ax / u) + half - 1), i1 = Math.min(gw - 1, Math.ceil(bx / u) + half), j0 = Math.max(0, Math.floor(ay / u) - top - 1), j1 = Math.min(gh - 1, Math.ceil(by / u) - top);
    const R = ramp(m.pal[o.q.c]);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = (i - half + .5) * u, y = (j + top + .5) * u, d = sdPoly(p, x, y);
      if (d > thr) continue;
      const n = j * gw + i; part[n] = k; G.glow[n] = 0; G.col[n] = null;
      if (o.q.c === 'g') { G.glow[n] = 1; inner[n] = clamp(-d / Math.max(u * 1.3, size * .42)); continue; }
      let nx, ny, nz;
      if (o.q.disc) {
        nx = (x - cx) / (w / 2 || 1); ny = (y - cy) / (h / 2 || 1); const rr = nx * nx + ny * ny; nz = Math.sqrt(Math.max(.12, 1 - rr * .9)); nx *= .9; ny *= .9;
      } else {
        const t = clamp(-d / bevel); nx = sdPoly.nx * (1 - t); ny = sdPoly.ny * (1 - t); nz = t + .38;
      }
      const len = Math.hypot(nx, ny, nz), dot = (-.5 * nx - .66 * ny + .56 * nz) / len;
      const grad = -((x - cx) / (w || 1) + (y - cy) / (h || 1)) * 1.25;
      lv[n] = 2.75 + (dot - .56) * 3.4 + grad + (name === 'mech' && o.q.c === 'a' ? .7 : 0);
    }
  });
  G.parts = parts;
  // cast shadow and rim light between stacked parts
  const Z = n => part[n] < 0 ? -99 : parts[part[n]].q.z;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const n = j * gw + i; if (part[n] < 0 || G.glow[n]) continue;
    const z = Z(n), P = part[n];
    const above = (di, dj) => i - di >= 0 && j - dj >= 0 && part[n - dj * gw - di] !== P && Z(n - dj * gw - di) > z + .5;
    if (above(1, 1) || above(0, 1) || above(1, 0)) lv[n] -= 1.7; else if (above(2, 2) || above(0, 2)) lv[n] -= .8;
    else if ((i + 1 < gw && part[n + 1] >= 0 && part[n + 1] !== P && Z(n + 1) > z + .5) || (j + 1 < gh && part[n + gw] >= 0 && part[n + gw] !== P && Z(n + gw) > z + .5)) lv[n] -= 1.1;
  }
  const D = detailApi(G, m, lean, frame);
  autoDetail(D, G, m);
  // glow colouring
  const gc = m.pal.g ? hex(m.pal.g) : WHITE, pulse = [0, .14, .28, .14][frame & 3];
  for (let n = 0; n < part.length; n++) if (G.glow[n]) {
    const v = inner[n] + pulse + BAYER4[((n / gw | 0) & 3) * 4 + (n % gw & 3)] * .14;
    G.col[n] = v > .8 ? WHITE : v > .5 ? mix(gc, WHITE, .66) : v > .16 ? mix(gc, WHITE, .14) : mul(gc, .78);
  }
  if (DETAIL[name]) DETAIL[name](D, frame);
  // resolve to pixels
  const c = mkCanvas(gw, gh), g = c.getContext('2d'), img = g.createImageData(gw, gh), px = img.data, fill = new Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const n = j * gw + i; if (part[n] < 0) continue;
    const R = ramp(m.pal[parts[part[n]].q.c]);
    fill[n] = G.col[n] || R[clamp(Math.round(lv[n] + BAYER4[(j & 3) * 4 + (i & 3)] * (m.boss ? .55 : .28)), 0, 5)];
  }
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const n = j * gw + i; let col = fill[n];
    if (!col) {
      // selective outline: dark hue of the neighbour, a bit lighter on the lit (top-left) side
      let q = -1, lit = false;
      if (j > 0 && fill[n - gw]) q = n - gw; else if (i > 0 && fill[n - 1]) q = n - 1;
      else if (j + 1 < gh && fill[n + gw]) { q = n + gw; lit = true; } else if (i + 1 < gw && fill[n + 1]) { q = n + 1; lit = true; }
      if (q < 0) continue;
      const k = parts[part[q]].q.c, R = ramp(m.pal[k]);
      col = isShot && k === 'g' ? mix(mul(hex(m.pal.g), .34), INK, .3) : lit && !m.boss ? mix(R.line, R[1], .25) : R.line;
    }
    px[n * 4] = col[0]; px[n * 4 + 1] = col[1]; px[n * 4 + 2] = col[2]; px[n * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

// Drawing in model units onto the grid, for hand detail. Coordinates are unleaned; leaning follows the part under them.
function detailApi(G, m, lean, frame) {
  const { u, gw, gh, half, top, part } = G;
  const zAt = (x, y) => { let z = 8; for (const q of m.parts) if (sdPoly(q.p, x, y) <= .5) z = Math.max(z === 8 ? q.z : z, q.z); return z; };
  const at = (x, y) => {
    if (lean) x = leanX(x, zAt(x, y), lean);
    const i = Math.floor(x / u + (x < 0 ? -.001 : .001)) + half, j = Math.floor(y / u) - top;
    return i < 0 || j < 0 || i >= gw || j >= gh ? -1 : j * gw + i;
  };
  const rgb = c => typeof c === 'string' ? hex(c) : c;
  const api = {
    G, at, frame, u,
    put(n, c) { if (n >= 0 && part[n] >= 0) G.col[n] = rgb(c); },
    px(x, y, c) { api.put(at(x, y), c); },
    shade(x, y, d) { const n = at(x, y); if (n >= 0 && part[n] >= 0) G.lv[n] += d; },
    walk(x1, y1, x2, y2, fn) { const k = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) / u)); let last = -2; for (let s = 0; s <= k; s++) { const x = x1 + (x2 - x1) * s / k, y = y1 + (y2 - y1) * s / k, n = at(x, y); if (n !== last) fn(x, y, n, s); last = n; } },
    line(x1, y1, x2, y2, c) { api.walk(x1, y1, x2, y2, (x, y, n) => api.put(n, c)); },
    groove(x1, y1, x2, y2) { const seen = new Set(); api.walk(x1, y1, x2, y2, (x, y, n) => { if (n < 0 || part[n] < 0 || G.glow[n]) return; G.lv[n] -= 1.5; seen.add(n); const b = n + gw; if (b < part.length && part[b] === part[n] && !seen.has(b)) G.lv[b] += .7; }); },
    rivet(x, y) { const n = at(x, y); if (n < 0 || part[n] < 0 || G.glow[n]) return; G.lv[n] += 1.6; if (n + gw + 1 < part.length && part[n + gw + 1] === part[n]) G.lv[n + gw + 1] -= 1.8; },
    rect(x, y, w, h, c) { for (let b = y + u / 2; b < y + h; b += u) for (let a = x + u / 2; a < x + w; a += u) api.px(a, b, c); },
    hazard(x, y, w, h, c1 = '#ffc62e', c2 = '#2a1a30') { for (let b = y + u / 2; b < y + h; b += u) for (let a = x + u / 2; a < x + w; a += u) api.px(a, b, (Math.floor((a + b) / (u * 2)) & 1) ? c1 : c2); },
    stamp(x, y, rows, pal) {
      let cell = 2;
      if (u < 1.5) { // hi-res poster render: smooth the hand-placed texels with Scale2x
        const at2 = (j, i) => (rows[j] || '')[i] || '.', out = [];
        rows.forEach((row, j) => { let a = '', b = ''; for (let i = 0; i < row.length; i++) { const P = row[i], A = at2(j - 1, i), B = at2(j, i + 1), C = at2(j, i - 1), Dn = at2(j + 1, i); a += (C === A && C !== Dn && A !== B ? A : P) + (A === B && A !== C && B !== Dn ? B : P); b += (Dn === C && Dn !== B && C !== A ? C : P) + (B === Dn && B !== A && Dn !== C ? Dn : P); } out.push(a, b); });
        rows = out; cell = 1;
      }
      rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (pal[row[i]]) api.rect(x + i * cell, y + j * cell, cell, cell, pal[row[i]]); });
    },
    disc(x, y, r, c) { for (let b = -r; b <= r; b += u) for (let a = -r; a <= r; a += u) if (a * a + b * b <= r * r) api.px(x + a, y + b, c); },
    eye(x, y, r, c) { const k = hex(c), dk = mix(mul(k, .3), INK, .5); api.disc(x, y, r + u, dk); api.disc(x, y, r, k); api.disc(x, y + (frame === 2 ? u : 0), r * .55, mix(k, WHITE, .6)); api.px(x - r * .4, y - r * .45, WHITE); },
    spark(x, y, c = '#ffffff') { api.px(x, y, c); if (u < 1.5) { api.px(x - u, y, c); api.px(x, y - u, c); } },
    mir(fn) { fn(1); fn(-1); }
  };
  return api;
}
function autoDetail(D, G, m) {
  const big = m.box[2] - m.box[0] > 90;
  G.parts.forEach(o => {
    const q = o.q; if (m.name === 'mech' || q.c === 'g' || q.c === 'w' && m.group === 'enemies' && WINGED[m.name]) return;
    const { cx, cy, w, h } = o;
    if (m.group === 'bullets' || m.group === 'effects') return;
    if (!q.disc && w >= (big ? 24 : 16) && h >= (big ? 20 : 12)) {
      const k = G.parts.indexOf(o), own = (x, y) => { const n = D.at(x, y); return n >= 0 && G.part[n] === k; };
      // panel seam and rivets
      const sy = cy + h * .17;
      for (let x = cx - w / 2 + 3; x < cx + w / 2 - 2; x += D.u) if (own(x, sy) && own(x, sy + D.u)) { D.shade(x, sy, -1.3); D.shade(x, sy + D.u, .7); }
      const p = o.p; for (let i = 0; i < p.length; i += 2) { const dx = cx - p[i], dy = cy - p[i + 1], l = Math.hypot(dx, dy) || 1, k2 = big ? 7 : 4.5, x = p[i] + dx / l * k2, y = p[i + 1] + dy / l * k2; if (own(x, y)) D.rivet(x, y); }
    }
    if ((q.c === 'a' || q.c === 'b' || q.c === 'w') && w > 8) {
      // specular glint toward the lit corner
      const x = cx - w * (q.disc ? .24 : .26), y = cy - h * (q.disc ? .27 : .24), n = D.at(x, y);
      if (n >= 0 && G.parts[G.part[n]] === o) { D.shade(x, y, 2.4); D.shade(x + D.u, y, 1.2); D.shade(x, y + D.u, 1.2); }
    }
  });
}

// ---------------------------------------------------------------- hand detail per model
const CY = '#8ff6ff', HOT = '#fff6d0', NIGHT = '#141030';
const DETAIL = {
  mech(D, f) {
    const flick = f & 1;
    D.mir(s => {
      // cannons: muzzle, cooling rings, sight light
      D.rect(s > 0 ? 17 : -20, -30, 3, 3, NIGHT); for (const y of [-24, -20, -16]) D.groove(s * 16, y, s * 21, y); D.px(s * 17, -27, '#c8d6ff');
      D.px(s * 19, -5, flick ? '#ff6a50' : '#ffd23f');
      // shoulder pads: chevron and trim
      D.line(s * 13, -8, s * 19, -12, '#fff2b0'); D.line(s * 19, -12, s * 24, -8, '#ffc83d'); D.rivet(s * 16, -3); D.rivet(s * 21, 0);
      // wings: red stripe edge and marking
      D.line(s * 14, 4, s * 25, 13, '#ffd9c0'); D.line(s * 23, 15, s * 27, 18, '#fff6e0');
      // chest wings vents
      D.line(s * 17, -8, s * 24, -10, NIGHT); D.line(s * 17, -4, s * 23, -6, NIGHT);
      // legs: knee, ankle, feet
      D.groove(s * 4, 21, s * 14, 21); D.groove(s * 4, 29, s * 14, 29); D.rect(s > 0 ? 7 : -11, 23, 4, 3, CY); D.px(s * 9, 23, '#ffffff'); D.hazard(s > 0 ? 4 : -12, 33, 8, 2);
    });
    // chest: hand-placed armour, red collar, reactor in a blue socket
    const core = f === 2 ? '#ffffff' : '#c8ffff';
    D.stamp(-10, -6, ['kHHrkkrLLk', 'kHWWrrWLLk', 'kWWkkkkLSk', 'kWkBCcBkSk', 'kLkBccBkSk', '.kLkkkkSk.', '.kyykkyyk.', '..kBBbbk..'],
      { k: '#181238', H: '#fffdf4', W: '#e6eaf8', L: '#b4bcdc', S: '#7c80ae', r: '#ff5238', B: '#2f6fe0', b: '#23408e', C: core, c: f & 1 ? '#8ff6ff' : '#39d8ff', y: '#ffc83d' });
    // head: hand-placed texels
    D.stamp(-8, -20, ['.kkkkkk.', 'kHHyyHLk', 'kWWyyWLk', 'kkkkkkkk', 'kCCVVVVk', 'kkVVVVkk', '.kLkkLk.', '..kkkk..'],
      { k: '#181238', H: '#fffdf0', y: '#ffc83d', W: '#e4e8f8', L: '#9aa4cc', C: f === 2 ? '#ffffff' : '#b8fcff', V: '#22c4f0' });
    D.px(-5 + f * 2.6, -11, '#ffffff'); D.mir(s => D.line(s * 9, -10, s * 11, -5, '#181238'));
  },
  drone(D, f) { D.eye(0, 3, 4, '#ffd23f'); D.mir(s => { D.line(s * 3, -5, s * 8, -2, NIGHT); D.px(s * 16, -5, '#fff2b0'); D.groove(s * 9, 0, s * 19, -2); }); D.groove(-6, -5, 6, -5); },
  wasp(D) { D.mir(s => { D.line(s * 7, -4, s * 19, -12, '#ffffff'); D.line(s * 6, 2, s * 14, 9, '#eaffff'); D.eye(s * 3.2, 9, 2, '#ff3d5a'); D.px(s * 3, 14, '#ffe0a0'); }); D.spark(-3, -13); },
  tank(D) { D.mir(s => { for (let y = -17; y <= 17; y += 6) D.px(s * 14, y, NIGHT); D.hazard(s > 0 ? 6 : -11, 9, 5, 4); D.rivet(s * 8, -11); }); D.groove(-6, -1, 6, -1); D.px(-1, 21, NIGHT); D.px(1, 21, NIGHT); D.eye(0, -2, 2.6, '#ff4f4f'); },
  spinner(D) { D.eye(0, 0, 4, '#7dffd0'); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; D.px(Math.cos(a) * 17, Math.sin(a) * 17, HOT); D.rivet(Math.cos(a + .78) * 7.5, Math.sin(a + .78) * 7.5); } },
  bomber(D, f) { D.mir(s => { D.disc(s * 23, -4, 3.4, NIGHT); D.line(s * 23 - 3, -4 + (f & 1 ? 3 : -3), s * 23 + 3, -4 + (f & 1 ? -3 : 3), '#aab6c9'); D.disc(s * 23, -4, 1.4, '#ffd23f'); D.line(s * 13, -13, s * 33, -17, '#ffd0b0'); D.hazard(s > 0 ? 28 : -36, -4, 8, 3); D.groove(s * 14, -12, s * 16, 8); }); D.rect(-4, -13, 8, 4, '#2a6ea8'); D.px(-3, -12, CY); D.eye(0, 8, 2.6, '#ffb52e'); },
  jelly(D, f) { D.mir(s => { D.eye(s * 6, 4, 2.4, '#ffffff'); D.px(s * 6, 4, '#3a1050'); D.px(s * 12, -2, '#ffe6f6'); }); D.line(-11, -3, -4, -5, '#ffe6f6'); D.spark(-9, 0); for (const x of [-8, -3, 3, 8]) D.px(x, 11, '#ffd1ec'); D.eye(0, 8, 2.4, f & 2 ? '#d8ffff' : '#9dfcff'); },
  sniper(D, f) { D.eye(0, -3, 3.4, '#ff3d5a'); for (const y of [9, 14, 19]) D.groove(-3, y, 3, y); D.px(0, 26, f & 1 ? '#ff5a3c' : '#ffd23f'); D.mir(s => D.line(s * 9, -10, s * 16, -15, '#c8fff4')); },
  mine(D, f) { D.eye(0, 0, 3.6, f < 2 ? '#ff4d4d' : '#ffb04d'); for (let i = 0; i < 8; i++) D.px(Math.cos(i / 8 * TAU) * 14, Math.sin(i / 8 * TAU) * 14, '#c8d0e8'); },
  splitter(D) { D.mir(s => { D.eye(s * 9, 1, 2.6, '#ff4f6a'); D.line(s * 5, -8, s * 12, -5, '#d8f0a0'); D.px(s * 4, 8, NIGHT); D.px(s * 7, 9, NIGHT); }); D.groove(0, -13, 0, 14); },
  splitling(D) { D.eye(0, 2, 2.6, '#ff4f6a'); },
  weaver(D) { D.mir(s => { D.eye(s * 3.6, 3, 1.8, '#fff07a'); D.line(s * 12, -2, s * 28, -12, '#ffd8ee'); D.rivet(s * 17, 13); }); D.groove(-7, -5, 7, -5); },
  snakehead(D) { D.mir(s => { D.eye(s * 5.5, 2, 2.6, '#ff4f6a'); D.line(s * 3, -3, s * 9, -1, NIGHT); D.px(s * 3, 13, '#fffbe0'); D.px(s * 3, 15, '#fffbe0'); D.px(s * 2, -8, NIGHT); }); D.groove(0, -11, 0, -4); },
  snakebody(D, f) { D.disc(0, 0, 2.6, f & 2 ? '#ff8a6a' : '#e4d04a'); D.px(-1, -1, '#ffffff'); for (const a of [0, 1, 2, 3, 4, 5]) D.rivet(Math.cos(a) * 9.5, Math.sin(a) * 9.5); },
  courier(D, f) { D.eye(0, 0, 4.4, '#6dfcff'); D.mir(s => { D.line(s * 10, -6, s * 24, -12, '#ffffff'); D.line(s * 12, -1, s * 22, -4, '#c8d8ff'); }); D.spark(f < 2 ? -7 : 7, -8); },
  mini_gunship(D, f) {
    D.mir(s => { D.hazard(s > 0 ? 38 : -46, -18, 8, 6); D.groove(s * 24, -24, s * 34, 10); D.groove(s * 36, -28, s * 46, -4); D.px(s * 42, 20, NIGHT); D.px(s * 42, 18, NIGHT); D.px(s * 50, -29, f & 1 ? '#ff5a3c' : '#80ff90'); D.eye(s * 28, -10, 3, '#ff3d3d'); });
    D.rect(-8, -24, 16, 6, '#1a3a68'); D.line(-8, -24, 7, -24, CY); D.line(-5 + f * 2, -19, -3 + f * 2, -24, '#ffffff'); D.eye(0, 10, 4.6, '#ff3d3d'); for (let x = -10; x <= 10; x += 4) D.rect(x - 1, -3, 2, 2, x % 8 ? HOT : NIGHT);
  },
  mini_crab(D, f) {
    D.mir(s => { D.eye(s * 8, 15, 2.6, '#ff3d5a'); D.line(s * 9, 7, s * 4, 10, NIGHT); for (let i = 0; i < 3; i++) D.px(s * (48 - i * 3), 24 + i * 6, '#fff2c0'); D.line(s * 34, 20, s * 47, 20, '#ffc890'); D.groove(s * 14, -12, s * 24, 4); D.rivet(s * 20, -4); });
    for (let x = -6; x <= 6; x += 4) D.rect(x - 1, 21, 2, 3, '#fffbe0'); D.hazard(-9, -8, 18, 4);
  },
  mini_eye(D, f) {
    const gaze = [0, -3, 0, 3][f]; D.disc(0, 1, 20, '#f0e6ff'); D.disc(-3, -2, 15, '#fffaff'); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .3; D.line(Math.cos(a) * 20, 1 + Math.sin(a) * 20, Math.cos(a) * 13, 1 + Math.sin(a) * 13, '#e0668c'); }
    D.disc(gaze, 4, 12, '#5a1a6e'); D.disc(gaze, 4, 10, '#ff5fa2'); D.disc(gaze, 5, 7, '#c02a80'); D.disc(gaze, 4, 4.6, '#1a0820'); D.disc(gaze - 4, 0, 2.6, '#ffffff'); D.px(gaze + 4, 8, '#ffd0ea');
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .26; D.line(Math.cos(a) * 31, Math.sin(a) * 31, Math.cos(a) * 44, Math.sin(a) * 44, i % 2 ? '#c89cff' : '#a878ee'); }
  },
  boss_compactor(D, f) {
    D.mir(s => { D.eye(s * 19, -30, 5.5, '#ff5a3c'); D.line(s * 8, -42, s * 30, -36, NIGHT); D.line(s * 8, -40, s * 30, -34, NIGHT);
      for (let y = -48 + f * 4.5; y < 38; y += 18) { D.line(s * 56, y, s * 68, y, '#e8ecf8'); D.line(s * 56, y + 3, s * 68, y + 3, NIGHT); }
      D.hazard(s > 0 ? 62 : -82, 48, 20, 6); for (let i = 0; i < 5; i++) D.rivet(s * (14 + i * 6), -46); D.rect(s > 0 ? 22 : -30, -68, 8, 4, NIGHT); D.px(s * 24, -71 - f, '#8a80a0'); });
    D.hazard(-34, 0, 68, 6); D.rect(-14, -14, 28, 8, NIGHT); for (let x = -12; x < 12; x += 6) D.rect(x, -12, 3, 4, f & 1 ? '#ffd23f' : '#ff8a2a'); D.groove(-40, -48, -30, -4); D.groove(40, -48, 30, -4);
    for (const x of [-20, -7, 7, 20]) D.line(x - 3, 12, x - 1, 20, '#ffffff');
  },
  boss_anchor(D, f) {
    D.eye(0, 6, 5.5, '#ffd84a'); D.mir(s => { for (let y = -52; y < 24; y += 12) { D.rect(s > 0 ? 28 : -32, y, 4, 4, (y / 12 + f) & 1 ? '#ffe35a' : '#7a5a20'); } D.hazard(s > 0 ? 44 : -60, -50, 16, 6); D.groove(s * 16, -86, s * 22, 70); D.line(s * 20, -88, s * 32, -58, '#b8d8f8'); D.disc(s * 52, -12, 3, '#ffd84a'); D.px(s * 51, -13, '#ffffff'); });
    for (const y of [-68, 44]) for (let i = 0; i < 10; i++) D.rivet(Math.cos(i / 10 * TAU) * 13, y + Math.sin(i / 10 * TAU) * 13);
    D.line(-10, -24, 9, -24, CY); D.rect(-10, -22, 20, 5, '#1a3a68'); D.line(-7 + f * 3, -17, -5 + f * 3, -23, '#ffffff'); D.groove(-20, 60, 20, 60); D.groove(-28, 34, 28, 34);
  },
  boss_scorpion(D, f) {
    D.mir(s => { D.eye(s * 8, 26, 3.6, '#a6ff4d'); D.eye(s * 17, 20, 2.2, '#a6ff4d'); D.line(s * 62, 66, s * 74, 90, '#fff0b0'); D.line(s * 52, 62, s * 47, 78, '#fff0b0'); D.line(s * 58, 40, s * 74, 40, '#ffd890'); D.groove(s * 10, -40, s * 16, 36); D.rivet(s * 66, 52); D.rivet(s * 76, 60); D.px(s * 4, 40, '#fffbe0'); D.px(s * 4, 42, '#fffbe0'); });
    for (let y = -38; y < 30; y += 8) D.spark(0, y, '#ffe4a0'); D.disc(0, -90, 3, f & 1 ? '#ffffff' : '#d8ff80'); D.line(-4, -94, -2, -74, '#fffbe0');
  },
  boss_mantis(D, f) {
    D.mir(s => { for (const [x, y] of [[74, -86], [96, -66], [84, -38]]) { D.line(s * 18, -20, s * (x * .94), y * .94, '#f4fffc'); D.line(s * 40, -38, s * (x - 6), y + 14, '#8fc8c0'); }
      D.eye(s * 18, 30, 6.5, '#ff4f8a'); D.line(s * 56, 34, s * 46, 80, '#fbffc8'); D.line(s * 20, -10, s * 58, -18, '#a8e870'); D.line(s * 7, 50, s * 3, 56, NIGHT); D.groove(s * 8, -30, s * 14, 16); D.rivet(s * 62, 34); });
    D.groove(0, -102, 0, 20); for (const y of [-92, -74, -56]) D.hazard(-9, y - 2, 18, 4, '#e9f07a', '#35703a');
  },
  boss_cryo(D, f) {
    D.mir(s => { D.eye(s * 6, -54, 2.6, '#4df3ff'); for (const [a, b, c, d] of [[64, -58, 78, -84], [84, -48, 104, -64], [10, -86, 17, -62], [82, 42, 86, 62], [96, 44, 101, 58]]) D.line(s * a, b, s * c, d, '#ffffff'); D.groove(s * 40, -52, s * 46, 10); D.line(s * 78, 6, s * 104, 8, '#e8fbff'); D.rivet(s * 90, 24); D.rivet(s * 84, 34); D.rect(s > 0 ? 40 : -48, -20, 8, 4, f & 1 ? '#c8ffff' : '#4df3ff'); });
    D.disc(0, -16, 9, '#2ac8f0'); D.disc(-1, -17, 6, '#8ff6ff'); D.disc(-2, -18, [2.5, 3.5, 4.5, 3.5][f], '#ffffff'); for (let i = 0; i < 12; i++) D.rivet(Math.cos(i / 12 * TAU) * 12.5, -16 + Math.sin(i / 12 * TAU) * 12.5); D.line(-30, 14, 0, 30, '#e8fbff'); D.line(30, 14, 0, 30, '#e8fbff');
  },
  boss_furnace(D, f) {
    for (let y = 17; y < 36; y += 2) for (let x = -26; x < 27; x += 2) { if (((x + 40) % 16) < 6) continue; const v = Math.sin(x * .35 + f * 1.6) + Math.sin(y * .5 - f * 1.6 + x * .12); D.px(x, y, v > .9 ? '#fffbe0' : v > 0 ? '#ffd23f' : v > -.8 ? '#ff8a2a' : '#d8461f'); }
    D.mir(s => { for (let y = -42; y < -12; y += 6) D.line(s * 64, y, s * 76, y, y / 6 & 1 ? '#fff2b0' : '#ff6a13'); D.hazard(s > 0 ? 52 : -88, -68, 36, 5); D.eye(s * 26, -36, 3.6, '#ffd23f'); D.line(s * 14, -48, s * 40, -56, NIGHT);
      D.rect(s > 0 ? 22 : -34, -96, 12, 3, NIGHT); D.disc(s * 28, -95 - (f % 2) * 2, 2.6, f & 2 ? '#ff8a2a' : '#ffd23f'); for (let y = -44; y < 30; y += 12) D.rivet(s * 52, y); D.disc(s * 50, 44, 2, '#ffd23f'); D.groove(s * 44, -10, s * 56, -10); });
    for (let x = -36; x <= 36; x += 8) D.rivet(x, -70); D.line(-30, -62, -10, -62, '#d8b0a0'); D.line(10, -62, 30, -62, '#d8b0a0');
  },
  boss_valkyrie(D, f) {
    D.mir(s => { for (const [x, y] of [[78, -58], [66, -64], [70, -38]]) D.line(s * 14, -12, s * x, y, '#b8bcd8'); for (const [x, y] of [[76, -22], [66, -10], [52, -4]]) D.line(s * 18, -2, s * x, y, '#d89a30'); D.line(s * 14, 8, s * 50, 8, '#c8cce8'); D.line(s * 10, -40, s * 24, -55, '#fffbe0'); D.disc(s * 40, -40, 2.6, '#e23a6e'); D.px(s * 39, -41, '#ffffff'); });
    D.disc(0, -36, 6, '#ffe0c8'); D.line(-6, -40, 5, -40, '#b08a3a'); D.px(-3, -36, NIGHT); D.px(3, -36, NIGHT); D.px(-1, -32, '#e23a6e'); D.px(1, -32, '#e23a6e'); D.rect(-5, -46, 10, 4, '#ffe08a'); D.spark(0, -45);
    D.disc(0, -8, 3, f & 1 ? '#ffffff' : '#ffb0ea'); for (let y = -18; y < 62; y += 8) D.rivet(30, y); D.line(29, -16, 29, 60, '#fffbe0'); D.line(27, 68, 30, 84, '#ffffff'); D.line(-8, 30, 0, 56, '#ff86b0'); D.groove(0, 18, 0, 50);
  },
  boss_satellite(D, f) {
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + TAU / 8, c = Math.cos(a), s = Math.sin(a), q = (u, v) => [c * u - s * v, s * u + c * v];
      for (let u = 70; u <= 108; u += 7) D.line(...q(u, -20), ...q(u, 20), '#8fb0ff'); for (const v of [-11, 11]) D.line(...q(66, v), ...q(110, v), '#16285c');
      for (let i = 0; i < 5; i++) D.px(...q(68 + i + f * 9, -18 + i * 2), '#e8f4ff'); D.disc(...q(110, 0), 2, (k + f) & 1 ? '#ff5a3c' : '#80ff90'); D.rivet(...q(48, 0)); }
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; D.px(Math.cos(a) * 36, Math.sin(a) * 36, (i + f) % 3 ? '#4a5478' : '#ffd23f'); }
    D.disc(0, 0, 11, '#8a1030'); D.disc(0, 0, 8, '#ff3d5a'); D.disc(0, 0, [3, 4, 5.5, 4][f], '#ffd0d8'); D.disc(-3, -3, 2, '#ffffff');
  },
  boss_hive(D, f) {
    D.mir(s => { for (const [x, y] of [[84, -88], [110, -62], [88, -34]]) D.line(s * 30, -40, s * x, y, '#fff6d8'); D.line(s * 34, -6, s * 94, -8, '#fff6d8'); D.line(s * 50, -60, s * 92, -68, '#d8b878'); D.eye(s * 19, 34, 7, '#a4ff3d'); D.eye(s * 7, 24, 2.6, '#a4ff3d'); D.line(s * 9, 58, s * 9, 72, '#ffffff'); D.rivet(s * 46, 46); D.rivet(s * 52, 36); });
    for (const y of [28, 40, 50]) { D.groove(-28, y, -8, y + 4); D.groove(8, y + 4, 28, y); } D.hazard(-30, -44, 60, 5, '#ffc63d', '#3a1c34');
    D.disc(-24, -92, 2.6, '#fff2b0'); D.disc(24, -92, 2.6, '#fff2b0'); if (f & 1) { D.spark(-15, -74); D.spark(15, -88); }
  },
  boss_omega(D, f) {
    D.mir(s => { D.line(s * 30, -34, s * 94, -92, '#ff5a78'); D.line(s * 34, -26, s * 110, -44, '#c0305a'); D.line(s * 96, -92, s * 120, -42, '#ff8aa0');
      for (let i = 0; i < 4; i++) D.disc(s * (44 + i * 15), -34 - i * 11 + i * i, 2, (i + f) % 4 ? '#8a2070' : '#ffb0ff');
      D.line(s * 40, -45, s * 60, -49, '#ffc0c8'); D.line(s * 7, -56, s * 30, -88, '#fff2b0'); D.eye(s * 6, -48, 2.6, '#ff4fd8'); D.line(s * 14, -30, s * 38, -16, '#6a78a8'); D.line(s * 16, 34, s * 30, 36, '#c8d0f0'); D.rivet(s * 36, -38); D.rivet(s * 26, 24); D.rivet(s * 22, 88); D.disc(s * 57, 58, 2.4, '#ffd0ff'); });
    D.disc(0, -4, 8.5, '#c01890'); D.disc(-1, -5, 6, '#ff4fd8'); D.disc(-1, -5, [2.5, 3.5, 4.5, 3.5][f], '#ffffff'); for (let i = 0; i < 12; i++) D.px(Math.cos(i / 12 * TAU + f * .13) * 12, -4 + Math.sin(i / 12 * TAU + f * .13) * 12, '#ffc83d');
  },
  bot_buzz(D, f) { D.eye(0, -2, 2.6, '#39e5ff'); D.mir(s => { D.line(s * 5, -3 + (f & 1) * 3, s * 14, -7 + (f & 1) * 3, '#ffffff'); D.px(s * 5, 3, NIGHT); }); },
  bot_patch(D, f) { D.mir(s => D.eye(s * 13, 0, 1.6, f & 1 ? '#d8ffe0' : '#6dff9e')); D.rivet(-6, -6); D.rivet(6, 6); },
  bot_magnus(D, f) { D.mir(s => { D.hazard(s > 0 ? 4 : -10, -10, 6, 3); if (f & 1) D.px(s * 7, -12, '#c8ffff'); }); D.eye(0, 6, 2, '#7fe7ff'); },
  bot_bulwark(D) { D.line(-9, -9, 8, -9, '#c8e8ff'); D.eye(0, 4, 2.6, '#9be8ff'); D.mir(s => D.rivet(s * 10, -5)); },
  bot_zapper(D, f) { D.disc(0, -13, 2, f & 1 ? '#ffffff' : '#d8b8ff'); for (const y of [-10, -7]) D.line(-2, y, 2, y, '#ffe890'); D.mir(s => D.px(s * 11, 8, '#ffc83d')); },
  bot_dozer(D) { D.hazard(-10, -12, 20, 4); D.mir(s => { for (let y = -5; y < 10; y += 4) D.line(s * 7, y, s * 11, y, NIGHT); }); D.eye(0, 3, 2, '#ffe35a'); },
  shot_fist(D) { D.line(-9, -6, -9, 3, '#ffffff'); D.px(0, 7, '#8ff3ff'); D.hazard(-4, 13, 8, 2); },
  shot_saw(D) { D.disc(0, 0, 2, '#8ff3ff'); for (let i = 0; i < 9; i++) D.px(Math.cos(i / 9 * TAU) * 10, Math.sin(i / 9 * TAU) * 10, '#ffffff'); },
  capsule(D, f) { D.disc(0, 0, 14, '#20306a'); D.disc(-2, -2, 10, '#2c4a94'); for (let i = 0; i < 12; i++) D.px(Math.cos(i / 12 * TAU) * 19, Math.sin(i / 12 * TAU) * 19, (i + f) % 3 ? '#b07818' : '#ffffff');
    D.line(-10, -6, -4, -11, '#8fc0ff'); D.line(f * 6 - 10, 10, f * 6, -10, '#5a86d0'); for (const [x, y, w] of [[-2, -9, 4], [-4, -5, 8], [-9, -1, 18], [-5, 3, 10], [-7, 7, 4], [3, 7, 4]]) D.rect(x, y, w, 4, y < 0 ? '#fff6b0' : '#ffc83d'); D.px(-1, -7, '#ffffff'); },
  bolt(D, f) { D.spark([-4, 0, 3, 0][f], [-3, -5, 0, 3][f]); },
  bigbolt(D, f) { D.disc(0, 0, 2.4, '#fff2b0'); D.spark([-6, 0, 6, 0][f], [-4, -8, 2, 5][f]); },
  pixel(D, f) { const q = [[-4, -4], [4, -4], [4, 4], [-4, 4]][f]; D.spark(q[0] - 1, q[1] - 1); D.px(q[0] + 1, q[1] - 1, '#ffffff'); },
  repair(D) { D.line(-7, -8, 5, -8, '#ffffff'); D.px(-1, -6, '#ffb0b8'); }
};

// ---------------------------------------------------------------- sprites
const ANIM = new Set(['mech', 'jelly', 'tank', 'bomber', 'capsule', 'bolt', 'bigbolt', 'pixel', 'bot_buzz', 'bot_patch', 'bot_zapper', 'bot_magnus']);
const sprites = new Map();
function sprite(name) {
  let s = sprites.get(name); if (s) return s;
  const m = MODELS[name];
  const still = (m.group === 'world') || (m.group === 'bullets' && name !== 'shot_saw' && name !== 'shot_ball' && !m.parts.some(q => q.c === 'g'));
  const n = still ? 1 : 4, G = grid(m, PX);
  const frames = []; for (let f = 0; f < n; f++) frames.push(render(name, PX, f, 0));
  s = { frames, fps: m.group === 'bullets' ? 12 : WINGED[name] ? 12 : name === 'mech' || m.boss ? 7 : 8, px: PX, smooth: false, w: G.gw * PX, h: G.gh * PX, ox: G.half * PX, oy: -G.top * PX };
  if (name === 'mech') s.banks = [-2, -1, 0, 1, 2].map(l => l ? [0, 1, 2, 3].map(f => render(name, PX, f, l)) : frames);
  if (PICKUP[name]) s = shine(s);
  sprites.set(name, s); return s;
}
const PICKUP = { bolt: 1, bigbolt: 1, pixel: 1, capsule: 1, repair: 1 };
function shine(s) {
  const all = Array.from({ length: 8 }, (_, i) => { const src = s.frames[i % s.frames.length]; if (i > 3) return src; const c = mkCanvas(src.width, src.height), g = c.getContext('2d'); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,255,240,.9)'; const d = (i + .5) / 4 * (c.width + c.height); for (let y = 0; y < c.height; y++) g.fillRect(Math.round(d - y) - 1, y, 3, 1); return c; });
  return Object.assign(s, { frames: all, fps: 11 });
}
// ---------------------------------------------------------------- enemy bullets
// canvas from a per-texel colour function (returns [r,g,b] or null), coordinates in texels from the centre
function paint(w, h, fn) {
  const c = mkCanvas(w, h), g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const col = fn(i + .5 - w / 2, j + .5 - h / 2, i, j); if (!col) continue;
    const n = (j * w + i) * 4; d[n] = col[0]; d[n + 1] = col[1]; d[n + 2] = col[2]; d[n + 3] = col.length > 3 ? col[3] : 255;
  }
  g.putImageData(img, 0, 0); return c;
}
const bullets = new Map();
function bullet(type, color) {
  const key = type + color; let s = bullets.get(key); if (s) return s;
  const c = hex(color), edge = mix(mul(c, .22), [14, 4, 30], .55), deep = mix(mul(c, .74), [70, 20, 150], .2), lite = mix(c, [255, 244, 170], .45), core = mix(c, [255, 255, 244], .9), white = [255, 255, 255];
  const R = BULLET_TYPES[type];
  // shade inside a shape: q = 0 centre .. 1 edge, (lx,ly) = direction toward the lit side
  const glossy = (q, lx, ly, f) => { const lit = -(lx * .6 + ly * .8); if (q < (f ? .6 : .48)) return q < .34 || lit > 0 ? white : core; if (q < .72) return lit > .25 ? core : lit > -.2 ? lite : c; return lit > .55 ? lite : lit < -.35 ? deep : c; };
  let w, h, make;
  if (type === 'needle' || type === 'shard') {
    const rx = type === 'needle' ? 3.1 : 3.6, ry = type === 'needle' ? 7.4 : 6.2; w = 10; h = 18;
    make = f => paint(w, h, (x, y) => {
      const dist = (a, b) => type === 'needle' ? Math.hypot(x / a, y / b) : Math.pow(Math.pow(Math.abs(x / a), 1.15) + Math.pow(Math.abs(y / b), 1.15), 1 / 1.15);
      if (dist(rx, ry) > 1.04) return null; const q = dist(rx - 1, ry - 1.2); if (q > 1.04) return edge;
      if (type === 'shard') return Math.abs(x) < 1 && Math.abs(y) < (f ? 3.5 : 2.5) ? white : x < 0 ? (y < 0 ? core : lite) : (y < 0 ? c : deep);
      return glossy(q, x / rx, y / ry, f);
    });
  } else if (type === 'star') {
    w = h = 12;
    make = f => { const p = [], q = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i / 10 * TAU + f * TAU / 20, r = i % 2 ? 3.1 : 5.4; p.push(Math.cos(a) * r, Math.sin(a) * r); } return paint(w, h, (x, y) => { const d = sdPoly(p, x, y); if (d > 1) return null; if (d > -.15) return edge; const r = Math.hypot(x, y); return r < 1.9 ? white : r < 2.9 ? core : x + y < 0 ? lite : x + y > 3 ? deep : c; }); };
  } else if (type === 'ring') {
    w = h = 12;
    make = f => paint(w, h, (x, y) => { const r = Math.hypot(x, y); if (r > 5.8) return null; if (r > 4.75) return edge; if (r > 3.6) return x + y < -2 ? lite : x + y > 3 ? deep : c; if (r > 2.2) return f && x * y > 0 ? white : core; if (r > 1.2) return c; return mix(edge, c, .3); });
  } else {
    const rr = type === 'big' ? 7 : 4.2; w = h = type === 'big' ? 14 : 10;
    make = f => paint(w, h, (x, y) => {
      const r = Math.hypot(x, y) / rr; if (r > 1.03) return null; const q = Math.hypot(x, y) / (rr - 1); if (q > 1.03) return edge;
      if (type === 'big') { if (Math.hypot(x + 2.4, y + 2.6) < 1.3) return white; if (q < (f ? .6 : .5)) return core; if (q < .72) return x + y > 2 ? c : lite; return x + y > 3 ? deep : x + y < -6 ? lite : c; }
      return glossy(q, x / rr, y / rr, f);
    });
  }
  s = { frames: [make(0), make(1)], fps: type === 'star' ? 14 : 9, px: PX, smooth: false, w: w * PX, h: h * PX, ox: w * PX / 2, oy: h * PX / 2 };
  bullets.set(key, s); return s;
}

// ---------------------------------------------------------------- explosions
const booms = [];
const FIRE = [[255, 255, 255], [255, 252, 196], [255, 222, 74], [255, 150, 30], [228, 68, 30], [150, 30, 52], [78, 40, 82], [112, 92, 128], [156, 142, 170]];
function boom(size) {
  if (booms[size]) return booms[size];
  const D = [22, 46, 96][size], n = [8, 9, 10][size], r = rng(31 + size), noise = noiseTile(7 + size), R = D / 2;
  const puffs = [{ x: 0, y: 0, r: R * .62, t: 0 }];
  for (let i = 0; i < [5, 8, 12][size]; i++) { const a = i * 2.4 + r(), d = R * (.22 + r() * .4); puffs.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: R * (.22 + r() * .2), t: r() * .2 + (i > 6 ? .1 : 0) }); }
  const frames = [];
  for (let f = 0; f < n; f++) {
    const k = f / (n - 1), live = puffs.map(p => { const a = clamp((k - p.t) / (1 - p.t)); return k < p.t ? null : { x: p.x * (.45 + a * .75), y: p.y * (.45 + a * .75) - a * R * .12, r: p.r * (.5 + .72 * Math.sqrt(a)), a }; }).filter(Boolean);
    frames.push(paint(D, D, (x, y, i, j) => {
      const nz = noise(i / (D / 11) + 3, j / (D / 11) - f * .7, 64), nz2 = noise(i / 3, j / 3 - f * 1.3, 64), b = BAYER4[(j & 3) * 4 + (i & 3)];
      let best = null, bd = 0, bx = 0, by = 0;
      for (const p of live) { const dx = x - p.x, dy = y - p.y, d = 1 - Math.hypot(dx, dy) / p.r + (nz - .5) * .62 + (nz2 - .5) * .22; if (d > 0 && (!best || d * (1.2 - p.a) + p.a * .1 > bd)) { bd = d * (1.2 - p.a) + p.a * .1; best = { d, a: p.a }; bx = dx / p.r; by = dy / p.r; } }
      // opening flash spikes
      if (f < 2 && size) { const an = Math.atan2(y, x), rad = Math.hypot(x, y), spike = R * (f ? .98 : .8) * Math.pow(Math.abs(Math.cos(an * 4 + .4)), 14); if (rad < spike && !best) return rad < spike * .6 ? FIRE[0] : FIRE[1]; }
      // shock ring
      if (size && f >= 1 && f <= 3 && !best) { const rad = Math.hypot(x, y), rr = R * (.55 + f * .15); if (Math.abs(rad - rr) < (size === 2 ? 1.6 : 1) && ((i + j) & 1 || f < 2)) return FIRE[f < 2 ? 1 : 2]; }
      if (!best) return null;
      // dissolve late smoke through the dither matrix
      const gone = smooth(.55, 1.08, k) * 1.25 - best.d * .55; if (gone > b + .5) return null;
      const lit = -(bx * .55 + by * .75);
      let heat = k * 8.4 - best.d * 3.0 - lit * 1.7 + (nz2 - .5) * 2.6 + .25 + b * 1.1;
      if (k > .5 && heat > 5.4) heat = 6.6 - lit * 1.8 + b * 1.2;
      let idx = clamp(Math.round(heat), 0, 8);
      if (best.d < .12 && idx > 1 && idx < 6) idx = 5;
      return FIRE[idx];
    }));
  }
  return booms[size] = { frames, fps: [23, 18, 11.5][size], px: PX, smooth: false, w: D * PX, h: D * PX, ox: D, oy: D };
}

// ---------------------------------------------------------------- live effects (all snapped to the 2px grid)
const tones = new Map();
function tone(color) { let t = tones.get(color); if (!t) { const c = hex(color[0] === '#' && color.length === 7 ? color : '#ffffff'); tones.set(color, t = { dark: css(mix(mul(c, .42), [30, 10, 80], .35)), mid: css(c), lite: css(mix(c, [255, 248, 190], .5)), core: css(mix(c, WHITE, .86)), rgb: c }); } return t; }
function spark(g, x, y, size, color, life, rot = 0) {
  const t = tone(color), a = snap(x), b = snap(y);
  if (life > .66) { const s = size > 5 ? 4 : 2; g.fillStyle = t.mid; g.fillRect(a - s - 2, b - 1 - 1, s * 2 + 4, 2); g.fillRect(a - 2, b - s - 2, 2, s * 2 + 4); g.fillStyle = '#fff'; g.fillRect(a - 2, b - 2, 4, 4); }
  else if (life > .3) { const s = size > 4 ? 4 : 2; g.fillStyle = t.dark; g.fillRect(a, b, s + 2, s + 2); g.fillStyle = t.mid; g.fillRect(a - 2, b - 2, s + 2, s + 2); g.fillStyle = t.lite; g.fillRect(a - 2, b - 2, 2, 2); }
  else { g.fillStyle = t.mid; g.fillRect(a, b, 2, 2); }
}
function beam(g, x1, y1, x2, y2, width, color, time = 0) {
  const t = tone(color), dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy); if (len < 1) return;
  g.save(); g.translate(snap(x1), snap(y1)); g.rotate(Math.atan2(dy, dx));
  const w = Math.max(6, snap(width)), pulse = (Math.floor(time * 16) & 1) * 2, band = (h, col) => { h = Math.max(2, snap(h / 2) * 2); g.fillStyle = col; g.fillRect(0, -h / 2, len, h); };
  band(w + 4 + pulse, t.dark); band(w + pulse, t.mid); band(w * .66, t.lite); band(w * .34, '#fff');
  // scrolling shimmer: stepped streaks in the colour bands and ripples along the edge
  const off = (time * 260) % 24;
  for (let s = off - 24; s < len; s += 24) {
    const a = Math.max(0, snap(s));
    g.fillStyle = t.lite; g.fillRect(a, -w / 2, 8, 2); g.fillRect(snap(a + 12), w / 2 - 2, 8, 2);
    g.fillStyle = t.core; g.fillRect(a + 4, -snap(w * .28), 6, 2); g.fillRect(a + 14, snap(w * .28) - 2, 6, 2);
    g.fillStyle = t.mid; g.fillRect(a + 8, -w / 2 - 4 - pulse, 6, 2); g.fillRect(a + 18, w / 2 + 2 + pulse, 6, 2);
  }
  g.restore();
  for (const [x, y] of [[x1, y1]]) { const a = snap(x), b = snap(y), r = snap(w * .6) + pulse; g.fillStyle = t.mid; g.fillRect(a - r, b - 4, r * 2, 8); g.fillRect(a - 4, b - r, 8, r * 2); g.fillStyle = t.core; g.fillRect(a - r + 4, b - 2, r * 2 - 8, 4); g.fillRect(a - 2, b - r + 4, 4, r * 2 - 8); }
}
function bolt(g, p, color, time = 0) {
  const t = tone(color), pts = [p[0], p[1]], r = rng((Math.floor(time * 30) + 1) * 7919);
  for (let i = 2; i < p.length; i += 2) { const mx = (p[i - 2] + p[i]) / 2 + (r() - .5) * 12, my = (p[i - 1] + p[i + 1]) / 2 + (r() - .5) * 12; pts.push(mx, my, p[i], p[i + 1]); }
  const layer = (s, col) => { g.beginPath(); for (let i = 2; i < pts.length; i += 2) { const x = pts[i - 2], y = pts[i - 1], dx = pts[i] - x, dy = pts[i + 1] - y, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 3) || 1; for (let k = 0; k <= n; k++) g.rect(snap(x + dx * k / n) - s / 2, snap(y + dy * k / n) - s / 2, s, s); } g.fillStyle = col; g.fill(); };
  layer(8, t.dark); layer(4, t.mid); layer(2, '#fff');
}
function telegraph(g, x1, y1, x2, y2, width, k) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy); if (len < 1) return;
  g.save(); g.translate(snap(x1), snap(y1)); g.rotate(Math.atan2(dy, dx));
  const h = snap(width / 2) * 2, blink = k > .7 && (Math.floor(k * 30) & 1), off = snap((k * 90) % 16);
  g.globalAlpha = .1 + .2 * k; g.fillStyle = '#ff2a50'; g.fillRect(0, -h / 2, len, h);
  g.globalAlpha = .65 + .35 * k;
  for (let s = off - 16; s < len; s += 16) { const a = Math.max(0, s); g.fillStyle = '#3a0618'; g.fillRect(a, -h / 2 - 3, 10, 4); g.fillRect(a, h / 2 - 1, 10, 4); g.fillStyle = blink ? '#fff6c0' : '#ff3a5a'; g.fillRect(a + 2, -h / 2 - 2, 8, 2); g.fillRect(a + 2, h / 2, 8, 2); }
  g.fillStyle = blink ? '#fff6c0' : '#ff5a70'; const core = Math.max(2, snap(h * k * .25));
  for (let s = off - 16; s < len; s += 16) g.fillRect(Math.max(0, s), -core / 2, 6, core);
  g.restore(); g.globalAlpha = 1;
}
function ring(g, x, y, r, color, k) {
  const t = tone(color), n = Math.min(96, Math.max(8, Math.ceil(r * TAU / 5))), th = k > .6 ? 6 : k > .3 ? 4 : 2;
  const old = g.globalAlpha; g.globalAlpha = old * Math.min(1, k * 1.6);
  for (const [rad, s, col] of [[r + th / 2 + 1, 2, t.dark], [r, th, t.mid], [r - th / 2, 2, t.core]]) {
    g.beginPath(); for (let i = 0; i < n; i++) { if (k < .3 && i % 3 === 0) continue; const a = i / n * TAU; g.rect(snap(x + Math.cos(a) * rad - s / 2), snap(y + Math.sin(a) * rad - s / 2), s, s); } g.fillStyle = col; g.fill();
  }
  g.globalAlpha = old;
}
function flame(g, x, y, size, time) {
  const f = Math.floor(time * 24), a = snap(x), b = snap(y), L = Math.max(3, Math.round((size + [0, 4, 1, 3][f & 3]) / 2));
  const rows = (half, len, col) => { g.fillStyle = col; for (let i = 0; i < len; i++) { const q = i / len, w = Math.max(1, Math.round(half * (i ? 1 - q * q : .7))), wob = i > len * .55 && ((f + i) & 1) ? 2 : 0; g.fillRect(a - w * 2 + wob, b + i * 2, w * 4, 2); } };
  rows(3, L, '#c8321e'); rows(2, Math.ceil(L * .82), '#ff8a1c'); rows(1.5, Math.ceil(L * .6), '#ffe14a'); rows(1, Math.ceil(L * .34), '#fffdf0');
  for (let i = 0; i < 3; i++) { const u = (time * 3.1 + i * .37 + x * .01) % 1; g.fillStyle = u < .4 ? '#fffdf0' : u < .7 ? '#ffe14a' : '#ff6a1c'; g.fillRect(a - 2 + ((i * 5 + (f >> 2)) % 3 - 1) * 4 * (.4 + u), snap(b + L * 2 + u * 18), 2, u < .5 ? 4 : 2); }
}
const bubbles = new Map();
function bubble(r) {
  let fr = bubbles.get(r); if (fr) return fr;
  const R = Math.ceil(r / PX), D = R * 2 + 4; fr = [];
  for (let f = 0; f < 4; f++) fr.push(paint(D, D, (x, y, i, j) => {
    const d = Math.hypot(x, y); if (d > R + 1) return null; const lit = -(x * .55 + y * .75) / (d || 1), b = BAYER4[(j & 3) * 4 + (i & 3)];
    if (d > R) return [18, 40, 110, 200];
    if (d > R - 1.3) return lit > .7 ? [240, 255, 255, 255] : lit < -.4 ? [70, 120, 255, 235] : [110, 230, 255, 240];
    const q = d / R; if (q < .5) return null;
    // hex lattice near the rim, scrolling
    const hy = (y + f * 1.5) / 5.2, row = Math.floor(hy), hx = x / 6 + (row & 1) * .5, edge = Math.abs(hy - row - .5) > .36 || Math.abs(hx - Math.floor(hx) - .5) > .4;
    if (edge && q > .66 && b < q - .62) return [180, 245, 255, 170];
    if (lit > .72 && q > .72 && q < .86) return [235, 255, 255, 190];
    return q * q - .5 > b + .35 ? [60, 170, 255, 110] : null;
  }));
  bubbles.set(r, fr); return fr;
}
function shield(g, x, y, r, k, time = 0) {
  const rr = Math.max(8, Math.round(r / 2) * 2), c = bubble(rr)[Math.floor(time * 10) & 3], old = g.globalAlpha, sm = g.imageSmoothingEnabled;
  g.imageSmoothingEnabled = false; g.globalAlpha = old * (.3 + .7 * clamp(k));
  g.drawImage(c, snap(x) - c.width, snap(y) - c.width, c.width * PX, c.height * PX);
  g.globalAlpha = old; g.imageSmoothingEnabled = sm;
}

// ---------------------------------------------------------------- worlds
// Canvas of 256 x 480 art pixels = 512 x 960 logical, looping vertically.
const WW = 256, WH = 480;
const mod = (a, n) => ((a % n) + n) % n;
// fractal noise that loops vertically; `s` is the coarsest cell and must divide 480
function fbm(seed, s, oct) {
  const n = noiseTile(seed);
  return (x, y) => { let v = 0, a = 1, t = 0, c = s; for (let o = 0; o < oct; o++) { v += n(x / c + o * 17.3, y / c, Math.round(WH / c)) * a; t += a; a *= .52; c = c / 2; } return v / t; };
}
function field(fn) { const a = new Float32Array(WW * WH); for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) a[y * WW + x] = fn(x, y); return a; }
const at = (f, x, y) => f[mod(y, WH) * WW + clamp(x, 0, WW - 1)];
// jittered cells: nearest point, gap to the second nearest, and the offset from the nearest
function voronoi(seed, cx, cy, stretch = 1) {
  const r = rng(seed), nx = Math.ceil(WW / cx) + 2, ny = Math.round(WH / cy), pts = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) pts.push({ x: (i - 1 + .15 + r() * .7) * cx, y: (j + .15 + r() * .7) * cy, v: r() });
  const o = { d: 0, gap: 0, v: 0, dx: 0, dy: 0 };
  return (x, y) => {
    const gi = Math.floor(x / cx) + 1, gj = Math.floor(y / cy); let a = 1e9, b = 1e9;
    for (let j = gj - 1; j <= gj + 1; j++) for (let i = gi - 1; i <= gi + 1; i++) {
      if (i < 0 || i >= nx) continue; const wj = mod(j, ny), p = pts[wj * nx + i], dx = x - p.x, dy = (y - (p.y + (j - wj) * cy)) * stretch, d = Math.sqrt(dx * dx + dy * dy);
      if (d < a) { b = a; a = d; o.v = p.v; o.dx = dx; o.dy = dy; } else if (d < b) b = d;
    }
    o.d = a; o.gap = b - a; return o;
  };
}
const pick = (pal, v, x, y, amp = 1) => pal[clamp(Math.floor(v * pal.length + BAYER4[(y & 3) * 4 + (x & 3)] * amp + 0), 0, pal.length - 1)];
const shades = list => list.map(hex);
// theme ramp expanded to `n` shades
function expand(list, n) { const c = list.map(hex), o = []; for (let i = 0; i < n; i++) { const t = i / (n - 1) * (c.length - 1), k = Math.min(c.length - 2, Math.floor(t)); o.push(mix(c[k], c[k + 1], t - k)); } return o; }

function layer() {
  const c = mkCanvas(WW, WH), g = c.getContext('2d'), img = g.createImageData(WW, WH), d = img.data;
  return {
    c, g, d,
    set(x, y, col, a = 255) { if (x < 0 || x >= WW) return; const n = (mod(y, WH) * WW + x) * 4; d[n] = col[0]; d[n + 1] = col[1]; d[n + 2] = col[2]; d[n + 3] = a; },
    blend(x, y, col, t) { if (x < 0 || x >= WW) return; const n = (mod(y, WH) * WW + x) * 4; d[n] += (col[0] - d[n]) * t; d[n + 1] += (col[1] - d[n + 1]) * t; d[n + 2] += (col[2] - d[n + 2]) * t; if (!d[n + 3]) { d[n] = col[0]; d[n + 1] = col[1]; d[n + 2] = col[2]; d[n + 3] = t * 255; } },
    each(fn) { for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) { const col = fn(x, y); if (col) this.set(x, y, col, col.length > 3 ? col[3] : 255); } },
    rect(x, y, w, h, col) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, col); },
    shadeRect(x, y, w, h, t, col = [14, 6, 34]) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.blend(x + i, y + j, col, t); },
    // bevelled block with a drop shadow
    block(x, y, w, h, base, shadow = 4) {
      const hi = mix(base, [255, 244, 200], .26), lo = mix(base, [20, 10, 50], .36);
      this.shadeRect(x + shadow, y + h, w, shadow, .36); this.shadeRect(x + w, y + shadow, shadow, h - shadow, .36);
      this.rect(x, y, w, h, base); this.rect(x, y, w, 1, hi); this.rect(x, y, 1, h, hi); this.rect(x, y + h - 1, w, 1, lo); this.rect(x + w - 1, y, 1, h, lo);
    },
    disc(cx, cy, r, col, a = 1) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * .6) this.blend(cx + i, cy + j, col, a); },
    flush() { g.putImageData(img, 0, 0); return c; }
  };
}

// scatter the theme's own props with drop shadows, wrapping over the seam
function props(g, names, seed, count, opt = {}) {
  const r = rng(seed), cols = Math.ceil(count / 2);
  for (let i = 0; i < count; i++) {
    const name = names[i % names.length], s = sprite(name), f = s.frames[0];
    const x = (i % 2 ? WW * .08 + r() * WW * .36 : WW * .56 + r() * WW * .36), y = (i + r() * .7) / count * WH;
    const k = (opt.scale || 1) * [.75, 1, 1, 1.25][Math.floor(r() * 4)], rot = opt.turn === false ? (r() - .5) * .3 : r() * TAU, sh = opt.shadow === undefined ? 7 : opt.shadow;
    for (const yy of [y - WH, y, y + WH]) {
      if (yy < -90 || yy > WH + 90) continue;
      const draw = (img, ox, oy, a) => { g.save(); g.globalAlpha = a; g.imageSmoothingEnabled = false; g.translate(Math.round(x + ox), Math.round(yy + oy)); g.rotate(rot); g.scale(k, k); g.drawImage(img, -f.width / 2, -f.height / 2); g.restore(); };
      if (sh) draw(flashOf(f, '#0c0620'), sh, sh * 1.2, .38);
      draw(f, 0, 0, opt.alpha || 1);
    }
  }
}

// relief-lit height field rendered through a palette
function relief(L, h, pal, k = 9, amp = 1) {
  L.each((x, y) => { const v = at(h, x, y), slope = v - at(h, x + 2, y + 2); return pick(pal, v + slope * k - .03, x, y, amp); });
}
function pebbles(L, seed, n, cols, size = 3) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) { const x = Math.floor(r() * WW), y = Math.floor(r() * WH), w = 1 + Math.floor(r() * size), col = cols[Math.floor(r() * cols.length)]; L.shadeRect(x + 1, y + 1, w + 1, w, .35); L.rect(x, y, w, w, col); L.set(x, y, mix(col, WHITE, .25)); }
}
// cloud bank layer: lit from the top, violet-blue underside
function cloudLayer(L, seed, cell, cut, cols, alpha = 255, shadow = 0, edge = null) {
  const n = fbm(seed, cell, 4), h = field((x, y) => n(x, y));
  if (shadow) L.each((x, y) => { if (at(h, x, y) <= cut && at(h, x - 14, y - 22) > cut + .02) L.blend(x, y, [30, 40, 100], shadow); });
  L.each((x, y) => {
    const v = at(h, x, y), b = BAYER4[(y & 3) * 4 + (x & 3)]; if (v + b * .03 <= cut) return null;
    const top = at(h, x, y - 5), side = at(h, x - 4, y - 3), under = at(h, x, y + 6);
    let s = (v - top) * 7 + (v - side) * 5 + .55 + Math.min(.25, (v - cut) * 1.6); if (under <= cut) s -= .45; if (top <= cut) s += .4;
    const col = pick(cols, clamp(s, 0, .999), x, y, .9); return alpha < 255 ? [col[0], col[1], col[2], alpha] : col;
  });
}

const WORLD = [
  // 0 Scrapyard: packed dirt, rusted deck plates, pipes, oil
  (L, T) => {
    const dirt = fbm(11, 60, 5), h = field(dirt), pal = expand(T.ramp.slice(0, 4), 7); relief(L, h, pal, 2.4);
    const oil = fbm(12, 40, 3); L.each((x, y) => { const v = oil(x, y); if (v > .7) return pick(shades(['#2a2438', '#342c48', '#4a3c5c']), (v - .7) * 8 + (at(h, x, y) - .5), x, y); });
    const r = rng(13), rust = shades(['#6e5458', '#7a5648', '#5c5466', '#685a5a']);
    for (let i = 0; i < 13; i++) {
      const w = 28 + Math.floor(r() * 4) * 8, hh = 24 + Math.floor(r() * 5) * 8, x = Math.floor((i % 3) * 92 + r() * 40 - 12), y = Math.floor(i * 37 + r() * 20), base = rust[Math.floor(r() * 4)];
      L.block(x, y, w, hh, base, 3);
      const wear = fbm(20 + i, 10, 2); for (let j = 1; j < hh - 1; j++) for (let k = 1; k < w - 1; k++) { const v = wear(x + k, y + j); if (v > .64) L.blend(x + k, y + j, [142, 84, 56], .55); else if (v < .34) L.blend(x + k, y + j, [40, 30, 60], .3); }
      for (let k = 16; k < w - 4; k += 16) { L.shadeRect(x + k, y + 1, 1, hh - 2, .35); L.shadeRect(x + k + 1, y + 1, 1, hh - 2, .14, WHITE); }
      for (const [a, b] of [[3, 3], [w - 5, 3], [3, hh - 5], [w - 5, hh - 5]]) { L.rect(x + a, y + b, 2, 2, mix(base, WHITE, .28)); L.set(x + a + 1, y + b + 1, mix(base, INK, .5)); }
      if (i % 4 === 1) for (let j = 6; j < hh - 6; j += 4) L.shadeRect(x + 6, y + j, w - 12, 2, .42);
      if (i % 5 === 2) for (let k = 2; k < w - 2; k++) if ((k >> 2) & 1) L.rect(x + k, y + hh - 6, 1, 3, [176, 134, 62]);
    }
    for (const [px, col] of [[58, '#70646c'], [196, '#86604c']]) { const c = hex(col); for (let y = 0; y < WH; y++) { const x = px + Math.round(Math.sin(y / WH * TAU * 2) * 5); L.shadeRect(x + 7, y, 3, 1, .4); for (let i = 0; i < 7; i++) L.set(x + i, y, mix(c, i < 3 ? [255, 236, 190] : [30, 14, 50], [.14, .34, .1, 0, .15, .32, .5][i])); if (y % 48 < 5) { L.rect(x - 1, y, 9, 1, mix(c, y % 48 < 2 ? WHITE : INK, .22)); } } }
    pebbles(L, 14, 420, shades(['#9a8072', '#6f5b60', '#a4744c', '#7c7884']));
  },
  // 1 Harbour: deep water with crests, quays and jetties
  (L, T) => {
    const depth = fbm(31, 80, 4), h = field(depth), pal = expand(T.ramp.slice(0, 4), 7);
    const wave = fbm(32, 20, 3), w = field((x, y) => wave(x * .55, y));
    L.each((x, y) => { const a = at(w, x, y), s = a - at(w, x, y + 3); return pick(pal, (at(h, x, y) - .5) * .9 + .42 + s * 1.5, x, y); });
    const r = rng(33), crest = hex('#86cdd6'), foam = hex('#c4ecec');
    for (let i = 0; i < 560; i++) { const x = Math.floor(r() * WW), y = Math.floor(r() * WH), n = 3 + Math.floor(r() * 7); for (let k = 0; k < n; k++) { const dy = k < 2 || k > n - 3 ? 1 : 0; L.blend(x + k, y + dy, i % 6 ? crest : foam, .55); L.blend(x + k, y + dy + 1, [10, 34, 70], .35); } }
    const stone = hex('#8a8494'), wood = hex('#8c6a54');
    for (let y = 0; y < WH; y++) {
      const edge = 26 + (mod(y, 160) < 70 ? 18 : 0); // left quay
      for (let x = 0; x < edge; x++) { const block = ((Math.floor(y / 12) & 1 ? x + 8 : x) % 20 === 0) || y % 12 === 0; L.set(x, y, mix(stone, block ? INK : WHITE, block ? .34 : (depth(x * 3, y * 3) - .5) * .5)); }
      L.set(edge, y, mix(stone, WHITE, .4)); L.rect(edge + 1, y, 3, 1, mix(stone, INK, .5)); for (let k = 4; k < 10; k++) L.blend(edge + k, y, [8, 24, 56], .5 - k * .03); if (y % 24 < 3) L.rect(edge - 5, y, 3, 1, [52, 40, 66]); L.blend(edge + 10 + (Math.sin(y * .5) > 0 ? 1 : 0), y, foam, .5);
    }
    for (const [jy, jx, len] of [[96, 168, 90], [330, 190, 70]]) {
      L.shadeRect(jx + 6, jy + 8, len, 26, .42);
      for (let x = jx; x < WW; x++) for (let y = 0; y < 26; y++) { const k = (x - jx) % 7; L.set(x, jy + y, mix(wood, k === 0 ? INK : k === 1 ? [255, 230, 180] : [50, 30, 50], k === 0 ? .5 : k === 1 ? .2 : ((x * 7 + y * (Math.floor((x - jx) / 7) % 3 + 1)) % 11 === 0 ? .3 : 0))); }
      L.rect(jx, jy, WW - jx, 2, mix(wood, INK, .4)); L.rect(jx, jy + 24, WW - jx, 2, mix(wood, INK, .55));
      for (let x = jx; x < WW; x += 21) for (const y of [jy - 2, jy + 23]) { L.block(x, y, 5, 5, mix(wood, INK, .3), 3); }
      for (let x = jx - 8; x < jx + len; x += 2) L.blend(x, jy + 34 + (x % 4 ? 1 : 0), foam, .35);
    }
  },
  // 2 Rust Canyon: terraced mesas with striated cliff faces and a dry river
  (L, T) => {
    const base = fbm(41, 120, 5), warp = fbm(42, 40, 3);
    const h = field((x, y) => { let v = base(x + (warp(x, y) - .5) * 40, y); const rx = 128 + Math.sin(y / WH * TAU) * 56 + Math.sin(y / WH * TAU * 3) * 16; v -= clamp(1 - Math.abs(x - rx) / 36) * .16; return v; });
    const lvl = field((x, y) => clamp(Math.floor((at(h, x, y) - .3) * 11), 0, 4));
    const pal = expand(T.ramp, 11), grain = fbm(43, 10, 3), face = shades(['#4a1c34', '#66283a', '#843838', '#a24c3c']);
    L.each((x, y) => {
      const l = at(lvl, x, y);
      for (let k = 1; k <= 13; k++) { const up = at(lvl, x, y - k); if (up > l && k <= (up - l) * 7) { const stripe = (grain(x * 3, (y - k) * .3) - .5) * 1.4 + (((y - k * 2) % 6 + 6) % 6 < 2 ? -.18 : .06); return pick(face, clamp(.62 - k * .03 + stripe, 0, .99), x, y); } }
      if (at(lvl, x, y + 1) < l) return mix(pal[Math.min(10, l * 2 + 4)], [255, 226, 160], .25);
      if (at(lvl, x - 1, y) < l) return pal[Math.min(10, l * 2 + 3)];
      if (at(lvl, x + 1, y) < l) return face[2];
      let v = (l * 2 + 1.3 + (grain(x, y) - .5) * 2.4) / 11; if (at(lvl, x - 6, y - 8) > l || at(lvl, x - 3, y - 14) > l) v -= .12;
      return pick(pal, v, x, y);
    });
    for (let y = 0; y < WH; y++) { const rx = Math.round(128 + Math.sin(y / WH * TAU) * 56 + Math.sin(y / WH * TAU * 3) * 16); for (let i = -7; i <= 7; i++) if (!at(lvl, rx + i, y)) { const e = Math.abs(i) > 5; L.blend(rx + i, y, e ? [240, 180, 112] : [110, 52, 62], e ? .4 : .42); if (!e && (y * 3 + i * 5) % 29 === 0) L.blend(rx + i, y, [255, 214, 150], .4); } }
    const r = rng(44); for (let i = 0; i < 70; i++) { let x = Math.floor(r() * WW), y = Math.floor(r() * WH); for (let k = 0; k < 9; k++) { L.blend(x, y, [62, 20, 40], .5); L.blend(x, y + 1, [255, 210, 150], .18); x += r() < .5 ? 1 : 0; y += Math.floor(r() * 3) - 1; } }
    pebbles(L, 45, 300, shades(['#d5834a', '#a85240', '#eeb468']));
  },
  // 3 Glass Forest: clustered canopies over shaded ground, a stream, glass shards
  (L, T) => {
    const g1 = fbm(51, 60, 5), h = field(g1); relief(L, h, expand(['#102a34', '#163c3c', '#214e40', '#2f6044'], 6), 3);
    const stream = y => Math.round(130 + Math.sin(y / WH * TAU * 2) * 34 + Math.sin(y / WH * TAU * 5) * 8);
    for (let y = 0; y < WH; y++) { const c = stream(y); for (let i = -13; i <= 13; i++) { const e = Math.abs(i) > 10; L.set(c + i, y, e ? hex(i < 0 ? '#3c6a52' : '#13303a') : pick(shades(['#1d5262', '#256a78', '#308490', '#54a8ac']), .5 - Math.abs(i) * .03 + Math.sin(y * .35 + i * .9) * .2 + Math.sin(y * .11 - i) * .2, c + i, y)); } if (y % 13 < 2) L.blend(c - 4 + (y % 7), y, [190, 240, 240], .6); }
    const r = rng(52), leaf = fbm(53, 5, 2), greens = [['#143238', '#1b4a44', '#27644a', '#3a7e4e', '#589a56', '#80b864'], ['#122c3c', '#18424e', '#225c5a', '#327864', '#4c9470', '#72b080'], ['#1a3030', '#27483a', '#3a6240', '#527c46', '#72964e', '#98b25c']].map(shades);
    const trees = [];
    for (let i = 0; i < 260; i++) { const x = Math.floor(r() * WW), y = Math.floor(r() * WH), rad = 7 + Math.floor(r() * 9); if (Math.abs(x - stream(y)) < rad + 9) continue; if (g1(x * 2, y * 2) < .42) continue; trees.push([x, y, rad, greens[Math.floor(r() * 3)]]); }
    trees.sort((a, b) => a[1] - b[1]);
    for (const [x, y, rad] of trees) for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) if (i * i + j * j < rad * rad) L.blend(x + i + 5, y + j + 7, [6, 16, 30], .3);
    for (const [x, y, rad, pal] of trees) {
      for (let j = -rad - 2; j <= rad + 2; j++) for (let i = -rad - 2; i <= rad + 2; i++) {
        const lf = leaf(x + i, mod(y + j, WH)), d = Math.hypot(i, j) + (lf - .5) * 6; if (d > rad) continue;
        const nx = i / rad, ny = j / rad, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        L.set(x + i, y + j, d > rad - 1.3 ? pal[0] : pick(pal, clamp(.12 + (-nx * .5 - ny * .65 + nz * .5) * .7 + (lf - .5) * .9, 0, .99), x + i, y + j));
      }
    }
    for (let i = 0; i < 46; i++) { const x = Math.floor(r() * WW), y = Math.floor(r() * WH), n = 3 + Math.floor(r() * 5), col = hex(i % 3 ? '#8fd8d0' : '#d89ac0'); L.shadeRect(x + 3, y + 3, 2, n, .35); for (let k = 0; k < n; k++) { L.set(x, y + k, mix(col, WHITE, k < 2 ? .5 : 0)); L.set(x + 1, y + k, mix(col, INK, .35)); } L.set(x, y - 1, [230, 255, 250]); }
  },
  // 4 Frozen Relay: snow drifts over cracked blue ice
  (L) => {
    const snow = fbm(61, 80, 4), fine = fbm(62, 20, 3), h = field((x, y) => snow(x, y) + (fine(x * .5, y * 1.6) - .5) * .12);
    const sp = shades(['#7f9cc4', '#93b0d2', '#a8c4de', '#bcd5e8', '#cee2f0', '#dfeef7']);
    const ice = shades(['#2c4a7c', '#375c90', '#4470a2', '#5688b4']), cells = voronoi(63, 30, 30), pool = fbm(64, 120, 4);
    L.each((x, y) => {
      const p = pool(x, y), v = at(h, x, y);
      if (p < .43) {
        const c = cells(x + fine(x, y) * 10, y);
        if (c.gap < 1.3) return hex('#8fc0dc'); if (c.gap < 2.6 && c.dy < 0) return ice[0];
        const glare = ((x + y * 2) % 96 + 96) % 96 < 9 ? .3 : 0; return pick(ice, clamp(.35 + c.v * .4 + glare - (p < .38 ? .25 : 0), 0, .99), x, y);
      }
      if (p < .448) return hex(at(h, x, y) > .5 ? '#e8f4fa' : '#c4dcec');
      return pick(sp, clamp(.5 + (v - at(h, x + 3, y + 4)) * 6 + (v - .5) * .9, 0, .99), x, y);
    });
    for (let y = 0; y < WH; y++) { for (const x of [34, 37]) { L.blend(x, y, [52, 66, 108], .75); L.blend(x + 6, y + 3, [60, 90, 140], .3); } if (y % 96 < 8) { L.block(29, y, 14, 1, hex('#6c7ea4'), 3); } }
    const r = rng(65); for (let i = 0; i < 240; i++) { const x = Math.floor(r() * WW), y = Math.floor(r() * WH); L.set(x, y, [250, 254, 255]); if (i % 9 === 0) { L.set(x - 1, y, [225, 242, 252]); L.set(x + 1, y, [225, 242, 252]); L.set(x, y - 1, [225, 242, 252]); L.set(x, y + 1, [225, 242, 252]); } }
  },
  // 5 Magma Foundry: basalt plates divided by lava channels, grated walkway
  (L) => {
    const cells = voronoi(71, 52, 48), warp = fbm(72, 20, 3), rock = fbm(73, 30, 4), flow = fbm(74, 40, 3);
    const pal = shades(['#1b1420', '#261b27', '#32232e', '#3f2c35', '#4d363c', '#5d4448']), lava = shades(['#521a24', '#7a2624', '#a83c20', '#d0641e', '#ec9030', '#f8bc54']);
    L.each((x, y) => {
      const c = cells(x + (warp(x, y) - .5) * 24, y + (warp(x + 90, y) - .5) * 24), f = flow(x, y), width = 2 + Math.max(0, f - .42) * 24;
      if (c.gap < width) return pick(lava, clamp(1 - c.gap / width * .75 + (rock(x * 3, y * 3) - .5) * .7 - (f < .45 ? .28 : .04), 0, .99), x, y);
      if (c.gap < width + 1.6) return c.dy > 0 ? pick(lava, .28, x, y) : hex('#140c18');
      if (c.gap < width + 4 && c.dy < 0) return mix(pal[4], [170, 70, 40], .5);
      const v = rock(x, y), s = v - rock(x + 2, y + 2);
      const glow = c.gap < width + 8 ? (width + 8 - c.gap) / 8 * .5 : 0, col = pick(pal, clamp(.2 + c.v * .35 + s * 3.4 + (v - .5) * .6 - (c.dx + c.dy) / 130, 0, .99), x, y);
      return glow ? mix(col, [150, 50, 36], glow) : col;
    });
    for (const [wx, ww] of [[18, 34], [206, 24]]) {
      L.shadeRect(wx + ww, 0, 8, WH, .45);
      for (let y = 0; y < WH; y++) for (let i = 0; i < ww; i++) { const edge = i < 3 || i >= ww - 3, hole = !edge && y % 6 >= 3 && (i % 8) > 1; if (hole) L.blend(wx + i, y, [22, 10, 20], .7); else L.set(wx + i, y, edge ? mix(hex('#6c5a66'), i === 0 || i === ww - 3 ? [255, 190, 150] : INK, .25) : hex(y % 6 === 0 ? '#6a5662' : '#4a3a46')); }
      for (let y = 4; y < WH; y += 24) for (const i of [1, ww - 2]) L.set(wx + i, y, [224, 170, 130]);
    }
    pebbles(L, 75, 220, shades(['#4d363c', '#6a4a44', '#32232e']));
  },
  // 6 Cloud Citadel: far land below, two decks of cloud, floating platforms
  (L) => {
    const sky = fbm(81, 120, 3), land = fbm(82, 60, 5), sp = shades(['#4468b6', '#5079c2', '#5c88cc', '#6a98d6', '#7aa8de']);
    L.each((x, y) => { const v = land(x, y); if (v > .6) return pick(shades(['#5478b4', '#5c86ae', '#6494a8', '#72a2ae']), (v - .6) * 5 + (v - land(x + 2, y + 2)) * 5, x, y); if (v > .585) return hex('#96c0e4'); return pick(sp, sky(x, y) * 1.5 - .25, x, y); });
    cloudLayer(L, 83, 40, .66, shades(['#7c9cd6', '#90b0e0', '#a6c4e8', '#bcd4ee']));
    cloudLayer(L, 84, 80, .57, shades(['#8092cc', '#98abdc', '#b4c8ea', '#cedef4', '#e4eef9', '#f4f8fd']), 255, .22);
    for (const [cx, cy, rad] of [[58, 96, 30], [200, 300, 38], [70, 400, 18]]) {
      for (let j = -rad; j <= rad + 16; j++) for (let i = -rad - 8; i <= rad + 8; i++) if ((i * i) / (rad * rad) + ((j - 26) * (j - 26)) / (rad * rad * .5) < 1) L.blend(cx + i + 14, cy + j + 18, [40, 50, 120], .2);
      for (let j = -rad; j <= rad + 14; j++) for (let i = -rad; i <= rad; i++) {
        const d = Math.hypot(i, j * 1.25);
        if (d <= rad) { const ring = Math.abs(d - rad * .66) < 1.4 || (Math.abs(i) < 2 || Math.abs(j) < 2) && d < rad * .66; L.set(cx + i, cy + j, d > rad - 2 ? hex(i + j < 0 ? '#fff4d4' : '#a08c78') : ring ? hex('#c8ac74') : pick(shades(['#c4bcb0', '#d4ccbc', '#e2dac6', '#eee6d0']), .5 - (i + j) / rad * .4, cx + i, cy + j)); }
        else if (Math.hypot(i, (j - 12) * 1.25) <= rad && j > 0) L.set(cx + i, cy + j, pick(shades(['#56507c', '#6e6890', '#8a82a0', '#a8a0b0']), .6 - i / rad * .5 - (i % 9 === 0 ? .4 : 0), cx + i, cy + j));
      }
      L.disc(cx, cy, Math.floor(rad / 5), hex('#5c94d0')); L.disc(cx - 1, cy - 1, Math.floor(rad / 9), hex('#c4ecff'));
      for (let a = 0; a < 8; a++) L.disc(cx + Math.round(Math.cos(a * TAU / 8) * rad * .82), cy + Math.round(Math.sin(a * TAU / 8) * rad * .66), 2, hex('#e0b85c'));
    }
  },
  // 7 Dead Orbit: nebula, stars, a planet limb and drifting debris
  (L) => {
    const a = fbm(91, 120, 5), b = fbm(92, 60, 5), c = fbm(93, 30, 4);
    const sky = shades(['#060818', '#0a0e26', '#111438']), neb = shades(['#181448', '#261a5a', '#3a246c', '#522e7a', '#6c3a86']), teal = shades(['#0e1c40', '#123054', '#1a4866']);
    L.each((x, y) => { const v = a(x + (c(x, y) - .5) * 50, y), w = b(x, y + (c(x + 40, y) - .5) * 50); if (v > .52) return pick(neb, (v - .52) * 4.2 + (c(x, y) - .5) * .8, x, y, 1.2); if (w > .56) return pick(teal, (w - .56) * 5, x, y, 1.2); return pick(sky, b(x * 2, y * 2), x, y); });
    const r = rng(94);
    for (let i = 0; i < 700; i++) { const x = Math.floor(r() * WW), y = Math.floor(r() * WH), k = r(); const col = k > .96 ? [255, 244, 210] : k > .8 ? [170, 200, 255] : [110, 116, 170]; L.set(x, y, col); if (k > .985) for (const [i2, j2] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) L.blend(x + i2, y + j2, [180, 190, 255], Math.abs(i2 + j2) > 1 ? .3 : .7); }
    // planet with terminator, bands and atmosphere rim
    const cx = 262, cy = 250, R = 112, band = fbm(95, 20, 3);
    for (let j = -R - 7; j <= R + 7; j++) for (let i = -R - 7; i < WW - cx; i++) {
      const d = Math.hypot(i, j); if (d > R + 7) continue;
      if (d > R) { if (i + j < 30) L.blend(cx + i, cy + j, [110, 170, 240], (1 - (d - R) / 7) * .55 + BAYER4[(j & 3) * 4 + (i & 3)] * .2); continue; }
      const nz = Math.sqrt(1 - d * d / (R * R)), lit = (-i * .66 - j * .55) / R + nz * .42, v = band((i + R) * .5 / (nz + .4) + 300, cy + j + i * .2);
      const land = v > .55, pal = land ? shades(['#141030', '#2c2250', '#563a64', '#80506c', '#a86c70']) : shades(['#10102c', '#1a2250', '#243c74', '#305c94', '#4484ac']);
      let col = pick(pal, clamp(lit * .8 + (v - .5) * .5, 0, .99), i & 255, j & 255);
      if (d > R - 3 && i + j < 0) col = hex('#8cc8f0'); else if (c(cx + i + 300, cy + j) > .66) col = mix(col, [190, 200, 235], clamp(lit) * .5);
      L.set(cx + i, cy + j, col);
    }
    pebbles(L, 96, 46, shades(['#5a5468', '#8b8494', '#3e394c']), 3);
  },
  // 8 The Hive: honeycomb cells with depth, amber stores, veins
  (L, T) => {
    const flesh = fbm(101, 40, 4), h = field(flesh), pal = expand(['#2a1228', '#3e1a36', '#57263e', '#6e3440', '#874640'], 7);
    relief(L, h, pal, 5);
    const comb = fbm(102, 120, 3), R = 14, CW = 24, CH = 20, r = rng(103), seeds = []; for (let i = 0; i < 24 * 13; i++) seeds.push(r());
    L.each((x, y) => {
      if (comb(x, y) < .47) return comb(x, y) > .455 ? hex('#1c0a1e') : null;
      let best = 1e9, bx = 0, by = 0, id = 0;
      const row = Math.floor(y / CH);
      for (let j = row - 1; j <= row + 1; j++) { const off = (mod(j, WH / CH) & 1) * CW / 2; for (let i = Math.floor((x - off) / CW) - 1, e = i + 2; i <= e; i++) { const dx = x - (i * CW + off), dy = y - (j * CH + CH / 2), d = Math.max(Math.abs(dx), Math.abs(dx) * .5 + Math.abs(dy) * .866 * 1.04); if (d < best) { best = d; bx = dx; by = dy; id = mod(j, 24) * 13 + mod(i, 13); } } }
      const e = CW / 2 - best, s = seeds[id];
      if (e < 2.4) return hex(e < 1 ? '#c8844a' : by < 0 ? '#b06c44' : '#7c4038');
      if (e < 4) return hex(by < 0 ? '#2a1024' : '#8c4a3a');
      const depth = clamp(Math.hypot(bx, by) / 10);
      if (s < .24) return pick(shades(['#7a3a2c', '#9c5a30', '#c08038', '#dca24c']), clamp(.75 - depth * .5 - (bx + by) / 40, 0, .99), x, y);
      if (s < .3) { const q = Math.hypot(bx * 1.3, by); return q < 6 ? pick(shades(['#8c6a70', '#c09a88', '#e0c4a0']), clamp(.6 - (bx + by) / 14, 0, .99), x, y) : hex('#3a1830'); }
      return pick(shades(['#220c20', '#34122a', '#4a1e32']), clamp(depth * .8 + by / 28, 0, .99), x, y);
    });
    for (const [vx, amp, ph] of [[40, 22, 0], [190, 30, 2], [120, 46, 4]]) for (let y = 0; y < WH; y++) {
      const x = Math.round(vx + Math.sin(y / WH * TAU * 2 + ph) * amp + Math.sin(y / WH * TAU * 7) * 4), w = 3 + Math.round(Math.sin(y / WH * TAU * 5 + ph) * 1.6);
      L.shadeRect(x + w + 2, y + 2, 4, 1, .4);
      for (let i = -w; i <= w; i++) L.set(x + i, y, pick(shades(['#4a1634', '#6e2440', '#94384a', '#bc5a56', '#e08a6c']), clamp(.48 - i / w * .46, 0, .99), x + i, y));
    }
  },
  // 9 Render Core: circuit traces on dark tiles, chips and lit nodes
  (L) => {
    const n = fbm(111, 60, 4), base = shades(['#090b1e', '#0d1028', '#121634', '#181d42']);
    L.each((x, y) => { const tx = x % 32, ty = y % 32; if (!tx || !ty) return hex('#06071a'); if (tx === 1 || ty === 1) return hex('#222a5a'); return pick(base, n(x, y) * 1.6 - .4, x, y); });
    const r = rng(112), tr = shades(['#2f4096', '#3a2f86', '#24608c']);
    for (let i = 0; i < 46; i++) {
      let x = 8 + Math.floor(r() * 30) * 8, y = Math.floor(r() * 60) * 8; const col = tr[i % 3];
      const dot = (x, y) => { for (const [dx, dy] of [[-3, -1], [-3, 0], [-3, 1], [3, -1], [3, 0], [3, 1], [-1, -3], [0, -3], [1, -3], [-1, 3], [0, 3], [1, 3], [-2, -2], [2, -2], [-2, 2], [2, 2]]) L.set(x + dx, y + dy, mix(col, WHITE, .2)); L.rect(x - 1, y - 1, 3, 3, hex('#06071a')); };
      dot(x, y);
      for (let k = 0; k < 4; k++) { const len = 8 + Math.floor(r() * 5) * 8, mode = Math.floor(r() * 4), dx = mode === 0 ? 1 : mode === 1 ? -1 : mode === 2 ? 0 : (r() < .5 ? 1 : -1), dy = mode < 2 ? 0 : 1; for (let s = 0; s < len; s++) { x += dx; y += dy; L.rect(x, y, 2, 2, col); L.set(x, y, mix(col, WHITE, .24)); } }
      dot(x, y);
    }
    for (let i = 0; i < 11; i++) {
      const w = 24 + Math.floor(r() * 3) * 8, x = Math.floor((i % 3) * 88 + 8 + r() * 30), y = Math.floor(i * 43 + r() * 16);
      for (let k = 3; k < w - 3; k += 5) { for (const [a, b, ww, hh] of [[x + k, y - 3, 2, 3], [x + k, y + w, 2, 3], [x - 3, y + k, 3, 2], [x + w, y + k, 3, 2]]) L.rect(a, b, ww, hh, hex('#8a7440')); }
      L.block(x, y, w, w, hex('#1f2a5c'), 5); L.block(x + 5, y + 5, w - 10, w - 10, hex('#161d48'), 0);
      for (let k = 9; k < w - 9; k += 4) L.rect(x + 9, y + k, w - 18 - (k * 3 % 7), 1, hex('#2f4096'));
      L.rect(x + 8, y + 8, 2, 2, hex(i % 3 ? '#5ad8f0' : '#f06ad8'));
    }
    for (let i = 0; i < 40; i++) { const x = Math.floor(r() * WW), y = Math.floor(r() * WH), col = hex(i % 4 ? '#4fc0e8' : '#e85ac8'); L.disc(x, y, 4, col, .14); L.disc(x, y, 2, col, .35); L.rect(x, y, 2, 2, mix(col, WHITE, .5)); }
  }
];

// sparse near layer
function overLayer(i, T) {
  const L = layer(), r = rng(200 + i);
  const haze = (cell, cut, cols, a) => cloudLayer(L, 210 + i, cell, cut, shades(cols), a);
  const beam = (y, col) => { // lattice girder across one side
    const left = r() < .5, len = 70 + r() * 60 | 0, x0 = left ? 0 : WW - len, c = hex(col);
    for (let x = x0; x < x0 + len; x++) { const d = (x % 16); for (const [yy, t] of [[0, .3], [1, 0], [2, -.3], [13, .2], [14, -.1], [15, -.4]]) L.set(x, y + yy, mix(c, t > 0 ? [255, 224, 180] : INK, Math.abs(t)), 215); L.set(x, y + 3 + Math.floor(d * .62), c, 215); L.set(x, y + 12 - Math.floor(d * .62), mix(c, INK, .3), 215); if (!d) for (let k = 3; k < 13; k++) L.set(x, y + k, c, 215); if (d === 8) { L.set(x, y + 1, [255, 220, 160], 230); L.set(x, y + 14, [200, 170, 150], 230); } }
  };
  const specks = (n, col, a, long = 1) => { const c = hex(col); for (let k = 0; k < n; k++) { const x = r() * WW | 0, y = r() * WH | 0; for (let q = 0; q < long; q++) L.set(x, y + q, c, a * (1 - q / (long + 1))); } };
  if (i === 0) { beam(70, '#4a3c4c'); beam(300, '#54424a'); specks(40, '#c8a888', 120); }
  else if (i === 1) { haze(60, .73, ['#9cc4dc', '#bcd8e8', '#dcecf4'], 96); }
  else if (i === 2) { haze(80, .72, ['#c88c80', '#e4ac88', '#f4cc9c'], 90); specks(120, '#f0c48c', 140, 2); }
  else if (i === 3) {
    const leaves = shades(['#0c2430', '#123434', '#1a4838', '#2a6040']), n = noiseTile(230);
    for (let k = 0; k < 14; k++) { const left = k % 2, cy = k * 34 + r() * 30 | 0, cx = left ? r() * 14 : WW - r() * 14; for (let l = 0; l < 26; l++) { const a = (r() - .5) * 2.6 + (left ? 0 : Math.PI), d = r() * 30, x = cx + Math.cos(a) * d | 0, y = cy + Math.sin(a) * d * .8 | 0, len = 4 + r() * 5 | 0; for (let q = 0; q < len; q++) { const w = Math.round(Math.sin(q / len * Math.PI) * 2); for (let s = -w; s <= w; s++) L.set(x + Math.round(Math.cos(a) * q - Math.sin(a) * s), y + Math.round(Math.sin(a) * q + Math.cos(a) * s), leaves[clamp((s < 0 ? 2 : 0) + (l > 18 ? 1 : 0), 0, 3)], 230); } } }
    specks(60, '#c8ffe0', 130);
  }
  else if (i === 4) { haze(60, .72, ['#d0e4f4', '#e4f0fa', '#f8fcff'], 90); specks(200, '#ffffff', 170, 2); }
  else if (i === 5) { beam(40, '#3c2c38'); beam(268, '#423040'); specks(90, '#ff9a3c', 180, 2); }
  else if (i === 6) { haze(80, .68, ['#b4c4ea', '#d8e4f8', '#ffffff'], 130); }
  else if (i === 7) { for (let k = 0; k < 20; k++) { const x = r() * WW | 0, y = r() * WH | 0, n = 2 + r() * 4 | 0; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a + b > 0 && a + b < n * 2 - 2) L.set(x + a, y + b, hex(a + b < n ? '#948ca8' : '#4a4460'), 220); } specks(80, '#bcd0ff', 150, 4); }
  else if (i === 8) { for (let k = 0; k < 9; k++) { const x0 = r() * WW, y0 = r() * WH, len = 40 + r() * 70, sag = 12 + r() * 18, x1 = x0 + (r() - .5) * 160; for (let q = 0; q <= len; q++) { const t = q / len, x = x0 + (x1 - x0) * t | 0, y = y0 + t * len * .5 + Math.sin(t * Math.PI) * sag | 0; L.set(x, y, [232, 196, 150], 110); if (q % 11 === 0) { L.set(x, y + 1, [255, 224, 160], 200); L.set(x, y + 2, [200, 130, 90], 180); } } } specks(90, '#d8ff90', 130); }
  else { for (let k = 0; k < 40; k++) { const x = (r() * 32 | 0) * 8 + 3, y = r() * WH | 0, n = 8 + r() * 28 | 0, c = hex(k % 3 ? '#5a90f0' : '#f060d0'); for (let q = 0; q < n; q += 3) L.rect(x, y + q, 2, 2, c), L.set(x, y + q, c, 40 + q / n * 150 | 0); } }
  L.flush(); return L.c;
}
// how each theme places props and how far the backdrop is pushed back
const PLACE = [
  { n: 14, turn: true }, { n: 8, turn: false, scale: .9 }, { n: 16 }, { n: 10, scale: .8, shadow: 5 }, { n: 10 },
  { n: 9, turn: false, shadow: 5 }, { n: 3, shadow: 18, alpha: .95 }, { n: 10, shadow: 0 }, { n: 10, turn: false, scale: .8 }, { n: 9, turn: false, scale: .8 }
];
const WASH = [['#54464f', .16], ['#1f5478', .1], ['#8a3c48', .12], ['#1a4444', .14], ['#8fb0d4', .1], ['#2c1c2c', .18], ['#7c9cd8', .08], ['#14123c', .08], ['#48203a', .24], ['#10143a', .14]];
const worlds = new Map();
function world(i) {
  let w = worlds.get(i); if (w) return w;
  const T = THEMES[i], L = layer(); WORLD[i](L, T); L.flush();
  const g = L.g, P = PLACE[i];
  // props go on their own layer so they can be pushed back with the backdrop
  props(g, i === 6 ? ['prop_tower'] : T.props, 300 + i, P.n, P);
  g.globalAlpha = WASH[i][1]; g.fillStyle = WASH[i][0]; g.fillRect(0, 0, WW, WH); g.globalAlpha = 1;
  w = { base: L.c, over: overLayer(i, T), light: i === 4 || i === 6 };
  worlds.set(i, w); return w;
}

// ambience: at most ~40 snapped pixels, positions from t
function weather(g, i, t) {
  life(g, i, t);
  const r = rng(500 + i), dot = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(snap(x), snap(y), w, h); };
  const n = [24, 36, 30, 22, 40, 30, 20, 26, 24, 22][i];
  for (let k = 0; k < n; k++) {
    const a = r(), b = r(), c = r(), x = a * W, fall = v => mod(b * (H + 40) + t * v, H + 40) - 20, sway = Math.sin(t * (1 + c) + a * 40);
    if (i === 0) dot(x + sway * 10, fall(70 + c * 50), 2, 2, c > .8 ? 'rgba(255,190,90,.7)' : 'rgba(210,180,160,.4)');
    else if (i === 1) { const y = fall(520 + c * 160); dot(x - y * .08, y, 2, 6, 'rgba(190,230,240,.3)'); dot(x - y * .08 - 1, y + 6, 2, 4, 'rgba(230,250,255,.45)'); }
    else if (i === 2) dot(mod(x + t * (160 + c * 120), W + 40) - 20, b * H + sway * 8, 6 + (c > .6 ? 4 : 0), 2, 'rgba(250,200,140,.4)');
    else if (i === 3) { const y = fall(45 + c * 40), px = x + sway * 24, f = Math.floor(t * 6 + k) & 1; dot(px, y, f ? 4 : 2, f ? 2 : 4, c > .7 ? 'rgba(255,160,200,.75)' : 'rgba(160,240,200,.55)'); }
    else if (i === 4) { const y = fall(55 + c * 90), s = c > .75 ? 4 : 2; dot(x + sway * 18, y, s, s, 'rgba(255,255,255,.8)'); if (s === 4) dot(x + sway * 18 + 2, y + 4, 2, 2, 'rgba(120,150,210,.5)'); }
    else if (i === 5) { const y = H - fall(40 + c * 90); dot(x + sway * 14, y, 2, c > .7 ? 4 : 2, (Math.floor(t * 8 + k) % 3) ? '#ff8a2a' : '#ffe27a'); }
    else if (i === 6) { const y = fall(120 + c * 120); dot(x + sway * 6, y, 2, 6, 'rgba(255,255,255,.4)'); }
    else if (i === 7) { const y = fall(14 + c * 30), tw = Math.sin(t * 3 + k * 2.1) > .6; dot(x, y, 2, 2, tw ? '#ffffff' : 'rgba(150,170,240,.6)'); if (tw && c > .7) { dot(x - 2, y, 6, 2, 'rgba(170,200,255,.45)'); dot(x, y - 2, 2, 6, 'rgba(170,200,255,.45)'); } }
    else if (i === 8) dot(x + sway * 22, fall(24 + c * 30), c > .6 ? 4 : 2, c > .6 ? 4 : 2, c > .5 ? 'rgba(200,255,120,.55)' : 'rgba(255,190,100,.45)');
    else { const y = fall(150 + c * 200); dot(x - x % 16, y, 2, 4, 'rgba(100,200,255,.55)'); dot(x - x % 16, y - 6, 2, 4, 'rgba(100,160,255,.25)'); }
  }
}

// ---------------------------------------------------------------- attacks
const films = new Map();
const film = (key, n, fn) => { let v = films.get(key); if (!v) films.set(key, v = Array.from({ length: n }, (_, i) => fn(i))); return v; };
// put a pixel canvas, one canvas pixel = one art pixel, centred on x, y
const put = (g, c, x, y, z = 1) => g.drawImage(c, snap(x - c.width * PX * z / 2), snap(y - c.height * PX * z / 2), c.width * PX * z, c.height * PX * z);
const orb = (color, r) => film('orb' + color + r, 1, () => { const t = tone(color), c = t.rgb; return paint(r * 2 + 2, r * 2 + 2, (x, y) => { const d = Math.hypot(x, y); if (d > r + .9) return null; if (d > r - .1) return [c[0], c[1], c[2], 110]; return d < r * .5 ? WHITE : mix(c, WHITE, .25); }); })[0];
// a soft ball of light made of dithered pixels
const halo = (color, r) => film('halo' + color + r, 1, () => { const c = tone(color).rgb; return paint(r * 2, r * 2, (x, y, i, j) => { const q = Math.hypot(x, y) / r, b = BAYER4[(j & 3) * 4 + (i & 3)]; if (q > 1) return null; if (q < .42 + b * .16) return q < .24 ? WHITE : mix(c, WHITE, .55); return 1 - q > b + .52 ? [c[0], c[1], c[2], 190] : null; }); })[0];
function charge(g, x, y, r, color, k, t) {
  const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
  const tn = tone(color), R = r * 2.6 + 14;
  g.globalAlpha = .5 + .4 * k; put(g, halo(color, Math.max(4, Math.round(r * (.4 + .9 * k) / 2) * 2)), x, y); g.globalAlpha = 1;
  // orbs spiralling in, each with a tail
  const n = 5 + Math.round(3 * k);
  for (let i = 0; i < n; i++) {
    const u = (t * (.9 + k * .8) + i / n) % 1, d = R * Math.pow(1 - u, .8) + 3, a = i * TAU / n + u * 4.2 + t * 1.5;
    for (let s = 3; s > 0; s--) { const uu = Math.max(0, u - s * .06), dd = R * Math.pow(1 - uu, .8) + 3, aa = i * TAU / n + uu * 4.2 + t * 1.5; g.fillStyle = s === 1 ? tn.lite : s === 2 ? tn.mid : tn.dark; g.fillRect(snap(x + Math.cos(aa) * dd) - PX, snap(y + Math.sin(aa) * dd) - PX, s === 3 ? PX : PX * 2, s === 3 ? PX : PX * 2); }
    put(g, orb(color, u > .65 ? 1 : 2), x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  put(g, orb(color, Math.max(2, Math.round(r * (.12 + .42 * k)) + (Math.floor(t * 18) & 1))), x, y);
  // star glint as it fills
  const L = snap(r * (.4 + 1.7 * k) * (1 + .15 * Math.sin(t * 24))); g.fillStyle = tn.lite; g.fillRect(snap(x) - L, snap(y) - 1, L * 2, PX); g.fillRect(snap(x) - 1, snap(y) - L, PX, L * 2); g.fillStyle = '#fff'; g.fillRect(snap(x) - L / 2, snap(y) - 1, L, PX); g.fillRect(snap(x) - 1, snap(y) - L / 2, PX, L);
  if (k > .75) { g.fillStyle = Math.floor(t * 20) & 1 ? '#fff' : tn.mid; const q = snap(r * 1.25); for (let i = 0; i < 20; i++) g.fillRect(snap(x + Math.cos(i / 20 * TAU) * q) - 1, snap(y + Math.sin(i / 20 * TAU) * q) - 1, PX, PX); }
  g.imageSmoothingEnabled = sm;
}
const pats = new Map();
// ordered-dither tiles: level 0 sparse, 1 half, 2 dense
const dither = (g, col, level) => { let p = pats.get(col + level); if (!p) { const c = paint(4, 4, (x, y, i, j) => BAYER4[j * 4 + i] < [-.2, .02, .26][level] ? col : null); p = g.createPattern(c, 'repeat'); p.setTransform(new DOMMatrix([PX, 0, 0, PX, 0, 0])); pats.set(col + level, p); } return p; };
function markPath(g, m, q = 1) {
  g.beginPath();
  if (m.shape === 'circle') g.arc(m.x, m.y, Math.max(.1, m.r * q), 0, TAU);
  else if (m.shape === 'cone') { g.moveTo(m.x, m.y); g.arc(m.x, m.y, Math.max(.1, m.r * q), m.ang - m.spread / 2, m.ang + m.spread / 2); g.closePath(); }
  else { const l = Math.hypot(m.x2 - m.x1, m.y2 - m.y1) || 1, ex = m.x1 + (m.x2 - m.x1) * q, ey = m.y1 + (m.y2 - m.y1) * q, nx = -(m.y2 - m.y1) / l * m.w / 2, ny = (m.x2 - m.x1) / l * m.w / 2; g.moveTo(m.x1 + nx, m.y1 + ny); g.lineTo(ex + nx, ey + ny); g.lineTo(ex - nx, ey - ny); g.lineTo(m.x1 - nx, m.y1 - ny); g.closePath(); }
}
// a chevron pointing along angle a
const chevron = (g, x, y, a, s, col) => { const c = Math.cos(a), n = Math.sin(a), P = (u, v) => [snap(x + c * u - n * v), snap(y + n * u + c * v)]; g.beginPath(); [[s, 0], [-s * .3, s], [-s * .9, s], [s * .2, 0], [-s * .9, -s], [-s * .3, -s]].forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo'](...P(u, v))); g.closePath(); g.lineWidth = 4; g.strokeStyle = '#2a0620'; g.stroke(); g.fillStyle = col; g.fill(); };
function danger(g, m, k, t, hit) {
  const pulse = .5 + .5 * Math.sin(t * (7 + 16 * k));
  g.save(); g.lineJoin = 'miter';
  markPath(g, m); g.fillStyle = hit ? 'rgba(255,240,200,.75)' : `rgba(255,28,80,${.1 + .12 * k + .08 * pulse})`; g.fill();
  g.fillStyle = dither(g, hit ? [255, 255, 255] : [255, 42, 72], hit ? 2 : 0); g.globalAlpha = hit ? 1 : .65 + .35 * pulse; g.fill();
  if (!hit) { markPath(g, m, k); g.globalAlpha = .55 + .2 * pulse; g.fillStyle = dither(g, [255, 70, 60], 1); g.fill(); g.lineWidth = PX; g.strokeStyle = '#ffd060'; g.stroke(); }
  g.globalAlpha = 1;
  markPath(g, m); g.strokeStyle = '#2a0620'; g.lineWidth = 8; g.stroke(); g.strokeStyle = hit ? '#ffffff' : pulse > .5 ? '#ff5a70' : '#e8143c'; g.lineWidth = 4; g.stroke();
  g.setLineDash([8, 12]); g.lineDashOffset = -t * (40 + 80 * k); g.strokeStyle = '#ffe36a'; g.lineWidth = PX; g.stroke(); g.setLineDash([]);
  const col = hit ? '#ffffff' : pulse > .4 ? '#ffe36a' : '#ff5a70', ph = (t * (1 + 1.6 * k)) % 1;
  let cx, cy, sz = 16;
  if (m.shape === 'circle') { cx = m.x; cy = m.y; const d = m.r * (1.02 - .3 * ph); sz = clamp(m.r * .16, 8, 13); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + Math.PI / 4 + t * .8; chevron(g, m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, a + Math.PI, sz, col); } }
  else if (m.shape === 'cone') { cx = m.x + Math.cos(m.ang) * m.r * .55; cy = m.y + Math.sin(m.ang) * m.r * .55; for (let i = 0; i < 3; i++) for (const s of [-.3, .3]) { const q = (ph + i) / 3, a = m.ang + s * m.spread, d = m.r * (.2 + .75 * q); chevron(g, m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, a, 7 + 5 * q, col); } }
  else { const l = Math.hypot(m.x2 - m.x1, m.y2 - m.y1) || 1, a = Math.atan2(m.y2 - m.y1, m.x2 - m.x1); cx = (m.x1 + m.x2) / 2; cy = (m.y1 + m.y2) / 2; for (let d = ph * 80 + 14; d < l - 10; d += 80) chevron(g, m.x1 + Math.cos(a) * d, m.y1 + Math.sin(a) * d, a, clamp(m.w * .14, 9, 20), col); }
  // warning diamond
  const s = (1 + .2 * pulse) * (hit ? 1.6 : 1.05 + .4 * k); g.translate(snap(clamp(cx, 26, W - 26)), snap(clamp(cy, 34, H - 34))); g.scale(s, s);
  for (const [r, c] of [[20, '#2a0620'], [17, hit ? '#ffffff' : '#ffc020'], [13, hit ? '#ff2a48' : pulse > .5 ? '#ff2a48' : '#c80c34']]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, -r); g.lineTo(r, 0); g.lineTo(0, r); g.lineTo(-r, 0); g.fill(); }
  g.fillStyle = '#fff'; g.fillRect(-2, -8, 4, 10); g.fillRect(-2, 4, 4, 4);
  g.restore();
  if (hit) { g.fillStyle = '#fff6c0'; const r = Math.min(m.r || m.w || 60, 90); for (let i = 0; i < 14; i++) { const a = i * TAU / 14; for (let d = r * .7; d < r * (1.15 + (i & 1) * .25); d += 4) g.fillRect(snap(cx + Math.cos(a) * d) - 2, snap(cy + Math.sin(a) * d) - 2, 4, 4); } }
}

// ---------------------------------------------------------------- life on the ground
const OUTL = [24, 14, 46];
const inPoly = (x, y, p) => sdPoly(p, x, y);
// little painted films; coordinates are art pixels from the centre
const ART = {
  // canopy that leans and springs back
  tree: v => film('tree' + v, 6, f => { const sw = Math.sin(f / 6 * TAU), cols = [[[14, 52, 52], [30, 92, 66], [62, 136, 76], [128, 186, 92]], [[20, 46, 62], [34, 84, 84], [58, 126, 106], [120, 188, 150]], [[30, 56, 36], [62, 100, 40], [112, 146, 52], [186, 196, 80]]][v], n = noiseTile(40 + v); return paint(34, 34, (x, y, i, j) => {
    const lean = sw * 2.6 * clamp((10 - y) / 20), X = x - lean, Y = y; const w = (n((i - lean) / 3, j / 3, 64) - .5) * 4.5, d = Math.hypot(X, Y * 1.05) + w;
    if (d > 13.5) return null; if (d > 12) return OUTL; const lit = -(X * .55 + Y * .75) / 13 + (n((i - lean) / 2.2 + 9, j / 2.2, 64) - .5) * 1.3 + BAYER4[(j & 3) * 4 + (i & 3)] * .5; return cols[lit > .55 ? 3 : lit > .05 ? 2 : lit > -.45 ? 1 : 0]; }); }),
  grass: () => film('grass', 4, f => { const sw = [0, 1, 0, -1][f]; return paint(14, 12, (x, y, i, j) => { const h = 6 - y, bend = sw * h * h / 40; for (const [bx, top, lean] of [[-4, 8, -2], [0, 11, 0], [4, 9, 2], [-2, 6, -1], [2, 7, 1]]) if (h < top && h >= 0 && Math.abs(x - bx - lean * h / 11 - bend) < .75) return h > top - 3 ? [206, 190, 110] : [138, 110, 64]; return null; }); }),
  radar: () => film('radar', 16, f => { const a = f / 16 * TAU, c = Math.cos(a), s = Math.sin(a); return paint(26, 26, (x, y) => {
    // pedestal
    if (Math.abs(x) < 2.2 && y > -1 && y < 10) return x < 0 ? [150, 156, 184] : [84, 88, 122]; if (Math.abs(x) < 6 && y >= 9 && y < 12) return y < 10 ? [112, 118, 150] : OUTL;
    // dish: an ellipse that narrows as it turns edge on
    const w = 3 + 8 * Math.abs(s), dx = x - c * 3, dy = y + 3, q = Math.hypot(dx / w, dy / 7.5);
    if (Math.hypot(x - c * 11, y + 3) < 1.7) return [255, 90, 90];
    if (Math.abs(y + 3) < .8 && (c > 0 ? x > c * 3 && x < c * 11 : x < c * 3 && x > c * 11)) return [210, 214, 232];
    if (q > 1.14) return null; if (q > .92) return OUTL; if (s < 0) return dx < 0 ? [120, 128, 160] : [88, 92, 128]; return q < .3 ? [90, 100, 150] : dx + dy < 0 ? [236, 240, 255] : [164, 176, 214]; }); }),
  mill: () => film('mill', 8, f => paint(34, 40, (x, y) => { const yy = y + 6, d = Math.hypot(x, yy); if (d < 2.3) return [255, 220, 140]; const a = Math.atan2(yy, x) - f / 8 * TAU / 4, m = ((a / (TAU / 4)) % 1 + 1) % 1; if (d < 14 && m < .3) return m < .06 ? OUTL : d > 12.5 ? [190, 60, 56] : m < .18 ? [236, 222, 196] : [180, 158, 140]; if (y > -5 && y < 19 && Math.abs(x) < 2 + (y + 5) * .12) return x < 0 ? [176, 120, 84] : [110, 66, 62]; return null; })),
  gull: () => film('gull', 4, f => { const w = [-4, -1, 3, -1][f]; return paint(20, 12, (x, y) => { const ax = Math.abs(x); if (ax < 2 && Math.abs(y) < 3) return y < -1 ? [255, 190, 80] : [232, 236, 252]; if (ax < 9.5) { const wy = w * ax / 9 + (ax > 5 ? (ax - 5) * .25 : 0); if (Math.abs(y - wy) < (ax > 7 ? .8 : 1.4)) return ax > 7 ? [70, 66, 100] : y < wy ? [255, 255, 255] : [178, 188, 220]; } return null; }); }),
  boat: () => film('boat', 4, f => paint(22, 50, (x, y, i, j) => { const yy = y + 8, hw = yy < -6 ? 6 * clamp((yy + 14) / 8) : 6; if (yy > -14 && yy < 10 && Math.abs(x) < hw) { if (Math.abs(x) > hw - 1.2 || yy > 8.6) return OUTL; if (Math.abs(x) < 3.5 && yy > -3 && yy < 5) return yy < -.5 ? [232, 236, 248] : [190, 80, 70]; return x < 0 ? [206, 150, 100] : [150, 100, 84]; }
    if (yy >= 10) { const s = (yy - 10) * .34 + 4, e = Math.abs(Math.abs(x) - s); if (e < 1.3 && ((j - f * 1) & 3) !== 0) return [214, 244, 255, clamp(1 - (yy - 10) / 22) * 220]; if (Math.abs(x) < 2.5 && ((j - f + i) % 4 === 0)) return [190, 232, 250, clamp(1 - (yy - 10) / 20) * 200]; } return null; })),
  beacon: col => film('beacon' + col, 6, f => { const c = hex(col), k = [0, .3, 1, .75, .45, .15][f]; return paint(24, 24, (x, y, i, j) => { const d = Math.hypot(x, y + 2), b = BAYER4[(j & 3) * 4 + (i & 3)]; if (Math.abs(x) < 1.6 && y > 0 && y < 7) return x < 0 ? [140, 146, 176] : [70, 74, 108]; if (d < 3.4) return d > 2.4 ? OUTL : mix(mul(c, .45), mix(c, WHITE, .6), k); if (k > .2 && d < 4 + 8 * k && 1 - d / (4 + 8 * k) > b + .45) return [c[0], c[1], c[2], 200]; return null; }); }),
  puff: (key, col) => film('puff' + key, 6, f => { const c = hex(col), n = noiseTile(12); return paint(24, 24, (x, y, i, j) => { const k = f / 6, r = 3 + k * 8, d = Math.hypot(x, y) + (n(i / 3, j / 3 + f * 2, 64) - .5) * 5; if (d > r) return null; if (1 - k < BAYER4[(j & 3) * 4 + (i & 3)] + .55) return null; return [...(x + y < -2 ? mix(c, WHITE, .3) : x + y > 3 ? mul(c, .72) : c), 215 - k * 100]; }); }),
  cloud: v => film('cloud' + v, 1, () => { const n = noiseTile(60 + v), blobs = [[-18, 3, 15], [0, -4, 20], [19, 2, 14], [6, 7, 15], [-8, 8, 13]]; return paint(84, 54, (x, y, i, j) => { let best = -9, ly = 0; for (const [bx, by, r] of blobs) { const q = 1 - Math.hypot(x - bx, y - by) / r + (n(i / 7, j / 7, 64) - .5) * .7; if (q > best) { best = q; ly = (x - bx + (y - by) * 1.5) / r; } } const b = BAYER4[(j & 3) * 4 + (i & 3)]; if (best < 0 || best < .14 && b + .5 > best * 7) return null; return ly < -.5 + b * .5 ? [255, 255, 255] : ly > .7 + b * .5 ? [160, 176, 222] : [214, 226, 250]; }); })[0],
  shade: v => film('shade' + v, 1, () => { const c = mkCanvas(84, 54), g = c.getContext('2d'); g.drawImage(ART.cloud(v), 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#100830'; g.fillRect(0, 0, 84, 54); return c; })[0],
  sac: () => film('sac', 6, f => { const k = [0, .25, .7, 1, .6, .2][f]; return paint(24, 24, (x, y, i, j) => { const r = 7.5 + k * 2.6, d = Math.hypot(x, y * 1.08); if (d > r + 1.2) return null; if (d > r) return OUTL; if (Math.hypot(x + 3, y + 3) < 1.4) return [220, 196, 150]; const q = d / r + BAYER4[(j & 3) * 4 + (i & 3)] * .3; return q < .25 + k * .25 ? [168, 190, 84] : x + y > 4 ? [96, 30, 58] : q < .75 ? [164, 98, 54] : [128, 56, 56]; }); }),
  cube: () => film('cube', 10, f => { const a = f / 10 * TAU / 4 + .1, V = []; for (let n = 0; n < 4; n++) V.push([Math.cos(a + n * TAU / 4) * 9, Math.sin(a + n * TAU / 4) * 4.5]); const top = V.flatMap(v => [v[0], v[1] - 5]), faces = [[top, [96, 160, 208]]]; for (let n = 0; n < 4; n++) { const p = V[n], q = V[(n + 1) % 4]; if (p[1] + q[1] > 0) faces.push([[p[0], p[1] - 5, q[0], q[1] - 5, q[0], q[1] + 6, p[0], p[1] + 6], p[0] + q[0] > 0 ? [36, 44, 112] : [48, 90, 158]]); }
    return paint(24, 26, (x, y) => { for (const [p, col] of faces) { const d = sdPoly(p, x, y); if (d < .3) return d > -.9 ? [130, 196, 230] : col; } return null; }); }),
  sat: () => film('sat', 8, f => { const a = f / 8 * TAU, c = Math.cos(a); return paint(36, 18, (x, y) => { const ax = Math.abs(x), h = 2 + 4.5 * Math.abs(c); if (ax < 3.6 && Math.abs(y) < 4) return ax > 2.6 || Math.abs(y) > 3 ? OUTL : x < 0 ? [220, 224, 244] : [134, 140, 180]; if (ax >= 3.6 && ax < 6 && Math.abs(y) < 1) return [180, 186, 210]; if (ax >= 6 && ax < 16 && Math.abs(y) < h) return Math.abs(y) > h - 1 || ax % 4 < 1 ? OUTL : c > 0 ? (y < 0 ? [110, 170, 255] : [52, 92, 200]) : [70, 56, 130]; if (Math.hypot(x, y + 7) < 1.3) return f % 4 < 2 ? [255, 90, 90] : [110, 30, 50]; return null; }); }),
  flag: () => film('flag', 6, f => paint(18, 22, (x, y) => { if (x >= -8 && x < -6.6 && y > -10) return y < -8 ? [255, 220, 110] : [214, 214, 232]; if (x >= -6.6 && x < 8) { const u = (x + 6.6) / 14.6, yy = y + 6 - Math.sin(u * 7 - f / 6 * TAU) * 2.2 * u; if (Math.abs(yy) < 4.2 - u * 1.5) return Math.abs(yy) < 1.2 ? [255, 215, 90] : Math.cos(u * 7 - f / 6 * TAU) > 0 ? [236, 76, 82] : [160, 40, 74]; } return null; })),
  rock: v => film('rock' + v, 1, () => { const n = noiseTile(90 + v); return paint(22, 22, (x, y, i, j) => { const d = Math.hypot(x, y) + (n(i / 4, j / 4, 64) - .5) * 7; if (d > 8.5) return null; if (d > 7.2) return OUTL; const l = -(x * .6 + y * .7) / 8 + (n(i / 2.5 + 5, j / 2.5, 64) - .5) + BAYER4[(j & 3) * 4 + (i & 3)] * .5; return l > .5 ? [176, 164, 180] : l > -.1 ? [128, 114, 142] : [76, 62, 102]; }); })[0]
};
// which art pixels of a finished map are water, lava or wiring
const points = (i, test, n, seed, clear = 0) => {
  const b = world(i).base, d = b.getContext('2d').getImageData(0, 0, WW, WH).data, r = rng(seed), out = [], ok = (x, y) => { const p = (mod(y, WH) * WW + clamp(x, 0, WW - 1)) * 4; return test(d[p], d[p + 1], d[p + 2]); };
  for (let k = 0; k < n * 25 && out.length < n; k++) { const x = r() * WW | 0, y = r() * WH | 0; if (ok(x, y) && (!clear || ok(x - clear, y) && ok(x + clear, y) && ok(x, y - clear) && ok(x, y + clear))) out.push({ x: x * PX, y: y * PX, ph: r() * 20, s: r() }); }
  return out;
};
const scenes = new Map();
function scene(i) {
  let v = scenes.get(i); if (v) return v;
  const id = THEMES[i].id, items = [], seed = 800 + i * 19;
  // evenly spread places, optionally only on matching ground
  const spread = (sd, n, gap, ok, x0 = 24, x1 = 488) => { const r = rng(sd), out = []; for (let k = 0; k < n * 40 && out.length < n; k++) { const x = x0 + r() * (x1 - x0), y = r() * 960; if ((!ok || ok(x, y)) && out.every(p => Math.hypot(p.x - x, Math.min(Math.abs(p.y - y), 960 - Math.abs(p.y - y))) > gap)) out.push({ x, y, ph: r() * 20, s: r() }); } return out; };
  const add = (kind, list, o) => list.forEach(p => items.push({ kind, ...p, ...o }));
  let water = null, lava = null;
  const clouds = (n, alpha) => { add('shade', spread(seed + 40, n, 250), { z: 1, drift: 11, a: alpha * .42 }); add('cloud', spread(seed + 40, n, 250), { z: 3, par: 1.25, drift: 11, a: alpha, dx: -46, dy: -80 }); };
  const birds = (n, v = 34) => add('gull', spread(seed + 50, n, 250), { z: 2, drift: v, par: 1.1 });
  const blue = (r, g, b) => b > r + 40 && b > 80 && b >= g * .95 && r < 140;
  if (id === 'scrapyard') { add('radar', spread(seed, 5, 190)); add('beacon', spread(seed + 1, 7, 130), { col: '#ffb52e' }); add('smoke', spread(seed + 2, 7, 120), { col: '#9a8a94' }); clouds(3, .3); birds(2, 26); }
  else if (id === 'harbour') { water = points(i, blue, 230, seed, 3); add('boat', spread(seed + 1, 3, 260, null, 150, 430), { drift: 0 }); add('beacon', spread(seed + 2, 4, 180, null, 150, 470), { col: '#ff5050' }); birds(4); clouds(3, .34); }
  else if (id === 'canyon') { add('mill', spread(seed, 4, 260)); add('grass', spread(seed + 1, 26, 55)); add('smoke', spread(seed + 2, 6, 150), { col: '#d89a68', gust: 1 }); clouds(4, .3); birds(2, 20); }
  else if (id === 'forest') { water = points(i, blue, 80, seed, 2); add('tree', spread(seed + 1, 34, 50, x => Math.abs(x - 270) > 90)); add('beacon', spread(seed + 2, 5, 150), { col: '#8fffd0' }); birds(3); clouds(3, .32); }
  else if (id === 'ice') { water = points(i, (r, g, b) => b > r + 60 && r < 110, 150, seed, 2); add('radar', spread(seed + 1, 4, 220, null, 200, 470)); add('beacon', spread(seed + 2, 6, 150), { col: '#ff6a5a' }); clouds(3, .36); birds(2, 24); }
  else if (id === 'foundry') { lava = points(i, (r, g, b) => r > 165 && g > 55 && b < 110, 260, seed, 1); add('smoke', spread(seed + 1, 10, 100), { col: '#6a4a58' }); add('beacon', spread(seed + 2, 6, 150), { col: '#ffd23f' }); }
  else if (id === 'clouds') { add('flag', spread(seed, 7, 140)); add('cloud', spread(seed + 1, 4, 230), { z: 2, par: 1.35, drift: 14, a: .42 }); add('cloud', spread(seed + 2, 3, 300), { z: 3, par: 1.75, drift: 30, a: .28, k: 2 }); birds(4, 44); }
  else if (id === 'orbit') { add('rock', spread(seed, 10, 130), { par: 1.2, drift: 5, z: 1 }); add('sat', spread(seed + 1, 3, 260), { drift: 9 }); add('beacon', spread(seed + 2, 4, 210), { col: '#8fe6ff' }); }
  else if (id === 'hive') { add('sac', spread(seed, 18, 80)); add('smoke', spread(seed + 1, 6, 140), { col: '#a8c85a' }); }
  else { const wire = (r, g, b) => b > 140 && g > 80 && r < 130; add('pulse', points(i, wire, 26, seed, 0), { z: 0 }); add('cube', spread(seed + 1, 8, 130)); add('beacon', spread(seed + 2, 7, 120), { col: '#ff5fd8' }); }
  items.sort((a, b) => (a.z || 0) - (b.z || 0)); scenes.set(i, v = { items, water, lava }); return v;
}
function life(g, i, t) {
  const G = typeof Game !== 'undefined' && Game.G, scroll = G ? G.scroll : t * 30, sh = G && G.p ? (G.p.x - 240) / 240 : 0, ox = -16 - sh * 12, S = scene(i), id = THEMES[i].id;
  const o = mod(scroll, 960), sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
  // glints that roll across water, each line pushed sideways like a raster effect
  if (S.water) {
    const passes = [['#bfeeff', 0], ['#6cc0ec', 1], ['#2a78b8', 2]], f = t * 5;
    for (const [col, p] of passes) { g.fillStyle = col; g.globalAlpha = .8 - p * .12; g.beginPath(); for (const a of S.water) { const c = Math.floor(f + a.ph) % 6; if (c !== p && !(p === 1 && c === 3)) continue; const y = mod(a.y + o + 20, 960) - 20; if (y > H) continue; const x = a.x + ox + Math.sin(t * 2.2 + a.y * .045) * 5; g.rect(snap(x), snap(y), (c === 0 ? 4 : c === 1 ? 7 : 5) * PX, PX); if (c === 0) g.rect(snap(x) + PX, snap(y) - PX, PX * 2, PX); } g.fill(); }
    g.globalAlpha = 1;
  }
  if (S.lava) {
    const f = t * 4;
    for (const [col, p, w] of [['#ffe27a', 0, 2], ['#ffae30', 1, 3], ['#e8581c', 2, 3], ['#8a2418', 4, 3]]) { g.fillStyle = col; g.beginPath(); for (const a of S.lava) { if (Math.floor(f + a.y * .03 + a.x * .012 + a.s) % 6 !== p) continue; const y = mod(a.y + o + 20, 960) - 20; if (y > H) continue; g.rect(snap(a.x + ox), snap(y), w * PX, 2 * PX); } g.fill(); }
  }
  if (id === 'orbit' || id === 'core') for (const [n, v, col, w, h] of [[36, .25, '#6070b0', 1, 1], [22, .6, '#a8b8f0', 1, 1], [10, 1.5, '#ffffff', 1, 3]]) { g.fillStyle = col; g.beginPath(); for (let k = 0; k < n; k++) { const x = hash2(k, n) * 500 - sh * 30 * v, y = mod(hash2(n, k + 3) * 750 + scroll * v + t * 24 * v, 750) - 10; g.rect(snap(x), snap(y), PX * w, PX * h); } g.fill(); }
  for (const a of S.items) {
    const k = a.kind, wy = a.y + (a.par ? o + scroll * (a.par - 1) : o); let y = mod(wy + 120, 960) - 120; if (y > H + 100) continue;
    let x = a.x + ox; const tt = t + a.ph;
    if (a.drift) x = mod(a.x + t * a.drift, 700) - 110 + ox - sh * 14 * ((a.par || 1) - 1) * 4;
    if (a.dx) { x += a.dx; y += a.dy; }
    if (k === 'tree') { const f = ART.tree(a.s * 3 | 0); put(g, f[mod(Math.floor(tt * 5 - a.y * .012), 6)], x, y); }
    else if (k === 'grass') put(g, ART.grass()[Math.floor(tt * 6) % 4], x, y);
    else if (k === 'radar') put(g, ART.radar()[Math.floor(tt * 7) % 16], x, y);
    else if (k === 'mill') put(g, ART.mill()[Math.floor(tt * 14) % 8], x, y);
    else if (k === 'gull') { const yy = y + Math.sin(tt * 1.4) * 16, f = Math.sin(tt * .9) > .4 ? 0 : Math.floor(tt * 9) % 4; g.globalAlpha = .28; put(g, ART.gull()[f], x + 22, yy + 40, 1); g.globalCompositeOperation = 'source-over'; g.globalAlpha = .95; put(g, ART.gull()[f], x, yy); put(g, ART.gull()[(f + 1) % 4], x - 24, yy + 16); g.globalAlpha = 1; }
    else if (k === 'boat') put(g, ART.boat()[Math.floor(tt * 8) % 4], x + Math.sin(tt * .5) * 10, mod(a.y + o - t * 16 + 120, 960) - 120 + Math.sin(tt * 2) * 2);
    else if (k === 'beacon') put(g, ART.beacon(a.col)[Math.floor(tt * 7) % 6], x, y);
    else if (k === 'smoke') for (let n = 0; n < 3; n++) { const u = (tt * .45 + n / 3) % 1, f = ART.puff(a.col, a.col); g.globalAlpha = .7 * Math.min(1, u * 4); put(g, f[u * 6 | 0], x + (a.gust ? u * 70 : Math.sin(u * 5 + n * 2) * 8), y - u * (a.gust ? 12 : 46)); g.globalAlpha = 1; }
    else if (k === 'shade') { g.globalAlpha = a.a; put(g, ART.shade(a.s * 3 | 0), x, y, 1.5); g.globalAlpha = 1; }
    else if (k === 'cloud') { g.globalAlpha = a.a; put(g, ART.cloud(a.s * 3 | 0), x, y, a.k || 1); g.globalAlpha = 1; }
    else if (k === 'sac') put(g, ART.sac()[Math.floor(tt * 6 + Math.floor(a.s * 2)) % 6], x, y);
    else if (k === 'cube') put(g, ART.cube()[Math.floor(tt * 10) % 10], x, y + snap(Math.sin(tt * 1.7) * 6));
    else if (k === 'sat') put(g, ART.sat()[Math.floor(tt * 4) % 8], x, y + Math.sin(tt * .8) * 6);
    else if (k === 'flag') put(g, ART.flag()[Math.floor(tt * 10) % 6], x, y);
    else if (k === 'rock') { g.save(); g.translate(snap(x), snap(y)); g.rotate(Math.round((tt * (a.s - .5) * 2) * 8) / 8); const c = ART.rock(a.s * 3 | 0), z = a.s > .7 ? 1.5 : .8; g.drawImage(c, -c.width * z, -c.height * z, c.width * 2 * z, c.height * 2 * z); g.restore(); }
    else if (k === 'pulse') { const u = (tt * .8) % 1, d = (a.s < .5 ? 1 : -1) * (u - .5) * 70; for (let n = 0; n < 6; n++) { g.fillStyle = n ? n < 3 ? '#66e8ff' : '#2a78c8' : '#ffffff'; g.fillRect(snap(x), snap(y + d - n * 4 * (a.s < .5 ? 1 : -1)), PX * 2, PX * 2); } }
  }
  if (id === 'orbit') { const u = (t % 7) / 1.3; if (u < 1) { const x = 520 - u * 600, y = 40 + u * 300; for (let n = 0; n < 24; n++) { g.fillStyle = n < 3 ? '#ffffff' : n < 9 ? '#a8ecff' : n < 16 ? '#4a90e0' : '#3a3c90'; g.fillRect(snap(x + n * 6), snap(y - n * 3), n < 6 ? 4 : 2, n < 6 ? 4 : 2); } } }
  g.imageSmoothingEnabled = sm;
}
const hash2 = (a, b) => { let n = Math.imul(a + 7, 374761393) + Math.imul(b + 3, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- HUD
const FAMILY = '"Silkscreen", monospace';
const texts = new Map(); // finished strings cached as canvases, so a frame costs one drawImage each
if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { texts.clear(); });
function textImage(str, size, color) {
  const key = size + color + str; let c = texts.get(key); if (c) return c;
  if (texts.size > 300) texts.clear();
  const font = `700 ${Math.round(size)}px ${FAMILY}`, probe = textImage.g || (textImage.g = mkCanvas(4, 4).getContext('2d'));
  probe.font = font; const w = Math.ceil(probe.measureText(str).width) + 8, h = Math.ceil(size * 1.6) + 6;
  c = mkCanvas(w * 2, h * 2); const g = c.getContext('2d'); g.scale(2, 2); g.font = font; g.textBaseline = 'middle'; g.textAlign = 'left';
  const x = 3, y = h / 2 - 1, o = size > 18 ? 2 : 1.5, t = tone(color);
  g.fillStyle = '#140a2c'; for (const [dx, dy] of [[-o, -o], [0, -o], [o, -o], [-o, 0], [o, 0], [-o, o], [0, o], [o, o], [0, o + 1.5], [o, o + 1.5]]) g.fillText(str, x + dx, y + dy);
  const gr = g.createLinearGradient(0, y - size / 2, 0, y + size / 2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.38, t.lite); gr.addColorStop(.62, t.mid); gr.addColorStop(1, t.lite);
  g.fillStyle = color.toLowerCase() === '#ffffff' ? '#f4f6ff' : gr; g.fillText(str, x, y);
  c.w = w; c.h = h; texts.set(key, c); return c;
}
const ICONS = {
  hull: ['.kk...kk.', 'kHHk.kBBk', 'kHWBkBBBk', 'kHBBBBBBk', 'kBBBBBBDk', '.kBBBBDk.', '..kBBDk..', '...kDk...', '....k....'],
  bomb: ['......kY.', '.....kk.y', '...kkWk..', '..kHHBBk.', '.kHWBBBBk', '.kHBBBBDk', '.kBBBBDDk', '..kBBDDk.', '...kkkk..'],
  shield: ['kkkk.kkkk', 'kHHBkBBBk', 'kHWBBBBBk', 'kHBBWBBDk', 'kHBWWWBDk', '.kBBWBDk.', '.kBBBDDk.', '..kBDDk..', '...kkk...'],
  bolt: ['...kkk...', '.kkHHBkk.', 'kHWHBBBBk', 'kHHkkkBBk', 'kHBk.kBDk', 'kBBkkkDDk', 'kBBBDDDDk', '.kkBDDkk.', '...kkk...'],
  pixel: ['kkkkkkkkk', 'kRRRkBBBk', 'kRWRkBWBk', 'kRRrkBBbk', 'kkkkkkkkk', 'kYYYkGGGk', 'kYWYkGWGk', 'kYYykGGgk', 'kkkkkkkkk']
};
const ICOL = { hull: '#ee3654', bomb: '#ff9a20', shield: '#2fb4f8', bolt: '#f8b820', pixel: '#ff4fa3' };
const pips = new Map();
function pipImage(kind, full) {
  const key = kind + full; let c = pips.get(key); if (c) return c;
  const R = ramp(full ? ICOL[kind] || '#ffffff' : '#4a4a6a');
  const map = { k: hex('#140a2c'), B: R[3], H: R[4], W: full ? WHITE : R[5], D: R[1], Y: hex(full ? '#fff080' : '#8080a0'), y: hex(full ? '#ff6a20' : '#606080') };
  if (kind === 'pixel' && full) Object.assign(map, { R: hex('#ff4fa3'), r: hex('#b0286c'), B: hex('#4f8dff'), b: hex('#2c50b8'), Y: hex('#ffe04f'), y: hex('#c89820'), G: hex('#56f0a0'), g: hex('#20a068') });
  if (kind === 'pixel' && !full) Object.assign(map, { R: R[3], r: R[1], b: R[1], G: R[3], g: R[1] });
  c = paint(9, 9, (x, y, i, j) => map[ICONS[kind][j][i]] || null); pips.set(key, c); return c;
}
function frame(g, x, y, w, h, col) { g.fillStyle = col; g.fillRect(x + 2, y, w - 4, 2); g.fillRect(x + 2, y + h - 2, w - 4, 2); g.fillRect(x, y + 2, 2, h - 4); g.fillRect(x + w - 2, y + 2, 2, h - 4); }
const hud = {
  text(g, s, x, y, size, align = 'left', color = '#ffffff') {
    const c = textImage(String(s), Math.round(size), color), tw = c.w - 8;
    const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true;
    g.drawImage(c, Math.round(x - (align === 'center' ? tw / 2 : align === 'right' ? tw : 0) - 3), Math.round(y - c.h / 2 + 1), c.w, c.h);
    g.imageSmoothingEnabled = sm;
  },
  bar(g, x, y, w, h, frac, color) {
    x = snap(x); y = snap(y); w = snap(w); h = Math.max(4, snap(h)); const t = tone(color), f = snap(w * clamp(frac));
    g.fillStyle = '#140a2c'; g.fillRect(x - 4, y - 2, w + 8, h + 4); g.fillRect(x - 2, y - 4, w + 4, h + 8);
    g.fillStyle = '#c8d0e8'; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.fillStyle = '#fff'; g.fillRect(x - 2, y - 2, w + 4, 2); g.fillStyle = '#6a70a0'; g.fillRect(x - 2, y + h, w + 4, 2);
    g.fillStyle = '#20163c'; g.fillRect(x, y, w, h);
    if (f > 0) {
      g.fillStyle = t.mid; g.fillRect(x, y, f, h); g.fillStyle = t.lite; g.fillRect(x, y, f, Math.max(2, snap(h * .38))); g.fillStyle = t.dark; g.fillRect(x, y + h - 2, f, 2);
      g.fillStyle = t.core; g.fillRect(x, y + (h > 6 ? 2 : 0), Math.max(0, f - 2), h > 6 ? 2 : 1); g.fillRect(x + f - 2, y, 2, h);
    }
    g.fillStyle = 'rgba(16,8,40,.55)'; for (let k = 12; k < w; k += 12) g.fillRect(x + k, y, 2, h);
  },
  pip(g, x, y, size, kind, full) {
    if (!ICONS[kind]) return; const s = Math.max(9, Math.round(size / 9 * 2) * 4.5), sm = g.imageSmoothingEnabled;
    g.imageSmoothingEnabled = false; g.drawImage(pipImage(kind, !!full), snap(x - s / 2), snap(y - s / 2), s, s); g.imageSmoothingEnabled = sm;
  },
  panel(g, x, y, w, h) {
    x = snap(x); y = snap(y); w = snap(w); h = snap(h); const old = g.globalAlpha;
    g.globalAlpha = old * .9; const n = 6; for (let k = 0; k < n; k++) { g.fillStyle = css(mix([44, 68, 160], [14, 18, 64], k / (n - 1))); g.fillRect(x + 2, snap(y + 2 + (h - 4) * k / n), w - 4, snap((h - 4) / n) + 2); }
    g.globalAlpha = old;
    frame(g, x, y, w, h, '#140a2c'); frame(g, x + 2, y + 2, w - 4, h - 4, '#eef2ff'); frame(g, x + 4, y + 4, w - 8, h - 8, '#6c78b8');
    g.fillStyle = '#fff'; g.fillRect(x + 4, y + 4, 4, 4); g.fillRect(x + w - 8, y + 4, 4, 4);
  }
};

// ---------------------------------------------------------------- title poster
let poster = null;
function hiSprite(name, u) { const f = render(name, u, 0, 0), G = grid(MODELS[name], u), b = MODELS[name].box; return { c: f, cx: G.half, cy: -G.top, w: f.width, h: f.height, box: b }; }
let heroArt = null;
function heroes() { return heroArt || (heroArt = { mech: hiSprite('mech', 1), boss: hiSprite('boss_omega', 1.55), wing: [hiSprite('bot_buzz', 1), hiSprite('bot_zapper', 1)] }); }
// dithered gradient through colour stops [pos, hex]
function gradient(stops) { const s = stops.map(([p, c]) => [p, hex(c)]); return t => { let k = 0; while (k < s.length - 2 && t > s[k + 1][0]) k++; return mix(s[k][1], s[k + 1][1], clamp((t - s[k][0]) / (s[k + 1][0] - s[k][0]))); }; }
function buildPoster(w, h) {
  const px = Math.max(2, Math.round(Math.min(w, h) / 260)), tw = Math.ceil(w / px), th = Math.ceil(h / px), tall = th > tw * 1.15;
  const hz = Math.round(th * (tall ? .53 : .62)), cx = Math.round(tw * (tall ? .5 : .67)), r = rng(9);
  const sky = gradient([[0, '#070a26'], [.3, '#172060'], [.55, '#2c3c92'], [.72, '#8a3c78'], [.86, '#e8603c'], [1, '#ffd060']]), STEP = 22;
  const c = paint(tw, th, (x, y, i, j) => {
    const b = BAYER4[(j & 3) * 4 + (i & 3)];
    if (j < hz) return sky(clamp(Math.floor(j / hz * STEP + b * .9 + .5) / STEP));
    return [20, 14, 40];
  });
  const g = c.getContext('2d'), rect = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(ww), Math.round(hh)); };
  // stars
  for (let i = 0; i < tw * hz / 420; i++) { const x = r() * tw, y = r() * r() * hz * .8; rect(x, y, 1, 1, r() < .2 ? '#fff6d0' : '#8c9ce8'); if (r() < .03) { rect(x - 1, y, 3, 1, '#c8d8ff'); rect(x, y - 1, 1, 3, '#c8d8ff'); } }
  // sun with slotted lower half
  const sr = Math.round(Math.min(tw, th) * (tall ? .3 : .27)), sx = cx, sy = hz - Math.round(sr * .42), sunG = gradient([[0, '#fffbe0'], [.45, '#ffd850'], [.75, '#ff8a30'], [1, '#e83c60']]);
  for (let j = -sr; j <= sr && sy + j < hz; j++) {
    const half = Math.floor(Math.sqrt(sr * sr - j * j)), t = (j + sr) / (sr * 2); if (j > -sr * .05 && ((j + 40000) % 9) < 1 + (j + sr * .05) / sr * 4) continue;
    rect(sx - half, sy + j, half * 2, 1, css(sunG(clamp(Math.floor(t * 12 + BAYER4[(j & 3) * 4]) / 12))));
  }
  // long evening clouds
  for (let k = 0; k < 9; k++) { const y = hz * (.45 + r() * .5), x = r() * tw, len = tw * (.08 + r() * .22); for (let q = 0; q < 4; q++) rect(x - len / 2 + q * len * .08 * (r() - .2), y + q, len * (1 - Math.abs(q - 1.5) * .35), 1, ['#f0906c', '#b8507c', '#70347c', '#48246c'][q]); }
  // ridge lines, far to near
  const ridge = (base, amp, cell, col, lit, seed) => { const n = noiseTile(seed); let prev = 0; for (let x = 0; x < tw; x++) { const v = n(x / cell, 0, 8) * .7 + n(x / (cell / 4), 3, 8) * .3, y = Math.round(base - amp * v); rect(x, y, 1, hz - y, col); if (y < prev) rect(x, y, 1, 3, lit); else rect(x, y, 1, 1, mixHex(col, lit, .35)); prev = y; } };
  ridge(hz, th * .16, 42, '#5a2c74', '#c0607c', 3); ridge(hz, th * .09, 26, '#3a1c5c', '#8a3c70', 5);
  // city silhouette with lit windows
  for (let x = -4; x < tw; ) { const bw = 5 + r() * 12 | 0, bh = (Math.abs(x - cx) < sr * 1.1 ? .012 + r() * .03 : .02 + r() * r() * .12) * th | 0; rect(x, hz - bh, bw, bh, '#22103c'); rect(x, hz - bh, 1, bh, '#8a3864'); if (r() < .3) rect(x + (bw >> 1), hz - bh - 5, 1, 5, '#22103c'); for (let y = hz - bh + 3; y < hz - 2; y += 4) for (let q = 2; q < bw - 2; q += 3) if (r() < .22) rect(x + q, y, 1, 2, r() < .7 ? '#ffc050' : '#60e8ff'); x += bw + (r() < .3 ? 3 : 0); }
  // boss looming: hazed toward the sky, rim lit, hanging above the horizon
  const H2 = heroes(), B = H2.boss, bk = Math.max(1, Math.min(tw * (tall ? .98 : .6) / B.w, th * (tall ? .36 : .62) / B.h));
  const tmp = mkCanvas(B.w, B.h), tg = tmp.getContext('2d'); tg.drawImage(B.c, 0, 0); tg.globalCompositeOperation = 'source-atop';
  const veil = tg.createLinearGradient(0, 0, 0, B.h); veil.addColorStop(0, 'rgba(30,22,80,.34)'); veil.addColorStop(.6, 'rgba(96,40,110,.45)'); veil.addColorStop(1, 'rgba(236,100,70,.72)'); tg.fillStyle = veil; tg.fillRect(0, 0, B.w, B.h);
  const bx = Math.round(cx - B.w * bk / 2), by = Math.round(tall ? th * .025 : th * .02);
  g.imageSmoothingEnabled = false; g.drawImage(tmp, bx, by, Math.round(B.w * bk), Math.round(B.h * bk));
  // eyes and core burning through the haze
  const eyes = [[-6, -48, 2.6], [6, -48, 2.6], [0, -4, 7]].map(([x, y, s]) => ({ x: bx + (B.cx + x / 1.55) * bk, y: by + (B.cy + y / 1.55) * bk, r: s / 1.55 * bk }));
  poster = { key: w + 'x' + h, c, px, tw, th, tall, hz, cx, eyes, mech: H2.mech, wing: H2.wing };
  // ground plane buffer, filled each frame
  const gh = th - hz, gc = mkCanvas(tw, gh); poster.gc = gc; poster.img = gc.getContext('2d').createImageData(tw, gh);
  const tex = new Uint8Array(64 * 64), n = fbm(77, 30, 3); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) tex[y * 64 + x] = clamp(Math.floor((n(x * 1.9, y * 3.75) - .3) * 8), 0, 3);
  poster.tex = tex;
  return poster;
}
// Mode-7 style floor: perspective tiles scrolling toward the viewer
function floor(P, t) {
  const { tw, th, hz, cx, tex } = P, gh = th - hz, d = P.img.data;
  const pal = ['#24143e', '#341c52', '#482662', '#603070'].map(hex), alt = ['#2c1c50', '#40286a', '#56347c', '#74408a'].map(hex), haze = hex('#e8684c'), line = hex('#ff70a8');
  for (let j = 0; j < gh; j++) {
    const z = th * .2 / (j + 3), fog = clamp(1 - j / (gh * .45)), wz = z * 46 + t * 34, v = Math.floor(wz), tz = v & 63, stripe = Math.floor(wz / 32) & 1;
    for (let i = 0; i < tw; i++) {
      const wx = (i - cx + .5) * z * 1.6, u = Math.floor(wx) & 63, k = tex[tz * 64 + u], c = (Math.floor((wx + 1024) / 32) + stripe) & 1 ? pal : alt, b = BAYER4[(j & 3) * 4 + (i & 3)];
      let col = c[k]; const gx = ((wx % 32) + 32) % 32; if ((gx < z * 1.6 || ((wz % 32) + 32) % 32 < 46 * z / (j + 3)) && z < 1.6) col = line;
      const f = clamp(Math.floor((fog * fog + b * .16) * 8) / 8), n = (j * tw + i) * 4;
      d[n] = col[0] + (haze[0] - col[0]) * f; d[n + 1] = col[1] + (haze[1] - col[1]) * f; d[n + 2] = col[2] + (haze[2] - col[2]) * f; d[n + 3] = 255;
    }
  }
  P.gc.getContext('2d').putImageData(P.img, 0, 0);
}
function title(g, w, h, time = 0) {
  const P = poster && poster.key === w + 'x' + h ? poster : buildPoster(w, h), { px, tw, th, hz, cx, tall } = P, out = g, sm = g.imageSmoothingEnabled;
  // composed at art resolution, then blown up in a single blit
  g = (P.back || (P.back = mkCanvas(tw, th))).getContext('2d'); g.imageSmoothingEnabled = false;
  g.drawImage(P.c, 0, 0); floor(P, time); g.drawImage(P.gc, 0, hz);
  const R = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(ww), Math.round(hh)); };
  R(0, hz - 1, tw, 1, '#ffe090');
  const pulse = .5 + .5 * Math.sin(time * 3);
  for (const e of P.eyes) { const rr = e.r * (1 + pulse * .15); for (const [k, col] of [[1.9, 'rgba(255,60,200,.18)'], [1.35, 'rgba(255,70,200,.35)'], [.8, '#ff58d8'], [.4, '#ffffff']]) { g.fillStyle = col; const s = Math.max(1, Math.round(rr * k)); g.fillRect(Math.round(e.x - s), Math.round(e.y - s / 2), s * 2, s); g.fillRect(Math.round(e.x - s / 2), Math.round(e.y - s), s, s * 2); } }
  // the mech
  const M = P.mech, mk = Math.max(1, Math.floor(Math.min(tw * (tall ? .62 : .42) / M.w, th * (tall ? .3 : .55) / M.h) * 4) / 4);
  const mx = Math.round(cx - M.cx * mk), my = Math.round((tall ? th * .46 : th * .61) - M.cy * mk + Math.sin(time * 2) * 2), mw = Math.round(M.w * mk), mh = Math.round(M.h * mk);
  const ox = mx + M.cx * mk, oy = my + M.cy * mk, unit = mk;
  // ground shadow
  for (let k = 0; k < 4; k++) R(ox - (26 - k * 3) * unit, Math.max(hz + 6, oy + 56 * unit) + k * 2 - 4, (52 - k * 6) * unit, 2, 'rgba(12,4,30,.3)');
  // bullets fanning down from the boss
  const boss = P.eyes[2], cols = ['#ff2f7d', '#12b5f5', '#ffb700', '#9b4dff'];
  for (let i = 0; i < 46; i++) {
    const a = .5 * Math.PI + ((i % 12) - 5.5) * .21 + Math.floor(i / 12) * .07, d = (time * 26 + Math.floor(i / 12) * 46 + (i % 2) * 9) % 190 + 24, x = boss.x + Math.cos(a) * d * 1.15, y = boss.y + Math.sin(a) * d;
    if (Math.abs(x - ox) < 28 * unit && y > oy - 36 * unit) continue;
    if (y > th) continue; const s = bullet(i % 5 ? 'orb' : 'big', cols[Math.floor(i / 12)]), f = s.frames[Math.floor(time * 9 + i) & 1]; g.drawImage(f, Math.round(x - f.width / 2), Math.round(y - f.height / 2));
  }
  // twin laser volleys rising from the cannons
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const y = oy - 34 * unit - ((time * 130 + k * 34 + (s > 0 ? 17 : 0)) % 140), x = ox + s * 18.5 * unit, len = 7 * unit; if (y < th * .08) continue; R(x - 2, y, 4, len, '#106890'); R(x - 1, y - 1, 2, len + 2, '#60e8ff'); R(x - 1, y + 1, 2, len * .5, '#ffffff'); }
  for (const s of [-1, 1]) { const fx = ox + s * 8.5 * unit, fy = oy + 35 * unit, f = Math.floor(time * 20 + s) & 3; for (let q = 0; q < 14 + f; q++) { const k = q / (14 + f), ww = Math.max(1, (1 - k * k) * 4.6 * unit); R(fx - ww, fy + q * unit * 1.4, ww * 2, Math.ceil(unit * 1.4), k < .25 ? '#fffbe0' : k < .5 ? '#ffd23f' : k < .75 ? '#ff7a1a' : '#d8361e'); } }
  g.drawImage(M.c, mx, my, mw, mh);
  // helper drones
  P.wing.forEach((s, i) => { const k = Math.max(1, Math.max(1, Math.floor(mk * .75))), x = ox + (i ? 1 : -1) * 48 * unit, y = oy + 8 * unit + Math.sin(time * 3 + i * 2) * 3; g.drawImage(s.c, Math.round(x - s.cx * k), Math.round(y - s.cy * k), s.w * k, s.h * k); });
  // muzzle glints, embers and speed motes
  const r = rng(5);
  for (let i = 0; i < 44; i++) { const a = r(), b = r(), c = r(), x = a * tw + Math.sin(time + a * 30) * 6, y = th - ((b * th + time * (14 + c * 34)) % th); R(x, y, c > .85 ? 2 : 1, c > .85 ? 2 : 1, c > .5 ? '#ffd060' : '#ff6a5a'); }
  // darken the lower left where the words sit
  const shade = g.createRadialGradient(0, th, 0, 0, th, Math.max(tw, th) * (tall ? .72 : .66)); shade.addColorStop(0, 'rgba(8,4,26,.88)'); shade.addColorStop(.55, 'rgba(8,4,26,.6)'); shade.addColorStop(1, 'rgba(8,4,26,0)'); g.fillStyle = shade; g.fillRect(0, 0, tw, th);
  if (tall) { const low = g.createLinearGradient(0, th * .55, 0, th * .72); low.addColorStop(0, 'rgba(8,4,26,0)'); low.addColorStop(1, 'rgba(8,4,26,.78)'); g.fillStyle = low; g.fillRect(0, th * .55, tw, th * .45); }
  out.imageSmoothingEnabled = false; out.drawImage(P.back, 0, 0, tw * px, th * px); out.imageSmoothingEnabled = sm;
}

ERAS[2] = { name: '16-bit', fps: 18, px: PX, charge, danger, shadows: { dx: 14, dy: 22, alpha: .22, scale: .9 }, fonts: ['700 16px "Silkscreen"', '400 16px "Silkscreen"', '400 16px "DotGothic16"', '400 16px "Press Start 2P"'], fontUrl: 'https://fonts.googleapis.com/css2?family=DotGothic16&family=Press+Start+2P&family=Silkscreen:wght@400;700&display=swap', sprite, bullet, boom, spark, beam, bolt, telegraph, ring, flame, shield, world, weather, hud, title };
}
