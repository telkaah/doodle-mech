// Offline checks for js/audio.js in headless Chromium.
//   node tools/audio_test.js            all checks
//   node tools/audio_test.js levels     song/era loudness table only
//   BARE=1 ERAS=0 node tools/audio_test.js levels   the beat alone, as heard before music is unlocked
const { chromium } = require('playwright');
const path = require('path');

const ERAS = process.env.ERAS ? process.env.ERAS.split(',').map(Number) : [0, 1, 2, 3, 4, 5, 6, 7, 8]; // ERAS=0,8 checks only these

async function newPage(browser) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  await page.setContent('<html><body></body></html>');
  await page.addScriptTag({ path: path.join(__dirname, '../js/audio.js') });
  await page.addScriptTag({ content: `
    // Render 'secs' of audio, pumping the scheduler as the live timer would.
    async function render(o) {
      const sr = o.sr || 32000, ctx = new OfflineAudioContext(2, Math.ceil(sr * o.secs), sr);
      Sound._test.attach(ctx, o.solo);
      Sound.era = o.era; Sound.bare = ${!!process.env.BARE};
      Sound.setVolume(o.music ?? 0.8, o.sfx ?? 0.8);
      if (o.id) Sound.music(o.id, o.level);
      const log = [];
      const step = o.step || 0.25;
      Sound._test.pump(step + 0.15);
      for (let k = 1; k * step < o.secs - 0.01; k++) {
        const t = k * step;
        ctx.suspend(t).then(() => {
          try { if (o.each) o.each(t, k, log); Sound._test.pump(t + step + 0.15); }
          catch (e) { log.push({ error: e.message + ' ' + e.stack }); }
          ctx.resume();
        });
      }
      const t0 = performance.now();
      const buf = await ctx.startRendering();
      const ms = performance.now() - t0;
      let peak = 0, sum = 0, nan = 0, n = 0, jump = 0;
      // loudest 0.4 s stretch: how present a short effect is against the music
      let loud = 0;
      { const d = buf.getChannelData(0), W = Math.round(sr * 0.4); let acc = 0;
        for (let i = 0; i < d.length; i++) { acc += d[i] * d[i]; if (i >= W) acc -= d[i - W] * d[i - W]; if (acc / W > loud) loud = acc / W; } }
      const win = [];
      for (let c = 0; c < 2; c++) {
        const d = buf.getChannelData(c);
        let w = 0, prev = 0;
        for (let i = 0; i < d.length; i++) {
          const x = d[i];
          if (!Number.isFinite(x)) { nan++; continue; }
          const a = Math.abs(x);
          if (a > peak) peak = a;
          jump = Math.max(jump, Math.abs(x - prev)); prev = x;
          sum += x * x; n++; w += x * x;
          if (c === 0 && i % sr === sr - 1) { win.push(Math.sqrt(w / sr)); w = 0; }
        }
      }
      const db = v => +(20 * Math.log10(v + 1e-9)).toFixed(1);
      return { ms, loud: db(Math.sqrt(loud)), peak: +peak.toFixed(3), rms: db(Math.sqrt(sum / n)), quietest: db(Math.min(...win, 1)), nan, jump: +jump.toFixed(2), log };
    }
  ` });
  return { page, errors };
}

