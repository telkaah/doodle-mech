// The ending: the whole game once more in short scenes, from the empty page to the newest era the player owns, then their numbers and the credits.
// Plays by itself once Omega is beaten for the first time, later from the title screen. Skip jumps to the numbers.
const Ending = {};
{
  const $ = q => document.querySelector(q), SONG = 20 * 4 * 60 / 112, fmt = n => Math.floor(n).toLocaleString('en-US'); // js/sound/ending.js: 20 bars, then a quiet loop
  let R = null;
  // what is counted from flight to flight (main.js)
  Ending.count = (S, G, win) => { const s = S.stat; s.time += G.t; s.flights++; s.kills += G.kills; if (!win) s.downs++; };
  const span = t => { const m = Math.round(t / 60), h = Math.floor(m / 60); return h ? `${h} h ${m % 60} min` : `${Math.max(1, m)} min`; };
  const numbers = S => {
    const s = S.stat, best = Object.values(S.best), part = s.part ? ', since the last update' : '', rows = [['Levels cleared', `${Math.min(10, S.cleared)} of 10`]];
    const top = LEVELS.filter((_, i) => [0, 1, 2, 3].some(r => (S.best[i + ':' + r] || {}).grade === 'S')).length; if (top) rows.push(['Levels with rank S', top]);
    rows.push(['Best score', fmt(Math.max(0, ...best.map(b => b.score || 0)))], ['Longest chain', fmt(Math.max(0, ...best.map(b => b.chain || 0)))], ['Your game looks like', new Set(Object.values(S.show)).size === 1 ? ERA_NAMES[S.show.mech] : 'Mixed eras'], ['Weapons and helpers owned', `${Object.keys(ITEMS).filter(i => ITEMS[i].kind !== 'chassis' && S.lv[i]).length} of ${Object.values(ITEMS).filter(i => i.kind !== 'chassis').length}`]);
    if (s.flights) rows.push([`Time in the air${part}`, span(s.time)], [`Enemies destroyed${part}`, fmt(s.kills)], [`Times shot down${part}`, fmt(s.downs)]);
    return rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  };

  Ending.open = (S, done) => {
    const owned = Math.min(...Object.values(S.era)), look = n => Object.fromEntries(Object.keys(S.show).map(c => [c, n])), opt = { ...S.opt, diff: 1 };
    const list = [{ li: 0, era: 0, year: 'Version 0.01', name: 'An empty page', line: 'One enemy, no sound and no boss.', save: { ...freshSave(), opt } }];
    for (let n = 0; n <= owned; n++) list.push({ li: Math.min(n, 8), era: n, year: ERA_YEARS[n], name: ERA_NAMES[n], line: `Level ${n + 1}, ${BOSSES[LEVELS[n].boss].name}`, save: { ...S, rank: 0, built: 1, show: look(n), era: look(n), seen: {}, opt } });
    Game.god = Game.silent = true; Game.G = null; R = { S, done, list, born: performance.now(), i: -1, t: 0, acc: 0, clock: 0, long: SONG / list.length, warm: View.warm(list[0].li, list[0].save), k: 0, ready: false, era: 0 };
    $('#play').hidden = false; $('#play').classList.remove('bare'); $('#play').classList.add('show-off'); const e = $('#redraw'); e.hidden = false; e.className = 'redraw tour'; e.innerHTML = '<div class="cap-end"></div><button class="btn" id="end-skip">Skip</button>'; e.dataset.skin = $('#play').dataset.skin = LINE[0];
    $('#end-skip').onclick = ev => { ev.stopPropagation(); Ending.skip(); }; $('#end-skip').focus({ preventScroll: true });
  };
  // the band for now; asked for a little early, because a new band comes in on the next beat
  Ending.era = () => !R ? 0 : !R.over && R.ready && R.t > R.long - .45 ? (R.list[R.i + 1] || { era: R.S.show.sound }).era : R.era;
  Ending.close = () => { if (!R) return; const d = R.done; R = null; Game.god = Game.silent = false; Game.G = null; $('#play').classList.remove('show-off'); const e = $('#redraw'); e.hidden = true; e.className = 'redraw'; e.innerHTML = ''; d(); };
  Ending.skip = () => { if (R && !R.over && performance.now() - R.born > 500) last(); };

  const scene = n => {
    const s = R.list[n], first = n === 0; R.i = n; R.t = 0; R.acc = 0; R.era = s.era; R.ready = false; const e = $('#redraw'); e.dataset.skin = $('#play').dataset.skin = LINE[s.era];
    Game.start(s.li, s.save, { intro: 0, boss: !first }); for (let k = 0; k < 900 && (first ? k < 200 : !Game.G.boss || Game.G.boss.list.some(b => b.y < 60)); k++) Game.step(Lab.fly(Game.G));
    $('.cap-end').innerHTML = `<p class="year">${s.year}</p><h2 class="logo">${s.name}</h2><p>${s.line}</p>`; const nx = R.list[n + 1]; R.warm = nx ? View.warm(nx.li, nx.save) : null; R.ready = !nx;
  };
  // the numbers and the credits, over the player's own look
  const last = () => {
    const S = R.S; R.over = true; R.t = 0; R.era = S.show.sound; R.warm = null; const own = { ...S, rank: 0, seen: {}, opt: { ...S.opt, shake: false } }; R.own = own; R.it = View.warm(8, own); const e = $('#redraw'); e.className = 'redraw the-end'; e.dataset.skin = LINE[S.show.menu]; $('#play').dataset.skin = LINE[S.show.hud];
    e.innerHTML = `<div class="plate"><h2 class="logo">The end</h2><p>It began as an empty page with one enemy. You finished it. Thank you for playing.</p><dl class="rows">${numbers(S)}</dl><p class="credit">Upgrade Upgrade Upgrade. Some instruments: FluidR3 GM by Frank Wen (CC BY 3.0) and VCSL (CC0). Typefaces: Google Fonts.</p><div class="btns"><button class="btn primary" id="end-ok" disabled>Continue</button></div></div>`;
    const b = $('#end-ok'); b.onclick = ev => { ev.stopPropagation(); Ending.close(); }; setTimeout(() => { if (!b.isConnected) return; b.disabled = false; b.focus({ preventScroll: true }); }, 700); // the key that skipped should not press this too
  };
  const work = (it, ms) => { const t0 = performance.now(); let r; do { r = it.next(); if (!r.done) R.k = r.value; } while (!r.done && performance.now() - t0 < ms); return r.done; };

  Ending.frame = (g, res, dt) => {
    if (!R) return; R.clock += dt; g.setTransform(res, 0, 0, res, 0, 0);
    if (R.i < 0 && !R.over) { if (work(R.warm, 24)) scene(0); else { g.fillStyle = '#f6f2e6'; g.fillRect(0, 0, W, H); Era(0).hud.bar(g, 120, 360, 240, 10, R.k, '#ffc83d'); return; } }
    if (R.over) { // a quiet flight behind the numbers
      if (R.it) { if (!work(R.it, 14)) { if (!Game.G) { g.fillStyle = '#12101c'; g.fillRect(0, 0, W, H); } return; } R.it = null; Game.start(8, R.own, { intro: 0 }); }
      const G = Game.G; R.acc += dt; let n = 0; while (R.acc >= 1 / 60 && n++ < 4) { Game.step({ ...Lab.fly(G), fire: false }); G.foes = []; G.bullets = []; G.items = []; G.tasks = []; G.banner = null; R.acc -= 1 / 60; } if (n >= 4) R.acc = 0; View.draw(g, R.own, R.clock); return;
    }
    const s = R.list[R.i], G = Game.G; R.t += dt; if (R.warm && !R.ready && R.t > .4 && work(R.warm, 9)) R.ready = true;
    if (R.i && !R.boom && R.t > R.long - .75 && R.ready) { R.boom = true; for (const b of G.boss ? G.boss.list : []) if (b.alive) { b.inv = 0; b.hp = Math.min(b.hp, 1); b.phase = b.B.phases.length - 1; } } // the boss goes on the last beat
    R.acc += dt; let n = 0; while (R.acc >= 1 / 60 && n++ < 4) { Game.step(Lab.fly(G)); R.acc -= 1 / 60; } if (n >= 4) R.acc = 0; View.draw(g, s.save, R.clock);
    const cut = Math.max(R.i ? 1 - R.t / .3 : 0, R.ready ? 1 - (R.long - R.t) / .22 : 0); if (cut > 0) Hack.damage(g, 'mosaic', Math.min(1, cut), R.clock);
    if (R.t >= R.long && R.ready) { R.boom = false; if (R.i + 1 < R.list.length) scene(R.i + 1); else last(); }
  };
}
