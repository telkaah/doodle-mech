// Effects of era 3, 32-bit 1996: the disc has room for real recordings. Drums, cymbals and brake drums layered with
// crunchy noise and falling rubble, round low end, resonant filters for the machines, and everything stands in a room.
{
  const { mtof, rand, hit, sweep, blip, hiss } = Sound.K, white = () => Sound.K.R.white;
  const MIX = {
    shoot: 0.37, hit: 1.2, graze: 0.91, bolt: 0.48, pixel: 0.24, dash: 0.54, ready: 0.2, perfect: 0.24, tier: 0.23, laser: 0.38, missile: 0.44, zap: 0.48,
    punch: 0.95, block: 0.81, boom0: 0.72, boom1: 0.74, boom2: 1.8, bomb: 1.3, hurt: 1.2, shieldbreak: 1.4, super: 0.55, beam: 0.25, warn: 0.42, phase: 0.64,
    charge: 0.37, servo: 0.24, slam: 1.2, roar: 0.79, swing: 0.81, glitch: 1.3, type: 1.2, click: 0.77, buy: 0.29, deny: 0.28, upgrade: 0.73, clear: 0.74,
  };   // level of each effect

  const tex = {};
  const bake = (name, fill) => tex[name] || (tex[name] = (() => { const n = 44100, b = Sound.K.R.ctx.createBuffer(1, n, n); fill(b.getChannelData(0), n); return b; })());
  const crunch = () => bake('crunch', (d, n) => { // noise torn into uneven lumps and pushed into the tape
    for (let i = 0, a = 1, to = 1, left = 0, lp = 0; i < n; i++) { if (left-- <= 0) { left = rand(60, 700); to = rand(0.15, 1) ** 1.5; } a += (to - a) * 0.02; lp += 0.5 * (Math.random() * 2 - 1 - lp); d[i] = Math.tanh(lp * a * 4) * 0.8; }
  });
  const rubble = () => bake('rubble', (d, n) => { // stones and splinters, each with its own little tone
    for (let k = 0; k < 130; k++) { const at = Math.random() * n | 0, len = rand(300, 2600), f = rand(220, 2300) * 6.28 / n, vol = 0.15 + 0.85 * Math.random() ** 3; for (let i = 0; i < len; i++) d[(at + i) % n] += (Math.sin(f * i) * 0.6 + rand(-0.5, 0.5)) * vol * 0.7 * Math.exp(-6 * i / len); }
  });

  const rec = (v, key, t, vol, rate = 1, d, start) => v.play('D_cd', key, t, d, vol, { rate, start, r: d ? 0.04 : 0.15 }) || hiss(v, white(), t, d || 0.2, vol * 0.4, 'lowpass', 2500 * rate, 300, 1, v.out);
  const low = (v, t, f, d, vol) => blip(v, 'sine', t, f * 2.8, f, d, vol, v.out, 0.003);
  const grit = (v, t, d, vol, f0, f1, buf = crunch(), speed) => hiss(v, buf, t, d, vol, 'lowpass', f0, f1, 0.8, v.out, 0.003, speed);
  // A mono synth: two saws through a filter that sings. o: q, c0 → c1 cutoff as a multiple of the note, swell / hold
  function synth(v, t, f0, f1, d, vol, { q = 6, c0 = 6, c1 = 1.5, swell, hold, am, wave = 'sawtooth' } = {}) {
    const g = v.gain(0, v.out), lp = v.filter('lowpass', f0 * c0, q, g), end = swell || hold ? t + d : hit(g.gain, t, vol, d, 0.002);
    if (swell || hold) { g.gain.setValueAtTime(hold ? 0 : vol * 0.1, t); g.gain.linearRampToValueAtTime(vol, t + (hold ? 0.015 : d * 0.95)); if (hold) g.gain.setValueAtTime(vol, end - 0.05); g.gain.linearRampToValueAtTime(0, end); }
    sweep(lp.frequency, t, Math.min(9000, f0 * c0), Math.min(9000, f1 * c1), d);
    for (const c of [-8, 8]) { const o = v.osc(wave, f0, t, end, lp); o.detune.value = c; if (f1 !== f0) sweep(o.frequency, t, f0, f1, d); }
    if (am) v.osc('sawtooth', am, t, end, v.gain(vol * 0.45, g.gain));
  }
  const pluck = (v, t, m, d, vol) => synth(v, t, mtof(m), mtof(m), d, vol, { q: 3, c0: 3.6, c1: 1 });
  function gust(v, t, d, vol, f0, f1, f2, up, buf = white(), q = 1) {
    const g = v.gain(0, v.out), f = v.filter('bandpass', f0, q, g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + d * up); g.gain.linearRampToValueAtTime(0, t + d);
    sweep(f.frequency, t, f0, f1, d * up); f.frequency.exponentialRampToValueAtTime(f2, t + d); v.noise(buf, t, t + d, f);
  }

  const fx = {
    shoot(v, t, { p }) { hiss(v, white(), t, 0.05, 0.9, 'bandpass', 1100 * p, 380, 1.2, v.out); blip(v, 'triangle', t, 300 * p, 120 * p, 0.06, 0.8, v.out); },
    hit(v, t, { p }) { rec(v, 'clang', t, 0.4, 0.42 * p, 0.03); hiss(v, crunch(), t, 0.045, 0.8, 'lowpass', 1700 * p, 500, 0.8, v.out); },
    graze(v, t, { p }) { gust(v, t, 0.085, 1, 1700 * p, 1500 * p, 900 * p, 0.4, white(), 3); },
    bolt(v, t, { p }) { blip(v, 'triangle', t, 1175 * p, 1175 * p, 0.07, 0.8, v.out); blip(v, 'sine', t + 0.02, 1760 * p, 1760 * p, 0.06, 0.5, v.out); },
    pixel(v, t, { verb }) { pluck(v, t, 81, 0.16, 0.7); pluck(v, t + 0.055, 86, 0.4, 0.9); verb(0.3); },
    dash(v, t, { p, verb }) { gust(v, t, 0.21, 1.8, 420 * p, 2100 * p, 900 * p, 0.4, white(), 1.6); low(v, t, 65 * p, 0.12, 0.35); verb(0.15); },
    ready(v, t) { pluck(v, t, 74, 0.08, 0.6); pluck(v, t + 0.05, 81, 0.14, 0.7); },
    perfect(v, t, { verb }) { rec(v, 'ring', t, 0.4, 1.5); [74, 81, 86, 88].forEach((m, i) => pluck(v, t + i * 0.055, m, i === 3 ? 0.7 : 0.2, 0.7 + i * 0.1)); verb(0.4); },
    tier(v, t, { verb }) { pluck(v, t, 79, 0.18, 0.8); pluck(v, t + 0.07, 84, 0.45, 1); verb(0.3); },
    laser(v, t, { p, verb }) { synth(v, t, 880 * p, 110 * p, 0.2, 0.8, { q: 9, c0: 4, c1: 2 }); hiss(v, white(), t, 0.03, 0.4, 'bandpass', 2400, 1200, 1, v.out); verb(0.12); },
    missile(v, t, { p, verb }) { rec(v, 'thud', t, 0.5, 1.6 * p, 0.12); gust(v, t, 0.42, 1.7, 260 * p, 1300 * p, 700 * p, 0.35, crunch(), 0.8); low(v, t, 70 * p, 0.3, 0.3); verb(0.2); },
    zap(v, t, { p }) { synth(v, t, 370 * p, 196 * p, 0.14, 0.7, { q: 8, c0: 6, c1: 4, am: 58 }); hiss(v, crunch(), t, 0.1, 0.6, 'bandpass', 2600 * p, 1300, 2, v.out, 0.001, 1.6); },
    punch(v, t, { p }) { rec(v, 'thud', t, 0.9, 1.25 * p, 0.18); rec(v, 'clang', t, 0.6, 0.55 * p, 0.1); grit(v, t, 0.1, 0.7, 1900, 300); },
    block(v, t, { p }) { rec(v, 'ring', t, 0.9, 1.3 * p, 0.12); rec(v, 'clang', t, 0.4, 0.36 * p, 0.09); blip(v, 'triangle', t, 620 * p, 590 * p, 0.1, 0.35, v.out); },
    boom0(v, t, { p }) { rec(v, 'snare', t, 0.6, 0.6 * p, 0.16); grit(v, t, 0.28, 1, 2600 * p, 260); low(v, t, 50 * p, 0.17, 0.8); },
    boom1(v, t, { p, verb }) { rec(v, 'blast', t, 0.9, 1.25 * p, 0.4); grit(v, t, 0.5, 1.1, 2700 * p, 170); grit(v, t + 0.07, 0.6, 1, 2200, 700, rubble(), 0.9); low(v, t, 40 * p, 0.4, 0.8); verb(0.25); },
    boom2(v, t, { p, verb }) { // the wall goes, then the floor, then the bits come down
      rec(v, 'blast', t, 1.1, 0.85 * p); rec(v, 'crash', t, 0.6, 0.5); grit(v, t, 1.1, 1.3, 3000 * p, 110); low(v, t, 33, 0.9, 1.1);
      rec(v, 'blast', t + 0.34, 0.9, 0.7); grit(v, t + 0.34, 0.9, 1, 1800, 100, crunch(), 0.6); grit(v, t + 0.25, 1.25, 1.6, 2400, 600, rubble(), 0.7); verb(0.4);
    },
    bomb(v, t, { verb }) { gust(v, t, 0.23, 1.2, 250, 3000, 2500, 0.96, white(), 1.4); const T = t + 0.22; rec(v, 'blast', T, 1.2, 0.8); rec(v, 'gong', T, 0.6, 0.6, 1.4); rec(v, 'crash', T, 0.5, 0.8); grit(v, T, 1.2, 1.3, 4200, 90); low(v, T, 32, 1, 1.2); grit(v, T + 0.2, 0.9, 1, 2400, 600, rubble(), 0.8); verb(0.45); },
    hurt(v, t, { p, verb }) { synth(v, t, 466 * p, 82 * p, 0.4, 0.9, { q: 8, c0: 6, c1: 6 }); rec(v, 'clang', t, 1, 0.6); rec(v, 'thud', t, 0.7, 1.1, 0.25); grit(v, t, 0.22, 1, 3000, 500); verb(0.2); },
    shieldbreak(v, t, { p, verb }) { rec(v, 'clash', t, 0.8, 1.35 * p, 0.3); hiss(v, rubble(), t + 0.02, 0.5, 2.4, 'highpass', 1500, 900, 0.7, v.out, 0.002, 2.6); rec(v, 'ring', t, 0.7, 1.4 * p); rec(v, 'ring', t + 0.07, 0.6, 1.05 * p); synth(v, t, 880 * p, 220 * p, 0.35, 0.35, { q: 4, c0: 4, c1: 3 }); verb(0.35); },
    super(v, t, { verb }) { [62, 69, 74, 76, 81, 86].forEach((m, i) => pluck(v, t + i * 0.06, m, 0.22, 0.6 + i * 0.05)); synth(v, t, 147, 147, 0.36, 0.45, { swell: 1, c0: 2, c1: 14, q: 5 }); const T = t + 0.36; rec(v, 'clash', T, 0.4, 0.8); [62, 74, 81, 88].forEach(m => synth(v, T, mtof(m), mtof(m), 0.8, 0.4, { q: 1.5, c0: 5, c1: 2 })); low(v, T, 73, 0.4, 0.5); verb(0.5); },
    beam(v, t, { p }) { synth(v, t, 110 * p, 112 * p, 0.47, 0.6, { hold: 1, q: 9, c0: 7, c1: 11, am: 27 }); synth(v, t, 220 * p, 224 * p, 0.47, 0.35, { hold: 1, q: 3, c0: 6, c1: 6 }); gust(v, t, 0.47, 0.8, 1300, 1600, 1400, 0.15, crunch()); },
    warn(v, t, { verb }) { [0, 0.2, 0.4].forEach(s => { synth(v, t + s, 294, 440, 0.18, 0.8, { hold: 1, q: 3, c0: 5, c1: 5 }); }); synth(v, t, 110, 110, 0.58, 0.3, { hold: 1, q: 2, c0: 8, c1: 8 }); rec(v, 'ring', t, 0.7, 0.8); verb(0.25); },
    phase(v, t, { verb }) { gust(v, t, 0.62, 1.5, 220, 2400, 2000, 0.96, crunch(), 1.2); synth(v, t, 55, 220, 0.6, 0.6, { swell: 1, q: 9, c0: 4, c1: 14 }); const T = t + 0.6; rec(v, 'blast', T, 1.1, 0.9); rec(v, 'gong', T, 0.9, 0.5, 1.2); rec(v, 'clang', T, 0.6, 0.4, 0.7); grit(v, T, 0.5, 1, 2600, 200); low(v, T, 37, 0.6, 0.9); verb(0.4); },
    charge(v, t, { p, verb }) { synth(v, t, 87 * p, 698 * p, 0.72, 0.9, { swell: 1, q: 9, c0: 4, c1: 5 }); synth(v, t, 131 * p, 1047 * p, 0.72, 0.35, { swell: 1, q: 3, c0: 3, c1: 3, am: 24 }); gust(v, t, 0.72, 1, 400, 2600, 2400, 0.96); verb(0.15); },
    servo(v, t, { p, verb }) { synth(v, t, 98 * p, 185 * p, 0.4, 0.8, { hold: 1, q: 6, c0: 7, c1: 7, am: 33 }); blip(v, 'triangle', t, 780 * p, 1480 * p, 0.42, 0.22, v.out, 0.03); rec(v, 'ratchet', t, 0.35, 0.6 * p, 0.35); rec(v, 'clang', t + 0.41, 0.9, 0.6 * p, 0.18); rec(v, 'thud', t + 0.41, 0.5, 1.8, 0.1); verb(0.15); },
    slam(v, t, { p, verb }) { rec(v, 'blast', t, 1.2, 1.05 * p, 0.45); rec(v, 'clang', t, 0.9, 0.42 * p, 0.7); grit(v, t, 0.4, 1.4, 2200, 160); grit(v, t + 0.06, 0.5, 1.3, 1800, 600, rubble(), 0.7); low(v, t, 35 * p, 0.55, 0.9); verb(0.3); },
    roar(v, t, { p, verb }) { // a throat made of metal: gong and saws through two formants
      const g = v.gain(0, v.out), a = v.filter('bandpass', 480, 2.2, g), b = v.filter('bandpass', 1150, 3, g), end = t + 1.05; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(2.2, t + 0.1); g.gain.linearRampToValueAtTime(1.8, t + 0.6); g.gain.linearRampToValueAtTime(0, end);
      a.frequency.setValueAtTime(320, t); a.frequency.linearRampToValueAtTime(680, t + 0.22); a.frequency.linearRampToValueAtTime(330, end); b.frequency.setValueAtTime(900, t); b.frequency.linearRampToValueAtTime(1500, t + 0.25); b.frequency.linearRampToValueAtTime(800, end);
      const o = v.osc('sawtooth', 100 * p, t, end, a), o2 = v.osc('sawtooth', 73 * p, t, end, a); o.connect(b); sweep(o.frequency, t, 118 * p, 66 * p, 1); sweep(o2.frequency, t, 83 * p, 49 * p, 1); v.noise(crunch(), t, end, a, 0.6).connect(b); v.osc('sawtooth', 27, t, end, v.gain(0.8, g.gain));
      rec(v, 'gong', t, 0.5, 0.45 * p, 0.9); low(v, t, 45, 0.8, 0.5); verb(0.3);
    },
    swing(v, t, { p, verb }) { gust(v, t, 0.42, 2.2, 240 * p, 1500 * p, 320 * p, 0.55, white(), 1.6); gust(v, t, 0.42, 1.2, 90, 240, 80, 0.55, white(), 2); verb(0.15); },
    glitch(v, t, { p }) { // the laser loses the track: one scrap of sound, again and again
      const key = ['crash', 'snare', 'clang'][rand(0, 3) | 0], from = rand(0, 0.1), r = rand(0.7, 1.4) * p; for (let i = 0; i < 5; i++) rec(v, key, t + i * 0.047, 0.9, r, 0.012, from); synth(v, t, 233 * p, 233 * p, 0.235, 0.1, { hold: 1, q: 6, c0: 8, c1: 3 });
    },
    type(v, t, { p }) { hiss(v, white(), t, 0.018, 1, 'bandpass', 1500 * p, 1100, 1.5, v.out); blip(v, 'sine', t, 420 * p, 300, 0.02, 0.4, v.out); },
    click(v, t, { p }) { blip(v, 'triangle', t, 520 * p, 390 * p, 0.045, 0.8, v.out); hiss(v, white(), t, 0.015, 0.5, 'bandpass', 1700, 1300, 1.5, v.out); },
    buy(v, t, { verb }) { rec(v, 'ring', t, 0.45, 2.2, 0.1); pluck(v, t + 0.03, 81, 0.18, 0.8); pluck(v, t + 0.11, 86, 0.45, 1); verb(0.3); },
    deny(v, t, { verb }) { synth(v, t, 147, 139, 0.12, 0.8, { q: 6, c0: 8, c1: 4 }); synth(v, t + 0.12, 110, 98, 0.22, 1, { q: 6, c0: 8, c1: 3 }); verb(0.1); },
    upgrade(v, t, { verb }) { // the filter opens, the chord lands, the room lights up
      gust(v, t, 0.44, 0.9, 300, 3600, 3000, 0.96, white(), 1.2); synth(v, t, 73.4, 73.4, 0.44, 0.6, { swell: 1, q: 8, c0: 3, c1: 40 });
      [62, 69, 74, 76, 81, 86].forEach((m, i) => pluck(v, t + i * 0.07, m, 0.2, 0.5 + i * 0.07));
      const T = t + 0.43; rec(v, 'blast', T, 0.5, 1.3, 0.3); rec(v, 'crash', T, 0.32, 0.9); low(v, T, 73.4, 0.6, 0.7);
      [62, 69, 76, 81].forEach(m => synth(v, T, mtof(m), mtof(m), 1.05, 0.42, { q: 1.5, c0: 7, c1: 1.5 })); [[0.1, 86], [0.2, 88], [0.3, 93]].forEach(([s, m]) => pluck(v, T + s, m, 0.5, 0.45)); verb(0.55);
    },
    clear(v, t, { verb }) { rec(v, 'thud', t, 0.9, 1.1, 0.25); rec(v, 'snare', t, 0.5, 0.7, 0.15); [74, 79, 81].forEach((m, i) => pluck(v, t + 0.1 + i * 0.09, m, 0.2, 0.8)); [62, 74, 81, 86].forEach(m => synth(v, t + 0.38, mtof(m), mtof(m), 0.6, 0.45, { q: 1.5, c0: 6, c1: 2 })); verb(0.4); },
  };

  Sound.fx(3, { banks: ['D_cd'], ...Object.fromEntries(Object.entries(fx).map(([k, f]) => [k, (v, t, q) => { v.out.gain.value *= MIX[k] ?? 1; f(v, t, q); }])) });
}
