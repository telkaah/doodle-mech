# Music and effects

`js/audio.js` is the player. Everything you hear is in this folder:

- `eraN.js` one band per era: its instruments, its mix and its own songs. N is the pack number (0 Sketch, 8 Vector, 1 8-bit, 2 16-bit, 3 32-bit, 5 3D, 4 HD, 6 Open world, 7 Ink, in story order)
- `final.js` the last boss and `ending.js` the ending: songs that every band can play, because those two jump between eras
- `fxN.js` the effects of one era, `fx.js` what each effect is for
- `kit_NAME.js` recorded instruments, made by `tools/samples.py` from the recipes in `kits.json`

## A band

```js
{ // keeps your helpers private
  const { mtof, rand, env, hit, sweep, vibrato, blip, hiss } = Sound.K;
  Sound.band(1, {
    trim: 1,                         // loudness of the whole band
    room: [1.6, .4],                 // reverb: seconds, tone 0 dark .. 1 bright
    echo: { steps: 3, fb: .35, tone: 2600 },
    pump: 'kick',                    // the track that ducks others
    loose: 0, strum: 0,              // seconds of random lateness; seconds between the notes of a chord
    banks: ['piano'],                // recorded instruments used
    bus(K, input, out, own, oscs) {} // optional: put something between the band and the output. own(node) every node, push running sources to oscs
    mix: { lead: { vol: 1, pan: 0, verb: .2, echo: .15, duck: 0 }, … },
    inst: { lead(v, t, dur, m, vel, q) { … }, kick(v, t, dur, m, vel, q) { … }, … },
    songs: { garage: song, level: [song, song], boss: song, clear: song, dead: song, title: song /* optional, else garage */ },
  });
}
```

An instrument plays one note: `v` is a voice that cleans up after itself (`v.gain(value, dest)`, `v.osc(wave, freq, t, end, dest)`, `v.filter(type, freq, q, dest)`, `v.noise(buffer, t, end, dest, speed)`, `v.play(bank, key, t, dur, vol, { a, r, cents, start, rate, dest })`), `v.out` is the track's strip. `m` midi note, `vel` about .3 to 1.5, `q`: `step` seconds per sixteenth, `from` the note to slide from or null, `x` 0..1 place in the part, `bar`, `beat`, `part`, `n` index in the chord, `all` the chord. Set `inst.poly = true` to get the whole chord as an array at once. `Sound.K.R` has `white`, `nes` (noise buffers), `p12 p25 p50 tri4` (chip waves), `wave(fn)`, `ctx`.

## A song

```js
{ name: 'Night Shift', bpm: 140, swing: [2, .58], once: false, trim: 1, bar: 16, mix: { lead: { vol: .8 } },
  order: 'I |: A A2 B A+2 C',          // parts in order, |: is where the loop starts, +2 = two semitones up
  parts: { A: { bars: 8, lead: 'l2 e4 g4 a4:4 | b4:8! .:8 | …', chord: '[e3 g3 b3]:16', drums: { kick: 'x...x...', snare: '....x...' },
                gain: { chord: .7 }, fade: { noise: [0, 1] } } } }
```

Notes: `e4` `f#4` `bb3`, `:4` length in sixteenths (`:4/3` for triplets), `l2` sets the default length, `.` rest, `-` hold the note before, `!` accent, `,` soft, `v80` loudness from here, `~a4` slide from the note before, `[c4 e4 g4]:8` chord, `{ … }*2` repeat, `|` checks that a bar line falls there. A track may be shorter than its part if it fits a whole number of times. Drum grids: `X` accent, `x` hit, `o` soft, `-` very soft, `.` nothing. `swing: [2, .58]` delays every second sixteenth, `[4, .62]` every second eighth.

A shared song can even out the bands: `levels: { PART: { PACK: factor } }` multiplies the loudness of one part when that band plays it.

`final.js` and `ending.js` may use only the tracks every band has: `lead`, `bass`, `chord`, `arp`, `kick`, `snare`, `hat`, `crash`.

## Effects

`Sound.fx(N, { trim: 1, banks: [], shoot(v, t, q) { … }, … })`. `q.p` is a pitch factor to multiply your frequencies with, `q.echo(amount)` and `q.verb(amount)` add the room.

## Checking

`node tools/listen.js ERA SONG`, see the top of the file.
