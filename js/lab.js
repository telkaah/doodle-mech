// Era test lab: try any mix of eras on a live game without owning them. Uses its own throwaway save, so progress is never touched.
const Lab = {};
{
  const $ = q => document.querySelector(q), CH = Object.keys(CHANNELS), snd = typeof Sound === 'undefined' ? null : Sound;
  let L = null, want = null, warm = null, warmK = 1, restart = false, li = 0, scene = 'waves', view = 'one', pilot = true, speed = 1, acc = 0, time = 0, exit = null, strips = [], sup = '';
  const same = () => CH.every(c => want[c] === want[CH[0]]) ? want[CH[0]] : -1;

  Lab.open = (show, back) => {
    exit = back; L = freshSave(); for (const i in ITEMS) L.lv[i] = Math.min(3, capOf(i)); L.main = 'gatling'; L.side = ['missiles', 'shieldmis']; L.bot = ['buzz', 'patch']; L.opt.diff = 1; Unlock.all(L);
    want = { ...show }; L.show = { ...show }; L.era = { ...show }; Game.god = true; Game.G = null; speed = 1; view = 'one'; restart = true; song = Game.tune = ''; build(); panel();
    $('#title').hidden = $('#menu').hidden = true; $('#play').hidden = false; $('#play').classList.add('lab-on'); $('#lab').hidden = false;
  };
  Lab.close = () => { Game.god = false; Game.tune = ''; Game.G = null; warm = null; if (snd) snd.pause(false); $('#play').classList.remove('lab-on'); $('#lab').hidden = true; exit(); };

  // Pictures for the new look are made a few at a time while the old look keeps running, then swapped in.
  function build() {
    const list = view === 'split' ? ERA_NAMES.map((_, n) => n).map(n => Object.fromEntries(CH.map(c => [c, n]))) : [want];
    warm = (function* () { for (let i = 0; i < list.length; i++) for (const k of View.warm(li, { ...L, show: list[i] })) yield (i + k) / list.length; })(); warmK = 0;
  }
  function apply() {
    warm = null; L.show = { ...want }; L.era = { ...want }; strips = ERA_NAMES.map((_, n) => n).map(n => { const e = Object.fromEntries(CH.map(c => [c, n])); return { ...L, show: e, era: e, opt: { ...L.opt, shake: false } }; });
    if (snd) snd.era = LINE[want.sound]; $('#lab').dataset.skin = LINE[want.menu]; $('#play').dataset.skin = LINE[want.hud];
    if (restart || !Game.G) { restart = false; begin(); } status();
  }
  function begin() { Game.start(li, L, { boss: scene === 'boss' }); if (sup) Game.G.supers[sup] = 2; acc = 0; if (snd && !song) snd.music('level', li); }
  const status = () => { const s = $('#lab-status'); if (!s) return; s.textContent = warm ? `Drawing the new look: ${Math.round(warmK * 100)}%` : view === 'split' ? 'Left to right: ' + ERA_NAMES.join(', ') + '.' : same() >= 0 ? `Everything in ${ERA_NAMES[same()]}.` : 'Mixed eras.'; };

  const chips = (key, list, on) => `<div class="chips">${list.map(([v, n]) => `<button class="chip" data-k="${key}" data-v="${v}" aria-pressed="${String(v) === String(on)}">${n}</button>`).join('')}</div>`;
  const pick = (id, label, list, on) => `<div class="field"><label for="${id}">${label}</label><select id="${id}">${list.map(([v, n]) => `<option value="${v}" ${String(v) === String(on) ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
  const SONGS_ = [['garage', 'Hangar'], ['level0', 'Level, first song'], ['level1', 'Level, second song'], ['boss', 'Boss'], ['final', 'Last boss'], ['clear', 'Level clear'], ['dead', 'Shot down']];
  const FX_ = { shoot: 'Shot', hit: 'Hit', graze: 'Near miss', dash: 'Dash', perfect: 'Perfect dash', bolt: 'Bolt', pixel: 'Pixel', laser: 'Laser', missile: 'Missile', zap: 'Electricity', punch: 'Punch', block: 'Shield block', boom0: 'Small explosion', boom1: 'Large explosion', boom2: 'Boss explosion', bomb: 'Bomb', hurt: 'You are hit', shieldbreak: 'Shield breaks', super: 'Super weapon', beam: 'Beam', warn: 'Boss warning', phase: 'Boss changes phase', charge: 'Boss charges', servo: 'Boss moves', slam: 'Boss slams', roar: 'Boss roars', swing: 'Boss swings', glitch: 'Glitch', click: 'Button', buy: 'Buy', deny: 'Cannot buy', upgrade: 'New era', clear: 'Clear stamp' };
  let song = '', fxName = '';
  const tune = () => { if (snd) { const m = /^level(\d)$/.exec(song); if (m) snd.music('level', +m[1]); else snd.music(song || (scene === 'boss' && Game.G && Game.G.boss ? 'boss' : 'level'), li); } };
  const moves = () => { const R = RIGS[BOSSES[LEVELS[li].boss].model]; return R ? Object.keys(R.moves) : []; };
  function panel() {
    const el = $('#lab'), top = el.scrollTop, eras = ERA_NAMES.map((n, i) => [i, n]), foc = document.activeElement && el.contains(document.activeElement) ? document.activeElement : null, key = foc && (foc.id ? '#' + foc.id : `[data-k="${foc.dataset.k}"][data-v="${foc.dataset.v}"]`);
    el.dataset.skin = LINE[L.show.menu];
    el.innerHTML = `<div class="lab-head"><h2>Test lab</h2><button class="btn" id="lab-back">Back</button></div><p id="lab-status" role="status"></p>
      <h3>Whole game</h3>${chips('all', eras, view === 'split' ? -1 : same())}
      <h3>Show</h3>${chips('view', [['one', 'Live game'], ['split', 'All eras side by side'], ['lineup', 'Line-up'], ['title', 'Title art']], view)}
      <h3>Scene</h3>${chips('scene', [['waves', 'Waves'], ['boss', 'Boss']], scene)}${scene === 'boss' ? `<button class="btn" id="lab-phase">Next boss phase</button><h3>Boss moves</h3><div class="chips" id="lab-moves">${moves().map(m => `<button class="chip" data-move="${m}">${m.replace(/_/g, ' ')}</button>`).join('')}</div>` : ''}
      ${pick('lab-level', 'Level', LEVELS.map((l, i) => [i, `${i + 1}. ${THEMES[i].name}`]), li)}
      <h3>One piece at a time</h3>${CH.map(c => `<div class="lab-row"><span>${CHANNELS[c].name}</span>${chips('ch:' + c, eras.map(([i, n]) => [i, ['Sk', 'V', '8', '16', '32', '3D', 'HD', 'OW', 'Ink'][i]]), view === 'split' ? -1 : want[c]).replace(/aria-pressed/g, () => 'aria-pressed')}</div>`).join('')}
      <h3>Pilot</h3>${chips('pilot', [[1, 'Autopilot'], [0, 'I fly']], +pilot)}${chips('speed', [[0, 'Freeze'], [.25, 'Slow'], [1, 'Normal']], speed)}
      ${pick('lab-main', 'Main gun', Object.entries(ITEMS).filter(([, i]) => i.kind === 'main').map(([k, i]) => [k, i.name]), L.main)}${pick('lab-sup', 'Super weapon', [['', 'None'], ...Object.entries(SUPERS).map(([k, s]) => [k, s.name])], sup)}
      <h3>Listen</h3>${pick('lab-song', 'Music', [['', 'Follows the game'], ...SONGS_], song)}${pick('lab-fx', 'Sound effect', [['', 'Pick one'], ...Object.keys(FX_).map(k => [k, FX_[k]])], fxName)}<button class="btn" id="lab-play">Play effect</button>
      <p>You take no damage here. Your save is not touched.</p>`;
    el.querySelectorAll('[data-k^="ch:"]').forEach(b => { b.setAttribute('aria-label', CHANNELS[b.dataset.k.slice(3)].name + ' ' + ERA_NAMES[b.dataset.v]); });
    el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => set(b.dataset.k, b.dataset.v)); $('#lab-back').onclick = Lab.close;
    $('#lab-level').onchange = e => { li = +e.target.value; restart = true; build(); panel(); }; $('#lab-main').onchange = e => { L.main = e.target.value; restart = true; apply(); }; $('#lab-sup').onchange = e => { sup = e.target.value; if (Game.G) Game.G.supers = sup ? { [sup]: 2 } : {}; };
    el.querySelectorAll('[data-move]').forEach(b => b.onclick = () => { const B = Game.G && Game.G.boss; if (B) for (const e of B.list) if (e.alive) RIG.start(e, b.dataset.move, { side: Math.random() < .5 ? 1 : -1, hold: Math.min(1.2, (RIGS[e.model].moves[b.dataset.move].hold || 0)) }); });
    $('#lab-song').onchange = e => { song = Game.tune = e.target.value; if (snd) { snd.init(); snd.music(null); } tune(); }; const fx = () => { if (snd && fxName) { snd.init(); snd.sfx(fxName); } }; $('#lab-fx').onchange = e => { fxName = e.target.value; fx(); }; $('#lab-play').onclick = fx;
    const ph = $('#lab-phase'); if (ph) ph.onclick = () => { const b = Game.G && Game.G.boss; if (b) for (const e of b.list) if (e.alive && !(e.inv > 0)) e.hp = Math.min(e.hp, e.max * (1 - (e.phase + 1) / e.B.phases.length) + 1); };
    el.scrollTop = top; if (key) { const f = el.querySelector(key); if (f) f.focus({ preventScroll: true }); } status();
  }
  function set(k, v) {
    if (snd) { snd.init(); snd.sfx('click'); }
    if (k === 'all') { want = Object.fromEntries(CH.map(c => [c, +v])); if (view === 'split') view = 'one'; build(); }
    else if (k.startsWith('ch:')) { want = { ...want, [k.slice(3)]: +v }; if (view === 'split') view = 'one'; build(); }
    else if (k === 'view') { view = v; build(); } else if (k === 'scene') { scene = v; restart = true; build(); } else if (k === 'pilot') pilot = v === '1'; else if (k === 'speed') speed = +v;
    panel();
  }

  // A simple dodging pilot: looks a third of a second ahead in nine directions and takes the calmest.
  let steer = { ax: 0, ay: 0 }, think = 0;
  function fly(G) {
    if (++think % 3) return { ...steer, focus: false, bomb: false }; const p = G.p; let tx = 240 + Math.sin(G.t * .5) * 170, ty = 590; const f = G.foes.find(e => e.y > 0 && e.y < 420 && e.delay <= 0); if (f && view !== 'split') tx = f.x; const it = G.items.find(i => i.kind === 'super'); if (it) { tx = it.x; ty = it.y; }
    let bs = 1e9; for (let a = 0; a < 9; a++) { const ax = a < 8 ? Math.cos(a * TAU / 8) : 0, ay = a < 8 ? Math.sin(a * TAU / 8) : 0; let s = 0; for (const T of [.08, .2, .35]) { const x = clamp(p.x + ax * 260 * T, 18, 462), y = clamp(p.y + ay * 260 * T, 40, 682); for (const b of G.bullets) { const d = Math.hypot(b.x + b.vx * T - x, b.y + b.vy * T - y) - b.r; if (d < 14) s += (14 - d) * 20; } } s += Math.hypot(p.x + ax * 40 - tx, p.y + ay * 40 - ty) * .1; if (s < bs) { bs = s; steer = { ax, ay }; } } return { ...steer, focus: false, bomb: false };
  }

  Lab.fly = fly;
  Lab.frame = (g, res, dt, input) => {
    if (warm) { const t0 = performance.now(); let r; do { r = warm.next(); if (!r.done) warmK = r.value; } while (!r.done && performance.now() - t0 < (Game.G ? 14 : 30)); if (r.done) apply(); else status(); }
    const G = Game.G, manual = input(); g.setTransform(res, 0, 0, res, 0, 0);
    if (!G) { g.fillStyle = '#12101c'; g.fillRect(0, 0, W, H); const u = Era(want.hud).hud; u.text(g, 'Setting up the lab', 240, 330, 16, 'center', '#ffffff'); u.bar(g, 120, 360, 240, 10, warmK, '#ffc83d'); return; }
    time += dt * speed;
    if (view === 'title') { Era(L.show.menu).title(g, W, H, time); return; } if (view === 'lineup') { lineup(g); return; }
    acc += dt * speed; let n = 0; while (acc >= 1 / 60 && n++ < 4) { Game.step(pilot ? fly(G) : manual); acc -= 1 / 60; } if (n >= 4) acc = 0; G.eraOverride = null; if (G.supChanged) G.supChanged = false;
    if (G.state === 'clear' && G.stateT > 2) { begin(); return; }
    if (view !== 'split' || (warm && warmK < 1)) { View.draw(g, L, time); if (!warm) View.later(4); return; }
    const w = W / strips.length, q0 = GL3.quality; GL3.quality = Math.min(q0, .5); strips.forEach((s, i) => { g.save(); g.beginPath(); g.rect(i * w, 0, w, H); g.clip(); View.draw(g, s, time); g.restore(); }); GL3.quality = q0;
    strips.forEach((s, i) => { if (i) { g.fillStyle = '#ffffff'; g.fillRect(i * w - 1, 0, 2, H); } Era(i).hud.text(g, ERA_NAMES[i], i * w + w / 2, 62, 10, 'center', '#ffffff'); });
  };
  // Everyone in one picture.
  function lineup(g) {
    const s = L.show, m = Era(s.mech), e = Era(s.enemies), b = Era(s.bullets), f = Era(s.effects), u = Era(s.hud).hud, t = time, put = (p, n, x, y, k = 1) => { const q = MODELS[n].box; drawSprite(g, p.sprite(n), x - (q[0] + q[2]) / 2 * k, y - (q[1] + q[3]) / 2 * k, { t, scale: k }); };
    drawWorld(g, Era(s.world), li, t * 30, 0, t); Era(s.world).weather(g, li, t); put(e, BOSSES[LEVELS[li].boss].model, 240, 145, .95);
    // this level's own enemies, small ones first, with the names of their models
    const all = [...new Set(LEVELS[li].waves.split('|').map(w => w.split(' ')).filter(w => w[0] !== 'pod').map(w => w[0] === 'mini' ? w[1] : w[0]))].sort((a, b) => a.startsWith('mini_') - b.startsWith('mini_')), per = all.length > 6 ? 6 : all.length, gap = 456 / per;
    all.forEach((q, i) => { const [k, era] = q.split('~'), n = FOES[k] && FOES[k].model || (k === 'snake' ? 'snakehead' : k), P = era ? Pack(+era) : e, box = MODELS[n].box, rows = Math.ceil(all.length / per), x = 12 + gap * (i % per + .5), y = rows > 1 ? 300 + Math.floor(i / per) * 68 : 370, big = Math.max(box[2] - box[0], box[3] - box[1]); put(P, n, x, y, Math.min(1, (rows > 1 ? 52 : 78) / big)); const word = k.replace('mini_', '').replace('snakehead', 'snake'); u.text(g, word[0].toUpperCase() + word.slice(1), x, y + (rows > 1 ? 32 : 52), rows > 1 ? 9 : 11, 'center', '#ffffff'); });
    u.text(g, BOSSES[LEVELS[li].boss].name, 240, 262, 14, 'center', '#ffc83d');
    const c = Object.values(BULLET_COLORS); Object.keys(BULLET_TYPES).forEach((k, i) => drawSprite(g, b.bullet(k, c[i]), 50 + i * 76, 500, { t })); ['shot_missile', 'shot_shieldmis', 'shot_saw', 'shot_fist', 'shot_ball'].forEach((n, i) => put(b, n, 400 + (i % 2) * 44, 545 + i * 26));
    const o = f.boom(1), d = o.frames.length / o.fps; drawSprite(g, o, 70, 585, { frame: Math.min(o.frames.length - 1, Math.floor(t % (d + .3) * o.fps)) });
    for (const [x, y] of MODELS.mech.thrusters) m.flame(g, 240 + x * 1.4, 600 + y * 1.4, 20, t + x); put(m, 'mech', 240, 600, 1.4); ['buzz', 'patch', 'magnus', 'bulwark', 'zapper', 'dozer'].forEach((n, i) => put(m, 'bot_' + n, i % 2 ? 330 : 150, 550 + Math.floor(i / 2) * 42));
    for (let i = 0; i < 5; i++) u.pip(g, 18 + i * 20, 702, 17, 'hull', i < 4); u.bar(g, 130, 699, 120, 7, .7, '#58d8ff'); u.text(g, '1,240', 452, 702, 15, 'right', '#ffc83d'); u.pip(g, 466, 702, 16, 'bolt', true);
  }
}
