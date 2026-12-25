// Headless balance test: a bot plays the whole game from the empty first save, spending bolts and pixels between flights.
// node tools/sim.js [campaign] [runs] [weak|average|good|all] [difficulty 0|1|2] [rounds 0..3 of Overclocked]
// node tools/sim.js boss [skill] [rank]      every boss with a bought loadout: length, hits per phase
// node tools/sim.js dodge [rank]             every boss phase against a perfect dodger that cannot die: hits nobody could avoid
// node tools/sim.js guns                     every weapon, helper and super weapon: damage and damage per bolt spent
// The bot dodges far better than a person: compare numbers before and after a change, do not read them as what a player will feel.
const fs = require('fs'), vm = require('vm'), path = require('path'), root = path.join(__dirname, '..');
let seed = 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const M = Object.create(Math); M.random = rnd;
const ctx = { console, Math: M, window: {}, document: {}, W: 480, H: 720 }; vm.createContext(ctx);
vm.runInContext([...fs.readFileSync(`${root}/index.html`, 'utf8').matchAll(/js\/(\w+)\.js/g)].map(m => m[1]).filter(n => !/^(draw|gl|world3|era\d|audio|view|upgrade|buildui|menu|lab|main)$/.test(n)).map(f => fs.readFileSync(`${root}/js/${f}.js`, 'utf8')).join('\n') + ';this.X={Game,ITEMS,priceOf,capOf,freshSave,LEVELS,CHANNELS,SUPERS,MODS,BOSSES,ERA_COST,TOP,Unlock,Build}', ctx);
const { Game, ITEMS, priceOf, capOf, freshSave, LEVELS, SUPERS, BOSSES, ERA_COST, TOP, Unlock, Build } = ctx.X; Game.silent = true;

