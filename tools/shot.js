// node tools/shot.js ERA VIEW [THEME] [WIDTH] [EXTRA_QUERY]   e.g. node tools/shot.js 1 scene 4 ; node tools/shot.js 1 menu 0 390 dialog=1
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const [era = 0, view = 'sprites', theme = 0, width = 1200, extra = ''] = process.argv.slice(2), root = path.join(__dirname, '..'); const dir = root + '/' + (process.env.OUT || 'out'); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: +width, height: +width < 500 ? 800 : 800 } });
  p.on('console', m => { if (!/GPU stall|readback/.test(m.text())) console.log(m.type() + ': ' + m.text().slice(0, 1500)); }); p.on('pageerror', e => console.log('PAGE ERROR ' + e.stack));
  await p.goto(`file://${root}/gallery.html?era=${era}&view=${view}&theme=${theme}&${extra}`); await p.waitForSelector('body[data-done]', { timeout: 60000 }).catch(() => console.log('never finished'));
  await p.waitForTimeout(300); const out = `${dir}/era${era}-${view}${+theme ? '-' + theme : ''}${+width !== 1200 ? '-w' + width : ''}${extra ? '-x' + (/model=(\w+)/.exec(extra)?.[1] || '') : ''}.png`;
  const c = await p.$('#cv'); await (c || p).screenshot({ path: out }); console.log(out); await b.close();
})();
