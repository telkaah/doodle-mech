// Effects of era 0, Sketch: everything is made at the desk. Pencil on paper, rips, crumples, knocks on wood,
// a ruler over the edge of the table, small mouth pops and a toy thumb piano for the good news.
{
  const { mtof, rand, hit, sweep, blip, hiss } = Sound.K, white = () => Sound.K.R.white;
  const MIX = {
    shoot: 0.25, hit: 0.44, graze: 0.81, bolt: 0.43, pixel: 0.61, dash: 0.51, ready: 0.3, perfect: 0.65, tier: 0.6, laser: 0.71, missile: 0.64, zap: 0.81,
    punch: 0.92, block: 1.7, boom0: 0.97, boom1: 1, boom2: 2.3, bomb: 1.6, hurt: 1.7, shieldbreak: 2.1, super: 1.1, beam: 0.7, warn: 1.6, phase: 0.78,
    charge: 1.5, servo: 0.77, slam: 1.3, roar: 1.9, swing: 0.87, glitch: 0.86, type: 1.1, click: 1, buy: 0.76, deny: 0.95, upgrade: 1, clear: 1.1,
  };   // level of each effect

  // Paper textures, drawn once. fill(d, n) writes one second of sound.
  const tex = {};
  const bake = (name, fill) => tex[name] || (tex[name] = (() => { const n = 44100, b = Sound.K.R.ctx.createBuffer(1, n, n); fill(b.getChannelData(0), n); return b; })());
  const tooth = () => bake('tooth', (d, n) => { // a pencil catching on the grain of the paper
    for (let i = 0, amp = 0, to = 0, left = 0, lp = 0; i < n; i++) {
      if (left-- <= 0) { left = rand(50, 230); to = Math.random() ** 2; }
      amp += (to - amp) * 0.05; lp += 0.35 * (Math.random() * 2 - 1 - lp); d[i] = lp * amp * 3;
    }
  });
  const crumple = () => bake('crumple', (d, n) => { // hundreds of small folds snapping, few of them loud
    for (let k = 0; k < 420; k++) {
      const at = Math.random() * n | 0, len = rand(40, 420), vol = 0.12 + 0.88 * Math.random() ** 4, w = rand(0.12, 0.5);
      for (let i = 0, lp = 0; i < len; i++) { lp += w * (Math.random() * 2 - 1 - lp); d[(at + i) % n] += lp * vol * 1.6 * Math.exp(-5 * i / len); }
    }
  });

  // A stroke: noise that swells and fades. up = how much of it is the swell.
  function stroke(v, buf, t, d, vol, f0, f1, q = 1, up = 0.3) {
    const g = v.gain(0, v.out), f = v.filter('bandpass', f0, q, g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + d * up); g.gain.linearRampToValueAtTime(0, t + d);
    sweep(f.frequency, t, f0, f1, d);
    v.noise(buf, t, t + d, f);
  }
  // To and fro without lifting the pencil. marks: [seconds, frequency, level] at each turn.
  function scribble(v, t, marks, end, vol, q = 1.1) {
    const g = v.gain(0, v.out), f = v.filter('bandpass', marks[0][1], q, g);
    g.gain.setValueAtTime(0, t);
    marks.forEach(([at, hz, a], i) => {
      const next = i < marks.length - 1 ? marks[i + 1][0] : end;
      f.frequency.linearRampToValueAtTime(hz, t + at + 0.002);
      g.gain.linearRampToValueAtTime(vol * a, t + (at + next) / 2); g.gain.linearRampToValueAtTime(vol * a * (i < marks.length - 1 ? 0.25 : 0), t + next);
    });
    v.noise(tooth(), t, t + end, f);
  }
  const pop = (v, t, f0, f1, d, vol) => blip(v, 'sine', t, f0, f1, d, vol, v.out, 0.003);          // lips
  const thump = (v, t, f, d, vol) => blip(v, 'sine', t, f * 2.2, f, d, vol, v.out, 0.002);         // the table top
  const knock = (v, key, t, vol, o) => v.play('D_desk', key, t, undefined, vol, o) || thump(v, t, 150, 0.08, vol * 0.6);
  const tine = (v, t, m, vol) => v.play('D_tine', m, t, undefined, vol) || pop(v, t, mtof(m), mtof(m), 0.25, vol * 0.6);
  // A ruler held over the edge: a buzz against the wood that settles into a note.
  function twang(v, t, f0, f1, d, vol, bright = 2200) {
    const g = v.gain(0, v.out), end = hit(g.gain, t, vol, d, 0.002), lp = v.filter('lowpass', bright, 2, g);
    sweep(lp.frequency, t, bright, 300, d);
    const o = v.osc(Sound.K.R.p12, f0, t, end, lp); sweep(o.frequency, t, f0, f1, d);
    const w = v.osc('sine', 13, t, end, v.gain(30, o.detune)); sweep(w.frequency, t, 9, 26, d);    // it wobbles faster as it dies
  }
  // A voice that is not trying to be a machine: a buzz through one moving vowel.
  function voice(v, t, d, vol, f0, f1, v0, v1, up) {
    const g = v.gain(0, v.out), f = v.filter('bandpass', v0, 1.6, g), end = t + d;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + d * up); g.gain.linearRampToValueAtTime(vol * 0.7, t + d * 0.85); g.gain.linearRampToValueAtTime(0, end);
    sweep(f.frequency, t, v0, v1, d * 0.8);
    const o = v.osc('sawtooth', f0, t, end, f); sweep(o.frequency, t, f0, f1, d);
    return { o, g, end };
  }

  const fx = {
    shoot(v, t, { p }) { pop(v, t, 430 * p, 215 * p, 0.05, 1); hiss(v, white(), t, 0.02, 0.35, 'bandpass', 1300 * p, 900, 1, v.out); },
    hit(v, t, { p }) { stroke(v, tooth(), t, 0.05, 1.2, 1500 * p, 1000 * p, 1.2, 0.1); pop(v, t, 260 * p, 190 * p, 0.03, 0.5); },
    graze(v, t, { p }) { stroke(v, tooth(), t, 0.065, 1, 1200 * p, 1800 * p, 2); },
    bolt(v, t, { p }) { pop(v, t, 520 * p, 1050 * p, 0.055, 1); },
    pixel(v, t, { p }) { pop(v, t, 587 * p, 880 * p, 0.05, 0.5); tine(v, t, 81, 0.6); tine(v, t + 0.06, 86, 0.8); },
    dash(v, t, { p }) { stroke(v, tooth(), t, 0.17, 1.6, 650 * p, 2600 * p, 0.9, 0.55); stroke(v, white(), t, 0.15, 0.25, 400 * p, 1500 * p, 0.8, 0.5); },
    ready(v, t) { pop(v, t, 700, 880, 0.03, 0.7); pop(v, t + 0.06, 880, 1175, 0.045, 1); },
    perfect(v, t) { stroke(v, tooth(), t, 0.12, 0.5, 1200, 2600); [74, 81, 86, 88].forEach((m, i) => tine(v, t + i * 0.055, m, 0.55 + i * 0.12)); },
    tier(v, t) { pop(v, t, 500, 900, 0.04, 0.4); tine(v, t, 79, 0.7); tine(v, t + 0.065, 84, 0.9); },
    laser(v, t, { p }) { twang(v, t, 420 * p, 150 * p, 0.17, 0.8); pop(v, t, 1500 * p, 320 * p, 0.11, 0.55); },
    missile(v, t, { p }) { stroke(v, tooth(), t, 0.34, 1.4, 500 * p, 2100 * p, 1, 0.35); pop(v, t, 330 * p, 780 * p, 0.3, 0.16); },
    zap(v, t, { p }) { scribble(v, t, [[0, 1700 * p, 1], [0.035, 700 * p, 1], [0.07, 2000 * p, 1]], 0.12, 1.6, 2); twang(v, t, 240 * p, 190 * p, 0.1, 0.3); },
    punch(v, t, { p }) { knock(v, 'boxlow', t, 0.8, { rate: 0.95 * p }); knock(v, 'box', t, 0.6, { rate: 1.3 * p }); thump(v, t, 66 * p, 0.12, 0.4); stroke(v, crumple(), t, 0.1, 2, 1300 * p, 700, 0.7, 0.05); },
    block(v, t, { p }) { knock(v, 'slap', t, 0.5, { rate: 0.85 * p }); knock(v, 'wood', t, 0.5, { rate: 1.1 * p }); },
    boom0(v, t, { p }) { stroke(v, crumple(), t, 0.24, 2.8, 1500 * p, 500 * p, 0.6, 0.06); thump(v, t, 72 * p, 0.15, 0.6); },
    boom1(v, t, { p }) {
      knock(v, 'thud', t, 0.8, { rate: 1.1 * p }); thump(v, t, 50 * p, 0.32, 0.7);
      stroke(v, tooth(), t, 0.16, 1.4, 700 * p, 2200 * p, 1, 0.8);                                 // the rip
      stroke(v, crumple(), t + 0.09, 0.42, 1.9, 1500 * p, 420 * p, 0.6, 0.08);
    },
    boom2(v, t, { p }) { // the whole pad goes, page after page, and ends up on the floor
      knock(v, 'thud', t, 1, { rate: 0.8 * p }); thump(v, t, 40, 0.75, 1);
      stroke(v, tooth(), t, 0.3, 1.5, 500 * p, 2600 * p, 0.9, 0.85);
      stroke(v, crumple(), t + 0.12, 1.15, 2.2, 1700 * p, 350 * p, 0.5, 0.1);
      knock(v, 'box', t + 0.36, 0.7, { rate: 0.7 * p }); thump(v, t + 0.36, 46, 0.45, 0.6);
      [0.62, 0.75, 0.84].forEach((s, i) => knock(v, 'wood', t + s, 0.24 - i * 0.05, { rate: 0.7 + i * 0.12 }));
    },
    bomb(v, t) { // a big scribble, then both hands flat on the desk
      stroke(v, tooth(), t, 0.24, 1.8, 500, 3000, 1, 0.9);
      knock(v, 'thud', t + 0.22, 1, { rate: 0.75 }); knock(v, 'box', t + 0.23, 0.7); thump(v, t + 0.22, 38, 0.8, 1);
      stroke(v, crumple(), t + 0.24, 1, 2, 2000, 300, 0.5, 0.05);
      [0.42, 0.5, 0.61, 0.7].forEach((s, i) => knock(v, i % 2 ? 'tap' : 'wood', t + s, 0.26 - i * 0.05, { rate: 1.3 - i * 0.12 })); // the pencils jump
    },
    hurt(v, t, { p }) { twang(v, t, 330 * p, 98 * p, 0.42, 1.2, 3000); stroke(v, tooth(), t, 0.22, 2, 900 * p, 2600 * p, 0.9, 0.6); knock(v, 'boxlow', t, 0.8); thump(v, t, 70 * p, 0.16, 0.6); },
    shieldbreak(v, t, { p }) { [1.2, 1.45, 0.95].forEach((r, i) => knock(v, 'slap', t + i * 0.07, 0.8 - i * 0.12, { rate: r * p })); twang(v, t + 0.02, 520 * p, 130 * p, 0.36, 0.7, 3600); stroke(v, crumple(), t + 0.05, 0.4, 1.5, 2400, 700, 0.7, 0.1); },
    super(v, t, q) { [62, 69, 74, 76, 81, 86].forEach((m, i) => tine(v, t + i * 0.062, m, 0.6 + i * 0.05)); tine(v, t + 0.4, 81, 0.5); tine(v, t + 0.4, 88, 0.6); twang(v, t, 98, 294, 0.45, 0.35); stroke(v, tooth(), t, 0.42, 0.9, 700, 2800, 1, 0.9); q.verb(0.12); },
    beam(v, t, { p }) { // shading as fast as the hand goes
      scribble(v, t, [0, 1, 2, 3, 4, 5].map(i => [i * 0.076, (i % 2 ? 1700 : 800) * p, 1]), 0.46, 1.4);
      voice(v, t, 0.46, 0.45, 147 * p, 156 * p, 500, 620, 0.1);
    },
    warn(v, t) { [0, 0.17, 0.34].forEach((s, i) => { knock(v, 'box', t + s, 0.8, { rate: 1.15 }); twang(v, t + s, i % 2 ? 220 : 311, i % 2 ? 208 : 294, i === 2 ? 0.36 : 0.15, 0.9, 3200); }); },
    phase(v, t) { // a page is turned, a new one lands
      stroke(v, tooth(), t, 0.6, 1.5, 350, 2400, 0.8, 0.8); stroke(v, white(), t + 0.1, 0.5, 0.35, 300, 1800, 0.7, 0.8); voice(v, t, 0.6, 0.35, 98, 220, 400, 1100, 0.9);
      knock(v, 'thud', t + 0.58, 1, { rate: 0.85 }); thump(v, t + 0.58, 44, 0.5, 0.9); stroke(v, crumple(), t + 0.6, 0.4, 1.3, 1500, 500, 0.6, 0.05);
    },
    charge(v, t, { p }) { // drawing faster and faster, with a hum that climbs
      scribble(v, t, [0, 0.13, 0.25, 0.35, 0.44, 0.51, 0.57, 0.62, 0.66, 0.69].map((s, i) => [s, (i % 2 ? 1150 : 650) * (1 + i * 0.09) * p, 0.35 + i * 0.08]), 0.72, 1.7);
      voice(v, t, 0.72, 0.9, 110 * p, 440 * p, 400, 1600, 0.95);
    },
    servo(v, t, { p }) { // the ruler dragged over the edge, notch by notch
      const g = v.gain(0, v.out), f = v.filter('bandpass', 700, 1.1, g), o = v.osc(Sound.K.R.p12, 24, t, t + 0.42, f);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(3, t + 0.03); g.gain.setValueAtTime(3, t + 0.36); g.gain.linearRampToValueAtTime(0, t + 0.42);
      sweep(f.frequency, t, 500 * p, 1300 * p, 0.4); sweep(o.frequency, t, 24 * p, 58 * p, 0.4);
      voice(v, t, 0.4, 0.5, 82 * p, 123 * p, 300, 700, 0.1); knock(v, 'wood', t + 0.41, 0.8, { rate: 0.8 }); thump(v, t + 0.41, 90, 0.07, 0.4);
    },
    slam(v, t, { p }) { knock(v, 'thud', t, 1, { rate: 0.8 * p }); knock(v, 'box', t, 0.7, { rate: 0.8 * p }); thump(v, t, 44 * p, 0.45, 0.7); stroke(v, crumple(), t, 0.42, 3, 1300, 400, 0.6, 0.06); knock(v, 'slap', t, 0.6, { rate: 0.6 * p }); knock(v, 'tap', t + 0.13, 0.2, { rate: 0.7 }); },
    roar(v, t, { p }) { // someone at the desk does the monster
      for (const [f, a, w] of [[131, 1, 23], [98, 0.8, 31]]) {
        const x = voice(v, t, 1.05, a, f * 1.25 * p, f * 0.72 * p, 420, 900, 0.12), am = v.gain(a * 0.45, x.g.gain); v.osc('sine', w, t, x.end, am);
      }
      const g = v.gain(0, v.out), f = v.filter('bandpass', 700, 0.8, g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.12); g.gain.linearRampToValueAtTime(0, t + 1); sweep(f.frequency, t, 600, 1500, 0.35); v.noise(white(), t, t + 1, f);
    },
    swing(v, t, { p }) { stroke(v, white(), t, 0.42, 1, 300 * p, 1100 * p, 0.8, 0.55); stroke(v, tooth(), t + 0.05, 0.34, 1.4, 500 * p, 1900 * p, 0.9, 0.5); },
    glitch(v, t, { p }) { // the eraser goes to and fro
      scribble(v, t, [0, 0.05, 0.1, 0.13, 0.19].map(s => [s, rand(600, 2000) * p, rand(0.5, 1)]), 0.24, 1.8, 1.5); twang(v, t + 0.04, rand(180, 420), rand(90, 500), 0.17, 0.5); pop(v, t + 0.17, 900 * p, 200, 0.05, 0.6);
    },
    type(v, t, { p }) { stroke(v, tooth(), t, 0.028, 1, 1300 * p, 1000 * p, 1.4, 0.1); pop(v, t, 330 * p, 260 * p, 0.018, 0.35); },
    click(v, t, { p }) { knock(v, 'wood', t, 0.6, { rate: 1.25 * p, r: 0.03 }); pop(v, t, 500 * p, 380 * p, 0.025, 0.25); },
    buy(v, t) { stroke(v, tooth(), t, 0.07, 0.8, 1100, 2000); pop(v, t + 0.04, 440, 880, 0.045, 0.5); tine(v, t + 0.07, 81, 0.8); tine(v, t + 0.14, 86, 0.9); },
    deny(v, t) { twang(v, t, 165, 147, 0.1, 0.9, 1300); twang(v, t + 0.12, 123, 104, 0.17, 1, 1100); knock(v, 'boxlow', t, 0.3); knock(v, 'boxlow', t + 0.12, 0.35, { rate: 0.85 }); },
    upgrade(v, t, q) { // one long confident line, and the drawing comes alive
      stroke(v, tooth(), t, 0.4, 1.3, 500, 3200, 1.1, 0.85); stroke(v, tooth(), t + 0.42, 0.13, 0.9, 1800, 1100, 1.2);
      [62, 69, 74, 76, 81].forEach((m, i) => tine(v, t + i * 0.08, m, 0.65 + i * 0.05));
      knock(v, 'box', t + 0.42, 0.5); thump(v, t + 0.42, 73, 0.35, 0.5); [62, 69, 74, 81, 86].forEach((m, i) => tine(v, t + 0.42 + i * 0.012, m, 0.62));
      stroke(v, crumple(), t + 0.42, 0.5, 0.45, 2400, 1500, 0.8, 0.1); pop(v, t + 0.58, 600, 1175, 0.05, 0.3); pop(v, t + 0.7, 880, 1760, 0.05, 0.25); tine(v, t + 0.7, 88, 0.5); q.verb(0.2);
    },
    clear(v, t, q) { // a rubber stamp and a small tune
      knock(v, 'box', t, 0.8); thump(v, t, 58, 0.22, 0.7); stroke(v, crumple(), t, 0.12, 0.8, 1300, 700, 0.6, 0.05);
      [[0.1, 74], [0.19, 79], [0.28, 81]].forEach(([s, m]) => tine(v, t + s, m, 0.7)); [74, 81, 86].forEach(m => tine(v, t + 0.42, m, 0.65)); q.verb(0.12);
    },
  };

  Sound.fx(0, { banks: ['D_desk', 'D_tine'], ...Object.fromEntries(Object.entries(fx).map(([k, f]) => [k, (v, t, q) => { v.out.gain.value *= MIX[k] ?? 1; f(v, t, q); }])) });
}
