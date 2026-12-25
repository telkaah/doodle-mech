// Era 4: HD, about 2010. Hand-cut two-tone sprites under one light, flat enamel bullets, quiet painted ground, a thin HUD.
{
  const S = 2; // device px per logical px
  const FONT = '"Chakra Petch", "Rajdhani", "Segoe UI", system-ui, sans-serif';
  const memoMap = new Shelf(), memo = (k, f) => { let v = memoMap.get(k); if (v === undefined) memoMap.set(k, v = f()); return v; };
  const ctx2 = c => c.getContext('2d');

  // ---- fast lattice noise, optionally periodic in y (period in cells) ----
  const LAT = new Float32Array(65536); { const r = rng(4444); for (let i = 0; i < 65536; i++) LAT[i] = r(); }
  function vn(x, y, py = 256) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    let y0 = yi % py; if (y0 < 0) y0 += py; const y1 = y0 + 1 === py ? 0 : y0 + 1;
    const a = (y0 & 255) << 8, b = (y1 & 255) << 8, x0 = xi & 255, x1 = (xi + 1) & 255;
    const p = LAT[a | x0], q = LAT[a | x1], s = LAT[b | x0], t = LAT[b | x1];
    const top = p + (q - p) * u; return top + (s + (t - s) * u - top) * v;
  }

  // =====================================================================
  // SPRITE PAINTER: one light from the upper left. Every plate is two clean tones and one highlight shape, cut with hard edges.
  // Detail (seams, slots, bolts) is grouped at joints and on the largest plates only. Nothing glows but eyes and cores.
  // =====================================================================
  const nrm = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
  const LIGHT = nrm(-.55, -.68, .5), HALF = nrm(LIGHT[0], LIGHT[1], LIGHT[2] + 1);
  const LX = -.63, LY = -.777; // the same light, flat
  const lum = c => (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255;
  // the four paints of a colour: lit, shaded, highlight, line
  function paints(hex, own) {
    const c = hexRgb(hex), l = lum(c), t = own || [];
    const lit = t[0] ? hexRgb(t[0]) : mixRgb(c, [255, 246, 226], l < .3 ? .13 : .05), cool = mixRgb(c, [44, 34, 118], .3);
    return { lit, dark: t[1] ? hexRgb(t[1]) : cool.map(v => v * (l < .3 ? .66 : .62)), hi: mixRgb(lit, [255, 252, 240], l < .3 ? .4 : .72), line: mixRgb(c, [26, 10, 58], .62).map(v => v * .52) };
  }
  // light thrown back up by the ground of the level an enemy lives on
  const HOME = new Map();
  function bounceOf(root) {
    if (!HOME.size) try { LEVELS.forEach((L, i) => { const col = hexRgb(mixHex(THEMES[i].ramp[3], THEMES[i].accent, .25)); HOME.set(BOSSES[L.boss].model, col); L.waves.split('|').forEach(w => { const [a, b] = w.split(' '), n = (a === 'mini' ? b : a).split('~')[0]; for (const k of [n, 'mini_' + n, FOES[n] && FOES[n].model]) if (k && !HOME.has(k)) HOME.set(k, col); }); }); } catch (e) { HOME.set('', 0); }
    return HOME.get(root) || [96, 132, 196];
  }

  function render(parts, pal, o) {
    const sc = o.S || 2, pad = o.pad === undefined ? 10 : o.pad, bank = o.bank || 0, isc = 1 / sc;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of parts) for (let i = 0; i < q.p.length; i += 2) { x0 = Math.min(x0, q.p[i]); x1 = Math.max(x1, q.p[i]); y0 = Math.min(y0, q.p[i + 1]); y1 = Math.max(y1, q.p[i + 1]); }
    const wide = Math.max(1, x1 - x0); x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    const W = Math.ceil((x1 - x0) * sc), H = Math.ceil((y1 - y0) * sc), N = W * H;
    const R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N), A = new Float32Array(N), U = new Float32Array(N).fill(99), E = new Float32Array(N), LN = new Uint8Array(N * 3);
    const gc = hexRgb(pal.g || '#8ff3ff'), rand = rng(o.seed || 7), margin = Math.ceil(5 * sc), halo = Math.ceil(7 * sc);
    const put = (i, r, g, b, a) => { const k = 1 - a; R[i] = r * a + R[i] * k; G[i] = g * a + G[i] * k; B[i] = b * a + B[i] * k; A[i] = a + A[i] * k; };
    const on = (x, y, c, a) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (A[i] > .5) put(i, c[0], c[1], c[2], a * A[i]); };
    const spot = (cx, cy, r, c, a = 1) => { for (let y = cy - r - 1 | 0; y <= cy + r + 1; y++) for (let x = cx - r - 1 | 0; x <= cx + r + 1; x++) { const v = clamp(r - Math.hypot(x + .5 - cx, y + .5 - cy) + .5); if (v) on(x, y, c, v * a); } };
    const stroke = (ax, ay, bx, by, w, c, a) => { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1; for (let y = Math.min(ay, by) - w | 0; y <= Math.max(ay, by) + w; y++) for (let x = Math.min(ax, bx) - w | 0; x <= Math.max(ax, bx) + w; x++) { const X = x + .5 - ax, Y = y + .5 - ay, t = clamp((X * dx + Y * dy) / l2), v = clamp(w / 2 - Math.hypot(X - dx * t, Y - dy * t) + .5); if (v) on(x, y, c, v * a); } };
    // only the largest lamp (and its twin) is allowed a halo
    const size = q => { const b = partsBox([q]); return (b[2] - b[0]) * (b[3] - b[1]) * (q.disc ? 1.6 : 1); };
    let top = 0; if (o.halo !== false) for (const q of parts) if (q.c === 'g') top = Math.max(top, size(q));

    for (let qi = 0; qi < parts.length; qi++) {
      const q = parts[qi], p = [];
      let px0 = 1e9, py0 = 1e9, px1 = -1e9, py1 = -1e9;
      for (let i = 0; i < q.p.length; i += 2) {
        const mx = q.p[i] * (1 - .065 * Math.abs(bank)) + bank * (q.z - 12) * .2, x = (mx - x0) * sc, y = (q.p[i + 1] - y0) * sc; p.push(x, y);
        px0 = Math.min(px0, x); px1 = Math.max(px1, x); py0 = Math.min(py0, y); py1 = Math.max(py1, y);
      }
      const emissive = q.c === 'g', glows = emissive && top && size(q) > top * .55, reach = glows ? halo : margin;
      const bx0 = Math.max(0, Math.floor(px0 - reach)), by0 = Math.max(0, Math.floor(py0 - reach)), bx1 = Math.min(W, Math.ceil(px1 + reach)), by1 = Math.min(H, Math.ceil(py1 + reach)), bw = bx1 - bx0, bh = by1 - by0;
      if (bw <= 0 || bh <= 0) continue;
      const F = new Float32Array(bw * bh), NF = new Float32Array(bw * bh); let inr = 0;
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const k = y * bw + x, d = sdPoly(p, bx0 + x + .5, by0 + y + .5); F[k] = d; NF[k] = sdPoly.nx * LX + sdPoly.ny * LY; if (-d > inr) inr = -d; }
      const inu = inr * isc, wU = (px1 - px0) * isc, hU = (py1 - py0) * isc, area = wU * hU, cx = (px0 + px1) / 2, cy = (py0 + py1) / 2, rx = (px1 - px0) / 2 || 1, ry = (py1 - py0) / 2 || 1;
      const P = paints(pal[q.c] || pal.a, o.tones && o.tones[q.c]), membrane = o.membrane && q.c === 'w' && q.z <= 4;
      // where the light stops: across the plate, or along it when the plate is a long limb
      let mxx = 0, mxy = 0, myy = 0, mx = 0, my = 0, n = p.length / 2; for (let i = 0; i < p.length; i += 2) { mx += p[i] / n; my += p[i + 1] / n; }
      for (let i = 0; i < p.length; i += 2) { const a = p[i] - mx, b = p[i + 1] - my; mxx += a * a; mxy += a * b; myy += b * b; }
      const dif = Math.hypot((mxx - myy) / 2, mxy), mid = (mxx + myy) / 2, long = !q.disc && mid + dif > 5 * (mid - dif), an = Math.atan2(2 * mxy, mxx - myy) / 2;
      const turn = long ? 0 : (rand() - .5) * .5; let ux = LX * Math.cos(turn) - LY * Math.sin(turn), uy = LX * Math.sin(turn) + LY * Math.cos(turn);
      if (long) { ux = -Math.sin(an); uy = Math.cos(an); if (ux * LX + uy * LY < 0) { ux = -ux; uy = -uy; } }
      let lo2 = 1e9, hi2 = -1e9; for (let i = 0; i < p.length; i += 2) { const v = (p[i] - mx) * ux + (p[i + 1] - my) * uy; lo2 = Math.min(lo2, v); hi2 = Math.max(hi2, v); }
      const side = clamp(((cx * isc + x0) / wide) * 1.6 + bank * .12, -1, 1), cut = lo2 + (hi2 - lo2) * clamp(.36 + side * .15 + (rand() - .5) * .08, .16, .62), kink = long ? 0 : (rand() < .5 ? -.32 : .32), dim = 1 - .07 * Math.max(0, side);
      // the highlight: one tapered stroke beside the edge that looks at the light
      let hl = null;
      if (!emissive && !q.disc && !membrane && inu > 1.5 && area > 14) {
        let best = 0, e = null; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { let dx = p[i] - p[j], dy = p[i + 1] - p[j + 1]; const l = Math.hypot(dx, dy) || 1; let ex = dy / l, ey = -dx / l; const mX = (p[i] + p[j]) / 2, mY = (p[i + 1] + p[j + 1]) / 2; if (sdPoly(p, mX + ex * .5, mY + ey * .5) < 0) { ex = -ex; ey = -ey; } const s = l * Math.max(0, ex * LX + ey * LY - .15); if (s > best) { best = s; e = [j, i, ex, ey, l]; } }
        if (e) { const [a, b, ex, ey] = e, ins = clamp(inu * .24, .95, 3) * sc, w = clamp(inu * .17, .55, 1.9) * sc, rev = rand() < .5, t0 = rev ? .86 : .14, t1 = rev ? .3 : .7, at = (t, d) => [lerp(p[a], p[b], t) - ex * d, lerp(p[a + 1], p[b + 1], t) - ey * d]; hl = [...at(t0, ins), ...at(t1, ins), ...at(lerp(t0, t1, .72), ins + w * .62), ...at(t0 + (t1 - t0) * .07, ins + w)]; }
      }
      // hard shadow thrown on the plates below
      const lift = inu > 1.6 && !emissive ? clamp(q.z * .1, .7, 1.9) * sc : 0, lx = lift * .75 | 0, ly = lift | 0;
      const bite = inu > 1.2 ? 1 : .55;
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const k = y * bw + x, i = (by0 + y) * W + bx0 + x, d = F[k], du = -d * isc;
        if (-du < U[i]) { U[i] = -du; LN[i * 3] = P.line[0]; LN[i * 3 + 1] = P.line[1]; LN[i * 3 + 2] = P.line[2]; }
        if (lift && A[i] > 0 && d > -.5) { const sd = x >= lx && y >= ly ? F[(y - ly) * bw + x - lx] : 99, sh = clamp(.5 - sd) * .4; if (sh) { R[i] *= 1 - sh; G[i] *= 1 - sh * 1.04; B[i] *= 1 - sh * .72; } }
        if (glows) { const e = d > 0 ? Math.exp(-d / (1.9 * sc)) * clamp((halo * .8 - d) / (halo * .4)) : .2; if (e > E[i]) E[i] = e; }
        if (d >= .5) continue;
        const cov = d <= -.5 ? 1 : .5 - d, X = bx0 + x + .5, Y = by0 + y + .5; let r, g, b, cv = cov;
        if (emissive) { // flat lamp: coloured rim, white heart set towards the light
          const h = q.disc ? clamp((.6 - Math.hypot((X - cx) / rx + .1, (Y - cy) / ry + .1)) * Math.min(rx, ry) + .5) : clamp((du - Math.max(.55, inu * .42)) * sc + .5), e = clamp((.5 - du) * sc + .5) * .45;
          r = lerp(P.lit[0], 255, h * .92) * (1 - e); g = lerp(P.lit[1], 255, h * .92) * (1 - e); b = lerp(P.lit[2], 255, h * .92) * (1 - e * .7);
        } else {
          const vx = X - mx, vy = Y - my; let l;
          if (q.disc) l = clamp((1 - Math.hypot((X - cx) / rx - LX * .3, (Y - cy) / ry - LY * .3)) * Math.min(rx, ry) + .5 + .02 * rx);
          else l = clamp(vx * ux + vy * uy - cut + Math.abs(vx * uy - vy * ux) * kink * .6 + .5);
          const grade = 1 + (vx * LX + vy * LY) / (rx + ry) * .1 + (vn(X * isc * .16 + qi * 7, Y * isc * .16) - .5) * .05;
          r = lerp(P.dark[0], P.lit[0] * dim, l) * grade; g = lerp(P.dark[1], P.lit[1] * dim, l) * grade; b = lerp(P.dark[2], P.lit[2] * dim, l) * grade;
          if (membrane && du > .7) cv *= .56;
          let s = 0; if (hl) s = clamp(.5 - sdPoly(hl, X, Y)); else if (q.disc && inu > 1.5) { const a = (X - cx) / rx, c = (Y - cy) / ry, m = Math.min(rx, ry); s = clamp((.7 - Math.hypot(a, c)) * m + .5) * clamp((Math.hypot(a - .17, c - .21) - .7) * m + .5); }
          if (s) { r = lerp(r, P.hi[0], s); g = lerp(g, P.hi[1], s); b = lerp(b, P.hi[2], s); }
          // the drawn line: heavy away from the light, a hair towards it
          const w = (.24 + .62 * clamp(.5 - NF[k] * .75)) * bite, e = clamp((w - du) * sc + .5); if (e) { r = lerp(r, P.line[0], e); g = lerp(g, P.line[1], e); b = lerp(b, P.line[2], e); }
        }
        put(i, r, g, b, cv); if (!glows) E[i] *= 1 - cov * .85;
      }
      if (emissive || o.detail === false) continue;
      if (membrane) { // three veins from the root, no more
        let v = 0; for (let i = 0; i < p.length; i += 2) if (Math.abs(q.p[i]) < Math.abs(q.p[v])) v = i;
        const far = []; for (let i = 0; i < p.length; i += 2) far.push([Math.hypot(p[i] - p[v], p[i + 1] - p[v + 1]), i]); far.sort((a, b) => b[0] - a[0]);
        for (const [, i] of far.slice(0, 3)) stroke(lerp(p[v], cx, .15), lerp(p[v + 1], cy, .15), lerp(p[i], cx, .22), lerp(p[i + 1], cy, .22), .8 * sc, P.line, .5);
      } else if (q.disc) { if (inu > 1.7 && inu < 7 && (q.c === 'd' || q.c === 'w')) { spot(cx, cy, inr * .36, P.line, .9); spot(cx - inr * .08, cy - inr * .1, inr * .16, P.hi, .9); } } // a joint
      else if (area > 620 && inu > 7) { // one seam on a big plate, with its bolts and slots kept together at its end
        const vert = wU < hU * 1.2, s = rand() < .5 ? -1 : 1, a = vert ? [cx - rx * .62 * s, cy + ry * .3] : [cx + rx * .4 * s, cy + ry * .55]; let b = vert ? [cx + rx * .1 * s, a[1]] : [a[0], cy + ry * .05], c = vert ? [b[0] + rx * .14 * s, a[1] - ry * .16] : [a[0] - rx * .16 * s, b[1] - ry * .2];
        if ([a, b, c].every(v => sdPoly(p, v[0], v[1]) < -2 * sc)) { stroke(...a, ...b, .7 * sc, P.line, .7); stroke(...b, ...c, .7 * sc, P.line, .7); if (area > 1300) { for (let k = 0; k < 3; k++) { const x = c[0] + (k - 1) * 2.5 * sc, y = c[1] - 3.4 * sc; if (sdPoly(p, x, y - 3 * sc) < -2 * sc) stroke(x, y, x + 1.2 * sc, y - 3 * sc, 1.1 * sc, P.line, .9); } } else spot(c[0], c[1] - 2 * sc, .7 * sc, P.line, .9); }
      }
    }

    // assemble: bounce light in the shadow side, a coloured contour of changing weight, a faint contact shadow
    const base = mkCanvas(W, H), bg = ctx2(base), img = bg.createImageData(W, H), D = img.data, glow = mkCanvas(W, H), gg = ctx2(glow), gimg = gg.createImageData(W, H), GD = gimg.data;
    const bo = o.bounce, near = o.contact || 0; let any = false;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const a = A[i], u = U[i]; if (u > 6 && E[i] < .02) continue;
      let f = 0; if (u > -3.2 && u < 1.6 && x > 0 && y > 0 && x < W - 1 && y < H - 1) { const gx = U[i + 1] - U[i - 1], gy = U[i + W] - U[i - W]; f = (gx * LX + gy * LY) / (Math.hypot(gx, gy) || 1); }
      if (bo && a > .5 && f < -.2) { const k = clamp((u + 2.7) * sc + .5) * clamp((-1 - u) * sc + .5) * clamp(-f * 1.5 - .3) * .5; if (k) { R[i] = lerp(R[i], bo[0], k); G[i] = lerp(G[i], bo[1], k); B[i] = lerp(B[i], bo[2], k); } }
      const line = clamp((lerp(.3, .95, clamp(.5 - f * .6)) - u) * sc + .5), under = Math.max(line, near * clamp(1 - u / 5) ** 2) * (1 - a), ta = a + under, j = i * 4;
      if (ta > .004) { const lk = line > .1 ? 1 : 0; D[j] = (R[i] + (lk ? LN[i * 3] : 14) * under) / ta; D[j + 1] = (G[i] + (lk ? LN[i * 3 + 1] : 8) * under) / ta; D[j + 2] = (B[i] + (lk ? LN[i * 3 + 2] : 30) * under) / ta; D[j + 3] = ta * 255; }
      const e = E[i]; if (e > .02) { const ed = Math.min(1, Math.min(x, y, W - 1 - x, H - 1 - y) / (3 * sc)); GD[j] = gc[0]; GD[j + 1] = gc[1]; GD[j + 2] = gc[2]; GD[j + 3] = e * ed * 150; any = true; }
    }
    bg.putImageData(img, 0, 0); gg.putImageData(gimg, 0, 0);
    return { base, glow: any ? glow : null, x0, y0, W, H, sc };
  }
  function pulse(r, levels) {
    const made = {}; return levels.map(a => { if (made[a]) return made[a]; const c = made[a] = mkCanvas(r.W, r.H), g = ctx2(c); g.drawImage(r.base, 0, 0); if (r.glow) { g.globalAlpha = a; g.drawImage(r.glow, 0, 0); } return c; });
  }

  // ---- hand detail for the hero: guns, pods, core and knees. Everything else stays plain. ----
  const circle = (x, y, r, n = 14) => { const o = []; for (let i = 0; i < n; i++) o.push(x + Math.cos((i + .5) / n * TAU) * r, y + Math.sin((i + .5) / n * TAU) * r); return o; };
  const boxP = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
  function mechParts() {
    const out = MODELS.mech.parts.slice();
    const add = (c, z, p, disc) => out.push({ c, z, p, disc }), both = (c, z, p, disc) => { add(c, z, p, disc); add(c, z, p.map((v, i) => i % 2 ? v : -v), disc); };
    both('w', 10, boxP(15.2, -30.4, 6.6, 3)); both('d', 9, boxP(16, -24, 5, 1.6)); // muzzle and collar
    both('d', 20, [15.6, -8.6, 23.6, -9.8, 22.6, -4, 17, -2.8]); // missile pods
    add('d', 18, circle(0, -1, 5.6, 8)); add('w', 19, circle(0, -1, 4.4, 16), true); add('g', 22, circle(0, -1, 3), true); // core
    both('a', 9, [5.2, 19.6, 12.6, 19.6, 12.2, 25, 9, 27.6, 5.8, 25]); add('w', 17, [-2.6, 6, 2.6, 6, 2, 8.4, -2, 8.4]);
    return out;
  }
  const HERO_PAL = { a: '#eef2fb', b: '#2a74f0', c: '#f0402c', d: '#4a5572', w: '#ffc93c', g: '#5af0ff' };
  const HERO_TONES = { a: ['#eef2fb', '#93a6d6'], b: ['#3c86ff', '#1d3f9e'], c: ['#ff5438', '#9c1c3c'], d: ['#5f6c90', '#2f3759'], w: ['#ffd04a', '#c07a1c'] };
  const hero = (parts, o) => render(parts, HERO_PAL, { S, pad: 10, seed: 11, tones: HERO_TONES, bounce: [92, 150, 255], contact: .3, ...o });
  // eyes and cores breathe slowly; nothing else moves on the paint itself
  const BREATH = [.55, .7, .9, 1, .9, .7];
  // hand detail of the hero, given to whichever joint carries the plate underneath
  function heroParts(m) {
    const all = mechParts(), mine = new Set(m.parts), out = m.parts.slice();
    const host = (x, y) => { let best = null, z = -1e9, near = 1e9, n = null; for (const q of MODELS.mech.parts) { const d = sdPoly(q.p, x, y); if (d < 0 && q.z >= z) { z = q.z; best = q; } if (d < near) { near = d; n = q; } } return best || (near < 2 ? n : null); };
    for (const q of all.slice(MODELS.mech.parts.length)) { let x = 0, y = 0; for (let i = 0; i < q.p.length; i += 2) { x += q.p[i]; y += q.p[i + 1]; } const h = host(x * 2 / q.p.length, y * 2 / q.p.length); if (h && mine.has(h)) out.push(q); }
    return out;
  }
  function sprite(name) {
    return memo('s' + name, () => {
      const m = MODELS[name], root = m.base || name;
      const wrap = (r, frames, fps) => ({ frames, fps, px: .5, smooth: true, w: r.W / r.sc, h: r.H / r.sc, ox: -r.x0, oy: -r.y0 });
      if (name === 'mech') {
        const banks = [], r = hero(mechParts()), level = pulse(r, BREATH);
        // lean poses are built the first time they are asked for
        [-2, -1, 0, 1, 2].forEach(b => Object.defineProperty(banks, b + 2, { enumerable: true, get: () => b ? memo('mb' + b, () => pulse(hero(mechParts(), { bank: b }), BREATH)) : level }));
        return Object.assign(wrap(r, level, 6), { banks });
      }
      if (root === 'mech') { const r = hero(heroParts(m), { contact: .2, halo: m.parts.some(q => q.c === 'g' && q.disc) }); return wrap(r, r.glow ? pulse(r, BREATH) : [r.base], 6); }
      const shot = m.group === 'bullets', world = m.group === 'world';
      if (THIN[name]) return THIN[name]();
      // icons fill the hangar's big picture, so they are painted large and kept as one still
      const icon = name.startsWith('ico_'), r = render(m.parts, m.pal, { S: icon ? 8 : shot || m.group === 'mech' ? 4 : S, pad: icon ? 4 : m.boss ? 12 : shot ? 6 : 9, seed: hashStr(root) + m.parts.length, membrane: /wasp|mantis|hive/.test(name), bounce: world || shot ? null : bounceOf(root), contact: world ? 0 : .26, halo: !world });
      return wrap(r, r.glow ? pulse(r, icon ? [.8] : shot ? [.7, 1] : BREATH) : [r.base], 6);
    });
  }
  // the hero's plain bolts: thin strokes with a white heart, so they never argue with enemy fire
  const streakShot = (w, h, col, a = 1) => () => {
    const c = mkCanvas((w + 6) * S, (h + 6) * S), g = ctx2(c), l = g.createLinearGradient(0, 3, 0, h + 3); g.scale(S, S); l.addColorStop(0, rgba(col, a)); l.addColorStop(.45, rgba(col, a)); l.addColorStop(1, rgba(col, 0)); g.lineCap = 'round';
    const line = (style, lw, a, b) => { g.strokeStyle = style; g.lineWidth = lw; g.beginPath(); g.moveTo(w / 2 + 3, a); g.lineTo(w / 2 + 3, b); g.stroke(); };
    line(l, w, 3 + w / 2, h + 3 - w / 2); line('rgba(255,255,255,.85)', w * .42, 3 + w / 2, 3 + h * .42);
    return { frames: [c], fps: 1, px: .5, smooth: true, w: w + 6, h: h + 6, ox: w / 2 + 3, oy: h / 2 + 3 };
  };
  const THIN = { shot_pea: streakShot(2.6, 19, '#6fe6ff'), shot_tracer: streakShot(2, 21, '#ffd75a'), shot_pellet: streakShot(3, 11, '#ffb060'), shot_rail: streakShot(4, 58, '#c4b4ff', .8) };

  // =====================================================================
  // ENEMY BULLETS: flat enamel capsules. White heart, one clean colour, dark edge, a short tail. No haze round them.
  // Shapes the game turns (needle, shard) carry the tail in the picture; round ones also offer `aimed`, a capsule pointing up, for a caller that can turn them.
  // =====================================================================
  function capsule(g, r, nose, tail) { g.beginPath(); g.arc(0, -nose, r, Math.PI, 0); g.lineTo(r, tail * .35); g.quadraticCurveTo(r * .8, tail * .75, 0, tail); g.quadraticCurveTo(-r * .8, tail * .75, -r, tail * .35); g.closePath(); }
  function bullet(type, color) {
    return memo('b' + type + color, () => {
      if (color === '#12b5f5') color = '#48dcff'; // the shared cyan is as bright as sea, ice and sky here: lighter, it stands out on all three
      const r = BULLET_TYPES[type], lite = mixHex(color, '#ffffff', .4), deep = mixHex(color, '#2a0048', .42), edge = mixHex(color, '#12001e', .84);
      const make = (w, h, oy, draw) => { const c = mkCanvas(w * S, h * S), g = ctx2(c); g.scale(S, S); g.translate(w / 2, oy); g.lineJoin = 'round'; draw(g); return { frames: [c], fps: 1, px: .5, smooth: true, w, h, ox: w / 2, oy }; };
      // body in two tones, the shade cut hard on the lower right; path(k) draws the shape at scale k
      const body = (g, path, heart) => {
        path(1); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 5.6; g.stroke(); g.strokeStyle = edge; g.lineWidth = 4.2; g.stroke();
        path(1); g.fillStyle = deep; g.fill(); g.save(); path(1); g.clip(); g.translate(-r * .16, -r * .2); path(1); g.fillStyle = color; g.fill(); g.restore();
        heart(); 
      };
      const pill = (rr, nose, tail) => make(rr * 2 + 8, nose + tail + rr + 9, nose + rr + 4.5, g => body(g, () => capsule(g, rr, nose, tail), () => {
        g.fillStyle = lite; capsule(g, rr * .72, nose, tail * .62); g.fill(); g.fillStyle = '#fff'; capsule(g, rr * .52, nose, tail * .34); g.fill();
      }));
      if (type === 'needle') return pill(r * .72, r * 1.1, r * 2.6);
      if (type === 'shard') return make(r * 2 + 8, r * 3.6 + 9, r * 1.6 + 4.5, g => { const path = () => { g.beginPath(); g.moveTo(0, -r * 1.55); g.lineTo(r * .92, -r * .2); g.lineTo(r * .34, r * .8); g.lineTo(0, r * 2); g.lineTo(-r * .34, r * .8); g.lineTo(-r * .92, -r * .2); g.closePath(); }; body(g, path, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -r * .95); g.lineTo(r * .46, -r * .18); g.lineTo(0, r * .62); g.lineTo(-r * .46, -r * .18); g.fill(); }); });
      const d = r * 2 + 9 + (type === 'star' ? r * .8 : 0);
      const s = make(d, d, d / 2, g => {
        if (type === 'star') { const path = () => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = -TAU / 4 + i * TAU / 8, q = i % 2 ? r * .7 : r * 1.42; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); }; return body(g, path, () => { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r * .56, 0, TAU); g.fill(); }); }
        const path = () => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.closePath(); };
        body(g, path, () => {
          if (type === 'ring') { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r * .74, 0, TAU); g.arc(0, 0, r * .44, 0, TAU, true); g.fill(); g.fillStyle = edge; g.beginPath(); g.arc(0, 0, r * .44, 0, TAU); g.fill(); return; }
          g.fillStyle = lite; g.beginPath(); g.arc(-r * .04, -r * .05, r * .74, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-r * .06, -r * .08, r * .56, 0, TAU); g.fill();
        });
      });
      if (type === 'orb' || type === 'big') s.aimed = pill(r * .94, r * .35, r * 2);
      return s;
    });
  }

  // =====================================================================
  // EXPLOSIONS: volumetric fire, pre-rendered
  // =====================================================================
  const RAMP = [[0, 44, 34, 40], [.22, 92, 42, 36], [.4, 190, 52, 22], [.58, 255, 116, 20], [.74, 255, 188, 52], [.88, 255, 236, 150], [1, 255, 255, 245]];
  const FIRE = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) { const t = i / 255; let k = 0; while (k < RAMP.length - 2 && t > RAMP[k + 1][0]) k++; const a = RAMP[k], b = RAMP[k + 1], u = (t - a[0]) / (b[0] - a[0]); for (let c = 0; c < 3; c++) FIRE[i * 3 + c] = lerp(a[c + 1], b[c + 1], u); }
  function boom(size) {
    return memo('x' + size, () => {
      const d = [44, 90, 190][size], res = [2, 1.25, .8][size], n = [18, 22, 24][size], px = Math.round(d * res), rand = rng(90 + size);
      const lobes = [[0, 0, .6, 0]];
      for (let i = 0; i < 6 + size * 2; i++) { const a = rand() * TAU, q = .14 + rand() * .3; lobes.push([Math.cos(a) * q, Math.sin(a) * q, .26 + rand() * .2, rand() * .2]); }
      const embers = []; for (let i = 0; i < [14, 26, 52][size]; i++) embers.push([rand() * TAU, .45 + rand() * .55, rand(), rand()]);
      const freq = [5, 7, 10][size] / px, frames = onDemand(n, f => {
        const k = f / (n - 1), c = mkCanvas(px, px), g = ctx2(c), img = g.createImageData(px, px), D = img.data;
        const grow = .42 + .58 * (1 - Math.pow(1 - Math.min(1, k * 1.5), 3));
        const drift = k * k * .2; // the smoke rises and leans downwind
        const ls = lobes.map(l => { const t = clamp((k - l[3]) * 3.2); return [l[0] * (.4 + .78 * grow) * (1 + k * .22) + drift * .5, l[1] * (.4 + .78 * grow) * (1 + k * .22) - drift, l[2] * grow * (l[3] ? Math.min(1, t * 1.5) : 1)]; });
        const ringR = .25 + Math.pow(k, .6) * .72, ringA = clamp(1 - k * 2.1) * .85, flash = clamp(1 - k * 5.5);
        const fade = 1 - smooth(.66, 1, k), cool = Math.pow(k, .75);
        for (let y = 0, i = 0; y < px; y++) for (let x = 0; x < px; x++, i += 4) {
          const ux = (x + .5) / px * 2 - 1, uy = (y + .5) / px * 2 - 1, rr = ux * ux + uy * uy;
          if (rr >= 1) continue;
          const rad = Math.sqrt(rr);
          let dens = -1, lit = 0;
          for (let l = 0; l < ls.length; l++) {
            const q = ls[l]; if (!q[2]) continue; const dx = ux - q[0], dy = uy - q[1], e = 1 - (dx * dx + dy * dy) / (q[2] * q[2]);
            if (e > dens) { dens = e; lit = -(dx + dy) / q[2]; }
          }
          let r = 0, gg = 0, b = 0, a = 0;
          if (dens > -.5) {
            const nz = vn(x * freq + size * 9, y * freq + k * 3.2) * .55 + vn(x * freq * 2.4 + 40, y * freq * 2.4 + k * 6) * .3 + vn(x * freq * 5.3 + 80, y * freq * 5.3 - k * 9) * .15;
            const v = dens + (nz - .52) * 1.9 - k * k * .9;
            if (v > 0) {
              const heat = clamp(Math.max(.72 - k * 1.5, v * .75 + .5 - cool * .82 + (nz - .5) * 1.1));
              const idx = (heat * 255 | 0) * 3, smoke = heat < .3 ? 1 : 0;
              r = FIRE[idx]; gg = FIRE[idx + 1]; b = FIRE[idx + 2];
              if (smoke) { const s = lit * 34 + (nz - .5) * 90; r += s; gg += s; b += s * 1.1; }
              a = smooth(0, .55, v) * (heat < .35 ? .34 + heat : 1) * fade;
            }
          }
          // hot glow around the ball
          const glow = Math.max(0, 1 - rad / (grow * .95)) * (1 - k) * .75;
          if (glow > 0) { const na = a + glow * (1 - a); r = (r * a + 255 * glow * (1 - a)) / na; gg = (gg * a + 140 * glow * (1 - a)) / na; b = (b * a + 40 * glow * (1 - a)) / na; a = na; }
          const rd = Math.abs(rad - ringR);
          if (ringA && rd < .07) { const q = (1 - rd / .07) * ringA, na = q + a * (1 - q), m = q / na; r = lerp(r, 255, m); gg = lerp(gg, 232, m); b = lerp(b, 190, m); a = na; }
          if (flash && rad < .8) { const q = clamp((1 - rad / .8) * 1.7) * flash; if (q > 0) { const na = q + a * (1 - q), m = q / na; r = lerp(r, 255, m); gg = lerp(gg, 250 - rad * 90, m); b = lerp(b, 225 - rad * 200, m); a = na; } }
          D[i] = r; D[i + 1] = gg; D[i + 2] = b; D[i + 3] = a * clamp((1 - rad) * 8) * 255;
        }
        g.putImageData(img, 0, 0);
        g.lineCap = 'round';
        for (const e of embers) {
          const t = clamp(k * (1.1 + e[2] * .5)), q = (1 - Math.pow(1 - t, 2.2)) * e[1] * .94, al = clamp((1 - t) * 1.7 - e[3] * .4); if (al <= 0) continue;
          const cx = px / 2 * (1 + Math.cos(e[0]) * q), cy = px / 2 * (1 + Math.sin(e[0]) * q + t * t * .12), len = px * .05 * (1 - t) + 1;
          g.strokeStyle = `rgba(255,${150 + e[3] * 90 | 0},60,${al})`; g.lineWidth = Math.max(1, px * .014);
          g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - Math.cos(e[0]) * len, cy - Math.sin(e[0]) * len); g.stroke();
          g.fillStyle = `rgba(255,250,220,${al})`; g.fillRect(cx - 1, cy - 1, 2, 2);
        }
        if (size && f < 4) { const l = px * (.5 - f * .06), h = px * (.022 - f * .004); for (const [w1, h1] of [[l, h], [h, l * .55]]) { g.fillStyle = `rgba(255,246,214,${.8 - f * .2})`; g.beginPath(); g.ellipse(px / 2, px / 2, w1, h1, 0, 0, TAU); g.fill(); } }
        // a soft flash of light around the first frames
        if (f < 6) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-over'; g.globalAlpha = .75 * (1 - f / 6); g.drawImage(soft('#ffd9a0'), 0, 0, px, px); }
        return c;
      }, { slow: true });
      return { frames, fps: [n / .42, n / .6, n / 1.1][size], px: 1 / res, smooth: true, w: d, h: d, ox: d / 2, oy: d / 2 };
    });
  }

  // =====================================================================
  // LIVE EFFECTS (cached glows only, no blur or filters per frame)
  // =====================================================================
  const orb = color => memo('o' + color, () => {
    const c = mkCanvas(64, 64), g = ctx2(c), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.16, 'rgba(255,255,255,.95)'); r.addColorStop(.3, rgba(color, .95)); r.addColorStop(.55, rgba(color, .34)); r.addColorStop(1, rgba(color, 0));
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c;
  });
  const soft = color => memo('g' + color, () => {
    const c = mkCanvas(64, 64), g = ctx2(c), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, rgba(color, 1)); r.addColorStop(.45, rgba(color, .42)); r.addColorStop(1, rgba(color, 0));
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c;
  });
  function spark(g, x, y, size, color, life, rot = 0) {
    if (life <= 0) return;
    const s = size * (.5 + life * .7), c = Math.cos(rot), n = Math.sin(rot), a = g.globalAlpha;
    g.globalAlpha = a * Math.min(1, life * 1.8);
    g.transform(c, n, -n, c, x, y);
    g.drawImage(orb(color), -s * 2.3, -s * .85, s * 4.6, s * 1.7);
    g.transform(c, -n, n, c, -(c * x + n * y), n * x - c * y);
    g.globalAlpha = a;
  }
  const beamTex = color => memo('bm' + color, () => {
    // cross-section strip and a looping filament strip
    const cs = mkCanvas(4, 128), g = ctx2(cs), l = g.createLinearGradient(0, 0, 0, 128);
    const stops = [[0, rgba(color, 0)], [.18, rgba(color, .22)], [.3, rgba(color, .75)], [.36, 'rgba(30,6,40,.55)'], [.39, color], [.45, mixHex(color, '#ffffff', .65)], [.5, '#ffffff']];
    for (const [k, c] of stops) { l.addColorStop(k, c); if (k < .5) l.addColorStop(1 - k, c); }
    g.fillStyle = l; g.fillRect(0, 0, 4, 128);
    const fl = mkCanvas(256, 64), f = ctx2(fl), rand = rng(17);
    f.lineCap = 'round';
    for (let s = 0; s < 7; s++) {
      const y = 14 + rand() * 36, a1 = 4 + rand() * 9, p1 = rand() * TAU, k1 = 1 + (rand() * 3 | 0), k2 = 3 + (rand() * 5 | 0), p2 = rand() * TAU;
      f.strokeStyle = s < 4 ? 'rgba(255,255,255,.75)' : rgba(mixHex(color, '#ffffff', .25), .9); f.lineWidth = s < 4 ? 1.4 : 3;
      f.beginPath();
      for (let x = 0; x <= 256; x += 4) { const q = x / 256 * TAU; f.lineTo(x, y + Math.sin(q * k1 + p1) * a1 + Math.sin(q * k2 + p2) * a1 * .35); }
      f.stroke();
    }
    return [cs, fl];
  });
  function beam(g, x1, y1, x2, y2, width, color, t) {
    const [cs, fl] = beamTex(color), len = Math.hypot(x2 - x1, y2 - y1), w = width * (1 + .07 * Math.sin(t * 43) + .04 * Math.sin(t * 71));
    g.save(); g.imageSmoothingEnabled = true; g.translate(x1, y1); g.rotate(Math.atan2(y2 - y1, x2 - x1));
    g.drawImage(cs, 0, -w * 1.3, len, w * 2.6);
    for (const [spd, hs, al] of [[260, 1.15, .85], [430, -.85, .65]]) {
      g.globalAlpha = al; const L = 110; let x = ((t * spd) % L + L) % L - L;
      for (; x < len; x += L) { const a = Math.max(0, x), b = Math.min(len, x + L); if (b > a) g.drawImage(fl, (a - x) / L * 256, 0, (b - a) / L * 256, 64, a, -w * hs * .5, b - a, w * hs); }
    }
    g.globalAlpha = 1;
    const o = orb(color), p = 1 + .15 * Math.sin(t * 31);
    // knots of energy race down the beam, two strands twist round it
    for (let d = (t * 520) % 90; d < len; d += 90) g.drawImage(o, d - w * 1.1, -w * .62, w * 2.2, w * 1.24);
    g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, w * .09); g.globalAlpha = .7;
    for (const s of [0, Math.PI]) { g.beginPath(); for (let d = 0; d <= len; d += 9) g.lineTo(d, Math.sin(d * .075 - t * 21 + s) * w * .5); g.stroke(); }
    g.globalAlpha = 1;
    for (let i = 0; i < 6; i++) { const q = (t * 3 + i / 6) % 1, a = i * 2.3 + Math.floor(t * 3 + i / 6); g.drawImage(o, len + Math.cos(a) * q * w * 2.4 - 4, Math.sin(a) * q * w * 2.4 - 4, 8 * (1 - q) + 1, 8 * (1 - q) + 1); }
    g.drawImage(o, -w * 1.2 * p, -w * 1.2 * p, w * 2.4 * p, w * 2.4 * p);
    g.drawImage(o, len - w * 1.5 * p, -w * 1.5 * p, w * 3 * p, w * 3 * p);
    g.restore();
  }
  const trace = (g, p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.stroke(); };
  function bolt(g, pts, color, t) {
    const seed = Math.floor(t * 24), r = rng(seed * 31 + (pts[0] | 0)), path = [pts[0], pts[1]], forks = [];
    for (let i = 2; i < pts.length; i += 2) {
      const ax = pts[i - 2], ay = pts[i - 1], bx = pts[i], by = pts[i + 1], len = Math.hypot(bx - ax, by - ay), n = Math.max(1, len / 14 | 0), nx = -(by - ay) / (len || 1), ny = (bx - ax) / (len || 1);
      for (let j = 1; j <= n; j++) {
        const k = j / n, o = j === n ? 0 : (r() - .5) * 11, x = lerp(ax, bx, k) + nx * o, y = lerp(ay, by, k) + ny * o; path.push(x, y);
        if (r() < .22) forks.push([x, y, x + nx * (r() - .5) * 34, y + ny * (r() - .5) * 34 + 8, x + (r() - .5) * 30, y + (r() - .5) * 30]);
      }
    }
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [w, col, al] of [[11, color, .18], [5.5, color, .5], [3, 'rgba(24,6,44,.75)', 1], [2.2, color, 1], [1, '#fff', 1]]) {
      g.globalAlpha = al; g.strokeStyle = col; g.lineWidth = w; trace(g, path);
      if (w < 6) { g.lineWidth = w * .55; for (const f of forks) trace(g, f); }
    }
    g.globalAlpha = 1; const o = orb(color); g.drawImage(o, pts[pts.length - 2] - 11, pts[pts.length - 1] - 11, 22, 22); g.drawImage(o, pts[0] - 8, pts[1] - 8, 16, 16);
    g.restore();
  }
  function telegraph(g, x1, y1, x2, y2, width, k) {
    const len = Math.hypot(x2 - x1, y2 - y1), h = width / 2;
    g.save(); g.translate(x1, y1); g.rotate(Math.atan2(y2 - y1, x2 - x1));
    g.fillStyle = `rgba(255,40,80,${.2 + .12 * k})`; g.fillRect(0, -h, len, width);
    g.fillStyle = `rgba(255,70,100,${.2 + .25 * k})`; g.fillRect(0, -h * k, len, width * k);
    for (const s of [-1, 1]) { g.fillStyle = 'rgba(30,0,12,.6)'; g.fillRect(0, s * h - 1.5, len, 3); g.fillStyle = `rgba(255,96,120,${.65 + .35 * k})`; g.fillRect(0, s * h - .6, len, 1.2); }
    g.setLineDash([12, 9]); g.lineDashOffset = -k * 160; g.strokeStyle = 'rgba(40,0,14,.7)'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(len, 0); g.stroke();
    g.strokeStyle = '#ffd9df'; g.lineWidth = 1.4; g.stroke(); g.setLineDash([]);
    g.restore();
  }
  function ring(g, x, y, r, color, k) {
    if (k <= 0 || r <= 0) return;
    g.save(); const a = Math.min(1, k * 1.3);
    for (const [dr, w, col, al] of [[-5 * k, 9 * k + 1, color, .2], [-2 * k, 5 * k + 1, color, .45], [0, 3 * k + 1.2, 'rgba(20,6,34,.6)', 1], [0, 2.4 * k + .6, color, 1], [0, 1 * k + .2, '#fff', 1]]) {
      g.globalAlpha = a * al; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(x, y, Math.max(.5, r + dr), 0, TAU); g.stroke();
    }
    g.restore();
  }
  // energy gathering at a muzzle: motes fall in, rings tighten, the core swells and flickers
  function charge(g, x, y, r, color, k, t) {
    const o = orb(color);
    g.save(); g.translate(x, y); g.imageSmoothingEnabled = true;
    g.globalAlpha = .25 + .5 * k; g.drawImage(soft(color), -r * 2.6, -r * 2.6, r * 5.2, r * 5.2);
    g.globalAlpha = 1;
    for (let i = 0; i < 14; i++) {
      const q = (i * .137 + t * (1.2 + k * 1.6)) % 1, a = i * 2.4 + t * 1.7 + q * 1.6, d = r * (.5 + (1 - q) * 3.2), s = (2 + 4 * q) * (.6 + k * .6);
      g.save(); g.rotate(a); g.globalAlpha = q * (.4 + .6 * k); g.drawImage(o, d - s, -s * .4, s * 3.2, s * .8); g.restore();
    }
    g.strokeStyle = color; g.lineCap = 'round';
    for (let i = 0; i < 2; i++) { const rr = r * (2.3 - 1.35 * k) * (1 + i * .35), a = t * (5 - i * 9); g.lineWidth = 2.6 - i; g.globalAlpha = .5 + .5 * k; for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(0, 0, rr, a + j * TAU / 3, a + j * TAU / 3 + 1); g.stroke(); } }
    g.globalAlpha = 1;
    const c = r * (.5 + 1.15 * k) * (1 + .14 * Math.sin(t * 43)); g.drawImage(o, -c * 1.6, -c * 1.6, c * 3.2, c * 3.2);
    if (k > .7) { g.rotate(t * 3); g.globalAlpha = (k - .7) * 3; for (let i = 0; i < 2; i++) { g.drawImage(o, -r * 3, -r * .22, r * 6, r * .44); g.rotate(Math.PI / 2); } }
    g.restore();
  }
  // ground warning: dark underlay and hot edge so it reads on any ground, moving stripes that say where it will land
  function danger(g, m, k, t, hit) {
    g.save(); g.beginPath();
    let ang = 0, cx = 0, cy = 0, len = 0, wid = 0;
    if (m.shape === 'circle') g.arc(m.x, m.y, m.r, 0, TAU);
    else if (m.shape === 'cone') { g.moveTo(m.x, m.y); g.arc(m.x, m.y, m.r, m.ang - m.spread / 2, m.ang + m.spread / 2); g.closePath(); }
    else { ang = Math.atan2(m.y2 - m.y1, m.x2 - m.x1); len = Math.hypot(m.x2 - m.x1, m.y2 - m.y1); wid = m.w; cx = m.x1; cy = m.y1; const nx = -Math.sin(ang) * m.w / 2, ny = Math.cos(ang) * m.w / 2; g.moveTo(m.x1 + nx, m.y1 + ny); g.lineTo(m.x2 + nx, m.y2 + ny); g.lineTo(m.x2 - nx, m.y2 - ny); g.lineTo(m.x1 - nx, m.y1 - ny); g.closePath(); }
    if (hit) { g.fillStyle = 'rgba(255,240,220,.75)'; g.fill(); g.strokeStyle = 'rgba(255,90,40,.6)'; g.lineWidth = 12; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); g.restore(); return; }
    g.fillStyle = `rgba(255,20,60,${.14 + .18 * k})`; g.fill();
    g.strokeStyle = 'rgba(30,0,14,.7)'; g.lineWidth = 6; g.stroke();
    g.strokeStyle = k > .75 && Math.floor(t * 14) % 2 ? '#ffffff' : '#ff3b5e'; g.lineWidth = 2.8; g.stroke();
    g.clip(); g.lineCap = 'butt';
    if (m.shape === 'lane') {
      g.translate(cx, cy); g.rotate(ang); g.lineWidth = 7;
      for (let d = (t * 110) % 34 - 34; d < len + 34; d += 34) { g.strokeStyle = 'rgba(255,190,200,.55)'; g.beginPath(); g.moveTo(d - wid * .28, -wid * .42); g.lineTo(d, 0); g.lineTo(d - wid * .28, wid * .42); g.stroke(); }
      g.fillStyle = 'rgba(255,40,80,.3)'; g.fillRect(0, -wid / 2 * k, len, wid * k);
    } else {
      const R = m.r;
      for (let i = 0; i < 3; i++) { const q = (t * 1.3 + i / 3) % 1; g.strokeStyle = `rgba(255,190,200,${.6 * q})`; g.lineWidth = 3; g.beginPath(); g.arc(m.x, m.y, Math.max(1, R * (m.shape === 'circle' ? 1 - q : q)), 0, TAU); g.stroke(); }
      g.fillStyle = 'rgba(255,40,80,.34)'; g.beginPath(); g.moveTo(m.x, m.y); if (m.shape === 'circle') g.arc(m.x, m.y, R * k, 0, TAU); else g.arc(m.x, m.y, R * k, m.ang - m.spread / 2, m.ang + m.spread / 2); g.fill();
      g.strokeStyle = '#ffd0d8'; g.lineWidth = 2; g.beginPath(); g.arc(m.x, m.y, R * k, m.shape === 'circle' ? 0 : m.ang - m.spread / 2, m.shape === 'circle' ? TAU : m.ang + m.spread / 2); g.stroke();
    }
    g.restore();
  }
  const flameTex = () => memo('flame', () => {
    const c = mkCanvas(48, 128), g = ctx2(c);
    const layer = (w, h, stops) => {
      const l = g.createLinearGradient(0, 0, 0, h); stops.forEach(([k, col]) => l.addColorStop(k, col)); g.fillStyle = l;
      g.beginPath(); g.moveTo(24 - w, 6); g.bezierCurveTo(24 - w * 1.5, h * .35, 24 - w * .3, h * .7, 24, h); g.bezierCurveTo(24 + w * .3, h * .7, 24 + w * 1.5, h * .35, 24 + w, 6); g.quadraticCurveTo(24, -4, 24 - w, 6); g.fill();
    };
    layer(16, 128, [[0, 'rgba(70,160,255,.6)'], [.5, 'rgba(90,100,255,.28)'], [1, 'rgba(90,80,255,0)']]);
    layer(11, 100, [[0, '#bff6ff'], [.35, 'rgba(70,210,255,.95)'], [1, 'rgba(30,120,255,0)']]);
    layer(6, 62, [[0, '#ffffff'], [.6, 'rgba(240,255,255,.9)'], [1, 'rgba(160,240,255,0)']]);
    g.fillStyle = 'rgba(255,255,255,.75)'; for (const y of [28, 44]) { g.beginPath(); g.ellipse(24, y, 3.4, 5, 0, 0, TAU); g.fill(); }
    return c;
  });
  function flame(g, x, y, size, t) {
    const f = .85 + .2 * Math.sin(t * 47 + x) + .1 * Math.sin(t * 83 + x * 3), l = size * 1.55 * f, w = size * .72;
    g.imageSmoothingEnabled = true;
    g.drawImage(flameTex(), x - w / 2, y - 1.5, w, l);
    const f2 = .7 + .3 * Math.sin(t * 29 + x * 2);
    g.drawImage(flameTex(), x - w * .3 + Math.sin(t * 61 + x) * .8, y - 1, w * .6, l * f2);
    for (let i = 0; i < 3; i++) { const q = (t * 4.5 + i / 3 + x * .07) % 1; g.drawImage(orb('#7fe8ff'), x + Math.sin(i * 4 + t * 9) * w * .25 * q - 2.5 * (1 - q), y + q * l * 1.25, 5 * (1 - q) + 1, 5 * (1 - q) + 1); }
    const a = g.globalAlpha; g.globalAlpha = a * .5; g.drawImage(soft('#45c8ff'), x - w * .7, y - w * .6, w * 1.4, w * 1.4); g.globalAlpha = a;
  }
  const bubble = r => memo('sh' + r, () => {
    const d = (r + 8) * 2, c = mkCanvas(d * S, d * S), g = ctx2(c); g.scale(S, S); g.translate(d / 2, d / 2);
    const f = g.createRadialGradient(0, 0, r * .45, 0, 0, r + 6);
    for (const [k, c] of [[0, 'rgba(90,220,255,0)'], [.62, 'rgba(80,210,255,.02)'], [.76, 'rgba(90,215,255,.07)'], [.83, 'rgba(120,230,255,.34)'], [.87, 'rgba(225,252,255,.9)'], [.92, 'rgba(60,170,255,.34)'], [1, 'rgba(60,150,255,0)']]) f.addColorStop(k, c);
    g.fillStyle = f; g.beginPath(); g.arc(0, 0, r + 6, 0, TAU); g.fill();
    const hr = 6.4, dx = hr * Math.sqrt(3), dy = hr * 1.5;
    g.lineWidth = .7;
    for (let j = -Math.ceil(r / dy); j <= r / dy; j++) for (let i = -Math.ceil(r / dx) - 1; i <= r / dx + 1; i++) {
      const cx = i * dx + (j & 1) * dx / 2, cy = j * dy, q = Math.hypot(cx, cy) / r; if (q > 1 || q < .66) continue;
      // bulge the lattice so it wraps a sphere
      const bend = (x, y) => { const m = Math.min(1, Math.hypot(x, y) / r), k = m ? Math.sin(m * 1.45) / Math.sin(1.45) / m : 1; return [x * k, y * k]; };
      g.strokeStyle = `rgba(190,245,255,${.55 * smooth(.66, .98, q)})`; g.beginPath();
      for (let v = 0; v < 7; v++) { const a = v / 6 * TAU + TAU / 12, [px, py] = bend(cx + Math.cos(a) * hr, cy + Math.sin(a) * hr); g[v ? 'lineTo' : 'moveTo'](px, py); }
      g.stroke();
    }
    return c;
  });
  function shield(g, x, y, r, k, t) {
    const q = Math.max(8, Math.round(r / 2) * 2), c = bubble(q), d = (r + 8 * r / q) * 2 * (1 + .025 * Math.sin(t * 7));
    g.save(); g.imageSmoothingEnabled = true;
    // the hex skin turns, and ripples run outwards over it
    g.globalAlpha *= clamp(.3 + .6 * k) * (.9 + .1 * Math.sin(t * 23)); g.translate(x, y); g.rotate(t * .5); g.drawImage(c, -d / 2, -d / 2, d, d); g.rotate(-t * .5);
    const a = g.globalAlpha, w = (t * 1.3) % 1;
    g.strokeStyle = '#d8fbff'; g.globalAlpha = a * (1 - w) * .7; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, r * (.62 + .42 * w), 0, TAU); g.stroke();
    g.globalAlpha = a; g.lineCap = 'round'; g.lineWidth = 1 + 1.6 * k;
    for (let i = 0; i < 3; i++) { const s = t * (1.6 + i * .7) * (i % 2 ? -1 : 1) + i * 2.4; g.beginPath(); g.arc(0, 0, r, s, s + .3 + .45 * k); g.stroke(); }
    g.lineWidth = 2.4; g.beginPath(); g.arc(0, 0, r * .82, TAU * .56 + Math.sin(t) * .12, TAU * .68 + Math.sin(t) * .12); g.stroke();
    g.drawImage(sparkleSmall(), Math.cos(t * 3.1) * r - 6, Math.sin(t * 3.1) * r - 6, 12, 12);
    g.restore();
  }
  const sparkleSmall = () => orb('#8ff3ff');

  // =====================================================================
  // WORLDS: painterly, relief lit terrain with props
  // =====================================================================
  const BW = 512, BH = 960;
  const ramp = stops => { const t = new Float32Array(768), c = stops.map(s => hexRgb(s)); for (let i = 0; i < 256; i++) { const k = i / 255 * (c.length - 1), j = Math.min(c.length - 2, k | 0), m = mixRgb(c[j], c[j + 1], k - j); t.set(m, i * 3); } return t; };
  // periodic fbm: cell = size of the first octave in px (must divide 960)
  function fbm(x, y, cell, oct, seed) {
    let v = 0, a = .5, c = cell, sum = 0;
    for (let o = 0; o < oct; o++) { v += vn(x / c + seed * 17.3 + o * 5.1, y / c, Math.max(1, Math.round(BH / c))) * a; sum += a; a *= .52; c /= 2; }
    return v / sum;
  }
  function field(fn) { const f = new Float32Array(BW * BH); for (let y = 0, i = 0; y < BH; y++) for (let x = 0; x < BW; x++, i++) f[i] = fn(x, y, i); return f; }
  // smooth fields are sampled every `s` px and interpolated (still loops)
  function lo(fn, s = 2) {
    const w = BW / s, h = BH / s, c = new Float32Array((w + 1) * h), f = new Float32Array(BW * BH);
    for (let y = 0; y < h; y++) for (let x = 0; x <= w; x++) c[y * (w + 1) + x] = fn(x * s, y * s);
    for (let y = 0, i = 0; y < BH; y++) {
      const yi = y / s | 0, v = y / s - yi, a = yi * (w + 1), b = ((yi + 1) % h) * (w + 1);
      for (let x = 0; x < BW; x++, i++) { const xi = x / s | 0, u = x / s - xi, p = c[a + xi] + (c[a + xi + 1] - c[a + xi]) * u, q = c[b + xi] + (c[b + xi + 1] - c[b + xi]) * u; f[i] = p + (q - p) * v; }
    }
    return f;
  }
  // cellular noise, periodic in y. Sets cell.f1, cell.f2, cell.id, and offset to nearest point
  function cell(x, y, size) {
    const xi = Math.floor(x / size), yi = Math.floor(y / size), py = Math.round(BH / size);
    let f1 = 1e9, f2 = 1e9, id = 0, ox = 0, oy = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = xi + i, cy = yi + j, wy = ((cy % py) + py) % py, h = ((wy & 255) << 8) | (cx & 255);
      const dx = (cx + .15 + LAT[h] * .7) * size - x, dy = (cy + .15 + LAT[(h + 977) & 65535] * .7) * size - y, d = dx * dx + dy * dy;
      if (d < f1) { f2 = f1; f1 = d; id = h; ox = dx; oy = dy; } else if (d < f2) f2 = d;
    }
    cell.f1 = Math.sqrt(f1); cell.f2 = Math.sqrt(f2); cell.id = id; cell.ox = ox; cell.oy = oy;
    return cell;
  }
  // light a height field (heights in px) into an image
  function paint(height, shade) {
    const c = mkCanvas(BW, BH), g = ctx2(c), img = g.createImageData(BW, BH), D = img.data, out = [0, 0, 0];
    for (let y = 0, i = 0; y < BH; y++) {
      const up = ((y + BH - 2) % BH) * BW, dn = ((y + 2) % BH) * BW, far = ((y + BH - 9) % BH) * BW;
      for (let x = 0; x < BW; x++, i++) {
        const l = x > 1 ? x - 2 : 0, r = x < BW - 2 ? x + 2 : BW - 1;
        const nx = -(height[y * BW + r] - height[y * BW + l]) * .25, ny = -(height[dn + x] - height[up + x]) * .25, len = 1 / Math.sqrt(nx * nx + ny * ny + 1);
        const diff = (nx * LIGHT[0] + ny * LIGHT[1] + LIGHT[2]) * len;
        // ambient: low places are dim; long shadow from higher ground up-left
        const occ = clamp((height[far + Math.max(0, x - 7)] - height[i] - 3) / 14);
        let spec = Math.max(0, (nx * HALF[0] + ny * HALF[1] + HALF[2]) * len); spec *= spec; spec *= spec; spec *= spec; spec *= spec;
        shade(i, x, y, clamp(diff, -.2, 1), occ, spec, out);
        const j = i * 4; D[j] = out[0]; D[j + 1] = out[1]; D[j + 2] = out[2]; D[j + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0); return c;
  }
  // draw something that may cross the top or bottom seam
  const wrapY = (y, r, fn) => { fn(y); if (y - r < 0) fn(y + BH); if (y + r > BH) fn(y - BH); };
  const blob = (g, x, y, r, color, a, ry = r) => wrapY(y, Math.max(r, ry), yy => { g.globalAlpha = a; g.drawImage(soft(color), x - r, yy - ry, r * 2, ry * 2); g.globalAlpha = 1; });
  const silhouette = (frame, color) => memo(frame, () => { const c = mkCanvas(frame.width / 2, frame.height / 2), g = ctx2(c); g.drawImage(frame, 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); return c; });
  // props with long soft shadows, graded towards the place's colour
  function scatter(g, names, o) {
    const rand = rng(o.seed), placed = [];
    const tinted = names.map(n => {
      const s = sprite(n), f = s.frames[0], c = mkCanvas(f.width, f.height), t = ctx2(c); t.drawImage(f, 0, 0);
      t.globalCompositeOperation = 'source-atop'; t.globalAlpha = Math.min(.72, (o.haze || .2) + .34); t.fillStyle = o.tint; t.fillRect(0, 0, c.width, c.height);
      return { s, c, sh: silhouette(f, '#07040f') };
    });
    for (let tries = 0, n = 0; tries < o.count * 8 && n < o.count; tries++) {
      const x = o.edge && rand() < o.edge ? (rand() < .5 ? rand() * 110 : BW - rand() * 110) : rand() * BW, y = rand() * BH, k = (o.min || .5) + rand() * ((o.max || 1.2) - (o.min || .5)), i = rand() * names.length | 0;
      if (placed.some(p => { let dy = Math.abs(p[1] - y); if (dy > BH / 2) dy = BH - dy; return Math.hypot(p[0] - x, dy) < (p[2] + k) * 34; })) continue;
      if (o.where && !o.where(x | 0, y | 0)) continue;
      placed.push([x, y, k]); n++;
      const t = tinted[i], s = t.s, rot = (rand() - .5) * (o.rot === undefined ? 1 : o.rot), w = s.w * k, h = s.h * k;
      wrapY(y, h + 40, yy => {
        if (o.shadow !== 0) for (let j = 1; j <= 6; j++) { g.save(); g.globalAlpha = (o.shadow || .1); g.translate(x + j * 3.4 * k, yy + j * 4.4 * k); g.rotate(rot); g.drawImage(t.sh, -s.ox * k, -s.oy * k, w, h); g.restore(); }
        g.save(); g.translate(x, yy); g.rotate(rot); g.globalAlpha = o.alpha || 1; g.drawImage(t.c, -s.ox * k, -s.oy * k, w, h); g.restore();
      });
    }
    return placed;
  }
  // small lit rubble
  function rubble(g, seed, n, cols, min, max) {
    const rand = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = rand() * BW, y = rand() * BH, r = min + Math.pow(rand(), 2.4) * (max - min), c = cols[rand() * cols.length | 0], a = rand() * TAU, v = 4 + (rand() * 3 | 0), qs = [];
      for (let k = 0; k < v; k++) { const q = r * (.6 + rand() * .6); qs.push(Math.cos(a + k / v * TAU) * q, Math.sin(a + k / v * TAU) * q * .8); }
      wrapY(y, r * 3, yy => {
        const poly = (dx, dy, k) => { g.beginPath(); for (let j = 0; j < qs.length; j += 2) g[j ? 'lineTo' : 'moveTo'](x + dx + qs[j] * k, yy + dy + qs[j + 1] * k); g.closePath(); g.fill(); };
        g.fillStyle = 'rgba(8,4,16,.34)'; poly(r * .55, r * .75, 1.05);
        g.fillStyle = mixHex(c, '#10081a', .3); poly(0, 0, 1);
        g.fillStyle = c; poly(-r * .14, -r * .18, .72);
        g.fillStyle = mixHex(c, '#ffe9c8', .25); poly(-r * .3, -r * .36, .3);
      });
    }
  }
  const mix3 = (o, r, g, b, t) => { o[0] += (r - o[0]) * t; o[1] += (g - o[1]) * t; o[2] += (b - o[2]) * t; };
  const fromRamp = (o, rp, v) => { const i = (v <= 0 ? 0 : v >= 1 ? 255 : v * 255 | 0) * 3; o[0] = rp[i]; o[1] = rp[i + 1]; o[2] = rp[i + 2]; };
  // key light warm, shadow cool
  const lit = (o, diff, occ, k = 1) => { const l = .42 + diff * .98 * k - occ * .34; o[0] *= l * 1.03; o[1] *= l; o[2] *= l * .95 + .06; };

  const SCENES = [
    // 0 scrapyard: packed oily earth, puddles, ruts, heaps of junk
    (i, T, M) => {
      const rp = ramp(['#2a2431', '#44353b', '#5e4a47', '#7a604f', '#957a60']);
      const wet = lo((x, y) => fbm(x, y, 160, 3, 3));
      const h = field((x, y, i) => { const n = fbm(x, y, 120, 5, 1); const rut = Math.max(0, 1 - Math.abs(Math.abs(x - 210 - Math.sin(y / BH * TAU) * 60) - 34) / 11); return wet[i] > .6 ? 20 : n * 52 - rut * 6 + vn(x / 3, y / 3, 320) * 1.6; });
      const c = paint(h, (i, x, y, diff, occ, spec, o) => {
        fromRamp(o, rp, (h[i] - 8) / 36 + (vn(x / 40, y / 40, 24) - .5) * .5 + (LAT[(y * 977 + x * 131) & 65535] - .5) * .12);
        lit(o, diff, occ);
        const w = smooth(.585, .62, wet[i]);
        if (w) {
          const sky = fbm(x + 30, y, 96, 4, 9);
          mix3(o, 22 + sky * 40, 30 + sky * 55, 50 + sky * 75, w * .93);
          const s = smooth(.66, .78, fbm(x, y * 3, 48, 3, 12)); mix3(o, 140, 168, 190, s * w * .5);
          mix3(o, 120, 90, 120, w * smooth(.55, .7, vn(x / 22, y / 14, 68)) * .25);
        } else { const rim = clamp(1 - Math.abs(wet[i] - .575) * 70); mix3(o, 26, 20, 28, rim * .5); }
      });
      { const r = rng(211); for (let n = 0; n < 900 && M.ripples.length < 14; n++) { const x = r() * BW | 0, y = r() * BH | 0; if (wet[y * BW + x] > .65) M.ripples.push([x, y]); } }
      const g = ctx2(c);
      rubble(g, 21, 900, ['#8d7a66', '#6a5c55', '#9a6a48', '#7d828c', '#5b4d52'], 1, 7);
      scatter(g, T.props, { seed: 5, count: 24, tint: '#5e4a47', haze: .3, min: .55, max: 1.25, rot: 1.6, edge: .55, shadow: .1 });
      rubble(g, 22, 130, ['#b08a5a', '#8a93a4', '#a85f42'], 1, 4);
      return c;
    },
    // 1 harbour: deep water with lit swell, foam, caustics and timber piers
    (i, T, M) => {
      const h = lo((x, y) => fbm(x + fbm(x, y, 120, 2, 5) * 50, y * 2 % BH, 48, 4, 2) * 17 + fbm(x, y, 160, 3, 8) * 14);
      const depth = lo((x, y) => fbm(x, y, 320, 3, 4));
      const rp = ramp(['#081b36', '#0d2d4f', '#124566', '#1b6079', '#2a7d8a']);
      const c = paint(h, (i, x, y, diff, occ, spec, o) => {
        fromRamp(o, rp, (depth[i] - .3) * 1.9);
        const l = .62 + diff * .66; o[0] *= l; o[1] *= l; o[2] *= l;
        const s = Math.max(0, spec - .2); mix3(o, 170, 225, 235, Math.min(.7, s * s * 1.4));
        const cw = cell(x + h[i] * 2.4, y + h[i] * 1.7, 40), e = cw.f2 - cw.f1;
        if (e < 5) mix3(o, 70, 170, 170, (1 - e / 5) * .28 * smooth(.45, .75, depth[i]));
        const foam = h[i] > 17 ? fbm(x, y * 2 % BH, 24, 3, 14) : 0;
        if (foam > .7) mix3(o, 190, 225, 228, (foam - .7) * 2.2);
      });
      const g = ctx2(c);
      // timber piers reaching in from both banks
      const rand = rng(33);
      const plank = (x, y, w, ph) => {
        g.fillStyle = 'rgba(3,10,24,.42)'; g.fillRect(x + 14, y + 18, w, ph);
        g.fillStyle = '#2b2230'; g.fillRect(x, y, w, ph + 6);
        for (let px = 0; px < w; px += 13) {
          const v = rand(); g.fillStyle = mixHex('#5a4638', '#86684c', v); g.fillRect(x + px, y, 12, ph);
          g.fillStyle = 'rgba(255,226,180,.18)'; g.fillRect(x + px, y, 2, ph);
          g.fillStyle = 'rgba(20,12,20,.3)'; for (let k = 0; k < 4; k++) g.fillRect(x + px + 2 + rand() * 8, y + rand() * ph, 1, 6 + rand() * 14);
          g.fillStyle = '#2a2028'; g.fillRect(x + px + 5, y + 4, 2, 2); g.fillRect(x + px + 5, y + ph - 6, 2, 2);
        }
        g.fillStyle = '#9aa3ae'; g.fillRect(x, y - 2, w, 3);
        for (let px = 6; px < w; px += 44) { blob(g, x + px, y + ph + 8, 12, '#04101f', .7); g.fillStyle = '#39414e'; g.beginPath(); g.arc(x + px, y + 1, 5, 0, TAU); g.fill(); g.fillStyle = '#8d97a6'; g.beginPath(); g.arc(x + px - 1, y, 2.6, 0, TAU); g.fill(); }
        for (let k = 0; k < 40; k++) blob(g, x + rand() * w, y + ph + 7 + rand() * 6, 2 + rand() * 6, '#cfeef0', .3);
      };
      M.piers = [[-8, 130, 150, 58], [392, 430, 130, 74], [-8, 700, 100, 46]]; for (const q of M.piers) plank(...q);
      scatter(g, ['prop_crates'], { seed: 6, count: 6, tint: '#2a4a62', min: .5, max: .7, rot: .6, where: (x, y) => (x < 120 && y > 135 && y < 175) || (x > 400 && y > 440 && y < 490), shadow: .08 });
      return c;
    },
    // 2 rust canyon: terraced strata, deep gorge
    (i, T, M) => {
      const gorge = lo((x, y) => { const cx = 256 + Math.sin(y / BH * TAU) * 110 + Math.sin(y / BH * TAU * 3 + 1) * 40 + (fbm(x, y, 80, 4, 6) - .5) * 190; return smooth(26, 105, Math.abs(x - cx)); });
      const raw = lo((x, y) => fbm(x + fbm(x, y, 96, 3, 9) * 70, y, 192, 5, 2) * 1.5 * gorge[y * BW + Math.min(x, BW - 1)] + gorge[y * BW + Math.min(x, BW - 1)] * .25 - .3);
      const h = field((x, y, i) => { const v = raw[i] * 9, f = v - Math.floor(v); return (Math.floor(v) + smooth(.62, 1, f)) * 8 + vn(x / 5, y / 5, 192) * 2.2; });
      const rp = ramp(['#2e1228', '#5a2334', '#82373a', '#a24e3a', '#b96c43', '#c98a55', '#d6a16a']);
      const c = paint(h, (i, x, y, diff, occ, spec, o) => {
        const lv = h[i] / 8, band = vn(lv * 2.3 + (vn(x / 30, y / 30, 32) * .5), 3);
        fromRamp(o, rp, clamp(raw[i] * .98 + .12) + (band - .5) * .28 + (vn(x / 2.5, y / 6, 160) - .5) * .09);
        lit(o, diff, occ * 1.3, .96);
        const d = smooth(.45, .05, gorge[i]); if (d) mix3(o, 28, 10, 34, d * .7);
        if (gorge[i] < .02) { const r = smooth(.55, .8, fbm(x, y, 40, 3, 20)); mix3(o, 54, 130, 130, r * .55 + .15); }
      });
      M.flow = { kind: 'murk', speed: 46, sway: 3, mask: (x, y) => smooth(.09, .0, gorge[y * BW + x]) };
      const g = ctx2(c);
      rubble(g, 41, 700, ['#a85a40', '#c0794c', '#7c3a38', '#d09560'], 1, 6);
      scatter(g, T.props, { seed: 12, count: 34, tint: '#8a3c38', haze: .22, min: .35, max: .9, rot: .8, shadow: .11, where: (x, y) => gorge[y * BW + x] > .8 });
      return c;
    },
    // 3 glass forest: clustered canopy over dark ground, winding glassy stream
    (i, T, M) => {
      const stream = (x, y) => 250 + Math.sin(y / BH * TAU * 2) * 90 + Math.sin(y / BH * TAU * 5 + 2) * 26 + (vn(9, y / 24, 40) - .5) * 30;
      const h = lo((x, y) => { const d = Math.abs(x - stream(x, y)); return d < 30 ? 0 : fbm(x, y, 80, 5, 3) * 30 + smooth(30, 60, d) * 8; });
      const rp = ramp(['#081c25', '#0f2f34', '#17433c', '#24573f', '#376b44']);
      const c = paint(h, (i, x, y, diff, occ, spec, o) => {
        fromRamp(o, rp, fbm(x, y, 48, 3, 7) * 1.6 - .35); lit(o, diff, occ);
        const d = Math.abs(x - stream(x, y));
        if (d < 34) { const k = smooth(34, 26, d), f = fbm(x, y * 2 % BH, 40, 4, 11); mix3(o, 14 + f * 30, 60 + f * 90, 78 + f * 90, k); const gl = smooth(.67, .8, fbm(x * 2, y, 20, 3, 13)); mix3(o, 180, 240, 235, gl * k * .65); mix3(o, 150, 220, 205, clamp(1 - Math.abs(d - 26) / 3) * .4); }
      });
      const g = ctx2(c), rand = rng(52);
      // lit tree crowns built from leaf clusters
      const crowns = [['#10332f', '#1c5440', '#3f7f4a'], ['#0d2b34', '#17494a', '#2f7468'], ['#1a3a2a', '#2f5c38', '#678c45'], ['#231f3c', '#45325c', '#8a5a80']].map((c, k) => {
        const cv = mkCanvas(96, 96), t = ctx2(cv), r = rng(60 + k);
        for (let layer = 0; layer < 3; layer++) for (let j = 0; j < [34, 26, 18][layer]; j++) {
          const a = r() * TAU, q = Math.sqrt(r()) * [34, 25, 15][layer], x = 48 - layer * 4 + Math.cos(a) * q, y = 48 - layer * 5 + Math.sin(a) * q, s = 5 + r() * 6;
          t.fillStyle = mixHex(c[layer], r() < .5 ? '#04121a' : c[2], r() * .25); t.beginPath();
          for (let v = 0; v < 6; v++) { const b = a + v / 6 * TAU; t.lineTo(x + Math.cos(b) * s * (v % 2 ? .55 : 1), y + Math.sin(b) * s * (v % 2 ? .55 : 1)); } t.fill();
        }
        return cv;
      });
      M.flow = { kind: 'water', speed: 70, sway: 2, mask: (x, y) => smooth(31, 22, Math.abs(x - stream(x, y))) };
      for (let n = 0; n < 620; n++) {
        const x = rand() * BW, y = rand() * BH, k = .35 + rand() * .65;
        if (Math.abs(x - stream(x, y)) < 30 + k * 30 || vn(x / 80, y / 80, 12) < .36) continue;
        const cr = crowns[rand() < .08 ? 3 : rand() * 3 | 0], s = 96 * k;
        blob(g, x + 14 * k, y + 18 * k, 44 * k, '#02080c', .72);
        // some crowns stay loose so they can sway in the wind
        if (n % 5 === 0 && k > .5) { const a = mkCanvas(s * 2, s * 2), q = ctx2(a); if (canFilter()) q.filter = 'brightness(1.08) saturate(.95)'; q.drawImage(cr, 0, 0, s * 2, s * 2); M.crowns.push({ x, y, s: s / 2 + 14, ph: rand(), art: { c: a, w: s, h: s, rough: true } }); }
        else wrapY(y, s / 2, yy => g.drawImage(cr, x - s / 2, yy - s / 2, s, s));
      }
      scatter(g, ['prop_fern'], { seed: 14, count: 16, tint: '#17433c', min: .5, max: .9, rot: 3, where: (x, y) => { const d = Math.abs(x - stream(x, y)); return d > 34 && d < 70; }, shadow: .06 });
      for (let n = 0; n < 90; n++) { const x = rand() * BW, y = rand() * BH; blob(g, x, y, 2 + rand() * 4, rand() < .5 ? '#ff8fc0' : '#8ffff0', .55); }
      return c;
    },
    // 4 frozen relay: wind carved snow, blue ice with fractures, glitter
    (i, T, M) => {
      const lake = lo((x, y) => fbm(x, y, 240, 4, 8));
      const h = lo((x, y) => { const q = lake[y * BW + Math.min(x, BW - 1)]; return q > .56 ? 8 : 10 + Math.pow(1 - Math.abs(fbm(x, y, 120, 3, 3) * 2 - 1), 2) * 18 + fbm(x * 2, y, 96, 3, 5) * 16 + (.56 - q) * 20; });
      const rp = ramp(['#547aa6', '#779cbf', '#9ab9d2', '#bdd2e1', '#d3e1e9']);
      const grain = lo((x, y) => fbm(x, y, 60, 3, 6));
      const c = paint(h, (i, x, y, diff, occ, spec, o) => {
        fromRamp(o, rp, diff * 1.05 - .12 - occ * .5 + (grain[i] - .5) * .5);
        if (diff > .6) mix3(o, 232, 226, 222, (diff - .6) * .7);
        const k = smooth(.548, .575, lake[i]);
        if (k) {
          const f = fbm(x, y, 80, 4, 15); mix3(o, 36 + f * 60, 84 + f * 100, 130 + f * 100, k);
          const w = cell(x + f * 30, y + f * 30, 60), e = w.f2 - w.f1;
          if (e < 2.4) mix3(o, 196, 232, 244, k * (1 - e / 2.4) * .75 * smooth(.35, .65, f));
          const w2 = cell(x + f * 14, y, 20); if (w2.f2 - w2.f1 < 1.2 && f > .55) mix3(o, 160, 214, 236, k * .25);
          const sh = smooth(.55, .75, fbm(x * 1.6, y, 96, 2, 17)); mix3(o, 214, 236, 250, sh * k * .28);
        }
        const q = LAT[(y * 7919 + x * 193) & 65535]; if (q > .9965 && !k) { o[0] = o[1] = o[2] = 255; }
      });
      M.flow = { kind: 'ice', speed: 14, sway: 26, mask: (x, y) => smooth(.57, .62, lake[y * BW + x]) * .4 };
      { const r = rng(212); for (let n = 0; n < 400 && M.spots.length < 7; n++) { const x = 30 + r() * 450 | 0, y = M.spots.length * 137 + r() * 90 | 0; if (lake[y % BH * BW + x] < .54) M.spots.push([x, y % BH]); } }
      const g = ctx2(c);
      scatter(g, T.props, { seed: 18, count: 26, tint: '#8fb0cc', haze: .24, min: .45, max: 1, rot: .9, edge: .45, shadow: .07 });
      const rand = rng(19); for (let n = 0; n < 130; n++) { const x = rand() * BW, y = rand() * BH; wrapY(y, 4, yy => { g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x - 3, yy, 7, 1); g.fillRect(x, yy - 3, 1, 7); }); }
      return c;
    },
    // 5 magma foundry: black basalt plates, glowing cracks, a lava river, iron works
    (i, T, M) => {
      const river = (x, y) => 150 + Math.sin(y / BH * TAU + 2) * 80 + Math.sin(y / BH * TAU * 4) * 24;
      const flow = lo((x, y) => smooth(62, 30, Math.abs(x - river(x, y) + (fbm(x, y, 60, 4, 4) - .5) * 90)));
      const crack = new Float32Array(BW * BH);
      const h = field((x, y, i) => { const w = fbm(x, y, 40, 2, 6) * 26, c = cell(x + w, y + w, 80), e = c.f2 - c.f1; crack[i] = e; return flow[i] > .5 ? 0 : Math.min(14, e * 1.3) + fbm(x, y, 48, 4, 2) * 16 + LAT[c.id] * 5; });
      const heat = lo((x, y) => fbm(x, y, 120, 3, 9), 4);
      const rp = ramp(['#160f19', '#251a24', '#372730', '#48343a', '#5a4444']);
      const c = paint(h, (i, x, y, diff, occ, spec, o) => {
        fromRamp(o, rp, h[i] / 30 + (vn(x / 3, y / 3, 320) - .5) * .25); lit(o, diff, occ);
        const hot = heat[i];
        const e = crack[i] / (1 + smooth(.4, .7, hot) * 3);
        if (e < 5) mix3(o, 120, 30, 18, (1 - e / 5) * .7 * smooth(.3, .6, hot));
        if (e < 1.3 && hot > .42) mix3(o, 255, 130, 34, smooth(.42, .56, hot) * .95);
        const f = flow[i];
        if (f > 0) {
          mix3(o, 110, 26, 16, smooth(0, .4, f));
          if (f > .35) {
            const sw = fbm(x + fbm(x, y, 60, 2, 21) * 90, y, 48, 3, 22), k = smooth(.35, .6, f);
            const crust = smooth(.52, .62, sw);
            mix3(o, lerp(232, 70, crust), lerp(88 + (1 - sw) * 80, 22, crust), lerp(20, 24, crust), k);
            if (sw < .38) mix3(o, 255, 206, 90, k * (.38 - sw) * 5);
          }
        }
      });
      M.river = y => river(0, y);
      M.flow = { kind: 'lava', speed: 30, sway: 5, mask: (x, y) => smooth(.42, .7, flow[y * BW + x]) };
      { const r = rng(215); for (let n = 0; n < 6000 && M.hot.length < 16; n++) { const x = r() * BW | 0, y = r() * BH | 0, q = y * BW + x; if (heat[q] > .5 && flow[q] < .2 && crack[q] < 2 && !M.hot.some(h => Math.hypot(h[0] - x, h[1] - y) < 90)) M.hot.push([x, y]); } }
      const g = ctx2(c), rand = rng(61);
      for (let y = 0; y < BH; y += 40) { const x = river(0, y); blob(g, x, y, 130, '#ff5a14', .14); }
      // riveted iron walkways across the flow
      for (const [y, x0, w] of [[240, 0, 340], [660, 20, 300]]) {
        g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x0 + 16, y + 22, w, 38);
        g.fillStyle = '#2d2630'; g.fillRect(x0, y, w, 38);
        g.fillStyle = '#6b5a62'; g.fillRect(x0, y, w, 4); g.fillStyle = '#16121a'; g.fillRect(x0, y + 34, w, 4);
        for (let x = x0 + 6; x < x0 + w - 8; x += 11) { g.fillStyle = '#17121c'; g.fillRect(x, y + 8, 6, 22); g.fillStyle = 'rgba(255,120,40,.3)'; g.fillRect(x, y + 27, 6, 3); }
        for (let x = x0 + 3; x < x0 + w; x += 22) { g.fillStyle = '#a89098'; g.fillRect(x, y + 4, 2, 2); g.fillRect(x, y + 31, 2, 2); }
      }
      scatter(g, T.props, { seed: 24, count: 16, tint: '#33232c', haze: .28, min: .6, max: 1.15, rot: .5, edge: .5, shadow: .12, where: (x, y) => x > river(x, y) + 90 });
      rubble(g, 62, 260, ['#3f3038', '#5a4244', '#2b2028'], 1, 5);
      for (let n = 0; n < 160; n++) { const y = rand() * BH, x = river(0, y) + (rand() - .5) * 200; blob(g, x, y, 1.5 + rand() * 2.5, '#ffb347', .8); }
      return c;
    },
    // 6 cloud citadel: layered volumetric cloud over a far blue land
    (i, T, M) => {
      const g0 = ramp(['#31549a', '#3f6fb4', '#5389c6', '#6d9ecf']);
      const far = lo((x, y) => fbm(x, y, 240, 5, 2));
      const d1 = lo((x, y) => fbm(x + fbm(x, y, 80, 3, 30) * 60, y, 192, 6, 4));
      const d2 = lo((x, y) => fbm(x + fbm(x, y, 60, 3, 31) * 40, y, 160, 6, 12));
      const c = paint(far, (i, x, y, diff, occ, spec, o) => {
        fromRamp(o, g0, (far[i] - .3) * 2.1);
        if (far[i] > .55) { const k = smooth(.55, .57, far[i]); mix3(o, 92 + vn(x / 18, y / 12, 80) * 30, 130 + vn(x / 8, y / 8, 120) * 26, 160, k * .55); }
        for (let layer = 0; layer < 2; layer++) {
          const d = layer ? d2 : d1, t = layer ? .56 : .48, v = d[i];
          const sh = d[((y + BH - (layer ? 30 : 46)) % BH) * BW + Math.max(0, x - (layer ? 22 : 34))];
          if (sh > t) mix3(o, 40, 66, 128, smooth(t, t + .14, sh) * (layer ? .3 : .22));
          if (v > t - .02) {
            const a = smooth(t - .02, t + .1, v);
            const up = d[((y + BH - 9) % BH) * BW + Math.max(0, x - 7)], light = clamp(.55 + (v - up) * 7.5);
            const thick = smooth(t, t + .25, v);
            mix3(o, lerp(132, 240, light) + thick * 8, lerp(160, 236, light) + thick * 10, lerp(212, 242, light) + thick * 8, a * (layer ? .93 : .72));
          }
        }
      });
      const g = ctx2(c);
      M.spots = scatter(g, ['prop_tower'], { seed: 26, count: 8, tint: '#6f8cc4', haze: .38, min: .7, max: 1.3, rot: .1, shadow: .08 });
      return c;
    },
    // 7 dead orbit: nebula, stars, a cratered moon and drifting wreckage
    (i, T, M) => {
      const a = lo((x, y) => fbm(x + fbm(x, y, 120, 4, 1) * 140, y, 320, 6, 2));
      const b = lo((x, y) => fbm(x + fbm(x, y, 160, 4, 3) * 110, y, 240, 6, 7));
      const lanes = lo((x, y) => fbm(x + fbm(x, y, 80, 3, 5) * 110, y, 160, 5, 11));
      const c = paint(a, (i, x, y, diff, occ, spec, o) => {
        o[0] = 6; o[1] = 8; o[2] = 22;
        const p = smooth(.42, .82, a[i]), q = smooth(.5, .85, b[i]);
        mix3(o, 74, 36, 112, p * .85); mix3(o, 16, 96, 116, q * .7); mix3(o, 186, 96, 120, p * p * p * smooth(.45, .7, b[i]) * .75);
        const dust = smooth(.5, .72, lanes[i]); mix3(o, 6, 5, 16, dust * .65);
        const s = LAT[(y * 6151 + x * 3079) & 65535]; if (s > .9972) mix3(o, 225, 235, 255, (s - .9972) * 340 * (1 - dust * .7));
      });
      const g = ctx2(c), rand = rng(71);
      for (let n = 0; n < 34; n++) { const x = rand() * BW, y = rand() * BH, r = 3 + rand() * 9, col = ['#9fd8ff', '#ffd7a8', '#e2b8ff'][n % 3]; blob(g, x, y, r, col, .65); wrapY(y, r, yy => { g.fillStyle = '#fff'; g.fillRect(x - 1, yy - 1, 2, 2); if (n % 4 === 0) { g.fillStyle = 'rgba(220,240,255,.45)'; g.fillRect(x - r, yy, r * 2, 1); g.fillRect(x, yy - r, 1, r * 2); } }); }
      // moon
      const mr = 96, mc = mkCanvas(mr * 2, mr * 2), mg = ctx2(mc), img = mg.createImageData(mr * 2, mr * 2), D = img.data;
      for (let y = 0, j = 0; y < mr * 2; y++) for (let x = 0; x < mr * 2; x++, j += 4) {
        const ux = (x + .5 - mr) / mr, uy = (y + .5 - mr) / mr, rr = ux * ux + uy * uy; if (rr > 1) continue;
        const z = Math.sqrt(1 - rr), k = cell(x, y, 30), cr = k.f1 / (6 + LAT[k.id] * 9), crater = cr < 1 ? -(1 - cr) * (k.ox + k.oy) / (k.f1 + 1) * .25 : 0;
        const n = vn(x / 16, y / 16) * .6 + vn(x / 5, y / 5) * .4, l = clamp(-ux * .62 - uy * .5 + z * .45 + crater) * (.6 + n * .65), rim = Math.pow(1 - z, 3);
        D[j] = 12 + l * 128 + rim * 40; D[j + 1] = 12 + l * 112 + rim * 80; D[j + 2] = 28 + l * 138 + rim * 130; D[j + 3] = clamp((1 - Math.sqrt(rr)) * mr) * 255;
      }
      mg.putImageData(img, 0, 0); M.moon = { x: 420, y: 470, art: { c: mc, w: mr * 1.5, h: mr * 1.5 } };
      rubble(g, 72, 170, ['#5f5870', '#7a7088', '#453f56'], 1, 6);
      return c;
    },
    // 8 the hive: warped wax comb with glowing cells and veins
    (i, T, M) => {
      const R3 = Math.sqrt(3), cw = 64, chh = 48; // hex lattice that repeats every 960 px
      const warpx = lo((x, y) => fbm(x, y, 96, 3, 3), 4), warpy = lo((x, y) => fbm(x, y, 96, 3, 4), 4);
      const kind = new Float32Array(BW * BH), edge = new Float32Array(BW * BH), rad = new Float32Array(BW * BH);
      const h = field((x, y, i) => {
        const wx = x + (warpx[i] - .5) * 46, wy = y + (warpy[i] - .5) * 46;
        let best = 1e9, bx = 0, by = 0, bi = 0, bj = 0;
        const row = Math.round(wy / chh);
        for (let j = row - 1; j <= row + 1; j++) { const off = (j & 1) * cw / 2, col = Math.round((wx - off) / cw); const dx = wx - (col * cw + off), dy = wy - j * chh, d = dx * dx + dy * dy * 1.0; if (d < best) { best = d; bx = dx; by = dy; bi = col; bj = ((j % 20) + 20) % 20; } }
        const hx = Math.max(Math.abs(bx), Math.abs(bx) * .5 + Math.abs(by) * R3 / 2 * (cw / 2 / (chh * R3 / 2 * .667)) * .75);
        const e = cw / 2 - hx, k = LAT[((bj * 271 + bi * 13) & 65535)];
        kind[i] = k; edge[i] = e; rad[i] = Math.sqrt(best);
        const wall = e < 6 ? 14 * smooth(-1, 5, 6 - e) + 4 : 4;
        return wall + (k > .72 && e > 5 ? Math.sqrt(Math.max(0, 1 - best / 620)) * 15 : 0) + fbm(x, y, 32, 3, 8) * 5;
      });
      const rp = ramp(['#1a0a1c', '#38142e', '#5c2636', '#7c3c36', '#9c5c3a']);
      const c = paint(h, (i, x, y, diff, occ, spec, o) => {
        const e = edge[i], k = kind[i];
        fromRamp(o, rp, (e < 6 ? .78 : .22 + e * .008) + (vn(x / 30, y / 30, 32) - .5) * .5); lit(o, diff, occ);
        if (e > 6 && k < .24) { const g = smooth(26, 2, rad[i]); mix3(o, 236, 150, 44, g * .8); mix3(o, 255, 224, 140, g * g * g * .7); }
        if (e > 6 && k > .72) { mix3(o, 176, 120, 108, .35); mix3(o, 160, 230, 90, smooth(18, 0, rad[i]) * .35); }
        const s = Math.max(0, spec - .35); mix3(o, 255, 208, 190, Math.min(.5, s * .9));
        const deep = smooth(.46, .72, warpx[i] * .5 + vn(x / 80, y / 80, 12) * .5); mix3(o, 16, 4, 20, deep * .72);
      });
      const g = ctx2(c), rand = rng(81);
      for (let v = 0; v < 7; v++) {
        let x = rand() * BW; const y0 = rand() * BH, pts = [];
        for (let k = 0; k < 24; k++) { pts.push(x, y0 + k * 13); x += (rand() - .5) * 30; }
        M.veins.push({ y0, pts });
        wrapY(y0 + 156, 180, yy => { const d = yy - y0 - 156; for (const [w, col, dx] of [[13, 'rgba(10,0,12,.4)', 5], [9, '#571c36', 0], [3.4, '#94404e', -1.6], [1, 'rgba(255,190,190,.45)', -2.6]]) { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); for (let k = 0; k < pts.length; k += 2) g.lineTo(pts[k] + dx, pts[k + 1] + d + dx); g.stroke(); } });
      }
      { const r = rng(32), hole = (x, y, w, h) => wrapY(y, h + 4, yy => { for (const [dx, dy, k, col] of [[0, 0, 1.14, '#8a4a34'], [0, 0, 1, '#2c0f22'], [w * .06, h * .1, .84, '#6a3020']]) { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU, q = k * (1 + .13 * Math.sin(a * 3 + x)); g.lineTo(x + dx + Math.cos(a) * w * q, yy + dy + Math.sin(a) * h * q); } g.fill(); } g.strokeStyle = 'rgba(214,140,84,.4)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, yy + h * .1, w * .6, h * .55, 0, 3.4, 4.5); g.stroke(); }); for (let n = 0; n < 9; n++) hole(n % 2 ? 20 + r() * 110 : 390 + r() * 100, n * 106 + r() * 40, 22 + r() * 26, 14 + r() * 16); }
      { const r = rng(213), found = []; for (let n = 0; n < 4000 && found.length < 40; n++) { const x = r() * BW | 0, y = r() * BH | 0, q = y * BW + x; if (rad[q] < 7 && (kind[q] < .24 || kind[q] > .86) && edge[q] > 8 && !found.some(f => Math.hypot(f[0] - x, f[1] - y) < 46)) found.push([x, y]); } M.cells = found; }
      { const r = rng(214); for (let n = 0; n < 12; n++) M.spots.push([n % 2 ? 20 + r() * 110 : 390 + r() * 100, n * 80 + r() * 40, .7 + r() * .6]); }
      for (let n = 0; n < 40; n++) blob(g, rand() * BW, rand() * BH, 10 + rand() * 26, n % 3 ? '#ff9a30' : '#a4ff3d', .12);
      return c;
    },
    // 9 render core: a circuit city, blocks with lit windows and light traces
    (i, T, M) => {
      const G = 64, tower = new Float32Array(BW * BH), win = new Float32Array(BW * BH);
      const h = field((x, y, i) => {
        const gx = x / G | 0, gy = y / G | 0, k = LAT[(gy * 311 + gx * 17 + 5) & 65535];
        const ux = x - gx * G, uy = y - gy * G, m = 7 + (k * 97 % 1) * 9, e = Math.min(ux - m, uy - m, G - m - ux, G - m - uy);
        if (e <= 0 || k < .2) { tower[i] = 0; return fbm(x, y, 40, 2, 2) * 2; }
        let z = 8 + k * 22; if (e > 9 && k > .55) z += 9; tower[i] = k;
        if (z && e > 3 && (ux % 7 < 3) && (uy % 9 < 3) && LAT[(y / 9 * 77 + x / 7 | 0) & 65535] > .72) win[i] = 1;
        return z + Math.min(3, e) * 1.4;
      });
      const c = paint(h, (i, x, y, diff, occ, spec, o) => {
        const k = tower[i];
        if (!k) { o[0] = 9; o[1] = 12; o[2] = 30; if (x % 16 === 0 || y % 16 === 0) mix3(o, 36, 60, 130, .4); }
        else { const t = k * 89 % 1; o[0] = 26 + t * 22; o[1] = 36 + t * 24; o[2] = 76 + t * 40; }
        lit(o, diff, occ * 1.4, .9);
        if (win[i]) { if (k * 53 % 1 > .5) mix3(o, 96, 216, 255, .75); else mix3(o, 255, 176, 96, .65); }
      });
      const g = ctx2(c), rand = rng(91);
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (let n = 0; n < 24; n++) {
        const col = ['#35d8ff', '#35d8ff', '#ffb347', '#ff5fb8'][n % 4];
        let x = (rand() * 8 | 0) * G + 2, y = (rand() * 15 | 0) * G + 2; const pts = [x, y];
        for (let k = 0; k < 4; k++) { if (k % 2) x = clamp(x + ((rand() * 5 | 0) - 2) * G, 2, BW - 2); else y += (1 + (rand() * 3 | 0)) * G * (rand() < .5 ? -1 : 1); pts.push(x, y); }
        M.paths.push({ col, pts });
        for (const d of [-BH, 0, BH]) {
          for (const [w, st, al] of [[6, col, .08], [1.6, col, .6]]) { g.strokeStyle = st; g.lineWidth = w; g.globalAlpha = al; g.beginPath(); for (let k = 0; k < pts.length; k += 2) g.lineTo(pts[k], pts[k + 1] + d); g.stroke(); }
          g.globalAlpha = 1; for (const k of [0, pts.length - 2]) { g.fillStyle = mixHex(col, '#101840', .55); g.fillRect(pts[k] - 3, pts[k + 1] + d - 3, 6, 6); }
        }
      }
      M.spots = scatter(g, T.props, { seed: 34, count: 13, tint: '#14183c', haze: .25, min: .55, max: 1.05, rot: 0, edge: .5, shadow: .12 });
      return c;
    }
  ];
  // =====================================================================
  // LIVING WORLD: cached layers, anchored actors, drifting air, lights
  // =====================================================================
  const TW = 512, TH = 960;
  const wrap = v => ((v % TH) + TH) % TH;
  // small cached drawing at device resolution, addressed by its centre
  // [tint, how far]: machinery and plants of the ground, sunk into the colour of their place
  const SINK = { crane: ['#5a463c', .5], magnet: ['#4a3a44', .72], jib: ['#24486a', .55], boat: ['#2c5a7c', .5], rotor: ['#7a4038', .6], weed: ['#7a4038', .45], dish: ['#44689c', .55], gear: ['#33232c', .5], holo: ['#1c2a5c', .55] };
  const art = (key, w, h, fn) => memo('a' + key, () => {
    const c = mkCanvas(w * S, h * S), g = ctx2(c), k = SINK[key]; g.scale(S, S); g.translate(w / 2, h / 2); fn(g, w, h);
    if (k) { g.setTransform(1, 0, 0, 1, 0, 0); g.setLineDash([]); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = k[1]; g.fillStyle = k[0]; g.fillRect(0, 0, c.width, c.height); }
    return { c, w, h };
  });
  const put = (g, a, x, y, k = 1, rot = 0, alpha = 1, ky = k) => {
    if (alpha <= .01) return; g.globalAlpha = alpha;
    if (rot || k !== 1 || ky !== 1) { g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.imageSmoothingEnabled = !a.rough; g.drawImage(a.c, -a.w * k / 2, -a.h * ky / 2, a.w * k, a.h * ky); g.restore(); }
    else { g.imageSmoothingEnabled = false; g.drawImage(a.c, Math.round((x - a.w / 2) * S) / S, Math.round((y - a.h / 2) * S) / S, a.w, a.h); }
    g.globalAlpha = 1;
  };
  const glowDot = (g, color, x, y, r, alpha) => { alpha *= .42; if (alpha <= .01 || r <= 0) return; g.globalAlpha = Math.min(1, alpha); g.imageSmoothingEnabled = false; g.drawImage(soft(color), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
  const lighter = (g, fn) => { g.globalCompositeOperation = 'lighter'; fn(); g.globalCompositeOperation = 'source-over'; };
  const poly = (g, p, fill) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.closePath(); g.fillStyle = fill; g.fill(); };
  const disc = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); };
  const rod = (g, x1, y1, x2, y2, w, col, hi) => { g.lineCap = 'round'; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); if (hi) { g.strokeStyle = hi; g.lineWidth = w * .3; g.beginPath(); g.moveTo(x1 - w * .2, y1 - w * .2); g.lineTo(x2 - w * .2, y2 - w * .2); g.stroke(); } };

  // ---- shared sprites ----
  const cloudArt = (v, dark) => memo('cl' + v + (dark ? 'd' : ''), () => {
    const w = 256, h = 160, c = mkCanvas(w, h), g = ctx2(c), img = g.createImageData(w, h), D = img.data, r = rng(200 + v), blobs = [];
    for (let i = 0; i < 9; i++) blobs.push([60 + r() * 136, 62 + r() * 40, 30 + r() * 34]);
    for (let y = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, j += 4) {
      let d = 0; for (const b of blobs) { const q = 1 - Math.hypot(x - b[0], (y - b[1]) * 1.25) / b[2]; if (q > 0) d += q * q; }
      const n = vn(x / 17 + v * 9, y / 17) * .6 + vn(x / 7, y / 7 + v * 5) * .4, a = smooth(.12, .9, d * (.45 + n * 1.1));
      if (!a) continue;
      const up = clamp(.62 + (d - blobs.reduce((s, b) => { const q = 1 - Math.hypot(x - 12 - b[0], (y - 16 - b[1]) * 1.25) / b[2]; return q > 0 ? s + q * q : s; }, 0)) * .9);
      if (dark) { D[j] = 8; D[j + 1] = 10; D[j + 2] = 36; D[j + 3] = a * 140; } else { D[j] = 150 + up * 105; D[j + 1] = 175 + up * 80; D[j + 2] = 222 + up * 33; D[j + 3] = a * 235; }
    }
    g.putImageData(img, 0, 0); return { c, w, h };
  });
  const sparkleArt = color => art('spk' + color, 10, 10, g => {
    g.globalAlpha = .55; g.fillStyle = mixHex(color, '#5a6aa0', .35); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = i % 2 ? .6 : (i % 4 ? 2 : 4); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill();
  });
  const crestArt = (color, k = 1) => art('crest' + color + k, 36 * k, 10 * k, g => {
    g.scale(k, k); g.lineCap = 'round';
    for (const [w, al] of [[5, .25], [2.6, .6], [1.1, 1]]) { g.globalAlpha = al; g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(-14, 2); g.quadraticCurveTo(-4, -4, 3, -1); g.quadraticCurveTo(9, 2, 14, 0); g.stroke(); }
  });
  const leafArt = color => art('leaf' + color, 12, 8, g => { g.fillStyle = color; g.beginPath(); g.moveTo(-5, 0); g.quadraticCurveTo(0, -4, 5, 0); g.quadraticCurveTo(0, 4, -5, 0); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-3, -.4, 6, .8); });
  const birdArt = f => art('bird' + f, 28, 18, g => { const up = [-6, -2, 3, -2][f]; poly(g, [0, -5, 2, -1, 13, up, 12, up + 2.5, 2, 3, 1, 7, -1, 7, -2, 3, -12, up + 2.5, -13, up, -2, -1], '#8fa4c8'); poly(g, [13, up, 8, up * .7 + 1, 12, up + 2.5], '#39414e'); poly(g, [-13, up, -8, up * .7 + 1, -12, up + 2.5], '#39414e'); });
  const beacon = color => art('bcn' + color, 8, 8, g => { disc(g, 0, 0, 2.6, '#1c1824'); disc(g, 0, 0, 1.6, mixHex(color, '#2a2438', .45)); });
  const blink = (g, x, y, color, t, rate, phase, r = 16) => {
    const on = Math.pow(Math.max(0, Math.sin((t * rate + phase) * TAU)), 6);
    put(g, beacon(color), x, y);
    lighter(g, () => glowDot(g, color, x, y, r * (.6 + .4 * on), on * .9));
  };
  const jet = (g, x, y, t, color, n = 4, rise = 46, size = 20, alpha = .5) => {
    for (let i = 0; i < n; i++) { const k = (t * .55 + i / n + x * .013) % 1; glowDot(g, color, x + Math.sin(k * 5 + i + x) * 7 * k + k * 14, y - k * rise, 5 + k * size, alpha * (1 - k) * Math.min(1, k * 6)); }
  };
  const propArt = (name, tint, haze = .15) => memo('pa' + name + tint, () => {
    const s = sprite(name), f = s.frames[0], c = mkCanvas(f.width, f.height), t = ctx2(c); t.drawImage(f, 0, 0);
    t.globalCompositeOperation = 'source-atop'; t.globalAlpha = Math.min(.75, haze + .4); t.fillStyle = tint; t.fillRect(0, 0, c.width, c.height);
    return { c, w: s.w, h: s.h };
  });

  // ---- moving surface (rivers, lava): a looping texture seen through a mask ----
  function makeFlow(mask, kind) {
    const w = TW / 2, h = TH / 2, m = mkCanvas(w, h), mg = ctx2(m), img = mg.createImageData(w, h); let x0 = w, x1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = mask(x * 2, y * 2); if (a > .02) { img.data[(y * w + x) * 4 + 3] = a * 255; if (x < x0) x0 = x; if (x > x1) x1 = x; } }
    mg.putImageData(img, 0, 0); if (x1 <= x0) return null;
    const bw = Math.min(w, x1 + 2) - x0, crop = mkCanvas(bw, h); ctx2(crop).drawImage(m, -x0, 0);
    const tex = mkCanvas(w, h), tg = ctx2(tex), ti = tg.createImageData(w, h), D = ti.data;
    for (let y = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, j += 4) {
      if (kind === 'lava') {
        const n = fbm(x * 2 + fbm(x * 2, y * 2, 80, 2, 61) * 90, y * 2, 64, 3, 62), crust = smooth(.56, .66, n), hot = smooth(.44, .3, n);
        if (crust) { D[j] = 70; D[j + 1] = 16; D[j + 2] = 22; D[j + 3] = crust * 225; } else if (hot) { D[j] = 255; D[j + 1] = 232; D[j + 2] = 120; D[j + 3] = hot * 235; }
      } else {
        const n = fbm(x * 8, y * 2, 96, 3, 63 + (kind === 'ice' ? 2 : 0)), line = clamp(1 - Math.abs(n - .52) * 24), foam = smooth(.68, .78, n);
        D[j] = kind === 'murk' ? 150 : 205; D[j + 1] = kind === 'murk' ? 235 : 252; D[j + 2] = kind === 'murk' ? 222 : 255; D[j + 3] = Math.min(1, line * .42 + foam * .75) * 255;
      }
    }
    tg.putImageData(ti, 0, 0);
    return { mask: crop, tex, x0, bw, out: mkCanvas(bw, 362) };
  }
  function drawFlow(g, f, scroll, t, ox, speed, sway) {
    const o = f.out, q = ctx2(o), H2 = TH / 2, top = wrap(scroll) / 2;
    q.clearRect(0, 0, o.width, o.height);
    q.imageSmoothingEnabled = false;
    const ty = ((top + t * speed / 2) % H2 + H2) % H2, tx = -f.x0 + Math.round(Math.sin(t * .9) * sway);
    for (let y = ty - H2; y < o.height; y += H2) q.drawImage(f.tex, tx, Math.round(y));
    q.globalCompositeOperation = 'destination-in';
    // the mask sits still on the ground (scrolls with it)
    let y = Math.round(top) - H2; const c = f.full || (f.full = (() => { const c = mkCanvas(f.bw, H2 * 2); const x = ctx2(c); x.drawImage(f.mask, 0, 0); x.drawImage(f.mask, 0, H2); return c; })());
    q.drawImage(c, 0, y); q.globalCompositeOperation = 'source-over';
    g.imageSmoothingEnabled = false; g.globalAlpha = .6; g.drawImage(o, Math.round((ox + f.x0 * 2) * S) / S, -1, o.width * 2, o.height * 2); g.globalAlpha = 1;
  }

  // ---- per place actors ----
  // every actor: { x, y (on the 512x960 ground), r (cull radius), draw(g, sx, sy, t) }
  const PLACES = [];
  // scrapyard: magnet cranes, welding sparks, steaming heaps, beacons
  PLACES[0] = (M, rand) => {
    const A = [];
    const boom_ = art('crane', 200, 40, g => { rod(g, -84, -7, 84, -3, 5, '#d89a2c', '#ffe08a'); rod(g, -84, 7, 84, 3, 5, '#a86c1c', '#f0b848'); for (let x = -80; x < 84; x += 16) rod(g, x, -7, x + 12, 6, 2.4, '#b87a20'); disc(g, -84, 0, 13, '#3a3444'); disc(g, -84, 0, 8, '#ffcf5a'); disc(g, 84, 0, 6, '#3a3444'); });
    const magnet = art('magnet', 44, 44, g => { disc(g, 0, 0, 17, '#241e2c'); disc(g, -1, -1, 14, '#c8323c'); disc(g, -2, -2, 9, '#ee5a5c'); disc(g, -3, -3, 4, '#ffc8c0'); for (let i = 0; i < 6; i++) disc(g, Math.cos(i) * 11.5, Math.sin(i) * 11.5, 1.6, '#f4ead0'); });
    for (const [x, y, dir, ph] of [[20, 210, 0, 0], [492, 650, Math.PI, 2.4]]) A.push({ x, y, r: 210, draw(g, sx, sy, t) {
      const a = dir + Math.sin(t * .45 + ph) * .75, len = 168, ex = sx + Math.cos(a) * len, ey = sy + Math.sin(a) * len, sw = Math.sin(t * 1.7 + ph) * 9;
      g.save(); g.translate(sx + 26, sy + 34); g.rotate(a); g.globalAlpha = .3; g.fillStyle = '#10060c'; g.fillRect(0, -9, len, 18); g.restore();
      put(g, magnet, ex + sw, ey + 16); rod(g, ex, ey, ex + sw, ey + 16, 1.4, '#1c1820');
      put(g, boom_, sx + Math.cos(a) * 84, sy + Math.sin(a) * 84, 1, a);
      blink(g, ex, ey, '#ff5a3c', t, .8, ph);
    } });
    for (let i = 0; i < 7; i++) A.push({ x: 30 + rand() * 450, y: i * 137 + rand() * 60, r: 60, draw: (g, sx, sy, t) => jet(g, sx, sy, t + i, '#e8d8c8', 4, 58, 24, .42) });
    for (let i = 0; i < 4; i++) A.push({ x: (i % 2 ? 40 : 430) + rand() * 40, y: i * 240 + 90, r: 50, draw(g, sx, sy, t) {
      const on = Math.sin(t * 2.1 + i * 2) > -.2; if (!on) return; const f = .5 + .5 * Math.abs(Math.sin(t * 31 + i));
      lighter(g, () => { glowDot(g, '#7fc8ff', sx, sy, 24 * f, .85 * f); for (let k = 0; k < 6; k++) { const q = (t * 2.2 + k / 6) % 1, a = k * 2.4 + Math.floor(t * 2.2 + k / 6); put(g, sparkleArt('#ffb347'), sx + Math.cos(a) * q * 34, sy + Math.sin(a) * q * 20 + q * q * 26, .55, 0, 1 - q); } });
    } });
    for (const [x, y] of M.ripples) A.push({ x, y, r: 30, draw(g, sx, sy, t) { for (let k = 0; k < 2; k++) { const q = (t * .5 + k / 2 + x * .01) % 1; g.strokeStyle = `rgba(190,225,255,${.55 * (1 - q)})`; g.lineWidth = 1.2; g.beginPath(); g.ellipse(sx, sy, 3 + q * 20, 2 + q * 12, 0, 0, TAU); g.stroke(); } } });
    return A;
  };
  // harbour: rolling swell, foam, bobbing buoys, cargo cranes, boats with wakes, gulls
  PLACES[1] = (M, rand) => {
    const A = [], inPier = (x, y) => M.piers.some(p => x > p[0] - 14 && x < p[0] + p[2] + 14 && y > p[1] - 12 && y < p[1] + p[3] + 16);
    const water = () => { let x, y; do { x = rand() * 512; y = rand() * 960; } while (inPier(x, y)); return [x, y]; };
    for (let i = 0; i < 110; i++) { const [x, y] = water(), ph = rand(), size = [.6, .9, 1.25][rand() * 3 | 0]; A.push({ x, y, r: 30, draw(g, sx, sy, t) { const q = (t * (.28 + ph * .2) + ph) % 1; put(g, crestArt(i % 3 ? '#5fa8c0' : '#9cc8d8', size), sx - 14 + q * 28, sy + q * 12, 1, 0, Math.sin(q * Math.PI) * .8); } }); }
    for (let i = 0; i < 40; i++) { const [x, y] = water(), ph = rand() * 6; A.push({ x, y, r: 10, draw(g, sx, sy, t) { const v = Math.pow(Math.max(0, Math.sin(t * 2.3 + ph)), 5); if (v > .05) put(g, sparkleArt('#bff6ff'), sx, sy, .4 + v * .6, 0, v); } }); }
    for (const p of M.piers) A.push({ x: p[0] + p[2] / 2, y: p[1] + p[3] + 8, r: p[2], draw(g, sx, sy, t) { for (let x = -p[2] / 2; x < p[2] / 2; x += 9) glowDot(g, '#ffffff', sx + x, sy + Math.sin(t * 2.6 + x * .11) * 3.5, 5 + 3 * Math.sin(t * 1.9 + x * .07), .55); } });
    const buoy = propArt('prop_buoy', '#2a6a88');
    for (let i = 0; i < 9; i++) { const [x, y] = [70 + rand() * 370, i * 106 + rand() * 40]; if (inPier(x, y)) continue; A.push({ x, y, r: 40, draw(g, sx, sy, t) { const b = Math.sin(t * 1.8 + i), q = (t * .6 + i * .3) % 1; g.strokeStyle = `rgba(220,250,255,${.6 * (1 - q)})`; g.lineWidth = 1.6; g.beginPath(); g.ellipse(sx, sy + 3, 10 + q * 22, 7 + q * 15, 0, 0, TAU); g.stroke(); put(g, buoy, sx + Math.sin(t * .9 + i) * 3, sy + b * 3, .66 + b * .04, b * .12); blink(g, sx + Math.sin(t * .9 + i) * 3, sy + b * 3, i % 2 ? '#ff5a3c' : '#6dff9e', t, .7, i * .31); } }); }
    const jib = art('jib', 180, 34, g => { rod(g, -74, -6, 80, -2, 4.5, '#e2574c', '#ffb0a0'); rod(g, -74, 6, 80, 2, 4.5, '#a83838', '#e2786c'); for (let x = -68; x < 76; x += 15) rod(g, x, -6, x + 11, 5, 2, '#c04842'); g.fillStyle = '#2c3442'; g.fillRect(-90, -13, 28, 26); g.fillStyle = '#ffd76a'; g.fillRect(-84, -7, 10, 14); });
    for (const [x, y, dir, ph] of [[46, 150, -.25, 0], [470, 470, Math.PI + .2, 3]]) A.push({ x, y, r: 190, draw(g, sx, sy, t) { const a = dir + Math.sin(t * .32 + ph) * .55, ex = sx + Math.cos(a) * 140, ey = sy + Math.sin(a) * 140, sw = Math.sin(t * 1.4 + ph) * 8; rod(g, ex, ey, ex + sw, ey + 34, 1.2, '#0c1420'); put(g, propArt('prop_crates', '#2a4a62'), ex + sw, ey + 40, .45, Math.sin(t + ph) * .2); put(g, jib, sx + Math.cos(a) * 74, sy + Math.sin(a) * 74, 1, a); blink(g, ex, ey, '#ffdd55', t, .9, ph); } });
    const boat = art('boat', 34, 66, g => { poly(g, [0, -30, 13, -12, 12, 24, 7, 30, -7, 30, -12, 24, -13, -12], '#20283a'); poly(g, [0, -26, 10, -11, 9, 24, -9, 24, -10, -11], '#e8eef2'); g.fillStyle = '#d8485c'; g.fillRect(-7, -2, 14, 16); g.fillStyle = '#aee8ff'; g.fillRect(-5, 1, 10, 4); });
    for (const [x, ph, v] of [[190, .1, 34], [330, .6, 20]]) A.push({ x, y: ph * 960, r: 190, vy: v, draw(g, sx, sy, t) { const bx = sx + Math.sin(t * .4 + ph * 9) * 14; for (let k = 0; k < 14; k++) { const q = ((k + t * 3) % 14) / 14; for (const s of [-1, 1]) glowDot(g, '#dff8ff', bx + s * (5 + q * 26), sy - 26 - q * 84, 3 + q * 6, .55 * (1 - q)); } put(g, boat, bx, sy, 1, Math.PI + Math.cos(t * .4 + ph * 9) * .1); } });
    return A;
  };
  // rust canyon: the river runs, dust devils wander, tumbleweeds roll, wind pumps turn
  PLACES[2] = (M, rand) => {
    const A = [];
    const rotor = art('rotor', 64, 64, g => { for (let i = 0; i < 9; i++) { g.save(); g.rotate(i / 9 * TAU); poly(g, [-2, -7, -6, -29, 5, -30, 2, -7], '#e8dcc8'); poly(g, [2, -7, 5, -30, 8, -27, 4, -8], '#a8786a'); g.restore(); } disc(g, 0, 0, 7, '#5a3438'); disc(g, -1, -1, 3.4, '#ffd8a0'); });
    for (let i = 0; i < 6; i++) { const x = i % 2 ? 40 + rand() * 60 : 420 + rand() * 60, y = i * 160 + 50; A.push({ x, y, r: 60, draw(g, sx, sy, t) { g.save(); g.globalAlpha = .34; g.translate(sx + 20, sy + 26); g.rotate(t * 2.4 + i); g.drawImage(silhouette(rotor.c, '#1a0610'), -28, -20, 56, 40); g.restore(); rod(g, sx - 9, sy + 24, sx, sy, 3, '#6a3a34'); rod(g, sx + 9, sy + 24, sx, sy, 3, '#8a5044'); put(g, rotor, sx, sy, .95, t * (2.2 + i * .2)); } }); }
    const weed = art('weed', 30, 30, g => { g.strokeStyle = '#c89a58'; g.lineWidth = 1.1; const r = rng(5); for (let i = 0; i < 34; i++) { g.beginPath(); g.ellipse((r() - .5) * 6, (r() - .5) * 6, 4 + r() * 8, 2 + r() * 8, r() * 3, 0, 2 + r() * 4); g.stroke(); } });
    for (let i = 0; i < 6; i++) A.push({ x: rand() * 512, y: i * 160 + rand() * 80, r: 620, draw(g, sx, sy, t) { const q = ((t * (.07 + i * .006) + i * .31) % 1), x = q * 640 - 60, y = sy + Math.sin(t * 1.3 + i) * 26, hop = Math.abs(Math.sin(t * 5 + i * 2)); glowDot(g, '#20060c', x + 8, y + 16, 13, .45); put(g, weed, x, y - hop * 12, .9 + hop * .12, t * 6 + i); } });
    for (let i = 0; i < 3; i++) A.push({ x: 60 + i * 190, y: i * 330 + 120, r: 130, draw(g, sx, sy, t) { const x = sx + Math.sin(t * .35 + i * 2) * 60; for (let k = 0; k < 13; k++) { const h = k / 13, a = t * 5 + k * 1.3; glowDot(g, '#ffd0a0', x + Math.cos(a) * (4 + h * 24), sy - k * 6 + Math.sin(a) * (2 + h * 7), 5 + h * 13, .3 * (1 - h * .6)); } } });
    return A;
  };
  // glass forest: crowns sway in passing gusts, the stream runs, petals and fireflies
  PLACES[3] = (M, rand) => {
    const A = [];
    for (const c of M.crowns) A.push({ x: c.x, y: c.y, r: c.s, draw(g, sx, sy, t) {
      const gust = Math.max(0, Math.sin(t * 1.1 - (c.y - sy) * 0 - c.x * .008 + c.y * .006)), a = Math.sin(t * (1.6 + c.ph) + c.ph * 9) * (.05 + gust * gust * .12), dx = Math.sin(t * 1.3 + c.ph * 7) * 1.5 + gust * gust * 7;
      put(g, c.art, sx + dx, sy + dx * .3, 1, a);
    } });
    for (let i = 0; i < 40; i++) { const x = rand() * 512, y = rand() * 960, ph = rand() * 6; A.push({ x, y, r: 70, draw(g, sx, sy, t) { const v = .35 + .65 * Math.max(0, Math.sin(t * 2.4 + ph * 3)); lighter(g, () => put(g, sparkleArt(i % 3 ? '#c8ff7a' : '#ff9ad8'), sx + Math.sin(t * .8 + ph) * 22, sy + Math.cos(t * 1.1 + ph * 2) * 16, .5 + v * .4, 0, v)); } }); }
    for (let i = 0; i < 24; i++) { const y = rand() * 960, ph = rand() * 6; A.push({ x: 0, y, r: 40, draw(g, sx, sy, t) { const q = (t * (.07 + ph * .008) + ph) % 1; put(g, leafArt(i % 2 ? '#ff9ac8' : '#c8f070'), q * 600 - 50 + sx, sy + q * 90 + Math.sin(t * 3 + ph) * 9, 1.1, t * 3 + ph, .9, Math.sin(t * 4 + ph) * 1.1); } }); }
    return A;
  };
  // frozen relay: turning dishes, blinking masts, gusting snow, glittering ice
  PLACES[4] = (M, rand) => {
    const A = [];
    const dish = art('dish', 72, 72, g => { disc(g, 0, 0, 30, '#3c5a80'); disc(g, -1, -1, 28, '#f4fbff'); disc(g, 2, 3, 21, '#b4cce4'); disc(g, -2, -2, 14, '#dcecfa'); rod(g, -27, 0, 0, 0, 2, '#3c5a80'); rod(g, 0, -27, 0, 0, 2, '#3c5a80'); rod(g, 0, 0, 24, 0, 3.6, '#5a7aa0'); disc(g, 25, 0, 4.6, '#ff7a6a'); });
    M.spots.slice(0, 7).forEach(([x, y], i) => A.push({ x, y, r: 60, draw(g, sx, sy, t) { glowDot(g, '#163058', sx + 16, sy + 20, 30, .55); put(g, dish, sx, sy, .9, t * (i % 2 ? .3 : -.24) + i); } }));
    for (let i = 0; i < 60; i++) { const x = rand() * 512, y = rand() * 960, ph = rand() * 6; A.push({ x, y, r: 10, draw(g, sx, sy, t) { const v = Math.pow(Math.max(0, Math.sin(t * 3 + ph * 5)), 8); if (v > .05) put(g, sparkleArt('#9fe0ff'), sx, sy, .35 + v * .65, 0, v); } }); }
    const drift = art('drift', 130, 22, g => { g.scale(1, .17); g.drawImage(soft('#ffffff'), -65, -65, 130, 130); });
    for (let i = 0; i < 16; i++) { const y = rand() * 960; A.push({ x: 0, y, r: 30, draw(g, sx, sy, t) { const q = (t * (.16 + i * .007) + i * .19) % 1; put(g, drift, q * 760 - 140 + sx, sy + q * 40, 1 + (i % 3) * .3, .08, Math.sin(q * Math.PI) * .3); } }); }
    return A;
  };
  // magma foundry: the river crawls, bubbles burst, vents blow, gears grind
  PLACES[5] = (M, rand) => {
    const A = [];
    const gear = art('gear', 92, 92, g => { g.beginPath(); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, q = (i % 4) < 2 ? 42 : 34; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fillStyle = '#241a24'; g.fill(); disc(g, -1, -2, 32, '#8a6a68'); disc(g, 0, 0, 26, '#5a4048'); for (let i = 0; i < 5; i++) disc(g, Math.cos(i / 5 * TAU) * 17, Math.sin(i / 5 * TAU) * 17, 6, '#21141c'); disc(g, 0, 0, 8, '#c8a090'); disc(g, -2, -2, 3, '#ffe0c0'); });
    for (const [x, y] of [[470, 130], [446, 520], [486, 800]]) A.push({ x, y, r: 130, draw(g, sx, sy, t) { put(g, gear, sx, sy, 1, t * .7); put(g, gear, sx - 58, sy + 46, .66, -t * 1.06 + .2); } });
    for (let i = 0; i < 26; i++) { const y = i * 37 + rand() * 20, x = M.river(y) + (rand() - .5) * 70, ph = rand(); A.push({ x, y, r: 30, draw(g, sx, sy, t) { const q = (t * (.5 + ph * .4) + ph) % 1; lighter(g, () => glowDot(g, '#ffd05a', sx, sy, 4 + q * 9, q < .75 ? q * 1.1 : 0)); g.strokeStyle = `rgba(150,52,20,${q < .75 ? .7 : (1 - q) * 2.8})`; g.lineWidth = 1.2; g.beginPath(); g.arc(sx, sy, q < .75 ? 1 + q * 6 : 6 + (q - .75) * 40, 0, TAU); g.stroke(); } }); }
    for (const [x, y] of M.hot) A.push({ x, y, r: 50, draw(g, sx, sy, t) { const v = .5 + .5 * Math.sin(t * 2.6 - y * .012 + x * .02); lighter(g, () => glowDot(g, '#ff9a20', sx, sy, 26 + v * 16, .1 + v * v * .6)); } });
    for (let y = 30; y < 960; y += 120) A.push({ x: M.river(y), y, r: 130, draw(g, sx, sy, t) { lighter(g, () => glowDot(g, '#ff5a10', sx, sy, 115, .2 + .14 * Math.sin(t * 2.2 + y))); } });
    for (let i = 0; i < 6; i++) A.push({ x: i % 2 ? 370 + rand() * 90 : 30 + rand() * 40, y: i * 160 + 70, r: 100, draw(g, sx, sy, t) { const on = (t * .35 + i * .29) % 1; if (on < .6) jet(g, sx, sy, t * 3, '#fff0e0', 5, 70, 22, .55 * Math.sin(on / .6 * Math.PI)); g.fillStyle = '#1a121a'; g.fillRect(sx - 9, sy - 4, 18, 9); g.fillStyle = '#7a4028'; g.fillRect(sx - 6, sy - 2, 12, 4); } });
    return A;
  };
  // cloud citadel: turbines on the towers, airships with pennants, flocks
  PLACES[6] = (M, rand) => {
    const A = [];
    // slow wind wheels, a shade off the towers they stand on: part of the place, never a target
    const wheel = art('turb', 76, 76, g => { for (let i = 0; i < 4; i++) { g.save(); g.rotate(i / 4 * TAU); poly(g, [-2, -5, -6, -34, 2, -36, 3, -6], '#7f95c2'); poly(g, [0, -5, 0, -35, 2, -36, 3, -6], '#647bad'); g.restore(); } disc(g, 0, 0, 5, '#4f649a'); });
    M.spots.slice(0, 8).forEach(([x, y, k], i) => { if (i % 2) A.push({ x, y, r: 60, draw(g, sx, sy, t) { put(g, wheel, sx, sy, .5 + k * .3, t * (.35 + i * .04), .7); } }); });
    return A;
  };
  // dead orbit: tumbling rock and wreckage, twinkling stars at two depths, shooting stars
  PLACES[7] = (M, rand) => {
    const A = [];
    for (let i = 0; i < 70; i++) { const x = rand() * 512, y = rand() * 960, ph = rand() * 6, near = i % 4 === 0; A.push({ x, y, r: 10, p: near ? 1.7 : 1.15, draw(g, sx, sy, t) { put(g, sparkleArt(['#bfe0ff', '#ffe0b0', '#e8c0ff'][i % 3]), sx, sy, near ? .8 : .45, 0, .35 + .65 * Math.abs(Math.sin(t * (1 + ph * .4) + ph))); } }); }
    for (let i = 0; i < 16; i++) { const a = propArt(i % 4 === 3 ? 'prop_wreck' : 'prop_asteroid', '#3a2a70', .22), x = rand() * 512, y = i * 60 + rand() * 40, k = .25 + rand() * .7, spin = (rand() - .5) * 1.6; A.push({ x, y, r: 70, p: .9 + k * .5, draw(g, sx, sy, t) { put(g, a, sx + Math.sin(t * .2 + i) * 20, sy, k, t * spin + i, 1); if (i % 4 === 3) blink(g, sx + Math.sin(t * .2 + i) * 20, sy, '#ff4a5c', t, 1, i * .2, 14); } }); }
    for (let i = 0; i < 4; i++) A.push({ x: 0, y: i * 240 + 60, r: 260, draw(g, sx, sy, t) { const q = (t * .28 + i * .27) % 1; if (q > .3) return; const k = q / .3, x = 40 + i * 110 + k * 190, y = sy + k * 110; lighter(g, () => { for (let j = 0; j < 8; j++) glowDot(g, '#bfe8ff', x - j * 9, y - j * 5.2, 5 - j * .45, (1 - j / 8) * Math.sin(k * Math.PI)); }); } });
    return A;
  };
  // the hive: cells pulse, egg sacs breathe, larvae crawl the veins, spores drift
  PLACES[8] = (M, rand) => {
    const A = [];
    M.cells.forEach(([x, y], i) => A.push({ x, y, r: 50, draw(g, sx, sy, t) { const v = .5 + .5 * Math.sin(t * 2.6 - y * .018 + x * .006); lighter(g, () => { glowDot(g, i % 5 ? '#ff8a1a' : '#8ad82a', sx, sy, 20 + v * 14, .08 + v * v * .34); glowDot(g, '#ffc860', sx, sy, 7 + v * 3, v * v * v * .3); }); } }));
    for (let i = 0; i < 6; i++) { const side = i % 2; A.push({ x: side ? 522 : -10, y: i * 160 + 30, r: 120, draw(g, sx, sy, t) { let x = sx, y = sy, a = side ? Math.PI : 0; for (let k = 0; k < 9; k++) { a += Math.sin(t * 1.9 + i * 2 - k * .6) * .17; const nx = x + Math.cos(a) * 11, ny = y + Math.sin(a) * 11; rod(g, x, y, nx, ny, 13 - k * 1.25, '#320c22', '#5c2438'); x = nx; y = ny; } } }); }
    return A;
  };
  // render core: data runs the traces, nodes pulse, holo rings turn, the windows scan
  PLACES[9] = (M, rand) => {
    const A = [];
    M.paths.forEach((p, i) => {
      const seg = []; let len = 0; for (let k = 2; k < p.pts.length; k += 2) { const l = Math.hypot(p.pts[k] - p.pts[k - 2], p.pts[k + 1] - p.pts[k - 1]); seg.push([p.pts[k - 2], p.pts[k - 1], p.pts[k], p.pts[k + 1], len, l]); len += l; }
      const y0 = p.pts[1];
      for (let n = 0; n < 2; n++) A.push({ x: 0, y: y0, r: 640, draw(g, sx, sy, t) {
        const head = (t * (150 + i * 7) + n * len / 2 + i * 90) % len;
        lighter(g, () => { for (let j = 0; j < 5; j++) { const d = head - j * 8; if (d < 0) break; const s = seg.find(s => d <= s[4] + s[5]) || seg[seg.length - 1], f = clamp((d - s[4]) / (s[5] || 1)); glowDot(g, p.col, sx + lerp(s[0], s[2], f), sy + lerp(s[1], s[3], f) - y0, j ? 7 - j : 13, j ? .75 - j * .12 : 1); if (!j) put(g, sparkleArt(p.col), sx + lerp(s[0], s[2], f), sy + lerp(s[1], s[3], f) - y0, .7); } });
      } });
    });
    const holo = art('holo', 90, 90, g => { g.strokeStyle = '#6ff0ff'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, 0, 40, i * TAU / 3, i * TAU / 3 + 1.3); g.stroke(); } g.lineWidth = 1; g.setLineDash([3, 5]); g.beginPath(); g.arc(0, 0, 31, 0, TAU); g.stroke(); g.setLineDash([]); g.strokeStyle = '#ff6ac8'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 22, .4, 2.2); g.stroke(); });
    M.spots.slice(0, 8).forEach(([x, y], i) => A.push({ x, y, r: 70, draw(g, sx, sy, t) { const v = .5 + .5 * Math.sin(t * 3 + i); lighter(g, () => { put(g, holo, sx, sy, .8, t * (i % 2 ? .4 : -.3), .45); glowDot(g, i % 2 ? '#ff5fd8' : '#4fe0ff', sx, sy, 30, .25 + v * .35); }); } }));
    for (let i = 0; i < 46; i++) { const x = (rand() * 8 | 0) * 64 + 18 + (rand() * 4 | 0) * 7, y = (rand() * 15 | 0) * 64 + 18 + (rand() * 3 | 0) * 9, col = i % 3 ? '#6fe4ff' : '#ffb060'; A.push({ x, y, r: 10, draw(g, sx, sy, t) { if (Math.sin(t * (1.3 + i % 5 * .4) + i) > .2) { g.fillStyle = col; g.fillRect(sx, sy, 4, 3); lighter(g, () => glowDot(g, col, sx + 2, sy + 1.5, 7, .6)); } } }); }
    return A;
  };

  // ---- the air above each place ----
  // clouds: [how many, alpha, speed across, parallax, shadow alpha]
  const SKY = [[2, .1, 9, 1.35, .4], [3, .14, 16, 1.4, .36], [2, .1, 30, 1.3, .36], [3, .1, 12, 1.45, .4], [3, .16, 34, 1.4, .3], [2, .08, 8, 1.35, .25], [5, .2, 22, 1.55, .3], [0], [1, .06, 6, 1.3, .3], [0]];
  function clouds(g, i, scroll, t, ox, shadow) {
    const [n = 0, alpha, speed, p, sh] = SKY[i];
    for (let k = 0; k < n; k++) {
      const v = k % 3, size = 1 + LAT[k + 20 + i] * .9, deck = i === 6 && k > 2 ? 2.2 : p;
      const x = ((LAT[k * 3 + i] * 900 + t * speed * (1 + k * .13)) % 900) - 190, wy = LAT[k * 7 + i + 3] * 1400;
      const y = ((wy + scroll * (shadow ? 1 : deck) + (shadow ? 120 : 0)) % 1400 + 1400) % 1400 - 340;
      if (y < -170 || y > 860) continue;
      const a = sized(v, shadow, Math.round(size * (shadow ? 1.15 : 1) * 4) / 4);
      g.globalAlpha = shadow ? sh : alpha * (i === 6 && k > 2 ? .6 : 1); g.imageSmoothingEnabled = false;
      g.drawImage(a, Math.round(x + ox * (shadow ? 1 : deck)), Math.round(y), a.width, a.height);
    }
    g.globalAlpha = 1;
  }
  const sized = (v, dark, k) => memo('cz' + v + (dark ? 'd' : '') + k, () => { const a = cloudArt(v, dark), c = mkCanvas(a.w * k, a.h * k); ctx2(c).drawImage(a.c, 0, 0, c.width, c.height); return c; });
  const tilted = (a, rot, key) => memo('tl' + key, () => { const w = Math.ceil(a.w * Math.cos(rot) + a.h * Math.sin(rot)), h = Math.ceil(a.h * Math.cos(rot) + a.w * Math.sin(rot)); const c = mkCanvas(w * S, h * S), g = ctx2(c); g.translate(c.width / 2, c.height / 2); g.rotate(rot); g.drawImage(a.c, -a.c.width / 2, -a.c.height / 2); return { c, w, h }; });
  // near things passing at the edges of the screen
  const nearArt = (i, side) => art('near' + i + side, 150, 260, g => {
    const r = rng(i * 7 + 3); g.scale(side ? -1 : 1, 1);
    if (i === 0) { for (const [y, w] of [[-60, 100], [40, 70]]) { rod(g, -80, y, -75 + w, y + 30, 11, '#181018'); rod(g, -80, y + 40, -75 + w, y + 30, 9, '#181018'); rod(g, -74, y - 2, -79 + w, y + 28, 3, '#8a5a30'); for (let x = -70; x < -90 + w; x += 24) rod(g, x, y + 40, x + 14, y + 6, 5, '#181018'); } }
    else if (i === 3) { for (let k = 0; k < 150; k++) { const y = (r() - .5) * 220, x = -75 + Math.pow(r(), 1.6) * 80 * (1 - Math.abs(y) / 160); g.save(); g.translate(x, y); g.rotate(r() * TAU); poly(g, [-14, 0, 0, -6, 14, 0, 0, 6], ['#06241c', '#0c3a26', '#1c5a2c', '#2e7a34'][r() * 4 | 0]); g.restore(); } }
    else if (i === 8) { for (let k = 0; k < 5; k++) { let x = -78, y = -110 + k * 52, a = .1; for (let j = 0; j < 8; j++) { a += (r() - .45) * .5; const nx = x + Math.cos(a) * 10, ny = y + Math.sin(a) * 10; rod(g, x, y, nx, ny, 16 - j * 1.7, '#22040e', '#70203a'); x = nx; y = ny; } } }
    else { const col = ['', '', '#3a0e1c', '', '#6f98bc', '#140a12', '', '#0a0818', '', '#0a1030'][i]; const pts = [-80, -125]; for (let y = -105; y <= 105; y += 30) pts.push(-72 + r() * 46, y); pts.push(-80, 125); poly(g, pts, col); g.strokeStyle = i === 9 ? '#2c5a90' : i === 4 ? '#8fb4d0' : i === 5 ? '#8a4020' : '#7a4438'; g.lineWidth = 1.4; g.beginPath(); for (let k = 2; k < pts.length - 2; k += 2) g.lineTo(pts[k], pts[k + 1]); g.stroke(); }
  });
  const hasNear = [1, 0, 1, 1, 1, 1, 0, 1, 1, 1];
  function nearLayer(g, i, scroll, t, ox) {
    if (hasNear[i]) for (let k = 0; k < 3; k++) {
      const side = (k + i) % 2, y = wrap(LAT[k + i * 5 + 40] * 300 + k * 320 + scroll * 2.1) - 200;
      if (y < -140 || y > 860) continue;
      const a = nearArt(i, side), sway = i === 3 || i === 8 ? Math.sin(t * 1.6 + k) * .05 : 0;
      put(g, a, (side ? 486 : -6) + ox * 2.2 + sway * 90, y, 1, 0, i === 4 ? .7 : .93);
    }
    if (i === 1 || i === 2 || i === 6) for (let k = 0; k < 5; k++) { // gulls, vultures, a flock
      const q = (t * (.045 + k * .002) + (i === 6 ? k * .018 : k * .23)) % 1, x = q * 700 - 110 + (k % 3) * 26, y = 130 + LAT[i * 3] * 200 + (i === 2 ? k * 90 : (k % 3) * 30) + Math.sin(t * .9 + k) * 34, a = birdArt(Math.floor(t * (i === 2 ? 3 : 8) + k) % 4);
      g.globalAlpha = .28; g.drawImage(silhouette(a.c, '#04060e'), x + 36, y + 56, a.w * .8, a.h * .8); g.globalAlpha = 1;
      if (i === 2) put(g, { c: silhouette(a.c, '#2a0c14'), w: a.w, h: a.h }, x, y, 1.1, 1.3); else put(g, a, x, y, .62, 1.3, .7);
    }
    if (i === 4) { // aurora curtains
      const curtain = art('aurora', 60, 400, g => { const l = g.createLinearGradient(-30, 0, 30, 0); l.addColorStop(0, 'rgba(60,255,190,0)'); l.addColorStop(.5, 'rgba(80,255,200,.8)'); l.addColorStop(1, 'rgba(150,120,255,0)'); g.fillStyle = l; g.fillRect(-30, -200, 60, 400); g.globalCompositeOperation = 'destination-in'; const v = g.createLinearGradient(0, -200, 0, 200); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(.4, '#000'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(-30, -200, 60, 400); });
      lighter(g, () => { for (let k = 0; k < 5; k++) put(g, tilted(curtain, .5, 'aur'), 30 + k * 105 + Math.sin(t * .6 + k * 1.4) * 40, 180 + Math.sin(t * .9 + k) * 60, 1, 0, .11 + .1 * Math.sin(t * 1.7 + k * 2.1)); });
    }
    if (i === 3 || i === 6) { // slow light shafts
      const shaft = art('shaft', 90, 760, g => { const l = g.createLinearGradient(-45, 0, 45, 0); l.addColorStop(0, 'rgba(255,245,200,0)'); l.addColorStop(.5, 'rgba(255,245,200,.9)'); l.addColorStop(1, 'rgba(255,245,200,0)'); g.fillStyle = l; g.fillRect(-45, -380, 90, 760); });
      lighter(g, () => { for (let k = 0; k < 2; k++) put(g, tilted(shaft, .42, 'sha'), 120 + k * 230 + Math.round(Math.sin(t * .23 + k * 3) * 70), 340, 1, 0, .07 + .05 * Math.sin(t * .8 + k * 2)); });
    }
  }

  // ---- assembly ----
  // [brightness, saturation, contrast], then the light mood: [colour from the upper left, alpha, colour from the lower right, alpha]
  const MOOD = [
    [1.12, 1.02, .9, '#ffc56a', .5, '#4a3a98', .4],   // low evening sun over the junk
    [1.1, 1.0, .88, '#8ff8ff', .35, '#143a90', .3],   // deep turquoise day
    [.98, .98, .86, '#ffd08a', .36, '#6a2060', .4],   // dusty afternoon
    [1.2, .98, .86, '#e8ff9a', .34, '#0a5a6a', .4],   // green shade
    [.86, 1.05, .9, '#fff0e0', .2, '#2040a8', .4],    // polar dusk
    [1.08, 1.0, .92, '#ff9a4a', .3, '#4a2478', .4],   // furnace glare in violet dusk
    [.86, 1.12, .86, '#fff0b8', .3, '#3048b8', .4],   // high air
    [1.32, 1.1, .96, '#9a6aff', .2, '#18a0b8', .2],   // nebula
    [.98, 1.0, .88, '#ffb060', .28, '#601878', .4],   // amber and magenta
    [1.25, 1.05, .9, '#58e8ff', .24, '#5a2ab0', .3]   // electric night
  ];
  // Everything alive on the ground is drawn under a thin veil of the place's own dark, so actors and bullets own the bright range.
  const VEIL = THEMES.map(T => rgba(mixHex(T.ramp[1], '#141030', .35), 1)), HAZE = [.14, .14, .16, .16, .2, .34, .14, .06, .2, .18];
  const scenes = new Shelf(); // the few most recent themes
  function world(i) {
    let w = scenes.get(i);
    if (!w) { if (scenes.size > 3) scenes.delete(scenes.keys().next().value); scenes.set(i, w = buildWorld(i)); }
    return w;
  }
  function buildWorld(i) {
    const T = THEMES[i], M = { ripples: [], piers: [], spots: [], crowns: [], cells: [], veins: [], paths: [], river: null, flow: null, hot: [], moon: null };
    const c = SCENES[i](i, T, M), [br, sat, con, c1, a1, c2, a2] = MOOD[i];
    // scaled to device resolution once, so every frame is a straight opaque copy
    const base = mkCanvas(TW * S, TH * S), g = base.getContext('2d', { alpha: false });
    g.imageSmoothingQuality = 'high'; if (canFilter()) { g.filter = `brightness(${br}) saturate(${sat}) contrast(${con})`; g.drawImage(c, 0, 0, base.width, base.height); g.filter = 'none'; } else { const t = toned(c, br, sat, con); g.drawImage(t, 0, 0, base.width, base.height); freeCanvas(t); } g.scale(S, S);
    // the mood light repeats down the loop, so there is no seam
    g.globalCompositeOperation = 'soft-light';
    for (const [col, al, x0] of [[c1, a1, 0], [c2, a2, TW]]) { const l = g.createLinearGradient(x0, 0, TW - x0, 0); l.addColorStop(0, rgba(col, al * 1.6)); l.addColorStop(.75, rgba(col, 0)); g.fillStyle = l; g.fillRect(0, 0, TW, TH); }
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#d2d2da'; g.fillRect(0, 0, TW, TH);
    g.globalCompositeOperation = 'source-over';
    const flow = M.flow && makeFlow(M.flow.mask, M.flow.kind);
    const actors = PLACES[i](M, rng(700 + i));
    return { base, over: null, light: false, actors, flow, moon: M.moon, speed: M.flow && M.flow.speed, sway: M.flow && M.flow.sway };
  }

  function liveWorld(ctx, i, scroll, shift = 0, t = 0, scene) {
    const w = world(i), x = -16 - shift * 12, o = wrap(scroll), sm = ctx.imageSmoothingEnabled, comp = ctx.globalCompositeOperation;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (let k = o - TH; k < H; k += TH) ctx.drawImage(w.base, x, Math.round(k * S) / S, TW, TH);
    if (w.flow) drawFlow(ctx, w.flow, scroll, t, x, w.speed, w.sway);
    if (w.moon) { const y = ((scroll * .35 + w.moon.y) % 1300 + 1300) % 1300 - 180; put(ctx, w.moon.art, w.moon.x - shift * 6, y, 1, Math.sin(t * .1) * .1); }
    for (const a of w.actors) {
      const p = a.p || 1, wy = a.y + scroll * p + (a.vy ? a.vy * t : 0), y = wrap(wy);
      if (y - a.r < H) a.draw(ctx, a.x + x * p + (p - 1) * 16, y, t);
      if (y + a.r > TH) a.draw(ctx, a.x + x * p + (p - 1) * 16, y - TH, t);
    }
    clouds(ctx, i, scroll, t, -shift * 12, true);
    ctx.globalAlpha = HAZE[i]; ctx.fillStyle = VEIL[i]; ctx.fillRect(-40, -40, TW + 60, TH + 80); ctx.globalAlpha = 1;
    // explosions and beams light up the ground
    if (scene && scene.lights) {
      ctx.globalCompositeOperation = 'lighter';
      for (let n = 0; n < Math.min(5, scene.lights.length); n++) {
        const l = scene.lights[n], m = Math.max(l.c[0], l.c[1], l.c[2]); if (m < .06) continue;
        const col = rgbHex([l.c[0] / m * 255, l.c[1] / m * 255, l.c[2] / m * 255].map(v => Math.round(v / 32) * 32));
        const r = Math.min(230, l.r * .75), a = Math.min(.62, m * .24);
        ctx.globalAlpha = a; ctx.imageSmoothingEnabled = false; ctx.drawImage(pool(col), l.x - r, l.y - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    nearLayer(ctx, i, scroll, t, -shift * 8);
    clouds(ctx, i, scroll, t, -shift * 14, false);
    ctx.restore(); ctx.imageSmoothingEnabled = sm; ctx.globalCompositeOperation = comp;
    return true;
  }
  const pool = color => memo('pool' + color, () => { const c = mkCanvas(256, 256), g = ctx2(c); g.drawImage(soft(color), 0, 0, 256, 256); return c; });
  const worldShot = i => memo('shot' + i, () => { const c = mkCanvas(512, 960), g = ctx2(c); g.translate(16, 0); liveWorld(g, i, 0, 0, 3); return c; });

  // weather particles are drawn once into small canvases and copied 1:1
  const WSIZE = [2, 3, 4, 5, 6, 8];
  const wdots = color => memo('wd' + color, () => WSIZE.map(r => { const c = mkCanvas(r * 2 * S, r * 2 * S); ctx2(c).drawImage(soft(color), 0, 0, c.width, c.height); return c; }));
  const streak = (color, len, thick, slant) => memo('wr' + color + len + slant, () => {
    const c = mkCanvas((thick + slant + 1) * S, (len + 1) * S), g = ctx2(c); g.scale(S, S); g.strokeStyle = color; g.lineWidth = thick; g.beginPath(); g.moveTo(slant + thick / 2, 0); g.lineTo(thick / 2, len); g.stroke(); return c;
  });
  function weather(g, i, t) {
    const conf = [['#ffb060', 26, 'ember'], ['#d8f4ff', 36, 'rain'], ['#f0b080', 30, 'dust'], ['#b8ffd8', 30, 'mote'], ['#ffffff', 40, 'snow'], ['#ff8a30', 36, 'ember'], ['#ffffff', 18, 'mote'], ['#cfe4ff', 32, 'star'], ['#ffd070', 30, 'mote'], ['#6fe8ff', 24, 'data']][i];
    const [col, n, kind] = conf, dots = wdots(col), alpha = g.globalAlpha, smoothing = g.imageSmoothingEnabled;
    g.imageSmoothingEnabled = false;
    const put = (c, x, y) => g.drawImage(c, Math.round(x * S) / S, Math.round(y * S) / S, c.width / S, c.height / S);
    for (let k = 0; k < n; k++) {
      const a = LAT[k * 7 + i], b = LAT[k * 13 + 100 + i], c = LAT[k * 29 + 200];
      let x = a * 520 - 20, y, s = 2 + c * 4;
      if (kind === 'rain') { y = (b * 760 + t * (520 + c * 200)) % 760 - 20; x = (x - t * 40 + 5200) % 520 - 20; g.globalAlpha = .28; put(streak(col, c < .5 ? 13 : 18, 1, 2), x, y); continue; }
      if (kind === 'data') { y = (b * 760 + t * (90 + c * 160)) % 760 - 20; g.globalAlpha = .35; put(streak(col, c < .5 ? 8 : 16, 1, 0), x, y); continue; }
      if (kind === 'ember') { y = 740 - (b * 760 + t * (30 + c * 70)) % 760; x += Math.sin(t * (1 + c) + k) * 16; g.globalAlpha = .14 + .2 * Math.abs(Math.sin(t * 3 + k * 2)); s = 1.6 + c * 1.6; }
      else if (kind === 'snow') { y = (b * 760 + t * (36 + c * 70)) % 760 - 20; x += Math.sin(t * .8 + k) * 18; g.globalAlpha = .25 + c * .2; s = 1.5 + c * c * 3; }
      else if (kind === 'star') { y = (b * 760 + t * (20 + c * 160)) % 760 - 20; g.globalAlpha = .22 + c * .22; s = 1.2 + c * 1.4; }
      else { y = (b * 760 + t * (16 + c * 30)) % 760 - 20; x += Math.sin(t * .6 + k * 3) * 24; g.globalAlpha = (.1 + c * .14) * (.6 + .4 * Math.sin(t * 2 + k)); s = 2 + c * 4; }
      let q = 0; while (q < WSIZE.length - 1 && WSIZE[q] < s) q++;
      put(dots[q], x - WSIZE[q], y - WSIZE[q]);
    }
    g.globalAlpha = alpha; g.imageSmoothingEnabled = smoothing;
  }

  // =====================================================================
  // HUD: thin and small. Flat strips, hairline type, no glass and no glow.
  // =====================================================================
  const PIPS = { hull: '#ff5c57', bomb: '#ffb23e', shield: '#4fd3e8', bolt: '#ffcb45', pixel: '#ff6cae' };
  function pipIcon(kind, size, full) {
    return memo('p' + kind + size + full, () => {
      const d = size * 1.3, c = mkCanvas(d * 3, d * 3), g = ctx2(c); g.scale(3, 3); g.translate(d / 2, d / 2); g.scale(size / 25, size / 25); g.lineJoin = 'round';
      const col = PIPS[kind] || '#fff';
      const path = () => {
        g.beginPath();
        const P = a => { for (let i = 0; i < a.length; i += 2) g[i ? 'lineTo' : 'moveTo'](a[i], a[i + 1]); g.closePath(); };
        if (kind === 'hull') { g.moveTo(0, 9); g.bezierCurveTo(-14, -.5, -9.5, -12.5, 0, -4.8); g.bezierCurveTo(9.5, -12.5, 14, -.5, 0, 9); g.closePath(); }
        else if (kind === 'bomb') { g.arc(-1.2, 2.2, 7.4, 0, TAU); P([1.6, -5.6, 4.4, -8.6, 8.4, -5, 5.4, -1.8]); }
        else if (kind === 'shield') { g.moveTo(0, -10); g.lineTo(9, -6.5); g.quadraticCurveTo(9, 5, 0, 10.5); g.quadraticCurveTo(-9, 5, -9, -6.5); g.closePath(); }
        else if (kind === 'bolt') { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 9.6, Math.sin(a) * 9.6); } g.closePath(); g.moveTo(3.8, 0); g.arc(0, 0, 3.8, 0, TAU, true); }
        else { P([-8.5, -8.5, -.8, -8.5, -.8, -.8, -8.5, -.8]); P([.8, -8.5, 8.5, -8.5, 8.5, -.8, .8, -.8]); P([-8.5, .8, -.8, .8, -.8, 8.5, -8.5, 8.5]); P([.8, .8, 8.5, .8, 8.5, 8.5, .8, 8.5]); }
      };
      path(); g.strokeStyle = 'rgba(8,14,26,.88)'; g.lineWidth = 3.6; g.stroke(); path();
      if (full) { g.fillStyle = mixHex(col, '#2a1050', .34); g.fill(); g.save(); path(); g.clip(); g.translate(-2, -2.6); path(); g.fillStyle = col; g.fill(); g.restore(); }
      else { g.fillStyle = 'rgba(12,22,36,.7)'; g.fill(); g.strokeStyle = 'rgba(190,206,222,.6)'; g.lineWidth = 1.2; g.stroke(); }
      return { c, d };
    });
  }
  const hud = {
    text(g, str, x, y, size, align = 'left', color = '#fff') {
      g.save(); g.font = `600 ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.strokeStyle = 'rgba(8,14,26,.9)'; g.lineWidth = Math.max(2.4, size * .13); g.strokeText(str, x, y); g.fillStyle = color; g.fillText(str, x, y);
      g.restore();
    },
    bar(g, x, y, w, h, frac, color) {
      const f = clamp(frac), t = Math.max(2, h * .6), v = y + (h - t) / 2;
      g.fillStyle = 'rgba(8,14,26,.78)'; g.fillRect(x - 1, v - 1, w + 2, t + 2);
      if (f > 0) { g.fillStyle = color; g.fillRect(x, v, w * f, t); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(x + Math.max(0, w * f - 1.5), v, 1.5, t); }
    },
    pip(g, x, y, size, kind, full) { const p = pipIcon(kind, size, !!full); g.imageSmoothingEnabled = true; g.drawImage(p.c, x - p.d / 2, y - p.d / 2, p.d, p.d); },
    panel(g, x, y, w, h) { g.fillStyle = 'rgba(8,14,26,.5)'; g.fillRect(x, y, w, h); }
  };

  // =====================================================================
  // TITLE: a very small machine over a very large place
  // =====================================================================
  const titleCache = new Shelf();
  function titleArt(w, h) {
    const key = w + 'x' + h; let art = titleCache.get(key); if (art) return art;
    const wide = w > h * .95, hz = h * (wide ? .64 : .47), rand = rng(77), res = Math.min(2, 1800 / Math.max(w, h)), u = wide ? h : Math.min(h * .72, w * 1.5); // u = the measure of far things
    const layer = () => { const c = mkCanvas(w * res, h * res), g = ctx2(c); g.scale(res, res); return [c, g]; };
    const haze = '#f3d9b4';
    // sky: deep above, pale and warm along the land
    const [sky, s] = layer(), l = s.createLinearGradient(0, 0, 0, hz);
    for (const [k, c] of [[0, '#1d4f86'], [.35, '#3f86ad'], [.68, '#8fc0bd'], [.9, '#eed9b2'], [1, '#ffe3b4']]) l.addColorStop(k, c);
    s.fillStyle = l; s.fillRect(0, 0, w, h);
    s.globalAlpha = .75; s.drawImage(soft('#fff0cc'), w * .2 - u * .8, hz - u * .55, u * 1.6, u * .8); s.globalAlpha = 1;
    // cumulus: heaps of spheres in a height buffer, lit once and cut into three tones
    const cw = 760, ck = (w + 60) / cw, ch = Math.ceil(hz / ck) + 4, Z = new Float32Array(cw * ch), L = new Float32Array(cw * ch), puff = (x, y, r) => {
      for (let j = Math.max(0, y - r | 0); j < Math.min(ch, y + r); j++) for (let i = Math.max(0, x - r | 0); i < Math.min(cw, x + r); i++) { const dx = (i - x) / r, dy = (j - y) / r, q = 1 - dx * dx - dy * dy; if (q <= 0) continue; const z = Math.sqrt(q) * r + y * .22, k = j * cw + i; if (z > Z[k]) { Z[k] = z; L[k] = -dx * .62 - dy * .74 + Math.sqrt(q) * .12; } }
    };
    const U = u / ck, heap = (x, top, half, n) => { for (let i = 0; i < n; i++) { const a = rand() * 2 - 1, up = Math.pow(rand(), .8) * (1 - Math.abs(a) ** 1.7), y = ch - up * top; puff(x + a * half * (1.08 - up * .6), y, U * (.035 + rand() * .055) * (1.25 - up * .4)); } };
    const X = f => f * cw; heap(X(wide ? .86 : .78), U * .52, U * .42, 150); heap(X(wide ? .6 : .3), U * .22, U * .34, 80); heap(X(.08), U * .3, U * .3, 90); heap(X(.4), U * .12, U * .3, 50);
    const cc = mkCanvas(cw, ch), cg = ctx2(cc), im = cg.createImageData(cw, ch), D = im.data, T3 = [[126, 160, 186], [206, 208, 206], [255, 246, 224]];
    for (let y = 0, j = 0; y < ch; y++) for (let x = 0; x < cw; x++, j += 4) {
      const wx = x + (vn(x / 9, y / 9) - .5) * 9 + (vn(x / 3.4 + 40, y / 3.4) - .5) * 4 | 0, wy = y + (vn(x / 9 + 90, y / 9) - .5) * 9 + (vn(x / 3.4, y / 3.4 + 50) - .5) * 4 | 0; if (wx < 0 || wy < 0 || wx >= cw || wy >= ch) continue;
      const k = wy * cw + wx; if (!Z[k]) continue; const v = L[k] + (vn(x / 22, y / 22 + 70) - .5) * .5, a = smooth(-.12, -.02, v), b = smooth(.3, .4, v), low = smooth(.45, 1, y / ch) * .72;
      for (let c = 0; c < 3; c++) D[j + c] = lerp(lerp(lerp(T3[0][c], T3[1][c], a), T3[2][c], b), [246, 220, 182][c], low); D[j + 3] = 255 * (1 - smooth(.94, 1, y / ch) * .6);
    }
    cg.putImageData(im, 0, 0);
    const [clouds, q] = layer(); q.imageSmoothingQuality = 'high'; q.drawImage(cc, -30, 0, cw * ck, ch * ck);
    // land: ranges cut out of paper, one lit face and one shaded face to every peak
    const [land, g] = layer(), poly2 = (p, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
    const range = (base, amp, step, lit, dark, floor, seed, env = () => 1) => {
      const r = rng(seed), K = []; for (let x = -step, up = 0; x < w + step * 2; x += step * (.55 + r() * .8), up ^= 1) K.push([x, base - amp * env(x / w) * (up ? .4 + r() * .6 : .05 + r() * .25), up]);
      const run = (a, b, n, k) => { const o = []; for (let i = 1; i < n; i++) o.push(lerp(a[0], b[0], (i + (r() - .5) * .5) / n), lerp(a[1], b[1], i / n) + (r() - .35) * Math.abs(b[1] - a[1]) * k); return o; }, R = []; // broken slope between two points
      K.forEach((a, i) => { R.push(i ? run(K[i - 1], a, 5, .16) : []); });
      const P = [-20, floor]; K.forEach((a, i) => P.push(...R[i], a[0], a[1])); poly2([...P, w + step * 2, floor], lit);
      K.forEach((a, i) => { // the shaded face of each peak, its inner edge falling in steps
        if (!a[2] || i > K.length - 2) return; const b = K[i + 1], hh = floor - a[1], back = []; for (let k = 7; k > 0; k--) back.push(a[0] + step * ((k % 2 ? .05 : -.02) + (r() - .5) * .05) * (1 + k * .3) - step * .02 * k, a[1] + hh * k / 7.6);
        poly2([a[0], a[1], ...R[i + 1], b[0], b[1], b[0], floor, ...back], dark);
        const f = K[i - 1]; if (f && r() < .7) { const x = lerp(f[0], a[0], .5), y = lerp(f[1], a[1], .42), q = floor - y; poly2([x, y + q * .12, x + step * .07, y + q * .5, x + step * .03, floor, x - step * .06, floor, x - step * .02, y + q * .55], dark); }
      });
    };
    const veil = (y, dy, a) => { const v = g.createLinearGradient(0, y - dy, 0, y); v.addColorStop(0, rgba(haze, 0)); v.addColorStop(1, rgba(haze, a)); g.fillStyle = v; g.fillRect(0, y - dy, w, dy); };
    range(hz, u * .15, u * .15, '#b9cfc4', '#93b6ba', hz + 2, 5, x => .45 + .75 * Math.abs(Math.sin(x * 5 + 1)));
    veil(hz + 2, u * .1, .75);
    // a broken ring from some older war, taller than the mountains
    const rx = w * (wide ? .79 : .74), ry = hz - u * .06, rr = u * .235, arc = (r0, r1, a0, a1, c) => { g.fillStyle = c; g.beginPath(); g.arc(rx, ry, r1, a0, a1); g.arc(rx, ry, r0, a1, a0, true); g.fill(); };
    g.save(); g.beginPath(); g.rect(0, 0, w, hz + 2); g.clip();
    for (const [a0, a1] of [[2.75, 4.62], [4.72, 5.35], [5.62, 6.6]]) { arc(rr * .8, rr, a0, a1, '#5f8c9d'); arc(rr * .91, rr, a0, Math.min(a1, 5.1), '#a9c4bf'); for (let a = a0 + .2; a < a1 - .1; a += .31) arc(rr * .8, rr * .86, a, a + .1, '#48748a'); }
    g.restore(); veil(hz + 2, u * .06, .95); veil(hz + 2, u * .18, .4); g.fillStyle = mixHex(haze, '#fff0cc', .5); g.fillRect(0, hz + 1, w, u * .06);
    range(hz + u * .05, u * .13, u * .22, '#7fa9a4', '#4f8593', hz + u * .1, 21, x => .25 + 1.2 * Math.abs(x - (wide ? .62 : .5)));
    // the plain, with a river that leads the eye to the ring
    const pl = g.createLinearGradient(0, hz + u * .04, 0, h); pl.addColorStop(0, '#88aa98'); pl.addColorStop(.35, '#4b7f80'); pl.addColorStop(1, '#1b4450'); g.fillStyle = pl; g.fillRect(0, hz + u * .06, w, h);
    const plain = hz + u * .06, deep = h - plain; for (let i = 0; i < 46; i++) { const k = Math.pow(rand(), 1.6), y = plain + k * deep * .8, ww = (30 + rand() * 120) * (.3 + k * 2.4) * u / 800, x = rand() * w; poly2([x - ww, y, x - ww * .2, y - ww * .05, x + ww * .5, y - ww * .02, x + ww, y + ww * .02, x, y + ww * .06], i % 3 ? 'rgba(24,72,84,.34)' : 'rgba(214,222,176,.22)'); }
    const riv = [[.76, 0, .003], [.7, .05, .007], [.78, .13, .014], [.66, .24, .024], [.74, .4, .045], [.86, .62, .08], [.8, 1.05, .15], [.72, 1.4, .2]].map(([x, y, k]) => [w * (wide ? x : x - .08), plain + y * deep, k * w]), side = d => { for (let i = 0, n = riv.length; i < n; i++) { const [x, y, k] = riv[d > 0 ? i : n - 1 - i], X2 = x + d * k; if (!i && d > 0) g.moveTo(X2, y); else { const o = riv[d > 0 ? i - 1 : n - i]; if (!i) g.lineTo(X2, y); else { const px = o[0] + d * o[2], m = (y + o[1]) / 2; g.bezierCurveTo(px, m, X2, m, X2, y); } } } };
    const rg = g.createLinearGradient(0, plain, 0, h); rg.addColorStop(0, '#fff0cc'); rg.addColorStop(.4, '#a9d2cc'); rg.addColorStop(1, '#4f93a4'); g.fillStyle = rg; g.beginPath(); side(1); side(-1); g.closePath(); g.fill();
    veil(plain + deep * .16, u * .12, .32);
    // the dark ledge in front: the words stand on it
    const top = wide ? h * .63 : h * .6, ledge = (dy, c, seed, end) => { const r = rng(seed), P = [-20, h + 20, -20, top + dy]; for (let i = 1; i <= 13; i++) { const k = i / 13, x = w * end * k, y = wide ? top + dy + (h * 1.02 - top - dy) * Math.pow(k, 2.1) : top + dy + Math.sin(k * 5) * h * .012; P.push(x - w * end * (.02 + .05 * r()), y - h * (.004 + .016 * r()), x, y + h * .012 * r()); } P.push(w * end + 20, h + 20); poly2(P, c); };
    ledge(-h * .035, '#1d4a56', 8, wide ? .9 : 1.05); ledge(0, '#0f2d39', 9, wide ? .8 : 1.05); ledge(h * .05, '#0a212c', 10, wide ? .7 : 1.05);
    // the hero, painted at the size it is shown
    const mh = wide ? h * .135 : Math.min(w * .25, h * .13), sc = clamp(mh / 76 * res, 1, 4), r = hero(mechParts(), { S: sc, pad: 5, contact: 0, bounce: [250, 214, 160] }), hc = pulse(r, [.8])[0];
    const flock = silhouette(sprite('mini_gunship').frames[0], '#1f4a74');
    art = { sky, clouds, land, wide, u, hz, hero: hc, r, k: mh / 76, x: w * (wide ? .57 : .55), y: h * (wide ? .3 : .235), flock };
    if (titleCache.size > 1) titleCache.clear(); titleCache.set(key, art); return art;
  }
  function title(g, w, h, t) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); const a = titleArt(w, h), k = a.k, dy = Math.sin(t * .8) * a.u * .006, x = a.x + Math.sin(t * .31) * a.u * .008, y = a.y + dy, rot = .62 + Math.sin(t * .5) * .03;
    g.save(); g.imageSmoothingEnabled = true; g.drawImage(a.sky, 0, 0, w, h); g.drawImage(a.clouds, Math.sin(t * .05) * a.u * .012, 0, w, h);
    // the welcome party, far off
    for (let i = 0; i < 5; i++) { const q = Math.abs(i - 2), s = a.u * .024, fx = w * (a.wide ? .755 : .78) + (i - 2) * s * 1.7 - t % 60 * a.u * .0004, fy = h * (a.wide ? .1 : .055) + q * s * .8 + Math.sin(t * .7 + i) * 1.5; g.globalAlpha = .8; g.drawImage(a.flock, fx - s / 2, fy - s / 2, s, s * a.flock.height / a.flock.width); }
    g.globalAlpha = 1; g.drawImage(a.land, 0, 0, w, h);
    // vapour from the two engines, thinning out towards the horizon it came from
    const cs = Math.cos(rot), sn = Math.sin(rot), at = (px, py) => [x + (px * cs - py * sn) * k, y + (px * sn + py * cs) * k], ex = w * (a.wide ? .2 : .02), ey = a.hz - a.u * (a.wide ? .1 : .06);
    for (const s of [-1, 1]) { const [ax, ay] = at(s * 8.5, 38), wd = k * 3.6, bx = ax - sn * a.u * .2, by = ay + cs * a.u * .16, l = g.createLinearGradient(ax, ay, ex, ey); l.addColorStop(0, 'rgba(255,255,255,.95)'); l.addColorStop(.4, 'rgba(255,250,236,.6)'); l.addColorStop(1, 'rgba(255,246,226,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(ax - cs * wd * .5, ay - sn * wd * .5); g.quadraticCurveTo(bx - wd * .7, by - wd, ex, ey + s * 2); g.quadraticCurveTo(bx + wd * .7, by + wd, ax + cs * wd * .5, ay + sn * wd * .5); g.fill(); }
    g.translate(x, y); g.rotate(rot); g.scale(k, k);
    for (const s of [-1, 1]) flame(g, s * 8.5, 35, 15, t + s);
    g.drawImage(a.hero, a.r.x0, a.r.y0, a.r.W / a.r.sc, a.r.H / a.r.sc);
    g.restore();
  }

  ERAS[4] = {
    name: 'HD', px: .5, smoothWorld: false, // world canvases are already at device resolution
    fonts: ['600 16px "Chakra Petch"', '700 16px "Chakra Petch"'],
    fontUrl: 'https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600&family=Chakra+Petch:wght@500;600;700&display=swap',
    sprite, bullet, boom, spark, beam, bolt, telegraph, ring, flame, shield, charge, danger, world, liveWorld, worldShot, weather, title, hud,
    // tells draw.js this is not a real-time 3D pack (its top layer check asks for live.ok)
    live: { ok: () => false }, limbs: 'own', shadows: { dx: 14, dy: 24, alpha: .3, scale: .9 }
  };
}
