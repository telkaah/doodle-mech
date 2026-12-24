// Era 7, black ink. The pencil doodle of the first era redrawn by a master, reversed: a black world, white brush, red only for what matters.
// Rules: ground stays under a third of full white; enemies are black shapes cut out by light; the player is the one white shape; enemy fire is the only colour.
{
  const BLK = '#07070a', PAP = '#f6f2e8', RED = '#ea1f2c', GREY = '#8b8882';
  const HEAD = '"Zen Antique", "Times New Roman", serif', BODY = '"Zen Kaku Gothic New", "Helvetica Neue", Arial, sans-serif';

  // ------------------------------------------------------------------ 3D style
  const glsl = `
const vec3 BLK = vec3(.027,.027,.038), PAP = vec3(.965,.95,.91), RED = vec3(.92,.11,.16);
const vec2 L2 = vec2(-.6,-.8);                                    // the one lamp: high, from the upper left
float dryb(vec2 p, float a, float len, float gap){ float c = cos(a), s = sin(a); return noise(vec2((c*p.x + s*p.y) / len, (c*p.y - s*p.x) / gap)); }
vec3 tint(){                                                      // one muted hue to a place
  if (uTheme == 0) return vec3(.82,.70,.56); if (uTheme == 1) return vec3(.38,.58,.80); if (uTheme == 2) return vec3(.84,.55,.46); if (uTheme == 3) return vec3(.50,.68,.66); if (uTheme == 4) return vec3(.62,.76,.86);
  if (uTheme == 5) return vec3(.98,.56,.28); if (uTheme == 6) return vec3(.54,.59,.86); if (uTheme == 7) return vec3(.70,.57,.80); if (uTheme == 8) return vec3(.74,.67,.46); return vec3(.62,.74,.66); }
// cells: x nearest, y second nearest, zw the nearest one's own number and which way its middle lies
vec4 cells(vec2 p){ vec2 i = floor(p), f = p - i; float a = 9., b = 9., id = 0., an = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), q = g + .15 + .7 * vec2(hash(i + g), hash(i + g + 71.)) - f; float d = length(q); if (d < a) { b = a; a = d; id = hash(i + g + 23.); an = dot(-q / max(d, .001), L2); } else if (d < b) b = d; } return vec4(a, b, id, an); }
// blasts and beams throw hard light: the drawing hidden in the dark shows for a moment
float flare(vec3 p){ float a = 0.; for (int i = 0; i < 8; i++) { if (uL[i].w <= 0.) continue; float k = max(0., 1. - length(uL[i].xy - p.xy) / uL[i].w); a += k * k * max(uLC[i].r, max(uLC[i].g, uLC[i].b)); } return a; }
// where the brush has touched the page at all. Most of it never does.
float seen(vec2 w){ float n = noise(w / vec2(150., 200.) + float(uTheme) * 9.) * .68 + noise(w / 57. + 5.) * .32; return smoothstep(.47, .62, n + smoothstep(70., 230., abs(w.x - 240.)) * .2 - .07); }

vec4 scenery(Surf s){
  vec2 m = s.m.xy + s.m.z * vec2(.3, .8); float d = dryb(m, .7 + s.seed * 1.5, 22., 2.1);
  float turn = dot(s.n.xy, L2) / (.22 + length(s.n.xy)), f = smoothstep(.35, 1.3, flare(s.p));
  float lit = smoothstep(.44, .56, turn * .8 + (d - .5) * .8 + (uTheme == 3 ? .1 : uTheme == 0 || uTheme == 4 ? .06 : -.04) + f * .12);
  if (uTheme == 2) { float z = s.m.z / 13. + noise(m / 30.) * .8; lit = max(lit * .55, step(abs(fract(z) - .5), .10 + .16 * noise(m / 17. + floor(z) * 9.)) * step(.36, d) * smoothstep(.95, .6, s.n.z) * .8); }   // the canyon is drawn by its layers
  float near = smoothstep(-290., -110., s.p.z);
  vec3 c = BLK * .6;
  if (uTheme < 2) c = mix(c, tint() * (uTheme == 0 ? .25 : .13) * (.7 + .6 * s.seed), step(.95, s.n.z) * step(.34, d));                                                            // flat lids: boxes read as boxes
  c = mix(c, tint() * (.3 + .24 * near), lit * (.72 + .28 * f));
  if (s.glow > .9) c = tint() * (uTheme == 3 ? .3 : uTheme == 5 ? .8 : .55) * mix(.2, .62, smoothstep(.35, .75, d + s.edge * .25));
  return vec4(c, 1);
}
vec4 shade(Surf s, float g){
  if (s.world) return scenery(s);
  bool aide = s.base.r < 0.;                                       // helpers: the same hand, in grey
  vec2 m = s.m.xy; float lum = dot(s.base, vec3(.3,.55,.15)), an = .85 + (s.seed - .5) * 1.1;
  float d = dryb(m + s.seed * 91., an, 19., 1.5) * .72 + dryb(m + 33., an + .06, 7., .75) * .28;
  float turn = dot(s.n.xy, L2), body = dot(m, L2) / (24. + length(m));
  float f = min(1., flare(s.p) * .4);
#ifdef HERO
  float t = 1.1 + turn * .8 + body * .16 + (lum - .5) * .62;       // the hero: white, with a few black shadow shapes
#else
  float t = .40 + turn * .62 + body * .55 + (lum - .45) * .42 + (s.seed - .5) * .2 + f * .16;
#endif
#ifdef HERO
  d = mix(.5, d, .5);
#endif
  float w = smoothstep(.45, .55, t + (d - .5) * .62);
  vec3 c = mix(BLK, PAP, w);
  float back = smoothstep(.45, .75, -turn) * step(.42, d) * (1. - w);   // a grey second light picks the far edge out of the black
  c = mix(c, PAP * .42, back);
  if (s.glow > .5) {
#ifdef HERO
    c = mix(BLK, PAP, smoothstep(.3, .5, s.edge));
#else
    c = mix(RED, mix(BLK, PAP, smoothstep(.42, .55, t + .22 + (d - .5) * .7)), smoothstep(.84, .97, s.edge + (d - .5) * .12));   // red is a rim, never a field
#endif
  }
  if (g > .01) {
    float k = clamp(g, 0., 1.);
#ifdef HERO
    c = mix(c, PAP, k * smoothstep(.2, .6, s.edge));
#else
    float k2 = smoothstep(.25, .95, k), field = smoothstep(.965, .99, s.edge), b = step(1. - k2 * 1.12, 1. - s.edge * .55 + (d - .5) * .5 - .25) * step(.03, k2);
    vec3 hot = mix(RED, PAP, smoothstep(.72, .8, d + k2 * .12) * .9); hot = mix(hot, mix(BLK, RED, step(.56, d)), field);          // big plates only get strokes of it
    c = mix(c, hot, b);
#endif
  }
  if (aide) c = mix(BLK, vec3(.47,.465,.45), smoothstep(.3, .7, c.g));
  return vec4(c, 1);
}

vec4 terrain(Surf s){
  vec2 w = s.m.xy; float h = s.h + (noise(w / 8.) - .5) * 7. + (noise(w / 2.6) - .5) * 2., th = float(uTheme), lv = level();
  float f = smoothstep(.3, 1.2, flare(s.p)), R = clamp(seen(w) + f, 0., 1.), d = dryb(w, .72, 30., 2.4); vec3 T = tint(), c = BLK;
  if (uTheme == 7) {                                               // open space: stars, the lit edge of a dead world, one torn stroke of dust
    vec2 v = w + vec2(0., uScroll * .55), gp = v / 31., id = floor(gp), q = (fract(gp) - .5 - (vec2(hash(id), hash(id + 9.)) - .5) * .7) * 31.; float r = hash(id + 4.);
    c += T * .8 * (1. - smoothstep(.5, 1.2, length(q) - r * .9)) * step(.62, r);
    float n = fbm(v / 210.); c = mix(c, T * .20, smoothstep(.022, .0, abs(n - .5)) * step(.42, dryb(v, .9, 70., 3.4)));
    vec2 o = vec2(w.x - 330., mod(w.y + uScroll * .7 + 500., 1500.) - 760.); float rr = length(o), ang = dot(o / rr, L2), st = dryb(vec2(atan(o.y, o.x) * 330., rr), 0., 60., 3.2);
    if (rr < 330.) { c = BLK * .5; float cres = smoothstep(330. - 120. * max(0., ang) - 6., 330., rr + (st - .5) * 90.) * smoothstep(-.05, .3, ang); c = mix(c, T * .30, smoothstep(.45, .5, cres)); c = mix(c, T * .56, smoothstep(326., 328., rr) * smoothstep(.1, .5, ang + (st - .5) * .6)); }
    return vec4(c * (1. + f), 1);
  }
  if (uTheme == 9) {                                               // the core: flat tiles, etched right-angled lines, pulses running down them
    vec2 g = mod(w + 1., 55.), id = floor((w + 1.) / 55.); float hh = hash(id), l = step(min(g.x, g.y), 2.); c += T * (.035 + .07 * step(.55, hash(floor(id / vec2(2., 3.)) + 5.)));
    float x = g.x - 28.5, y = g.y - 28.5, tr = hh < .55 ? abs(x) : hh < .7 ? abs(y) : hh < .85 ? (y < 0. ? abs(x) : x > 0. ? abs(y) : 9.) : 99.; if (hh >= .7 && hh < .85) tr = min(tr, 9.);
    float run = fract((w.y - uT * 120.) / 330. + hash(vec2(id.x, 3.))); c = mix(c, T * .26, step(tr, 1.3) * step(.3, d)); c = mix(c, T * .72, step(tr, 1.7) * step(run, .10) * step(hh, .55));
    c = mix(c, T * .34, step(abs(length(vec2(x, y)) - 6.), 1.3) * step(.92, hash(id + 31.))); c = mix(c, BLK * .5, l); c = mix(c, T * .30, step(abs(min(g.x, g.y) - 2.6), .6) * R * step(.45, d));
    return vec4(c * (1. + f), 1);
  }
  if (uTheme == 6) {                                               // clouds: scalloped black banks edged by moonlight on a blue night
    vec2 v = w + vec2(uT * 5., 0.);
    c = T * mix(.16, .105, step(.5, noise(w / vec2(160., 60.)) + (dryb(w, .1, 60., 3.) - .5) * .3));
    vec2 gp = v / vec2(66., 44.), i = floor(gp), f0 = fract(gp); vec3 hit = vec3(0.); float br = dryb(v, .7, 26., 2.2);                 // puffs laid from the back to the front, each one covers the last
    for (int y = -2; y <= 2; y++) for (int x = -1; x <= 1; x++) { vec2 g = i + vec2(x, y), cc = (g + .5 + (vec2(hash(g), hash(g + 71.)) - .5) * .8) * vec2(66., 44.); float bank = noise(cc / vec2(230., 170.) + 4.) * .75 + noise(cc / 83.) * .25, rad = 78. * smoothstep(.46, .66, bank) * (.62 + .38 * hash(g + 9.)); vec2 o = v - cc; float l = length(o); if (rad > 12. && l < rad) hit = vec3(1., l - rad, dot(o / max(l, .1), L2)); }
    if (hit.x > .5) { float top = smoothstep(.15, .85, hit.z + (br - .5) * .5); c = BLK * .8; c = mix(c, T * .15, step(-26. * top, hit.y + (br - .5) * 16.) * step(.05, top)); c = mix(c, T * .58, step(-3.4 * top, hit.y) * step(.12, top)); }
    return vec4(c * (1. + f), 1);
  }
  if (uTheme == 4) {                                               // ice: great pale plates, split by black water
    vec4 q = cells((w + (vec2(noise(w / 23.), noise(w / 23. + 40.)) - .5) * 12.) / vec2(150., 175.)), z = cells(w / 47. + 7.); float gap = q.y - q.x, open = .035 + .10 * noise(w / 130. + 3.);
    c = T * (.13 + .07 * q.z); c = mix(c, T * .235, step(.66, dryb(w, .75 + q.z * .5, 90., 5.) * .6 + noise(w / 60. + q.z * 40.) * .4));
    c = mix(c, BLK * 1.5, step(z.y - z.x, .035) * step(.62, noise(w / 80. + 60.)));                                                  // hair cracks
    c = mix(c, T * .60, step(gap, open + .035) * step(.1, q.w) * step(.35, d)); c = mix(c, BLK * .7, step(gap, open));
    return vec4(c * (1. + f * .8), 1);
  }
  if (uTheme == 0) {                                               // yard: grey dust, two wheel ruts, oil
    float mid = w.x - 240. - 38. * sin(w.y / 260.), a = abs(abs(mid) - 46.), tread = step(.42, fract((w.y + (mid > 0. ? 6. : 0.) + abs(a) * .9) / 11.));
    float dust = noise(w / vec2(120., 170.)) * .65 + noise(w / 38.) * .2 + d * .15; c = T * mix(.06, .12, smoothstep(.47, .485, dust));
    c = mix(c, BLK * .8, step(a + (noise(w / 9.) - .5) * 5., 15.) * tread * step(.28, noise(w / 47. + 90.))); c = mix(c, T * .30, step(abs(a - 17.), .9) * step(.52, d) * step(mid * (abs(mid) - 46.), 0.));
    float oil = noise(w / 52. + 200.); c = mix(c, BLK * .6, step(.81, oil)); c = mix(c, T * .40, step(abs(oil - .815), .006) * step(.4, d));
    return vec4(c * (1. + f), 1);
  }
  if (uTheme == 5) {                                               // foundry: cast runners with hard lips, metal carrying slag down them
    float tw = abs(fract(w.y / 760.) * 2. - 1.) * 2. - 1., x = w.x - 240. - clamp(tw * 2.2, -1., 1.) * 118., sl = abs(tw) < .455 ? .80 : 1., b = abs(x) * sl - 40.;
    float row = floor(w.y / 380.), fy = mod(w.y, 380.) - 190., arm = max(abs(fy) - 20., (mod(row, 2.) < 1. ? -x : x) > 0. ? -1. : 99.), e = min(b, arm); bool side = arm < b; float edge = e + (noise(w / 7.) - .5) * 2.;
    if (edge < 0.) {
      vec2 fl = side ? vec2((w.x + (mod(row, 2.) < 1. ? -1. : 1.) * uT * -26.) / 58., w.y / 22.) : vec2(x / 25., (w.y - uT * 34.) / 62.); vec4 q = cells(fl);
      vec2 a2 = side ? w.yx : vec2(x, w.y); float go = side ? (mod(row, 2.) < 1. ? -1. : 1.) * uT * 70. : uT * 90., flow = a2.y - go; vec2 warp = vec2(noise(vec2(a2.x / 21., flow / 40.)), noise(vec2(a2.x / 27. + 9., flow / 55. + 4.))) - .5; float run = noise(vec2(a2.x / 23., flow / 52.) + warp * 2.6), mid = smoothstep(-5., -13., edge);
      c = T * .46; c = mix(c, vec3(.62,.19,.06) * .62, step(run, .36)); c = mix(c, T * .74, step(.56, run) * step(.5, mid)); c = mix(c, vec3(1.,.84,.60) * .84, step(.72, run) * step(.5, mid));   // liquid: wide smooth reflections folding into each other, no grain
      c = mix(c, vec3(1.,.84,.60) * .8, step(abs(run - .47 + (noise(w / 11.) - .5) * .02), .010) * step(.5, mid));
      c = mix(c, BLK, step(q.x + (noise(w / 6.) - .5) * .22, .27) * step(q.z, .5)); c = mix(c, T * .7, step(abs(q.x + (noise(w / 6.) - .5) * .22 - .30), .022) * step(q.z, .5) * step(0., q.w));      // chips of slag riding on it
      c = mix(c, BLK * .5, step(-3.5, edge)); return vec4(c * (1. + f * .5), 1);
    }
    c = mix(BLK * .8, T * .05, step(.5, noise(w / 90. + 60.) + (d - .5) * .2)); vec2 pl = mod(w, vec2(96., 124.)); c = mix(c, BLK * .4, step(min(pl.x, pl.y), 1.6));                  // iron floor plates
    c = mix(c, T * .10, step(edge, 9.)); c = mix(c, T * .50, step(abs(edge - 9.), 1.) * step(.34, d)); c = mix(c, T * .13, step(edge, 46. * noise(w / 30.) + 6.) * step(.5, dryb(w, 0., 24., 2.)) * step(9., edge));
    return vec4(c * (1. + f), 1);
  }
  if (uTheme == 8) {                                               // comb: thick and thin walls, the cells are holes
    vec2 q = w / 104., s2 = vec2(1., 1.732), a = mod(q, s2) - s2 * .5, b = mod(q - s2 * .5, s2) - s2 * .5; bool A = dot(a, a) < dot(b, b); vec2 l = A ? a : b, id = A ? floor(q / s2) : floor((q - s2 * .5) / s2) + 40.;
    vec2 e = abs(l); float x = max(e.x, e.x * .5 + e.y * .866), wob = (noise(w / 9.) - .5) * .03; vec2 nn = e.x > e.x * .5 + e.y * .866 ? vec2(sign(l.x), 0) : vec2(sign(l.x) * .5, sign(l.y) * .866);
    float side = dot(-nn, L2), wall = smoothstep(.40, .41, x + wob), thick = .012 + .05 * max(0., side) * (.4 + .9 * noise(w / 26.));
    float cr = hash(id + 3.);
    c = mix(c, T * .055, wall);
    c = mix(c, T * .11, step(.80, cr) * (1. - wall) * smoothstep(.2, .32, .5 - x + (d - .5) * .12));      // a few cells sealed with wax
    float edge = smoothstep(thick + .012, thick, abs(x + wob - .405 + thick * .5)); c = mix(c, T * (.17 + .32 * max(0., side)), edge * max(R, .16) * step(.26 + .25 * (1. - max(0., side)), d));
    return vec4(c, 1);
  }
  if (h < lv) {                                                     // river, sea or melt: the one quiet mid-tone, cut out by black land
    float dp = lv - h, u = uTheme == 3 ? w.x - 240. - 95. * sin(w.y / 400.) - 30. * sin(w.y / 151.) : w.x + 9. * sin(w.y / 45.), sp = 30.;
    float run = noise(vec2(u / 3.1, (w.y - uT * sp) / 64.)) * .7 + noise(vec2(u / 1.3, (w.y - uT * sp) / 38.)) * .3, pool = noise(vec2(u / 34., (w.y - uT * sp * .5) / 120.) + 7.);
    c = T * .16;
    if (uTheme == 1) {                                              // harbour: long swells crossing the screen, each a single pressed arc
      vec2 v = vec2(w.x + 16. * sin(w.y / 70.), w.y + 9. * sin(w.x / 58. + uT * .5) - uT * 9.); float row = floor(v.y / 26.), y = fract(v.y / 26.) * 26. - 13., cx = (v.x + hash(vec2(row, 5.)) * 170.) / 118., cid = floor(cx), u1 = fract(cx), pr = hash(vec2(cid, row));
      float ln = .35 + .6 * pr, on = step(u1, ln) * step(.42, pr), arch = sin(clamp(u1 / ln, 0., 1.) * 3.1416), th2 = arch * (1. + 2.4 * pr);
      c = T * mix(.13, .19, step(.5, noise(w / vec2(170., 90.) + 8.) + (dryb(w, 0., 50., 3.) - .5) * .25)); c = mix(c, BLK, on * step(abs(y - 7. + arch * 5.), th2 * 1.5)); c = mix(c, T * .62, on * step(abs(y + arch * 5.), th2 * .75) * step(.3, d));
      c = mix(c, T * .7, step(dp, 3.2) * step(.35, noise(w / 14. - uT * .3))); return vec4(c * (1. + f * .6), 1);
    }
    if (uTheme == 2) c = T * .09;
    c = mix(c, BLK * 1.6, smoothstep(.44, .5, run) * smoothstep(.55, .42, pool));                      // black undercurrent
    c = mix(c, T * .62, smoothstep(.66, .7, run) * smoothstep(.46, .6, pool) * smoothstep(3., 8., dp));  // light on the skin of it
    c = mix(c, T * .55, (1. - smoothstep(.8, 2.6, abs(dp - 2.2))) * step(.36, noise(w / 12. + 3.)) * step(.3, d));
    c = mix(c, c * 1.9, f * .8);
    return vec4(c, 1);
  }
  float up = dot(s.n.xy, L2), lit = smoothstep(.45, .57, up * 1.15 + (d - .5) * .85 + .02);           // land: only slopes that face the lamp get a stroke
  if (uTheme == 3 || uTheme == 2) c = T * mix(uTheme == 2 ? .13 : .075, uTheme == 2 ? .085 : .045, smoothstep(.5, .52, noise(w / 90. + 60.) + (d - .5) * .2));   // the forest floor is a breath lighter than the trees, so they stand as black shapes
  c = mix(c, T * .36, lit * R * smoothstep(.42, .6, noise(w / 74. + 21.) + f));
  vec2 gp = w / 46., id = floor(gp), q = (fract(gp) - .5 - (vec2(hash(id + 2.), hash(id + 8.)) - .5) * .6) * 46.; float r = hash(id + th * 11.);   // a rare mark: grass or a crack
  if (r > .8) { float px = max(fwidth(w.x), .3), e;
    if (uTheme == 3) { float fan = 9.; for (int i = -1; i < 2; i++) { float k = float(i) * .55, t2 = clamp(-q.y / 11., 0., 1.); fan = min(fan, abs(q.x - k * -q.y * t2) - (1. - t2) * 1.1 + step(11., -q.y) * 9. + step(0., q.y) * 9.); } e = fan; }
    else e = abs(q.y - sin(q.x * .35 + r * 20.) * 3. - q.x * (r - .8) * 4.) - .9 * (1. - abs(q.x) / 14.) + step(14., abs(q.x)) * 9.;
    c = mix(c, T * .42, (1. - smoothstep(0., px * 1.4, e)) * R); }
  return vec4(c, 1);
}
vec4 outline(Surf s){ return vec4(BLK, 1); }`;

  const post = `
const vec3 PAP = vec3(.965,.95,.91), BLK = vec3(.02,.02,.028);
float vn(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
vec4 C(vec2 v){ return col(max(v, uPx)); }
vec4 post(vec2 u, vec4 c){
  if (uOpaque > .5) return vec4(c.rgb, 1);
  vec2 n01 = u / uMax, lp = uView.xy + vec2(n01.x, 1. - n01.y) * uView.zw; float S = max(1., uMax.x / uPx.x / uView.z), T = floor(uT * 10.);
  vec2 b = u + (vec2(vn(lp / 8. + T * 3.7), vn(lp / 8. + 19. + T * 5.3)) - .5) * uPx * S * 1.3;     // the line is redrawn ten times a second
  float wt = S * (.35 + 1.9 * pow(vn(lp / 15. + 2. + T * .13), 1.6)), line = 0., halo = 0.;
  for (int i = 0; i < 8; i++) { float a = float(i) * .7854 + .2; vec2 v = vec2(cos(a), sin(a)); line = max(line, C(b + v * wt * (1. + .5 * dot(v, vec2(.6, -.8))) * uPx).a); halo = max(halo, C(b + v * (wt + S * 4.2) * uPx).a); }
  vec3 rgb = c.a > .001 ? c.rgb / c.a : PAP;
  if (c.a > .5) {                                                   // inside: black line on white, white line on black, both breathing
    vec2 o = uPx * S * (.2 + .6 * vn(lp / 11. + 7.)); vec4 d0 = dat(u), a = dat(b + o), e = dat(b - o), f = dat(b + vec2(-o.x, o.y)), g = dat(b - vec2(-o.x, o.y));
    float k = max(smoothstep(.007, .012, max(abs(a.a - e.a), abs(f.a - g.a))), smoothstep(.0035, .006, max(abs(a.b - e.b), abs(f.b - g.b))) * .75), l = dot(rgb, vec3(.3,.55,.15));
    rgb = mix(rgb, l > .4 || rgb.r > .6 ? BLK : PAP * .8, k * (l > .4 ? .95 : step(.38, vn(lp / 9. + 3.)) * .8));
  }
  line = smoothstep(.1, .6, line) * (1. - c.a); float a = c.a + line; vec3 pm = rgb * c.a + PAP * line;
  halo = smoothstep(.1, .7, halo) * (1. - a) * .94; pm += BLK * halo;                                // a moat of black, so nothing on the ground touches an actor
  return vec4(pm, a + halo);
}`;

  const style = { name: 'black ink', glsl, post, bloom: false, selfShadow: false, shadows: false, outline: 0, sun: [.46, .52], margin: 34 };
  const heroStyle = { ...style, name: 'black ink hero', glsl: '#define HERO 1\n' + glsl, post: post.replace('.95 : step', '.8 : step').replace('.007, .012', '.013, .021').replace('smoothstep(.0035, .006', '0. * smoothstep(.0035, .006').replace('S * 4.2', 'S * 6.5') };
  const ok = () => GL3.ok(), memo = (map, k, make) => { let v = map.get(k); if (v === undefined) map.set(k, v = make()); return v; };

  // ------------------------------------------------------------------ brush tools
  const frame = (w, h, k = 3) => { const c = mkCanvas(w * k, h * k), g = c.getContext('2d'); g.scale(k, k); g.lineJoin = 'round'; g.lineCap = 'round'; return [c, g]; };
  const poly = (g, p, close = true) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); if (close) g.closePath(); };
  const blob = (g, cx, cy, rx, ry, r, j, n = 14) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, k = 1 + (r() - .5) * j; p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); } g.beginPath(); g.moveTo((p[0][0] + p[n - 1][0]) / 2, (p[0][1] + p[n - 1][1]) / 2); for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } g.closePath(); };
  const hsh = n => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
  // one pressed-and-lifted stroke: thin, fat, thin. Leaves the path open for fill or stroke
  const dab = (g, x1, y1, x2, y2, w, belly = .35, bend = 0) => { const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, mx = x1 + dx * belly + nx * bend, my = y1 + dy * belly + ny * bend; g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(mx + nx * w, my + ny * w, x2, y2); g.quadraticCurveTo(mx - nx * w, my - ny * w, x1, y1); g.closePath(); };
  const inkFill = (g, col, edge) => { if (edge) { g.lineWidth = edge * 2; g.strokeStyle = BLK; g.stroke(); } g.fillStyle = col; g.fill(); };
  // a circle in one sweep of a drying brush
  const ensos = new Map();
  const enso = (col, w) => memo(ensos, col + w, () => { const [c, g] = frame(200, 200, 2), r = rng(w * 7 + 3); g.translate(100, 100); g.lineCap = 'butt'; for (let i = 0; i < 26; i++) { const q = (i / 25 - .5) * w, a0 = -.3 + r() * .25 + Math.abs(q / w) * .5, a1 = TAU * (.95 - r() * r() * .5) - Math.abs(q / w) * .8; g.lineWidth = w / 25 * (.7 + r() * .9); g.strokeStyle = col; g.beginPath(); g.arc(q * .15, 0, 88 + q, a0, a1); g.stroke(); if (r() < .5) { const b = a1 + .06 + r() * .2; g.beginPath(); g.arc(q * .15, 0, 88 + q, b, b + r() * .25); g.stroke(); } } return c; });
  const drawEnso = (g, x, y, r, col, w, rot) => { const s = r / 88; g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.drawImage(enso(col, w), -100, -100, 200, 200); g.restore(); };

  // ------------------------------------------------------------------ sprites
  const sprites = new Map(), SPIN = { bolt: 1, bigbolt: 1, pixel: 1, capsule: 1, repair: 1 }, DASH = { shot_pea: [32, 4], shot_tracer: [40, 3.2], shot_pellet: [20, 3.4] };
  const sprite = n => memo(sprites, n, () => {
    if (DASH[n]) { const [l, w] = DASH[n], frames = []; for (let f = 0; f < 4; f++) { const [c, g] = frame(16, l + 8), b = (hsh(f + 3) - .5) * 1.6; g.translate(8, 4); dab(g, 0, 0, b, l, w * (.85 + .3 * hsh(f)), .24, b); inkFill(g, '#fff', 1); g.fillStyle = BLK; dab(g, .3, l * .42, b, l * .95, w * .26, .5, b); g.fill(); frames.push(c); } return { frames, fps: 14, px: .5, smooth: true, w: 16, h: l + 8, ox: 8, oy: 14 }; }
    if (!ok()) return ERAS[0].sprite(n);
    const mine = n === 'mech' || !MODELS[n].boss && /^(bot_|shot_)/.test(n) || SPIN[n], st = mine ? heroStyle : style;
    if (SPIN[n]) return GL3.snap(st, n, { frames: 12, fps: 12, res: 3, tilt: a => [-.25, Math.sin(a * TAU) * .8, 0] });
    const S = GL3.snap(st, n, { frames: n.startsWith('shot_') && !MODELS[n].spin ? 3 : 1, fps: 10, res: n.startsWith('ico_') ? 12 : MODELS[n].boss || n === 'mech' ? 4 : 3 });   // icons and bosses are shown huge in the hangar
    if (n === 'shot_shieldmis') for (const c of S.frames) { const g = c.getContext('2d'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(7,7,10,.5)'; g.fillRect(0, 0, c.width, c.height); }
    return S;
  });

  // ------------------------------------------------------------------ enemy bullets: white heart, one flat loud ring, black cut line
  const bullets = new Map();
  const bullet = (type, color) => memo(bullets, type + color, () => {
    const R = BULLET_TYPES[type], s = R * 3 + 16, frames = [], hot = mixHex(color === '#ff2f7d' ? '#ff36d2' : color, '#ffffff', .12);
    for (let f = 0; f < 3; f++) {
      const [c, g] = frame(s, s, 3), r = rng(hashStr(type) + f * 77); g.translate(s / 2, s / 2);
      const shape = k => {
        if (type === 'needle') { const l = R * 2.2 + k, w = R * .74 + k * .8; g.beginPath(); g.moveTo(0, -l); g.quadraticCurveTo(w * 1.5, l * .1, w * .5, l * .75); g.quadraticCurveTo(0, l * .95, -w * .5, l * .75); g.quadraticCurveTo(-w * 1.5, l * .1, 0, -l); g.closePath(); }
        else if (type === 'shard') { const q = R + k; poly(g, [0, -q * 1.8, q * .98, -q * .1, q * .3, q * 1.3, -q * .3, q * 1.3, -q * .98, -q * .1]); }
        else if (type === 'star') { const p = []; for (let i = 0; i < 10; i++) { const a = -TAU / 4 + i / 10 * TAU + (f - 1) * .1, q = (i % 2 ? R * .74 : R * 1.36) + k; p.push(Math.cos(a) * q, Math.sin(a) * q); } poly(g, p); }
        else blob(g, 0, 0, R + k, R + k, r, .06);
      };
      shape(2.6); g.fillStyle = BLK; g.fill(); shape(.6); g.fillStyle = hot; g.fill();
      g.save(); g.fillStyle = '#fff';
      if (type === 'needle') { g.scale(.5, .64); shape(0); g.fill(); } else if (type === 'shard') { g.scale(.52, .56); shape(0); g.fill(); }
      else if (type === 'ring') { blob(g, 0, 0, R * .66, R * .66, r, .06); g.fillStyle = BLK; g.fill(); blob(g, 0, 0, R * .34, R * .34, r, .08); g.fillStyle = '#fff'; g.fill(); }
      else { const q = type === 'star' ? .58 : .62; blob(g, 0, 0, R * q, R * q, r, .1); g.fill(); }
      g.restore(); frames.push(c);
    }
    return { frames, fps: 10, px: .5, smooth: true, w: s, h: s, ox: s / 2, oy: s / 2 };
  });

  // ------------------------------------------------------------------ explosions: a loaded brush slapped on the page, then it runs dry
  const booms = new Map(), turn = [0, 0, 0], seen = [0, 0, 0], VAR = 3;
  function splash(g, R, k, r, size) { // k 0 hit .. 1 dry. One heavy splat of white, eaten away by dry bristles, never faded
    const e = 1 - Math.pow(1 - Math.min(1, k * 3), 3), n = [8, 13, 21][size], q0 = R * (.34 + .2 * e), rays = [];
    for (let i = 0; i < n; i++) { const a = (i + r() * .7) / n * TAU, l = R * (r() < .34 ? .86 + r() * .16 : .5 + r() * .22) * (.45 + .55 * e); rays.push([Math.cos(a), Math.sin(a), l, R * (.05 + r() * .08) * [1.5, 1.2, 1][size], r()]); }
    g.fillStyle = PAP; blob(g, 0, 0, q0, q0 * .94, rng(5 + size), .34, 15); g.fill();
    for (const [c, s, l, w, q] of rays) { const i0 = q0 * .55, m = l * .72; g.beginPath(); g.moveTo(c * i0 - s * w * 2.1, s * i0 + c * w * 2.1); g.quadraticCurveTo(c * m - s * w * .35, s * m + c * w * .35, c * l - s * w * .5, s * l + c * w * .5); g.arc(c * l, s * l, w * .62, Math.atan2(c, -s), Math.atan2(-c, s), true); g.quadraticCurveTo(c * m + s * w * .35, s * m - c * w * .35, c * i0 + s * w * 2.1, s * i0 - c * w * 2.1); g.fill(); if (q > .35) { const d = l * (1.1 + q * .16), z = w * (.2 + q * .35); g.beginPath(); g.ellipse(c * d, s * d, z, z, 0, 0, TAU); g.fill(); } }
    if (k > .16) { // dry out: bristle cuts from the middle, wider every frame
      const u = (k - .16) / .84, rr = rng(77 + size), cuts = [14, 26, 40][size]; g.globalCompositeOperation = 'destination-out'; blob(g, R * .04, R * .03, R * .62 * u, R * .56 * u, rng(8), .5, 13); g.fill();
      for (let i = 0; i < cuts; i++) { const y = (rr() - .5) * 2.1 * R, x = (rr() - .5) * R, l = R * (.4 + rr() * .7), w = R * (.012 + .13 * u * u * rr() + .03 * u); dab(g, x - l * .8 - y * .5, y - l * .55 + x * .3, x + l * .8 - y * .5, y + l * .55 + x * .3, w, .5); g.fill(); } g.globalCompositeOperation = 'source-over';
    }
    if (size && k < .4) { const m = R * .3 * (1 - k / .4) + 1; blob(g, 0, 0, m * 1.35, m * 1.3, rng(6), .4, 11); g.fillStyle = BLK; g.fill(); blob(g, 0, 0, m, m, rng(3), .5, 11); g.fillStyle = RED; g.fill(); }
    if (k < .6) { g.globalCompositeOperation = 'destination-over'; blob(g, 0, 0, q0 * 1.3, q0 * 1.25, rng(5 + size), .3, 15); g.fillStyle = 'rgba(7,7,10,.85)'; g.fill(); g.globalCompositeOperation = 'source-over'; }
  }
  const boom = size => {
    const now = performance.now(); if (now - seen[size] > 220) turn[size] = (turn[size] + 1) % VAR; seen[size] = now;
    return memo(booms, size + ':' + turn[size], () => { const d = [58, 128, 300][size], n = [8, 11, 17][size], frames = [], v = turn[size];
      for (let i = 0; i < n; i++) { const [c, g] = frame(d, d, size === 2 ? 2 : 3), k = i / (n - 1), R = d * [.42, .42, .38][size]; g.translate(d / 2, d / 2); splash(g, R, k, rng(31 + v * 17 + size), size);
        if (size && i < 3 + size) { const r = rng(7 + v + i); for (let j = 0; j < 10 + size * 14; j++) { const a = r() * TAU, a0 = d * (.36 + r() * .05 + i * .02), a1 = d * .5; if (a1 <= a0) continue; dab(g, Math.cos(a) * a1, Math.sin(a) * a1, Math.cos(a) * a0, Math.sin(a) * a0, .5 + size * .5, .12); g.fillStyle = PAP; g.fill(); } }
        frames.push(c); }
      return { frames, fps: [22, 20, 18][size], px: .5, smooth: true, w: d, h: d, ox: d / 2, oy: d / 2 }; });
  };
  const stamps = new Map(), stampOf = v => memo(stamps, v, () => { const [c, g] = frame(24, 12, 3); g.translate(12, 6); if (v === 2) { blob(g, 0, 0, 3.4, 2.6, rng(4), .3, 8); inkFill(g, PAP, 1.2); } else { dab(g, 10, 0, -10, 0, v ? 2.2 : 3.4, .3); inkFill(g, PAP, 1); } return c; });
  function spark(g, x, y, size, color, life, rot = 0) { const s = size * (.5 + life * .9) / 4; g.save(); g.translate(x, y); g.rotate(rot); if (life < .25) g.globalAlpha *= life * 4; g.drawImage(stampOf((size * 7 + color.charCodeAt(1)) % 3 | 0), -12 * s, -6 * s, 24 * s, 12 * s); g.restore(); }

  // ------------------------------------------------------------------ strokes
  const hostile = c => { if (!c || c[0] !== '#' || c.length < 7) return false; const [r, a, b] = hexRgb(c); return r > 200 && a < 120 && b < 170; };
  function rough(g, x1, y1, x2, y2, w, tick, seed, jag = .3) { const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, n = Math.max(3, Math.min(44, L / 20 | 0)); g.beginPath(); for (const s of [1, -1]) for (let j = 0; j <= n; j++) { const i = s > 0 ? j : n - j, a = i / n * L, q = s * w / 2 * (1 + (hsh(i * 1.7 + seed + s * 40 + tick * 3.1) - .5) * jag * 2) * (i === 0 ? .55 : 1); const px = x1 + ux * a - uy * q, py = y1 + uy * a + ux * q; g[s > 0 && !j ? 'moveTo' : 'lineTo'](px, py); } g.closePath(); return [ux, uy, L]; }
  function beam(g, x1, y1, x2, y2, width, color, t) {
    const w = Math.max(2.5, width), tick = Math.floor(t * 20), bad = hostile(color); g.save(); g.lineJoin = 'round';
    const col = bad ? RED : PAP, [ux, uy, L] = rough(g, x1, y1, x2, y2, w * 1.02, tick, 1, .05); g.lineWidth = 6; g.strokeStyle = BLK; g.stroke(); g.fillStyle = col; g.fill();
    // stray bristles outside the edge, and dry gaps bitten into it
    const strand = (k, o, l, q) => { const a = k * L, b = Math.min(L, a + l); dab(g, x1 + ux * a - uy * o, y1 + uy * a + ux * o, x1 + ux * b - uy * o, y1 + uy * b + ux * o, q, .4); g.fill(); };
    const m = Math.min(16, 6 + w / 4 | 0); for (const e of [-1, 1]) for (let i = 0; i < m; i++) { const k = (hsh(i * 3 + e) + t * 1.7) % 1, l = 60 + 150 * hsh(i + e * 7); g.fillStyle = BLK; strand(k, e * w * (.5 - .16 * hsh(i + 2)), l, w * .03 + .6); g.fillStyle = col; strand((k + .37) % 1, e * (w * .54 + 1.5 + 4 * hsh(i + 9)), l * .8, .8 + w * .012); }
    if (bad) { rough(g, x1, y1, x2, y2, w * .5, tick, 9, .45); g.fillStyle = '#fff'; g.fill(); }
    // bristle gaps racing down the stroke
    g.fillStyle = bad ? BLK : BLK; for (let i = 0; i < 9; i++) { const k = (hsh(i) + t * 2.6) % 1, a = k * L, l = 34 + hsh(i + 5) * 70, off = (i / 8 - .5) * w * (bad ? 1.02 : .8), b = Math.min(L, a + l); dab(g, x1 + ux * a - uy * off, y1 + uy * a + ux * off, x1 + ux * b - uy * off, y1 + uy * b + ux * off, w * .045 + .35); g.fill(); }
    const r = rng(tick), q = w * .8 + 3; for (let i = 0; i < 7; i++) { const a = r() * TAU, l = q * (.7 + r() * .8); dab(g, x1, y1, x1 + Math.cos(a) * l, y1 + Math.sin(a) * l, w * .14 + 1); inkFill(g, bad ? RED : PAP, 1); } blob(g, x1, y1, w * .42 + 1, w * .42 + 1, r, .3, 9); g.fillStyle = '#fff'; g.fill(); g.restore();
  }
  function bolt(g, p, color, t) { if (p.length < 4) return; const tick = Math.floor(t * 16), bad = hostile(color); g.save(); for (const [w, c] of [[4.2, BLK], [2.2, bad ? RED : '#fff']]) { g.fillStyle = c; for (let i = 2; i < p.length; i += 2) { dab(g, p[i - 2], p[i - 1], p[i], p[i + 1], w + 1.6 * hsh(i + tick), .3, (hsh(i * 3 + tick) - .5) * 9); g.fill(); g.beginPath(); g.arc(p[i - 2], p[i - 1], w * .5, 0, TAU); g.fill(); } } g.restore(); }
  function telegraph(g, x1, y1, x2, y2, width, k) {
    const [L, a] = [Math.hypot(x2 - x1, y2 - y1), Math.atan2(y2 - y1, x2 - x1)], w = Math.max(6, width); g.save(); g.translate(x1, y1); g.rotate(a);
    g.globalAlpha = .12 + .2 * k; g.fillStyle = RED; g.fillRect(0, -w / 2, L, w); g.globalAlpha = .6 + .4 * k; g.lineCap = 'butt'; g.setLineDash([22, 7]); g.lineDashOffset = -k * 110; for (const [c, q] of [[BLK, 4], [RED, 2]]) { g.strokeStyle = c; g.lineWidth = q; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, s * w / 2); g.lineTo(L, s * w / 2); g.stroke(); } }
    g.setLineDash([]); g.globalAlpha = 1; dab(g, 0, 0, L * Math.min(1, k * 1.5), 0, 1 + 3.2 * k, .15); g.fillStyle = RED; g.fill(); g.restore();
  }
  function ring(g, x, y, r, color, k) { if (r <= 0 || k <= 0) return; g.save(); g.globalAlpha *= Math.min(1, k * 2); drawEnso(g, x, y, r, hostile(color) ? RED : PAP, k > .66 ? 22 : k > .33 ? 13 : 6, (x * 7 + y * 3) % 6 + r * .012); g.restore(); }
  function flame(g, x, y, size, t) { const tick = Math.floor(t * 14), j = q => hsh(tick * 12.9 + q) - .5, l = size * (1.35 + .5 * j(1)); g.save(); dab(g, x, y - 2, x + j(2) * 4, y + l, 4.6, .22, j(3) * 3); inkFill(g, PAP, 1.6); dab(g, x, y + 2, x + j(4) * 3, y + l * .8, 1.3, .3); g.fillStyle = BLK; g.fill(); g.fillStyle = PAP; g.beginPath(); g.ellipse(x + j(5) * 6, y + l * 1.2, .8, 2, 0, 0, TAU); g.fill(); g.restore(); }
  function shield(g, x, y, r, k, t) { if (k <= 0) return; g.save(); g.globalAlpha *= .35 + .65 * k; drawEnso(g, x, y, r + 1, BLK, 22, t * .9); drawEnso(g, x, y, r, PAP, k > .6 ? 13 : 6, t * .9); g.restore(); }
  function charge(g, x, y, r, color, k, t) {
    const tick = Math.floor(t * 14), rr = rng(tick + 5), q = r * (.3 + .8 * k); g.save();
    for (let i = 0; i < 10; i++) { const a = i * 2.39996 + i * .4, u = ((i * .37 - t * 1.7) % 1 + 1) % 1, d0 = r * (.8 + u * 3.2), l = r * (.7 + k * .9), c = Math.cos(a), s = Math.sin(a); dab(g, x + c * d0, y + s * d0, x + c * (d0 + l), y + s * (d0 + l), (1.1 + 2 * k) * (1 - u * .7), .2); inkFill(g, i % 3 ? RED : PAP, 1); }
    blob(g, x, y, q * 1.12, q * 1.12, rr, .35, 11); inkFill(g, RED, 2); blob(g, x, y, q * .55, q * .55, rr, .25, 9); g.fillStyle = '#fff'; g.fill(); g.restore();
  }
  function danger(g, m, k, t, hit) {
    const tick = Math.floor(t * 10), lane = m.shape === 'lane', a = lane ? Math.atan2(m.y2 - m.y1, m.x2 - m.x1) : 0;
    const shape = (part, grow, j) => { const r = rng(tick * 3 + j); if (m.shape === 'circle') blob(g, m.x, m.y, m.r * part + grow, m.r * part + grow, r, .05, 22); else if (m.shape === 'cone') { g.beginPath(); g.moveTo(m.x, m.y); for (let i = 0; i <= 12; i++) { const b = m.ang - m.spread / 2 + m.spread * i / 12, q = (m.r * part + grow) * (1 + (r() - .5) * .04); g.lineTo(m.x + Math.cos(b) * q, m.y + Math.sin(b) * q); } g.closePath(); } else rough(g, m.x1, m.y1, m.x2, m.y2, m.w * part + grow * 2, tick, j, .05); };
    g.save(); g.lineJoin = 'round';
    if (hit) { shape(1, 2, 1); g.fillStyle = PAP; g.fill(); g.lineWidth = 6; g.strokeStyle = RED; g.stroke(); shape(.7, 0, 4); g.fillStyle = BLK; g.fill(); g.restore(); return; }
    shape(1, 0, 1); g.globalAlpha = .62; g.fillStyle = '#24060a'; g.fill(); g.save(); g.clip(); g.globalAlpha = .3 + .3 * k; g.fillStyle = RED;
    const [bx, by, br] = lane ? [(m.x1 + m.x2) / 2, (m.y1 + m.y2) / 2, Math.hypot(m.x2 - m.x1, m.y2 - m.y1) / 2 + m.w / 2] : [m.x, m.y, m.r]; for (let v = -br * 2, i = 0; v <= br * 2; v += 17, i++) { dab(g, bx + v - br, by + br, bx + v + br, by - br, 1.6 + 1.4 * hsh(i), .5); g.fill(); } g.restore();
    g.globalAlpha = .9; shape(Math.max(.02, k), 0, 5); g.lineWidth = 1.6; g.strokeStyle = RED; g.stroke(); g.globalAlpha = 1;   // no solid red under bullets: hatching, and a line that closes in
 shape(1, 1, 1); g.lineWidth = 6.5; g.strokeStyle = BLK; g.stroke(); g.lineWidth = 2.6 + 2 * k; g.strokeStyle = k > .65 && tick % 2 ? PAP : RED; g.stroke(); g.restore();
  }

  // ------------------------------------------------------------------ air: hardly anything
  function weather(g, i, t) { const T = THEMES[i], up = T.kind === 'lava' || T.kind === 'organic', n = T.kind === 'space' ? 3 : 11; g.save(); g.fillStyle = '#77736a'; for (let k = 0; k < n; k++) { const sp = 34 + 60 * hsh(k + 1), y0 = (hsh(k + 3) * 800 + t * sp) % 800 - 40, y = up ? 720 - y0 : y0, x = hsh(k + 7) * 480 + Math.sin(t * .7 + k) * 16, l = 4 + 7 * hsh(k + 9); if (T.kind === 'lava' || T.kind === 'organic') { g.globalAlpha = .5 + .4 * Math.sin(t * 5 + k); g.beginPath(); g.arc(x, y, .7 + hsh(k) * 1.1, 0, TAU); } else { g.globalAlpha = .7; const a = T.id === 'forest' ? t * (k % 2 ? 1.3 : -1) + k : 1.4; dab(g, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, 1.4, .4); } g.fill(); } g.restore(); }

  // ------------------------------------------------------------------ HUD: white on black, red for hull and for the enemy's life
  const ink = c => hostile(c) ? RED : PAP;
  const hud = {
    text(g, s, x, y, size, align = 'left', col = '#ffffff') { g.save(); const big = size >= 13.5; g.font = big ? `${size * 1.16}px ${HEAD}` : `700 ${size * 1.04}px ${BODY}`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = Math.max(3, size * .26); g.strokeStyle = BLK; g.strokeText(s, x, y + size * .04); g.fillStyle = ink(col); g.fillText(s, x, y + size * .04); g.restore(); },
    bar(g, x, y, w, h, f, col) { g.save(); g.fillStyle = BLK; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.fillStyle = '#55524c'; g.fillRect(x, y + h - 1, w, 1); const q = w * clamp(f); if (q > 1) { g.fillStyle = ink(col); poly(g, [x, y + .4, x + q * .4, y, x + q, y + h * .3, x + q - Math.min(5, q * .3), y + h * .62, x + q - 1, y + h, x + 1, y + h]); g.fill(); } g.restore(); },
    pip(g, x, y, size, kind, full) { const s = size / 2; g.save(); g.translate(x, y); g.beginPath(); if (kind === 'hull') { g.moveTo(0, s * .95); g.bezierCurveTo(-s * 1.5, -s * .05, -s * .75, -s * 1.25, 0, -s * .4); g.bezierCurveTo(s * .75, -s * 1.25, s * 1.5, -s * .05, 0, s * .95); } else if (kind === 'bomb') g.arc(0, 0, s * .8, 0, TAU); else if (kind === 'shield') poly(g, [0, -s, s * .9, -s * .65, s * .72, s * .35, 0, s, -s * .72, s * .35, -s * .9, -s * .65]); else if (kind === 'bolt') poly(g, [s * .2, -s * 1.05, -s * .75, s * .15, -s * .08, s * .15, -s * .28, s * 1.05, s * .78, -s * .22, s * .1, -s * .22]); else poly(g, [0, -s * .9, s * .9, 0, 0, s * .9, -s * .9, 0]); g.lineWidth = 4; g.strokeStyle = BLK; g.stroke(); if (full) { g.fillStyle = PAP; g.fill(); if (kind === 'bomb') { g.fillStyle = BLK; g.beginPath(); g.arc(0, 0, s * .34, 0, TAU); g.fill(); } } else { g.fillStyle = BLK; g.fill(); g.lineWidth = 1.2; g.strokeStyle = GREY; g.stroke(); } g.restore(); },
    panel(g, x, y, w, h) { const r = rng(hashStr(w + 'x' + h)), p = [], n = Math.max(3, h / 5 | 0); for (let i = 0; i <= n; i++) p.push(x + w + (r() - .5) * 9, y + h * i / n); for (let i = n; i >= 0; i--) p.push(x + (r() - .5) * 9, y + h * i / n); g.save(); g.globalAlpha *= .9; poly(g, p); g.fillStyle = BLK; g.fill(); if (w > 60) { g.globalAlpha /= .9; dab(g, x + 6, y + h - 1, x + w - 6, y + h - 1.5, 1.1, .2); g.fillStyle = PAP; g.fill(); } g.restore(); }
  };

  // ------------------------------------------------------------------ the world: shared scenery, most of it left out, plus ink that stays where things died
  const OUT = /^w3:(puff|flow|glint|ripple|wake|gull|fly|fern|lily|beam|bubble|splash|drip|slag|glass|slat|under|pile|tyres)/, hidden = new WeakMap();
  const scenery = (i, scroll, t) => { const mk = GL3.make; GL3.make = (k, fn) => { const m = mk(k, fn); if (!hidden.has(m)) hidden.set(m, OUT.test(k)); return m; }; try { return WORLD3.items(i, scroll, t).filter(q => (q.alpha === undefined || q.alpha > .9) && !hidden.get(q.mesh)); } finally { GL3.make = mk; } };
  const spots = new Map(), spot = v => memo(spots, v, () => { const [c, g] = frame(200, 200, 1.5), r = rng(60 + v); g.translate(100, 100); g.fillStyle = PAP; for (let i = 0; i < 24; i++) { const a = (i + r()) / 24 * TAU, l = 38 + r() * r() * 56, c1 = Math.cos(a), s = Math.sin(a); dab(g, c1 * 16, s * 16, c1 * l, s * l, 5 + r() * 6, .3, (r() - .5) * 14); g.fill(); blob(g, c1 * (l + 3), s * (l + 3), 1 + r() * 3.4, 1 + r() * 3, r, .3, 7); g.fill(); } blob(g, 0, 0, 33, 30, r, .4, 15); g.fill(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26; i++) { const y = (r() - .5) * 120, x = (r() - .5) * 90; dab(g, x - 40, y - 22, x + 40, y + 22, .6 + r() * 1.7); g.fill(); } return c; });
  let stains = [], known = new WeakSet(), lastS = 0, lastI = -1;
  const liveWorld = (ctx, i, scroll, shift, t, scene = {}) => {
    if (!ok()) return false; const r = GL3.render({ style, items: scenery(i, scroll, t), lights: scene.lights, world: { theme: i, scroll, shift }, view: [0, 0, W, H], scale: GL3.scale(ctx), t, clear: [.027, .027, .038, 1] }); if (!r) return false; ctx.imageSmoothingEnabled = true; ctx.drawImage(r.canvas, 0, 0, r.w, r.h, 0, 0, W, H);
    if (i !== lastI || scroll < lastS) { stains = []; known = new WeakSet(); } lastI = i; lastS = scroll; const G = typeof Game !== 'undefined' && Game.G; // the ground lies 260 below, so it slides by a little slower
    if (G && G.booms) for (const b of G.booms) if (!known.has(b)) { known.add(b); if (b.size) { stains.push({ x: b.x, y: b.y, s: scroll, t, k: [.3, .62, 1.35][b.size], v: stains.length % 4, r: hsh(b.x + b.y) * 6 }); if (stains.length > 14) stains.shift(); } }
    for (const q of stains) { const y = q.y + (scroll - q.s) / 1.236, a = t - q.t; if (y > H + 140 || a > 9) continue; ctx.save(); ctx.globalAlpha = .1 + .34 * Math.exp(-a * .9); if (a > 7) ctx.globalAlpha *= (9 - a) / 2; ctx.translate(q.x, y); ctx.rotate(q.r); ctx.scale(q.k, q.k); ctx.drawImage(spot(q.v), -100, -100, 200, 200); ctx.restore(); }
    return true;
  };
  const shots = new Map(), worldShot = i => ok() ? memo(shots, i, () => { const c = mkCanvas(512, 960), r = GL3.render({ style, items: scenery(i, 660, 1.2), world: { theme: i, scroll: 660, shift: 0 }, view: [13, -8, 454, 851], scale: 512 / 454, t: 1.2 }); if (r) c.getContext('2d').drawImage(r.canvas, 0, 0, r.w, r.h, 0, 0, 512, 960); return c; }) : ERAS[0].world(i).base;

  // the player's side is lit by its own rules, so it stays the one white shape
  const foes = GL3.live(style), side = GL3.live(heroStyle), mine = n => n === 'mech' || n.startsWith('bot_');
  const live = { ok, style, items: () => [...foes.items(), ...side.items()], setLights(l) { foes.setLights(l); side.setLights(l); }, warm(n) { (mine(n) ? side : foes).warm(n); }, add(n, x, y, p, o) { if (n.startsWith('bot_')) o = { ...o, tint: [-.7, -.7, -.7] }; (mine(n) ? side : foes).add(n, x, y, p, o); }, flush(...a) { foes.flush(...a); side.flush(...a); } };

  // ------------------------------------------------------------------ title: one figure standing in a cut of light, seen from behind
  const cuts = new Map();
  function cut(w, h, wide, v) { // the light itself: a door of white with bristle ends
    const [c, g] = frame(w, h, 1.5), r = rng(11 + v), u = wide ? h : Math.min(h * .62, w * 1.15), q = wide ? [w * .70, -20, w * .885, -20, w * 1.03, h + 20, w * .50, h + 20] : [w * .47, -20, w * .82, -20, w * 1.1, h * .64, w * .1, h * .64];
    g.fillStyle = PAP; poly(g, q); g.fill();
    for (const s of [0, 1]) { const x1 = s ? q[2] : q[0], y1 = q[1], x2 = s ? q[4] : q[6], y2 = q[5], o = s ? 1 : -1; for (let i = 0; i < 46; i++) { const a = r(), l = .06 + r() * .3, b = Math.min(1.02, a + l), off = o * (r() * r() * 34 - 11) * u / 800, t = r() < .5; g.fillStyle = t ? PAP : BLK; const k = t ? 1 : -.6; dab(g, lerp(x1, x2, a) + off * k, lerp(y1, y2, a), lerp(x1, x2, b) + off * k, lerp(y1, y2, b), (1 + r() * 3.4) * u / 800); g.fill(); } }
    if (!wide) { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 60; i++) { const x = r() * w, y = h * .64 - r() * r() * h * .13; dab(g, x - 90, y + 5, x + 130, y - 4 + r() * 12, 1.5 + r() * 5); g.fill(); } g.globalCompositeOperation = 'source-over'; }
    return c;
  }
  const heroPose = { model: 'mech', seed: .3, lean: 0, lx: 0, ly: -1, x: 240, y: 300 };
  function title(g, w, h, t) {
    if (!ok()) return ERAS[0].title(g, w, h, t); const wide = w > h * .95, u = wide ? h / 800 : Math.min(w / 390, h / 800) * .56, X = wide ? w * .775 : w * .59, Y = wide ? h * .56 : h * .31, v = Math.floor(t * 5) % 3;
    if (cuts.size > 9) cuts.clear(); g.fillStyle = BLK; g.fillRect(0, 0, w, h); g.drawImage(memo(cuts, w + 'x' + h + v, () => cut(w, h, wide, v)), 0, 0, w, h);
    // its shadow falls toward us out of the light
    const by = Y + 170 * u, end = wide ? h + 40 : h * .66; g.fillStyle = BLK; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X + s * 14 * u, by); g.lineTo(X + s * 104 * u, by); g.lineTo(X + s * 104 * u + (s * 60 - 60) * u, end); g.lineTo(X + s * 14 * u - 50 * u, end); g.closePath(); g.fill(); }
    heroPose.time = t; const k = 5.6 * u, items = GL3.pose('mech', 240, 300, RIG.pose(heroPose, t), { rx: .75, ry: .1 + Math.sin(t * .6) * .03, rot: 0, tint: [.12, .12, .12] }), q = GL3.render({ style, items, view: [140, 190, 200, 220], scale: Math.min(5, k * 1.6), t, eye: [240, 520] });
    if (q) g.drawImage(q.canvas, 0, 0, q.w, q.h, X - 100 * k, Y - 110 * k + Math.sin(t * 1.3) * 3 * u, 200 * k, 220 * k);
    for (let i = 0; i < 16; i++) { const a = (hsh(i) + t * (.02 + .03 * hsh(i + 4))) % 1, x = X + (hsh(i + 9) - .5) * (wide ? .42 * w : .9 * w), y = a * (wide ? h : h * .62); g.fillStyle = i % 5 ? '#55524c' : RED; dab(g, x, y, x + 5 * u, y + (9 + 12 * hsh(i + 2)) * u, 1.6 * u + .4); g.fill(); }
  }

  ERAS[7] = {
    name: 'Ink', px: .5, smoothWorld: true, fonts: ['16px "Zen Antique"', '700 16px "Zen Kaku Gothic New"'], fontUrl: 'https://fonts.googleapis.com/css2?family=Zen+Antique&family=Zen+Kaku+Gothic+New:wght@500;700&display=swap',
    sprite, bullet, boom, spark, beam, bolt, telegraph, ring, flame, shield, charge, danger, weather, title, hud, worldShot, world: i => ERAS[0].world(i), live, liveWorld, warmWorld: () => { GL3.warm(style); GL3.warm(heroStyle); }, shadows: null
  };
}
