// The casts of levels 7 to 10: models, joints, movement, fire, elites and waves.
{
  const P = Math.PI;
  PAT.fc = {
    en: { group: 'enemies' },
    // a wind-up, a strike, a settle
    mv: (wind, w, s, lit, at, color, r = 7, more) => ({ wind, hit: .08, rest: .3, w, s, lit, sfx: 'charge', charge: at ? [{ at, color, r }] : undefined, ...more }),
    wrap: a => Math.atan2(Math.sin(a), Math.cos(a))
  };
}

// ================= level 7, Cloud Citadel: kite, zeppelin, lancer =================
{
  const P = Math.PI, { DOWN, C } = PAT, { en, mv, wrap } = PAT.fc, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;

  // ---------- kite: a sail drone that flies loops and drags a tail ----------
  const TAIL = [1, 2, 3, 4, 5];
  defModel('kite', { a: '#c7285a', b: '#6d1440', c: '#ffd257', d: '#2a1b3d', g: '#fff3a0' }, k => {
    k.j('sail'); k.m('a', 8, [0, -16, 24, -3, 0, 20]); k.m('b', 9, [0, -10, 14, -3, 0, 10]);
    k.j('body'); k.b('c', 11, 0, 2, 3, 36); k.b('c', 11, 0, -3, 46, 3); k.d('d', 13, 0, 4, 6); k.d('g', 15, 0, 5, 3.2);
    for (const i of TAIL) { const y = -16 - i * 12; k.j('t' + i); k.b('d', 3, 0, y + 6, 1.2, 13); if (i % 2) k.m('c', 5, [0, y, 7, y - 4, 5, y, 7, y + 4]); else k.d('a', 5, 0, y, 2.6); }
  }, en);
  const loop = (e, t) => { const s = e.side || 1, cx = clamp(e.x0, 130, 350), up = t > 9 ? (t - 9) * (t - 9) * 55 : 0; return [cx + cos(t * 2.1) * 72 * s + sin(t * .7) * 48, -50 + 225 * min(1, t / 2.6) + sin(t * 2.1) * 58 * min(1, t / 2) - up]; };
  const head = (e, t) => { const a = loop(e, t), b = loop(e, t + .03); return Math.atan2(b[1] - a[1], b[0] - a[0]) - DOWN; };
  const kj = { sail: { at: [0, 0] } }, kp = {};
  for (const i of TAIL) { kj['t' + i] = { at: [0, -16 - (i - 1) * 12], in: i > 1 ? 't' + (i - 1) : 'body', z: 4 - i * .1 }; kp['p' + i] = ['t' + i, 0, -16 - i * 12]; }
  rig('kite', {
    joints: kj, points: kp,
    idle(p, t, e) {
      const T = e.t || t; let prev = head(e, T); p('sail', { sx: .08 * sin(t * 11), s: .03 * sin(t * 5) });
      for (const i of TAIL) { const h = head(e, T - i * .11); p('t' + i, { r: clamp(wrap(h - prev) * 1.25, -.75, .75) + sin(t * 8 - i * 1.3) * .2 }); prev = h; }
    },
    // the tail lights from the tip inward
    moves: { drop: { wind: .5, hit: .08, hold: .85, rest: .25, sfx: 'charge', w: { sail: { sx: -.22, s: -.06 } }, s: { sail: { sx: .12 } }, lit: ['sail'], always(q, st, k) { if (st !== 'rest') for (const i of TAIL) q('t' + i, { g: st === 'wind' ? clamp(k * 6 - (5 - i)) : 1, s: st === 'wind' ? .22 * clamp(k * 6 - (5 - i)) : .15 }); } } }
  });
  FOES.kite = { hp: 55, r: 16, v: 6, step(e) { if (e.hx === undefined) e.hx = e.x0; const [x, y] = loop(e, e.t); e.x = x; e.y = y; e.rot = head(e, e.t); if (e.t > 9.5 && y < -90) e.gone = true; } };
  FIRE.kite = function* (e, a) { yield 1.1 + Math.random() * .4; while (e.t < 8.5) { yield* a.move(e, 'drop'); for (let i = 5; i >= 1; i--) { const q = a.from(e, 'p' + i); a.shot(q.x, q.y, DOWN, 92, 'orb', C.pink, { ac: 26, max: 160 }); a.burst(q.x, q.y, 2, C.pink, 50, 3); yield .15; } yield 1.2; } };

  // ---------- zeppelin: a long war balloon with gun gondolas ----------
  defModel('zeppelin', { a: '#4b3a78', b: '#2b2050', c: '#e2ae3e', d: '#1d1730', w: '#d8d2ee', g: '#ff6a3c' }, k => {
    k.j('fin'); k.m('b', 3, [6, -34, 27, -56, 29, -42, 13, -20]); k.m('c', 4, [23, -51, 27, -56, 29, -42, 25, -38]);
    k.j('body'); k.p('a', 10, [-7, -52, 7, -52, 17, -36, 21, -8, 19, 22, 12, 44, 0, 55, -12, 44, -19, 22, -21, -8, -17, -36]);
    k.p('b', 11, [-7, -51, 0, -52, 0, 54, -11, 42, -17, 21, -19, -8, -15, -34]);
    for (const [y, w] of [[-32, 34], [-4, 42], [24, 36]]) k.b('c', 12, 0, y, w, 4);
    k.p('w', 13, [3, -44, 11, -34, 13, 8, 8, 6, 6, -32]);
    k.p('c', 13, [-8, 41, 8, 41, 0, 55]); k.d('g', 15, 0, 43, 3.6);
    k.j('gun'); k.B('d', 6, 27, 5, 13, 26); k.B('c', 8, 27, 5, 7, 18); for (const y of [-2, 12]) { k.B('d', 7, 37, y, 11, 5); k.B('g', 9, 42, y, 3, 4); }
    k.j('prop'); k.b('w', 14, 0, -54, 26, 3.4);
  }, en);
  rig('zeppelin', {
    joints: { fin: { at: [0, -30], z: 3 }, gun: { at: [20, 5], z: 6 }, prop: { at: [0, -54], z: 14 } },
    points: { g1: ['gun', 43, -2], g2: ['gun', 43, 12] },
    idle(p, t, e) { p('body', { s: sin(t * 2.2) * .018, ry: (e.lean || 0) * .25, r: sin(t * .9) * .03 }); p('prop', { sx: -.85 * abs(sin(t * 17)) }); p('fin', { sx: .07 * sin(t * 2.6) }); p('gun', { y: sin(t * 2.2 - 1) * 1.3 }); },
    // gun pods run out on their struts, then kick back in
    moves: { broad: mv(.65, { gun: { x: 8, s: .12 }, body: { sx: -.04 }, fin: { sx: .2 } }, { gun: { x: -5 }, body: { sx: .09 } }, ['gun'], 'g1+', C.orange, 6, { hold: .55, charge: ['g1+', 'g2+', 'g1-', 'g2-'].map(at => ({ at, color: C.orange, r: 6 })), live(p, t) { p('gun', { x: -4 * abs(sin(t * 20)) }); } }) }
  });
  FOES.zeppelin = { hp: 125, r: 24, v: 11, kids: ['zepwreck'], step(e, dt) { if (e.base === undefined) { e.base = clamp(e.x, 120, 360); e.y = -62; } e.x = e.base + sin(e.t * .45 + e.seed) * 34; e.y += (e.t < 3.5 ? 52 : e.t < 9 ? 12 : -30 - (e.t - 9) * 45) * dt; if (e.t > 9 && e.y < -80) e.gone = true; }, die(e, a) { const w = a.spawn('zepwreck', e.x, e.y); w.base = e.x; } };
  FIRE.zeppelin = function* (e, a) { yield 1.2; while (e.t < 8.5) { yield* a.move(e, 'broad'); for (let i = 0; i < 3; i++) { for (const s of [-1, 1]) for (const g of ['g1', 'g2']) { const q = a.from(e, g + (s > 0 ? '+' : '-')); a.shot(q.x, q.y, s > 0 ? -.12 : P + .12, 118 - i * 16, 'orb', C.orange, { w: s * .62 }); } a.sfx('boom0'); yield .2; } yield 1.6; } };
  // the hull going down, nose first: scenery only
  MODELS.zepwreck = MODELS.zeppelin;
  FOES.zepwreck = { hp: 1, r: 1, v: 0, ground: true, step(e, dt, a) { e.model = 'zeppelin'; e.alive = false; e.x += sin(e.t * 9) * 14 * dt; e.y += (20 + e.t * 110) * dt; e.rot = sin(e.t * 3) * .14 + e.t * .1; if (Math.random() < dt * 9) a.boom(e.x + (Math.random() - .5) * 34, e.y - Math.random() * 46, 0); if (e.t > 1.5) { a.boom(e.x, e.y + 20, 1); a.sfx('boom1'); e.gone = true; } } };

  // ---------- lancer: a sky knight that lines up and charges across ----------
  defModel('lancer', { a: '#2d3f86', b: '#1b2552', c: '#e23a6e', d: '#171a30', w: '#ffd76a', g: '#7ef6ff' }, k => {
    k.j('wing'); k.m('b', 3, [7, -6, 34, -28, 29, -13, 33, -10, 24, -3, 27, 3, 8, 8]); k.m('a', 4, [7, -5, 28, -21, 19, -3, 8, 4]);
    k.j('tail'); k.p('c', 5, [-4, -20, 4, -20, 7, -34, 0, -28, -7, -34]); k.p('g', 4, [-3, -26, 3, -26, 0, -40]);
    k.j('body'); k.p('a', 8, [-7, -20, 7, -20, 10, -2, 6, 18, 0, 26, -6, 18, -10, -2]); k.p('b', 9, [-5, -18, 5, -18, 4, -2, -4, -2]); k.p('w', 11, [-4, 14, 4, 14, 0, 26]);
    k.p('a', 12, [-10, -8, 10, -8, 8, 4, -8, 4]); k.D('w', 14, 9, -5, 4.5); k.d('a', 15, 0, 1, 6); k.p('g', 17, [-4, 2, 4, 2, 0, 6]); k.p('c', 18, [-2, -13, 2, -13, 1, 0, -1, 0]);
    k.j('lance'); k.p('w', 13, [9, -12, 13, -12, 13, 22, 11, 48, 9, 22]); k.p('c', 14, [6, 2, 16, 2, 13, 10, 9, 10]); k.p('c', 12, [13, -10, 27, -16, 21, -8, 27, -2, 13, -2]);
  }, en);
  rig('lancer', {
    joints: { wing: { at: [7, 0], z: 3 }, tail: { at: [0, -20], z: 5 }, lance: { at: [11, 0], z: 13, mirror: false } },
    points: { tip: ['lance', 11, 48] },
    idle(p, t, e) { const go = e.go ? 1 : 0; p('body', { y: sin(t * 4) * (1 - go) }); p('wing', { r: sin(t * 6) * .12 * (1 - go) - .55 * go, sx: -.15 * go }); p('tail', { sy: .25 * sin(t * 31) + go * 1.1, g: .5 + .5 * go }); p('lance', { y: sin(t * 3 + 1) * 1.5 + 4 * go, r: .07 * go }); },
    moves: { brace: mv(.9, { lance: { y: -13, x: 2 }, wing: { r: .42, s: .1 }, body: { y: -5 } }, { lance: { y: 6 }, wing: { r: -.5 }, body: { y: 3 } }, ['lance'], 'tip', C.yellow, 7, { rest: .6 }) }
  });
  FOES.lancer = { hp: 48, r: 15, v: 5, step(e, dt, a) {
    if (!e.from) { e.from = e.x0 < 238 ? -1 : e.x0 > 242 ? 1 : e.side; const far = abs(e.x0 - 240) > 120 ? 1 : 0; e.lane = clamp(a.p.y + e.from * 52 - far * 135, 190, 620); e.x = 240 + e.from * 285; e.y = e.lane - 90; e.rot = e.from * P / 2; e.clock = 0; }
    e.clock += dt; const s = e.from, hold = 240 + s * 208;
    if (e.clock < 1) { const q = 1 - (1 - e.clock) ** 3; e.x = 240 + s * 285 + (hold - 240 - s * 285) * q; e.y = e.lane - 90 * (1 - q); }
    else if (!e.marked) { e.marked = 1; a.mark({ shape: 'lane', x1: hold, y1: e.lane, x2: 240 - s * 250, y2: e.lane, w: 40, t: .9, hit: 0, fx: 'none' }); a.act(e, 'brace'); }
    else if (e.clock < 1.9) e.x = hold + s * 14 * min(1, (e.clock - 1) * 2);
    else { if (!e.go) { e.go = 1; e.spd = 260; a.sfx('swing'); a.shake(3); } e.spd = min(880, e.spd + 2600 * dt); e.x -= s * e.spd * dt; e.y = e.lane; a.burst(e.x + s * 30, e.y, 1, C.yellow, 40, 3); if (s > 0 ? e.x < -60 : e.x > W + 60) e.gone = true; }
  } };
  WAVES[6] = 'dart s10 3|dart v7 3|kite c1 4|kite l2 4|pod 1|dart s8 3|zeppelin c1 5|lancer l2 3.5|lancer l2 1.5|dart s10 3|kite l2 1|dart v7 3|mini mini_gunship|pod 1|zeppelin l2 2|dart s12 3|lancer l2 1|kite h2 4|zeppelin c1 1|lancer l4 4';
}