// How three kinds of player differ: how often they look, how far, how many bullets they never notice, how far ahead they read, how often they slip.
const PLAYERS = {
  weak: { every: 14, sight: 90, miss: .5, look: [.08, .18], slip: .3, marks: .45, dash: 0, bomb: .25, dirs: 8 },
  average: { every: 9, sight: 125, miss: .22, look: [.05, .12, .22, .32], slip: .14, marks: .25, dash: .3, bomb: .6, dirs: 8 },
  good: { every: 4, sight: 175, miss: .04, look: [.05, .12, .2, .3, .42, .55], slip: .04, marks: 0, dash: .9, bomb: 1, dirs: 8 },
  perfect: { every: 1, sight: 260, miss: 0, look: [.03, .07, .12, .18, .26, .36, .5, .65], slip: 0, marks: 0, dash: 0, bomb: 0, dirs: 16 }
};
function think(G, P) {
  const p = G.p; let tx = 240, ty = 590, best = null;
  for (const e of G.foes) if (e.y > 0 && e.y < 470 && e.delay <= 0 && (!best || (e.boss ? 1 : 0) > (best.boss ? 1 : 0) || (!best.boss && Math.abs(e.x - p.x) < Math.abs(best.x - p.x)))) best = e;
  if (best) { tx = best.x; if (['tesla', 'scatter', 'saw'].includes(G.main)) ty = Math.max(300, Math.min(600, best.y + 210)); }
  for (const i of G.items) if ((i.kind === 'super' || i.kind === 'mod' || i.kind === 'pixel' || (i.kind === 'repair' && p.hull < G.st.hull)) && i.y < 660) { tx = i.x; ty = Math.max(200, i.y); break; }
  let bs = 1e9, danger = 0, out = { ax: 0, ay: 0, focus: false };
  const near = G.bullets.filter(b => Math.abs(b.x - p.x) < P.sight && Math.abs(b.y - p.y) < P.sight && (b.unseen ?? (b.unseen = rnd() < P.miss)) === false), marks = G.marks.filter(m => m.t > P.marks * m.pace);
  for (const f of [0, 1]) for (let a = 0; a <= P.dirs; a++) {
    const still = a === P.dirs, ax = still ? 0 : Math.cos(a * 2 * Math.PI / P.dirs), ay = still ? 0 : Math.sin(a * 2 * Math.PI / P.dirs), sp = G.st.speed * (f ? .45 : 1); if (still && f) continue; let s = 0;
    for (const T of P.look) {
      const x = Math.min(446, Math.max(34, p.x + ax * sp * T)), y = Math.min(682, Math.max(40, p.y + ay * sp * T)), w = 1 - T * .8;
      for (const b of near) { const k = G.slow || 1, d = Math.hypot(b.x + b.vx * T * k - x, b.y + b.vy * T * k - y) - b.r * .68 - 3; if (d < 12) s += (12 - d) * 9 * w; if (d < 1) s += 900 * w; }
      for (const e of G.foes) if (e.delay <= 0 && !e.D.ground && Math.hypot(e.x + (e.vx || 0) * T - x, e.y + (e.vy2 || 0) * T - y) < e.r + 22) s += 500 * w;
      for (const m of marks) { const left = m.wait - m.t - T * m.pace; if (left > .35 || left < -m.hit) continue; const dx = x - m.x, dy = y - m.y; let inside; if (m.shape === 'circle') inside = Math.hypot(dx, dy) < m.r + 8; else if (m.shape === 'cone') inside = Math.hypot(dx, dy) < m.r + 10 && Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - m.ang), Math.cos(Math.atan2(dy, dx) - m.ang))) < m.spread / 2 + .1; else { const ux = m.x2 - m.x1, uy = m.y2 - m.y1, l = Math.hypot(ux, uy) || 1; inside = Math.abs((x - m.x1) * uy - (y - m.y1) * ux) / l < m.w / 2 + 8; } if (inside) s += 500 * w; }
      for (const m of marks) { const left = m.wait - m.t; if (left > 1.2 || left < 0) continue; if (m.shape === 'circle' && Math.hypot(x - m.x, y - m.y) < m.r + 8) s += 25; else if (m.shape === 'lane') { const ux = m.x2 - m.x1, uy = m.y2 - m.y1, l = Math.hypot(ux, uy) || 1; if (Math.abs((x - m.x1) * uy - (y - m.y1) * ux) / l < m.w / 2 + 8) s += 25; } else if (m.shape === 'cone' && Math.hypot(x - m.x, y - m.y) < m.r + 10 && Math.abs(Math.atan2(Math.sin(Math.atan2(y - m.y, x - m.x) - m.ang), Math.cos(Math.atan2(y - m.y, x - m.x) - m.ang))) < m.spread / 2) s += 25; }
      for (const l of G.lasers) { if (l.t + T < l.warn - .1) { if (l.warn - l.t > .9) continue; } const on = l.t > l.warn, ang = l.ang + (on ? l.rot * T : 0), c = Math.cos(ang), q = Math.sin(ang), dx = x - l.x, dy = y - l.y; if (dx * c + dy * q > 0 && Math.abs(dx * q - dy * c) < l.w * .42 + 14) s += (l.t + T >= l.warn ? 600 : 40) * w; }
    }
    const x = p.x + ax * sp * .25, y = p.y + ay * sp * .25, total = s + Math.hypot(x - tx, (y - ty) * .8) * .1; if (total < bs) { bs = total; danger = s; out = { ax, ay, focus: !!f }; }
  }
  if (rnd() < P.slip) { const q = rnd() * 9 | 0; out.ax = q < 8 ? Math.cos(q * .785) : 0; out.ay = q < 8 ? Math.sin(q * .785) : 0; }
  if (danger > 600) { if (p.dashes > 0 && rnd() < P.dash) out.dash = true; else if (p.inv <= 0 && p.hull <= 3 && rnd() < P.bomb * .5) out.bomb = true; }
  return out;
}
// one flight. Returns the game state and what happened.
function flight(G, P, { max = 420, each } = {}) {
  let inp = { ax: 0, ay: 0 }, n = 0, bossAt = 0, bossEnd = 0, bossHits = 0, hull0 = 0;
  while (G.state !== 'clear' && !(G.state === 'dead' && G.stateT > 1) && n++ < 60 * max) {
    if (n % P.every === 0) inp = think(G, P); else inp.bomb = inp.dash = false;
    Game.step(inp); if (G.boss && !bossAt) { bossAt = G.t; hull0 = G.hits; } if (G.bossDown && !bossEnd) bossEnd = G.t; if (each) each(G, n);
  }
  return { bossAt, bossLen: bossAt ? (bossEnd || G.t) - bossAt : 0, bossHits: bossAt ? G.hits - hull0 : 0, stuck: n > 60 * max };
}

