// Era 0, "Sketch": a talented, bored kid's school notebook. Pencil and ballpoint, coloured pencils, paper cut-outs.
{
  const INK = '#2a2438', PENCIL = '#4a4652', PAPER = '#fdfbf3', FONT = '"Gochi Hand", "Patrick Hand", "Comic Sans MS", cursive';
  const memo = (map, k, f) => { let v = map.get(k); if (v === undefined) map.set(k, v = f()); return v; };

  // ---------- pencil primitives ----------
  // A hand-drawn segment: slight bow and jitter, running a bit past both ends.
  function seg(g, x1, y1, x2, y2, R, amp, over) {
    const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, o1 = R() * over, o2 = R() * over, j = () => (R() - .5) * amp;
    g.moveTo(x1 - ux * o1 + j(), y1 - uy * o1 + j());
    g.quadraticCurveTo(x1 + dx / 2 - uy * j() * 2.2, y1 + dy / 2 + ux * j() * 2.2, x2 + ux * o2 + j(), y2 + uy * o2 + j());
  }
  function polyPath(g, p) { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.closePath(); }
  const bbox = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } return [a, b, c, d]; };
  // Wobbly ellipse that goes a little more than once round.
  function loop(g, x, y, rx, ry, R, amp, turns = 1.12) {
    const a0 = R() * TAU, n = Math.max(10, Math.round(Math.max(rx, ry) * .9) + 8);
    for (let i = 0; i <= n; i++) {
      const a = a0 + i / n * TAU * turns, k = 1 + (R() - .5) * amp / Math.max(rx, 3) + (i / n - .5) * amp * .7 / Math.max(rx, 3);
      g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k);
    }
  }
  // Outline of a polygon (or disc): a firm stroke plus a lighter second go.
  function outline(g, p, disc, R, u, col = INK, w = .85, over = 1.8) {
    g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round';
    const bb = bbox(p), rx = (bb[2] - bb[0]) / 2, ry = (bb[3] - bb[1]) / 2;
    for (let pass = 0; pass < 2; pass++) {
      g.lineWidth = w * u * (pass ? .55 : 1); g.beginPath();
      if (disc) loop(g, bb[0] + rx, bb[1] + ry, rx, ry, R, (pass ? 1.6 : .7) * u);
      else for (let i = 0, n = p.length; i < n; i += 2) seg(g, p[i], p[i + 1], p[(i + 2) % n], p[(i + 3) % n], R, (pass ? 1.3 : .55) * u, over * u);
      g.stroke();
    }
  }
  // Parallel coloured-pencil strokes over a box (clip first).
  function hatch(g, bb, col, ang, gap, width, R) {
    const cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2, r = Math.hypot(bb[2] - bb[0], bb[3] - bb[1]) / 2 + 1, c = Math.cos(ang), s = Math.sin(ang);
    g.strokeStyle = col; g.lineWidth = width; g.lineCap = 'round'; g.beginPath();
    for (let o = -r + R() * gap; o < r; o += gap * (.8 + R() * .4)) {
      const a = r * (.85 + R() * .3), b = r * (.85 + R() * .3), m = (R() - .5) * gap;
      g.moveTo(cx - s * o - c * a, cy + c * o - s * a);
      g.quadraticCurveTo(cx - s * (o + m), cy + c * (o + m), cx - s * (o + (R() - .5) * gap) + c * b, cy + c * (o + (R() - .5) * gap) + s * b);
    }
    g.stroke();
  }
  // Scribble-filled shape with outline. R seeds differ per boil frame.
  function shape(g, p, col, R, u = 1, o = {}) {
    const bb = bbox(p), small = Math.min(bb[2] - bb[0], bb[3] - bb[1]) < 7 * u, gap = (o.gap || (small ? 1.25 : 1.75)) * u, ang = o.ang !== undefined ? o.ang : -.95;
    g.save(); polyPath(g, p); g.fillStyle = mixHex(PAPER, col, small ? .72 : .3); g.fill(); g.clip();
    hatch(g, bb, col, ang + (R() - .5) * .1, gap, 1.3 * u, R);
    if (!small) {
      // shade: a second, darker pass on the lower right
      const w = bb[2] - bb[0], h = bb[3] - bb[1];
      g.save(); g.beginPath(); g.moveTo(bb[2] + 2, bb[1] + h * .15); g.lineTo(bb[2] + 2, bb[3] + 2); g.lineTo(bb[0] + w * .15, bb[3] + 2); g.quadraticCurveTo(bb[0] + w * .75, bb[1] + h * .8, bb[2] + 2, bb[1] + h * .15); g.clip();
      hatch(g, bb, rgba(mixHex(col, '#241a4a', .45), .85), ang + 1.25, gap * 1.15, .8 * u, R); g.restore();
      // paper left white where the light hits
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.5 * u; g.beginPath(); seg(g, bb[0] + w * .22, bb[1] + h * .42, bb[0] + w * .46, bb[1] + h * .17, R, u, 0); g.stroke();
    }
    g.restore(); outline(g, p, o.disc, R, u, o.line || INK, o.lw || .85, small ? .6 : 1.7);
  }

  // ---------- little doodle vocabulary ----------
  const line = (g, R, u, col, w, ...v) => { g.strokeStyle = col; g.lineWidth = w * u; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < v.length - 2; i += 2) seg(g, v[i], v[i + 1], v[i + 2], v[i + 3], R, .5 * u, .4 * u); g.stroke(); };
  const dot = (g, x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const starPts = (x, y, r, r2, n, rot, R, j = 0) => { const o = []; for (let i = 0; i < n * 2; i++) { const a = rot + i / (n * 2) * TAU, q = (i % 2 ? r2 : r) * (1 + (R ? (R() - .5) * j : 0)); o.push(x + Math.cos(a) * q, y + Math.sin(a) * q); } return o; };
  const doodleStar = (g, x, y, r, col, R, u) => { const p = starPts(x, y, r, r * .45, 5, -Math.PI / 2); polyPath(g, p); g.fillStyle = col; g.fill(); outline(g, p, false, R, u, INK, .6, .8); };
  const heartPath = (g, x, y, s) => { g.moveTo(x, y + s * .75); g.bezierCurveTo(x - s * 1.25, y - s * .1, x - s * .65, y - s * .95, x, y - s * .3); g.bezierCurveTo(x + s * .65, y - s * .95, x + s * 1.25, y - s * .1, x, y + s * .75); };
  const words = (g, s, x, y, size, col = INK, rot = 0, halo = PAPER) => {
    g.save(); g.translate(x, y); g.rotate(rot); g.font = `${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (halo) { g.strokeStyle = halo; g.lineWidth = Math.max(2, size * .22); g.strokeText(s, 0, 0); }
    g.fillStyle = col; g.fillText(s, 0, 0); g.restore();
  };
  const arrow = (g, R, u, x1, y1, x2, y2, col = INK) => { const a = Math.atan2(y2 - y1, x2 - x1), l = 5 * u; line(g, R, u, col, .9, x1, y1, x2, y2); line(g, R, u, col, .9, x2 - Math.cos(a - .5) * l, y2 - Math.sin(a - .5) * l, x2, y2, x2 - Math.cos(a + .5) * l, y2 - Math.sin(a + .5) * l); };
  // An angry eye on top of a glowing part.
  function eye(g, x, y, r, col, R, u, brow = true) {
    dot(g, x, y, r, '#fff');
    g.strokeStyle = INK; g.lineWidth = .8 * u; g.beginPath(); loop(g, x, y, r, r, R, .6 * u); g.stroke();
    dot(g, x + (R() - .5) * r * .2, y + r * .18, r * .58, col); dot(g, x, y + r * .25, r * .34, INK); dot(g, x - r * .22, y - r * .05, r * .17, '#fff');
    if (brow) { const s = x > .5 ? -1 : x < -.5 ? 1 : 0; line(g, R, u, INK, 1.5, x - r * 1.15, y - r * .95 - s * r * .4, x + r * 1.15, y - r * .95 + s * r * .4); }
  }
  function teeth(g, x, y, w, h, n, R, u) {
    const p = [x - w / 2, y, x + w / 2, y, x + w * .36, y + h, x - w * .36, y + h];
    polyPath(g, p); g.fillStyle = '#3a1830'; g.fill();
    for (let i = 0; i < n; i++) { const a = x - w / 2 + i * w / n, b = a + w / n, t = [a, y, b, y, (a + b) / 2, y + h * .62]; polyPath(g, t); g.fillStyle = PAPER; g.fill(); outline(g, t, false, R, u, INK, .55, .4); }
    outline(g, p, false, R, u, INK, 1, 1.5);
  }
  const rivets = (g, R, u, pts) => { for (let i = 0; i < pts.length; i += 2) { g.strokeStyle = INK; g.lineWidth = .65 * u; g.beginPath(); loop(g, pts[i], pts[i + 1], 1.6, 1.6, R, .5); g.stroke(); dot(g, pts[i] + .4, pts[i + 1] + .4, .5, INK); } };
  const mirrored = pts => { const o = pts.slice(); for (let i = 0; i < pts.length; i += 2) o.push(-pts[i], pts[i + 1]); return o; };

  // ---------- hand-drawn extras per model (model coordinates) ----------
  // Lettering on a jointed model has to sit wholly on its trunk, or a moving limb carries off half a word.
  // Look for the nearest such spot (a little smaller if need be); a word with nowhere to go is left out.
  let jointed = null; // the rig of the model being decorated
  function note(g, str, x, y, size, col, rot = 0, halo) {
    if (!jointed) return words(g, str, x, y, size, col, rot, halo);
    const all = MODELS[jointed.name].parts, trunk = new Set(jointed.list[0].parts), c = Math.cos(rot), s = Math.sin(rot);
    const onTrunk = (px, py) => { let top = null; for (const q of all) if ((!top || q.z >= top.z) && sdPoly(q.p, px, py) < (trunk.has(q) ? -.6 : 3)) top = q; return top && trunk.has(top); }; // moving parts get a margin
    for (const k of [1, .82, .66]) {
      const f = size * k; if (f < 7) break; g.font = `${f}px ${FONT}`; const w = g.measureText(str).width / 2, h = f * .34;
      const fits = (X, Y) => { for (let i = -4; i <= 4; i++) for (let j = -1; j <= 1; j++) { const a = i / 4 * w, b = j * h; if (!onTrunk(X + a * c - b * s, Y + a * s + b * c)) return false; } return true; };
      for (let d = 0; d <= 110; d += 4) for (let i = 0, n = d ? Math.ceil(d / 3) : 1; i < n; i++) { const a = i / n * TAU + 1.57, X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d; if (fits(X, Y)) return words(g, str, X, Y, f, col, rot, halo); }
    }
  }

  const DECOR = {
    mech(g, R, u) {
      // face in the visor
      const v = [-5.6, -18, 5.6, -18, 4.6, -11.5, -4.6, -11.5]; polyPath(g, v); g.fillStyle = '#a5ecff'; g.fill(); outline(g, v, false, R, u, INK, .8, .8);
      for (const x of [-2.3, 2.3]) { dot(g, x, -15.2, 1.45, INK); dot(g, x - .45, -15.7, .45, '#fff'); }
      line(g, R, u, INK, .7, -2.4, -12.9, -.8, -12.2, 1, -12.2, 2.6, -13.2);
      g.fillStyle = '#ff5238'; g.beginPath(); heartPath(g, 0, -1, 3.6); g.fill(); g.strokeStyle = INK; g.lineWidth = .7 * u; g.stroke(); dot(g, -1.2, -2.2, .7, '#fff');
      doodleStar(g, -18.5, -8, 4, '#ffc83d', R, u); note(g, '07', 18.5, -5.5, 6.5, INK, .12, null);
      rivets(g, R, u, mirrored([10, 1, 20, 17, 9, 29])); rivets(g, R, u, [-7.5, 7.5, 7.5, 7.5]);
      for (const s of [-1, 1]) { line(g, R, u, INK, .9, s * 18.5, -30, s * 18.5, -33); line(g, R, u, INK, .6, s * 7, 20, s * 14, 19); line(g, R, u, INK, .6, s * 6, 24, s * 14, 23); }
      line(g, R, u, INK, .7, 5.5, -26, 8, -31); dot(g, 8, -31.5, 1.3, '#ff5238');
    },
    boss_compactor(g, R, u) {
      for (const s of [-1, 1]) { eye(g, s * 19, -30, 9, '#ff5a3c', R, u); for (let y = -44; y < 30; y += 18) line(g, R, u, INK, 1, s * 48, y, s * 68, y + 6); }
      teeth(g, 0, -12, 44, 16, 6, R, u); rivets(g, R, u, mirrored([36, -46, 39, -12, 30, 10, 58, -50, 58, 36]));
      note(g, 'CARL', 0, -44, 13, INK, -.08); if (!jointed) arrow(g, R, u, -46, 66, -16, 30); note(g, 'CRUNCH!', -34, 74, 13, '#c4282f', -.15);
      for (let i = 0; i < 4; i++) line(g, R, u, PENCIL, .8, -26 + i * 2, -72 - i * 4, -18 + i * 3, -76 - i * 4);
    },
    boss_anchor(g, R, u) {
      eye(g, 0, 6, 11, '#ffb700', R, u); for (const s of [-1, 1]) { eye(g, s * 10, -20, 4.2, '#e2574c', R, u); for (let y = -84; y < 70; y += 17) rivets(g, R, u, [s * 29, y]); }
      teeth(g, 0, 22, 30, 11, 5, R, u); note(g, 'S.S. GRUMP', 0, 56, 10.5, INK, 0);
      g.strokeStyle = PENCIL; g.lineWidth = .9; for (let i = 0; i < 6; i++) { g.beginPath(); loop(g, -8 - i * 6, -96 + Math.sin(i * 1.7) * 3, 4, 3, R, .8); g.stroke(); }
      for (const y of [86, 94]) line(g, R, u, '#2c6fb0', 1.1, -18, y, -9, y - 5, 0, y, 9, y - 5, 18, y);
    },
    boss_scorpion(g, R, u) {
      for (const s of [-1, 1]) { eye(g, s * 9, 25, 6.5, '#7ac81f', R, u); eye(g, s * 19, 16, 3.6, '#7ac81f', R, u, false); }
      teeth(g, 0, 33, 16, 8, 4, R, u); for (let y = -36; y < 8; y += 8) line(g, R, u, INK, .6, -12, y, -4, y + 3, 4, y + 3, 12, y);
      note(g, 'POISON!', -48, -86, 12, '#5a8a10', -.2); if (!jointed) arrow(g, R, u, -30, -88, -13, -92);
      for (const [x, y] of [[13, -104], [20, -94], [15, -84]]) { g.fillStyle = '#8fe02c'; g.beginPath(); g.moveTo(x, y - 5); g.quadraticCurveTo(x + 4, y + 2, x, y + 3); g.quadraticCurveTo(x - 4, y + 2, x, y - 5); g.fill(); g.strokeStyle = INK; g.lineWidth = .7; g.stroke(); }
    },
    boss_mantis(g, R, u) {
      for (const s of [-1, 1]) {
        eye(g, s * 18, 30, 11, '#ff4f8a', R, u);
        for (let i = 0; i < 4; i++) line(g, R, u, PENCIL, .7, s * 20, -24 - i * 3, s * (90 - i * 8), -74 + i * 11);
        for (let i = 0; i < 5; i++) { const x = s * (58 - i * 5), y = 40 + i * 10, t = [x, y - 4, x - s * 8, y + 1, x - s * 1, y + 5]; polyPath(g, t); g.fillStyle = PAPER; g.fill(); outline(g, t, false, R, u, INK, .7, .5); }
        line(g, R, u, INK, 1, s * 6, -104, s * 18, -120 + (s > 0 ? 4 : 0));
      }
      line(g, R, u, INK, 1.1, -10, 49, -4, 53, 0, 49, 4, 53, 10, 49); note(g, 'hi :)', -44, -74, 12, INK, -.25);
    },
    boss_cryo(g, R, u) {
      eye(g, 0, -16, 13, '#19bde8', R, u, false); line(g, R, u, INK, 2.2, -19, -35, 0, -26, 19, -35);
      teeth(g, 0, 10, 36, 13, 6, R, u);
      for (const s of [-1, 1]) { eye(g, s * 7, -54, 3.6, '#19bde8', R, u, false); for (const [x, y] of [[62, -30], [95, 22], [30, -50]]) for (let k = 0; k < 3; k++) { const a = k * TAU / 6 + .3; line(g, R, u, '#2c6fb0', .9, s * x - Math.cos(a) * 7, y - Math.sin(a) * 7, s * x + Math.cos(a) * 7, y + Math.sin(a) * 7); } }
      note(g, 'BRRR', 62, 34, 14, '#2c6fb0', .18);
    },
    boss_furnace(g, R, u) {
      for (const s of [-1, 1]) {
        eye(g, s * 25, -40, 10, '#ff6a13', R, u);
        g.strokeStyle = PENCIL; g.lineWidth = 1; for (let i = 0; i < 3; i++) { g.beginPath(); loop(g, s * (30 + i * 5), -98 - i * 5, 6 + i * 2, 5 + i, R, 2); g.stroke(); }
      }
      for (let x = -24; x <= 24; x += 8) { const t = [x - 4, 8, x + 4, 8, x, 19]; polyPath(g, t); g.fillStyle = PAPER; g.fill(); outline(g, t, false, R, u, INK, .7, .5); }
      rivets(g, R, u, mirrored([50, -46, 50, -16, 50, 16, 44, 36, 32, -70])); note(g, 'HOT!!', 0, -66, 14, '#d8341a', -.1); note(g, 'do not touch', 0, 55, 10, INK, .05);
    },
    boss_valkyrie(g, R, u) {
      for (const s of [-1, 1]) {
        eye(g, s * 4.6, -36, 3.8, '#ff2fb0', R, u);
        for (let i = 0; i < 4; i++) line(g, R, u, INK, .7, s * 16, -16 + i * 1.6, s * (68 - i * 9), -52 + i * 13);
      }
      line(g, R, u, INK, .8, -3, -28, 0, -29, 3, -28); doodleStar(g, 0, -8, 6, '#ffc83d', R, u); doodleStar(g, -40, 40, 5, '#ff8ad0', R, u); doodleStar(g, -52, 22, 3.5, '#ffc83d', R, u);
      note(g, 'the Queen', -44, 56, 12, '#a81e5a', -.18); rivets(g, R, u, mirrored([30, 11, 44, 11]));
    },
    boss_satellite(g, R, u) {
      eye(g, 0, 0, 16, '#ff3d5a', R, u, false); line(g, R, u, INK, 2.4, -20, -21, 0, -13, 20, -21);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; dot(g, Math.cos(a) * 44, Math.sin(a) * 44, 2, '#fff'); }
      g.strokeStyle = PENCIL; g.lineWidth = .8; for (const r of [57, 62]) { g.beginPath(); for (let k = 0; k < 4; k++) { const a = k * TAU / 4 - .25; g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.arc(0, 0, r, a, a + .5); } g.stroke(); }
      note(g, 'beep', -30, -72, 13, INK, -.2); note(g, 'BOOP', 30, 72, 13, INK, -.2);
    },
    boss_hive(g, R, u) {
      for (const s of [-1, 1]) {
        eye(g, s * 19, 34, 10, '#7ac81f', R, u); eye(g, s * 8, 23, 4.2, '#7ac81f', R, u, false);
        for (let i = 0; i < 5; i++) line(g, R, u, PENCIL, .7, s * 28, -40 + i, s * (108 - i * 9), -68 + i * 11);
      }
      teeth(g, 0, 44, 24, 10, 5, R, u); note(g, 'bzzz', 78, -100, 14, INK, .25); note(g, 'BZZ!', -76, 46, 15, '#8a3a14', -.2);
      for (const [x, y] of [[-24, -92], [24, -92], [0, -60]]) { dot(g, x - 2, y, 1.2, INK); dot(g, x + 2, y, 1.2, INK); line(g, R, u, INK, .7, x - 3, y + 4, x, y + 2.5, x + 3, y + 4); }
    },
    boss_omega(g, R, u) {
      eye(g, 0, -4, 11, '#ff4fd8', R, u, false); line(g, R, u, INK, 2.5, -17, -20, 0, -10, 17, -20);
      for (const s of [-1, 1]) { eye(g, s * 8, -48, 5, '#ff2f7d', R, u); eye(g, s * 50, -40, 7.5, '#ff6a13', R, u); rivets(g, R, u, [s * 36, 0, s * 98, -30, s * 92, -70, s * 26, 44]); }
      teeth(g, 0, 17, 24, 12, 5, R, u); note(g, 'FINAL BOSS!!', 0, 62, 14, '#c4143a', -.06);
      doodleStar(g, -108, -52, 6, '#ffc83d', R, u); doodleStar(g, 108, -52, 6, '#ffc83d', R, u); line(g, R, u, '#c4143a', 1.6, -112, 36, -102, 46, -96, 38, -88, 50);
    }
  };
  // every enemy gets a face on its glowing bits
  function faces(g, m, R, u) {
    for (const q of m.parts) {
      if (q.c !== 'g' || !q.disc) continue;
      const b = bbox(q.p), r = (b[2] - b[0]) / 2, x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2;
      if (r >= 2.2) eye(g, x, y, r * 1.12, m.pal.g, R, u);
    }
  }

  // ---------- paper cut-out renderer ----------
  // S = device px per model unit, u = line weight in model units.
  function cutout(name, S, frame, u = 1) {
    const m = MODELS[name], [x0, y0, x1, y1] = m.box, pad = name === 'boss_mantis' ? 18 : 7, w = x1 - x0 + pad * 2, h = y1 - y0 + pad * 2;
    const c = mkCanvas(w * S, h * S), g = c.getContext('2d'), R = rng(hashStr(name) + frame * 977);
    const sil = mkCanvas(c.width, c.height), s = sil.getContext('2d');
    s.scale(S, S); s.translate(pad - x0, pad - y0); s.fillStyle = s.strokeStyle = '#4a3a3a'; s.lineJoin = 'round'; s.lineCap = 'round'; s.lineWidth = 4.8 * u;
    for (const q of m.parts) { polyPath(s, q.p); s.fill(); s.stroke(); }
    // a joint of a rig only keeps paper where the rest of the model is not, so its border never hides a neighbour's face
    if (m.base) { const mine = new Set(m.parts); s.globalCompositeOperation = 'destination-out'; for (const q of MODELS[m.base].parts) if (!mine.has(q)) { polyPath(s, q.p); s.fill(); } s.globalCompositeOperation = 'source-over'; }
    g.globalAlpha = .34; g.drawImage(sil, S * u * 1.1, S * u * 1.7); g.globalAlpha = 1;
    s.globalCompositeOperation = 'source-in'; s.fillStyle = PAPER; s.setTransform(1, 0, 0, 1, 0, 0); s.fillRect(0, 0, sil.width, sil.height);
    g.drawImage(sil, 0, 0);
    g.scale(S, S); g.translate(pad - x0, pad - y0);
    const parts = m.parts.slice().sort((a, b) => a.z - b.z);
    parts.forEach((q, i) => {
      let col = m.pal[q.c];
      if (name === 'mech' && q.c === 'a') col = '#b9c9e8';
      if (q.c === 'd') col = mixHex(col, '#9aa0b4', .15);
      shape(g, q.p, col, R, u, { disc: q.disc, ang: q.c === 'd' ? .7 : q.c === 'c' ? -.4 : -.95 });
    });
    if (m.group === 'enemies') { if (!m.boss) faces(g, m, R, u); else { g.strokeStyle = rgba(INK, .7); g.lineWidth = .7 * u; g.beginPath(); for (let i = 0; i < 26; i++) { const q = parts[i % parts.length].p, k = (R() * q.length / 2 | 0) * 2; seg(g, q[k], q[k + 1], q[k] + 4 + R() * 3, q[k + 1] + 4 + R() * 3, R, 1, 0); } g.stroke(); } }
    jointed = RIGS[name] || null;
    if (DECOR[name]) DECOR[name](g, R, u);
    return { c, w, h, ox: pad - x0, oy: pad - y0 };
  }
  const sprites = new Map();
  const PICKUP = { bolt: 1, bigbolt: 1, pixel: 1, capsule: 1, repair: 1 };
  const sprite = name => memo(sprites, name, () => {
    const live = PICKUP[name], f = (live ? [0, 1, 2, 3, 4, 5] : [0, 1, 2]).map(i => cutout(name, 2, live ? i % 3 : i));
    if (live) f.forEach((v, i) => { // little action ticks running round it, and a twinkle
      const g = v.c.getContext('2d'), R = rng(i * 19 + 3), rad = Math.min(v.w, v.h) / 2 - 3; g.setTransform(2, 0, 0, 2, v.w, v.h); g.lineCap = 'round'; g.beginPath();
      for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + i / 6 * TAU / 3; seg(g, Math.cos(a) * (rad - 2), Math.sin(a) * (rad - 2), Math.cos(a) * (rad + 2.5), Math.sin(a) * (rad + 2.5), R, .5, .4); }
      g.strokeStyle = PAPER; g.lineWidth = 3; g.stroke(); g.strokeStyle = '#e0900c'; g.lineWidth = 1.3; g.stroke();
      if (i < 3) doodleStar(g, -rad * .45, -rad * .45, [2.2, 3.6, 2.2][i], '#ffffff', R, .7);
    });
    const sp = { frames: f.map(v => v.c), fps: live ? 9 : 6, px: .5, smooth: true, w: f[0].c.width / 2, h: f[0].c.height / 2, ox: f[0].ox, oy: f[0].oy };
    return sp;
  });

  // ---------- enemy bullets ----------
  const bullets = new Map();
  function bulletPts(type, r) {
    if (type === 'needle') return [0, -11, 3.6, -3, 3, 7, 0, 10, -3, 7, -3.6, -3];
    if (type === 'shard') return [0, -9.5, 5, -1, 1.5, 8, -4.6, 1.5];
    if (type === 'star') return starPts(0, 0, r * 1.5, r * .85, 5, -Math.PI / 2);
    const o = [], n = 18; for (let i = 0; i < n; i++) { const a = i / n * TAU; o.push(Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08); } return o;
  }
  const bullet = (type, color) => memo(bullets, type + color, () => {
    const r = BULLET_TYPES[type], s = r * 3 + 10, p = bulletPts(type, r), round = type === 'orb' || type === 'big' || type === 'ring';
    const frames = [0, 1, 2].map(f => {
      const c = mkCanvas(s * 2, s * 2), g = c.getContext('2d'), R = rng(hashStr(type + color) + f * 331);
      g.scale(2, 2); g.translate(s / 2, s / 2); g.lineJoin = g.lineCap = 'round';
      polyPath(g, p); g.strokeStyle = 'rgba(255,253,245,.95)'; g.lineWidth = 5.6; g.stroke();
      g.strokeStyle = '#1c1230'; g.lineWidth = 3.2; g.stroke(); g.fillStyle = color; g.fill();
      g.save(); g.clip(); hatch(g, [-r * 1.5, -r * 1.5, r * 1.5, r * 1.5], mixHex(color, '#3a0a50', .38), -.8, 2.1, .7, R); g.restore();
      // white middle
      const rx = type === 'needle' ? 1.7 : type === 'shard' ? 2.2 : r * (type === 'ring' ? .66 : type === 'star' ? .55 : .57), ry = type === 'needle' ? 6 : type === 'shard' ? 4.5 : rx;
      g.fillStyle = '#fffef6'; g.beginPath(); g.ellipse((R() - .5) * .5, (R() - .5) * .5, rx, ry, 0, 0, TAU); g.fill();
      g.strokeStyle = '#1c1230'; g.lineWidth = .7;
      if (type === 'big') { g.strokeStyle = color; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < 40; i++) { const a = i * .42 + f * 2.1, q = i / 40 * r * .5; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } g.stroke(); g.strokeStyle = '#1c1230'; g.lineWidth = .7; }
      if (type === 'ring') { g.beginPath(); loop(g, 0, 0, rx, ry, R, .7); g.stroke(); dot(g, 0, 0, 1.6, color); }
      g.lineWidth = .65; g.beginPath(); if (round) loop(g, 0, 0, r * 1.08 + .8, r * 1.08 + .8, R, 1.6); else for (let i = 0, n = p.length; i < n; i += 2) seg(g, p[i] * 1.1, p[i + 1] * 1.1, p[(i + 2) % n] * 1.1, p[(i + 3) % n] * 1.1, R, .9, 1.2); g.stroke();
      return c;
    });
    return { frames, fps: 6, px: .5, smooth: true, w: s, h: s, ox: s / 2, oy: s / 2 };
  });

  // ---------- explosions ----------
  const booms = new Map();
  const boom = size => memo(booms, size, () => {
    const d = [50, 100, 200][size], N = [10, 11, 14][size], S = 2, u = [.9, 1.3, 2.1][size], frames = [];
    const word = ['', 'POW!', 'KRAK!'][size];
    for (let f = 0; f < N; f++) {
      const c = mkCanvas(d * S, d * S), g = c.getContext('2d'), k = f / (N - 1), R = rng(91 + size * 13 + (f >> 1) * 7), B = rng(5 + size);
      g.scale(S, S); g.translate(d / 2, d / 2); g.lineCap = g.lineJoin = 'round';
      const grow = 1 - Math.pow(1 - Math.min(1, k * 1.7), 3), fade = 1 - smooth(.62, 1, k), r = d * .4 * (.35 + .65 * grow);
      // debris lines and bits flying out
      g.globalAlpha = 1 - smooth(.7, 1, k);
      for (let i = 0; i < 9 + size * 4; i++) {
        const a = i / (9 + size * 4) * TAU + B() * .5, q = d * (.18 + .3 * k * (.6 + B() * .4) + .1 * grow), l = d * .09 * (1 - k * .7), x = Math.cos(a), y = Math.sin(a);
        g.strokeStyle = PAPER; g.lineWidth = u * 2.8; g.beginPath(); seg(g, x * (q - l), y * (q - l), x * q, y * q, R, u, 0); g.stroke(); g.strokeStyle = INK; g.lineWidth = u; g.stroke();
        if (i % 3 === 0) doodleStar(g, x * (q + d * .04), y * (q + d * .04), d * .033 + 1, ['#ffd02e', '#ff5238', '#39bdf2'][i / 3 % 3 | 0], R, u * .8);
      }
      // spiky burst
      const burst = (rad, col, spikes, rot) => { const p = starPts(0, 0, rad, rad * .62, spikes, rot, R, .28); polyPath(g, p); g.strokeStyle = PAPER; g.lineWidth = u * 4; g.stroke(); g.fillStyle = mixHex(PAPER, col, .55); g.fill(); g.save(); g.clip(); hatch(g, [-rad, -rad, rad, rad], col, -.8, 1.9 * u, 1.3 * u, R); g.restore(); outline(g, p, false, R, u, INK, .95, 1.4); };
      g.globalAlpha = fade;
      if (k < .85) {
        burst(r, '#ff5a2a', 9 + size, .2 + k); burst(r * .68, '#ffc41f', 8 + size, .5 - k);
        const inner = starPts(0, 0, r * .36 * (1 - k * .6), r * .2 * (1 - k * .6), 7, k * 2, R, .3); polyPath(g, inner); g.fillStyle = '#fffef4'; g.fill(); outline(g, inner, false, R, u, '#d9481c', .7, .8);
      }
      // smoke spirals left behind
      if (k > .55) {
        g.globalAlpha = smooth(.55, .72, k) * (1 - smooth(.85, 1, k));
        for (let i = 0; i < 3 + size; i++) {
          const a = i / (3 + size) * TAU + 1, q = d * (.14 + .16 * k), x = Math.cos(a) * q, y = Math.sin(a) * q - k * d * .06;
          g.beginPath(); for (let j = 0; j < 34; j++) { const b = j * .45 + i, z = j / 34 * d * .11; g[j ? 'lineTo' : 'moveTo'](x + Math.cos(b) * z, y + Math.sin(b) * z); }
          g.strokeStyle = PAPER; g.lineWidth = u * 2.6; g.stroke(); g.strokeStyle = PENCIL; g.lineWidth = u * .85; g.stroke();
        }
      }
      if (word && k > .05 && k < .88) {
        g.globalAlpha = 1 - smooth(.66, .88, k);
        const fs = d * (size === 2 ? .2 : .27) * (.7 + .3 * grow);
        g.save(); g.rotate(-.16);
        g.font = `${fs}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = INK; g.lineWidth = fs * .26; g.strokeText(word, 0, 0); g.strokeStyle = PAPER; g.lineWidth = fs * .13; g.strokeText(word, 0, 0); g.fillStyle = '#e8262f'; g.fillText(word, 0, 0);
        g.restore();
        if (size === 2 && k > .25) words(g, 'BAM!', d * .2, d * .24, d * .11, '#2a52c4', .2);
      }
      frames.push(c);
    }
    return { frames, fps: [28, 22, 15.5][size], px: .5, smooth: true, w: d, h: d, ox: d / 2, oy: d / 2 };
  });

  // ---------- live effects ----------
  function spark(g, x, y, size, color, life, rot = 0) {
    if (life <= 0) return;
    const c = Math.cos(rot) * size * (.6 + life), s = Math.sin(rot) * size * (.6 + life), w = Math.max(.8, size * .42 * (.4 + life * .6));
    g.globalAlpha = Math.min(1, life * 1.8); g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - c, y - s); g.quadraticCurveTo(x - s * .35, y + c * .35, x + c, y + s);
    if (w > 1.5) { g.strokeStyle = INK; g.lineWidth = w + 1.3; g.stroke(); } g.strokeStyle = color; g.lineWidth = w; g.stroke(); g.globalAlpha = 1;
  }
  const JIT = (() => { const R = rng(77); return Array.from({ length: 997 }, () => R() - .5); })();
  function beam(g, x1, y1, x2, y2, width, color, t = 0) {
    const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, n = Math.max(2, Math.ceil(l / 22)), f = Math.floor(t * 10) % 7;
    g.save(); g.lineCap = g.lineJoin = 'round';
    const stroke = (off, amp, lw, col, k) => {
      g.beginPath();
      for (let i = 0; i <= n; i++) { const q = i / n, j = off + JIT[(i * 13 + k * 101 + f * 57) % 997] * amp; g[i ? 'lineTo' : 'moveTo'](x1 + dx * q + nx * j, y1 + dy * q + ny * j); }
      g.lineWidth = lw; g.strokeStyle = col; g.stroke();
    };
    stroke(0, width * .1, width * 1.25, 'rgba(253,251,243,.85)', 1);
    g.globalAlpha = .75; for (let k = 0; k < 6; k++) stroke((k - 2.5) * width * .15, width * .45, width * .2, color, k + 2);
    g.globalAlpha = 1; stroke(-width * .5, width * .2, 1.3, INK, 9); stroke(width * .5, width * .2, 1.3, INK, 11);
    stroke(0, width * .14, width * .3, '#fffef6', 5); stroke(width * .1, width * .5, .9, color, 13);
    g.restore();
  }
  function bolt(g, p, color, t = 0) {
    const f = Math.floor(t * 12) % 9;
    g.save(); g.lineCap = g.lineJoin = 'round';
    const path = (k, amp) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) { const j = JIT[(i * 7 + k * 131 + f * 43) % 997] * amp, h = JIT[(i * 11 + k * 67 + f * 29) % 997] * amp; g.lineTo((p[i - 2] + p[i]) / 2 + j, (p[i - 1] + p[i + 1]) / 2 + h); g.lineTo(p[i], p[i + 1]); } };
    path(1, 8); g.strokeStyle = PAPER; g.lineWidth = 7; g.stroke(); g.strokeStyle = INK; g.lineWidth = 4.6; g.stroke(); g.strokeStyle = color; g.lineWidth = 3; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = .9; g.stroke();
    path(2, 15); g.strokeStyle = color; g.lineWidth = 1.2; g.stroke();
    g.restore();
  }
  function telegraph(g, x1, y1, x2, y2, width, k) {
    const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, nx = -uy, ny = ux, w = width / 2;
    g.save(); g.lineCap = 'round';
    g.globalAlpha = .1 + .18 * k; g.strokeStyle = '#ff2d55'; g.lineWidth = width; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    g.globalAlpha = .55 + .4 * k; g.lineCap = 'round';
    // diagonal warning scribbles
    g.beginPath(); for (let d = 8, i = 0; d < l; d += lerp(30, 14, k), i++) { const x = x1 + ux * d, y = y1 + uy * d, j = JIT[i % 997] * 3; g.moveTo(x - nx * w * k + j, y - ny * w * k); g.lineTo(x + nx * w * k + ux * 7, y + ny * w * k + uy * 7 + j); } g.lineWidth = 1.5; g.stroke();
    g.setLineDash([9, 7]); g.beginPath(); for (const s of [-1, 1]) { g.moveTo(x1 + nx * w * s, y1 + ny * w * s); g.lineTo(x2 + nx * w * s, y2 + ny * w * s); }
    g.strokeStyle = PAPER; g.lineWidth = 3.4; g.stroke(); g.strokeStyle = '#d8143c'; g.lineWidth = 1.6; g.stroke(); g.setLineDash([]);
    g.globalAlpha = 1;
    { const x = x1 + ux * 34, y = y1 + uy * 34, t = [x, y - 14, x + 14, y + 10, x - 14, y + 10]; polyPath(g, t); g.fillStyle = '#ffd22e'; g.strokeStyle = PAPER; g.lineWidth = 4; g.stroke(); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke(); g.fillStyle = INK; g.fillRect(x - 1.5, y - 6, 3, 9); g.fillRect(x - 1.5, y + 5, 3, 3); }
    g.restore();
  }
  function ring(g, x, y, r, color, k) {
    if (k <= 0) return;
    g.save(); g.globalAlpha = Math.min(1, k * 1.6); g.lineCap = 'round';
    const circ = (rad, seed) => { g.beginPath(); const n = 28; for (let i = 0; i <= n + 3; i++) { const a = i / n * TAU + seed, q = rad + JIT[(i * 5 + (seed * 40 | 0)) % 997] * 4; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } };
    circ(r, 1); g.strokeStyle = PAPER; g.lineWidth = 4 + 4 * k; g.stroke(); g.strokeStyle = color; g.lineWidth = 1.5 + 4 * k; g.stroke(); g.strokeStyle = INK; g.lineWidth = .9; circ(r + 2.5, 3); g.stroke();
    g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + .3; g.moveTo(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6)); g.lineTo(x + Math.cos(a) * (r + 6 + 7 * k), y + Math.sin(a) * (r + 6 + 7 * k)); } g.stroke();
    g.restore();
  }
  function flame(g, x, y, size, t) {
    const f = Math.floor(t * 14) % 5;
    g.save(); g.lineJoin = g.lineCap = 'round';
    const tongue = (w, len, k) => { g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * .85, y + len * .5); g.lineTo(x - w * .35, y + len * .38); g.lineTo(x + JIT[(f * 17 + k) % 997] * 3, y + len * (1 + JIT[(f * 31 + k) % 997] * .5)); g.lineTo(x + w * .4, y + len * .45); g.lineTo(x + w * .9, y + len * .6); g.lineTo(x + w, y); };
    tongue(5, size * 1.15, 3); g.strokeStyle = PAPER; g.lineWidth = 3.4; g.stroke(); g.fillStyle = '#ff6a1f'; g.fill(); g.strokeStyle = INK; g.lineWidth = .9; g.stroke();
    tongue(3, size * .72, 9); g.fillStyle = '#ffd22e'; g.fill();
    g.beginPath(); g.moveTo(x - 1.5, y + 1); g.lineTo(x + 1, y + size * .2); g.lineTo(x - 1, y + size * .3); g.lineTo(x + .5, y + size * .45); g.strokeStyle = '#fffef4'; g.lineWidth = 1.3; g.stroke();
    g.restore();
  }
  function shield(g, x, y, r, k, t = 0) {
    const f = Math.floor(t * 6) % 3;
    g.save(); g.lineCap = 'round'; g.globalAlpha = .35 + .65 * k;
    g.fillStyle = 'rgba(120,210,255,.13)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.beginPath(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU + f * .05; g.moveTo(x + Math.cos(a) * (r - 1), y + Math.sin(a) * (r - 1)); g.lineTo(x + Math.cos(a + .2) * (r - 7 - 3 * JIT[(i + f * 41) % 997]), y + Math.sin(a + .2) * (r - 7)); } g.strokeStyle = '#2aa8ec'; g.lineWidth = 1.2; g.stroke();
    const circ = (rad, s) => { g.beginPath(); for (let i = 0; i <= 34; i++) { const a = i / 30 * TAU + s, q = rad + JIT[(i * 3 + s * 50 + f * 91) % 997 | 0] * 2.6; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } };
    circ(r, 1); g.strokeStyle = PAPER; g.lineWidth = 4; g.stroke(); g.strokeStyle = '#1479d0'; g.lineWidth = 1.7; g.stroke(); circ(r - 2, 4); g.lineWidth = .8; g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r - 5, 3.5, 4.4); g.stroke();
    g.restore();
  }

  // ---------- world ----------
  const WW = 512, WH = 960, WS = 1.5;
  let grainTile;
  function grain() {
    if (grainTile) return grainTile;
    const c = mkCanvas(144, 144), g = c.getContext('2d'), R = rng(12);
    for (let i = 0; i < 1500; i++) { g.fillStyle = R() < .5 ? 'rgba(90,70,50,.09)' : 'rgba(255,255,255,.28)'; g.fillRect(R() * 144, R() * 144, 1 + R() * 1.5, 1); }
    g.strokeStyle = 'rgba(120,90,60,.1)'; g.lineWidth = .7; g.beginPath(); for (let i = 0; i < 40; i++) { const x = 8 + R() * 128, y = 8 + R() * 128; g.moveTo(x, y); g.quadraticCurveTo(x + R() * 6 - 3, y + 3, x + R() * 12 - 6, y + R() * 8 - 4); } g.stroke();
    return grainTile = c;
  }
  // per theme: paper colour, ruling, contour pencil, fill pencil, prop colouring
  const LOOK = [
    { paper: '#f6f0dd', rule: 'lined', line: '#8a6a4c', fill: '#c99a5c', fill2: '#9a8f9e' },
    { paper: '#eef4f4', rule: 'graph', line: '#3577a8', fill: '#62a8d0', fill2: '#8ac4b8' },
    { paper: '#dcc29a', rule: 'kraft', line: '#8a4428', fill: '#b86438', fill2: '#fbf0da' },
    { paper: '#eaf0df', rule: 'lined', line: '#3f7048', fill: '#6fa35c', fill2: '#4f9484' },
    { paper: '#f7f9fc', rule: 'graph', line: '#4a7ab0', fill: '#9cc4e6', fill2: '#b9c4e4' },
    { paper: '#f1e3d0', rule: 'squared', line: '#8a3524', fill: '#e8772a', fill2: '#8a6a72' },
    { paper: '#d3e3f4', rule: 'blue', line: '#5a7cc0', fill: '#8fb0e2', fill2: '#ffffff' },
    { paper: '#23223a', rule: 'black', line: '#c9cbe8', fill: '#8a74c8', fill2: '#5a86b8' },
    { paper: '#f4e6c2', rule: 'dots', line: '#8a4838', fill: '#d89038', fill2: '#b0607a' },
    { paper: '#e8efdc', rule: 'engineer', line: '#4a50a0', fill: '#6a78d0', fill2: '#d860b8' }
  ];
  const wraps = (y, m, fn) => { fn(y); if (y - m < 0) fn(y + WH); if (y + m > WH) fn(y - WH); };
  function ruling(g, L) {
    g.lineWidth = 1;
    const H = (step, col) => { g.strokeStyle = col; g.beginPath(); for (let y = step / 2; y < WH; y += step) { g.moveTo(0, y); g.lineTo(WW, y); } g.stroke(); };
    const V = (step, col) => { g.strokeStyle = col; g.beginPath(); for (let x = step / 2; x < WW; x += step) { g.moveTo(x, 0); g.lineTo(x, WH); } g.stroke(); };
    if (L.rule === 'lined') { H(24, 'rgba(90,140,200,.32)'); g.strokeStyle = 'rgba(214,70,80,.42)'; g.beginPath(); g.moveTo(58, 0); g.lineTo(58, WH); g.moveTo(62, 0); g.lineTo(62, WH); g.stroke(); }
    if (L.rule === 'graph') { H(16, 'rgba(70,140,190,.2)'); V(16, 'rgba(70,140,190,.2)'); }
    if (L.rule === 'squared') { H(30, 'rgba(160,90,60,.16)'); V(30, 'rgba(160,90,60,.16)'); }
    if (L.rule === 'blue') { H(48, 'rgba(255,255,255,.55)'); V(48, 'rgba(255,255,255,.55)'); }
    if (L.rule === 'engineer') { H(12, 'rgba(80,150,110,.16)'); V(12, 'rgba(80,150,110,.16)'); H(60, 'rgba(80,150,110,.3)'); V(60, 'rgba(80,150,110,.3)'); }
    if (L.rule === 'dots') { g.fillStyle = 'rgba(130,90,70,.34)'; for (let y = 10; y < WH; y += 20) for (let x = 10; x < WW; x += 20) g.fillRect(x, y, 2, 2); }
  }
  // Marching squares on a looping noise field, plus pencil dashes on the high ground.
  function terrain(g, L, i, R) {
    const n1 = noiseTile(i * 7 + 3), n2 = noiseTile(i * 7 + 5), F = (x, y) => n1(x / 96, y / 96, 10) * .72 + n2(x / 32, y / 32, 30) * .28, st = 10, nx = Math.ceil(WW / st), ny = WH / st;
    const v = new Float32Array((nx + 1) * (ny + 1)); for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) v[y * (nx + 1) + x] = F(x * st, y * st);
    const hatchBand = (lo, hi, col, ang, alpha) => {
      g.strokeStyle = col; g.globalAlpha = alpha; g.lineWidth = 1.3; g.beginPath();
      const c = Math.cos(ang) * 6.5, s = Math.sin(ang) * 6.5;
      for (let y = 4; y < WH - 3; y += 7) for (let x = 0; x < WW; x += 8) { const px = x + R() * 5, py = y + R() * 3, q = F(px, py); if (q > lo && q < hi) { g.moveTo(px - c, py - s); g.lineTo(px + c + R() * 2, py + s); } }
      g.stroke(); g.globalAlpha = 1;
    };
    const dark = L.rule === 'black';
    hatchBand(.6, 2, L.fill, -.85, dark ? .25 : .34); hatchBand(.71, 2, L.fill, .5, dark ? .25 : .3); hatchBand(-1, .34, L.fill2, -.3, dark ? .2 : .42);
    for (const [th, al, w] of [[.34, .4, 1], [.47, .22, .8], [.6, .5, 1.3], [.71, .4, 1]]) {
      g.strokeStyle = L.line; g.globalAlpha = dark ? al * .6 : al; g.lineWidth = w; g.beginPath();
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const a = v[y * (nx + 1) + x], b = v[y * (nx + 1) + x + 1], c = v[(y + 1) * (nx + 1) + x + 1], d = v[(y + 1) * (nx + 1) + x], pts = [];
        if ((a > th) !== (b > th)) pts.push((x + (th - a) / (b - a)) * st, y * st);
        if ((b > th) !== (c > th)) pts.push((x + 1) * st, (y + (th - b) / (c - b)) * st);
        if ((d > th) !== (c > th)) pts.push((x + (th - d) / (c - d)) * st, (y + 1) * st);
        if ((a > th) !== (d > th)) pts.push(x * st, (y + (th - a) / (d - a)) * st);
        for (let k = 0; k + 3 < pts.length; k += 4) { g.moveTo(pts[k], pts[k + 1]); g.lineTo(pts[k + 2], pts[k + 3]); }
      }
      g.stroke(); g.globalAlpha = 1;
    }
    return F;
  }
  // a prop as a light pencil drawing (no sticker border)
  function propArt(name, L, seed) {
    const m = MODELS[name], [x0, y0, x1, y1] = m.box, w = x1 - x0 + 8, h = y1 - y0 + 8, c = mkCanvas(w * 2, h * 2), g = c.getContext('2d'), R = rng(seed), dark = L.rule === 'black';
    g.scale(2, 2); g.translate(4 - x0, 4 - y0);
    for (const q of m.parts.slice().sort((a, b) => a.z - b.z)) {
      const col = mixHex(m.pal[q.c], L.paper, dark ? .35 : .12);
      g.save(); polyPath(g, q.p); g.fillStyle = mixHex(L.paper, col, .14); g.fill(); g.clip(); hatch(g, bbox(q.p), col, -.9, 2.6, 1.2, R); g.restore();
      outline(g, q.p, q.disc, R, 1, dark ? '#d8d8ee' : PENCIL, .8, 2.2);
    }
    return { c, w, h };
  }
  // theme-specific scribbles, placed at (0,0)
  const SIGNS = [
    [(g, R) => { for (const s of [-7, 7]) for (let y = -60; y < 60; y += 9) line(g, R, 1, '#7a6a5a', 1, s - 4, y, s + 4, y + 4); }, (g, R) => { words(g, 'junk ->', 0, 0, 20, '#6a5040', -.1, null); }, (g, R) => { for (const r of [18, 9]) { g.strokeStyle = '#5f5046'; g.lineWidth = 1.4; g.beginPath(); loop(g, 0, 0, r, r, R, 2); g.stroke(); } }],
    [(g, R) => { for (let k = 0; k < 3; k++) line(g, R, 1, '#2f78a8', 1.3, -30 + k * 6, k * 11, -20 + k * 6, k * 11 - 6, -10 + k * 6, k * 11, k * 6, k * 11 - 6, 10 + k * 6, k * 11); }, (g, R) => { const hull = [-26, 0, 26, 0, 16, 14, -18, 14], sail = [0, -30, 0, -3, 20, -3]; shape(g, hull, '#c0756a', R); shape(g, sail, '#f4e6b0', R); line(g, R, 1, PENCIL, 1, 0, 0, 0, -30); }, (g, R) => { const f = [-16, 0, -4, -8, 10, -5, 16, 0, 10, 5, -4, 8, -16, 0, -25, -8, -25, 8, -16, 0]; line(g, R, 1, '#2f6890', 1.2, ...f); dot(g, 9, -1, 1.5, '#2f6890'); }],
    [(g, R) => { line(g, R, 1, '#7a3a20', 1.6, -40, 10, -22, -26, -8, -22, 4, -4, 18, -18, 40, 10); }, (g, R) => { g.strokeStyle = '#8a4428'; g.lineWidth = 1.2; g.beginPath(); loop(g, 0, 0, 7, 7, R, 1); g.stroke(); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; line(g, R, 1, '#8a4428', 1.2, Math.cos(a) * 11, Math.sin(a) * 11, Math.cos(a) * 18, Math.sin(a) * 18); } }, (g, R) => { words(g, 'here be snakes', 0, 0, 16, '#6a3a22', .12, null); line(g, R, 1, '#6a3a22', 1.1, -30, 14, -18, 8, -6, 16, 6, 10, 18, 16); }],
    [(g, R) => { for (const [x, y, s] of [[-18, 6, 1], [6, -8, 1.3], [24, 12, .8]]) { const t = [x, y - 20 * s, x + 12 * s, y + 6 * s, x - 12 * s, y + 6 * s]; shape(g, t, '#7faa70', R); line(g, R, 1, PENCIL, 1.2, x, y + 6 * s, x, y + 13 * s); } }, (g, R) => { for (let k = 0; k < 5; k++) { g.strokeStyle = '#c0607a'; g.lineWidth = 1.2; g.beginPath(); loop(g, Math.cos(k * 1.256) * 7, Math.sin(k * 1.256) * 7, 4.5, 4.5, R, 1); g.stroke(); } dot(g, 0, 0, 3, '#d8a030'); }, (g, R) => words(g, 'shhh...', 0, 0, 18, '#3a6048', -.15, null)],
    [(g, R) => { for (let k = 0; k < 3; k++) { const a = k * TAU / 6, c = Math.cos(a) * 20, s = Math.sin(a) * 20; line(g, R, 1, '#4a80b8', 1.2, -c, -s, c, s); for (const q of [-.6, .6]) { line(g, R, 1, '#4a80b8', 1, c * q, s * q, c * q * 1.35 - s * .25 * q, s * q * 1.35 + c * .25 * q); } } }, (g, R) => { line(g, R, 1, '#3a6090', 1.3, -30, 0, -12, -4, -4, 8, 12, 2, 18, 16, 34, 14); line(g, R, 1, '#3a6090', 1, -4, 8, -14, 22); }, (g, R) => { shape(g, [-14, 12, -12, -4, -5, -12, 6, -12, 13, -3, 14, 12], '#ffffff', R, 1, { line: '#4a6a90' }); line(g, R, 1, '#3a5070', 1, -5, -3, -3, -3); line(g, R, 1, '#3a5070', 1, 4, -3, 6, -3); line(g, R, 1, '#e07040', 2, -10, 4, 12, 4); }],
    [(g, R) => { const p = [-70, -12, -30, 6, 10, -8, 70, 10, 66, 26, 8, 8, -32, 22, -72, 4]; shape(g, p, '#f08a30', R, 1, { gap: 2.6, line: '#9a3a20' }); line(g, R, 1, '#ffd040', 2.4, -60, -2, -30, 12, 8, 0, 60, 16); }, (g, R) => { for (const r of [22, 14]) { g.strokeStyle = '#7a4a44'; g.lineWidth = 1.2; g.beginPath(); loop(g, 0, 0, r, r, R, 1.5); g.stroke(); } for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; line(g, R, 1, '#7a4a44', 4, Math.cos(a) * 23, Math.sin(a) * 23, Math.cos(a) * 29, Math.sin(a) * 29); } }, (g, R) => words(g, 'DANGER: lava', 0, 0, 17, '#a83018', -.12, null)],
    [(g, R) => { const p = []; for (let k = 0; k <= 10; k++) { const a = Math.PI + k / 10 * Math.PI, q = k % 2 ? 1.18 : .95; p.push(Math.cos(a) * 44 * q, Math.sin(a) * 22 * q); } p.push(40, 8, -40, 8); shape(g, p, '#cfe0f6', R, 1, { line: '#6a84b8', gap: 3.4 }); }, (g, R) => { for (const x of [-14, 8]) line(g, R, 1, '#4a5c90', 1.2, x - 9, x * .4 - 4, x, x * .4, x + 9, x * .4 - 4); }, (g, R) => { shape(g, [-10, -20, 0, -34, 10, -20, 10, 10, -10, 10], '#f0dcb0', R, 1, { line: '#4a5c90' }); line(g, R, 1, '#4a5c90', 1, 0, -34, 0, -46, 12, -42, 0, -39); words(g, 'castle!', 26, 4, 14, '#4a5c90', .1, null); }],
    [(g, R) => { shape(g, starPts(0, 0, 9, 4, 5, -1.5), '#e8d878', R, 1, { line: '#f4f0d0' }); }, (g, R) => { const p = []; for (let k = 0; k < 16; k++) p.push(Math.cos(k / 16 * TAU) * 30, Math.sin(k / 16 * TAU) * 30); shape(g, p, '#7a68b8', R, 1, { disc: true, line: '#d8d8f4', gap: 3 }); g.strokeStyle = '#d8d8f4'; g.lineWidth = 1.3; g.beginPath(); g.ellipse(0, 0, 50, 13, -.3, -.5, Math.PI + .5); g.stroke(); }, (g, R) => { const p = [-40, 10, -18, -14, 2, 4, 26, -20, 44, 0]; line(g, R, 1, '#8a90c0', .8, ...p); for (let k = 0; k < p.length; k += 2) { line(g, R, 1, '#fff', 1.2, p[k] - 4, p[k + 1], p[k] + 4, p[k + 1]); line(g, R, 1, '#fff', 1.2, p[k], p[k + 1] - 4, p[k], p[k + 1] + 4); } }],
    [(g, R) => { for (const [x, y] of [[0, 0], [24, 14], [0, 28], [-24, 14], [24, -14]]) { const p = []; for (let k = 0; k < 6; k++) p.push(x + Math.cos(k / 6 * TAU) * 15, y + Math.sin(k / 6 * TAU) * 15); shape(g, p, '#e8b858', R, 1, { gap: 4, line: '#8a5030' }); } }, (g, R) => { shape(g, [-30, -6, -6, -16, 20, -8, 30, 8, 12, 10, 10, 26, 2, 12, -14, 16, -28, 8], '#c8d870', R, 1, { gap: 3, line: '#6a7a30' }); }, (g, R) => words(g, 'ew.', 0, 0, 22, '#7a3440', -.2, null)],
    [(g, R) => { for (let k = 0; k < 4; k++) { const x = k * 11 - 18; line(g, R, 1, '#4a50a0', 1.2, x, -40 + k * 5, x, -4 + k * 8, x + 16, 12 + k * 8, x + 16, 40); g.strokeStyle = '#4a50a0'; g.lineWidth = 1; g.beginPath(); loop(g, x + 16, 43, 3, 3, R, .6); g.stroke(); } }, (g, R) => { words(g, '01101001', 0, -9, 17, '#3a5a50', 0, null); words(g, '10011 <3', 0, 9, 17, '#3a5a50', 0, null); }, (g, R) => { const a = [-20, -10, 4, -10, 4, 14, -20, 14], b = [-8, -22, 16, -22, 16, 2, -8, 2]; outline(g, a, false, R, 1, '#8a3a90', 1.1); outline(g, b, false, R, 1, '#8a3a90', 1.1); for (const [x, y] of [[-20, -10], [4, -10], [4, 14], [-20, 14]]) line(g, R, 1, '#8a3a90', 1, x, y, x + 12, y - 12); words(g, 'fig. 1', 0, 28, 14, '#8a3a90', 0, null); }]
  ];
  // big landmarks so each page reads as its own place. All of them loop vertically.
  const course = (x0, a, b) => y => x0 + Math.sin(y / WH * TAU * 2 + b) * a + Math.sin(y / WH * TAU * 5 + b * 3) * a * .3;
  function ribbon(g, R, fx, half, fill, ang, edge, alpha = .5) {
    const p = []; for (let y = -20; y <= WH + 20; y += 16) p.push(fx(y) - half, y); for (let y = WH + 20; y >= -20; y -= 16) p.push(fx(y) + half, y);
    g.save(); polyPath(g, p); g.clip(); g.globalAlpha = alpha; const c = Math.cos(ang), s = Math.sin(ang); g.strokeStyle = fill; g.lineWidth = 1.5; g.beginPath();
    for (let y = 0; y < WH; y += 6) { const m = fx(y); wraps(y, 40, yy => { g.moveTo(m - c * half * 1.5, yy - s * half * 1.5); g.lineTo(m + c * half * 1.5, yy + s * half * 1.5); }); } g.stroke(); g.restore();
    g.strokeStyle = edge; g.globalAlpha = alpha + .15; g.lineWidth = 1.5;
    for (const d of [-half, half, -half - 4]) { g.beginPath(); for (let y = -20; y <= WH + 20; y += 8) g[y > -20 ? 'lineTo' : 'moveTo'](fx(y) + d + JIT[((y + 20) % WH + d * 3 + 2000 | 0) % 997] * 3, y); g.stroke(); }
    g.globalAlpha = 1;
  }
  function places(g, L, i, R, F) {
    const scatter = (step, test, fn) => { for (let y = step / 2; y < WH; y += step) for (let x = step / 2; x < WW; x += step) { const px = x + (R() - .5) * step * .7, py = y + (R() - .5) * step * .7; if (test(F(px, py), px, py)) { const seed = R() * 1e6 | 0; wraps(py, step, yy => fn(px, yy, rng(seed))); } } };
    if (i === 0) { // chain-link fence and tyre tracks
      for (const fx of [course(150, 34, 1), course(178, 34, 1)]) { g.strokeStyle = 'rgba(100,80,60,.34)'; g.lineWidth = 2.4; g.beginPath(); for (let y = 0; y < WH; y += 8) { g.moveTo(fx(y) - 5, y); g.lineTo(fx(y) + 5, y + 4); } g.stroke(); }
      const f = course(400, 22, 4); g.strokeStyle = 'rgba(80,70,80,.4)'; g.lineWidth = 1; g.beginPath();
      for (let y = 0; y < WH; y += 12) { const x = f(y); g.moveTo(x - 12, y); g.lineTo(x + 12, y + 12); g.moveTo(x + 12, y); g.lineTo(x - 12, y + 12); g.moveTo(x - 12, y); g.lineTo(x - 12, y + 12); g.moveTo(x + 12, y); g.lineTo(x + 12, y + 12); } g.stroke();
    }
    if (i === 1) { // waves everywhere, one long plank pier
      scatter(44, q => q < .66, (x, y, r) => line(g, r, 1, 'rgba(40,110,160,.42)', 1.2, x - 14, y, x - 7, y - 5, x, y, x + 7, y - 5, x + 14, y));
      const fx = () => 96; ribbon(g, R, fx, 22, '#c89a62', 0, '#7a5230', .5);
      for (let y = 40; y < WH; y += 96) wraps(y, 20, yy => { for (const x of [69, 123]) { g.strokeStyle = 'rgba(90,60,40,.6)'; g.lineWidth = 1.6; g.beginPath(); loop(g, x, yy, 5, 5, rng(y), 1); g.stroke(); } });
    }
    if (i === 2) { ribbon(g, R, course(300, 70, 2), 34, '#8a3c28', .9, '#6a2c1c', .48); ribbon(g, R, course(300, 70, 2), 11, '#4f9a98', -.2, '#38706c', .4);
      scatter(58, q => q > .6, (x, y, r) => { line(g, r, 1, 'rgba(120,55,30,.42)', 1.4, x - 18, y + 8, x - 9, y - 9, x + 9, y - 9, x + 18, y + 8); line(g, r, 1, 'rgba(120,55,30,.35)', 1, x - 4, y - 8, x - 7, y + 8); line(g, r, 1, 'rgba(120,55,30,.35)', 1, x + 6, y - 8, x + 5, y + 6); }); }
    if (i === 3) scatter(30, q => q > .55, (x, y, r) => { const s = 7 + r() * 6, p = [x, y - s * 1.5, x + s, y + s * .5, x - s, y + s * .5]; polyPath(g, p); g.fillStyle = 'rgba(100,160,100,.26)'; g.fill(); outline(g, p, false, r, 1, 'rgba(45,100,65,.5)', 1, 2); line(g, r, 1, 'rgba(90,70,50,.5)', 1.2, x, y + s * .5, x, y + s); });
    if (i === 4) { scatter(84, q => q < .42, (x, y, r) => line(g, r, 1, 'rgba(60,110,170,.45)', 1.1, x - 24, y - 6, x - 8, y + 2, x - 2, y - 8, x + 12, y + 4, x + 26, y + 1));
      for (let k = 0; k < 4; k++) { const x = k % 2 ? 420 : 92, y = 110 + k * 240; wraps(y, 80, yy => { const r = rng(k + 3); line(g, r, 1, 'rgba(70,90,130,.55)', 1.5, x - 18, yy + 30, x, yy - 34, x + 18, yy + 30); line(g, r, 1, 'rgba(70,90,130,.45)', 1, x - 13, yy + 12, x + 8, yy - 4, x - 8, yy - 4, x + 13, yy + 12); for (const s of [8, 15, 22]) { g.strokeStyle = 'rgba(230,100,80,.5)'; g.lineWidth = 1.3; g.beginPath(); g.arc(x, yy - 36, s, -.7, .7); g.moveTo(x - Math.cos(.7) * s, yy - 36 + Math.sin(.7) * s); g.arc(x, yy - 36, s, Math.PI - .7, Math.PI + .7); g.stroke(); } }); } }
    if (i === 5) { ribbon(g, R, course(130, 50, 0), 24, '#f07a20', -.7, '#a83a18', .55); ribbon(g, R, course(130, 50, 0), 8, '#ffd23f', .5, '#f09020', .6); ribbon(g, R, course(390, 36, 3), 15, '#f07a20', -.7, '#a83a18', .5); }
    if (i === 6) scatter(96, q => q < .5, (x, y, r) => { const s = .7 + r() * .7; g.beginPath(); for (const [cx, cy, rr] of [[-22, 6, 15], [0, -4, 22], [23, 5, 16]]) { g.moveTo(x + (cx + rr) * s, y + cy * s); g.arc(x + cx * s, y + cy * s, rr * s, 0, TAU); } g.fillStyle = 'rgba(255,255,255,.62)'; g.strokeStyle = 'rgba(80,110,180,.38)'; g.lineWidth = 2.4; g.stroke(); g.fill(); });
    if (i === 8) { g.strokeStyle = 'rgba(150,90,40,.34)'; g.lineWidth = 1.3; scatter(27, q => q > .53, () => 0); // honeycomb on the high ground
      for (let row = 0; row < 48; row++) for (let col = 0; col < 22; col++) { const x = col * 24 + (row % 2) * 12, y = row * 20, q = F(x, y); if (q > .55) wraps(y, 16, yy => { g.beginPath(); for (let k = 0; k <= 6; k++) { const a = k / 6 * TAU + TAU / 12; g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * 13, yy + Math.sin(a) * 13); } if (q > .66) { g.fillStyle = 'rgba(232,170,50,.3)'; g.fill(); } g.stroke(); }); } }
    if (i === 9) { g.strokeStyle = 'rgba(70,80,170,.36)'; g.lineWidth = 1.6; // circuit traces
      for (let k = 0; k < 16; k++) { const x = 24 + k * 31, y0 = R() * WH, len = 120 + R() * 220, turn = (R() < .5 ? -1 : 1) * 24; wraps(y0, len, y => { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + len * .4); g.lineTo(x + turn, y + len * .4 + 24); g.lineTo(x + turn, y + len); g.stroke(); for (const [a, b] of [[x, y], [x + turn, y + len]]) { g.beginPath(); g.arc(a, b, 4, 0, TAU); g.stroke(); } }); } }
  }
  const worlds = new Map();
  const world = i => memo(worlds, i, () => {
    const T = THEMES[i], L = LOOK[i], dark = L.rule === 'black', R = rng(400 + i * 31);
    const base = mkCanvas(WW * WS, WH * WS), g = base.getContext('2d');
    g.fillStyle = L.paper; g.fillRect(0, 0, base.width, base.height);
    g.fillStyle = g.createPattern(grain(), 'repeat'); g.globalAlpha = dark ? .25 : 1; g.fillRect(0, 0, base.width, base.height); g.globalAlpha = 1;
    g.scale(WS, WS); g.lineCap = g.lineJoin = 'round';
    ruling(g, L); places(g, L, i, R, terrain(g, L, i, R));
    if (dark) { for (let k = 0; k < 260; k++) { const x = R() * WW, y = R() * (WH - 6) + 3, r = R(); g.fillStyle = `rgba(245,245,255,${.3 + r * .5})`; g.fillRect(x, y, 1 + r * 1.6, 1 + r * 1.6); } }
    // signs and props on a jittered grid so nothing clumps
    const art = T.props.map((n, k) => propArt(n, L, i * 11 + k));
    for (let row = 0; row < 7; row++) for (let col = 0; col < 3; col++) {
      const x = 40 + col * 170 + R() * 100 + (row % 2) * 40, y = ((row + R() * .7) * WH / 7) % WH, k = (row * 3 + col) % 6, seed = row * 31 + col * 7 + 2;
      if ((row + col * 2) % 2 === 0) {
        const a = art[k % art.length], sc = .75 + R() * .4, rot = (R() - .5) * (L === LOOK[6] ? .2 : 1.4);
        wraps(y, 90, yy => { g.save(); g.translate(x, yy); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = dark ? .5 : .62; g.drawImage(a.c, -a.w / 2, -a.h / 2, a.w, a.h); g.restore(); });
      } else {
        const fn = SIGNS[i][(row + col) % 3], rot = (R() - .5) * .4, sc = .85 + R() * .35;
        wraps(y, 90, yy => { g.save(); g.translate(x, yy); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = dark ? .55 : .6; fn(g, rng(seed)); g.restore(); });
      }
    }
    // a soft wash keeps the whole page behind the sprites
    g.globalAlpha = dark ? .1 : .1; g.fillStyle = L.paper; g.fillRect(0, 0, WW, WH); g.globalAlpha = 1;
    // overlay: pencil clouds, tape and a coffee ring
    const over = mkCanvas(WW, WH), o = over.getContext('2d'), Q = rng(900 + i);
    o.lineCap = o.lineJoin = 'round';
    for (let k = 0; k < 3; k++) {
      const x = k % 2 ? 40 + Q() * 90 : WW - 40 - Q() * 90, y = 100 + k * 320 + Q() * 90, sc = .7 + Q() * .5;
      wraps(y, 70, yy => {
        const r = rng(50 + k); o.save(); o.translate(x, yy); o.scale(sc, sc);
        o.beginPath(); o.moveTo(-48, 14); o.bezierCurveTo(-74, 12, -64, -18, -36, -10); o.bezierCurveTo(-32, -38, 8, -40, 16, -16); o.bezierCurveTo(36, -30, 62, -10, 46, 4); o.bezierCurveTo(70, 8, 60, 22, 40, 16); o.closePath();
        o.fillStyle = dark ? 'rgba(160,150,220,.08)' : 'rgba(255,255,255,.34)'; o.fill(); o.strokeStyle = dark ? 'rgba(220,220,255,.26)' : 'rgba(80,80,110,.27)'; o.lineWidth = 1.4; o.stroke();
        o.beginPath(); for (let j = 0; j < 6; j++) seg(o, -34 + j * 13, 9, -26 + j * 13, -1, r, 2, 1); o.lineWidth = .9; o.stroke(); o.restore();
      });
    }
    const cx = i % 2 ? 420 : 100, cy = 620;
    if (!dark) { o.strokeStyle = 'rgba(140,90,40,.14)'; for (const [rr, w, a0, a1] of [[46, 5, 0, TAU], [48.5, 1.6, .6, 4.2], [43, 1.2, 2.5, 6]]) { o.lineWidth = w; o.beginPath(); o.arc(cx, cy, rr, a0, a1); o.stroke(); } dot(o, cx + 58, cy + 22, 3.5, 'rgba(140,90,40,.14)'); }
    o.save(); o.translate(i % 2 ? 40 : 474, 250); o.rotate(i % 2 ? -.7 : .7);
    o.fillStyle = 'rgba(232,214,150,.34)'; o.beginPath(); o.moveTo(-40, -11); for (const [x, y] of [[40, -11], [36, -5], [40, 0], [36, 6], [40, 11], [-40, 11], [-36, 5], [-40, 0], [-36, -6]]) o.lineTo(x, y); o.fill(); o.restore();
    return { base, over, light: !dark };
  });
  function weather(g, i, t) {
    life(g, i, t);
    g.save(); g.lineCap = 'round';
    const put = (n, speed, wind, fn) => { for (let k = 0; k < n; k++) { const sp = speed * (.6 + (JIT[k * 3] + .5) * .8), x = (((JIT[k * 7 + 1] + .5) * 500 + wind * t + Math.sin(t * 1.3 + k) * 6) % 500 + 500) % 500 - 10, y = (((JIT[k * 11 + 2] + .5) * 750 + sp * t) % 750 + 750) % 750 - 15; fn(x, y, k); } };
    const dashes = (n, speed, wind, col, len, w = 1.1) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); put(n, speed, wind, (x, y) => { g.moveTo(x, y); g.lineTo(x + wind * len / speed, y + len); }); g.stroke(); };
    if (i === 0) dashes(20, 120, 18, 'rgba(110,90,70,.4)', 7);
    if (i === 1) dashes(34, 330, -60, 'rgba(50,100,150,.42)', 13);
    if (i === 2) dashes(24, 60, 210, 'rgba(130,70,40,.35)', 4);
    if (i === 3) { g.fillStyle = 'rgba(80,140,70,.45)'; put(16, 55, 22, (x, y, k) => { g.beginPath(); g.ellipse(x, y, 5, 2, t * 1.5 + k, 0, TAU); g.fill(); }); }
    if (i === 4) { g.strokeStyle = 'rgba(70,120,180,.55)'; g.lineWidth = 1; g.beginPath(); put(32, 70, 14, (x, y, k) => { const s = 2 + k % 3; for (let j = 0; j < 3; j++) { const a = j * TAU / 6 + t * .6 + k, c = Math.cos(a) * s, q = Math.sin(a) * s; g.moveTo(x - c, y - q); g.lineTo(x + c, y + q); } }); g.stroke(); }
    if (i === 5) dashes(28, -80, 12, 'rgba(225,80,30,.55)', 4, 2);
    if (i === 6) dashes(14, 240, 0, 'rgba(70,100,170,.32)', 34, 1);
    if (i === 7) { g.strokeStyle = 'rgba(255,255,235,.75)'; g.lineWidth = 1; g.beginPath(); put(22, 14, 0, (x, y, k) => { const s = 1 + 3 * Math.max(0, Math.sin(t * 2.4 + k * 1.7)); g.moveTo(x - s, y); g.lineTo(x + s, y); g.moveTo(x, y - s); g.lineTo(x, y + s); }); g.stroke(); }
    if (i === 8) { g.strokeStyle = 'rgba(150,100,30,.45)'; g.lineWidth = 1; g.beginPath(); put(24, 30, 8, (x, y, k) => { g.moveTo(x + 2.2, y); g.arc(x, y, 2.2, 0, TAU); }); g.stroke(); }
    if (i === 9) { g.fillStyle = 'rgba(70,70,160,.45)'; g.font = `13px ${FONT}`; g.textAlign = 'center'; put(20, 110, 0, (x, y, k) => g.fillText(k % 2 ? '1' : '0', x, y)); }
    g.restore();
  }

  // ---------- attacks ----------
  function charge(g, x, y, r, col, k, t) {
    const R = rng(311 + (Math.floor(t * 12) % 6) * 7), turns = 1.6 + 5 * k, n = Math.round(turns * 13), R0 = r * (2.3 - .9 * k) + 5;
    g.save(); g.lineCap = g.lineJoin = 'round';
    g.globalAlpha = .16 + .2 * k; dot(g, x, y, R0, col); g.globalAlpha = 1;
    g.beginPath(); for (let i = 0; i <= n; i++) { const q = i / n, a = q * turns * TAU + t * 9, d = R0 * (1 - q * .85) * (1 + (R() - .5) * .34); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d * .92); }
    g.strokeStyle = 'rgba(253,251,243,.9)'; g.lineWidth = 3.6 + k * 1.4; g.stroke(); g.strokeStyle = col; g.lineWidth = 2.1 + k; g.stroke(); g.strokeStyle = INK; g.lineWidth = .7; g.stroke();
    // strokes sucked in from outside
    g.beginPath(); for (let i = 0; i < 9; i++) { const a = i * 2.4 + Math.floor(t * 3 + i * .3), q = ((t * 2.2 + i * .37) % 1), d = R0 + 6 + (1 - q) * (r * 2 + 10), l = 5 + 8 * k; g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); g.lineTo(x + Math.cos(a) * (d + l), y + Math.sin(a) * (d + l)); }
    g.strokeStyle = PAPER; g.lineWidth = 4; g.stroke(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
    const q = r * (.18 + .55 * k) * (1 + .14 * (Math.floor(t * 14) % 2)), p = starPts(x, y, q * 1.35, q * .8, 7, t * 5, R, .3);
    polyPath(g, p); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); g.fillStyle = col; g.fill(); dot(g, x, y, q * .5, '#fffef6');
    g.restore();
  }
  // shape of a ground mark, grown to fraction q
  function markPath(g, m, q = 1) {
    g.beginPath();
    if (m.shape === 'circle') g.arc(m.x, m.y, Math.max(.1, m.r * q), 0, TAU);
    else if (m.shape === 'cone') { g.moveTo(m.x, m.y); g.arc(m.x, m.y, Math.max(.1, m.r * q), m.ang - m.spread / 2, m.ang + m.spread / 2); g.closePath(); }
    else { const dx = (m.x2 - m.x1) * q, dy = (m.y2 - m.y1) * q, l = Math.hypot(m.x2 - m.x1, m.y2 - m.y1) || 1, nx = -(m.y2 - m.y1) / l * m.w / 2, ny = (m.x2 - m.x1) / l * m.w / 2; g.moveTo(m.x1 + nx, m.y1 + ny); g.lineTo(m.x1 + dx + nx, m.y1 + dy + ny); g.lineTo(m.x1 + dx - nx, m.y1 + dy - ny); g.lineTo(m.x1 - nx, m.y1 - ny); g.closePath(); }
  }
  const markInfo = m => m.shape === 'circle' ? { x: m.x, y: m.y, r: m.r } : m.shape === 'cone' ? { x: m.x + Math.cos(m.ang) * m.r * .6, y: m.y + Math.sin(m.ang) * m.r * .6, r: m.r } : { x: (m.x1 + m.x2) / 2, y: (m.y1 + m.y2) / 2, r: Math.hypot(m.x2 - m.x1, m.y2 - m.y1) / 2 + m.w / 2 };
  const markOutline = (m, R, amp) => { // wobbly outline points
    const p = [], j = () => (R() - .5) * amp;
    const run = (ax, ay, bx, by) => { const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 18)); for (let i = 0; i < n; i++) p.push(lerp(ax, bx, i / n) + j(), lerp(ay, by, i / n) + j()); };
    if (m.shape === 'circle') { const n = Math.max(16, Math.round(m.r / 3)); for (let i = 0; i < n; i++) p.push(m.x + Math.cos(i / n * TAU) * (m.r + j()), m.y + Math.sin(i / n * TAU) * (m.r + j())); }
    else if (m.shape === 'cone') { const a = m.ang - m.spread / 2, n = Math.max(4, Math.round(m.r * m.spread / 20)); run(m.x, m.y, m.x + Math.cos(a) * m.r, m.y + Math.sin(a) * m.r); for (let i = 0; i < n; i++) { const b = a + m.spread * i / n; p.push(m.x + Math.cos(b) * (m.r + j()), m.y + Math.sin(b) * (m.r + j())); } const e = m.ang + m.spread / 2; run(m.x + Math.cos(e) * m.r, m.y + Math.sin(e) * m.r, m.x, m.y); }
    else { const l = Math.hypot(m.x2 - m.x1, m.y2 - m.y1) || 1, nx = -(m.y2 - m.y1) / l * m.w / 2, ny = (m.x2 - m.x1) / l * m.w / 2; run(m.x1 + nx, m.y1 + ny, m.x2 + nx, m.y2 + ny); run(m.x2 + nx, m.y2 + ny, m.x2 - nx, m.y2 - ny); run(m.x2 - nx, m.y2 - ny, m.x1 - nx, m.y1 - ny); run(m.x1 - nx, m.y1 - ny, m.x1 + nx, m.y1 + ny); }
    return p;
  };
  const hatches = new Map();
  // a seamless tile of jittery red pencil strokes, drawn once and reused as a fill
  const hatchPat = (g, gap, dir) => memo(hatches, gap + ':' + dir, () => {
    const S = 48, c = mkCanvas(S * 2, S * 2), q = c.getContext('2d'), R = rng(gap * 3 + dir + 5); q.scale(2, 2); if (dir < 0) { q.translate(S, 0); q.scale(-1, 1); }
    q.strokeStyle = '#e0142c'; q.lineWidth = 1.7; q.lineCap = 'round';
    for (let o = 0; o < S; o += gap) { const j = (R() - .5) * 2.4; for (const d of [-S, 0, S]) { q.beginPath(); q.moveTo(d + o - 2, S + 2); q.quadraticCurveTo(d + o + S / 2 + j, S / 2 + j, d + o + S + 2, -2); q.stroke(); } }
    const pat = g.createPattern(c, 'repeat'); pat.setTransform(new DOMMatrix([.5, 0, 0, .5, 0, 0])); return pat;
  });
  function danger(g, m, k, t, hit) {
    const R = rng(97 + (Math.floor(t * 8) % 4)), I = markInfo(m), red = '#e0142c';
    g.save(); g.lineCap = g.lineJoin = 'round';
    markPath(g, m); g.fillStyle = hit ? 'rgba(255,254,246,.78)' : `rgba(255,40,60,${.08 + .12 * k})`; g.fill();
    // red pencil hatching, closing up as the moment nears
    if (!hit) {
      const fill = (gap, dir, a) => { g.globalAlpha = a; g.fillStyle = hatchPat(g, gap, dir); markPath(g, m); g.fill(); };
      fill(k < .35 ? 16 : k < .7 ? 12 : 8, 1, .5 + .35 * k); if (k > .55) fill(16, -1, .2 + .6 * (k - .55));
      g.globalAlpha = .12 + .2 * k; markPath(g, m, k); g.fillStyle = red; g.fill(); g.globalAlpha = 1;
    }
    if (!hit) { markPath(g, m, k); g.setLineDash([7, 6]); g.strokeStyle = red; g.lineWidth = 1.6; g.stroke(); g.setLineDash([]); }
    for (let pass = 0; pass < 2; pass++) { polyPath(g, markOutline(m, R, pass ? 8 : 4)); if (!pass) { g.strokeStyle = 'rgba(253,251,243,.92)'; g.lineWidth = hit ? 10 : 7; g.stroke(); g.strokeStyle = red; g.lineWidth = 2.6 + 1.6 * k; g.stroke(); } else { g.strokeStyle = hit ? INK : 'rgba(150,6,30,.8)'; g.lineWidth = 1.1; g.stroke(); } }
    if (hit) {
      g.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + R() * .2, d = Math.min(I.r, 90) * (.55 + R() * .2), e = d + 14 + R() * 22; g.moveTo(I.x + Math.cos(a) * d, I.y + Math.sin(a) * d); g.lineTo(I.x + Math.cos(a) * e, I.y + Math.sin(a) * e); }
      g.strokeStyle = PAPER; g.lineWidth = 6; g.stroke(); g.strokeStyle = INK; g.lineWidth = 2.4; g.stroke();
    }
    // the exclamation mark, scribbled in a warning triangle
    const s = (.75 + .45 * k) * (1 + .12 * (Math.floor(t * (4 + 10 * k)) % 2)) * clamp(Math.min(m.r || m.w || 60, 70) / 50, .7, 1.2), cx = clamp(I.x, 30, W - 30), cy = clamp(I.y, 40, H - 40);
    g.translate(cx, cy); g.scale(s, s); g.rotate((R() - .5) * .14);
    const tri = [0, -22, 22, 16, -22, 16]; polyPath(g, tri); g.strokeStyle = PAPER; g.lineWidth = 7; g.stroke(); g.fillStyle = hit ? red : '#ffd22e'; g.fill(); outline(g, tri, false, R, 1, INK, 1.8, 3);
    g.fillStyle = hit ? '#fff' : red; g.beginPath(); g.moveTo(-3.6, -11); g.lineTo(3.8, -11.5); g.lineTo(1.4, 4); g.lineTo(-1.4, 4); g.fill(); g.beginPath(); g.arc(0, 10, 3, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = .8; g.stroke();
    g.restore();
  }

  // ---------- doodles that move, drawn live over the page ----------
  const films = new Map();
  // n frames of a small drawing, w x h logical, centred
  const film = (key, w, h, n, fn) => memo(films, key, () => Array.from({ length: n }, (_, i) => { const c = mkCanvas(w * 2, h * 2), g = c.getContext('2d'); g.scale(2, 2); g.translate(w / 2, h / 2); g.lineCap = g.lineJoin = 'round'; fn(g, i, rng(hashStr(key) + i * 53)); return { c, w, h }; }));
  const stamp = (g, f, x, y, rot = 0, sc = 1) => { if (!rot && sc === 1) return g.drawImage(f.c, x - f.w / 2, y - f.h / 2, f.w, f.h); g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc); g.drawImage(f.c, -f.w / 2, -f.h / 2, f.w, f.h); g.restore(); };
  const pick = (a, t, fps) => a[((Math.floor(t * fps) % a.length) + a.length) % a.length];
  const ringPts = (x, y, rx, ry = rx, n = 16) => { const p = []; for (let i = 0; i < n; i++) p.push(x + Math.cos(i / n * TAU) * rx, y + Math.sin(i / n * TAU) * ry); return p; };
  const pen = (g, R, col, w, p) => { line(g, R, 1, col, w, ...p); };
  const ART = {
    gear: () => film('gear', 56, 56, 6, (g, i, R) => { const p = starPts(0, 0, 24, 18, 9, i / 6 * TAU / 9, null); shape(g, p, '#a89a86', R, 1, { gap: 3, line: '#5f5046' }); shape(g, ringPts(0, 0, 7), '#f4f0e0', R, 1, { disc: true, line: '#5f5046', gap: 4 }); line(g, R, 1, '#5f5046', 1, Math.cos(i) * 2, -12, Math.cos(i) * 2, -8); for (let s = 0; s < 3; s++) { const a = i / 6 * TAU / 9 + s * TAU / 3; line(g, R, 1, '#5f5046', 1.6, Math.cos(a) * 7, Math.sin(a) * 7, Math.cos(a) * 15, Math.sin(a) * 15); } }),
    lamp: () => film('lamp', 40, 40, 4, (g, i, R) => { line(g, R, 1, PENCIL, 1.4, -5, 15, 0, 0, 5, 15); const on = i < 2; dot(g, 0, -3, 6, on ? '#ffd22e' : '#cfc8b8'); g.strokeStyle = PENCIL; g.lineWidth = 1.2; g.beginPath(); loop(g, 0, -3, 6, 6, R, 1); g.stroke(); if (on) for (let a = 0; a < 7; a++) { const q = a / 7 * TAU + i * .25; line(g, R, 1, '#e08a10', 1.4, Math.cos(q) * 9, -3 + Math.sin(q) * 9, Math.cos(q) * (13 + i * 3), -3 + Math.sin(q) * (13 + i * 3)); } }),
    boat: () => film('boat', 72, 72, 3, (g, i, R) => { const hull = [-24, 6, 24, 6, 15, 20, -16, 20], sail = [1, -28, 1, 2, 22, 2]; shape(g, hull, '#c0655a', R, 1, { gap: 2.4 }); shape(g, sail, '#f4e6b0', R, 1, { gap: 3 }); shape(g, [-2, -22, -2, 2, -18, 2], '#9cc4e6', R, 1, { gap: 3 }); line(g, R, 1, INK, 1.2, 0, 6, 0, -30); shape(g, [0, -30, 12 - i * 2, -27 + i, 0, -24], '#e0384c', R); line(g, R, 1, '#2f78a8', 1.5, -34 + i * 2, 23, -24 + i * 2, 20, -14 + i * 2, 24, -4 + i * 2, 20, 6 + i * 2, 24, 16 + i * 2, 20, 28 + i * 2, 23); }),
    fish: () => film('fish', 40, 28, 3, (g, i, R) => { const w = (i - 1) * 3, p = [-9, 0, -2, -7, 8, -5, 14, 0, 8, 6, -2, 6, -9, 1, -17, -7 + w, -17, 7 + w]; shape(g, p, '#f0904a', R, 1, { gap: 2.4 }); dot(g, 8, -1.5, 1.7, INK); }),
    ripple: () => film('ripple', 56, 32, 6, (g, i, R) => { g.strokeStyle = '#2f78a8'; g.globalAlpha = 1 - i / 7; g.lineWidth = 1.4; for (const s of [1, .55]) { g.beginPath(); loop(g, 0, 0, (5 + i * 4) * s, (2.5 + i * 2) * s, R, 1.2); g.stroke(); } if (i < 2) for (const x of [-6, 0, 6]) line(g, R, 1, '#2f78a8', 1.3, x, -2, x * 1.5, -9 - i * 2); }),
    weed: () => film('weed', 44, 44, 3, (g, i, R) => { g.strokeStyle = '#8a5a28'; g.lineWidth = 1.1; for (let k = 0; k < 7; k++) { g.beginPath(); loop(g, (R() - .5) * 8, (R() - .5) * 8, 9 + R() * 8, 7 + R() * 9, R, 4, .8); g.stroke(); } }),
    sun: () => film('sun', 80, 80, 6, (g, i, R) => { shape(g, ringPts(0, 0, 16), '#ffc41f', R, 1, { disc: true, gap: 2.6, line: '#c07810' }); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + i / 6 * TAU / 10, q = k % 2 ? 29 : 35; line(g, R, 1, '#d98a10', 2, Math.cos(a) * 21, Math.sin(a) * 21, Math.cos(a) * q, Math.sin(a) * q); } dot(g, -5, -3, 1.6, INK); dot(g, 5, -3, 1.6, INK); line(g, R, 1, INK, 1.1, -6, 5, 0, 8, 6, 5); }),
    tree: () => film('tree', 56, 72, 3, (g, i, R) => { line(g, R, 1, '#6a4a30', 3, 0, 32, 0, 6); for (const [y, s] of [[14, 20], [-2, 16], [-17, 12]]) shape(g, [0, y - s * 1.3, s, y + s * .35, -s, y + s * .35], '#4f9a5a', R, 1, { gap: 2.6, line: '#2c5c40' }); }),
    fly: () => film('fly', 36, 28, 4, (g, i, R) => { const w = [11, 7, 2, 7][i]; for (const s of [-1, 1]) { shape(g, [s, -1, s * w, -9, s * (w + 2), -1, s * w * .7, 2], '#ff8ab8', R, 1, { gap: 2.4 }); shape(g, [s, 2, s * w * .8, 3, s * w * .6, 9], '#ffd02e', R); } line(g, R, 1, INK, 2, 0, -5, 0, 7); line(g, R, 1, INK, .8, -4, -10, 0, -5, 4, -10); }),
    radar: () => film('radar', 80, 80, 4, (g, i, R) => { line(g, R, 1, '#4a5c90', 1.8, -13, 30, 0, -4, 13, 30); line(g, R, 1, '#4a5c90', 1.1, -8, 18, 6, 10, -4, 2); dot(g, 0, -8, 4, '#e0485a'); g.strokeStyle = '#e0605a'; g.lineWidth = 1.6; for (let k = 0; k < 3; k++) { const s = 8 + ((k * 8 + i * 2) % 24); g.globalAlpha = 1 - s / 40; g.beginPath(); g.arc(0, -8, s, -.7, .7); g.moveTo(-Math.cos(.7) * s, -8 + Math.sin(.7) * s); g.arc(0, -8, s, Math.PI - .7, Math.PI + .7); g.stroke(); } }),
    penguin: () => film('penguin', 40, 48, 2, (g, i, R) => { g.rotate(i ? .16 : -.16); shape(g, ringPts(0, 0, 11, 16), '#46507a', R, 1, { gap: 2, disc: true }); shape(g, ringPts(0, 3, 6.5, 11), '#ffffff', R, 1, { disc: true }); dot(g, -3, -9, 1.5, INK); dot(g, 3, -9, 1.5, INK); shape(g, [-3, -6, 3, -6, 0, -1], '#f0902a', R); for (const s of [-1, 1]) shape(g, [s * 3, 15, s * 10, 18 + (s > 0 ? i : 1 - i) * 3, s * 2, 20], '#f0902a', R); }),
    bubble: () => film('bubble', 48, 48, 8, (g, i, R) => { if (i < 6) { const r = 3 + i * 2.4; shape(g, ringPts(0, 0, r, r * .85), '#ffb42e', R, 1, { disc: true, gap: 2.2, line: '#b83a18' }); g.strokeStyle = '#fffef0'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, r * .6, 3.4, 4.5); g.stroke(); } else for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, q = 14 + (i - 6) * 6; line(g, R, 1, '#d8481a', 1.6, Math.cos(a) * q, Math.sin(a) * q * .8, Math.cos(a) * (q + 6), Math.sin(a) * (q + 6) * .8); } }),
    smoke: () => film('smoke', 56, 96, 8, (g, i, R) => { g.strokeStyle = PENCIL; g.lineWidth = 1.2; for (let k = 0; k < 3; k++) { const q = (i / 8 + k / 3) % 1; g.globalAlpha = .8 * Math.sin(q * Math.PI); g.beginPath(); loop(g, Math.sin(q * 5) * 9, 34 - q * 68, 4 + q * 9, 3 + q * 8, R, 3, 1.6); g.stroke(); } }),
    puff: () => film('puff', 120, 72, 4, (g, i, R) => { const b = i % 2 * 2; g.strokeStyle = '#5a78b8'; g.lineWidth = 1.6; g.beginPath(); for (const [x, y, r] of [[-22, 6, 14 + b], [-2, -6, 20 - b * .5], [18, 5, 15 + b]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.stroke(); g.fillStyle = '#fdfdff'; g.fill(); line(g, R, 1, INK, 1.2, -13, -3, -8, -1); line(g, R, 1, INK, 1.2, 6, -3, 1, -1); dot(g, -11, 1, 1.6, INK); dot(g, 4, 1, 1.6, INK); g.strokeStyle = INK; g.beginPath(); loop(g, -3, 10, 3 + b * .5, 3 + b * .5, R, .5); g.stroke(); for (let k = 0; k < 3; k++) line(g, R, 1, '#5a78b8', 1.3, 36 + i * 4, 4 + k * 6, 47 + i * 4 + k * 2, 5 + k * 7); }),
    kite: () => film('kite', 64, 112, 4, (g, i, R) => { shape(g, [0, -48, 17, -28, 0, -2, -17, -28], '#e8586a', R, 1, { gap: 2.6 }); line(g, R, 1, INK, 1, 0, -48, 0, -2); line(g, R, 1, INK, 1, -17, -28, 17, -28); const p = []; for (let k = 0; k <= 6; k++) p.push(Math.sin(k * 1.2 + i * Math.PI / 2) * (2 + k), -2 + k * 8.5); pen(g, R, PENCIL, 1, p); for (let k = 2; k <= 6; k += 2) shape(g, [p[k * 2] - 6, p[k * 2 + 1] - 3, p[k * 2], p[k * 2 + 1], p[k * 2] + 6, p[k * 2 + 1] - 3, p[k * 2] + 6, p[k * 2 + 1] + 3, p[k * 2] - 6, p[k * 2 + 1] + 3], '#ffd02e', R); }),
    bee: () => film('bee', 32, 28, 2, (g, i, R) => { for (const s of [-1, 1]) { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(s * 4, i ? -3 : -8, 4, i ? 3 : 6, s * .5, 0, TAU); g.fill(); g.strokeStyle = PENCIL; g.lineWidth = .9; g.stroke(); } shape(g, ringPts(0, 2, 9, 6), '#ffc41f', R, 1, { disc: true, gap: 3 }); for (const x of [-2, 3]) line(g, R, 1, INK, 2.2, x, -3, x, 7); dot(g, 7, 0, 1.3, INK); }),
    egg: () => film('egg', 40, 44, 3, (g, i, R) => { shape(g, ringPts(0, 2, 12, 15), '#e8d0a8', R, 1, { disc: true, gap: 3, line: '#7a4458' }); line(g, R, 1, '#7a4458', 1.3, -11, -1, -5, 4, 0, -2, 5, 3, 11, -2); dot(g, -4, -5, 1.6, INK); dot(g, 4, -5, 1.6, INK); if (i === 2) for (const s of [-1, 1]) line(g, R, 1, '#7a4458', 1.2, s * 14, -8, s * 18, -12); }),
    chip: () => film('chip', 44, 44, 4, (g, i, R) => { const p = [-12, -12, 12, -12, 12, 12, -12, 12]; shape(g, p, '#7a86d0', R, 1, { line: '#3a3c90' }); for (let k = -8; k <= 8; k += 8) for (const s of [-1, 1]) { line(g, R, 1, '#3a3c90', 1.3, s * 12, k, s * 18, k); line(g, R, 1, '#3a3c90', 1.3, k, s * 12, k, s * 18); } for (let k = 0; k < 4; k++) dot(g, k % 2 * 10 - 5, (k >> 1) * 10 - 5, 2.6, k === i ? '#ff3da8' : '#eef0ff'); }),
    plane: () => film('plane', 56, 40, 3, (g, i, R) => { const a = [24, 0, -20, -14 + i, -10, -1], b = [24, 0, -10, -1, -18, 13 - i], c = [-10, -1, 24, 0, -12, 7]; for (const [p, col] of [[b, '#c9d4ee'], [c, '#98a8d0'], [a, '#fdfdff']]) { polyPath(g, p); g.fillStyle = col; g.fill(); outline(g, p, false, R, 1, INK, 1, 1.6); } }),
    bird: () => film('bird', 52, 40, 6, (g, i, R) => { const w = [-13, -8, 0, 9, 3, -6][i]; shape(g, ringPts(-1, 0, 9, 5.5), '#6a6478', R, 1, { disc: true }); dot(g, 8, -3, 4.2, '#8a849a'); dot(g, 9.5, -4, 1, INK); shape(g, [11, -3, 17, -1, 11, 0], '#f0a020', R); shape(g, [-9, -1, -18, -5, -16, 3], '#6a6478', R); shape(g, [-6, -1, -10, w - 4, 2, w, 5, -1], '#b8b2c8', R, 1, { gap: 2 }); })
  };
  // [kind, how many, x from, x to]
  const LIFE = [
    [['gear', 6, 40, 470], ['lamp', 4, 30, 480]],
    [['boat', 4, 170, 460], ['fish', 4, 180, 440], ['ripple', 7, 150, 480]],
    [['weed', 6, 60, 450], ['sun', 2, 70, 440]],
    [['tree', 11, 30, 480], ['fly', 5, 80, 430]],
    [['radar', 4, 60, 450], ['penguin', 5, 70, 440]],
    [['bubble', 7, 130, 130], ['bubble', 6, 390, 390], ['smoke', 4, 180, 340]],
    [['puff', 4, 60, 450], ['kite', 4, 60, 450]],
    [['planet', 4, 60, 450], ['lamp', 5, 40, 470]],
    [['bee', 8, 60, 450], ['egg', 6, 50, 460]],
    [['chip', 6, 40, 470], ['pulse', 10, 30, 480], ['cube', 4, 70, 440]]
  ];
  const lifes = new Map();
  const lifeOf = i => memo(lifes, i, () => { const R = rng(700 + i * 17), out = []; let slot = 0; const total = LIFE[i].reduce((a, v) => a + v[1], 0); for (const [kind, n, x0, x1] of LIFE[i]) for (let k = 0; k < n; k++) { const y = ((slot++ * 7 % total) + R() * .7) / total * 960; let x = x0 + R() * (x1 - x0); if (kind === 'bubble') x = x0 === 130 ? course(130, 50, 0)(y) + (R() - .5) * 22 : course(390, 36, 3)(y) + (R() - .5) * 14; out.push({ kind, x, y, ph: R() * 10, sc: .85 + R() * .3 }); } return out; });
  // where the page is right now, so things sit on it (the bench has no game running)
  const place = t => { const G = typeof Game !== 'undefined' && Game.G; return { o: (((G ? G.scroll : t * 30) % 960) + 960) % 960, x: -16 - (G && G.p ? (G.p.x - 240) / 240 : 0) * 12 }; };
  function life(g, i, t) {
    const P = place(t), dark = i === 7;
    g.save(); g.globalAlpha = dark ? .7 : .78;
    for (const a of lifeOf(i)) {
      const y = (a.y + P.o + 60) % 960 - 60; if (y > H + 60) continue;
      let x = a.x + P.x; const tt = t + a.ph, k = a.kind;
      if (k === 'gear') stamp(g, pick(ART.gear(), tt, a.ph > 5 ? 9 : -7), x, y, 0, a.sc);
      else if (k === 'lamp') stamp(g, pick(ART.lamp(), tt, 4), x, y, 0, a.sc);
      else if (k === 'boat') stamp(g, pick(ART.boat(), tt, 6), x + Math.sin(tt * .5) * 16, y + Math.sin(tt * 2.2) * 3, Math.sin(tt * 1.8) * .13, a.sc);
      else if (k === 'fish') { const q = (tt * .45) % 1; if (q < .5) { const u = q * 2; stamp(g, pick(ART.fish(), tt, 9), x + u * 44 - 22, y - Math.sin(u * Math.PI) * 32, -1 + u * 2); } else if (q < .8) stamp(g, ART.ripple()[Math.min(5, Math.floor((q - .5) / .05))], x + 22, y); }
      else if (k === 'ripple') stamp(g, pick(ART.ripple(), tt, 6), x, y, 0, a.sc);
      else if (k === 'weed') { const u = (tt * .11) % 1; x = u * 560 - 40 + P.x; stamp(g, pick(ART.weed(), tt, 8), x, y - Math.abs(Math.sin(tt * 5)) * 9, tt * 4.5, a.sc); }
      else if (k === 'sun') stamp(g, pick(ART.sun(), tt, 6), x, y);
      else if (k === 'tree') { const f = pick(ART.tree(), tt, 5), s = Math.sin(tt * 1.6 - a.y * .02) * .13; g.save(); g.translate(x, y + 28 * a.sc); g.transform(1, 0, -s, 1, 0, 0); g.drawImage(f.c, -f.w / 2 * a.sc, -(f.h / 2 + 28) * a.sc, f.w * a.sc, f.h * a.sc); g.restore(); }
      else if (k === 'fly') stamp(g, pick(ART.fly(), tt, 12), x + Math.sin(tt * .9) * 40 + Math.sin(tt * 3.1) * 8, y + Math.cos(tt * 1.3) * 26, Math.sin(tt * 2) * .4);
      else if (k === 'radar') stamp(g, pick(ART.radar(), tt, 7), x, y, 0, a.sc);
      else if (k === 'penguin') { const u = Math.sin(tt * .5); stamp(g, pick(ART.penguin(), tt, 5), x + u * 34, y - Math.abs(Math.sin(tt * 5 * Math.PI / 2)) * 2); }
      else if (k === 'bubble') stamp(g, pick(ART.bubble(), tt, 6), x, y, 0, a.sc * .85);
      else if (k === 'smoke') stamp(g, pick(ART.smoke(), tt, 7), x, y - 20);
      else if (k === 'puff') stamp(g, pick(ART.puff(), tt, 3), x + Math.sin(tt * .35) * 30, y + Math.sin(tt * 1.1) * 4, 0, a.sc);
      else if (k === 'kite') stamp(g, pick(ART.kite(), tt, 8), x + Math.sin(tt * .9) * 22, y + Math.sin(tt * 1.7) * 9, Math.sin(tt * .9 + 1) * .22, a.sc * .85);
      else if (k === 'bee') { const bx = x + Math.cos(tt * 1.7) * 34 + Math.sin(tt * 4.3) * 7, by = y + Math.sin(tt * 2.3) * 22; g.save(); g.translate(bx, by); if (Math.sin(tt * 1.7) > 0) g.scale(-1, 1); stamp(g, pick(ART.bee(), t, 15), 0, 0, 0, a.sc); g.restore(); }
      else if (k === 'egg') { const q = (tt * .5) % 1, w = q < .35 ? Math.sin(q * 60) * .28 : 0; stamp(g, ART.egg()[q < .35 ? 2 : Math.floor(tt * 4) % 2], x, y, w, a.sc); }
      else if (k === 'chip') stamp(g, pick(ART.chip(), tt, 5), x, y, 0, a.sc);
      else if (k === 'planet') {
        const f = film('planet' + (a.ph * 7 % 3 | 0), 48, 48, 3, (q, n, R) => { shape(q, ringPts(0, 0, 15), ['#7a68b8', '#c06a78', '#4a90a8'][a.ph * 7 % 3 | 0], R, 1, { disc: true, line: '#d8d8f4', gap: 3 }); }), an = tt * 1.5, mx = x + Math.cos(an) * 34, my = y + Math.sin(an) * 12, moon = () => { dot(g, mx, my, 4, '#e8e4c8'); dot(g, mx - 1, my - 1, 1.2, '#8a86a0'); };
        g.strokeStyle = 'rgba(216,216,244,.45)'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 34, 12, 0, 0, TAU); g.stroke(); if (Math.sin(an) < 0) moon(); stamp(g, pick(f, tt, 5), x, y); if (Math.sin(an) >= 0) moon();
      } else if (k === 'pulse') { const u = (tt * .7) % 1, py = y - 50 + u * 100; g.strokeStyle = '#4a50a0'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y - 50); g.lineTo(x, y + 50); g.moveTo(x + 4, y + 50); g.arc(x, y + 50, 4, 0, TAU); g.moveTo(x + 4, y - 50); g.arc(x, y - 50, 4, 0, TAU); g.stroke(); g.strokeStyle = '#ff3da8'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x, py); g.lineTo(x + (Math.floor(tt * 10) % 2 ? 1 : -1), Math.max(y - 50, py - 17)); g.stroke(); dot(g, x, py, 3, '#ff3da8'); }
      else if (k === 'cube') { const an = tt * 1.1, s = 17 * a.sc, v = []; for (let n = 0; n < 8; n++) { const X = n & 1 ? 1 : -1, Y = n & 2 ? 1 : -1, Z = n & 4 ? 1 : -1, rx = X * Math.cos(an) - Z * Math.sin(an), rz = X * Math.sin(an) + Z * Math.cos(an); v.push([x + rx * s, y + (Y * .85 + rz * .45) * s]); } g.strokeStyle = '#8a3a90'; g.lineWidth = 1.3; g.beginPath(); for (let n = 0; n < 8; n++) for (const b of [1, 2, 4]) if (!(n & b)) { const j = Math.floor(t * 8 + n + b) % 3 - 1; g.moveTo(v[n][0] + j * .7, v[n][1]); g.lineTo(v[n | b][0], v[n | b][1] - j * .7); } g.stroke(); }
    }
    // passers-by: paper planes on long swoops, a flip-book bird, now and then a shower of pencil strokes
    g.globalAlpha = dark ? .75 : .85;
    for (let n = 0; n < 2; n++) {
      const per = 7 + n * 4.3, u = ((t + n * 5.1 + i) % per) / per * 1.7; if (u > 1) continue;
      const dir = (Math.floor((t + n * 5.1 + i) / per) + n + i) % 2 ? 1 : -1, y0 = 90 + ((i * 137 + n * 293 + Math.floor((t + n * 5.1) / per) * 211) % 440), X = q => dir > 0 ? -40 + q * 560 : 520 - q * 560, Y = q => y0 + Math.sin(q * 6.5) * 34 + q * 60;
      g.strokeStyle = dark ? 'rgba(220,220,250,.5)' : 'rgba(70,70,100,.45)'; g.lineWidth = 1.2; g.setLineDash([5, 6]); g.beginPath(); for (let j = 1; j <= 10; j++) g[j > 1 ? 'lineTo' : 'moveTo'](X(u - j * .022), Y(u - j * .022)); g.stroke(); g.setLineDash([]);
      g.save(); g.translate(X(u), Y(u)); g.rotate(Math.atan2(Y(u + .01) - Y(u), Math.abs(X(u + .01) - X(u))) * dir); g.scale(dir, 1); stamp(g, pick(ART.plane(), t, 8), 0, 0); g.restore();
    }
    if (i !== 7 && i !== 9) for (let n = 0; n < 3; n++) {
      const per = 11, u = ((t + 3 + n * .35 + i * 2) % per) / per * 2; if (u > 1) continue;
      const dir = i % 2 ? 1 : -1, bx = dir > 0 ? -30 + u * 540 - n * 26 : 510 - u * 540 + n * 26, by = 150 + (i * 97) % 300 + n * 24 + Math.sin(t * 3 + n) * 7 - u * 40;
      g.save(); g.translate(bx, by); g.scale(dir, 1); stamp(g, pick(ART.bird(), t + n * .1, 14), 0, 0, 0, .9); g.restore();
    }
    const sh = (t + i * 1.7) % 9;
    if (sh < 1.6) { g.globalAlpha = .45 * Math.sin(sh / 1.6 * Math.PI); g.strokeStyle = dark ? '#c9cbe8' : PENCIL; g.lineWidth = 1.3; g.beginPath(); for (let n = 0; n < 34; n++) { const x = ((JIT[n * 3] + .5) * 620 - sh * 90) % 620, y = ((JIT[n * 5 + 1] + .5) * 760 + sh * 700) % 760 - 20; g.moveTo(x, y); g.lineTo(x - 4, y + 22 + JIT[n] * 14); } g.stroke(); }
    g.restore();
  }

  // ---------- HUD ----------
  const lum = col => col[0] === '#' && col.length === 7 ? hexRgb(col).reduce((a, v, i) => a + v * [.3, .59, .11][i], 0) / 255 : 0;
  // bright colours are pushed towards ink so they stay readable on the white halo
  const inkOf = col => { const l = lum(col); return l > .85 ? INK : l > .42 ? mixHex(col, '#4a1c08', clamp((l - .34) * .95)) : col; };
  const pips = new Map();
  function pipArt(size, kind, full) {
    const s = size * 1.3, c = mkCanvas(s * 2, s * 2), g = c.getContext('2d'), R = rng(hashStr(kind)); g.scale(2 * s / 20, 2 * s / 20); g.translate(10, 10); g.lineCap = g.lineJoin = 'round';
    const col = { hull: '#f0384c', bomb: '#4a4e66', shield: '#22a8e8', bolt: '#ffbc1f', pixel: '#ff4fa3' }[kind] || '#888';
    const path = () => {
      g.beginPath();
      if (kind === 'hull') heartPath(g, 0, 0, 7.6);
      else if (kind === 'bomb') { g.arc(-.8, 1.5, 6, 0, TAU); }
      else if (kind === 'shield') { g.moveTo(-6.5, -6); g.quadraticCurveTo(0, -8.5, 6.5, -6); g.quadraticCurveTo(7, 3, 0, 8); g.quadraticCurveTo(-7, 3, -6.5, -6); g.closePath(); }
      else if (kind === 'bolt') { for (let i = 0; i < 6; i++) g[i ? 'lineTo' : 'moveTo'](Math.cos(i / 6 * TAU) * 7.2, Math.sin(i / 6 * TAU) * 7.2); g.closePath(); }
      else g.rect(-6, -6, 12, 12);
    };
    path(); g.strokeStyle = PAPER; g.lineWidth = 4.4; g.stroke(); g.fillStyle = full ? mixHex(PAPER, col, .45) : PAPER; g.fill();
    if (full) { g.save(); g.clip(); hatch(g, [-9, -9, 9, 9], col, -.9, 1.6, 1.5, R); g.restore(); }
    path(); g.strokeStyle = full ? INK : '#8a8694'; g.lineWidth = 1.15; if (!full) g.setLineDash([3.2, 1.6]); g.stroke(); g.setLineDash([]);
    g.strokeStyle = full ? INK : '#8a8694'; g.lineWidth = 1.1; g.beginPath();
    if (kind === 'bomb') { g.moveTo(2.5, -3); g.lineTo(4, -5.2); g.quadraticCurveTo(5.5, -8, 8, -6.5); g.stroke(); if (full) doodleStar(g, 7.8, -6.8, 2.8, '#ffb020', R, .8); }
    if (kind === 'bolt') { g.arc(0, 0, 2.4, 0, TAU); g.fillStyle = PAPER; g.fill(); g.stroke(); }
    if (kind === 'pixel') { g.moveTo(0, -6); g.lineTo(0, 6); g.moveTo(-6, 0); g.lineTo(6, 0); g.stroke(); }
    if (full && kind !== 'pixel') { g.strokeStyle = '#fff'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-4.6, -.8); g.quadraticCurveTo(-4.4, -3.8, -2, -4); g.stroke(); }
    return { c, s };
  }
  const hud = {
    text(g, str, x, y, size, align = 'left', col = INK) {
      g.save(); g.font = `${Math.round(size * 1.22)}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.strokeStyle = PAPER; g.lineWidth = Math.max(3.5, size * .3); g.strokeText(str, x, y);
      g.fillStyle = g.strokeStyle = inkOf(col); g.lineWidth = .3; g.fillText(str, x, y); g.strokeText(str, x, y); g.restore();
    },
    bar(g, x, y, w, h, f, col) {
      g.save(); g.lineCap = g.lineJoin = 'round';
      g.fillStyle = PAPER; g.fillRect(x - 3, y - 3, w + 6, h + 6);
      const fw = w * clamp(f);
      if (fw > 0) {
        g.save(); g.beginPath(); g.rect(x, y, fw, h); g.clip();
        g.globalAlpha = .55; g.fillStyle = col; g.fillRect(x, y, fw, h); g.globalAlpha = 1;
        g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); for (let i = -h, k = 0; i < fw + h; i += 3.4, k++) { g.moveTo(x + i + JIT[k % 997] * 2, y + h + 1); g.lineTo(x + i + h * .8, y - 1); } g.stroke(); g.restore();
      }
      g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath();
      g.moveTo(x - 3, y - 1); g.quadraticCurveTo(x + w / 2, y - 2.6, x + w + 2, y - 1);
      g.moveTo(x + w + .8, y - 3); g.lineTo(x + w + 1.6, y + h + 2);
      g.moveTo(x + w + 3, y + h + .8); g.quadraticCurveTo(x + w / 2, y + h + 2.4, x - 2, y + h + 1);
      g.moveTo(x - .8, y + h + 3); g.lineTo(x - 1.6, y - 2.6); g.stroke();
      g.restore();
    },
    pip(g, x, y, size, kind, full) { const p = memo(pips, kind + size + full, () => pipArt(size, kind, full)); g.drawImage(p.c, x - p.s / 2, y - p.s / 2, p.s, p.s); },
    panel(g, x, y, w, h) {
      g.save(); g.lineJoin = g.lineCap = 'round';
      g.fillStyle = 'rgba(50,30,30,.22)'; g.fillRect(x + 2, y + 3, w, h);
      g.fillStyle = 'rgba(253,251,243,.93)'; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(90,140,200,.3)'; g.lineWidth = 1; g.beginPath(); for (let k = y + 20; k < y + h - 3; k += 20) { g.moveTo(x + 3, k); g.lineTo(x + w - 3, k); } g.stroke();
      outline(g, [x, y, x + w, y, x + w, y + h, x, y + h], false, rng(8), 1, INK, 1.1, 3);
      g.fillStyle = 'rgba(232,214,150,.75)'; for (const [a, b, r] of [[x + 8, y + 2, -.6], [x + w - 8, y + 2, .6]]) { g.save(); g.translate(a, b); g.rotate(r); g.fillRect(-16, -6, 32, 12); g.restore(); }
      g.restore();
    }
  };

  // ---------- title poster ----------
  const posters = new Map();
  function layout(w, h) {
    if (w > h * .95) { const u = Math.min(w / 1200, h / 800); return { wide: true, u, mech: [w * .70, h * .66, 5.1 * u], boss: [w * .66, h * .25, 2.0 * u] }; }
    const u = Math.min(w / 390, h / 800);
    return { wide: false, u, mech: [w * .53, h * .37, 3.0 * u], boss: [w * .5, h * .125, 1.2 * u] };
  }
  const big = (name, k) => { const z = Math.max(1, Math.pow(k, .55)); return [0, 1, 2].map(f => cutout(name, k * 2, f, 1 / z * 1.15)); };
  function poster(w, h) {
    const L = layout(w, h), u = L.u, c = mkCanvas(w * 2, h * 2), g = c.getContext('2d'), R = rng(66);
    g.scale(2, 2); g.lineCap = g.lineJoin = 'round';
    g.fillStyle = '#faf7ea'; g.fillRect(0, 0, w, h); g.fillStyle = g.createPattern(grain(), 'repeat'); g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(90,140,200,.3)'; g.lineWidth = 1; g.beginPath(); for (let y = 34; y < h; y += 28) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke();
    const mx = L.wide ? Math.max(34, w * .045) : 30;
    g.strokeStyle = 'rgba(214,70,80,.5)'; g.beginPath(); g.moveTo(mx, 0); g.lineTo(mx, h); g.moveTo(mx + 4, 0); g.lineTo(mx + 4, h); g.stroke();
    // punched holes
    for (const y of [.14, .5, .86]) { dot(g, mx / 2, h * y, Math.min(9, mx * .28), '#c9c2b0'); dot(g, mx / 2 + 1, h * y + 1.5, Math.min(7.5, mx * .23), '#57504a'); }
    const [X, Y, k] = L.mech, [BX, BY, bk] = L.boss, s = k / 5;
    // ground and a doodled town behind the mech
    const gy = Y + 36 * k;
    g.save(); g.globalAlpha = .75;
    for (let i = 0; i < 9; i++) {
      const bw = (30 + R() * 40) * s, bx = X - 300 * s + i * 70 * s, bh = (40 + R() * 80) * s; if (Math.abs(bx + bw / 2 - X) < 90 * s) continue;
      const p = [bx, gy, bx, gy - bh, bx + bw, gy - bh * (.85 + R() * .2), bx + bw, gy]; shape(g, p, i % 2 ? '#a8b4d0' : '#d8b890', R, Math.max(.8, s * 1.4), { gap: 3.4, line: PENCIL });
      for (let yy = gy - bh + 14 * s; yy < gy - 10 * s; yy += 18 * s) line(g, R, 1, PENCIL, 1.1, bx + 8 * s, yy, bx + 16 * s, yy, bx + 16 * s, yy + 7 * s, bx + 8 * s, yy + 7 * s, bx + 8 * s, yy);
    }
    g.restore();
    const lx = Math.max(mx + 10, X - 340 * s), rx = Math.min(w - 8, X + 320 * s);
    line(g, R, 1, PENCIL, 2.2 * Math.max(.6, s), lx, gy, X - 80 * s, gy + 5 * s, X + 90 * s, gy - 3 * s, rx, gy + 2);
    for (let i = 0; i < 46; i++) { const x = lx + R() * (rx - lx), y = gy + 5 + R() * 18 * s; line(g, R, 1, '#7a7080', 1, x, y, x - 9 * s, y + 9 * s); }
    // sun, clouds, stars
    const sun = L.wide ? [w * .47, h * .13] : [w * .88, h * .045], sr = L.wide ? 40 * u : 17 * u;
    { const p = []; for (let i = 0; i < 16; i++) p.push(sun[0] + Math.cos(i / 16 * TAU) * sr, sun[1] + Math.sin(i / 16 * TAU) * sr); shape(g, p, '#ffc41f', R, 1.3, { disc: true, gap: 2.4 }); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; line(g, R, 1, '#d98a10', 2, sun[0] + Math.cos(a) * sr * 1.3, sun[1] + Math.sin(a) * sr * 1.3, sun[0] + Math.cos(a) * sr * 1.75, sun[1] + Math.sin(a) * sr * 1.75); } }
    for (let i = 0; i < 16; i++) { const x = L.wide ? w * (.4 + R() * .58) : mx + 12 + R() * (w - mx - 24), y = h * (.04 + R() * (L.wide ? .8 : .44)); doodleStar(g, x, y, (3 + R() * 6) * Math.max(.7, u), ['#ffd02e', '#ff7aa8', '#62c8f0'][i % 3], R, 1); }
    // crayon sky strokes behind the boss
    g.save(); g.globalAlpha = .26; g.translate(BX, BY); g.beginPath(); g.ellipse(0, 0, 150 * bk, 105 * bk, 0, 0, TAU); g.clip(); hatch(g, [-150 * bk, -105 * bk, 150 * bk, 105 * bk], '#8a5ad8', -.75, 6.5, 3.4, R); g.restore();
    // notes in the margin
    const fs = 25 * Math.max(.66, L.wide ? u : u * .8);
    if (L.wide) {
      words(g, 'me!!', X + 215 * s, Y - 6 * s, fs, '#2247b8', .1, null); arrow(g, R, 1.7, X + 195 * s, Y + 6 * s, X + 152 * s, Y + 14 * s, '#2247b8');
      words(g, 'pew! pew!', X - 215 * s, Y - 130 * s, fs, '#c4282f', -.2, null);
      words(g, 'BOSS (very mean)', BX - 215 * bk, BY + 4 * bk, fs * .85, '#c4282f', -.1, null); arrow(g, R, 1.7, BX - 148 * bk, BY - 4 * bk, BX - 86 * bk, BY - 16 * bk, '#c4282f');
      words(g, 'math homework: later', w * .22, h * .09, fs * .72, '#6a6478', -.04, null); line(g, R, 1, '#6a6478', 1.3, w * .13, h * .09 + 3, w * .31, h * .09 - 6);
    } else {
      words(g, 'me!!', X + 232 * s, Y - 52 * s, fs, '#2247b8', .1, null); arrow(g, R, 1.4, X + 222 * s, Y - 34 * s, X + 170 * s, Y - 2 * s, '#2247b8');
      words(g, 'pew!', X - 222 * s, Y - 68 * s, fs, '#c4282f', -.2, null); words(g, 'pew!', X - 208 * s, Y - 30 * s, fs * .85, '#c4282f', .1, null);
    }
    // tape
    g.fillStyle = 'rgba(232,214,150,.6)'; for (const [x, y, r] of [[w - 34, 16, .7], [mx + 26, 12, -.55]]) { g.save(); g.translate(x, y); g.rotate(r); g.fillRect(-44, -12, 88, 24); g.restore(); }
    return { c, L, mech: big('mech', k), boss: big('boss_compactor', bk) };
  }
  function title(g, w, h, t) {
    const P = memo(posters, w + 'x' + h, () => { if (posters.size > 2) posters.clear(); return poster(w, h); }), L = P.L, f = Math.floor(t * 6) % 3;
    const [X, Y, k] = L.mech, [BX, BY, bk] = L.boss, s = k / 5;
    g.drawImage(P.c, 0, 0, w, h);
    const put = (a, x, y, sc, rot = 0) => { const v = a[f]; g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(v.c, -v.ox * sc, -v.oy * sc, v.w * sc, v.h * sc); g.restore(); };
    put(P.boss, BX, BY + Math.sin(t * 1.4) * 5, bk, -.07);
    // crayon shots from the two cannons
    g.save(); g.lineCap = 'round';
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const q = (t * 1.1 + i / 4 + (side > 0 ? .12 : 0)) % 1, gx = X + side * 18.5 * k, gy = Y - 36 * k, ex = BX + side * 26 * bk, ey = BY + 44 * bk;
      const x = lerp(gx, ex, q), y = lerp(gy, ey, q), dx = (ex - gx) / 14, dy = (ey - gy) / 14, a = Math.atan2(dy, dx), r = 6 * Math.max(.6, s);
      g.beginPath(); g.moveTo(x - dx * .9, y - dy * .9); g.lineTo(x, y); g.strokeStyle = PAPER; g.lineWidth = r * 2.2; g.stroke(); g.strokeStyle = INK; g.lineWidth = r * 1.55; g.stroke(); g.strokeStyle = side < 0 ? '#ffc41f' : '#22b8f0'; g.lineWidth = r; g.stroke(); dot(g, x, y, r * .32, '#fff');
    }
    g.restore();
    // a volley of boss bullets
    const cols = Object.values(BULLET_COLORS), sc = Math.max(.8, s * 1.7);
    for (let i = 0; i < 16; i++) {
      const a = .28 + (i % 8) / 7 * (Math.PI - .56), d = (85 + (i >> 3) * 62 + (t * 14) % 62) * bk * 1.25;
      const x = BX + Math.cos(a) * d * 1.35, y = BY + Math.sin(a) * d;
      if (Math.hypot(x - X, y - Y) < 46 * k || x < 36 || x > w - 8 || (L.wide ? x < w * .44 && y > h * .42 : y > h * .48)) continue;
      drawSprite(g, bullet(i % 2 ? 'orb' : i % 3 ? 'star' : 'big', cols[(i >> 1) % 6]), x, y, { t: t + i, scale: sc });
    }
    const bob = Math.sin(t * 2.6) * 3;
    for (const side of [-1, 1]) { g.save(); g.translate(X + side * 8.5 * k, Y + 34 * k + bob); g.scale(k / 2, k / 2); flame(g, 0, 0, 14, t + side); g.restore(); }
    put(P.mech, X, Y + bob, k);
    for (const [n, dx, dy] of [['bot_buzz', -190, 40], ['bot_patch', 195, 90]]) drawSprite(g, sprite(n), X + dx * s, Y + dy * s + Math.sin(t * 3 + dx) * 5, { t, scale: Math.max(1, s * 2.4) });
  }

  ERAS[0] = {
    name: 'Sketch', fps: 10, px: .5, smoothWorld: true, fonts: ['16px "Gochi Hand"', '16px "Patrick Hand"'],
    fontUrl: 'https://fonts.googleapis.com/css2?family=Gochi+Hand&family=Patrick+Hand&display=swap',
    sprite, bullet, boom, spark, beam, bolt, telegraph, ring, flame, shield, world, weather, title, hud, charge, danger
  };
}
