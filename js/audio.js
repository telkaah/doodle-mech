// Audio engine. The music and the effects themselves live in js/sound/: one band per era (eraN.js, N = pack number),
// the shared last boss (final.js), effects (fxN.js) and recorded instruments (kit_*.js, loaded when a band needs them).
// The format is described in js/sound/README.md.
// Public API: Sound.init, .era, .music, .sfx, .setVolume, .duck, .pause, .preload. For the files: .band, .final, .fx, .bank, .K.

const Sound = (() => {

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const rand = (a, b) => a + Math.random() * (b - a);

  const BANDS = [], BANKS = {}, FXSET = [], META = {};
  const SHARED = {};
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
    comp.threshold.value = -6;
    comp.knee.value = 6;
    comp.ratio.value = 8;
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
    const post = g(0.7);    // undoes the compressor's built-in make-up gain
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

    // Rooms, made when first asked for. secs: length, tone: 0 dark .. 1 bright. One mono room, a little later on the right:
    // sounds wide and costs a third of a stereo one, which phones notice. own: registers nodes that have to go away with a song.
    const rooms = {};
    const room = (secs, tone, dest, own = n => n) => {
      const key = secs + '/' + tone;
      if (!rooms[key]) {
        const len = Math.floor(rate * secs), ir = ctx.createBuffer(1, len, rate), k = 0.08 + 0.85 * tone, d = ir.getChannelData(0);
        for (let i = 0, lp = 0; i < len; i++) {
          lp += k * (Math.random() * 2 - 1 - lp);
          d[i] = lp * Math.pow(1 - i / len, 3) * Math.min(1, i / (rate * 0.004));
        }
        rooms[key] = ir;
      }
      const n = own(ctx.createConvolver()), l = own(ctx.createStereoPanner()), r = own(ctx.createStereoPanner()), late = own(ctx.createDelay(0.1));
      n.channelCount = 1; n.channelCountMode = 'explicit'; n.buffer = rooms[key];
      l.pan.value = -0.75; r.pan.value = 0.75; late.delayTime.value = 0.017;
      n.connect(l); l.connect(dest); n.connect(late); late.connect(r); r.connect(dest);
      return n;
    };
    const sfxVerb = room(1.4, 0.4, sfxOut);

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
      ctx, musicBus, musicOut, duckGain, sfxOut, sfxVerb, sfxEcho: makeEcho(sfxOut), room, wave,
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
      solo: null,           // test hook: a track name mutes everything else
    };
  }

  // ---------------------------------------------------------------- recorded instruments

  // Sound.bank('piano', { keys: { 48: 'base64 mp3', … }, loop: [1.2, 2.4] }). Keys are midi notes, or names for drums.
  function bank(name, def) { BANKS[name] = { ...BANKS[name], def, bufs: {} }; }

  function loadBank(name) {
    const b = BANKS[name] || (BANKS[name] = {});
    return b.ready || (b.ready = new Promise(done => {
      const decode = () => {
        const B = BANKS[name], ctx = R && R.ctx;
        if (!B.def || !ctx) { B.ready = null; return done(); }
        Promise.all(Object.entries(B.def.keys).map(([k, s]) => {
          const bin = atob(s), u = new Uint8Array(bin.length);
          for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i);
          return ctx.decodeAudioData(u.buffer).then(a => { B.bufs[k] = tidy(ctx, a, B.def.loop); }).catch(() => {});
        })).then(() => { B.def.keys = null; B.nums = Object.keys(B.bufs).filter(k => !isNaN(k)).map(Number).sort((x, y) => x - y); done(); });
      };
      if (b.def) return decode();
      const s = document.createElement('script');
      s.src = 'js/sound/kit_' + name + '.js';
      s.onload = decode;
      s.onerror = () => { b.ready = null; done(); };
      document.head.appendChild(s);
    }));
  }

  // Drop the silence an mp3 starts with, and bake a crossfade so that held notes loop without a click.
  function tidy(ctx, a, loop) {
    const rate = a.sampleRate, s = a.getChannelData(0);
    let i = 0;
    while (i < s.length && Math.abs(s[i]) < 0.004) i++;
    i = Math.max(0, i - 32);
    const out = ctx.createBuffer(a.numberOfChannels, Math.max(1, a.length - i), rate);
    for (let c = 0; c < a.numberOfChannels; c++) {
      const d = out.getChannelData(c);
      d.set(a.getChannelData(c).subarray(i));
      if (loop) {
        const A = Math.floor(loop[0] * rate), B = Math.floor(loop[1] * rate), x = Math.min(A, Math.floor(rate * 0.25));
        if (B < d.length) for (let n = 0; n < x; n++) { const w = n / x; d[B - x + n] = d[B - x + n] * Math.sqrt(1 - w) + d[A - x + n] * Math.sqrt(w); }
      }
    }
    return out;
  }

  // Everything a band needs is loaded and decoded.
  const ready = n => { const b = BANDS[n]; return !b || !b.banks || b.banks.every(k => BANKS[k] && BANKS[k].nums); };
  const load = n => Promise.all(((BANDS[n] && BANDS[n].banks) || []).map(loadBank));

  // ---------------------------------------------------------------- voices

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
      close() { if (!pending) { pending = 1; ended(); } }, // for a sound that turned out to have nothing in it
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
      // A recorded note. bank and key (midi note or drum name), dur undefined = to its end.
      // o: { dest, a: attack, r: release, cents, start: seconds in, rate }
      play(name, key, t, dur, vol, o = {}) {
        const B = BANKS[name];
        if (!B || !B.nums) return null;
        let k = key;
        if (!B.bufs[k]) { if (typeof key !== 'number' || !B.nums.length) return null; k = B.nums.reduce((x, y) => (Math.abs(y - key) < Math.abs(x - key) ? y : x)); }
        const buf = B.bufs[k], n = own(ctx.createBufferSource()), g = own(ctx.createGain());
        const rate = (o.rate || 1) * (typeof key === 'number' ? Math.pow(2, (key - k) / 12) : 1) * Math.pow(2, (o.cents || 0) / 1200);
        n.buffer = buf; n.playbackRate.value = rate;
        const from = o.start || 0, left = (buf.duration - from) / rate, a = o.a || 0.002, r = o.r === undefined ? 0.08 : o.r, L = B.def.loop;
        let end = dur === undefined ? left : dur + r;
        if (L && end > left) { n.loop = true; n.loopStart = L[0]; n.loopEnd = L[1]; } else end = Math.min(end, left);
        const fall = Math.max(t + a, t + end - r);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + a);
        g.gain.setValueAtTime(vol, fall);
        g.gain.linearRampToValueAtTime(0, t + end);
        n.connect(g); g.connect(o.dest || this.out);
        run(n, t, t + end + 0.005, from);
        n.amp = g.gain;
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

  const K = { mtof, rand, Voice, env, hit, sweep, vibrato, blip, hiss, get R() { return R; } };

  // ---------------------------------------------------------------- songs

  const NAMES = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  const midi = s => { const m = /^([a-g])([#b]?)(-?\d)$/.exec(s); if (!m) throw Error('note ' + s); return NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; };

  // "l2 e4 g4:4 [c4 e4]:8! .:2 | ~a4" → [{ s, d, m: [midi], vel, slide }]
  function notes(str, bar, where) {
    while (/\{([^{}]*)\}\*(\d+)/.test(str)) str = str.replace(/\{([^{}]*)\}\*(\d+)/g, (_, x, n) => (x + ' ').repeat(+n));
    const out = [];
    let s = 0, len = 2, base = 1;
    for (const tok of str.replace(/\[([^\]]*)\]/g, (_, x) => '[' + x.trim().replace(/\s+/g, '+') + ']').split(/\s+/)) {
      if (!tok) continue;
      let m;
      if (tok === '|') { if (Math.abs(s / bar - Math.round(s / bar)) > 1e-6) throw Error(`${where}: bar line at step ${s} (bar ${(s / bar).toFixed(2)})`); continue; }
      if ((m = /^l([\d.]+)$/.exec(tok))) { len = +m[1]; continue; }
      if ((m = /^v(\d+)$/.exec(tok))) { base = +m[1] / 100; continue; }
      m = /^(~?)(\[[^\]]+\]|[a-g][#b]?-?\d|\.|-)(?::([\d.]+)(?:\/(\d+))?)?([!,]*)$/.exec(tok);
      if (!m) throw Error(`${where}: cannot read "${tok}"`);
      const d = m[3] ? +m[3] / (m[4] ? +m[4] : 1) : len;
      if (m[2] === '-') { if (out.length) out[out.length - 1].d += d; } else if (m[2] !== '.') {
        const ms = m[2][0] === '[' ? m[2].slice(1, -1).split('+').map(midi) : [midi(m[2])];
        out.push({ s, d, m: ms, vel: base * (m[5].includes('!') ? 1.25 : m[5].includes(',') ? 0.6 : 1), slide: !!m[1] });
      }
      s += d;
    }
    return { ev: out, len: Math.round(s * 1000) / 1000 };
  }

  // "x..o|X..." → hits. X accent, x hit, o soft, - very soft.
  function grid(str) {
    const VEL = { X: 1.25, x: 1, o: 0.6, '-': 0.35 }, ev = [], c = str.replace(/[\s|]/g, '');
    [...c].forEach((k, s) => { if (VEL[k]) ev.push({ s, d: 1, m: [60], vel: VEL[k] }); else if (k !== '.') throw Error('drum grid: ' + k); });
    return { ev, len: c.length };
  }

  // A song becomes one sorted list of events, with times in sixteenth steps.
  function compile(song) {
    if (song.done) return song.done;
    const bar = song.bar || 16, ev = [], starts = [], order = song.order.trim().split(/\s+/);
    const [unit, ratio] = song.swing || [2, 0.5];
    const sw = s => { const n = Math.floor(s / unit), p = s / unit - n; return (n + (p < 0.5 ? p * 2 * ratio : ratio + (p - 0.5) * 2 * (1 - ratio))) * unit; };
    let at = 0, loop = 0;
    order.forEach((o, oi) => {
      if (o === '|:') { loop = at; return; }
      const m = /^(\w+?)([+-]\d+)?$/.exec(o), part = song.parts[m[1]], up = +(m[2] || 0);
      if (!part) throw Error(`${song.name}: no part ${o}`);
      const total = part.bars * bar;
      starts.push({ name: o, at });
      const add = (trk, parsed, pitched) => {
        if (total % parsed.len > 1e-6 || !parsed.len) throw Error(`${song.name} ${m[1]}.${trk}: ${parsed.len / bar} bars do not fit ${part.bars}`);
        const vol = (part.gain && part.gain[trk]) ?? 1, f = part.fade && part.fade[trk];
        let prev = null;
        for (let r = 0; r < total / parsed.len; r++) for (const e of parsed.ev) {
          const s = e.s + r * parsed.len, x = s / total, a = sw(at + s), b = sw(at + s + e.d), ms = pitched ? e.m.map(n => n + up) : e.m;
          ev.push({ s: a, d: b - a, trk, m: ms, vel: e.vel * vol * (f ? f[0] + (f[1] - f[0]) * x : 1), from: e.slide && prev !== null ? prev : null, x, bar: Math.floor(s / bar), part: m[1], beat: (s % bar) });
          prev = ms[ms.length - 1];
        }
      };
      for (const [trk, v] of Object.entries(part)) {
        if (typeof v === 'string') add(trk, notes(v, bar, `${song.name} ${m[1]}.${trk}`), true);
        else if (trk === 'drums') for (const [d, g] of Object.entries(v)) add(d, grid(g), false);
      }
      at += total;
    });
    ev.sort((a, b) => a.s - b.s);
    return song.done = { ev, len: at, loop, starts, tracks: [...new Set(ev.map(e => e.trk))] };
  }

  // Which song a music() request means for this era. The last boss is one song that every band can play.
  function resolve(id, level) {
    const B = BANDS[era];
    if (!B) return null;
    if (SHARED[id]) return { key: id, song: SHARED[id] };
    const S = B.songs, one = id === 'level' ? S.level[(level | 0) % S.level.length] : S[id] || (id === 'final' ? S.boss : id === 'title' || id === 'ending' ? S.garage : null);
    return one ? { key: era + id + (id === 'level' ? (level | 0) % S.level.length : ''), song: one } : null;
  }

  // ---------------------------------------------------------------- player

  // One mixer strip per track: vol → pan → (duck) → band bus, with sends to the band's room and echo.
  function makeLayer(e, song, bpm, fadeIn) {
    const rig = R, ctx = rig.ctx, t = ctx.currentTime, B = BANDS[e], nodes = [], oscs = [];
    const own = n => { nodes.push(n); rig.live++; return n; };
    const g = (v, dest) => { const n = own(ctx.createGain()); n.gain.value = v; if (dest) n.connect(dest); return n; };
    const fade = g(0, rig.musicBus);
    fade.gain.setValueAtTime(0, t);
    fade.gain.linearRampToValueAtTime(1, t + fadeIn);
    const trim = g((B.trim || 1) * (song.trim || 1), fade);
    const input = g(1);
    if (B.bus) B.bus(K, input, trim, own, oscs); else input.connect(trim);
    const [secs, tone] = B.room || [1.6, 0.4], verb = rig.room(secs, tone, input, own);
    const E = B.echo || { steps: 3, fb: 0.35, tone: 2600 }, echo = own(ctx.createDelay(2)), fb = g(E.fb), lp = own(ctx.createBiquadFilter());
    echo.delayTime.value = Math.min(1.9, E.steps * 15 / bpm);
    lp.type = 'lowpass'; lp.frequency.value = E.tone;
    echo.connect(lp); lp.connect(fb); fb.connect(echo); lp.connect(input);
    const strips = {}, ducks = [];
    for (const trk of compile(song).tracks) {
      const M = { ...(B.mix && B.mix[trk]), ...(song.mix && song.mix[trk]) };
      const pan = own(ctx.createStereoPanner()); pan.pan.value = M.pan || 0;
      const s = g(rig.solo && rig.solo !== trk ? 0 : M.vol ?? 1, pan);
      if (M.duck) { const d = g(1, input); pan.connect(d); ducks.push([d.gain, M.duck]); } else pan.connect(input);
      if (M.verb) s.connect(g(M.verb, verb));
      if (M.echo) s.connect(g(M.echo, echo));
      strips[trk] = s;
    }
    const layer = { era: e, strips, ducks, dead: false };
    // Fade out, then a silent source's onended tears the strips down (works offline too).
    layer.release = sec => {
      if (layer.dead) return;
      layer.dead = true;
      const now = ctx.currentTime;
      fade.gain.cancelScheduledValues(now);
      fade.gain.setValueAtTime(fade.gain.value, now);
      fade.gain.linearRampToValueAtTime(0, now + sec);
      const reaper = ctx.createBufferSource(), mute = ctx.createGain();
      reaper.buffer = rig.white; mute.gain.value = 0;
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
      reaper.stop(now + sec + 0.02);
    };
    return layer;
  }

  function fire(P, e, t) {
    const B = BANDS[P.layer.era], I = B.inst[e.trk], out = P.layer.strips[e.trk];
    if (!I || !out) return;
    const loose = B.loose ? rand(0, B.loose) : 0, dur = e.d * P.sd, L = P.def.levels && P.def.levels[e.part];
    const vel = e.vel * (L ? L[P.layer.era] ?? 1 : 1);   // a shared song may even out the bands, part by part
    const q = { step: P.sd, from: e.from, x: e.x, bar: e.bar, beat: e.beat, part: e.part, all: e.m, n: 0 };
    if (I.poly) I(Voice(out), t + loose, dur, e.m, vel, q);
    else e.m.forEach((m, n) => I(Voice(out), t + loose + n * (B.strum || 0), dur, m, vel, { ...q, n }));
    if (e.trk === (B.pump || 'kick')) for (const [p, depth] of P.layer.ducks) {
      p.setValueAtTime(1, t);
      p.linearRampToValueAtTime(1 - depth, t + 0.012);
      p.linearRampToValueAtTime(1, t + Math.min(0.3, P.sd * 3.4));
    }
  }

  // Schedule every event that starts before `until`.
  function pump(until) {
    const P = R && R.player;
    if (!P || paused) return;
    const now = R.ctx.currentTime, C = P.song;
    while (!P.done) {
      if (P.i >= C.ev.length) {
        if (P.def.once) { P.done = true; break; }
        P.i = C.ev.findIndex(e => e.s >= C.loop); P.t0 += (C.len - C.loop) * P.sd;
      }
      const e = C.ev[P.i], t = P.t0 + e.s * P.sd;
      if (t >= until) break;
      P.i++;
      if (t > now - 0.05) fire(P, e, Math.max(t, now)); // after a throttled tab wakes up, missed notes are skipped
    }
    if (P.done) stopTimer();
  }

  function tick() {
    if (!R || !R.player) return stopTimer();
    pump(R.ctx.currentTime + (typeof document !== 'undefined' && document.hidden ? 1.3 : 0.14));
  }
  function startTimer() { if (!timer && R && !R.manual) timer = setInterval(tick, 30); }
  function stopTimer() { if (timer) clearInterval(timer); timer = null; }

  // Where the song is now, in steps, on the beat before.
  const place = P => { const C = P.song; let s = (R.ctx.currentTime - P.t0) / P.sd; if (!P.def.once) while (s < 0 && C.loop < C.len) s += C.len - C.loop; return Math.max(0, Math.floor(s / 4) * 4); };
  function seat(P, s, fadeIn, wait) {
    P.i = P.song.ev.findIndex(e => e.s >= s - 1e-6);
    if (P.i < 0) P.i = P.song.ev.length;
    P.t0 = R.ctx.currentTime + wait - s * P.sd;
    P.layer = makeLayer(era, P.def, P.def.bpm, fadeIn);
  }

  let ticket = 0;
  function playSong() {
    const my = ++ticket;
    if (want && !ready(era)) { load(era).then(() => { if (my === ticket && R) begin(); }); return; } // the old song plays on until the instruments are here
    begin();
  }
  function begin() {
    const req = want ? resolve(want.id, want.level) : null, key = req ? req.key + '@' + era : null;
    if (key === R.songKey) return;
    const old = R.player, same = old && req && old.key === req.key && !paused;
    R.songKey = key;
    const at = same ? place(old) : 0, late = same ? Math.max(0, old.t0 + (at + 4) * old.sd - R.ctx.currentTime) : 0;
    if (old) old.layer.release(same ? late + 0.05 : req ? 0.35 : 0.3);
    R.player = null;
    stopTimer();
    if (!req) return;
    const P = { def: req.song, song: compile(req.song), key: req.key, sd: 15 / req.song.bpm, done: false };
    if (same) seat(P, (at + 4) % P.song.len, 0.03, late); else seat(P, 0, 0.06, old ? 0.2 : 0.05); // same song, new band: change over on the next beat
    R.player = P;
    if (!paused) { startTimer(); tick(); }
  }

  // ---------------------------------------------------------------- sound effects

  // meta: { gap: least seconds between two, low: dropped first when busy, big: may use the last voices, jit: pitch jitter, duck: how far the music dips }
  function playSfx(name, opt) {
    const s = META[name], F = FXSET[era], f = F && (F[name] || F.other);
    if (!s || !f || sfxVol <= 0) return;
    const ctx = R.ctx, now = ctx.currentTime;
    if (now - (R.lastSfx[name] ?? -9) < s.gap) return;
    if (R.voices >= (s.big ? 30 : s.low ? 16 : 24)) return;
    R.lastSfx[name] = now;
    R.voices++;
    const sends = [];
    const v = Voice(null, () => { R.voices--; for (const n of sends) { n.disconnect(); R.live--; } });
    v.out = v.gain(Math.max(0, Math.min(3, (opt && opt.vol !== undefined ? opt.vol : 1) * (F.trim || 1))), R.sfxOut);
    const send = (amt, dest) => { const n = ctx.createGain(); n.gain.value = amt; n.connect(dest); v.out.connect(n); sends.push(n); R.live++; };
    const pitch = ((opt && opt.pitch) || 1) * (1 + rand(-s.jit, s.jit));
    f(v, now + 0.005, { p: pitch, name, echo: a => send(a, R.sfxEcho.input), verb: a => send(a, R.sfxVerb) });
    v.close();
    if (s.duck) duck(s.duck);
  }

  function duck(depth) {
    if (!R) return;
    const p = R.duckGain.gain, t = R.ctx.currentTime;
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
    p.linearRampToValueAtTime(typeof depth === 'number' ? depth : 0.4, t + 0.03);
    p.setTargetAtTime(1, t + 0.25, 0.2);
  }

  // ---------------------------------------------------------------- waking up

  // Browsers hold sound back until a tap, and a phone call ("interrupted" on iOS) or a locked screen stops it again.
  let waking = false;
  function wakeUp() {
    const ctx = R && R.ctx;
    if (!ctx || R.manual || ctx.state === 'running' || ctx.state === 'closed') return;
    waking = true;
    const done = () => { waking = false; };
    ctx.resume().then(done, done);
    const s = ctx.createBufferSource();      // older iOS only opens up for a sound started inside the tap
    s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(0);
  }
  function listen() {
    for (const n of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) addEventListener(n, wakeUp, true);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) wakeUp(); });
  }

  // Volume sliders: below the setting the game starts with, the loudness follows the square, so that the steps sound even.
  const taper = (x, start) => { x = Math.max(0, Math.min(1, +x || 0)); return x < start ? x * x / start : x; };

  // ---------------------------------------------------------------- public API

  function attach(ctx, manual) {
    R = buildRig(ctx);
    R.manual = manual;
    if (want) playSong();
    if (FXSET[era] && FXSET[era].banks) FXSET[era].banks.forEach(loadBank);
  }

  return {
    K, bank,
    band(n, def) { BANDS[n] = def; },
    final(song, id = 'final') { SHARED[id] = song; }, // songs every band can play: the last boss, the ending
    fx(n, set) { FXSET[n] = set; },
    fxMeta(m) { Object.assign(META, m); },
    preload(n) { if (R) { load(n); if (FXSET[n] && FXSET[n].banks) FXSET[n].banks.forEach(loadBank); } },
    init() {
      try {
        if (!R) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          attach(new AC({ latencyHint: 'interactive' }), false);
          listen();
        }
        wakeUp();
      } catch (e) {
        R = null;
      }
    },
    get era() { return era; },
    set era(v) {
      v = Math.max(0, Math.min(8, v | 0));
      if (v === era) return;
      era = v;
      if (!R) return;
      if (FXSET[era] && FXSET[era].banks) FXSET[era].banks.forEach(loadBank);
      playSong();
    },
    music(id, level) {
      want = id ? { id, level } : null;
      if (R) playSong();
    },
    sfx(name, opt) {
      if (!R || (R.ctx.state !== 'running' && !R.manual && !waking)) return; // the sound of the very first tap waits for the context
      playSfx(name, opt);
    },
    setVolume(music01, sfx01) {
      if (music01 !== undefined) musicVol = taper(music01, 0.6);
      if (sfx01 !== undefined) sfxVol = taper(sfx01, 0.7);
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
      const P = R && R.player;
      if (on) {
        if (P) { P.held = place(P); P.layer.release(0.08); stopTimer(); }
        paused = true;
      } else {
        paused = false;
        if (P && !P.done) { P.layer.release(0.02); seat(P, P.held || 0, 0.08, 0.05); startTimer(); tick(); }
      }
    },

    // Hooks for the tools: drive the engine on an OfflineAudioContext, without timers.
    _test: {
      attach(ctx, solo) {
        stopTimer();
        want = null; paused = false;
        R = buildRig(ctx);
        R.manual = true;
        R.solo = solo || null;
      },
      pump, load, loadBank, compile, midi,
      stats: () => ({ live: R.live, voices: R.voices, timer: !!timer }),
      bands: BANDS, banks: BANKS, meta: META, fxsets: FXSET,
      get final() { return SHARED.final; }, shared: SHARED,
    },
  };
})();
