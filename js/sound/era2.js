// 16-bit, 1991: a console with eight sample voices and one short echo. Slap bass, brass, electric piano, distorted guitar.
{
  const { mtof, rand, env, hit, sweep, vibrato } = Sound.K;

  // Song helpers. on('g1', '0:3 12:1 [0 4 7]:2') writes numbers as semitones above the root. put('% .:2 %', chord) fills in a chord.
  const NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
  const num = s => { const m = /^([a-g])([#b]?)(\d)$/.exec(s); return { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; };
  const on = (root, tpl) => tpl.replace(/(^|[\s[~])(-?\d+)(?=[\s:\]!,]|$)/g, (_, a, n) => { const k = num(root) + +n; return a + NAMES[k % 12] + (Math.floor(k / 12) - 1); });
  const put = (tpl, ...chords) => chords.map(c => tpl.replace(/%/g, '[' + c + ']')).join(' | ');
  const x = (s, n) => Array(n).fill(s).join(' ');

  // ---------------------------------------------------------------- instruments

  // A recorded note that can slide in from the note before and sways after a moment, like a held guitar string.
  const held = (bank, vol, sway, delay, rel) => (v, t, dur, m, vel, q) => {
    const n = v.play(bank, m, t, dur, vol * vel, { a: .004, r: rel });
    if (!n) return;
    if (q.from !== null) { n.detune.setValueAtTime((q.from - m) * 100, t); n.detune.linearRampToValueAtTime(0, t + Math.min(.09, dur / 2)); }
    if (sway && dur > delay + .12) vibrato(v, n, t, t + dur + rel, 5.8, sway, delay);
  };
  // One looped cycle of a plucked string, the cheapest sample there is.
  let cycle = null, home = null;
  const tone = () => {
    const R = Sound.K.R;
    if (home !== R) { home = R; cycle = R.wave(p => .62 * Math.sin(6.283 * p) + .3 * Math.sin(12.566 * p + .4) + .14 * Math.sin(25.13 * p) + .06 * Math.sin(37.7 * p + 1)); }
    return cycle;
  };
  const pluck = (v, t, dur, m, vel, vol, d) => {
    const g = v.gain(0, v.out), end = hit(g.gain, t, vol * vel, d, .003);
    v.osc(tone(), mtof(m), t, end, g);
  };

  const inst = {
    lead: held('B_lead', .5, 26, .16, .07),
    twin: held('B_lead', .5, 22, .18, .07),            // second guitar, under the first
    horn: held('B_brass', .85, 14, .22, .09),
    bass(v, t, dur, m, vel) { v.play('B_slap', m, t, Math.max(.07, dur * .92), .95 * vel, { r: .035 }); },
    chord(v, t, dur, m, vel) { v.play('B_dx', m, t, dur, .46 * vel, { r: .12 }); },
    keys(v, t, dur, m, vel) { v.play('B_dx', m, t, dur, .62 * vel, { r: .16 }); },
    brass(v, t, dur, m, vel) { v.play('B_brass', m, t, Math.max(.09, dur * .85), .75 * vel, { r: .05, a: .006 }); },
    strings(v, t, dur, m, vel) { v.play('B_strings', m, t, dur, .55 * vel, { a: dur < .3 ? .02 : .07, r: dur < .3 ? .07 : .16 }); },
    arp(v, t, dur, m, vel) { pluck(v, t, dur, m, vel, .3, .24); },
    // A soft whistle made from the same looped cycle.
    flute(v, t, dur, m, vel, q) {
      const g = v.gain(0, v.out), end = env(g.gain, t, .34 * vel, .02, .12, .75, dur * .94, .09), o = v.osc(tone(), mtof(m), t, end, g);
      if (q.from !== null) sweep(o.frequency, t, mtof(q.from), mtof(m), .06);
      if (dur > .3) vibrato(v, o, t, end, 5.4, 20, .14);
    },
    mute(v, t, dur, m, vel) { v.play('B_mute', m, t, .12, 1.1 * vel, { r: .06 }); },
    kick(v, t, dur, m, vel) {
      v.play('B_drums', 'kick', t, .16, .85 * vel, { r: .05, rate: 1.35 });
      const g = v.gain(0, v.out), o = v.osc('sine', 150, t, hit(g.gain, t, .8 * vel, .19), g);
      sweep(o.frequency, t, 170, 52, .07);
    },
    snare(v, t, dur, m, vel) {
      if (vel < .5) { v.play('B_drums', 'ghost', t, .07, .75 * vel, { r: .03, rate: 1.15 }); return; }
      v.play('B_drums', 'snare', t, .12, .8 * vel, { r: .04, rate: 1.18 });
      const g = v.gain(0, v.out), f = v.filter('bandpass', 2600, .5, g);   // the room, cut off short
      g.gain.setValueAtTime(.42 * vel, t); g.gain.linearRampToValueAtTime(.2 * vel, t + .12); g.gain.linearRampToValueAtTime(0, t + .145);
      v.noise(Sound.K.R.white, t, t + .15, f, .8);
    },
    hat(v, t, dur, m, vel) { v.play('B_drums', vel > .8 ? 'hat' : 'hat2', t, .06, 1.05 * vel, { r: .03 }); },
    open(v, t, dur, m, vel) { v.play('B_drums', 'open', t, .16, .9 * vel, { r: .06 }); },
    ride(v, t, dur, m, vel) { v.play('B_cym', 'bell', t, .14, .9 * vel, { r: .1 }); },
    crash(v, t, dur, m, vel) { v.play('B_cym', 'crash', t, 1.1, 1.1 * vel, { r: .6 }); },
    tom(v, t, dur, m, vel, q) { const k = q.beat % 4 < 2; v.play('B_drums', k ? 'tomh' : 'toml', t, .3, .9 * vel, { r: .1, rate: k ? 1.25 : 1.05 }); },
    conga(v, t, dur, m, vel) { v.play('B_drums', vel > .8 ? 'conga' : 'congal', t, .2, .8 * vel, { r: .06 }); },
    bell(v, t, dur, m, vel) { v.play('B_drums', 'bell', t, .09, .6 * vel, { r: .04 }); },
    side(v, t, dur, m, vel) { v.play('B_drums', 'side', t, .08, .9 * vel, { r: .04, rate: 1.2 }); },
    shake(v, t, dur, m, vel) { v.play('B_drums', 'shake', t, .08, .7 * vel, { r: .03 }); },
  };

  // ---------------------------------------------------------------- level 1

  const G7 = 'f#3 b3 d4', A6 = 'f#3 a3 c#4', Fm = 'e3 a3 c#4', B9 = 'd#3 a3 c4', Em = 'd3 g3 b3', Gm = 'e3 g3 bb3', DF = 'd3 f#3 a3', Fd = 'd3 g#3 b3', A9 = 'c#3 g3 b3', D9 = 'e3 f#3 a3';
  const comp = '.:2 %:3 .:1 %:2, .:3 %:2 .:3', two = (a, b) => put('.:2 %:3 .:1 %:1, .:1', a) + ' ' + put('.:1 %:3 .:2 %:1, .:1', b);
  const theme = put(comp, G7, A6) + ' | ' + two(Fm, B9) + ' | ' + put(comp, Em, Gm) + ' | ' + two(DF, Fd) + ' | ' + two(Em, A9) + ' | ' + put(comp, D9);
  const slap = '0:3 .:1 0:1 .:1 12:1! .:1 0:2 7:1 .:1', half = '0:3 .:1 0:1 .:1 12:1! .:1';
  const themeBass = [on('g1', slap + ' 9:2 12:2'), on('a1', slap + ' 7:2 -2:2'), on('f#1', half) + ' ' + on('b1', half), on('e1', slap + ' 10:2 12:2'), on('g1', slap + ' 3:2 2:2'),
    on('f#1', half) + ' ' + on('f1', half), on('e1', half) + ' ' + on('a1', half), on('d2', '0:3 .:1 0:1 .:1 12:1! .:1 -5:2 -3:2 -1:2 0:2')].join(' | ');

  const level0 = {
    name: 'Open Sky Express', bpm: 138, swing: [2, .55], order: 'I |: A A2 B C A2+2 T',
    parts: {
      I: { bars: 4,
        lead: '.:16 | .:16 | .:16 | .:12 a4:2 d5:2',
        brass: put('%:2! .:4 %:2 .:8', 'c4 e4 a4') + ' | .:16 | ' + put('%:2! .:4 %:2 .:8', 'c4 f#4 a4') + ' | ' + put('%:3 .:1 %:2 .:10', 'd4 g4 b4'),
        bass: x(on('d2', '0:3 .:1 0:1 .:1 12:1! .:3 0:1 10:1! 12:1 .:1 7:1 10:1') + ' | ' + on('c2', '0:3 .:1 0:1 .:1 12:1! .:1 2:2 -5:2 -3:1 -2:1 0:2'), 2),
        mute: x('.:4 l1 d3 . d3, d3, . . f3 d3, . . c3 d3,', 4),
        drums: { crash: 'x' + '.'.repeat(63), kick: '................X..x..x...x.....X..x..x...x...x.X..x..x.........', snare: '....x.......x.......X..-.-..X.......X..-.-..X.-.....X..-xxXxXXXX', hat: 'x.o.x.o.x.o.x.oo' } },
      A: { bars: 8,
        lead: `f#5:3 e5:3 d5:2 b4:5 .:1 d5:2 | e5:3 d5:3 c#5:2 a4:5 .:3 | .:2 a4:2 c#5:2 e5:2 d#5:3 f#5:3 a5:2 | g5:6! f#5:1 g5:1 f#5:2 e5:2 d5:2 b4:2 |
          e5:3 d5:3 bb4:2 g4:4 bb4:2 d5:2 | f#5:5 .:1 e5:2 d5:3 b4:3 d5:2 | e5:3 g5:3 b5:2! a5:4 g5:2 e5:2 | f#5:3 e5:3 d5:6 a4:2 d5:2`,
        chord: theme, bass: themeBass,
        brass: '.:16 | .:16 | .:16 | .:16 | .:16 | .:16 | .:16 | .:8 [d4 g4]:1! .:3 [e4 a4]:1! .:3',
        drums: { crash: 'x' + '.'.repeat(127), kick: 'X..x..o...x.....X..x..x...x...o.X..x..o...x.....X..x..x...x..x..', snare: '....X..-.-..X.......X..-.-..X.-.....X..-.-..X.......X..-.-..X.oo', hat: 'x.o.x.o.x.o.x...', open: '..............o.' } },
      A2: { bars: 8,
        lead: `f#5:3 e5:3 d5:2 b4:3 d5:1 f#5:2 a5:2 | g5:3 f#5:3 e5:2 c#5:5 .:3 | .:2 c#5:2 e5:2 a5:2 b5:3 a5:3 f#5:2 | g5:4 b5:6! a5:2 g5:2 f#5:2 |
          g5:3 e5:3 d5:2 bb4:4 d5:2 e5:2 | f#5:3 a5:3 ~d6:6! a5:2 f#5:2 | e5:3 f#5:3 g5:2 a5:4 b5:2 a5:2 | d5:10 .:6`,
        twin: `d5:3 c#5:3 b4:2 g4:3 b4:1 d5:2 f#5:2 | e5:3 d5:3 c#5:2 a4:5 .:3 | .:16 | .:4 g5:6 f#5:2 e5:2 d5:2 | e5:3 bb4:3 bb4:2 g4:4 bb4:2 bb4:2 | d5:3 f#5:3 a5:6 f#5:2 d#5:2 | .:16 | a4:10 .:6`,
        chord: put(comp, G7, A6) + ' | ' + two(Fm, B9) + ' | ' + put(comp, Em, Gm) + ' | ' + two(DF, 'd#3 g3 a3') + ' | ' + two(Em, A9) + ' | ' + put('.:2 %:3 .:3 %:3 .:5', D9),
        bass: [on('g1', slap + ' 9:2 12:2'), on('a1', slap + ' 7:2 -2:2'), on('f#1', half) + ' ' + on('b1', half), on('e1', slap + ' 10:2 12:2'), on('g1', slap + ' 3:2 2:2'), on('f#1', half) + ' ' + on('b1', half), on('e1', half) + ' ' + on('a1', half), 'd2:3 .:1 d2:1 .:1 d3:1! .:1 c2:2 .:2 b1:1 .:1 c2:2'].join(' | '),
        gain: { twin: .55 },
        drums: { crash: 'x' + '.'.repeat(63) + 'o' + '.'.repeat(63), kick: ('X..x..x...x...o.X..x..x...x..x..'.repeat(4)).slice(0, 112) + 'X..x..x.........', snare: '....X..-.-..X.-.....X..-.-..X..-'.repeat(3) + '....X..-.-..X.-.' + '....X..xX.xxXxXX', hat: 'x.o.x.o.x.o.x...', open: '..............x.' } },
      B: { bars: 8,
        horn: `d5:6 c5:2 a4:4 f4:4 | g4:4 c5:4 e5:6 .:2 | e5:4 g5:2 e5:4 c5:2 a4:4 | d5:3 e5:3 f5:6 .:4 | f5:4 d5:2 bb4:6 a4:2 bb4:2 | d5:4 e5:2 c5:6 .:2 c5:2 | a4:3 c5:3 e5:4 g5:6! | e5:4 d5:4 c#5:7 .:1`,
        lead: '.:16 | .:12 g5:1 e5:1 d5:1 c5:1 | .:16 | .:10 a5:1 g5:1 f5:1 d5:1 c5:1 a4:1 | .:16 | .:16 | .:16 | .:8 e5:1 g5:1 bb5:1 a5:1 g5:1 e5:1 c#5:1 a4:1',
        strings: '[f3 a3 d4]:16 | [e3 g3 c4]:16 | [e3 g3 c4]:16 | [f3 a3 c4]:16 | [f3 bb3 d4]:16 | [e3 bb3 d4]:16 | [e3 a3 c4]:16 | [g3 bb3 d4]:8 [g3 a3 c#4]:8',
        bass: 'bb1:6 .:2 bb1:2 f2:4 a2:2 | bb1:6 .:2 bb1:2 g2:4 e2:2 | a1:6 .:2 a1:2 e2:4 g2:2 | d2:6 .:2 d2:1 .:1 d3:1! .:1 c3:2 a2:2 | g1:6 .:2 g1:2 d2:4 f2:2 | c2:6 .:2 c2:2 g2:4 bb1:2 | f1:6 .:2 f1:2 c2:4 e2:2 | e1:3 .:1 e2:3 .:1 a1:3 .:1 a1:1 g2:1 e2:1 c#2:1',
        drums: { crash: 'x' + '.'.repeat(127), kick: 'X.........x.....X.........x..o..', snare: '....X.......X...'.repeat(7) + '....X...X.x.xxXX', ride: 'x...o.x.x...o.x.', tom: '.'.repeat(60) + 'x.xx' + '.'.repeat(64) } },
      C: { bars: 8,
        lead: '.:16 | .:16 | .:4 a4:1 c5:1 d5:3 .:1 f5:1 e5:1 d5:1 c5:1 .:2 | b4:2 .:2 d5:3 e5:3 .:6 | .:16 | .:16 | .:4 d5:1 f5:1 g5:3 .:1 a5:2 g5:1 f5:1 g5:2 | ~b5:8! .:4 b4:2 e5:2',
        chord: x('.:3 [f3 a3 e4]:1 .:2 [f3 a3 e4]:2 .:8 | .:3 [f3 b3 e4]:1 .:2 [f3 b3 e4]:2 .:4 [f3 b3 d4]:1, .:3', 3) + ' | .:3 [f3 a3 e4]:1 .:2 [f3 a3 e4]:2 .:8 | [e3 a3 c#4]:6 .:2 [e3 a3 c#4]:2 .:6',
        brass: '.:16 | .:16 | .:16 | .:16 | [a4 c5 e5]:1! .:2 [a4 c5 e5]:3 .:10 | [b4 d5 e5]:1! .:2 [b4 d5 e5]:3 .:4 [a4 b4 e5]:2 .:4 | .:16 | .:8 [e4 a4 b4]:2 .:6',
        bass: x('d2:2 .:1 d2:1 .:1 d3:1! .:1 c3:1 .:1 a2:1 c3:1! d2:1, .:1 f2:1 g2:1 a2:1 | g1:2 .:1 g1:1 .:1 g2:1! .:1 f2:1 .:1 d2:1 f2:1! g1:1, .:1 b1:1 c2:1 c#2:1', 3) + ' | d2:2 .:1 d2:1 .:1 d3:1! .:1 c3:1 .:1 a2:1 c3:1! d2:1, .:1 f2:1 g2:1 a2:1 | b1:6 .:2 b1:1 .:1 b2:2! f#2:2 b1:2',
        mute: x('l1 d3! . . d3, . d3 . c3 . d3, d3! . . a2 c3 .', 7) + ' .:16',
        drums: { conga: '..x..o..x.x.o...'.repeat(7) + '................', kick: 'X..x......x..x..'.repeat(4) + 'X..x..x...x..x..'.repeat(3) + 'X.........x...x.', snare: '....X..-.-..X..-'.repeat(7) + '....X...xxxxXXXX', hat: '................................x.o.x.o.x.o.x.oox.o.x.o.x.o.x.oox.o.x.o.x.o.x.oox.o.x.o.x.o.x.oox.o.x.o.x.o.x.oo................' } },
      T: { bars: 4,
        horn: 'g4:3 c5:3 e5:8 .:2 | f#5:3 d5:3 b4:8 .:2 | f4:3 bb4:3 d5:6 c5:2 bb4:2 | a4:6 b4:4 .:6',
        lead: '.:8 g5:2 a5:2 b5:2 g5:2 | .:16 | .:8 a5:2 g5:2 f5:2 d5:2 | .:12 a4:2 d5:2',
        strings: '[e3 g3 c4]:16 | [d3 f#3 b3]:16 | [d3 f3 bb3]:16 | [d3 g3 b3]:8 [c#3 g3 b3]:8',
        bass: on('c2', slap + ' 7:2 4:2') + ' | ' + on('b1', slap + ' 3:2 7:2') + ' | ' + on('bb1', slap + ' 7:2 4:2') + ' | a1:3 .:1 a1:3 .:1 a1:1 .:1 a2:1 .:1 g2:1 e2:1 c#2:2',
        drums: { crash: 'x' + '.'.repeat(63), kick: 'X..x..x...x.....X..x..x...x...o.X..x..x...x.....X...X.....X.....', snare: '....X..-.-..X.......X..-.-..X.-.....X..-.-..X.......X...X.xxXXXX', ride: 'x.o.x.o.x.o.x.o.', tom: '.'.repeat(56) + '..xx....' } },
    },
  };

  // ---------------------------------------------------------------- level 2

  const FEST = '%:2 .:1 %:1 .:2 %:2 .:2 %:1, .:1 %:2 .:2';
  const cF = 'ab3 c4 eb4', cBb = 'ab3 db4 f4', cEb = 'g3 db4 f4', cAb = 'g3 c4 eb4', cDb = 'f3 ab3 c4', cG = 'f3 bb3 db4', cC = 'e3 bb3 db4';
  const samba = (root, fifth, to) => on(root, `0:3 ${fifth}:1, ${fifth}:3 0:1, 0:3 ${fifth}:1, ${fifth}:2 ${to}:2`);
  const festBass = [samba('f1', 7, 7), samba('f1', 7, 3), samba('bb1', 7, 3), samba('eb2', -5, 0), samba('ab1', 7, 4), samba('db2', -5, -5), samba('g1', 6, 3), samba('c2', -5, 4)].join(' | ');
  const SAMBA = { kick: 'x..ox..ox..ox..o', snare: 'x.-x-.x.-x.-x-.x', shake: 'x-o-x-o-x-o-x-o-', bell: 'x.x..x.xx.x..x.x' };
  const festA2 = `f5:3 g5:1 ab5:4 .:2 g5:2 f5:2 c5:2 | g5:3 f5:3 c5:4 .:2 c5:2 f5:2 | ab5:3 f5:3 db5:4 .:2 f5:2 ab5:2 | bb5:3 ab5:3 g5:4 .:2 db5:2 eb5:2 |
    c6:6! bb5:2 ab5:4 g5:2 eb5:2 | f5:3 ab5:3 c6:4 .:2 ab5:2 f5:2 | g5:3 f5:3 db5:2 bb4:4 db5:2 f5:2 | e5:3 g5:3 bb5:4 .:6`;

  const level1 = {
    name: 'Canyon Festival', bpm: 132, swing: [2, .54], order: 'I |: A B A2 C D A2+2 T',
    parts: {
      I: { bars: 4,
        brass: '.:16 | .:16 | [ab4 c5 eb5]:2! .:1 [ab4 c5 eb5]:3 .:10 | [g4 bb4 e5]:2! .:1 [g4 bb4 e5]:3 .:2 [bb4 db5 e5]:2 .:6',
        lead: '.:16 | .:16 | .:16 | .:12 c5:2 eb5:2',
        bass: '.:16 | .:16 | ' + samba('f1', 7, 7) + ' | ' + samba('c2', -5, 4),
        drums: { crash: 'x' + '.'.repeat(63), conga: '..o.x.oo..o.x.xx', shake: 'x-o-x-o-x-o-x-o-', bell: 'x.x..x.xx.x..x.x', kick: '................x.......x.......x..ox..ox..ox..ox..ox..ox...x.x.', snare: '.'.repeat(48) + 'x.-x-.x.xx.xXxXX' } },
      A: { bars: 8,
        lead: `f5:3 c5:3 ab4:4 .:2 bb4:2 c5:2 | g5:3 f5:3 c5:6 .:2 f5:2 | db5:2 .:1 f5:3 ab5:4 g5:2 f5:2 db5:2 | g5:3 f5:3 eb5:4 .:2 bb4:2 db5:2 |
          c5:3 eb5:3 g5:4 ab5:2! g5:2 eb5:2 | f5:3 eb5:3 c5:4 .:2 ab4:2 c5:2 | bb4:2 .:1 db5:3 f5:4 eb5:2 db5:2 bb4:2 | c5:3 e5:3 g5:2 db5:2 c5:4 .:2`,
        chord: put(FEST, cF, cF, cBb, cEb, cAb, cDb, cG, cC), bass: festBass,
        drums: { ...SAMBA, crash: 'x' + '.'.repeat(127) } },
      B: { bars: 8,
        horn: `f5:6 eb5:2 c5:6 .:2 | db5:3 eb5:3 g5:8 .:2 | g5:4 f5:2 eb5:6 c5:2 eb5:2 | f5:3 g5:3 ab5:8! .:2 | ab5:4 f5:2 db5:6 c5:2 db5:2 | eb5:4 ab5:4 g5:6 .:2 | c5:3 eb5:3 g5:4 bb5:4! ab5:2 | g5:6 e5:4 c5:4 .:2`,
        lead: '.:16 | .:16 | .:16 | .:12 c5:1 eb5:1 f5:1 g5:1 | .:16 | .:16 | .:16 | .:12 g4:1 bb4:1 c5:1 eb5:1',
        strings: '[f3 ab3 c4]:16 | [g3 bb3 db4]:16 | [g3 bb3 eb4]:16 | [ab3 c4 eb4]:16 | [f3 ab3 db4]:16 | [ab3 db4 eb4]:8 [g3 db4 eb4]:8 | [g3 c4 eb4]:16 | [g3 bb3 e4]:16',
        bass: [samba('db2', -5, 0), samba('eb2', -5, -3), samba('c2', 7, 3), samba('f1', 7, 3), samba('bb1', 7, 3), samba('eb2', -5, 0), samba('ab1', 7, 4), samba('c2', -5, 4)].join(' | '),
        drums: { crash: 'x' + '.'.repeat(127), kick: 'x..ox..ox..ox..o', snare: '....x.-....-x..-'.repeat(7) + '....x.-.x.xxXxXX', ride: 'x.o.x.o.x.o.x.o.' } },
      A2: { bars: 8, lead: festA2,
        brass: `[c4 eb4 ab4]:2! .:14 | .:10 [c4 eb4 g4]:2 .:4 | [db4 f4 ab4]:2! .:14 | .:10 [db4 f4 g4]:2 .:4 | [c4 eb4 g4]:2! .:14 | .:10 [c4 f4 ab4]:2 .:4 | [bb3 db4 f4]:2! .:14 | .:10 [bb3 e4 g4]:2! .:1 [bb3 e4 g4]:3`,
        mute: x('l1 f3! . c3 f3, . c3 f3 . f3! . c3 f3, . c3 f3 .', 2) + ' ' + x('l1 f3! . db3 f3, . db3 f3 . f3! . db3 f3, . db3 f3 .', 1) + ' l1 eb3! . bb2 eb3, . bb2 eb3 . eb3! . bb2 eb3, . bb2 eb3 . ' + x('l1 eb3! . c3 eb3, . c3 eb3 . eb3! . c3 eb3, . c3 eb3 .', 1) + ' l1 f3! . c3 f3, . c3 f3 . f3! . c3 f3, . c3 f3 . l1 f3! . db3 f3, . db3 f3 . f3! . db3 f3, . db3 f3 . l1 e3! . c3 e3, . c3 e3 . e3! . c3 e3, . c3 e3 .',
        bass: festBass, drums: { ...SAMBA, crash: 'x' + '.'.repeat(63) + 'o' + '.'.repeat(63), snare: 'x.-x-.x.-x.-x-.x'.repeat(7) + 'x.-x-.x.xx.xXxXX' } },
      C: { bars: 8,
        keys: x('l1 f5 . c5 eb5 . c5 . ab4 c5 . eb5 . f5 . eb5, c5 | l1 d5 . bb4 d5 . f5 . d5 ab5 . f5 . d5 . bb4, c5', 3) + ' | l1 f5 . c5 eb5 . c5 . ab4 c5 . eb5 . f5 . eb5, c5 | .:16',
        lead: '.:16 | .:16 | .:16 | .:16 | f4:2 .:1 ab4:1 bb4:2 b4:1 c5:3 .:6 | .:4 d5:2 c5:1 bb4:1 ab4:2 bb4:4 .:2 | f5:2 .:1 ab5:1 bb5:2 b5:1 c6:5! .:4 | bb5:2 g5:2 e5:2 c5:2 db5:2 c5:2 bb4:2 g4:2',
        brass: '.:16 | .:16 | .:16 | .:12 [ab4 d5 f5]:2 .:2 | .:16 | .:16 | .:16 | [g4 bb4 e5]:2! .:14',
        bass: x('f1:3 .:3 c2:2 eb2:2 .:2 f2:2 c2:2 | bb1:3 .:3 f2:2 ab2:2 .:2 f2:2 d2:2', 3) + ' | f1:3 .:3 c2:2 eb2:2 .:2 f2:2 eb2:2 | c2:2 .:14',
        drums: { conga: '..o.x.oo..o.x.xx', kick: 'x.......x.......'.repeat(4) + 'x..ox..ox..ox..o'.repeat(3) + 'x...............', shake: 'x-o-x-o-x-o-x-o-', side: '...x..x...x.x...'.repeat(7) + '................', snare: '.'.repeat(112) + '......xx.xxxXXXX' } },
      D: { bars: 8,
        keys: `.:2 c5:1 eb5:1 g5:2 f5:1 eb5:1 c5:2 ab4:2 bb4:1 c5:3 | .:4 eb5:1 f5:1 ab5:2 g5:2 f5:1 eb5:1 c5:4 | db5:1 f5:1 ab5:1 c6:3! bb5:2 ab5:1 f5:1 db5:2 c5:1 db5:3 | .:2 bb5:2 g5:1 f5:1 db5:2 eb5:2 g5:2 bb4:4 |
          c5:2 eb5:1 g5:3 ab5:1 g5:1 eb5:2 c5:2 bb4:1 c5:3 | f5:2 ab5:1 c6:3 .:2 bb5:1 ab5:1 f5:2 eb5:2 c5:2 | db5:2 f5:2 g5:2 bb5:4 ab5:2 g5:1 f5:1 db5:2 | e5:2 g5:2 bb5:2 db6:4! c6:2 .:4`,
        strings: '[ab3 c4 eb4]:32 | [ab3 db4 f4]:16 | [g3 db4 f4]:16 | [g3 c4 eb4]:16 | [f3 ab3 c4]:16 | [f3 bb3 db4]:16 | [e3 bb3 db4]:16', gain: { strings: .7 },
        bass: festBass, drums: { ...SAMBA, crash: 'x' + '.'.repeat(127), snare: 'x.-x-.x.-x.-x-.x'.repeat(7) + 'x.-x-.x.xx.xXxXX' } },
      T: { bars: 4,
        horn: 'g5:3 d5:3 bb4:6 .:4 | f5:3 c5:3 ab4:6 .:4 | f5:3 g5:3 bb5:6 .:4 | .:16',
        lead: '.:8 bb4:2 d5:2 eb5:2 d5:2 | .:8 ab4:2 c5:2 db5:2 c5:2 | .:16 | g5:2 e5:2 db5:2 c5:2 bb4:1 c5:1 db5:1 e5:1 g5:1 bb5:1 .:2',
        strings: '[g3 bb3 d4]:16 | [f3 ab3 c4]:16 | [f3 bb3 c4]:16 | [e3 bb3 c4]:16',
        bass: [samba('eb2', -5, 0), samba('db2', -5, 0), samba('c2', -5, -5)].join(' | ') + ' | c2:3 .:1 c2:3 .:1 c2:2 g1:2 bb1:2 e2:2',
        drums: { ...SAMBA, crash: 'x' + '.'.repeat(63), snare: 'x.-x-.x.-x.-x-.x'.repeat(3) + 'X...X...X.xxXXXX', tom: '.'.repeat(58) + 'x.x...' } },
    },
  };

  // ---------------------------------------------------------------- boss

  const drive = r => on(r, '0:1 .:1 0:1 12:1! .:1 0:1 12:1 0:1'), RIFF = 'l1 e1 . e1 e2! . e1 . g1 . e1 bb1! . a1 . g1 f1 | l1 e1 . e1 e2! . e1 . d2 . e1 f2! . e2 . d2 b1';
  const chop = '%:2! .:1 %:2 .:1 %:2, ', ch2 = (a, b) => put(chop, a) + put(chop, b), DOUBLE = 'x.o.x.o.x.o.x.o.';
  const steel = [ch2('e3 g3 b3', 'e3 g3 b3').replace(/\[e3 g3 b3\]:2, $/, '[f3 a3 c4]:2 '), ch2('e3 g3 a#3', 'e3 g3 a#3'), ch2('e3 g3 b3', 'e3 g3 b3').replace(/\[e3 g3 b3\]:2, $/, '[f3 a3 c4]:2 '), ch2('f3 bb3 d4', 'f3 a3 c4'),
    ch2('e3 a3 c4', 'e3 g#3 d4'), ch2('d3 g3 bb3', 'd3 f#3 a3'), ch2('e3 a3 c4', 'e3 a3 c4'), ch2('d#3 a3 c4', 'd#3 a3 c4')].join(' | ');
  const steelBass = RIFF + ' | ' + RIFF.split('|')[0] + '| ' + drive('bb1') + ' ' + drive('f1') + ' | ' + drive('a1') + ' ' + drive('g#1') + ' | ' + drive('g1') + ' ' + drive('f#1') + ' | ' + drive('f1') + ' ' + drive('f1') + ' | ' + drive('b1') + ' b1:2 a1:2 g1:2 f#1:2';

  const boss = {
    name: 'Iron Furnace', bpm: 160, trim: .92, order: 'I |: A A2 B C I A3 B2',
    parts: {
      I: { bars: 4,
        bass: x(RIFF, 2), brass: '[e4 bb4 e5]:2! .:14 | .:10 [f4 b4 e5]:2! .:4 | [e4 bb4 e5]:2! .:14 | .:6 [f4 a4 c5]:2! .:2 [g4 b4 d5]:2 .:1 [a4 c#5 e5]:3!',
        drums: { crash: 'x' + '.'.repeat(63), kick: 'X.....x...x.....X.....x...x...x.X.....x...x.....X.....x...x...x.', snare: '....X..-....X..-....X..-....X..-....X..-....X..-....X.xx.xXxXXXX', hat: DOUBLE } },
      A: { bars: 8,
        lead: `e5:6 d#5:1 e5:1 g5:4 f5:4 | e5:3 b4:3 a#4:6 .:4 | e5:6 d#5:1 e5:1 g5:4 a5:4 | bb5:3! a5:3 f5:2 c5:4 .:4 | c5:3 e5:3 a5:2 g#5:5 .:1 b5:2 | bb5:3 a5:3 g5:2 f#5:6 .:2 | f5:3 a5:3 c6:6! b5:2 a5:2 | b5:3 a5:3 f#5:2 d#5:4 .:4`,
        strings: steel, bass: steelBass,
        drums: { crash: 'x' + '.'.repeat(127), kick: 'X..xx.x...x..xx.'.repeat(7) + 'X..xx.x.x.x.x.x.', snare: '....X..-....X...'.repeat(7) + '....X...X.xxXXXX', hat: DOUBLE } },
      A2: { bars: 8,
        lead: `e5:4 g5:2 f#5:1 g5:1 b5:4 c6:4 | bb5:3 a5:3 g5:2 e5:4 .:4 | e5:4 g5:2 f#5:1 g5:1 b5:4 a5:4 | d6:3! bb5:3 a5:2 f5:4 .:4 | c5:3 e5:3 a5:2 g#5:5 .:1 b5:2 | bb5:3 a5:3 g5:2 f#5:6 .:2 | f5:3 a5:3 c6:6! b5:2 a5:2 | b5:2 c6:2 a5:2 f#5:2 d#5:4 .:4`,
        twin: `b4:4 e5:2 d#5:1 e5:1 g5:4 a5:4 | g5:3 e5:3 e5:2 bb4:4 .:4 | b4:4 e5:2 d#5:1 e5:1 g5:4 f5:4 | bb5:3 f5:3 f5:2 c5:4 .:4 | a4:3 c5:3 e5:2 e5:5 .:1 g#5:2 | g5:3 d5:3 d5:2 d5:6 .:2 | c5:3 f5:3 a5:6 g5:2 f5:2 | f#5:2 a5:2 f#5:2 d#5:2 a4:4 .:4`, gain: { twin: .6 },
        strings: steel, bass: steelBass,
        drums: { crash: 'x' + '.'.repeat(63) + 'x' + '.'.repeat(63), kick: 'X..xx.x...x..xx.'.repeat(7) + 'X..xx.x.x.x.x.x.', snare: '....X..-....X...'.repeat(7) + '....X...X.xxXXXX', ride: 'x.x.x.x.x.x.x.x.' } },
      B: { bars: 8,
        horn: `a4:4 e5:6! d5:2 c5:4 | c5:3 a4:3 f4:6 .:4 | d5:4 a5:6! g5:2 f5:4 | g#4:3 b4:3 e5:6 .:4 | a5:4 g5:2 e5:4 c5:2 d5:2 e5:2 | g5:6 e5:2 c5:4 .:4 | d5:3 f5:3 a5:6! f5:4 | f#5:8 d#5:4 .:4`,
        lead: '.:16 | .:12 a5:1 c6:1 b5:1 a5:1 | .:16 | .:12 e5:1 g#5:1 b5:1 d6:1 | .:16 | .:12 g5:1 e5:1 d5:1 c5:1 | .:16 | .:12 b4:1 d#5:1 f#5:1 a5:1',
        strings: ['e3 a3 c4', 'f3 a3 c4', 'f3 a3 d4', 'e3 g#3 b3', 'e3 a3 c4', 'e3 g3 c4', 'f3 a3 b3', 'd#3 a3 b3'].map(c => ch2(c, c)).join(' | '),
        bass: ['a1', 'f1', 'd2', 'e1', 'a1', 'c2'].map(r => drive(r) + ' ' + drive(r)).join(' | ') + ' | ' + drive('b1') + ' ' + drive('b1') + ' | b1:3 .:1 b1:3 .:1 b1:2 a1:2 g1:2 f1:2',
        drums: { crash: 'x' + '.'.repeat(63) + 'o' + '.'.repeat(63), kick: 'X.xxX.xxX.xxX.xx'.repeat(7) + 'X...X...X.X.X.X.', snare: '....X.......X...'.repeat(3) + '....X.......X.xx' + '....X.......X...'.repeat(3) + 'X...X...XxXxXXXX', hat: '..x...x...x...x.' } },
      C: { bars: 8,
        lead: `e4:8 d#4:2 e4:2 g4:4 | f4:10 .:6 | e4:6 b3:2 bb3:8 | .:16 | g4:8 f#4:2 g4:2 b4:4 | bb4:6 a4:2 e4:6 .:2 | c5:4 b4:4 e5:4 d#5:4 | f#5:4 a5:4 c6:4! b5:4`,
        strings: '[e3 g3 b3]:16 | [f3 a3 c4]:16 | [e3 g3 bb3]:16 | [f3 a3 b3]:16 | [e3 g3 b3]:16 | [e3 g3 c#4]:16 | [e3 g3 c4]:8 [d#3 f#3 b3]:8 | [d#3 a3 b3]:16',
        arp: '.:16 | .:16 | l2 e5 bb5 a5 e5 bb5, a5, e5, bb5, | l2 f5 b5 a5 f5 b5, a5, f5, b5, | .:32 | .:32', gain: { arp: .8 },
        bass: 'e1:10 .:2 e1:2 g1:2 | f1:10 .:2 f1:2 c2:2 | e1:10 .:2 bb1:2 a1:2 | f1:6 .:2 f1:6 .:2 | e1:10 .:2 e1:2 g1:2 | c#2:10 .:2 bb1:2 g1:2 | c2:6 .:2 b1:6 .:2 | {b1:1 .:1}*8',
        drums: { crash: 'x' + '.'.repeat(127), kick: 'X.......x.x.....'.repeat(6) + 'X...X...X...X...X.X.X.X.X.X.X.X.', snare: '........X.......'.repeat(6) + '....x...x...x.x.x.x.x.x.xxxxXXXX', ride: 'x...x...x...x...', tom: '............x.x.'.repeat(4) + '.'.repeat(64) } },
    },
  };

  boss.parts.A3 = { ...boss.parts.A2, horn: boss.parts.A.lead, twin: undefined, lead: '.:16 | .:10 e5:1 g5:1 a#5:1 g5:1 e5:2 | .:16 | .:12 c6:1 a5:1 f5:1 e5:1 | .:16 | .:14 d5:1 f#5:1 | .:16 | .:12 b4:1 d#5:1 f#5:1 a5:1' };
  boss.parts.B2 = { ...boss.parts.B, horn: `a4:4 c5:2 e5:4! a5:2 g5:4 | f5:3 e5:3 c5:6 .:4 | f5:4 a5:6! g5:2 d5:4 | e5:3 d5:3 b4:6 .:4 | c6:4! b5:2 a5:4 e5:2 c5:4 | e5:6 g5:2 c5:4 .:4 | d5:3 f5:3 a5:6! b5:4 | a5:4 f#5:4 d#5:4 .:4` };

  // ---------------------------------------------------------------- garage

  const Cm9 = 'eb3 bb3 d4', F13 = 'eb3 a3 d4', Bb13 = 'ab3 d4 g4', Ab9 = 'g3 c4 eb4', Gm7 = 'f3 bb3 d4', Fm9 = 'eb3 ab3 c4', G79 = 'f3 ab3 b3';
  const EASY = '%:3 .:3 %:1, .:3 %:4 .:2', ez2 = (a, b) => put('%:3 .:3 %:1, .:1', a) + ' ' + put('.:2 %:4 .:2', b);
  const shopChord = put(EASY, Cm9, F13, Cm9) + ' | ' + ez2(F13, Bb13) + ' | ' + put(EASY, Ab9, Gm7, Fm9, G79);
  const shopBass = `c2:3 .:3 c2:1 eb2:1 g2:2 .:2 bb2:1 g2:1 c3:1! bb2:1 | f1:3 .:3 f1:1 g1:1 a1:2 .:2 c2:2 b1:2 | c2:3 .:3 c2:1 eb2:1 g2:2 .:2 eb2:2 c2:2 | f1:3 .:3 f1:1 a1:1 bb1:3 .:3 f2:1 a1:1 |
    ab1:3 .:3 ab1:1 c2:1 eb2:2 .:2 c2:2 ab1:2 | g1:3 .:3 g1:1 bb1:1 d2:2 .:2 bb1:2 f#1:2 | f1:3 .:3 f1:1 ab1:1 c2:2 .:2 ab1:2 f1:2 | g1:3 .:3 b1:1 d2:1 f2:2 .:2 g2:1! f2:1 d2:1 b1:1`;
  const SOFT = { kick: 'x.....xo..x.....x.....xo..x..o..', snare: '....x..-.-..x..-', hat: 'o.--o.-oo.--o.-o', shake: '..x...x...x...x.' };

  const garage = {
    name: 'Night Workshop', bpm: 100, trim: 1.18, swing: [2, .62], order: 'I |: A A2 B C',
    parts: {
      I: { bars: 2, chord: put(EASY, Cm9, F13), bass: shopBass.split('|').slice(0, 2).join('|'), drums: { conga: '..o.x.o...o.x.xx', shake: '..x...x...x...x.', kick: '................x.....xo..x.....', snare: '.'.repeat(28) + 'xoxx' } },
      A: { bars: 8,
        flute: `.:2 g4:2 bb4:1 c5:3 d5:2 eb5:4! d5:1 c5:1 | a4:6 .:2 f4:2 g4:2 a4:2 c5:2 | .:2 g4:2 bb4:1 c5:3 d5:2 g5:4! f5:1 eb5:1 | d5:4 eb5:2 d5:4 .:6 |
          c5:3 bb4:3 ab4:2 g4:4 eb4:2 g4:2 | bb4:3 c5:3 d5:6 .:4 | .:2 c5:2 eb5:2 g5:2 f5:3 eb5:3 c5:2 | b4:3 d5:3 ab4:2 g4:5 .:3`,
        chord: shopChord, bass: shopBass, drums: { ...SOFT, crash: 'o' + '.'.repeat(127) } },
      A2: { bars: 8,
        flute: `.:2 g4:2 bb4:1 c5:3 d5:2 eb5:4! f5:1 eb5:1 | d5:3 c5:3 a4:4 .:2 c5:2 d5:2 | eb5:3 d5:1 c5:2 g4:4 .:2 bb4:2 c5:2 | d5:2 ~f5:4 eb5:2 d5:4 .:4 |
          eb5:3 c5:3 ab4:2 g4:4 c5:2 eb5:2 | d5:3 bb4:3 f5:6 .:4 | ab5:4! g5:2 f5:2 eb5:3 c5:3 ab4:2 | b4:2 d5:2 f5:2 ab5:3 g5:5 .:2`,
        lead: '.:16 | .:16 | .:16 | .:16 | .:16 | .:12 g4:1 bb4:1 c5:1 d5:1 | .:16 | .:16', gain: { lead: .6 },
        brass: '.:16 | .:14 [eb4 a4 d5]:1, .:1 | .:16 | .:6 [a4 d5]:1, .:7 [ab4 d5 g5]:1, .:1 | .:16 | .:16 | .:16 | .:3 [f4 b4]:2 .:11',
        chord: shopChord, bass: shopBass, drums: { ...SOFT, open: '..............o.' } },
      B: { bars: 8,
        lead: `ab4:2 c5:2 eb5:2 g5:6 f5:2 eb5:2 | f5:3 d5:3 g4:2 bb4:6 .:2 | g4:2 bb4:2 d5:2 f5:6! eb5:2 d5:2 | eb5:3 c5:3 ab4:2 g4:6 .:2 | .:2 f4:2 ab4:2 c5:2 d5:3 c5:3 ab4:2 | b4:3 d5:3 f5:2 ab5:4! g5:2 f5:2 | eb5:3 d5:3 c5:2 g4:6 .:2 | .:16`, gain: { lead: .8 },
        flute: '.:16 | .:16 | .:16 | .:16 | .:16 | .:16 | .:16 | .:4 eb5:1 g5:1 c6:3 b5:1 .:2 ab5:1 f5:1 d5:2',
        strings: '[eb3 ab3 c4]:16 | [d3 ab3 c4]:16 | [d3 g3 bb3]:16 | [c3 g3 c4]:16 | [f3 ab3 c4]:16 | [f3 ab3 b3]:16 | [eb3 g3 bb3]:16 | [eb3 g3 c4]:8 [f3 ab3 b3]:8',
        bass: `f1:3 .:3 f1:1 ab1:1 c2:3 .:1 eb2:2 c2:2 | bb1:3 .:3 bb1:1 d2:1 f2:3 .:1 ab2:2 f2:2 | eb2:3 .:3 eb2:1 g2:1 bb2:3 .:1 g2:2 eb2:2 | ab1:3 .:3 ab1:1 c2:1 eb2:3 .:1 c2:2 ab1:2 |
          d2:3 .:3 d2:1 f2:1 ab2:3 .:1 f2:2 d2:2 | g1:3 .:3 g1:1 b1:1 d2:3 .:1 f2:2 b1:2 | c2:3 .:3 c2:1 eb2:1 g2:3 .:1 bb2:2 g2:2 | ab1:3 .:3 eb2:1 ab1:1 g1:3 .:1 b1:2 d2:2`,
        drums: { kick: 'x.....x...xo....', snare: '....x..-....x..-'.repeat(7) + '....x..-....xoxx', ride: 'x.-ox.-ox.-ox.-o' } },
      C: { bars: 4,
        chord: '[eb3 bb3 d4]:3 .:13 | .:6 [eb3 a3 d4]:1, .:3 [eb3 a3 d4]:3 .:3 | [eb3 bb3 d4]:3 .:13 | .:6 [f3 ab3 b3]:1, .:3 [f3 ab3 b3]:3 .:3',
        mute: x('l1 . . c3! . eb3 . g3 . . c3 . . f3 . eb3 . | l1 . . c3! . eb3 . a3 . . f3 . . eb3 . c3 .', 2),
        bass: 'c2:2 .:4 g2:1 bb2:1 c3:2! .:2 bb2:1 g2:1 eb2:1 c2:1 | f1:2 .:4 c2:1 eb2:1 f2:2! .:2 eb2:1 c2:1 a1:1 f1:1 | c2:2 .:4 g2:1 bb2:1 c3:2! .:2 bb2:1 g2:1 eb2:1 c2:1 | g1:3 .:3 f2:1 g2:1! .:4 g2:1 f2:1 d2:1 b1:1',
        drums: { conga: '..o.x.o...o.x.xx', kick: 'x.........x.....', shake: '..x...x...x...x.', side: '....x.......x...', snare: '.'.repeat(60) + 'xoxx' } },
    },
  };

  // ---------------------------------------------------------------- short pieces

  const clear = { name: 'Medal', bpm: 138, once: true, order: 'A', parts: { A: { bars: 2,
    lead: 'a4:2 d5:1 e5:1 f#5:4 f5:2 d5:2 g5:2 e5:2 | a5:12! .:4', horn: 'f#4:2 a4:1 a4:1 d5:4 d5:2 bb4:2 e5:2 c5:2 | f#5:12! .:4',
    strings: '[f#3 a3 d4]:8 [f3 bb3 d4]:4 [g3 c4 e4]:4 | [f#3 a3 d4]:12 .:4', bass: 'd2:3 .:1 d2:1 d3:1! .:2 bb1:2 bb2:2! c2:2 c3:2! | d2:12 .:4',
    drums: { crash: 'x...............X...............', kick: 'X.....x.X...X...X...............', snare: '....X...x.xxXxXX................' } } } };
  const dead = { name: 'Out of Fuel', bpm: 112, once: true, order: 'A', parts: { A: { bars: 2,
    lead: '~d5:3! bb4:3 g4:2 f4:3 d4:3 b3:2 | b3:2 d4:2 g4:2 a4:3 ~e5:7', keys: '[bb3 e4 g4]:8 [ab3 b3 d4]:8 | [g3 b3 d4]:6 [a3 d4 g4]:10', strings: '[e3 g3 bb3]:8 [d3 g#3 b3]:8 | [d3 g3 b3]:6 [d3 g3 a3]:10', gain: { strings: .6 },
    bass: 'g1:6 .:2 f1:6 .:2 | e1:5 .:1 a1:10', drums: { crash: 'x' + '.'.repeat(31), kick: 'X.....x.x.......x.....x.........', snare: '................................'.slice(0, 32) } } } };

  // The console plays eight samples at once, so the drums get two of them: where more hits meet, the less important ones are left out.
  const RANK = ['kick', 'snare', 'crash', 'tom', 'conga', 'side', 'bell', 'open', 'hat', 'ride', 'shake'];
  for (const song of [level0, level1, boss, garage]) for (const p of Object.values(song.parts)) {
    const n = p.bars * 16, used = Array(n).fill(0), D = p.drums;
    for (const k of RANK) if (D[k]) D[k] = [...D[k].repeat(n / D[k].length)].map((c, i) => (c !== '.' && ++used[i] > 2 ? '.' : c)).join('');
  }

  Sound.band(2, {
    trim: .64, room: [.5, .3], echo: { steps: 2, fb: .32, tone: 3200 }, banks: ['B_drums', 'B_cym', 'B_slap', 'B_dx', 'B_brass', 'B_strings', 'B_lead', 'B_mute'],
    bus(K, input, out, own) { // samples of 1991 have no top end
      const c = K.R.ctx, a = own(c.createBiquadFilter()), b = own(c.createBiquadFilter());
      a.type = b.type = 'lowpass'; a.frequency.value = 9000; b.frequency.value = 10500; a.Q.value = .5; b.Q.value = .8;
      input.connect(a); a.connect(b); b.connect(out);
    },
    mix: {
      lead: { vol: .8, pan: .08, echo: .34 }, twin: { vol: .8, pan: -.3, echo: .25 }, horn: { vol: .72, pan: -.1, echo: .3 }, keys: { vol: .8, pan: .1, echo: .34 },
      bass: { vol: .8 }, chord: { vol: .8, pan: -.28, echo: .22 }, brass: { vol: .7, pan: .3, echo: .3 }, strings: { vol: .7, pan: -.15, echo: .3 },
      arp: { vol: 1.4, pan: .35, echo: .35 }, mute: { vol: .6, pan: .4, echo: .18 },
      kick: { vol: .66 }, snare: { vol: .82, echo: .1 }, hat: { vol: .9, pan: .2, echo: .05 }, open: { vol: .6, pan: .2 }, ride: { vol: .6, pan: -.25 }, crash: { vol: .5, pan: -.1, echo: .1 },
      tom: { vol: .8, echo: .15 }, conga: { vol: .7, pan: -.35, echo: .15 }, bell: { vol: .8, pan: .3 }, shake: { vol: 1.5, pan: -.3 }, side: { vol: 1.1, pan: .15, echo: .2 }, flute: { vol: .85, pan: .06, echo: .36 },
    },
    inst,
    songs: { garage, level: [level0, level1], boss, clear, dead },
  });
}
