// ERA 3: "32-bit" polygons. A small software rasteriser turns the flat models into lit, textured, snapped 3D meshes.
{
  const PX = 2, ZK = 1.6, PITCH = .38;
  const cache = new Shelf(), memo = (k, f) => { let v = cache.get(k); if (v === undefined) cache.set(k, v = f()); return v; };
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const L = norm([-.55, -.6, .58]), HV = norm([L[0], L[1], L[2] + 1]), RIM = norm([.75, .6, .12]);
  const hash = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const BD = BAYER4.map(v => v * 8);
  const q15 = v => { v = v < 0 ? 0 : v > 255 ? 255 : v | 0; return (v & 248) | (v >> 5); };

  // ---------------------------------------------------------------- rasteriser
  const target = (w, h, dither = true) => ({ w, h, dither, col: new Uint8ClampedArray(w * h * 4), z: new Float32Array(w * h).fill(-1e9) });
  // tiny textures, sampled with a blur (bilinear), as the old consoles did: n x n multipliers, s = logical px per texel
  const texture = (n, s, f) => ({ n, s, d: Array.from({ length: n * n }, (_, i) => f(i % n, i / n | 0)) });
  const HAZARD = texture(8, 1.6, (x, y) => (x + y & 7) < 4 ? [1, .8, .16] : [.14, .11, .17]);
  const PANEL = texture(8, 1.5, (x, y) => { const v = x === 0 || y === 0 ? .5 : x === 7 || y === 7 ? 1.2 : y === 3 || y === 5 ? .66 : .92 + hash(x, y) * .12; return [v, v, v * 1.04]; });
  const ground_ = (seed, lo, hi) => texture(32, 5, (x, y) => { const n = vnoise4(x / 4, y / 4, 8, seed) * .7 + hash(x + seed, y) * .3, v = lerp(lo, hi, n); return [v, v, v]; });
  const vnoise4 = (x, y, per, seed) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, h = (a, b) => hash((a % per) + seed * 31, b % per); return lerp(lerp(h(i, j), h(i + 1, j), fx), lerp(h(i, j + 1), h(i + 1, j + 1), fx), fy); };
  const smp = [1, 1, 1];
  function sample(t, u, v) {
    const n = t.n, x = u / t.s - .5, y = v / t.s - .5, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, i0 = (i % n + n) % n, j0 = (j % n + n) % n, i1 = (i0 + 1) % n, j1 = (j0 + 1) % n;
    const a = t.d[j0 * n + i0], b = t.d[j0 * n + i1], c = t.d[j1 * n + i0], d = t.d[j1 * n + i1];
    for (let k = 0; k < 3; k++) { const top = a[k] + (b[k] - a[k]) * fx; smp[k] = top + (c[k] + (d[k] - c[k]) * fx - top) * fy; }
    return smp;
  }
  // vertices a,b,c = [sx, sy, depth, diffuse, spec, rim, ao, u, v, (r, g, b)]. One flat colour per facet; dither only where something really grades.
  function raster(T, a, b, c, col, kind, seed, fog, fogK, mat) {
    const x0 = a[0], y0 = a[1], x1 = b[0], y1 = b[1], x2 = c[0], y2 = c[1];
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (!area) return;
    const W_ = T.w, mnx = Math.max(0, Math.floor(Math.min(x0, x1, x2))), mxx = Math.min(W_ - 1, Math.ceil(Math.max(x0, x1, x2))),
      mny = Math.max(0, Math.floor(Math.min(y0, y1, y2))), mxy = Math.min(T.h - 1, Math.ceil(Math.max(y0, y1, y2)));
    const inv = 1 / area, D = T.col, Z = T.z, gour = a.length > 9, tex = mat && mat.tex;
    const grad = T.dither && (gour || Math.abs(a[6] - b[6]) + Math.abs(a[6] - c[6]) > .02);
    for (let y = mny; y <= mxy; y++) {
      const py = y + .5;
      for (let x = mnx; x <= mxx; x++) {
        const px = x + .5;
        const w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) * inv; if (w1 < -.001) continue;
        const w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) * inv; if (w2 < -.001) continue;
        const w0 = 1 - w1 - w2; if (w0 < -.001) continue;
        const i = y * W_ + x, z = w0 * a[2] + w1 * b[2] + w2 * c[2]; if (z <= Z[i]) continue; Z[i] = z;
        let r = col[0], g = col[1], bl = col[2];
        if (gour) { r = w0 * a[9] + w1 * b[9] + w2 * c[9]; g = w0 * a[10] + w1 * b[10] + w2 * c[10]; bl = w0 * a[11] + w1 * b[11] + w2 * c[11]; }
        if (tex) { const q = sample(tex, w0 * a[7] + w1 * b[7] + w2 * c[7], w0 * a[8] + w1 * b[8] + w2 * c[8]); r *= q[0]; g *= q[1]; bl *= q[2]; }
        const ao = w0 * a[6] + w1 * b[6] + w2 * c[6];
        if (kind === 0) { // emissive: full bright, hot where ao > 1
          const h = ao > 1 ? Math.min(1, ao - 1) : 0, m = ao > 1 ? 1.08 : .6 + .45 * ao;
          r = r * m + (255 - r) * h * .85; g = g * m + (255 - g) * h * .85; bl = bl * m + (255 - bl) * h * .85;
        } else {
          const d = a[3], s = a[4] * 120, rim = a[5];
          const ground = kind === 2 && T.scene, k = (ground ? .46 + .92 * d : mat && mat.bright ? .48 + .72 * d : .36 + 1.12 * d) * ao, rm = ground ? .1 : mat && mat.wall ? .5 : .3, cool = (1 - d) * (ground ? 10 : 22);
          r = r * k + s + rim * 60 * rm; g = g * k + s + rim * 150 * rm; bl = bl * k + s + rim * 240 * rm + cool;
        }
        if (fogK) { r += (fog[0] - r) * fogK; g += (fog[1] - g) * fogK; bl += (fog[2] - bl) * fogK; }
        const j = i * 4;
        if (grad) { const n = BD[(y & 3) * 4 + (x & 3)]; D[j] = q15(r + n); D[j + 1] = q15(g + n); D[j + 2] = q15(bl + n); }
        else if (T.dither) { D[j] = q15(r + 3); D[j + 1] = q15(g + 3); D[j + 2] = q15(bl + 3); }
        else { D[j] = r; D[j + 1] = g; D[j + 2] = bl; }
        D[j + 3] = 255;
      }
    }
  }

  // ---------------------------------------------------------------- meshes: triangle = {v:[[x,y,z]x3], n:[n x3], ao:[3], uv:[[u,v]x3], c:rgb, kind, seed}
  const cross = (a, b, c) => [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
  function tri(M, a, b, c, col, o = {}) {
    let n = o.n;
    if (!n) { let f = norm(cross(a, b, c)); const h = o.hint || [0, 0, 1]; if (f[0] * h[0] + f[1] * h[1] + f[2] * h[2] < 0) f = [-f[0], -f[1], -f[2]]; n = [f, f, f]; }
    M.push({ v: [a, b, c], n, ao: o.ao || [1, 1, 1], uv: o.uv || [[a[0], a[1]], [b[0], b[1]], [c[0], c[1]]], c: col, kind: o.kind === undefined ? 1 : o.kind, seed: o.seed || 0, wall: !!o.wall, tex: o.tex, bright: o.bright });
  }
  const area2 = p => { let s = 0; for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return s; };
  function earClip(p) {
    const idx = p.map((_, i) => i), out = [], cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    let guard = 0;
    while (idx.length > 3 && guard++ < 500) {
      let cut = false;
      for (let i = 0; i < idx.length; i++) {
        const n = idx.length, ia = idx[(i + n - 1) % n], ib = idx[i], ic = idx[(i + 1) % n], a = p[ia], b = p[ib], c = p[ic];
        if (cr(a, b, c) <= 1e-6) continue;
        if (idx.some(k => k !== ia && k !== ib && k !== ic && cr(a, b, p[k]) >= 0 && cr(b, c, p[k]) >= 0 && cr(c, a, p[k]) >= 0)) continue;
        out.push([ia, ib, ic]); idx.splice(i, 1); cut = true; break;
      }
      if (!cut) break;
    }
    for (let i = 1; i < idx.length - 1; i++) out.push([idx[0], idx[i], idx[i + 1]]);
    return out;
  }
  // Low poly on purpose: drop every corner that moves the outline less than a couple of pixels
  function simplify(p, max, tol) {
    p = p.slice();
    while (p.length > 3) {
      let bi = -1, bd = 1e9;
      for (let i = 0, n = p.length; i < n; i++) { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], v = p[i], ex = b[0] - a[0], ey = b[1] - a[1], h = clamp(((v[0] - a[0]) * ex + (v[1] - a[1]) * ey) / (ex * ex + ey * ey || 1)), d = Math.hypot(v[0] - a[0] - ex * h, v[1] - a[1] - ey * h); if (d < bd) bd = d, bi = i; }
      if (bd > tol && (p.length <= max || bd > tol * 1.6)) break;
      p.splice(bi, 1);
    }
    return p;
  }
  // A faceted slab: sloping walls up to the outline, then a few big flat triangles up to an apex or a ridge. p = [[x,y]...]
  function solid(M, p, zb, zt, col, o = {}) {
    if (area2(p) < 0) p = p.slice().reverse();
    let per = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    let inr = area2(p) / per;
    if (o.disc && p.length > 8) p = Array.from({ length: 8 }, (_, i) => p[Math.round(i * p.length / 8) % p.length]);
    else p = simplify(p, o.max || 7, Math.min(2.4, Math.max(.6, inr * .6)));
    const n = p.length, kind = o.emit ? 0 : 1, seed = o.seed || 0, bright = o.bright;
    const h = Math.max(.6, Math.min(inr * (o.apex === undefined ? .9 : o.apex), 11, Math.max(2, (zt - zb) * .9))), zs = Math.max(zb + .4, zt - h);
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, hint = [dy / len, -dx / len, .25];
      const A0 = [a[0], a[1], zb], B0 = [b[0], b[1], zb], A1 = [a[0], a[1], zs], B1 = [b[0], b[1], zs], lo = kind ? .5 : .6, hi = kind ? .86 : .95, uv = [[0, 0], [len, 0], [len, zs - zb], [0, zs - zb]];
      tri(M, A0, B0, B1, col, { hint, kind: kind && 2, bright, seed, wall: 1, ao: [lo, lo, hi], uv: [uv[0], uv[1], uv[2]] });
      tri(M, A0, B1, A1, col, { hint, kind: kind && 2, bright, seed, wall: 1, ao: [lo, hi, hi], uv: [uv[0], uv[2], uv[3]] });
    }
    let cx = 0, cy = 0; for (const v of p) cx += v[0] / n, cy += v[1] / n;
    const face = (a, b, c, k = 1) => tri(M, a, b, c, col, { bright, seed, kind: kind && 2, ao: kind ? [k, k, k] : [.9, .9, c[2] >= zt - .01 ? 1.9 : .9] });
    const up = v => [v[0], v[1], zs];
    const star = p.every((a, i) => { const b = p[(i + 1) % n]; return (a[0] - cx) * (b[1] - cy) - (a[1] - cy) * (b[0] - cx) > 0; });
    if (!star) { // concave: crumple the outline so neighbouring triangles still catch the light differently
      const z = i => zs + (i & 1 ? h * .8 : h * .15);
      for (const [i, j, k] of earClip(p)) face([p[i][0], p[i][1], z(i)], [p[j][0], p[j][1], z(j)], [p[k][0], p[k][1], z(k)]);
      return;
    }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const v of p) x0 = Math.min(x0, v[0]), x1 = Math.max(x1, v[0]), y0 = Math.min(y0, v[1]), y1 = Math.max(y1, v[1]);
    const w = x1 - x0, ht = y1 - y0, long = !o.disc && Math.max(w, ht) > Math.min(w, ht) * 1.7, r = long ? Math.abs(w - ht) * .34 : 0;
    const R = long ? [[cx - (w > ht ? r : 0), cy - (w > ht ? 0 : r), zt], [cx + (w > ht ? r : 0), cy + (w > ht ? 0 : r), zt]] : [[cx, cy, zt]];
    const near = p.map((a, i) => { const b = p[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; return R.length > 1 && Math.hypot(mx - R[1][0], my - R[1][1]) < Math.hypot(mx - R[0][0], my - R[0][1]) ? 1 : 0; });
    for (let i = 0; i < n; i++) {
      face(up(p[i]), up(p[(i + 1) % n]), R[near[i]]);
      const prev = near[(i + n - 1) % n]; if (prev !== near[i]) face(up(p[i]), R[near[i]], R[prev], .96);
    }
  }
  const pairs = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
  const box = (cx, cy, w, h) => [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]];
  const circle = (cx, cy, r, n, ry = r) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i + .5) / n * TAU) * r, cy + Math.sin((i + .5) / n * TAU) * ry]);
  // A few textured quads, the console way of adding detail: hazard stripes and pressed panels
  function greebles(model) {
    const out = [], add = (c, z, p, tex) => out.push({ c, z, p: p.flat(), tex });
    if (model.name === 'mech') {
      for (const s of [-1, 1]) add('a', 21.5, box(s * 18.5, -10, 8, 8), PANEL);
      add('w', 19, box(0, 7, 12, 3.6), HAZARD);
    } else if (model.boss || model.name.startsWith('mini')) {
      const size = q => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < q.p.length; i += 2) x0 = Math.min(x0, q.p[i]), x1 = Math.max(x1, q.p[i]), y0 = Math.min(y0, q.p[i + 1]), y1 = Math.max(y1, q.p[i + 1]); return [x0, y0, x1, y1, (x1 - x0) * (y1 - y0)]; };
      const big = model.parts.filter(q => !q.disc && q.c !== 'g').map(q => [q, size(q)]).sort((a, b) => b[1][4] - a[1][4]).slice(0, 5);
      big.forEach(([q, [x0, y0, x1, y1]], i) => {
        const cx = (x0 + x1) / 2, cy = lerp(y0, y1, .68), w = Math.min(22, (x1 - x0) * .55), h = Math.min(14, (y1 - y0) * .35);
        if (w < 7 || h < 5 || sdPoly(q.p, cx, cy) > -3) return;
        if (i % 2) add('a', q.z + 1.4, box(cx, cy, w, Math.min(h, 5.5)), HAZARD); else add(q.c, q.z + 1.2, box(cx, cy, w * .8, h), PANEL);
      });
    }
    return out;
  }
  const ORGANIC = new Set(['boss_mantis', 'boss_hive', 'boss_scorpion', 'mini_crab', 'mini_eye', 'jelly', 'wasp', 'snakehead', 'snakebody', 'splitter', 'splitling']);
  const MECH = { a: '#dfe4f2', c: '#f0301c', w: '#f8c010', b: '#2a6ae8' };
  // A joint (`name.joint`) gets the same colours, panel detail and wobble as its whole model, so a rig reads as one machine.
  const baseName = name => MODELS[name].base || name;
  const detail = name => {
    const m = MODELS[name]; if (!m.base) return greebles(m);
    const whole = MODELS[m.base], mine = new Set(m.parts);
    return greebles(whole).filter(g => { let x = 0, y = 0; for (let i = 0; i < g.p.length; i += 2) x += g.p[i], y += g.p[i + 1]; x *= 2 / g.p.length; y *= 2 / g.p.length; let top = null; for (const q of whole.parts) if (sdPoly(q.p, x, y) < 0 && (!top || q.z > top.z)) top = q; return mine.has(top); });
  };
  const modelMesh = name => memo('m' + name, () => {
    const m = MODELS[name], bn = baseName(name), M = [], decals = ORGANIC.has(bn) ? [] : detail(name), big = m.boss || bn.startsWith('mini'), mech = bn === 'mech';
    // bosses: the higher a part sits, the further it is extruded, so it shows real side walls
    const lift = z => z * ZK + (big ? Math.max(0, z - 6) * .8 : 0);
    m.parts.forEach((q, i) => {
      const zt = lift(q.z) + i * .02, zb = lift(q.z - q.t) - 1, bright = mech && (q.c === 'a' || q.c === 'c' || q.c === 'w');
      const col = mech && MECH[q.c] || m.pal[q.c], P = pairs(q.p);
      if (q.c !== 'g' && !q.disc && Math.abs(area2(P)) < 22 && big) return; // crumbs: too small to be a polygon
      solid(M, P, zb, zt, hexRgb(col), { disc: q.disc, emit: q.c === 'g', seed: i * 7 % 31, bright, max: big ? 6 : 7 });
    });
    for (const d of decals) {
      const z = lift(d.z), col = d.tex === HAZARD ? [255, 255, 255] : hexRgb(mech && MECH[d.c] || (MODELS[bn] || m).pal[d.c]), P = pairs(d.p), x0 = P[0][0], y0 = P[0][1], V = P.map(v => [v[0], v[1], z]), uv = P.map(v => [v[0] - x0, v[1] - y0]);
      for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) tri(M, V[i], V[j], V[k], col, { kind: 2, tex: d.tex, uv: [uv[i], uv[j], uv[k]], n: [[0, 0, 1], [0, 0, 1], [0, 0, 1]] });
    }
    let z0 = 1e9, z1 = -1e9; for (const t of M) for (const v of t.v) z0 = Math.min(z0, v[2]), z1 = Math.max(z1, v[2]);
    M.zm = m.base ? modelMesh(m.base).zm : (z0 + z1) / 2; return M;
  });

  // ---------------------------------------------------------------- transforms: R is a row-major 3x3
  const rot = (roll = 0, pitch = 0, yaw = 0) => {
    const cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    // yaw about z, then pitch about x, then roll about y
    const Y = [cy, -sy, 0, sy, cy, 0, 0, 0, 1], P = [1, 0, 0, 0, cp, -sp, 0, sp, cp], Rr = [cr, 0, sr, 0, 1, 0, -sr, 0, cr];
    const mul = (a, b) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return o; };
    return mul(Rr, mul(P, Y));
  };
  const ap = (R, x, y, z) => [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z];
  // Draw mesh. o: R, s scale, k camera pitch, px, tx,ty (texels), zm pivot, fog, fogK, mirrorless
  function draw(T, M, o) {
    const R = o.R || rot(), s = o.s || 1, k = o.k === undefined ? PITCH : o.k, px = o.px || PX, zm = o.zm === undefined ? M.zm : o.zm, tx = o.tx || 0, ty = o.ty || 0;
    const kx = o.kx || 0, view = norm([kx, k, 1]);
    for (const t of M) {
      const N = t.n.map(n => ap(R, n[0], n[1], n[2]));
      if (t.wall && N[0][0] * view[0] + N[0][1] * view[1] + N[0][2] * view[2] < -.04) continue;
      const V = t.v.map((v, i) => {
        const p = ap(R, v[0] * s, v[1] * s, (v[2] - zm) * s), n = N[i];
        const d = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]), h = Math.max(0, n[0] * HV[0] + n[1] * HV[1] + n[2] * HV[2]), r = Math.max(0, n[0] * RIM[0] + n[1] * RIM[1] + n[2] * RIM[2]);
        const h4 = h * h * h * h, h16 = h4 * h4 * h4 * h4;
        // vertices land on whole art pixels and wobble from pose to pose, the way untextured console polygons did
        const jx = o.jit ? (hash(v[0] * 3 + o.jit * 97, v[1] * 3 + v[2]) - .5) * .9 : 0, jy = o.jit ? (hash(v[1] * 3 + o.jit * 53, v[0] * 3 - v[2]) - .5) * .9 : 0;
        return [Math.round((p[0] - p[2] * kx) / px + tx + jx), Math.round((p[1] - p[2] * k) / px + ty + jy), p[2] + p[1] * k + p[0] * kx + (o.dz || 0), d, h16 * .75, r * r, t.ao[i], t.uv[i][0], t.uv[i][1]];
      });
      raster(T, V[0], V[1], V[2], t.c, t.kind, t.seed, o.fog, o.fogK, t);
    }
  }
  function bounds(M, o) {
    const R = o.R, k = o.k, kx = o.kx || 0, b = [1e9, 1e9, -1e9, -1e9];
    for (const t of M) for (const v of t.v) { const p = ap(R, v[0], v[1], v[2] - M.zm), x = (p[0] - p[2] * kx) / o.px, y = (p[1] - p[2] * k) / o.px; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
    return b;
  }
  // no ink outline: only the darkening where one part overhangs another (edge: a keyline, for HUD icons alone)
  function contact(T, edge = false) {
    const { w, h, col, z } = T, out = [], shade = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!col[i * 4 + 3]) { if (edge && [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y ? i - w : -1, y < h - 1 ? i + w : -1].some(j => j >= 0 && col[j * 4 + 3] === 255)) out.push(i); }
      else if (x > 1 && y > 2 && z[i - 2 * w - 1] - z[i] > 8) shade.push(i);
    }
    for (const i of shade) for (let c = 0; c < 3; c++) col[i * 4 + c] *= .66;
    for (const i of out) { col[i * 4] = 16; col[i * 4 + 1] = 12; col[i * 4 + 2] = 30; col[i * 4 + 3] = 240; }
    return T;
  }
  const toCanvas = T => { const c = mkCanvas(T.w, T.h); c.getContext('2d').putImageData(new ImageData(T.col, T.w, T.h), 0, 0); return c; };

  // ---------------------------------------------------------------- sprites
  function renderSet(M, poses, k, px, fps, kx = 0) {
    let b = [1e9, 1e9, -1e9, -1e9];
    for (const set of poses) for (const p of set) { const q = bounds(M, { R: p, k, px, kx }); b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; }
    const cx = Math.ceil(-b[0]) + 2, cy = Math.ceil(-b[1]) + 2, w = cx + Math.ceil(b[2]) + 2, h = cy + Math.ceil(b[3]) + 2;
    const sets = poses.map(set => set.map((R, f) => { const T = target(w, h); draw(T, M, { R, k, px, kx, tx: cx, ty: cy, jit: set.length > 1 ? f + 1 : 0 }); return toCanvas(contact(T)); }));
    return { sets, sprite: { frames: sets[0], fps, px, smooth: false, w: w * px, h: h * px, ox: cx * px, oy: cy * px } };
  }
  // all-emissive player shots: one opaque flat colour, slim, so they never pass for enemy fire
  function boltSprite(m) {
    const px = 1, [x0, y0, x1, y1] = m.box, K = .6, ox = Math.ceil(-x0 * K) + 1, oy = Math.ceil(-y0) + 1, w = ox + Math.ceil(x1 * K) + 1, h = oy + Math.ceil(y1) + 1;
    const col = hexRgb(m.pal.g), T = target(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = (x + .5 - ox) / K, Y = y + .5 - oy;
      if (m.parts.some(q => q.c === 'g' && sdPoly(q.p, X, Y) < .2)) { const j = (y * w + x) * 4; for (let k = 0; k < 3; k++) T.col[j + k] = col[k]; T.col[j + 3] = 255; }
    }
    return { frames: [toCanvas(T)], fps: 1, px, smooth: false, w, h, ox, oy };
  }
  const sprite = name => memo('s' + name, () => {
    const m = MODELS[name];
    if (m.group === 'bullets' && m.parts.every(q => q.c === 'g')) return boltSprite(m);
    const M = modelMesh(name), bn = baseName(name), cyc = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU));
    if (m.base && bn === 'mech') return renderSet(M, [cyc(4, a => rot(Math.sin(a) * .045, Math.cos(a) * .025))], PITCH, PX, 7, .1).sprite;
    if (name === 'mech') {
      const poses = [-2, -1, 0, 1, 2].map(b => cyc(4, a => rot(b * .245 + Math.sin(a) * .045, Math.cos(a) * .025)));
      const r = renderSet(M, poses, PITCH, PX, 7, .1);
      r.sprite.frames = r.sets[2]; r.sprite.banks = r.sets; return r.sprite;
    }
    let poses, k = PITCH, px = PX, fps = 8;
    if (m.group === 'effects') px = 1;
    if (m.group === 'bullets') { poses = [rot()]; k = m.spin ? .08 : .12; px = 1; fps = 1; }
    else if (m.spin) { if (m.group === 'effects') { poses = [rot()]; k = .22; fps = 1; } else { poses = [rot()]; k = .2; fps = 1; } }
    else if (m.boss) { poses = cyc(5, a => rot(Math.sin(a) * .085, Math.cos(a) * .035)); fps = 4; }
    else if (m.group === 'world') { poses = [rot()]; fps = 1; }
    else if (m.group === 'effects') poses = cyc(8, a => rot(Math.sin(a) * .5));
    else poses = cyc(8, a => rot(Math.sin(a) * .2, Math.cos(a) * .09));
    const big = m.boss || bn.startsWith('mini');
    if (big) k = m.spin ? k : .44;
    return renderSet(M, [poses], k, px, fps, m.spin || m.group === 'bullets' ? 0 : big ? .22 : .12).sprite;
  });

  // ---------------------------------------------------------------- enemy bullets (px 1): cut gems. Flat facets, hot core, dark edge
  const bullet = (type, color) => memo('b' + type + color, () => {
    if (color === '#12b5f5') color = '#48dcff'; // the shared cyan is as bright as sea, ice and sky here: lighter, it stands out on all three
    const r = BULLET_TYPES[type], col = hexRgb(color), white = [255, 255, 255], dark = mixRgb(col, [6, 0, 16], .86);
    const s = 2 * Math.ceil(type === 'needle' ? 14 : type === 'shard' ? 11 : r + 5), nf = 6;
    const TONES = [mixRgb(col, white, .68), mixRgb(col, white, .28), col, mixRgb(col, [30, 0, 60], .42)];
    const frames = Array.from({ length: nf }, (_, f) => {
      const T = target(s, s, false), pulse = [0, .5, 1, 1, .5, 0][f];
      // outline corners, and the ridge they all climb to
      let P;
      if (type === 'needle') P = [[0, -12], [4.2, -1], [0, 10], [-4.2, -1]];
      else if (type === 'shard') P = [[0, -9], [6, -2], [0, 9], [-5, 0]];
      else if (type === 'star') P = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU + f / nf * TAU / 4, q = i % 2 ? r * .62 : r + 4; return [Math.sin(a) * q, -Math.cos(a) * q]; });
      else { const n = 6, R = r + 1.6, turn = f / nf * TAU / n; P = Array.from({ length: n }, (_, i) => { const a = i / n * TAU + turn; return [Math.cos(a) * R, Math.sin(a) * R]; }); }
      const n = P.length, poly = P.flat();
      const tone = P.map((a, i) => { const b = P[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, l = Math.hypot(mx, my) || 1, d = -(mx * .66 + my * .75) / l; return TONES[d > .55 ? 0 : d > -.05 ? 1 : d > -.65 ? 2 : 3]; });
      const core = type === 'ring' ? 0 : type === 'needle' || type === 'shard' ? 1 : r * (type === 'big' ? .44 : .5) + pulse * .5;
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
        const X = x + .5 - s / 2, Y = y + .5 - s / 2, len = Math.hypot(X, Y), d = sdPoly(poly, X, Y); let c = null;
        if (d > 1.5) continue;
        if (d > 0) c = dark;
        else {
          let k = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; if (a[0] * Y - a[1] * X >= 0 && b[0] * Y - b[1] * X < 0) { k = i; break; } }
          c = tone[k];
          if (type === 'needle') { if (Math.abs(X) < 1.2 && Y > -8 && Y < 6) c = white; }
          else if (type === 'shard') { if (Math.abs(X) / 2.6 + Math.abs(Y + .5) / 5.5 < 1) c = white; }
          else if (type === 'ring') { const inner = len - (r - 2.6); if (inner < 0) c = len < 1.8 ? white : inner > -1.6 ? dark : null; else if (d > -1.2) c = mixRgb(c, white, .2 + pulse * .2); }
          else if (Math.abs(X) * .87 + Math.abs(Y) * .5 < core * .9 && Math.abs(Y) < core * .82) c = white;
        }
        if (!c) continue;
        const j = (y * s + x) * 4; for (let q = 0; q < 3; q++) T.col[j + q] = q15(c[q] + 3); T.col[j + 3] = 255;
      }
      return toCanvas(T);
    });
    return { frames, fps: type === 'star' ? 16 : 11, px: 1, smooth: false, w: s, h: s, ox: s / 2, oy: s / 2 };
  });

  // ---------------------------------------------------------------- explosions: a tiny blurry fire billboard, few frames, and flying triangles
  const boom = size => memo('x' + size, () => {
    const d = [44, 90, 190][size], n = d, count = [6, 7, 9][size], r = rng(31 + size), c = n / 2, low = [20, 30, 48][size];
    const noise = noiseTile(7 + size), bill = mkCanvas(low, low), bg = bill.getContext('2d');
    const shards = Array.from({ length: [6, 10, 20][size] }, () => ({ a: r() * TAU, v: .6 + r() * .4, s: (.07 + r() * .09) * (size === 2 ? .65 : 1), sp: (r() - .5) * 14, c: [[255, 240, 170], [255, 160, 40], [240, 90, 30], [176, 180, 210]][r() * 4 | 0] }));
    const frames = Array.from({ length: count }, (_, f) => {
      const k = f / (count - 1) * .92 + .04, img = bg.createImageData(low, low), grow = .42 + .56 * (1 - Math.pow(1 - k, 2.4));
      for (let y = 0; y < low; y++) for (let x = 0; x < low; x++) {
        const X = (x + .5) / low * 2 - 1, Y = (y + .5) / low * 2 - 1, q = Math.hypot(X, Y) / grow;
        const lumps = (noise(x / low * 5 + size, y / low * 5 + f * .35, 64) - .5) * 1.5, v = (1 - q) * 1.5 + lumps, hole = k > .4 ? (1 - Math.hypot(X, Y + .1) / grow) * (k - .4) * 2.6 : 0;
        const e = clamp((v - Math.max(0, hole)) * 1.5) * clamp((1 - Math.hypot(X, Y)) * 6); if (e <= .02) continue;
        const heat = clamp(e * (1.2 - k * 1.05) - (noise(x / low * 9, y / low * 9 - f * .5, 64) - .5) * .5), col = heat > .88 ? [255, 252, 224] : heat > .62 ? mixRgb([255, 190, 48], [255, 244, 150], (heat - .62) / .24) : heat > .3 ? mixRgb([232, 76, 16], [255, 190, 48], (heat - .3) / .32) : mixRgb([120, 30, 60], [232, 76, 16], heat / .3);
        const j = (y * low + x) * 4, m = BD[(y & 3) * 4 + (x & 3)]; img.data[j] = q15(col[0] + m); img.data[j + 1] = q15(col[1] + m); img.data[j + 2] = q15(col[2] + m); img.data[j + 3] = 240 * clamp(e * 1.7) * (1 - Math.max(0, k - .55) * 1.8);
      }
      bg.putImageData(img, 0, 0);
      const cv = mkCanvas(n, n), g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.drawImage(bill, 0, 0, n, n);
      if (f === 0) { g.fillStyle = '#ffffff'; path(g, Array.from({ length: 7 }, (_, i) => { const a = i / 7 * TAU; return [c + Math.cos(a) * c * .46, c + Math.sin(a) * c * .46]; }).flat()); g.fill(); }
      if (k < .9) for (const s of shards) {
        const q = s.v * c * .86 * (1 - Math.pow(1 - k, 2)), x = c + Math.cos(s.a) * q, y = c + Math.sin(s.a) * q, sz = Math.max(3, s.s * c * (1.15 - k)), a = s.sp * k;
        const P = [0, 2.3, 4.1].map((o, i) => [x + Math.cos(a + o) * sz * (i ? 1 : 1.6), y + Math.sin(a + o) * sz * (i ? 1 : 1.6)]).flat();
        g.globalAlpha = 1 - Math.max(0, k - .55) * 2; fill(g, P, rgba(hex(mixRgb(s.c, [255, 255, 255], Math.max(0, Math.cos(a)) * .4)), 1)); g.globalAlpha = 1;
      }
      return cv;
    });
    return { frames, fps: [17, 14, 10][size], px: PX, smooth: false, w: d, h: d, ox: d / 2, oy: d / 2 };
  });
  const hex = c => '#' + c.map(v => (v & 255).toString(16).padStart(2, '0')).join('');

  // ---------------------------------------------------------------- live effects
  const snap = v => Math.round(v / PX) * PX;
  const path = (g, p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.closePath(); };
  const fill = (g, p, c) => { path(g, p); g.fillStyle = c; g.fill(); };
  const lightness = memo('lt', () => new Map());
  const tone = (c, t) => { if (c.length === 4) c = hex6(c); const k = c + t; let v = lightness.get(k); if (!v) lightness.set(k, v = mixHex(c, t > 0 ? '#ffffff' : '#140828', Math.abs(t))); return v; };
  function spark(g, x, y, s, col, life, a = 0) {
    const q = s * (.5 + .7 * life), c = Math.cos(a) * q, n = Math.sin(a) * q;
    g.globalAlpha = Math.min(1, life * 1.6);
    g.fillStyle = col; g.beginPath(); g.moveTo(snap(x + c), snap(y + n)); g.lineTo(snap(x - c * .6 - n * .7), snap(y - n * .6 + c * .7)); g.lineTo(snap(x - c * .6 + n * .7), snap(y - n * .6 - c * .7)); g.fill();
    if (life > .45) { g.fillStyle = '#fff6d8'; g.fillRect(snap(x) - PX / 2, snap(y) - PX / 2, PX, PX); }
    g.globalAlpha = 1;
  }
  const line = (g, x1, y1, x2, y2, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  function beam(g, x1, y1, x2, y2, w, col, t = 0) {
    const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, f = 1 + .08 * Math.sin(t * 40);
    g.save(); g.translate(x1, y1); g.rotate(Math.atan2(dy, dx));
    const h = w / 2 * f;
    for (const [k, c, al] of [[1.45, col, .28], [1.12, '#180a28', .85], [.92, col, 1], [.58, tone(col, .55), 1], [.3, '#ffffff', 1]]) { g.globalAlpha = al; g.fillStyle = c; g.fillRect(0, -h * k, l, h * 2 * k); }
    g.globalAlpha = 1;
    // energy segments: little facets racing down the beam
    for (let d = (t * 420) % 22; d < l - 8; d += 22) { fill(g, [d, -h * .9, d + 9, -h * .35, d, -h * .35], tone(col, .65)); fill(g, [d + 11, h * .9, d + 20, h * .35, d + 11, h * .35], tone(col, -.35)); }
    for (const x of [0, l]) { fill(g, [x - h * 1.3, 0, x, -h * 1.3, x + h * 1.3, 0, x, h * 1.3], col); fill(g, [x - h * .7, 0, x, -h * .7, x + h * .7, 0, x, h * .7], '#fff'); }
    g.restore();
  }
  function bolt(g, p, col, t = 0) {
    g.lineJoin = 'miter'; g.lineCap = 'butt';
    const q = [p[0], p[1]];
    for (let i = 2; i < p.length; i += 2) { const j = (hash(i, t * 30 | 0) - .5) * 14; q.push(snap((p[i - 2] + p[i]) / 2 + j), snap((p[i - 1] + p[i + 1]) / 2), p[i], p[i + 1]); }
    for (const [w, c] of [[8, '#180a28'], [5.5, col], [2, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i < q.length; i += 2) g[i ? 'lineTo' : 'moveTo'](q[i], q[i + 1]); g.stroke(); }
    for (let i = 0; i < p.length; i += 2) fill(g, [p[i] - 5, p[i + 1], p[i], p[i + 1] - 5, p[i] + 5, p[i + 1], p[i], p[i + 1] + 5], '#eaf6ff');
  }
  function telegraph(g, x1, y1, x2, y2, w, k) {
    const l = Math.hypot(x2 - x1, y2 - y1) || 1, h = w / 2;
    g.save(); g.translate(x1, y1); g.rotate(Math.atan2(y2 - y1, x2 - x1));
    g.fillStyle = '#ff2040'; g.globalAlpha = .2 + .1 * k; g.fillRect(0, -h, l, w); g.globalAlpha = .16 + .16 * k; g.fillRect(0, -h * k, l, w * k); // the whole width at once, then a second layer closing in
    g.globalAlpha = .7 + .3 * k; for (const [q, c] of [[3, '#1c0818'], [1.5, k > .75 ? '#ffe36a' : '#ff3552']]) { g.fillStyle = c; g.fillRect(0, -h - q * PX / 2, l, q * PX); g.fillRect(0, h - q * PX / 2, l, q * PX); }
    for (let d = (k * 90) % 26; d < l - 8; d += 26) { fill(g, [d, -5, d + 7, 0, d, 5, d + 3, 0], '#ff3552'); fill(g, [d + 1, -2, d + 4, 0, d + 1, 2], '#ffd0d0'); }
    g.restore();
  }
  function ring(g, x, y, r, col, k) {
    const n = 16, w = 2 + 9 * k, P = i => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r], Q = i => [x + Math.cos(i / n * TAU) * Math.max(0, r - w), y + Math.sin(i / n * TAU) * Math.max(0, r - w)];
    g.globalAlpha = Math.min(1, k * 1.3);
    for (let i = 0; i < n; i++) fill(g, [...P(i), ...P(i + 1), ...Q(i + 1), ...Q(i)], tone(col, [.6, .35, .1, -.15, -.3, -.15, .1, .35][(i + 14) % 16 >> 1]));
    g.strokeStyle = '#ffffff'; g.lineWidth = PX; path(g, Array.from({ length: n }, (_, i) => P(i)).flat()); g.stroke(); g.globalAlpha = 1;
  }
  function flame(g, x, y, s, t) {
    const l = s * (1 + .22 * Math.sin(t * 47) + .12 * Math.sin(t * 83 + x));
    g.globalAlpha = .9;
    fill(g, [x - 4.5, y, x + 4.5, y, x + 3, y + l * .55, x, y + l * 1.25, x - 3, y + l * .55], '#d8401c'); g.globalAlpha = 1;
    fill(g, [x - 3, y, x + 3, y, x + 1.5, y + l * .55, x, y + l * .85, x - 1.5, y + l * .55], '#ffa628');
    fill(g, [x - 3, y, x, y, x, y + l * .6], '#ffd860');
    fill(g, [x - 1.5, y, x + 1.5, y, x, y + l * .42], '#eafcff');
    for (let i = 0; i < 2; i++) { const u = (t * 3.4 + i * .5) % 1, q = y + l * (.3 + u), r = 2.6 * (1 - u); g.globalAlpha = 1 - u; fill(g, [x - r, q, x, q - r * 1.3, x + r, q, x, q + r * 1.3], u < .4 ? '#fff6c0' : '#ff8a2a'); g.globalAlpha = 1; }
  }
  const ICO = memo('ico', () => {
    const p = (1 + Math.sqrt(5)) / 2, V = [[-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0], [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p], [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1]].map(norm);
    const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    return { V, F };
  });
  function shield(g, x, y, r, k, t) {
    const R = rot(t * .9, .5 + Math.sin(t) * .2, t * .4), V = ICO.V.map(v => ap(R, v[0], v[1], v[2]));
    g.lineWidth = PX; g.lineJoin = 'round';
    for (const [a, b, c] of ICO.F) {
      const A = V[a], B = V[b], C = V[c], mz = (A[2] + B[2] + C[2]) / 3; if (mz < -.05) continue;
      path(g, [x + A[0] * r, y + A[1] * r, x + B[0] * r, y + B[1] * r, x + C[0] * r, y + C[1] * r]);
      const edge = (1 - clamp(mz)) * (1 - clamp(mz));
      g.fillStyle = '#48c8ff'; g.globalAlpha = .01 + .065 * edge * clamp(k); g.fill();
      g.strokeStyle = '#a8ecff'; g.globalAlpha = .03 + .2 * edge * (.5 + .5 * k); g.stroke();
    }
    g.globalAlpha = .55 + .45 * k; g.strokeStyle = '#38b4ff'; g.lineWidth = 1.5 + 1.5 * k; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = PX; g.beginPath(); g.arc(x, y, r - 2, 3.4, 4.7); g.stroke(); g.beginPath(); g.arc(x, y, r - 2, .4, 1.1); g.stroke(); g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- worlds
  const WS = 1 / PX, WW = Math.ceil(512 * WS), WH = Math.ceil(960 * WS), WK = .5;
  const GTEX = seed => memo('gt' + seed, () => ground_(seed, .84, 1.14));
  const flatTri = (T, A, B, C, col, seed, kind = 2, ao = 1, fog, fogK, vc, tex) => {
    let n = norm(cross(A, B, C)); if (n[2] < 0) n = [-n[0], -n[1], -n[2]];
    const d = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
    const V = [A, B, C].map((p, i) => { const v = [p[0] * WS, (p[1] - p[2] * WK) * WS, p[2] + p[1] * WK, d, 0, 0, ao, p[0], p[1] + 9600]; return vc ? v.concat(vc[i]) : v; });
    raster(T, V[0], V[1], V[2], col, kind, seed, fog, fogK, tex && { tex });
  };
  // jittered triangle grid, periodic in y: big facets, a low-res tiled texture, and graded vertex colour where the ground is soft
  function terrain(T, o) {
    const nx = o.nx || 10, ny = o.ny || 18, cw = 512 / nx, ch = 960 / ny, J = o.jit === undefined ? .62 : o.jit, noise = noiseTile(o.seed), tex = o.tex === null ? null : GTEX(o.seed % 5);
    const vert = (i, j) => {
      const jm = ((j % ny) + ny) % ny, x = i * cw + (hash(i + o.seed * 71, jm) - .5) * cw * J, y = j * ch + (hash(i, jm + o.seed * 53 + 500) - .5) * ch * J;
      const wy = ((y % 960) + 960) % 960, v = [x, y, o.h(x, wy, noise)];
      if (o.soft) v.c = o.col(v[2], x, wy, hash(i + 7, jm + o.seed), noise);
      return v;
    };
    for (let j = -3; j < ny + 4; j++) for (let i = -2; i < nx + 3; i++) {
      const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1), jm = ((j % ny) + ny) % ny;
      for (const [s, A, B, C] of (hash(i, jm + 99) < .5 ? [[0, a, b, c], [1, a, c, d]] : [[0, a, b, d], [1, b, c, d]])) {
        const mx = (A[0] + B[0] + C[0]) / 3, my = ((A[1] + B[1] + C[1]) / 3 + 960) % 960, mz = (A[2] + B[2] + C[2]) / 3, kind = o.kind ? o.kind(mz) : 2;
        flatTri(T, A, B, C, o.col(mz, mx, my, hash(i * 2 + s, jm + o.seed), noise), (o.seed + i + jm * 3 + s) % 29, kind, 1, null, 0, o.soft ? [A.c, B.c, C.c] : null, kind ? tex : null);
      }
    }
  }
  const rampAt = (ramp, v) => { v = clamp(v) * (ramp.length - 1); const i = Math.min(ramp.length - 2, v | 0); return mixRgb(ramp[i], ramp[i + 1], v - i); };
  const fbm = (n, x, y) => n(x / 96, y / 96, 10) * .65 + n(x / 40 + 31, y / 40, 24) * .35;
  // world objects
  function cone(M, cx, cy, z0, r, h, n, col, a0 = 0) { const top = [cx, cy, z0 + h]; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, b = a0 + (i + 1) / n * TAU, A = [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z0], B = [cx + Math.cos(b) * r, cy + Math.sin(b) * r, z0]; tri(M, A, B, top, col, { hint: [Math.cos((a + b) / 2), Math.sin((a + b) / 2), .6], kind: 2, ao: [.72, .72, 1.15], seed: i }); } }
  function ico(M, cx, cy, cz, r, col, seed, jit = 0, sq = 1, sub = 0, ao = null) {
    const rr = rng(seed), V = ICO.V.map(v => { const k = r * (1 + (rr() - .5) * jit); return [cx + v[0] * k, cy + v[1] * k, cz + v[2] * k * sq]; });
    let F = ICO.F.map(f => f.map(i => V[i]));
    for (let s = 0; s < sub; s++) { const out = []; for (const [a, b, c] of F) { const mid = (p, q) => { const d = norm([(p[0] + q[0]) / 2 - cx, (p[1] + q[1]) / 2 - cy, ((p[2] + q[2]) / 2 - cz) / sq]); return [cx + d[0] * r, cy + d[1] * r, cz + d[2] * r * sq]; }; const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); out.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]); } F = out; }
    for (const [a, b, c] of F) tri(M, a, b, c, col, { hint: [(a[0] + b[0] + c[0]) / 3 - cx, (a[1] + b[1] + c[1]) / 3 - cy, (a[2] + b[2] + c[2]) / 3 - cz], kind: 2, seed, ao: ao || [1, 1, 1] });
  }
  // place a mesh (z=0 ground) on the world, wrapping the seam, with a baked shadow
  function place(T, M, x, y, o = {}) {
    let r = 0; for (const t of M) for (const v of t.v) r = Math.max(r, Math.hypot(v[0], v[1]), Math.abs(v[2]));
    for (const dy of [-960, 0, 960]) {
      const Y = y + dy; if (Y + r * 1.8 < -20 || Y - r * 1.8 > 980) continue;
      if (o.shadow !== 0) {
        const m = new Uint8Array(T.w * T.h), S = { w: T.w, h: T.h, col: new Uint8ClampedArray(T.w * T.h * 4), z: new Float32Array(T.w * T.h).fill(-1e9) };
        let bx0 = T.w, by0 = T.h, bx1 = 0, by1 = 0;
        for (const t of M) {
          const V = t.v.map(v => { const h = Math.max(0, v[2]); const p = [(x + v[0] + h * .55) * WS, (Y + v[1] + h * .5) * WS, 1, 0, 0, 0, 1, 0, 0]; bx0 = Math.min(bx0, p[0]); bx1 = Math.max(bx1, p[0]); by0 = Math.min(by0, p[1]); by1 = Math.max(by1, p[1]); return p; });
          raster(S, V[0], V[1], V[2], [0, 0, 0], 0, 0);
        }
        for (let yy = Math.max(0, by0 | 0); yy <= Math.min(T.h - 1, by1 + 1 | 0); yy++) for (let xx = Math.max(0, bx0 | 0); xx <= Math.min(T.w - 1, bx1 + 1 | 0); xx++) { const i = yy * T.w + xx; if (S.col[i * 4 + 3] && !m[i]) { m[i] = 1; T.col[i * 4] *= .52; T.col[i * 4 + 1] *= .52; T.col[i * 4 + 2] *= .66; } }
      }
      T.z.fill(-1e9);
      draw(T, M, { k: WK, px: PX, tx: x * WS, ty: Y * WS, zm: 0, fog: o.fog, fogK: o.fogK });
    }
  }
  const propMesh = (name, yaw, s) => {
    const R = rot(0, 0, yaw), low = MODELS[name].parts.reduce((a, q) => Math.min(a, (q.z - q.t) * ZK), 0);
    return modelMesh(name).map(t => ({ ...t, v: t.v.map(v => { const p = ap(R, v[0] * s, v[1] * s, (v[2] - low) * s); return p; }), n: t.n.map(n => ap(R, n[0], n[1], n[2])) }));
  };
  const spots = (r, n, minD, ok) => { const out = []; for (let t = 0; t < n * 30 && out.length < n; t++) { const x = 20 + r() * 472, y = r() * 960; if ((!ok || ok(x, y)) && out.every(p => Math.hypot(p[0] - x, Math.min(Math.abs(p[1] - y), 960 - Math.abs(p[1] - y))) > minD)) out.push([x, y]); } return out.sort((a, b) => a[1] - b[1]); };
  function finish(T, fog, k, sat = .88) {
    const D = T.col;
    for (let y = 0, i = 0; y < T.h; y++) for (let x = 0; x < T.w; x++, i += 4) {
      // two bands of distance fog, soft and periodic so the map still loops
      const band = k + Math.pow(Math.max(0, Math.sin(y / T.h * TAU * 2 + x / T.w * 1.4)), 3) * .22;
      const l = D[i] * .3 + D[i + 1] * .55 + D[i + 2] * .15, n = BD[(y & 3) * 4 + (x & 3)];
      let v = [0, 1, 2].map(c => { const q = l + (D[i + c] - l) * sat; return q + (fog[c] - q) * band; });
      const hi = v[0] * .3 + v[1] * .55 + v[2] * .15; if (hi > 130) { const s = (130 + (hi - 130) * .34) / hi; v = v.map(q => q * s); }
      for (let c = 0; c < 3; c++) D[i + c] = q15(v[c] + n);
      D[i + 3] = 255;
    }
    return toCanvas(T);
  }
  const world = i => memo('w' + i, () => {
    const TH = THEMES[i], R = TH.ramp.map(hexRgb), r = rng(100 + i), T = target(WW, WH, false), O = target(WW, WH, false), acc = hexRgb(TH.accent);
    T.scene = O.scene = true;
    let over = false, light = false, fogC = R[1], fogK = .14, cards = null;
    const props = (n, ok, s0 = .75, s1 = .5, minD = 120) => {
      const P = spots(r, n, minD, ok);
      for (const [x, y] of P) { const M = propMesh(TH.props[r() * 3 | 0], (r() - .5) * (r() < .5 ? 1 : 5), s0 + r() * s1); place(T, M, x, y, { fog: R[1], fogK: .16 }); }
    };
    const ground = o => terrain(T, { seed: i + 3, ...o });
    // a band of flat facets that follows a line down the whole map: a stream or a road, something to steer by
    const strip = (mid, w, cols, step = 24) => { for (let y = 0; y < 960; y += step) { const e = (v, q) => { const wy = (v + 960) % 960; return mid(wy) + q * (w + (hash(wy / step | 0, q > 0 ? 7 : 3) - .5) * w * .3); }, a = e(y, -1), b = e(y, 1), c = e(y + step, 1), d = e(y + step, -1), k = y / step | 0; for (const dy of [-960, 0, 960]) { T.z.fill(-1e9); flatTri(T, [a, y + dy, 0], [b, y + dy, 0], [c, y + step + dy, 0], cols[k * 7 % cols.length], k, 2); flatTri(T, [a, y + dy, 0], [c, y + step + dy, 0], [d, y + step + dy, 0], cols[(k * 5 + 1) % cols.length], k + 3, 2); } } };
    const id = TH.id;
    if (id === 'scrapyard') {
      ground({ soft: 1, h: (x, y, n) => fbm(n, x, y) * 70, col: (z, x, y, h) => rampAt(R, fbm(noiseTile(9), x, y) * 1.1 - .2 + h * .25) });
      const junk = [[128, 80, 66], [100, 102, 114], [142, 114, 74], [88, 76, 90], [84, 104, 98]];
      const road = y => 330 + Math.sin(y / 960 * TAU) * 70 + Math.sin(y / 960 * TAU * 2) * 20, rut = mixRgb(R[0], [20, 14, 24], .35); strip(road, 44, [mixRgb(R[2], R[3], .25), mixRgb(R[2], R[3], .4), R[2]]); for (const o of [-20, 20]) strip(y => road(y) + o, 5, [rut, mixRgb(rut, R[1], .4)], 12);
      for (const [x, y] of spots(r, 120, 40, (x, y) => Math.abs(x - road(y)) > 58)) { const M = [], w = 12 + r() * 30, h = 7 + r() * 18, a = r() * TAU, c = Math.cos(a), s = Math.sin(a); solid(M, box(0, 0, w, h).map(([u, v]) => [u * c - v * s, u * s + v * c]), 0, 2 + r() * 6, junk[r() * 5 | 0], { seed: r() * 30 | 0 }); if (r() < .3) solid(M, circle(0, 0, 4 + r() * 6, 8), 0, 9, junk[1], { disc: true }); place(T, M, x, y, { fog: R[1], fogK: .12 }); }
      props(9);
      for (const [x, y] of spots(r, 5, 190)) { const M = []; solid(M, circle(0, 0, 26, 12), 0, 7, [52, 44, 58], { bevel: 7 }); solid(M, circle(0, 0, 11, 8), 0, 8, [22, 16, 28], { bevel: 2 }); place(T, M, x, y); }
    } else if (id === 'harbour') {
      const wave = (x, y) => Math.sin(y / 960 * TAU * 7 + x * .031) * 5 + Math.sin(y / 960 * TAU * 13 - x * .057) * 3.5 + Math.sin(y / 960 * TAU * 3 + x * .013) * 4;
      terrain(T, { seed: 5, nx: 11, ny: 23, h: (x, y) => wave(x, y) + hash(x * 7 | 0, y * 7 | 0) * 4, col: (z, x, y, h) => h > .985 ? [110, 180, 196] : rampAt(R, .2 + z / 40 + fbm(noiseTile(4), x, y) * .35) });
      for (let k = 0; k < 4; k++) { const M = [], y = 80 + k * 240 + r() * 60, left = k % 2 === 0, w = 90 + r() * 60; solid(M, box(left ? w / 2 - 16 : -w / 2 + 16, 0, w, 34), 0, 10, [128, 118, 108], { seed: k }); for (let j = 0; j < 3; j++) solid(M, circle((left ? 1 : -1) * (j * (w - 30) / 2), 21, 5, 8), 0, 13, [80, 62, 58], { disc: true }); solid(M, box(left ? w - 40 : -w + 40, -1, 22, 24), 0, 24, [[170, 80, 66], [72, 130, 120], [190, 150, 66], [90, 100, 150]][k]); place(T, M, left ? 0 : 512, y, { fog: R[1], fogK: .1 }); }
      props(8, x => x > 130 && x < 390, .7, .45, 140); fogK = .08;
    } else if (id === 'canyon') {
      const lvl = (x, y, n) => { const v = fbm(n, x, y) + (Math.abs(x - 256 - Math.sin(y / 960 * TAU * 2) * 110) / 256 - .5) * .55; return v < .42 ? 0 : v < .56 ? 13 : v < .7 ? 25 : 34; };
      ground({ nx: 12, ny: 22, jit: .6, h: (x, y, n) => lvl(x, y, n) + hash(x | 0, y | 0) * 2, col: (z, x, y, h) => { const flat = z < 3 || (z > 12 && z < 16) || (z > 24 && z < 28) || z > 33; return mixRgb(flat ? R[z < 3 ? 1 : z < 17 ? 2 : z < 29 ? 3 : 4] : mixRgb(R[1], R[2], .6), [255, 220, 170], h * .06); } });
      props(13, null, .6, .55, 95); fogK = .15;
    } else if (id === 'forest') {
      ground({ soft: 1, h: (x, y, n) => fbm(n, x, y) * 60, col: (z, x, y, h) => rampAt(R, fbm(noiseTile(11), x, y) * .9 - .15 + h * .12) });
      const greens = [[52, 136, 102], [70, 160, 96], [44, 114, 108], [102, 176, 92]];
      const path_ = y => 256 + Math.sin(y / 960 * TAU) * 130 + Math.sin(y / 960 * TAU * 3) * 30;
      strip(path_, 38, [mixRgb(R[1], [96, 110, 84], .5), mixRgb(R[1], [84, 98, 80], .4)]); strip(path_, 27, [[36, 106, 134], [40, 112, 140], [34, 101, 130], [45, 118, 144]]);
      for (const [x, y] of spots(r, 190, 30, (x, y) => Math.abs(x - path_(y)) > 46)) { const M = [], s = .7 + r() * .65, c = greens[r() * 4 | 0], a = r(); cone(M, 0, 0, 4, 19 * s, 24 * s, 7, c, a); cone(M, 0, 0, 16 * s, 13.5 * s, 22 * s, 7, mixRgb(c, [170, 230, 150], .16), a + .4); cone(M, 0, 0, 28 * s, 8 * s, 18 * s, 6, mixRgb(c, [190, 240, 170], .28), a); place(T, M, x, y, { fog: R[1], fogK: .12 }); }
      for (const [x, y] of spots(r, 16, 90, (x, y) => Math.abs(Math.abs(x - path_(y)) - 36) < 7)) { const M = []; cone(M, 0, 0, 0, 5, 16 + r() * 8, 5, [104, 128, 112], r()); cone(M, 7, 3, 0, 3, 10, 5, [120, 142, 124]); place(T, M, x, y, { fog: R[1], fogK: .25 }); }
    } else if (id === 'ice') {
      ground({ soft: 1, h: (x, y, n) => fbm(n, x, y) * 80, col: (z, x, y, h) => rampAt(R, .24 + z / 170 + h * .1) }); light = true; fogC = R[2]; fogK = .1;
      for (let k = 0; k < 7; k++) { let x = r() * 512, y = k * 137 + r() * 60, a = r() * 6; for (let s = 0; s < 9; s++) { const nx = x + Math.cos(a) * 18, ny = y + Math.sin(a) * 18, w = 3.4 - s * .3; for (const dy of [-960, 0, 960]) { T.z.fill(-1e9); flatTri(T, [x - w, y + dy, 0], [x + w, y + dy, 0], [nx, ny + dy, 0], [52, 90, 140], 1, 2, .9); flatTri(T, [x, y - w + dy, 0], [x, y + w + dy, 0], [nx, ny + dy, 0], [52, 90, 140], 1, 2, .9); } x = nx; y = ny; a += (r() - .5) * 1.5; } }
      for (const [x, y] of spots(r, 24, 90)) { const M = []; for (let j = 0, n = 2 + r() * 4 | 0; j < n; j++) cone(M, (r() - .5) * 26, (r() - .5) * 18, -2, 5 + r() * 8, 16 + r() * 34, 4, mixRgb([168, 214, 240], [104, 156, 214], r()), r() * 6); place(T, M, x, y); }
      props(7, null, .7, .4, 150);
    } else if (id === 'foundry') {
      const flow = (x, y, n) => Math.abs(fbm(n, x + Math.sin(y / 960 * TAU * 2) * 40, y) - .5);
      ground({ nx: 14, ny: 27, h: (x, y, n) => { const f = flow(x, y, n); return f < .07 ? 0 : 14 + hash(x | 0, y | 0) * 12; }, col: (z, x, y, h) => z < 3 ? (h < .3 ? [232, 150, 40] : h < .8 ? [200, 84, 24] : [160, 46, 24]) : z < 14 ? mixRgb(R[3], R[2], h) : mixRgb(R[0], R[2], h * .8), kind: z => z < 3 ? 0 : 2 });
      const n3 = noiseTile(i + 3);
      for (const [x, y] of spots(r, 34, 64, (x, y) => flow(x, y, n3) > .1)) { const M = []; for (let j = 0, n = 2 + r() * 5 | 0; j < n; j++) solid(M, circle((j % 3) * 15 - 15 + (j / 3 | 0) * 7, (j / 3 | 0) * 13 - 8, 8.5, 6), 0, 12 + r() * 30, [86, 66, 78], { seed: j, bevel: 1.5 }); place(T, M, x, y, { fog: R[1], fogK: .1 }); }
      props(8, (x, y) => flow(x, y, n3) > .13, .7, .4, 140); fogK = .1;
    } else if (id === 'clouds') {
      // tiny land very far below, under a haze
      terrain(T, { seed: 8, nx: 14, ny: 26, h: (x, y, n) => fbm(n, x, y) * 12, col: (z, x, y, h) => { const v = fbm(noiseTile(8), x, y); return v < .5 ? mixRgb(R[1], R[2], h * .4) : mixRgb([108, 150, 140], [150, 176, 130], h); } });
      for (let p = 0; p < T.col.length; p += 4) { T.col[p] += (R[2][0] - T.col[p]) * .55; T.col[p + 1] += (R[2][1] - T.col[p + 1]) * .55; T.col[p + 2] += (R[2][2] - T.col[p + 2]) * .55; }
      for (const [x, y] of spots(r, 4, 200, x => x < 130 || x > 380)) { const M = []; solid(M, circle(0, 0, 30, 8), 0, 12, [200, 186, 160]); solid(M, circle(0, 0, 18, 8), 0, 30, [228, 218, 190]); cone(M, 0, 0, 30, 15, 46, 8, [90, 140, 200]); cone(M, 0, 0, 70, 3, 16, 5, [255, 214, 120]); place(T, M, x, y, { fog: R[3], fogK: .2, shadow: 0 }); }
      cards = spots(r, 16, 110).map(([x, y]) => [x, y, 110 + r() * 110, .45 + r() * .4]); light = true; fogC = R[2]; fogK = .06;
    } else if (id === 'orbit') {
      const n = noiseTile(77), n2 = noiseTile(78);
      for (let y = 0, p = 0; y < WH; y++) for (let x = 0; x < WW; x++, p += 4) {
        const X = x * PX, Y = y * PX, wx = X + n(X / 80, Y / 80, 12) * 90, v = n(wx / 160, Y / 160, 6) * .55 + n2(wx / 48, Y / 48, 20) * .3 + n2(X / 16, Y / 16, 60) * .15;
        let c = rampAt(R, clamp((v - .36) * 2.1)); const t = n2(X / 120 + 9, Y / 120, 8); if (t > .55) c = mixRgb(c, [40, 100, 130], (t - .55) * 1.3 * clamp((v - .35) * 3));
        const s = hash(x, y); if (s > .9975) c = s > .9994 ? [255, 250, 230] : [130, 140, 190];
        T.col[p] = c[0]; T.col[p + 1] = c[1]; T.col[p + 2] = c[2];
      }
      const rock = (s, seed) => { const M = []; ico(M, 0, 0, 0, s, [126, 112, 132], seed, .65, .75, 0); ico(M, s * .5, s * .35, s * .2, s * .55, [108, 96, 118], seed + 3, .7, .8, 0); return M; };
      for (const [x, y] of spots(r, 26, 80)) place(T, rock(6 + r() * r() * 26, r() * 1000 | 0), x, y, { fog: R[2], fogK: .35, shadow: 0 });
      for (const [x, y] of spots(r, 5, 200)) place(T, propMesh(TH.props[r() * 3 | 0], r() * 6, .9 + r() * .4), x, y, { fog: R[2], fogK: .25, shadow: 0 });
      for (const [x, y] of spots(r, 7, 140)) place(O, rock(3 + r() * 7, r() * 1000 | 0), x, y, { shadow: 0 });
      over = .7; fogK = .04;
    } else if (id === 'hive') {
      ground({ h: () => 0, col: () => R[0] });
      const hr = 26, hw = hr * 1.732, cols = Math.ceil(512 / hw), rows = 24, hh = 960 / rows, n = noiseTile(21);
      for (let j = -2; j < rows + 3; j++) for (let k = 0; k <= cols; k++) {
        const jm = (j + rows) % rows, x = k * hw + (jm & 1) * hw / 2, y = j * hh, v = fbm(n, x, jm * hh), z = 4 + Math.max(0, v - .25) * 46, h = hash(k, jm + 7);
        const M = [], col = rampAt(R, clamp(v * 1.3 - .25) * .75 + .05), hex_ = s => Array.from({ length: 6 }, (_, a) => [x + Math.sin(a / 6 * TAU) * hr * s, y + Math.cos(a / 6 * TAU) * hr * s * (hh / (hr * 1.5))]);
        solid(M, hex_(.96), 0, z, col, { seed: k + jm, apex: .25 });
        if (h < .16) solid(M, hex_(.55), 0, z + 2, [222, 150, 40], { disc: true }); else if (h < .22) solid(M, hex_(.3), 0, z + 3, [150, 230, 90], { disc: true, emit: true }); else solid(M, hex_(.55), 0, z + .5, mixRgb(col, [20, 4, 20], .45), { bevel: 3 });
        T.z.fill(-1e9); draw(T, M, { k: WK, px: PX, zm: 0 });
      }
      props(10, null, .7, .45, 120); fogK = .16;
    } else {
      ground({ jit: 0, nx: 8, ny: 15, tex: null, h: () => 0, col: (z, x, y, h) => mixRgb(R[0], R[1], h) });
      const flat = (x, y, w, h, c, k = 0) => { for (const dy of [-960, 0, 960]) { T.z.fill(-1e9); flatTri(T, [x, y + dy, 0], [x + w, y + dy, 0], [x + w, y + h + dy, 0], c, 1, k); flatTri(T, [x, y + dy, 0], [x + w, y + h + dy, 0], [x, y + h + dy, 0], c, 1, k); } };
      for (let k = 0; k < 70; k++) { const x = (r() * 32 | 0) * 16, y = (r() * 60 | 0) * 16, c = r() < .12 ? acc : r() < .5 ? [70, 200, 230] : [74, 104, 200], len = 40 + r() * 160; flat(x, y, 3, len, c); flat(x, y + len, (r() - .5) * 120 | 0 || 30, 3, c); flat(x - 3, y - 3, 9, 9, c); }
      for (const [x, y] of spots(r, 40, 62)) { const M = [], w = 24 + r() * 40, h = 24 + r() * 40, z = 8 + r() * r() * 46; solid(M, box(0, 0, w, h), 0, z, R[r() < .5 ? 2 : 3], { seed: r() * 30 | 0, apex: .15 }); if (r() < .6) solid(M, box(0, 0, w * .55, h * .55), z - 2, z + 5, R[1], { seed: 3 }); if (r() < .4) solid(M, box(0, h * .42, w * .7, 3), z - 2, z + 2, r() < .3 ? acc : [86, 226, 255], { emit: true }); place(T, M, x, y, { fog: R[1], fogK: .1 }); }
      props(6, null, .7, .4, 160); fogK = .12;
    }
    const base = finish(T, fogC, fogK + .08, .82);
    if (cards) { const g = base.getContext('2d'); g.imageSmoothingEnabled = true; for (const [x, y, w, a] of cards) for (const dy of [-960, 0, 960]) { g.globalAlpha = a; g.drawImage(fogArt('#c4d0e8'), (x - w / 2) * WS, (y + dy - w * .28) * WS, w * WS, w * .56 * WS); } g.globalAlpha = 1; }
    let oc = null;
    if (over) { for (let p = 3; p < O.col.length; p += 4) if (O.col[p]) { const n = BD[(p >> 2) & 3]; O.col[p - 3] = q15(O.col[p - 3] + n); O.col[p - 2] = q15(O.col[p - 2] + n); O.col[p - 1] = q15(O.col[p - 1] + n); O.col[p] = 255 * over | 0; } oc = toCanvas(O); }
    else if (id !== 'grid') { // fog cards
      const F = target(WW, WH), n = noiseTile(200 + i), fc = mixRgb(R[3], [255, 255, 255], .2), cut = id === 'harbour' || id === 'ice' || id === 'scrapyard' ? .68 : .72;
      for (let y = 0, p = 0; y < WH; y++) for (let x = 0; x < WW; x++, p += 4) { const v = n(x / 60, y / 64, 10) * .7 + n(x / 20, y / 20, 32) * .3 - cut; if (v > 0 && v * 5 > BAYER4[(y & 3) * 4 + (x & 3)] + .5) { F.col[p] = q15(fc[0]); F.col[p + 1] = q15(fc[1]); F.col[p + 2] = q15(fc[2]); F.col[p + 3] = Math.min(36, v * 300); } }
      oc = toCanvas(F);
    }
    return { base, over: oc, light };
  });
  function weather(g, i, t) {
    life(g, i, t);
    const id = THEMES[i].id;
    const fall = (n, vx, vy, col, sz, al) => { g.fillStyle = col; g.globalAlpha = al; for (let k = 0; k < n; k++) { const s = .6 + hash(k, 2) * .8, x = ((hash(k, 0) * 480 + vx * t * s) % 480 + 480) % 480, y = ((hash(k, 1) * 720 + vy * t * s) % 720 + 720) % 720; g.fillRect(snap(x), snap(y), PX * (sz[0] || 1), PX * (sz[1] || 1) * (s > 1 ? 2 : 1)); } g.globalAlpha = 1; };
    if (id === 'scrapyard') fall(24, 14, 46, '#c8a888', [1, 1], .55);
    else if (id === 'harbour') fall(34, -40, 420, '#a8d8f0', [1, 5], .35);
    else if (id === 'canyon') fall(30, 90, 50, '#f0c080', [3, 1], .45);
    else if (id === 'forest') fall(20, 10, 30, '#b8f0c0', [1, 1], .6);
    else if (id === 'ice') fall(40, -26, 70, '#ffffff', [1, 1], .85);
    else if (id === 'foundry') fall(30, 12, -55, '#ffb040', [1, 1], .8);
    else if (id === 'clouds') fall(10, 0, 340, '#ffffff', [1, 8], .3);
    else if (id === 'orbit') fall(36, 0, 120, '#c8d8ff', [1, 1], .7);
    else if (id === 'hive') fall(22, 6, -22, '#c8ff80', [2, 2], .4);
    else fall(20, 0, 260, '#60e0ff', [1, 6], .45);
  }

  // ---------------------------------------------------------------- attacks
  // soft additive light, one small canvas per colour
  const glow = col => memo('glow' + col, () => { const c = mkCanvas(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(.35, rgba(col, .45)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c; });
  const light = (g, col, x, y, r, a) => { if (a <= 0) return; const op = g.globalCompositeOperation, al = g.globalAlpha; g.globalCompositeOperation = 'lighter'; g.globalAlpha = al * Math.min(1, a); g.drawImage(glow(col), x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = op; g.globalAlpha = al; };
  // a textured crystal splinter, pointing along +x
  const shardArt = col => memo('shard' + col, () => {
    const w = 22, h = 12, T = target(w, h), base = hexRgb(col), V = (x, y, d) => [x, y, 1, d, 0, 0, 1, x / 8, y / 8];
    const tip = V(21, 6, .9), top = V(8, 0, .9), tail = V(0, 6, .5), bot = V(8, 11, .3), mid = V(9, 6, 1);
    for (const [a, b, c, k] of [[tail, top, mid, .25], [top, tip, mid, .55], [tail, mid, bot, -.35], [mid, tip, bot, -.05]]) raster(T, a, b, c, mixRgb(base, k > 0 ? [255, 255, 255] : [20, 0, 60], Math.abs(k)), 0, 0);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const j = (y * w + x) * 4; if (!T.col[j + 3]) continue; const n = (hash(x >> 1, y >> 1) - .5) * 70; for (let c = 0; c < 3; c++) T.col[j + c] = q15(T.col[j + c] + n); }
    return toCanvas(contact(T));
  });
  function charge(g, x, y, r, col, k, t) {
    col = hex6(col); const R = r * 2.2 + 11, shard = shardArt(col), sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
    light(g, col, x, y, r * (1.2 + 2 * k), .35 + .6 * k);
    const n = 6 + Math.round(4 * k);
    for (let i = 0; i < n; i++) {
      const u = (t * (.9 + k * .7) + i / n) % 1, d = R * (1 - u * u) + 3, a = i * TAU / n + t * 2.4 + u * 2.6, s = (.4 + .45 * (1 - u)) * (.8 + .35 * k);
      g.save(); g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d); g.rotate(a + Math.PI - .5); g.globalAlpha = Math.min(1, u * 5); g.drawImage(shard, -16 * s, -9 * s, 33 * s, 18 * s); g.restore();
      line(g, x + Math.cos(a - .25) * (d + 9), y + Math.sin(a - .25) * (d + 9), x + Math.cos(a) * (d + 12 * s), y + Math.sin(a) * (d + 12 * s), 1.5, col);
    }
    // the core: a spinning octahedron with flat-shaded faces
    const q = r * (.3 + .75 * k) * (1 + .1 * Math.sin(t * 38)), M = rot(t * 1.7, t * 2.9, t * 4.3), V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1.25], [0, 0, -1.25]].map(v => ap(M, v[0] * q, v[1] * q, v[2] * q));
    const F = []; for (const a of [0, 1]) for (const b of [2, 3]) for (const c of [4, 5]) F.push([V[a], V[b], V[c]]);
    F.sort((A, B) => A[0][2] + A[1][2] + A[2][2] - B[0][2] - B[1][2] - B[2][2]);
    for (const [A, B, C] of F.slice(3)) { const nx = (A[0] + B[0] + C[0]) / 3 / q, ny = (A[1] + B[1] + C[1]) / 3 / q, lit = -(nx + ny); path(g, [x + A[0], y + A[1], x + B[0], y + B[1], x + C[0], y + C[1]]); g.fillStyle = tone(col, lit > .3 ? .75 : lit > -.1 ? .35 : lit > -.4 ? 0 : -.35); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = .7; g.stroke(); }
    light(g, '#ffffff', x, y, q * 1.2, .3 + .5 * k);
    if (k > .7) { g.strokeStyle = Math.floor(t * 18) & 1 ? '#ffffff' : col; g.lineWidth = PX; path(g, Array.from({ length: 8 }, (_, i) => [x + Math.cos(i / 8 * TAU - t * 3) * r * 1.5, y + Math.sin(i / 8 * TAU - t * 3) * r * 1.5]).flat()); g.stroke(); }
    g.imageSmoothingEnabled = sm;
  }
  // the warning decal: hazard ring, segment ring and teeth pointing in, drawn once and spun
  const decal = hot => memo('decal' + hot, () => {
    const S = 192, c = mkCanvas(S, S), g = c.getContext('2d'); g.translate(S / 2, S / 2); const R = S / 2 - 3, main = hot ? '#ffffff' : '#ff2a48', trim = hot ? '#ffe9a0' : '#ffd23f';
    const arc = (r, a, b, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, a, b); g.stroke(); };
    for (let i = 0; i < 24; i++) arc(R - 7, i / 24 * TAU, (i + .96) / 24 * TAU, 12, i & 1 ? '#1c0818' : trim);
    arc(R - 1, 0, TAU, 3, main); arc(R - 14, 0, TAU, 3, main);
    for (let i = 0; i < 4; i++) arc(R - 24, i * TAU / 4 + .18, i * TAU / 4 + 1.3, 7, main);
    for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * TAU / 4 + .78); for (const [w, col] of [[5, '#1c0818'], [0, main]]) { g.beginPath(); g.moveTo(R - 62, 0); g.lineTo(R - 36, -13); g.lineTo(R - 42, 0); g.lineTo(R - 36, 13); g.closePath(); if (w) { g.lineWidth = w; g.strokeStyle = col; g.stroke(); } else { g.fillStyle = col; g.fill(); } } g.restore(); }
    arc(26, 0, TAU, 2.5, main); for (let i = 0; i < 6; i++) arc(17, i * TAU / 6, i * TAU / 6 + .6, 4, trim);
    return c;
  });
  const spun = (g, x, y, r, a, hot) => { g.save(); g.translate(x, y); g.rotate(a); g.drawImage(decal(hot), -r, -r, r * 2, r * 2); g.restore(); };
  function markPath(g, m, q = 1) {
    g.beginPath();
    if (m.shape === 'circle') g.arc(m.x, m.y, Math.max(.1, m.r * q), 0, TAU);
    else if (m.shape === 'cone') { g.moveTo(m.x, m.y); g.arc(m.x, m.y, Math.max(.1, m.r * q), m.ang - m.spread / 2, m.ang + m.spread / 2); g.closePath(); }
    else { const l = Math.hypot(m.x2 - m.x1, m.y2 - m.y1) || 1, ex = m.x1 + (m.x2 - m.x1) * q, ey = m.y1 + (m.y2 - m.y1) * q, nx = -(m.y2 - m.y1) / l * m.w / 2, ny = (m.x2 - m.x1) / l * m.w / 2; g.moveTo(m.x1 + nx, m.y1 + ny); g.lineTo(ex + nx, ey + ny); g.lineTo(ex - nx, ey - ny); g.lineTo(m.x1 - nx, m.y1 - ny); g.closePath(); }
  }
  function danger(g, m, k, t, hit) {
    const hot = hit ? 1 : 0, pulse = .5 + .5 * Math.sin(t * (7 + 15 * k)), spin = t * (1.4 + 2.6 * k);
    g.save(); g.imageSmoothingEnabled = false; // nearest sampling: period-right and far cheaper for spun decals
    markPath(g, m); g.fillStyle = hit ? 'rgba(255,244,214,.7)' : `rgba(255,24,64,${.13 + .12 * k + .07 * pulse})`; g.fill();
    g.save();
    if (m.shape === 'lane') { // no clip here: everything is laid out inside the lane, which keeps long lanes cheap
      const l = Math.hypot(m.x2 - m.x1, m.y2 - m.y1) || 1, a = Math.atan2(m.y2 - m.y1, m.x2 - m.x1), r = m.w * .42, gap = Math.max(r * 2.3, l / Math.max(1, Math.floor(l / (r * 2.3)))), h = m.w / 2;
      g.translate(m.x1, m.y1); g.rotate(a);
      const off = (t * (60 + 140 * k)) % 28; // hazard dashes running down both edges
      for (const [col, o] of [[hot ? '#ffffff' : '#ffd23f', 0], [hot ? '#ffe9a0' : '#1c0818', 14]]) { g.fillStyle = col; g.beginPath(); for (let x = o + off - 28; x < l; x += 28) { const x0 = Math.max(0, x), x1 = Math.min(l, x + 14); if (x1 > x0) { g.rect(x0, -h + 4, x1 - x0, 6); g.rect(x0, h - 10, x1 - x0, 6); } } g.fill(); }
      g.globalAlpha = .6 + .35 * k; for (let d = gap / 2, i = 0; d < l; d += gap, i++) spun(g, d, 0, r, i & 1 ? -spin : spin, hot);
    } else if (m.shape === 'cone') {
      for (let i = 0; i < 3; i++) { const q = (t * (1 + k) + i / 3) % 1; g.strokeStyle = i & 1 ? '#ffd23f' : '#ff2a48'; g.lineWidth = 9 * q + 2; g.globalAlpha = .75 * (1 - q * .5); g.beginPath(); g.arc(m.x, m.y, m.r * q, m.ang - m.spread / 2, m.ang + m.spread / 2); g.stroke(); }
      g.globalAlpha = .65 + .3 * k; const d = m.r * .62; spun(g, m.x + Math.cos(m.ang) * d, m.y + Math.sin(m.ang) * d, Math.min(d * Math.sin(m.spread / 2), m.r - d) * 1.02, spin, hot);
    } else { g.globalAlpha = .7 + .3 * k; spun(g, m.x, m.y, m.r * .98, spin, hot); }
    g.restore();
    if (!hit) { markPath(g, m, k); g.fillStyle = `rgba(255,120,40,${.14 + .12 * pulse})`; g.fill(); g.strokeStyle = '#ffe36a'; g.lineWidth = PX * 1.5; g.stroke(); }
    // glowing rim: dark keyline, hot edge, white core
    markPath(g, m); g.lineJoin = 'round';
    for (const [w, c, a] of [[10, '#ff2a48', .22 + .2 * pulse], [6, '#1c0818', 1], [4, hit ? '#ffffff' : '#ff2a48', 1], [1.5, pulse > .5 || hit ? '#ffffff' : '#ff9aa8', 1]]) { g.lineWidth = w; g.strokeStyle = c; g.globalAlpha = a; g.stroke(); }
    g.globalAlpha = 1;
    const cx = clamp(m.shape === 'circle' ? m.x : m.shape === 'cone' ? m.x + Math.cos(m.ang) * m.r * .62 : (m.x1 + m.x2) / 2, 28, W - 28), cy = clamp(m.shape === 'circle' ? m.y : m.shape === 'cone' ? m.y + Math.sin(m.ang) * m.r * .62 : (m.y1 + m.y2) / 2, 34, H - 34), s = (hit ? 1.5 : .9 + .4 * k) * (1 + .14 * pulse);
    g.translate(cx, cy); g.scale(s, s);
    fill(g, [0, -18, 19, 14, -19, 14], '#1c0818'); fill(g, [0, -14, 15, 11.5, -15, 11.5], hit ? '#ffffff' : '#ffd23f'); fill(g, [0, -14, 0, 11.5, -15, 11.5], hit ? '#fff0c0' : '#ffe98a'); fill(g, [-2.5, -6, 2.5, -6, 1.2, 4, -1.2, 4], '#d0103a'); fill(g, [-2.2, 6, 2.2, 6, 2.2, 10, -2.2, 10], '#d0103a');
    g.restore();
    if (hit) { const r = Math.min(m.r || m.w || 60, 90); for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + .2, c = Math.cos(a), s2 = Math.sin(a), d = r * (.8 + (i & 1) * .2); fill(g, [cx + c * d - s2 * 5, cy + s2 * d + c * 5, cx + c * (d + 30), cy + s2 * (d + 30), cx + c * d + s2 * 5, cy + s2 * d - c * 5], i & 1 ? '#ffd23f' : '#ffffff'); } }
  }

  // ---------------------------------------------------------------- the world in motion
  // Render a little mesh turning through `n` steps of `span` radians, with the camera the ground was built with.
  const turn = (key, build, n, span = TAU, tumble = 0) => memo('turn' + key, () => {
    const M = []; build(M); M.zm = 0;
    const poses = Array.from({ length: n }, (_, i) => rot(tumble * Math.sin(i / n * TAU), tumble * Math.cos(i / n * TAU), i / n * span));
    let b = [1e9, 1e9, -1e9, -1e9]; for (const R of poses) { const q = bounds(M, { R, k: WK, px: PX }); b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; }
    const cx = Math.ceil(-b[0]) + 2, cy = Math.ceil(-b[1]) + 2, w = cx + Math.ceil(b[2]) + 2, h = cy + Math.ceil(b[3]) + 2;
    return poses.map(R => { const T = target(w, h); draw(T, M, { R, k: WK, px: PX, zm: 0, tx: cx, ty: cy }); return { c: toCanvas(contact(T)), ox: cx * PX, oy: cy * PX, w: w * PX, h: h * PX }; });
  });
  const bar = (M, x0, y0, x1, y1, w, zb, zt, col) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * w / 2, ny = (x1 - x0) / l * w / 2; solid(M, [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]], zb, zt, col, { bevel: 1 }); };
  const MODEL = {
    rotor: () => turn('rotor', M => { for (let i = 0; i < 4; i++) { const a = i * TAU / 4, c = Math.cos(a), s = Math.sin(a); solid(M, [[c * 5 - s * 2, s * 5 + c * 2], [c * 26 - s * 8, s * 26 + c * 8], [c * 28, s * 28]], 8, 11, [222, 214, 196], { bevel: 1 }); bar(M, c * 4, s * 4, c * 22, s * 22, 3, 6, 9, [190, 70, 60]); } solid(M, circle(0, 0, 6, 8), 0, 15, [96, 100, 128], { disc: true }); }, 8, TAU / 4),
    fan: () => turn('fan', M => { solid(M, box(0, 0, 40, 40), 0, 5, [92, 82, 104], { bevel: 4 }); solid(M, circle(0, 0, 16, 10), 4, 6, [34, 26, 46], { disc: true }); for (let i = 0; i < 3; i++) { const a = i * TAU / 3, c = Math.cos(a), s = Math.sin(a); solid(M, [[0, 0], [c * 15 - s * 6, s * 15 + c * 6], [c * 16 + s * 2, s * 16 - c * 2]], 7, 9, [176, 172, 190], { bevel: 1 }); } solid(M, circle(0, 0, 4, 6), 6, 12, [230, 180, 80], { disc: true }); }, 6, TAU / 3),
    radar: () => turn('radar', M => { solid(M, circle(0, 0, 11, 8), 0, 7, [120, 124, 152], { bevel: 3 }); bar(M, 0, 0, 0, 0.1, 6, 5, 20, [90, 96, 126]); solid(M, [[-19, -2], [-10, 4], [10, 4], [19, -2], [17, 2], [9, 9], [-9, 9], [-17, 2]], 14, 30, [214, 222, 242], { bevel: 2 }); bar(M, 0, 4, 0, -14, 2.4, 22, 24, [150, 156, 188]); solid(M, circle(0, -15, 3, 6), 20, 27, [255, 90, 80], { emit: true, disc: true }); }, 24),
    crystal: col => turn('crystal' + col, M => { const c = hexRgb(col), n = 4, z = 18; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, A = [Math.cos(a) * 10, Math.sin(a) * 10, z], B = [Math.cos(b) * 10, Math.sin(b) * 10, z]; tri(M, A, B, [0, 0, z + 22], c, { kind: 2 }); tri(M, B, A, [0, 0, z - 17], mixRgb(c, [20, 10, 60], .3), { kind: 2 }); } }, 8, TAU / 4),
    rock: (col, seed, s) => turn('rock' + col + seed, M => { ico(M, 0, 0, 0, s, hexRgb(col), seed, .6, .8, 0); ico(M, s * .55, s * .3, s * .25, s * .5, mixRgb(hexRgb(col), [30, 20, 50], .2), seed + 3, .7, .8, 0); }, 16, TAU, .9),
    cube: col => turn('cube' + col, M => { solid(M, box(0, 0, 17, 17), 8, 25, hexRgb(col), { bevel: 3 }); solid(M, box(0, 0, 7, 7), 24, 28, [200, 250, 255], { emit: true }); }, 8, TAU / 4),
    sat: () => turn('sat', M => { solid(M, box(0, 0, 14, 18), -5, 6, [176, 182, 208], { bevel: 3 }); for (const s of [-1, 1]) { bar(M, s * 6, 0, s * 12, 0, 3, -1, 1, [120, 124, 150]); solid(M, box(s * 24, 0, 24, 15), 0, 2, [62, 108, 210], { bevel: 1, seed: 2 }); bar(M, s * 24, -7, s * 24, 7, 1.5, 2, 3, [170, 200, 255]); } solid(M, circle(0, -11, 6, 8), 5, 8, [240, 240, 250], { disc: true }); solid(M, circle(0, -11, 2, 6), 8, 11, [255, 90, 90], { emit: true, disc: true }); }, 24, TAU, .25),
    boat: () => turn('boat', M => { solid(M, [[0, -28], [9, -14], [9, 20], [-9, 20], [-9, -14]], 0, 8, [178, 96, 76], { bevel: 3 }); solid(M, box(0, 6, 12, 14), 6, 16, [226, 230, 244], { bevel: 2 }); solid(M, circle(0, 8, 3, 6), 14, 24, [72, 74, 104], { disc: true }); }, 1),
    buoy: () => turn('buoy', M => { solid(M, circle(0, 0, 9, 8), 0, 6, [200, 70, 64], { disc: true, bevel: 3 }); solid(M, circle(0, 0, 3, 6), 5, 18, [230, 230, 240], {}); solid(M, circle(0, 0, 4, 6), 17, 23, [255, 220, 90], { emit: true, disc: true }); }, 1),
    balloon: col => turn('balloon' + col, M => { ico(M, 0, 0, 40, 21, hexRgb(col), 3, .06, 1.15, 0); solid(M, box(0, 0, 9, 9), 0, 8, [130, 90, 70], { bevel: 2 }); bar(M, -4, 0, -8, 0, 1.2, 8, 26, [80, 70, 90]); bar(M, 4, 0, 8, 0, 1.2, 8, 26, [80, 70, 90]); }, 12),
    puff: v => memo('puffc' + v, () => { const c = fogArt('#dfe8fa'), w = 100 + v * 24, h = w * .5; return [{ c, ox: w / 2, oy: h / 2, w, h, soft: 1 }]; }),
    spore: () => turn('spore', M => { ico(M, 0, 0, 10, 7, [176, 210, 90], 5, .3, 1, 0); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; bar(M, Math.cos(a) * 5, Math.sin(a) * 5, Math.cos(a) * 12, Math.sin(a) * 12, 2, 9, 11, [120, 80, 70]); } }, 8, TAU / 4)
  };
  // glints that live only on the water or lava of a finished map: six frames of a shifting, masked pattern
  const flow = (i, lava) => memo('flow' + i, () => {
    const b = world(i).base, w = b.width, h = b.height, d = b.getContext('2d').getImageData(0, 0, w, h).data, N = 6;
    const n1 = noiseTile(31), n2 = noiseTile(32), n3 = noiseTile(33), out = Array.from({ length: N }, () => new ImageData(w, h));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4, r = d[p], gr = d[p + 1], bl = d[p + 2];
      if (lava ? !(r > 120 && r > bl * 2 && gr > 30) : !(bl > r + 30 && gr > r + 10 && r < 120)) continue;
      const a = n1(x / 13, y / 7, Math.round(h / 7)), c = n2(x / 9, y / 6, Math.round(h / 6)) - .5, s = n3(x / 9, y / 6, Math.round(h / 6)) - .5;
      for (let f = 0; f < N; f++) {
        const v = a + (c * Math.cos(f / N * TAU) + s * Math.sin(f / N * TAU)) * .7, q = out[f].data;
        if (lava) { if (v > .66) q.set(v > .76 ? [255, 236, 150, 210] : [255, 170, 50, 150], p); else if (v < .3) q.set([80, 10, 20, 120], p); }
        else if (Math.abs(v - .5) < .024 && s > .09 && (x + y & 1 || v > .5)) q.set([140, 216, 246, 110], p); else if (v > .74) q.set([110, 196, 226, 50], p); else if (v < .27) q.set([8, 22, 66, 60], p); // short broken glints: closed outlines all over the sea drowned the bullets
      }
    }
    return out.map(im => { const c = mkCanvas(w, h); c.getContext('2d').putImageData(im, 0, 0); return c; });
  });
  const fogArt = col => memo('fog' + col, () => { const w = 150, h = 80, T = mkCanvas(w, h), g = T.getContext('2d'), img = g.createImageData(w, h), n = noiseTile(61), c = hexRgb(col); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const e = 1 - Math.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2)), v = e * 1.5 + (n(x / 22, y / 14, 64) - .5) * 1.1, p = (y * w + x) * 4; if (v <= 0 || e <= 0) continue; img.data[p] = c[0]; img.data[p + 1] = c[1]; img.data[p + 2] = c[2]; img.data[p + 3] = q15(Math.min(1, v) * Math.min(1, e * 3) * 255 + BD[(y & 3) * 4 + (x & 3)] * 3); } g.putImageData(img, 0, 0); return T; });
  const FOG = { scrapyard: ['#c8b0a0', .2], harbour: ['#d8f0ff', .2], canyon: ['#ffc890', .2], forest: ['#a8e8c8', .2], ice: ['#ffffff', .24], foundry: ['#b06868', .17], clouds: ['#ffffff', .3], orbit: ['#9a70d8', .13], hive: ['#d8e890', .14], grid: ['#4a70d8', .15], core: ['#4a70d8', .15] };
  // an egg sac at one of six sizes
  const podArt = n => memo('pod' + n, () => { const c = mkCanvas(22, 22), g = c.getContext('2d'), r = (4 + n * .8) / PX, E = (x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); }; E(11, 11, r + 1.4, r * .85 + 1.4, '#5a1e3a'); E(10.3, 10.3, r * .75, r * .6, '#8a9e48'); g.fillStyle = '#d8e8a0'; g.fillRect(Math.round(11 - r * .45), Math.round(11 - r * .45), 1, 1); return c; });
  const scenes = new Shelf();
  function scene(i) {
    let v = scenes.get(i); if (v) return v;
    const id = THEMES[i].id, items = [], seed = 900 + i * 23;
    const spread = (sd, n, gap, x0 = 30, x1 = 482) => { const r = rng(sd), out = []; for (let k = 0; k < n * 40 && out.length < n; k++) { const x = x0 + r() * (x1 - x0), y = r() * 960; if (out.every(p => Math.hypot(p.x - x, Math.min(Math.abs(p.y - y), 960 - Math.abs(p.y - y))) > gap)) out.push({ x, y, ph: r() * 20, s: r() }); } return out; };
    const add = (kind, list, o) => list.forEach(p => items.push({ kind, ...p, ...o }));
    const lamps = (n, col, sd = 5, o) => add('lamp', spread(seed + sd, n, 90), { col, ...o });
    let water = null;
    if (id === 'scrapyard') { add('spin', spread(seed, 5, 180), { model: () => MODEL.fan(), fps: 16 }); add('spin', spread(seed + 1, 3, 250), { model: () => MODEL.radar(), fps: 9 }); lamps(10, '#ffb52e'); add('smoke', spread(seed + 2, 5, 160), { col: '#8a7a86' }); }
    else if (id === 'harbour') { water = flow(i, false); add('spin', spread(seed, 4, 260, 150, 390), { model: () => MODEL.boat(), sail: 1 }); add('spin', spread(seed + 1, 5, 150, 110, 420), { model: () => MODEL.buoy(), bob: 1, col: '#ffdc5a' }); lamps(4, '#ff5a5a', 7); }
    else if (id === 'canyon') { add('spin', spread(seed, 4, 230), { model: () => MODEL.rotor(), fps: 14, post: 1 }); add('spin', spread(seed + 1, 7, 150), { model: () => MODEL.rock('#b5764a', 4, 8), fps: 10, hover: 1 }); add('smoke', spread(seed + 2, 6, 150), { col: '#d8a070' }); }
    else if (id === 'forest') { add('spin', spread(seed, 5, 180), { model: () => MODEL.crystal('#5a7f86'), fps: 7, bob: 1, col: '#4f9a90' }); // dull stones: bright pink and green ones looked like bullets
      lamps(22, '#c8ff90', 6, { fly: 1 }); }
    else if (id === 'ice') { add('spin', spread(seed, 4, 220), { model: () => MODEL.radar(), fps: 8 }); add('spin', spread(seed + 1, 8, 120), { model: () => MODEL.crystal('#8fd8ff'), fps: 7, bob: 1, col: '#8fd8ff' }); lamps(6, '#ff6a5a'); }
    else if (id === 'foundry') { water = flow(i, true); add('spin', spread(seed, 6, 170), { model: () => MODEL.fan(), fps: 20 }); lamps(12, '#ff8a2a'); add('smoke', spread(seed + 1, 7, 130), { col: '#5a4050' }); }
    else if (id === 'clouds') { add('spin', spread(seed, 6, 190), { model: () => MODEL.puff(1), par: 1.3, drift: 12, a: .8 }); add('spin', spread(seed + 1, 3, 280), { model: () => MODEL.puff(2), par: 1.75, drift: 26, a: .45 }); add('spin', spread(seed + 2, 2, 320), { model: () => MODEL.balloon('#d8605a'), fps: 3, bob: 1, drift: 7 }); add('spin', spread(seed + 3, 2, 320), { model: () => MODEL.balloon('#e8b84a'), fps: 3, bob: 1, drift: 10 }); add('spin', spread(seed + 4, 4, 210), { model: () => MODEL.rotor(), fps: 22 }); }
    else if (id === 'orbit') { add('spin', spread(seed, 7, 140), { model: () => MODEL.rock('#7e7084', 1, 10), fps: 7, par: 1.25, drift: 6 }); add('spin', spread(seed + 1, 6, 150), { model: () => MODEL.rock('#6c6076', 7, 6), fps: 11, drift: 11 }); add('spin', spread(seed + 2, 3, 260), { model: () => MODEL.sat(), fps: 6, drift: 5 }); lamps(5, '#8fe6ff'); }
    else if (id === 'hive') { add('pod', spread(seed, 13, 95), { col: '#b6ff6a' }); add('spin', spread(seed + 1, 9, 120), { model: () => MODEL.spore(), fps: 10, hover: 1 }); lamps(8, '#ffb52e'); }
    else { add('spin', spread(seed, 7, 130), { model: () => MODEL.cube('#3a5ab8'), fps: 9, bob: 1, col: '#4fe0ff' }); add('spin', spread(seed + 1, 5, 150), { model: () => MODEL.crystal('#ff5fd8'), fps: 11, bob: 1, col: '#ff5fd8' }); add('pulse', spread(seed + 2, 16, 75)); lamps(10, '#4fe0ff', 6); }
    items.sort((a, b) => (a.par || 0) - (b.par || 0)); scenes.set(i, v = { items, water }); return v;
  }
  const blob = () => memo('blob', () => { const c = mkCanvas(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(6,4,22,.55)'); gr.addColorStop(.6, 'rgba(6,4,22,.34)'); gr.addColorStop(1, 'rgba(6,4,22,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c; });
  function life(g, i, t) {
    const G = typeof Game !== 'undefined' && Game.G, scroll = G ? G.scroll : t * 30, sh = G && G.p ? (G.p.x - 240) / 240 : 0, ox = -16 - sh * 12, S = scene(i), id = THEMES[i].id, o = ((scroll % 960) + 960) % 960;
    const sm = g.imageSmoothingEnabled;
    if (G && G.foes) { // the round blob shadow every console game put under its flyers
      g.imageSmoothingEnabled = true; const b = blob(), put = (x, y, r) => g.drawImage(b, x + 16 - r * 1.3, y + 24 - r, r * 2.6, r * 2);
      for (const e of G.foes) if (e.delay <= 0 && !e.D.ground && !(e.inv > 0 && G.intro)) put(e.x, e.y, Math.min(110, (e.r || 14) * (e.boss ? 1.6 : 1.25)));
      if (G.p && G.state !== 'dead') put(G.p.x, G.p.y, 30);
    }
    g.imageSmoothingEnabled = false;
    if (S.water) { const c = S.water[Math.floor(t * 7) % S.water.length]; for (let y = Math.round(o * 2) / 2 - 960; y < H; y += 960) if (y + 960 > 0) g.drawImage(c, ox, y, 512, 960); }
    if (id === 'orbit') for (const [n, v, col, h] of [[30, .3, '#7080c0', 1], [16, .8, '#c8d4ff', 1], [7, 1.7, '#ffffff', 3]]) { g.fillStyle = col; g.beginPath(); for (let k = 0; k < n; k++) g.rect(snap(hash(k, n) * 500 - sh * 30 * v), snap((hash(n, k + 3) * 750 + scroll * v + t * 22 * v) % 750 - 10), PX, PX * h); g.fill(); }
    for (const a of S.items) {
      const k = a.kind, wy = a.y + (a.par ? o + scroll * (a.par - 1) : o); let y = ((wy + 120) % 960 + 960) % 960 - 120; if (y > H + 90) continue;
      let x = a.x + ox; const tt = t + a.ph;
      if (a.drift) x = (((a.x + t * a.drift) % 700) + 700) % 700 - 110 + ox;
      if (k === 'spin') {
        const F = a.model(), f = F[F.length > 1 ? Math.floor(tt * a.fps) % F.length : 0];
        if (a.hover) { x += Math.sin(tt * .9) * 22; y += Math.cos(tt * 1.3) * 12; }
        if (a.sail) { x += Math.sin(tt * .35) * 26; const yy = ((a.y + o - t * 14 + 120) % 960 + 960) % 960 - 120; y = yy + Math.sin(tt * 2) * 2;
          g.fillStyle = '#bfe8ff'; for (let n = 0; n < 7; n++) { const u = (n + (t * 2.4) % 1) / 7; g.globalAlpha = .6 * (1 - u); g.fillRect(snap(x - 5 - u * 16), snap(y + 20 + u * 46), PX * 3, PX); g.fillRect(snap(x + 2 + u * 16), snap(y + 20 + u * 46), PX * 3, PX); } g.globalAlpha = 1; }
        if (a.post) { g.fillStyle = '#5a3040'; g.fillRect(snap(x) - 3, snap(y) - 6, 6, 22); g.fillStyle = '#8a5858'; g.fillRect(snap(x) - 3, snap(y) - 6, 3, 22); y -= 8; }
        const lift = a.bob ? Math.sin(tt * 1.8) * 4 : 0;
        if (a.hover || a.bob && !a.col) { g.fillStyle = 'rgba(10,6,30,.28)'; g.beginPath(); g.ellipse(x + 8, y + 12, 9, 5, 0, 0, TAU); g.fill(); }
        if (a.col) light(g, a.col, x, y - 6, 26, .22 + .2 * Math.sin(tt * 2.6));
        if (a.a) g.globalAlpha = a.a;
        g.imageSmoothingEnabled = !!f.soft; g.drawImage(f.c, snap(x - f.ox), snap(y - f.oy + lift), f.w, f.h); g.globalAlpha = 1; g.imageSmoothingEnabled = false;
      } else if (k === 'lamp') {
        // a failing bulb: steady, then stuttering
        const u = (tt * .7) % 3, on = u < 2.1 ? .75 + .2 * Math.sin(tt * 9) : hash(Math.floor(tt * 18), 3) > .5 ? 1 : .08;
        if (a.fly) { x += Math.sin(tt * .8) * 24 + Math.sin(tt * 2.3) * 7; y += Math.cos(tt * 1.1) * 18; }
        light(g, a.col, x, y, a.fly ? 9 : 24, on * (a.fly ? .9 : .7)); g.fillStyle = on > .4 ? '#fff8e0' : a.col; g.fillRect(snap(x), snap(y), a.fly ? PX : PX * 2, a.fly ? PX : PX * 2);
      } else if (k === 'smoke') {
        for (let n = 0; n < 3; n++) { const u = (tt * .4 + n / 3) % 1, r = 5 + u * 17; g.globalAlpha = .4 * Math.sin(u * Math.PI); g.drawImage(fogArt(a.col), x + u * 14 - r * 1.4, y - u * 48 - r, r * 2.8, r * 2); } g.globalAlpha = 1;
      } else if (k === 'pod') {
        const q = .5 + .5 * Math.sin(tt * 2.4); light(g, a.col, x, y, 14 + q * 10, .1 + .25 * q); g.drawImage(podArt(Math.round(q * 5)), snap(x) - 16.5, snap(y) - 16.5, 33, 33);
      } else if (k === 'pulse') {
        const u = (tt * (.5 + a.s * .5)) % 1.6; if (u < 1) { const d = (u - .5) * 110, col = a.s < .3 ? '#ff5fd8' : '#4fe0ff'; light(g, col, x, y + d, 10, .8); g.fillStyle = '#ffffff'; g.fillRect(snap(x), snap(y + d), PX, PX * 3); g.fillStyle = col; g.fillRect(snap(x), snap(y + d - 14), PX, 14); }
      }
    }
    // banks of fog sliding over everything on the ground
    const F = FOG[id] || FOG.core, art = fogArt(F[0]);
    for (let n = 0; n < 2; n++) { const w = 280 + n * 80, x = snap(((n * 263 + t * (9 + n * 7)) % (480 + w)) - w), y = snap(((n * 431 + scroll * (1.15 + n * .12)) % (720 + 260)) - 200); g.globalAlpha = F[1] * .7 * (.75 + .25 * Math.sin(t * .7 + n * 2)); g.drawImage(art, x, y, w, w * .5); }
    g.globalAlpha = 1; g.imageSmoothingEnabled = sm;
  }

  // ---------------------------------------------------------------- HUD
  const FONT = '"Russo One", "Arial Black", sans-serif';
  const chrome = (g, y, s, col) => {
    const gr = g.createLinearGradient(0, y - s * .45, 0, y + s * .45), white = !col || col === '#fff' || col === '#ffffff';
    if (white) { gr.addColorStop(0, '#ffffff'); gr.addColorStop(.48, '#cfe4f4'); gr.addColorStop(.52, '#7fa6c4'); gr.addColorStop(1, '#f2fbff'); }
    else { gr.addColorStop(0, tone(col, .7)); gr.addColorStop(.48, tone(col, .25)); gr.addColorStop(.52, tone(col, -.18)); gr.addColorStop(1, tone(col, .35)); }
    return gr;
  };
  const hex6 = c => c && c.length === 4 ? '#' + [...c.slice(1)].map(v => v + v).join('') : c;
  const pipIcon = (kind, full) => memo('pip' + kind + full, () => {
    const M = [], c = full ? { hull: [240, 62, 86], bomb: [96, 108, 140], shield: [56, 176, 255], bolt: [255, 196, 56], pixel: [255, 80, 170] }[kind] : [62, 70, 88], emit = full;
    if (kind === 'hull') { solid(M, pairs([-9, -7, -4, -10, 0, -6, 4, -10, 9, -7, 9, -1, 0, 10, -9, -1]), 0, 8, c, { bevel: 4 }); }
    else if (kind === 'bomb') { solid(M, circle(-1, 1, 8.5, 12), 0, 12, c, { disc: true }); solid(M, box(4, -7, 6, 5), 0, 9, full ? [200, 210, 230] : c); if (full) solid(M, pairs([6, -10, 9, -13, 10, -9, 13, -8, 9, -6]), 8, 12, [255, 180, 40], { emit }); }
    else if (kind === 'shield') { solid(M, pairs([-9, -9, 0, -11, 9, -9, 8, 2, 0, 11, -8, 2]), 0, 7, c, { bevel: 4 }); if (full) solid(M, pairs([-3, -5, 3, -5, 2, 3, 0, 6, -2, 3]), 6, 10, [190, 236, 255], { emit }); }
    else if (kind === 'bolt') { solid(M, circle(0, 0, 10, 6), 0, 6, c, { bevel: 3 }); solid(M, circle(0, 0, 3.6, 8), 4, 8, [110, 70, 20], { bevel: 1 }); }
    else { for (const [x, y, col] of [[-4.5, -4.5, [255, 80, 170]], [4.5, -4.5, [80, 140, 255]], [-4.5, 4.5, [255, 220, 60]], [4.5, 4.5, [80, 240, 150]]]) solid(M, box(x, y, 8.6, 8.6), 0, 7, full ? col : c, { bevel: 2 }); }
    const T = target(34, 34); draw(T, M, { R: rot(.12), k: .3, px: .75, tx: 17, ty: 17, zm: 5 }); return toCanvas(contact(T, true));
  });
  const dithPat = memo('dp', () => { const c = mkCanvas(4, 4), g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 0, 2, 2); g.fillRect(2, 2, 2, 2); return c; });
  const plate = (g, x, y, w, h, c) => fill(g, [x + c, y, x + w, y, x + w, y + h - c, x + w - c, y + h, x, y + h, x, y + c], g.fillStyle);
  const hud = {
    text(g, s, x, y, size, align = 'left', col = '#ffffff') {
      col = hex6(col);
      g.save(); g.font = `${size}px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left';
      const w = g.measureText(s).width, x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
      g.translate(x0, y); g.transform(1, 0, -.18, 1, 0, 0);
      g.lineJoin = 'miter'; g.miterLimit = 2; g.strokeStyle = '#0a0c1a'; g.lineWidth = Math.max(3.5, size * .24); g.strokeText(s, 0, 0); g.strokeText(s, 1.5, 1.5);
      g.fillStyle = chrome(g, 0, size, col); g.fillText(s, 0, 0);
      g.restore();
    },
    bar(g, x, y, w, h, f, col) {
      col = hex6(col); f = clamp(f); const sk = h * .7;
      const para = (x0, y0, ww, hh, c) => fill(g, [x0 + sk * hh / h, y0, x0 + ww + sk * hh / h, y0, x0 + ww, y0 + hh, x0, y0 + hh], c);
      para(x - 4.5, y - 3, w + 6, h + 6, '#05060e'); para(x - 3, y - 2, w + 3.5, h + 4, '#b8c8da'); para(x - 2, y - .5, w + 2, h + 2, '#465370'); para(x - .5, y - .5, w, h + 1, '#141a2c');
      if (f > 0) {
        const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, tone(col, .65)); gr.addColorStop(.45, col); gr.addColorStop(1, tone(col, -.5));
        para(x, y, w * f, h, gr);
        g.save(); path(g, [x + sk, y, x + w * f + sk, y, x + w * f, y + h, x, y + h]); g.clip(); g.fillStyle = g.createPattern(dithPat, 'repeat'); g.fillRect(x, y, w + sk, h); g.restore();
      }
      g.fillStyle = 'rgba(5,6,14,.7)'; for (let k = 1; k < 10; k++) { const sx = x + w * k / 10; fill(g, [sx + sk, y, sx + sk + 1.5, y, sx + 1.5, y + h, sx, y + h], 'rgba(5,6,14,.65)'); }
    },
    pip(g, x, y, s, kind, full) { const c = pipIcon(kind, !!full), d = s * 1.35, sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.drawImage(c, x - d / 2, y - d / 2, d, d); g.imageSmoothingEnabled = sm; },
    panel(g, x, y, w, h) {
      const c = Math.min(14, h / 3, w / 3);
      g.fillStyle = '#05060e'; plate(g, x - 1, y - 1, w + 2, h + 2, c);
      const m = g.createLinearGradient(x, y, x, y + h); m.addColorStop(0, '#dde8f2'); m.addColorStop(.3, '#7c8ea8'); m.addColorStop(.55, '#39465f'); m.addColorStop(1, '#8fa2bc'); g.fillStyle = m; plate(g, x, y, w, h, c);
      const q = g.createLinearGradient(x, y, x, y + h); q.addColorStop(0, 'rgba(20,48,66,.93)'); q.addColorStop(1, 'rgba(8,14,30,.93)'); g.fillStyle = q; plate(g, x + 3, y + 3, w - 6, h - 6, c - 2);
      g.fillStyle = 'rgba(120,200,220,.07)'; for (let yy = y + 5; yy < y + h - 5; yy += 3) g.fillRect(x + 4, yy, w - 8, 1);
      g.fillStyle = '#ff9a20'; g.fillRect(x + c + 3, y + 3, Math.min(34, w / 4), 2);
    }
  };

  // ---------------------------------------------------------------- title: a shot from the opening cutscene. The camera low, the machine three-quarters on, a rendered sky
  // upright version of a mesh: top-view becomes a front view, thickness becomes depth
  const upright = (name, depth) => memo('up' + name, () => { const src = modelMesh(name), M = src.filter(t => !t.tex).map(t => ({ ...t, v: t.v.map(v => [v[0], v[1], (v[2] - src.zm) * depth]), n: t.n.map(n => norm([n[0], n[1], n[2] / depth])) })); M.zm = 0; return M; });
  function hero(scale, px, yaw) {
    const R = rot(0, 0, 0), Y = [Math.cos(yaw), 0, Math.sin(yaw), 0, 1, 0, -Math.sin(yaw), 0, Math.cos(yaw)], lean = rot(-.07), D = 140;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    // perspective from under the knees: what is higher is farther, so the head shrinks and the feet tower
    const M = upright('mech', .85).map(t => ({ ...t, v: t.v.map(v => { let p = ap(Y, v[0], v[1], v[2]); p = ap(lean, p[0], p[1], p[2]); const f = D / Math.max(60, D - p[2] - p[1] * 1.15), q = [p[0] * f, p[1] * f * 1.08, p[2] * f]; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); return q; }), n: t.n.map(n => { const a = ap(Y, n[0], n[1], n[2]); return ap(lean, a[0], a[1], a[2]); }) }));
    M.zm = 0;
    const k = scale / px, w = Math.ceil((x1 - x0) * k) + 6, h = Math.ceil((y1 - y0) * k) + 6, T = target(w, h);
    draw(T, M, { R, s: scale, k: 0, px, tx: 3 - x0 * k, ty: 3 - y0 * k, zm: 0 });
    contact(T);
    // warm light from the sunset on the far edge
    for (let y = 0; y < h; y++) for (let x = 0; x < w - 2; x++) { const j = (y * w + x) * 4; if (T.col[j + 3] && !T.col[j + 11]) { T.col[j] = 255; T.col[j + 1] = 188; T.col[j + 2] = 120; } }
    return { c: toCanvas(T), ox: (3 - x0 * k) * px, oy: (3 - y0 * k) * px, w: w * px, h: h * px, top: y0 * scale, bot: y1 * scale, half: (x1 - x0) / 2 * scale };
  }
  const titleBack = (w, h) => memo('tb' + w + 'x' + h, () => {
    const P = 2, bw = Math.ceil(w / P), bh = Math.ceil(h / P), T = target(bw, bh), wide = w > h, hor = Math.round(bh * (wide ? .8 : .66));
    const stops = [[10, 16, 56], [34, 54, 128], [108, 96, 172], [240, 136, 112], [255, 214, 140]], sx = bw * (wide ? .48 : .3), sy = hor - bh * .06;
    const n1 = noiseTile(41), n2 = noiseTile(42), dens = (x, y) => n1(x / 70, y / 26, 64) * .66 + n2(x / 24, y / 11, 64) * .34;
    for (let y = 0, p = 0; y < bh; y++) for (let x = 0; x < bw; x++, p += 4) {
      let c = rampAt(stops, Math.pow(clamp(y / hor), 1.25));
      const d = Math.hypot(x - sx, y - sy) / Math.min(bw, bh);
      c = mixRgb(c, [255, 226, 170], clamp(.34 - d) * 2); if (d < .055) c = [255, 248, 220];
      if (y < hor * .45 && hash(x, y) > .997) c = [220, 230, 255];
      // rendered cumulus, lit from the sun side
      const q = 600 / Math.max(bw, bh), X = x * q, Y = y * q, v = dens(X, Y) - .53 + (y / hor - .55) * .12;
      if (v > 0 && y < hor) { const lit = clamp(.5 + (v - (dens(X + 7, Y + 9) - .53)) * 5), sh = mixRgb([62, 52, 108], [255, 190, 150], lit), top = mixRgb(sh, [255, 236, 204], clamp((lit - .7) * 2.4)); c = mixRgb(c, top, clamp(v * 9) * (.55 + .45 * clamp(y / hor))); }
      const m = BD[(y & 3) * 4 + (x & 3)]; T.col[p] = q15(c[0] + m); T.col[p + 1] = q15(c[1] + m); T.col[p + 2] = q15(c[2] + m); T.col[p + 3] = 255;
    }
    // flat-shaded mountains in three fogged ridges
    const r = rng(9);
    for (const [base, amp, col, fk] of [[0, .13, [86, 66, 130], .55], [.05, .1, [62, 46, 102], .25], [.11, .09, [36, 30, 68], 0]]) {
      const yb = hor + base * bh, step = bw / 9; let px = -step, py = yb - r() * amp * bh;
      while (px < bw + step) {
        const nx = px + step * (.6 + r() * .8), ny = yb - r() * amp * bh, mx = (px + nx) / 2 + (r() - .5) * step * .6, my = yb + bh * .07;
        const V = (x, y, d) => [x, y, 1, d, 0, 0, 1, 0, 0];
        for (const [A, B, C, d] of [[[px, py], [mx, my], [px, bh], .25], [[px, py], [nx, ny], [mx, my], ny < py ? .72 : .36], [[nx, ny], [nx, bh], [mx, my], .5], [[px, bh], [mx, my], [nx, bh], .2]])
          raster(T, V(A[0], A[1], d), V(B[0], B[1], d), V(C[0], C[1], d), col, 2, 0, [240, 136, 112], fk);
        T.z.fill(-1e9); px = nx; py = ny;
      }
    }
    return toCanvas(T);
  });
  function title(g, w, h, t) {
    const wide = w > h; g.save(); g.imageSmoothingEnabled = false;
    g.drawImage(titleBack(w, h), 0, 0, Math.ceil(w / 2) * 2, Math.ceil(h / 2) * 2);
    const ms = wide ? Math.min(h / 92, w / 190) : Math.min(w / 112, h / 150), step = Math.round(Math.sin(t * .5) * 3);
    const H_ = memo('thero' + w + 'x' + h + ':' + step, () => hero(ms, 2, .36 + step * .02));
    const mx = Math.round(w * (wide ? .77 : .54) / 2) * 2, my = Math.round((h * (wide ? .53 : .3) + Math.sin(t * 1.4) * 5) / 2) * 2;
    for (const s of [-1, 1]) { g.save(); g.translate(mx + s * 9 * ms - ms * 3, my + H_.bot - ms * 7); g.scale(ms / 1.8, ms / 1.8); flame(g, 0, 0, 18, t + s); g.restore(); }
    g.drawImage(H_.c, mx - H_.ox, my - H_.oy, H_.w, H_.h);
    // wingmates far off, and a few stray shots streaking past the lens
    for (let k = 0; k < 2; k++) drawSprite(g, sprite(['dart', 'drone'][k]), w * [.14, .28][k] + Math.sin(t * .6 + k) * 10, h * [.14, .22][k] + Math.sin(t * 2 + k) * 4, { t: t + k / 3, rot: 2.3, scale: .8 - k * .2 });
    const cols = Object.values(BULLET_COLORS);
    for (let k = 0; k < 6; k++) { const u = (t * (.09 + k * .012) + k * .17) % 1, x = w * (1.1 - u * 1.3), y = h * (.06 + hash(k, 5) * .34) + u * h * .16; drawSprite(g, bullet('needle', cols[k % 6]), x, y, { rot: -1.95, scale: .8 + hash(k, 6) * 1.2, t }); }
    // shade behind the words
    const gr = wide ? g.createRadialGradient(0, h, 0, 0, h, Math.max(w * .6, h * .95)) : g.createLinearGradient(0, h * .46, 0, h * .74);
    if (wide) { gr.addColorStop(0, 'rgba(6,8,24,.86)'); gr.addColorStop(.55, 'rgba(6,8,24,.55)'); gr.addColorStop(1, 'rgba(6,8,24,0)'); }
    else { gr.addColorStop(0, 'rgba(6,8,24,0)'); gr.addColorStop(1, 'rgba(6,8,24,.86)'); }
    g.fillStyle = gr; g.fillRect(0, wide ? 0 : h * .46, w, wide ? h : h * .54);
    // letterbox: this is the cutscene
    g.fillStyle = '#000'; g.fillRect(0, 0, w, Math.round(h * .045)); g.fillRect(0, h - Math.round(h * .045), w, Math.round(h * .045) + 1);
    g.restore();
  }

  ERAS[3] = { limbs: 'own', charge, danger, shadows: { dx: 16, dy: 24, alpha: .24, scale: .9 },
    name: '32-bit', fps: 24, px: PX, fonts: ['16px "Russo One"', '700 16px "Orbitron"', '900 32px "Orbitron"'],
    fontUrl: 'https://fonts.googleapis.com/css2?family=Orbitron:wght@500;700;900&family=Russo+One&display=swap',
    sprite, bullet, boom, spark, beam, bolt, telegraph, ring, flame, shield, world, weather, title, hud
  };
}
