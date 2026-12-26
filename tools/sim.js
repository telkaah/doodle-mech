// Headless balance test: a bot plays the whole game from the empty first save, spending bolts and pixels between flights.
// node tools/sim.js [campaign] [runs] [weak|average|good|all] [difficulty 0|1|2] [rounds 0..3 of Overclocked]
// node tools/sim.js boss [skill] [rank]      every boss with a bought loadout: length, hits per phase
// node tools/sim.js dodge [rank]             every boss phase against a perfect dodger that cannot die: hits nobody could avoid
// node tools/sim.js guns                     every weapon, helper and super weapon: damage and damage per bolt spent
// The campaign is flown by a model of a person (PLAYERS below), not by a perfect machine. It is still a model: real players will differ.
const fs = require('fs'), vm = require('vm'), path = require('path'), root = path.join(__dirname, '..');
let seed = 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const M = Object.create(Math); M.random = rnd;
const ctx = { console, Math: M, window: {}, document: {}, W: 480, H: 720 }; vm.createContext(ctx);
vm.runInContext([...fs.readFileSync(`${root}/index.html`, 'utf8').matchAll(/js\/(\w+)\.js/g)].map(m => m[1]).filter(n => !/^(draw|gl|world3|era\d|audio|view|upgrade|buildui|menu|lab|main)$/.test(n)).map(f => fs.readFileSync(`${root}/js/${f}.js`, 'utf8')).join('\n') + ';this.X={Game,ITEMS,priceOf,capOf,freshSave,LEVELS,CHANNELS,SUPERS,MODS,BOSSES,ERA_COST,ERA_BONUS,TOP,Unlock,Build}', ctx);
const { Game, ITEMS, priceOf, capOf, freshSave, LEVELS, SUPERS, MODS, BOSSES, ERA_COST, ERA_BONUS, TOP, Unlock, Build } = ctx.X; Game.silent = true;

