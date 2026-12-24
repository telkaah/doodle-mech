// Era 6: Remake. The same game as a 2020s blockbuster: physically based materials in real-time 3D, filmic light,
// raymarched explosions, plasma bullets and a quiet glass HUD. Falls back to the HD pack where there is no WebGL2.
{
  const DISP = '"Jost", "Century Gothic", "Segoe UI", system-ui, sans-serif';
  const memoMap = new Map(), memo = (k, f) => { let v = memoMap.get(k); if (v === undefined) memoMap.set(k, v = f()); return v; };
  const ctx2 = c => c.getContext('2d');

  // =====================================================================
  // 3D: materials, terrain, film
  // =====================================================================
  const GLSL = `
float dGGX(float nh, float a){ float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.14159 * d * d + 1e-5); }
float vSmith(float nv, float nl, float a){ float k = a * .5; return .25 / ((nv * (1. - k) + k) * (nl * (1. - k) + k) + 1e-4); }
vec3 fresnel(float c, vec3 f0){ return f0 + (1. - f0) * pow(1. - clamp(c, 0., 1.), 5.); }
vec3 spec(vec3 n, vec3 v, vec3 l, vec3 light, float rough, vec3 f0){ float nl = max(dot(n, l), 0.); if (nl <= 0.) return vec3(0); vec3 h = normalize(l + v); float a = rough * rough, nv = max(dot(n, v), 1e-3); return dGGX(max(dot(n, h), 0.), a) * vSmith(nv, nl, a) * fresnel(dot(v, h), f0) * light * nl; }
// the studio around the game: a cool sky, warm floor bounce, a big warm softbox up left and a cold strip low right
vec3 env(vec3 r, float rough){
  float up = r.z * .75 - r.y * .55;
  vec3 c = mix(vec3(.045,.035,.035), vec3(.20,.29,.47), smoothstep(-.35 - rough, .55 + rough, up));
  c += vec3(.55,.62,.75) * exp(-pow((up - .08) * (5. - 3.5 * rough), 2.)) * (.55 - rough * .35);
  float k = max(dot(r, normalize(vec3(-.55,-.62,.56))), 0.), c2 = max(dot(r, normalize(vec3(.82,.42,.38))), 0.);
  c += vec3(3.2,2.55,1.9) * pow(k, mix(60., 4., rough)) * (1. - rough * .75) + vec3(.35,.95,1.7) * pow(c2, mix(34., 3., rough)) * (1. - rough * .7);
  return c;
}
float paint_(int m){ return m < 3 ? 1. : 0.; }
float seg(float x, float w){ return 1. - smoothstep(w * .5, w, abs(x)); }
vec4 shade(Surf s, float g){
  bool prop = s.world, key = !s.world && uKind == 4; // key = the title picture's dramatic light
  vec3 alb = pow(max(s.base, 0.), vec3(2.2)), v = s.v, n = s.n;
  float metal = 0., rough = .46, coat = 1., ao = 1., line = 0., emis = 0.;
  bool paint = s.mat < 3;
  if (s.mat == 3) { metal = .85; rough = .36; coat = 0.; alb = alb * 1.9 + .012; }
  else if (s.mat == 4) { metal = 1.; rough = .27; coat = 0.; alb = min(alb * 1.15 + .02, vec3(1)); }
  else if (s.mat == 5) { emis = 1.; coat = 0.; }
  vec2 m = s.m.xy;
  float top = smoothstep(.35, .8, n.z);
  // the whole body is gently curved, so flat plates still catch a moving gradient of light
  n = normalize(n + vec3(clamp(m * vec2(.0075, .006), -.55, .55) * top, 0));
  float zoom = key ? 3.5 : 1.; // close up in the title picture the wear and grime get finer
  float grime = fbm(m * (key ? 2. : 1.) / 7. + s.seed * 40.), fine = noise(m * 1.3 * zoom + s.seed * 9.);
  if (!prop && emis < .5) {
    // panel seams: an inset line that follows each plate, and broken cuts across the big ones
    float inner = top * smoothstep(.35, .5, s.edge);
    line = seg(s.edge - .64, .06) * top;
    vec2 q = m + vec2(s.seed * 53., s.seed * 29.); float row = floor(q.y / 13.); q.x += hash(vec2(row, 3.)) * 17.;
    vec2 cell = floor(q / vec2(17., 13.)), f = q - cell * vec2(17., 13.); float h = hash(cell + 5.);
    float cut = max(seg(f.x, key ? .4 : .95) * step(.45, h), seg(f.y, key ? .4 : .95) * step(.3, hash(vec2(row, floor(q.x / 34.)))));
    line = max(line, cut * inner * (paint ? 1. : .5));
    n = normalize(n + vec3((h - .5) * .12, (hash(cell + 9.) - .5) * .12, 0) * inner); // each panel sits a little differently
    if (paint) {
      // stencils and hazard marks, a few per machine
      if (h > .86 && inner > .5) { vec2 d = f - vec2(8.5, 6.5); if (h > .95) { if (abs(d.x) < 5. && abs(d.y) < 2.2) alb = mix(vec3(.75,.5,.03), vec3(.015), step(.5, fract((d.x + d.y) * .28))); } else if (abs(d.x) < 4.2 && abs(d.y) < 1.8 && (abs(d.y) > .5) && fract(d.x * .42 + hash(cell) * 3.) > .34) alb = mix(alb, dot(alb, vec3(.33)) > .3 ? vec3(.04) : vec3(.75), .85); }
      // rivets at the cut lines
      vec2 rv = vec2(f.x - 2.2, mod(f.y, 4.4) - 2.2); if (h > .45 && inner > .5 && dot(rv, rv) < .55) { line = .65; }
      // chipped rims and long scratches show the steel underneath
      float sc = noise(vec2(dot(m, vec2(.22, .31)), dot(m, vec2(-.82, .57)) * 2.6) + s.seed * 31.);
      float wear = max(smoothstep(.55, .66, fine * .5 + grime * .65) * (1. - smoothstep(.1, .5, s.edge)) * step(.4, n.z), smoothstep(.83, .9, sc) * smoothstep(.4, .65, grime) * .9);
      wear *= key ? .55 : .5; // at playing size heavy chipping reads as white speckle
      alb = mix(alb, vec3(.55,.57,.6), wear); metal = mix(metal, 1., wear); coat *= 1. - wear; rough = mix(rough, .3, wear);
      alb *= .7 + .6 * grime;
      alb *= 1. - .22 * smoothstep(.55, .8, noise(vec2(m.x * .55, m.y * .07) + s.seed * 7.)) * paint_(s.mat); // weather streaks
    }
    float dirt = smoothstep(.48, .78, grime) * (.3 + .5 * (1. - s.edge)); alb *= 1. - dirt * .45; rough = min(1., rough + dirt * .3); coat *= 1. - dirt * .6;
    if (s.mat == 4) rough += (noise(vec2(m.x * 3.5, m.y * .3)) - .5) * .18;
    // occlusion: walls, seams and the foot of each plate
    ao = mix(.45, 1., smoothstep(-.1, .75, s.n.z)) * (1. - line * .72) * mix(.8, 1., smoothstep(0., .35, s.edge + (1. - top)));
    n = normalize(n + vec3(fine - .5, noise(m * 1.3 + 41.) - .5, 0) * .07);
  }
  if (prop) { float l = dot(alb, vec3(.3,.55,.15)); alb = mix(vec3(l), alb, .62) * .42; rough = .62; coat *= .25; ao = mix(.35, 1., smoothstep(-.1, .8, s.n.z)) * (.7 + .5 * grime);
    if (uTheme == 4) alb = mix(alb, vec3(.34,.44,.62), smoothstep(.75, .95, s.n.z) * smoothstep(.4, .65, grime));
    if (uTheme == 8) alb *= vec3(.62,.42,.24);
    if (uTheme == 6) alb = mix(alb, alb * vec3(.55,.62,.85), smoothstep(.22, .34, min(min(alb.r, alb.g), alb.b)));
    if (uTheme == 9) { alb *= mix(vec3(.55,.62,.85), vec3(1), smoothstep(150., 210., abs(s.p.x - 240.))) * .8; coat = 0.; rough = .8; } }
  // the dead world below: the world's own dome, lit as a solid sphere with air, a terminator and cities
  if (prop && uTheme == 7 && abs(s.seed - .3) < .001 && abs(s.edge - .8) < .001) {
    vec3 sn = normalize(s.n * vec3(330., 330., 80.)), Ls = normalize(vec3(-.42,-.8,.3));
    float day = smoothstep(-.16, .5, dot(sn, Ls)), land = smoothstep(.5, .57, fbm(m / 85. + 3.)), cl = smoothstep(.5, .78, fbm(vec2(m.x / 90., m.y / 38.) + fbm(m / 60.) * 2.));
    vec3 a = mix(vec3(.008,.035,.085), mix(vec3(.07,.05,.035), vec3(.035,.06,.04), fbm(m / 30.)), land);
    vec3 c = mix(a, vec3(.2,.23,.28), cl * .65) * (day * 1.7 + .025);
    c += vec3(1.1,.62,.2) * (1. - day) * land * (1. - cl * .8) * smoothstep(.6, .8, noise(m / 4.5)) * smoothstep(.45, .68, fbm(m / 34. + 8.)) * .8;
    c += vec3(.07,.27,.75) * pow(1. - clamp(sn.z, 0., 1.), 1.7) * (.1 + day);
    c += vec3(.5,.18,.05) * seg(dot(sn, Ls) - .04, .16) * .12;
    return vec4(c, 1);
  }
  float nv = max(dot(n, v), 1e-3), sh = mix(.16, 1., s.shadow);
  vec3 f0 = mix(vec3(.04), alb, metal), dif = alb * (1. - metal) * .84;
  vec3 L = sunDir(), F = normalize(vec3(.75,.15,.35));
  vec3 sun = key ? vec3(.62,.64,.72) : vec3(2.05,1.8,1.52);
  vec3 c = dif * (sun * max(dot(n, L), 0.) * sh + vec3(.13,.21,.4) * max(dot(n, F), 0.) * ao + mix(vec3(.1,.065,.05), vec3(.17,.23,.34), clamp(n.z * .6 - n.y * .4 + .2, 0., 1.)) * ao);
  c += min(spec(n, v, L, sun * sh, rough, f0), vec3(.8 + metal));
  vec3 R = reflect(-v, n), Fe = fresnel(nv, f0);
  c += env(R, rough) * mix(Fe, f0, rough * .5) * ao * mix(.55, .8, metal) * (key ? .5 : 1.);
  if (coat > 0.) c += (key ? .5 : 1.) * (env(R, .06) * fresnel(nv, vec3(.04)) * .55 + spec(n, v, L, sun * sh, .36, vec3(.04)) * .45) * coat * ao;
  // rim from behind, to cut the shape out of the ground
  vec3 wall = s.n; float rim = pow(1. - max(dot(wall, v), 0.), 2.);
  if (!prop) c += rim * vec3(.35,.68,1.1) * max(dot(normalize(wall.xy + vec2(1e-4)), normalize(vec2(.8,.55))), 0.) * .9 + rim * vec3(1.,.7,.4) * max(-dot(normalize(wall.xy + vec2(1e-4)), normalize(vec2(.55,.8))), 0.) * .25;
  if (key) { float a = max(dot(normalize(wall.xy + vec2(1e-4)), normalize(vec2(.85,-.5))), 0.), b = max(-wall.x, 0.), e = pow(1. - max(dot(n, v), 0.), 1.4);
    c += vec3(3.4,1.25,.3) * a * a * e + vec3(.12,.6,1.3) * b * e; }
  c += lamps(s.p, n) * (dif + .08);
  if (prop && uTheme == 9 && s.h < -250. && abs(s.p.x - 240.) < 160.) c *= .55; // flat circuitry under the fight stays quiet
  if (emis > .5) { float core = smoothstep(.25, 1., s.edge) * top; vec3 e = max(alb, vec3(.01)); e /= max(max(e.r, e.g), e.b); c = mix(e * 1.6, vec3(1.3) + e * 1.3, core * .5) * (.92 + .08 * sin(uT * 5. + s.seed * 20.)); if (prop) { c *= uTheme == 9 ? (abs(s.p.x - 240.) < 160. ? .13 : .22) : .28; if (uTheme == 7 && s.base.b > s.base.g && s.p.z < -300.) c = mix(vec3(.02,.09,.3), vec3(.16,.42,.8), step(.8, s.base.g)); } }
  else if (s.glow > .5 && !prop) c = alb * 2.;
  // hold painted highlights short of white, so the blue and white keep their shape at playing size
  if (!prop && !key && emis < .5) { float l = dot(c, vec3(.3,.55,.15)); if (l > .28) c *= (.28 + (l - .28) / (1. + (l - .28) * 2.4)) / l * vec3(.96, .99, 1.04); }
  if (g > 0. && prop) c += (uTheme == 9 ? vec3(.02,.07,.22) : vec3(.3,.13,.03)) * g * .5; // scenery breathing, not an attack
  else if (g > 0.) { float pulse = .8 + .2 * sin(uT * 22. - m.y * .25); c += vec3(3.4,.85,.16) * g * pulse * (.12 + line * 2.2 + rim * 1.4 + pow(1. - nv, 2.) + (emis > .5 ? .8 : 0.) + (1. - smoothstep(.0, .3, s.edge)) * .45); }
  return vec4(c, 1);
}
vec4 outline(Surf s){ return vec4(0,0,0,1); }

// ---------------------------------------------------------------- terrain
vec3 cells(vec2 p){ vec2 i = floor(p), f = p - i; float d1 = 8., d2 = 8., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), r = g + vec2(hash(i + g), hash(i + g + vec2(71, 13))) - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; id = hash(i + g + vec2(5, 91)); } else if (d < d2) d2 = d; } return vec3(sqrt(d2) - sqrt(d1), id, sqrt(d1)); }
vec2 grad(vec2 p){ float a = noise(p); return vec2(noise(p + vec2(.35, 0)) - a, noise(p + vec2(0, .35)) - a) / .35; }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
float cloudD(vec2 q){ return fbm(q / 245. + 3.) * .94 + fbm(q / 80. + 9.) * .15; }
float floorZ(){ return uTheme == 2 ? -288. : uTheme == 3 ? -250. : uTheme == 4 ? -282. : uTheme == 5 ? -266. : uTheme == 6 ? -370. : uTheme == 9 ? -270. : -275.; }
vec4 terrain(Surf s){
  vec2 p = s.m.xy, sp = s.p.xy; float h = s.h, t = uT; vec3 v = s.v, n = s.n, L = normalize(vec3(-.62,-.52,.58));
  vec3 sun = vec3(1.9,1.55,1.25), amb = vec3(.14,.21,.38), c = vec3(0), fog = lin(uRamp[2]) * .5 + vec3(.012,.02,.04);
  float sh = mix(.22, 1., s.shadow);
  if (uKind == 1) { // sea
    float depth = clamp((level() - h) / 46., 0., 1.);
    vec2 d = grad(p / 23. + vec2(t * .55, t * .2)) * .55 + grad(p / 9. - vec2(t * .5, -t * .75)) * .28 + grad(p / 61. + vec2(0, t * .2)) * .6;
    if (h < level()) {
      vec3 wn = normalize(vec3(-d * .3, 1)); vec3 R = reflect(-v, wn);
      vec3 deep = vec3(.0035,.017,.038), shal = vec3(.012,.1,.11);
      c = mix(shal, deep, smoothstep(0., .75, depth)) * (.65 + .5 * sh);
      float fr = .03 + .97 * pow(1. - max(dot(wn, v), 0.), 4.);
      vec3 sky = mix(vec3(.05,.1,.2), vec3(.3,.36,.5), smoothstep(.45, .85, fbm(R.xy * 3.2 + p / 260. + vec2(t * .02, 0))));
      c += sky * fr * 1.5 + pow(max(dot(wn, normalize(L + v)), 0.), 420.) * vec3(.8,.62,.42) * sh;
      float foam = (1. - smoothstep(0., .18, depth)) * smoothstep(.42, .72, fbm(p / 7. + d * .6 + vec2(0, t * .35)) + .2 * sin(depth * 38. - t * 2.6));
      c = mix(c, vec3(.34,.42,.45) * sh, clamp(foam + seg(depth - .015, .05) * .6, 0., 1.));
    } else {
      vec3 k = cells(p / 8.); float wet = 1. - smoothstep(0., 9., h - level());
      vec3 a = lin(mix(uRamp[1], uRamp[3], .25)) * .25 + vec3(.028,.022,.018); a *= .65 + .7 * k.y; a *= 1. - wet * .55;
      vec3 bn = normalize(n + vec3(grad(p / 5.) * -.45, 0));
      c = a * (sun * max(dot(bn, L), 0.) * sh + amb) + spec(bn, v, L, sun * sh, mix(.75, .2, wet), vec3(.04));
    }
  } else if (uKind == 2) { // lava field
    vec2 hz = vec2(noise(p / 14. + vec2(0, t * 1.7)), noise(p / 14. + vec2(9, t * 1.3))) - .5;
    if (h < level()) {
      vec2 q = p + hz * 5. + vec2(noise(p / 50. + t * .05), noise(p / 50. + 7.)) * 26. + vec2(0, t * 7.);
      vec3 k = cells(q / 15.); float hot = fbm(q / 46. - vec2(t * .05, t * .16)), depth = smoothstep(0., 10., level() - h);
      vec3 molten = mix(vec3(.16,.012,.0), vec3(1.15,.29,.012), smoothstep(.34, .7, hot));
      vec3 crust = vec3(.022,.009,.008) * (.6 + 1.3 * noise(q / 3.5));
      float plate = smoothstep(.05, .2, k.x) * step(.2, k.y) * smoothstep(.8, .52, hot);
      c = mix(molten, crust, plate * .92);
      c = mix(c, vec3(1.3,.4,.03), (1. - depth) * .5 * smoothstep(.3, .7, noise(q / 6. + t)));
      c *= .86 + .14 * sin(t * 1.3 + k.y * 6.3);
    } else {
      vec3 k = cells(p / 17. + hz * .1); float near = 1. - smoothstep(0., 22., h - level());
      vec3 a = vec3(.028,.019,.02) * (.5 + k.y); vec3 bn = normalize(n + vec3(grad(p / 6.) * -.6, 0));
      c = a * (sun * max(dot(bn, L), 0.) * sh * .9 + amb) * smoothstep(0., .08, k.x) + spec(bn, v, L, sun * sh, .55, vec3(.04)) * .7;
      c += vec3(.3,.045,.003) * near * near * (.6 + .4 * noise(p / 9. + t)) + vec3(.6,.11,.006) * (1. - smoothstep(0., .07, k.x)) * near;
    }
    fog = vec3(.09,.022,.012);
  } else if (uKind == 3) { // sea of clouds at golden hour
    vec2 q = p + vec2(t * 3., 0), toSun = vec2(-.77, -.64);
    q += (vec2(fbm(q / 130.), fbm(q / 130. + 31.)) - .5) * 55.;
    float D = cloudD(q), Ds = cloudD(q + toSun * 26.), far = cloudD(q + toSun * 90.);
    float d = smoothstep(.45, .6, D), thick = smoothstep(.5, .82, D);
    float face = clamp(.5 + (D - Ds) * 4.2, 0., 1.); // slopes that look at the sun
    float shade_ = smoothstep(.0, .14, far - D);     // long shadows of the towering masses
    vec3 body = mix(vec3(.05,.095,.22), vec3(.22,.23,.31), face * (1. - shade_ * .8)) * (.82 + .3 * thick);
    body += vec3(.1,.055,.035) * face * face * (1. - shade_);
    vec3 deep = vec3(.006,.026,.105) * (.85 + .5 * smoothstep(.3, .75, fbm(p / 260. + vec2(t * .008, 5.))));
    deep = mix(deep, vec3(.028,.065,.17), smoothstep(.3, .48, D) * .8); // thin haze below the edges
    deep *= 1. - shade_ * .55;
    c = mix(deep, body, d);
    c += vec3(.62,.46,.3) * seg(D - .515, .055) * smoothstep(.02, .12, D - Ds) * (1. - shade_); // silver lining
    fog = vec3(.03,.07,.2);
  } else if (uKind == 4) { // open space
    vec2 q = vec2(sp.x - uShift * 6., sp.y - uScroll * .35);
    vec2 w = vec2(fbm(q / 210.), fbm(q / 210. + 31.));
    float neb = fbm(q / 150. + w * 2.2), neb2 = fbm(q / 70. + w * 3. + 11.);
    c = vec3(.0015,.002,.007) + lin(uRamp[3]) * pow(smoothstep(.34, .8, neb), 2.) * .8 + lin(vec3(.1,.45,.55)) * pow(smoothstep(.45, .8, neb2), 2.) * .55 * smoothstep(.3, .6, w.x) + lin(uRamp[4]) * pow(smoothstep(.62, .85, neb * neb2 * 2.), 2.) * .6;
    c *= 1. - .75 * smoothstep(.45, .7, fbm(q / 44. + w * 4.)) * smoothstep(.3, .6, neb);
    for (int i = 0; i < 2; i++) { float cs = i == 0 ? 9. : 23.; vec2 r = vec2(sp.x, sp.y - uScroll * (i == 0 ? .2 : .6)) / cs, id = floor(r); float k = hash(id + float(i) * 77.); if (k > .9) { vec2 d = fract(r) - .2 - .6 * vec2(hash(id + 3.), hash(id + 8.)); c += mix(vec3(.6,.75,1.), vec3(1,.82,.6), hash(id + 1.)) * exp(-dot(d, d) * cs * cs * (i == 0 ? 1.6 : .8)) * (k - .9) * (i == 0 ? 9. : 16.) * (.75 + .25 * sin(t * 2. + k * 99.)); } }
    return vec4(c * .9, 1);
  } else if (uKind == 5) { // the hive floor: large cells of dark amber wax, on the same comb as the ground
    vec2 q = p / 104., hs = vec2(1., 1.732), a = q - hs * floor(q / hs) - hs * .5, b = q - hs * .5 - hs * floor((q - hs * .5) / hs) - hs * .5;
    vec2 g = dot(a, a) < dot(b, b) ? a : b, id = floor((q - g) * vec2(2., 1.155) + .5), ag = abs(g);
    float hx = max(ag.x, ag.x * .5 + ag.y * .866), wall = smoothstep(.35, .44, hx), r = hash(id + 7.);
    float soft = fbm(p / 46.), inner = 1. - smoothstep(.0, .42, length(g));
    vec3 wax = mix(vec3(.026,.011,.004), vec3(.05,.022,.005), r) * (.85 + .3 * soft);
    wax += vec3(.045,.017,.002) * inner * (.5 + .5 * smoothstep(.35, .7, fbm(p / 70. + vec2(0, t * .04) + r * 9.))); // light glowing through
    vec3 rim = vec3(.105,.05,.011) * (.8 + .4 * soft);
    c = mix(wax * (1. - .35 * seg(hx - .34, .06)), rim, wall);
    vec3 bn = normalize(vec3(g * (1. - wall) * -.5 + n.xy * .25 * wall, 1));
    c *= .75 + .25 * max(dot(bn, L), 0.) * sh * 1.4;
    c += vec3(.5,.3,.12) * pow(max(dot(bn, normalize(L + v)), 0.), 28.) * .06 * sh;
    fog = vec3(.035,.016,.006);
  } else if (uKind == 6) { // black glass circuitry
    vec3 bn = normalize(n + vec3(grad(p / 70.) * -.12, 0));
    float edge = smoothstep(.03, .35, 1. - n.z);
    vec3 R = reflect(-v, bn);
    c = vec3(.0025,.0035,.011) + lin(uRamp[2]) * .05 * floor((h + 270.) / 8.) + env(R, .12) * fresnel(dot(bn, v), vec3(.05)) * .5 + spec(bn, v, L, sun * sh, .16, vec3(.05)) * .5;
    vec2 q = p / 30., id = floor(q), f = fract(q) - .5; float k = hash(id), lane;
    float ax = k < .5 ? f.x : f.y, al = k < .5 ? p.y : p.x; lane = hash(vec2(k < .5 ? id.x : id.y, floor(k * 2.) + 3.));
    float tr = seg(ax - (floor(k * 7.) / 7. - .4) * .5, .045) * step(.25, fract(k * 13.));
    float run = pow(fract(al / 260. - t * (.35 + lane * .5) * (lane < .5 ? 1. : -1.) + lane * 7.), 14.);
    vec3 col = lane > .72 ? lin(uAcc) : vec3(.03,.38,.85);
    c += col * tr * (.16 + run * 2.6) + col * exp(-abs(ax) * 16.) * run * .12 * step(.25, fract(k * 13.));
    float pad = seg(length(f - (vec2(hash(id + 4.), hash(id + 9.)) - .5) * .5) - .12, .045) * step(.7, fract(k * 31.)); c += col * pad * .35;
    c += vec3(.05,.22,.6) * edge * (.5 + .3 * sin(t * 2. + p.y / 40.)) * sh;
    c *= mix(.45, 1., smoothstep(80., 190., abs(p.x - 240.)));
    fog = vec3(.008,.014,.05);
  } else { // solid ground
    float e = fbm(p / 13.), fine = noise(p / 2.6);
    vec3 k = cells(p / (uTheme == 4 ? 34. : 21.) + vec2(e * .9, noise(p / 19.) * .9));
    vec3 bn = normalize(n * vec3(1.4,1.4,1) + vec3(grad(p / 11.) * -.32 + grad(p / 3.4) * -.1, 0));
    if (uTheme == 4) bn = normalize(mix(bn, n, .62));
    float level01 = clamp((h - floorZ()) / (uTheme == 2 ? 165. : uTheme == 4 ? 90. : 52.), 0., 1.), rough = .8, f0 = .03; vec3 a, extra = vec3(0);
    if (uTheme == 4) { // snow over blue ice
      float ice = smoothstep(.3, .12, level01 + (e - .5) * .25);
      a = mix(vec3(.13,.18,.3), vec3(.27,.32,.42), level01) * (.9 + .2 * e);
      a = mix(a, vec3(.022,.1,.2) + vec3(.05,.2,.3) * (1. - smoothstep(0., .1, k.x)), ice);
      bn = normalize(mix(bn, n + vec3(grad(p / 30.) * -.12, 0), ice));
      amb = vec3(.07,.16,.38); sun = vec3(1.35,1.15,1.); rough = mix(.7, .12, ice); f0 = .04;
      extra = vec3(.7,.85,1.) * step(.985, hash(floor(p / 1.6))) * (1. - ice) * sh * (.35 + .35 * sin(t * 3. + p.x));
      extra += env(reflect(-v, bn), .1) * fresnel(dot(bn, v), vec3(.05)) * ice * .8;
      fog = vec3(.05,.12,.25);
    } else {
      vec3 base = lin(ramp(level01 * .75 + e * .35 - .08));
      a = base * (.3 + .16 * fine + .2 * e) * (uTheme == 2 ? .5 : uTheme == 3 ? .7 : 1.);
      float pebble = smoothstep(.0, .16, k.x);
      a *= mix(.72, 1., pebble) * (.9 + .2 * k.y);
      if (uTheme == 2) { // canyon: shaded rock between the walls, darkening to wet stone at the water
        float above = h - level(), wet = 1. - smoothstep(1., 11. + e * 8., above);
        a = mix(vec3(.052,.036,.032), vec3(.12,.08,.056), smoothstep(.35, .7, fbm(p / 58. + 12.))) * (.75 + .35 * fine) * mix(.6, 1., pebble) * (.8 + .4 * k.y);
        a *= mix(1., .36, wet); rough = mix(rough, .22, wet);
        bn = normalize(vec3(n.xy * .6 + grad(p / 9.) * -.22, 1));
      } else if (uTheme == 3) { // glass forest: moss, clumps and shards of glass
        vec3 k2 = cells(p / 9. + e);
        float moss = smoothstep(.4, .62, fbm(p / 47. + 4.));
        a = mix(a, mix(vec3(.004,.03,.022), vec3(.05,.14,.025), smoothstep(.8, .1, k2.z) * (.4 + k2.y)), moss);
        bn = normalize(bn + vec3(grad(p / 4.) * -.5 * moss, 0));
        float shard = step(.86, k.y) * smoothstep(.05, .2, k.x) * (1. - moss);
        a = mix(a, vec3(.02,.12,.13), shard); rough = mix(rough, .08, shard); f0 = mix(f0, .12, shard);
        extra = vec3(.05,.45,.4) * shard * pow(.5 + .5 * sin(t * 1.4 + k.y * 40. + p.x / 30.), 6.) * .9 + env(reflect(-v, normalize(bn + vec3((k.y - .93) * 6., (k.y - .9) * -4., 0))), .1) * shard * .25;
      } else if (uTheme == 0) { // scrapyard: oily dirt with sheets of rusted steel trodden in
        vec2 g = p / vec2(58., 44.), id = floor(g); float r = hash(id + 3.);
        if (r > .55) { float an = hash(id + 8.) * 3.1; vec2 d = (fract(g) - .5) * vec2(58., 44.); d = mat2(cos(an), -sin(an), sin(an), cos(an)) * d;
          vec2 q = abs(d) - vec2(9. + 9. * hash(id + 1.), 5. + 6. * hash(id + 2.)); float sd = max(max(q.x, q.y), (abs(d.x) + abs(d.y)) * .7 - 17.);
          if (sd < 0.) { float rust = smoothstep(.35, .65, fbm(d / 6. + id * 7.)); a = mix(vec3(.042,.055,.07), vec3(.085,.032,.012), rust) * (.6 + .6 * fine);
            a *= 1. - .5 * seg(fract(d.y / 4.5) - .5, .16) * step(.72, r); vec2 rv = abs(d) - vec2(7., 3.5); a *= 1. - .6 * step(dot(rv, rv), 1.4);
            f0 = mix(.3, .04, rust); rough = mix(.35, .8, rust); bn = normalize(vec3((hash(id) - .5) * .35, (hash(id + 4.) - .5) * .35, 1) + vec3(d, 0) * .012 * seg(sd + 1.2, 2.4)); }
          else a *= mix(.4, 1., smoothstep(0., 4., sd)); }
        float oil = smoothstep(.6, .68, fbm(p / 33. + 77.)); a *= 1. - oil * .7; rough = mix(rough, .14, oil); bn = normalize(mix(bn, n, oil));
        extra = env(reflect(-v, bn), .1) * oil * .08;
      }
      float dust = smoothstep(.5, .8, fbm(p / 76. + 19.)) * smoothstep(.85, .98, n.z) * (uTheme == 2 ? 0. : 1.); a = mix(a, lin(uRamp[4]) * .2, dust * .4);
    }
    float ao = mix(.5, 1., level01) * mix(.75, 1., smoothstep(0., .22, k.x));
    c = a * (sun * max(dot(bn, L), 0.) * sh + amb * ao) + spec(bn, v, L, sun * sh, rough, vec3(f0)) * .8 + extra;
    if (h < level()) { // the streams in canyon and forest
      float depth = clamp((level() - h) / 18., 0., 1.);
      vec2 d = grad(p / 17. + vec2(t * .2, t * .9)) * .5 + grad(p / 7. + vec2(-t * .4, t * 1.6)) * .25;
      vec3 wn = normalize(vec3(-d * .35, 1)), R = reflect(-v, wn);
      vec3 water = uTheme == 2 ? mix(vec3(.05,.06,.04), vec3(.006,.04,.045), depth) : mix(vec3(.02,.11,.1), vec3(.002,.022,.035), depth);
      c = water * (.55 + .6 * sh) + env(R, .08) * (.05 + .5 * pow(1. - max(dot(wn, v), 0.), 3.)) + pow(max(dot(wn, normalize(L + v)), 0.), 160.) * vec3(1.7,1.35,.9) * sh;
      c = mix(c, vec3(.14,.17,.17) * sh, (1. - smoothstep(0., .14, depth)) * smoothstep(.5, .75, fbm(p / 6. + vec2(0, t))));
    }
  }
  c += a_lamp(s.p, n);
  // low mist in the hollows and slanting shafts of light
  float mist = smoothstep(floorZ() + 30., floorZ() - 22., h) * smoothstep(.35, .7, fbm(p / 120. + vec2(t * .05, t * .02)));
  if (uKind != 1 && uKind != 2) c = mix(c, fog, mist * .55);
  vec2 q = vec2(sp.x * .8 - sp.y * .66, t * 3.);
  float shaft = smoothstep(.52, .8, noise(vec2(q.x / 62. + t * .06, 1.))) * (.6 + .4 * noise(vec2(q.x / 17. - t * .1, 5.))) * smoothstep(780., 60., sp.y);
  c += (uKind == 2 ? vec3(.05,.012,.003) : uKind == 6 ? vec3(.004,.012,.04) : vec3(.05,.042,.03)) * shaft * (.5 + mist);
  return vec4(c, 1);
}`;
  // lamps on the ground, kept apart so the terrain can call it (explosions and beams light the floor)
  const GLSL_ALL = 'vec3 a_lamp(vec3 p, vec3 n){ return lamps(p, n) * .09; }\n' + GLSL;

  const POST = `
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec3 film(vec3 x){ return pow(aces(x), vec3(1. / 2.2)); }
vec4 cin(vec2 q){ return col(clamp(q, uPx * .6, uMax - uPx * .6)); }
vec3 bin(vec2 q){ return bloom(clamp(q, uPx * 2.5, uMax - uPx * 4.5)).rgb; }
vec4 post(vec2 u, vec4 c){
  vec2 px = uPx;
  vec3 b = bin(u);
  vec3 w = bin(u + px * vec2(9, 3)) + bin(u + px * vec2(-9, -3)) + bin(u + px * vec2(-3, 9)) + bin(u + px * vec2(3, -9));
  vec3 w2 = bin(u + px * vec2(17, 17)) + bin(u + px * vec2(-17, 17)) + bin(u + px * vec2(17, -17)) + bin(u + px * vec2(-17, -17));
  vec3 glow = (b * .34 + w * .06 + w2 * .03);
  vec2 eg = min(u, uMax - u) / (uPx * 22.); if (uOpaque < .5) glow *= clamp(min(eg.x, eg.y), 0., 1.);
  if (uOpaque > .5) {
    vec2 f = u / uMax, d = f - .5;
    vec3 l = c.rgb + glow * .7;
    l *= 1. - .5 * smoothstep(.12, .52, dot(d * vec2(1, .8), d));
    // teal shadows, warm highlights
    float lum = dot(l, vec3(.3, .55, .15)); l *= mix(vec3(.88, 1., 1.14), vec3(1.07, 1., .92), smoothstep(.01, .35, lum));
    vec3 o = film(l * 1.05);
    o += (hash(u / px + fract(uT) * 431.) - .5) * .024;
    return vec4(o, 1);
  }
  float a = c.a;
  float near = max(max(cin(u + px * vec2(1.6, 0)).a, cin(u - px * vec2(1.6, 0)).a), max(cin(u + px * vec2(0, 1.6)).a, cin(u - px * vec2(0, 1.6)).a));
  float far = max(max(cin(u + px * vec2(3.2, 3.2)).a, cin(u - px * vec2(3.2, 3.2)).a), max(cin(u + px * vec2(3.2, -3.2)).a, cin(u + px * vec2(-3.2, 3.2)).a));
  vec3 rgb = a > 0. ? film(c.rgb / a * 1.08) : vec3(0);
  float lum = dot(rgb, vec3(.3, .55, .15)); rgb = clamp(mix(vec3(lum), rgb, 1.22), 0., 1.);
  rgb = mix(rgb, rgb * rgb * (3. - 2. * rgb), .3); // a touch more contrast on the actors
  // a fine dark edge and soft contact shade, so actors lift off any ground
  float edge = max(near * .8, far * .28) * (1. - a);
  vec3 out3 = rgb * a + vec3(.008, .012, .022) * edge; float oa = a + edge;
  vec3 gl2 = film(glow * .6);
  out3 += gl2 * (1. - out3 * .6); oa = min(1., oa + max(gl2.r, max(gl2.g, gl2.b)) * (1. - oa) * .55);
  return vec4(min(out3, vec3(oa)), oa);
}`;
  const style = { name: 'remake', glsl: GLSL_ALL, post: POST, bloom: true, bloomFrom: 1.6, selfShadow: true, sun: [.42, .5], margin: 40 };
  const has = () => GL3.ok();

  // ---------- sprites: shots, pickups, icons (drawn once by the renderer) ----------
  const spins = new Map();
  function sprite(n) {
    if (!has()) return ERAS[4].sprite(n);
    let s = spins.get(n); if (s) return s;
    const m = MODELS[n], o = { pad: 16 };
    if (n === 'bolt' || n === 'bigbolt') Object.assign(o, { frames: 16, fps: 16, tilt: a => [.35, Math.sin(a * TAU) * .95, 0] });
    else if (n === 'pixel') Object.assign(o, { frames: 16, fps: 12, tilt: a => [Math.sin(a * TAU) * .5, Math.cos(a * TAU) * .55, Math.sin(a * TAU) * .25], glow: a => .06 + .06 * Math.sin(a * TAU) });
    else if (n === 'capsule' || n === 'repair') Object.assign(o, { frames: 16, fps: 12, tilt: a => [.15 + Math.sin(a * TAU) * .22, Math.cos(a * TAU) * .5, 0], glow: a => .04 + .05 * Math.sin(a * TAU * 2) });
    else if (n === 'shot_missile' || n === 'shot_shieldmis' || n === 'shot_mortar' || n === 'shot_fist') Object.assign(o, { frames: 8, fps: 16, pad: 12, tilt: a => [.1, Math.sin(a * TAU) * .6, 0] });
    else if (n === 'shot_saw' || n === 'shot_ball') Object.assign(o, { frames: 8, fps: 16, tilt: a => [.28 * Math.sin(a * TAU), .28 * Math.cos(a * TAU), 0] });
    else if (n.startsWith('shot_')) Object.assign(o, { frames: 4, fps: 18, pad: 14, glow: a => .0 });
    else if (n.startsWith('ico_')) Object.assign(o, { pad: 10, tilt: () => [.28, -.3, 0] });
    else if (n === 'mech') o.tilt = () => [.12, 0, 0];
    else if (m.boss) Object.assign(o, { res: 1.6 });
    s = GL3.snap(style, n, o); spins.set(n, s); return s;
  }

  // =====================================================================
  // ENEMY BULLETS: plasma with a white-hot core, saturated shell, hard dark edge
  // =====================================================================
  function shape(g, type, r, a) {
    if (type !== 'big') r *= type === 'orb' ? 1.08 : 1.18;
    g.beginPath();
    if (type === 'needle') { g.moveTo(0, -r * 2); g.bezierCurveTo(r * .6, -r * 1.1, r * .95, -r * .2, r * .78, r * .75); g.bezierCurveTo(r * .55, r * 1.55, -r * .55, r * 1.55, -r * .78, r * .75); g.bezierCurveTo(-r * .95, -r * .2, -r * .6, -r * 1.1, 0, -r * 2); }
    else if (type === 'shard') { g.moveTo(0, -r * 1.65); g.lineTo(r * .95, -r * .1); g.lineTo(0, r * 1.5); g.lineTo(-r * .95, -r * .1); }
    else if (type === 'star') { for (let i = 0; i < 10; i++) { const q = i % 2 ? r * .62 : r * 1.28, an = a + i / 10 * TAU - Math.PI / 2; g[i ? 'lineTo' : 'moveTo'](Math.cos(an) * q, Math.sin(an) * q); } }
    else g.arc(0, 0, r, 0, TAU);
    g.closePath();
  }
  function bullet(type, color) {
    return memo('b' + type + color, () => {
      const r = BULLET_TYPES[type], h = Math.ceil(r * (type === 'needle' ? 2.3 : 1.7) + 6), size = h * 2, frames = [], light = mixHex(color, '#ffffff', .45), deep = mixHex(color, '#16002a', .32);
      for (let f = 0; f < 6; f++) {
        const c = mkCanvas(size * 3, size * 3), g = ctx2(c), ph = f / 6 * TAU, pulse = Math.sin(ph); g.scale(3, 3); g.translate(h, h); g.lineJoin = 'round';
        // thin glow
        const gr = g.createRadialGradient(0, 0, r * .8, 0, 0, r + 5); gr.addColorStop(0, rgba(color, .55 + .12 * pulse)); gr.addColorStop(1, rgba(color, 0));
        g.fillStyle = gr; if (type === 'needle' || type === 'shard') { g.save(); g.scale(1, 1.55); g.beginPath(); g.arc(0, 0, r + 4, 0, TAU); g.fill(); g.restore(); } else { g.beginPath(); g.arc(0, 0, r + 5, 0, TAU); g.fill(); }
        const rot = type === 'star' ? f / 6 * TAU / 5 : 0;
        if (type === 'ring') {
          const ring = (w, col) => { g.beginPath(); g.arc(0, 0, r - 1.4, 0, TAU); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
          ring(6.4, '#0c0418'); ring(4.4, color); ring(2.4, light); ring(1.1, '#ffffff');
          for (let i = 0; i < 2; i++) { const an = ph / 2 + i * Math.PI; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(Math.cos(an) * (r - 1.4), Math.sin(an) * (r - 1.4), 1.35, 0, TAU); g.fill(); }
        } else {
          shape(g, type, r, rot); g.lineWidth = 3; g.strokeStyle = '#0c0418'; g.stroke(); g.fillStyle = deep; g.fill();
          g.save(); shape(g, type, r, rot); g.clip();
          const long = type === 'needle' || type === 'shard' ? 1.6 : 1;
          g.scale(1, long);
          const b = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.05); b.addColorStop(0, '#ffffff'); b.addColorStop(.36 + .05 * pulse, '#ffffff'); b.addColorStop(.54, light); b.addColorStop(.74, color); b.addColorStop(1, deep);
          g.fillStyle = b; g.beginPath(); g.arc(0, 0, r * 1.3, 0, TAU); g.fill();
          if (type === 'big') { g.strokeStyle = rgba(color, .95); g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, 0, r * .66, ph / 3 + i * TAU / 3, ph / 3 + i * TAU / 3 + 1.15); g.stroke(); } }
          g.restore();
          g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, 0, r * .4, r * .4 * (long > 1 ? 1.9 : 1), 0, 0, TAU); g.fill();
        }
        frames.push(c);
      }
      return { frames, fps: 14, px: .5, smooth: true, w: size, h: size, ox: h, oy: h };
    });
  }

  // =====================================================================
  // EXPLOSIONS: raymarched fire and smoke, baked into many frames
  // =====================================================================
  let BG = null;
  function baker() {
    if (BG !== null) return BG;
    try {
      const cv = mkCanvas(8, 8), gl = cv.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }); if (!gl) return BG = false;
      const vs = `#version 300 es
out vec2 uv; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = p * 2. - 1.; gl_Position = vec4(p * 2. - 1., 0, 1); }`;
      const fs = `#version 300 es
precision highp float; precision highp sampler3D; in vec2 uv; out vec4 o; uniform sampler3D uN; uniform float uK, uSeed;
float n3(vec3 p){ return texture(uN, p / 32.).r; }
float fbm(vec3 p){ return n3(p) * .52 + n3(p * 2.1 + 7.) * .27 + n3(p * 4.3 + 19.) * .14 + n3(p * 8.7) * .07; }
void main(){
  vec2 q = uv * 1.08; q.y += uK * .07;
  float r2 = dot(q, q); if (r2 >= 1.) { o = vec4(0); return; }
  float grow = .34 + .62 * (1. - pow(1. - min(uK * 1.45, 1.), 3.)), zz = sqrt(1. - r2);
  vec3 col = vec3(0); float acc = 0.; const int N = 28; float st = 2. * zz / float(N);
  float jit = fract(sin(dot(uv, vec2(12.99, 78.23))) * 43758.5);
  for (int i = 0; i < N; i++) {
    vec3 p = vec3(q, zz - (float(i) + jit * .8) * st);
    float l = length(p); vec3 dir = p / max(l, .01);
    vec3 w = p * (4.2 - 1.6 * uK) + uSeed - dir * uK * 3.5;
    float nz = fbm(w), bulge = n3(dir * 2.6 + uSeed * 3.);
    float d = grow * (.62 + .55 * bulge) - l + (nz - .5) * .95 - max(0., uK - .45) * 1.15 * n3(w * .8 + 31.);
    if (d <= 0.) continue;
    float a = 1. - exp(-d * st * mix(26., 11., uK));
    float heat = clamp(1.3 - uK * 2.1 + d * 1.5 - l * .3 + (nz - .55) * 2.6, 0., 1.4);
    float lit = clamp(.5 + (d - max(0., grow * (.62 + .55 * bulge) - length(p + vec3(-.11, .13, .09)) + (fbm(w + vec3(-.45, .55, .35)) - .5) * .95)) * 3.4, 0., 1.);
    vec3 smoke = mix(vec3(.045,.042,.05), vec3(.34,.31,.3), lit) + vec3(.5,.17,.03) * max(0., heat) * 1.4 * (1. - lit * .5);
    vec3 fire = heat < .55 ? mix(vec3(.5,.04,.0), vec3(1.,.36,.02), (heat - .22) / .33) : heat < .85 ? mix(vec3(1.,.36,.02), vec3(1.,.8,.2), (heat - .55) / .3) : mix(vec3(1.,.8,.2), vec3(1.,.98,.86), (heat - .85) / .4);
    vec3 c = mix(smoke, fire, smoothstep(.2, .5, heat));
    col += c * a * (1. - acc); acc += a * (1. - acc); if (acc > .985) break;
  }
  float fade = 1. - smoothstep(.6, 1., uK);
  col *= fade; acc *= fade;
  // hot halo and the first flash
  float halo = pow(max(0., 1. - sqrt(r2) / min(1., grow * 1.25)), 1.6) * max(0., 1. - uK * 1.7);
  col += vec3(1.,.55,.16) * halo * .75 * (1. - acc * .4); acc += halo * .7 * (1. - acc);
  float flash = max(0., 1. - uK * 7.) * smoothstep(.75, 0., sqrt(r2));
  col = mix(col, vec3(1.,.97,.9), min(1., flash * 1.6)); acc = max(acc, min(1., flash * 1.6));
  o = vec4(min(col, vec3(acc)), acc);
}`;
      const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) { console.error('era6 boom: ' + gl.getShaderInfoLog(q)); return BG = false; } gl.attachShader(p, q); }
      gl.linkProgram(p); gl.useProgram(p);
      const tx = gl.createTexture(), data = new Uint8Array(32 * 32 * 32), r = rng(606); for (let i = 0; i < data.length; i++) data[i] = r() * 256 | 0;
      gl.bindTexture(gl.TEXTURE_3D, tx); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 32, 32, 32, 0, gl.RED, gl.UNSIGNED_BYTE, data);
      for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      BG = { cv, gl, k: gl.getUniformLocation(p, 'uK'), seed: gl.getUniformLocation(p, 'uSeed') };
    } catch (e) { BG = false; }
    return BG;
  }
  function boom(size) {
    if (memoMap.has('x' + size)) return memoMap.get('x' + size);
    const B = baker(); if (!B || B.gl.isContextLost()) return ERAS[4].boom(size);
    return memo('x' + size, () => {
      const d = [44, 90, 190][size], res = [2, 1.5, 1.1][size], n = [18, 24, 30][size], px = Math.round(d * res), { cv, gl } = B, rand = rng(61 + size);
      cv.width = cv.height = px; gl.viewport(0, 0, px, px);
      const bits = []; for (let i = 0; i < [10, 22, 46][size]; i++) bits.push([rand() * TAU, .4 + rand() * .62, rand(), rand()]);
      const frames = [];
      for (let f = 0; f < n; f++) {
        const k = f / (n - 1), c = mkCanvas(px, px), g = ctx2(c);
        gl.uniform1f(B.k, k * .97); gl.uniform1f(B.seed, 3.7 + size * 5.1); gl.drawArrays(gl.TRIANGLES, 0, 3); g.drawImage(cv, 0, 0);
        const R = px / 2; g.lineCap = 'round';
        // thin pressure wave
        if (k < .4) { g.strokeStyle = `rgba(255,236,210,${(1 - k / .4) * .5})`; g.lineWidth = Math.max(1, px * .018 * (1 - k * 2)); g.beginPath(); g.arc(R, R, R * (.25 + Math.pow(k / .4, .6) * .72), 0, TAU); g.stroke(); }
        for (const e of bits) {
          const u = clamp(k * (1.05 + e[2] * .6)), q = (1 - Math.pow(1 - u, 2.4)) * e[1] * .93, al = clamp((1 - u) * 1.9); if (al <= .02) continue;
          const x = R + Math.cos(e[0]) * q * R, y = R + Math.sin(e[0]) * q * R + u * u * R * .16, len = px * .12 * (1 - u) * e[1] + 1.5;
          if (e[3] > .72) { g.save(); g.translate(x, y); g.rotate(e[0] + k * 14 * (e[2] - .5)); const s = px * (.014 + e[2] * .016); g.fillStyle = `rgba(30,26,30,${al})`; g.fillRect(-s, -s * .6, s * 2, s * 1.2); g.fillStyle = `rgba(255,150,60,${al * (1 - u)})`; g.fillRect(-s, -s * .6, s * 2, s * .4); g.restore(); continue; }
          const grd = g.createLinearGradient(x, y, x - Math.cos(e[0]) * len, y - Math.sin(e[0]) * len); grd.addColorStop(0, `rgba(255,246,205,${al})`); grd.addColorStop(.35, `rgba(255,150,40,${al * .85})`); grd.addColorStop(1, 'rgba(255,80,20,0)');
          g.strokeStyle = grd; g.lineWidth = Math.max(1.2, px * .012); g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(e[0]) * len, y - Math.sin(e[0]) * len); g.stroke();
        }
        // anamorphic flare on the first frames
        if (size && k < .2) { const a = 1 - k / .2, l = R * .98; const grd = g.createLinearGradient(R - l, 0, R + l, 0); grd.addColorStop(0, 'rgba(120,200,255,0)'); grd.addColorStop(.5, `rgba(235,246,255,${a})`); grd.addColorStop(1, 'rgba(120,200,255,0)'); g.fillStyle = grd; g.fillRect(R - l, R - px * .007, l * 2, px * .014); }
        frames.push(c);
      }
      return { frames, fps: [n / .36, n / .52, n / .92][size], px: 1 / res, smooth: true, w: d, h: d, ox: d / 2, oy: d / 2 };
    });
  }

  // =====================================================================
  // LIVE EFFECTS
  // =====================================================================
  const soft = color => memo('g' + color, () => {
    const c = mkCanvas(64, 64), g = ctx2(c), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, rgba(color, 1)); r.addColorStop(.25, rgba(color, .55)); r.addColorStop(.6, rgba(color, .14)); r.addColorStop(1, rgba(color, 0));
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c;
  });
  const glow = (g, x, y, rx, ry, col, a) => { const k = g.globalAlpha; g.globalAlpha = k * a; g.drawImage(soft(col), x - rx, y - ry, rx * 2, ry * 2); g.globalAlpha = k; };
  const streakImg = color => memo('s' + color, () => {
    const c = mkCanvas(96, 24), g = ctx2(c), tail = g.createLinearGradient(0, 0, 96, 0);
    tail.addColorStop(0, rgba(color, 0)); tail.addColorStop(.7, rgba(color, .95)); tail.addColorStop(1, rgba(color, .4));
    g.fillStyle = tail; g.beginPath(); g.moveTo(0, 12); g.quadraticCurveTo(70, 4, 88, 6); g.quadraticCurveTo(96, 12, 88, 18); g.quadraticCurveTo(70, 20, 0, 12); g.fill();
    g.drawImage(soft(color), 52, -8, 44, 40);
    const hot = g.createLinearGradient(30, 0, 92, 0); hot.addColorStop(0, 'rgba(255,255,255,0)'); hot.addColorStop(.7, 'rgba(255,255,255,1)'); hot.addColorStop(1, 'rgba(255,255,255,.9)');
    g.fillStyle = hot; g.beginPath(); g.ellipse(64, 12, 26, 3.4, 0, 0, TAU); g.fill();
    return c;
  });
  function spark(g, x, y, size, color, life, rot = 0) {
    if (life <= 0) return;
    const s = size * (.45 + life * .75), c = Math.cos(rot), n = Math.sin(rot), a = g.globalAlpha;
    g.globalAlpha = a * Math.min(1, life * 1.9);
    g.transform(c, n, -n, c, x, y);
    g.drawImage(streakImg(color), -s * 4.2, -s * .75, s * 5.4, s * 1.5);
    g.transform(c, -n, n, c, -(c * x + n * y), n * x - c * y);
    g.globalAlpha = a;
  }
  const line = (g, x1, y1, x2, y2, w, col, a) => { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  function beam(g, x1, y1, x2, y2, width, color, t = 0) {
    if (width <= .3) return;
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy); if (len < 1) return;
    g.save(); g.translate(x1, y1); g.rotate(Math.atan2(dy, dx));
    const flick = 1 + .07 * Math.sin(t * 47) + .05 * Math.sin(t * 91), w = width * flick;
    const band = memo('bm' + color, () => {
      const c = mkCanvas(4, 128), q = ctx2(c), l = q.createLinearGradient(0, 0, 0, 128), lt = mixHex(color, '#ffffff', .6);
      for (const [at, col] of [[0, rgba(color, 0)], [.2, rgba(color, .2)], [.3, rgba('#12051f', .55)], [.335, color], [.4, lt], [.45, '#ffffff'], [.55, '#ffffff'], [.6, lt], [.665, color], [.7, rgba('#12051f', .55)], [.8, rgba(color, .2)], [1, rgba(color, 0)]]) l.addColorStop(at, col);
      q.fillStyle = l; q.fillRect(0, 0, 4, 128); return c;
    });
    g.drawImage(band, 0, -w * 1.15, len, w * 2.3);
    // two filaments twisting round the core, and knots of light running down it
    g.lineWidth = Math.max(.7, w * .06); g.strokeStyle = '#ffffff'; g.lineCap = 'round';
    for (const s of [1, -1]) { g.globalAlpha = .6; g.beginPath(); for (let x = 0; x <= len; x += 12) { const y = s * Math.sin(x * .07 - t * 26) * w * .46; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    for (let i = 0; i < 5; i++) { const x = ((t * 620 + i * len / 5) % len + len) % len; glow(g, x, 0, w * 1.1, w * .75, '#ffffff', .55); }
    g.globalAlpha = 1;
    for (const x of [0, len]) { glow(g, x, 0, w * 1.7, w * 1.7, color, .9); glow(g, x, 0, w * .8, w * .8, '#ffffff', .95); glow(g, x, 0, w * 3.2, w * .18, mixHex(color, '#ffffff', .5), .8); }
    g.restore();
  }
  function bolt(g, pts, color, t = 0) {
    if (pts.length < 4) return;
    const path = jit => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) { const ax = pts[i - 2], ay = pts[i - 1], bx = pts[i], by = pts[i + 1], l = Math.hypot(bx - ax, by - ay) || 1; for (let k = 1; k <= 3; k++) { const u = k / 3, o = k < 3 ? Math.sin(i * 7.3 + k * 4.1 + Math.floor(t * 30) * 2.7) * jit : 0; g.lineTo(ax + (bx - ax) * u - (by - ay) / l * o, ay + (by - ay) * u + (bx - ax) / l * o); } } };
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    for (const [w, col, a] of [[11, color, .18], [5.5, '#12051f', .4], [3.6, color, .95], [1.5, '#ffffff', 1]]) { path(4.5); g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.stroke(); }
    path(11); g.globalAlpha = .55; g.strokeStyle = color; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1;
    for (let i = 2; i < pts.length; i += 2) { glow(g, pts[i], pts[i + 1], 14, 14, color, .9); glow(g, pts[i], pts[i + 1], 6, 6, '#ffffff', 1); }
    g.restore();
  }
  function telegraph(g, x1, y1, x2, y2, width, k) {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy); if (len < 1) return;
    g.save(); g.translate(x1, y1); g.rotate(Math.atan2(dy, dx));
    const w = width * (.55 + .6 * k), h = w / 2;
    g.globalAlpha = .12 + .2 * k; g.fillStyle = '#ff1f4b'; g.fillRect(0, -h, len, w);
    for (const s of [-1, 1]) { line(g, 0, s * h, len, s * h, 3, '#14020a', .55); line(g, 0, s * h, len, s * h, 1.3, '#ff5a72', .55 + .45 * k); }
    line(g, 0, 0, len, 0, 3.4, '#14020a', .6); line(g, 0, 0, len, 0, 1.1 + 1.6 * k * k, k > .8 ? '#ffffff' : '#ff8a9a', 1);
    // chevrons running toward the target, faster as the shot nears
    g.globalAlpha = .45 + .5 * k; g.strokeStyle = '#ffe3e8'; g.lineWidth = 1.5; const off = (k * k * 260) % 34, a = Math.min(h * .65, 9);
    g.beginPath(); for (let x = off; x < len; x += 34) { g.moveTo(x, -a); g.lineTo(x + a * .7, 0); g.lineTo(x, a); } g.stroke();
    g.globalAlpha = 1; glow(g, 0, 0, 8 + 12 * k, 8 + 12 * k, '#ff3c5e', 1); glow(g, 0, 0, 3 + 5 * k, 3 + 5 * k, '#ffffff', 1);
    g.restore();
  }
  function charge(g, x, y, r, color, k, t) {
    g.save();
    g.globalAlpha = .35 * k; g.fillStyle = '#0a0414'; g.beginPath(); g.arc(x, y, r * (1.1 + .3 * k), 0, TAU); g.fill(); g.globalAlpha = 1;
    glow(g, x, y, r * (1.5 + 2 * k), r * (1.5 + 2 * k), color, .5 + .4 * k);
    for (let i = 0; i < 14; i++) {
      const a = i * 2.39996 + t * .7, u = ((i * .618 + t * (1.3 + k * 1.4)) % 1 + 1) % 1, d = r * (.5 + 3.2 * (1 - u)), rot = a + Math.PI;
      spark(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 2 + 2.4 * u * k, color, u * (.45 + .55 * k), rot);
    }
    g.strokeStyle = '#ffffff'; g.lineWidth = 1; for (let i = 0; i < 2; i++) { const u = (t * 2.2 + i * .5) % 1; g.globalAlpha = u * k * .8; g.beginPath(); g.arc(x, y, r * (2.6 - 2.1 * u), 0, TAU); g.stroke(); } g.globalAlpha = 1;
    const q = r * (.2 + .65 * k) * (1 + .09 * Math.sin(t * 43));
    glow(g, x, y, q * 2.1, q * 2.1, color, 1); glow(g, x, y, q * 1.4, q * 1.4, '#ffffff', 1);
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, q * .55, 0, TAU); g.fill();
    if (k > .45) { const f = (k - .45) / .55; glow(g, x, y, r * (2 + 5 * f), Math.max(1.5, r * .13), mixHex(color, '#ffffff', .55), f); }
    g.restore();
  }
  function danger(g, m, k, t, hit) {
    g.save();
    const trace = (grow = 1) => {
      g.beginPath();
      if (m.shape === 'circle') g.arc(m.x, m.y, m.r * grow, 0, TAU);
      else if (m.shape === 'cone') { g.moveTo(m.x, m.y); g.arc(m.x, m.y, m.r * grow, m.ang - m.spread / 2, m.ang + m.spread / 2); g.closePath(); }
      else { const a = Math.atan2(m.y2 - m.y1, m.x2 - m.x1), nx = -Math.sin(a) * m.w / 2 * grow, ny = Math.cos(a) * m.w / 2 * grow; g.moveTo(m.x1 + nx, m.y1 + ny); g.lineTo(m.x2 + nx, m.y2 + ny); g.lineTo(m.x2 - nx, m.y2 - ny); g.lineTo(m.x1 - nx, m.y1 - ny); g.closePath(); }
    };
    g.lineJoin = 'round';
    if (hit) { trace(); g.globalAlpha = .75; g.fillStyle = '#fff4ee'; g.fill(); g.globalAlpha = 1; g.strokeStyle = '#ff2448'; g.lineWidth = 8; g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; g.stroke(); g.restore(); return; }
    trace(); g.globalAlpha = .2 + .14 * k; g.fillStyle = '#d8002e'; g.fill();
    // scan lines sweeping inside the zone
    g.save(); trace(); g.clip(); g.globalAlpha = .22 + .2 * k; g.strokeStyle = '#ff6478'; g.lineWidth = 3; const off = (t * 34) % 14; g.beginPath(); for (let v = -740 + off; v < 1200; v += 14) { g.moveTo(-20, v); g.lineTo(500, v + 520); } g.stroke(); g.restore();
    // the countdown: a solid fill that meets the edge on impact
    g.beginPath(); if (m.shape === 'circle') g.arc(m.x, m.y, m.r * k, 0, TAU); else if (m.shape === 'cone') { g.moveTo(m.x, m.y); g.arc(m.x, m.y, m.r * k, m.ang - m.spread / 2, m.ang + m.spread / 2); } else { const a = Math.atan2(m.y2 - m.y1, m.x2 - m.x1), nx = -Math.sin(a) * m.w / 2, ny = Math.cos(a) * m.w / 2, ex = lerp(m.x1, m.x2, k), ey = lerp(m.y1, m.y2, k); g.moveTo(m.x1 + nx, m.y1 + ny); g.lineTo(ex + nx, ey + ny); g.lineTo(ex - nx, ey - ny); g.lineTo(m.x1 - nx, m.y1 - ny); g.closePath(); }
    g.globalAlpha = .22 + .2 * k; g.fillStyle = '#ff3a4e'; g.fill(); g.globalAlpha = .9; g.strokeStyle = '#ffd0d6'; g.lineWidth = 1.2; g.stroke();
    trace(); g.globalAlpha = .75; g.strokeStyle = '#14010a'; g.lineWidth = 6; g.stroke(); g.globalAlpha = 1; g.strokeStyle = '#ff2448'; g.lineWidth = 3; g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 1.2; g.setLineDash([14, 10]); g.lineDashOffset = -t * (30 + 90 * k); g.globalAlpha = .5 + .5 * k; g.stroke(); g.setLineDash([]);
    g.restore();
  }
  function ring(g, x, y, r, color, k) {
    if (k <= 0 || r <= 1) return;
    g.save(); const a = Math.min(1, k * 1.3), w = 2 + 13 * k;
    const inner = Math.max(0, r - w * 2), grd = g.createRadialGradient(x, y, inner, x, y, r + 3);
    grd.addColorStop(0, rgba(color, 0)); grd.addColorStop(.45, rgba(color, .16 * a)); grd.addColorStop(.72, `rgba(8,12,24,${.3 * a})`); grd.addColorStop(.86, rgba(mixHex(color, '#ffffff', .65), .85 * a)); grd.addColorStop(.93, rgba(color, .5 * a)); grd.addColorStop(1, rgba(color, 0));
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r + 3, 0, TAU); g.arc(x, y, inner, 0, TAU, true); g.fill();
    g.lineWidth = 1; g.globalAlpha = a * .7; g.strokeStyle = '#7fe4ff'; g.beginPath(); g.arc(x - 1.6, y, r, 0, TAU); g.stroke(); g.strokeStyle = '#ff9a8a'; g.beginPath(); g.arc(x + 1.6, y, r, 0, TAU); g.stroke();
    g.restore();
  }
  const jet = f => memo('j' + f, () => {
    const c = mkCanvas(48, 160), g = ctx2(c), r = rng(70 + f);
    const plume = (w, len, stops) => { const l = g.createLinearGradient(0, 8, 0, 8 + len); for (const [at, col] of stops) l.addColorStop(at, col); g.fillStyle = l; g.beginPath(); g.moveTo(24 - w, 8); g.bezierCurveTo(24 - w * 1.25, len * .3, 24 - w * .35, len * .75, 24, 8 + len); g.bezierCurveTo(24 + w * .35, len * .75, 24 + w * 1.25, len * .3, 24 + w, 8); g.closePath(); g.fill(); };
    g.drawImage(soft('#2f8cff'), 0, -6, 48, 96);
    plume(13, 140 + r() * 10, [[0, 'rgba(70,170,255,.95)'], [.4, 'rgba(50,110,255,.6)'], [1, 'rgba(80,60,255,0)']]);
    plume(8, 104 + r() * 10, [[0, 'rgba(240,252,255,1)'], [.5, 'rgba(120,220,255,.85)'], [1, 'rgba(60,140,255,0)']]);
    for (let i = 0; i < 4; i++) { const y = 30 + i * 22 + (f % 3) * 2, s = 1 - i * .18; g.fillStyle = `rgba(255,255,255,${.95 - i * .18})`; g.beginPath(); g.moveTo(24, y - 9 * s); g.lineTo(24 + 6.5 * s, y); g.lineTo(24, y + 9 * s); g.lineTo(24 - 6.5 * s, y); g.closePath(); g.fill(); }
    g.drawImage(soft('#ffffff'), 10, -6, 28, 28);
    return c;
  });
  function flame(g, x, y, size, t) {
    const f = Math.floor(Math.abs(t) * 28) % 6, l = size * (1.7 + .14 * Math.sin(t * 63) + .08 * Math.sin(t * 101)), w = Math.max(5, size * .7);
    g.drawImage(jet(f), x - w / 2, y - l * .05, w, l);
  }
  const bubble = r => memo('sh' + r, () => {
    const s = Math.ceil(r + 6) * 2, c = mkCanvas(s * 2, s * 2), g = ctx2(c); g.scale(2, 2); g.translate(s / 2, s / 2);
    const hex = g.createRadialGradient(0, 0, r * .35, 0, 0, r); hex.addColorStop(0, 'rgba(110,220,255,0)'); hex.addColorStop(.62, 'rgba(110,220,255,.16)'); hex.addColorStop(1, 'rgba(190,245,255,.95)');
    g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip(); g.strokeStyle = hex; g.lineWidth = .9;
    const a = 7; g.beginPath(); for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const x = i * a * 1.5, y = (j + (i & 1) * .5) * a * Math.sqrt(3); if (Math.hypot(x, y) > r + a) continue; const d = Math.hypot(x, y) / r, q = 1 + .12 * d * d; for (let k = 0; k <= 6; k++) { const an = k / 6 * TAU; g[k ? 'lineTo' : 'moveTo']((x + Math.cos(an) * a) * q, (y + Math.sin(an) * a) * q); } } g.stroke(); g.restore();
    const fr = g.createRadialGradient(0, 0, r * .6, 0, 0, r + 4); fr.addColorStop(0, 'rgba(60,170,255,0)'); fr.addColorStop(.68, 'rgba(70,190,255,.2)'); fr.addColorStop(.82, 'rgba(170,240,255,.75)'); fr.addColorStop(1, 'rgba(60,160,255,0)');
    g.fillStyle = fr; g.beginPath(); g.arc(0, 0, r + 4, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.6; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, r - 4, 3.5, 4.5); g.stroke(); g.beginPath(); g.arc(0, 0, r - 4, .5, .9); g.stroke();
    return { c, s };
  });
  function shield(g, x, y, r, k, t) {
    const b = bubble(Math.round(r)), a = g.globalAlpha, q = 1 + Math.sin(t * 5) * .015;
    g.globalAlpha = a * (.25 + .7 * clamp(k)); g.drawImage(b.c, x - b.s * q / 2, y - b.s * q / 2, b.s * q, b.s * q); g.globalAlpha = a;
    const u = (t * .7) % 1, yy = y - r + u * r * 2, hw = Math.sqrt(Math.max(0, r * r - (yy - y) * (yy - y)));
    if (hw > 3) glow(g, x, yy, hw, 2.2, '#c8f6ff', .7 * clamp(k));
  }

  // =====================================================================
  // WEATHER: dust motes, spray, embers, snow, ash, in three depths
  // =====================================================================
  const RAND = (() => { const r = rng(2024); return Array.from({ length: 600 }, () => r()); })();
  const flake = color => memo('f' + color, () => { const c = mkCanvas(32, 32), g = ctx2(c), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, rgba(color, 1)); r.addColorStop(.35, rgba(color, .9)); r.addColorStop(1, rgba(color, 0)); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return c; });
  function weather(g, i, t) {
    const [kind, col, n] = [['dust', '#d8b890', 30], ['rain', '#bfe0ff', 38], ['dust', '#ffb080', 34], ['mote', '#9dffd8', 26], ['snow', '#eaf6ff', 40], ['ember', '#ff8a2a', 36], ['mote', '#ffe2c0', 22], ['star', '#bfe0ff', 24], ['mote', '#ffc860', 30], ['data', '#5fe0ff', 22]][i];
    const img = flake(col), alpha = g.globalAlpha;
    for (let k = 0; k < n; k++) {
      const a = RAND[k * 5 + i * 3], b = RAND[k * 7 + 100 + i], c = RAND[k * 11 + 200], near = k % 9 === 0, z = near ? 2.6 : .5 + c; // a few large soft ones close to the lens
      let x = a * 540 - 30, y, s = (1 + c * 1.6) * (near ? 3.2 : 1);
      const fall = v => (b * 780 + t * v * z) % 780 - 30;
      if (kind === 'rain') { y = fall(520); x = ((x - t * 60 * z) % 540 + 540) % 540 - 30; g.globalAlpha = near ? .14 : .1 + c * .2; g.drawImage(img, x, y, 1.6 * (near ? 2 : 1), 18 * z); continue; }
      if (kind === 'data') { y = fall(110); g.globalAlpha = .18 + .3 * c; g.drawImage(img, Math.round(x / 30) * 30 - 1.5, y, 3, 20 * z); continue; }
      if (kind === 'ember') { y = 750 - fall(48) - 30; x += Math.sin(t * (1 + c) + k) * 20; g.globalAlpha = (near ? .3 : .55 + .4 * Math.abs(Math.sin(t * 3 + k * 2))); g.drawImage(img, x - s * 1.6, y - s * 2.4, s * 3.2, s * 4.8); continue; }
      if (kind === 'snow') { y = fall(48); x += Math.sin(t * .8 + k) * 20; g.globalAlpha = near ? .3 : .4 + c * .4; }
      else if (kind === 'star') { y = fall(60); g.globalAlpha = .25 + c * .4; s *= .7; }
      else if (kind === 'dust') { y = fall(70); x = ((x + t * 26 * z) % 540 + 540) % 540 - 30; g.globalAlpha = near ? .14 : .14 + c * .2; g.drawImage(img, x - s * 2, y - s, s * 4, s * 2); continue; }
      else { y = fall(22); x += Math.sin(t * .6 + k * 3) * 26; g.globalAlpha = (near ? .16 : .2 + c * .35) * (.65 + .35 * Math.sin(t * 2 + k)); }
      g.drawImage(img, x - s * 1.5, y - s * 1.5, s * 3, s * 3);
    }
    g.globalAlpha = alpha;
  }

  // =====================================================================
  // HUD: thin type on dark glass
  // =====================================================================
  const rrect = (g, x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const PIPS = { hull: '#ff5a5f', bomb: '#ffb347', shield: '#6fd8ff', bolt: '#ffcf6a', pixel: '#ff6fae' };
  const pipIcon = (kind, size, full) => memo('p' + kind + size + full, () => {
    const d = size * 1.7, c = mkCanvas(d * 3, d * 3), g = ctx2(c); g.scale(3, 3); g.translate(d / 2, d / 2); g.scale(size / 20, size / 20); g.lineJoin = 'round';
    const col = PIPS[kind] || '#ffffff';
    const P = a => { for (let i = 0; i < a.length; i += 2) g[i ? 'lineTo' : 'moveTo'](a[i], a[i + 1]); g.closePath(); };
    const path = () => {
      g.beginPath();
      if (kind === 'hull') P([-7, -8.5, 7, -8.5, 9, -2, 0, 9.5, -9, -2]);
      else if (kind === 'bomb') { g.arc(0, 0, 7, 0, TAU); }
      else if (kind === 'shield') P([0, -10, 8.5, -5, 8.5, 5, 0, 10, -8.5, 5, -8.5, -5]);
      else if (kind === 'bolt') { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 9, Math.sin(a) * 9); } g.closePath(); g.moveTo(3.4, 0); g.arc(0, 0, 3.4, 0, TAU, true); }
      else { P([-8, -8, -1, -8, -1, -1, -8, -1]); P([1, -8, 8, -8, 8, -1, 1, -1]); P([-8, 1, -1, 1, -1, 8, -8, 8]); P([1, 1, 8, 1, 8, 8, 1, 8]); }
    };
    path(); g.strokeStyle = 'rgba(4,7,12,.85)'; g.lineWidth = 3.6; g.stroke();
    path();
    if (full) { const l = g.createLinearGradient(0, -10, 0, 10); l.addColorStop(0, mixHex(col, '#ffffff', .65)); l.addColorStop(1, col); g.shadowColor = col; g.shadowBlur = 12; g.fillStyle = l; g.fill(); g.shadowBlur = 0; if (kind === 'bomb') { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, 2.6, 0, TAU); g.fill(); g.strokeStyle = col; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 9.6, 0, TAU); g.stroke(); } }
    else { g.fillStyle = 'rgba(14,20,30,.6)'; g.fill(); g.strokeStyle = 'rgba(214,226,240,.5)'; g.lineWidth = 1.3; g.stroke(); }
    return { c, d };
  });
  const hud = {
    text(g, str, x, y, size, align = 'left', color = '#fff') {
      g.save(); g.font = `${size < 14 ? 600 : size < 22 ? 500 : 400} ${size * 1.04}px ${DISP}`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
      if ('letterSpacing' in g) g.letterSpacing = (size * (size < 22 ? .045 : .08)) + 'px';
      g.strokeStyle = 'rgba(3,6,12,.3)'; g.lineWidth = Math.max(5.5, size * .34); g.strokeText(str, x, y + .8);
      g.strokeStyle = 'rgba(4,7,14,.86)'; g.lineWidth = Math.max(2.6, size * .15); g.strokeText(str, x, y);
      g.fillStyle = color; g.fillText(str, x, y); g.restore();
    },
    bar(g, x, y, w, h, frac, color) {
      const f = clamp(frac);
      g.save(); g.fillStyle = 'rgba(4,8,15,.72)'; rrect(g, x - 1.5, y - 1.5, w + 3, h + 3, 2.5); g.fill(); g.fillStyle = 'rgba(210,226,245,.16)'; g.fillRect(x, y, w, h);
      if (f > 0) {
        const fw = Math.max(1.5, w * f), l = g.createLinearGradient(x, 0, x + fw, 0); l.addColorStop(0, mixHex(color, '#080c18', .25)); l.addColorStop(1, mixHex(color, '#ffffff', .25));
        g.fillStyle = l; g.fillRect(x, y, fw, h); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x, y, fw, Math.max(.7, h * .18));
        glow(g, x + fw, y + h / 2, h * 1.6 + 2, h * 1.4 + 1, mixHex(color, '#ffffff', .4), .9); g.fillStyle = '#ffffff'; g.fillRect(x + fw - 1.2, y - 1.5, 1.6, h + 3);
      }
      g.restore();
    },
    pip(g, x, y, size, kind, full) { const p = pipIcon(kind, size, !!full); g.imageSmoothingEnabled = true; g.drawImage(p.c, x - p.d / 2, y - p.d / 2, p.d, p.d); },
    panel(g, x, y, w, h) {
      g.save(); const l = g.createLinearGradient(x, y, x, y + h); l.addColorStop(0, 'rgba(20,28,42,.72)'); l.addColorStop(1, 'rgba(6,9,16,.8)');
      rrect(g, x, y, w, h, 4); g.fillStyle = l; g.fill(); g.strokeStyle = 'rgba(215,230,250,.16)'; g.lineWidth = 1; g.stroke();
      const e = g.createLinearGradient(x, 0, x + w, 0); e.addColorStop(0, 'rgba(255,255,255,0)'); e.addColorStop(.5, 'rgba(255,240,220,.55)'); e.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = e; g.fillRect(x + 3, y, w - 6, 1);
      g.restore();
    }
  };

  // =====================================================================
  // WORLD: the live ground does the work; this is the still for the shop
  // =====================================================================
  const shots = new Map();
  function worldShot(i) {
    if (!has()) return ERAS[4].world(i).base;
    let c = shots.get(i); if (c) return c;
    const scroll = 620, r = GL3.render({ style, items: WORLD3.items(i, scroll, 1), world: { theme: i, scroll, shift: 0 }, view: [8, 4, 448, 840], scale: .75, t: 1.3, clear: [0, 0, 0, 1] });
    if (!r) return ERAS[4].world(i).base;
    c = mkCanvas(r.w, r.h); ctx2(c).drawImage(r.canvas, 0, 0, r.w, r.h, 0, 0, r.w, r.h); shots.set(i, c); return c;
  }
  const world = i => has() ? { base: worldShot(i), over: null, light: false } : ERAS[4].world(i);

  // =====================================================================
  // TITLE: key art. The mech large in 3D against a burning horizon, the Omega Build looming in the haze
  // =====================================================================
  const titles = new Map();
  const MECH_PX = 72; // model height
  const posed = (name, t) => RIGS[name] ? RIG.pose({ model: name, seed: 0, lean: 0, lx: -.3, ly: 1, time: t, acts: [] }, t) : null;
  function titleArt(w, h, dpr) {
    const key = w + 'x' + h + 'x' + dpr; let art = titles.get(key); if (art) return art;
    const wide = w > h * .95, hx = wide ? w * .7 : w * .54, hy = wide ? h * .54 : h * .345;
    const mh = wide ? Math.min(h * .74, w * .42) : Math.min(h * .4, w * .8);
    const horizon = wide ? h * .74 : h * .53, res = Math.min(2, dpr, 1500 / Math.max(w, h)), rand = rng(88);
    const sky = mkCanvas(w * res, h * res), g = sky.getContext('2d', { alpha: false }); g.scale(res, res);
    let l = g.createLinearGradient(0, 0, 0, horizon); l.addColorStop(0, '#04060d'); l.addColorStop(.45, '#0c1426'); l.addColorStop(.78, '#2a2a40'); l.addColorStop(.93, '#8a4a38'); l.addColorStop(1, '#e8945a'); g.fillStyle = l; g.fillRect(0, 0, w, horizon + 2);
    for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(210,228,255,${.15 + rand() * .5})`; const s = rand() < .94 ? .9 : 1.8; g.fillRect(rand() * w, rand() * horizon * .6, s, s); }
    const unit = mh / MECH_PX, bx = hx - mh * (wide ? .34 : .06), by = hy - mh * (wide ? .25 : .34);
    glow(g, bx, horizon - mh * .25, mh * 1.35, mh * .85, '#ff8a42', .75); glow(g, bx + mh * .1, horizon - mh * .2, mh * .55, mh * .38, '#ffd9a0', .8);
    // cloud banks lit from below
    for (let i = 0; i < 70; i++) { const x = rand() * w * 1.2 - w * .1, y = horizon * (.35 + rand() * .58), s = mh * (.08 + rand() * .2), near = 1 - Math.min(1, Math.hypot((x - bx) / (mh * 1.3), (y - horizon) / (mh * .8))); glow(g, x, y, s * 2.6, s * .55, '#070a14', .5); glow(g, x, y + s * .3, s * 1.8, s * .16, near > .3 ? '#ffa262' : '#4a5a86', .18 + near * .55); }
    // ruined skyline in two depths
    for (let d = 0; d < 2; d++) {
      g.fillStyle = d ? '#0c0e18' : '#33273a';
      let x = -20; while (x < w + 20) { const bw = 8 + rand() * 30, bh = (d ? .035 : .075) * h * (.3 + rand() * rand() * 2.2); g.beginPath(); g.moveTo(x, horizon + 4); g.lineTo(x, horizon - bh); g.lineTo(x + bw * .6, horizon - bh - rand() * 7); g.lineTo(x + bw, horizon - bh * (.8 + rand() * .2)); g.lineTo(x + bw, horizon + 4); g.fill(); if (rand() < .4) { g.fillStyle = 'rgba(255,180,100,.55)'; g.fillRect(x + bw * rand(), horizon - bh * rand(), 1.5, 1.5); g.fillStyle = d ? '#0c0e18' : '#33273a'; } x += bw + rand() * (d ? 20 : 5); }
      glow(g, bx, horizon, mh * 1.2, mh * .1, '#ff9a5a', .55 - d * .25);
    }
    // wet ground with reflected fire
    l = g.createLinearGradient(0, horizon, 0, h); l.addColorStop(0, '#1b1620'); l.addColorStop(.25, '#0b0d16'); l.addColorStop(1, '#03050a'); g.fillStyle = l; g.fillRect(0, horizon, w, h - horizon);
    for (let i = 0; i < 150; i++) { const k = rand() * rand(), y = horizon + 2 + k * (h - horizon), x = bx + (rand() - .5) * mh * (.5 + k * 3.4), near = 1 - Math.min(1, Math.abs(x - bx) / (mh * 1.4)); glow(g, x, y, mh * (.02 + k * .13), 1 + k * 2.4, rand() < .75 ? '#ff9a52' : '#5fb8ff', near * (.75 - k * .4)); }
    for (let i = 0; i < 46; i++) { const k = rand(), y = horizon + k * k * (h - horizon); g.fillStyle = `rgba(2,3,8,${.35 + rand() * .4})`; g.beginPath(); g.ellipse(rand() * w, y, mh * (.03 + k * .2), 1.5 + k * 7, 0, 0, TAU); g.fill(); }

    // the boss: one 3D picture, sunk into the haze
    let boss = null;
    if (has()) {
      const name = 'boss_omega', box = MODELS[name].box, bw = box[2] - box[0] + 60, bh = box[3] - box[1] + 60, want = wide ? Math.min(w * .66, h * 1.2) : Math.min(w * 1.18, h * .56), k = want / bw;
      const r = GL3.render({ style, items: GL3.pose(name, 0, 0, posed(name, 1), { tint: [.34, .34, .46], glow: 0, rx: .2 }), view: [-bw / 2, -bh / 2, bw, bh], scale: Math.min(2.4, k * res), t: 1, theme: 7, eye: [0, 420] });
      if (r) {
        const c = mkCanvas(r.w, r.h), q = ctx2(c); q.drawImage(r.canvas, 0, 0, r.w, r.h, 0, 0, r.w, r.h);
        q.globalCompositeOperation = 'source-atop';
        let f = q.createLinearGradient(0, 0, 0, r.h); f.addColorStop(0, 'rgba(8,11,24,.62)'); f.addColorStop(.55, 'rgba(34,22,40,.6)'); f.addColorStop(1, 'rgba(176,92,58,.9)'); q.fillStyle = f; q.fillRect(0, 0, r.w, r.h);
        boss = { c, w: want, h: want * bh / bw, x: bx - want / 2, y: by - want * bh / bw / 2 };
      }
    }
    // front shade so the words read
    const shade = mkCanvas(w * res, h * res), q = ctx2(shade); q.scale(res, res);
    let v = q.createRadialGradient(wide ? 0 : w * .2, h, 0, wide ? 0 : w * .2, h, Math.max(w, h) * (wide ? .72 : .6)); v.addColorStop(0, 'rgba(2,3,8,.9)'); v.addColorStop(.6, 'rgba(2,3,8,.5)'); v.addColorStop(1, 'rgba(2,3,8,0)'); q.fillStyle = v; q.fillRect(0, 0, w, h);
    v = q.createRadialGradient(w / 2, h * .45, Math.min(w, h) * .35, w / 2, h / 2, Math.hypot(w, h) * .62); v.addColorStop(0, 'rgba(2,3,8,0)'); v.addColorStop(1, 'rgba(2,3,8,.75)'); q.fillStyle = v; q.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 90; i++) { q.fillStyle = rand() < .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.06)'; q.fillRect(rand() * w, rand() * h, 1, 1); }
    art = { sky, boss, shade, wide, hx, hy, mh, horizon, bx, by, unit };
    if (titles.size > 1) titles.clear(); titles.set(key, art); return art;
  }
  function title(g, w, h, t) {
    if (!has()) return ERAS[4].title(g, w, h, t);
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const dpr = Math.max(1, Math.round(Math.abs(g.getTransform().a) * 4) / 4), a = titleArt(w, h, dpr), mh = a.mh, push = Math.sin(t * .13);
    g.save(); g.imageSmoothingEnabled = true;
    g.drawImage(a.sky, 0, 0, w, h);
    // light shafts from behind the giant
    g.save(); g.translate(a.bx, a.horizon - mh * .2);
    for (let i = 0; i < 9; i++) { const an = -Math.PI / 2 + (i - 4) * .3 + Math.sin(t * .11 + i * 2.1) * .07, len = Math.max(w, h) * .9, sp = .035 + .03 * RAND[i]; const l = g.createLinearGradient(0, 0, Math.cos(an) * len, Math.sin(an) * len); l.addColorStop(0, 'rgba(255,178,110,.2)'); l.addColorStop(1, 'rgba(255,178,110,0)'); g.fillStyle = l; g.globalAlpha = .55 + .45 * Math.sin(t * .4 + i * 4); g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(an - sp) * len, Math.sin(an - sp) * len); g.lineTo(Math.cos(an + sp) * len, Math.sin(an + sp) * len); g.fill(); }
    g.restore();
    if (a.boss) { const b = a.boss, z = 1 + push * .012, bob = Math.sin(t * .5) * mh * .008; g.drawImage(b.c, b.x - b.w * (z - 1) / 2 - push * mh * .012, b.y - b.h * (z - 1) / 2 + bob, b.w * z, b.h * z);
      // its eye
      const ex = b.x + b.w / 2 - push * mh * .012, ey = b.y + b.h * .5 + bob; glow(g, ex, ey, mh * .12, mh * .12, '#ff3fb0', .5 + .15 * Math.sin(t * 2.6)); glow(g, ex, ey, mh * .28, mh * .006, '#ff9ad8', .8); }
    // haze drifting between them
    for (let i = 0; i < 14; i++) { const x = ((RAND[i + 20] * (w + mh) + t * (8 + RAND[i + 40] * 18)) % (w + mh)) - mh / 2, y = a.horizon - mh * (RAND[i + 60] * .42 - .06); glow(g, x, y, mh * (.34 + RAND[i] * .3), mh * (.05 + RAND[i + 80] * .07), i % 3 ? '#5a3a48' : '#d8845a', .5); }
    // enemy fire streaking past, far off
    const cols = [BULLET_COLORS.pink, BULLET_COLORS.orange, BULLET_COLORS.violet];
    for (let i = 0; i < 15; i++) {
      const k = (RAND[i * 3 + 100] + t * (.03 + RAND[i + 130] * .04)) % 1, an = TAU * (.02 + RAND[i * 5 + 150] * .96), d = mh * (.36 + k * 1.1);
      const x = a.bx + Math.cos(an) * d * 1.15, y = a.by + Math.sin(an) * d * .75, s = bullet(i % 3 ? 'orb' : 'needle', cols[i % 3]), z = .55 + k * 1.1;
      g.save(); g.translate(x, y); g.rotate(an + Math.PI / 2); g.globalAlpha = Math.min(1, k * 5, (1 - k) * 4) * .9; g.drawImage(s.frames[i % 6], -s.w * z / 2, -s.h * z / 2, s.w * z, s.h * z); g.restore();
    }
    // the hero
    const cx = a.hx + push * mh * .014, cy = a.hy + Math.sin(t * .9) * mh * .012, K = 6, u = mh / (MECH_PX * K) * (1 + push * .02);
    glow(g, cx + mh * .1, cy - mh * .05, mh * .55, mh * .68, '#ff8a3a', .5); glow(g, cx - mh * .3, cy + mh * .1, mh * .3, mh * .42, '#3f9aff', .35);
    const ry = -.36 + Math.sin(t * .21) * .13, rot = -.055 + Math.sin(t * .33) * .012;
    const vw = 620, vh = 620, eye = [0, 520];
    // where a model point lands, for flames and flares drawn in 2D
    const R = GL3.M4.trs(0, 0, 0, rot, -.12, ry, K, K, K), at = (x, y, z = 0) => { const X = R[0] * x + R[4] * y + R[8] * z, Y = R[1] * x + R[5] * y + R[9] * z, Z = R[2] * x + R[6] * y + R[10] * z, q = (1100 - Z) / 1100; return [cx + (eye[0] + (X - eye[0]) / q) * u, cy + (eye[1] + (Y - eye[1]) / q) * u]; };
    const thr = MODELS.mech.thrusters || [[-8.5, 36], [8.5, 36]];
    for (const [x, y] of thr) { const [px, py] = at(x, y - 1); flame(g, px, py, mh * .2, t + x); glow(g, px, py + mh * .07, mh * .11, mh * .17, '#49b8ff', .6); }
    const r = GL3.render({ style, items: GL3.pose('mech', 0, 0, posed('mech', t), { scale: K, ry, rx: -.12, rot }), view: [-vw / 2, -vh / 2, vw, vh], scale: Math.min(2.4, u * dpr), t, theme: 7, eye, lights: [{ x: 290, y: -150, z: -40, r: 520, c: [1.1, .45, .14] }, { x: -310, y: 160, z: 70, r: 500, c: [.06, .2, .5] }, { x: 0, y: 320, z: 50, r: 270, c: [.12, .38, .8] }] });
    if (r) {
      // its reflection in the wet ground, then the machine itself
      const foot = cy + mh * .56; g.save(); g.globalAlpha = .16; g.translate(0, foot * 2); g.scale(1, -1); g.drawImage(r.canvas, 0, 0, r.w, r.h, cx - vw * u / 2, cy - vh * u / 2, vw * u, vh * u); g.restore();
      g.drawImage(r.canvas, 0, 0, r.w, r.h, cx - vw * u / 2, cy - vh * u / 2, vw * u, vh * u);
    }
    for (const [x, y] of [[0, -1]]) { const [px, py] = at(x, y, 14); glow(g, px, py, mh * .09, mh * .09, '#39e5ff', .5 + .15 * Math.sin(t * 2.4)); glow(g, px, py, mh * .32, mh * .005, '#bdf4ff', .75); }
    // foreground smoke and embers, some out of focus
    for (let i = 0; i < 8; i++) { const x = ((RAND[i + 200] * (w * 1.4) - t * (10 + RAND[i] * 14)) % (w * 1.4) + w * 1.4) % (w * 1.4) - w * .2; glow(g, x, h - mh * RAND[i + 220] * .16, mh * (.4 + RAND[i + 230] * .3), mh * .11, '#10101c', .75); }
    for (let i = 0; i < 70; i++) {
      const p = RAND[i + 300], q = RAND[i + 380], s = RAND[i + 460], big = i % 13 === 0;
      const x = ((p * w + Math.sin(t * (.4 + s) + i) * 32 + t * 14 * s) % w + w) % w, y = h - (q * h + t * (16 + s * 46)) % h, z = big ? 9 + s * 9 : 1 + s * s * 3.4;
      glow(g, x, y, z, z * 1.4, s > .75 ? '#ffe0b0' : '#ff8438', big ? .35 : .45 + .5 * Math.abs(Math.sin(t * 2.4 + i)));
    }
    g.drawImage(a.shade, 0, 0, w, h);
    g.restore();
  }

  // hit flashes are mixed in linear light, where white is far stronger than on screen: ease them off
  const stage = GL3.live(style), live = { ...stage, add: (n, x, y, p, o) => stage.add(n, x, y, p, o && o.flash ? { ...o, flash: [o.flash[0], o.flash[1], o.flash[2], o.flash[3] * o.flash[3] * .9 + o.flash[3] * .12] } : o) }, liveWorld = GL3.world(style);
  ERAS[6] = {
    name: 'Remake', px: .5, smoothWorld: true,
    fonts: ['400 16px "Jost"', '500 16px "Jost"', '600 16px "Jost"'],
    fontUrl: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Jost:wght@300;400;500;600&display=swap',
    sprite, live, liveWorld, warmWorld: () => GL3.warm(style), world, worldShot,
    bullet, boom, spark, beam, bolt, telegraph, charge, danger, ring, flame, shield, weather, title, hud
  };
}
