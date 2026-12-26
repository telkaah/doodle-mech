// The "Upgrade game" tab: pick a part and an era, see old and new in one picture, press one button.
const Upgrade = {};
{
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], fmt = n => n.toLocaleString('en-US'), K = Object.keys(CHANNELS), nb = i => `<span class="nb">${ERA_NAMES[i]}</span>`, year = i => ERA_YEARS[i] === 'Now' ? 'today' : ERA_YEARS[i] === 'Page one' ? 'page one' : ERA_YEARS[i];
  let S, on, act, of = 'all', stop = null, cut = .5, mode = 0;
  const floor = () => Math.min(...K.map(c => S.era[c])), allCost = n => K.filter(c => S.era[c] < n).length * ERA_COST[n], have = () => of === 'all' ? floor() : S.era[of], shown = () => of !== 'all' ? S.show[of] : K.every(c => S.show[c] === S.show.mech) ? S.show.mech : -1;
  // eras beyond the next one stay a surprise: no picture, no preview
  const rest = () => have() < TOP ? have() + 1 : shown() < 0 ? TOP : shown(); // the era a newly picked part opens on
  const target = () => of === 'all' ? Object.fromEntries(K.map(c => [c, stop === floor() + 1 ? (S.era[c] < stop ? stop : S.show[c]) : stop])) : { ...S.show, [of]: stop }, same = () => { const t = target(); return K.every(c => t[c] === S.show[c]); };
  const stage = () => Math.min(2, Math.max(...K.map(c => S.era[c]))); // 0 nothing upgraded yet, 1 only the first era, 2 the full screen
  const held = (c, h) => c === 'hud' ? Array.from({ length: h }, (_, i) => CHANNELS.hud.perk(i + 1)) : [CHANNELS[c].perk(h)], bonuses = (c, h) => held(c, h).map(p => `Bonus now: ${p}`);
  const owed = () => Unlock.owed(S), waiting = () => !S.cleared; // the first step is a gift for clearing level 1

  // ---------- every sentence of the screen, for every state ----------
  function words() {
    const all = of === 'all', who = all ? 'everything' : CHANNELS[of].name, Who = all ? 'Everything' : who, h = have(), n = stop, E = nb(n), w = { h: `${Who} in ${E}`, p: [], btn: '', price: 0, off: true, note: '', got: null, list: null, news: [] };
    if (n === h + 1) {
      const cost = owed() ? 0 : all ? allCost(n) : ERA_COST[n], ahead = all ? K.filter(c => S.era[c] >= n) : [], free = waiting(), ends = !all && K.every(c => c === of || S.era[c] >= n);
      w.btn = all ? `Redraw everything in ${E}` : of === 'sound' ? `Remake the sound in ${E}` : of === 'menu' || of === 'hud' ? `Redraw the ${of === 'hud' ? 'HUD' : 'menus'} in ${E}` : `Redraw the ${who.toLowerCase()} in ${E}`; w.price = free ? 0 : cost; w.off = free || S.pixels < cost; if (all || ends) w.news = Unlock.at(n, S);
      if (all) {
        if (free || K.every(c => S.era[c] === 1)) w.p.push(`Pixels redraw the game itself. ${stage() ? 'Take everything at once or pick one part.' : 'You collect them in the levels.'}`); else if (!ahead.length) w.p.push('All eight parts change at once.');
        if (ahead.length) w.p.push(`${ahead.length < 3 ? ahead.map(c => CHANNELS[c].name).join(' and ') : ahead.length + ' parts'} ${ahead.length === 1 ? 'is' : 'are'} already there, so this costs ${cost} instead of ${ERA_COST[n] * 8}.`);
        w.list = [`Bonuses in ${E}`, [...(free ? [] : [`${fmt(ERA_BONUS * n)} bolts, once`]), ...K.filter(c => S.era[c] < n).map(c => CHANNELS[c].perk(n))]];
      } else { w.p.push(CHANNELS[of].perk(n)); w.list = ['This part', [CHANNELS[of].d, ...(h ? bonuses(of, h) : []), ...(ends ? [`This finishes ${E}: ${fmt(ERA_BONUS * n)} bolts`] : [])]]; }
      if (free) w.note = 'Free when you clear level 1.'; else if (owed()) w.note = 'The first one is free.'; else if (!w.off) w.note = `You have ${S.pixels} pixel${S.pixels === 1 ? '' : 's'}. ${S.pixels - cost ? `${S.pixels - cost} will be left.` : 'This uses all of them.'}`;
      else { w.got = S.pixels / cost; const one = Math.min(...K.filter(c => S.era[c] < TOP).map(c => ERA_COST[S.era[c] + 1])); w.note = all && S.pixels >= one ? `You have ${S.pixels} of ${cost}, enough to redraw one part. Pick one in the list.` : `You have ${S.pixels} of ${cost}. Elites and bosses drop pixels.`; }
    } else {
      const now = shown() === n; w.btn = now ? 'Shown now' : `Show ${who} in ${E}`; w.off = now;
      w.p.push(h === TOP && n === TOP ? (all ? 'Every part is finished. Press any era to see the game in it.' : `${who} is finished.`) : now ? (all ? 'The game looks and sounds like this now.' : 'This is what you have now.') : `Free. You keep ${all ? 'every bonus' : 'the bonus'}.`);
      if (h) w.list = all ? ['Your bonuses', K.flatMap(c => S.era[c] ? held(c, S.era[c]) : [])] : ['This part', [CHANNELS[of].d, ...bonuses(of, h)]];
    }
    if (all && n === h + 1 && (w.news.length || stage() < 2)) w.list = stage() ? [`Also in ${E}`, [`${fmt(ERA_BONUS * n)} bolts, once`, 'The next bonus for every part']] : null;
    w.newest = K.some(c => S.show[c] !== S.era[c]); return w;
  }
  const tag = i => { const h = have(), k = of === 'all' && i > h ? K.filter(c => S.era[c] >= i).length : 0, u = i > h && of === 'all' ? Unlock.at(i, S).length : 0, some = k ? `${k} of 8` : ''; return i === shown() ? 'Shown now' : i === h + 1 ? (some ? `Next, ${some}` : 'Next') : some || (u ? `${u} unlock${u > 1 ? 's' : ''}` : ''); };

  // ---------- the picture: six layers of one frozen moment (tools/stage.js), each taken from the era its part is in ----------
  const AIM = { mech: [522, 2.3], enemies: [345, 1.5], bullets: [430, 1.3] }, LAY = ['world', 'enemies', 'effects', 'mech', 'bullets'], IMG = {}; // a small part is shown larger: [middle, zoom]
  const img = f => IMG[f] || (IMG[f] = Object.assign(new Image(), { src: 'img/' + f, onload: () => draw() }));
  function compose(g, w, h, show) { // the game is 480 wide; the frame shows as much height as it has, and the HUD is pinned to its top and foot
    const [cy, z] = AIM[of] || [430, 1], k = w / 480, vh = Math.min(720, h / k), y0 = clamp(cy - vh / z / 2, 0, 720 - vh / z), pic = ch => { const i = img(`${ch}-${LINE[show[ch]]}.webp`); g.imageSmoothingEnabled = ![1, 2, 3].includes(LINE[show[ch]]) || k * z < 1; return i.naturalWidth ? i : null; };
    if (of === 'menu') { const i = img(`menu-${LINE[show.menu]}.jpg`); if (i.naturalWidth) { const s = Math.max(w / i.naturalWidth, h / i.naturalHeight); g.drawImage(i, 0, 0, w / s, h / s, 0, 0, w, h); } return; }
    if (of === 'sound') { const e = Era(show.sound); View.preview(g, w, h, 'sound', show.sound, e); return; }
    for (const ch of LAY) { const i = pic(ch); if (i) g.drawImage(i, -(240 - 240 / z) * k * z, -y0 * k * z, 480 * k * z, 720 * k * z); }
    const i = z === 1 && pic('hud'), q = vh / 2; if (i) { const s = i.naturalHeight / 720; g.drawImage(i, 0, 0, 480 * s, q * s, 0, 0, w, q * k); g.drawImage(i, 0, (720 - q) * s, 480 * s, q * s, 0, q * k, w, q * k); }
  }
  function draw() {
    const c = $('#pic canvas'); if (!c || !S) return; const b = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!b.width) return; c.width = b.width * d; c.height = b.height * d; const g = c.getContext('2d'), w = b.width, h = b.height; g.scale(d, d);
    compose(g, w, h, S.show); if (!same()) { const x = w * cut; g.save(); g.beginPath(); g.rect(x, 0, w - x, h); g.clip(); g.clearRect(x, 0, w - x, h); compose(g, w, h, target()); g.restore(); if (cut > 0 && cut < 1) { g.fillStyle = '#fff'; g.fillRect(x - 1.5, 0, 3, h); g.beginPath(); g.arc(x, h - 16, 12, 0, 7); g.fill(); g.fillStyle = '#111'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 9, h - 16); g.lineTo(x + s * 3, h - 21); g.lineTo(x + s * 3, h - 11); g.fill(); } } }
    const st = img('strip.webp'); if (!st.naturalWidth) return; const f = floor() + 1, cell = (g, i, w, h) => { const a = w / h, sh = Math.min(80, 160 / a), sw = sh * a; g.drawImage(st, i * 160 + (160 - sw) / 2, (80 - sh) / 2, sw, sh, 0, 0, w, h); };
    const me = $('.upg canvas.whole'); if (me) { me.width = me.height = 72; cell(me.getContext('2d'), shown() < 0 || of !== 'all' ? floor() : shown(), 72, 72); }
    $$('.stop').forEach(q => { const c = q.firstChild, i = +q.dataset.stop; const b = c.getBoundingClientRect(); c.width = b.width * 2; c.height = b.height * 2; if (i <= Math.max(f, have() + 1)) cell(c.getContext('2d'), i, c.width, c.height); });
  }
  addEventListener('resize', draw);

  // ---------- markup ----------
  const price = n => `<span class="price"><canvas data-s="pixel" role="img" aria-label="pixels:"></canvas>${n}</span>`;
  let tabbing = false; addEventListener('keydown', e => { if (e.key === 'Tab') { tabbing = true; setTimeout(() => { tabbing = false; }); } }, true); // arrows and gamepad pick what they reach; Tab only passes by, or it would change what the buy button buys
  Upgrade.open = () => { stop = null; Upgrade.left = null; }; // coming to the screen: the next era is up, not the one looked at last time
  Upgrade.pick = c => { of = c || 'all'; stop = null; };
  Upgrade.html = (s, hooks) => {
    S = s; on = hooks.on; act = hooks; if (stop === null) stop = rest(); const w = words(), still = same(), mixed = K.every(q => S.show[q] === S.show.mech) ? ERA_NAMES[S.show.mech] : 'Mixed eras';
    return `<div class="upg stage${stage()}${w.off && of === 'all' ? ' short' : ''}"><div class="eras" role="group" aria-label="Eras">${ERA_NAMES.map((n, i) => `<button class="stop ${i > have() + 1 ? 'later' : ''}" ${i > have() + 1 ? 'disabled' : ''} data-stop="${i}" data-k="stop${i}" aria-pressed="${i === stop}"><canvas></canvas><b>${n}</b><i>${year(i)[0].toUpperCase() + year(i).slice(1)}</i><em>${tag(i)}</em></button>`).join('')}</div>
      ${stage() ? `<div class="parts" role="group" aria-label="Parts of the game">${['all', ...K].map(c => { const all = c === 'all', h = all ? floor() : S.era[c], cost = h < TOP ? (all ? allCost(h + 1) : ERA_COST[h + 1]) : 0, free = waiting(); return `<button class="part" data-part="${c}" data-k="part-${c}" aria-current="${of === c}">${all ? '<canvas class="ic whole"></canvas>' : `<canvas class="ic" data-s="${CHANNELS[c].icon}"></canvas>`}<span class="nm">${all ? 'Everything' : CHANNELS[c].name}</span><span class="nt">${all ? mixed : ERA_NAMES[S.show[c]]}</span><span class="rt ${S.pixels < cost ? 'short' : ''}">${h === TOP ? 'Finished' : free ? '' : price(cost)}</span></button>`; }).join('')}</div>` : ''}
      <div class="look"><div class="cap"><span>Now: ${shown() < 0 ? 'mixed eras' : ERA_NAMES[shown()]}</span>${still ? '' : `<span>${ERA_NAMES[stop]}, ${year(stop)}</span>`}</div><button class="pic" id="pic" data-k="pic" aria-label="${still ? 'Picture of the game now' : `Compare now with ${ERA_NAMES[stop]}`}"><canvas></canvas></button><div class="foot">${of === 'sound' ? `<div class="hear">${[...new Set([S.show.sound, stop])].filter(n => n <= have() + 1).map(n => `<button class="chip" data-k="hear${n}" data-hear="${n}">Play ${ERA_NAMES[n]}</button>`).join('')}</div>` : still ? '<span></span>' : '<p class="tip">Drag or press the picture to compare.</p>'}</div></div>
      <div class="upside"><section class="deal" aria-live="polite"><h2>${w.h}</h2>${w.p.map(p => `<p>${p}</p>`).join('')}${w.news.length ? `<div class="news"><h3>Unlocks</h3><ul>${w.news.map(u => `<li><canvas data-s="${u.icon}"></canvas><b>${u.name}</b><span>${u.d}</span></li>`).join('')}</ul></div>` : ''}<button class="btn ${w.off ? '' : 'primary'}" id="act" data-k="act" ${w.off ? 'disabled' : ''}><span>${w.btn}</span> ${w.price ? price(w.price) : ''}</button>${w.got === null ? '' : `<div class="meter"><i style="width:${w.got * 100}%"></i></div>`}${w.note ? `<p>${w.note}</p>` : ''}${w.newest ? '<button class="btn" id="newest" data-k="newest">Show the newest of everything</button>' : ''}</section>
        ${w.list ? `<section class="gain"><h3>${w.list[0]}</h3><ul>${w.list[1].map(l => `<li>${l}</li>`).join('')}</ul></section>` : ''}</div></div>`;
  };
  Upgrade.bind = again => { // again() redraws the hangar and keeps the focus
    const q = $('.eras'), s = $(`[data-stop="${stop}"]`), left = Upgrade.left; q.scrollLeft = left ?? s.offsetLeft - q.offsetLeft - q.clientWidth / 2 + s.offsetWidth / 2; q.onscroll = () => { Upgrade.left = q.scrollLeft; };
    const go = (b, fn) => { b.onclick = e => fn(e, true); b.onfocus = () => { if (!tabbing && b.matches(':focus-visible')) fn({}, false); }; }, turn = click => { cut = .5; mode = 0; if (click) on.sfx('click'); again(); };
    $$('[data-stop]').forEach(b => go(b, (e, click) => { if (stop === +b.dataset.stop) return; stop = +b.dataset.stop; turn(click); }));
    $$('[data-part]').forEach(b => go(b, (e, click) => { if (of === b.dataset.part) { if (e.detail === 0 && !$('#act').disabled) $('#act').focus(); return; } of = b.dataset.part; stop = rest(); Upgrade.left = null; turn(click); }));
    const p = $('#pic'); let moved = false; p.onpointerdown = e => { moved = false; p.setPointerCapture(e.pointerId); }; p.onpointermove = e => { if (!e.buttons) return; const b = p.getBoundingClientRect(); moved = true; cut = clamp((e.clientX - b.left) / b.width); draw(); }; p.onclick = () => { if (moved) return; mode = (mode + 1) % 3; cut = [.5, 0, 1][mode]; draw(); };
    $('#act').onclick = () => { const n = stop; if (n <= have()) { for (const c of of === 'all' ? K : [of]) S.show[c] = n; on.sfx('click'); on.saved(); on.look(); again(); return; } if (n !== have() + 1) return; const all = of === 'all'; stop = null; Upgrade.left = null; if (all) act.upAll(); else act.upgrade(of); };
    const nw = $('#newest'); if (nw) nw.onclick = () => { S.show = { ...S.era }; on.sfx('click'); on.saved(); on.look(); again(); };
    $$('[data-hear]').forEach(b => b.onclick = () => { if (on.hear) on.hear(+b.dataset.hear); }); draw();
  };
}
