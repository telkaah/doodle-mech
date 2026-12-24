// Era 4: HD remaster. Software-lit sprites, pre-rendered volumetric effects, painterly terrain, glass HUD.
{
  const S = 2; // device px per logical px
  const FONT = '"Chakra Petch", "Rajdhani", "Segoe UI", system-ui, sans-serif';
  const memoMap = new Map(), memo = (k, f) => { let v = memoMap.get(k); if (v === undefined) memoMap.set(k, v = f()); return v; };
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
  // SPRITE RENDERER: every part is bevelled, lit, shadowed and detailed per device pixel
  // =====================================================================
  const nrm = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
  const LIGHT = nrm(-.55, -.68, .5), HALF = nrm(LIGHT[0], LIGHT[1], LIGHT[2] + 1);
  const METAL = { w: 1, d: .7 };

  function render(parts, pal, o) {
    const sc = o.S || 2, pad = o.pad === undefined ? 10 : o.pad, bank = o.bank || 0;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of parts) for (let i = 0; i < q.p.length; i += 2) { x0 = Math.min(x0, q.p[i]); x1 = Math.max(x1, q.p[i]); y0 = Math.min(y0, q.p[i + 1]); y1 = Math.max(y1, q.p[i + 1]); }
    x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    const W = Math.ceil((x1 - x0) * sc), H = Math.ceil((y1 - y0) * sc), N = W * H;
    const R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N), A = new Float32Array(N), U = new Float32Array(N).fill(99), E = new Float32Array(N);
    const gc = hexRgb(pal.g || '#8ff3ff'), rand = rng(o.seed || 7);
    const margin = Math.min(Math.ceil(9 * sc), sc > 3 ? Math.ceil(12 + sc * 2.5) : 99), isc = 1 / sc;

    // paint a colour over one pixel
    const put = (i, r, g, b, a) => { const k = 1 - a; R[i] = r * a + R[i] * k; G[i] = g * a + G[i] * k; B[i] = b * a + B[i] * k; A[i] = a + A[i] * k; };
    // small shaded dome (rivet) or lamp, in pixel coordinates
    function dot(cx, cy, r, col, glow) {
      const m = glow ? r * 5 : r + 2;
      for (let y = Math.max(0, cy - m | 0); y < Math.min(H, cy + m + 1); y++) for (let x = Math.max(0, cx - m | 0); x < Math.min(W, cx + m + 1); x++) {
        const i = y * W + x, dx = x + .5 - cx, dy = y + .5 - cy, d = Math.hypot(dx, dy), cov = clamp(r - d + .5);
        if (glow) { const e = Math.exp(-Math.max(0, d - r) / (r * 1.5)) * .7; if (e > E[i] && A[i] > 0) E[i] = e; const k = clamp(1 - d / r); if (cov) put(i, lerp(col[0], 255, k), lerp(col[1], 255, k), lerp(col[2], 255, k), cov * A[i]); }
        else {
          if (A[i] <= 0) continue;
          const sh = clamp(r + 1.2 - Math.hypot(dx - .5 * r, dy - .6 * r)) * (1 - cov) * .5; if (sh) { R[i] *= 1 - sh; G[i] *= 1 - sh; B[i] *= 1 - sh; }
          if (cov) { const l = .75 - (dx * .5 + dy * .65) / r * .6 + Math.max(0, 1 - Math.hypot(dx + r * .35, dy + r * .4) / (r * .5)) * .7; put(i, col[0] * l, col[1] * l, col[2] * l, cov * A[i]); }
        }
      }
    }

    for (let qi = 0; qi < parts.length; qi++) {
      const q = parts[qi], p = [];
      let px0 = 1e9, py0 = 1e9, px1 = -1e9, py1 = -1e9;
      for (let i = 0; i < q.p.length; i += 2) {
        const mx = q.p[i] * (1 - .065 * Math.abs(bank)) + bank * (q.z - 12) * .2;
        const x = (mx - x0) * sc, y = (q.p[i + 1] - y0) * sc; p.push(x, y);
        px0 = Math.min(px0, x); px1 = Math.max(px1, x); py0 = Math.min(py0, y); py1 = Math.max(py1, y);
      }
      const emissive = q.c === 'g';
      const bx0 = Math.max(0, Math.floor(px0 - margin)), by0 = Math.max(0, Math.floor(py0 - margin)), bx1 = Math.min(W, Math.ceil(px1 + margin)), by1 = Math.min(H, Math.ceil(py1 + margin));
      const bw = bx1 - bx0, bh = by1 - by0; if (bw <= 0 || bh <= 0) continue;
      const F = new Float32Array(bw * bh), NX = new Float32Array(bw * bh), NY = new Float32Array(bw * bh);
      let inr = 0;
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const k = y * bw + x, X = bx0 + x + .5, Y = by0 + y + .5;
        // far outside the box: a cheap box distance is enough
        const ex = Math.max(px0 - X, X - px1), ey = Math.max(py0 - Y, Y - py1);
        if (ex > margin * .8 || ey > margin * .8) { F[k] = Math.max(ex, ey); continue; }
        const d = sdPoly(p, X, Y); F[k] = d; NX[k] = sdPoly.nx; NY[k] = sdPoly.ny; if (-d > inr) inr = -d;
      }
      const inu = inr * isc, wU = (px1 - px0) * isc, hU = (py1 - py0) * isc, area = wU * hU;
      const bevel = Math.max(.6, Math.min(o.bevel || 3.4, inu * .85));
      const big = inu > 3.6 && !emissive, inset = Math.min(3.1, inu * .42);
      const col = hexRgb(pal[q.c] || pal.a), metal = METAL[q.c] || 0;
      const cx = (px0 + px1) / 2, cy = (py0 + py1) / 2, hx = (px1 - px0) / 2 || 1, hy = (py1 - py0) / 2 || 1;
      // a couple of straight seams across larger plates
      const seams = [];
      if (big && area > 260 && !q.disc) { const n = Math.min(3, area / 500 | 0) + 1; for (let s = 0; s < n; s++) seams.push(rand() < .65 ? [1, cy + (rand() - .5) * hy * 1.3] : [0, cx + (rand() - .5) * hx * 1.3]); }
      // insect wings: glassy iridescent membrane with veins fanning from the root
      let root = null;
      if (o.membrane && q.c === 'w' && q.z <= 4) for (let v = 0; v < p.length; v += 2) if (!root || Math.abs(q.p[v]) < root[2]) root = [p[v], p[v + 1], Math.abs(q.p[v])];
      // shadow cast onto what lies below
      const lift = Math.round(clamp(q.z * .14, 1, 3.2) * sc), soft = 2.2 * sc;
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const k = y * bw + x, i = (by0 + y) * W + bx0 + x, d = F[k];
        if (d * isc < U[i]) U[i] = d * isc;
        if (A[i] > 0 && d > -.5 && !emissive) {
          const sx = x - (lift * .7 | 0), sy = y - lift;
          const sd = sx >= 0 && sy >= 0 ? F[sy * bw + sx] : 99;
          let sh = clamp(.5 - sd / soft) * .45;
          const ao = d < 2.5 * sc ? (1 - Math.max(0, d) / (2.5 * sc)) * .38 : 0;
          if (ao > sh) sh = ao;
          if (sh) { R[i] *= 1 - sh; G[i] *= 1 - sh * .97; B[i] *= 1 - sh * .88; }
        }
        if (emissive) { const e = d > 0 ? Math.exp(-d / (2.4 * sc)) * clamp((margin * .75 - d) / (margin * .35)) : .35; if (e > E[i]) E[i] = e; } // the halo must die out inside the box
        if (d >= .5) continue;
        const cov = d <= -.5 ? 1 : .5 - d, X = bx0 + x + .5, Y = by0 + y + .5, du = Math.max(0, -d * isc);
        let r, g, b;
        if (emissive) {
          const t = smooth(.05, .75, du / Math.max(.6, inu));
          r = lerp(col[0], 255, t); g = lerp(col[1], 255, t); b = lerp(col[2], 255, t);
        } else {
          let nx, ny;
          if (q.disc) {
            const ux = (X - cx) / hx, uy = (Y - cy) / hy, rr = Math.min(1, ux * ux + uy * uy), e = du < bevel * .6 ? 1 - du / (bevel * .6) : 0;
            nx = ux * (.42 + .4 * rr + .12 * e); ny = uy * (.42 + .4 * rr + .12 * e);
          } else {
            const t = du < bevel ? 1 - du / bevel : 0, tilt = t * (.55 + .45 * t);
            nx = NX[k] * tilt * .96 + (X - cx) / hx * .2; ny = NY[k] * tilt * .96 + (Y - cy) / hy * .24;
          }
          nx += bank * .17;
          let n2 = nx * nx + ny * ny; if (n2 > .96) { const m = Math.sqrt(.96 / n2); nx *= m; ny *= m; n2 = .96; }
          const nz = Math.sqrt(1 - n2);
          const diff = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
          let spec = Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]); spec *= spec; spec *= spec; spec *= spec; spec *= spec; // ^16
          const hard = spec * spec * spec; // ^48
          const ex = o.exposure || 1, amb = o.hero ? .08 : 0;
          r = col[0] * (.3 + amb + diff * .92) * ex; g = col[1] * (.33 + amb + diff * .9) * ex; b = col[2] * (.42 + amb + diff * .86) * ex;
          if (o.hero && q.c === 'a') { const w = .22 + .55 * clamp((diff - .25) * 1.8); r = lerp(r, 252, w); g = lerp(g, 254, w); b = lerp(b, 255, w); }
          if (metal) {
            const ry = 2 * nz * ny + (Y - cy) / hy * .45 + (X - cx) / hx * .2; // fake reflected sky / horizon / ground
            const sky = clamp(-ry * 1.3), hor = clamp(1 - Math.abs(ry - .12) * 4.5), gnd = clamp(ry - .4);
            r += metal * (sky * 70 - hor * 55 + gnd * 75); g += metal * (sky * 90 - hor * 55 + gnd * 40); b += metal * (sky * 125 - hor * 45 + gnd * 10);
          }
          const sk = spec * (metal ? 75 : 46) + hard * (metal ? 190 : 140); r += sk; g += sk; b += sk * .96;
          const rim = Math.max(0, nx * .6 + ny * .8) * (1 - nz) * 1.5; r += rim * 40; g += rim * 150; b += rim * 210;
          if (o.detail !== false && !root) {
            const ux = X * isc, uy = Y * isc;
            const grime = .9 + vn(ux * .11 + qi * 7, uy * .11) * .2; r *= grime; g *= grime; b *= grime;
            if (vn((ux + uy) * 1.1, (ux - uy) * .09 + qi) > .79) { r += 24; g += 24; b += 26; }
            if (du < 1 && du > .12) { const w = vn(ux * .5 + 31, uy * .5); if (w > .66) { const m = (w - .66) * 2.4; r = lerp(r, 225, m); g = lerp(g, 222, m); b = lerp(b, 215, m); } }
            if (big) {
              const v = du - inset;
              if (v > -.26 && v < .26) { const k = o.hero ? .66 : .5; r *= k; g *= k; b *= k + .07; }
              else if (v >= .26 && v < .72) { const l = NX[k] + NY[k] > 0 ? 34 : -8; r += l; g += l; b += l; }
              else if (v > .72) for (const s of seams) {
                const dd = ((s[0] ? Y : X) - s[1]) * isc;
                if (dd > -.28 && dd < .22) { r *= .55; g *= .55; b *= .62; } else if (dd >= .22 && dd < .7) { r += 22; g += 22; b += 24; }
              }
            }
            if (du < .55) { const k = o.hero ? .84 : .74; r *= k; g *= k; b *= k + .04; } // crisp edge between plates
            if (sc > 4) { // close-up only: brushed grain, hairline service panels, pitting
              const br = vn(ux * 14, uy * 1.6 + qi); r += (br - .5) * 16; g += (br - .5) * 16; b += (br - .5) * 18;
              if (big && du > inset + .8) {
                const gx = (ux + qi * 1.7) % 4.6, gy = (uy + qi * 2.3) % 6.2, on = vn(Math.floor((ux + qi * 1.7) / 4.6) + qi * 3, Math.floor((uy + qi * 2.3) / 6.2)) > .52;
                if (on && (Math.abs(gx) < .14 || Math.abs(gy) < .14)) { r *= .66; g *= .66; b *= .72; } else if (on && (Math.abs(gx - .26) < .1 || Math.abs(gy - .26) < .1)) { r += 20; g += 20; b += 22; }
              }
              if (vn(ux * 5, uy * 5 + 9) > .86) { r *= .86; g *= .86; b *= .88; }
            }
          }
          r = r > 255 ? 255 : r < 0 ? 0 : r; g = g > 255 ? 255 : g < 0 ? 0 : g; b = b > 255 ? 255 : b < 0 ? 0 : b;
        }
        let cv = cov;
        if (root) {
          const dx = X - root[0], dy = Y - root[1], dist = Math.hypot(dx, dy) * isc, an = Math.atan2(dy, dx);
          const vein = Math.abs(Math.sin(an * 11 + Math.sin(dist * .09) * 1.6)) * dist < 4.2 || du < 1 || (dist + Math.sin(an * 5) * 3) % 13 < .5;
          const hue = dist * .11 + an * 2;
          if (vein) { r *= .52; g *= .56; b *= .64; } else { r += Math.sin(hue) * 34; g += Math.sin(hue + 2.1) * 30; b += Math.sin(hue + 4.2) * 34; cv *= .72 + .2 * clamp(1 - du / 4); }
          r = clamp(r, 0, 255); g = clamp(g, 0, 255); b = clamp(b, 0, 255);
        }
        put(i, r, g, b, cv);
        E[i] *= emissive ? 1 : 1 - cov * .72; // plates above an emitter only catch a little of its light
      }
      // bolts at the corners, vents and status lamps
      if (o.detail !== false && big && !root && inu > 4.2) {
        const ccx = cx, ccy = cy, pts = [];
        if (q.disc) { if (inu > 8) for (let a = 0; a < 6; a++) pts.push(cx + Math.cos(a * TAU / 6 + .4) * (hx - 2.1 * sc), cy + Math.sin(a * TAU / 6 + .4) * (hy - 2.1 * sc)); }
        else for (let v = 0; v < p.length; v += 2) { const dx = ccx - p[v], dy = ccy - p[v + 1], l = Math.hypot(dx, dy) || 1; pts.push(p[v] + dx / l * 3 * sc, p[v + 1] + dy / l * 3 * sc); }
        let last = null;
        for (let v = 0; v < pts.length; v += 2) {
          if (sdPoly(p, pts[v], pts[v + 1]) > -1.5 * sc) continue;
          if (last && Math.hypot(pts[v] - last[0], pts[v + 1] - last[1]) < 5 * sc) continue;
          last = [pts[v], pts[v + 1]]; dot(pts[v], pts[v + 1], .75 * sc, mixRgb(col, [215, 220, 230], .55), false);
        }
        if (area > 420 && !q.disc && q.c !== 'c') {
          for (let tries = 0, done = 0; tries < 14 && done < (area > 1400 ? 2 : 1); tries++) {
            const vx = lerp(px0, px1, rand()), vy = lerp(py0, py1, rand()), vw = (3 + rand() * 3) * sc;
            if (sdPoly(p, vx, vy) > -(vw * .7 + 3.6 * sc) * .8) continue;
            done++;
            for (let s = -1; s <= 1; s++) for (let y = -sc * .7 | 0; y <= sc * 1.3; y++) for (let x = -vw / 2 | 0; x < vw / 2; x++) {
              const X = vx + x | 0, Y = vy + s * 2.4 * sc + y | 0; if (X < 0 || Y < 0 || X >= W || Y >= H || sdPoly(p, X, Y) > -sc) continue;
              const i = Y * W + X; if (y > sc * .6) put(i, 190, 200, 215, .4); else put(i, 8, 10, 18, .82);
            }
          }
          if (o.lamps) for (let tries = 0, done = 0; tries < 12 && done < 2; tries++) {
            const vx = lerp(px0, px1, rand()), vy = lerp(py0, py1, rand()); if (sdPoly(p, vx, vy) > -3.4 * sc) continue;
            done++; dot(vx, vy, .9 * sc, done === 1 ? gc : hexRgb(pal.c || '#ff5238'), true);
          }
        }
      }
    }

    if (o.decals) o.decals({ put, dot, W, H, A, sc, px: x => (x - x0) * sc, py: y => (y - y0) * sc });

    // assemble: lit base over a thin dark contour and a soft drop shadow
    const base = mkCanvas(W, H), bg = ctx2(base), img = bg.createImageData(W, H), D = img.data;
    const glow = mkCanvas(W, H), gg = ctx2(glow), gimg = gg.createImageData(W, H), GD = gimg.data;
    const sx = Math.round((o.spin ? 0 : 2.6) * sc), sy = Math.round((o.spin ? 0 : 4.2) * sc), shadowK = o.shadow === undefined ? .3 : o.shadow;
    const rimK = o.rim || 0, contactK = o.contact || 0;
    let glows = false;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      let a = A[i];
      // thin cool rim where the silhouette faces the light
      if (rimK && a > .4 && U[i] > -1.15 && x > 0 && y > 0 && x < W - 1 && y < H - 1) {
        const ux = U[i + 1] - U[i - 1], uy = U[i + W] - U[i - W], len = Math.hypot(ux, uy);
        if (len > 1e-4) {
          const k = clamp((-.6 * ux - .8 * uy) / len + .12) * clamp((U[i] + 1.15) * 2.2) * rimK;
          if (k > 0) { R[i] += (205 * a - R[i]) * k; G[i] += (248 * a - G[i]) * k; B[i] += (255 * a - B[i]) * k; }
        }
      }
      const near = clamp(1 - U[i] / 3.6), contact = near * near * contactK;
      const edge = clamp(1.25 - U[i] / .75) * .88;
      const su = x >= sx && y >= sy ? U[i - sy * W - sx] : 99;
      const drop = clamp(1 - (su + 1) / 5) * shadowK;
      const under = Math.max(edge, drop, contact) * (1 - a), ta = a + under;
      if (ta > .004) { const j = i * 4; D[j] = (R[i] + 9 * under) / ta; D[j + 1] = (G[i] + 7 * under) / ta; D[j + 2] = (B[i] + 18 * under) / ta; D[j + 3] = ta * 255; }
      let e = E[i]; if (e > .02) {
        const ex = Math.min(x, y, W - 1 - x, H - 1 - y); if (ex < 3 * sc) e *= ex / (3 * sc);
        const j = i * 4, hot = e * e * .35; GD[j] = lerp(gc[0], 255, hot); GD[j + 1] = lerp(gc[1], 255, hot); GD[j + 2] = lerp(gc[2], 255, hot); GD[j + 3] = e * (A[i] > .6 ? 130 : 165); glows = true;
      }
    }
    bg.putImageData(img, 0, 0); gg.putImageData(gimg, 0, 0);
    let mask = null;
    if (o.mask) { mask = mkCanvas(W, H); const q = ctx2(mask), m = q.createImageData(W, H); for (let i = 0; i < N; i++) m.data[i * 4 + 3] = A[i] * 255; q.putImageData(m, 0, 0); }
    return { base, glow: glows ? glow : null, mask, x0, y0, W, H, sc };
  }
  function pulse(r, levels) {
    return levels.map(a => { const c = mkCanvas(r.W, r.H), g = ctx2(c); g.drawImage(r.base, 0, 0); if (r.glow) { g.globalAlpha = a; g.drawImage(r.glow, 0, 0); } return c; });
  }

  // ---- hand detail for the hero ----
  const circle = (x, y, r, n = 14) => { const o = []; for (let i = 0; i < n; i++) o.push(x + Math.cos((i + .5) / n * TAU) * r, y + Math.sin((i + .5) / n * TAU) * r); return o; };
  const boxP = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
  function mechParts() {
    const out = MODELS.mech.parts.slice();
    const add = (c, z, p, disc) => out.push({ c, z, p, disc });
    const both = (c, z, p, disc) => { add(c, z, p, disc); add(c, z, p.map((v, i) => i % 2 ? v : -v), disc); };
    // gun barrels: collars and muzzles
    both('w', 10, boxP(15.4, -30.6, 6.2, 2.4)); both('d', 11, boxP(17.3, -31.6, 2.4, 3)); both('w', 9, boxP(15.8, -25.4, 5.4, 1.2)); both('g', 10, boxP(18, -23, 1, 5));
    // missile pods on the pauldrons
    both('d', 20, [15.5, -9, 24, -10.5, 23, -3.5, 17, -2]);
    both('c', 21, circle(18, -5.6, 1.35), true); both('c', 21, circle(21.4, -6.6, 1.35), true);
    both('w', 20, [11.5, -15.2, 20.5, -16.6, 20.8, -15, 11.8, -13.6]);
    // chest intakes and reactor housing
    both('d', 15, [6.4, -7, 11, -5.6, 9.8, -1.2, 6.2, -2.4]); both('w', 17, [6.8, -5.4, 10, -4.4, 9.8, -3.6, 6.8, -4.6]); both('w', 17, [6.6, -3.6, 9.6, -2.8, 9.4, -2, 6.6, -2.8]);
    add('d', 18, circle(0, -1, 5.8, 8)); add('w', 20, circle(0, -1, 4.7, 16), true); add('d', 21, circle(0, -1, 3.8, 16), true); add('g', 22, circle(0, -1, 2.9), true);
    // belly plates
    both('w', 17, [1, 5.6, 3.8, 5.6, 3.2, 8.4, 1, 8.4]); add('d', 9, boxP(-7.6, 12, 15.2, 2.4)); add('w', 10, boxP(-2.4, 11.4, 4.8, 4.2));
    // knees, pistons, toes
    both('d', 7, boxP(6.4, 14, 2.2, 7)); both('w', 8, boxP(10.8, 14, 1.4, 9));
    both('a', 9, [5.4, 19.5, 12.4, 19.8, 12.8, 25, 9.4, 28, 5.6, 25.4]); both('d', 10, circle(9.1, 23, 2.3), true); both('g', 11, circle(9.1, 23, .95), true);
    both('a', 7, [4.6, 33.4, 12, 33.4, 11.4, 35.4, 5.4, 35.4]);
    // wing flaps and tip lamps
    both('d', 7, [16, 11, 25.6, 15, 26.4, 18, 17, 13.8]); both('g', 8, circle(26.3, 18.6, 1.1), true);
    both('a', 7, [13, 5, 19, 7.6, 18.6, 9.2, 13, 7.2]);
    // head: cheek plates, brow, antenna tips
    both('d', 22, [4.6, -12, 6.4, -11, 4.2, -7.4, 2.6, -8]); add('w', 25, [-1, -19.2, 1, -19.2, .7, -17.4, -.7, -17.4]); add('g', 25, boxP(-4, -16.2, 8, 1.5));
    both('g', 23, circle(10.6, -27.4, .9), true); both('d', 22, circle(2.2, -9, .8), true);
    return out;
  }
  const DIGITS = { 0: '111101101101111', 7: '111001010010010' };
  function mechDecals(bank) {
    return ({ put, A, W, H, sc, px, py }) => {
      const mx = (x, z) => px(x * (1 - .065 * Math.abs(bank)) + bank * (z - 12) * .2);
      const paint = (x, y, w, h, r, g, b, a) => { for (let j = y | 0; j < y + h; j++) for (let i = x | 0; i < x + w; i++) if (i >= 0 && j >= 0 && i < W && j < H && A[j * W + i] > .9) put(j * W + i, r, g, b, a); };
      const u = sc * .75; let ox = mx(-19.6, 17);
      for (const ch of '07') { for (let k = 0; k < 15; k++) if (DIGITS[ch][k] === '1') paint(ox + k % 3 * u, py(-9.6) + (k / 3 | 0) * u, Math.ceil(u), Math.ceil(u), 40, 56, 100, .92); ox += u * 4; }
      for (let k = 0; k < 4; k++) paint(mx(11 + k * 2.6, 5), py(9 + k * 1.1), 1.1 * sc, 3 * sc, 255, 236, 190, .85);
      paint(mx(-8, 13), py(7.6), 4 * sc, .8 * sc, 40, 70, 150, .9); paint(mx(-8, 13), py(9), 2.6 * sc, .8 * sc, 40, 70, 150, .9);
    };
  }
  const HERO_PAL = { a: '#f8faff', b: '#2a7cff', c: '#ff2418', d: '#4a5572', w: '#ffd044', g: '#39eaff' };
  function mechRender(bank, sc, pad, shadow) {
    const game = shadow === undefined; // the title art adds its own light
    return render(mechParts(), HERO_PAL, { S: sc, pad, bank, seed: 11, bevel: 2.6, hero: true, exposure: game ? 1.42 : 1.1, rim: game ? .85 : .5, contact: game ? .62 : 0, decals: mechDecals(bank), shadow });
  }

  const FRAMES = [.55, .72, .92, .72];
  // frames of one lit picture: lamps and engines breathe, a band of light travels across the armour.
  // The band lives in model space, so all joints of a rig share one sweep. Frames are made when first shown.
  let band = null;
  function living(r, box, LIVE = 10) {
    const frames = [], u0 = box[0] + box[1] * .6 - 16, span = (box[2] + box[3] * .6 + 16 - u0) * 1.5;
    for (let f = 0; f < LIVE; f++) {
      let made = null;
      Object.defineProperty(frames, f, { enumerable: true, configurable: true, get() {
        if (made) return made;
        made = mkCanvas(r.W, r.H); const g = ctx2(made); g.drawImage(r.base, 0, 0);
        if (r.glow) { g.globalAlpha = .45 + .55 * (.5 - .5 * Math.cos(f / LIVE * TAU)); g.drawImage(r.glow, 0, 0); g.globalAlpha = 1; }
        const q = (u0 + span * f / LIVE - r.x0 - r.y0 * .6) * r.sc, half = 17 * r.sc; // position along (1, .6)
        if (q + half > 0 && q - half < r.W + r.H * .6) {
          if (!band || band.width < r.W || band.height < r.H) band = mkCanvas(Math.max(r.W, band ? band.width : 0), Math.max(r.H, band ? band.height : 0));
          const b = ctx2(band); b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, band.width, band.height);
          const l = b.createLinearGradient((q - half) / 1.36, (q - half) * .6 / 1.36, (q + half) / 1.36, (q + half) * .6 / 1.36);
          l.addColorStop(0, 'rgba(150,220,255,0)'); l.addColorStop(.42, 'rgba(170,230,255,.32)'); l.addColorStop(.56, 'rgba(255,255,255,.9)'); l.addColorStop(.62, 'rgba(255,240,220,.3)'); l.addColorStop(1, 'rgba(255,220,180,0)');
          b.fillStyle = l; b.fillRect(0, 0, r.W, r.H); b.globalCompositeOperation = 'destination-in'; b.drawImage(r.mask, 0, 0);
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5; g.drawImage(band, 0, 0, r.W, r.H, 0, 0, r.W, r.H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        }
        return made;
      } });
    }
    return frames;
  }
  // hand detail of the hero, given to whichever joint carries the plate underneath
  function heroParts(m) {
    const all = mechParts(), mine = new Set(m.parts), out = m.parts.slice();
    const host = (x, y) => { let best = null, z = -1e9, near = 1e9, n = null; for (const q of MODELS.mech.parts) { const d = sdPoly(q.p, x, y); if (d < 0 && q.z >= z) { z = q.z; best = q; } if (d < near) { near = d; n = q; } } return best || (near < 2 ? n : null); };
    for (const q of all.slice(MODELS.mech.parts.length)) { let x = 0, y = 0; for (let i = 0; i < q.p.length; i += 2) { x += q.p[i]; y += q.p[i + 1]; } const h = host(x * 2 / q.p.length, y * 2 / q.p.length); if (h && mine.has(h)) out.push(q); }
    return { parts: out, decals: mine.has(host(-16, -7)) || mine.has(host(14, 10)) };
  }
  function sprite(name) {
    return memo('s' + name, () => {
      const m = MODELS[name], root = m.base || name, box = MODELS[root].box;
      const wrap = (r, frames, fps) => ({ frames, fps, px: .5, smooth: true, w: r.W / S, h: r.H / S, ox: -r.x0, oy: -r.y0 });
      if (name === 'mech') {
        const game = bank => render(mechParts(), HERO_PAL, { S, pad: 10, bank, seed: 11, bevel: 2.6, hero: true, exposure: 1.42, rim: .9, contact: .62, decals: mechDecals(bank), mask: true });
        const level = living(game(0), box), banks = [];
        // lean poses are built the first time they are asked for
        [-2, -1, 0, 1, 2].forEach(b => Object.defineProperty(banks, b + 2, { enumerable: true, get: () => b ? memo('mb' + b, () => living(game(b), box)) : level }));
        return Object.assign(wrap(mechFrame(), level, 11), { banks });
      }
      if (root === 'mech') {
        const h = heroParts(m), r = render(h.parts, HERO_PAL, { S, pad: 9, seed: 11, bevel: 2.6, hero: true, exposure: 1.42, rim: .9, contact: .4, shadow: .2, decals: h.decals ? mechDecals(0) : null, mask: true });
        return wrap(r, living(r, box), 11);
      }
      const small = m.group === 'bullets', world = m.group === 'world', boss = !!m.boss || root.startsWith('mini_'), alive = m.group === 'enemies' || m.group === 'mech';
      const lit = world ? {} : small ? { exposure: 1.15 } : { exposure: boss ? 1.28 : 1.32, rim: boss ? .6 : .75, contact: .5 };
      const r = render(m.parts, m.pal, { ...lit, S, pad: m.boss ? 13 : small ? 8 : 9, seed: hashStr(name), spin: m.spin, lamps: boss, membrane: /wasp|mantis|hive/.test(name), bevel: m.boss ? 4.6 : boss ? 4 : small ? 2.4 : 3.2, shadow: world ? 0 : small ? .12 : .3, detail: true, mask: alive });
      if (alive) return wrap(r, living(r, box, boss ? 8 : 10), boss ? 10 : 13);
      return wrap(r, r.glow && !world ? pulse(r, FRAMES) : pulse(r, [.7]), r.glow && !world ? 9 : 1);
    });
  }
  // size and origin of the mech without building a second picture of it
  const mechFrame = () => { const b = mechParts().reduce((a, q) => { for (let i = 0; i < q.p.length; i += 2) { a[0] = Math.min(a[0], q.p[i]); a[1] = Math.min(a[1], q.p[i + 1]); a[2] = Math.max(a[2], q.p[i]); a[3] = Math.max(a[3], q.p[i + 1]); } return a; }, [1e9, 1e9, -1e9, -1e9]); return { W: Math.ceil((b[2] - b[0] + 20) * S), H: Math.ceil((b[3] - b[1] + 20) * S), x0: b[0] - 10, y0: b[1] - 10 }; };

  // =====================================================================
  // ENEMY BULLETS: white core, saturated ring, thin dark edge, soft halo
  // =====================================================================
  function shapePath(g, type, r) {
    g.beginPath();
    if (type === 'needle') { g.moveTo(0, -r * 2.1); g.bezierCurveTo(r * .5, -r * 1.3, r * .85, -r * .3, r * .72, r * .7); g.quadraticCurveTo(r * .55, r * 1.55, 0, r * 1.6); g.quadraticCurveTo(-r * .55, r * 1.55, -r * .72, r * .7); g.bezierCurveTo(-r * .85, -r * .3, -r * .5, -r * 1.3, 0, -r * 2.1); }
    else if (type === 'shard') { g.moveTo(0, -r * 1.75); g.lineTo(r * .95, 0); g.lineTo(0, r * 1.45); g.lineTo(-r * .95, 0); }
    else if (type === 'star') { for (let i = 0; i < 10; i++) { const a = -TAU / 4 + i * TAU / 10, q = i % 2 ? r * .62 : r * 1.38; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } }
    else g.arc(0, 0, r, 0, TAU);
    g.closePath();
  }
  function bullet(type, color) {
    return memo('b' + type + color, () => {
      const r = BULLET_TYPES[type], s = Math.ceil(r * 2 + 16) + (type === 'needle' ? 6 : 0);
      const light = mixHex(color, '#ffffff', .55), deep = mixHex(color, '#14001c', .3);
      const frames = [0, 1].map(f => {
        const c = mkCanvas(s * S, s * S), g = ctx2(c); g.scale(S, S); g.translate(s / 2, s / 2); g.lineJoin = 'round';
        const long = type === 'needle' || type === 'shard';
        g.save(); if (long) g.scale(.68, 1.18);
        const h = g.createRadialGradient(0, 0, r * .6, 0, 0, r + 6.5 + f);
        h.addColorStop(0, rgba(color, .85)); h.addColorStop(.5, rgba(color, .36)); h.addColorStop(1, rgba(color, 0));
        g.fillStyle = h; g.beginPath(); g.arc(0, 0, r + 7 + f, 0, TAU); g.fill(); g.restore();
        // a dusk ring right round the shot, so it reads on snow, cloud and fire alike
        const rim = g.createRadialGradient(0, 0, r * .8, 0, 0, r + 4.5); rim.addColorStop(0, 'rgba(16,0,34,.7)'); rim.addColorStop(.55, 'rgba(16,0,34,.34)'); rim.addColorStop(1, 'rgba(16,0,34,0)');
        g.fillStyle = rim; g.beginPath(); g.arc(0, 0, r + 4.5, 0, TAU); g.fill();
        shapePath(g, type, r + .2); g.strokeStyle = 'rgba(22,4,32,.95)'; g.lineWidth = 2.7; g.stroke();
        const body = g.createRadialGradient(-r * .25, -r * .3, 0, 0, 0, r * (long ? 1.7 : 1.1));
        body.addColorStop(0, light); body.addColorStop(.55, color); body.addColorStop(1, deep);
        shapePath(g, type, r + .2); g.fillStyle = body; g.fill();
        const rr = long ? r * 1.15 : r, core = g.createRadialGradient(0, 0, 0, 0, 0, rr * (.82 + f * .05));
        core.addColorStop(0, '#fff'); core.addColorStop(.62, '#fff'); core.addColorStop(.82, rgba(light, .9)); core.addColorStop(1, rgba(light, 0));
        g.save(); if (long) g.scale(.46, 1); g.fillStyle = core; g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.fill(); g.restore();
        if (type === 'ring') { // a hollow plasma torus with a bright bead
          g.fillStyle = 'rgba(30,6,44,.9)'; g.beginPath(); g.arc(0, 0, r * .52, 0, TAU); g.fill();
          g.strokeStyle = '#fff'; g.lineWidth = 1.7; g.beginPath(); g.arc(0, 0, r * .64, 0, TAU); g.stroke();
          g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r * .2 + f * .4, 0, TAU); g.fill();
        }
        if (type === 'big') {
          g.strokeStyle = rgba(color, .8); g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r * .7, f * 2, f * 2 + 2.2); g.stroke(); g.beginPath(); g.arc(0, 0, r * .7, f * 2 + 3.1, f * 2 + 5.3); g.stroke();
        }
        return c;
      });
      return { frames, fps: 9, px: .5, smooth: true, w: s, h: s, ox: s / 2, oy: s / 2 };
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
      const frames = [], freq = [5, 7, 10][size] / px;
      for (let f = 0; f < n; f++) {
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
        frames.push(c);
      }
      // a soft flash of light around the first frames
      for (let f = 0; f < 6; f++) { const g = ctx2(frames[f]); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-over'; g.globalAlpha = .75 * (1 - f / 6); g.drawImage(soft('#ffd9a0'), 0, 0, px, px); }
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
    g.fillStyle = `rgba(255,40,80,${.08 + .16 * k})`; g.fillRect(0, -h, len, width);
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
      t.globalCompositeOperation = 'source-atop'; t.globalAlpha = o.haze || .2; t.fillStyle = o.tint; t.fillRect(0, 0, c.width, c.height);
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
        if (n % 5 === 0 && k > .5) { const a = mkCanvas(s * 2, s * 2), q = ctx2(a); q.filter = 'brightness(1.75) saturate(1.3)'; q.drawImage(cr, 0, 0, s * 2, s * 2); M.crowns.push({ x, y, s: s / 2 + 14, ph: rand(), art: { c: a, w: s, h: s, rough: true } }); }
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
      M.spots = scatter(g, ['prop_tower'], { seed: 26, count: 8, tint: '#8fb0e0', haze: .18, min: .7, max: 1.5, rot: .1, shadow: .08 });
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
      scatter(g, ['prop_egg'], { seed: 32, count: 14, tint: '#4c1f3a', haze: .22, min: .45, max: .8, rot: 2, edge: .4, shadow: .11 });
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
          for (const [w, st, al] of [[8, col, .1], [3.6, col, .3], [1.6, col, .9], [.6, '#fff', .8]]) { g.strokeStyle = st; g.lineWidth = w; g.globalAlpha = al; g.beginPath(); for (let k = 0; k < pts.length; k += 2) g.lineTo(pts[k], pts[k + 1] + d); g.stroke(); }
          g.globalAlpha = 1; for (const k of [0, pts.length - 2]) g.drawImage(orb(col), pts[k] - 7, pts[k + 1] + d - 7, 14, 14);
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
  const art = (key, w, h, fn) => memo('a' + key, () => { const c = mkCanvas(w * S, h * S), g = ctx2(c); g.scale(S, S); g.translate(w / 2, h / 2); fn(g, w, h); return { c, w, h }; });
  const put = (g, a, x, y, k = 1, rot = 0, alpha = 1, ky = k) => {
    if (alpha <= .01) return; g.globalAlpha = alpha;
    if (rot || k !== 1 || ky !== 1) { g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.imageSmoothingEnabled = !a.rough; g.drawImage(a.c, -a.w * k / 2, -a.h * ky / 2, a.w * k, a.h * ky); g.restore(); }
    else { g.imageSmoothingEnabled = false; g.drawImage(a.c, Math.round((x - a.w / 2) * S) / S, Math.round((y - a.h / 2) * S) / S, a.w, a.h); }
    g.globalAlpha = 1;
  };
  const glowDot = (g, color, x, y, r, alpha) => { if (alpha <= .01 || r <= 0) return; g.globalAlpha = Math.min(1, alpha); g.imageSmoothingEnabled = false; g.drawImage(soft(color), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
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
  const sparkleArt = color => art('spk' + color, 16, 16, g => {
    g.drawImage(soft(color), -7, -7, 14, 14);
    g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = i % 2 ? 1.1 : (i % 4 ? 4 : 7.5); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill();
  });
  const crestArt = (color, k = 1) => art('crest' + color + k, 36 * k, 10 * k, g => {
    g.scale(k, k); g.lineCap = 'round';
    for (const [w, al] of [[5, .25], [2.6, .6], [1.1, 1]]) { g.globalAlpha = al; g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(-14, 2); g.quadraticCurveTo(-4, -4, 3, -1); g.quadraticCurveTo(9, 2, 14, 0); g.stroke(); }
  });
  const leafArt = color => art('leaf' + color, 12, 8, g => { g.fillStyle = color; g.beginPath(); g.moveTo(-5, 0); g.quadraticCurveTo(0, -4, 5, 0); g.quadraticCurveTo(0, 4, -5, 0); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-3, -.4, 6, .8); });
  const birdArt = f => art('bird' + f, 28, 18, g => { const up = [-6, -2, 3, -2][f]; poly(g, [0, -5, 2, -1, 13, up, 12, up + 2.5, 2, 3, 1, 7, -1, 7, -2, 3, -12, up + 2.5, -13, up, -2, -1], '#e8eef4'); poly(g, [13, up, 8, up * .7 + 1, 12, up + 2.5], '#39414e'); poly(g, [-13, up, -8, up * .7 + 1, -12, up + 2.5], '#39414e'); });
  const beacon = color => art('bcn' + color, 12, 12, g => { disc(g, 0, 0, 4.2, '#1c1824'); disc(g, 0, 0, 3, color); disc(g, -.8, -.8, 1.3, '#fff'); });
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
    t.globalCompositeOperation = 'source-atop'; t.globalAlpha = haze; t.fillStyle = tint; t.fillRect(0, 0, c.width, c.height);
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
    g.imageSmoothingEnabled = false; g.drawImage(o, Math.round((ox + f.x0 * 2) * S) / S, -1, o.width * 2, o.height * 2);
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
    for (let i = 0; i < 110; i++) { const [x, y] = water(), ph = rand(), size = [.6, .9, 1.25][rand() * 3 | 0]; A.push({ x, y, r: 30, draw(g, sx, sy, t) { const q = (t * (.28 + ph * .2) + ph) % 1; put(g, crestArt(i % 3 ? '#8fe8f0' : '#ffffff', size), sx - 14 + q * 28, sy + q * 12, 1, 0, Math.sin(q * Math.PI) * .8); } }); }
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
    M.spots.slice(0, 7).forEach(([x, y], i) => A.push({ x, y, r: 60, draw(g, sx, sy, t) { glowDot(g, '#163058', sx + 16, sy + 20, 30, .55); put(g, dish, sx, sy, .9, t * (i % 2 ? .9 : -.7) + i); const q = (t * .9 + i * .3) % 1; g.strokeStyle = `rgba(255,120,100,${.7 * (1 - q)})`; g.lineWidth = 1.4; g.beginPath(); g.arc(sx, sy, 6 + q * 46, 0, TAU); g.stroke(); blink(g, sx, sy, i % 2 ? '#ff5a5a' : '#5affc8', t, 1.1, i * .4, 20); } }));
    for (let i = 0; i < 60; i++) { const x = rand() * 512, y = rand() * 960, ph = rand() * 6; A.push({ x, y, r: 10, draw(g, sx, sy, t) { const v = Math.pow(Math.max(0, Math.sin(t * 3 + ph * 5)), 8); if (v > .05) put(g, sparkleArt('#9fe0ff'), sx, sy, .35 + v * .65, 0, v); } }); }
    const drift = art('drift', 130, 22, g => { g.scale(1, .17); g.drawImage(soft('#ffffff'), -65, -65, 130, 130); });
    for (let i = 0; i < 16; i++) { const y = rand() * 960; A.push({ x: 0, y, r: 30, draw(g, sx, sy, t) { const q = (t * (.16 + i * .007) + i * .19) % 1; put(g, drift, q * 760 - 140 + sx, sy + q * 40, 1 + (i % 3) * .3, .08, Math.sin(q * Math.PI) * .75); } }); }
    return A;
  };
  // magma foundry: the river crawls, bubbles burst, vents blow, gears grind
  PLACES[5] = (M, rand) => {
    const A = [];
    const gear = art('gear', 92, 92, g => { g.beginPath(); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, q = (i % 4) < 2 ? 42 : 34; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fillStyle = '#241a24'; g.fill(); disc(g, -1, -2, 32, '#8a6a68'); disc(g, 0, 0, 26, '#5a4048'); for (let i = 0; i < 5; i++) disc(g, Math.cos(i / 5 * TAU) * 17, Math.sin(i / 5 * TAU) * 17, 6, '#21141c'); disc(g, 0, 0, 8, '#c8a090'); disc(g, -2, -2, 3, '#ffe0c0'); });
    for (const [x, y] of [[470, 130], [446, 520], [486, 800]]) A.push({ x, y, r: 130, draw(g, sx, sy, t) { put(g, gear, sx, sy, 1, t * .7); put(g, gear, sx - 58, sy + 46, .66, -t * 1.06 + .2); } });
    for (let i = 0; i < 26; i++) { const y = i * 37 + rand() * 20, x = M.river(y) + (rand() - .5) * 70, ph = rand(); A.push({ x, y, r: 30, draw(g, sx, sy, t) { const q = (t * (.5 + ph * .4) + ph) % 1; lighter(g, () => glowDot(g, '#ffd05a', sx, sy, 4 + q * 9, q < .75 ? q * 1.1 : 0)); g.strokeStyle = q < .75 ? '#ffe9a0' : `rgba(255,220,120,${(1 - q) * 4})`; g.lineWidth = 1.5; g.beginPath(); g.arc(sx, sy, q < .75 ? 1 + q * 6 : 6 + (q - .75) * 40, 0, TAU); g.stroke(); } }); }
    for (const [x, y] of M.hot) A.push({ x, y, r: 50, draw(g, sx, sy, t) { const v = .5 + .5 * Math.sin(t * 2.6 - y * .012 + x * .02); lighter(g, () => glowDot(g, '#ff9a20', sx, sy, 26 + v * 16, .1 + v * v * .6)); } });
    for (let y = 30; y < 960; y += 120) A.push({ x: M.river(y), y, r: 130, draw(g, sx, sy, t) { lighter(g, () => glowDot(g, '#ff5a10', sx, sy, 115, .2 + .14 * Math.sin(t * 2.2 + y))); } });
    for (let i = 0; i < 6; i++) A.push({ x: i % 2 ? 370 + rand() * 90 : 30 + rand() * 40, y: i * 160 + 70, r: 100, draw(g, sx, sy, t) { const on = (t * .35 + i * .29) % 1; if (on < .6) jet(g, sx, sy, t * 3, '#fff0e0', 5, 70, 22, .55 * Math.sin(on / .6 * Math.PI)); g.fillStyle = '#1a121a'; g.fillRect(sx - 9, sy - 4, 18, 9); g.fillStyle = '#ffb040'; g.fillRect(sx - 6, sy - 2, 12, 4); } });
    return A;
  };
  // cloud citadel: turbines on the towers, airships with pennants, flocks
  PLACES[6] = (M, rand) => {
    const A = [];
    const prop = art('turb', 76, 76, g => { for (let i = 0; i < 4; i++) { g.save(); g.rotate(i / 4 * TAU); poly(g, [-2, -5, -7, -34, 2, -36, 4, -6], '#fff8e8'); poly(g, [-4.5, -22, -7, -34, 2, -36, 2.6, -24], '#e2574c'); g.restore(); } disc(g, 0, 0, 7, '#8a6a3a'); disc(g, -1, -1, 4, '#ffd76a'); });
    M.spots.slice(0, 8).forEach(([x, y, k], i) => A.push({ x, y, r: 60, draw(g, sx, sy, t) { put(g, prop, sx, sy, .5 + k * .3, t * (1.8 + i * .2)); blink(g, sx, sy, '#ff6a5a', t, .6, i * .37, 14); } }));
    const ship = art('ship', 54, 120, g => { const l = g.createLinearGradient(-22, 0, 22, 0); l.addColorStop(0, '#ffe8c0'); l.addColorStop(.5, '#e89a50'); l.addColorStop(1, '#8a4a40'); g.beginPath(); g.ellipse(0, -6, 21, 50, 0, 0, TAU); g.fillStyle = l; g.fill(); for (const y of [-28, -6, 16]) { g.strokeStyle = 'rgba(110,50,40,.55)'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(0, y, 19, 4, 0, 0, Math.PI); g.stroke(); } poly(g, [-4, 30, -22, 52, -4, 46], '#c8484c'); poly(g, [4, 30, 22, 52, 4, 46], '#8a2c3c'); g.fillStyle = '#5a3a34'; g.fillRect(-6, 4, 12, 20); g.fillStyle = '#bff0ff'; g.fillRect(-4, 8, 8, 4); });
    for (const [x, y, v] of [[80, 200, 16], [430, 640, -11]]) A.push({ x, y, r: 130, vy: v, draw(g, sx, sy, t) { const bx = sx + Math.sin(t * .3 + y) * 18, rot = v > 0 ? Math.PI : 0; g.save(); g.globalAlpha = .2; g.translate(bx + 44, sy + 60); g.rotate(rot); g.drawImage(silhouette(ship.c, '#10204a'), -24, -52, 48, 104); g.restore(); put(g, ship, bx, sy + Math.sin(t * 1.2 + x) * 3, 1, rot); put(g, prop, bx, sy + (v > 0 ? -52 : 52), .34, t * 9); for (let k = 0; k < 5; k++) rod(g, bx + Math.sin(t * 7 - k) * k * 1.4, sy + (v > 0 ? -55 - k * 6 : 55 + k * 6), bx + Math.sin(t * 7 - k - 1) * (k + 1) * 1.4, sy + (v > 0 ? -61 - k * 6 : 61 + k * 6), 3 - k * .4, '#e2574c'); } });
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
    const egg = propArt('prop_egg', '#5c2646', .1);
    M.spots.forEach(([x, y, k], i) => A.push({ x, y, r: 60, draw(g, sx, sy, t) { const v = Math.sin(t * 2.2 + i * 1.7), j = Math.sin(t * 17 + i) * Math.max(0, Math.sin(t * .8 + i * 3) - .8) * 8; glowDot(g, '#14020c', sx + 10, sy + 14, 26 * k, .6); put(g, egg, sx + j, sy, k * (1 + v * .08), j * .04, 1, k * (1 - v * .08)); lighter(g, () => glowDot(g, '#c8ff5a', sx + j, sy, 15 * k, .25 + .25 * v)); } }));
    const grub = art('grub', 16, 30, g => { for (let i = 4; i >= 0; i--) { disc(g, 0, -10 + i * 5, 5.6 - Math.abs(i - 1.5) * .7, '#3a1420'); disc(g, -.5, -10.5 + i * 5, 4.4 - Math.abs(i - 1.5) * .7, '#f0c098'); } disc(g, 0, -11, 2.6, '#7a2c34'); });
    M.veins.forEach((v, i) => { for (let n = 0; n < 2; n++) A.push({ x: 0, y: v.y0 + 156, r: 200, draw(g, sx, sy, t) { const k = ((t * .06 + n * .5 + i * .17) % 1) * 22, j = k | 0, f = k - j, p = v.pts, x = lerp(p[j * 2], p[j * 2 + 2], f) + sx, y = lerp(p[j * 2 + 1], p[j * 2 + 3], f) + sy - v.y0 - 156; put(g, grub, x + Math.sin(t * 9 + n) * 1.5, y, .9, -Math.atan2(p[j * 2 + 2] - p[j * 2], 13) + Math.PI, 1, .9 * (1 + Math.sin(t * 10 + i) * .14)); } }); });
    for (let i = 0; i < 6; i++) { const side = i % 2; A.push({ x: side ? 522 : -10, y: i * 160 + 30, r: 120, draw(g, sx, sy, t) { let x = sx, y = sy, a = side ? Math.PI : 0; for (let k = 0; k < 9; k++) { a += Math.sin(t * 1.9 + i * 2 - k * .6) * .17; const nx = x + Math.cos(a) * 11, ny = y + Math.sin(a) * 11; rod(g, x, y, nx, ny, 13 - k * 1.25, '#3c0e26', '#a84a5c'); x = nx; y = ny; } lighter(g, () => glowDot(g, '#a8ff3a', x, y, 9, .5 + .4 * Math.sin(t * 3 + i))); } }); }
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
    M.spots.slice(0, 8).forEach(([x, y], i) => A.push({ x, y, r: 70, draw(g, sx, sy, t) { const v = .5 + .5 * Math.sin(t * 3 + i); lighter(g, () => { put(g, holo, sx, sy, .8 + v * .12, t * (i % 2 ? 1.3 : -1), .85); put(g, holo, sx, sy - 6 - v * 6, .45, -t * 2, .6); glowDot(g, i % 2 ? '#ff5fd8' : '#4fe0ff', sx, sy, 30, .25 + v * .35); }); } }));
    for (let i = 0; i < 46; i++) { const x = (rand() * 8 | 0) * 64 + 18 + (rand() * 4 | 0) * 7, y = (rand() * 15 | 0) * 64 + 18 + (rand() * 3 | 0) * 9, col = i % 3 ? '#6fe4ff' : '#ffb060'; A.push({ x, y, r: 10, draw(g, sx, sy, t) { if (Math.sin(t * (1.3 + i % 5 * .4) + i) > .2) { g.fillStyle = col; g.fillRect(sx, sy, 4, 3); lighter(g, () => glowDot(g, col, sx + 2, sy + 1.5, 7, .6)); } } }); }
    return A;
  };

  // ---- the air above each place ----
  // clouds: [how many, alpha, speed across, parallax, shadow alpha]
  const SKY = [[2, .2, 9, 1.35, .42], [3, .34, 16, 1.4, .4], [2, .18, 30, 1.3, .38], [3, .24, 12, 1.45, .42], [3, .36, 34, 1.4, .34], [2, .16, 8, 1.35, .25], [5, .55, 22, 1.55, .36], [0], [1, .14, 6, 1.3, .3], [0]];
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
    else { const col = ['', '', '#3a0e1c', '', '#c8ecff', '#140a12', '', '#0a0818', '', '#0a1030'][i]; const pts = [-80, -125]; for (let y = -105; y <= 105; y += 30) pts.push(-72 + r() * 46, y); pts.push(-80, 125); poly(g, pts, col); g.strokeStyle = i === 9 ? '#48d8ff' : i === 4 ? '#ffffff' : i === 5 ? '#ff8030' : '#d8805a'; g.lineWidth = 2; g.beginPath(); for (let k = 2; k < pts.length - 2; k += 2) g.lineTo(pts[k], pts[k + 1]); g.stroke(); }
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
      if (i === 2) put(g, { c: silhouette(a.c, '#2a0c14'), w: a.w, h: a.h }, x, y, 1.1, 1.3); else put(g, a, x, y, .9, 1.3);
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
    [1.34, 1.3, 1.02, '#ffc56a', .55, '#5a4aa8', .4],  // golden evening over the junk
    [1.34, 1.3, 1.04, '#8ff8ff', .4, '#1a4ab0', .25],  // bright turquoise day
    [1.12, 1.25, 1.02, '#ffd08a', .4, '#8a2a6a', .3],  // hot red afternoon
    [1.5, 1.28, 1.0, '#e8ff9a', .4, '#0a8a8a', .3],    // sunlit emerald
    [.9, 1.35, 1.1, '#fff0e0', .25, '#2a50d0', .4],   // crisp polar morning
    [1.22, 1.25, 1.06, '#ff9a4a', .3, '#5a2a90', .35], // furnace glare in violet dusk
    [.95, 1.35, 1.08, '#fff0b8', .4, '#3a52d8', .35],  // high gold light
    [1.45, 1.35, 1.04, '#9a6aff', .2, '#18a0b8', .2],  // vivid nebula
    [1.12, 1.2, .96, '#ffb060', .3, '#80209a', .4],    // amber and magenta
    [1.55, 1.3, 1.02, '#58e8ff', .3, '#8a3ae0', .3]    // electric night
  ];
  const scenes = new Map(); // the few most recent themes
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
    g.imageSmoothingQuality = 'high'; g.filter = `brightness(${br}) saturate(${sat}) contrast(${con})`; g.drawImage(c, 0, 0, base.width, base.height); g.filter = 'none'; g.scale(S, S);
    // the mood light repeats down the loop, so there is no seam
    g.globalCompositeOperation = 'soft-light';
    for (const [col, al, x0] of [[c1, a1, 0], [c2, a2, TW]]) { const l = g.createLinearGradient(x0, 0, TW - x0, 0); l.addColorStop(0, rgba(col, al * 1.6)); l.addColorStop(.75, rgba(col, 0)); g.fillStyle = l; g.fillRect(0, 0, TW, TH); }
    g.globalCompositeOperation = 'source-over';
    const flow = M.flow && makeFlow(M.flow.mask, M.flow.kind);
    const actors = PLACES[i](M, rng(700 + i));
    return { base, over: null, light: i === 4 || i === 6, actors, flow, moon: M.moon, speed: M.flow && M.flow.speed, sway: M.flow && M.flow.sway };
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
      if (kind === 'ember') { y = 740 - (b * 760 + t * (30 + c * 70)) % 760; x += Math.sin(t * (1 + c) + k) * 16; g.globalAlpha = .35 + .5 * Math.abs(Math.sin(t * 3 + k * 2)); s = 2.5 + c * 3; }
      else if (kind === 'snow') { y = (b * 760 + t * (36 + c * 70)) % 760 - 20; x += Math.sin(t * .8 + k) * 18; g.globalAlpha = .45 + c * .35; s = 1.5 + c * c * 5; }
      else if (kind === 'star') { y = (b * 760 + t * (20 + c * 160)) % 760 - 20; g.globalAlpha = .4 + c * .4; s = 1.2 + c * 2.4; }
      else { y = (b * 760 + t * (16 + c * 30)) % 760 - 20; x += Math.sin(t * .6 + k * 3) * 24; g.globalAlpha = (.2 + c * .3) * (.6 + .4 * Math.sin(t * 2 + k)); s = 2 + c * 4; }
      let q = 0; while (q < WSIZE.length - 1 && WSIZE[q] < s) q++;
      put(dots[q], x - WSIZE[q], y - WSIZE[q]);
    }
    g.globalAlpha = alpha; g.imageSmoothingEnabled = smoothing;
  }

  // =====================================================================
  // HUD: modern glass
  // =====================================================================
  const rrect = (g, x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const PIPS = { hull: '#ff5c57', bomb: '#ffab2e', shield: '#3fd8e8', bolt: '#ffcb45', pixel: '#ff5fa8' };
  function pipIcon(kind, size, full) {
    return memo('p' + kind + size + full, () => {
      const d = size * 1.7, c = mkCanvas(d * 3, d * 3), g = ctx2(c); g.scale(3, 3); g.translate(d / 2, d / 2); g.scale(size / 20, size / 20); g.lineJoin = 'round';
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
      if (full) { const gl = g.createRadialGradient(0, 0, 3, 0, 0, 16); gl.addColorStop(0, rgba(col, .5)); gl.addColorStop(1, rgba(col, 0)); g.fillStyle = gl; g.fillRect(-16, -16, 32, 32); }
      path(); g.strokeStyle = 'rgba(4,16,18,.9)'; g.lineWidth = 4; g.stroke();
      path();
      if (full) { const l = g.createLinearGradient(-6, -10, 5, 10); l.addColorStop(0, mixHex(col, '#ffffff', .55)); l.addColorStop(.45, col); l.addColorStop(1, mixHex(col, '#240818', .35)); g.fillStyle = l; g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = .9; g.stroke(); }
      else { g.fillStyle = 'rgba(20,44,46,.7)'; g.fill(); g.strokeStyle = 'rgba(176,214,208,.55)'; g.lineWidth = 1.4; g.stroke(); }
      return { c, d };
    });
  }
  const hud = {
    text(g, str, x, y, size, align = 'left', color = '#fff') {
      g.save(); g.font = `700 ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.strokeStyle = 'rgba(3,14,16,.35)'; g.lineWidth = Math.max(5, size * .36); g.strokeText(str, x, y + 1);
      g.strokeStyle = 'rgba(5,18,20,.94)'; g.lineWidth = Math.max(2.6, size * .19); g.strokeText(str, x, y);
      g.fillStyle = color; g.fillText(str, x, y);
      g.restore();
    },
    bar(g, x, y, w, h, frac, color) {
      const f = clamp(frac);
      g.save(); rrect(g, x - 2, y - 2, w + 4, h + 4, h / 2 + 2); g.fillStyle = 'rgba(5,20,22,.82)'; g.fill(); g.strokeStyle = 'rgba(200,236,228,.42)'; g.lineWidth = 1; g.stroke();
      if (f > 0) {
        const fw = Math.max(h, w * f);
        g.globalAlpha = .28; rrect(g, x - 1.5, y - 1.5, fw + 3, h + 3, h / 2 + 1.5); g.fillStyle = color; g.fill(); g.globalAlpha = 1;
        rrect(g, x, y, fw, h, h / 2); g.fillStyle = color; g.fill();
        g.fillStyle = 'rgba(255,255,255,.45)'; rrect(g, x + 1.5, y + h * .12, fw - 3, h * .3, h * .15); g.fill();
        g.fillStyle = 'rgba(40,0,16,.26)'; g.fillRect(x + h / 2, y + h * .68, fw - h, h * .3);
        g.globalAlpha = .9; g.drawImage(orb(color), x + fw - h * 1.2, y - h * .7, h * 2.4, h * 2.4); g.globalAlpha = 1;
      }
      g.fillStyle = 'rgba(3,14,16,.45)'; for (let k = 1; k < 10; k++) g.fillRect(x + w * k / 10, y, 1, h);
      g.restore();
    },
    pip(g, x, y, size, kind, full) { const p = pipIcon(kind, size, !!full); g.imageSmoothingEnabled = true; g.drawImage(p.c, x - p.d / 2, y - p.d / 2, p.d, p.d); },
    panel(g, x, y, w, h) {
      g.save(); const l = g.createLinearGradient(x, y, x, y + h); l.addColorStop(0, 'rgba(22,52,54,.82)'); l.addColorStop(1, 'rgba(5,18,22,.86)');
      rrect(g, x, y, w, h, 9); g.fillStyle = l; g.fill(); g.strokeStyle = 'rgba(190,232,222,.34)'; g.lineWidth = 1; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x + 9, y + 1, w - 18, 1);
      g.fillStyle = '#ff8064'; g.fillRect(x + 12, y - .5, Math.min(34, w / 3), 2);
      g.restore();
    }
  };

  // =====================================================================
  // TITLE: key art
  // =====================================================================
  const titleCache = new Map();
  function titleArt(w, h) {
    const key = w + 'x' + h; let art = titleCache.get(key); if (art) return art;
    const wide = w > h * .95, hx = wide ? w * .72 : w * .56, hy = wide ? h * .6 : h * .365;
    const mh = wide ? Math.min(h * .72, w * .48) : Math.min(h * .4, w * .86); // hero height in css px
    const horizon = wide ? h * .76 : h * .5, rand = rng(123);
    const res = Math.min(2, 1400 / Math.max(w, h)); // device px per css px of the cached art
    const layer = () => { const c = mkCanvas(w * res, h * res), g = c.getContext('2d', { alpha: false }); g.scale(res, res); return [c, g]; };
    const glowAt = (g, x, y, rx, ry, col, a) => { g.globalAlpha = a; g.drawImage(soft(col), x - rx, y - ry, rx * 2, ry * 2); g.globalAlpha = 1; };
    // sky
    const [sky, s] = layer();
    const l = s.createLinearGradient(0, 0, 0, h);
    const hk = horizon / h;
    for (const [k, c] of [[0, '#0c2458'], [hk * .45, '#1a5c8c'], [hk * .74, '#4fa6a4'], [hk * .9, '#f08a6a'], [hk, '#ffd08a'], [Math.min(.99, hk + .04), '#8a4050'], [1, '#0c0c18']]) l.addColorStop(k, c);
    s.fillStyle = l; s.fillRect(0, 0, w, h);
    // cloud banks lit from below
    const cw = 180, ch = Math.max(60, Math.round(180 * horizon / w)), cc = mkCanvas(cw, ch), cg = ctx2(cc), img = cg.createImageData(cw, ch), D = img.data;
    for (let y = 0, j = 0; y < ch; y++) for (let x = 0; x < cw; x++, j += 4) {
      const n = fbm(x * 3 + fbm(x * 4, y * 8, 60, 3, 70) * 120, y * 8, 240, 5, 71), u = fbm(x * 3 + fbm(x * 4, y * 8 + 18, 60, 3, 70) * 120, y * 8 + 18, 240, 5, 71);
      const warm = clamp((y / ch - .35) * 1.8), lit = clamp(.35 + (n - u) * 6);
      D[j] = lerp(10, lerp(60, 255, warm), lit); D[j + 1] = lerp(34, lerp(108, 168, warm), lit); D[j + 2] = lerp(44, lerp(114, 118, warm), lit); D[j + 3] = smooth(.47, .7, n) * 210;
    }
    cg.putImageData(img, 0, 0); s.drawImage(cc, 0, 0, w, horizon);
    for (let i = 0; i < 140; i++) { const x = rand() * w, y = rand() * horizon * .45; s.fillStyle = `rgba(220,245,240,${(1 - y / horizon * 2) * rand()})`; s.fillRect(x, y, 1, 1); }
    // the sun behind the colossus
    const bx = wide ? hx - mh * .5 : w * .42, by = wide ? h * .31 : h * .19;
    glowAt(s, bx, horizon - mh * .16, mh * 1.05, mh * .7, '#ffb070', .7);
    // the boss: a huge silhouette in the haze with burning eyes
    const boss = MODELS.boss_omega, bw = wide ? Math.min(w * .7, h * 1.15) : w * 1.12, bsc = Math.min(1.7, bw * res / 280);
    const br = render(boss.parts, boss.pal, { S: bsc, pad: 10, seed: 5, bevel: 5, shadow: 0, lamps: true, detail: bsc > 1.2 });
    const tint = mkCanvas(br.W, br.H), tg = ctx2(tint);
    tg.drawImage(br.base, 0, 0); tg.globalCompositeOperation = 'source-atop';
    const hz = tg.createLinearGradient(0, 0, 0, br.H); hz.addColorStop(0, 'rgba(34,40,110,.55)'); hz.addColorStop(.6, 'rgba(70,96,130,.62)'); hz.addColorStop(1, 'rgba(246,146,104,.9)');
    tg.fillStyle = hz; tg.fillRect(0, 0, br.W, br.H);
    // rim of sunlight around the silhouette
    const rim = mkCanvas(br.W, br.H), rg = ctx2(rim); rg.drawImage(br.base, 0, 0); rg.globalCompositeOperation = 'source-in'; rg.fillStyle = '#ffc08a'; rg.fillRect(0, 0, br.W, br.H); rg.globalCompositeOperation = 'destination-out'; rg.drawImage(br.base, bsc * 1.3, bsc * 2.2);
    const fit = bw / 280 / bsc, dw = br.W * fit, dh = br.H * fit;
    // the colossus is its own layer, so it can heave behind the skyline
    const bossC = mkCanvas(dw * res, dh * res), bc = ctx2(bossC); bc.scale(res, res);
    bc.drawImage(tint, 0, 0, dw, dh); bc.globalAlpha = .65; bc.drawImage(rim, 0, 0, dw, dh); bc.globalAlpha = 1; if (br.glow) bc.drawImage(br.glow, 0, 0, dw, dh);
    const unit = bw / 280;
    const eyes = [[0, -4, 22], [-6, -48, 9], [6, -48, 9]].map(([ex, ey, r]) => [bx + ex * unit, by + ey * unit, r * unit]);
    // everything nearer than the colossus goes on a second sheet
    const front = mkCanvas(w * res, h * res), f = ctx2(front); f.scale(res, res);
    // light shafts fanning from behind the hero, and a teal aura
    const shaft = mkCanvas(64, 256), sg = ctx2(shaft), sl = sg.createLinearGradient(0, 0, 0, 256);
    sl.addColorStop(0, 'rgba(255,214,170,.55)'); sl.addColorStop(1, 'rgba(255,190,140,0)'); sg.fillStyle = sl; sg.beginPath(); sg.moveTo(30, 0); sg.lineTo(34, 0); sg.lineTo(64, 256); sg.lineTo(0, 256); sg.fill();
    for (let i = 0; i < 9; i++) { s.save(); s.translate(hx, hy - mh * .2); s.rotate(i / 9 * TAU + LAT[i] * .5); s.globalAlpha = .1 + .07 * LAT[i + 30]; s.drawImage(shaft, -mh * .14, 0, mh * .28, mh * (.8 + LAT[i + 9] * .5)); s.restore(); }
    glowAt(s, hx, hy, mh * .55, mh * .6, '#2fc4c8', .26);
    // city in three depths
    for (let d = 0; d < 3; d++) {
      const col = ['#6e5a58', '#2f3b42', '#0e1a22'][d], base = horizon + d * h * .035, max = (wide ? h : h * .7) * [.13, .17, .2][d];
      glowAt(f, w / 2, base - 10, w * .8, h * .1, '#f0a070', .42 - d * .1);
      for (let x = -20; x < w + 20;) {
        const bwid = 10 + rand() * (18 + d * 14), mid = Math.abs(x + bwid / 2 - hx) / w, bh = max * (.2 + rand() * rand()) * (.45 + mid * 1.5);
        f.fillStyle = col; f.fillRect(x, base - bh, bwid, bh + h);
        if (rand() < .4) { f.fillRect(x + bwid * .3, base - bh - 8, bwid * .25, 8); f.fillRect(x + bwid * .4, base - bh - 20 - rand() * 16, 1.4, 30); }
        f.fillStyle = 'rgba(255,196,140,.22)'; f.fillRect(x, base - bh, 1.2, bh);
        for (let wy = base - bh + 5; wy < base + 8; wy += 7) for (let wx = x + 3; wx < x + bwid - 3; wx += 5) if (rand() < .1) { f.fillStyle = rand() < .7 ? 'rgba(255,190,110,.8)' : 'rgba(120,230,240,.75)'; f.fillRect(wx, wy, 1.6, 2.4); }
        x += bwid + rand() * 8;
      }
    }
    const fg = f.createLinearGradient(0, horizon, 0, h); fg.addColorStop(0, 'rgba(8,14,18,0)'); fg.addColorStop(.35, 'rgba(8,13,18,.82)'); fg.addColorStop(1, '#05080c'); f.fillStyle = fg; f.fillRect(0, horizon, w, h - horizon);
    // broken foreground plates catching the sunset
    for (let i = 0; i < 26; i++) {
      const x = rand() * w, y = h - rand() * h * (wide ? .14 : .2), r = 14 + rand() * 46;
      const pts = [x - r, y + r * .4, x - r * .5, y - r * .2 - rand() * r * .3, x + r * .3, y - r * .35, x + r, y + r * .4];
      f.fillStyle = '#0a1117'; f.beginPath(); for (let k = 0; k < 8; k += 2) f.lineTo(pts[k], pts[k + 1]); f.fill();
      f.strokeStyle = 'rgba(255,160,110,.3)'; f.lineWidth = 1.2; f.beginPath(); for (let k = 0; k < 6; k += 2) f.lineTo(pts[k], pts[k + 1]); f.stroke();
    }
    for (let i = 0; i < 4; i++) glowAt(f, ((i * .31 + .05) % 1.3 - .1) * w, horizon + h * .08 + i * h * .02, w * .42, h * .075, i % 2 ? '#b8705c' : '#3d6a70', .2);
    // calm the corner where the words sit
    const cr = (h * .94 - Math.floor((horizon - (wide ? h : h * .7) * .34))) * 1.02;
    f.save(); f.translate(0, h * .94); f.scale(Math.max(1, w * .62 / cr), 1); const vg = f.createRadialGradient(0, 0, 0, 0, 0, cr);
    vg.addColorStop(0, 'rgba(3,10,13,.86)'); vg.addColorStop(.6, 'rgba(3,10,13,.5)'); vg.addColorStop(1, 'rgba(3,10,13,0)');
    f.fillStyle = vg; f.fillRect(0, -cr, cr, cr * 2); f.restore();
    // the hero, leaning into the fight: lit, backlit and glowing in one layer
    const hu = mh / 76, msc = Math.min(5.8, hu * res), mr = mechRender(wide ? -.35 : 0, msc, 7, 0);
    const paintHero = mkCanvas(mr.W, mr.H), hg = ctx2(paintHero);
    hg.drawImage(mr.base, 0, 0);
    hg.globalCompositeOperation = 'source-atop';
    const tone = hg.createLinearGradient(mr.W * .2, 0, mr.W * .8, mr.H); tone.addColorStop(0, 'rgba(120,210,220,.05)'); tone.addColorStop(.55, 'rgba(10,30,40,0)'); tone.addColorStop(1, 'rgba(12,16,34,.45)');
    hg.fillStyle = tone; hg.fillRect(0, 0, mr.W, mr.H);
    // warm backlight along the right and top edges
    const back = mkCanvas(mr.W, mr.H), bg = ctx2(back); bg.drawImage(mr.base, 0, 0); bg.globalCompositeOperation = 'source-in'; bg.fillStyle = '#ff9a62'; bg.fillRect(0, 0, mr.W, mr.H); bg.globalCompositeOperation = 'destination-out'; bg.drawImage(mr.base, -msc * .9, msc * .55);
    hg.globalAlpha = .7; hg.drawImage(back, 0, 0); hg.globalAlpha = 1; hg.globalCompositeOperation = 'source-over';
    if (mr.glow) { hg.globalAlpha = .85; hg.drawImage(mr.glow, 0, 0); hg.globalAlpha = 1; }
    // tilt it once, about the model origin
    const lean = -.07, k = hu * res / msc, ox0 = -mr.x0 * msc, oy0 = -mr.y0 * msc;
    const side = Math.ceil(Math.max(Math.hypot(ox0, oy0), Math.hypot(mr.W - ox0, mr.H - oy0), Math.hypot(ox0, mr.H - oy0), Math.hypot(mr.W - ox0, oy0)) * k);
    const hero = mkCanvas(side * 2, side * 2), r = ctx2(hero);
    r.imageSmoothingQuality = 'high'; r.translate(side, side); r.rotate(lean); r.scale(k, k); r.drawImage(paintHero, -ox0, -oy0);
    // crop to the rotated picture so no empty pixels are blended each frame
    const cl = Math.cos(lean), sl2 = Math.sin(lean), xs = [], ys = [];
    for (const [px, py] of [[-ox0, -oy0], [mr.W - ox0, -oy0], [-ox0, mr.H - oy0], [mr.W - ox0, mr.H - oy0]]) { xs.push((px * cl - py * sl2) * k + side); ys.push((px * sl2 + py * cl) * k + side); }
    const cx0 = Math.floor(Math.min(...xs)), cy0 = Math.floor(Math.min(...ys)), crop = mkCanvas(Math.max(...xs) - cx0, Math.max(...ys) - cy0);
    ctx2(crop).drawImage(hero, -cx0, -cy0);
    const cut = Math.floor((horizon - (wide ? h : h * .7) * .34) * res), city = mkCanvas(front.width, front.height - cut); ctx2(city).drawImage(front, 0, -cut);
    art = { sky, boss: bossC, bx: bx - dw / 2, by: by - dh / 2, bw: dw, bh: dh, eyes, city, cy: cut / res, ch: city.height / res, hero: crop, ox: (cx0 - side) / res, oy: (cy0 - side) / res, w: crop.width / res, h: crop.height / res, hx, hy, unit: hu, mh, lean };
    if (titleCache.size > 1) titleCache.clear();
    titleCache.set(key, art); return art;
  }
  function title(g, w, h, t) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const a = titleArt(w, h), u = a.unit, sway = Math.sin(t * .35), bob = Math.sin(t * 1.1);
    g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'low';
    g.imageSmoothingEnabled = false; // the big backdrop is a plain copy
    g.drawImage(a.sky, -6 + Math.round(sway * 4), -4, w + 12, h + 8);
    g.imageSmoothingEnabled = true;
    // drifting cloud banks behind the colossus
    for (let i = 0; i < 3; i++) { const k = Math.round((1.6 + i * .5) * Math.max(1, w / 900) * 4) / 4, c = sized(i, true, k), x = ((LAT[i + 9] * w * 1.5 + t * (7 + i * 5)) % (w + c.width * 2)) - c.width; g.imageSmoothingEnabled = false; g.globalAlpha = .34; g.drawImage(c, Math.round(x), Math.round(h * (.04 + i * .13))); g.globalAlpha = 1; }
    const breath = Math.sin(t * .8), bx = a.bx - sway * 9, by = a.by + breath * 9;
    g.drawImage(a.boss, Math.round(bx), Math.round(by), a.bw, a.bh); g.imageSmoothingEnabled = true;
    const glow = (x, y, r, col, al) => { g.globalAlpha = al; g.drawImage(soft(col), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
    for (const [x, y, r] of a.eyes) glow(x - sway * 9, y + breath * 9, r * (1 + .12 * Math.sin(t * 2.6)), '#ff4fd8', .55 + .35 * Math.sin(t * 2.6));
    // the city slides against the sky
    g.imageSmoothingEnabled = false; g.drawImage(a.city, -10 + Math.round(sway * 9), a.cy + 2, w + 20, a.ch); g.imageSmoothingEnabled = true;
    // searchlights over the roofs
    const beamC = memo('search', () => { const c = mkCanvas(48, 256), q = ctx2(c), l = q.createLinearGradient(0, 256, 0, 0); l.addColorStop(0, 'rgba(200,245,255,.6)'); l.addColorStop(1, 'rgba(200,245,255,0)'); q.fillStyle = l; q.beginPath(); q.moveTo(21, 256); q.lineTo(27, 256); q.lineTo(48, 0); q.lineTo(0, 0); q.fill(); return c; });
    for (let i = 0; i < 2; i++) { g.save(); g.translate(w * (.12 + i * .34), h * .8); g.rotate(Math.sin(t * (.33 + i * .11) + i * 2) * .55); g.globalAlpha = .2; g.imageSmoothingEnabled = false; g.drawImage(beamC, -h * .05, -h * .62, h * .1, h * .62); g.restore(); }
    g.imageSmoothingEnabled = true;
    // enemy fire raining past, behind the hero
    const cols = [BULLET_COLORS.pink, BULLET_COLORS.orange, BULLET_COLORS.yellow];
    for (let i = 0; i < 12; i++) {
      const k = (LAT[i * 3 + 40] + t * (.035 + LAT[i] * .04)) % 1, ang = TAU * (.1 + LAT[i * 5 + 60] * .8), d = a.mh * (.28 + k * 1.1);
      const x = a.hx + Math.cos(ang) * d, y = a.hy - a.mh * .3 + Math.sin(ang) * d * .8, b = bullet(i % 3 ? 'orb' : 'needle', cols[i % 3]), z = .7 + k * 1.3;
      g.save(); g.translate(x, y); g.rotate(ang + Math.PI / 2); g.globalAlpha = Math.min(1, k * 5, (1 - k) * 4) * .9; g.drawImage(b.frames[0], -b.w * z / 2, -b.h * z / 2, b.w * z, b.h * z); g.restore();
    }
    const cx = a.hx - sway * 5, cy = a.hy + bob * 4, cs = Math.cos(a.lean), sn = Math.sin(a.lean);
    const at = (x, y) => [cx + (x * cs - y * sn) * u, cy + (x * sn + y * cs) * u];
    for (const s of [-1, 1]) { const [x, y] = at(s * 8.5, 33.5); flame(g, x, y, 15 * u, t + s); glow(x, y + 5 * u, 11 * u, '#46d8ff', .45); }
    const shot = orb('#39e5ff');
    for (const s of [-1, 1]) {
      const [x, y] = at(s * 18.5, -32);
      for (let i = 0; i < 4; i++) { const k = (t * 1.4 + i / 4 + (s > 0 ? .12 : 0)) % 1, d = k * h * .6; g.globalAlpha = 1 - k; g.drawImage(shot, x + d * sn - 2.2 * u, y - d * cs - 9 * u, 4.4 * u, 18 * u); }
      g.globalAlpha = 1;
    }
    g.drawImage(a.hero, cx + a.ox, cy + a.oy, a.w, a.h);
    const [rx, ry] = at(0, -1); glow(rx, ry, 9 * u, '#39e5ff', .4 + .15 * Math.sin(t * 2.4));
    for (const s of [-1, 1]) { const [x, y] = at(s * 18.5, -31.5); glow(x, y, 7 * u, '#8ff3ff', .65 + .3 * Math.sin(t * 17 + s)); }
    // drifting embers
    for (let i = 0; i < 36; i++) {
      const p = LAT[i + 300], q = LAT[i + 400], r = LAT[i + 500];
      const x = (p * w + Math.sin(t * (.4 + r) + i) * 30 + t * 12 * r + w) % w, y = h - (q * h + t * (14 + r * 40)) % h;
      glow(x, y, 1.5 + r * r * 9, r > .8 ? '#ffd9a0' : '#ff8a44', .35 + .45 * Math.abs(Math.sin(t * 2 + i)));
    }
    for (let i = 0; i < 7; i++) { const p = LAT[i + 600], q = LAT[i + 700], x = (p * w * 1.4 + t * (16 + q * 30)) % (w * 1.3) - w * .15, y = h * (.04 + q * .9) + Math.sin(t * .7 + i) * 14, r = 4 + q * 11; g.save(); g.translate(x, y); g.rotate(t * (q - .5) * 2 + i); g.fillStyle = 'rgba(6,12,18,.85)'; g.beginPath(); g.moveTo(-r, -r * .2); g.lineTo(-r * .2, -r * .7); g.lineTo(r, -r * .1); g.lineTo(r * .3, r * .6); g.fill(); g.strokeStyle = 'rgba(255,160,100,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-r * .2, -r * .7); g.lineTo(r, -r * .1); g.stroke(); g.restore(); }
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
