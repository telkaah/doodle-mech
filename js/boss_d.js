// Bosses of level 10, nine phases, one per era: skeleton, moves and attack patterns.
{
  const P = Math.PI, { DOWN, C, wall, shape } = PAT;
  const ease = k => { k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); };
  const snap = (v, n) => Math.round(v * n) / n;

  // ---------- Omega Build: a dark copy of the player's mech with a torn cape of wings ----------
  rig('boss_omega', {
    joints: {
      cape: { at: [34, 14], z: 2 },
      wingB: { at: [34, -22], z: 4 }, wingC: { at: [30, -14], z: 5 }, wingA: { at: [34, -28], parts: [2, 3], z: 6 },
      hips: { at: [0, 34], z: 8 }, thigh: { at: [22, 40], in: 'hips', z: 9 }, shin: { at: [25, 63], in: 'thigh', parts: [6, 7], z: 10 },
      shut: { at: [20, -4], z: 19 },
      sh: { at: [48, -28], z: 15 }, plate: { at: [50, -36], in: 'sh', parts: [13, 14, 15, 16], z: 18 },
      uarm: { at: [56, -22], in: 'sh', z: 19 }, fore: { at: [59, 22], in: 'uarm', z: 20 }, blade: { at: [60, 46], in: 'fore', parts: [10, 11], z: 19.5 },
      head: { at: [0, -30], parts: [22, 23, 24], z: 22 }, horn: { at: [9, -52], in: 'head', parts: [20, 21], z: 21 }, jaw: { at: [0, -32], in: 'head', z: 24 }
    },
    drop: [0, 1, 4, 5, 8, 9],
    extra(k) {
      k.j('cape'); k.m('b', 2, [30, 12, 58, 8, 84, 76, 72, 66, 68, 94, 56, 76, 46, 88, 34, 46]); k.m('d', 3, [40, 18, 54, 16, 70, 60, 62, 56, 58, 70, 48, 50]);
      k.j('wingB'); k.m('b', 4, [40, -30, 122, -44, 104, 30, 92, -4, 74, 4, 64, -12]); k.m('d', 5, [56, -28, 110, -38, 102, -2, 90, -18]); k.m('g', 6, [104, 14, 110, 22, 104, 34, 99, 22]);
      k.j('wingC'); k.m('b', 5, [26, -24, 74, -20, 90, -8, 66, 16, 58, -8, 28, 12]); k.m('d', 6, [34, -16, 70, -13, 62, 0, 40, -2]);
      k.j('wingA'); k.m('b', 6, [28, -34, 96, -96, 125, -40, 100, -34, 64, -30]); k.m('w', 8, [34, -38, 95, -95, 99, -90, 44, -38]); k.m('g', 9, [118, -48, 126, -40, 120, -30, 113, -40]);
      k.j('body'); k.B('w', 14, 8, -12, 12, 3); k.B('w', 14, 8, -4, 12, 3); k.B('c', 14, 7, 6, 10, 3); // ribs behind the chest
      k.j('hips'); k.p('d', 8, [-25, 34, 25, 34, 20, 50, 7, 54, -7, 54, -20, 50]); k.p('c', 9, [-7, 40, 7, 40, 4, 52, -4, 52]);
      k.j('thigh'); k.m('a', 9, [12, 38, 33, 36, 37, 64, 15, 68]);
      k.j('shin'); k.D('d', 10, 25, 63, 9); k.m('a', 10, [13, 63, 37, 61, 39, 73, 29, 96, 12, 92]);
      k.j('sh'); k.D('d', 15, 54, -26, 13); k.D('g', 16, 54, -26, 5);
      k.j('uarm'); k.m('d', 9, [46, -24, 65, -24, 68, 22, 50, 24]); k.m('w', 10, [52, -6, 62, -6, 63, 10, 53, 10]);
      k.j('fore'); k.D('d', 13, 59, 22, 9); k.m('a', 13, [49, 22, 70, 20, 74, 48, 67, 57, 50, 55, 45, 40]); k.m('c', 14, [54, 27, 66, 26, 68, 40, 54, 41]); k.m('d', 15, [52, 47, 68, 46, 66, 57, 53, 57]);
      k.j('blade'); k.m('w', 8, [53, 44, 67, 44, 65, 72, 60, 88, 55, 72]);
      k.j('shut'); k.m('d', 19, [14, -20, 27, -14, 27, 8, 14, 13]); k.m('c', 20, [17, -11, 24, -8, 24, 2, 17, 5]);
      k.j('jaw'); k.p('g', 23, [-8, -35, 8, -35, 6, -31, -6, -31]); k.p('d', 24, [-10, -34, -4, -31, 4, -31, 10, -34, 6, -26, -6, -26]);
    },
    hits: [[0, -10, 40], [56, -34, 22, 'sh'], [60, 40, 17, 'fore'], [26, 76, 18, 'shin']],
    points: { core: ['body', 0, -4], eye: ['head', 0, -48], hand: ['fore', 60, 56], tip: ['blade', 60, 86], wa: ['wingA', 120, -40], wb: ['wingB', 104, 30] },
    // it loses its cape, then its armour, and ends as a lean machine with one great wing
    breaks: { 3: ['cape'], 4: ['wingC'], 5: ['horn-'], 6: ['plate'], 7: ['wingB'], 8: ['wingA-', 'shut'] },
    idle(p, t, e) {
      const ph = e.phase || 0, lx = e.lx || 0, ly = e.ly ?? 1, lean = e.lean || 0;
      if (ph === 1) t = Math.floor(t * 4) / 4;                  // 8-bit: poses in steps
      const s = Math.sin(t * 2.1), c = Math.cos(t * 2.1), f = ph === 7 ? 1.9 : ph === 6 ? .6 : 1;
      p('body', { y: Math.sin(t * 2.1 * f) * (ph === 6 ? 4.5 : 2.6), r: lean * .1, ry: lean * .35 }); p('hips', { y: -s * .8, r: -lean * .08 });
      p('wingA', { r: Math.sin(t * 1.7 * f) * .09 - .02 }); p('wingB', { r: Math.sin(t * 1.7 * f - .7) * .11 }); p('wingC', { r: Math.sin(t * 1.7 * f - 1.4) * .12 });
      p('cape', { r: Math.sin(t * 2.6 - 2) * .09, sy: Math.sin(t * 3.7) * .05 }); p('cape+', { r: -lean * .2 }); p('cape-', { r: lean * .2 });
      p('uarm', { r: -.08 + Math.sin(t * 1.5 + .5) * .08 }); p('fore', { r: Math.sin(t * 1.5 - .3) * .11 }); p('plate', { r: s * .04, y: -c * 1.2 }); p('blade', { sy: -.12 + Math.sin(t * 3) * .04 });
      p('thigh+', { r: Math.sin(t * 1.3) * .07 - lean * .12 }); p('thigh-', { r: Math.sin(t * 1.3 + 2.2) * .07 + lean * .12 }); p('shin', { r: .05 + Math.sin(t * 1.3 - 1) * .06 });
      p('head', { x: lx * 4, y: ly * 2 - Math.sin(t * 2.1 - .8), r: lx * .12 }); p('horn', { r: Math.sin(t * 2.1 - 1.5) * .05 }); p('jaw', { y: Math.max(0, Math.sin(t * 1.1)) * 1.2 });
      p('shut', { x: -2 - Math.sin(t * 2.8) * 2 });
      if (ph === 0) { p('head', { r: Math.sin(t * 5.3) * .05 }); p('uarm+', { r: Math.sin(t * 4.1) * .08 }); p('uarm-', { r: Math.sin(t * 3.4 + 1) * .08 }); p('body', { r: Math.sin(t * 2.9) * .035 }); }
      else if (ph === 2) p('body', { ry: Math.sin(t * 1.1) * .25 });
      else if (ph === 3) p('body', { r: snap(Math.sin(t * .9) * .12, 16), rx: snap(Math.sin(t * 1.6) * .2, 10) });
      else if (ph === 5) { p('body', { ry: Math.sin(t * .9) * .45, rx: Math.sin(t * 1.3) * .22, s: Math.sin(t * 1.1) * .05 }); p('uarm', { z: 8 }); p('wingA', { z: -10 }); }
      else if (ph === 7) p('body', { sy: Math.abs(Math.sin(t * 4)) * .05, sx: -Math.abs(Math.sin(t * 4)) * .03 });
    },
    moves: {
      // curled up in its own wings, then everything unfolds at once
      intro: { wind: 1.1, hit: .15, rest: .7, w: { wingA: { r: .85 }, wingB: { r: .7 }, wingC: { r: .5 }, uarm: { r: .5 }, fore: { r: .9 }, head: { y: 9 }, body: { s: -.12, y: -12 }, shut: { x: -14 } }, s: { wingA: { r: -.4 }, wingB: { r: -.2 }, uarm: { r: -.9 }, fore: { r: -.4 }, jaw: { y: 7 }, body: { s: .07 }, blade: { sy: .6 }, shut: { x: 3 } }, lit: ['head', 'shut'], sfx: 'charge', hitSfx: 'roar', shake: 8 },
      // sketch: one arm held high like a pencil, then it scribbles in loose loops
      scrawl: { wind: .7, hit: .12, hold: 2, rest: .5, w: { 'uarm*': { r: -2.35 }, 'fore*': { r: -.5 }, 'blade*': { sy: .7 }, 'uarm!': { r: -.5 }, body: { r: -.14 }, head: { r: .2 } }, s: { 'uarm*': { r: -.65 }, 'fore*': { r: .15 }, 'blade*': { sy: .6 }, body: { r: .05 } }, lit: ['fore*', 'blade*'], charge: [{ at: 'tip*', color: C.cyan, r: 11 }], sfx: 'charge',
        live(q, k) { q('uarm*', { r: Math.sin(k * 7) * .55 }); q('fore*', { r: Math.cos(k * 11) * .6 }); q('body', { r: Math.sin(k * 5) * .09, x: Math.sin(k * 3.5) * 5 }); q('head', { r: Math.sin(k * 7) * .12 }); q('uarm!', { r: Math.sin(k * 9) * .2 }); q('fore*', { g: -.45 }); q('blade*', { g: -.45 }); } },
      // 8-bit: claws up like an invader, snapping between two poses
      march: { wind: .65, hit: .08, hold: 3, rest: .4, w: { uarm: { r: -1.57 }, fore: { r: -1.57 }, wingA: { r: -.35 }, wingB: { r: .2 }, thigh: { r: -.5 }, shin: { r: .5 }, body: { y: -8 } }, s: { uarm: { r: -1.57 }, fore: { r: -1.57 } }, lit: ['fore'], charge: [{ at: 'hand', color: C.green, r: 10 }], sfx: 'servo',
        live(q, k) { const f = Math.floor(k * 4) % 2; q('fore+', { r: f ? 0 : 3.14 }); q('fore-', { r: f ? 3.14 : 0 }); q('thigh+', { r: f ? -.6 : 0 }); q('thigh-', { r: f ? 0 : -.6 }); q('wingA', { r: f ? -.3 : .2 }); q('body', { y: f ? -5 : 5 }); q('head', { x: f ? -6 : 6 }); q('fore', { g: -.55 }); } },
      // 16-bit: coils the other way, then the whole machine spins like a top
      whirl: { wind: .85, hit: .1, hold: 3, rest: .5, w: { body: { r: -.8, s: -.1 }, uarm: { r: .55 }, fore: { r: 1.1 }, wingA: { r: .6 }, wingB: { r: .45 }, thigh: { r: .2 }, shut: { x: -14 } }, s: { uarm: { r: -1.45 }, fore: { r: -.2 }, blade: { sy: .75 }, wingA: { r: -.3 }, thigh: { r: -.35 }, shut: { x: 4 } }, lit: ['blade', 'shut'], charge: [{ at: 'core', color: C.violet, r: 18 }], sfx: 'charge', hitSfx: 'swing',
        live(q, k, a) { q('body', { r: TAU * Math.max(1, Math.round(a.hold * .8)) * ease(k / a.hold) }); q('wingB', { r: Math.sin(k * 9) * .2 }); q('blade', { g: -.5 }); q('shut', { g: -.3 }); } },
      // 32-bit: the arms build a frame, the machine tilts about like a bad camera
      prism: { wind: .75, hit: .1, hold: 2.4, rest: .5, w: { uarm: { r: -1.35 }, fore: { r: -1.75 }, wingA: { r: -.5 }, wingB: { r: -.3 }, body: { rx: -.45, s: -.05 }, shut: { x: -13 } }, s: { uarm: { r: -1.55 }, fore: { r: -1.2 }, body: { s: .05 }, shut: { x: 4 } }, lit: ['fore', 'wingA'], charge: [{ at: 'hand', color: C.yellow, r: 12 }], sfx: 'servo', hitSfx: 'zap',
        live(q, k) { q('body', { r: snap(Math.sin(k * 2.6) * .3, 7), ry: snap(Math.sin(k * 1.9) * .6, 5), rx: snap(Math.cos(k * 2.3) * .3, 5) }); q('fore', { r: snap(Math.sin(k * 5) * .5, 4), g: -.55 }); q('wingA', { g: -.55 }); } },
      // HD: the blade is drawn back high across the body, then one long painted sweep
      slash: { wind: .65, hit: .2, hold: .25, rest: .55, w: { 'uarm*': { r: -2.7 }, 'fore*': { r: -.55 }, 'blade*': { sy: 1 }, body: { r: -.22, x: 8, ry: .3 }, 'uarm!': { r: .4 }, 'fore!': { r: .6 }, 'wingA*': { r: -.55 }, 'wingA!': { r: .35 }, head: { r: -.15 } }, s: { 'uarm*': { r: .75 }, 'fore*': { r: .55 }, 'blade*': { sy: 1.05 }, body: { r: .24, x: -12, ry: -.3 }, 'uarm!': { r: -.9 }, 'wingA*': { r: .35 }, 'wingA!': { r: -.45 } }, lit: ['blade*', 'fore*'], charge: [{ at: 'tip*', color: C.pink, r: 13 }], sfx: 'servo', hitSfx: 'swing', shake: 4 },
      // 3D: banks over and rolls right through the screen
      roll: { wind: .7, hit: .1, hold: 2, rest: .5, w: { body: { ry: -.85, s: -.1 }, wingA: { r: -.55 }, wingB: { r: -.3 }, uarm: { r: -.6 }, thigh: { r: .2 } }, s: { body: { s: .1 }, wingA: { r: -.25 }, uarm: { r: -1.1 }, fore: { r: -.35 }, blade: { sy: .4 } }, lit: ['wingA', 'wingB'], charge: [{ at: 'wa', color: C.cyan, r: 11 }, { at: 'wb', color: C.cyan, r: 9 }], sfx: 'charge', hitSfx: 'swing',
        live(q, k, a) { q('body', { ry: TAU * 2 * ease(k / a.hold), rx: Math.sin(k / a.hold * P) * .35 }); q('wingA', { g: -.55 }); q('wingB', { g: -.55 }); } },
      // 3D: rears far away, then swoops at the glass and slams down
      dive: { wind: 1.1, hit: .14, hold: .55, rest: .6, w: { body: { s: -.24, y: -28, rx: -.75 }, wingA: { r: -.75 }, wingB: { r: -.45 }, uarm: { r: -2.3 }, fore: { r: -.4 }, thigh: { r: -.5 }, shin: { r: .8 } }, s: { body: { s: .3, rx: .5, z: 30 }, wingA: { r: .5 }, wingB: { r: .35 }, uarm: { r: -.45 }, fore: { r: .3 }, blade: { sy: .9 }, thigh: { r: .15 }, jaw: { y: 7 } }, lit: ['head', 'fore', 'blade'], sfx: 'servo', hitSfx: 'slam', shake: 11 },
      // Open world: both arms levelled, shutters close, the core winds up for a long time, then the beams open
      cannon: { wind: 1.3, hit: .12, hold: 3.5, rest: .8, w: { uarm: { r: -1.1 }, fore: { r: -.2 }, blade: { sy: -.5 }, wingA: { r: -.6 }, wingB: { r: -.3 }, wingC: { r: .25 }, body: { y: -16, rx: -.3, s: .04 }, head: { y: 6 }, shut: { x: -14 } }, s: { uarm: { r: -1.2 }, fore: { r: -.2 }, blade: { sy: -.35 }, wingA: { r: -.45 }, body: { y: 9, s: -.03 }, shut: { x: 5 }, jaw: { y: 6 } }, lit: ['fore', 'blade', 'shut'], charge: [{ at: 'tip', color: C.pink, r: 17 }, { at: 'core', color: C.orange, r: 20 }], sfx: 'charge', hitSfx: 'boom1', shake: 10,
        live(q, k, a, t) { q('uarm', { r: (ease((k - .6) / (a.hold - 1.2)) - ease((k - a.hold + .45) / .45)) * 1.25, x: Math.sin(t * 57) * 1.2 }); q('body', { y: Math.sin(t * 47) * 1.5 }); q('wingA', { r: Math.sin(t * 21) * .03 }); q('fore', { g: -.4 }); q('blade', { g: -.3 }); } },
      // both fists over the head, a long pause, then the whole weight comes down
      hammer: { wind: 1.1, hit: .11, hold: .5, rest: .8, w: { uarm: { r: -2.65 }, fore: { r: -.55 }, blade: { sy: .5 }, wingA: { r: -.65 }, wingB: { r: -.35 }, body: { y: -24, s: -.08 }, thigh: { r: -.35 }, shin: { r: .55 } }, s: { uarm: { r: .1, y: 16 }, fore: { r: .15, y: 18 }, blade: { sy: 1.15, y: 5 }, wingA: { r: .45 }, wingB: { r: .35 }, body: { y: 22, sy: -.07, sx: .05 }, head: { y: 8 }, jaw: { y: 7 } }, lit: ['fore', 'blade', 'head'], sfx: 'servo', hitSfx: 'slam', shake: 14 },
      // Ink: coils, holds dead still, then is simply somewhere else
      iai: { wind: 1.05, hit: .06, hold: .45, rest: .6, w: { 'uarm*': { r: .85 }, 'fore*': { r: 1.05 }, 'uarm!': { r: -.7 }, 'fore!': { r: .5 }, body: { sy: -.14, sx: .08, y: 14, r: .15 }, head: { y: 6 }, wingA: { r: .6 }, wingB: { r: .45 }, thigh: { r: -.45 }, shin: { r: .65 } }, s: { 'uarm*': { r: -2.1 }, 'fore*': { r: -.4 }, 'blade*': { sy: 1.2 }, 'uarm!': { r: -1 }, body: { sy: .14, sx: -.08, r: -.25 }, wingA: { r: -.65 }, wingB: { r: -.4 }, thigh: { r: .2 } }, lit: ['head', 'blade*'], charge: [{ at: 'eye', color: '#ffffff', r: 9 }], sfx: 'warn', hitSfx: 'swing', shake: 10 }
    }
  });

  // some eras paint a whole model in list order, so keep the added parts at their proper depth
  MODELS.boss_omega.parts.sort((a, b) => a.z - b.z);

  // ---------- attack pieces, shared so the finale can quote them ----------
  const hand = s => s > 0 ? 'hand+' : 'hand-', tip = s => s > 0 ? 'tip+' : 'tip-';
  // an 8-bit invader made of bullets
  const INVADER = ['..#.....#..', '...#...#...', '..#######..', '.##.###.##.', '###########', '#.#######.#', '#.#.....#.#', '...##.##...'];
  function invader(a, x, y, col) { INVADER.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') a.shot(x + (i - 5) * 13, y + j * 13, DOWN, 105, 'orb', col); }); }
  function* scrawl(e, a, s, hold) {
    yield* a.move(e, 'scrawl', { side: s, hold });
    for (let t = 0, i = 0; t < hold; t += .065, i++) {
      const q = a.from(e, tip(s)), ang = DOWN + Math.sin(t * 3.1) * 1.15 + Math.sin(t * 8) * .25;
      a.shot(q.x, q.y, ang, 115 + 35 * Math.sin(t * 9), 'orb', C.cyan, { w: Math.sin(i * .5) * .8 });
      if (i % 9 === 4) { const c = a.from(e, 'core'); for (let k = 0; k < 11; k++) a.shot(c.x, c.y, k / 11 * TAU + t * 1.7 + Math.sin(k * 7) * .1, 80 + Math.sin(k * 4) * 12, 'orb', C.violet, { w: Math.sin(t * 3) * .5 }); }
      if (i % 3 === 0) a.shot(q.x, q.y, ang + .9 * Math.sin(t * 5), 95, 'needle', C.pink, { w: -Math.sin(i * .4) * .9 });
      yield .065;
    }
  }
  function* march(e, a, beats, invaders) {
    const path = [[240, 140], [300, 140], [300, 180], [240, 180], [180, 180], [180, 140], [240, 140]];
    yield* a.move(e, 'march', { hold: beats * .4 });
    for (let i = 0; i < beats; i++) {
      const [x, y] = path[(i + 1) % path.length]; a.go(e, x, y, 13); yield .2;
      for (const s of [-1, 1]) { const q = a.from(e, hand(s)); for (let j = 0; j < 3; j++) a.shot(q.x, q.y, DOWN + (i % 2 ? s * .32 : 0), 125 + j * 22, 'shard', C.green); }
      if (invaders && i % 4 === 2) { const x0 = i % 8 === 2 ? 100 : 380; invader(a, x0, e.y - 20, C.yellow); }
      yield .2;
    }
  }
  function* whirl(e, a, hold) {
    yield* a.move(e, 'whirl', { hold });
    for (let t = 0, i = 0; t < hold - .1; t += .13, i++) {
      for (const s of [-1, 1]) { const q = a.from(e, tip(s)), c = a.from(e, 'core'); a.shot(q.x, q.y, Math.atan2(q.y - c.y, q.x - c.x), 105, 'shard', C.orange, { w: .35 }); }
      if (i % 5 === 0) { const c = a.from(e, 'core'), n = 30, rot = i * .11, col = i % 10 ? C.violet : C.pink; for (let k = 0; k < n; k++) { const g = k / n * TAU; a.shot(c.x, c.y, g + rot, 112 + 38 * Math.cos(g * 5), 'orb', col, { w: i % 10 ? .28 : -.28 }); } }
      yield .13;
    }
  }
  function* roll(e, a) {
    yield* a.move(e, 'roll');
    for (let i = 0; i < 24; i++) {
      for (const s of [-1, 1]) { const q = a.from(e, s > 0 ? 'wa+' : 'wa-'); a.shot(q.x, q.y, DOWN + Math.sin(i * .42) * 1.05 * s, 140, 'orb', s > 0 ? C.cyan : C.pink); }
      if (i % 8 === 3) a.ring(a.from(e, 'core'), 16, 95, 'ring', C.violet, i * .2);
      yield .085;
    }
  }
  function* dive(e, a) {
    const x = clamp(a.px(), 80, 400), y = clamp(a.p.y - 10, 390, 620);
    a.mark({ x, y, r: 82, t: 1.3, hit: .1 });
    yield* a.move(e, 'dive'); a.go(e, x, y - 8, 17); yield .24;
    a.ring({ x, y: y - 8 }, 18, 105, 'orb', C.yellow, Math.random()); a.ring({ x, y: y - 8 }, 12, 150, 'shard', C.orange, Math.random());
    yield .4; a.go(e, 240, 145, 2.6); yield 1.1;
  }
  // the dash: a frozen pose, a lane, and then the cut opens behind it
  function* iai(e, a, s) {
    const x0 = e.x, y0 = e.y, x1 = clamp(a.px() + (a.px() - x0) * .15, 80, 400), y1 = 455;
    a.mark({ shape: 'lane', x1: x0, y1: y0 + 30, x2: x1, y2: y1 + 80, w: 120, t: 1.08, hit: .12, fx: 'none' });
    yield* a.move(e, 'iai', { side: s }); a.go(e, x1, y1, 19); yield .2;
    const g = Math.atan2(y1 - y0, x1 - x0);
    for (let i = 1; i <= 10; i++) { const x = lerp(x0, x1, i / 11), y = lerp(y0, y1, i / 11); for (const d of [-1, 1]) a.shot(x, y, g + d * P / 2 + (i - 5.5) * .06, 4, 'needle', d > 0 ? C.pink : C.cyan, { ac: 80 + i * 8, max: 170 }); yield .016; }
    yield .3; a.fan(a.from(e, tip(s)), 9, 1.6, 180, 'needle', C.yellow); a.ring(a.from(e, 'core'), 18, 100, 'orb', C.violet, s * .1); yield .25; a.go(e, x1 < 240 ? 290 : 190, 140, 3.2); yield .85;
  }
  function cannon(e, a, life) {
    for (const s of [-1, 1]) a.laser(e, { on: tip(s), aim: P / 2, w: 20, warn: .6, life });
  }

  BOSSES.omega = {
    name: 'Omega Build', line: 'Your game. My rules.', model: 'boss_omega', y: 150, eras: true, hit: [[0, -10, 40], [-54, -34, 24], [54, -34, 24], [0, 60, 26]], phases: [
      // 0 Sketch: loose scribbles from the blade, one hand and then the other
      function* (e, a) { let s = 1; while (true) {
        yield* scrawl(e, a, s, 2); a.go(e, 240 - s * 90 + Math.random() * 40, 140 + Math.random() * 30); yield .75; s = -s; } },
      // 1 Vector: thin lines sweep like a radar, wireframe rings fly out through the gaps
      function* (e, a) { let s = 1, n = 0; while (true) {
        a.go(e, 240, 150); yield .4; yield* a.move(e, 'prism');
        for (let i = 0; i < 3; i++) a.laser(e, { on: 'core', ang: DOWN + (i - 1) * .75 - s * .35, rot: s * .32, w: 5, warn: .8, life: 1.9 });
        yield .8; for (let i = 0; i < 4; i++) { shape(a, a.from(e, 'core'), 3 + (n + i) % 3, 6, 120, 'needle', C.green, i * .4 + n); yield .5; }
        yield .5; s = -s; n++;
        yield* a.move(e, 'prism'); for (let i = 0; i < 3; i++) { a.fan(a.from(e, 'core'), 7, 1.5, 150 + i * 30, 'shard', C.cyan); yield .22; }
        yield .7; } },
      // 2 8-bit: steps around a grid like an invader and drops invaders on you
      function* (e, a) { while (true) { yield* march(e, a, 12, true); yield .7; } },
      // 3 16-bit: the spinning set piece
      function* (e, a) { a.go(e, 240, 165); while (true) { yield* whirl(e, a, 3.2); yield .9; a.go(e, 180 + Math.random() * 120, 165); yield .5; } },
      // 4 32-bit: polygons of bullets from the frame it builds
      function* (e, a) { let t = 0, k = 0; while (true) {
        yield* a.move(e, 'prism');
        for (let i = 0; i < 5; i++, k++) {
          const col = [C.cyan, C.pink, C.yellow][k % 3];
          if (i % 2) for (const s of [-1, 1]) shape(a, a.from(e, hand(s)), 3, 5, 130, 'shard', col, t + s);
          else shape(a, a.from(e, 'core'), 4 + k % 3, [8, 7, 6][k % 3], 145, 'shard', col, t);
          t += .5; yield .52;
        }
        a.go(e, 140 + Math.random() * 200, 150); yield .9; } },
      // 5 3D: barrel roll, then it comes at the glass
      function* (e, a) { while (true) { a.go(e, 240, 150); yield* roll(e, a); yield .7; yield* dive(e, a); } },
      // 6 HD: painted blade arcs, left, right, then both
      function* (e, a) { let s = 1, n = 0; while (true) {
        yield* a.move(e, 'slash', { side: s });
        for (let i = 0; i < 16; i++) { const q = a.from(e, tip(s)), g = DOWN + s * lerp(-1.25, 1, i / 15); a.shot(q.x, q.y, g, 118 + i * 5, 'needle', C.pink); a.shot(q.x, q.y, g - s * .07, 92 + i * 3.5, 'orb', C.violet); if (i % 2) a.shot(q.x, q.y, g + s * .07, 150 + i * 5, 'needle', C.yellow); yield .014; }
        yield .55; s = -s;
        if (++n % 3 === 0) { a.go(e, 240, 150); yield* a.move(e, 'whirl', { hold: 1.2, wind: .7 }); for (let k = 0; k < 4; k++) { a.ring(a.from(e, 'core'), 22, 100 + k * 16, k % 2 ? 'orb' : 'star', k % 2 ? C.cyan : C.yellow, k * .09); yield .2; } yield .8; }
        else { a.go(e, 240 + s * 80, 145); yield .4; } } },
      // 7 Open world: slow, heavy, huge. Sweeping beams, then the hammer
      function* (e, a) { a.go(e, 240, 140); while (true) {
        yield* a.move(e, 'cannon'); cannon(e, a, 2.45);
        for (let i = 0; i < 10; i++) { yield .31; if (i > 2 && i % 2) a.fan(a.from(e, 'core'), 5, .55, 135, 'big', C.orange); if (i % 2 === 0) a.ring(a.from(e, 'core'), 20, 88, 'ring', C.violet, i * .08); }
        yield .9; a.go(e, clamp(a.px(), 110, 370), clamp(a.p.y - 180, 200, 420), 2.6); yield .9;
        for (const s of [-1, 1]) a.mark({ r: 48, t: 1.22, on: e, dx: s * 40, dy: 170 });
        yield* a.move(e, 'hammer'); yield .12;
        for (const s of [-1, 1]) a.ring({ x: e.x + s * 40, y: e.y + 170 }, 18, 105, 'orb', C.yellow, s * .1);
        yield .3; a.ring({ x: e.x, y: e.y + 150 }, 28, 140, 'shard', C.pink); yield .25; a.ring({ x: e.x, y: e.y + 150 }, 28, 110, 'orb', C.orange, .11); yield .45; a.go(e, 240, 140, 2); yield 1.2; } },
      // 8 Ink: freeze, strike, and a last stand made of everything it has done
      function* (e, a) { let s = 1, r = 0; while (true) {
        yield* iai(e, a, s); s = -s;
        yield* iai(e, a, s); s = -s;
        const k = r++ % 4;
        if (k === 0) { a.go(e, 240, 150, 3); yield* whirl(e, a, 1.8); }
        else if (k === 1) { a.go(e, 240, 140, 3); yield* a.move(e, 'march', { hold: 1.4 }); let g = 110 + Math.random() * 260; for (let i = 0; i < 3; i++) { for (const d of [-1, 1]) a.fan(a.from(e, hand(d)), 3, .4, 190, 'needle', C.green); wall(a, e.y + 30, g, 52, 135, 'orb', C.yellow); g = clamp(g + (Math.random() - .5) * 170, 80, 400); yield .55; } }
        else if (k === 2) yield* dive(e, a);
        else { a.go(e, 240, 135, 3); yield .4; yield* a.move(e, 'cannon', { hold: 3, wind: 1 }); cannon(e, a, 2); yield 1.2; yield* scrawl(e, a, s, 1.4); }
        yield .6; } }
    ].map(gen => function* (e, a) { e.rot = 0; yield* gen(e, a); })
  };
}
