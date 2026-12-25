// Pack 0, Sketch: a kid at a school desk with real small instruments. Kalimba and whistled tunes, nylon guitar,
// upright piano and bass, hand percussion on the desk, a small warm room.
{
  const { mtof, rand, env, hit, sweep, vibrato, blip, hiss } = Sound.K;

  // ---- instruments
  const KAL = [[62, 1.75], [67, 1.5], [73, .95], [78, 1.05], [200, 1]]; // the recorded low tines are quieter
  function tine(v, t, m, vol) {
    v.play('A_kalimba', m, t, undefined, vol * KAL.find(k => m < k[0])[1], { cents: rand(-5, 5) });
    const g = v.gain(0, v.out), end = hit(g.gain, t, vol * .26, .75, .004); // the body of the box: lets long notes ring
    v.osc('sine', mtof(m), t, end, g);
  }
  const nylon = (v, t, m, dur, vol, o) => v.play('A_nylon', m, t, dur, vol, { r: .12, cents: rand(-6, 6), ...o });

  const inst = {
    lead(v, t, dur, m, vel) { tine(v, t, m, .62 * vel); },
    harm(v, t, dur, m, vel) { tine(v, t, m, .4 * vel); },
    whistle(v, t, dur, m, vel, q) {
      const f = mtof(m), g = v.gain(0, v.out), end = env(g.gain, t, .2 * vel, .045, .3, .8, dur - .03, .16);
      const o = v.osc('sine', f, t, end + .05, g), h = v.gain(.05, g);
      v.osc('sine', f * 2, t, end + .05, h);
      sweep(o.frequency, t, q.from ? mtof(q.from) : f * .955, f, q.from ? .09 : .06);
      if (dur > .3) vibrato(v, o, t, end, 5.3, 20, .22);
      const b = v.gain(0, v.out), n = v.filter('bandpass', f, 9, b); // breath
      env(b.gain, t, .055 * vel, .02, .12, .5, dur - .04, .1);
      v.noise(Sound.K.R.white, t, end, n);
    },
    glock(v, t, dur, m, vel) { v.play('A_glock', m, t, undefined, .55 * vel, { cents: -10 }); },
    chord(v, t, dur, ms, vel, q) { // strum: down on the beat, up between
      const up = q.beat % 4 >= 2, gap = up ? .009 : .013, list = up ? [...ms].reverse().slice(0, 3) : ms;
      list.forEach((m, i) => nylon(v, t + i * gap, m, dur, .27 * vel * (up ? .8 : 1) * (1 - i * .06)));
    },
    arp(v, t, dur, m, vel) { nylon(v, t, m, Math.max(dur, .5), .36 * vel); },
    piano(v, t, dur, m, vel) { v.play('A_piano', m, t, dur, .42 * vel, { r: .1 }); },
    bass(v, t, dur, m, vel, q) { v.play('A_bass', m, t, dur * .96, .34 * vel, { r: .07, cents: rand(-4, 4) }); v.play('A_bass', m + 24, t, dur * .96, .13 * vel, { r: .07 }); }, // two octaves up, quietly: what a phone can play
    kick(v, t, dur, m, vel) { // heel of the hand on the desk
      const lp = v.filter('lowpass', 1600, .5, v.out); // the knock is all a phone speaker gets of it
      v.play('A_desk', 'knock', t, undefined, .95 * vel, { dest: lp });
      const g = v.gain(0, v.out), o = v.osc('sine', 88, t, hit(g.gain, t, .46 * vel, .15, .002), g);
      sweep(o.frequency, t, 88, 55, .09);
      blip(v, 'triangle', t, 390, 170, .04, .3 * vel, v.out);
    },
    snare(v, t, dur, m, vel) { v.play('A_desk', vel < .7 ? 'brush' : 'slap', t, undefined, (vel < .7 ? 1.5 : 1.15) * vel, { rate: vel < .7 ? 1.5 : 1.12, start: .001 }); },
    clap(v, t, dur, m, vel) {
      v.play('A_desk', 'claps', t, undefined, 1.5 * vel, { rate: rand(.97, 1.03) });
      v.play('A_desk', 'clap', t + .011, undefined, 1 * vel, { rate: rand(.92, 1) });
    },
    snap(v, t, dur, m, vel) { const bp = v.filter('bandpass', 2100, 1.4, v.out); v.play('A_desk', 'clap', t, undefined, 3.2 * vel, { rate: 1.45, dest: bp }); hiss(v, Sound.K.R.white, t, .035, .12 * vel, 'bandpass', 2300, 2300, 5, v.out); },
    hat(v, t, dur, m, vel, q) { v.play('A_desk', q.beat % 4 < 2 ? 'down' : 'up', t, .09, .72 * vel, { rate: rand(.93, 1), a: .008, r: .06 }); },
    tap(v, t, dur, m, vel, q) { v.play('A_desk', 'tap', t, undefined, .9 * vel, { rate: q.beat % 8 < 4 ? 1.5 : 1.34 }); }, // pencil on wood
    tamb(v, t, dur, m, vel) { v.play('A_desk', 'tamb', t, undefined, .8 * vel); },
    crash(v, t, dur, m, vel) { v.play('A_ring', 'splash', t, undefined, .7 * vel); v.play('A_ring', 'ding', t, undefined, .3 * vel); },
    ding(v, t, dur, m, vel) { v.play('A_ring', 'ding', t, undefined, .28 * vel); },
  };
  inst.chord.poly = true;

  // ---- writing helpers: a strum or picking pattern laid over a row of chords
  const V = {
    G: '[g3 d4 g4 b4]', 'D/F#': '[a3 d4 f#4 a4]', D: '[a3 d4 f#4 a4]', Dsus: '[a3 d4 g4 a4]', D7: '[a3 c4 f#4 a4]', Em: '[g3 b3 e4 g4]', Em7: '[g3 d4 e4 b4]',
    C: '[g3 c4 e4 g4]', C9: '[g3 c4 d4 g4]', Cm6: '[g3 c4 eb4 a4]', Am: '[a3 c4 e4 a4]', Am7: '[a3 c4 e4 g4]', Bm: '[f#3 b3 d4 f#4]', Bm7: '[a3 d4 f#4 b4]', B7: '[f#3 a3 d#4 b4]', A: '[a3 c#4 e4 a4]', A7: '[a3 c#4 e4 g4]', F: '[f3 a3 c4 f4]', 'F#o': '[f#3 a3 c4 e4]',
  };
  const lay = (pattern, row) => row.split(' ').map(c => { const n = V[c].slice(1, -1).split(' '); return pattern.replace(/\$/g, V[c]).replace(/%(\d)/g, (_, i) => n[i - 1]); }).join(' | ');
  const SKIP = '$:3 .:1 $:2 $:2, .:2 $:2 $:2 $:2,', LIGHT = '.:4 $:2 $:2, .:6 $:2,', PICK = 'l2 %1 %3 %2 %4 %3 %2 %4 %3,';

  // ---- songs
  const wings = {
    name: 'Paper Wings', bpm: 124, swing: [2, .57], order: 'I |: A A2 B C A2 B2',
    parts: {
      I: { bars: 1, lead: '.:10 d5:2 b4:2 a4:2', chord: '$:3 .:1 $:2 $:2, .:8'.replace(/\$/g, V.G), bass: 'g1:4 .:8 d2:2 f#1:2', drums: { tap: 'x.x.x.xxx.x.x...', kick: 'X...........x...' } },
      A: {
        bars: 8,
        lead: `b4:3! d5:3 g5:4! e5:2 d5:4 | a4:3 d5:3 f#5:4 e5:4 .:2 | g4:3 b4:3 e5:4! d5:2 b4:4 | c5:2 d5:2 e5:4 .:4 d5:2 e5:2
             | g5:3! g5:3 a5:4! g5:2 e5:4 | f#5:3 d5:3 a4:6 .:4 | c5:3 e5:3 g5:4! f#5:2 e5:4 | d5:6 .:4 b4:2 a4:2 .:2`,
        chord: lay(LIGHT, 'G D/F# Em7 C') + ' | ' + lay(SKIP, 'G D/F# C D'),
        bass: `g1:3 .:3 d2:2 g1:4 .:2 a1:2 | f#1:3 .:3 d2:2 f#1:4 .:2 f#1:2 | e1:3 .:3 b1:2 e1:4 .:2 d2:2 | c2:3 .:3 g1:2 c2:4 b1:2 a1:2
             | g1:3 .:3 d2:2 g1:4 .:2 g1:2 | f#1:3 .:3 d2:2 f#1:4 a1:2 b1:2 | c2:3 .:3 g1:2 c2:4 c2:2 c#2:2 | d2:3 .:3 a1:2 d2:2 c2:2 b1:2 a1:2`,
        drums: {
          kick: 'X.....x.x.....-.', snap: '....x.......x...'.repeat(4) + '.'.repeat(64), snare: '.'.repeat(64) + '....x..-....x..-'.repeat(3) + '....x..-..x.x.ox',
          hat: '.'.repeat(64) + 'x.o-x.o.x.o-x.oo'.repeat(4), tap: '..x...x...x...x.'.repeat(4) + '.'.repeat(64),
        },
        gain: { tap: .6 },
      },
      A2: {
        bars: 8,
        lead: `b4:3! d5:3 g5:4! e5:2 d5:4 | a4:3 d5:3 f#5:4 e5:4 .:2 | g4:3 b4:3 e5:4! d5:2 b4:4 | c5:2 d5:2 e5:4 .:4 d5:2 e5:2
             | g5:3! a5:3 b5:6! a5:2 g5:2 | a5:3 f#5:3 d5:6 .:2 d5:2 | e5:3! g5:3 e5:4 d5:2 c5:4 | a4:3 b4:3 g4:6 .:4`,
        glock: `.:16 | .:14 a5:1 b5:1 | .:16 | .:8 g5:1 .:1 e6:1 .:5 | .:16 | .:8 d6:2 a5:2 .:4 | .:16 | .:10 g5:1 b5:1 d6:1 g6:3`,
        chord: lay(SKIP, 'G D/F# Em7 C G D/F# C') + ' | [a3 d4 f#4 a4]:3 .:1 [a3 d4 f#4 a4]:2 [g3 d4 g4 b4]:4 [g3 d4 g4 b4]:2 [g3 d4 g4 b4]:2 [g3 d4 g4 b4]:2,',
        arp: lay('.:16', 'G D Em C') + ' | ' + lay('.:2 %4:2 .:2 %3:2 .:2 %4:2 %2:2 %3:2', 'G D/F# C G'),
        bass: `g1:3 .:1 g1:2 d2:2 g1:4 b1:2 a1:2 | f#1:3 .:1 a1:2 d2:2 f#1:4 .:2 f#1:2 | e1:3 .:1 e1:2 b1:2 e1:4 g1:2 b1:2 | c2:3 .:1 c2:2 g1:2 c2:4 b1:2 a1:2
             | g1:3 .:1 g1:2 d2:2 g1:4 .:2 g1:2 | f#1:3 .:1 a1:2 d2:2 f#1:4 a1:2 b1:2 | c2:3 .:1 c2:2 g1:2 c2:4 e1:2 e1:2 | d2:3 d2:3 g1:4 .:2 d2:2 e2:2`,
        drums: { kick: 'X.....x.x..x..-.', snare: '....x..-....x..- ....x..-....x-o- ....x..-....x..- ....x..-..x.x.xx', hat: 'x.o-x.o.x.o-x.oo', tap: '..x...x...x...x.' },
        gain: { tap: .45 },
      },
      B: {
        bars: 8,
        whistle: `.:2 g5:2 b5:6! a5:2 g5:4 | a5:3 f#5:3 d5:8 .:2 | .:2 e5:2 g5:6! f#5:2 e5:4 | d5:3 b4:3 d5:8 .:2
                | .:2 c5:2 e5:6! d5:2 e5:2 g5:2 | f#5:3 g5:3 b5:8 .:2 | ~c6:6! b5:2 a5:4 g5:4 | a5:10 .:6`,
        lead: `.:16 | .:8 f#5:2, d5:2, a4:2, .:2 | .:16 | .:8 b4:2, d5:2, g4:2, .:2 | .:16 | .:8 e5:2, d5:2, b4:2, .:2 | .:16 | .:8 a4:2, b4:2, d5:2 d5:2`,
        chord: lay('$:4 $:2 $:2, $:2 $:2, $:2 $:2,', 'Em Bm7 C G Am7 Em C') + ' | [a3 d4 g4 a4]:4 [a3 d4 g4 a4]:2 [a3 d4 g4 a4]:2, [a3 d4 f#4 a4]:2 [a3 d4 f#4 a4]:2, [a3 d4 f#4 a4]:2 [a3 d4 f#4 a4]:2,',
        bass: `e1:3 .:1 e1:2 b1:2 e2:4 d2:2 c2:2 | b1:3 .:1 b1:2 f#1:2 b1:4 a1:2 b1:2 | c2:3 .:1 c2:2 g1:2 c2:4 c2:2 b1:1 c2:1 | b1:3 .:1 b1:2 d2:2 g1:4 .:2 g#1:2
             | a1:3 .:1 a1:2 e1:2 a1:4 b1:2 c2:2 | e1:3 .:1 e1:2 b1:2 e2:4 .:2 d2:2 | c2:3 .:1 c2:2 e2:2 c2:4 b1:2 c2:2 | d2:3 .:1 d2:2 a1:2 d2:2 c2:2 b1:2 a1:2`,
        drums: { kick: 'X.....x.x.x.....', clap: '....x.......x...', snare: '.......-.......-', hat: 'x.oox.ooX.oox.oo', tamb: '....o.......o.o.', crash: 'x...............'.padEnd(128, '.') },
        gain: { chord: .85 },
      },
      C: { // half time, only a few things on the desk
        bars: 8,
        lead: `g4:3 c5:3 e5:10 | f#4:3 a4:3 d5:10 | a4:3 d5:3 f#5:6! e5:2 d5:2 | b4:12 .:4 | e5:3 e5:3 g5:6! e5:4 | eb5:3 d5:3 c5:8 .:2 | d5:4 b4:4 g5:4! f#5:4 | e5:3 f#5:3 a5:6! .:4`,
        glock: `.:10 c6:2 e6:4 | .:10 a5:2 d6:4 | .:16 | .:8 b5:2 g5:2 e6:4 | .:16 | .:10 c6:2 g5:4 | .:16 | .:16`,
        arp: lay(PICK, 'C D Bm7 Em7 C Cm6 G') + ' | l2 a3 g4 d4 a4 f#4 d4 a4 f#4,',
        bass: `c2:12 .:4 | d2:12 .:4 | b1:12 .:4 | e1:10 .:2 e1:2 g1:2 | c2:8 g1:4 c2:4 | c2:8 g1:4 c2:4 | d2:8 b1:4 g1:4 | d2:3 d2:3 d2:4 c2:2 b1:2 a1:2`,
        drums: {
          tap: 'x..x..x...x.x...', kick: 'X...............'.repeat(4) + 'X.........x.....'.repeat(3) + 'X.....x.x.x.x.x.',
          snap: '........x.......'.repeat(6) + '........x.....x.' + '................', clap: '.'.repeat(112) + '....x...x.x.xxxx', hat: '.'.repeat(64) + 'o...o...o...o...'.repeat(3) + 'o.o.o.o.xoxoxoxo',
        },
        gain: { arp: .8, tap: .6 },
      },
      B2: {
        bars: 8,
        whistle: `.:2 g5:2 b5:6! a5:2 g5:4 | a5:3 f#5:3 d5:8 .:2 | .:2 e5:2 g5:6! f#5:2 e5:4 | d5:3 b4:3 d5:8 .:2
                | .:2 c5:2 e5:6! d5:2 e5:2 g5:2 | f#5:3 g5:3 b5:8 .:2 | ~c6:6! b5:2 d6:4! c6:4 | b5:3 a5:3 g5:8 .:2`,
        lead: `b4:3, e5:3, g5:4, .:6 | .:8 f#5:2 d5:2 a4:2 .:2 | c5:3, e5:3, g5:4, .:6 | .:8 b4:2 d5:2 g4:2 .:2 | a4:3, c5:3, e5:4, .:6 | .:8 g5:2 e5:2 b4:2 .:2 | e5:3, g5:3, e5:4, .:6 | f#5:3, d5:3, b4:4, .:2 b4:2 a4:2`,
        chord: lay('$:4 $:2 $:2, $:2 $:2, $:2 $:2,', 'Em Bm7 C G Am7 Em C') + ' | [a3 d4 f#4 a4]:3 .:1 [a3 d4 f#4 a4]:2 [g3 d4 g4 b4]:4 [g3 d4 g4 b4]:2 [g3 d4 g4 b4]:2 [g3 d4 g4 b4]:2,',
        bass: `e1:3 .:1 e1:2 b1:2 e2:4 d2:2 c2:2 | b1:3 .:1 b1:2 f#1:2 b1:4 a1:2 b1:2 | c2:3 .:1 c2:2 g1:2 c2:4 c2:2 b1:1 c2:1 | b1:3 .:1 b1:2 d2:2 g1:4 .:2 g#1:2
             | a1:3 .:1 a1:2 e1:2 a1:4 b1:2 c2:2 | e1:3 .:1 e1:2 b1:2 e2:4 .:2 d2:2 | c2:3 .:1 c2:2 e2:2 c2:4 b1:2 c2:2 | d2:3 d2:3 g1:4 .:2 d2:2 f#1:2`,
        drums: { kick: 'X.....x.x.x.....', clap: '....x.......x...'.repeat(7) + '....x...x...x.x.', snare: '.......-....-..-', hat: 'x.oox.ooX.oox.oo', tamb: '..o.o.o...o.o.o.', crash: 'x'.padEnd(128, '.') },
        gain: { chord: .85, lead: .9 },
      },
    },
  };

  const JIG = '.:2 $:2 $:2, .:2 $:2 $:2,', OOM = (row, lo) => lay('.:4 %3:2 .:4 %3:2', row);
  const D1 = 'd2:4 .:2 a1:4 .:2', D2 = 'd2:4 .:2 a1:2 b1:2 c#2:2', G1 = 'g1:4 .:2 d2:4 .:2', A1 = 'a1:4 .:2 e1:4 .:2', A9 = 'a1:4 .:2 a1:2 b1:2 c#2:2', BM = 'b1:4 .:2 f#1:4 .:2', EM = 'e1:4 .:2 b1:4 .:2', C1 = 'c2:4 .:2 g1:4 .:2';
  const row = (...x) => x.join(' | '), HOP = 'x...o-x...o-';
  const margin = {
    name: 'Margin Notes', bpm: 172, bar: 12, order: 'I |: A A2 B C A2 B',
    parts: {
      I: { bars: 4, chord: lay(JIG, 'D D G A'), bass: row('d2:12', 'd2:12', 'g1:12', 'a1:6 .:2 a4:2 b4:2'.replace('a4:2 b4:2', 'b1:2 c#2:2')), drums: { tap: 'x...x.x...x.', kick: 'X...........X...........X...........X.....x.....', hat: '.'.repeat(24) + 'x.o.o.x.o.o.x.o.o.x.xoxo' } },
      A: {
        bars: 16,
        lead: `d5:4! f#5:2 a5:4! f#5:2 | e5:4 d5:2 a4:6 | b4:4 d5:2 g5:4! f#5:2 | f#5:8 .:2 d5:2 | b4:4 d5:2 f#5:4! d5:2 | e5:4 d5:2 b4:6 | c#5:4 d5:2 e5:4 g5:2 | e5:8 .:4
             | d5:4! f#5:2 a5:4! f#5:2 | b5:4! a5:2 f#5:6 | g5:4 f#5:2 g5:2 a5:2 b5:2! | a5:8 .:2 f#5:2 | g5:4 e5:2 b4:4 g5:2 | e5:4 c#5:2 a4:4 c#5:2 | d5:6 .:2 a4:2, b4:2, | d5:8 .:4`,
        chord: lay(JIG, 'D D G D Bm G A A D D G D Em A D D'),
        bass: row(D1, D1, G1, D2, BM, G1, A1, A9, D1, D1, G1, D1, EM, A1, D1, D2),
        drums: { kick: 'X.....x.....', snap: '......x.....', tap: '..x...o.x...', hat: '.'.repeat(96) + 'x.o.o-x.o.o-'.repeat(8) },
        gain: { tap: .6 },
      },
      A2: {
        bars: 16,
        lead: `d5:4! f#5:2 a5:4! f#5:2 | e5:4 d5:2 a4:6 | b4:4 d5:2 g5:4! f#5:2 | f#5:4 a5:2 d5:4 .:2 | b4:4 d5:2 f#5:4! d5:2 | e5:4 d5:2 b4:4 d5:2 | c#5:2 d5:2 e5:2 g5:4! f#5:2 | e5:8 .:4
             | d5:4! f#5:2 a5:4! f#5:2 | b5:4! a5:2 f#5:6 | g5:4 f#5:2 g5:2 a5:2 b5:2! | d6:4! b5:2 a5:6 | g5:4 e5:2 b4:4 g5:2 | e5:4 c#5:2 a4:4 c#5:2 | d5:6 .:6 | .:12`,
        harm: `a4:4 d5:2 f#5:4 d5:2 | a4:4 f#4:2 d4:6 | g4:4 b4:2 d5:4 a4:2 | d5:4 f#5:2 a4:4 .:2 | f#4:4 b4:2 d5:4 b4:2 | b4:4 b4:2 g4:4 b4:2 | a4:2 a4:2 c#5:2 e5:4 a4:2 | c#5:8 .:4
             | a4:4 d5:2 f#5:4 d5:2 | f#5:4 f#5:2 d5:6 | d5:4 b4:2 d5:2 f#5:2 g5:2 | f#5:4 g5:2 f#5:6 | e5:4 b4:2 g4:4 e5:2 | a4:4 a4:2 e4:4 a4:2 | f#4:6 .:6 | .:12`,
        glock: `{.:12 |}*3 .:12 | {.:12 |}*3 .:6 c#6:2 e6:2 a6:2 | {.:12 |}*6 .:6 a5:2 b5:2 c#6:2 | d6:4 f#5:2 a5:6`,
        chord: lay(JIG, 'D D G D Bm G A A D D G D Em A D D'),
        piano: OOM('D D G D Bm G A A D D G D Em A D D'),
        bass: row(D1, D1, G1, D2, BM, G1, A1, A9, D1, D1, G1, D1, EM, A1, D1, 'd2:4 .:2 d2:2 c2:2 b1:2'),
        drums: { kick: 'X.....x...-.', snare: '....-.x.....', clap: '......x.....', hat: 'x.o.o-x.o.o-', snap: '.'.repeat(180) + 'x...x.x.x.x.' },
        gain: { clap: .7, piano: .6 },
      },
      B: {
        bars: 16,
        whistle: `.:2 e5:2 g5:2 c6:6! | b5:4 g5:2 d5:6 | .:2 f#5:2 a5:2 d6:4! c6:2 | a5:8 .:4 | .:2 e5:2 g5:2 c6:6! | b5:4 a5:2 g5:6 | a5:4 g5:2 e5:4 c#5:2 | e5:8 .:4
                | g5:6! e5:4 g5:2 | d5:6 b4:4 d5:2 | f#5:6 d5:4 f#5:2 | b5:8! .:4 | g5:4 a5:2 b5:6 | d6:4! b5:2 g5:6 | a5:12 | -:4 .:8`,
        lead: `{.:12 |}*3 .:6 a4:2, d5:2, f#5:2, | {.:12 |}*3 .:6 e5:2, c#5:2, a4:2, | e4:2 g4:2 c5:2 e5:2 c5:2 g4:2 | d4:2 g4:2 b4:2 d5:2 b4:2 g4:2 | f#4:2 b4:2 d5:2 f#5:2 d5:2 b4:2 | f#4:2 b4:2 d5:2 b4:2 a4:2 f#4:2
             | e4:2 g4:2 b4:2 e5:2 b4:2 g4:2 | d4:2 g4:2 b4:2 d5:2 b4:2 g4:2 | e4:2 a4:2 c#5:2 e5:2 c#5:2 a4:2 | .:6 a4:2 b4:2 c#5:2`,
        chord: lay('$:4 $:2, $:4 $:2,', 'C G D D7 C G A A C G Bm Bm Em G A A7'),
        piano: OOM('C G D D7 C G A A C G Bm Bm Em G A A7'),
        bass: row(C1, G1, D1, 'd2:4 .:2 f#1:4 a1:2', C1, G1, A1, 'a1:4 .:2 a1:2 g1:2 e1:2', 'c2:4 .:2 g1:4 c2:2', 'b1:4 .:2 d2:4 b1:2', BM, 'b1:4 .:2 a1:4 f#1:2', EM, 'g1:4 .:2 b1:4 g1:2', A1, 'a1:4 .:2 a1:2 b1:2 c#2:2'),
        drums: { kick: 'X...x.x.....', snare: '......x...-.', hat: 'x.o.oox.o.oo', tamb: '....o.x...o.', crash: 'x'.padEnd(192, '.') },
        gain: { lead: .6, piano: .55, chord: .85 },
      },
      C: {
        bars: 16,
        lead: `f#4:4 b4:2 d5:6 | c#5:4 a4:2 e5:6 | b4:4 d5:2 g5:6! | f#5:8 .:4 | g4:4 b4:2 e5:6 | d5:4 b4:2 f#5:6 | g5:4! f#5:2 d5:4 b4:2 | e5:8 .:4
             | d5:4 e5:2 d5:6 | c#5:4 d5:2 e5:6 | d5:4 e5:2 g5:6 | e5:4 g5:2 a5:6 | g5:4 f#5:2 e5:6 | b5:4! a5:2 g5:6 | a5:12! | .:6 a4:2 b4:2 c#5:2`,
        glock: `.:12 | .:12 | .:12 | .:4 a5:2 d6:6 | .:12 | .:12 | .:12 | .:4 c#6:2 e6:6 | {.:12 |}*4 .:8 b5:2 e6:2 | .:8 d6:2 g6:2 | .:4 a5:2 c#6:2 e6:2 a6:2 | .:12`,
        arp: lay('%1:2 %2:2 %3:2 %4:2 %3:2 %2:2', 'Bm A G D Em Bm G A G A G A Em G A A7'),
        bass: row('b1:12', 'a1:12', 'g1:12', 'd2:6 a1:6', 'e1:12', 'b1:12', 'g1:12', 'a1:6 e1:6', 'a1:4 .:8', 'a1:4 .:8', 'a1:4 .:8', 'a1:4 .:6 a1:2', 'e1:4 .:2 e1:4 b1:2', 'g1:4 .:2 g1:4 b1:2', A1, A9),
        drums: { kick: 'X...........'.repeat(12) + 'X.....x.....'.repeat(2) + 'X...x.x...x.x.x.x.x.x.x.', snap: '......x.....'.repeat(14) + '.'.repeat(24), tap: 'o...x.o...x.', hat: '.'.repeat(96) + 'o...o.o...o.'.repeat(4) + 'x.o.o.x.o.o.'.repeat(4), clap: '.'.repeat(168) + '......x.....x.x.x.xxxxxx' },
        gain: { tap: .7 },
      },
    },
  };

  const rainy = {
    name: 'Rainy Recess', bpm: 86, trim: 1.1, mix: { piano: { vol: .6, pan: -.15, verb: .14 } }, swing: [2, .63], order: 'I |: A A2 B C',
    parts: (() => {
      const P = { F: '[f3 a3 c4 e4]', Dm: '[f3 a3 c4 d4]', Gm: '[f3 g3 bb3 d4]', C: '[e3 bb3 d4]', Cs: '[f3 bb3 c4 d4]', A7: '[e3 g3 c#4 e4]', G7: '[f3 g3 b3 d4]', Bb: '[f3 a3 bb3 d4]', Bbm: '[f3 g3 bb3 db4]', Am: '[e3 g3 a3 c4]', D7: '[f#3 a3 c4 e4]', C7: '[e3 g3 bb3 d4]' };
      const p = (pat, r) => r.split(' ').map(c => pat.replace(/\$/g, P[c])).join(' | '), two = (a, b) => `${P[a]}:3 .:3 ${P[a]}:2, ${P[b]}:3 .:3 ${P[b]}:2,`, SOFT = '$:5 .:1 $:2, .:4 $:3, .:1';
      return {
        I: { bars: 2, piano: p(SOFT, 'F Cs'), bass: 'f1:12 .:2 c2:2 | c2:8 .:4 c2:2 e1:2', drums: { snap: '....x.......x...', hat: '................o.-.o.-.o.-.o.oo' } },
        A: {
          bars: 8,
          lead: `.:2 a4:2 c5:2 d5:2 c5:4! .:4 | .:2 a4:2 c5:2 f5:2 e5:3! c5:1 a4:4 | bb4:3 a4:1 g4:4 .:2 d5:2 d5:2 c5:2 | c5:3 bb4:1 g4:4 .:8
               | .:2 a4:2 c5:2 d5:2 f5:4! .:2 e5:2 | e5:3 c#5:3 a4:6 .:4 | f5:3! e5:1 d5:4 b4:4 d5:4 | c5:6 .:10`,
          piano: p(SOFT, 'F Dm Gm C7 F A7') + ' | ' + two('Dm', 'G7') + ' | ' + two('Cs', 'C7'),
          bass: `f1:6 .:2 c2:4 f1:2 a1:2 | d2:6 .:2 a1:4 .:2 f#1:2 | g1:6 .:2 d2:4 .:2 b1:2 | c2:6 .:2 g1:4 e1:4 | f1:6 .:2 c2:4 f1:2 g#1:2 | a1:6 .:2 e1:4 a1:2 c#2:2 | d2:6 .:2 g1:6 .:2 | c2:6 .:2 c2:2 bb1:2 a1:2 g1:2`,
          drums: { kick: 'x.........x.....', snap: '....x.......x...', hat: 'o.-.o.-.o.-.o.-o' },
        },
        A2: {
          bars: 8,
          lead: `.:2 a4:2 c5:2 d5:2 c5:4! a5:4, | .:2 a4:2 c5:2 f5:2 e5:3! c5:1 a4:4 | bb4:3 a4:1 g4:2 bb4:2 d5:4 f5:2 d5:2 | e5:3 d5:1 c5:4 .:8
               | .:2 a4:2 c5:2 d5:2 a5:6! g5:2 | e5:3 c#5:3 a4:6 .:4 | f5:3 e5:1 d5:4 b4:2 d5:2 f5:4 | e5:3 d5:1 c5:6 .:6`,
          glock: `.:16 | .:16 | .:16 | .:8 .:2 g5:2 bb5:2 d6:2 | .:16 | .:8 .:2 a5:2 c#6:2 e6:2 | .:16 | .:12 g5:2 bb5:2`,
          arp: lay('.:16', 'G G') + ' | .:2 bb3:2 .:2 d4:2 .:2 g4:2 .:2 d4:2 | .:2 bb3:2 .:2 e4:2 .:2 g4:2 .:4 | .:2 a3:2 .:2 c4:2 .:2 f4:2 .:2 c4:2 | .:2 a3:2 .:2 c#4:2 .:2 g4:2 .:4 | .:16 | .:16',
          piano: p(SOFT, 'F Dm Gm C7 F A7') + ' | ' + two('Dm', 'G7') + ' | ' + two('Cs', 'C7'),
          bass: `f1:3 .:3 f1:2 c2:4 f1:2 a1:2 | d2:3 .:3 d2:2 a1:4 .:2 f#1:2 | g1:3 .:3 g1:2 d2:4 .:2 b1:2 | c2:3 .:3 c2:2 g1:4 e1:4 | f1:3 .:3 f1:2 c2:4 f1:2 g#1:2 | a1:3 .:3 a1:2 e1:4 a1:2 c#2:2 | d2:3 .:3 d2:2 g1:4 .:2 b1:2 | c2:6 .:2 c2:2 bb1:2 a1:2 g1:2`,
          drums: { kick: 'x.....-...x.....', snare: '....o..-....o.--', snap: '....x.......x...', hat: 'o.-oo.-.o.-oo.-o' },
        },
        B: {
          bars: 8,
          whistle: `d5:6 c5:2 d5:4 f5:4! | e5:3 c5:3 a4:6 .:4 | bb4:6 a4:2 bb4:4 d5:4 | c5:10 .:6 | d5:6 c5:2 d5:4 f5:4 | g5:6! f5:2 db5:4 f5:4 | e5:6 c5:2 d5:4 f#5:4 | g5:4 d5:4 e5:4! c5:4`,
          lead: `.:16 | .:8 .:2 e5:2, g5:2, .:2 | .:16 | .:4 a4:2, c5:2, f5:2, a5:4, .:2 | .:16 | .:16 | .:16 | .:16`,
          piano: p('$:3 .:1 $:2, $:4 .:2 $:4', 'Bb Am Gm F Bb Bbm') + ' | ' + two('Am', 'D7') + ' | ' + two('Gm', 'C7'),
          bass: `bb1:6 .:2 f1:4 bb1:4 | a1:6 .:2 e1:4 a1:4 | g1:6 .:2 d2:4 g1:4 | f1:6 .:2 c2:4 a1:4 | bb1:6 .:2 f1:4 bb1:4 | bb1:6 .:2 f1:4 db2:4 | a1:6 .:2 d2:6 .:2 | g1:6 .:2 c2:2 bb1:2 g1:2 e1:2`,
          drums: { kick: 'x.....x...x...-.', snare: '....x..-....x.--', hat: 'x.-oo.-ox.-oo.-o', crash: 'o'.padEnd(128, '.') },
        },
        C: { // the band takes a break: bass, taps and small answers
          bars: 8,
          glock: `.:4 c6:1 d6:1 c6:6 .:4 | .:16 | .:4 bb5:1 c6:1 bb5:6 .:4 | .:16 | .:4 c6:1 d6:1 f6:6 .:4 | .:16 | .:4 a5:1 b5:1 d6:6 .:4 | .:16`,
          lead: `.:16 | .:4 a4:2 c5:2 d5:3 c5:3 .:2 | .:16 | .:4 g4:2 bb4:2 d5:3 e5:3 .:2 | .:16 | .:4 a4:2 c#5:2 e5:3 g5:3 .:2 | .:16 | .:4 c5:4 d5:4 e5:4`,
          arp: `.:8 l2 f3 a3 c4 e4 | l8 . . | l2 .:8 g3 bb3 d4 f4 | l8 . . | l2 .:8 f3 a3 c4 e4 | l8 . . | l2 .:8 f3 a3 d4 b3 | l8 . .`,
          piano: `.:16 | .:12 ${P.Dm}:4, | .:16 | .:12 ${P.C7}:4, | .:16 | .:12 ${P.A7}:4, | .:16 | ${P.Cs}:4 .:4 ${P.C7}:4 .:4`,
          bass: `f1:3 .:3 c2:2 f2:3 .:1 e2:2 c2:2 | d2:3 .:3 a1:2 d2:3 .:1 c2:2 a1:2 | g1:3 .:3 d2:2 g2:3 .:1 f2:2 d2:2 | c2:3 .:3 g1:2 c2:3 .:1 bb1:2 g1:2 | f1:3 .:3 c2:2 f2:3 .:1 e2:2 c2:2 | a1:3 .:3 e2:2 a1:3 .:1 g1:2 e1:2 | d2:3 .:3 a1:2 g1:3 .:1 a1:2 b1:2 | c2:8 .:4 e1:4`,
          drums: { tap: 'x..x..x...x.x...', snap: '....x.......x...', kick: 'o...............', hat: '.'.repeat(96) + 'o.-.o.-.o.-.o.-.o.-.o.-.o.-.xoxo' },
          gain: { tap: .7 },
        },
      };
    })(),
  };

  const redpen = {
    name: 'Red Pen', bpm: 140, trim: .8, order: 'I |: A A2 B C A2 B2',
    parts: (() => {
      const E1 = 'e2:2 .:1 e2:2 .:1 g2:2 f#2:2 .:1 e2:2 .:1 b1:2', E2 = 'e2:2 .:1 e2:2 .:1 g2:2 a2:2 g2:2 f#2:2 d#2:2', AM = 'a1:2 .:1 a1:2 .:1 c2:2 b1:2 .:1 a1:2 .:1 e2:2', CM = 'c2:2 .:1 c2:2 .:1 e2:2 g2:2 e2:2 c2:2 a#1:2',
        B1 = 'b1:2 .:1 b1:2 .:1 d#2:2 f#2:2 d#2:2 b1:2 f#1:2', B2 = 'b1:2 .:1 b1:2 .:1 a1:2 f#1:2 a1:2 b1:2 d#2:2', F1 = 'f1:2 .:1 f1:2 .:1 a1:2 c2:2 .:1 a1:2 .:1 f1:2', FO = 'f#1:2 .:1 f#1:2 .:1 a1:2 c2:2 .:1 a1:2 .:1 f#1:2';
      const up = s => s.replace(/([a-g]#?)(\d)/g, (_, n, o) => n + (+o + 1));
      const GALLOP = '.:2 $:1 $:1, $:2 $:1 $:1, .:2 $:1 $:1, $:2 $:1 $:1,', riffA = row(E1, E2, AM, E1, CM, B1, E1, B2), riffB = row(AM, E1, F1, E2, AM, FO, B1, B2);
      const wh = `e5:6 .:2 b4:2 e5:2 g5:4! | f#5:6 e5:2 b4:6 .:2 | c5:6 .:2 a4:2 c5:2 e5:4! | b4:12 .:4 | e5:6 .:2 e5:2 g5:2 c6:4! | b5:6 a5:2 f#5:4 d#5:4`;
      const STOMP = { kick: 'X.....X.X.......', clap: '....X.......X...' };
      return {
        I: { bars: 2, piano: row(E1, E2), bass: row(E1, E2), drums: { kick: 'X.....X.X.......', clap: '....X.......X...', tap: '................x.x.x.x.x.x.xxxx', crash: 'X...............................' } },
        A: { bars: 8, whistle: wh + ` | ~e5:3 f#5:3 g5:6! .:4 | f#5:8 .:8`, piano: riffA, bass: riffA, chord: lay(GALLOP, 'Em Em Am Em C B7 Em B7'), drums: { ...STOMP, tap: 'x.xxo.x.x.xxo.x.' }, gain: { chord: .8, tap: .7 } },
        A2: {
          bars: 8, whistle: wh + ` | ~g5:3! f#5:3 e5:6 .:4 | d#5:3 e5:3 f#5:8 .:2`,
          lead: `.:16 | .:16 | .:16 | .:4 l1 e5 g5 f#5 e5 d#5 e5 b4 g4 e4:4 | .:16 | .:16 | .:16 | .:16`,
          harm: `g4:3 b4:3 e5:4 .:6 | .:16 | e4:3 a4:3 c5:4 .:6 | .:16 | g4:3 c5:3 e5:4 .:6 | f#4:3 b4:3 d#5:4 .:6 | g4:3 b4:3 e5:4 .:6 | .:8 l1 b4 d#5 f#5 a5 b5 a5 f#5 d#5`,
          piano: riffA, bass: riffA, chord: lay(GALLOP, 'Em Em Am Em C B7 Em B7'), drums: { ...STOMP, snare: '..-.x.-...-.x.-o', hat: 'x.o.x.o.x.o.x.oo', tap: 'x.xxo.x.x.xxo.x.', crash: 'x'.padEnd(128, '.') }, gain: { chord: .8, tap: .5 },
        },
        B: {
          bars: 8,
          lead: `a4:3! c5:3 e5:4! d5:2 c5:4 | b4:3 g4:3 e4:6 .:4 | a4:3! c5:3 f5:4! e5:2 c5:4 | b4:10 .:6 | a4:3! c5:3 e5:4! d5:2 e5:4 | c5:3 e5:3 a5:4! g5:2 f#5:4 | d#5:3 f#5:3 b5:6! a5:4 | f#5:4 d#5:4 b4:4 .:4`,
          glock: `.:16 | .:8 e6:2 b5:2 g5:4 | .:16 | .:8 e6:2 b5:2 g5:4 | .:16 | .:16 | .:16 | .:16`,
          piano: riffB, bass: riffB, chord: lay(GALLOP, 'Am Em F Em Am F#o B7 B7'), drums: { kick: 'X.....X.X...x...', clap: '....X.......X...'.repeat(7) + '....X...X.X.XXXX', snare: '..-...-...-...oo', hat: 'x.oox.oox.oox.oo', tamb: '..o...o...o...o.', crash: 'x'.padEnd(128, '.') }, gain: { chord: .75 },
        },
        C: { // half time: stomps, low piano, the whistle creeps down by semitones
          bars: 8,
          whistle: `b4:14 .:2 | .:16 | a#4:14 .:2 | .:16 | a4:14 .:2 | .:16 | ~c5:6 b4:2 a4:4 f#4:4 | b4:12 .:4`,
          glock: `.:16 | .:4 b5:3 g5:3 e6:6 | .:16 | .:4 a#5:3 e6:3 g5:6 | .:16 | .:4 a5:3 e6:3 c6:6 | .:16 | .:16`,
          piano: `e2:4 .:12 | .:8 e2:2 .:1 g2:2 .:1 e2:2 | c#2:4 .:12 | .:8 c#2:2 .:1 g2:2 .:1 c#2:2 | c2:4 .:12 | .:8 c2:2 .:1 e2:2 .:1 c2:2 | a1:4 .:4 f#2:4 .:4 | b1:3 b1:3 b1:2 b1:2 a1:2 f#1:2 d#2:2`,
          bass: `e1:12 .:4 | .:8 e1:2 .:1 g1:2 .:1 e1:2 | c#2:12 .:4 | .:8 c#2:2 .:1 g1:2 .:1 c#2:2 | c2:12 .:4 | .:8 c2:2 .:1 e1:2 .:1 c2:2 | a1:8 f#1:8 | b1:3 b1:3 b1:2 b1:2 a1:2 f#1:2 d#2:2`,
          drums: { kick: 'X...............'.repeat(7) + 'X..X..X.X.X.X.X.', clap: '........X.......'.repeat(7) + '........X.X.XXXX', tap: 'x...x...x...x...'.repeat(6) + 'x.x.x.x.x.x.x.x.xxxxxxxxxxxxxxxx' }, gain: { tap: .8 },
        },
        B2: {
          bars: 8,
          whistle: `a4:3 c5:3 e5:4 .:6 | .:16 | a4:3 c5:3 f5:4 .:6 | .:4 e5:2 g5:2 b5:6! .:2 | c6:6! b5:2 a5:4 e5:4 | c6:6 b5:2 a5:4 f#5:4 | b5:14 .:2 | .:16`,
          lead: `a4:3! c5:3 e5:4! d5:2 c5:4 | b4:3 g4:3 e4:6 .:4 | a4:3! c5:3 f5:4! e5:2 c5:4 | b4:3 g4:3 e4:6 .:4 | l1 a4 c5 e5 c5 a4 c5 e5 c5 a4 c5 e5 c5 a4 c5 e5 g5 | a4 c5 f#5 c5 a4 c5 f#5 c5 a4 c5 f#5 c5 a4 c5 f#5 a5 | b4 d#5 f#5 d#5 b4 d#5 f#5 d#5 b4 d#5 f#5 a5 b5:4! | .:2 b4 d#5 f#5:4 b4 d#5 f#5 a5 b5:4!`,
          piano: riffB, bass: riffB, chord: lay(GALLOP, 'Am Em F Em Am F#o B7 B7'), drums: { kick: 'X.....X.X...x...'.repeat(7) + 'X...X...X.X.X.X.', clap: '....X.......X...'.repeat(7) + '....X...X...XXXX', snare: '..-...-...-...oo', hat: 'x.oox.oox.oox.oo', tamb: '..o.x.o...o.x.o.', crash: 'x'.padEnd(128, '.') }, gain: { chord: .75, lead: .9 },
        },
      };
    })(),
  };

  const page = {
    name: 'First Page', bpm: 94, trim: 1.35, swing: [2, .55], order: 'I |: A A2 B C',
    parts: {
      I: { bars: 2, arp: lay(PICK, 'G G'), drums: { ding: 'o'.padEnd(32, '.') } },
      A: {
        bars: 8,
        lead: `b4:3! d5:3 g5:8! .:2 | e5:3 d5:3 b4:8 .:2 | c5:3 e5:3 g5:6! a5:2 g5:2 | f#5:3 e5:3 d5:8 .:2 | b4:3! d5:3 g5:6! a5:2 b5:2 | a5:3 g5:3 e5:8 .:2 | c5:3 e5:3 d5:6! c5:2 b4:2 | g4:10 .:6`,
        arp: lay(PICK, 'G Em7 C D G Em7 C G'), bass: `g1:12 .:4 | e1:12 .:4 | c2:12 .:4 | d2:10 .:2 c2:2 a1:2 | g1:12 .:4 | e1:12 .:4 | c2:8 d2:8 | g1:10 .:2 a1:2 b1:2`,
        drums: { snap: '.'.repeat(64) + '....x.......x...'.repeat(4), tap: '.'.repeat(64) + 'x..x..x...x.x...'.repeat(4) }, gain: { arp: .9, tap: .5 },
      },
      A2: {
        bars: 8,
        lead: `b4:3! d5:3 g5:8! .:2 | e5:3 d5:3 b4:8 .:2 | c5:3 e5:3 g5:6! a5:2 g5:2 | f#5:3 e5:3 d5:8 .:2 | b4:3! d5:3 g5:6! a5:2 b5:2 | d6:3! b5:3 g5:8 .:2 | e5:3 g5:3 f#5:6 e5:2 d5:2 | g5:10 .:6`,
        glock: `.:16 | .:10 b5:2 e6:4 | .:16 | .:10 a5:2 d6:4 | .:16 | .:10 b5:2 g5:4 | .:16 | .:8 b5:2 d6:2 g6:4`,
        chord: lay('$:4 $:2 $:2, .:2 $:2 $:2 $:2,', 'G Em7 C D G Em7') + ' | ' + V.C + ':4 ' + V.C + ':4 ' + V.D + ':4 ' + V.D + ':2 ' + V.D + ':2, | ' + V.G + ':4 ' + V.G + ':2 ' + V.G + ':2, .:2 ' + V.G + ':2 ' + V.G + ':4',
        bass: `g1:3 .:3 d2:2 g1:4 .:2 f#1:2 | e1:3 .:3 b1:2 e1:4 .:2 b1:2 | c2:3 .:3 g1:2 c2:4 b1:2 c2:2 | d2:3 .:3 a1:2 d2:4 c2:2 a1:2 | g1:3 .:3 d2:2 g1:4 .:2 f#1:2 | e1:3 .:3 b1:2 e1:4 .:2 b1:2 | c2:3 .:3 c2:2 d2:4 .:2 f#1:2 | g1:6 .:2 g1:2 .:2 a1:2 b1:2`,
        drums: { kick: 'x.....x.x.......', snap: '....x.......x...', hat: 'o.-.o.-.o.-.o.-o' },
      },
      B: {
        bars: 8,
        whistle: `e5:6 g5:2 c6:6! b5:2 | g5:4 a5:2 b5:2 d5:6 .:2 | c5:6 e5:2 a5:6! g5:2 | f#5:4 g5:2 a5:2 d5:6 .:2 | e5:6 g5:2 c6:6! d6:2 | b5:4 a5:2 g5:2 d6:6! .:2 | c6:4 b5:2 a5:2 f#5:4 a5:4 | g5:12 .:4`,
        lead: `.:16 | .:10 g4:2, b4:2, d5:2, | .:16 | .:10 a4:2, d5:2, f#5:2, | .:16 | .:10 d5:2, b4:2, g4:2, | .:16 | b4:3 d5:3 g5:4 .:6`,
        chord: lay('$:4 $:2 $:2, $:2 $:2, $:2 $:2,', 'C G Am7 D C G') + ' | ' + V.Am7 + ':4 ' + V.Am7 + ':4 ' + V.D + ':4 ' + V.D + ':2 ' + V.D + ':2, | ' + V.G + ':4 ' + V.G + ':2 ' + V.G + ':2, .:8',
        bass: `c2:3 .:1 c2:2 g1:2 c2:4 e2:2 c2:2 | b1:3 .:1 b1:2 d2:2 g1:4 b1:4 | a1:3 .:1 a1:2 e1:2 a1:4 c2:2 a1:2 | d2:3 .:1 d2:2 a1:2 d2:4 .:4 | c2:3 .:1 c2:2 g1:2 c2:4 e2:2 c2:2 | b1:3 .:1 b1:2 d2:2 g1:4 b1:4 | a1:6 .:2 d2:4 c2:2 a1:2 | g1:8 .:8`,
        drums: { kick: 'x.....x.x.....-.', snare: '....o..-....o..-', clap: '....o.......o...', hat: 'x.-oo.-ox.-oo.-o', crash: 'o'.padEnd(128, '.') },
        gain: { chord: .85 },
      },
      C: { // back to one kid and one kalimba
        bars: 4, lead: `.:16 | e5:3, d5:3, b4:8, .:2 | .:16 | eb5:3, d5:3, c5:6, .:4`, glock: `.:16 | .:16 | .:8 c6:2 d6:2 e6:4 | .:16`, arp: lay(PICK, 'C Em7 C Cm6'), bass: `c2:12 .:4 | e1:12 .:4 | c2:12 .:4 | c2:8 .:8`, drums: { tap: 'x..x..x...x.x...', ding: 'o'.padEnd(64, '.') }, gain: { tap: .5 },
      },
    },
  };

  const star = {
    name: 'Gold Star', bpm: 128, trim: .8, once: true, order: 'A',
    parts: { A: { bars: 3, lead: `d5:2! d5:1 d5:1 g5:3! a5:1 b5:2 g5:2 c6:2! b5:2 | d6:3! b5:3 g5:4 .:6 | .:16`, harm: `b4:2 b4:1 b4:1 d5:3 d5:1 g5:2 d5:2 e5:2 g5:2 | f#5:3 g5:3 d5:4 .:6 | .:16`, whistle: `.:16 | ~g5:3 a5:3 b5:12! .:14`, glock: `.:16 | .:6 g5:1 b5:1 d6:1 g6:7 | .:16`,
      chord: `${V.G}:4 ${V.G}:2 ${V.G}:2, ${V.G}:2 ${V.G}:2, ${V.C}:2 ${V.C}:2, | ${V.D}:3 ${V.D}:3 ${V.G}:14 .:12`, bass: `g1:4 g1:4 b1:4 c2:4 | d2:3 d2:3 g1:14 .:12`, drums: { kick: 'X...x...x...x.x.X..X..X.........................', clap: '....x.......x.xxX..X..X.........................', hat: 'x.oox.oox.oox.oo................................', crash: '......................X.........................' } } },
  };
  const snapped = {
    name: 'Broken Lead', bpm: 104, once: true, order: 'A',
    parts: { A: { bars: 2, whistle: `g5:3 ~f#5:3 ~eb5:8 .:2 | .:4 c5:3 ~b4:3 ~a4:6`, lead: `.:10 g5:2, eb5:2, c5:2, | a4:8, .:8`, chord: `${V.G}:6 ${V.Cm6}:10 | ${V.Dsus}:4 .:4 ${V.D}:8`, piano: `g2:6 c2:10 | d2:16`, bass: `g1:6 c2:10 | d2:16`, drums: { kick: 'X.....x...............x.........', tap: '................x.....x.........' , ding: '......................o.........' } } },
  };


  Sound.band(0, {
    trim: 1.1,
    room: [.9, .5],
    echo: { steps: 3, fb: .22, tone: 2200 },
    loose: .007,
    banks: ['A_kalimba', 'A_nylon', 'A_bass', 'A_piano', 'A_glock', 'A_desk', 'A_ring'],
    mix: {
      lead: { vol: 1, pan: .04, verb: .16, echo: .08 }, harm: { vol: 1, pan: .3, verb: .2 }, whistle: { vol: 1, pan: -.08, verb: .3, echo: .1 }, glock: { vol: 1, pan: .38, verb: .3 },
      chord: { vol: 1, pan: -.34, verb: .14 }, arp: { vol: 1, pan: .36, verb: .16 }, piano: { vol: 1, pan: -.15, verb: .14 }, bass: { vol: 1, verb: .04 },
      kick: { vol: 1, verb: .05 }, snare: { vol: 1, pan: .05, verb: .16 }, clap: { vol: 1, pan: -.12, verb: .22 }, snap: { vol: 1, pan: .2, verb: .25 }, hat: { vol: 1, pan: .28, verb: .08 },
      tap: { vol: 1, pan: -.42, verb: .16 }, tamb: { vol: 1, pan: -.25, verb: .15 }, crash: { vol: 1, pan: .2, verb: .15 }, ding: { vol: 1, pan: .2, verb: .3 },
    },
    inst,
    songs: { title: page, garage: rainy, level: [wings, margin], boss: redpen, clear: star, dead: snapped },
  });
}
