// HD, 2010: a rock band with a synthesizer. Two down-tuned guitars, tight drums, moving synth bass, short strings, big tunes.
// Tracks: lead guitar and synth · gtr power chords, left and right · chug muted guitar, left and right · chord synth pad · strings short · arp synth pulse
//         bass picked and synth bass · sub · keys piano · kick snare hat ride crash tom · impact · riser
{
  const { mtof, rand, env, hit, sweep, hiss, vibrato } = Sound.K;
  const LEV = {
    C_glead: { 52: .9, 59: .83, 65: .74, 71: .8, 77: .78 }, C_gopen: { 35: .88, 40: .9, 45: .87, 52: .76, 59: 1.39, 65: 1.5 }, C_gmute: { 35: .74, 40: .8, 47: .8, 53: .99, 59: 1.13, 65: 1.6 },
    C_pick: { 23: .87, 28: .92, 33: .86, 40: .83 }, C_strings: { 31: .69, 36: .8, 43: .82, 48: .74, 55: .92, 60: .86, 67: .79, 72: .95, 79: .87, 86: .94 }, C_piano: { 34: 1.14, 40: .81, 46: .8, 52: .95, 58: 1.17, 64: 1.03, 70: .95, 76: 1.07, 82: 1.04 },
  };
  const lev = (b, m) => { let k, d = 99; for (const x in LEV[b]) if (Math.abs(x - m) < d) { d = Math.abs(x - m); k = x; } return LEV[b][k]; };
  const note = (v, b, m, t, dur, vol, o) => v.play(b, m, t, dur, vol * lev(b, m), o);

  // Two amplifiers per guitar track, left and right. They stay on the track, so all strings of a chord distort together, as in a real amplifier.
  const kept = new WeakMap();
  const keep = (v, key, make) => { let m = kept.get(v.out); if (!m) kept.set(v.out, m = {}); return m[key] || (m[key] = make(v.out.context, v.out)); };
  const drive = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; drive[i] = Math.tanh(x * 1.1 + .12) - Math.tanh(.12); }
  const biq = (c, type, f, q, gain, dest) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = gain; n.connect(dest); return n; };
  const amp = (v, gain, top) => keep(v, 'amp', (c, out) => [-.8, .8].map((side, i) => {
    const pan = c.createStereoPanner(); pan.pan.value = side; pan.connect(out);
    const cab = biq(c, 'lowpass', top + i * 350, .9, 0, biq(c, 'peaking', 1050, .7, 5, pan)), sh = c.createWaveShaper(); sh.curve = drive; sh.connect(cab);
    const pre = c.createGain(); pre.gain.value = gain; pre.connect(sh); return pre;
  }));
  const tone = (v, key, type, f, q) => keep(v, key, (c, out) => biq(c, type, f, q, 0, out));

  // A tight studio room, one channel in and two out.
  const WET = { lead: .26, chord: .3, strings: .3, arp: .2, keys: .3, snare: .16, tom: .16, crash: .1, impact: .4 };
  let studio = null;
  const wired = new WeakSet();
  const room = (ctx, own, secs, dark, dest) => {
    const rate = ctx.sampleRate, len = Math.floor(rate * secs), ir = ctx.createBuffer(1, len, rate), d = ir.getChannelData(0);
    for (let i = 0, lp = 0; i < len; i++) { lp += dark * (Math.random() * 2 - 1 - lp); d[i] = lp * Math.pow(1 - i / len, 3) * Math.min(1, i / (rate * .004)); }
    const c = own(ctx.createConvolver()), m = own(ctx.createChannelMerger(2)), late = own(ctx.createDelay(.05));
    c.buffer = ir; late.delayTime.value = .0131; c.connect(m, 0, 0); c.connect(late); late.connect(m, 0, 1); m.connect(dest);
    return c;
  };
  const wire = (v, k) => { if (WET[k] && studio && !wired.has(v.out)) { wired.add(v.out); const g = v.out.context.createGain(); g.gain.value = WET[k]; v.out.connect(g); g.connect(studio); } };
  const bend = (n, q, m, t, dur, max) => { if (!n || q.from === null || q.from === m) return; const r = n.playbackRate.value; n.playbackRate.setValueAtTime(r * Math.pow(2, Math.max(-max, Math.min(max, q.from - m)) / 12), t); n.playbackRate.exponentialRampToValueAtTime(r, t + Math.min(.1, dur * .45)); };

  const inst = {
    lead(v, t, dur, m, vel, q) {
      const f = tone(v, 'soft', 'lowpass', 3000, .4), n = note(v, 'C_glead', m, t, dur * .98, .42 * vel, { a: .006, r: .09, dest: f });
      bend(n, q, m, t, dur, 4); if (n && n.detune && dur > .4) vibrato(v, n, t, t + dur + .1, 5.6, 22, .22);
      const g = v.gain(0, f), end = env(g.gain, t, .085 * vel, .008, .2, .75, dur * .98, .12), o = v.osc('sawtooth', mtof(m), t, end, g);
      if (q.from !== null && q.from !== m) sweep(o.frequency, t, mtof(q.from), mtof(m), .06);
    },
    gtr(v, t, dur, ms, vel) {
      const A = amp(v, 1.7, 2700), long = dur > .16;
      A.forEach((d, i) => ms.forEach((m, k) => note(v, 'C_gopen', m, t + i * .009 + k * .002, dur * .97, (k ? .34 : .5) * vel, { a: .003, r: .05, cents: i ? 7 : -5, start: i * .012, dest: d })));
    },
    chug(v, t, dur, m, vel) {
      const A = amp(v, 2.2, 2500);
      A.forEach((d, i) => { note(v, 'C_gmute', m, t + i * .008, Math.min(dur, .22), .62 * vel, { a: .002, r: .05, cents: i ? 6 : -6, dest: d }); if (vel > .95) note(v, 'C_gmute', m + 7, t + i * .008, Math.min(dur, .16), .3 * vel, { a: .002, r: .04, cents: i ? -4 : 5, dest: d }); });
    },
    chord(v, t, dur, ms, vel) {
      const f = v.filter('lowpass', 700, .8, v.out), g = v.gain(0, f), end = env(g.gain, t, .075 * vel, .05, .4, .8, dur, .35);
      f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(700 + 1500 * vel, t + dur * .7); f.frequency.linearRampToValueAtTime(700, end);
      ms.forEach((m, i) => { const o = v.osc('sawtooth', mtof(m), t, end, g); o.detune.value = i % 2 ? 8 : -8; });
    },
    strings(v, t, dur, m, vel, q) { dur < .3 ? note(v, 'C_strings', m, t, Math.min(dur, .15), .55 * vel, { a: .006, r: .09, start: .12 }) : bend(note(v, 'C_strings', m, t, dur, .45 * vel, { a: .05, r: .2, start: .05 }), q, m, t, dur, 3); },
    arp(v, t, dur, m, vel, q) {
      const f = v.filter('lowpass', 900, 5, v.out), g = v.gain(0, f), end = hit(g.gain, t, .16 * vel, Math.min(.22, dur + .08), .003); sweep(f.frequency, t, 1200 + 2600 * vel * (.6 + .4 * Math.sin(q.x * 6.28)), 500, .14);
      v.osc('square', mtof(m), t, end, g);
    },
    bass(v, t, dur, m, vel, q) {
      bend(note(v, 'C_pick', m, t, dur * .96, .5 * vel, { a: .002, r: .04 }), q, m, t, dur, 5);
      const f = v.filter('lowpass', 300, 4, v.out), g = v.gain(0, f), end = env(g.gain, t, .2 * vel, .004, .15, .7, dur * .94, .05), o = v.osc('sawtooth', mtof(m), t, end, g);
      if (q.from !== null && q.from !== m) sweep(o.frequency, t, mtof(q.from), mtof(m), .07);
      f.frequency.setValueAtTime(220, t); f.frequency.linearRampToValueAtTime(500 + 900 * vel, t + Math.min(.05, dur * .3)); f.frequency.setTargetAtTime(260, t + .05, .11);
    },
    sub(v, t, dur, m, vel) { const g = v.gain(0, v.out), end = env(g.gain, t, .4 * vel, .008, .3, .8, dur, .1); v.osc('sine', mtof(m), t, end, g); },
    keys(v, t, dur, m, vel, q) { note(v, 'C_piano', m, t + q.n * .006, dur + .2, .55 * vel, { r: .35, dest: tone(v, 'soft', 'lowpass', 3200, .3) }); },
    kick(v, t, d, m, vel) {
      v.play('C_kit', 'kick', t, .12, .5 * vel, { rate: 1.35 }); const g = v.gain(0, v.out), end = hit(g.gain, t, .85 * vel, .2, .001), o = v.osc('sine', 60, t, end, g); sweep(o.frequency, t, 190, 48, .075);
      hiss(v, Sound.K.R.white, t, .012, .25 * vel, 'bandpass', 3600, 3000, .8, v.out);
    },
    snare(v, t, d, m, vel) {
      if (vel < .7) return void v.play('C_kit', 'ghost', t, undefined, .45 * vel);
      v.play('C_kit', 'snare', t, undefined, .75 * vel, { rate: .94 }); hiss(v, Sound.K.R.white, t, .19, .2 * vel, 'bandpass', 1900, 2600, .5, v.out);
      const g = v.gain(0, v.out), end = hit(g.gain, t, .32 * vel, .1, .001), o = v.osc('sine', 190, t, end, g); sweep(o.frequency, t, 260, 180, .05);
    },
    hat(v, t, d, m, vel) { if (vel > 1.1) v.play('C_ride', 'open', t, .22, .34 * vel, { r: .1 }); else v.play('C_kit', vel > .8 ? 'hat' : 'hat2', t, undefined, .42 * vel, { rate: rand(.97, 1.03) }); },
    ride(v, t, d, m, vel) { v.play('C_ride', vel > 1.1 ? 'bell' : 'ride', t, .5, .4 * vel, { r: .4 }); },
    crash(v, t, d, m, vel) { v.play('C_cym', 'crash', t, undefined, .55 * vel, { rate: 1.12 }); },
    tom(v, t, d, m, vel) { v.play('C_kit', m > 60 ? 'tomh' : 'toml', t, undefined, .85 * vel, { rate: Math.pow(2, (m - (m > 60 ? 64 : 57)) / 12) }); },
    impact(v, t, d, m, vel) { v.play('C_big', 'drum', t, undefined, .8 * vel, { rate: .85 }); const g = v.gain(0, v.out), end = hit(g.gain, t, .5 * vel, .9, .004), o = v.osc('sine', 70, t, end, g); sweep(o.frequency, t, 95, 32, .7); },
    riser(v, t, dur, m, vel) { const g = v.gain(0, v.out), f = v.filter('bandpass', 400, 1.2, g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.13 * vel, t + dur * .97); g.gain.linearRampToValueAtTime(0, t + dur); sweep(f.frequency, t, 350, 5200, dur); v.noise(Sound.K.R.white, t, t + dur + .01, f); },
  };
  // The last boss has no guitar tracks, so there the guitars follow the bass: open strings on long notes, muted on short ones. It is the only song at 160.
  const alone = inst.bass;
  inst.bass = (v, t, dur, m, vel, q) => {
    alone(v, t, dur, m, vel, q);
    if (Math.abs(q.step - 15 / 160) > 1e-6) return;
    const fifth = ![1, 6, 11].includes(m % 12);
    if (dur > .3 || vel > 1.2) inst.gtr(v, t, Math.max(dur, .16), fifth ? [m, m + 7] : [m, m + 12], .38 * vel, q); else if (m < 47) inst.chug(v, t, dur, m, .3 * vel, q);
  };
  for (const k in inst) { const f = inst[k]; inst[k] = (v, ...a) => { wire(v, k); f(v, ...a); }; inst[k].poly = k === 'chord' || k === 'gtr'; }

  // ---------------------------------------------------------------- Workbench: the garage
  const benchKit = { kick: 'x.....x...x..... x......x..x.....', snare: '....x..-.-..x... ....x..-....x.-.', hat: 'x.o.x.o.x.o.x.o.' };
  const benchArp = '{b4:1 .:1 e5:1, .:1 .:2 g5:1 .:1 f#5:1, .:1 .:2 d5:1 .:1 b4:1, .:1 |}*2 {g4:1 .:1 c5:1, .:1 .:2 e5:1 .:1 d5:1, .:1 .:2 b4:1 .:1 g4:1, .:1 |}*2';
  const workbench = {
    name: 'Workbench', trim: 1.45, bpm: 98, swing: [2, .54], order: 'I |: A A2 B C', mix: { chug: { vol: .26 }, keys: { vol: 1.1 }, bass: { vol: .7 } },
    parts: {
      I: { bars: 4, chord: 'v80 [g3 b3 f#4]:32 | [e3 g3 b3 d4]:32', arp: 'v60 ' + benchArp, drums: { kick: '................................x.......x.......x.......x.....x.', hat: '................................o.o.o.o.o.o.o.o.o.o.o.o.o.o.o.o.' }, riser: '.:32 v60 c4:32' },
      A: { bars: 8, keys: '.:4 b4:3 a4:1 g4:4 e4:4 | f#4:6 d4:2 .:8 | .:4 b4:3 a4:1 g4:2 a4:2 b4:4 | ~g4:6 e4:2 .:8 | .:4 e5:3! d5:1 b4:4 g4:4 | a4:6 f#4:2 .:4 a4:2 b4:2 | c5:4 b4:4 g4:4 e4:4 | f#4:10 .:6',
        bass: 'v85 e1:3 .:3 e1:1 .:1 b1:3 .:1 d2:2 e2:2 | d2:3 .:3 d2:1 .:1 a1:3 .:1 f#1:2 d2:2 | c2:3 .:3 c2:1 .:1 g1:3 .:1 c2:2 b1:2 | a1:3 .:3 a1:1 .:1 e2:3 .:1 c2:2 a1:2 | e1:3 .:3 e1:1 .:1 b1:3 .:1 d2:2 e2:2 | d2:3 .:3 d2:1 .:1 f#1:3 .:1 a1:2 d2:2 | c2:3 .:3 c2:1 .:1 e2:3 .:1 g2:2 e2:2 | b1:3 .:3 b1:1 .:1 f#2:2 e2:2 d2:2 b1:2',
        chug: 'v55 {.:6 e2:1! .:1 .:2 e2:1 .:5 |}*1 {.:6 d2:1! .:1 .:2 d2:1 .:5 |}*1 {.:6 c2:1! .:1 .:2 c2:1 .:5 |}*1 {.:6 a2:1! .:1 .:2 a2:1 .:5 |}*1', chord: 'v60 [g3 b3 e4]:16 | [f#3 a3 d4]:16 | [g3 b3 e4]:16 | [e3 a3 c4]:16 | [g3 b3 e4]:16 | [f#3 a3 d4]:16 | [e3 g3 c4]:16 | [f#3 a3 b3]:16', drums: benchKit },
      A2: { bars: 8, keys: '.:4 b4:3 a4:1 g4:4 b4:4 | d5:6! a4:2 .:8 | .:4 e5:3 d5:1 b4:2 d5:2 e5:4 | ~g5:6! e5:2 c5:4 .:4 | .:4 e5:3 d5:1 b4:4 g4:4 | f#4:4 a4:4 d5:4 .:4 | c5:4 d5:4 e5:4 g4:4 | a4:4 b4:4 f#4:6 .:2', arp: 'v55 ' + benchArp.replace(/\{g4.*/, '') + '{g4:1 .:1 c5:1, .:1 .:2 e5:1 .:1 d5:1, .:1 .:2 b4:1 .:1 g4:1, .:1 |}*1 {a4:1 .:1 c5:1, .:1 .:2 e5:1 .:1 c5:1, .:1 .:2 b4:1 .:1 a4:1, .:1 |}*1 {b4:1 .:1 e5:1, .:1 .:2 g5:1 .:1 e5:1, .:1 .:2 d5:1 .:1 b4:1, .:1 |}*1 {a4:1 .:1 d5:1, .:1 .:2 f#5:1 .:1 d5:1, .:1 .:2 a4:1 .:1 f#4:1, .:1 |}*1 {g4:1 .:1 c5:1, .:1 .:2 e5:1 .:1 c5:1, .:1 .:2 b4:1 .:1 g4:1, .:1 |}*1 {f#4:1 .:1 b4:1, .:1 .:2 d5:1 .:1 b4:1, .:1 .:2 a4:1 .:1 f#4:1, .:1 |}*1',
        bass: 'v85 e1:3 .:3 e1:1 .:1 b1:3 .:1 d2:2 e2:2 | d2:3 .:3 d2:1 .:1 a1:3 .:1 f#1:2 d2:2 | c2:3 .:3 c2:1 .:1 g1:3 .:1 c2:2 b1:2 | a1:3 .:3 a1:1 .:1 e2:3 .:1 c2:2 a1:2 | e1:3 .:3 e1:1 .:1 b1:3 .:1 d2:2 e2:2 | d2:3 .:3 d2:1 .:1 f#1:3 .:1 a1:2 d2:2 | c2:3 .:3 c2:1 .:1 e2:3 .:1 g2:2 e2:2 | b1:3 .:3 b1:1 .:1 f#2:2 e2:2 d2:2 b1:2', chord: 'v75 [g3 b3 e4]:16 | [f#3 a3 d4]:16 | [g3 b3 e4]:16 | [e3 a3 c4]:16 | [g3 b3 e4]:16 | [f#3 a3 d4]:16 | [e3 g3 c4]:16 | [f#3 a3 b3]:16', drums: { ...benchKit, kick: 'x.....x..xx..... x......x..x..x..', crash: 'o' + '.'.repeat(127) } },
      B: { bars: 8, lead: 'v65 e5:8 ~d5:4 b4:4 | ~c5:12 .:4 | b4:6 a4:2 ~f#4:8 | ~g4:12 .:4 | a4:6 b4:2 c5:4 ~e5:4! | ~d5:8 ~b4:8 | ~c5:6 b4:2 a4:4 g4:4 | ~f#4:8 ~d#4:4 .:4', keys: 'v70 .:8 [g4 b4]:2 .:6 | .:8 [e4 g4]:2 .:6 | .:8 [d4 f#4]:2 .:6 | .:8 [d4 g4]:2 .:6 | .:8 [e4 a4]:2 .:6 | .:8 [d4 g4]:2 .:6 | .:8 [c4 e4]:2 .:6 | .:16',
        chord: 'v80 [g3 b3 e4]:16 | [g3 c4 e4]:16 | [f#3 b3 d4]:16 | [g3 b3 d4]:16 | [e3 a3 c4]:16 | [g3 b3 d4]:16 | [e3 a3 c4]:16 | [f#3 b3]:8 [f#3 a3 d#4]:8', bass: 'v80 e2:6 .:2 e2:2 .:2 b1:2 d2:2 | c2:6 .:2 c2:2 .:2 g1:4 | b1:6 .:2 b1:2 .:2 f#1:4 | g1:6 .:2 g1:2 .:2 b1:4 | a1:6 .:2 a1:2 .:2 e2:4 | g1:6 .:2 g1:2 .:2 g2:4 | f#1:6 .:2 f#1:2 .:2 a1:4 | b1:6 .:2 b1:2 b1:2 d#2:2 .:2', drums: { kick: 'x.........x..... ', snare: '........x....-.-', hat: 'x...o...x...o.o.', crash: 'o' + '.'.repeat(127) } },
      C: { bars: 8, arp: 'v65 ' + benchArp + '| ' + benchArp, keys: 'v80 .:32 | .:8 e4:2 g4:2 b4:4 | ~a4:4 g4:4 .:8 | .:32 | .:8 g4:2 b4:2 e5:4 | ~d5:4 b4:4 f#4:4 .:4', chord: 'v65 [g3 b3 e4]:32 | [e3 g3 c4]:32 | [g3 b3 e4]:32 | [e3 a3 c4]:16 | [f#3 a3 b3]:16', bass: 'v60 e2:14 .:2 | .:16 | c2:14 .:2 | .:16 | e1:14 .:2 | .:8 e1:2 .:2 b1:2 d2:2 | a1:12 .:4 | b1:8 .:2 b1:2 b1:2 d2:2', drums: { stick: '................', kick: 'x............... x............... x............... x.........x..... x.......x....... x.......x....... x.......x....... x.......x.x.....', hat: '..o...o...o...o.', snare: '................'.repeat(7) + '....o.......ooxx' }, riser: '.:96 v70 c4:32' },
    },
  };
  delete workbench.parts.C.drums.stick;

  // ---------------------------------------------------------------- Iron Sky: heavy riff, open chorus
  const r1 = 'b1:1! b1:1, .:1 b1:1! b1:1, .:1 b1:1! .:1 d2:2! b1:1 .:1 e2:2! f2:2 | ', r2 = 'b1:1! b1:1, .:1 b1:1! b1:1, .:1 b1:1! .:1 a1:2! b1:1 .:1 d2:2! c#2:2 | ', r3 = 'b1:1! b1:1, .:1 b1:1! b1:1, .:1 b1:1! .:1 c2:2! .:2 c2:1! c2:1 .:2 | ';
  const riff = r1 + r2 + r1 + r3;
  const st = (a, b, c, d) => `${a}:1! .:1 ${a}:1 ${b}:1 .:1 ${a}:1 ${c}:1! .:1 ${b}:1 .:1 ${a}:1 .:1 ${d}:1! ${b}:1 ${a}:1 .:1 | `;
  const heavyKit = { kick: 'X..x..x...x..... X..x..x...x.X...', snare: '....X.......X... ....X.......X..o', hat: 'x.x.x.x.x.x.x.x.' };
  const skyTune = 'b4:6! a4:2 b4:4 d5:4 | ~a4:10 .:2 f#4:2 a4:2 | b4:6! a4:2 g4:4 b4:4 | e4:4 ~a4:6 .:2 b4:2 c#5:2 | ~d5:6! c#5:2 b4:4 d5:4 | ~e5:8! c#5:4 a4:4 | f#5:10! e5:2 d5:4 | ~c#5:8 f#4:2 a#4:2 c#5:4';
  const skyGtr = '[g2 d3 g3]:8! [g2 d3]:4 [g2 d3 a3]:4 | [f#2 a2 d3]:8! [f#2 d3]:4 [f#2 d3]:4 | [e2 b2 e3]:8! [e2 b2]:4 [e2 b2 g3]:4 | [a2 e3 a3]:8! [a2 e3]:4 [a2 e3]:4 | [g2 d3 g3]:8! [g2 d3]:4 [g2 d3 a3]:4 | [a2 e3 a3]:8! [a2 e3]:4 [a2 e3]:4 | [b2 f#3 b3]:8! [b2 f#3]:4 [a2 e3]:4 | [f#2 c#3 f#3]:8! [f#2 c#3]:2 [f#2 c#3]:2 [f#2 c#3]:4!';
  const skyBass = 'g1:2! g1:2 g1:2 g1:2 g1:2 g1:2 a1:2 b1:2 | f#1:2! f#1:2 f#1:2 f#1:2 f#1:2 f#1:2 a1:2 f#1:2 | e1:2! e1:2 e1:2 e1:2 e1:2 e1:2 g1:2 e1:2 | a1:2! a1:2 a1:2 a1:2 a1:2 e2:2 c#2:2 a1:2 | g1:2! g1:2 g1:2 g1:2 g1:2 g1:2 b1:2 g1:2 | a1:2! a1:2 a1:2 a1:2 a1:2 a1:2 c#2:2 a1:2 | b1:2! b1:2 b1:2 b1:2 b1:2 f#2:2 a1:2 a1:2 | f#1:2! f#1:2 f#1:2 f#1:2 f#1:2 f#1:2 a#1:2 c#2:2';
  const skyPad = '[g3 b3 d4]:16 | [f#3 a3 d4]:16 | [g3 b3 e4]:16 | [a3 c#4 e4]:16 | [g3 b3 d4]:16 | [a3 c#4 e4]:16 | [f#3 b3 d4]:16 | [f#3 a#3 c#4]:16';
  const ironSky = {
    name: 'Iron Sky', bpm: 140, order: 'I |: A C A2 B D C2',
    parts: {
      I: { bars: 4, chug: riff, bass: '.:32 | ' + r1 + r3, strings: 'v70 .:32 | ' + st('b3', 'd4', 'f#4', 'e4') + st('b3', 'd4', 'f#4', 'c4'), drums: { kick: 'X...............................' + heavyKit.kick.replace(/ /g, ''), snare: '................................................X...X.o.X.X.XXXX', crash: 'X' + '.'.repeat(63) }, riser: 'c4:32! .:32' },
      A: { bars: 8, chug: riff + riff, bass: riff + riff, lead: 'v85 .:16 | .:4 f#4:3 b4:1 a4:4 f#4:4 | .:12 d4:2 e4:2 | f4:3! e4:1 ~d4:4 b3:8 | .:16 | .:4 f#4:3 b4:1 ~d5:4 c#5:4 | ~b4:12 .:4 | ~c5:4! b4:4 f#4:2 .:6', strings: 'v65 .:64 | ' + st('b3', 'd4', 'f#4', 'e4').repeat(3) + st('c4', 'e4', 'g4', 'f#4'), drums: { ...heavyKit, crash: 'X' + '.'.repeat(127) } },
      C: { bars: 8, lead: skyTune, gtr: skyGtr, bass: skyBass, chord: skyPad, drums: { kick: 'X.....x.x.....x. X.....x.x..x....', snare: '....X.......X...'.repeat(7) + '....X...X.X.XxXX', hat: 'X...X...X...X...', crash: ('X' + '.'.repeat(63)).repeat(2) } },
      A2: { bars: 8, chug: riff + r1 + r2 + r1 + 'c2:2! .:2 c2:2! .:10', bass: riff + r1 + r2 + r1 + 'c2:2! .:2 c2:2! .:10', lead: 'v95 .:4 f#4:2 .:2 b4:2 .:2 d5:4 | ~c#5:3 b4:1 a4:4 f#4:4 .:4 | .:4 f#4:2 .:2 b4:2 .:2 f5:4! | ~e5:3 d5:1 b4:8 .:4 | .:4 b4:2 .:2 d5:2 .:2 f#5:4 | ~e5:3 d5:1 c#5:4 a4:4 .:4 | ~b4:14! .:2 | c5:2! .:2 c5:2! .:10', strings: 'v80 ' + (st('b3', 'd4', 'f#4', 'e4') + st('b3', 'd4', 'f#4', 'a4')).repeat(3) + st('b3', 'd4', 'f#4', 'e4') + 'c4:1! .:3 c4:1! .:11',
        drums: { kick: heavyKit.kick.repeat(3) + 'X..x..x...x..... X...X...........', snare: heavyKit.snare.repeat(3) + '....X.......X... X...X...........', hat: 'x.X.x.X.x.X.x.X.'.repeat(7) + '................', crash: 'X' + '.'.repeat(127) } },
      B: { bars: 8, keys: 'v80 b4:4 e5:2 g5:6! f#5:4 | d5:4 b4:2 f#4:6 .:4 | b4:4 d5:2 g5:6! f#5:4 | e5:4 d5:2 a4:6 .:4 | b4:4 e5:2 g5:6! a5:4 | f#5:4 d5:2 b4:6 .:4 | c5:4 e5:2 g5:6 e5:4 | f#5:4! c#5:4 a#4:4 .:4', chord: 'v70 [g3 b3 e4]:16 | [f#3 b3 d4]:16 | [g3 b3 d4]:16 | [f#3 a3 d4]:16 | v95 [g3 b3 e4]:16 | [f#3 b3 d4]:16 | [g3 c4 e4]:16 | [f#3 a#3 c#4]:16', sub: 'v80 e2:14 .:2 | b1:14 .:2 | g1:14 .:2 | d2:14 .:2 | e2:14 .:2 | b1:14 .:2 | c2:14 .:2 | f#1:14 .:2',
        arp: 'v45 .:64 | v60 e4:1 g4:1 b4:1 e5:1 g4:1 b4:1 e5:1 g4:1 b4:1 e5:1 b4:1 g4:1 e5:1 b4:1 g4:1 b4:1 | d4:1 f#4:1 b4:1 d5:1 f#4:1 b4:1 d5:1 f#4:1 b4:1 d5:1 b4:1 f#4:1 d5:1 b4:1 f#4:1 b4:1 | v80 e4:1 g4:1 c5:1 e5:1 g4:1 c5:1 e5:1 g4:1 c5:1 e5:1 c5:1 g4:1 e5:1 c5:1 g4:1 c5:1 | v100 f#4:1 a#4:1 c#5:1 f#5:1 a#4:1 c#5:1 f#5:1 a#4:1 .:8', drums: { kick: '................'.repeat(4) + 'x...x...x...x...'.repeat(3) + 'x.x.x.x.........', snare: '................'.repeat(6) + '....x...x...x...x.x.xxXX........', hat: '..o...o...o...o.'.repeat(4) + 'o.o.o.o.o.o.o.o.'.repeat(3) + '................' }, riser: '.:64 c4:56! .:8' },
      D: { bars: 8, gtr: '[b1 f#2 b2]:6! .:2 [b1 f#2]:2 .:2 [d2 a2]:4! | [g2 d3]:6! .:2 [g2 d3]:2 .:2 [f#2 c#3]:4! | [e2 b2 e3]:6! .:2 [e2 b2]:2 .:2 [f2 c3]:4! | [f#2 c#3]:8! [e2 b2]:4 [c#2 g#2]:4 | [b1 f#2 b2]:6! .:2 [b1 f#2]:2 .:2 [d2 a2]:4! | [g2 d3]:6! .:2 [g2 d3]:2 .:2 [a2 e3]:4! | [e2 b2 e3]:6! .:2 [g2 d3]:6! .:2 | [f#2 c#3]:3! .:1 [f#2 c#3]:3! .:1 [f#2 c#3]:2! .:2 [f#2 c#3]:2! .:2',
        bass: 'b0:6! .:2 b0:2 .:2 d1:4 | g1:6! .:2 g1:2 .:2 f#1:4 | e1:6! .:2 e1:2 .:2 f1:4 | f#1:8! e1:4 c#1:4 | b0:6! .:2 b0:2 .:2 d1:4 | g1:6! .:2 g1:2 .:2 a1:4 | e1:6! .:2 g1:6! .:2 | f#1:3! .:1 f#1:3! .:1 f#1:2! .:2 f#1:2! .:2', lead: 'v90 .:16 | .:8 b4:2 d5:2 f#5:4 | ~g5:6! f#5:2 e5:4 b4:4 | ~c#5:12 .:4 | .:16 | .:8 b4:2 d5:2 a5:4! | ~g5:8! ~b5:8! | ~a#5:12! .:4', strings: 'v70 ' + st('f#4', 'b4', 'd5', 'c#5') + st('g4', 'b4', 'd5', 'c#5') + st('g4', 'b4', 'e5', 'd5') + st('f#4', 'a#4', 'c#5', 'e5') + st('f#4', 'b4', 'd5', 'c#5') + st('g4', 'b4', 'd5', 'e5') + st('g4', 'b4', 'e5', 'd5') + st('f#4', 'a#4', 'c#5', 'e5'),
        impact: 'c4:64! | c4:64!', drums: { kick: 'X.....x...x..... X.......x.x.....'.repeat(3) + 'X.....x...x..... X...X...X...X...', snare: '........X....... ........X.....oo'.repeat(3) + '........X....... ..x...x...x.XXXX', ride: 'X...x...X...x...'.repeat(7) + '................', crash: ('X' + '.'.repeat(31)).repeat(4) } },
      C2: { bars: 8, lead: skyTune.replace('~c#5:8 f#4:2 a#4:2 c#5:4', '~c#5:8! .:8'), strings: 'v75 d5:12 .:4 | d5:12 .:4 | e5:12 .:4 | c#5:12 .:4 | g5:12! .:4 | a5:12! .:4 | b5:12! .:4 | f#5:8! .:8', gtr: skyGtr.replace(/ \[f#2 c#3\]:2 \[f#2 c#3\]:2 \[f#2 c#3\]:4!/, ' .:8'), bass: skyBass.replace(/f#1:2! f#1:2 f#1:2 f#1:2 f#1:2 f#1:2 a#1:2 c#2:2/, 'f#1:8! .:8'), chord: skyPad, arp: 'v50 {d5:1 .:1 g4:1 .:1 b4:1 .:1 g4:1 .:1 |}*0' ,
        drums: { kick: 'X.....x.x.....x. X.....x.x..x....'.repeat(3) + 'X.....x.x.....x. X...............', snare: '....X.......X...'.repeat(7) + '..........xxXXXX', hat: 'X...X...X...X...'.repeat(7) + '................', crash: ('X' + '.'.repeat(31)).repeat(4) } },
    },
  };
  delete ironSky.parts.C2.arp;

  // ---------------------------------------------------------------- Live Wire: four on the floor, synthesizer in front
  const oct = (a, b) => `${a}:1! .:1 ${b}:1 ${a}:1 .:1 ${a}:1 ${b}:1! .:1 ${a}:1 .:1 ${b}:1 ${a}:1 .:1 ${a}:1 ${b}:1 .:1 | `;
  const ap = (a, b, c) => `${a}:1! .:1 ${b}:1, ${c}:1 .:1 ${b}:1, ${a}:1! .:1 ${c}:1, .:1 ${b}:1 .:1 ${a}:1! ${b}:1, ${c}:1 .:1 | `;
  const floor = { kick: 'X...x...x...x...', snare: '....x.......x...', hat: '..X...X...X...X.' };
  const wireA = '.:4 e4:2 g4:2 b4:3! a4:1 .:2 g4:2 | .:2 a4:2 ~b4:4 e4:4 .:4 | .:4 e4:2 g4:2 c5:3! b4:1 .:2 a4:2 | g4:4 e4:2 d4:2 e4:4 .:4 | ';
  const wireTune = 'g4:3 g4:3 a4:2 ~c5:6! b4:2 | a4:3 f#4:3 d4:2 ~a4:8 | b4:3 b4:3 d5:2 ~e5:6! d5:2 | b4:3 a4:3 f#4:2 ~b4:8 | c5:3 c5:3 d5:2 ~e5:4! g5:4 | ~f#5:6! e5:2 d5:4 a4:4 | ~b4:6 d5:2 g5:8! | ~f#5:6 d#5:2 b4:6 .:2';
  const wirePad = '[g3 c4 e4]:16 | [f#3 a3 d4]:16 | [g3 b3 e4]:16 | [f#3 b3 d4]:16 | [g3 c4 e4]:16 | [f#3 a3 d4]:16 | [g3 b3 d4]:16 | [f#3 b3 d#4]:16';
  const wireBass = 'c2:2! c2:2 .:2 c2:2 c2:2! c2:2 g1:2 b1:2 | d2:2! d2:2 .:2 d2:2 d2:2! d2:2 a1:2 d2:2 | e2:2! e2:2 .:2 e2:2 e2:2! e2:2 b1:2 e2:2 | b1:2! b1:2 .:2 b1:2 b1:2! b1:2 a1:2 b1:2 | c2:2! c2:2 .:2 c2:2 c2:2! c2:2 g1:2 c2:2 | d2:2! d2:2 .:2 d2:2 d2:2! d2:2 a1:2 f#1:2 | g1:2! g1:2 .:2 g1:2 g1:2! g1:2 d2:2 g1:2 | b1:2! b1:2 .:2 b1:2 d#2:2! d#2:2 f#2:2 b1:2';
  const wireGtr = '[c2 g2 c3]:6! .:2 [c2 g2]:4 .:4 | [d2 a2 d3]:6! .:2 [d2 a2]:4 .:4 | [e2 b2 e3]:6! .:2 [e2 b2]:4 .:4 | [b1 f#2 b2]:6! .:2 [b1 f#2]:4 .:4 | [c2 g2 c3]:6! .:2 [c2 g2]:4 .:4 | [d2 a2 d3]:6! .:2 [d2 a2]:4 .:4 | [g2 d3 g3]:6! .:2 [g2 d3]:4 .:4 | [b1 f#2 b2]:6! .:2 [b1 f#2]:2! .:2 [b1 f#2]:2! .:2';
  const liveWire = {
    name: 'Live Wire', bpm: 128, order: 'I |: A A2 B C D B2', mix: { bass: { vol: .9, duck: .4 } },
    parts: {
      I: { bars: 4, arp: 'v80 ' + ap('e4', 'b4', 'g4') + ap('e4', 'b4', 'g4') + ap('e4', 'c5', 'g4') + ap('d4', 'a4', 'f#4'), drums: { kick: 'x...x...x...x...'.repeat(3) + 'x...x...x.......', hat: '..................................x...x...x...x.................' }, riser: '.:32 c4:32!' },
      A: { bars: 8, lead: 'v85 ' + wireA + '.:4 e4:2 g4:2 b4:3! d5:1 .:2 b4:2 | .:2 a4:2 ~b4:4 e5:4! .:4 | ~c5:4 b4:4 g4:2 a4:2 b4:4 | ~a4:4 f#4:4 d4:6 .:2', bass: oct('e1', 'e2').repeat(2) + oct('c2', 'c3') + oct('a1', 'a2') + oct('e1', 'e2').repeat(2) + oct('c2', 'c3') + oct('d2', 'd3'), arp: 'v60 ' + ap('e4', 'b4', 'g4').repeat(2) + ap('e4', 'c5', 'g4') + ap('e4', 'a4', 'c4') + ap('e4', 'b4', 'g4').repeat(2) + ap('e4', 'c5', 'g4') + ap('d4', 'a4', 'f#4'), drums: { ...floor, crash: 'X' + '.'.repeat(127) } },
      A2: { bars: 8, lead: wireA + '.:4 e4:2 g4:2 b4:3! d5:1 .:2 b4:2 | .:2 a4:2 ~b4:4 e5:4! .:4 | ~g5:4! e5:4 d5:2 c5:2 b4:4 | ~a4:4 d5:4 f#5:6! .:2', bass: oct('e1', 'e2').repeat(2) + oct('c2', 'c3') + oct('a1', 'a2') + oct('e1', 'e2').repeat(2) + oct('c2', 'c3') + oct('d2', 'd3'), chug: '{.:2 e2:1! e2:1 .:2 e2:1! .:3 e2:1! e2:1 .:2 e2:1! .:1 |}*2 .:2 c2:1! c2:1 .:2 c2:1! .:3 c2:1! c2:1 .:2 c2:1! .:1 | .:2 a2:1! a2:1 .:2 a2:1! .:3 a2:1! a2:1 .:2 a2:1! .:1 | {.:2 e2:1! e2:1 .:2 e2:1! .:3 e2:1! e2:1 .:2 e2:1! .:1 |}*2 .:2 c2:1! c2:1 .:2 c2:1! .:3 c2:1! c2:1 .:2 c2:1! .:1 | .:2 d2:1! d2:1 .:2 d2:1! .:1 d2:2! d2:2! d2:2! .:2', chord: 'v60 [g3 b3 e4]:32 | [g3 c4 e4]:16 | [g3 a3 c4]:16 | [g3 b3 e4]:32 | [g3 c4 e4]:16 | [f#3 a3 d4]:16', drums: { kick: 'X...x...x...x...'.repeat(7) + 'X...x...X.X.X...', snare: '....X..o....X...'.repeat(7) + '....X...x.xxXXXX', hat: 'o.X.o.X.o.X.o.X.', crash: 'X' + '.'.repeat(127) } },
      B: { bars: 8, lead: wireTune, bass: wireBass, chord: wirePad, gtr: wireGtr, drums: { kick: 'X...x...x...x.x.', snare: '....X.......X...'.repeat(7) + '....X.......XxXX', hat: 'x.X.x.X.x.X.x.X.', crash: ('X' + '.'.repeat(63)).repeat(2) } },
      C: { bars: 8, strings: 'v80 e5:8 d5:8 | b4:14 .:2 | c5:8 e5:8 | ~b4:14 .:2 | e5:8 g5:8! | ~f#5:14 .:2 | ~g5:8 a5:8! | ~b5:14! .:2', chord: 'v75 [a3 c4 e4]:16 | [g3 b3 e4]:16 | [g3 c4 e4]:16 | [g3 b3 d4]:16 | [a3 c4 e4]:16 | [f#3 b3 d4]:16 | [g3 c4 e4]:16 | [f#3 b3 d#4]:16', keys: 'v70 .:4 a4:2 c5:2 e5:4 .:4 | .:4 g4:2 b4:2 e5:4 .:4 | .:4 g4:2 c5:2 e5:4 .:4 | .:4 g4:2 b4:2 d5:4 .:4 | .:4 a4:2 c5:2 e5:4 .:4 | .:4 f#4:2 b4:2 d5:4 .:4 | .:4 g4:2 c5:2 e5:4 .:4 | .:16', sub: 'v80 a1:14 .:2 | e2:14 .:2 | c2:14 .:2 | g1:14 .:2 | a1:14 .:2 | b1:14 .:2 | c2:14 .:2 | b1:8 .:8',
        drums: { kick: '................'.repeat(4) + 'x...............'.repeat(2) + 'x...x...x...x...x.x.x.x.........', hat: 'o.o.x.o.o.o.x.o.'.repeat(6) + '................'.repeat(2), snare: '................'.repeat(6) + 'x...x...x...x...x.x.x.x.xxxxXXXX' }, riser: '.:64 c4:64!' },
      D: { bars: 8, chug: 'e2:1! e2:1 .:1 e2:1! .:2 e2:1! .:1 .:4 g2:2! f#2:2 | e2:1! e2:1 .:1 e2:1! .:2 e2:1! .:1 .:4 bb2:2! a2:2 | e2:1! e2:1 .:1 e2:1! .:2 e2:1! .:1 .:4 g2:2! f#2:2 | c2:1! c2:1 .:1 c2:1! .:2 d2:1! .:1 .:4 d#2:2! .:2 | e2:1! e2:1 .:1 e2:1! .:2 e2:1! .:1 .:4 g2:2! f#2:2 | e2:1! e2:1 .:1 e2:1! .:2 e2:1! .:1 .:4 bb2:2! a2:2 | e2:1! e2:1 .:1 e2:1! .:2 e2:1! .:1 .:4 g2:2! f#2:2 | b1:2! .:2 b1:2! .:2 d#2:2! .:2 f#2:2! .:2', bass: 'e1:4! .:2 e1:2 .:4 g1:2 f#1:2 | e1:4! .:2 e1:2 .:4 bb1:2 a1:2 | e1:4! .:2 e1:2 .:4 g1:2 f#1:2 | c2:4! .:2 d2:2 .:4 d#2:2 .:2 | e1:4! .:2 e1:2 .:4 g1:2 f#1:2 | e1:4! .:2 e1:2 .:4 bb1:2 a1:2 | e1:4! .:2 e1:2 .:4 g1:2 f#1:2 | b1:2! .:2 b1:2! .:2 d#2:2! .:2 f#2:2! .:2',
        lead: 'v90 .:8 e5:2 .:2 d5:2 b4:2 | ~a4:3 b4:1 g4:4 .:8 | .:8 e5:2 .:2 g5:2 e5:2 | ~d#5:3 e5:1 b4:4 .:8 | .:8 b5:2! .:2 a5:2 g5:2 | ~e5:3 g5:1 d5:4 .:8 | e5:4/3 g5:4/3 a5:4/3 b5:4! ~a5:4/3 g5:4/3 e5:4/3 d5:4 | ~d#5:4 f#5:4 b5:6! .:2', impact: 'c4:64! | c4:64!', drums: { kick: 'X..x..x.....x... X..x..x...x.x...'.repeat(3) + 'X..x..x.....x... X...X...X...X...', snare: '........X....... ........X.....o.'.repeat(3) + '........X....... ........X.X.XXXX', hat: 'x.x.x.x.x.x.x.X.'.repeat(7) + '................', crash: ('X' + '.'.repeat(63)).repeat(2) } },
      B2: { bars: 8, lead: wireTune.replace('~f#5:6 d#5:2 b4:6 .:2', '~f#5:8 .:8'), strings: 'v75 .:64 | ~e5:16 | ~a5:16! | ~b5:16! | ~b5:12! .:4', bass: wireBass, chord: wirePad, gtr: wireGtr, arp: 'v50 ' + ap('e5', 'c5', 'g4') + ap('d5', 'a4', 'f#4') + ap('e5', 'b4', 'g4') + ap('d5', 'b4', 'f#4') + ap('e5', 'c5', 'g4') + ap('d5', 'a4', 'f#4') + ap('d5', 'b4', 'g4') + '.:16', drums: { kick: 'X...x...x...x.x.'.repeat(7) + 'X...x...x.......', snare: '....X.......X..o'.repeat(7) + '....X.......XXXX', hat: 'x.X.x.X.x.X.x.X.'.repeat(7) + 'x.X.x.X.........', crash: ('X' + '.'.repeat(31)).repeat(4) } },
    },
  };

  // ---------------------------------------------------------------- Breaking Point: the boss
  const p1 = 'b1:2! .:1 b1:1 b1:1! .:1 c2:2! .:2 b1:1! b1:1 .:1 b1:1 f2:2! | ', p2 = 'e2:2! .:1 e2:1 d2:1! .:1 c2:2! .:2 b1:1! b1:1 .:1 b1:1 a1:2! | ';
  const grind = p1 + p2, stomp = { kick: 'X..xx.x...xx.xx. X..xx.x...xx.xx.', snare: '....X.......X... ....X.......X...', hat: 'X...X...X...X...' };
  const trem = (a, b) => `${a}:1! ${a}:1, ${b}:1! ${a}:1, ${a}:1! ${b}:1, ${a}:1! ${a}:1, ${a}:1! ${a}:1, ${b}:1! ${a}:1, ${a}:1! ${b}:1, ${a}:1! ${a}:1, | `;
  const breakTune = 'f#5:3! ~g5:3 f#5:2 ~d5:4 b4:4 | ~c5:6! b4:2 g4:8 | f#5:3! ~g5:3 f#5:2 ~d5:4 f#5:4 | ~e5:6! c5:2 ~a#4:8 | b4:3 d5:3 f#5:2 ~b5:8! | ~a5:4 g5:4 e5:4 c5:4 | ~d5:6! c5:2 b4:4 g4:4 | ~a#4:4 c#5:4 ~f#5:6! .:2';
  const breaking = {
    name: 'Breaking Point', bpm: 152, order: 'I |: A B A2 C D B2', 
    parts: {
      I: { bars: 4, chug: '.:32 | ' + grind, bass: 'b0:32! | ' + grind, strings: 'v75 ' + trem('b3', 'c4').repeat(2) + trem('f#4', 'g4').repeat(2), impact: 'c4:64!', drums: { kick: '................................' + stomp.kick.replace(/ /g, ''), snare: '................................' + '....X.......X.......X...X.X.XXXX', hat: '................................' + 'X...X...X...X...X...X...........', crash: 'X...............................X...............................' }, riser: 'c4:32! .:32' },
      A: { bars: 8, chug: grind.repeat(3) + 'b1:2! .:1 b1:1 b1:1! .:1 c2:2! .:2 b1:1! b1:1 .:1 b1:1 f2:2! | e2:2! .:2 d2:2! .:2 c2:2! .:2 a#1:2! .:2', bass: grind.repeat(3) + 'b1:2! .:1 b1:1 b1:1! .:1 c2:2! .:2 b1:1! b1:1 .:1 b1:1 f2:2! | e2:2! .:2 d2:2! .:2 c2:2! .:2 a#1:2! .:2', lead: 'v90 .:16 | .:8 b4:2 c5:2 ~f5:4! | ~e5:3 c5:1 b4:8 .:4 | .:16 | .:16 | .:8 b4:2 d5:2 ~g5:4! | ~f#5:3 d5:1 c5:4 b4:4 .:4 | .:8 c5:4 ~a#4:4', strings: 'v60 ' + trem('b4', 'c5').repeat(2) + trem('b4', 'f#4').repeat(2) + trem('b4', 'c5').repeat(2) + trem('b4', 'd5') + 'e4:1! .:3 d4:1! .:3 c4:1! .:3 a#3:1! .:3', drums: { kick: stomp.kick.repeat(3) + 'X..xx.x...xx.xx. X...X...X...X...', snare: stomp.snare.repeat(3) + '....X.......X... X...X...X...X.xX', hat: 'X...X...X...X...'.repeat(7) + '................', crash: 'X' + '.'.repeat(127) } },
      B: { bars: 8, lead: breakTune, gtr: '[b1 f#2 b2]:6! [b1 f#2]:2 [b1 f#2]:2 .:2 [b1 f#2]:4 | [c2 g2 c3]:6! [c2 g2]:2 [c2 g2]:2 .:2 [c2 g2]:4 | [b1 f#2 b2]:6! [b1 f#2]:2 [b1 f#2]:2 .:2 [b1 f#2]:4 | [f#2 c#3]:6! [f#2 c#3]:2 [f#2 c#3]:2 .:2 [f#2 c#3]:4 | [g2 d3 g3]:6! [g2 d3]:2 [g2 d3]:2 .:2 [g2 d3]:4 | [c2 g2 c3]:6! [c2 g2]:2 [c2 g2]:2 .:2 [c2 g2]:4 | [e2 b2 e3]:6! [e2 b2]:2 [e2 b2]:2 .:2 [e2 b2]:4 | [f#2 c#3]:6! .:2 [f#2 c#3]:2! .:2 [f#2 c#3]:2! .:2',
        bass: 'b1:2! b1:2 b1:2 b1:2 b1:2 .:2 b1:2 b1:2 | c2:2! c2:2 c2:2 c2:2 c2:2 .:2 c2:2 c2:2 | b1:2! b1:2 b1:2 b1:2 b1:2 .:2 b1:2 b1:2 | f#1:2! f#1:2 f#1:2 f#1:2 f#1:2 .:2 a#1:2 f#1:2 | g1:2! g1:2 g1:2 g1:2 g1:2 .:2 b1:2 g1:2 | c2:2! c2:2 c2:2 c2:2 c2:2 .:2 g1:2 c2:2 | e1:2! e1:2 e1:2 e1:2 e1:2 .:2 g1:2 e1:2 | f#1:6! .:2 f#1:2! .:2 f#1:2! .:2', chord: '[f#3 b3 d4]:16 | [g3 c4 e4]:16 | [f#3 b3 d4]:16 | [f#3 a#3 c#4]:16 | [g3 b3 d4]:16 | [g3 c4 e4]:16 | [g3 b3 e4]:16 | [f#3 a#3 c#4]:16', drums: { kick: 'X.x...x.x.x...x.'.repeat(7) + 'X.......X...X...', snare: '....X.......X...'.repeat(7) + '....X.X...X.XxXX', hat: 'x...X...x...X...', crash: ('X' + '.'.repeat(31)).repeat(4) } },
      A2: { bars: 8, chug: grind.repeat(4), bass: grind.repeat(4), arp: 'v75 ' + ap('b4', 'f#4', 'd5') + ap('c5', 'g4', 'e5') + ap('b4', 'f#4', 'd5') + ap('c5', 'g4', 'f#4') + ap('b4', 'f#4', 'd5') + ap('c5', 'g4', 'e5') + ap('b4', 'f#4', 'f5') + ap('e5', 'c5', 'g4'), lead: 'v95 .:16 | .:16 | .:8 f5:2 .:2 ~f5:2 e5:2 | ~c5:3 b4:1 g4:4 .:8 | .:16 | .:16 | .:8 f5:2 .:2 ~g5:2 f5:2 | ~e5:3 c5:1 b4:8! .:4', drums: { ...stomp, crash: 'X' + '.'.repeat(127), snare: stomp.snare.repeat(3) + '....X.......X... ....X...X.x.XXXX' } },
      C: { bars: 8, strings: 'v75 ' + trem('b3', 'd4') + trem('b3', 'd4') + trem('g3', 'b3') + trem('g3', 'b3') + 'v90 ' + trem('e4', 'g4') + trem('e4', 'g4') + trem('f#4', 'a#4') + 'f#4:1! f#4:1 a#4:1! f#4:1 c#5:1! f#4:1 a#4:1! f#4:1 .:8', lead: 'v80 b4:16 | ~a4:12 .:4 | ~g4:12 b4:4 | ~d5:14 .:2 | ~e5:12! g5:4 | ~f#5:8 e5:8 | ~c#5:16! | .:16', sub: 'b1:16! | b1:16 | g1:16 | g1:16 | e1:16 | e1:16 | f#1:16 | f#1:8 .:8', keys: 'v75 b2:4 .:12 | .:8 f#5:4 d5:4 | g2:4 .:12 | .:8 d5:4 b4:4 | e3:4 .:12 | .:8 g5:4 e5:4 | f#2:4 .:12 | .:16', chord: 'v60 [f#3 b3]:32 | [g3 b3]:32 | v90 [g3 b3 e4]:32 | [f#3 a#3 c#4]:24 .:8', impact: 'c4:128!', drums: { kick: 'X............... ................'.repeat(2) + 'x.......x....... x.......x....... x...x...x...x... x.x.x.x.........', snare: '................'.repeat(6) + 'o.o.o.o.x.x.x.x. xxxxXXXX........' }, riser: '.:64 c4:56! .:8' },
      D: { bars: 8, gtr: '[b1 f#2 b2]:10! .:2 [c2 g2]:2! .:2 | [b1 f#2 b2]:6! .:2 [f2 c3]:4! [e2 b2]:4! | [b1 f#2 b2]:10! .:2 [c2 g2]:2! .:2 | [a2 e3]:6! .:2 [g2 d3]:4! [f#2 c#3]:4! | [b1 f#2 b2]:10! .:2 [c2 g2]:2! .:2 | [b1 f#2 b2]:6! .:2 [f2 c3]:4! [e2 b2]:4! | [g2 d3 g3]:8! [a2 e3 a3]:8! | [f#2 c#3 f#3]:12! .:4', bass: 'b0:10! .:2 c1:2! .:2 | b0:6! .:2 f1:4! e1:4! | b0:10! .:2 c1:2! .:2 | a1:6! .:2 g1:4! f#1:4! | b0:10! .:2 c1:2! .:2 | b0:6! .:2 f1:4! e1:4! | g1:8! a1:8! | f#1:12! .:4', lead: 'v95 .:8 b4:2 d5:2 ~f#5:4! | ~f5:8! ~e5:4 c5:4 | ~b4:10 .:6 | ~c#5:4 e5:4 ~d5:4 a#4:4 | .:8 b4:2 d5:2 ~f#5:4! | ~f5:8! ~e5:4 g5:4 | ~b5:8! ~c#6:8! | ~a#5:12! .:4', strings: 'v70 ' + (trem('f#5', 'g5') + trem('f5', 'e5')).repeat(1) + trem('f#5', 'g5') + trem('e5', 'c#5') + trem('f#5', 'g5') + trem('f5', 'e5') + 'v90 b4:1! b4:1 d5:1! b4:1 g5:1! b4:1 d5:1! b4:1 c#5:1! c#5:1 e5:1! c#5:1 a5:1! c#5:1 e5:1! c#5:1 | a#4:1! c#5:1 f#5:1! c#5:1 a#4:1! c#5:1 f#5:1! c#5:1 a#4:1! c#5:1 f#5:1! c#5:1 .:4',
        impact: 'c4:64! | c4:64!', drums: { kick: 'X.....x...x...x. X.......x...x...'.repeat(3) + 'X.......X....... X.xx........X...', snare: '........X....... ........X.....oo'.repeat(3) + '........X....... ........X.x.XXXX', ride: 'X...x...x...x...'.repeat(7) + '................', crash: ('X' + '.'.repeat(31)).repeat(4) } },
      B2: { bars: 8, lead: breakTune.replace('~a#4:4 c#5:4 ~f#5:6! .:2', '~a#4:4 c#5:4 ~f#5:4! .:4'), gtr: '', bass: 'b1:2! b1:2 b1:2 b1:2 b1:2 .:2 b1:2 b1:2 | c2:2! c2:2 c2:2 c2:2 c2:2 .:2 c2:2 c2:2 | b1:2! b1:2 b1:2 b1:2 b1:2 .:2 b1:2 b1:2 | f#1:2! f#1:2 f#1:2 f#1:2 f#1:2 .:2 a#1:2 f#1:2 | g1:2! g1:2 g1:2 g1:2 g1:2 .:2 b1:2 g1:2 | c2:2! c2:2 c2:2 c2:2 c2:2 .:2 g1:2 c2:2 | e1:2! e1:2 e1:2 e1:2 e1:2 .:2 g1:2 e1:2 | f#1:6! .:2 f#1:2! .:6', chord: '[f#3 b3 d4]:16 | [g3 c4 e4]:16 | [f#3 b3 d4]:16 | [f#3 a#3 c#4]:16 | [g3 b3 d4]:16 | [g3 c4 e4]:16 | [g3 b3 e4]:16 | [f#3 a#3 c#4]:12 .:4', strings: 'v70 b5:16 | ~c6:16! | ~b5:16 | ~a#5:16 | ~d6:16! | ~c6:8 ~g5:8 | ~b5:16 | ~a#5:12! .:4', drums: { kick: 'X.xx..xxX.xx..xx'.repeat(7) + 'X.......X.......', snare: '....X.......X...'.repeat(7) + '....X.X...X.XXXX', hat: 'x...X...x...X...'.repeat(7) + '................', crash: ('X' + '.'.repeat(31)).repeat(4) } },
    },
  };
  breaking.parts.B2.gtr = breaking.parts.B.gtr;

  const clear = { name: 'Level Up', trim: .85, bpm: 132, once: true, order: 'A', parts: { A: { bars: 2.5, lead: 'd4:1 g4:1 b4:2! ~d5:4! ~e5:3 f#5:1 ~g5:2 f#5:2 | ~a5:3! g5:1 ~b5:20!', gtr: '.:2 [g2 d3 g3]:6! [c2 g2 c3]:4! [d2 a2 d3]:4! | [e2 b2 e3]:4! [g2 d3 g3]:20!', bass: '.:2 g1:6! c2:4! d2:4! | e2:4! g1:20!', chord: '.:2 [g3 b3 d4]:6 [g3 c4 e4]:4 [a3 d4 f#4]:4 | [g3 b3 e4]:4 [g3 b3 d4]:20', strings: '.:2 d5:6 g5:4 a5:4! | ~b5:4 d6:20!', impact: '.:20 c4:20!', drums: { kick: '..X.....X...X...X...X...................', snare: 'xx..X.......X.xxX...X...................', crash: '..X.............X...X...................' } } } };
  const dead = { name: 'Signal Lost', bpm: 100, once: true, order: 'A', parts: { A: { bars: 2, lead: 'v90 ~f#5:3! e5:1 ~d5:4 ~c#5:2 b4:2 ~g4:4 | ~a#4:4 ~b4:8 .:4', gtr: '[b1 f#2 b2]:8! [g2 d3]:8! | [f#2 c#3]:4! [b1 f#2 b2]:10 .:2', bass: 'b1:8! g1:8! | f#1:4! b0:10 .:2', keys: '.:20 f#4:4 c#5:8,', chord: '[f#3 b3 d4]:8 [g3 b3 d4]:8 | [f#3 a#3 c#4]:4 [f#3 b3 d4]:10 .:2', impact: 'c4:16! | .:4 c4:12', drums: { kick: 'X.......X.......X...X...........', snare: 'X...........o.xxX...............', crash: 'X...................o...........' } } } };

  Sound.band(4, {
    trim: .8, loose: .003, banks: ['C_glead', 'C_gopen', 'C_gmute', 'C_pick', 'C_strings', 'C_piano', 'C_kit', 'C_ride', 'C_cym', 'C_big'],
    bus(K, input, out, own) { input.connect(out); studio = room(K.R.ctx, own, .9, .5, out); },
    mix: {
      lead: { vol: 1.5, pan: .04 }, gtr: { vol: 0.3 }, chug: { vol: 0.3 }, chord: { vol: 1.05, pan: -.1, duck: .35 }, strings: { vol: 1.25, pan: .35, duck: .15 }, arp: { vol: 1.05, pan: -.4, duck: .3 }, bass: { vol: 0.85, duck: .25 }, sub: { vol: .52, duck: .4 },
      keys: { vol: 1, pan: -.15 }, kick: { vol: .8 }, snare: { vol: 0.95 }, hat: { vol: 0.8, pan: .3 }, ride: { vol: 0.9, pan: -.35 }, crash: { vol: .6, pan: -.25 }, tom: { vol: .8, pan: .15 }, impact: { vol: .7 }, riser: { vol: 1.1 },
    },
    inst,
    songs: { garage: workbench, level: [ironSky, liveWire], boss: breaking, clear, dead },
  });
}