// ================= level 8, Dead Orbit: comet, scrapsat, hulk =================
{
  const P = Math.PI, { DOWN, C } = PAT, { en, mv, wrap } = PAT.fc, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;

  // ---------- comet: ice on a curved path ----------
  defModel('comet', { a: '#cfeeff', b: '#6fb4e8', c: '#ffffff', d: '#35538c', g: '#8ff6ff' }, k => {
    k.j('c3'); k.p('b', 2, [-4, -34, 4, -34, 0, -56]);
    k.j('c2'); k.p('b', 3, [-7, -21, 7, -21, 3, -37, -3, -37]); k.p('g', 4, [-2, -22, 2, -22, 0, -38]);
    k.j('c1'); k.p('b', 5, [-11, -5, 11, -5, 5, -24, -5, -24]); k.p('g', 6, [-4, -8, 4, -8, 0, -25]);
    k.j('rock'); k.p('d', 8, [-12, -6, -3, -13, 9, -10, 13, 2, 6, 13, -7, 12, -13, 4]); k.p('a', 11, [-10, -5, -2, -10, 8, -7, 10, 2, 4, 10, -6, 9, -10, 3]); k.p('c', 13, [-6, 1, 1, -4, 7, 3, 2, 8, -4, 7]); k.d('d', 14, -4, -4, 2.4);
  }, en);
  rig('comet', {
    joints: { c1: { at: [0, -5], z: 5 }, c2: { at: [0, -21], in: 'c1', z: 4 }, c3: { at: [0, -35], in: 'c2', z: 3 }, rock: { at: [0, 0], z: 12 } },
    idle(p, t, e) { const bend = e.bend || 0; p('rock', { r: t * 4 * (e.dir || 1) % (P * 2) }); for (let i = 1; i <= 3; i++) p('c' + i, { r: bend * .3 + sin(t * 13 - i * 1.7) * .09 * i, sy: .14 * sin(t * 17 - i * 2) }); p('c1', { g: .5 + .5 * sin(t * 21) }); }
  });
  FOES.comet = { hp: 13, r: 12, v: 2, step(e) {
    if (!e.dir) { e.dir = e.x0 < 240 ? 1 : -1; e.sx = e.x0; e.pull = 16 + Math.random() * 16; }
    const t = e.t, x = e.sx + e.dir * (14 * t + e.pull * t * t), y = -34 + 190 * t - 9 * t * t, vx = e.dir * (14 + 2 * e.pull * t), vy = 190 - 18 * t;
    e.x = x; e.y = y; const h = Math.atan2(vy, vx) - DOWN; e.rot = h; e.bend = e.dir * e.pull / 28; if (t > 6) e.gone = true;
  } };
  FIRE.comet = function* (e, a) { if (a.lv < 1) return; yield .7 + Math.random() * .5; a.shot(e.x, e.y, DOWN, 95, 'shard', C.cyan); };

  // ---------- scrapsat: a dead satellite, tumbling ----------
  defModel('scrapsat', { a: '#d5dbe8', b: '#2f57b8', c: '#ff8a2a', d: '#3a4160', w: '#8d9ab8', g: '#ff3d5a' }, k => {
    k.j('panel'); k.B('w', 5, 17, 0, 18, 3.5); k.m('b', 7, [24, -11, 52, -11, 52, 3, 46, 5, 50, 11, 24, 11]); for (const x of [31, 39, 46]) k.B('w', 9, x, -1, 1.8, 20); k.m('w', 9, [24, -1, 51, -1, 51, 1, 24, 1]); k.D('d', 10, 54, 0, 4.4); k.D('g', 12, 55, 0, 2.2);
    k.j('body'); k.p('d', 9, [-8, -15, 8, -15, 13, 0, 8, 15, -8, 15, -13, 0]); k.p('a', 12, [-6, -12, 6, -12, 10, 0, 6, 12, -6, 12, -10, 0]); k.p('c', 13, [-9, -2, 9, -4, 9, 2, -9, 4]); k.b('d', 6, 5, -20, 2, 13); k.d('g', 14, 6, -26, 2);
    k.j('dish'); k.d('w', 16, -2, 5, 9, 14, 6); k.d('a', 17, -2, 5, 5, 12, 3); k.b('d', 18, -2, 9, 2, 8); k.d('c', 19, -2, 13, 2.4);
  }, en);
  rig('scrapsat', {
    joints: { panel: { at: [11, 0], z: 6 }, dish: { at: [-2, 3], z: 14 } },
    points: { tip: ['panel', 57, 0] },
    idle(p, t, e) { p('dish', { r: sin(t * 1.3) * .7 }); p('panel+', { sx: .06 * sin(t * 2.3) - .06, r: sin(t * 1.7) * .05 }); p('panel-', { sx: .06 * sin(t * 2.3 + 2) - .06, r: sin(t * 1.7 + 1) * .05 }); },
    // the panels fold in, then snap out to full span and spray from the tips
    moves: { sweep: mv(.7, { panel: { sx: -.34, r: -.22 }, body: { s: .1 }, dish: { s: -.2 } }, { panel: { sx: .1 } }, ['panel'], 'tip+', C.pink, 6, { hold: 1.5, charge: [{ at: 'tip+', color: C.pink, r: 7 }, { at: 'tip-', color: C.pink, r: 7 }], sfx: 'servo' }) }
  });
  FOES.scrapsat = { hp: 62, r: 19, v: 7, step(e, dt) {
    if (e.base === undefined) { e.base = clamp(e.x, 100, 380); e.y = -55; e.spin = e.base < 240 ? 1 : -1; e.rot = e.seed; }
    const firing = e.acts.some(a => a.name === 'sweep' && a.t > a.wind); e.rot += e.spin * (firing ? 1.25 : .55) * dt;
    if (e.t < 9) { e.y += (e.ty + 20 - e.y) * 1.4 * dt; e.x = e.base + sin(e.t * .6) * 30; } else { e.y -= (40 + (e.t - 9) * 90) * dt; e.x += e.spin * 30 * dt; if (e.y < -70) e.gone = true; }
  } };
  FIRE.scrapsat = function* (e, a) { yield 1; while (e.t < 7.5) { yield* a.move(e, 'sweep'); for (let i = 0; i < 12; i++) { for (const n of ['tip-', 'tip+']) { const q = a.from(e, n); a.shot(q.x, q.y, Math.atan2(q.y - e.y, q.x - e.x), 112, 'orb', C.pink); } yield .125; } yield 1.1; } };

  // ---------- hulk: a one-armed repair robot, long dead ----------
  defModel('hulk', { a: '#e8823a', b: '#9c4a26', c: '#f2ead8', d: '#33304a', w: '#b9b6c8', g: '#66ffd9' }, k => {
    k.j('legs'); k.p('b', 3, [-14, -14, -6, -16, -9, -36, -15, -40, -19, -36]); k.p('c', 4, [-19, -36, -9, -36, -11, -44, -21, -42]); k.p('b', 3, [6, -16, 15, -14, 20, -28, 27, -34, 20, -37]); k.p('c', 4, [20, -34, 27, -34, 31, -41, 22, -43]);
    k.j('pack'); k.p('d', 6, [-22, -22, 20, -22, 22, -6, -24, -6]); k.D('w', 8, 12, -20, 5); k.b('c', 9, -14, -18, 8, 10);
    k.j('stump'); k.d('d', 9, -23, -3, 9); k.p('w', 8, [-28, -1, -24, 1, -31, 15, -34, 13]); k.p('w', 8, [-23, 2, -19, 2, -22, 19, -25, 18]); k.d('g', 10, -33, 15, 2.4); k.d('g', 10, -23, 20, 2);
    k.j('body'); k.p('b', 11, [-22, -14, 20, -16, 27, -2, 18, 14, -16, 16, -26, 2]); k.p('a', 13, [-18, -11, 17, -13, 22, -2, 15, 10, -13, 12, -21, 2]); k.p('c', 14, [-13, -7, -3, -8, -4, 3, -13, 3]); k.p('d', 15, [4, -8, 14, -9, 13, -5, 5, -4]); k.p('d', 15, [5, -1, 15, -2, 14, 2, 6, 3]);
    k.j('head'); k.d('c', 17, -2, 13, 11); k.d('d', 19, -2, 15, 8, 12, 6.5); k.p('g', 21, [-8, 13, 2, 12, 4, 17, -5, 19]); k.p('d', 22, [-3, 11, 1, 17, -1, 18, -5, 13]);
    k.j('arm'); k.d('a', 16, 23, -4, 10); k.p('b', 12, [20, -2, 31, -4, 38, 17, 29, 20]); k.d('w', 14, 34, 18, 6);
    k.j('fore'); k.p('a', 15, [28, 17, 40, 16, 42, 33, 30, 35]); k.b('c', 16, 35, 29, 14, 6); k.p('d', 14, [28, 34, 23, 43, 29, 48, 32, 37]); k.p('d', 14, [42, 33, 48, 42, 42, 48, 38, 37]);
    k.j('ball'); k.p('d', 17, [29, 38, 36, 34, 45, 39, 44, 48, 35, 52, 27, 46]); k.p('w', 18, [31, 39, 38, 37, 36, 45]); k.p('b', 18, [37, 45, 44, 41, 42, 48]);
  }, en);
  rig('hulk', {
    joints: { legs: { at: [0, -14], z: 3, mirror: false }, pack: { at: [0, -12], z: 6, mirror: false }, stump: { at: [-21, -3], z: 9 }, head: { at: [-2, 6], z: 20 }, arm: { at: [22, -3], z: 14 }, fore: { at: [34, 18], in: 'arm', z: 15 }, ball: { at: [35, 43], in: 'fore', z: 18 } },
    points: { hand: ['ball', 36, 43] },
    idle(p, t, e) {
      p('body', { s: sin(t * 1.4) * .015, ry: (e.lean || 0) * .2 }); p('legs', { r: sin(t * 1.1) * .13, y: sin(t * 1.1 - 1) * 1.5 }); p('head', { r: (e.lx || 0) * .25 + (sin(t * 7) > .96 ? .2 : 0), y: sin(t * 1.4 - 1) * 1.2, g: sin(t * 23) > .9 ? 0 : .5 });
      p('arm', { r: sin(t * 1.3) * .08 }); p('fore', { r: sin(t * 1.3 - 1) * .1 }); p('stump', { r: sin(t * 3.3) * .16 + (sin(t * 11) > .9 ? .22 : 0) }); p('pack', { r: sin(t * .8) * .04 });
      if (e.empty) p('ball', { s: -1 + min(1, max(0, (e.t - e.empty - .7) * 1.4)) });
    },
    // hauls the arm back over the shoulder, the whole body twisting after it, and lets fly
    moves: { heave: { wind: .8, hit: .12, hold: .1, rest: .7, sfx: 'servo', hitSfx: 'swing', w: { arm: { r: -2.2 }, fore: { r: -.9 }, body: { r: -.42, y: -5 }, head: { r: .25 }, legs: { r: .3 }, ball: { s: .35, g: 1 } }, s: { arm: { r: .75 }, fore: { r: .35 }, body: { r: .4, y: 6 }, legs: { r: -.35 } }, lit: ['ball'], charge: [{ at: 'hand', color: '#ff6a13', r: 9 }] } }
  });
  FOES.hulk = { hp: 115, r: 26, v: 11, step(e, dt) {
    if (e.base === undefined) { e.base = clamp(e.x, 110, 370); e.y = -55; }
    // drifts, then drags itself along in heaves
    const surge = max(0, sin(e.t * 2)) ** 2; e.y += (e.t < 3 ? 34 + 40 * surge : e.t < 9 ? 5 + 9 * surge : -28 - (e.t - 9) * 40) * dt; e.x = e.base + sin(e.t * .5 + e.seed) * 40; e.rot = sin(e.t * .7 + e.seed) * .14; if (e.t > 9 && e.y < -70) e.gone = true;
  } };
  FIRE.hulk = function* (e, a) { yield 1.5; while (e.t < 8.5) { yield* a.move(e, 'heave'); const q = a.from(e, 'hand'); e.empty = e.t; a.shot(q.x, q.y, a.aim(q), 88, 'big', C.orange, { boom: { t: 1.7, n: 12, v: 105, type: 'shard', color: C.yellow } }); yield 2.2; } };
  WAVES[7] = 'comet s8 3|comet v7 3|scrapsat h1 5|comet s10 2|comet v5 3|pod 1|hulk c1 5|scrapsat h2 4|spinner h1 4|comet s10 3|hulk l2 1|comet s8 4|mini mini_eye|pod 1|spinner h2 2|comet s10 3|scrapsat h3 4|hulk c1 1|spinner h2 5';
}

