// Era 5, "3D": the first great age of real-time 3D consoles. Chunky, saturated, glossy: painted-on panel textures, chrome that reflects a cartoon sky,
// coloured rim light, hard sun shadows, lens flare and a little bloom. Mech, enemies, bosses and ground are live WebGL; everything flat is pre-rendered "3D".
{
  const DISP = '"Exo 2", "Arial Black", system-ui, sans-serif';
  const memo = new Map(), once = (k, f) => { let v = memo.get(k); if (v === undefined) memo.set(k, v = f()); return v; };
  const ctx2 = c => c.getContext('2d');

  // =====================================================================
  // SHADERS
  // =====================================================================
  const GLSL = `
#ifndef TEX
#define TEX 1.
#endif
float lum(vec3 c){ return dot(c, vec3(.3, .59, .11)); }
vec3 sat(vec3 c, float k){ return max(mix(vec3(lum(c)), c, k), 0.); }
// the environment every shiny thing reflects: blue sky, hot horizon, warm ground
vec3 envmap(vec3 r){ float e = dot(r, normalize(vec3(-.25, -.75, .5))) + (noise(r.xy * 3. + 7.) - .5) * .16; vec3 sk = mix(vec3(.78, .93, 1.05), vec3(.12, .36, .86), smoothstep(.12, .85, e)); vec3 gr = mix(vec3(.62, .4, .24), vec3(.16, .09, .14), smoothstep(0., -.6, e)); vec3 c = mix(gr, sk, smoothstep(.04, .14, e)); return c + vec3(1.1, 1.05, .9) * pow(max(0., dot(r, sunDir())), 18.); }
// voronoi: distance to nearest and second nearest point, and the nearest one's id
vec3 vor(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 8., b = 8., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(hash(i + g), hash(i + g + 37.)) * .8 + .1; float d = length(g + o - f); if (d < a) { b = a; a = d; id = hash(i + g + 91.); } else if (d < b) b = d; } return vec3(a, b, id); }
// painted-on panel: x = distance to the groove in px, y = panel id
vec2 panel(vec2 q, vec2 size){ q.x += hash(vec2(floor(q.y / size.y), 3.)) * size.x; vec2 c = floor(q / size), f = q - c * size, d = min(f, size - f); return vec2(min(d.x, d.y), hash(c + 11.)); }

vec4 land(Surf s){ // the title landscape and its sea
  vec3 n = s.n, L = sunDir(); float far = smoothstep(120., -720., s.p.z); vec3 c;
  if (s.mat == 18) { vec2 q = vec2(s.m.x, s.m.z) / 34.; float a = noise(q + vec2(uT * .5, uT * .3)), b = noise(q * 2.3 - uT * .7); n = normalize(vec3((a - .5) * .9, -1., (b - .5) * .9)); c = mix(vec3(.02, .22, .55), vec3(.06, .62, .78), a * b * 1.6); float f = pow(1. - abs(dot(n, s.v)), 3.); c = mix(c, vec3(.62, .84, 1.), f * .7); c += vec3(1.4, 1.25, .8) * step(.82, noise(q * 5. + uT * 2.)) * step(.62, a) * .8; }
  else { float t = noise(s.m.xz / 9.), u = fbm(s.m.xz / 70.); c = s.base * (.82 + .3 * t + .25 * (u - .5)); vec2 pa = panel(s.m.xz + u * 30., vec2(90, 64)); if (s.base.g > s.base.r * 1.15) c *= .9 + .22 * pa.y; float d = max(dot(n, L), 0.); c *= vec3(.4, .48, .72) + vec3(1., .92, .72) * d * mix(.55, 1., s.shadow); }
  c = mix(c, vec3(.56, .76, .98), far * far * .8);
  return vec4(c, 1);
}

// Dead Orbit's planet (world3 gives its dome seed .3 and edge .8): lit as a true sphere, solid, with a day and a night side
vec4 planet(Surf s){
  float r = min(length(s.m.xy) / 330., 1.); vec3 u = vec3(s.n.xy / max(length(s.n.xy), 1e-4) * r, sqrt(1. - r * r)), L = normalize(vec3(-.3, -.72, .42)); vec2 q = s.m.xy / 120.;
  float land_ = smoothstep(.49, .53, fbm(q + 3.1) + (noise(q * 5.) - .5) * .14), cl = smoothstep(.52, .72, fbm(vec2(q.x * .8, q.y * 2.3) + fbm(q * 1.7 + 8.) * 1.6));
  vec3 c = mix(mix(vec3(.02, .24, .7), vec3(.05, .52, .86), noise(q * 3.)), mix(vec3(.12, .5, .22), vec3(.7, .5, .26), smoothstep(.4, .7, noise(q * 2.2 + 5.))), land_);
  c = mix(c, vec3(.94, .96, 1.), cl * .85);
  float d = dot(u, L), day = smoothstep(-.12, .3, d);
  vec3 night = vec3(.035, .03, .12) + vec3(1., .66, .2) * land_ * (1. - cl) * step(.72, noise(s.m.xy / 3.5)) * .7;
  c = mix(night, c * (.34 + .66 * clamp(d * 1.2, 0., 1.)), day);
  c += vec3(1., .4, .16) * exp(-d * d * 40.) * .2;
  c += vec3(.2, .62, 1.) * pow(1. - clamp(u.z, 0., 1.), 2.2) * (.2 + .8 * day);
  return vec4(c * .82, 1);
}

vec4 shade(Surf s, float g){
  if (s.mat >= 17) return land(s);
  if (s.world && uTheme == 7 && s.mat == 0 && abs(s.seed - .3) < .002 && abs(s.edge - .8) < .02 && length(s.m.xy) < 332.) return planet(s);
  int m = s.mat; vec3 n = s.n, L = sunDir(), v = s.v;
  vec3 base = sat(s.base, 1.22); vec2 q = s.m.xy + s.seed * 97.; float gloss = .5, mirror = .10, line = 0.;
  bool top = n.z > .8; q *= TEX;
  if ((m == 0 || m == 1)) { // painted armour: panels, grooves, rivets, a few decals
    vec2 sz = vec2(27. + 17. * fract(s.seed * 5.3), 21. + 11. * fract(s.seed * 11.7)); vec2 pa = panel(q, sz); float aa = max(fwidth(q.x), .35);
    line = (1. - smoothstep(.4, .4 + aa, pa.x)) * (.45 + .4 * step(.45, fract(s.seed * 3.7))); base *= .93 + .13 * pa.y;
    float lip = smoothstep(.5, 1., pa.x) * (1. - smoothstep(1.4, 2., pa.x)); base += lip * .06;
    vec2 rv = abs(mod(q + vec2(hash(vec2(floor(q.y / sz.y), 3.)) * sz.x, 0.), sz) - 3.4); float riv = (1. - smoothstep(.7, 1.15, length(rv))) * step(.55, pa.y); base = mix(base, base * .5, riv); base += .3 * (1. - smoothstep(.2, .6, length(rv + .45))) * step(.55, pa.y);
    if (s.world) line *= .2;
    if (!s.world && pa.y > .89 && top && s.edge > .5) { float st = step(.5, fract((q.x + q.y) / 6.)); base = mix(base, mix(vec3(.08, .07, .12), vec3(1., .76, .06), st), .9 * step(2.2, pa.x)); }
    base *= .93 + .14 * fbm(q / 9.);
    n = normalize(n + vec3(dFdx(line), dFdy(line), 0) * .7);
  } else if (m == 2) { // accent: candy gloss
    base = sat(base, 1.15) * (.94 + .12 * noise(q / 5.)); gloss = .9; mirror = .2;
    vec2 pa = panel(q, vec2(11, 30)); line = (1. - smoothstep(.3, .8, pa.x)) * .6;
  } else if (m == 3) { // gunmetal: brushed and ribbed
    float rib = abs(fract(q.y / 4.) - .5) * 2.; base *= .8 + .35 * noise(vec2(q.x * .9, q.y * .12)) + .2 * smoothstep(.5, .9, rib); gloss = .65; mirror = .22;
  } else if (m == 4) { // light metal: environment mapped chrome
    gloss = 1.; mirror = .72;
    vec2 pa = panel(q, vec2(23, 23)); line = (1. - smoothstep(.3, .8, pa.x)) * .7;
  }
  float d = clamp(dot(n, L) * .8 + .2, 0., 1.), sh = mix(.34, 1., s.shadow);
  vec3 amb = mix(vec3(.36, .24, .34), vec3(.46, .60, .92), clamp(dot(n, vec3(-.2, -.6, .77)) * .6 + .45, 0., 1.));
  vec3 c = base * (amb * .62 + vec3(1.08, .98, .82) * d * d * .82 * sh + .06);
  // soft gradient and a painted gloss streak across every plate, so flat tops still read as curved
  c *= 1.06 - .16 * clamp((s.m.y + s.m.x * .5) / 90. + .4, 0., 1.) + .1;
  if (top) { float st = fract((q.x * .8 + q.y) / 43.); c += (base * .5 + .06) * smoothstep(.0, .1, st) * smoothstep(.3, .16, st) * gloss * .45; }
  vec3 r = reflect(-v, normalize(n + vec3((s.m.xy) / 420. * vec2(1, 1), 0) * step(.5, mirror)));
  vec3 env = envmap(r);
  c = mix(c, env * (base * 1.1 + .14) * sh, mirror * (m == 4 ? 1. : .55));
  float rl = max(dot(reflect(-L, n), v), 0.);
  c += vec3(1.25, 1.18, 1.) * (pow(rl, 36.) * gloss * 1.25 + pow(rl, 8.) * .12) * sh;
  // bevels: bright toward the sun, inked at the walls
  float bev = step(.6, s.edge) * step(s.edge, .995) * step(.15, n.z) * step(n.z, .97);
  c += (base * .6 + .14) * bev * max(0., dot(n.xy, -normalize(uSunXY))) * 1.5;
  if (n.z < .55) c *= .58 + .42 * smoothstep(0., .5, s.edge);
  c *= 1. - .48 * line;
  c = min(c, .86 + (c - .86) * .4); // white armour keeps its shape instead of burning out
  if (m == 5 || s.glow > .5) { float pulse = .5 + .5 * sin(uT * 5. + s.seed * 17.); c = sat(base, 1.3) * (1.02 + .22 * pulse) + vec3(.75) * smoothstep(.65, 1., s.edge) * (.7 + .3 * pulse) + base * .2; }
  if (!s.world) { // coloured rim light from below right, a cool sheen from above
    float f = pow(1. - clamp(n.z, 0., 1.), 1.6); vec2 nx = n.xy / max(length(n.xy), .001);
    c += vec3(.12, .85, 1.15) * f * pow(max(0., dot(nx, vec2(.8, .6))), 1.5) * .85;
    c += vec3(1., .3, .62) * f * pow(max(0., dot(nx, vec2(-1., .15))), 2.) * .35;
  }
  c += base * lamps(s.p, n) * .85 + lamps(s.p, n) * .08;
  if (g > .01) { float k = clamp(g, 0., 1.); float fl = .65 + .35 * sin(uT * 28. - length(s.m.xy) * .12); c = mix(c, mix(vec3(1.08, .26, .04), vec3(1.2, .84, .2), smoothstep(.3, 1., s.edge) * fl), k * .62 * (.75 + .25 * fl)); c += vec3(.7, .42, .15) * k * k * pow(1. - clamp(n.z, 0., 1.), 1.) * fl; c = min(c, vec3(1.16, 1.02, .9)); }
  if (s.world) { // scenery stays behind the fight, but keeps its colours
    if (uTheme == 6 && lum(base) > .62) { float w_ = clamp(dot(n, L) * .7 + .4, 0., 1.) * mix(.6, 1., s.shadow); c = mix(vec3(.54, .68, .98), vec3(.99, .98, .96), w_); }
    c = mix(vec3(lum(c)), c, .95) * .93; c = mix(c, uTheme == 6 ? vec3(.5, .72, 1.) : mix(uRamp[1], uRamp[3], .5), .08);
  }
  return vec4(c, 1);
}

// ---------------- the ground ----------------
vec4 terrain(Surf s){
  vec2 w = s.m.xy; float h = s.h, lv = level(), t = uT; vec3 n = s.n, L = sunDir(), v = s.v;
  n = normalize(vec3(n.xy * 1.35, n.z));
  float fine = noise(w / 3.2), mid = fbm(w / 26.), big = fbm(w / 150. + 3.), sh = mix(.36, 1., s.shadow);
  vec3 c = vec3(.5), emit = vec3(0); float shine = 0., spow = 24.; bool lit = true;
  float k = clamp((h + 285.) / 100., 0., 1.);
  if (uKind != 2 && h < lv) { // ---- water: the sea, the canyon torrent and the forest river, all holiday-brochure blue
    float depth = lv - h; vec2 a = w / 40. + vec2(t * .2, t * .6), b = w / 17. - vec2(t * .75, -t * .25);
    float e = .35, na = noise(a), nb = noise(b);
    vec2 sl = vec2(noise(a + vec2(e, 0)) - na, noise(a + vec2(0, e)) - na) * 1.7 + vec2(noise(b + vec2(e, 0)) - nb, noise(b + vec2(0, e)) - nb) * .85;
    n = normalize(vec3(-sl, 1.));
    bool river = uTheme != 1;
    c = river ? mix(vec3(.2, .88, .9), vec3(.0, .46, .86), smoothstep(2., 24., depth)) : mix(vec3(.04, .7, .86), vec3(.015, .27, .7), smoothstep(2., 40., depth));
    c *= .86 + .26 * clamp(dot(n, L), 0., 1.) * sh + .1 * (na - .5);
    c = mix(c, vec3(.5, .8, 1.), clamp(max(0., -sl.y) * .5 - .04, 0., .45));
    float wave = smoothstep(.66, .8, noise(vec2(w.x / 26., w.y / 9. + t * (river ? 3.2 : 1.)) + sl)); c += vec3(.3, .42, .45) * wave * (river ? .55 : .3);
    float caus = vor(w / 15. + vec2(t * .3, t * .5) + sl * .6).x; c += vec3(.3, .8, .7) * smoothstep(.64, .88, caus) * (1. - smoothstep(4., 30., depth)) * .3;
    float gl = step(.985, hash(floor(w / 3.) + floor(t * 7. + hash(floor(w / 3.)) * 9.) * 13.)) * smoothstep(.5, .72, na * nb * 1.7 + .1); c += vec3(.7, .66, .5) * gl * sh;
    float foam = 1. - smoothstep(0., 5. + 3. * sin(t * 1.6 + w.x / 22.), depth + (nb - .5) * 8.); c = mix(c, vec3(.9, .98, 1.), foam * .8 * (.65 + .35 * step(.35, noise(w / 4. + vec2(0, t * 2.)))));
    lit = false;
  } else if (uKind == 2 && h < lv) { // ---- lava rivers: white-gold in the flow, dark rafts of crust riding on it
    vec2 f = w / 46. + vec2(fbm(w / 80. + t * .06), fbm(w / 80. + 5. - t * .05)) * 1.8 + vec2(0, t * .2);
    float flow = fbm(f * 1.2), raft = smoothstep(.56, .66, noise(f * 2.6 + 4.));
    c = mix(vec3(.98, .26, .0), vec3(1.04, .56, .0), smoothstep(.3, .56, flow)); c = mix(c, vec3(1.08, .88, .18), smoothstep(.56, .72, flow));
    c = mix(c, vec3(.34, .06, .05), raft * .85); c *= .93 + .07 * sin(t * 2.4 + flow * 20.);
    c = mix(c, vec3(1.1, .8, .1), (1. - smoothstep(0., 5., lv - h)) * .8);
    lit = false;
  } else if (uKind == 2) { // basalt blocks, warm where the lava licks them
    vec3 vc = vor(w / 30.); float gap = 1. - smoothstep(.03, .11, vc.y - vc.x);
    c = mix(vec3(.3, .17, .25), vec3(.52, .3, .3), vc.z) * (.9 + .2 * fine); c = mix(c, vec3(.16, .07, .11), gap);
    float near = 1. - smoothstep(0., 16., h - lv); emit = vec3(.95, .3, .02) * near * (.55 + .45 * gap) + vec3(.34, .08, .0) * gap * smoothstep(.45, .7, big);
    shine = .25;
  } else if (uKind == 3) { // ---- cloud sea: brilliant blue air, fat white clouds in the sun
    vec2 q = w + vec2(t * 5., 0);
    vec3 air_ = mix(vec3(.08, .4, .92), vec3(.32, .68, 1.02), smoothstep(.3, .72, fbm(w / 230. + 4.)));
    air_ = mix(air_, vec3(.7, .88, 1.), smoothstep(.55, .8, fbm(vec2(q.x / 90., q.y / 46.) + 11.)) * .45);
    float puff = noise(q / 19.), dens = fbm(q / 120. + 2.) + (fbm(q / 38.) - .5) * .42 + (puff - .5) * .09 + clamp((h + 290.) / 260., -.1, .14);
    float body = smoothstep(.5, .56, dens), lift = clamp(dens - (fbm((q + vec2(14, 18)) / 120. + 2.) + (fbm((q + vec2(14, 18)) / 38.) - .5) * .42 + (noise((q + vec2(14, 18)) / 19.) - .5) * .09 + clamp((h + 290.) / 260., -.1, .14)), -.2, .2);
    vec3 cl = mix(vec3(.62, .74, 1.02), vec3(1.08, 1.05, 1.0), clamp(.62 - lift * 5. + (dens - .56) * 1.4, 0., 1.));
    air_ *= 1. - .16 * smoothstep(.45, .53, fbm((q - vec2(34, 46)) / 120. + 2.) + (fbm((q - vec2(34, 46)) / 38.) - .5) * .42) * (1. - body);
    c = mix(air_, cl, body);
    lit = false;
  } else if (uKind == 4) { // ---- space: nebula and three depths of stars
    vec2 q = vec2(s.p.x, s.p.y - uScroll * .45);
    float a = fbm(q / 170. + fbm(q / 90.) * 1.6), b = fbm(q / 120. + 31.);
    c = mix(vec3(.02, .025, .11), vec3(.06, .08, .3), smoothstep(.3, .75, a)); c = mix(c, vec3(.34, .14, .58), smoothstep(.5, .8, a) * .75); c = mix(c, vec3(.03, .34, .5), smoothstep(.52, .8, b) * .6);
    for (int i = 0; i < 3; i++) { float fi = float(i), z = 11. + fi * 9.; vec2 p = vec2(s.p.x, s.p.y - uScroll * (.25 + fi * .3)) + fi * 57.; vec2 id = floor(p / z), f = p - (id + .2 + .6 * vec2(hash(id + fi), hash(id + 7. + fi))) * z; float r = hash(id + 19. + fi); if (r > .86) { float tw = .65 + .35 * sin(t * (2. + r * 7.) + r * 60.); c += mix(vec3(.7, .85, 1.), vec3(1., .85, .7), hash(id + 3.)) * tw * (1. - smoothstep(0., .9 + fi * .45, length(f))) * (.45 + fi * .3); } }
    lit = false;
  } else if (uKind == 5) { // ---- the hive: golden wax comb, glossy berry jelly in the cells, bright drops
    float wax = smoothstep(-264., -242., h); vec3 vc = vor(w / 19. + vec2(fbm(w / 40.), fbm(w / 40. + 8.)) * .8);
    vec3 goo = mix(vec3(.4, .05, .34), vec3(.82, .16, .36), smoothstep(.3, .72, mid) * .8 + vc.z * .2); n = normalize(n + vec3((noise(w / 11. + t * .15) - .5) * .9, (noise(w / 11. + 5. - t * .12) - .5) * .9, 0) * (1. - wax));
    c = mix(goo, mix(vec3(.74, .36, .1), vec3(1., .68, .18), clamp((h + 250.) / 60. + vc.z * .3, 0., 1.)) * (.9 + .2 * fine), wax);
    float vein = 1. - smoothstep(.0, .03, abs(fbm(w / 85. + 2.) - .5)); emit = uAcc * vein * (1. - wax) * (.16 + .3 * pow(.5 + .5 * sin(t * 2.4 - (w.y + w.x) / 55.), 3.));
    if (vc.z > .84) emit += vec3(1., .62, .12) * (1. - smoothstep(.1, .4, vc.x)) * (1. - wax) * .6 * (.75 + .25 * sin(t * 3. + vc.z * 40.));
    shine = .7 - .4 * wax; spow = 30.;
  } else if (uKind == 6) { // ---- render core: machined blocks, circuit traces, data running down the lines
    c = mix(uRamp[1], uRamp[2], clamp((h + 272.) / 20., 0., 1.)) * 1.12;
    vec2 pa = panel(w, vec2(34, 34)); c *= .82 + .36 * pa.y; float gr = 1. - smoothstep(.8, 1.8, pa.x);
    vec2 tr = abs(fract(w / 68.) - .5) * 68.; float trace = 1. - smoothstep(.6, 1.6, min(tr.x, tr.y));
    float run = pow(fract((w.y + floor(w.x / 68.) * 173.) / 240. + t * .7), 6.) + pow(fract(w.x / 310. - t * .5), 8.) * step(tr.y, tr.x);
    c = mix(c, uRamp[3], gr * .7); emit = mix(vec3(.1, .6, 1.), uAcc, step(.5, fract(w.x / 136.))) * trace * (.12 + .5 * run);
    if (s.n.z < .93) { c = uRamp[0] * 1.2; emit = uRamp[4] * .24; }
    if (pa.y > .88) emit += uAcc * .12 * step(5., pa.x) * (.6 + .4 * sin(t * 4. + pa.y * 90.));
    shine = .55; spow = 40.;
  } else { // ---- solid ground
    c = ramp(.12 + k * .7 + (mid - .5) * .35);
    vec2 bump = vec2(noise(w / 7.) - noise((w + vec2(2.5, 0)) / 7.), noise(w / 7.) - noise((w + vec2(0, 2.5)) / 7.));
    if (uKind == 1) { // harbour quays: pale concrete slabs, weed and wet rock at the tide line
      vec2 pa = panel(w, vec2(46, 34)); c = vec3(.66, .63, .6) * (.86 + .24 * pa.y + .1 * fine); c *= 1. - .3 * (1. - smoothstep(1., 2.2, pa.x));
      float tide = 1. - smoothstep(0., 13., h - lv); c = mix(c, vec3(.1, .36, .28) * (.8 + .5 * fine), tide); shine = tide * .6;
      if (pa.y > .9 && pa.x > 5.) c = mix(c, vec3(.98, .74, .08), step(.5, fract((w.x + w.y) / 9.)) * .8);
    } else if (uTheme == 0) { // scrapyard: warm packed earth, tyre ruts, riveted sheets, oil pools full of sky
      c = mix(vec3(.6, .34, .18), vec3(.86, .6, .3), smoothstep(.3, .68, big + (mid - .5) * .7)) * (.9 + .2 * fine); vec3 vc = vor(w / 8.); c += .14 * smoothstep(.34, .12, vc.x) * step(.76, vc.z);
      for (int i = 0; i < 2; i++) { float fi = float(i); float tx = w.x - (i == 0 ? 170. + 90. * sin(w.y / 260.) : 320. - 75. * sin(w.y / 190. + 2.)); float d = abs(abs(tx) - 17.), rut = 1. - smoothstep(6., 9., d), tread = step(.45, fract((w.y + abs(tx) * .9) / 9.));
        c = mix(c, vec3(.32, .17, .12) * (.9 + .5 * tread), rut * .85); c += vec3(.2, .13, .05) * (1. - smoothstep(0., 3., abs(d - 10.))); }
      vec2 rq = mat2(.94, .34, -.34, .94) * w; vec2 pa = panel(rq, vec2(66, 50)); if (pa.y > .72 && pa.x > 4.) { c = (pa.y > .86 ? vec3(.8, .32, .14) : vec3(.42, .52, .66)) * (.82 + .3 * fbm(rq / 9.)); c *= 1. + .3 * (1. - smoothstep(4.5, 6.5, pa.x)); vec2 rv = abs(mod(rq + vec2(hash(vec2(floor(rq.y / 50.), 3.)) * 66., 0.), vec2(66, 50)) - 9.); c *= 1. - .5 * (1. - smoothstep(1.4, 2.2, length(rv))); shine = .5; bump *= .3; }
      else c *= 1. - .25 * (1. - smoothstep(4., 9., pa.x)) * step(.72, pa.y);
      float o_ = fbm(w / 62. + 19.), oil = smoothstep(.625, .645, o_); c = mix(c, c * .5, smoothstep(.585, .625, o_) * (1. - oil));
      if (oil > 0.) { float rip = noise(w / 14. + vec2(t * .25, 0)); vec3 pool = mix(vec3(.06, .13, .32), vec3(.28, .56, .86), smoothstep(.42, .72, noise(vec2(w.x + w.y * .6, w.y - w.x) / vec2(46., 24.) + rip * .7))); pool += (vec3(.5) + .5 * cos(vec3(0, 2, 4) + o_ * 60.)) * .2 * (1. - smoothstep(.65, .69, o_)); c = mix(c, pool, oil); bump *= 1. - oil; shine = max(shine, oil * .9); spow = 60.; }
    } else if (uTheme == 2) { // canyon: hard orange strata, rippled sand on the floor
      float band = floor((h + (noise(w / 40.) - .5) * 9.) / 7.); float hb = hash(vec2(band, 5.)); c = mix(vec3(.7, .22, .13), vec3(.92, .52, .2), clamp(hb * .8 + k * .3, 0., 1.)); c *= .9 + .2 * fine;
      float cliff = smoothstep(.12, .45, length(s.n.xy)); c *= 1. - .3 * cliff * step(.6, fract(h / 7.));
      float rip = sin((w.y + noise(w / 60.) * 60. + w.x * .35) / 5.); c = mix(c, vec3(.96, .64, .3) * (.9 + .09 * rip + .1 * fine), (1. - smoothstep(-256., -240., h)) * (1. - cliff) * .8);
      c = mix(c, vec3(.56, .22, .16), (1. - smoothstep(1., 7., h - lv)) * .8);
      vec3 vc = vor(w / 21.); if (vc.z > .86) c = mix(c, vec3(.62, .2, .16) * (1. + .6 * (.3 - vc.x)), smoothstep(.3, .24, vc.x));
    } else if (uTheme == 3) { // glass forest: sunny tufted grass, sandy banks and paths, glassy crystals
      vec3 vc = vor(w / 11.); c = mix(vec3(.05, .42, .24), vec3(.46, .76, .14), clamp((mid - .5) * 1.7 + big * 1.3 - .2 + vc.z * .25, 0., 1.)); c *= 1.12 - .4 * vc.x + .14 * noise(w * vec2(.6, .25));
      float path = 1. - smoothstep(.02, .045, abs(fbm(w / 210. + 4.) - .5)); c = mix(c, vec3(.86, .68, .36) * (.88 + .24 * fine), path * .75);
      c = mix(c, vec3(.95, .82, .48) * (.9 + .2 * fine), 1. - smoothstep(2., 9., h - lv));
      vec3 gc = vor(w / 33. + 7.); if (gc.z > .9) { float m = smoothstep(.22, .17, gc.x); c = mix(c, vec3(.5, .96, 1.), m * .75); shine = m * 1.2; }
      if (hash(floor(w / 4.)) > .984) c = mix(c, uAcc, .65 * (1. - path));
    } else if (uTheme == 4) { // frozen relay: white snow banks, clear turquoise ice, a crisp line between them
      float edge = h + (noise(w / 9.) - .5) * 6., ice = 1. - smoothstep(-247., -243., edge);
      vec3 snow = mix(vec3(.84, .9, 1.02), vec3(.99, .99, 1.), smoothstep(.35, .65, mid)) * (.96 + .06 * fine); if (hash(floor(w / 2.5) + floor(t * 3.)) > .996) snow += .3;
      vec3 vc = vor(w / 40. + mid * .7); float crack = 1. - smoothstep(.0, .035, vc.y - vc.x);
      vec3 ic = mix(vec3(.02, .5, .72), vec3(.14, .76, .84), smoothstep(.3, .75, big + vc.z * .25)); ic += vec3(.16, .24, .26) * crack; ic += vec3(.04, .06, .07) * smoothstep(.62, .8, noise(vec2(w.x + w.y, w.x - w.y) / vec2(90, 14)));
      ic *= 1. - .35 * (1. - smoothstep(0., 9., -243. - edge)); // shade under the bank
      snow += vec3(.1) * (1. - smoothstep(0., 7., edge + 243.));
      c = mix(snow * .93, ic, ice); shine = mix(.15, .7, ice); spow = 50.; bump *= 1. - ice * .85;
    } else c *= .86 + .3 * fine;
    n = normalize(n + vec3(bump * 1.1, 0));
  }
  if (lit) {
    float d = clamp(dot(n, L), 0., 1.);
    vec3 amb = mix(vec3(.4, .36, .62), vec3(.54, .58, .76), clamp(n.z, 0., 1.)); if (uKind == 0 && uTheme == 4) amb = mix(amb, vec3(.68, .76, .9), .7);
    c *= amb + vec3(.82, .72, .52) * d * (uKind == 0 && uTheme == 4 ? .5 : .72) * sh;
    c += vec3(1., .95, .82) * pow(max(dot(reflect(-L, n), v), 0.), spow) * shine * sh;
  }
  c += emit;
  c += c * lamps(s.p, n) * .9 + lamps(s.p, n) * .06;
  // a breath of coloured air at the far top of the screen; the lane down the middle is kept a shade calmer for the fight
  vec3 air = uKind == 4 || uKind == 6 ? uRamp[2] : uKind == 2 ? vec3(.7, .22, .1) : uKind == 5 ? vec3(.7, .3, .3) : uTheme == 0 || uTheme == 2 ? vec3(1., .72, .46) : vec3(.55, .8, 1.);
  c = mix(c, air, (1. - smoothstep(-40., 420., s.p.y)) * (uKind == 3 || uKind == 2 ? .08 : .17));
  c = sat(c, 1.08);
  float lane = 1. - smoothstep(90., 220., abs(s.p.x - 240.));
  c *= 1. - (uKind == 3 || uTheme == 4 ? .15 : .18) * lane; c = mix(c, vec3(lum(c)), (uKind == 3 ? .03 : .09) * lane);
  if (uKind == 3) c = mix(c, vec3(.16, .46, .82), .14 * lane); else if (uTheme == 4) c = mix(c, vec3(.16, .52, .68), .16 * lane); else if (uTheme == 3) c = mix(c, vec3(.1, .34, .24), .14 * lane);
  if (uKind == 5) c = mix(c, vec3(.5, .2, .2), .16 * lane); else if (uKind == 0 && uTheme == 0) c = mix(c, vec3(.42, .24, .16), .22 * lane);
  float top = uKind == 3 ? .9 : .8; c = min(c, top + (c - top) * .35); // never as hot as a bullet
  return vec4(c, 1);
}
vec4 outline(Surf s){ return vec4(.05, .03, .12, 1); }`;

  // bloom, punchy colour, and a dark ink edge round anything that is not the ground
  const POST = ink => `vec4 post(vec2 uv, vec4 c){ vec2 u = uv;
    ${ink ? `if (uOpaque < .5 && c.a < .99) { float a = 0.; for (int i = 0; i < 8; i++) { float q = float(i) * .785398; a = max(a, col(min(u + vec2(cos(q), sin(q)) * uPx * 1.7, uMax - uPx * .6)).a); } float k = a * (1. - c.a) * .88; c += vec4(vec3(.05, .025, .13) * k, k); }` : ''}
    vec3 rgb = c.a > .001 ? c.rgb / c.a : vec3(0); float l = dot(rgb, vec3(.3, .59, .11)); rgb = mix(vec3(l), rgb, 1.1); rgb = mix(rgb, rgb * rgb * (3. - 2. * rgb), .14 * step(max(rgb.r, max(rgb.g, rgb.b)), 1.)); c.rgb = rgb * c.a;
    vec3 b = bloom(min(u, uMax - uPx * 3.)).rgb * .55; float ba = min(1., max(b.r, max(b.g, b.b))); c.rgb += b; c.a = max(c.a, ba * .7);
    return vec4(min(c.rgb, 1.), min(c.a, 1.)); }`;
  const style = { name: 'era5', glsl: GLSL, post: POST(true), bloom: true, bloomFrom: .97, selfShadow: true, sun: [.46, .54], D: 860, margin: 34 };
  const titleStyle = { ...style, name: 'era5title', glsl: '#define TEX 2.2\n' + GLSL, post: POST(false), bloomFrom: 1.02 };

  // =====================================================================
  // SPRITES: the same models, photographed by the 3D renderer
  // =====================================================================
  const spin = n => a => [n, a * TAU, 0];
  const SNAP = {
    bolt: { frames: 24, fps: 24, tilt: spin(.45) }, bigbolt: { frames: 24, fps: 20, tilt: spin(.45) }, pixel: { frames: 24, fps: 18, tilt: a => [.5 * Math.sin(a * TAU), a * TAU, 0] },
    repair: { frames: 24, fps: 18, tilt: spin(.3) }, capsule: { frames: 16, fps: 10, tilt: a => [.34 * Math.sin(a * TAU), .34 * Math.cos(a * TAU), 0] },
    shot_saw: { frames: 8, fps: 30, tilt: a => [.55, 0, a * TAU / 9] }, shot_ball: { frames: 8, fps: 20, tilt: a => [.5, 0, a * TAU / 8] },
    shot_missile: { frames: 12, fps: 24, tilt: a => [.15, .8 * Math.sin(a * TAU), 0] }, shot_shieldmis: { frames: 12, fps: 20, tilt: a => [.15, .8 * Math.sin(a * TAU), 0] },
    shot_fist: { frames: 12, fps: 18, tilt: a => [.3, .55 * Math.sin(a * TAU), 0] }, shot_mortar: { frames: 16, fps: 22, tilt: a => [a * TAU, .3, 0] }
  };
  const sprite = n => once('s' + n, () => {
    if (!GL3.ok()) return ERAS[4].sprite(n);
    const M = MODELS[n]; let o = SNAP[n];
    if (!o) o = n.startsWith('shot_') ? { frames: 6, fps: 18, tilt: a => [.25, .45 * Math.sin(a * TAU), 0], glow: a => .12 * (1 + Math.sin(a * TAU)) }
      : n.startsWith('ico_') ? { tilt: () => [.34, .3, 0], pad: 10 } : { tilt: () => [.34, M.boss ? .06 : .12, 0], pad: M.boss ? 26 : 12 };
    return GL3.snap(style, n, { res: M.boss ? 2 : 2.5, ...o });
  });

  // =====================================================================
  // ENEMY BULLETS: glossy lit balls and gems. White core, saturated ring, dark edge.
  // =====================================================================
  const INK = '#12062a';
  const oval = (g, x, y, rx, ry, fill) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fillStyle = fill; g.fill(); };
  const radial = (g, x0, y0, r0, x1, y1, r1, stops) => { const f = g.createRadialGradient(x0, y0, r0, x1, y1, r1); stops.forEach(([k, c]) => f.addColorStop(k, c)); return f; };
  const ball = (g, x, y, r, col) => { // a lit sphere with a bounce light and a specular dot
    oval(g, x, y, r, r, radial(g, x - r * .3, y - r * .35, r * .05, x, y, r, [[0, mixHex(col, '#ffffff', .55)], [.45, col], [.86, col], [1, mixHex(col, '#220633', .42)]]));
  };
  const poly = (g, p, fill) => { g.beginPath(); for (let i = 0; i < p.length; i++) g[i ? 'lineTo' : 'moveTo'](p[i][0], p[i][1]); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } };
  function gem(g, pts, col, out, core) { // a faceted stone: dark setting, lit facets, hot middle
    g.lineJoin = 'round'; poly(g, pts); g.strokeStyle = INK; g.lineWidth = out * 2; g.stroke(); g.fillStyle = col; g.fill();
    const mid = [-.4, -.6];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, l = Math.hypot(mx, my) || 1, k = (mx * mid[0] + my * mid[1]) / l;
      poly(g, [[0, 0], a, b], k > 0 ? mixHex(col, '#ffffff', k * .66) : mixHex(col, '#2a0840', -k * .45));
    }
    poly(g, pts.map(p => [p[0] * core, p[1] * core]), '#fffdf4');
  }
  const bullet = (type, color) => once('b' + type + color, () => {
    const r = BULLET_TYPES[type], R = r + 1.6, long = type === 'needle' || type === 'shard';
    const s = Math.ceil((type === 'needle' ? r * 2.7 : type === 'star' ? r * 1.6 : R) * 2 + 7), S = 4, n = type === 'ring' || type === 'star' ? 12 : 8, frames = [];
    for (let i = 0; i < n; i++) {
      const a = i / n, w = Math.sin(a * TAU), c = mkCanvas(s * S, s * S), g = ctx2(c); g.scale(S, S); g.translate(s / 2, s / 2);
      const halo = (rx, ry) => { g.save(); g.scale(1, ry / rx); oval(g, 0, 0, rx + 3.2, rx + 3.2, radial(g, 0, 0, rx * .6, 0, 0, rx + 3.2, [[0, rgba(color, .55)], [1, rgba(color, 0)]])); g.restore(); };
      if (type === 'orb' || type === 'big') {
        halo(R, R); oval(g, 0, 0, R + .9, R + .9, INK); ball(g, 0, 0, R - .1, color);
        const q = r * (type === 'big' ? .66 : .72) * (1 + .07 * w);
        oval(g, 0, 0, q, q, radial(g, -q * .2, -q * .25, 0, 0, 0, q, [[0, '#ffffff'], [.66, '#fffdf2'], [1, rgba(color, .15)]]));
        if (type === 'big') { // the big ones carry a pulsing inner shell and three turning glints
          g.lineWidth = 1.2; g.strokeStyle = color; g.beginPath(); g.arc(0, 0, r * (.4 + .05 * w), 0, TAU); g.stroke();
          oval(g, 0, 0, r * (.3 + .04 * w), r * (.3 + .04 * w), '#ffffff');
        }
        oval(g, -r * .5, -r * .55, r * .2, r * .15, '#ffffff'); g.strokeStyle = rgba('#ffffff', .65); g.lineWidth = .8; g.beginPath(); g.arc(0, 0, R - 1.1, .15 * Math.PI, .7 * Math.PI); g.stroke();
      } else if (type === 'ring') { // a torus, rolling
        halo(R, R); const th = r * .48, m = r - th * .45, sq = 1 - .16 * Math.abs(w), rot = a * Math.PI;
        g.save(); g.rotate(rot); g.lineCap = 'round';
        const line = (lw, col) => { g.beginPath(); g.ellipse(0, 0, m, m * sq, 0, 0, TAU); g.lineWidth = lw; g.strokeStyle = col; g.stroke(); };
        line(th + 3.4, INK); line(th + 1, mixHex(color, '#220633', .3)); line(th, color); line(th * .55, mixHex(color, '#ffffff', .55)); line(th * .24, '#fff');
        g.restore(); oval(g, 0, 0, r * .3, r * .3, '#fffdf4');
      } else if (type === 'star') { // a faceted star gem, turning
        halo(r * 1.1, r * 1.1); const pts = []; for (let k = 0; k < 10; k++) { const q = k / 10 * TAU + a * TAU / 5 - Math.PI / 2, d = k % 2 ? r * .72 : r * 1.5; pts.push([Math.cos(q) * d, Math.sin(q) * d]); }
        gem(g, pts, color, 1.4, .5); oval(g, 0, 0, r * .46, r * .46, '#ffffff');
      } else { // needle and shard: cut crystals, pointing up, rolling so the facets flash
        const hw = type === 'needle' ? r * .9 : r * .95, hh = type === 'needle' ? r * 2.6 : r * 1.55, o = w * hw * .45;
        halo(hw, hh * .9); g.lineJoin = 'round';
        const pts = type === 'needle' ? [[0, -hh], [hw, -hh * .35], [hw * .75, hh * .55], [0, hh], [-hw * .75, hh * .55], [-hw, -hh * .35]] : [[0, -hh], [hw * 1.15, -hh * .05], [0, hh], [-hw * 1.15, -hh * .05]];
        poly(g, pts); g.strokeStyle = INK; g.lineWidth = 2.8; g.stroke(); g.fillStyle = color; g.fill();
        const nn = pts.length, half = nn / 2;
        for (let k = 0; k < nn; k++) { const p = pts[k], q = pts[(k + 1) % nn], right = k < half; poly(g, [[o, -hh * .1], p, q], right ? mixHex(color, '#2a0840', .12 + .1 * (k % 2)) : mixHex(color, '#ffffff', .5 - .2 * (k % 2))); }
        const cw = hw * .5, ch = hh * .58; poly(g, [[0, -ch], [cw, -ch * .1], [0, ch], [-cw, -ch * .1]], '#fffef6');
      }
      frames.push(c);
    }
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
    const d = [44, 90, 190][size], n = [12, 16, 22][size], res = [3, 2.5, 1.7][size], fps = [34, 32, 24][size], M = GL3.M4, frames = [];
    const ball_ = sphereMesh(), ring_ = torusMesh(), chunk = chunkMesh(), r = rng(91 + size), R = d / 2;
    const puffs = Array.from({ length: [8, 13, 22][size] }, (_, i) => ({ a: r() * TAU, d: i < 3 ? r() * .12 : .16 + r() * .4, z: (r() - .3) * .5, s: (i < 3 ? .42 : .19 + r() * .17), h: r(), late: i < 3 ? 0 : r() * .14, rot: r() * 6 }));
    const bits = Array.from({ length: [4, 7, 12][size] }, () => ({ a: r() * TAU, v: .55 + r() * .4, s: .5 + r() * .8, w: 4 + r() * 8, z: r() - .5 }));
    for (let f = 0; f < n; f++) {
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
      frames.push(c);
    }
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
    g.fillStyle = `rgba(255,30,70,${.1 + .2 * k})`; g.fillRect(0, -h, len, h * 2);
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
  const flareArt = () => once('flare', () => {
    const c = mkCanvas(W, H), g = ctx2(c); g.globalCompositeOperation = 'lighter'; const sx = 34, sy = 52;
    oval(g, sx, sy, 190, 190, radial(g, sx, sy, 0, sx, sy, 190, [[0, 'rgba(255,244,214,.26)'], [.12, 'rgba(255,214,140,.11)'], [1, 'rgba(255,170,90,0)']]));
    for (const [a, l, w] of [[.62, 250, 2.6], [1.25, 150, 1.6], [.12, 180, 1.4]]) { g.save(); g.translate(sx, sy); g.rotate(a); const f = g.createLinearGradient(0, 0, l, 0); f.addColorStop(0, 'rgba(255,236,190,.26)'); f.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = f; poly(g, [[0, -w], [l, 0], [0, w]], f); g.restore(); }
    for (const [k, r, col] of [[.28, 13, '110,220,255'], [.46, 30, '130,255,170'], [.55, 7, '255,190,110'], [.78, 44, '170,130,255'], [1.02, 19, '255,120,170']]) { const x = sx + (240 - sx) * k, y = sy + (360 - sy) * k; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos(i * TAU / 6 + .4) * r, y + Math.sin(i * TAU / 6 + .4) * r); g.closePath(); g.fillStyle = `rgba(${col},.085)`; g.fill(); g.strokeStyle = `rgba(${col},.11)`; g.lineWidth = 1.2; g.stroke(); }
    return c;
  });
  const WX = [['#e8b070', 'ball', 24, 'dust'], ['#cfeeff', 'ball', 34, 'rain'], ['#f4a866', 'ball', 30, 'dust'], ['#8fe8a0', 'leaf', 24, 'leaf'], ['#ffffff', 'ball', 40, 'snow'], ['#ff9030', 'ball', 34, 'ember'], ['#ffffff', 'ball', 20, 'mote'], ['#bcd8ff', 'ball', 30, 'star'], ['#ffd060', 'ball', 28, 'mote'], ['#58e8ff', 'ball', 26, 'data']];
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
    // lens flare from the sun, up and to the left; dimmer indoors and underground
    g.globalAlpha = a * [.7, .9, .8, .6, .8, .25, 1, .85, .25, .3][i] * (.88 + .12 * Math.sin(t * .7));
    const op = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter'; g.drawImage(flareArt(), Math.sin(t * .23) * 6, Math.sin(t * .31) * 4, W, H); g.globalCompositeOperation = op;
    g.globalAlpha = a; g.imageSmoothingEnabled = sm;
  }

  // =====================================================================
  // HUD: bevelled glossy plates and chunky italic type
  // =====================================================================
  const slant = (g, x, y, w, h, s) => { g.beginPath(); g.moveTo(x + s, y); g.lineTo(x + w + s, y); g.lineTo(x + w - s, y + h); g.lineTo(x - s, y + h); g.closePath(); };
  const lin = (g, x0, y0, x1, y1, stops) => { const f = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([k, c]) => f.addColorStop(k, c)); return f; };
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
      g.save(); g.lineJoin = 'round';
      slant(g, x - 2, y - 2.5, w + 4, h + 5, s); g.fillStyle = 'rgba(12,8,44,.9)'; g.fill(); g.strokeStyle = 'rgba(14,6,48,.95)'; g.lineWidth = 2.5; g.stroke();
      g.strokeStyle = lin(g, 0, y - 2, 0, y + h + 2, [[0, '#ffffff'], [.5, '#8fb4ee'], [1, '#e4f0ff']]); g.lineWidth = 1.2; g.stroke();
      if (f > 0) { slant(g, x, y, Math.max(2, w * f), h, s); g.fillStyle = lin(g, 0, y, 0, y + h, [[0, mixHex(col, '#ffffff', .72)], [.46, mixHex(col, '#ffffff', .18)], [.5, col], [1, mixHex(col, '#48086a', .4)]]); g.fill(); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(x + w * f - 2 - s, y, 2, h); }
      g.fillStyle = 'rgba(14,6,48,.55)'; const n = Math.max(4, Math.min(20, Math.round(w / 18))); for (let k = 1; k < n; k++) g.fillRect(x + w * k / n, y, 1.3, h);
      g.restore();
    },
    pip(g, x, y, size, kind, full) { const p = pipArt(kind, size, !!full), sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.drawImage(p.c, x - p.d / 2, y - p.d / 2, p.d, p.d); g.imageSmoothingEnabled = sm; },
    panel(g, x, y, w, h) {
      const s = Math.min(9, h * .16), cut = Math.min(11, h * .4);
      const path = (i = 0) => { g.beginPath(); g.moveTo(x + cut + i, y + i); g.lineTo(x + w - i, y + i); g.lineTo(x + w - i, y + h - cut - i); g.lineTo(x + w - cut - i, y + h - i); g.lineTo(x + i, y + h - i); g.lineTo(x + i, y + cut + i); g.closePath(); };
      g.save(); path(); g.fillStyle = lin(g, 0, y, 0, y + h, [[0, 'rgba(64,128,226,.9)'], [.45, 'rgba(34,70,168,.9)'], [.52, 'rgba(22,44,126,.92)'], [1, 'rgba(34,64,150,.9)']]); g.fill();
      g.strokeStyle = 'rgba(12,6,44,.95)'; g.lineWidth = 3; g.stroke(); path(2.2); g.strokeStyle = lin(g, 0, y, 0, y + h, [[0, '#ffffff'], [.5, '#7fa6ec'], [1, '#cfe4ff']]); g.lineWidth = 1.4; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.17)'; g.fillRect(x + cut + 2, y + 3.5, w - cut - 6, h * .26);
      g.fillStyle = '#ffc21a'; slant(g, x + w - 44, y + h - 4.5, 26, 3, 2); g.fill();
      g.restore();
    }
  };

  // =====================================================================
  // TITLE: one live 3D scene. The mech turns over a real landscape with a boss looming behind.
  // =====================================================================
  const PER = 240;
  const vnoise = (x, z, p) => { const h = (i, j) => LAT[(i * 37 + ((j % p + p) % p) * 101) & 255]; const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); return lerp(lerp(h(xi, zi), h(xi + 1, zi), u), lerp(h(xi, zi + 1), h(xi + 1, zi + 1), u), v); };
  // height of the land above sea level, periodic in z
  const landH = (x, z) => { const river = smooth(40, 210, Math.abs(x - 90 * Math.sin(z / PER * TAU) - 20)), n = vnoise(x / 120, z / (PER / 2), 2) * .7 + vnoise(x / 52, z / (PER / 4), 4) * .3; return (n - .3) * 120 * river - 16 * (1 - river) + Math.max(0, Math.abs(x) - 340) * .18; };
  const landCol = h => h < 7 ? [.95, .84, .5] : h < 34 ? [.3, .72, .2] : h < 62 ? [.16, .54, .22] : [.6, .46, .36];
  const strip = () => GL3.make('e5land', m => {
    const X0 = -1500, X1 = 1500, Z0 = -5 * PER, dx = 30, dz = 30;
    const tri = (a, b, c, col, mat) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1, s = n[1] > 0 ? -1 : 1; n = n.map(v => v / l * s); m.tri(a, b, c, n, n, n, { c: col, glow: 0, seed: 0, mat }); };
    const P = (x, z) => [x, -Math.max(0, landH(x, z)), z];
    for (let z = Z0; z < 0; z += dz) for (let x = X0; x < X1; x += dx) {
      const a = P(x, z), b = P(x + dx, z), c = P(x + dx, z + dz), d = P(x, z + dz);
      for (const [p, q, r] of [[a, b, c], [a, c, d]]) { const h = -(p[1] + q[1] + r[1]) / 3, wet = h < .5; tri(p, q, r, wet ? [.1, .5, .8] : landCol(h), wet ? 18 : 17); }
    }
    // chunky trees, the same in every period
    const r = rng(17);
    for (let i = 0; i < 90; i++) {
      const x = (r() - .5) * 1700, z0 = -r() * PER, s = 7 + r() * 8, h = landH(x, z0); if (h < 8 || h > 55) continue;
      for (let z = z0; z > Z0; z -= PER) { const col = i % 3 ? [.08, .42, .18] : [.2, .56, .12]; m.tube([x, -h + 2, z], [x, -h - s * 2.4, z], s, { c: col, glow: 0, seed: 0, mat: 17 }, 6, .1); }
    }
  });
  const peaks = () => GL3.make('e5peaks', m => {
    const r = rng(8), cone = (x, z, rad, ht, col) => { const n = 9, top = [x + (r() - .5) * rad * .2, -ht, z], ring_ = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = rad * (.75 + r() * .4); ring_.push([x + Math.cos(a) * q, 30, z + Math.sin(a) * q * .12]); }
      for (let i = 0; i < n; i++) { const a = ring_[i], b = ring_[(i + 1) % n], f = .66, A = a.map((v, j) => lerp(v, top[j], f)), B = b.map((v, j) => lerp(v, top[j], f)), ang = (i + .5) / n * TAU, nn = [Math.cos(ang) * .8, -.5, Math.sin(ang) * .8]; const o = { c: col, glow: 0, seed: 0, mat: 17 }, sn = { c: [.93, .95, 1], glow: 0, seed: 0, mat: 17 }; m.tri(a, b, B, nn, nn, nn, o); m.tri(a, B, A, nn, nn, nn, o); m.tri(A, B, top, nn, nn, nn, sn); } };
    for (let i = 0; i < 26; i++) { const x = -1500 + i * 120 + (r() - .5) * 70, big = .55 + r() * .45; cone(x, (i % 2) * 8, 120 + r() * 90, 100 * big, [[.28, .34, .6], [.36, .34, .6], [.24, .42, .56]][i % 3]); }
  });
  const skyArt = new Map();
  function sky(w, h, hy) {
    const key = w + 'x' + h; let c = skyArt.get(key); if (c) return c;
    const res = Math.min(1.5, 1600 / Math.max(w, h)); c = mkCanvas(w * res, h * res); const g = ctx2(c); g.scale(res, res);
    g.fillStyle = lin(g, 0, 0, 0, hy * 1.25, [[0, '#0b2a9c'], [.3, '#1560d8'], [.62, '#38a8f4'], [.82, '#aee4ff'], [1, '#fff0c4']]); g.fillRect(0, 0, w, h);
    const sx = w * .12, sy = h * .1, R = Math.max(w, h) * .45;
    g.drawImage(soft('#fff2c0'), sx - R, sy - R, R * 2, R * 2);
    // puffy clouds made of lit balls
    const r = rng(31);
    for (let i = 0; i < 9; i++) {
      const x = r() * w, y = hy * (.2 + r() * .68), s = Math.min(w, h) * (.03 + r() * .05) * (1.3 - y / hy * .5);
      for (let k = 0; k < 9; k++) { const px = x + (k - 4) * s * .62 + (r() - .5) * s * .5, py = y - Math.sin(k / 8 * Math.PI) * s * .7 * r(), q = s * (.45 + Math.sin(k / 8 * Math.PI) * .55); oval(g, px, py, q, q, radial(g, px - q * .35, py - q * .45, q * .1, px, py, q, [[0, 'rgba(255,255,255,.98)'], [.6, 'rgba(236,247,255,.92)'], [.86, 'rgba(176,206,244,.55)'], [1, 'rgba(150,190,240,0)']])); }
    }
    skyArt.clear(); skyArt.set(key, c); return c;
  }
  const hero = { model: 'mech', seed: 0, lean: 0, lx: 0, ly: 1, x: 0, y: 0 }, villain = { model: 'boss_omega', seed: 2, lean: 0, lx: .3, ly: 1, x: 0, y: 0, acts: [] };
  const posed = (e, t) => RIGS[e.model] ? RIG.pose(e, t) : null;
  function title(g, w, h, t) {
    if (!GL3.ok()) return ERAS[4].title(g, w, h, t);
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const wide = w > h * .95, vw = wide ? 640 : 360, vh = vw * h / w, k = w / vw, D = 640;
    const eye = [vw * .5, vh * (wide ? .5 : .44)], camH = vh * (wide ? .6 : .52), M = GL3.M4;
    const project = (x, y, z) => { const q = (D - z) / D; return [eye[0] + (x - eye[0]) / q, eye[1] + (y - eye[1]) / q]; };
    // place a posed model so that its centre lands on screen point (sx, sy) at depth z, `size` view units wide on screen
    const place = (e, sx, sy, z, size, rot, rx, ry, deep, glow) => {
      const q = (D - z) / D, x = eye[0] + (sx - eye[0]) * q, y = eye[1] + (sy - eye[1]) * q, b = MODELS[e.model].box, s = size * q / (b[2] - b[0]);
      const outer = M.trs(x, y, z, rot, rx, ry, s, s, s * deep), cy = -(b[1] + b[3]) / 2;
      const items = GL3.pose(e.model, 0, 0, posed(e, t), { glow }).map(it => ({ ...it, m: M.mul(outer, M.mul(M.trs(0, cy, 0), it.m)) }));
      const at = (mx, my, mz = 0) => { const m = outer, py = my + cy; return project(m[0] * mx + m[4] * py + m[8] * mz + m[12], m[1] * mx + m[5] * py + m[9] * mz + m[13], m[2] * mx + m[6] * py + m[10] * mz + m[14]); };
      return { items, at, s: s / q };
    };
    const bob = Math.sin(t * 1.3), turn = Math.sin(t * .55);
    const msize = wide ? Math.min(vw * .36, vh * .66) : Math.min(vw * .64, vh * .3);
    const mx = vw * (wide ? .73 : .54), my = vh * (wide ? .57 : .42) + bob * msize * .018;
    const me = place(hero, mx, my, 20, msize, -.09 + turn * .04, -.22 + Math.sin(t * .8) * .04, .24 + turn * .24, .9, 0);
    const bsize = wide ? Math.min(vw * .5, vh * .92) : vw * .86;
    const bx = vw * (wide ? .4 : .39), by = vh * (wide ? .29 : .17) + Math.sin(t * .7) * 4;
    const foe = place(villain, bx, by, -360, bsize, turn * .04, .3, -.3 + Math.sin(t * .4) * .12, 1.6, .06 + .06 * Math.sin(t * 2));
    const tz = 190 + (t * 90) % PER, ground = eye[1] + camH;
    const items = [{ mesh: strip(), m: M.trs(eye[0], ground, tz), id: .02 }, { mesh: peaks(), m: M.trs(eye[0] + 30, eye[1] + camH / ((D + 640) / D), -640, 0, 0, 0, 1, vh * (wide ? .56 : .34) / 100, 1), id: .04 }, ...foe.items, ...me.items];
    const out = GL3.render({ style: titleStyle, items, view: [0, 0, vw, vh], scale: Math.min(w * 1.6, 1600) / vw, t, eye, D, lights: [{ x: eye[0] + (mx - eye[0]) * .9, y: eye[1] + (my - eye[1]) * .9 + 60, z: 90, r: msize * 1.3, c: [.05, .22, .4] }] });
    g.save(); g.imageSmoothingEnabled = true;
    g.drawImage(sky(w, h, eye[1] * k), 0, 0, w, h);
    if (out) g.drawImage(out.canvas, 0, 0, out.w, out.h, 0, 0, w, h);
    g.scale(k, k);
    // the boss's eyes and core burn
    for (const [ex, ey, r] of [[0, -4, 13], [0, -48, 8]]) { const p = foe.at(ex, ey, 20), d = r * foe.s * (2 + .3 * Math.sin(t * 4)); g.globalCompositeOperation = 'lighter'; g.drawImage(soft('#ff3fd0'), p[0] - d, p[1] - d, d * 2, d * 2); g.globalCompositeOperation = 'source-over'; }
    // enemy fire sweeping past
    const cols = [BULLET_COLORS.pink, BULLET_COLORS.orange, BULLET_COLORS.violet], o = foe.at(0, 20, 0);
    for (let i = 0; i < 22; i++) {
      const q = (LAT[i * 3 + 40] + t * .09) % 1, a = .3 + LAT[i * 5 + 60] * 2.5, d = 30 + q * q * vw * .85, x = o[0] + Math.cos(a) * d, y = o[1] + Math.sin(a) * d * .75, b = bullet(i % 4 ? 'orb' : 'big', cols[i % 3]), z = .25 + q * q * 1.5;
      if (Math.hypot(x - mx, y - my) < msize * .55) continue;
      g.globalAlpha = Math.min(1, q * 5, (1 - q) * 4); g.drawImage(b.frames[(t * 12 | 0) % b.frames.length], x - b.w * z / 2, y - b.h * z / 2, b.w * z, b.h * z);
    }
    g.globalAlpha = 1;
    // thrusters and muzzle fire
    const u = me.s;
    for (const s of [-1, 1]) {
      const [tx, ty] = me.at(s * 8.5, 35, 0), [fx, fy] = me.at(s * 8.5, 52, -2);
      g.save(); g.translate(tx, ty); g.rotate(Math.atan2(fy - ty, fx - tx) - Math.PI / 2); g.scale(.7, 1.15); flame(g, 0, 0, 17 * u * (1 + .08 * Math.sin(t * 30 + s)), t + s * .1); g.restore();
      const [gx, gy] = me.at(s * 18.5, -31, 4), [hx, hy] = me.at(s * 18.5, -80, 4), ang = Math.atan2(hy - gy, hx - gx);
      for (let i = 0; i < 3; i++) { const q = (t * 1.5 + i / 3 + (s > 0 ? .16 : 0)) % 1, d = q * vh * .6, x = gx + Math.cos(ang) * d, y = gy + Math.sin(ang) * d; g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = 1 - q; g.drawImage(orbTex('#19c8ff'), -9 * u, -2.6 * u, 18 * u, 5.2 * u); g.restore(); }
      g.globalAlpha = 1; const f = (7 + 3 * Math.abs(Math.sin(t * 17 + s))) * u; g.drawImage(glint('#35d8ff'), gx - f, gy - f, f * 2, f * 2);
    }
    const [cx, cy] = me.at(0, -1, 8), cr = (4.5 + Math.sin(t * 3)) * u; g.drawImage(glint('#39e5ff'), cx - cr, cy - cr, cr * 2, cr * 2);
    // lens flare
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = .8;
    const sx = vw * .12, sy = vh * .1;
    for (const [q, r, col] of [[.3, .03, '#4fd8ff'], [.52, .065, '#3bd870'], [.66, .018, '#ffb050'], [.95, .09, '#8a60ff'], [1.25, .035, '#ff5f9a']]) { const x = sx + (vw / 2 - sx) * q * 1.3 + Math.sin(t * .4) * 4, y = sy + (vh / 2 - sy) * q * 1.3, d = r * Math.max(vw, vh); g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos(i * TAU / 6 + .4) * d, y + Math.sin(i * TAU / 6 + .4) * d); g.closePath(); g.fillStyle = rgba(col, .1); g.fill(); }
    const fd = Math.max(vw, vh) * .2; g.drawImage(glint('#ffd890'), sx - fd, sy - fd, fd * 2, fd * 2);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    // a calm corner for the words
    g.fillStyle = lin(g, 0, vh, vw * .5, vh * .42, [[0, 'rgba(6,10,52,.84)'], [.55, 'rgba(8,16,70,.45)'], [1, 'rgba(8,16,70,0)']]); g.fillRect(0, 0, vw, vh);
    g.restore();
  }

  // a still of the real ground, for the shop
  const shots = new Map();
  function worldShot(i) {
    if (!GL3.ok()) return ERAS[4].world(i).base;
    let c = shots.get(i); if (c) return c;
    const view = [53, 18, 374, 700], r = GL3.render({ style, items: WORLD3.items(i, 0, 0), world: { theme: i, scroll: 0, shift: 0 }, view, scale: 1.3, t: 2.3, clear: [...hexRgb(THEMES[i].ramp[0]).map(v => v / 255), 1] });
    c = mkCanvas(480, 900); if (r) ctx2(c).drawImage(r.canvas, 0, 0, r.w, r.h, 0, 0, 480, 900); shots.set(i, c); return c;
  }

  const pack = {
    name: '3D', px: .5, smoothWorld: true,
    fonts: ['italic 800 16px "Exo 2"', '600 16px "Nunito"'],
    fontUrl: 'https://fonts.googleapis.com/css2?family=Exo+2:ital,wght@0,700;0,800;1,800;1,900&family=Nunito:wght@600;700;800&display=swap',
    sprite, bullet, boom, spark, beam, bolt, telegraph, ring, flame, shield, charge, danger, weather, title, hud, worldShot,
    live: GL3.live(style), liveWorld: GL3.world(style), warmWorld: () => { GL3.warm(style); if (!GL3.ok()) ERAS[4].world(0); },
    world: i => ERAS[4].world(i)
  };
  // without WebGL the ground, the joints and the flat shadows are the HD era's
  if (!GL3.ok()) Object.assign(pack, { smoothWorld: ERAS[4].smoothWorld, limbs: ERAS[4].limbs, shadows: ERAS[4].shadows, weather: ERAS[4].weather, warmWorld: i => ERAS[4].world(i || 0) });
  ERAS[5] = pack;
}
