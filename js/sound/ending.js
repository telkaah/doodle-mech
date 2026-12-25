// The ending. One song for all nine bands, so only the tracks that every band has, and it has to work as four voices on the 8-bit chip.
// Before the loop: 20 bars, ten scenes of two bars each, one band after the other, so every step brings something new.
// A lone tune on the empty page (A), bass (B), chords (C), kick and hat (D), snare (E), answering notes (F),
// then the hero theme of the last boss, relaxed and complete (H, J), ending on D.
// The loop (L, M) is that theme at half speed, for the quiet screen with the numbers and the credits.
{
  const D = '[f#3 a3 d4]', G = '[g3 b3 d4]', Bm = '[f#3 b3 d4]', Em = '[g3 b3 e4]', A = '[e3 a3 c#4]';
  const bar = (...c) => c.map(x => x + ':16').join(' | ');
  const full = { kick: 'X.......x.x..... x.......x.......', snare: '....x.......x... ....x.......x..o', hat: 'x.o.x.o.x.o.x.o.' };

  // The quiet screen is played by whichever band the player wears: evened out per band (pack numbers).
  const QUIET = { 0: 1.9, 8: 1.12, 1: 1.35, 2: 1.43, 3: .77, 5: .78, 4: 1.19, 6: 1.26, 7: 1.07 };

  Sound.final({
    name: 'The Whole Page', trim: 1.1, bpm: 112, order: 'A B C D E F H J |: L M',
    levels: { J: { 7: .85 }, L: QUIET, M: QUIET },
    parts: {
      A: { bars: 2, lead: 'a4:6 .:2 f#4:6 .:2 | d4:6 .:2 e4:6 .:2' },
      B: { bars: 2, lead: 'a4:6 f#4:2 d4:4 e4:4 | g4:6 a4:2 b4:8', bass: 'd2:14 .:2 | g2:14 .:2' },
      C: { bars: 2, lead: 'd5:6 b4:2 f#4:4 a4:4 | b4:6 a4:2 g4:8', bass: 'b1:8 b1:4 f#2:4 | g2:8 g2:4 a2:4', chord: bar(Bm, G), gain: { chord: .8 } },
      D: { bars: 2, lead: 'a4:6 f#4:2 d4:4 e4:4 | g4:6 a4:2 b4:4 d5:4', bass: 'd2:6 d2:2 a2:8 | g2:6 g2:2 d2:4 g2:4', chord: bar(D, G), drums: { kick: 'x.......x.......', hat: '....o.......o...' } },
      E: { bars: 2, lead: 'd5:6 c#5:2 b4:4 d5:4 | e5:6 d5:2 b4:8', bass: 'b1:6 b1:2 f#2:4 b1:4 | e2:6 e2:2 b1:4 e2:4', chord: bar(Bm, Em), drums: { kick: 'x.......x.x.....', snare: '....o.......o...', hat: 'x.o.x.o.x.o.x.o.' } },
      F: { bars: 2, lead: 'b4:4 d5:4 g5:6! f#5:2 | e5:8 c#5:4 a4:4', bass: 'g1:6 g1:2 d2:4 g2:4 | a1:4 a1:4 b1:4 c#2:4', chord: bar(G, A), arp: '.:8 b3:2 d4:2 g4:4 | .:8 a3:2 c#4:2 e4:4',
        drums: { kick: 'x.......x.x..... x...x...x...x...', snare: '....x.......x... ....x...o.o.xoxx', hat: 'x.o.x.o.x.o.x.o. x.o.x.o.........' } },
      H: { bars: 4, lead: 'd4:4! f#4:2 a4:2 ~d5:8! | c#5:3 d5:1 e5:4 a4:8 | ~b4:4 d5:2 f#5:6! e5:2 d5:2 | ~g5:6! f#5:2 d5:4 b4:4',
        bass: 'd2:6! d2:2 a2:4 d2:4 | c#2:6 c#2:2 a2:4 c#2:4 | b1:6 b1:2 f#2:4 b1:4 | g1:6 g1:2 d2:4 g2:4', chord: bar(D, A, Bm, G),
        arp: '.:8 f#4:2 a4:2 d5:4 | .:8 c#4:2 e4:2 a4:4 | .:16 | .:8 g4:2 b4:2 d5:4', drums: { ...full, crash: 'X' + '.'.repeat(63) } },
      J: { bars: 4, lead: '~a4:4 d5:4 f#5:6! e5:2 | d5:3 e5:1 b4:4 ~d5:8 | e5:3! f#5:3 g5:2 ~a5:4! c#5:4 | ~d5:14! .:2',
        bass: 'f#2:6 f#2:2 d2:4 f#2:4 | g2:6 g2:2 d2:4 g1:4 | e2:6 e2:2 a1:4 c#2:4 | d2:14! .:2', chord: `${D}:16 | ${G}:16 | ${Em}:8 ${A}:8 | [a3 d4 f#4]:14! .:2`,
        arp: '.:16 | .:8 b4:2 g4:2 d4:4 | .:16 | .:4 a4:4 f#4:4 d4:4',
        drums: { kick: 'X.......x.x..... x.......x....... x.......x...x... X...............', snare: '....x.......x... ....x.......x..o ....x.......xoxx ................', hat: 'x.o.x.o.x.o.x.o.'.repeat(3) + '................', crash: 'X' + '.'.repeat(47) + 'X' + '.'.repeat(15) } },

      L: { bars: 8, lead: 'v85 d4:8 f#4:4 a4:4 | d5:16 | c#5:6 d5:2 e5:8 | a4:16 | b4:8 d5:4 f#5:4 | -:4 e5:4 d5:8 | g5:12 f#5:4 | d5:8 b4:8',
        bass: 'v80 d2:12 a2:4 | d2:16 | c#2:12 a1:4 | c#2:16 | b1:12 f#2:4 | b1:16 | g1:12 d2:4 | g2:16', chord: 'v60 ' + bar(D, D, A, A, Bm, Bm, G, G),
        arp: 'v55 .:16 | .:8 f#4:4 a4:4 | .:16 | .:8 c#4:4 e4:4 | .:16 | .:16 | .:16 | .:8 d4:4 g4:4' },
      M: { bars: 8, lead: 'v85 a4:8 d5:8 | f#5:12 e5:4 | d5:6 e5:2 b4:8 | d5:16 | e5:8 g5:8 | -:4 f#5:4 e5:8 | e5:12 c#5:4 | a4:14 .:2',
        bass: 'v80 f#2:12 d2:4 | f#2:16 | g2:12 d2:4 | g1:16 | e2:12 b1:4 | e2:16 | a1:12 e2:4 | a1:12 c#2:4', chord: 'v60 ' + bar(D, D, G, G, Em, Em, A, A),
        arp: 'v55 .:16 | .:8 a4:4 f#4:4 | .:16 | .:8 g4:4 b4:4 | .:16 | .:16 | .:16 | .:8 c#4:4 e4:4', drums: { hat: '....-.......-...' } },
    },
  }, 'ending');
}