// ================= level 9, The Hive: grub, ant, egg and larva, guard, broodmother =================
{
  const P = Math.PI, { DOWN, C } = PAT, { en, mv, wrap } = PAT.fc, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;

  // ---------- grub: a fat crawler that comes in from the side ----------
  const GRUB = { a: '#f1dfae', b: '#c99a5e', c: '#8d3b66', d: '#2c1330', w: '#fff6dc', g: '#b6ff6a' };
  defModel('grub', GRUB, k => {
    k.j('mand'); k.m('d', 7, [5, 9, 13, 11, 14, 19, 8, 25, 2, 23, 8, 19, 7, 15]);
    k.j('body'); k.d('b', 9, 0, -2, 14, 14, 13); k.d('a', 12, 0, -3, 11, 12, 10); k.p('c', 13, [-9, -11, 0, -15, 9, -11, 6, -5, 0, -8, -6, -5]);
    k.D('d', 14, 5.5, 4, 4.2); k.D('g', 16, 5.5, 4.5, 2.4); k.p('d', 15, [-3, 9, 3, 9, 0, 13]);
  }, en);
  defModel('grubseg', GRUB, k => {
    k.j('foot'); k.m('d', 4, [9, -3, 17, -1, 18, 5, 14, 6, 13, 2, 9, 3]);
    k.j('body'); k.d('b', 8, 0, 0, 13, 14, 11.5); k.d('a', 11, 0, -1.5, 10, 12, 8.5); k.p('c', 12, [-11, 1, -4, 4, 4, 4, 11, 1, 8, 6, 0, 8, -8, 6]); k.d('w', 13, -3, -4, 2.4);
    k.j('sac'); k.d('g', 14, 0, -1, 3.4);
  }, en);
  rig('grub', {
    joints: { mand: { at: [6, 10], z: 7 } }, points: { mouth: ['body', 0, 17] },
    idle(p, t, e) { const bite = max(0, sin(t * 5)); p('mand', { r: -.2 + .3 * bite }); p('body', { sx: .06 * sin(t * 6), sy: -.07 * sin(t * 6) }); },
    moves: { spit: mv(.45, { mand: { r: -.65, y: 2 }, body: { y: -4, sy: -.14, sx: .12 } }, { mand: { r: .3 }, body: { y: 4, sy: .14 } }, ['mand'], 'mouth', C.green, 7) }
  });
  rig('grubseg', {
    joints: { foot: { at: [9, 0], z: 4 }, sac: { at: [0, -1], z: 14 } },
    idle(p, t, e) { const w = t * 6 - (e.idx || 0) * 1.1; p('body', { sx: .12 * sin(w), sy: -.11 * sin(w) }); p('foot', { r: sin(w) * .45, y: sin(w + 1) * 2 }); p('sac', { s: .25 * sin(w - 1), g: .4 + .4 * sin(w) }); }
  });
  // in from one edge, down a row, back out: the whole chain walks the same road
  const crawl = (e, t) => { const s = e.side; return [240 + s * 262 * cos(t * .56), 62 + t * 19 + sin(t * 2.3) * 24]; };
  const grubStep = e => { const [x, y] = crawl(e, e.t), [x2, y2] = crawl(e, e.t + .05); e.x = x; e.y = y; e.rot = Math.atan2(y2 - y, x2 - x) - DOWN; if (e.t > 11.3) e.gone = true; };
  FOES.grub = { chain: 'grubseg', hp: 70, r: 15, v: 8, step: grubStep };
  FOES.grubseg = { hp: 26, r: 12, v: 1, step: grubStep };
  FIRE.grub = function* (e, a) { yield 1.1; while (true) { yield* a.move(e, 'spit'); a.fan(a.from(e, 'mouth'), 5, 1, 128, 'orb', C.green); yield 1.8; } };
  FIRE.grubseg = function* (e, a) { yield 2.2 + e.idx * .45; while (true) { a.fan(e, 1, 0, 105, 'orb', C.yellow); yield 4; } };

  // ---------- ant: marches in column; hurt one and the rest run ----------
  defModel('ant', { a: '#e2492f', b: '#8c2130', c: '#ffb23a', d: '#22101f', w: '#fff0d0', g: '#b6ff6a' }, k => {
    for (const [i, y, dx, dy] of [[1, 0, 15, 7], [2, -4, 17, -1], [3, -8, 15, -12]]) { k.j('leg' + i); k.m('d', 4, [3, y - 1, 10, y + dy * .2 - 4, dx, y + dy, dx - 3, y + dy - 1, 9, y + dy * .2 - 1, 3, y + 2]); }
    k.j('mand'); k.m('w', 7, [3, 11, 10, 13, 9, 21, 2, 22, 5, 18]);
    k.j('gaster'); k.d('b', 8, 0, -15, 8, 14, 10); k.d('a', 11, 0, -16, 5.5, 12, 7.5); k.b('c', 12, 0, -14, 11, 2);
    k.j('body'); k.d('b', 9, 0, -3, 4.6, 10, 6); k.d('a', 11, 0, 7, 7.5, 12, 6.5); k.D('g', 13, 4, 8, 2); k.m('d', 10, [2, 11, 9, 17, 11, 25, 9.4, 25, 7.5, 19, 1, 14]);
  }, en);
  rig('ant', {
    joints: { leg1: { at: [3, 0], z: 4 }, leg2: { at: [3, -3], z: 4 }, leg3: { at: [3, -7], z: 4 }, mand: { at: [3, 12], z: 7 }, gaster: { at: [0, -7], z: 9 } },
    points: { mouth: ['body', 0, 17] },
    // tripod gait, faster when alarmed
    idle(p, t, e) { const w = (e.walk !== undefined ? e.walk : t) * 15; for (let i = 1; i <= 3; i++) { p('leg' + i + '+', { r: sin(w + i * P) * .36 }); p('leg' + i + '-', { r: sin(w + i * P + P) * .36 }); } p('gaster', { r: sin(w * .5) * .16, g: e.mad ? .4 + .4 * sin(t * 30) : 0 }); p('mand', { r: e.mad ? -.35 + sin(t * 25) * .3 : -.08 + sin(t * 4) * .15 }); p('body', { r: sin(w * .5 + 1) * .06 }); },
    moves: { spit: mv(.4, { mand: { r: -.6 }, gaster: { s: .35, y: 2 }, body: { y: -3 } }, { mand: { r: .25 }, body: { y: 3 } }, ['mand'], 'mouth', C.green, 5) }
  });
  let alarm = -99, colX = 240, colT = -99;
  FOES.ant = { hp: 17, r: 12, v: 2, ground: true, step(e, dt, a) {
    if (e.walk === undefined) { if (a.t - colT > 2.5 || a.t < colT) { colX = colX < 240 ? 270 + Math.random() * 130 : 80 + Math.random() * 130; colT = a.t; } e.col = colX; e.walk = e.seed; e.y = -28; }
    e.mad = a.t >= alarm && a.t - alarm < 5; const sp = e.mad ? 2.1 : 1; e.walk += dt * sp; e.y += 62 * sp * dt;
    const at = y => e.col + sin(y * .019) * 34; e.x = at(e.y); e.rot = -Math.atan((at(e.y + 8) - e.x) / 8);
  }, die(e, a) { alarm = a.t; a.burst(e.x, e.y, 6, '#b6ff6a', 90, 4); } };
  FIRE.ant = function* (e, a) { yield 1 + Math.random() * 1.4; while (true) { yield* a.move(e, 'spit'); a.fan(a.from(e, 'mouth'), e.mad ? 3 : 1, .5, 135, 'needle', C.green); yield e.mad ? 1.4 : 3.2; } };

  // ---------- egg and larva ----------
  const BROOD = { a: '#f7ecd2', b: '#b56f8e', c: '#ffc9b8', d: '#3a1c34', w: '#ffffff', g: '#b6ff6a' };
  defModel('egg', BROOD, k => {
    k.j('glue'); k.s('b', 2, 0, 3, 21, 12, 7, .2); k.D('b', 3, 14, 13, 4);
    k.j('core'); k.d('d', 5, 0, 0, 10, 12, 13); k.d('g', 7, 0, 1, 7, 10, 9);
    k.j('shell'); k.m('a', 10, [0, -17, 7, -14, 12, -6, 12, 5, 8, 12, 0, 15, 2, 8, -.5, 4, 3, -1, -.5, -6, 2, -11]); k.m('w', 11, [3, -13, 7, -10, 8, -5, 5, -8]); k.m('b', 11, [5, 5, 9, 2, 8, 8, 4, 10]);
  }, en);
  defModel('larva', BROOD, k => {
    k.j('tail2'); k.d('b', 5, 0, -13, 4, 10, 5);
    k.j('tail1'); k.d('c', 7, 0, -6, 6, 10, 5.5);
    k.j('body'); k.d('a', 10, 0, 2, 7.5, 12, 7); k.D('d', 12, 3.4, 4, 2.2); k.D('g', 13, 3.4, 4.4, 1.2); k.m('d', 9, [2, 7, 6, 9, 5, 14, 1, 10]);
  }, en);
  rig('egg', {
    joints: { glue: { at: [0, 3], z: 2 }, core: { at: [0, 0], z: 6 }, shell: { at: [1, 12], z: 10, mirror: true } },
    idle(p, t, e) { const k = e.crack ? min(1, (e.t - e.crack) / .7) : 0, q = max(0, sin(t * (4 + k * 14))) ** 2; p('core', { s: .1 * q + k * .2, g: .2 + .5 * q + k }); p('shell', { r: .03 * q + k * .5, x: k * 3 }); p('body', { x: sin(t * 53) * 2 * k, sx: .04 * q, sy: -.04 * q }); }
  });
  rig('larva', {
    joints: { tail1: { at: [0, -2], z: 7 }, tail2: { at: [0, -10], in: 'tail1', z: 5 } },
    idle(p, t, e) { p('tail1', { r: sin(t * 15) * .45 }); p('tail2', { r: sin(t * 15 - 1.6) * .65 }); p('body', { sy: .08 * sin(t * 30) }); }
  });
  FOES.egg = { hp: 32, r: 14, v: 3, ground: true, kids: ['larva'], step(e, dt, a) {
    e.y += 40 * dt;
    if (!e.crack && e.y > 20 && e.y < 520 && (e.t > 4 || Math.hypot(a.p.x - e.x, a.p.y - e.y) < 160)) { e.crack = e.t; a.sfx('servo'); }
    if (e.crack && e.t - e.crack > .7) { e.gone = true; a.burst(e.x, e.y, 14, '#f7ecd2', 160, 5); a.boom(e.x, e.y, 0); for (const s of [-1, 1]) { const l = a.spawn('larva', e.x + s * 8, e.y); l.side = s; } }
  } };
  FOES.larva = { hp: 9, r: 9, v: 1, step(e, dt, a) {
    if (e.ang === undefined) e.ang = e.side > 0 ? .2 : P - .2;
    const t = e.t; if (t < 2.6) e.ang += clamp(wrap(a.aim(e) - e.ang), -2.6 * dt, 2.6 * dt) * (t > .25 ? 1 : 0);
    const sp = t < .45 ? 75 : min(185, 75 + (t - .45) * 110), g = e.ang + sin(t * 9 + e.seed) * .3; e.x += cos(g) * sp * dt; e.y += sin(g) * sp * dt; e.rot = g - DOWN; if (e.y < -40 || t > 7) e.gone = true;
  } };

  // ---------- guard: a heavy hornet behind its own forearms ----------
  defModel('guard', { a: '#ffc22e', b: '#c77714', c: '#fff0b0', d: '#27142a', w: '#e9e4ff', g: '#ff4a5c' }, k => {
    k.j('wing'); k.m('w', 3, [6, -12, 30, -30, 37, -26, 25, -12, 8, -6]); k.m('w', 2.5, [8, -6, 33, -9, 31, -3, 10, -2]);
    k.j('abd'); k.p('d', 5, [-10, -15, 10, -15, 13, -24, 8, -34, 0, -42, -8, -34, -13, -24]); k.b('a', 7, 0, -21, 23, 5); k.b('a', 7, 0, -30, 16, 4.6); k.p('w', 6, [-2.4, -38, 2.4, -38, 0, -49]);
    k.j('body'); k.p('d', 10, [-12, -16, 12, -16, 15, -2, 8, 8, -8, 8, -15, -2]); k.p('a', 12, [-9, -13, 9, -13, 10, -4, 0, 3, -10, -4]); k.d('a', 14, 0, 10, 9, 12, 8); k.D('g', 16, 4.6, 12, 2.8); k.m('d', 15, [2, 3, 8, -1, 12, 1, 6, 4]);
    k.j('shield'); k.m('d', 13, [9, -6, 17, -8, 20, 4, 14, 8]); k.m('b', 17, [13, -1, 26, 1, 27, 14, 18, 30, 11, 22, 10, 7]); k.m('a', 19, [15, 3, 23, 4, 23, 13, 18, 23, 13, 17, 13, 7]); k.m('d', 20, [15, 9, 23, 10, 22, 13, 15, 12]); k.m('c', 20, [17, 22, 20, 24, 18, 30]);
  }, en);
  rig('guard', {
    joints: { wing: { at: [7, -10], z: 3 }, abd: { at: [0, -15], z: 7 }, shield: { at: [13, -4], z: 18 } },
    points: { mouth: ['body', 0, 20] },
    // closed: the two plates meet in front of the face
    idle(p, t, e) { const f = sin(t * 41 + (e.seed || 0)); p('wing', { r: f * .28, sx: -.14 * abs(f) }); p('abd', { r: sin(t * 2.4) * .1, sy: .05 * sin(t * 5) }); p('shield', { x: -10, r: .12 + sin(t * 3) * .02 }); p('body', { y: sin(t * 3.4) * 1.6 }); },
    moves: { open: { wind: .6, hit: .1, hold: .75, rest: .35, sfx: 'servo', hitSfx: 'punch', w: { shield: { x: 1, r: .14, s: -.06 }, body: { y: -5 }, abd: { sy: -.14, y: 3 } }, s: { shield: { x: 16, r: -.6 }, body: { y: 3 }, abd: { r: 0, sy: .1 } }, lit: ['abd'], charge: [{ at: 'mouth', color: '#ffb700', r: 9 }] } }
  });
  FOES.guard = { hp: 68, r: 20, v: 7, step(e, dt) {
    if (e.base === undefined) { e.base = clamp(e.x, 80, 400); e.gy = e.ty; e.y = -55; }
    const busy = e.acts.length; if (e.t < 9) { e.x += (e.base + sin(e.t * 1.1) * (busy ? 4 : 26) - e.x) * 2 * dt; e.y += (e.gy + 15 - e.y) * 2.2 * dt; e.rot += (clamp(-Math.atan2(e.lx, max(.3, e.ly)), -.8, .8) - e.rot) * min(1, 4 * dt); } else { e.y -= 180 * dt; if (e.y < -60) e.gone = true; }
  } };
  FIRE.guard = function* (e, a) { yield 1.1; while (e.t < 8) { yield* a.move(e, 'open'); for (let i = 0; i < 3; i++) { a.fan(a.from(e, 'mouth'), 5 - (i % 2), .85, 140 + i * 8, 'shard', C.pink); yield .24; } yield 1.5; } };

  // ================= the broodmother =================
  defModel('mini_nurse', { a: '#d9a0c8', b: '#8c4478', c: '#f6d8ee', d: '#2e1232', w: '#efe0b8', g: '#b6ff6a' }, k => {
    for (const [i, y, dx, dy] of [[1, 24, 58, 40], [2, 10, 62, 8], [3, -6, 60, -22]]) { k.j('leg' + i); k.m('d', 5, [18, y - 5, 40, y - 14 + i * 2, dx, y + dy - 10, dx - 2, y + dy + 4, dx - 8, y + dy - 10, 39, y - 5, 19, y + 4]); k.m('w', 6, [40, y - 15 + i * 2, 45, y - 12 + i * 2, 41, y - 7 + i * 2]); }
    k.j('abd'); k.d('b', 9, 0, -20, 36, 20, 34); k.d('a', 13, 0, -21, 30, 18, 28); k.p('b', 14, [-24, -32, 0, -26, 24, -32, 22, -27, 0, -20, -22, -27]); k.p('b', 14, [-28, -16, 0, -9, 28, -16, 27, -11, 0, -3, -27, -11]); k.d('c', 15, -11, -40, 7, 10, 4);
    k.j('sacs'); for (const [x, y, r] of [[13, -38, 6], [-18, -24, 5], [8, -17, 7.5], [21, -4, 4.5], [-10, -2, 6]]) { k.d('d', 16, x, y, r + 1.5); k.d('g', 18, x, y, r - 1); }
    k.j('ovi'); k.p('b', 8, [-10, -50, 10, -50, 6, -64, 0, -68, -6, -64]); k.d('g', 10, 0, -62, 3.4);
    k.j('mand'); k.m('w', 11, [6, 38, 15, 40, 14, 52, 5, 57, 9, 49, 5, 44]);
    k.j('head'); k.p('d', 15, [-19, 12, 19, 12, 22, 25, 11, 40, -11, 40, -22, 25]); k.p('a', 17, [-13, 14, 13, 14, 15, 24, 0, 30, -15, 24]); k.D('g', 19, 10, 31, 4.2); k.D('g', 19, 15, 23, 2.6); k.p('b', 19, [-5, 15, 5, 15, 3, 24, -3, 24]);
  }, { group: 'enemies' });
  const squat = { leg1: { r: -.22 }, leg2: { r: -.1 }, leg3: { r: .2 } }, splay = { leg1: { r: .2 }, leg2: { r: .12 }, leg3: { r: -.2 } };
  rig('mini_nurse', {
    joints: { leg1: { at: [18, 24], z: 5 }, leg2: { at: [20, 10], z: 5 }, leg3: { at: [18, -5], z: 5 }, abd: { at: [0, 8], z: 12 }, sacs: { at: [0, -20], in: 'abd', z: 18 }, ovi: { at: [0, -50], in: 'abd', z: 8 }, mand: { at: [8, 39], z: 11 }, head: { at: [0, 16], z: 17 } },
    hits: [[0, -22, 33], [0, 27, 20]],
    points: { mouth: ['head', 0, 44], vent: ['ovi', 0, -66] },
    idle(p, t, e) {
      const q = sin(t * 3.2), run = min(1, abs(e.vx || 0) / 80), w = t * (4 + run * 8);
      p('abd', { sx: .05 * q, sy: -.055 * q, r: sin(t * 1.1) * .04 }); p('sacs', { s: .07 * sin(t * 6.4 - 1), g: .3 + .35 * sin(t * 3.2) }); p('ovi', { r: sin(t * 2.3) * .15 });
      for (let i = 1; i <= 3; i++) { p('leg' + i + '+', { r: sin(w - i * 2) * (.07 + run * .12) }); p('leg' + i + '-', { r: sin(w - i * 2 + P) * (.07 + run * .12) }); }
      p('head', { r: (e.lx || 0) * .12, y: sin(t * 3.2 - 1) * 1.2 }); p('mand', { r: -.1 + max(0, sin(t * 4)) * .3 });
    },
    moves: {
      intro: { wind: 1.1, hit: .14, hold: .2, rest: .6, w: { ...splay, abd: { s: -.12 }, head: { y: -8 }, mand: { r: -.5 } }, s: { ...squat, abd: { s: .14 }, head: { y: 6 }, mand: { r: .2 } }, lit: ['sacs'], sfx: 'servo', hitSfx: 'roar', shake: 6 },
      // rears up and the abdomen swells in three pumps
      lay: { wind: .7, hit: .1, hold: 1.2, rest: .45, w: { ...squat, abd: { sy: .2, sx: -.08, y: -6 }, ovi: { s: .5 }, head: { y: -4 } }, s: { abd: { sy: -.16, sx: .14 }, ovi: { s: .9, y: -5 } }, lit: ['ovi', 'sacs'], charge: [{ at: 'vent', color: '#b6ff6a', r: 12 }], sfx: 'charge', live(p, t) { p('abd', { sy: sin(t * 16) * .1, sx: -sin(t * 16) * .06 }); } },
      // the sacs swell until they burst outward
      spray: { wind: .85, hit: .1, hold: .9, rest: .5, w: { ...splay, sacs: { s: .5 }, abd: { s: .1 }, head: { y: -6 } }, s: { sacs: { s: -.18 }, abd: { s: -.1 }, head: { y: 5 } }, lit: ['sacs', 'abd'], charge: [{ at: 'vent', color: '#22c55e', r: 14 }], sfx: 'charge', hitSfx: 'punch', shake: 6, live(p, t) { p('sacs', { s: .15 * sin(t * 33) }); } },
      spit: { wind: .55, hit: .08, hold: .7, rest: .35, w: { head: { y: -9 }, mand: { r: -.8 }, abd: { s: .07 } }, s: { head: { y: 8 }, mand: { r: .3 }, abd: { s: -.05 } }, lit: ['mand'], charge: [{ at: 'mouth', color: '#ffb700', r: 10 }], sfx: 'charge', live(p, t) { p('head', { x: sin(t * 40) * 1.5 }); } }
    }
  });
  FOES.mini_nurse = { hp: 750, r: 40, v: 60, mini: true, name: 'Broodmother', kids: ['egg', 'larva'] };
  MINIS.mini_nurse = function* (e, a) {
    yield* a.move(e, 'intro'); yield .3;
    let n = 0; while (true) {
      yield* a.move(e, 'spit'); for (let i = 0; i < 5; i++) { a.fan(a.from(e, 'mouth'), 4 + (i % 2), 1.3, 135, 'orb', C.yellow); yield .15; } yield .5;
      a.go(e, 120 + Math.random() * 240, 140);
      // acid pools: one under you, two beside, always a way between
      const px = a.px(), py = clamp(a.p.y, 380, 640), pools = [[px, py], [clamp(px - 165, 50, 430), py - 80], [clamp(px + 165, 50, 430), py - 80]];
      for (const [x, y] of pools) a.mark({ x, y, r: 54, t: 1.15, hit: .45, fx: 'none', then: () => { a.burst(x, y, 24, '#b6ff6a', 150, 6); a.ring({ x, y }, 7, 68, 'orb', C.green, Math.random()); a.sfx('boom0'); } });
      yield .2; yield* a.move(e, 'spray'); yield .9;
      yield* a.move(e, 'lay');
      for (const s of n++ % 2 ? [-1, 1] : [1, -1]) if (a.count('egg') < 4) { const q = a.from(e, 'vent'); a.spawn('egg', clamp(q.x + s * 75, 40, 440), q.y + 40); a.burst(q.x + s * 75, q.y + 40, 10, '#b6ff6a', 90, 4); yield .45; }
      a.ring(e, 16, 95, 'ring', C.pink, n * .3); yield .9;
    }
  };
  WAVES[8] = 'ant c6 4|ant c6 1|ant c6 3|egg l3 4|pod 1|grub c7 5|guard h2 5|egg s4 2|ant c8 3|guard h2 3.5|grub c8 4|mini mini_nurse|pod 1|egg l4 2|guard h3 4|ant c8 1|grub c7 3|guard h1 1|egg s5 4|grub c9 4';
}

