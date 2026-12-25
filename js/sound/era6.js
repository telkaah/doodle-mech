// Open world, 2020: a full orchestra in a wide hall, and a piano when nothing else is needed.
// Tracks: lead horns with strings · violins · piano · chord string section · choir · brass · arp short high strings · low short low strings · bass basses
//         kick bass drum · snare · hat shaker · crash · timp · tom · swell cymbal roll
{
  const { hiss } = Sound.K;
  const LEV = {
    C_strings: { 31: .69, 36: .8, 43: .82, 48: .74, 55: .92, 60: .86, 67: .79, 72: .95, 79: .87, 86: .94 },
    C_horn: { 48: .82, 55: .85, 60: .78, 65: .69, 70: .74, 75: .8 }, C_choir: { 55: .83, 60: .94, 67: .95, 72: .96 },
    C_brass: { 43: 1.24, 48: 1.25, 55: 1.24, 60: .99, 65: .9, 70: .82, 76: .69 },
    C_piano: { 34: 1.14, 40: .81, 46: .8, 52: .95, 58: 1.17, 64: 1.03, 70: .95, 76: 1.07, 82: 1.04 }, C_timp: { 36: 1.14, 43: 1.29, 48: 1.43 },
  };
  const lev = (b, m) => { let k, d = 99; for (const x in LEV[b]) if (Math.abs(x - m) < d) { d = Math.abs(x - m); k = x; } return LEV[b][k]; };
  const note = (v, b, m, t, dur, vol, o) => v.play(b, m, t, dur, vol * lev(b, m), o);

  // One filter that stays on a track, shared by all its notes.
  const kept = new WeakMap();
  const tone = (v, key, type, f, q) => {
    let m = kept.get(v.out); if (!m) kept.set(v.out, m = {});
    if (!m[key]) { const n = m[key] = v.out.context.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(v.out); }
    return m[key];
  };

  // The hall: a short burst of noise blurs the sound, then four delays feed each other. Long, wide, and the cost does not grow with its length.
  const WET = { lead: .5, violins: .5, piano: .34, chord: .42, choir: .6, brass: .45, arp: .34, low: .24, bass: .12, kick: .22, snare: .4, hat: .15, crash: .3, timp: .35, tom: .35, swell: .4 };
  let hallIn = null;
  const wired = new WeakSet();
  const hall = (ctx, own, secs, bright, dest) => {
    const G = (v, d) => { const n = own(ctx.createGain()); n.gain.value = v; if (d) n.connect(d); return n; }, D = (t, max) => { const n = own(ctx.createDelay(max)); n.delayTime.value = t; return n; };
    const rate = ctx.sampleRate, len = Math.floor(rate * .11), ir = ctx.createBuffer(1, len, rate), d = ir.getChannelData(0);
    for (let i = 0, lp = 0; i < len; i++) { lp += (.15 + .8 * bright) * (Math.random() * 2 - 1 - lp); d[i] = lp * Math.pow(1 - i / len, 1.2) * Math.min(1, i / (rate * .003)); }
    const blur = own(ctx.createConvolver()), both = own(ctx.createChannelMerger(2)), L = G(1), R = G(1), late = D(.0093, .1), sum = G(-.5);
    blur.buffer = ir; both.connect(dest); L.connect(both, 0, 0); R.connect(both, 0, 1);
    blur.connect(G(.35, L)); blur.connect(late); late.connect(G(.35, R));
    [.0593, .0719, .0831, .0977].forEach((t, i) => {
      const line = D(t, .2), lp = own(ctx.createBiquadFilter()), back = G(Math.pow(10, -3 * t / secs));
      lp.type = 'lowpass'; lp.frequency.value = 900 + 7000 * bright; lp.Q.value = .3;
      blur.connect(line); line.connect(lp); lp.connect(back); back.connect(line); back.connect(sum); sum.connect(line); lp.connect(G(i > 1 ? -.6 : .6, i % 2 ? R : L));
    });
    return blur;
  };
  const wire = (v, k) => { if (WET[k] && hallIn && !wired.has(v.out)) { wired.add(v.out); const g = v.out.context.createGain(); g.gain.value = WET[k]; v.out.connect(g); g.connect(hallIn); } };

  // Strings: long notes swell in, short ones start inside the recording where the bow already moves.
  const bow = (v, m, t, dur, vol, dest) => note(v, 'C_strings', m, t, dur, vol, dur < .3 ? { a: .012, r: .11, start: .12, dest } : { a: .07, r: .28, start: .04, dest });
  const slide = (n, q, m, t, dur) => { if (!n || q.from === null || q.from === m) return; const r = n.playbackRate.value; n.playbackRate.setValueAtTime(r * Math.pow(2, Math.max(-3, Math.min(3, q.from - m)) / 12), t); n.playbackRate.exponentialRampToValueAtTime(r, t + Math.min(.09, dur * .4)); };

  const inst = {
    lead(v, t, dur, m, vel, q) {
      const f = tone(v, vel < .9 ? 'soft' : 'full', 'lowpass', vel < .9 ? 1500 : 4200, .3);
      if (m < 77) slide(note(v, 'C_horn', m, t, dur, .5 * vel, { a: .02, r: .14, start: dur < .25 ? .05 : 0, dest: f }), q, m, t, dur);
      slide(bow(v, m, t, dur, (m < 77 ? .26 : .5) * vel, f), q, m, t, dur);
    },
    violins(v, t, dur, m, vel, q) { slide(bow(v, m, t, dur, .5 * vel), q, m, t, dur); },
    piano(v, t, dur, m, vel, q) { note(v, 'C_piano', m, t + q.n * .012, dur + .25, .7 * vel, { r: .5, dest: vel < .95 ? tone(v, 'soft', 'lowpass', 2300, .2) : tone(v, 'full', 'lowpass', 5500, .2) }); },
    chord(v, t, dur, ms, vel) { for (const m of ms) bow(v, m, t, dur, .3 * vel, tone(v, 'soft', 'lowpass', 2600, .3)); },
    choir(v, t, dur, ms, vel) { for (const m of ms) note(v, 'C_choir', m, t, dur, .3 * vel, { a: .12, r: .4 }); },
    brass(v, t, dur, ms, vel) { const f = tone(v, vel < .9 ? 'soft' : 'full', 'lowpass', vel < .9 ? 1300 : 3400, .3); for (const m of ms) note(v, 'C_brass', m, t, dur, .3 * vel, { a: .02, r: .14, start: .04, dest: f }); },
    arp(v, t, dur, m, vel) { note(v, 'C_strings', m, t, Math.min(dur, .16), .5 * vel, { a: .008, r: .1, start: .12 }); },
    low(v, t, dur, m, vel) { note(v, 'C_strings', m, t, Math.min(dur, .17), .62 * vel, { a: .006, r: .09, start: .1 }); },
    bass(v, t, dur, m, vel) { bow(v, m, t, dur, .55 * vel); },
    kick(v, t, d, m, vel, q) { const fast = q.step < .102; v.play('C_big', 'drum', t, fast ? .12 : .5 + vel * .5, (fast ? .42 : .7) * vel, { r: fast ? .25 : .5 }); if (vel > .8) v.play('C_kit', 'kick', t, undefined, (fast ? .5 : .3) * vel); },
    snare(v, t, d, m, vel) { v.play('C_kit', vel < .7 ? 'ghost' : 'snare2', t, undefined, .6 * vel, { rate: .92 }); if (vel > .9) v.play('C_kit', 'toml', t, undefined, .4 * vel, { rate: .8 }); },
    hat(v, t, d, m, vel) { hiss(v, Sound.K.R.white, t, .03 + .04 * vel, .12 * vel, 'bandpass', 5200, 5200, .8, v.out, .012); },
    crash(v, t, d, m, vel) { v.play('C_cym', vel > 1.1 ? 'clash' : 'crash', t, undefined, .5 * vel); },
    timp(v, t, dur, m, vel) { note(v, 'C_timp', m, t, undefined, .6 * vel, { cents: m < 40 ? 26 : m < 46 ? -37 : -41 }); },
    tom(v, t, d, m, vel) { v.play('C_kit', vel > .8 ? 'toml' : 'tomh', t, undefined, .7 * vel, { rate: vel > .8 ? .8 : .85 }); },
    swell(v, t, d, m, vel) { v.play('C_big', 'roll', t, undefined, .5 * vel); },
  };
  // The last boss has only eight tracks: when its hero theme comes, the string section brings the choir along. It is the only song at 160.
  const alone = inst.chord;
  inst.chord = (v, t, dur, ms, vel, q) => { alone(v, t, dur, ms, vel, q); if (q.part[0] === 'H' && Math.abs(q.step - 15 / 160) < 1e-6) inst.choir(v, t, dur, ms, vel, q); };
  for (const k in inst) { const f = inst[k]; inst[k] = (v, ...a) => { wire(v, k); f(v, ...a); }; inst[k].poly = k === 'chord' || k === 'choir' || k === 'brass'; }

  // ---------------------------------------------------------------- First Light: the garage. A piano, later a few strings
  const L = (...n) => `${n[0]}:2 ${n[1]}:2 ${n[2]}:2, ${n[3]}:6, .:4 |`;
  const firstLight = {
    name: 'First Light', trim: 1.5, bpm: 76, order: 'I |: A A2 B A3', mix: { chord: { vol: .7 } },
    parts: {
      I: { bars: 2, piano: 'v80 .:16 | .:8 a4:4, e5:4,', bass: '.:32', arp2: `v70 ${L('g2', 'd3', 'f#3', 'b3')} ${L('g2', 'd3', 'f#3', 'b3')}` },
      A: { bars: 8, piano: 'v90 .:2 d5:2 b4:4 a4:2 f#4:6 | e4:4 a4:4 c#5:6 .:2 | .:2 c#5:2 a4:4 e5:4! c#5:4 | d5:10 .:6 | .:2 d5:2 b4:4 g4:4 f#4:4 | e4:6 g4:2 b4:4 a4:4 | a4:6 f#4:2 d4:8 | .:8 f#5:4, e5:4,',
        arp2: `v70 ${L('g2', 'd3', 'f#3', 'b3')} ${L('g2', 'e3', 'a3', 'c#4')} ${L('f#2', 'c#3', 'e3', 'a3')} ${L('b2', 'f#3', 'a3', 'd4')} ${L('e2', 'b2', 'f#3', 'g3')} ${L('a2', 'e3', 'g3', 'd4')} ${L('d2', 'a2', 'e3', 'f#3')} ${L('d2', 'a2', 'e3', 'a3')}` },
      A2: { bars: 8, piano: 'v95 .:2 d5:2 b4:4 a4:2 f#5:6! | e5:6 c#5:2 a4:4 .:4 | .:2 a4:2 c#5:4 e5:4 a5:4! | f#5:8 d5:4 .:4 | b5:4! a5:2 f#5:2 d5:4 e5:4 | d5:6 bb4:2 g4:4 e5:4 | f#5:4 e5:6 c#5:4 .:2 | d5:12 .:4',
        arp2: `v75 ${L('g2', 'd3', 'f#3', 'b3')} ${L('g2', 'e3', 'a3', 'c#4')} ${L('f#2', 'c#3', 'e3', 'a3')} ${L('b2', 'f#3', 'a3', 'd4')} ${L('g2', 'd3', 'f#3', 'b3')} ${L('g2', 'd3', 'e3', 'bb3')} ${L('a2', 'e3', 'a3', 'c#4')} ${L('d2', 'a2', 'e3', 'f#3')}`,
        chord: 'v60 [b3 d4]:16 | [a3 e4]:16 | [a3 c#4]:16 | [f#3 d4]:16 | [b3 f#4]:16 | [bb3 d4]:16 | [a3 e4]:16 | [a3 f#4]:14 .:2', bass: 'v45 .:64 | g2:16 | g2:16 | a2:16 | d2:14 .:2' },
      B: { bars: 8, violins: 'v55 f#4:12 b4:4 | c#5:8 a4:8 | b4:12 d5:4 | f#5:12! e5:4 | ~g5:10! f#5:2 e5:4 | d5:8 b4:8 | c5:6 e5:2 g5:8! | e5:8 c#5:6 .:2',
        piano: 'v70 .:8 d4:2 f#4:2 b4:4 | .:8 c#4:2 e4:2 a4:4 | .:8 d4:2 g4:2 b4:4 | .:8 d4:2 a4:2 d5:4 | .:8 e4:2 b4:2 e5:4 | .:8 f#4:2 b4:2 d5:4 | .:8 e4:2 g4:2 c5:4 | .:16', chord: 'v60 [d4 f#3]:16 | [c#4 a3]:16 | [b3 g3]:16 | [a3 d4]:16 | [b3 g3]:16 | [b3 f#3]:16 | [g3 e4]:16 | [a3 d4]:8 [a3 c#4]:6 .:2',
        bass: 'v55 b2:16 | a2:16 | g2:16 | f#2:16 | e2:16 | d2:16 | c2:16 | a1:14 .:2', arp2: 'v60 b1:8 .:8 | a1:8 .:8 | g1:8 .:8 | f#1:8 .:8 | e2:8 .:8 | d2:8 .:8 | c2:8 .:8 | a1:8 .:8' },
      A3: { bars: 8, piano: 'v80 .:2 d5:2 b4:4 a4:2 f#4:6 | e4:4 a4:4 c#5:4 .:4 | .:2 c#5:2 a4:4 e5:4 .:4 | d5:8 .:8 | .:2 d5:2 bb4:4 g4:4 .:4 | a4:4 f#4:4 d4:4 .:4 | .:4 e4:4 b4:4 a4:4 | .:16', choir: 'v45 .:64 | [g3 d4]:16 | [a3 d4]:16 | [a3 d4]:16 | [a3 c#4]:12 .:4',
        arp2: `v60 ${L('g2', 'd3', 'f#3', 'b3')} ${L('g2', 'e3', 'a3', 'c#4')} ${L('f#2', 'c#3', 'e3', 'a3')} ${L('b2', 'f#3', 'a3', 'd4')} ${L('g2', 'd3', 'g3', 'bb3')} ${L('f#2', 'd3', 'f#3', 'a3')} ${L('a2', 'e3', 'g3', 'd4')} ${L('a2', 'e3', 'g3', 'c#4')}` },
    },
  };

  // ---------------------------------------------------------------- Long Road North: from a piano figure to the full orchestra
  const walk = (a, b, c, d) => `${a}:2! .:2 ${b}:2 ${c}:2 .:2 ${b}:2 ${c}:2 ${d}:2 | `;
  const road = walk('d3', 'a2', 'd3', 'e3') + walk('c3', 'a2', 'd3', 'e3') + walk('bb2', 'f2', 'bb2', 'd3') + walk('a2', 'f2', 'c3', 'a2') + walk('g2', 'd2', 'g2', 'bb2') + walk('f2', 'd2', 'a2', 'f2') + walk('eb2', 'bb2', 'eb3', 'd3') + walk('a2', 'e2', 'a2', 'c#3');
  const roadTune = 'a3:3 d4:1 e4:4 f4:6! .:2 | e4:3 d4:1 a4:8 .:4 | g4:3 f4:1 d4:4 f4:6 e4:2 | c4:10 .:2 c4:2 d4:2 | f4:3 g4:1 a4:4 bb4:6! .:2 | a4:3 f4:1 d4:4 e4:4 f4:4 | g4:6 bb4:2 d5:8! | ~d5:4 c#5:4 a4:6 .:2';
  const roadHigh = roadTune.replace(/([a-g][#b]?)(\d)/g, (_, n, o) => n + (+o + 1));
  const roadChords = '[f3 a3 d4]:16 | [e3 a3 d4]:16 | [f3 a3 d4]:16 | [f3 a3 c4]:16 | [g3 bb3 d4]:16 | [f3 a3 d4]:16 | [g3 bb3 d4]:16 | [e3 a3 d4]:4 [e3 a3 c#4]:12';
  const longRoad = {
    name: 'Long Road North', bpm: 108, order: 'I |: A B C D E',
    parts: {
      I: { bars: 4, piano: 'v85 {a4:2 d5:2 .:2 e5:2 a4:2 .:2 d5:4 | a4:2 d5:2 .:2 f5:2 e5:2 .:2 a4:4 |}*2', bass: 'v50 d2:32 | bb1:16 | a1:16', drums: { kick: 'o...............o...............o.......o.......o.....o.o.x.....', swell: '................................................o...............' }, fade: { bass: [.5, 1] } },
      A: { bars: 8, lead: 'v85 ' + roadTune, piano: 'v75 a4:2 d5:2 .:2 e5:2 a4:2 .:2 d5:4 | a4:2 d5:2 .:2 e5:2 .:8 | a4:2 d5:2 .:2 f5:2 a4:2 .:2 d5:4 | .:4 f4:2 a4:2 c5:4 .:4 | g4:2 bb4:2 .:2 d5:2 .:8 | f4:2 a4:2 .:2 d5:2 .:8 | g4:2 bb4:2 .:2 d5:2 .:8 | .:16', chord: 'v60 ' + roadChords, bass: 'v60 d2:16 | c2:16 | bb1:16 | a1:16 | g1:16 | f2:16 | eb2:16 | a1:16', low: 'v70 .:64 | ' + road.split('|').slice(4).join('|'),
        drums: { kick: 'x.......o....... '.repeat(4) + 'x.....o.o....... '.repeat(3) + 'x.....o.x.o.x.x.', hat: '................................................................' + '..o...o...o.o...'.repeat(4), tom: '................'.repeat(7) + '........o.o.oxx.', swell: '................'.repeat(7) + 'x...............' } },
      B: { bars: 8, violins: 'd5:6 c5:2 bb4:4 f5:4 | e5:6 d5:2 c5:4 g4:4 | c5:6 e5:2 g5:6! e5:2 | f5:4 e5:4 a4:6 .:2 | bb4:4 d5:4 f5:4 g5:4 | a5:6! g5:2 e5:4 g5:4 | a5:4 c6:4! bb5:2 a5:2 f5:4 | e5:6 g5:2 c#5:6 .:2', lead: 'v70 .:16 | .:8 c4:2 e4:2 g4:4 | .:16 | .:8 a3:2 d4:2 e4:4 | .:16 | .:8 c4:2 e4:2 g4:4 | f4:8 a4:8 | g4:8 e4:6 .:2',
        chord: 'v80 [f3 bb3 d4]:16 | [g3 c4 e4]:16 | [g3 c4 e4]:16 | [f3 a3 d4]:16 | [f3 bb3 d4]:16 | [g3 bb3 c4]:16 | [f3 a3 c4]:8 [e3 a3 c4]:8 | [g3 a3 c#4]:16', bass: 'v75 bb1:12 f2:4 | c2:12 g2:4 | a1:12 e2:4 | d2:12 a2:4 | g1:12 d2:4 | c2:12 g2:4 | f2:8 e2:8 | a1:16', low: `v80 ${walk('bb2', 'f2', 'bb2', 'd3')}${walk('c3', 'g2', 'c3', 'e3')}${walk('a2', 'e2', 'g2', 'c3')}${walk('d3', 'a2', 'd3', 'e3')}${walk('g2', 'd2', 'g2', 'bb2')}${walk('c3', 'g2', 'bb2', 'c3')}${walk('f3', 'c3', 'e3', 'c3')}${walk('a2', 'e2', 'a2', 'g2')}`,
        drums: { kick: 'x.....o.x...o... x..o..o.x....... '.repeat(4), tom: '....o.....o...o. '.repeat(7) + 'o.o.x.x.o.x.xxx.', hat: 'o.o.x.o.o.o.x.o.', crash: 'x' + '.'.repeat(127), timp: '' } },
      C: { bars: 8, piano: 'v85 .:4 f4:3 ab4:1 bb4:8! | g4:3 bb4:1 eb5:8 .:4 | .:4 d5:3 c5:1 g4:8 | ab4:3 g4:1 c5:8 .:4 | .:4 db5:3 f5:1 c5:8! | ab4:3 bb4:1 f5:8! .:4 | .:4 bb4:3 db5:1 f5:8! | e5:4! g5:4! c#5:4! e5:4!', choir: 'v70 .:16 | .:16 | [g3 c4 eb4]:16 | [ab3 c4 g4]:16 | [f3 db4]:16 | [ab3 c4 f4]:16 | [bb3 db4 f4]:16 | [a3 c#4 g4]:14! .:2', bass: 'v55 db2:16 | db2:16 | c2:16 | f2:16 | bb1:16 | db2:16 | g1:16 | a1:14! .:2', chord: 'v45 [f3 ab3]:16 | [eb3 g3 bb3]:16 | .:16 | .:16 | [db3 f3 ab3]:16 | [db3 f3 ab3]:16 | [db3 f3 bb3]:16 | [e3 g3 a3]:14! .:2',
        low: `v70 .:80 | ${walk('db3', 'ab2', 'db3', 'eb3')}${walk('g2', 'db3', 'f3', 'db3')}a2:2! a2:2 a2:2! a2:2 a2:2! a2:2 a2:2! c#3:2`, fade: { low: [.6, 1.1] }, drums: { kick: 'o...............'.repeat(5) + 'o.......o.......o.......o.......x...x...x.x.x.x.', swell: '................'.repeat(7) + 'X...............', snare: '................'.repeat(7) + '........o-o-oox.' } },
      D: { bars: 8, lead: roadTune.replace(/a3:3/, 'a3:3!'), violins: roadHigh, chord: roadChords, choir: 'v90 [d4 a4]:16 | [d4 e4]:16 | [d4 f4]:16 | [c4 a4]:16 | [d4 g4]:16 | [d4 a4]:16 | [d4 g4]:16 | [e4 a4]:16', brass: 'v75 [d3 a3]:14! .:2 | [c3 a3]:14 .:2 | [bb2 f3]:14 .:2 | [a2 f3]:14 .:2 | [g2 d3 bb3]:14 .:2 | [f3 a3]:14 .:2 | [eb3 bb3]:14! .:2 | [e3 a3]:8 [c#3 g3]:6! .:2',
        bass: 'd2:12 a1:4 | c2:12 a1:4 | bb1:12 f2:4 | a1:12 c2:4 | g1:12 d2:4 | f2:12 d2:4 | eb2:16 | a1:12 c#2:4', low: road, arp: 'v65 {.:2 a5:1 .:1 d5:1 .:1 a5:1 .:1 .:2 e5:1 .:1 a5:1 .:1 d5:1 .:1 |}*2 {.:2 f5:1 .:1 d5:1 .:1 f5:1 .:1 .:2 c5:1 .:1 f5:1 .:1 a5:1 .:1 |}*2 .:64',
        timp: 'd3:4! .:8 a2:2 a2:2 | .:12 a2:4 | bb2:4! .:12 | a2:4 .:8 a2:2 c3:2 | g2:4! .:12 | f2:4 .:12 | eb3:4! .:8 eb3:2 bb2:2 | a2:2 a2:2 a2:2! .:2 a2:1 a2:1 a2:1 a2:1 a2:2! a2:2!',
        drums: { kick: 'X.....x.x....... x..o..x.x...o... '.repeat(4), snare: '....x.......x... ....x.......x.oo '.repeat(3) + '....x.......x... x.o.x.o.x.o.X.X.', tom: '..o...o...o...o.', hat: 'o.x.o.x.o.x.o.x.', crash: ('X' + '.'.repeat(63)).repeat(2) } },
      E: { bars: 8, lead: '.:4 d4:2 a4:10! | ~g4:3 f4:1 e4:8 .:4 | .:4 d4:2 bb4:10! | ~a4:3 g4:1 d4:8 .:4 | v80 .:4 f4:2 d5:10 | ~c5:3 bb4:1 g4:8 .:4 | v70 .:4 a3:2 e4:10 | v60 e4:12 .:4', violins: 'v80 .:16 | .:12 g4:2 c5:2 | ~d5:12 .:4 | .:12 g4:2 a4:2 | bb4:12 .:4 | .:8 e5:4 g5:4 | v65 f5:8 d5:8 | c#5:12 .:4', chord: 'v80 [f3 a3 d4]:16 | [e3 g3 c4]:16 | [f3 bb3 d4]:16 | [g3 bb3 d4]:16 | v65 [f3 bb3 d4]:16 | [g3 c4 e4]:16 | v50 [f3 a3 d4]:16 | [e3 a3 c#4]:14 .:2',
        bass: 'v80 d2:64 | bb1:16 | c2:16 | v55 d2:16 | a1:14 .:2', low: `${walk('d3', 'a2', 'd3', 'f3')}${walk('d3', 'g2', 'c3', 'e3')}${walk('d3', 'bb2', 'd3', 'f3')}${walk('d3', 'g2', 'bb2', 'd3')}v80 ${walk('bb2', 'f2', 'bb2', 'd3')}${walk('c3', 'g2', 'c3', 'e3')}v60 ${walk('d3', 'a2', 'd3', 'e3')}.:16`, drums: { kick: 'X.....x.x....... '.repeat(4) + 'x.......x....... x.......o....... o............... o...............', tom: '..o.x...o.x.o.x. '.repeat(4) + '..o.....o...o... '.repeat(2) + '................ '.repeat(2), hat: 'o.x.o.x.o.x.o.x. '.repeat(6) + '................ '.repeat(2), crash: 'X' + '.'.repeat(127) } },
    },
  };
  delete longRoad.parts.B.drums.timp;

  // ---------------------------------------------------------------- Above the Clouds: six-eight, light and wide
  const six = (a, b, c) => `${a}:2! ${b}:2 ${c}:2 ${b}:2 ${c}:2 .:2 | `;
  const cloudLow = six('d2', 'a2', 'd3') + six('d2', 'b2', 'e3') + six('d2', 'b2', 'g2') + six('d2', 'a2', 'd3') + six('b1', 'f#2', 'b2') + six('f#2', 'c#3', 'a2') + six('g2', 'd3', 'b2') + six('a2', 'e3', 'c#3');
  const cloudTune = 'd4:4 a4:2 a4:3! g#4:1 a4:2 | b4:6 g#4:4 e4:2 | b4:4 d5:2 ~d5:4 b4:2 | a4:10 .:2 | ';
  const cloudPad = '[f#3 a3 d4]:12 | [g#3 b3 e4]:12 | [g3 b3 d4]:12 | [f#3 a3 d4]:12 | [f#3 b3 d4]:12 | [f#3 a3 c#4]:12 | ';
  const cloudArp = '{a4:2 d5:2 f#5:2, d5:2 a4:2 .:2 |}*1 {b4:2 e5:2 g#5:2, e5:2 b4:2 .:2 |}*1 {b4:2 d5:2 g5:2, d5:2 b4:2 .:2 |}*1 a4:2 d5:2 f#5:2, d5:2 a4:2 .:2 | ';
  const clouds = {
    name: 'Above the Clouds', bpm: 138, bar: 12, order: 'I |: A A2 B C D E',
    parts: {
      I: { bars: 4, arp: 'v70 a4:2 d5:2 f#5:2, d5:2 a4:2 .:2 | b4:2 e5:2 g#5:2, e5:2 b4:2 .:2 | b4:2 d5:2 g5:2, d5:2 b4:2 .:2 | a4:2 d5:2 f#5:2, d5:2 a4:2 .:2', bass: 'v60 d2:48', drums: { kick: 'o...........o...........o.....o.....o.....o.o...', swell: '....................................o...........' } },
      A: { bars: 8, lead: 'v90 ' + cloudTune + 'f#4:4 b4:2 d5:4! c#5:2 | a4:6 c#5:4 e5:2 | d5:4 b4:2 g4:4 b4:2 | ~c#5:6 e4:4 .:2', chord: 'v65 ' + cloudPad + '[g3 b3 d4]:12 | [e3 a3 c#4]:12', arp: 'v55 ' + cloudArp + 'b4:2 d5:2 f#5:2, d5:2 b4:2 .:2 | a4:2 c#5:2 f#5:2, c#5:2 a4:2 .:2 | g4:2 b4:2 d5:2, b4:2 g4:2 .:2 | a4:2 c#5:2 e5:2, c#5:2 a4:2 .:2', bass: 'v65 d2:48 | b1:12 | f#2:12 | g2:12 | a1:12', low: 'v65 .:48 ' + cloudLow.split('|').slice(4).join('|').replace(/^/, '| '),
        drums: { kick: 'x.....o.....x.....o.o...', hat: 'o...o.o...o.', tom: '............'.repeat(7) + '......o.o.x.' } },
      A2: { bars: 8, lead: cloudTune + 'b4:4 d5:2 ~f#5:4! e5:2 | c#5:6 a4:4 c#5:2 | ~e5:4 b4:2 c#5:4 a4:2 | ~d5:10 .:2', violins: 'v70 .:36 | .:6 a4:2 c#5:2 e5:2 | f#5:12 | e5:12 | g5:6 e5:6 | f#5:10 .:2', chord: 'v75 ' + cloudPad + '[g3 b3 e4]:6 [g3 a3 c#4]:6 | [f#3 a3 d4]:12', bass: 'v75 d2:48 | b1:12 | f#2:12 | e2:6 a1:6 | d2:12', low: 'v80 ' + cloudLow.split('|').slice(0, 6).join('|') + '| e2:2! b2:2 e3:2 a2:2 e3:2 .:2 | d2:2! a2:2 d3:2 c3:2 bb2:2 .:2', brass: 'v60 .:48 | [b2 f#3]:10 .:2 | [a2 c#3]:10 .:2 | [g2 b2]:6 [a2 c#3]:6 | [d3 a3]:10 .:2',
        drums: { kick: 'x.....o.....x...o.x.....', snare: '......o...........o.....'.repeat(3) + '......o.....x.o.x.x.x.x.', hat: 'o.o.x.o.o.x.', crash: 'x' + '.'.repeat(95), tom: '..o.......o.'.repeat(8) } },
      B: { bars: 8, violins: 'f5:6! d5:4 f5:2 | e5:10 .:2 | c5:4 e5:2 a5:6! | f5:10 .:2 | d5:4 g5:2 bb5:6! | a5:4 g5:2 e5:4 c5:2 | d5:6 f5:6 | e5:6 c#5:6', lead: 'v75 .:12 | .:6 c4:2 e4:2 g4:2 | .:12 | .:6 a3:2 d4:2 f4:2 | g4:12 | e4:12 | f4:6 bb4:6 | a4:12', chord: 'v80 [f3 bb3 d4]:12 | [g3 c4 e4]:12 | [e3 a3 c4]:12 | [f3 a3 d4]:12 | [g3 bb3 d4]:12 | [g3 a3 c4]:12 | [f3 bb3 d4]:12 | [e3 a3 d4]:6 [e3 a3 c#4]:6', bass: 'v80 bb1:12 | c2:12 | a1:12 | d2:12 | g1:12 | a1:12 | bb1:12 | a1:12',
        low: 'v75 ' + six('bb1', 'f2', 'bb2') + six('c2', 'g2', 'c3') + six('a1', 'e2', 'a2') + six('d2', 'a2', 'd3') + six('g1', 'd2', 'g2') + six('a1', 'e2', 'a2') + six('bb1', 'f2', 'bb2') + 'a1:2! e2:2 a2:2 a2:2! a2:2 a2:2!', drums: { kick: 'x.....o.....'.repeat(7) + 'x.....x...x.', tom: '....o.....o.'.repeat(7) + 'o.o.x.o.x.x.', hat: 'o...o.o...o.', crash: 'x' + '.'.repeat(95) } },
      C: { bars: 8, piano: 'v90 b4:4 d5:2 f#5:6! | e5:6 c#5:4 a4:2 | c#5:4 e5:2 a5:6! | f#5:10 .:2 | g5:4 f#5:2 d5:6 | e5:4 c#5:2 a4:6 | d5:4 b4:2 a4:6 | .:12', arp2: 'v65 g2:2 d3:2 f#3:2 b3:6 | g2:2 e3:2 a3:2 c#4:6 | f#2:2 c#3:2 e3:2 a3:6 | b2:2 f#3:2 a3:2 d4:6 | e2:2 b2:2 g3:2 b3:6 | f#2:2 c#3:2 e3:2 a3:6 | g2:2 d3:2 f#3:2 b3:6 | a2:2 e3:2 g3:2 c#4:6', choir: 'v65 .:48 | [g3 b3 d4]:12 | [f#3 a3 c#4]:12 | [f#3 b3 d4]:12 | [g3 a3 c#4]:12', bass: 'v45 .:48 | e2:12 | f#2:12 | g2:12 | a1:12', drums: { kick: '............'.repeat(6) + 'o.....o.....x...x.x.x.x.', swell: '............'.repeat(6) + 'x.......................' } },
      D: { bars: 8, lead: cloudTune.replace(/d4:4/, 'd4:4!') + 'b4:4 d5:2 ~f#5:4! e5:2 | c#5:6 a4:4 c#5:2 | ~e5:4 b4:2 c#5:4 a4:2 | ~d5:10 .:2', violins: 'd5:4! a5:2 a5:3! g#5:1 a5:2 | b5:6 g#5:4 e5:2 | b5:4 d6:2 ~d6:4! b5:2 | a5:10 .:2 | f#5:4 b5:2 d6:4! c#6:2 | a5:6 f#5:4 a5:2 | b5:4 g5:2 e5:4 g5:2 | f#5:10 .:2', chord: cloudPad + '[g3 b3 e4]:6 [g3 a3 c#4]:6 | [f#3 a3 d4]:12', choir: 'v90 [d4 f#4]:12 | [e4 g#4]:12 | [d4 g4]:12 | [d4 a4]:12 | [d4 b4]:12 | [c#4 a4]:12 | [b3 g4]:6 [c#4 e4]:6 | [d4 f#4]:12', brass: 'v80 [d3 a3]:10! .:2 | [e3 b3]:10 .:2 | [d3 g3 b3]:10 .:2 | [d3 a3]:10 .:2 | [b2 f#3 b3]:10! .:2 | [a2 f#3]:10 .:2 | [g2 e3]:6 [a2 e3]:6! | [d3 a3]:10! .:2',
        bass: 'd2:12 | d2:12 | d2:12 | d2:12 | b1:12 | f#2:12 | e2:6 a1:6 | d2:12', low: cloudLow.split('|').slice(0, 6).join('|') + '| e2:2! b2:2 e3:2 a2:2 e3:2 .:2 | d2:2! a2:2 d3:2 d2:2! c3:2 .:2', timp: 'd3:4! .:4 a2:2 a2:2 | d3:4 .:8 | g2:4! .:4 g2:2 b2:2 | d3:4 .:8 | b2:4! .:8 | f#2:4 .:8 | e3:4 .:2 a2:4! .:2 | d3:2! d3:2 d3:2 d3:4! .:2',
        drums: { kick: 'X.....x...x.X...o.x.....', snare: '......x...........x...o.'.repeat(3) + '......x.....X.o.X.x.x.x.', hat: 'o.o.x.o.o.x.', crash: ('X' + '.'.repeat(47)).repeat(2), tom: '..o.......o.' } },
      E: { bars: 8, lead: 'e4:4 g4:2 c5:6! | ~b4:6 g4:4 d4:2 | d4:4 f4:2 bb4:6! | ~a4:6 f4:4 c4:2 | v80 bb3:4 d4:2 g4:6 | f#4:6 a4:4 d5:2 | v70 ~b4:6 g4:4 e4:2 | e4:10 .:2', arp: 'v75 {c5:2 e5:2 g5:2, e5:2 c5:2 .:2 |}*1 b4:2 d5:2 g5:2, d5:2 b4:2 .:2 | bb4:2 d5:2 f5:2, d5:2 bb4:2 .:2 | a4:2 c5:2 f5:2, c5:2 a4:2 .:2 | v55 g4:2 bb4:2 d5:2, bb4:2 g4:2 .:2 | a4:2 d5:2 f#5:2, d5:2 a4:2 .:2 | g4:2 b4:2 e5:2, b4:2 g4:2 .:2 | a4:2 c#5:2 e5:2, c#5:2 a4:2 .:2', chord: 'v80 [g3 c4 e4]:12 | [g3 b3 d4]:12 | [f3 bb3 d4]:12 | [f3 a3 c4]:12 | v60 [g3 bb3 d4]:12 | [f#3 a3 d4]:12 | [g3 b3 d4]:12 | [e3 a3 c#4]:12', bass: 'v80 c2:12 | b1:12 | bb1:12 | a1:12 | v60 g1:12 | f#2:12 | e2:12 | a1:12', low: `v80 ${six('c2', 'g2', 'c3')}${six('b1', 'g2', 'b2')}${six('bb1', 'f2', 'bb2')}${six('a1', 'f2', 'a2')}v60 ${six('g1', 'd2', 'bb2')}${six('f#2', 'd3', 'a2')}.:24`,
        drums: { kick: 'X.....x...x.'.repeat(4) + 'x.....o.....'.repeat(2) + 'o.....................o.', tom: '..o.x.....o.'.repeat(4) + '....o.......'.repeat(2) + '............'.repeat(2), hat: 'o.o.x.o.o.x.'.repeat(5) + '............'.repeat(3), crash: 'x' + '.'.repeat(95), swell: '............'.repeat(6) + 'o...........' + '............' } },
    },
  };

  // ---------------------------------------------------------------- Under the Mountain: the boss
  const drive = (a, b, c, d) => `${a}:2! ${a}:1 ${a}:1 ${b}:2 ${a}:2 .:2 ${a}:2! ${c}:2 ${d}:2 | `;
  const stoneLow = drive('c3', 'eb3', 'f#3', 'g3') + drive('eb3', 'g3', 'c3', 'bb2') + drive('ab2', 'c3', 'eb3', 'g3') + drive('g2', 'b2', 'd3', 'f3') + drive('c3', 'eb3', 'f#3', 'g3') + drive('db3', 'f3', 'ab3', 'f3') + drive('f2', 'ab2', 'c3', 'f3') + drive('g2', 'b2', 'd3', 'b2');
  const stoneBass = 'c2:12 g1:4 | eb2:12 bb1:4 | ab1:12 c2:4 | g1:12 b1:4 | c2:12 g1:4 | db2:12 ab1:4 | f2:12 c2:4 | g1:16';
  const stoneTune = 'c4:3! g4:3 f#4:2 g4:8 | .:4 eb4:2 f4:2 g4:4 bb4:4 | ~ab4:6! g4:2 eb4:8 | f4:4 d4:4 b3:6 .:2 | c4:3! g4:3 f#4:2 g4:4 c5:4 | ~db5:6! c5:2 ab4:8 | f4:4 ab4:4 c5:4 f5:4! | d5:6 eb5:2 b4:6 .:2';
  const war = { kick: 'X..x..x.x...x... x..x..x.X...x.x.', tom: '..o.x.o...x.o.x. ..o.x.o.o.x.x.x.', snare: '....x.......x... ....x.......x.oo' };
  const mountain = {
    name: 'Under the Mountain', trim: .86, bpm: 148, order: 'I |: A A2 B C D',
    parts: {
      I: { bars: 4, low: 'v80 ' + drive('c3', 'eb3', 'f#3', 'g3').repeat(3) + 'c3:2! .:2 c3:2! .:2 b2:2! .:2 b2:2! .:2', choir: 'v80 [g3 c4]:32 | [ab3 c4]:16 | [g3 b3 d4]:14! .:2', bass: 'v70 c2:48 | g1:14 .:2', timp: 'c3:4! .:28 | c3:4! .:12 | .:4 g2:4 .:2 g2:2 g2:2! g2:2!', drums: { kick: 'X.......................o.....o.X.....o.o.....o.x...x...x.x.x.x.', swell: '................................................X...............', crash: 'X' + '.'.repeat(63) } },
      A: { bars: 8, lead: stoneTune, brass: 'v70 .:16 | .:12 [eb3 g3]:2! .:2 | [ab2 eb3 c4]:12 .:4 | [g2 d3 b3]:12 .:4 | .:16 | [db3 ab3]:12! .:4 | [f3 c4]:12 .:4 | [g2 d3 b3]:6! .:2 [g2 f3 b3]:6! .:2', low: stoneLow, bass: stoneBass, chord: 'v60 [eb3 g3 c4]:16 | [g3 bb3 eb4]:16 | [eb3 ab3 c4]:16 | [f3 g3 b3]:16 | [eb3 g3 c4]:16 | [f3 ab3 db4]:16 | [f3 ab3 c4]:16 | [f3 g3 b3]:16',
        drums: { kick: war.kick, tom: war.tom, crash: 'X' + '.'.repeat(127) } },
      A2: { bars: 8, lead: stoneTune.replace('.:4 eb4:2 f4:2 g4:4 bb4:4', '.:2 g4:2 bb4:4 ~eb5:4! d5:4'), violins: 'v95 .:16 | .:8 g5:4 bb5:4 | ~ab5:6 g5:2 eb5:8 | f5:4 d5:4 b4:8 | c5:3 g5:3 f#5:2 g5:4 c6:4 | ~db6:6! c6:2 ab5:8 | f5:4 ab5:4 c6:4 ab5:4 | g5:6 ab5:2 d5:6 .:2', brass: '[c3 g3 eb4]:3! .:5 [c3 g3 eb4]:2 .:6 | [eb3 g3 bb3]:3! .:9 [eb3 g3 bb3]:2! .:2 | [ab2 eb3 c4]:3! .:5 [ab2 eb3 c4]:6 .:2 | [g2 d3 b3]:3! .:5 [g2 f3 b3]:6 .:2 | [c3 g3 eb4]:3! .:5 [c3 g3 eb4]:2 .:6 | [db3 ab3 f4]:3! .:5 [db3 ab3 f4]:6 .:2 | [f3 c4]:8! [f3 ab3 c4]:8! | [g2 d3 b3]:6! .:2 [g2 f3 b3]:6! .:2',
        low: stoneLow, bass: stoneBass, timp: 'c3:4! .:8 c3:2 c3:2 | eb3:4 .:12 | ab2:4! .:12 | g2:4! .:8 g2:2 g2:2 | c3:4! .:12 | db3:4! .:12 | f2:4! .:8 c3:2 c3:2 | g2:2! g2:2 .:2 g2:2 g2:2! g2:2 g2:2! g2:2!', drums: { ...war, crash: ('X' + '.'.repeat(63)).repeat(2) } },
      B: { bars: 8, violins: 'g5:16 | ab5:8! f5:8 | ~f5:12 db5:4 | c5:8 a4:8 | c5:4 eb5:4 g5:8! | ~bb5:12! g5:4 | ab5:8 f5:4 d5:4 | d5:4 g5:4 b4:8', choir: '[g3 c4 eb4]:16 | [ab3 d4 f4]:16 | [bb3 db4 f4]:16 | [a3 c4 f4]:16 | [ab3 c4 eb4]:16 | [bb3 eb4 g4]:16 | [ab3 d4 f4]:16 | [g3 b3 d4]:16', brass: 'v80 [c3 g3]:14! .:2 | [b2 ab3]:14 .:2 | [bb2 f3]:14 .:2 | [a2 f3]:14 .:2 | [ab2 eb3]:14 .:2 | [g2 eb3]:14 .:2 | [f3 ab3]:14 .:2 | [g2 d3 g3]:14! .:2', bass: 'c2:16 | b1:16 | bb1:16 | a1:16 | ab1:16 | g1:16 | f2:16 | g1:16',
        low: 'v70 .:8 c3:2 c3:1 c3:1 eb3:2 c3:2 | .:8 b2:2 b2:1 b2:1 d3:2 f3:2 | .:8 bb2:2 bb2:1 bb2:1 db3:2 f3:2 | .:8 a2:2 a2:1 a2:1 c3:2 f3:2 | .:8 ab2:2 ab2:1 ab2:1 c3:2 eb3:2 | .:8 g2:2 g2:1 g2:1 bb2:2 eb3:2 | .:8 f2:2 f2:1 f2:1 ab2:2 d3:2 | g2:2! g2:2 g2:2! g2:2 g2:2! g2:2 g2:2! b2:2', drums: { kick: 'X.........x.x... '.repeat(7) + 'x...x...x.x.x.x.', snare: '........X....... '.repeat(7) + '........X.o.X.xx', crash: ('X' + '.'.repeat(63)).repeat(2), swell: '................'.repeat(7) + 'x...............' } },
      C: { bars: 8, low: 'v90 ' + drive('c3', 'eb3', 'f#3', 'g3') + drive('c3', 'eb3', 'bb2', 'b2') + drive('c3', 'eb3', 'f#3', 'g3') + drive('c3', 'f3', 'eb3', 'db3') + drive('f2', 'ab2', 'b2', 'c3') + drive('f2', 'ab2', 'eb3', 'c3') + drive('g2', 'bb2', 'c#3', 'd3') + 'g2:2! .:2 g2:2! .:2 ab2:2! .:2 b2:2! .:2', bass: 'v80 c2:2! .:62 | f2:2! .:30 | g1:2! .:14 | g1:2! .:2 g1:2! .:2 ab1:2! .:2 b1:2! .:2', brass: '.:16 | .:6 [c3 f#3 c4]:2! .:8 | .:16 | .:4 [db3 ab3]:4! [c3 g3]:6! .:2 | .:16 | .:6 [f3 b3 f4]:2! .:8 | .:4 [ab3 d4]:4! [g3 db4]:6! .:2 | [g2 d3 g3]:2! .:2 [g2 d3 g3]:2! .:2 [ab2 eb3 ab3]:2! .:2 [b2 f3 b3]:2! .:2',
        violins: 'v75 .:32 | .:8 g5:8 | ~ab5:8 g5:6 .:2 | .:16 | .:8 c6:6 .:2 | ~d6:8 db6:6 .:2 | .:16', drums: { kick: 'x..x..x.x....... '.repeat(6) + 'x..x..x.x....... X...X...X...X...', tom: 'o.oxo.oxo.oxoxx. '.repeat(7) + 'x.x.x.x.x.x.xxxx', hat: 'o.x.o.x.o.x.o.x. '.repeat(7) + '................', snare: '................ '.repeat(7) + '....X...X.oox.xx' } },
      D: { bars: 8, violins: 'c5:3! eb5:3 ab5:2 ~g5:8 | f5:3! bb5:3 d5:2 f5:8 | ~g5:6! eb5:2 bb4:8 | c5:4 eb5:4 g5:8! | ab5:3! g5:3 ab5:2 ~c6:8! | ~bb5:3 ab5:3 bb5:2 f5:8 | ~g5:6 f5:2 d5:4 b4:4 | c5:12 .:4', lead: 'v90 eb4:8 c4:8 | d4:8 f4:8 | eb4:8 g4:8 | g4:8 eb4:8 | c4:4 eb4:4 ab4:8! | ~bb4:8 f4:8 | ~g4:8! d4:8 | c4:3! g4:3 f#4:2 g4:6 .:2', chord: '[eb3 ab3 c4]:16 | [f3 bb3 d4]:16 | [g3 bb3 eb4]:16 | [eb3 g3 c4]:16 | [eb3 ab3 c4]:16 | [f3 bb3 d4]:16 | [g3 b3 d4]:16 | [eb3 g3 c4]:16', choir: 'v90 [c4 eb4 ab4]:16 | [d4 f4 bb4]:16 | [bb3 eb4 g4]:16 | [c4 eb4 g4]:16 | [c4 eb4 ab4]:16 | [d4 f4 bb4]:16 | [b3 d4 g4]:16 | [c4 eb4 g4]:14! .:2',
        brass: 'v80 [ab2 eb3 c4]:14! .:2 | [bb2 f3 d4]:14 .:2 | [g2 eb3 bb3]:14 .:2 | [c3 g3 eb4]:14 .:2 | [ab2 eb3 c4]:14! .:2 | [bb2 f3 d4]:14 .:2 | [b2 g3 d4]:14! .:2 | [c3 g3]:3! [c3 g3]:3! .:10', bass: 'ab1:16 | bb1:16 | g1:16 | c2:16 | ab1:16 | bb1:16 | b1:16 | c2:16', low: `${drive('ab2', 'c3', 'eb3', 'c3')}${drive('bb2', 'd3', 'f3', 'd3')}${drive('g2', 'bb2', 'eb3', 'bb2')}${drive('c3', 'eb3', 'g3', 'eb3')}${drive('ab2', 'c3', 'eb3', 'c3')}${drive('bb2', 'd3', 'f3', 'd3')}${drive('b2', 'd3', 'g3', 'f3')}${drive('c3', 'eb3', 'g3', 'g2')}`,
        timp: 'ab2:4! .:12 | bb2:4! .:12 | g2:4! .:12 | c3:4! .:8 c3:2 c3:2 | ab2:4! .:12 | bb2:4! .:12 | b2:4! .:4 b2:4! .:2 b2:2 | c3:3! c3:3! .:2 g2:2 g2:2 c3:4!', drums: { kick: 'X.....x.x...x... X..x..x.x.....x. '.repeat(4), snare: '....X.......X... ....X.......X.oo '.repeat(4), hat: 'x.x.x.x.x.x.x.x.', tom: '..o...o...o...o.', crash: ('X' + '.'.repeat(31)).repeat(4) } },
    },
  };

  const clear = { name: 'Summit', trim: .74, bpm: 116, once: true, order: 'A', parts: { A: { bars: 2.5, lead: 'd4:1 d4:1 f4:2! bb4:4 ~a4:2 g4:2 e4:2 g4:2 | ~a4:2! f#4:1 a4:1 d5:20!', violins: '.:2 d5:2! f5:4 ~e5:4 c5:2 e5:2 | f#5:2! d5:1 f#5:1 a5:20!', brass: '.:2 [bb2 f3 d4]:6! [c3 g3 e4]:7! .:1 | [d3 a3 f#4]:3! .:1 [d3 a3 d4]:20!', chord: '.:2 [f3 bb3 d4]:6 [g3 c4 e4]:8 | [f#3 a3 d4]:24!', choir: '.:16 | .:4 [d4 f#4 a4]:20!', bass: '.:2 bb1:6! c2:8! | d2:24!', timp: '.:2 bb2:4! .:2 c3:4! .:2 a2:2! | d3:2! .:2 d3:2! .:18', drums: { kick: '..x.....x.....x.X...X...................', snare: '..x...x.x.x.xxxxX...X...................', crash: '..x.............X...X...................', swell: '........X...............................' } } } };
  const dead = { name: 'Cold Ground', bpm: 84, once: true, order: 'A', parts: { A: { bars: 1.75, violins: 'd5:3! c5:1 bb4:4 ~a4:2 g4:2 e4:4 | ~f4:4 e4:8', piano: '.:18 d4:2 a4:4 e5:4', chord: 'v90 [f3 bb3 d4]:8! [g3 bb3 d4]:8 | [f3 a3 d4]:4, [e3 a3 d4]:8,', bass: 'bb1:8! g1:8 | a1:12,', timp: 'bb2:4! .:20 a2:4,', drums: { kick: 'X.......o.......o...........', crash: 'x...........................' } } } };

  inst.arp2 = (v, t, dur, m, vel, q) => { inst.piano(v, t, dur + .5, m, vel, q); };  // the pianist's left hand

  Sound.band(6, {
    trim: 1, loose: .008, banks: ['C_strings', 'C_horn', 'C_choir', 'C_brass', 'C_piano', 'C_timp', 'C_big', 'C_kit', 'C_cym'],
    bus(K, input, out, own) { input.connect(out); hallIn = hall(K.R.ctx, own, 2.8, .45, out); },
    mix: {
      lead: { vol: 1, pan: -.12 }, violins: { vol: 1.15, pan: -.35 }, piano: { vol: .9, pan: .08 }, arp2: { vol: .8, pan: -.12 }, chord: { vol: .8, pan: .22 }, choir: { vol: .8, pan: 0 }, brass: { vol: 0.95, pan: .3 }, arp: { vol: 0.85, pan: -.45 }, low: { vol: 1.1, pan: .3 }, bass: { vol: .8, pan: .1 },
      kick: { vol: .8 }, snare: { vol: 1, pan: .08 }, hat: { vol: 1.9, pan: -.3 }, crash: { vol: .7, pan: .25 }, timp: { vol: 0.72, pan: -.2 }, tom: { vol: 1.1, pan: .15 }, swell: { vol: .7, pan: -.25 },
    },
    inst,
    songs: { garage: firstLight, level: [longRoad, clouds], boss: mountain, clear, dead },
  });
}
