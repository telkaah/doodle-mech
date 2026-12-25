// Effects of era 5, 3D 2001: everything is polished chrome. Glass bells, supersaws that open, noise that flies from one
// ear to the other, and under each big moment a clean sub that drops through the floor.
{
  const { mtof, rand, hit, sweep, blip, hiss } = Sound.K, R = () => Sound.K.R;
  const MIX = {
    shoot: 0.24, hit: 0.42, graze: 0.42, bolt: 0.37, pixel: 0.27, dash: 0.65, ready: 0.3, perfect: 0.34, tier: 0.28, laser: 0.63, missile: 0.76, zap: 0.81,
    punch: 0.66, block: 0.57, boom0: 0.52, boom1: 0.57, boom2: 1.3, bomb: 0.9, hurt: 0.99, shieldbreak: 0.7, super: 0.46, beam: 0.29, warn: 0.32, phase: 0.51,
    charge: 0.65, servo: 0.23, slam: 0.91, roar: 1.3, swing: 0.83, glitch: 0.28, type: 0.47, click: 0.46, buy: 0.31, deny: 0.2, upgrade: 0.41, clear: 0.82,
  };   // level of each effect

  // A place between the ears. to: where it flies in d seconds.
  function side(v, x, dest = v.out, t, d, to) { const p = R().ctx.createStereoPanner(); p.pan.value = x; if (to !== undefined) { p.pan.setValueAtTime(x, t); p.pan.linearRampToValueAtTime(to, t + d); } p.connect(dest); return p; }
  function shape(p, t, d, vol, kind) { // hit, hold, swell or arch
    if (!kind) return hit(p, t, vol, d, 0.002);
    p.setValueAtTime(kind === 'swell' ? vol * 0.08 : 0, t); p.linearRampToValueAtTime(vol, t + (kind === 'hold' ? 0.012 : kind === 'swell' ? d * 0.96 : d * 0.5));
    if (kind === 'hold') p.setValueAtTime(vol, t + d - 0.04); p.linearRampToValueAtTime(0, t + d); return t + d;
  }
  // Two oscillators, one per ear, through one resonant filter. c0 → c1: cutoff in multiples of the note.
  function duo(v, t, f0, f1, d, vol, { wave = 'sawtooth', det = 11, q = 3, c0 = 6, c1 = 2, kind, w = 0.8, lfo } = {}) {
    const g = v.gain(0, v.out), lp = v.filter('lowpass', f0 * c0, q, g), end = shape(g.gain, t, d, vol, kind);
    sweep(lp.frequency, t, Math.min(11000, f0 * c0), Math.min(11000, f1 * c1), d);
    for (const s of [-1, 1]) { const o = v.osc(wave, f0, t, end, side(v, s * w, lp)); o.detune.value = s * det; if (f1 !== f0) sweep(o.frequency, t, f0, f1, d); }
    if (lfo) v.osc('sine', lfo, t, end, v.gain(f0 * c0 * 0.4, lp.frequency));
  }
  // Wide noise, or noise in flight (fly = 1: left to right).
  function air(v, t, d, vol, type, f0, f1, { q = 0.8, kind, fly } = {}) {
    const g = v.gain(0, fly ? side(v, -0.9 * fly, v.out, t, d, 0.9 * fly) : v.out), f = v.filter(type, f0, q, g), end = shape(g.gain, t, d, vol, kind); sweep(f.frequency, t, f0, f1, d);
    if (fly) v.noise(R().white, t, end, f); else for (const s of [-1, 1]) v.noise(R().white, t, end, side(v, s, f));
  }
  // Glass: a sine rung by another one far above it.
  function glass(v, t, f, d, vol, x = 0, r = 3.5, i = 1.1, f1 = f) {
    const g = v.gain(0, x ? side(v, x) : v.out), end = hit(g.gain, t, vol, d, 0.002), idx = v.gain(0), c = v.osc('sine', f, t, end, g);
    hit(idx.gain, t, f * r * i, d * 0.45); idx.connect(c.frequency); v.osc('sine', f * r, t, end, idx); if (f1 !== f) sweep(c.frequency, t, f, f1, d);
  }
  const ding = (v, t, m, d, vol, x) => glass(v, t, mtof(m), d, vol, x, 4, 0.7);
  function drop(v, t, f0, f1, d, vol) { blip(v, 'sine', t, f0, f1, d, vol, v.out, 0.003); blip(v, 'triangle', t, f0 * 2, f1 * 2, d * 0.6, vol * 0.45, v.out, 0.002); }

  const fx = {
    shoot(v, t, { p }) { glass(v, t, 760 * p, 0.06, 1, 0, 1.5, 0.5, 260 * p); },
    hit(v, t, { p }) { blip(v, 'sine', t, 1250 * p, 480 * p, 0.03, 0.8, v.out); hiss(v, R().white, t, 0.035, 0.6, 'lowpass', 1500 * p, 600, 0.8, v.out); },
    graze(v, t, { p }) { glass(v, t, 1480 * p, 0.06, 1, rand(-0.5, 0.5), 1.5, 0.4, 1760 * p); },
    bolt(v, t, { p }) { glass(v, t, 1319 * p, 0.075, 1, 0, 3, 0.5); },
    pixel(v, t, { verb }) { ding(v, t, 81, 0.25, 0.8, -0.5); ding(v, t + 0.055, 88, 0.5, 1, 0.5); verb(0.3); },
    dash(v, t, { p, verb }) { air(v, t, 0.2, 2, 'bandpass', 500 * p, 3000 * p, { q: 2, kind: 'arch', fly: Math.random() < 0.5 ? 1 : -1 }); duo(v, t, 110 * p, 330 * p, 0.16, 0.3, { kind: 'arch', c0: 4, c1: 5, q: 6 }); verb(0.12); },
    ready(v, t) { ding(v, t, 81, 0.09, 0.7, -0.3); ding(v, t + 0.05, 86, 0.16, 0.8, 0.3); },
    perfect(v, t, { verb }) { [74, 81, 86, 88, 93].forEach((m, i) => ding(v, t + i * 0.045, m, 0.3 + i * 0.12, 0.75, (i % 2 ? 0.6 : -0.6))); air(v, t, 0.4, 0.16, 'highpass', 5000, 9000); drop(v, t, 147, 73, 0.2, 0.35); verb(0.4); },
    tier(v, t, { verb }) { ding(v, t, 79, 0.3, 0.9, -0.4); ding(v, t + 0.06, 86, 0.6, 1, 0.4); duo(v, t, 392, 392, 0.25, 0.2, { c0: 3, c1: 1 }); verb(0.3); },
    laser(v, t, { p, verb }) { duo(v, t, 1100 * p, 130 * p, 0.18, 0.7, { q: 5, c0: 3, c1: 4, det: 16 }); blip(v, 'sine', t, 220 * p, 60 * p, 0.12, 0.5, v.out); verb(0.1); },
    missile(v, t, { p, verb }) { air(v, t, 0.4, 2, 'bandpass', 350 * p, 1900 * p, { q: 1.2, kind: 'arch', fly: Math.random() < 0.5 ? 0.7 : -0.7 }); duo(v, t, 65 * p, 131 * p, 0.34, 0.5, { q: 4, c0: 5, c1: 6 }); verb(0.15); },
    zap(v, t, { p }) { const g = v.gain(0, v.out), end = hit(g.gain, t, 0.9, 0.13), o = v.osc('square', 400, t, end, v.filter('bandpass', 1300 * p, 1.2, g)); for (let i = 0; i < 11; i++) o.frequency.setValueAtTime(rand(160, 1500) * p, t + i * 0.012); air(v, t, 0.06, 0.25, 'bandpass', 3500, 1800); },
    punch(v, t, { p }) { drop(v, t, 190 * p, 52 * p, 0.17, 1); air(v, t, 0.1, 2, 'lowpass', 2800 * p, 500); },
    block(v, t, { p }) { glass(v, t, 660 * p, 0.18, 0.8, -0.4, 1.5, 0.9); glass(v, t + 0.012, 990 * p, 0.14, 0.5, 0.4, 1.5, 0.8); },
    boom0(v, t, { p }) { drop(v, t, 150 * p, 48 * p, 0.2, 0.7); air(v, t, 0.27, 1.9, 'lowpass', 4200 * p, 420); },
    boom1(v, t, { p, verb }) { drop(v, t, 150 * p, 36 * p, 0.5, 0.95); air(v, t, 0.55, 2.2, 'lowpass', 4200 * p, 260); air(v, t + 0.04, 0.3, 0.4, 'bandpass', 900, 2600, { q: 3, kind: 'arch', fly: 1 }); glass(v, t, 320 * p, 0.3, 0.25, 0.5, 1.41, 3); verb(0.25); },
    boom2(v, t, { p, verb }) { // the picture goes white, the floor drops out, sparks rain down
      drop(v, t, 170, 27, 1.35, 1.2); air(v, t, 1.45, 1.5, 'lowpass', 6000 * p, 140); air(v, t + 0.3, 1.1, 0.9, 'lowpass', 2600, 160); drop(v, t + 0.3, 120, 34, 0.7, 0.7);
      air(v, t, 0.9, 0.5, 'bandpass', 600, 3400, { q: 4, kind: 'arch', fly: 1 }); for (let i = 0; i < 6; i++) glass(v, t + 0.35 + i * 0.11 + rand(0, 0.04), rand(900, 2600), 0.3, 0.16 - i * 0.015, i % 2 ? 0.8 : -0.8, 1.41, 1.5); verb(0.4);
    },
    bomb(v, t, { verb }) { air(v, t, 0.21, 1.1, 'bandpass', 300, 5000, { q: 1.5, kind: 'swell' }); duo(v, t, 73, 587, 0.21, 0.5, { kind: 'swell', c0: 3, c1: 8 }); const T = t + 0.225; drop(v, T, 190, 28, 1.3, 1.3); air(v, T, 1.2, 1.6, 'lowpass', 8000, 130); air(v, T, 1, 0.5, 'bandpass', 4000, 500, { q: 3, fly: 1 }); verb(0.45); },
    hurt(v, t, { p, verb }) { duo(v, t, 622 * p, 131 * p, 0.4, 0.9, { wave: 'square', det: 28, q: 5, c0: 5, c1: 6 }); air(v, t, 0.2, 1, 'lowpass', 5000, 700); drop(v, t, 180, 50, 0.28, 0.5); verb(0.15); },
    shieldbreak(v, t, { p, verb }) { // a pane of glass, all the way across
      for (let i = 0; i < 8; i++) glass(v, t + i * 0.034 + rand(0, 0.015), (2500 - i * 190) * p * rand(0.94, 1.06), 0.3 + rand(0, 0.25), 0.55 - i * 0.03, i % 2 ? 0.8 : -0.8, 1.73, 1.2); air(v, t, 0.3, 0.7, 'highpass', 2600, 4500); duo(v, t, 440 * p, 110 * p, 0.35, 0.5, { c0: 5, c1: 3 }); drop(v, t, 150, 50, 0.25, 0.5); verb(0.35);
    },
    super(v, t, { verb }) { [62, 69, 74, 76, 81, 86].forEach((m, i) => duo(v, t + i * 0.06, mtof(m), mtof(m), 0.2, 0.45, { c0: 4 + i, c1: 2 })); const T = t + 0.37; [62, 69, 76, 81].forEach(m => duo(v, T, mtof(m), mtof(m), 0.95, 0.4, { det: 14, q: 1, c0: 7, c1: 2 })); drop(v, T, 147, 36.7, 0.7, 0.8); ding(v, T + 0.08, 88, 0.6, 0.35, -0.7); ding(v, T + 0.16, 93, 0.6, 0.35, 0.7); verb(0.5); },
    beam(v, t, { p }) { duo(v, t, 98 * p, 100 * p, 0.47, 0.8, { kind: 'hold', det: 18, q: 6, c0: 11, c1: 13, lfo: 11 }); duo(v, t, 392 * p, 400 * p, 0.47, 0.22, { kind: 'hold', wave: 'square', c0: 5, c1: 5 }); air(v, t, 0.47, 0.35, 'bandpass', 1800, 2400, { kind: 'hold' }); },
    warn(v, t, { verb }) { [622, 466, 622, 466].forEach((f, i) => duo(v, t + i * 0.15, f, f, 0.14, 0.9, { kind: 'hold', wave: 'square', q: 4, c0: 3.5, c1: 3.5 })); drop(v, t, 110, 55, 0.5, 0.45); verb(0.3); },
    phase(v, t, { verb }) { air(v, t, 0.6, 1.2, 'bandpass', 250, 4500, { q: 3, kind: 'swell' }); duo(v, t, 55, 440, 0.6, 0.6, { kind: 'swell', q: 7, c0: 4, c1: 9 }); const T = t + 0.61; drop(v, T, 180, 30, 0.85, 1.2); air(v, T, 0.6, 1.3, 'lowpass', 6000, 180); duo(v, T, 73.4, 73.4, 0.7, 0.5, { c0: 24, c1: 3, det: 20 }); verb(0.4); },
    charge(v, t, { p, verb }) { duo(v, t, 98 * p, 784 * p, 0.72, 0.8, { kind: 'swell', q: 7, c0: 3, c1: 5, det: 18 }); air(v, t, 0.72, 1, 'bandpass', 500, 4200, { q: 2, kind: 'swell' }); blip(v, 'sine', t + 0.1, 390 * p, 1568 * p, 0.6, 0.25, v.out, 0.5); verb(0.15); },
    servo(v, t, { p, verb }) { duo(v, t, 131 * p, 294 * p, 0.4, 0.8, { kind: 'hold', wave: 'square', q: 7, c0: 5, c1: 5, lfo: 30 }); glass(v, t + 0.41, 420 * p, 0.12, 0.9, 0, 1.41, 3); drop(v, t + 0.41, 160, 70, 0.08, 0.7); verb(0.15); },
    slam(v, t, { p, verb }) { drop(v, t, 170 * p, 34 * p, 0.6, 1.2); air(v, t, 0.42, 1.8, 'lowpass', 3600, 250); glass(v, t, 210 * p, 0.45, 0.7, 0, 1.41, 4); verb(0.3); },
    roar(v, t, { p, verb }) { // a very large machine clears its throat
      const g = v.gain(0, v.out), f = v.filter('bandpass', 500, 0.9, g), end = t + 1.04; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.09); g.gain.linearRampToValueAtTime(0.75, t + 0.7); g.gain.linearRampToValueAtTime(0, end); f.frequency.setValueAtTime(350, t); f.frequency.linearRampToValueAtTime(1100, t + 0.25); f.frequency.linearRampToValueAtTime(380, end);
      for (const s of [-1, 1]) { const o = v.osc('sawtooth', 110, t, end, side(v, s * 0.7, f)); sweep(o.frequency, t, (122 + s * 5) * p, (66 + s * 4) * p, 1); v.osc('sine', 31 + s * 4, t, end, v.gain(48, o.frequency)); }
      air(v, t, 1, 0.7, 'bandpass', 900, 500, { kind: 'hold' }); drop(v, t, 90, 42, 0.8, 0.5); verb(0.3);
    },
    swing(v, t, { p, verb }) { const s = Math.random() < 0.5 ? 1 : -1; air(v, t, 0.42, 2.6, 'bandpass', 350 * p, 1600 * p, { q: 1.4, kind: 'arch', fly: s }); duo(v, t, 98 * p, 165 * p, 0.4, 0.35, { kind: 'arch', c0: 4, c1: 4 }); verb(0.15); },
    glitch(v, t) { // samples dropped on the floor, left and right
      for (const s of [-1, 1]) { const g = v.gain(0, side(v, s * 0.9)), o = v.osc('square', 200, t, t + 0.25, v.filter('lowpass', 3000, 1, g)); for (let i = 0; i < 10; i++) { o.frequency.setValueAtTime(80 * 2 ** rand(0, 4.5), t + i * 0.024); g.gain.setValueAtTime(Math.random() < 0.6 ? 0.7 : 0, t + i * 0.024 + 0.001); } g.gain.setValueAtTime(0, t + 0.245); } air(v, t, 0.2, 0.4, 'bandpass', 4000, 600);
    },
    type(v, t, { p }) { glass(v, t, 980 * p, 0.022, 1, 0, 1.5, 0.4); },
    click(v, t, { p }) { glass(v, t, 740 * p, 0.05, 1, 0, 3, 0.5); },
    buy(v, t, { verb }) { ding(v, t, 81, 0.15, 0.8, -0.4); ding(v, t + 0.06, 86, 0.2, 0.9, 0.4); ding(v, t + 0.12, 93, 0.6, 0.9); verb(0.3); },
    deny(v, t, { verb }) { duo(v, t, 220, 208, 0.1, 1, { kind: 'hold', wave: 'square', c0: 8, c1: 7, q: 6 }); duo(v, t + 0.13, 165, 139, 0.22, 1.1, { wave: 'square', c0: 10, c1: 6, q: 6 }); verb(0.08); },
    upgrade(v, t, { verb }) { // the lens flare of sounds
      duo(v, t, 73.4, 146.8, 0.43, 0.7, { kind: 'swell', q: 5, c0: 4, c1: 45, det: 16 }); air(v, t, 0.43, 0.9, 'bandpass', 400, 6000, { q: 1.5, kind: 'swell' }); [62, 69, 74, 81, 86].forEach((m, i) => ding(v, t + i * 0.082, m, 0.3, 0.45 + i * 0.05, i % 2 ? 0.6 : -0.6));
      const T = t + 0.44; drop(v, T, 220, 36.7, 1, 1.1); air(v, T, 0.8, 0.45, 'highpass', 3000, 8000); [50, 62, 69, 76, 81].forEach(m => duo(v, T, mtof(m), mtof(m), 1.25, 0.36, { det: 15, q: 1, c0: 9, c1: 2 }));
      [88, 93, 98].forEach((m, i) => ding(v, T + 0.12 + i * 0.1, m, 0.8, 0.3, i % 2 ? 0.8 : -0.8)); verb(0.5);
    },
    clear(v, t, { verb }) { drop(v, t, 160, 50, 0.25, 0.8); air(v, t, 0.12, 0.7, 'lowpass', 3000, 500); [74, 79, 81].forEach((m, i) => { ding(v, t + 0.1 + i * 0.09, m, 0.3, 0.6, i % 2 ? 0.4 : -0.4); }); [62, 69, 74, 86].forEach(m => duo(v, t + 0.38, mtof(m), mtof(m), 0.75, 0.42, { q: 1, c0: 7, c1: 2 })); ding(v, t + 0.38, 93, 0.7, 0.4); verb(0.4); },
  };

  Sound.fx(5, { ...Object.fromEntries(Object.entries(fx).map(([k, f]) => [k, (v, t, q) => { v.out.gain.value *= MIX[k] ?? 1; f(v, t, q); }])) });
}
