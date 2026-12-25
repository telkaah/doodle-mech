// Draws a frame of the game. Every channel asks its own era pack, so eras can be mixed freely.
const View = {};
{
  let S = null; const DOWN = Math.PI / 2;
  let pick = null; // a window onto one era (js/hack.js)
  const eraOf = ch => { const G = Game.G; return pick !== null ? pick : G && G.eraOverride != null ? G.eraOverride : G && G.hack && G.hack.show[ch] !== undefined ? G.hack.show[ch] : S.show[ch]; };
  const E = ch => Era(eraOf(ch));

  // Which guns fire which pictures. Super weapons and field mods can turn up in any level.
  const SHOTS = { pea: ['pea', 'rail'], gatling: ['tracer'], scatter: ['pellet'], saw: ['saw'], rail: ['rail'], shieldmis: ['shieldmis'], mortar: ['mortar'], ball: ['ball'], buzz: ['tracer'] }, ANY = ['missile', 'shard', 'blade', 'fist'];
  let room = Shelf.LIMIT; // how much the pictures may take while playing: at least what the level itself needs
  // The last level goes through all eras. Only the player's own look and what the first tricks need is made before the start, the rest while flying: View.later(). Until an era is
  // complete Omega does not pick it (Hack.ready). A job may return more jobs: a slow list of frames becomes one job per frame, or per six before the start (now).
  const EASY = 1; let rest = [], born = 0, skipped = 0, sorted = false; const cost = new Map(), more = (s, now) => { const f = s && s.frames; return f && f.slow ? now && f.all ? [f.all] : Array.from({ length: Math.ceil(f.length / (now ? 6 : 1)) }, (_, i) => () => { if (!now) f[i]; else for (let j = i * 6; j < Math.min(f.length, i * 6 + 6); j++) f[j]; }) : null; };
  // Build everything a level needs up front, a little per frame. Yields progress 0..1. What earlier levels and eras left behind goes when it gets too much (Shelf in util.js).
  View.warm = function* (li, save) {
    S = save; rest = []; skipped = 0; sorted = false; cost.clear(); born = Shelf.now = performance.now(); const boss = BOSSES[LEVELS[li].boss], over = boss.eras, first = [], eras = ch => over ? [...new Set([S.show[ch], ...ERA_NAMES.keys()])] : [S.show[ch]], is3 = n => { const p = Era(n); return !!(p.live && p.live.ok()); };
    const put = (own, n, kind, run, late) => !late && (own || n === EASY) ? first.push(run) : rest.push({ era: n, kind, run, late, wait: is3(n) }), add = (ch, kind, f) => eras(ch).forEach(n => { const own = n === S.show[ch]; put(own, n, kind, () => f(Era(n), own)); });
    const rig = (own, n, name, late) => { const p = Era(n), R = RIGS[name], kind = late ? 'boss' : 'rig'; if (!R || is3(n)) put(own, n, kind, () => { warmRig(p, name); }, late); else for (const i of R.order) put(own, n, kind, () => { limbSprite(p, R, R.list[i]); }, late); }, all = (ch, name, late) => eras(ch).forEach(n => rig(n === S.show[ch], n, name, late));
    eras('world').forEach(n => { const p = Era(n); if (p.warmWorld) first.unshift(() => { p.warmWorld(li); }); else first.push(() => { p.world(li); }); }); // the ground takes too long for the flight; shaders are started first, so they can be built meanwhile
    const own = new Set(['mech', 'enemies', 'world'].map(c => S.show[c])), three = over ? new Set(ERA_NAMES.keys()) : own; three.forEach(n => { if (!is3(n)) return; const now = !GL3.parallel(), l = GL3.prime(Era(n), li); if (now) l.push(() => { const s = Era(n).sprite('shot_missile'); s.frames[0]; }, () => { Era(n).boom(0).frames[0]; }); l.forEach(run => put(now || own.has(n), n, 'prime', run)); });
    if (RIGS.mech) all('mech', 'mech'); else add('mech', 'mech', p => { const m = p.sprite('mech'); if (m.banks) for (let i = 0; i < 5; i++) m.banks[i]; }); S.bot.forEach(b => all('mech', 'bot_' + b));
    const foes = new Set(['courier']), cast = new Set(), odd = new Set(), join = n => { if (!FOES[n] || cast.has(n)) return; cast.add(n); if (FOES[n].chain) join(FOES[n].chain); (FOES[n].kids || []).forEach(join); };
    LEVELS[li].waves.split('|').forEach(w => { const [t, f] = w.split(' '), [n, era] = t.split('~'); if (era) { odd.add(t); if (FOES[n].chain) odd.add(FOES[n].chain + '~' + era); (FOES[n].kids || []).forEach(k => odd.add(k + '~' + era)); } else join(t === 'mini' ? f : t === 'snake' ? 'snakehead' : t); });
    (boss.kids || []).forEach(join); cast.forEach(f => foes.add(f)); odd.forEach(q => { const [n, era] = q.split('~'), p = Pack(+era), R = RIGS[n]; if (!R || (p.live && p.live.ok())) first.push(() => { warmRig(p, n); }); else for (const i of R.order) first.push(() => { limbSprite(p, R, R.list[i]); }); });
    foes.forEach(f => all('enemies', f)); all('enemies', boss.model, over); for (const t in BULLET_TYPES) for (const c of Object.values(BULLET_COLORS)) add('bullets', 'bullet', p => { p.bullet(t, c); });
    const pic = n => (p, now) => { const s = p.sprite(n); return more(s, now); }; new Set([...ANY, ...[S.main, ...S.side, ...S.bot].flatMap(i => SHOTS[i] || [])]).forEach(n => add('bullets', 'shot', pic('shot_' + n))); [0, 1, 2].forEach(n => add('effects', 'boom' + n, (p, now) => more(p.boom(n), now))); ['bolt', 'bigbolt', 'pixel', 'capsule', 'repair'].forEach(n => add('effects', 'item', pic(n)));
    rest = [2, 0, 3, 4, 6, 5, 7, 8].flatMap(n => rest.filter(j => j.era === n)); if (over) Hack.ready = n => !rest.some(j => j.era === n && (!j.late || Game.G.boss)); else Hack.ready = () => true;
    let done = 0; while (first.length) { Shelf.now = performance.now(); const l = first.shift()(); if (Array.isArray(l)) first.unshift(...l); done++; if (Shelf.made > 4e6) Shelf.tidy(born); yield done / (done + first.length); } settle();
  };
  const settle = () => { room = Math.max(Shelf.LIMIT, Shelf.tidy(born) + 10e6); };
  // A slice of what is left, about `ms` long. Nothing while the picture itself is late (slow), but never for longer than half a second. The boss brings his own order: phase by phase.
  View.later = (ms, slow) => {
    if (!rest.length || (slow && ++skipped < 30)) return; skipped = 0; const t0 = performance.now(), G = Game.G, met = !!G && !!G.boss, busy = GL3.busy(); if (met && !sorted) { sorted = true; rest.sort((a, b) => a.era - b.era); }
    for (let n = 0; ; n++) {
      const i = rest.findIndex(j => !(j.wait && busy) && (!j.late || met || (cost.get(j.era + j.kind) ?? 3 * (cost.get(j.era + 'rig') ?? 9)) < ms)); if (i < 0) break; const j = rest[i], key = j.era + j.kind, t = Shelf.now = performance.now(); if (n && t - t0 + (cost.get(key) || ms / 3) > ms) break;
      rest.splice(i, 1); const l = j.run(); if (Array.isArray(l)) rest.splice(i, 0, ...l.map(run => ({ ...j, run }))); const d = performance.now() - t, c = cost.get(key); cost.set(key, c === undefined ? d : c * .7 + d * .3); if (slow) break;
    }
    if (!rest.length) settle(); else if (Shelf.made > 6e6) Shelf.tidy(born);
  };
  View.left = () => rest.length;

  View.icon = (ctx, pack, name, x, y, size) => { const b = MODELS[name].box, k = size / Math.max(b[2] - b[0], b[3] - b[1]); ctx.save(); ctx.translate(x, y); ctx.scale(k, k); drawSprite(ctx, pack.sprite(name), -(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2, { frame: 0 }); ctx.restore(); };

  View.draw = (g, save, time) => {
    S = save; const G = Game.G; if (!G) return; if (Shelf.made > 6e6) Shelf.tidy(rest.length ? born : Shelf.now - 4000, room); const I = G.intro, h = G.hack; g.save();
    if (I) { const q = clamp(Math.min(I.t / .8, (I.life + .1 - I.t) / .35)), k = q * q * (3 - 2 * q), l = G.boss.list.filter(e => e.alive), two = l.length > 1, z = 1 + (two ? .22 : .5) * k, fx = l.reduce((a, e) => a + e.x, 0) / l.length, fy = l.reduce((a, e) => a + e.y, 0) / l.length + 40, x = clamp(lerp(240, fx, k), 240 / z, 480 - 240 / z), y = clamp(lerp(360, fy + 60, k), 360 / z, 720 - 360 / z); g.translate(240, 360); g.scale(z, z); g.translate(-x, -y); }
    if (h && Math.abs(h.tilt) > .002) { g.translate(240, 360); g.rotate(h.tilt); g.scale(1 + Math.abs(h.tilt) * 1.5, 1 + Math.abs(h.tilt) * 1.5); g.translate(-240, -360); }
    scene(g, G);
    if (h && h.wins.length) Hack.windows(g, G, era => { pick = era; scene(g, G); pick = null; });
    g.restore();
    if (G.flash > 0) { g.fillStyle = `rgba(255,255,255,${Math.min(.5, G.flash * .6)})`; g.fillRect(0, 0, W, H); }
    const hud = E('hud').hud; if (I) card(g, G, I, hud); else drawHud(g, G, hud, G.t);
    if (h) { if (h.burst > 0) { const k = h.burst / h.long; Hack.damage(g, h.kind, (S.opt.shake ? 1 : .35) * Math.sin(Math.min(1, k) * Math.PI), G.t); } Hack.console(g, G); }
  };

  // The introduction card: black bars, the name, the line.
  function card(g, G, I, hud) {
    const a = clamp(Math.min(I.t / .5, (I.life - I.t) / .25)), k = clamp((I.t - .75) / .14), name = I.B.name; g.fillStyle = '#000000'; g.fillRect(0, 0, W, 74 * a); g.fillRect(0, H - 196 * a, W, 196 * a);
    if (k <= 0 || a < 1) return; const s = Math.min(38, 430 / (name.length * .74)), z = 1 + (1 - k) * 1.4;
    g.save(); g.globalAlpha = k; g.translate(240, 566); g.scale(z, z); hud.text(g, name, 0, 0, s, 'center', '#ffffff'); g.restore();
    hud.text(g, 'Level ' + (G.li + 1), 240, 38, 14, 'center', '#ffc83d'); if (I.short) return;
    const words = I.B.line.split(' '), rows = ['']; for (const w of words) { if ((rows[rows.length - 1] + ' ' + w).length > 26) rows.push(''); rows[rows.length - 1] += (rows[rows.length - 1] ? ' ' : '') + w; } let left = I.typed; rows.forEach((r, i) => { const c = r.slice(0, Math.max(0, left)); left -= r.length + 1; if (c) hud.text(g, c, 240, 612 + i * 26, 18, 'center', '#ffc83d'); });
  }

  function scene(g, G) {
    const p = G.p, t = G.t, mech = E('mech'), en = E('enemies'), bl = E('bullets'), fx = E('effects'), wo = E('world'), hud = E('hud').hud;
    g.save(); if (G.shake > .2 && S.opt.shake) g.translate((Math.random() - .5) * G.shake, (Math.random() - .5) * G.shake);
    const shift = (p.x - 240) / 240; if (G.proto && G.proto('world')) { g.fillStyle = '#f6f2e6'; g.fillRect(-20, -20, W + 40, H + 40); } else { drawWorld(g, wo, G.li, G.scroll, shift, t, wo.liveWorld ? { casters: casters(G, t), lights: lights(G) } : undefined); if (wo.shadows) shadows(g, wo, en, mech, G, t); wo.weather(g, G.li, t, G.scroll, shift); drawWorldOver(g, wo, G.li, G.scroll, shift); }
    // enemies, ground ones first
    const foe = e => { if (e.delay > 0) return; actor(g, e.era === undefined ? en : Pack(e.era), e, t, { t: t + e.seed, rot: e.rot || 0, flash: e.hit > 0 ? '#ffffff' : null, flashAmt: e.boss || e.mini ? .16 : .7, alpha: e.inv > 0 && e.boss && e.t > 2 && !G.intro ? .75 + .2 * Math.sin(t * 30) : undefined }); };
    for (const e of G.foes) if (e.D.ground) foe(e); flush(g, en, G);
    for (const m of G.marks) fx.danger(g, m, Math.min(1, m.t / m.wait), t, m.t > m.wait);
    for (const h of G.holes) hole(g, fx, h, t);
    // pickups
    for (const i of G.items) {
      if (i.kind === 'super' || i.kind === 'mod') { const q = 1 + Math.sin(t * 5) * .06, D = (i.kind === 'mod' ? MODS : SUPERS)[i.id]; fx.ring(g, i.x, i.y, 26 + (t * 30 + i.x) % 16, i.kind === 'mod' ? '#58d8ff' : '#ffd23f', 1 - ((t * 30 + i.x) % 16) / 16); drawSprite(g, fx.sprite('capsule'), i.x, i.y, { scale: q, t }); View.icon(g, fx, D.icon, i.x, i.y, 26); hud.text(g, D.name, i.x, i.y + 34, 12, 'center', '#ffffff'); }
      else { const n = i.kind === 'bolt' ? (i.big ? 'bigbolt' : 'bolt') : i.kind; drawSprite(g, fx.sprite(n), i.x, i.y, { t, rot: MODELS[n].spin ? t * 3 + i.x : 0 }); }
    }
    // player fire: early machines had no transparency
    const soft = ![8, 1, 2, 3].includes(LINE[eraOf('bullets')]);
    for (const b of G.beams) fx.beam(g, b.x1, b.y1, b.x2, b.y2, b.w, b.color, t);
    for (const s of G.shots) drawSprite(g, bl.sprite(s.spr), s.x, s.y, { rot: Math.abs(s.rot) < .03 ? 0 : s.rot, scale: s.scale, t, alpha: soft && (s.spr === 'shot_pea' || s.spr === 'shot_tracer' || s.spr === 'shot_pellet') ? .78 : undefined });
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
    for (const l of G.lasers) { if (l.x1 === undefined) continue; if (l.t < l.warn) fx.telegraph(g, l.x1, l.y1, l.x2, l.y2, l.w, l.t / l.warn); else if (l.life) fx.beam(g, l.x1, l.y1, l.x2, l.y2, l.w * Math.min(1, (l.t - l.warn) * 9, (l.warn + l.life - l.t) * 9 + .1), l.color || '#ff2f7d', t); }
    for (const b of G.bullets) { const q = bl.bullet(b.type, b.color), s = q.aimed || q; drawSprite(g, s, b.x, b.y, { t, rot: q.aimed || b.type === 'needle' || b.type === 'shard' || b.spin ? b.rot : 0 }); }
    if (S.era.hud >= 4 && G.state !== 'dead') for (const b of G.bullets) { const dx = p.x - b.x, dy = p.y - b.y, d = dx * dx + dy * dy; if (d < 8100 && b.vx * dx + b.vy * dy > 0 && Math.abs(dx * b.vy - dy * b.vx) / Math.hypot(b.vx, b.vy) < b.r + 6) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(b.x, b.y, b.r + 5, 0, TAU); g.stroke(); } }
    if (G.state !== 'dead') { const m = G.mods.twin ? 2 : 1; if (p.dashes < m && !G.intro) { g.strokeStyle = '#1a0f22'; g.lineWidth = 4; g.beginPath(); g.arc(p.x, p.y, 9.5, 0, TAU); g.stroke(); g.strokeStyle = '#8ff3ff'; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, 9.5, -DOWN, -DOWN + TAU * clamp(1 - p.dashCd / G.st.dash)); g.stroke(); } g.fillStyle = '#1a0f22'; g.beginPath(); g.arc(p.x, p.y, 5, 0, TAU); g.fill(); g.fillStyle = p.focus ? '#ffffff' : '#ff4a5c'; g.beginPath(); g.arc(p.x, p.y, 3.2, 0, TAU); g.fill(); }
    for (const n of G.notes) hud.text(g, n.s, clamp(n.x, 60, 420), n.y, 14, 'center', n.color);
    g.restore();
  }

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
  function debris(g, pack, d, t) { const R = RIGS[d.model]; if (!R.list[d.i].parts.length) return; /* some elites have a middle joint without a picture */ const z = R._zero || (R._zero = new Float32Array(R.list.length * RIG.N)), at = R.list[d.i].at, j = d.delay > 0 ? Math.sin(t * 70 + d.i) * 1.5 : 0, fade = d.life - d.t < .15 && !d.big ? (d.life - d.t) / .15 : 1, c = Math.cos(d.r), s = Math.sin(d.r), x = d.x - (at[0] * c - at[1] * s) + j, y = d.y - (at[0] * s + at[1] * c), o = { t, rot: d.r, only: d.i, alpha: fade }; if (live(pack)) pack.live.add(d.model, x, y, z, { ...o, tint: [.6, .5, .5] }); else drawRig(g, pack, d.model, x, y, z, { ...o, flash: Math.sin(t * 40 + d.i) > .5 ? '#ff9a3a' : null, flashAmt: .4 }); }
  // glow and gathering sparks at the muzzle of a move that is winding up
  function charge(g, fx, e, a, t) { if (!a.m.charge || e.delay > 0) return; const [st, k] = RIG.stage(a); if (st !== 'wind') return; for (const c of a.m.charge) for (const n of names(e, c.at, a.side)) { const q = RIG.point(e, n, G_t()); fx.charge(g, q[0], q[1], c.r || 12, c.color || '#ff2f7d', k, t); } }
  const G_t = () => Game.G.t, names = (e, n, side) => { const l = n[n.length - 1], P = RIGS[e.model].pt; if (l === '*') return [n.slice(0, -1) + (side > 0 ? '+' : '-')]; return P[n + '+'] && P[n + '-'] ? [n + '+', n + '-'] : [n]; };
  // for live 3D ground: who throws a shadow, and what lights the place up
  function casters(G, t) { if (!GL3.ok()) return []; const l = []; for (const e of G.foes) if (e.delay <= 0 && e.y > -160) l.push(...GL3.pose(e.model, e.x, e.y, RIGS[e.model] ? (RIG.fresh(e, t), e.pose) : null, { rot: e.rot || 0, lost: e.lost })); if (G.state !== 'dead') { const p = G.p; l.push(...GL3.pose('mech', p.x, p.y, RIGS.mech ? (RIG.fresh(p, t), p.pose) : null)); for (const b of G.bots) l.push(...GL3.pose(b.model, b.x, b.y, null, { rot: b.free ? b.rot : 0 })); } return l; }
  function lights(G) { const l = []; for (const b of G.booms) { const k = Math.max(0, 1 - b.t / [.35, .5, .9][b.size]); l.push({ x: b.x, y: b.y, z: 20, r: [130, 240, 460][b.size], c: [3 * k, 1.7 * k, .6 * k], w: k * (b.size + 1) }); } for (const q of G.lasers) if (q.x1 !== undefined && q.t > q.warn) l.push({ x: lerp(q.x1, q.x2, .25), y: lerp(q.y1, q.y2, .25), z: 10, r: 260, c: [1.8, .3, .8], w: 1.4 }); if (G.p.firing) l.push({ x: G.p.x, y: G.p.y - 50, z: 10, r: 110, c: [.25, .6, .8].map(v => v * (.5 + G.p.kick)), w: .3 }); if (G.flash > .1) l.push({ x: 240, y: 360, z: 160, r: 900, c: [G.flash, G.flash, G.flash], w: 9 }); return l.sort((a, b) => b.w - a.w).slice(0, 8); }
  // flat shadows on 2D ground: the shape of each flyer, shifted and faint. pack.shadows = { dx, dy, alpha, scale }
  function shadows(g, wo, en, mech, G, t) { const o = wo.shadows, put = (pack, n, x, y, rot, e) => { if (RIGS[n] && !(pack.live && pack.live.ok())) { RIG.fresh(e, t); return drawRig(g, pack, n, x + o.dx, y + o.dy, e.pose, { flat: true, flash: '#000000', flashAmt: 1, alpha: o.alpha, rot, scale: o.scale || 1, lost: e.lost }); } const s = pack.live && !pack.live.ok() ? Pack(4).sprite(n) : pack.sprite(n); drawSprite(g, s, x + o.dx, y + o.dy, { frame: 0, flash: '#000000', flashAmt: 1, alpha: o.alpha, rot, scale: o.scale || 1 }); }; for (const e of G.foes) if (e.delay <= 0 && !e.D.ground) put(en, e.model, e.x, e.y, e.rot, e); if (G.state !== 'dead') put(mech, 'mech', G.p.x, G.p.y, 0, G.p); }

  function hole(g, fx, h, t) { const r = h.r * Math.min(1, h.t * 4, (h.life - h.t) * 4); g.fillStyle = '#05030d'; g.beginPath(); g.arc(h.x, h.y, r, 0, TAU); g.fill(); for (let i = 0; i < 3; i++) { const k = 1 - ((t * 1.4 + i / 3) % 1); fx.ring(g, h.x, h.y, r + 60 * k, '#c79bff', 1 - k); } for (let i = 0; i < 14; i++) { const a = i * .45 + t * 7, d = r + 8 + (i * 37 % 40); fx.spark(g, h.x + Math.cos(a) * d, h.y + Math.sin(a) * d * .8, 5, '#c79bff', .9, a); } }

  function player(g, G, mech, bl, fx, t) {
    const p = G.p; if (G.state === 'dead') return; const s = live(mech) && RIGS.mech && !p.ghosts ? null : mech.sprite('mech'), bank = Math.round(p.bank), rigged = RIGS.mech && !mech.noMechRig;
    if (p.field) { g.globalAlpha = .5; fx.ring(g, p.x, p.y, p.field - 4 + Math.sin(t * 6) * 3, '#9be8ff', .3); g.globalAlpha = 1; }
    if (p.trail.length && !live(mech)) for (let i = 0; i < p.trail.length; i += 3) drawSprite(g, s, p.trail[i][0], p.trail[i][1], { bank, alpha: p.trail[i][2] * 2, t, flash: '#8ff3ff' }); else for (const q of p.trail) fx.ring(g, q[0], q[1], 26, '#8ff3ff', q[2] * 2);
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

  // Where score, hull and bombs sit is part of an era too. Each entry draws them its own way; by, chain, sup and mod say where the shared parts go. Keys are pack numbers.
  const num = (n, w) => String(Math.floor(n)).padStart(w, '0'), coins = (g, G, h, x, y) => { if (G.proto) y += 22; else { h.pip(g, x, y, 16, 'bolt', true); h.text(g, fmtN(G.bolts), x - 14, y, 15, 'right', '#ffc83d'); } const px = (G.held || 0) + G.pixels; if (px) { h.pip(g, x, y - 22, 15, 'pixel', true); h.text(g, G.need ? `${px}/${G.need}` : String(px), x - 14, y - 22, 15, 'right', G.ready ? '#ff9ad5' : '#ffffff'); } }, fmtN = n => Math.floor(n).toLocaleString('en-US');
  const pips = (g, h, p, st, x, y, size, gap) => { const n = st.hull; for (let i = 0; i < n; i++) h.pip(g, x + i * gap, y, size, 'hull', i < p.hull); for (let i = 0; i < st.shieldMax; i++) h.pip(g, x + 6 + (n + i) * gap, y, size, 'shield', i < p.shield); }, bombs = (g, h, p, st, x, y, size, gap) => { for (let i = 0; i < Math.max(st.bombs, p.bombs); i++) h.pip(g, x + i * gap, y, size, 'bomb', i < p.bombs); };
  const PLACE = {
    0: { by: 0, chain: 66, sup: 640, f(g, G, h, p, st) { pips(g, h, p, st, 18, 702, 17, Math.min(20, 170 / st.hull)); bombs(g, h, p, st, 18, 680, 16, 20); if (!G.proto || !G.proto('bomb')) h.bar(g, 12, 664, 84, 5, p.meter, '#ffb52e'); coins(g, G, h, 466, 702); } },
    // vector cabinet: score and ships in the top left corner, nothing at the foot
    8: { by: 0, chain: 120, sup: 690, quiet: true, f(g, G, h, p, st) { h.text(g, num(G.score, 5), 12, 18 + (G.boss ? 38 : 0), 20, 'left', '#ffffff'); pips(g, h, p, st, 18, 42 + (G.boss ? 38 : 0), 14, 16); bombs(g, h, p, st, 18, 62 + (G.boss ? 38 : 0), 12, 16); h.bar(g, 12, 74 + (G.boss ? 38 : 0), 70, 3, p.meter, '#ffb52e'); h.text(g, fmtN(G.bolts), 414, 18 + (G.boss ? 38 : 0), 14, 'right', '#ffc83d'); } },
    // console with little memory: one black strip of words along the top
    1: { by: 34, chain: 96, sup: 690, f(g, G, h, p, st) { g.fillStyle = '#000000'; g.fillRect(0, 0, W, 32); h.text(g, 'SCORE', 10, 8, 11, 'left', '#ff5a3c'); h.text(g, num(G.score, 6), 10, 23, 12, 'left', '#ffffff'); h.pip(g, 118, 17, 16, 'hull', true); h.text(g, 'x' + p.hull, 130, 18, 13, 'left', '#ffffff'); h.pip(g, 182, 17, 16, 'bomb', true); h.text(g, 'x' + p.bombs, 194, 18, 13, 'left', '#ffffff'); h.bar(g, 236, 14, 60, 7, p.meter, '#ffb52e'); if (st.shieldMax) h.pip(g, 312, 17, 16, 'shield', p.shield > 0); h.pip(g, 418, 17, 14, 'bolt', true); h.text(g, fmtN(G.bolts), 406, 18, 12, 'right', '#ffc83d'); } },
    // 16-bit: score big at the top left, hearts under it, bombs at the foot
    2: { by: 0, chain: 124, sup: 660, f(g, G, h, p, st) { const o = G.boss ? 42 : 0; h.text(g, fmtN(G.score), 12, 16 + o, 18, 'left', '#ffffff'); pips(g, h, p, st, 20, 40 + o, 17, 19); bombs(g, h, p, st, 20, 700, 18, 22); h.bar(g, 12, 682, 84, 5, p.meter, '#ffb52e'); coins(g, G, h, 466, 702); } },
    // 32-bit: a gauge for the hull, numbers beside it
    3: { by: 0, chain: 66, sup: 634, f(g, G, h, p, st) { h.text(g, String(Math.round(p.hull / st.hull * 100)), 12, 684, 26, 'left', p.hull < 2 ? '#ff4a5c' : '#ffffff'); h.bar(g, 12, 702, 150, 9, p.hull / st.hull, '#6de38a'); if (st.shieldMax) h.bar(g, 12, 696, 150 * st.shieldMax / 3, 4, p.shield / st.shieldMax, '#58d8ff'); bombs(g, h, p, st, 78, 680, 15, 18); h.bar(g, 172, 706, 60, 5, p.meter, '#ffb52e'); coins(g, G, h, 466, 702); } },
    // 3D: portrait, bar and bombs top left like an arcade port
    5: { by: 0, chain: 128, sup: 690, f(g, G, h, p, st) { const o = G.boss ? 42 : 0; h.panel(g, 8, 8 + o, 40, 40); View.icon(g, E('hud'), 'mech', 28, 28 + o, 34); h.bar(g, 54, 12 + o, 98, 10, p.hull / st.hull, '#6de38a'); if (st.shieldMax) h.bar(g, 54, 24 + o, 50 * st.shieldMax, 5, p.shield / st.shieldMax, '#58d8ff'); bombs(g, h, p, st, 62, 40 + o, 15, 18); h.bar(g, 54, 52 + o, 70, 4, p.meter, '#ffb52e'); h.text(g, fmtN(G.score), 414, 18 + o, 16, 'right', '#ffffff'); coins(g, G, h, 466, 702); } },
    // HD: small, centred at the foot, out of the way
    4: { by: 0, chain: 66, sup: 690, f(g, G, h, p, st) { const n = st.hull + st.shieldMax, w = n * 15; pips(g, h, p, st, 240 - w / 2 + 5, 704, 13, 15); h.bar(g, 200, 690, 80, 3, p.meter, '#ffb52e'); const m = Math.max(st.bombs, p.bombs); bombs(g, h, p, st, 240 - m * 7.5 + 7.5, 678, 12, 15); coins(g, G, h, 466, 704); } }
  };
  PLACE[6] = PLACE[4]; PLACE[7] = PLACE[0];
  // a line longer than max letters becomes two of about the same length
  const halves = (s, max) => { let L = [s], best = 1e3; if (s.length <= max) return L; const w = s.split(' '); for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), m = Math.max(a.length, b.length); if (m < best) { best = m; L = [a, b]; } } return L; };
  function drawHud(g, G, h, t) {
    const p = G.p, st = G.st, P = PLACE[LINE[eraOf('hud')]] || PLACE[0], by = P.by;
    P.f(g, G, h, p, st);
    if (G.boss && !G.bossDown) { const l = G.boss.list, hp = l.reduce((a, e) => a + Math.max(0, e.hp), 0), max = l.reduce((a, e) => a + e.max, 0); h.panel(g, 34, 5 + by, 392, 38); h.text(g, G.boss.B.name, 230, (P === PLACE[1] ? 18 : 16) + by, P === PLACE[1] ? 12 : 14, 'center', '#ffffff'); h.bar(g, 48, 29 + by, 364, 7, hp / max, '#ff4a5c'); const n = l[0].B.phases.length; g.fillStyle = '#ffffff'; for (let i = 1; i < n; i++) g.fillRect(48 + 364 * i / n - 1, 27 + by, 2, 11); }
    else if (G.state !== 'clear' && !G.boss && !(G.proto && G.proto('score'))) h.bar(g, 160, 12 + by, 160, 4, G.prog, '#ffc83d');
    if (G.chain >= 5) { const x = Game.tier(), y = P.chain + (G.boss && P.chain > 100 ? 42 : 0); h.text(g, String(G.chain), 14, y, 22 + 4 * (x - 1), 'left', x > 1 ? '#ffc83d' : '#ffffff'); if (x > 1) h.text(g, 'x' + x, 14, y + 24, 14, 'left', '#ffc83d'); h.bar(g, 14, y - 14 - 4 * (x - 1), 60, 3, G.chainT / st.chain, '#8ff3ff'); }
    Object.keys(G.mods).forEach((id, i) => { const x = 462 - i * 26; h.panel(g, x - 11, 646, 22, 22); View.icon(g, E('hud'), MODS[id].icon, x, 657, 16); });
    if (G.tip && G.state === 'play') { // up here it never lies over the mech or the bullets that are close. Long tips break near the middle
      const cw = P === PLACE[1] ? 16.6 : P === PLACE[2] ? 13.7 : 10.4, L = halves(G.tip, 300 / cw);
      const pw = Math.min(440, Math.max(...L.map(x => x.length)) * cw + 30), ph = 16 + 22 * L.length; h.panel(g, 240 - pw / 2, 190 - ph / 2, pw, ph); L.forEach((x, i) => h.text(g, x, 240, 190 + (i - (L.length - 1) / 2) * 22, 17, 'center', '#ffffff')); }
    Object.keys(G.supers).forEach((id, i) => { const y = P.sup - i * 28; h.panel(g, 6, y - 13, 26 + G.supers[id] * 7, 26); View.icon(g, E('hud'), SUPERS[id].icon, 19, y, 20); g.fillStyle = LINE[eraOf('hud')] === 7 ? '#f2ede1' : '#ffc83d'; for (let k = 0; k < G.supers[id]; k++) g.fillRect(33 + k * 7, y - 3, 5, 6); });
    if (G.banner) { const q = G.banner, k = Math.min(1, q.t * 5, (q.life - q.t) * 5), s = Math.min(28, 400 / (q.s.length * .82)); g.save(); g.globalAlpha = k; g.translate(240, 300); g.scale(1, .3 + .7 * k); const L = halves(q.sub, P === PLACE[1] ? 34 : P === PLACE[2] ? 40 : 52), up = 16 * (L.length - 1); h.panel(g, -222, -36 - up, 444, 72 + up); L.forEach((x, i) => h.text(g, x, 0, -17 - up + 16 * i, q.sub.length > 26 ? 12 : 14, 'center', q.warn ? '#ff6a7a' : '#ffc83d')); h.text(g, q.s, 0, 11, s, 'center', '#ffffff'); g.restore(); }
    if (p.hull === 1 && G.state !== 'dead' && G.state !== 'clear') { g.strokeStyle = `rgba(255,50,70,${.35 + .25 * Math.sin(t * 6)})`; g.lineWidth = 8; g.strokeRect(2, 2, W - 4, H - 4); }
  }

  // Shop pictures for the Remaster tab: what a channel looks like in a given era.
  View.preview = (g, w, h, ch, era) => {
    const P = Era(era), k = h / 150, cx = w / 2 / k, L = 2; g.save(); g.scale(k, k); const ww = w / k; g.fillStyle = ['#efeadb', '#0b0b14', '#24406b', '#2a3a40', '#16282c', '#27324a', '#0d1116', '#f2ead8', '#000000'][LINE[era]]; g.fillRect(0, 0, ww, 150);
    if (ch === 'mech') { P.flame(g, cx - 8.5, 112, 16, .2); P.flame(g, cx + 8.5, 112, 16, .3); g.translate(cx, 76); g.scale(1.25, 1.25); drawSprite(g, P.sprite('mech'), 0, 0, { frame: 0 }); }
    else if (ch === 'enemies') { drawSprite(g, P.sprite('mini_crab'), cx, 62, { frame: 0 }); drawSprite(g, P.sprite('drone'), cx - 66, 116, { frame: 0 }); drawSprite(g, P.sprite('wasp'), cx + 66, 114, { frame: 0 }); }
    else if (ch === 'bullets') { const c = Object.values(BULLET_COLORS), t = Object.keys(BULLET_TYPES); for (let i = 0; i < 46; i++) { const a = i * .55, d = 12 + i * 1.7; drawSprite(g, P.bullet(t[i % 3 ? 0 : i % 6], c[Math.floor(i / 8) % 6]), cx + Math.cos(a) * d, 75 + Math.sin(a) * d * .8, { rot: a + DOWN }); } }
    else if (ch === 'effects') { const b = P.boom(1), n = b.frames.length; drawSprite(g, b, cx - 40, 72, { frame: Math.floor(n * .35) }); drawSprite(g, P.boom(0), cx + 34, 42, { frame: Math.floor(P.boom(0).frames.length * .35) }); P.beam(g, cx + 62, 150, cx + 62, 0, 14, '#ff4f8a', .3); for (let i = 0; i < 12; i++) P.spark(g, cx - 80 + i * 13, 118 + (i * 7 % 20), 6, ['#ffb52e', '#ff5a3c'][i % 2], .8, i); }
    else if (ch === 'world') { const o = P.worldShot ? { base: P.worldShot(3) } : P.world(3); g.imageSmoothingEnabled = true; g.drawImage(o.base, 0, 0, o.base.width * Math.min(1, ww * 1.3 / 512), o.base.height * 195 / 960, 0, 0, ww, 150); }
    else if (ch === 'hud') { const u = P.hud; u.panel(g, cx - 92, 22, 184, 106); u.text(g, 'HULL 100', cx, 44, 18, 'center', '#ffffff'); for (let i = 0; i < 5; i++) u.pip(g, cx - 48 + i * 24, 72, 20, 'hull', i < 4); u.bar(g, cx - 70, 94, 140, 8, .7, '#58d8ff'); u.bar(g, cx - 70, 110, 140, 8, .4, '#ff4a5c'); }
    else if (ch === 'menu') { const q = 4; if (P.title) { g.scale(1 / q, 1 / q); P.title(g, Math.round(ww * q), 150 * q, 1); } else P.hud.text(g, 'START', cx, 75, 30, 'center', '#ffffff'); }
    else { const u = P.hud; for (let i = 0; i < 22; i++) { const v = Math.abs(Math.sin(i * .9) * Math.cos(i * .37)); u.bar(g, cx - 84 + i * 7.8, 72 - v * 40, 4.5, 10 + v * 70, 1, ['#3d6fd8', '#59d14b', '#ffc83d', '#ff7a3a', '#4fe0c8', '#58a8ff', '#ffb27a', '#ff3d5a', '#7dffb0'][LINE[era]]); } u.text(g, ERA_NAMES[era], cx, 134, 14, 'center', '#ffffff'); }
    g.restore();
  };
}
