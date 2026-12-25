// The upgrade screen while the game is unfinished: the real game runs in a small window, and every part you add shows up in it at once.
const Shop = {};
{
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
  let S = null, H = null, D = null, warm = null, acc = 0, busy = false;
  // ---------- the running game ----------
  const copy = () => ({ ...freshSave(), base: { ...S.base }, era: { ...S.era }, show: { ...S.show }, opt: { ...S.opt, shake: false } });
  function demo(boss) { Game.god = true; Game.silent = true; D = copy(); acc = 0; Game.start(0, D, { boss }); if (!boss) for (let i = 0; i < 150; i++) Game.step(Lab.fly(Game.G)); }
  Shop.stop = () => { if (!D && !warm) return; D = warm = null; Game.god = false; Game.silent = false; Game.G = null; };
  Shop.on = () => !!(D || warm);
  Shop.frame = dt => {
    const c = $('#shop-pic canvas'); if (!c) return; if (warm) { const t0 = performance.now(); let r; do r = warm.next(); while (!r.done && performance.now() - t0 < 14); if (!r.done) return; warm = null; demo(false); }
    if (!D || !Game.G) return; acc += dt; let n = 0; while (acc >= 1 / 60 && n++ < 4) { Game.step(Lab.fly(Game.G)); acc -= 1 / 60; } if (n >= 4) acc = 0; if (Game.G.state === 'clear' && Game.G.stateT > 1) demo(false);
    const b = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.round(b.width * d), h = Math.round(b.height * d); if (!w || !Game.G) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const k = w / W, vh = h / k, g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, -Math.max(0, 720 - vh) * k * (Game.G.quick ? .12 : 1)); View.draw(g, D, Game.G.t);
  };

  // ---------- markup ----------
  const goal = () => !Build.left(S).length && !S.cleared ? 'Everything is in. Now beat the boss.' : S.cleared ? 'The boss is beaten. Add what is missing to finish the game.' : Build.has('boss', S) ? 'Beat the boss. It drops enough pixels for everything that is missing.' : 'Add parts to your game, one pixel each. Add the boss when you are ready.';
  Shop.html = (save, hooks) => {
    S = save; H = hooks; const left = Build.left(S), all = left.length > 0 && S.pixels >= left.length, end = S.cleared > 0;
    return `<div class="shop"><div class="shop-look"><p class="cap"><span>Your game, version ${Build.version(S)}</span></p><div class="pic" id="shop-pic"><canvas aria-label="Your game running"></canvas></div></div>
      <div class="shop-side"><h2>Upgrade your game</h2><p>${goal()}</p>${Object.entries(Build.GROUPS).map(([n, l]) => `<h3>${n}</h3><div class="adds">${l.map(k => { const p = Build.PARTS[k], on = !!S.base[k]; return `<button class="add ${on ? 'on' : S.pixels ? '' : 'short'}" data-add="${k}" data-k="add-${k}" ${on ? 'disabled' : ''}><canvas class="ic" data-s="${p.icon}"></canvas><b>${p.name}</b><span>${p.d}</span><i>${on ? 'Added' : `<canvas data-s="pixel" role="img" aria-label="pixels:"></canvas>1`}</i></button>`; }).join('')}</div>`).join('')}</div>
      <div class="shop-go">${all && left.length > 1 ? `<button class="btn ${end ? 'primary' : ''}" id="addall" data-k="addall">Add all ${left.length} <span class="price"><canvas data-s="pixel" role="img" aria-label="pixels:"></canvas>${left.length}</span></button>` : ''}${end ? '' : `<button class="btn ${S.pixels && left.length ? '' : 'primary'}" id="shopfly" data-k="shopfly">Play version ${Build.version(S)}</button>`}</div></div>`;
  };
  Shop.bind = again => {
    if (!D && !warm) warm = View.warm(0, copy());
    const added = k => { if (D) { D.base = { ...S.base }; if (k === 'boss') demo(true); else if (['foes', 'long', 'pods'].includes(k)) demo(false); } H.on.volume(); H.on.sfx('upgrade'); H.on.saved(); };
    $$('[data-add]').forEach(b => b.onclick = () => { if (busy) return; const k = b.dataset.add; if (!Build.add(k, S)) return H.on.sfx('deny'); added(k); if (Build.done(S)) { H.on.saved(); return H.finished(); } again(k); });
    const a = $('#addall'); if (a) a.onclick = () => { if (busy) return; busy = true; const step = () => { const k = Build.left(S)[0]; if (!k || !Build.add(k, S)) { busy = false; if (Build.done(S)) { H.on.saved(); return H.finished(); } return again(); } added(k); again(k); setTimeout(step, 260); }; step(); };
    const f = $('#shopfly'); if (f) f.onclick = () => { if (!busy) H.on.fly(0); };
  };
}