// ---------- spending ----------
// bolts: the cheapest thing on the list of what this player likes; once that list is full, the cheapest of everything
const LIKES = ['gatling', 'core', 'hull', 'missiles', 'coolant', 'shield', 'shieldmis', 'buzz', 'patch', 'bomb', 'thruster'];
function shop(S) {
  for (;;) {
    const open = id => (S.lv[id] || 0) < capOf(id) && Unlock.has(ITEMS[id].kind, S), best = l => l.filter(open).sort((a, b) => priceOf(S, a) - priceOf(S, b))[0];
    const id = best(LIKES) || best(Object.keys(ITEMS)); if (!id || priceOf(S, id) > S.bolts) return;
    S.bolts -= priceOf(S, id); const first = !S.lv[id]; S.lv[id] = (S.lv[id] || 0) + 1; const k = ITEMS[id].kind;
    if (first && k === 'main' && LIKES.includes(id)) S.main = id; if (first && k === 'side' && S.side.length < Game.stats(S).sides) S.side.push(id); if (first && k === 'bot' && S.bot.length < 2) S.bot.push(id);
  }
}
// pixels: the whole game one era at a time, as the big button does (with its bolts)
function eras(S) {
  if (Unlock.owed(S)) for (const c in S.era) S.era[c] = 1;
  for (;;) { const n = Math.min(...Object.values(S.era)) + 1; if (n > TOP) return; const cost = Object.values(S.era).filter(v => v < n).length * ERA_COST[n]; if (S.pixels < cost) return; S.pixels -= cost; S.bolts += 400 * n; for (const c in S.era) S.era[c] = S.show[c] = Math.max(S.era[c], n); }
}
const floor = S => Math.min(...Object.values(S.era));
const affordable = S => Object.keys(ITEMS).filter(id => (S.lv[id] || 0) < capOf(id) && Unlock.has(ITEMS[id].kind, S)).length;

