// Everything you can buy, find or fight, as data. Rules live in game.js, enemies in patterns.js and foes_*.js.
// The line of eras. LINE[step] = number of the art pack (js/eraN.js, css/eraN.css, orchestra N), so eras can be added or moved without renaming files.
const LINE = [0, 8, 1, 2, 3, 5, 4, 6, 7], ERA_NAMES = ['Sketch', 'Vector', '8-bit', '16-bit', '32-bit', '3D', 'HD', 'Open world', 'Ink'], TOP = ERA_NAMES.length - 1;
const ERA_YEARS = ['Page one', '1979', '1985', '1991', '1996', '2001', '2010', '2020', 'Now'];
const ERA_COST = [0, 1, 2, 2, 3, 3, 4, 4, 5]; // pixels to raise one piece of the game to that step. The first full step is a gift after level 1; then a level pays for about one step.
const ERA_BONUS = 100; // bolts for finishing step n: ERA_BONUS * n

// cost = price of level 1; each further level costs more (see priceOf)
const ITEMS = {
  // main guns: carry one
  pea: { kind: 'main', name: 'Pea shooters', icon: 'ico_pea', cost: 0, d: 'Twin cannons. One more barrel per level.', max: 'Level 5: every fourth volley fires a rail round.' },
  gatling: { kind: 'main', name: 'Gatling guns', icon: 'ico_gatling', cost: 160, d: 'High rate of fire after a short spin-up.', max: 'Level 5: four barrels.' },
  scatter: { kind: 'main', name: 'Scatter cannon', icon: 'ico_scatter', cost: 180, d: 'Short range, heavy damage.', max: 'Level 5: pellets clear the bullets they touch.' },
  prism: { kind: 'main', name: 'Prism beam', icon: 'ico_prism', cost: 320, d: 'Continuous beam. Passes through enemies.', max: 'Level 5: three beams.' },
  tesla: { kind: 'main', name: 'Tesla arc', icon: 'ico_tesla', cost: 300, d: 'Finds its own target and chains to the next.', max: 'Level 5: arcs clear nearby bullets.' },
  saw: { kind: 'main', name: 'Boomerang saws', icon: 'shot_saw', cost: 260, d: 'Hits on the way out and on the way back.', max: 'Level 5: larger blades.' },
  rail: { kind: 'main', name: 'Railgun', icon: 'ico_rail', cost: 420, d: 'Slow, heavy shot. Pierces everything in line.', max: 'Level 5: hits throw shrapnel.' },
  // side systems: carry two, three with an extra hardpoint
  missiles: { kind: 'side', name: 'Homing missiles', icon: 'shot_missile', cost: 140, d: 'Fires a salvo at the nearest targets.', max: 'Level 5: missiles explode.' },
  shieldmis: { kind: 'side', name: 'Shield missiles', icon: 'shot_shieldmis', cost: 200, d: 'Orbit you and block bullets, then launch at anything close.', max: 'Level 5: reload twice as fast.' },
  mortar: { kind: 'side', name: 'Shoulder mortars', icon: 'shot_mortar', cost: 170, d: 'Shells the largest group on screen.', max: 'Level 5: blasts clear bullets.' },
  fists: { kind: 'side', name: 'Rocket fists', icon: 'shot_fist', cost: 230, d: 'Long range punch. Returns to you.', max: 'Level 5: both fists.' },
  ball: { kind: 'side', name: 'Wrecking ball', icon: 'shot_ball', cost: 190, d: 'Swings around you on a chain.', max: 'Level 5: a second ball.' },
  static: { kind: 'side', name: 'Static field', icon: 'ico_static', cost: 220, d: 'Slows bullets close to you.', max: 'Level 5: the field damages enemies.' },
  // helper bots: carry two
  buzz: { kind: 'bot', name: 'Buzz', icon: 'bot_buzz', cost: 120, d: 'Gunner. Fires with you.' },
  patch: { kind: 'bot', name: 'Patch', icon: 'bot_patch', cost: 220, d: 'Medic. Repairs one hull point at intervals.' },
  magnus: { kind: 'bot', name: 'Magnus', icon: 'bot_magnus', cost: 110, d: 'Collector. Pulls in bolts and finds extra.' },
  bulwark: { kind: 'bot', name: 'Bulwark', icon: 'bot_bulwark', cost: 200, d: 'Shield. Flies ahead and blocks bullets.' },
  zapper: { kind: 'bot', name: 'Zapper', icon: 'bot_zapper', cost: 210, d: 'Point defence. Shoots down the closest bullets.' },
  dozer: { kind: 'bot', name: 'Dozer', icon: 'bot_dozer', cost: 180, d: 'Rams the nearest enemy.' },
  // chassis: always on
  hull: { kind: 'chassis', name: 'Hull plating', icon: 'ico_hull', cost: 100, cap: 4, sell: 3, d: '+1 hull per level.' },
  shield: { kind: 'chassis', name: 'Energy shield', icon: 'ico_shield', cost: 160, d: 'Absorbs one hit, then slowly recharges. Faster per level.' },
  core: { kind: 'chassis', name: 'Reactor core', icon: 'ico_core', cost: 130, d: '+12% weapon damage per level.' },
  coolant: { kind: 'chassis', name: 'Coolant loop', icon: 'ico_coolant', cost: 130, d: '+8% fire rate per level.' },
  thruster: { kind: 'chassis', name: 'Thrusters', icon: 'ico_thruster', cost: 80, d: '+9% speed per level.' },
  magnet: { kind: 'chassis', name: 'Bolt magnet', icon: 'ico_magnet', cost: 70, d: 'Wider pickup range.' },
  bomb: { kind: 'chassis', name: 'Bomb bay', icon: 'ico_bomb', cost: 140, d: '+1 bomb at levels 1, 3 and 5. Stronger blast every level.' },
  graze: { kind: 'chassis', name: 'Graze capacitor', icon: 'ico_graze', cost: 110, d: 'Near misses charge bombs 20% faster per level.' },
  insurance: { kind: 'chassis', name: 'Salvage insurance', icon: 'ico_insurance', cost: 90, d: 'Keep more bolts when shot down.' },
  hardpoint: { kind: 'chassis', name: 'Extra hardpoint', icon: 'ico_hardpoint', cost: 700, cap: 1, d: 'Carry a third side system.' }
};
const priceOf = (S, id) => { const it = ITEMS[id], lv = S.lv[id] || 0; return Math.round((it.cost || 60) * [1, 2, 4, 7, 11][lv] * (1 - .02 * S.era.menu) / 5) * 5; };
// The highest level of an item. `sell` is how far the shop goes now; a save that already owns more (up to `cap`) keeps it. Without a save: what a save may hold.
const capOf = (id, S) => { const it = ITEMS[id], cap = it.cap || 5; return S && it.sell ? Math.max(it.sell, Math.min(cap, S.lv[id] || 0)) : cap; };

