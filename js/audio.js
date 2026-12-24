// Audio. Everything is synthesised with Web Audio: no samples, no files.
// One set of compositions (data below) is played by nine "orchestras", one per graphics era.
// The index is the era's pack number, not its place in the story:
//   0 school desk (humming, kazoo, pencil taps)   1 NES   2 SNES   3 CD era   4 modern HD
//   5 3D console (big beat, trance)   6 remake (cinematic hybrid)   7 living ink (jazz-funk band)
//   8 vector arcade cabinet, 1979, played between 0 and 1: one buzzy voice, a two-note heartbeat,
//     noise bursts and silence, all dry and mono
// Public API: Sound.init, Sound.era, Sound.music, Sound.sfx, Sound.setVolume, Sound.duck, Sound.pause.

const Sound = (() => {

  // ---------------------------------------------------------------- compositions

  const SCALES = {
    minor: [0, 2, 3, 5, 7, 8, 10],
    major: [0, 2, 4, 5, 7, 9, 11],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
  };

  // Drum lines: x hit, o ghost, . rest. `fill` replaces the snare in the last bar of a section.
  const DRUMS = {
    heroic: { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', fill: '....x.....x.xxxx' },
    drive:  { k: 'x...x...x...x...', s: '....x.......x...', h: 'x.xox.xox.xox.xo', fill: '....x...x.x.xxxx' },
    broken: { k: 'x.x.......x..x..', s: '....x..o.o..x...', h: 'x.x.x.x.x.x.x.x.', fill: '....x..o.oxox.xx' },
    march:  { k: 'x.......x.......', s: '....x..o....x.oo', h: 'x...x...x...x...', fill: 'x.ooxooox.xxxxxx' },
    gallop: { k: 'x..xx..xx..xx..x', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', fill: '....x...xxxxxxxx' },
    stomp:  { k: 'x.x...x.x.x...x.', s: '....x.......x..o', h: 'xoxoxoxoxoxoxoxo', fill: 'x.x.x.x.xxxxxxxx' },
    lazy:   { k: 'x.........x.....', s: '....x.......x...', h: 'x..ox..ox..ox..o', fill: '....x.......x.xx' },
    none:   { k: '................', s: '................', h: '................', fill: '................' },
  };

  // Melody bars are 16 sixteenth steps: a number is a scale degree (7 = octave up, '#' raises a
  // semitone), '-' holds, '.' rests. Chords are one per bar, as a scale degree ('#' = major third).
  // bass: 1 root, 3 third, 5 fifth, 8 octave, - hold. arp: 0..2 chord tones, 3 root an octave up.
  const SONGS = {
    title: {
      name: 'Pencil Hero', root: 62, scale: 'minor', bpm: 132,
      A: {
        ch: '0 5 2 6 0 5 6 0', drums: 'heroic', bass: '1-.11-.11-.18-5-', arp: '0.1.2.1.3.2.1.2.',
        mel: [
          '0 - - 0 4 - - - 3 - 2 - 3 - 4 -',
          '5 - - - - - 4 - 2 - - - . . 2 4',
          '6 - - 6 6 - 4 - 6 - 7 - 8 - 9 -',
          '8 - - - - - 6 - 8 - - - . . . .',
          '0 - - 0 4 - - - 3 - 2 - 3 - 4 -',
          '5 - - - 7 - - - 9 - - - 8 - 7 -',
          '8 - - 6 - - 8 - 10 - - - 8 - 6 -',
          '7 - - - - - - - - - - - . . . .',
        ],
      },
      B: {
        ch: '3 6 2 5 3 6 4# 4#', drums: 'drive', bass: '1.1.8.1.1.1.8.5.', arp: '0123012301230123',
        mel: [
          '7 - 5 - 3 - 5 - 7 - - - 9 - - -',
          '8 - 6 - 3 - 6 - 8 - - - 10 - - -',
          '9 - - - 6 - 4 - 6 - - - 9 - 11 -',
          '12 - - - - - 11 - 9 - - - 7 - - -',
          '10 - 9 - 7 - - - 10 - 9 - 7 - 9 -',
          '8 - - - 10 - - - 13 - - - 11 - 10 -',
          '11 - - - - - - - 8 - - - 6# - - -',
          '8 - - - 6# - - - 4 - 4 4 4 - . .',
        ],
      },
    },

    garage: {
      name: 'Tinker Bench', root: 65, scale: 'major', bpm: 100,
      A: {
        ch: '0 5 1 4 0 5 1 4', drums: 'lazy', bass: '1..5..8.1..5..3.', arp: '..1...2...1...2.',
        mel: [
          '4 - . 2 . . 4 - 7 - . 4 . . . .',
          '5 - . 4 . . 2 - 0 - - - . . . .',
          '1 - . 3 . . 5 - 8 - . 5 . . 3 -',
          '4 - - - 6 - 4 - 1 - - - . . . .',
          '4 - . 2 . . 4 - 7 - . 9 . . . .',
          '9 - . 7 . . 5 - 7 - - - . . . .',
          '8 - . 7 . . 5 - 3 - . 5 . . 8 -',
          '8 - - - 6 - - - 7 - - - . . . .',
        ],
      },
      B: {
        ch: '3 4 2 5 3 4 0 4', drums: 'lazy', bass: '1-..5-..8-..5-..', arp: '0.1.2.1.0.1.2.1.',
        mel: [
          '7 - - 5 - - 3 - 5 - - - . . 5 7',
          '8 - - 6 - - 4 - 6 - - - . . . .',
          '6 - - 4 - - 2 - 4 - - - 6 - 9 -',
          '7 - - - - - 5 - 2 - - - . . . .',
          '7 - - 5 - - 3 - 5 - - - . . 7 9',
          '11 - - 8 - - 6 - 8 - - - . . . .',
          '9 - 7 - 4 - 7 - 9 - - - 7 - - -',
          '8 - - - . . . . 4 - 6 - 8 - . .',
        ],
      },
    },

    level1: {
      name: 'Paper Skies', root: 64, scale: 'minor', bpm: 144,
      A: {
        ch: '0 0 5 6 0 0 5 6', drums: 'drive', bass: '1.1.1.8.1.1.1.8.', arp: '0.2.1.2.0.2.1.2.',
        mel: [
          '4 - 4 - 2 - 4 - 7 - - - 4 - 2 -',
          '3 - 2 - 0 - - - . . 0 - 2 - 3 -',
          '5 - - 4 - - 5 - 7 - - - 9 - 7 -',
          '8 - - - 6 - - - 3 - 6 - 8 - . .',
          '4 - 4 - 2 - 4 - 7 - - - 9 - 11 -',
          '10 - 9 - 7 - - - . . 4 - 7 - 9 -',
          '9 - - 7 - - 5 - 9 - - - 12 - - -',
          '10 - - - 8 - - - 6 - 8 - 10 - . .',
        ],
      },
      B: {
        ch: '5 6 0 0 5 6 4# 4#', drums: 'heroic', bass: '1-..1-8.1-..5-8.', arp: '0123210301232103',
        mel: [
          '12 - - - - - 9 - 7 - - - 9 - - -',
          '13 - - - - - 10 - 8 - - - 10 - - -',
          '11 - - - 9 - - - 7 - 9 - 11 - 12 -',
          '11 - - - - - - - . . . . 7 - 9 -',
          '12 - - - - - 9 - 7 - - - 12 - - -',
          '13 - - - - - 10 - 13 - - - 15 - - -',
          '11 - - - - - - - 13# - - - - - - -',
          '11 - - - 8 - - - 4 - 6# - 8 - 11 -',
        ],
      },
    },

    level2: {
      name: 'Circuit Run', root: 57, scale: 'dorian', bpm: 150,
      A: {
        ch: '0 3 0 3 0 3 6 6', drums: 'broken', bass: '1..1..8.1..1.5.8', arp: '0..1..2..3..2.1.',
        mel: [
          '7 . 7 . 9 . 11 - - 9 - - 7 - . .',
          '10 . 10 . 9 . 7 - - 5 - - 3 - . .',
          '7 . 7 . 9 . 11 - - 12 - - 11 - 9 -',
          '10 - - - 12 - - - 10 - 9 - 7 - . .',
          '14 . 14 . 13 . 11 - - 9 - - 11 - . .',
          '12 . 12 . 10 . 9 - - 10 - - 12 - . .',
          '13 - - 10 - - 8 - 6 - - 8 - - 10 -',
          '13 - - - - - 12 - 10 - 8 - 6 - 4 -',
        ],
      },
      B: {
        ch: '5 6 4 0 5 6 3 4#', drums: 'drive', bass: '1.8.1.8.1.8.1.8.', arp: '0213021302130213',
        mel: [
          '9 - - - - - - - 12 - - - 9 - - -',
          '10 - - - - - - - 13 - - - 10 - - -',
          '11 - - - 8 - - - 11 - 13 - 15 - - -',
          '14 - - - - - 11 - 9 - - - 7 - - -',
          '9 - 12 - 14 - - - 12 - 14 - 16 - - -',
          '15 - - - 13 - - - 10 - - - 8 - - -',
          '10 - - 12 - - 14 - 12 - - 10 - - 9 -',
          '11 - - - - - - - 13# - - - 11 - . .',
        ],
      },
    },

    level3: {
      name: 'Molten Front', root: 60, scale: 'minor', bpm: 138,
      A: {
        ch: '0 6 5 4# 0 6 5 4#', drums: 'stomp', bass: '1.11..8.1.11..5.', arp: '0.0.1.1.2.2.1.1.',
        mel: [
          '0 - - - 2 - 4 - - - 7 - - - 4 -',
          '6 - - - 3 - - - 1 - 3 - 6 - - -',
          '5 - - - 7 - 9 - - - 7 - - - 5 -',
          '4 - - - - - 6# - - - 8 - - - . .',
          '7 - - - 9 - 11 - - - 14 - - - 11 -',
          '13 - - - 10 - - - 8 - 10 - 13 - - -',
          '12 - - 11 - - 9 - 12 - - - 14 - - -',
          '13# - - - - - - - 11 - - - 8 - . .',
        ],
      },
      B: {
        ch: '3 3 0 0 5 6 0 4#', drums: 'heroic', bass: '1-------1.1.8.5.', arp: '0.1.2.3.2.1.0.1.',
        mel: [
          '10 - - - - - - - 7 - - - 10 - - -',
          '12 - - - 10 - - - 9 - 10 - 12 - - -',
          '11 - - - - - - - 9 - - - 7 - - -',
          '9 - - - - - - - . . . . 7 - 9 -',
          '12 - - - 9 - - - 12 - 14 - 16 - - -',
          '15 - - - 13 - - - 10 - 13 - 15 - - -',
          '14 - - - - - 11 - 9 - - - 7 - - -',
          '8 - 8 - 6# - 8 - 11 - - - 13# - - -',
        ],
      },
    },

    level4: {
      name: 'Starfall', root: 66, scale: 'minor', bpm: 156,
      A: {
        ch: '0 5 6 2 0 5 3 4#', drums: 'drive', bass: '1.1.5.1.8.1.5.1.', arp: '0121012101210121',
        mel: [
          '7 - - - - - 4 - - - - - 2 - 4 -',
          '5 - - - - - 7 - - - - - 9 - - -',
          '8 - - - - - 6 - - - - - 3 - 6 -',
          '4 - - - - - - - . . 2 - 4 - 6 -',
          '7 - - - - - 9 - - - - - 11 - - -',
          '12 - - - - - 9 - - - - - 7 - 9 -',
          '10 - - - 9 - - - 7 - - - 5 - - -',
          '6# - - - - - - - 8 - - - 11 - - -',
        ],
      },
      B: {
        ch: '2 6 0 5 2 6 4# 4#', drums: 'gallop', bass: '1..11..18..11..1', arp: '0.3.1.3.2.3.1.3.',
        mel: [
          '9 - 9 - 9 - 11 - 13 - - - 11 - - -',
          '10 - 10 - 10 - 8 - 6 - - - 8 - - -',
          '7 - 7 - 7 - 9 - 11 - - - 14 - - -',
          '12 - - - - - - - 9 - - - . . . .',
          '9 - 9 - 9 - 11 - 13 - - - 16 - - -',
          '15 - - - 13 - - - 10 - - - 13 - - -',
          '15 - - - - - - - 13# - - - - - - -',
          '11 - 13# - 15 - 13# - 11 - 8 - 6# - 4 -',
        ],
      },
    },

    level5: {
      name: 'Iron Parade', root: 55, scale: 'minor', bpm: 148,
      A: {
        ch: '0 0 3 0 5 3 4# 0', drums: 'march', bass: '1...5...1...5.8.', arp: '..0...1...2...1.',
        mel: [
          '7 - - 7 7 - 9 - 11 - - - 7 - - -',
          '9 - - 8 7 - 6 - 7 - - - 4 - - -',
          '10 - - 10 10 - 12 - 14 - - - 10 - - -',
          '11 - - 9 7 - 9 - 11 - - - . . . .',
          '12 - - 12 12 - 11 - 9 - - - 12 - - -',
          '14 - - 12 10 - 12 - 14 - - - 17 - - -',
          '15 - - - 13# - - - 11 - - - 13# - - -',
          '14 - - - - - - - 7 - 9 - 11 - . .',
        ],
      },
      B: {
        ch: '5 6 0 0 3 6 2 4#', drums: 'stomp', bass: '1.1.1.1.8.8.5.5.', arp: '0123012301230123',
        mel: [
          '14 - - - 12 - 9 - 12 - - - - - . .',
          '15 - - - 13 - 10 - 13 - - - - - . .',
          '16 - - - 14 - 11 - 14 - - - 11 - 9 -',
          '11 - - - - - - - . . 7 - 9 - 11 -',
          '10 - - - 12 - - - 14 - - - 12 - 10 -',
          '13 - - - 10 - - - 8 - - - 10 - 13 -',
          '16 - - - - - 13 - 11 - - - 9 - - -',
          '15 - - - 13# - - - 11 - 11 - 11 - . .',
        ],
      },
    },

    boss: {
      name: 'Big Red Marker', root: 62, scale: 'phrygian', bpm: 164,
      A: {
        ch: '0 0 1 1 0 0 1 6', drums: 'gallop', bass: '11.111.111.18.5.', arp: '0.3.0.2.0.3.0.1.',
        mel: [
          '0 - 0 . 4 - - - 0 - 0 . 5 - 4 -',
          '3 - - - 2 - 1 - 0 - - - . . . .',
          '1 - 1 . 5 - - - 1 - 1 . 8 - - -',
          '10 - - - 8 - - - 5 - 3 - 1 - . .',
          '7 - 7 . 11 - - - 7 - 7 . 12 - 11 -',
          '10 - - - 9 - 8 - 7 - - - 4 - 7 -',
          '8 - - - 10 - - - 12 - - - 15 - - -',
          '13 - - 12 - - 10 - 8 - - 10 - - 13 -',
        ],
      },
      B: {
        ch: '5 6 0 0 5 6 1 1', drums: 'stomp', bass: '1.8.1.8.1.8.1.8.', arp: '0123210301232103',
        mel: [
          '12 - - - - - - - 14 - - - 12 - - -',
          '13 - - - - - - - 15 - - - 13 - - -',
          '14 - 11 - 14 - 11 - 14 - - - 16 - - -',
          '14 - - - - - - - . . . . 7 - 11 -',
          '12 - - - 14 - - - 16 - - - 19 - - -',
          '17 - - - 15 - - - 13 - - - 10 - - -',
          '15 - - - - - 12 - 8 - - - 12 - - -',
          '15 - 12 - 8 - 5 - 8 - 12 - 15 - . .',
        ],
      },
    },

    final: {
      name: 'The Last Page', root: 60, scale: 'minor', bpm: 172,
      A: {
        ch: '0 5 3 4# 0 5 1 4#', drums: 'gallop', bass: '1.118.111.118.51', arp: '0123012301230123',
        mel: [
          '7 - - - - - 11 - 14 - - - 13# - 14 -',
          '12 - - - - - 9 - 5 - - - 7 - 9 -',
          '10 - - - 12 - - - 14 - - - 17 - - -',
          '15 - - - 13# - - - 11 - - - 8 - - -',
          '7 - 9 - 11 - - - 14 - - - 16 - 18 -',
          '19 - - - - - 16 - 14 - - - 12 - - -',
          '15 - - - 12 - - - 8 - - - 12 - 15 -',
          '13# - - - - - - - 11 - 13# - 15 - 18 -',
        ],
      },
      B: {
        ch: '5 6 2 0 3 0 4# 4#', drums: 'drive', bass: '1.1.1.1.1.1.8.8.', arp: '0.1.2.3.0.1.2.3.',
        mel: [
          '14 - - - - - - - - - - - 12 - 14 -',
          '15 - - - - - - - - - - - 13 - 15 -',
          '16 - - - 13 - - - 16 - - - 18 - - -',
          '18 - - - - - 16 - 14 - - - . . . .',
          '17 - - - 14 - - - 12 - - - 10 - - -',
          '14 - - - 11 - - - 9 - - - 7 - - -',
          '8 - - - 11 - - - 13# - - - 15 - - -',
          '15 - 15 - 15 - . . 13# - 13# - 11 - . .',
        ],
      },
    },

    clear: {
      name: 'Gold Star', root: 62, scale: 'major', bpm: 140, once: true,
      A: {
        ch: '0 3 0', drums: 'march', bass: '1.1.1...1.......', arp: '0.1.2.3.0.1.2.3.',
        mel: [
          '4 . 4 4 4 - - - 2 - - - 4 - - -',
          '7 - - - 5 - - - 7 - - - 8 - - -',
          '9 - - - - - - - - - - - . . . .',
        ],
      },
    },

    dead: {
      name: 'Eraser', root: 57, scale: 'minor', bpm: 96, once: true,
      A: {
        ch: '5 0', drums: 'none', bass: '1-------5-------', arp: '................',
        mel: [
          '9 - - - 7 - - - 5 - - - 4 - - -',
          '2 - - 1 - - 0 - - - - - - - . .',
        ],
      },
    },
  };

  // Turn a section's strings into per-step note events once.
  function compileSection(sec) {
    const chords = sec.ch.trim().split(/\s+/).map(c => ({ deg: parseInt(c, 10), maj: c.includes('#') }));
    const bars = chords.length;
    const lead = new Array(bars * 16).fill(null);
    const bass = new Array(bars * 16).fill(null);
    for (let b = 0; b < bars; b++) {
      const tok = sec.mel[b % sec.mel.length].trim().split(/\s+/);
      let last = null;
      for (let i = 0; i < 16; i++) {
        const t = tok[i] || '.';
        if (t === '-') { if (last) last.len++; continue; }
        if (t === '.') { last = null; continue; }
        last = { deg: parseInt(t, 10), sharp: t.includes('#') ? 1 : 0, len: 1 };
        lead[b * 16 + i] = last;
      }
      last = null;
      for (let i = 0; i < 16; i++) {
        const c = sec.bass[i];
        if (c === '-') { if (last) last.len++; continue; }
        if (c === '.') { last = null; continue; }
        last = { tone: c, len: 1 };
        bass[b * 16 + i] = last;
      }
    }
    // The same melody reduced to its quarter-note skeleton, for orchestras that play it broadly.
    const starts = [], sounding = new Array(bars * 16).fill(null);
    lead.forEach((n, i) => { if (n) for (let k = 0; k < n.len; k++) sounding[i + k] = n; });
    const broad = new Array(bars * 16).fill(null);
    let held = null, from = null;
    for (let w = 0; w < bars * 16; w += 4) {
      const n = sounding[w] || lead.slice(w, w + 4).find(x => x) || null;
      if (n && n === from) { held.len += 4; continue; }
      from = n;
      held = n ? { deg: n.deg, sharp: n.sharp, len: 4 } : null;
      broad[w] = held;
    }

    return { chords, bars, lead, broad, bass, arp: sec.arp, drums: DRUMS[sec.drums] };
  }

  function compileSong(s) {
    const parts = [compileSection(s.A)];
    if (s.B) parts.push(compileSection(s.B));
    const steps = [];
    parts.forEach((p, pi) => {
      for (let i = 0; i < p.bars * 16; i++) steps.push({ p, i, part: pi });
    });
    return { def: s, steps };
  }

  const compiled = {};
  for (const k in SONGS) compiled[k] = compileSong(SONGS[k]);

  // Which composition, key and tempo a music() request means.
  function resolve(id, level) {
    if (id !== 'level') return compiled[id] ? { key: id, song: compiled[id], transpose: 0, tempo: 0 } : null;
    const l = Math.max(0, Math.min(9, level | 0));
    const second = l >= 5;
    return { key: 'level' + l, song: compiled['level' + (l % 5 + 1)], transpose: second ? 2 : 0, tempo: second ? 6 : 0 };
  }

  // ---------------------------------------------------------------- mixing tables

  // Loudness trim per era, so a remaster never jumps in volume.
  const ERA_TRIM = [0.82, 1.04, 0.95, 1, 0.96, 1.3, 0.78, 0.92, 1.58];
  const SONG_TRIM = { garage: 1.08, clear: 1.25, dead: 0.95 };
  const ERA_REVERB = [0.04, 0, 0.12, 0.3, 0.42, 0.28, 0.5, 0.16, 0];
  const ERA_ECHO = [0, 0, 0.3, 0.16, 0.22, 0.34, 0.08, 0.06, 0];
  const ERA_PUMP = [0, 0, 0, 0.12, 0.55, 0.68, 0.2, 0, 0];

  // ---------------------------------------------------------------- rig (graph on any context)

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const rand = (a, b) => a + Math.random() * (b - a);

  let R = null;           // the current rig
  let era = 0;
  let musicVol = 0.8, sfxVol = 0.8;
  let want = null;        // last requested {id, level}
  let paused = false;
  let timer = null;

  function buildRig(ctx) {
    const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; };

    const master = g(1);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 6;
    comp.ratio.value = 14;
    comp.attack.value = 0.003;
    comp.release.value = 0.14;
    // Safety soft clip: linear to 0.7, then bends and can never exceed 0.95.
    const clip = ctx.createWaveShaper();
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      const x = i / 1024 - 1, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25));
    }
    clip.curve = curve;
    const post = g(0.72);   // undoes the compressor's built-in make-up gain
    master.connect(comp); comp.connect(post); post.connect(clip); clip.connect(ctx.destination);

    const musicOut = g(musicVol), duckGain = g(1), sfxOut = g(sfxVol);
    const musicBus = g(1);
    musicBus.connect(duckGain); duckGain.connect(musicOut); musicOut.connect(master);
    sfxOut.connect(master);

    const rate = ctx.sampleRate;
    const white = ctx.createBuffer(1, rate, rate);
    const wd = white.getChannelData(0);
    for (let i = 0; i < wd.length; i++) wd[i] = Math.random() * 2 - 1;

    // 1-bit shift register noise, sample-and-held, as on the NES.
    const nes = ctx.createBuffer(1, rate, rate);
    const nd = nes.getChannelData(0);
    let reg = 1, hold = 0, val = 1;
    for (let i = 0; i < nd.length; i++) {
      if (hold-- <= 0) {
        const bit = (reg ^ (reg >> 1)) & 1;
        reg = (reg >> 1) | (bit << 14);
        val = (reg & 1) ? 0.8 : -0.8;
        hold = 3;
      }
      nd[i] = val;
    }

    const irLen = Math.floor(rate * 2.4);
    const ir = ctx.createBuffer(2, irLen, rate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < irLen; i++) {
        lp += 0.45 * (Math.random() * 2 - 1 - lp);
        d[i] = lp * Math.pow(1 - i / irLen, 3.2);
      }
    }
    const musicVerb = ctx.createConvolver(); musicVerb.buffer = ir;
    musicVerb.connect(musicBus);
    const sfxVerb = ctx.createConvolver(); sfxVerb.buffer = ir;
    sfxVerb.connect(sfxOut);

    let hallNode = null;
    const hall = () => {
      if (hallNode) return hallNode;
      const len = Math.floor(rate * 3.6), buf = ctx.createBuffer(2, len, rate);
      for (let c = 0; c < 2; c++) {
        const d = buf.getChannelData(c);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          lp += 0.22 * (Math.random() * 2 - 1 - lp);
          d[i] = lp * Math.pow(1 - i / len, 2.6) * Math.min(1, i / (rate * 0.03));
        }
      }
      hallNode = ctx.createConvolver(); hallNode.buffer = buf;
      hallNode.connect(musicBus);
      return hallNode;
    };

    const makeEcho = dest => {
      const input = g(1), d = ctx.createDelay(1), fb = g(0.34), lp = ctx.createBiquadFilter();
      d.delayTime.value = 0.23;
      lp.type = 'lowpass'; lp.frequency.value = 2600;
      input.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(dest);
      return { input, time: d.delayTime };
    };

    // PeriodicWaves built from a drawn cycle, so pulses and the 4-bit triangle sound like the chip.
    const wave = fn => {
      const N = 256, H = 48;
      const re = new Float32Array(H), im = new Float32Array(H);
      for (let h = 1; h < H; h++) {
        for (let i = 0; i < N; i++) {
          const p = (i + 0.5) / N, v = fn(p);
          re[h] += v * Math.cos(2 * Math.PI * h * p) * 2 / N;
          im[h] += v * Math.sin(2 * Math.PI * h * p) * 2 / N;
        }
      }
      return ctx.createPeriodicWave(re, im);
    };

    return {
      ctx, musicBus, musicOut, duckGain, sfxOut, musicVerb, sfxVerb, hall,
      musicEcho: makeEcho(musicBus), sfxEcho: makeEcho(sfxOut),
      white, nes,
      p12: wave(p => (p < 0.125 ? 1 : -1)),
      p25: wave(p => (p < 0.25 ? 1 : -1)),
      p50: wave(p => (p < 0.5 ? 1 : -1)),
      tri4: wave(p => Math.round((p < 0.5 ? p * 4 - 1 : 3 - p * 4) * 7.5) / 7.5),
      live: 0,              // nodes belonging to voices and layers that are still connected
      voices: 0,            // sounding sfx
      lastSfx: {},
      player: null,         // the song being played
      songKey: null,
      solo: null,           // test hook: 'lead' mutes everything else
    };
  }

  // A voice owns every node it makes and disconnects them all when its last source ends.
  function Voice(out, onDone) {
    const rig = R, ctx = rig.ctx;
    const nodes = [];
    let pending = 0;
    const own = n => { nodes.push(n); rig.live++; return n; };
    const ended = () => {
      if (--pending > 0) return;
      for (const n of nodes) n.disconnect();
      rig.live -= nodes.length;
      nodes.length = 0;
      if (onDone) onDone();
    };
    const run = (src, t, end, offset) => {
      pending++;
      src.onended = ended;
      if (offset === undefined) src.start(t); else src.start(t, offset);
      src.stop(end);
    };
    return {
      out,
      gain(v, dest) {
        const n = own(ctx.createGain());
        n.gain.value = v;
        if (dest) n.connect(dest);
        return n;
      },
      filter(type, f, q, dest) {
        const n = own(ctx.createBiquadFilter());
        n.type = type; n.frequency.value = f; n.Q.value = q;
        if (dest) n.connect(dest);
        return n;
      },
      // wave: 'sine' | 'square' | 'sawtooth' | 'triangle' | PeriodicWave
      osc(wave, f, t, end, dest) {
        const n = own(ctx.createOscillator());
        if (typeof wave === 'string') n.type = wave; else n.setPeriodicWave(wave);
        n.frequency.value = f;
        if (dest) n.connect(dest);
        run(n, t, end);
        return n;
      },
      noise(buf, t, end, dest, speed) {
        const n = own(ctx.createBufferSource());
        n.buffer = buf; n.loop = true;
        if (speed) n.playbackRate.value = speed;
        if (dest) n.connect(dest);
        run(n, t, end, Math.random() * 0.9);
        return n;
      },
    };
  }

  // Attack, decay to `sus`, hold until t+dur, release.
  function env(p, t, peak, a, d, sus, dur, r) {
    const hold = Math.max(a + 0.001, dur);
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, t + a);
    p.setTargetAtTime(peak * sus, t + a, Math.max(0.003, d / 3));
    p.setTargetAtTime(0, t + hold, Math.max(0.003, r / 5));
    return t + hold + r;
  }

  // Percussive envelope: straight up, exponential down.
  function hit(p, t, peak, d, a) {
    a = a || 0.001;
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, t + a);
    p.exponentialRampToValueAtTime(Math.max(1e-4, peak * 0.01), t + a + d);
    p.linearRampToValueAtTime(0, t + a + d + 0.008);
    return t + a + d + 0.012;
  }

  function sweep(param, t, f0, f1, d) {
    param.setValueAtTime(Math.max(1, f0), t);
    param.exponentialRampToValueAtTime(Math.max(1, f1), t + d);
  }

  function vibrato(v, osc, t, end, hz, cents, delay) {
    const amt = v.gain(0);
    amt.gain.setValueAtTime(0, t);
    amt.gain.linearRampToValueAtTime(cents, t + delay + 0.05);
    v.osc('sine', hz, t, end, amt);
    for (const o of [].concat(osc)) amt.connect(o.detune);     // one LFO can sway a whole section
  }

  // Single shaped oscillator, the workhorse for simple tones.
  function blip(v, wave, t, f0, f1, d, vol, dest, a) {
    const g = v.gain(0, dest);
    const end = hit(g.gain, t, vol, d, a);
    const o = v.osc(wave, f0, t, end, g);
    if (f1 !== f0) sweep(o.frequency, t, f0, f1, d);
    return o;
  }

  // Filtered noise burst.
  function hiss(v, buf, t, d, vol, type, f0, f1, q, dest, a, speed) {
    const g = v.gain(0, dest);
    const end = hit(g.gain, t, vol, d, a);
    const f = v.filter(type, f0, q, g);
    if (f1 !== f0) sweep(f.frequency, t, f0, f1, d);
    v.noise(buf, t, end, f, speed);
  }

  // ---------------------------------------------------------------- orchestras
  // Each has lead/arp/chord/bass(layer, t, dur, midi...) and drum(layer, t, kind, vel).

  const ORCH = [

    // 0: one kid at a school desk
    {
      lead(L, t, dur, m) {
        const v = Voice(L.lead);
        t += rand(0, 0.012);
        const f = mtof(m), g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.22, 0.025, 0.1, 0.8, dur * 0.92, 0.06);
        const lp = v.filter('lowpass', Math.min(5200, f * 3.2 + 500), 0.8, g);
        const f1 = v.filter('peaking', 750, 2, lp); f1.gain.value = 9;
        const f2 = v.filter('peaking', 1900, 4, f1); f2.gain.value = 8;
        const o = v.osc('sawtooth', f, t, end, f2);
        o.frequency.setValueAtTime(f * 0.95, t);              // scoop into the note
        o.frequency.linearRampToValueAtTime(f, t + 0.05);
        o.detune.value = rand(-9, 9);
        vibrato(v, o, t, end, rand(5.3, 6.2), 28, 0.09);
        const br = v.gain(0.05, g);                           // breath
        v.noise(R.white, t, end, v.filter('bandpass', f * 3, 3, br));
      },
      arp(L, t, dur, m) {                                     // little whistle
        const v = Voice(L.other);
        const f = mtof(m + 12), g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.07, 0.02, 0.06, 0.5, dur * 0.7, 0.05);
        const o = v.osc('sine', f, t, end, g);
        o.detune.value = rand(-12, 12);
        vibrato(v, o, t, end, 7, 18, 0.02);
      },
      chord(L, t, dur, ms) {                                  // soft "ooo"
        const v = Voice(L.other);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.075, 0.12, 0.3, 0.8, dur, 0.2);
        const lp = v.filter('lowpass', 900, 1.5, g);
        ms.forEach(m => {
          const o = v.osc('triangle', mtof(m), t + rand(0, 0.02), end, lp);
          o.detune.value = rand(-10, 10);
          vibrato(v, o, t, end, rand(4, 5.5), 14, 0.2);
        });
      },
      bass(L, t, dur, m) {                                    // "bum bum"
        const v = Voice(L.other);
        const f = mtof(m + 12), g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.36, 0.012, 0.12, 0.45, dur * 0.85, 0.07);
        const lp = v.filter('lowpass', 900, 3, g);
        sweep(lp.frequency, t, 1100, 320, 0.12);
        const o = v.osc('sawtooth', f, t, end, lp);
        o.detune.value = rand(-8, 8);
        v.osc('sine', f / 2, t, end, v.gain(0.6, g));
      },
      drum(L, t, kind, vel) {
        const v = Voice(L.drums);
        t += rand(0, 0.008);
        if (kind === 'k') {                                   // palm on the desk
          blip(v, 'sine', t, 170, 62, 0.14, 0.55 * vel, v.out);
          hiss(v, R.white, t, 0.04, 0.25 * vel, 'lowpass', 700, 300, 1, v.out);
        } else if (kind === 's') {                            // finger snap
          hiss(v, R.white, t, 0.07, 0.55 * vel, 'bandpass', rand(2100, 2500), 1800, 2.5, v.out);
          blip(v, 'triangle', t, 1150, 700, 0.025, 0.2 * vel, v.out);
        } else if (kind === 'h') {                            // pencil tap
          blip(v, 'sine', t, rand(1900, 2200), 1500, 0.018, 0.09 * vel, v.out);
          hiss(v, R.white, t, 0.015, 0.2 * vel, 'highpass', 4500, 4500, 1, v.out);
        } else {                                              // ruler twang off the desk edge
          const g = v.gain(0, v.out);
          const end = hit(g.gain, t, 0.22, 0.55);
          const lp = v.filter('lowpass', 1300, 6, g);
          const o = v.osc('sawtooth', 95, t, end, lp);
          sweep(o.frequency, t, 95, 150, 0.5);
          const lfo = v.osc('sine', 14, t, end);
          sweep(lfo.frequency, t, 14, 34, 0.5);
          const amt = v.gain(260); lfo.connect(amt); amt.connect(o.detune);
        }
      },
    },

    // 1: NES
    {
      lead(L, t, dur, m) {
        const v = Voice(L.lead);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.18, 0.003, 0.14, 0.7, dur * 0.9, 0.025);
        const o = v.osc(R.p25, mtof(m), t, end, g);
        if (dur > 0.25) vibrato(v, o, t, end, 6.5, 22, 0.16);
      },
      arp(L, t, dur, m) {
        const v = Voice(L.other);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.055, 0.002, 0.07, 0.4, dur * 0.7, 0.02);
        v.osc(R.p12, mtof(m), t, end, g);
      },
      chord(L, t, dur, ms) {                                  // one channel cycling the chord
        const v = Voice(L.other);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.035, 0.004, 0.2, 0.7, dur * 0.98, 0.02);
        const o = v.osc(R.p50, mtof(ms[0]), t, end, g);
        for (let i = 0, x = t; x < t + dur; i++, x += 1 / 30) o.frequency.setValueAtTime(mtof(ms[i % ms.length]), x);
      },
      bass(L, t, dur, m) {
        const v = Voice(L.other);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.3, 0.002, 0.05, 1, dur * 0.85, 0.012);
        v.osc(R.tri4, mtof(m), t, end, g);
      },
      drum(L, t, kind, vel) {
        const v = Voice(L.drums);
        if (kind === 'k') {
          blip(v, R.tri4, t, 210, 45, 0.11, 0.5 * vel, v.out);
        } else if (kind === 's') {
          hiss(v, R.nes, t, 0.11, 0.2 * vel, 'highpass', 900, 900, 0.7, v.out, 0.001, 0.8);
        } else if (kind === 'h') {
          hiss(v, R.nes, t, 0.025, 0.1 * vel, 'highpass', 6000, 6000, 0.7, v.out, 0.001, 2.6);
        } else {
          hiss(v, R.nes, t, 0.5, 0.13, 'highpass', 2500, 2500, 0.7, v.out, 0.001, 1.6);
        }
      },
    },

    // 2: SNES, FM voices, slap bass, strings and echo
    {
      lead(L, t, dur, m) {
        const v = Voice(L.lead);
        const f = mtof(m), g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.2, 0.012, 0.2, 0.7, dur * 0.93, 0.09);
        const car = v.osc('sine', f, t, end, g);
        const idx = v.gain(0);                                // brassy FM
        idx.gain.setValueAtTime(f * 0.4, t);
        idx.gain.linearRampToValueAtTime(f * 2.2, t + 0.035);
        idx.gain.setTargetAtTime(f * 1.1, t + 0.04, 0.12);
        const mod = v.osc('sine', f, t, end, idx);
        idx.connect(car.frequency);
        mod.detune.value = 4;
        if (dur > 0.25) vibrato(v, car, t, end, 5.5, 18, 0.18);
      },
      arp(L, t, dur, m) {                                     // glassy mallet
        const v = Voice(L.other);
        const f = mtof(m), g = v.gain(0, v.out);
        const end = hit(g.gain, t, 0.085, 0.3, 0.003);
        const car = v.osc('sine', f, t, end, g);
        const idx = v.gain(0);
        hit(idx.gain, t, f * 1.8, 0.12);
        v.osc('sine', f * 4, t, end, idx);
        idx.connect(car.frequency);
      },
      chord(L, t, dur, ms) {                                  // string section
        const v = Voice(L.other);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.03, 0.14, 0.4, 0.85, dur, 0.3);
        const lp = v.filter('lowpass', 2100, 0.5, g);
        ms.forEach(m => {
          for (const c of [-8, 8]) v.osc('sawtooth', mtof(m), t, end, lp).detune.value = c;
        });
      },
      bass(L, t, dur, m) {                                    // slap
        const v = Voice(L.other);
        const f = mtof(m), g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.33, 0.003, 0.14, 0.55, dur * 0.85, 0.05);
        const car = v.osc('sine', f, t, end, g);
        const idx = v.gain(0);
        idx.gain.setValueAtTime(f * 5, t);
        idx.gain.setTargetAtTime(f * 0.7, t + 0.005, 0.035);
        v.osc('sine', f, t, end, idx);
        idx.connect(car.frequency);
        hiss(v, R.white, t, 0.012, 0.1, 'bandpass', 2500, 2500, 1, v.out);
      },
      drum(L, t, kind, vel) {
        const v = Voice(L.drums);
        if (kind === 'k') {
          blip(v, 'sine', t, 190, 48, 0.17, 0.6 * vel, v.out);
          blip(v, 'triangle', t, 900, 200, 0.012, 0.18 * vel, v.out);
        } else if (kind === 's') {
          hiss(v, R.white, t, 0.14, 0.3 * vel, 'bandpass', 2600, 2000, 0.8, v.out);
          blip(v, 'triangle', t, 260, 170, 0.09, 0.28 * vel, v.out);
        } else if (kind === 'h') {
          hiss(v, R.white, t, 0.035, 0.11 * vel, 'highpass', 7500, 7500, 0.7, v.out);
        } else {
          hiss(v, R.white, t, 0.8, 0.14, 'highpass', 4500, 6000, 0.7, v.out);
        }
      },
    },

    // 3: CD era, filtered saws, chorused pads, breakbeats, reverb
    {
      lead(L, t, dur, m) {
        const v = Voice(L.lead);
        const f = mtof(m), g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.1, 0.01, 0.2, 0.75, dur * 0.93, 0.12);
        const lp = v.filter('lowpass', 4000, 3.5, g);
        sweep(lp.frequency, t, Math.min(7500, f * 9), Math.min(4200, f * 4), 0.22);
        const pair = [-9, 9].map(c => {
          const o = v.osc('sawtooth', f, t, end, lp);
          o.detune.value = c;
          return o;
        });
        if (dur > 0.25) vibrato(v, pair, t, end, 5.2, 14, 0.18);
        v.osc('square', f / 2, t, end, v.gain(0.35, lp));
      },
      arp(L, t, dur, m) {
        const v = Voice(L.other);
        const g = v.gain(0, v.out);
        const end = hit(g.gain, t, 0.065, 0.2, 0.003);
        const lp = v.filter('lowpass', 3000, 6, g);
        sweep(lp.frequency, t, 4500, 700, 0.15);
        v.osc('square', mtof(m), t, end, lp);
      },
      chord(L, t, dur, ms) {
        const v = Voice(L.chorus);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.028, 0.25, 0.5, 0.9, dur, 0.45);
        const lp = v.filter('lowpass', 1700, 0.8, g);
        ms.forEach(m => {
          for (const c of [-12, 11]) v.osc('sawtooth', mtof(m), t, end, lp).detune.value = c;
        });
      },
      bass(L, t, dur, m) {
        const v = Voice(L.other);
        const f = mtof(m), g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.2, 0.004, 0.1, 0.7, dur * 0.88, 0.05);
        const lp = v.filter('lowpass', 500, 5, g);
        sweep(lp.frequency, t, 1500, 320, 0.14);
        v.osc('sawtooth', f, t, end, lp);
        v.osc('sine', f, t, end, v.gain(0.9, g));
      },
      drum(L, t, kind, vel) {
        const v = Voice(L.drums);
        if (kind === 'k') {
          blip(v, 'sine', t, 160, 46, 0.22, 0.55 * vel, v.out);
          hiss(v, R.white, t, 0.02, 0.18 * vel, 'lowpass', 2500, 900, 1, v.out);
        } else if (kind === 's') {                            // crunchy sampled break snare
          hiss(v, R.white, t, 0.18, 0.32 * vel, 'bandpass', 3200, 1500, 0.9, v.out);
          hiss(v, R.nes, t, 0.07, 0.1 * vel, 'bandpass', 1400, 1400, 1.2, v.out, 0.001, 0.9);
          blip(v, 'triangle', t, 230, 160, 0.1, 0.22 * vel, v.out);
        } else if (kind === 'h') {
          hiss(v, R.white, t, rand(0.03, 0.055), 0.13 * vel, 'bandpass', 9000, 8000, 1.4, v.out);
        } else {
          hiss(v, R.white, t, 1.3, 0.13, 'highpass', 3500, 7000, 0.6, v.out);
        }
      },
    },

    // 4: modern, supersaws, sub, pumping, big drums
    {
      lead(L, t, dur, m) {
        const v = Voice(L.lead);
        const f = mtof(m);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.1, 0.012, 0.25, 0.75, dur * 0.95, 0.18);
        const lp = v.filter('lowpass', 6500, 0.9, g);
        sweep(lp.frequency, t, 9000, 4500, 0.25);
        const left = v.filter('highpass', 180, 0.5, L.left), right = v.filter('highpass', 180, 0.5, L.right);
        const gl = v.gain(0, left), gr = v.gain(0, right);    // wide pair feeds the panned buses
        env(gl.gain, t, 0.06, 0.02, 0.25, 0.75, dur * 0.95, 0.18);
        env(gr.gain, t, 0.06, 0.02, 0.25, 0.75, dur * 0.95, 0.18);
        for (const c of [-7, 0, 7]) v.osc('sawtooth', f, t, end, lp).detune.value = c;
        v.osc('sawtooth', f, t, end, gl).detune.value = -18;
        v.osc('sawtooth', f, t, end, gr).detune.value = 18;
        v.osc('square', f / 2, t, end, v.gain(0.4, lp));
      },
      arp(L, t, dur, m) {
        const v = Voice(m % 2 ? L.left : L.right);
        const g = v.gain(0, v.out);
        const end = hit(g.gain, t, 0.07, 0.26, 0.003);
        const lp = v.filter('lowpass', 3000, 4, g);
        sweep(lp.frequency, t, 6000, 900, 0.18);
        v.osc('sawtooth', mtof(m + 12), t, end, lp);
        v.osc('triangle', mtof(m), t, end, lp);
      },
      chord(L, t, dur, ms) {
        const g = [], vl = Voice(L.left), vr = Voice(L.right);
        [vl, vr].forEach((v, side) => {
          g[side] = v.gain(0, v.out);
          const end = env(g[side].gain, t, 0.023, 0.08, 0.5, 0.85, dur, 0.35);
          const lp = v.filter('lowpass', 3200, 0.6, g[side]);
          ms.forEach(m => {
            for (const c of side ? [4, 19] : [-4, -19]) v.osc('sawtooth', mtof(m), t, end, lp).detune.value = c;
          });
        });
      },
      bass(L, t, dur, m) {
        const v = Voice(L.other);
        const f = mtof(m);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.24, 0.006, 0.1, 0.85, dur * 0.9, 0.07);
        v.osc('sine', f > 90 ? f / 2 : f, t, end, g);         // sub
        const lp = v.filter('lowpass', 700, 4, v.gain(0.5, g));
        sweep(lp.frequency, t, 1800, 450, 0.16);
        for (const c of [-10, 10]) v.osc('sawtooth', f, t, end, lp).detune.value = c;
      },
      drum(L, t, kind, vel) {
        const v = Voice(L.drums);
        if (kind === 'k') {
          blip(v, 'sine', t, 150, 42, 0.32, 0.56 * vel, v.out);
          blip(v, 'triangle', t, 2400, 120, 0.02, 0.2 * vel, v.out);
        } else if (kind === 's') {
          hiss(v, R.white, t, 0.24, 0.3 * vel, 'bandpass', 2400, 1300, 0.6, v.out);
          hiss(v, R.white, t, 0.06, 0.14 * vel, 'highpass', 6000, 6000, 0.7, v.out);
          blip(v, 'sine', t, 300, 165, 0.12, 0.34 * vel, v.out);
          hiss(v, R.white, t, 0.12, 0.3 * vel, 'bandpass', 1800, 1800, 1, L.verb);
        } else if (kind === 'h') {
          const open = vel > 0.99 && Math.random() < 0.15;
          hiss(v, R.white, t, open ? 0.14 : 0.03, 0.13 * vel, 'highpass', 8500, 8500, 0.7, v.out);
        } else {                                              // crash and boom at section starts
          hiss(v, R.white, t, 1.8, 0.15, 'highpass', 3000, 8000, 0.5, v.out);
          blip(v, 'sine', t, 90, 30, 0.7, 0.28, v.out);
        }
      },
    },

    // 5: early 2000s console: big beat and trance
    {
      ownBass: true,
      lead(L, t, dur, m) {
        const v = Voice(L.lead), f = mtof(m);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.085, 0.006, 0.18, 0.7, dur * 0.9, 0.12);
        const lp = v.filter('lowpass', 7000, 2.5, g);
        sweep(lp.frequency, t, 10000, 3200, 0.2);
        for (const c of [-11, 11]) v.osc('sawtooth', f, t, end, lp).detune.value = c;
        v.osc('square', f, t, end, v.gain(0.35, lp));
        for (const [side, c] of [[L.left, -24], [L.right, 24]]) {   // wide trance unison
          const s = v.gain(0, side);
          env(s.gain, t, 0.05, 0.006, 0.18, 0.7, dur * 0.9, 0.12);
          v.osc('sawtooth', f, t, end, s).detune.value = c;
        }
      },
      arp(L, t, dur, m) {                                     // squelchy acid line
        const v = Voice(L.other);
        const g = v.gain(0, v.out);
        const end = hit(g.gain, t, 0.05, 0.18, 0.002);
        const lp = v.filter('lowpass', 600, 12, g);
        sweep(lp.frequency, t, 4200, 500, 0.14);
        v.osc('sawtooth', mtof(m), t, end, lp);
      },
      chord(L, t, dur, ms) {                                  // airy pad under the gated loop
        const v = Voice(L.other);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.02, 0.2, 0.4, 0.9, dur, 0.3);
        const lp = v.filter('lowpass', 1500, 0.7, g);
        ms.forEach(m => v.osc('sawtooth', mtof(m + 12), t, end, lp).detune.value = rand(-9, 9));
      },
      bass(L, t, dur, m) { ORCH[3].bass(L, t, dur, m); },     // jingles only
      step(L, t, q) {
        // rolling bass between the kicks
        if (q.s16 % 4) {
          const v = Voice(L.other), m = q.low + (q.s16 % 4 === 3 ? 12 : 0), f = mtof(m);
          const g = v.gain(0, v.out);
          const end = env(g.gain, t, 0.16, 0.004, 0.06, 0.6, q.sd * 0.7, 0.03);
          const lp = v.filter('lowpass', 500, 6, g);
          sweep(lp.frequency, t, 1700, 300, q.sd);
          v.osc('sawtooth', f, t, end, lp);
          v.osc('sine', f, t, end, g);
        }
        // gated supersaw loop whose filter opens and closes over eight bars
        if ('x..x..x...x..x..'[q.s16] === 'x') {
          const open = 0.5 - 0.5 * Math.cos((q.i % 128) / 128 * 2 * Math.PI);
          for (const [side, c] of [[L.left, -13], [L.right, 13]]) {
            const v = Voice(side), g = v.gain(0, v.out);
            const end = env(g.gain, t, 0.032, 0.004, 0.08, 0.5, q.sd * 1.3, 0.05);
            const lp = v.filter('lowpass', 700 + open * 5000, 3, g);
            q.ms.forEach(m => v.osc('sawtooth', mtof(m + 12), t, end, lp).detune.value = c);
          }
        }
      },
      drum(L, t, kind, vel) {
        const v = Voice(L.drums);
        if (kind === 'k') {
          blip(v, 'sine', t, 190, 48, 0.2, 0.62 * vel, v.out);
          blip(v, 'square', t, 1400, 90, 0.018, 0.14 * vel, v.out);
        } else if (kind === 's') {                            // clap over a fat break snare
          for (const off of [0, 0.011, 0.023]) hiss(v, R.white, t + off, off > 0.02 ? 0.14 : 0.012, 0.3 * vel, 'bandpass', 1500, 1500, 1.1, v.out);
          blip(v, 'triangle', t, 280, 150, 0.1, 0.26 * vel, v.out);
          hiss(v, R.nes, t, 0.09, 0.08 * vel, 'bandpass', 2600, 2000, 1, v.out, 0.001, 1.2);
        } else if (kind === 'h') {
          hiss(v, R.white, t, 0.035, 0.11 * vel, 'highpass', 9000, 9000, 0.7, v.out);
        } else {
          hiss(v, R.white, t, 1.4, 0.13, 'bandpass', 800, 11000, 1.2, v.out);
          blip(v, 'sine', t, 110, 34, 0.6, 0.26, v.out);
        }
      },
    },

    // 6: remake, cinematic hybrid: broad brass over a string ostinato, taiko, choir, hall
    {
      broad: true,
      lead(L, t, dur, m) {                                    // horns and high strings
        const v = Voice(L.lead), f = mtof(m);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.13, 0.07, 0.3, 0.85, dur * 0.98, 0.3);
        const lp = v.filter('lowpass', 900, 1.2, g);
        lp.frequency.setValueAtTime(700, t);
        lp.frequency.linearRampToValueAtTime(Math.min(5000, f * 5), t + 0.12);
        const pair = [-8, 8].map(c => {
          const o = v.osc('sawtooth', f, t, end, lp);
          o.detune.value = c;
          return o;
        });
        vibrato(v, pair, t, end, 5, 12, 0.25);
        v.osc('sawtooth', f / 2, t, end, v.gain(0.55, lp));
      },
      arp() {},
      chord(L, t, dur, ms) {
        const v = Voice(L.other);                             // choir: saws through vowel formants
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.085, 0.4, 0.5, 0.9, dur, 0.5);
        const f1 = v.filter('bandpass', 650, 4, g), f2 = v.filter('bandpass', 1080, 6, g);
        const choir = ms.map(m => {
          const o = v.osc('sawtooth', mtof(m + 12), t, end, f1);
          o.connect(f2);
          o.detune.value = rand(-10, 10);
          return o;
        });
        vibrato(v, choir, t, end, rand(4.2, 5.4), 16, 0.3);
        const b = v.gain(0, L.other);                         // low brass swelling through the bar
        b.gain.setValueAtTime(0, t);
        b.gain.linearRampToValueAtTime(0.04, t + dur * 0.8);
        b.gain.linearRampToValueAtTime(0, t + dur);
        const lp = v.filter('lowpass', 300, 2, b);
        sweep(lp.frequency, t, 250, 1900, dur * 0.85);
        for (const c of [-6, 7]) v.osc('sawtooth', mtof(ms[0] - 12), t, end, lp).detune.value = c;
      },
      bass(L, t, dur, m) {                                    // low strings and sub
        const v = Voice(L.other), f = mtof(m);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.15, 0.04, 0.2, 0.85, dur * 0.95, 0.2);
        const lp = v.filter('lowpass', 520, 1, g);
        for (const c of [-9, 9]) v.osc('sawtooth', f, t, end, lp).detune.value = c;
        v.osc('sine', f > 80 ? f / 2 : f, t, end, g);
      },
      step(L, t, q) {                                         // spiccato ostinato
        const eighth = q.s16 % 2 === 0;
        if (!eighth && q.s16 !== 7 && q.s16 !== 15) return;
        const m = q.tones[[0, 0, 2, 0, 1, 0, 2, 1][(q.s16 >> 1) % 8]] - 12;
        const v = Voice(q.s16 % 4 ? L.left : L.right);
        const g = v.gain(0, v.out);
        const end = hit(g.gain, t, q.s16 % 4 === 0 ? 0.13 : 0.085, q.sd * 1.4, 0.008);
        const lp = v.filter('lowpass', 2000, 1.5, g);
        sweep(lp.frequency, t, 2800, 600, q.sd * 1.4);
        for (const c of [-7, 7]) v.osc('sawtooth', mtof(m), t, end, lp).detune.value = c;
      },
      drum(L, t, kind, vel) {
        const v = Voice(L.drums);
        if (kind === 'k') {                                   // big taiko
          blip(v, 'sine', t, 130, 48, 0.4, 0.56 * vel, v.out, 0.003);
          hiss(v, R.white, t, 0.12, 0.26 * vel, 'lowpass', 900, 150, 1, v.out);
          hiss(v, R.white, t, 0.1, 0.2 * vel, 'lowpass', 600, 200, 1, L.verb);
        } else if (kind === 's') {                            // high taiko
          blip(v, 'sine', t, 240, 105, 0.22, 0.36 * vel, v.out, 0.002);
          blip(v, 'triangle', t, 390, 170, 0.08, 0.16 * vel, v.out);
          hiss(v, R.white, t, 0.14, 0.24 * vel, 'bandpass', 1500, 700, 0.8, v.out);
          hiss(v, R.white, t, 0.1, 0.2 * vel, 'bandpass', 900, 900, 1, L.verb);
        } else if (kind === 'h') {
          hiss(v, R.white, t, 0.03, 0.05 * vel, 'highpass', 6500, 6500, 0.7, v.out, 0.008);
        } else {                                              // cymbal wash and sub drop
          hiss(v, R.white, t, 2.4, 0.11, 'highpass', 4000, 6000, 0.5, v.out, 0.03);
          blip(v, 'sine', t, 120, 27, 1.3, 0.34, v.out, 0.01);
        }
      },
    },

    // 7: living ink, a comic jazz-funk big band
    {
      ownBass: true,
      swing: [0, 0.28, 0.55, 0.28],                           // late off-beats, in steps
      lead(L, t, dur, m, q) {                                 // trumpet and sax in unison
        const v = Voice(L.lead), f = mtof(m);
        t += rand(0, 0.009);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.15, 0.018, 0.12, 0.72, dur * 0.82, 0.08);
        const wah = v.filter('lowpass', 1200, 4, g);
        wah.frequency.setValueAtTime(600, t);
        wah.frequency.linearRampToValueAtTime(Math.min(5200, f * 6), t + 0.05);
        wah.frequency.setTargetAtTime(Math.min(3200, f * 3.2), t + 0.06, 0.12);
        const fall = dur > q.sd * 5;                          // long notes drop off at the end
        const horns = [];
        for (const [type, c, a] of [['sawtooth', -5, 1], ['square', 6, 0.45]]) {
          const o = v.osc(type, f, t, end, v.gain(a, wah));
          o.frequency.setValueAtTime(f * 0.96, t);
          o.frequency.linearRampToValueAtTime(f, t + 0.035);
          o.detune.value = c;
          if (fall) {
            o.frequency.setValueAtTime(f, t + dur * 0.72);
            o.frequency.exponentialRampToValueAtTime(f * 0.72, t + dur * 0.82 + 0.08);
          }
          horns.push(o);
        }
        if (dur > 0.3) vibrato(v, horns, t, end, 5.6, 22, 0.18);
        // the old school-desk kazoo joins in now and then: the story comes full circle
        if (q.def.once || q.bar % 8 >= 6) ORCH[0].lead(L, t, dur, m);
      },
      arp(L, t, dur, m) {                                     // vibraphone
        const v = Voice(L.other), f = mtof(m + 12);
        const g = v.gain(0, v.out);
        const end = hit(g.gain, t, 0.08, 0.55, 0.003);
        const trem = v.gain(0.75, g);
        const depth = v.gain(0.25);
        v.osc('sine', 5.5, t, end, depth);
        depth.connect(trem.gain);
        v.osc('sine', f, t, end, trem);
        v.osc('sine', f * 4, t, end, v.gain(0.14, trem));
      },
      chord(L, t, dur, ms, q) {                               // brass stabs, off the beat
        const sd = q.sd, last = q.bar % 4 === 3;
        const stabs = last ? [[6, 1.2], [10, 1.2], [12, 3.5]] : q.bar % 2 ? [[3, 1], [10, 2]] : [[6, 1.5], [14, 1.2]];
        for (const [at, len] of q.def.once ? [[0, 12]] : stabs) {
          const v = Voice(L.other), x = t + (at + this.swing[at % 4]) * sd, d = len * sd;
          const g = v.gain(0, v.out);
          const end = env(g.gain, x, 0.04, 0.008, 0.07, 0.55, d, 0.07);
          const lp = v.filter('lowpass', 1800, 2.5, g);
          sweep(lp.frequency, x, 900, 4200, 0.04);
          [ms[0] + 12, ms[1] + 12, ms[2] + 12, ms[0] + 22].forEach(n => {   // with a flat seventh
            const f = mtof(n), o = v.osc('sawtooth', f, x, end, lp);
            o.detune.value = rand(-8, 8);
            if (len > 3) {
              o.frequency.setValueAtTime(f, x + d * 0.5);
              o.frequency.exponentialRampToValueAtTime(f * 0.6, end);
            }
          });
        }
      },
      bass(L, t, dur, m) { ORCH[2].bass(L, t, dur, m); },     // jingles only
      step(L, t, q) {                                         // walking bass with slapped pickups
        const beat = q.s16 % 4 === 0;
        if (!beat && q.s16 !== 7 && q.s16 !== 14) return;
        let m;
        if (beat) {
          const third = q.tones[1] - q.tones[0];
          let next = q.nextRoot - q.tones[0];
          next = ((next % 12) + 18) % 12 - 6;
          m = q.low + [0, third, 7, next > 0 ? next - 1 : next + 1][q.s16 / 4];
        } else {
          m = q.low + 12;                                     // the slap
        }
        const v = Voice(L.other), f = mtof(m);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, beat ? 0.3 : 0.16, 0.006, 0.12, 0.45, q.sd * (beat ? 3.3 : 0.9), 0.06);
        const lp = v.filter('lowpass', 700, 3, g);
        sweep(lp.frequency, t, beat ? 1500 : 3500, 380, 0.1);
        v.osc('sawtooth', f, t, end, lp);
        v.osc('sine', f, t, end, g);
        if (!beat) hiss(v, R.white, t, 0.012, 0.1, 'bandpass', 2800, 2800, 1, v.out);
      },
      drum(L, t, kind, vel) {
        const v = Voice(L.drums);
        t += rand(0, 0.007);
        if (kind === 'k') {
          blip(v, 'sine', t, 150, 55, 0.16, 0.48 * vel, v.out, 0.002);
          hiss(v, R.white, t, 0.02, 0.1 * vel, 'lowpass', 1500, 600, 1, v.out);
        } else if (kind === 's') {                            // brush swish, and a finger snap
          hiss(v, R.white, t, 0.2, 0.22 * vel, 'bandpass', rand(2800, 3600), 1800, 0.7, v.out, 0.025);
          blip(v, 'triangle', t, 240, 180, 0.06, 0.14 * vel, v.out);
          if (vel > 0.9) hiss(v, R.white, t, 0.05, 0.45, 'bandpass', 2300, 1900, 3, v.out);
        } else if (kind === 'h') {                            // ride cymbal
          hiss(v, R.white, t, 0.14, 0.06 * vel, 'bandpass', 8000, 7500, 1.5, v.out);
          blip(v, 'square', t, 5200, 5150, 0.07, 0.012 * vel, v.out);
        } else {
          hiss(v, R.white, t, 1.1, 0.12, 'highpass', 4500, 6500, 0.6, v.out);
        }
      },
    },

    // 8: vector arcade cabinet: discrete circuits, before music chips
    {
      ownBass: true,
      lead(L, t, dur, m, q) {                                 // the one oscillator, gated hard
        // It manages about a third of the tune: strong beats only, and every fourth bar is silent.
        if (!q.def.once) {
          if (q.bar % 4 === 3 || q.s16 % (q.bar % 2 ? 8 : 4)) return;
          dur = Math.max(dur, q.sd * 3);                      // nothing else can start sooner than this
        }
        const v = Voice(L.lead);
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.2, 0.002, 0.05, 1, dur * 0.85, 0.008);
        v.osc('sawtooth', mtof(m), t, end, v.filter('lowpass', 4200, 0.7, g));
      },
      arp() {},
      chord() {},
      bass() {},
      step(L, t, q) {                                         // heartbeat: thump ... thump
        // Faster for a faster song, and again in the second half of a section and in the B part.
        let every = q.def.bpm < 120 ? 16 : q.def.bpm < 160 ? 8 : 6;
        if (q.bar >= 4) every = every * 3 / 4;
        if (q.part) every = every * 3 / 4;
        every = Math.max(3, Math.round(every));
        if (q.i % every) return;
        const v = Voice(L.other);
        const f = (q.i / every) % 2 ? 65 : 73;                // two fixed notes, whatever the key
        const g = v.gain(0, v.out);
        const end = env(g.gain, t, 0.3, 0.003, 0.06, 0.7, 0.085, 0.02);
        v.osc('square', f, t, end, v.filter('lowpass', 260, 1, g));
      },
      drum(L, t, kind, vel, q) {                              // a noise burst now and then
        const crash = kind === 'c';
        if (!crash && (kind !== 's' || vel < 1 || q.s16 !== 12 || q.bar % 2 === 0)) return;
        const v = Voice(L.drums);
        hiss(v, R.white, t, crash ? 0.7 : 0.09, crash ? 0.22 : 0.24, 'lowpass', crash ? 1400 : 3000, crash ? 150 : 900, 0.8, v.out);
      },
    },
  ];

  // ---------------------------------------------------------------- player

  // A layer is the output strip for one song in one era; era and song changes crossfade layers.
  function makeLayer(e, fadeIn) {
    const rig = R, ctx = rig.ctx, t = ctx.currentTime;
    const nodes = [], oscs = [];
    const g = (v, dest) => {
      const n = ctx.createGain(); n.gain.value = v;
      if (dest) n.connect(dest);
      nodes.push(n); rig.live++;
      return n;
    };
    const fade = g(0, rig.musicBus);
    const send = g(0), echoFade = g(0);
    for (const p of [fade.gain, send.gain, echoFade.gain]) {
      p.setValueAtTime(0, t);
      p.linearRampToValueAtTime(1, t + fadeIn);
    }
    const revG = g(ERA_REVERB[e], e === 6 ? rig.hall() : rig.musicVerb), echoG = g(ERA_ECHO[e], rig.musicEcho.input);
    send.connect(revG);
    const drums = g(1, fade), pumped = g(1, fade);
    pumped.connect(send);
    const drumSend = g(e >= 3 ? 0.25 : 0.1, send);            // drums get less room than the band
    drums.connect(drumSend);
    const lead = g(1, pumped), other = g(rig.solo ? 0 : 1, pumped);
    lead.connect(echoFade);
    echoFade.connect(echoG);
    if (rig.solo) drums.gain.value = 0;
    const layer = { era: e, fade, send, drums, pumped, lead, other, verb: send, dead: false };

    if (e >= 4 && e <= 7) {                                  // stereo eras
      for (const [name, pan] of [['left', -0.75], ['right', 0.75]]) {
        const p = ctx.createStereoPanner(); p.pan.value = pan;
        nodes.push(p); rig.live++;
        p.connect(other);
        layer[name] = g(1, p);
      }
    }
    if (e === 3) {                                            // chorus: dry plus two swept delays
      const ch = g(1, other);
      for (const [base, hz] of [[0.013, 0.7], [0.021, 0.47]]) {
        const d = ctx.createDelay(0.05); d.delayTime.value = base;
        const lfo = ctx.createOscillator(); lfo.frequency.value = hz;
        const depth = g(0.0035);
        lfo.connect(depth); depth.connect(d.delayTime);
        ch.connect(d); d.connect(other);
        lfo.start(t);
        nodes.push(d, lfo); rig.live += 2;
        oscs.push(lfo);
      }
      layer.chorus = ch;
    }

    // Fade out, then a silent source's onended tears the strip down (works offline too).
    layer.release = secs => {
      if (layer.dead) return;
      layer.dead = true;
      const now = ctx.currentTime;
      for (const p of [fade.gain, send.gain, echoFade.gain]) {
        p.cancelScheduledValues(now);
        p.setValueAtTime(p.value, now);
        p.linearRampToValueAtTime(0, now + secs);
      }
      const reaper = ctx.createBufferSource();
      reaper.buffer = rig.white;
      const mute = ctx.createGain(); mute.gain.value = 0;
      reaper.connect(mute); mute.connect(rig.musicBus);
      rig.live += 2;
      reaper.onended = () => {
        for (const o of oscs) o.stop();
        for (const n of nodes) n.disconnect();
        reaper.disconnect(); mute.disconnect();
        rig.live -= nodes.length + 2;
        nodes.length = 0;
      };
      reaper.start(now);
      reaper.stop(now + secs + 0.02);
    };
    return layer;
  }

  function degreeToMidi(root, scale, deg) {
    const oct = Math.floor(deg / 7);
    return root + oct * 12 + scale[deg - oct * 7];
  }

  let bare = false;
  function scheduleStep(P, t) {
    const L = P.layer, O = ORCH[L.era], def = P.song.def, scale = SCALES[def.scale];
    const root = def.root + P.transpose;
    const st = P.song.steps[P.step % P.song.steps.length];
    const sec = st.p, i = st.i, sd = P.stepDur;
    const s16 = i % 16, bar = (i / 16) | 0;
    const ch = sec.chords[bar];
    const tones = [0, 2, 4].map((o, n) => degreeToMidi(root, scale, ch.deg + o) + (n === 1 && ch.maj ? 1 : 0));

    const beat = bare && !def.once; // jingles keep their tune
    if (O.swing) t += O.swing[s16 % 4] * sd;
    // keep the pad in one register
    const ms = tones.map(m => { let x = m; while (x >= root + 5) x -= 12; while (x < root - 7) x += 12; return x; });
    let low = tones[0] - 24;
    while (low >= root - 14) low -= 12;
    while (low < 34) low += 12;
    const next = sec.chords[(bar + 1) % sec.bars];
    const q = { sd, i, s16, bar, part: st.part, def, tones, ms, low, nextRoot: degreeToMidi(root, scale, next.deg) };

    const note = (O.broad ? sec.broad : sec.lead)[i];
    if (note && !beat) {
      O.lead(L, t, note.len * sd, degreeToMidi(root, scale, note.deg) + note.sharp, q);
    }
    // the swung band takes its own offsets from the bar line
    if (s16 === 0 && !beat) O.chord(L, t, sd * 16, ms, q);
    if (O.step && !def.once) O.step(L, t, q);
    const a = sec.arp[s16];
    if (a !== '.' && !beat) {
      const k = +a;
      let m = k === 3 ? tones[0] + 12 : tones[k];
      while (m >= root + 14) m -= 12;
      O.arp(L, t, sd * 1.6, m);
    }
    const b = sec.bass[i];
    if (b && (!O.ownBass || def.once)) {
      const m = b.tone === '8' ? low + 12 : b.tone === '5' ? low + 7 : b.tone === '3' ? low + tones[1] - tones[0] : low;
      O.bass(L, t, b.len * sd, m);
    }

    const D = sec.drums, last = bar === sec.bars - 1;
    const vel = c => (c === 'x' ? 1 : c === 'o' ? 0.4 : 0);
    const k = vel(D.k[s16]);
    const s = vel((last ? D.fill : D.s)[s16]);
    const h = vel(D.h[s16]);
    if (k) O.drum(L, t, 'k', k, q);
    if (s) O.drum(L, t, 's', s, q);
    if (h) O.drum(L, t, 'h', h, q);
    // The CD-era drummer adds ghost notes to make the pattern a breakbeat.
    if (L.era === 3 && D !== DRUMS.none && !s && (s16 === 7 || s16 === 15)) O.drum(L, t, 's', 0.22);
    if (i === 0 && D !== DRUMS.none && !def.once) O.drum(L, t, 'c', 1, q);

    if (ERA_PUMP[L.era] && k === 1 && !def.once) {
      const p = L.pumped.gain;
      p.setValueAtTime(1, t);
      p.linearRampToValueAtTime(1 - ERA_PUMP[L.era], t + 0.012);
      p.linearRampToValueAtTime(1, t + Math.min(0.22, sd * 3));
    }
  }

  // Schedule every step that starts before `until`.
  function pump(until) {
    const P = R && R.player;
    if (!P || paused) return;
    const now = R.ctx.currentTime;
    // After a throttled tab wakes up, skip the missed steps instead of bursting them out.
    while (P.next < now - 0.05 && !P.done) { P.next += P.stepDur; advance(P); }
    while (!P.done && P.next < until) {
      scheduleStep(P, Math.max(P.next, now));
      P.next += P.stepDur;
      advance(P);
    }
    if (P.done) stopTimer();
  }

  function advance(P) {
    P.step++;
    if (P.song.def.once && P.step >= P.song.steps.length) P.done = true;
  }

  function tick() {
    if (!R || !R.player) return stopTimer();
    const hidden = typeof document !== 'undefined' && document.hidden;
    pump(R.ctx.currentTime + (hidden ? 1.3 : 0.14));
  }

  function startTimer() {
    if (!timer && R && !R.manual) timer = setInterval(tick, 30);
  }

  function stopTimer() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  function trimFor(e, key) {
    return ERA_TRIM[e] * (SONG_TRIM[key] || 1);
  }

  function setLayer(P, fadeIn) {
    P.layer = makeLayer(era, fadeIn);
    const t = R.ctx.currentTime, trim = trimFor(era, P.name);
    // The trim sits on the dry parts and feeds, so it scales the whole strip.
    P.layer.drums.gain.setValueAtTime(R.solo ? 0 : trim, t);
    P.layer.pumped.gain.setValueAtTime(1, t);
    P.layer.lead.gain.value = trim;
    P.layer.other.gain.value = R.solo ? 0 : trim;
    R.musicEcho.time.setValueAtTime(P.stepDur * 3, t);
  }

  function playSong(id, level) {
    const req = id ? resolve(id, level) : null;
    const key = req ? req.key : null;
    if (key === R.songKey) return;
    R.songKey = key;
    if (R.player) R.player.layer.release(req ? 0.45 : 0.3);
    R.player = null;
    stopTimer();
    if (!req) return;
    const bpm = req.song.def.bpm + req.tempo;
    const P = {
      song: req.song, name: req.song === compiled[id] ? id : 'level', transpose: req.transpose,
      step: 0, stepDur: 15 / bpm, next: R.ctx.currentTime + 0.05, done: false, layer: null,
    };
    setLayer(P, 0.12);
    R.player = P;
    if (!paused) { startTimer(); tick(); }
  }

  // Swap orchestra mid-song: rewind to "now" so the new players come in on the same beat.
  function reorchestrate() {
    const P = R && R.player;
    if (!P || P.layer.era === era) return;
    const now = R.ctx.currentTime;
    P.layer.release(0.09);
    while (P.step > 0 && P.next - P.stepDur > now + 0.015) { P.next -= P.stepDur; P.step--; P.done = false; }
    setLayer(P, 0.05);
    if (!paused && !P.done) { startTimer(); tick(); }
  }

  // ---------------------------------------------------------------- sound effects
  // Each effect is written once as layers; every era has its own way of playing a layer.
  //   T: tone  [at, from, to, length, volume]
  //   N: noise [at, from, to, length, volume]   (filter frequency sweep)

  // Optional: e 'swell' (rises to its end) or 'hold' (steady), am = chop rate in Hz (ratchet, growl).
  const T = (at, f, to, d, v, x) => ({ k: 't', at, f, to, d, v, ...x });
  const N = (at, f, to, d, v, x) => ({ k: 'n', at, f, to, d, v, ...x });
  const SWELL = { e: 'swell' }, HOLD = { e: 'hold' };
  const arpeggio = (at, gap, d, v, notes) => notes.map((m, i) => T(at + i * gap, mtof(m), mtof(m), d, v));

  // duck: how far the music dips so that a boss wind-up is heard (1 = not at all).
  // gap: minimum seconds between two of the same name. low: dropped first when busy. jit: pitch jitter.
  const SFX = {
    shoot:       { gap: 0.07, low: 1, jit: 0.07, l: [T(0, 900, 320, 0.05, 0.045)] },
    hit:         { gap: 0.05, low: 1, jit: 0.12, l: [N(0, 2600, 1200, 0.03, 0.08), T(0, 330, 200, 0.03, 0.04)] },
    dash:        { gap: 0.1, jit: 0.04, l: [N(0, 900, 5200, 0.14, 0.26), T(0, 320, 900, 0.12, 0.12)] },
    ready:       { gap: 0.2, jit: 0, l: [T(0, 1318, 1318, 0.05, 0.05)] },
    perfect:     { gap: 0.1, jit: 0, l: arpeggio(0, 0.05, 0.12, 0.16, [76, 83, 88]) },
    tier:        { gap: 0.1, jit: 0, l: arpeggio(0, 0.04, 0.08, 0.11, [79, 86]) },
    type:        { gap: 0.03, low: 1, jit: 0.05, l: [T(0, 880, 700, 0.025, 0.07)] },
    glitch:      { gap: 0.2, jit: 0.2, l: [N(0, 7000, 400, 0.16, 0.2), T(0, 1900, 90, 0.05, 0.12), T(0.07, 140, 2200, 0.06, 0.1), T(0.15, 1200, 60, 0.08, 0.12)] },
    graze:       { gap: 0.06, low: 1, jit: 0.08, l: [T(0, 2300, 3100, 0.04, 0.035)] },
    bolt:        { gap: 0.06, low: 1, jit: 0.06, l: [T(0, 1320, 1760, 0.05, 0.05)] },
    pixel:       { gap: 0.05, jit: 0.02, l: arpeggio(0, 0.045, 0.07, 0.11, [84, 91]) },
    laser:       { gap: 0.08, jit: 0.05, l: [T(0, 1700, 180, 0.16, 0.14), N(0, 5000, 1500, 0.08, 0.06)] },
    missile:     { gap: 0.1, jit: 0.08, l: [N(0, 500, 3200, 0.32, 0.2), T(0, 130, 320, 0.25, 0.08)] },
    boom0:       { gap: 0.06, jit: 0.15, l: [N(0, 2400, 250, 0.2, 0.28), T(0, 180, 55, 0.14, 0.2)] },
    boom1:       { gap: 0.1, jit: 0.1, l: [N(0, 2000, 120, 0.5, 0.42), T(0, 140, 34, 0.38, 0.34), N(0.05, 900, 200, 0.3, 0.18)] },
    boom2:       { gap: 0.25, big: 1, jit: 0.05, l: [N(0, 1800, 60, 1.3, 0.55), T(0, 110, 26, 1.0, 0.45), N(0.12, 3000, 300, 0.5, 0.22), N(0.34, 1200, 80, 0.8, 0.3), T(0.34, 90, 30, 0.6, 0.25)] },
    hurt:        { gap: 0.2, big: 1, jit: 0.03, l: [T(0, 520, 90, 0.28, 0.3), N(0, 1500, 300, 0.2, 0.3), T(0.02, 370, 70, 0.3, 0.15)] },
    shieldbreak: { gap: 0.2, big: 1, jit: 0.02, l: [N(0, 8000, 2000, 0.35, 0.28), T(0, 1760, 440, 0.18, 0.14), T(0.06, 1320, 330, 0.2, 0.12), T(0.12, 990, 220, 0.25, 0.1)] },
    super:       { gap: 0.3, big: 1, jit: 0, l: [...arpeggio(0, 0.065, 0.12, 0.15, [62, 66, 69, 74, 78, 81]), T(0.39, mtof(86), mtof(86), 0.55, 0.17), N(0, 600, 7000, 0.5, 0.12)] },
    bomb:        { gap: 0.3, big: 1, jit: 0, l: [N(0, 200, 6000, 0.22, 0.25), T(0, 90, 700, 0.22, 0.18), N(0.22, 5000, 80, 1.2, 0.5), T(0.22, 130, 28, 1.0, 0.45)] },
    warn:        { gap: 0.3, big: 1, jit: 0, l: [T(0, 740, 740, 0.16, 0.17), T(0.19, 554, 554, 0.16, 0.17), T(0.38, 740, 740, 0.16, 0.17)] },
    beam:        { gap: 0.2, jit: 0.02, l: [T(0, 220, 235, 0.45, 0.13), T(0, 1400, 900, 0.4, 0.06), N(0, 3500, 1800, 0.45, 0.14)] },
    block:       { gap: 0.08, jit: 0.06, l: [T(0, 1480, 1400, 0.09, 0.09), T(0, 2210, 2150, 0.07, 0.05), N(0, 3000, 3000, 0.02, 0.1)] },
    zap:         { gap: 0.08, jit: 0.15, l: [T(0, 2400, 200, 0.05, 0.1), T(0.035, 1800, 300, 0.05, 0.08), N(0, 6000, 2500, 0.09, 0.12)] },
    punch:       { gap: 0.08, jit: 0.08, l: [T(0, 260, 50, 0.12, 0.38), N(0, 1100, 300, 0.08, 0.3)] },
    buy:         { gap: 0.1, jit: 0, l: [...arpeggio(0, 0.07, 0.1, 0.13, [83, 88]), T(0.14, mtof(95), mtof(95), 0.25, 0.1), N(0, 7000, 7000, 0.05, 0.08)] },
    upgrade:     { gap: 0.3, big: 1, jit: 0, l: [...arpeggio(0, 0.075, 0.13, 0.14, [60, 67, 72, 76, 79]), ...arpeggio(0.4, 0, 0.6, 0.1, [72, 76, 84]), N(0.02, 500, 8000, 0.4, 0.1)] },
    deny:        { gap: 0.15, jit: 0, l: [T(0, 170, 160, 0.09, 0.2), T(0.12, 130, 115, 0.16, 0.2)] },
    click:       { gap: 0.03, jit: 0.04, l: [T(0, 1100, 800, 0.025, 0.11)] },
    clear:       { gap: 0.4, big: 1, jit: 0, l: [...arpeggio(0, 0.09, 0.12, 0.14, [72, 76, 79]), ...arpeggio(0.3, 0, 0.5, 0.1, [76, 79, 84])] },
    phase:       { gap: 0.4, big: 1, jit: 0, l: [T(0, 80, 640, 0.6, 0.18), N(0, 200, 5000, 0.6, 0.2), T(0.6, 110, 40, 0.5, 0.35), N(0.6, 4000, 200, 0.5, 0.25)] },
    charge:      { gap: 0.5, big: 1, jit: 0.02, duck: 0.5, l: [T(0, 160, 1280, 0.7, 0.34, SWELL), T(0, 240, 1920, 0.7, 0.22, { e: 'swell', am: 22 }), N(0, 400, 7000, 0.7, 0.3, SWELL)] },
    servo:       { gap: 0.25, big: 1, jit: 0.05, duck: 0.55, l: [T(0, 210, 560, 0.4, 0.34, { e: 'hold', am: 32 }), T(0, 840, 2240, 0.4, 0.12, { e: 'hold', am: 32 }), N(0, 1800, 3400, 0.4, 0.22, { e: 'hold', am: 32 }), T(0.43, 950, 420, 0.07, 0.4), N(0.43, 3200, 1400, 0.06, 0.35)] },
    slam:        { gap: 0.2, big: 1, jit: 0.05, duck: 0.45, l: [T(0, 210, 32, 0.45, 0.6), T(0, 82, 30, 0.7, 0.45), N(0, 3400, 140, 0.4, 0.55), N(0.03, 800, 100, 0.65, 0.35)] },
    roar:        { gap: 0.8, big: 1, jit: 0.04, duck: 0.45, l: [T(0, 230, 130, 1.0, 0.3, { e: 'hold', am: 27 }), T(0, 345, 180, 1.0, 0.22, { e: 'hold', am: 21 }), T(0, 115, 70, 1.0, 0.28, HOLD), N(0, 1700, 600, 1.0, 0.36, { e: 'hold', am: 33 })] },
    swing:       { gap: 0.12, big: 1, jit: 0.08, duck: 0.6, l: [N(0, 350, 4800, 0.24, 0.6, SWELL), N(0.23, 4800, 400, 0.2, 0.55), T(0, 230, 760, 0.25, 0.3, SWELL), T(0.23, 760, 180, 0.18, 0.3)] },
  };

  // Envelope of one effect layer.
  function sfxEnv(l, p, t, peak, d, a) {
    if (!l.e) return hit(p, t, peak, d, a);
    const len = l.d;
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak * (l.e === 'swell' ? 0.3 : 1), t + 0.02);
    p.linearRampToValueAtTime(peak * (l.e === 'swell' ? 1 : 0.85), t + len * 0.92);
    p.linearRampToValueAtTime(0, t + len + 0.03);
    return t + len + 0.05;
  }

  function sfxHiss(l, v, buf, t, d, vol, type, f0, f1, q, dest, a) {
    const g = v.gain(0, dest);
    const end = sfxEnv(l, g.gain, t, vol, d, a);
    const f = v.filter(type, f0, q, g);
    if (f1 !== f0) sweep(f.frequency, t, f0, f1, l.e ? l.d : d);
    v.noise(buf, t, end, f);
  }

  const SFX_ERA = [
    // 0: mouth noises. Tones are a voice ("pew", "bwom") with a moving vowel, noise is "kshh".
    (v, l, t, f, to, vol) => {
      if (l.k === 't') {
        const g = v.gain(0, v.out);
        const end = sfxEnv(l, g.gain, t, vol * 2.6, l.d, Math.min(0.012, l.d / 3));
        const vow = v.filter('bandpass', 900, 1.4, g);
        sweep(vow.frequency, t, Math.min(5000, f * 1.8 + 500), Math.min(5000, to * 1.6 + 300), l.d);
        const o = v.osc('sawtooth', f, t, end, vow);
        sweep(o.frequency, t, f, to, l.d);
        o.detune.value = rand(-25, 25);
        v.osc('triangle', f, t, end, v.gain(0.25, g)).frequency.exponentialRampToValueAtTime(to, t + l.d);
        if (l.d > 0.09 && !l.e) hiss(v, R.white, t, 0.02, vol * 0.7, 'bandpass', 2500, 2500, 1, v.out);  // the "p" of pew
      } else {
        sfxHiss(l, v, R.white, t, l.d, vol * 1.5, 'bandpass', Math.min(5000, l.f), Math.max(150, l.to), 1.6, v.out, Math.min(0.02, l.d / 4));
      }
    },
    // 1: NES. Pitch moves in 60 Hz steps, noise is the shift register.
    (v, l, t, f, to, vol) => {
      const g = v.gain(0, v.out);
      if (l.k === 't') {
        const end = l.e ? sfxEnv(l, g.gain, t, vol * 0.8, l.d) : env(g.gain, t, vol * 0.9, 0.002, l.d, 0.45, l.d, 0.012);
        const o = v.osc(f < 200 && !l.e ? R.tri4 : f > 1200 ? R.p12 : R.p25, f, t, end, g);
        const n = Math.max(1, Math.round(l.d * 60));
        for (let i = 0; i <= n; i++) o.frequency.setValueAtTime(f * Math.pow(to / f, i / n), t + l.d * i / n);
      } else {
        const end = sfxEnv(l, g.gain, t, vol * 0.7, l.d);
        const s = v.noise(R.nes, t, end, g);
        const rate = x => Math.max(0.06, Math.min(3, x / 2200));
        const n = Math.max(1, Math.round(l.d * 30));
        for (let i = 0; i <= n; i++) s.playbackRate.setValueAtTime(rate(l.f * Math.pow(l.to / l.f, i / n)), t + l.d * i / n);
      }
    },
    // 2: SNES. FM tones with a little echo.
    (v, l, t, f, to, vol, fx) => {
      if (l.k === 't') {
        const g = v.gain(0, v.out);
        const end = sfxEnv(l, g.gain, t, vol * 1.15, l.d * 1.2, 0.004);
        const car = v.osc('sine', f, t, end, g);
        sweep(car.frequency, t, f, to, l.d);
        const idx = v.gain(0);
        sfxEnv(l, idx.gain, t, f * 2, l.d);
        const mod = v.osc('sine', f * 2, t, end, idx);
        sweep(mod.frequency, t, f * 2, to * 2, l.d);
        idx.connect(car.frequency);
        if (l.d >= 0.07) g.connect(fx.echo(0.22));
      } else {
        sfxHiss(l, v, R.white, t, l.d, vol * 1.1, 'lowpass', Math.min(12000, l.f * 1.6), Math.max(100, l.to * 1.4), 1.2, v.out);
      }
    },
    // 3: CD era. Resonant saws, sampled-sounding noise, hall.
    (v, l, t, f, to, vol, fx) => {
      if (l.k === 't') {
        const g = v.gain(0, v.out);
        const end = sfxEnv(l, g.gain, t, vol * 0.95, l.d * 1.3, 0.003);
        const lp = v.filter('lowpass', 3000, 4, g);
        sweep(lp.frequency, t, Math.min(9000, f * 6), Math.min(7000, to * 3 + 100), l.d);
        for (const c of [-10, 10]) {
          const o = v.osc(f < 200 ? 'square' : 'sawtooth', f, t, end, lp);
          sweep(o.frequency, t, f, to, l.d);
          o.detune.value = c;
        }
        if (l.d >= 0.07) g.connect(fx.verb(0.3));
      } else {
        const g = v.gain(1, v.out);
        sfxHiss(l, v, R.white, t, l.d, vol, 'bandpass', l.f, Math.max(120, l.to), 0.6, g);
        if (l.d > 0.15) {
          if (!l.e) hiss(v, R.white, t, l.d * 0.8, vol * 0.7, 'lowpass', 700, 90, 0.7, g);
          g.connect(fx.verb(0.35));
        }
      }
    },
    // 4: HD. Layered: clean body, detuned width, sub weight, transient and a long tail.
    (v, l, t, f, to, vol, fx) => {
      if (l.k === 't') {
        const g = v.gain(0, v.out);
        const end = sfxEnv(l, g.gain, t, vol * 0.85, l.d * 1.5, 0.003);
        for (const [type, mult, c, a] of [['sine', 1, 0, 1], ['sawtooth', 1, 14, 0.35], ['triangle', 2.003, -9, 0.3]]) {
          const o = v.osc(type, f * mult, t, end, v.gain(a, g));
          sweep(o.frequency, t, f * mult, to * mult, l.d);
          o.detune.value = c;
        }
        if (f < 300 && l.d > 0.1 && !l.e) blip(v, 'sine', t, f * 0.6, Math.max(24, to * 0.6), l.d * 1.3, vol * 0.7, v.out, 0.006);
        if (l.d >= 0.07) g.connect(fx.verb(0.4));
      } else {
        const g = v.gain(1, v.out);
        sfxHiss(l, v, R.white, t, l.d * 1.25, vol * 0.95, 'lowpass', Math.min(14000, l.f * 2), Math.max(70, l.to), 0.8, g);
        if (!l.e) hiss(v, R.white, t, Math.min(0.04, l.d), vol * 0.5, 'highpass', 4000, 4000, 0.7, g);
        if (l.d > 0.15 && !l.e) {
          blip(v, 'sine', t, 120, 36, l.d * 0.9, vol * 0.55, v.out, 0.004);
          g.connect(fx.verb(0.45));
        }
      }
    },
    // 5: 3D console. Resonant squares and saws, spread a little left and right.
    (v, l, t, f, to, vol, fx) => {
      const g = v.gain(0, v.out);
      if (l.k === 't') {
        const end = sfxEnv(l, g.gain, t, vol * 0.8, l.d * 1.25, 0.002);
        const lp = v.filter('lowpass', 4000, 6, g);
        sweep(lp.frequency, t, Math.min(10000, f * 7), Math.min(8000, to * 4 + 150), l.d);
        for (const [type, c] of [['square', -14], ['sawtooth', 14]]) {
          const o = v.osc(type, f, t, end, lp);
          sweep(o.frequency, t, f, to, l.d);
          o.detune.value = c;
        }
        if (l.d >= 0.07) g.connect(fx.echo(0.18));
      } else {
        g.gain.value = 1;
        sfxHiss(l, v, R.white, t, l.d * 1.1, vol * 1.05, 'bandpass', l.f, Math.max(120, l.to), 0.8, g);
        if (l.d > 0.15) g.connect(fx.verb(0.28));
      }
    },
    // 6: remake. Octave-doubled weight, soft edges, long tail.
    (v, l, t, f, to, vol, fx) => {
      const g = v.gain(0, v.out);
      if (l.k === 't') {
        const end = sfxEnv(l, g.gain, t, vol * 0.85, l.d * 1.5, 0.006);
        const lp = v.filter('lowpass', 2400, 1.5, g);
        sweep(lp.frequency, t, Math.min(6000, f * 5), Math.min(5000, to * 3 + 120), l.d);
        for (const [type, mult, c] of [['sawtooth', 1, -12], ['sawtooth', 1.006, 12], ['sine', 0.5, 0]]) {
          const o = v.osc(type, f * mult, t, end, lp);
          sweep(o.frequency, t, f * mult, to * mult, l.d);
          o.detune.value = c;
        }
        if (l.d >= 0.07) g.connect(fx.verb(0.45));
      } else {
        g.gain.value = 1;
        sfxHiss(l, v, R.white, t, l.d * 1.3, vol * 1.05, 'lowpass', Math.min(11000, l.f * 1.7), Math.max(80, l.to), 1, g);
        if (l.d > 0.1) g.connect(fx.verb(0.5));
      }
    },
    // 7: living ink. Cartoon band: muted-brass wahs, slide whistles and brushes.
    (v, l, t, f, to, vol, fx) => {
      const g = v.gain(0, v.out);
      if (l.k === 't') {
        const end = sfxEnv(l, g.gain, t, vol * 1.05, l.d * 1.2, 0.008);
        const wah = v.filter('bandpass', 1200, 1.1, g);
        sweep(wah.frequency, t, Math.min(6000, f * 4), Math.min(6000, to * 2.5 + 200), l.d);
        const o = v.osc('sawtooth', f, t, end, wah);
        sweep(o.frequency, t, f, to, l.d);
        const w = v.osc('triangle', f, t, end, v.gain(0.5, g));
        sweep(w.frequency, t, f, to, l.d);
        if (l.d > 0.09) { vibrato(v, o, t, end, 11, 45, 0); vibrato(v, w, t, end, 11, 45, 0); }
        if (l.d >= 0.07) g.connect(fx.verb(0.15));
      } else {
        g.gain.value = 1;
        sfxHiss(l, v, R.white, t, l.d, vol * 1.3, 'bandpass', Math.min(7000, l.f), Math.max(150, l.to), 1.1, g);
      }
    },
    // 8: vector arcade. A raw square swept by a capacitor, and noise through one lowpass.
    (v, l, t, f, to, vol) => {
      const g = v.gain(0, v.out);
      if (l.k === 't') {
        const end = l.e ? sfxEnv(l, g.gain, t, vol * 0.75, l.d) : env(g.gain, t, vol * 0.85, 0.001, l.d, 0.6, l.d, 0.008);
        const o = v.osc('square', f, t, end, g);
        sweep(o.frequency, t, f, to, l.d);
      } else {
        const thrust = !l.e && l.to > l.f * 2;                // a rising hiss is an engine: keep it low
        const rumble = !l.e && !thrust && l.d > 0.15;         // explosions ring on, slow and grainy
        const d = rumble ? l.d * 1.6 : l.d;
        const end = thrust ? env(g.gain, t, vol * 1.5, 0.01, d, 0.8, d, 0.05) : sfxEnv(l, g.gain, t, vol * (rumble ? 1.25 : 1.1), d);
        const lp = v.filter('lowpass', 1000, 0.8, g);
        const cap = thrust ? 900 : 9000;
        sweep(lp.frequency, t, Math.min(cap, l.f * (rumble ? 1.2 : 1)), Math.max(90, Math.min(cap, l.to)), d);
        v.noise(R.white, t, end, lp, rumble ? 0.35 : 0);
      }
    },
  ];

  const SFX_TRIM = [1.05, 0.95, 1, 0.9, 0.95, 0.95, 0.95, 1, 0.82];
  // Extra gain per era for the boss wind-ups, so each is as present in every era.
  const WINDUP = {
    charge: [1, 1.1, 1, 1, 1, 1, 1, 1.35, 1],
    servo:  [1.25, 1.55, 1.1, 1.35, 1.2, 1.1, 1.35, 2.1, 1.2],
    slam:   [1.5, 1, 1.1, 1, 1.1, 1.1, 1.2, 1.9, 0.65],
    roar:   [1.05, 1, 1, 1, 1, 1, 1, 1.25, 1],
    swing:  [1.7, 1.15, 1.6, 1.9, 1.95, 1.7, 1.8, 2.2, 1.4],
  };

  function playSfx(name, opt) {
    const s = SFX[name];
    if (!s || sfxVol <= 0) return;
    const ctx = R.ctx, now = ctx.currentTime;
    if (now - (R.lastSfx[name] ?? -9) < s.gap) return;
    if (R.voices >= (s.big ? 30 : s.low ? 16 : 24)) return;
    R.lastSfx[name] = now;
    R.voices++;

    const sends = [];
    const v = Voice(null, () => { R.voices--; for (const n of sends) { n.disconnect(); R.live--; } });
    const vol = (opt && opt.vol !== undefined ? opt.vol : 1) * SFX_TRIM[era] * (WINDUP[name] ? WINDUP[name][era] : 1);
    const out = v.gain(Math.max(0, Math.min(3, vol)), R.sfxOut);
    v.out = out;
    const send = (amt, dest) => {
      const n = ctx.createGain(); n.gain.value = amt; n.connect(dest);
      sends.push(n); R.live++;
      return n;
    };
    let echo = null, verb = null;
    const fx = {
      echo: a => echo || (echo = send(a, R.sfxEcho.input)),
      verb: a => verb || (verb = send(a, R.sfxVerb)),
    };
    const pitch = ((opt && opt.pitch) || 1) * (1 + rand(-s.jit, s.jit));
    const t = now + 0.005;
    for (const l of s.l) {
      const at = t + l.at + (era === 0 ? rand(0, 0.008) : 0);
      v.out = out;
      if (l.am) {                                             // chop this layer
        v.out = v.gain(0.55, out);
        const depth = v.gain(0.45);
        v.osc('square', l.am, at, at + l.d + 0.06, depth);
        depth.connect(v.out.gain);
      }
      SFX_ERA[era](v, l, at, (l.f || 1) * (l.k === 't' ? pitch : 1), (l.to || 1) * (l.k === 't' ? pitch : 1), l.v, fx);
    }
    if (name === 'bomb' || name === 'boom2') duck();
    else if (s.duck) duck(s.duck);
  }

  function duck(depth) {
    if (!R) return;
    const p = R.duckGain.gain, t = R.ctx.currentTime;
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
    p.linearRampToValueAtTime(typeof depth === 'number' ? depth : 0.4, t + 0.03);
    p.setTargetAtTime(1, t + 0.25, 0.2);
  }

  // ---------------------------------------------------------------- public API

  function attach(ctx, manual) {
    R = buildRig(ctx);
    R.manual = manual;
    if (want) playSong(want.id, want.level);
  }

  return {
    init() {
      try {
        if (!R) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          attach(new AC({ latencyHint: 'interactive' }), false);
        }
        if (R.ctx.state === 'suspended') R.ctx.resume().catch(() => {});
      } catch (e) {
        R = null;
      }
    },
    set bare(v) { bare = !!v; }, // only the beat: drums and bass, before music is unlocked
    get era() { return era; },
    set era(v) {
      v = Math.max(0, Math.min(ORCH.length - 1, v | 0));
      if (v === era) return;
      era = v;
      if (R) reorchestrate();
    },
    music(id, level) {
      want = id ? { id, level } : null;
      if (R) playSong(id || null, level);
    },
    sfx(name, opt) {
      if (!R || (R.ctx.state !== 'running' && !R.manual)) return;
      playSfx(name, opt);
    },
    setVolume(music01, sfx01) {
      const c = x => Math.max(0, Math.min(1, +x || 0));
      if (music01 !== undefined) musicVol = c(music01);
      if (sfx01 !== undefined) sfxVol = c(sfx01);
      if (!R) return;
      const t = R.ctx.currentTime;
      R.musicOut.gain.setTargetAtTime(musicVol, t, 0.03);
      R.sfxOut.gain.setTargetAtTime(sfxVol, t, 0.03);
    },
    duck,
    // Holds the music where it is; effects (menu clicks) keep working.
    pause(on) {
      on = !!on;
      if (on === paused) return;
      paused = on;
      const P = R && R.player;
      if (!P) return;
      if (on) {
        stopTimer();
        const now = R.ctx.currentTime;
        P.layer.release(0.08);
        while (P.step > 0 && P.next - P.stepDur > now) { P.next -= P.stepDur; P.step--; P.done = false; }
      } else {
        P.next = R.ctx.currentTime + 0.05;
        P.layer.release(0.02);   // in case the song or era changed while paused
        if (!P.done) {
          setLayer(P, 0.08);
          startTimer();
          tick();
        }
      }
    },

    // Hooks for tools/audio_test.js: drive the engine on an OfflineAudioContext, without timers.
    _test: {
      attach(ctx, solo) {
        stopTimer();
        want = null; paused = false;
        R = buildRig(ctx);
        R.manual = true;
        R.solo = solo || null;
      },
      pump,
      stats: () => ({ live: R.live, voices: R.voices, timer: !!timer }),
      songs: SONGS,
      sfxNames: Object.keys(SFX),
      eras: ORCH.length,
      trim: { era: ERA_TRIM, song: SONG_TRIM, sfx: SFX_TRIM },
    },
  };
})();
