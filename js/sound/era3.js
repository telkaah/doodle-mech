// 32-bit, 1996: music from the CD. Chopped drum breaks, sub bass, electric piano, filtered pads, saxophone and guitar.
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
    const sr = ctx.sampleRate, n = sr * 2, b = ctx.createBuffer(2, n, sr), L = b.getChannelData(0), R = b.getChannelData(1), c0 = Math.round(base * 2), wide = Math.max(1, Math.round(c0 * .004));
    for (const [off, l, r] of [[0, .7, .7], [-wide, 1, .25], [wide, .25, 1], [-2 * wide + 1, .3, .9], [2 * wide - 1, .9, .3]]) {
      const dt = (c0 + off) / n; let p = Math.random();
      for (let i = 0; i < n; i++) {
        let y = 2 * p - 1; if (p < dt) { const u = p / dt; y -= u + u - u * u - 1; } else if (p > 1 - dt) { const u = (p - 1) / dt; y -= u * u + u + u + 1; }
        L[i] += y * l * .3; R[i] += y * r * .3; p += dt; if (p >= 1) p--;
      }
    }
    return baked[key] = b;
  };
  const stack = (v, m, t, end, dest) => { const f = mtof(m), base = BASES.find(b => b >= f * .98) || 988; return v.noise(saws(Sound.K.R.ctx, base), t, end, dest, f / (Math.round(base * 2) / 2)); };

  const held = (bank, vol, sway, delay, rel, a) => (v, t, dur, m, vel, q) => {
    const n = v.play(bank, m, t, dur, vol * vel, { a: a || .006, r: rel });
    if (!n) return;
    if (q.from !== null) { n.detune.setValueAtTime((q.from - m) * 100, t); n.detune.linearRampToValueAtTime(0, t + Math.min(.1, dur / 2)); }
    if (sway && dur > delay + .15) vibrato(v, n, t, t + dur + rel, 5.4, sway, delay);
  };

  let subWave = null, home = null;
  const sub = () => { const R = Sound.K.R; if (home !== R) { home = R; subWave = R.ctx.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, .32, .2, .1, .06, .03])); } return subWave; };

  // Filters that move only once per block: far cheaper, and nobody hears the difference on a sweep.
  const lazy = f => { f.frequency.automationRate = 'k-rate'; return f; };

  const inst = {
    lead: held('B_sax', .72, 0, 1, .09, .008),
    gtr: held('B_clean', .8, 12, .3, .2),                 // clean guitar with echo
    solo: held('B_dist', .42, 24, .2, .08),               // singing distorted guitar
    bass(v, t, dur, m, vel, q) {
      const g = v.gain(0, v.out), end = env(g.gain, t, .62 * vel, .006, .25, .72, dur * .94, .06), o = v.osc(sub(), mtof(m), t, end, g);
      if (q.from !== null) sweep(o.frequency, t, mtof(q.from), mtof(m), .07);
    },
    finger(v, t, dur, m, vel) { v.play('B_finger', m, t, dur * .95, .9 * vel, { r: .05 }); },
    reese(v, t, dur, m, vel, q) {                         // two saws growling against each other
      const g = v.gain(0, v.out), f = lazy(v.filter('lowpass', 500, 3, g)), end = env(g.gain, t, .5 * vel, .008, .3, .8, dur * .96, .05), top = q.part === 'C' ? 420 : 900;
      f.frequency.setValueAtTime(top * (.6 + .8 * vel), t); f.frequency.exponentialRampToValueAtTime(top * .35, t + Math.max(.12, dur * .7));
      stack(v, m, t, end, f);
      const s = v.gain(0, v.out), e2 = env(s.gain, t, .45 * vel, .008, .3, .8, dur * .96, .05); v.osc('sine', mtof(m < 36 ? m : m - 12), t, e2, s);
    },
    chord(v, t, dur, m, vel) { v.play('B_rhodes', m, t, dur, .4 * vel, { r: .2 }); },
    keys(v, t, dur, m, vel) { v.play('B_rhodes', m, t, dur, .62 * vel, { r: .2 }); },
    pad(v, t, dur, ms, vel, q) {
      const g = v.gain(0, v.out), f = lazy(v.filter('lowpass', 900, 1.5, g)), end = env(g.gain, t, .16 * vel, Math.min(.35, dur * .3), .5, .9, dur, .45), open = q.part === 'D' || q.part === 'I' ? 500 + 1700 * q.x : 1500;
      f.frequency.setValueAtTime(open * .6, t); f.frequency.linearRampToValueAtTime(open, t + dur * .6);
      for (const m of ms) stack(v, m, t, end, f);
    },
    stab(v, t, dur, ms, vel) {                            // a chord cut from a record: short, filtered
      const g = v.gain(0, v.out), f = lazy(v.filter('bandpass', 1300, .7, g)), end = hit(g.gain, t, .5 * vel, .3, .004); sweep(f.frequency, t, 2300, 700, .25);
      for (const m of ms) stack(v, m, t, end, f);
    },
    arp(v, t, dur, m, vel, q) {
      const g = v.gain(0, v.out), f = lazy(v.filter('lowpass', 1800, 4, g)), end = hit(g.gain, t, .26 * vel, .26, .003); sweep(f.frequency, t, 1500 + 1800 * vel, 500, .18);
      stack(v, m, t, end, f);
    },
    hoover(v, t, dur, m, vel, q) {                        // the scooping saw of the warehouse years
      const g = v.gain(0, v.out), f = lazy(v.filter('lowpass', 2600, 1.2, g)), end = env(g.gain, t, .4 * vel, .012, .3, .8, dur * .94, .09), from = q.from !== null ? q.from : m - 5;
      for (const [k, d] of [[m, 0], [m - 12, .5]]) { const n = stack(v, k, t, end, f); n.detune.setValueAtTime((from - m) * 100, t); n.detune.linearRampToValueAtTime(0, t + (q.from !== null ? .09 : .045)); }
    },
    power(v, t, dur, m, vel) { v.play('B_dist', m, t, Math.max(.06, dur * .9), .42 * vel, { r: .04, a: .003 }); },
    kick(v, t, dur, m, vel) {
      v.play('B_drums', 'kick', t, .13, .95 * vel, { r: .04, rate: 1.5 });
      const g = v.gain(0, v.out), o = v.osc('sine', 140, t, hit(g.gain, t, .8 * vel, .17), g); sweep(o.frequency, t, 190, 54, .055);
    },
    snare(v, t, dur, m, vel) {
      const r = rand(.985, 1.015);
      if (vel < .7) { v.play('B_drums', 'ghost', t, .09, 1.1 * vel, { r: .04, rate: 1.3 * r }); return; }
      v.play('B_drums', 'crack', t, .2, .9 * vel, { r: .08, rate: 1.22 * r });
      v.play('B_drums', 'snare', t, .1, .7 * vel, { r: .05, rate: 1.35 * r });
      const g = v.gain(0, v.out), f = v.filter('highpass', 2400, .5, g); v.noise(Sound.K.R.white, t, hit(g.gain, t, .17 * vel, .16), f);
    },
    hat(v, t, dur, m, vel) { v.play('B_drums', vel > .8 ? 'hat' : 'hat2', t, .05, .62 * vel, { r: .03, rate: rand(1.02, 1.1) }); },
    open(v, t, dur, m, vel) { v.play('B_drums', 'open', t, .18, .5 * vel, { r: .08, rate: 1.06 }); },
    ride(v, t, dur, m, vel) { v.play('B_cym', 'ride', t, .3, .6 * vel, { r: .25, rate: 1.2 }); },
    crash(v, t, dur, m, vel) { v.play('B_cym', 'crash', t, 1.6, .75 * vel, { r: .7 }); },
    rise(v, t, dur, m, vel) { v.play('B_cym', 'rise', t, undefined, .8 * vel, { rate: 1.25 }); },
    tom(v, t, dur, m, vel, q) { const k = q.beat % 4 < 2; v.play('B_drums', k ? 'tomh' : 'toml', t, .35, .9 * vel, { r: .12, rate: k ? 1.15 : 1 }); },
    side(v, t, dur, m, vel) { v.play('B_drums', 'side', t, .1, .9 * vel, { r: .05, rate: 1.15 }); },
    tamb(v, t, dur, m, vel) { v.play('B_drums', 'tamb', t, .12, .5 * vel, { r: .06 }); },
    shake(v, t, dur, m, vel) { v.play('B_drums', 'shake', t, .1, .8 * vel, { r: .04 }); },
    conga(v, t, dur, m, vel) { v.play('B_drums', vel > .8 ? 'conga' : 'congal', t, .2, .7 * vel, { r: .06 }); },
  };
  inst.pad.poly = inst.stab.poly = true;

  // ---------------------------------------------------------------- level 1: drum and bass

  const EbM = 'g3 bb3 d4 f4', Dm7 = 'f3 a3 c4 e4', Cm9 = 'eb3 g3 bb3 d4', Gm9 = 'f3 bb3 d4 a4', F13 = 'eb3 g3 a3 d4', D7 = 'f#3 c4 f4', AbM = 'g3 c4 eb4', Fm9 = 'ab3 c4 eb4 g4', Bb13 = 'ab3 c4 d4 g4', Dsus = 'g3 c4 d4';
  const AMEN = { kick: 'x.x.......xo....x.x.......xx....x.x.......x.......xo......x.....', snare: '....X..-.-..X..-....X..-.-..X..-....X..-.-....X..-..X..-.-....X.' };
  const roll = (r, f) => on(r, `0:5 .:1 0:2 .:2 ${f}:2 12:2 ${f}:2 | 0:3 .:3 0:4 .:2 ${f}:2 10:2`);
  const lift = '%:3 .:5 %:2, .:6 | .:4 %:4 .:8';

  const level0 = {
    name: 'Glass Tunnel', bpm: 172, order: 'I |: A B C D B2',
    parts: {
      I: { bars: 8, pad: put('%:32', EbM, Dm7, Cm9, Gm9), chord: '.:32 | ' + put(lift, Dm7, Cm9, Gm9), lead: rest(6) + ' | .:16 | .:12 d4:2 f4:2',
        bass: rest(4) + ' | ' + roll('c2', 7) + ' | g1:5 .:1 g1:2 .:2 d2:2 g2:2 d2:2 | g1:3 .:3 g1:4 .:6',
        drums: { hat: '................x.o.x.o.x.o.x.o.'.repeat(1) + 'x.o.x.o.x.o.x.oo'.repeat(6), kick: '.'.repeat(64) + AMEN.kick.slice(0, 48) + 'x.......x.......', snare: '.'.repeat(64) + AMEN.snare.slice(0, 48) + '....X.-oxoxoxxXX', crash: 'o' + '.'.repeat(127), rise: '.'.repeat(108) + 'x' + '.'.repeat(19) } },
      A: { bars: 16,
        lead: `.:4 g4:4 bb4:4 d5:4 | f5:10! eb5:2 d5:4 | c5:6 a4:4 .:2 a4:2 c5:2 | d5:10 .:6 | .:4 eb5:4 d5:2 c5:2 g4:4 | bb4:6 c5:4 d5:6 | a4:4 ~bb4:8 .:4 | .:8 d5:2 f5:2 g5:4 |
          g5:6! f5:4 d5:6 | bb4:6 c5:4 d5:6 | c5:4 d5:4 f5:8 | eb5:4 d5:4 c5:6 .:2 | .:4 g4:2 bb4:2 c5:4 eb5:4 | d5:3 c5:3 a4:2 f#4:6 .:2 | ~g4:12 .:4 | .:16`,
        chord: put(lift, EbM, Dm7, Cm9, Gm9, EbM, F13) + ' | ' + put('%:3 .:5 %:2, .:6', Cm9, D7) + ' | ' + put(lift, Gm9),
        pad: put('%:32', EbM, Dm7, Cm9, Gm9, EbM, F13) + ' ' + put('%:16', Cm9, D7) + ' ' + put('%:32', Gm9),
        bass: [roll('eb2', 7), roll('d2', 7), roll('c2', 7), roll('g1', 7), roll('eb2', 7), roll('f1', 7)].join(' | ') + ' | c2:5 .:1 c2:2 .:2 g2:2 eb2:2 c2:2 | d2:3 .:3 d2:4 .:2 a1:2 f#1:2 | ' + roll('g1', 7), gain: { pad: .7 },
        drums: { kick: AMEN.kick.repeat(3) + AMEN.kick.slice(0, 48) + 'x.x.....x.......', snare: AMEN.snare.repeat(3) + AMEN.snare.slice(0, 48) + '....X..oxoX.xXxX', hat: 'x.o.x.o.x.o.x.o.', crash: 'x' + '.'.repeat(127), tamb: '.'.repeat(128) + '....x.......x...'.repeat(8) } },
      B: { bars: 8,
        arp: x('l2 g4! d5 bb4, f5 d5, bb4 g4, d5 | l2 f5! d5 bb4, g4 d5, f5 g5! d5', 1) + ' | ' + 'l2 f4! c5 a4, e5 c5, a4 f4, c5 | l2 e5! c5 a4, f4 c5, e5 f5! c5 | l2 g4! d5 bb4, eb5 d5, bb4 g4, d5 | l2 eb5! d5 bb4, g4 d5, eb5 g5! d5 | l2 a4! d5 bb4, f5 d5, bb4 a4, d5 | l2 f5! d5 bb4, a4 d5, f5 a5! g5',
        stab: put('.:3 %:1 .:2 %:2! .:8 | .:6 %:2 .:2 %:2 .:4', 'g4 bb4 d5', 'a4 c5 e5', 'g4 bb4 eb5', 'bb4 d5 f5'),
        reese: `eb2:6 .:2 eb2:3 .:1 bb1:2 eb2:2 | .:4 eb2:4 .:4 ~f2:4 | d2:6 .:2 d2:3 .:1 a1:2 d2:2 | .:4 d2:4 .:4 ~d#2:4 | c2:6 .:2 c2:3 .:1 g1:2 c2:2 | .:4 c2:4 .:4 ~bb1:4 | g1:6 .:2 g1:3 .:1 d2:2 g1:2 | .:4 g1:4 bb1:4 d2:4`,
        drums: { kick: 'x.........x.....x.........x..x..', snare: '....X..-.-..X..-....X..-.-..X.-.'.repeat(3) + '....X..-.-..X..-....X..-xoX.xxXX', hat: 'x.oxx.ox', crash: 'x' + '.'.repeat(127), conga: '...o..x....o..xx', shake: '..x...x...x...x.' } },
      C: { bars: 16,
        lead: `eb5:6 g5:6! c5:4 | ~eb5:8 d5:4 c5:4 | d5:6 bb4:6 g4:4 | bb4:12 .:4 | c5:6 eb5:6 ab4:4 | c5:4 g5:8! eb5:4 | f5:4 d5:4 g5:8 | .:8 d5:2 eb5:2 f5:2 g5:2 |
          ab5:6! g5:6 eb5:4 | c5:8 eb5:4 g5:4 | f5:6 d5:6 bb4:4 | g5:12 .:4 | g5:4 eb5:4 c5:4 bb4:4 | d5:4 ~eb5:4 d5:4 c5:4 | a4:4 c5:4 d5:4 f5:4 | f#5:8! .:8`,
        pad: put('%:32', AbM, Gm9, Fm9, Bb13, AbM, Bb13, Cm9) + ' ' + put('%:16', Dsus, D7),
        chord: put('%:2 .:4 %:2, .:4 %:2, .:2 | .:4 %:4 .:8', AbM, Gm9, Fm9, Bb13, AbM, Bb13, Cm9) + ' | ' + put('%:2 .:4 %:2, .:4 %:4', Dsus, D7), gain: { pad: .9 },
        bass: [roll('ab1', 7), roll('g1', 7), roll('f1', 7), roll('bb1', 7), roll('ab1', 7), roll('bb1', 7), roll('c2', 7)].join(' | ') + ' | d2:5 .:1 d2:2 .:2 a1:2 d2:4 | d2:3 .:1 c2:3 .:1 a1:3 .:1 f#1:4',
        drums: { kick: 'x.........x.....x..x......x.....', snare: '....X.......X..-....X..-....X..-'.repeat(7) + '....X.......X..-....X..ox.x.XxXX', ride: 'x...x.o.x...x.o.', hat: '..x...x...x...x.', crash: 'x' + '.'.repeat(127) } },
      D: { bars: 8,
        pad: put('%:32', EbM, Dm7, Cm9) + ' ' + put('%:16', Dsus, D7), keys: `l2 bb4:4 d5:2 g5:6 f5:4 | d5:6 .:10 | a4:4 c5:2 f5:6 e5:4 | c5:6 .:10 | g4:4 bb4:2 eb5:6 d5:4 | c5:2 bb4:2 g4:4 .:8 | .:16 | .:16`,
        lead: rest(5) + ' | .:8 g4:2 bb4:2 c5:4 | d5:12 c5:4 | a4:4 c5:4 d5:4 f#5:4',
        bass: 'eb2:14 .:2 | .:16 | d2:14 .:2 | .:16 | c2:14 .:2 | .:8 c2:4 bb1:4 | a1:14 .:2 | d2:4 .:4 d2:2 .:2 d2:2 .:2',
        drums: { side: '........x.......', shake: 'x.o.x.o.x.o.x.o.', kick: 'x' + '.'.repeat(63) + 'x.......x.......x...x...x...x...x.x.x.x.x.x.x.x.................', snare: '.'.repeat(80) + 'o.......o.......o...o...x...x...x.x.x.x.xxxxXXXX', rise: '.'.repeat(104) + 'x' + '.'.repeat(23) } },
    },
  };
  level0.parts.B2 = { ...level0.parts.B, lead: `g5:10! f5:2 d5:4 | .:16 | f5:6 e5:4 c5:6 | a4:4 .:12 | .:4 g4:2 bb4:2 eb5:6 d5:2 | c5:3 d5:3 bb4:6 .:4 | d5:4 f5:4 a5:8! | ~g5:10 .:6`, chord: put(lift, EbM, Dm7, Cm9, Gm9), stab: '.:128' };

  // ---------------------------------------------------------------- level 2: techno rock

  const Em7 = 'g3 b3 d4', Am = 'a3 c#4 e4', CM = 'g3 b3 e4', DD = 'a3 d4 f#4', B7 = 'a3 b3 d#4', Am7 = 'g3 c4 e4', Bm7 = 'f#3 a3 d4';
  const run = (r, last) => on(r, `0:2 .:1 0:1 .:2 0:2! 12:1 .:1 0:2 10:2 ${last}:2`), off = '.:2 %:1 .:3 %:2! .:2 %:1 .:5';
  const RIFF = '[e2 b2]:3! .:1 [e2 b2]:1 .:1 [g2 d3]:2 .:2 [a2 e3]:2! .:2 [e2 b2]:1, .:1 | [e2 b2]:3! .:5 [d3 a3]:2 .:2 [c3 g3]:2! [b2 f#3]:2';
  const ROCK = { kick: 'x..x..x...x..x..x..x..x...x.x...', snare: '....X..-.-..X..-....X..-.-..X.-.', hat: 'x.o.x.o.x.o.x...', open: '..............x.' };
  const chorusChords = [CM, DD, Bm7, Em7, Am7, B7, CM, DD], chorusBass = ['c2', 'd2', 'b1', 'e2', 'a1', 'b1', 'c2', 'd2'].map((r, i) => run(r, [7, 7, 7, 7, 7, 7, 7, -3][i])).join(' | ');
  const spark = x('l2 e5! b4 g4, d5 b4, g4 e5 b4,', 2) + ' | ' + x('l2 d5! b4 g4, e5 b4, g4 d5 g5,', 2);

  const level1 = {
    name: 'Overpass', bpm: 140, order: 'I |: A A2 B C D B2',
    parts: {
      I: { bars: 8, arp: x(spark, 2), power: rest(4) + ' | ' + x(RIFF, 2), bass: rest(4) + ' | ' + x(run('e2', 7), 4), solo: rest(7) + ' | .:12 b4:2 d5:2',
        drums: { kick: 'x...x...x...x...'.repeat(4) + ROCK.kick + ROCK.kick.slice(0, 16) + 'x.......x.......', snare: '.'.repeat(64) + ROCK.snare + ROCK.snare.slice(0, 16) + '....X..-xxoxxXXX', hat: '.'.repeat(32) + '..x...x...x...x.'.repeat(6), crash: 'o' + '.'.repeat(63) + 'x' + '.'.repeat(63), rise: '.'.repeat(44) + 'x' + '.'.repeat(83) } },
      A: { bars: 8,
        solo: `.:2 b4:2 d5:2 e5:4 d5:2 b4:4 | a4:3 b4:3 g4:4 .:6 | .:2 b4:2 d5:2 g5:4! f#5:2 d5:4 | e5:3 d5:1 c#5:2 a4:6 .:4 | .:2 g4:2 b4:2 e5:4 d5:2 b4:4 | a4:3 d5:3 f#5:6! .:4 | g5:3 f#5:3 e5:2 b4:4 d5:4 | e5:6 d#5:6 .:4`,
        stab: put(off, Em7, Em7, Em7, Am, CM, DD, Em7, B7), bass: [run('e2', 7), run('e2', 7), run('g1', 7), run('a1', 7), run('c2', 7), run('d2', 7), run('e2', 7), run('b1', 7)].join(' | '),
        drums: { ...ROCK, crash: 'x' + '.'.repeat(127) } },
      A2: { bars: 8,
        solo: `.:2 b4:2 d5:2 e5:4 g5:2 e5:4 | d5:3 b4:3 a4:2 g4:4 .:4 | .:2 b4:2 d5:2 g5:4 a5:2 b5:4! | a5:3 e5:3 c#5:2 e5:6 .:2 | g5:3 e5:3 b4:2 g5:4 f#5:2 e5:2 | f#5:3 a5:3 ~d6:6! .:4 | b5:3 g5:3 e5:2 d5:4 b4:4 | d#5:6 f#5:6 .:4`,
        lead: '.:16 | .:12 e4:1 g4:1 a4:1 b4:1 | .:16 | .:16 | .:16 | .:12 a4:2 f#4:2 | .:16 | .:12 b4:2 d#5:2',
        power: `${RIFF} | [g2 d3]:3! .:1 [g2 d3]:1 .:5 [g2 d3]:2! .:4 | [a2 e3]:3! .:1 [a2 e3]:1 .:5 [a2 e3]:2! .:4 | [c3 g3]:3! .:1 [c3 g3]:1 .:5 [c3 g3]:2! .:4 | [d3 a3]:3! .:1 [d3 a3]:1 .:5 [d3 a3]:2! .:4 | ${RIFF.split('|')[0]} | [b2 f#3]:6! .:2 [b2 f#3]:6 .:2`,
        bass: [run('e2', 7), run('e2', 7), run('g1', 7), run('a1', 7), run('c2', 7), run('d2', 7), run('e2', 7), run('b1', 7)].join(' | '),
        drums: { ...ROCK, tamb: '....x.......x...', snare: ROCK.snare.repeat(3) + '....X..-.-..X.-.....X.x.xxoxXxXX', crash: 'x' + '.'.repeat(63) + 'o' + '.'.repeat(63) } },
      B: { bars: 8,
        lead: `g5:6! e5:2 c5:4 e5:4 | f#5:6 d5:2 a4:6 .:2 | a4:2 b4:2 d5:4 f#5:4 a5:4 | g5:10! f#5:2 e5:4 | e5:4 c5:4 a4:4 c5:2 e5:2 | d#5:6 f#5:2 b5:6 .:2 | b5:4 g5:4 e5:6 d5:2 | f#5:4 e5:2 d5:2 a5:6 .:2`,
        pad: put('%:16', ...chorusChords), chord: put('%:3 .:3 %:2 .:2 %:2 .:4', ...chorusChords), bass: chorusBass,
        drums: { kick: 'x...x...x...x..x', snare: '....X.......X..-'.repeat(7) + '....X..-xxoxXXXX', hat: '..x-..xo..x-..xo', open: '..x...x...x...x.', crash: 'x' + '.'.repeat(63) + 'x' + '.'.repeat(63) } },
      C: { bars: 8,
        pad: put('%:32', CM, Bm7, Am7) + ' ' + put('%:16', DD) + ' [a3 b3 e4]:6 [a3 b3 d#4]:10',
        keys: 'b4:6 g4:2 e5:8 | .:4 d5:4 b4:4 g4:4 | a4:6 f#4:2 d5:8 | .:16 | g4:6 e4:2 c5:8 | .:4 b4:4 g4:4 e4:4 | f#4:4 a4:4 d5:4 e5:4 | e5:6 d#5:10',
        gtr: '.:16 | .:16 | .:16 | .:4 f#5:2 e5:2 d5:2 a4:6 | .:16 | .:16 | .:16 | .:16', bass: 'c2:12 .:20 | b1:12 .:20 | a1:12 .:20 | d2:12 .:4 | b1:16',
        drums: { side: '....x.......x..o'.repeat(6) + '.'.repeat(32), kick: 'x.........x.....'.repeat(6) + 'x...x...x...x...x.x.x.x.........', shake: 'x.o.x.o.x.o.x.o.', snare: '.'.repeat(96) + 'o...o...o...o...o.o.o.o.xxxxXXXX', crash: 'o' + '.'.repeat(127), rise: '.'.repeat(108) + 'x' + '.'.repeat(19) } },
      D: { bars: 8, arp: x(spark, 2), power: x(RIFF, 4), reese: x('e2:6 .:2 e2:2 .:2 ~g2:4 | e2:6 .:2 d2:4 b1:4', 4),
        lead: '.:16 | .:6 e5:1 g5:1 b5:4! a5:2 g5:2 | e5:6 .:10 | .:16 | .:16 | .:6 g5:1 a5:1 ~bb5:4! a5:2 g5:2 | e5:6 d5:4 b4:6 | .:16',
        drums: { kick: 'x.x...x...x...x.x.x...x...xx....', snare: '....X..-.-..X..-....X..-.-..X.oo'.repeat(3) + '....X..-.-..X..-X...X...X.xxXXXX', hat: 'x-o-x-o-x-o-x-o-', crash: 'x' + '.'.repeat(127), conga: '..x..x....x..x.o' } },
    },
  };
  level1.parts.B2 = { ...level1.parts.B, lead: `g5:6! e5:2 c5:4 g5:4 | f#5:3 e5:3 d5:2 a4:6 .:2 | a4:2 b4:2 d5:4 f#5:2 e5:2 d5:4 | e5:3 f#5:3 g5:6 .:4 | c6:6! a5:2 e5:4 c5:4 | b4:3 d#5:3 f#5:2 a5:6 .:2 | g5:4 b5:4 g5:2 e5:2 d5:4 | f#5:6 e5:2 d5:6 .:2`,
    arp: put('l2 e5 c5, g4 e5, c5 g4, e5 g5', '') + ' | l2 f#5 d5, a4 f#5, d5 a4, f#5 a5 | l2 d5 b4, f#4 d5, b4 f#4, d5 f#5 | l2 e5 b4, g4 e5, b4 g4, e5 g5 | l2 e5 c5, a4 e5, c5 a4, e5 a5 | l2 d#5 b4, a4 d#5, b4 a4, f#5 a5 | l2 e5 c5, g4 e5, c5 g4, e5 g5 | l2 f#5 d5, a4 f#5, d5 a4, f#5 d5', chord: undefined };

  // ---------------------------------------------------------------- garage

  const Fs9 = 'e3 a3 c#4 g#4', D9 = 'f#3 a3 c#4 e4', Bm9 = 'd3 f#3 a3 c#4', Cs79 = 'f3 b3 e4', Gs = 'f#3 b3 d4', Cs7 = 'f3 b3 d4', AM = 'e3 g#3 c#4';
  const lazyC = '.:2 %:4 .:4 %:1, .:5', lazy2 = (a, b) => put('.:2 %:4 .:2', a) + ' ' + put('.:2 %:4 .:2', b);
  const lounge = put(lazyC, Fs9, D9, Bm9, Cs79, Fs9) + ' | ' + lazy2(Gs, Cs7) + ' | ' + put(lazyC, AM, 'f3 b3 e4');
  const loungeBass = `f#1:3 .:3 f#1:1 a1:1 c#2:3 .:1 e2:2 c#2:2 | d2:3 .:3 d2:1 c#2:1 a1:3 .:1 f#1:2 a1:2 | b1:3 .:3 b1:1 d2:1 f#2:3! .:1 e2:2 d2:2 | c#2:3 .:3 c#2:1 b1:1 g#1:3 .:1 f1:2 g#1:2 |
    f#1:3 .:3 f#1:1 a1:1 c#2:2 .:2 f#2:2! e2:1 c#2:1 | g#1:3 .:3 g#1:1 b1:1 c#2:3 .:1 b1:2 g#1:2 | a1:3 .:3 a1:1 c#2:1 e2:3 .:1 c#2:2 a1:2 | g1:3 .:3 g1:1 b1:1 d2:3 .:1 f2:1! d2:1 b1:1 g1:1`;
  const SLOW = { kick: 'x......x..x.....x......x..xo....', snare: '....X..-.-..X..-....X..-.-..X-.-', hat: 'x.o.x.oox.o.x.o.' };

  const garage = {
    name: 'Basement Radio', bpm: 92, swing: [2, .59], order: 'I |: A A2 B', trim: .98,
    parts: {
      I: { bars: 4, chord: put(lazyC, Fs9, D9, Bm9, Cs79), finger: '.:16 | .:16 | ' + loungeBass.split('|').slice(2, 4).join('|'), drums: { side: '....x.......x...', hat: 'x.o.x.oox.o.x.o.', kick: '.'.repeat(32) + 'x......x..x.....x.........x.....', snare: '.'.repeat(56) + '..-.o-oo', shake: '..x...x...x...x.' } },
      A: { bars: 8,
        lead: `.:4 c#4:2 e4:1 g#4:5! f#4:2 e4:2 | f#4:3 e4:1 c#4:6 .:2 a3:2 c#4:2 | d4:4 f#4:2 a4:4 c#5:4! b4:2 | g#4:3 b4:1 g#4:2 f4:6 .:4 | .:4 c#5:2 e5:1 g#5:5! f#5:2 e5:2 | d5:3 b4:3 f#4:2 f4:3 g#4:3 b4:2 | c#5:6 b4:2 g#4:4 e4:4 | a4:3 c#5:3 e5:2 b4:6 .:2`,
        chord: lounge, finger: loungeBass, drums: { ...SLOW, crash: 'o' + '.'.repeat(127) } },
      A2: { bars: 8,
        keys: `.:4 c#5:1 e5:1 g#5:4! f#5:1 e5:1 c#5:4 | .:2 a4:1 c#5:1 e5:3 f#5:3 e5:2 c#5:4 | d5:2 f#5:1 a5:3! g#5:1 f#5:1 d5:2 c#5:2 b4:4 | .:2 g#4:1 b4:1 e5:3 f5:5 .:4 | .:2 e5:1 g#5:1 c#6:4! b5:1 a5:1 g#5:2 e5:4 | d5:2 b4:2 f#4:4 f4:2 b4:2 d5:4 | c#5:1 e5:1 g#5:4 e5:2 .:2 c#5:2 b4:4 | a4:2 b4:2 c#5:2 e5:2 b4:4 .:4`,
        lead: rest(7) + ' | .:12 c#4:2 e4:2', pad: put('%:16', Fs9, D9, Bm9, Cs79, Fs9) + ' [' + Gs + ']:8 [' + Cs7 + ']:8 ' + put('%:16', AM, 'f3 b3 e4'), gain: { pad: .6 },
        finger: loungeBass, drums: { ...SLOW, conga: '..o..x....o..x.o', open: '..............o.' } },
      B: { bars: 8,
        gtr: `a4:2 c#5:2 e5:6 .:2 f#5:2 e5:2 | e5:3 d5:1 b4:6 .:6 | g#4:2 b4:2 e5:4 g#5:4! e5:4 | f#5:3 e5:3 c#5:6 .:4 | d5:2 f#5:2 a5:4! f#5:2 d5:2 b4:4 | e5:3 d5:1 b4:4 a4:4 .:4 | c#5:3 e5:1 g#5:8! .:4 | f5:3 g#5:1 b5:4 a5:2 g#5:2 f5:4`,
        lead: '.:16 | .:8 g#4:2 b4:2 e4:4 | .:16 | .:16 | .:16 | .:10 b4:2 d5:2 e5:2 | .:16 | .:16', gain: { lead: .7 },
        pad: put('%:16', D9, 'g#3 b3 d4 e4', 'e3 g#3 b3 e4', 'e3 a3 c#4', 'd3 f#3 a3', 'a3 b3 d4', 'g#3 c#4 e4', 'f3 b3 d4'), chord: put('%:2 .:14', D9, 'g#3 b3 d4 e4', 'e3 g#3 b3 e4', 'e3 a3 c#4', 'd3 f#3 a3', 'a3 b3 d4', 'g#3 c#4 e4', 'f3 b3 d4'),
        finger: `d2:6 .:2 d2:2 .:2 a1:2 d2:2 | d2:6 .:2 d2:2 .:2 b1:2 d2:2 | c#2:6 .:2 c#2:2 .:2 g#1:2 c#2:2 | f#1:6 .:2 f#1:2 .:2 a1:2 c#2:2 | b1:6 .:2 b1:2 .:2 f#1:2 b1:2 | e1:6 .:2 e1:2 .:2 b1:2 e2:2 | a1:6 .:2 a1:2 .:2 e1:2 a1:2 | c#2:6 .:2 c#2:2 b1:2 g#1:2 f1:2`,
        drums: { kick: 'x.........x..o..', side: '....x.......x..o', ride: 'x.o.x.-ox.o.x.-o', shake: '..x...x...x...x.', snare: '.'.repeat(120) + '.-oxoxxx' } },
    },
  };

  // ---------------------------------------------------------------- boss: half-time weight against a running break

  const hits = (r, n) => on(r, '[0 7]:3! .:3 [0 7]:2 .:2 [0 7]:1 .:1 ' + (n || '[1 8]:4!'));
  const grind = (r, up) => on(r, `0:6! .:2 0:2 .:2 ~${up}:4`);
  const pressPower = [hits('d2'), hits('d2', '[0 7]:2 .:2'), hits('d2', '[6 13]:4!'), hits('d2'), hits('g2', '[0 7]:4'), hits('d#2', '[0 7]:4'), hits('e2', '[0 6]:4'), hits('a2', '[1 7]:4!')].join(' | ');
  const pressBass = [grind('d2', 1), grind('d2', 0), grind('d2', 6), grind('d2', 1), grind('g1', 0), grind('d#2', 0), grind('e2', -2), grind('a1', 4)].join(' | ');
  const HALF = { kick: 'x.....x.........x..x......x..x..', snare: '........X..-..-.........X.....-o', hat: 'x.-ox.-ox.-ox.-o' };
  const cry = ['a3 d4 f4', 'a3 c4 f4', 'bb3 d4 g4', 'a3 c#4 g4', 'a3 d4 f4', 'a3 c4 f4', 'bb3 d4 f4', 'a3 c#4 e4'];

  const boss = {
    name: 'Pressure Chamber', bpm: 174, order: 'I |: A A2 B C A3 B2', trim: .95,
    parts: {
      I: { bars: 8, reese: x('d2:14 .:2 | .:8 ~eb2:4 d2:4', 4), power: rest(4) + ' | ' + pressPower.split('|').slice(0, 4).join('|'), arp: x('l2 d5! a4, eb5 a4, d5 a4, g#4 a4,', 8),
        drums: { kick: 'x...............'.repeat(4) + HALF.kick.repeat(2), snare: '.'.repeat(64) + HALF.snare + '........X...........X...xoxoxxXX', hat: '.'.repeat(32) + HALF.hat.repeat(6), crash: 'x' + '.'.repeat(63) + 'x' + '.'.repeat(63), rise: '.'.repeat(40) + 'x' + '.'.repeat(87) } },
      A: { bars: 8,
        hoover: `d4:3 d4:3 f4:2 ~eb4:4! d4:4 | a3:3 a3:3 c4:2 ~d4:4 .:4 | d4:3 d4:3 f4:2 ~g#4:4! g4:4 | f4:3 eb4:3 f4:2 ~d4:6 .:2 | bb4:6! a4:2 g4:4 d4:4 | g4:6 f4:2 eb4:6 .:2 | g4:3 bb4:3 d5:2 ~e5:6! .:2 | c#5:3 bb4:3 g4:2 ~a4:6 .:2`,
        power: pressPower, reese: pressBass, drums: { ...HALF, crash: 'x' + '.'.repeat(127) } },
      A2: { bars: 8,
        hoover: `d5:3 d5:3 f5:2 ~eb5:4! d5:4 | a4:3 a4:3 c5:2 ~d5:4 .:4 | d5:3 d5:3 f5:2 ~g#5:4! g5:4 | f5:3 eb5:3 f5:2 ~d5:6 .:2 | bb4:3 d5:3 g5:2 f5:4 d5:4 | eb5:6 d5:2 bb4:6 .:2 | g4:3 bb4:3 d5:2 ~e5:6! .:2 | c#5:3 e5:3 g5:2 ~bb5:6! .:2`,
        power: pressPower, reese: pressBass, stab: put('.:13 %:2 .:1', 'd4 f4 a4', 'd4 f4 a4', 'd4 f4 a4', 'd4 f4 a4', 'd4 g4 bb4', 'eb4 g4 bb4', 'd4 g4 bb4', 'c#4 g4 bb4'),
        drums: { kick: 'x.........x.....x..x......x.....', snare: '....X..-....X..-'.repeat(7) + '....X.xxoxxxXXXX', hat: 'x.o.x.oox.o.x.o.', crash: 'x' + '.'.repeat(127), tamb: '....x.......x...' } },
      B: { bars: 8,
        lead: `a4:4 d5:8! e5:4 | f5:6 e5:2 c5:8 | d5:4 g5:8! f5:4 | e5:6 c#5:2 a4:6 .:2 | d5:4 a5:8! g5:4 | f5:4 g5:2 a5:2 c6:6! .:2 | bb5:6 a5:2 f5:4 d5:4 | e5:4 g5:4 a5:6 .:2`,
        pad: put('%:16', ...cry), power: ['d2', 'f2', 'g2', 'a2', 'd2', 'f2', 'a#2', 'a2'].map(r => on(r, '[0 7]:6 .:2 [0 7]:6 .:2')).join(' | '), gain: { power: .7 },
        bass: ['d2', 'f1', 'g1', 'a1', 'd2', 'f1', 'bb1', 'a1'].map(r => on(r, '0:5 .:1 0:2 .:2 7:2 12:2! 7:2')).join(' | '),
        drums: { kick: AMEN.kick.repeat(2), snare: AMEN.snare + AMEN.snare.slice(0, 48) + 'X..xX..xX.xxXXXX', ride: 'x.o.x.o.x.o.x.o.', crash: 'x' + '.'.repeat(63) + 'x' + '.'.repeat(63) } },
      C: { bars: 8,
        keys: x('l2 d5! a4 f5 a4, e5 a4, d5 a4,', 2) + ' | ' + x('l2 d5! bb4 f5 bb4, eb5 bb4, d5 bb4,', 2) + ' | ' + x('l2 d5! g4 f5 g4, e5 g4, d5 g4,', 2) + ' | ' + x('l2 c#5! g4 e5 g4, bb4 g4, c#5 g4,', 2),
        pad: '[a3 d4 f4]:32 | [bb3 d4 f4]:32 | [g3 d4 e4]:32 | [g3 bb3 c#4]:32', lead: '.:16 | .:16 | .:4 a4:6 bb4:2 f4:4 | ~d4:10 .:6 | .:4 bb4:6 d5:2 g4:4 | e4:10 .:6 | .:16 | .:16',
        reese: 'd2:14 .:18 | bb1:14 .:18 | g1:14 .:18 | a1:14 .:2 | a1:4 .:4 a1:4 .:4',
        drums: { kick: 'x..x............'.repeat(6) + 'x...x...x...x...x.x.x.x.........', side: '........x.......'.repeat(6) + '.'.repeat(32), hat: '..o...o...o...o.', snare: '.'.repeat(96) + 'o...o...o...o...x.x.x.x.xxxxXXXX', rise: '.'.repeat(104) + 'x' + '.'.repeat(23), tom: '.............x.x'.repeat(4) + '.'.repeat(64) } },
    },
  };
  boss.parts.A3 = { ...boss.parts.A2, hoover: boss.parts.A.hoover, stab: undefined, gain: { solo: .7 },
    solo: 'a5:8 ~bb5:4 a5:4 | f5:6 e5:2 d5:4 .:4 | f5:8 ~d5:4 .:4 | bb5:6 g5:2 ~a5:6 .:2 | d6:8! bb5:4 g5:4 | bb5:6 g5:2 eb5:6 .:2 | bb5:3 d6:3 e5:2 g5:6 .:2 | a5:3 g5:3 e5:2 c#5:6 .:2' };
  boss.parts.B2 = { ...boss.parts.B, lead: `f5:6! e5:2 d5:4 a4:4 | c5:4 f5:8 g5:4 | bb5:6! a5:2 g5:4 d5:4 | e5:3 g5:3 c#5:2 a4:6 .:2 | a5:6! g5:2 f5:4 d5:4 | c5:4 f5:4 a5:6 .:2 | g5:3 f5:3 d5:2 bb4:4 f5:4 | e5:6 c#5:6 .:4`, arp: x('l2 d5! a4, f5 a4, d5 a4, f5 a4,', 1) + ' | l2 c5! a4, f5 a4, c5 a4, f5 a4, | l2 d5! bb4, g5 bb4, d5 bb4, g5 bb4, | l2 c#5! a4, e5 a4, c#5 a4, e5 a4, | ' + x('l2 d5! a4, f5 a4, d5 a4, f5 a4,', 1) + ' | l2 c5! a4, f5 a4, c5 a4, f5 a4, | l2 d5! bb4, f5 bb4, d5 bb4, f5 bb4, | l2 c#5! a4, e5 a4, c#5 a4, e5 a4,' };

  // ---------------------------------------------------------------- short pieces

  const clear = { name: 'Clean Exit', bpm: 140, once: true, order: 'A', parts: { A: { bars: 3,
    lead: 'g4:2 bb4:2 d5:2 f5:4! eb5:2 d5:2 c5:2 | ~a5:3! g5:3 ~d5:10 | .:16', chord: '[g3 bb3 d4 f4]:6 [ab3 c4 eb4 g4]:10 | [f3 a3 d4 g4]:3! .:3 [b3 d4 f#4 a4]:14 .:12', pad: '[g3 bb3 d4]:6 [ab3 c4 eb4]:10 | [f3 a3 d4]:6 [b3 d4 f#4]:20 .:6',
    bass: 'eb2:4 .:2 f2:6 .:2 eb2:2 | d2:3 .:3 g1:16 .:10', drums: { crash: 'x.....................X.........................'.slice(0, 48), kick: 'x..x..x...x...x.x..x..X.........................', snare: '....X..-xxoxxXXXX..X............................' } } } };
  const dead = { name: 'Signal Lost', bpm: 116, once: true, order: 'A', parts: { A: { bars: 3,
    lead: 'd5:4! ~bb4:4 a4:2 f4:2 ~eb4:4 | d4:6 .:2 f4:2 g4:2 ~a4:8 .:12', keys: '[bb3 d4 f4]:8 [g3 bb3 eb4]:8 | [f3 a3 c4]:8 [g3 c4 d4]:12 .:12', pad: '[bb3 d4 f4]:8 [g3 bb3 eb4]:8 | [f3 a3 c4]:8 [g3 c4 d4]:12 .:12',
    bass: 'g2:6 .:2 eb2:6 .:2 | d2:6 .:2 d2:12 .:12', drums: { crash: 'x' + '.'.repeat(47), kick: 'x.....x...x.....x' + '.'.repeat(31), snare: '....X.-.o.-.x...' + '.'.repeat(32) } } } };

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

  Sound.band(3, {
    trim: .72, room: [.8, .5], echo: { steps: 3, fb: .3, tone: 3000 }, banks: ['B_drums', 'B_cym', 'B_sax', 'B_rhodes', 'B_finger', 'B_clean', 'B_dist'], loose: .004,
    bus(K, input, out, own) { // the mix is glued by one gentle compressor, like a mastered disc
      const c = own(K.R.ctx.createDynamicsCompressor()); c.threshold.value = -20; c.ratio.value = 2.5; c.knee.value = 10; c.attack.value = .012; c.release.value = .16;
      input.connect(c); c.connect(out); smallRoom(K, input, c, own, 0.1, 1.25); for (const b of BASES) saws(K.R.ctx, b);
    },
    mix: {
      lead: { vol: .54, pan: .05, echo: .2 }, gtr: { vol: .56, pan: -.15, echo: .35 }, solo: { vol: .95, pan: .08, echo: .28 },
      bass: { vol: .42, duck: .35 }, finger: { vol: .8, duck: .15 }, reese: { vol: .5, duck: .4 }, chord: { vol: .52, pan: -.25, echo: .1 }, keys: { vol: .43, pan: .1, echo: .3 },
      pad: { vol: .62, duck: .25 }, stab: { vol: .85, pan: .25, echo: .35 }, arp: { vol: 1.8, pan: -.2, echo: .35, duck: .15 }, hoover: { vol: .7, echo: .2, duck: .2 }, power: { vol: .7 },
      kick: { vol: .95 }, snare: { vol: 1.25 }, hat: { vol: 1.05, pan: .22 }, open: { vol: .8, pan: .22 }, ride: { vol: .7, pan: -.3 }, crash: { vol: .7, pan: -.15 }, rise: { vol: .8 },
      tom: { vol: .8 }, side: { vol: 1.1, pan: .1 }, tamb: { vol: .7, pan: -.35 }, shake: { vol: 1, pan: -.4 }, conga: { vol: .5, pan: .4 },
    },
    inst,
    songs: { garage, level: [level0, level1], boss, clear, dead },
  });
}
