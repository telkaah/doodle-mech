// The casts of levels 1 to 3: models, joints, movement, fire, elites and waves.
{
  const P = Math.PI, { DOWN, C } = PAT, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;
  // a model and its rig in one go: verbs before the first k.j() are the body
  const make = (name, pal, fn, def) => { defModel(name, pal, () => {}, { group: 'enemies' }); rig(name, { ...def, extra: fn }); };
  // turn both sides the same way on screen
  const same = (p, j, o) => { p(j + '+', o); p(j + '-', { ...o, r: -(o.r || 0), x: -(o.x || 0) }); };
  const shoot = (at, color, wind, w, s, lit, r = 6, more) => ({ wind, hit: .08, rest: .3, w, s, lit, charge: [{ at, color, r }], ...more });
  const gearSpin = (t, k) => (t * k) % (P * 2);

  // ======================= level 1: Scrapyard =======================
  // ---------- tyre: rolls in from the side and bounces its way down ----------
  make('tyre', { a: '#2b2a33', b: '#ffb52e', c: '#e8ecf4', d: '#15141c', g: '#ff4f4f' }, k => {
    k.j('wheel'); k.s('d', 5, 0, 0, 19, 15.5, 11); k.d('a', 8, 0, 0, 15.5, 16); k.d('d', 9, 0, 0, 10.5, 14);
    k.j('hub'); k.d('c', 11, 0, 0, 8.5, 12); k.b('b', 13, 0, 0, 15, 3.6); k.b('b', 13, 0, 0, 3.6, 15); k.d('g', 15, 0, 0, 2.8, 8);
  }, {
    joints: { wheel: { at: [0, 0] }, hub: { at: [0, 0], in: 'wheel' } },
    idle(p, t, e) { const sq = e.squash || 0; p('wheel', { r: e.roll !== undefined ? e.roll : gearSpin(t, 6) }); p('body', { sx: -sq * .3, sy: sq * .18, y: -abs(sin(t * 11)) * 1.5 }); }
  });
  // ---------- grabber: a crane claw on a long cable ----------
  make('grabber', { a: '#ffb52e', b: '#c96f12', c: '#e8ecf4', d: '#2c2a36', w: '#aab6c9', g: '#ff4f4f' }, k => {
    k.j('cable'); k.b('d', 3, 0, -36, 3.4, 48);
    k.j('head'); k.p('b', 9, [-6, -15, 6, -15, 11, -6, 9, 3, -9, 3, -11, -6]); k.b('a', 11, 0, -6, 15, 8); k.b('d', 12, 0, -6, 15, 2.4); k.d('g', 14, 0, -1, 3, 8); k.d('w', 10, 0, -15, 3.5, 8);
    k.j('jaw'); k.m('a', 7, [5, -1, 14, -2, 22, 8, 21, 18, 12, 27, 15, 16, 14, 10, 8, 6]); k.m('c', 8, [21, 17, 12, 27, 16, 17]); k.D('d', 10, 8, 2, 2.8, 8);
  }, {
    joints: { cable: { at: [0, -12], z: 2 }, head: { at: [0, 0] }, jaw: { at: [8, 1] } },
    idle(p, t, e) {
      const sw = e.swing || 0, o = e.open === undefined ? .12 + .06 * sin(t * 3) : e.open;
      // the cable always reaches past the top of the screen
      p('cable', { sy: max(0, (e.y === undefined ? 30 : e.y + 70) / 48 - 1), r: -sw * .15 }); p('body', { r: sw * .3 + sin(t * 2.2) * .04 }); p('jaw', { r: -o * .9, x: o * 2 });
      p('head', { y: sin(t * 4) * .5 });
    },
    moves: { open: { wind: .8, hit: .1, rest: .3, lit: ['head'], w: { head: { s: .12 } }, s: {}, sfx: 'servo', hitSfx: 'punch' } }
  });
  // ---------- baler: a press that squeezes out a block of scrap ----------
  make('baler', { a: '#5f8f7e', b: '#34564e', c: '#ffc83d', d: '#252833', w: '#c3ccda', g: '#ff5a3c' }, k => {
    k.p('b', 8, [-15, -20, 15, -20, 17, -13, 17, 12, -17, 12, -17, -13]); k.b('d', 9, 0, -2, 22, 22); k.b('a', 13, 0, -15, 36, 10); k.b('c', 14, 0, -15, 20, 4); k.b('d', 15, -5, -15, 3, 4); k.b('d', 15, 5, -15, 3, 4); k.D('g', 15, 13, -15, 2.4, 8);
    k.j('ram'); k.m('w', 11, [7, -9, 14, -9, 14, 11, 7, 11, 10, 1]); k.m('a', 12, [13, -10, 23, -12, 25, -8, 25, 10, 23, 14, 13, 12]); k.m('c', 13, [19, -8, 22, -8, 22, 10, 19, 10]);
    k.j('lid'); k.b('a', 12, 0, 15, 30, 7); k.b('c', 13, -8, 15, 6, 7); k.b('c', 13, 8, 15, 6, 7);
    k.j('load'); k.b('w', 10, 0, -1, 13, 13); k.p('c', 11, [-6, -6, 1, -4, -2, 2, -6, 0]);
    k.j('stack'); k.m('d', 6, [9, -20, 15, -20, 16, -29, 10, -29]);
  }, {
    joints: { ram: { at: [12, 0] }, lid: { at: [0, 12] }, load: { at: [0, -1] }, stack: { at: [12, -20], z: 6 } },
    points: { chute: ['lid', 0, 20] },
    idle(p, t) { const q = sin(t * 3.4); p('body', { y: sin(t * 2) * 1.5, r: sin(t * 1.3) * .04 }); p('ram', { x: q * 1.2 }); p('lid', { y: max(0, sin(t * 6.8)) * 1.2 }); p('load', { r: sin(t * 2.2) * .2, s: .05 * q }); same(p, 'stack', { y: sin(t * 13) * 1.2 }); },
    moves: { press: { wind: .75, hit: .09, hold: .15, rest: .45, w: { ram: { x: 7 }, lid: { y: -2 }, load: { s: .3 }, body: { y: -5 } }, s: { ram: { x: -7 }, lid: { y: 9 }, load: { s: -.9 }, body: { y: 5 } }, lit: ['load', 'stack'], sfx: 'servo', hitSfx: 'slam', shake: 3, live(p, t) { p('body', { x: sin(t * 60) }); } } }
  });
  make('cube', { a: '#a8714f', b: '#6d5a63', c: '#c3ccda', d: '#33262c', w: '#8d97ab', g: '#ffb52e' }, k => {
    k.j('block'); k.p('b', 8, [-13, -11, -9, -14, 12, -13, 14, -9, 13, 12, 9, 14, -12, 13, -14, 9]); k.p('a', 10, [-12, -12, 1, -11, -3, 0, -12, -2]); k.p('w', 10, [3, -10, 12, -11, 12, 1, 1, -1]); k.p('c', 11, [-11, 3, -1, 2, 2, 11, -9, 11]); k.p('a', 10, [4, 3, 11, 4, 11, 11, 5, 12]); k.b('d', 12, -5, 0, 3, 27); k.b('d', 12, 6, 0, 3, 27);
  }, { joints: { block: { at: [0, 0] } }, idle(p, t, e) { p('block', { r: e.spin || 0 }); } });

  // ---------- elite: the yard crane ----------
  make('mini_magnet', { a: '#ffb52e', b: '#b8640f', c: '#d94436', d: '#272530', w: '#c3ccda', g: '#63e8ff' }, k => {
    k.p('d', 4, [-46, -44, -30, -46, -28, -4, -44, -2]); k.p('d', 4, [46, -44, 30, -46, 28, -4, 44, -2]);
    k.p('b', 8, [-30, -40, 30, -40, 34, -14, 18, -4, -18, -4, -34, -14]); k.p('a', 10, [-26, -37, 2, -37, 2, -12, -28, -16]); k.p('d', 12, [6, -33, 24, -33, 26, -18, 8, -16]); k.p('g', 13, [9, -30, 21, -30, 22, -22, 10, -21]);
    k.b('c', 12, 0, -45, 40, 11); k.b('w', 13, -10, -45, 6, 11); k.b('w', 13, 10, -45, 6, 11);
    k.j('track'); k.m('w', 6, [31, -40, 45, -38, 45, -34, 31, -36]); k.m('w', 6, [30, -28, 44, -26, 44, -22, 30, -24]); k.m('w', 6, [29, -16, 43, -14, 43, -10, 29, -12]);
    k.j('boom'); k.p('a', 16, [-9, -20, 9, -20, 6, 34, -6, 34]); k.p('d', 17, [-5, -12, 5, -12, -4, 4]); k.p('d', 17, [5, 2, 4, 18, -4, 10]); k.p('d', 17, [-4, 18, 4, 31, -4, 31]); k.d('c', 19, 0, -18, 8, 10); k.d('w', 20, 0, 33, 6, 10);
    k.j('cable'); k.B('d', 9, 4, 40, 2.6, 14);
    k.j('disc'); k.d('d', 18, 0, 52, 25, 18, 15); k.d('c', 20, 0, 51, 21, 18, 12); k.d('w', 22, 0, 51, 13, 14, 8); k.d('g', 24, 0, 51, 6, 12, 4.5); k.D('w', 23, 17, 51, 2.6, 8);
    k.j('scrap'); k.p('w', 25, [-20, 55, -9, 50, -6, 62, -16, 65]); k.p('b', 26, [-7, 58, 7, 54, 12, 66, -2, 70]); k.p('c', 25, [10, 52, 21, 55, 17, 65, 8, 61]); k.p('d', 27, [-2, 61, 4, 60, 3, 75, -1, 74]);
  }, {
    joints: { track: { at: [36, -25], z: 5 }, boom: { at: [0, -18] }, cable: { at: [0, 33], in: 'boom', z: 9 }, disc: { at: [0, 50], in: 'boom' }, scrap: { at: [0, 58], in: 'disc' } },
    hits: [[0, -24, 26], [0, 10, 9, 'boom'], [0, 52, 21, 'disc']],
    points: { disc: ['disc', 0, 53], cab: ['body', 0, -20] },
    idle(p, t, e) {
      const l = e.lean || 0, load = e.load || 0;
      p('body', { y: sin(t * 1.8) * 1.5, r: l * .05, ry: l * .2 }); p('track', { y: (t * 20) % 6 - 3 }); p('boom', { r: sin(t * 1.3) * .14 - l * .2 }); p('disc', { r: sin(t * 2.1 - 1) * .12, y: sin(t * 2.6) * 1.2 });
      p('scrap', { s: load - 1 + .001, r: sin(t * 8) * .12 * load });
    },
    moves: {
      intro: { wind: 1.1, hit: .14, hold: .2, rest: .5, w: { boom: { r: -1.1 }, body: { s: -.06 } }, s: { boom: { r: .5 }, disc: { s: .2 }, body: { s: .05 } }, lit: ['disc'], sfx: 'servo', hitSfx: 'roar', shake: 5 },
      // boom cocks to one side, then whips across
      fling: { wind: .8, hit: .14, hold: 1, rest: .5, w: { 'boom': { r: 1.15 }, disc: { r: .4 }, body: { r: -.08 } }, s: { boom: { r: -1 }, disc: { r: -.4 }, body: { r: .08 } }, lit: ['disc'], charge: [{ at: 'disc', color: '#ff6a13', r: 10 }], sfx: 'servo', hitSfx: 'swing', live(p, t, a) { p('boom', { r: min(1, t / a.hold) * 2 }); } },
      pulse: { wind: .7, hit: .1, hold: .2, rest: .4, w: { disc: { s: -.2, y: -6 }, boom: { r: 0 }, body: { y: -6 } }, s: { disc: { s: .35, y: 4 }, body: { y: 4 } }, lit: ['disc'], charge: [{ at: 'disc', color: '#12b5f5', r: 18 }], sfx: 'charge', hitSfx: 'zap', shake: 4, live(p, t) { p('disc', { x: sin(t * 55) * 1.5 }); } },
      // the disc winds up, then runs out on its cables onto the marked spot
      drop: { wind: .95, hit: .12, hold: .35, rest: .8, w: { disc: { y: -12, s: .12 }, cable: { sy: -.7 }, body: { y: -8 } }, s: { disc: { y: 140, s: .1 }, cable: { sy: 10 }, body: { y: 10 } }, lit: ['disc'], sfx: 'servo', hitSfx: 'slam', shake: 9 }
    }
  });

  Object.assign(FOES, {
    tyre: { hp: 36, r: 16, v: 4, ground: false, step(e, dt, a) {
      if (e.vx === undefined) { e.vx = (e.x < 0 ? 1 : e.x > W ? -1 : e.x < 240 ? 1 : -1) * 125; e.vy = 28; e.roll = 0; e.squash = 0; }
      e.vy = min(150, e.vy + 26 * dt); e.x += e.vx * dt; e.y += e.vy * dt; e.roll = (e.roll + e.vx * dt / 17) % (P * 2); e.squash = max(0, e.squash - dt * 5);
      if ((e.x < 18 && e.vx < 0) || (e.x > W - 18 && e.vx > 0)) { e.vx = -e.vx; e.squash = 1; e.vy += 22; a.burst(e.x + (e.vx > 0 ? -16 : 16), e.y, 6, '#ffd37a', 110, 3); a.sfx('punch'); }
    } },
    grabber: { hp: 60, r: 16, v: 6, step(e, dt, a) {
      if (e.st === undefined) { e.st = 0; e.q = 0; e.open = .15; e.x = clamp(e.x, 60, W - 60); e.y = -40; e.hy = 110 + (e.seed * 17) % 70; }
      e.q += dt; const px = e.x;
      if (e.st === 0) { e.y += (e.hy - e.y) * min(1, 3 * dt); if (e.q > 1.1) { e.st = 1; e.q = 0; e.fx = e.x; e.fy = e.y; e.gx = clamp(a.px(), 40, W - 40); e.gy = clamp(a.p.y, 240, 600); a.mark({ x: e.gx, y: e.gy, r: 30, t: 1, hit: .12 }); a.act(e, 'open'); } }
      else if (e.st === 1) { e.open = min(1, e.q * 3); if (e.q < .75) { e.x = e.fx + (e.gx - e.fx) * min(1, e.q / .7) * .9; e.y = e.fy - sin(min(1, e.q / .7) * P / 2) * 14; } else { const k = min(1, (e.q - .75) / .25); e.x = lerp(e.fx + (e.gx - e.fx) * .9, e.gx, k); e.y = lerp(e.fy - 14, e.gy - 8, k * k); } if (e.q > 1) { e.st = 2; e.q = 0; e.open = 0; a.burst(e.gx, e.gy + 8, 10, '#ffd37a', 130, 3); } }
      else if (e.st === 2) { e.open = 0; if (e.q > .35) { e.st = 3; e.q = 0; e.spd = 30; } }
      else { e.open = .1; e.spd = min(330, e.spd + 500 * dt); e.y -= e.spd * dt; if (e.y < -50) e.gone = true; }
      e.swing = (e.swing || 0) + (clamp((e.x - px) / max(dt, .001) / 200, -1, 1) - (e.swing || 0)) * min(1, 6 * dt);
    } },
    baler: { hp: 115, r: 21, v: 9, kids: ['cube'], step(e, dt) { e.y += (e.y < 70 ? 90 : 52) * dt; e.x += sin(e.t * .9 + e.seed) * 14 * dt; } },
    cube: { hp: 70, r: 14, v: 1, step(e, dt) { e.spd = min(175, (e.spd || 20) + 260 * dt); e.y += e.spd * dt; e.spin = ((e.spin || 0) + dt * (e.seed > 3 ? 1.6 : -1.6)) % (P * 2); } },
    mini_magnet: { hp: 690, r: 38, v: 60, mini: true, name: 'Yard Crane' }
  });

  FIRE.baler = function* (e, a) { yield .9; while (true) { if (e.y > 20 && e.y < 400) { yield* a.move(e, 'press'); const q = a.from(e, 'chute'); a.spawn('cube', q.x, q.y); a.burst(q.x, q.y, 8, '#ffd37a', 120, 3); yield 2.4; } else yield .3; } };
  MINIS.mini_magnet = function* (e, a) {
    yield* a.move(e, 'intro'); yield .3;
    let s = 1, n = 0; while (true) {
      a.go(e, 240 + s * 90, 120); s = -s;
      // hoist a load, then sling it in a sweeping arc
      for (let t = 0; t < 1; t += .125) { e.load = t + .125; yield .08; }
      yield* a.move(e, 'fling', { side: 1 });
      for (let i = 0; i < 14; i++) { const q = a.from(e, 'disc'), g = DOWN - .95 + (s > 0 ? i : 13 - i) * .146; a.shot(q.x, q.y, g, 130 + (i % 3) * 22, 'shard', i % 3 ? C.orange : C.yellow); e.load = 1 - i / 14; yield .07; }
      e.load = 0; yield .8;
      for (let i = 0; i < 2; i++) { yield* a.move(e, 'pulse', { wind: i ? .4 : .7 }); a.ring(a.from(e, 'disc'), 14, 105 + i * 15, 'ring', C.cyan, i * .22); yield .35; }
      yield .5;
      const x = a.px(); a.go(e, x, 125, 4); yield .8;
      a.mark({ r: 40, t: 1.07, on: e, dy: 192, hit: .2 }); yield* a.move(e, 'drop'); a.ring({ x: e.x, y: e.y + 192 }, 10, 110, 'orb', C.orange, .3); yield 1.3;
    }
  };

  WAVES[0] = 'drone v5 3|drone l4 3.5|drone a5 1.5|drone b5 3.5|tyre a2 4|pod 1|grabber h2 4|drone v7 3|tyre b3 4|tank l2 4|mini mini_magnet|pod 1|baler c1 4|drone a6 .8|drone b6 3|grabber h3 3|tank l3 2|tyre a3 4';

  // ======================= level 2: Harbour =======================
  // ---------- skiff: a fast narrow boat that weaves and leaves a wake of shot ----------
  make('skiff', { a: '#e8454a', b: '#8e2530', c: '#f4f7fb', d: '#1d2236', w: '#d7deea', g: '#ffe35a' }, k => {
    k.j('foam'); k.m('c', 1, [5, -18, 12, -30, 14, -40, 8, -33]); k.m('c', 1, [9, -6, 18, -16, 21, -27, 13, -18]);
    k.j('hull'); k.p('b', 6, [-10, -20, 10, -20, 12, -4, 8, 14, 0, 30, -8, 14, -12, -4]); k.p('a', 8, [-7, -18, 7, -18, 9, -4, 5, 13, 0, 24, -5, 13, -9, -4]); k.p('c', 10, [-1.6, 6, 1.6, 6, 0, 22]);
    k.j('cabin'); k.p('c', 13, [-6, -9, 6, -9, 5, 4, 0, 7, -5, 4]); k.b('d', 15, 0, 0, 8, 3); k.d('g', 16, 0, -5, 2.4, 8);
    k.j('motor'); k.m('d', 9, [2, -26, 8, -26, 8, -18, 2, -18]); k.m('w', 10, [3, -30, 7, -30, 6, -26, 4, -26]);
  }, {
    joints: { foam: { at: [0, -18], z: 1 }, hull: { at: [0, 0] }, cabin: { at: [0, -2] }, motor: { at: [5, -20], z: 9.5 } },
    points: { stern: ['body', 0, -22] },
    idle(p, t, e) { const f = sin(t * 17); p('body', { y: sin(t * 5) * .8, ry: -(e.lean || 0) * .45 }); same(p, 'foam', { r: f * .06 }); p('foam', { sy: .2 * sin(t * 23), sx: .12 * f }); p('motor', { y: sin(t * 40) * .8 }); p('cabin', { x: (e.lean || 0) * 1.5 }); },
    moves: { shoot: shoot('stern', C.yellow, .4, { motor: { s: .45, y: -3 }, cabin: { y: 3 }, hull: { sy: -.08 } }, { motor: { s: .2, y: 2 }, cabin: { y: -2 }, hull: { sy: .06 } }, ['motor', 'cabin']) }
  });
  // ---------- puffer: swells when hurt or crowded, then throws its spines ----------
  make('puffer', { a: '#ffd23f', b: '#e0861a', c: '#fff4d0', d: '#3a2430', w: '#ffffff', g: '#ff4f4f' }, k => {
    k.j('spines'); k.s('d', 3, 0, 0, 23, 13, 12, .26);
    k.j('tail'); k.p('b', 4, [-3, -12, 3, -12, 11, -25, 0, -21, -11, -25]);
    k.j('fin'); k.m('b', 5, [13, -4, 25, -9, 23, 5, 13, 4]);
    k.j('belly'); k.d('a', 9, 0, 0, 15, 16); k.d('b', 10, 0, -6, 9, 10, 6); k.D('b', 10.5, 9, 0, 2.2, 6);
    k.j('eye'); k.D('w', 13, 7, 7, 4.4, 10); k.D('d', 14, 7, 8, 2.2, 8);
    k.j('mouth'); k.d('d', 12, 0, 12, 4, 10, 3); k.d('g', 13, 0, 12, 2, 8);
  }, {
    joints: { spines: { at: [0, 0] }, tail: { at: [0, -13] }, fin: { at: [13, 0] }, belly: { at: [0, 0] }, eye: { at: [0, 7], in: 'belly' }, mouth: { at: [0, 12], in: 'belly' } },
    points: { core: ['body', 0, 0] },
    idle(p, t, e) {
      const s = e.sw || 0, q = sin(t * (4 + s * 10)); p('body', { y: sin(t * 2.3) * 2, r: sin(t * 1.4) * .08 + (s > .7 ? sin(t * 40) * .05 : 0), s: s * .3 + .02 * q });
      p('spines', { s: -.3 + s * .38, r: sin(t * .9) * .15 }); same(p, 'fin', { r: sin(t * 8) * .12 }); p('fin', { r: sin(t * 9) * .25 }); p('tail', { r: sin(t * 7) * .3 }); p('mouth', { s: s * .5 + .15 * q }); p('eye', { x: (e.lx || 0) * .8, s: s * .12 });
    },
    moves: { burst: { wind: .6, hit: .08, hold: .1, rest: .45, w: { body: { s: .14 }, spines: { s: -.18 }, fin: { r: -.5 }, mouth: { s: .4 } }, s: { body: { s: -.18 }, spines: { s: .55 }, fin: { r: .4 } }, lit: ['belly', 'mouth'], charge: [{ at: 'core', color: '#ffb700', r: 9 }], sfx: 'charge', hitSfx: 'zap' } }
  });
  // ---------- torpedo: lines up, then runs its lane ----------
  make('torpedo', { a: '#aab6c9', b: '#4a5470', c: '#ff4a3c', d: '#171a2a', g: '#ffe35a' }, k => {
    k.j('tail'); k.m('c', 4, [2, -14, 10, -25, 8, -12, 3, -9]); k.p('b', 5, [-2, -15, 2, -15, 1, -23, -1, -23]);
    k.j('fins'); k.m('b', 5, [4, -2, 13, -8, 11, 3, 5, 5]);
    k.j('shell'); k.p('a', 9, [-4, -15, 4, -15, 7, -3, 7, 9, 4, 14, -4, 14, -7, 9, -7, -3]); k.p('c', 11, [-6, 10, 6, 10, 4, 16, 0, 20, -4, 16]); k.b('d', 11, 0, -6, 11, 3); k.D('g', 13, 3.4, 6, 2, 8);
  }, {
    joints: { tail: { at: [0, -12] }, fins: { at: [5, 0] }, shell: { at: [0, 0] } },
    idle(p, t, e) { const go = e.st === 1; p('tail', { r: sin(t * (go ? 34 : 11)) * (go ? .3 : .45) }); p('shell', { r: sin(t * (go ? 34 : 11) + 2) * .05, sy: go ? .1 : 0 }); same(p, 'fins', { r: sin(t * 7) * .1 }); p('fins', { r: go ? -.35 : sin(t * 5) * .15 }); p('body', { x: !go ? sin(t * 45) * .7 : 0 }); }
  });

  Object.assign(FOES, {
    skiff: { hp: 55, r: 14, v: 6, step(e, dt) {
      if (e.cx === undefined) { e.cx = clamp(e.x, 120, 360); e.ph = e.x < 240 ? 0 : P; e.q = 0; e.x = e.cx; }
      e.q += dt; const px = e.x; e.x = e.cx + sin(e.q * 1.7 + e.ph) * 95 * min(1, e.q); const vy = e.y < 40 ? 110 : 64; e.y += vy * dt;
      e.rot = -Math.atan2((e.x - px) / max(dt, .001), vy * 2.2) * .8; e.lean = clamp((e.x - px) / max(dt, .001) / 140, -1, 1);
    } },
    puffer: { hp: 70, r: 17, v: 7, step(e, dt, a) {
      if (e.q === undefined) { e.q = 0; e.sw = 0; e.cool = 1.2; e.hy = 100 + (e.seed * 29) % 110; e.x0 = e.x = clamp(e.x, 50, W - 50); }
      e.q += dt; e.cool -= dt;
      if (e.q < 11) { e.y += (e.hy + sin(e.q * 1.3 + e.seed) * 28 - e.y) * min(1, 1.6 * dt); e.x += sin(e.q * .8 + e.seed * 2) * 30 * dt; } else { e.y -= 110 * dt; if (e.y < -40) e.gone = true; }
      const near = clamp(1 - (Math.hypot(a.p.x - e.x, a.p.y - e.y) - 90) / 150);
      if (e.full) e.sw = 1; else if (e.cool > 0) e.sw = max(0, e.sw - dt * 3); else e.sw = clamp(max(e.sw + dt * (.25 + near * 1.1), (1 - e.hp / e.max) * 1.4));
      e.r = 17 * (1 + e.sw * .3);
    } },
    torpedo: { hp: 11, r: 10, v: 2, step(e, dt, a) {
      if (e.st === undefined) { e.st = 0; e.q = 0; e.x = clamp(e.x, 24, W - 24); e.y = -26; }
      e.q += dt;
      if (e.st === 0) { e.y += (30 - e.y) * min(1, 8 * dt); if (!e.lined && e.q > .2) { e.lined = true; a.laser(e, { w: 3, warn: .75, life: 0 }); } if (e.q > 1) { e.st = 1; e.spd = 90; a.sfx('missile'); } }
      else { e.spd = min(330, e.spd + 700 * dt); e.y += e.spd * dt; if (Math.random() < dt * 25) a.burst(e.x, e.y - 20, 1, '#dff6ff', 30, 4); }
    } }
  });

  FIRE.skiff = function* (e, a) { yield .6; while (true) { if (e.y > 20 && e.y < 380) { yield* a.move(e, 'shoot'); const q = a.from(e, 'stern'); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) a.shot(q.x, q.y, DOWN + s * (1.05 + i * .4), 88 + i * 8, 'orb', i ? C.cyan : C.yellow); yield .75; } else yield .3; } };
  FIRE.puffer = function* (e, a) { while (true) { yield .1; if (e.sw >= 1 && e.y > 20 && e.y < 420) { e.full = true; yield* a.move(e, 'burst'); a.ring(a.from(e, 'core'), 12, 120, 'needle', C.orange, e.seed); e.full = false; e.cool = 2; e.sw = .5; } } };

  WAVES[1] = 'torpedo l4 2.5|torpedo v5 3.5|jelly h3 4|skiff h2 4|mine s6 3|pod 1|puffer c1 4|torpedo s8 3|skiff a1 1|skiff b1 3.5|jelly h3 3|mini mini_crab|pod 1|mine s8 2|torpedo s6 4|puffer h2 4|jelly h4 1|torpedo l5 3|skiff h3 4';

  // ======================= level 3: Rust Canyon =======================
  // ---------- scarab: a beetle that pushes its ball ahead of it, a moving wall ----------
  make('scarab', { a: '#2fb8a8', b: '#17635f', c: '#e8ffd8', d: '#1a1528', w: '#8ff0d8', g: '#ffe35a' }, k => {
    k.j('leg1'); k.m('d', 3, [8, -8, 18, -16, 23, -13, 21, -10, 18, -12, 10, -4]);
    k.j('leg2'); k.m('d', 3.1, [10, -1, 22, -3, 27, 4, 23, 4, 20, 1, 10, 3]);
    k.j('leg3'); k.m('d', 3.2, [8, 7, 17, 10, 17, 24, 13, 24, 13, 14, 6, 11]);
    k.j('shell'); k.m('a', 9, [.8, -19, 9, -17, 14, -8, 13, 3, 7, 8, .8, 8]); k.m('w', 11, [4, -15, 8, -14, 11, -7, 9, -5]);
    k.j('head'); k.p('b', 10, [-10, 7, 10, 7, 8, 15, -8, 15]); k.p('b', 12, [-2.5, 12, 2.5, 12, 0, 22]); k.D('g', 13, 5.5, 11, 2.4, 8);
  }, {
    joints: { leg1: { at: [9, -6] }, leg2: { at: [10, 1] }, leg3: { at: [8, 8] }, shell: { at: [0, -16], mirror: true }, head: { at: [0, 9] } },
    points: { flank: ['shell', 12, -2] },
    idle(p, t, e) { const w = t * 11; for (let i = 1; i <= 3; i++) { p('leg' + i + '+', { r: sin(w - i * 2) * .22 }); p('leg' + i + '-', { r: sin(w - i * 2 + P) * .22 }); } p('body', { x: sin(w) * .9, y: abs(sin(w)) * .8 }); same(p, 'shell', { r: sin(t * 2) * .02 }); p('shell', { r: -max(0, sin(t * 1.7)) * .06 }); p('head', { y: sin(t * 5.5) * 1.2, x: (e.lx || 0) * 1.5 }); },
    moves: { shoot: shoot('flank', C.green, .55, { shell: { r: -.65, x: 2 }, head: { y: -3 } }, { shell: { r: -.8, x: 3 }, head: { y: 3 } }, ['shell'], 5) }
  });
  make('dungball', { a: '#7a4a3c', b: '#4c2b2c', c: '#c58a5a', d: '#24141c', w: '#e8c493', g: '#ffe35a' }, k => {
    k.j('ball'); k.d('d', 6, 0, 0, 17, 14); k.d('a', 9, 0, 0, 14.5, 11); k.p('b', 11, [-12, -3, -3, -8, 2, -1, -5, 5]); k.p('c', 11, [1, -12, 9, -8, 7, -2, 0, -5]); k.p('w', 12, [-8, -9, -3, -11, -4, -7]); k.p('b', 11, [3, 4, 11, 2, 8, 11, 2, 12]); k.d('d', 12, -3, 8, 2.4, 6);
  }, { joints: { ball: { at: [0, 0] } }, idle(p, t, e) { p('ball', { r: e.roll !== undefined ? e.roll : gearSpin(t, 3) }); } });

  // ---------- buzzard: wheels overhead with its flock, then folds and stoops ----------
  make('buzzard', { a: '#9a7ad8', b: '#5a3f94', c: '#f4efe6', d: '#161024', w: '#ff6a5a', g: '#ffe35a' }, k => {
    k.j('wing'); k.m('a', 6, [4, -6, 15, -12, 25, -9, 29, -2, 14, 2, 5, 4]); k.m('b', 5, [14, -2, 33, -6, 27, 0, 32, 3, 23, 4, 26, 9, 17, 6, 18, 11, 11, 5]);
    k.j('tail'); k.p('b', 4, [-4, -9, 4, -9, 8, -20, 3, -17, 0, -22, -3, -17, -8, -20]);
    k.j('torso'); k.d('b', 8, 0, -1, 6.5, 10, 11); k.p('c', 10, [-7, 3, -3, 5, 0, 3, 3, 5, 7, 3, 4, 9, -4, 9]);
    k.j('head'); k.d('w', 12, 0, 12, 4.4, 10); k.p('g', 13, [-2.4, 14, 2.4, 14, .6, 21, -2, 18]); k.D('d', 14, 2.2, 11, 1.2, 6);
  }, {
    joints: { wing: { at: [4, -2] }, tail: { at: [0, -9] }, torso: { at: [0, 0] }, head: { at: [0, 7] } },
    idle(p, t, e) {
      const f = e.fold || 0, flap = sin(t * 5 + (e.seed || 0) * 3);
      // soaring: slow deep beats; folded: swept back into an arrow
      p('wing', { r: flap * .22 * (1 - f) - 1.05 * f, sx: (-.08 * abs(flap)) * (1 - f) - .25 * f, x: f }); p('tail', { sy: .3 * f, r: sin(t * 3) * .12 * (1 - f) }); p('head', { y: f * 4 + sin(t * 2.4) * (1 - f), x: (e.lx || 0) * 2 * (1 - f) }); p('body', { y: -flap * 1.2 * (1 - f), ry: (e.lean || 0) * .4 * (1 - f), x: f === 1 ? 0 : sin(t * 50) * f * 1.2, g: f * .25 });
    }
  });

  // ---------- turret: a gun inside a rock-and-cactus shell ----------
  make('turret', { a: '#3f9a62', b: '#22603f', c: '#e9ffd0', d: '#1c1826', w: '#c9b8a8', g: '#ff3d7a' }, k => {
    k.j('base'); k.d('w', 2, 0, 0, 22, 9); k.d('d', 4, 0, 0, 16, 12);
    k.j('gun'); k.d('w', 8, 0, 0, 8.5, 10); k.B('d', 9, 3.2, 10, 3.4, 16); k.d('g', 11, 0, 0, 3.6, 8);
    for (const [n, x, y] of [['n', 0, -1], ['e', 1, 0], ['s', 0, 1], ['w', -1, 0]]) {
      const turn = pts => { const o = []; for (let i = 0; i < pts.length; i += 2) { const u = pts[i], v = pts[i + 1]; o.push(x * u - y * v, y * u + x * v); } return o; };
      k.j('p' + n); k.p('b', 13, turn([1, 0, 11, -14, 18, -9, 21, 0, 18, 9, 11, 14])); k.p('a', 15, turn([3, 0, 11, -10, 17, 0, 11, 10])); k.p('c', 16, turn([18, -5, 25, -7, 20, -2]));
    }
  }, {
    joints: { base: { at: [0, 0], z: 2 }, gun: { at: [0, 0], z: 9 }, pn: { at: [0, -12], mirror: false }, pe: { at: [12, 0], mirror: false }, ps: { at: [0, 12], mirror: false }, pw: { at: [-12, 0], mirror: false } },
    points: { muzzle: ['gun', 0, 19] },
    idle(p, t, e) {
      const o = e.o === undefined ? .5 + .5 * sin(t) : e.o, br = .6 * sin(t * 3) * (1 - o);
      p('pn', { y: -13 * o - br, r: .25 * o }); p('pe', { x: 13 * o + br, r: .25 * o }); p('ps', { y: 13 * o + br, r: .25 * o }); p('pw', { x: -13 * o - br, r: .25 * o });
      p('gun', { r: e.ang !== undefined ? e.ang - DOWN : -Math.atan2(e.lx || 0, e.ly ?? 1), s: o * .15 - .15, g: o * .3 });
    },
    moves: { shoot: { wind: .5, hit: .1, rest: .3, w: {}, s: {}, lit: ['gun'], charge: [{ at: 'muzzle', color: '#ff2f7d', r: 8 }], sfx: 'servo' } }
  });

  // ---------- elite: the burrowing drill ----------
  make('mini_drill', { a: '#4fb6c4', b: '#27687c', c: '#ffc83d', d: '#1f1a2c', w: '#dbe4f2', g: '#ff4f6a' }, k => {
    k.j('track'); k.m('d', 5, [20, -36, 36, -34, 38, 8, 22, 12]);
    k.j('cleat'); k.m('w', 7, [23, -30, 36, -28, 36, -24, 23, -26]); k.m('w', 7, [23, -18, 37, -16, 37, -12, 23, -14]); k.m('w', 7, [23, -6, 37, -4, 37, 0, 23, -2]);
    k.j('arm'); k.m('b', 8, [20, -4, 34, 2, 42, 14, 35, 18, 28, 9, 18, 6]); k.m('w', 9, [35, 14, 45, 13, 47, 29, 41, 22, 40, 33, 34, 22]);
    k.j('hull'); k.p('b', 12, [-20, -40, 20, -40, 26, -24, 24, 4, 14, 10, -14, 10, -24, 4, -26, -24]); k.p('a', 14, [-16, -36, 16, -36, 20, -23, 18, -2, -18, -2, -20, -23]); k.p('c', 15, [-16, -18, 16, -18, 17, -12, -17, -12]);
    k.j('eye'); k.d('d', 16, 0, -27, 8.5, 12); k.d('g', 18, 0, -27, 5, 10);
    k.j('stack'); k.D('d', 17, 13, -38, 5, 8); k.D('c', 18, 13, -38, 2.4, 8);
    k.j('collar'); k.p('d', 15, [-20, 2, 20, 2, 22, 13, -22, 13]); k.b('w', 16, -12, 7, 6, 7); k.b('w', 16, 0, 7, 6, 7); k.b('w', 16, 12, 7, 6, 7);
    k.j('bit'); k.p('w', 13, [-19, 12, 19, 12, 0, 56]);
    for (let i = 0; i < 4; i++) { k.j('t' + i); const y = 14 + i * 9.5, h = 18 * (1 - (y - 12) / 44); k.p(i % 2 ? 'b' : 'd', 14, [-h, y, h, y + 4, h - 2, y + 7.5, -h + 1, y + 3.5]); }
  }, {
    joints: { track: { at: [29, -13], z: 5 }, cleat: { at: [29, -13], z: 7 }, arm: { at: [21, 0] }, hull: { at: [0, -16] }, eye: { at: [0, -27] }, stack: { at: [13, -38] }, collar: { at: [0, 8] }, bit: { at: [0, 12], z: 13 }, t0: { at: [0, 16] }, t1: { at: [0, 25] }, t2: { at: [0, 35] }, t3: { at: [0, 44] } },
    hits: [[0, -20, 26], [0, 18, 15], [0, 40, 8, 'bit']],
    points: { tip: ['bit', 0, 56], eye: ['eye', 0, -27], claw: ['arm', 42, 30] },
    idle(p, t, e) {
      const u = e.under || 0, fast = e.drill || 0, turn = (t * (1.4 + fast * 5)) % 1;
      p('body', { s: -.999 * u, y: sin(t * 2) * 1.2 + sin(t * 47) * fast, r: u * 2.2 });
      p('cleat', { y: (t * 24) % 12 - 6 });
      // the flutes slide down the bit, so it seems to turn
      for (let i = 0; i < 4; i++) p('t' + i, { y: turn * 9.5, sx: -turn * .2 });
      p('bit', { x: sin(t * 60) * (.4 + fast) }); p('arm', { r: sin(t * 2.6) * .14 }); same(p, 'stack', { y: sin(t * 17) }); p('eye', { x: (e.lx || 0) * 2, y: (e.ly ?? 1) - .7, s: .08 * sin(t * 5) });
    },
    moves: {
      burst: { wind: .1, hit: .14, rest: .6, w: { arm: { r: .7 }, body: { s: -.3 } }, s: { arm: { r: -.9 }, body: { s: .18 }, bit: { sy: .2 } }, lit: ['bit'], sfx: 'slam', shake: 9 },
      // arms flare, the bit glows and spins up, then throws rock
      spin: { wind: .7, hit: .1, hold: 1.4, rest: .4, w: { arm: { r: -.8 }, bit: { sy: -.15, y: -4 }, collar: { s: .12 }, body: { y: -5 } }, s: { arm: { r: -.4 }, bit: { sy: .18, y: 3 }, body: { y: 4 } }, lit: ['bit', 'collar'], charge: [{ at: 'tip', color: '#ff6a13', r: 11 }], sfx: 'charge', hitSfx: 'punch', live(p, t) { p('body', { x: sin(t * 55) * 1.4 }); } },
      vent: { wind: .65, hit: .1, hold: .2, rest: .4, w: { stack: { s: .6, y: -5 }, eye: { s: .4 }, arm: { r: .5 } }, s: { stack: { s: .1, y: 6 }, arm: { r: -.7 }, body: { s: .08 } }, lit: ['eye', 'stack'], charge: [{ at: 'eye', color: '#ff2f7d', r: 14 }], sfx: 'charge', hitSfx: 'zap', shake: 4 },
      // claws draw up as it tips into the ground
      dig: { wind: .6, hit: .1, rest: .1, w: { arm: { r: -1.1 }, body: { y: -10, s: .06 } }, s: {}, lit: ['bit'], sfx: 'servo' }
    }
  });

  Object.assign(FOES, {
    scarab: { hp: 95, r: 17, v: 8, kids: ['dungball'], step(e, dt, a) {
      e.y += (e.y < 70 ? 95 : 52) * dt; e.x = clamp(e.x + cos(e.t * .9 + e.seed) * 34 * dt, 26, W - 26); e.lean = -sin(e.t * .9 + e.seed) * .3;
      if (!e.ball && e.y > -18) { e.ball = a.spawn('dungball', e.x, e.y + 32); e.ball.own = e; }
    } },
    dungball: { hp: 80, r: 16, v: 2, step(e, dt) {
      const o = e.own, y = e.y, x = e.x;
      if (o && o.alive && !o.gone) { e.x = o.x; e.y = o.y + 32; e.spd = 52; } else { e.spd = min(190, (e.spd || 52) + 160 * dt); e.y += e.spd * dt; }
      e.roll = ((e.roll || 0) + (e.y - y + e.x - x) / 15) % (P * 2);
    } },
    buzzard: { hp: 20, r: 13, v: 3, step(e, dt, a) {
      if (e.st === undefined) { e.st = 0; e.q = 0; e.fold = 0; e.ph = e.x / W * 5.6; e.wait = 2.6 + clamp(e.x / W) * 3.4; e.ox = e.x; e.oy = e.y; }
      e.q += dt; const px = e.x, py = e.y;
      if (e.st === 0) { const g = e.q * 1.5 + e.ph, k = min(1, e.q / 1.4); e.x = lerp(e.ox, 240 + cos(g) * 150, k); e.y = lerp(e.oy, 118 + sin(g) * 55, k); if (e.q > e.wait) { e.st = 1; e.q = 0; a.sfx('servo'); } }
      else if (e.st === 1) { e.fold = min(1, e.q * 2.2); e.y -= 24 * dt; e.ang = Math.atan2(a.p.y - e.y, a.p.x - e.x); e.rot = clamp(e.ang - DOWN, -1.2, 1.2) * e.fold; if (e.q > .65) { e.st = 2; e.ang = DOWN + e.rot; e.spd = 70; a.sfx('swing'); } }
      else { e.spd = min(285, e.spd + 420 * dt); e.x += cos(e.ang) * e.spd * dt; e.y += sin(e.ang) * e.spd * dt; if (e.y > H + 30 || e.x < -40 || e.x > W + 40) e.gone = true; }
      e.lean = e.st ? 0 : clamp((e.x - px) / max(dt, .001) / 200, -1, 1);
    } },
    turret: { hp: 62, r: 19, v: 6, ground: true, step(e, dt) {
      e.y += 57 * dt; if (e.o === undefined) { e.o = 0; e.x = clamp(e.x, 40, W - 40); }
      e.o = clamp(e.o + (e.open ? dt * 3.5 : -dt * 3.5)); if (e.o < .5) e.inv = .05;
    } },
    mini_drill: { hp: 720, r: 36, v: 60, mini: true, ground: true, name: 'Borer' }
  });

  FIRE.scarab = function* (e, a) { yield 1.2; while (true) { if (e.y > 20 && e.y < 380) { yield* a.move(e, 'shoot'); for (const s of [-1, 1]) { const q = a.from(e, s < 0 ? 'flank-' : 'flank+'); for (let i = 0; i < 2; i++) a.shot(q.x, q.y, DOWN - s * (.45 + i * .3), 105, 'shard', C.green); } yield 1.8; } else yield .3; } };
  FIRE.turret = function* (e, a) {
    yield .5; let s = e.seed > 3 ? 1 : -1; while (true) {
      if (e.y < 25 || e.y > 370) { yield .3; continue; }
      e.open = true; const g = a.aim(e); e.ang = g - s * .8; yield* a.move(e, 'shoot');
      for (let i = 0; i < 11; i++) { e.ang = g + s * (i * .16 - .8); const q = a.from(e, 'muzzle'); a.shot(q.x, q.y, e.ang, 105, 'orb', C.pink); yield .13; }
      s = -s; yield .25; e.open = false; e.ang = undefined; yield 1.5;
    }
  };
  MINIS.mini_drill = function* (e, a) {
    // travels under a dust circle; the circle strikes as it breaks the surface
    function* tunnel(x, y, t) {
      e.under = 1; e.inv = 99; a.mark({ on: e, r: 48, t, hit: .2 }); e.tx = x; e.ty = y; e.rate = 2.8;
      for (let q = 0; q < t - .1; q += .08) { a.burst(e.x + (Math.random() - .5) * 60, e.y + (Math.random() - .5) * 40, 2, q % .16 < .08 ? '#eeb468' : '#5b2438', 70, 6); yield .08; }
      e.under = 0; e.inv = 0; e.rate = 0; a.burst(e.x, e.y, 26, '#eeb468', 240, 7); a.burst(e.x, e.y, 12, '#5b2438', 170, 9); yield* a.move(e, 'burst'); a.ring(e, 14, 110, 'shard', C.orange, Math.random()); yield .5;
    }
    e.under = 1; yield* tunnel(240, 140, 1.4);
    let n = 0; while (true) {
      e.drill = 1; yield* a.move(e, 'spin');
      for (let i = 0; i < 12; i++) { const q = a.from(e, 'tip'), g = DOWN + sin(i * .55) * .7; for (const d of [-.32, .32]) a.shot(q.x, q.y, g + d, 140, 'shard', C.orange); yield .11; }
      e.drill = 0; yield .7;
      yield* a.move(e, 'vent'); a.ring(a.from(e, 'eye'), 18, 100, 'ring', C.pink, n * .17); yield .3; a.fan(a.from(e, 'eye'), 5, .9, 165, 'orb', C.yellow); yield .8;
      e.drill = 1; yield* a.move(e, 'dig'); e.inv = 99; for (let u = .15; u <= 1; u += .15) { e.under = min(1, u); a.burst(e.x, e.y + 20, 5, '#eeb468', 140, 6); yield .05; }
      // two dives in a row after the first round
      if (n++) yield* tunnel(a.px(), 180 + Math.random() * 180, 1.25); yield* tunnel(a.px(), 130 + Math.random() * 100, 1.35); e.drill = 0;
    }
  };

  WAVES[2] = 'buzzard v5 3|turret l2 3.5|snake c7 4|pod 1|scarab h2 4|buzzard l6 3|turret l3 3.5|scarab c1 1|buzzard v4 4|snake c9 3|mini mini_drill|pod 1|turret l2 1|buzzard a5 4|scarab h3 4|snake c8 1|turret l2 4|buzzard v7 3';
}
