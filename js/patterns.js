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