// The eight parts of the game that can be redrawn one by one.
const CHANNELS = {
  mech: { name: 'Mech', icon: 'ico_mech', perk: t => `Dash recharges ${t * 3}% faster`, d: 'Your mech and helper bots.' },
  enemies: { name: 'Enemies', icon: 'ico_enemies', perk: t => `Enemies drop ${t * 4}% more bolts`, d: 'Every enemy and boss.' },
  bullets: { name: 'Bullets', icon: 'ico_bullets', perk: t => `Enemy bullets have a ${t * 3}% smaller hit area`, d: 'All shots on screen.' },
  effects: { name: 'Effects', icon: 'ico_effects', perk: t => `Explosions erase bullets within ${10 + t * 4} px`, d: 'Explosions, beams and pickups.' },
  world: { name: 'World', icon: 'ico_world', perk: t => `${t * 4}% chance of a bonus super weapon pod`, d: 'Ground, sky and weather.' },
  hud: { name: 'HUD', icon: 'ico_hud', perk: t => ['', 'Chains last a second longer', 'Enemy health bars', 'Near misses count from further out', 'Marks bullets about to hit you', 'Near misses charge bombs 12% faster', 'One more bomb slot', 'Finds weak spots: bosses take 6% more damage', 'Dash recharges 5% faster'][t], d: 'Gauges and side panels.' },
  menu: { name: 'Menus', icon: 'ico_menus', perk: t => `${t * 2}% off everything in the Arsenal and Chassis`, d: 'Title screen and hangar.' },
  sound: { name: 'Sound', icon: 'ico_sound', perk: t => `Bombs hit ${t * 6}% harder`, d: 'Music and sound effects.' }
};

