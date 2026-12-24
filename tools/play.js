// Plays the real page in Chromium and takes screenshots. node tools/play.js SCENARIO
const { chromium } = require('playwright'), path = require('path'), root = path.join(__dirname, '..');
const BOT = `(() => { const src = window.DM; let k = {}; const set = (c, v) => { if (!!k[c] !== v) { k[c] = v; dispatchEvent(new KeyboardEvent(v ? 'keydown' : 'keyup', { code: c })); } };
  window.botTimer = setInterval(() => { const G = Game.G; if (!G || src.mode !== 'play') return; const p = G.p; let best = null, bs = 1e9; let tx = 240, ty = 590; const f = G.foes.filter(e => e.y > 0 && e.y < 420)[0]; if (f) tx = f.x; const it = G.items.find(i => i.kind === 'super'); if (it) { tx = it.x; ty = it.y; }
  for (let a = 0; a < 9; a++) { const ax = a < 8 ? Math.round(Math.cos(a * Math.PI / 4)) : 0, ay = a < 8 ? Math.round(Math.sin(a * Math.PI / 4)) : 0; let s = 0; for (const T of [.08, .2, .35]) { const x = p.x + ax * 180 * T, y = p.y + ay * 180 * T; for (const b of G.bullets) { const d = Math.hypot(b.x + b.vx * T - x, b.y + b.vy * T - y) - b.r; if (d < 14) s += (14 - d) * 20; } } s += Math.hypot(p.x + ax * 40 - tx, p.y + ay * 40 - ty) * .1; if (s < bs) { bs = s; best = [ax, ay]; } }
  set('ArrowLeft', best[0] < 0); set('ArrowRight', best[0] > 0); set('ArrowUp', best[1] < 0); set('ArrowDown', best[1] > 0); }, 40); })()`;
exports.run = async (name, fn, vp = { width: 1200, height: 800 }, opt = {}) => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: vp, ...opt }), p = await c.newPage(); const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log(name, 'PAGE ERROR', e.stack.split('\n').slice(0, 3).join(' | ')); }); p.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|readback/.test(m.text()))) console.log(name, 'console', m.text()); });
  await p.goto(`file://${root}/index.html`); await p.waitForTimeout(700);
  await fn(p, async n => { await p.screenshot({ path: `${root}/out/play-${name}-${n}.png` }); }, () => p.evaluate(BOT)); await b.close(); return errs;
};
