const { run } = require('./play');
const save = e => ({ era: Object.fromEntries('mech enemies bullets effects world hud menu sound'.split(' ').map((k, i) => [k, Array.isArray(e) ? e[i] : e])) });
const boot = (p, e, x) => p.evaluate(([e, x]) => { const s = freshSave(); s.era = { ...e }; s.show = { ...e }; s.seen.help = 1; Object.assign(s, x); DM.S = s; }, [save(e).era, x || {}]);
const full = { cleared: 9, bolts: 5000, pixels: 9, lv: { pea: 3, gatling: 4, missiles: 4, shieldmis: 3, ball: 3, buzz: 3, patch: 2, core: 4, hull: 4, shield: 3, tesla: 2 }, main: 'gatling', side: ['missiles', 'shieldmis'], bot: ['buzz', 'patch'] };
const level = (name, era, li, x, times) => run(name, async (p, shot, bot) => { await boot(p, era, x); await p.evaluate(li => { Game.god = true; DM.fly(li); }, li); await p.waitForFunction(() => DM.mode === 'play', null, { timeout: 60000 }); await bot(); for (const t of times) { await p.waitForTimeout(t * 1000); await shot(t); } console.log(name, await p.evaluate(() => JSON.stringify({ t: Game.G.t, res: document.getElementById('cv').width, b: Game.G.bullets.length }))); });
(async () => {
  await Promise.all([
    run('flow', async (p, shot) => { await shot('title'); await p.click('#go'); await p.waitForTimeout(500); await shot('garage'); for (const t of ['main', 'era']) { await p.click(`[data-tab=${t}]`); await p.waitForTimeout(1500); await shot(t); } await p.click('[data-tab=missions]'); await p.click('.body [data-fly="0"]'); await p.waitForTimeout(400); await shot('help'); await p.click('#ok'); await p.waitForTimeout(9000); await shot('level'); }),
    level('sketch', 0, 0, {}, [11]), level('mix', [2, 1, 1, 2, 0, 1, 1, 1], 2, full, [16])
  ]);
})();
