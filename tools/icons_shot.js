// node tools/icons_shot.js  -> out/icons.png (every group:'icons' model at 4x with its name)
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const root = path.join(__dirname, '..'); fs.mkdirSync(root + '/out', { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 800 } });
  p.on('console', m => console.log(m.type() + ': ' + m.text())); p.on('pageerror', e => console.log('PAGE ERROR ' + e.stack));
  await p.goto(`file://${path.join(__dirname, 'icons.html')}`);
  await p.waitForSelector('body[data-done]', { timeout: 60000 }).catch(() => console.log('never finished'));
  const out = root + '/out/icons.png';
  await (await p.$('#cv')).screenshot({ path: out }); console.log(out); await b.close();
})();