// People, not machines. They see the world late (a new bullet, mark or beam does not exist for `lag` seconds), watch only the few most urgent
// bullets (`watch`), misjudge them more the fuller the screen is (`blur`), pick a spot every `every` frames and slide towards it with inertia,
// so they overshoot, run for pickups, and do not always remember the dash and the bomb. `perfect` is the control for "can this be dodged at all".
const PLAYERS = {
  weak: { lag: .25, every: 16, watch: 4, sight: 120, blur: 11, aim: 15, inertia: .16, look: .45, wall: .6, dash: .2, bomb: .3 },
  average: { lag: .22, every: 11, watch: 6, sight: 150, blur: 7, aim: 10, inertia: .22, look: .55, wall: .8, dash: .4, bomb: .55 },
  good: { lag: .2, every: 7, watch: 9, sight: 190, blur: 4, aim: 6, inertia: .32, look: .65, wall: .92, dash: .7, bomb: .8 },
  nodash: { lag: .22, every: 11, watch: 6, sight: 150, blur: 7, aim: 10, inertia: .22, look: .55, dash: 0, wall: 0, bomb: .55 },
  perfect: { every: 1, sight: 260, look: [.03, .07, .12, .18, .26, .36, .5, .65], dirs: 16 }
};
const gauss = () => (rnd() + rnd() + rnd() - 1.5) * 1.15;
const inCone = (m, x, y, pad) => Math.hypot(x - m.x, y - m.y) < m.r + pad && Math.abs(Math.atan2(Math.sin(Math.atan2(y - m.y, x - m.x) - m.ang), Math.cos(Math.atan2(y - m.y, x - m.x) - m.ang))) < m.spread / 2 + .1;
function inMark(m, x, y, pad) { if (m.shape === 'circle') return Math.hypot(x - m.x, y - m.y) < m.r + pad; if (m.shape === 'cone') return inCone(m, x, y, pad); const ux = m.x2 - m.x1, uy = m.y2 - m.y1, l = Math.hypot(ux, uy) || 1; return Math.abs((x - m.x1) * uy - (y - m.y1) * ux) / l < m.w / 2 + pad; }
// one frame of a person: returns the input
function human(G, P, H) {
  const p = G.p, seen = o => (o.at ?? (o.at = G.t)) <= G.t - P.lag;
  for (const b of G.bullets) seen(b); for (const m of G.marks) seen(m); for (const l of G.lasers) seen(l);
  if (H.n++ % P.every === 0) {
    const vis = []; let crowd = 0;
    for (const b of G.bullets) { if (!seen(b) || b.dw) continue; const dx = b.x - p.x, dy = b.y - p.y; if (Math.abs(dx) > P.sight || Math.abs(dy) > P.sight * 1.3) continue; crowd++; const v2 = b.vx * b.vx + b.vy * b.vy || 1, t = Math.max(0, -(dx * b.vx + dy * b.vy) / v2), miss = Math.hypot(dx + b.vx * t, dy + b.vy * t); vis.push([Math.min(t, 2) * 220 + miss + Math.hypot(dx, dy) * .3, b]); }
    vis.sort((a, b) => a[0] - b[0]); const blur = P.blur * (1 + Math.max(0, crowd - P.watch) / 14), near = vis.slice(0, P.watch).map(([, b]) => ({ x: b.x + gauss() * blur, y: b.y + gauss() * blur, vx: b.vx, vy: b.vy, r: b.r }));
    const marks = G.marks.filter(seen), lasers = G.lasers.filter(seen), foes = G.foes.filter(e => e.delay <= 0 && !e.D.ground && e.y > -20);
    // where they would like to be: under the thing they are shooting, or at whatever shines
    let gx = 240, gy = 590, best = null; for (const e of G.foes) if (e.y > 0 && e.y < 470 && e.delay <= 0 && (!best || (e.boss ? 1 : 0) > (best.boss ? 1 : 0) || (!best.boss && Math.abs(e.x - p.x) < Math.abs(best.x - p.x)))) best = e;
    if (best) { gx = best.x; if (['tesla', 'scatter', 'saw'].includes(G.main)) gy = Math.max(330, Math.min(600, best.y + 210)); }
    let want = 0, bd = 1e9; for (const i of G.items) { if (i.y > 670 || i.y < 120 || (i.kind === 'repair' && p.hull >= G.st.hull)) continue; const rank = i.kind === 'bolt' ? 1 : 2, d = Math.hypot(i.x - p.x, i.y - p.y); if (i.kind === 'bolt' && d > 190) continue; if (rank > want || (rank === want && d < bd)) { want = rank; bd = d; gx = i.x; gy = Math.max(230, i.y); } }
    const sp = G.st.speed, pull = want === 2 ? .3 : .1; let bs = 1e9, tx = p.x, ty = p.y;
    const cand = [[p.x, p.y], [gx, gy], [(p.x + gx) / 2, (p.y + gy) / 2]]; for (let a = 0; a < 8; a++) for (const d of [34, 95]) cand.push([p.x + Math.cos(a * Math.PI / 4) * d, p.y + Math.sin(a * Math.PI / 4) * d]);
    for (let [cx, cy] of cand) {
      cx = Math.min(446, Math.max(34, cx)); cy = Math.min(682, Math.max(120, cy)); const dx = cx - p.x, dy = cy - p.y, d = Math.hypot(dx, dy) || 1; let s = 0;
      for (let T = .08; T <= P.look; T += .09) {
        const k = Math.min(1, sp * T / d), x = p.x + dx * k, y = p.y + dy * k, w = 1.1 - T;
        for (const b of near) { const g = Math.hypot(b.x + b.vx * T - x, b.y + b.vy * T - y) - b.r * .68 - 3; if (g < 14) s += (14 - g) * 7 * w; if (g < 2) s += 500 * w; }
        for (const e of foes) if (Math.hypot(e.x + (e.vx || 0) * T - x, e.y + (e.vy2 || 0) * T - y) < e.r + 24) s += 400 * w;
        for (const m of marks) { const left = m.wait - m.t - T * m.pace; if (left < .3 && left > -m.hit && inMark(m, x, y, 10)) s += 450 * w; }
        for (const l of lasers) { const left = l.warn - l.t - T; if (left > .35) continue; const c = Math.cos(l.ang + (left < 0 ? l.rot * T : 0)), q = Math.sin(l.ang + (left < 0 ? l.rot * T : 0)), ex = x - l.x, ey = y - l.y; if (ex * c + ey * q > 0 && Math.abs(ex * q - ey * c) < l.w * .42 + 14) s += 500 * w; }
      }
      for (const m of marks) if (m.wait > m.t && inMark(m, cx, cy, 10)) s += 60;
      for (const l of lasers) { const ex = cx - l.x, ey = cy - l.y, c = Math.cos(l.ang), q = Math.sin(l.ang); if (ex * c + ey * q > 0 && Math.abs(ex * q - ey * c) < l.w * .42 + 16) s += 60; }
      s += Math.hypot(cx - gx, (cy - gy) * .8) * pull; if (s < bs) { bs = s; tx = cx; ty = cy; }
    }
    H.tx = tx + gauss() * P.aim; H.ty = ty + gauss() * P.aim;
  }
  const dx = H.tx - p.x, dy = H.ty - p.y, d = Math.hypot(dx, dy), k = d < 6 ? 0 : Math.min(1, d / 30) / d;
  H.ax += (dx * k - H.ax) * P.inertia; H.ay += (dy * k - H.ay) * P.inertia;
  const out = { ax: H.ax, ay: H.ay, focus: false };
  // a dash wall: it is announced, so who remembers the dash meets it head on. Whether they do is decided once per wall; the timing is a little off.
  for (const b of G.bullets) { if (!b.dw || !seen(b)) continue; const tti = arrives(p, b); if (tti > .11 + H.jit) continue;
    const key = Math.round((G.t - b.t) * 10); if (H.wall !== key) { H.wall = key; H.use = rnd() < P.wall; H.jit = gauss() * .04; }
    if (H.use && p.dashes > 0 && p.inv <= 0) { const v = Math.hypot(b.vx, b.vy); out.ax = -b.vx / v; out.ay = -b.vy / v; out.dash = true; } break; }
  // about to be hit: whether they think of the dash or the bomb is decided once per scare
  if ((G.t > H.calm || H.calm === undefined) && p.inv <= 0) for (const b of G.bullets) { if (!seen(b)) continue; const ex = b.x - p.x, ey = b.y - p.y; if (Math.abs(ex) > 60 || Math.abs(ey) > 60 || Math.hypot(ex + b.vx * .12, ey + b.vy * .12) > b.r * .68 + 8) continue; H.calm = G.t + .7; const low = p.hull + p.shield <= 2; if (p.dashes > 0 && rnd() < P.dash) out.dash = true; else if (rnd() < P.bomb * (low ? 1 : .25)) out.bomb = true; break; }
  return out;
}
// seconds until a bullet that is heading this way arrives, 9 if it misses
function arrives(p, b) { const dx = b.x - p.x, dy = b.y - p.y, v2 = b.vx * b.vx + b.vy * b.vy || 1, t = -(dx * b.vx + dy * b.vy) / v2; return t < -.02 || Math.hypot(dx + b.vx * t, dy + b.vy * t) > b.r + 9 ? 9 : t; }
// the machine: sees everything at once and moves without delay (only for `dodge`)
function think(G, P) {
  const p = G.p; let bs = 1e9, out = { ax: 0, ay: 0, focus: false };
  const near = G.bullets.filter(b => !b.dw && Math.abs(b.x - p.x) < P.sight && Math.abs(b.y - p.y) < P.sight);
  for (const f of [0, 1]) for (let a = 0; a <= P.dirs; a++) {
    const still = a === P.dirs, ax = still ? 0 : Math.cos(a * 2 * Math.PI / P.dirs), ay = still ? 0 : Math.sin(a * 2 * Math.PI / P.dirs), sp = G.st.speed * (f ? .45 : 1); if (still && f) continue; let s = 0;
    for (const T of P.look) {
      const x = Math.min(446, Math.max(34, p.x + ax * sp * T)), y = Math.min(682, Math.max(40, p.y + ay * sp * T)), w = 1 - T * .8;
      for (const b of near) { const k = G.slow || 1, d = Math.hypot(b.x + b.vx * T * k - x, b.y + b.vy * T * k - y) - b.r * .68 - 3; if (d < 12) s += (12 - d) * 9 * w; if (d < 1) s += 900 * w; }
      for (const e of G.foes) if (e.delay <= 0 && !e.D.ground && Math.hypot(e.x + (e.vx || 0) * T - x, e.y + (e.vy2 || 0) * T - y) < e.r + 22) s += 500 * w;
      for (const m of G.marks) { const left = m.wait - m.t - T * m.pace; if (left < .35 && left > -m.hit && inMark(m, x, y, 9)) s += 500 * w; else if (m.wait - m.t < 1.2 && m.wait > m.t && inMark(m, x, y, 9)) s += 4; }
      for (const l of G.lasers) { if (l.t + T < l.warn - .1 && l.warn - l.t > .9) continue; const on = l.t > l.warn, ang = l.ang + (on ? l.rot * T : 0), c = Math.cos(ang), q = Math.sin(ang), dx = x - l.x, dy = y - l.y; if (dx * c + dy * q > 0 && Math.abs(dx * q - dy * c) < l.w * .42 + 14) s += (l.t + T >= l.warn ? 600 : 40) * w; }
    }
    s += Math.hypot(p.x + ax * sp * .25 - 240, (p.y + ay * sp * .25 - 590) * .8) * .1; if (s < bs) { bs = s; out = { ax, ay, focus: !!f }; }
  }
  for (const b of G.bullets) if (b.dw && arrives(p, b) < .09 && p.dashes > 0 && p.dashT <= 0) { const v = Math.hypot(b.vx, b.vy); return { ax: -b.vx / v, ay: -b.vy / v, dash: true }; }
  return out;
}
// one flight. Returns what happened.
function flight(G, P, { max = 420, each } = {}) {
  let n = 0, bossAt = 0, bossEnd = 0, bossHits = 0, hull0 = 0; const H = { n: 0, ax: 0, ay: 0, tx: 240, ty: 590 };
  while (G.state !== 'clear' && !(G.state === 'dead' && G.stateT > 1) && n++ < 60 * max) {
    Game.step(human(G, P, H)); if (G.boss && !bossAt) { bossAt = G.t; hull0 = G.hits; } if (G.bossDown && !bossEnd) bossEnd = G.t; if (each) each(G, n);
  }
  return { bossAt, bossLen: bossAt ? (bossEnd || G.t) - bossAt : 0, bossHits: bossAt ? G.hits - hull0 : 0, stuck: n > 60 * max };
}

