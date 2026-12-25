// Pack 1, 8-bit: a 1985 console sound chip. Four voices and never more: pulse 1 (lead), pulse 2 (harm, chord, arp, or the echo of
// the lead when it has nothing else to do), triangle (bass, tom, body of the kick) and noise (snare, hat, crash).
// A new note on a voice cuts the one before it, as on the machine. Volumes move in 15 steps, 60 times a second.
{
  const { mtof, rand, sweep, vibrato } = Sound.K, FR = 1 / 60;

  // ---- the four voices
  let S = {};
  const chip = () => (S.ctx === Sound.K.R.ctx ? S : (S = { ctx: Sound.K.R.ctx, late: [] }));
  function take(v, ch, t, end) { // a gate that the next note on this voice closes
    const s = chip(), g = v.gain(1, v.out), p = s[ch];
    if (p && p.end > t) p.g.gain.setValueAtTime(0, Math.max(t, p.t));
    if (ch === 'p2') { for (const e of s.late) if (e.end > t && e.t < end) e.g.gain.setValueAtTime(0, Math.max(t, e.t)); s.late = s.late.filter(e => e.end > t); }
    s[ch] = { g, t, end };
    return g;
  }
  // Volume in steps of 1/15: at `peak`, falling by `fall` a frame down to `sus`, then `slow` a frame, silent `rel` frames after dur.
  function steps(p, t, dur, peak, { fall = .5, sus = 9, slow = 0, rel = 3, soft = 0 }) {
    const n = Math.max(1, Math.round(dur / FR)), unit = peak / 15;
    let x = 15, last = -1;
    for (let i = 0; i <= n + rel; i++) {
      if (i > n) x -= 15 / (rel + 1); else if (i > 0) x = x > sus ? Math.max(sus, x - fall) : Math.max(2, x - slow);
      const y = Math.max(0, Math.round(i < soft ? x * (i + 1) / (soft + 1) : x));
      if (y !== last) p.setValueAtTime(y * unit, t + i * FR);
      last = y;
    }
    const end = t + (n + rel + 1) * FR;
    p.setValueAtTime(0, end);
    return end;
  }
  const DUTY = { 12: 'p12', 25: 'p25', 50: 'p50' };
  function pulse(v, ch, t, dur, m, vol, q, o) {
    const R = Sound.K.R, f = mtof(m), len = Math.max(.03, dur * (o.gate || .92)), gate = o.bare || take(v, ch, t, t + len + .06), g = v.gain(0, gate), end = steps(g.gain, t, len, vol, o);
    const osc = v.osc(R[DUTY[o.duty]], f, t, end, g);
    if (o.tick) { const h = v.gain(vol * .55, gate), k = v.osc(R[DUTY[o.tick]], f, t, t + FR * 2, h); h.gain.setValueAtTime(0, t + FR * 2); if (q.from) k.frequency.value = mtof(q.from); } // another duty for two frames: the pluck
    if (q.from) sweep(osc.frequency, t, mtof(q.from), f, .07);
    if (o.vib && dur > .28) vibrato(v, osc, t, end, 6.2, o.vib, .2);
    return end;
  }
  // The lead plays again on pulse 2, three sixteenths late and quiet, unless that voice is busy.
  function late(v, t, dur, m, vol, q, o) {
    const s = chip(), a = t + q.step * 3, end = a + Math.min(dur, q.step * 6), p = s.p2;
    if (p && p.end > a) return;
    const g = v.gain(1, v.out);
    for (const e of s.late) if (e.end > a) e.g.gain.setValueAtTime(0, a);
    s.late = s.late.filter(e => e.end > t); s.late.push({ g, t: a, end });
    pulse(v, 'p2', a, end - a, m, vol, {}, { ...o, tick: 0, vib: 0, bare: g });
  }
  const LEAD = { duty: 25, tick: 50, fall: .55, sus: 10, slow: .05, vib: 22 }, SOFT = { duty: 50, tick: 25, fall: .4, sus: 8, slow: .06, vib: 18, soft: 1 }, THIN = { duty: 12, tick: 25, fall: .6, sus: 9, slow: .08, vib: 24 };
  const sing = (o, vol) => function (v, t, dur, m, vel, q) { pulse(v, 'p1', t, dur, m, vol * vel, q, o); late(v, t, dur, m, vol * vel * .34, q, o); };

  const tri = (v, t, dur, m, q) => { // full volume or nothing; waits for the kick
    const s = chip(), f = mtof(m), end = t + Math.max(.03, dur * .9), g = take(v, 'tri', t, end), w = v.gain(.2, g), o = v.osc(Sound.K.R.tri4, f, t, end + .01, w);
    w.gain.setValueAtTime(.2, end - .006); w.gain.linearRampToValueAtTime(0, end);
    if (q.from) sweep(o.frequency, t, mtof(q.from), f, .06);
    if (s.boot > t && end > s.boot) { g.gain.setValueAtTime(0, t); g.gain.setValueAtTime(1, s.boot); }
  };
  function drop(v, t, f0, f1, d, vol) { // the triangle as a drum
    const s = chip(), p = s.tri, back = p && p.end > t + d + .02;
    if (p && p.end > t) { p.g.gain.setValueAtTime(0, t); if (back) p.g.gain.setValueAtTime(1, t + d); }
    s.boot = t + d;
    const g = v.gain(vol, v.out), o = v.osc(Sound.K.R.tri4, f0, t, t + d, g);
    sweep(o.frequency, t, f0, f1, d); g.gain.setValueAtTime(vol, t + d - .006); g.gain.linearRampToValueAtTime(0, t + d);
  }
  function noise(v, rank, t, dur, vol, speed, o) { // rank: at the same moment the more important hit wins
    const s = chip(), p = s.noi;
    if (p && p.end > t && ((Math.abs(p.t - t) < .004 && p.rank > rank) || (p.rank > rank && t < p.keep))) return;
    const g = take(v, 'noi', t, t + dur + .05), e = v.gain(0, g);
    s.noi.rank = rank; s.noi.keep = t + (o.keep || 0);
    v.noise(Sound.K.R.nes, t, steps(e.gain, t, dur, vol, o), e, speed);
  }

  const inst = {
    lead: sing(LEAD, .2), soft: sing(SOFT, .17), thin: sing(THIN, .21),
    harm(v, t, dur, m, vel, q) { pulse(v, 'p2', t, dur, m, .125 * vel, q, { duty: 25, fall: .5, sus: 8, slow: .06, vib: 16 }); },
    arp(v, t, dur, m, vel, q) { pulse(v, 'p2', t, dur, m, .15 * vel, q, { duty: 12, fall: 1, sus: 3, gate: .8, rel: 2 }); },
    chord(v, t, dur, ms, vel, q) { // three notes on one voice, a new one every two frames
      const R = Sound.K.R, len = Math.max(.04, dur * .88), g = v.gain(0, take(v, 'p2', t, t + len + .06)), end = steps(g.gain, t, len, .14 * vel, { fall: .7, sus: dur > .5 ? 5 : 3, slow: .06, rel: 3 });
      const o = v.osc(R.p25, mtof(ms[0]), t, end, g);
      for (let i = 0, a = t; a < end; i++, a += FR * 2) o.frequency.setValueAtTime(mtof(ms[i % ms.length]), a);
    },
    bass(v, t, dur, m, vel, q) { tri(v, t, dur, m, q); },
    tom(v, t, dur, m, vel) { const f = mtof(m); drop(v, t, f * 1.6, f * .7, .11, .28); },
    kick(v, t, dur, m, vel) { drop(v, t, 190, 44, .075, .3 * Math.min(1.1, vel)); noise(v, 1, t, .03, .1 * vel, .16, { fall: 4, sus: 0 }); },
    snare(v, t, dur, m, vel) { noise(v, 3, t, vel < .7 ? .05 : .13, .24 * vel, .62, { fall: vel < .7 ? 3 : 1.7, sus: 0, keep: .06 }); },
    hat(v, t, dur, m, vel) { noise(v, 0, t, vel > 1.1 ? .12 : .035, .17 * vel, 2.4, { fall: vel > 1.1 ? 1.8 : 5, sus: 0 }); },
    crash(v, t, dur, m, vel) { noise(v, 4, t, .75, .2 * vel, 1.15, { fall: .55, sus: 5, slow: .14, keep: .3 }); },
  };
  inst.chord.poly = true;

  // ---- writing helpers
  const row = (...x) => x.join(' | '), bars = (...x) => x.map(([s, n]) => s.repeat(n)).join('');
  // a pattern of chord tones: 1 2 3 of each three-note chord, + is the octave above
  const T = { Am: 'a4 c5 e5', F: 'a4 c5 f5', G: 'b4 d5 g5', C: 'g4 c5 e5', E: 'g#4 b4 e5', Dm: 'a4 d5 f5', Bb: 'bb4 d5 f5', 'G/B': 'g4 b4 d5', Em: 'g4 b4 e5', Fl: 'f4 a4 c5', Gm: 'g4 bb4 d5', C7: 'g4 bb4 e5', Eb: 'g4 bb4 eb5', D7: 'f#4 a4 c5', Bbl: 'f4 bb4 d5', Cm: 'g4 c5 eb5', B7: 'a4 b4 d#5', Fs: 'a4 c5 f#5', Cj: 'g4 b4 e5', A7: 'g4 a4 c#5', G7: 'f4 b4 d5', Fj: 'a4 c5 e5', Fm: 'ab4 c5 f5', Em7: 'g4 b4 d5', Dm7: 'f4 a4 c5', D: 'f#4 a4 d5' };
  const lay = (pat, r) => r.split(' ').map(c => { const n = T[c].split(' '); return pat.replace(/\$/g, `[${T[c]}]`).replace(/%(\d)(\+?)/g, (_, i, o) => n[i - 1].replace(/\d/, d => +d + (o ? 1 : 0))); }).join(' | ');
  const oct = (s, k = 1) => s.replace(/([a-g][#b]?)(\d)/g, (_, n, o) => n + (+o + k));
  const DRIVE = r => r.split(' ').map(n => { const h = oct(n); return `${n}:2 ${n}:2 ${h}:2 ${n}:2 ${n}:2 ${h}:2 ${n}:2 ${h}:2`; }).join(' | ');
  const ROLL = 'l1 %1 %2 %3 %2 %1+ %2 %3 %2 %1 %2 %3 %2 %1+ %2 %3 %2', BEAT = { kick: 'X.....x.X.......', snare: '....X.......X...', hat: 'x.xxx.x.x.xxx.x.' };

  const first = {
    name: 'Long Way Up', bpm: 152, order: 'I |: A A2 B C A2+2 B+2 T',
    parts: {
      I: {
        bars: 4, lead: `e5:3 e5:1 a5:2 .:2 e5:3 e5:1 b5:2 .:2 | e5:3 e5:1 c6:2 .:2 b5:2 a5:2 g5:2 e5:2 | e5:3 e5:1 a5:2 .:2 e5:3 e5:1 b5:2 .:2 | c6:4 b5:4 g#5:4 .:2 e5:2`,
        harm: `c5:3 c5:1 e5:2 .:2 d5:3 d5:1 g5:2 .:2 | c5:3 c5:1 a5:2 .:2 g5:2 f5:2 d5:2 b4:2 | c5:3 c5:1 e5:2 .:2 d5:3 d5:1 g5:2 .:2 | f5:4 f5:4 e5:4 .:2 b4:2`,
        bass: `a2:4 .:4 g2:4 .:4 | f2:4 .:4 g2:2 a2:2 b2:2 g2:2 | a2:4 .:4 g2:4 .:4 | f2:4 f2:4 e2:8`, drums: { kick: 'X.......X.......', snare: '.'.repeat(48) + 'x...x...x.x.xxxx', crash: 'X'.padEnd(32, '.') },
      },
      A: {
        bars: 8,
        lead: `a5:6! g5:1 a5:1 c6:4 b5:2 a5:2 | g5:3 a5:3 f5:6 .:2 c5:2 | d5:3 g5:3 b5:6! a5:2 g5:2 | g5:4 e5:8! .:2 e5:2
             | a5:6! g5:1 a5:1 c6:4 d6:2 c6:2 | a5:3 c6:3 f6:6! e6:2 c6:2 | d6:6 c6:2 b5:4 d6:4 | e6:3! b5:3 g#5:4 .:2 e5:2 g#5:2`,
        chord: lay('.:4 $:2 .:4 $:2 .:4', 'Am F G C Am F') + ' | .:4 [a4 d5 f5]:2 .:4 [b4 d5 g5]:2 .:4 | .:4 [g#4 b4 e5]:2 .:4 [g#4 b4 e5]:2 [g#4 b4 e5]:4',
        bass: DRIVE('a2 f2 g2') + ' | c3:2 c3:2 c4:2 c3:2 g#2:2 g#3:2 g#2:2 b2:2 | ' + DRIVE('a2 f2') + ' | d2:2 d2:2 d3:2 d2:2 g2:2 g3:2 g2:2 b2:2 | e2:2 e2:2 e3:2 e2:2 g#2:2 g#2:2 b2:2 g#2:2',
        drums: { ...BEAT, snare: bars(['....X.......X...', 7], ['....X..x..x.XxXx', 1]) },
      },
      A2: {
        bars: 8,
        lead: `a5:6! g5:1 a5:1 c6:4 b5:2 a5:2 | g5:3 a5:3 f5:6 .:2 c5:2 | d5:3 g5:3 b5:6! a5:2 g5:2 | g5:4 e5:8! .:2 e5:2
             | a5:6! g5:1 a5:1 c6:4 d6:2 c6:2 | a5:3 c6:3 f6:6! e6:2 f6:2 | d6:3 c6:1 d6:4 b5:3 a5:1 b5:4 | c6:2 b5:2 g#5:2 e5:4 .:2 g5:2 b5:2`,
        harm: `c5:6 b4:1 c5:1 e5:4 d5:2 c5:2 | c5:3 c5:3 a4:6 .:2 a4:2 | b4:3 b4:3 d5:6 c5:2 b4:2 | c5:4 c5:4 b4:4 .:2 b4:2
             | c5:6 b4:1 c5:1 e5:4 f5:2 e5:2 | c5:3 f5:3 a5:6 g5:2 a5:2 | f5:3 e5:1 f5:4 g5:3 f#5:1 g5:4 | g#5:2 g#5:2 e5:2 b4:4 .:2 d5:2 g5:2`,
        bass: DRIVE('a2 f2 g2') + ' | c3:2 c3:2 c4:2 c3:2 g#2:2 g#3:2 g#2:2 b2:2 | ' + DRIVE('a2 f2') + ' | d2:2 d2:2 d3:2 d2:2 g2:2 g3:2 g2:2 b2:2 | e2:2 e2:2 e3:2 e2:2 g2:2 g2:2 b2:2 g2:2',
        drums: { kick: 'X.....x.X.....x.', snare: bars(['....X.......X..o', 3], ['....X..o.x..X.xx', 1], ['....X.......X..o', 3], ['....X.x.X.x.XxXx', 1]), hat: 'x.xxx.x.x.xxx.X.', crash: 'X'.padEnd(128, '.') },
      },
      B: {
        bars: 8,
        lead: `e6:8! d6:2 c6:2 g5:4 | d6:6! b5:2 g5:8 | c6:6! b5:2 a5:4 e5:4 | g5:10 .:2 e5:2 g5:2 | a5:6! g5:2 a5:4 c6:4 | g5:6 c6:2 e6:8! | f6:6! e6:2 d6:4 a5:4 | b5:6 d6:2 g6:6! .:2`,
        arp: lay(ROLL, 'C G/B Am Em F C Dm G'),
        bass: `c3:3 c3:3 c3:2 g2:4 c3:2 g2:2 | b2:3 b2:3 b2:2 g2:4 b2:2 d3:2 | a2:3 a2:3 a2:2 e2:4 a2:2 b2:2 | e2:3 e2:3 e2:2 e3:4 g2:2 e2:2 | f2:3 f2:3 f2:2 c3:4 f2:2 a2:2 | e2:3 e2:3 e2:2 c3:4 e2:2 g2:2 | d2:3 d2:3 d2:2 a2:4 d2:2 f2:2 | g2:3 g2:3 g2:2 d3:4 b2:2 g2:2`,
        drums: { kick: 'X..X..X.X..X..X.', snare: bars(['....X.......X...', 7], ['....X...X.X.XXXX', 1]), hat: 'x.xxx.x.x.xxx.x.', crash: 'X'.padEnd(64, '.') },
      },
      C: { // half time, the square lead turns round and soft, toms answer
        bars: 8,
        soft: `.:2 d5:2 f5:2 a5:4! g5:2 f5:4 | e5:6 c5:2 a4:8 | .:2 d5:2 f5:2 a5:4! b5:2 c6:4 | a5:6 e5:2 c5:8 | d5:4 f5:2 bb5:6! a5:2 f5:2 | c6:6! a5:2 f5:8 | b4:2 e5:2 g#5:2 b5:6! a5:2 b5:2 | c6:2 b5:2 g#5:2 e5:4 .:6`,
        arp: `.:16 | .:8 l1 e5 . c5 . a4 . e4 . | .:16 | .:8 l1 e5 . c5 . a4 . e4 . | .:16 | .:8 l1 c5 . a4 . f4 . c4 . | .:16 | .:16`,
        bass: `d2:6 .:2 d2:2 .:2 a2:4 | a2:6 .:2 a2:2 .:2 e2:4 | d2:6 .:2 d2:2 .:2 a2:4 | a2:6 .:2 a2:2 .:2 c3:4 | bb2:6 .:2 bb2:2 .:2 f2:4 | f2:6 .:2 f2:2 .:2 a2:4 | e2:6 .:2 e2:2 .:2 g#2:4 | e2:2 .:2 e2:2 .:2 e2:2 .:6`,
        tom: `.:16 | .:16 | .:16 | .:12 a3:2 e3:2 | .:16 | .:12 a3:2 e3:2 | .:16 | .:10 b3:2 a3:1 g#3:1 e3:1 e3:1`,
        drums: { kick: 'X.........x.....', snare: bars(['........X.......', 7], ['........x.x.xxXX', 1]), hat: bars(['x...x...x...x...', 4], ['x.o.x.o.x.o.x.o.', 4]) },
      },
      T: { bars: 2, lead: `c6:4 a5:4 f5:4 a5:4 | b5:3 g#5:3 e5:4 .:2 e5:2 g5:2`, harm: `a5:4 f5:4 c5:4 f5:4 | g#5:3 e5:3 b4:4 .:2 b4:2 b4:2`, bass: `f2:2 f2:2 f3:2 f2:2 f2:2 f3:2 f2:2 f3:2 | e2:3 e2:3 e2:4 .:2 g#2:2 b2:2`, drums: { kick: 'X.....x.X.......X..X..X.........', snare: '....X.......X......x..x.x.x.XxXx', crash: 'X'.padEnd(32, '.') } },
    },
  };

  const night = {
    name: 'Wire District', bpm: 126, swing: [2, .58], order: 'I |: A A2 B C A2 B+2 T',
    parts: (() => {
      const g1 = 'g2:3 .:1 g3:1 .:1 g2:2 .:2 f2:1 .:1 g2:2 bb2:2', c1 = 'c2:3 .:1 c3:1 .:1 c2:2 .:2 bb2:1 .:1 c3:2 e2:2', eb = 'eb2:3 .:1 eb3:1 .:1 eb2:2 .:2 bb2:1 .:1 eb3:2 e2:2', f1 = 'f2:3 .:1 f3:1 .:1 f2:2 .:2 c3:1 .:1 f3:2 f#2:2', d1 = 'd2:3 .:1 d3:1 .:1 d2:2 .:2 c3:1 .:1 a2:2 f#2:2';
      const FUNK = { kick: 'X..x..x...x...x.', snare: '....X..o.o..X..o', hat: 'x.xxo.xxx.xxo.X.' };
      return {
        I: { bars: 4, bass: row(g1, c1, g1, c1), chord: `.:16 | .:16 | ` + lay('.:4 $:1 .:5 $:2 .:4', 'Gm C7'), drums: { hat: 'x.xxo.xxx.xxo.xo', kick: bars(['X...............', 2], ['X..x..x...x...x.', 2]), snare: bars(['................', 3], ['........x..x.xXx', 1]) } },
        A: {
          bars: 8,
          lead: `.:2 g5:1 .:1 bb5:2 .:1 g5:1 c6:3! bb5:1 g5:2 f5:2 | e5:3 f5:1 g5:4 .:4 d5:2 f5:2 | .:2 g5:1 .:1 bb5:2 .:1 g5:1 d6:3! c6:1 bb5:2 g5:2 | c6:3 bb5:1 g5:4 .:8
               | .:2 eb6:3! d6:1 bb5:2 g5:4 bb5:2 c6:2 | a5:3 c6:3 f6:4! eb6:2 c6:4 | d6:6! c6:1 d6:1 bb5:4 g5:4 | f#5:3 a5:3 c6:4 bb5:2 a5:4`,
          chord: lay('.:4 $:1 .:5 $:2 .:4', 'Gm C7 Gm C7 Eb F Gm D7'), bass: row(g1, c1, g1, c1, eb, f1, g1, d1), drums: { ...FUNK, crash: 'X'.padEnd(128, '.') },
        },
        A2: {
          bars: 8,
          lead: `.:2 g5:1 .:1 bb5:2 .:1 g5:1 c6:3! bb5:1 g5:2 f5:2 | e5:3 f5:1 g5:4 .:4 d5:2 f5:2 | .:2 g5:1 .:1 bb5:2 .:1 g5:1 d6:3! c6:1 bb5:2 g5:2 | c6:3 bb5:1 g5:4 .:8
               | .:2 eb6:3! d6:1 bb5:2 g5:4 bb5:2 c6:2 | a5:3 c6:3 f6:4! g6:2 f6:4 | d6:3 bb5:1 g5:4 .:2 d6:2 f6:2 d6:2 | f#6:3! d6:1 c6:2 a5:4 .:2 a5:2 c6:2`,
          harm: `.:2 d5:1 .:1 g5:2 .:1 d5:1 eb5:3 d5:1 bb4:2 bb4:2 | c5:3 c5:1 e5:4 l1 g4 bb4 c5 e5 bb4:2 d5:2 | .:2 d5:1 .:1 g5:2 .:1 d5:1 bb5:3 a5:1 g5:2 d5:2 | e5:3 d5:1 c5:4 l1 e5 g5 bb5 g5 e5 g5 c6 .
               | .:2 g5:3 f5:1 g5:2 eb5:4 g5:2 g5:2 | f5:3 a5:3 c6:4 c6:2 a5:4 | bb5:3 g5:1 d5:4 .:2 bb5:2 a5:2 bb5:2 | a5:3 a5:1 f#5:2 d5:4 .:2 f#5:2 a5:2`,
          bass: row(g1, c1, g1, c1, eb, f1, g1, d1), drums: { ...FUNK, snare: bars(['....X..o.o..X..o', 7], ['....X..x.xx.XxXX', 1]) },
        },
        B: {
          bars: 8,
          lead: `d6:6! f6:2 d6:4 bb5:4 | c6:6! a5:2 f5:8 | bb5:6 d6:2 bb5:4 g5:4 | a5:10 .:2 d5:2 f5:2 | g5:3 bb5:3 eb6:6! d6:2 c6:2 | d6:6 bb5:2 f5:4 bb5:4 | c6:3 eb6:3 g6:6! f6:2 eb6:2 | d6:6 c6:2 a5:4 f#5:4`,
          arp: lay('l1 %1 . %3 %2 . %3 %1+ . %1 . %3 %2 . %3 %1+ %3', 'Bbl Fl Gm Dm Eb Bbl Cm D7'),
          bass: `bb2:4 .:2 bb2:2 f2:2 .:2 bb2:2 bb2:2 | a2:4 .:2 a2:2 f2:2 .:2 a2:2 a2:2 | g2:4 .:2 g2:2 d2:2 .:2 g2:2 g2:2 | d2:4 .:2 d2:2 a2:2 .:2 d2:2 d2:2 | eb2:4 .:2 eb2:2 bb2:2 .:2 eb2:2 eb2:2 | d2:4 .:2 d2:2 bb2:2 .:2 d2:2 d2:2 | c2:4 .:2 c2:2 g2:2 .:2 c2:2 eb2:2 | d2:4 .:2 d2:2 f#2:2 .:2 a2:2 f#2:2`,
          drums: { kick: 'X.....x.X.x.....', snare: bars(['....X.......X..o', 7], ['....X..o.xx.XxXX', 1]), hat: 'x.x.x.x.x.x.x.X.', crash: 'X'.padEnd(128, '.') },
        },
        C: { // the bass has the tune, the pulses only comment
          bars: 8,
          bass: `g2:2 g3:1 .:1 f3:2 d3:1 .:1 c3:1 d3:1 .:1 bb2:1 g2:2 f2:2 | g2:2 .:2 bb2:2 c3:1 .:1 db3:1 c3:1 .:1 bb2:1 g2:4 | g2:2 g3:1 .:1 f3:2 d3:1 .:1 c3:1 d3:1 .:1 f3:1 g3:4 | eb2:2 eb3:2 .:2 eb2:2 f2:2 f3:2 .:2 f2:2
               | g2:2 g3:1 .:1 f3:2 d3:1 .:1 c3:1 d3:1 .:1 bb2:1 g2:2 f2:2 | g2:2 .:2 bb2:2 c3:1 .:1 db3:1 c3:1 .:1 bb2:1 g2:4 | c2:2 c3:2 .:2 c2:2 eb2:2 eb3:2 .:2 eb2:2 | d2:3 d2:3 d2:2 f#2:2 a2:2 c3:2 .:2`,
          chord: `.:16 | .:12 [bb4 d5 f5]:1 .:1 [bb4 d5 f5]:2 | .:16 | [g4 bb4 eb5]:4 .:4 [a4 c5 f5]:4 .:4 | .:16 | .:12 [bb4 d5 f5]:1 .:1 [bb4 d5 f5]:2 | [g4 c5 eb5]:4 .:4 [g4 bb4 eb5]:4 .:4 | [f#4 a4 c5]:16`,
          thin: `.:16 | .:16 | .:8 .:2 d6:1 c6:1 bb5:1 g5:3 | .:16 | .:16 | .:16 | .:8 .:2 bb5:1 c6:1 d6:1 g6:3 | a5:3 c6:3 d6:6! .:4`,
          drums: { kick: 'X..x..x...x.....', snare: bars(['....X.......X...', 3], ['....X.......X.xx', 1], ['....X.......X...', 3], ['x.x.x.x.xxxxXXXX', 1]), hat: bars(['o.oo..oo..oo....', 7], ['................', 1]) },
        },
        T: { bars: 2, lead: `.:2 g5:1 .:1 bb5:2 .:1 c6:1 db6:3! c6:1 bb5:2 g5:2 | f#5:3 a5:3 c6:4 .:6`, harm: `.:2 d5:1 .:1 g5:2 .:1 g5:1 bb5:3 g5:1 g5:2 d5:2 | d5:3 f#5:3 a5:4 .:6`, bass: 'g2:3 .:1 g3:1 .:1 g2:2 eb2:3 .:1 eb3:1 .:1 eb2:2 | d2:3 d2:3 d2:4 .:2 a2:2 f#2:2', drums: { kick: 'X..x..x...x...x.X..X..X.........', snare: '....X..o.o..X..o...x..x...x.xxXX' } },
      };
    })(),
  };

  const shed = {
    name: 'Spare Lives', bpm: 100, trim: 1.3, swing: [2, .6], order: 'I |: A A2 B C',
    parts: (() => {
      const BOSSA = n => { const [a, b] = n.split('/'); return `${a}:3 .:3 ${b}:1 .:1 ${b}:3 .:3 ${a}:1 .:1`; }, line = r => r.split(' ').map(BOSSA).join(' | ');
      const COMP = '$:1 .:2 $:1 .:2 $:1 .:3 $:1 .:2 $:1 .:2', BRUSH = { kick: 'X.....o.x.....o.', snare: '....o.......o..-', hat: 'x.o-x.o-x.o-x.oo' };
      return {
        I: { bars: 2, chord: lay(COMP, 'Cj G7'), bass: line('c3/g2 g2/d3'), drums: { hat: 'x.o-x.o-x.o-x.oo' } },
        A: {
          bars: 8,
          soft: `.:2 e5:2 g5:2 b5:2 ~a5:3! g5:1 e5:4 | c#5:3 e5:1 g5:4 .:4 e5:2 g5:2 | f5:3! e5:1 d5:4 .:2 a5:2 ~c6:2 a5:2 | b5:3 a5:1 f5:4 .:8
               | .:2 g5:2 b5:2 d6:2 ~b5:3! g5:1 e5:4 | c#6:3! a5:1 g5:4 .:4 e5:2 g5:2 | f5:3 a5:1 c6:4 b5:3! c6:1 d6:4 | b5:3 g5:1 d5:4 .:8`,
          chord: lay(COMP, 'Cj A7 Dm7 G7 Em7 A7') + ' | [f4 a4 c5]:1 .:2 [f4 a4 c5]:1 .:4 [f4 b4 d5]:1 .:2 [f4 b4 d5]:1 .:4 | ' + lay(COMP, 'G7'),
          bass: line('c3/g2 a2/e2 d3/a2 g2/d3 e2/b2 a2/e2') + ' | d2:3 .:3 d2:2 g2:3 .:3 g2:2 | g2:3 .:3 d3:2 b2:2 a2:2 g2:2 b2:2', drums: BRUSH,
        },
        A2: {
          bars: 8,
          soft: `.:2 e5:2 g5:2 b5:2 ~a5:3! g5:1 e5:4 | c#5:3 e5:1 g5:4 .:4 e5:2 g5:2 | f5:3! e5:1 d5:4 .:2 a5:2 ~c6:2 a5:2 | b5:3 a5:1 f5:4 .:8
               | .:2 g5:2 b5:2 d6:2 ~e6:3! d6:1 b5:4 | c#6:3 a5:1 g5:4 .:4 e5:2 g5:2 | f5:3! a5:1 c6:4 b5:3 a5:1 f5:4 | e5:6 .:10`,
          harm: `.:2 c5:2 e5:2 g5:2 ~e5:3 e5:1 b4:4 | a4:3 c#5:1 e5:4 .:4 c#5:2 e5:2 | d5:3 c5:1 a4:4 .:2 f5:2 a5:2 f5:2 | g5:3 f5:1 d5:4 .:2 l1 d5 f5 g5 b5 g5 f5
               | .:2 e5:2 g5:2 b5:2 ~g5:3 b5:1 g5:4 | a5:3 e5:1 c#5:4 .:4 c#5:2 e5:2 | d5:3 f5:1 a5:4 g5:3 f5:1 d5:4 | c5:6 l1 g4 c5 e5 g5 c6:2 .:4`,
          bass: line('c3/g2 a2/e2 d3/a2 g2/d3 e2/b2 a2/e2') + ' | d2:3 .:3 d2:2 g2:3 .:3 g2:2 | c2:3 .:3 g2:2 c3:2 .:2 c3:2 e2:2', drums: { ...BRUSH, snare: '....x.......x..-' },
        },
        B: {
          bars: 8,
          lead: `a5:6! c6:2 e6:4! c6:4 | d6:6 c6:2 ab5:4 f5:4 | g5:6 b5:2 d6:4! b5:4 | c#6:6 a5:2 g5:8 | f5:3 a5:1 d6:4! c6:4 a5:4 | b5:6 g5:2 f5:4 d5:4 | e5:3 g5:1 b5:4 a5:3 g5:1 e5:4 | g5:4 bb5:8 .:4`,
          arp: lay('l1 %1 . %3 . %2 . %3 . %1 . %3 . %2 . %3 .', 'Fj Fm Em7 A7 Dm7 G7 Cj C7'),
          bass: `f2:3 .:1 c3:2 .:2 f2:2 a2:2 c3:4 | f2:3 .:1 c3:2 .:2 f2:2 ab2:2 c3:4 | e2:3 .:1 b2:2 .:2 e2:2 g2:2 b2:4 | a2:3 .:1 e3:2 .:2 a2:2 g2:2 e2:4 | d2:3 .:1 a2:2 .:2 d2:2 f2:2 a2:4 | g2:3 .:1 d3:2 .:2 g2:2 b2:2 d3:4 | c3:3 .:1 g2:2 .:2 c3:2 b2:2 a2:4 | c3:3 .:1 g2:2 .:2 c3:2 bb2:2 g2:4`,
          drums: { kick: 'X.....x.x.....x.', snare: bars(['....x.......x..-', 7], ['....x.......x.xx', 1]), hat: 'x.o.x.o.x.o.x.X.', crash: 'x'.padEnd(128, '.') }, gain: { arp: .85 },
        },
        C: { // a drop: one voice asks, the other answers
          bars: 8,
          thin: `a4:2, c5:2, e5:4, .:8 | .:16 | g4:2, b4:2, e5:4, .:8 | .:16 | a4:2, c5:2, f5:4, .:8 | .:16 | .:16 | .:8 .:2 g5:2 a5:2 b5:2`,
          arp: `.:8 l1 e6 . c6 . a5 . e5 . | .:16 | .:8 l1 e6 . b5 . g5 . e5 . | .:16 | .:8 l1 f6 . d6 . a5 . f5 . | .:16 | .:16 | .:16`,
          chord: `.:16 | .:4 [ab4 c5 f5]:2 .:2 [ab4 c5 f5]:4 .:4 | .:16 | .:4 [g4 a4 c#5]:2 .:2 [g4 a4 c#5]:4 .:4 | .:16 | .:4 [f4 a4 c5]:2 .:2 [f4 a4 c5]:4 .:4 | [f4 b4 d5]:1 .:2 [f4 b4 d5]:1 .:4 [f4 b4 d5]:1 .:2 [f4 b4 d5]:1 .:4 | [f4 a4 d5]:4 .:12`,
          bass: `f2:8 .:8 | f2:3 .:3 c3:2 ab2:2 .:6 | e2:8 .:8 | a2:3 .:3 e2:2 c#2:2 .:6 | d2:8 .:8 | d2:3 .:3 a2:2 f2:2 .:6 | g2:3 .:3 g2:2 a2:2 .:2 b2:2 .:2 | g2:6 .:10`,
          drums: { hat: 'x..ox..ox..ox..o', kick: bars(['X...............', 6], ['X.....x.x.....x.', 1], ['X...............', 1]), snare: bars(['............o...', 7], ['........o.o.xoxx', 1]) },
        },
      };
    })(),
  };

  const vulture = {
    name: 'Iron Beak', bpm: 172, trim: .93, order: 'I |: A A2 B C A2+1 B+1 T',
    parts: (() => {
      const e = 'e2:2 e2:1 e2:1 e3:2 e2:2 bb2:2 a2:2 g2:2 f2:2', em = 'e2:2 e2:1 e2:1 e3:2 e2:2 e2:2 g2:2 b2:2 g2:2', f = 'f2:2 f2:1 f2:1 f3:2 f2:2 c3:2 a2:2 f2:2 c3:2', b = 'b2:2 b2:1 b2:1 b3:2 b2:2 a2:2 f#2:2 d#2:2 f#2:2', a = 'a2:2 a2:1 a2:1 a3:2 a2:2 e2:2 a2:2 c3:2 e3:2', bb = 'bb2:2 bb2:1 bb2:1 bb3:2 bb2:2 f2:2 bb2:2 d3:2 f3:2';
      const WAR = { kick: 'X..xX..xX..xX.x.', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' };
      return {
        I: { bars: 4, lead: `.:16 | .:8 e5:1 f5:1 e5:1 d#5:1 e5:4 | .:16 | b5:2 bb5:2 a5:2 g#5:2 g5:2 f#5:2 f5:2 d#5:2`, harm: `.:16 | .:16 | .:8 bb4:1 b4:1 bb4:1 a4:1 bb4:4 | b4:2 bb4:2 a4:2 g#4:2 g4:2 f#4:2 f4:2 d#4:2`, bass: row(e, e, e, 'b2:4 a2:4 g2:4 f2:4'), drums: { kick: 'X...X...X...X...', snare: bars(['................', 2], ['............x.xx', 1], ['x.x.x.x.xxxxXXXX', 1]), crash: 'X'.padEnd(64, '.') } },
        A: {
          bars: 8,
          lead: `e5:3! e5:1 .:2 bb5:4! a5:2 g5:2 e5:2 | f5:3! f5:1 .:2 c6:4! a5:2 f5:4 | e5:3! e5:1 .:2 bb5:4! a5:2 g5:2 bb5:2 | b5:6! a5:1 b5:1 f#5:4 d#5:4 | c6:6! b5:1 c6:1 a5:4 e5:4 | bb5:6 d6:2 f6:4! d6:4 | e6:6! d#6:1 e6:1 b5:4 g5:4 | f#5:2 a5:2 b5:2 d#6:6! .:4`,
          chord: lay('.:4 $:2 .:4 $:2 .:4', 'Em F Em B7 Am Bb Em B7'), bass: row(e, f, e, b, a, bb, em, b), drums: { ...WAR, snare: bars(['....X.......X...', 7], ['....X...X.X.XXXX', 1]), crash: 'X'.padEnd(128, '.') },
        },
        A2: {
          bars: 8,
          lead: `e5:3! e5:1 .:2 bb5:4! a5:2 g5:2 e5:2 | f5:3! f5:1 .:2 c6:4! a5:2 f5:4 | e5:3! e5:1 .:2 bb5:4! a5:2 g5:2 bb5:2 | b5:6! a5:1 b5:1 f#5:4 d#5:4 | c6:6! b5:1 c6:1 a5:4 c6:4 | d6:6 f6:2 bb6:4! f6:4 | e6:3 d#6:1 e6:2 b5:2 g5:3 f#5:1 g5:4 | a5:2 b5:2 d#6:2 f#6:6! .:4`,
          harm: `g4:3 g4:1 .:2 e5:4 e5:2 bb4:2 g4:2 | a4:3 a4:1 .:2 a5:4 f5:2 c5:4 | g4:3 g4:1 .:2 e5:4 e5:2 bb4:2 g5:2 | f#5:6 f#5:1 f#5:1 d#5:4 b4:4 | a5:6 g#5:1 a5:1 e5:4 a5:4 | f5:6 bb5:2 d6:4 bb5:4 | g5:3 f#5:1 g5:2 g5:2 e5:3 d#5:1 e5:4 | d#5:2 f#5:2 a5:2 b5:6 .:4`,
          bass: row(e, f, e, b, a, bb, em, b), drums: { ...WAR, kick: 'X.xxX.xxX.xxX.xx', snare: bars(['....X.......X..o', 7], ['X..X..X.X.X.XXXX', 1]) },
        },
        B: { // broken chords climb over a creeping bass
          bars: 8,
          thin: `l1 a4 c5 e5 a5 e5 c5 a4 c5 e5 a5 c6 a5 e5:2 .:2 | l1 g#4 b4 d5 f5 d5 b4 g#4 b4 d5 f5 g#5 f5 d5:2 .:2 | l1 g4 bb4 e5 g5 e5 bb4 g4 bb4 e5 g5 bb5 g5 e5:2 .:2 | l1 f#4 a4 d#5 f#5 d#5 a4 f#4 a4 d#5 f#5 a5 f#5 d#5:2 .:2
               | l1 a4 c5 f5 a5 f5 c5 a4 c5 f5 a5 c6 a5 f5:2 .:2 | l1 g#4 c5 f5 g#5 f5 c5 g#4 c5 f5 g#5 c6 g#5 f5:2 .:2 | l1 a4 b4 d#5 f#5 d#5 b4 a4 b4 d#5 f#5 a5 b5 a5 f#5 d#5 b4 | c5:2 d#5:2 f#5:2 a5:2 c6:2 b5:2 a5:2 f#5:2`,
          harm: `.:12 e5:4 | f5:12 .:4 | .:12 bb4:4 | a4:12 .:4 | .:12 c5:4 | f5:12 .:4 | .:16 | .:8 d#5:4 b4:4`,
          bass: `a2:4 a2:2 a2:6 a2:2 a2:2 | g#2:4 g#2:2 g#2:6 g#2:2 g#2:2 | g2:4 g2:2 g2:6 g2:2 g2:2 | f#2:4 f#2:2 f#2:6 f#2:2 f#2:2 | f2:4 f2:2 f2:6 f2:2 f2:2 | f2:4 f2:2 f2:6 f2:2 f2:2 | b2:2 b2:2 b3:2 b2:2 a2:2 a3:2 a2:2 f#2:2 | f#2:2 f#2:2 f#3:2 f#2:2 b2:2 b2:2 a2:2 f#2:2`,
          drums: { kick: 'X...x.X.....x.x.', snare: bars(['........X.......', 6], ['....X.......X...', 1], ['X.x.X.x.XxXxXXXX', 1]), hat: 'x.xxx.xxx.xxx.xx', crash: 'X'.padEnd(64, '.') },
        },
        C: { // half speed, a long low tune
          bars: 8,
          soft: `e5:8! g5:4 b5:4 | c6:10 b5:2 g5:4 | a5:8! c6:4 e6:4 | d#6:12 .:4 | e6:8! c6:4 g5:4 | bb5:10! a5:2 f5:4 | g5:6 f#5:2 e5:8 | d#5:8 f#5:4 b5:4`,
          arp: lay('l2 %1 %3 %2 %3 %1 %3 %2 %3', 'Em C Am B7 C Bb Em B7'),
          bass: `e2:6 .:2 e2:2 .:2 b2:4 | c3:6 .:2 c3:2 .:2 g2:4 | a2:6 .:2 a2:2 .:2 e2:4 | b2:6 .:2 b2:2 .:2 f#2:4 | c3:6 .:2 c3:2 .:2 g2:4 | bb2:6 .:2 bb2:2 .:2 f2:4 | e2:6 .:2 e2:2 .:2 g2:4 | b2:6 .:2 b2:2 a2:2 f#2:2 d#2:2`,
          drums: { kick: 'X.....x.........', snare: bars(['........X.......', 7], ['x...x...x.x.xxXX', 1]), hat: bars(['x...x...x...x...', 4], ['x.x.x.x.x.x.x.x.', 4]) },
        },
        T: { bars: 2, lead: 'e6:2 d#6:2 d6:2 c#6:2 c6:2 b5:2 bb5:2 a5:2 | g#5:2 g5:2 f#5:2 f5:2 d#5:4! .:4', harm: 'bb5:2 a5:2 g#5:2 g5:2 f#5:2 f5:2 e5:2 d#5:2 | d5:2 c#5:2 c5:2 b4:2 a4:4 .:4', bass: 'e2:4 g2:4 bb2:4 a2:4 | g#2:4 f#2:4 b2:4 .:4', drums: { kick: 'X...X...X...X...X...X...X.......', snare: '....x...x.x.x.x.x.x.xxxxX...X.XX' } },
      };
    })(),
  };

  const stamp = {
    name: 'Stage Clear', bpm: 150, once: true, order: 'A',
    parts: { A: { bars: 3, lead: `g5:1 g5:1 g5:2 c6:3 g5:1 e6:3! d6:1 c6:2 e6:2 | f6:3! e6:1 d6:2 f6:2 g6:8! | -:8 .:8`, harm: `e5:1 e5:1 e5:2 g5:3 e5:1 c6:3 b5:1 g5:2 c6:2 | a5:3 g5:1 a5:2 b5:2 l1 c6 g5 e5 g5 c6 g5 e5 g5 | l1 c6 g5 e5 g5 c6:4 .:8`, bass: `c3:4 c3:2 g2:2 c3:4 c3:2 bb2:2 | f2:4 f2:2 g2:2 c3:2 c3:1 c3:1 g2:2 e2:2 | c2:8 .:8`, drums: { kick: 'X...x.x.X...x.x.X...x...X.xxx.x.X...............', snare: 'xxx.X.......X.x.....X.x.X...X...................', crash: '........................X.......X...............' } } },
  };
  const fall = {
    name: 'Out of Lives', bpm: 126, once: true, order: 'A',
    parts: { A: { bars: 2, lead: `a5:1! g#5:1 g5:1 f#5:1 f5:2 .:2 e5:3 f5:1 e5:2 c5:2 | ~b4:3 c5:1 d5:4 ~g#4:8`, harm: `e5:1 d#5:1 d5:1 c#5:1 c5:2 .:2 c5:3 d5:1 c5:2 a4:2 | ~f4:3 a4:1 b4:4 ~e4:8`, bass: `a3:1 g#3:1 g3:1 f#3:1 f3:2 .:2 a2:4 f2:4 | d2:6 .:2 e2:6 .:2`, drums: { snare: 'x...X...........................', kick: 'X.......x.......x.......x.......', crash: 'X...............................' } } },
  };

  Sound.band(1, {
    trim: 1,
    room: [.4, .4],
    echo: { steps: 3, fb: 0, tone: 3000 },
    bus(K, input, out, own) { // the television: no deep lows, a soft top
      const hp = own(K.R.ctx.createBiquadFilter()), lp = own(K.R.ctx.createBiquadFilter());
      hp.type = 'highpass'; hp.frequency.value = 45; hp.Q.value = .5;
      lp.type = 'lowpass'; lp.frequency.value = 7800; lp.Q.value = .4;
      input.connect(hp); hp.connect(lp); lp.connect(out);
    },
    mix: {}, inst,
    songs: { garage: shed, level: [first, night], boss: vulture, clear: stamp, dead: fall },
  });
}
