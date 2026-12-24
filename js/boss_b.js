// Bosses of levels 4 to 6: skeleton, moves and attack patterns.
{
  const P = Math.PI, { DOWN, C, drift } = PAT, sin = Math.sin, cos = Math.cos, max = Math.max, abs = Math.abs;
  const ABS = ['ab1', 'ab2', 'ab3', 'ab4'];
  // the same pose for every abdomen segment, scaled per segment: a curl (*) mirrors with the side of the move
  const curl = (a, b, c, d) => ({ 'ab1*': { r: a }, 'ab2*': { r: b }, 'ab3*': { r: c }, 'ab4*': { r: d } });

  // ---------- Mother Mantis: folds her scythes and slashes, curls up to lay wasps, pounces, blooms. ----------
  rig('boss_mantis', {
    joints: {
      body: { at: [0, 0], z: 11 },
      blur: { at: [14, -24], z: 2 }, wing: { at: [14, -24], parts: [0, 1], z: 3 }, hind: { at: [16, -6], parts: [2, 3], z: 4 },
      ab1: { at: [0, -32], z: 8 }, ab2: { at: [0, -56], in: 'ab1', z: 7 }, ab3: { at: [0, -76], in: 'ab2', z: 6 }, ab4: { at: [0, -92], in: 'ab3', z: 5 },
      arm: { at: [16, 2], z: 10 }, fore: { at: [49, 5], in: 'arm', z: 13 }, blade: { at: [62, 32], in: 'fore', parts: [11, 12, 13, 14], z: 18 },
      head: { at: [0, 22], parts: [15, 16, 17, 18], z: 17 }, pupil: { at: [18, 30], in: 'head', z: 17.5 }, mand: { at: [8, 53], in: 'head', z: 17.6 },
      ant: { at: [10, 54], in: 'head', z: 16 }, ant2: { at: [22, 71], in: 'ant', z: 16.1 }
    },
    drop: [4, 5, 6, 7, 9, 10, 19, 20],
    extra(k) {
      k.j('blur'); k.m('w', 2, [12, -30, 74, -92, 104, -70, 88, -34, 18, -8]);
      k.j('wing'); k.m('b', 4, [16, -25, 72, -83, 75, -80, 19, -21]); k.m('b', 4, [20, -18, 94, -60, 95, -56, 22, -13]);
      k.j('ab1'); k.p('b', 8, [-15, -26, 15, -26, 19, -46, 15, -62, -15, -62, -19, -46]); k.b('a', 10, 0, -49, 28, 8);
      k.j('ab2'); k.p('b', 7, [-14, -51, 14, -51, 17, -68, 12, -82, -12, -82, -17, -68]); k.b('a', 9, 0, -68, 25, 8);
      k.j('ab3'); k.p('b', 6, [-11, -72, 11, -72, 14, -84, 9, -97, -9, -97, -14, -84]); k.b('a', 8, 0, -85, 20, 7);
      k.j('ab4'); k.p('b', 5, [-8, -90, 8, -90, 8, -100, 3, -110, -3, -110, -8, -100]); k.d('g', 8, 0, -101, 4.6, 8);
      k.j('arm'); k.m('b', 10, [13, -6, 30, -11, 52, -2, 55, 12, 42, 15, 28, 9, 13, 11]); k.m('a', 10.5, [18, -4, 32, -7, 46, 0, 30, 2]);
      k.j('fore'); k.m('b', 13, [42, 2, 52, -5, 62, 4, 72, 29, 62, 39, 54, 33, 48, 14]); k.m('c', 13.4, [50, 17, 40, 23, 53, 24]); k.m('c', 13.4, [55, 27, 46, 35, 59, 34]); k.D('a', 13.8, 49, 5, 6.5, 8);
      k.j('blade'); k.D('a', 17.5, 62, 33, 6, 8);
      k.j('pupil'); k.D('d', 21, 17, 31, 3.6, 8);
      k.j('mand'); k.m('d', 19, [3, 52, 15, 50, 16, 63, 5, 73, 9, 61, 3, 59]);
      k.j('ant'); k.m('d', 16, [7, 52, 13, 51, 25, 70, 21, 72]);
      k.j('ant2'); k.m('d', 16, [20, 69, 25, 69, 40, 81, 37, 84]); k.D('c', 16.5, 39, 83, 3.4, 8);
    },
    hits: [[0, 0, 26], [0, 40, 24], [52, 58, 17, 'blade'], [0, -66, 17, 'ab2'], [0, -96, 11, 'ab4']],
    points: { mouth: ['head', 0, 56], thorax: ['body', 0, 8], egg: ['ab4', 0, -108], tip: ['blade', 36, 94], wingtip: ['wing', 92, -68], elbow: ['fore', 49, 5] },
    breaks: { 1: ['hind'], 2: ['ant2'] },
    idle(p, t, e) {
      const mad = (e.phase || 0) >= 2, b = sin(t * (mad ? 55 : 31));
      p('body', { y: sin(t * 2.6) * 3, x: sin(t * 1.3) * 2, r: e.lean * .08, ry: e.lean * .3 });
      p('wing', { r: b * (mad ? .14 : .07), sy: -max(0, sin(t * 31 + 1)) * .07 }); p('blur', { r: mad ? -b * .22 + .06 : b * .07, sy: -max(0, sin(t * 31 + 1)) * .07 }); p('hind', { r: sin(t * 31 + 2) * .05 });
      ABS.forEach((j, i) => p(j, { r: sin(t * 1.9 - i * .8) * .07 - e.lean * .05, s: sin(t * 3.4 - i) * .025 }));
      p('arm', { r: sin(t * 1.7) * .07 }); p('fore', { r: sin(t * 1.7 + .7) * .1 - .06 }); p('blade', { r: sin(t * 1.7 + 1.4) * .12 });
      p('head', { r: -e.lx * .3 + sin(t * .9) * .05, x: e.lx * 4 }); p('pupil+', { x: e.lx * 4, y: e.ly * 3 }); p('pupil-', { x: -e.lx * 4, y: e.ly * 3 });
      p('mand', { r: -max(0, sin(t * 7)) * .16 }); p('ant', { r: sin(t * 2.3) * .22 - .05 }); p('ant2', { r: sin(t * 2.3 - 1) * .3 });
    },
    moves: {
      intro: { wind: 1.1, hit: .14, hold: .5, rest: .6, w: { body: { y: -14, s: -.08 }, wing: { r: .7, s: -.2 }, blur: { r: .7, s: -.2 }, arm: { r: -.1 }, fore: { r: .5 }, blade: { r: .9 }, head: { y: -6 } }, s: { body: { s: .08 }, wing: { r: -.22, s: .2 }, blur: { r: -.05, s: .2 }, arm: { r: -.55 }, fore: { r: -.6 }, blade: { r: -1.1 }, mand: { r: -.6 } }, lit: ['pupil', 'head'], hitSfx: 'roar', shake: 8, live(p, t) { p('wing', { r: sin(t * 60) * .12 }); p('head', { r: sin(t * 40) * .06 }); } },
      // the scythe creeps up, high and folded, then whips across her front
      slash: { wind: .95, hit: .1, hold: .25, rest: .65, w: { 'arm*': { r: -.55, y: -8 }, 'fore*': { r: -.85 }, 'blade*': { r: -1.45, s: .3, z: 22 }, body: { r: -.12, x: -6 }, head: { r: .16 } }, s: { 'arm*': { r: .5, y: 22 }, 'fore*': { r: .05, s: .3 }, 'blade*': { r: -.1, s: .75, z: 26 }, body: { r: .14, y: 14 }, head: { r: -.1 } }, lit: ['blade*', 'pupil'], charge: [{ at: 'tip*', color: '#e9f07a', r: 13 }], sfx: 'servo', hitSfx: 'swing', shake: 7 },
      // both scythes open wide and snap shut down the middle
      scissor: { wind: 1, hit: .1, hold: .3, rest: .65, w: { arm: { r: -.75, y: -6 }, fore: { r: -.6 }, blade: { r: -.85, s: .25, z: 20 }, body: { y: -16 }, wing: { r: -.2 }, head: { y: -5 } }, s: { arm: { r: .4, y: 28 }, fore: { r: -.1, s: .3 }, blade: { r: -.2, s: .8, z: 22 }, body: { y: 22 }, mand: { r: -.5 } }, lit: ['blade', 'pupil'], charge: [{ at: 'tip', color: '#e9f07a', r: 11 }], sfx: 'servo', hitSfx: 'swing', shake: 8 },
      // the abdomen curls round to her side and pumps out wasps
      lay: { wind: .8, hit: .12, hold: 1, rest: .7, w: { ...curl(.3, .4, .45, .5), body: { r: -.06, y: 4 }, head: { y: 5 } }, s: { ...curl(.5, .62, .72, .8), body: { r: -.1 }, wing: { r: .25 }, blur: { r: .25 } }, lit: ['ab4', 'ab3'], charge: [{ at: 'egg', color: '#ff4f8a', r: 15 }], sfx: 'charge', live(p, t) { ABS.forEach((j, i) => p(j, { s: max(0, sin(t * 14 - i * 1.2)) * .2 })); } },
      // wings cock high behind her and clap down, one wave of bullets per clap
      gust: { wind: .7, hit: .09, hold: 2.5, rest: .5, w: { wing: { r: -.5, s: .16 }, blur: { r: -.3, s: .16 }, hind: { r: -.4 }, body: { y: -12, s: -.04 }, arm: { r: -.3 } }, s: { wing: { r: .3 }, blur: { r: .15 }, hind: { r: .25 }, body: { y: 6 } }, lit: ['wing'], charge: [{ at: 'wingtip', color: '#cdeee0', r: 12 }], sfx: 'swing', live(p, t) { const k = (t % .8) / .8, f = k < .12 ? 0 : -(k - .12) / .88; p('wing', { r: f * .7, s: -f * .1 }); p('blur', { r: f * .4 }); p('hind', { r: f * .4 }); p('body', { y: f * 8 }); } },
      // head rears back, jaws wide, then spits
      hiss: { wind: .65, hit: .08, hold: .45, rest: .4, w: { head: { y: -14, s: -.08 }, mand: { r: -.9, s: .3 }, body: { y: -8 }, ant: { r: -.7 }, arm: { r: -.3 } }, s: { head: { y: 9, s: .18 }, mand: { r: -.55, s: .3 }, body: { y: 6 }, ant: { r: .3 } }, lit: ['head', 'mand'], charge: [{ at: 'mouth', color: '#ff4f8a', r: 14 }], sfx: 'charge', live(p, t) { p('head', { x: sin(t * 45) * 2 }); } },
      // crouches with everything folded, then throws herself down the screen
      pounce: { wind: 1.05, hit: .1, hold: .55, rest: .7, w: { body: { y: -24, s: -.1 }, arm: { r: .1, y: -8 }, fore: { r: -.9 }, blade: { r: -.5 }, wing: { r: -.45, s: .1 }, blur: { r: -.2 }, hind: { r: -.3 }, ...curl(0, 0, 0, 0), head: { y: -6 } }, s: { body: { s: .14 }, arm: { r: .25, y: 12 }, fore: { r: -.2, s: .15 }, blade: { r: -.15, s: .35 }, wing: { r: .55 }, blur: { r: .7 }, mand: { r: -.6 } }, lit: ['pupil', 'blade'], sfx: 'servo', hitSfx: 'roar', shake: 6, live(p, t) { p('blade', { r: sin(t * 40) * .1 }); } },
      // the flower: everything opens at once and stays open, breathing
      bloom: { wind: 1.1, hit: .14, hold: 7.8, rest: .8, w: { body: { s: -.1 }, wing: { r: .8, s: -.25 }, blur: { r: .8, s: -.25 }, hind: { r: .5 }, arm: { r: .15 }, fore: { r: .5 }, blade: { r: 1 }, head: { y: -8, s: -.1 } }, s: { body: { s: .08 }, wing: { r: -.18, s: .22 }, blur: { r: -.18, s: .22 }, hind: { r: -.35, s: .25 }, arm: { r: -.7, y: -4 }, fore: { r: -.45 }, blade: { r: -.85, s: .25 }, ab1: { s: .08 }, ab4: { s: .15 }, mand: { r: -.7 } }, lit: ['head', 'ab4', 'wing'], charge: [{ at: 'thorax', color: '#ff8fc0', r: 22 }], sfx: 'charge', hitSfx: 'roar', shake: 7, live(p, t) { const b = sin(t * 5.3); p('wing', { r: b * .12 + sin(t * 57) * .05 }); p('blur', { r: b * .12 - sin(t * 57) * .2 }); p('hind', { r: -b * .15 }); p('arm', { r: b * .12 }); p('blade', { r: -b * .2 }); p('body', { r: sin(t * 2.6) * .06 }); ABS.forEach((j, i) => p(j, { r: sin(t * 5.3 - i) * .12 })); } }
    }
  });
  // the scythe swipe: a marked wedge in front of one arm; `fire` adds stars flung off the blade
  function* slash(e, a, s, fire) {
    a.mark({ shape: 'cone', x: e.x, y: e.y + 30, ang: DOWN, spread: 1.5, r: 195, t: 1.03, hit: .14, on: e, dx: 0, dy: 30 });
    yield* a.move(e, 'slash', { side: s }); yield .05;
    if (fire) { const q = a.from(e, s > 0 ? 'tip+' : 'tip-'); for (let i = 0; i < 14; i++) a.shot(q.x, q.y, DOWN + s * (1.2 - i * .19), 60, 'star', C.green, { ac: 130, max: 260 }); }
  }
  function* pounce(e, a) {
    const x = clamp(a.px(), 80, 400); a.go(e, x, 120, 3); yield .55; a.mark({ shape: 'lane', x1: x, y1: 140, x2: x, y2: 600, w: 126, t: 1.13, hit: .2, fx: 'none' });
    yield* a.move(e, 'pounce'); a.go(e, x, 440, 7); yield .45; a.shake(10); a.sfx('slam'); a.ring(a.from(e, 'thorax'), 18, 120, 'orb', C.pink); yield .3; a.go(e, 240, 160, 2.2); yield 1.1;
  }
  BOSSES.mantis = { kids: ['wasp'],
    name: 'Mother Mantis', line: 'Let us prey.', model: 'boss_mantis', y: 160, hit: [[0, 0, 26], [0, 38, 24], [-52, 60, 18], [52, 60, 18], [0, -70, 18]], phases: [
      function* (e, a) { let t = 0, s = 1; while (true) {
        yield* a.move(e, 'gust'); for (let k = 0; k < 4; k++) { const q = a.from(e, 'thorax'); for (let i = 0; i < 30; i++) { const g = i / 30 * TAU; a.shot(q.x, q.y + 20, g + t, 105 + 45 * sin(g * 5), 'orb', k % 2 ? C.pink : C.yellow); } t += .2; yield .8; } drift(a, e, 160); yield .9;
        yield* slash(e, a, s); s = -s; yield 1; } },
      function* (e, a) { let s = 1, n = 0; while (true) {
        for (let i = 0; i < 2; i++) { yield* slash(e, a, s, true); s = -s; yield .55; }
        if (a.count('wasp') < 4) { yield* a.move(e, 'lay', { side: s }); for (let i = 0; i < 2; i++) { const q = a.from(e, 'egg'); a.spawn('wasp', q.x + s * i * 24, q.y); a.burst(q.x, q.y, 8, '#ff4f8a', 110, 5); a.sfx('punch'); yield .4; } yield .5; }
        yield* a.move(e, 'hiss'); for (let i = 0; i < 2; i++) { a.fan(a.from(e, 'mouth'), 5, .6, 165, 'needle', C.pink); yield .2; } drift(a, e, 160); yield .8;
        if (++n % 2 === 0) yield* pounce(e, a); } },
      function* (e, a) { let t = 0, s = 1, n = 0; a.go(e, 240, 160); while (true) {
        yield* a.move(e, 'bloom'); for (let i = 0; i < 40; i++) { t += .09; const q = a.from(e, 'thorax'); for (let k = 0; k < 5; k++) { a.shot(q.x, q.y + 12, k / 5 * TAU + t, 130, 'orb', C.pink, { w: .35 }); a.shot(q.x, q.y + 12, k / 5 * TAU - t, 130, 'orb', C.green, { w: -.35 }); } yield .19; } yield 1.1;
        if (++n % 2) { a.mark({ shape: 'lane', x1: e.x, y1: e.y + 50, x2: e.x, y2: e.y + 260, w: 116, t: 1.08 }); yield* a.move(e, 'scissor'); yield .1; for (const k of [-1, 1]) a.fan(a.from(e, k > 0 ? 'tip+' : 'tip-'), 3, .7, 150, 'shard', C.yellow); yield .9; yield* slash(e, a, s, true); s = -s; yield .9; }
        else yield* pounce(e, a);
        a.go(e, 240, 160); yield .5; } }]
  };

  // the ice rod is four short links: one long stretched bar would smear every era's outline
  const RODS = ['rod0', 'rod1', 'rod2', 'rod3'];
  const rodPose = (side, d, x = 0) => Object.fromEntries(RODS.map((j, i) => [j + side, { y: i * (d / 4 - 3), sy: d / 120 - .117, x: x * i / 4 }]));
  // cancels the idle arm sway while fists are out, so they land where the ground is marked (s = '*' for one side)
  const steady = s => (p, st, k, a, t) => { const w = st === 'wind' ? k : st === 'rest' ? 1 - k : 1; p('sh' + s, { r: -sin(t * 1.7) * .04 * w }); p('arm' + s, { r: -sin(t * 1.7 - 1) * .07 * w }); p('fist' + s, { r: -sin(t * 1.7 - 1.8) * .1 * w }); };
  // ---------- Cryo Colossus: rocket fists on rods of ice, crown spikes that grow, a reactor behind an iris. ----------
  rig('boss_cryo', {
    joints: {
      body: { at: [0, 0], z: 10 },
      sh: { at: [46, -30], parts: [0, 1], z: 5 }, spa: { at: [75, -53], in: 'sh', parts: [2, 3], z: 8 }, spb: { at: [91, -39], in: 'sh', parts: [4, 5], z: 8 },
      arm: { at: [88, -12], in: 'sh', z: 6 }, rod0: { at: [92, 4], in: 'arm', z: 7.3 }, rod1: { at: [92, 4], in: 'arm', z: 7.2 }, rod2: { at: [92, 4], in: 'arm', z: 7.1 }, rod3: { at: [92, 4], in: 'arm', z: 7 }, fist: { at: [92, 14], in: 'arm', parts: [10, 11, 12, 13, 14, 15], z: 14 }, jet: { at: [92, 6], in: 'fist', z: 13 },
      chest: { at: [0, -16], parts: [7], z: 13 }, core: { at: [0, -16], in: 'chest', parts: [8, 9], z: 16 },
      irisx: { at: [12, -16], in: 'chest', z: 19 }, irisu: { at: [0, -28], in: 'chest', z: 19.1 }, irisd: { at: [0, -4], in: 'chest', z: 19.2 },
      head: { at: [0, -48], parts: [16, 17, 18], z: 17 }, horn: { at: [15, -52], in: 'head', z: 16 }, hornc: { at: [0, -64], in: 'head', z: 16.1 }
    },
    extra(k) {
      k.j('body'); k.m('b', 11, [30, 8, 48, -14, 40, 18, 22, 30]); k.p('b', 11, [-14, 18, 14, 18, 0, 34]);
      k.j('arm'); k.m('b', 6, [76, -24, 100, -22, 104, 12, 82, 16]); k.m('a', 6.5, [82, -18, 94, -17, 96, 8, 86, 10]); k.D('d', 7, 90, -10, 7, 8);
      RODS.forEach(j => { k.j(j); k.m('c', 7, [85, 4, 99, 4, 95, 19, 100, 34, 84, 34, 89, 19]); k.m('g', 9, [90, 6, 94, 6, 93, 32, 91, 32]); });
      k.j('jet'); k.m('g', 9, [80, 8, 84, -18, 89, -6, 92, -34, 96, -6, 101, -18, 104, 8]); k.m('c', 9.5, [87, 8, 92, -18, 97, 8]);
      k.j('irisx'); k.m('a', 19, [1, -16, 10, -26, 14, -16, 10, -6]);
      k.j('irisu'); k.p('a', 19, [0, -17, -9, -26, 0, -30, 9, -26]);
      k.j('irisd'); k.p('a', 19, [0, -15, 9, -6, 0, -2, -9, -6]);
      k.j('horn'); k.m('c', 16, [8, -54, 20, -46, 36, -78]); k.m('g', 16.5, [15, -54, 19, -51, 29, -68]);
      k.j('hornc'); k.p('c', 16, [-6, -62, 6, -62, 0, -90]); k.p('g', 16.5, [-2, -64, 2, -64, 0, -78]);
    },
    hits: [[0, -14, 46], [72, -28, 26, 'sh'], [92, 26, 20, 'fist']],
    points: { core: ['core', 0, -16], knuckle: ['fist', 92, 56], spa: ['spa', 78, -86], spb: ['spb', 106, -66], horn: ['horn', 36, -78], crown: ['hornc', 0, -90], head: ['head', 0, -54] },
    breaks: { 1: ['spb'], 2: ['irisx', 'irisu', 'irisd'] },
    idle(p, t, e) {
      const br = sin(t * 1.7);
      p('body', { y: sin(t * 1.7 - .6) * 2.5, r: e.lean * .06, ry: e.lean * .3 }); p('chest', { s: br * .035, y: -br }); p('core', { s: max(0, sin(t * 3.4)) * .1 });
      p('sh', { y: -br * 3.5, r: br * .04 }); p('arm', { r: sin(t * 1.7 - 1) * .07 }); p('fist', { r: sin(t * 1.7 - 1.8) * .1, y: max(-1, sin(t * 1.7 - 1.4)) * 2 }); RODS.forEach((j, i) => p(j, { sy: -.75, y: i * 3 })); p('jet', { s: -.78 });
      p('spa', { s: sin(t * 2.3) * .05 }); p('spb', { s: sin(t * 2.3 + 2) * .06 }); p('horn', { s: -.36 + sin(t * 2) * .05 }); p('hornc', { s: -.3 + sin(t * 2 + 1.5) * .06 });
      p('head', { x: e.lx * 4, y: e.ly * 2 - br * 1.5, r: -e.lx * .08 });
      p('irisx', { x: 2 }); p('irisu', { y: -2 }); p('irisd', { y: 2 });
    },
    moves: {
      intro: { wind: 1.1, hit: .14, hold: .5, rest: .7, w: { body: { y: -8, s: -.06 }, sh: { r: .25, y: 8 }, arm: { r: .4 }, fist: { r: -.3 }, head: { y: 14 }, horn: { s: -.5 }, hornc: { s: -.55 } }, s: { body: { s: .05 }, sh: { r: -.22, y: -8 }, arm: { r: -.6 }, fist: { r: -.35, s: .15 }, head: { y: -5 }, horn: { s: .9 }, hornc: { s: .9 }, spa: { s: .5 }, spb: { s: .5 }, irisx: { x: 7 }, irisu: { y: -7 }, irisd: { y: 7 } }, lit: ['core', 'head'], hitSfx: 'roar', shake: 9 },
      // every spike on him grows long and bright, then snaps off as shards
      spikes: { wind: .85, hit: .08, hold: .15, rest: .9, w: { horn: { s: 1.15 }, hornc: { s: 1.25 }, spa: { s: .95 }, spb: { s: .95 }, head: { y: 10 }, sh: { r: -.14, y: -6 }, body: { y: 5, s: -.04 }, arm: { r: .15 } }, s: { horn: { s: -.5 }, hornc: { s: -.55 }, spa: { s: -.75 }, spb: { s: -.75 }, head: { y: -7 }, sh: { r: .1, y: 6 }, body: { y: -6, s: .04 } }, lit: ['horn', 'hornc', 'spa', 'spb'], charge: [{ at: 'crown', color: '#4df3ff', r: 11 }, { at: 'spa', color: '#4df3ff', r: 9 }], sfx: 'charge', hitSfx: 'missile', shake: 4 },
      // the iris opens on the reactor and he braces for the beam
      beam: { wind: .9, hit: .1, hold: 4, rest: .6, w: { irisx: { x: 8 }, irisu: { y: -8 }, irisd: { y: 8 }, core: { s: .5 }, sh: { r: .18, y: 5, x: 5 }, arm: { r: -.5 }, fist: { r: -.3 }, body: { y: -10, s: -.04 }, head: { y: -9 } }, s: { irisx: { x: 12 }, irisu: { y: -12 }, irisd: { y: 12 }, core: { s: .85 }, chest: { s: .1 }, sh: { r: -.16 }, arm: { r: -.65 }, fist: { r: -.3 }, head: { y: -12 } }, lit: ['core'], charge: [{ at: 'core', color: '#4df3ff', r: 24 }], sfx: 'charge', live(p, t) { p('body', { x: sin(t * 50) * 1.6, y: -4 }); p('core', { s: sin(t * 40) * .1 }); p('sh', { y: sin(t * 33) * 2 }); } },
      // both fists up over his head, then down on rods of ice
      hammer: { wind: 1, hit: .1, hold: .45, rest: .8, w: { sh: { r: -.3, y: -14 }, arm: { r: -.55 }, fist: { r: .5, y: -34, s: .35, z: 34 }, body: { y: -12, s: -.03 }, head: { y: 6 } }, s: { sh: { y: 8 }, fist: { x: -4, y: 154, s: .3 }, ...rodPose('', 154, -4), body: { y: 16, sy: -.05 }, head: { y: 5 } }, lit: ['fist'], charge: [{ at: 'knuckle', color: '#4df3ff', r: 12 }], sfx: 'servo', hitSfx: 'slam', shake: 12, always: steady('') },
      // hugs himself and shivers while frost builds, then bursts outward
      shiver: { wind: 1, hit: .1, hold: .9, rest: .6, w: { sh: { r: .2, x: -6 }, arm: { r: .55 }, fist: { x: -24, y: 2, r: .5 }, body: { s: -.09 }, head: { y: 9 }, horn: { s: .4 }, hornc: { s: .4 }, spa: { s: .3 } }, s: { sh: { r: -.28, x: 6, y: -6 }, arm: { r: -.8 }, fist: { r: -.6, y: -6, s: .2 }, body: { s: .12 }, chest: { s: .08 }, head: { y: -8 }, horn: { s: .8 }, hornc: { s: .8 }, spa: { s: .7 }, spb: { s: .7 }, irisx: { x: 4 }, irisu: { y: -4 }, irisd: { y: 4 } }, lit: ['chest', 'core', 'horn', 'hornc'], charge: [{ at: 'core', color: '#ffffff', r: 28 }], sfx: 'charge', hitSfx: 'boom1', shake: 7, always(p, st, k, a, t) { if (st === 'wind') { const j = sin(t * 68) * (2 + 4 * k); p('body', { x: j }); p('sh', { x: j * .6 }); p('head', { x: -j * .7 }); p('fist', { x: -j * .5 }); } } },
      // one fist cocks back, lights its jet and flies down the lane on a rod of ice
      rocket: { wind: 1.05, hit: .14, hold: .4, rest: .85, w: { 'sh*': { r: -.18, y: -8 }, 'arm*': { r: -.04 }, 'fist*': { y: -30, s: .25, z: 24 }, 'jet*': { s: .25 }, body: { r: -.07, x: -5 } }, s: { 'sh*': { y: 8 }, 'fist*': { y: 318, s: .28 }, ...rodPose('*', 318), 'jet*': { s: 1.05 }, body: { y: -8 } }, lit: ['fist*', 'jet*'], charge: [{ at: 'knuckle*', color: '#4df3ff', r: 13 }], sfx: 'servo', hitSfx: 'missile', shake: 8, live(p, t) { p('fist*', { x: sin(t * 70) * 1.5 }); p('jet*', { s: sin(t * 45) * .15 }); },
        always: steady('*') },
      // both fists thrust forward and pump out volleys
      cannon: { wind: .8, hit: .1, hold: 3, rest: .6, w: { sh: { r: .1, y: -8 }, arm: { r: -.6 }, fist: { r: .3, y: -12, s: .1 }, body: { y: -8 } }, s: { sh: { r: -.08, y: 4 }, arm: { r: -.3 }, fist: { r: .12, y: 14, s: .2 }, head: { y: 6 } }, lit: ['fist'], charge: [{ at: 'knuckle', color: '#4df3ff', r: 14 }], sfx: 'charge', live(p, t) { const k = max(0, 1 - ((t % .42) / .42) * 2.6); p('fist', { y: -k * 15, s: k * .1 }); p('sh', { y: -k * 5 }); p('body', { y: -k * 3 }); } }
    }
  });
  function* hammer(e, a) {
    for (const s of [-1, 1]) a.mark({ r: 56, t: 1.07, on: e, dx: s * 88, dy: 186 });
    yield* a.move(e, 'hammer'); yield .1; for (const s of [-1, 1]) a.ring({ x: e.x + s * 88, y: e.y + 186 }, 10, 125, 'shard', C.cyan, s * .2);
  }
  function* rocket(e, a, s) {
    const x = clamp(a.px() - s * 92, 100, 380); a.go(e, x, 145, 4); yield 1; const fx = x + s * 92;
    a.mark({ shape: 'lane', x1: fx, y1: e.y + 50, x2: fx, y2: e.y + 400, w: 62, t: 1.12, hit: .22, fx: 'none' });
    yield* a.move(e, 'rocket', { side: s }); yield .14; const q = a.from(e, s > 0 ? 'knuckle+' : 'knuckle-'); a.shake(8); a.sfx('slam'); a.boom(q.x, q.y, 1); a.ring(q, 10, 115, 'orb', C.violet, .3);
  }
  BOSSES.cryo = {
    name: 'Cryo Colossus', line: 'Chill out. Permanently.', model: 'boss_cryo', y: 150, hit: [[0, -14, 46], [-70, -26, 28], [70, -26, 28], [-92, 28, 20], [92, 28, 20]], phases: [
      function* (e, a) { while (true) {
        yield* a.move(e, 'shiver'); for (let k = 0; k < 3; k++) { a.ring(a.from(e, 'core'), 18, 210, 'shard', C.cyan, k * .17, { stop: .55, hold: .35 + k * .3, reaim: 190 }); yield .3; } drift(a, e); yield 1.5;
        yield* a.move(e, 'spikes'); for (const n of ['horn+', 'horn-', 'spa+', 'spa-']) { const q = a.from(e, n); a.fan(q, 2, .16, 165, 'shard', C.cyan); } a.fan(a.from(e, 'crown'), 7, 1.1, 150, 'orb', C.violet); yield 1.1;
        yield* hammer(e, a); yield 1.1; } },
      function* (e, a) { let s = 1; while (true) {
        yield* a.move(e, 'spikes'); for (const n of ['horn+', 'horn-', 'crown', 'spa+', 'spa-']) { const q = a.from(e, n); a.burst(q.x, q.y, 6, '#4df3ff', 140, 5); a.shot(q.x, q.y, -DOWN + (q.x - e.x) * .004, 260, 'shard', C.cyan); } yield .25;
        yield* a.move(e, 'beam', { wind: .75 }); a.laser(e, { on: 'core', ang: DOWN + s * 1, w: 20, warn: .6, life: 3.4, rot: -s * .55 }); s = -s; yield .9;
        for (let i = 0; i < 16; i++) { a.shot(Math.random() * W, -10, DOWN + (Math.random() - .5) * .2, 90 + Math.random() * 60, 'star', C.cyan); if (i % 5 === 2) a.fan(a.from(e, 'head'), 3, .5, 150, 'orb', C.pink); yield .2; } yield .8;
        yield* rocket(e, a, s); yield 1.4; drift(a, e); yield .5; } },
      function* (e, a) { let t = 0, s = 1; while (true) {
        a.go(e, 240, 140); yield* a.move(e, 'cannon'); for (let i = 0; i < 7; i++) { for (const k of [-1, 1]) { const q = a.from(e, k > 0 ? 'knuckle+' : 'knuckle-'); for (let j = 0; j < 7; j++) a.shot(q.x, q.y, DOWN + (j - 3) * .3 + sin(t) * .3, 145, 'shard', C.cyan); } t += .7; yield .42; } yield .5;
        yield* a.move(e, 'shiver', { wind: .85 }); a.ring(a.from(e, 'core'), 26, 230, 'orb', C.violet, 0, { stop: .6, hold: .5, reaim: 170 }); yield 1.5;
        for (let i = 0; i < 2; i++) { yield* rocket(e, a, s); s = -s; yield .7; }
        a.go(e, 240, 140); yield .6; yield* hammer(e, a); yield .9; } }]
  };

  // ---------- The Furnace: a foundry with a face. Drops its jaw, opens its side doors, inhales, stomps, comes apart. ----------
  const EMBERS = ['em0', 'em1', 'em2', 'em3', 'em4', 'em5'];
  // embers that stream into the mouth, k = time
  const suck = (p, t, w) => EMBERS.forEach((j, i) => { const k = (t * 1.7 + i / 6) % 1, g = i * 2.4 + .6, r = (1 - k) * 110; p(j, { x: cos(g) * r, y: abs(sin(g)) * r * .9, s: (.98 + (1 - k) * .7) * w, r: k * 7 }); });
  // the two chimney puffs, each on its own clock
  const puffs = (p, t, rate, size) => { for (const [j, o] of [['puff+', 0], ['puff-', .5]]) { const k = (t * rate + o) % 1; p(j, { y: -k * 30, x: sin(k * 5) * 4, s: -.85 + sin(k * P) * size }); } };
  rig('boss_furnace', {
    joints: {
      body: { at: [0, 0], z: 10, parts: [8, 16, 17, 20, 23, 24] },
      foot: { at: [34, 54], z: 4 }, side: { at: [58, -30], parts: [0, 1, 4, 5, 6, 7], z: 5 }, cap: { at: [70, -64], in: 'side', parts: [2, 3], z: 8 },
      din: { at: [66, -18], in: 'side', z: 9.4 }, dout: { at: [74, -18], in: 'side', z: 9.5 },
      stack: { at: [28, -66], parts: [21, 22], z: 9 }, puff: { at: [28, -96], z: 8 },
      maw: { at: [0, 2], parts: [9, 10, 11], z: 14 }, grate: { at: [0, 0], parts: [12, 13, 14, 15], z: 19 }, lip: { at: [0, -2], z: 20 }, jaw: { at: [0, 44], z: 18 },
      eye: { at: [26, -32], parts: [18, 19], z: 17 }, brow: { at: [26, -50], z: 21 }, plate: { at: [48, -4], z: 16 }, crest: { at: [0, -68], z: 16.5 },
      em0: { at: [0, 26], z: 25 }, em1: { at: [0, 26], z: 25 }, em2: { at: [0, 26], z: 25 }, em3: { at: [0, 26], z: 25 }, em4: { at: [0, 26], z: 25 }, em5: { at: [0, 26], z: 25 }
    },
    extra(k) {
      // glowing cracks that show once the plates come off
      k.j('body'); k.m('g', 12, [44, -14, 50, -6, 46, -2, 54, 8, 48, 4, 43, -3, 47, -6]); k.p('g', 12, [-20, -72, -8, -66, -2, -72, 6, -65, 20, -71, 6, -68, -1, -75, -8, -69]);
      k.j('foot'); k.m('b', 4, [18, 46, 46, 46, 54, 68, 58, 78, 16, 78, 20, 66]); k.m('w', 4.5, [16, 72, 58, 72, 58, 78, 16, 78]);
      k.j('din'); k.m('b', 9, [61, -49, 69.6, -49, 69.6, 13, 61, 13]); k.m('w', 9.5, [67, -24, 69, -24, 69, -12, 67, -12]);
      k.j('dout'); k.m('b', 9, [70.4, -49, 79, -49, 79, 13, 70.4, 13]); k.m('w', 9.5, [71, -24, 73, -24, 73, -12, 71, -12]);
      k.j('stack'); k.B('b', 6, 28, -68, 14, 22); k.B('w', 14, 28, -93, 19, 5);
      k.j('puff'); k.m('b', 8, [17, -96, 21, -104, 28, -102, 34, -109, 40, -101, 37, -96, 42, -90, 32, -87, 26, -91, 19, -88]);
      k.j('lip'); k.b('w', 20, 0, -2, 94, 8); k.D('d', 20.5, 40, -2, 2.5, 8);
      k.j('jaw'); k.p('a', 18, [-42, 40, -28, 46, 28, 46, 42, 40, 48, 50, 36, 69, -36, 69, -48, 50]); for (const x of [-18, 0, 18]) k.p('w', 18.5, [x - 6, 47, x, 37, x + 6, 47]); k.b('b', 18.5, 0, 59, 44, 7);
      k.j('brow'); k.m('b', 21, [8, -47, 45, -63, 48, -53, 10, -38]);
      k.j('plate'); k.m('w', 16, [40, -18, 57, -22, 58, 16, 43, 10]); k.D('d', 16.5, 50, -12, 2.5, 8);
      k.j('crest'); k.p('w', 16.5, [-30, -77, 30, -77, 22, -62, -22, -62]); k.D('d', 17, 18, -70, 2.5, 8);
      EMBERS.forEach((j, i) => { k.j(j); k.p(i % 2 ? 'g' : 'c', 25, [0, 20, 6, 26, 0, 32, -6, 26]); });
    },
    hits: [[0, -20, 58], [0, 36, 40], [72, -28, 24, 'side']],
    points: { mouth: ['body', 0, 30], door: ['side', 70, -18], stack: ['stack', 28, -96], eye: ['eye', 27, -32] },
    breaks: { 1: ['cap'], 2: ['plate', 'crest'] },
    idle(p, t, e) {
      const ph = e.phase || 0, br = sin(t * 2), hot = ph >= 2;
      p('body', { y: br * 2, s: sin(t * 2 + .5) * .012, r: e.lean * .06, ry: e.lean * .3 });
      p('side', { y: sin(t * 2 - 1) * 2.5, r: sin(t * 2 - 1.4) * .03 }); p('foot+', { y: -max(0, sin(t * 3)) * 3 }); p('foot-', { y: -max(0, -sin(t * 3)) * 3 });
      p('din', { x: -1.5 - max(0, sin(t * 2.7)) * 1.5 }); p('dout', { x: 1.5 + max(0, sin(t * 2.7)) * 1.5 });
      p('stack+', { y: -max(0, sin(t * (hot ? 11 : 5))) * 4 }); p('stack-', { y: -max(0, sin(t * (hot ? 11 : 5) + 2.6)) * 4 }); puffs(p, t, hot ? 1.8 : .8, hot ? 1.1 : .8);
      p('jaw', { y: 1.5 + sin(t * 2.4) * 2.5 }); p('maw', { sy: .02 + sin(t * 2.4) * .03 });
      p('brow', { y: sin(t * 1.3) * 2, r: sin(t * 1.3 + 1) * .07 + (ph ? .1 : 0) }); p('eye+', { x: e.lx * 5, y: e.ly * 4 }); p('eye-', { x: -e.lx * 5, y: e.ly * 4 });
      for (const j of EMBERS) p(j, { s: -.98 });
      if (ph) { const r = hot ? 2.4 : .8; p('plate', { x: sin(t * 37) * r, r: sin(t * 43) * .04 * r }); p('crest', { y: sin(t * 41) * r }); p('lip', { y: sin(t * 39) * r * .4 }); }
      if (hot) { p('body', { x: sin(t * 53) * 1.2 }); p('side', { r: sin(t * 31) * .05, x: 3 }); p('eye', { g: .5 + .5 * sin(t * 9) }); p('maw', { g: .5 + .4 * sin(t * 13) }); }
    },
    moves: {
      intro: { wind: 1.2, hit: .12, hold: .6, rest: .6, w: { body: { sy: -.08, y: 8 }, brow: { y: 7, r: .2 }, jaw: { y: -3 }, stack: { y: 10 }, side: { x: -6 } }, s: { body: { s: .07 }, jaw: { y: 24 }, maw: { sy: .55 }, grate: { sy: -.8 }, brow: { y: -5, r: .3 }, stack: { y: -12 }, side: { x: 8 }, din: { x: -8 }, dout: { x: 8 } }, lit: ['eye', 'maw'], hitSfx: 'roar', shake: 10, live(p, t) { puffs(p, t, 3, 1.4); p('body', { x: sin(t * 55) * 2 }); } },
      // grate slides up, jaw drops, molten slugs come out
      spit: { wind: .75, hit: .1, hold: 1.2, rest: .5, w: { grate: { sy: -.6 }, jaw: { y: 4 }, body: { y: -10, sy: .04 }, brow: { y: -3, r: -.15 } }, s: { grate: { sy: -.82 }, jaw: { y: 25 }, maw: { sy: .56 }, body: { y: 6 }, brow: { y: 4, r: .2 } }, lit: ['maw'], charge: [{ at: 'mouth', color: '#ff8a2a', r: 20 }], sfx: 'charge', live(p, t) { const k = max(0, 1 - ((t % .28) / .28) * 2.2); p('body', { y: -k * 9, sy: k * .03 }); p('jaw', { y: k * 6 }); } },
      // swells up and drags embers in, then one huge belch
      inhale: { wind: 1.25, hit: .09, hold: .55, rest: .8, w: { body: { s: .17, y: -12 }, jaw: { y: 26 }, maw: { sy: .6 }, grate: { sy: -.85 }, brow: { y: -8, r: -.25 }, side: { x: 7 }, stack: { y: 9 } }, s: { body: { s: -.08, sy: -.06, y: 18 }, jaw: { y: 33 }, maw: { sy: .74 }, grate: { sy: -.85 }, brow: { y: 7, r: .35 }, side: { x: -4, r: .12 }, stack: { y: -16 } }, lit: ['maw'], charge: [{ at: 'mouth', color: '#ffd23f', r: 30 }], sfx: 'charge', hitSfx: 'boom2', shake: 11, always(p, st, k, a, t) { if (st === 'wind') { suck(p, t, Math.min(1, k * 3)); p('body', { x: sin(t * 58) * 2.5 * k }); puffs(p, t, .1, -.1); } else if (st === 'rest') puffs(p, t, 2.5, 1.2); } },
      // the side furnaces swing their doors open and roar, and fire answers from the sky
      doors: { wind: .8, hit: .1, hold: .9, rest: .6, w: { side: { x: 10, r: -.14, s: .06 }, din: { x: -5 }, dout: { x: 5 }, body: { y: 6, sy: -.04 }, brow: { r: .2 } }, s: { side: { x: 14, r: .08, s: .14 }, din: { x: -12, sx: -.35 }, dout: { x: 12, sx: -.35 }, body: { y: -7, sy: .04 }, jaw: { y: 8 }, maw: { sy: .15 } }, lit: ['side', 'eye'], charge: [{ at: 'door', color: '#ffd23f', r: 17 }], sfx: 'servo', hitSfx: 'boom1', shake: 6, live(p, t) { p('side', { y: sin(t * 40) * 2 }); } },
      // the chimneys pull down, then fire straight up and belch smoke
      chimneys: { wind: .7, hit: .09, hold: 1.5, rest: .5, w: { stack: { y: 14, sy: -.2, sx: .25 }, body: { sy: -.07, sx: .04, y: 6 }, brow: { y: 4 } }, s: { stack: { y: -18, sy: .25, sx: -.05 }, body: { sy: .05, sx: -.02, y: -5 }, jaw: { y: 6 } }, lit: ['stack'], charge: [{ at: 'stack', color: '#ff8a2a', r: 12 }], sfx: 'servo', hitSfx: 'boom0', shake: 5, live(p, t) { const k = (t % .4) / .4, f = max(0, 1 - k * 2.5); p('stack', { y: f * 16 - 4, sx: f * .2 }); p('body', { y: f * 4 }); puffs(p, t, 2.5, 1.6); } },
      // brows come down, eyes burn, then needles out of them
      glare: { wind: .7, hit: .08, hold: .4, rest: .45, w: { brow: { y: 13, r: .32 }, eye: { s: -.25 }, body: { y: -6 }, jaw: { y: -3 } }, s: { brow: { y: -4, r: -.1 }, eye: { s: .4 }, body: { y: 5 }, jaw: { y: 10 } }, lit: ['eye', 'brow'], charge: [{ at: 'eye', color: '#ff2f7d', r: 12 }], sfx: 'charge' },
      // squats, jumps (grows toward you) and lands flat on the marked floor
      stomp: { wind: 1.15, hit: .1, hold: .45, rest: .6, w: { body: { s: .24, y: -16 }, foot: { y: 14, x: 6, s: .2 }, side: { r: -.3, y: -8 }, jaw: { y: 12 }, maw: { sy: .25 }, brow: { y: -6 }, stack: { y: -6 } }, s: { body: { sy: -.2, sx: .14, y: 14 }, foot: { x: 18, y: -6 }, side: { r: .3, y: 10 }, jaw: { y: 16 }, maw: { sy: .3 }, stack: { y: -20 }, brow: { y: 8, r: .2 } }, lit: ['foot', 'eye'], sfx: 'servo', hitSfx: 'slam', shake: 15, always(p, st, k, a, t) { if (st === 'wind' && k < .4) { const c = sin(k / .4 * P); p('body', { sy: -.22 * c, sx: .12 * c, y: 24 * c }); } else if (st === 'hit' || st === 'hold') puffs(p, t, 3, 1.5); } },
      // overheating: it shakes itself to bits while the jaw hangs open
      meltdown: { wind: 1.05, hit: .12, hold: 6.2, rest: .9, w: { body: { s: -.08 }, jaw: { y: -4 }, side: { x: -8 }, stack: { y: 10 }, brow: { y: 8, r: .3 }, plate: { x: -4 } }, s: { body: { s: .07 }, jaw: { y: 24 }, maw: { sy: .55 }, grate: { sy: -.82 }, side: { x: 11 }, din: { x: -10 }, dout: { x: 10 }, stack: { y: -10 }, brow: { y: -4, r: .3 }, plate: { x: 7, r: .25 }, crest: { y: -7 } }, lit: ['maw', 'eye', 'side', 'stack'], charge: [{ at: 'mouth', color: '#ff2f7d', r: 26 }], sfx: 'charge', hitSfx: 'roar', shake: 10, live(p, t) { p('body', { x: sin(t * 47) * 2.5, r: sin(t * 4) * .05 }); p('plate', { x: sin(t * 61) * 4, r: sin(t * 53) * .14 }); p('crest', { y: sin(t * 57) * 4, r: sin(t * 29) * .08 }); p('jaw', { y: sin(t * 19) * 4 }); p('side', { r: sin(t * 23) * .1 }); puffs(p, t, 3, 1.6); },
        always(p, st, k, a, t) { if (st === 'wind') { const j = sin(t * 66) * 4 * k; p('body', { x: j }); p('crest', { x: -j * 1.5 }); p('plate', { x: j }); } } }
    }
  });
  // leap onto the player's floor, then walk home
  function* stomp(e, a) {
    const x = clamp(a.px(), 90, 390), y = clamp(a.p.y - 40, 300, 500);
    a.mark({ x, y: y + 20, r: 98, t: 1.25, hit: .2, fx: 'none' }); a.act(e, 'stomp'); yield .72; a.go(e, x, y, 11); yield .53;
    a.shake(15); a.sfx('slam'); a.burst(x, y + 60, 28, '#ff8a2a', 260, 6); a.boom(x - 70, y + 60, 1); a.boom(x + 70, y + 60, 1); a.ring({ x, y: y + 30 }, 20, 115, 'orb', C.orange, .1); yield .55; a.go(e, 240, 145, 2); yield 1.2;
  }
  // doors open, columns of fire at every other slot
  function* columns(e, a, o) { yield* a.move(e, 'doors'); for (let i = o; i < 6; i += 2) a.column(40 + i * 80, 44, 1, .8); }
  BOSSES.furnace = {
    name: 'The Furnace', line: 'I like my mechs well done.', model: 'boss_furnace', y: 150, hit: [[0, -20, 58], [0, 36, 40], [-72, -28, 24], [72, -28, 24]], phases: [
      function* (e, a) { let n = 0; while (true) {
        yield* a.move(e, 'spit'); for (let i = 0; i < 4; i++) { const q = a.from(e, 'mouth'); a.shot(q.x, q.y + 8, DOWN + (i - 1.5) * .45, 130, 'big', C.orange, { boom: { t: .8 + (i % 2) * .4, n: 13, v: 120, type: 'orb', color: C.yellow } }); yield .28; } drift(a, e); yield 1.1;
        yield* a.move(e, 'glare'); for (const s of ['eye+', 'eye-']) a.fan(a.from(e, s), 5, .9, 160, 'needle', C.pink); yield .9;
        if (++n % 2 === 0) { yield* stomp(e, a); } } },
      function* (e, a) { while (true) {
        a.go(e, 240, 130); yield* columns(e, a, Math.random() < .5 ? 0 : 1); for (const s of ['door+', 'door-']) a.fan(a.from(e, s), 3, .5, 150, 'shard', C.yellow); yield 1;
        yield* a.move(e, 'chimneys'); for (let i = 0; i < 4; i++) { a.ring(a.from(e, i % 2 ? 'stack-' : 'stack+'), 12, 115, 'orb', C.orange, i * .13); yield .4; } yield .5;
        yield* stomp(e, a); } },
      function* (e, a) { let t = 0, n = 0; while (true) {
        a.go(e, 240, 140); yield* a.move(e, 'meltdown'); for (let i = 0; i < 60; i++) { t += .085; const q = a.from(e, 'mouth'); a.ring(q, 5, 140, i % 2 ? 'orb' : 'shard', i % 2 ? C.orange : C.yellow, t + sin(t) * .8); if (i % 20 === 10) a.fan(a.from(e, i % 40 === 10 ? 'eye-' : 'eye+'), 5, .5, 190, 'needle', C.pink); yield .1; } yield .7;
        yield* a.move(e, 'doors'); a.column(a.px(), 60, .9, .7); yield 1.3;
        if (++n % 2) { yield* a.move(e, 'inhale'); const q = a.from(e, 'mouth'); for (let i = -1; i < 2; i++) a.shot(q.x, q.y + 10, DOWN + i * .6, 120, 'big', C.orange, { boom: { t: 1.1, n: 14, v: 125, type: 'orb', color: C.yellow } }); a.ring(q, 22, 165, 'shard', C.orange, .1); a.burst(q.x, q.y + 20, 20, '#ffd23f', 240, 6); yield 1.6; }
        else yield* stomp(e, a); } }]
  };
}