// ---------- spending ----------
// bolts: the cheapest thing on the list of what this player likes; once that list is full, the cheapest of everything
const LIKES = ['gatling', 'core', 'hull', 'missiles', 'coolant', 'shield', 'shieldmis', 'buzz', 'patch', 'bomb', 'thruster'];
function shop(S) {
  for (;;) {
    const open = id => (S.lv[id] || 0) < capOf(id, S) && Unlock.has(ITEMS[id].kind, S), best = l => l.filter(open).sort((a, b) => priceOf(S, a) - priceOf(S, b))[0];
    const id = best(LIKES) || best(Object.keys(ITEMS)); if (!id || priceOf(S, id) > S.bolts) return;
    S.bolts -= priceOf(S, id); const first = !S.lv[id]; S.lv[id] = (S.lv[id] || 0) + 1; const k = ITEMS[id].kind;
    if (first && k === 'main' && LIKES.includes(id)) S.main = id; if (first && k === 'side' && S.side.length < Game.stats(S).sides) S.side.push(id); if (first && k === 'bot' && S.bot.length < 2) S.bot.push(id);
  }
}
// pixels: the whole game one era at a time, as the big button does (with its bolts)
function eras(S) {
  if (Unlock.owed(S)) for (const c in S.era) S.era[c] = 1;
  for (;;) { const n = Math.min(...Object.values(S.era)) + 1; if (n > TOP) return; const cost = Object.values(S.era).filter(v => v < n).length * ERA_COST[n]; if (S.pixels < cost) return; S.pixels -= cost; S.bolts += ERA_BONUS * n; for (const c in S.era) S.era[c] = S.show[c] = Math.max(S.era[c], n); }
}
const floor = S => Math.min(...Object.values(S.era));
// how much of the shop is theirs: by levels, and by what those levels cost
const owned = S => { let n = 0, of = 0, v = 0, all = 0; for (const id in ITEMS) for (let l = 0; l < capOf(id, { lv: {} }); l++) { if (id === 'pea' && !l) continue; const c = priceOf({ lv: { [id]: l }, era: { menu: 0 } }, id); of++; all += c; if ((S.lv[id] || 0) > l) { n++; v += c; } } return { levels: n / of, value: v / all, items: Object.keys(ITEMS).filter(i => S.lv[i]).length / Object.keys(ITEMS).length }; };
const affordable = S => Object.keys(ITEMS).filter(id => (S.lv[id] || 0) < capOf(id, S) && Unlock.has(ITEMS[id].kind, S)).length;