// ---------- a whole save, as main.js keeps it ----------
function campaign(name, diff, rounds, s0) {
  seed = s0; const P = PLAYERS[name], S = freshSave(); S.opt.diff = diff; const rows = []; let flights = 0, time = 0;
  while (!S.built && flights < 25) {
    const G = Game.start(0, S); const r = flight(G, P, { max: 200 }); flights++; time += G.t; const win = G.state === 'clear';
    if (!win && Build.left(S).length) G.pixels = Math.max(3, G.pixels); S.pixels += G.pixels; const boss = win && G.bossDown; if (boss) { S.cleared = 1; S.bolts += G.bonus; S.pixels = Math.max(S.pixels, Build.left(S).length); }
    rows.push({ rank: 0, li: 0, proto: 1, win, boss, t: G.t, boss_t: r.bossLen, hits: G.hits, px: G.pixels, stuck: r.stuck });
    // one part per pixel; the boss last, once half the others are in
    for (const k of Object.keys(Build.PARTS).sort((a, b) => (a === 'boss') - (b === 'boss') || rnd() - .5)) Build.add(k, S); Build.done(S);
  }
  eras(S); shop(S);
  for (let rank = 0; rank <= rounds; rank++) for (let li = rank ? 0 : 1; li < 10; li++) {
    S.rank = rank; let tries = 0;
    for (;;) {
      const bolts0 = S.bolts, G = Game.start(li, S); G.main = S.main; const r = flight(G, P); tries++; flights++; time += G.t;
      const win = G.state === 'clear', got = Math.round(win ? G.bolts + G.bonus : G.bolts * G.st.keep), era0 = floor(S); S.bolts += got; S.pixels += G.pixels;
      if (win) { S.cleared = Math.max(S.cleared, li + 1); S.best[li + ':' + rank] = { grade: Game.grade(G) }; } else S.stage = Math.max(S.stage, Math.min(Unlock.LAST, S.cleared + 1));
      eras(S); const couldBuy = affordable(S), before = JSON.stringify(S.lv); shop(S);
      rows.push({ rank, li, tries, win, t: G.t, boss_t: r.bossLen, reached: !!r.bossAt, bossHits: r.bossHits, hits: G.hits, hp: G.st.hull + G.st.shieldMax, bombs: G.bombsUsed, got, px: G.pixels, era0, era: floor(S), bought: Object.entries(S.lv).reduce((a, [k, v]) => a + v - (JSON.parse(before)[k] || 0), 0), bank: S.bolts, pxBank: S.pixels, left: couldBuy, stuck: r.stuck });
      if (win) break; if (tries >= 30) return { S, rows, flights, time, gaveUp: [rank, li] };
    }
  }
  return { S, rows, flights, time };
}
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, f0 = v => Math.round(v), f1 = v => v.toFixed(1);
const pad = (l, w = 7) => l.map(v => String(v).padStart(w)).join('');
function report(name, diff, rounds, runs) {
  const all = []; for (let i = 0; i < runs; i++) all.push(campaign(name, diff, rounds, 1000 + i * 77 + diff));
  console.log(`\n== ${name} player, ${['Relaxed', 'Normal', 'Brutal'][diff]}, ${runs} runs`);
  const proto = all.map(c => c.rows.filter(r => r.proto)); console.log(`unfinished game: ${f1(mean(proto.map(p => p.length)))} flights (${proto.map(p => p.length).join(' ')}), boss fight ${f0(mean(proto.flat().filter(r => r.boss).map(r => r.boss_t)))} s`);
  console.log(pad(['rank', 'level', 'tries', 'worst', 'time', 'boss s', 'hits', 'bhits', 'hull', 'bolts', 'bought', 'bank', 'era', 'pxbank']));
  for (let rank = 0; rank <= rounds; rank++) for (let li = rank ? 0 : 1; li < 10; li++) {
    const per = all.map(c => c.rows.filter(r => !r.proto && r.rank === rank && r.li === li)).filter(l => l.length); if (!per.length) continue;
    const wins = per.flat().filter(r => r.win), flat = per.flat(), last = per.map(l => l[l.length - 1]);
    console.log(pad([rank, li + 1, f1(mean(per.map(l => l.length))), Math.max(...per.map(l => l.length)), f0(mean(wins.map(r => r.t))), f0(mean(wins.map(r => r.boss_t))), f1(mean(wins.map(r => r.hits))), f1(mean(wins.map(r => r.bossHits))), f0(mean(flat.map(r => r.hp))), f0(mean(per.map(l => l.reduce((a, r) => a + r.got, 0)))), f1(mean(per.map(l => l.reduce((a, r) => a + r.bought, 0)))), f0(mean(last.map(r => r.bank))), f1(mean(last.map(r => r.era))), f0(mean(last.map(r => r.pxBank)))]) + (flat.some(r => r.stuck) ? '  STUCK' : ''));
  }
  console.log(`flights ${all.map(c => c.flights).join(' ')}; hours in the air ${all.map(c => f1(c.time / 3600)).join(' ')}; gave up ${all.map(c => c.gaveUp ? c.gaveUp.join(':') : '-').join(' ')}`);
  // how many flights each era took
  const per = []; for (const c of all) { let n = c.rows.filter(r => r.proto).length, at = 1, e = 1; const l = []; for (const r of c.rows.filter(r => !r.proto)) { n++; while (e < r.era) { e++; l.push(n - at); at = n; } } l.forEach((v, i) => (per[i] = per[i] || []).push(v)); }
  console.log('flights per era (from 2 up): ' + per.map(l => f1(mean(l))).join(' '));
}

