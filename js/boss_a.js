// Bosses of levels 1 to 3: skeleton, moves and attack patterns.
{
  const P = Math.PI, { DOWN, C, wall, drift, shape } = PAT;
  // ---------- Compactor Carl: slams his claws, spits scrap, charges. The worked example for every other boss. ----------
  rig('boss_compactor', {
    joints: {
      tread: { at: [58, -8], parts: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], z: 4 },
      stack: { at: [26, -58], parts: [27, 28], z: 6 },
      eye: { at: [19, -30], parts: [25, 26] }, lid: { at: [20, -42] },
      jaw: { at: [0, 8], parts: [18, 19, 20, 21, 22], z: 18 },
      arm: { at: [34, 28], parts: [14, 15], z: 12 }, claw: { at: [66, 36], in: 'arm', z: 16 }, thumb: { at: [64, 40], in: 'claw', z: 17 }, rod: { at: [66, 36], in: 'claw', z: 2 }
    },
    drop: [16, 17],
    extra(k) {
      k.j('body'); k.p('g', 16, [-25, 12, 25, 12, 21, 31, -21, 31]); // furnace glow behind the jaw
      k.j('claw'); k.m('a', 16, [58, 30, 88, 26, 100, 52, 86, 84, 73, 79, 84, 56, 76, 46, 62, 46]); k.D('d', 18, 72, 37, 5);
      k.j('thumb'); k.m('b', 17, [54, 36, 68, 38, 70, 48, 60, 62, 52, 56]);
      k.j('rod'); k.B('w', 2, 66, 2, 9, 74); k.B('d', 3, 66, -30, 13, 8);
      k.j('lid'); k.m('b', 22, [6, -46, 34, -50, 34, -42, 8, -38]);
    },
    hits: [[0, -10, 48], [58, -8, 20, 'tread'], [80, 54, 20, 'claw']],
    points: { mouth: ['body', 0, 26], claw: ['claw', 80, 66], stack: ['stack', 26, -74], eye: ['eye', 19, -30] },
    breaks: { 1: ['stack'], 2: ['lid'] },
    idle(p, t, e) {
      p('body', { y: Math.sin(t * 2.2) * 2, r: e.lean * .1, ry: e.lean * .35 }); p('tread', { y: Math.sin(t * 23) * .7 }); p('stack', { y: -Math.max(0, Math.sin(t * 5)) * 3 });
      p('rod', { sy: -.95 }); p('arm', { r: Math.sin(t * 1.4) * .09 }); p('claw', { r: Math.sin(t * 1.4 + .8) * .14 }); p('thumb', { r: .12 + Math.sin(t * 2.8) * .12 }); p('jaw', { y: 1 + Math.sin(t * 2.2 + 1) * 1.5 });
      for (const s of ['eye+', 'eye-']) p(s, { x: e.lx * 5 * (s === 'eye-' ? -1 : 1), y: e.ly * 3 }); p('lid', { y: Math.sin(t * .7) > .96 ? 9 : 0, r: .06 });
    },
    moves: {
      intro: { wind: 1.1, hit: .15, rest: .6, w: { arm: { r: -.9 }, claw: { r: -.7 }, body: { s: -.06, y: -10 } }, s: { arm: { r: .3 }, claw: { r: .3 }, jaw: { y: 14 }, body: { s: .06 } }, lit: ['eye'], hitSfx: 'roar', shake: 8 },
      // one claw goes up and back, shakes, then shoots down on its rod
      slam: { wind: .95, hit: .1, hold: .28, rest: .7, w: { 'arm*': { r: -.75, y: -16 }, 'claw*': { r: -.6, s: .18, z: 26 }, 'thumb*': { r: .5 }, body: { r: .1, x: -5 }, 'lid*': { y: 5 } }, s: { 'arm*': { r: .2 }, 'claw*': { y: 150, r: .1, s: .12 }, 'rod*': { sy: 1.75, r: -.36 }, 'thumb*': { r: -.3 }, body: { r: -.08, y: 9 } }, lit: ['eye'], sfx: 'servo', hitSfx: 'slam', shake: 9 },
      // jaw drops open, the furnace lights up, scrap comes out
      spit: { wind: .6, hit: .08, hold: .5, rest: .4, w: { jaw: { y: 6 }, body: { y: -9, s: -.03 }, arm: { r: -.25 } }, s: { jaw: { y: 17 }, body: { y: 5, s: .03 }, arm: { r: .15 } }, lit: ['jaw'], charge: [{ at: 'mouth', color: '#ff2f7d', r: 14 }], sfx: 'charge', live(p, t) { p('jaw', { y: Math.sin(t * 38) * 2 }); } },
      // both claws spread and hammer like pistons while they fire
      pistons: { wind: .7, hit: .1, hold: 3, rest: .5, w: { arm: { r: -.55 }, claw: { r: -.2, y: -10 } }, s: { arm: { r: -.3 } }, lit: ['claw'], charge: [{ at: 'claw', color: '#ff6a13', r: 10 }], sfx: 'charge', live(p, t) { p('claw+', { y: Math.abs(Math.sin(t * 9)) * 16 }); p('claw-', { y: Math.abs(Math.cos(t * 9)) * 16 }); p('thumb', { r: Math.sin(t * 18) * .3 }); } },
      // rears back, treads spin, then the whole machine drives down the screen
      ram: { wind: 1, hit: .1, hold: .75, rest: .7, w: { body: { y: -26, s: -.05 }, arm: { r: -1 }, claw: { r: -.5 } }, s: { body: { s: .1 }, arm: { r: .5 }, claw: { r: .4 }, jaw: { y: 14 } }, lit: ['eye', 'tread'], sfx: 'servo', hitSfx: 'roar', shake: 6, live(p, t) { p('tread', { x: Math.sin(t * 90) * 1.5 }); } },
      // claws up, then a clap that sends out rows of bullets
      crush: { wind: .75, hit: .1, hold: .1, rest: .45, w: { arm: { r: -1.05 }, claw: { r: -.5, s: .1 }, jaw: { y: 6 } }, s: { arm: { r: .75 }, claw: { r: .55, x: -14 }, body: { y: 8 } }, lit: ['claw', 'eye'], sfx: 'servo', hitSfx: 'slam', shake: 8 }
    }
  });
  BOSSES.compactor = {
    name: 'The Compactor', line: 'Time to take out the trash.', model: 'boss_compactor', y: 150, hit: [[0, -10, 50]], phases: [
      function* (e, a) { let s = 1; while (true) {
        yield* a.move(e, 'spit'); for (let i = 0; i < 3; i++) { a.fan(a.from(e, 'mouth'), 5, 1, 145, 'orb', C.pink); yield .22; } drift(a, e); yield 1;
        a.mark({ x: clamp(e.x + s * 80, 40, 440), y: e.y + 215, r: 58, t: .95, on: e, dx: s * 80, dy: 215 }); yield* a.move(e, 'slam', { side: s }); yield .1; a.ring({ x: e.x + s * 80, y: e.y + 215 }, 14, 120, 'orb', C.yellow); s = -s; yield 1.2; } },
      function* (e, a) { let t = 0, s = 1; while (true) {
        yield* a.move(e, 'pistons', { hold: 3.2 }); for (let i = 0; i < 32; i++) { t += .21; const l = a.from(e, 'claw-'), r = a.from(e, 'claw+'); a.shot(l.x, l.y, DOWN + Math.sin(t) * 1.1, 135, 'shard', C.orange); a.shot(r.x, r.y, DOWN - Math.sin(t) * 1.1, 135, 'shard', C.orange); if (i % 11 === 5) a.fan(a.from(e, 'mouth'), 3, .3, 200, 'needle', C.pink); yield .1; } yield .5;
        for (let i = 0; i < 2; i++) { a.mark({ r: 58, t: .7, on: e, dx: s * 80, dy: 215 }); yield* a.move(e, 'slam', { side: s, wind: .7 }); yield .1; a.ring({ x: e.x + s * 80, y: e.y + 215 }, 12, 125, 'orb', C.yellow); s = -s; yield .45; } drift(a, e); yield .8; } },
      function* (e, a) { a.go(e, 240, 135); while (true) {
        let g = 100 + Math.random() * 280; for (let i = 0; i < 3; i++) { yield* a.move(e, 'crush'); wall(a, e.y + 30, g, 54, 135, 'orb', C.yellow); a.ring(a.from(e, 'mouth'), 10, 105, 'orb', C.pink, i * .1); g = clamp(g + (Math.random() - .5) * 180, 70, 410); yield .45; }
        const x = a.px(); a.go(e, x, 105, 3); yield .7; a.mark({ shape: 'lane', x1: x, y1: 120, x2: x, y2: 560, w: 150, t: 1, hit: .05, fx: 'none' }); yield* a.move(e, 'ram'); a.go(e, x, 470, 5.5); yield .55; a.ring(e, 20, 125, 'orb', C.pink); yield .5; a.go(e, 240, 135, 2.2); yield 1.5; } }]
  };
  // ---------- shared by the two rigs below ----------
  const smooth = k => k * k * (3 - 2 * k);
  // how far into a move's posture we are: eases up in the wind-up, stays, eases out in the rest
  const env = a => { if (!a) return 0; const [st, k] = RIG.stage(a); return st === 'wind' ? smooth(Math.min(1, k * 1.3)) : st === 'rest' ? 1 - smooth(k) : 1; };
  const actOf = (e, name, side) => { if (e.acts) for (let i = e.acts.length - 1; i >= 0; i--) { const a = e.acts[i]; if (a.name === name && (side === undefined || a.side === side)) return a; } };

  // ---------- Admiral Anchor: a battleship seen from above. Turrets track and recoil, side cannons swing out, the hull lists, two anchors on chains. ----------
  const LINKS = 12, HAWSE = [40, 48], RINGAT = [60, 52], CHAIN = [RINGAT[0] - HAWSE[0], RINGAT[1] - HAWSE[1]];
  const linkAt = i => [HAWSE[0] + CHAIN[0] * (i + .5) / LINKS, HAWSE[1] + CHAIN[1] * (i + .5) / LINKS];
  // Where an anchor's ring is, as [dx, dy from rest, turn, scale]. Written for the right side. a.dx, a.dy = where a throw should end.
  const anchorPath = {
    drop(a, t) {
      const [st, k] = RIG.stage(a), X = a.dx ?? 18, Y = a.dy ?? 190, ux = 18, uy = -46;
      if (st === 'wind') { const f = smooth(Math.min(1, k * 1.5)); return [ux * f, uy * f, Math.sin(k * 11) * .5 * f, .6 * f]; }
      if (st === 'hit') { const f = k * k; return [lerp(ux, X, f), lerp(uy, Y, f), 0, .6 * (1 - f)]; }
      if (st === 'hold') return [X, Y - Math.abs(Math.sin(k * 17)) * 9 * Math.exp(-k * 7), Math.sin(k * 25) * .2 * Math.exp(-k * 5), 0];
      const f = 1 - smooth(k); return [X * f, Y * f, 0, 0];
    },
    swing(a) {
      const [st, k] = RIG.stage(a), th0 = Math.atan2(CHAIN[1], CHAIN[0]), r0 = Math.hypot(...CHAIN), TOP = -.95, END = 2.05, R = 240;
      let th, r, turn, s;
      if (st === 'wind') { const f = smooth(Math.min(1, k * 1.35)), q = Math.sin(k * 30) * .05 * k; th = lerp(th0, TOP, f) + q; r = lerp(r0, 92, f); turn = f; s = .45 * f; }
      else if (st === 'hit') { const f = k * k * (2 - k); th = lerp(TOP, END, f); r = lerp(92, R, Math.min(1, k * 2)); turn = 1; s = .45 - .25 * k; }
      else if (st === 'hold') { th = END + Math.sin(k * 14) * .06 * Math.exp(-k * 5); r = R; turn = 1; s = .2; }
      else { const f = smooth(k); th = lerp(END, th0, f); r = lerp(R, r0, f); turn = 1 - f; s = .2 * (1 - f); }
      return [Math.cos(th) * r - CHAIN[0], Math.sin(th) * r - CHAIN[1], (th - Math.PI / 2) * turn, s];
    }
  };
  rig('boss_anchor', {
    joints: {
      body: { at: [0, 0], z: 11 }, keel: { at: [0, 0], z: -1 }, strut: { at: [41, -26], z: 5 },
      aftgun: { at: [0, -68], z: 12.5 }, aft: { at: [0, -68], parts: [8, 11], z: 14 },
      foregun: { at: [0, 44], z: 12.5 }, fore: { at: [0, 44], parts: [12, 15], z: 14 },
      snout: { at: [52, -26], in: 'cannon', z: 6 }, cannon: { at: [52, -26], parts: [2, 3, 4, 5, 6, 7], z: 15 },
      lida: { at: [49, -11], in: 'cannon', z: 16 }, lidb: { at: [55, -11], in: 'cannon', z: 16 },
      funnel: { at: [13, -36], parts: [19, 20], z: 20 }, puff: { at: [13, -36], z: 30 }, radar: { at: [0, -18], z: 24 }, lamp: { at: [0, 6], parts: [18], z: 22 },
      ...Object.fromEntries(Array.from({ length: LINKS }, (_, i) => ['ln' + i, { at: linkAt(i), z: 24 + i * .01 }])),
      anchor: { at: RINGAT, z: 26 }
    },
    drop: [9, 10, 13, 14],
    extra(k) {
      k.j('keel'); k.p('c', 2, [-29, -99, 29, -99, 43, -59, 41, 29, 22, 80, 0, 98, -22, 80, -41, 29, -43, -59]);
      k.j('body'); k.D('d', 12, HAWSE[0] - 1, HAWSE[1], 4.5);
      k.j('strut'); k.B('d', 4, 41, -26, 34, 9);
      k.j('aftgun'); k.B('d', 12, 5.5, -49, 6.5, 38); k.B('w', 13, 5.5, -32, 8.5, 5);
      k.j('foregun'); k.B('d', 12, 5.5, 63, 6.5, 38); k.B('w', 13, 5.5, 80, 8.5, 5);
      k.j('snout'); k.B('w', 6, 52, -21, 8, 28); k.B('d', 7, 52, -10, 11, 7);
      k.j('lida'); k.B('b', 14, 49.4, -11, 5.4, 13);
      k.j('lidb'); k.B('b', 14, 54.6, -11, 5.4, 13);
      k.j('puff'); k.D('w', 22, 13, -36, 4.5);
      k.j('radar'); k.b('w', 23, 0, -18, 34, 5); k.B('c', 24, 16, -18, 5, 9); k.d('d', 25, 0, -18, 4.5, 8);
      for (let i = 0; i < LINKS; i++) { const [x, y] = linkAt(i); k.j('ln' + i); k.m(i % 2 ? 'd' : 'w', 23 + (i % 2), [x - 4, y - 3.5, x, y - 6.5, x + 4, y - 3.5, x + 4, y + 3.5, x, y + 6.5, x - 4, y + 3.5]); if (!(i % 2)) k.B('d', 24, x, y, 2.4, 6); }
      k.j('anchor'); k.B('w', 25, 60, 68, 8, 32); k.B('d', 27, 60, 60, 26, 5); k.m('w', 26, [42, 70, 50, 73, 53, 80, 60, 83, 67, 80, 70, 73, 78, 70, 76, 85, 68, 93, 60, 98, 52, 93, 44, 85]); k.B('d', 28, 60, 76, 2.6, 24); k.D('w', 27, 60, 52, 7); k.D('d', 28, 60, 52, 3);
    },
    hits: [[0, -60, 38], [0, 0, 44], [0, 60, 30], [54, -26, 14, 'cannon'], [60, 78, 15, 'anchor']],
    points: { muzzleA: ['aftgun', 0, -30], muzzleF: ['foregun', 0, 82], gun: ['cannon', 52, -2], laser: ['snout', 52, -6], mast: ['radar', 0, -18], rail: ['body', 44, 16], funnel: ['funnel', 13, -36] },
    breaks: { 1: ['aft', 'aftgun'], 2: ['radar', 'funnel'] },
    idle(p, t, e) {
      // turning side on for a broadside
      const bs = actOf(e, 'broadside'), bw = env(bs), side = bs ? bs.side : 1, turn = side * 1.45 * bw;
      let list = 0, kick = 0; if (bs) { const [st, k] = RIG.stage(bs); list = st === 'wind' ? smooth(clamp((k - .4) * 1.8)) : st === 'hit' ? 1 - 1.6 * k : st === 'hold' ? -.6 * Math.exp(-k * 3) + Math.sin(k * 9) * .12 : 0; kick = st === 'hit' ? k : st === 'hold' ? Math.exp(-k * 4) : 0; }
      // the swell
      p('body', { y: Math.sin(t * 1.3) * 2.5 - kick * 10, r: turn + Math.sin(t * .7) * .025 + e.lean * .09, ry: Math.sin(t * 1.1) * .17 * (1 - bw) + e.lean * .32 + list * .62 * side, x: -side * list * 8 });
      p('keel', { x: -side * Math.max(0, list) * 17 - Math.sin(t * 1.1) * 2.5 * (1 - bw) });
      const aim = clamp(Math.atan2(e.ly, e.lx) - Math.PI / 2, -1.25, 1.25), aimed = lerp(aim, -turn, bw);
      for (const [j, o] of [['aft', 0], ['fore', 1.7]]) { const r = aimed + Math.sin(t * 2 + o) * .04 * (1 - bw); p(j, { r, x: side * list * 6 }); p(j + 'gun', { r, x: side * list * 6 }); }
      p('lamp', { x: e.lx * 4, y: e.ly * 3 });
      const fl = actOf(e, 'flak'), fk = fl ? RIG.stage(fl) : null; p('radar', { r: t * 2.2 + (fl ? env(fl) * 3 + (fk[0] === 'hold' ? fk[1] * 17 : 0) : 0) });
      // smoke pops from the funnels
      for (const [s, o] of [['puff+', 0], ['puff-', .5]]) { const k = (t * .8 + o) % 1, on = k < .7 ? Math.sin(k / .7 * Math.PI) : 0; p(s, { s: -.98 + on * 1.7, x: k * 22, y: -k * 30, z: k * 14 }); p(s === 'puff+' ? 'funnel+' : 'funnel-', { sy: k < .14 ? Math.sin(k / .14 * Math.PI) * .3 : 0, sx: k < .14 ? Math.sin(k / .14 * Math.PI) * .25 : 0 }); }
      // anchors and their chains
      for (const [sg, s] of [[1, '+'], [-1, '-']]) {
        const a = actOf(e, 'drop', sg) || actOf(e, 'swing', sg), intro = actOf(e, 'intro');
        let o = [Math.sin(t * 1.7 + sg) * 2, Math.sin(t * 2.3 + sg * 2) * 2, Math.sin(t * 1.3 + sg) * .13, 0];
        if (a) o = anchorPath[a.name](a, t); else if (intro) { const f = env(intro), [st, k] = RIG.stage(intro), down = st === 'hit' ? k : st === 'rest' ? 1 : 0; o = st === 'rest' ? [o[0] + 22 * f, o[1] + 60 * f, o[2], .2 * f] : [22 * f, lerp(-48 * f, 60, down), Math.sin(t * 9) * .3 * f * (1 - down), .5 * f * (1 - down)]; }
        const [ox, oy, r, sc] = o; p('anchor' + s, { x: ox, y: oy, r, s: sc });
        const vx = CHAIN[0] + ox, vy = CHAIN[1] + oy, len = Math.hypot(vx, vy), dir = Math.atan2(-vx, vy), st = Math.max(0, len / (LINKS * 10) - 1);
        for (let i = 0; i < LINKS; i++) { const f = (i + .5) / LINKS; p('ln' + i + s, { x: ox * f, y: oy * f, r: dir, sy: st, s: sc * f * .5 }); }
      }
    },
    moves: {
      // horn: cannons out, anchors hauled up and dropped, everything settles
      intro: { wind: 1.15, hit: .16, rest: .8, w: { cannon: { x: 18 }, strut: { x: 18 }, aft: { s: .12 }, fore: { s: .12 }, body: { s: -.05 } }, s: { cannon: { x: 8 }, strut: { x: 8 }, body: { s: .06, y: 6 } }, lit: ['lamp', 'radar'], sfx: 'servo', hitSfx: 'roar', shake: 8 },
      // turrets swell and draw their barrels in, then fire shot by shot (kickA / kickF)
      salvo: { wind: .65, hit: .1, hold: 2.2, rest: .45, w: { aft: { s: .2 }, fore: { s: .2 }, aftgun: { y: -13 }, foregun: { y: -13 }, cannon: { x: 9, r: -.2 }, strut: { x: 9 }, body: { y: -4 } }, s: { cannon: { x: 13, r: -.12 }, strut: { x: 13 }, aft: { s: .05 }, fore: { s: .05 } }, lit: ['fore', 'aft'], charge: [{ at: 'muzzleF', color: '#ffb700', r: 8 }, { at: 'muzzleA', color: '#ffb700', r: 8 }], sfx: 'servo', hitSfx: 'missile' },
      kickA: { wind: 0, hit: .04, rest: .2, s: { aftgun: { y: -13 }, aft: { s: .08 } }, lit: ['aftgun'] },
      kickF: { wind: 0, hit: .04, rest: .2, s: { foregun: { y: -13 }, fore: { s: .08 } }, lit: ['foregun'] },
      recoil: { wind: 0, hit: .05, rest: .25, s: { cannon: { x: -7 }, strut: { x: -7 }, foregun: { y: -13 }, aftgun: { y: -13 }, body: { s: -.03 } }, lit: ['foregun', 'aftgun', 'cannon'] },
      // barrels tip up to the sky, a long breath, then a heavy thump
      lob: { wind: .8, hit: .08, hold: .15, rest: .6, w: { fore: { s: .32 }, foregun: { sy: -.5, y: -4, s: .2 }, body: { y: -7, s: -.02 } }, s: { fore: { s: -.08 }, foregun: { y: -15 }, body: { y: 8 } }, lit: ['fore', 'foregun'], charge: [{ at: 'muzzleF', color: '#ff2f7d', r: 14 }], sfx: 'charge', hitSfx: 'slam', shake: 6 },
      // radar whirls, the bridge lights up: rings from the mast
      flak: { wind: .65, hit: .1, hold: 2.3, rest: .4, w: { radar: { s: .7 }, lamp: { s: .8 } }, s: { radar: { s: .25 }, lamp: { s: .3 } }, lit: ['radar', 'lamp'], charge: [{ at: 'mast', color: '#ff6a13', r: 13 }], sfx: 'charge' },
      // side cannons swing out, shutters slide apart, barrels run out
      lasers: { wind: .95, hit: .12, hold: 2.6, rest: .6, w: { cannon: { x: 24, r: -.22 }, strut: { x: 24 }, lida: { x: -6 }, lidb: { x: 6 }, snout: { y: 14 }, body: { y: -5 } }, s: { cannon: { x: 22 }, strut: { x: 22 }, lida: { x: -6 }, lidb: { x: 6 }, snout: { y: 22 }, body: { y: 3 } }, lit: ['snout', 'lida', 'lidb'], charge: [{ at: 'laser', color: '#ff2f7d', r: 11 }], sfx: 'servo', live(p, t, a) { p('cannon', { r: .07 * Math.sin(Math.max(0, t - .6) * 2.4) }); } },
      // held fire with the side cannons swung wide
      barrage: { wind: .7, hit: .1, hold: 3.6, rest: .5, w: { cannon: { x: 22, r: -.55 }, strut: { x: 22 }, snout: { y: 16 }, fore: { s: .16 } }, s: { cannon: { x: 20, r: -.3 }, strut: { x: 20 }, snout: { y: 20 } }, lit: ['cannon', 'snout'], charge: [{ at: 'laser', color: '#12b5f5', r: 10 }], sfx: 'charge', live(p, t) { p('cannon', { r: -.3 * Math.sin(t * 3.1) }); } },
      // swings side on (see idle), leans hard over, then fires everything
      broadside: { wind: 1.15, hit: .1, hold: 1.2, rest: .85, w: { cannon: { x: 16 }, strut: { x: 16 }, snout: { y: 20 }, lida: { x: -6 }, lidb: { x: 6 } }, s: { cannon: { x: 8 }, strut: { x: 8 }, snout: { y: 14 }, lida: { x: -6 }, lidb: { x: 6 } }, lit: ['fore', 'snout', 'lamp'], charge: [{ at: 'muzzleF', color: '#ff6a13', r: 10 }, { at: 'muzzleA', color: '#ff6a13', r: 10 }, { at: 'laser', color: '#ff6a13', r: 9 }], sfx: 'servo', hitSfx: 'slam', shake: 10 },
      // hauls an anchor high, then lets it fall on the marked water (anchorPath)
      drop: { wind: .95, hit: .14, hold: .55, rest: .8, w: { body: { x: -4 } }, s: { body: { x: 4 } }, lit: ['anchor*'], sfx: 'servo', hitSfx: 'slam', shake: 9 },
      // whirls an anchor up and out, then sweeps it round under the bow
      swing: { wind: 1.05, hit: .24, hold: .25, rest: .85, w: { body: { r: -.16 } }, s: { body: { r: .2 } }, lit: ['anchor*'], sfx: 'servo', hitSfx: 'swing', shake: 7 }
    }
  });
  // throw anchor `s` at a spot: the mark and the anchor land together
  const dropAnchor = (e, a, s, tx) => {
    a.go(e, e.x, e.y); // hold still, or the chain misses its mark
    const x = clamp(tx, 46, 434), y = clamp(a.p.y, e.y + 170, 640), m = a.act(e, 'drop', { side: s });
    m.dx = (x - e.x) * s - RINGAT[0]; m.dy = y - 28 - e.y - RINGAT[1];
    a.mark({ x, y, r: 44, t: m.wind + m.hit, hit: .18 }); return { x, y, t: m.wind + m.hit };
  };
  const turret = (e, a, which) => { const q = a.from(e, 'muzzle' + which); q.ang += DOWN; return q; };
  BOSSES.anchor = {
    name: 'Admiral Anchor', line: 'That sinking feeling? That\u2019s me.', model: 'boss_anchor', y: 150, hit: [[0, -60, 38], [0, 0, 44], [0, 60, 30], [-54, -26, 14], [54, -26, 14]], phases: [
      // fore and aft turrets take turns, side cannons lob curving shells, then an anchor
      function* (e, a) { let s = e.x > a.px() ? -1 : 1; while (true) {
        yield* a.move(e, 'salvo'); for (let i = 0; i < 6; i++) { const w = i % 2 ? 'F' : 'A', q = turret(e, a, w); a.act(e, 'kick' + w); for (let j = -1; j <= 1; j++) a.shot(q.x, q.y, q.ang + j * .17, 175, 'needle', C.yellow); for (const d of [-1, 1]) { const g = a.from(e, d > 0 ? 'gun+' : 'gun-'); a.shot(g.x, g.y, d > 0 ? .25 : P - .25, 150, 'orb', C.cyan, { w: d * .75 }); } yield .33; }
        drift(a, e); yield 1.1; s = a.px() > e.x ? 1 : -1; const m = dropAnchor(e, a, s, a.px()); yield m.t; a.shake(9); a.sfx('slam'); a.ring(m, 10, 110, 'orb', C.cyan, .3); yield 1.5; } },
      // the aft turret is gone: lasers from the side cannons, flak from the mast, mortar, anchor swing
      function* (e, a) { while (true) {
        a.go(e, e.x < 240 ? 300 : 180, 140); yield .8; yield* a.move(e, 'lasers'); for (const g of ['laser+', 'laser-']) a.laser(e, { on: g, aim: P / 2, ang: DOWN, w: 16, warn: .6, life: 2 });
        a.act(e, 'flak'); yield .65; for (let i = 0; i < 4; i++) { a.ring(a.from(e, 'mast'), 11, 115, 'orb', C.orange, i * .13); yield .55; } yield .9;
        for (let i = 0; i < 2; i++) { yield* a.move(e, 'lob'); const q = turret(e, a, 'F'); a.shot(q.x, q.y, a.aim(q), 120, 'big', C.pink, { boom: { t: 1, n: 14, v: 130, type: 'orb', color: C.pink } }); yield .45; }
        yield .3; const s = a.px() > e.x ? 1 : -1; a.mark({ shape: 'cone', x: e.x + s * HAWSE[0], y: e.y + HAWSE[1], ang: s > 0 ? .95 : P - .95, spread: 2.3, r: 280, t: 1.13, hit: .16, fx: 'none' }); yield* a.move(e, 'swing', { side: s }); yield .2; a.shake(6); yield 1.4; } },
      // flagship fury: barrage, a true broadside, both anchors
      function* (e, a) { let t = 0, s = 1; a.go(e, 240, 140); while (true) {
        yield* a.move(e, 'barrage'); for (let i = 0; i < 32; i++) { t += .12; for (const d of [-1, 1]) { const g = a.from(e, d > 0 ? 'laser+' : 'laser-'); a.shot(g.x, g.y, DOWN + d * (.9 + Math.sin(t * 2) * .8), 160, 'orb', C.cyan); } if (i % 8 === 4) { const q = turret(e, a, 'F'); a.act(e, 'kickF'); a.fan(q, 5, .9, 150, 'big', C.violet); } yield .11; } yield .7;
        a.go(e, 240, 160); yield* a.move(e, 'broadside', { side: s }); for (let v = 0; v < 3; v++) { a.act(e, 'recoil'); a.shake(6); a.sfx('missile'); for (const n of ['muzzleF', 'muzzleA', s > 0 ? 'laser+' : 'laser-']) { const q = a.from(e, n); for (let i = -2; i <= 2; i++) a.shot(q.x, q.y, DOWN + i * .34 + (v - 1) * .11, 150, 'orb', v === 1 ? C.yellow : C.orange); } yield .42; } s = -s; yield 1.2;
        const x = clamp(a.px(), 120, 360); dropAnchor(e, a, -1, x - 72); const m = dropAnchor(e, a, 1, x + 72); a.sfx('servo'); yield m.t; a.shake(9); a.sfx('slam'); for (const d of [-72, 72]) a.ring({ x: x + d, y: m.y }, 8, 100, 'orb', C.cyan, d > 0 ? .4 : 0); yield 1.3; } }]
  };

  // ---------- Scorpio Rex: a chained tail that rears and strikes, two-jawed pincers, six legs. ----------
  const SEG = [-46, -58, -69, -79, -88, -96, -103, -110, -116], NT = 8;
  const tailJ = i => i < NT ? 'tail' + (i + 1) : 'sting';
  const ARM = [58, 50], JAWS = [68, 80], KN = 8;
  // the same turn on every tail joint curls the whole tail ('*': toward the move's side)
  const curl = r => Object.fromEntries(Array.from({ length: NT }, (_, i) => ['tail' + (i + 1) + '*', { r: r * (.55 + i * .13) }]));
  rig('boss_scorpion', {
    joints: {
      leg0: { at: [25, -30], parts: [0, 1], z: 4 }, leg1: { at: [25, -12], parts: [2, 3], z: 4 }, leg2: { at: [25, 7], parts: [4, 5], z: 4 },
      arm: { at: [24, 26], parts: [6, 7], z: 8 }, ...Object.fromEntries(Array.from({ length: KN }, (_, i) => ['k' + i, { at: ARM, in: 'arm', z: 8.2 + i * .05 }])),
      claw: { at: ARM, in: 'arm', z: 14 }, jawi: { at: [52, 62], in: 'claw', z: 13 }, jawo: { at: [76, 60], in: 'claw', z: 15 },
      ...Object.fromEntries(SEG.flatMap((y, i) => [[tailJ(i), { at: [0, y], in: i ? tailJ(i - 1) : 'body', z: 30 + i }], ['sinew' + i, { at: [0, y], in: tailJ(i), z: 29 + i * .01 }]]))
    },
    drop: [8, 9, 14, 15, 16, 17, 18],
    extra(k) {
      for (let i = 0; i < KN; i++) { k.j('k' + i); k.D(i % 2 ? 'b' : 'a', 9 + i * .1, ARM[0], ARM[1], 10.5, 8); k.D(i % 2 ? 'a' : 'b', 9.05 + i * .1, ARM[0], ARM[1], 4.5, 8); }
      k.j('claw'); k.m('a', 13, [44, 42, 62, 33, 78, 36, 89, 52, 84, 66, 74, 62, 62, 64, 50, 70, 42, 58]); k.m('b', 15, [54, 42, 70, 38, 80, 48, 74, 52, 60, 50]); k.D('g', 16, 66, 56, 3.2);
      k.j('jawo'); k.m('a', 14, [70, 56, 86, 52, 92, 66, 88, 82, 76, 98, 69, 94, 76, 84, 71, 80, 77, 73, 70, 66]); k.m('c', 15, [76, 98, 69, 94, 79, 86, 83, 89]);
      k.j('jawi'); k.m('a', 12, [44, 56, 60, 60, 58, 70, 64, 74, 57, 78, 62, 92, 54, 90, 45, 80, 42, 68]); k.m('c', 13, [62, 92, 54, 90, 50, 82, 56, 82]);
      SEG.forEach((y, i) => {
        k.j('sinew' + i); k.b('b', 11 + i * .1, 0, y + 5, 11, 10);
        k.j(tailJ(i)); if (i < NT) { const r = 15 - i * .55; k.d(i % 2 ? 'b' : 'a', 14 + i, 0, y, r, 8); k.d(i % 2 ? 'a' : 'b', 14.5 + i, 0, y - 2, r * .48, 8, r * .3); }
        else { k.d('a', 23, 0, y, 13, 10); k.p('c', 25, [-9, y - 4, 9, y - 4, 6, y + 12, 2, y + 28, 0, y + 40, -3, y + 24, -7, y + 10]); k.d('g', 27, 0, y - 1, 5.5); }
      });
    },
    hits: [[0, -5, 34], [66, 60, 20, 'claw'], [0, -79, 13, 'tail4'], [0, -116, 16, 'sting']],
    points: { sting: ['sting', 0, -78], claw: ['claw', 68, 78], mouth: ['body', 0, 34], back: ['body', 0, -12], tail: ['tail1', 0, -46] },
    breaks: { 1: ['leg1'], 2: ['leg0', 'jawi-'] },
    idle(p, t, e) {
      const bur = actOf(e, 'burrow'), frz = actOf(e, 'frenzy'), strike = actOf(e, 'strike'), snap = actOf(e, 'snap');
      const run = clamp(Math.hypot(e.vx || 0, e.vy2 || 0) / 70 + (bur && RIG.stage(bur)[0] !== 'wind' ? env(bur) : 0) + env(frz) * .8), calm = 1 - Math.max(env(strike), env(snap));
      p('body', { y: Math.sin(t * 2.4) * 1.8, r: (Math.sin(t * 1.1) * .02 + e.lean * .12) * calm + Math.sin(t * 19) * .025 * run, ry: e.lean * .2 * calm });
      // legs step in sequence, faster when he is going somewhere
      for (let i = 0; i < 3; i++) for (const [s, o] of [['+', 0], ['-', Math.PI]]) { const ph = i * 2.1 + o, w = Math.sin(t * 19 - ph), idle = Math.sin(t * 2.3 - ph); p('leg' + i + s, { r: w * .27 * run + idle * .06, y: Math.cos(t * 19 - ph) * 4 * run, s: Math.max(0, w) * .07 * run }); }
      // claws breathe and click now and then
      const click = Math.max(0, Math.sin(t * 2.6) - .7) * 2.4;
      p('arm', { r: Math.sin(t * 1.6) * .07 * calm }); p('claw+', { r: Math.sin(t * 1.6 + 1) * .09 * calm }); p('claw-', { r: Math.sin(t * 1.9 + 2.5) * .09 * calm });
      p('jawo', { r: -.12 - click * .25 }); p('jawi', { r: .1 + click * .2 });
      // ---- the lunging pincer: a string of knuckles fills the gap out to the claw
      for (const [sg, s] of [[1, '+'], [-1, '-']]) {
        const a = actOf(e, 'snap', sg); let x = 0, y = 0;
        if (a) { const [st, k] = RIG.stage(a), f = st === 'wind' ? 0 : st === 'hit' ? k * k : st === 'hold' ? 1 : 1 - smooth(k), pull = st === 'wind' ? smooth(k) : 0; x = (a.dx ?? 20) * f - 4 * pull; y = (a.dy ?? 130) * f - 18 * pull; }
        p('claw' + s, { x, y }); for (let i = 0; i < KN; i++) p('k' + i + s, { x: x * (i + 1) / (KN + 1), y: y * (i + 1) / (KN + 1) });
      }
      // ---- the tail: a slow S wave at rest; a strike slides every segment out toward the mark
      let tx = 0, ty = 0, bow = 0;
      if (strike) { const [st, k] = RIG.stage(strike), f = st === 'wind' ? 0 : st === 'hit' ? k * k : st === 'hold' ? 1 : 1 - smooth(k), pull = st === 'wind' ? smooth(k) : 0; tx = (strike.dx ?? 0) * f + strike.side * 22 * pull; ty = (strike.dy ?? 320) * f - 24 * pull + (st === 'hold' ? Math.sin(k * 30) * 7 * Math.exp(-k * 8) : 0); bow = strike.side * 46 * f; }
      let px = 0, py = 0, qx = 0, qy = -38;
      for (let i = 0; i <= NT; i++) {
        const f = (i + 1) / (NT + 1), ox = tx * f + bow * Math.sin(f * Math.PI), oy = ty * f, dx = ox - px, dy = oy - py;
        p(tailJ(i), { x: dx, y: dy, r: (Math.sin(t * 2.1 - i * .5) * .05 + e.lean * .025) * calm });
        const vx = dx, vy = SEG[i] - qy + dy, len = Math.hypot(vx, vy); p('sinew' + i, { r: Math.atan2(vx, -vy), sy: len > 14 ? len / 10 - 1 : -.6 });
        px = ox; py = oy; qy = SEG[i];
      }
    },
    moves: {
      intro: { wind: 1.1, hit: .14, rest: .7, w: { arm: { r: -.65 }, jawo: { r: -.6 }, jawi: { r: .55 }, ...curl(.17), body: { s: -.07 } }, s: { arm: { r: .2 }, jawo: { r: .1 }, jawi: { r: -.1 }, ...curl(-.05), body: { s: .08 } }, lit: ['claw', 'sting'], sfx: 'servo', hitSfx: 'roar', shake: 8 },
      // the tail coils high to one side and holds, trembling, then lashes down onto the mark
      strike: { wind: 1.05, hit: .11, hold: .45, rest: .75, w: { ...curl(.33), sting: { r: .25, s: .6 }, body: { y: -10, s: -.04 }, arm: { r: -.35 }, jawo: { r: -.4 }, jawi: { r: .4 } }, s: { sting: { s: .2 }, body: { y: 10, s: .05 }, arm: { r: .2 } }, lit: ['sting', 'tail8', 'tail7'], charge: [{ at: 'sting', color: '#a6ff4d', r: 12 }], sfx: 'servo', hitSfx: 'slam', shake: 9 },
      // one pincer draws back wide open, then shoots out and bites
      snap: { wind: .85, hit: .11, hold: .35, rest: .65, w: { 'arm*': { r: -.45 }, 'claw*': { r: .25, s: .22 }, 'jawo*': { r: -.75 }, 'jawi*': { r: .65 }, body: { r: .08, y: -5 } }, s: { 'claw*': { s: .18 }, 'jawo*': { r: .15 }, 'jawi*': { r: -.15 }, body: { r: -.06, y: 6 } }, lit: ['claw*', 'jawo*', 'jawi*'], sfx: 'servo', hitSfx: 'punch', shake: 8 },
      // tail cocks, then pumps a needle out with every jab
      jab: { wind: .65, hit: .08, hold: .95, rest: .45, w: { ...curl(-.14), sting: { s: .4, y: -8 } }, s: { ...curl(.05), sting: { s: .15, y: 6 } }, lit: ['sting'], charge: [{ at: 'sting', color: '#22c55e', r: 11 }], sfx: 'charge', live(p, t) { const k = Math.max(0, Math.sin(t * 39)); p('sting', { y: k * 9, s: k * .12 }); p('tail8', { y: k * 3 }); } },
      // both pincers gape, their lamps charge, shards spill out
      open: { wind: .7, hit: .08, hold: .6, rest: .45, w: { arm: { r: -.6 }, claw: { r: -.15, s: .14 }, jawo: { r: -.8 }, jawi: { r: .7 }, body: { y: -7 } }, s: { arm: { r: -.3 }, claw: { r: .1 }, jawo: { r: -.6 }, jawi: { r: .55 }, body: { y: 6 } }, lit: ['claw'], charge: [{ at: 'claw', color: '#ff6a13', r: 12 }], sfx: 'charge', hitSfx: 'missile' },
      // pincers up and chattering
      whirl: { wind: .75, hit: .1, hold: 2.3, rest: .45, w: { arm: { r: -1 }, claw: { r: -.4, s: .25 }, body: { s: -.05 } }, s: { arm: { r: -.75 }, claw: { r: -.2, s: .2 } }, lit: ['claw'], charge: [{ at: 'claw', color: '#ff2f7d', r: 12 }], sfx: 'servo', live(p, t) { const k = Math.abs(Math.sin(t * 13)); p('jawo', { r: -.6 * k }); p('jawi', { r: .55 * k }); p('claw+', { r: Math.sin(t * 8) * .25 }); p('claw-', { r: Math.cos(t * 8) * .25 }); } },
      // the tail winds to one side and whips across, flinging from the tip
      flick: { wind: .7, hit: .1, hold: .12, rest: .55, w: { ...curl(.2), sting: { s: .3 } }, s: { ...curl(-.13), sting: { s: .15 } }, lit: ['sting', 'tail8'], charge: [{ at: 'sting', color: '#9b4dff', r: 13 }], sfx: 'servo', hitSfx: 'swing' },
      // the tail stands up and sweeps side to side, spraying
      spray: { wind: .85, hit: .1, hold: 3.4, rest: .6, w: { ...curl(.13), sting: { s: .45, y: -10 }, arm: { r: -.4 }, body: { y: -6 } }, s: { sting: { s: .3 }, arm: { r: -.25 } }, lit: ['sting', 'tail8', 'tail6', 'tail4'], charge: [{ at: 'sting', color: '#22c55e', r: 13 }], sfx: 'charge', live(p, t) { const r = Math.sin(t * 2.3) * .13; for (let i = 1; i <= NT; i++) p('tail' + i, { r }); } },
      // the whole beast stamps and shudders, rings burst off its back
      frenzy: { wind: .7, hit: .1, hold: 3.3, rest: .5, w: { body: { s: -.11 }, arm: { r: -.8 }, jawo: { r: -.6 }, jawi: { r: .5 } }, s: { body: { s: .06 }, arm: { r: -.5 }, jawo: { r: -.4 }, jawi: { r: .4 } }, lit: ['tail2', 'claw'], charge: [{ at: 'back', color: '#ff6a13', r: 18 }], sfx: 'charge', hitSfx: 'roar', live(p, t) { p('body', { s: Math.sin(t * 28) * .025 }); p('arm', { r: Math.sin(t * 9) * .2 }); } },
      // hunches flat, legs tucked, claws pulled in: then drives straight down
      burrow: { wind: 1, hit: .12, hold: .75, rest: .7, w: { body: { s: -.2, y: -20 }, arm: { r: .5 }, claw: { r: .3 }, 'leg0': { r: .45, x: -8 }, 'leg1': { r: .2, x: -10 }, 'leg2': { r: -.3, x: -8 }, ...curl(.1) }, s: { body: { s: .14 }, arm: { r: -.4 }, claw: { r: -.15, y: 12 }, jawo: { r: -.6 }, jawi: { r: .55 }, ...curl(-.03) }, lit: ['claw'], sfx: 'servo', hitSfx: 'roar', shake: 8, live(p, t) { p('body', { x: Math.sin(t * 80) * 1.5 }); } }
    }
  });
  BOSSES.scorpion = {
    name: 'Scorpio Rex', line: 'This is going to sting.', model: 'boss_scorpion', y: 165, hit: [[0, -5, 34], [-66, 60, 20], [66, 60, 20], [0, -76, 16]], phases: [
      function* (e, a) { while (true) {
        yield* a.move(e, 'jab'); for (let i = 0; i < 10; i++) { const q = a.from(e, 'sting'); a.shot(q.x, q.y, a.aim(q) + Math.sin(i) * .1, 250, 'needle', C.green); yield .08; } yield .5;
        yield* a.move(e, 'open'); for (const s of [-1, 1]) { const q = a.from(e, s > 0 ? 'claw+' : 'claw-'); for (let i = 0; i < 7; i++) a.shot(q.x, q.y, DOWN - s * .5 + s * i * .2, 140, 'shard', C.orange); yield .35; }
        drift(a, e, 160); yield .9; yield* stab(e, a); } },
      function* (e, a) { let s = 1; while (true) {
        yield* a.move(e, 'whirl'); for (let k = 0; k < 3; k++) { for (const d of [-1, 1]) { const q = a.from(e, d > 0 ? 'claw+' : 'claw-'); for (let i = 0; i < 12; i++) a.shot(q.x, q.y, i / 12 * TAU + k * .13, 135, 'needle', d > 0 ? C.pink : C.yellow, { w: d * .5 }); } yield .75; } yield .3;
        yield* a.move(e, 'flick'); a.fan(a.from(e, 'sting'), 9, 1.3, 165, 'orb', C.green); drift(a, e, 160); yield 1.1;
        for (let i = 0; i < 2; i++) { s = a.px() > e.x ? 1 : -1; a.go(e, e.x, e.y); const x = clamp(a.px(), e.x + (s > 0 ? 10 : -170), e.x + (s > 0 ? 170 : -10)), y = clamp(a.p.y, e.y + 150, e.y + 320), m = a.act(e, 'snap', { side: s }); m.dx = (x - e.x) * s - JAWS[0]; m.dy = y - e.y - JAWS[1]; a.mark({ x: clamp(x, 40, 440), y, r: 44, t: m.wind + m.hit, hit: .16 }); yield m.wind; a.sfx('punch'); a.shake(8); yield .15; a.ring({ x, y }, 8, 110, 'orb', C.yellow, i * .4); yield .9; } yield .4; } },
      function* (e, a) { let t = 0; while (true) {
        a.go(e, 240, 160); yield .6; yield* a.move(e, 'frenzy'); for (let i = 0; i < 30; i++) { t += .19; const q = a.from(e, 'back'); a.ring(q, 3, 150, 'shard', C.orange, t); a.ring(q, 3, 120, 'shard', C.pink, -t * .8); if (i === 6 || i === 20) a.act(e, 'flick'); if (i === 13 || i === 27) { const g = a.from(e, 'sting'); a.shot(g.x, g.y, a.aim(g), 130, 'big', C.green, { boom: { t: 1.1, n: 12, v: 140, type: 'needle', color: C.green } }); } yield .11; } yield .7;
        const x = a.px(); a.go(e, x, 120, 3); yield .7; a.mark({ shape: 'lane', x1: clamp(x, 70, 410), y1: 140, x2: clamp(x, 70, 410), y2: 570, w: 140, t: 1.12, hit: .05, fx: 'none' }); yield* a.move(e, 'burrow'); a.go(e, x, 440, 5.5); yield .55; a.ring(e, 18, 125, 'orb', C.orange); yield .5; a.go(e, 240, 160, 2.2); yield 1.2;
        yield* a.move(e, 'spray'); for (let i = 0; i < 27; i++) { const q = a.from(e, 'sting'); for (let j = -1; j <= 1; j++) a.shot(q.x, q.y, q.ang + DOWN + j * .3, 165, 'needle', i % 2 ? C.green : C.yellow); yield .12; } yield .9; yield* stab(e, a); } }]
  };
  // Scorpio closes in, marks where you stand, coils and strikes
  function* stab(e, a) {
    a.go(e, clamp(a.px(), 110, 370), 235, 3); yield .8; a.go(e, e.x, e.y, 3); const s = a.px() > e.x ? 1 : -1, x = clamp(a.px(), 40, 440), y = clamp(a.p.y, e.y + 150, e.y + 330), m = a.act(e, 'strike', { side: s });
    m.dx = x - e.x; m.dy = y - e.y - SEG[NT] - 38; // (the barb ends about 38 px below the last joint) a.mark({ x, y, r: 44, t: m.wind + m.hit, hit: .18 }); yield m.wind; a.sfx('slam'); a.shake(9); yield .14; a.ring({ x, y }, 10, 120, 'orb', C.green, .2); yield .9; a.go(e, 240, 165); yield 1;
  }
}
