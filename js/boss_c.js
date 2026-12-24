// Bosses of levels 7 to 9: skeleton, moves and attack patterns.
{
  const P = Math.PI, { DOWN, C, wall, drift, shape } = PAT;
  const ez = k => k * k * (3 - 2 * k);
  // how strongly a hand-aimed pose is applied during each stage of a move
  const weight = (st, k) => st === 'wind' ? ez(Math.min(1, k * 1.25)) : st === 'rest' ? 1 - ez(k) : 1;
  // a move with numbers of its own (aim angle, how far to spin): start it, wait for the strike
  function* cast(e, a, name, extra, o) { const m = a.act(e, name, o); Object.assign(m, extra); yield m.wind; if (m.m.hitSfx) a.sfx(m.m.hitSfx); if (m.m.shake) a.shake(m.m.shake); return m; }

  // ================= The Valkyrie Twins: feathered war maidens. One attacks while her sister covers. =================
  const lanceAim = (q, st, k, a) => { const w = weight(st, k), r = (a.turn || 0) * w; q('larm', { r: r * .45 }); q('lfore', { r: r * .25 }); q('lance', { r: r * .3 }); };
  rig('boss_valkyrie', {
    joints: {
      horn: { at: [8, -40], parts: [11, 12], z: 17.5 },
      wing: { at: [13, -10], z: 4 }, tip: { at: [46, -36], in: 'wing', z: 4.5 },
      mid: { at: [13, 0], parts: [2, 3], z: 6 }, vane: { at: [12, 10], parts: [4, 5], z: 5 },
      skirt: { at: [5, 14], z: 7.5 }, leg: { at: [10, 14], z: 2 }, shin: { at: [15, 36], in: 'leg', z: 2.5 },
      larm: { at: [15, -18], z: 12 }, lfore: { at: [30, -8], in: 'larm', z: 18 }, lance: { at: [30, 8], in: 'lfore', parts: [14, 15], z: 15.5 },
      sarm: { at: [-15, -18], z: 12.5 }, sfore: { at: [-29, -6], in: 'sarm', z: 13 }, shield: { at: [-32, 8], in: 'sfore', z: 17 }
    },
    drop: [0, 1, 6],
    extra(k) {
      // upper wing in two bones, so it can fold
      k.j('wing'); k.m('a', 4, [10, -18, 46, -48, 56, -38, 50, -18, 14, 2]); k.m('b', 5, [12, -17, 45, -46, 49, -41, 16, -12]);
      k.j('tip'); k.m('a', 4.6, [40, -42, 70, -66, 84, -58, 72, -30, 48, -18]); k.m('w', 4.2, [66, -40, 90, -42, 70, -30]); k.m('c', 4.1, [58, -28, 80, -20, 54, -18]); k.D('b', 5.4, 47, -36, 6.5);
      k.j('skirt'); k.m('c', 7, [0, 14, 11, 14, 19, 40, 5, 60, 0, 46]); k.m('b', 7.6, [2, 16, 9, 16, 10, 30, 4, 34]);
      k.j('leg'); k.m('d', 3, [6, 14, 15, 14, 19, 36, 12, 38]);
      k.j('shin'); k.m('a', 3.4, [11, 34, 20, 33, 23, 52, 18, 66, 13, 52]); k.D('b', 3.8, 15.5, 36, 5);
      k.j('larm'); k.p('d', 11, [12, -22, 21, -23, 34, -10, 27, -4]); k.d('b', 12.5, 17, -19, 8.5);
      k.j('lfore'); k.p('a', 13, [26, -10, 35, -9, 35, 8, 26, 7]); k.d('b', 18, 30, 8, 5.6);
      k.j('lance'); k.p('b', 16, [22, 20, 30, 12, 38, 20, 33, 24, 27, 24]); k.b('c', 15.5, 30, -22, 8, 6);
      k.j('sarm'); k.p('d', 11, [-12, -22, -21, -23, -34, -8, -27, -2]); k.d('b', 12.5, -17, -19, 8.5);
      k.j('sfore'); k.p('a', 13, [-25, -8, -34, -7, -36, 8, -28, 9]);
      k.j('shield'); k.d('b', 16, -33, 9, 15, 8); k.d('a', 17, -33, 9, 11, 8); k.d('g', 18, -33, 9, 4);
    },
    hits: [[0, -10, 24], [46, -32, 19, 'wing'], [68, -50, 13, 'tip'], [0, 30, 16], [-33, 9, 14, 'shield'], [30, 76, 10, 'lance']],
    points: { 'tip+': ['lance', 30, 88], wt: ['tip', 76, -56], gem: ['body', 0, -8], 'shield+': ['shield', -33, 9] },
    breaks: { 1: ['shield'], 2: ['vane', 'horn'] },
    idle(p, t, e) {
      const s = e.side || 1, beat = Math.sin(t * 5.2 + s), beat2 = Math.sin(t * 5.2 + s - .9), dive = clamp(((e.ty || 0) - (e.y || 0)) / 120);
      p('body', { y: -beat * 2.5, r: e.lean * .14, ry: e.lean * .3 });
      p('wing', { r: beat * .14, sx: -Math.max(0, -beat) * .1 }); p('tip', { r: beat2 * .2 }); p('mid', { r: Math.sin(t * 5.2 + s - .5) * .13 }); p('vane', { r: beat2 * .2 });
      p('skirt', { r: Math.sin(t * 2.6) * .07 + e.lean * .1 * (s > 0 ? 1 : 1), sy: Math.sin(t * 3.4) * .05 }); p('leg+', { r: Math.sin(t * 2.1) * .09 + e.lean * .12 }); p('leg-', { r: -Math.sin(t * 2.1 + 1.4) * .09 + e.lean * .12 }); p('shin', { r: Math.sin(t * 2.1 - 1) * .14 });
      p('larm', { r: -.05 + Math.sin(t * 1.9 + s) * .06 }); p('lance', { r: -.08 + Math.sin(t * 1.9 + s - .8) * .05 }); p('sarm', { r: Math.sin(t * 2.3) * .09 }); p('shield', { r: Math.sin(t * 1.3) * .2 });
      p('horn', { r: Math.sin(t * 2.7) * .04 });
      if (dive) { p('wing', { r: -.35 }, dive); p('leg', { r: -.08, y: -3 }, dive); }
    },
    moves: {
      intro: { wind: 1.15, hit: .18, rest: .7, w: { wing: { r: .9, sx: -.35 }, tip: { r: 1.5 }, mid: { r: .5, sx: -.3 }, vane: { r: .6 }, larm: { r: .35 }, sarm: { r: -.5 }, body: { y: 10, s: -.08 } }, s: { wing: { r: -.3, s: .08 }, tip: { r: -.25 }, mid: { r: -.1 }, larm: { r: -.9 }, lance: { r: -.3 }, body: { y: -6 } }, lit: ['horn', 'lance'], hitSfx: 'roar', shake: 6 },
      // wings draw up and back, shivering, then snap down and fling feathers from the tips
      feather: { wind: .6, hit: .09, rest: .45, w: { wing: { r: -.55, s: .12 }, tip: { r: -.5 }, mid: { r: -.45 }, body: { y: -10 }, leg: { r: .25 } }, s: { wing: { r: .5, sx: .08 }, tip: { r: .45 }, mid: { r: .35 }, body: { y: 8 }, leg: { r: -.2 } }, lit: ['tip'], charge: [{ at: 'wt', color: '#ff2f7d', r: 7 }], sfx: 'servo', hitSfx: 'swing' },
      // curls up, then spins like a top, shedding feathers in a spiral
      whirl: { wind: .8, hit: .1, hold: 2.2, rest: .55, w: { body: { r: -.9, s: -.1 }, wing: { r: .6, sx: -.2 }, tip: { r: 1.2 }, larm: { r: .3 }, sarm: { r: -.3 }, leg: { r: -.3 } }, s: { wing: { r: -.15, s: .1 }, tip: { r: -.2 }, mid: { s: .1 }, larm: { r: -1.3 }, sarm: { r: 1.3 }, skirt: { r: -.35 }, leg: { r: -.4 } }, lit: ['tip', 'lance'], charge: [{ at: 'gem', color: '#ffb700', r: 13 }], sfx: 'charge', hitSfx: 'swing', live(p, t) { p('body', { r: ez(clamp(t / 2.2)) * TAU * 3 }); p('wing', { r: Math.sin(t * 24) * .1 }); } },
      // levels the lance at you: sights down it, the other wing fanned out behind
      aim: { wind: .85, hit: .08, hold: 1.1, rest: .5, w: { larm: { x: -17, y: -12 }, lance: { y: -20, s: .15 }, sarm: { r: -.85, x: 13, y: 2 }, wing: { r: .12, sx: .12, s: .08 }, tip: { r: .3 }, mid: { r: -.3, s: .1 }, body: { y: -10 }, leg: { r: -.25 } }, s: { larm: { x: -19, y: 2 }, lance: { y: 6, s: .18 }, sarm: { r: -.7, x: 11 }, wing: { r: -.22, s: .1 }, tip: { r: .1 }, mid: { r: -.2 }, body: { y: -3 }, leg: { r: -.15 } }, lit: ['lance'], charge: [{ at: 'tip+', color: '#12b5f5', r: 13 }], sfx: 'charge', hitSfx: 'laser', always: lanceAim },
      // lance drawn far back overhead, then a whole-body lunge down the marked lane
      thrust: { wind: .9, hit: .09, hold: .4, rest: .6, w: { larm: { r: -.45, y: -18 }, lfore: { y: -13 }, lance: { y: -36, r: .2 }, sarm: { r: -.2, x: 4 }, body: { y: -28, r: .12 }, wing: { r: .42, s: .1 }, tip: { r: .25 }, mid: { r: .4 }, leg: { r: .4 } }, s: { larm: { r: .12, y: 8 }, lfore: { y: 8 }, lance: { y: 12, sy: .12 }, sarm: { r: -.2 }, body: { y: 12, sy: .05 }, wing: { r: -.75, sx: -.1 }, tip: { r: .6 }, leg: { r: -.15, sy: .1 } }, lit: ['lance'], sfx: 'servo', hitSfx: 'punch', shake: 5 },
      // climbs, spreads wide, folds her wings and stoops like a hawk
      dive: { wind: 1.05, hit: .12, hold: .65, rest: .7, w: { body: { y: -34, s: .1 }, wing: { r: -.08, s: .28, sx: .1 }, tip: { r: -.28 }, mid: { r: .05, s: .25 }, vane: { s: .25 }, larm: { r: -1 }, sarm: { r: 1.1 }, leg: { r: .3 } }, s: { body: { s: -.02, sy: .1 }, wing: { r: -.8, sx: -.25 }, tip: { r: 1.55 }, mid: { r: -.7, sx: -.25 }, vane: { r: -.5 }, larm: { r: .1 }, lance: { y: 10 }, sarm: { r: .1 }, leg: { sy: .12, r: -.05 } }, lit: ['lance', 'horn'], sfx: 'charge', hitSfx: 'swing', shake: 5 },
      // lance whirled from one side to the other, leaving a trail of stars off the tip
      sweep: { wind: .75, hit: .12, hold: .85, rest: .55, w: { larm: { r: -1.45 }, lance: { r: -.35 }, body: { r: -.14 }, sarm: { r: .6 }, 'wing+': { r: -.35 }, 'wing-': { r: .25 } }, s: { larm: { r: -1.45 }, lance: { r: -.35 }, body: { r: -.1 } }, lit: ['lance'], charge: [{ at: 'tip+', color: '#9b4dff', r: 9 }], sfx: 'servo', hitSfx: 'swing', live(p, t) { const k = ez(clamp(t / .8)); p('larm', { r: k * 2.25 }); p('lfore', { r: k * .35 }); p('body', { r: k * .24 }); p('wing', { r: Math.sin(k * P) * .3 }); } },
      // cocoons behind shield and wings, then bursts open
      guard: { wind: .85, hit: .1, hold: .2, rest: .6, w: { wing: { r: .85, sx: -.12 }, tip: { r: 1.35 }, mid: { r: .55, sx: -.2 }, sarm: { r: -.9, x: 12, y: 8 }, shield: { s: .35 }, larm: { r: .35, x: -6 }, body: { s: -.07, y: 4 }, leg: { r: -.2, sy: -.2 } }, s: { wing: { r: -.4, s: .16 }, tip: { r: -.45 }, mid: { r: -.25, s: .1 }, sarm: { r: .9 }, larm: { r: -.9 }, body: { s: .08 } }, lit: ['shield'], charge: [{ at: 'gem', color: '#ffb700', r: 14 }], sfx: 'charge', hitSfx: 'boom0' }
    }
  });

  const hue = e => e.side > 0 ? C.pink : C.cyan;
  const home = (e, a, dy = 0, spread = 50) => a.go(e, 240 + e.side * (100 + (Math.random() - .5) * spread), 148 + dy * .6 + Math.random() * 30);
  // The sisters take turns: they read the same clock, so one holds role 0 while the other holds role 1.
  const beatOf = (e, a, T) => (Math.floor(a.t / T) + (e.side > 0 ? 0 : 1)) % 2;
  const rest = (a, T) => Math.max(.15, T - (a.t % T));
  function* feathers(e, a, n = 2) {
    for (let i = 0; i < n; i++) {
      yield* a.move(e, 'feather', i ? { wind: .42 } : {}); const s = i % 2 ? -1 : 1;
      a.fan(a.from(e, s > 0 ? 'wt+' : 'wt-'), 5, .8, 150, 'needle', hue(e)); a.fan(a.from(e, s > 0 ? 'wt-' : 'wt+'), 4, .65, 170, 'needle', hue(e)); yield .42;
    }
  }
  function* guard(e, a) { yield* a.move(e, 'guard'); a.ring(a.from(e, 'gem'), 14, 110, 'orb', C.yellow, Math.random()); a.burst(e.x, e.y, 10, '#ffe08a', 160, 4); yield .45; a.ring(a.from(e, 'shield+'), 10, 95, 'orb', C.yellow, Math.random()); yield .4; }
  function* thrust(e, a) {
    a.go(e, e.x, e.y); const x = e.x + 30, y = e.y;
    a.mark({ shape: 'lane', x1: x, y1: y + 60, x2: x, y2: y + 330, w: 66, t: 1, hit: .16, fx: 'none' });
    yield* a.move(e, 'thrust'); a.go(e, x - 30, y + 215, 10); yield .14;
    const q = a.from(e, 'tip+'); a.ring(q, 12, 120, 'shard', hue(e), Math.random()); a.boom(q.x, q.y, 0); yield .35; home(e, a); yield .7;
  }
  function* dive(e, a) {
    const x = clamp(a.px(), 70, 410); a.go(e, x, 135, 3.5); yield .55;
    a.mark({ shape: 'lane', x1: x, y1: 170, x2: x, y2: 575, w: 108, t: 1.2, hit: .18, fx: 'none' });
    yield* a.move(e, 'dive'); a.go(e, x, 470, 7); yield .32;
    for (const s of ['wt+', 'wt-']) a.fan(a.from(e, s), 4, 1, 120, 'needle', hue(e)); a.ring(a.from(e, 'gem'), 12, 110, 'orb', C.yellow, Math.random()); yield .45; home(e, a); yield .9;
  }
  function* aimed(e, a) {
    const tip = a.at(e, 'tip+'), ang = Math.atan2(a.p.y - tip[1], a.p.x - tip[0]), turn = clamp(ang - DOWN, -1.05, 1.05);
    yield* cast(e, a, 'aim', { turn }, { hold: 1.15 });
    a.laser(e, { on: 'tip+', aim: DOWN, w: 16, warn: .6, life: .5 }); yield .65; for (let i = 0; i < 2; i++) { a.fan(a.from(e, 'wt-'), 3, .7, 130, 'star', hue(e)); yield .22; } yield .55;
  }
  function* sweep(e, a) {
    yield* a.move(e, 'sweep'); for (let i = 0; i < 12; i++) { const q = a.from(e, 'tip+'); a.shot(q.x, q.y, q.ang + DOWN + (e.side > 0 ? 0 : .05), 150, 'star', hue(e), { w: e.side * .25 }); yield .07; } yield .5;
  }
  BOSSES.valkyrie = {
    name: 'The Valkyrie Twins', line: 'Double trouble. Zero mercy.', model: 'boss_valkyrie', y: 148, twins: true, hit: [[0, -10, 24], [-46, -30, 20], [46, -30, 20], [0, 30, 16]], phases: [
      // feathers and lance stabs while the sister shields herself
      function* (e, a) { let n = e.side > 0 ? 0 : 1; while (true) {
        if (beatOf(e, a, 3.8) === 0) { if (n++ % 3 === 2) yield* thrust(e, a); else { home(e, a, 20, 110); yield* feathers(e, a, 2); } }
        else { home(e, a, -20); yield* guard(e, a); }
        yield rest(a, 3.8); } },
      // the lance comes alive: aimed beams, star sweeps and stoops
      function* (e, a) { let n = e.side > 0 ? 0 : 1; yield e.side > 0 ? .1 : .5; while (true) {
        if (beatOf(e, a, 4) === 0) { if (n++ % 2) yield* dive(e, a); else { home(e, a, 0, 100); yield .2; yield* aimed(e, a); } }
        else { home(e, a, -15, 90); yield* sweep(e, a); yield .4; yield* feathers(e, a, 1); }
        yield rest(a, 4); } },
      // everything at once: she spins while her sister stabs; alone she does both
      function* (e, a) { let t = 0, n = 0; while (true) {
        if (beatOf(e, a, 4.4) === 0 || a.twins() < 2) {
          home(e, a, 25, 120); yield* a.move(e, 'whirl'); const solo = a.twins() < 2;
          for (let i = 0; i < 17; i++) { t += .23; for (const s of ['wt+', 'wt-']) { const q = a.from(e, s); a.shot(q.x, q.y, Math.atan2(q.y - e.y, q.x - e.x), 145, 'needle', C.yellow); } a.ring(e, solo ? 6 : 4, 135, 'orb', hue(e), t * e.side); yield .13; }
          yield .5; if (solo) { if (n++ % 2) yield* dive(e, a); else yield* aimed(e, a); }
        } else { if (n++ % 2) yield* thrust(e, a); else yield* dive(e, a); yield* feathers(e, a, 1); }
        yield a.twins() < 2 ? .2 : rest(a, 4.4); } }]
  };

  // ================= Satellite of Hate: a dead weather eye with solar wings and four gun arms. =================
  const DIAG = [0, 1, 2, 3].map(k => k / 4 * TAU + TAU / 8), ARMS = [0, 1, 2, 3], TH = [0, 1, 2, 3, 4, 5];
  const polar = (k, u, v = 0) => { const c = Math.cos(DIAG[k]), s = Math.sin(DIAG[k]); return [c * u - s * v, s * u + c * v]; };
  const quad = (k, u0, u1, v0, v1) => [...polar(k, u0, v0), ...polar(k, u1, v0), ...polar(k, u1, v1), ...polar(k, u0, v1)];
  // offsets along (out) and across (side) an arm, as pose channels
  const along = (k, out, side = 0) => { const c = Math.cos(DIAG[k]), s = Math.sin(DIAG[k]); return { x: c * out - s * side, y: s * out + c * side }; };
  // every arm: out = how far it reaches, open = how far the two leaves slide apart, fold = leaves drawn in, swing = arm angle
  const arms = (p, o, w = 1) => { for (const k of ARMS) {
    if (o.out) p('arm' + k, along(k, o.out), w); if (o.swing) p('arm' + k, { r: o.swing * (k % 2 ? -1 : 1) }, w);
    for (const [n, s] of [['lfa', -1], ['lfb', 1]]) { if (o.open) p(n + k, along(k, o.open * .15, s * o.open), w); if (o.fold) p(n + k, { ...along(k, -26 * o.fold, -s * 8 * o.fold), s: -.35 * o.fold }, w); if (o.tilt) p(n + k, { r: o.tilt * s }, w); }
    if (o.pod) p('pod' + k, along(k, o.pod), w);
  } };
  const pose = o => { const r = {}, p = (j, v) => { r[j] = r[j] || {}; for (const c in v) r[j][c] = (r[j][c] || 0) + v[c]; }; arms(p, o); return r; };
  // extra turning of the whole ring: winds back, turns `turn` radians over the hold, then coasts on to a whole turn so nothing snaps
  const gyro = (q, st, k, a) => { const T = a.turn || 0, back = -(a.back ?? .4) * Math.sign(T || 1), end = Math.ceil(T / TAU - .08) * TAU; let r;
    if (st === 'wind') r = back * ez(k); else if (st === 'hit') r = back * (1 - k); else if (st === 'hold') r = T * (a.spinup ? Math.pow(clamp(k / a.hold), 1.7) : clamp(k / a.hold)); else r = T + (end - T) * (1 - (1 - k) * (1 - k)); q('wheel', { r }); };
  const thrusters = (q, f) => { for (const i of TH) { const v = f(i); if (v > 0) { q('fl' + i, { x: Math.cos(i / 6 * TAU) * 15 * v, y: Math.sin(i / 6 * TAU) * 15 * v, s: .15 * v, g: .5 * v }); q('th' + i, { g: v, s: .45 * v }); } } };
  rig('boss_satellite', {
    joints: Object.assign({
      wheel: { at: [0, 0], parts: [16], z: 8 }, iris: { at: [0, 0], parts: [26], z: 20 }, brow: { at: [15, -14], z: 24 }, chin: { at: [0, 15], z: 23 }
    }, ...ARMS.map(k => ({
      ['arm' + k]: { at: polar(k, 30), in: 'wheel', parts: [4 * k], z: 4 }, ['pod' + k]: { at: polar(k, 80), in: 'arm' + k, z: 6 },
      ['lfa' + k]: { at: polar(k, 88, -11), in: 'arm' + k, z: 7.5 }, ['lfb' + k]: { at: polar(k, 88, 11), in: 'arm' + k, z: 7.6 }
    })), ...TH.map(i => ({ ['th' + i]: { at: [Math.cos(i / 6 * TAU) * 44, Math.sin(i / 6 * TAU) * 44], in: 'wheel', parts: [19 + i], z: 15, mirror: false }, ['fl' + i]: { at: [Math.cos(i / 6 * TAU) * 40, Math.sin(i / 6 * TAU) * 40], in: 'wheel', z: 3, mirror: false } }))),
    drop: ARMS.flatMap(k => [4 * k + 1, 4 * k + 2, 4 * k + 3]),
    extra(k) {
      for (const n of ARMS) {
        k.j('arm' + n); k.p('d', 4, quad(n, 60, 84, -6, 6)); k.p('w', 5, quad(n, 76, 84, -15, 15));
        // the gun hidden under each solar wing
        k.j('pod' + n); k.p('d', 5.5, quad(n, 78, 100, -8, 8)); k.p('w', 6, quad(n, 96, 110, -5, 5)); k.p('g', 6.5, quad(n, 107, 113, -4, 4)); k.d('a', 6.8, ...polar(n, 84), 9, 8); k.d('c', 6.9, ...polar(n, 84), 4, 8);
        for (const [j, s] of [['lfa', -1], ['lfb', 1]]) { k.j(j + n); k.p('b', 7, quad(n, 64, 112, 0, 22 * s)); k.p('w', 9, quad(n, 86, 90, 0, 22 * s)); k.p('w', 9.2, quad(n, 64, 112, 0, 2.4 * s)); }
      }
      for (const i of TH) { const a = i / 6 * TAU, c = Math.cos(a), s = Math.sin(a), q = (u, v) => [c * u - s * v, s * u + c * v]; k.j('fl' + i); k.p('c', 3, [...q(30, -6), ...q(38, -8), ...q(48, 0), ...q(38, 8), ...q(30, 6)]); k.p('g', 3.5, [...q(32, -3), ...q(43, 0), ...q(32, 3)]); }
      k.j('iris'); k.d('d', 21, 0, 0, 5.5, 8); k.d('g', 22, -4, -4, 2.2, 6);
      k.j('brow'); k.m('d', 24, [0, -20, 11, -22, 24, -15, 19, -10, 0, -11]); k.m('c', 24.5, [2, -13.4, 18, -12.6, 17, -10.4, 2, -11]);
      k.j('chin'); k.p('d', 23, [-15, 13, -8, 11.5, 8, 11.5, 15, 13, 9, 19, -9, 19]);
    },
    hits: [[0, 0, 46], ...ARMS.map(k => [...polar(k, 90), 15, 'pod' + k])],
    points: Object.assign({ eye: ['iris', 0, 0] }, ...ARMS.map(k => ({ ['mz' + k + '+']: ['pod' + k, ...polar(k, 112)] })), ...TH.map(i => ({ ['t' + i + '+']: ['th' + i, Math.cos(i / 6 * TAU) * 50, Math.sin(i / 6 * TAU) * 50] }))),
    breaks: { 1: ['lfa0', 'lfb0', 'lfa2', 'lfb2'], 2: ['lfa1', 'lfb1', 'lfa3', 'lfb3'] },
    idle(p, t, e) {
      const ph = e.phase || 0;
      p('body', { y: Math.sin(t * 1.7) * 2.5, ry: (e.lean || 0) * .3, rx: Math.sin(t * .9) * .1 }); p('wheel', { r: t * .35 });
      for (const k of ARMS) {
        p('arm' + k, { ...along(k, Math.sin(t * 2.2 + k * 1.6) * 2.5), r: Math.sin(t * 1.3 + k * 2.1) * .05 }); p('pod' + k, { r: Math.sin(t * 1.9 + k * 1.3) * (ph ? .22 : .06) });
        const breathe = (Math.sin(t * 1.5 + k * 1.57) + 1) * .5; p('lfa' + k, along(k, 0, -breathe * 2.5)); p('lfb' + k, along(k, 0, breathe * 2.5));
      }
      thrusters(p, i => Math.max(0, Math.sin(t * 6 - i * TAU / 6) - .8) * 2);
      p('iris', { x: e.lx * 6, y: e.ly * 6, s: Math.sin(t * 3.1) * .05 });
      const blink = Math.sin(t * .83) > .975 && !ph ? 1 : 0, angry = ph * .5; for (const s of ['+', '-']) p('brow' + s, { r: s === '+' ? -angry * .5 : angry * .5, y: blink * 9 + ph * 2.5 }); p('chin', { y: 3 - blink * 9 - ph });
    },
    moves: {
      intro: { wind: 1.2, hit: .18, rest: .8, w: { ...pose({ out: -26, fold: 1 }), wheel: { r: -1.6 }, brow: { y: 9 }, chin: { y: -9 } }, s: { ...pose({ out: 10, open: 12 }), brow: { y: -5 }, chin: { y: 4 }, iris: { s: .5 } }, lit: ['iris'], hitSfx: 'roar', shake: 8 },
      // the wings slide apart and the four guns push out of the gap
      cross: { wind: 1.1, hit: .12, hold: 5.4, rest: .9, w: { ...pose({ out: 7, open: 19, pod: 7 }), brow: { y: -4 }, chin: { y: 4 } }, s: { ...pose({ out: 2, open: 19, pod: 10 }), brow: { y: 2 } }, lit: ARMS.map(k => 'pod' + k), charge: ARMS.map(k => ({ at: 'mz' + k + '+', color: '#9b4dff', r: 9 })), sfx: 'servo', hitSfx: 'laser', always: gyro },
      // thrusters light one after another, faster and faster
      pulse: { wind: .7, hit: .1, hold: 2.4, rest: .5, w: { ...pose({ out: -10, tilt: .25 }) }, s: { ...pose({ out: 6, tilt: -.15 }), iris: { s: .25 } }, lit: ['iris'], sfx: 'charge', always(q, st, k, a, t) { gyro(q, st, k, a); if (st === 'wind') thrusters(q, i => k * 6 > i ? 1 : 0); else if (st === 'hold') thrusters(q, i => .25 + Math.max(0, Math.cos(k * 14 - i * TAU / 6)) ** 3); } },
      // wings folded tight, the whole ring spins up until it howls
      gyro: { wind: 1, hit: .1, hold: 4.6, rest: 1.1, w: { ...pose({ out: -20, fold: .9 }), brow: { y: -3 } }, s: { ...pose({ out: 6, open: 9, tilt: .35, pod: 6 }) }, lit: ['iris', ...TH.map(i => 'th' + i)], sfx: 'charge', hitSfx: 'swing', shake: 5, always(q, st, k, a, t) { gyro(q, st, k, a); if (st === 'wind') thrusters(q, () => k * k); else if (st === 'hold') thrusters(q, i => .6 + .4 * Math.sin(t * 30 + i * 2)); } },
      // each arm and its gun swing on their own, like a lawn sprinkler from hell
      swivel: { wind: .8, hit: .1, hold: 3.4, rest: .6, w: { ...pose({ out: 14, open: 15, pod: 8, swing: -.3 }) }, s: { ...pose({ out: 10, open: 15, pod: 8 }) }, lit: ARMS.map(k => 'pod' + k), charge: ARMS.map(k => ({ at: 'mz' + k + '+', color: '#12b5f5', r: 8 })), sfx: 'servo', live(p, t) { for (const k of ARMS) { const w = Math.sin(t * 2.7 + k * P / 2); p('arm' + k, { r: w * .28 }); p('pod' + k, { r: Math.sin(t * 2.7 + k * P / 2 + .8) * .6 }); } } },
      // lids snap wide, the iris swells and locks on
      stare: { wind: .85, hit: .08, hold: 1, rest: .5, w: { brow: { y: -9 }, chin: { y: 8 }, iris: { s: -.4 }, ...pose({ out: -12, tilt: .5 }) }, s: { brow: { y: -7 }, chin: { y: 6 }, iris: { s: .75 }, ...pose({ out: 16, open: 8, tilt: -.2 }) }, lit: ['iris'], charge: [{ at: 'eye', color: '#ff2f7d', r: 18 }], sfx: 'charge', hitSfx: 'laser', shake: 5 },
      // folds into a cannonball, drops out of orbit onto a marked spot and springs open
      deorbit: { wind: 1.05, hit: .12, hold: .55, rest: .8, w: { ...pose({ out: -24, fold: 1 }), body: { s: -.12, y: -18 }, brow: { y: 3 }, wheel: { r: -.9 } }, s: { ...pose({ out: 24, open: 17, pod: 6 }), body: { s: .1 }, iris: { s: .4 }, brow: { y: -5 } }, lit: ['iris'], sfx: 'servo', hitSfx: 'slam', shake: 10 }
    }
  });
  // four beams out of the four guns, turning with the ring
  const beams = (a, e, w, warn, life) => { for (const k of ARMS) a.laser(e, { on: 'mz' + k + '+', aim: DIAG[k], w, warn, life }); };
  function* deorbit(e, a, col) {
    const x = clamp(a.px(), 90, 390), y = clamp(a.p.y, 330, 600);
    a.mark({ x, y, r: 96, t: 1.12, hit: .18 }); a.go(e, e.x, 130, 3); yield* a.move(e, 'deorbit', { wind: .95 }); a.go(e, x, y, 14); yield .19;
    a.ring({ x, y }, 18, 115, 'orb', col, Math.random()); yield .45; a.ring(a.from(e, 'eye'), 12, 95, 'ring', C.pink, .2); a.go(e, 240, 170, 2.2); yield 1.3;
  }
  function* stare(e, a, col) {
    yield* a.move(e, 'stare'); const q = a.from(e, 'eye'), g = a.aim(e);
    for (let i = 0; i < 3; i++) { a.fan(a.from(e, 'eye'), 5 + i, .5 + i * .18, 190 - i * 15, 'needle', col); yield .26; }
    a.ring(a.from(e, 'eye'), 16, 105, 'ring', C.pink, g); yield .6;
  }
  BOSSES.satellite = {
    name: 'Dead Star Station', line: 'In space, no one can hear you lose.', model: 'boss_satellite', y: 170, hit: [[0, 0, 46]], phases: [
      // wings part for the laser cross; thrusters burp rings through it
      function* (e, a) { while (true) {
        yield* cast(e, a, 'cross', { turn: 0 }); beams(a, e, 13, .7, 4.5); yield .5;
        for (let i = 0; i < 6; i++) { a.ring(a.from(e, 'eye'), 14, 105, 'orb', C.violet, i * .2); a.burst(...a.at(e, 't' + i + '+').slice(0, 2), 5, '#ffb52e', 130, 4); yield .8; }
        yield .5; drift(a, e, 180); yield* stare(e, a, C.yellow); yield* cast(e, a, 'pulse', { turn: TAU / 2 }, { hold: 1.8 });
        for (let i = 0; i < 12; i++) { const q = a.from(e, 't' + i % 6 + '+'); a.fan(q, 2, .25, 140, 'orb', C.violet); yield .14; } yield .9; } },
      // two wings torn off: counter spirals from a spinning ring, then the swinging guns
      function* (e, a) { let t = 0; while (true) {
        yield* cast(e, a, 'gyro', { turn: TAU * 3, spinup: true });
        for (let i = 0; i < 40; i++) { t += .13; a.ring(e, 4, 150, 'orb', C.cyan, t); a.ring(e, 4, 118, 'ring', C.pink, -t * 1.3); if (i % 18 === 9) a.fan(a.from(e, 'eye'), 5, .5, 190, 'needle', C.yellow); yield .12; }
        yield .9; a.go(e, 130 + Math.random() * 220, 165); yield* a.move(e, 'swivel');
        for (let i = 0; i < 30; i++) { for (const k of ARMS) { const q = a.from(e, 'mz' + k + '+'); a.shot(q.x, q.y, q.ang + DIAG[k], 140, k % 2 ? 'shard' : 'orb', k % 2 ? C.cyan : C.yellow); } yield .11; }
        yield .8; yield* deorbit(e, a, C.cyan); } },
      // nothing left but the guns and one furious eye
      function* (e, a) { let s = 1, t = 0; a.go(e, 240, 175); while (true) {
        yield* cast(e, a, 'cross', { turn: (s * .42 - .35) * 4.4 }, { hold: 4.4 }); beams(a, e, 15, .65, 3.7); s = -s; yield .5;
        for (let i = 0; i < 16; i++) { t += .3; a.ring(a.from(e, 'eye'), 5, 140, 'star', C.orange, t); if (i % 7 === 3) a.fan(a.from(e, 'eye'), 3, .4, 170, 'orb', C.pink); yield .22; }
        yield .9; yield* deorbit(e, a, C.orange); yield* stare(e, a, C.pink);
        yield* cast(e, a, 'pulse', { turn: TAU * 2, spinup: true }); for (let i = 0; i < 16; i++) { const q = a.from(e, 't' + i % 6 + '+'); a.shot(q.x, q.y, Math.atan2(q.y - e.y, q.x - e.x), 130, 'big', C.violet); a.ring(e, 7, 140, 'star', C.orange, i * .17); yield .15; } yield .7; } }]
  };

  // ================= The Hive Queen: brood belly, four wings, mandibles, a sting. =================
  const CELLS = [[-15, -72], [15, -72], [0, -90], [-24, -92], [24, -92], [0, -60]], ORDER = [5, 0, 1, 2, 3, 4];
  // cap k swings open away from the middle and the glow inside swells
  const openCell = (q, k, v) => { if (v <= 0) return; const x = CELLS[k][0]; q('cap' + k, { x: (x < 0 ? -13 : x > 0 ? 13 : 0) * v, y: (x ? -3 : k === 2 ? -14 : 13) * v, s: -.45 * v }); q('pit' + k, { s: .5 * v, g: v * .5 * (1 + Math.sin(v * 9)) * .9 }); };
  rig('boss_hive', {
    joints: Object.assign({
      wing: { at: [24, -28], parts: [0, 1], z: 3.2 }, wing2: { at: [24, 2], parts: [2, 3], z: 3 },
      abd: { at: [0, -46], parts: [4], z: 6 }, sting: { at: [0, -112], in: 'abd', z: 5 },
      leg: { at: [26, 4], parts: [15, 16], z: 10 }, fleg: { at: [28, -2], z: 9 }, claw: { at: [58, 30], in: 'fleg', z: 9.5 },
      head: { at: [0, 16], parts: [17], z: 15 }, eye: { at: [14, 30], in: 'head', parts: [18, 19, 20, 21], z: 19 },
      crown: { at: [0, 12], in: 'head', parts: [22], z: 18 }, spike: { at: [18, 16], in: 'head', z: 16 },
      fang: { at: [9, 55], in: 'head', parts: [23, 24], z: 17.5 }, mand: { at: [22, 46], in: 'head', z: 14 }
    }, ...CELLS.map((c, k) => ({ ['pit' + k]: { at: c, in: 'abd', z: 7, mirror: false }, ['cap' + k]: { at: c, in: 'abd', parts: [5 + k, ...(k < 3 ? [11 + k] : [])], z: 9, mirror: false } }))),
    extra(k) {
      CELLS.forEach(([x, y], i) => { k.j('pit' + i); k.d('d', 7, x, y, 8.6, 6); k.d('g', 7.5, x, y, 4.4, 6); });
      k.j('body'); k.d('d', 10, 0, -47, 17, 12, 10); k.d('c', 10.2, 0, -47, 9, 8, 5);
      k.j('abd'); k.p('a', 6.5, [-37, -66, 37, -66, 40, -74, -40, -74]); k.p('d', 6.6, [-40, -100, 40, -100, 36, -106, -36, -106]);
      k.j('sting'); k.p('d', 5, [-11, -98, 11, -98, 5, -122, -5, -122]); k.p('w', 5.5, [-6, -120, 6, -120, 1.5, -138, -1.5, -138]); k.d('g', 6, 0, -119, 3.5, 8);
      k.j('fleg'); k.m('d', 9, [22, -8, 32, -10, 66, 26, 60, 36, 50, 30]);
      k.j('claw'); k.m('d', 9.5, [54, 26, 68, 28, 76, 48, 68, 70, 68, 50, 58, 38]); k.m('w', 9.6, [68, 58, 71, 62, 62, 78]); k.D('b', 9.8, 61, 31, 6);
      k.j('spike'); k.m('c', 16, [14, 16, 28, -6, 26, 14, 40, 4, 30, 24, 18, 26]);
      k.j('mand'); k.m('b', 14, [20, 40, 38, 48, 38, 66, 24, 80, 10, 80, 26, 68, 26, 56, 16, 50]); k.m('w', 14.4, [26, 68, 20, 70, 14, 79, 22, 77]);
    },
    hits: [[0, -20, 34], [0, 38, 28, 'head'], [0, -84, 34, 'abd'], [66, 46, 13, 'claw'], [0, -124, 10, 'sting']],
    points: Object.assign({ mouth: ['head', 0, 62], crown: ['crown', 0, -16], belly: ['abd', 0, -82], stinger: ['sting', 0, -138], wa: ['wing', 112, -66], wb: ['wing2', 96, 12], paw: ['claw', 62, 76] }, ...CELLS.map((c, k) => ({ ['c' + k]: ['pit' + k, ...c] }))),
    breaks: { 1: ['wing2'], 2: ['cap0', 'cap1', 'cap2', 'leg'] },
    idle(p, t, e) {
      const b = Math.sin(t * 33), b2 = Math.sin(t * 33 - 1.9);
      p('body', { y: Math.sin(t * 2.6) * 3, r: e.lean * .12, ry: e.lean * .3 });
      p('wing', { r: b * .17, sy: -Math.max(0, b) * .12, sx: -Math.max(0, -b) * .06 }); p('wing2', { r: b2 * .19, sy: -Math.max(0, b2) * .12 });
      p('abd', { sx: Math.sin(t * 2.4) * .045, sy: -Math.sin(t * 2.4) * .03, r: Math.sin(t * 1.3) * .09 - e.lean * .15 }); p('sting', { y: -Math.max(0, Math.sin(t * 2.4 - 1)) * 4 });
      CELLS.forEach((c, k) => { const v = Math.max(0, Math.sin(t * 2.9 - ORDER.indexOf(k) * 1.05)); p('cap' + k, { s: v * v * .14 }); p('pit' + k, { g: v * .25 }); });
      for (const [s, o] of [['+', 0], ['-', 1.7]]) { const m = s === '+' ? 1 : -1; p('leg' + s, { r: m * Math.sin(t * 2.6 + o) * .1 + e.lean * .2 }); p('fleg' + s, { r: m * Math.sin(t * 2.6 + o + 2) * .09 + e.lean * .12 }); p('claw' + s, { r: m * (.1 + Math.sin(t * 3.7 + o) * .18) }); }
      p('head', { y: Math.sin(t * 2.6 + .9) * 2, r: e.lx * .1 }); for (const s of ['eye+', 'eye-']) p(s, { x: e.lx * 4 * (s === 'eye-' ? -1 : 1), y: e.ly * 3 });
      const chew = Math.max(0, Math.sin(t * 7)); p('mand', { r: .05 - chew * .16 }); p('fang', { r: Math.sin(t * 7 + 1.5) * .15 }); p('spike', { r: Math.sin(t * 3.1) * .05 });
      if (e.phase > 1) CELLS.forEach((c, k) => p('pit' + k, { g: .3 + .2 * Math.sin(t * 6 + k) }));
    },
    moves: {
      intro: { wind: 1.2, hit: .18, rest: .8, w: { abd: { r: .35, s: -.12 }, head: { y: -14 }, wing: { r: .55, s: -.2 }, wing2: { r: -.4, s: -.2 }, fleg: { r: .55 }, claw: { r: .8 }, leg: { r: .4 } }, s: { wing: { r: -.35, s: .14 }, wing2: { r: .25, s: .12 }, fleg: { r: -.45 }, claw: { r: -.3 }, mand: { r: -.7 }, spike: { s: .4, r: .3 }, crown: { s: .25 }, head: { y: 8 } }, lit: ['crown', 'eye'], hitSfx: 'roar', shake: 9 },
      // belly swells, the cells swing open one after another and the brood comes out
      brood: { wind: 1, hit: .1, hold: 1.1, rest: .6, w: { abd: { s: .1, y: -8 }, head: { y: -5 }, fleg: { r: .25 } }, s: { abd: { s: .18, y: -6 }, head: { y: 3 } }, sfx: 'charge', hitSfx: 'punch', always(q, st, k, a, t) { ORDER.forEach((c, i) => openCell(q, c, st === 'wind' ? ez(clamp(k * 6.5 - i)) : st === 'rest' ? 1 - ez(k) : 1)); if (st !== 'rest') q('abd', { x: Math.sin(t * 45) * 1.6 * (st === 'wind' ? k : 1) }); } },
      // mandibles open wide and grind, venom gathers, then snap shut and spit
      chew: { wind: .75, hit: .07, hold: .6, rest: .45, w: { mand: { r: -1.15, s: .55, x: 7 }, fang: { r: -.8, s: .4 }, head: { y: -14, s: .14 }, fleg: { r: .3 } }, s: { mand: { r: .3, s: .5 }, fang: { r: .3, s: .4 }, head: { y: 14, s: .1 } }, lit: ['mand', 'fang'], charge: [{ at: 'mouth', color: '#22c55e', r: 15 }], sfx: 'charge', hitSfx: 'punch', live(p, t) { p('mand', { r: -Math.abs(Math.sin(t * 15)) * .9 }); p('head', { y: Math.sin(t * 30) * 2 }); } },
      // rears back, crown and spikes flare, and she screams
      scream: { wind: .95, hit: .1, hold: .7, rest: .6, w: { head: { y: -16, s: -.06 }, crown: { y: 3, s: -.12 }, abd: { y: 8, r: -.1 }, fleg: { r: .5 }, claw: { r: .7 }, mand: { r: .15 } }, s: { head: { y: 10, s: .14 }, crown: { s: .55, y: -5 }, spike: { s: .85, r: .25, y: -2 }, mand: { r: -.8 }, fang: { r: -.5 }, wing: { r: -.3, s: .1 }, wing2: { r: .2, s: .1 }, fleg: { r: -.5 }, claw: { r: -.3 } }, lit: ['crown', 'spike'], sfx: 'servo', hitSfx: 'roar', shake: 10, live(p, t) { p('head', { x: Math.sin(t * 70) * 2.5 }); p('crown', { s: Math.sin(t * 26) * .12 }); p('spike', { s: Math.sin(t * 26 + 1) * .12 }); } },
      // abdomen hauled to one side, then swept right across, flinging honey from the sting
      drip: { wind: .85, hit: .12, hold: 2.4, rest: .6, w: { abd: { r: -.95, s: .06 }, sting: { y: -6 }, head: { r: .25 }, body: { r: .08 }, leg: { r: -.2 } }, s: { abd: { r: -.95, s: .1 }, sting: { y: -10 }, head: { r: .2 } }, lit: ['sting', 'abd'], charge: [{ at: 'stinger', color: '#ffb700', r: 11 }], sfx: 'charge', hitSfx: 'swing', live(p, t) { const k = (1 - Math.cos(clamp(t / 2.4) * P * 3)) / 2; p('abd', { r: k * 1.9 }); p('head', { r: -k * .4 }); p('body', { r: -k * .16 }); ORDER.forEach((c, i) => openCell(p, c, Math.max(0, Math.sin(t * 9 - i)) * .5)); } },
      // wings flare to twice their beat and blow a storm off their tips
      buzz: { wind: .8, hit: .1, hold: 9, rest: .5, w: { wing: { r: -.45, s: .16 }, wing2: { r: .35, s: .16 }, body: { y: -12 }, fleg: { r: .5 }, leg: { r: .3 }, head: { y: -4 } }, s: { wing: { r: -.1, s: .2 }, wing2: { r: .08, s: .2 }, body: { y: 0 }, abd: { s: .07 }, fleg: { r: -.15 } }, lit: ['wing', 'wing2'], charge: [{ at: 'wa', color: '#ff6a13', r: 9 }, { at: 'wb', color: '#ff6a13', r: 9 }], sfx: 'charge', hitSfx: 'swing', live(p, t) { p('wing', { r: Math.sin(t * 47) * .2 }); p('wing2', { r: Math.sin(t * 47 + 2) * .2 }); p('body', { x: Math.sin(t * 61) * 1.5 }); } },
      // flips over, sting high, and stabs down at the marked spot
      sting: { wind: 1.1, hit: .1, hold: .55, rest: .8, w: { body: { r: P, y: -30 }, sting: { y: 10 }, abd: { s: -.08 }, wing: { r: .3 }, wing2: { r: -.3 }, fleg: { r: -.35 }, claw: { r: -.5 }, leg: { r: -.3 } }, s: { body: { r: P, y: 4 }, sting: { y: -15, s: .35 }, abd: { sy: .14, sx: -.06 }, wing: { r: -.5, sx: -.2 }, wing2: { r: .3, sx: -.2 }, fleg: { r: .3 } }, lit: ['sting'], charge: [{ at: 'stinger', color: '#22c55e', r: 10 }], sfx: 'servo', hitSfx: 'punch', shake: 9 },
      // legs spread wide, swoops down and hugs shut
      grab: { wind: .95, hit: .09, hold: .45, rest: .7, w: { fleg: { r: -.75, s: .25, z: 10 }, claw: { r: -.7, s: .3 }, leg: { r: -.55 }, mand: { r: -.9, s: .2 }, head: { y: 4 }, body: { y: -22, s: .05 } }, s: { fleg: { r: .42, s: .25 }, claw: { r: .75, s: .3 }, leg: { r: .35 }, mand: { r: .35, s: .2 }, head: { y: 10 }, body: { y: 10 } }, lit: ['claw', 'mand'], sfx: 'charge', hitSfx: 'slam', shake: 8 }
    }
  });
  function* brood(e, a, col) {
    yield* a.move(e, 'brood');
    for (let i = 0; i < 6; i++) { const k = ORDER[i], q = a.from(e, 'c' + k); a.ring(q, 8, 92 + (i % 3) * 14, 'ring', col, i * .39); a.burst(q.x, q.y, 6, '#ffc63d', 120, 4); if (i && i < 3 && a.count('larva') < 6) a.spawn('larva', q.x + (i > 1 ? 50 : -50), q.y - 10); yield .18; }
    yield .5;
  }
  function* chew(e, a, v = 165) { yield* a.move(e, 'chew'); for (let i = 0; i < 4; i++) { a.fan(a.from(e, 'mouth'), 5, .8, v, 'needle', C.green); yield .26; } yield .45; }
  function* grab(e, a) {
    const x = clamp(a.px(), 90, 390), y = clamp(a.p.y, 340, 600);
    a.mark({ x, y, r: 80, t: 1.08, hit: .18 }); a.go(e, x, 180, 2.5); yield* a.move(e, 'grab'); a.go(e, x, y - 66, 13); yield .2;
    a.ring(a.from(e, 'mouth'), 14, 115, 'orb', C.green, Math.random()); yield .5; a.go(e, 240, 184, 2); yield 1.1;
  }
  function* sting(e, a) {
    const x = clamp(a.px(), 90, 390), y = clamp(a.p.y, 400, 620);
    a.go(e, x, 180, 3); a.mark({ x, y, r: 56, t: 1.22, hit: .2 }); yield* a.move(e, 'sting'); a.go(e, x, y - 140, 16); yield .2;
    a.ring({ x, y }, 16, 125, 'shard', C.yellow, Math.random()); a.ring({ x, y }, 10, 80, 'orb', C.green, .3); a.boom(x, y, 1); yield .45; a.go(e, 240, 184, 2.2); yield 1.2;
  }
  function* scream(e, a) { yield* a.move(e, 'scream'); for (let r = 0; r < 4; r++) { a.ring(a.from(e, 'crown'), 12, 90 + r * 26, 'ring', C.yellow, (r % 2) * TAU / 24); } yield .3; a.ring(a.from(e, 'mouth'), 18, 130, 'orb', C.pink, .1); yield .6; }
  BOSSES.hive = { kids: ['larva', 'egg'],
    name: 'The Hive Queen', line: 'Bow down or buzz off.', model: 'boss_hive', y: 184, hit: [[0, -20, 34], [0, 36, 28], [0, -84, 34], [-54, 40, 14], [54, 40, 14]], phases: [
      function* (e, a) { while (true) {
        yield* brood(e, a, C.yellow); drift(a, e, 188); yield .5; yield* chew(e, a); yield* scream(e, a); drift(a, e, 188); yield .7; yield* grab(e, a); } },
      // lower wings torn off: a storm curtain, then the sting
      function* (e, a) { let t = 0; a.go(e, 240, 178); while (true) {
        yield* a.move(e, 'buzz');
        for (let i = 0; i < 60; i++) { t += .1; const l = a.from(e, 'wa-'), r = a.from(e, 'wa+'), m = a.from(e, 'mouth'), s = Math.sin(t * 1.4);
          a.shot(l.x, l.y, DOWN + .42 + s * .3, 140, 'orb', C.orange); a.shot(r.x, r.y, DOWN - .42 - s * .3, 140, 'orb', C.orange); a.shot(e.x - 40, e.y + 20, DOWN + Math.sin(t) * .55, 145, 'orb', C.orange); a.shot(e.x + 40, e.y + 20, DOWN - Math.sin(t) * .55, 145, 'orb', C.orange);
          if (i % 15 === 7) a.fan(m, 7, 1.2, 130, 'star', C.pink); if (i % 30 === 0) a.go(e, 140 + Math.random() * 200, 178, .9); yield .15; }
        yield 1; yield* sting(e, a);
        if (a.count('egg') < 4) { yield* a.move(e, 'brood', { hold: .7 }); for (let i = 0; i < 4; i++) { const q = a.from(e, 'c' + [3, 0, 1, 4][i]); a.spawn('egg', 60 + i * 120, -20); a.burst(q.x, q.y, 8, '#a4ff3d', 180, 4); a.ring(q, 6, 100, 'ring', C.yellow, i); yield .15; } yield .7; } } },
      // cells burst bare: honey sweeps, screams and both stabs
      function* (e, a) { let t = 0, n = 0; a.go(e, 240, 184); while (true) {
        yield* a.move(e, 'drip');
        for (let i = 0; i < 30; i++) { t += .131; const q = a.from(e, 'stinger'), d = DOWN - q.ang * .9; if (i % 2 === 0) { a.shot(q.x, q.y, d, 125, 'big', C.yellow); a.shot(q.x, q.y, d + .5, 105, 'orb', C.yellow); a.shot(q.x, q.y, d - .5, 105, 'orb', C.yellow); }
          a.ring(e, 6, 135, 'orb', i % 2 ? C.green : C.yellow, t * (i % 2 ? -1 : 1), { w: i % 2 ? -.25 : .25 }); yield .12; if (i % 12 === 6) a.fan(a.from(e, 'mouth'), 3, .7, 120, 'big', C.pink); }
        yield .9; if (n++ % 2) yield* grab(e, a); else yield* sting(e, a);
        yield* scream(e, a); yield* chew(e, a, 185); a.go(e, 240, 184); } }]
  };
}