// What the player's pixels can do right now. One rule for every screen that points at the upgrade.
// all: the whole game can go to step n · part: one part can (id c) · free: clearing level 1 gives the first step · short: not enough yet · done
const offerOf = S => {
  const ids = Object.keys(CHANNELS), low = Math.min(...ids.map(c => S.era[c])), n = low + 1; if (low >= TOP) return { kind: 'done', count: 0 };
  const owed = Unlock.owed(S), need = owed ? 0 : ids.filter(c => S.era[c] < n).length * ERA_COST[n], held = S.pixels, able = ids.filter(c => S.era[c] < TOP && ERA_COST[S.era[c] + 1] <= held).sort((a, b) => ERA_COST[S.era[a] + 1] - ERA_COST[S.era[b] + 1] || S.era[a] - S.era[b]);
  let count = 0, left = held; for (const c of able) { left -= ERA_COST[S.era[c] + 1]; if (left < 0) break; count++; }
  return { kind: !S.cleared ? 'free' : held >= need ? 'all' : able.length ? 'part' : 'short', n, need, held, c: able[0], count: !S.cleared ? 0 : owed ? 8 : count, name: ERA_NAMES[n] };
};

// Field mods: an elite drops two, you fly into one. They last the level. Reaching the boss without a hit drops another pair.
const MODS = {
  trail: { name: 'Cutting dash', icon: 'ico_thruster', d: 'Your dash clears bullets and cuts enemies' },
  twin: { name: 'Twin dash', icon: 'ico_coolant', d: 'Two dashes before you recharge' },
  counter: { name: 'Return fire', icon: 'ico_mirror', d: 'Dash through a bullet to throw nearby ones back' },
  live: { name: 'Live wire', icon: 'ico_graze', d: 'Near misses shock the closest enemy' },
  overload: { name: 'Overload', icon: 'ico_core', d: '+35% damage, no shield' },
  fuse: { name: 'Long fuse', icon: 'ico_bomb', d: 'Bombs slow all bullets for 5 seconds' },
  tractor: { name: 'Tractor field', icon: 'ico_magnet', d: 'Bolts come to you from anywhere' },
  shock: { name: 'Shock kills', icon: 'ico_static', d: 'Every tenth kill clears bullets around you' },
  last: { name: 'Last stand', icon: 'ico_hull', d: '+60% fire rate at one hull point' }
};

// Super weapons: found in gold pods, last until the level ends. Picking the same one again raises it to level 3.
const SUPERS = {
  hydra: { name: 'Hydra barrage', icon: 'ico_hydra', d: 'Constant rocket salvos' },
  giga: { name: 'Giga beam', icon: 'ico_giga', d: 'Wide beam, straight ahead, every few seconds' },
  blackhole: { name: 'Black hole', icon: 'ico_blackhole', d: 'Swallows bullets and enemies' },
  slow: { name: 'Time brake', icon: 'ico_slow', d: 'Slows all enemy bullets' },
  mirror: { name: 'Mirror plating', icon: 'ico_mirror', d: 'Reflects bullets in pulses' },
  clone: { name: 'Wingmen', icon: 'ico_clone', d: 'Two ghost mechs fire with you, three at level 3' },
  orbital: { name: 'Orbital strike', icon: 'ico_orbital', d: 'Lasers from above' },
  halo: { name: 'Blade halo', icon: 'ico_halo', d: 'Spinning blades cut bullets' },
  eater: { name: 'Bullet eater', icon: 'ico_eater', d: 'Near misses fire homing shards' },
  kaiju: { name: 'Titan fist', icon: 'ico_kaiju', d: 'Heavy strike from above' },
  dome: { name: 'Tesla dome', icon: 'ico_dome', d: 'Shocks everything around you' },
  golden: { name: 'Golden gun', icon: 'ico_golden', d: 'More damage, double bolts' }
};

