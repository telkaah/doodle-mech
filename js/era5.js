// Era 5, "3D", 2001: the arcade boards and consoles of the blue-sky years. Smooth-shaded plastic and chrome with a sphere map and one sharp highlight, 480 lines
// and honest jaggies, round shadows, plain tiled ground, cheerful fog. No bloom, no grain. Mech, enemies, bosses and ground are live WebGL; flat things are pre-rendered.
{
  const DISP = '"Exo 2", "Arial Black", system-ui, sans-serif';
  const memo = new Shelf(), once = (k, f) => { let v = memo.get(k); if (v === undefined) memo.set(k, v = f()); return v; };
  const ctx2 = c => c.getContext('2d');

  // =====================================================================
  // SHADERS
  // =====================================================================
  const GLSL = `
float lum(vec3 c){ return dot(c, vec3(.3, .59, .11)); }
vec3 sat(vec3 c, float k){ return max(mix(vec3(lum(c)), c, k), 0.); }
// the one picture every shiny thing reflects: blue sky, a hard horizon, warm ground. e = how far up the reflection points, -1..1
vec3 chrome(float e){ return e > 0. ? mix(vec3(.94, .98, 1.), vec3(.08, .34, .9), smoothstep(.0, .75, e)) : mix(vec3(.2, .12, .2), vec3(.86, .68, .5), smoothstep(-.02, -.8, e)); }
vec2 tileOf(vec2 p, float size){ vec2 f = fract(p / size), d = min(f, 1. - f) * size; return vec2(min(d.x, d.y), mod(floor(p.x / size) + floor(p.y / size), 2.)); }
vec3 airOf(){ return uTheme == 0 ? vec3(.5, .64, .74) : uTheme == 1 ? vec3(.38, .64, .8) : uTheme == 2 ? vec3(.74, .55, .5) : uTheme == 3 ? vec3(.42, .68, .74) : uTheme == 4 ? vec3(.5, .66, .84) : uTheme == 5 ? vec3(.5, .24, .22) : uTheme == 6 ? vec3(.4, .64, .9) : uTheme == 7 ? vec3(.17, .16, .42) : uTheme == 8 ? vec3(.5, .27, .27) : vec3(.2, .28, .62); }
// distance fog: the far end of the course (the top of the screen) fades into the colour of the air
vec3 fog(vec3 c, vec3 p){ float f = 1. - smoothstep(-90., 330., p.y); return mix(c, airOf(), f * f * (uTheme == 7 ? .4 : .62)); }

// ---------------- the hangar of the title screen: 17 floor, 18 wall, 19 round shadow, 20 lamp ----------------
vec4 hangar(Surf s){
  vec3 n = s.n, c = s.base; if (dot(n, s.v) < 0.) n = -n;
  if (s.mat == 19) { float r = length(s.m.xz) / 100.; return vec4(.02, .03, .12, .62 * (1. - smoothstep(.45, 1., r))); }
  if (s.mat == 20) return vec4(c * (1. + .1 * sin(uT * 3. + s.m.x)), 1.);
  float day = exp(-max(0., s.p.z + 420.) / 420.);
  if (s.mat == 17) { // polished floor: big two-tone tiles, a stripe to the door, daylight lying on it
    vec2 q = s.m.xz; vec2 t = tileOf(q, 80.); c *= .93 + .1 * t.y; c *= 1. - .3 * (1. - smoothstep(.6, 1.6, t.x));
    float ax = abs(q.x); if (q.y < -130.) { c = mix(c, vec3(1., .78, .1), step(ax, 9.)); c = mix(c, vec3(.96), step(abs(ax - 150.), 3.)); }
    float beam = (1. - smoothstep(150., 260., ax + (q.y + 420.) * .12)); c = c * (vec3(.5, .55, .72) + vec3(.5, .48, .4) * beam * (.35 + .65 * day)) + vec3(.3, .42, .55) * beam * day * .55;
    return vec4(c, .8);
  }
  if (s.mat == 21) { float d = clamp(dot(n, normalize(vec3(-.35, -.75, .55))), 0., 1.); return vec4(c * (vec3(.46, .5, .64) + vec3(.62, .58, .5) * d), 1); }
  float d = clamp(dot(n, normalize(vec3(-.35, -.75, .55))), 0., 1.), back = clamp(-n.z, 0., 1.);
  if (s.mat == 18) { float rib = step(.5, fract((s.m.x + s.m.z) / 40.)); c *= .95 + .05 * rib; c *= .62 + .38 * smoothstep(-460., 40., s.m.y); }
  c = c * (vec3(.42, .48, .66) + vec3(.7, .66, .56) * d + vec3(.4, .6, .8) * back * .8);
  float e = -reflect(-s.v, n).y; if (s.mat == 4 || s.mat == 2) c = mix(c, chrome(e) * (c + .2), .4);
  return vec4(c, 1);
}

vec4 shade(Surf s, float g){
  if (s.mat >= 17) return hangar(s);
  int m = s.mat; vec3 n = s.n, L = sunDir(), base = s.base;
  if (s.world) { // ---- scenery: big plain solids, flat paint, one hard shadow, and the fog
    if (uTheme == 7 && m == 0 && abs(s.seed - .3) < .002 && abs(s.edge - .8) < .02 && length(s.m.xy) < 332.) { // the planet
      float r = min(length(s.m.xy) / 330., 1.); vec3 u = vec3(s.n.xy / max(length(s.n.xy), 1e-4) * r, sqrt(1. - r * r)); vec2 q = s.m.xy / 120.;
      vec3 c = mix(vec3(.03, .26, .66), vec3(.12, .46, .28), smoothstep(.5, .56, noise(q * 1.6 + 3.) * .7 + noise(q * 4.) * .3)); c = mix(c, vec3(.8, .88, .96), smoothstep(.56, .72, noise(q * vec2(1.2, 3.) + 9.)) * .8);
      c *= .12 + .8 * smoothstep(-.15, .9, dot(u, normalize(vec3(-.3, -.72, .42)))); c += vec3(.12, .4, .8) * pow(1. - u.z, 2.4) * .8; return vec4(c * .85, 1);
    }
    float sh = mix(.5, 1., smoothstep(.3, .6, s.shadow)), d = clamp(dot(n, L), 0., 1.);
    vec3 c = sat(base, uTheme == 9 ? 1. : .9) * (vec3(.4, .45, .6) + vec3(.62, .57, .46) * d * sh);
    if (m == 4) c = mix(c, chrome(clamp(-n.y - n.x * .4 - s.m.y / 160. + .1, -1., 1.)) * (base * .7 + .1), .3);
    if (m == 5 || s.glow > .5) c = base * .8;
    c += base * lamps(s.p, n) * .6; c += g * base * .2;
    if (uTheme == 9) c = mix(c, vec3(.13, .18, .42), .5); else if (uTheme == 0) c = mix(c, vec3(.42, .36, .32), .24); else c = mix(c, airOf() * .7, uTheme == 2 ? .42 : uTheme == 8 ? .3 : .12);
    c = fog(c, s.p); c = min(c, .62 + (c - .62) * .3); return vec4(c, 1);
  }
  // ---- the cast: smooth-shaded plastic and chrome, one light, one sharp highlight
  float flat_ = step(.93, n.z); n = normalize(vec3(n.xy * 2.1, n.z)); base = sat(base, 1.28); float gloss = .55, mirror = .1, line = 0.;
  if (m <= 1) { vec2 q = s.m.xy + s.seed * 97.; vec2 sz = vec2(26. + 14. * s.seed, 22.); q.x += floor(q.y / sz.y) * 11.; vec2 f = fract(q / sz), d = min(f, 1. - f) * sz; line = (1. - smoothstep(.45, 1.1, min(d.x, d.y))) * .3 * flat_; base *= 1.04 - .12 * step(.5, fract((floor(q.x / sz.x) + floor(q.y / sz.y)) * .5)); }
  else if (m == 2) { gloss = .95; mirror = .2; }
  else if (m == 3) { gloss = .6; mirror = .24; base *= .9 + .14 * step(.5, fract(s.m.y / 5.)); }
  else if (m == 4) { gloss = 1.; mirror = .62; }
  float d = clamp(dot(n, L), 0., 1.);
  vec3 c = base * (mix(vec3(.34, .28, .4), vec3(.46, .54, .74), clamp(.5 - n.y * .5, 0., 1.)) * 1.02 + vec3(1., .94, .8) * d * .84);
  // sphere map: slides over the plates as the thing flies, so metal is never still
  float e = -n.y * .95 - n.x * .5 - s.m.y / 62. - s.m.x / 160. + .28 * sin(s.p.x / 70. + s.p.y / 110. + s.seed * 5.);
  vec3 env = chrome(clamp(e, -1., 1.)); c = mix(c, env * (m == 4 ? base + .22 : base * .7 + .35), mirror);
  // the hot spot
  vec3 h = normalize(L + s.v); float hs = max(dot(n, h), 0.); c += vec3(1., .98, .9) * gloss * (smoothstep(.976, .993, hs) * .85 + pow(hs, 14.) * .1) * step(.02, s.edge);
  if (n.z < .5) c *= .76 + .24 * s.edge; // walls are darker: the thickness of a plate reads at a glance
  c *= 1. - line; c = min(c, .92 + (c - .92) * .3);
  if (m == 5 || s.glow > .5) { float pulse = .5 + .5 * sin(uT * 5. + s.seed * 17.); c = base * (1. + .12 * pulse) + vec3(.6) * smoothstep(.6, 1., s.edge) * (.7 + .3 * pulse); }
  vec3 l = lamps(s.p, n); c += base * l * .8 + l * .06;
  if (g > .01) { float k = clamp(g, 0., 1.), fl = .7 + .3 * sin(uT * 28.); c = mix(c, mix(vec3(1., .24, .04), vec3(1., .86, .24), smoothstep(.3, 1., s.edge) * fl), k * .66); }
  return vec4(c, 1);
}

// ---------------- the ground: a few large shapes with a plain tiled texture. Nothing here is brighter than two thirds. ----------------
vec4 terrain(Surf s){
  vec2 w = s.m.xy; float h = s.h, lv = level(), t = uT, sh = mix(.58, 1., smoothstep(.3, .6, s.shadow)); vec3 n = s.n, L = sunDir(), c, emit = vec3(0); bool lit = true;
  float tex = noise(w / 5.), big = noise(w / 120. + 7.) * .7 + noise(w / 47.) * .3, ax = abs(s.p.x - 240.);
  if (uKind != 2 && h < lv) { // water: two blues and a slow swell
    float depth = lv - h, a = noise(w / vec2(46., 26.) + vec2(t * .25, t * (uTheme == 1 ? .4 : 1.1))), b = noise(w / vec2(30., 15.) - vec2(t * .3, -t * .6));
    vec3 deep = uTheme == 1 ? vec3(.03, .27, .5) : uTheme == 2 ? vec3(.06, .36, .5) : vec3(.05, .34, .56), pale = uTheme == 1 ? vec3(.07, .44, .6) : vec3(.12, .5, .62);
    if (uTheme == 5) { deep = vec3(.3, .08, .24); pale = vec3(.5, .15, .28); }
    c = mix(pale, deep, smoothstep(2., 30., depth)); c += vec3(.04, .07, .08) * smoothstep(.4, .8, a * .6 + b * .4); c += vec3(.2, .24, .24) * step(.8, a) * step(.68, b) * .6;
    c = mix(c, vec3(.6, .74, .76), (1. - smoothstep(2., 5., depth + b * 3.)) * .7); c *= sh * .3 + .7; lit = false;
  } else if (uKind == 2 && h < lv) { // lava: a slow orange river with a dark skin at the banks
    float a = noise(w / 40. + vec2(0, t * .35)), b = noise(w / 17. + vec2(t * .2, t * .5)); c = mix(vec3(.7, .2, .03), vec3(.9, .46, .06), smoothstep(.35, .7, a * .65 + b * .35)); c = mix(vec3(.265, .195, .25), c, smoothstep(6., 8., lv - h)); lit = false;
  } else if (uKind == 2) { // foundry floor: big cast plates
    vec2 q = tileOf(w, 96.); c = mix(vec3(.25, .19, .25), vec3(.29, .22, .27), q.y) * (.95 + .1 * tex); c *= 1. - .35 * (1. - smoothstep(1., 2.4, q.x)); c = mix(vec3(.265, .195, .25), c, smoothstep(0., 9., h - lv)); n = mix(n, vec3(0, 0, 1), .75);
  } else if (uKind == 3) { // open air: a clean blue gradient and fat, soft clouds far below
    vec2 q = w + vec2(t * 5., 0); float a = noise(q / 105.) * .62 + noise(q / 42.) * .28 + noise(q / 19.) * .1, a2 = noise((q + vec2(9, 13)) / 105.) * .62 + noise((q + vec2(9, 13)) / 42.) * .28 + noise((q + vec2(9, 13)) / 19.) * .1;
    c = mix(vec3(.09, .36, .74), vec3(.17, .5, .84), big); float body = smoothstep(.55, .6, a + .05 * smoothstep(90., 230., ax)); c = mix(c, mix(vec3(.4, .58, .85), vec3(.66, .77, .9), clamp(.5 - (a - a2) * 5., 0., 1.)), body * mix(.62, .95, smoothstep(60., 200., ax))); lit = false;
  } else if (uKind == 4) { // space: deep blue, one violet cloud, a few round stars
    vec2 q = vec2(s.p.x, s.p.y - uScroll * .45); float a = noise(q / 190.) * .7 + noise(q / 70.) * .3; c = mix(vec3(.03, .045, .16), vec3(.17, .1, .36), smoothstep(.4, .8, a)); c = mix(c, vec3(.05, .2, .38), smoothstep(.55, .85, noise(q / 160. + 31.)) * .7);
    for (int i = 0; i < 2; i++) { float fi = float(i), z = 26. + fi * 16.; vec2 p = vec2(s.p.x, s.p.y - uScroll * (.3 + fi * .4)) + fi * 57., id = floor(p / z), f = p - (id + .2 + .6 * vec2(hash(id + fi), hash(id + 7. + fi))) * z; float r = hash(id + 19. + fi); if (r > .55) c += vec3(.62, .74, .9) * (1. - smoothstep(.5 + fi * .4, 1.2 + fi * .5, length(f))) * (.5 + .3 * fi); }
    lit = false;
  } else if (uKind == 5) { // hive: smooth wax and dark berry jelly
    float wax = smoothstep(-262., -246., h); c = mix(mix(vec3(.31, .12, .2), vec3(.37, .15, .22), big), mix(vec3(.42, .25, .14), vec3(.5, .31, .16), big) * (.96 + .08 * tex), wax); c += vec3(.07, .05, .06) * smoothstep(.62, .7, noise(w / 26. + t * .1)) * (1. - wax);
  } else if (uKind == 6) { // render core: clean blue tiles, a runway of light down the middle
    vec2 q = tileOf(w + 1., 110.); c = mix(vec3(.09, .13, .31), vec3(.115, .165, .37), q.y); c = mix(c, vec3(.16, .3, .6), (1. - smoothstep(1., 2.2, q.x)) * .5); if (s.n.z < .93) c *= .88; sh = mix(sh, 1., .6); n = mix(n, vec3(0, 0, 1), .8);
    float rail = abs(abs(w.x - 240.) - 110.); emit = vec3(.08, .42, .62) * (1. - smoothstep(1.2, 2.4, rail)) * (.55 + .45 * smoothstep(.86, 1., fract(w.y / 220. + t * .55 * sign(w.x - 240.))));
  } else if (uTheme == 0) { // scrapyard: a wide tarmac road between banks of packed earth
    float rx = abs(w.x - 240. - 26. * sin(w.y / 420.)), edge = 118.; float road = 1. - smoothstep(edge - 1., edge + 1., rx);
    c = mix(vec3(.5, .37, .26), vec3(.58, .44, .3), smoothstep(.3, .7, big)) * (.95 + .1 * tex);
    vec3 tar = vec3(.32, .36, .405) * (.97 + .06 * tex); n = mix(n, vec3(0, 0, 1), .45 + road * .45); tar *= 1. - .2 * (1. - smoothstep(.8, 2., abs(mod(w.y, 180.) - 90.))); tar = mix(tar, vec3(.62, .6, .5), (1. - smoothstep(1.6, 2.6, abs(rx - edge + 13.))) * .7);
    c = mix(c, tar, road); c *= 1. - .3 * (1. - smoothstep(0., 7., abs(rx - edge - 3.)));
  } else if (uTheme == 1) { // harbour quays: big pale slabs with a yellow lip
    vec2 q = tileOf(w, 72.); c = mix(vec3(.46, .47, .48), vec3(.5, .51, .51), q.y) * (.96 + .08 * tex); c *= 1. - .22 * (1. - smoothstep(.8, 2., q.x)); c = mix(vec3(.16, .3, .3), c, smoothstep(2., 11., h - lv));
  } else if (uTheme == 2) { // canyon: two kinds of strata and a sandy floor
    float band = step(.5, fract((h + noise(w / 60.) * 6.) / 22.)); c = mix(vec3(.55, .25, .17), vec3(.64, .34, .2), band); float cliff = smoothstep(.12, .4, length(s.n.xy)); c = mix(mix(vec3(.6, .42, .27), vec3(.66, .48, .31), big), c, max(cliff, smoothstep(-244., -232., h))) * (.95 + .1 * tex); c = mix(c, vec3(.42, .27, .2), 1. - smoothstep(1., 7., h - lv));
  } else if (uTheme == 3) { // glass forest: mown lawn in squares, sand along the river
    vec2 q = tileOf(mat2(.8, .6, -.6, .8) * w, 64.); c = mix(vec3(.16, .4, .2), vec3(.2, .46, .21), q.y) * (.88 + .16 * big + .08 * tex); c = mix(c, vec3(.62, .54, .34), 1. - smoothstep(4., 9., h - lv + tex * 2.));
  } else { // frozen relay: blue ice, soft snow banks
    float ice = 1. - smoothstep(-248., -243., h + (tex - .5) * 3.); c = mix(mix(vec3(.55, .65, .8), vec3(.62, .71, .83), big), mix(vec3(.14, .42, .6), vec3(.2, .5, .66), big), ice); c += vec3(.07, .09, .09) * step(.84, noise(vec2(w.x + w.y, w.x - w.y) / vec2(120., 22.))) * ice; c *= 1. - .25 * ice * (1. - smoothstep(0., 9., -243. - h));
  }
  if (lit) { float d = clamp(dot(normalize(vec3(n.xy * 1.2, n.z)), L), 0., 1.); c *= vec3(.5, .54, .68) + vec3(.66, .6, .44) * d * sh; }
  c += emit; c += c * lamps(s.p, n) * .7;
  c = fog(c, s.p); c = min(c, .64 + (c - .64) * .3);
  return vec4(c, 1);
}
vec4 outline(Surf s){ return vec4(.05, .03, .12, 1); }`;

  // no film: the picture goes out as it was drawn, only a thin dark edge keeps the cast apart from the ground
  const POST = `vec4 post(vec2 uv, vec4 c){
    if (uOpaque < .5 && c.a < .99) { float a = max(max(col(uv + vec2(uPx.x, 0)).a, col(max(uv - vec2(uPx.x, 0), 0.)).a), max(col(uv + vec2(0, uPx.y)).a, col(max(uv - vec2(0, uPx.y), 0.)).a)); float k = a * (1. - c.a) * .72; c += vec4(vec3(.03, .03, .14) * k, k); }
    return vec4(min(c.rgb, 1.), min(c.a, 1.)); }`;
  // 480p: two thirds of the resolution of the later ages, one sample per pixel
  const RES = 2 / 3, style = { name: 'era5', glsl: GLSL, post: POST, bloom: false, hard: true, res: RES, selfShadow: false, sun: [.46, .54], D: 860, margin: 34 };
  const titleStyle = { ...style, name: 'era5title', post: 'vec4 post(vec2 uv, vec4 c){ return vec4(min(c.rgb, 1.), c.a); }' };
  const snapStyle = { ...style, name: 'era5snap', hard: false, res: 1 };
  // which layers of scenery stay (js/world3.js): no litter, nothing small, about four things in ten
  const DROP = { 0: { pile: 0, tyre: 0, pole: 0, stack: 1 }, 1: { glint: 0, buoy: 2, quay: 2 }, 2: { foot: 0, mesa: 2 }, 3: { under: 0, lily: 0, trees: 2 }, 4: { crag: 2 }, 5: { crust: 0, bubble: 0, vent: 2 }, 6: { sea: 2, islo: 2 }, 7: { debris: 0 }, 8: { eggs: 2, drips: 0 }, 9: { traces: 0, pulse: 0, node: 0, city: 2 } };
  const keep = (theme, layer, k) => { const d = DROP[theme][layer]; return d === undefined || (d > 0 && ((k % d) + d) % d === 0); };

  // =====================================================================
  // SPRITES: the same models, photographed by the 3D renderer
  // =====================================================================
  const spin = n => a => [n, a * TAU, 0];
  const SNAP = {
    bolt: { frames: 24, fps: 24, tilt: a => [.3, 1.05 * Math.sin(a * TAU), 0] }, bigbolt: { frames: 24, fps: 20, tilt: a => [.3, 1.05 * Math.sin(a * TAU), 0] }, pixel: { frames: 24, fps: 18, tilt: a => [.5 * Math.sin(a * TAU), a * TAU, 0] },
    repair: { frames: 24, fps: 18, tilt: spin(.3) }, capsule: { frames: 16, fps: 10, tilt: a => [.34 * Math.sin(a * TAU), .34 * Math.cos(a * TAU), 0] },
    shot_saw: { frames: 8, fps: 30, tilt: a => [.55, 0, a * TAU / 9] }, shot_ball: { frames: 8, fps: 20, tilt: a => [.5, 0, a * TAU / 8] },
    shot_missile: { frames: 12, fps: 24, tilt: a => [.15, .8 * Math.sin(a * TAU), 0] }, shot_shieldmis: { frames: 12, fps: 20, tilt: a => [.15, .8 * Math.sin(a * TAU), 0] },
    shot_fist: { frames: 12, fps: 18, tilt: a => [.3, .55 * Math.sin(a * TAU), 0] }, shot_mortar: { frames: 16, fps: 22, tilt: a => [a * TAU, .3, 0] }
  };
  const sprite = n => once('s' + n, () => {
    if (!GL3.ok()) return ERAS[4].sprite(n);
    const M = MODELS[n]; let o = SNAP[n];
    if (!o) o = n.startsWith('shot_') ? { frames: 6, fps: 18, tilt: a => [.25, .45 * Math.sin(a * TAU), 0], glow: a => .12 * (1 + Math.sin(a * TAU)) }
      : n.startsWith('ico_') ? { tilt: () => [.3, .26, 0], pad: 8, scale: .84, res: 9 } : M.boss ? { tilt: () => [.3, .06, 0], pad: 26, scale: .86, res: 2.4 } : { tilt: () => [.3, .12, 0], pad: 12, res: n === 'mech' || n.startsWith('bot_') ? 5 : 2.5 };
    return GL3.snap(snapStyle, n, { res: 2.5, ...o });
  });

  // =====================================================================
  // ENEMY BULLETS: billiard balls and cut gems. Bright middle, saturated body, dark edge, one highlight.
  // =====================================================================
  const INK = '#12062a';
  const oval = (g, x, y, rx, ry, fill) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fillStyle = fill; g.fill(); };
  const radial = (g, x0, y0, r0, x1, y1, r1, stops) => { const f = g.createRadialGradient(x0, y0, r0, x1, y1, r1); stops.forEach(([k, c]) => f.addColorStop(k, c)); return f; };
  // a lit billiard ball: light in the middle, full colour round it, dark at the rim away from the sun, one crisp highlight
  const ball = (g, x, y, r, col) => {
    oval(g, x, y, r, r, radial(g, x - r * .16, y - r * .2, 0, x, y, r, [[0, '#ffffff'], [.38, '#fffbee'], [.52, mixHex(col, '#ffffff', .5)], [.66, col], [.82, mixHex(col, '#1c0438', .2)], [1, mixHex(col, '#1c0438', .62)]]));
    g.lineWidth = r * .1; g.strokeStyle = mixHex(col, '#ffffff', .4); g.beginPath(); g.arc(x, y, r * .84, .12 * Math.PI, .42 * Math.PI); g.stroke(); // light bounced from below
    g.save(); g.translate(x - r * .5, y - r * .54); g.rotate(-.75); oval(g, 0, 0, r * .27, r * .16, '#ffffff'); g.restore();
  };
  const poly = (g, p, fill) => { g.beginPath(); for (let i = 0; i < p.length; i++) g[i ? 'lineTo' : 'moveTo'](p[i][0], p[i][1]); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } };
  function gem(g, pts, col, out, core) { // a faceted stone: dark setting, lit facets, hot middle
    g.lineJoin = 'round'; poly(g, pts); g.strokeStyle = INK; g.lineWidth = out * 2; g.stroke(); g.fillStyle = col; g.fill();
    const mid = [-.4, -.6];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, l = Math.hypot(mx, my) || 1, k = (mx * mid[0] + my * mid[1]) / l;
      poly(g, [[0, 0], a, b], k > 0 ? mixHex(col, '#ffffff', k * .66) : mixHex(col, '#2a0840', -k * .3));
    }
    poly(g, pts.map(p => [p[0] * core, p[1] * core]), '#fffdf4');
  }
  const bullet = (type, color) => once('b' + type + color, () => {
    if (color === '#12b5f5') color = '#48dcff'; // the shared cyan is as bright as sea, ice and sky here: lighter, it stands out on all three
    const r = BULLET_TYPES[type], R = r + 1.6, long = type === 'needle' || type === 'shard';
    const s = Math.ceil((type === 'needle' ? r * 2.7 : type === 'star' ? r * 1.6 : R) * 2 + 7), S = 4, n = type === 'ring' || type === 'star' ? 12 : type === 'orb' ? 1 : 8;
    const frames = onDemand(n, i => {
      const a = i / n, w = Math.sin(a * TAU), c = mkCanvas(s * S, s * S), g = ctx2(c); g.scale(S, S); g.translate(s / 2, s / 2);
      const halo = (rx, ry) => { g.save(); g.scale(1, ry / rx); oval(g, 0, 0, rx + 3.2, rx + 3.2, radial(g, 0, 0, rx * .6, 0, 0, rx + 3.2, [[0, rgba(color, .55)], [1, rgba(color, 0)]])); g.restore(); };
      if (type === 'orb' || type === 'big') {
        halo(R, R); oval(g, 0, 0, R + 1, R + 1, INK); ball(g, 0, 0, R * (type === 'big' ? 1 + .03 * w : 1), color);
      } else if (type === 'ring') { // a torus, rolling
        halo(R, R); const th = r * .48, m = r - th * .45, sq = 1 - .16 * Math.abs(w), rot = a * Math.PI;
        g.save(); g.rotate(rot); g.lineCap = 'round';
        const line = (lw, col) => { g.beginPath(); g.ellipse(0, 0, m, m * sq, 0, 0, TAU); g.lineWidth = lw; g.strokeStyle = col; g.stroke(); };
        line(th + 3.2, INK); line(th + .8, mixHex(color, '#1c0438', .5)); line(th * .8, color); line(th * .42, mixHex(color, '#ffffff', .7)); line(th * .2, '#ffffff');
        g.restore(); g.lineCap = 'round'; g.strokeStyle = '#ffffff'; g.lineWidth = th * .42; g.beginPath(); g.arc(0, 0, m + th * .1, 1.17 * Math.PI, 1.37 * Math.PI); g.stroke();
      } else if (type === 'star') { // a faceted star gem, turning
        halo(r * 1.1, r * 1.1); const pts = []; for (let k = 0; k < 10; k++) { const q = k / 10 * TAU + a * TAU / 5 - Math.PI / 2, d = k % 2 ? r * .72 : r * 1.5; pts.push([Math.cos(q) * d, Math.sin(q) * d]); }
        gem(g, pts, color, 1.4, .62);
      } else { // needle and shard: cut crystals, pointing up, rolling so the facets flash
        const hw = type === 'needle' ? r * .9 : r * .95, hh = type === 'needle' ? r * 2.6 : r * 1.55, o = w * hw * .45;
        halo(hw, hh * .9); g.lineJoin = 'round';
        const pts = type === 'needle' ? [[0, -hh], [hw, -hh * .35], [hw * .75, hh * .55], [0, hh], [-hw * .75, hh * .55], [-hw, -hh * .35]] : [[0, -hh], [hw * 1.15, -hh * .05], [0, hh], [-hw * 1.15, -hh * .05]];
        poly(g, pts); g.strokeStyle = INK; g.lineWidth = 2.8; g.stroke(); g.fillStyle = color; g.fill();
        const nn = pts.length, half = nn / 2;
        for (let k = 0; k < nn; k++) { const p = pts[k], q = pts[(k + 1) % nn], right = k < half; poly(g, [[o, -hh * .1], p, q], right ? mixHex(color, '#2a0840', .12 + .1 * (k % 2)) : mixHex(color, '#ffffff', .5 - .2 * (k % 2))); }
        const cw = hw * .5, ch = hh * .58; poly(g, [[0, -ch], [cw, -ch * .1], [0, ch], [-cw, -ch * .1]], '#fffef6');
      }
      return c;
    });
    return { frames, fps: type === 'ring' ? 14 : type === 'star' ? 16 : 12, px: .5, smooth: true, w: s, h: s, ox: s / 2, oy: s / 2 };
  });

  // =====================================================================
  // EXPLOSIONS: real 3D fireballs, shockwave tori and tumbling chunks, photographed frame by frame
  // =====================================================================
  const fxStyle = { name: 'era5fx', bloom: true, bloomFrom: .95, shadows: false, D: 700, post: `vec4 post(vec2 uv, vec4 c){ vec2 u = uv; vec3 b = bloom(min(u, uMax - uPx * 3.)).rgb * .7; float ba = min(1., max(b.r, max(b.g, b.b))); c.rgb = min(c.rgb + b, 1.); c.a = min(1., max(c.a, ba * .65)); return c; }`, glsl: `
vec4 shade(Surf s, float g){
  if (s.mat == 0) { // fire: base.r heat, base.g how much has burnt away
    vec3 q = s.m / 10. + s.seed * 29.; float a = fbm(q.xy + q.z * vec2(.7, -.5)), b = noise(q.yz * 2.6 + q.x);
    float n = a * .7 + b * .3; if (n < s.base.g) discard;
    float face = clamp(s.n.z, 0., 1.), heat = s.base.r + (n - .5) * 1.05 + face * .22 - .14;
    vec3 smoke = mix(vec3(.2, .1, .2), vec3(.5, .34, .36), clamp(dot(s.n, sunDir()), 0., 1.));
    vec3 c = mix(smoke, vec3(.82, .13, .06), smoothstep(.12, .34, heat)); c = mix(c, vec3(1., .46, .04), smoothstep(.36, .56, heat)); c = mix(c, vec3(1., .86, .2), smoothstep(.6, .78, heat)); c = mix(c, vec3(1.35, 1.3, 1.05), smoothstep(.84, 1.02, heat));
    c += vec3(1., .5, .1) * pow(1. - face, 2.) * smoothstep(.1, .5, s.base.r) * .7;
    return vec4(c, heat < .25 ? .86 : 1.);
  }
  if (s.mat == 1) return vec4(mix(vec3(1., .55, .12), vec3(1.5, 1.4, 1.15), s.base.r), min(1., s.base.r * 1.3));
  float d = clamp(dot(s.n, sunDir()), 0., 1.); return vec4(vec3(.2, .17, .28) + vec3(.55, .45, .4) * d + vec3(1., .4, .05) * s.base.r * (1. - d * .5), 1);
}
vec4 terrain(Surf s){ return vec4(0); } vec4 outline(Surf s){ return vec4(0); }` };
  const sphereMesh = () => GL3.make('e5ball', m => {
    const U = 20, V = 12, P = (i, j) => { const a = i / U * TAU, b = j / V * Math.PI; return [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)]; }, o = { c: [1, 1, 1], glow: 0, seed: .3, mat: 0 };
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1), X = p => p.map(v => v * 20); m.tri(X(a), X(b), X(c), a, b, c, o); m.tri(X(a), X(c), X(d), a, c, d, o); }
  });
  const torusMesh = () => GL3.make('e5torus', m => {
    const U = 48, V = 8, o = { c: [1, 1, 1], glow: 0, seed: 0, mat: 1 }, P = (i, j) => { const a = i / U * TAU, b = j / V * TAU, c = Math.cos(a), s = Math.sin(a), r = 40 + Math.cos(b) * 3.4; return [[c * r, s * r, Math.sin(b) * 3.4], [c * Math.cos(b), s * Math.cos(b), Math.sin(b)]]; };
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const [a, na] = P(i, j), [b, nb] = P(i + 1, j), [c, nc] = P(i + 1, j + 1), [d, nd] = P(i, j + 1); m.tri(a, b, c, na, nb, nc, o); m.tri(a, c, d, na, nc, nd, o); }
  });
  const chunkMesh = () => GL3.make('e5chunk', m => m.box(0, 0, -4, 10, 8, 8, { c: [1, 1, 1], glow: 0, seed: .5, mat: 2 }));
  const boom = size => once('x' + size, () => {
    if (!GL3.ok()) return ERAS[4].boom(size);
    const d = [44, 90, 190][size], n = [12, 16, 22][size], res = [3, 2.5, 1.7][size], fps = [34, 32, 24][size], M = GL3.M4;
    const ball_ = sphereMesh(), ring_ = torusMesh(), chunk = chunkMesh(), r = rng(91 + size), R = d / 2;
    const puffs = Array.from({ length: [8, 13, 22][size] }, (_, i) => ({ a: r() * TAU, d: i < 3 ? r() * .12 : .16 + r() * .4, z: (r() - .3) * .5, s: (i < 3 ? .42 : .19 + r() * .17), h: r(), late: i < 3 ? 0 : r() * .14, rot: r() * 6 }));
    const bits = Array.from({ length: [4, 7, 12][size] }, () => ({ a: r() * TAU, v: .55 + r() * .4, s: .5 + r() * .8, w: 4 + r() * 8, z: r() - .5 }));
    const frames = onDemand(n, f => {
      const k = (f + .25) / n, e = 1 - (1 - k) ** 2.6, items = [];
      for (const p of puffs) {
        const q = clamp((k - p.late) / (1 - p.late)), eq = 1 - (1 - q) ** 3; if (k < p.late) continue;
        const dist = R * p.d * (.25 + eq * 1.05), rad = R * p.s * (.45 + eq * .8) * (1 - smooth(.7, 1, k) * .3), heat = clamp(1.32 - q * 1.35 - p.d * .45 + (p.h - .5) * .25, 0, 1.3), gone = smooth(.38, 1.05, k) * .72 + (p.h - .5) * .08;
        items.push({ mesh: ball_, m: M.trs(Math.cos(p.a) * dist, Math.sin(p.a) * dist - k * k * R * .12, p.z * R * e, p.rot + k, .4, p.rot, rad / 20, rad / 20, rad / 20), tint: [heat, Math.max(0, gone), 0] });
      }
      if (size) { const q = R * (.18 + e * .76) / 42, al = (1 - k) ** 1.3; if (al > .04) items.push({ mesh: ring_, m: M.trs(0, 0, 0, .35, 1.05, 0, q, q, q * (1.6 - k)), tint: [al, 0, 0] }); }
      for (const b of bits) { const dist = R * b.v * e * .95, q = d / 190 * b.s * (1.3 - k) + .1; if (k < .92) items.push({ mesh: chunk, m: M.trs(Math.cos(b.a) * dist, Math.sin(b.a) * dist + k * k * R * .2, b.z * R * .5, b.w * k, b.w * k * .8, b.w * k * .5, q, q, q), tint: [clamp(1 - k * 1.2), 0, 0] }); }
      const out = GL3.render({ style: fxStyle, items, view: [-R, -R, d, d], scale: res, t: k, eye: [0, R * .5] }), c = mkCanvas(d * res, d * res), g = ctx2(c);
      if (out) g.drawImage(out.canvas, 0, 0, out.w, out.h, 0, 0, c.width, c.height);
      g.scale(res, res); g.translate(R, R);
      if (k < .28) { const q = 1 - k / .28; g.globalCompositeOperation = 'lighter'; oval(g, 0, 0, R, R, radial(g, 0, 0, 0, 0, 0, R, [[0, `rgba(255,250,220,${.85 * q})`], [.35, `rgba(255,190,80,${.45 * q})`], [1, 'rgba(255,120,40,0)']])); // the flare that opens every blast
        g.strokeStyle = `rgba(255,245,210,${.8 * q})`; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .5, l = R * (.55 + .4 * (i % 2) + k); g.lineWidth = d * .018 * q + .5; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * Math.min(R, l), Math.sin(a) * Math.min(R, l)); g.stroke(); } g.globalCompositeOperation = 'source-over'; }
      return c;
    }, { slow: true });
    return { frames, fps, px: .5, smooth: true, w: d, h: d, ox: R, oy: R };
  });

  // =====================================================================
  // FLAT THINGS THAT PRETEND NOT TO BE: glows, sparks, beams, shields
  // =====================================================================
  const soft = col => once('soft' + col, () => { const c = mkCanvas(64, 64), g = ctx2(c); const f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, rgba(col, 1)); f.addColorStop(.4, rgba(col, .45)); f.addColorStop(1, rgba(col, 0)); g.fillStyle = f; g.fillRect(0, 0, 64, 64); return c; });
  const orbTex = col => once('orb' + col, () => { const c = mkCanvas(64, 64), g = ctx2(c); g.translate(32, 32); oval(g, 0, 0, 30, 30, radial(g, 0, 0, 8, 0, 0, 30, [[0, rgba(col, .9)], [1, rgba(col, 0)]])); ball(g, 0, 0, 15, col); oval(g, -1, -1, 9, 9, radial(g, -2, -2, 0, 0, 0, 9, [[0, '#ffffff'], [.6, '#ffffff'], [1, 'rgba(255,255,255,0)']])); oval(g, -7, -8, 3, 2.2, '#fff'); return c; });
  // a star-shaped glint
  const glint = col => once('gl' + col, () => { const c = mkCanvas(96, 96), g = ctx2(c); g.translate(48, 48); g.globalCompositeOperation = 'lighter'; oval(g, 0, 0, 22, 22, radial(g, 0, 0, 0, 0, 0, 22, [[0, '#ffffff'], [.35, rgba(col, .8)], [1, rgba(col, 0)]])); for (const [w, h] of [[46, 3], [3, 46], [22, 1.6], [1.6, 22]]) { g.save(); g.scale(w / 46, h / 46); oval(g, 0, 0, 46, 46, radial(g, 0, 0, 0, 0, 0, 46, [[0, '#ffffff'], [.4, rgba(col, .7)], [1, rgba(col, 0)]])); g.restore(); } return c; });
  // debris: a little cube seen from six angles
  const cube = col => once('cu' + col, () => Array.from({ length: 8 }, (_, i) => {
    const c = mkCanvas(32, 32), g = ctx2(c); g.translate(16, 16); const ay = i / 8 * Math.PI / 2, ax = .62;
    const P = (x, y, z) => { const X = x * Math.cos(ay) + z * Math.sin(ay), Z = -x * Math.sin(ay) + z * Math.cos(ay), Y = y * Math.cos(ax) - Z * Math.sin(ax); return [X * 8.6, Y * 8.6]; };
    g.lineJoin = 'round';
    const faces = [[[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], .55], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], .08], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1], -.35], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], .2]];
    const shown = faces.map(f => ({ p: f.slice(0, 4).map(v => P(...v)), k: f[4] })).filter(f => { const [a, b, d] = f.p; return (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0; });
    for (const f of shown) { poly(g, f.p); g.strokeStyle = 'rgba(30,8,44,.8)'; g.lineWidth = 3; g.stroke(); }
    for (const f of shown) poly(g, f.p, f.k > 0 ? mixHex(col, '#ffffff', f.k) : mixHex(col, '#2a0838', -f.k));
    return c;
  }));
  const hex6 = c => c && c[0] === '#' && c.length === 7 ? c : c && c[0] === '#' && c.length === 4 ? '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : '#ffffff';
  function spark(g, x, y, size, color, life, rot) {
    if (life <= 0) return; const col = hex6(color), a = g.globalAlpha;
    g.globalAlpha = a * Math.min(1, life * 2.2);
    if (size > 6.5 && life > .55) { const d = size * 3.4 * life; g.drawImage(glint(col), x - d / 2, y - d / 2, d, d); }
    else { const f = cube(col)[(Math.abs((rot || 0) * 5 + life * 14) | 0) % 8], d = size * 1.7 * (.45 + .55 * life); g.drawImage(f, x - d / 2, y - d / 2, d, d); }
    g.globalAlpha = a;
  }
  function beam(g, x1, y1, x2, y2, width, color, t) {
    const col = hex6(color), len = Math.hypot(x2 - x1, y2 - y1), w = Math.max(.5, width * (1 + .08 * Math.sin(t * 47)));
    const tex = once('bm' + col, () => { const c = mkCanvas(4, 128), q = ctx2(c), f = q.createLinearGradient(0, 0, 0, 128); for (const [k, s] of [[0, rgba(col, 0)], [.2, rgba(col, .35)], [.27, rgba(mixHex(col, '#22002e', .55), .95)], [.33, col], [.43, mixHex(col, '#ffffff', .75)], [.5, '#ffffff'], [.57, mixHex(col, '#ffffff', .75)], [.67, col], [.73, rgba(mixHex(col, '#22002e', .55), .95)], [.8, rgba(col, .35)], [1, rgba(col, 0)]]) f.addColorStop(k, s); q.fillStyle = f; q.fillRect(0, 0, 4, 128); return c; });
    g.save(); g.imageSmoothingEnabled = true; g.translate(x1, y1); g.rotate(Math.atan2(y2 - y1, x2 - x1));
    g.drawImage(tex, 0, -w * 1.05, len, w * 2.1);
    // rings racing round the tube
    const step = Math.max(18, w * 1.7), off = ((t * 340) % step + step) % step;
    g.lineWidth = Math.max(1, w * .12); g.strokeStyle = rgba(mixHex(col, '#ffffff', .6), .9); g.beginPath();
    for (let x = off; x < len; x += step) { g.moveTo(x, -w * .62); g.ellipse(x, 0, w * .2, w * .62, 0, -Math.PI / 2, Math.PI / 2); }
    g.stroke();
    const e = w * (3 + .5 * Math.sin(t * 29)); g.drawImage(glint(col), len - e * .8, -e * .8, e * 1.6, e * 1.6); g.drawImage(orbTex(col), -w, -w, w * 2, w * 2);
    g.restore();
  }
  function bolt(g, pts, color, t) {
    const col = hex6(color), r = rng(Math.floor(t * 20) * 31 + (pts[0] | 0)), path = [pts[0], pts[1]];
    for (let i = 2; i < pts.length; i += 2) { const ax = pts[i - 2], ay = pts[i - 1], bx = pts[i], by = pts[i + 1], l = Math.hypot(bx - ax, by - ay) || 1, n = Math.max(1, l / 20 | 0); for (let j = 1; j <= n; j++) { const k = j / n, o = j === n ? 0 : (r() - .5) * 17; path.push(lerp(ax, bx, k) - (by - ay) / l * o, lerp(ay, by, k) + (bx - ax) / l * o); } }
    g.save(); g.lineJoin = 'miter'; g.miterLimit = 3; g.lineCap = 'round';
    const tr = () => { g.beginPath(); for (let i = 0; i < path.length; i += 2) g[i ? 'lineTo' : 'moveTo'](path[i], path[i + 1]); g.stroke(); };
    for (const [w, c, a] of [[10, col, .25], [5.6, mixHex(col, '#1a0428', .6), .95], [3.6, col, 1], [1.4, '#ffffff', 1]]) { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; tr(); }
    g.globalAlpha = 1; for (let i = 0; i < pts.length; i += 2) g.drawImage(glint(col), pts[i] - 11, pts[i + 1] - 11, 22, 22);
    g.restore();
  }
  function telegraph(g, x1, y1, x2, y2, width, k) {
    const len = Math.hypot(x2 - x1, y2 - y1), h = Math.max(3, width / 2);
    g.save(); g.translate(x1, y1); g.rotate(Math.atan2(y2 - y1, x2 - x1));
    g.fillStyle = `rgba(255,30,70,${.22 + .16 * k})`; g.fillRect(0, -h, len, h * 2);
    g.fillStyle = `rgba(255,190,40,${.14 + .22 * k})`; g.fillRect(0, -h * k, len, h * 2 * k);
    for (const s of [-1, 1]) { g.fillStyle = 'rgba(28,0,30,.75)'; g.fillRect(0, s * h - 2, len, 4); g.fillStyle = k > .75 ? '#ffe35a' : '#ff3a62'; g.fillRect(0, s * h - 1, len, 2); }
    g.lineJoin = 'miter';
    const a = Math.min(h * .7, 9), off = (k * 190) % 30; g.beginPath(); for (let x = off; x < len; x += 30) { g.moveTo(x, -a); g.lineTo(x + a * .85, 0); g.lineTo(x, a); }
    g.strokeStyle = 'rgba(28,0,30,.75)'; g.lineWidth = 4.4; g.stroke(); g.strokeStyle = '#fff1d0'; g.lineWidth = 2; g.stroke();
    const d = (14 + h) * (2 - k); g.drawImage(glint('#ff3a62'), -d / 2, -d / 2, d, d);
    g.restore();
  }
  function ring(g, x, y, r, color, k) {
    if (k <= 0 || r <= 0) return; const col = hex6(color), a = Math.min(1, k * 1.3), w = 2 + 9 * k;
    g.save();
    for (const [dr, lw, c, al] of [[-w * .7, w * 1.6, col, .2], [0, w + 2.6, mixHex(col, '#1a0428', .65), .85], [0, w, col, 1], [-w * .14, w * .55, mixHex(col, '#ffffff', .55), 1], [-w * .2, w * .18, '#ffffff', 1]]) { g.globalAlpha = a * al; g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, Math.max(.5, r + dr), 0, TAU); g.stroke(); }
    g.restore();
  }
  const flameTex = () => once('flame', () => Array.from({ length: 6 }, (_, i) => {
    const c = mkCanvas(48, 128), g = ctx2(c), w = Math.sin(i / 6 * TAU);
    const layer = (hw, h, stops) => { const f = g.createLinearGradient(0, 0, 0, h); stops.forEach(([k, s]) => f.addColorStop(k, s)); g.fillStyle = f; g.beginPath(); g.moveTo(24 - hw, 8); g.bezierCurveTo(24 - hw * 1.5, h * .35, 24 - hw * .35 + w * 2, h * .7, 24 + w * 3, h); g.bezierCurveTo(24 + hw * .35 + w * 2, h * .7, 24 + hw * 1.5, h * .35, 24 + hw, 8); g.quadraticCurveTo(24, -3, 24 - hw, 8); g.fill(); };
    layer(17, 126 - i % 3 * 7, [[0, 'rgba(40,120,255,.85)'], [.55, 'rgba(120,70,255,.45)'], [1, 'rgba(160,60,255,0)']]);
    layer(12, 96 + i % 2 * 9, [[0, '#d8fbff'], [.4, '#35d6ff'], [1, 'rgba(30,110,255,0)']]);
    layer(6, 58 + i % 3 * 4, [[0, '#ffffff'], [.65, '#eaffff'], [1, 'rgba(170,240,255,0)']]);
    for (let k = 0; k < 2; k++) { const y = 30 + k * 24 + i * 1.5; poly(g, [[24, y - 8], [30 - k * 2, y], [24, y + 8], [18 + k * 2, y]], 'rgba(255,255,255,.9)'); }
    return c;
  }));
  function flame(g, x, y, size, t) {
    const f = flameTex()[(Math.abs(t * 24) | 0) % 6], l = size * 1.6 * (.9 + .14 * Math.sin(t * 51 + x)), w = size * .8;
    const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.drawImage(f, x - w / 2, y - 2, w, l); g.drawImage(soft('#48c8ff'), x - w * .7, y - w * .6, w * 1.4, w * 1.4); g.imageSmoothingEnabled = sm;
  }
  // a hexagon-plated dome, turning: every frame is projected from a real sphere
  const domes = R => once('dome' + R, () => Array.from({ length: 10 }, (_, f) => {
    const S = 2, D = (R + 3) * 2 * S, c = mkCanvas(D, D), g = ctx2(c), img = g.createImageData(D, D), P = img.data, rot = f / 10, K = 5.2 * clamp(R / 44, .7, 2), sq = Math.sqrt(3);
    for (let y = 0, i = 0; y < D; y++) for (let x = 0; x < D; x++, i += 4) {
      const u = (x + .5 - D / 2) / S / R, v = (y + .5 - D / 2) / S / R, q = u * u + v * v; if (q > 1.06) continue;
      const z = Math.sqrt(Math.max(0, 1 - q)), vy = v * .9 + z * .42, vz = z * .9 - v * .42, lon = Math.atan2(u, vz) / TAU * 18 + rot, lat = Math.asin(clamp(vy, -1, 1)) * K / sq;
      // distance to the edge of the nearest hexagon
      const hx = lon, hy = lat * sq; let ax = ((hx % 1) + 1) % 1 - .5, ay = ((hy % sq) + sq) % sq - sq / 2, bx = (((hx - .5) % 1) + 1) % 1 - .5, by = (((hy - sq / 2) % sq) + sq) % sq - sq / 2;
      if (ax * ax + ay * ay > bx * bx + by * by) { ax = bx; ay = by; }
      const e = .5 - Math.max(Math.abs(ax), Math.abs(ax) * .5 + Math.abs(ay) * sq / 2), line = 1 - clamp((e - .025) / .085);
      const fres = (1 - z) ** 2.4, edge = q > 1 ? 1 - (q - 1) / .06 : 1, spec = Math.max(0, -u * .45 - v * .55 + z * .7) ** 24;
      const al = clamp(fres * .9 + .05 + line * (.3 + fres * .8) + spec * .9 + (q > .9 && q < 1 ? .25 : 0)) * edge, wh = clamp(spec * 1.4 + fres * fres * .6 + line * (.25 + fres * .5));
      P[i] = lerp(50, 245, wh); P[i + 1] = lerp(190, 255, wh); P[i + 2] = 255; P[i + 3] = al * 255;
    }
    g.putImageData(img, 0, 0); return c;
  }));
  function shield(g, x, y, r, k, t) {
    const q = Math.max(10, Math.round(r / 4) * 4), f = domes(q)[(Math.abs(t * 12) | 0) % 10], d = (q + 3) * 2 * (r / q) * (1 + .015 * Math.sin(t * 7));
    const a = g.globalAlpha, sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.globalAlpha = a * clamp(.35 + .65 * k); g.drawImage(f, x - d / 2, y - d / 2, d, d); g.globalAlpha = a; g.imageSmoothingEnabled = sm;
  }
  // energy gathering at a muzzle: little lit balls spiralling in on two tilted orbits, round a swelling core
  function charge(g, x, y, r, color, k, t) {
    const col = hex6(color), o = orbTex(col), R = r * (3.3 - 2.1 * k);
    const pts = []; for (let i = 0; i < 10; i++) { const ring_ = i % 2, a = i / 10 * TAU * 2 + t * (5 + 7 * k) * (ring_ ? -1 : 1), q = R * (1 - .25 * ((t * 2.2 + i * .1) % 1)), c = Math.cos(a) * q, s = Math.sin(a) * q * .42, ro = ring_ ? .7 : -.7; pts.push([x + c * Math.cos(ro) - s * Math.sin(ro), y + c * Math.sin(ro) + s * Math.cos(ro), Math.sin(a)]); }
    const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true;
    const put = p => { const d = r * (.5 + .22 * p[2]) * (.8 + .5 * k); g.drawImage(o, p[0] - d, p[1] - d, d * 2, d * 2); };
    pts.filter(p => p[2] < 0).forEach(put);
    const q = r * (.45 + 1.15 * k) * (1 + .1 * Math.sin(t * 37)); g.drawImage(o, x - q * 2, y - q * 2, q * 4, q * 4);
    pts.filter(p => p[2] >= 0).forEach(put);
    if (k > .45) { const d = r * 7 * (k - .45); g.save(); g.translate(x, y); g.rotate(t * 1.7); g.drawImage(glint(col), -d / 2, -d / 2, d, d); g.restore(); }
    g.imageSmoothingEnabled = sm;
  }
  // ground warning before a physical attack: a holographic target that fills up
  function danger(g, m, k, t, hit) {
    g.save(); g.lineJoin = 'round';
    let cx, cy, ang = 0, len, wid;
    const path = (s = 1) => {
      g.beginPath();
      if (m.shape === 'circle') g.arc(m.x, m.y, m.r * s, 0, TAU);
      else if (m.shape === 'cone') { g.moveTo(m.x, m.y); g.arc(m.x, m.y, m.r * s, m.ang - m.spread / 2, m.ang + m.spread / 2); g.closePath(); }
      else { const a = Math.atan2(m.y2 - m.y1, m.x2 - m.x1), nx = -Math.sin(a) * m.w / 2, ny = Math.cos(a) * m.w / 2, x2 = lerp(m.x1, m.x2, s), y2 = lerp(m.y1, m.y2, s); g.moveTo(m.x1 + nx, m.y1 + ny); g.lineTo(x2 + nx, y2 + ny); g.lineTo(x2 - nx, y2 - ny); g.lineTo(m.x1 - nx, m.y1 - ny); g.closePath(); }
    };
    path(); g.fillStyle = hit ? 'rgba(255,244,190,.82)' : `rgba(226,10,60,${.2 + .14 * k})`; g.fill();
    if (!hit) {
      // hazard stripes sliding toward the point of impact
      g.save(); path(); g.clip(); g.lineWidth = 7; g.strokeStyle = `rgba(255,190,30,${.14 + .2 * k})`;
      if (m.shape === 'circle' || m.shape === 'cone') { const R = m.r, off = (t * 34) % 18; for (let q = R - off; q > 4; q -= 18) { g.beginPath(); g.arc(m.x, m.y, q, 0, TAU); g.stroke(); } }
      else { cx = m.x1; cy = m.y1; ang = Math.atan2(m.y2 - m.y1, m.x2 - m.x1); len = Math.hypot(m.x2 - m.x1, m.y2 - m.y1); wid = m.w / 2; g.translate(cx, cy); g.rotate(ang); g.beginPath(); for (let x = (t * 70) % 26 - 26; x < len; x += 26) { g.moveTo(x, -wid); g.lineTo(x + Math.min(wid, 22), 0); g.lineTo(x, wid); } g.stroke(); }
      g.restore();
      path(Math.max(.02, k)); g.fillStyle = `rgba(255,44,70,${.22 + .26 * k})`; g.fill(); g.lineWidth = 2; g.strokeStyle = '#ffd34a'; g.stroke();
    }
    path(); g.strokeStyle = 'rgba(30,0,34,.85)'; g.lineWidth = 6; g.stroke(); g.strokeStyle = hit ? '#ffffff' : (k > .72 && Math.floor(t * 14) % 2 ? '#ffe35a' : '#ff2a55'); g.lineWidth = 3; g.stroke();
    g.setLineDash([10, 10]); g.lineDashOffset = -t * 50; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.2; g.stroke(); g.setLineDash([]);
    if (m.shape === 'circle' && !hit) { // corner brackets closing on the target
      const R = m.r * (1.34 - .26 * k); g.translate(m.x, m.y); g.rotate(t * 1.3); g.beginPath(); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; g.moveTo(Math.cos(a - .22) * R, Math.sin(a - .22) * R); g.arc(0, 0, R, a - .22, a + .22); g.moveTo(Math.cos(a) * R, Math.sin(a) * R); g.lineTo(Math.cos(a) * (R - 9), Math.sin(a) * (R - 9)); }
      g.strokeStyle = 'rgba(30,0,34,.85)'; g.lineWidth = 5; g.stroke(); g.strokeStyle = '#ffd34a'; g.lineWidth = 2.4; g.stroke();
    }
    g.restore();
  }

  // =====================================================================
  // WEATHER and lens flare
  // =====================================================================
  const flake = (col, kind) => once('fl' + col + kind, () => {
    const c = mkCanvas(32, 32), g = ctx2(c); g.translate(16, 16);
    if (kind === 'ball') { oval(g, 0, 0, 13, 13, radial(g, -4, -5, 0, 0, 0, 13, [[0, '#ffffff'], [.4, col], [.8, rgba(col, .85)], [1, rgba(col, 0)]])); }
    else { poly(g, [[-12, 0], [0, -7], [12, 0]], mixHex(col, '#ffffff', .35)); poly(g, [[-12, 0], [0, 7], [12, 0]], mixHex(col, '#10241c', .3)); }
    return c;
  });
  // the string of coloured discs of a camera pointed at the light. x, y = the light, cx, cy = middle of the picture
  function flare(g, x, y, cx, cy, size, k) {
    const op = g.globalCompositeOperation, al = g.globalAlpha; g.globalCompositeOperation = 'lighter'; g.globalAlpha = al * k;
    const d = size * .12; g.drawImage(soft('#fff0c0'), x - d, y - d, d * 2, d * 2); g.globalAlpha = al * k * .6; g.drawImage(glint('#ffe6a8'), x - d * .8, y - d * .8, d * 1.6, d * 1.6); g.globalAlpha = al * k;
    for (const [q, r, col] of [[.36, .02, '#58d8ff'], [.6, .05, '#4fe08a'], [.8, .014, '#ffb050'], [1.3, .065, '#8f7aff'], [1.62, .026, '#ff6aa0'], [2, .045, '#58c8ff']]) { const X = x + (cx - x) * q, Y = y + (cy - y) * q, R = size * r; g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fillStyle = rgba(col, .16); g.fill(); g.lineWidth = Math.max(1, size * .002); g.strokeStyle = rgba(col, .26); g.stroke(); }
    g.globalAlpha = al; g.globalCompositeOperation = op;
  }
  const WX = [['#d8c0a0', 'ball', 8, 'dust'], ['#cfeeff', 'ball', 14, 'rain'], ['#e8b890', 'ball', 8, 'dust'], ['#8fe8a0', 'leaf', 9, 'leaf'], ['#e8f4ff', 'ball', 18, 'snow'], ['#ff9030', 'ball', 10, 'ember'], ['#ffffff', 'ball', 6, 'mote'], ['#bcd8ff', 'ball', 12, 'star'], ['#ffd060', 'ball', 8, 'mote'], ['#58c8ff', 'ball', 8, 'data']];
  const LAT = Array.from({ length: 256 }, ((r => () => r())(rng(555))));
  function weather(g, i, t, scroll = 0, shift = 0) {
    const [col, shape, n, kind] = WX[i], s0 = flake(col, shape), a = g.globalAlpha, sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; const drift = kind === 'rain' || kind === 'ember' ? 0 : scroll * .3;
    for (let k = 0; k < n; k++) {
      const p = LAT[(k * 7 + i) & 255], q = LAT[(k * 13 + 90 + i) & 255], c = LAT[(k * 29 + 180) & 255]; let x = p * 520 - 20 - shift * 14, y, s = 1.6 + c * c * 4.5;
      const qq = q + (drift * (.6 + c)) / 760;
      if (kind === 'rain') { y = (q * 760 + t * (480 + c * 260)) % 760 - 20; x = (x - t * 50 + 5200) % 520 - 20; g.globalAlpha = a * .34; g.drawImage(s0, x, y, 1.6, 12 + c * 12); continue; }
      if (kind === 'data') { y = (q * 760 + t * (80 + c * 170)) % 760 - 20; g.globalAlpha = a * .45; g.drawImage(s0, x, y, 2.4, 8 + c * 16); continue; }
      if (kind === 'ember') { y = 740 - (q * 760 + t * (28 + c * 80)) % 760; x += Math.sin(t * (1 + c) + k) * 17; g.globalAlpha = a * (.45 + .45 * Math.abs(Math.sin(t * 3 + k * 2))); }
      else if (kind === 'snow') { y = (qq * 760 + t * (34 + c * 80)) % 760 - 20; x += Math.sin(t * .8 + k) * 20; g.globalAlpha = a * (.5 + c * .3); s = 1.4 + c * c * 5.5; }
      else if (kind === 'star') { y = (qq * 760 + t * (26 + c * c * 190)) % 760 - 20; g.globalAlpha = a * (.35 + c * .45); s = 1 + c * 2; }
      else if (kind === 'leaf') { y = (qq * 760 + t * (22 + c * 50)) % 760 - 20; x += Math.sin(t * .9 + k * 2) * 30; g.globalAlpha = a * .7; const w = 6 + c * 8; g.save(); g.translate(x, y); g.rotate(t * (1 + c * 2) + k); g.scale(1, .35 + .65 * Math.abs(Math.sin(t * 2 + k))); g.drawImage(s0, -w / 2, -w / 2, w, w); g.restore(); continue; }
      else { y = (qq * 760 + t * (16 + c * 34)) % 760 - 20; x += Math.sin(t * .6 + k * 3) * 24; g.globalAlpha = a * (.22 + c * .3) * (.65 + .35 * Math.sin(t * 2 + k)); s = 1.6 + c * 3.6; }
      g.drawImage(s0, x - s, y - s, s * 2, s * 2);
    }
    g.globalAlpha = a; g.imageSmoothingEnabled = sm;
  }

  // =====================================================================
  // HUD: bevelled glossy plates and chunky italic type
  // =====================================================================
  const slant = (g, x, y, w, h, s) => { g.beginPath(); g.moveTo(x + s, y); g.lineTo(x + w + s, y); g.lineTo(x + w - s, y + h); g.lineTo(x - s, y + h); g.closePath(); };
  const lin = (g, x0, y0, x1, y1, stops) => { const f = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([k, c]) => f.addColorStop(k, c)); return f; };
  const tilt = (g, x, y, w, h) => { g.translate(x + w / 2, y + h / 2); g.rotate(-Math.min(.07, 4 / w)); g.translate(-x - w / 2, -y - h / 2); };
  const PIPS = { hull: '#ff3d5c', bomb: '#ffa812', shield: '#18c8ff', bolt: '#ffc41a', pixel: '#ff4fc0' };
  const pipArt = (kind, size, full) => once('pip' + kind + size + full, () => {
    const d = size * 1.6, S = 4, c = mkCanvas(d * S, d * S), g = ctx2(c); g.scale(S, S); g.translate(d / 2, d / 2); g.scale(size / 20, size / 20); g.lineJoin = 'round';
    const col = PIPS[kind] || '#ffffff';
    const path = () => {
      g.beginPath();
      if (kind === 'hull') { g.moveTo(0, 9); g.bezierCurveTo(-14, -.5, -9.5, -12.5, 0, -4.8); g.bezierCurveTo(9.5, -12.5, 14, -.5, 0, 9); g.closePath(); }
      else if (kind === 'bomb') g.arc(-.5, 1.2, 8, 0, TAU);
      else if (kind === 'shield') { g.moveTo(0, -10); g.lineTo(9, -6.5); g.quadraticCurveTo(9, 5, 0, 10.5); g.quadraticCurveTo(-9, 5, -9, -6.5); g.closePath(); }
      else if (kind === 'bolt') { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 9.6, Math.sin(a) * 9.6); } g.closePath(); }
      else { g.moveTo(0, -10); g.lineTo(9.5, -4.5); g.lineTo(9.5, 5); g.lineTo(0, 10.5); g.lineTo(-9.5, 5); g.lineTo(-9.5, -4.5); g.closePath(); }
    };
    // thickness: the same shape pushed down and darkened
    g.save(); g.translate(1.2, 2.2); path(); g.strokeStyle = 'rgba(14,6,44,.92)'; g.lineWidth = 4; g.stroke(); g.fillStyle = full ? mixHex(col, '#2a0640', .55) : '#232a52'; g.fill(); g.restore();
    path(); g.strokeStyle = 'rgba(14,6,44,.92)'; g.lineWidth = 3.4; g.stroke(); path();
    g.fillStyle = full ? radial(g, -3, -5, 0, 0, 0, 13, [[0, mixHex(col, '#ffffff', .65)], [.5, col], [1, mixHex(col, '#500850', .45)]]) : 'rgba(60,74,130,.78)'; g.fill();
    g.strokeStyle = full ? 'rgba(255,255,255,.85)' : 'rgba(180,200,255,.6)'; g.lineWidth = 1.1; g.stroke();
    if (kind === 'bomb') { g.lineCap = 'round'; g.strokeStyle = full ? '#fff4c0' : '#8b96c4'; g.lineWidth = 2; g.beginPath(); g.moveTo(3, -5.5); g.quadraticCurveTo(5, -10, 9, -8.5); g.stroke(); if (full) { g.drawImage(glint('#ffd040'), 4, -13.5, 10, 10); } }
    if (kind === 'bolt') oval(g, 0, 0, 3.6, 3.6, full ? '#7a3a08' : '#1a2048');
    if (kind === 'pixel' && full) { poly(g, [[0, -10], [9.5, -4.5], [0, 1], [-9.5, -4.5]], mixHex(col, '#ffffff', .45)); poly(g, [[0, 1], [9.5, -4.5], [9.5, 5], [0, 10.5]], mixHex(col, '#300850', .35)); }
    if (full) { oval(g, -3.4, -4.6, 3.6, 2.2, 'rgba(255,255,255,.75)'); }
    return { c, d };
  });
  const hud = {
    text(g, str, x, y, size, align = 'left', color = '#fff') {
      g.save(); g.font = `italic 800 ${size}px ${DISP}`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.miterLimit = 2;
      g.strokeStyle = 'rgba(14,6,48,.95)'; g.lineWidth = Math.max(3.2, size * .27); g.strokeText(str, x + .6, y + Math.max(1, size * .09)); g.strokeText(str, x, y);
      g.fillStyle = /^#[0-9a-f]{6}$/i.test(color) ? lin(g, 0, y - size * .45, 0, y + size * .45, [[0, mixHex(color, '#ffffff', .6)], [.48, color], [.52, color], [1, mixHex(color, '#c05000', .22)]]) : color;
      g.fillText(str, x, y); g.restore();
    },
    bar(g, x, y, w, h, frac, color) {
      const f = clamp(frac), s = h * .32, col = hex6(color);
      g.save(); g.lineJoin = 'round'; tilt(g, x, y, w, h);
      slant(g, x - 2, y - 2.5, w + 4, h + 5, s); g.fillStyle = 'rgba(12,8,44,.9)'; g.fill(); g.strokeStyle = 'rgba(14,6,48,.95)'; g.lineWidth = 2.5; g.stroke();
      g.strokeStyle = lin(g, 0, y - 2, 0, y + h + 2, [[0, '#ffffff'], [.5, '#8fb4ee'], [1, '#e4f0ff']]); g.lineWidth = 1.2; g.stroke();
      if (f > 0) { slant(g, x, y, Math.max(2, w * f), h, s); g.fillStyle = lin(g, 0, y, 0, y + h, [[0, mixHex(col, '#ffffff', .72)], [.46, mixHex(col, '#ffffff', .18)], [.5, col], [1, mixHex(col, '#48086a', .4)]]); g.fill(); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(x + w * f - 2 - s, y, 2, h); }
      g.fillStyle = 'rgba(14,6,48,.55)'; const n = Math.max(4, Math.min(20, Math.round(w / 18))); for (let k = 1; k < n; k++) g.fillRect(x + w * k / n, y, 1.3, h);
      g.restore();
    },
    pip(g, x, y, size, kind, full) { const p = pipArt(kind, size, !!full), sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.drawImage(p.c, x - p.d / 2, y - p.d / 2, p.d, p.d); g.imageSmoothingEnabled = sm; },
    // moulded plastic: a thick coloured shell, a white lip, a window of gloss over the top half; it hangs a little crooked
    panel(g, x, y, w, h) {
      const R = Math.min(12, h * .3), path = i => { g.beginPath(); g.roundRect(x + i, y + i, w - i * 2, h - i * 2, Math.max(1, R - i)); };
      g.save(); tilt(g, x, y, w, h); g.translate(0, 2.4); path(0); g.fillStyle = '#0a1450'; g.fill(); g.strokeStyle = 'rgba(8,8,44,.95)'; g.lineWidth = 2.4; g.stroke(); g.translate(0, -2.4);
      path(0); g.fillStyle = lin(g, 0, y, 0, y + h, [[0, '#ffffff'], [.5, '#b9d2f6'], [1, '#6f94d8']]); g.fill(); const b = Math.min(2.6, h * .09);
      path(b); g.fillStyle = lin(g, 0, y, 0, y + h, [[0, 'rgba(38,104,226,.97)'], [.55, 'rgba(20,62,170,.97)'], [1, 'rgba(36,112,224,.97)']]); g.fill();
      g.beginPath(); g.roundRect(x + b + 1.5, y + b + 1, w - b * 2 - 3, h * .34, Math.max(1, R - b - 1)); g.fillStyle = lin(g, 0, y, 0, y + h * .4, [[0, 'rgba(255,255,255,.6)'], [1, 'rgba(255,255,255,.08)']]); g.fill();
      g.restore();
    }
  };

  // =====================================================================
  // TITLE: the mech stands on a turntable in a hangar high over the sea, the door is open and the camera drifts round it.
  // =====================================================================
  // everything is measured from the middle of the turntable: x right, y down, z toward the camera
  const DOOR = -430, HALF = 270, WALL = 640, TOP = -560;
  const paintOf = (hex, mat = 0) => GL3.col(hex, { mat });
  const block = (m, x0, y0, z0, x1, y1, z1, o) => { // a plain box, corners in any order
    const P = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0], f = (a, b, c, d, n) => { m.tri(a, b, c, n, n, n, o); m.tri(a, c, d, n, n, n, o); };
    f(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), [0, 0, 1]); f(P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0), [0, 0, -1]); f(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0), [-1, 0, 0]); f(P(1, 0, 0), P(1, 0, 1), P(1, 1, 1), P(1, 1, 0), [1, 0, 0]); f(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), [0, -1, 0]); f(P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1), [0, 1, 0]);
  };
  const drum = (m, x, z, y0, y1, r, o, lid = o, seg = 36) => { for (let i = 0; i < seg; i++) { const a = i / seg * TAU, b = (i + 1) / seg * TAU, p = (q, y) => [x + Math.cos(q) * r, y, z + Math.sin(q) * r], n = q => [Math.cos(q), 0, Math.sin(q)], up = [0, -1, 0], k = typeof o === 'function' ? o(i) : o; m.tri(p(a, y0), p(b, y0), p(b, y1), n(a), n(b), n(b), k); m.tri(p(a, y0), p(b, y1), p(a, y1), n(a), n(b), n(a), k); if (lid) m.tri([x, y1, z], p(a, y1), p(b, y1), up, up, up, lid); } };
  const hangarMesh = () => GL3.make('e5hangar', m => {
    const white = paintOf('#dfe8f4', 18), blue = paintOf('#2f6fd6', 18), orange = paintOf('#ff8a1c', 18), steel = paintOf('#9fb0cc', 4), dark = paintOf('#33406a', 18), yellow = paintOf('#ffc21a', 21), black = paintOf('#20243c', 21);
    for (const s of [-1, 1]) {
      block(m, s * HALF, TOP, DOOR - 16, s * WALL, 0, DOOR, white); block(m, s * HALF, -120, DOOR, s * WALL, -76, DOOR + 5, blue); block(m, s * HALF, -70, DOOR, s * WALL, -60, DOOR + 5, orange); // wall beside the door
      block(m, s * (HALF - 14), -400, DOOR - 22, s * (HALF + 12), 0, DOOR + 14, steel); // jamb
      for (let i = 0; i < 9; i++) block(m, s * (HALF - 14.5), -i * 44, DOOR + 14, s * (HALF + 12.5), -i * 44 - 22, DOOR + 16, i % 2 ? yellow : black);
      block(m, s * WALL, TOP, DOOR, s * (WALL + 16), 0, 420, white); block(m, s * WALL, -120, DOOR, s * (WALL - 5), -76, 420, blue); block(m, s * WALL, -70, DOOR, s * (WALL - 5), -60, 420, orange);
      for (let z = DOOR + 90; z < 300; z += 170) { block(m, s * (WALL - 34), TOP, z, s * WALL, 0, z + 30, dark); block(m, s * (WALL - 36), -300, z + 8, s * (WALL - 33), -220, z + 22, paintOf('#bff0ff', 20)); }
      // fuel tanks and crates against the wall
      for (const z of [-300, -170]) { drum(m, s * 510, z, 0, -130, 52, paintOf(s < 0 ? '#e8eef8' : '#ff9a2a', 21)); drum(m, s * 510, z, -92, -108, 53.5, paintOf('#2a5cc8', 21), null); drum(m, s * 510, z, -130, -146, 26, steel); }
      block(m, s * 380, 0, -360, s * 446, -60, -300, paintOf('#3d86e0', 21)); block(m, s * 388, -60, -352, s * 434, -100, -308, paintOf('#ffb52e', 21));
    }
    block(m, -WALL, TOP, DOOR - 16, WALL, -400, DOOR, white); block(m, -HALF, -414, DOOR - 22, HALF, -388, DOOR + 14, steel); block(m, -WALL, -470, DOOR, WALL, -440, DOOR + 5, blue);
    for (let x = -210; x <= 210; x += 140) block(m, x - 40, -430, DOOR + 5, x + 40, -422, DOOR + 9, paintOf('#fff3c0', 20));
    // roof beams with lamps
    for (let z = DOOR + 110; z < 100; z += 150) { block(m, -WALL, -470, z, WALL, -446, z + 22, dark); for (let x = -480; x <= 480; x += 240) block(m, x - 50, -446, z + 4, x + 50, -440, z + 18, paintOf('#e8fbff', 20)); }
  });
  const floorMesh = () => GL3.make('e5floor', m => { const o = paintOf('#8fa6cc', 17), up = [0, -1, 0], q = (a, b, c, d) => { m.tri(a, b, c, up, up, up, o); m.tri(a, c, d, up, up, up, o); }; for (let x = -WALL; x < WALL; x += 160) for (let z = DOOR; z < 330; z += 95) q([x, 0, z], [x + 160, 0, z], [x + 160, 0, z + 95], [x, 0, z + 95]); q([-150, 0, DOOR - 170], [150, 0, DOOR - 170], [150, 0, DOOR], [-150, 0, DOOR]); });
  // the lift: a chrome drum with a hazard ring, turning with the mech
  const tableMesh = () => GL3.make('e5table', m => {
    drum(m, 0, 0, 0, -9, 100, paintOf('#c4d2e8', 4), paintOf('#51618e', 21), 40); drum(m, 0, 0, -9, -10, 97, i => paintOf(i % 4 < 2 ? '#ffc21a' : '#20243c', 21), null, 40);
    for (let i = 0; i < 40; i++) { const o = paintOf(i % 4 < 2 ? '#ffc21a' : '#20243c', 21), a = i / 40 * TAU, b = (i + 1) / 40 * TAU, p = (q, r) => [Math.cos(q) * r, -10, Math.sin(q) * r], up = [0, -1, 0]; m.tri(p(a, 97), p(b, 97), p(b, 86), up, up, up, o); m.tri(p(a, 97), p(b, 86), p(a, 86), up, up, up, o); }
    drum(m, 0, 0, -9, -13, 80, paintOf('#e8f0ff', 4), paintOf('#6f82b4', 21), 40); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; drum(m, Math.cos(a) * 70, Math.sin(a) * 70, -13, -15, 4, paintOf('#7ff4ff', 20), paintOf('#7ff4ff', 20), 8); }
  });
  const shadeMesh = () => GL3.make('e5shade', m => { const o = paintOf('#000000', 19), up = [0, -1, 0]; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, b = (i + 1) / 24 * TAU; m.tri([0, 0, 0], [Math.cos(a) * 100, 0, Math.sin(a) * 100], [Math.cos(b) * 100, 0, Math.sin(b) * 100], up, up, up, o); } });
  // sky, sea and islands beyond the door: one wide picture that slides as the camera drifts
  const skyArt = new Shelf();
  function sky(w, h, hy) {
    const key = w + 'x' + h; let c = skyArt.get(key); if (c) return c;
    const X = w * 1.5, res = Math.min(1, 1400 / Math.max(X, h)); c = mkCanvas(X * res, h * res); const g = ctx2(c), r = rng(31), u = Math.min(w, h); g.scale(res, res);
    g.fillStyle = lin(g, 0, 0, 0, hy, [[0, '#0f49c4'], [.45, '#2486ec'], [.8, '#6cc6fb'], [1, '#d4f3ff']]); g.fillRect(0, 0, X, hy + 1);
    g.fillStyle = lin(g, 0, hy, 0, h, [[0, '#8fdcf4'], [.12, '#2fa6e0'], [.5, '#1370c4'], [1, '#0d4a96']]); g.fillRect(0, hy, X, h);
    for (let i = 0; i < 40; i++) { const y = hy + 3 + r() * r() * u * .3, l = u * (.02 + r() * .06) * (1 + (y - hy) / u * 6); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(r() * X, y, l, Math.max(1, l * .03)); }
    const cloud = (x, y, s) => { for (let pass = 0; pass < 2; pass++) for (let k = 0; k < 8; k++) { const q = s * (.4 + Math.sin((k + .5) / 8 * Math.PI) * .6), px = x + (k - 3.5) * s * .7, py = y - Math.sin((k + .5) / 8 * Math.PI) * s * .3; oval(g, px, py + (pass ? 0 : s * .16), q, q * .8, pass ? '#ffffff' : '#a9d3f5'); } };
    for (let i = 0; i < 8; i++) { const k = (i + .5) / 8; cloud(X * ((k * 3.7 + r() * .1) % 1), hy * (.2 + k * .66), u * (.075 - k * .05)); }
    for (let i = 0; i < 7; i++) { // green islands with a cliff and a beach
      const x = X * (i + .3 + r() * .4) / 7, wd = u * (.09 + r() * .1), ht = u * (.03 + r() * .06), y = hy + u * .008;
      poly(g, [[x - wd * 1.05, y], [x - wd * .5, y - ht * .7], [x - wd * .1, y - ht], [x + wd * .35, y - ht * .8], [x + wd * 1.05, y]], '#2f9e4c'); poly(g, [[x - wd * .1, y - ht], [x + wd * .35, y - ht * .8], [x + wd * 1.05, y], [x + wd * .1, y]], '#1f7a48'); g.fillStyle = '#ffe6a6'; g.fillRect(x - wd * 1.1, y - 1, wd * 2.2, Math.max(1.5, u * .005));
    }
    skyArt.clear(); skyArt.set(key, c); return c;
  }
  const hero = { model: 'mech', seed: 0, lean: 0, lx: 0, ly: 1, x: 0, y: 0 };
  const posed = (e, t) => RIGS[e.model] ? RIG.pose(e, t) : null;
  function title(g, w, h, t) {
    if (!GL3.ok()) return ERAS[4].title(g, w, h, t);
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const M = GL3.M4, wide = w > h * .95, vh = wide ? 400 : 640, vw = vh * w / h, k = h / vh, D = 640;
    const F = vh * (wide ? .84 : .53), cx = wide ? vw * .69 : vw * .5, tall = wide ? 262 : Math.min(270, vw * .86), eye = [wide ? cx - vw * .06 : cx, F - (wide ? 176 : 190)];
    const cam = Math.sin(t * .16) * .3 - .06, turn = Math.sin(t * .37 + .4) * .5 - .1, world = M.trs(cx, F, -30, 0, 0, cam), at = (m, l) => ({ mesh: l, m: M.mul(world, m) }), I = M.id();
    // the mech is a relief: a thinner copy looking the other way closes its back
    const b = MODELS.mech.box, s = tall / (b[3] - b[1]), rise = -13 * .9, bodyAt = flip => M.mul(M.trs(0, flip * (rise - b[3] * s), 0, 0, 0, turn), M.trs(0, 0, 0, 0, 0, 0, s, s * flip, s * .8)), pose = GL3.pose('mech', 0, 0, posed(hero, t)), both = flip => [1, -1].flatMap(z => pose.map(q => ({ ...q, m: M.mul(world, M.mul(bodyAt(flip), M.mul(M.trs(0, 0, z > 0 ? 0 : -6, 0, 0, 0, 1, 1, z > 0 ? 1 : -.35), q.m))) })));
    const spinT = M.trs(0, 0, 0, 0, 0, turn, 1.02 * tall / 270, .9, 1.02 * tall / 270);
    const items = [...both(-1), at(I, hangarMesh()), at(I, floorMesh()), at(M.trs(0, -.5, 0, 0, 0, 0, 1.45, 1, 1.45), shadeMesh()), at(spinT, tableMesh()), at(M.trs(0, -14.5 * .9, 0, 0, 0, 0, .62 * tall / 270, 1, .5 * tall / 270), shadeMesh()), ...both(1)];
    const out = GL3.render({ style: titleStyle, items, view: [0, 0, vw, vh], scale: Math.min(w * .9, 1100) / vw, t, eye, D });
    g.save(); g.imageSmoothingEnabled = true;
    const slide = Math.tan(cam) * D, S = sky(w, h, Math.round(eye[1] * k)); g.drawImage(S, clamp(-w * .25 + slide * k, -w * .5, 0), 0, w * 1.5, h);
    // two hover racers crossing the sky
    for (let i = 0; i < 2; i++) { const q = (t * (.075 + i * .02) + i * .55) % 1, dir = i ? -1 : 1, x = (dir > 0 ? q : 1 - q) * w * 1.4 - w * .2, y = eye[1] * k * (.52 + i * .22) - Math.sin(q * 3) * h * .04, z = h * (.022 - i * .006); g.fillStyle = lin(g, x - dir * z * 14, 0, x, 0, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,.85)']]); poly(g, [[x - dir * z * 14, y], [x, y - z * .16], [x, y + z * .16]], g.fillStyle); poly(g, [[x + dir * z * 1.6, y], [x - dir * z * .8, y - z * .5], [x - dir * z * .5, y]], i ? '#ffd23a' : '#ff6a3a'); poly(g, [[x + dir * z * 1.6, y], [x - dir * z * .5, y], [x - dir * z * .9, y + z * .4]], i ? '#d98a10' : '#b8321c'); }
    if (out) g.drawImage(out.canvas, 0, 0, out.w, out.h, 0, 0, w, h);
    // the sun stands in the top left of the door
    const sx = (cx - vw * (wide ? .15 : .3) + slide * .5) * k, sy = eye[1] * k * (wide ? .5 : .5); flare(g, sx, sy, w / 2, h * .55, Math.max(w, h), .8);
    // the words get a calm corner
    g.fillStyle = wide ? lin(g, 0, 0, w * .5, 0, [[0, 'rgba(8,26,96,.62)'], [.6, 'rgba(8,26,96,.36)'], [1, 'rgba(8,26,96,0)']]) : lin(g, 0, h * .56, 0, h, [[0, 'rgba(8,26,96,0)'], [.35, 'rgba(8,26,96,.6)'], [1, 'rgba(8,26,96,.8)']]); g.fillRect(0, 0, w, h);
    g.restore();
  }

  // a still of the real ground, for the shop
  const shots = new Shelf();
  function worldShot(i) {
    if (!GL3.ok()) return ERAS[4].world(i).base;
    let c = shots.get(i); if (c) return c;
    const view = [53, 18, 374, 700], r = GL3.render({ style, items: WORLD3.items(i, 0, 0, keep), world: { theme: i, scroll: 0, shift: 0 }, view, scale: 4 / 3, t: 2.3, clear: [...hexRgb(THEMES[i].ramp[0]).map(v => v / 255), 1] });
    c = mkCanvas(480, 900); if (r) ctx2(c).drawImage(r.canvas, 0, 0, r.w, r.h, 0, 0, 480, 900); shots.set(i, c); return c;
  }

  // the live ground, with round shadows under everything that flies
  const blob = () => once('blob', () => { const c = mkCanvas(64, 64), g = ctx2(c); oval(g, 32, 32, 31, 31, radial(g, 32, 32, 16, 32, 32, 31, [[0, 'rgba(6,10,40,1)'], [.6, 'rgba(6,10,40,.7)'], [1, 'rgba(6,10,40,0)']])); return c; });
  function liveWorld(ctx, i, scroll, shift, t, scene = {}) {
    if (!GL3.ok()) return false;
    const r = GL3.render({ style, items: WORLD3.items(i, scroll, t, keep), lights: scene.lights, world: { theme: i, scroll, shift }, view: [0, 0, W, H], scale: Math.max(.6, GL3.scale(ctx) * RES), t, clear: [...hexRgb(THEMES[i].ramp[0]).map(v => v / 255), 1] }); if (!r) return false;
    ctx.imageSmoothingEnabled = true; ctx.drawImage(r.canvas, 0, 0, r.w, r.h, 0, 0, W, H);
    if (i === 7) return true; // nothing to cast on
    const by = []; let last = null, b; for (const q of scene.casters || []) { const x = q.m[12], y = q.m[13], R = q.mesh.r; if (q.id !== last) { last = q.id; by.push(b = { x: 0, y: 0, w: 0, r: 0 }); } const w = R; b.x += x * w; b.y += y * w; b.w += w; b.r = Math.max(b.r, R); }
    const a = ctx.globalAlpha; ctx.globalAlpha = a * .42; for (const b of by) { if (!b.w) continue; const d = b.r * .92; ctx.drawImage(blob(), b.x / b.w + 16 - d, b.y / b.w + 26 - d * .8, d * 2, d * 1.6); } ctx.globalAlpha = a; return true;
  }

  // the only lens flare of a level: the last blast of its boss, drawn over the cast
  const cast = GL3.live(style); let withMech = false;
  function farewell(g) { const G = typeof Game === 'undefined' ? null : Game.G; if (!G || !G.bossDown || !G.boss) return; const e = G.boss.list[0]; if (e.e5 === undefined) e.e5 = G.t; const k = 1 - (G.t - e.e5) / 2.4; if (k > 0) flare(g, e.x, e.y, 240, 360, 720, Math.min(1, k * 1.6)); }

  const pack = {
    name: '3D', px: .5, smoothWorld: true,
    fonts: ['italic 800 16px "Exo 2"', '600 16px "Nunito"'],
    fontUrl: 'https://fonts.googleapis.com/css2?family=Exo+2:ital,wght@0,700;0,800;1,800;1,900&family=Nunito:wght@600;700;800&display=swap',
    sprite, bullet, boom, spark, beam, bolt, telegraph, ring, flame, shield, charge, danger, weather, title, hud, worldShot,
    live: { ...cast, add(name, ...a) { if (name === 'mech') withMech = true; cast.add(name, ...a); }, flush(ctx, free) { cast.flush(ctx, free); if (withMech) { withMech = false; farewell(ctx); } } }, liveWorld, warmWorld: () => { GL3.warm(style, snapStyle, fxStyle); if (!GL3.ok()) ERAS[4].world(0); },
    world: i => ERAS[4].world(i)
  };
  // without WebGL the ground, the joints and the flat shadows are the HD era's
  if (!GL3.ok()) Object.assign(pack, { smoothWorld: ERAS[4].smoothWorld, limbs: ERAS[4].limbs, shadows: ERAS[4].shadows, weather: ERAS[4].weather, warmWorld: i => ERAS[4].world(i || 0) });
  ERAS[5] = pack;
}