(async () => {
  const only = process.argv[2];
  const browser = await chromium.launch();
  const fails = [];
  const check = (ok, msg) => { if (!ok) fails.push(msg); };
  const main = await newPage(browser);

  const info = await main.page.evaluate(() => {
    const out = [];
    for (const [id, s] of Object.entries(Sound._test.songs)) {
      for (const k of ['A', 'B']) {
        if (!s[k]) continue;
        const bars = s[k].ch.trim().split(/\s+/).length;
        const bad = s[k].mel.map((m, i) => [i + 1, m.trim().split(/\s+/).length]).filter(x => x[1] !== 16);
        if (bad.length) out.push({ bad: id + k + ' bars ' + JSON.stringify(bad) });
        if (bars !== s[k].mel.length || s[k].bass.length !== 16 || s[k].arp.length !== 16) out.push({ bad: id + k + ' shape' });
      }
      const bars = (s.A.mel.length + (s.B ? s.B.mel.length : 0));
      out.push({ id, name: s.name, bpm: s.bpm, bars, secs: bars * 240 / s.bpm });
    }
    return out;
  });
  info.filter(i => i.bad).forEach(i => fails.push(i.bad));
  const songs = info.filter(i => i.id);

  // Songs x eras: loudness, peak, NaN, and how far the melody alone sits below the full mix.
  const pages = [main];
  for (let i = 1; i < 4; i++) pages.push(await newPage(browser));
  const jobs = [];
  for (const s of songs) for (const era of ERAS) jobs.push({ s, era });
  const results = {};
  let next = 0;
  await Promise.all(pages.map(async ({ page }) => {
    while (next < jobs.length) {
      const { s, era } = jobs[next++];
      const id = /^level\d/.test(s.id) ? 'level' : s.id;
      const level = id === 'level' ? +s.id.slice(5) - 1 : undefined;
      const once = s.id === 'clear' || s.id === 'dead';
      const secs = once ? Math.ceil(s.secs) : Math.ceil(s.secs) + 1;
      const full = await page.evaluate(o => render(o), { id, level, era, secs });
      const lead = await page.evaluate(o => render(o), { id, level, era, secs, solo: 'lead' });
      results[s.id + era] = { full, lead };
    }
  }));

  console.log('song      ' + ERAS.map(e => ('era' + e + ' rms/peak/lead').padEnd(22)).join(''));
  const all = [];
  for (const s of songs) {
    let line = s.id.padEnd(10);
    for (const era of ERAS) {
      const { full, lead } = results[s.id + era];
      line += `${full.rms}/${full.peak}/${(lead.rms - full.rms).toFixed(1)}`.padEnd(22);
      const tag = s.id + ' era' + era;
      check(full.nan === 0, tag + ' NaN ' + full.nan);
      check(full.peak < 1, tag + ' peak ' + full.peak);
      check(full.rms > -35, tag + ' silent ' + full.rms);
      check(lead.rms - full.rms > -12, tag + ' melody buried ' + (lead.rms - full.rms).toFixed(1));
      check(!full.log.length, tag + ' ' + JSON.stringify(full.log[0]));
      if (s.id !== 'dead' && s.id !== 'clear') all.push(full.rms);
    }
    console.log(line);
  }
  const spread = Math.max(...all) - Math.min(...all);
  console.log(`loop song RMS range ${Math.min(...all)} .. ${Math.max(...all)} dBFS (spread ${spread.toFixed(1)} dB)`);
  check(spread <= 4, 'spread ' + spread.toFixed(1));

  if (only !== 'levels') {
    const page = main.page;
    // Every effect alone in every era.
    const names = await page.evaluate(() => Sound._test.sfxNames);
    console.log('\nsfx peak (rms over 2 s) per era');
    for (const name of names) {
      let line = name.padEnd(13);
      for (const era of ERAS) {
        const r = await page.evaluate(([name, era]) => render({
          secs: 2, era, step: 0.05, each: (t, k) => { if (k === 1) Sound.sfx(name); },
        }), [name, era]);
        line += `${r.peak} (${r.rms})`.padEnd(16);
        check(r.nan === 0 && r.peak < 1 && r.peak > 0.005 && !r.log.length, `sfx ${name} era${era} ${JSON.stringify(r)}`);
      }
      console.log(line);
    }

    // Boss wind-ups against the music: loudest 0.4 s of each, per era (music RMS on the first row).
    console.log('\nwind-ups, loudest 0.4 s (dBFS) per era');
    const music = ERAS.map(e => results['boss' + e].full.rms);
    console.log('boss music   ' + music.map(x => String(x).padEnd(8)).join(''));
    for (const name of ['charge', 'servo', 'slam', 'roar', 'swing']) {
      const vals = [];
      for (const era of ERAS) {
        const r = await page.evaluate(([name, era]) => render({
          secs: 2, era, step: 0.05, each: (t, k) => { if (k === 1) Sound.sfx(name); },
        }), [name, era]);
        vals.push(r.loud);
        const mus = music[ERAS.indexOf(era)]; check(r.loud > mus - 3, `${name} era${era} too quiet: ${r.loud} vs music ${mus}`);
      }
      console.log(name.padEnd(13) + vals.map(x => String(x).padEnd(8)).join(''));
    }

    // Cost: seconds of CPU per minute of boss music with a wind-up every second, one render at a time.
    console.log('\nrender cost, ms per minute of audio at 44.1 kHz (boss music + effects)');
    for (const era of ERAS) {
      const r = await page.evaluate(era => render({
        secs: 30, sr: 44100, era, id: 'boss',
        each: (t, k) => { const n = ['charge', 'servo', 'slam', 'roar', 'swing', 'shoot', 'boom1']; for (let i = 0; i < 3; i++) Sound.sfx(n[(k + i * 2) % n.length]); },
      }), era);
      console.log(`era${era}: ${Math.round(r.ms * 2)} ms/min`);
    }

    // 60 s of boss music with every effect spammed at frame rate, era changes, pause and song changes.
    console.log('\nstress: 60 s heavy sfx');
    const r = await page.evaluate(() => {
      const names = Sound._test.sfxNames;
      return render({
        secs: 66, era: 4, step: 1 / 60 * 2, id: 'boss',
        each: (t, k, log) => {
          if (t < 60) {
            Sound.sfx('shoot'); Sound.sfx('hit'); Sound.sfx('graze'); Sound.sfx('bolt');
            Sound.sfx(names[k % names.length]); Sound.sfx(names[(k * 7) % names.length]); Sound.sfx(names[(k * 11) % names.length]);
            if (k % 200 === 0) Sound.era = (k / 200) % 8;
            if (k === 400) Sound.pause(true);
            if (k === 430) Sound.pause(false);
            if (k === 900) Sound.music('level', 7);
            if (k === 1200) Sound.music('final');
          } else if (k === Math.ceil(60 * 30)) { Sound.era = 4; Sound.music(null); }
          if (k % 150 === 0) log.push({ t: Math.round(t), ...Sound._test.stats() });
        },
      });
    });
    console.log(r.log.map(x => x.error || `t=${x.t} live=${x.live} voices=${x.voices}`).join('\n'));
    console.log(`stress peak ${r.peak} rms ${r.rms} nan ${r.nan}`);
    check(r.peak < 1 && r.nan === 0, 'stress peak/nan');
    check(!r.log.some(x => x.error), 'stress exception');
    check(r.log.every(x => x.live < 1500 && x.voices <= 30), 'node count unbounded');
    check(r.log[r.log.length - 1].live === 0 && r.log[r.log.length - 1].voices === 0, 'nodes left after stop: ' + JSON.stringify(r.log[r.log.length - 1]));

    // The real live path: before init, init twice, timers only while playing.
    const liveB = await browser.newPage();
    const errs = [];
    liveB.on('pageerror', e => errs.push(e.message));
    await liveB.setContent('<button>go</button>');
    await liveB.addScriptTag({ path: path.join(__dirname, '../js/audio.js') });
    await liveB.evaluate(() => {
      Sound.sfx('shoot'); Sound.music('title'); Sound.duck(); Sound.pause(false); Sound.setVolume(1, 1); Sound.era = 2;
      document.querySelector('button').onclick = () => { Sound.init(); Sound.init(); };
    });
    await liveB.click('button');
    const seen = await liveB.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const out = {};
      await wait(1500); out.playing = Sound._test.stats();
      for (let e = 0; e < 9; e++) { Sound.era = e; Sound.sfx('boom2'); await wait(200); }
      Sound.pause(true); out.paused = Sound._test.stats().timer;
      Sound.pause(false); await wait(200); out.resumed = Sound._test.stats().timer;
      Sound.music('clear'); await wait(8000); out.afterJingle = Sound._test.stats();
      Sound.music(null); await wait(600); out.stopped = Sound._test.stats();
      return out;
    });
    console.log('\nlive context', JSON.stringify(seen), errs);
    check(seen.playing.timer && !seen.paused && seen.resumed && !seen.afterJingle.timer && !seen.stopped.timer, 'timer behaviour');
    check(seen.stopped.live === 0, 'live nodes left ' + seen.stopped.live);
    check(!errs.length, errs.join());
  }

  pages.forEach(p => p.errors.forEach(e => fails.push(e)));
  await browser.close();
  console.log(fails.length ? '\nFAIL\n' + [...new Set(fails)].slice(0, 60).join('\n') : '\nPASS');
  process.exit(fails.length ? 1 : 0);
})();
