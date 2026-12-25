// Effects of era 8, Vector 1979: a handful of discrete parts on one board. Square oscillators whose pitch falls as a
// capacitor empties, one noise generator with a clock that slows down, a thumper. One small speaker, no room, no stereo.
{
  const { mtof, rand, hit } = Sound.K;
  const MIX = {
    shoot: 0.3, hit: 0.51, graze: 0.31, bolt: 0.35, pixel: 0.33, dash: 0.28, ready: 0.25, perfect: 0.33, tier: 0.36, laser: 0.35, missile: 0.17, zap: 0.48,
    punch: 0.36, block: 0.58, boom0: 0.31, boom1: 0.28, boom2: 0.53, bomb: 0.36, hurt: 0.72, shieldbreak: 0.59, super: 0.35, beam: 0.19, warn: 0.28, phase: 0.24,
    charge: 0.4, servo: 0.21, slam: 0.29, roar: 0.25, swing: 0.25, glitch: 0.18, type: 0.41, click: 0.51, buy: 0.32, deny: 0.17, upgrade: 0.28, clear: 0.37,
  };   // level of each effect

  let board = null;
  const noise = () => board || (board = (() => { // a clocked shift register: grainy, and lower when the clock is slower
    const n = 44100, b = Sound.K.R.ctx.createBuffer(1, n, n), d = b.getChannelData(0);
    for (let i = 0, y = 0, x = 1; i < n; i++) { if (i % 6 === 0) x = Math.random() < 0.5 ? -1 : 1; y += 0.55 * (x - y); d[i] = y * 0.8; }
    return b;
  })());
  // A capacitor: fast at first, then slower and slower towards the end value.
  const rc = (param, t, from, to, tau) => { param.setValueAtTime(from, t); param.setTargetAtTime(to, t, tau); };

  // One square oscillator. o: tau of the pitch, lp speaker brightness, gate = no decay, swell = grows, fm = [hz, depth in hz], am = [hz from, hz to]
  function vco(v, t, f0, f1, d, vol, o = {}) {
    const g = v.gain(0, v.out), lp = v.filter('lowpass', o.lp || 2400, 0.6, g);
    let end = t + d;
    if (o.swell) { g.gain.setValueAtTime(vol * 0.12, t); g.gain.linearRampToValueAtTime(vol, t + d * o.swell); g.gain.linearRampToValueAtTime(0, end); }
    else if (o.gate) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.002); g.gain.setValueAtTime(vol, end - 0.006); g.gain.linearRampToValueAtTime(0, end); }
    else end = hit(g.gain, t, vol, d);
    const osc = v.osc('square', f0, t, end, lp);
    if (o.steps) o.steps.forEach((f, i) => osc.frequency.setValueAtTime(f, t + i * o.gap)); else if (f1 !== f0) rc(osc.frequency, t, f0, f1, o.tau || d * 0.35);
    if (o.fm) v.osc('square', o.fm[0], t, end, v.gain(o.fm[1], osc.frequency));
    if (o.am) { const m = v.gain(0.5, null), w = v.osc('square', o.am[0], t, end, v.gain(0.5, m.gain)); lp.disconnect(); lp.connect(m); m.connect(g); w.frequency.exponentialRampToValueAtTime(o.am[1], end); }
    return osc;
  }
  // The noise board: clock c0 → c1 (1 = 7 kHz), then one lowpass on its own capacitor.
  function burst(v, t, d, vol, c0, c1, lp0, lp1, swell) {
    const g = v.gain(0, v.out), f = v.filter('lowpass', lp0, 0.9, g), end = swell ? t + d : hit(g.gain, t, vol, d);
    if (swell) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + d * swell); g.gain.linearRampToValueAtTime(0, end); }
    rc(f.frequency, t, lp0, lp1, d * 0.35); rc(v.noise(noise(), t, end, f).playbackRate, t, c0, c1, d * 0.35);
  }
  const thump = (v, t, f, d, vol) => vco(v, t, f * 2.4, f, d, vol, { lp: 230, tau: 0.03 });
  // Notes from one oscillator that is switched, not played.
  const steps = (v, t, notes, gap, last, vol, o) => vco(v, t, 0, 0, gap * (notes.length - 1) + last, vol, { steps: notes.map(mtof), gap, ...o });

  const fx = {
    shoot(v, t, { p }) { vco(v, t, 640 * p, 150 * p, 0.065, 1, { lp: 1300, tau: 0.018 }); },
    hit(v, t, { p }) { burst(v, t, 0.03, 1, 0.55 * p, 0.3, 1900, 700); vco(v, t, 190 * p, 90, 0.03, 0.4, { lp: 700 }); },
    graze(v, t, { p }) { vco(v, t, 1050 * p, 1350 * p, 0.035, 1, { lp: 1500, tau: 0.02 }); },
    bolt(v, t, { p }) { vco(v, t, 0, 0, 0.065, 1, { steps: [660 * p, 990 * p], gap: 0.022, lp: 1700 }); },
    pixel(v, t) { steps(v, t, [79, 84, 91], 0.036, 0.09, 1, { lp: 2600 }); },
    dash(v, t, { p }) { burst(v, t, 0.17, 1, 0.5 * p, 1.4 * p, 500, 1700, 0.35); vco(v, t, 95 * p, 330 * p, 0.14, 0.35, { lp: 900, tau: 0.08 }); },
    ready(v, t) { steps(v, t, [79, 84], 0.045, 0.05, 1, { lp: 1500 }); },
    perfect(v, t) { steps(v, t, [74, 79, 81, 86, 91], 0.042, 0.16, 1, { lp: 3000 }); },
    tier(v, t) { steps(v, t, [79, 84], 0.05, 0.11, 1); vco(v, t, 220, 440, 0.1, 0.3, { lp: 900 }); },
    laser(v, t, { p }) { vco(v, t, 1900 * p, 95 * p, 0.17, 1, { lp: 2600, tau: 0.042 }); },
    missile(v, t, { p }) { burst(v, t, 0.36, 1.4, 0.22 * p, 0.8 * p, 350, 1100, 0.2); vco(v, t, 60 * p, 118 * p, 0.33, 0.45, { lp: 500, tau: 0.2, fm: [31, 14] }); },
    zap(v, t, { p }) { vco(v, t, 1150 * p, 520 * p, 0.12, 1, { lp: 2300, fm: [58, 430 * p] }); },
    punch(v, t, { p }) { thump(v, t, 58 * p, 0.14, 1.6); burst(v, t, 0.09, 1.1, 0.5 * p, 0.15, 1500, 300); },
    block(v, t, { p }) { vco(v, t, 930 * p, 890 * p, 0.09, 0.7, { lp: 2200 }); vco(v, t, 1396 * p, 1340 * p, 0.06, 0.45, { lp: 2200 }); },
    boom0(v, t, { p }) { burst(v, t, 0.27, 1.3, 0.55 * p, 0.14, 2300, 380); thump(v, t, 52 * p, 0.13, 0.9); },
    boom1(v, t, { p }) { burst(v, t, 0.62, 1.4, 0.42 * p, 0.08, 2100, 260); thump(v, t, 42 * p, 0.38, 1.5); },
    boom2(v, t, { p }) { // both boards wide open, and the second bang when you think it is over
      burst(v, t, 1.5, 1.5, 0.45 * p, 0.05, 2400, 170); thump(v, t, 36, 0.8, 2);
      vco(v, t, 480 * p, 34, 0.5, 0.4, { lp: 1200, tau: 0.13, fm: [23, 40] }); burst(v, t + 0.36, 0.8, 0.9, 0.7, 0.1, 1700, 200); thump(v, t + 0.36, 40, 0.5, 1.2);
    },
    bomb(v, t) { vco(v, t, 70, 900, 0.22, 0.8, { gate: 1, tau: 0.22, lp: 1900 }); burst(v, t + 0.22, 1.25, 1.6, 0.6, 0.05, 3000, 150); thump(v, t + 0.22, 34, 0.95, 2.1); },
    hurt(v, t, { p }) { vco(v, t, 720 * p, 62 * p, 0.42, 1, { lp: 2700, tau: 0.13, fm: [34, 120 * p] }); burst(v, t, 0.2, 1, 0.8, 0.2, 2200, 500); thump(v, t, 48, 0.2, 0.8); },
    shieldbreak(v, t, { p }) { [1500, 1180, 900, 640].forEach((f, i) => vco(v, t + i * 0.062, f * p, f * 0.32 * p, 0.09 + i * 0.03, 0.8, { lp: 2600, tau: 0.03 })); burst(v, t, 0.36, 0.8, 1.2, 0.3, 2600, 700); },
    super(v, t) { [62, 67, 69, 74, 79].forEach((m, i) => vco(v, t + i * 0.075, mtof(m) * 0.5, mtof(m), 0.072, 0.8, { gate: 1, tau: 0.016, lp: 2200 })); vco(v, t + 0.38, mtof(81), mtof(81), 0.6, 0.7, { fm: [17, 9] }); vco(v, t + 0.38, mtof(74), mtof(74), 0.6, 0.6); thump(v, t + 0.38, 55, 0.3, 0.9); },
    beam(v, t, { p }) { vco(v, t, 147 * p, 153 * p, 0.47, 0.6, { gate: 1, lp: 2200, fm: [61, 30] }); vco(v, t, 295 * p, 301 * p, 0.47, 0.45, { gate: 1, lp: 2000 }); burst(v, t, 0.47, 0.6, 0.6, 0.5, 1300, 1100, 0.1); },
    warn(v, t) { vco(v, t, 0, 0, 0.6, 1, { gate: 1, steps: [740, 554, 740, 554, 740], gap: 0.12, lp: 2500 }); vco(v, t, 0, 0, 0.6, 0.5, { gate: 1, steps: [370, 277, 370, 277, 370], gap: 0.12, lp: 900 }); },
    phase(v, t) { vco(v, t, 60, 640, 0.6, 0.8, { swell: 0.95, tau: 0.4, lp: 1800, am: [9, 34] }); burst(v, t + 0.6, 0.6, 1.4, 0.6, 0.08, 2400, 220); thump(v, t + 0.6, 38, 0.5, 2); vco(v, t + 0.6, 440, 55, 0.4, 0.5, { lp: 1500, tau: 0.1 }); },
    charge(v, t, { p }) { vco(v, t, 85 * p, 980 * p, 0.72, 1, { swell: 0.96, tau: 0.42, lp: 2400, am: [7, 46] }); vco(v, t, 64 * p, 735 * p, 0.72, 0.5, { swell: 0.96, tau: 0.42, lp: 1500 }); },
    servo(v, t, { p }) { vco(v, t, 98 * p, 196 * p, 0.4, 1, { gate: 1, tau: 0.25, lp: 2000, fm: [27, 38] }); vco(v, t + 0.41, 300 * p, 60, 0.07, 1.1, { lp: 1500 }); burst(v, t + 0.41, 0.05, 0.9, 0.6, 0.3, 1800, 500); },
    slam(v, t, { p }) { thump(v, t, 36 * p, 0.55, 2.2); burst(v, t, 0.42, 1.5, 0.35 * p, 0.07, 1700, 240); vco(v, t, 260 * p, 40, 0.16, 0.7, { lp: 900 }); },
    roar(v, t, { p }) { // two oscillators that cannot agree
      vco(v, t, 104 * p, 58 * p, 1.02, 1, { swell: 0.2, tau: 0.6, lp: 1000, fm: [29, 34] }); vco(v, t, 157 * p, 81 * p, 1.02, 0.8, { swell: 0.2, tau: 0.6, lp: 1300, fm: [23, 46] }); burst(v, t, 1.02, 0.8, 0.3, 0.12, 1200, 450, 0.2);
    },
    swing(v, t, { p }) { burst(v, t, 0.42, 1.3, 0.25 * p, 0.9 * p, 350, 1500, 0.55); vco(v, t, 80 * p, 190 * p, 0.4, 0.4, { swell: 0.55, tau: 0.2, lp: 600 }); },
    glitch(v, t) { vco(v, t, 0, 0, 0.24, 1, { gate: 1, steps: Array.from({ length: 12 }, () => 70 * 2 ** rand(0, 4.6)), gap: 0.02, lp: 2300 }); burst(v, t + rand(0, 0.1), 0.1, 0.8, 1.2, 0.2, 2200, 900); },
    type(v, t, { p }) { vco(v, t, 880 * p, 700 * p, 0.02, 1, { lp: 1500 }); },
    click(v, t, { p }) { vco(v, t, 587 * p, 440 * p, 0.03, 1, { lp: 1500 }); },
    buy(v, t) { steps(v, t, [74, 81, 86], 0.065, 0.2, 1, { lp: 2600 }); },
    deny(v, t) { vco(v, t, 175, 175, 0.09, 1, { gate: 1, lp: 1900 }); vco(v, t + 0.12, 131, 117, 0.18, 1, { gate: 1, lp: 1900 }); },
    upgrade(v, t) { // the beam draws a tower, floor by floor, then the tube glows
      [50, 57, 62, 67, 69, 74].forEach((m, i) => vco(v, t + i * 0.07, mtof(m - 12), mtof(m), 0.068, 0.6 + i * 0.06, { gate: 1, tau: 0.014, lp: 1200 + i * 260 }));
      thump(v, t + 0.42, 36.7, 0.5, 1.6); burst(v, t + 0.42, 0.35, 0.6, 1.2, 0.3, 2600, 600);
      vco(v, t + 0.42, mtof(62), mtof(62), 0.95, 0.5, { lp: 1600 }); vco(v, t + 0.42, mtof(69) * 1.003, mtof(69) * 1.003, 0.95, 0.45, { lp: 2000 });
      vco(v, t + 0.42, 0, 0, 0.95, 0.5, { steps: [74, 81, 86, 81, 86, 91, 86, 93].map(mtof), gap: 0.06, lp: 2800 });
    },
    clear(v, t) { thump(v, t, 46, 0.2, 1.4); burst(v, t, 0.09, 0.8, 0.7, 0.3, 1800, 500); steps(v, t + 0.1, [67, 74, 79], 0.09, 0.09, 0.8, { gate: 1 }); vco(v, t + 0.37, mtof(86), mtof(86), 0.55, 0.7); vco(v, t + 0.37, mtof(79) * 1.004, mtof(79) * 1.004, 0.55, 0.5, { lp: 1600 }); },
  };

  Sound.fx(8, { ...Object.fromEntries(Object.entries(fx).map(([k, f]) => [k, (v, t, q) => { v.out.gain.value *= MIX[k] ?? 1; f(v, t, q); }])) });
}
