// Headless balance test: a dodging bot plays the campaign, spending bolts between levels.
// node tools/sim.js [runs] [skill 0..1] ; also used to catch exceptions in every pattern.
const fs = require('fs'), vm = require('vm'), path = require('path'), root = path.join(__dirname, '..');
const ctx = { console, Math, window: {}, document: {} }; vm.createContext(ctx);
vm.runInContext([...fs.readFileSync(`${root}/index.html`, 'utf8').matchAll(/js\/(\w+)\.js/g)].map(m => m[1]).filter(n => !/^(draw|gl|world3|era\d|audio|view|upgrade|buildui|menu|lab|main)$/.test(n)).map(f => fs.readFileSync(`${root}/js/${f}.js`, 'utf8')).join('\n') + ';this.X={Game,ITEMS,priceOf,capOf,freshSave,LEVELS,CHANNELS,W,SUPERS,ERA_COST,TOP,Unlock,Build}', Object.assign(ctx, { W: 480, H: 720 }));
const { Game, ITEMS, priceOf, capOf, freshSave, LEVELS, CHANNELS, ERA_COST, TOP, Unlock, Build } = ctx.X; Game.silent = true;
const runs = +process.argv[2] || 1, skill = +(process.argv[3] ?? .8), only = process.argv[4] ? process.argv[4].split(',') : null;
function think(G, k) {
  const p = G.p; let tx = 240, ty = 590, best = null; for (const e of G.foes) if (e.y > 0 && e.y < 420 && (!best || (e.boss ? 1 : 0) > (best.boss ? 1 : 0) || Math.abs(e.x - p.x) < Math.abs(best.x - p.x))) best = e; if (best) { tx = best.x; if (['tesla','scatter','saw'].includes(G.main)) ty = Math.min(600, best.y + 190); }
  for (const i of G.items) if ((i.kind === 'super' || i.kind === 'pixel') && i.y < 660) { tx = i.x; ty = Math.max(200, i.y); break; }
  let bs = 1e9, out = { ax: 0, ay: 0, focus: false }; const near = G.bullets.filter(b => Math.abs(b.x - p.x) < 170 && Math.abs(b.y - p.y) < 170);
  for (const f of [0, 1]) for (let a = 0; a < 9; a++) {
    const ax = a < 8 ? Math.cos(a * Math.PI / 4) : 0, ay = a < 8 ? Math.sin(a * Math.PI / 4) : 0, sp = G.st.speed * (f ? .45 : 1); if (a === 8 && f) continue; let s = 0;
    for (const T of [.05, .12, .2, .3, .42, .55]) { const x = Math.min(462, Math.max(18, p.x + ax * sp * T)), y = Math.min(682, Math.max(40, p.y + ay * sp * T)); for (const b of near) { const d = Math.hypot(b.x + b.vx * T * G.slow - x, b.y + b.vy * T * G.slow - y) - b.r; if (d < 14) s += (14 - d) * 9 * (1 - T); if (d < 5) s += 900 * (1 - T); } for (const e of G.foes) if (e.delay <= 0 && Math.hypot(e.x - x, e.y - y) < e.r + 26) s += 500; for (const m of G.marks) { const left = m.wait - m.t; if (left > .75 || left < -m.hit) continue; const dx = x - m.x, dy = y - m.y; let inside; if (m.shape === 'circle') inside = Math.hypot(dx, dy) < m.r + 12; else if (m.shape === 'cone') inside = Math.hypot(dx, dy) < m.r + 12 && Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - m.ang), Math.cos(Math.atan2(dy, dx) - m.ang))) < m.spread / 2 + .12; else { const ax = m.x2 - m.x1, ay = m.y2 - m.y1, l = Math.hypot(ax, ay) || 1; inside = Math.abs((x - m.x1) * ay - (y - m.y1) * ax) / l < m.w / 2 + 12; } if (inside) s += 60 + 200 * T; } for (const l of G.lasers) { const c = Math.cos(l.ang + l.rot * T), q = Math.sin(l.ang + l.rot * T), dx = x - l.x, dy = y - l.y; if (dx * c + dy * q > 0 && Math.abs(dx * q - dy * c) < l.w * .5 + 14) s += 300; } }
    const x = p.x + ax * sp * .25, y = p.y + ay * sp * .25; s += Math.hypot(x - tx, (y - ty) * .8) * .1; if (s < bs) { bs = s; out = { ax, ay, focus: !!f }; }
  }
  if (Math.random() > k) { const q = Math.random() * 9 | 0; if (q < 8) { out.ax = Math.cos(q * .785); out.ay = Math.sin(q * .785); } }
  out.bomb = bs > 800 && p.inv <= 0 && p.hull <= 2; return out;
}
function shop(S) {
  const order = only || ['core', 'gatling', 'hull', 'missiles', 'coolant', 'shield', 'shieldmis', 'buzz', 'patch', 'graze']; let go = true;
  while (go) { go = false; let pick = null, pr = 1e9; for (const id of order) { if ((S.lv[id] || 0) >= capOf(id) || !Unlock.has(ITEMS[id].kind, S)) continue; const c = priceOf(S, id); if (c < pr) { pr = c; pick = id; } } if (pick && pr <= S.bolts) { S.bolts -= pr; S.lv[pick] = (S.lv[pick] || 0) + 1; const k = ITEMS[pick].kind; if (k === 'main') S.main = pick; if (k === 'side' && !S.side.includes(pick) && S.side.length < 2) S.side.push(pick); if (k === 'bot' && !S.bot.includes(pick) && S.bot.length < 2) S.bot.push(pick); go = true; } }
}
function buyEra(S) {
  let g = true; while (g) { g = false; for (const c in S.era) if (S.era[c] < TOP && S.pixels >= ERA_COST[S.era[c] + 1]) { S.pixels -= ERA_COST[S.era[c] + 1]; S.era[c]++; g = true; } }
}
for (let r = 0; r < runs; r++) {
  const S = freshSave(); let tries = 0, plays = 0, log = [];
  // the unfinished game first: buys parts in random order until the first boss is down and everything is in
  while (!S.built && plays < 20) {
    const G = Game.start(0, S); G.main = 'pea'; let inp = { ax: 0, ay: 0 }, n = 0; while (G.state !== 'clear' && !(G.state === 'dead' && G.stateT > 1) && n++ < 60 * 200) { if (n % 4 === 0) inp = think(G, skill); else inp.bomb = false; Game.step(inp); }
    plays++; const win = G.state === 'clear'; if (!win && Build.left(S).length) G.pixels = Math.max(3, G.pixels); S.falls = win ? 0 : (S.falls || 0) + 1; S.pixels += G.pixels; if (win && G.bossDown) { S.cleared = 1; S.bolts += G.bonus; } log.push(`${Build.version(S)} ${win ? (G.bossDown ? 'BOSS' : 'ok') : 'dead'} ${G.t.toFixed(0)}s hits=${G.hits}`); for (const k of Build.left(S).sort(() => Math.random() - .5)) Build.add(k, S); Build.done(S);
  }
  console.log(`PROTO plays=${plays} built=${S.built} px=${S.pixels} ${log.join(', ')}`); if (Unlock.owed(S)) for (const c in S.era) S.era[c] = 1; buyEra(S); shop(S); if (process.argv[5] === 'proto') continue;
  for (let li = 1; li < 10; li++) {
    const G = Game.start(li, S); G.main = S.main; let inp = { ax: 0, ay: 0 }, tb = 0, maxB = 0; const T0 = Date.now(); let n = 0;
    while (G.state !== 'clear' && !(G.state === 'dead' && G.stateT > 1) && n++ < 60 * 600) { if (n % 4 === 0) inp = think(G, skill); else inp.bomb = false; Game.step(inp); if (G.boss && !tb) tb = G.t; maxB = Math.max(maxB, G.bullets.length); }
    const win = G.state === 'clear', keep = win ? 1 : G.st.keep; const got = Math.round(G.bolts * keep + (win ? G.bonus : 0)); S.bolts += got; S.pixels += G.pixels; tries++;
    console.log(`L${li + 1} ${win ? 'WIN ' : 'dead'} t=${G.t.toFixed(0)}s boss@${tb.toFixed(0)} phase=${G.foes.find(f => f.boss)?.phase ?? '-'} hits=${G.hits}/${G.st.hull + G.st.shieldMax} graze=${G.grazes} maxB=${maxB} bolts+${got} px+${G.pixels} sup=${Object.keys(G.supers).join(',')} ${Date.now() - T0}ms`);
    if (win) S.cleared = Math.max(S.cleared, li + 1); if (win && Unlock.owed(S)) for (const c in S.era) S.era[c] = 1; if (!win) S.stage = Math.max(S.stage, Math.min(Unlock.LAST, S.cleared + 1)); buyEra(S); shop(S); if (!win) { li--; if (tries > 45) { console.log('gave up'); break; } }
  }
  console.log('tries', tries, JSON.stringify(S.lv), 'px', S.pixels, JSON.stringify(S.era));
}
