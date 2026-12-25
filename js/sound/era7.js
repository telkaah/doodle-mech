// Ink, today: a live band in a small club. Tenor sax, upright bass, piano, organ, muted guitar, brass and real drums.
// Tracks: lead sax · trumpet muted · solo piano right hand · chord piano · organ · brass · arp muted guitar · bass upright
//         kick snare hat ride brush stick crash tom snap
{
  const { mtof, hit, sweep, hiss, vibrato } = Sound.K;

  // Loudness corrections, so that every recorded note of an instrument speaks equally.
  const LEV = {
    C_sax: { 48: .83, 52: .49, 56: .51, 60: .53, 64: .45, 68: .62, 72: .63, 74: .54, 78: .6 },
    C_piano: { 34: 1.14, 40: .81, 46: .8, 52: .95, 58: 1.17, 64: 1.03, 70: .95, 76: 1.07, 82: 1.04 },
    C_upright: { 28: .62, 33: .73, 38: .7, 43: .88, 48: .8 },
    C_brass: { 43: 1.24, 48: 1.25, 55: 1.24, 60: .99, 65: .9, 70: .82, 76: .69 },
    C_mutetpt: { 55: .85, 60: .77, 65: .72, 70: .67, 76: .6 },
    C_vibes: { 55: .91, 60: .98, 67: .95, 72: .77, 79: 1.24 },
    C_gmute: { 35: .74, 40: .8, 47: .8, 53: .99, 59: 1.13, 65: 1.6 },
  };
  const lev = (b, m) => { let k, d = 99; for (const x in LEV[b]) if (Math.abs(x - m) < d) { d = Math.abs(x - m); k = x; } return LEV[b][k]; };
  const note = (v, b, m, t, dur, vol, o) => v.play(b, m, t, dur, vol * lev(b, m), o);
  const drum = (v, k, t, vol, rate, o) => v.play('C_kit', k, t, undefined, vol, { rate, ...o });

  // One filter that stays on a track, shared by all its notes.
  const kept = new WeakMap();
  const tone = (v, key, type, f, q, gain) => {
    let m = kept.get(v.out); if (!m) kept.set(v.out, m = {});
    if (!m[key]) { const n = m[key] = v.out.context.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = gain || 0; n.connect(v.out); }
    return m[key];
  };

  // The club: one short recording-like room, fed from the tracks named here. One channel in, two decorrelated out: a third of the work of a stereo room.
  const WET = { lead: .3, trumpet: .32, solo: .2, chord: .16, organ: .1, brass: .28, vibes: .34, snare: .2, brush: .08, stick: .22, tom: .2, snap: .5, crash: .1 };
  let club = null;
  const wired = new WeakSet();
  const room = (ctx, own, secs, dark, dest) => {
    const rate = ctx.sampleRate, len = Math.floor(rate * secs), ir = ctx.createBuffer(1, len, rate), d = ir.getChannelData(0);
    for (let i = 0, lp = 0; i < len; i++) { lp += dark * (Math.random() * 2 - 1 - lp); d[i] = lp * Math.pow(1 - i / len, 3) * Math.min(1, i / (rate * .004)); }
    const c = own(ctx.createConvolver()), m = own(ctx.createChannelMerger(2)), late = own(ctx.createDelay(.05));
    c.buffer = ir; late.delayTime.value = .0117; c.connect(m, 0, 0); c.connect(late); late.connect(m, 0, 1); m.connect(dest);
    return c;
  };
  const wire = (v, k) => { if (WET[k] && club && !wired.has(v.out)) { wired.add(v.out); const g = v.out.context.createGain(); g.gain.value = WET[k]; v.out.connect(g); g.connect(club); } };

  // A wind player: slides into marked notes, scoops into accents, adds vibrato to long notes.
  const wind = (v, b, m, t, dur, vol, vel, q, deep) => {
    const slur = q.from !== null && q.from !== m, f = v.filter('lowpass', 1300 + 3000 * vel, .4, v.out);
    const n = note(v, b, m, t, dur * .97, vol * vel, { a: slur ? .03 : .01, r: .07, start: slur ? .08 : 0, dest: f });
    if (!n) return;
    const r = n.playbackRate.value, off = slur ? Math.max(-4, Math.min(4, q.from - m)) : vel > 1.2 ? -1.2 : 0;
    if (off) { n.playbackRate.setValueAtTime(r * Math.pow(2, off / 12), t); n.playbackRate.exponentialRampToValueAtTime(r, t + Math.min(.1, dur * .45)); }
    if (dur > .4 && n.detune) vibrato(v, n, t, t + dur + .08, 5.1, deep, .22);
  };

  let bars = null, barsOf = null;       // the organ's drawbars as one wave
  const organWave = () => { const R = Sound.K.R; if (barsOf !== R.ctx) { barsOf = R.ctx; const p = [[1, .8], [2, 1], [3, .7], [4, .35], [6, .12], [8, .2]]; bars = R.wave(x => p.reduce((a, [h, g]) => a + g * Math.sin(2 * Math.PI * h * x), 0) / 2.4); } return bars; };

  const inst = {
    lead(v, t, dur, m, vel, q) { wind(v, 'C_sax', m, t, dur, .62, vel, q, 16); },
    trumpet(v, t, dur, m, vel, q) { wind(v, 'C_mutetpt', m, t, dur, .42, vel, q, 12); },
    solo(v, t, dur, m, vel, q) { note(v, 'C_piano', m, t + q.n * .008, dur + .05, .62 * vel, { r: .16, dest: vel < .8 ? tone(v, 'soft', 'lowpass', 2500, .3) : v.out }); },
    chord(v, t, dur, ms, vel) { const f = vel < .8 ? tone(v, 'soft', 'lowpass', 1800, .3) : tone(v, 'hard', 'lowpass', 4000, .3); ms.forEach((m, i) => note(v, 'C_piano', m, t + i * .007, dur + .03, .36 * vel, { r: .12, dest: f })); },
    organ(v, t, dur, ms, vel) {
      const g = v.gain(0), end = Sound.K.env(g.gain, t, .1 * vel, .03, .1, .85, dur, .14); g.connect(tone(v, 'soft', 'lowpass', 2600, .3));
      const o = ms.map(m => v.osc(organWave(), mtof(m) / 2, t, end, g)); vibrato(v, o, t, end, 6.3, 7, .02);
    },
    brass(v, t, dur, ms, vel, q) {
      const f = v.filter('lowpass', 1200 + 2600 * vel, .4, v.out);
      ms.forEach((m, i) => { const n = note(v, i === ms.length - 1 ? 'C_mutetpt' : 'C_brass', m, t + i * .004, dur * .95, .3 * vel, { a: .012, r: .06, start: .05, dest: f }); if (n && vel > 1.2) { const r = n.playbackRate.value; n.playbackRate.setValueAtTime(r * .95, t); n.playbackRate.linearRampToValueAtTime(r, t + .06); } });
    },
    vibes(v, t, dur, m, vel) { note(v, 'C_vibes', m, t, dur + .5, .5 * vel, { r: .5 }); },
    arp(v, t, dur, m, vel) { note(v, 'C_gmute', m, t, dur + .06, .5 * vel, { r: .05, dest: tone(v, 'thin', 'highpass', 260, .3) }); },
    bass(v, t, dur, m, vel, q) {
      const f = tone(v, 'finger', 'peaking', 850, .8, 9);    // finger noise, so that small speakers follow the line
      const n = note(v, 'C_upright', m, t, dur * .96, .8 * vel, { a: .003, r: .06, dest: f });
      if (n && q.from !== null && q.from !== m) { const r = n.playbackRate.value; n.playbackRate.setValueAtTime(r * Math.pow(2, Math.max(-3, Math.min(3, q.from - m)) / 12), t); n.playbackRate.exponentialRampToValueAtTime(r, t + .07); }
    },
    kick(v, t, d, m, vel) {
      drum(v, 'kick', t, .75 * vel, 1.2);
      const g = v.gain(0, v.out), end = hit(g.gain, t, .5 * vel, .17, .002), o = v.osc('sine', 110, t, end, g); sweep(o.frequency, t, 130, 50, .06);
    },
    snare(v, t, d, m, vel) {
      if (vel < .7) return void drum(v, 'ghost', t, .5 * vel, 1);
      drum(v, vel > 1.1 ? 'snare' : 'snare2', t, .8 * vel, 1.06);
      hiss(v, Sound.K.R.white, t, .13, .12 * vel, 'bandpass', 3200, 2400, .6, v.out);
    },
    hat(v, t, d, m, vel) { if (vel > 1.1) drum(v, 'loose', t, .3 * vel, 1.05); else drum(v, vel > .8 ? 'hat' : 'hat2', t, .42 * vel, 1 + Math.random() * .04); },
    ride(v, t, d, m, vel) { v.play('C_ride', vel > 1.1 ? 'bell' : 'ride', t, .5 + vel * .3, (vel > 1.1 ? .3 : .5) * vel, { r: .4, dest: tone(v, 'thin', 'highpass', 500, .3) }); },
    foot(v, t, d, m, vel) { drum(v, 'foot', t, .4 * vel, 1); },
    brush(v, t, d, m, vel) { hiss(v, Sound.K.R.white, t, .05 + .13 * vel, .16 * vel, 'bandpass', 2600, 3400, .5, v.out, .02 + .02 / vel); },
    stick(v, t, d, m, vel) { drum(v, 'stick', t, .7 * vel, 1); },
    crash(v, t, d, m, vel) { v.play('C_cym', vel > 1.1 ? 'crash' : 'clash', t, undefined, .5 * vel); },
    tom(v, t, d, m, vel) { drum(v, m > 60 ? 'tomh' : 'toml', t, .8 * vel, Math.pow(2, (m - (m > 60 ? 64 : 57)) / 12)); },
    snap(v, t, d, m, vel) { drum(v, 'clap', t, .35 * vel, 1.25); },
  };
  // The last boss has only eight tracks: when its hero theme comes, the brass joins the piano. It is the only song at 160.
  const alone = inst.chord;
  inst.chord = (v, t, dur, ms, vel, q) => { alone(v, t, dur, ms, vel, q); if (q.part[0] === 'H' && Math.abs(q.step - 15 / 160) < 1e-6) inst.brass(v, t, dur, ms, .8 * vel, q); };
  for (const k in inst) { const f = inst[k]; inst[k] = (v, ...a) => { wire(v, k); f(v, ...a); }; inst[k].poly = k === 'chord' || k === 'organ' || k === 'brass'; }

  // ---------------------------------------------------------------- Red Line: funk with a swinging sixteenth
  const R1 = 'c2:3 .:1 c2:1, .:1 eb2:2 f2:2 f#2:1 g2:3 bb1:2 | ', R2 = 'c2:3 .:1 c3:1 .:1 bb2:2 g2:2 f2:1 eb2:3 b1:2 | ';
  const RA = 'ab1:3 .:1 ab1:1, .:1 ab2:2 gb2:2 f2:1 eb2:3 c2:2 | ', RG = 'g1:3 .:1 g1:1, .:1 f2:2 d2:2 b1:1 d2:3 b1:2 | ';
  const cm = (x, y) => `.:6 ${x}:1! .:3 ${x}:2 .:4 | ${y}:1, .:5 ${y}:3 .:7 | `;
  const CM = '[eb3 g3 bb3 d4]', CM6 = '[eb3 g3 c4]', AB = '[gb3 c4 f4]', G7 = '[f3 ab3 b3]';
  const funkA = {
    kick: 'x.....o...x..... x..x......x..o.. x.....o...x..... x..x..x...x.....',
    snare: '....X..-.-..X..- .-..X..-....X.-- ....X..-.-..X..- .-..X..-.o..X.oo',
    hat: 'x.o-x.o.x.o-x.X. x.o-x.o.x.o.x.o-',
  };
  const Alead = `~g4:3! f4:1 eb4:2 c4:4 .:6 | .:4 bb3:2 c4:2 eb4:2 ~f#4:1 f4:1 eb4:2 c4:2 | f4:6! eb4:2 .:2 c4:2 eb4:2 f4:2 | ~g4:4 f4:2 d4:2 b3:6 .:2 |
      ~g4:3! f4:1 eb4:2 c4:4 .:2 g4:2 bb4:2 | c5:5! bb4:1 g4:2 bb4:2 g4:2 f4:2 eb4:2 | f4:3 gb4:3 f4:2 eb4:4 c4:4 | `;

  const redLine = {
    name: 'Red Line', trim: 1.12, bpm: 112, swing: [2, .57], order: 'I |: A A2 B C D A3',
    parts: {
      I: { bars: 4, bass: R1 + R2 + R1 + 'c2:3 .:1 c3:1 .:1 bb2:2 g2:2 f2:1 eb2:3 b1:2',
        drums: { snap: '....x.......x...', stick: '................ ................ ..x...x...x..... ..x...x.........', kick: '................ ................ x.....o...x..... x..x............', tom: '................ ................ ................ ................', snare: '................ ................ ................ .........oxoX.XX', hat: '................ ................ x.o-x.o.x.o-x.o. x.o-x.o.........' } },
      A: { bars: 8, lead: Alead + 'b3:3 d4:3 f4:2 ab4:4 g4:2 .:2', bass: R1 + R2 + RA + RG + R1 + R2 + RA + RG,
        chord: cm(CM, CM6) + cm(AB, G7) + cm(CM, CM6) + `.:6 ${AB}:1! .:3 ${AB}:2 .:4 | ${G7}:1 .:5 ${G7}:3 .:3 ${G7}:2! .:2`, drums: { ...funkA, crash: 'x' + '.'.repeat(127) } },
      A2: { bars: 8, lead: `~g4:3! f4:1 eb4:2 c4:4 .:6 | .:4 bb3:2 c4:2 eb4:2 ~f#4:1 f4:1 eb4:2 c4:2 | f4:6! eb4:2 .:2 c4:2 eb4:2 f4:2 | ~g4:4 f4:2 d4:2 b3:4 .:2 g4:2 |
          c5:3! bb4:1 g4:2 c5:4 .:2 bb4:2 c5:2 | ~eb5:5! c5:1 bb4:2 c5:2 bb4:1 g4:1 f4:2 eb4:2 | gb4:3 f4:3 eb4:2 c4:4 ~eb4:4 | d4:3 b3:3 g3:2 c4:6 .:2`,
        bass: R1 + R2 + RA + RG + R1 + R2 + RA + 'g1:3 .:1 g2:1 .:1 f2:2 c2:3 .:1 c2:2 d2:1 eb2:1',
        chord: cm(CM, CM6) + cm(AB, G7) + cm(CM, CM6) + `.:6 ${AB}:1! .:3 ${AB}:2 .:4 | ${G7}:1 .:7 ${CM6}:4! .:4`,
        arp: `{.:2 g4:1 .:1 bb4:1, .:1 c5:1 .:1 .:2 bb4:1 .:1 g4:1, .:1 eb4:1 .:1 |}*2 {.:2 f4:1 .:1 ab4:1, .:1 c5:1 .:1 .:2 ab4:1 .:1 f4:1, .:1 eb4:1 .:1 |}*1 .:2 d4:1 .:1 f4:1, .:1 ab4:1 .:1 .:2 f4:1 .:1 d4:1, .:1 b3:1 .:1`,
        brass: `.:16 | .:10 [g3 bb3 eb4]:1 .:1 [g3 c4 eb4]:2! .:2 | .:16 | .:10 [f3 b3 d4]:1! .:5 | .:16 | .:16 | .:6 [gb3 c4 f4]:1! .:9 | [f3 b3 d4]:1! .:7 [g3 c4 eb4]:3! .:5`, drums: funkA },
      B: { bars: 8, lead: `ab4:6 g4:2 ~c5:6 .:2 | ~bb4:3 ab4:1 g4:4 d4:4 .:4 | g4:6 f4:2 ~bb4:6 .:2 | ~ab4:3 g4:1 eb4:4 c4:4 .:4 | f4:3 ab4:3 c5:2 ~d5:6! .:2 | b4:3 ab4:3 f4:2 d4:4 ~eb4:2 d4:2 | c4:6 eb4:2 g4:6 .:2 | .:2 g4:2 ab4:2 a4:2 bb4:2 b4:2! .:4`,
        bass: `f1:4 ab1:4 c2:4 eb2:3 e2:1, | d2:4 f2:4 ab2:3 g2:1, f2:2 e2:2 | eb2:4 g2:4 bb2:4 g2:3 a2:1, | ab2:4 g2:4 eb2:4 c2:4 | d2:4 f2:4 ab2:3 f2:1, d2:4 | g1:4 b1:4 d2:4 f2:3 d2:1, | c2:4 eb2:4 g2:4 bb2:4 | g2:2! .:2 f2:2 eb2:2 d2:2 b1:2! .:4`,
        organ: `[eb3 ab3 c4]:16 | [d3 ab3 c4]:16 | [d3 g3 bb3]:16 | [eb3 ab3 c4]:16 | [c3 f3 ab3]:16 | [b2 f3 ab3]:16 | [bb2 eb3 g3]:14 .:2 | [b2 f3 g3]:2! .:14`,
        chord: `.:6 [eb4 g4 c5]:1, .:9 | .:10 [c4 d4 g4]:1, .:5 | .:6 [d4 f4 bb4]:1, .:9 | .:10 [c4 eb4 g4]:1, .:5 | .:6 [c4 f4 ab4]:1, .:9 | .:10 [b3 f4 ab4]:1, .:5 | .:6 [bb3 d4 g4]:1, .:9 | [b3 f4 g4]:1! .:9 [f4 g4 b4]:1! .:5`,
        drums: { ride: 'x...x.o-x...x.o-'.repeat(7) + 'X.........x.....', foot: '....x.......x...'.repeat(7) + '................', kick: 'x.......o....... o.......o.....o. '.repeat(3) + 'x.......o....... x.........X.....', snare: '....-..-....o..- .-..o.......o.-- '.repeat(3) + '....-..-....o..- X.........X..xxX', crash: 'x' + '.'.repeat(111) + 'x...............' } },
      C: { bars: 8, solo: `.:2 g4:2 bb4:1 c5:2 eb5:1! .:2 d5:1 c5:1 bb4:2 g4:2 | a4:3 c5:1 .:2 eb5:2 d5:2 c5:1 a4:3 .:2 | [eb4 g4 c5]:1! .:2 [eb4 g4 c5]:1 .:2 [f4 bb4 d5]:2! [eb4 g4 c5]:3 .:5 | .:2 c5:1 d5:1 eb5:1 f5:1 g5:2 a5:3! g5:1 eb5:2 c5:2 |
          f5:4/3 eb5:4/3 c5:4/3 bb4:2 ab4:2 gb4:2 f4:2 eb4:4 | d4:1 f4:1 ab4:1 b4:1 d5:2 f5:2 ab5:4! g5:2 .:2 | [g4 c5 eb5]:3! .:3 [f4 bb4 d5]:2 .:2 [eb4 a4 c5]:4 .:2 | .:16`,
        bass: `c2:3 g2:1, .:2 c3:2 bb2:2 g2:1 f2:1 g2:2 e2:2 | f2:3 c2:1, .:2 a2:2 g2:2 f2:1 eb2:1 d2:2 b1:2 | c2:3 g2:1, .:2 c3:2 bb2:2 g2:1 f2:1 g2:2 e2:2 | f2:3 c2:1, .:2 f2:2 eb2:2 c2:1 a1:1 bb1:2 g1:2 | ${RA} ${RG} c2:3 .:3 bb1:2 .:2 a1:4 .:2 | c2:2! .:14`,
        chord: `${CM}:2, .:8 ${CM}:1, .:5 | .:4 [eb3 a3 d4]:2, .:10 | .:16 | .:4 [eb3 a3 d4]:2, .:10 | ${AB}:2, .:14 | .:6 ${G7}:2, .:8 | .:16 | .:16`,
        lead: '.:16 | .:16 | .:16 | .:16 | .:16 | .:16 | .:16 | .:4 g4:1 bb4:1 c5:1 bb4:1 ~eb5:2! c5:2 bb4:1 g4:1 f4:1 eb4:1',
        drums: { ride: 'x..ox.o-x..ox.o. '.repeat(6) + 'x.....x...x..... ................', stick: '....x.......x... ....x......-x... '.repeat(3) + '....x.......x... ................', kick: 'x..o......x..... o.....x...x..... '.repeat(3) + 'x.....x...x..... X...............', snare: '.......-.-.....- .......-.-....-- '.repeat(3) + '.......-.-...... X...............', foot: '....x.......x... '.repeat(6) + '................ ................' } },
      D: { bars: 8, brass: `[eb4 g4 c5]:2! .:1 [eb4 g4 c5]:1 .:2 [f4 bb4 d5]:2! .:2 [eb4 g4 c5]:4 .:2 | .:4 [g3 c4 eb4]:1 .:1 [a3 c4 f4]:1 .:1 [bb3 eb4 g4]:3! .:5 | [gb4 c5 eb5]:2! .:1 [gb4 c5 eb5]:1 .:2 [f4 c5 d5]:2! .:2 [gb4 c5 eb5]:4 .:2 | [f4 b4 d5]:2 .:2 [f4 ab4 b4]:1 .:1 [d4 f4 ab4]:6! .:4 |
          [eb4 g4 c5]:2! .:1 [eb4 g4 c5]:1 .:2 [f4 bb4 d5]:2! .:2 [g4 c5 eb5]:4 .:2 | .:4 [g3 c4 eb4]:1 .:1 [a3 c4 f4]:1 .:1 [bb3 eb4 g4]:3! .:5 | [gb4 c5 eb5]:4! [f4 ab4 db5]:4 [eb4 ab4 c5]:4 [c4 gb4 ab4]:4 | [b3 f4 g4]:2! .:2 [b3 f4 g4]:2! .:10`,
        lead: `.:16 | .:12 g4:1 bb4:1 c5:2 | ~eb5:6! .:4 c5:2 bb4:2 ab4:2 | .:12 ab4:1 b4:1 d5:2 | ~c5:6! .:10 | .:10 g4:2 c5:2 d5:2 | ~eb5:4! ~db5:4 c5:4 ~ab4:4 | g4:2! .:2 g4:2! .:2 f4:1 eb4:1 d4:1 b3:1 c4:2, .:2`,
        bass: `${R1} ${R2} ${RA} ${RG} ${R1} ${R2} ab1:4 bb1:4 c2:4 eb2:4 | g1:2! .:2 g2:2! .:10`,
        organ: `[bb3 eb4 g4]:14 .:2 | [g3 c4 eb4]:10 .:6 | [c4 eb4 gb4]:14 .:2 | [b3 d4 f4]:10 .:6 | [bb3 eb4 g4]:14 .:2 | [g3 c4 eb4]:10 .:6 | [gb3 c4 eb4]:4 [f3 ab3 db4]:4 [gb3 c4 eb4]:8 | [f3 b3 d4]:2! .:2 [f3 b3 d4]:2! .:10`,
        drums: { kick: 'X..x..x...x..... x.....x..x.x.... '.repeat(3) + 'X...x...x...x... X...X...........', snare: '....X..-.-..X..- .-..X..-....X.oo '.repeat(3) + '....X.......X.oo X...X.......o.xx', hat: 'x.x.x.x.x.x.x.X. '.repeat(6) + '................ ................', ride: '................ '.repeat(6) + 'X...X...X...X... ................', crash: ('x' + '.'.repeat(31)).repeat(3) + 'x............... x...x...........' } },
      A3: { bars: 8, lead: Alead + 'b3:3 d4:3 f4:2 ab4:2 g4:2 .:4', trumpet: `.:16 | .:16 | .:10 ab4:2 c5:2 ab4:2 | b4:6 .:10 | .:16 | .:16 | ab4:3 bb4:3 ab4:2 gb4:2 eb4:6 | .:16`, bass: `${R1} ${R2} ${RA} ${RG} ${R1} ${R2} ${RA} g1:2 .:14`,
        chord: cm(CM, CM6) + cm(AB, G7) + cm(CM, CM6) + `.:6 ${AB}:1! .:3 ${AB}:2 .:4 | ${G7}:1! .:15`, organ: `[eb3 g3 bb3]:32, | [c3 gb3 ab3]:16, | [b2 f3 ab3]:16, | [eb3 g3 bb3]:32, | [c3 gb3 ab3]:16, | .:16`,
        drums: { kick: funkA.kick.replace(/ /g, '') + 'x.....o...x.....x..x......x..o..x.....o...x.....x...............', snare: funkA.snare.replace(/ /g, '') + '....X..-.-..X..-.-..X..-....X.--....X..-.-..X..-X.......o.-ox.xX', hat: 'x.o-x.o.x.o-x.X.x.o-x.o.x.o.x.o-'.repeat(3) + 'x.o-x.o.x.o-x.X.x...............', crash: 'x' + '.'.repeat(127) } },
    },
  };

  // ---------------------------------------------------------------- Back Room: a slow number for the garage
  const brushes = { brush: 'x...o.o.x...o.o.', foot: '....x.......x...' };
  const roomA = '.:8 [eb3 ab3 c4]:2, .:6 | .:6 [eb3 ab3 c4]:4, .:6 | .:8 [f3 ab3 c4]:2, .:6 | .:6 [e3 g3 bb3]:4, .:6 | .:8 [db3 ab3 c4]:2, .:6 | .:6 [db3 g3 c4]:4, .:6 | [c3 g3 bb3]:6, .:2 [c3 f3 ab3]:6, .:2 | [bb2 f3 db4]:6, .:2 [bb2 e3 ab3]:6, .:2 |';
  const roomWalk = 'f1:4 ab1:4 c2:4 eb2:4 | f2:4 eb2:4 c2:3 ab1:1, eb2:4 | db2:4 f2:4 ab2:4 c3:3 ab2:1, | c3:4 bb2:4 g2:4 e2:4 | bb1:4 db2:4 f2:4 ab2:3 f2:1, | g2:4 eb2:4 bb1:4 g1:4 | ab1:4 c2:4 db2:4 f2:4 | g2:4 db2:4 c2:4 e2:4';
  const backRoom = {
    name: 'Back Room', trim: 1.3, bpm: 88, swing: [4, .64], order: 'I |: A A2 B A3', mix: { lead: { vol: .9 }, chord: { vol: .95 }, bass: { vol: .64 }, kick: { vol: .55 }, brush: { vol: 1.3 } },
    parts: {
      I: { bars: 2, chord: '[eb3 ab3 c4 g4]:14, .:2 | [e3 bb3 db4 ab4]:12, .:4', bass: 'f1:8 .:8 | c2:6 .:4 c2:2, e2:4', drums: { brush: '................x...o.o.x...o.o.', foot: '....x.......x...' } },
      A: { bars: 8, lead: '.:4 c4:4 ~eb4:2 c4:2 ab3:4 | bb3:2 c4:6 .:8 | .:4 f4:4 ~ab4:2 f4:2 eb4:4 | e4:6 db4:2 c4:4 .:4 | .:2 f4:2 ab4:2 c5:4! bb4:2 ab4:2 f4:2 | g4:6 f4:2 ~g4:2 c5:2 .:4 | ~bb4:3 g4:1 eb4:4 f4:6 ab4:2 | g4:4 f4:4 e4:6 .:2',
        chord: roomA, bass: 'f1:6 f1:2, c2:4 .:2 c2:2, | f2:6 c2:2 eb2:6 .:2 | db2:6 db2:2, ab2:4 f2:4 | c2:6 g1:2, bb1:4 e2:4 | bb1:6 bb1:2, f2:4 db2:4 | eb2:6 bb1:2, eb2:4 g2:4 | ab2:4 eb2:4 db2:4 ab1:4 | g1:4 db2:4 c2:4 e1:4',
        drums: { ...brushes, kick: 'o.........-.....' } },
      A2: { bars: 8, lead: '.:4 c4:4 ~eb4:2 f4:2 g4:4 | ~ab4:3 g4:1 eb4:4 c4:4 .:4 | .:4 f4:2 ab4:2 c5:4 ~eb5:4! | ~db5:4 bb4:4 g4:2 e4:4 .:2 | .:2 f4:2 ab4:2 ~eb5:4! c5:4 ab4:2 | bb4:3 g4:1 f4:4 c5:6 .:2 | ~bb4:4 g4:4 ab4:2 f4:2 eb4:4 | db4:4 f4:4 e4:4 c4:2 .:2',
        chord: roomA, bass: roomWalk, organ: '[ab2 eb3]:16, | [ab2 eb3 c4]:16, | [ab2 f3]:16, | [g2 e3 bb3]:16, | [ab2 f3]:16, | [g2 db3 bb3]:16, | [g2 eb3 c4]:8, [ab2 f3 c4]:8, | [bb2 f3]:8, [bb2 e3]:8,',
        drums: { ...brushes, ride: 'o...o.-.o...o.-.', kick: 'o.........-.....', stick: '................'.repeat(7) + '........o...x.o.' } },
      B: { bars: 8, vibes: '.:2 f4:2 ab4:2 c5:2 eb5:6! .:2 | eb5:3 c5:1 bb4:4 g4:4 .:4 | .:4 ab4:2 c5:2 g5:4! eb5:2 c5:2 | d5:6 c5:2 ab4:2 g4:2 .:4 | .:2 ab4:2 c5:2 f5:2 ab5:4! g5:2 f5:2 | eb5:6 db5:2 bb4:4 ab4:4 | [ab4 c5]:4 [f4 bb4]:4 [g4 bb4]:4 [f4 bb4]:4 | [e4 ab4 c5]:2! .:6 [e4 bb4 db5]:4 .:4',
        trumpet: '.:16 | .:12 c5:2 eb5:2 | ~c5:4 .:12 | .:10 f4:2 ab4:2 bb4:2 | ~c5:4 .:12 | .:16 | .:16 | .:2 g4:2 ab4:2 bb4:4 .:6',
        chord: '.:6 [f3 ab3 c4]:2, .:8 | .:6 [e3 bb3 eb4]:2, .:8 | .:10 [eb3 ab3 c4]:4, .:2 | .:6 [d3 ab3 c4]:2, .:8 | .:6 [f3 ab3 c4]:2, .:8 | .:10 [e3 bb3 eb4]:4, .:2 | [db3 ab3 c4]:6, .:2 [db3 g3 bb3]:6, .:2 | [bb2 e3 ab3]:2 .:14',
        bass: 'db2:4 f2:4 ab2:4 f2:4 | c2:4 e2:4 g2:4 bb2:3 g2:1, | ab2:4 f2:4 c2:4 ab1:4 | bb1:4 d2:4 f2:4 ab2:4 | ab2:4 f2:4 db2:4 f2:4 | gb2:4 db2:4 bb1:4 gb1:4 | bb1:4 f2:4 eb2:4 bb1:4 | c2:6 .:2 e1:4 g1:4',
        drums: { ride: 'x...x.o.x...x.o.', foot: '....x.......x...', kick: 'o.....-...-.....', brush: '....o.......o...', snare: '..........-.....'.repeat(7) + '..........o.-.o.' } },
      A3: { bars: 8, lead: '.:4 c4:4 ~eb4:2 c4:2 ab3:4 | bb3:2 c4:6 .:2 g4:2 ab4:2 bb4:2 | ~c5:6! ab4:2 f4:2 eb4:2 .:4 | e4:6 db4:2 c4:4 .:4 | .:2 f4:2 ab4:2 c5:4! bb4:2 ab4:2 f4:2 | g4:4 bb4:4 c5:4 ~db5:2 bb4:2 | ~bb4:3 g4:1 eb4:4 f4:4 eb4:4 | db4:4 bb3:4 c4:6 .:2',
        brass: '.:16 | .:16 | .:16 | .:8 [g3 bb3 e4]:6, .:2 | .:16 | .:8 [g3 bb3 f4]:6, .:2 | .:16 | .:16', chord: roomA, bass: roomWalk, drums: { ...brushes, stick: '....o.......o...', kick: 'o.........-.....', ride: '................'.repeat(6) + 'o...o.-.o...o.-.................' } },
    },
  };

  // ---------------------------------------------------------------- Night Chase: fast swing over a walking bass
  const walkA = 'd2:4 f2:4 a2:4 b2:3 a2:1, | d3:4 c3:4 a2:4 f2:4 | g2:4 bb2:4 d3:4 bb2:3 g2:1, | a2:4 g2:4 e2:4 c#2:4 | d2:4 e2:4 f2:4 a2:4 | bb2:4 ab2:4 f2:3 d2:1, d2:4 | e2:4 bb2:4 a2:4 c#2:4 | ';
  const compA = '.:6 [f3 a3 d4]:2! .:8 | .:4 [f3 a3 c4]:4, .:6 [f3 a3 d4]:2 | .:6 [f3 bb3 d4]:2 .:8 | .:2 [g3 bb3 c#4]:4 .:4 [g3 bb3 c#4]:2! .:4 | .:6 [f3 a3 d4]:2! .:8 | .:4 [ab3 d4 f4]:4, .:8 | [g3 bb3 d4]:4 .:4 [g3 bb3 c#4]:2 .:6 | ';
  const swingKit = { ride: 'x...x.o.x...x.o.', foot: '....x.......x...' };
  const chaseA = '.:6 a3:2 d4:4 f4:4 | ~a4:10! g4:2 f4:4 | bb4:6 a4:2 g4:4 d4:4 | e4:6 g4:2 c#4:4 .:4 | ';
  const nightChase = {
    name: 'Night Chase', bpm: 176, swing: [4, .62], order: 'I |: A A2 B A3 C E D A2', mix: { ride: { vol: .655 }, bass: { vol: .85 } },
    parts: {
      I: { bars: 4, bass: 'd2:4 f2:4 a2:4 b2:4 | d3:4 c3:4 a2:4 f2:4 | bb2:4 ab2:4 f2:4 d2:4 | a2:4 g2:4 e2:4 c#2:4', brass: '.:16 | .:16 | [d4 g4]:12, .:4 | [c#4 bb4]:6 .:2 [c#4 g4 bb4]:2! .:6', drums: { ride: '................................' + 'x...x.o.x...x.o.'.repeat(2), foot: '....x.......x...', kick: '................................x...............x.........X.....', snare: '................................................X.........X.o.o.' } },
      A: { bars: 8, lead: chaseA + '.:6 a3:2 d4:4 f4:4 | ~g4:6 ab4:2 f4:4 d4:4 | e4:4 g4:4 ~bb4:4 a4:4 | d4:8! .:8', bass: walkA + 'd2:4 a1:4 d2:4 c#2:4', chord: compA + '[f3 a3 d4]:2 .:4 [f3 b3 e4]:6 .:4',
        drums: { ...swingKit, kick: 'x.........-..... ......o.....-... '.repeat(4), snare: '..............-. ......-.....o... ..........-..... ....-.........o. '.repeat(2), crash: 'x' + '.'.repeat(127) } },
      A2: { bars: 8, lead: chaseA + '.:6 a3:2 d4:4 a4:4 | ~c5:6! bb4:2 ab4:4 f4:4 | g4:4 bb4:4 ~e5:4 c#5:4 | d5:10! .:6', bass: walkA + 'd2:4 f2:4 a2:4 c3:4', chord: compA + '[f3 a3 d4]:2 .:4 [f3 b3 d4]:6 .:4',
        brass: '.:16 | .:12 [d4 f4]:2 .:2 | .:16 | .:10 [g3 c#4 e4]:2! .:4 | .:16 | .:10 [ab3 d4 g4]:2 .:4 | [bb3 d4 g4]:4 .:4 [a3 c#4 g4]:4 .:4 | [a3 d4 f4]:2! .:4 [b3 d4 f4]:2! .:8',
        drums: { ...swingKit, kick: 'x.........-..... ......o.....-... '.repeat(3) + 'x.......o....... X.....X.........', snare: '......o.......-. ....x.......o... '.repeat(3) + '......o.....o... X.....X...o.x.x.' } },
      B: { bars: 8, lead: 'c5:6 a4:2 f#4:4 a4:4 | ~bb4:12! .:4 | a4:6 g4:2 e4:4 g4:4 | ~a4:12 .:4 | d5:6! c5:2 a4:4 f4:4 | ~g4:6 bb4:2 d5:8 | c#5:4 bb4:4 g4:4 e4:4 | ~a4:2! .:14',
        bass: 'd2:4 f#2:4 a2:4 c3:4 | bb2:4 g2:4 d2:4 g1:4 | c2:4 e2:4 g2:4 bb2:4 | a2:4 f2:4 c2:4 f1:4 | bb1:4 d2:4 f2:4 a2:4 | g2:4 e2:4 d2:4 bb1:4 | a1:4 c#2:4 e2:4 g2:4 | a2:2! .:6 a1:2! .:6',
        organ: '[c4 eb4 f#4]:16 | [bb3 d4 f4]:16 | [bb3 d4 e4]:16 | [a3 c4 e4]:16 | [a3 d4 f4]:16 | [g3 bb3 e4]:16 | [g3 bb3 e4]:14 .:2 | [g3 c#4 f4]:2! .:6 [g3 c#4 f4]:2! .:6', chord: '.:16 | .:6 [f3 bb3 d4]:2, .:8 | .:16 | .:6 [e3 a3 c4]:2, .:8 | .:16 | .:6 [d3 g3 bb3]:2, .:8 | .:16 | [g3 c#4 f4]:2 .:14',
        drums: { ride: 'x...x.o.x...x.o.'.repeat(7) + 'X.......X.......', foot: '....x.......x... '.repeat(7) + '................', kick: 'x.......o....... '.repeat(7) + 'X.......X.......', snare: '....o.......o... ....o.....-.o.-. '.repeat(3) + '....o.......o... X.......X...x.xx', crash: 'x' + '.'.repeat(111) + 'x...............' } },
      A3: { bars: 8, lead: chaseA + '.:6 a3:2 d4:4 a4:4 | ~c5:4! ab4:4 g4:4 f4:4 | e4:4 bb4:4 ~a4:4 g4:4 | ~f4:4 d4:4 .:8', trumpet: '.:16 | .:16 | .:8 d5:2 bb4:2 g4:4 | c#5:6 .:10 | .:16 | .:16 | .:16 | .:16', bass: walkA + 'd2:4 a1:4 d2:4 c#2:4', chord: compA + '.:6 [f3 a3 d4]:2 .:8',
        drums: { ...swingKit, kick: 'x.........-..... ......o.....-... '.repeat(4), snare: '......o.......-. ....x.......o... '.repeat(3) + '......o.....o... ....x...x.o.x.xx' } },
      C: { bars: 8, solo: '.:4 a4:2 d5:2 f5:2 e5:2 d5:2 c5:2 | b4:2 a4:2 f4:2 d4:2 .:2 f4:2 a4:4 | bb4:2 d5:2 f5:2 a5:4! g5:2 f5:2 d5:2 | e5:2 c#5:2 bb4:2 g4:2 .:8 | [f4 a4 d5]:2! .:4 [f4 a4 d5]:2 .:4 [g4 c5 e5]:4 | f5:3 ab5:1 f5:2 d5:2 bb4:2 ab4:2 g4:4 | e5:2 g5:2 bb5:4! a5:2 g5:2 e5:2 c#5:2 | d5:2 .:2 a4:2 .:2 d4:4 .:4',
        chord: '.:16 | .:6 [f3 a3 c4]:2, .:8 | .:16 | .:10 [g3 bb3 c#4]:2, .:4 | .:16 | .:16 | .:4 [g3 bb3 d4]:2, .:10 | .:10 [f3 b3 d4]:2! .:4', bass: walkA + 'd2:4 a1:4 b1:4 c#2:4',
        drums: { ...swingKit, stick: '............x...', kick: '..........-.....', crash: 'x' + '.'.repeat(127), snare: '......-.........'.repeat(7) + '......-.o.x.o.x.' } },
      E: { bars: 8, trumpet: '.:8 d5:2 .:2 d5:2 c5:2 | ~a4:6 f4:2 .:8 | .:4 g4:2 bb4:2 d5:4 ~f5:4! | e5:2 c#5:6 .:8 | .:2 a4:2 d5:2 f5:2 ~e5:4 d5:4 | ~f5:4! d5:4 bb4:4 ab4:4 | g4:2 bb4:2 d5:2 e5:2 ~g5:6! e5:2 | d5:8 .:8',
        bass: 'd2:2! .:14 | .:6 d2:2! .:8 | g1:2! .:14 | .:6 a1:2! .:8 | d2:4 f2:4 a2:4 d3:4 | bb2:4 ab2:4 f2:4 d2:4 | e2:4 bb2:4 a2:4 c#2:4 | d2:4 f2:4 g2:4 a2:4', chord: '[f3 a3 d4]:2! .:14 | .:6 [f3 a3 d4]:2! .:8 | [f3 bb3 d4]:2! .:14 | .:6 [g3 bb3 c#4]:2! .:8 | .:16 | .:6 [ab3 d4 f4]:2 .:8 | .:16 | [f3 a3 d4]:2 .:14',
        organ: '.:16 | .:16 | .:16 | .:16 | [a3 d4 f4]:16, | [ab3 d4 f4]:16, | [bb3 d4 g4]:8, [g3 c#4 e4]:8, | [a3 d4 f4]:12, .:4', drums: { kick: 'X............... ......X......... X............... ......X......... x.......o....... x.......o....... x.......o....... x.......x...x...', snap: '....x.......x... '.repeat(4) + '................ '.repeat(4), foot: '....x.......x...', ride: '................ '.repeat(4) + 'x...x.o.x...x.o. '.repeat(4), snare: '................ '.repeat(4) + '....o.......o... ....o.......o.-. ....o.......o... ....x.o.x.x.x.x.' } },
      D: { bars: 8, brass: '[f4 a4 d5]:2! .:4 [f4 a4 d5]:2! .:4 [e4 a4 c5]:4 | [f4 a4 d5]:6! .:10 | [f4 bb4 d5]:2! .:4 [f4 bb4 d5]:2! .:4 [d4 g4 bb4]:4 | [e4 g4 c#5]:6! .:10 | [f4 a4 d5]:2! .:4 [f4 a4 d5]:2! .:4 [g4 c5 e5]:4 | [ab4 d5 f5]:8! [f4 bb4 d5]:4 [d4 ab4]:4 | [d4 g4 bb4]:4 [e4 g4 d5]:4 [e4 g4 c#5]:8! | [f4 a4 d5]:2! .:14',
        lead: '.:16 | .:4 a4:2 .:2 d5:2 a4:2 f4:4 | .:16 | .:4 g4:2 .:2 bb4:2 g4:2 e4:4 | .:16 | ~f5:8! d5:4 ab4:4 | g4:4 d5:4 ~c#5:8! | d5:2! .:14', bass: 'd2:4 a2:4 d3:4 a2:4 | d2:4 f2:4 a2:4 f2:4 | g1:4 d2:4 g2:4 d2:4 | a1:4 e2:4 a2:4 g2:4 | d2:4 a2:4 d3:4 c3:4 | bb2:4 f2:4 d2:4 ab1:4 | e2:4 g2:4 a2:4 a1:4 | d2:2! .:14',
        organ: '[f3 a3 d4]:32 | [f3 bb3 d4]:16 | [g3 c#4 e4]:16 | [f3 a3 d4]:16 | [ab3 d4 f4]:16 | [g3 bb3 d4]:8 [g3 bb3 c#4]:8 | [f3 a3 d4]:2! .:14',
        drums: { kick: 'X.....X.....x... X.......x....... '.repeat(3) + 'x.......x....... X...............', snare: '....x.......x.o. ....x.o.X.x.x.xx '.repeat(3) + '....x...X...X.xx X.....o.x.x.X.X.', ride: 'X...x.x.X...x.x. '.repeat(7) + '................', foot: '....x.......x...', crash: ('x' + '.'.repeat(31)).repeat(3) + 'x............... X...............', tom: '................ '.repeat(7) + '................' } },
    },
  };

  // ---------------------------------------------------------------- Black Ink: the boss. One heavy riff, shared by the low instruments
  const K1 = 'e1:2! .:2 e2:1 .:1 e1:1 .:1 g1:2 .:1 a1:1 bb1:3! a1:1 | ', K2 = 'g1:2 e1:1 .:1 d2:1 .:1 e1:1 .:1 bb1:2! .:2 b1:2 d2:2 | ';
  const KC = 'c2:2! .:2 c3:1 .:1 c2:1 .:1 e2:2 .:1 g2:1 bb2:3! g2:1 | ', KB = 'b1:2! .:2 b2:1 .:1 b1:1 .:1 d2:2 .:1 f#2:1 a2:3! d#2:1 | ';
  const low = '[e2 e3]:2! .:2 [e3 g3]:1 .:3 [g2 g3]:2 .:1 [a2 a3]:1 [bb2 bb3]:3! .:1 | [g2 g3]:2 .:2 [d3 d4]:1 .:3 [bb2 bb3]:2! .:2 [b2 b3]:2 .:2 | ';
  const EM = '[g3 b3 d4]', C9 = '[bb3 d4 e4]', B7 = '[a3 d4 d#4]';
  const heavy = { kick: 'X.....x...x..... x.x...x.X......x X.....x...x..... x.x...x...X..x..', snare: '....X..-.-..X..- ....X..-.-..X.oo ....X..-.-..X..- ....X..-.o..X.xo', hat: 'x.o.x.o.x.o.x.X. x.o.x.o.x.X.x.o.' };
  const inkA = '.:4 b4:2 .:1 bb4:1 ~a4:4 g4:2 e4:2 | g4:6! .:2 ~bb4:3 a4:1 g4:2 e4:2 | ~d5:6! c5:2 bb4:2 g4:2 e4:4 | ~f#4:3 a4:3 b4:2 d5:4 d#5:2 .:2 | ';
  const blackInk = {
    name: 'Black Ink', trim: .93, bpm: 136, swing: [2, .55], order: 'I |: A A2 B C D A3', mix: { bass: { vol: .68 } },
    parts: {
      I: { bars: 4, bass: K1 + K2 + K1 + 'g1:2 e1:1 .:1 d2:1 .:1 e1:1 .:1 bb1:2! .:6', chord: '.:32 | ' + low.replace(/\| \[g2 g3\].*/, '| [g2 g3]:2 .:2 [d3 d4]:1 .:3 [bb2 bb3]:2! .:6'), organ: '[e2]:32, | [e2 bb2]:32,', drums: { kick: 'X...............x...............X.....x...x.....x.x...x.X.......', hat: '................................x.o.x.o.x.o.x.X.x.o.x.o.........', snare: '................................................X.o.X.o.X.oxoXoX', crash: 'X' + '.'.repeat(63) } },
      A: { bars: 8, lead: inkA + '~e5:6! d5:1 b4:1 a4:2 b4:2 g4:4 | ~bb4:3 a4:1 g4:2 e4:2 .:4 d4:2 e4:2 | c5:3 bb4:3 g4:2 ~a4:4 f#4:4 | b4:2! .:2 b4:2! .:10', bass: K1 + K2 + KC + KB + K1 + K2 + 'c2:2! .:2 c3:1 .:1 c2:1 .:1 b1:2 .:1 b2:1 a2:3! f#2:1 | b1:2! .:2 b1:2! .:2 .:4 b1:2 d2:2',
        chord: `.:6 ${EM}:1! .:5 ${EM}:1 .:3 | .:6 ${EM}:1! .:9 | .:6 ${C9}:1! .:5 ${C9}:1 .:3 | .:6 ${B7}:2! .:8 | .:6 ${EM}:1! .:5 ${EM}:1 .:3 | .:6 ${EM}:1! .:9 | ${C9}:3! .:5 [a3 d#4 f#4]:3! .:5 | ${B7}:2! .:2 ${B7}:2! .:10`,
        drums: { kick: heavy.kick + 'X.....x...x.....x.x...x.X......xX.....x...x.....X...X...........', snare: heavy.snare + '....X..-.-..X..-....X..-.-..X.oo....X..-.-..X..-X...X.....oxoXxX', hat: heavy.hat.repeat(3) + 'x.o.x.o.x.o.x.X.................', crash: 'x' + '.'.repeat(127) } },
      A2: { bars: 8, lead: inkA + '~e5:6! d5:1 b4:1 a4:2 b4:2 g4:4 | bb4:3! bb4:1 .:2 bb4:2 ~d5:4 b4:2 g4:2 | ~e5:4! c5:2 bb4:2 ~a4:4 d#4:4 | e4:8! .:8', brass: '.:12 [g3 b3 e4]:1! .:3 | .:8 [g3 bb3 e4]:3! .:5 | .:12 [g3 bb3 e4]:1! .:3 | .:8 [a3 d4 f#4]:4! .:4 | .:12 [g3 b3 e4]:1! .:3 | .:8 [g3 bb3 e4]:3! .:5 | [g3 bb3 e4]:4! .:4 [f#3 a3 d#4]:4! .:4 | [g3 b3 e4]:6! .:10',
        arp: '{.:2 e4:1 .:1 g4:1, .:1 e4:1 .:2 b4:1 .:1 a4:1, .:1 g4:1 .:1 e4:1, |}*6 {.:2 e4:1 .:1 g4:1, .:1 e4:1 .:9 |}*2', bass: K1 + K2 + KC + KB + K1 + K2 + 'c2:2! .:2 c3:1 .:1 c2:1 .:1 b1:2 .:1 b2:1 a2:3! f#2:1 | e2:2! .:1 e2:1 d2:2 b1:2 bb1:2 a1:2 g1:2 f1:2', chord: `.:16 | ${low.split('|')[1]} | .:16 | .:6 ${B7}:2! .:8 | .:16 | ${low.split('|')[1]} | ${C9}:3! .:13 | ${EM}:4! .:12`,
        drums: { kick: heavy.kick + heavy.kick, snare: heavy.snare + '....X..-.-..X..-....X..-.-..X.oo....X..-.-..X..-X.....o.x.o.X.X.', hat: heavy.hat.repeat(4), crash: 'x' + '.'.repeat(63) + 'x' + '.'.repeat(63) } },
      B: { bars: 8, lead: 'b4:12 .:4 | c5:8 a4:8 | ~b4:6 g4:2 e4:8 | ~f4:8 ab4:4 bb4:4 | ~c5:12! b4:2 a4:2 | g4:8 ~bb4:8 | a4:6 c5:2 e5:8! | ~d#5:12 .:4', organ: '[g3 b3 e4]:16 | [f3 a3 c4]:16 | [g3 b3 e4]:16 | [ab3 d4 f4]:16 | [a3 c4 e4]:16 | [g3 c4 e4]:16 | [a3 c4 f#4]:16 | [a3 b3 f#4]:16',
        brass: '[e3 b3]:12, .:4 | [f3 a3]:12, .:4 | [e3 b3]:12, .:4 | [d3 ab3]:12, .:4 | [e3 a3]:12, .:4 | [e3 g3]:12, .:4 | [f#3 c4]:12 .:4 | [f#3 a3 d#4]:14! .:2', bass: 'e1:6! .:4 e2:2 b1:2 e1:2 | f1:6! .:4 c2:2 f2:2 e2:2 | e1:6! .:4 e2:2 g2:2 e2:2 | bb1:6! .:4 f2:2 d2:2 bb1:2 | a1:6! .:4 a2:2 e2:2 c2:2 | c2:6! .:4 g2:2 e2:2 c2:2 | f#1:6! .:4 c2:2 e2:2 f#2:2 | b1:6! .:4 b2:2 a2:2 f#2:2',
        drums: { kick: 'X.........x..... X.....x...x..x.. '.repeat(4), snare: '........X......- ........X.....oo ........X......- ........X...o.x. '.repeat(2), ride: 'X...x...x...x...', crash: 'x' + '.'.repeat(63) + 'x' + '.'.repeat(63), tom: '................' } },
      C: { bars: 8, bass: `${K1}${K2}${K1} e1:2! .:14 | ${K1}${K2} c2:2! .:6 b1:2! .:6 | bb1:2! .:2 a1:2! .:2 g1:2! .:2 f1:2! .:2`, chord: '.:16 | .:10 [bb4 e5]:2! .:4 | .:16 | .:4 [e4 bb4 d5]:1! .:1 [e4 bb4 d5]:1! .:3 [f4 b4 eb5]:3! .:3 | .:16 | .:10 [bb4 e5]:2! .:4 | [c4 e4 bb4]:2! .:6 [b3 d#4 a4]:2! .:6 | [bb3 e4 ab4]:2! .:2 [a3 d#4 g4]:2! .:2 [g3 c#4 f4]:2! .:2 [f3 b3 eb4]:2! .:2',
        lead: '.:16 | .:16 | .:12 b4:1 d5:1 e5:2 | ~g5:3! e5:1 d5:2 b4:1 bb4:1 a4:2 g4:2 e4:4 | .:16 | .:4 e4:1 g4:1 a4:1 bb4:1 b4:2 d5:2 .:4 | ~e5:2! .:6 ~d#5:2! .:6 | .:16', drums: { stick: '....x.......x...'.repeat(3) + '................' + '....x.......x...'.repeat(2) + '................................', kick: 'x..x..x...x..... x.....x...x..x.. x..x..x...x..... X............... x..x..x...x..... x.....x...x..x.. X.......X....... X...X...X...X...', hat: 'x.oox.oox.oox.o- '.repeat(3) + 'X............... ' + 'x.oox.oox.oox.o- '.repeat(2) + '................ '.repeat(2), snare: '.......-.-.....- .-.....-.-....-- .......-.-.....- ............o.xX .......-.-.....- .-.....-.-....-- X.......X....... X..oX..oX.oxXxXX' } },
      D: { bars: 8, brass: '[e4 g4 b4]:2! .:4 [e4 g4 b4]:1 .:1 [e4 a4 c5]:2 [e4 bb4 d5]:4! .:2 | [e4 a4 c5]:1 [e4 g4 b4]:1 .:6 [d4 g4 bb4]:3! .:5 | [e4 g4 b4]:2! .:4 [e4 g4 b4]:1 .:1 [e4 a4 c5]:2 [e4 bb4 d5]:4! .:2 | [f4 bb4 d5]:6! .:2 [f4 a4 c5]:4 .:4 | [e4 a4 c5]:2! .:4 [e4 a4 c5]:1 .:1 [e4 b4 d5]:2 [e4 c5 e5]:4! .:2 | [e4 g4 bb4]:6! .:2 [d4 g4 bb4]:4 .:4 | [e4 a4 c5]:8! [f#4 a4 c5]:8! | [f#4 a4 d#5]:12! .:4',
        lead: '.:16 | .:8 ~bb4:2 a4:2 g4:2 e4:2 | .:16 | .:8 ~c5:2 d5:2 f5:4! | .:16 | .:8 ~bb4:2 g4:2 e4:4 | ~e5:8! c5:4 a4:4 | ~d#5:12! .:4', bass: K1 + K2 + K1 + 'bb1:2! .:2 bb2:1 .:1 bb1:1 .:1 f2:2 .:1 f2:1 a2:2 f2:2 | a1:2! .:2 a2:1 .:1 a1:1 .:1 c2:2 .:1 d2:1 e2:3! d2:1 | c2:2! .:2 c3:1 .:1 c2:1 .:1 e2:2 .:1 g2:1 bb2:3! g2:1 | f#1:2! .:2 f#2:1 .:1 f#1:1 .:1 a1:2 .:1 c2:1 e2:3! f#2:1 | b1:2! .:2 b2:1 .:1 b1:1 .:1 d#2:2 f#2:2 a2:2 b2:2', organ: '[g3 b3 e4]:48 | [f3 bb3 d4]:16 | [a3 c4 e4]:16 | [g3 bb3 e4]:16 | [a3 c4 e4]:16 | [a3 d#4 f#4]:16',
        drums: { kick: heavy.kick + heavy.kick, snare: heavy.snare + '....X..-.-..X..-....X..-.-..X.oo....X.......X...X.oxX.oxXxXxXXXX', ride: 'X.x.x.x.X.x.x.x. '.repeat(8), crash: ('x' + '.'.repeat(31)).repeat(4) } },
      A3: { bars: 8, lead: inkA + '~e5:6! d5:1 b4:1 a4:2 b4:2 g4:4 | ~bb4:3 a4:1 g4:2 e4:2 .:8 | c5:3 bb4:3 g4:2 ~a4:4 f#4:4 | e4:4! .:12', trumpet: '.:16 | .:16 | g4:6 e4:2 d4:4 .:4 | d4:3 f#4:3 f#4:2 a4:4 a4:2 .:2 | g4:6! .:10 | .:16 | e4:3 e4:3 e4:2 f#4:4 d#4:4 | .:16', bass: K1 + K2 + KC + KB + K1 + K2 + 'c2:2! .:2 c3:1 .:1 c2:1 .:1 b1:2 .:1 b2:1 a2:3! f#2:1 | e1:2! .:14', chord: `.:6 ${EM}:1! .:5 ${EM}:1 .:3 | .:6 ${EM}:1! .:9 | .:6 ${C9}:1! .:5 ${C9}:1 .:3 | .:6 ${B7}:2! .:8 | .:6 ${EM}:1! .:5 ${EM}:1 .:3 | .:6 ${EM}:1! .:9 | ${C9}:3! .:5 [a3 d#4 f#4]:3! .:5 | [e2 e3]:4! .:12`,
        drums: { kick: heavy.kick + 'X.....x...x.....x.x...x.X......xX.....x...x.....X...............', snare: heavy.snare + '....X..-.-..X..-....X..-.-..X.oo....X..-.-..X..-X...........oxXX', hat: heavy.hat.repeat(3) + 'x.o.x.o.x.o.x.X.................', crash: 'x' + '.'.repeat(63) + 'x' + '.'.repeat(47) + 'x...............' } },
    },
  };

  const clear = { name: 'Clean Cut', trim: .85, bpm: 126, swing: [2, .57], once: true, order: 'A', parts: { A: { bars: 2.5, lead: 'g4:1 a4:1 c5:2! .:1 a4:1 c5:2 ~d5:3! c5:1 d5:2 f5:2 | ~e5:2! .:2 c5:1 d5:1 ~g5:18!', brass: '.:2 [e4 a4 c5]:2! .:4 [f4 ab4 d5]:3! .:1 [g4 bb4 d5]:4 | [g4 c5 e5]:2! .:4 [e4 a4 d5]:18!', bass: 'g1:2 c2:2! .:1 e2:1 g2:2 bb2:3! a2:1 ab2:2 g2:2 | c2:2! .:4 c2:18!', chord: '.:2 [e3 a3 d4]:2! .:4 [ab3 d4 f4]:3! .:5 | [e3 a3 d4]:2! .:4 [e3 a3 d4 g4]:18!',
    drums: { kick: 'x.x.....x...x...X.....X.................', snare: '....x..ox..oX.oxX.....X.................', hat: 'x.x.x.x.x.x.....................x.......', ride: '......................X.........', crash: '................x.....X.................' } } } };
  clear.parts.A.drums.ride += '........';
  const dead = { name: 'Lights Out', bpm: 92, swing: [2, .57], once: true, order: 'A', parts: { A: { bars: 2, lead: '~eb5:3! d5:1 ~db5:2 c5:2 ~ab4:3 g4:1 ~f4:2 eb4:2 | ~d4:2 b3:2 ~c4:10 .:2', bass: 'c2:4! bb1:4 ab1:4 g1:4 | g1:2 b1:2 c2:2! .:4 c1:6', chord: '[eb3 g3 c4]:4! .:4 [gb3 c4 f4]:6 .:2 | [f3 ab3 b3]:4 [bb3 e4 g4 eb5]:10, .:2', drums: { kick: 'X...............x...x.....o.....', brush: 'x...o.o.x...o.o.x...............', snare: 'X.....-.....-.o-o...............', crash: 'X...............................' } } } };

  Sound.band(7, {
    trim: 1, bus(K, input, out, own) { input.connect(out); club = room(K.R.ctx, own, 1, .55, out); },
    loose: .006, banks: ['C_sax', 'C_piano', 'C_upright', 'C_brass', 'C_mutetpt', 'C_gmute', 'C_vibes', 'C_kit', 'C_ride', 'C_cym'],
    mix: {
      lead: { vol: 1.05, pan: .05 }, trumpet: { vol: 1.1, pan: -.32 }, solo: { vol: 0.72, pan: -.2 }, chord: { vol: 0.8, pan: -.42 }, organ: { vol: 1.0, pan: .5 },
      brass: { vol: 1.15, pan: .36 }, vibes: { vol: .8, pan: .25 }, arp: { vol: 0.75, pan: .5 }, bass: { vol: .64, pan: 0 }, kick: { vol: .8 }, snare: { vol: 1.1, pan: -.05 }, hat: { vol: 1.0, pan: .38 },
      ride: { vol: 0.75, pan: -.45 }, foot: { vol: 0.9, pan: .28 }, brush: { vol: 0.9, pan: -.1 }, stick: { vol: 1.0, pan: -.05 }, crash: { vol: 1.1, pan: -.35 }, tom: { vol: .8, pan: .15 }, snap: { vol: 2, pan: .15 },
    },
    inst,
    songs: { garage: backRoom, level: [redLine, nightChase], boss: blackInk, clear, dead },
  });
}
