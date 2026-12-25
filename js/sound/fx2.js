// Effects of era 2, 16-bit 1991: bells and metal from two-operator FM, drums as short, dull little samples
// played at the wrong speed, a noise channel, and the echo that made every hit sound expensive.
{
  const { mtof, rand, hit, sweep, hiss } = Sound.K, R = () => Sound.K.R;
  const MIX = {
    shoot: 0.39, hit: 0.47, graze: 0.33, bolt: 0.37, pixel: 0.25, dash: 0.56, ready: 0.26, perfect: 0.28, tier: 0.28, laser: 0.51, missile: 0.46, zap: 0.58,
    punch: 0.55, block: 0.74, boom0: 0.78, boom1: 0.5, boom2: 1.3, bomb: 0.99, hurt: 0.8, shieldbreak: 0.55, super: 0.54, beam: 0.19, warn: 0.25, phase: 0.45,
    charge: 0.34, servo: 0.22, slam: 0.6, roar: 0.37, swing: 0.67, glitch: 0.78, type: 0.6, click: 0.48, buy: 0.35, deny: 0.18, upgrade: 0.66, clear: 0.57,
  };   // level of each effect

  let rig, wave;
  const cosine = () => (rig === R() ? wave : (rig = R(), wave = rig.wave(p => Math.cos(2 * Math.PI * p)))); // at ratio 1 a sine would push the speaker off centre
  // One FM voice. o: r modulator ratio, i depth, i1 depth at the end (default: dies away), a attack, hold, swell
  function fm(v, t, f0, f1, d, vol, { r = 1, i = 2, i1, a, hold, swell, wob } = {}) {
    const g = v.gain(0, v.out), end = hold || swell ? t + d : hit(g.gain, t, vol, d, a || 0.002);
    if (hold || swell) { g.gain.setValueAtTime(hold ? 0 : vol * 0.1, t); g.gain.linearRampToValueAtTime(vol, t + (hold ? 0.012 : d * 0.95)); if (hold) g.gain.setValueAtTime(vol, end - 0.04); g.gain.linearRampToValueAtTime(0, end); }
    const car = v.osc('sine', f0, t, end, g), idx = v.gain(0, car.frequency), mod = v.osc(r === 1 ? cosine() : 'sine', f0 * r, t, end, idx);
    sweep(idx.gain, t, f0 * r * i, f1 * r * (i1 ?? i * 0.04), d);
    if (f1 !== f0) { sweep(car.frequency, t, f0, f1, d); sweep(mod.frequency, t, f0 * r, f1 * r, d); }
    if (wob) v.osc('triangle', wob, t, end, v.gain(f0 * r * i * 0.6, idx.gain));
    return end;
  }
  const bell = (v, t, m, d, vol) => { fm(v, t, mtof(m), mtof(m), d, vol, { r: 3, i: 0.9 }); };
  const metal = (v, t, f, d, vol, i = 3) => fm(v, t, f, f * 0.98, d, vol, { r: 1.414, i, i1: i * 0.2 });
  const noise = (v, t, d, vol, f0, f1, type = 'lowpass', a) => hiss(v, R().white, t, d, vol, type, f0, f1, type === 'lowpass' ? 1.4 : 1.1, v.out, a);
  const boom = (v, t, f, d, vol) => fm(v, t, f * 3, f, d, vol, { r: 0.5, i: 1.4, i1: 0.3 });
  const samp = (v, key, t, vol, rate = 1, d) => v.play('D_chip', key, t, d, vol, { rate, r: d ? 0.03 : 0.1 }) || noise(v, t, d || 0.15, vol * 0.5, 2500 * rate, 300);
  const stab = (v, t, vol, rate = 1, d = 0.5) => v.play('D_orch', 62, t, d, vol, { rate, r: 0.25 }) || fm(v, t, 147 * rate, 147 * rate, d, vol, { i: 5 });
  // Two noise swells for wind and thrust.
  function gust(v, t, d, vol, f0, fMid, f1, up) {
    const g = v.gain(0, v.out), f = v.filter('bandpass', f0, 1.3, g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + d * up); g.gain.linearRampToValueAtTime(0, t + d);
    sweep(f.frequency, t, f0, fMid, d * up); f.frequency.exponentialRampToValueAtTime(f1, t + d); v.noise(R().white, t, t + d, f);
  }

  const fx = {
    shoot(v, t, { p }) { fm(v, t, 560 * p, 230 * p, 0.065, 1, { i: 1.1 }); },
    hit(v, t, { p }) { samp(v, 'snare', t, 0.8, 1.15 * p, 0.03); fm(v, t, 300 * p, 170 * p, 0.035, 0.6, { r: 1.414, i: 1.5 }); },
    graze(v, t, { p }) { fm(v, t, 1250 * p, 1500 * p, 0.05, 1, { r: 1.414, i: 0.5 }); },
    bolt(v, t, { p }) { fm(v, t, 988 * p, 988 * p, 0.03, 0.7, { r: 2, i: 0.8 }); fm(v, t + 0.028, 1319 * p, 1319 * p, 0.055, 1, { r: 2, i: 0.8 }); },
    pixel(v, t, q) { bell(v, t, 81, 0.12, 0.8); bell(v, t + 0.05, 86, 0.32, 1); q.echo(0.25); },
    dash(v, t, { p }) { gust(v, t, 0.18, 1.5, 500 * p, 2400 * p, 1500 * p, 0.45); fm(v, t, 180 * p, 540 * p, 0.14, 0.45, { r: 2, i: 1.4, i1: 0.8 }); },
    ready(v, t) { bell(v, t, 81, 0.06, 0.8); bell(v, t + 0.05, 86, 0.12, 0.7); },
    perfect(v, t, q) { [74, 81, 86, 91].forEach((m, i) => bell(v, t + i * 0.05, m, i === 3 ? 0.5 : 0.18, 0.7 + i * 0.1)); metal(v, t, 1760, 0.12, 0.15); q.echo(0.35); },
    tier(v, t, q) { bell(v, t, 79, 0.14, 0.9); bell(v, t + 0.06, 86, 0.3, 1); q.echo(0.25); },
    laser(v, t, { p }) { fm(v, t, 1400 * p, 170 * p, 0.17, 1, { r: 2, i: 1.6, i1: 0.8 }); },
    missile(v, t, { p }) { gust(v, t, 0.36, 2, 350 * p, 1500 * p, 900 * p, 0.6); fm(v, t, 82 * p, 165 * p, 0.32, 0.9, { r: 0.5, i: 3, i1: 1.5 }); },
    zap(v, t, { p }) { fm(v, t, 620 * p, 330 * p, 0.12, 1, { r: 2.77, i: 5, i1: 1.5, wob: 55 }); noise(v, t, 0.05, 0.35, 3500, 1500, 'bandpass'); },
    punch(v, t, { p }) { samp(v, 'drum', t, 1.1, 1.5 * p, 0.12); samp(v, 'snare', t, 1.1, 0.75 * p, 0.09); noise(v, t, 0.08, 0.7, 2200, 500); boom(v, t, 60 * p, 0.12, 0.4); },
    block(v, t, { p }) { samp(v, 'metal', t, 0.8, 1.35 * p, 0.09); metal(v, t, 1050 * p, 0.09, 0.4, 1.5); },
    boom0(v, t, { p }) { samp(v, 'tom', t, 0.8, 1.05 * p, 0.2); noise(v, t, 0.25, 0.9, 4200 * p, 350); boom(v, t, 55 * p, 0.14, 0.6); },
    boom1(v, t, { p, echo }) { samp(v, 'drum', t, 1, 1.05 * p); samp(v, 'crash', t, 0.4, 0.5 * p, 0.35); noise(v, t, 0.52, 1.8, 3400 * p, 200); boom(v, t, 40 * p, 0.36, 1); echo(0.12); },
    boom2(v, t, { p, echo }) { // a chain of blasts walking down, echo filling the gaps
      samp(v, 'crash', t, 0.7, 0.45 * p); noise(v, t, 1.35, 2.2, 3600 * p, 130); boom(v, t, 34, 0.7, 1.4);
      [[0, 0.95], [0.17, 0.75], [0.36, 0.6]].forEach(([s, r], i) => { samp(v, 'drum', t + s, 1.1 - i * 0.1, r); samp(v, 'snare', t + s, 0.6 - i * 0.1, r * 0.55); });
      boom(v, t + 0.36, 38, 0.5, 0.9); echo(0.28);
    },
    bomb(v, t, { echo }) { fm(v, t, 110, 1175, 0.22, 0.6, { r: 2, i: 2, i1: 2, swell: 1 }); const T = t + 0.22; stab(v, T, 0.8, 0.5, 0.6); samp(v, 'crash', T, 0.8, 0.6); samp(v, 'drum', T, 1.2, 0.8); noise(v, T, 1.1, 1.2, 5000, 90); boom(v, T, 34, 0.8, 1.5); echo(0.25); },
    hurt(v, t, { p }) { fm(v, t, 587 * p, 98 * p, 0.4, 1, { r: 1.5, i: 4, i1: 2 }); samp(v, 'snare', t, 1.1, 0.8, 0.16); samp(v, 'tom', t, 0.8, 0.8, 0.2); },
    shieldbreak(v, t, { p, echo }) { [93, 88, 90, 81, 83, 76].forEach((m, i) => fm(v, t + i * 0.04, mtof(m) * p, mtof(m - 5) * p, 0.16 + i * 0.03, 0.7, { r: 1.414, i: 2 })); samp(v, 'crash', t, 0.8, 1.2, 0.3); samp(v, 'metal', t, 0.8, 0.8); echo(0.2); },
    super(v, t, { echo }) { [62, 69, 74, 79, 81, 86].forEach((m, i) => bell(v, t + i * 0.06, m, 0.22, 0.7)); fm(v, t, 147, 294, 0.37, 0.6, { i: 2, i1: 4, swell: 1 }); stab(v, t + 0.37, 0.8, 1, 0.6); bell(v, t + 0.37, 86, 0.8, 0.6); bell(v, t + 0.37, 93, 0.8, 0.4); echo(0.35); },
    beam(v, t, { p }) { fm(v, t, 147 * p, 150 * p, 0.47, 1, { r: 1, i: 4, i1: 3, hold: 1, wob: 13 }); fm(v, t, 441 * p, 447 * p, 0.47, 0.3, { r: 1.5, i: 2, i1: 2, hold: 1 }); gust(v, t, 0.47, 0.6, 1500, 2000, 1600, 0.2); },
    warn(v, t, { echo }) { [0, 0.18, 0.36].forEach((s, i) => { fm(v, t + s, i % 2 ? 494 : 698, i % 2 ? 494 : 698, 0.15, 1, { i: 2.2, i1: 1.6, hold: 1 }); fm(v, t + s, i % 2 ? 247 : 349, i % 2 ? 247 : 349, 0.15, 0.7, { i: 3, i1: 2, hold: 1 }); }); samp(v, 'metal', t, 0.5, 0.6); echo(0.14); },
    phase(v, t, { echo }) { fm(v, t, 73, 587, 0.6, 0.8, { r: 1, i: 3, i1: 4, swell: 1 }); gust(v, t, 0.62, 0.9, 300, 3000, 2500, 0.95); const T = t + 0.6; stab(v, T, 1.3, 0.5, 0.5); samp(v, 'drum', T, 1.1, 0.8); samp(v, 'crash', T, 0.6, 0.7); boom(v, T, 38, 0.45, 1.1); echo(0.25); },
    charge(v, t, { p }) { fm(v, t, 110 * p, 880 * p, 0.72, 1, { r: 1, i: 1.5, i1: 3.5, swell: 1 }); fm(v, t, 165 * p, 1319 * p, 0.72, 0.5, { r: 1.5, i: 1, i1: 2, swell: 1, wob: 21 }); gust(v, t, 0.72, 0.6, 500, 3200, 3000, 0.95); },
    servo(v, t, { p }) { fm(v, t, 98 * p, 208 * p, 0.4, 1, { r: 0.5, i: 5, i1: 4, hold: 1, wob: 26 }); fm(v, t, 392 * p, 831 * p, 0.4, 0.28, { r: 1.414, i: 1.5, i1: 1.5, hold: 1 }); samp(v, 'metal', t + 0.41, 1, 0.75 * p, 0.12); samp(v, 'tom', t + 0.41, 0.6, 1.2, 0.08); },
    slam(v, t, { p, echo }) { samp(v, 'drum', t, 1.2, 0.8 * p); samp(v, 'tom', t, 0.9, 0.6 * p); samp(v, 'metal', t, 0.9, 0.55 * p); samp(v, 'snare', t, 0.8, 0.5 * p); noise(v, t, 0.42, 1.8, 2800, 200); boom(v, t, 36 * p, 0.5, 1.2); echo(0.15); },
    roar(v, t, { p, echo }) { // a deep operator tearing at itself
      const f = 98 * p; fm(v, t, f * 1.2, f * 0.66, 1.02, 1, { r: 0.51, i: 7, i1: 4, hold: 1, wob: 25 }); fm(v, t, f * 3.1, f * 1.8, 1, 0.6, { r: 0.25, i: 8, i1: 4, hold: 1, wob: 31 }); gust(v, t, 1, 1.4, 500, 1100, 350, 0.25); samp(v, 'drum', t, 0.7, 0.5); echo(0.15);
    },
    swing(v, t, { p }) { gust(v, t, 0.42, 1.7, 300 * p, 2200 * p, 500 * p, 0.55); fm(v, t, 110 * p, 220 * p, 0.38, 0.35, { r: 1, i: 1, swell: 1 }); },
    glitch(v, t, { echo }) { for (let i = 0; i < 5; i++) samp(v, ['snare', 'metal', 'crash'][rand(0, 3) | 0], t + i * 0.044, rand(0.5, 1), rand(0.6, 1.9), 0.03); fm(v, t, rand(200, 1600), rand(80, 1600), 0.22, 0.6, { r: rand(0.5, 3), i: 5, i1: 3 }); echo(0.2); },
    type(v, t, { p }) { fm(v, t, 740 * p, 620 * p, 0.02, 1, { r: 2, i: 1 }); },
    click(v, t, { p }) { fm(v, t, 587 * p, 587 * p, 0.045, 1, { r: 3, i: 1 }); },
    buy(v, t, { echo }) { samp(v, 'metal', t, 0.35, 2, 0.06); bell(v, t + 0.02, 81, 0.1, 0.8); bell(v, t + 0.08, 86, 0.12, 0.9); bell(v, t + 0.14, 93, 0.4, 0.9); echo(0.25); },
    deny(v, t) { fm(v, t, 156, 147, 0.09, 1, { i: 4, i1: 3, hold: 1 }); fm(v, t + 0.12, 117, 104, 0.18, 1, { i: 4, i1: 3, hold: 1 }); },
    upgrade(v, t, { echo }) { // bells run up into a full orchestra hit, and the echo carries it away
      [62, 67, 69, 74, 79, 81].forEach((m, i) => { bell(v, t + i * 0.068, m, 0.2, 0.5 + i * 0.05); }); gust(v, t, 0.44, 0.6, 400, 4000, 3500, 0.9); fm(v, t, 73, 147, 0.4, 0.45, { i: 3, i1: 4, swell: 1 });
      const T = t + 0.42; stab(v, T, 1.2, 1, 0.65); samp(v, 'drum', T, 0.8, 1); samp(v, 'crash', T, 0.35, 0.9);
      [[0, 86], [0.09, 81], [0.18, 88], [0.27, 93]].forEach(([s, m]) => bell(v, T + s, m, 0.55, 0.5)); echo(0.42);
    },
    clear(v, t, { echo }) { samp(v, 'tom', t, 1, 0.8, 0.2); samp(v, 'snare', t, 0.6, 0.7, 0.1); [74, 79, 81].forEach((m, i) => bell(v, t + 0.1 + i * 0.09, m, 0.16, 0.8)); stab(v, t + 0.38, 0.7, 1, 0.4); bell(v, t + 0.38, 86, 0.6, 0.8); echo(0.25); },
  };

  Sound.fx(2, { banks: ['D_chip', 'D_orch'], ...Object.fromEntries(Object.entries(fx).map(([k, f]) => [k, (v, t, q) => { v.out.gain.value *= MIX[k] ?? 1; f(v, t, q); }])) });
}
