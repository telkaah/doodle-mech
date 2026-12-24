// Era 7, "Living ink": the notebook doodle comes back as a moving comic-book painting.
// Real 3D shaded in flat printed tones with brush contours, halftone and hatching; watercolour grounds on paper.
{
  const INK = '#141233', PAPER = '#fbf3de', RED = '#f4303f', YEL = '#ffc919', CYN = '#12b9e6', MAG = '#ff2f86', ORA = '#ff7a1c';
  const HEAD = '"Bangers", "Impact", sans-serif', BODY = '"Comic Neue", "Comic Sans MS", cursive';

  // ------------------------------------------------------------------ 3D style
  const glsl = `
const vec3 INK = vec3(.078,.070,.196), PAP = vec3(.985,.955,.875);
float soft(vec2 p){ return noise(p) * .65 + noise(p * 2.1 + 17.) * .35; }
float dots(vec2 p, float cell, float k){ vec2 q = fract(mat2(.866,.5,-.5,.866) * p / cell) - .5; float aa = fwidth(p.x) / cell + .04; return 1. - smoothstep(k - aa, k + aa, length(q)); }
float strokes(vec2 p, float ang, float gap, float w){ float c = cos(ang), s = sin(ang); float v = (c * p.x + s * p.y) / gap, aa = fwidth(v); return 1. - smoothstep(w - aa, w + aa, abs(fract(v) - .5)); }
vec3 sat(vec3 c, float k){ float l = dot(c, vec3(.3,.55,.15)); return clamp(mix(vec3(l), c, k), 0., 1.); }

vec4 shade(Surf s, float g){
  vec3 L = sunDir(); vec2 m = s.m.xy;
  float wob = noise(m / 5.5 + s.seed * 40.) - .5, wash = noise(m / 14. + s.seed * 9.);
  float d = dot(s.n, L) + wob * .2 - (1. - s.shadow) * .42;
  float away = dot(s.n.xy, normalize(-L.xy));                 // rim facing away from the light
  d -= smoothstep(.05, .7, away) * .3 + (1. - smoothstep(.08, .5, s.edge + wob * .5)) * .06;
  vec3 base = min(sat(s.base, 1.32) * 1.14 + .025, 1.);
  float lum = dot(base, vec3(.3,.55,.15));
  if (s.world) base = mix(base, PAP * .9, .5);
  vec3 lit = mix(base, PAP, smoothstep(.45, .8, wash) * .2 + .03);
  vec3 mid = mix(base * vec3(.8,.7,.9) + vec3(.02,0,.05), base * vec3(.78,.82,.9), smoothstep(.7,.95,lum));
  vec3 dark = mix(base * vec3(.55,.46,.78), INK, .34);
  if (lum < .42) { lit = base * 1.25 + vec3(.07,.09,.22); mid = base + vec3(.02,.03,.12); dark = mix(base, INK, .6); }
  if (s.world) { mid = mix(mid, lit, .35); dark = mix(dark, lit, .38); }
  if (lum > .8 && !s.world) { lit = mix(base, vec3(1.,.985,.93), .8); mid = mix(mid, lit, .25); d += .2; }
  vec3 c = lit;
  float mk = smoothstep(.86, .66, d);                          // lit -> mid through a band of halftone
  c = mix(c, mid, max(step(.68, 1. - d), dots(m, 2.9, .18 + .6 * mk) * step(.02, mk)));
  float dk = step(d, .46);
  c = mix(c, dark, dk);
  if (!s.world) c = mix(c, INK, strokes(m + wob * 1.5, .8, 2.7, .13) * step(d, .34));
  // dry-brush wash on the large tops
  float grainb = noise(vec2((m.x + m.y) / 17., (m.x - m.y) / 2.6) + s.seed * 7.);
  c = mix(c, mid, smoothstep(.62, .7, grainb) * step(.4, wash) * (1. - dk) * .45);
  // brush highlight: white paper left bare
  float toward = dot(s.n.xy, normalize(L.xy));
  float hi = step(.2, toward + wob * .5) * step(.45, d) + step(.73, grainb) * step(wash, .42) * step(.4, s.edge);
  c = mix(c, PAP, clamp(hi, 0., 1.) * (s.world ? .5 : .88));
  if (s.glow > .5) { float core = smoothstep(.25, .9, s.edge + wob * .35); vec3 hot = sat(s.base, 1.5); c = mix(hot * 1.12, vec3(1.3,1.27,1.12), core * core); }
  if (g > .01) {                                              // wind-up: the part burns in spot colour
    float k = clamp(g, 0., 1.), beat = step(.5, fract(uT * 9.));
    float core = smoothstep(.2, 1., s.edge + wob * .4);
    vec3 hot = mix(mix(vec3(1.,.16,.12), vec3(1.,.42,.05), beat), vec3(1.2,1.05,.25), core);
    c = mix(c, hot, k * .88);
    c = mix(c, vec3(1.35,1.3,1.05), strokes(m + wob * 3., -.75, 5.5, .1) * step(.35, k) * step(.35, s.edge));
    c *= 1. + k * .18;
  }
  vec3 lp = lamps(s.p, s.n); float la = max(lp.r, max(lp.g, lp.b));
  c = mix(c, c * .5 + lp / max(la, .001) * .75, smoothstep(.15, 1.4, la) * .6);
  return vec4(c, 1);
}

vec4 terrain(Surf s){
  vec2 w = s.m.xy; float h = s.h, th = float(uTheme);
  vec2 jit = vec2(noise(w / 13.), noise(w / 13. + 31.)) - .5, q = w + jit * 7.;
  float big = fbm(q / 120. + th * 7.), sm = soft(q / 42. + th * 3.);
  float px = max(fwidth(w.x), .2), lv = level();
  // gl.js may hand over its plain stand-in ground (never below -170) in place of the landscape of world3.js: redraw water, lava and comb here
  if (h > -200. && (uTheme == 1 || uTheme == 5 || uTheme == 8)) {
    float n0 = fbm(s.m.xy / 110. + th * 31.), f0 = fbm(s.m.xy / 34. + 9.);
    if (uTheme == 1) { h = -300. + n0 * 36. + f0 * 8. + smoothstep(196., 232., abs(s.m.x - 240. - 55. * sin(s.m.y / 370.)) + f0 * 24.) * 70.; lv = -250.; }
    else if (uTheme == 5) { h = -266. + smoothstep(.018, .06, abs(n0 - .5) + (f0 - .5) * .04) * 34. + f0 * 8.; lv = -250.; }
    else { vec2 hq = s.m.xy / 104., hs = vec2(1., 1.732), ha = mod(hq, hs) - hs * .5, hb = mod(hq - hs * .5, hs) - hs * .5, hg = abs(dot(ha, ha) < dot(hb, hb) ? ha : hb); h = -278. + n0 * 22. + f0 * 6. + smoothstep(.34, .45, max(hg.x, hg.x * .5 + hg.y * .866)) * 34.; }
  }
  float sunl = dot(s.n, sunDir());
  vec3 c; float inkA = 0.;
  if (uKind == 4) {                                            // space: inverse ink, white stars
    vec2 v = w + vec2(0., uScroll * .55);
    float neb = fbm(v / 150. + jit * .6), neb2 = fbm(v / 70. + 40.);
    c = mix(vec3(.075,.07,.19), mix(uRamp[2], vec3(.1,.12,.33), .35), smoothstep(.42, .62, neb));
    c = mix(c, mix(uRamp[3], uRamp[2], .4), smoothstep(.55, .68, neb) * smoothstep(.4, .6, neb2));
    c += (1. - smoothstep(.0, .012, abs(neb - .55))) * uRamp[4] * .28 + (1. - smoothstep(0., .008, abs(neb2 - .5))) * uRamp[3] * .22 * step(.45, neb);
    c = mix(c, c * 1.5, dots(v, 6., .25) * smoothstep(.5, .7, neb2) * .6);
    for (int i = 0; i < 2; i++) { float cell = i == 0 ? 17. : 47.; vec2 gp = v / cell + float(i) * 13., id = floor(gp), f = fract(gp) - .5 - (vec2(hash(id), hash(id + 9.)) - .5) * .6; float r = hash(id + 4.), tw = .7 + .3 * sin(floor(uT * 12.) * .7 + r * 60.);
      if (r > (i == 0 ? .72 : .68)) { float e = i == 0 ? length(f) * cell - .9 : (min(abs(f.x), abs(f.y)) * cell * 3.2 + max(abs(f.x), abs(f.y)) * cell * .62) - 3.2 * tw; c = mix(c, PAP, (1. - smoothstep(-px, px, e)) * (i == 0 ? .8 : 1.)); } }
    return vec4(c, 1);
  }
  if (uKind == 1 || (uKind == 0 && h < lv)) {             // water and rivers: blue washes, drawn wave lines
    float dp = lv - h;
    if (dp > 0.) {
      vec3 w1 = vec3(.19,.53,.66), w2 = vec3(.12,.40,.58);
      if (uKind == 0) { w1 = mix(uAcc, vec3(.2,.6,.75), .55); w2 = vec3(.14,.46,.64); }
      c = mix(mix(w1, PAP, .3), mix(w2, PAP, .16), smoothstep(5., 34., dp + (sm - .5) * 26.));
      c = mix(c, mix(w2, INK, .12), smoothstep(.55, .57, big) * .5);
      c *= 1. - (1. - smoothstep(0., .014, abs(big - .56))) * .2;
      float tt = floor(uT * 12.) / 12.;
      float row = floor((w.y + jit.y * 3.) / 17.), x = w.x + hash(vec2(row, 3.)) * 90. + tt * 7. * (mod(row, 2.) * 2. - 1.);
      float seg = fract(x / 44.), y = fract((w.y + jit.y * 3.) / 17.) * 17. - 8.5 + sin(seg * 6.283 * 1.0) * 2.4 * step(seg, .62);
      float on = step(seg, .62) * step(.64, hash(vec2(floor(x / 44.), row)));
      float wl = on * (1. - smoothstep(.55, .55 + px, abs(y) - .7 * sin(seg / .62 * 3.14)));
      c = mix(c, PAP, wl * .66);
      c = mix(c, INK, on * (1. - smoothstep(.2, .2 + px, abs(y - 2.4) - .25 * sin(seg / .62 * 3.14))) * .45);
      float shore = uKind == 1 ? 3. : .3; float foam = 1. - smoothstep(shore, shore + (uKind == 1 ? 2.5 : 1.2), dp + (noise(w / 7. + tt * 1.3) - .5) * 5.);
      c = mix(c, PAP, foam);
      c = mix(c, INK, (uKind == 1 ? 1. : 0.) * (1. - smoothstep(0., 1.6, abs(dp - 9. - (noise(w / 9. - tt) - .5) * 6.))) * step(.45, noise(w / 23.)) * .4);
    } else {
      c = mix(mix(vec3(.93,.76,.5), PAP, .4), mix(uRamp[4], PAP, .2), smoothstep(8., 22., -dp + (sm - .5) * 14.));
      inkA = (1. - smoothstep(.6, 1.7, -dp)) * .75;
    }
  } else if (uKind == 2) {                                     // lava
    float dp = lv - h; float tt = floor(uT * 12.) / 12.;
    if (dp > 0.) {
      float sw = fbm(q / 46. + vec2(tt * .11, -tt * .08));
      c = mix(vec3(.96,.36,.12), vec3(1.,.62,.1), smoothstep(.42, .5, sw));
      c = mix(c, vec3(1.,.87,.3), smoothstep(.56, .6, sw)); c = mix(c, PAP, smoothstep(.66, .69, sw) * .8);
      c = mix(c, vec3(.55,.08,.16), (1. - smoothstep(0., .011, abs(sw - .42))) * .75);
      c = mix(c, vec3(.45,.07,.18), (1. - smoothstep(2., 5., dp)) * .8);
      c = mix(c, PAP, .14);
    } else {
      c = mix(mix(uRamp[2], PAP, .4), mix(uRamp[3], PAP, .5), smoothstep(.45, .47, sm) * .8);
      c = mix(c, vec3(1.,.6,.24), (1. - smoothstep(0., 13., -dp)) * .55);
      inkA = (1. - smoothstep(.8, 2., -dp)) * .9;
      inkA = max(inkA, (1. - smoothstep(0., .009, abs(big - .52))) * .5 * step(.4, noise(w / 30.)));
    }
  } else if (uKind == 3) {                                     // sky: paper clouds with ink curls
    float v = fbm((q + vec2(floor(uT * 12.) * .45, 0.)) / vec2(115., 85.) + 3.);
    c = mix(mix(uRamp[1], PAP, .32), mix(uRamp[2], PAP, .42), smoothstep(.36, .38, v));
    float cl = smoothstep(.5, .507, v);
    vec3 cc = mix(mix(uRamp[3], PAP, .25), PAP, smoothstep(.54, .555, fbm((q + vec2(floor(uT * 12.) * .45 - 9., -12.)) / vec2(115., 85.) + 3.)));
    c = mix(c, cc, cl);
    inkA = (1. - smoothstep(0., .007 + .006 * noise(w / 25.), abs(v - .505))) * .6;
    c = mix(c, PAP, strokes(q * vec2(1., 3.), 1.5708, 46., .025) * step(.62, noise(w / vec2(70., 20.))) * (1. - cl));
    c = mix(c, c * vec3(.8,.82,.96), dots(w, 5., .3) * cl * step(v, .55) * .8);
    return vec4(mix(c, INK, inkA), 1);
  } else if (uKind == 5) {                                     // organic: honeycomb washes, wax walls
    float wall = smoothstep(-264., -250., h);
    c = mix(mix(uRamp[2], PAP, .3), mix(uRamp[3], PAP, .36), smoothstep(.45, .47, sm));
    c = mix(c, mix(vec3(1.,.74,.24), PAP, .34), smoothstep(.56, .58, big));
    c = mix(c, mix(uRamp[4], PAP, .34), wall);
    c = mix(c, mix(uAcc, PAP, .25), smoothstep(.68, .7, soft(q / 34. + 8.)) * (1. - wall) * .8);
    c = mix(c, PAP, dots(w, 6.5, .24) * smoothstep(.6, .75, big) * .6);
    c = mix(c, PAP, .22);
    inkA = (1. - smoothstep(1.2, 2.8, abs(h + 257.))) * .4;
  } else if (uKind == 6) {                                     // render core: draughting tiles on tinted paper
    float k = clamp((h + 270.) / 16., 0., 1.);
    c = mix(mix(uRamp[2], PAP, .4), mix(uRamp[4], PAP, .5), k);
    vec2 gm = mod(w + 1., 55.); float gd = min(abs(gm.x - 1.), abs(gm.y - 1.));
    c = mix(c, vec3(1.,.36,.72), (1. - smoothstep(1., 1. + px, min(abs(gm.x - 4.5), abs(gm.y - 4.5)))) * .55);
    inkA = (1. - smoothstep(1., 1. + px, gd)) * .62;
    c = mix(c, PAP, strokes(w, .78, 7., .07) * step(.62, sm) * .7);
  } else {                                                     // land: watercolour washes by height and by place
    float k = clamp((h + 276. + (sm - .5) * 26.) / 76., 0., 1.);
    if (uTheme == 2) k = clamp((h + 290. + (sm - .5) * 24.) / 170., 0., 1.);
    if (uTheme == 3) k = clamp((h + 256. + (sm - .5) * 26.) / 58., 0., 1.);
    if (uTheme == 4) k = clamp((h + 282. + (sm - .5) * 26.) / 115., 0., 1.);
    float b = k * 3.4 + (big - .5) * 2.6, step1 = floor(b), f = fract(b);
    float tone = (step1 + smoothstep(.0, .12, f) - .2) / 3.2;
    c = mix(ramp(.22 + tone * .7), PAP, uTheme == 3 ? .34 : uTheme == 4 ? .3 : .4);
    c *= 1. - (1. - smoothstep(.02, .2, f)) * .13 * step(.02, f);                    // pigment edge
    c = mix(c, PAP, smoothstep(.6, .72, soft(q / 75. + 51.)) * (uTheme == 4 ? .8 : .42)); // bare paper
    vec3 spot = uTheme == 0 ? vec3(.95,.55,.2) : uTheme == 3 ? vec3(1.,.5,.7) : uTheme == 4 ? vec3(.45,.75,.95) : vec3(.25,.65,.62);
    c = mix(c, mix(spot, PAP, .25), smoothstep(.62, .64, soft(q / 55. + 77.)) * .6);
    float lineh = fract(h / 17. + .5) - .5, fl = max(fwidth(h / 17.), .004);
    inkA = (1. - smoothstep(fl * .6, fl * 1.6, abs(lineh))) * step(.54, noise(w / 27. + 5.)) * .38;
    // loose pen marks: grass ticks, pebbles, cracks
    vec2 gp = w / 27., id = floor(gp), fp = (fract(gp) - .5 - (vec2(hash(id + 2.), hash(id + 8.)) - .5) * .55) * 27.; float r = hash(id + th * 11.);
    if (r > .74) {
      float e = 9.;
      if (uTheme == 3) { e = min(length(vec2(fp.x + fp.y * .5 + 2.5, max(abs(fp.y) - 3.5, 0.))), min(length(vec2(fp.x, max(abs(fp.y + 1.) - 4.5, 0.))), length(vec2(fp.x - fp.y * .5 - 2.5, max(abs(fp.y) - 3.5, 0.))))); }
      else if (r > .87) e = abs(length(fp * vec2(1., 1.5)) - 3.4) + step(2., fp.y + fp.x * .3) * -.1;
      else { e = max(abs(fp.y - sin(fp.x * .7 + r * 20.) * 1.6), abs(fp.x) - 6.); }
      inkA = max(inkA, (1. - smoothstep(.45, .45 + px, e)) * .4);
    }
  }
  // slopes turned from the light get loose hatching, cast shadows a second wash with dots
  float hz = smoothstep(.76, .6, sunl) * step(.4, noise(w / 33.));
  c = mix(c, c * vec3(.74,.7,.86), smoothstep(.8, .66, sunl) * .55);
  inkA = max(inkA, strokes(w + jit * 4., .85, 4.6, .09) * hz * .45);
  float sh = 1. - smoothstep(.3, .75, s.shadow + (sm - .5) * .25);
  c = mix(c, c * vec3(.72,.69,.86), sh);
  c = mix(c, c * vec3(.72,.7,.88), dots(w, 4.2, .3) * sh);
  c = mix(c, INK, inkA);
  vec3 lp = lamps(s.p, s.n); float la = max(lp.r, max(lp.g, lp.b));
  c = mix(c, lp / max(la, .001) * .5 + .5, smoothstep(.2, 2.2, la) * dots(w, 5.5, .2 + .3 * min(la, 1.4)) * .7);
  return vec4(c, 1);
}
vec4 outline(Surf s){ return vec4(INK, 1); }`;

  const post = `
const vec3 INK = vec3(.078,.070,.196), PAP = vec3(.985,.955,.875);
vec4 C(vec2 v){ return col(min(v, uMax - uPx * .6)); }
vec4 D(vec2 v){ return dat(min(v, uMax - uPx * .6)); }
float vn(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
vec4 post(vec2 uv, vec4 c){
  vec2 u = uv, n01 = uv / uMax, lp = uView.xy + vec2(n01.x, 1. - n01.y) * uView.zw;   // gl.js hands over texture coords, not 0..1
  float S = max(1., uMax.x / uPx.x / uView.z);
  float T = floor(uT * 12.);
  vec2 boil = vec2(vn(lp / 7. + T * 3.7), vn(lp / 7. + 19. + T * 5.3)) - .5;
  vec4 d0 = D(u);
  if (uOpaque > .5) {                                          // the ground: thin pen lines and paper
    vec2 o = uPx * S * .65; vec2 b = u + boil * uPx * S * 1.2;
    vec4 a = D(b + vec2(o.x, 0.)), e = D(b - vec2(o.x, 0.)), f = D(b + vec2(0., o.y)), g = D(b - vec2(0., o.y));
    float dh = max(abs(a.a - e.a), abs(f.a - g.a)), dn = length(a.rg - e.rg) + length(f.rg - g.rg);
    float line = max(smoothstep(.011, .022, dh), smoothstep(.6, 1., dn) * .5);
    vec3 col0 = mix(c.rgb, mix(INK, PAP, .12), line * .52);
    vec4 sh = D(u + vec2(-4., 5.) * S * uPx);
    if (sh.a - d0.a > .012) col0 *= vec3(.82,.8,.91);
    float grain = vn(lp * .9) * .6 + vn(lp / 3.3) * .4;
    col0 *= .945 + grain * .1;
    col0 = mix(col0, PAP, smoothstep(.83, .97, vn(lp / vec2(1.4, 2.2) + 7.)) * .16);
    // unpainted paper creeping in from the sides of the page
    float margin = min(lp.x, 480. - lp.x) + (vn(lp / vec2(9., 31.)) - .5) * 14. + (vn(lp / vec2(3., 8.)) - .5) * 5.;
    col0 = mix(col0, PAP * (.96 + grain * .06), 1. - smoothstep(3., 4.5, margin));
    col0 *= 1. - (1. - smoothstep(0., 2.4, abs(margin - 5.5))) * .16;
    return vec4(col0, 1);
  }
  float wt = S * (.55 + 1.15 * vn(lp / 13. + 2.) + .2 * vn(lp / 4. + T));
  vec2 b = u + boil * uPx * S * 1.1;
  float near = 0.;
  for (int i = 0; i < 8; i++) { float a = float(i) * .7854; vec2 dir = vec2(cos(a), sin(a)); float r = wt * (1. + .4 * dot(dir, vec2(-.6, .8))); near = max(near, C(b + dir * r * uPx).a); }
  // colour plate printed a hair off the line plate
  vec4 fill = C(u + vec2(-.8, -.6) * S * uPx);
  vec3 rgb = c.a > .001 ? c.rgb / c.a : PAP;
  if (c.a > .99) rgb = fill.a > .5 ? fill.rgb / fill.a : mix(PAP, rgb, .25);
  float line = 0.;
  if (c.a > .5) {
    vec2 o = uPx * S * (.3 + .3 * vn(lp / 9.));
    vec4 a = D(b + vec2(o.x, o.y)), e = D(b - vec2(o.x, o.y)), f = D(b + vec2(-o.x, o.y)), g = D(b - vec2(-o.x, o.y));
    float dh = max(abs(a.a - e.a), abs(f.a - g.a)), di = max(abs(a.b - e.b), abs(f.b - g.b)), dn = length(a.rg - e.rg) + length(f.rg - g.rg);
    line = max(max(smoothstep(.0065, .011, dh), smoothstep(.0035, .006, di) * .6), smoothstep(.65, 1.1, dn) * .7);
    // ink shadow cast by whatever stands higher toward the light
    float above = D(u + vec2(-3.5, 4.5) * S * uPx).a;
    if (above - d0.a > .0075 && C(u).a > .9) rgb *= mix(vec3(.74,.66,.88), vec3(.56,.48,.76), step(.5, fract((lp.x + lp.y) / 2.6)));
  }
  float grain = vn(lp * .95);
  rgb *= .95 + grain * .09;
  rgb = mix(rgb, INK, line * .93);
  float outer = smoothstep(.04, .55, near) * (1. - c.a);
  float a = c.a + outer;
  vec3 pm = rgb * c.a + INK * outer;
  // a thin lift of bare paper outside the line on the lit side, so actors part from dark ground
  if (a < .99) {
    float rim = max(C(b + vec2(.9, -1.2) * (wt + S * 1.4) * uPx).a, 0.) * (1. - a) * .62;
    pm += PAP * rim; a += rim;
    vec3 bl = bloom(u).rgb; float m = max(bl.r, max(bl.g, bl.b));
    if (m > .015) {
      vec2 q = fract(mat2(.866,.5,-.5,.866) * lp / 4.2) - .5;
      float dot_ = 1. - smoothstep(-.09, .09, length(q) - min(.56, m * 1.5));
      float al = dot_ * .9 * (1. - a) * smoothstep(.015, .08, m);
      pm += bl / m * al; a += al;
    }
  }
  return vec4(pm, a);
}`;

  const style = { name: 'living ink', glsl, post, bloom: true, bloomFrom: 1.02, selfShadow: false, outline: 0, sun: [.46, .52], margin: 34 };
  const ok = () => GL3.ok();
  const memo = (map, k, make) => { let v = map.get(k); if (v === undefined) map.set(k, v = make()); return v; };

  // ------------------------------------------------------------------ sprites
  const sprites = new Map(), SPIN = { bolt: 1, bigbolt: 1, pixel: 1, capsule: 1, repair: 1 };
  const sprite = n => {
    if (!ok()) return ERAS[0].sprite(n);
    return memo(sprites, n, () => {
      if (SPIN[n]) return GL3.snap(style, n, { frames: 16, fps: 14, res: 3, tilt: a => [-.25, Math.sin(a * TAU) * .8, Math.sin(a * TAU * 2) * .06] });
      if (n.startsWith('shot_') && !MODELS[n].spin) return GL3.snap(style, n, { frames: 3, fps: 12, res: 3, tilt: () => [-.2, 0, 0] });
      return GL3.snap(style, n, { res: MODELS[n].boss ? 2 : 3 });
    });
  };

  // ------------------------------------------------------------------ pen helpers
  const frame = (w, h, k = 3) => { const c = mkCanvas(w * k, h * k), g = c.getContext('2d'); g.scale(k, k); g.lineJoin = 'round'; g.lineCap = 'round'; return [c, g]; };
  const path = (g, p, close = true) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); if (close) g.closePath(); };
  const blob = (g, cx, cy, rx, ry, r, j, n = 14) => { // a wobbly brush circle
    const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, k = 1 + (r() - .5) * j; p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
    g.beginPath(); g.moveTo((p[0][0] + p[n - 1][0]) / 2, (p[0][1] + p[n - 1][1]) / 2); for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } g.closePath();
  };
  const burst = (g, cx, cy, n, r0, r1, r, rot = 0, sy = 1) => { const p = []; for (let i = 0; i < n * 2; i++) { const a = rot + i / (n * 2) * TAU + (r() - .5) * .16, q = (i % 2 ? r0 : r1) * (.82 + r() * .36); p.push(cx + Math.cos(a) * q, cy + Math.sin(a) * q * sy); } path(g, p); };
  const fillInk = (g, col, lw) => { g.fillStyle = col; g.fill(); if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); } };
  const dotPats = new Map();
  const dotPat = (col, cell = 4, r = 1.2) => memo(dotPats, col + cell + ':' + r, () => { const [c, g] = frame(cell, cell, 3); g.fillStyle = col; for (const [x, y] of [[0, 0], [cell, 0], [0, cell], [cell, cell], [cell / 2, cell / 2]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } return c; });
  const halftone = (g, col, cell, r) => { const p = g.createPattern(dotPat(col, cell, r), 'repeat'); p.setTransform(new DOMMatrix().scale(1 / 3)); return p; };

  // ------------------------------------------------------------------ enemy bullets: white heart, loud ring, fat ink
  const bullets = new Map();
  const bullet = (type, color) => memo(bullets, type + color, () => {
    const R = BULLET_TYPES[type], s = R * 2 + 14, frames = [];
    for (let f = 0; f < 3; f++) {
      const [c, g] = frame(s, s, 3), r = rng(hashStr(type) + f * 77); g.translate(s / 2, s / 2);
      const light = mixHex(color, '#ffffff', .55);
      // a whisper of bare paper so it lifts off dark ink
      const shape = (grow) => {
        if (type === 'needle') { const l = R * 2.1 + grow, w = R * .72 + grow * .8; g.beginPath(); g.moveTo(0, -l); g.bezierCurveTo(w * .5, -l * .5, w * 1.15, l * .05, w * .9, l * .42); g.quadraticCurveTo(w * .5, l * .8, 0, l * .8); g.quadraticCurveTo(-w * .5, l * .8, -w * .9, l * .42); g.bezierCurveTo(-w * 1.15, l * .05, -w * .5, -l * .5, 0, -l); g.closePath(); }
        else if (type === 'shard') { const k = R + grow; path(g, [0, -k * 1.75, k * .98, -k * .15, k * .5, k * 1.25, -k * .12, k * .8, -k * .72, k * 1.2, -k * .95, -k * .2]); }
        else if (type === 'star') { const p = []; for (let i = 0; i < 10; i++) { const a = -TAU / 4 + i / 10 * TAU + (f - 1) * .09, q = (i % 2 ? R * .72 : R * 1.34) + grow; p.push(Math.cos(a) * q, Math.sin(a) * q); } path(g, p); }
        else blob(g, 0, 0, R + grow, R + grow, r, .09);
      };
      const thick = type === 'big' ? 2.8 : 2.35;
      g.globalAlpha = .85; shape(thick + 1.2); g.fillStyle = PAPER; g.fill(); g.globalAlpha = 1;
      shape(thick); g.fillStyle = INK; g.fill();
      shape(.15); g.fillStyle = color; g.fill();
      if (type === 'big') { g.save(); shape(.15); g.clip(); g.fillStyle = halftone(g, 'rgba(20,18,51,.42)', 3, .85); g.beginPath(); g.arc(R * .5, R * .6, R * .95, 0, TAU); g.fill(); g.restore(); }
      g.save();
      if (type === 'needle') { g.scale(.46, .62); shape(0); g.restore(); fillInk(g, '#fffdf2'); }
      else if (type === 'shard') { g.translate(0, -R * .1); g.scale(.55, .55); shape(0); g.restore(); fillInk(g, '#fffdf2'); }
      else if (type === 'ring') { g.restore(); blob(g, 0, 0, R * .68, R * .68, r, .07); fillInk(g, '#fffdf2'); blob(g, 0, 0, R * .36, R * .36, r, .1); fillInk(g, color, 1); g.fillStyle = '#fff'; g.beginPath(); g.arc(-R * .1, -R * .1, R * .12, 0, TAU); g.fill(); }
      else {
        g.restore(); const q = type === 'star' ? .56 : .6; blob(g, -R * .04, -R * .04, R * q * 1.14, R * q * 1.14, r, .1); fillInk(g, light); blob(g, -R * .08, -R * .08, R * q * .86, R * q * .86, r, .08); fillInk(g, '#fffdf2');
        if (type === 'big') { g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, R * .8, Math.PI * .98, Math.PI * 1.42); g.stroke(); }
      }
      frames.push(c);
    }
    return { frames, fps: 12, px: .5, smooth: true, w: s, h: s, ox: s / 2, oy: s / 2 };
  });

  // ------------------------------------------------------------------ explosions: impact stars, ink splatter, sound words
  const WORDS = ['KRAK!', 'BOOM!', 'WHAM!', 'KA-BLAM!', 'FWOOSH!'];
  const booms = [new Map(), new Map(), new Map()], turn = [0, 0, 0], seen = [0, 0, 0];
  function makeBoom(size, v) {
    const d = [52, 112, 236][size], frames = [], n = [9, 11, 15][size], k3 = size === 2 ? 2 : 3;
    const R0 = d * .5, word = size === 2 ? WORDS[v] : null;
    for (let i = 0; i < n; i++) {
      const [c, g] = frame(d, d, k3), k = i / (n - 1), r = rng(91 + v * 13 + size), e = 1 - Math.pow(1 - k, 2.4); g.translate(d / 2, d / 2);
      // ink splatter flung out
      const drops = [6, 12, 22][size];
      for (let j = 0; j < drops; j++) { const a = r() * TAU, sp = .45 + r() * .5, x = Math.cos(a) * R0 * sp * (.25 + .75 * e), y = Math.sin(a) * R0 * sp * (.25 + .75 * e), q = R0 * (.02 + r() * .055) * (1 - k); if (q < .3) continue; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = j % 4 === 3 ? [RED, CYN, YEL][j % 3] : INK; g.beginPath(); g.ellipse(0, 0, q * 2.1, q, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(-q * 3.4, 0, q * .5, q * .4, 0, 0, TAU); g.fill(); g.restore(); }
      // smoke puffs, inked, with halftone bellies, breaking up
      if (size > 0 && k > .2) for (let j = 0; j < 6 + size * 2; j++) { const a = j / (6 + size * 2) * TAU + r() * .8, di = R0 * (.22 + .42 * e) * (.7 + r() * .5), q = R0 * (.13 + r() * .11) * Math.sin(Math.min(1, (k - .2) / .8) * Math.PI * .86 + .25); if (q < 1) continue; const x = Math.cos(a) * di, y = Math.sin(a) * di - e * R0 * .08; blob(g, x, y, q, q, rng(j + 3), .2, 9); g.globalAlpha = k > .72 ? (1 - k) / .28 : 1; fillInk(g, PAPER, 1.2 + size * .6); g.save(); g.clip(); g.fillStyle = halftone(g, '#6a5aa0', 3.4 + size, 1 + size * .35); g.beginPath(); g.arc(x + q * .4, y + q * .5, q * .9, 0, TAU); g.fill(); g.restore(); g.globalAlpha = 1; }
      // the impact star
      if (k < .62) {
        const gr = k < .12 ? .7 + k * 2.6 : 1, fade = k > .4 ? 1 - (k - .4) / .22 : 1, q = R0 * .86 * gr * (.72 + .28 * e), rot = r() * 3 + k * .4;
        const rs = rng(17 + v + i * 3);
        g.globalAlpha = fade;
        burst(g, 0, 0, 9 + size * 2, q * .5, q, rs, rot); fillInk(g, RED, 1.6 + size);
        burst(g, 0, 0, 8 + size * 2, q * .4 * fade, q * .76 * fade, rs, rot + .3); fillInk(g, ORA);
        burst(g, 0, 0, 7 + size, q * .32 * fade, q * .56 * fade, rs, rot + .1); fillInk(g, YEL);
        burst(g, 0, 0, 7, q * .2 * fade, q * .34 * fade, rs, rot + .5); fillInk(g, '#fffdf0');
        g.globalAlpha = 1;
      }
      // speed lines
      if (i > 0 && k < .7) { g.strokeStyle = INK; const rs = rng(5 + v); for (let j = 0; j < 9 + size * 5; j++) { const a = rs() * TAU, a0 = R0 * (.55 + .35 * e + rs() * .1), a1 = Math.min(R0 * .99, a0 + R0 * (.1 + rs() * .22) * (1 - k)); if (a1 <= a0) continue; g.lineWidth = (1 + size * .7) * (1 - k) + .3; g.beginPath(); g.moveTo(Math.cos(a) * a0, Math.sin(a) * a0); g.lineTo(Math.cos(a) * a1, Math.sin(a) * a1); g.stroke(); } }
      // a broken brush ring at the end
      if (k > .3) { g.strokeStyle = INK; g.lineWidth = R0 * .045 * (1 - k) + .4; const q = R0 * (.5 + .44 * e); for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(0, 0, q, j * 1.6 + v, j * 1.6 + v + .9 * (1 - k * .6)); g.stroke(); } }
      // the sound word in its boom frame
      if (word && i > 0 && i < n - 2) {
        const pop = i === 1 ? .72 : i === 2 ? 1.14 : 1, al = i > n - 5 ? (n - 2 - i) / 3 : 1;
        g.save(); g.globalAlpha = al; g.rotate([-.14, .11, -.08, .09, -.12][v]); g.scale(pop, pop);
        const fs = word.length > 6 ? 40 : 52; g.font = `${fs}px ${HEAD}`; const tw = g.measureText(word).width;
        burst(g, 0, 0, 13, tw * .52, tw * .66, rng(v + 4), .1, .6); fillInk(g, v % 2 ? PAPER : '#fff3b0', 2.6);
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = INK; g.strokeText(word, 0, 2);
        g.fillStyle = v % 2 ? CYN : RED; g.fillText(word, 2.6, 4.2); g.fillStyle = v % 2 ? RED : YEL; g.fillText(word, 0, 2);
        g.restore();
      }
      frames.push(c);
    }
    return { frames, fps: [26, 22, 16][size], px: .5, smooth: true, w: d, h: d, ox: d / 2, oy: d / 2 };
  }
  // A new word each time a fresh explosion starts (no big blast on screen for a moment).
  const boom = size => {
    if (size === 2) { const now = performance.now(); if (seen[2] && now - seen[2] > 250) turn[2] = (turn[2] + 1) % WORDS.length; seen[2] = now; }
    return memo(booms[size], turn[size], () => makeBoom(size, turn[size]));
  };

  // ------------------------------------------------------------------ particles and strokes
  const stamps = new Map();
  const stamp = (col, v) => memo(stamps, col + v, () => {
    const [c, g] = frame(16, 16, 3), r = rng(v * 7 + 2); g.translate(8, 8);
    if (v === 0) { blob(g, 1, 0, 5.4, 3.4, r, .3, 9); fillInk(g, col, 1.3); g.beginPath(); g.arc(-6, 0, 1.3, 0, TAU); fillInk(g, col, .7); }
    else if (v === 1) { path(g, [7, 0, 2, 2, 0, 6, -2, 2, -7, 0, -2, -2, 0, -6, 2, -2]); fillInk(g, col, 1.3); }
    else { path(g, [7.4, 0, -4, 2.8, -6.6, 0, -4, -2.8]); fillInk(g, col, 1.2); }
    g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(.6, -1, 1.1, 0, TAU); g.fill();
    return c;
  });
  function spark(g, x, y, size, color, life, rot = 0) {
    const s = size * (1.1 + life * 1.1), v = (size * 7 + color.charCodeAt(1)) % 3 | 0;
    g.save(); g.translate(x, y); g.rotate(rot); if (life < .3) g.globalAlpha *= life / .3; g.drawImage(stamp(color, v), -s, -s, s * 2, s * 2); g.restore();
  }
  // A brush stroke from a to b: ragged edges, ink around, white running through the middle.
  function stroke(g, x1, y1, x2, y2, w, t, seed) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux, n = Math.max(3, Math.min(60, L / 18 | 0)), tick = Math.floor(t * 12);
    const h = i => { const q = Math.sin((i + seed) * 127.1 + tick * 311.7) * 43758.5; return q - Math.floor(q) - .5; };
    g.beginPath();
    for (let i = 0; i <= n; i++) { const a = i / n * L, q = w / 2 * (1 + h(i) * .42) * (i === 0 ? .7 : 1); g[i ? 'lineTo' : 'moveTo'](x1 + ux * a + nx * q, y1 + uy * a + ny * q); }
    for (let i = n; i >= 0; i--) { const a = i / n * L, q = w / 2 * (1 + h(i + 71) * .42) * (i === 0 ? .7 : 1); g.lineTo(x1 + ux * a - nx * q, y1 + uy * a - ny * q); }
    g.closePath();
    return { L, ux, uy, nx, ny, h, tick };
  }
  function beam(g, x1, y1, x2, y2, width, color, t) {
    const w = Math.max(2, width); g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    const s = stroke(g, x1, y1, x2, y2, w * 1.18, t, 1); g.lineWidth = 4.5; g.strokeStyle = INK; g.stroke(); g.fillStyle = color; g.fill();
    stroke(g, x1, y1, x2, y2, w * .66, t, 9); g.fillStyle = mixHex(color.length === 7 ? color : '#ff4f8a', '#ffffff', .55); g.fill();
    stroke(g, x1, y1, x2, y2, w * .34, t, 23); g.fillStyle = '#fffdf2'; g.fill();
    // speed lines running down the stroke
    g.lineWidth = 1.3;
    for (let i = 0; i < 9; i++) { const k = (i * .137 + t * 2.3) % 1, a = k * s.L, off = (i % 2 ? 1 : -1) * (w * .68 + 3 + (i * 5 % 9)), l = 14 + i * 7 % 22; g.strokeStyle = i % 3 ? INK : color; g.beginPath(); g.moveTo(x1 + s.ux * a + s.nx * off, y1 + s.uy * a + s.ny * off); g.lineTo(x1 + s.ux * (a + l) + s.nx * off, y1 + s.uy * (a + l) + s.ny * off); g.stroke(); }
    const r = rng(s.tick); burst(g, x1, y1, 9, w * .45, w * .95 + 3, r, s.tick); fillInk(g, color, 2); burst(g, x1, y1, 7, w * .22, w * .52, r, s.tick + 1); fillInk(g, '#fffdf2');
    g.restore();
  }
  function bolt(g, p, color, t) {
    if (p.length < 4) return; const tick = Math.floor(t * 12);
    const q = []; for (let i = 0; i < p.length; i += 2) { const j = i && i < p.length - 2 ? 1 : 0, h = Math.sin(i * 91.7 + tick * 17.3) * 4 * j; q.push(p[i] + h, p[i + 1] - h * .6); }
    g.save(); g.lineJoin = 'miter'; g.miterLimit = 3; g.lineCap = 'round';
    for (const [w, c] of [[8.5, INK], [5, color], [1.8, '#fffdf2']]) { g.lineWidth = w; g.strokeStyle = c; path(g, q, false); g.stroke(); }
    const x = q[q.length - 2], y = q[q.length - 1]; burst(g, x, y, 6, 3, 9, rng(tick), tick); fillInk(g, color, 1.6); g.restore();
  }
  function telegraph(g, x1, y1, x2, y2, width, k) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx), w = Math.max(6, width);
    g.save(); g.translate(x1, y1); g.rotate(ang); g.lineCap = 'round';
    g.globalAlpha = .1 + .16 * k; g.fillStyle = RED; g.fillRect(0, -w / 2, L, w);
    g.globalAlpha = .25 + .45 * k; g.strokeStyle = RED; g.lineWidth = 1.6; g.beginPath(); for (let x = 0; x < L; x += 11) { g.moveTo(x, w / 2 * k); g.lineTo(x + w * .45 * k, -w / 2 * k); } g.stroke();
    g.globalAlpha = .65 + .35 * k;
    for (const s of [-1, 1]) { g.setLineDash([16, 9]); g.lineDashOffset = -k * 90; g.beginPath(); g.moveTo(0, s * w / 2); g.lineTo(L, s * w / 2); g.strokeStyle = PAPER; g.lineWidth = 4.5; g.stroke(); g.strokeStyle = RED; g.lineWidth = 2.6; g.stroke(); }
    g.setLineDash([]); g.strokeStyle = INK; g.lineWidth = 1 + 2 * k; g.beginPath(); g.moveTo(0, 0); g.lineTo(L, 0); g.stroke();
    g.restore();
  }
  function ring(g, x, y, r, color, k) {
    if (r <= 0 || k <= 0) return; const rot = r * .02 + (x + y) * .01;
    g.save(); g.lineCap = 'round'; g.globalAlpha *= Math.min(1, k * 1.6);
    for (let i = 0; i < 3; i++) {
      const a0 = rot + i * TAU / 3, a1 = a0 + TAU / 3 - .28 - (1 - k) * .5;
      g.beginPath(); g.arc(x, y, r, a0, a1); g.strokeStyle = INK; g.lineWidth = 2.6 + 6 * k; g.stroke();
      g.strokeStyle = color; g.lineWidth = .8 + 4.2 * k; g.stroke();
      g.beginPath(); g.arc(x, y, r - 1 - 2 * k, a0 + .2, a1 - .35); g.strokeStyle = '#fffdf2'; g.lineWidth = .5 + 1.4 * k; g.stroke();
    }
    g.restore();
  }
  function flame(g, x, y, size, t) {
    const tick = Math.floor(t * 12), j = q => { const v = Math.sin(tick * 12.9 + q * 78.2) * 43758.5; return v - Math.floor(v) - .5; };
    const l = size * (1 + .32 * j(1));
    g.save(); g.lineJoin = 'round';
    const tongue = (w, len, o) => { g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 1.5, y + len * .45, x + j(o) * w * 1.6, y + len); g.quadraticCurveTo(x + w * .2, y + len * .55, x + w * .5, y + len * .5); g.quadraticCurveTo(x + w * 1.4, y + len * .45, x + w, y); g.closePath(); };
    tongue(4.4, l * 1.25, 2); fillInk(g, ORA, 1.7); tongue(2.8, l * .82, 3); fillInk(g, YEL); tongue(1.5, l * .46, 4); fillInk(g, '#fffdf2');
    g.fillStyle = INK; g.fillRect(x + j(5) * 7 - .8, y + l * 1.35 + j(6) * 3, 1.6, 3.2);
    g.restore();
  }
  function shield(g, x, y, r, k, t) {
    if (k <= 0) return; const tick = Math.floor(t * 12);
    g.save(); g.translate(x, y); g.lineCap = 'round';
    const a = g.globalAlpha;
    g.globalAlpha = a * (.1 + .12 * k); g.fillStyle = CYN; blob(g, 0, 0, r, r, rng(tick), .03); g.fill();
    g.globalAlpha = a * (.18 + .3 * k); g.save(); blob(g, 0, 0, r, r, rng(tick), .03); g.arc(-5, -6, r * .93, 0, TAU, true); g.clip('evenodd'); g.fillStyle = halftone(g, '#0a86c8', 4.5, 1.3); g.fillRect(-r, -r, r * 2, r * 2); g.restore();
    g.globalAlpha = a * (.4 + .6 * k);
    blob(g, 0, 0, r, r, rng(tick + 3), .045); g.strokeStyle = INK; g.lineWidth = 2.2; g.stroke();
    blob(g, 0, 0, r - 2.2, r - 2.2, rng(tick + 9), .05); g.strokeStyle = CYN; g.lineWidth = 1.5 + 2 * k; g.stroke();
    g.strokeStyle = '#fffdf2'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r - 7, Math.PI * 1.08, Math.PI * 1.4); g.stroke(); g.beginPath(); g.arc(0, 0, r - 7, Math.PI * 1.47, Math.PI * 1.52); g.stroke();
    g.restore();
  }
  function charge(g, x, y, r, color, k, t) {
    const tick = Math.floor(t * 12);
    g.save(); g.lineCap = 'round';
    for (let i = 0; i < 11; i++) { // speed strokes rushing in
      const a = i * 2.39996 + tick * .13, q = ((i * .37 - t * 1.6) % 1 + 1) % 1, d0 = r * (.9 + q * 3.1), d1 = d0 + r * (.55 + k * .5), c = Math.cos(a), s = Math.sin(a), wd = (1.2 + 2.6 * k) * (1 - q * .6);
      path(g, [x + c * d0, y + s * d0, x + c * d1 - s * wd, y + s * d1 + c * wd, x + c * d1 + s * wd, y + s * d1 - c * wd]); fillInk(g, i % 3 ? INK : color);
    }
    const rr = rng(tick + 5), q = r * (.35 + .85 * k);
    burst(g, x, y, 9, q * .72, q * 1.35, rr, tick * .5); fillInk(g, color, 2.2);
    burst(g, x, y, 7, q * .46, q * .82, rr, tick * .9); fillInk(g, YEL);
    blob(g, x, y, q * .42, q * .42, rr, .15); fillInk(g, '#fffdf2');
    if (k > .7) { g.strokeStyle = color; g.lineWidth = 2; blob(g, x, y, q * 1.75, q * 1.75, rr, .1); g.setLineDash([9, 7]); g.stroke(); g.setLineDash([]); }
    g.restore();
  }
  function danger(g, m, k, t, hit) {
    const tick = Math.floor(t * 12);
    const shape = (j, grow = 0, part = 1) => {
      const r = rng(tick * 3 + j);
      if (m.shape === 'circle') blob(g, m.x, m.y, m.r * part + grow, m.r * part + grow, r, .06, 20);
      else if (m.shape === 'cone') { g.beginPath(); g.moveTo(m.x, m.y); const rad = m.r * part + grow; for (let i = 0; i <= 12; i++) { const a = m.ang - m.spread / 2 + m.spread * i / 12, q = rad * (1 + (r() - .5) * .04); g.lineTo(m.x + Math.cos(a) * q, m.y + Math.sin(a) * q); } g.closePath(); }
      else { const a = Math.atan2(m.y2 - m.y1, m.x2 - m.x1), w = m.w * (part < 1 ? part : 1) / 2 + grow, nx = -Math.sin(a) * w, ny = Math.cos(a) * w; g.beginPath(); for (let i = 0; i <= 10; i++) { const q = i / 10, jt = (r() - .5) * 4; g.lineTo(lerp(m.x1, m.x2, q) + nx * (1 + jt / (w + 1)), lerp(m.y1, m.y2, q) + ny * (1 + jt / (w + 1))); } for (let i = 10; i >= 0; i--) { const q = i / 10, jt = (r() - .5) * 4; g.lineTo(lerp(m.x1, m.x2, q) - nx * (1 + jt / (w + 1)), lerp(m.y1, m.y2, q) - ny * (1 + jt / (w + 1))); } g.closePath(); }
    };
    g.save(); g.lineJoin = 'round';
    if (hit) {
      shape(1); g.globalAlpha = .8; g.fillStyle = '#fff6c8'; g.fill(); g.globalAlpha = 1; g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4; g.strokeStyle = RED; g.stroke();
      const cx = m.shape === 'lane' ? (m.x1 + m.x2) / 2 : m.x, cy = m.shape === 'lane' ? (m.y1 + m.y2) / 2 : m.y, rad = m.shape === 'circle' ? m.r : m.shape === 'cone' ? m.r * .4 : m.w;
      burst(g, cx, cy, 11, rad * .35, rad * .8, rng(tick), tick); fillInk(g, YEL, 2.5);
      g.restore(); return;
    }
    const pulse = k > .6 && tick % 2;
    shape(1); g.globalAlpha = .12 + .16 * k; g.fillStyle = RED; g.fill();
    g.save(); g.clip(); g.globalAlpha = .3 + .35 * k; g.strokeStyle = RED; g.lineWidth = 3;
    const [bx, by, br] = m.shape === 'lane' ? [(m.x1 + m.x2) / 2, (m.y1 + m.y2) / 2, Math.hypot(m.x2 - m.x1, m.y2 - m.y1) / 2 + m.w / 2] : [m.x, m.y, m.r];
    g.beginPath(); for (let v = -br * 2; v <= br * 2; v += 13) { g.moveTo(bx + v - br, by + br); g.lineTo(bx + v + br, by - br); } g.stroke(); g.restore();
    // the fill that says "when"
    g.globalAlpha = .2 + .3 * k; shape(5, 0, Math.max(.02, k)); g.fillStyle = RED; g.fill();
    g.globalAlpha = 1;
    shape(1, 1.5); g.lineWidth = 7; g.strokeStyle = PAPER; g.stroke(); g.lineWidth = 3.6 + k * 1.6; g.strokeStyle = pulse ? '#ff8a1c' : RED; g.stroke();
    shape(2, 4); g.lineWidth = 1.4; g.strokeStyle = INK; g.globalAlpha = .5 + .5 * k; g.stroke(); g.globalAlpha = 1;
    if (m.shape === 'circle' && m.r > 24) { g.font = `${Math.min(40, m.r * .7) * (1 + .08 * (tick % 2))}px ${HEAD}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5; g.strokeStyle = PAPER; g.strokeText('!', m.x, m.y); g.fillStyle = RED; g.fillText('!', m.x, m.y); }
    g.restore();
  }

  // ------------------------------------------------------------------ weather: drifting ink, petals, scraps of paper
  function weather(g, i, t) {
    const T = THEMES[i], h = (n, k) => { const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v); }, tick = Math.floor(t * 12);
    g.save(); g.lineCap = 'round';
    const N = T.kind === 'space' ? 5 : 22;
    for (let n = 0; n < N; n++) {
      const sp = .4 + h(n, 1), x = h(n, 2) * 520 - 20, y = ((h(n, 3) * 800 + t * 46 * sp) % 800) - 40, s = 1.4 + h(n, 4) * 2.4, wob = Math.sin(tick * .35 + n) * 5;
      if (T.kind === 'space') { const q = (t * .23 + h(n, 5)) % 1; if (q > .12) continue; const xx = h(n, 6) * 480 + q * 600, yy = h(n, 7) * 400 + q * 900; g.strokeStyle = 'rgba(251,243,222,.7)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx - 16, yy - 24); g.stroke(); }
      else if (T.kind === 'water') { if (n % 3) continue; g.strokeStyle = 'rgba(251,243,222,.75)'; g.lineWidth = 1.3; g.beginPath(); g.arc(x + wob, y, s * 2.4, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
      else if (T.kind === 'lava' || T.kind === 'organic') { const yy = 760 - y; g.fillStyle = T.kind === 'lava' ? (n % 2 ? '#ffd23f' : '#ff6a13') : '#c8ff6a'; g.globalAlpha = .7; g.beginPath(); g.arc(x + wob * 2, yy, s * .8, 0, TAU); g.fill(); g.lineWidth = .8; g.strokeStyle = INK; g.stroke(); }
      else if (T.kind === 'sky' || T.id === 'ice') { g.globalAlpha = .9; g.strokeStyle = PAPER; g.lineWidth = 1.5; if (T.kind === 'sky') { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 2, y + 14, x, y + 30 * sp); g.stroke(); } else { const a = tick * .2 + n; g.beginPath(); for (let j = 0; j < 3; j++) { const c = Math.cos(a + j * 1.047) * s * 1.4, d = Math.sin(a + j * 1.047) * s * 1.4; g.moveTo(x + wob - c, y - d); g.lineTo(x + wob + c, y + d); } g.stroke(); } }
      else if (T.kind === 'grid') { g.globalAlpha = .5; g.fillStyle = n % 2 ? MAG : CYN; g.fillRect(x, y, s, s * 2.4); }
      else { // leaves, grit and scraps
        g.save(); g.translate(x + wob * 2, y); g.rotate(tick * .18 * (n % 2 ? 1 : -1) + n); g.globalAlpha = .6;
        if (n % 4 === 0) { g.fillStyle = T.id === 'forest' ? '#ff8fc0' : PAPER; path(g, [-s * 1.8, 0, 0, -s, s * 1.8, 0, 0, s * .7]); g.fill(); g.lineWidth = .7; g.strokeStyle = INK; g.stroke(); } else { g.fillStyle = INK; g.globalAlpha = .28; g.beginPath(); g.ellipse(0, 0, s * .9, s * .45, 0, 0, TAU); g.fill(); }
        g.restore();
      }
      g.globalAlpha = 1;
    }
    g.restore();
  }

  // ------------------------------------------------------------------ HUD: hand-lettered
  const hud = {
    text(g, s, x, y, size, align = 'left', col = '#ffffff') {
      g.save(); const big = size >= 12.5, fs = big ? size * 1.24 : size * 1.1;
      g.font = big ? `${fs}px ${HEAD}` : `700 ${fs}px ${BODY}`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (big && 'letterSpacing' in g) g.letterSpacing = (fs * .045).toFixed(1) + 'px';
      const yy = y + (big ? fs * .045 : 0), o = Math.max(1, size * .09);
      g.lineWidth = Math.max(3.4, size * .3); g.strokeStyle = INK; g.strokeText(s, x + o, yy + o); g.strokeText(s, x, yy);
      g.fillStyle = col.toLowerCase() === '#ffffff' ? '#fffbe9' : col; g.fillText(s, x, yy); g.restore();
    },
    bar(g, x, y, w, h, f, col) {
      g.save(); g.lineJoin = 'round'; const q = w * clamp(f);
      path(g, [x - 2, y - 1.6, x + w * .5, y - 2.4, x + w + 2.4, y - 1.4, x + w + 1.4, y + h + 1.8, x + w * .4, y + h + 1.2, x - 1.6, y + h + 2]); g.fillStyle = PAPER; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      if (q > 0) { path(g, [x, y, x + q, y, x + Math.max(0, q - 2.5), y + h * .55, x + q, y + h, x, y + h]); g.fillStyle = col; g.fill(); g.fillStyle = 'rgba(255,253,242,.6)'; g.fillRect(x + 1, y + 1, Math.max(0, q - 5), Math.max(1, h * .22)); g.fillStyle = 'rgba(20,18,51,.25)'; g.fillRect(x, y + h * .72, Math.max(0, q - 1), h * .28); }
      g.restore();
    },
    pip(g, x, y, size, kind, full) {
      const s = size / 2, col = { hull: '#ff3d52', bomb: ORA, shield: CYN, bolt: YEL, pixel: MAG }[kind] || YEL;
      g.save(); g.translate(x, y); g.lineJoin = 'round';
      const shape = () => {
        g.beginPath();
        if (kind === 'hull') { g.moveTo(0, s * .95); g.bezierCurveTo(-s * 1.5, -s * .05, -s * .75, -s * 1.25, 0, -s * .4); g.bezierCurveTo(s * .75, -s * 1.25, s * 1.5, -s * .05, 0, s * .95); }
        else if (kind === 'bomb') { g.arc(-s * .08, s * .16, s * .74, 0, TAU); g.moveTo(s * .2, -s * .55); g.rect(s * .12, -s * .82, s * .48, s * .42); }
        else if (kind === 'shield') path(g, [0, -s, s * .9, -s * .65, s * .72, s * .35, 0, s, -s * .72, s * .35, -s * .9, -s * .65]);
        else if (kind === 'bolt') path(g, [s * .2, -s * 1.05, -s * .75, s * .15, -s * .08, s * .15, -s * .28, s * 1.05, s * .78, -s * .22, s * .1, -s * .22]);
        else path(g, [-s * .72, -s * .72, s * .72, -s * .72, s * .72, s * .72, -s * .72, s * .72]);
      };
      shape(); g.lineWidth = 3.6; g.strokeStyle = PAPER; g.stroke();
      shape(); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke(); g.fillStyle = full ? col : '#cfc6b4'; g.fill();
      if (!full) { g.save(); g.clip(); g.fillStyle = halftone(g, '#56507a', 3, .8); g.fillRect(-s, -s, size, size); g.restore(); }
      else { g.strokeStyle = '#fffdf2'; g.lineWidth = Math.max(1, s * .2); g.lineCap = 'round'; g.beginPath(); g.arc(-s * .12, -s * .02, s * .48, Math.PI * 1.02, Math.PI * 1.4); g.stroke(); }
      if (kind === 'bomb') { g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(s * .45, -s * .8); g.quadraticCurveTo(s * .7, -s * 1.25, s * .95, -s * .9); g.stroke(); if (full) { g.fillStyle = YEL; g.fillRect(s * .8, -s * 1.05, s * .32, s * .32); } }
      g.restore();
    },
    panel(g, x, y, w, h) { // a caption box: ink on a dark wash with a paper keyline
      const r = rng(hashStr(w + 'x' + h)), j = () => (r() - .5) * 2.4;
      const p = [x + j(), y + j(), x + w * .5, y + j(), x + w + j(), y + j(), x + w + j(), y + h + j(), x + w * .45, y + h + j(), x + j(), y + h + j()];
      g.save(); g.lineJoin = 'round';
      g.translate(3, 3.5); path(g, p); g.fillStyle = 'rgba(20,18,51,.35)'; g.fill(); g.translate(-3, -3.5);
      path(g, p); g.fillStyle = 'rgba(34,28,78,.9)'; g.fill();
      g.save(); g.clip(); g.fillStyle = halftone(g, 'rgba(120,108,200,.45)', 5, 1.3); g.beginPath(); g.moveTo(x + w, y); g.lineTo(x + w, y + h); g.lineTo(x + w - Math.min(w * .4, h * 2.2), y + h); g.fill(); g.restore();
      path(g, p); g.lineWidth = 3.4; g.strokeStyle = INK; g.stroke();
      if (w > 20 && h > 14) { g.strokeStyle = PAPER; g.lineWidth = 1; g.strokeRect(x + 2.6, y + 2.6, w - 5.2, h - 5.2); }
      g.restore();
    }
  };

  // ------------------------------------------------------------------ the world in 3D, and stills of it
  const liveWorld = GL3.world(style), shots = new Map();
  const worldShot = i => {
    if (!ok()) return ERAS[0].world(i).base;
    return memo(shots, i, () => { const c = mkCanvas(512, 960), r = GL3.render({ style, items: WORLD3.items(i, 660, 1.2), world: { theme: i, scroll: 660, shift: 0 }, view: [13, -8, 454, 851], scale: 512 / 454, t: 1.2 }); if (r) c.getContext('2d').drawImage(r.canvas, 0, 0, r.w, r.h, 0, 0, 512, 960); return c; });
  };

  // ------------------------------------------------------------------ title: the splash page
  const pages = new Map();
  function layout(w, h) {
    if (w > h * .95) { const u = Math.min(w / 1200, h / 800); return { wide: true, u, mech: [w * .735, h * .635, 5.9 * u], boss: [w * .605, h * .28, 2.05 * u] }; }
    const u = Math.min(w / 390, h / 800);
    return { wide: false, u, mech: [w * .54, h * .37, 3.2 * u], boss: [w * .47, h * .14, 1.16 * u] };
  }
  function splat(g, x, y, r, col, rr) {
    g.fillStyle = col; blob(g, x, y, r, r * .9, rr, .5, 13); g.fill();
    for (let i = 0; i < 26; i++) { const a = rr() * TAU, d = r * (1.05 + rr() * 1.5), q = r * (.03 + rr() * .11) * (2.4 - d / r) * .7; if (q <= .3) continue; g.save(); g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d); g.rotate(a); g.beginPath(); g.ellipse(0, 0, q * 2, q, 0, 0, TAU); g.fill(); g.restore(); }
  }
  function page(w, h) {
    const L = layout(w, h), u = L.u, [c, g] = frame(w, h, 2), R = rng(7);
    const [X, Y, k] = L.mech, [BX, BY] = L.boss, s = k / 6;
    g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
    // the notebook it all began in
    g.strokeStyle = 'rgba(80,130,205,.34)'; g.lineWidth = 1.2; g.beginPath(); for (let y = 34; y < h; y += 28) { g.moveTo(0, y); g.quadraticCurveTo(w / 2, y + (R() - .5) * 3, w, y); } g.stroke();
    const mx = L.wide ? Math.max(34, w * .045) : 26;
    g.strokeStyle = 'rgba(224,60,80,.55)'; g.beginPath(); g.moveTo(mx, 0); g.lineTo(mx, h); g.moveTo(mx + 4, 0); g.lineTo(mx + 4, h); g.stroke();
    for (const q of [.14, .5, .86]) { g.fillStyle = '#c9bea2'; g.beginPath(); g.arc(mx / 2, h * q, mx * .2, 0, TAU); g.fill(); g.fillStyle = '#4a4266'; g.beginPath(); g.arc(mx / 2 + 1, h * q + 1.5, mx * .15, 0, TAU); g.fill(); }
    // the big painted panel breaking out over the page
    const pan = L.wide ? [w * .445, h * .055, w * .975, h * .035, w * .955, h * .955, w * .385, h * .925] : [w * .1, h * .018, w * .975, h * .032, w * .95, h * .555, w * .045, h * .58];
    g.save(); path(g, pan); g.fillStyle = '#2b2f86'; g.fill(); g.clip();
    const wash = (x, y, r, col, al) => { g.globalAlpha = al; for (let i = 0; i < 3; i++) { blob(g, x + (R() - .5) * r * .2, y + (R() - .5) * r * .2, r * (1 - i * .16), r * (.82 - i * .12), R, .34, 17); g.fillStyle = col; g.fill(); if (!i) { g.lineWidth = 2; g.strokeStyle = 'rgba(20,18,51,.35)'; g.stroke(); } } g.globalAlpha = 1; };
    const S = Math.max(w, h) * (L.wide ? .5 : .42);
    wash(X + 40 * u, Y - 40 * u, S * .95, '#1f9fd0', .36);
    wash(BX, BY, S * .5, '#e8356d', .5);
    wash(X, Y - 20 * u, S * .46, '#ffb52e', .55);
    wash(X - 10, Y - 40 * s, S * .25, '#fff2b8', .6);
    // sunburst of speed lines from behind the hero
    for (let i = 0; i < 90; i++) { const a = i / 90 * TAU + R() * .05, r0 = (110 + R() * 110) * s * 1.4, r1 = S * 2, wd = .004 + R() * .012; g.fillStyle = i % 3 ? 'rgba(20,18,51,.55)' : 'rgba(251,243,222,.55)'; path(g, [X + Math.cos(a) * r0, Y + Math.sin(a) * r0, X + Math.cos(a - wd) * r1, Y + Math.sin(a - wd) * r1, X + Math.cos(a + wd) * r1, Y + Math.sin(a + wd) * r1]); g.fill(); }
    // halftone corners
    for (const [x, y] of [[pan[2], pan[3]], [pan[6], pan[7]]]) { const gr = g.createRadialGradient(x, y, 0, x, y, S * .8); for (let i = 0; i < 4; i++) { g.save(); g.beginPath(); g.arc(x, y, S * (.62 - i * .12), 0, TAU); g.clip(); g.fillStyle = halftone(g, 'rgba(20,18,51,.42)', 9, 1 + i * .85); g.fillRect(x - S, y - S, S * 2, S * 2); g.restore(); } }
    splat(g, pan[4] - 30 * u, pan[5] - 90 * u, 40 * u + 8, INK, R);
    splat(g, pan[0] + 60 * u, pan[1] + 70 * u, 24 * u + 5, '#f4303f', R);
    g.restore();
    // panel border: two loose brush passes
    g.lineJoin = 'round'; path(g, pan); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2; g.save(); g.translate(3, -2); path(g, pan); g.stroke(); g.restore();
    // margin doodles from era 0, pen only
    g.strokeStyle = '#2b44a8'; g.lineWidth = 1.7; g.lineCap = 'round';
    const doodle = (x, y, sc) => { g.save(); g.translate(x, y); g.scale(sc, sc); g.rotate(-.12); path(g, [-9, -6, 9, -6, 12, 8, -12, 8]); g.stroke(); g.strokeRect(-5, -16, 10, 10); path(g, [-12, -4, -24, 6, -15, 9], false); g.stroke(); path(g, [12, -4, 24, 6, 15, 9], false); g.stroke(); path(g, [-6, 8, -9, 22, -3, 22], false); g.stroke(); path(g, [6, 8, 9, 22, 3, 22], false); g.stroke(); g.restore(); };
    if (L.wide) { doodle(w * .13, h * .14, 1.5 * u); g.font = `700 ${19 * Math.max(.7, u)}px ${BODY}`; g.fillStyle = '#2b44a8'; g.fillText('page 1: me', w * .165, h * .16); g.strokeStyle = 'rgba(70,60,110,.5)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(w * .27 + i * 22 * u, h * .11, (5 + i * 3) * u, 0, TAU); g.stroke(); } splat(g, w * .24, h * .3, 9 * u + 3, 'rgba(20,18,51,.85)', R); }
    splat(g, pan[6] + 6, pan[7] - 4, 16 * u + 5, INK, R);
    // the hero's captions
    const cap = (text, x, y, rot, fs, bg, fg) => { g.save(); g.translate(x, y); g.rotate(rot); g.font = `${fs}px ${HEAD}`; const tw = g.measureText(text).width + fs; g.fillStyle = INK; g.fillRect(-tw / 2 + 4, -fs * .72 + 4, tw, fs * 1.44); g.fillStyle = bg; g.fillRect(-tw / 2, -fs * .72, tw, fs * 1.44); g.lineWidth = 2.5; g.strokeStyle = INK; g.strokeRect(-tw / 2, -fs * .72, tw, fs * 1.44); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg; g.fillText(text, 0, fs * .08); g.restore(); };
    if (L.wide) cap('FROM ONE PENCIL LINE...', w * .555, h * .075, -.02, 25 * Math.max(.7, u), '#fff3b0', INK);
    return { c, L, pan };
  }
  const poses = new Map();
  function title(g, w, h, t) {
    if (!ok()) return ERAS[0].title(g, w, h, t);
    const P = memo(pages, w + 'x' + h, () => { if (pages.size > 2) pages.clear(); return page(w, h); }), L = P.L, u = L.u, [X, Y, k] = L.mech, [BX, BY, bk] = L.boss, tick = Math.floor(t * 12);
    g.save(); g.drawImage(P.c, 0, 0, w, h);
    g.save(); path(g, P.pan); g.clip();
    // ink still being drawn: strokes that race past
    g.lineCap = 'round';
    for (let i = 0; i < 14; i++) { const q = (t * (.5 + (i % 5) * .13) + i * .173) % 1, x = X + (i % 2 ? 1 : -1) * (70 + i * 23) * u * (L.wide ? 1.6 : .9), y = -100 + q * (h + 200), len = (60 + i * 9) * u; g.strokeStyle = i % 4 ? 'rgba(251,243,222,.8)' : INK; g.lineWidth = 1.5 + i % 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + len); g.stroke(); }
    g.restore();
    // hero and boss, one 3D picture, composed in a small space and printed large
    const f = k / 3.2, bob = Math.sin(t * 1.7) * 2.2;
    const mv = [210, 420], bv = [mv[0] + (BX - X) / f, mv[1] + (BY - Y) / f];
    const vx0 = Math.floor(Math.min(mv[0] - 125, bv[0] - 165 * bk / f)), vy0 = Math.floor(Math.min(mv[1] - 150, bv[1] - 135 * bk / f)), vx1 = Math.ceil(Math.max(mv[0] + 125, bv[0] + 165 * bk / f)), vy1 = Math.ceil(Math.max(mv[1] + 150, bv[1] + 135 * bk / f));
    const vw = vx1 - vx0, vh = vy1 - vy0, dev = Math.min(2.5, f * 2, 1500 / Math.max(vw, vh));
    const ent = (model, x, y) => { let e = poses.get(model); if (!e) poses.set(model, e = { model, seed: .3, lean: 0, lx: .3, ly: 1, x, y, time: 0 }); e.time = t; return RIGS[model] ? RIG.pose(e, t) : null; };
    const items = [
      ...GL3.pose('boss_compactor', bv[0], bv[1] - bob, ent('boss_compactor', bv[0], bv[1]), { scale: bk / f, rx: -.3, ry: .22 + Math.sin(t * .7) * .05, rot: -.09, z: -40 }),
      ...GL3.pose('mech', mv[0], mv[1] + bob, ent('mech', mv[0], mv[1]), { scale: 3.2, rx: -.42, ry: -.34 + Math.sin(t * .9) * .05, rot: .2, z: 30 })
    ];
    const r = GL3.render({ style, items, view: [vx0, vy0, vw, vh], scale: dev, t, eye: [mv[0] + 10, mv[1] + 330], D: 1000 });
    const sx = x => X + (x - mv[0]) * f, sy = y => Y + (y - mv[1]) * f;
    for (const [fx, fy] of [[-8.6, 31], [5.4, 31.5]]) flame(g, X + fx * k, Y + fy * k + bob * f, 9 * k, t + fx);
    if (r) { g.imageSmoothingEnabled = true; g.drawImage(r.canvas, 0, 0, r.w, r.h, sx(vx0), sy(vy0), vw * f, vh * f); }
    // shots leaping from the two barrels
    for (const [fx, fy, dx] of [[-9.8, -40.5, -.17], [23.8, -33.5, .15]]) for (let i = 0; i < 3; i++) {
      const q = (t * 1.5 + i / 3 + (dx > 0 ? .17 : 0)) % 1, l = 7 * k * (1 - q * .35), d = q * 30 * k, x = X + fx * k + dx * d, y = Y + fy * k - d, wd = 2.4 * k * (1 - q * .45);
      stroke(g, x, y + bob * f, x + dx * l, y - l + bob * f, wd, t, i + fx | 0); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#7ff0ff'; g.fill(); stroke(g, x, y + bob * f, x + dx * l, y - l + bob * f, wd * .4, t, i); g.fillStyle = '#fffdf2'; g.fill();
    }
    const bt = ['orb', 'star', 'orb', 'shard', 'orb', 'big'], bc = [MAG, '#ffb700', MAG, '#9b4dff', MAG, '#ff6a13'];
    for (let i = 0; i < (L.wide ? 16 : 11); i++) {
      const q = (t * .09 + i * .618) % 1, a = L.wide ? Math.PI * (.3 + (i % 8) / 7 * .75) : Math.PI * (.08 + (i % 8) / 7 * .84), d = (70 + q * (L.wide ? 440 : 200) / bk * u) * bk, x = BX + Math.cos(a) * d * 1.15, y = BY + Math.sin(a) * d * .85;
      if (Math.abs(x - X) < 40 * k && Math.abs(y - Y) < 42 * k) continue;
      drawSprite(g, bullet(bt[i % 6], bc[i % 6]), x, y, { t, scale: Math.max(.8, u * (L.wide ? 1.7 : 1.05)), rot: a - Math.PI / 2 });
    }
    // one great sound word
    const pop = 1 + (tick % 12 < 1 ? .09 : 0), wx = L.wide ? w * .875 : w * .8, wy = L.wide ? h * .17 : h * .25, fs = (L.wide ? 76 * u : 40 * u);
    g.save(); g.translate(wx, wy); g.rotate(.12); g.scale(pop, pop);
    burst(g, 0, 0, 14, fs * 1.15, fs * 1.55, rng(3), .2, .66); fillInk(g, YEL, 4);
    g.font = `${fs}px ${HEAD}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = fs * .16; g.strokeStyle = INK; g.strokeText('KRAK!', 0, fs * .08); g.fillStyle = CYN; g.fillText('KRAK!', fs * .05, fs * .13); g.fillStyle = RED; g.fillText('KRAK!', 0, fs * .08);
    g.restore();
    g.restore();
  }

  ERAS[7] = {
    name: 'Living ink', px: .5, smoothWorld: true,
    fonts: ['16px "Bangers"', '400 16px "Comic Neue"', '700 16px "Comic Neue"'],
    fontUrl: 'https://fonts.googleapis.com/css2?family=Bangers&family=Comic+Neue:wght@400;700&display=swap',
    sprite, bullet, boom, spark, beam, bolt, telegraph, ring, flame, shield, charge, danger, weather, title, hud, worldShot,
    world: i => ERAS[0].world(i),
    live: GL3.live(style), liveWorld, warmWorld: () => GL3.warm(style),
    shadows: null
  };
}
