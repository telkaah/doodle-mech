// Era 6, "Open world": the current generation. Light does the work: every place is one bold field of colour under one low sun,
// with cloud shadows, drifting mist, wind and long cast shadows below; the fighters above it are clean lacquered armour that mirrors the sky they fly through.
// Three values, always: ground in the middle, enemies dark, the hero and every bullet heart bright.
{
  const DISP = '"Jost", "Century Gothic", "Segoe UI", system-ui, sans-serif', memoMap = new Shelf(), memo = (k, f) => { let v = memoMap.get(k); if (v === undefined) memoMap.set(k, v = f()); return v; };
  const rgba = (h, a) => { const c = hexRgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  const frame = (w, h, k) => { const c = mkCanvas(w * k, h * k), g = c.getContext('2d'); g.scale(k, k); return [c, g]; };

  // ================================================================== light and air, shared by ground and fighters
  const LIGHT = `
vec3 lin(vec3 c){ return pow(max(c, 0.), vec3(2.2)); }
// one low sun per place: 0 scrapyard, 1 harbour, 2 canyon, 3 forest, 4 ice, 5 foundry, 6 clouds, 7 orbit, 8 hive, 9 core
const vec3 SUNC[10] = vec3[10](vec3(4.6,2.6,1.35), vec3(3.8,3.2,2.3), vec3(3.9,2.75,1.9), vec3(4.3,3.1,1.75), vec3(4.1,2.35,1.95), vec3(2.2,2.25,2.7), vec3(4.6,2.7,1.9), vec3(3.2,2.9,2.8), vec3(3.4,2.4,1.25), vec3(4.2,3.4,1.8));
const vec3 SKYC[10] = vec3[10](vec3(.20,.15,.36), vec3(.10,.26,.40), vec3(.22,.14,.30), vec3(.10,.24,.42), vec3(.14,.24,.52), vec3(.13,.19,.36), vec3(.20,.18,.46), vec3(.10,.10,.30), vec3(.30,.15,.12), vec3(.10,.24,.20));
const vec3 HAZEC[10] = vec3[10](vec3(.62,.34,.30), vec3(.30,.52,.54), vec3(.56,.27,.22), vec3(.50,.48,.38), vec3(.46,.44,.62), vec3(.145,.185,.30), vec3(.80,.46,.42), vec3(.10,.07,.22), vec3(.62,.24,.03), vec3(.20,.42,.18));
const vec3 BOUN[10] = vec3[10](vec3(.34,.18,.22), vec3(.06,.42,.46), vec3(.60,.20,.09), vec3(.16,.30,.26), vec3(.30,.38,.60), vec3(1.25,.30,.045), vec3(.70,.36,.36), vec3(.22,.14,.55), vec3(.95,.46,.07), vec3(.12,.42,.10));
const vec2 MIST[10] = vec2[10](vec2(.08,.42), vec2(.05,.30), vec2(.10,.38), vec2(.10,.50), vec2(.10,.46), vec2(.12,.45), vec2(.0,.0), vec2(.0,.0), vec2(.06,.20), vec2(.05,.16));
vec3 sunCol(){ return SUNC[uTheme]; } vec3 skyCol(){ return SKYC[uTheme]; } vec3 hazeCol(){ return HAZEC[uTheme]; } vec3 bounce(){ return BOUN[uTheme]; }
float seg(float x, float w){ return 1. - smoothstep(w * .5, w, abs(x)); }
vec2 grad(vec2 p){ float a = noise(p); return vec2(noise(p + vec2(.35, 0)) - a, noise(p + vec2(0, .35)) - a) / .35; }
// clouds high above throw soft moving shade over the land
float cloudShade(vec2 w){ return smoothstep(.36, .6, noise(w / 300. + vec2(uT * .05, uT * .02)) * .72 + noise(w / 105. + vec2(uT * .08, 4.)) * .28); }
// mist: thin with height, gathers in the low places, drifts, glows where the sun reaches it
vec3 air(vec3 c, float z, vec2 w, float sh){
  float low = 1. - smoothstep(-275., -120., z), roll = noise(w / 150. + vec2(-uT * .11, uT * .03)) * .62 + noise(w / 57. + vec2(-uT * .2, uT * .06)) * .38;
  float amt = low * MIST[uTheme].x + low * low * smoothstep(.45, .8, roll) * MIST[uTheme].y;
  return mix(c, hazeCol() * (.32 + .85 * sh), clamp(amt, 0., .8));
}
`;

  // ================================================================== fighters and scenery
  const SHADE = `
float ggx(float nh, float a){ float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.14159 * d * d + 1e-5); }
// what the lacquer mirrors: deep sky overhead, a hard bright horizon, the lit land below, clouds sliding past as you fly
vec3 env(vec3 r, float rough){
  float up = r.z * .8 - r.y * .45, e = .04 + rough * .5;
  vec3 zen = skyCol() * 1.25, hor = mix(vec3(.55), sunCol() * .34, .8);
  vec3 c = mix(hor, zen, smoothstep(.0, .75, up)); c = mix(bounce() * .7, c, smoothstep(-e, e, up));
  float cl = smoothstep(.5, .5 + .16 + rough * .3, noise(r.xy * 3.1 + vec2(uT * .1, uT * .55)));
  return c + hor * cl * smoothstep(.05, .4, up) * .5 * (1. - rough * .6);
}
// the world under the wreck: day, dusk, cities, and storms that flicker through the cloud
vec4 planet(Surf s){
  vec3 n = normalize(s.n * vec3(330., 330., 80.)), L = normalize(vec3(-.62,-.5,.34)); vec2 m = s.m.xy + vec2(uT * 1.2, 0); float day = smoothstep(-.18, .55, dot(n, L)), land = smoothstep(.48, .56, fbm(m / 85. + 3.)), cl = smoothstep(.46, .74, fbm(vec2(m.x / 90., m.y / 42.) + fbm(m / 60.) * 2.));
  vec3 a = mix(vec3(.015,.16,.24), mix(vec3(.26,.17,.09), vec3(.07,.17,.09), fbm(m / 30.)), land), c = mix(a, vec3(.62,.58,.66), cl * .8) * (day * 1.25 + .05);
  c += vec3(1.3,.72,.25) * (1. - day) * land * (1. - cl * .85) * smoothstep(.6, .8, noise(m / 4.)) * smoothstep(.45, .68, fbm(m / 34. + 8.)) * 1.1;
  vec2 g = floor(m / 62.), f = fract(m / 62.) - .5; float b = hash(g + floor(uT * 1.3 + hash(g) * 9.)), fl = step(.86, b) * pow(max(0., sin(uT * 31. + b * 50.)), 2.) * exp(-dot(f, f) * 26.); c += vec3(.75,.80,1.4) * fl * cl * (1.2 - day);
  c += vec3(.95,.34,.10) * seg(dot(n, L) - .06, .20) * .20 + vec3(.10,.42,.75) * pow(1. - clamp(n.z, 0., 1.), 1.8) * (.12 + day);
  return vec4(c * .56, 1);
}
vec4 scenery(Surf s){
  vec2 w = vec2(s.p.x + uShift * 14., s.p.y - uScroll); vec3 n = s.n, L = sunDir(), base = lin(s.base); float up = clamp(s.p.z + 260., 0., 230.) / 230., trans = 0., glow = s.glow; vec3 extra = vec3(0);
  float l = dot(base, vec3(.3,.55,.15)); bool pale = min(s.base.r, min(s.base.g, s.base.b)) > .82, glass = s.glow > .1 && s.glow < .25; bool leaf = !pale && !glass && (s.base.g > s.base.r + .04 || (s.base.b > .5 && s.base.b > s.base.r));
  if (uTheme == 3) {
    if (leaf || s.glow > .3) { // rose-quartz trees: light goes through them
      float f = hash(vec2(s.seed * 91., 3.)); base = mix(vec3(.34,.035,.085), vec3(1.05,.50,.47), smoothstep(.05, .85, up) * .85 + f * .15); trans = 1.; glow *= .06;
      vec3 R = reflect(-s.v, n); extra = env(R, .1) * pow(1. - max(dot(n, s.v), 0.), 3.) * 1.1 + sunCol() * pow(max(dot(R, L), 0.), 26.) * .5;
    } else if (glass || pale) { vec3 R = reflect(-s.v, n); base = glass ? vec3(.20,.34,.36) : vec3(.62,.63,.60); glow = 0.; extra = env(R, .15) * (glass ? .28 : .08); trans = glass ? .4 : 0.; } else base = mix(vec3(l), base, .5) * vec3(.62,.55,.55);
  } else if (uTheme == 5) { base = s.glow > .3 ? base : mix(vec3(l), base, .25) * vec3(.62,.72,1.) * .85; if (n.z > .7 && s.glow < .3) base = mix(base, vec3(.20,.23,.30), smoothstep(.35, .7, noise(w / 13.)) * .8); } // ash settles on everything flat
  else if (uTheme == 8) { base = s.glow > .3 ? vec3(1.,.42,.05) : mix(vec3(l), base, .9) * vec3(.80,.42,.20); trans = .6; glow *= .4; }
  else if (uTheme == 0) { base = mix(vec3(l), base, .85) * vec3(.80,.62,.72); if (n.z > .7) base = mix(base, vec3(.30,.17,.16), smoothstep(.4, .75, noise(w / 11.)) * .6); glow *= .5; }
  else if (uTheme == 1) { base = min(mix(vec3(l), base, .85) * vec3(.86,.86,.82), vec3(.62)); glow *= .4; }
  else if (uTheme == 2) { if (s.glow < .3) { float st = noise(vec2(s.p.z * .16 + noise(w / 40.) * 2., 4.)); base = mix(mix(vec3(.21,.045,.045), vec3(.46,.15,.095), st), base, .12) * mix(.85, .92, step(.7, n.z)); } glow *= .4; }
  else if (uTheme == 4) { if (l > .3) base = vec3(.46,.54,.72) * (.8 + .35 * l); else base = mix(vec3(l), base, .8); glow *= .5; }
  else if (uTheme == 6) { if (l > .6) { base = vec3(.62,.44,.50); trans = .35; } else base = mix(vec3(l), base, .85) * vec3(.92,.74,.72); glow *= .35; }
  else if (uTheme == 7) { base = mix(vec3(l), base, .5) * vec3(.52,.50,.86); if (s.glow > .3) { base = vec3(.45,.22,.95); glow *= .5; } }
  else if (uTheme == 9) { if (s.glow > .3) { base = s.base.r > s.base.g ? vec3(1.,.62,.16) : vec3(.75,1.,.45); glow *= .7; } else { base = mix(vec3(.045,.055,.050), vec3(.13,.15,.13), smoothstep(.02, .25, l)); if (n.z < .5) base = mix(base, vec3(.42,.38,.24), step(.45, fract(dot(s.m.xy, vec2(1.)) / 7.)) * step(up, .25)); vec3 R = reflect(-s.v, n); extra = env(R, .35) * .05; } }
  if (uTheme == 7 && abs(s.seed - .3) < .001 && abs(s.edge - .8) < .001) return planet(s);
  float sh = mix(trans > .9 ? .38 : .05, 1., s.shadow) * mix(.35, 1., cloudShade(w)), nl = max(dot(n, L), 0.), ao = mix(.45, 1., up) * mix(.5, 1., smoothstep(-.2, .8, n.z));
  vec3 c = base * (sunCol() * nl * sh * .62 + skyCol() * (.6 + .4 * n.z) * ao + bounce() * .35 * max(0., -n.z * .5 + .35) * (1. - up));
  c += base * base * sunCol() * trans * (.25 + .75 * max(0., -dot(n.xy, L.xy) * 1.4)) * .55 * mix(.5, 1., s.shadow);
  c += extra * mix(.4, 1., sh); if (s.glow > .3) c += (uTheme == 5 ? vec3(1.9,.42,.05) : base) * glow * (uTheme == 5 ? .85 : .8);
  c += lamps(s.p, n) * (base + .04) * .8;
  return vec4(air(c, s.p.z, w, sh), 1);
}
vec4 shade(Surf s, float g){
  if (s.world) return scenery(s);
  bool foe = uTint.g < .99, film_ = uTint.r < 0. && s.mat == 4; s.base = abs(s.base);
  vec2 m = s.m.xy; vec3 n = s.n, v = s.v, L = sunDir(), alb = lin(s.base); bool paint = s.mat < 3, glows = s.mat == 5 || s.glow > .5;
  float top = smoothstep(.35, .8, n.z), l0 = dot(alb, vec3(.3,.55,.15)), rough = .16, metal = 0., line = 0.;
  if (paint) alb = max(mix(vec3(l0), alb, foe ? 1.62 : 1.18), 0.);
  if (foe && uTheme == 2 && s.mat == 0) alb = mix(alb, l0 * vec3(1.30,.42,.95), .62) * .85;
  if (foe && uTheme == 4) alb = mix(alb, alb * vec3(.30,.38,.62), smoothstep(.12, .45, l0));
  if (foe && uTheme == 8 && s.mat == 0) alb = mix(alb, l0 * vec3(1.35,.35,1.75), .78); 
  if (s.mat == 3) { metal = .9; rough = .3; alb = alb * 1.3 + .02; } else if (s.mat == 4) { metal = .25; rough = .2; }
  // gentle crown over every plate, so the reflected horizon bends across it
  n = normalize(n + vec3(clamp(m * vec2(.011, .009), -.6, .6) * top, 0) + vec3(s.seed - .5, fract(s.seed * 7.3) - .5, 0) * .16 * top);
  if (!glows) { // panel work: one fine inset line, a few clean cuts
    line = seg(s.edge - .6, .05) * top * .8; vec2 q = m + vec2(s.seed * 53., s.seed * 29.); float row = floor(q.y / 15.); q.x += hash(vec2(row, 3.)) * 17.; vec2 cell = floor(q / vec2(19., 15.)), f = q - cell * vec2(19., 15.); float h = hash(cell + 5.);
    float inner = top * smoothstep(.4, .55, s.edge); line = max(line, max(seg(f.x, .8) * step(.6, h), seg(f.y, .8) * step(.5, hash(vec2(row, floor(q.x / 38.))))) * inner * .75);
    alb *= 1. - .1 * step(.75, h) * inner;
  }
  if (film_) { float ph = dot(m, vec2(.035, .05)) + n.x * 2.2 + n.y * 1.4 + uT * .35; alb = mix(alb * .55, .5 + .5 * cos(6.283 * (ph * .35 + vec3(0., .33, .62))), .42) * .62; }
  float nv = max(dot(n, v), 1e-3), nl = max(dot(n, L), 0.), sh = mix(.12, 1., s.shadow), ao = mix(.4, 1., smoothstep(-.1, .75, s.n.z)) * (1. - line * .7);
  vec3 f0 = mix(vec3(.042), alb, metal), dif = alb * (1. - metal), F = f0 + (1. - f0) * pow(1. - nv, 3.6), R = reflect(-v, n), H = normalize(L + v);
  vec3 c = dif * (sunCol() * nl * sh * .44 + skyCol() * (.55 + .45 * n.z) * ao + bounce() * max(0., .45 - n.z * .6 + n.y * .35) * .55);
  c += env(R, rough) * mix(F * 1.5, f0, metal * .5) * ao * (.55 + .45 * sh); 
  c += sunCol() * min(ggx(max(dot(n, H), 0.), rough) * .03, 2.2) * mix(vec3(.6), alb, metal) * nl * sh * (1. - line);
  // light caught by every bevel that faces the sun
  float bev = (1. - smoothstep(.0, .34, abs(s.edge - .18))) * smoothstep(.25, .6, dot(normalize(s.n.xy + 1e-4), normalize(L.xy + 1e-4))) * (1. - top); c += sunCol() * bev * .85 * sh * (alb + .18);
  // a thin cold edge all round keeps a dark machine clear of dark ground
  if (foe) c += (skyCol() * 1.6 + bounce() * .5) * (1. - smoothstep(0., .22, s.edge)) * (1. - top) * .12;
  c += lamps(s.p, n) * (dif + .06);
  if (glows) { float core = smoothstep(.2, 1., s.edge) * top; vec3 e = alb / max(max(alb.r, max(alb.g, alb.b)), .01); c = mix(e * 1.05, vec3(1.) + e * .9, core * .7) * (.94 + .06 * sin(uT * 6. + s.seed * 20.)); }
  if (!foe) g *= .2;
  if (g > 0.) { float k = clamp(g, 0., 1.4), scan = smoothstep(.55, 1., sin(m.y * .16 - uT * 13.) * .5 + .5), hot = (1. - smoothstep(0., .45, s.edge)) + line * 1.6 + pow(1. - nv, 2.); // wind-up: heat rises from the edges and seams, the shape stays
    float lb = dot(c, vec3(.3,.55,.15)); c *= 1. - k * .75 * smoothstep(.1, .7, lb); c += vec3(2.3,.46,.05) * k * (hot * .8 + scan * .32 + .07) + vec3(.5,.35,.1) * k * k * hot * .6; }
  return vec4(c, 1);
}
vec4 outline(Surf s){ return vec4(0,0,0,1); }`;

  // ================================================================== the land
  const LAND = `
vec3 cells(vec2 p){ vec2 i = floor(p), f = p - i; float d1 = 8., d2 = 8., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), r = g + vec2(hash(i + g), hash(i + g + vec2(71, 13))) - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; id = hash(i + g + 37.); } else if (d < d2) d2 = d; } return vec3(sqrt(d2) - sqrt(d1), id, sqrt(d1)); }
// a meadow of real blades: rows of them overlap toward you, roots in shade, tips in the sun, all bending in the same gust
vec4 blades(vec2 p, float gust){
  vec3 c = vec3(0); float a = 0., lean = (noise(p / 31. + 3.) - .5) * 14.;
  for (int j = 0; j < 5; j++) { float row = floor(p.y / 5.) + float(j), h = hash(vec2(row, 11.)), v0 = ((row + 1.) * 5. - p.y) / 21., x = (p.x + v0 * v0 * (gust * 15. - 3.) + v0 * lean + h * 37.) / 5.2, cx = floor(x), id = hash(vec2(cx, row)), i2 = fract(id * 17.3);
    float v = v0 + (id - .5) * .62, tall = .5 + .5 * i2, off = fract(x) - .5 + (i2 - .5) * .7 * v, w = (1. - v / tall) * (.30 + .2 * i2), k = smoothstep(w, w - .2, abs(off)) * smoothstep(-.02, .08, v) * step(.02, w);
    c = mix(c, vec3(v / tall, fract(id * 7.7), 1.), k); a = max(a, k); }
  return vec4(c, a);
}
vec4 terrain(Surf s){
  vec2 p = s.m.xy; float h = s.h, t = uT, lv = level(); vec3 v = s.v, n = s.n, L = sunDir(), c;
  float cs = cloudShade(p), sh = mix(.05, 1., s.shadow) * mix(.30, 1., cs), mid = 1. - smoothstep(60., 200., abs(p.x - 240.));
  vec3 key = sunCol() * sh * max(dot(n, L), 0.);
  if (uTheme == 3) {
    if (h < lv) { // the stream is a strip of sky
      vec2 d = grad(p / 23. + vec2(t * .15, t * .8)) * .5 + grad(p / 9. + vec2(-t * .3, t * 1.7)) * .16; vec3 wn = normalize(vec3(-d * .3, 1)); float dep = clamp((lv - h) / 26., 0., 1.);
      vec3 R = reflect(-v, wn); float cl = smoothstep(.40, .72, noise(R.xy * 1.6 + p / 95. + vec2(t * .06, 0)) * .7 + noise(R.xy * 3. + p / 37.) * .3);
      c = mix(vec3(.075,.22,.24), vec3(.02,.095,.15), dep) * (.5 + .6 * sh) + mix(vec3(.05,.13,.22), vec3(.42,.42,.44), cl) * .55 * mix(.55, 1., sh);
      c += vec3(1.5,1.25,.95) * smoothstep(.62, .8, dot(d, vec2(-.5,-.6)) + noise(vec2(p.x / 11., p.y / 2.6 + t * 2.)) * .38) * s.shadow * .55; // glitter
      c = mix(c, vec3(.55,.6,.58) * (.4 + .6 * sh), seg(dep - .02, .05) * smoothstep(.35, .7, noise(p / 5. + vec2(0, t))) * .7);
    } else {
      float gust = noise(p / 85. - vec2(t * .95, t * .55)) * .75 + noise(p / 30. - vec2(t * 1.5, t * .9)) * .25, band = smoothstep(.45, .8, gust);
      vec4 b = blades(p, gust); float field = noise(p / 74. + 5.), tip = b.x * b.x * (.35 + .65 * b.y);
      vec3 root = vec3(.012,.055,.055), stem = mix(vec3(.045,.20,.15), vec3(.09,.24,.10), field), sun = mix(vec3(.17,.34,.20), vec3(.42,.46,.24), b.y * .6 + field * .3);
      c = mix(root, mix(stem * (.55 + .8 * b.y), sun, tip * (.4 + .8 * band)), b.a * smoothstep(-.15, .4, b.x));
      float fl = step(.93 - .09 * smoothstep(.5, .7, field), b.y) * smoothstep(.45, .6, b.x) * b.a * step(.42, field); c = mix(c, vec3(.95,.62,.62), fl * .85); // flower heads
      c *= key * .42 + skyCol() * .9; c += vec3(.50,.46,.22) * band * tip * sh * .5;
    }
  } else if (uTheme == 5) {
    vec3 k = cells(p / 30. + noise(p / 47.) * .5); float near = 1. - smoothstep(0., 17., h - lv);
    if (h < lv) { // molten metal under a skin that tears as it moves
      vec2 q = p + vec2(noise(p / 40. + t * .1), noise(p / 40. + 9. - t * .08)) * 34. + vec2(0, t * 9.); float skin = noise(q / 34.) * .72 + noise(q / 12.) * .28, dep = clamp((lv - h) / 10., 0., 1.), vein = 1. - smoothstep(0., .10, abs(skin - .5));
      c = mix(vec3(.10,.018,.02), vec3(.42,.06,.01), smoothstep(.42, .62, skin)); c = mix(c, vec3(1.5,.52,.07), vein * (.5 + .4 * noise(q / 30. + t * .3)) * (1. - .5 * mid)); c = mix(vec3(1.35,.42,.05), c, smoothstep(0., .5, dep));
    } else { // ash plain: hexagon basalt tops, dusted pale
      float tone = .7 + .5 * k.y, dust = smoothstep(.3, .68, fbm(p / 62. + 3.) + (h - lv) * .004), ripple = noise(vec2(p.x * .05 + p.y * .02, p.y * .22 + noise(p / 23.) * 3.)), crack = smoothstep(.03, .13, k.x);
      vec3 a = mix(vec3(.040,.046,.066) * tone, vec3(.215,.235,.30) * (.86 + .22 * ripple), dust); vec3 bn = normalize(n + vec3((k.y - .5) * .3 * (1. - dust), (fract(k.y * 9.) - .5) * .3 * (1. - dust), 0));
      a *= mix(mix(.35, .8, dust), 1., crack);
      c = a * (sunCol() * sh * max(dot(bn, L), 0.) * .62 + skyCol() * 1.15);
      c += vec3(1.25,.26,.03) * near * near * (.32 + .3 * noise(p / 11. + t * .8)) * (.35 + .65 * (1. - crack)) + vec3(1.3,.34,.04) * (1. - smoothstep(0., .06, k.x)) * smoothstep(.25, .8, near);
    }
  } else if (uTheme == 8) { // backlit wax: the sun is under the floor, and things sleep in it
    vec2 q = p / 104., hs = vec2(1., 1.732), a = q - hs * floor(q / hs) - hs * .5, b = q - hs * .5 - hs * floor((q - hs * .5) / hs) - hs * .5, g = dot(a, a) < dot(b, b) ? a : b, id = floor((q - g) * vec2(2., 1.155) + .5), ag = abs(g);
    float hx = max(ag.x, ag.x * .5 + ag.y * .866), wall = smoothstep(.36, .43, hx), r = hash(id + 7.), r2 = hash(id + 19.), soft = fbm(p / 40.);
    // one great light wanders under the whole floor and shows what is inside as it goes by
    float wave = smoothstep(.34, .78, noise(p / 170. + vec2(t * .22, -t * .13))), lit = (.10 + .42 * wave + .30 * r2 * r2) * (1.25 - 1.5 * length(g)) * (.7 + .6 * soft);
    vec3 wax = mix(vec3(.13,.020,.010), vec3(1.15,.46,.045), clamp(lit * 1.5, 0., 1.)) + vec3(.5,.3,.08) * smoothstep(.55, 1., lit);
    if (r > .5) { // a sleeper: a curled grub behind the wax, twitching now and then
      float an = r2 * 6.28 + sin(t * .8 + r * 30.) * .2 + .35 * smoothstep(.93, 1., sin(t * .9 + r * 50.)) * sin(t * 25.), ca = cos(an), sa = sin(an); vec2 e = mat2(ca, -sa, sa, ca) * g;
      float th = clamp(atan(e.y, e.x), -2.2, 1.7), d = length(e - vec2(cos(th), sin(th)) * .165) - mix(.022, .082, smoothstep(-2.2, .9, th)); d = min(d, length(e - vec2(-.05, .19)) - .068);
      float in_ = 1. - smoothstep(-.03, .02, d); wax = mix(wax, wax * vec3(.30,.12,.14) * (1. + .5 * sin(th * 12.)), in_ * .92); wax += vec3(.75,.26,.03) * seg(d - .012, .025) * (.15 + .6 * wave);
    } else if (r < .16) { // open honey: a mirror with a slow skin
      vec3 bn = normalize(vec3(grad(p / 25. + t * .12) * .25, 1)), R = reflect(-v, bn); wax = mix(vec3(.34,.075,.006), vec3(.95,.42,.05), smoothstep(.3, .7, noise(p / 33. + t * .1))) + vec3(1.2,.95,.55) * smoothstep(.55, .72, noise(R.xy * 5. + p / 60.)) * .4 * s.shadow; }
    c = mix(wax * .62, vec3(.36,.115,.022) * (.55 + .5 * soft) * (.7 + .7 * wave), wall); c *= mix(.62, 1., smoothstep(.0, .05, abs(hx - .355)));
    c *= .5 + .62 * sh; c += sunCol() * wall * pow(max(dot(normalize(n + vec3(g * .3, 0)), normalize(L + v)), 0.), 24.) * .10 * sh;
  } else if (uTheme == 0) { // scrapyard: mauve earth at sundown, puddles full of sky, weeds taking the yard back
    float e = fbm(p / 46.), pud = noise(p / 74. + 7.) * .74 + noise(p / 21.) * .14 + e * .10, road = 240. + 46. * sin(p.y / 260.); vec3 k = cells(p / 8.5);
    vec3 a = mix(vec3(.105,.062,.120), vec3(.30,.175,.205), smoothstep(.3, .68, e)) * (.72 + .4 * k.y * smoothstep(.02, .2, k.x) + .2 * noise(p / 3.));
    a *= 1. - .42 * seg(abs(p.x - road) - 19., 6.) * (.55 + .45 * smoothstep(.2, .5, abs(fract(p.y / 6.) - .5)));
    c = a * (key * .52 + skyCol() * 1.2);
    float weed = smoothstep(.52, .64, noise(p / 58. + 40.)) * (1. - smoothstep(.61, .64, pud)); if (weed > .01) { vec4 b = blades(p, noise(p / 70. - vec2(t * .7, t * .4))); c = mix(c, mix(vec3(.05,.045,.05), mix(vec3(.17,.13,.05), vec3(.52,.36,.13), b.y), b.x) * (key * .42 + skyCol()), b.a * weed); }
    float wet = smoothstep(.635, .655, pud); if (wet > 0.) { vec2 wv = vec2(noise(p / 9. + t * .5), noise(p / 9. + 20. - t * .4)) - .5; float cl = smoothstep(.36, .70, noise(p / 78. + wv * .16 + vec2(t * .05, 0)) * .75 + noise(p / 33. + wv * .3) * .25); c = mix(c * .7, mix(vec3(.075,.070,.21), vec3(.60,.255,.20), cl) * (.55 + .35 * sh), wet * .92); c = mix(c, vec3(.03,.02,.04), seg(pud - .632, .012) * .5); }
  } else if (uTheme == 1) { // harbour: one great sheet of turquoise with something alive in it
    if (h < lv) {
      float dep = clamp((lv - h) / 44., 0., 1.); vec2 d = grad(p / 27. + vec2(t * .35, t * .55)) * .5 + grad(p / 10. + vec2(-t * .6, t * .8)) * .2; vec3 wn = normalize(vec3(-d * .32, 1)), R = reflect(-v, wn);
      c = mix(vec3(.055,.50,.47), vec3(.012,.185,.27), smoothstep(.1, .9, dep + (noise(p / 120.) - .5) * .5)); c *= .62 + .34 * noise(p / 46. + d * .3);
      // a whale and her calf, down in the green
      for (int i = 0; i < 2; i++) { float z = i == 0 ? 1. : .46, an = .55 + .18 * sin(t * .11); vec2 cc = vec2(-190. + mod(t * 21., 900.) + (i == 0 ? 0. : 34.), 560. - mod(t * 21., 900.) * .62 + (i == 0 ? 0. : 86.)), q = s.p.xy - cc + d * 5.; q = mat2(cos(an), sin(an), -sin(an), cos(an)) * q / z; q.y += sin(q.x * .022 + t * 1.5) * 7. * smoothstep(20., -110., q.x);
        float u = (q.x + 105.) / 190., bw = u > 0. && u < 1. ? 27. * pow(u, .62) * pow(1. - u, .30) * 1.35 : 0., bd = abs(q.y) - bw; if (u < 0. || u > 1.) bd = 30.;
        vec2 fl = vec2(q.x - 34. + abs(q.y) * .55, abs(q.y) - 34.); bd = min(bd, max(abs(fl.x) - 8. * (1. - abs(fl.y) / 30.), abs(fl.y) - 24.)); vec2 tl = vec2(q.x + 112. - abs(q.y) * .10 + abs(q.y) * .35, abs(q.y)); bd = min(bd, max(abs(tl.x) - 9. * (1. - tl.y / 36.), tl.y - 32.));
        float in_ = 1. - smoothstep(-5., 5., bd); c = mix(c, vec3(.010,.085,.125) + vec3(.05,.13,.13) * smoothstep(12., -4., abs(q.y + 4.)) * .6, in_ * .86);
        float br = fract(t * .13 + float(i) * .4); c += vec3(.62,.74,.72) * (1. - smoothstep(0., 3., abs(length(q - vec2(62., 0.)) - br * 70.) - 1.)) * (1. - br) * .45 * step(br, .8); }
      c *= .55 + .55 * sh; c += vec3(.10,.22,.28) * smoothstep(.45, .75, noise(R.xy * 2. + p / 110. + t * .03)) * .30;
      c += vec3(1.5,1.3,1.) * smoothstep(.60, .78, dot(d, vec2(-.6,-.6)) + noise(vec2(p.x / 12., p.y / 2.8 + t * 2.)) * .40) * s.shadow * .42;
      float foam = (1. - smoothstep(0., .22, dep)) * smoothstep(.35, .7, noise(p / 7. + d) + .25 * sin(dep * 34. - t * 2.4)); c = mix(c, vec3(.60,.70,.68) * (.35 + .6 * sh), foam * .8);
    } else c = vec3(.25,.25,.23) * (.7 + .5 * fbm(p / 26.)) * (1. - .35 * max(seg(mod(p.x, 44.) - 22., 1.2), seg(mod(p.y, 44.) - 22., 1.2))) * (key * .42 + skyCol());
  } else if (uTheme == 2) { // canyon: terracotta, combed by the wind, a green thread of water
    if (h < lv) { vec2 d = grad(p / 17. + vec2(0, t * 1.1)) * .5 + grad(p / 7. + vec2(0, t * 1.9)) * .2; vec3 wn = normalize(vec3(-d * .3, 1)); c = mix(vec3(.10,.42,.36), vec3(.02,.17,.19), clamp((lv - h) / 24., 0., 1.)) * (.4 + .6 * sh) + vec3(1.3,1.,.7) * smoothstep(.62, .82, dot(d, vec2(-.5,-.6)) + noise(vec2(p.x / 9., p.y / 2.6 + t * 2.)) * .38) * sh * .5; }
    else { float rip = noise(vec2(p.x / 60. + noise(p / 50.) * 2., p.y / 5.5 + noise(p / 26.) * 3.4)), e = fbm(p / 60.); vec3 a = mix(vec3(.27,.070,.045), vec3(.56,.21,.10), smoothstep(.25, .75, e)) * (.8 + .32 * rip); a = mix(a, vec3(.30,.27,.13), smoothstep(9., 0., h - lv) * .6);
      vec3 bn = normalize(n + vec3(.12 * (rip - .5), .5 * (rip - .5), 0)); c = a * (sunCol() * sh * max(dot(bn, L), 0.) * .46 + skyCol() * 1.1); }
  } else if (uTheme == 4) { // ice: blue snow with rose light lying along every ridge, clear black-green ice in the hollows
    float l1 = clamp((h + 282.) / 90., 0., 1.), rip = noise(vec2(p.x / 34. + p.y / 90. + noise(p / 60.) * 1.6, p.y / 7. - p.x / 22.)), e = fbm(p / 52.), ice = smoothstep(.30, .16, l1 + (e - .5) * .3);
    vec3 bn = normalize(n * vec3(1.6,1.6,1.) + vec3(.25, .6, 0) * (rip - .5)); c = vec3(.40,.47,.63) * (.86 + .2 * rip) * (sunCol() * sh * pow(max(dot(bn, L), 0.), 1.5) * .40 + skyCol() * 1.05);
    c += vec3(1.2,.9,.9) * step(.985, hash(floor(p / 1.7))) * (.5 + .5 * sin(t * 2.5 + p.x)) * sh * .35;
    if (ice > 0.) { vec2 q = p + v.xy * 34.; vec3 k = cells(p / 52. + noise(p / 30.) * .5), k2 = cells(q / 33. + 9.); vec3 R = reflect(-v, normalize(n + vec3(grad(p / 40.) * .08, 0))); vec3 g = mix(vec3(.012,.105,.165), vec3(.05,.30,.37), smoothstep(.3, .7, fbm(q / 58. + 4.)));
      g += vec3(.20,.42,.48) * ((1. - smoothstep(0., .03, k.x)) * .5 + (1. - smoothstep(0., .06, k2.x)) * .14); g += vec3(.5,.34,.36) * smoothstep(.5, .72, noise(R.xy * 3. + p / 90.)) * .30; c = mix(c, g * (.45 + .6 * sh), ice); }
  } else if (uTheme == 6) { // a sea of cloud at sundown, open in places down to the real sea
    vec2 q = p + vec2(t * 4., t * 1.5); q += (vec2(noise(q / 120.), noise(q / 120. + 31.)) - .5) * 80.; vec2 S = vec2(-.72,-.69); float D = fbm(q / 175. + 3.) + noise(q / 34.) * .07, D1 = fbm((q + S * 16.) / 175. + 3.) + noise((q + S * 16.) / 34.) * .07, D2 = fbm((q + S * 62.) / 175. + 3.);
    float face = clamp(.46 + (D - D1) * 6.5, 0., 1.), deep = smoothstep(.36, .47, D), self_ = 1. - smoothstep(.02, .16, D2 - D);
    vec3 cl = mix(vec3(.17,.125,.30), vec3(.80,.36,.30), face * (.35 + .65 * self_)) * (.82 + .35 * smoothstep(.4, .7, D)); cl += vec3(.55,.28,.10) * pow(face, 4.) * self_ * .5; cl *= .62 + .42 * s.shadow;
    vec3 sea = mix(vec3(.020,.060,.150), vec3(.045,.12,.22), noise(p / 90.)) + vec3(.9,.45,.25) * smoothstep(.45, .95, noise(vec2(p.x / 13., p.y / 3.4 + t * .4)) * smoothstep(.3, .8, noise(p / 60. + 5.))) * .5; c = mix(sea, cl, deep); return vec4(c, 1);
  } else if (uTheme == 7) { // orbit: a violet cloud between the stars, lit from inside
    vec2 q = vec2(s.p.x - uShift * 6., s.p.y - uScroll * .35), w = vec2(fbm(q / 230.), fbm(q / 230. + 31.)); float ne = fbm(q / 170. + w * 2.4), dk = fbm(q / 60. + w * 3.);
    c = mix(vec3(.012,.012,.055), vec3(.135,.050,.34), smoothstep(.34, .66, ne)); c += vec3(.42,.10,.40) * pow(smoothstep(.50, .74, ne), 2.) * .55 + vec3(.02,.20,.34) * smoothstep(.50, .72, w.x) * .5; c *= 1. - .6 * smoothstep(.48, .66, dk) * smoothstep(.35, .55, ne);
    for (int i = 0; i < 2; i++) { float cs_ = i == 0 ? 11. : 29.; vec2 r = vec2(s.p.x, s.p.y - uScroll * (i == 0 ? .2 : .55)) / cs_, id = floor(r); float k = hash(id + float(i) * 77.); if (k > .82) { vec2 d = fract(r) - .2 - .6 * vec2(hash(id + 3.), hash(id + 8.)); c += mix(vec3(.6,.7,1.), vec3(1.,.8,.6), fract(k * 91.)) * exp(-dot(d, d) * cs_ * cs_ * (i == 0 ? 1.6 : .55)) * (.35 + .25 * sin(t * 2. + k * 90.)); } }
    return vec4(c, 1);
  } else { // core: the board itself, green lacquer in evening sun, gold under it, signals on their way
    vec2 q = p / 22., id = floor(q), f = fract(q) - .5; float k = hash(floor(p / 110.) + 5.), dir = step(.5, k), run = dir > .5 ? p.y : p.x, acr = dir > .5 ? p.x : p.y, lane = floor(acr / 11.), lh = hash(vec2(lane, floor(run / 330.) + 40. * dir)), jog = lh > .5 ? 0. : clamp(mod(run, 330.) - 160., 0., 11.);
    float tr = seg(mod(acr + jog, 11.) - 5.5, 3.1) * step(.28, lh), via = length(f - (vec2(hash(id + 4.), hash(id + 9.)) - .5) * .4), pad = step(.86, hash(id + 2.));
    vec3 a = mix(vec3(.016,.090,.052), vec3(.030,.150,.066), smoothstep(.35, .65, fbm(p / 90.))) * (.94 + .1 * hash(floor(p / 1.5))); a = mix(a, vec3(.075,.235,.085), tr * .72); a = mix(a, vec3(.62,.44,.13), pad * seg(via - .20, .10)); a *= 1. - .8 * pad * (1. - smoothstep(.10, .14, via));
    vec2 sk = abs(fract(p / vec2(220., 176.)) - .5) * vec2(220., 176.); a = mix(a, vec3(.50,.56,.46), .55 * max(seg(sk.x - 88., .9) * step(sk.y, 62.), seg(sk.y - 62., .9) * step(sk.x, 88.)) * (1. - mid)); // silk screen
    vec3 bn = normalize(n + vec3((tr - .5) * .06 * dir, (tr - .5) * .06 * (1. - dir), 0)), R = reflect(-v, bn), H = normalize(L + v);
    c = a * (key * .46 + skyCol() * 1.2) + env(R, .22) * (.022 + .25 * pow(1. - max(dot(bn, v), 0.), 4.)) * mix(.3, 1., sh) + sunCol() * pow(max(dot(bn, H), 0.), 70.) * .16 * sh;
    float go = fract(run / 330. * (lh > .64 ? 1. : -1.) - t * (.25 + lh * .4) + lh * 9.); c += vec3(.95,1.,.35) * tr * step(.52, lh) * pow(go, 22.) * 1.1 * (1. - .4 * mid);
  }
  c = mix(c, vec3(dot(c, vec3(.3,.55,.15))), .12 * mid); c += min(lamps(s.p, n), 1.6) * (c * .5 + .015);
  return vec4(air(c, s.p.z, p, sh), 1);
}`;

  const POST = `
float vn(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
vec3 film(vec3 x){ x *= .92; x = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); return pow(clamp(x, 0., 1.), vec3(1. / 2.2)); }
const vec3 SHAFTS[10] = vec3[10](vec3(.34,.17,.09), vec3(.22,.22,.15), vec3(.26,.14,.08), vec3(.34,.24,.11), vec3(.26,.15,.15), vec3(.13,.14,.19), vec3(.20,.10,.05), vec3(0.), vec3(.30,.17,.05), vec3(.26,.26,.08));
vec4 post(vec2 uv, vec4 c){
  vec2 f = uv / uMax, lp = uView.xy + vec2(f.x, 1. - f.y) * uView.zw; float S = uMax.y / uPx.y / uView.w;
  vec3 bl = bloom(min(uv, uMax - uPx * 6.)).rgb; // the glow is kept at a lower resolution: closer to the edge it takes in what the sprite before left there
  if (uOpaque > .5) {
    vec3 k = c.rgb + bl * .5;
    // shafts of low sun falling through broken cloud
    vec2 d = lp - vec2(uSun.x > 0. ? -150. : 630., -330.); float an = atan(d.x, d.y), sh = vn(vec2(an * 8. + uT * .06, uT * .05)) * .6 + vn(vec2(an * 19. - uT * .05, 7.)) * .4, fade = 1. - smoothstep(330., 1020., length(d));
    k += SHAFTS[uTheme] * pow(smoothstep(.42, .82, sh), 1.6) * fade;
    // thin cloud streaming past between you and the land
    float wi = vn(lp / vec2(170., 260.) + vec2(uT * .12, -uT * .62)) * .6 + vn(lp / vec2(60., 110.) + vec2(uT * .2, -uT * 1.45)) * .4; k = mix(k, k * .62 + dot(k, vec3(.33)) * .3 + vec3(.075,.07,.06), smoothstep(.56, .92, wi) * (uTheme == 7 ? 0. : .6));
    k = max(mix(vec3(dot(k, vec3(.3,.55,.15))), k, 1.14), 0.); k *= 1. - .28 * smoothstep(.55, 1.15, length((f - .5) * vec2(1.05, 1.1)) * 1.45);
    return vec4(film(k), 1);
  }
  vec3 k = c.a > .001 ? c.rgb / c.a : vec3(0); k = film(k + bl * .28) * c.a; float a = c.a;
  // a soft pool of shade under every fighter lifts it clear of the land
  float near = 0.; for (int i = 0; i < 8; i++) { float q = float(i) * .7854; near += col(uv + (vec2(cos(q), sin(q)) * 4.2 + vec2(1.4, -2.)) * S * uPx).a; }
  float halo = smoothstep(0., 7., near) * .62 * (1. - a); a += halo; k += vec3(.010,.012,.035) * halo;
  float m = max(bl.r, max(bl.g, bl.b)); vec3 add = film(bl * .55) * smoothstep(.01, .12, m) * (1. - c.a); k += add; a = max(a, max(add.r, max(add.g, add.b)) * .6);
  return vec4(k, min(a, 1.));
}`;

  const style = { name: 'open world', glsl: LIGHT + SHADE + LAND, post: POST, bloom: true, bloomFrom: 1.25, selfShadow: true, sun: [.54, .5], margin: 34, theme: 3 };
  const ok = () => GL3.ok(), SUNS = [[.52, .46], [.40, .56], [-.40, .48], [.54, .5], [.54, .40], [-.42, .54], [.50, .52], [.42, .44], [.34, .56], [-.40, .50]];

  // ================================================================== life below: every place has one creature that has nothing to do with the fight
  const M4 = () => GL3.M4, C = (h, o) => GL3.col(h, o), make = (k, f) => GL3.make('ow:' + k, f);
  let L_ = null; // the list being filled: place, scroll, time
  const at = (x, y, z, o = {}) => M4().trs(x, y, z - WORLD3.height(L_.i, x, y - L_.scroll), o.r || 0, o.rx || 0, o.ry || 0, o.s || 1, (o.s || 1) * (o.sy || 1), o.s || 1);
  const add = (mesh, m) => L_.out.push({ mesh, m, stick: true }), part = (mesh, m, x, y, z, r, rx, ry, mirror) => add(mesh, M4().mul(m, M4().trs(x, y, z, r || 0, rx || 0, ry || 0, mirror ? -1 : 1)));
  const ground = (x, y) => WORLD3.height(L_.i, x, y - L_.scroll), wrap = (v, n) => ((v % n) + n) % n;
  const beast = (k, col, dark, o = {}) => [make(k, m => { const c = C(col), d = C(dark); m.tube([0, 11, 13], [0, -9, 14], 5.4 * (o.fat || 1), c, 7, 4.8 * (o.fat || 1)); m.tube([0, -8, 15], [0, -17, 23], 3.4, c, 6, 2.2); m.tube([0, -16, 23], [0, -24, 20], 2.5, c, 6, 1.5); m.tube([0, 11, 15], [0, 21, 11], 1.5, d, 5, .5); if (o.mane) m.tube([0, -7, 19], [0, -17, 26], 1.5, d, 5, 1); if (o.ears) for (const q of [-1, 1]) m.tube([q * 1.6, -16, 24], [q * 2.6, -15, 29], 1.2, d, 4, .2); }),
    make(k + 'leg', m => { const d = C(dark); m.tube([-3.6, 0, 0], [-3.6, 1.5, -13], 1.7, d, 5, .9); m.tube([3.6, 0, 0], [3.6, -1.5, -13], 1.7, d, 5, .9); })];
  const walk = ([body, leg], x, y, r, s, ph, reach) => { const m = at(x, y, ground(x, y) + Math.abs(Math.sin(ph)) * 2.2 * reach * s, { r, s, rx: Math.sin(ph * 2) * .06 * reach }); add(body, m); part(leg, m, 0, -7, 13, 0, Math.sin(ph) * reach, 0); part(leg, m, 0, 9, 13, 0, Math.sin(ph + 2.2) * reach, 0); };
  const wings = (body, wing, m, a) => { add(body, m); part(wing, m, 0, 0, 0, 0, 0, a); part(wing, m, 0, 0, 0, 0, 0, -a, true); };
  const LIFE = {
    0(t) { // two yard dogs trotting down the track
      const d = beast('dog', '#5a3a2c', '#241a20', { ears: true }), u = wrap(t * 36, 1150); for (let k = 0; k < 2; k++) { const y = 850 - u + k * 52, wy = y - L_.scroll, f = v => 240 + 46 * Math.sin(v / 260) + (k ? 26 : -4) + Math.sin(t * .7 + k * 2) * 7, x = f(wy); walk(d, x, y, Math.atan2(f(wy - 6) - f(wy), 6), k ? .78 : .95, t * 9 + k * 2, .62); } },
    2(t) { // wild horses at a gallop beside the river
      const kind = [beast('horse', '#1e0f12', '#0c070a', { mane: true }), beast('mare', '#e0c49a', '#6a4632', { mane: true }), beast('grey', '#f2ece2', '#8a7c74', { mane: true })], u = wrap(t * 74, 1300), river = v => 240 + 62 * Math.sin(v / 330) + 30 * Math.sin(v / 139 + 2);
      for (let k = 0; k < 8; k++) { const y = 860 - u + [0, 26, 44, 66, 82, 104, 128, 150][k], wy = y - L_.scroll, f = v => river(v) + [44, 62, 40, 58, 36, 52, 45, 60][k] + Math.sin(t * .9 + k * 2) * 4; walk(kind[k * 5 % 3], f(wy), y, Math.atan2(f(wy - 8) - f(wy), 8), 1.22 - (k % 3) * .1, t * 13 + k * 1.7, .95); } },
    3(t) { // cranes crossing under the fight
      const body = make('crane', m => { const o = C('#f6f4ee', { mat: 4 }); m.tube([0, 9, 0], [0, -7, 0], 1.2, o, 5, 2.4); m.tube([0, -7, 0], [0, -17, 1], 1.6, o, 5, .7); m.tube([0, 9, 0], [0, 19, 0], .7, C('#2b2730'), 4, .4); }), wing = make('cranewing', m => { const o = C('#f6f4ee', { mat: 4 }), d = C('#2b2730'); m.quad([0, -5, 0], [15, -7, 0], [15, 4, 0], [0, 5, 0], o); m.quad([15, -7, 0], [29, -1, 0], [25, 6, 0], [15, 4, 0], d); }), u = wrap(t * 34 + 160, 1100) - 160;
      for (let k = 0; k < 7; k++) { const rank = k + 1 >> 1, q = k % 2 ? 1 : -1; wings(body, wing, at(u - rank * 24 + q * rank * 13, 640 - u * .62 + rank * 24 + q * rank * 17 + Math.sin(t * .8 + k) * 5, -112 + Math.sin(t * .7 + k * 2) * 6, { r: .98, s: .85 }), Math.sin(t * 4.2 - k * .8) * .55); } },
    4(t) { // penguins in single file, rocking from foot to foot; every few steps one gives up and slides
      const up = make('peng', m => { const k = C('#141824'), w = C('#e8e4dc', { mat: 4 }); m.dome(0, 0, 5, 4.6, 0, 15, k, 9); m.dome(0, -2.6, 3.6, 2.8, 1, 11, w, 8); m.dome(0, -.5, 3.2, 3.2, 12, 19, k, 8); m.tube([0, -3, 16], [0, -7, 15.4], 1, C('#e8842a'), 4, .3); for (const q of [-1, 1]) m.tube([q * 4.6, 0, 11], [q * 7.4, 1.5, 4], 1.3, k, 4, .6); });
      const per = 1500, top = wrap(L_.scroll + 500, per) - 320; for (let k = 0; k < 11; k++) { const x = wrap(t * 13 + 300 - k * 22, 640) - 80, y = top + 40 * Math.sin(x / 90) + (k % 3) * 3, sl = k === 6; add(up, at(x, y, ground(x, y) + (sl ? 4 : 0), { r: Math.PI / 2 + (sl ? 0 : .05), s: 1.15, ry: sl ? 0 : Math.sin(t * 6 + k * 1.3) * .22, rx: sl ? -1.35 : 0 })); } },
    6(t) { // rays that swim in cloud
      const body = make('ray', m => { const c = C('#2c3a62'); m.tube([0, 16, 0], [0, -14, 0], 3, c, 7, 6); m.tube([0, 16, 0], [0, 62, 2], 1.6, c, 5, .2); for (const q of [-1, 1]) m.tube([q * 5, -15, 0], [q * 7, -25, -2], 1.8, c, 5, .8); }), wing = make('raywing', m => { const c = C('#2c3a62'), e = C('#5b6da0'); m.quad([0, -14, 2], [24, -7, 2], [22, 8, 0], [0, 18, 1], c); m.flat([24, -7, 2], [54, 8, 0], [22, 8, 0], c); m.quad([24, -7, 2.4], [54, 8, .4], [52, 9, .4], [23, -4, 2.4], e); });
      for (let k = 0; k < 3; k++) { const u = wrap(t * 26 + k * 78, 1240) - 200, x = 420 - u * .42 + k * 46 + Math.sin(t * .5 + k) * 14, y = 800 - u, fl = Math.sin(t * 1.7 - k * .9); wings(body, wing, at(x, y, -118 - k * 16 + fl * 5, { r: -.40 + Math.cos(t * .5 + k) * .1, s: [1, .72, .58][k], ry: Math.sin(t * .5 + k) * .2 }), .12 + fl * .42); } },
    9(t) { // the first bug anyone found in a computer: a moth
      const body = make('moth', m => { const c = C('#d8c8a0', { mat: 4 }); m.tube([0, 13, 0], [0, -2, 1], 1.6, C('#a88c62'), 7, 3.6); m.tube([0, -2, 1], [0, -11, 1], 4, c, 7, 2.6); for (const q of [-1, 1]) { m.tube([q, -11, 2], [q * 9, -21, 3], .8, C('#6a5638'), 4, .3); } }), wing = make('mothwing', m => { const a = C('#cbb88c'), b = C('#8a7048'), d = C('#3a2c20'); m.quad([1, -9, 1], [30, -19, 0], [33, -4, 0], [1, 1, 1], a); m.quad([30, -19, .3], [35, -16, .3], [36, -3, .3], [33, -4, .3], b); m.quad([1, 0, .5], [28, 0, -.3], [20, 17, -.3], [2, 9, .5], b); for (const [x, y] of [[21, -10], [15, 6]]) { m.quad([x - 3.4, y, 1.4], [x, y - 3.4, 1.4], [x + 3.4, y, 1.4], [x, y + 3.4, 1.4], d); } });
      const x = 240 + Math.sin(t * .31) * 150 + Math.sin(t * 1.9) * 16, y = 380 + Math.sin(t * .23 + 1) * 250 + Math.cos(t * 2.3) * 14, rest = smooth(.75, .9, Math.sin(t * .4)); wings(body, wing, at(x, y, -108, { r: Math.sin(t * .43) * 1.2, s: 1.25 }), rest * .1 + (1 - rest) * (.25 + Math.sin(t * 15) * .75)); }
  };
  const flock = (i, scroll, t) => { if (!LIFE[i]) return []; L_ = { i, scroll, out: [] }; LIFE[i](t); return L_.out; };
  const setPlace = (i, t) => { const s = SUNS[i]; style.theme = i; style.sun = [s[0] + Math.sin(t * .05) * .05, s[1] + Math.cos(t * .04) * .05]; };
  const shoot = (i, scroll, shift, t, view, scale, scene = {}) => { setPlace(i, t); return GL3.render({ style, items: [...WORLD3.items(i, scroll, t), ...flock(i, scroll, t)], casters: scene.casters, lights: scene.lights, world: { theme: i, scroll, shift }, view, scale, t, clear: [.1, .1, .1, 1] }); };
  const liveWorld = (ctx, i, scroll, shift, t, scene) => { if (!ok()) return false; const r = shoot(i, scroll, shift, t, [0, 0, W, H], GL3.scale(ctx), scene); if (!r) return false; ctx.imageSmoothingEnabled = true; ctx.drawImage(r.canvas, 0, 0, r.w, r.h, 0, 0, W, H); return true; };
  const worldShot = i => !ok() ? ERAS[4].world(i).base : memo('w' + i, () => { const c = mkCanvas(512, 960), r = shoot(i, 660, 0, 1.2, [13, -8, 454, 851], 512 / 454); if (r) c.getContext('2d').drawImage(r.canvas, 0, 0, r.w, r.h, 0, 0, 512, 960); return c; });

  // enemies sit a step darker than the land, the hero and his bots a step brighter
  const foeTint = n => { const k = (n.startsWith('boss') ? .56 : n.startsWith('mini') ? .66 : .8) * (style.theme === 7 ? 1.25 : 1); return [WING.has(n) ? -k : k, k * .95, Math.min(.98, k * 1.05)]; };
  const stage = GL3.live(style), WING = new Set(['boss_mantis', 'boss_hive', 'wasp', 'jelly', 'mini_eye', 'courier', 'moth', 'ant', 'guard']), OWN = n => n === 'mech' || n.startsWith('bot_');
  const live = { ...stage, add: (n, x, y, p, o = {}) => stage.add(n, x, y, p, { ...o, tint: OWN(n) ? [1.06, 1.06, 1.08] : foeTint(n), flash: o.flash ? [o.flash[0], o.flash[1], o.flash[2], o.flash[3] * o.flash[3] * .8 + o.flash[3] * .1] : null }) };
  const SPIN = { bolt: 1, bigbolt: 1, pixel: 1, capsule: 1, repair: 1 };
  const sprite = n => !ok() ? ERAS[4].sprite(n) : memo('s' + n, () => { setPlace(3, 0); return SPIN[n] ? GL3.snap(style, n, { before: () => setPlace(3, 0), frames: 20, fps: 18, res: 3, tilt: a => [-.25, Math.sin(a * TAU) * .8, 0] }) : MODELS[n].group === 'icons' ? crisp(GL3.snap(style, n, { res: 7 })) : GL3.snap(style, n, { res: MODELS[n].boss ? 2 : 3 }); });
  // icons are printed large in the hangar: drop the pool of shade that fighters carry
  function clean(c) { const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), a = d.data; for (let i = 3; i < a.length; i += 4) a[i] = clamp((a[i] / 255 - .66) / .3) * 255; g.putImageData(d, 0, 0); return c; }
  function crisp(s) { for (const k in s) if (s[k] && s[k].getContext) clean(s[k]); else if (Array.isArray(s[k])) for (const c of s[k]) if (c && c.getContext) clean(c); return s; }

  // ================================================================== enemy bullets: a hard white heart in a coloured lens with a night-dark rim
  const outline = (g, type, r, a = 0) => { g.beginPath();
    if (type === 'needle') { const l = r * 2.1, w = r * .74; g.moveTo(0, -l); g.bezierCurveTo(w * .5, -l * .5, w * 1.2, l * .05, w, l * .42); g.quadraticCurveTo(w * .5, l * .8, 0, l * .8); g.quadraticCurveTo(-w * .5, l * .8, -w, l * .42); g.bezierCurveTo(-w * 1.2, l * .05, -w * .5, -l * .5, 0, -l); }
    else if (type === 'shard') { g.moveTo(0, -r * 1.8); g.lineTo(r * .95, -r * .1); g.lineTo(0, r * 1.4); g.lineTo(-r * .95, -r * .1); g.closePath(); }
    else if (type === 'star') { for (let i = 0; i < 12; i++) { const q = -TAU / 4 + a + i / 12 * TAU, k = i % 2 ? r * .74 : r * 1.35; g.lineTo(Math.cos(q) * k, Math.sin(q) * k); } g.closePath(); }
    else g.arc(0, 0, r, 0, TAU); };
  const bullet = (type, color) => memo('b' + type + color, () => {
    const r = BULLET_TYPES[type], h = Math.ceil(r * (type === 'needle' ? 2.2 : 1.8) + 8), n = 8, long = type === 'needle' || type === 'shard' ? 1.7 : 1, frames = onDemand(n, f => { const [c, g] = frame(h * 2, h * 2, 3), ph = f / n * TAU, rot = type === 'star' ? f / n * TAU / 6 : 0; g.translate(h, h); g.lineJoin = 'round';
      g.save(); g.scale(1, long > 1 ? 1.5 : 1); let q = g.createRadialGradient(0, 0, r * .6, 0, 0, r + 6.5); q.addColorStop(0, 'rgba(10,4,24,.75)'); q.addColorStop(.45, 'rgba(10,4,24,.42)'); q.addColorStop(1, 'rgba(10,4,24,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r + 6.5, 0, TAU); g.fill(); g.restore();
      outline(g, type, r + .4, rot); g.lineWidth = 2.8; g.strokeStyle = '#0d0418'; g.stroke(); g.fillStyle = color; g.fill();
      g.save(); outline(g, type, r + .4, rot); g.clip();
      q = g.createLinearGradient(0, -r * long, 0, r * long); q.addColorStop(0, mixHex(color, '#ffffff', .5)); q.addColorStop(.5, color); q.addColorStop(1, mixHex(color, '#1a0030', .35)); g.fillStyle = q; g.fillRect(-h, -h, h * 2, h * 2);
      g.strokeStyle = rgba(mixHex(color, '#ffffff', .75), .9); g.lineWidth = Math.max(.9, r * .13); g.beginPath(); g.ellipse(0, 0, r * .82, r * .82 * long, 0, ph, ph + 1.5); g.stroke(); g.restore();
      if (type === 'ring') { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r * .72, 0, TAU); g.arc(0, 0, r * .42, 0, TAU, true); g.fill(); g.fillStyle = '#0d0418'; g.beginPath(); g.arc(0, 0, r * .4, 0, TAU); g.fill(); g.fillStyle = color; g.beginPath(); g.arc(0, 0, r * .2 + .5 * Math.sin(ph), 0, TAU); g.fill(); }
      else { g.save(); g.shadowColor = '#fff'; g.shadowBlur = 5; g.fillStyle = '#ffffff'; const k = .5 + .04 * Math.sin(ph); if (type === 'star') { outline(g, type, r * k, rot); } else { g.beginPath(); g.ellipse(0, 0, r * k * (long > 1 ? .8 : 1), r * k * long, 0, 0, TAU); } g.fill(); g.restore(); }
      return c; });
    return { frames, fps: 18, px: .5, smooth: true, w: h * 2, h: h * 2, ox: h, oy: h };
  });

  // the shield is a thin lens: only its rim and one highlight show, so the hero stays clear inside
  const lens = r => memo('l' + r, () => { const [c, g] = frame(r * 2 + 12, r * 2 + 12, 3); g.translate(r + 6, r + 6); const q = g.createRadialGradient(0, 0, r * .74, 0, 0, r + 1); q.addColorStop(0, 'rgba(120,220,255,0)'); q.addColorStop(.8, 'rgba(120,220,255,.22)'); q.addColorStop(1, 'rgba(210,246,255,.75)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(8,20,48,.5)'; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, r + 1.2, 0, TAU); g.stroke(); g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2.2; g.beginPath(); g.arc(0, 0, r - 3.5, Math.PI * 1.1, Math.PI * 1.38); g.stroke(); g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, r - 3.5, Math.PI * .12, Math.PI * .3); g.stroke(); return c; });
  const shield = (g, x, y, r, k, t) => { if (k <= 0) return; const R = Math.round(r), a = g.globalAlpha, s = 1 + .012 * Math.sin(t * 5); g.save(); g.globalAlpha = a * (.35 + .6 * k); g.translate(x, y); g.rotate(Math.sin(t * .7) * .12); g.scale(s, s); g.drawImage(lens(R), -R - 6, -R - 6, R * 2 + 12, R * 2 + 12); g.restore(); };

  // ================================================================== blasts: sunlit cloud over a white-hot heart, raymarched once and kept as film
  let BG = null; // baker(true) only starts the shader
  function baker(later) {
    if (BG !== null) return BG && BG.finish && !later ? BG.finish() : BG; BG = false;
    try {
      const cv = mkCanvas(8, 8), gl = cv.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }); if (!gl) return BG;
      const fs = `#version 300 es
precision highp float; precision highp sampler3D; in vec2 uv; out vec4 o; uniform sampler3D uN; uniform float uK, uSeed;
float n3(vec3 p){ return texture(uN, p / 32.).r; }
float fbm(vec3 p){ return n3(p) * .5 + n3(p * 2.1 + 7.) * .27 + n3(p * 4.3 + 19.) * .15 + n3(p * 8.7) * .08; }
float body(vec3 p, float grow){ float l = length(p); vec3 dir = p / max(l, .01); return grow * (.6 + .6 * n3(dir * 2.4 + uSeed * 3.)) - l + (fbm(p * (4.6 - 1.8 * uK) + uSeed - dir * uK * 3.) - .5) * .95 - max(0., uK - .4) * 1.2 * n3(p * 3.4 + 31.); }
void main(){
  vec2 q = uv * 1.08; float r2 = dot(q, q); if (r2 >= 1.) { o = vec4(0); return; }
  float grow = .30 + .66 * (1. - pow(1. - min(uK * 1.5, 1.), 3.)), zz = sqrt(1. - r2), acc = 0.; vec3 col = vec3(0); const int N = 26; float st = 2. * zz / float(N), jit = fract(sin(dot(uv, vec2(12.99, 78.23))) * 43758.5);
  for (int i = 0; i < N; i++) { vec3 p = vec3(q, zz - (float(i) + jit * .8) * st); float d = body(p, grow); if (d <= 0.) continue;
    float a = 1. - exp(-d * st * mix(30., 10., uK)), heat = clamp(1.35 - uK * 2.5 + d * 1.3 - length(p) * .5, 0., 1.4), lit = clamp(.5 + (d - max(0., body(p + vec3(-.13, .15, .09), grow))) * 3.6, 0., 1.);
    vec3 smoke = mix(vec3(.12,.15,.30), vec3(1.,.93,.82), smoothstep(.05, .9, lit)) + vec3(.9,.25,.03) * heat * .8;
    vec3 fire = heat < .6 ? mix(vec3(.95,.20,.03), vec3(1.,.52,.08), heat / .6) : mix(vec3(1.,.52,.08), vec3(1.,.98,.86), (heat - .6) / .4);
    col += mix(smoke, fire, smoothstep(.16, .5, heat)) * a * (1. - acc); acc += a * (1. - acc); if (acc > .985) break; }
  float fade = 1. - smoothstep(.42, .97, uK); col *= fade; acc *= fade;
  float flash = min(1., max(0., 1. - uK * 8.) * smoothstep(.8, 0., sqrt(r2)) * 1.8); col = mix(col, vec3(1.,.98,.92), flash); acc = max(acc, flash);
  o = vec4(min(col, vec3(acc)), acc);
}`, vs = `#version 300 es
out vec2 uv; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = p * 2. - 1.; gl_Position = vec4(p * 2. - 1., 0, 1); }`;
      const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(p, q); }
      gl.linkProgram(p); const par = gl.getExtension('KHR_parallel_shader_compile'); if (par) GL3.also.push(() => !!BG && !!BG.finish && !gl.isContextLost() && !gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR));
      BG = { gl, finish() { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.error('era6 boom: ' + gl.getProgramInfoLog(p)); return BG = false; } gl.useProgram(p); const data = new Uint8Array(32768), r = rng(77); for (let i = 0; i < data.length; i++) data[i] = r() * 256 | 0;
      gl.bindTexture(gl.TEXTURE_3D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 32, 32, 32, 0, gl.RED, gl.UNSIGNED_BYTE, data);
      for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return BG = { cv, gl, k: gl.getUniformLocation(p, 'uK'), seed: gl.getUniformLocation(p, 'uSeed') }; } };
    } catch { BG = false; } return BG && !later ? BG.finish() : BG;
  }
  const boom = size => { const B = baker(); if (!B || B.gl.isContextLost()) return ERAS[4].boom(size); return memo('x' + size, () => {
    const d = [48, 100, 210][size], res = [2, 1.6, 1.2][size], n = [18, 24, 30][size], px = Math.round(d * res), { cv, gl } = B, r = rng(40 + size), R = px / 2;
    const bits = Array.from({ length: [9, 18, 40][size] }, () => [r() * TAU, .45 + r() * .55, r(), r()]);
    const frames = onDemand(n, f => { if (cv.width !== px) { cv.width = cv.height = px; gl.viewport(0, 0, px, px); } const k = f / (n - 1), c = mkCanvas(px, px), g = c.getContext('2d'); gl.uniform1f(B.k, k * .97); gl.uniform1f(B.seed, 2.3 + size * 4.7); gl.drawArrays(gl.TRIANGLES, 0, 3); g.drawImage(cv, R * .08, R * .08, px * .92, px * .92); g.lineCap = 'round';
      if (k < .45) { const u = Math.pow(k / .45, .55); g.strokeStyle = `rgba(20,24,50,${(1 - u) * .5})`; g.lineWidth = px * .035 * (1 - u) + 1; g.beginPath(); g.arc(R, R, R * (.2 + u * .74) + 1, 0, TAU); g.stroke(); g.strokeStyle = `rgba(255,250,236,${(1 - u) * .95})`; g.lineWidth = px * .02 * (1 - u) + .8; g.beginPath(); g.arc(R, R, R * (.2 + u * .74), 0, TAU); g.stroke(); }
      if (k > .05) for (const e of bits) { const u = clamp(k * (1 + e[2] * .7)), q = .12 + (1 - Math.pow(1 - u, 2.6)) * e[1] * .84, al = clamp((1 - u) * 2), len = px * .13 * (1 - u) * (1 - u) + 1.5; if (al < .03) continue; const cx = Math.cos(e[0]), sy = Math.sin(e[0]), x = R + cx * q * R, y = R + sy * q * R + u * u * R * .12; g.lineWidth = Math.max(1.3, px * (.008 + .010 * e[3]) * (1 - u * .5)); g.strokeStyle = `rgba(255,${120 + 90 * (1 - u) | 0},40,${al * .85})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x - cx * len, y - sy * len); g.stroke(); g.strokeStyle = `rgba(255,252,235,${al})`; g.lineWidth *= .55; g.beginPath(); g.moveTo(x, y); g.lineTo(x - cx * len * .5, y - sy * len * .5); g.stroke(); }
      return c; }, { slow: true });
    return { frames, fps: [n / .36, n / .55, n / .98][size], px: 1 / res, smooth: true, w: d, h: d, ox: d / 2, oy: d / 2 }; }); };

  // ================================================================== things in the air: petals, ash, pollen; a few large ones pass close to the lens, out of focus
  const mote = (kind, col, soft) => memo('m' + kind + col + soft, () => { const [c, g] = frame(32, 32, 2); g.translate(16, 16); if (soft) { const q = g.createRadialGradient(0, 0, 0, 0, 0, 15); q.addColorStop(0, rgba(col, .55)); q.addColorStop(.72, rgba(col, .42)); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.fill(); }
    else if (kind === 'petal') { const q = g.createLinearGradient(-10, -10, 10, 10); q.addColorStop(0, mixHex(col, '#ffffff', .6)); q.addColorStop(1, mixHex(col, '#7a2040', .25)); g.fillStyle = q; g.beginPath(); g.moveTo(0, 13); g.bezierCurveTo(-13, 3, -9, -12, -2, -11); g.lineTo(0, -8); g.lineTo(2, -11); g.bezierCurveTo(9, -12, 13, 3, 0, 13); g.fill(); }
    else { const q = g.createRadialGradient(0, 0, 0, 0, 0, 13); q.addColorStop(0, '#fffaf0'); q.addColorStop(.25, col); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill(); } return c; });
  const HX = Array.from({ length: 200 }, (_, i) => { const v = Math.sin(i * 127.1 + 3.3) * 43758.5; return v - Math.floor(v); }), AIR = [['ember', '#ffcf9a', 20, 16, 14], ['ember', '#e8fbf6', 14, 40, 30], ['ember', '#ffb27a', 24, 14, 46], ['petal', '#f4b6bd', 26, 70, 22], ['flake', '#eef4ff', 34, 60, 34], ['ember', '#ff7a24', 26, -38, 14], ['ember', '#ffd9c4', 14, 60, 20], null, ['ember', '#ffd27a', 24, 24, 10], ['ember', '#e8ffb0', 18, -10, 8]];
  function weather(g, i, t, scroll = 0) {
    const A = AIR[i]; if (!A) return; const [kind, col, n, vy, vx] = A, a = g.globalAlpha;
    for (let k = 0; k < n; k++) { const near = k % 9 === 0, dep = .45 + HX[k] * .8 + (near ? 1.1 : 0), y = (((HX[k + 40] * 860 + t * (vy + (kind === 'petal' ? 40 : 0)) * dep + scroll * .25 * dep) % 860) + 860) % 860 - 70, x = (((HX[k + 80] * 620 + t * vx * dep + Math.sin(t * (.6 + HX[k]) + k) * 22) % 620) + 620) % 620 - 70, s = (kind === 'petal' ? 5 : 3.4) * dep * (near ? 2.6 : 1);
      g.globalAlpha = a * (near ? .4 : kind === 'petal' ? .85 : .5 + .3 * Math.sin(t * 3 + k)); g.save(); g.translate(x, y); g.rotate(t * (HX[k + 120] - .5) * 3 + k); if (kind === 'petal' && !near) g.scale(1, .35 + .65 * Math.abs(Math.sin(t * 2.2 * (.6 + HX[k]) + k))); g.drawImage(mote(kind, col, near), -s, -s, s * 2, s * 2); g.restore(); }
    g.globalAlpha = a;
  }

  // ================================================================== light in the air: beams, sparks, warnings. Thin, exact, no neon haze.
  const DARK = '#0a1016';
  const softDot = col => memo('g' + col, () => { const [c, g] = frame(32, 32, 2), q = g.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, rgba(col, 1)); q.addColorStop(.3, rgba(col, .5)); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.fillRect(0, 0, 32, 32); return c; });
  const glow = (g, x, y, rx, ry, col, a) => { const k = g.globalAlpha; g.globalAlpha = k * a; g.drawImage(softDot(col), x - rx, y - ry, rx * 2, ry * 2); g.globalAlpha = k; };
  const sparkImg = col => memo('s' + col, () => { const [c, g] = frame(48, 10, 2), q = g.createLinearGradient(0, 0, 46, 0); q.addColorStop(0, rgba(col, 0)); q.addColorStop(.75, col); q.addColorStop(1, mixHex(col, '#ffffff', .6)); g.fillStyle = q; g.beginPath(); g.moveTo(0, 5); g.quadraticCurveTo(34, 1.5, 44, 2.6); g.quadraticCurveTo(48, 5, 44, 7.4); g.quadraticCurveTo(34, 8.5, 0, 5); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(37, 5, 8, 1.4, 0, 0, TAU); g.fill(); return c; });
  function spark(g, x, y, size, color, life, rot = 0) { if (life <= 0) return; const s = size * (.4 + life * .8), c = Math.cos(rot), n = Math.sin(rot), a = g.globalAlpha; g.globalAlpha = a * Math.min(1, life * 2.2); g.transform(c, n, -n, c, x, y); g.drawImage(sparkImg(color), -s * 3.6, -s * .42, s * 4.4, s * .9); g.transform(c, -n, n, c, -(c * x + n * y), n * x - c * y); g.globalAlpha = a; }
  function beam(g, x1, y1, x2, y2, width, color, t = 0) {
    if (width <= .3) return; const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy); if (len < 1) return; const w = width * (1 + .04 * Math.sin(t * 60));
    const band = memo('bm' + color, () => { const c = mkCanvas(4, 128), q = c.getContext('2d'), l = q.createLinearGradient(0, 0, 0, 128); for (const [p, col] of [[0, rgba(color, 0)], [.17, rgba(color, .22)], [.26, rgba(DARK, .7)], [.29, color], [.37, mixHex(color, '#ffffff', .35)], [.42, '#ffffff'], [.58, '#ffffff'], [.63, mixHex(color, '#ffffff', .35)], [.71, color], [.74, rgba(DARK, .7)], [.83, rgba(color, .22)], [1, rgba(color, 0)]]) l.addColorStop(p, col); q.fillStyle = l; q.fillRect(0, 0, 4, 128); return c; });
    g.save(); g.translate(x1, y1); g.rotate(Math.atan2(dy, dx)); g.drawImage(band, 0, -w * 1.05, len, w * 2.1);
    g.fillStyle = rgba(color, .55); for (let i = 0; i < 6; i++) { const x = (((t * 760 + i * 173) % len) + len) % len, l = Math.min(46, len - x); g.fillRect(x, -w * .07, l, w * .14); } // density running down the core
    for (const x of [0, len]) { glow(g, x, 0, w * 1.3, w * 1.3, mixHex(color, '#ffffff', .4), .9); glow(g, x, 0, w * .6, w * .6, '#ffffff', 1); }
    g.strokeStyle = '#ffffff'; g.lineWidth = 1.1; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < 7; i++) { const a = Math.PI / 2 + (i - 3) * .42 + Math.sin(t * 40 + i * 9) * .2, u = (t * 5 + i * .37) % 1, d = w * (.6 + u * 1.5); g.moveTo(len + Math.sin(a - Math.PI / 2) * 0 - Math.sin(a) * d, Math.cos(a) * d * 1.3); g.lineTo(len - Math.sin(a) * (d + w * .4 * (1 - u)), Math.cos(a) * (d + w * .4 * (1 - u)) * 1.3); } g.stroke(); g.restore();
  }
  function bolt(g, p, color, t = 0) {
    if (p.length < 4) return; const tick = Math.floor(t * 30), path = (j, s) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) { const ax = p[i - 2], ay = p[i - 1], bx = p[i], by = p[i + 1], l = Math.hypot(bx - ax, by - ay) || 1; for (let k = 1; k <= 3; k++) { const u = k / 3, o = k < 3 ? Math.sin(i * 7.3 + k * 4.1 + tick * 2.7 + s) * j : 0; g.lineTo(ax + (bx - ax) * u - (by - ay) / l * o, ay + (by - ay) * u + (bx - ax) / l * o); } } };
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; for (const [w, c, a] of [[5, DARK, .45], [3, color, 1], [1.3, '#ffffff', 1]]) { path(4, 0); g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.stroke(); } path(10, 5); g.globalAlpha = .6; g.lineWidth = .8; g.strokeStyle = mixHex(color, '#ffffff', .5); g.stroke(); g.globalAlpha = 1; glow(g, p[p.length - 2], p[p.length - 1], 11, 11, '#ffffff', .9); g.restore();
  }
  const WARN = '#ff3b30';
  function telegraph(g, x1, y1, x2, y2, width, k) {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy); if (len < 1) return; const h = width / 2, m = 1 - Math.pow(1 - k, 2);
    g.save(); g.translate(x1, y1); g.rotate(Math.atan2(dy, dx)); g.fillStyle = '#2a0412'; g.globalAlpha = .4; g.fillRect(0, -h, len, h * 2); g.fillStyle = WARN; g.globalAlpha = .22 + .1 * k; g.fillRect(0, -h, len, h * 2); g.globalAlpha = .22 + .3 * k; g.fillRect(0, -h * m, len, h * 2 * m); g.globalAlpha = 1;
    for (const s of [-1, 1]) { g.fillStyle = DARK; g.globalAlpha = .6; g.fillRect(0, s * h - 1.8, len, 3.6); g.globalAlpha = 1; g.fillStyle = k > .82 ? '#ffffff' : WARN; g.fillRect(0, s * h - .9, len, 1.8); }
    g.fillStyle = '#ffffff'; for (let x = (k * 160) % 40; x < len; x += 40) for (const s of [-1, 1]) g.fillRect(x, s * h - .9, 9, 1.8); g.restore();
  }
  function charge(g, x, y, r, color, k, t) {
    g.save(); g.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i * 2.39996 + Math.floor(t * 2) * .3, u = (((i * .37 - t * 1.5) % 1) + 1) % 1, d0 = r * (.8 + u * 2.6), d1 = d0 + r * (.35 + .5 * k), c = Math.cos(a), s = Math.sin(a); g.globalAlpha = (1 - u) * (.4 + .6 * k); g.strokeStyle = DARK; g.lineWidth = 3; g.beginPath(); g.moveTo(x + c * d0, y + s * d0); g.lineTo(x + c * d1, y + s * d1); g.stroke(); g.strokeStyle = i % 3 ? '#ffffff' : color; g.lineWidth = 1.3; g.stroke(); }
    const q = r * (.25 + .7 * k); g.globalAlpha = 1; g.fillStyle = rgba(DARK, .5); g.beginPath(); g.arc(x, y, q + 2, 0, TAU); g.fill(); g.fillStyle = color; g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, q * (.5 + .08 * Math.sin(t * 50)), 0, TAU); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r * 1.5, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.stroke(); g.restore(); // the thin circle closes when it fires
  }
  function danger(g, m, k, t, hit) {
    const shape = f => { g.beginPath(); if (m.shape === 'circle') g.arc(m.x, m.y, Math.max(0, m.r * f), 0, TAU); else if (m.shape === 'cone') { g.moveTo(m.x, m.y); g.arc(m.x, m.y, m.r * f, m.ang - m.spread / 2, m.ang + m.spread / 2); g.closePath(); } else { const a = Math.atan2(m.y2 - m.y1, m.x2 - m.x1), n = -Math.sin(a) * m.w / 2 * f, o = Math.cos(a) * m.w / 2 * f; g.moveTo(m.x1 + n, m.y1 + o); g.lineTo(m.x2 + n, m.y2 + o); g.lineTo(m.x2 - n, m.y2 - o); g.lineTo(m.x1 - n, m.y1 - o); g.closePath(); } };
    g.save(); g.lineJoin = 'round';
    if (hit) { shape(1); g.globalAlpha = .75; g.fillStyle = '#fff4e6'; g.fill(); g.globalAlpha = 1; g.strokeStyle = WARN; g.lineWidth = 4; g.stroke(); g.restore(); return; }
    // the place is darkened first: on the red canyon and the pink sky a red glaze alone cannot be seen. Slanted bars mark it as closed, the inner shape grows until it fills the outer one
    shape(1); g.globalAlpha = .5; g.fillStyle = '#2a0412'; g.fill(); g.globalAlpha = .26 + .1 * k; g.fillStyle = WARN; g.fill(); g.globalAlpha = .26 + .2 * k; shape(k); g.fill();
    g.save(); shape(1); g.clip(); const lane = m.shape === 'lane', R = lane ? Math.hypot(m.x2 - m.x1, m.y2 - m.y1) / 2 + m.w : m.r; g.translate(lane ? (m.x1 + m.x2) / 2 : m.x, lane ? (m.y1 + m.y2) / 2 : m.y); g.rotate(-Math.PI / 4); g.globalAlpha = .3 + .15 * k; g.fillStyle = WARN; for (let x = -R + t * 22 % 22; x < R; x += 22) g.fillRect(x, -R, 8, R * 2); g.restore(); g.globalAlpha = 1;
    shape(k); g.strokeStyle = '#ffffff'; g.lineWidth = 1.2; g.globalAlpha = .8; g.stroke(); g.globalAlpha = 1; shape(1); g.strokeStyle = rgba(DARK, .8); g.lineWidth = 6; g.stroke(); g.strokeStyle = k > .8 && Math.floor(t * 16) % 2 ? '#ffffff' : WARN; g.lineWidth = 3; g.stroke();
    g.setLineDash([10, 22]); g.lineDashOffset = -t * 40; g.strokeStyle = '#ffffff'; g.lineWidth = 1.4; g.stroke(); g.restore();
  }
  function ring(g, x, y, r, color, k) { if (r <= 0 || k <= 0) return; g.save(); const a = g.globalAlpha * Math.min(1, k * 1.5); g.globalAlpha = a * .5; g.strokeStyle = DARK; g.lineWidth = 2 + 5 * k; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.globalAlpha = a; g.strokeStyle = color; g.lineWidth = .8 + 3 * k; g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = .5 + 1.2 * k; g.beginPath(); g.arc(x, y, Math.max(0, r - 1.2 * k), 0, TAU); g.stroke(); g.restore(); }
  const jet = f => memo('j' + f, () => { const [c, g] = frame(24, 80, 2), r = rng(50 + f), cone = (w, l, a) => { const q = g.createLinearGradient(0, 2, 0, l); for (const [p, col] of a) q.addColorStop(p, col); g.fillStyle = q; g.beginPath(); g.moveTo(12 - w, 2); g.bezierCurveTo(12 - w * 1.2, l * .3, 12 - w * .3, l * .7, 12, l); g.bezierCurveTo(12 + w * .3, l * .7, 12 + w * 1.2, l * .3, 12 + w, 2); g.fill(); };
    cone(7.5, 72 + r() * 6, [[0, 'rgba(255,190,120,.9)'], [.25, 'rgba(255,130,60,.55)'], [1, 'rgba(255,110,50,0)']]); cone(5, 52 + r() * 6, [[0, '#ffffff'], [.35, 'rgba(190,232,255,.95)'], [1, 'rgba(120,190,255,0)']]); g.fillStyle = '#ffffff'; for (let i = 0; i < 3; i++) { g.globalAlpha = .9 - i * .25; g.beginPath(); g.ellipse(12, 12 + i * 12 + f % 2, 2.6 - i * .6, 4.4 - i, 0, 0, TAU); g.fill(); } return c; });
  const flame = (g, x, y, size, t) => { const l = size * (1.8 + .12 * Math.sin(t * 70) + .06 * Math.sin(t * 113)), w = Math.max(5, size * .56); g.drawImage(jet(Math.floor(Math.abs(t) * 30) % 6), x - w / 2, y - l * .03, w, l); };

  // ================================================================== HUD: white type straight on the picture, a soft shade behind it, no boxes
  const ICON = { hull: '#ffffff', bomb: '#ffb14a', shield: '#7fd6f2', bolt: '#ffd37a', pixel: '#ff8fa8' };
  const pipImg = (kind, size, full) => memo('p' + kind + size + full, () => {
    const s = size + 8, [c, g] = frame(s, s, 3), q = size * .42; g.translate(s / 2, s / 2); g.lineJoin = 'round'; g.beginPath();
    if (kind === 'hull') { g.moveTo(0, -q * 1.05); g.lineTo(q * .72, 0); g.lineTo(0, q * 1.05); g.lineTo(-q * .72, 0); } else if (kind === 'bomb') g.arc(0, 0, q * .8, 0, TAU); else if (kind === 'shield') { g.moveTo(-q * .8, -q * .8); g.lineTo(q * .8, -q * .8); g.lineTo(q * .8, q * .15); g.lineTo(0, q); g.lineTo(-q * .8, q * .15); } else if (kind === 'bolt') { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } } else g.rect(-q * .75, -q * .75, q * 1.5, q * 1.5);
    g.closePath(); if (kind === 'bolt') { g.moveTo(q * .38, 0); g.arc(0, 0, q * .38, 0, TAU, true); } g.save(); g.shadowColor = 'rgba(4,10,14,.9)'; g.shadowBlur = 9; g.fillStyle = full ? ICON[kind] : 'rgba(10,16,22,.55)'; g.fill(); if (full) g.fill(); g.restore(); g.lineWidth = full ? .8 : 1.1; g.strokeStyle = full ? 'rgba(8,14,20,.7)' : 'rgba(255,255,255,.75)'; g.stroke(); return c; });
  const hud = {
    text(g, s, x, y, size, align = 'left', col = '#ffffff') { g.save(); g.font = `${size > 15 ? 400 : 500} ${size * 1.04}px ${DISP}`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round'; if ('letterSpacing' in g) g.letterSpacing = (size * (size > 15 ? .07 : .035)).toFixed(1) + 'px'; g.strokeStyle = 'rgba(6,12,16,.62)'; g.lineWidth = Math.max(2.4, size * .16); g.shadowColor = 'rgba(4,10,14,.85)'; g.shadowBlur = 8; g.strokeText(s, x, y); g.shadowBlur = 0; g.fillStyle = col; g.fillText(s, x, y); g.restore(); },
    bar(g, x, y, w, h, f, col) { h = Math.min(h, 5); const q = w * clamp(f); g.fillStyle = 'rgba(6,12,16,.6)'; g.fillRect(x - 1, y - 1, w + 2, h + 2); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x, y, w, h); g.fillStyle = col; g.fillRect(x, y, q, h); if (q > 1) { g.fillStyle = '#ffffff'; g.fillRect(x + q - 1.2, y - 1, 1.6, h + 2); } },
    pip(g, x, y, size, kind, full) { const s = size + 8; g.drawImage(pipImg(kind in ICON ? kind : 'pixel', size, !!full), x - s / 2, y - s / 2, s, s); },
    panel(g, x, y, w, h) { if (w < 90) { g.fillStyle = 'rgba(8,14,18,.55)'; g.beginPath(); g.roundRect(x, y, w, h, 3); g.fill(); return; } const q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, 'rgba(8,14,18,0)'); q.addColorStop(.2, 'rgba(8,14,18,.62)'); q.addColorStop(.8, 'rgba(8,14,18,.62)'); q.addColorStop(1, 'rgba(8,14,18,0)'); g.fillStyle = q; g.fillRect(x, y, w, h); }
  };

  // ================================================================== title: the whole valley, and a small figure looking at it
  const VALE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec2 uR; uniform vec2 uC;
float hs(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float ns(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*(3.-2.*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
float fb(vec2 p, int n){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { if (i >= n) break; s += a * ns(p); p = mat2(.8,.6,-.6,.8) * p * 2.04 + 7.; a *= .5; } return s; }
float rid(vec2 p, int n){ float a = .5, s = 0., w = 1.; for (int i = 0; i < 6; i++) { if (i >= n) break; float v = 1. - abs(ns(p) * 2. - 1.); v *= v * w; w = clamp(v * 1.6, 0., 1.); s += v * a; p = mat2(.8,.6,-.6,.8) * p * 2.07 + 3.; a *= .5; } return s; }
float river(float z){ return sin(z * .33) * 1.7 + sin(z * .13 + 1.) * 2.4 + uC.y; }
float H(vec2 p, int n){ float d = abs(p.x - river(p.y)), side = smoothstep(1.4, 9., d + max(0., p.y - 17.) * .55); float h = .10 + fb(p * .55, n) * .55 * smoothstep(.1, 2.4, d); h += rid(p * .125 + 2.3, n) * 5.2 * side * smoothstep(3., 15., p.y); return h - (1. - smoothstep(.10, .34, d)) * .26; }
const vec3 SUN = vec3(.40,.235,.885);
vec3 sky(vec3 d){ float u = max(d.y, 0.); vec3 c = mix(vec3(1.10,.80,.52), vec3(.42,.60,.68), smoothstep(0., .20, u)); c = mix(c, vec3(.10,.28,.42), smoothstep(.14, .62, u)); float s = max(dot(d, normalize(SUN)), 0.); c += vec3(1.3,.75,.32) * pow(s, 22.) * .55 + vec3(1.6,1.2,.8) * pow(s, 900.) * 3.;
  vec2 q = d.xz / (d.y + .10) * vec2(.55, 1.1); float cl = smoothstep(.46, .78, fb(q * .9 + 3., 6)) * smoothstep(.015, .16, d.y); c = mix(c, mix(vec3(.50,.52,.58), vec3(1.25,1.02,.80), pow(s, 3.) * .7 + .35), cl * .78); return c; }
void main(){
  vec2 q = (uv * uR - .5 * uR) / uR.y; vec3 ro = vec3(0., 2.35, -2.), rd = normalize(vec3(q.x, q.y + uC.x, 1.18)); vec3 L = normalize(SUN), c = sky(rd); float t = .6, lt = .6; bool hit = false;
  for (int i = 0; i < 130; i++) { vec3 p = ro + rd * t; float d = p.y - H(p.xz, 5); if (d < .0010 * t) { float a = lt, b = t; for (int j = 0; j < 7; j++) { float m = (a + b) * .5; vec3 e = ro + rd * m; if (e.y < H(e.xz, 5)) b = m; else a = m; } t = b; hit = true; break; } lt = t; t += max(.010 * t, d * .38); if (t > 62. || p.y > 7.5) break; }
  if (hit) { vec3 p = ro + rd * t; float e = .0022 * t + .004; vec3 n = normalize(vec3(H(p.xz - vec2(e,0), 6) - H(p.xz + vec2(e,0), 6), 2. * e, H(p.xz - vec2(0,e), 6) - H(p.xz + vec2(0,e), 6)));
    float sh = 1.; for (int i = 1; i < 16; i++) { vec3 s = p + L * (.09 * float(i) * float(i) * .34 + .05); sh = min(sh, clamp((s.y - H(s.xz, 3)) * 5. + 1., 0., 1.)); } float cs = smoothstep(.38, .60, fb(p.xz * .16 + 9., 3)); sh *= mix(.22, 1., cs);
    float dr = abs(p.x - river(p.z)), fo = smoothstep(.44, .58, fb(p.xz * .7 + 20., 4)) * smoothstep(.55, 1.2, dr) * smoothstep(.55, .8, n.y) * smoothstep(2.4, 1.3, p.y), tx = fb(p.xz * 9., 3);
    vec3 a = mix(vec3(.15,.23,.075), vec3(.36,.34,.12), smoothstep(.35, .68, fb(p.xz * 1.1, 4))) * (.75 + .5 * tx); a = mix(a, vec3(.030,.082,.062) * (.6 + .9 * ns(p.xz * 22.)), fo); a = mix(a, vec3(.27,.235,.215) * (.7 + .6 * tx), smoothstep(.84, .66, n.y)); a = mix(a, vec3(.88,.90,.96), smoothstep(2.25, 2.9, p.y + tx * .5) * smoothstep(.45, .68, n.y));
    float w = max(0., dot(n, L)); c = a * (vec3(3.3,2.35,1.35) * w * sh + vec3(.20,.36,.50) * (.55 + .45 * n.y)); c += a * vec3(1.6,1.2,.5) * pow(max(0., dot(rd, L)), 3.) * sh * .5 * (1. - fo);
    if (dr < .20) { vec3 r = reflect(rd, normalize(vec3((ns(p.xz * vec2(9., 26.)) - .5) * .10, 1., 0.))); r.y = abs(r.y); c = mix(c, sky(r) * .82, smoothstep(.20, .15, dr)); }
    float f = 1. - exp(-pow(t * .030, 1.45)); f = clamp(f + (1. - smoothstep(.1, 1.1, p.y)) * smoothstep(5., 17., t) * .34, 0., 1.); float s = pow(max(dot(rd, L), 0.), 4.); c = mix(c, mix(vec3(.46,.60,.66), vec3(1.16,.84,.54), s), f); }
  c *= .82; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); o = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1);
}`;
  let vale = null;
  function view_(w, h) { // painted once for each screen shape, then kept
    const tall = h > w, k = Math.min(1, 1150 / Math.max(w, h)), pw = Math.round(w * k), ph = Math.round(h * k); if (vale && vale.k === pw + 'x' + ph) return vale.c; const out = mkCanvas(pw, ph);
    const cv = mkCanvas(pw, ph), gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false }); if (!gl) return null; const p = gl.createProgram(), vs = `#version 300 es
out vec2 uv; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = p; gl_Position = vec4(p * 2. - 1., 0, 1); }`;
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, VALE]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) { console.error('era6 title: ' + gl.getShaderInfoLog(q)); return null; } gl.attachShader(p, q); } gl.linkProgram(p); gl.useProgram(p); gl.viewport(0, 0, pw, ph); gl.uniform2f(gl.getUniformLocation(p, 'uR'), pw, ph); gl.uniform2f(gl.getUniformLocation(p, 'uC'), tall ? -.36 : -.17, tall ? 0 : .3); gl.drawArrays(gl.TRIANGLES, 0, 3);
    out.getContext('2d').drawImage(cv, 0, 0); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); vale = { k: pw + 'x' + ph, c: out }; return out;
  }
  // the hero against the light: the real model as a dark shape with the sun along one edge, seen from behind
  const HS = 5, back = () => memo('back', () => {
    const w = 96, h = 100, r = GL3.render({ style, items: GL3.pose('mech', 0, 0, RIGS.mech ? RIG.pose({ model: 'mech', seed: 0, lean: 0, lx: 0, ly: -1, time: 0, acts: [] }, 0) : null, { flash: [.012, .022, .026, .93] }), view: [-w / 2, -h / 2, w, h], scale: HS, t: 0, theme: 3, eye: [0, 260] }); if (!r) return null; const c = mkCanvas(w * HS, h * HS), g = c.getContext('2d'); g.drawImage(r.canvas, 0, 0, r.w, r.h, 0, 0, c.width, c.height);
    clean(c); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(13,27,30,.74)'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; // against the light
    g.save(); g.scale(HS, HS); g.translate(w / 2, h / 2); g.lineJoin = 'round'; const plate = (p, col, lit) => { g.fillStyle = col; g.beginPath(); p.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](v[0], v[1])); g.closePath(); g.fill(); g.strokeStyle = '#081213'; g.lineWidth = .7; g.stroke(); if (lit) { g.strokeStyle = lit; g.lineWidth = .7; g.beginPath(); g.moveTo(p[0][0], p[0][1] + .6); g.lineTo(p[1][0], p[1][1] + .6); if (p[2][0] > p[1][0]) g.lineTo(p[2][0] - .5, p[2][1]); g.stroke(); } };
    plate([[-9, -15], [9, -15], [12, -4], [9.5, 10], [-9.5, 10], [-12, -4]], '#1b2f33', '#8c8468'); plate([[-6, 9], [6, 9], [7.5, 14], [-7.5, 14]], '#14252a');
    for (const s of [-1, 1]) { const m = p => s > 0 ? p : p.map(v => [-v[0], v[1]]).reverse(); plate(m([[2.6, -19], [9.6, -19], [11.4, -9], [10.6, 7], [8.4, 12], [4.6, 12], [2.4, 6]]), '#27424a', '#e8c990'); plate(m([[4, -13], [8.4, -13], [9, -5], [4, -5]]), '#1a2f35'); for (let i = 0; i < 3; i++) plate(m([[4, -2 + i * 2.6], [8.8 - i * .4, -2 + i * 2.6], [8.6 - i * .4, -.6 + i * 2.6], [4, -.6 + i * 2.6]]), '#12232a'); plate(m([[4.4, 11.4], [8.8, 11.4], [10.2, 18], [3.2, 18]]), '#101d21', '#6f7d74'); g.fillStyle = '#ff9a52'; g.beginPath(); g.ellipse(s * 6.7, 17.6, 2.6, .8, 0, 0, TAU); g.fill(); }
    plate([[-1.8, -11], [1.8, -11], [1.8, 5], [-1.8, 5]], '#33525a', '#b7a878'); g.restore();
    const e = mkCanvas(c.width, c.height), x = e.getContext('2d'); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ffe2ae'; x.fillRect(0, 0, e.width, e.height); x.globalCompositeOperation = 'destination-out'; x.drawImage(c, -HS * 1.2, HS * 1); g.drawImage(e, 0, 0); return { c, w, h }; });
  const crest = (L, x) => L.y0 + (L.y1 - L.y0) * smooth(0, 1, clamp(x / L.w)) + Math.sin(x / L.w * 7 + 1) * L.h * .010 + Math.sin(x / L.w * 17) * L.h * .004;
  function title(g, w, h, t) {
    if (!ok()) return ERAS[4].title(g, w, h, t); const land = view_(w, h), tall = h > w, L = { w, h, y0: tall ? h * .56 : h * .93, y1: tall ? h * .50 : h * .70 }; g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; if (land) { const p = 1.03 + .012 * Math.sin(t * .06); g.drawImage(land, w * (1 - p) * (.5 + .3 * Math.sin(t * .05)), h * (1 - p) * .5, w * p, h * p); } else { g.fillStyle = '#7f9ea0'; g.fillRect(0, 0, w, h); }
    // cloud shadow and valley mist on the move
    for (let i = 0; i < 6; i++) { const x = (((HX[i] * 1.6 + t * (.006 + .004 * HX[i + 9])) % 1.6) - .3) * w, y = h * (tall ? .33 : .52) + HX[i + 20] * h * .14, a = .10 + .10 * HX[i + 30]; glow(g, x, y, w * (.22 + .2 * HX[i + 40]), h * .035, i % 2 ? '#fff0d8' : '#cfe0e0', a); }
    // birds far out
    g.strokeStyle = 'rgba(28,44,48,.75)'; g.lineWidth = Math.max(1, h * .0016); g.lineCap = 'round'; const S = Math.min(w, h * 1.2); for (let i = 0; i < 9; i++) { const x = w * (tall ? .22 : .36) + (i % 3 * .022 + i * .012) * S + Math.sin(t * .3 + i) * 3 + ((t * 6) % (w * .3)), y = h * (tall ? .17 : .27) + (i * 5 % 7) * S * .007 - ((t * 1.4) % (h * .06)), u = S * .0065, f = Math.sin(t * 5 + i * 1.7) * u * .7; g.beginPath(); g.moveTo(x - u, y - f); g.quadraticCurveTo(x - u * .4, y - u * .3, x, y); g.quadraticCurveTo(x + u * .4, y - u * .3, x + u, y - f); g.stroke(); }
    const mx = w * (tall ? .60 : .70), mh = tall ? h * .15 : h * .30, k = mh / 74, my = crest(L, mx) - mh * .43, gust = x => Math.sin(x / S * 9 - t * 1.6) * .5 + Math.sin(x / S * 23 - t * 2.7) * .3 + .55;
    // the rise he stands on
    const rise = g.createLinearGradient(0, h * (tall ? .5 : .68), 0, h); rise.addColorStop(0, '#2c4a35'); rise.addColorStop(.18, '#17302a'); rise.addColorStop(1, '#0b1b1a');
    const hill = dy => { g.beginPath(); g.moveTo(0, h + 2); for (let i = 0; i <= 40; i++) g.lineTo(w * i / 40, crest(L, w * i / 40) + dy); g.lineTo(w, h + 2); g.closePath(); }; hill(0); g.fillStyle = rise; g.fill();
    // a long red pennant from the shoulder: the one bright thing in the picture
    const px = mx - 14 * k, py = my - 33 * k; g.strokeStyle = '#12201f'; g.lineWidth = 1.6 * k; g.beginPath(); g.moveTo(mx - 11 * k, my - 8 * k); g.lineTo(px, py - 14 * k); g.stroke();
    const ln = 58 * k, n = 44, wave = u => Math.sin(u * 5.2 - t * 5.4) * 5 * k * u + Math.sin(u * 11 - t * 8.3) * 1.6 * k * u, top = [], bot = []; for (let i = 0; i <= n; i++) { const u = i / n, x = px - ln * u, y = py - 13 * k + wave(u) + u * 7 * k, th = 9 * k * (1 - u * .55); top.push([x, y]); bot.unshift([x + (i === n ? 7 * k : 0) * 0, y + th]); } bot[0][1] -= 0; g.beginPath(); top.concat([[px - ln * .9, (top[n][1] + bot[0][1]) / 2]], bot).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fillStyle = '#d8361f'; g.fill();
    for (let i = 0; i < n; i++) { const u = i / n, sl = Math.cos(u * 5.2 - t * 5.4); g.fillStyle = sl > 0 ? `rgba(255,190,120,${.38 * sl})` : `rgba(60,0,10,${-.42 * sl})`; const a = top[i], b = top[i + 1], c = bot[n - i - 1], d = bot[n - i]; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.fill(); }
    const m = back(); if (m) g.drawImage(m.c, mx - m.w / 2 * k, my - m.h / 2 * k, m.w * k, m.h * k);
    // grass along the crest and down the slope, lit from behind
    const blades_ = (N, seed, y0, len, cols, lw) => { g.lineCap = 'round'; for (let c = 0; c < cols.length; c++) { g.strokeStyle = cols[c]; g.lineWidth = lw; g.beginPath(); for (let i = c; i < N; i += cols.length) { const a = HX[(i * 7 + seed) % 200], b = HX[(i * 13 + seed * 3) % 200], x = (i + a) / N * w, y = crest(L, x) + y0 + b * len * .5, l = len * (.5 + a * .8), be = gust(x) * l * (.45 + .3 * b); g.moveTo(x, y); g.quadraticCurveTo(x - be * .25, y - l * .6, x - be, y - l * .92); } g.stroke(); } };
    const N = Math.min(520, Math.round(w / 3.2)), gl = Math.max(9, S * .026); blades_(N, 3, gl * .25, gl, ['#c9b45e', '#6f8a44', '#3c5f3c', '#e8d48a'], Math.max(1, S * .0016)); blades_(N, 41, gl * 1.1, gl * 1.25, ['#34553a', '#213f33', '#557340'], Math.max(1.2, S * .002)); if (!tall) blades_(N, 77, gl * 3, gl * 1.7, ['#17332c', '#1f4034'], Math.max(1.5, S * .0026));
    // seeds on the wind, and shade under the words
    for (let i = 0; i < 26; i++) { const x = w - ((HX[i + 60] * w * 1.2 + t * (22 + 40 * HX[i + 90])) % (w * 1.2)) + w * .1, y = h * (.30 + .5 * HX[i + 120]) + Math.sin(t * (.6 + HX[i]) + i) * h * .02, s = S * (.0016 + .003 * HX[i + 30]); glow(g, x, y, s * 2, s * 2, '#fff3d0', .9); }
    const sh = tall ? g.createLinearGradient(0, h * .5, 0, h * .72) : g.createLinearGradient(0, h, w * .42, h * .42); if (tall) { sh.addColorStop(0, 'rgba(6,18,18,0)'); sh.addColorStop(1, 'rgba(6,18,18,.55)'); } else { sh.addColorStop(0, 'rgba(6,18,18,.72)'); sh.addColorStop(.55, 'rgba(6,18,18,.42)'); sh.addColorStop(1, 'rgba(6,18,18,0)'); } g.fillStyle = sh; g.fillRect(0, 0, w, h); g.restore();
  }

  // the hangar hangs over the same valley: painted the first time the hangar wears this skin
  if (typeof MutationObserver !== 'undefined') { const el = document.getElementById('menu'); if (el) { let done = ''; const hang = () => { const k = innerWidth > innerHeight ? 'wide' : 'tall'; if (el.hidden || el.dataset.skin !== '6' || done === k) return; done = k; setTimeout(() => { try { const c = view_(innerWidth, innerHeight); if (c) document.documentElement.style.setProperty('--vale', `url(${c.toDataURL('image/jpeg', .86)})`); } catch (e) { console.warn(e); } }, 60); }; new MutationObserver(hang).observe(el, { attributes: true, attributeFilter: ['data-skin', 'hidden'] }); addEventListener('resize', hang); } }

  ERAS[6] = {
    name: 'Open world', px: .5, smoothWorld: true, fonts: ['400 16px "Jost"', '500 16px "Jost"', '300 16px "Jost"'], fontUrl: 'https://fonts.googleapis.com/css2?family=Jost:wght@300;400;500;600&display=swap',
    sprite, live, liveWorld, worldShot, warmWorld: () => { GL3.warm(style); if (ok()) baker(true); }, world: i => ok() ? { base: worldShot(i), over: null, light: false } : ERAS[4].world(i),
    bullet, boom, spark, beam, bolt, telegraph, charge, danger, ring, flame, shield, weather, title, hud
  };
}
