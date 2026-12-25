// Sprite drawing shared by the game and the test bench, plus a flat placeholder pack used for anything an era has not drawn.
const W = 480, H = 720;
function drawSprite(ctx, s, x, y, o = {}) {
  const set = o.bank !== undefined && s.banks ? s.banks[o.bank + 2] : s.frames;
  const f = set[(o.frame !== undefined ? o.frame : Math.floor((o.t || 0) * (s.fps || 1))) % set.length] || set[0];
  ctx.save();
  ctx.imageSmoothingEnabled = !!s.smooth;
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  if (!o.rot && !s.smooth && s.px > 1) { x = Math.round(x / s.px) * s.px; y = Math.round(y / s.px) * s.px; }
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  if (o.scale || o.sx) ctx.scale((o.scale || 1) * (o.sx || 1), o.scale || 1);
  ctx.drawImage(o.flash ? flashOf(f, o.flash, o.flashAmt || .75) : f, -s.ox, -s.oy, s.w, s.h);
  ctx.restore();
}
// A tinted silhouette of a frame, for hit flashes. Cached per frame; FLASHES only keeps count of them (see Shelf in util.js).
const flashCache = new WeakMap(), FLASHES = new Shelf(true);
function flashOf(f, color, amt) {
  let m = flashCache.get(f); if (!m) flashCache.set(f, m = {});
  const key = color + amt; if (!m[key]) { const c = mkCanvas(f.width, f.height), g = c.getContext('2d'); g.drawImage(f, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = amt; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); m[key] = c; }
  const c = m[key]; if (!FLASHES.get(c)) FLASHES.set(c, { pic: c, free() { delete m[key]; freeCanvas(c); } }); return c;
}
// ---------- rigs in 2D ----------
// A joint's picture: the era draws the joint's own parts, then every pixel of the era's full picture that shows this joint is copied on top,
// so hand-made detail survives being cut up. A joint's own outline shows only where the full picture could not show it. Packs with `limbs: 'own'` skip the copying.
{
  const cache = new Map();
  const path = (g, p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.closePath(); };
  const owners = new WeakMap(); // which part each pixel of a full picture belongs to
  window.limbSprite = (pack, R, q) => {
    let by = cache.get(pack); if (!by) cache.set(pack, by = new Shelf()); let s = by.get(q.name); if (s) return s;
    const own = pack.sprite(q.name); if (pack.limbs === 'own') { by.set(q.name, own); return own; }
    const all = pack.sprite(R.name), k = all.frames[0].width / all.w, joint = new Set(q.parts), px = pack.px || 1, hard = !all.smooth;
    const parts = MODELS[R.name].parts.map((o, i) => [o, i]).sort((a, b) => a[0].z - b[0].z || a[1] - b[1]).map(o => o[0]);
    const W0 = all.frames[0].width, H0 = all.frames[0].height;
    const n = Math.max(all.frames.length, own.frames.length), b = q.parts.length ? partsBox(q.parts) : [0, 0, 1, 1], pad = 10, X0 = Math.floor((b[0] - pad) / px) * px, Y0 = Math.floor((b[1] - pad) / px) * px, w = Math.ceil((b[2] + pad - X0) / px) * px, h = Math.ceil((b[3] + pad - Y0) / px) * px;
    const at = o => [Math.round((-o.ox - X0) * k), Math.round((-o.oy - Y0) * k)], [ax, ay] = at(all), mask = mkCanvas(w * k, h * k), mw = mask.width, mh = mask.height, g = mask.getContext('2d', { willReadFrequently: hard }); // everything below happens in the joint's own small window; the full picture sits at ax, ay in it
    if (hard) { // every texel of the full picture belongs to exactly one part: the top one over it, else the nearest (so hand-drawn outlines travel with their limb)
      let own2 = owners.get(all); if (!own2) { own2 = new Array(W0 * H0); const bb = parts.map(o => partsBox([o]));
        for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) {
          const X = (x + .5) / k - all.ox, Y = (y + .5) / k - all.oy; let top = null, near = null, nd = 1e9;
          for (let i = 0; i < parts.length; i++) { const q = bb[i], far = Math.max(q[0] - X, X - q[2], q[1] - Y, Y - q[3]); if (far > px && far > nd) continue; const v = sdPoly(parts[i].p, X, Y); if (v < px * .3) top = parts[i]; if (v < nd) { nd = v; near = parts[i]; } }
          own2[y * W0 + x] = top || near;
        } owners.set(all, own2); }
      const d = g.createImageData(mw, mh); for (let y = Math.max(0, ay); y < Math.min(mh, H0 + ay); y++) for (let x = Math.max(0, ax); x < Math.min(mw, W0 + ax); x++) if (joint.has(own2[(y - ay) * W0 + x - ax])) d.data[(y * mw + x) * 4 + 3] = 255;
      g.putImageData(d, 0, 0);
    } else {
      g.setTransform(k, 0, 0, k, ax + all.ox * k, ay + all.oy * k); g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = '#000';
      for (const o of parts) { path(g, o.p); if (joint.has(o)) { g.globalCompositeOperation = 'source-over'; g.fill(); } else { g.globalCompositeOperation = 'destination-out'; g.fill(); g.lineWidth = px * 2.2; g.stroke(); } }
    }
    // Where the joint's own drawing may show: only where it is hidden at rest, or outside the whole model. Never as a rim over the parts below it.
    const me = R.list.indexOf(q), rank = R.order.indexOf(me), lower = new Set(); for (let r = 0; r < rank; r++) for (const o of R.list[R.order[r]].parts) lower.add(o);
    const rim = mkCanvas(w * k, h * k), e = rim.getContext('2d'); e.setTransform(k, 0, 0, k, -X0 * k, -Y0 * k); e.fillStyle = '#000';
    for (const o of parts) if (hard ? !joint.has(o) : lower.has(o)) { path(e, o.p); e.fill(); }
    e.globalCompositeOperation = 'destination-out'; if (!hard) for (const o of parts) if (joint.has(o)) { path(e, o.p); e.fill(); }
    const inside = hard ? mkCanvas(mw, mh) : rim, cut = mkCanvas(mw, mh), u = cut.getContext('2d'), frames = [];
    if (hard) { const u2 = inside.getContext('2d'); u2.setTransform(k, 0, 0, k, -X0 * k, -Y0 * k); for (const o of q.parts) { path(u2, o.p); u2.fill(); } u2.globalCompositeOperation = 'destination-in'; u2.setTransform(1, 0, 0, 1, 0, 0); u2.drawImage(rim, 0, 0); }
    for (let i = 0; i < n; i++) {
      const c = mkCanvas(w * k, h * k), t = c.getContext('2d'); t.imageSmoothingEnabled = false; const f = own.frames[i % own.frames.length]; t.drawImage(f, ...at(own), f.width * k * own.w / f.width, f.height * k * own.h / f.height);
      if (hard) { // keep the joint's own drawing only inside its polygons where another part covers it
        t.globalCompositeOperation = 'destination-in'; t.drawImage(inside, 0, 0); t.globalCompositeOperation = 'source-over';
      } else { t.globalCompositeOperation = 'destination-out'; t.drawImage(rim, 0, 0); t.globalCompositeOperation = 'source-over'; }
      u.globalCompositeOperation = 'copy'; u.drawImage(all.frames[i % all.frames.length], ax, ay); u.globalCompositeOperation = 'destination-in'; u.drawImage(mask, 0, 0); t.drawImage(cut, 0, 0); frames.push(c);
    }
    for (const c of [mask, rim, inside, cut]) freeCanvas(c); own.spent = q.name !== R.name;
    s = { frames, fps: all.fps, px, smooth: all.smooth, w, h, ox: -X0, oy: -Y0, free: () => frames.forEach(freeCanvas) }; by.set(q.name, s); return s;
  };
  window.warmRig = (pack, name) => { const R = RIGS[name]; if (!R) return pack.sprite(name); if (pack.live && pack.live.ok()) return pack.live.warm(name); for (const i of R.order) limbSprite(pack, R, R.list[i]); };
  // o: t, rot, scale, alpha, flash (colour), flashAmt, glow (colour), lost (Set of joints to leave out), only (joint index)
  const scratch = mkCanvas(8, 8), sg = scratch.getContext('2d');
  window.drawRig = (ctx, pack, name, x, y, pose, o = {}) => {
    const R = RIGS[name], M = o.mats || RIG.mats(R, pose, R.tmp || (R.tmp = [])), N = RIG.N, G = RIG.IX.g , fine = !((pack.px || 1) > 1) || pack.sprite(name).smooth, px = fine ? 1 : pack.px, hard = !fine || o.flat; // flat: one even silhouette, for shadows
    let g = ctx, k = o.scale || 1, S = 0; ctx.save(); if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
    if (hard) { // draw on the era's own pixel grid, so turned limbs stay made of square pixels
      const rad = RIG.reach(R, M) * (o.rot ? 1.42 : 1) + 8; S = Math.ceil(rad / px) * 2; if (scratch.width < S || scratch.height < S) { scratch.width = scratch.height = S; } g = sg; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, S, S); g.setTransform(1 / px, 0, 0, 1 / px, S / 2, S / 2); g.imageSmoothingEnabled = fine;
    } else { g.translate(x, y); if (k !== 1) g.scale(k, k); g.imageSmoothingEnabled = true; }
    if (o.rot) g.rotate(o.rot);
    for (const i of o.only !== undefined ? [o.only] : R.order) {
      const q = R.list[i]; if (o.lost && o.lost.has(q.id)) continue; const s = limbSprite(pack, R, q), m = M[i], f = s.frames[Math.floor((o.t || 0) * (s.fps || 1)) % s.frames.length] || s.frames[0], lit = Math.min(1, pose[i * N + G]);
      g.save(); g.transform(m[0], m[1], m[2], m[3], m[4], m[5]); g.drawImage(o.flash ? flashOf(f, o.flash, o.flashAmt || .75) : f, -s.ox, -s.oy, s.w, s.h);
      if (lit > .03 && !o.flat) { // red-hot, but with the drawing still visible: a warm tint, then the picture added onto itself
        const a = g.globalAlpha; g.globalAlpha = a * lit * .4; g.drawImage(flashOf(f, o.glow || '#ff6a1c', 1), -s.ox, -s.oy, s.w, s.h); g.globalAlpha = a * lit * .5; g.globalCompositeOperation = 'lighter'; g.drawImage(f, -s.ox, -s.oy, s.w, s.h); g.globalCompositeOperation = 'source-over'; g.globalAlpha = a; } g.restore();
    }
    if (hard) { ctx.imageSmoothingEnabled = fine; if (!fine) x = Math.round(x / px) * px, y = Math.round(y / px) * px; const d = S * px * k; ctx.drawImage(scratch, 0, 0, S, S, x - d / 2, y - d / 2, d, d); }
    ctx.restore();
  };
}
{
  const cache = new Shelf(), memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  const poly = (g, p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.closePath(); };
  const FLAT = {
    name: 'Placeholder', px: .5, fonts: [], fontUrl: '',
    sprite: n => memo('s' + n, () => {
      const m = MODELS[n], [x0, y0, x1, y1] = m.box, pad = 4, w = x1 - x0 + pad * 2, h = y1 - y0 + pad * 2, c = mkCanvas(w * 2, h * 2), g = c.getContext('2d');
      g.scale(2, 2); g.translate(pad - x0, pad - y0); g.strokeStyle = '#14101e'; g.lineWidth = 1;
      for (const q of m.parts) { poly(g, q.p); g.fillStyle = m.pal[q.c]; g.fill(); g.stroke(); }
      return { frames: [c], fps: 1, px: .5, smooth: true, w, h, ox: pad - x0, oy: pad - y0 };
    }),
    bullet: (type, color) => memo('b' + type + color, () => {
      const r = BULLET_TYPES[type], s = r * 2 + 8, c = mkCanvas(s * 2, s * 2), g = c.getContext('2d'); g.scale(2, 2); g.translate(s / 2, s / 2);
      const el = (q, col) => { g.beginPath(); g.ellipse(0, 0, type === 'needle' || type === 'shard' ? q * .6 : q, q, 0, 0, TAU); g.fillStyle = col; g.fill(); };
      el(r + 2, '#1a0f22'); el(r + .5, color); el(r * .55, '#fff'); return { frames: [c], fps: 1, px: .5, smooth: true, w: s, h: s, ox: s / 2, oy: s / 2 };
    }),
    boom: size => memo('x' + size, () => {
      const d = [44, 90, 190][size], frames = []; for (let i = 0; i < 10; i++) { const c = mkCanvas(d, d), g = c.getContext('2d'), k = i / 9; g.beginPath(); g.arc(d / 2, d / 2, d / 2 * (.3 + .7 * k), 0, TAU); g.strokeStyle = `rgba(255,200,90,${1 - k})`; g.lineWidth = d * .2 * (1 - k) + 1; g.stroke(); frames.push(c); }
      return { frames, fps: [28, 20, 11][size], px: 1, smooth: true, w: d, h: d, ox: d / 2, oy: d / 2 };
    }),
    spark(g, x, y, s, col, life) { g.globalAlpha = life; g.fillStyle = col; g.fillRect(x - s / 2, y - s / 2, s, s); g.globalAlpha = 1; },
    beam(g, x1, y1, x2, y2, w, col) { for (const [k, c] of [[1, col], [.5, '#fff']]) { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); } },
    bolt(g, p, col) { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.stroke(); },
    telegraph(g, x1, y1, x2, y2, w, k) { g.globalAlpha = .2 + .4 * k; g.strokeStyle = '#ff3355'; g.lineWidth = Math.max(1.5, w * k * .4); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.globalAlpha = 1; },
    // energy gathering at a muzzle before an attack, k 0 -> 1
    charge(g, x, y, r, col, k, t) { g.save(); g.strokeStyle = col; g.lineWidth = 1.6; g.globalAlpha = .35 + .6 * k; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * 2.4 + t * 2, d = r * (1.2 + 2.4 * ((i * .37 + 1 - k * 1.7 - t * .8) % 1 + 1) % 1 * 2.4), c = Math.cos(a), s = Math.sin(a); g.moveTo(x + c * d, y + s * d); g.lineTo(x + c * (d + 6 + 6 * k), y + s * (d + 6 + 6 * k)); } g.stroke(); const q = r * (.25 + .75 * k) * (1 + .12 * Math.sin(t * 40)); g.fillStyle = col; g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, q * .55, 0, TAU); g.fill(); g.restore(); },
    // ground warning before a physical attack. m = { shape: 'circle' (x, y, r) | 'lane' (x1, y1, x2, y2, w) | 'cone' (x, y, ang, spread, r) }, k 0 -> 1, hit = true in the moment it lands
    danger(g, m, k, t, hit) { g.save(); const col = '#ff3355'; g.beginPath(); if (m.shape === 'circle') g.arc(m.x, m.y, m.r, 0, TAU); else if (m.shape === 'cone') { g.moveTo(m.x, m.y); g.arc(m.x, m.y, m.r, m.ang - m.spread / 2, m.ang + m.spread / 2); g.closePath(); } else { const a = Math.atan2(m.y2 - m.y1, m.x2 - m.x1), nx = -Math.sin(a) * m.w / 2, ny = Math.cos(a) * m.w / 2; g.moveTo(m.x1 + nx, m.y1 + ny); g.lineTo(m.x2 + nx, m.y2 + ny); g.lineTo(m.x2 - nx, m.y2 - ny); g.lineTo(m.x1 - nx, m.y1 - ny); g.closePath(); }
      g.globalAlpha = hit ? .7 : .1 + .22 * k; g.fillStyle = hit ? '#ffffff' : col; g.fill(); g.globalAlpha = .55 + .45 * k; g.strokeStyle = col; g.lineWidth = 2.5; g.setLineDash([9, 6]); g.lineDashOffset = -t * 40; g.stroke(); g.setLineDash([]);
      g.globalAlpha = .3 + .4 * k; g.fillStyle = col; g.beginPath(); if (m.shape === 'circle') g.arc(m.x, m.y, m.r * k, 0, TAU); else if (m.shape === 'cone') { g.moveTo(m.x, m.y); g.arc(m.x, m.y, m.r * k, m.ang - m.spread / 2, m.ang + m.spread / 2); } g.fill(); g.restore(); },
    ring(g, x, y, r, col, k) { g.globalAlpha = k; g.strokeStyle = col; g.lineWidth = 1 + 5 * k; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.globalAlpha = 1; },
    flame(g, x, y, s, t) { const l = s * (.8 + .3 * Math.sin(t * 50)); g.fillStyle = '#ff9a2a'; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y); g.lineTo(x, y + l); g.fill(); },
    shield(g, x, y, r, k) { g.globalAlpha = .3 + .5 * k; g.strokeStyle = '#58d8ff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.globalAlpha = 1; },
    world: i => memo('w' + i, () => {
      const T = THEMES[i], c = mkCanvas(256, 480), g = c.getContext('2d'), n = noiseTile(i + 1);
      for (let y = 0; y < 480; y += 8) for (let x = 0; x < 256; x += 8) { g.fillStyle = T.ramp[clamp(Math.floor(n(x / 48, y / 48, 10) * 4), 0, 3)]; g.fillRect(x, y, 8, 8); }
      return { base: c, over: null, light: false };
    }),
    weather() {},
    hud: {
      text(g, s, x, y, size, align = 'left', col = '#fff') { g.font = `700 ${size}px sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = '#111'; g.lineJoin = 'round'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); },
      bar(g, x, y, w, h, f, col) { g.fillStyle = '#111'; g.fillRect(x - 1, y - 1, w + 2, h + 2); g.fillStyle = col; g.fillRect(x, y, w * clamp(f), h); },
      pip(g, x, y, s, kind, full) { g.fillStyle = full ? { hull: '#ff4a5c', bomb: '#ffb52e', shield: '#4fd0ff', bolt: '#ffc83d', pixel: '#ff4fa3' }[kind] : '#555'; g.fillRect(x - s / 2, y - s / 2, s, s); },
      panel(g, x, y, w, h) { g.fillStyle = 'rgba(10,10,20,.6)'; g.fillRect(x, y, w, h); }
    }
  };
  // Pack(id): the art pack in js/era<id>.js with every gap filled from the placeholder. Era(n): the pack of step n on the line (LINE in data.js).
  window.Era = n => window.Pack(LINE[n]);
  const full = [];
  window.Pack = n => full[n] || (full[n] = Object.assign({}, FLAT, ERAS[n] || {}, { hud: Object.assign({}, FLAT.hud, ERAS[n] && ERAS[n].hud) }));
}
// Scroll a world into view. y = distance travelled, px = parallax shift from the player.
// `scene` (optional) = { casters, lights } for packs whose ground is a live 3D scene.
function drawWorld(ctx, pack, i, y, shift = 0, t = 0, scene) {
  if (pack.liveWorld && pack.liveWorld(ctx, i, y, shift, t, scene)) return null;
  const w = pack.world(i); ctx.imageSmoothingEnabled = !!pack.smoothWorld;
  const o = ((y % 960) + 960) % 960, x = -16 - shift * 12;
  for (let k = o - 960; k < H; k += 960) ctx.drawImage(w.base, x, Math.round(k * 2) / 2, 512, 960);
  return w;
}
function drawWorldOver(ctx, pack, i, y, shift = 0) {
  if (pack.liveWorld && pack.live && pack.live.ok()) return;
  const w = pack.world(i); if (!w.over) return; ctx.imageSmoothingEnabled = !!pack.smoothWorld;
  const o = ((y * 1.9 % 960) + 960) % 960; for (let k = o - 960; k < H; k += 960) ctx.drawImage(w.over, -16 - shift * 16, Math.round(k * 2) / 2, 512, 960);
}
