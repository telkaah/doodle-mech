// The last level: Omega rewrites the game while you play it. Sim half (Hack.task, called from the level script) and picture half (Hack.over, called by View).
const Hack = {};
{
  const pickOne = l => l[Math.floor(Math.random() * l.length)], CH = ['world', 'enemies', 'bullets', 'effects', 'mech', 'hud'];
  const say = (h, s) => { h.log.push({ s, t: 0 }); if (h.log.length > 4) h.log.shift(); };
  Hack.fresh = () => ({ show: {}, wins: [], log: [], burst: 0, long: .5, kind: 'tear', tilt: 0, tiltTo: 0, n: 0 });
  Hack.burst = (h, kind, long = .5) => { h.kind = kind; h.burst = h.long = long; };

  Hack.ready = () => true; // View says which eras are drawn already, Omega only picks those
  // One trick every few seconds. `boss` = the fight has begun: Omega's own phases choose the era, so only windows and picture tricks are left.
  Hack.task = function* (G, sfx) {
    const h = G.hack; yield 5;
    while (!G.bossDown && G.state !== 'clear') {
      if (G.state !== 'play' || G.intro) { yield .5; continue; }
      const boss = !!G.boss, k = h.n++ % (boss ? 3 : 4); if (Math.random() < .5) h.tiltTo = pickOne([-1, 0, 1]) * .05; else h.tiltTo = 0;
      if (!boss && k < 3) {
        // swap one more part of the game, sometimes all of it
        const all = k === 2, n = pickOne([...Array(ERA_NAMES.length).keys()].filter(q => h.show.world !== q && Hack.ready(q))), list = all ? CH : [CH[(h.n * 2) % CH.length], CH[(h.n * 2 + 1) % CH.length]];
        if (n === undefined) { yield 1; continue; } say(h, all ? `load build ${n + 1}/${ERA_NAMES.length} "${ERA_NAMES[n]}"` : `replace ${list.join(' + ')} "${ERA_NAMES[n]}"`); sfx('glitch'); Hack.burst(h, pickOne(['tear', 'mosaic', 'roll']), .55); yield .25; for (const c of list) h.show[c] = n;
      } else {
        const n = pickOne([...Array(ERA_NAMES.length).keys()].filter(q => q !== (boss ? G.eraOverride : h.show.world) && Hack.ready(q))), w = 150 + Math.random() * 90, y = boss ? 330 : 120;
        if (n === undefined) { yield 1; continue; } say(h, `open window "${ERA_NAMES[n]}"`); sfx('glitch'); Hack.burst(h, 'tear', .3); if (h.wins.length > 1) h.wins.shift();
        h.wins.push({ x: 30 + Math.random() * (420 - w), y: y + Math.random() * 120, w, h: w * .95, vx: pickOne([-1, 1]) * (14 + Math.random() * 14), vy: 6 + Math.random() * 10, era: n, t: 0, life: 9 });
      }
      yield boss ? 7 : 6.5;
    }
    h.show = {}; h.wins = []; h.tiltTo = 0; h.log = []; Hack.burst(h, 'roll', .8);
  };
  Hack.step = (G, dt) => {
    const h = G.hack; h.burst = Math.max(0, h.burst - dt); h.tilt += (h.tiltTo - h.tilt) * .02; for (const l of h.log) l.t += dt; h.log = h.log.filter(l => l.t < 5);
    for (const w of h.wins) { w.t += dt; w.x += w.vx * dt; w.y += w.vy * dt; if (w.x < 8 || w.x + w.w > 472) w.vx = -w.vx; if (w.y + w.h > 640) w.vy = -Math.abs(w.vy); w.x = clamp(w.x, 8, 472 - w.w); } h.wins = h.wins.filter(w => w.t < w.life);
  };

  // ---------- picture ----------
  let tmp = null; const buf = (w, h) => { if (!tmp || tmp.width !== w || tmp.height !== h) tmp = mkCanvas(w, h); return tmp; };
  // k 0..1 how strong, kind of damage, t = clock. Works on whatever is on the canvas already, in device pixels.
  Hack.damage = (g, kind, k, t) => {
    const c = g.canvas, w = c.width, h = c.height, b = buf(w, h), q = b.getContext('2d'), R = rng(Math.floor(t * 16) * 97 + 5); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    if (kind === 'mosaic') { const n = Math.max(1, Math.round(28 * k * w / 960)); if (n > 1) { q.clearRect(0, 0, w, h); q.imageSmoothingEnabled = false; q.drawImage(c, 0, 0, Math.ceil(w / n), Math.ceil(h / n)); g.imageSmoothingEnabled = false; g.drawImage(b, 0, 0, Math.ceil(w / n), Math.ceil(h / n), 0, 0, Math.ceil(w / n) * n, Math.ceil(h / n) * n); g.imageSmoothingEnabled = true; } g.restore(); return; }
    q.clearRect(0, 0, w, h); q.drawImage(c, 0, 0);
    if (kind === 'roll') { const o = Math.round(h * (k * k * 2.2 % 1)); g.drawImage(b, 0, o); g.drawImage(b, 0, o - h); g.fillStyle = '#000'; g.fillRect(0, o - h * .012, w, h * .024); }
    for (let i = 0, y = 0; y < h && i < 26; i++) { const hh = Math.round(h * (.012 + R() * .07)); if (R() < .3 + .5 * k) { const dx = Math.round((R() - .5) * w * .3 * k * (R() < .3 ? 2 : .6)); g.drawImage(b, 0, y, w, hh, dx, y, w, hh); g.drawImage(b, 0, y, w, hh, dx + (dx > 0 ? -w : w), y, w, hh); } y += hh; }
    // stuck blocks copied from elsewhere on the screen, on an 8 px character grid
    const u = w / 60; for (let i = 0; i < 16 * k; i++) { const bw = u * (1 + Math.floor(R() * 7)), bh = u * (1 + Math.floor(R() * 2)); g.drawImage(b, R() * (w - bw), R() * (h - bh), bw, bh, Math.floor(R() * 60) * u, Math.floor(R() * 90) * u, bw, bh); }
    g.restore();
  };
  // a window onto another era: `scene(era)` paints the whole playfield as that era
  Hack.windows = (g, G, scene) => {
    for (const w of G.hack.wins) {
      const o = Math.min(1, w.t * 6, (w.life - w.t) * 6), hh = w.h * o, y = w.y + (w.h - hh) / 2, H8 = Era(w.era).hud; if (o <= .05) continue;
      g.save(); g.beginPath(); g.rect(w.x, y, w.w, hh); g.clip(); scene(w.era); g.restore();
      g.strokeStyle = '#000000'; g.lineWidth = 5; g.strokeRect(w.x, y, w.w, hh); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.strokeRect(w.x, y, w.w, hh);
      if (o === 1) { g.fillStyle = '#ffffff'; g.fillRect(w.x - 1, y - 15, w.w + 2, 15); g.fillStyle = '#000000'; g.font = '700 10px monospace'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(ERA_NAMES[w.era], w.x + 5, y - 7); g.fillRect(w.x + w.w - 12, y - 11, 8, 8); }
    }
  };
  Hack.console = (g, G) => { const l = G.hack.log; g.save(); g.font = '700 11px monospace'; g.textAlign = 'left'; g.textBaseline = 'middle'; l.forEach((q, i) => { const s = 'omega> ' + q.s.slice(0, Math.floor(q.t * 45)) + (q.t % .4 < .2 ? '_' : ''), y = 640 - (l.length - 1 - i) * 15; g.globalAlpha = Math.min(1, (5 - q.t) * 2); g.fillStyle = 'rgba(0,0,0,.78)'; g.fillRect(8, y - 7, g.measureText(s).width + 10, 14); g.fillStyle = '#6dff7a'; g.fillText(s, 13, y); }); g.restore(); };
}
