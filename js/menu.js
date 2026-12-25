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
    const next = () => { if (my !== paintId) return; const c = slow.shift(); if (!c) return; const b = c.getBoundingClientRect(); if (b.width) { c.width = b.width * 2; c.height = b.height * 2; const g = c.getContext('2d'); g.scale(2, 2); const [ch, e] = c.dataset.p.split(':'), z = +c.dataset.z || 1; if (z > 1) { g.translate(b.width / 2, b.height / 2); g.scale(z, z); g.translate(-b.width / 2, -b.height / 2); } View.preview(g, b.width, b.height, ch, +e); } setTimeout(next, 0); }; setTimeout(next, 0);
  };
  Menu.paint = paint;

  // ---------- title ----------
  const fresh = Menu.fresh = () => !S.cleared && !S.bolts && !S.pixels && !Object.keys(S.base).length;
  const state = () => { if (!S.built) return `<div class="state"><span>${fresh() ? 'This game is not finished. Upgrade it until it is, then keep going.' : `Your game: version ${Build.version(S)}${S.pixels && Build.left(S).length ? '. <b>Upgrade ready</b>' : ''}`}</span></div>`; const low = Math.min(...Object.values(S.era)); return `<div class="state"><span class="track" aria-hidden="true">${ERA_NAMES.map((_, i) => `<i class="${i <= low ? 'on' : ''} ${i === low ? 'now' : ''}"></i>`).join('')}</span><span>Your game: ${ERA_NAMES[low]}${Menu.wants() ? '. <b>Upgrade ready</b>' : ''}</span></div>`; };
  Menu.title = () => {
    const e = skin(), el = $('#title'); el.dataset.skin = LINE[e]; el.hidden = false; $('#menu').hidden = true; $('#play').hidden = true;
    el.innerHTML = `<canvas id="hero"></canvas><div class="words"><h1 class="logo" aria-label="${NAME}"><span class="jp" lang="ja" aria-hidden="true">アップグレード</span>${NAME.split(' ').map((w, i) => `<span class="r${i + 1}" aria-hidden="true">${w}</span>`).join('')}</h1><p class="tag">${TAG}</p>${state()}<div class="btns"><button class="btn primary" id="go">${fresh() ? 'Start' : 'Continue'}</button><button class="btn" id="how">Controls</button>${Build.has('settings', S) ? '<button class="btn" id="opts">Settings</button>' : ''}</div></div>`;
    $('#go').onclick = on.go; $('#how').onclick = () => Menu.help(); if ($('#opts')) $('#opts').onclick = () => Menu.settings(); $('#go').focus({ preventScroll: true });
  };
  Menu.drawTitle = t => { const c = $('#hero'); if (!c || !Menu.ready || $('#title').hidden) return; const w = c.clientWidth, h = c.clientHeight, k = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * k)) c.width = Math.round(w * k); if (c.height !== Math.round(h * k)) c.height = Math.round(h * k); const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); const P = Era(skin()); if (P.title) P.title(g, w, h, t); };

  // ---------- hangar: a list and the details of the selected row. Every era lays the same parts out its own way (css/layout.css). ----------
  const TABS = { era: 'Upgrade game', play: 'Levels', arsenal: 'Arsenal', chassis: 'Chassis' }, sel = {};
  const KIND = { main: ['Main guns', 'carry one'], side: ['Side systems', () => `carry ${Game.stats(S).sides}`], bot: ['Helpers', 'carry two'] };
  const eq = id => S.main === id || S.side.includes(id) || S.bot.includes(id);
  const row = (k, ic, name, note, right, o = {}) => `<button class="row ${o.on ? 'on' : ''} ${o.locked ? 'locked' : ''}" data-row="${k}" aria-current="${sel[tab] === k}">${ic}<span class="nm">${name}</span><span class="nt">${note}</span><span class="rt">${right}</span></button>`;
  const ico = (n, e) => `<canvas class="ico" data-s="${n}"${e === undefined ? '' : ` data-era="${e}"`}></canvas>`;
  const group = (h, n) => `<h2 class="group">${h}${n ? ` <small>${n}</small>` : ''}</h2>`;
  // the unfinished game has one screen: the parts to add (buildui.js)
  function workshop(last) {
    const el = $('#menu'), f = document.activeElement, key = f && el.contains(f) ? f.dataset.k : null; tab = 'era'; el.dataset.skin = LINE[skin()]; el.dataset.tab = 'era'; el.hidden = false; $('#title').hidden = true; $('#play').hidden = true;
    el.innerHTML = `<header class="bar"><h1 class="logo">${NAME}</h1><div class="purse"><span class="coin" title="Pixels"><canvas data-s="pixel"></canvas>${fmt(S.pixels)}</span>${Build.has('settings', S) ? '<button class="btn" id="opts" data-k="opts">Settings</button>' : ''}</div></header>${Shop.html(S, { on, finished: () => Menu.finished() })}`;
    if ($('#opts')) $('#opts').onclick = () => Menu.settings(true); paint(el); Shop.bind(k => workshop(k)); const b = last && $(`[data-add="${last}"]`); if (b) b.classList.add('new');
    const back = key && $(`#menu [data-k="${key}"]`), good = back && !back.disabled ? back : $('#menu .shop .btn.primary') || $('#menu .add:not([disabled])'); if (good) good.focus({ preventScroll: true });
  }
  Menu.garage = (t = tab, asked = false) => {
    if (!S.built) return workshop();
    if (!TABS[t] || (!asked && t !== tab && !Unlock.tab(t, S))) t = 'era'; const shut = !Unlock.tab(t, S); if (!shut && Unlock.fresh(t, S)) { Unlock.visit(t, S); on.saved(); } const el = $('#menu'), same = tab === t && $(t === 'era' ? '.upg' : shut ? '.shut' : '#list'), top = same && t !== 'era' && !shut ? $('#list').scrollTop : 0, utop = same && t === 'era' ? $('.upg').scrollTop : 0, f = document.activeElement, key = f && el.contains(f) ? f.dataset.k || (f.dataset.row && 'row:' + f.dataset.row) || (f.dataset.tab && 'tab:' + f.dataset.tab) : null; tab = t;
    if (!sel.play || !same) sel.play = String(Math.min(9, S.cleared)); sel.arsenal = sel.arsenal || S.main; sel.chassis = sel.chassis || 'hull';
    el.dataset.skin = LINE[skin()]; el.dataset.tab = t; el.hidden = false; $('#title').hidden = true; $('#play').hidden = true; const next = Math.min(9, S.cleared), offer = offerOf(S);
    el.innerHTML = `<header class="bar"><h1 class="logo">${NAME}</h1><div class="purse"><span class="coin" title="Bolts"><canvas data-s="bolt"></canvas>${fmt(S.bolts)}</span><span class="coin" title="Pixels"><canvas data-s="pixel"></canvas>${fmt(S.pixels)}</span><button class="btn" id="opts" data-k="opts">Settings</button><claude-share></claude-share></div></header>
      <nav class="tabs"><div class="tabset" role="tablist">${Object.entries(TABS).map(([k, v]) => `<button class="tab ${Unlock.tab(k, S) ? '' : 'closed'}" role="tab" data-tab="${k}" aria-selected="${k === t}">${v}${k === 'era' && offer.count ? `<b class="badge" aria-label="${offer.count} parts can be upgraded">${offer.count}</b>` : k !== t && Unlock.fresh(k, S) ? '<b class="badge">New</b>' : ''}</button>`).join('')}</div><button class="btn primary launch" data-fly="${next}" data-k="launch">Launch level ${next + 1}</button></nav>${t === 'era' ? '' : nextUp(offer)}
      ${t === 'era' ? Upgrade.html(S, { on, upAll, upgrade }) : shut ? `<div class="shut"><canvas data-s="${Unlock.icon(Unlock.gate(t))}"></canvas><h2>${t === 'play' ? 'Level replay' : TABS[t]}</h2><p>${Unlock.when(Unlock.gate(t))}</p></div>` : `<div class="hub"><div class="list" id="list">${t === 'play' ? levels() : t === 'arsenal' ? kinds() : shop('chassis')}</div><section class="detail" id="detail" aria-live="polite"></section></div>`}`;
    if (t === 'era') { $('.upg').scrollTop = utop; Upgrade.bind(() => Menu.garage()); } else if (!shut) { $('#list').scrollTop = top; detail(); } $$('.tab').forEach(b => b.onclick = () => { on.sfx('click'); Menu.garage(b.dataset.tab, true); }); $('#opts').onclick = () => Menu.settings(true);
    $$('#menu [data-row]').forEach(b => { b.onclick = e => { if (e.detail === 0 && sel[tab] === b.dataset.row) { const a = $('#detail .btn.primary:not([disabled])'); if (a) a.click(); return; } pick(b); on.sfx('click'); }; b.onfocus = () => { if (b.matches(':focus-visible')) pick(b); }; });
    $$('#menu .launch').forEach(b => b.onclick = () => on.fly(+b.dataset.fly)); const nu = $('#nextup'); if (nu) nu.onclick = () => { if (offer.kind === 'all') return upAll(); Upgrade.pick(offer.kind === 'part' ? offer.c : 'all'); on.sfx('click'); Menu.garage('era'); }; $$('[data-rank]').forEach(b => b.onclick = () => { S.rank = +b.dataset.rank; on.saved(); Menu.garage(); }); paint(el);
    const back = key && (key.startsWith('row:') ? $(`[data-row="${key.slice(4)}"]`) : key.startsWith('tab:') ? $(`[data-tab="${key.slice(4)}"]`) : $(`#menu [data-k="${key}"]`)), good = back && !back.disabled ? back : $('#menu [aria-current=true]'); if (good && !same && t !== 'era') good.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (good && (key || !same)) good.focus({ preventScroll: true });
  };
  // the groups that are open, then one line for the next one
  const kinds = () => { const k = Object.keys(KIND), open = k.filter(q => Unlock.has(q, S)), next = k.find(q => !open.includes(q)); return open.map(q => group(KIND[q][0], typeof KIND[q][1] === 'function' ? KIND[q][1]() : KIND[q][1]) + shop(q)).join('') + (next ? `${group(KIND[next][0])}<p class="later">${Unlock.when(next)}</p>` : ''); };
  // the way to the next look, on every tab: what it is, how far off, and the button that does it
  const goal = o => o.kind === 'free' ? `Clear level 1 and the whole game goes to ${o.name}, free` : o.kind === 'all' ? `Upgrade everything to ${o.name}` : `Next look: ${o.name}`;
  const meter = o => `<span class="meter" role="img" aria-label="${o.held} of ${o.need} pixels"><i style="width:${Math.min(100, o.held / (o.need || 1) * 100)}%"></i></span>`;
  const nextUp = o => o.kind === 'done' ? '' : `<button class="nextup is-${o.kind}" id="nextup" data-k="nextup"><span class="looks"><canvas data-p="mech:${S.show.mech}" data-z="1.7"></canvas><b>to</b><canvas data-p="mech:${o.n}" data-z="1.7"></canvas></span><span class="say">${goal(o)}${Unlock.at(o.n, S).length ? `<small>Unlocks ${Unlock.names(o.n, S)}</small>` : ''}</span>${o.kind === 'free' || !o.need ? '' : `${meter(o)}<span class="price"><canvas data-s="pixel"></canvas>${o.kind === 'all' ? o.need : `${fmt(o.held)} of ${o.need}`}</span>`}<span class="do">${o.kind === 'all' ? 'Upgrade' : o.kind === 'part' ? 'Upgrade a part' : 'Look'}</span></button>`;
  Menu.wants = () => !!S.built && ['all', 'part'].includes(offerOf(S).kind);
  function pick(b) { if (sel[tab] === b.dataset.row) return; sel[tab] = b.dataset.row; $$('#menu [data-row]').forEach(q => q.setAttribute('aria-current', q === b)); detail(); paint($('#detail')); }

  const levels = () => (S.maxRank ? `<div class="chips">${['Normal', 'Overclocked', 'Overclocked II', 'Overclocked III'].slice(0, S.maxRank + 1).map((n, i) => `<button class="chip" data-rank="${i}" aria-pressed="${S.rank === i}">${n}</button>`).join('')}</div>` : '') + LEVELS.map((L, i) => {
    const open = i <= S.cleared, b = S.best[i + ':' + S.rank]; return row(String(i), ico(BOSSES[L.boss].model, S.show.enemies), `${i + 1}. ${THEMES[i].name}`, open ? (S.seen['b' + i] ? BOSSES[L.boss].name : 'Boss not met yet') : 'Locked', b ? `<b class="grade g${b.grade || 'C'}">${b.grade || 'C'}</b>` : '', { on: i === S.cleared, locked: !open });
  }).join('');
  const shop = kind => Object.entries(ITEMS).filter(([, i]) => i.kind === kind).map(([id, it]) => { const n = S.lv[id] || 0, cap = capOf(id); return row(id, ico(it.icon), it.name, kind !== 'chassis' && eq(id) ? 'Equipped' : n ? '' : 'Not owned', lvl(n, cap) + (n < cap ? `<span class="${S.bolts >= priceOf(S, id) ? '' : 'short'}">${price(priceOf(S, id), 'bolt')}</span>` : '<span class="full">Full</span>'), { on: kind !== 'chassis' && eq(id), locked: !n && kind !== 'chassis' }); }).join('');
  const floor = () => Math.min(...Object.values(S.era)), allCost = n => Object.values(S.era).filter(v => v < n).length * ERA_COST[n];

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
    const it = ITEMS[id], n = S.lv[id] || 0, cap = capOf(id), p = priceOf(S, id), can = S.bolts >= p, on1 = eq(id), dl = n < cap ? change(id) : '', gear = it.kind !== 'chassis';
    h = `<div class="art"><canvas data-s="${it.icon}"></canvas></div><div class="txt"><h2>${it.name}</h2>${lvl(n, cap)}<p>${it.d}</p>${it.max && n < cap ? `<p>${it.max}</p>` : ''}${dl ? `<dl class="rows">${dl}</dl>` : ''}</div>
      <div class="act">${n < cap ? `<button class="btn primary" data-k="act" id="act" ${can ? '' : 'disabled'}>${can ? (n ? 'Upgrade' : 'Buy') : `Need ${fmt(p - S.bolts)} more`} ${price(p, 'bolt')}</button>` : '<span>Fully upgraded</span>'}${n && gear ? `<button class="btn" data-k="equip" id="equip" aria-pressed="${on1}" ${on1 && it.kind === 'main' ? 'disabled' : ''}>${on1 ? (it.kind === 'main' ? 'Equipped' : 'Unequip') : 'Equip'}</button>` : ''}</div>`;
    d.innerHTML = h; const a = $('#act'), q = $('#equip'); if (a) a.onclick = () => buy(id); if (q) q.onclick = () => equip(id);
  }
  function buy(id) { const p = priceOf(S, id), it = ITEMS[id]; if (S.bolts < p || (S.lv[id] || 0) >= capOf(id)) return on.sfx('deny'); S.bolts -= p; const first = !S.lv[id]; S.lv[id] = (S.lv[id] || 0) + 1; if (first) { if (it.kind === 'main') S.main = id; if (it.kind === 'side' && S.side.length < Game.stats(S).sides) S.side.push(id); if (it.kind === 'bot' && S.bot.length < 2) S.bot.push(id); } on.sfx('buy'); on.saved(); Menu.garage(); const r = $(`[data-row="${id}"]`); if (r) r.classList.add('bought'); $('#detail').classList.add('bought'); }
  function equip(id) { const k = ITEMS[id].kind; if (k === 'main') S.main = id; else { const l = S[k], max = k === 'side' ? Game.stats(S).sides : 2, i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else { l.push(id); while (l.length > max) l.shift(); } } on.sfx('click'); on.saved(); Menu.garage(); }
  const LIVE = ['mech', 'enemies', 'bullets', 'effects', 'world', 'hud']; // these can be seen changing in a running game; menus and sound cannot
  function upgrade(c) {
    const n = S.era[c] + 1, from = { ...S.show }, was = Unlock.stage(S); if (n > TOP || S.pixels < ERA_COST[n]) return on.sfx('deny'); S.pixels -= ERA_COST[n]; S.era[c] = S.show[c] = n; on.sfx('upgrade'); on.look();
    const done = floor() >= n ? `${bonus(n)} ${Unlock.news(was, Unlock.stage(S))}`.trim() : ''; on.saved(); if (LIVE.includes(c)) on.reveal({ from, to: { ...S.show }, step: n, title: `${CHANNELS[c].name}: ${ERA_NAMES[n]}`, note: done, quick: true }); else { Menu.garage(); stamp(CHANNELS[c].name, ERA_NAMES[n], n); if (done) setTimeout(() => Menu.dialog(`<h2>${ERA_NAMES[n]} complete</h2><p>${done}</p><div class="btns"><button class="btn primary" data-close>Continue</button></div>`), 1500); }
  }
  const bonus = n => { S.bolts += 400 * n; return `Every part redrawn. ${fmt(400 * n)} bolts.`; };
  // raise everything to the next step in one go
  Menu.raise = n => { const from = { ...S.show }; for (const c in S.era) if (S.era[c] < n) { S.era[c] = n; S.show[c] = n; } on.look(); on.saved(); return { from, to: { ...S.show }, step: n, title: ERA_NAMES[n] }; };
  const gift = () => { const was = Unlock.stage(S), r = Menu.raise(1); on.reveal({ ...r, note: `${Unlock.news(0, Math.max(1, was))} The first upgrade is free. Pixels buy the next.`, free: true }); };
  function upAll() { if (Unlock.owed(S)) return gift(); const n = floor() + 1, was = Unlock.stage(S), cost = allCost(n); if (n > TOP || S.pixels < cost) return on.sfx('deny'); S.pixels -= cost; const b = bonus(n), r = Menu.raise(n); on.reveal({ ...r, note: `${b} ${Unlock.news(was, Unlock.stage(S))}`.trim() }); }
  Menu.canRaise = () => floor() < TOP && S.pixels >= allCost(floor() + 1);
  function stamp(a, b, n) { const e = $('#stamp'); e.dataset.skin = LINE[n]; e.innerHTML = `<div class="stamp-in"><h2 class="logo">${a}</h2><p>now in ${b}</p></div>`; e.hidden = false; e.classList.remove('run'); void e.offsetWidth; e.classList.add('run'); clearTimeout(stamp.t); stamp.t = setTimeout(() => { e.hidden = true; }, 1500); }

  // ---------- dialogs ----------
  Menu.dialog = (html, sk = skin()) => { const v = $('#veil'); v.dataset.skin = LINE[sk]; v.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">${html}</div>`; v.hidden = false; const c = v.querySelectorAll('[data-close]'); c.forEach(b => b.onclick = Menu.close); paint(v); const f = v.querySelector('.btn.primary') || v.querySelector('button'); if (f) f.focus({ preventScroll: true }); };
  Menu.close = () => { $('#veil').hidden = true; }; Menu.isOpen = () => !$('#veil').hidden;
  Menu.help = () => Menu.dialog(`<h2>Controls</h2><dl class="rows"><dt>Move</dt><dd>Arrows, WASD, mouse, drag or stick</dd>${Build.has('dash', S) ? '<dt>Dash through bullets</dt><dd>Space, click, second finger or A</dd>' : ''}${Build.has('bomb', S) ? '<dt>Bomb</dt><dd>X, right click or B</dd>' : ''}<dt>Move slowly</dt><dd>Hold Shift or a trigger</dd><dt>Pause</dt><dd>Esc, P or Start</dd></dl><p>Guns fire on their own. Only the small core in your chest can be hit.</p><div class="btns"><button class="btn primary" data-close>OK</button></div>`);
  Menu.settings = (inGarage, back) => {
    const o = S.opt; Menu.dialog(`<h2>Settings</h2><div class="field"><label for="o-music">Music</label><input id="o-music" type="range" min="0" max="1" step=".05" value="${o.music}"></div><div class="field"><label for="o-sfx">Sound effects</label><input id="o-sfx" type="range" min="0" max="1" step=".05" value="${o.sfx}"></div><div class="field"><label for="o-shake">Screen shake</label><input id="o-shake" type="checkbox" ${o.shake ? 'checked' : ''}></div>
      <div class="field"><span>Difficulty</span><span class="chips">${['Relaxed', 'Normal', 'Brutal'].map((n, i) => `<button class="chip" data-diff="${i}" aria-pressed="${(o.diff ?? 1) === i}">${n}</button>`).join('')}</span></div><div class="btns"><button class="btn primary" id="ok">Done</button><button class="btn" id="keys">Controls</button>${back || inGarage ? '' : '<button class="btn" id="labgo3">Test lab</button>'}${inGarage && !back ? '<button class="btn" id="home">Main menu</button>' : ''}${back ? '' : '<button class="btn" id="wipe">Erase save</button>'}</div><p class="credit">Some instruments: FluidR3 GM by Frank Wen (CC BY 3.0) and VCSL (CC0).</p>`);
    $('#o-music').oninput = e => { o.music = +e.target.value; on.volume(); }; $('#o-sfx').oninput = e => { o.sfx = +e.target.value; on.volume(); }; $('#o-shake').onchange = e => { o.shake = e.target.checked; };
    $$('[data-diff]').forEach(b => b.onclick = () => { o.diff = +b.dataset.diff; $$('[data-diff]').forEach(q => q.setAttribute('aria-pressed', q === b)); }); $('#ok').onclick = () => { on.saved(); Menu.close(); if (back) back(); };
    $('#keys').onclick = () => { Menu.help(); $('#veil [data-close]').onclick = () => Menu.settings(inGarage, back); }; const lb = $('#labgo3'), hm = $('#home'); if (lb) lb.onclick = on.lab; if (hm) hm.onclick = on.home; const w = $('#wipe'); if (w) w.onclick = () => { if (w.dataset.sure) { on.erase(); Menu.close(); } else { w.dataset.sure = 1; w.textContent = 'Erase all progress?'; } };
  };
  Menu.pause = () => { Menu.dialog(`<h2>Paused</h2>${Game.G && Game.G.need ? `<p>Pixels: ${Game.G.held + Game.G.pixels} of ${Game.G.need} for ${offerOf(S).name}</p>` : ''}<div class="btns"><button class="btn primary" id="res">Resume</button><button class="btn" id="re">Restart level</button>${Build.has('settings', S) ? '<button class="btn" id="set">Settings</button>' : ''}<button class="btn" id="quit">${S.built ? 'Quit to hangar' : 'Quit to upgrades'}</button></div>`); $('#res').onclick = on.resume; $('#re').onclick = on.restart; if ($('#set')) $('#set').onclick = () => Menu.settings(false, Menu.pause); $('#quit').onclick = on.quit; };
  const armed = go => { const bs = $$('#veil .btn'); bs.forEach(b => { b.disabled = true; b.onclick = go[b.id]; }); setTimeout(() => { bs.forEach(b => b.disabled = false); if (bs[0] && bs[0].isConnected) bs[0].focus({ preventScroll: true }); }, 700); }; // a finger still on the dash key should not press this
  Menu.protoResult = (G, r) => {
    const left = Build.left(S).length, say = r.boss ? 'The boss dropped enough pixels for everything that is missing.' : !r.win ? 'You keep every pixel.' : Build.has('boss', S) ? '' : 'That is the whole game so far. It has no boss yet.', up = S.pixels && left;
    Menu.dialog(`<h2>${r.boss ? 'Boss destroyed' : r.win ? 'Level clear' : 'Shot down'}</h2><p>${say}</p><dl class="rows">${Build.has('score', S) ? `<dt>Score</dt><dd>${fmt(G.score)}</dd><dt>Longest chain</dt><dd>${G.chainMax}</dd><dt>Hits taken</dt><dd>${G.hits}</dd>` : ''}<dt>Pixels</dt><dd class="price">+${G.pixels} <canvas data-s="pixel"></canvas></dd></dl><div class="btns">${up ? '<button class="btn primary" id="gar">Upgrade game</button>' : ''}${r.boss ? '' : `<button class="btn ${up ? '' : 'primary'}" id="again">${r.win ? 'Play again' : 'Try again'}</button>`}</div>`);
    armed({ gar: () => on.toGarage('era'), again: () => on.fly(0) });
  };
  // every part is in and the first boss is beaten: the eras open
  Menu.finished = G => {
    Menu.dialog(`<h2>Version 1.0</h2><p>${G ? 'The boss is destroyed and every part is in. ' : ''}Your game is complete. From here you upgrade how it looks and sounds, one era at a time.</p><p>First comes ${ERA_NAMES[1]}, ${ERA_YEARS[1]}. It is free, and it opens the Arsenal.</p><div class="btns"><button class="btn primary" id="next">Upgrade to ${ERA_NAMES[1]}</button></div>`); armed({ next: gift });
  };
  Menu.result = (G, r) => {
    const win = r.win, n = G.li + 1, last = n === 10, first = r.free, o = offerOf(S), spend = first || Menu.wants() || Object.keys(ITEMS).some(i => Unlock.has(ITEMS[i].kind, S) && (S.lv[i] || 0) < capOf(i) && S.bolts >= priceOf(S, i));
    const part = !first && o.kind === 'part' ? [['part', 'Upgrade one part']] : []; const A = first ? ['next', 'Upgrade the game, free'] : o.kind === 'all' ? ['up', `Upgrade game to ${o.name}`] : win && !last && !spend ? ['fly', `Level ${n + 1}`] : win ? ['gar', 'Hangar'] : ['again', 'Try again'], B = [...part, ['gar', 'Hangar'], ...(win && !last ? [['fly', `Level ${n + 1}`]] : []), ['again', win ? 'Play again' : 'Try again']].filter(q => q[0] !== A[0] && !first);
    Menu.dialog(`<div class="verdict"><h2>${win ? (last ? 'System restored' : 'Level clear') : 'Shot down'}</h2>${win ? `<b class="grade g${r.grade}" aria-label="Rank ${r.grade}">${r.grade}</b>` : ''}</div><p>${win ? (last ? `Omega Build is deleted. ${r.newRank ? 'Overclocked levels are open: tougher enemies, more bolts.' : ''}` : `${BOSSES[G.L.boss].name} destroyed.${r.best ? ' New best rank.' : ''}`) : `You keep ${Math.round(G.st.keep * 100)}% of your bolts and every pixel.`}</p>
      <dl class="rows"><dt>Score</dt><dd>${fmt(G.score)}</dd><dt>Longest chain</dt><dd>${G.chainMax}</dd><dt>Hits taken</dt><dd>${G.hits}</dd>${win ? `<dt>Clear bonus${G.flawless ? ', no hits taken' : ''}</dt><dd>${fmt(G.bonus)}</dd>` : ''}<dt>Bolts</dt><dd class="price">+${fmt(r.bolts)} <canvas data-s="bolt"></canvas></dd><dt>Pixels</dt><dd class="price">+${G.pixels} <canvas data-s="pixel"></canvas></dd></dl>${first ? `<p class="goal">Every part goes from Sketch to ${ERA_NAMES[1]}. It also unlocks ${Unlock.names(1, S)}.</p>` : o.need && o.kind !== 'free' ? `<div class="goal">${meter(o)}<span>${o.kind === 'all' ? `You have ${o.held} pixels. ${o.name} costs ${o.need}.` : `${o.need - o.held} more ${o.need - o.held === 1 ? 'pixel' : 'pixels'} for ${o.name}`}${Unlock.at(o.n, S).length ? ` It also unlocks ${Unlock.names(o.n, S)}.` : ''}</span></div>` : ''}${r.news ? `<p class="new">${r.news}</p>` : ''}
      <div class="btns"><button class="btn primary" id="${A[0]}">${A[1]}</button>${B.map(([i, t]) => `<button class="btn" id="${i}">${t}</button>`).join('')}${!win && r.falls >= 2 && (S.opt.diff ?? 1) > 0 ? '<button class="btn" id="easy">Try on Relaxed</button>' : ''}</div>`);
    const go = { next: gift, up: upAll, part: () => { Upgrade.pick(o.c); tab = ''; on.toGarage('era'); }, gar: () => on.toGarage(Menu.wants() ? 'era' : 'arsenal'), fly: () => on.fly(n), again: () => on.fly(G.li), easy: () => { S.opt.diff = 0; on.saved(); on.fly(G.li); } };
    armed(go);
  };

  // ---------- side panels while playing ----------
  Menu.sides = G => {
    const sk = S.show.hud, L = $('#left'), R = $('#right'); L.style.visibility = G.proto ? 'hidden' : ''; L.dataset.skin = R.dataset.skin = $('#play').dataset.skin = LINE[sk]; const li = (ic, n, v) => `<li><canvas data-s="${ic}" data-era="${sk}"></canvas><span>${n}</span><b>${v}</b></li>`;
    L.innerHTML = `<h2>Loadout</h2><ul>${[S.main, ...S.side, ...S.bot].map(i => li(ITEMS[i].icon, ITEMS[i].name, S.lv[i])).join('')}</ul>`;
    const s = Object.keys(G.supers); R.style.visibility = G.proto ? 'hidden' : s.length || Object.keys(G.mods).length ? '' : 'hidden'; R.innerHTML = `${s.length ? '<h2>Super weapons</h2>' : ''}${s.length ? `<ul>${s.map(i => li(SUPERS[i].icon, SUPERS[i].name, 'I'.repeat(G.supers[i]))).join('')}</ul>` : ''}${Object.keys(G.mods).length ? `<h2>Field mods</h2><ul>${Object.keys(G.mods).map(i => li(MODS[i].icon, MODS[i].name, '')).join('')}</ul>` : ''}`; paintSides(L); paintSides(R);
  };
  const paintSides = r => r.querySelectorAll('canvas').forEach(c => { if (!c.clientWidth) return; c.width = c.height = 64; const g = c.getContext('2d'); g.scale(2, 2); View.icon(g, Era(+c.dataset.era), c.dataset.s, 16, 16, 30); });
}
