// Title, garage, shops, dialogs. Plain DOM, dressed by css/eraN.css through data-skin.
const Menu = {};
{
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], fmt = n => Math.floor(n).toLocaleString('en-US');
  let S, on = {}, tab = 'missions'; Menu.hook = (save, actions) => { S = save; on = actions; }; Menu.save = s => { S = s; };
  const LOGO = ['Doodle Mech', 'DOODLE MECH', 'Super Doodle Mech', 'Doodle Mech X', 'Doodle Mech HD', 'Doodle Mech 3D', 'Doodle Mech: Remake', 'Doodle Mech, Alive'];
  const TAG = ['You are a sketch in a school notebook. Beat bosses, steal their pixels, become a real game.', 'Now with colours. Up to four at once.', 'Shading! Parallax! A bass line!', 'Your elbows are triangles. It is glorious.', 'Hand-painted, sixty frames a second, no loading screens. Mostly.', 'An actual camera! Actual polygons! Actual shadows!', 'The one with the trailer that made people cry.', 'After all that, somebody picked up a pen again.'];
  const price = (n, kind) => `<span class="price"><canvas data-s="${kind}"></canvas>${fmt(n)}</span>`;
  const lvl = (n, cap) => `<div class="lvl" aria-label="Level ${n} of ${cap}">${Array.from({ length: cap }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>`;
  const skin = () => S.show.menu;

  // canvas[data-s] = item icon, canvas[data-p] = channel preview "mech:2"
  let paintId = 0;
  const paint = root => {
    const my = ++paintId, pack = Era(skin()), list = [...root.querySelectorAll('canvas[data-s],canvas[data-p]')];
    const fast = list.filter(c => c.dataset.s), slow = list.filter(c => c.dataset.p);
    for (const c of fast) { const b = c.getBoundingClientRect(); if (!b.width) continue; c.width = b.width * 2; c.height = b.height * 2; const g = c.getContext('2d'); g.scale(2, 2); View.icon(g, c.dataset.era ? Era(+c.dataset.era) : pack, c.dataset.s, b.width / 2, b.height / 2, Math.min(b.width, b.height) * .92); }
    const next = () => { if (my !== paintId) return; const c = slow.shift(); if (!c) return; const b = c.getBoundingClientRect(); if (b.width) { c.width = b.width * 2; c.height = b.height * 2; const g = c.getContext('2d'); g.scale(2, 2); const [ch, e] = c.dataset.p.split(':'); View.preview(g, b.width, b.height, ch, +e); } setTimeout(next, 0); }; setTimeout(next, 0);
  };
  Menu.paint = paint;

  // ---------- title ----------
  Menu.title = () => {
    const e = skin(), el = $('#title'); el.dataset.skin = e; el.hidden = false; $('#menu').hidden = true; $('#play').hidden = true;
    el.innerHTML = `<canvas id="hero"></canvas><div class="words"><h1 class="logo">${LOGO[e]}</h1><p class="tag">${TAG[e]}</p><div class="btns"><button class="btn primary" id="go">${S.cleared || S.bolts || S.lv.core ? 'Continue' : 'Start'}</button><button class="btn" id="how">How to play</button><button class="btn" id="opts">Settings</button><button class="btn" id="labgo">Era test lab</button></div></div>`; $('#labgo').onclick = on.lab;
    $('#go').onclick = on.go; $('#how').onclick = () => Menu.help(); $('#opts').onclick = () => Menu.settings();
  };
  Menu.drawTitle = t => { const c = $('#hero'); if (!c || !Menu.ready || $('#title').hidden) return; const w = c.clientWidth, h = c.clientHeight, k = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); } if (c.height !== Math.round(h * k)) c.height = Math.round(h * k); const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); const P = Era(skin()); if (P.title) P.title(g, w, h, t); };

  // ---------- garage ----------
  const TABS = { missions: 'Missions', main: 'Main guns', side: 'Side systems', bot: 'Helpers', chassis: 'Chassis', era: 'Remaster' };
  const LEAD = {
    missions: 'Fly any level you have reached. Bosses pay out most of their pixels the first time you beat them.',
    main: 'Carry one main gun. Bolts buy and upgrade hardware for good.',
    side: () => `Side systems fire by themselves. Carry ${Game.stats(S).sides} at a time.`,
    bot: 'Helper bots fly beside you. Carry two at a time.', chassis: 'Chassis parts are always active.',
    era: 'Pixels rebuild the game itself, one piece at a time. Each piece comes with a permanent bonus, and you can switch back to any look you own.'
  };
  Menu.garage = (t = tab) => {
    tab = t; const el = $('#menu'), top = $('#body') && $('#body').dataset.tab === t ? $('#body').scrollTop : 0; el.dataset.skin = skin(); el.hidden = false; $('#title').hidden = true; $('#play').hidden = true;
    const st = Game.stats(S), next = Math.min(9, S.cleared);
    el.innerHTML = `<header class="bar"><h1 class="logo">${LOGO[skin()]}</h1><div class="purse"><span class="coin" title="Bolts"><canvas data-s="bolt"></canvas>${fmt(S.bolts)}</span><span class="coin" title="Pixels"><canvas data-s="pixel"></canvas>${fmt(S.pixels)}</span><button class="btn" id="opts">Settings</button><claude-share></claude-share></div><button class="btn primary" id="fly2" data-fly="${next}">Launch level ${next + 1}</button></header>
      <nav class="tabs" role="tablist">${Object.entries(TABS).map(([k, v]) => `<button class="tab" role="tab" data-tab="${k}" aria-selected="${k === t}">${v}</button>`).join('')}</nav>
      <div class="hub"><aside class="bay panel"><canvas data-s="mech" data-era="${S.show.mech}"></canvas><h2>Your mech</h2><dl><dt>Main gun</dt><dd>${ITEMS[S.main].name}</dd><dt>Side systems</dt><dd>${S.side.map(i => ITEMS[i].name).join(', ') || 'None'}</dd><dt>Helpers</dt><dd>${S.bot.map(i => ITEMS[i].name).join(', ') || 'None'}</dd><dt>Hull</dt><dd>${st.hull}</dd><dt>Bombs</dt><dd>${st.bombs}</dd><dt>Damage</dt><dd>${Math.round(st.dmg * 100)}%</dd></dl><button class="btn primary" data-fly="${next}">Launch level ${next + 1}</button></aside>
      <div class="body" id="body" data-tab="${t}"><p class="lead">${typeof LEAD[t] === 'function' ? LEAD[t]() : LEAD[t]}</p>${t === 'missions' ? missions() : t === 'era' ? remaster() : shop(t)}</div></div>`;
    $('#body').scrollTop = top; $$('.tab').forEach(b => b.onclick = () => { on.sfx('click'); Menu.garage(b.dataset.tab); }); $('#opts').onclick = () => Menu.settings(true);
    const sel = $('.tab[aria-selected=true]'); if (sel.offsetLeft + sel.offsetWidth > sel.parentNode.clientWidth) sel.parentNode.scrollLeft = sel.offsetLeft - 40;
    $$('[data-fly]').forEach(b => b.onclick = () => on.fly(+b.dataset.fly)); $$('[data-buy]').forEach(b => b.onclick = () => buy(b.dataset.buy)); $$('[data-equip]').forEach(b => b.onclick = () => equip(b.dataset.equip)); $$('[data-up]').forEach(b => b.onclick = () => upgrade(b.dataset.up)); $$('[data-show]').forEach(b => b.onclick = () => { const [c, e] = b.dataset.show.split(':'); S.show[c] = +e; on.saved(); on.sfx('click'); on.look(); Menu.garage(); }); const lg = $('#labgo2'); if (lg) lg.onclick = on.lab; $$('[data-rank]').forEach(b => b.onclick = () => { S.rank = +b.dataset.rank; on.saved(); Menu.garage(); });
    paint(el);
  };
  const missions = () => (S.maxRank ? `<div class="chips" style="margin-bottom:14px">${['Normal', 'Overclocked', 'Overclocked II', 'Overclocked III'].slice(0, S.maxRank + 1).map((n, i) => `<button class="chip" data-rank="${i}" aria-pressed="${S.rank === i}">${n}</button>`).join('')}</div>` : '') + `<div class="grid">${LEVELS.map((L, i) => {
    const T = THEMES[i], B = BOSSES[L.boss], open = i <= S.cleared, b = S.best[i + ':' + S.rank];
    return `<button class="card ${open ? '' : 'locked'} ${i === S.cleared ? 'on' : ''}" ${open ? `data-fly="${i}"` : 'disabled'}><canvas class="ico" data-s="${B.model}" data-era="${S.show.enemies}"></canvas><div><h3>${i + 1}. ${T.name}</h3><p>${open ? `Boss: ${B.name}` : 'Locked'}</p>${b ? `<p>${b.flawless ? 'Flawless. ' : ''}Best haul ${fmt(b.bolts)} bolts</p>` : ''}</div></button>`;
  }).join('')}</div>`;
  const shop = kind => `<div class="grid">${Object.entries(ITEMS).filter(([, i]) => i.kind === kind).map(([id, it]) => {
    const n = S.lv[id] || 0, cap = capOf(id), p = priceOf(S, id), eq = S.main === id || S.side.includes(id) || S.bot.includes(id), can = S.bolts >= p;
    return `<article class="card ${eq ? 'on' : ''}"><canvas class="ico" data-s="${it.icon}"></canvas><div><h3>${it.name}</h3><p>${it.d}</p>${it.max ? `<p>${it.max}</p>` : ''}${lvl(n, cap)}</div><div class="act">${n < cap ? `<button class="btn buy" data-buy="${id}" ${can ? '' : 'disabled'}>${n ? 'Upgrade' : 'Buy'} ${price(p, 'bolt')}</button>` : '<span>Fully upgraded</span>'}${n && kind !== 'chassis' ? `<button class="btn" data-equip="${id}" aria-pressed="${eq}">${eq ? (kind === 'main' ? 'Equipped' : 'Unequip') : 'Equip'}</button>` : ''}</div></article>`;
  }).join('')}</div>`;
  const remaster = () => `<div class="btns" style="margin-bottom:14px"><button class="btn" id="labgo2">Try every era in the test lab</button></div><div class="grid">${Object.entries(CHANNELS).map(([c, d]) => {
    const e = S.era[c], n = e + 1, cost = ERA_COST[n], can = e < TOP && S.pixels >= cost;
    return `<article class="card channel"><h3>${d.name}</h3><p>${d.d}</p><div class="ba"><canvas data-p="${c}:${S.show[c]}"></canvas>${e < TOP ? `<b>to</b><canvas data-p="${c}:${n}"></canvas>` : ''}</div><p>${e < TOP ? `Next: ${d.perk(n)}.` : `Active: ${d.perk(TOP)}.`}</p><div class="chips">${ERA_NAMES.map((m, i) => `<button class="chip" data-show="${c}:${i}" aria-pressed="${S.show[c] === i}" ${i > e ? 'disabled' : ''}>${m}</button>`).join('')}</div>${e < TOP ? `<div class="act"><button class="btn buy" data-up="${c}" ${can ? '' : 'disabled'}>Remaster to ${ERA_NAMES[n]} ${price(cost, 'pixel')}</button></div>` : ''}</article>`;
  }).join('')}</div>`;
  function buy(id) { const p = priceOf(S, id), it = ITEMS[id]; if (S.bolts < p || (S.lv[id] || 0) >= capOf(id)) return on.sfx('deny'); S.bolts -= p; const first = !S.lv[id]; S.lv[id] = (S.lv[id] || 0) + 1; if (first) { if (it.kind === 'main') S.main = id; if (it.kind === 'side' && S.side.length < Game.stats(S).sides) S.side.push(id); if (it.kind === 'bot' && S.bot.length < 2) S.bot.push(id); } on.sfx('buy'); on.saved(); Menu.garage(); }
  function equip(id) { const k = ITEMS[id].kind; if (k === 'main') S.main = id; else { const l = S[k], max = k === 'side' ? Game.stats(S).sides : 2, i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else { l.push(id); while (l.length > max) l.shift(); } } on.sfx('click'); on.saved(); Menu.garage(); }
  function upgrade(c) {
    const n = S.era[c] + 1; if (n > TOP || S.pixels < ERA_COST[n]) return on.sfx('deny'); S.pixels -= ERA_COST[n]; S.era[c] = n; S.show[c] = n; on.sfx('upgrade'); on.look();
    const done = Object.values(S.era).every(v => v >= n); if (done) S.bolts += 400 * n; on.saved(); Menu.garage(); stamp(CHANNELS[c].name, ERA_NAMES[n], n);
    if (done) setTimeout(() => Menu.dialog(`<h2>Welcome to ${ERA_NAMES[n]}</h2><p>Every part of the game now runs in ${ERA_NAMES[n]}. ${['', 'The neighbours can hear the bleeps.', 'Somebody hired a composer.', 'Your save now needs a memory card.', 'You can see the brush strokes, if you stop dodging.', 'Mind the camera.', 'Reviewers call it faithful to the original notebook.', 'You are ink on paper again, and this time the paper is afraid of you.'][n]}</p><p>Completion bonus: ${fmt(400 * n)} bolts.</p><div class="btns"><button class="btn primary" data-close>Nice</button></div>`), 1500);
  }
  function stamp(a, b, n) { const e = $('#stamp'); e.dataset.skin = n; e.innerHTML = `<div class="stamp-in"><h2 class="logo">${a}</h2><p>now in ${b}</p></div>`; e.hidden = false; e.classList.remove('run'); void e.offsetWidth; e.classList.add('run'); clearTimeout(stamp.t); stamp.t = setTimeout(() => { e.hidden = true; }, 1500); }

  // ---------- dialogs ----------
  Menu.dialog = (html, sk = skin()) => { const v = $('#veil'); v.dataset.skin = sk; v.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">${html}</div>`; v.hidden = false; const c = v.querySelectorAll('[data-close]'); c.forEach(b => b.onclick = Menu.close); paint(v); const f = v.querySelector('.btn.primary,button'); if (f) f.focus({ preventScroll: true }); };
  Menu.close = () => { $('#veil').hidden = true; }; Menu.isOpen = () => !$('#veil').hidden;
  Menu.help = then => { Menu.dialog(`<h2>How to play</h2><dl class="rows"><dt>Move</dt><dd>Arrows, WASD, mouse or drag</dd><dt>Fire</dt><dd>Automatic</dd><dt>Focus: slow and precise</dt><dd>Hold Shift</dd><dt>Bomb: clears the screen</dt><dd>Space, X or right click</dd><dt>Pause</dt><dd>Esc or P</dd></dl><p>Only the small core in your chest can be hit. Skim past bullets to charge another bomb.</p><p>Gold pods drop two super weapons. Take one: it lasts until the level ends, if you do too.</p><div class="btns"><button class="btn primary" id="ok">Got it</button></div>`); $('#ok').onclick = () => { Menu.close(); if (then) then(); }; };
  Menu.settings = (inGarage, back) => {
    const o = S.opt; Menu.dialog(`<h2>Settings</h2><div class="field"><label for="o-music">Music</label><input id="o-music" type="range" min="0" max="1" step=".05" value="${o.music}"></div><div class="field"><label for="o-sfx">Sound effects</label><input id="o-sfx" type="range" min="0" max="1" step=".05" value="${o.sfx}"></div><div class="field"><label for="o-shake">Screen shake</label><input id="o-shake" type="checkbox" ${o.shake ? 'checked' : ''}></div>
      <div class="field"><span>Difficulty</span><span class="chips">${['Relaxed', 'Normal', 'Brutal'].map((n, i) => `<button class="chip" data-diff="${i}" aria-pressed="${(o.diff ?? 1) === i}">${n}</button>`).join('')}</span></div><div class="btns"><button class="btn primary" id="ok">Done</button>${back ? '' : '<button class="btn" id="wipe">Erase save</button>'}</div>`);
    $('#o-music').oninput = e => { o.music = +e.target.value; on.volume(); }; $('#o-sfx').oninput = e => { o.sfx = +e.target.value; on.volume(); }; $('#o-shake').onchange = e => { o.shake = e.target.checked; };
    $$('[data-diff]').forEach(b => b.onclick = () => { o.diff = +b.dataset.diff; $$('[data-diff]').forEach(q => q.setAttribute('aria-pressed', q === b)); }); $('#ok').onclick = () => { on.saved(); Menu.close(); if (back) back(); };
    const w = $('#wipe'); if (w) w.onclick = () => { if (w.dataset.sure) { on.erase(); Menu.close(); } else { w.dataset.sure = 1; w.textContent = 'Really erase everything?'; } };
  };
  Menu.pause = () => { Menu.dialog(`<h2>Paused</h2><p>Bullets are holding their breath.</p><div class="btns"><button class="btn primary" id="res">Resume</button><button class="btn" id="set">Settings</button><button class="btn" id="quit">Quit to garage</button></div>`); $('#res').onclick = on.resume; $('#set').onclick = () => Menu.settings(false, Menu.pause); $('#quit').onclick = on.quit; };
  Menu.result = (G, r) => {
    const win = r.win, n = G.li + 1; Menu.dialog(`<h2>${win ? (n === 10 ? 'You shipped it' : 'Level clear') : 'Shot down'}</h2>${win ? (n === 10 ? `<p>Omega Build is gone and the game is finished. ${r.newRank ? 'Overclocked levels are now open: tougher enemies, richer bolts.' : ''}</p>` : `<p>${BOSSES[G.L.boss].name} is now spare parts.</p>`) : `<p>You keep ${Math.round(G.st.keep * 100)}% of your bolts and every pixel you picked up.</p>`}
      <dl class="rows"><dt>Bolts collected</dt><dd>${fmt(G.bolts)}</dd>${win ? `<dt>Bonus${G.flawless ? ', no hits taken' : ''}</dt><dd>${fmt(G.bonus)}</dd>` : ''}<dt>Enemies destroyed</dt><dd>${G.kills}</dd><dt>Near misses</dt><dd>${G.grazes}</dd><dt>Banked</dt><dd class="price">${fmt(r.bolts)} <canvas data-s="bolt"></canvas></dd><dt>Pixels</dt><dd class="price">${G.pixels} <canvas data-s="pixel"></canvas></dd></dl>
      <div class="btns"><button class="btn primary" id="gar">To the garage</button><button class="btn" id="again">${win ? 'Fly it again' : 'Try again'}</button></div>`);
    $('#gar').onclick = () => on.toGarage(win || G.pixels > 0 ? (Object.values(S.era).some(v => v < TOP && S.pixels >= ERA_COST[v + 1]) ? 'era' : 'main') : 'main'); $('#again').onclick = () => on.fly(G.li);
  };

  // ---------- side panels while playing ----------
  Menu.sides = G => {
    const sk = S.show.hud, L = $('#left'), R = $('#right'); L.dataset.skin = R.dataset.skin = sk; $('#play').dataset.skin = sk; const li = (ic, n, v) => `<li><canvas data-s="${ic}" data-era="${sk}"></canvas><span>${n}</span><b>${v}</b></li>`;
    L.innerHTML = `<h2>Loadout</h2><ul>${[S.main, ...S.side, ...S.bot].map(i => li(ITEMS[i].icon, ITEMS[i].name, S.lv[i])).join('')}</ul>`;
    const s = Object.keys(G.supers); R.innerHTML = `<h2>Super weapons</h2>${s.length ? `<ul>${s.map(i => li(SUPERS[i].icon, SUPERS[i].name, 'I'.repeat(G.supers[i]))).join('')}</ul>` : '<p>Shoot down a gold pod and pick one of two.</p>'}`; paintSides(L); paintSides(R);
  };
  const paintSides = r => r.querySelectorAll('canvas').forEach(c => { if (!c.clientWidth) return; c.width = c.height = 64; const g = c.getContext('2d'); g.scale(2, 2); View.icon(g, Era(+c.dataset.era), c.dataset.s, 16, 16, 30); });
}
