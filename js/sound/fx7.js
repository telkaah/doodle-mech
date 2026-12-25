// Effects of era 7, Ink today: the drummer of the band watches the screen and plays along. Brushes and rims for the small
// things, chokes and fills for the explosions, the horn section for the big moments, and ink that splashes everywhere.
{
  const { mtof, rand, hit, sweep, blip, hiss } = Sound.K, white = () => Sound.K.R.white;
  const MIX = {
    shoot: 0.29, hit: 0.65, graze: 0.61, bolt: 0.37, pixel: 0.22, dash: 0.32, ready: 0.8, perfect: 0.25, tier: 0.22, laser: 0.44, missile: 0.36, zap: 0.93,
    punch: 0.93, block: 1.2, boom0: 0.75, boom1: 0.67, boom2: 1.2, bomb: 0.76, hurt: 1.5, shieldbreak: 0.78, super: 0.7, beam: 0.7, warn: 0.94, phase: 0.61,
    charge: 1, servo: 0.93, slam: 1, roar: 1.2, swing: 0.35, glitch: 0.66, type: 1.5, click: 1.1, buy: 0.32, deny: 0.74, upgrade: 0.72, clear: 0.77,
  };   // level of each effect

  const tex = {};
  const bake = (name, fill) => tex[name] || (tex[name] = (() => { const n = 44100, b = Sound.K.R.ctx.createBuffer(1, n, n); fill(b.getChannelData(0), n); return b; })());
  const brush = () => bake('brush', (d, n) => { // wire on a coated head: many soft ticks in a hiss
    for (let i = 0, lp = 0, a = 0; i < n; i++) { if (Math.random() < 0.012) a = rand(0.5, 1); a *= 0.996; lp += 0.4 * (Math.random() * 2 - 1 - lp); d[i] = lp * (0.35 + a) * 1.5; }
  });
  const wet = () => bake('wet', (d, n) => { // drops and bubbles, each a tiny chirp upwards
    for (let k = 0; k < 190; k++) { const at = Math.random() * n | 0, len = rand(350, 2200), f = rand(180, 1100), up = rand(0.3, 1.4), vol = 0.15 + 0.85 * Math.random() ** 2; for (let i = 0, ph = 0; i < len; i++) { ph += f * (1 + up * i / len) * 6.283 / n; d[(at + i) % n] += Math.sin(ph) * vol * 0.6 * Math.min(1, i / 60) * Math.exp(-5 * i / len); } }
  });

  const rec = (v, key, t, vol, rate = 1, d, o) => v.play('D_jazz', key, t, d, vol, { rate, r: d === undefined ? 0.2 : d < 0.05 ? 0.03 : 0.06, ...o }) || hiss(v, white(), t, d || 0.15, vol * 0.4, 'lowpass', 3000 * rate, 400, 1, v.out);
  const splat = (v, t, d, vol, f = 1500) => { hiss(v, wet(), t, d, vol * 1.6, 'lowpass', f * 1.6, f * 0.8, 0.7, v.out, 0.002); hiss(v, brush(), t, d * 0.4, vol, 'lowpass', f, 250, 1.2, v.out, 0.002); };
  const swish = (v, t, d, vol, f0, f1, f2, q = 0.8, up = 0.5) => {
    const g = v.gain(0, v.out), f = v.filter('bandpass', f0, q, g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + d * up); g.gain.linearRampToValueAtTime(0, t + d);
    sweep(f.frequency, t, f0, f1, d * up); f.frequency.exponentialRampToValueAtTime(f2, t + d); v.noise(brush(), t, t + d, f);
  };
  const drop = (v, t, f0, f1, d, vol) => blip(v, 'sine', t, f0, f1, d, vol, v.out, 0.004);
  const kick = (v, t, f, d, vol) => blip(v, 'sine', t, f * 2.4, f, d, vol, v.out, 0.003);
  const vibes = (v, t, m, d, vol) => { blip(v, 'sine', t, mtof(m), mtof(m), d, vol, v.out, 0.002); blip(v, 'sine', t, mtof(m) * 4, mtof(m) * 4, d * 0.3, vol * 0.3, v.out, 0.001); };
  // The horn section. fall: semitones the notes tumble at the end; from: semitones they scoop up from.
  function horns(v, t, notes, d, vol, { fall = 0, from = 0, bank = 'D_brass', dest } = {}) {
    for (const m of notes) {
      const n = v.play(bank, m, t, d, vol, { r: fall ? 0.22 : 0.09, dest }); if (!n) { blip(v, 'sawtooth', t, mtof(m), mtof(m), d, vol * 0.3, v.filter('lowpass', 1500, 1, dest || v.out)); continue; }
      const r = n.playbackRate.value;
      if (from) { n.playbackRate.setValueAtTime(r * 2 ** (from / 12), t); n.playbackRate.exponentialRampToValueAtTime(r, t + 0.07); }
      if (fall) { n.playbackRate.setValueAtTime(r, t + d * 0.55); n.playbackRate.exponentialRampToValueAtTime(r * 2 ** (fall / 12), t + d + 0.22); }
    }
  }
  // One player with a plunger mute: a buzz whose mouth opens and closes. wah: list of [seconds, frequency]; flutter in hz
  function plunger(v, t, f0, f1, d, vol, wah, { flutter, swell } = {}) {
    const g = v.gain(0, v.out), f = v.filter('bandpass', wah[0][1], 1.7, g), o = v.osc('sawtooth', f0, t, t + d, f), o2 = v.osc('sawtooth', f0 / 2, t, t + d, v.gain(0.4, f));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * (swell ? 0.15 : 1), t + 0.015); g.gain.linearRampToValueAtTime(vol, t + d * 0.93); g.gain.linearRampToValueAtTime(0, t + d);
    f.frequency.setValueAtTime(wah[0][1], t); for (const [s, hz] of wah.slice(1)) f.frequency.exponentialRampToValueAtTime(hz, t + s);
    sweep(o.frequency, t, f0, f1, d); sweep(o2.frequency, t, f0 / 2, f1 / 2, d); if (flutter) v.osc('triangle', flutter, t, t + d, v.gain(vol * 0.5, g.gain));
  }

  const fx = {
    shoot(v, t, { p }) { swish(v, t, 0.055, 1, 1300 * p, 1000 * p, 600 * p, 1, 0.1); drop(v, t, 260 * p, 480 * p, 0.045, 0.8); },
    hit(v, t, { p }) { rec(v, 'side', t, 0.9, 1.1 * p, 0.02); drop(v, t, 420 * p, 260 * p, 0.03, 0.25); },
    graze(v, t, { p }) { swish(v, t, 0.075, 1, 850 * p, 1300 * p, 1000 * p, 1.8); },
    bolt(v, t, { p }) { drop(v, t, 620 * p, 1180 * p, 0.06, 1); drop(v, t + 0.022, 900 * p, 1560 * p, 0.045, 0.4); },
    pixel(v, t, { verb }) { vibes(v, t, 81, 0.25, 0.7); vibes(v, t + 0.07, 86, 0.6, 0.9); verb(0.2); },
    dash(v, t, { p, verb }) { swish(v, t, 0.21, 2, 500 * p, 2100 * p, 1100 * p, 0.9, 0.45); rec(v, 'hat', t + 0.13, 0.35, 1.1 * p, 0.04); verb(0.08); },
    ready(v, t) { rec(v, 'block', t, 0.35, 0.8, 0.02); rec(v, 'block', t + 0.07, 0.5, 1.07, 0.03); drop(v, t + 0.07, 1175, 1175, 0.07, 0.25); },
    perfect(v, t, { verb }) { [74, 79, 81, 86].forEach((m, i) => vibes(v, t + i * 0.05, m, i === 3 ? 0.8 : 0.3, 0.6 + i * 0.12)); rec(v, 'ride', t, 0.4, 1.2, 0.3); rec(v, 'rim', t + 0.15, 0.3, 1.1, 0.05); verb(0.3); },
    tier(v, t, { verb }) { rec(v, 'hat', t, 0.3, 1, 0.05); vibes(v, t + 0.02, 79, 0.2, 0.8); vibes(v, t + 0.1, 84, 0.6, 1); verb(0.22); },
    laser(v, t, { p }) { plunger(v, t, 880 * p, 220 * p, 0.17, 1, [[0, 2200 * p], [0.16, 500]]); rec(v, 'side', t, 0.35, 1.3, 0.02); },
    missile(v, t, { p }) { rec(v, 'whistle', t, 0.45, 1.15 * p, 0.3, { start: 0.03 }); swish(v, t, 0.4, 1.8, 350 * p, 1500 * p, 900 * p, 0.8, 0.5); rec(v, 'kick', t, 0.4, 1.7, 0.08); },
    zap(v, t, { p }) { [0, 0.032, 0.06, 0.085].forEach((s, i) => rec(v, 'snare', t + s, 0.35 + i * 0.12, (1.5 + i * 0.12) * p, 0.012)); plunger(v, t, 620 * p, 780 * p, 0.12, 0.4, [[0, 900], [0.1, 2000]], { flutter: 48 }); },
    punch(v, t, { p }) { rec(v, 'slapstick', t, 0.55, 0.65 * p, 0.05); rec(v, 'tom', t, 0.9, 0.8 * p, 0.14); kick(v, t, 58 * p, 0.13, 0.5); splat(v, t, 0.1, 0.5, 1200); },
    block(v, t, { p }) { rec(v, 'block', t, 0.8, 0.75 * p, 0.05); rec(v, 'hat', t, 0.5, 0.9, 0.03); },
    boom0(v, t, { p }) { rec(v, 'tom', t, 0.8, 0.95 * p, 0.16); rec(v, 'rim', t, 0.35, 0.8 * p, 0.05); splat(v, t, 0.26, 1.1, 1300 * p); kick(v, t, 55 * p, 0.13, 0.45); },
    boom1(v, t, { p, verb }) { rec(v, 'floor', t, 1, 0.9 * p, 0.35); rec(v, 'kick', t, 0.8, 1.2 * p, 0.3); rec(v, 'crash', t, 0.7, 0.8 * p, 0.2, { r: 0.14 }); splat(v, t, 0.55, 1.6, 1500 * p); kick(v, t, 42 * p, 0.35, 0.7); verb(0.15); },
    boom2(v, t, { p, verb }) { // the drummer goes all the way round the kit and falls off the stool
      rec(v, 'kick', t, 1.1, 0.85); rec(v, 'crash', t, 1, 0.62, 1.2); kick(v, t, 32, 0.9, 1.2); splat(v, t, 1.1, 2.2, 1700); horns(v, t, [38, 45, 50], 0.4, 0.55, { fall: -9 });
      [['snare', 0.2, 1], ['tom', 0.29, 1.1], ['tom', 0.37, 0.9], ['floor', 0.46, 1], ['floor', 0.56, 0.75]].forEach(([k, s, r]) => rec(v, k, t + s, 0.75, r * p, 0.22)); rec(v, 'kick', t + 0.68, 1, 0.7); rec(v, 'crash', t + 0.68, 0.5, 0.5, 0.9); kick(v, t + 0.68, 36, 0.5, 0.8); verb(0.3);
    },
    bomb(v, t, { verb }) { // a barrel of ink
      rec(v, 'whistle', t, 0.6, 1.9, 0.18); swish(v, t, 0.23, 1.4, 300, 2200, 1800, 0.9, 0.92); const T = t + 0.23; rec(v, 'kick', T, 1.2, 0.75); rec(v, 'floor', T, 0.9, 0.6); rec(v, 'crash', T, 1, 0.7, 1.2); horns(v, T, [38, 50, 57, 62], 0.35, 0.5, { fall: -7 }); splat(v, T, 1.2, 3, 2000); splat(v, T + 0.3, 0.8, 1.4, 900); kick(v, T, 30, 1.1, 1.4); verb(0.35);
    },
    hurt(v, t, { p, verb }) { rec(v, 'rim', t, 1.1, 0.85, 0.12); rec(v, 'floor', t, 0.8, 0.9, 0.2); horns(v, t, [57, 63], 0.2, 0.8, { fall: -10 }); plunger(v, t, 370 * p, 175 * p, 0.38, 0.9, [[0, 1900], [0.36, 420]], { flutter: 27 }); splat(v, t, 0.3, 0.9, 1300); verb(0.12); },
    shieldbreak(v, t, { p, verb }) { rec(v, 'crash', t, 0.9, 1.35 * p, 0.16, { r: 0.1 }); rec(v, 'rim', t, 0.8, 1.2, 0.08); [0.09, 0.15, 0.21, 0.29].forEach((s, i) => rec(v, 'block', t + s, 0.6 - i * 0.08, (1.35 - i * 0.2) * p, 0.05)); [88, 83, 78, 71].forEach((m, i) => vibes(v, t + i * 0.06, m, 0.25, 0.45)); splat(v, t + 0.05, 0.45, 1, 2000); verb(0.2); },
    super(v, t, { verb }) { [62, 69, 74, 76, 81].forEach((m, i) => vibes(v, t + i * 0.055, m, 0.25, 0.4 + i * 0.05)); horns(v, t + 0.15, [57, 62, 69], 0.1, 0.6); const T = t + 0.36; rec(v, 'snare', T - 0.1, 0.5, 1, 0.08); rec(v, 'kick', T, 0.8, 1.1); rec(v, 'crash', T, 0.45, 0.95); horns(v, T, [50, 57, 62, 69, 74], 0.55, 0.55, { from: -1 }); vibes(v, T, 86, 0.8, 0.4); verb(0.3); },
    beam(v, t, { p }) { plunger(v, t, 147 * p, 150 * p, 0.47, 1, [[0, 700], [0.12, 1500], [0.24, 700], [0.36, 1500], [0.47, 800]], { flutter: 29 }); hiss(v, wet(), t, 0.46, 1.4, 'lowpass', 1800, 1500, 0.7, v.out, 0.02, 1.3); swish(v, t, 0.47, 0.6, 1300, 1500, 1300, 0.8, 0.2); },
    warn(v, t, { verb }) { [[0, 0.09], [0.17, 0.09], [0.34, 0.36]].forEach(([s, d], i) => { horns(v, t + s, i === 2 ? [51, 57, 63] : [50, 56, 62], d, 0.9, i === 2 ? { fall: -3 } : {}); rec(v, 'rim', t + s, 0.6, 1, 0.08); rec(v, 'floor', t + s, 0.6, 1, 0.1); }); verb(0.2); },
    phase(v, t, { verb }) { [0, 0.12, 0.22, 0.31, 0.39, 0.46, 0.52, 0.56].forEach((s, i) => rec(v, i % 2 ? 'floor' : 'tom', t + s, 0.3 + i * 0.08, 0.8 + i * 0.03, 0.12)); swish(v, t, 0.62, 1.5, 300, 1900, 1500, 0.8, 0.95); const T = t + 0.62; rec(v, 'kick', T, 1.2, 0.85); rec(v, 'crash', T, 0.8, 0.75, 0.9); horns(v, T, [38, 44, 50, 57], 0.45, 0.8, { fall: -4 }); splat(v, T, 0.6, 1.4, 1500); kick(v, T, 36, 0.6, 0.9); verb(0.3); },
    charge(v, t, { p, verb }) { let s = 0; for (let i = 0; i < 13; i++) { rec(v, 'snare', t + s, 0.14 + i * 0.045, (0.95 + i * 0.02) * p, 0.02); s += 0.075 - i * 0.0032; } plunger(v, t, 98 * p, 659 * p, 0.72, 1.3, [[0, 350], [0.7, 2100]], { swell: 1 }); plunger(v, t, 147 * p, 988 * p, 0.72, 0.6, [[0, 450], [0.7, 1900]], { swell: 1, flutter: 22 }); verb(0.1); },
    servo(v, t, { p }) { plunger(v, t, 104 * p, 185 * p, 0.4, 1, [[0, 400], [0.1, 900], [0.2, 450], [0.3, 1200], [0.4, 600]], { flutter: 21 }); [0, 0.07, 0.14, 0.21, 0.28, 0.35].forEach(s => rec(v, 'block', t + s, 0.3, 0.5 * p, 0.02)); rec(v, 'floor', t + 0.41, 0.7, 1.3, 0.1); rec(v, 'rim', t + 0.41, 0.7, 0.75, 0.06); },
    slam(v, t, { p, verb }) { rec(v, 'kick', t, 1.2, 0.95 * p, 0.6); rec(v, 'floor', t, 1.1, 0.7 * p, 0.4); rec(v, 'rim', t, 0.6, 0.55, 0.15); rec(v, 'crash', t, 0.4, 0.55, 0.14, { r: 0.1 }); splat(v, t, 0.45, 1.8, 1300); kick(v, t, 35 * p, 0.55, 1); verb(0.2); },
    roar(v, t, { p, verb }) { // the whole trombone section growls into its plungers
      const wah = [[0, 320], [0.2, 1050], [0.6, 700], [1.02, 300]]; plunger(v, t, 139 * p, 73 * p, 1.03, 1.2, wah, { flutter: 25 }); plunger(v, t, 104 * p, 58 * p, 1.03, 1, wah, { flutter: 31 }); horns(v, t, [38, 39], 0.6, 0.55, { fall: -5 }); swish(v, t, 1, 1.4, 450, 1000, 300, 0.8, 0.3); [0, 0.1, 0.2, 0.31, 0.43].forEach(s => rec(v, 'floor', t + s, 0.35, 0.6, 0.1)); verb(0.2);
    },
    swing(v, t, { p, verb }) { swish(v, t, 0.42, 3, 280 * p, 1700 * p, 380 * p, 0.8, 0.52); hiss(v, wet(), t + 0.12, 0.3, 0.7, 'lowpass', 1500, 700, 0.7, v.out, 0.1); rec(v, 'ride', t + 0.1, 0.12, 0.7, 0.2, { a: 0.1 }); verb(0.1); },
    glitch(v, t, { p }) { // somebody bumps the record player
      const g = v.gain(0, v.out), f = v.filter('bandpass', 900, 2.5, g), n = v.noise(brush(), t, t + 0.25, f); g.gain.setValueAtTime(1.8, t); g.gain.setValueAtTime(1.8, t + 0.22); g.gain.linearRampToValueAtTime(0, t + 0.25);
      let s = 0; for (let i = 0; i < 5; i++) { f.frequency.linearRampToValueAtTime(rand(i % 2 ? 1500 : 400, i % 2 ? 2600 : 800) * p, t + s); s += rand(0.03, 0.06); } n.playbackRate.value = 1.4; horns(v, t + 0.05, [62], 0.03, 0.7); horns(v, t + 0.12, [62], 0.03, 0.7); rec(v, 'side', t + 0.2, 0.6, 0.8, 0.04);
    },
    type(v, t, { p }) { rec(v, 'side', t, 0.7, 1.5 * p, 0.01); drop(v, t, 700 * p, 560 * p, 0.018, 0.12); },
    click(v, t, { p }) { rec(v, 'block', t, 0.45, 0.8 * p, 0.02); drop(v, t, 480 * p, 720 * p, 0.035, 0.4); },
    buy(v, t, { verb }) { rec(v, 'hat', t, 0.45, 1.2, 0.05); vibes(v, t + 0.03, 81, 0.2, 0.7); vibes(v, t + 0.11, 86, 0.5, 0.9); rec(v, 'open', t + 0.11, 0.2, 1.2, 0.08); verb(0.2); },
    deny(v, t) { plunger(v, t, 233, 220, 0.12, 1, [[0, 500], [0.04, 1300], [0.12, 500]]); plunger(v, t + 0.15, 185, 147, 0.26, 1, [[0, 500], [0.07, 1200], [0.26, 380]]); },
    upgrade(v, t, { verb }) { // pick-up on the drums, and the curtain goes up on the full band
      [['snare', 0, 0.45, 1], ['snare', 0.1, 0.35, 1], ['tom', 0.155, 0.6, 1.1], ['tom', 0.255, 0.6, 0.95], ['floor', 0.31, 0.7, 1], ['snare', 0.41, 0.7, 1]].forEach(([k, s, a, r]) => rec(v, k, t + s, a, r, 0.12)); swish(v, t, 0.48, 1, 400, 2400, 2000, 0.8, 0.95);
      [62, 69, 74, 81].forEach((m, i) => vibes(v, t + [0, 0.155, 0.31, 0.41][i], m, 0.25, 0.4)); const T = t + 0.47; rec(v, 'kick', T, 0.9, 1); kick(v, T, 36.7, 0.5, 0.4); rec(v, 'crash', T, 0.6, 0.9); splat(v, T, 0.4, 0.6, 2000);
      horns(v, T, [50, 57, 62, 69, 76], 0.62, 0.6, { from: -2 }); horns(v, T + 0.31, [81], 0.3, 0.3, { bank: 'D_mute' }); [[0.05, 81], [0.155, 86], [0.21, 88], [0.31, 93]].forEach(([s, m]) => vibes(v, T + s, m, 0.7, 0.4)); verb(0.35);
    },
    clear(v, t, { verb }) { rec(v, 'rim', t, 1, 0.9, 0.12); rec(v, 'kick', t, 0.8, 1.1, 0.25); splat(v, t, 0.15, 0.7, 1300); horns(v, t + 0.12, [62, 67, 74], 0.09, 0.6); horns(v, t + 0.24, [62, 69, 76], 0.07, 0.6); const T = t + 0.38; horns(v, T, [50, 57, 62, 69, 74], 0.42, 0.6); rec(v, 'crash', T, 0.4, 1); rec(v, 'kick', T, 0.6, 1.1, 0.3); vibes(v, T, 86, 0.7, 0.4); verb(0.25); },
  };

  Sound.fx(7, { banks: ['D_jazz', 'D_brass', 'D_mute'], ...Object.fromEntries(Object.entries(fx).map(([k, f]) => [k, (v, t, q) => { v.out.gain.value *= MIX[k] ?? 1; f(v, t, q); }])) });
}