// Waves: "type formation+count wait". v = wedge, l = line, s = scattered stream, c = centre column,
// a/b = sweep in from left/right, h = hovering spread. "mini x", "boss" and "pod" are special.
// hp scales enemies and the boss; tough stretches only the boss fight (Normal flights; Overclocked has its own curve in game.js).
// press: seconds between extra aimed volleys from the boss (none if left out).
// heat is the level's difficulty (game.js): tempo, bullet speed and density, wave size. Tune it with tools/sim.js.
const LEVELS = [
  { boss: 'compactor', hp: 1, heat: 1, waves: 'drone v5 3|drone l4 3.5|drone a5 1.5|drone b5 3.5|dart s5 3|pod 1|wasp h3 4|drone v7 3|dart s7 3|tank l2 4|mini mini_gunship|pod 1|drone a6 .8|drone b6 3|wasp h4 3|tank l3 2|dart s8 4' },
  { boss: 'anchor', hp: 1.45, heat: 2.1, waves: 'drone a6 1|drone b6 3|wasp h4 3.5|mine s6 3|pod 1|bomber c1 3|dart s8 3|drone v7 3|jelly h3 4|mini mini_crab|pod 1|mine s8 2|wasp a5 1|wasp b5 3.5|bomber l2 3|drone l6 3|dart s8 3' },
  { boss: 'scorpion', hp: 2.05, tough: 1.5, heat: 2.15, waves: 'tank l3 2|dart s8 3|snake c7 4|pod 1|drone v7 2|sniper h2 5|tank l3 1|wasp h4 4|spinner h1 5|mini mini_crab|pod 1|snake c9 4|dart a7 1|dart b7 3|sniper h3 4|bomber l2 3|drone v9 3' },
  { boss: 'mantis', hp: 2.9, tough: 1.6, heat: 3.25, waves: 'wasp a6 1|wasp b6 3|splitter l3 4|pod 1|jelly h4 4|snake c8 3|weaver a2 4|drone v9 3|splitter s5 4|mini mini_eye|pod 1|spinner h2 4|wasp h6 4|weaver b2 2|jelly h4 3|dart s12 3' },
  { boss: 'cryo', hp: 4, tough: 2, heat: 3.1, waves: 'sniper h2 2|drone l6 3|mine s8 3|pod 1|spinner h2 5|bomber l2 2|dart s10 3|weaver a3 4|tank l4 3|mini mini_gunship|pod 1|sniper h4 4|splitter s6 3|spinner h2 2|wasp a7 1|wasp b7 4' },
  { boss: 'furnace', hp: 6, tough: 2, heat: 3, press: 0.85, waves: 'mine s10 2|bomber l3 4|tank l4 3|pod 1|splitter l4 3|dart a8 1|dart b8 3|spinner h3 5|mine s12 3|mini mini_crab|pod 1|bomber v5 4|tank l4 2|sniper h3 4|weaver a3 3|splitter s8 4' },
  { boss: 'valkyrie', hp: 8.4, tough: 1.3, heat: 3, press: 0.75, waves: 'dart s12 2|weaver a3 2|weaver b3 4|pod 1|jelly h5 3|wasp v9 3|spinner h3 5|drone a10 1|drone b10 3|mini mini_eye|pod 1|sniper h4 3|dart s14 3|bomber l3 3|weaver a4 3|jelly h6 4' },
  { boss: 'satellite', hp: 11.5, tough: 1.15, heat: 2.5, waves: 'mine s14 3|sniper h3 3|spinner h3 4|pod 1|snake c10 3|bomber l3 3|weaver a3 1|weaver b3 4|mini mini_gunship|pod 1|mine s12 1|dart s12 3|spinner h4 5|snake c12 3|sniper h5 5' },
  { boss: 'hive', hp: 15, tough: 1.15, heat: 3.2, press: 0.75, waves: 'wasp a8 .5|wasp b8 3|jelly h6 4|splitter s8 3|pod 1|snake c12 3|wasp v11 3|spinner h3 4|dart s16 3|mini mini_eye|pod 1|splitter l5 2|jelly h6 3|weaver a4 2|wasp h8 3|snake c14 4' },
  { boss: 'omega', hp: 19, tough: 1.2, heat: 3.3, press: 0.6, waves: 'drone v11 2|sniper h4 3|weaver a3 1|weaver b3 4|pod 1|spinner h4 4|bomber v5 4|snake c12 3|mini mini_gunship|pod 1|dart s18 3|splitter s8 3|jelly h6 3|mini mini_crab|pod 1|spinner h4 2|sniper h5 4' }
];
LEVELS.forEach((L, i) => { if (WAVES[i]) L.waves = WAVES[i]; }); // each level's cast lives with its designer: js/foes_*.js
const freshSave = () => ({ walls: 0, v: 1, line: 2, built: 0, base: {}, stage: 0, bolts: 0, pixels: 0, lv: { pea: 1 }, main: 'pea', side: [], bot: [], era: { mech: 0, enemies: 0, bullets: 0, effects: 0, world: 0, hud: 0, menu: 0, sound: 0 }, show: { mech: 0, enemies: 0, bullets: 0, effects: 0, world: 0, hud: 0, menu: 0, sound: 0 }, cleared: 0, best: {}, rank: 0, maxRank: 0, stamp: 0, opt: { music: .6, sfx: .7, shake: true, diff: 1 }, seen: {}, stat: { time: 0, flights: 0, kills: 0, downs: 0 } });
