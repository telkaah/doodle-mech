// The simulation. No drawing in here (see view.js). Game.start(level, save) then Game.step(input) 60 times a second.
const Game = {};
if (typeof Sound !== "undefined") window.Sound = Sound;
{
  const DT = 1 / 60, R = Math.random, DOWN = Math.PI / 2;
  let G = null, S = null;
  const sfx = (n, o) => { if (!Game.silent && window.Sound) window.Sound.sfx(n, o); };
  const lv = id => S.lv[id] || 0;
  const sup = id => G.supers[id] || 0;

  // ---------- numbers derived from upgrades ----------
  Game.stats = save => {
    const l = id => save.lv[id] || 0, e = save.era;
    return {
      hull: 3 + l('hull'), dash: 2.6 * (1 - .03 * e.mech) * (e.hud >= 8 ? .95 : 1), chain: 3 + (e.hud >= 1), shieldMax: l('shield') ? 1 : 0, shieldTime: 50 - l('shield') * 6,
      speed: 265 * (1 + .09 * l('thruster')), dmg: 1 + .12 * l('core'), rate: 1 + .08 * l('coolant'),
      magnet: 95 + 32 * l('magnet'), bombs: 2 + (e.hud >= 6) + (l('bomb') >= 1) + (l('bomb') >= 3) + (l('bomb') >= 5), blast: (1 + .2 * l('bomb')) * (1 + .06 * e.sound),
      graze: (1 + .2 * l('graze')) * (e.hud >= 5 ? 1.12 : 1), grazeR: 25 + (e.hud >= 3 ? 8 : 0), keep: .5 + .1 * l('insurance'), sides: 2 + l('hardpoint'),
      bolts: 1 + .04 * e.enemies, hitScale: 1 - .03 * e.bullets, wipe: e.effects ? 10 + e.effects * 4 : 0, podLuck: .04 * e.world, weak: e.hud >= 7 ? 1.06 : 1
    };
  };

  // ---------- start ----------
  // opt.boss skips straight to the boss (test lab)
  Game.start = (li, save, opt = {}) => {
    // Overclocked is flown with everything bought, so its first levels do not start gentle again: speed and tempo run from level 4 to level 10, and toughness has its own curve
    S = save; const st = Game.stats(S), rank = S.rank || 0, pl = rank ? 3 + li * 2 / 3 : li, D = [[.8, .78, 2], [1, 1, 0], [1.12, 1.25, 0]][S.opt.diff ?? 1]; st.hull += D[2];
    // heat (data.js) is how hard a level pushes: quicker fire, faster and denser bullets, bigger waves. Relaxed takes part of it away, Brutal adds to it.
    const heat = !S.built || !li && !rank ? 1 : 1 + ((rank ? LEVELS[li].heat * (.66 + .05 * rank) : LEVELS[li].heat) - 1) * [.55, 1, 1.25][S.opt.diff ?? 1];
    G = Game.G = {
      li, L: LEVELS[li], quick: !!opt.boss, heat, dense: 1 + (heat - 1) * .6, st, rank, t: 0, scroll: R() * 900, state: 'play', stateT: 0, lvl: li + rank * 3,
      hp: rank ? (9 + LEVELS[li].hp) * (.75 + .15 * rank) : LEVELS[li].hp, spd: (.86 + pl * .062 + rank * .1) * D[0] * (1 + (heat - 1) * .3), haste: (.88 + pl * .085 + rank * .15) * D[1] * heat, prog: 0,
      p: { model: 'mech', acts: [], kick: 0, vy: 0, x: 240, y: 600, vx: 0, hull: st.hull, shield: st.shieldMax, shieldT: 0, bombs: st.bombs, meter: 0, inv: 2, heat: 0, cd: {}, orbit: [], trail: [], bank: 0, dashT: 0, dashCd: 0, dashes: 1, dx: 0, dy: -1, pend: 0 },
      foes: [], shots: [], bullets: [], items: [], lasers: [], booms: [], sparks: [], rings: [], notes: [], beams: [], arcs: [], holes: [], marks: [], wallT: 4, volleyT: 3, debris: [], fistsOut: 0, bots: [],
      supers: {}, supT: {}, bolts: 0, pixels: 0, kills: 0, grazes: 0, hits: 0, boss: null, bossPhase: 0, banner: null, shake: 0, flash: 0, slow: 1, eraOverride: null, tasks: [], intro: null, freeze: 0, slowmo: 0, mods: {}, chain: 0, chainT: 0, chainMax: 0, chainAt: -9, score: 0, bombsUsed: 0, slowT: 0, buzz: 0, hack: li === 9 ? Hack.fresh() : null
    };
    G.modsOpen = Unlock.has('mods', S);
    if (!S.built) { // the unfinished game: gentler, and only what the player has added
      G.proto = k => !Build.has(k, S); G.spd *= .9; G.haste *= .82; if (G.proto('bomb')) st.bombs = G.p.bombs = 0; st.hull = G.p.hull = st.hull + 1 + Math.min(3, S.falls || 0); // one more heart, and one for every defeat in a row
    }
    if (S.built && S.cleared && !Game.silent) { const o = offerOf(S); if (o.need) { G.held = o.held; G.need = o.need; G.ready = o.held >= o.need; } }
    S.bot.forEach((id, i) => G.bots.push({ id, model: 'bot_' + id, acts: [], kick: 0, seed: i, lv: lv(id), x: 240, y: 650, cd: 1, slot: i ? 1 : -1, home: 0 }));
    G.tasks.push({ gen: script(), wait: 0 }); if (G.hack) G.tasks.push({ gen: Hack.task(G, sfx), wait: 0 }); G.introKind = opt.intro || (opt.boss ? 0 : 1);
    return G;
  };

  // A task is a running generator. yield number = wait seconds, yield function = wait until it returns true.
  const runTask = (k, dt) => { if (k.until) { if (!k.until()) return true; k.until = null; } k.wait -= dt; let n = 0; while (k.wait <= 0) { const r = k.gen.next(); if (r.done) return false; if (typeof r.value === 'function') { k.until = r.value; k.wait = 0; return true; } k.wait += r.value || DT; if (++n > 50) { k.wait = DT; break; } } return true; };

  // the short level of the unfinished game
  function* proto() {
    banner(G.proto('world') ? 'Test level' : THEMES[0].name, 'Version ' + Build.version(S), 1.5); yield 1.1;
    const all = G.quick ? [] : Build.waves(S); for (const w of all) {
      G.prog += 1 / all.length; const [type, form, wait] = w.split(' '); if (type === 'pod') { yield pod(); continue; }
      const n = G.foes.length; wave(type, form); const l = G.foes.slice(n); if (S.pixels + G.pixels < Build.left(S).length) l[Math.floor(R() * l.length)].px = true; const t0 = G.t; yield () => G.t - t0 > +wait || (G.t - t0 > .7 && !G.foes.some(f => !f.gone));
    }
    yield calm(5); if (!G.quick && G.proto('boss')) { yield .8; return finish(); }
    const B = BOSSES.compactor; G.state = 'warning'; G.stateT = 0; banner('Warning', 'Large target ahead', 1.7, true); sfx('warn'); if (window.Sound && !Game.silent && !Game.tune) window.Sound.music('boss', 0); yield 1.7;
    G.state = 'play'; spawnBoss(B); for (const e of G.boss.list) e.hp = e.max = e.max * .42; if (G.introKind) yield* introduce(B, G.introKind === 2); yield () => !G.foes.some(f => f.boss); yield 2.4; finish();
  }
  function* script() {
    if (G.proto) return yield* proto();
    banner(THEMES[G.li].name, 'Level ' + (G.li + 1), 1.7); yield 1.4;
    const all = G.quick ? [] : G.L.waves.split('|'); for (const w of all) { G.prog += 1 / all.length;
      const [type, form, wait] = w.split(' ');
      if (type === 'mini') { yield calm(6); banner(FOES[form].name, 'Elite incoming', 1.8); sfx('warn'); yield 1.6; const m = spawn(form, 240, -70); m.tx = 240; m.ty = 125; yield () => !m.alive; yield 1.2; continue; }
      if (type === 'pod') { yield pod(); yield 1; continue; }
      wave(type, form); const t0 = G.t, long = +wait * .92 + .25; yield () => G.t - t0 > long || (G.t - t0 > .9 && !G.foes.some(f => !f.gone)); // an empty sky brings the next wave
    }
    yield calm(7);
    if (!G.quick && R() < G.st.podLuck) { yield pod(); }
    if (!G.quick && !Object.keys(G.supers).length) yield pod();
    if (!G.quick && !G.hits && G.modsOpen) { modDrop(240, 150); note(240, 120, 'No hits: bonus mod', '#8ff3ff'); yield 3.5; }
    yield .6; const B = BOSSES[G.L.boss]; G.state = 'warning'; G.stateT = 0; if (!G.introKind) banner(B.name, 'Warning', 3.2, true); else banner('Warning', 'Large target ahead', 1.7, true); sfx('warn'); if (window.Sound && !Game.silent && !Game.tune) window.Sound.music(G.li === 9 ? 'final' : 'boss', G.li); yield G.introKind ? 1.7 : 2.6;
    G.state = 'play'; spawnBoss(B); if (G.introKind) yield* introduce(B, G.introKind === 2); yield () => !G.foes.some(f => f.boss); yield G.hack ? 4.6 : 2.4; finish();
  }
  // The boss enters, the camera pushes in (view.js), the name lands, the line types itself. Bomb skips. Short version once you have met.
  function* introduce(B, short) {
    const n = (B.line || '').length, life = short ? 1.7 : 2.4 + n * .045 + 1, I = G.intro = { B, t: 0, life, short, typed: 0 }; for (const e of G.boss.list) { e.inv = life + .25; e.stun = 0; }
    yield .75; sfx('slam'); G.shake = 10; G.flash = .25; yield .45;
    while (I.t < I.life && !I.skip) { const k = Math.floor((I.t - 1.2) / .045); if (!short && k > I.typed && I.typed < n) { I.typed = Math.min(n, k); if (B.line[I.typed - 1] !== ' ' && I.typed % 2) sfx('type'); } yield DT; }
    if (I.skip) for (const e of G.boss.list) e.inv = .5; G.intro = null;
  }
  const calm = max => { const t = G.t; return () => !G.foes.some(f => !f.gone) || G.t - t > max; };
  const pod = () => { const f = spawn('courier', R() < .5 ? -40 : W + 40, 120); f.tx = 140 + R() * 200; return .5; };

  function wave(type, form) {
    const f = form[0];
    if (type === 'snake') type = 'snakehead'; const spawn = (t, x, y) => { const [k, era] = t.split('~'), e = make(k, x, y); if (era) e.era = +era; return e; }, D = FOES[type.split('~')[0]]; // 'drone~1' = a drone from the 8-bit era
    const n = D.chain ? +form.slice(1) : Math.round(+form.slice(1) * (1 + (G.heat - 1) * .5)), mid = (n - 1) / 2;
    if (D.chain) { const s = R() < .5 ? 1 : -1; for (let i = 0; i < n; i++) { const e = spawn(i ? type.replace(/^\w+/, D.chain) : type, 240, -40); e.delay = i * .3; e.side = s; e.idx = i; } return; }
    for (let i = 0; i < n; i++) {
      const spread = Math.min(62, 400 / n); let e;
      if (f === 'v') e = spawn(type, 240 + (i - mid) * spread, -30 - Math.abs(i - mid) * 24);
      else if (f === 'l') e = spawn(type, 240 + (i - mid) * Math.min(130, 420 / n), -30);
      else if (f === 's') { e = spawn(type, 40 + R() * 400, -30); e.delay = i * .33; }
      else if (f === 'c') { e = spawn(type, 240, -30); e.delay = i * .5; }
      else if (f === 'h') { e = spawn(type, 240 + (i - mid) * Math.min(130, 400 / n), -30); e.delay = i * .15; e.ty = (D.ty || 110) + (i % 2) * 46; if (!D.step && (D.move === 'fall' || D.move === 'sine')) e.move = 'hover', e.hold = 5; e.tx = e.x; }
      else { const s = f === 'a' ? -1 : 1; e = spawn(type, s < 0 ? -30 : W + 30, 70 + (i % 2) * 24); e.side = s; e.delay = i * .32; if (D.move !== 'cross' && !D.step) e.move = 'swoop'; }
    }
  }

  // ---------- enemies ----------
  const make = (...q) => spawn(...q);
  function spawn(type, x, y) {
    const D = FOES[type], soft = D.mini ? 1 : 1 - .035 * G.li, tough = G.rank ? G.hp * .6 : G.hp, // in Overclocked only the bosses take the full toughness, or small fry become a wall
      e = { type, model: type, x, y, x0: x, r: D.r, hp: D.hp * tough * soft, v: D.v, move: D.move, vy: D.vy, hold: D.hold || 5, tx: x, ty: D.ty || 110, t: 0, delay: 0, alive: true, rot: 0, hit: 0, side: 1, seed: R() * 6, mini: D.mini, D, acts: [], kick: 0, lean: 0, lx: 0, ly: 1 };
    if (D.mini) { e.hp = D.hp * tough; e.move = 'glide'; }
    e.max = e.hp; const f = MINIS[type] || FIRE[type]; if (f) e.task = { gen: f(e, api), wait: D.mini ? 1.2 : 0 };
    G.foes.push(e); return e;
  }
  function spawnBoss(B) {
    G.boss = { B, list: [], phase: 0 }; if (B.eras) G.eraOverride = 0;
    for (const s of B.twins ? [-1, 1] : [1]) {
      const hp = 2300 * (1.1 + .09 * G.li) * G.hp * (G.rank ? 1 : G.L.tough || 1) * (B.twins ? .58 : 1) * (B.eras ? 1.35 : 1);
      const e = { type: 'boss', model: B.model, boss: true, B, x: 240 + (B.twins ? s * 110 : 0), y: -130, tx: 240 + (B.twins ? s * 110 : 0), ty: B.y, r: 60, hp, max: hp, v: 0, move: 'glide', t: 0, delay: 0, alive: true, rot: 0, hit: 0, side: s, seed: 0, phase: 0, inv: 2, task: null, D: {}, acts: [], kick: 0, lean: 0, lx: 0, ly: 1, stun: 0 };
      G.foes.push(e); G.boss.list.push(e); if (RIGS[e.model] && RIGS[e.model].moves.intro) RIG.start(e, 'intro');
    }
  }
  const aimP = (x, y) => Math.atan2(G.p.y - y, G.p.x - x);
  function shot(x, y, ang, v, type, color, o) {
    if (G.bullets.length > 1100) return null;
    v *= G.spd; const b = { x, y, ang, v, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, type, color, r: BULLET_TYPES[type], t: 0, spin: type === 'star', rot: ang + DOWN, grazed: false, w: 0, ac: 0 };
    if (o) { Object.assign(b, o); if (o.max) b.max = o.max * G.spd; if (o.reaim) b.reaim = o.reaim * G.spd; b.special = true; }
    G.bullets.push(b); return b;
  }
  // The verbs patterns use.
  let pace = 1; // clock speed of the pattern that is running
  const WARN = 1.3; // marks and beams never run faster than this, and neither do bosses and elites, so a wind-up can still be read
  const api = {
    get lv() { return G.lvl; }, shot: (...q) => { return shot(...q); }, spawn: (t, x, y) => spawn(t, x, y), count: t => G.foes.filter(f => f.type === t).length, px: () => clamp(G.p.x, 40, 440), twins: () => G.boss ? G.boss.list.filter(e => e.alive).length : 1,
    aim: (e, ox = 0, oy = 0) => aimP(e.x + ox, e.y + oy),
    fan(e, n, spread, v, type, color, ox = 0, oy = 0) { if (n > 1) n = Math.round(n * G.dense); const g = aimP(e.x + ox, e.y + oy); for (let i = 0; i < n; i++) shot(e.x + ox, e.y + oy, g + (n > 1 ? (i / (n - 1) - .5) * spread : 0), v, type, color); },
    ring(e, n, v, type, color, off = 0, o) { n = Math.round(n * G.dense * (n >= 8 ? 1 + G.lvl * .025 : 1)); for (let i = 0; i < n; i++) shot(e.x, e.y, off + i / n * TAU, v, type, color, o); },
    go(e, x, y, rate) { e.tx = clamp(x, 70, W - 70); e.ty = y; e.rate = rate || 0; },
    // ---- animation. `yield* a.move(e, 'slam', { side: 1, hold: 1 })` plays the wind-up and comes back at the moment of the strike.
    *move(e, name, o = {}) { const m = RIG.start(e, name, o); if (m.m.sfx) sfx(m.m.sfx); yield m.wind; if (m.m.hitSfx) sfx(m.m.hitSfx); if (m.m.shake) G.shake = Math.max(G.shake, m.m.shake); return m; },
    act(e, name, o) { const m = RIG.start(e, name, o); if (m.m.sfx) sfx(m.m.sfx); return m; }, // start it and carry on
    free(e, name) { RIG.free(e, name); }, // end a move's hold early
    at: (e, point) => RIG.point(e, point, G.t), // [x, y, angle] of a named point or joint right now
    from(e, point) { const q = RIG.point(e, point, G.t); return { x: q[0], y: q[1], ang: q[2] }; }, // use in place of e in shot patterns: a.ring(a.from(e, 'mouth'), ...)
    // A physical attack: a marked area that hurts after t seconds, for `hit` seconds. shape circle (x, y, r), lane (x1, y1, x2, y2, w) or cone (x, y, ang, spread, r).
    // fx: 'boom' | 'dust' | 'none'. on + dx, dy: the mark follows entity `on`.
    mark(o) { const m = { shape: 'circle', t: 0, wait: .9, hit: .14, fx: 'dust', pace: Math.min(pace, WARN), ...o }; if (o.t !== undefined) { m.wait = o.t; m.t = 0; } G.marks.push(m); return m; },
    shake(n) { G.shake = Math.max(G.shake, n); }, sfx, boom: (x, y, s) => boom(x, y, s), burst: (x, y, n, color, v, size) => spark(x, y, n, color, v, size),
    lose(e, joint) { loseJoint(e, joint); }, // break a joint off
    get p() { return G.p; }, get t() { return G.t; },
    laser(e, o) { G.lasers.push({ e, ang: DOWN, w: 14, warn: .8, life: 1, rot: 0, off: [0, 0], from: 0, t: 0, len: 900, pace: Math.min(pace, WARN), ...o }); sfx('warn'); },
    column(x, w, warn, life, color) { G.lasers.push({ e: null, color, x, y: -20, ang: DOWN, w, warn, life, rot: 0, off: [0, 0], from: 0, t: 0, len: 800, pace: Math.min(pace, WARN) }); }
  };

  // ---------- dash walls ----------
  // Bosses (from level 2) and elites send closed walls of bullets that only a dash gets through. They look like nothing else, are announced, and never come
  // faster than the dash recharges. kind: 'top' sweeps down, 'left' and 'right' sweep across, 'ring' closes in on where you stand. tools/sim.js dodge checks them.
  const WALL = { gap: 13, color: '#00e0b8', type: 'ring' };
  function dashWall(kind, v, warn) {
    const cx = G.p.x, cy = G.p.y, R0 = 190, mark = kind === 'ring' ? { x: cx, y: cy, r: R0 } : kind === 'top' ? { shape: 'lane', x1: 0, y1: 40, x2: W, y2: 40, w: 46 } : { shape: 'lane', x1: kind === 'left' ? 16 : W - 16, y1: 60, x2: kind === 'left' ? 16 : W - 16, y2: H, w: 34 };
    api.mark({ ...mark, t: warn, hit: 0, fx: 'none', harmless: true, then() {
      const put = (x, y, ang, o) => shot(x, y, ang, v, WALL.type, WALL.color, { dw: true, ...o });
      if (kind === 'top') for (let x = 4; x < W; x += WALL.gap) put(x, -12, DOWN);
      else if (kind === 'ring') { const n = Math.ceil(TAU * R0 / WALL.gap); for (let i = 0; i < n; i++) { const a = i / n * TAU; put(cx + Math.cos(a) * R0, cy + Math.sin(a) * R0, a + Math.PI, { life: (R0 + 4) / (v * G.spd) }); } }
      else for (let y = 34; y < H; y += WALL.gap) put(kind === 'left' ? -14 : W + 14, y, kind === 'left' ? 0 : Math.PI);
      sfx('laser');
    } });
    if ((S.walls || 0) < 5) { S.walls = (S.walls || 0) + 1; note(G.p.x, G.p.y - 54, 'Dash through!', WALL.color); }
    sfx('warn');
  }
  // one clock for all of them: the longer into the campaign, the sooner the next one and the more shapes
  function stepWalls(dt) {
    // `press` (data.js): the boss also throws an aimed volley this often, whatever its pattern is doing
    if (G.L.press && !G.rank && G.boss && !G.proto && !G.intro && !G.bossDown && G.state !== 'dead' && (G.volleyT -= dt) <= 0) { G.volleyT = G.L.press * [1.6, 1, .85][S.opt.diff ?? 1]; for (const e of G.boss.list) if (e.alive && !(e.stun > 0)) api.fan(e, 4, .9, 150 + G.li * 6, 'needle', BULLET_COLORS.pink); }
    const li = G.rank ? Math.max(5, G.li) : G.li; if (!li || G.proto || G.intro || G.bossDown || G.state === 'dead') return;
    const boss = G.boss && G.boss.list.some(e => e.alive && !(e.stun > 0)), elite = li >= 2 && G.foes.some(e => e.alive && e.mini && onScreen(e));
    if (!boss && !elite) return;
    if ((G.wallT -= dt) > 0) return;
    const kinds = li < 2 ? ['top'] : li < 4 ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'ring', 'ring'];
    dashWall(kinds[Math.floor(R() * kinds.length)], 125 + li * 6, li < 2 ? 1.6 : li < 4 ? 1.3 : 1);
    G.wallT = Math.max(3.6, (boss ? 8.5 - li * .5 : 8) * [1.5, 1, .9][S.opt.diff ?? 1]) + (li < 2 ? 1.6 : 1);
  }
  Game.wall = dashWall; // for tools/sim.js dodge
  const tempo = () => Math.min(WARN, G.haste * (1 + G.rank * .12)); // a boss's clock
  function moveFoe(e, dt) {
    const p = G.p, t = e.t;
    if (e.D.step) e.D.step(e, dt, api); else switch (e.move) {
      case 'fall': e.y += e.vy * dt; e.x += Math.sin(t * 1.4 + e.seed) * 14 * dt; break;
      case 'ground': e.y += 40 * dt; break;
      case 'sine': e.y += e.vy * dt; e.x = clamp(e.x0 + Math.sin(t * 1.5 + e.seed) * 52, 20, W - 20); break;
      case 'dive': if (!e.lock) { e.y += e.vy * dt; e.rot += (clamp((p.x - e.x) * -.003, -.5, .5) - e.rot) * .1; if (t > .9 && e.y > 70) { e.lock = aimP(e.x, e.y); e.spd = 120; } } else { e.spd = Math.min(400, e.spd + 520 * dt); e.x += Math.cos(e.lock) * e.spd * dt; e.y += Math.sin(e.lock) * e.spd * dt; e.rot = e.lock - DOWN; } break;
      case 'hover': if (t < e.hold) { e.x += (e.tx - e.x) * 2.2 * dt; e.y += (e.ty + Math.sin(t * 1.7 + e.seed) * 9 - e.y) * 2.2 * dt; } else { e.y -= 130 * dt; if (e.y < -50) e.gone = true; } break;
      case 'cross': e.x += -e.side * 105 * dt; e.y = e.ty + Math.sin(t * 2) * 16; if (e.x < -45 || e.x > W + 45) { if (t > 1) { if (e.back) e.gone = true; e.back = true; e.side = -e.side; e.ty += 50; e.x = clamp(e.x, -44, W + 44); } } break;
      case 'swoop': { const g = clamp((t - .7) / 1.7) * Math.PI * .72, v = 165; e.x += -e.side * Math.cos(g) * v * dt; e.y += (Math.sin(g) * v + 16) * dt; e.rot = 0; break; }
      case 'snake': { const q = t; e.x = 240 + e.side * Math.sin(q * 1.05) * 175; const ny = -40 + q * 62; e.y = ny; e.rot = e.D.chain ? clamp(-Math.cos(q * 1.05) * e.side * 1.1, -1.2, 1.2) : 0; break; }
      case 'glide': { const q = Math.min(1, (e.rate || 1.9) * dt); e.x += (e.tx - e.x) * q; e.y += (e.ty - e.y) * q; break; }
    }
    if (e.y > H + 50 || (e.t > 3 && (e.x < -70 || e.x > W + 70))) e.gone = true;
  }
  const HITS = e => e.B || e.mini ? RIGS[e.model] && RIGS[e.model].hitList.length ? RIG.hits(e, G.t) : e.B ? e.B.hit : null : null;
  // distance test of a circle against an enemy, returns true when touching
  function touches(e, x, y, r) {
    const h = HITS(e); if (!h) { const dx = e.x - x, dy = e.y - y, q = e.r + r; return dx * dx + dy * dy < q * q; }
    for (const [hx, hy, hr] of h) { const dx = e.x + hx - x, dy = e.y + hy - y, q = hr + r; if (dx * dx + dy * dy < q * q) return true; } return false;
  }
  const onScreen = e => e.delay <= 0 && e.y > -20 && e.y < H + 10 && e.x > -20 && e.x < W + 20;

  function hurtFoe(e, d, x = e.x, y = e.y, quiet) {
    if (!e.alive || e.delay > 0) return; if (e.inv > 0) return;
    if (sup('golden')) d *= 1.2 + .25 * sup('golden'); if (G.mods.overload) d *= 1.35;
    if (e.boss) d *= G.st.weak; e.hp -= d * G.st.dmg; if (G.t > (e.nextFlash || 0)) { e.hit = .06; e.nextFlash = G.t + (e.boss || e.mini ? .2 : .1); } G.dealt = (G.dealt || 0) + d;
    if (!quiet) { sfx('hit'); if (R() < .3) spark(x, y, 1, '#fff2b0', 60, 3); }
    if (e.boss) {
      const n = e.B.phases.length, k = Math.max(0, e.hp) / e.max;
      if (e.hp > 0 && k < 1 - (e.phase + 1) / n) { e.phase++; e.inv = 1.4; e.stun = 1.2; e.acts = []; e.rate = 0; G.marks = []; e.ty = e.B.y; const br = RIGS[e.model] && RIGS[e.model].breaks[e.phase]; if (br) for (const j of br) loseJoint(e, j); e.task = null; G.lasers = G.lasers.filter(l => l.e !== e); wipe(e.x, e.y, 900, true); boom(e.x, e.y, 1); ring(e.x, e.y, 260, '#ffffff'); sfx('phase'); G.shake = 8; drop(e.x, e.y, 14, 4); G.freeze = .1; if (e.B.eras) { G.eraOverride = e.phase; if (G.hack) { Hack.burst(G.hack, ['tear', 'mosaic', 'roll'][e.phase % 3], .9); G.hack.wins = []; sfx('glitch'); } banner(ERA_NAMES[Math.min(e.phase, ERA_NAMES.length - 1)], 'Omega loads', 1.4); } if (!e.B.twins && e.phase === 1) drop(e.x, e.y, 0, 0, 'repair'); }
    }
    if (e.hp <= 0) killFoe(e);
  }
  // Joints that come off: they hang on for `delay`, then tumble away and pop.
  function loseJoint(e, j, delay = 0, life = 1.1) {
    const R = RIGS[e.model]; if (!R) return; for (const id of R.at[j] !== undefined ? [j] : [j + '+', j + '-']) {
      const i = R.at[id]; if (i === undefined || !R.list[i].parts.length || (e.lost && e.lost.has(id))) continue; const kids = R.list.map((q, k) => k).filter(k => { for (let a = k; a >= 0; a = R.list[a].parent) if (a === i) return true; return false; });
      (e.lost = e.lost || new Set()); for (const k of kids) if (R.list[k].parts.length) { e.lost.add(R.list[k].id); const w = RIG.world(e, k, ...R.list[k].at, G.t), dx = w[0] - e.x, dy = w[1] - e.y, l = Math.hypot(dx, dy) || 1; G.debris.push({ model: e.model, i: k, x: w[0], y: w[1], r: w[2], vx: dx / l * (70 + R_() * 110), vy: dy / l * 80 - 40 + R_() * 60, vr: (R_() - .5) * 9, t: 0, delay: delay + (kids.length > 1 ? R_() * .1 : 0), life: life * (.8 + R_() * .5) }); if (G.debris.length > 90) G.debris.shift(); }
      if (!delay) { boom(...RIG.world(e, i, ...R.list[i].at, G.t).slice(0, 2), 1); sfx('boom1'); }
    }
  }
  const R_ = Math.random;
  function killFoe(e) {
    if (RIGS[e.model] && (e.boss || e.mini)) { const l = RIGS[e.model].list.filter(q => q.parent >= 0); l.forEach((q, i) => loseJoint(e, q.id, .05 + i / l.length * (e.boss ? .95 : .3), e.boss ? .9 : .7)); G.debris.push({ model: e.model, i: 0, root: true, x: e.x, y: e.y, r: e.rot || 0, vx: 0, vy: 26, vr: .25, t: 0, delay: 0, life: e.boss ? 1.5 : .5, big: true }); }
    e.alive = false; e.gone = true; G.kills++; G.score += Math.round((e.boss ? 3000 : e.v * 20) * (1 + G.li * .2) * tier()); chain(e.boss ? 20 : e.mini ? 10 : 2); if (G.mods.shock && G.kills % 10 === 0) { wipe(G.p.x, G.p.y, 170); ring(G.p.x, G.p.y, 170, '#8ff3ff'); sfx('zap'); } const big = e.boss ? 2 : e.mini ? 2 : e.r > 16 ? 1 : 0;
    boom(e.x, e.y, big); sfx(['boom0', 'boom1', 'boom2'][big]); spark(e.x, e.y, [6, 14, 40][big], ['#ffb52e', '#ff5a3c', '#ffffff'][G.kills % 3], [150, 200, 330][big], 5);
    if (G.st.wipe) wipe(e.x, e.y, G.st.wipe * (1 + big * .5));
    if (e.boss) {
      G.lasers = G.lasers.filter(l => l.e !== e); wipe(e.x, e.y, 1200, true); G.shake = 16; drop(e.x, e.y, 60 * bossPay(), 12); for (let i = 0; i < 7; i++) later(.12 + i * .13, () => { boom(e.x + (R() - .5) * 150, e.y + (R() - .5) * 130, 1); sfx('boom1'); });
      for (const o of G.boss.list) if (o.alive) { o.inv = .6; }
      if (!G.boss.list.some(o => o.alive)) { G.p.pend = 0; G.foes.forEach(f => { if (!f.boss && f.alive) hurtFoe(f, 1e6); }); G.bossDown = true; G.freeze = .16; G.slowmo = 1.1; const n = G.proto ? Build.prize(S, S.pixels + G.pixels + G.items.filter(i => i.kind === 'pixel').length) : pixelPrize(); for (let i = 0; i < n; i++) drop(e.x, e.y, 0, 0, 'pixel'); G.p.inv = 6; if (G.hack) unwind(); }
      return;
    }
    drop(e.x, e.y, e.v * boltPay() * Math.min(1.5, tier()), e.mini ? 8 : e.v > 5 ? 2 : 1);
    if (e.px) drop(e.x, e.y, 0, 0, 'pixel');
    const paid = !G.proto && erasDone();
    if (e.mini) { wipe(e.x, e.y, 700, true); G.shake = 9; if (!paid) drop(e.x, e.y, 0, 0, 'pixel'); drop(e.x, e.y, 0, 0, 'repair'); modDrop(e.x, e.y); }
    if (e.D.die) e.D.die(e, api);
    if (e.type === 'splitter') for (const s of [-1, 1]) { const k = spawn('splitling', e.x + s * 14, e.y); k.t = .5; }
    if (e.type === 'mine') api.ring(e, 8, 120, 'orb', BULLET_COLORS.orange, R());
    if (e.type === 'jelly' && G.lvl > 5) api.ring(e, 7, 105, 'ring', BULLET_COLORS.cyan, R());
    if (e.type === 'courier') { superDrop(e.x, e.y); }
  }
  // bolts climb gently through the campaign; every Overclocked level pays about like a late one, a bit more each round
  const boltPay = () => G.rank ? 5.5 + 1.5 * G.rank : 1.6 * Math.pow(1.12, G.li), bossPay = () => boltPay();
  // pixels buy eras and nothing else, so they stop coming once the last era is in
  const erasDone = () => Object.values(S.era).every(v => v >= TOP);
  const pixelPrize = () => { if (erasDone()) return 0; const first = G.rank ? !(S.best[G.li + ':' + G.rank]) : S.cleared <= G.li; return first ? (G.li < 3 ? 11 : 26) : 3; };
  // ---------- chain: near misses, kills and perfect dashes in a row ----------
  const tier = () => G.chain >= 100 ? 3 : G.chain >= 50 ? 2 : G.chain >= 20 ? 1.5 : 1;
  Game.tier = () => tier();
  const chain = n => { const a = tier(); G.chain += n; G.chainT = G.st.chain; G.chainMax = Math.max(G.chainMax, G.chain); if (tier() > a) { note(G.p.x, G.p.y - 54, 'x' + tier(), '#ffc83d'); sfx('tier'); } };
  // rank for the results screen: hits hurt most, bombs a little, a long chain makes up for some of it
  Game.grade = G => { const q = 100 - G.hits * 13 - G.bombsUsed * 4 + Math.min(30, G.chainMax * .2); return q >= 108 ? 'S' : q >= 82 ? 'A' : q >= 55 ? 'B' : 'C'; };
  // ---------- dash ----------
  function dash() {
    if (G.proto && G.proto('dash')) return;
    const p = G.p, max = G.mods.twin ? 2 : 1; if (p.dashes < 1 || p.dashT > 0 || G.state === 'dead' || G.intro) return; const l = Math.hypot(p.vx, p.vy); if (l > 25) { p.dx = p.vx / l; p.dy = p.vy / l; } else { p.dx = 0; p.dy = -1; }
    if (p.dashes === max) p.dashCd = G.st.dash; p.dashes--; p.dashT = .15; p.perfect = false; p.trail = []; sfx('dash'); ring(p.x, p.y, 34, '#8ff3ff');
  }
  function perfect() { const p = G.p; if (p.perfect) return; p.perfect = true; p.dashT += .08; G.slowmo = .3; p.meter += .3; p.dashCd *= .5; chain(5); G.score += 100; ring(p.x, p.y, 90, '#ffffff'); note(p.x, p.y - 46, 'Perfect dash', '#8ff3ff'); sfx('perfect');
    if (G.mods.counter) for (const b of G.bullets) if (!b.dw && (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 150 * 150) { b.dead = true; if (R() < .6) add({ spr: 'shot_shard', kind: 'home', x: b.x, y: b.y, vx: 0, vy: -200, dmg: 12 * power(), r: 6, turn: 8, v: 520, life: 3 }); } }
  function modDrop(x, y) { if (!G.modsOpen) return; const ids = Object.keys(MODS).filter(k => !G.mods[k] && (k !== 'overload' || G.st.shieldMax)), pick = () => ids.splice(Math.floor(R() * ids.length), 1)[0], pair = {}; [pick(), pick()].forEach((id, i) => { if (id) G.items.push({ kind: 'mod', id, pair, x: clamp(x, 130, W - 130) + (i ? 68 : -68), y, vx: 0, vy: 48, t: 0, r: 26 }); }); }
  function superDrop(x, y) {
    const ids = Object.keys(SUPERS).filter(k => sup(k) < 3), pick = () => ids.splice(Math.floor(R() * ids.length), 1)[0], a = pick(), b = pick(), pair = {};
    [a, b].forEach((id, i) => { if (id) G.items.push({ kind: 'super', id, pair, x: clamp(x, 130, W - 130) + (i ? 68 : -68), y, vx: 0, vy: 48, t: 0, r: 26 }); });
  }
  function drop(x, y, bolts, n, kind = 'bolt') {
    if (G.proto && kind === 'bolt') return; // bolts arrive with the Arsenal
    if (kind !== 'bolt') { G.items.push({ kind, x, y, vx: (R() - .5) * 220, vy: -120 - R() * 130, t: 0, r: 14 }); return; }
    bolts *= G.st.bolts * (sup('golden') ? 2 : 1) * (1 + .06 * (S.bot.includes('magnus') ? lv('magnus') : 0));
    for (let i = 0; i < n; i++) G.items.push({ kind: 'bolt', v: bolts / n, big: bolts / n > 12, x, y, vx: (R() - .5) * (90 + n * 22), vy: -60 - R() * (90 + n * 10), t: 0, r: 10 });
  }

  // ---------- effects ----------
  const boom = (x, y, size) => { if (G.booms.length < 50) G.booms.push({ x, y, size, t: 0, rot: R() * 6 }); };
  const ring = (x, y, r, color) => G.rings.push({ x, y, r, color, t: 0 });
  const spark = (x, y, n, color, v, size) => { for (let i = 0; i < n && G.sparks.length < 260; i++) { const a = R() * TAU, q = v * (.3 + R()); G.sparks.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, color, size: size * (.6 + R() * .8), t: 0, life: .3 + R() * .5, rot: a }); } };
  const note = (x, y, s, color = '#ffffff') => G.notes.push({ x, y, s, color, t: 0 });
  const banner = (s, sub, life, warn) => { G.banner = { s, sub, t: 0, life, warn }; };
  const later = (t, f) => G.tasks.push({ wait: t, gen: (function* () { f(); })() });
  // Erase enemy bullets in a radius. toBolts turns some into bolts.
  function wipe(x, y, r, toBolts, hard = toBolts) { let n = 0; for (const b of G.bullets) if ((b.x - x) ** 2 + (b.y - y) ** 2 < r * r && (hard || !b.dw)) { b.dead = true; n++; if (n % 5 === 0) spark(b.x, b.y, 1, b.color, 50, 4); if (toBolts && n % 14 === 0) G.items.push({ kind: 'bolt', v: 1, x: b.x, y: b.y, vx: 0, vy: 0, t: .6, r: 10 }); } return n; }

  // ---------- player weapons. src = {x,y}, m = damage multiplier ----------
  const add = o => { if (G.shots.length >= 420) return; const q = { t: 0, r: 5, pierce: 0, life: 3, vx: 0, vy: 0, rot: Math.atan2(o.vy || -1, o.vx || 0) + DOWN, ...o }, big = lv('core') >= 5 ? 1.45 : lv('core') >= 3 ? 1.22 : 1; q.r *= big; q.scale = (q.scale || 1) * big; G.shots.push(q); };
  const nearest = (x, y, max = 9999, skip) => { let b = null, d = max * max; for (const e of G.foes) { if (!e.alive || !onScreen(e) || (skip && skip.has(e))) continue; const q = (e.x - x) ** 2 + (e.y - y) ** 2; if (q < d) { d = q; b = e; } } return b; };
  const zap = (x1, y1, x2, y2, color) => { const n = 5, pts = [x1, y1]; for (let i = 1; i < n; i++) pts.push(lerp(x1, x2, i / n) + (R() - .5) * 22, lerp(y1, y2, i / n) + (R() - .5) * 22); pts.push(x2, y2); G.arcs.push({ pts, color, t: 0 }); };
  const blast = (x, y, r, d, size = 0, clear) => { boom(x, y, size); ring(x, y, r, '#ffd37a'); for (const e of G.foes) if (e.alive && touches(e, x, y, r)) hurtFoe(e, d, x, y, true); if (clear) wipe(x, y, r); };
  const MAIN = {
    pea: { cd: .15, f(s, L, m) { const n = L + 1; for (let i = 0; i < n; i++) { const o = i - (n - 1) / 2; add({ spr: 'shot_pea', x: s.x + (n === 2 ? o * 36 : o * 13), y: s.y - 26 + Math.abs(o) * 4, vx: o * (n > 3 ? 16 : 0), vy: -680, dmg: (4.6 + L * .1) * m }); } if (L >= 5 && (s.n = (s.n || 0) + 1) % 4 === 0) add({ spr: 'shot_rail', x: s.x, y: s.y - 34, vy: -1000, dmg: 26 * m, pierce: 99, r: 7 }); sfx('shoot'); } },
    gatling: { cd: .06, f(s, L, m) { const b = L >= 5 ? [-24, -15, 15, 24] : [-19, 19]; s.n = (s.n || 0) + 1; const x = b[s.n % b.length], j = (R() - .5) * .13; add({ spr: 'shot_tracer', x: s.x + x, y: s.y - 28, vx: Math.sin(j) * 780, vy: -780, dmg: (6 + L * 2.3) * m }); if (L >= 3) add({ spr: 'shot_tracer', x: s.x - x, y: s.y - 28, vx: -Math.sin(j) * 780, vy: -780, dmg: (1.5 + L * .7) * m }); sfx('shoot'); } },
    scatter: { cd: .42, f(s, L, m) { const n = 6 + L * 2; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * (.62 + L * .04) + (R() - .5) * .05, v = 560 + R() * 120; add({ spr: 'shot_pellet', x: s.x, y: s.y - 26, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, dmg: (9 + L * 1.6) * m, life: .52 + L * .03, cut: L >= 5 }); } sfx('punch'); } },
    saw: { cd: .85, f(s, L, m) { const n = 1 + (L >= 2) + (L >= 4); for (let i = 0; i < n; i++) { const o = i - (n - 1) / 2; add({ spr: 'shot_saw', kind: 'saw', x: s.x + o * 30, y: s.y - 20, vx: o * 90, vy: -620, dmg: (11 + L * 2.2) * m, pierce: 999, r: L >= 5 ? 20 : 13, scale: L >= 5 ? 1.5 : 1, life: 4, src: s }); } sfx('missile'); } },
    rail: { cd: 1, f(s, L, m) { const n = L >= 3 ? 2 : 1; for (let i = 0; i < n; i++) add({ spr: 'shot_rail', x: s.x + (n > 1 ? i * 38 - 19 : 0), y: s.y - 40, vy: -1300, dmg: (105 + L * 30) / n ** .55 * m, pierce: 99, r: 9, scale: 1.25, frag: L >= 5 }); spark(s.x, s.y - 36, 5, '#b8a6ff', 160, 4); sfx('laser'); } },
    prism: { tick(s, L, m, dt) { const xs = L >= 5 ? [-1, 0, 1] : [0]; for (const k of xs) beamHit(s.x + k * 8, s.y - 28, -DOWN + k * .2, 5 + L * 2, (80 + L * 48) * m * (L >= 5 ? .48 : 1), 1 + Math.ceil(L / 2), dt, '#6df3ff'); sfx('beam'); } },
    tesla: { cd: .13, f(s, L, m) { let x = s.x, y = s.y - 28; const seen = new Set(); let e = nearest(x, y - 60, 250 + L * 25); if (!e) { zap(x, y, x + (R() - .5) * 60, y - 70 - R() * 60, '#c9a6ff'); return; } for (let i = 0; e && i < 1 + L; i++) { zap(x, y, e.x, e.y, '#c9a6ff'); hurtFoe(e, (8.5 + L * 2.6) * m * (i ? Math.pow(.8, i) : 1.4), e.x, e.y); if (L >= 5) wipe(e.x, e.y, 30); seen.add(e); x = e.x; y = e.y; e = nearest(x, y, 150, seen); } sfx('zap'); } }
  };
  // A beam that stops after `pierce` enemies. Damage is per second.
  function beamHit(x, y, ang, w, dps, pierce, dt, color, clear) {
    const c = Math.cos(ang), s = Math.sin(ang), list = []; for (const e of G.foes) { if (!e.alive || !onScreen(e)) continue; for (const [hx, hy, hr] of HITS(e) || [[0, 0, e.r]]) { const dx = e.x + hx - x, dy = e.y + hy - y, along = dx * c + dy * s; if (along > 0 && Math.abs(dx * s - dy * c) < hr + w * .5) { list.push([along - hr * .6, e]); break; } } }
    list.sort((a, b) => a[0] - b[0]); let len = 900; for (let i = 0; i < list.length; i++) { hurtFoe(list[i][1], dps * dt, x + c * list[i][0], y + s * list[i][0], i > 0 || R() < .7); if (i === pierce - 1) { len = Math.max(10, list[i][0]); break; } }
    G.beams.push({ x1: x, y1: y, x2: x + c * len, y2: y + s * len, w, color }); if (clear) for (const b of G.bullets) { if (b.dw) continue; const dx = b.x - x, dy = b.y - y; if (dx * c + dy * s > 0 && Math.abs(dx * s - dy * c) < w * .5 + b.r) b.dead = true; }
  }
  const missile = (x, y, ang, d, o) => add({ spr: 'shot_missile', kind: 'home', x, y, vx: Math.cos(ang) * 210, vy: Math.sin(ang) * 210, dmg: d, r: 7, life: 3.2, turn: 5.5, v: 390, ...o });
  // Side systems run every step with their level.
  const SIDE = {
    missiles(p, L, dt, tick) { if (tick('mis', 1.5)) { const n = 1 + L; for (let i = 0; i < n; i++) missile(p.x + (i % 2 ? 20 : -20), p.y, -DOWN + (i - (n - 1) / 2) * .42, 17 + L * 3.2, { boomR: L >= 5 ? 38 : 0 }); sfx('missile'); } },
    shieldmis(p, L, dt) { const n = 2 + L; while (p.orbit.length < n) p.orbit.push({ cd: 0 }); p.orbit.forEach((o, i) => { const a = G.t * 2.4 + i / n * TAU; o.x = p.x + Math.cos(a) * 46; o.y = p.y + Math.sin(a) * 46; o.rot = a + Math.PI; if (o.cd > 0) { o.cd -= dt; return; } for (const b of G.bullets) if (!b.dead && !b.dw && Math.abs(b.x - o.x) < 13 && Math.abs(b.y - o.y) < 13) { b.dead = true; o.cd = L >= 5 ? 1.7 : 3.4; spark(o.x, o.y, 4, '#5fd6ff', 90, 4); sfx('block'); return; } if (nearest(o.x, o.y, 125)) { missile(o.x, o.y, a, 22 + L * 7, { spr: 'shot_shieldmis' }); o.cd = L >= 5 ? 1.7 : 3.4; } }); },
    mortar(p, L, dt, tick) { if (G.foes.length && tick('mor', 1.9 - L * .13)) { const list = G.foes.filter(e => e.alive && onScreen(e)); let best = null, bn = -1; for (const e of list) { const n = list.filter(o => (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 5000).length + (e.boss || e.mini ? 5 : 0); if (n > bn) { bn = n; best = e; } } if (best) { for (let i = 0; i < (L >= 4 ? 2 : 1); i++) add({ spr: 'shot_mortar', kind: 'lob', x: p.x, y: p.y - 10, x0: p.x, y0: p.y - 10, tx: best.x + (i ? (R() - .5) * 90 : 0), ty: best.y + (i ? (R() - .5) * 60 : 0), dmg: 26 + L * 13, br: 44 + L * 6, clear: L >= 5, life: .75, max: .75 }); sfx('missile'); } } },
    fists(p, L, dt, tick) { if (G.fistsOut <= 0 && tick('fis', 1.5 - L * .12) && nearest(p.x, p.y)) { for (const s of L >= 5 ? [-1, 1] : [(p.fs = -(p.fs || 1))]) { G.fistsOut++; const e = nearest(p.x, p.y), a = e ? Math.atan2(e.y - p.y, e.x - p.x) : -DOWN; add({ spr: 'shot_fist', kind: 'fist', x: p.x + s * 20, y: p.y - 20, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, dmg: (44 + L * 24) * (L >= 5 ? .6 : 1), pierce: 999, r: 15, life: 4, scale: 1 + L * .06, side: s }); } sfx('punch'); } },
    ball(p, L, dt) { const n = L >= 5 ? 2 : 1; p.balls = []; for (let i = 0; i < n; i++) { const a = G.t * (2.6 + L * .25) + i * Math.PI, d = 62 + L * 6 + Math.sin(G.t * 1.7) * 14, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; p.balls.push([x, y]); for (const e of G.foes) if (e.alive && touches(e, x, y, 17) && !((e.bh || 0) > G.t)) { e.bh = G.t + .22; hurtFoe(e, 22 + L * 13, x, y); spark(x, y, 4, '#ffd166', 160, 4); sfx('punch'); } for (const b of G.bullets) if (!b.dw && Math.abs(b.x - x) < 15 && Math.abs(b.y - y) < 15 && b.r < 9) b.dead = true; } },
    static(p, L, dt, tick) { p.field = 58 + L * 10; if (L >= 5 && tick('sta', .35)) { const e = nearest(p.x, p.y, 135); if (e) { zap(p.x, p.y, e.x, e.y, '#9be8ff'); hurtFoe(e, 26); } } }
  };
  const BOT = {
    buzz(b, L, dt, tick) { if (tick(.3 - L * .02)) { const e = nearest(b.x, b.y, 620), a = e ? clamp(Math.atan2(e.y - b.y, e.x - b.x), -DOWN - .7, -DOWN + .7) : -DOWN; add({ spr: 'shot_tracer', x: b.x, y: b.y - 8, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, dmg: 4.5 + L * 2.7 }); } },
    patch(b, L, dt, tick) { const p = G.p; if (p.hull < G.st.hull) { if (tick(66 - L * 6)) { p.hull++; note(p.x, p.y - 40, '+1 hull', '#6dff9e'); ring(p.x, p.y, 40, '#6dff9e'); sfx('pixel'); } } else b.cd = 66 - L * 6; },
    magnus() { }, // handled by drop() and the item magnet
    bulwark(b, L, dt) { b.guard = true; const r = 15 + L * 2; b.cd -= dt; if (b.cd > 0) return; for (const q of G.bullets) if (!q.dead && !q.dw && Math.abs(q.x - b.x) < r && Math.abs(q.y - b.y) < r) { q.dead = true; spark(q.x, q.y, 2, '#9be8ff', 70, 4); sfx('block'); b.cd = .3 - L * .05; return; } },
    zapper(b, L, dt, tick) { let k = 0; const near = G.bullets.filter(q => !q.dead && !q.dw && (q.x - G.p.x) ** 2 + (q.y - G.p.y) ** 2 < 95 ** 2); if (near.length && tick(2.2 - L * .25)) { near.sort((a, c) => (a.x - G.p.x) ** 2 + (a.y - G.p.y) ** 2 - (c.x - G.p.x) ** 2 - (c.y - G.p.y) ** 2); for (const q of near) { q.dead = true; zap(b.x, b.y - 10, q.x, q.y, '#d8b8ff'); if (++k >= 2 + L * 2) break; } sfx('zap'); } },
    dozer(b, L, dt) { if (b.home > 0) { b.home -= dt; return; } const e = nearest(b.x, b.y, 420); if (!e) return; const a = Math.atan2(e.y - b.y, e.x - b.x); b.free = true; b.rot = a + DOWN; b.x += Math.cos(a) * 430 * dt; b.y += Math.sin(a) * 430 * dt; if (touches(e, b.x, b.y, 12)) { hurtFoe(e, 26 + L * 20, b.x, b.y); spark(b.x, b.y, 6, '#ff8a1f', 180, 5); sfx('punch'); b.home = 1.5 - L * .13; } }
  };
  // Super weapons, L 1..3. Damage grows with the level number so they stay super.
  const power = () => 1 + G.li * .42;
  const SUPER = {
    hydra(p, L, dt, tick) { if (tick('hyd', 1.25 - L * .15)) { const n = 5 + L * 2; for (let i = 0; i < n; i++) missile(p.x, p.y, -DOWN + (i - (n - 1) / 2) * .3, 9 * power(), { boomR: 26 }); sfx('missile'); } },
    giga(p, L, dt, tick) { if (p.giga > 0) { p.giga -= dt; beamHit(p.x, p.y - 34, -DOWN, 46 + L * 14, 190 * power() * (.8 + L * .2), 99, dt, '#ff9ad5', true); G.shake = Math.max(G.shake, 2.5); sfx('beam'); } else if (tick('gig', 7 - L)) { p.giga = 1.5 + L * .3; sfx('laser'); } },
    blackhole(p, L, dt, tick) { if (tick('hol', 8.5 - L * 1.2)) { G.holes.push({ x: p.x, y: p.y - 60, t: 0, life: 3 + L * .5, r: 26 + L * 8 }); sfx('phase'); } },
    slow() { }, // read by the bullet step
    mirror(p, L, dt, tick) { if (tick('mir', 4.6 - L * .8)) { let n = 0; for (const b of G.bullets) if (!b.dead && !b.dw && (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < (110 + L * 20) ** 2) { b.dead = true; if (n++ < 40) { const e = nearest(b.x, b.y), a = e ? Math.atan2(e.y - b.y, e.x - b.x) : -DOWN; add({ spr: 'shot_shard', x: b.x, y: b.y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, dmg: 8 * power() }); } } ring(p.x, p.y, 110 + L * 20, '#9be8ff'); sfx('shieldbreak'); } },
    clone(p, L) { p.ghosts = L >= 3 ? [[-70, 20], [70, 20], [0, 62]] : [[-66, 20], [66, 20]]; },
    orbital(p, L, dt, tick) { if (tick('orb', 1.15 - L * .2)) { const l = G.foes.filter(e => e.alive && onScreen(e)); if (l.length) { const e = l[Math.floor(R() * l.length)], x = e.x; G.strikes = G.strikes || []; G.strikes.push({ x, y: e.y, t: 0 }); blast(x, e.y, 40, 34 * power() * (.8 + .2 * L), 0, true); sfx('laser'); } } },
    halo(p, L, dt) { const n = 2 + L; p.blades = []; for (let i = 0; i < n; i++) { const a = G.t * 3.4 + i / n * TAU; p.blades.push(a); for (const d of [48, 72, 94]) { const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; for (const e of G.foes) if (e.alive && touches(e, x, y, 9) && !((e.hh || 0) > G.t)) { e.hh = G.t + .16; hurtFoe(e, 17 * power(), x, y); } for (const b of G.bullets) if (!b.dw && Math.abs(b.x - x) < 11 && Math.abs(b.y - y) < 11 && b.r < 10) b.dead = true; } } },
    eater() { }, // read by the graze code
    kaiju(p, L, dt, tick) { if (tick('kai', 5.4 - L * .9)) { let e = null; for (const f of G.foes) if (f.alive && onScreen(f) && (!e || f.hp > e.hp)) e = f; if (e) { (G.kaiju = G.kaiju || []).push({ x: e.x, y: e.y, t: 0, d: 150 * power() * (.8 + .2 * L), e }); } else p.cd.kai = .5; } },
    dome(p, L, dt, tick) { if (tick('dom', .32)) { const seen = new Set(); for (let i = 0; i < 1 + L; i++) { const e = nearest(p.x, p.y, 210 + L * 25, seen); if (!e) break; seen.add(e); zap(p.x, p.y - 10, e.x, e.y, '#8ff3ff'); hurtFoe(e, 15 * power()); } if (seen.size) sfx('zap'); const b = G.bullets.find(q => !q.dead && !q.dw && (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 80 * 80); if (b) { b.dead = true; zap(p.x, p.y - 10, b.x, b.y, '#8ff3ff'); } } },
    golden() { } // read by hurtFoe and drop
  };

  // ---------- being hit ----------
  function hurtPlayer() {
    const p = G.p; if (p.pend > 0) return; if (p.dashT > 0) return perfect(); if (p.inv > 0 || G.state === 'dead' || G.bossDown || Game.god) return; p.pend = .13; p.wall = false; G.freeze = .09; G.shake = 9; G.buzz = 80; }
  // a bomb pressed in that last instant still saves you
  function takeHit() {
    const p = G.p; G.hits++; p.meter *= .5; G.chain = 0; G.slowmo = .4;
    if (p.shield > 0) { p.shield--; p.shieldT = G.st.shieldTime; p.inv = 1.1; wipe(p.x, p.y, 110, false, true); ring(p.x, p.y, 110, '#58d8ff'); sfx('shieldbreak'); return; }
    // a dash wall costs two from level 4 on, so the dash is worth learning; on Relaxed it stays at one
    const n = p.wall && (G.li > 2 || G.rank) && (S.opt.diff ?? 1) ? 2 : 1; if (p.wall) note(p.x, p.y - 84, n > 1 ? 'Wall: 2 hull lost' : 'Dash through walls', WALL.color);
    p.hull = Math.max(0, p.hull - n); p.inv = 1.9; p.shieldT = G.st.shieldTime; wipe(p.x, p.y, 150); ring(p.x, p.y, 150, '#ff4a5c'); boom(p.x, p.y, 1); G.flash = .35; sfx('hurt');
    if (p.hull <= 0) { G.state = 'dead'; G.stateT = 0; p.inv = 99; boom(p.x, p.y, 2); spark(p.x, p.y, 40, '#ffb52e', 320, 6); sfx('boom2'); if (window.Sound && !Game.silent && !Game.tune) window.Sound.music('dead'); }
  }
  function useBomb() {
    const p = G.p; if (p.bombs <= 0 || p.bombCd > 0 || G.state === 'dead') { return; } p.bombs--; G.bombsUsed++; if (p.pend > 0) { p.pend = 0; note(p.x, p.y - 46, 'Saved', '#ffc83d'); } G.chain = Math.floor(G.chain / 2); if (G.mods.fuse) G.slowT = 5; p.bombCd = 1; p.inv = Math.max(p.inv, 2.2); G.shake = 14; G.flash = .5; wipe(p.x, p.y, 1200, true); boom(p.x, p.y - 90, 2); ring(p.x, p.y, 420, '#ffffff'); ring(p.x, p.y, 300, '#ffd23f'); sfx('bomb'); if (window.Sound && !Game.silent) window.Sound.duck();
    for (let i = 0; i < 5; i++) later(i * .14, () => { boom(60 + R() * 360, 60 + R() * 420, 1); }); for (const e of [...G.foes]) if (onScreen(e) || e.boss) hurtFoe(e, (130 + 95 * G.li) * G.st.blast, e.x, e.y, true);
  }

  // Omega is gone: the picture falls back through all the eras to the first page, then the player's own look returns. Never faster than three changes a second.
  function unwind() { const step = (at, n) => later(at, () => { G.eraOverride = n; Hack.burst(G.hack, 'mosaic', .3); sfx(n === null ? 'upgrade' : 'pixel'); }); G.p.inv = 9; let at = .3; for (let n = ERA_NAMES.length - 2; n >= 0; n--) { step(at, n); at += at < 1.1 ? .25 : .34; } step(at + .3, null); }
  function finish() {
    if (G.state === 'clear' || G.state === 'dead') return; G.state = 'clear'; G.stateT = 0; for (const i of G.items) if (i.kind === 'pixel') G.pixels++; else if (i.kind === 'bolt') G.bolts += i.v; G.items = []; sfx('clear'); if (window.Sound && !Game.silent && !Game.tune) window.Sound.music('clear');
    G.flawless = G.hits === 0; G.bonus = Math.round((40 + G.p.bombs * 15 + G.grazes * .35 + (G.flawless ? 120 : 0)) * boltPay()); if (G.proto) { G.bonus = G.bossDown ? 450 : 0; if (!G.bossDown && Build.left(S).length) G.pixels = Math.max(G.pixels, Build.PAY); } else if (G.flawless && !erasDone()) G.pixels++;
  }

  // ---------- one step ----------
  // input: { ax, ay (-1..1 keys), tx, ty (pointer target or null), focus, fire, bomb }
  Game.step = input => {
    if (!G) return; const dt = DT, p = G.p; if (G.freeze > 0) { G.freeze -= dt; return; } if (G.slowmo > 0) G.slowmo -= dt; if (G.intro) { G.intro.t += dt; if (input.bomb && G.intro.t > .3) G.intro.skip = true; input = { ...input, bomb: false }; } if (G.hack) Hack.step(G, dt); G.t += dt; G.stateT += dt; G.scroll += (G.state === 'warning' ? 150 : 40) * dt; const alive = G.state !== 'dead';
    G.shake = Math.max(0, G.shake - 24 * dt); G.flash = Math.max(0, G.flash - 1.6 * dt); if (G.banner && (G.banner.t += dt) > G.banner.life) G.banner = null;
    G.beams = []; p.ghosts = null; p.balls = null; p.blades = null; p.field = 0;
    if (G.proto) { G.bolts = 0; if (G.items.some(i => i.kind === 'bolt')) G.items = G.items.filter(i => i.kind !== 'bolt'); if (G.proto('booms')) { G.booms = []; G.sparks = []; G.rings = G.rings.filter(r => r.color === '#ff4a5c'); G.debris = []; G.shake = G.flash = 0; } if (G.proto('bomb')) p.meter = 0; if (G.proto('score')) G.chain = 0; }
    // tasks
    const tk = G.tasks; G.tasks = []; for (const k of tk) if (runTask(k, dt)) G.tasks.push(k);
    // player movement
    if (alive) {
      const sp = G.st.speed * (input.focus ? .45 : 1); let vx = 0, vy = 0;
      if (input.tx != null) { const dx = input.tx - p.x, dy = input.ty - p.y, d = Math.hypot(dx, dy), v = Math.min(d / dt * .6, sp * 3); if (d > .5) { vx = dx / d * v; vy = dy / d * v; } }
      else { const l = Math.hypot(input.ax, input.ay); if (l > 0) { vx = input.ax / Math.max(1, l) * sp; vy = input.ay / Math.max(1, l) * sp; } }
      if (p.dashT > 0) { p.dashT -= dt; const x0 = p.x, y0 = p.y; vx = p.dx * 780; vy = p.dy * 780; p.trail.push([x0, y0, .22]); if (G.mods.trail) { for (const b of G.bullets) if (!b.dw && (b.x - x0) ** 2 + (b.y - y0) ** 2 < 46 * 46) b.dead = true; for (const e of G.foes) if (touches(e, x0, y0, 30)) hurtFoe(e, 14 * power(), x0, y0, true); } p.moved = [(p.moved ? p.moved[0] : 0) + clamp(x0 + vx * dt, 34, W - 34) - x0, (p.moved ? p.moved[1] : 0) + clamp(y0 + vy * dt, 40, H - 38) - y0]; }
      if (p.trail.length) { for (const q of p.trail) q[2] -= dt; p.trail = p.trail.filter(q => q[2] > 0); }
      p.x = clamp(p.x + vx * dt, 34, W - 34); p.y = clamp(p.y + vy * dt, 40, H - 38); p.vx = vx; p.vy = vy; p.focus = input.focus; p.kick = Math.max(0, p.kick - dt * 9); RIG.step(p, dt); p.bank += (clamp(vx / 130, -2, 2) - p.bank) * .2;
      p.inv -= dt; p.bombCd = (p.bombCd || 0) - dt; if (input.bomb) useBomb(); if (p.pend > 0 && (p.pend -= dt) <= 0) takeHit(); if (input.dash) dash();
      if (p.dashes < (G.mods.twin ? 2 : 1) && (p.dashCd -= dt) <= 0) { p.dashes++; p.dashCd = G.st.dash; sfx('ready'); }
      if (G.chain) { const b = G.boss && G.boss.list.some(e => e.alive && e.inv > 0); if (!b && !G.intro && (G.chainT -= dt) <= 0) G.chain = 0; } if (G.mods.overload) p.shield = 0; else if (p.shield < G.st.shieldMax && (p.shieldT -= dt) <= 0) { p.shield++; p.shieldT = G.st.shieldTime; ring(p.x, p.y, 44, '#58d8ff'); }
      // weapons
      const tick = (k, cd) => { p.cd[k] = (p.cd[k] ?? .4) - dt; if (p.cd[k] <= 0) { p.cd[k] = cd / (G.st.rate * (G.mods.last && p.hull === 1 ? 1.6 : 1)); return true; } return false; };
      for (const id in G.supers) SUPER[id](p, G.supers[id], dt, tick);
      const firing = input.fire !== false && !G.intro && G.state !== 'clear' && !G.bossDown; p.firing = firing;
      if (firing) {
        const M = MAIN[S.main], L = lv(S.main); p.heat = Math.min(1, p.heat + dt * .9);
        if (M.tick) { M.tick(p, L, G.st.rate, dt); if (p.ghosts) for (const g of p.ghosts) M.tick({ x: p.x + g[0], y: p.y + g[1] }, Math.min(4, L), .5, dt); }
        else if (tick('main', S.main === 'gatling' ? M.cd * (1.9 - .9 * p.heat) : M.cd)) { M.f(p, L, 1); p.kick = 1; const hot = lv('coolant'); if (hot >= 3) for (const k of [-1, 1]) spark(p.x + k * 17, p.y - 30, hot >= 5 ? 3 : 1, '#bfefff', 120, 3); p.shotN = (p.shotN || 0) + 1; if (p.ghosts) for (const g of p.ghosts) M.f({ x: p.x + g[0], y: p.y + g[1], n: p.n }, L, .5); }
        for (const id of S.side.slice(0, G.st.sides)) SIDE[id](p, lv(id), dt, tick);
      } else p.heat = 0;
      // bots
      for (const b of G.bots) {
        const bx = b.x; b.free = false; b.kick = Math.max(0, b.kick - dt * 6); if (b.id === 'dozer' && firing) BOT.dozer(b, b.lv, dt);
        if (!b.free) { const gx = b.id === 'bulwark' ? p.x + b.slot * 6 : p.x + b.slot * 48, gy = b.id === 'bulwark' ? p.y - 58 : p.y + 16 + Math.sin(G.t * 3 + b.slot) * 4; b.x += (gx - b.x) * .12; b.y += (gy - b.y) * .12; b.rot = 0; }
        if (b.id !== 'dozer' && (firing || b.id === 'patch')) BOT[b.id](b, b.lv, dt, cd => { b.cd -= dt; if (b.cd <= 0) { b.cd = cd; b.kick = 1; return true; } return false; }); b.vx = (b.x - bx) / dt;
      }
    }
    stepFoes(dt); stepShots(dt); stepBullets(dt); stepWalls(dt); stepLasers(dt); stepMarks(dt); stepItems(dt, alive); stepExtras(dt);
  };

  function stepFoes(dt) {
    for (const e of G.foes) {
      if (e.delay > 0) { e.delay -= dt; continue; } e.t += dt; e.hit -= dt; if (e.inv > 0) e.inv -= dt; if (e.stun > 0) e.stun -= dt; e.kick = Math.max(0, e.kick - dt * 5);
      const ox = e.x, oy = e.y; moveFoe(e, dt); e.vx = (e.x - ox) / dt; e.vy2 = (e.y - oy) / dt; e.lean += (clamp(e.vx / 220, -1, 1) - e.lean) * .12; { const dx = G.p.x - e.x, dy = G.p.y - e.y, l = Math.hypot(dx, dy) || 1; e.lx += (dx / l - e.lx) * .1; e.ly += (dy / l - e.ly) * .1; } RIG.step(e, dt * (e.boss ? tempo() : e.mini ? Math.min(WARN, G.haste) : e.task ? Math.min(1.7, G.haste) : 1)); if (e.B && e.B.spin) e.rot += e.B.spin * dt; else if (MODELS[e.model].spin) e.rot += 1.6 * dt;
      if (e.boss) { if (!e.task && !(e.inv > 0)) e.task = { gen: e.B.phases[e.phase](e, api), wait: 0 }; if (e.task && !(e.inv > 0) && G.state !== 'dead') { pace = tempo(); runTask(e.task, dt * pace); } }
      else if (e.task && !e.gone && (e.mini || (e.y > -10 && e.y < H * .62 && e.x > 0 && e.x < W)) && G.state !== 'dead') { pace = Math.min(e.mini ? WARN : 1.7, G.haste); if (!runTask(e.task, dt * pace)) e.task = null; }
      if (G.p.inv <= 0 && !e.D.ground && touches(e, G.p.x, G.p.y, 4)) { hurtPlayer(); if (!e.boss && !e.mini) hurtFoe(e, 60 * G.hp); }
    }
    G.foes = G.foes.filter(e => !e.gone);
  }
  function stepShots(dt) {
    for (const s of G.shots) {
      s.t += dt;
      if (s.kind === 'home') { if (!s.tgt || !s.tgt.alive || s.tgt.delay > 0) s.tgt = nearest(s.x, s.y); let a = Math.atan2(s.vy, s.vx); if (s.tgt) { let d = Math.atan2(s.tgt.y - s.y, s.tgt.x - s.x) - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; a += clamp(d, -s.turn * dt * (1 + s.t), s.turn * dt * (1 + s.t)); } const v = Math.min(s.v, 210 + s.t * 420); s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v; s.rot = a + DOWN; }
      else if (s.kind === 'saw') { s.vy += 1000 * dt; s.rot += 14 * dt; if (s.t > .75) { const q = s.src; s.vx += clamp((q.x - s.x) * 5, -900, 900) * dt; if (s.y > q.y - 8) s.done = true; } }
      else if (s.kind === 'fist') { const p = G.p; if (s.t > .42 || s.back || s.y < 0) { s.back = true; const a = Math.atan2(p.y - 20 - s.y, p.x + s.side * 20 - s.x); s.vx = Math.cos(a) * 620; s.vy = Math.sin(a) * 620; if (Math.hypot(p.x + s.side * 20 - s.x, p.y - 20 - s.y) < 16) s.done = true; } }
      else if (s.kind === 'lob') { const k = s.t / s.max; s.x = lerp(s.x0, s.tx, k); s.y = lerp(s.y0, s.ty, k); s.scale = 1 + Math.sin(k * Math.PI) * 1.1; if (k >= 1) { blast(s.tx, s.ty, s.br, s.dmg, 1, s.clear); sfx('boom0'); s.done = true; } continue; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.t > s.life || s.y < -50 || (s.y > H + 40 && s.kind !== 'saw') || s.x < -60 || s.x > W + 60) { if (s.kind !== 'saw' && s.kind !== 'fist') s.done = true; else if (s.t > s.life) s.done = true; }
      if (s.kind === 'saw') for (const b of G.bullets) if (!b.dead && !b.dw && (s.cuts || 0) < 2 && (b.x - s.x) ** 2 + (b.y - s.y) ** 2 < (s.r + b.r) ** 2) { b.dead = true; s.cuts = (s.cuts || 0) + 1; spark(b.x, b.y, 1, b.color, 60, 4); }
      if (s.cut) for (const b of G.bullets) if (!b.dead && !b.dw && Math.abs(b.x - s.x) < 9 && Math.abs(b.y - s.y) < 9) { b.dead = true; s.done = true; break; }
      if (s.done) continue;
      for (const e of G.foes) {
        if (!e.alive || e.delay > 0 || e.y < -30) continue; if (!touches(e, s.x, s.y, s.r)) continue;
        if (s.pierce) { s.seen = s.seen || new Map(); if ((s.seen.get(e) || 0) > G.t) continue; s.seen.set(e, G.t + (s.kind === 'saw' ? .13 : s.kind === 'fist' ? .4 : 9)); }
        hurtFoe(e, s.dmg, s.x, s.y); if (s.boomR) blast(s.x, s.y, s.boomR, s.dmg * .4); if (s.kind === 'home') boom(s.x, s.y, 0); if (s.kind === 'fist') { ring(s.x, s.y, 40, '#ffffff'); sfx('punch'); if (e.boss || e.mini) s.back = true; }
        if (s.frag) for (let i = 0; i < 6; i++) { const a = R() * TAU; add({ spr: 'shot_shard', x: s.x, y: s.y, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, dmg: 12, life: .5 }); }
        if (s.pierce) { s.pierce--; continue; } s.done = true; break;
      }
    }
    for (const s of G.shots) if (s.done && s.kind === 'fist') G.fistsOut--; G.shots = G.shots.filter(s => !s.done);
  }
  function stepBullets(dt0) {
    const p = G.p, alive = G.state !== 'dead', L = sup('slow'), base = (L ? [1, .74, .64, .55][L] : 1) * (G.slowT > 0 ? .55 : 1), hs = G.st.hitScale, add2 = []; G.slow = base; const gr = G.st.grazeR, field = p.field * p.field;
    for (const b of G.bullets) {
      if (b.dead) continue; let dt = dt0 * base; const dx = b.x - p.x, dy = b.y - p.y, d2 = dx * dx + dy * dy; if (field && d2 < field && !b.dw) dt *= .58;
      b.t += dt;
      if (b.special) {
        if (b.stop !== undefined) { if (b.t > b.stop && !b.fired) { if (b.t > b.stop + b.hold) { b.fired = true; b.ang = aimP(b.x, b.y) + (R() - .5) * .25; b.v = b.reaim; } else { b.v *= .86; } b.vx = Math.cos(b.ang) * b.v; b.vy = Math.sin(b.ang) * b.v; b.rot = b.ang + DOWN; } }
        if (b.w || b.ac) { if (b.t < 4) b.ang += b.w * dt; if (b.ac) b.v = Math.min(b.max || 400, b.v + b.ac * dt); b.vx = Math.cos(b.ang) * b.v; b.vy = Math.sin(b.ang) * b.v; b.rot = b.ang + DOWN; }
        if (b.life && b.t > b.life) { b.dead = true; continue; }
        if (b.boom && b.t > b.boom.t) { b.dead = true; const o = b.boom, g = R(); for (let i = 0; i < o.n; i++) add2.push([b.x, b.y, g + i / o.n * TAU, o.v, o.type, o.color]); boom(b.x, b.y, 0); continue; }
      }
      if (b.spin) b.rot += 4 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (!b.life && (b.x < -40 || b.x > W + 40 || b.y > H + 30 || b.y < -140)) { b.dead = true; continue; }
      if (!alive) continue; const hr = b.r * .68 * hs + 3; if (d2 < hr * hr) { if (p.dashT > 0) perfect(); else if (p.inv <= 0 && !(p.pend > 0)) { b.dead = true; hurtPlayer(); if (p.pend > 0) p.wall = !!b.dw; } continue; }
      const g = b.r + gr; if (!b.grazed && d2 < g * g && p.inv < 1.2) {
        b.grazed = true; G.grazes++; p.meter += G.st.graze / 42; chain(1); G.score += 10; if (G.mods.live) shock(b.x, b.y); sfx('graze'); spark(b.x, b.y, 1, '#ffffff', 60, 3);
        const E = sup('eater'); if (E && !b.dw && R() < .4 + E * .2) { b.dead = true; add({ spr: 'shot_shard', kind: 'home', x: b.x, y: b.y, vx: 0, vy: -200, dmg: 11 * power(), r: 6, turn: 8, v: 520, life: 3 }); }
        if (p.meter >= 1) { p.meter = 0; if (p.bombs < G.st.bombs + 1) { p.bombs++; note(p.x, p.y - 40, 'Bomb ready', '#ffb52e'); sfx('super'); } else if (!G.proto) { G.bolts += 10 * boltPay(); note(p.x, p.y - 40, 'Bolts', '#ffc83d'); } }
      }
    }
    G.bullets = G.bullets.filter(b => !b.dead); for (const a of add2) shot(...a);
  }
  function stepLasers(dt) {
    const p = G.p; for (const l of G.lasers) {
      const d = dt * (l.pace || 1); l.t += d; if (l.e && l.e.gone) { l.done = true; continue; } if (l.e) { if (l.on) { const q = RIG.point(l.e, l.on, G.t); l.x = q[0]; l.y = q[1]; if (l.aim) l.ang = q[2] + l.aim; } else { l.x = l.e.x + l.off[0]; l.y = l.e.y + l.off[1]; } } const on = l.t > l.warn; if (on) { l.ang += l.rot * d; if (!l.rung && l.life > 0) { l.rung = true; sfx('laser'); } } if (l.t > l.warn + l.life) { l.done = true; continue; }
      const c = Math.cos(l.ang), s = Math.sin(l.ang); l.x1 = l.x + c * l.from; l.y1 = l.y + s * l.from; l.x2 = l.x + c * l.len; l.y2 = l.y + s * l.len; if (!on || p.inv > 0) continue;
      const dx = p.x - l.x1, dy = p.y - l.y1; if (dx * c + dy * s > 0 && Math.abs(dx * s - dy * c) < l.w * .42 * G.st.hitScale + 3) hurtPlayer();
    }
    G.lasers = G.lasers.filter(l => !l.done);
  }
  // Marked ground: warns, then hurts for a moment. Marks and lasers run on the clock of the enemy that made them, so limbs land on time at any difficulty.
  function stepMarks(dt) {
    const p = G.p; for (const m of G.marks) {
      m.t += dt * m.pace; if (m.on) { if (m.on.gone) { m.done = true; continue; } m.x = m.on.x + (m.dx || 0); m.y = m.on.y + (m.dy || 0); } if (m.t < m.wait) continue;
      if (!m.rung) { m.rung = true; const pts = m.shape === 'lane' ? [.2, .5, .8].map(k => [lerp(m.x1, m.x2, k), lerp(m.y1, m.y2, k)]) : m.shape === 'cone' ? [.4, .8].map(k => [m.x + Math.cos(m.ang) * m.r * k, m.y + Math.sin(m.ang) * m.r * k]) : [[m.x, m.y]]; if (m.fx !== 'none') for (const [x, y] of pts) { if (m.fx === 'boom') boom(x, y, 1); else { boom(x, y, 0); spark(x, y, 8, '#d8c8a8', 170, 5); } } if (m.fx !== 'none') { G.shake = Math.max(G.shake, 6); sfx('slam'); } if (m.then) m.then(m); }
      if (m.t > m.wait + m.hit) { m.done = true; continue; } if (p.inv > 0 || m.harmless) continue; let on = false; const dx = p.x - m.x, dy = p.y - m.y;
      if (m.shape === 'circle') on = Math.hypot(dx, dy) < m.r * .92; else if (m.shape === 'cone') { let a = Math.atan2(dy, dx) - m.ang; while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; on = Math.abs(a) < m.spread * .47 && Math.hypot(dx, dy) < m.r * .96; } else { const ax = m.x2 - m.x1, ay = m.y2 - m.y1, l = Math.hypot(ax, ay) || 1, u = ((p.x - m.x1) * ax + (p.y - m.y1) * ay) / l; on = u > 0 && u < l && Math.abs((p.x - m.x1) * ay - (p.y - m.y1) * ax) / l < m.w * .46; }
      if (on) hurtPlayer();
    } G.marks = G.marks.filter(m => !m.done);
  }
  // Live wire: an arc from a near miss to the closest enemy
  function shock(x, y) { let t = null, m = 300 * 300; for (const e of G.foes) if (e.alive && onScreen(e)) { const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < m) { m = d; t = e; } } if (!t) return; const pts = []; for (let i = 0; i <= 6; i++) pts.push(lerp(x, t.x, i / 6) + (i % 6 ? (R() - .5) * 22 : 0), lerp(y, t.y, i / 6) + (i % 6 ? (R() - .5) * 22 : 0)); G.arcs.push({ pts, color: '#8ff3ff', t: 0 }); hurtFoe(t, 9 * power(), t.x, t.y, true); }
  function stepItems(dt, alive) {
    if (G.slowT > 0) G.slowT -= dt; const p = G.p, calmSky = !G.boss && !G.foes.some(f => f.alive && !f.gone), mag = G.st.magnet * (S.bot.includes('magnus') ? 1.6 + lv('magnus') * .4 : 1), all = G.bossDown || p.y < 170 || calmSky || G.mods.tractor;
    for (const i of G.items) {
      i.t += dt; const dx = p.x - i.x, dy = p.y - i.y, d = Math.hypot(dx, dy) || 1;
      if (i.kind === 'super' || i.kind === 'mod') { i.y += i.vy * dt; if (i.y > H - 60) i.vy = -30; if (i.y < 90) i.vy = 48; if (i.t > 22) i.done = true; if (alive && d < i.r + 16 && i.t > .5) { i.done = true; for (const o of G.items) if (o.pair === i.pair) o.done = true; if (i.kind === 'mod') { G.mods[i.id] = 1; if (i.id === 'twin') p.dashes++; const q = MODS[i.id]; banner(q.name, q.d, 2); ring(i.x, i.y, 120, '#8ff3ff'); wipe(p.x, p.y, 120); p.inv = Math.max(p.inv, 1); sfx('super'); G.supChanged = true; continue; } const n = G.supers[i.id] = Math.min(3, sup(i.id) + 1), q = SUPERS[i.id]; banner(q.name + (n > 1 ? ' ' + 'I'.repeat(n) : ''), q.d, 2); ring(i.x, i.y, 120, '#ffd23f'); wipe(p.x, p.y, 120); p.inv = Math.max(p.inv, 1); sfx('super'); G.supChanged = true; } continue; }
      if (alive && i.t > .45 && (all || d < mag || i.pull)) { i.pull = true; const v = 330 + i.t * 260; i.vx = dx / d * v; i.vy = dy / d * v; } else { i.vx *= .97; i.vy = Math.min(95, i.vy + 260 * dt); } i.x += i.vx * dt; i.y += i.vy * dt; if (i.kind !== 'bolt') i.x = clamp(i.x, 14, W - 14);
      if (alive && d < 20 + i.r * .3) { i.done = true; if (i.kind === 'bolt') { G.bolts += i.v; sfx('bolt'); } else if (i.kind === 'pixel') { G.pixels++; const have = G.held + G.pixels; if (G.need && !G.ready && have >= G.need) { G.ready = true; note(p.x, p.y - 58, 'Upgrade ready', '#ff9ad5'); sfx('tier'); } else note(i.x, i.y - 10, G.need && !G.ready ? `+1 pixel  ${have}/${G.need}` : '+1 pixel', '#ff9ad5'); sfx('pixel'); } else { if (p.hull < G.st.hull) { p.hull++; note(p.x, p.y - 40, '+1 hull', '#6dff9e'); } else G.bolts += 15 * boltPay(); sfx('pixel'); } }
      if (i.y > H + 30) { if (i.kind === 'pixel' || i.kind === 'repair') { i.y = H - 40; i.pull = true; } else i.done = true; }
    }
    G.items = G.items.filter(i => !i.done);
  }
  function stepExtras(dt) {
    for (const d of G.debris) { if (d.delay > 0) { d.delay -= dt; if (d.delay <= 0) { boom(d.x, d.y, 0); spark(d.x, d.y, 5, '#ffb52e', 160, 4); } continue; } d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += (d.root ? 0 : 60) * dt; d.r += d.vr * dt; if (d.t > d.life) { d.done = true; boom(d.x, d.y, d.big ? 2 : 0); if (d.big) { spark(d.x, d.y, 30, '#ffffff', 330, 6); ring(d.x, d.y, 260, '#ffffff'); G.shake = Math.max(G.shake, 14); sfx('boom2'); } } }
    G.debris = G.debris.filter(d => !d.done);
    for (const h of G.holes) { h.t += dt; h.y -= 55 * dt; if (h.y < 150) h.y = 150; for (const b of G.bullets) { if (b.dw) continue; const dx = h.x - b.x, dy = h.y - b.y, d = Math.hypot(dx, dy); if (d < h.r) b.dead = true; else if (d < h.r * 5) { b.x += dx / d * 170 * dt; b.y += dy / d * 170 * dt; } } for (const e of G.foes) if (e.alive && touches(e, h.x, h.y, h.r * 1.5)) { hurtFoe(e, 95 * power() * dt, h.x, h.y, true); if (!e.boss && !e.mini) { e.x += (h.x - e.x) * dt * 2; e.y += (h.y - e.y) * dt * 2; } } if (h.t > h.life) { h.done = true; blast(h.x, h.y, 90, 45 * power(), 1, true); sfx('boom1'); } }
    G.holes = G.holes.filter(h => !h.done);
    if (G.kaiju) { for (const k of G.kaiju) { k.t += dt; if (k.e.alive) { k.x = k.e.x; k.y = k.e.y; } if (k.t > .5 && !k.hit) { k.hit = true; blast(k.x, k.y, 95, k.d, 2, true); G.shake = 12; sfx('boom2'); } } G.kaiju = G.kaiju.filter(k => k.t < .75); }
    if (G.strikes) { for (const k of G.strikes) k.t += dt; G.strikes = G.strikes.filter(k => k.t < .22); }
    for (const b of G.booms) b.t += dt; for (const r of G.rings) r.t += dt; for (const a of G.arcs) a.t += dt; for (const n of G.notes) { n.t += dt; n.y -= 26 * dt; } for (const s of G.sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= .95; s.vy *= .95; s.rot += 6 * dt; }
    G.booms = G.booms.filter(b => b.t < [.42, .6, 1.1][b.size]); G.rings = G.rings.filter(r => r.t < .45); G.arcs = G.arcs.filter(a => a.t < .09); G.notes = G.notes.filter(n => n.t < 1.1); G.sparks = G.sparks.filter(s => s.t < s.life);
  }
}
