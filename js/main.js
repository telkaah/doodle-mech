// Boot, loop, input, saving.
{
  const $ = q => document.querySelector(q), KEY = 'doodle-mech-save';
  let S = freshSave(), mode = 'title', last = 0, acc = 0, slowFrames = 0, res = 2, warming = null, time = 0, db = null, dbDoc = null, dbTimer = 0, over = false;
  const cv = $('#cv'), g = cv.getContext('2d'), snd = typeof Sound === 'undefined' ? null : Sound;
  const sfx = n => snd && snd.sfx(n);

  // ---------- saving: this browser first, then the player's private cloud row when signed in ----------
  const adopt = d => { const f = freshSave(); S = { ...f, ...d, era: { ...f.era, ...d.era }, show: { ...f.show, ...d.show }, opt: { ...f.opt, ...d.opt } }; Menu.save(S); };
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
  const look = () => { if (snd) snd.era = S.show.sound; };
  const volume = () => snd && snd.setVolume(S.opt.music, S.opt.sfx);
  const wake = () => { if (snd) { snd.init(); look(); volume(); } };
  const music = (id, l) => snd && snd.music(id, l);
  const garage = t => { mode = 'garage'; Game.G = null; Menu.close(); music('garage'); Menu.garage(t); };
  const LOAD = ['Sharpening pencils', 'Blowing on the cartridge', 'Loading sprites into VRAM', 'Spinning up the disc', 'Unpacking the paint', 'Welding polygons', 'Compiling shaders', 'Shaking the ink bottle'];
  const fly = li => {
    wake(); const go = () => { Menu.close(); mode = 'load'; over = false; $('#title').hidden = true; $('#menu').hidden = true; $('#play').hidden = false; $('#play').dataset.skin = S.show.hud; warming = { it: View.warm(li, S), li, k: 0 }; music('level', li); };
    if (!S.seen.help) { S.seen.help = 1; store(); Menu.help(go); } else go();
  };
  const pause = () => { if (mode !== 'play' || over) return; mode = 'pause'; if (snd) snd.pause(true); Menu.pause(); };
  const resume = () => { Menu.close(); mode = 'play'; last = 0; mouse = null; if (snd) snd.pause(false); };
  function openLab() { const from = mode; mode = 'lab'; Menu.close(); mouse = null; drag = null; if (location.hash !== '#lab') history.replaceState(null, '', '#lab'); Lab.open(S.show, () => { history.replaceState(null, '', location.pathname + location.search); look(); $('#play').hidden = true; if (from === 'garage') garage('era'); else { mode = 'title'; music('title'); Menu.title(); } }); }
  function endLevel() {
    over = true; const G = Game.G, win = G.state === 'clear', bolts = Math.round(win ? G.bolts + G.bonus : G.bolts * G.st.keep); let newRank = false; S.bolts += bolts; S.pixels += G.pixels;
    if (win) { S.cleared = Math.max(S.cleared, G.li + 1); const k = G.li + ':' + G.rank, b = S.best[k]; S.best[k] = { bolts: Math.max(bolts, b ? b.bolts : 0), flawless: !!(G.flawless || (b && b.flawless)) }; if (G.li === 9 && S.maxRank < 3 && S.rank === S.maxRank) { S.maxRank++; newRank = true; } }
    store(); mode = 'result'; Menu.result(G, { win, bolts, newRank });
  }
  Menu.hook(S, { go: () => { wake(); garage(S.pixels && !S.era.mech ? 'era' : 'missions'); }, fly, sfx: n => { wake(); sfx(n); }, saved: store, look, volume, resume, quit: () => { if (snd) snd.pause(false); const G = Game.G; S.bolts += Math.round(G.bolts * G.st.keep); S.pixels += G.pixels; store(); garage('main'); }, toGarage: garage, lab: () => { wake(); openLab(); }, erase: () => { const o = S.opt; adopt({ opt: o }); store(); look(); mode = 'title'; Menu.title(); } });

  // ---------- input ----------
  const keys = {}, MAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ShiftLeft: 'f', ShiftRight: 'f', KeyZ: 'z' };
  let bomb = false, mouse = null, drag = null;
  addEventListener('keydown', e => {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'pause' && e.code === 'KeyP') resume(); else if (Menu.isOpen() && (mode === 'garage' || mode === 'title')) Menu.close(); return; }
    if (mode !== 'play' && (mode !== 'lab' || e.target.closest('#lab'))) return; if (MAP[e.code]) { keys[MAP[e.code]] = true; if (MAP[e.code] !== 'f') mouse = null; e.preventDefault(); } if ((e.code === 'Space' || e.code === 'KeyX') && !e.repeat) { bomb = true; } if (e.code === 'Space') e.preventDefault();
  });
  addEventListener('keyup', e => { if (MAP[e.code]) keys[MAP[e.code]] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); if (mode === 'lab' && snd) snd.pause(document.hidden); });
  const toGame = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; }, play = $('#play');
  play.addEventListener('pointerdown', e => { if ((mode !== 'play' && (mode !== 'lab' || !Game.G)) || e.target.closest('button,#lab')) return; if (e.pointerType === 'mouse') { if (e.button === 2) bomb = true; return; } if (drag) return; const [x, y] = toGame(e), p = Game.G.p; drag = { id: e.pointerId, ox: p.x - x, oy: p.y - y, x: p.x, y: p.y }; });
  play.addEventListener('pointermove', e => { if ((mode !== 'play' && mode !== 'lab') || (mode === 'lab' && !drag && e.target.closest('#lab'))) return; const [x, y] = toGame(e); if (e.pointerType === 'mouse') { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 0) mouse = [x, y - 10]; } else if (drag && drag.id === e.pointerId) { drag.x = x + drag.ox; drag.y = y + drag.oy; const cx = clamp(drag.x, 18, W - 18), cy = clamp(drag.y, 40, H - 38); drag.ox += cx - drag.x; drag.oy += cy - drag.y; drag.x = cx; drag.y = cy; } });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (drag && drag.id === e.pointerId) drag = null; }); play.addEventListener('contextmenu', e => e.preventDefault());
  $('#b-bomb').addEventListener('pointerdown', e => { e.preventDefault(); bomb = true; }); $('#b-pause').onclick = pause; if (matchMedia('(pointer:coarse)').matches) $('#b-bomb').hidden = false;
  const input = () => { const p = drag ? [drag.x, drag.y] : mouse, i = { ax: (keys.r ? 1 : 0) - (keys.l ? 1 : 0), ay: (keys.d ? 1 : 0) - (keys.u ? 1 : 0), tx: p ? clamp(p[0], 18, W - 18) : null, ty: p ? clamp(p[1], 40, H - 38) : null, focus: !!keys.f, bomb }; bomb = false; return i; };

  // ---------- loop ----------
  const setRes = r => { res = r; cv.width = W * r; cv.height = H * r; }; setRes(2);
  const usesGL = () => ['mech', 'enemies', 'world'].some(c => S.show[c] >= 5) && GL3.ok();
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, last ? (now - last) / 1000 : 0); last = now; time += dt;
    if (mode === 'title') { Menu.drawTitle(time); return; }
    if (mode === 'lab') { Lab.frame(g, res, dt, input); return; }
    if (mode === 'load') {
      const t0 = performance.now(); let r; do { r = warming.it.next(); if (!r.done) warming.k = r.value; } while (!r.done && performance.now() - t0 < 24); const u = Era(S.show.hud).hud; g.setTransform(res, 0, 0, res, 0, 0); g.fillStyle = '#12101c'; g.fillRect(0, 0, W, H); u.text(g, LOAD[S.show.world], 240, 330, 16, 'center', '#ffffff'); u.bar(g, 120, 360, 240, 10, warming.k, '#ffc83d');
      if (r.done) { Game.start(warming.li, S); Menu.sides(Game.G); mode = 'play'; acc = 0; mouse = null; drag = null; } return;
    }
    if (mode !== 'play' && mode !== 'result') return; const G = Game.G; if (!G) return;
    if (mode === 'play' || over) { acc += dt * (G.state === 'dead' ? .45 : 1); let n = 0; while (acc >= 1 / 60 && n++ < 4) { Game.step(mode === 'play' ? input() : { ax: 0, ay: 0, fire: false }); acc -= 1 / 60; } if (n >= 4) acc = 0; }
    if (G.supChanged) { G.supChanged = false; Menu.sides(G); }
    const t0 = performance.now(); g.setTransform(res, 0, 0, res, 0, 0); View.draw(g, S, time); const cost = performance.now() - t0;
    if (dt > .03 || cost > 20) { if (++slowFrames > 60) { slowFrames = 0; if (usesGL() && GL3.quality > .5) GL3.quality = GL3.quality > .8 ? .7 : .5; else if (res > 1) setRes(1); } } else slowFrames = Math.max(0, slowFrames - .5);
    if (!over && ((G.state === 'clear' && G.stateT > 1.6) || (G.state === 'dead' && G.stateT > 1.5))) endLevel();
  }
  look(); Menu.title(); requestAnimationFrame(frame); if (location.hash === '#lab') openLab(); addEventListener('hashchange', () => { if (location.hash === '#lab' && (mode === 'title' || mode === 'garage')) openLab(); });
  window.DM = { get S() { return S; }, set S(v) { adopt(v); }, get mode() { return mode; }, fly, garage, frame, store }; // for the test scripts
  // Era packs draw lettering into cached pictures, so nothing is painted until the fonts are in (or 2.5 s have passed).
  const fonts = ERA_NAMES.flatMap((_, i) => Era(i).fonts || []).map(f => document.fonts.load(f).catch(() => 0));
  const ready = () => { Menu.ready = true; }; Promise.all(fonts).then(ready); setTimeout(ready, 2500);
}