// ---------- a whole save, as main.js keeps it ----------
function campaign(name, diff, rounds, s0, last = 9) {
  seed = s0; const P = PLAYERS[name], S = freshSave(); S.opt.diff = diff; const rows = []; let flights = 0, time = 0;
  while (!S.built && flights < 25) {
    const G = Game.start(0, S); const r = flight(G, P, { max: 200 }); flights++; time += G.t; const win = G.state === 'clear';
    if (!win && Build.left(S).length) G.pixels = Math.max(3, G.pixels); S.pixels += G.pixels; const boss = win && G.bossDown; if (boss) { S.cleared = 1; S.bolts += G.bonus; S.pixels = Math.max(S.pixels, Build.left(S).length); }
    rows.push({ rank: 0, li: 0, proto: 1, win, boss, t: G.t, boss_t: r.bossLen, hits: G.hits, px: G.pixels, stuck: r.stuck });
    // one part per pixel; the boss last, once half the others are in
    for (const k of Object.keys(Build.PARTS).sort((a, b) => (a === 'boss') - (b === 'boss') || rnd() - .5)) Build.add(k, S); Build.done(S);
  }
  eras(S); shop(S);
  for (let rank = 0; rank <= rounds; rank++) for (let li = rank ? 0 : 1; li <= last; li++) {
    S.rank = rank; let tries = 0; const snap = JSON.stringify(S);
    for (;;) {
      const bolts0 = S.bolts, G = Game.start(li, S); G.main = S.main; const r = flight(G, P); tries++; flights++; time += G.t;
      const win = G.state === 'clear', got = Math.round(win ? G.bolts + G.bonus : G.bolts * G.st.keep), era0 = floor(S); S.bolts += got; S.pixels += G.pixels;
      if (win) { S.cleared = Math.max(S.cleared, li + 1); S.best[li + ':' + rank] = { grade: Game.grade(G) }; } else S.stage = Math.max(S.stage, Math.min(Unlock.LAST, S.cleared + 1));
      eras(S); const couldBuy = affordable(S), before = JSON.stringify(S.lv); shop(S);
      rows.push({ snap: tries === 1 ? snap : undefined, lost: Math.max(0, G.st.hull - G.p.hull) / G.st.hull, own: owned(S), rank, li, tries, win, t: G.t, boss_t: r.bossLen, reached: !!r.bossAt, bossHits: r.bossHits, hits: G.hits, hp: G.st.hull + G.st.shieldMax, bombs: G.bombsUsed, got, px: G.pixels, era0, era: floor(S), bought: Object.entries(S.lv).reduce((a, [k, v]) => a + v - (JSON.parse(before)[k] || 0), 0), bank: S.bolts, pxBank: S.pixels, left: couldBuy, stuck: r.stuck });
      if (win) break; if (tries >= 30) return { S, rows, flights, time, gaveUp: [rank, li] };
    }
  }
  return { S, rows, flights, time };
}
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, f0 = v => Math.round(v), f1 = v => v.toFixed(1);
const pad = (l, w = 7) => l.map(v => String(v).padStart(w)).join('');
function report(name, diff, rounds, runs) {
  const all = []; for (let i = 0; i < runs; i++) all.push(campaign(name, diff, rounds, 1000 + i * 77 + diff));
  table(name, diff, rounds, all);
}
function table(name, diff, rounds, all) {
  console.log(`\n== ${name} player, ${['Relaxed', 'Normal', 'Brutal'][diff]}, ${all.length} runs`);
  const proto = all.map(c => c.rows.filter(r => r.proto)); console.log(`unfinished game: ${f1(mean(proto.map(p => p.length)))} flights, boss fight ${f0(mean(proto.flat().filter(r => r.boss).map(r => r.boss_t)))} s`);
  console.log(pad(['rank', 'level', 'tries', 'worst', 'boss s', 'hits', 'hull%', 'hull', 'bought', 'bank', 'era', 'pxbank', 'shop%', 'lvls%']));
  for (let rank = 0; rank <= rounds; rank++) for (let li = rank ? 0 : 1; li < 10; li++) {
    const per = all.map(c => c.rows.filter(r => !r.proto && r.rank === rank && r.li === li)).filter(l => l.length); if (!per.length) continue;
    const wins = per.flat().filter(r => r.win), flat = per.flat(), last = per.map(l => l[l.length - 1]);
    console.log(pad([rank, li + 1, f1(mean(per.map(l => l.length))), Math.max(...per.map(l => l.length)), f0(mean(wins.map(r => r.boss_t))), f1(mean(wins.map(r => r.hits))), f0(100 * mean(wins.map(r => r.lost))), f0(mean(flat.map(r => r.hp))), f1(mean(per.map(l => l.reduce((a, r) => a + r.bought, 0)))), f0(mean(last.map(r => r.bank))), f1(mean(last.map(r => r.era))), f0(mean(last.map(r => r.pxBank))), f0(100 * mean(last.map(r => r.own.value))), f0(100 * mean(last.map(r => r.own.levels)))]) + (flat.some(r => r.stuck) ? '  STUCK' : ''));
  }
  console.log(`flights ${all.map(c => c.flights).join(' ')}; gave up ${all.map(c => c.gaveUp ? c.gaveUp.join(':') : '-').join(' ')}`);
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
      seed = 100 + li * 13 + ph; const S = loadout(li, rank); S.lv.shield = 0; const G = Game.start(li, S, { boss: true }); let n = 0, hits = 0, kinds = {}, walls = 0, wallHits = 0, wt = 0;
      while (!G.boss && n++ < 2000) { G.p.hull = 9; Game.step({ ax: 0, ay: 0, fire: false }); }
      for (const e of G.boss.list) { e.phase = ph; if (B.eras) G.eraOverride = ph; }
      let inp = { ax: 0, ay: 0 }, last = 0; for (n = 0; n < 60 * secs; n++) { G.p.hull = 9; inp = think(G, PLAYERS.perfect); inp.fire = false; const near = G.bullets.some(b => b.dw && Math.hypot(b.x - G.p.x, b.y - G.p.y) < 40); Game.step(inp); if (G.wallT > wt + 1) walls++; wt = G.wallT; if (near && G.hits > last) wallHits++; if (G.hits > last) { hits += G.hits - last; const m = G.marks.length ? 'm' : G.lasers.length ? 'l' : 'b'; kinds[m] = (kinds[m] || 0) + 1; } last = G.hits; }
      out.push(hits + ' walls ' + wallHits + '/' + walls + (hits ? '(' + Object.entries(kinds).map(([k, v]) => k + v).join('') + ')' : ''));
    }
    console.log(`L${li + 1} ${LEVELS[li].boss.padEnd(10)} hits per phase in ${secs}s: ${out.join(' ')}`);
  }
}
// Every dash wall on its own: whoever dashes gets through, whoever stands still is hit, whatever defences are fitted.
function walls(n = 8) {
  const GEAR = { bare: [], guarded: ['saw', 'ball', 'shieldmis', 'bulwark'], fields: ['static', 'zapper', 'scatter'] };
  for (const [name, gear] of Object.entries(GEAR)) {
    const got = { still: 0, dash: 0 }; let of = 0;
    for (const li of [1, 4, 9]) for (const kind of ['top', 'left', 'right', 'ring']) for (let k = 0; k < n; k++) for (const who of ['still', 'dash']) {
      seed = 40 + k; const S = freshSave(); Unlock.all(S); S.cleared = li;
      for (const id of gear) { S.lv[id] = id === 'saw' || id === 'scatter' ? 1 : 5; const t = ITEMS[id].kind; if (t === 'main') S.main = id; else if (t === 'side') S.side.push(id); else S.bot.push(id); }
      const G = Game.start(li, S, { boss: true }); G.tasks = []; G.intro = null; G.wallT = 1e9; G.foes = []; G.main = S.main;
      const x = [240, 60, 420, 240][k % 4], y = [590, 660, 420, 200][k % 4];
      for (let f = 0; f < 150; f++) Game.step({ ax: 0, ay: 0, tx: x, ty: y });
      G.p.shield = 0; G.st.shieldMax = 0; G.p.inv = 0; G.p.dashes = 1; const h0 = G.hits; Game.wall(kind, 125 + li * 6, 1); if (who === 'still') of++;
      for (let f = 0; f < 60 * 8; f++) Game.step(who === 'dash' ? think(G, PLAYERS.perfect) : { ax: 0, ay: 0 });
      if (G.hits > h0) got[who]++;
    }
    console.log(`walls, ${name.padEnd(8)} standing still is hit by ${got.still} of ${of}, dashing by ${got.dash} of ${of}`);
  }
}
// ---------- weapons: damage per second into a standing crowd, and per bolt spent ----------
function guns() {
  const cost = (id, L) => [1, 2, 4, 7, 11].slice(0, L).reduce((a, m) => a + Math.round((ITEMS[id].cost || 60) * m / 5) * 5, 0);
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
else if (mode === 'walls') walls(+(arg[0] || 8));
else if (mode === 'dodge') walls(4), dodge(+(arg[0] || 0), +(arg[1] || 40), arg[2] === undefined ? undefined : +arg[2]);
else if (mode === 'guns') guns();
else { const [runs = 2, who = 'average', diff = 1, rounds = 0] = mode === 'campaign' ? arg : [mode, ...arg]; for (const w of who === 'all' ? ['weak', 'average', 'good'] : [who]) report(w, +diff, +rounds, +runs); }
