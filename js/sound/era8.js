// Pack 8, Vector: a 1979 arcade cabinet with a few analogue circuits. Mono. One buzzy voice, a heartbeat, a creeping bass,
// noise. The songs work by adding one thing at a time, and by doubling the heartbeat when it gets serious.
{
  const { mtof, rand, env, hit, sweep, vibrato, blip, hiss } = Sound.K;

  // one oscillator through a filter that closes after the attack: the only recipe this machine knows
  function buzz(v, wave, t, dur, m, vol, q, o) {
    const f = mtof(m), g = v.gain(0, v.out), end = env(g.gain, t, vol, o.a || .004, o.d || .2, o.sus ?? .7, Math.max(.03, dur - .02), o.r || .08);
    const lp = v.filter('lowpass', o.lo, o.q || 4, g), n = v.osc(wave, f, t, end + .02, lp);
    lp.frequency.setValueAtTime(o.hi, t); lp.frequency.setTargetAtTime(o.lo, t + (o.a || 0), o.shut || .09);
    if (q.from) { n.frequency.setValueAtTime(mtof(q.from), t); n.frequency.setTargetAtTime(f, t, o.glide || .035); }
    return { n, end, lp };
  }

  const inst = {
    lead(v, t, dur, m, vel, q) {
      const f = mtof(m), b = buzz(v, 'sawtooth', t, dur, m, .2 * vel, q, { a: .012, d: .5, sus: .75, lo: Math.min(2600, f * 3.2), hi: Math.min(4200, f * 6), shut: .16, q: 3, r: .16, glide: .045 });
      if (dur > .35) vibrato(v, b.n, t, b.end, 5.1, 16, .3);
    },
    low(v, t, dur, m, vel, q) { buzz(v, Sound.K.R.p25, t, dur, m, .17 * vel, q, { a: .01, d: .6, sus: .6, lo: 700, hi: 2000, shut: .25, q: 5, r: .2, glide: .06 }); },
    bass(v, t, dur, m, vel, q) {
      buzz(v, 'sawtooth', t, dur, m, .24 * vel, q, { d: .18, sus: .55, lo: 190 + m, hi: 520 + 420 * vel, shut: .07, q: 5, r: .05 });
      const g = v.gain(0, v.out); v.osc('triangle', mtof(m), t, env(g.gain, t, .15 * vel, .004, .2, .8, Math.max(.03, dur - .02), .05), g);
    },
    chord(v, t, dur, ms, vel) { // a drone, slow to open
      const g = v.gain(0, v.out), a = Math.min(.5, dur * .3), end = env(g.gain, t, .055 * vel, a, .4, .9, dur - .05, .4), lp = v.filter('lowpass', 300, 2, g);
      lp.frequency.setValueAtTime(260, t); lp.frequency.linearRampToValueAtTime(900, t + dur * .6); lp.frequency.linearRampToValueAtTime(350, end);
      ms.forEach((m, i) => v.osc('sawtooth', mtof(m) * (1 + (i - 1) * .0016), t, end, lp));
    },
    arp(v, t, dur, m, vel, q) { buzz(v, 'square', t, Math.min(dur, .16), m, .12 * vel, q, { d: .1, sus: .2, lo: 500, hi: 1900, shut: .04, q: 3, r: .06 }); },
    seq(v, t, dur, m, vel, q) { const x = q.x; buzz(v, 'sawtooth', t, Math.min(dur, .14), m, (.06 + .05 * x) * vel, q, { d: .12, sus: .25, lo: 250 + 500 * x, hi: 500 + 3000 * x, shut: .05, q: 7, r: .06 }); }, // the filter opens through the part
    ping(v, t, dur, m, vel) { const g = v.gain(0, v.out), o = v.osc('sine', mtof(m), t, hit(g.gain, t, .22 * vel, .7, .002), g); sweep(o.frequency, t, mtof(m) * 1.02, mtof(m), .05); },
    siren(v, t, dur, m, vel) { // the alarm circuit: a slow oscillator bends a fast one
      const g = v.gain(0, v.out), end = env(g.gain, t, .1 * vel, .15, .3, .9, dur - .1, .3), lp = v.filter('lowpass', 1500, 2, g), o = v.osc('square', mtof(m), t, end, lp), k = v.gain(190, o.detune);
      v.osc('triangle', 1.6, t, end, k);
    },
    wind(v, t, dur, m, vel) { // filtered noise that rises and falls
      const g = v.gain(0, v.out), f = v.filter('bandpass', 400, 3, g), end = t + dur;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3 * vel, t + dur * .6); g.gain.linearRampToValueAtTime(0, end);
      f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(1500, t + dur * .65); f.frequency.exponentialRampToValueAtTime(320, end);
      v.noise(Sound.K.R.white, t, end, f);
    },
    kick(v, t, dur, m, vel) { // the heart
      const g = v.gain(0, v.out), o = v.osc('triangle', 110, t, hit(g.gain, t, .62 * vel, .17, .003), g);
      sweep(o.frequency, t, 108, 46, .07);
      blip(v, 'triangle', t, 420, 180, .035, .3 * vel, v.out); // a click for speakers with no bass
    },
    snare(v, t, dur, m, vel) { hiss(v, Sound.K.R.white, t, vel < .7 ? .06 : .16, 1.15 * vel, 'bandpass', 1900, 1100, .8, v.out); },
    hat(v, t, dur, m, vel) { hiss(v, Sound.K.R.white, t, vel > 1.1 ? .13 : .032, .62 * vel, 'highpass', 4400, 4400, .7, v.out); },
    crash(v, t, dur, m, vel) { hiss(v, Sound.K.R.white, t, 1.3, .7 * vel, 'lowpass', 4600, 260, 1, v.out); },
  };
  inst.chord.poly = true;

  // ---- writing helpers
  const row = (...x) => x.join(' | '), bars = (...x) => x.map(([s, n]) => s.repeat(n)).join('');
  // creeping bass: root:tail1:tail2 for each bar
  const CREEP = r => r.split(' ').map(c => { const [a, x, y] = c.split('/'); return `${a}:2 .:1 ${a}:1, ${a}:2 .:2 ${a}:2 .:1 ${a}:1, ${x || a}:2 ${y || a}:2`; }).join(' | ');
  const T = { Dm: 'd4 a4 f4', Bb: 'd4 bb4 f4', Gm: 'd4 bb4 g4', A: 'c#4 a4 e4', Eb: 'eb4 bb4 g4', Cm: 'c4 g4 eb4', F: 'c4 a4 f4', Fsm: 'f#3 c#4 a4', D: 'f#3 d4 a4', Bm: 'f#3 d4 b4', Cs: 'f3 c#4 b4', AM: 'e3 c#4 a4', E: 'e3 b3 g#4', Ab: 'c4 ab4 eb4', Fm: 'c4 ab4 f4', G7: 'b3 f4 g4', Em: 'e4 b4 g4', FF: 'f4 c5 a4', Am: 'e4 c5 a4', B7: 'd#4 a4 b4', C: 'e4 c5 g4', Fsd: 'f#4 c5 a4' };
  const lay = (pat, r) => r.split(' ').map(c => { const n = T[c].split(' '); return pat.replace(/%(\d)(\+?)/g, (_, i, o) => n[i - 1].replace(/\d/, d => +d + (o ? 1 : 0))); }).join(' | ');
  const SEQ = 'l1 %1 . %2 %3 . %2 %1+ . %1 . %2 %3 . %2 %3 .';
  const HEART = 'X.o.............', HEART2 = 'X.o.....X.o.....', HEART4 = 'X...x...X...x...', HEART8 = 'X.x.x.x.X.x.x.x.';

  const orbit = {
    name: 'Dead Reckoning', bpm: 116, order: 'I |: P A A2 B C D A2',
    parts: (() => {
      const cr = row(CREEP('d2/f2/e2 d2/f2/a2 bb1/d2/c2 bb1/f2/d2 g1/bb1/a1 g1/d2/bb1 a1/c#2/bb1 a1/e2/c#2'));
      const tune = `a4:6! .:2 d5:4 ~c5:2 a4:2 | f4:10 .:2 e4:2 f4:2 | d5:6! .:2 f5:4 ~e5:2 d5:2 | bb4:10 .:6 | bb4:4 a4:2 g4:6 .:2 bb4:2 | d5:6 ~c5:2 bb4:8 | c#5:6! ~bb4:2 a4:8 | e5:3 c#5:3 a4:6 .:4`;
      return {
        I: { bars: 2, drums: { kick: HEART2 }, bass: `.:16 | .:12 d2:2, e2:2,`, ping: `.:16 | a5:16` },
        P: { bars: 4, bass: CREEP('d2/f2/e2 d2/f2/a2 d2/f2/e2 d2/c2/c#2'), drums: { kick: HEART2, hat: bars(['................', 2], ['....o.......o...', 2]) }, ping: `.:16 | a5:16 | .:16 | e5:16`, wind: `.:16 | .:16 | c4:32`.replace('c4:32', 'c4:16 | -:16') },
        A: { bars: 8, lead: tune, bass: cr, drums: { kick: HEART2, hat: '....o..-....o...', snare: bars(['................', 7], ['............o.xx', 1]) } },
        A2: { bars: 8, lead: tune.replace('e5:3 c#5:3 a4:6 .:4', 'e5:3 g5:3 ~a5:6! .:4'), arp: lay(SEQ, 'Dm Dm Bb Bb Gm Gm A A'), bass: cr, drums: { kick: HEART4, hat: '..x...x...x...x.', snare: bars(['............x...', 7], ['....x.......x.xx', 1]) } },
        B: { // the second flat pulls down, the heart doubles
          bars: 8,
          lead: `g5:6! ~f5:2 eb5:4 bb4:4 | ~a4:10 .:2 d5:2 f5:2 | g5:6! ~f5:2 eb5:4 g5:4 | ~a5:10 .:6 | bb5:6! ~a5:2 g5:4 d5:4 | f5:6 ~eb5:2 c5:4 g4:4 | a4:3 c#5:3 e5:6! ~g5:4 | ~a5:10 .:6`,
          chord: '[eb3 g3 bb3]:16 | [d3 f3 a3]:16 | [eb3 g3 bb3]:16 | [d3 f3 a3]:16 | [g3 bb3 d4]:16 | [c3 eb3 g3]:16 | [a2 c#3 g3]:16 | -:16',
          bass: `l2 eb2 eb2 eb2, eb2 eb2 eb2, bb1 c2 | d2 d2 d2, d2 d2 d2, a1 c2 | eb2 eb2 eb2, eb2 eb2 eb2, g2 eb2 | d2 d2 d2, d2 d2 d2, f2 f#2 | g2 g2 g2, g2 g2 g2, f2 d2 | c2 c2 c2, c2 c2 c2, eb2 g2 | a1 a1 a1, a1 a1 a1, bb1 a1 | a1 a1 a1, a1 g1 a1 bb1 c#2`,
          drums: { kick: HEART4, snare: bars(['....X.......X...', 7], ['....X...x.x.xxXX', 1]), hat: 'o.x.o.x.o.x.o.xo', crash: 'x'.padEnd(128, '.') },
        },
        C: { // almost nothing left
          bars: 8,
          low: `.:16 | .:8 d3:2 f3:2 ~a3:4 | .:16 | .:8 d3:2 f3:2 ~ab3:4 | .:16 | .:8 d3:2 f3:2 ~g3:4 | .:16 | .:8 a3:2 g3:2 ~e3:4`,
          ping: `d6:16 | .:16 | c6:16 | .:16 | bb5:16 | .:16 | a5:16 | .:16`, chord: '[d3 a3]:16 | -:16 | [d3 ab3]:16 | -:16 | [d3 g3]:16 | -:16 | [c#3 a3]:16 | -:16',
          bass: `d2:4 .:12 | .:16 | bb1:4 .:12 | .:16 | g1:4 .:12 | .:16 | a1:4 .:12 | .:8 a1:2 .:2 a1:2 c#2:2`, wind: `.:16 | .:16 | c4:16 | -:16 | .:16 | .:16 | c4:16 | -:16`, drums: { kick: bars([HEART, 6], [HEART2, 2]) },
        },
        D: { // the filter opens, one layer after another
          bars: 8,
          seq: lay('l1 %1 %3 %2 %3 %1 %3 %2 %3 %1 %3 %2 %3 %1+ %3 %2 %3', 'Dm Dm Bb Bb Gm Gm A A'), bass: `.:16 | .:16 | bb1:2 .:6 bb1:2 .:6 | bb1:2 .:6 bb1:2 .:2 a1:2 .:2 | ` + CREEP('g1/bb1/a1 g1/d2/bb1 a1/c#2/bb1 a1/e2/c#2'),
          lead: `{.:16 |}*4 d5:14 .:2 | ~g5:14 .:2 | ~a5:16 | -:12 .:4`, drums: { kick: bars([HEART2, 2], [HEART4, 4], [HEART8, 2]), hat: bars(['................', 2], ['....o.......o...', 2], ['..o...o...o...o.', 2], ['o.x.o.x.o.x.o.x.', 2]), snare: bars(['................', 7], ['o.o.o.o.xoxoxxXX', 1]) },
        },
      };
    })(),
  };

  const radar = {
    name: 'Night Radar', bpm: 126, bar: 12, order: 'I |: A A2 B A3 C B2',
    parts: (() => {
      const WALK = r => r.split(' ').map(c => { const [a, f] = c.split('/'); return `${a}:2 .:2 ${a}:2 ${f}:2 .:2 ${a}:2,`; }).join(' | ');
      const RUN = 'l2 %1, %2 %3 %2, %1+ %2,', MIN = 'Fsm Fsm D D Bm Bm Cs Cs', MAJ = 'AM E Fsm D AM E Cs Cs', b1 = WALK('f#2/c#3 f#2/a2 d2/a2 d2/f#2 b1/f#2 b1/d2 c#2/g#2 c#2/f2'), b2 = WALK('a2/e2 e2/b2 f#2/c#3 d2/a2 a2/e2 e2/b2 c#2/g#2 c#2/b1');
      const tune = `c#5:6! ~b4:2 a4:4 | f#4:10 .:2 | a4:4 b4:2 ~c#5:6! | ~d5:8 a4:4 | b4:6! ~a4:2 f#4:4 | d5:8 ~c#5:2 b4:2 | ~c#5:12 | .:4 g#4:2 b4:2 ~c#5:2 f5:2`;
      return {
        I: { bars: 4, arp: lay(RUN, 'Fsm Fsm Fsm Fsm'), drums: { kick: 'X.o.........' } },
        A: { bars: 8, arp: lay(RUN, MIN), bass: b1, drums: { kick: 'X.o...X.....', hat: bars(['............', 4], ['....o...o...', 4]) }, ping: `{.:12 |}*3 f#5:12 | {.:12 |}*3 g#5:12` },
        A2: { bars: 8, arp: lay(RUN, MIN), bass: b1, lead: tune, drums: { kick: 'X.....X.....', hat: '..o.o.o.o.o.', snare: bars(['............', 7], ['......o.x.xx', 1]) }, gain: { arp: .75 } },
        B: { // daylight: the relative major
          bars: 8, lead: `e5:6! ~c#5:2 a4:2 c#5:2 | b4:8 ~g#4:4 | a4:4 c#5:2 ~f#5:6! | ~e5:4 d5:4 a4:4 | e5:6! ~c#5:2 e5:2 a5:2 | ~g#5:8! e5:4 | ~f5:6 c#5:2 ~g#4:4 | c#5:10 .:2`,
          arp: lay('l1 %1 . %2 . %3 %2 . %1+ . %3 %2 .', MAJ), bass: b2, drums: { kick: 'X...x.X...x.', snare: bars(['......X.....', 7], ['......X.x.xx', 1]), hat: 'o.x.o.x.o.xo', crash: 'x'.padEnd(96, '.') },
        },
        A3: { bars: 8, arp: lay('l1 %1 %3 %2 %3 %1+ %3 %1 %3 %2 %3 %1+ %3', MIN), bass: b1, lead: tune.replace('.:4 g#4:2 b4:2 ~c#5:2 f5:2', '.:4 g#4:2 b4:2 ~f5:4!'), low: `{.:12 |}*3 .:6 f#3:2 a3:2 ~d4:2 | {.:12 |}*3 .:12`, drums: { kick: 'X...x.X...x.', snare: '......x.....', hat: 'o.x.o.x.o.xo' }, gain: { arp: .8 } },
        C: { // the set goes quiet, a siren far off
          bars: 8, chord: '[f#2 c#3 a3]:12 | -:12 | [f2 c#3 g#3]:12 | -:12 | [e2 c#3 g3]:12 | -:12 | [d2 a2 f#3]:12 | [c#2 b2 f3]:12', siren: `.:12 | .:12 | c#5:12 | -:12 | .:12 | .:12 | c#5:12 | -:12`,
          ping: `c#6:12 | .:12 | b5:12 | .:12 | bb5:12 | .:12 | a5:12 | g#5:12`, bass: `f#2:2 .:10 | .:12 | f2:2 .:10 | .:12 | e2:2 .:10 | .:12 | d2:2 .:4 d2:2 .:4 | c#2:2 .:4 c#2:2 .:2 c#2:2`, drums: { kick: bars(['X.o.........', 6], ['X.o...X.o...', 1], ['X.x.X.x.X.x.', 1]), snare: bars(['............', 7], ['....o.o.xxXX', 1]) },
        },
        B2: {
          bars: 8, lead: `e5:6! ~c#5:2 a4:2 c#5:2 | b4:8 ~g#4:4 | a4:4 c#5:2 ~f#5:6! | ~a5:8! f#5:4 | e5:6! ~c#5:2 e5:2 a5:2 | ~b5:8! g#5:4 | ~f5:3 g#5:3 ~b5:6 | ~c#6:10! .:2`,
          arp: lay('l1 %1 . %2 . %3 %2 . %1+ . %3 %2 .', MAJ), bass: b2, drums: { kick: 'X.x.x.X.x.x.', snare: bars(['......X.....', 7], ['......X.xxXX', 1]), hat: 'o.x.o.x.o.xo', crash: 'x'.padEnd(96, '.') },
        },
      };
    })(),
  };

  const closing = {
    name: 'After Closing Time', bpm: 94, trim: 1.2, mix: { lead: { vol: 1.35, echo: .16, verb: .1 } }, swing: [2, .6], order: 'I |: A A2 B C',
    parts: (() => {
      const GR = r => r.split(' ').map(c => { const [a, f, w] = c.split('/'); return `${a}:3 .:3 ${a}:1, .:1 ${f}:3 .:1 ${a}:2 ${w}:2`; }).join(' | ');
      const bs = GR('c2/g2/bb1 c2/eb2/d2 f2/c2/f2 f2/a1/bb1 c2/g2/bb1 c2/eb2/c2 ab1/eb2/ab1 g1/d2/b1'), BR = { kick: 'X.....o.x.......', hat: '..o-..o-..o-..oo', snare: '....o.......o..-' };
      return {
        I: { bars: 2, bass: GR('c2/g2/bb1 c2/eb2/d2'), drums: { kick: HEART2 } },
        A: {
          bars: 8, bass: bs, drums: BR,
          lead: `.:4 g4:2, bb4:2, ~c5:5 .:1 bb4:2, | g4:3, eb4:1, f4:4, .:8 | .:4 a4:2, c5:2, ~d5:5 .:1 c5:2, | a4:3, g4:1, f4:4, .:8 | .:4 g4:2, bb4:2, ~c5:4 eb5:4 | ~d5:3, bb4:1, g4:6, .:6 | c5:3 bb4:1, ab4:4, c5:4 eb5:4 | ~d5:6 b4:2, g4:4, .:4`,
        },
        A2: {
          bars: 8, bass: bs, drums: { ...BR, kick: 'X.....o.x..o..o.' }, gain: { arp: .8 },
          lead: `.:4 g4:2, bb4:2, ~c5:5 .:1 bb4:2, | g4:3, eb4:1, f4:4, .:8 | .:4 a4:2, c5:2, ~d5:5 .:1 f5:2, | ~eb5:3, d5:1, c5:4, .:8 | .:4 g4:2, bb4:2, ~c5:4 eb5:4 | ~g5:3 f5:1, eb5:6, .:6 | c5:3 bb4:1, ab4:4, c5:4 eb5:4 | ~d5:3 b4:3, ~c5:6 .:4`,
          arp: lay('l2 . %1 . %3 . %2 . %3', 'Cm Cm F F Cm Cm Ab') + ' | l2 . b3 . f4 . g4 . eb4',
        },
        B: {
          bars: 8, chord: '[ab2 c3 g3]:16 | [bb2 d3 f3]:16 | [g2 bb2 f3]:16 | [c3 eb3 g3]:16 | [ab2 c3 g3]:16 | [f2 ab2 eb3]:16 | [g2 c3 f3]:16 | [g2 b2 f3]:16',
          bass: GR('ab1/eb2/g1 bb1/f2/a1 g1/d2/g1 c2/g2/bb1 ab1/eb2/g1 f1/c2/f1') + ' | g1:6 .:6 g1:4 | g1:6 .:2 b1:4 d2:4',
          lead: `c5:4 eb5:4 g5:6! ~f5:2 | d5:4 bb4:4 f5:6 .:2 | bb4:4 d5:4 f5:6! ~eb5:2 | ~c5:10 .:6 | c5:4 eb5:4 ~g5:4! ab5:2 g5:2 | f5:3 eb5:1 c5:8 .:4 | f5:3 eb5:1 c5:4 g4:4 c5:4 | ~b4:10 .:6`, drums: { ...BR, snare: '....x.......x..-', hat: 'o.o-o.o-o.o-o.oo' },
        },
        C: { // the machine plays to itself
          bars: 8, seq: lay('l2 %1 %3 %2 %3 %1+ %3 %2 %3', 'Cm Cm F F Cm Cm Ab G7'), ping: `.:16 | g5:16 | .:16 | a5:16 | .:16 | c6:16 | .:16 | b5:16`, bass: `c2:3 .:13 | c2:3 .:9 bb1:2, .:2 | f2:3 .:13 | f2:3 .:9 eb2:2, .:2 | c2:3 .:13 | c2:3 .:9 bb1:2, .:2 | ab1:3 .:13 | g1:3 .:9 b1:4,`,
          drums: { kick: HEART2, hat: bars(['................', 4], ['....o.......o...', 4]) },
        },
      };
    })(),
  };

  const shift = {
    name: 'Red Alert', bpm: 146, trim: .93, order: 'I |: A A2 B C A3 B',
    parts: (() => {
      const R = r => r.split(' ').map(c => { const [a, x, y] = c.split('/'); return `${a}:1 ${a}:1, .:1 ${a}:1 ${a}:1 ${a}:1, .:1 ${a}:1 ${a}:1 ${a}:1, .:1 ${a}:1 ${x}:2 ${y}:2`; }).join(' | ');
      const ba = R('e2/f2/e2 e2/bb1/b1 e2/f2/e2 e2/g2/f#2 f2/a2/g2 f2/c2/f2 b1/d#2/f#2 b1/a1/f#2'), bb = R('a1/c2/b1 a1/e2/c2 c2/e2/g2 b1/d#2/f#2 a1/c2/e2 f#2/c2/a1 b1/f#1/a1') + ' | b1:3 b1:3 b1:2 a1:2 f#1:2 a1:2 d#2:2';
      const hook = `e5:3! e5:3 ~f5:2 e5:4 b4:4 | bb4:6! ~b4:6 .:4 | e5:3! e5:3 ~f5:2 g5:4 e5:4 | ~bb5:8! ~b5:4 .:4 | a5:3! a5:3 ~g5:2 f5:4 c5:4 | f5:6 ~e5:2 c5:4 a4:4 | b4:3 d#5:3 ~f#5:6! a5:4 | ~f#5:4 d#5:4 b4:4 .:4`;
      return {
        I: { bars: 4, bass: R('e2/f2/e2 e2/f2/e2 e2/f2/e2 e2/bb1/b1'), drums: { kick: bars([HEART2, 2], [HEART4, 1], [HEART8, 1]), snare: bars(['................', 3], ['........x.x.xxXX', 1]) }, siren: `.:16 | .:16 | b4:16 | -:12 .:4` },
        A: { bars: 8, lead: hook, bass: ba, drums: { kick: HEART4, snare: bars(['............X...', 7], ['....X...x.x.xxXX', 1]), hat: '..x...x...x...x.', crash: 'X'.padEnd(128, '.') } },
        A2: { bars: 8, lead: hook, bass: ba, arp: lay('l1 %1 %3 %2 . %1+ . %2 %3 %1 %3 %2 . %1+ . %2 .', 'Em Em Em Em FF FF B7 B7'), drums: { kick: 'X...x..xX...x...', snare: bars(['....X.......X...', 7], ['X..X..X.X.X.XXXX', 1]), hat: 'o.x.o.x.o.x.o.xx' } },
        B: {
          bars: 8, lead: `c6:6! ~b5:2 a5:4 e5:4 | ~a5:8 .:4 a5:2 b5:2 | c6:4! ~g5:4 ~e6:6! ~d6:2 | ~b5:10 .:6 | c6:6! ~b5:2 a5:4 c6:4 | ~e6:6 ~d#6:2 c6:4 a5:4 | b5:3 a5:3 ~f#5:6 d#5:4 | ~b4:12 .:4`,
          chord: '[a2 e3 c4]:16 | -:16 | [g2 e3 c4]:16 | [f#2 d#3 b3]:16 | [a2 e3 c4]:16 | [f#2 e3 c4]:16 | [b2 f#3 a3]:16 | -:16', arp: lay('l1 %1 %2 %3 %1+ %2 %3 %1 %2 %3 %1+ %2 %3 %1 %2 %3 %2', 'Am Am C B7 Am Fsd B7 B7'), bass: bb,
          drums: { kick: HEART4, snare: bars(['....X.......X..o', 7], ['....X.X.X.X.XXXX', 1]), hat: 'x.x.x.x.x.x.x.X.', crash: 'X'.padEnd(64, '.') },
        },
        C: { // half time: the heart alone, then everything winds up again
          bars: 8, low: `e3:6! .:2 bb2:6 .:2 | .:16 | e3:6! .:2 ~c3:6 .:2 | .:16 | e3:4 f3:4 ~g3:6 .:2 | ab3:4 g3:4 ~f3:6 .:2 | ~b3:16 | -:12 .:4`, siren: `.:16 | bb4:12 .:4 | .:16 | b4:12 .:4 | .:16 | .:16 | b4:16 | -:14 .:2`,
          seq: `.:16 | .:16 | .:16 | .:16 | ` + lay('l1 %1 %3 %2 %3 %1 %3 %2 %3 %1 %3 %2 %3 %1 %3 %2 %3', 'Em FF B7 B7'), bass: `e1:8 .:8 | .:16 | e1:8 .:8 | .:16 | e2:2 .:6 e2:2 .:6 | f2:2 .:6 f2:2 .:6 | b1:2 .:2 b1:2 .:2 b1:2 .:2 b1:2 .:2 | l1 b1 b1 b1 b1 b1 b1 b1 b1 a1 a1 a1 a1 f#1 f#1 a1 a1`,
          drums: { kick: bars([HEART, 4], [HEART2, 2], [HEART4, 1], [HEART8, 1]), snare: bars(['................', 1], ['............o...', 5], ['....o...o...o.o.', 1], ['o.o.o.o.xxxxXXXX', 1]), hat: bars(['................', 4], ['..o...o...o...o.', 4]) },
        },
        A3: { bars: 8, lead: hook.replace('~f#5:4 d#5:4 b4:4 .:4', '~b5:4 a5:4 ~d#6:6! .:2'), low: `.:8 e3:4 b2:4 | .:8 bb2:4 b2:4 | .:8 e3:4 g3:4 | .:8 bb2:4 b2:4 | .:8 f3:4 c3:4 | .:8 a2:4 c3:4 | .:16 | .:16`, bass: ba, drums: { kick: 'X.x.X.x.X.x.X.x.', snare: bars(['....X.......X..o', 7], ['X.X.X.X.XxXxXXXX', 1]), hat: 'o.x.o.x.o.x.o.X.', crash: 'X'.padEnd(128, '.') } },
      };
    })(),
  };

  const tally = {
    name: 'Sector Safe', bpm: 132, once: true, order: 'A',
    parts: { A: { bars: 3, lead: `d5:2! f#5:1 a5:1 ~d6:4! c6:2 a5:2 ~bb5:4 | ~c6:4 e6:4 ~f#6:8! | -:4 .:12`, arp: `.:16 | .:8 l1 d5 a5 f#5 a5 d6 a5 f#5 d5 | l1 a5 f#5 d5 a4 d5:4 .:8`, bass: `d2:4 d2:2 d2:2 f2:4 bb1:4 | c2:4 c2:4 d2:2 d2:1 d2:1 a2:2 d2:2 | d2:8 .:8`, drums: { kick: 'X...x.x.X...x...X...x...X...x...X...............', snare: '....X.......X.xx....X.x.X.......X...............', crash: '........................X.......................' } } },
  };
  const down = {
    name: 'Power Down', bpm: 112, once: true, order: 'A',
    parts: { A: { bars: 2, lead: `a5:2! ~ab5:2 ~g5:2 ~f5:4 ~d5:6 | .:2 ~c#5:4 ~d5:2 ~e5:6 .:2`, low: `a4:2 ~ab4:2 ~g4:2 ~f4:4 ~d4:6 | .:2 ~a3:14`, bass: `d2:10 bb1:6 | a1:14 .:2`, drums: { kick: 'X.x...X.x.......X.o.........o...', crash: 'X...............................' } } },
  };

  Sound.band(8, {
    trim: .92,
    room: [.8, .25],
    echo: { steps: 3, fb: .3, tone: 1500 },
    bus(K, input, out, own) { // a paper speaker behind a grille
      const c = K.R.ctx, sh = own(c.createWaveShaper()), hp = own(c.createBiquadFilter()), lp = own(c.createBiquadFilter()), mid = own(c.createBiquadFilter()), one = own(c.createGain()), u = new Float32Array(1025);
      for (let i = 0; i < 1025; i++) u[i] = Math.tanh((i / 512 - 1) * 1.5) / 1.5;
      sh.curve = u; hp.type = 'highpass'; hp.frequency.value = 48; lp.type = 'lowpass'; lp.frequency.value = 7000; lp.Q.value = .5; mid.type = 'peaking'; mid.frequency.value = 850; mid.Q.value = .7; mid.gain.value = 2;
      one.channelCount = 1; one.channelCountMode = 'explicit'; // mono
      input.connect(one); one.connect(sh); sh.connect(hp); hp.connect(mid); mid.connect(lp); lp.connect(out);
    },
    mix: { lead: { echo: .16, verb: .1 }, low: { echo: .1, verb: .08 }, arp: { echo: .12, duck: .25 }, seq: { echo: .18, duck: .25 }, ping: { echo: .35, verb: .3 }, siren: { verb: .3, vol: .8 }, wind: { verb: .15 }, chord: { duck: .3, verb: .1 }, bass: { duck: .35 }, snare: { vol: 2.4, verb: .08 }, hat: { vol: 1.9 }, crash: { vol: 1.8, verb: .12 } },
    inst,
    songs: { garage: closing, level: [orbit, radar], boss: shift, clear: tally, dead: down },
  });
}
