// looks for a one-pixel row that differs from both its neighbours: in the GL buffer, and after copying to 2D
const { chromium } = require('playwright'), root = require('path').join(__dirname, '..');
(async () => { const b = await chromium.launch(), p = await b.newPage(); await p.goto(`file://${root}/gallery.html?era=6&view=rest`); await p.waitForTimeout(1500);
 console.log(await p.evaluate(() => { const c = mkCanvas(720, 1080), g = c.getContext('2d', { willReadFrequently: true }), out = [];
  const find = (d, w, h) => { let best = [0, 0]; for (let y = 2; y < h - 2; y++) { let s = 0; for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4, a = d[i - w * 4], b = d[i + w * 4], v = d[i]; s += Math.max(0, Math.abs(v - (a + b) / 2) - Math.abs(a - b)); } if (s > best[1]) best = [y, Math.round(s)]; } return best; };
  for (const e of [5, 6, 7]) for (const t of [1, 2]) { g.setTransform(1.5, 0, 0, 1.5, 0, 0); Era(e).liveWorld(g, 8, 300 + t * 97, 0, t, { casters: [], lights: [] }); out.push(`era${e} t${t} 2d ` + find(g.getImageData(0, 0, 720, 1080).data, 720, 1080)); }
  return out.join('\n'); })); await b.close(); })();