// ---------- bosses with a loadout a player would have on arrival ----------
function loadout(li, rank = 0) {
  const S = freshSave(); Unlock.all(S); const q = rank ? 5 : Math.min(5, Math.max(1, Math.round(li * .6))), e = rank ? TOP : Math.min(TOP, li + 1); for (const c in S.era) S.era[c] = e; S.rank = rank;
  S.main = 'gatling'; S.lv = { pea: 1, gatling: q, core: Math.max(0, q - 1), hull: Math.min(4, q - 1), coolant: Math.max(0, q - 2), missiles: Math.max(1, q - 1), shield: Math.max(0, q - 2), shieldmis: Math.max(0, q - 2), buzz: Math.max(0, q - 2), patch: Math.max(0, q - 2) };
  S.side = ['missiles', 'shieldmis'].filter(i => S.lv[i]); S.bot = ['buzz', 'patch'].filter(i => S.lv[i]); S.cleared = li; return S;
}
function bosses(name, rank, runs = 3, diff = 1) {
  console.log(`bosses against a ${name} player, rank ${rank}: seconds, hits per phase (of ${runs} runs), win rate`);
  for (let li = 0; li < 10; li++) {
    const n = BOSSES[LEVELS[li].boss].phases.length, hits = Array(n).fill(0), time = Array(n).fill(0); let wins = 0, len = 0, away = 0, shots = 0;
    for (let k = 0; k < runs; k++) {
      seed = 31 * li + k + 5; const S = loadout(li, rank); S.opt.diff = diff; const G = Game.start(li, S, { boss: true }); let last = 0;
      const r = flight(G, PLAYERS[name], { max: 400, each: (G, n) => { const b = G.boss && G.boss.list.find(e => e.alive); if (b) { time[b.phase] += 1 / 60; hits[b.phase] += G.hits - last; if (b.y < -10 || b.y > 520 || b.x < 0 || b.x > 480) away += 1 / 60; } last = G.hits; } }); wins += G.state === 'clear'; len += r.bossLen;
    }
    console.log(`L${li + 1} ${LEVELS[li].boss.padEnd(10)} ${f0(len / runs)}s won ${wins}/${runs}  phase s ${time.map(t => f0(t / runs)).join('/')}  hits ${hits.map(h => f1(h / runs)).join('/')}${away > 1 ? `  out of reach ${f1(away / runs)}s` : ''}`);
  }
}
// every phase of every boss for 40 s against a player that never slips and cannot be hurt: what still hits it
function dodge(rank, secs = 40, only) {
  Game.god = false;
  for (let li = 0; li < 10; li++) {
    if (only !== undefined && li !== only) continue;
    const B = BOSSES[LEVELS[li].boss], out = [];
    for (let ph = 0; ph < B.phases.length; ph++) {
      seed = 100 + li * 13 + ph; const S = loadout(li, rank); S.lv.shield = 0; const G = Game.start(li, S, { boss: true }); let n = 0, hits = 0, kinds = {};
      while (!G.boss && n++ < 2000) { G.p.hull = 9; Game.step({ ax: 0, ay: 0, fire: false }); }
      for (const e of G.boss.list) { e.phase = ph; if (B.eras) G.eraOverride = ph; }
      let inp = { ax: 0, ay: 0 }, last = 0; for (n = 0; n < 60 * secs; n++) { G.p.hull = 9; inp = think(G, PLAYERS.perfect); inp.fire = false; Game.step(inp); if (G.hits > last) { hits += G.hits - last; const m = G.marks.length ? 'm' : G.lasers.length ? 'l' : 'b'; kinds[m] = (kinds[m] || 0) + 1; } last = G.hits; }
      out.push(hits + (hits ? '(' + Object.entries(kinds).map(([k, v]) => k + v).join('') + ')' : ''));
    }
    console.log(`L${li + 1} ${LEVELS[li].boss.padEnd(10)} hits per phase in ${secs}s: ${out.join(' ')}`);
  }
}
// ---------- weapons: damage per second into a standing crowd, and per bolt spent ----------
function guns() {
  const cost = (id, L) => [1, 1.5, 2.6, 4.2, 6.5].slice(0, L).reduce((a, m) => a + Math.round((ITEMS[id].cost || 60) * m / 5) * 5, 0);
  // targets: one big one (a boss), and a loose group of five
  const run = (setup, group) => {
    seed = 5; const S = freshSave(); Unlock.all(S); setup(S); const L = LEVELS[1], waves = L.waves; L.waves = 'pod 0'; const G = Game.start(1, S); L.waves = waves; G.tasks = []; Game.god = true; G.main = S.main; G.st.wipe = 0;
    const make = (x, y) => { const e = { type: 'drone', model: 'drone', x, y, x0: x, r: group ? 16 : 45, hp: 1e9, max: 1e9, v: 0, move: 'none', t: 0, delay: 0, alive: true, rot: 0, hit: 0, side: 1, seed: 0, D: {}, acts: [], kick: 0, lean: 0, lx: 0, ly: 1 }; G.foes.push(e); return e; };
    const l = group ? [[170, 200], [240, 170], [310, 200], [200, 300], [280, 300]].map(p => make(...p)) : [make(240, 170)];
    for (let n = 0; n < 60 * 30; n++) Game.step({ ax: 0, ay: 0, tx: 240 + Math.sin(n / 90) * 70, ty: 380 }); Game.god = false;
    return l.reduce((a, e) => a + 1e9 - e.hp, 0) / 30;
  };
  console.log('main guns: damage per second at levels 1..5 (one target / group of five), damage per 100 bolts spent at levels 1 and 5');
  for (const id in ITEMS) if (ITEMS[id].kind === 'main') { const a = [1, 2, 3, 4, 5].map(L => [run(S => { S.main = id; S.lv[id] = L; }), run(S => { S.main = id; S.lv[id] = L; }, true)]); console.log(id.padEnd(10), a.map(([x, y]) => `${f0(x)}/${f0(y)}`).join('  '), ' per100b', f1(a[0][0] / cost(id, 1) * 100), f1(a[4][0] / cost(id, 5) * 100), 'cost', cost(id, 5)); }
  const base = group => run(S => { S.main = 'pea'; S.lv.pea = 1; }, group), b1 = base(), bg = base(true);
  console.log('side systems and helpers: damage per second added on top of the pea shooter (one / group)');
  for (const id in ITEMS) if (['side', 'bot'].includes(ITEMS[id].kind)) { const k = ITEMS[id].kind, a = [1, 3, 5].map(L => [run(S => { S[k] = [id]; S.lv[id] = L; }) - b1, run(S => { S[k] = [id]; S.lv[id] = L; }, true) - bg]); console.log(id.padEnd(10), a.map(([x, y]) => `${f0(x)}/${f0(y)}`).join('  '), ' per100b', f1(a[0][0] / cost(id, 1) * 100), f1(a[2][0] / cost(id, 5) * 100), 'cost', cost(id, 5)); }
  console.log('super weapons at level 1 and 3 on level 2 (one / group)');
  for (const id in SUPERS) { const b = [1, 3].map(L => [false, true].map(g => { const old = Game.start; Game.start = (...q) => { const G = old(...q); G.supers[id] = L; return G; }; const v = run(S => { S.main = 'pea'; }, g); Game.start = old; return v - (g ? bg : b1); })); console.log(id.padEnd(10), b.map(([x, y]) => `${f0(x)}/${f0(y)}`).join('  ')); }
}

const [mode = 'campaign', ...arg] = process.argv.slice(2);
if (mode === 'boss') bosses(arg[0] || 'average', +(arg[1] || 0), +(arg[2] || 3), +(arg[3] ?? 1));
else if (mode === 'dodge') dodge(+(arg[0] || 0), +(arg[1] || 40), arg[2] === undefined ? undefined : +arg[2]);
else if (mode === 'guns') guns();
else { const [runs = 2, who = 'all', diff = 1, rounds = 3] = mode === 'campaign' ? arg : [mode, ...arg]; for (const w of who === 'all' ? ['weak', 'average', 'good'] : [who]) report(w, +diff, +rounds, +runs); }
