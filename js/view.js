// Draws a frame of the game. Every channel asks its own era pack, so eras can be mixed freely.
const View = {};
{
  let S = null; const DOWN = Math.PI / 2;
  const eraOf = ch => Game.G && Game.G.eraOverride != null ? Game.G.eraOverride : S.show[ch];
  const E = ch => Era(eraOf(ch));

  // Build everything a level needs up front, a little per frame. Yields progress 0..1.
  View.warm = function* (li, save) {
    S = save; const jobs = [], over = BOSSES[LEVELS[li].boss].eras, eras = ch => over ? ERA_NAMES.map((_, i) => i) : [S.show[ch]], add = (ch, f) => eras(ch).forEach(n => jobs.push(() => f(Era(n))));
    add('world', p => p.warmWorld ? p.warmWorld(li) : p.world(li)); add('mech', p => { if (RIGS.mech) warmRig(p, 'mech'); else { const m = p.sprite('mech'); if (m.banks) for (let i = 0; i < 5; i++) m.banks[i]; } }); S.bot.forEach(b => add('mech', p => warmRig(p, 'bot_' + b)));
    const foes = new Set(['courier', BOSSES[LEVELS[li].boss].model]); LEVELS[li].waves.split('|').forEach(w => { const [t, f] = w.split(' '); if (FOES[t]) foes.add(t); if (t === 'mini') foes.add(f); if (t === 'snake') foes.add('snakehead').add('snakebody'); if (t === 'splitter') foes.add('splitling'); }); if (LEVELS[li].boss === 'hive') foes.add('dart').add('mine'); if (LEVELS[li].boss === 'mantis') foes.add('wasp');
    foes.forEach(f => add('enemies', p => warmRig(p, f))); for (const t in BULLET_TYPES) for (const c of Object.values(BULLET_COLORS)) add('bullets', p => p.bullet(t, c));
    Object.keys(MODELS).filter(n => n.startsWith('shot_') && !MODELS[n].limb).forEach(n => add('bullets', p => p.sprite(n))); [0, 1, 2].forEach(n => add('effects', p => p.boom(n))); ['bolt', 'bigbolt', 'pixel', 'capsule', 'repair'].forEach(n => add('effects', p => p.sprite(n)));
    for (let i = 0; i < jobs.length; i++) { jobs[i](); yield (i + 1) / jobs.length; }
  };

  View.icon = (ctx, pack, name, x, y, size) => { const b = MODELS[name].box, k = size / Math.max(b[2] - b[0], b[3] - b[1]); ctx.save(); ctx.translate(x, y); ctx.scale(k, k); drawSprite(ctx, pack.sprite(name), -(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2, { frame: 0 }); ctx.restore(); };

  View.draw = (g, save, time) => {
    S = save; const G = Game.G; if (!G) return; const p = G.p, t = G.t, mech = E('mech'), en = E('enemies'), bl = E('bullets'), fx = E('effects'), wo = E('world'), hud = E('hud').hud;
    g.save(); if (G.shake > .2 && S.opt.shake) g.translate((Math.random() - .5) * G.shake, (Math.random() - .5) * G.shake);
    const shift = (p.x - 240) / 240; drawWorld(g, wo, G.li, G.scroll, shift, t, wo.liveWorld ? { casters: casters(G, t), lights: lights(G) } : undefined); if (wo.shadows) shadows(g, wo, en, mech, G, t); wo.weather(g, G.li, t, G.scroll, shift); drawWorldOver(g, wo, G.li, G.scroll, shift);
    // enemies, ground ones first
    const foe = e => { if (e.delay > 0) return; actor(g, en, e, t, { t: t + e.seed, rot: e.rot || 0, flash: e.hit > 0 ? '#ffffff' : null, flashAmt: e.boss || e.mini ? .16 : .7, alpha: e.inv > 0 && e.boss && e.t > 2 ? .75 + .2 * Math.sin(t * 30) : undefined }); };
    for (const e of G.foes) if (e.D.ground) foe(e); flush(g, en, G);
    for (const m of G.marks) fx.danger(g, m, Math.min(1, m.t / m.wait), t, m.t > m.wait);
    for (const h of G.holes) hole(g, fx, h, t);
    // pickups
    for (const i of G.items) {
      if (i.kind === 'super') { const q = 1 + Math.sin(t * 5) * .06; fx.ring(g, i.x, i.y, 26 + (t * 30 + i.x) % 16, '#ffd23f', 1 - ((t * 30 + i.x) % 16) / 16); drawSprite(g, fx.sprite('capsule'), i.x, i.y, { scale: q, t }); View.icon(g, fx, SUPERS[i.id].icon, i.x, i.y, 26); hud.text(g, SUPERS[i.id].name, i.x, i.y + 34, 11, 'center', '#ffffff'); }
      else { const n = i.kind === 'bolt' ? (i.big ? 'bigbolt' : 'bolt') : i.kind; drawSprite(g, fx.sprite(n), i.x, i.y, { t, rot: MODELS[n].spin ? t * 3 + i.x : 0 }); }
    }
    // player fire
    for (const b of G.beams) fx.beam(g, b.x1, b.y1, b.x2, b.y2, b.w, b.color, t);
    for (const s of G.shots) drawSprite(g, bl.sprite(s.spr), s.x, s.y, { rot: Math.abs(s.rot) < .03 ? 0 : s.rot, scale: s.scale, t, alpha: s.spr === 'shot_pea' || s.spr === 'shot_tracer' || s.spr === 'shot_pellet' ? .62 : undefined });
    for (const d of G.debris) debris(g, en, d, t); for (const e of G.foes) if (!e.D.ground) foe(e); flush(g, en, G);
    for (const e of G.foes) for (const a of e.acts) charge(g, fx, e, a, t);
    if (S.era.hud >= 2) for (const e of G.foes) if (!e.boss && e.max > 40 && e.hp < e.max && e.delay <= 0) hud.bar(g, e.x - e.r, e.y - e.r - 10, e.r * 2, 3, e.hp / e.max, '#ff4a5c');
    player(g, G, mech, bl, fx, t);
    // effects
    if (G.kaiju) for (const k of G.kaiju) { const q = Math.min(1, k.t / .5), s = bl.sprite('shot_fist'); drawSprite(g, s, k.x, k.y - (1 - q * q) * 500, { rot: Math.PI, scale: 6, alpha: k.t > .5 ? 1 - (k.t - .5) * 4 : 1 }); }
    if (G.strikes) for (const k of G.strikes) fx.beam(g, k.x, -20, k.x, k.y, 20 * (1 - k.t / .24), '#ffb347', t);
    for (const b of G.booms) { const s = fx.boom(b.size), f = Math.floor(b.t * s.fps); if (f < s.frames.length) drawSprite(g, s, b.x, b.y, { frame: f }); }
    for (const s of G.sparks) fx.spark(g, s.x, s.y, s.size, s.color, 1 - s.t / s.life, s.rot);
    for (const r of G.rings) { const k = 1 - r.t / .45; fx.ring(g, r.x, r.y, r.r * (1 - k * k * .85), r.color, k); }
    for (const a of G.arcs) fx.bolt(g, a.pts, a.color, t);
    // enemy fire goes on top of everything
    for (const l of G.lasers) { if (l.x1 === undefined) continue; if (l.t < l.warn) fx.telegraph(g, l.x1, l.y1, l.x2, l.y2, l.w, l.t / l.warn); else if (l.life) fx.beam(g, l.x1, l.y1, l.x2, l.y2, l.w * Math.min(1, (l.t - l.warn) * 9, (l.warn + l.life - l.t) * 9 + .1), '#ff2f7d', t); }
    for (const b of G.bullets) { const s = bl.bullet(b.type, b.color); drawSprite(g, s, b.x, b.y, { t, rot: b.type === 'needle' || b.type === 'shard' || b.spin ? b.rot : 0 }); }
    if (S.era.hud >= 4 && G.state !== 'dead') for (const b of G.bullets) { const dx = p.x - b.x, dy = p.y - b.y, d = dx * dx + dy * dy; if (d < 8100 && b.vx * dx + b.vy * dy > 0 && Math.abs(dx * b.vy - dy * b.vx) / Math.hypot(b.vx, b.vy) < b.r + 6) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(b.x, b.y, b.r + 5, 0, TAU); g.stroke(); } }
    if (G.state !== 'dead' && (p.focus || S.era.hud >= 1)) { g.fillStyle = '#1a0f22'; g.beginPath(); g.arc(p.x, p.y, 5, 0, TAU); g.fill(); g.fillStyle = p.focus ? '#ffffff' : '#ff4a5c'; g.beginPath(); g.arc(p.x, p.y, 3.2, 0, TAU); g.fill(); }
    for (const n of G.notes) hud.text(g, n.s, clamp(n.x, 60, 420), n.y, 14, 'center', n.color);
    g.restore();
    if (G.flash > 0) { g.fillStyle = `rgba(255,255,255,${Math.min(.5, G.flash * .6)})`; g.fillRect(0, 0, W, H); }
    drawHud(g, G, hud, t);
  };

  // ---------- anything with joints ----------
  // Early eras animate on fewer frames a second (pack.fps): the shown pose is held between ticks, like real sprite sheets.
  const shown = (pack, e, t) => { RIG.fresh(e, t); const f = pack.fps; if (!f) return e.pose; const k = Math.floor(t * f + (e.seed || 0) * 7), key = pack.name; let s = e.shown; if (!s || s.k !== k || s.key !== key || s.p.length !== e.pose.length) { s = e.shown = { k, key, p: Float32Array.from(e.pose) }; } return s.p; };
  const RGB = { '#ffffff': [1, 1, 1] };
  function actor(g, pack, e, t, o) {
    if (!RIGS[e.model]) { if (live(pack)) pack.live.add(e.model, e.x, e.y, null, { ...o, flash: o.flash ? [1, 1, 1, o.flashAmt] : null, ry: (e.lean || 0) * .5 }); else drawSprite(g, pack.sprite(e.model), e.x, e.y, o); return; }
    const p = shown(pack, e, t); if (live(pack)) pack.live.add(e.model, e.x, e.y, p, { ...o, lost: e.lost, flash: o.flash ? [...(RGB[o.flash] || [1, 1, 1]), o.flashAmt || .75] : null }); else drawRig(g, pack, e.model, e.x, e.y, p, { ...o, lost: e.lost });
  }
  const live = pack => pack.live && pack.live.ok();
  const flush = (g, pack, G) => { if (live(pack)) { pack.live.setLights(lights(G)); pack.live.flush(g); } };
  function debris(g, pack, d, t) { const R = RIGS[d.model], z = R._zero || (R._zero = new Float32Array(R.list.length * RIG.N)), at = R.list[d.i].at, j = d.delay > 0 ? Math.sin(t * 70 + d.i) * 1.5 : 0, fade = d.life - d.t < .15 && !d.big ? (d.life - d.t) / .15 : 1, c = Math.cos(d.r), s = Math.sin(d.r), x = d.x - (at[0] * c - at[1] * s) + j, y = d.y - (at[0] * s + at[1] * c), o = { t, rot: d.r, only: d.i, alpha: fade }; if (live(pack)) pack.live.add(d.model, x, y, z, { ...o, tint: [.6, .5, .5] }); else drawRig(g, pack, d.model, x, y, z, { ...o, flash: Math.sin(t * 40 + d.i) > .5 ? '#ff9a3a' : null, flashAmt: .4 }); }
  // glow and gathering sparks at the muzzle of a move that is winding up
  function charge(g, fx, e, a, t) { if (!a.m.charge || e.delay > 0) return; const [st, k] = RIG.stage(a); if (st !== 'wind') return; for (const c of a.m.charge) for (const n of names(e, c.at, a.side)) { const q = RIG.point(e, n, G_t()); fx.charge(g, q[0], q[1], c.r || 12, c.color || '#ff2f7d', k, t); } }
  const G_t = () => Game.G.t, names = (e, n, side) => { const l = n[n.length - 1], P = RIGS[e.model].pt; if (l === '*') return [n.slice(0, -1) + (side > 0 ? '+' : '-')]; return P[n + '+'] && P[n + '-'] ? [n + '+', n + '-'] : [n]; };
  // for live 3D ground: who throws a shadow, and what lights the place up
  function casters(G, t) { if (!GL3.ok()) return []; const l = []; for (const e of G.foes) if (e.delay <= 0 && e.y > -160) l.push(...GL3.pose(e.model, e.x, e.y, RIGS[e.model] ? (RIG.fresh(e, t), e.pose) : null, { rot: e.rot || 0, lost: e.lost })); if (G.state !== 'dead') { const p = G.p; l.push(...GL3.pose('mech', p.x, p.y, RIGS.mech ? (RIG.fresh(p, t), p.pose) : null)); for (const b of G.bots) l.push(...GL3.pose(b.model, b.x, b.y, null, { rot: b.free ? b.rot : 0 })); } return l; }
  function lights(G) { const l = []; for (const b of G.booms) { const k = Math.max(0, 1 - b.t / [.35, .5, .9][b.size]); l.push({ x: b.x, y: b.y, z: 20, r: [130, 240, 460][b.size], c: [3 * k, 1.7 * k, .6 * k], w: k * (b.size + 1) }); } for (const q of G.lasers) if (q.x1 !== undefined && q.t > q.warn) l.push({ x: lerp(q.x1, q.x2, .25), y: lerp(q.y1, q.y2, .25), z: 10, r: 260, c: [1.8, .3, .8], w: 1.4 }); if (G.p.firing) l.push({ x: G.p.x, y: G.p.y - 50, z: 10, r: 110, c: [.25, .6, .8].map(v => v * (.5 + G.p.kick)), w: .3 }); if (G.flash > .1) l.push({ x: 240, y: 360, z: 160, r: 900, c: [G.flash, G.flash, G.flash], w: 9 }); return l.sort((a, b) => b.w - a.w).slice(0, 8); }
  // flat shadows on 2D ground: the shape of each flyer, shifted and faint. pack.shadows = { dx, dy, alpha, scale }
  function shadows(g, wo, en, mech, G, t) { const o = wo.shadows, put = (pack, n, x, y, rot, e) => { if (RIGS[n] && !(pack.live && pack.live.ok())) { RIG.fresh(e, t); return drawRig(g, pack, n, x + o.dx, y + o.dy, e.pose, { flat: true, flash: '#000000', flashAmt: 1, alpha: o.alpha, rot, scale: o.scale || 1, lost: e.lost }); } const s = pack.live && !pack.live.ok() ? Era(4).sprite(n) : pack.sprite(n); drawSprite(g, s, x + o.dx, y + o.dy, { frame: 0, flash: '#000000', flashAmt: 1, alpha: o.alpha, rot, scale: o.scale || 1 }); }; for (const e of G.foes) if (e.delay <= 0 && !e.D.ground) put(en, e.model, e.x, e.y, e.rot, e); if (G.state !== 'dead') put(mech, 'mech', G.p.x, G.p.y, 0, G.p); }

  function hole(g, fx, h, t) { const r = h.r * Math.min(1, h.t * 4, (h.life - h.t) * 4); g.fillStyle = '#05030d'; g.beginPath(); g.arc(h.x, h.y, r, 0, TAU); g.fill(); for (let i = 0; i < 3; i++) { const k = 1 - ((t * 1.4 + i / 3) % 1); fx.ring(g, h.x, h.y, r + 60 * k, '#c79bff', 1 - k); } for (let i = 0; i < 14; i++) { const a = i * .45 + t * 7, d = r + 8 + (i * 37 % 40); fx.spark(g, h.x + Math.cos(a) * d, h.y + Math.sin(a) * d * .8, 5, '#c79bff', .9, a); } }

  function player(g, G, mech, bl, fx, t) {
    const p = G.p; if (G.state === 'dead') return; const s = mech.sprite('mech'), bank = Math.round(p.bank), rigged = RIGS.mech && !mech.noMechRig;
    if (p.field) { g.globalAlpha = .5; fx.ring(g, p.x, p.y, p.field - 4 + Math.sin(t * 6) * 3, '#9be8ff', .3); g.globalAlpha = 1; }
    if (p.ghosts) for (const [x, y] of p.ghosts) drawSprite(g, s, p.x + x, p.y + y, { bank, alpha: .5, t, flash: '#8ff3ff' });
    if (p.balls) for (const [x, y] of p.balls) { for (let i = 1; i < 6; i++) fx.spark(g, lerp(p.x, x, i / 6), lerp(p.y, y, i / 6), 5, '#8a94ab', 1, 0); drawSprite(g, bl.sprite('shot_ball'), x, y, { rot: t * 5 }); }
    if (p.blades) for (const a of p.blades) drawSprite(g, bl.sprite('shot_blade'), p.x + Math.cos(a) * 70, p.y + Math.sin(a) * 70, { rot: a + DOWN, scale: 1.05 });
    const th = rigged && RIGS.mech.pt['jet+'] ? ['jet+', 'jet-'].map(n => { const q = RIG.point(p, n, t); return [q[0] - p.x, q[1] - p.y]; }) : MODELS.mech.thrusters; for (const [x, y] of th) mech.flame(g, p.x + x, p.y + y - 1, 13 + (p.focus ? -4 : 3) + (p.vx ? 2 : 0), t + x);
    const blink = p.inv > 0 && p.inv < 50 && Math.floor(t * 16) % 2;
    if (rigged) { actor(g, mech, p, t, { t, alpha: blink ? .45 : undefined }); flush(g, mech, G); } else drawSprite(g, s, p.x, p.y, { bank, sx: s.banks ? undefined : 1 - Math.abs(p.bank) * .07, t, alpha: blink ? .45 : undefined });
    if (p.shield > 0) mech.shield(g, p.x, p.y, 44, p.shield / 2, t);
    p.orbit.forEach(o => { if (o.cd <= 0 && o.x) drawSprite(g, bl.sprite('shot_shieldmis'), o.x, o.y, { rot: o.rot }); });
    for (const b of G.bots) actor(g, mech, b, t, { rot: b.free ? b.rot : 0, t }); flush(g, mech, G);
  }

  function drawHud(g, G, h, t) {
    const p = G.p, st = G.st;
    if (G.boss && !G.bossDown) { const l = G.boss.list, hp = l.reduce((a, e) => a + Math.max(0, e.hp), 0), max = l.reduce((a, e) => a + e.max, 0); h.panel(g, 34, 5, 392, 38); h.text(g, G.boss.B.name, 230, 16, 14, 'center', '#ffffff'); h.bar(g, 48, 29, 364, 7, hp / max, '#ff4a5c'); const n = l[0].B.phases.length; g.fillStyle = '#ffffff'; for (let i = 1; i < n; i++) g.fillRect(48 + 364 * i / n - 1, 27, 2, 11); }
    else if (G.state !== 'clear' && !G.boss) h.bar(g, 160, 12, 160, 4, G.prog, '#ffc83d');
    const n = st.hull, gap = Math.min(20, 170 / n); for (let i = 0; i < n; i++) h.pip(g, 18 + i * gap, 702, 17, 'hull', i < p.hull); for (let i = 0; i < st.shieldMax; i++) h.pip(g, 26 + (n + i) * gap, 702, 17, 'shield', i < p.shield);
    for (let i = 0; i < Math.max(st.bombs, p.bombs); i++) h.pip(g, 18 + i * 20, 680, 16, 'bomb', i < p.bombs); h.bar(g, 12, 664, 84, 5, p.meter, '#ffb52e');
    const b = Math.floor(G.bolts).toLocaleString('en-US'); h.pip(g, 466, 702, 16, 'bolt', true); h.text(g, b, 452, 702, 15, 'right', '#ffc83d'); if (G.pixels) { h.pip(g, 466, 680, 15, 'pixel', true); h.text(g, String(G.pixels), 452, 680, 15, 'right', '#ffffff'); }
    Object.keys(G.supers).forEach((id, i) => { const y = 640 - i * 28; h.panel(g, 6, y - 13, 26 + G.supers[id] * 7, 26); View.icon(g, E('hud'), SUPERS[id].icon, 19, y, 20); g.fillStyle = '#ffc83d'; for (let k = 0; k < G.supers[id]; k++) g.fillRect(33 + k * 7, y - 3, 5, 6); });
    if (G.banner) { const q = G.banner, k = Math.min(1, q.t * 5, (q.life - q.t) * 5), s = Math.min(28, 400 / (q.s.length * .82)); g.save(); g.globalAlpha = k; g.translate(240, 300); g.scale(1, .3 + .7 * k); h.panel(g, -222, -36, 444, 72); h.text(g, q.sub, 0, -17, q.sub.length > 26 ? 12 : 14, 'center', q.warn ? '#ff6a7a' : '#ffc83d'); h.text(g, q.s, 0, 11, s, 'center', '#ffffff'); g.restore(); }
    if (p.hull === 1 && G.state !== 'dead' && G.state !== 'clear') { g.strokeStyle = `rgba(255,50,70,${.35 + .25 * Math.sin(t * 6)})`; g.lineWidth = 8; g.strokeRect(2, 2, W - 4, H - 4); }
  }

  // Shop pictures for the Remaster tab: what a channel looks like in a given era.
  View.preview = (g, w, h, ch, era) => {
    const P = Era(era), k = h / 150, cx = w / 2 / k, L = 2; g.save(); g.scale(k, k); const ww = w / k; g.fillStyle = ['#efeadb', '#0b0b14', '#24406b', '#2a3a40', '#16282c', '#27324a', '#0d1116', '#f2ead8'][era]; g.fillRect(0, 0, ww, 150);
    if (ch === 'mech') { P.flame(g, cx - 8.5, 112, 16, .2); P.flame(g, cx + 8.5, 112, 16, .3); g.translate(cx, 76); g.scale(1.25, 1.25); drawSprite(g, P.sprite('mech'), 0, 0, { frame: 0 }); }
    else if (ch === 'enemies') { drawSprite(g, P.sprite('mini_crab'), cx, 62, { frame: 0 }); drawSprite(g, P.sprite('drone'), cx - 66, 116, { frame: 0 }); drawSprite(g, P.sprite('wasp'), cx + 66, 114, { frame: 0 }); }
    else if (ch === 'bullets') { const c = Object.values(BULLET_COLORS), t = Object.keys(BULLET_TYPES); for (let i = 0; i < 46; i++) { const a = i * .55, d = 12 + i * 1.7; drawSprite(g, P.bullet(t[i % 3 ? 0 : i % 6], c[Math.floor(i / 8) % 6]), cx + Math.cos(a) * d, 75 + Math.sin(a) * d * .8, { rot: a + DOWN }); } }
    else if (ch === 'effects') { const b = P.boom(1), n = b.frames.length; drawSprite(g, b, cx - 40, 72, { frame: Math.floor(n * .35) }); drawSprite(g, P.boom(0), cx + 34, 42, { frame: Math.floor(P.boom(0).frames.length * .35) }); P.beam(g, cx + 62, 150, cx + 62, 0, 14, '#ff4f8a', .3); for (let i = 0; i < 12; i++) P.spark(g, cx - 80 + i * 13, 118 + (i * 7 % 20), 6, ['#ffb52e', '#ff5a3c'][i % 2], .8, i); }
    else if (ch === 'world') { const o = P.worldShot ? { base: P.worldShot(3) } : P.world(3); g.imageSmoothingEnabled = true; g.drawImage(o.base, 0, 0, o.base.width * Math.min(1, ww * 1.3 / 512), o.base.height * 195 / 960, 0, 0, ww, 150); }
    else if (ch === 'hud') { const u = P.hud; u.panel(g, cx - 92, 22, 184, 106); u.text(g, 'HULL OK', cx, 44, 18, 'center', '#ffffff'); for (let i = 0; i < 5; i++) u.pip(g, cx - 48 + i * 24, 72, 20, 'hull', i < 4); u.bar(g, cx - 70, 94, 140, 8, .7, '#58d8ff'); u.bar(g, cx - 70, 110, 140, 8, .4, '#ff4a5c'); }
    else if (ch === 'menu') { const q = 4; if (P.title) { g.scale(1 / q, 1 / q); P.title(g, Math.round(ww * q), 150 * q, 1); } else P.hud.text(g, 'START', cx, 75, 30, 'center', '#ffffff'); }
    else { const u = P.hud; for (let i = 0; i < 22; i++) { const v = Math.abs(Math.sin(i * .9) * Math.cos(i * .37)); u.bar(g, cx - 84 + i * 7.8, 72 - v * 40, 4.5, 10 + v * 70, 1, ['#3d6fd8', '#59d14b', '#ffc83d', '#ff7a3a', '#4fe0c8', '#58a8ff', '#ffb27a', '#ff3d5a'][era]); } u.text(g, ['la la la', 'bleep', 'slap bass', 'CD audio', 'full band', 'surround', 'orchestra', 'big band jam'][era], cx, 134, 14, 'center', '#ffffff'); }
    g.restore();
  };
}
