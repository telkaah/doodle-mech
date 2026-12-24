// Attack patterns are generators: `yield seconds` waits, `yield* a.move(e, ...)` plays a wind-up and returns at the strike. api in game.js has the verbs.
// FIRE = ordinary enemies, MINIS = elites, BOSSES = bosses (name, model, y, hit fallback, phases). PAT = shared helpers.
const FIRE = {}, MINIS = {}, BOSSES = {}, PAT = {};
{
  PAT.DOWN = Math.PI / 2; PAT.C = BULLET_COLORS;
  // a row of bullets falling from y with one gap
  PAT.wall = (a, y, gapX, gap, v, type, col, step = 26) => { for (let x = 8; x < W; x += step) if (Math.abs(x - gapX) > gap) a.shot(x, y, PAT.DOWN, v, type, col); };
  // wander to a new spot near height y
  PAT.drift = (a, e, y = 140) => a.go(e, 110 + Math.random() * 260, y - 20 + Math.random() * 50);
  // a polygon of bullets that grows from e
  PAT.shape = (a, e, n, size, v, type, col, rot) => { for (let k = 0; k < n; k++) { const a0 = rot + k / n * TAU, a1 = rot + (k + 1) / n * TAU, m = Math.round(size); for (let i = 0; i < m; i++) { const t = i / m, x = lerp(Math.cos(a0), Math.cos(a1), t), y = lerp(Math.sin(a0), Math.sin(a1), t); a.shot(e.x, e.y, Math.atan2(y, x), v * Math.hypot(x, y), type, col); } } };
}

// hp at level 1, r = hit radius, v = bolts dropped, move = default movement
const FOES = {
  drone: { hp: 14, r: 13, v: 2, move: 'fall', vy: 85 },
  dart: { hp: 9, r: 10, v: 2, move: 'dive', vy: 120 },
  wasp: { hp: 22, r: 14, v: 3, move: 'sine', vy: 62 },
  tank: { hp: 60, r: 17, v: 6, move: 'ground', vy: 42, ground: true },
  spinner: { hp: 85, r: 17, v: 7, move: 'hover', hold: 8, ty: 130 },
  bomber: { hp: 110, r: 21, v: 9, move: 'fall', vy: 40 },
  jelly: { hp: 48, r: 16, v: 5, move: 'sine', vy: 38 },
  sniper: { hp: 55, r: 15, v: 6, move: 'hover', hold: 9, ty: 80 },
  mine: { hp: 34, r: 13, v: 3, move: 'fall', vy: 55 },
  splitter: { kids: ['splitling'], hp: 58, r: 17, v: 5, move: 'fall', vy: 58 },
  splitling: { hp: 14, r: 10, v: 1, move: 'dive', vy: 90 },
  weaver: { hp: 70, r: 17, v: 7, move: 'cross', vy: 0, ty: 90 },
  snakehead: { chain: 'snakebody', hp: 90, r: 15, v: 8, move: 'snake', vy: 62 },
  snakebody: { hp: 38, r: 12, v: 2, move: 'snake', vy: 62 },
  courier: { hp: 70, r: 18, v: 10, move: 'hover', hold: 12, ty: 170 },
  mini_gunship: { hp: 700, r: 40, v: 60, mini: true, name: 'Gunship' },
  mini_crab: { hp: 760, r: 38, v: 60, mini: true, name: 'Dock crab' },
  mini_eye: { hp: 680, r: 34, v: 60, mini: true, name: 'Overseer' }
};
// More a FOES entry can have:
//   step(e, dt, a)  own movement, replaces `move` (e.x, e.y, e.t, e.rot; set e.gone = true when it has left)
//   die(e, a)       called when shot down: a.ring, a.spawn, a.mark ...
//   chain: 'type'   "x c7" makes one x followed by six of that type (movement 'snake': e.idx = place in the chain)
//   kids: ['type']  what it can spawn, so pictures are ready in time
const WAVES = []; // WAVES[level from 0] = 'type formation+count wait|...', see js/data.js
