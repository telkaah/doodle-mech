// Effects of era 6, Open world 2020: field recordings. Skin drums, hollow logs, wind, stone and a horn call from the next
// valley. Small things are close and dry, large things are far away and take their time.
{
  const { mtof, rand, hit, sweep, blip, hiss } = Sound.K, white = () => Sound.K.R.white;
  const MIX = {
    shoot: 0.29, hit: 0.72, graze: 1, bolt: 0.48, pixel: 0.67, dash: 0.38, ready: 0.85, perfect: 0.61, tier: 0.67, laser: 0.73, missile: 0.33, zap: 2.9,
    punch: 0.61, block: 0.9, boom0: 0.46, boom1: 0.49, boom2: 1.1, bomb: 0.94, hurt: 0.68, shieldbreak: 1.7, super: 0.63, beam: 0.68, warn: 0.63, phase: 0.56,
    charge: 0.4, servo: 0.5, slam: 1.2, roar: 0.92, swing: 0.35, glitch: 1.4, type: 0.9, click: 0.56, buy: 0.83, deny: 0.6, upgrade: 0.6, clear: 0.72,
  };   // level of each effect

  const tex = {};
  const bake = (name, fill) => tex[name] || (tex[name] = (() => { const n = 88200, b = Sound.K.R.ctx.createBuffer(1, n, 44100); fill(b.getChannelData(0), n); return b; })());
  const wind = () => bake('wind', (d, n) => { // air is mostly low, and never still
    for (let i = 0, a = 0, b = 0, g = 1, to = 1, left = 0; i < n; i++) { if (left-- <= 0) { left = rand(1500, 6000); to = rand(0.75, 1); } g += (to - g) * 0.0008; const x = Math.random() * 2 - 1; a += 0.12 * (x - a); b += 0.5 * (x - b); d[i] = (a * 1.9 + b * 0.35) * g; }
  });
  const gravel = () => bake('gravel', (d, n) => { // earth and pebbles rolling to a stop
    for (let k = 0; k < 300; k++) { const at = Math.random() * n | 0, len = rand(120, 1700), f = rand(180, 1700) * 6.28 / 44100, vol = 0.08 + 0.92 * Math.random() ** 4; for (let i = 0, lp = 0; i < len; i++) { lp += 0.3 * (Math.random() * 2 - 1 - lp); d[(at + i) % n] += (Math.sin(f * i) * 0.35 + lp) * vol * Math.exp(-6 * i / len); } }
  });

  const rec = (v, key, t, vol, rate = 1, d, a, start) => v.play('D_world', key, t, d, vol, { rate, a, start, r: d === undefined ? 0.4 : d < 0.05 ? 0.03 : 0.08 }) || hiss(v, white(), t, d || 0.25, vol * 0.4, 'lowpass', 1500 * rate, 200, 0.7, v.out);
  const boom = (v, t, f, d, vol) => blip(v, 'sine', t, f * 2.2, f, d, vol, v.out, 0.008);
  const earth = (v, t, d, vol, f0, f1, buf = wind(), a = 0.006, speed) => hiss(v, buf, t, d, vol, 'lowpass', f0, f1, 0.6, v.out, a, speed);
  const log = (v, t, m, vol, d) => v.play('D_world', 'log', t, d, vol, { rate: mtof(m) / 108 }) || blip(v, 'sine', t, mtof(m), mtof(m), 0.2, vol * 0.7, v.out);
  const harp = (v, t, m, vol, d = 1.3) => v.play('D_harp', m, t, d, vol, { r: 0.4 }) || blip(v, 'triangle', t, mtof(m), mtof(m), 0.6, vol * 0.5, v.out);
  const horn = (v, t, m, d, vol, a = 0.05) => v.play('D_horn', m, t, d, vol, { a, r: 0.35 }) || blip(v, 'triangle', t, mtof(m), mtof(m), d, vol * 0.6, v.out, a);
  // Air moving past. f2 is where it goes after the middle.
  function gust(v, t, d, vol, f0, f1, f2, { q = 0.9, up = 0.5, buf = wind() } = {}) {
    const g = v.gain(0, v.out), f = v.filter('bandpass', f0, q, g), m = t + d * up; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 0.35, t + d * up * 0.55); g.gain.linearRampToValueAtTime(vol, m); g.gain.linearRampToValueAtTime(vol * 0.3, m + (t + d - m) * 0.45); g.gain.linearRampToValueAtTime(0, t + d);
    sweep(f.frequency, t, f0, f1, d * up); f.frequency.exponentialRampToValueAtTime(f2, t + d); v.noise(buf, t, t + d, f);
  }

  const fx = {
    shoot(v, t, { p }) { rec(v, 'loghi', t, 0.8, 1.7 * p, 0.03); hiss(v, wind(), t, 0.055, 1, 'bandpass', 900 * p, 450, 0.8, v.out, 0.003); },
    hit(v, t, { p }) { rec(v, 'palm', t, 0.9, 1.2 * p, 0.012); hiss(v, gravel(), t, 0.04, 0.8, 'lowpass', 1600, 700, 0.7, v.out); },
    graze(v, t, { p }) { gust(v, t, 0.09, 1, 700 * p, 1500 * p, 800 * p, { q: 2.5, buf: white() }); },
    bolt(v, t, { p }) { rec(v, 'loghi', t, 0.9, 3.4 * p, 0.03); blip(v, 'sine', t + 0.015, 1056 * p, 1056 * p, 0.065, 0.4, v.out); },
    pixel(v, t, { verb }) { harp(v, t, 81, 0.8); harp(v, t + 0.065, 86, 0.9); verb(0.4); },
    dash(v, t, { p, verb }) { gust(v, t, 0.27, 2.4, 300 * p, 1500 * p, 420 * p, { up: 0.4 }); earth(v, t + 0.02, 0.2, 0.8, 1800, 700, gravel()); verb(0.2); },
    ready(v, t, { verb }) { log(v, t, 69, 0.5, 0.06); log(v, t + 0.07, 74, 0.6, 0.09); verb(0.12); },
    perfect(v, t, { verb }) { gust(v, t, 0.3, 0.7, 500, 2200, 1500); [74, 79, 81, 86].forEach((m, i) => harp(v, t + i * 0.06, m, 0.65 + i * 0.1)); log(v, t, 50, 0.6, 0.2); rec(v, 'chimes', t + 0.1, 0.1, 1, 0.5, 0.1); verb(0.55); },
    tier(v, t, { verb }) { harp(v, t, 79, 0.8); harp(v, t + 0.08, 84, 1); log(v, t, 55, 0.6, 0.15); verb(0.45); },
    laser(v, t, { p, verb }) { gust(v, t, 0.24, 1.6, 2100 * p, 1000 * p, 260 * p, { up: 0.12, q: 2.2, buf: white() }); blip(v, 'triangle', t, 740 * p, 147 * p, 0.2, 0.5, v.out, 0.004); rec(v, 'palm', t, 0.4, 1.4, 0.05); verb(0.3); },
    missile(v, t, { p, verb }) { rec(v, 'palm', t, 0.8, 0.6 * p, 0.15); gust(v, t, 0.6, 2.4, 260 * p, 1000 * p, 240 * p, { up: 0.3 }); boom(v, t, 58 * p, 0.25, 0.5); verb(0.35); },
    zap(v, t, { p, verb }) { // a dry branch of lightning
      for (let i = 0; i < 4; i++) hiss(v, white(), t + i * 0.028 + rand(0, 0.012), 0.03, 1 - i * 0.18, 'bandpass', rand(900, 2300) * p, 700, 1.4, v.out); earth(v, t, 0.2, 0.9, 1500, 250, gravel()); verb(0.3);
    },
    punch(v, t, { p }) { rec(v, 'skin', t, 0.9, 1.1 * p, 0.16); rec(v, 'palm', t, 0.9, 0.8 * p, 0.1); earth(v, t, 0.13, 1.4, 1700, 350, gravel()); },
    block(v, t, { p }) { log(v, t, 62 + 12 * Math.log2(p), 0.9, 0.12); rec(v, 'palm', t, 0.6, 1.5 * p, 0.05); rec(v, 'bronze', t, 0.25, 2 * p, 0.12); },
    boom0(v, t, { p, verb }) { rec(v, 'skin', t, 0.7, 0.85 * p, 0.2); earth(v, t, 0.32, 1.9, 2200 * p, 260); earth(v, t + 0.02, 0.3, 1.4, 1700, 600, gravel()); verb(0.2); },
    boom1(v, t, { p, verb }) { rec(v, 'thunder', t, 0.9, 1.35 * p, 0.6); rec(v, 'skin', t, 0.6, 0.6 * p, 0.3); earth(v, t, 0.75, 2.4, 2300 * p, 160); earth(v, t + 0.08, 0.75, 2, 1900, 500, gravel(), 0.05); boom(v, t, 38 * p, 0.45, 0.6); verb(0.5); },
    boom2(v, t, { p, verb }) { // the mountain answers a moment later
      rec(v, 'thunder', t, 1.1, 0.95 * p, 1.5); rec(v, 'skin', t, 0.8, 0.45, 1.4); boom(v, t, 30, 1, 1); earth(v, t, 1.2, 3, 3000 * p, 120); earth(v, t + 0.15, 1.7, 2.6, 1900, 420, gravel(), 0.15, 0.8);
      rec(v, 'rumble', t + 0.32, 0.8, 0.9, 1.5, 0.12); earth(v, t + 0.36, 1.6, 1.8, 900, 110, wind(), 0.12); verb(0.75);
    },
    bomb(v, t, { verb }) { gust(v, t, 0.24, 2, 180, 1300, 900, { up: 0.92 }); const T = t + 0.23; rec(v, 'thunder', T, 1.2, 0.8, 1.6); rec(v, 'bronze', T, 0.22, 0.5, 1.2); boom(v, T, 28, 1.2, 1.2); earth(v, T, 1.7, 3.2, 4200, 110); earth(v, T + 0.25, 1.4, 2, 1700, 420, gravel(), 0.2, 0.75); verb(0.8); },
    hurt(v, t, { p, verb }) { // a blow to the chest and a horn gone wrong
      rec(v, 'skin', t, 1, 0.8, 0.25); rec(v, 'palm', t, 1, 0.7, 0.2); rec(v, 'bark', t, 1, 1.25 * p, 0.3); const g = v.gain(0, v.out), lp = v.filter('lowpass', 2600, 1, g), end = hit(g.gain, t, 0.9, 0.42, 0.004); sweep(lp.frequency, t, 2600, 700, 0.4);
      for (const f of [370, 392]) sweep(v.osc('sawtooth', f, t, end, lp).frequency, t, f * p, f * 0.5 * p, 0.4); earth(v, t, 0.25, 1.4, 2600, 400); verb(0.25);
    },
    shieldbreak(v, t, { p, verb }) { rec(v, 'bronze', t, 0.7, 1.5 * p, 0.45); [74, 69, 62].forEach((m, i) => log(v, t + i * 0.06, m, 0.8 - i * 0.1, 0.12)); earth(v, t, 0.55, 3, 3600, 700, gravel(), 0.003, 1.7); hiss(v, white(), t, 0.12, 0.5, 'bandpass', 2400, 1200, 0.8, v.out); rec(v, 'palm', t, 0.7, 0.8, 0.2); verb(0.5); },
    super(v, t, { verb }) { [62, 69, 74, 76, 81, 86].forEach((m, i) => harp(v, t + i * 0.06, m, 0.6 + i * 0.05)); gust(v, t, 0.5, 1.4, 300, 1900, 900, { up: 0.8 }); const T = t + 0.38; rec(v, 'skin', T, 0.6, 0.9, 0.5); boom(v, T, 36.7, 0.7, 0.5); [50, 57, 62].forEach(m => horn(v, T, m, 0.65, 0.6)); harp(v, T, 88, 0.6); rec(v, 'chimes', T, 0.14, 0.9, 1, 0.05); verb(0.7); },
    beam(v, t, { p }) { gust(v, t, 0.47, 1.6, 900, 1150, 900, { q: 1.6, up: 0.2 }); rec(v, 'bark', t, 0.7, 0.75 * p, 0.4, 0.02, 0.2); rec(v, 'bronze', t, 0.35, 0.8 * p, 0.4, 0.04, 0.1); },
    warn(v, t, { verb }) { // the call from the ridge: short, short, long
      [[0, 57, 0.12], [0.18, 57, 0.12], [0.36, 63, 0.4]].forEach(([s, m, d]) => { horn(v, t + s, m, d, 1, 0.012); rec(v, 'skin', t + s, 0.6, 1.3, 0.12); }); horn(v, t + 0.36, 51, 0.4, 0.7, 0.012); verb(0.5);
    },
    phase(v, t, { verb }) { rec(v, 'swell', t, 0.75, 1.9, 0.62, 0.05); gust(v, t, 0.62, 2, 160, 1100, 700, { up: 0.92 }); rec(v, 'groan', t, 0.5, 1.2, 0.55, 0.2); const T = t + 0.6; rec(v, 'thunder', T, 1.2, 1, 1.1); rec(v, 'skin', T, 0.8, 0.6, 1.2); boom(v, T, 32, 0.7, 0.8); [38, 45].forEach(m => horn(v, T, m, 0.6, 0.8, 0.03)); earth(v, T, 0.9, 1.8, 2000, 200); verb(0.7); },
    charge(v, t, { p, verb }) { // the wind turns, drums roll up, a call slides higher
      gust(v, t, 0.74, 3, 220 * p, 1700 * p, 1500 * p, { up: 0.96, q: 1.4 }); const g = v.gain(0, v.out), lp = v.filter('lowpass', 500, 2, g); g.gain.setValueAtTime(0.05, t); g.gain.linearRampToValueAtTime(0.9, t + 0.7); g.gain.linearRampToValueAtTime(0, t + 0.74); sweep(lp.frequency, t, 500, 3200, 0.7);
      for (const f of [98, 147.6]) sweep(v.osc('sawtooth', f, t, t + 0.75, lp).frequency, t, f * p, f * 5.3 * p, 0.72); [0, 0.15, 0.28, 0.39, 0.48, 0.56, 0.63, 0.68].forEach((s, i) => rec(v, 'palm', t + s, 0.25 + i * 0.08, 0.8 + i * 0.07, 0.06)); verb(0.3);
    },
    servo(v, t, { p, verb }) { rec(v, 'groan', t, 1, 1.9 * p, 0.36, 0.04, 0.5); rec(v, 'bark', t, 0.7, 0.62 * p, 0.36, 0.03); earth(v, t, 0.42, 1.6, 700, 1600, gravel(), 0.2, 0.8); log(v, t + 0.41, 38, 1, 0.16); rec(v, 'palm', t + 0.41, 0.8, 0.7, 0.1); verb(0.3); },
    slam(v, t, { p, verb }) { rec(v, 'thunder', t, 1.2, 1.15 * p, 0.8); rec(v, 'skin', t, 1, 0.6 * p, 0.5); rec(v, 'palm', t, 0.9, 0.5); boom(v, t, 33 * p, 0.6, 0.8); earth(v, t, 0.5, 2.4, 1900, 200); earth(v, t + 0.06, 0.8, 2.6, 1700, 500, gravel(), 0.04, 0.85); verb(0.6); },
    roar(v, t, { p, verb }) { // something old, very large, on the far side of the trees
      rec(v, 'bark', t, 1.4, 0.72 * p, 1, 0.06); rec(v, 'bark', t + 0.03, 1, 1.08 * p, 0.85, 0.1, 0.1); rec(v, 'groan', t, 0.7, 0.95 * p, 0.95, 0.15, 0.4); gust(v, t, 1.05, 2.4, 420, 900, 280, { up: 0.3 }); boom(v, t, 40, 0.8, 0.35); verb(0.65);
    },
    swing(v, t, { p, verb }) { gust(v, t, 0.45, 3.6, 160 * p, 900 * p, 190 * p, { up: 0.55, q: 0.8 }); gust(v, t, 0.45, 1.3, 600 * p, 2000 * p, 600 * p, { up: 0.5, q: 1.5 }); verb(0.3); },
    glitch(v, t, { p, verb }) { const r = rand(0.6, 1.3) * p; for (let i = 0; i < 4; i++) rec(v, i % 2 ? 'bronze' : 'bark', t + i * 0.055, 0.8, r * (1 + i * 0.25), 0.012, 0.003, 0.2 + i * 0.1); gust(v, t, 0.25, 1.4, rand(400, 2000), rand(400, 2200), 300, { q: 4 }); verb(0.25); },
    type(v, t, { p }) { rec(v, 'loghi', t, 0.6, 2.6 * p, 0.005); hiss(v, wind(), t, 0.015, 0.3, 'bandpass', 1300, 1000, 1, v.out); },
    click(v, t, { p }) { rec(v, 'loghi', t, 0.8, 2.2 * p, 0.03); hiss(v, wind(), t, 0.02, 0.3, 'bandpass', 1200, 800, 1, v.out); },
    buy(v, t, { verb }) { rec(v, 'loghi', t, 0.6, 1.9, 0.08); harp(v, t + 0.04, 81, 0.8); harp(v, t + 0.12, 86, 1); verb(0.4); },
    deny(v, t, { verb }) { log(v, t, 52, 1, 0.09); rec(v, 'palm', t, 0.6, 0.9, 0.05); log(v, t + 0.14, 46, 1.1, 0.2); rec(v, 'palm', t + 0.14, 0.7, 0.7, 0.1); verb(0.15); },
    upgrade(v, t, { verb }) { // over the last hill, and there it lies
      gust(v, t, 0.75, 1.7, 200, 1600, 700, { up: 0.62 }); rec(v, 'swell', t, 0.4, 2.3, 0.45, 0.1); [50, 57, 62, 69, 74, 81].forEach((m, i) => harp(v, t + i * 0.075, m, 0.5 + i * 0.06));
      const T = t + 0.46; rec(v, 'thunder', T, 0.75, 1.2, 1); boom(v, T, 36.7, 0.9, 0.5); [50, 57, 62].forEach(m => horn(v, T, m, 0.95, 0.75, 0.04)); horn(v, T + 0.3, 69, 0.75, 0.6, 0.08);
      [[0, 81], [0.1, 86], [0.2, 88], [0.32, 93]].forEach(([s, m]) => harp(v, T + s, m, 0.65)); rec(v, 'chimes', T + 0.05, 0.13, 0.85, 1.4, 0.1); verb(0.85);
    },
    clear(v, t, { verb }) { rec(v, 'skin', t, 1, 0.9, 0.3); rec(v, 'palm', t, 0.7, 0.8, 0.15); [74, 79, 81].forEach((m, i) => harp(v, t + 0.11 + i * 0.09, m, 0.75)); [50, 57, 62].forEach(m => horn(v, t + 0.4, m, 0.55, 0.7, 0.03)); harp(v, t + 0.4, 86, 0.9); rec(v, 'skin', t + 0.4, 0.5, 1.1, 0.3); verb(0.6); },
  };

  Sound.fx(6, { banks: ['D_world', 'D_harp', 'D_horn'], ...Object.fromEntries(Object.entries(fx).map(([k, f]) => [k, (v, t, q) => { v.out.gain.value *= MIX[k] ?? 1; f(v, t, q); }])) });
}
