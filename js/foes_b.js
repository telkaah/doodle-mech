// The casts of levels 4 to 6: models, joints, movement, fire, elites and waves.
{
  const P = Math.PI, { DOWN, C } = PAT, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min, R = Math.random;

  // ---------- helpers ----------
  const def = (name, pal, fn) => defModel(name, pal, fn, { group: 'enemies' });
  // a tapered limb from one point to another
  const seg = (k, c, z, x1, y1, x2, y2, w1, w2, mirror) => { const l = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / l / 2, ny = (x2 - x1) / l / 2; (mirror ? k.m : k.p)(c, z, [x1 + nx * w1, y1 + ny * w1, x2 + nx * w2, y2 + ny * w2, x2 - nx * w2, y2 - ny * w2, x1 - nx * w1, y1 - ny * w1]); };
  // joints take the parts drawn after k.j(name) in the model
  const bones = (name, joints, o) => { for (const j in joints) joints[j].parts = MODELS[name].parts.map((q, i) => q.joint === j ? i : -1).filter(i => i >= 0); rig(name, { joints, ...o }); };
  const move = (wind, w, s, lit, at, color, r, more) => ({ wind, hit: .09, rest: .3, w, s, lit, charge: at ? [{ at, color, r }] : [], ...more });
  const running = (e, name) => (e.acts || []).some(q => q.name === name && q.t > q.wind * .5 && q.t < q.wind + q.hit + q.hold);
  // walk in to (tx, y), wait, leave the way it came after `stay` seconds
  const approach = (e, dt, y, stay, speed = 2) => { if (e.t < stay) e.y += clamp((y - e.y) * speed, -140, 90) * dt; else { e.y -= 100 * dt; if (e.y < -50) e.gone = true; } };

  // ====================================================================
  // Level 4: Glass Forest
  // ====================================================================

  // ---------- moth: big eyed wings, a drunken path, scales that hang in the air ----------
  def('moth', { a: '#f4e3c4', b: '#d65f86', c: '#41234a', d: '#41234a', g: '#ffd23f' }, k => {
    k.j('hw'); k.m('b', 3, [3, 1, 15, 2, 23, 11, 19, 19, 12, 16, 8, 20, 4, 9]); k.D('a', 4, 14, 10, 4, 7);
    k.j('fw'); k.m('a', 5, [3, -5, 12, -17, 27, -20, 32, -14, 27, -9, 29, -3, 18, 3, 4, 3]); k.m('b', 6, [17, -18, 27, -20, 32, -14, 27, -9, 29, -3, 24, -1, 23, -10]); k.D('c', 7, 17, -7, 5.4, 9); k.D('g', 8, 17, -7, 2.4, 8);
    k.j('tail'); k.p('b', 8, [-4, -4, 4, -4, 5, -12, 2, -20, 0, -17, -2, -20, -5, -12]); k.b('c', 9, 0, -10, 9, 2.4);
    k.j('body'); k.d('c', 10, 0, 2, 5, 10, 8); k.d('a', 11, 0, 0, 3.6, 8);
    k.j('ant'); k.m('c', 9, [1, 8, 3, 8, 9, 17, 13, 17, 14, 20, 9, 20]);
  });
  bones('moth', { hw: { at: [3, 4], z: 3 }, fw: { at: [3, -1], z: 5 }, tail: { at: [0, -3], z: 8 }, ant: { at: [2, 8], z: 9 } }, {
    points: { dust: ['tail', 0, -18] },
    idle(p, t, e) { const f = sin(t * 11), g = sin(t * 11 - 1.1); p('body', { y: -f * 2.4, r: sin(t * 2.3) * .22 + (e.lean || 0) * .25, ry: (e.lean || 0) * .3 }); p('fw', { sx: -.42 * max(0, f) + .05, r: f * .22 }); p('hw', { sx: -.38 * max(0, g), r: g * .18 }); p('tail', { r: sin(t * 4) * .2, sy: sin(t * 7) * .08 }); p('ant', { r: sin(t * 5.3) * .18 }); },
    moves: { shed: move(.5, { fw: { r: -.5, s: .14 }, hw: { r: -.3 }, tail: { sy: .35 } }, { fw: { r: .5, sx: -.2 }, hw: { r: .4 }, tail: { sy: -.2 } }, ['fw', 'tail'], 'dust', C.violet, 9, { hold: .5, live(q, t) { q('fw', { r: sin(t * 40) * .2 }); } }) }
  });
  FOES.moth = {
    hp: 34, r: 15, v: 5, move: 'fall',
    step(e, dt) {
      if (e.cx === undefined) { e.cx = e.x; e.cy = e.y; }
      e.cx += (clamp(e.cx, 70, W - 70) - e.cx) * 1.5 * dt; e.cy += (e.t < 8 ? (e.cy < 130 ? 70 : 14) : -110) * dt;
      e.x = e.cx + sin(e.t * 1.7 + e.seed) * 46 + sin(e.t * 4.1 + e.seed * 2) * 15; e.y = e.cy + sin(e.t * 2.9 + e.seed) * 20;
      if (e.t > 8 && e.y < -50) e.gone = true;
    }
  };
  FIRE.moth = function* (e, a) { yield .7 + R() * .5; while (true) { yield* a.move(e, 'shed'); for (let i = 0; i < 4; i++) { const q = a.from(e, 'dust'); a.shot(q.x + (i - 1.5) * 9, q.y + 6, DOWN + (i - 1.5) * .34 + (R() - .5) * .3, 16, 'ring', i % 2 ? C.violet : C.pink, { ac: 13, max: 90, w: (R() - .5) * .5 }); yield .13; } yield 1.9; } };

  // ---------- beetle: armoured wing cases; soft only while they are open ----------
  def('beetle', { a: '#4a5fd8', b: '#232a70', c: '#eaa93a', d: '#171a36', w: '#b9c8ff', g: '#ff5fa2' }, k => {
    k.j('l1'); seg(k, 'd', 3, 13, 8, 25, 15, 5, 3, true); seg(k, 'd', 3, 25, 15, 24, 26, 3, 1.5, true);
    k.j('l2'); seg(k, 'd', 3, 15, -2, 28, -1, 5, 3, true); seg(k, 'd', 3, 28, -1, 32, 9, 3, 1.5, true);
    k.j('l3'); seg(k, 'd', 3, 13, -11, 25, -17, 5, 3, true); seg(k, 'd', 3, 25, -17, 26, -29, 3, 1.5, true);
    k.j('belly'); k.p('c', 6, [-13, -13, 13, -13, 14, 4, 8, 17, 0, 23, -8, 17, -14, 4]); for (const y of [-6, 3, 12]) k.b('b', 7, 0, y, 24 - abs(y - 1), 3); k.d('g', 8, 0, -2, 5.5);
    k.j('case'); k.m('a', 12, [0, -16, 10, -17, 18, -8, 18, 6, 11, 18, 0, 25]); k.m('w', 13, [4, -13, 9, -12, 13, -4, 13, 5, 10, 2, 9, -7]); k.m('b', 12.5, [0, -15, 2.2, -15, 2.2, 22, 0, 24]);
    k.j('head'); k.p('b', 10, [-11, 14, 11, 14, 9, 25, 0, 29, -9, 25]); k.D('g', 14, 6, 23, 2.6, 8); k.p('c', 13, [-3, 25, 3, 25, 1, 32, 6, 40, 0, 37, -6, 40, -1, 32]);
    k.j('plate'); k.p('b', 14, [-12, -12, -8, -20, 8, -20, 12, -12, 0, -8]);
  });
  bones('beetle', { l1: { at: [13, 8], z: 3 }, l2: { at: [15, -2], z: 3 }, l3: { at: [13, -11], z: 3 }, belly: { at: [0, 0], z: 6 }, case: { at: [3, -15], z: 12 }, head: { at: [0, 17], z: 14 }, plate: { at: [0, -14], z: 15 } }, {
    hits: [[0, 0, 20]],
    points: { core: ['belly', 0, 2] },
    idle(p, t, e) { const g = t * (abs(e.vy2 || 0) > 8 ? 13 : 4); for (let i = 1; i < 4; i++) { p('l' + i + '+', { r: sin(g - i * 2) * .24 }); p('l' + i + '-', { r: sin(g - i * 2 + P) * .24 }); } p('body', { y: sin(t * 2.2) * .8, r: (e.lean || 0) * .15 }); p('case', { r: -max(0, sin(t * 1.7)) * .04 }); p('head', { r: sin(t * 1.4) * .1 + (e.lx || 0) * .25 }); p('belly', { s: sin(t * 5) * .03 }); },
    moves: { open: move(.7, { case: { r: -.16, y: -3 }, head: { y: 4 }, plate: { y: -3 }, body: { s: .06 } }, { case: { r: -1.15, x: 5, y: -2, s: .08 }, belly: { s: .18 }, plate: { y: -4 }, head: { y: 3 } }, ['belly', 'plate'], 'core', C.pink, 12, { hold: 2.2, rest: .45, sfx: 'servo', live(q, t) { q('case', { r: sin(t * 47) * .09 }); q('belly', { s: .09 * sin(t * 12) }); } }) }
  });
  FOES.beetle = {
    hp: 105, r: 20, v: 12, move: 'fall',
    step(e, dt) {
      approach(e, dt, e.ty + 20, 11, 1.2); if (e.t < 11) e.x += clamp((clamp(e.tx + sin(e.t * .7 + e.seed) * 60, 50, W - 50) - e.x), -40, 40) * dt;
      // shut cases turn most of a hit aside
      if (e.last !== undefined && e.hp < e.last && !running(e, 'open')) e.hp = e.last - (e.last - e.hp) * .35;
      e.last = e.hp;
    }
  };
  FIRE.beetle = function* (e, a) { yield 1.3; while (true) { yield* a.move(e, 'open'); for (let i = 0; i < 3; i++) { a.ring(a.from(e, 'core'), 9 + (a.lv > 4), 105, 'orb', i % 2 ? C.yellow : C.pink, i * .24); yield .6; } yield 2; } };

  // ---------- seedpod: hangs under a parachute of glass threads, bursts into falling seeds ----------
  def('seedpod', { a: '#f0b23c', b: '#a4561f', c: '#d8f6ff', d: '#5d7f92', w: '#ffffff', g: '#ff5fa2' }, k => {
    k.j('chute'); for (let i = 0; i < 7; i++) { const g = -P / 2 + (i - 3) * .42, x = cos(g) * 23, y = -5 + sin(g) * 23; seg(k, 'c', 4, 0, -5, x, y, 1.6, 2.2); k.d('w', 5, x, y, 3.2, 6); }
    k.j('body'); k.p('d', 6, [-1.2, -6, 1.2, -6, 1.2, 6, -1.2, 6]); k.d('c', 7, 0, -5, 3, 6);
    k.j('pod'); k.p('b', 8, [0, 3, 7, 7, 9, 14, 6, 20, 0, 26, -6, 20, -9, 14, -7, 7]); k.p('a', 9, [0, 5, 4, 8, 5, 15, 0, 22, -5, 15, -4, 8]); k.d('g', 10, 0, 13, 2.8, 8);
    k.j('husk'); k.m('a', 10, [3, 5, 9, 9, 10, 17, 6, 14]);
  });
  bones('seedpod', { chute: { at: [0, -5], z: 4 }, pod: { at: [0, 4], z: 9 }, husk: { at: [3, 5], in: 'pod', z: 10 } }, {
    hits: [[0, 10, 12]],
    idle(p, t, e) { const s = clamp(((e.y || 0) - 290) / 90, 0, 1); p('body', { r: sin(t * 1.6 + 1.2) * .2 }); p('chute', { r: sin(t * 2.3) * .14, sx: sin(t * 3.1) * .07 + s * .15, sy: -sin(t * 3.1) * .06 }); p('pod', { r: sin(t * 1.6) * .22 + sin(t * 57) * .14 * s, s: s * .3, g: s * (.6 + .4 * sin(t * 25)) }); p('husk', { r: -s * .55 - sin(t * 3) * .04 }); }
  });
  const seeds = (e, a, n, spread) => { for (let i = 0; i < n; i++) a.shot(e.x + (i - (n - 1) / 2) * 5, e.y + 12, DOWN + (i - (n - 1) / 2) * spread, 28 + (i % 2) * 14, 'shard', i % 2 ? C.yellow : C.green, { ac: 28, max: 105 }); a.burst(e.x, e.y + 8, 8, '#d8f6ff', 90, 4); };
  FOES.seedpod = {
    hp: 22, r: 13, v: 3, move: 'fall',
    step(e, dt, a) { e.x = clamp(e.x0 + sin(e.t * 1.3 + e.seed) * 34, 24, W - 24); e.y += (e.y < 0 ? 90 : 46) * dt; if (e.y > 380) { seeds(e, a, 7, .36); a.sfx('punch'); e.gone = true; } },
    die(e, a) { seeds(e, a, 4, .5); }
  };

  // ---------- Leadlight: a stained-glass spider on a thread ----------
  const LEGS = [[9, 9, 27, 24, 31, 50], [12, 3, 38, 8, 52, 30], [12, -4, 39, -17, 55, -2], [9, -10, 28, -33, 46, -34]];
  def('mini_spider', { a: '#e8507e', b: '#38b8d8', c: '#ffc845', d: '#1d1630', w: '#e9f8ff', g: '#b6ff6a' }, k => {
    k.j('thread'); k.p('w', 1, [-.9, -100, .9, -100, .9, -40, -.9, -40]);
    LEGS.forEach(([x, y, kx, ky, fx, fy], i) => {
      k.j('h' + i); seg(k, 'd', 5, x, y, kx, ky, 8, 6, true); seg(k, ['b', 'c', 'a', 'b'][i], 6, lerp(x, kx, .2), lerp(y, ky, .2), lerp(x, kx, .85), lerp(y, ky, .85), 3.6, 2.6, true);
      k.j('s' + i); seg(k, 'd', 4, kx, ky, fx, fy, 6, 1.4, true); seg(k, ['c', 'a', 'b', 'c'][i], 4.5, lerp(kx, fx, .12), lerp(ky, fy, .12), lerp(kx, fx, .55), lerp(ky, fy, .55), 2.8, 1.6, true); k.D('w', 7, kx, ky, 3, 8);
    });
    k.j('abd'); k.p('d', 9, [0, -46, 15, -40, 23, -25, 18, -10, 0, -3, -18, -10, -23, -25, -15, -40]);
    k.m('a', 11, [1.5, -43, 12, -38, 9, -27, 1.5, -30]); k.m('b', 11, [14, -36, 20, -25, 17, -17, 11, -25]); k.m('c', 11, [1.5, -27, 9, -24, 8, -15, 1.5, -10]); k.m('a', 11, [11, -22, 15, -14, 3, -7, 10, -14]);
    k.j('gem'); k.p('w', 13, [0, -33, 5, -25, 0, -17, -5, -25]); k.d('g', 14, 0, -25, 3, 8);
    k.j('body'); k.p('d', 12, [-12, -7, 12, -7, 15, 5, 9, 16, -9, 16, -15, 5]); k.m('b', 13, [1.5, -5, 10, -4, 12, 4, 1.5, 3]); k.m('c', 13, [1.5, 5, 11, 6, 7, 13, 1.5, 13]); k.D('g', 16, 5, 11, 3, 8); k.D('g', 16, 10, 7, 1.8, 6);
    k.j('fang'); k.m('w', 14, [3, 14, 9, 15, 10, 22, 4, 29, 6, 21]);
  });
  {
    const J = { thread: { at: [0, -40], z: 1 }, abd: { at: [0, -5], z: 10 }, gem: { at: [0, -25], in: 'abd', z: 13 }, fang: { at: [3, 14], z: 14 } };
    LEGS.forEach(([x, y, kx, ky], i) => { J['h' + i] = { at: [x, y], z: 6 }; J['s' + i] = { at: [kx, ky], in: 'h' + i, z: 5 }; });
    const legs = (fn) => Object.fromEntries(LEGS.flatMap((l, i) => Object.entries(fn(i))));
    bones('mini_spider', J, {
      hits: [[0, -25, 22], [0, 4, 16], [46, 22, 9, 's1']],
      points: { mouth: ['fang', 0, 26], spin: ['abd', 0, -44] },
      idle(p, t, e) {
        const go = min(1, Math.hypot(e.vx || 0, e.vy2 || 0) / 120), f = 3 + go * 9;
        p('thread', { sy: clamp(((e.y || 160) - 30) / 60, 0, 6) - .2 }); p('body', { y: sin(t * 2.1) * 2, r: sin(t * .9) * .07 + (e.lean || 0) * .12, ry: (e.lean || 0) * .25 });
        p('abd', { s: sin(t * 2.6) * .04, r: sin(t * 1.3) * .08 }); p('gem', { g: .4 + .3 * sin(t * 4) }); p('fang', { r: max(0, sin(t * 3.3)) * .25 });
        for (let i = 0; i < 4; i++) for (const s of ['+', '-']) { const q = t * f - i * 1.7 + (s === '-' ? 2.3 : 0); p('h' + i + s, { r: sin(q) * (.07 + go * .1) * (s === '-' ? -1 : 1) }); p('s' + i + s, { r: sin(q - 1.2) * (.11 + go * .14) * (s === '-' ? -1 : 1) }); }
      },
      moves: {
        // front legs reach up the thread and the abdomen pumps, then they pluck the lines
        web: move(.9, { h0: { r: -1.1 }, s0: { r: -.9 }, h3: { r: -.4 }, abd: { s: .22, y: -6 }, gem: { s: .5 } }, { h0: { r: .5 }, s0: { r: .4 }, h1: { r: .15 }, abd: { s: -.06, y: 3 } }, ['abd', 'gem'], 'spin', '#e9f8ff', 12, { hold: 1.4, rest: .5, sfx: 'charge', live(q, t) { q('h0', { r: sin(t * 19) * .3 }); q('s1', { r: sin(t * 23) * .2 }); } }),
        spit: move(.55, { fang: { r: -.7, s: .5 }, h0: { r: -.7 }, s0: { r: -.6 }, body: { y: -8 } }, { fang: { r: .3, y: 3 }, h0: { r: .2 }, body: { y: 7 } }, ['fang'], 'mouth', C.green, 11, { sfx: 'charge', rest: .3 }),
        // legs gather, then it falls open onto the mark
        drop: move(.95, legs(i => ({ ['h' + i]: { r: [-.5, -.4, .3, .5][i] }, ['s' + i]: { r: [1.1, 1.3, -1.2, -1.1][i] } })), legs(i => ({ ['h' + i]: { r: [.1, .15, -.1, -.1][i], s: .12 }, ['s' + i]: { r: [-.3, -.4, .3, .3][i] } })), ['gem', 'fang'], null, null, 0, { hold: .5, rest: .6, sfx: 'servo', hitSfx: 'slam', shake: 7 })
      }
    });
  }
  // a fixed strand of web: a thin beam with a long warning
  const strand = (a, e, x, y, ang, warn, life) => { a.column(x, 7, warn, life); const L = Game.G.lasers[Game.G.lasers.length - 1]; L.x = x; L.y = y; L.ang = ang; (e.web = e.web || []).push(L); };
  FOES.mini_spider = { hp: 720, r: 30, v: 60, mini: true, name: 'Leadlight', die(e) { for (const L of e.web || []) { L.life = 0; L.t = 99; } } };
  MINIS.mini_spider = function* (e, a) {
    a.go(e, 240, 130, 2.4); yield 1;
    let n = 0; while (true) {
      yield* a.move(e, 'web'); a.sfx('warn'); e.web = [];
      if (n % 2) { const s = n % 4 === 1 ? 1 : -1; for (const x of [80, 240, 400]) strand(a, e, x - s * 40, -10, DOWN - s * .2, 1.3, 1.5); }
      else { const o = R() * 50 - 25; for (const x of [70, 185, 300, 415]) strand(a, e, x + o, -10, DOWN, 1.3, 1.5); }
      yield 1.6; for (let i = 0; i < 3; i++) { a.fan(a.from(e, 'mouth'), 3, .5, 105, 'orb', C.violet); yield .4; }
      yield .5; a.go(e, 100 + R() * 280, 120, 3); yield .6;
      for (let i = 0; i < 2; i++) { yield* a.move(e, 'spit', { wind: i ? .35 : .55 }); a.fan(a.from(e, 'mouth'), 7, 1.5, 135 + i * 30, 'shard', C.green); yield .45; }
      const x = clamp(a.px(), 80, W - 80), y = 330; a.mark({ x, y: y + 6, r: 62, t: 1.02, hit: .18, fx: 'none' }); a.act(e, 'drop'); yield .9; a.go(e, x, y, 12); yield .3;
      a.ring({ x, y }, 14, 115, 'orb', C.pink, R()); a.burst(x, y + 20, 14, '#e9f8ff', 190, 5); yield .5; a.go(e, 100 + R() * 280, 125, 2.5); yield 1; n++;
    }
  };

  // ====================================================================
  // Level 5: Frozen Relay
  // ====================================================================

  // ---------- icicle: shivers at the top edge, then drops onto its mark ----------
  def('icicle', { a: '#9fe4ff', b: '#2f62b8', c: '#ffffff', d: '#1c2f5c', g: '#ff6a4a' }, k => {
    k.j('chip'); k.m('b', 4, [5, -16, 13, -14, 9, 4]);
    k.j('spike'); k.p('b', 6, [-8, -15, 8, -15, 6, -2, 2, 8, 0, 25, -3, 7, -6, -3]); k.p('a', 7, [-4, -14, 3, -14, 1, 4, 0, 17, -2, 2]); k.p('c', 8, [-5, -13, -2, -13, -2, -1, -4, -5]);
    k.j('cap'); k.p('d', 9, [-11, -15, -9, -22, -4, -19, 0, -26, 4, -19, 9, -22, 11, -15, 5, -11, -5, -11]); k.d('g', 10, 0, -16, 2.8, 6);
  });
  bones('icicle', { chip: { at: [5, -14], z: 4 }, spike: { at: [0, -14], z: 6 }, cap: { at: [0, -15], z: 9 } }, {
    idle(p, t, e) { const f = e.fall ? 1 : 0; p('spike', { r: sin(t * 3.7) * .06 * (1 - f), sy: f * .25 }); p('chip', { r: sin(t * 5.3) * .14 - f * .45 }); p('cap', { y: sin(t * 4.3) * .7 - f * 3, r: sin(t * 2.9) * .08 }); },
    moves: { drop: move(.9, { chip: { r: .5, x: 2 }, cap: { y: 3, s: .2 }, spike: { sy: -.14 } }, { chip: { r: -.6 }, cap: { y: -6 }, spike: { sy: .3 } }, ['cap', 'spike'], null, null, 0, { hold: .6, always(q, st, k, a, t) { if (st === 'wind') q('body', { x: sin(t * 66) * 2.6 * k, r: sin(t * 43) * .09 * k }); } }) }
  });
  FOES.icicle = {
    hp: 10, r: 10, v: 2, move: 'fall',
    step(e, dt, a) {
      if (e.hang === undefined) { e.hang = 30 + R() * 46; e.x = clamp(e.x, 26, W - 26); e.wait = .5 + R() * .5; }
      if (!e.m) { e.y += (e.hang - e.y) * 5 * dt; if (e.t > e.wait) {
        const ly = clamp(a.p.y - 90 + R() * 80, 300, 500), T = .9 + .5; e.ly0 = ly;
        e.m = a.mark({ x: e.x, y: ly, r: 24, t: T, hit: .1, fx: 'none' }); e.m.pace = 1; a.laser(e, { off: [0, 24], len: ly - e.y - 24, w: 5, warn: .9, life: 0 }); a.act(e, 'drop'); e.t0 = e.t; e.y0 = e.hang;
      } return; }
      const k = (e.t - e.t0 - .9) / .5; if (k <= 0) return; e.fall = true; e.y = lerp(e.y0, e.ly0, min(1, k * k));
      if (k >= 1) { for (let i = 0; i < 3; i++) a.shot(e.x, e.ly0, -DOWN + i * TAU / 3, 105, 'shard', C.cyan); a.burst(e.x, e.ly0, 9, '#d6ecf5', 150, 5); a.sfx('punch'); e.gone = true; }
    },
    die(e) { if (e.m) e.m.done = true; }
  };

  // ---------- plow: its blade stops shots on one half; it throws shards off that side, then swaps ----------
  def('plow', { a: '#e2613a', b: '#8f2f28', c: '#ffd23f', d: '#1e2440', w: '#dfe8f6', g: '#fff07a' }, k => {
    k.j('body'); k.B('d', 3, 19, -5, 11, 42);
    k.j('cleat'); for (const y of [-18, -8, 2, 12]) k.B('w', 4, 19, y, 11, 3);
    k.j('body'); k.p('a', 8, [-14, -22, 14, -22, 16, 6, 9, 15, -9, 15, -16, 6]); k.b('b', 9, 0, -15, 22, 8); k.p('b', 11, [-9, -9, 9, -9, 11, 6, -11, 6]); k.b('g', 12, 0, 1, 14, 4);
    k.j('stack'); k.B('d', 13, 8, -23, 6, 10);
    k.j('lamp'); k.d('c', 14, 0, -5, 4, 8);
    k.j('blade'); seg(k, 'd', 6, -2, 10, 8, 27, 5, 5); seg(k, 'd', 6, 10, 8, 32, 20, 5, 5);
    k.p('w', 14, [-12, 30, 40, 17, 44, 25, -10, 40]); k.p('c', 15, [-10, 37, 43, 23, 44, 25, -10, 40]); for (const x of [-1, 12, 25]) k.p('d', 16, [x, 34.5 - x * .26, x + 5, 33 - x * .26, x + 9, 29.5 - x * .26, x + 4, 31 - x * .26]);
  });
  bones('plow', { cleat: { at: [19, 0], z: 4 }, stack: { at: [8, -20], z: 13 }, lamp: { at: [0, -5], z: 14 }, blade: { at: [0, 16], z: 12, mirror: false } }, {
    points: { edge: ['blade', 18, 30] },
    idle(p, t, e) { p('cleat', { y: (t * 24) % 10 - 5 }); p('body', { y: sin(t * 31) * .4, r: (e.lean || 0) * .05 }); p('stack', { y: -max(0, sin(t * 9)) * 2.5 }); p('lamp', { g: .5 + .5 * sin(t * 6), s: sin(t * 6) * .12 }); const s = e.bs === undefined ? 1 : e.bs; p('blade', { sx: s - 1, y: sin(t * 2.4) * .8 }); },
    moves: { push: move(.8, { blade: { y: -9, s: -.06 }, body: { y: -4 }, stack: { sy: .4 } }, { blade: { y: 6, s: .14 }, body: { y: 6 } }, ['blade'], 'edge', C.cyan, 11, { hold: .9, rest: .5, sfx: 'servo', hitSfx: 'slam', shake: 4, live(q, t) { q('blade', { x: sin(t * 60) * 1.4, y: -abs(sin(t * 11)) * 4 }); q('body', { x: sin(t * 50) }); } }) }
  });
  FOES.plow = {
    hp: 115, r: 20, v: 11, move: 'ground', ground: true,
    step(e, dt, a) {
      if (e.bs === undefined) { e.bs = e.dir = R() < .5 ? -1 : 1; }
      e.bs = clamp(e.bs + e.dir * dt * 3.5, -1, 1);
      approach(e, dt, e.ty + 35, 12, 1); if (e.t < 12) e.x += clamp(clamp(a.px(), 70, W - 70) - e.x, -26, 26) * dt;
      const s = Math.sign(e.bs) || 1, G = Game.G;
      for (let i = G.shots.length - 1; i >= 0; i--) { const q = G.shots[i], u = (q.x - e.x) * s; if (q.kind === 'fist' || q.kind === 'lob' || q.vy >= 0 || u < -9 || u > 44) continue; const edge = e.y + 39 - (u + 10) * .26; if (q.y > edge - 10 && q.y < edge + 12) { a.burst(q.x, edge, 1, '#fff2b0', 90, 4); G.shots.splice(i, 1); } }
    }
  };
  FIRE.plow = function* (e, a) { yield 1.3; while (true) { yield* a.move(e, 'push'); const s = e.dir; for (let i = 0; i < 4; i++) { const q = a.from(e, 'edge'); for (let j = 0; j < 3; j++) a.shot(q.x + s * (j - 1) * 16, q.y - (j - 1) * 4, s > 0 ? .25 + j * .34 : P - .25 - j * .34, 105, 'shard', C.cyan); yield .24; } yield .6; e.dir = -s; yield 1.9; } };

  // ---------- relay: two pylons and the arc between them; either one ends it ----------
  def('relay', { a: '#3d4a78', b: '#232a4c', c: '#ff8a3a', d: '#171c34', w: '#c9d8f2', g: '#c58cff' }, k => {
    k.j('fin'); for (let i = 0; i < 3; i++) { const g = i * TAU / 3 - P / 2, x = cos(g) * 23, y = sin(g) * 23; seg(k, 'b', 4, 0, 0, x, y, 9, 5); k.d('c', 6, x, y, 5.4, 6); }
    k.j('body'); k.d('a', 9, 0, 0, 13.5, 8); k.d('d', 11, 0, 0, 9, 8);
    k.j('coil'); k.m('w', 12, [6, -8, 11, -4, 11, 4, 6, 8, 8, 0]);
    k.j('core'); k.d('g', 14, 0, 0, 5.8, 8);
  });
  bones('relay', { fin: { at: [0, 0], z: 4, mirror: false }, coil: { at: [0, 0], z: 12 }, core: { at: [0, 0], z: 14 } }, {
    idle(p, t, e) { const on = e.live ? 1 : 0; p('body', { s: sin(t * 3) * .03 }); p('fin', { r: (t * (1.1 + on * 2.4) * (e.lead ? -1 : 1)) % TAU }); p('coil', { x: sin(t * (6 + on * 30)) * 1.2 + 1, r: sin(t * 2) * .12 }); p('core', { s: sin(t * 9) * .2 + on * .25, g: on * (.6 + .4 * sin(t * 31)) }); }
  });
  FOES.relay = {
    hp: 40, r: 16, v: 5, move: 'fall',
    step(e, dt, a) {
      let m = e.mate;
      if (!m) { m = e.mate = a.spawn('relay', e.x, e.y); m.mate = e; e.lead = true; m.lead = false; e.cx = clamp(e.x, 150, 330); e.cy = e.y; e.gap = 85 + R() * 20; }
      if (!m.alive || (m.gone && m.alive)) { e.live = false; e.y -= (e.y < 200 ? 150 : 90) * dt; if (e.y < -40) e.gone = true; return; }
      const L = e.lead ? e : m;
      if (e.lead) {
        e.cy += (e.t < 1.6 ? 110 : e.t < 11 ? 15 : -150) * dt; if (e.t < 1.6) e.cy = min(e.cy, 110);
        const tilt = sin(e.t * .8 + e.seed) * .5, open = min(1, e.t / 1.4);
        e.cx += clamp(clamp(a.px(), 150, 330) - e.cx, -18, 18) * dt;
        e.x = e.cx - cos(tilt) * e.gap * open; e.y = e.cy - sin(tilt) * e.gap * open; m.x = e.cx + cos(tilt) * e.gap * open; m.y = e.cy + sin(tilt) * e.gap * open;
        if (e.t > 11 && e.cy < -110) { e.gone = m.gone = true; return; }
        const on = e.t > 2.2 && e.t < 11; e.live = m.live = on;
        e.zt = (e.zt || 0) - dt; if (e.zt <= 0 && e.t > 1.2 && e.t < 11) {
          e.zt = on ? .05 : .3; const n = 7, pts = [e.x, e.y];
          for (let i = 1; i < n; i++) pts.push(lerp(e.x, m.x, i / n) + (R() - .5) * 6, lerp(e.y, m.y, i / n) + (R() - .5) * (on ? 14 : 3));
          pts.push(m.x, m.y); if (on) { Game.G.arcs.push({ pts, color: '#9b4dff', t: 0 }); Game.G.arcs.push({ pts, color: '#c58cff', t: 0 }); } else for (let i = 2; i < pts.length - 2; i += 2) a.burst(pts[i], pts[i + 1], 1, '#c58cff', 8, 4);
        }
        if (on) { const p = a.p, ax = m.x - e.x, ay = m.y - e.y, l = ax * ax + ay * ay || 1, u = clamp(((p.x - e.x) * ax + (p.y - e.y) * ay) / l, 0, 1); if (p.inv <= 0 && Math.hypot(p.x - e.x - ax * u, p.y - e.y - ay * u) < 7) a.shot(p.x, p.y, 0, 0, 'orb', C.violet); }
      }
    }
  };
  FIRE.relay = function* (e, a) { yield 2.6 + R() * .8; while (true) { if (e.live) { a.burst(e.x, e.y, 6, '#c58cff', 50, 4); yield .5; a.fan(e, 1, 0, 120, 'orb', C.violet); } yield 2.4; } };

  // ---------- Permafrost: a walking machine with tusks and a trunk that breathes snow ----------
  const TRUNK = ['t1', 't2', 't3', 't4'];
  def('mini_mammoth', { a: '#8a5240', b: '#532f30', c: '#d6f1ff', d: '#231a2a', w: '#fff1d0', g: '#4df3ff' }, k => {
    k.j('rear'); k.B('d', 4, 31, -28, 13, 20); k.B('c', 5, 31, -39, 17, 6);
    k.j('fore'); k.B('d', 6, 36, 6, 15, 24); k.B('c', 7, 36, 20, 19, 7);
    k.j('body'); k.p('b', 9, [-28, -42, 28, -42, 38, -20, 34, 8, 20, 18, -20, 18, -34, 8, -38, -20]); k.p('a', 11, [-22, -38, 22, -38, 30, -20, 24, 4, -24, 4, -30, -20]);
    k.j('plate'); k.p('c', 13, [-17, -36, 0, -44, 17, -36, 11, -27, 0, -31, -11, -27]); k.p('c', 14, [-14, -22, 0, -29, 14, -22, 8, -13, 0, -17, -8, -13]);
    k.j('ear'); k.m('a', 10, [18, -8, 38, -16, 50, -4, 46, 14, 30, 20, 20, 10]); k.m('b', 11, [27, -5, 39, -9, 43, -1, 40, 10, 30, 12]);
    k.j('head'); k.p('a', 15, [-19, -12, 19, -12, 23, 4, 14, 24, -14, 24, -23, 4]); k.p('c', 16, [-13, -12, 13, -12, 9, -4, 0, 1, -9, -4]); k.D('d', 17, 12, 7, 6, 8); k.D('g', 18, 12, 7, 3.4, 8);
    k.j('tusk'); k.m('w', 14, [11, 17, 19, 15, 29, 30, 30, 44, 21, 55, 15, 56, 22, 44, 21, 33]);
    TRUNK.forEach((j, i) => { const y = 18 + i * 11, w = 9 - i * 1.3; k.j(j); k.p(i % 2 ? 'b' : 'a', 19 + i, [-w, y - 2, w, y - 2, w - 1.3, y + 12, -w + 1.3, y + 12]); k.b('d', 19.5 + i, 0, y + 1, w * 2, 2.2); });
    k.j('t4'); k.p('c', 24, [-7, 61, 7, 61, 9, 68, -9, 68]); k.d('d', 25, 0, 66, 3.4, 8);
  });
  bones('mini_mammoth', { rear: { at: [31, -24], z: 4 }, fore: { at: [36, 2], z: 6 }, plate: { at: [0, -30], z: 13 }, ear: { at: [20, 0], z: 10 }, head: { at: [0, -6], z: 15 }, tusk: { at: [13, 16], in: 'head', z: 16 }, t1: { at: [0, 18], in: 'head', z: 19 }, t2: { at: [0, 29], in: 't1', z: 20 }, t3: { at: [0, 40], in: 't2', z: 21 }, t4: { at: [0, 51], in: 't3', z: 22 } }, {
    hits: [[0, -20, 34], [0, 12, 20], [0, 62, 9, 't4']],
    points: { mouth: ['t4', 0, 68], head: ['head', 0, 4] },
    idle(p, t, e) {
      const go = min(1, Math.hypot(e.vx || 0, e.vy2 || 0) / 70), f = 2.5 + go * 5;
      p('body', { y: sin(t * f) * (1 + go), r: sin(t * f / 2) * .03 + (e.lean || 0) * .08, ry: (e.lean || 0) * .25 }); p('plate', { y: sin(t * f - 1) * 1.2 });
      for (const [j, o] of [['fore+', 0], ['rear-', .6], ['fore-', P], ['rear+', P + .6]]) p(j, { y: sin(t * f + o) * (2 + go * 5), r: sin(t * f + o + 1) * .05 });
      p('ear', { r: sin(t * 1.9) * .12, sx: sin(t * 1.9 - 1) * .1 }); p('head', { r: (e.lx || 0) * .1, x: (e.lx || 0) * 3 }); p('tusk', { r: sin(t * 1.5) * .04 });
      TRUNK.forEach((j, i) => p(j, { r: sin(t * 2.2 - i * .9) * (.11 + i * .04) - (e.lx || 0) * .09 }));
    },
    moves: {
      // trunk curls up under the chin and everything swells, then lashes straight
      inhale: move(1.2, { t1: { r: .55, sy: -.25 }, t2: { r: .9, sy: -.25 }, t3: { r: 1, sy: -.2 }, t4: { r: 1.1 }, head: { y: -9, s: .08 }, body: { s: .1, y: -5 }, ear: { r: -.5, s: .15 }, tusk: { r: -.15 } }, { t1: { sy: .15 }, t2: { sy: .2 }, t3: { sy: .2 }, t4: { s: .5 }, head: { y: 7 }, body: { s: -.04, y: 3 }, ear: { r: .35 } }, ['t1', 't2', 't3', 't4'], 'mouth', '#d6f4ff', 15, { hold: .7, rest: .6, sfx: 'charge', hitSfx: 'boom1', shake: 6, live(q, t) { for (const j of TRUNK) q(j, { r: sin(t * 47) * .06 }); q('body', { x: sin(t * 60) * 1.4 }); } }),
      // both forefeet come up toward you and drive down
      stomp: move(.95, { fore: { y: -16, s: .4, r: -.2 }, body: { y: -12, s: .06 }, head: { y: -8 }, t1: { r: -.35 }, t2: { r: -.5 }, t3: { r: -.5 } }, { fore: { y: 14, s: -.05 }, body: { y: 10, sy: -.08 }, head: { y: 8 }, ear: { r: .5 } }, ['fore'], null, null, 0, { hold: .2, sfx: 'servo', hitSfx: 'slam', shake: 10 }),
      toss: move(.7, { head: { y: 9, s: -.06 }, tusk: { r: .5, y: 4 }, t1: { r: -.9 }, t2: { r: -.7 }, t3: { r: -.6 }, body: { y: 5 } }, { head: { y: -10, s: .12 }, tusk: { r: -.45, y: -5 }, t1: { r: .2 }, body: { y: -7 } }, ['tusk'], 'head', C.cyan, 14, { sfx: 'servo', hitSfx: 'swing' })
    }
  });
  FOES.mini_mammoth = { hp: 760, r: 36, v: 60, mini: true, name: 'Permafrost' };
  MINIS.mini_mammoth = function* (e, a) {
    a.go(e, 240, 130); yield 1.2;
    while (true) {
      const q = a.from(e, 'mouth'), g = clamp(a.aim(q), DOWN - .7, DOWN + .7);
      a.mark({ shape: 'cone', x: e.x, y: e.y + 68, ang: g, spread: .8, r: 330, t: 1.35, hit: .2, fx: 'none' }); yield .15; yield* a.move(e, 'inhale');
      for (let i = 0; i < 9; i++) { const m = a.from(e, 'mouth'); for (let j = 0; j < 4; j++) a.shot(m.x, m.y, g + (j - 1.5) * .2 + (i % 2) * .1 - .05, 195 - (j % 2) * 30, i % 2 ? 'shard' : 'orb', C.cyan); yield .075; }
      yield .9; a.go(e, clamp(a.px(), 100, 380), 150); yield 1;
      a.mark({ r: 82, t: .95, on: e, dx: 0, dy: 30 }); yield* a.move(e, 'stomp'); a.ring({ x: e.x, y: e.y + 30 }, 18, 115, 'orb', C.violet, R()); yield .45; a.ring({ x: e.x, y: e.y + 30 }, 18, 115, 'orb', C.violet, R()); yield .8;
      for (let i = 0; i < 2; i++) { yield* a.move(e, 'toss', { wind: i ? .45 : .7 }); const h = a.from(e, 'head'); for (let k = -1; k < 2; k++) a.shot(h.x + k * 30, h.y + 20, DOWN + k * .5 + (i ? .24 : -.24), 100, 'big', C.cyan, { boom: { t: 1.3, n: 7, v: 100, type: 'shard', color: C.cyan } }); yield .5; }
      a.go(e, 120 + R() * 240, 125); yield 1.2;
    }
  };

  // ====================================================================
  // Level 6: Magma Foundry
  // ====================================================================

  // ---------- ember: imps that whirl round a common centre as they sink ----------
  def('ember', { a: '#ff8f1f', b: '#c2241c', c: '#ffd23f', d: '#35101c', g: '#fff9b0' }, k => {
    k.j('flame'); k.p('b', 4, [-9, -1, -10, -10, -5, -8, -5, -18, 0, -11, 4, -23, 6, -10, 11, -13, 9, -1]); k.p('a', 5, [-6, -2, -4, -11, 0, -6, 3, -15, 6, -2]);
    k.j('body'); k.d('a', 8, 0, 3, 9, 10); k.d('c', 9, 0, 4, 6, 8);
    k.j('horn'); k.m('d', 10, [4, -3, 13, -9, 10, 2, 7, 1]);
    k.j('face'); k.D('d', 11, 3.4, 4, 2.6, 6); k.D('g', 12, 3.4, 4.4, 1.4, 6); k.p('d', 11, [-4, 8, 4, 8, 0, 12]);
    k.j('claw'); k.m('b', 7, [7, 6, 13, 9, 14, 15, 9, 11]);
  });
  bones('ember', { flame: { at: [0, -1], z: 4 }, horn: { at: [5, -1], z: 10 }, face: { at: [0, 4], z: 11 }, claw: { at: [7, 7], z: 7 } }, {
    idle(p, t, e) { p('flame', { sy: sin(t * 17) * .22 + sin(t * 29) * .1, r: sin(t * 11) * .2 - (e.lean || 0) * .5 }); p('body', { s: .28 + sin(t * 13) * .06 }); p('claw', { r: sin(t * 9) * .5 }); p('horn', { r: sin(t * 5) * .1 }); p('face', { x: (e.lx || 0) * 1.6, y: (e.ly || 0) }); },
    moves: { spit: move(.45, { body: { s: .3 }, flame: { sy: .7 }, claw: { r: -.8 } }, { body: { s: -.2 }, flame: { sy: -.3 }, claw: { r: .6 } }, ['body', 'face'], 'face', C.orange, 6) }
  });
  FOES.ember = {
    hp: 9, r: 12, v: 2, move: 'fall',
    step(e, dt, a) {
      if (!e.swarm) {
        const o = Game.G.foes.find(q => q !== e && q.swarm && a.t - q.swarm.born < 4.5 && q.swarm.n < 10);
        e.swarm = o ? o.swarm : { born: a.t, x: clamp(e.x, 110, W - 110), n: 0 }; e.k = e.swarm.n++; e.in = 0;
      }
      const s = e.swarm, T = a.t - s.born, g = T * 2.6 + e.k * 2.4, r = 34 + (e.k % 3) * 17 + sin(T * 1.7) * 8;
      const tx = s.x + sin(T * .7) * 50 + cos(g) * r, ty = -20 + T * 48 + sin(g) * r * .7;
      e.in = min(1, e.in + dt * 1.2); const q = e.in * e.in * (3 - 2 * e.in);
      if (e.x1 === undefined) { e.x1 = e.x; e.y1 = e.y; }
      e.x = lerp(e.x1, tx, q); e.y = lerp(e.y1, ty, q);
      // gutters out upward rather than drifting down on the player
      if (e.t > 8) { e.up = (e.up || 0) + 320 * dt; e.y1 = e.y; e.x1 = e.x; e.in = 0; e.y -= e.up * dt; if (e.y < -40) e.gone = true; }
    }
  };
  FIRE.ember = function* (e, a) { yield 1.2 + R() * 3; while (true) { if (e.y > 40) { yield* a.move(e, 'spit'); a.fan(e, 1, 0, 115, 'orb', C.orange); } yield 3 + R() * 2; } };

  // ---------- ladle: a crucible on a rail that stops, tips and pours ----------
  def('ladle', { a: '#7d7488', b: '#3f3648', c: '#ff7a1f', d: '#1c1620', w: '#c4bccd', g: '#ffe04a' }, k => {
    k.j('body'); k.b('b', 8, 0, -30, 38, 9); k.b('c', 9, 0, -30, 26, 3);
    k.j('wheel'); k.D('d', 10, 15, -35, 5, 8); k.D('w', 11, 15, -35, 2, 6);
    k.j('arm'); seg(k, 'w', 6, 6, -26, 22, -2, 3.4, 3.4, true);
    k.j('pot'); k.p('b', 12, [-22, -8, 22, -8, 18, 12, 9, 22, -9, 22, -18, 12]); k.p('a', 13, [-18, -5, 18, -5, 14, 11, 7, 18, -7, 18, -14, 11]); k.b('d', 14, 0, 4, 32, 4);
    k.p('w', 15, [-24, -11, 24, -11, 22, -5, -22, -5]); k.p('c', 16, [-18, -12, 18, -12, 14, -7, -14, -7]); k.p('g', 17, [-11, -12, 10, -12, 6, -9, -7, -9]); k.m('w', 15.5, [20, -12, 31, -13, 25, -5, 22, -5]);
    k.j('lug'); k.D('d', 18, 20, -2, 4.6, 8); k.D('c', 19, 20, -2, 2, 6);
  });
  bones('ladle', { wheel: { at: [15, -35], z: 10 }, arm: { at: [6, -27], z: 6 }, pot: { at: [0, -2], z: 13 }, lug: { at: [20, -2], z: 19 } }, {
    hits: [[0, 0, 20]],
    points: { lip: ['pot', 0, 22] },
    idle(p, t, e) { const v = (e.vx || 0) / 200; p('wheel', { y: sin(t * 40) * min(1, abs(v) * 3) }); p('pot', { r: sin(t * 2.4) * .07 + v * .3 }); p('arm', { r: v * .06 }); p('lug', { g: .3 + .3 * sin(t * 5) }); },
    moves: {
      tip: move(1, { pot: { y: -5, r: -.22, s: .1 }, arm: { sy: -.1 }, wheel: { y: -2 } }, { pot: { r: .95, y: 4, s: .06 }, arm: { sy: .06 } }, ['pot'], 'lip', C.orange, 13, { hold: 1.1, rest: .6, sfx: 'servo', live(q, t) { q('pot', { r: sin(t * 41) * .05 }); } })
    }
  });
  FOES.ladle = {
    hp: 65, r: 19, v: 8, move: 'fall',
    step(e, dt, a) {
      if (e.pours === undefined) { e.pours = 0; e.gx = e.x; e.rail = 66 + (e.seed > 3 ? 34 : 0); }
      if (e.pours >= 2 || e.t > 11) { e.y -= 90 * dt; if (e.y < -50) e.gone = true; return; }
      e.y += clamp((e.rail - e.y) * 3, -100, 120) * dt; if (!running(e, 'tip')) e.x += clamp((e.gx - e.x) * 3, -150, 150) * dt;
    }
  };
  FIRE.ladle = function* (e, a) {
    yield .9; while (true) {
      e.gx = clamp(a.px() + (R() - .5) * 90, 50, W - 50); yield .9;
      a.laser(e, { off: [0, 26], ang: DOWN, w: 30, warn: 1.1, life: .9 }); yield* a.move(e, 'tip');
      a.burst(e.x, e.y + 26, 12, '#ffd23f', 150, 5); yield .9; for (const s of [-1, 1]) a.shot(e.x, e.y + 26, DOWN + s * .8, 100, 'orb', C.orange); e.pours++; yield 1.2;
    }
  };

  // ---------- stomper: a press on two legs; slams and throws a ring ----------
  def('stomper', { a: '#c7a23a', b: '#6e5224', c: '#ff5a2a', d: '#17131e', w: '#b9b2c4', g: '#ffe04a' }, k => {
    k.j('leg'); seg(k, 'w', 4, 12, -6, 25, -13, 6, 6, true); seg(k, 'w', 4, 12, 8, 25, 15, 6, 6, true); k.m('d', 7, [21, -25, 35, -22, 37, -5, 23, -8]); k.m('d', 7, [23, 9, 37, 6, 35, 23, 21, 26]); k.m('b', 8, [25, -21, 32, -19, 33, -10, 26, -12]); k.m('b', 8, [26, 13, 33, 11, 32, 20, 25, 22]);
    k.j('body'); k.p('b', 9, [-14, -20, 14, -20, 20, -9, 20, 10, 14, 21, -14, 21, -20, 10, -20, -9]);
    k.j('ram'); k.d('a', 12, 0, 0, 15, 8); k.d('d', 14, 0, 0, 10, 8); k.d('w', 15, 0, 0, 6.5, 8); k.d('c', 16, 0, 0, 3, 8);
    k.j('vent'); k.m('g', 11, [15, -5, 19, -3, 19, 4, 15, 6]);
    k.j('stack'); k.B('d', 13, 9, -22, 7, 11); k.B('c', 14, 9, -27, 7, 2.4);
  });
  bones('stomper', { leg: { at: [13, 0], z: 6 }, ram: { at: [0, 0], z: 14 }, vent: { at: [15, 0], z: 11 }, stack: { at: [9, -18], z: 13 } }, {
    idle(p, t, e) { const go = abs(e.vy2 || 0) > 6 ? 1 : 0, f = 3 + go * 6; p('leg+', { y: sin(t * f) * (1 + go * 4), r: sin(t * f) * .05 }); p('leg-', { y: -sin(t * f) * (1 + go * 4), r: sin(t * f) * .05 }); p('body', { r: sin(t * f) * .05 * go }); p('ram', { s: sin(t * 3) * .05, r: sin(t * .9) * .4 }); p('vent', { g: .5 + .5 * sin(t * 7) }); p('stack', { y: -max(0, sin(t * 6)) * 2 }); },
    moves: { slam: move(.95, { ram: { s: .75, y: -7, r: P / 2 }, leg: { x: 4, s: .08 }, body: { s: -.07 }, stack: { sy: .5 } }, { ram: { s: -.3, y: 3 }, leg: { x: -3, s: -.06 }, body: { s: .14 }, stack: { sy: -.2 } }, ['ram', 'vent'], null, null, 0, { hit: .07, hold: .25, rest: .5, sfx: 'servo', hitSfx: 'slam', shake: 7 }) }
  });
  FOES.stomper = {
    hp: 125, r: 23, v: 12, move: 'ground', ground: true,
    step(e, dt, a) {
      // lurching steps, rooted while the press is up
      if (e.t > 12) { e.y -= 90 * dt; if (e.y < -50) e.gone = true; return; }
      if (running(e, 'slam') || (e.acts || []).length) return;
      if (e.y < e.ty + 90) e.y += (e.y < 30 ? 100 : 20 + 55 * max(0, sin(e.t * 5))) * dt;
      e.x += clamp(clamp(a.px(), 60, W - 60) - e.x, -22, 22) * dt;
    }
  };
  FIRE.stomper = function* (e, a) { yield 1.4; let n = 0; while (true) { a.mark({ r: 66, t: .98, on: e }); yield* a.move(e, 'slam'); a.ring(e, 12, 110, 'orb', n++ % 2 ? C.yellow : C.orange, n * .26); a.burst(e.x, e.y, 12, '#ff8a2a', 190, 5); yield 2.1; } };

  // ---------- Slagback: a long lizard of hot plates that crawls in curves ----------
  const SPINE = ['s1', 's2', 's3', 's4', 's5'], SY = [-12, -27, -42, -56, -69], SW = [17, 16, 12.5, 8.5, 5];
  def('mini_salamander', { a: '#c8452a', b: '#6a2430', c: '#ff9a2a', d: '#1e1220', w: '#e8c9a8', g: '#ffe95a' }, k => {
    const leg = (j, y, z) => { k.j(j); seg(k, 'b', z, 13, y, 31, y - 3, 10, 7, true); seg(k, 'a', z + .2, 31, y - 3, 35, y + 13, 7, 5, true); for (const [dx, dy] of [[-6, 8], [1, 10], [8, 7]]) seg(k, 'w', z + .4, 35, y + 13, 35 + dx, y + 13 + dy, 3.4, 1, true); };
    leg('arm', 4, 5); leg('hip', -34, 4);
    SPINE.forEach((j, i) => { const y = SY[i], w = SW[i], z = 10 - i; k.j(j); k.p('d', z, [-w, y + 5, w, y + 5, w * .72, y - 14, -w * .72, y - 14]); k.m(i % 2 ? 'b' : 'a', z + .3, [2, y + 3, w - 2, y + 3, w * .7 - 1.5, y - 9, 2, y - 11]); k.p('g', z + .6, [0, y + 3, 3.2, y - 4, 0, y - 11, -3.2, y - 4]); });
    k.j('s5'); k.p('c', 5.5, [-4, -81, 0, -97, 4, -81]); k.p('g', 6.2, [-1.6, -82, 0, -91, 1.6, -82]);
    k.j('body'); k.p('d', 11, [-18, -12, 18, -12, 22, 5, 13, 16, -13, 16, -22, 5]); k.m('a', 12, [2, -10, 16, -10, 19, 4, 11, 13, 2, 11]); k.p('g', 13, [0, -8, 4, 1, 0, 11, -4, 1]);
    k.j('jaw'); k.p('w', 13, [-11, 26, 11, 26, 6, 46, -6, 46]); k.p('g', 13.5, [-6, 28, 6, 28, 0, 41]);
    k.j('head'); k.p('d', 14, [-13, 10, 13, 10, 20, 24, 10, 42, 4, 46, -4, 46, -10, 42, -20, 24]); k.m('a', 15, [2, 13, 11, 13, 16, 24, 8, 39, 2, 42]); k.m('c', 16, [12, 13, 24, 6, 20, 22]); k.D('d', 17, 11, 26, 4.6, 8); k.D('g', 18, 11, 26, 2.8, 8); k.D('d', 17, 4, 40, 1.8, 6);
  });
  {
    const J = { arm: { at: [13, 4], z: 5 }, head: { at: [0, 12], z: 15 }, jaw: { at: [0, 24], in: 'head', z: 13 } };
    SPINE.forEach((j, i) => { J[j] = { at: [0, SY[i] + 3], in: i ? SPINE[i - 1] : 'body', z: 10 - i }; });
    J.hip = { at: [13, -34], in: 's2', z: 4 };
    bones('mini_salamander', J, {
      hits: [[0, 0, 20], [0, 28, 17, 'head'], [0, -34, 15, 's3'], [0, -62, 9, 's5']],
      points: { mouth: ['head', 0, 47], back: ['s2', 0, -30] },
      idle(p, t, e) {
        const u = e.u === undefined ? t * 3 : e.u * 5, go = e.breath ? .2 : 1;
        SPINE.forEach((j, i) => p(j, { r: sin(u - i * .95) * (.13 + i * .025) * go + (e.turn || 0) * .22, g: .15 + .25 * max(0, sin(t * 4 + i * .8)) }));
        p('head', { r: -sin(u + .9) * .15 * go + (e.lx || 0) * -.12 }); p('jaw', { y: max(0, sin(t * 2.6)) * 1.5 });
        for (const [j, o] of [['arm+', 0], ['hip-', .5], ['arm-', P], ['hip+', P + .5]]) p(j, { r: sin(u + o) * .45 * go, y: cos(u + o) * 3 * go });
        p('body', { r: sin(u + .4) * .07 * go, s: sin(t * 3) * .02 });
      },
      moves: {
        // the glow runs from tail to skull, the neck draws back, the jaw drops
        breathe: move(1.2, { head: { y: -9, s: .08 }, jaw: { y: 2 }, s1: { sy: -.1 }, s2: { sy: -.1 }, body: { s: .08 }, arm: { r: -.2, s: .08 } }, { head: { y: 9 }, jaw: { y: 13 }, body: { s: -.03 } }, ['head'], 'mouth', C.orange, 15, { hold: 1.1, rest: .6, sfx: 'charge', hitSfx: 'boom2', shake: 7, live(q, t) { q('head', { x: sin(t * 50) * 1.5 }); SPINE.forEach((j, i) => q(j, { g: 1, s: .08 * max(0, sin(t * 14 + i)) })); }, always(q, st, k) { if (st === 'wind') SPINE.forEach((j, i) => { const g = clamp(k * 7 - (4 - i), 0, 1); q(j, { g, s: g * .14 }); }); } }),
        // coils itself round and lashes: cinders off the whole back
        lash: move(.8, Object.fromEntries(SPINE.map(j => [j, { r: .5 }])), Object.fromEntries(SPINE.map(j => [j, { r: -.42 }])), SPINE, 'back', C.yellow, 10, { rest: .5, sfx: 'servo', hitSfx: 'swing', shake: 5 })
      }
    });
  }
  FOES.mini_salamander = {
    hp: 800, r: 30, v: 60, mini: true, name: 'Slagback',
    step(e, dt) {
      if (e.u === undefined) { e.u = 0; e.turn = 0; e.in = 0; }
      if (e.in < 1) { e.in = min(1, e.in + dt / 1.4); const q = e.in * e.in * (3 - 2 * e.in); e.x = 240; e.y = lerp(-90, 160, q); e.rot = 0; return; }
      if (!e.breath) e.u += dt * .75;
      const u = e.u, x = 240 + sin(u) * 150, y = 160 + sin(u * 2) * 62, h = Math.atan2(cos(u * 2) * 124, cos(u) * 150) - DOWN;
      const want = e.breath ? e.aimA - DOWN : h, d = Math.atan2(sin(want - e.rot), cos(want - e.rot)), step = clamp(d * 6, -3.2, 3.2) * dt;
      e.rot += step; e.turn += (clamp(step / dt / 2, -1, 1) - e.turn) * min(1, dt * 6);
      e.x += (x - e.x) * min(1, dt * 4); e.y += (y - e.y) * min(1, dt * 4);
    }
  };
  MINIS.mini_salamander = function* (e, a) {
    yield .6;
    while (true) {
      yield 1.3; a.sfx('servo'); yield* a.move(e, 'lash'); for (const n of ['back', 'mouth']) a.ring(a.from(e, n), 12, 105, 'orb', n === 'back' ? C.yellow : C.orange, R()); yield 1.1;
      e.breath = true; e.aimA = clamp(a.aim(e), DOWN - .8, DOWN + .8); yield .35;
      const q = a.from(e, 'mouth'); a.mark({ shape: 'cone', x: q.x, y: q.y, ang: e.aimA, spread: .85, r: 340, t: 1.2, hit: .5, fx: 'none' }); yield* a.move(e, 'breathe');
      for (let i = 0; i < 12; i++) { const m = a.from(e, 'mouth'); for (let j = 0; j < 3; j++) a.shot(m.x, m.y, e.aimA + (j - 1) * .26 + sin(i * 1.7) * .1, 210 - j % 2 * 45, i % 3 ? 'orb' : 'big', (i + j) % 2 ? C.orange : C.yellow); yield .09; }
      yield .8; e.breath = false; yield 1.6;
      yield* a.move(e, 'lash', { wind: .6 }); for (let i = 0; i < 3; i++) { a.fan(a.from(e, 'mouth'), 5, 1.2, 140, 'needle', C.pink); yield .3; }
    }
  };

  // ---------- waves ----------
  WAVES[3] = 'wasp a6 1|wasp b6 3|moth h2 5|pod 1|seedpod s4 5|splitter l3 4|beetle h1 6|wasp v7 2|moth h3 3|mini mini_spider|pod 1|beetle h2 4|seedpod s5 2|wasp h5 4|moth a2 2|splitter s5 4';
  WAVES[4] = 'icicle s5 3|icicle s6 3|sniper h2 3|pod 1|plow h1 6|relay h1 6|icicle s8 1|sniper h2 4|plow h1 3|mini mini_mammoth|pod 1|relay h1 2|icicle s8 4|plow h2 3|sniper h3 1|relay l1 5';
  WAVES[5] = 'ember s8 3|ember s10 4|ladle h1 5|pod 1|stomper h1 5|bomber l2 3|ember s10 2|ladle h2 6|stomper h2 3|mini mini_salamander|pod 1|bomber v3 4|ember s10 1|ladle h1 4|stomper h1 2|ember s10 4';
}
