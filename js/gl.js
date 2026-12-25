// Real-time 3D for the later eras (WebGL2, no libraries). Turns the flat models into solid meshes, poses their joints, lights them and draws a live 3D ground.
// The plane z = 0 lands exactly on the 2D playfield; higher things lean away from an eye that sits below the middle of the screen, so you see their fronts.
// A style supplies the shaders: see "3D styles" in CONTRACT.md.
const GL3 = { quality: 1, stale: false }; // stale: the context was lost or came back, so pictures made before no longer fit (main.js makes them again)
{
  let gl = null, cv = null, dead = false, tried = false, CW = 0, CH = 0, T = null, hdr = false, progs = new Map(), built = new Map(), meshes = new Map(), quad, shadow = null, grid = null, par = null;
  const D0 = 1100, EYE = [240, 640], ZN = 320, ZF = -700, SUN = [.42, .5];
  const err = m => { console.error('GL3: ' + m); };

  GL3.ok = () => {
    if (tried) return !!gl && !dead && !gl.isContextLost(); tried = true;
    try { cv = mkCanvas(16, 16); gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' }); } catch { gl = null; }
    if (!gl) return false;
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; fresh(); }); cv.addEventListener('webglcontextrestored', () => { dead = false; progs = new Map(); built = new Map(); meshes = new Map(); T = null; shadow = grid = null; CW = CH = 0; setup(); fresh(); });
    setup(); return true;
  };
  const setup = () => { hdr = !!gl.getExtension('EXT_color_buffer_float'); par = gl.getExtension('KHR_parallel_shader_compile'); quad = gl.createVertexArray(); }, fresh = () => { GL3.stale = true; for (const s of Shelf.all) s.clear(); if (GL3.onchange) GL3.onchange(); };

  // ---------------------------------------------------------------- meshes
  // vertex: position 3, normal 3, colour 3, glow, seed, edge (0 rim .. 1 middle), material (index in 'abcdwg')
  const F = 13, MAT = 'abcdwg';
  const hullLift = (z, big) => z * 1.15 + (big ? Math.max(0, z - 6) * .9 : 0);
  const area = p => { let a = 0; for (let i = 0, n = p.length; i < n; i++) { const q = p[(i + 1) % n]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };
  function inset(p, d) { const n = p.length, en = i => { const a = p[i], b = p[(i + 1) % n], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l]; }; return p.map((v, i) => { const a = en((i + n - 1) % n), c = en(i), k = Math.max(.4, 1 + a[0] * c[0] + a[1] * c[1]); return [v[0] + (a[0] + c[0]) / k * d, v[1] + (a[1] + c[1]) / k * d]; }); }
  function ears(p) { // triangulate a simple polygon (counter-clockwise by area sign > 0)
    const ix = p.map((_, i) => i), t = [], cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let guard = 0;
    while (ix.length > 3 && guard++ < 400) { let cut = false; for (let i = 0; i < ix.length; i++) { const a = ix[(i + ix.length - 1) % ix.length], b = ix[i], c = ix[(i + 1) % ix.length]; if (cr(p[a], p[b], p[c]) <= 1e-6) continue; let ok = true; for (const o of ix) if (o !== a && o !== b && o !== c && cr(p[a], p[b], p[o]) >= -1e-6 && cr(p[b], p[c], p[o]) >= -1e-6 && cr(p[c], p[a], p[o]) >= -1e-6) { ok = false; break; } if (ok) { t.push(a, b, c); ix.splice(i, 1); cut = true; break; } } if (!cut) { ix.splice(0, 1); } }
    if (ix.length === 3) t.push(...ix); return t;
  }
  class Mesh {
    constructor() { this.v = []; this.r = 0; }
    vert(p, n, c, glow, seed, edge, mat) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], glow, seed, edge, mat); }
    tri(a, b, c, na, nb, nc, o, ea = 1, eb = 1, ec = 1) { this.vert(a, na, o.c, o.glow, o.seed, ea, o.mat); this.vert(b, nb, o.c, o.glow, o.seed, eb, o.mat); this.vert(c, nc, o.c, o.glow, o.seed, ec, o.mat); }
    flat(a, b, c, o, e = .5) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; n[0] /= l; n[1] /= l; n[2] /= l; this.tri(a, b, c, n, n, n, o, e, e, e); }
    quad(a, b, c, d, o, e) { this.flat(a, b, c, o, e); this.flat(a, c, d, o, e); }
    // A plate with walls, a rounded rim and a slightly crowned top. pts [[x, y]...], zb..zt. o = { c: [r, g, b] 0..1, glow, seed, mat, bevel, crown }
    plate(pts, zb, zt, o) {
      if (area(pts) < 0) pts = pts.slice().reverse(); const n = pts.length; let per = 0; for (let i = 0; i < n; i++) per += Math.hypot(pts[(i + 1) % n][0] - pts[i][0], pts[(i + 1) % n][1] - pts[i][1]);
      const inr = 2 * area(pts) / per, b = Math.min(o.bevel || 2.4, inr * .4), c2 = Math.min(9, inr * .55), cr = o.crown !== undefined ? o.crown : Math.min(2.6, inr * .16);
      const R = [[pts, zb, 0, 0], [pts, zt - b, 0, 0], [inset(pts, b * .3), zt - b * .3, .7, .1], [inset(pts, b), zt, .97, .3], [inset(pts, c2), zt + cr, 1, 1]];
      for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, [A, za, ua, ea] = R[k], [B, zz, ub, eb] = R[k + 1], dx = pts[j][0] - pts[i][0], dy = pts[j][1] - pts[i][1], l = Math.hypot(dx, dy) || 1, nr = u => { const h = Math.sqrt(1 - u * u); return [dy / l * h, -dx / l * h, u]; };
        const a = [A[i][0], A[i][1], za], q = [A[j][0], A[j][1], za], r = [B[j][0], B[j][1], zz], s = [B[i][0], B[i][1], zz], n1 = nr(ua), n2 = nr(ub); this.tri(a, q, r, n1, n1, n2, o, ea, ea, eb); this.tri(a, r, s, n1, n2, n2, o, ea, eb, eb);
      }
      const top = R[4][0], up = [0, 0, 1]; for (let t = ears(top), i = 0; i < t.length; i += 3) this.tri([...top[t[i]], zt + cr], [...top[t[i + 1]], zt + cr], [...top[t[i + 2]], zt + cr], up, up, up, o);
    }
    // A round part: cylinder with a domed top
    dome(cx, cy, rx, ry, zb, zt, o, seg = 20) {
      const h = Math.min(Math.min(rx, ry) * .8, (zt - zb) * .9 + 2), zs = zt - h * .55, P = (s, i) => { const a = i / seg * TAU; return [cx + Math.cos(a) * rx * s, cy + Math.sin(a) * ry * s, zs + h * Math.sqrt(Math.max(0, 1 - s * s))]; }, Nn = p => { const n = [(p[0] - cx) / (rx * rx), (p[1] - cy) / (ry * ry), (p[2] - zs + .02) / (h * h)], l = Math.hypot(...n) || 1; return n.map(v => v / l); };
      const S = [1, .92, .74, .5, .25, 0]; for (let i = 0; i < seg; i++) { const a = P(1, i), b = P(1, i + 1), na = Nn([...a.slice(0, 2), zs]), nb = Nn([...b.slice(0, 2), zs]), a0 = [a[0], a[1], zb], b0 = [b[0], b[1], zb]; this.tri(a0, b0, b, na, nb, nb, o, 0, 0, 0); this.tri(a0, b, a, na, nb, na, o, 0, 0, 0); for (let k = 0; k < 5; k++) { const p = P(S[k], i), q = P(S[k], i + 1), r = P(S[k + 1], i + 1), t = P(S[k + 1], i), e = 1 - S[k], f = 1 - S[k + 1]; this.tri(p, q, r, Nn(p), Nn(q), Nn(r), o, e, e, f); if (k < 4) this.tri(p, r, t, Nn(p), Nn(r), Nn(t), o, e, f, f); } }
    }
    box(x, y, z, w, d, h, o) { const X = w / 2, Y = d / 2; this.plate([[x - X, y - Y], [x + X, y - Y], [x + X, y + Y], [x - X, y + Y]], z, z + h, { crown: 0, bevel: 1.4, ...o }); }
    // a tube between two points
    tube(a, b, r, o, seg = 8, r2 = r) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, w = d.map(v => v / l), u0 = Math.abs(w[2]) < .9 ? [0, 0, 1] : [1, 0, 0], u = [w[1] * u0[2] - w[2] * u0[1], w[2] * u0[0] - w[0] * u0[2], w[0] * u0[1] - w[1] * u0[0]], ul = Math.hypot(...u); u.forEach((v, i) => { u[i] = v / ul; }); const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]]; const at = (p, i, R) => { const c = Math.cos(i / seg * TAU), s = Math.sin(i / seg * TAU), n = [0, 1, 2].map(k => u[k] * c + v[k] * s); return [[0, 1, 2].map(k => p[k] + n[k] * R), n]; }; for (let i = 0; i < seg; i++) { const [p, n] = at(a, i, r), [q, m] = at(a, i + 1, r), [s, m2] = at(b, i + 1, r2), [t, n2] = at(b, i, r2); this.tri(p, q, s, n, m, m2, o, .4, .4, .4); this.tri(p, s, t, n, m2, n2, o, .4, .4, .4); } }
    done() { const b = gl.createBuffer(); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); const v = new Float32Array(this.v); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 4, 9]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, F * 4, o * 4); }); this.n = v.length / F; for (let i = 0; i < v.length; i += F) this.r = Math.max(this.r, Math.hypot(v[i], v[i + 1])); this.v = null; return this; }
  }
  const pairs = p => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); return o; };
  const rgb1 = h => hexRgb(h).map(v => v / 255);
  // parts → mesh. z0 = height that sits on the play plane
  function modelMesh(parts, pal, big, z0, tall = 1) {
    const m = new Mesh(); parts.forEach((q, i) => { const zt = (hullLift(q.z, big) + i * .015 - z0) * tall, zb = (hullLift(q.z - q.t, big) - 2 - z0) * tall, o = { c: rgb1(pal[q.c]), glow: q.c === 'g' ? 1 : 0, seed: (i * 7 % 31) / 31, mat: MAT.indexOf(q.c) }; if (q.disc) { const b = partsBox([q]); m.dome((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, (b[2] - b[0]) / 2, (b[3] - b[1]) / 2, zb, zt, o, Math.max(6, Math.min(24, q.p.length / 2 <= 10 ? q.p.length / 2 : 22))); } else m.plate(pairs(q.p), zb, zt, o); }); return m.done();
  }
  const isBig = m => !!m.boss || (m.base || m.name).startsWith('mini'), midZ = m => { const l = MODELS[m.base || m.name].parts; let a = 1e9, b = -1e9; for (const q of l) { a = Math.min(a, hullLift(q.z - q.t, isBig(m))); b = Math.max(b, hullLift(q.z, isBig(m))); } return (a + b) / 2; };
  GL3.mesh = (name, tall) => { const k = name + (tall || ''); let m = meshes.get(k); if (!m) { const M = MODELS[name]; meshes.set(k, m = modelMesh(M.parts, M.pal, isBig(M), M.group === 'world' ? 0 : midZ(M), tall)); } return m; };
  // your own mesh: GL3.make('crane', m => { m.box(...); m.tube(...); m.dome(...); m.plate(...); })
  GL3.make = (key, fn) => { let m = meshes.get('#' + key); if (!m) { const q = new Mesh(); fn(q); meshes.set('#' + key, m = q.done()); } return m; };
  GL3.col = (hex, o = {}) => ({ c: rgb1(hex), glow: 0, seed: hashStr(hex) % 31 / 31, mat: 0, ...o });

  // ---------------------------------------------------------------- matrices (column-major 4x4)
  const M4 = GL3.M4 = {
    id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    mul: (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
    // move to (x, y, z), turn r about the view axis, tip rx, roll ry, scale
    trs: (x, y, z, r = 0, rx = 0, ry = 0, sx = 1, sy = 1, sz = 1) => { const cr = Math.cos(r), sr = Math.sin(r), cx = Math.cos(rx), s_x = Math.sin(rx), cy = Math.cos(ry), s_y = Math.sin(ry); /* Rz * Rx * Ry */ const a = [cr * cy - sr * s_x * s_y, sr * cy + cr * s_x * s_y, -cx * s_y, -sr * cx, cr * cx, s_x, cr * s_y + sr * s_x * cy, sr * s_y - cr * s_x * cy, cx * cy]; return [a[0] * sx, a[1] * sx, a[2] * sx, 0, a[3] * sy, a[4] * sy, a[5] * sy, 0, a[6] * sz, a[7] * sz, a[8] * sz, 0, x, y, z, 1]; }
  };

  // ---------------------------------------------------------------- shaders
  const LIB = `#version 300 es
precision highp float; precision highp int;
uniform float uT, uD; uniform vec2 uEye; uniform vec4 uView; uniform vec2 uZ; uniform float uScroll; uniform int uKind, uTheme; uniform vec3 uRamp[5]; uniform vec3 uAcc; uniform float uShift;
float hash(vec2 p){ uvec2 q = uvec2(ivec2(floor(p)) + 32768); uint n = q.x * 374761393u + q.y * 668265263u; n = (n ^ (n >> 13)) * 1274126177u; return float((n ^ (n >> 16)) & 0xffffffu) / 16777215.; }
float noise(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return s; }
vec3 ramp(float k){ k = clamp(k, 0., 1.) * 4.; int i = int(min(floor(k), 3.)); return mix(uRamp[i], uRamp[i+1], k - float(i)); }
vec4 project(vec3 p){ float w = (uD - p.z) / uD; vec2 s = uEye + (p.xy - uEye) / w; vec2 c = (s - uView.xy) / uView.zw * 2. - 1.; float w0 = (uD - uZ.x) / uD, w1 = (uD - uZ.y) / uD, B = -2. / (1. / w0 - 1. / w1), A = 1. - B / w1; return vec4(c.x * w, -c.y * w, A * w + B, w); }
`;
  const VS = ground => LIB + ground + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec4 aQ;
uniform mat4 uM; uniform float uStick; uniform float uGround; uniform vec2 uGrid; uniform float uShadowPass; uniform vec2 uSunXY; uniform float uGrow;
out vec3 vP, vN, vM, vC; out vec4 vQ; out float vH;
void main(){
  vec3 p, n; vH = 0.;
  if (uGround > .5) { vec2 g = aP.xy * uGrid; g.y -= mod(-uScroll, uGrid.y); vec2 w = vec2(g.x, g.y - uScroll); float h = ground(w), e = 3.; vec3 q = vec3(g, max(h, level())); n = normalize(vec3(ground(w - vec2(e,0)) - ground(w + vec2(e,0)), ground(w - vec2(0,e)) - ground(w + vec2(0,e)), 2.*e)); if (h < level()) n = vec3(0,0,1); p = q + vec3(-uShift * 14., 0, 0); vH = h; vM = vec3(w, h); vC = vec3(0); vQ = vec4(0); }
  else { vec4 q = uM * vec4(aP + aN * uGrow, 1); n = normalize(mat3(uM) * aN); p = q.xyz; if (uStick > .5) { p.z += max(ground(vec2(uM[3][0], uM[3][1] - uScroll)), level()); p.x -= uShift * 14.; } vM = aP; vC = aC; vQ = aQ; }
  vP = p; vN = n;
  if (uShadowPass > .5) { vec2 s = p.xy + uSunXY * (0. - p.z); vec2 c = (s - vec2(-140, -160)) / vec2(760, 1040) * 2. - 1.; gl_Position = vec4(c, 1. - (p.z - uZ.y) / (uZ.x - uZ.y) * 2., 1); }
  else gl_Position = project(p);
}`;
  const FS = (style, ground) => LIB + ground + `
in vec3 vP, vN, vM, vC; in vec4 vQ; in float vH; layout(location=0) out vec4 oC; layout(location=1) out vec4 oD;
uniform float uGround, uGlow, uAlpha, uId, uStick, uHasShadow, uGrow; uniform vec4 uFlash; uniform vec3 uTint; uniform vec2 uSunXY; uniform vec4 uL[8]; uniform vec3 uLC[8]; uniform highp sampler2DShadow uShadow;
struct Surf { vec3 base; vec3 n; vec3 p; vec3 m; vec3 v; float glow; float seed; float edge; int mat; float h; float shadow; bool world; };
vec3 sunDir(){ return normalize(vec3(-uSunXY, 1.)); }
float shadowAt(vec3 p){ if (uHasShadow < .5) return 1.; vec2 s = p.xy + uSunXY * (0. - p.z); vec2 c = (s - vec2(-140, -160)) / vec2(760, 1040); float z = 1. - (p.z + 2.5 - uZ.y) / (uZ.x - uZ.y), a = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) a += texture(uShadow, vec3(c + vec2(x, y) * vec2(1.1/760., 1.1/1040.) * 1.6, z)); return a / 9.; }
// light from explosions, beams and muzzles near this point
vec3 lamps(vec3 p, vec3 n){ vec3 s = vec3(0); for (int i = 0; i < 8; i++) { vec3 d = uL[i].xyz - p; float r = uL[i].w; if (r <= 0.) continue; float l = length(d), k = max(0., 1. - l / r); s += uLC[i] * k * k * (.35 + .65 * max(0., dot(n, d / max(l, .01)))); } return s; }
${style.glsl}
void main(){
  Surf s; s.p = vP; s.n = normalize(vN); s.m = vM; s.v = normalize(vec3(uEye, uD) - vP); s.glow = vQ.x; s.seed = vQ.y; s.edge = vQ.z; s.mat = int(vQ.w + .5); s.h = vH; s.world = uGround > .5 || uStick > .5; s.shadow = shadowAt(vP); s.base = vC * uTint;
  vec4 c; if (uGrow > 0.) c = outline(s); else if (uGround > .5) c = terrain(s); else c = shade(s, uGlow);
  c.rgb = mix(c.rgb, uFlash.rgb, uFlash.a); oC = vec4(c.rgb * c.a, c.a) * uAlpha; oD = vec4(s.n.xy * .5 + .5, uId + vQ.y * .02, clamp((vP.z - uZ.y) / (uZ.x - uZ.y), 0., 1.));
}`;
  const QV = `#version 300 es
out vec2 uv; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = p; gl_Position = vec4(p * 2. - 1., 0, 1); }`;
  // A program is started first and asked for its result as late as possible, so the browser can build several side by side. The same source is only built once.
  const start = (v, f, label) => { const k = v + f; let q = built.get(k); if (q) return q; const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return [h, s]; }); gl.linkProgram(p); built.set(k, q = { p, sh, label, u: null }); return q; };
  const finish = q => { if (q.u) return q; if (q.bad) return null; const { p, sh, label } = q; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { q.bad = true; if (gl.isContextLost()) return null; for (const [h, s] of sh) if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(h), n = +(/0:(\d+)/.exec(log) || [])[1]; err(label + ' ' + log + '\n' + s.split('\n').slice(Math.max(0, n - 3), n + 1).join('\n')); return null; } err(label + ' ' + gl.getProgramInfoLog(p)); return null; } const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } for (const [h] of sh) gl.deleteShader(h); q.u = u; q.sh = null; return q; };
  const PLAIN = { glsl: `vec4 shade(Surf s, float g){ float l = .35 + .65 * max(0., dot(s.n, sunDir())) * s.shadow; return vec4(s.base * l + s.base * (s.glow + g), 1); } vec4 terrain(Surf s){ return vec4(ramp(s.h / 90. + .5) * (.35 + .65 * max(0., dot(s.n, sunDir())) * s.shadow), 1); } vec4 outline(Surf s){ return vec4(0,0,0,1); }`, post: 'vec4 post(vec2 uv, vec4 c){ return c; }' };
  // later = only start it
  const program = (style, later) => { let P = progs.get(style); if (!P) { const G = (window.WORLD3 && WORLD3.glsl) || 'float level(){ return -9999.; } float ground(vec2 p){ return -170. + fbm(p / 90.) * 50.; }';
    const head = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uCol, uDat, uBloom; uniform vec2 uPx, uMax, uSun; uniform highp int uTheme; uniform float uT, uOpaque; uniform vec4 uView; `, post = p => head + `vec4 col(vec2 u){ return texture(uCol, min(u, uMax - uPx * .5)); } vec4 dat(vec2 u){ return texture(uDat, min(u, uMax - uPx * .5)); } vec4 bloom(vec2 u){ return texture(uBloom, min(u, uMax - uPx * .5)); } float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }\n` + p + `\nvoid main(){ vec2 u = uv * uMax; o = post(u, col(u)); }`;
    P = { wait: { mesh: [start(VS(G), FS(style, G), style.name + ' mesh'), () => start(VS(G), FS(PLAIN, G), 'plain')], post: [start(QV, post(style.post || PLAIN.post), style.name + ' post'), () => start(QV, post(PLAIN.post), 'plain post')] } };
    if (style.shadows !== false) P.wait.depth = [start(VS(G), '#version 300 es\nprecision mediump float; out vec4 o; void main(){ o = vec4(1); }', 'depth')];
    if (style.bloom) P.wait.bright = [start(QV, head + `void main(){ vec2 u = uv * uMax; vec4 c = vec4(0); for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) c += texture(uCol, min(u + (vec2(x, y) * 2. - 1.) * uPx, uMax - uPx * .5)); c *= .25; float l = max(c.r, max(c.g, c.b)); o = vec4(c.rgb * smoothstep(${(style.bloomFrom || .8).toFixed(3)}, ${((style.bloomFrom || .8) + .5).toFixed(3)}, l), 1); }`, 'bright')], P.wait.blur = [start(QV, head + `uniform vec2 uDir; void main(){ vec2 u = uv * uMax; vec4 c = texture(uCol, u) * .227; vec2 d = uDir * uPx; c += (texture(uCol, min(u + d * 1.38, uMax - uPx * .5)) + texture(uCol, u - d * 1.38)) * .316; c += (texture(uCol, min(u + d * 3.23, uMax - uPx * .5)) + texture(uCol, u - d * 3.23)) * .0702; o = c; }`, 'blur')];
    progs.set(style, P); }
    if (!later && P.wait) { for (const k in P.wait) { const [q, spare] = P.wait[k]; P[k] = finish(q) || (spare && finish(spare())); if (!P[k]) dead = true; } P.wait = null; } return dead ? null : P; }; // a graphics driver that cannot build even the plain one: play on without 3D

  // ---------------------------------------------------------------- targets
  const tex = (w, h, f, filter = gl.LINEAR) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const fbo = (...l) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); l.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(l.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
  function size(w, h) {
    if (w <= CW && h <= CH && T) return; CW = Math.max(CW, w); CH = Math.max(CH, h); cv.width = CW; cv.height = CH;
    if (T) { T.tex.forEach(t => gl.deleteTexture(t)); T.rb.forEach(r => gl.deleteRenderbuffer(r)); T.fb.forEach(f => gl.deleteFramebuffer(f)); }
    const cf = hdr ? gl.RGBA16F : gl.RGBA8, rb = f => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), f, CW, CH); return r; };
    const c = tex(CW, CH, cf), d = tex(CW, CH, gl.RGBA8), r = [rb(cf), rb(gl.RGBA8), rb(gl.DEPTH_COMPONENT24)], ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r[0]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.RENDERBUFFER, r[1]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r[2]);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { if (hdr) { hdr = false; T = null; CW = 0; size(w, h); return; } err('framebuffer'); }
    const bw = CW >> 2, bh = CH >> 2, b1 = tex(bw, bh, cf), b2 = tex(bw, bh, cf); T = { ms, c, d, fc: fbo(c), fd: fbo(d), b1, b2, f1: fbo(b1), f2: fbo(b2), tex: [c, d, b1, b2], rb: r }; T.fb = [T.ms, T.fc, T.fd, T.f1, T.f2];
  }
  // style.hard: draw straight into the textures with one sample per pixel, for the jagged edges of early consoles (and it is cheaper)
  function single() { if (T.ss) return T.ss; const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, CW, CH); T.ss = fbo(T.c, T.d); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); T.rb.push(r); T.fb.push(T.ss); return T.ss; }
  const SH = [1024, 1400];
  function shadowMap() { if (shadow) return shadow; const t = tex(...SH, gl.DEPTH_COMPONENT24); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); return shadow = { t, f }; }
  const GX = 11, GY = 11; // terrain cells in logical px
  const gridMesh = () => { if (grid && grid.gl === gl && gl.isVertexArray(grid.vao)) return grid; const nx = 64, ny = 108, v = [], x0 = -10, y0 = -23; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const a = [x + x0, y + y0], b = [a[0] + 1, a[1]], c = [a[0] + 1, a[1] + 1], d = [a[0], a[1] + 1]; for (const p of (x + y) % 2 ? [a, b, c, a, c, d] : [a, b, d, b, c, d]) v.push(p[0], p[1], 0); } const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); return grid = { vao, n: v.length / 3, gl }; };

  // ---------------------------------------------------------------- render
  // o: style, items [{ mesh, m, flash, glow, alpha, tint, stick, id }], view [x, y, w, h] in logical px, scale (device px per logical px),
  //    at [x, y] + keep: put the picture there on the canvas and leave what is already on it (device px, for contact sheets),
  //    world: null | { theme, scroll, shift }, casters (extra items that only throw shadows), lights, t, eye, D, clear. Returns { canvas, w, h } (picture in the top-left corner).
  GL3.render = o => {
    if (!GL3.ok()) return null; const st = o.style, P = program(st); if (!P) return null; const [ox, oy] = o.at || [0, 0], pw = Math.max(1, Math.round(o.view[2] * o.scale)), ph = Math.max(1, Math.round(o.view[3] * o.scale)); size(pw, ph); shadowMap();
    const W3 = o.world, themeI = W3 ? W3.theme : o.theme || 0, th = THEMES[themeI], sun = st.sun || SUN, eye = o.eye || st.eye || EYE, D = o.D || st.D || D0, shadows = st.shadows !== false && (W3 || st.selfShadow);
    const common = u => { gl.uniform1f(u.uT, o.t || 0); gl.uniform1f(u.uD, D); gl.uniform2f(u.uEye, eye[0], eye[1]); gl.uniform4f(u.uView, ...o.view); gl.uniform2f(u.uZ, ZN, ZF); gl.uniform1f(u.uScroll, W3 ? W3.scroll : 0); gl.uniform1f(u.uShift, W3 ? W3.shift || 0 : 0); gl.uniform1i(u.uKind, ['ground', 'water', 'lava', 'sky', 'space', 'organic', 'grid'].indexOf(th.kind)); gl.uniform1i(u.uTheme, themeI); gl.uniform3fv(u.uRamp, th.ramp.flatMap(rgb1)); gl.uniform3fv(u.uAcc, rgb1(th.accent)); gl.uniform2f(u.uSunXY, sun[0], sun[1]); if (u.uGrow) gl.uniform1f(u.uGrow, 0); const far = th.kind === 'space' || th.kind === 'sky' ? 1.45 : 1; gl.uniform2f(u.uGrid, GX * far, GY * far); };
    const drawAll = (u, list, full) => { for (const q of list) { if (!q.mesh) continue; gl.uniformMatrix4fv(u.uM, false, q.m); gl.uniform1f(u.uStick, q.stick ? 1 : 0); if (full) { const f = q.flash; gl.uniform4f(u.uFlash, f ? f[0] : 1, f ? f[1] : 1, f ? f[2] : 1, f ? f[3] : 0); gl.uniform1f(u.uGlow, q.glow || 0); gl.uniform1f(u.uAlpha, q.alpha === undefined ? 1 : q.alpha); gl.uniform3fv(u.uTint, q.tint || [1, 1, 1]); gl.uniform1f(u.uId, q.id || 0); } gl.bindVertexArray(q.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, q.mesh.n); } };
    const terrain = (u, on) => { gl.uniform1f(u.uGround, on ? 1 : 0); if (on) { const g = gridMesh(); gl.uniform1f(u.uStick, 0); gl.bindVertexArray(g.vao); gl.drawArrays(gl.TRIANGLES, 0, g.n); gl.uniform1f(u.uGround, 0); } };
    gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    if (shadows) { const s = shadowMap(), q = P.depth; gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.viewport(0, 0, ...SH); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(q.p); common(q.u); gl.uniform1f(q.u.uShadowPass, 1); gl.uniform1f(q.u.uGround, 0); drawAll(q.u, o.items); if (o.casters) drawAll(q.u, o.casters); gl.uniform1f(q.u.uShadowPass, 0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, st.hard ? single() : T.ms); gl.viewport(0, 0, pw, ph); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, pw, ph); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.clearBufferfv(gl.COLOR, 0, o.clear || [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [.5, .5, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
    const q = P.mesh, u = q.u; gl.useProgram(q.p); common(u); if (u.uShadowPass) gl.uniform1f(u.uShadowPass, 0); gl.uniform1f(u.uHasShadow, shadows ? 1 : 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadowMap().t); if (u.uShadow) gl.uniform1i(u.uShadow, 0);
    const L = new Float32Array(32), LC = new Float32Array(24); (o.lights || []).slice(0, 8).forEach((l, i) => { L.set([l.x, l.y, l.z === undefined ? 10 : l.z, l.r], i * 4); LC.set(l.c, i * 3); }); if (u.uL) { gl.uniform4fv(u.uL, L); gl.uniform3fv(u.uLC, LC); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform4f(u.uFlash, 0, 0, 0, 0); gl.uniform1f(u.uAlpha, 1); gl.uniform1f(u.uGlow, 0); gl.uniform1f(u.uId, 0); gl.uniform3f(u.uTint, 1, 1, 1); gl.uniform1f(u.uStick, 0);
    if (W3) terrain(u, true); else gl.uniform1f(u.uGround, 0); drawAll(u, o.items, true);
    if (st.outline && u.uGrow) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.frontFace(gl.CCW); gl.uniform1f(u.uGrow, st.outline); drawAll(u, o.items, true); gl.uniform1f(u.uGrow, 0); gl.disable(gl.CULL_FACE); }
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.SCISSOR_TEST); if (!st.hard) for (const [i, f] of [[0, T.fc], [1, T.fd]]) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f); gl.disable(gl.SCISSOR_TEST); gl.blitFramebuffer(0, 0, pw, ph, 0, 0, pw, ph, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    gl.bindVertexArray(quad); const unit = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }, qp = (p, f, w, h, px, x = 0, y = 0) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(x, y, w, h); gl.useProgram(p.p); const v = p.u; if (v.uCol) gl.uniform1i(v.uCol, 0); if (v.uDat) gl.uniform1i(v.uDat, 1); if (v.uBloom) gl.uniform1i(v.uBloom, 2); if (v.uPx) gl.uniform2f(v.uPx, px[0], px[1]); if (v.uMax) gl.uniform2f(v.uMax, px[2], px[3]); if (v.uT) gl.uniform1f(v.uT, o.t || 0); if (v.uOpaque) gl.uniform1f(v.uOpaque, W3 ? 1 : 0); if (v.uView) gl.uniform4f(v.uView, ...o.view); if (v.uSun) gl.uniform2f(v.uSun, sun[0], sun[1]); if (v.uTheme) gl.uniform1i(v.uTheme, themeI); return v; }, tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
    const full = [1 / CW, 1 / CH, pw / CW, ph / CH], bw = Math.max(1, pw >> 2), bh = Math.max(1, ph >> 2), BW = CW >> 2, BH = CH >> 2, bp = [1 / BW, 1 / BH, bw / BW, bh / BH]; unit(2, T.b1); unit(1, T.d); unit(0, T.c);
    if (st.bloom) { unit(2, null); qp(P.bright, T.f1, bw, bh, full); tri(); for (let i = 0; i < 2; i++) for (const [f, t, d] of [[T.f2, T.b1, [1 + i, 0]], [T.f1, T.b2, [0, 1 + i]]]) { unit(0, t); const v = qp(P.blur, f, bw, bh, bp); gl.uniform2f(v.uDir, d[0], d[1]); tri(); } unit(0, T.c); unit(2, T.b1); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (!o.keep) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } // or the row past the picture bleeds in as a thin line
    qp(P.post, null, pw, ph, full, ox, CH - ph - oy); tri(); return { canvas: cv, w: pw, h: ph };
  };

  // ---------------------------------------------------------------- posed models
  // items for a rigged (or plain) model. o: rot, scale, z, flash [r,g,b,a], glow, alpha, tint, lost, only, rx, ry (extra tilt of the whole thing)
  let idn = 0; const heights = new Map();
  GL3.pose = (name, x, y, pose, o = {}) => {
    const k = o.scale || 1, top = M4.trs(x, y, o.z || 0, o.rot || 0, o.rx || 0, o.ry || 0, k, k, k), R = RIGS[name], id = (idn = (idn + 1) % 40) / 50 + .1, base = { flash: o.flash, glow: o.glow, alpha: o.alpha, tint: o.tint }; if (!R || !pose) return [{ ...base, mesh: GL3.mesh(name), m: top, id }];
    let zc = heights.get(name); if (!zc) { const big = isBig(MODELS[name]), z0 = midZ(MODELS[name]); heights.set(name, zc = R.list.map(q => hullLift(q.zm - 3, big) - z0)); } const N = RIG.N, W3 = [], items = [];
    R.list.forEach((q, i) => {
      const p = i * N, s = 1 + pose[p + 3], [ax, ay] = q.at, az = zc[i], L = M4.trs(ax + pose[p], ay + pose[p + 1], az + pose[p + 6], pose[p + 2], pose[p + 7], pose[p + 8], s * (1 + pose[p + 4]), s * (1 + pose[p + 5]), s); const back = M4.trs(-ax, -ay, -az); W3[i] = M4.mul(M4.mul(q.parent < 0 ? top : W3[q.parent], L), back);
      if (!q.parts.length || (o.lost && o.lost.has(q.id)) || (o.only !== undefined && o.only !== i)) return; items.push({ ...base, mesh: GL3.mesh(q.name), m: W3[i], glow: (o.glow || 0) + pose[p + 9], id });
    }); return items;
  };
  // The `live` part of an era pack: queue models during the frame, then flush them to the 2D canvas in one go.
  GL3.live = style => {
    let q = [], lights = [], time = 0, box = null; const tmp = [];
    return {
      ok: GL3.ok, style, items: () => q, setLights(l) { lights = l; },
      warm(name) { if (!GL3.ok()) return; program(style); const R = RIGS[name]; if (R) R.order.forEach(i => GL3.mesh(R.list[i].name)); else GL3.mesh(name); },
      add(name, x, y, pose, o) { const l = GL3.pose(name, x, y, pose, o); q.push(...l); const b = MODELS[name].box, r = (pose && RIGS[name] ? RIG.reach(RIGS[name], RIG.mats(RIGS[name], pose, tmp)) : Math.max(-b[0], b[2], -b[1], b[3])) * (o && o.rot ? 1.42 : 1.1) * (o && o.scale || 1) + (style.margin || 30); box = box ? [Math.min(box[0], x - r), Math.min(box[1], y - r), Math.max(box[2], x + r), Math.max(box[3], y + r)] : [x - r, y - r, x + r, y + r]; time = o && o.t || time; },
      flush(ctx, free) { if (!q.length) return; const big = free ? 1e9 : 0, x0 = Math.max(-big, Math.floor(box[0])), y0 = Math.max(-big, Math.floor(box[1])), x1 = Math.min(W + big, Math.ceil(box[2])), y1 = Math.min(H + big, Math.ceil(box[3])); if (x1 > x0 && y1 > y0) { const s = (free ? 2 : GL3.scale(ctx)) * (style.res || 1), r = GL3.render({ style, items: q, view: [x0, y0, x1 - x0, y1 - y0], scale: s, theme: style.theme, lights, t: time, eye: free && [(x0 + x1) / 2, (y0 + y1) / 2 + 300] }); if (r) { ctx.imageSmoothingEnabled = true; ctx.drawImage(r.canvas, 0, 0, r.w, r.h, x0, y0, x1 - x0, y1 - y0); } } q = []; box = null; }
    };
  };
  // device px per logical px for live layers: canvas resolution times the quality governor
  GL3.scale = ctx => Math.max(.5, (ctx.canvas.width / W) * GL3.quality);
  // A sprite drawn once by the 3D renderer: GL3.snap(style, name, { frames: 12, spin: true, fps, tilt: f => [rx, ry, r], scale, tall }). For shots, pickups, icons.
  // Frames of a moving one are made on demand: before = set up the style, after(canvas) = paint over it.
  GL3.snap = (style, name, o = {}) => {
    const b = MODELS[name].box, pad = o.pad || 12, k = o.scale || 1, x0 = b[0] * k - pad, y0 = b[1] * k - pad - 6, w = (b[2] - b[0]) * k + pad * 2, h = (b[3] - b[1]) * k + pad * 2 + 6, n = o.frames || 1, S = o.res || 2, pw = Math.round(w * S), ph = Math.round(h * S), gap = 2; if (!GL3.ok()) return { frames: [mkCanvas(1, 1)], fps: 1, px: .5, smooth: true, w, h, ox: -x0, oy: -y0 };
    const some = l => { // many frames go on one sheet: copying from the GPU is the slow part
      if (o.before) o.before(); size(l.length > 1 ? Math.min(960, l.length * (pw + gap)) : pw, ph); const across = Math.max(1, Math.floor((CW + gap) / (pw + gap))), sheet = across * Math.max(1, Math.floor((CH + gap) / (ph + gap))), place = j => [j % across * (pw + gap), Math.floor(j / across) * (ph + gap)], out = l.map(() => mkCanvas(w * S, h * S));
      l.forEach((i, q) => { const a = i / n, t = o.tilt ? o.tilt(a) : [0, 0, 0], pose = o.pose || (RIGS[name] ? new Float32Array(RIGS[name].list.length * RIG.N) : null), r = GL3.render({ style, items: GL3.pose(name, 0, 0, pose, { rx: t[0], ry: t[1], rot: t[2], scale: k, glow: o.glow ? o.glow(a) : 0 }), view: [x0, y0, w, h], scale: S, t: a, eye: o.eye || [0, 260], D: 1100, at: place(q % sheet), keep: q % sheet > 0 }); if (r && (q === l.length - 1 || q % sheet === sheet - 1)) for (let j = q - q % sheet; j <= q; j++) { const [x, y] = place(j % sheet), c = out[j]; c.getContext('2d').drawImage(r.canvas, x, y, r.w, r.h, 0, 0, c.width, c.height); if (o.after) o.after(c); } }); return out;
    };
    return { frames: n > 1 ? onDemand(n, i => some([i])[0], { slow: true, all: some }) : some([0]), fps: o.fps || 1, px: .5, smooth: true, w, h, ox: -x0, oy: -y0 };
  };

  // ---------------------------------------------------------------- the live ground
  GL3.world = style => (ctx, i, scroll, shift, t, scene = {}) => {
    if (!GL3.ok()) return false; const items = WORLD3.items(i, scroll, t), r = GL3.render({ style, items, casters: scene.casters, lights: scene.lights, world: { theme: i, scroll, shift }, view: [0, 0, W, H], scale: GL3.scale(ctx), t, clear: [...rgb1(THEMES[i].ramp[0]), 1] }); if (!r) return false; ctx.imageSmoothingEnabled = true; ctx.drawImage(r.canvas, 0, 0, r.w, r.h, 0, 0, W, H); return true;
  };
  // Building shaders takes long. warm() only starts it. Where the browser can say how far it is (parallel), busy() is true until all that was started is done; elsewhere the first use waits.
  GL3.warm = (...styles) => { if (GL3.ok()) for (const s of styles) program(s, true); };
  GL3.parallel = () => GL3.ok() && !!par; GL3.also = []; // also: more things to wait for, each () => true while building
  GL3.busy = () => GL3.parallel() && ([...built.values()].some(q => !q.u && !q.bad && !gl.getProgramParameter(q.p, par.COMPLETION_STATUS_KHR)) || GL3.also.some(f => f()));
  // use every shader of a pack once, in a corner nobody sees: some drivers only finish them then. Returns the steps
  GL3.prime = (pack, i) => { const c = mkCanvas(120, 180), g = c.getContext('2d'), pose = n => new Float32Array(RIGS[n].list.length * RIG.N); return [...['courier', 'mech'].filter(n => RIGS[n]).map(n => () => { pack.live.setLights([]); pack.live.add(n, 240, 300, pose(n), { t: 0 }); pack.live.flush(g); }), () => pack.liveWorld && pack.liveWorld(g, i, 0, 0, 0, { casters: [], lights: [] }), () => { freeCanvas(c); }]; };
}
