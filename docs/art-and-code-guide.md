# Upgrade Upgrade Upgrade: art and code guide

Vertical bullet hell. You are a doodled mech that gets *remastered*: the player buys graphics upgrades one
channel at a time (Mech, Enemies, Bullets, Effects, World, HUD, Menus, Sound), each going
Sketch(0) -> Vector(8) -> 8-bit(1) -> 16-bit(2) -> 32-bit polygons(3) -> 3D(5) -> HD(4) -> Open world(6) -> Ink(7), pack numbers in brackets. So a 16-bit mech may fight HD enemies over a pencil-sketch world.
**Everything from every era must stay readable next to everything from any other era.**

Playfield: 480 x 720 logical px, portrait. The backing canvas is 960 x 1440 with ctx.scale(2,2), so 1 logical px = 2 device px.
Plain classic scripts, globals, no build, no modules, no external images. (`img/` holds the game's own drawings, made by `tools/stage.js`, for the before-and-after picture on the upgrade screen.) 2D canvas only. Loaded in order:
see index.html for the order (models, icons, rigs, patterns, rigs_foes, boss_a..d, draw, gl, world3, era0..era7, audio, data, game, view). Wrap your file in `{ ... }` so you leak no globals.
Read js/util.js (rng, noiseTile, sdPoly, BAYER4, colour helpers) and js/models.js (all shapes, THEMES, BULLET_TYPES, BULLET_COLORS) first. Do not edit files you do not own; if a shared thing is wrong, say so in your report.

## Era pack: js/eraN.js sets ERAS[N] = { ... }

- `name`, `px` (logical size of one art pixel), `fonts: ['16px "Family"']` (canvas fonts to preload), `fontUrl` (Google Fonts css2 URL or '')
- `sprite(name)` -> Sprite for MODELS[name]. MUST be cached (Map) and built lazily.
  Sprite = `{ frames:[canvas...], fps, px, smooth:boolean, w, h, ox, oy }`; w,h = logical size a frame is drawn at; ox,oy = logical distance from
  the frame's top-left corner to the model origin. Optional `banks`: 5 frame arrays, for lean -2..2 (mech only; the caller falls back to squeezing).
  Models are the source of silhouette and colour. Keep the silhouette within ~3px of the polygons, since hitboxes come from them, but be an ARTIST:
  add era-true detail. You may hand-override any model (custom drawing for `mech` and bosses is encouraged).
  Sprites with rotation (`spin`, missiles, bosses) are rotated live by the caller.
- `bullet(type, color)` -> Sprite of an enemy bullet, cached. `type` in BULLET_TYPES (value = radius), `color` a hex. needle and shard point UP (-y); caller rotates.
  Enemy bullets are the most important thing on screen: near-white core, saturated colour ring, dark outer edge, so they pop on white paper AND on black space.
- `boom(size)` -> Sprite, size 0|1|2 = about 44|90|190 logical px across; frames play once, fps set so S ~0.35s, M ~0.5s, L ~0.9s. No dark full-frame flashes.
- `spark(ctx, x, y, size, color, life, rot)` draws one debris particle, life 1 -> 0. Called up to 300x a frame: must be cheap.
- `beam(ctx, x1, y1, x2, y2, width, color, t)` a laser beam (t = seconds, for shimmer). Used by player and bosses.
- `bolt(ctx, pts, color, t)` lightning through flat pts [x,y,x,y...].
- `telegraph(ctx, x1, y1, x2, y2, width, k)` warning line before a beam, k 0 -> 1.
- `ring(ctx, x, y, r, color, k)` expanding shockwave / pickup ring, k life 1 -> 0.
- `flame(ctx, x, y, size, t)` thruster flame, base at x,y, pointing down, `size` ~8..18 long.
- `shield(ctx, x, y, r, k, t)` energy bubble, k strength 0..1.
- `world(i)` -> `{ base, over, light }` for THEMES[i], cached. `base`: opaque canvas for 512 x 960 logical px that loops seamlessly vertically.
  `over`: transparent canvas, same size and also looping, or null; it scrolls faster (near clouds, girders, haze) and must stay sparse and faint. `light`: true if the ground is bright.
  Scatter theme.props (your own sprites, varied rotation/scale, wrapping over the top/bottom seam). Each theme must look like its PLACE, not a recolour.
  Keep it LOWER in contrast and saturation than sprites: it is a backdrop. Budget: 600 ms per theme at most. Canvas may be any resolution; it is stretched to 512x960 (smoothing off unless `smoothWorld:true` on the pack).
- `weather(ctx, i, t)` optional cheap live ambience over the ground (dust, rain, embers, snow, stars), max ~40 particles, positions computed from t.
- `title(ctx, w, h, t)` the title screen picture, redrawn every frame at any size (360x700 phone to 1600x900), so cache the heavy parts per size.
  An illustrated poster in your era: the mech large and heroic, a boss looming, a place, atmosphere, bullets. Words sit over the bottom-left (view=title), so keep the hero right of centre on wide screens and in the upper half on tall ones.
- `hud`: canvas primitives in logical px
  - `text(ctx, str, x, y, size, align, color)` size = approx cap+descender px (10..40); must be readable on any background (outline or plate). align 'left'|'center'|'right', y = vertical middle.
  - `bar(ctx, x, y, w, h, frac, color)` meter. `pip(ctx, x, y, size, kind, full)` kind 'hull'|'bomb'|'shield'|'bolt'|'pixel', centred. `panel(ctx, x, y, w, h)` backing plate.

## The line of eras
`LINE` in js/data.js lists the packs in the order the player meets them. A pack keeps its number for life (js/eraN.js, css/eraN.css, orchestra N in js/audio.js); a step is a place on the line. `Pack(n)` takes a pack number, `Era(step)` takes a step. To add an era: write a new pack, add its number to `LINE`, its name to `ERA_NAMES`, a year to `ERA_YEARS`, a price to `ERA_COST`, a phase to Omega Build (js/boss_d.js) and one more entry to the HUD bonus list.

## Menu skin: css/eraN.css
Every selector starts with `[data-skin="N"]`. The markup is the same in all eras (js/menu.js); css/base.css holds structure, css/layout.css gives each era its own arrangement, css/eraN.css its looks. Parts: `.bar .logo .coin`, `.tabs .tab[aria-selected] .launch`, `.hub` with `.list` (`.group`, `.row[aria-current]` with `.ico .nm .nt .rt .lvl .track .grade`) and `.detail` (`.art .ba .txt .rows .chips .chip .act`), `.dialog`, `.verdict`, `.plate .year`, `.title`, `.play`, `.side`. No glow on buttons. Text at least 4.5:1.
Where score, hull and bombs sit during play belongs to the era too: `PLACE` in js/view.js.

## Test bench
`node tools/shot.js N view [theme] [width]` writes out/eraN-view[-theme].png. Views: sprites, bosses, bullets, boom, world, scene, menu, title.
LOOK at the PNGs (Read tool), judge them like an art director, and iterate. console errors are printed.
A pack that is missing pieces falls back to a flat placeholder pack in draw.js, so you can work piece by piece.

# Part two: joints, moves, 3D

## Rigs and moves (js/rigs.js, read its header first)
A rig cuts a model into joints; poses move joints; all eight eras draw the same pose. `boss_compactor` in js/boss_a.js is the worked example: copy its structure and its level of ambition.
What makes an attack fair and exciting, in order:
1. **Anticipation.** The body does something big and readable (limb raised, jaw opens, wings fold) for .5 to 1.1 s. Different attacks must look different from their first quarter second. Light up (`lit`) and `charge` only the part that will strike.
2. **Strike.** Fast (.06 to .15 s), overshoots, and the bullets leave from the moving part (`a.from(e, 'mouth')`), at the moment `yield* a.move(...)` returns.
3. **Follow through.** Recoil, wobble, settle. Never snap back.
Idle must never be still: breathing, treads, wings, eyes that follow the player (e.lx, e.ly = direction to the player, -1..1), leaning when it moves (e.lean, -1..1). Offset the phase of every joint a little.
Physical attacks use `a.mark` (danger zone) so the player can dodge the limb, and the limb must visibly reach the marked spot. Every boss needs: `intro`, at least 5 further moves, at least one physical attack, joints that break off (`breaks`), hit circles on limbs, and phases that use the moves for EVERY attack: no bullet pattern may start without a move leading into it. Long bullet streams use a held move (`hold: seconds`, `live(p, t)`).
Fairness: gaps of at least 40 px in walls and rings; no attack that hurts within .5 s of its first sign; lasers `a.laser(e, { on: 'point', ... })` start at a named point, `aim: Math.PI / 2` turns them with the joint. Keep overall bullet density and phase length close to what the file had before. Loop bodies must `yield` some time on every path.
You may add polygons with `extra` (jaws, inner parts, pistons, segments; keep the style of js/models.js) and replace old ones with `drop`. Limbs that stretch need a rod or segments that fill the gap. Keep a boss within about 260 x 230 px at rest and recognisable.
Verbs: read `const api` in js/game.js. e = the boss: x, y, side (twins: -1 / 1), phase, t.
Sounds you may name: servo charge roar slam swing laser missile punch zap phase warn boom0 boom1 boom2.

Bench (each takes seconds; LOOK at the PNGs):
- `node tools/shot.js ERA parts 0 1200 model=boss_x` polygons with index numbers and a coordinate grid
- `node tools/shot.js ERA hits 0 1200 model=boss_x` hit circles and named points
- `node tools/shot.js ERA idle 0 1200 model=boss_x` idle over time
- `node tools/shot.js ERA move 0 2000 "model=boss_x&move=slam&side=1"` film strip (leave out move= for all)
- `node tools/shot.js ERA fight 0 1440 "level=3&phase=1&from=1&every=.3"` the real game in stills (level from 0; `&waves=1` for the level itself; `mix=a,b,c,d,e,f` = eras of mech,enemies,bullets,effects,world,hud)
- `node tools/fuzz.js` must end with "0 problems". Set `OUT=out/yourname` in front of the command so your pictures land in your own folder. Many people share 4 CPU cores: run at most 2 benches at a time, and always with `timeout 55`.
Eras 0, 1, 4 and 5 are the ones to check a rig in (paper, pixels, painted, live 3D).

## New pack members for every era
- `fps` how often a pose changes on screen (sketch 10, 8-bit 12, 16-bit 18, 32-bit 24, later eras: leave out = every frame)
- `charge(ctx, x, y, r, color, k, t)` energy gathering at a muzzle, k 0 -> 1. `danger(ctx, m, k, t, hit)` ground warning, shapes circle/lane/cone: see the placeholder in js/draw.js. Danger must be unmistakable on every ground yet let bullets show through.
- `shadows: { dx, dy, alpha, scale }` flat shadows of flyers on a 2D ground.
- `limbs: 'own'` if your pack draws joints itself from `sprite('boss_x.claw+')`; without it the hand-made detail of the whole sprite is copied onto the joints.

## 3D styles (js/gl.js, packs 5, 6 and 7)
`const style = { name, glsl, post, bloom: true|false, bloomFrom: .8, selfShadow: true, outline: 0|px, sun: [.42, .5], eye: [240, 640], D: 1100 }`, then in the pack
`live: GL3.live(style)` (mech, enemies, bosses in real time), `liveWorld: GL3.world(style)`, `warmWorld: () => GL3.warm(style)`, `worldShot: i => canvas` (a still for the shop), `sprite: n => GL3.snap(style, n, {...})` cached (shots, pickups, icons; fall back to `ERAS[4].sprite(n)` when `!GL3.ok()`).
`glsl` must define `vec4 shade(Surf s, float g)` for objects (g = extra glow, 0..1+: attack wind-ups use it, must read clearly), `vec4 terrain(Surf s)` for the ground and `vec4 outline(Surf s)`. Read struct Surf, LIB and lamps() in gl.js. Return straight (not premultiplied) colour; values above 1 are fine and feed the bloom.
`post` must define `vec4 post(vec2 uv, vec4 c)` (uv is ready for col() and dat(): already scaled by uMax, do not scale it again): c is premultiplied, layers are transparent (uOpaque = 1 for the ground), so whatever you add outside a silhouette needs matching alpha. `col(u) dat(u) bloom(u) uPx` are there: dat = normal.xy, id, height, for ink lines.
Budget: must run 60 fps on a normal laptop at 960 x 1440: no loops over 16 taps in post, no noise with more than 4 octaves per fragment. Shader errors are printed by shot.js; a warning-free console is required.

# Part three: enemies with a home

Every level has its own cast. An enemy lives on ONE level and nobody shares. It must look like something that belongs in that place and works for that boss, seen as a 30 px silhouette at arm's length.
A cast is four ordinary enemies with different jobs (fodder that comes in numbers; a shooter; something heavy; an odd one that changes how you move) plus one elite.
Files: js/foes_a.js levels 1-3, js/foes_b.js 4-6, js/foes_c.js 7-10. Each holds, per enemy: `defModel(name, palette, k => {...}, { group: 'enemies' })` (verbs at the top of js/models.js), `rig(...)`, `FOES.name = {...}`, `FIRE.name` or `MINIS.mini_name`; and `WAVES[i] = '...'` for its levels (format above LEVELS in js/data.js; the extra FOES fields are listed in js/patterns.js).
Worked examples: `sniper`, `bomber`, `weaver` in js/rigs_foes.js (+ js/models.js) and `mini_crab` for an elite.

What good looks like
- **Silhouette first.** No two enemies in a level may share an outline, a size or a way of moving. Avoid the round-body-with-two-wings default. Asymmetry, long things, flat things, pairs and hanging things are welcome.
- **Movement is the personality.** At least half the cast uses its own `step`. Entering, doing its thing, and leaving should each be visible.
- **One idea each.** One attack, clearly announced by the body (.25 to .8 s wind-up), that differs from its neighbours in shape and rhythm. Use `die`, `kids`, `a.mark`, `a.laser` where the idea needs them.
- 6 to 16 polygons for an ordinary enemy, 14 to 30 for an elite. Real joints, never still. Colours: two or three plus one glowing eye/muzzle; it must stand out from its level's ground ramp (THEMES).
- Every enemy must also end: it dies, leaves the screen (`e.gone = true`) or both, in 14 s at most. No enemy may sit below y = 430 except while passing through. Nothing may appear or hurt within .5 s of its first sign, and nothing may come from below or beside the player without a mark.
- Numbers: hp 9-15 fodder, 45-70 shooter, 90-130 heavy, elite 650-800; `r` = hit radius, `v` = bolts (total per level about as before). Bullet speed 85-200 (330 only if announced by a line). Early levels: few bullets. `a.lv` = level from 0.
- Waves: keep the length, the two `pod 1`, and one `mini <your elite>` in the middle. Introduce each enemy alone first, then mix two at a time so the pairs create a problem neither has alone. Existing types named in your brief may be used only on that level.
- No jokes in names or strings. An elite's `name` is shown on screen: short and dry.

Bench: `node tools/shot.js ERA idle 0 1200 model=NAME`, `... move 0 2000 model=NAME`, `... parts`, `... hits`, and in the real game with your own test wave:
`node tools/shot.js ERA fight 0 1440 "level=3&waves=1&from=3&every=.4&w=moth h3 9|moth v5 9"` (level from 0; pilot weapons are weakened so things live a while).
`node tools/fuzz.js` plays every level's waves and must end in "0 problems".
