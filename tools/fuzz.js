// Runs every weapon, bot and super at every level against every boss phase, looking for exceptions and NaN.
const fs = require('fs'), vm = require('vm'), path = require('path'), root = path.join(__dirname, '..'); const ctx = { console, Math, window: {}, document: {}, W: 480, H: 720 }; vm.createContext(ctx);
vm.runInContext([...fs.readFileSync(`${root}/index.html`, 'utf8').matchAll(/js\/(\w+)\.js/g)].map(m => m[1]).filter(n => !/^(draw|gl|world3|era\d|audio|view|upgrade|buildui|menu|lab|main)$/.test(n)).map(f => fs.readFileSync(`${root}/js/${f}.js`, 'utf8')).join('\n') + ';this.X={Game,ITEMS,freshSave,LEVELS,SUPERS,MODELS,FOES,BOSSES,Unlock,Build}', ctx);
const { Game, ITEMS, freshSave, LEVELS, SUPERS, MODELS, Unlock, Build } = ctx.X; Game.silent = true; let runs = 0, bad = 0; const mains = Object.keys(ITEMS).filter(i => ITEMS[i].kind === 'main'), sides = Object.keys(ITEMS).filter(i => ITEMS[i].kind === 'side'), bots = Object.keys(ITEMS).filter(i => ITEMS[i].kind === 'bot');
for (const o of [...Object.values(ITEMS), ...Object.values(SUPERS)]) if (!MODELS[o.icon]) { console.log('missing icon', o.icon); bad++; }
Game.god = true;
// every level's own waves and elite, fire that reaches the player's height included
for (let k = 0; k < 10; k++) { const S = freshSave(); Unlock.all(S); S.rank = k % 3; const G = Game.start(k, S); G.st.dmg = .6; let n = 0; while (n++ < 60 * 240 && !G.boss) { Game.step({ ax: Math.sin(n / 40), ay: Math.cos(n / 55) }); for (const e of G.foes) if (e.mini && e.t > 25) e.hp = Math.min(e.hp, 1); if (!isFinite(G.bullets.reduce((a, q) => a + q.x + q.y, 0) + G.foes.reduce((a, q) => a + q.x + q.y + (q.rot || 0), 0))) { console.log('NaN in waves', k + 1, [...new Set(G.foes.map(f => f.type))]); bad++; break; } } if (!G.boss) { console.log('level', k + 1, 'never reached its boss; still alive:', G.foes.map(f => f.type).join()); bad++; } runs++; }
for (const L of LEVELS) L.waves = 'pod 0';
for (let L = 1; L <= 5; L++) for (let k = 0; k < 10; k++) {
  const S = freshSave(); Unlock.all(S); for (const i in ITEMS) S.lv[i] = Math.min(L, ITEMS[i].cap || 5); S.main = mains[(k + L) % mains.length]; S.side = [0, 1, 2].map(j => sides[(k + j * 2 + L) % sides.length]).filter((v, i, a) => a.indexOf(v) === i); S.bot = [bots[k % 6], bots[(k + 1) % 6]]; S.rank = L % 4; S.era.effects = L - 1; S.era.world = 4; const G = Game.start(k, S);
  Object.keys(SUPERS).forEach((s, i) => { if ((i + L) % 2) G.supers[s] = 1 + (i + L) % 3; });
  for (let i = 0; i < 60 * 45 && G.state !== 'clear'; i++) { Game.step({ ax: Math.sin(i / 40), ay: Math.cos(i / 55), focus: i % 200 < 50, bomb: i % 900 === 0 }); const b = G.boss && G.boss.list.find(e => e.alive); if (b && i % 420 === 0) b.hp = Math.min(b.hp, b.max * (1 - (b.phase + 1) / b.B.phases.length) + 1); if (!isFinite(G.p.x + G.bolts + G.bullets.reduce((a, q) => a + q.x + q.y, 0) + G.shots.reduce((a, q) => a + q.x + q.y, 0))) { console.log('NaN', L, k, S.main); bad++; break; } }
  if (G.fistsOut < 0) { console.log('fists', G.fistsOut); bad++; } runs++;
}
for (let k = 0; k < 24; k++) { // the unfinished game with every kind of gap
  const S = freshSave(), all = Object.keys(Build.PARTS); all.forEach((q, i) => { if ((k * 7 + i * i) % 3 && k) S.base[q] = 1; }); if (k % 2) S.base.boss = 1; const G = Game.start(0, S); let n = 0; while (G.state !== 'clear' && n++ < 60 * 150) { G.p.hull = 3; Game.step({ ax: Math.sin(n / 40), ay: Math.cos(n / 55), dash: n % 90 === 0, bomb: n % 300 === 0 }); if (G.boss && n % 120 === 0) for (const b of G.boss.list) if (b.alive) b.hp -= b.max * .12; }
  if (G.state !== 'clear' || G.bolts || S.pixels + G.pixels < (S.base.boss ? Build.left(S).length : Build.PAY)) { console.log('proto', k, G.state, G.pixels, Build.left(S).length); bad++; } runs++;
}
console.log(runs, 'runs', bad, 'problems');
