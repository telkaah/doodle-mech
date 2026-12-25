// Skeletons and animation. A rig cuts a model into joints; a pose moves the joints; every era draws the same pose its own way.
// No drawing in here, and nothing random, so the simulation can ask "where is the left claw right now?".
//
// rig('boss_x', {
//   joints: { arm: { at: [x, y], in: 'body', parts: [part indices], z: 12 }, claw: { at: [...], in: 'arm', parts: [...] } },
//   drop: [16, 17],                                      // old parts to throw away (replaced by extra)
//   extra(k) { k.j('jaw'); k.p('d', 12, [...]); },      // optional new parts, drawn with the verbs of models.js, on the joint named last
//   hits: [[x, y, r, 'claw'], ...],                     // where it can be shot and where touching hurts; follow the joint
//   points: { mouth: ['jaw', 0, 30], muzzle: ['claw', 86, 70] },  // named places (model coordinates) for a.at / a.from
//   idle(p, t, e) { p('arm', { r: Math.sin(t) * .1 }); },
//   moves: { slam: { wind: .8, hit: .12, hold: 0, rest: .5, w: { arm: {...} }, s: { arm: {...} }, charge: [...], live(p, t, a) {} } },
//   breaks: { 1: ['plate'], 2: ['horn'] }               // joints that fly off when that phase begins
// })
// MIRRORING: a joint whose parts sit on both sides becomes two, 'arm+' (right, x > 0) and 'arm-' (left). `at`, hits and points are written for the right side.
// In a pose, p('arm', ...) moves both, mirrored (x and r flip on the left). 'arm+' or 'arm-' moves one. 'arm*' is the side the move was started with, 'arm!' the other.
// POSE CHANNELS (all are offsets that add up; 0 = rest): x, y (px, y down), r (radians, clockwise), s (scale, .1 = 10% bigger), sx, sy, z (height, px),
//   rx (tips the far end away or toward you), ry (rolls like a banking plane), g (0..1 lights the joint up).
const RIGS = {}, RIG = {};
let rig;
{
  const CH = ['x', 'y', 'r', 's', 'sx', 'sy', 'z', 'rx', 'ry', 'g'], N = CH.length, MIRROR = { x: 1, r: 1, ry: 1 }, IX = Object.fromEntries(CH.map((c, i) => [c, i]));
  const centre = p => { let x = 0; for (let i = 0; i < p.length; i += 2) x += p[i]; return x / (p.length / 2); };
  rig = (name, def) => {
    const base = MODELS[name], jd = def.joints || {}, own = base.parts.map(q => jd[q.joint] ? q.joint : null); // parts drawn under k.j(name) belong to that joint
    for (const j in jd) for (const i of jd[j].parts || []) own[i] = j;
    if (def.extra) { for (const q of modelParts(def.extra)) { base.parts.push(q); own.push(q.joint || null); } base.box = partsBox(base.parts); }
    if (def.drop) { const gone = new Set(def.drop); base.parts = base.parts.filter((q, i) => !gone.has(i)); for (let i = own.length - 1; i >= 0; i--) if (gone.has(i)) own.splice(i, 1); base.box = partsBox(base.parts); }
    const groups = { body: [] }, sided = {};
    for (const j in jd) { const l = base.parts.filter((q, i) => own[i] === j), a = l.some(q => centre(q.p) > .01), b = l.some(q => centre(q.p) < -.01); sided[j] = jd[j].mirror !== undefined ? jd[j].mirror : a && b && Math.abs(jd[j].at[0]) > 1; }
    base.parts.forEach((q, i) => { const j = own[i], id = !j ? 'body' : sided[j] ? j + (centre(q.p) >= 0 ? '+' : '-') : j; (groups[id] = groups[id] || []).push(q); });
    const list = [{ id: 'body', at: jd.body ? jd.body.at : [0, 0], parent: -1, z: jd.body && jd.body.z }], at = { body: 0 };
    const add = j => {
      if (j === 'body' || at[j] !== undefined || at[j + '+'] !== undefined) return; const d = jd[j]; if (!d) throw Error(name + ': no joint ' + j); const par = d.in || 'body'; add(par);
      for (const s of sided[j] ? ['+', '-'] : ['']) { const id = j + s; at[id] = list.length; list.push({ id, at: s === '-' ? [-d.at[0], d.at[1]] : d.at, parent: at[par + s] !== undefined ? at[par + s] : at[par], z: d.z }); }
    };
    for (const j in jd) add(j);
    for (const q of list) { const l = groups[q.id] || []; q.parts = l; q.name = name + '.' + q.id; const zs = l.map(o => o.z); q.zm = zs.length ? zs.reduce((a, b) => a + b, 0) / zs.length : 0; if (q.z === undefined) q.z = q.zm; if (l.length) MODELS[q.name] = { ...base, name: q.name, parts: l, box: partsBox(l), limb: true, base: name, joint: q.id }; }
    const R = RIGS[name] = { name, list, at, sided, moves: {}, idle: null, points: {}, breaks: {}, ...def, hitList: [], order: list.map((q, i) => i).filter(i => list[i].parts.length).sort((a, b) => list[a].z - list[b].z || a - b) };
    for (const [x, y, r, j = 'body'] of def.hits || []) if (at[j + '+'] !== undefined) R.hitList.push([x, y, r, at[j + '+']], [-x, y, r, at[j + '-']]); else R.hitList.push([x, y, r, at[j]]);
    for (const h of R.hitList) if (h[3] === undefined) throw Error(name + ': hit circle on an unknown joint');
    const pt = {}; for (const k in R.points) { const [j, x, y] = R.points[k]; if (at[j + '+'] !== undefined) { pt[k + '+'] = [at[j + '+'], x, y]; pt[k + '-'] = [at[j + '-'], -x, y]; } else if (at[j] === undefined) throw Error(name + ': point ' + k + ' on an unknown joint'); else if (Math.abs(x) > .01 && !/[+-]$/.test(j) && !/[+-]$/.test(k)) { pt[k + '+'] = [at[j], x, y]; pt[k + '-'] = [at[j], -x, y]; pt[k] = pt[k + '+']; } else pt[k] = [at[j], x, y]; }
    R.pt = pt; return R;
  };

  // ---------- poses ----------
  const ease = k => k * k * (3 - 2 * k), out = k => 1 - (1 - k) ** 3, back = k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
  const put = (R, P, id, o, w, flip) => { const i = R.at[id] * N; for (const c in o) { const k = IX[c]; if (k !== undefined) P[i + k] += o[c] * w * (flip && MIRROR[c] ? -1 : 1); } };
  // p(joint, offsets, weight)
  const writer = (R, P, side) => (n, o, w = 1) => {
    const e = n[n.length - 1]; if (e === '*' || e === '!') { const s = (e === '*') === (side > 0) ? '+' : '-', b = n.slice(0, -1); if (R.at[b + s] !== undefined) put(R, P, b + s, o, w, s === '-'); else if (R.at[b] !== undefined) put(R, P, b, o, w, side < 0); return; }
    if (R.at[n] !== undefined) put(R, P, n, o, w, e === '-'); else if (R.at[n + '+'] !== undefined) { put(R, P, n + '+', o, w, false); put(R, P, n + '-', o, w, true); }
  };
  RIG.start = (e, name, o = {}) => {
    const R = RIGS[e.model], m = R && R.moves[name]; if (!m) { if (R) console.warn('no move', e.model, name); return { m: { wind: o.wind || .5 }, wind: o.wind || .5, done: true }; }
    const a = { name, m, side: o.side || 1, t: 0, wind: o.wind ?? m.wind ?? .5, hit: m.hit ?? .12, hold: o.hold ?? m.hold ?? 0, rest: o.rest ?? m.rest ?? .4, seed: (e.acts || []).length }; (e.acts = e.acts || []).push(a); return a;
  };
  RIG.free = (e, name) => { for (const a of e.acts || []) if ((!name || a.name === name) && a.t < a.wind + a.hit + a.hold) a.hold = Math.max(0, a.t - a.wind - a.hit); };
  RIG.step = (e, dt) => { if (!e.acts || !e.acts.length) return; for (const a of e.acts) a.t += dt; e.acts = e.acts.filter(a => a.t < a.wind + a.hit + a.hold + a.rest); };
  // stage of a move: ['wind', 0..1] ['hit', 0..1] ['hold', seconds] ['rest', 0..1]
  RIG.stage = a => { let t = a.t; if (t < a.wind) return ['wind', t / a.wind]; t -= a.wind; if (t < a.hit) return ['hit', t / a.hit]; t -= a.hit; if (t < a.hold) return ['hold', t]; return ['rest', Math.min(1, (t - a.hold) / (a.rest || .01))]; };
  RIG.pose = (e, t) => {
    const R = RIGS[e.model], P = e.pose && e.pose.length === R.list.length * N ? e.pose.fill(0) : (e.pose = new Float32Array(R.list.length * N)), p = writer(R, P, 1);
    if (R.idle) R.idle(p, t + (e.seed || 0), e); else p('body', { y: Math.sin(t * 2 + (e.seed || 0)) * 1.5 });
    for (const a of e.acts || []) {
      const m = a.m, [st, k] = RIG.stage(a), q = writer(R, P, a.side), w = m.w || {}, s = m.s || {};
      if (st === 'wind') { const f = ease(Math.min(1, k * 1.25)); for (const j in w) { q(j, w[j], f); q(j, { r: Math.sin(t * 61 + j.length) * .035 * k * k, x: Math.sin(t * 73 + j.length * 2) * 1.1 * k * k }); } for (const j of m.lit || []) q(j, { g: k * (.65 + .35 * Math.sin(t * (10 + 30 * k))) }); }
      else if (st === 'hit') { const f = back(k); for (const j in w) q(j, w[j], 1 - f); for (const j in s) q(j, s[j], f); for (const j of m.lit || []) q(j, { g: 1 }); }
      else if (st === 'hold') { for (const j in s) q(j, s[j]); for (const j of m.lit || []) q(j, { g: .7 + .3 * Math.sin(t * 30) }); if (m.live) m.live(q, k, a, t); }
      else { const f = 1 - ease(k); for (const j in s) q(j, s[j], f); for (const j of m.lit || []) q(j, { g: f * f });
        if (m.live && a.hold > 0) m.live((n, o, v = 1) => q(n, o.r === undefined ? o : { ...o, r: Math.atan2(Math.sin(o.r), Math.cos(o.r)) }, v * f), a.hold, a, t); } // what the hold did fades out too, or a swung lance would be back in one frame; whole turns are not wound back
      if (m.always) m.always(q, st, k, a, t);
    }
    if (e.stun > 0) for (let i = 1; i < R.list.length; i++) { const k = Math.min(1, e.stun); P[i * N + 2] += Math.sin(t * 47 + i * 2.1) * .14 * k; P[i * N] += Math.sin(t * 59 + i) * 3 * k; }
    return P;
  };
  // 2D matrices [a, b, c, d, e, f] per joint, in model space. Tilt becomes foreshortening plus parallax by height.
  const mul = (o, m, a, b, c, d, e, f) => { o[0] = m[0] * a + m[2] * b; o[1] = m[1] * a + m[3] * b; o[2] = m[0] * c + m[2] * d; o[3] = m[1] * c + m[3] * d; o[4] = m[0] * e + m[2] * f + m[4]; o[5] = m[1] * e + m[3] * f + m[5]; };
  RIG.mats = (R, P, out) => {
    out = out || []; const top = [1, 0, 0, 1, 0, 0], RX = P[7], RY = P[8], z0 = R.list[0].zm;
    for (let i = 0; i < R.list.length; i++) {
      const q = R.list[i], k = i * N, r = P[k + 2], s = 1 + P[k + 3] + P[k + 6] * .004, sx = s * (1 + P[k + 4]) * Math.cos(P[k + 8]), sy = s * (1 + P[k + 5]) * Math.cos(P[k + 7]), c = Math.cos(r), n = Math.sin(r), [ax, ay] = q.at, m = out[i] || (out[i] = [1, 0, 0, 1, 0, 0]);
      const h = i ? (q.zm - z0) * .9 : 0, a = c * sx, b = n * sx, cc = -n * sy, d = c * sy, tx = ax + P[k] + Math.sin(RY) * h, ty = ay + P[k + 1] - Math.sin(RX) * h;
      mul(m, q.parent < 0 ? top : out[q.parent], a, b, cc, d, tx - a * ax - cc * ay, ty - b * ax - d * ay);
    }
    return out;
  };
  // Where a model point is on screen. e needs x, y, model; the pose is refreshed once per tick.
  RIG.fresh = (e, t) => { if (e.poseT !== t) { e.poseT = t; RIG.pose(e, t); e.mats = RIG.mats(RIGS[e.model], e.pose, e.mats); } return e.mats; };
  RIG.world = (e, i, x, y, t) => { const m = RIG.fresh(e, t)[i], X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5], r = e.rot || 0, c = r ? Math.cos(r) : 1, s = r ? Math.sin(r) : 0; return [e.x + X * c - Y * s, e.y + X * s + Y * c, Math.atan2(m[1], m[0]) + r]; };
  RIG.point = (e, n, t) => { const R = RIGS[e.model]; if (!R) return [e.x, e.y, 0]; const p = R.pt[n] || (R.at[n] !== undefined && [R.at[n], ...R.list[R.at[n]].at]) || R.pt[n + '+']; if (!p) { console.warn('no point', e.model, n); return [e.x, e.y, 0]; } return RIG.world(e, p[0], p[1], p[2], t); };
  RIG.hits = (e, t) => { const R = RIGS[e.model], H = e.hitW || (e.hitW = []); if (e.hitT === t) return H; e.hitT = t; H.length = 0; for (const [x, y, r, j] of R.hitList) { if (e.lost && e.lost.has(R.list[j].id)) continue; const w = RIG.world(e, j, x, y, t); H.push([w[0] - e.x, w[1] - e.y, r]); } return H; };
  // how far a posed model reaches from its origin (any direction), so canvases can be sized for it
  RIG.reach = (R, M) => { let r = 0; for (const i of R.order) { const q = R.list[i], b = q.box || (q.box = partsBox(q.parts)), m = M[i]; for (const x of [b[0], b[2]]) for (const y of [b[1], b[3]]) r = Math.max(r, Math.abs(m[0] * x + m[2] * y + m[4]), Math.abs(m[1] * x + m[3] * y + m[5])); } return r; };
  RIG.N = N; RIG.IX = IX;
}
