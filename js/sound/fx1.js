// Effects of era 1, 8-bit 1985: two pulse channels, a triangle and a shift register. A small program writes a new
// pitch and one of sixteen volume steps sixty times a second, and that is all there is. Echo is the note again, softer.
{
  const { mtof, rand } = Sound.K, F = 1 / 60;
  const MIX = {
    shoot: 0.12, hit: 0.13, graze: 0.19, bolt: 0.26, pixel: 0.24, dash: 0.19, ready: 0.15, perfect: 0.32, tier: 0.23, laser: 0.28, missile: 0.23, zap: 0.45,
    punch: 0.21, block: 0.34, boom0: 0.22, boom1: 0.23, boom2: 0.63, bomb: 0.45, hurt: 0.33, shieldbreak: 0.54, super: 0.37, beam: 0.36, warn: 0.34, phase: 0.22,
    charge: 0.35, servo: 0.32, slam: 0.27, roar: 0.35, swing: 0.25, glitch: 0.47, type: 0.19, click: 0.39, buy: 0.33, deny: 0.35, upgrade: 0.4, clear: 0.34,
  };   // level of each effect

  const at = (x, i, n) => (typeof x === 'function' ? x(i, n) : Array.isArray(x) ? x[Math.min(i, x.length - 1)] : x);
  const quart = a => Math.max(0, Math.min(15, Math.round(a))) / 15;
  const fall = (i, n) => 15 * (1 - i / n), swell = (i, n) => 3 + 12 * i / n, arch = (i, n) => 15 * Math.sin(Math.PI * (i + 0.5) / n);
  const slide = (a, b) => (i, n) => a * (b / a) ** (i / Math.max(1, n - 1));
  // A pulse channel for n frames. freq and vol: a number, a list per frame, or a function of the frame.
  function pulse(v, t, duty, n, freq, vol, amp) {
    const g = v.gain(0, v.out), o = v.osc(Sound.K.R[duty], 440, t, t + n * F, g);
    for (let i = 0; i < n; i++) {
      const f = 111861 / Math.max(8, Math.round(111861 / at(freq, i, n)));                       // the timer only knows whole numbers
      o.frequency.setValueAtTime(f, t + i * F); g.gain.setValueAtTime(quart(at(vol, i, n)) * amp, t + i * F);
    }
  }
  // The triangle has no volume, only on and off.
  function tri(v, t, n, freq, amp) {
    const g = v.gain(0, v.out), o = v.osc(Sound.K.R.tri4, 440, t, t + n * F + 0.01, g);
    for (let i = 0; i < n; i++) o.frequency.setValueAtTime(at(freq, i, n), t + i * F);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.002); g.gain.setValueAtTime(amp, t + n * F - 0.004); g.gain.linearRampToValueAtTime(0, t + n * F);
  }
  const PERIOD = [4, 8, 16, 32, 64, 96, 128, 160, 202, 254, 380, 508, 762, 1016, 2034, 4068];
  let short = null;
  const metal = () => short || (short = (() => { // the register in its short mode: 93 steps, a metallic buzz
    const n = 93 * 4 * 118, b = Sound.K.R.ctx.createBuffer(1, n, 44100), d = b.getChannelData(0);
    for (let i = 0, reg = 1; i < n; i++) { if (i % 4 === 0) reg = reg >> 1 | ((reg ^ reg >> 6) & 1) << 14; d[i] = reg & 1 ? 0.8 : -0.8; }
    const mean = d.reduce((x, y) => x + y, 0) / n; for (let i = 0; i < n; i++) d[i] -= mean;
    return b;
  })());
  // The noise channel. pitch 0 high … 15 low.
  function noise(v, t, n, pitch, vol, amp, buf) {
    const g = v.gain(0, v.out), s = v.noise(buf || Sound.K.R.nes, t, t + n * F, g);
    for (let i = 0; i < n; i++) { s.playbackRate.setValueAtTime(162.3 / PERIOD[Math.max(4, Math.min(15, Math.round(at(pitch, i, n))))], t + i * F); g.gain.setValueAtTime(quart(at(vol, i, n)) * amp, t + i * F); }
  }
  const line = (a, b) => (i, n) => a + (b - a) * i / Math.max(1, n - 1);
  // Notes with their own echo. each = frames per note, last = frames of the last one.
  function run(v, t, duty, notes, each, last, amp, echo = 0.3) {
    const n = each * (notes.length - 1) + last, f = notes.map(mtof), vol = (i, len) => { const k = Math.min(notes.length - 1, Math.floor(i / each)), x = i - k * each; return k < notes.length - 1 ? 13 - x : 15 * (1 - x / last); };
    pulse(v, t, duty, n, i => f[Math.min(f.length - 1, Math.floor(i / each))], vol, amp);
    if (echo) pulse(v, t + 7 * F, duty, n, i => f[Math.min(f.length - 1, Math.floor(i / each))], vol, amp * echo);
  }

  const fx = {
    shoot(v, t, { p }) { pulse(v, t, 'p50', 4, [831 * p, 622 * p, 466 * p, 349 * p], [12, 9, 6, 3], 1); },
    hit(v, t, { p }) { noise(v, t, 3, [9, 11, 12], [12, 7, 3], 0.8); tri(v, t, 2, [220 * p, 131 * p], 0.7); },
    graze(v, t, { p }) { pulse(v, t, 'p50', 3, [1397 * p, 1568 * p, 1760 * p], [9, 8, 4], 1); },
    bolt(v, t, { p }) { pulse(v, t, 'p25', 5, [784 * p, 784 * p, 1175 * p], [11, 9, 11, 8, 4], 1); },
    pixel(v, t) { run(v, t, 'p25', [74, 81, 86, 93], 2, 8, 1); },
    dash(v, t, { p }) { noise(v, t, 10, line(11, 5), arch, 0.7); pulse(v, t, 'p50', 9, slide(196 * p, 784 * p), arch, 0.55); },
    ready(v, t) { pulse(v, t, 'p50', 6, [880, 880, 880, 1175], [9, 7, 5, 10, 7, 4], 1); },
    perfect(v, t) { run(v, t, 'p25', [74, 79, 81, 86, 91], 3, 13, 1, 0.35); },
    tier(v, t) { run(v, t, 'p25', [81, 86], 4, 9, 1); tri(v, t, 4, mtof(62), 0.7); },
    laser(v, t, { p }) { pulse(v, t, 'p12', 10, slide(1661 * p, 185 * p), fall, 1); pulse(v, t, 'p50', 8, slide(831 * p, 92 * p), fall, 0.6); },
    missile(v, t, { p }) { noise(v, t, 21, line(13, 9), (i, n) => (i < 14 ? 12 : 12 * (n - i) / 7), 0.8); pulse(v, t, 'p50', 20, i => (i % 4 < 2 ? 131 : 165) * p * (1 + i * 0.03), (i, n) => 9 * (1 - i / n), 0.6); },
    zap(v, t, { p }) { noise(v, t, 7, [6, 9, 6, 10, 7, 9, 8], fall, 0.7, metal()); pulse(v, t, 'p12', 7, i => (i % 2 ? 415 : 1245) * p, fall, 0.8); },
    punch(v, t, { p }) { tri(v, t, 8, slide(262 * p, 49 * p), 1.3); noise(v, t, 5, [10, 11, 12, 13], fall, 0.9); },
    block(v, t, { p }) { noise(v, t, 5, [8, 7], [12, 9, 6, 4, 2], 0.8, metal()); pulse(v, t, 'p50', 4, 1109 * p, [12, 8, 5, 2], 0.8); },
    boom0(v, t, { p }) { noise(v, t, 15, line(9, 13), fall, 1); tri(v, t, 8, slide(175 * p, 41 * p), 0.8); },
    boom1(v, t, { p }) { noise(v, t, 35, (i, n) => 10 + 4 * i / n + (i % 3 ? 0 : 1), fall, 1.1); tri(v, t, 20, slide(165 * p, 28 * p), 1.4); pulse(v, t, 'p50', 9, slide(220 * p, 55), fall, 0.4); },
    boom2(v, t, { p }) { // three bursts, each lower than the one before
      noise(v, t, 88, i => 10 + Math.floor(i / 22) * 1.4 + (i % 4 < 2 ? 0 : 1.2), i => (i < 22 ? 15 - i * 0.45 : i < 44 ? 14 - (i - 22) * 0.35 : 11 - (i - 44) * 0.25), 1.2);
      tri(v, t, 20, slide(196 * p, 33), 1.7); tri(v, t + 22 * F, 20, slide(147 * p, 27), 1.7); tri(v, t + 44 * F, 24, slide(98 * p, 24), 1.5);
      pulse(v, t, 'p50', 44, i => (i % 22 < 11 ? 300 : 210) * 0.93 ** (i % 22) * p, i => 11 - (i % 22) * 0.5, 0.45);
    },
    bomb(v, t) { pulse(v, t, 'p25', 13, slide(110, 1319), swell, 0.8); noise(v, t, 13, line(12, 5), swell, 0.6); const T = t + 13 * F; noise(v, T, 72, (i, n) => 8 + 7 * i / n + (i % 3 ? 0 : 1), (i, n) => 15 * (1 - i / n) ** 0.8, 1.2); tri(v, T, 44, slide(220, 24), 1.8); },
    hurt(v, t, { p }) { pulse(v, t, 'p50', 25, (i, n) => slide(932, 104)(i, n) * (i % 2 ? 0.75 : 1) * p, (i, n) => 15 * (1 - (i / n) ** 2), 1); noise(v, t, 12, line(8, 12), fall, 0.9); tri(v, t, 9, slide(196, 49), 1); },
    shieldbreak(v, t, { p }) { noise(v, t, 22, line(5, 10), fall, 0.7, metal()); pulse(v, t, 'p25', 22, i => mtof([91, 86, 81, 79, 74, 69, 67, 62][Math.floor(i / 3)] ?? 57) * p, (i, n) => (i % 3 ? 11 : 15) * (1 - i / n * 0.7), 0.9); },
    super(v, t) { // an octave higher each time round
      const n = [62, 67, 69, 74, 67, 69, 74, 79, 74, 79, 81, 86]; run(v, t, 'p25', n, 2, 40, 0.8, 0.35); pulse(v, t + 22 * F, 'p50', 40, i => mtof(i % 6 < 3 ? 81 : 79), fall, 0.6); tri(v, t, 22, i => mtof(n[Math.floor(i / 2)] - 12), 0.45); tri(v, t + 22 * F, 16, slide(147, 73), 0.6);
    },
    beam(v, t, { p }) { pulse(v, t, 'p12', 28, i => [196, 233, 294, 233][i % 4] * p, 12, 1); pulse(v, t, 'p50', 28, i => (i % 2 ? 98 : 104) * p, 10, 0.35); noise(v, t, 28, i => 8 + i % 2, 5, 0.7); },
    warn(v, t) { pulse(v, t, 'p25', 37, i => (i % 12 < 6 ? 880 : 622), i => 15 - i % 6, 1); pulse(v, t, 'p50', 37, i => (i % 12 < 6 ? 440 : 311), i => 13 - i % 6, 0.8); tri(v, t, 36, i => (i % 12 < 6 ? 220 : 156), 0.7); },
    phase(v, t) { pulse(v, t, 'p50', 36, i => 82 * 2 ** (Math.floor(i / 3) / 4) * (i % 3 === 2 ? 1.5 : 1), swell, 0.8); noise(v, t, 36, line(14, 6), swell, 0.55); const T = t + 36 * F; noise(v, T, 34, line(11, 15), fall, 1.2); tri(v, T, 26, slide(208, 28), 1.7); },
    charge(v, t, { p }) { pulse(v, t, 'p25', 43, (i, n) => slide(131, 988)(i, n) * (i % 2 ? 1.5 : 1) * p, swell, 1); pulse(v, t, 'p50', 43, (i, n) => slide(98, 740)(i, n) * p, swell, 0.7); noise(v, t, 43, line(12, 6), (i, n) => 9 * i / n, 0.6); },
    servo(v, t, { p }) { pulse(v, t, 'p12', 24, i => 110 * 2 ** (Math.floor(i / 4) / 6) * (i % 4 < 2 ? 1 : 1.12) * p, i => (i % 4 < 3 ? 14 : 7), 1); tri(v, t, 24, i => 82 * 2 ** (Math.floor(i / 4) / 6) * p, 0.6); noise(v, t + 25 * F, 4, [8, 10, 11], [15, 9, 4, 2], 0.9, metal()); tri(v, t + 25 * F, 3, [196, 98, 65], 1); },
    slam(v, t, { p }) { tri(v, t, 24, slide(233 * p, 26), 1.8); noise(v, t, 28, line(11, 15), fall, 1.2); pulse(v, t, 'p50', 8, slide(311 * p, 62), fall, 0.6); },
    roar(v, t, { p }) { const f = (i, n) => (i < 8 ? 1 + i * 0.05 : 1.4 - 0.75 * (i - 8) / (n - 8)); pulse(v, t, 'p50', 61, (i, n) => 131 * f(i, n) * (i % 3 === 0 ? 0.7 : 1) * p, (i, n) => (i < 5 ? 6 + i * 2 : 15 - 9 * i / n), 1); pulse(v, t, 'p25', 61, (i, n) => 185 * f(i, n) * (i % 4 < 2 ? 0.8 : 1) * p, (i, n) => (i < 5 ? 6 + i * 2 : 14 - 9 * i / n), 0.8); noise(v, t, 61, i => 12 + i % 2 * 1.4, (i, n) => 11 - 7 * i / n, 0.9); },
    swing(v, t, { p }) { noise(v, t, 25, (i, n) => 12 - 6 * Math.sin(Math.PI * i / n), arch, 1); pulse(v, t, 'p50', 25, (i, n) => (131 + 150 * Math.sin(Math.PI * i / n)) * p, arch, 0.35); },
    glitch(v, t) { pulse(v, t, 'p12', 14, () => 98 * 2 ** (rand(0, 9) | 0) ** 0.6, () => rand(6, 15), 1); noise(v, t, 14, () => rand(5, 14), () => rand(0, 13), 0.7, metal()); },
    type(v, t, { p }) { pulse(v, t, 'p50', 2, [784 * p, 659 * p], [12, 5], 1); },
    click(v, t, { p }) { pulse(v, t, 'p25', 3, [587 * p, 784 * p], [11, 8, 4], 1); },
    buy(v, t) { run(v, t, 'p25', [81, 86, 93], 4, 14, 1); noise(v, t, 2, 5, [6, 3], 0.6); },
    deny(v, t) { pulse(v, t, 'p25', 6, 165, i => 13 - i, 1); pulse(v, t + 8 * F, 'p25', 11, i => (i < 5 ? 123 : 117), fall, 1); },
    upgrade(v, t) { // the program shows off: a run, then one channel plays a whole chord
      const T = t + 24 * F; run(v, t, 'p25', [62, 69, 74, 69, 74, 81, 74, 81, 86], 3, 12, 0.85, 0.3);
      tri(v, t, 24, i => mtof([50, 57, 62, 69][Math.floor(i / 6)]), 0.5); noise(v, t, 24, line(12, 5), swell, 0.35);
      pulse(v, T, 'p25', 60, i => mtof([74, 81, 86, 88][i % 4]), (i, n) => 15 * (1 - i / n), 0.9); pulse(v, T + 3 * F, 'p50', 52, i => mtof([86, 88, 93, 98][Math.floor(i / 7) % 4]), (i, n) => (13 - i % 7) * (1 - i / n), 0.7);
      tri(v, T, 6, slide(294, 73), 0.9); tri(v, T + 6 * F, 34, i => mtof(i % 12 < 6 ? 50 : 57), 0.45); noise(v, T, 20, line(6, 9), fall, 0.5);
    },
    clear(v, t) { tri(v, t, 6, slide(196, 49), 1.2); noise(v, t, 6, 10, fall, 0.8); run(v, t + 7 * F, 'p25', [74, 79, 81], 5, 5, 0.9, 0); pulse(v, t + 22 * F, 'p25', 34, i => mtof(86) * (i > 12 && i % 6 < 3 ? 1.008 : 1), fall, 0.9); pulse(v, t + 22 * F, 'p50', 34, mtof(81), fall, 0.7); tri(v, t + 22 * F, 20, mtof(62), 0.45); },
  };

  Sound.fx(1, { ...Object.fromEntries(Object.entries(fx).map(([k, f]) => [k, (v, t, q) => { v.out.gain.value *= MIX[k] ?? 1; f(v, t, q); }])) });
}
