// Title, garage, shops, dialogs. Plain DOM, dressed by css/eraN.css through data-skin.
const Menu = {};
{
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], fmt = n => Math.floor(n).toLocaleString('en-US');
  let S, on = {}, tab = 'play'; Menu.hook = (save, actions) => { S = save; on = actions; }; Menu.save = s => { S = s; };
  const NAME = 'Upgrade Upgrade Upgrade', TAG = 'Drawn in a hurry. Redrawn under fire.';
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
  const fresh = () => !S.cleared && !S.bolts && !S.pixels;
  Menu.title = () => {
    const e = skin(), el = $('#title'); el.dataset.skin = LINE[e]; el.hidden = false; $('#menu').hidden = true; $('#play').hidden = true;
    el.innerHTML = `<canvas id="hero"></canvas><div class="words"><h1 class="logo" aria-label="${NAME}"><span class="jp" lang="ja" aria-hidden="true">アップグレード</span>${NAME.split(' ').map((w, i) => `<span class="r${i + 1}" aria-hidden="true">${w}</span>`).join('')}</h1><p class="tag">${TAG}</p><div class="btns"><button class="btn primary" id="go">${fresh() ? 'Start' : 'Continue'}</button><button class="btn" id="how">Controls</button><button class="btn" id="opts">Settings</button></div></div>`;
    $('#go').onclick = on.go; $('#how').onclick = () => Menu.help(); $('#opts').onclick = () => Menu.settings(); $('#go').focus({ preventScroll: true });
  };
  Menu.drawTitle = t => { const c = $('#hero'); if (!c || !Menu.ready || $('#title').hidden) return; const w = c.clientWidth, h = c.clientHeight, k = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * k)) c.width = Math.round(w * k); if (c.height !== Math.round(h * k)) c.height = Math.round(h * k); const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); const P = Era(skin()); if (P.title) P.title(g, w, h, t); };

  // ---------- hangar: a list and the details of the selected row. Every era lays the same parts out its own way (css/layout.css). ----------
  const TABS = { play: 'Levels', arsenal: 'Arsenal', chassis: 'Chassis', era: 'Graphics' }, sel = {};
  const KIND = { main: ['Main guns', 'carry one'], side: ['Side systems', () => `carry ${Game.stats(S).sides}`], bot: ['Helpers', 'carry two'] };
  const eq = id => S.main === id || S.side.includes(id) || S.bot.includes(id);
  const row = (k, ic, name, note, right, o = {}) => `<button class="row ${o.on ? 'on' : ''} ${o.locked ? 'locked' : ''}" data-row="${k}" aria-current="${sel[tab] === k}">${ic}<span class="nm">${name}</span><span class="nt">${note}</span><span class="rt">${right}</span></button>`;
  const ico = (n, e) => `<canvas class="ico" data-s="${n}"${e === undefined ? '' : ` data-era="${e}"`}></canvas>`;
  const group = (h, n) => `<h2 class="group">${h}${n ? ` <small>${n}</small>` : ''}</h2>`;
  Menu.garage = (t = tab) => {
    if (!TABS[t]) t = 'arsenal'; const el = $('#menu'), same = tab === t && $('#list'), top = same ? $('#list').scrollTop : 0, f = document.activeElement, key = f && el.contains(f) ? f.dataset.k || (f.dataset.row && 'row:' + f.dataset.row) || (f.dataset.tab && 'tab:' + f.dataset.tab) : null; tab = t;
    if (!sel.play || !same) sel.play = String(Math.min(9, S.cleared)); sel.arsenal = sel.arsenal || S.main; sel.chassis = sel.chassis || 'hull'; sel.era = sel.era || 'mech';
    el.dataset.skin = LINE[skin()]; el.dataset.tab = t; el.hidden = false; $('#title').hidden = true; $('#play').hidden = true; const next = Math.min(9, S.cleared);
    el.innerHTML = `<header class="bar"><h1 class="logo">${NAME}</h1><div class="purse"><span class="coin" title="Bolts"><canvas data-s="bolt"></canvas>${fmt(S.bolts)}</span><span class="coin" title="Pixels"><canvas data-s="pixel"></canvas>${fmt(S.pixels)}</span><button class="btn" id="opts" data-k="opts">Settings</button><claude-share></claude-share></div></header>
      <nav class="tabs"><div class="tabset" role="tablist">${Object.entries(TABS).map(([k, v]) => `<button class="tab" role="tab" data-tab="${k}" aria-selected="${k === t}">${v}</button>`).join('')}</div><button class="btn primary launch" data-fly="${next}" data-k="launch">Launch level ${next + 1}</button></nav>
      <div class="hub"><div class="list" id="list">${t === 'play' ? levels() : t === 'era' ? channels() : t === 'arsenal' ? Object.keys(KIND).map(k => group(KIND[k][0], typeof KIND[k][1] === 'function' ? KIND[k][1]() : KIND[k][1]) + shop(k)).join('') : shop('chassis')}</div><section class="detail" id="detail" aria-live="polite"></section></div>`;
    $('#list').scrollTop = top; detail(); $$('.tab').forEach(b => b.onclick = () => { on.sfx('click'); Menu.garage(b.dataset.tab); }); $('#opts').onclick = () => Menu.settings(true);
    $$('#menu [data-row]').forEach(b => { b.onclick = e => { if (e.detail === 0 && sel[tab] === b.dataset.row) { const a = $('#detail .btn.primary:not([disabled])'); if (a) a.click(); return; } pick(b); on.sfx('click'); }; b.onfocus = () => { if (b.matches(':focus-visible')) pick(b); }; });
    $$('#menu .launch').forEach(b => b.onclick = () => on.fly(+b.dataset.fly)); const all = $('#allup'); if (all) all.onclick = upAll; $$('[data-rank]').forEach(b => b.onclick = () => { S.rank = +b.dataset.rank; on.saved(); Menu.garage(); }); paint(el);
    const back = key && (key.startsWith('row:') ? $(`[data-row="${key.slice(4)}"]`) : key.startsWith('tab:') ? $(`[data-tab="${key.slice(4)}"]`) : $(`#menu [data-k="${key}"]`)), good = back && !back.disabled ? back : $('#menu [aria-current=true]'); if (good && !same) good.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (good && (key || !same)) good.focus({ preventScroll: true });
  };
  function pick(b) { if (sel[tab] === b.dataset.row) return; sel[tab] = b.dataset.row; $$('#menu [data-row]').forEach(q => q.setAttribute('aria-current', q === b)); detail(); paint($('#detail')); }

  const levels = () => (S.maxRank ? `<div class="chips">${['Normal', 'Overclocked', 'Overclocked II', 'Overclocked III'].slice(0, S.maxRank + 1).map((n, i) => `<button class="chip" data-rank="${i}" aria-pressed="${S.rank === i}">${n}</button>`).join('')}</div>` : '') + LEVELS.map((L, i) => {
    const open = i <= S.cleared, b = S.best[i + ':' + S.rank]; return row(String(i), ico(BOSSES[L.boss].model, S.show.enemies), `${i + 1}. ${THEMES[i].name}`, open ? (S.seen['b' + i] ? BOSSES[L.boss].name : 'Boss not met yet') : 'Locked', b ? `<b class="grade g${b.grade || 'C'}">${b.grade || 'C'}</b>` : '', { on: i === S.cleared, locked: !open });
  }).join('');
  const shop = kind => Object.entries(ITEMS).filter(([, i]) => i.kind === kind).map(([id, it]) => { const n = S.lv[id] || 0, cap = capOf(id); return row(id, ico(it.icon), it.name, kind !== 'chassis' && eq(id) ? 'Equipped' : n ? '' : 'Not owned', lvl(n, cap) + (n < cap ? `<span class="${S.bolts >= priceOf(S, id) ? '' : 'short'}">${price(priceOf(S, id), 'bolt')}</span>` : '<span class="full">Full</span>'), { on: kind !== 'chassis' && eq(id), locked: !n && kind !== 'chassis' }); }).join('');
  const floor = () => Math.min(...Object.values(S.era)), allCost = n => Object.values(S.era).filter(v => v < n).length * ERA_COST[n];
  const channels = () => { const n = floor() + 1; return (n <= TOP ? `<button class="btn ${S.pixels >= allCost(n) ? 'primary' : ''} wide" id="allup" data-k="allup" ${S.pixels >= allCost(n) ? '' : 'disabled'}>${S.pixels >= allCost(n) ? '' : 'Need ' + (allCost(n) - S.pixels) + ' more: '}Upgrade everything to ${ERA_NAMES[n]} ${price(allCost(n), 'pixel')}</button>` : '') + Object.entries(CHANNELS).map(([c, d]) => row(c, ico(d.icon || 'pixel'), d.name, ERA_NAMES[S.show[c]], `<div class="track" aria-label="Step ${S.era[c] + 1} of ${TOP + 1}">${ERA_NAMES.map((_, i) => `<i class="${i <= S.era[c] ? 'on' : ''} ${i === S.show[c] ? 'now' : ''}"></i>`).join('')}</div>`)).join(''); };

  // what one more level changes, straight from the numbers the game uses
  const pct = v => Math.round(v * 100) + '%', STATS = { hull: ['Hull', v => v], dmg: ['Damage', pct], rate: ['Fire rate', pct], speed: ['Speed', v => pct(v / 265)], magnet: ['Pickup range', v => Math.round(v)], bombs: ['Bombs', v => v], blast: ['Bomb strength', pct], graze: ['Bomb charge from near misses', pct], keep: ['Bolts kept when shot down', pct], sides: ['Side systems', v => v], shieldMax: ['Hits absorbed', v => v], shieldTime: ['Shield recharge', v => v + ' s'] };
  const change = id => { const a = Game.stats(S), b = Game.stats({ ...S, lv: { ...S.lv, [id]: (S.lv[id] || 0) + 1 } }); return Object.entries(STATS).filter(([k]) => a[k] !== b[k] && !(k === 'shieldTime' && !S.lv.shield)).map(([k, [n, f]]) => `<dt>${n}</dt><dd>${f(a[k])} <i>to</i> <b>${f(b[k])}</b></dd>`).join(''); };
  function detail() {
    const d = $('#detail'), id = sel[tab]; let h;
    if (tab === 'play') {
      const i = +id, L = LEVELS[i], B = BOSSES[L.boss], open = i <= S.cleared, met = S.seen['b' + i], b = S.best[i + ':' + S.rank];
      h = `<div class="art"><canvas class="${met ? '' : 'unmet'}" data-s="${B.model}" data-era="${S.show.enemies}"></canvas></div><div class="txt"><h2>${THEMES[i].name}</h2><p>${met ? `${B.name}: “${B.line}”` : open ? 'Reach the end to meet the boss.' : `Clear level ${S.cleared + 1} first.`}</p>${b ? `<dl class="rows"><dt>Best rank</dt><dd>${b.grade || 'C'}</dd>${b.score ? `<dt>Best score</dt><dd>${fmt(b.score)}</dd>` : ''}${b.chain ? `<dt>Longest chain</dt><dd>${b.chain}</dd>` : ''}<dt>Most bolts</dt><dd>${fmt(b.bolts)}</dd></dl>` : ''}</div><div class="act"><button class="btn primary" data-k="act" id="act" ${open ? '' : 'disabled'}>${b ? 'Play again' : 'Launch'}</button></div>`;
      d.innerHTML = h; $('#act').onclick = () => on.fly(i); return;
    }
    if (tab === 'era') {
      const c = id, D = CHANNELS[c], e = S.era[c], n = e + 1, cost = ERA_COST[n], can = e < TOP && S.pixels >= cost;
      h = `<div class="ba"><canvas data-p="${c}:${S.show[c]}"></canvas>${e < TOP ? `<b>to</b><canvas data-p="${c}:${n}"></canvas>` : ''}</div><div class="txt"><h2>${D.name}</h2><p>${D.d}</p><dl class="rows">${e ? `<dt>Bonus now</dt><dd>${D.perk(e)}</dd>` : ''}${e < TOP ? `<dt>In ${ERA_NAMES[n]}</dt><dd>${D.perk(n)}</dd>` : ''}</dl>${e ? `<p>Show it in:</p><div class="chips">${ERA_NAMES.slice(0, e + 1).map((m, i) => `<button class="chip" data-k="s${i}" data-show="${i}" aria-pressed="${S.show[c] === i}">${m}</button>`).join('')}</div>` : ''}</div>
        <div class="act">${e < TOP ? `<button class="btn primary" data-k="act" id="act" ${can ? '' : 'disabled'}>${can ? `Upgrade to ${ERA_NAMES[n]}` : `Need ${cost - S.pixels} more`} ${price(cost, 'pixel')}</button>` : '<span>Finished</span>'}<button class="btn" data-k="lab" id="labgo">Test lab</button></div>`;
      d.innerHTML = h; $$('#detail [data-show]').forEach(b => b.onclick = () => { S.show[c] = +b.dataset.show; on.saved(); on.sfx('click'); on.look(); Menu.garage(); }); $('#labgo').onclick = on.lab; const a = $('#act'); if (a) a.onclick = () => upgrade(c); return;
    }
    const it = ITEMS[id], n = S.lv[id] || 0, cap = capOf(id), p = priceOf(S, id), can = S.bolts >= p, on1 = eq(id), dl = n < cap ? change(id) : '', gear = it.kind !== 'chassis';
    h = `<div class="art"><canvas data-s="${it.icon}"></canvas></div><div class="txt"><h2>${it.name}</h2>${lvl(n, cap)}<p>${it.d}</p>${it.max && n < cap ? `<p>${it.max}</p>` : ''}${dl ? `<dl class="rows">${dl}</dl>` : ''}</div>
      <div class="act">${n < cap ? `<button class="btn primary" data-k="act" id="act" ${can ? '' : 'disabled'}>${can ? (n ? 'Upgrade' : 'Buy') : `Need ${fmt(p - S.bolts)} more`} ${price(p, 'bolt')}</button>` : '<span>Fully upgraded</span>'}${n && gear ? `<button class="btn" data-k="equip" id="equip" aria-pressed="${on1}" ${on1 && it.kind === 'main' ? 'disabled' : ''}>${on1 ? (it.kind === 'main' ? 'Equipped' : 'Unequip') : 'Equip'}</button>` : ''}</div>`;
    d.innerHTML = h; const a = $('#act'), q = $('#equip'); if (a) a.onclick = () => buy(id); if (q) q.onclick = () => equip(id);
  }
  function buy(id) { const p = priceOf(S, id), it = ITEMS[id]; if (S.bolts < p || (S.lv[id] || 0) >= capOf(id)) return on.sfx('deny'); S.bolts -= p; const first = !S.lv[id]; S.lv[id] = (S.lv[id] || 0) + 1; if (first) { if (it.kind === 'main') S.main = id; if (it.kind === 'side' && S.side.length < Game.stats(S).sides) S.side.push(id); if (it.kind === 'bot' && S.bot.length < 2) S.bot.push(id); } on.sfx('buy'); on.saved(); Menu.garage(); const r = $(`[data-row="${id}"]`); if (r) r.classList.add('bought'); $('#detail').classList.add('bought'); }
  function equip(id) { const k = ITEMS[id].kind; if (k === 'main') S.main = id; else { const l = S[k], max = k === 'side' ? Game.stats(S).sides : 2, i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else { l.push(id); while (l.length > max) l.shift(); } } on.sfx('click'); on.saved(); Menu.garage(); }
  const LIVE = ['mech', 'enemies', 'bullets', 'effects', 'world', 'hud']; // these can be seen changing in a running game; menus and sound cannot
  function upgrade(c) {
    const n = S.era[c] + 1, from = { ...S.show }; if (n > TOP || S.pixels < ERA_COST[n]) return on.sfx('deny'); S.pixels -= ERA_COST[n]; S.era[c] = S.show[c] = n; on.sfx('upgrade'); on.look();
    const done = floor() >= n ? bonus(n) : ''; on.saved(); if (LIVE.includes(c)) on.reveal({ from, to: { ...S.show }, step: n, title: `${CHANNELS[c].name}: ${ERA_NAMES[n]}`, note: done, quick: true }); else { Menu.garage(); stamp(CHANNELS[c].name, ERA_NAMES[n], n); if (done) setTimeout(() => Menu.dialog(`<h2>${ERA_NAMES[n]} complete</h2><p>${done}</p><div class="btns"><button class="btn primary" data-close>Continue</button></div>`), 1500); }
  }
  const bonus = n => { S.bolts += 400 * n; return `Every part redrawn. ${fmt(400 * n)} bolts.`; };
  // raise everything to the next step in one go
  Menu.raise = n => { const from = { ...S.show }; for (const c in S.era) if (S.era[c] < n) { S.era[c] = n; S.show[c] = n; } on.look(); on.saved(); return { from, to: { ...S.show }, step: n, title: ERA_NAMES[n] }; };
  function upAll() { const n = floor() + 1, cost = allCost(n); if (n > TOP || S.pixels < cost) return on.sfx('deny'); S.pixels -= cost; const note = bonus(n), r = Menu.raise(n); on.reveal({ ...r, note }); }
  Menu.canRaise = () => floor() < TOP && S.pixels >= allCost(floor() + 1);
  function stamp(a, b, n) { const e = $('#stamp'); e.dataset.skin = LINE[n]; e.innerHTML = `<div class="stamp-in"><h2 class="logo">${a}</h2><p>now in ${b}</p></div>`; e.hidden = false; e.classList.remove('run'); void e.offsetWidth; e.classList.add('run'); clearTimeout(stamp.t); stamp.t = setTimeout(() => { e.hidden = true; }, 1500); }

  // ---------- dialogs ----------
  Menu.dialog = (html, sk = skin()) => { const v = $('#veil'); v.dataset.skin = LINE[sk]; v.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">${html}</div>`; v.hidden = false; const c = v.querySelectorAll('[data-close]'); c.forEach(b => b.onclick = Menu.close); paint(v); const f = v.querySelector('.btn.primary') || v.querySelector('button'); if (f) f.focus({ preventScroll: true }); };
  Menu.close = () => { $('#veil').hidden = true; }; Menu.isOpen = () => !$('#veil').hidden;
  Menu.help = () => Menu.dialog(`<h2>Controls</h2><dl class="rows"><dt>Move</dt><dd>Arrows, WASD, mouse, drag or stick</dd><dt>Dash through bullets</dt><dd>Space, click, second finger or A</dd><dt>Bomb</dt><dd>X, right click or B</dd><dt>Move slowly</dt><dd>Hold Shift or a trigger</dd><dt>Pause</dt><dd>Esc, P or Start</dd></dl><p>Guns fire on their own. Only the small core in your chest can be hit.</p><div class="btns"><button class="btn primary" data-close>OK</button></div>`);
  Menu.settings = (inGarage, back) => {
    const o = S.opt; Menu.dialog(`<h2>Settings</h2><div class="field"><label for="o-music">Music</label><input id="o-music" type="range" min="0" max="1" step=".05" value="${o.music}"></div><div class="field"><label for="o-sfx">Sound effects</label><input id="o-sfx" type="range" min="0" max="1" step=".05" value="${o.sfx}"></div><div class="field"><label for="o-shake">Screen shake</label><input id="o-shake" type="checkbox" ${o.shake ? 'checked' : ''}></div>
      <div class="field"><span>Difficulty</span><span class="chips">${['Relaxed', 'Normal', 'Brutal'].map((n, i) => `<button class="chip" data-diff="${i}" aria-pressed="${(o.diff ?? 1) === i}">${n}</button>`).join('')}</span></div><div class="btns"><button class="btn primary" id="ok">Done</button><button class="btn" id="keys">Controls</button>${back ? '' : '<button class="btn" id="labgo3">Test lab</button>'}${back ? '' : '<button class="btn" id="wipe">Erase save</button>'}</div>`);
    $('#o-music').oninput = e => { o.music = +e.target.value; on.volume(); }; $('#o-sfx').oninput = e => { o.sfx = +e.target.value; on.volume(); }; $('#o-shake').onchange = e => { o.shake = e.target.checked; };
    $$('[data-diff]').forEach(b => b.onclick = () => { o.diff = +b.dataset.diff; $$('[data-diff]').forEach(q => q.setAttribute('aria-pressed', q === b)); }); $('#ok').onclick = () => { on.saved(); Menu.close(); if (back) back(); };
    $('#keys').onclick = () => { Menu.help(); $('#veil [data-close]').onclick = () => Menu.settings(inGarage, back); }; const lb = $('#labgo3'); if (lb) lb.onclick = on.lab; const w = $('#wipe'); if (w) w.onclick = () => { if (w.dataset.sure) { on.erase(); Menu.close(); } else { w.dataset.sure = 1; w.textContent = 'Erase all progress?'; } };
  };
  Menu.pause = () => { Menu.dialog(`<h2>Paused</h2><div class="btns"><button class="btn primary" id="res">Resume</button><button class="btn" id="re">Restart level</button><button class="btn" id="set">Settings</button><button class="btn" id="quit">Quit to hangar</button></div>`); $('#res').onclick = on.resume; $('#re').onclick = on.restart; $('#set').onclick = () => Menu.settings(false, Menu.pause); $('#quit').onclick = on.quit; };
  Menu.result = (G, r) => {
    const win = r.win, n = G.li + 1, last = n === 10, first = r.free, spend = first || Menu.canRaise() || Object.keys(ITEMS).some(i => (S.lv[i] || 0) < capOf(i) && S.bolts >= priceOf(S, i));
    const A = first ? ['next', 'Continue'] : win && !last && !spend ? ['fly', `Level ${n + 1}`] : win ? ['gar', 'Hangar'] : ['again', 'Try again'], B = [['gar', 'Hangar'], ...(win && !last ? [['fly', `Level ${n + 1}`]] : []), ['again', win ? 'Play again' : 'Try again']].filter(q => q[0] !== A[0] && !first);
    Menu.dialog(`<div class="verdict"><h2>${win ? (last ? 'System restored' : 'Level clear') : 'Shot down'}</h2>${win ? `<b class="grade g${r.grade}" aria-label="Rank ${r.grade}">${r.grade}</b>` : ''}</div><p>${win ? (last ? `Omega Build is deleted. ${r.newRank ? 'Overclocked levels are open: tougher enemies, more bolts.' : ''}` : `${BOSSES[G.L.boss].name} destroyed.${r.best ? ' New best rank.' : ''}`) : `You keep ${Math.round(G.st.keep * 100)}% of your bolts and every pixel.`}</p>
      <dl class="rows"><dt>Score</dt><dd>${fmt(G.score)}</dd><dt>Longest chain</dt><dd>${G.chainMax}</dd><dt>Hits taken</dt><dd>${G.hits}</dd>${win ? `<dt>Clear bonus${G.flawless ? ', no hits taken' : ''}</dt><dd>${fmt(G.bonus)}</dd>` : ''}<dt>Bolts</dt><dd class="price">+${fmt(r.bolts)} <canvas data-s="bolt"></canvas></dd><dt>Pixels</dt><dd class="price">+${G.pixels} <canvas data-s="pixel"></canvas></dd></dl>
      <div class="btns"><button class="btn primary" id="${A[0]}">${A[1]}</button>${B.map(([i, t]) => `<button class="btn" id="${i}">${t}</button>`).join('')}${!win && r.falls >= 2 && (S.opt.diff ?? 1) > 0 ? '<button class="btn" id="easy">Try on Relaxed</button>' : ''}</div>`);
    const go = { next: () => on.reveal({ ...Menu.raise(1), note: 'The first one is free.', then: 'arsenal' }), gar: () => on.toGarage(Menu.canRaise() ? 'era' : 'arsenal'), fly: () => on.fly(n), again: () => on.fly(G.li), easy: () => { S.opt.diff = 0; on.saved(); on.fly(G.li); } };
    const bs = $$('#veil .btn'); bs.forEach(b => { b.disabled = true; b.onclick = go[b.id]; }); setTimeout(() => { bs.forEach(b => b.disabled = false); if (bs[0].isConnected) bs[0].focus({ preventScroll: true }); }, 700); // a finger still on the dash key should not press this
  };

  // ---------- side panels while playing ----------
  Menu.sides = G => {
    const sk = S.show.hud, L = $('#left'), R = $('#right'); L.dataset.skin = R.dataset.skin = $('#play').dataset.skin = LINE[sk]; const li = (ic, n, v) => `<li><canvas data-s="${ic}" data-era="${sk}"></canvas><span>${n}</span><b>${v}</b></li>`;
    L.innerHTML = `<h2>Loadout</h2><ul>${[S.main, ...S.side, ...S.bot].map(i => li(ITEMS[i].icon, ITEMS[i].name, S.lv[i])).join('')}</ul>`;
    const s = Object.keys(G.supers); R.innerHTML = `<h2>Super weapons</h2>${s.length ? `<ul>${s.map(i => li(SUPERS[i].icon, SUPERS[i].name, 'I'.repeat(G.supers[i]))).join('')}</ul>` : '<p>Shoot down a gold pod.</p>'}${Object.keys(G.mods).length ? `<h2>Field mods</h2><ul>${Object.keys(G.mods).map(i => li(MODS[i].icon, MODS[i].name, '')).join('')}</ul>` : ''}`; paintSides(L); paintSides(R);
  };
  const paintSides = r => r.querySelectorAll('canvas').forEach(c => { if (!c.clientWidth) return; c.width = c.height = 64; const g = c.getContext('2d'); g.scale(2, 2); View.icon(g, Era(+c.dataset.era), c.dataset.s, 16, 16, 30); });
}
