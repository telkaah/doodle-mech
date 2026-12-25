// Effects of era 4, HD 2010: every sound is built like a film gunshot. A crack, a body, a sub and a tail, from real drums,
// steel plates and an anvil, with powder and debris around them. Good news is struck on the same steel, in tune.
{
  const { mtof, rand, hit, sweep, blip, hiss } = Sound.K, white = () => Sound.K.R.white;
  const MIX = {
    shoot: 0.26, hit: 0.78, graze: 1.3, bolt: 0.83, pixel: 0.46, dash: 0.43, ready: 0.38, perfect: 0.48, tier: 0.46, laser: 0.45, missile: 0.41, zap: 2,
    punch: 0.88, block: 0.96, boom0: 0.49, boom1: 0.42, boom2: 1.1, bomb: 0.85, hurt: 0.7, shieldbreak: 1.7, super: 0.32, beam: 0.16, warn: 0.27, phase: 0.31,
    charge: 0.3, servo: 0.2, slam: 0.89, roar: 0.3, swing: 0.64, glitch: 1.7, type: 0.86, click: 0.76, buy: 0.67, deny: 0.25, upgrade: 0.31, clear: 0.35,
  };   // level of each effect

  const tex = {};
  const bake = (name, fill) => tex[name] || (tex[name] = (() => { const n = 44100, b = Sound.K.R.ctx.createBuffer(1, n, n); fill(b.getChannelData(0), n); return b; })());
  const powder = () => bake('powder', (d, n) => { // burning powder: noise driven hard, spitting
    for (let i = 0, lp = 0, spit = 0; i < n; i++) { if (Math.random() < 0.0035) spit = Math.random(); spit *= 0.997; lp += 0.42 * (Math.random() * 2 - 1 - lp); d[i] = Math.tanh(lp * (1.6 + spit * 7)) * 0.75; }
  });
  const debris = () => bake('debris', (d, n) => { // bolts, plates and concrete coming down
    for (let k = 0; k < 90; k++) { const at = Math.random() * n | 0, len = rand(500, 4200), steel = Math.random() < 0.45, f = (steel ? rand(900, 3200) : rand(140, 700)) * 6.28 / n, vol = 0.1 + 0.9 * Math.random() ** 3; for (let i = 0; i < len; i++) d[(at + i) % n] += (Math.sin(f * i) * (steel ? 0.5 : 0.3) + Math.sin(f * 2.76 * i) * (steel ? 0.25 : 0) + rand(-0.6, 0.6) * Math.exp(-40 * i / len)) * vol * 0.6 * Math.exp(-6 * i / len); }
  });

  const rec = (v, key, t, vol, rate = 1, d, a) => v.play('D_hd', key, t, d, vol, { rate, a, r: d ? 0.05 : 0.2 }) || hiss(v, white(), t, d || 0.2, vol * 0.4, 'lowpass', 2500 * rate, 300, 1, v.out);
  const crack = (v, t, vol, rate = 1) => rec(v, 'rim', t, vol, rate, 0.05);
  const sub = (v, t, f, d, vol) => blip(v, 'sine', t, f * 3, f, d, vol, v.out, 0.004);
  const blast = (v, t, d, vol, f0, f1, speed) => hiss(v, powder(), t, d, vol, 'lowpass', f0, f1, 0.7, v.out, 0.002, speed);
  const fall = (v, t, d, vol, speed, f = 2600) => hiss(v, debris(), t, d, vol, 'lowpass', f, 700, 0.7, v.out, 0.05, speed);
  const steel = (v, t, m, vol) => v.play('D_hd', 'plate', t, 1, vol, { rate: mtof(m) / 678.6 }) || blip(v, 'sine', t, mtof(m), mtof(m), 0.5, vol * 0.6, v.out);
  function shape(p, t, d, vol, kind) { // hit, hold, swell, arch
    if (!kind) return hit(p, t, vol, d, 0.003);
    p.setValueAtTime(kind === 'swell' ? vol * 0.06 : 0, t); p.linearRampToValueAtTime(vol, t + (kind === 'hold' ? 0.02 : kind === 'swell' ? d * 0.95 : d * 0.55));
    if (kind === 'hold') p.setValueAtTime(vol, t + d - 0.06); p.linearRampToValueAtTime(0, t + d); return t + d;
  }
  function gust(v, t, d, vol, f0, f1, f2, { q = 1, kind = 'arch', buf = white() } = {}) {
    const g = v.gain(0, v.out), f = v.filter('bandpass', f0, q, g), up = kind === 'swell' ? d * 0.95 : d * 0.55, end = shape(g.gain, t, d, vol, kind); sweep(f.frequency, t, f0, f1, up); f.frequency.exponentialRampToValueAtTime(f2, end); v.noise(buf, t, end, f);
  }
  // The big brass machine: three saws and a filter that opens like a mouth.
  function braam(v, t, f0, f1, d, vol, { c0 = 3, c1 = 10, kind, am } = {}) {
    const g = v.gain(0, v.out), lp = v.filter('lowpass', f0 * c0, 1.5, g), end = shape(g.gain, t, d, vol, kind); sweep(lp.frequency, t, f0 * c0, Math.min(7000, f1 * c1), kind ? d : 0.07); if (!kind) lp.frequency.exponentialRampToValueAtTime(f1 * 2, end);
    [[1, -9], [1, 9], [1.5, 3]].forEach(([m, c]) => { const o = v.osc('sawtooth', f0 * m, t, end, lp); o.detune.value = c; if (f1 !== f0) sweep(o.frequency, t, f0 * m, f1 * m, d); });
    if (am) v.osc('triangle', am, t, end, v.gain(vol * 0.5, g.gain));
  }

  const fx = {
    shoot(v, t, { p }) { hiss(v, powder(), t, 0.055, 2, 'bandpass', 950 * p, 480, 1, v.out); blip(v, 'sine', t, 400 * p, 130 * p, 0.06, 0.8, v.out); },
    hit(v, t, { p }) { rec(v, 'steel', t, 0.7, 0.62 * p, 0.012); hiss(v, powder(), t, 0.04, 0.6, 'lowpass', 1500 * p, 500, 0.7, v.out); },
    graze(v, t, { p }) { gust(v, t, 0.085, 1, 1750 * p, 1500 * p, 850 * p, { q: 6 }); },
    bolt(v, t, { p }) { rec(v, 'steel', t, 0.8, 1.85 * p, 0.03); blip(v, 'sine', t + 0.018, 1760 * p, 1760 * p, 0.06, 0.35, v.out); },
    pixel(v, t, { verb }) { steel(v, t, 81, 0.8); steel(v, t + 0.06, 86, 0.9); verb(0.3); },
    dash(v, t, { p, verb }) { gust(v, t, 0.24, 2.2, 260 * p, 1500 * p, 600 * p, { q: 1.1 }); sub(v, t, 48 * p, 0.14, 0.5); verb(0.15); },
    ready(v, t) { rec(v, 'side', t, 0.35, 2, 0.04); blip(v, 'sine', t + 0.03, 880, 880, 0.12, 0.6, v.out); },
    perfect(v, t, { verb }) { sub(v, t, 55, 0.25, 0.6); [74, 81, 86].forEach((m, i) => steel(v, t + i * 0.055, m, 0.7 + i * 0.12)); rec(v, 'anvil', t + 0.11, 0.18, 0.8); gust(v, t, 0.2, 0.6, 500, 2600, 2000); verb(0.45); },
    tier(v, t, { verb }) { steel(v, t, 79, 0.8); steel(v, t + 0.07, 84, 1); sub(v, t, 65, 0.15, 0.4); verb(0.35); },
    laser(v, t, { p, verb }) { braam(v, t, 660 * p, 98 * p, 0.2, 0.6, { c0: 5, c1: 6 }); hiss(v, powder(), t, 0.06, 0.6, 'bandpass', 2200 * p, 900, 1, v.out); sub(v, t, 60, 0.12, 0.5); verb(0.15); },
    missile(v, t, { p, verb }) { rec(v, 'side', t, 0.8, 0.9 * p, 0.12); gust(v, t, 0.48, 1.6, 300 * p, 1100 * p, 450 * p, { q: 0.8, buf: powder() }); sub(v, t, 55 * p, 0.3, 0.5); verb(0.25); },
    zap(v, t, { p }) { for (let i = 0; i < 3; i++) hiss(v, powder(), t + i * 0.036 + rand(0, 0.01), 0.05, 1 - i * 0.2, 'bandpass', rand(1300, 2400) * p, 900, 2.5, v.out, 0.001, 1.6); blip(v, 'sawtooth', t, 230 * p, 90 * p, 0.12, 0.3, v.filter('lowpass', 1800, 2, v.out)); },
    punch(v, t, { p }) { crack(v, t, 0.5, 0.6 * p); rec(v, 'tom', t, 1, 1.05 * p, 0.14); rec(v, 'steel', t, 0.35, 0.45 * p, 0.1); sub(v, t, 45 * p, 0.16, 0.7); blast(v, t, 0.1, 0.8, 2400, 400); },
    block(v, t, { p }) { rec(v, 'steel', t, 0.9, 0.8 * p, 0.16); rec(v, 'side', t, 0.4, 1.5 * p, 0.05); },
    boom0(v, t, { p }) { crack(v, t, 0.5, 0.65 * p); blast(v, t, 0.3, 1.2, 3000 * p, 260); sub(v, t, 44 * p, 0.2, 0.9); },
    boom1(v, t, { p, verb }) { crack(v, t, 0.7, 0.5 * p); rec(v, 'cannon', t, 1, 1.15 * p, 0.45); blast(v, t, 0.7, 1.8, 3600 * p, 170); sub(v, t, 34 * p, 0.45, 0.9); fall(v, t + 0.1, 0.6, 1.1, 0.9 * p); verb(0.35); },
    boom2(v, t, { p, verb }) { // hull, magazine, and then the long way down
      crack(v, t, 0.9, 0.4); rec(v, 'cannon', t, 1.2, 0.8 * p); rec(v, 'crash', t, 0.45, 0.55, 1.4); blast(v, t, 1.6, 1.9, 4200 * p, 110); sub(v, t, 28, 1.1, 1.3);
      rec(v, 'cannon', t + 0.3, 1, 0.65); blast(v, t + 0.3, 1.1, 1.4, 2000, 120, 0.6); rec(v, 'steel', t + 0.3, 0.5, 0.35, 0.8); fall(v, t + 0.45, 1.3, 1.8, 0.7); braam(v, t, 73.4, 36.7, 1.2, 0.35); verb(0.5);
    },
    bomb(v, t, { verb }) { gust(v, t, 0.21, 1.4, 200, 2600, 2200, { kind: 'swell' }); sub(v, t, 60, 0.2, 0.5); const T = t + 0.23; crack(v, T, 1, 0.45); rec(v, 'cannon', T, 1.3, 0.7); rec(v, 'gong', T, 0.45, 0.6, 1.1); blast(v, T, 1.5, 2.2, 5500, 90); sub(v, T, 27, 1.3, 1.5); fall(v, T + 0.3, 1, 1.2, 0.8); verb(0.55); },
    hurt(v, t, { p, verb }) { crack(v, t, 1.2, 0.8); rec(v, 'steel', t, 1.1, 0.5 * p, 0.35); rec(v, 'groan', t, 0.5, 0.55 * p, 0.3); braam(v, t, 233 * p, 104 * p, 0.42, 1, { c0: 8, c1: 9 }); blast(v, t, 0.25, 1.2, 3200, 500); sub(v, t, 42, 0.25, 0.7); verb(0.2); },
    shieldbreak(v, t, { p, verb }) { crack(v, t, 0.6, 1.1); [1.5, 1.13, 0.84].forEach((r, i) => rec(v, 'steel', t + i * 0.055, 1.1, r * p, 0.4)); rec(v, 'anvil', t, 0.35, 0.6); hiss(v, debris(), t, 0.6, 3, 'bandpass', 1700, 1200, 0.5, v.out, 0.002, 1.4); sub(v, t, 45, 0.25, 0.3); verb(0.4); },
    super(v, t, { verb }) { gust(v, t, 0.4, 1, 250, 2600, 2200, { kind: 'swell' }); [62, 69, 74, 81].forEach((m, i) => steel(v, t + i * 0.09, m, 0.55 + i * 0.08)); const T = t + 0.38; crack(v, T, 0.4, 0.6); rec(v, 'cannon', T, 0.7, 1); braam(v, T, 73.4, 73.4, 0.95, 0.7, { c0: 8, c1: 26 }); braam(v, T, 146.8, 146.8, 0.9, 0.8, { c0: 5, c1: 16 }); steel(v, T, 86, 1.1); sub(v, T, 36.7, 0.6, 0.45); verb(0.5); },
    beam(v, t, { p }) { braam(v, t, 73 * p, 74 * p, 0.47, 0.8, { kind: 'hold', c0: 14, c1: 17, am: 29 }); gust(v, t, 0.47, 1.2, 900, 1300, 1000, { kind: 'hold', q: 0.8, buf: powder() }); blip(v, 'sine', t, 587 * p, 580 * p, 0.47, 0.2, v.out, 0.05); },
    warn(v, t, { verb }) { // a ship's horn with somebody in a hurry on the button
      [0, 0.21, 0.42].forEach((s, i) => braam(v, t + s, i === 1 ? 175 : 220, i === 1 ? 175 : 220, i === 2 ? 0.34 : 0.17, 1, { kind: 'hold', c0: 7, c1: 9 })); rec(v, 'plate', t, 0.7, 0.86, 0.5); rec(v, 'plate', t + 0.42, 0.6, 0.86, 0.5); sub(v, t, 55, 0.4, 0.5); verb(0.35);
    },
    phase(v, t, { verb }) { gust(v, t, 0.6, 1.8, 160, 1900, 1500, { kind: 'swell', buf: powder() }); rec(v, 'groan', t, 0.5, 0.4, 0.6, 0.5); const T = t + 0.6; crack(v, T, 0.8, 0.45); rec(v, 'cannon', T, 1.2, 0.8); rec(v, 'gong', T, 0.5, 0.55, 0.9); braam(v, T, 58, 58, 0.9, 1, { c0: 5, c1: 16 }); sub(v, T, 29, 0.8, 1.2); blast(v, T, 0.5, 1.2, 3000, 250); verb(0.5); },
    charge(v, t, { p, verb }) { braam(v, t, 73 * p, 440 * p, 0.72, 1, { kind: 'swell', c0: 4, c1: 7 }); rec(v, 'groan', t, 0.45, 0.5 * p, 0.66, 0.6); gust(v, t, 0.72, 1.4, 350, 2600, 2400, { kind: 'swell', q: 1.4 }); blip(v, 'triangle', t, 220 * p, 1319 * p, 0.72, 0.25, v.out, 0.55); verb(0.2); },
    servo(v, t, { p, verb }) { braam(v, t, 62 * p, 104 * p, 0.4, 0.8, { kind: 'hold', c0: 11, c1: 12, am: 37 }); gust(v, t, 0.4, 1, 900 * p, 1500 * p, 1700 * p, { kind: 'hold', q: 5, buf: powder() }); rec(v, 'groan', t, 0.3, 0.42 * p, 0.35, 0.06); rec(v, 'steel', t + 0.41, 1, 0.55 * p, 0.2); rec(v, 'side', t + 0.41, 0.8, 1, 0.08); verb(0.2); },
    slam(v, t, { p, verb }) { crack(v, t, 0.8, 0.5); rec(v, 'cannon', t, 1.2, 0.95 * p, 0.6); rec(v, 'plate', t, 0.9, 0.22 * p, 0.5); rec(v, 'steel', t, 0.7, 0.38 * p, 0.5); blast(v, t, 0.45, 1.5, 2400, 200); sub(v, t, 31 * p, 0.6, 1.1); fall(v, t + 0.08, 0.5, 1.4, 0.8); verb(0.4); },
    roar(v, t, { p, verb }) { // bowed steel for the throat, an engine for the chest
      rec(v, 'groan', t, 0.75, 0.36 * p, 0.95, 0.09); rec(v, 'groan', t, 0.5, 0.53 * p, 0.9, 0.12); braam(v, t, 98 * p, 55 * p, 1.05, 1.3, { kind: 'hold', c0: 7, c1: 7, am: 26 }); gust(v, t, 1, 1.8, 380, 900, 300, { q: 0.9, buf: powder() }); sub(v, t, 36, 0.8, 0.6); verb(0.45);
    },
    swing(v, t, { p, verb }) { gust(v, t, 0.43, 2.6, 180 * p, 1100 * p, 260 * p, { q: 1.2 }); gust(v, t, 0.43, 1.6, 70, 180, 60, { q: 1.5 }); rec(v, 'groan', t + 0.05, 0.12, 0.45 * p, 0.25, 0.12); verb(0.2); },
    glitch(v, t, { p }) { // the feed tears
      const key = ['crash', 'groan', 'gong'][rand(0, 3) | 0], r = rand(0.5, 1.5) * p; [0, 0.03, 0.06, 0.13, 0.17].forEach(s => rec(v, key, t + s, rand(0.5, 1), r, 0.005)); hiss(v, powder(), t, 0.24, 0.8, 'bandpass', rand(600, 2600), rand(300, 1500), 3, v.out, 0.002, 0.3); blip(v, 'square', t + 0.09, 98, 49, 0.12, 0.2, v.out);
    },
    type(v, t, { p }) { rec(v, 'side', t, 0.7, 2.4 * p, 0.008); hiss(v, white(), t, 0.012, 0.3, 'bandpass', 1800, 1500, 1, v.out); },
    click(v, t, { p }) { rec(v, 'side', t, 0.7, 1.7 * p, 0.025); blip(v, 'sine', t, 440 * p, 330 * p, 0.04, 0.4, v.out); },
    buy(v, t, { verb }) { rec(v, 'side', t, 0.5, 1.3, 0.06); steel(v, t + 0.04, 81, 0.7); steel(v, t + 0.12, 86, 1); verb(0.3); },
    deny(v, t, { verb }) { braam(v, t, 196, 196, 0.1, 0.9, { kind: 'hold', c0: 8, c1: 8 }); braam(v, t + 0.13, 147, 131, 0.22, 1.1, { c0: 8, c1: 14 }); rec(v, 'side', t + 0.13, 0.5, 0.7, 0.1); verb(0.12); },
    upgrade(v, t, { verb }) { // held breath, impact, and the whole hall answers
      gust(v, t, 0.44, 1.5, 200, 3200, 2800, { kind: 'swell', q: 1.3 }); braam(v, t, 73.4, 73.4, 0.44, 0.55, { kind: 'swell', c0: 2, c1: 16 }); [62, 69, 74, 81].forEach((m, i) => steel(v, t + i * 0.095, m, 0.4 + i * 0.08));
      const T = t + 0.44; crack(v, T, 0.5, 0.55); rec(v, 'cannon', T, 1, 0.9, 0.8); rec(v, 'crash', T, 0.3, 0.8); sub(v, T, 36.7, 0.8, 0.6); braam(v, T, 73.4, 73.4, 1.3, 0.75, { c0: 8, c1: 30 }); braam(v, T, 146.8, 146.8, 1.25, 1, { c0: 5, c1: 17 });
      [[0, 86], [0.13, 81], [0.26, 88], [0.39, 93]].forEach(([s, m]) => steel(v, T + s, m, 0.9)); verb(0.6);
    },
    clear(v, t, { verb }) { rec(v, 'cannon', t, 0.8, 1.2, 0.3); rec(v, 'side', t, 0.7, 0.8, 0.1); [74, 79, 81].forEach((m, i) => steel(v, t + 0.11 + i * 0.09, m, 0.7)); braam(v, t + 0.4, 146.8, 146.8, 0.75, 0.9, { c0: 5, c1: 13 }); steel(v, t + 0.4, 86, 1); sub(v, t + 0.4, 73.4, 0.4, 0.5); verb(0.45); },
  };

  Sound.fx(4, { banks: ['D_hd'], ...Object.fromEntries(Object.entries(fx).map(([k, f]) => [k, (v, t, q) => { v.out.gain.value *= MIX[k] ?? 1; f(v, t, q); }])) });
}
