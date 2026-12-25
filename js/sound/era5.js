// 3D, 2001: a console that streams its music. Supersaws that breathe with the kick, an acid line, big beat drums and rock guitars.
{
  const { mtof, rand, env, hit, sweep, vibrato } = Sound.K;

  // Song helpers, as in era2.js: on(root, template) writes semitones as notes, put(template, chords…) fills in chords, x repeats.
  const NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
  const num = s => { const m = /^([a-g])([#b]?)(\d)$/.exec(s); return { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; };
  const on = (root, tpl) => tpl.replace(/(^|[\s[~])(-?\d+)(?=[\s:\]!,]|$)/g, (_, a, n) => { const k = num(root) + +n; return a + NAMES[k % 12] + (Math.floor(k / 12) - 1); });
  const put = (tpl, ...chords) => chords.map(c => tpl.replace(/%/g, '[' + c + ']')).join(' | ');
  const x = (s, n) => Array(n).fill(s).join(' ');
  const rest = n => Array(n).fill('.:16').join(' | ');

  // ---------------------------------------------------------------- instruments

  // Several detuned saws baked into one looped stereo recording, so a wide pad costs one source per note.
  const BASES = [61.5, 123.5, 247, 494, 988], baked = {};
  const saws = (ctx, base) => {
    const key = base + '/' + ctx.sampleRate; if (baked[key]) return baked[key];
    const sr = ctx.sampleRate, n = sr * 2, b = ctx.createBuffer(2, n, sr), L = b.getChannelData(0), R = b.getChannelData(1), c0 = Math.round(base * 2), wide = Math.max(1, Math.round(c0 * .0045));
    for (const [off, l, r] of [[0, .6, .6], [-wide, 1, .1], [wide, .1, 1], [-2 * wide + 1, .2, .9], [2 * wide - 1, .9, .2], [-3 * wide, .8, .1], [3 * wide + 1, .1, .8]]) {
      const dt = (c0 + off) / n; let p = Math.random();
      for (let i = 0; i < n; i++) {
        let y = 2 * p - 1; if (p < dt) { const u = p / dt; y -= u + u - u * u - 1; } else if (p > 1 - dt) { const u = (p - 1) / dt; y -= u * u + u + u + 1; }
        L[i] += y * l * .26; R[i] += y * r * .26; p += dt; if (p >= 1) p--;
      }
    }
    return baked[key] = b;
  };
  const stack = (v, m, t, end, dest) => { const f = mtof(m), base = BASES.find(b => b >= f * .98) || 988; return v.noise(saws(Sound.K.R.ctx, base), t, end, dest, f / (Math.round(base * 2) / 2)); };

  const lazy = f => { f.frequency.automationRate = 'k-rate'; return f; };   // filters move once per block, which is far cheaper
  const slide = (n, q, m, t, dur) => { if (q.from !== null) { n.detune.setValueAtTime((q.from - m) * 100, t); n.detune.linearRampToValueAtTime(0, t + Math.min(.08, dur / 2)); } };
  // In a rise (part R) the filters open from dark to bright, everywhere else they stand open.
  const openTo = (q, lo, hi) => (q.part === 'R' || q.part === 'I' ? lo * Math.pow(hi / lo, q.x) : hi);

  const inst = {
    lead(v, t, dur, m, vel, q) {
      const g = v.gain(0, v.out), f = lazy(v.filter('lowpass', openTo(q, 1200, 5200), .8, g)), end = env(g.gain, t, .36 * vel, .008, .3, .75, dur * .94, .1);
      const a = stack(v, m, t, end, f); slide(a, q, m, t, dur); if (dur > .4) vibrato(v, a, t, end, 5.6, 14, .25);
      const s = v.osc('square', mtof(m), t, end, v.gain(.16, f)); slide(s, q, m, t, dur);
    },
    solo(v, t, dur, m, vel, q) { const n = v.play('B_dist', m, t, dur, .42 * vel, { r: .08, a: .004 }); if (n) { slide(n, q, m, t, dur); if (dur > .32) vibrato(v, n, t, t + dur + .08, 5.8, 24, .18); } },
    chord(v, t, dur, ms, vel, q) {
      const g = v.gain(0, v.out), top = openTo(q, 380, 4600), f = lazy(v.filter('lowpass', top, 1, g)), end = env(g.gain, t, .17 * vel, .006, .35, .8, dur * .95, .09);
      sweep(f.frequency, t, top, top * .55, Math.max(.1, dur)); for (const m of ms) stack(v, m, t, end, f);
    },
    pad(v, t, dur, ms, vel, q) {
      const g = v.gain(0, v.out), f = lazy(v.filter('lowpass', 900, 1.2, g)), end = env(g.gain, t, .13 * vel, Math.min(.3, dur * .3), .5, .9, dur, .4), top = openTo(q, 500, 1700);
      f.frequency.setValueAtTime(top * .7, t); f.frequency.linearRampToValueAtTime(top, t + dur); for (const m of ms) stack(v, m, t, end, f);
    },
    bass(v, t, dur, m, vel, q) {
      const g = v.gain(0, v.out), f = lazy(v.filter('lowpass', 900, 2.5, g)), end = env(g.gain, t, .5 * vel, .004, .2, .6, dur * .9, .04), o = v.osc('sawtooth', mtof(m), t, end, f), s = v.osc('sine', mtof(m), t, end, v.gain(.9, g));
      sweep(f.frequency, t, 1500 * vel, 320, .16); slide(o, q, m, t, dur); slide(s, q, m, t, dur);
    },
    warm(v, t, dur, m, vel, q) {                          // round bass for the garage
      const g = v.gain(0, v.out), end = env(g.gain, t, .75 * vel, .006, .2, .7, dur * .93, .05), o = v.osc('sine', mtof(m), t, end, g), b = v.osc('triangle', 2 * mtof(m), t, end, v.gain(.28, g)); slide(o, q, m, t, dur); slide(b, q, m, t, dur);
    },
    acid(v, t, dur, m, vel, q) {                          // one saw, one screaming filter
      const g = v.gain(0, v.out), top = openTo(q, 700, 2600), f = lazy(v.filter('lowpass', 600, 13, g)), end = env(g.gain, t, .2 * vel, .003, .15, .7, dur * (q.from !== null ? 1 : .8), .03), o = v.osc('sawtooth', mtof(m), t, end, f);
      sweep(f.frequency, t, top * vel, 260, .17); slide(o, q, m, t, dur);
    },
    arp(v, t, dur, m, vel, q) { const g = v.gain(0, v.out), f = lazy(v.filter('lowpass', 2000, 3, g)), end = hit(g.gain, t, .26 * vel, .24, .003); sweep(f.frequency, t, openTo(q, 900, 3800) * vel, 500, .18); stack(v, m, t, end, f); },
    keys(v, t, dur, m, vel) { v.play('B_dx', m, t, dur, .55 * vel, { r: .18 }); },
    ep(v, t, dur, m, vel) { v.play('B_dx', m, t, dur, .4 * vel, { r: .12 }); },
    gl(v, t, dur, m, vel) { v.play('B_dist', m, t, Math.max(.05, dur * .9), .36 * vel, { r: .04, a: .003, cents: -6 }); },   // the same riff played twice, left and right
    gr(v, t, dur, m, vel) { v.play('B_dist', m, t + .011, Math.max(.05, dur * .9), .36 * vel, { r: .04, a: .003, cents: 7, start: .02 }); },
    kick(v, t, dur, m, vel) {
      const g = v.gain(0, v.out), o = v.osc('sine', 150, t, hit(g.gain, t, 1.05 * vel, .26), g); sweep(o.frequency, t, 260, 50, .07);
      v.play('B_drums', 'kick', t, .06, .5 * vel, { r: .03, rate: 1.9 });
    },
    snare(v, t, dur, m, vel) {
      if (vel < .5) { v.play('B_drums', 'ghost', t, .09, 1.1 * vel, { r: .04, rate: 1.15 }); return; }
      v.play('B_drums', 'snare', t, .22, .85 * vel, { r: .1, rate: 1.05 }); v.play('B_drums', 'crack', t, .12, .55 * vel, { r: .06, rate: 1.1 });
      const g = v.gain(0, v.out), f = v.filter('highpass', 1700, .5, g); v.noise(Sound.K.R.white, t, hit(g.gain, t, .22 * vel, .2), f);
    },
    clap(v, t, dur, m, vel) { v.play('B_drums', 'clap', t, .14, .9 * vel, { r: .08 }); const g = v.gain(0, v.out), f = v.filter('bandpass', 1900, .8, g); v.noise(Sound.K.R.white, t, hit(g.gain, t, .5 * vel, .15), f); },
    hat(v, t, dur, m, vel) { v.play('B_drums', vel > .8 ? 'hat' : 'hat2', t, .05, .7 * vel, { r: .03, rate: 1.12 }); },
    open(v, t, dur, m, vel) { v.play('B_drums', 'open', t, .13, .6 * vel, { r: .06, rate: 1.1 }); },
    ride(v, t, dur, m, vel) { v.play('B_cym', 'ride', t, .25, .6 * vel, { r: .2, rate: 1.25 }); },
    crash(v, t, dur, m, vel) { v.play('B_cym', 'crash', t, 1.8, .8 * vel, { r: .6 }); },
    tom(v, t, dur, m, vel, q) { const k = q.beat % 4 < 2; v.play('B_drums', k ? 'tomh' : 'toml', t, .4, .95 * vel, { r: .12, rate: k ? 1.1 : .95 }); },
    side(v, t, dur, m, vel) { v.play('B_drums', 'side', t, .09, .9 * vel, { r: .05, rate: 1.25 }); },
    shake(v, t, dur, m, vel) { v.play('B_drums', 'shake', t, .1, .8 * vel, { r: .04, rate: 1.1 }); },
    // Noise that climbs for as long as its note, any pitch.
    rise(v, t, dur, m, vel) { const g = v.gain(0, v.out), f = lazy(v.filter('bandpass', 400, 1.2, g)); g.gain.setValueAtTime(.002, t); g.gain.exponentialRampToValueAtTime(.3 * vel, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + .03); sweep(f.frequency, t, 350, 6500, dur); v.noise(Sound.K.R.white, t, t + dur + .04, f); },
    fall(v, t, dur, m, vel) { const g = v.gain(0, v.out), f = lazy(v.filter('bandpass', 5000, .9, g)), end = hit(g.gain, t, .22 * vel, dur, .004); sweep(f.frequency, t, 6000, 300, dur); v.noise(Sound.K.R.white, t, end, f); },
  };
  inst.chord.poly = inst.pad.poly = true;

  const guitars = s => ({ gl: s, gr: s });
  const FOUR = 'x...x...x...x...', no = n => '.'.repeat(n * 16);

  // ---------------------------------------------------------------- level 1: trance with rock guitars

  const F = 'a3 c4 f4', G = 'b3 d4 g4', AMI = 'a3 c4 e4', C = 'g3 c4 e4', DMI = 'a3 d4 f4', EMI = 'g3 b3 e4', E = 'g#3 b3 e4';
  const pulse = '%:2! .:1 %:2 .:1 %:2 .:1 %:2 .:1 %:2! .:2', roll = r => on(r, x('.:1 0:1, 0:1 0:1!', 3) + ' .:1 0:1, 12:1 0:1'), eight = r => on(r, '0:2! 0:1, 0:1 0:2 0:1, 0:1 0:2! 0:1, 0:1 0:2 12:1 0:1');
  const chug = (r, end) => on(r, '[0 7]:3! .:1 0:1 0:1 .:2 [0 7]:2! .:1 0:1 ' + (end || '0:1 0:1 .:2'));
  const runA = ['a1', 'a1', 'f1', 'g1', 'a1', 'a1', 'd2', 'e2'], riffA = [chug('a2'), chug('a2', '[3 10]:2 [2 9]:2'), chug('f2'), chug('g2'), chug('a2'), chug('a2', '[3 10]:2 [2 9]:2'), chug('d3'), chug('e2', '[0 7]:4')].join(' | ');
  const DROP = [F, G, AMI, AMI, F, G], dropBass = ['f1', 'g1', 'a1', 'c2', 'f1', 'g1'].map(roll).join(' | ') + ' | ' + on('c2', '.:1 0:1, 0:1 0:1! .:1 0:1, 0:1 0:1!') + ' ' + on('g#1', '.:1 0:1, 0:1 0:1! .:1 0:1, 0:1 0:1!') + ' | ' + roll('a1');
  const trip = c => put('%:3! %:3 %:2', c);

  const level0 = {
    name: 'Afterglow', bpm: 142, order: 'I |: A A2 R B B2 C',
    parts: {
      I: { bars: 8, arp: x('l2 a4! e4 c5 e4, a4 e4, e5 c5, | l2 a4! e4 c5 e4, b4 e4, d5 b4, | l2 a4! f4 c5 f4, a4 f4, e5 c5, | l2 b4! g4 d5 g4, b4 g4, g5 d5,', 2), chord: '.:64 | ' + put('%:16', AMI, AMI, F, G), gain: { chord: .7 }, bass: rest(4) + ' | ' + ['a1', 'a1', 'f1', 'g1'].map(roll).join(' | '),
        rise: 'c4:128', drums: { kick: FOUR.repeat(7) + 'x...x...........', open: no(2) + '..x...x...x...x.'.repeat(6), clap: no(4) + '....x.......x...'.repeat(3) + no(1), snare: no(7) + 'x.x.x.x.xxxxXXXX' } },
      A: { bars: 8,
        solo: `a4:4 e4:2 a4:2 b4:2 c5:4! b4:2 | a4:2 g4:2 e4:6 .:6 | f4:2 a4:2 c5:4 d5:2 c5:2 a4:4 | b4:3 a4:3 g4:6 .:4 | a4:4 e4:2 a4:2 b4:2 c5:2 d5:2 e5:2 | ~g5:4! e5:2 d5:2 c5:4 .:4 | d5:3 f5:3 e5:2 d5:2 c5:2 a4:4 | b4:4 g#4:4 b4:4 .:4`,
        ...guitars(riffA), bass: runA.map(eight).join(' | '),
        drums: { crash: 'x' + '.'.repeat(127), fall: 'x' + '.'.repeat(127), kick: 'X..x..x...x..x..X..x..x...x.x...', snare: '....X..-.-..X..-....X..-.-..X.-.', hat: 'x.o.x.o.x.o.x.o.' } },
      A2: { bars: 8,
        solo: `c5:4 a4:2 c5:2 e5:4! d5:2 c5:2 | b4:2 c5:2 a4:6 .:6 | a4:2 c5:2 f5:4! e5:2 c5:2 a4:4 | d5:3 b4:3 g4:6 .:4 | e5:4 c5:2 e5:2 a5:4! g5:2 e5:2 | g5:2 e5:2 d5:2 c5:4 .:6 | f5:3 e5:3 d5:2 a5:4 f5:4 | e5:4 g#5:4 b5:6! .:2`,
        chord: put('.:2 %:2 .:2 %:2 .:2 %:2 .:2 %:2', AMI, AMI, F, G, AMI, AMI, DMI, E), gain: { chord: .75 }, ...guitars(riffA), bass: runA.map(eight).join(' | '),
        drums: { crash: 'x' + '.'.repeat(127), kick: 'X...X..xX...X...X...X..xX...X.x.', snare: '....X.......X..-....X..-....X.-.'.repeat(3) + '....X..-....X..-XX..XX..XxXxXXXX', hat: 'x.o.x.o.x.o.x.o.', open: '..x...x...x...x.' } },
      R: { bars: 8,
        lead: 'a4:6 c5:6 e5:4 | d5:10 .:6 | c5:6 e5:6 a5:4 | g5:10 .:6 | f5:6 a5:6 c6:4 | b5:8 d5:8 | a5:8 ~g#5:8 | .:16', gain: { lead: .85 },
        pad: put('%:16', F, G, AMI, EMI, F, G) + ' [a3 b3 e4]:8 [g#3 b3 e4]:16 .:8', arp: '.:64 | l2 f4! c5 a4 c5, f5 c5, a4 c5, | l2 g4! d5 b4 d5, g5 d5, b4 d5, | l1 e4! e5 b4 e5 e4 e5 b4 e5 e4! e5 b4 e5 e4 e5 g#5 e5 | l1 e4! e5 b4 e5 e4 e5 g#4 b4 .:8',
        bass: 'f1:12 .:4 | g1:12 .:4 | a1:12 .:4 | e1:12 .:4 | f1:16 | g1:16 | e1:16 | e1:8 .:8', rise: '.:32 c4:88 .:8',
        drums: { crash: 'x' + '.'.repeat(127), fall: 'x' + '.'.repeat(127), clap: no(8), snare: no(4) + 'o...o...o...o...'.repeat(2) + 'x.x.x.x.x.x.x.x.' + 'xxxxxxXX' + '........', tom: no(7) + '..........xxx.xx' } },
      B: { bars: 8,
        lead: `a4:3 c5:3 e5:3 c5:3 a5:4! | g5:3 d5:3 b4:4 d5:2 g5:4 | e5:6 c5:3 a4:3 c5:2 d5:2 | e5:10 .:2 d5:2 c5:2 | a4:3 c5:3 f5:3 e5:3 c6:4! | b5:3 g5:3 d5:4 g5:2 b5:4 | g5:3 e5:3 c5:2 b4:3 e5:3 g#5:2 | a5:10! .:6`,
        chord: put(pulse, ...DROP) + ' | ' + trip(C) + ' ' + trip(E) + ' | ' + put(pulse, AMI), bass: dropBass, ...guitars(['f2', 'g2', 'a2', 'a2', 'f2', 'g2'].map(r => on(r, '[0 7]:14 .:2')).join(' | ') + ' | [c3 g3]:8 [e2 b2]:8 | [a2 e3]:14 .:2'), gain: { gl: .6, gr: .6 },
        drums: { crash: 'X' + '.'.repeat(63) + 'x' + '.'.repeat(63), fall: 'x' + '.'.repeat(127), kick: FOUR, clap: '....x.......x...', open: '..x...x...x...x.', hat: 'x-.ox-.ox-.ox-.o', snare: no(7) + '......x...x.xxXX' } },
      B2: { bars: 8,
        lead: `f5:3 a5:3 d5:3 f5:3 e5:4 | e5:3 g5:3 b4:4 e5:2 d5:4 | c5:3 f5:3 a5:4 c6:2! b5:2 a5:2 | b5:6 g5:3 d5:5 .:2 | a5:3 f5:3 d5:3 f5:3 a5:4! | g#5:6 b5:6! e5:4 | c6:3! a5:3 f5:2 b5:3 g5:3 d5:2 | e5:3 c5:3 a5:8! .:2`,
        chord: put(pulse, DMI, EMI, F, G, DMI, E) + ' | ' + trip(F) + ' ' + trip(G) + ' | ' + put(pulse, AMI), arp: x('l1 .:2 a5 e5 .:2 a5 e5 .:2 a5, e5, .:2 a5, e5,', 0) + 'l2 f5 a4, d5 a4, f5 a4, d5 a4, | l2 e5 b4, g4 b4, e5 b4, g5 b4, | l2 f5 c5, a4 c5, f5 c5, a5 c5, | l2 g5 d5, b4 d5, g5 d5, b4 d5, | l2 f5 a4, d5 a4, f5 a4, d5 a4, | l2 e5 b4, g#4 b4, e5 b4, g#5 b4, | l2 f5 c5, a4 c5, g5 d5, b4 d5, | l2 e5 c5, a4 c5, e5 c5, a4 c5,',
        bass: ['d2', 'e2', 'f1', 'g1', 'd2', 'e1'].map(roll).join(' | ') + ' | ' + on('f1', '.:1 0:1, 0:1 0:1! .:1 0:1, 0:1 0:1!') + ' ' + on('g1', '.:1 0:1, 0:1 0:1! .:1 0:1, 0:1 0:1!') + ' | ' + roll('a1'),
        drums: { crash: 'x' + '.'.repeat(127), kick: FOUR.repeat(7) + 'x...x...x.x.....', clap: '....x.......x...', open: '..x...x...x...x.', ride: 'x.o.x.o.x.o.x.o.', snare: no(3) + '..........x.x.xx' + no(3) + '........xx.xXXXX' } },
      C: { bars: 8,
        acid: x('l1 a2! a2 . a3 ~c3:2! a2 . a2 e3! . ~g3 a3! . a2 ~c3 | l1 a2! a2 . a3 ~d3:2! a2 . a2 e3! . ~d#3 d3! . c3 g2', 3) + ' | l1 f2! f2 . f3 ~a2:2! f2 . f2 c3! . ~e3 f3! . f2 a2 | l1 e2! e2 . e3 ~g#2:2! e2 . e2 b2! . ~d3 e3! . g#3 b3',
        ...guitars(`.:32 | [a2 e3]:2! .:14 | .:10 [c3 g3]:2! .:1 [d3 a3]:3! | ${x('[a2 e3]:3! .:3 [a2 e3]:2 .:2 [c3 g3]:2! .:1 [d3 a3]:3! | [a2 e3]:3! .:3 [a2 e3]:2 .:2 [g2 d3]:2! .:4', 1)} | [f2 c3]:3! .:3 [f2 c3]:2 .:2 [f2 c3]:2! .:4 | [e2 b2]:3! .:3 [e2 b2]:2 .:2 [e2 b2]:6!`), bass: rest(4) + ' | ' + ['a1', 'a1', 'f1', 'e1'].map(eight).join(' | '),
        drums: { crash: 'x' + '.'.repeat(63) + 'x' + '.'.repeat(63), kick: 'X..x..x...x..x..X.x...x...x.x...', snare: '....X..-.-..X..-....X..-.-..X.-.'.repeat(3) + '....X..-.-..X..-X.x.X.x.XXxxXXXX', hat: 'x.o.x.oox.o.x.oo', shake: '..x...x...x...x.' } },
    },
  };

  // ---------------------------------------------------------------- level 2: big beat

  const Bm = 'f#3 b3 d4', Ga = 'g3 b3 d4', Aa = 'a3 c#4 e4', Fsm = 'a3 c#4 f#4', Emi = 'g3 b3 e4', Da = 'f#3 a3 d4', Fs = 'a#3 c#4 f#4', Fs7 = 'a#3 c#4 e4';
  const strut = r => on(r, '[0 7]:3! .:1 [0 7]:2 .:2 [3 10]:2! [5 12]:2 .:1 [3 10]:1 [0 7]:2'), jab = r => on(r, '[0 7]:3! .:3 [0 7]:1 .:1 [0 7]:2! .:4 [0 7]:2');
  const strutA = [strut('b2'), strut('b2'), strut('b2'), strut('b2'), jab('b2'), jab('g2'), jab('a2'), on('f#2', '[0 7]:3! .:1 [0 7]:3! .:1 [0 7]:2 [0 7]:2 [0 7]:4!')].join(' | ');
  const walkA = [...Array(4).fill('b1:3 .:1 b1:2 .:2 d2:2! e2:2 .:1 d2:1 b1:2'), 'b1:3 .:3 b1:1 .:1 b1:2! .:2 b1:1 b1:1 a1:2', 'g1:3 .:3 g1:1 .:1 g1:2! .:2 g1:1 g1:1 b1:2', 'a1:3 .:3 a1:1 .:1 a1:2! .:2 a1:1 a1:1 c#2:2', 'f#1:3 .:1 f#1:3 .:1 f#1:2 g#1:2 a#1:4'].join(' | ');
  const BEAT = { kick: 'X..x..o.x.x...x.X..x..o...x..x..', snare: '....X..-.-..X..-....X..-.-..X.-.', hat: 'x.oox.oox.oox.oo' };
  const bounce = r => on(r, '.:2 0:2! .:2 0:2! .:2 0:2! .:1 0:1 12:2!');
  const sky = [Ga, Aa, Fsm, Bm, Emi, Aa, Da, Fs7], skyBass = ['g1', 'a1', 'f#1', 'b1', 'e2', 'a1', 'd2', 'f#1'].map(bounce).join(' | ');
  const squelch = 'l1 b2! . b2 b3 . ~d3:2! b2 | . b2 e3! . ~f#3 . d3 b2'.replace(' |', '');

  const level1 = {
    name: 'Chrome Horizon', bpm: 132, swing: [2, .54], order: 'I |: A A2 B C R B2', trim: 1.02,
    parts: {
      I: { bars: 4, acid: x(squelch, 4), ...guitars(rest(2) + ' | ' + x(strut('b2'), 2)), drums: { crash: 'x' + '.'.repeat(63), kick: 'X..x..o.x.x...x.'.repeat(2) + 'X..x..o.x.x...x.X.......X.......', snare: no(1) + '....X..-.-..X..-....X..-.-..X..-....X...x.xxXXXX', hat: BEAT.hat } },
      A: { bars: 8,
        solo: `b4:3 d5:3 e5:2 f#5:4! e5:2 d5:2 | e5:3 d5:3 b4:6 .:4 | a4:2 b4:2 d5:4 b4:2 a4:2 f#4:4 | b4:8 .:8 | b4:3 d5:3 e5:2 f#5:4 a5:4! | g5:3 f#5:3 e5:4 .:6 | e5:2 f#5:2 g5:4 f#5:2 e5:2 c#5:4 | d5:3 c#5:3 a#4:6 .:4`,
        ...guitars(strutA), bass: walkA, drums: { ...BEAT, crash: 'x' + '.'.repeat(127), fall: 'x' + '.'.repeat(127) } },
      A2: { bars: 8,
        solo: `f#5:3 e5:3 d5:2 b4:4 d5:2 e5:2 | f#5:3 a5:3 b5:6! .:4 | a5:3 f#5:3 e5:2 d5:4 b4:2 d5:2 | e5:2 d5:2 b4:6 .:6 | b4:3 d5:3 e5:2 f#5:4 b5:4! | a5:3 g5:3 d5:4 .:6 | e5:2 g5:2 a5:4 g5:2 e5:2 c#5:4 | c#5:3 e5:3 f#5:6! .:4`,
        acid: x(squelch, 5) + ' | l1 g2! . g2 g3 . ~b2:2! g2 . g2 d3! . ~g3 . b2 g2 | l1 a2! . a2 a3 . ~c#3:2! a2 . a2 e3! . ~g3 . e3 a2 | l1 f#2! . f#2 f#3 . ~a#2:2! f#2 . f#2 c#3! . ~e3 . c#3 a#2',
        ...guitars(strutA), bass: walkA, gain: { acid: .8 }, drums: { ...BEAT, open: '..............o.', shake: 'x.o.x.o.x.o.x.o.', crash: 'x' + '.'.repeat(127), snare: BEAT.snare.repeat(3) + '....X..-.-..X..-X..xX..xX.xxXXXX' } },
      B: { bars: 8,
        lead: `b4:2 d5:2 g5:6! f#5:3 d5:3 | e5:6 c#5:3 a4:3 .:2 c#5:2 | e5:3 c#5:3 a5:6! e5:4 | f#5:6 d5:4 b4:4 .:2 | g5:3 b5:3 d6:6! b5:4 | c#6:3 a5:3 e5:6 .:2 e5:2 | f#5:3 a5:3 d5:4 e5:2 f#5:4 | e5:4 c#5:4 a#4:6 .:2`,
        chord: put('%:3! .:1 %:2 .:2 %:2! .:1 %:2 .:1 %:2', ...sky), bass: skyBass, ...guitars(['g2', 'a2', 'f#2', 'b2', 'e2', 'a2', 'd3', 'f#2'].map(r => on(r, '[0 7]:12 .:4')).join(' | ')), gain: { gl: .55, gr: .55 },
        drums: { crash: 'X' + '.'.repeat(63) + 'x' + '.'.repeat(63), kick: 'x...x...x...x..x', snare: '....X.......X..-'.repeat(7) + '....X..-X.xxXXXX', open: '..x...x...x...x.', hat: 'x-.ox-.ox-.ox-.o' } },
      C: { bars: 8,
        ...guitars([strut('b2'), rest(1), strut('b2'), rest(1), strut('b2'), rest(1), strut('b2'), rest(1)].join(' | ')), bass: ['b1:3 .:1 b1:2 .:2 d2:2! e2:2 .:1 d2:1 b1:2', 'b1:2 .:14'].join(' | '),
        acid: `.:16 | ${squelch} | .:16 | l1 b2! . b2 b3 . ~d3:2! e3 . f3! f#3 . ~a3 . f#3 e3 | .:16 | ${squelch} | .:16 | l1 b2! b2 b3 b2 d3! b2 e3 b2 f3! b2 f#3 b2 a3! f#3 e3 d3`,
        solo: '.:16 | .:16 | .:16 | .:8 f#5:2 ~a5:2! f#5:2 e5:2 | .:16 | .:16 | .:16 | .:16', drums: { crash: 'x' + '.'.repeat(127), kick: 'X..x..o.x.x...x.X.............x.', snare: '....X..-.-..X..-....X..-....X.-.'.repeat(3) + '....X..-.-..X..-x.x.X.x.x.xxXXXX', hat: 'x.oox.oox.oox.oo', tom: no(1) + '......x...x.x.xx' + no(2) } },
      R: { bars: 8,
        keys: 'b4:2 d5:2 g5:8! f#5:4 | e5:6 c#5:10 | a4:2 c#5:2 e5:4 a5:8 | f#5:6 d5:10 | g5:6 e5:2 b5:8 | a5:6 e5:10 | f#5:6 a5:6 d5:4 | .:16', pad: put('%:16', ...sky.slice(0, 7)) + ' [a#3 c#4 f#4]:10 .:6',
        chord: no(0) + rest(4) + ' | ' + ['g3 b3 e4', 'a3 c#4 e4', 'f#3 a3 d4'].map(c => put('{%:2 .:2}*4', c)).join(' | ') + ' | {[a#3 c#4 e4]:1 .:1}*5 .:6', gain: { chord: .9 },
        bass: 'g1:12 .:4 | a1:12 .:4 | f#1:12 .:4 | b1:12 .:4 | e1:16 | a1:16 | d2:16 | f#1:10 .:6', rise: '.:64 c4:58 .:6',
        drums: { crash: 'x' + '.'.repeat(127), fall: 'x' + '.'.repeat(127), side: '....x.......x...'.repeat(4) + no(4), kick: no(4) + 'x...x...x...x...'.repeat(2) + 'x.x.x.x.x.x.x.x.' + no(1), snare: no(6) + 'x.x.x.x.x.x.x.x.xxxxxxxxXX......', tom: no(7) + '............x.xx' } },
    },
  };
  level1.parts.B2 = { ...level1.parts.B, lead: `b4:2 d5:2 g5:4! b5:4 a5:2 g5:2 | a5:6! e5:3 c#5:3 .:2 e5:2 | c#6:3! a5:3 f#5:6 e5:2 c#5:2 | d5:3 f#5:3 b5:6 .:4 | d6:6! b5:2 g5:4 b5:4 | c#6:3 b5:3 a5:6 .:2 e5:2 | f#5:3 a5:3 d6:4! c#6:2 a5:4 | a#5:3 c#6:3 f#5:6 .:4`,
    arp: 'l2 g5 d5, b4 d5, g5 d5, b4 d5, | l2 a5 e5, c#5 e5, a5 e5, c#5 e5, | l2 f#5 c#5, a4 c#5, f#5 c#5, a4 c#5, | l2 f#5 d5, b4 d5, f#5 d5, b4 d5, | l2 g5 e5, b4 e5, g5 e5, b4 e5, | l2 a5 e5, c#5 e5, a5 e5, c#5 e5, | l2 f#5 d5, a4 d5, f#5 d5, a4 d5, | l2 e5 c#5, a#4 c#5, e5 c#5, a#4 c#5,' };

  // ---------------------------------------------------------------- garage: two-step

  const Gb9 = 'f3 bb3 db4', F79 = 'eb3 a3 db4', Bb9 = 'ab3 c4 f4', DbA = 'f3 c4 eb4', Eb9 = 'gb3 bb3 f4', Ab13 = 'gb3 c4 f4', Db9 = 'f3 ab3 c4';
  const skip = '%:2 .:4 %:1, .:3 %:2 .:4', skip2 = (a, b) => put('%:2 .:4 %:1, .:1', a) + ' ' + put('.:2 %:2 .:4', b);
  const loungeC = put(skip, Gb9, F79, Bb9, DbA, Gb9) + ' | ' + skip2(Eb9, Ab13) + ' | ' + put(skip, Db9, F79);
  const loungeB = `gb1:4 .:2 gb1:1 .:3 db2:2 .:1 gb1:1 gb2:2! | f1:4 .:2 f1:1 .:3 c2:2 .:1 f1:1 a1:2 | bb1:4 .:2 bb1:1 .:3 f2:2 .:1 bb1:1 ab1:2 | ab1:4 .:2 ab1:1 .:3 eb2:2 .:1 ab1:1 f1:2 | gb1:4 .:2 gb1:1 .:3 db2:2 .:1 gb1:1 gb2:2! | eb2:4 .:2 eb2:1 .:1 ab1:4 .:2 c2:2 | db2:4 .:2 db2:1 .:3 ab1:2 .:1 db2:1 c2:2 | f1:4 .:2 f1:1 .:3 a1:2 .:1 c2:1 eb2:2`;
  const STEP = { kick: 'x.........x.....x......x..x.....', clap: '....x.......x...', hat: '..xo.ox...xo.oxo', side: '.......o.o......' };

  const garage = {
    name: 'Showroom', bpm: 130, swing: [2, .6], order: 'I |: A A2 B C', trim: 1.17,
    parts: {
      I: { bars: 4, ep: put(skip, Gb9, F79, Bb9, F79), warm: rest(2) + ' | ' + loungeB.split('|')[2] + '| f1:4 .:2 f1:1 .:3 a1:2 .:1 c2:1 eb2:2', drums: { hat: STEP.hat, clap: no(2) + STEP.clap.repeat(2), kick: no(2) + STEP.kick, shake: 'x.o.x.o.x.o.x.o.' } },
      A: { bars: 8,
        keys: `.:2 f4:2 ab4:1 bb4:3 db5:4! c5:2 bb4:2 | ab4:3 f4:3 eb4:4 .:2 f4:2 a4:2 | c5:3 bb4:1 .:2 f4:4 ab4:2 bb4:4 | ab4:6 .:2 f4:2 ab4:2 c5:4 | .:2 db5:2 eb5:1 f5:3! eb5:4 db5:2 bb4:2 | db5:3 bb4:3 gb4:2 c5:3 ab4:3 f4:2 | eb5:3 c5:3 ab4:6 .:4 | .:4 a4:2 db5:2 eb5:4 .:4`,
        ep: loungeC, warm: loungeB, drums: { ...STEP, crash: 'o' + '.'.repeat(127) } },
      A2: { bars: 8,
        keys: `.:2 f4:2 ab4:1 bb4:3 db5:2 f5:4! db5:2 | eb5:3 db5:3 a4:4 .:2 a4:2 db5:2 | c5:2 db5:1 c5:1 .:2 ab4:4 f4:2 ab4:4 | c5:3 eb5:3 ab5:4! .:6 | .:2 db5:2 eb5:1 f5:3 ab5:4! f5:2 db5:2 | bb4:3 db5:3 f5:2 eb5:3 c5:3 ab4:2 | c5:3 db5:1 eb5:2 c5:2 ab4:4 .:4 | .:16`,
        arp: rest(1) + ' | .:16 | .:16 | .:8 l1 c5 eb5 ab5 c6 . ab5 . eb5, | .:16 | .:16 | .:16 | .:4 l1 eb5 . db5 a4 . f4 . a4 db5 . eb5 .',
        pad: put('%:16', Gb9, F79, Bb9, DbA, Gb9) + ' [' + Eb9 + ']:8 [' + Ab13 + ']:8 ' + put('%:16', Db9, F79), ep: loungeC, warm: loungeB, gain: { ep: .8 }, drums: { ...STEP, open: '..............o.', shake: 'x.o.x.o.x.o.x.o.' } },
      B: { bars: 8,
        lead: `bb4:4 db5:4 f5:6! eb5:2 | eb5:3 c5:3 ab4:6 .:4 | ab4:4 c5:4 eb5:6 f5:2 | db5:10 .:6 | bb4:4 db5:4 gb5:6! f5:2 | f5:3 eb5:3 c5:6 .:2 ab4:2 | db5:3 c5:3 ab4:4 f4:2 ab4:4 | a4:4 db5:4 eb5:6 .:2`, gain: { lead: .7, pad: 1.1 },
        pad: put('%:16', 'gb3 bb3 f4', 'gb3 ab3 c4', 'ab3 c4 eb4', 'ab3 db4 f4', 'gb3 bb3 db4', 'gb3 c4 eb4', 'f3 ab3 c4', 'eb3 a3 db4'), ep: put('.:6 %:1 .:3 %:2, .:4', 'gb3 bb3 f4', 'gb3 ab3 c4', 'ab3 c4 eb4', 'ab3 db4 f4', 'gb3 bb3 db4', 'gb3 c4 eb4', 'f3 ab3 c4', 'eb3 a3 db4'),
        warm: `eb2:6 .:2 eb2:1 .:1 bb1:2 .:2 eb2:2 | ab1:6 .:2 ab1:1 .:1 eb2:2 .:2 ab1:2 | f1:6 .:2 f1:1 .:1 c2:2 .:2 f1:2 | bb1:6 .:2 bb1:1 .:1 f2:2 .:2 ab1:2 | gb1:6 .:2 gb1:1 .:1 db2:2 .:2 gb1:2 | ab1:6 .:2 ab1:1 .:1 eb2:2 .:2 ab1:2 | db2:6 .:2 db2:1 .:1 ab1:2 .:2 c2:2 | f1:6 .:2 f1:1 .:1 c2:2 .:2 eb2:2`,
        drums: { kick: 'x..x..x...x.....', clap: '....x.......x...', ride: 'x.o.x.o.x.o.x.o.', hat: '..-o..-o..-o..-o' } },
      C: { bars: 8,
        arp: x('l1 bb4! . f5, . db5 . ab5, bb4 . f5, . db5 . . ab4, .', 2) + ' | ' + x('l1 c5! . f5, . eb5 . ab5, c5 . f5, . eb5 . . ab4, .', 2) + ' | ' + x('l1 bb4! . f5, . db5 . ab5, bb4 . f5, . db5 . . ab4, .', 2) + ' | l1 a4! . eb5, . db5 . f5, a4 . eb5, . db5 . . f4, . | l1 a4! . eb5, . db5 . a5, . .:8',
        pad: `[${Gb9}]:32 [${Bb9}]:32 [${Gb9}]:32 [${F79}]:32`, keys: '.:16 | .:16 | .:16 | .:4 f5:2 eb5:2 c5:2 ab4:4 .:2 | .:16 | .:16 | .:16 | .:16', warm: 'gb1:12 .:20 | bb1:12 .:20 | gb1:12 .:20 | f1:12 .:4 | f1:6 .:2 f1:2 .:2 a1:2 c2:2',
        drums: { side: '....x.......x..o', shake: 'x.o.x.o.x.o.x.o.', kick: 'x.........x.....'.repeat(6) + 'x...x...x...x...x.......x.......', snare: no(7) + '....x...x.x.xxxx' } },
    },
  };

  // ---------------------------------------------------------------- boss: hard trance and detuned guitars

  const saw = on('c#2', '[0 7]:1! 0:1 0:2 .:1 0:1 [1 8]:2! 0:1 0:1 0:2 [6 13]:2! 5:1 1:1'), gallop = r => on(r, x('[0 7]:2! 0:1 0:1', 4)), ON = 'x.o.x.o.x.o.x.o.';
  const sawA = [saw, saw, saw, saw, gallop('a2'), gallop('g2'), gallop('f#2'), gallop('g#2')].join(' | '), sawBass = [...Array(4).fill('c#2:1! c#2:1 c#2:2 .:1 c#2:1 d2:2! c#2:1 c#2:1 c#2:2 g2:2! f#2:1 d2:1'), ...['a1', 'g1', 'f#1', 'g#1'].map(r => on(r, x('0:2! 0:1 0:1', 4)))].join(' | ');
  const CSM = 'g#3 c#4 e4', AM = 'a3 c#4 e4', FSM = 'a3 c#4 f#4', GS = 'g#3 c4 f#4', DM = 'a3 d4 f#4', storm = [CSM, AM, FSM, GS, CSM, AM, DM, GS], stormBass = ['c#2', 'a1', 'f#1', 'g#1', 'c#2', 'a1', 'd2', 'g#1'].map(roll).join(' | ');

  const boss = {
    name: 'Red Line', bpm: 158, order: 'I |: A A2 R B B2 C', trim: .96,
    parts: {
      I: { bars: 4, ...guitars(x(saw, 4)), bass: x(sawBass.split('|')[0], 4), rise: '.:32 c4:32', drums: { crash: 'x' + '.'.repeat(63), kick: 'X...............'.repeat(2) + 'X...X...X...X...X.X.X.X.........', snare: no(3) + '........xxxxXXXX', hat: no(1) + ON.repeat(3), tom: '............x.xx' + no(1) + '............x.xx' + no(1) } },
      A: { bars: 8,
        solo: `c#5:6 d5:2 c#5:4 g#4:4 | g5:3! f#5:3 d5:2 c#5:4 .:4 | c#5:6 d5:2 e5:4 g5:4! | f#5:3 d5:3 c#5:6 .:4 | e5:4 c#5:2 a4:2 e5:4 a5:4! | g5:4 d5:2 b4:2 d5:4 g5:4 | a5:4! g#5:2 f#5:2 c#5:6 .:2 | c5:4 d#5:4 f#5:4 g#5:4!`,
        ...guitars(sawA), bass: sawBass, gain: { gl: .85, gr: .85, bass: .85 }, drums: { crash: 'x' + '.'.repeat(127), fall: 'x' + '.'.repeat(127), kick: 'X.xx..x.x.xx..x.', snare: '....X.......X...'.repeat(7) + 'X...X...X.xxXXXX', hat: ON } },
      A2: { bars: 8,
        solo: `g#5:6! a5:2 g#5:4 e5:4 | g5:3 f#5:3 d5:2 c#5:4 .:4 | g#5:6 a5:2 b5:4 c#6:4! | b5:3 g5:3 g#5:6 .:4 | a5:4 e5:2 c#5:2 a5:4 c#6:4 | b5:4! g5:2 d5:2 b5:4 a5:4 | a5:4 g#5:2 f#5:2 c#5:6 .:2 | c5:4 d#5:4 f#5:4 g#5:4!`,
        ...guitars(sawA), acid: x('l1 c#3! c#3 c#4 c#3 ~e3 c#3 d3! c#3 c#4 c#3 g3! ~g#3 c#3 d3 c#3 b2', 4) + ' | ' + ['a2', 'g2', 'f#2', 'g#2'].map(r => on(r, 'l1 0! 0 12 0 ~3 0 7! 0 12 0 10! ~12 0 7 0 3'.replace(/3/g, r === 'f#2' ? '3' : '4'))).join(' | '), bass: sawBass, gain: { acid: .8, gl: .85, gr: .85, bass: .85 },
        drums: { crash: 'x' + '.'.repeat(63) + 'o' + '.'.repeat(63), kick: 'XoxoXoxoXoxoXoxo', snare: '....X.......X...'.repeat(7) + 'X...X...X.xxXXXX', ride: 'x...x...x...x...' } },
      R: { bars: 8,
        lead: 'c#5:6 e5:6 d#5:4 | e5:10 .:6 | f#5:6 a5:6 g#5:4 | c5:10 .:6 | e5:6 g#5:6 c#6:4! | a5:12 .:4 | a5:8 f#5:8 | .:16', pad: put('%:16', ...storm.slice(0, 7)) + ' [g#3 c4 f#4]:10 .:6',
        arp: '.:64 | ' + x('l1 c#5 g#4, e5 g#4, c#5 g#4, e5 g#4,', 2) + ' | ' + x('l1 c#5 a4, e5 a4, c#5 a4, e5 a4,', 2) + ' | ' + x('l1 d5 a4, f#5 a4, d5 a4, f#5 a4,', 2) + ' | l1 c5 g#4, f#5 g#4, c5 g#4, f#5 g#4, c5 g#4, .:6',
        bass: 'c#2:14 .:2 | a1:14 .:2 | f#1:14 .:2 | g#1:14 .:2 | c#2:16 | a1:16 | d2:16 | g#1:10 .:6', rise: '.:32 c4:90 .:6', drums: { crash: 'x' + '.'.repeat(127), fall: 'x' + '.'.repeat(127), kick: 'x' + '.'.repeat(63) + 'x.......x.......x...x...x...x...x.x.x.x.x.x.x.x.' + no(1), snare: no(5) + 'x...x...x...x...x.x.x.x.x.x.x.x.xxxxxxxxXX......', tom: no(7) + '............x.xx' } },
      B: { bars: 8,
        lead: `c#5:3 c#5:3 e5:2 d#5:4! c#5:4 | e5:3 c#5:3 a4:6 .:4 | f#5:3 f#5:3 a5:2 g#5:4! f#5:4 | g#5:6 f#5:2 d#5:4 c5:4 | e5:3 g#5:3 c#6:6! b5:4 | a5:3 c#6:3 e5:6 .:4 | f#5:4 a5:4 d6:6! c#6:2 | c6:4 g#5:4 d#5:4 f#5:4`,
        chord: put(pulse, ...storm), bass: stormBass, drums: { crash: 'X' + '.'.repeat(63) + 'x' + '.'.repeat(63), fall: 'x' + '.'.repeat(127), kick: FOUR, clap: '....x.......x...', open: '..x...x...x...x.', hat: 'xo.xxo.xxo.xxo.x', snare: no(7) + '......x.x.xxXXXX' } },
      C: { bars: 8,
        ...guitars(x('[c#2 g#2]:12! .:4 | [d2 a2]:12! .:4 | [c#2 g#2]:12! .:4 | [g2 d3]:8! [f#2 c#3]:4 [d2 a2]:4', 2)), bass: x('c#2:12 .:4 | d2:12 .:4 | c#2:12 .:4 | g1:8 f#1:4 d2:4', 2),
        solo: '.:16 | .:16 | .:4 g#4:4 c#5:4 d5:4 | ~f#5:12 .:4 | .:16 | .:8 f#5:2 g5:2 a5:4 | g#5:12! .:4 | g5:8 f#5:4 d5:4', arp: x('l2 c#5! g#4, d5 g#4, c#5 g#4, g5 g#4, | l2 d5! a4, f#5 a4, d5 a4, g5 a4,', 4), gain: { arp: .8 },
        drums: { kick: 'X.....x...x.....X..x......x.....', snare: '........X...............X.....-o'.repeat(3) + '........X...............X.xxXXXX', ride: 'x...x...x...x...', crash: 'x' + '.'.repeat(63) + 'x' + '.'.repeat(63), tom: no(3) + '..........x.x.xx' } },
    },
  };
  boss.parts.B2 = { ...boss.parts.B, lead: `g#5:3! g#5:3 c#6:2 b5:4 g#5:4 | a5:3 e5:3 c#5:6 .:4 | a5:3 a5:3 c#6:2 b5:4! a5:4 | c6:6! g#5:2 f#5:4 d#5:4 | c#6:3 b5:3 g#5:2 e5:4 g#5:4 | e5:3 a5:3 c#6:6! .:4 | d6:6! c#6:2 a5:4 f#5:4 | g#5:4 f#5:4 d#5:4 c5:4`,
    ...guitars(['c#3', 'a2', 'f#2', 'g#2', 'c#3', 'a2', 'd3', 'g#2'].map(gallop).join(' | ')), gain: { gl: .65, gr: .65 } };

  // ---------------------------------------------------------------- short pieces

  const clear = { name: 'New Record', bpm: 142, once: true, order: 'A', trim: .95, parts: { A: { bars: 3,
    lead: 'e5:2 a5:2 e5:1 a5:1 c6:4! b5:3 g5:3 | ~c#6:3! b5:3 a5:14 .:12', chord: `[${F}]:3! .:1 [${F}]:2 .:2 [${G}]:3! .:1 [${G}]:3 .:1 | [a3 c#4 e4]:3! .:3 [a3 c#4 e4]:16 .:10`, bass: 'f1:4 f1:2 .:2 g1:4 g1:2 .:2 | a1:3 .:3 a1:16 .:10', ...guitars('[f2 c3]:7! .:1 [g2 d3]:7! .:1 | [a2 e3]:3! .:3 [a2 e3]:16 .:10'),
    drums: { crash: 'x.....................X' + '.'.repeat(25), kick: 'X...X...X...X.x.X..x..X' + '.'.repeat(25), snare: '....X...X.xxXXXXX..X' + '.'.repeat(28), fall: no(1) + '......x.........' + no(1) } } } };
  const dead = { name: 'Power Down', bpm: 120, once: true, order: 'A', parts: { A: { bars: 3,
    lead: 'e5:3! ~c5:3 ~a4:4 ~g4:2 ~e4:4 | f4:6 .:2 a4:2 b4:2 ~e5:9 .:11', pad: '[a3 c4 e4]:8 [g3 b3 e4]:8 | [f3 a3 c4]:8 [a3 b3 e4]:13 .:11', keys: '[a3 c4 e4]:8 [g3 b3 e4]:8 | [f3 a3 c4]:8 [a3 b3 e4]:13 .:11', bass: 'a1:6 .:2 g1:6 .:2 | f1:6 .:2 e1:13 .:11',
    drums: { crash: 'x' + '.'.repeat(47), fall: 'x' + '.'.repeat(47), kick: 'x.....x.x.......x.......x' + '.'.repeat(23) } } } };

  // A small bright room from four short delays that feed each other in a ring: a tenth of the work of a sampled room.
  const smallRoom = (K, input, out, own, amount, size) => {
    const c = K.R.ctx, hp = own(c.createBiquadFilter()), D = [.0297, .0411, .0533, .0671].map(s => { const d = own(c.createDelay(.2)); d.delayTime.value = s * size; return d; });
    hp.type = 'highpass'; hp.frequency.value = 380; input.connect(hp);
    D.forEach((d, i) => {
      const lp = own(c.createBiquadFilter()), fb = own(c.createGain()), p = own(c.createStereoPanner()), w = own(c.createGain());
      lp.type = 'lowpass'; lp.frequency.value = 4200; fb.gain.value = i % 2 ? -.72 : .72; p.pan.value = [-.8, .8, -.4, .5][i]; w.gain.value = amount;
      if (i < 2) hp.connect(d); d.connect(lp); lp.connect(fb); fb.connect(D[(i + 1) % 4]); lp.connect(p); p.connect(w); w.connect(out);
    });
  };

  Sound.band(5, {
    trim: .7, room: [.7, .6], echo: { steps: 3, fb: .34, tone: 3600 }, banks: ['B_drums', 'B_cym', 'B_dist', 'B_dx'],
    bus(K, input, out, own) { const c = own(K.R.ctx.createDynamicsCompressor()); c.threshold.value = -18; c.ratio.value = 3; c.knee.value = 8; c.attack.value = .01; c.release.value = .12; input.connect(c); c.connect(out); smallRoom(K, input, c, own, 0.11, 1.45); for (const b of BASES) saws(K.R.ctx, b); },
    mix: {
      lead: { vol: 1.1, echo: .3, duck: .2 }, solo: { vol: .85, pan: .06, echo: .28 }, chord: { vol: 1.55, duck: .6 }, pad: { vol: .8, duck: .3 }, arp: { vol: 2.1, pan: .2, echo: .35, duck: .3 },
      bass: { vol: .36, duck: .5 }, warm: { vol: .36, duck: .25 }, acid: { vol: .95, pan: -.1, echo: .16, duck: .25 }, keys: { vol: .62, pan: -.05, echo: .32 }, ep: { vol: .7, pan: -.2, echo: .15, duck: .2 },
      gl: { vol: .7, pan: -.75, duck: .15 }, gr: { vol: .7, pan: .75, duck: .15 },
      kick: { vol: .68 }, snare: { vol: .85 }, clap: { vol: .95 }, hat: { vol: .8, pan: .2 }, open: { vol: .9, pan: -.15 }, ride: { vol: .6, pan: .3 }, crash: { vol: .65 }, tom: { vol: .8 },
      side: { vol: 1, pan: .2 }, shake: { vol: 1.2, pan: -.35 }, rise: { vol: 1 }, fall: { vol: 1.1 },
    },
    inst,
    songs: { garage, level: [level0, level1], boss, clear, dead },
  });
}
