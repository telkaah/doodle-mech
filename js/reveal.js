// Redraw screen: a live level plays in the old look, then a line sweeps down and leaves the new look behind.
const Reveal = {};
{
  const $ = q => document.querySelector(q); let R = null;
  Reveal.open = (o, S, li, done) => {
    const copy = show => ({ ...S, show, era: { ...S.era }, seen: {}, opt: { ...S.opt, shake: false } }); Game.god = true; Game.silent = true; Game.G = null;
    const a = copy(o.from), b = copy(o.to); R = { o, a, b, done, warm: View.warm(li, a), stage: 0, li, t: 0, k: 0, acc: 0, wait: 0 };
    $('#play').hidden = false; $('#play').dataset.skin = LINE[o.to.hud]; $('#play').classList.add('show-off'); const e = $('#redraw'); e.hidden = false; e.dataset.skin = LINE[o.step]; e.innerHTML = '';
  };
  Reveal.close = to => { if (!R) return; const d = R.done, t = to || R.o.then; R = null; Game.god = false; Game.silent = false; Game.G = null; $('#play').classList.remove('show-off'); $('#redraw').hidden = true; d(t); };
  // a key or a click jumps ahead: first to the end of the sweep, then out
  Reveal.skip = () => { if (!R) return; if (R.stage === 2) R.t = 9; else if (R.stage === 3 && R.wait > .5) Reveal.close(); };
  const line = (g, y, t) => { g.fillStyle = '#ffffff'; g.fillRect(0, y - 2, W, 4); for (let i = 0; i < 26; i++) { const h = 3 + ((i * 37 + Math.floor(t * 30) * 13) % 17); g.fillRect((i * 71 + Math.floor(t * 24) * 53) % W, y - h - 2, 5, h); } };
  Reveal.frame = (g, res, dt, sfx) => {
    if (!R) return; const w = R.stage < 2; g.setTransform(res, 0, 0, res, 0, 0);
    if (w) { const t0 = performance.now(); let r; do { r = R.warm.next(); if (!r.done) R.k = r.value; } while (!r.done && performance.now() - t0 < (R.stage ? 12 : 26));
      if (r.done) { R.stage++; R.k = 0; if (R.stage === 1) { Game.start(R.li, R.a, { intro: 0 }); for (let i = 0; i < 420; i++) Game.step(Lab.fly(Game.G)); R.warm = View.warm(R.li, R.b); } else { R.t = 0; R.hold = R.o.quick ? .3 : .9; } } }
    const G = Game.G, u = Era(R.a.show.hud).hud; if (!G) { g.fillStyle = '#12101c'; g.fillRect(0, 0, W, H); u.bar(g, 120, 360, 240, 10, R.k, '#ffc83d'); return; }
    R.acc += dt; let n = 0; while (R.acc >= 1 / 60 && n++ < 4) { Game.step(Lab.fly(G)); R.acc -= 1 / 60; } if (n >= 4) R.acc = 0; if (G.state === 'clear' && G.stateT > 1) Game.start(R.li, R.a, { intro: 0 }); R.t += dt; const long = R.o.quick ? 1.1 : 2.3;
    if (R.stage < 2 || (R.stage === 2 && R.t < R.hold)) { View.draw(g, R.a, R.t); if (R.stage < 2) u.bar(g, 160, 690, 160, 6, R.k, '#ffc83d'); return; }
    const k = clamp((R.t - R.hold) / long), y = H * k; if (!R.told) { R.told = true; sfx(R.o.quick ? 'upgrade' : 'glitch'); }
    if (k < 1) { g.save(); g.beginPath(); g.rect(0, y, W, H - y); g.clip(); View.draw(g, R.a, R.t); g.restore(); } g.save(); g.beginPath(); g.rect(0, 0, W, y); g.clip(); View.draw(g, R.b, R.t); g.restore(); if (k < 1) { line(g, y, R.t); return; }
    if (R.stage === 2) { R.stage = 3; R.wait = 0; sfx('upgrade'); const e = $('#redraw'); e.innerHTML = `<div class="plate"><p class="year">${R.o.quick ? 'Upgraded' : ERA_YEARS[R.o.step]}</p><h2 class="logo">${R.o.title}</h2>${R.o.note ? `<p>${R.o.note}</p>` : ''}${R.o.quick ? '' : `<div class="btns"><button class="btn ${R.o.free ? '' : 'primary'}" data-to="fly">Level ${R.li + 1}</button><button class="btn ${R.o.free ? 'primary' : ''}" data-to="${R.o.free ? 'arsenal' : 'era'}">${R.o.free ? 'Arsenal' : 'Hangar'}</button></div>`}</div>`; e.querySelectorAll('button').forEach(b => { b.onclick = ev => { ev.stopPropagation(); if (R && R.wait > .4) Reveal.close(b.dataset.to); }; }); const f = e.querySelector('.primary'); if (f) f.focus({ preventScroll: true }); }
    R.wait += dt; if (R.o.quick && R.wait > (R.o.note ? 3 : 1.5)) Reveal.close();
  };
}
