// Boot, loop, input, saving.
{
  const $ = q => document.querySelector(q), KEY = 'doodle-mech-save';
  let S = freshSave(), mode = 'title', last = 0, acc = 0, slowFrames = 0, res = 2, warming = null, time = 0, db = null, dbDoc = null, dbTimer = 0, over = false;
  const cv = $('#cv'), g = cv.getContext('2d'), snd = typeof Sound === 'undefined' ? null : Sound;
  const sfx = n => snd && snd.sfx(n);

  // ---------- saving: this browser first, then the player's private cloud row when signed in ----------
  const adopt = d => { const f = freshSave(); if (d.line !== 2) { const up = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, v ? v + 1 : 0])); d = { ...d, line: 2, era: up(d.era), show: up(d.show) }; } const before = d.stage === undefined; /* a save from before things were unlocked one by one keeps everything */ /* saves from before the Vector step */ S = { ...f, ...d, era: { ...f.era, ...d.era }, show: { ...f.show, ...d.show }, opt: { ...f.opt, ...d.opt }, stat: { ...f.stat, ...(d.stat || (d.cleared || d.bolts || d.pixels ? { part: 1 } : {})) } }; if (before) Unlock.all(S); else if (d.built === undefined && (S.cleared || S.bolts || S.pixels)) S.built = 1; if (S.built && !S.cleared && Object.values(S.era).every(v => !v)) { S.built = S.stage = 0; S.seen = { ...S.seen, open: {} }; } /* nobody finishes the game without its first boss: such a save was erased and skipped the start */ Menu.save(S); };
  const store = () => { S.stamp = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } if (dbDoc) { clearTimeout(dbTimer); dbTimer = setTimeout(() => dbDoc.set({ json: JSON.stringify(S), stamp: S.stamp }).catch(() => { }), 1500); } };
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1) adopt(d); } catch { }
  (async () => {
    try {
      if (!window.claude || !claude.use) return; const [d, u] = await Promise.all([claude.use('db'), claude.use('user')]); if (!d || !u) return; const id = await u.id(); if (!id) return;
      const doc = d.doc('data/users/' + id + '/save'), snap = await doc.get(); if (snap.metadata && snap.metadata.fromCache) return; dbDoc = doc;
      if (snap.exists) { const r = snap.data(); if (r.stamp > (S.stamp || 0) && mode !== 'play') { adopt(JSON.parse(r.json)); look(); if (mode === 'title') Menu.title(); else Menu.garage(); } }
    } catch { /* no cloud here: the browser copy is enough */ }
  })();

  // ---------- modes ----------
  const look = () => { if (snd) snd.era = LINE[S.show.sound]; };
  const volume = () => snd && snd.setVolume(Build.has('music', S) ? S.opt.music : 0, Build.has('sound', S) ? S.opt.sfx : 0); // sound is a part of the game too
  const wake = () => { if (snd) { snd.init(); look(); volume(); } };
  const music = (id, l) => snd && snd.music(id, l);
  const tuneUp = () => { if (snd) for (const n of S.cleared >= 9 ? LINE : [S.era.sound, S.era.sound + 1]) if (n <= TOP) snd.preload(S.cleared >= 9 ? n : LINE[n]); }; // fetch the instruments of the next era early; the last boss needs all of them
  const garage = t => { Shop.stop(); look(); mode = 'garage'; Game.G = null; Menu.close(); music('garage'); Menu.garage(t); tuneUp(); };
  const fly = li => {
    Shop.stop(); if (!S.built) li = 0; $('#b-bomb').hidden = !(matchMedia('(pointer:coarse)').matches && Build.has('bomb', S)); $('#play').classList.toggle('bare', !Build.has('world', S)); wake(); const go = () => { Menu.close(); mode = 'load'; over = false; $('#title').hidden = true; $('#menu').hidden = true; $('#play').hidden = false; $('#play').dataset.skin = LINE[S.show.hud]; warming = { it: View.warm(li, S), li, k: 0 }; music('level', li); };
    go();
  };
  const pause = () => { if (mode !== 'play' || over || Game.G.bossDown || Game.G.state === 'clear') return; mode = 'pause'; if (snd) snd.pause(true); Menu.pause(); };
  const resume = () => { Menu.close(); mode = 'play'; last = 0; mouse = null; if (snd) snd.pause(false); };
  // opened from Settings on the title screen, nowhere else
  function openLab() { Shop.stop(); $('#play').classList.remove('bare'); mode = 'lab'; if (snd) snd.setVolume(S.opt.music, S.opt.sfx); Menu.close(); mouse = null; drag = null; Lab.open(S.show, () => { look(); volume(); $('#play').hidden = true; mode = 'title'; music('title'); Menu.title(); }); }
  // the unfinished game: no shops, no ranks, just pixels, and the boss once he is in
  function endProto() {
    over = true; const G = Game.G, win = G.state === 'clear', boss = win && G.bossDown; if (G.boss) S.seen.b0 = 1; if (!win && Build.left(S).length) G.pixels = Math.max(G.pixels, 3); S.pixels += G.pixels; Ending.count(S, G, win); S.falls = win ? 0 : (S.falls || 0) + 1;
    if (boss) { S.cleared = 1; S.bolts += G.bonus; S.pixels = Math.max(S.pixels, Build.left(S).length); } const done = Build.done(S); store(); mode = 'result'; if (done) Menu.finished(G); else Menu.protoResult(G, { win, boss, falls: S.falls });
  }
  function endLevel() {
    if (Game.G.proto) return endProto();
    over = true; const G = Game.G; if (G.boss) S.seen['b' + G.li] = 1; const win = G.state === 'clear', bolts = Math.round(win ? G.bolts + G.bonus : G.bolts * G.st.keep); let newRank = false; Ending.count(S, G, win); S.bolts += bolts; S.pixels += G.pixels;
    const grade = Game.grade(G), was = Unlock.stage(S); S.falls = win ? 0 : (S.falls || 0) + 1; let best = false;
    if (win) { S.cleared = Math.max(S.cleared, G.li + 1); const k = G.li + ':' + G.rank, b = S.best[k]; S.best[k] = { bolts: Math.max(bolts, b ? b.bolts : 0), flawless: !!(G.flawless || (b && b.flawless)), grade: b && b.grade && b.grade !== 'C' && (b.grade === 'S' || b.grade <= grade) && grade !== 'S' ? b.grade : grade, score: Math.max(G.score, (b && b.score) || 0), chain: Math.max(G.chainMax, (b && b.chain) || 0) }; best = !!(b && b.grade && b.grade !== S.best[k].grade); if (G.li === 9 && S.maxRank < 3 && S.rank === S.maxRank) { S.maxRank++; newRank = true; } }
    const free = win && Unlock.owed(S); if (!win) S.stage = Math.max(S.stage || 0, Math.min(Unlock.LAST, S.cleared + 1)); const news = free ? '' : Unlock.news(was, Unlock.stage(S));
    const show = () => { look(); mode = 'result'; Menu.result(G, { win, bolts, newRank, grade, free, news, best, falls: S.falls }); }; if (win && G.li === 9 && !S.seen.end) { S.seen.end = 1; store(); ending(show); } else { store(); show(); }
  }
  const ending = done => { wake(); tuneUp(); mode = 'ending'; Menu.close(); $('#title').hidden = true; $('#menu').hidden = true; if (snd) snd.era = LINE[0]; music('ending'); Ending.open(S, done); };
  Menu.hook(S, { ending: () => ending(() => { $('#play').hidden = true; mode = 'title'; look(); music('title'); Menu.title(); }), go: () => { wake(); if (Menu.fresh()) fly(0); else garage(Menu.wants() || !Unlock.has('levels', S) ? 'era' : 'play'); }, fly, restart: () => { if (snd) snd.pause(false); fly(Game.G.li); }, reveal: o => { wake(); mode = 'reveal'; Menu.close(); $('#menu').hidden = true; music('garage'); look(); Reveal.open(o, S, Math.min(9, S.cleared), t => t === 'fly' ? fly(Math.min(9, S.cleared)) : garage(t || 'era')); }, sfx: n => { wake(); sfx(n); }, saved: store, look, volume, resume, quit: () => { if (snd) snd.pause(false); const G = Game.G; Ending.count(S, G, true); S.bolts += Math.round(G.bolts * G.st.keep); S.pixels += G.pixels; store(); garage('arsenal'); }, toGarage: garage, home: () => { Shop.stop(); Menu.close(); $('#menu').hidden = true; mode = 'title'; music('title'); Menu.title(); }, lab: () => { wake(); openLab(); }, hear: n => { wake(); if (!snd) return; snd.era = LINE[n]; snd.music(null); snd.music('garage'); }, erase: () => { const o = S.opt; adopt({ ...freshSave(), opt: o }); store(); look(); mode = 'title'; Menu.title(); } });

  // ---------- input ----------
  const keys = {}, MAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ShiftLeft: 'f', ShiftRight: 'f' }, DASH = ['Space', 'KeyZ', 'KeyC'], BOMB = ['KeyX', 'KeyE', 'KeyB'];
  let bomb = false, dash = false, mouse = null, drag = null, off = [0, 0], device = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys';
  addEventListener('keydown', e => {
    if (mode === 'reveal') { if ((e.code === 'Space' || e.code === 'Enter') && document.activeElement && document.activeElement.closest('#redraw')) return; if (!e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) { Reveal.skip(); e.preventDefault(); } return; }
    if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else escape(); return; }
    if (layer() && e.code.startsWith('Arrow') && !/INPUT|SELECT/.test(document.activeElement.tagName)) { steer(...{ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]); e.preventDefault(); return; }
    if (mode !== 'play' && (mode !== 'lab' || e.target.closest('#lab'))) return; if (MAP[e.code]) { keys[MAP[e.code]] = true; if (MAP[e.code] !== 'f') mouse = null; e.preventDefault(); } device = 'keys'; if (BOMB.includes(e.code) && !e.repeat) bomb = true; if (DASH.includes(e.code) && !e.repeat) dash = true; if (e.code === 'Space') e.preventDefault();
  });
  addEventListener('keyup', e => { if (MAP[e.code]) keys[MAP[e.code]] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); if (snd && mode !== 'pause') snd.pause(document.hidden); });
  const toGame = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; }, play = $('#play');
  play.addEventListener('pointerdown', e => { if ((mode !== 'play' && (mode !== 'lab' || !Game.G)) || e.target.closest('button,#lab')) return; if (e.pointerType === 'mouse') { if (e.button === 2) bomb = true; else dash = true; return; } device = 'touch'; if (drag) { dash = true; return; } const [x, y] = toGame(e), p = Game.G.p; drag = { id: e.pointerId, ox: p.x - x, oy: p.y - y, x: p.x, y: p.y }; });
  play.addEventListener('pointermove', e => { if ((mode !== 'play' && mode !== 'lab') || (mode === 'lab' && !drag && e.target.closest('#lab'))) return; const [x, y] = toGame(e); if (e.pointerType === 'mouse') { const m = Math.abs(e.movementX) + Math.abs(e.movementY); if (m > 0) { const k = Math.max(0, 1 - m * .01); off = [off[0] * k, off[1] * k]; mouse = [x + off[0], y - 10 + off[1]]; device = 'mouse'; } } else if (drag && drag.id === e.pointerId) { drag.x = x + drag.ox; drag.y = y + drag.oy; const cx = clamp(drag.x, 34, W - 34), cy = clamp(drag.y, 40, H - 38); drag.ox += cx - drag.x; drag.oy += cy - drag.y; drag.x = cx; drag.y = cy; } });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (drag && drag.id === e.pointerId) drag = null; }); play.addEventListener('contextmenu', e => e.preventDefault());
  $('#b-bomb').addEventListener('pointerdown', e => { e.preventDefault(); bomb = true; }); $('#b-pause').onclick = pause; play.addEventListener('click', () => { if (mode === 'reveal') Reveal.skip(); }); if (matchMedia('(pointer:coarse)').matches) $('#b-bomb').hidden = false;
  const input = () => { const G = Game.G, mv = G && G.p.moved; if (mv) { G.p.moved = null; if (drag) { drag.ox += mv[0]; drag.oy += mv[1]; drag.x += mv[0]; drag.y += mv[1]; } else if (mouse) { off = [off[0] + mv[0], off[1] + mv[1]]; mouse = [mouse[0] + mv[0], mouse[1] + mv[1]]; } } const q = pad(); if (q.start) pause(); const p = drag ? [drag.x, drag.y] : mouse, i = { ax: (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + q.x, ay: (keys.d ? 1 : 0) - (keys.u ? 1 : 0) + q.y, dash: dash || q.dash, tx: p ? clamp(p[0], 34, W - 34) : null, ty: p ? clamp(p[1], 40, H - 38) : null, focus: !!keys.f || q.focus, bomb: bomb || q.bomb }; bomb = dash = false; return i; };

  // ---------- gamepad: stick or cross moves, A dashes, B or X bombs, a trigger focuses, Start pauses. In menus it moves the focus, A presses, B goes back. ----------
  let held = {}, rep = 0;
  function pad() {
    const P = navigator.getGamepads ? [...navigator.getGamepads()].find(q => q && q.connected) : null, o = { x: 0, y: 0 }; if (!P) return o; const b = i => !!(P.buttons[i] && P.buttons[i].pressed), once = i => { const v = b(i), r = v && !held[i]; held[i] = v; return r; }, dz = v => Math.abs(v) < .2 ? 0 : v;
    o.x = dz(P.axes[0] || 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0); o.y = dz(P.axes[1] || 0) + (b(13) ? 1 : 0) - (b(12) ? 1 : 0); if (o.x || o.y) { mouse = null; device = 'pad'; }
    o.dash = once(0); const a = once(1), c = once(2); o.bomb = a || c; o.back = a; o.start = once(9); o.focus = b(6) || b(7) || b(4) || b(5); return o;
  }
  const layer = () => mode === 'reveal' || mode === 'ending' ? $('#redraw') : Menu.isOpen() ? $('#veil') : mode === 'title' ? $('#title') : mode === 'garage' ? $('#menu') : mode === 'lab' ? $('#lab') : null;
  // move the focus to the nearest control in a direction
  function steer(dx, dy) {
    const L = layer(); if (!L) return; const l = [...L.querySelectorAll('button:not([disabled]),select,input')].filter(e => e.offsetWidth), cur = L.contains(document.activeElement) && l.includes(document.activeElement) ? document.activeElement : null; if (!cur) { const f = L.querySelector('.btn.primary') || l[0]; if (f) f.focus(); return; }
    const r = cur.getBoundingClientRect(); let best = null, m = 1e9; // measured between edges, so a big picture and small rows work together
    for (const e of l) { if (e === cur) continue; const q = e.getBoundingClientRect(), along = dx ? (dx > 0 ? q.left - r.right : r.left - q.right) : dy > 0 ? q.top - r.bottom : r.top - q.bottom; if (along < -4) continue; const gap = dx ? Math.max(0, q.top - r.bottom, r.top - q.bottom) : Math.max(0, q.left - r.right, r.left - q.right), mid = dx ? Math.abs(q.top + q.height / 2 - r.top - r.height / 2) : Math.abs(q.left + q.width / 2 - r.left - r.width / 2), d = along + gap * 2.2 + mid * .1; if (d < m) { m = d; best = e; } }
    if (best) { best.focus({ focusVisible: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
  function padMenu(dt) {
    const q = pad(), x = Math.abs(q.x) > .5 ? Math.sign(q.x) : 0, y = Math.abs(q.y) > .5 ? Math.sign(q.y) : 0; rep -= dt; if (x || y) { if (rep <= 0) { rep = .2; steer(y ? 0 : x, y); } } else rep = 0; if (q.dash && document.activeElement && document.activeElement !== document.body) document.activeElement.click(); if (q.back || q.start) escape();
  }
  const escape = () => { if (mode === 'reveal') Reveal.skip(); else if (mode === 'ending') Ending.skip(); else if (mode === 'pause') resume(); else if (Menu.isOpen() && mode !== 'result') Menu.close(); };

  // ---------- first flights: one line at a time, worded for what is in the player's hands, gone as soon as it has been done ----------
  const SAY = {
    move: { keys: 'Arrows or WASD to move', mouse: 'Move the mouse to fly', touch: 'Drag anywhere to fly', pad: 'Left stick to move' }, dash: { keys: 'Space: dash through bullets', mouse: 'Click: dash through bullets', touch: 'Tap with a second finger: dash through bullets', pad: 'A: dash through bullets' },
    bomb: { keys: 'X: a bomb clears the screen', mouse: 'Right click: a bomb clears the screen', touch: 'Bomb button: clears the screen', pad: 'B: a bomb clears the screen' }, pod: 'Gold pod: shoot it, then take one', graze: 'Near misses charge your next bomb', mod: 'Fly into one. It lasts until the level ends', pixel: 'Pick up pixels to upgrade the game', hit: 'Hit! Only the red dot on your mech can be hit'
  };
  let tip = null;
  function tips(G) {
    const T = S.seen.tips || (S.seen.tips = {}), p = G.p; if (G.intro || G.state === 'dead') { G.tip = ''; return; }
    if (!tip || tip.G !== G) tip = { G, id: null, t: 0, x: p.x, y: p.y, b: G.bombsUsed }; tip.t += 1 / 60;
    if (!T.hit && G.hits && tip.id !== 'hit') { tip.id = 'hit'; tip.t = 0; } // the first hit says what was hit, whatever else was up
    const on = k => Build.has(k, S), near = () => G.bullets.some(b => (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 14000), when = { move: () => G.t > .4, dash: () => T.move && on('dash') && G.bullets.length > 3 && near(), graze: () => T.move && on('bomb') && (T.dash || !on('dash')) && G.grazes > 0, bomb: () => T.move && on('bomb') && G.bullets.length > (G.proto ? 4 : 14) && p.bombs > 0, pod: () => G.foes.some(e => e.type === 'courier' && e.y > 0), pixel: () => G.items.some(i => i.kind === 'pixel') && !G.bossDown, mod: () => G.items.some(i => i.kind === 'mod'), hit: () => false }, done = { move: () => Math.hypot(p.x - tip.x, p.y - tip.y) > 60 && tip.t > 1.6, dash: () => p.dashT > 0, bomb: () => G.bombsUsed > tip.b || tip.t > 9, graze: () => tip.t > 4, pod: () => tip.t > 5, mod: () => tip.t > 4, pixel: () => tip.t > 4, hit: () => tip.t > 4 };
    if (tip.id) { if (done[tip.id]() || tip.t > 14) { T[tip.id] = 1; tip.id = null; tip.t = -1; } } else if (tip.t >= 0) { const id = Object.keys(when).find(k => !T[k] && when[k]()); if (id) { tip.id = id; tip.t = 0; tip.x = p.x; tip.y = p.y; tip.b = G.bombsUsed; } }
    const q = tip.id && SAY[tip.id]; G.tip = !q ? '' : typeof q === 'string' ? q : q[device];
  }

  // ---------- loop ----------
  // on wide screens the later eras spread a dim, blurred copy of the place behind the playfield
  function surround() { const el = $('#play'); el.style.removeProperty('--scene'); if (!['4', '5', '6'].includes(el.dataset.skin) || innerWidth < 1060) return; try { View.draw(g, S, time); const a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = 12; a.height = 18; b.width = 96; b.height = 144; a.getContext('2d').drawImage(cv, 0, cv.height * .12, cv.width, cv.height * .6, 0, 0, 12, 18); const q = b.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(a, 0, 0, 96, 144); el.style.setProperty('--scene', `url(${b.toDataURL('image/jpeg', .8)})`); } catch { /* the plain colour will do */ } }
  const setRes = r => { res = r; cv.width = W * r; cv.height = H * r; }; setRes(2);
  const usesGL = () => ['mech', 'enemies', 'world'].some(c => Era(S.show[c]).live) && GL3.ok();
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, last ? (now - last) / 1000 : 0); last = now; time += dt; if (mode !== 'play' && mode !== 'load' && mode !== 'lab') padMenu(dt);
    if (mode === 'title') { Menu.drawTitle(time); return; }
    if (mode === 'garage' && Shop.on()) { Shop.frame(dt); return; }
    if (mode === 'reveal') { Reveal.frame(g, res, dt, sfx); return; }
    if (mode === 'ending') { Ending.frame(g, res, dt); if (snd && mode === 'ending' && snd.era !== LINE[Ending.era()]) snd.era = LINE[Ending.era()]; return; }
    if (mode === 'lab') { Lab.frame(g, res, dt, input); return; }
    if (mode === 'load') {
      const t0 = performance.now(); let r; do { r = warming.it.next(); if (!r.done) warming.k = r.value; } while (!r.done && performance.now() - t0 < 24); const u = Era(S.show.hud).hud; g.setTransform(res, 0, 0, res, 0, 0); g.fillStyle = '#12101c'; g.fillRect(0, 0, W, H); u.text(g, S.built ? THEMES[warming.li].name : 'Version ' + Build.version(S), 240, 330, 16, 'center', '#ffffff'); u.text(g, S.built ? 'Graphics: ' + ERA_NAMES[S.show.world] : 'Unfinished', 240, 392, 12, 'center', '#b8b8c8'); u.bar(g, 120, 360, 240, 10, warming.k, '#ffc83d');
      if (r.done) { { const met = S.seen['b' + warming.li]; Game.start(warming.li, S, { intro: met ? 2 : 1 }); } Menu.sides(Game.G); surround(); mode = 'play'; acc = 0; mouse = null; drag = null; } return;
    }
    if (mode !== 'play' && mode !== 'result') return; const G = Game.G; if (!G) return; if (G.buzz) { if (navigator.vibrate && S.opt.shake) navigator.vibrate(G.buzz); G.buzz = 0; }
    if (mode === 'play' || over) { acc += dt * (G.state === 'dead' ? .45 : G.slowmo > 0 ? .35 : 1); let n = 0; while (acc >= 1 / 60 && n++ < 4) { Game.step(mode === 'play' ? input() : { ax: 0, ay: 0, fire: false }); acc -= 1 / 60; } if (n >= 4) acc = 0; }
    if (snd) { const e = LINE[G.eraOverride ?? S.show.sound]; if (snd.era !== e) snd.era = e; } // the last boss changes the sound along with the picture
    if (mode === 'play') tips(G);
    if (G.supChanged) { G.supChanged = false; Menu.sides(G); }
    const t0 = performance.now(); g.setTransform(res, 0, 0, res, 0, 0); View.draw(g, S, time); const cost = performance.now() - t0;
    if (dt > .03 || cost > 20) { if (++slowFrames > 60) { slowFrames = 0; if (usesGL() && GL3.quality > .5) GL3.quality = GL3.quality > .8 ? .7 : .5; else if (res > 1) setRes(1); } } else slowFrames = Math.max(0, slowFrames - .5);
    if (!over && ((G.state === 'clear' && G.stateT > 1.6) || (G.state === 'dead' && G.stateT > 1.5))) endLevel();
  }
  look(); Menu.title(); requestAnimationFrame(frame);
  window.DM = { get S() { return S; }, set S(v) { adopt(v); }, get mode() { return mode; }, fly, garage, frame, store, lab: openLab }; // for the test scripts
  // Era packs draw lettering into cached pictures, so nothing is painted until the fonts are in (or 2.5 s have passed).
  const fonts = ERA_NAMES.flatMap((_, i) => Era(i).fonts || []).map(f => document.fonts.load(f).catch(() => 0));
  const ready = () => { Menu.ready = true; }; Promise.all(fonts).then(ready); setTimeout(ready, 2500);
}