// ================= level 10, Render Core: the boss's own tools =================
{
  const P = Math.PI, { DOWN, C } = PAT, { en, mv } = PAT.fc, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;

  // ---------- cursor: selects a piece of the field and deletes it ----------
  defModel('cursor', { a: '#ffffff', b: '#aeb9e8', c: '#ff4fd8', d: '#0c0e22', w: '#ffffff', g: '#4ff0ff' }, k => {
    k.j('arrow'); k.p('d', 7, [-18, -27, 21, 9, 6, 11, 15, 28, 2, 34, -7, 16, -18, 27]); k.p('a', 11, [-14, -18, 12, 7, 0, 8, 9, 27, 4, 29, -5, 10, -14, 19]); k.p('b', 12, [-14, -18, -9, -8, -9, 13, -14, 19]);
    k.j('spark'); for (const [x, y] of [[-25, -34], [-10, -36], [-27, -19]]) k.p('g', 13, [x - 2, y - 5, x + 2, y - 5, x + 2, y + 5, x - 2, y + 5]);
    k.j('box'); k.b('d', 14, 19, -16, 17, 17); k.b('c', 15, 19, -16, 12, 12); k.b('a', 16, 19, -16, 8, 2.6); k.b('a', 16, 19, -16, 2.6, 8);
  }, en);
  rig('cursor', {
    joints: { arrow: { at: [-14, -18], z: 9 }, spark: { at: [-14, -18], z: 13 }, box: { at: [19, -16], z: 15 } },
    idle(p, t, e) { p('body', { y: sin(t * 4) * 1.5 }); p('arrow', { r: sin(t * 2.2) * .07 }); p('spark', { s: .3 * max(0, sin(t * 7)) - .15, g: .5 + .5 * sin(t * 14) }); p('box', { r: (t * 1.8) % (P * 2), g: e.acts.length ? 1 : 0 }); },
    // presses down: the click
    moves: { drag: { wind: 1.15, hit: .1, hold: .1, rest: .35, sfx: 'servo', hitSfx: 'zap', w: { arrow: { s: -.2 }, spark: { s: .6, g: 1 }, box: { s: .45 } }, s: { arrow: { s: .18 }, spark: { s: 1 } }, lit: ['spark', 'box'] } }
  });
  const ez = k => k * k * (3 - 2 * k);
  // hot spot of the arrow, from the entity origin
  const TIP = [-14, -19];
  FOES.cursor = { hp: 72, r: 17, v: 7, step(e, dt) {
    if (e.gx === undefined) { e.gx = clamp(e.x, 90, 390); e.gy = 130 + (e.seed % 1) * 60; e.y = -40; }
    if (e.drag) { const d = e.drag, t = (d.t += dt), a = ez(min(1, t / .3)), b = ez(clamp((t - .35) / .7)); e.x = lerp(lerp(d.fx, d.x1, a), d.x2, b) - TIP[0]; e.y = lerp(lerp(d.fy, d.y1, a), d.y2, b) - TIP[1]; if (t > 1.35) { e.drag = null; e.gx = clamp(e.x, 90, 390); } return; }
    if (e.t < 9) { e.x += (e.gx - e.x) * min(1, 5 * dt); e.y += (e.gy - e.y) * min(1, 5 * dt); } else { e.y -= (60 + (e.t - 9) * 260) * dt; if (e.y < -60) e.gone = true; }
  } };
  FIRE.cursor = function* (e, a) { yield .9; while (e.t < 7.5) {
    const px = a.px(), x1 = clamp(px - 125 + (Math.random() - .5) * 90, 0, W - 250), x2 = x1 + 250, y = clamp(a.p.y, 230, 630);
    a.mark({ shape: 'lane', x1, y1: y, x2, y2: y, w: 92, t: 1.15, hit: .18, fx: 'none', then: () => { for (let i = 0; i < 6; i++) a.burst(x1 + 22 + i * 41, y, 5, i % 2 ? C.cyan : C.pink, 130, 5); a.sfx('zap'); a.shake(4); } });
    e.drag = { t: 0, fx: e.x + TIP[0], fy: e.y + TIP[1], x1, y1: y - 46, x2, y2: y + 46 }; yield* a.move(e, 'drag'); yield .5;
    a.ring(e, 9, 105, 'shard', C.cyan, Math.random()); yield 1.6; } };

  // ---------- voxel: a block with no texture, never where you left it ----------
  defModel('voxel', { a: '#ff3df0', b: '#8e1f9e', c: '#ffb0fa', d: '#12071c', w: '#ffffff', g: '#4ff0ff' }, k => {
    k.j('top'); k.p('d', 6, [-19, -10, -9, -21, 21, -21, 11, -10]); k.p('a', 8, [-17, -11, -8, -20, 3, -20, -4, -11]); k.p('c', 8, [6, -11, 13, -20, 19, -20, 11, -11]);
    k.j('side'); k.p('b', 7, [12, -10, 22, -21, 22, 10, 12, 20]);
    k.j('hi'); k.b('d', 10, -4, -2.5, 32, 15); k.b('a', 12, -11.5, -2.5, 15, 13); k.b('b', 12, 4, -2.5, 14, 13);
    k.j('lo'); k.b('d', 9, -4, 12.5, 32, 15); k.b('b', 11, -11.5, 12.5, 15, 13); k.b('a', 11, 4, 12.5, 14, 13);
    k.j('eye'); k.b('d', 15, -4, 5, 9, 9); k.b('g', 17, -4, 5, 5, 5);
  }, en);
  defModel('voxghost', { a: '#4ff0ff', g: '#4ff0ff' }, k => { for (const s of [-1, 1]) { for (const t of [-1, 1]) { k.b('g', 2, s * 17, t * 21, 12, 2.6); k.b('g', 2, s * 22, t * 16, 2.6, 12); } } k.b('g', 2, 0, 0, 10, 2); k.b('g', 2, 0, 0, 2, 10); }, en);
  rig('voxel', {
    joints: { top: { at: [0, -12], z: 8 }, side: { at: [12, 0], z: 7 }, hi: { at: [-4, -2], z: 11 }, lo: { at: [-4, 12], z: 10 }, eye: { at: [-4, 5], z: 16 } },
    // slices slip sideways in little stutters
    idle(p, t, e) { const j = Math.floor(t * 9), h = sin(j * 91.7), bad = h > .55 || e.tear ? 1 : 0; p('body', { y: sin(t * 2.4) * 2 }); p('hi', { x: bad * h * 6 }); p('lo', { x: -bad * sin(j * 37.3) * 6 }); p('top', { x: bad * sin(j * 13.1) * 4, y: -1.5 * max(0, sin(t * 3)) }); p('side', { sx: .12 * sin(t * 3) }); p('eye', { x: (e.lx || 0) * 2.5, y: (e.ly || 0) * 2.5, g: .5 + .5 * sin(t * 8) }); if (e.tear) { p('body', { x: sin(t * 93) * 3, sy: .18 * sin(t * 71) }); p('top', { y: -5 }); p('lo', { y: 4 }); } },
    moves: {}
  });
  MODELS.voxghost.parts.forEach(q => q.t = 1);
  FOES.voxghost = { hp: 1, r: 1, v: 0, ground: true, step(e) { e.alive = false; e.rot = e.t * 1.2 % (P / 2) - P / 4; if (e.t > .8) e.gone = true; } };
  FOES.voxel = { hp: 55, r: 18, v: 6, kids: ['voxghost'], step(e, dt, a) {
    if (e.hops === undefined) { e.hops = 0; e.gy = min(e.ty + 20, 200); e.y = -40; e.wait = 1.1; }
    if (e.hops === 0 && e.t < .8) { e.y += (e.gy - e.y) * min(1, 5 * dt); return; }
    e.wait -= dt;
    if (!e.to && e.wait <= 0) { e.to = e.hops >= 3 ? [e.x, -70] : [clamp(a.px() + (e.hops % 2 ? -1 : 1) * (70 + Math.random() * 110), 40, 440), 100 + Math.random() * 260]; e.tear = 1; e.wait = .8; if (e.to[1] > 0) a.spawn('voxghost', ...e.to); a.sfx('phase'); }
    else if (e.to && e.wait <= 0) { a.burst(e.x, e.y, 10, '#ff3df0', 120, 6); [e.x, e.y] = e.to; e.to = null; e.tear = 0; if (e.y < 0) { e.gone = true; return; } a.burst(e.x, e.y, 10, '#4ff0ff', 120, 6); e.hops++; e.wait = 1.7; e.shoot = .5; }
    if (e.shoot !== undefined && (e.shoot -= dt) <= 0) { e.shoot = undefined; const off = e.hops % 2 ? 0 : P / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) a.shot(e.x, e.y, off + i * P / 2, 110 + j * 38, 'ring', C.pink); }
  } };

  // ================= the loader: a wheel that fills, then lets go =================
  const N = 10, segs = [...Array(N).keys()], ang = i => i / N * TAU - P / 2, pol = (a, r) => [cos(a) * r, sin(a) * r];
  const arc = (i, r0, r1, half) => { const a = ang(i); return [...pol(a - half * .8, r0), ...pol(a - half, r1), ...pol(a, r1 + 2), ...pol(a + half, r1), ...pol(a + half * .8, r0)]; };
  defModel('mini_loader', { a: '#eef2ff', b: '#46549c', c: '#ff4fd8', d: '#10122c', w: '#8fa0e0', g: '#4ff0ff' }, k => {
    for (const i of segs) { const a = ang(i); k.j('s' + i); k.p('d', 6, arc(i, 29, 51, .29)); k.p('b', 9, arc(i, 32, 47, .23)); k.p('w', 10, arc(i, 42, 46, .19)); k.p('g', 11, arc(i, 33, 36, .15)); }
    k.j('gear'); k.s('d', 12, 0, 0, 28, 22, 8); k.s('w', 13, 0, 0, 23, 19, 8);
    k.j('core'); k.d('d', 15, 0, 0, 18, 16); k.d('a', 17, 0, 0, 14, 16); k.d('d', 18, 0, 1, 9); k.d('g', 20, 0, 2, 5.5);
    k.j('hand'); k.p('c', 21, [-2.5, 0, 0, -16, 2.5, 0, 0, 4]);
  }, { group: 'enemies' });
  const sj = {}, sp = {};
  for (const i of segs) { sj['s' + i] = { at: [0, 0], in: 'wheel', z: 8, mirror: false }; sp['p' + i] = ['s' + i, ...pol(ang(i), 50)]; }
  rig('mini_loader', {
    joints: { wheel: { at: [0, 0], z: 5 }, ...sj, gear: { at: [0, 0], z: 13, mirror: false }, core: { at: [0, 0], z: 18, mirror: false }, hand: { at: [0, 0], z: 22, mirror: false } },
    hits: [[0, 0, 30], ...segs.map(i => [...pol(ang(i), 40), 11, 's' + i])],
    points: { ...sp, core: ['core', 0, 2] },
    idle(p, t, e) {
      const full = e.fill || 0; p('body', { y: sin(t * 1.8) * 2.5, ry: (e.lean || 0) * .25 }); p('wheel', { r: (t * .5) % (P * 2) }); p('gear', { r: (-t * 1.3) % (P * 2) }); p('hand', { r: (t * (2 + full * .8)) % (P * 2) }); p('core', { s: .06 * sin(t * 4) + full * .016, g: full / N });
      for (const i of segs) { const on = i < full, q = on ? 9 + sin(t * 9 - i) : sin(t * 2 - i * .63) * 1.5, a = ang(i); p('s' + i, { x: cos(a) * q, y: sin(a) * q, g: on ? .8 + .2 * sin(t * 12 - i) : 0, s: on ? .18 : 0 }); }
    },
    moves: {
      intro: { wind: 1.1, hit: .14, hold: .2, rest: .6, w: { wheel: { s: -.35, r: -2.4 }, core: { s: -.3 } }, s: { wheel: { s: .12, r: .3 }, core: { s: .2 } }, lit: ['core'], sfx: 'servo', hitSfx: 'roar', shake: 6 },
      load: { wind: .6, hit: .1, hold: 2.2, rest: .2, w: { gear: { s: .2 }, core: { s: .2 } }, s: { gear: { s: .1 } }, lit: ['core'], charge: [{ at: 'core', color: '#4ff0ff', r: 14 }], sfx: 'charge', live(p, t) { p('gear', { r: (t * 5) % (P * 2) }); } },
      // the whole wheel clenches, then throws itself open
      release: { wind: .6, hit: .1, hold: .25, rest: .6, w: { wheel: { s: -.28, r: -.8 }, core: { s: .35 } }, s: { wheel: { s: .24, r: .35 }, core: { s: -.2 } }, lit: ['core', 'gear'], charge: [{ at: 'core', color: '#ff4fd8', r: 20 }], sfx: 'charge', hitSfx: 'zap', shake: 7 },
      crank: { wind: .65, hit: .1, hold: 2.6, rest: .4, w: { wheel: { r: -1.2, s: -.1 }, hand: { s: .5 } }, s: { wheel: { r: .5, s: .08 } }, lit: ['gear', 'hand'], sfx: 'servo', hitSfx: 'swing', live(p, t) { p('wheel', { r: (t * 2.6) % (P * 2) }); } }
    }
  });
  FOES.mini_loader = { hp: 760, r: 42, v: 60, mini: true, name: 'The Loader' };
  MINIS.mini_loader = function* (e, a) {
    e.fill = 0; yield* a.move(e, 'intro'); yield .3;
    let n = 0; const rim = i => { const q = a.from(e, 'p' + i); return { x: q.x, y: q.y, out: Math.atan2(q.y - e.y, q.x - e.x) }; };
    while (true) {
      a.go(e, 130 + Math.random() * 220, 140); n++;
      const count = 8 + (n % 3 === 0 ? 2 : 0);
      yield* a.move(e, 'load', { hold: count * .22 });
      for (let i = 0; i < count; i++) { e.fill = i + 1; const q = rim(i); a.burst(q.x, q.y, 4, C.cyan, 60, 3); if (i % 3 === 2) a.fan(a.from(e, 'core'), 3, .5, 130, 'orb', C.cyan); a.sfx('servo'); yield .22; }
      yield* a.move(e, 'release');
      // everything goes out, hangs buffering, then comes for you
      for (let i = 0; i < e.fill; i++) { const q = rim(i); for (let j = 0; j < 2; j++) a.shot(q.x, q.y, q.out, 130 - j * 45, 'orb', j ? C.violet : C.pink, { stop: .55, hold: .55 + j * .3, reaim: 165 }); }
      e.fill = 0; yield 2;
      if (n % 2) { yield* a.move(e, 'crank'); for (let i = 0; i < 22; i++) { for (const k of [0, 5]) { const q = rim((i + k) % N); a.shot(q.x, q.y, q.out, 125, 'shard', C.yellow); a.shot(q.x, q.y, q.out + .3, 105, 'shard', C.yellow); } yield .11; } yield .8; }
      else { // strips of the field go bad, every other one, then the rest
        for (const k of [0, 1]) { for (let i = k; i < 6; i += 2) a.mark({ shape: 'lane', x1: 40 + i * 80, y1: 0, x2: 40 + i * 80, y2: H, w: 70, t: 1.05, hit: .15, fx: 'none', then: () => a.burst(40 + i * 80, a.p.y, 8, C.pink, 120, 5) }); yield* a.move(e, 'release', { wind: k ? .5 : .7 }); a.ring(a.from(e, 'core'), 12, 100, 'ring', C.cyan, k * .26); yield .6; } yield .6; }
    }
  };
  WAVES[9] = 'drone~1 v9 3|dart~0 s10 3|cursor c1 4|tank~2 l3 4|voxel l2 4|pod 1|wasp~1 h4 4|jelly~3 h3 4|cursor l2 3|spinner~4 h2 4|voxel l3 2|dart~2 s12 3|mini mini_loader|pod 1|bomber~0 l3 3|sniper~3 h3 4|voxel l2 2|drone~1 a6 .8|drone~2 b6 3|cursor l2 2|spinner~0 h2 3|wasp~4 h5 3|pod 1|voxel l3 2|sniper~1 h4 4';
}
