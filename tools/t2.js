// node tools/t2.js name:era(s,..):level:mode[:w:h] ...   mode = seconds to wait, or "boss" to jump to the boss
const { run } = require('./play');
const full = { cleared: 9, bolts: 5000, pixels: 9, lv: { pea: 3, gatling: 4, missiles: 4, shieldmis: 3, ball: 3, buzz: 3, patch: 2, core: 4, hull: 4, shield: 3, tesla: 2, prism: 5 }, main: 'gatling', side: ['missiles', 'shieldmis'], bot: ['buzz', 'patch'] };
(async () => { await Promise.all(process.argv.slice(2).map(a => { const [name, era, li, mode, w, h, main] = a.split(':'), e = era.split(','); return run(name, async (p, shot, bot) => {
  await p.evaluate(([e, x, li, boss, main]) => { const s = freshSave(); 'mech enemies bullets effects world hud menu sound'.split(' ').forEach((k, i) => { s.era[k] = s.show[k] = +(e[i] ?? e[0]); }); s.seen.help = 1; Object.assign(s, x); if (main) s.main = main; DM.S = s; Game.god = true; if (boss) LEVELS[li].waves = 'pod 1'; DM.fly(li); }, [e, full, +li, mode === 'boss', main]);
  const t0 = Date.now(); await p.waitForFunction(() => DM.mode === 'play', null, { timeout: 60000 }); const load = Date.now() - t0; await bot();
  if (mode === 'boss') { await p.waitForFunction(() => Game.G.foes.some(f => f.boss && f.t > 5.5), null, { timeout: 60000 }); } else await p.waitForTimeout(mode * 1000); await shot('s');
  console.log(name, 'load', load, await p.evaluate(() => { let t = performance.now(); const g = document.getElementById('cv').getContext('2d'); for (let i = 0; i < 10; i++) { View.draw(g, DM.S, 1); } g.getImageData(0, 0, 1, 1); return JSON.stringify({ draw: ((performance.now() - t) / 10).toFixed(1), t: Game.G.t.toFixed(1), res: document.getElementById('cv').width, b: Game.G.bullets.length, sup: Game.G.supers }); }));
}, { width: +(w || 1200), height: +(h || 800) }); })); })();
