// Everything you can buy, find or fight, as data. Rules live in game.js, boss patterns in bosses.js.
const ERA_NAMES = ['Sketch', '8-bit', '16-bit', '32-bit', 'HD', '3D', 'Remake', 'Living ink'], TOP = ERA_NAMES.length - 1;
const ERA_COST = [0, 1, 2, 2, 3, 3, 4, 5]; // pixels to raise one piece of the game to that era

// cost = price of level 1; each further level costs more (see priceOf)
const ITEMS = {
  // main guns: carry one
  pea: { kind: 'main', name: 'Pea shooters', icon: 'ico_pea', cost: 0, d: 'Two polite little cannons. Every level adds a barrel.', max: 'Level 5: a railgun round every fourth volley.' },
  gatling: { kind: 'main', name: 'Gatling guns', icon: 'ico_gatling', cost: 160, d: 'Spins up while you fire. Fast, loud and slightly drunk.', max: 'Level 5: four barrels instead of two.' },
  scatter: { kind: 'main', name: 'Scatter cannon', icon: 'ico_scatter', cost: 180, d: 'Short range, huge punch. Rewards flying into their faces.', max: 'Level 5: pellets erase bullets they touch.' },
  prism: { kind: 'main', name: 'Prism beam', icon: 'ico_prism', cost: 320, d: 'A steady beam that burns through several enemies in line.', max: 'Level 5: splits into three beams.' },
  tesla: { kind: 'main', name: 'Tesla arc', icon: 'ico_tesla', cost: 300, d: 'Lightning that finds its own target and jumps to the next.', max: 'Level 5: arcs also fry nearby bullets.' },
  saw: { kind: 'main', name: 'Boomerang saws', icon: 'shot_saw', cost: 260, d: 'Out, through, back, through. Cuts everything twice.', max: 'Level 5: saws are half again as big.' },
  rail: { kind: 'main', name: 'Railgun', icon: 'ico_rail', cost: 420, d: 'One slow shot that goes through the whole screen.', max: 'Level 5: every hit throws shrapnel.' },
  // side systems: carry two, three with an extra hardpoint
  missiles: { kind: 'side', name: 'Homing missiles', icon: 'shot_missile', cost: 140, d: 'A small swarm that never forgets a face.', max: 'Level 5: missiles explode in an area.' },
  shieldmis: { kind: 'side', name: 'Shield missiles', icon: 'shot_shieldmis', cost: 200, d: 'Missiles orbit you and soak up bullets, then launch at anything close.', max: 'Level 5: they reload twice as fast.' },
  mortar: { kind: 'side', name: 'Shoulder mortars', icon: 'shot_mortar', cost: 170, d: 'Lobs shells into the thickest crowd.', max: 'Level 5: blasts wipe out bullets.' },
  fists: { kind: 'side', name: 'Rocket fists', icon: 'shot_fist', cost: 230, d: 'Your actual hands. They come back. Usually.', max: 'Level 5: both fists at once.' },
  ball: { kind: 'side', name: 'Wrecking ball', icon: 'shot_ball', cost: 190, d: 'Swings around you on a chain and hits like a building.', max: 'Level 5: a second ball.' },
  static: { kind: 'side', name: 'Static field', icon: 'ico_static', cost: 220, d: 'Bullets slow down when they get near you.', max: 'Level 5: the field also shocks enemies.' },
  // helper bots: carry two
  buzz: { kind: 'bot', name: 'Buzz', icon: 'bot_buzz', cost: 120, d: 'Gunner. Shoots what you shoot, with more enthusiasm.' },
  patch: { kind: 'bot', name: 'Patch', icon: 'bot_patch', cost: 220, d: 'Medic. Welds one hull point back on every so often.' },
  magnus: { kind: 'bot', name: 'Magnus', icon: 'bot_magnus', cost: 110, d: 'Collector. Pulls in bolts from far away and finds extra.' },
  bulwark: { kind: 'bot', name: 'Bulwark', icon: 'bot_bulwark', cost: 200, d: 'Bodyguard. Flies ahead and eats bullets with its face.' },
  zapper: { kind: 'bot', name: 'Zapper', icon: 'bot_zapper', cost: 210, d: 'Point defence. Zaps the bullets closest to you.' },
  dozer: { kind: 'bot', name: 'Dozer', icon: 'bot_dozer', cost: 180, d: 'Rams the nearest enemy, reverses, repeats.' },
  // chassis: always on
  hull: { kind: 'chassis', name: 'Hull plating', icon: 'ico_hull', cost: 100, cap: 4, d: 'One more hull point per level.' },
  shield: { kind: 'chassis', name: 'Energy shield', icon: 'ico_shield', cost: 160, d: 'Takes a hit for you, then recharges. More levels recharge faster; level 4 holds two hits.' },
  core: { kind: 'chassis', name: 'Reactor core', icon: 'ico_core', cost: 130, d: 'All weapons do 12% more damage per level.' },
  coolant: { kind: 'chassis', name: 'Coolant loop', icon: 'ico_coolant', cost: 130, d: 'All weapons fire 8% faster per level.' },
  thruster: { kind: 'chassis', name: 'Thrusters', icon: 'ico_thruster', cost: 80, d: 'Move 9% faster per level.' },
  magnet: { kind: 'chassis', name: 'Bolt magnet', icon: 'ico_magnet', cost: 70, d: 'Pick up bolts from further away.' },
  bomb: { kind: 'chassis', name: 'Bomb bay', icon: 'ico_bomb', cost: 140, d: 'Levels 1, 3 and 5 carry another bomb. Every level adds blast.' },
  graze: { kind: 'chassis', name: 'Graze capacitor', icon: 'ico_graze', cost: 110, d: 'Near misses charge your next bomb 20% faster per level.' },
  insurance: { kind: 'chassis', name: 'Salvage insurance', icon: 'ico_insurance', cost: 90, d: 'Keep more bolts when you are shot down.' },
  hardpoint: { kind: 'chassis', name: 'Extra hardpoint', icon: 'ico_hardpoint', cost: 700, cap: 1, d: 'Carry a third side system.' }
};
const priceOf = (S, id) => { const it = ITEMS[id], lv = S.lv[id] || 0; return Math.round((it.cost || 60) * [1, 1.5, 2.6, 4.2, 6.5][lv] * (1 - .04 * S.era.menu) / 5) * 5; };
const capOf = id => ITEMS[id].cap || 5;

// Remaster channels. Each tier costs its own number in pixels: 1, 2, 3, 4.
const CHANNELS = {
  mech: { name: 'Mech', icon: 'ico_mech', perk: t => `+${Math.min(4, t) + (t > 5)} hull` , d: 'You and your helper bots.' },
  enemies: { name: 'Enemies', icon: 'ico_enemies', perk: t => `Enemies drop ${t * 12}% more bolts`, d: 'Everyone who wants you dead.' },
  bullets: { name: 'Bullets', icon: 'ico_bullets', perk: t => `Enemy bullets have a ${t * 5}% smaller hit area`, d: 'Every shot, theirs and yours.' },
  effects: { name: 'Effects', icon: 'ico_effects', perk: t => `Explosions erase bullets within ${16 + t * 7} px`, d: 'Explosions, sparks, beams and pickups.' },
  world: { name: 'World', icon: 'ico_world', perk: t => `${t * 12}% chance of a bonus super weapon pod`, d: 'The ground, the sky, the weather.' },
  hud: { name: 'HUD', icon: 'ico_hud', perk: t => ['', 'Always shows your hit point', 'Enemy health bars', 'Near misses count from further out', 'Marks bullets about to hit you', 'Near misses charge bombs 25% faster', 'One more bomb slot', 'Finds weak spots: bosses take 10% more damage'][t], d: 'Gauges, numbers and side panels.' },
  menu: { name: 'Menus', icon: 'ico_menus', perk: t => `${t * 4}% off all hardware`, d: 'This very screen, and the title.' },
  sound: { name: 'Sound', icon: 'ico_sound', perk: t => `Bombs hit ${t * 20}% harder`, d: 'The same songs, played by a better band.' }
};

// Super weapons: found in gold pods, last until the level ends. Picking the same one again raises it to level 3.
const SUPERS = {
  hydra: { name: 'Hydra barrage', icon: 'ico_hydra', d: 'Rockets. All of them.' },
  giga: { name: 'Giga beam', icon: 'ico_giga', d: 'A beam wider than you are' },
  blackhole: { name: 'Pocket black hole', icon: 'ico_blackhole', d: 'Swallows bullets and enemies' },
  slow: { name: 'Lag generator', icon: 'ico_slow', d: 'Enemy bullets run in slow motion' },
  mirror: { name: 'Mirror plating', icon: 'ico_mirror', d: 'Sends bullets back in pulses' },
  clone: { name: 'Copy paste', icon: 'ico_clone', d: 'Two ghost mechs fire with you' },
  orbital: { name: 'Orbital strike', icon: 'ico_orbital', d: 'Lasers from above' },
  halo: { name: 'Blade halo', icon: 'ico_halo', d: 'Swords that spin and cut bullets' },
  eater: { name: 'Bullet eater', icon: 'ico_eater', d: 'Near misses become homing shards' },
  kaiju: { name: 'Kaiju fist', icon: 'ico_kaiju', d: 'A giant punch from the sky' },
  dome: { name: 'Tesla dome', icon: 'ico_dome', d: 'Shocks everything around you' },
  golden: { name: 'Golden gun', icon: 'ico_golden', d: 'More damage, double bolts' }
};

// hp at level 1, r = hit radius, v = bolts dropped, move = default movement
const FOES = {
  drone: { hp: 14, r: 13, v: 2, move: 'fall', vy: 85 },
  dart: { hp: 9, r: 10, v: 2, move: 'dive', vy: 120 },
  wasp: { hp: 22, r: 14, v: 3, move: 'sine', vy: 62 },
  tank: { hp: 60, r: 17, v: 6, move: 'ground', vy: 42, ground: true },
  spinner: { hp: 85, r: 17, v: 7, move: 'hover', hold: 8, ty: 130 },
  bomber: { hp: 110, r: 21, v: 9, move: 'fall', vy: 40 },
  jelly: { hp: 48, r: 16, v: 5, move: 'sine', vy: 38 },
  sniper: { hp: 55, r: 15, v: 6, move: 'hover', hold: 9, ty: 80 },
  mine: { hp: 34, r: 13, v: 3, move: 'fall', vy: 55 },
  splitter: { hp: 58, r: 17, v: 5, move: 'fall', vy: 58 },
  splitling: { hp: 14, r: 10, v: 1, move: 'dive', vy: 90 },
  weaver: { hp: 70, r: 17, v: 7, move: 'cross', vy: 0, ty: 90 },
  snakehead: { hp: 90, r: 15, v: 8, move: 'snake', vy: 62 },
  snakebody: { hp: 38, r: 12, v: 2, move: 'snake', vy: 62 },
  courier: { hp: 70, r: 18, v: 10, move: 'hover', hold: 12, ty: 170 },
  mini_gunship: { hp: 700, r: 40, v: 60, mini: true, name: 'Gunship' },
  mini_crab: { hp: 760, r: 38, v: 60, mini: true, name: 'Pinchy' },
  mini_eye: { hp: 680, r: 34, v: 60, mini: true, name: 'The Overseer' }
};

// Waves: "type formation+count wait". v = wedge, l = line, s = scattered stream, c = centre column,
// a/b = sweep in from left/right, h = hovering spread. "mini x", "boss" and "pod" are special.
const LEVELS = [
  { boss: 'compactor', hp: 1, waves: 'drone v5 3|drone l4 3.5|drone a5 1.5|drone b5 3.5|dart s5 3|pod 1|wasp h3 4|drone v7 3|dart s7 3|tank l2 4|mini mini_gunship|pod 1|drone a6 .8|drone b6 3|wasp h4 3|tank l3 2|dart s8 4' },
  { boss: 'anchor', hp: 1.45, waves: 'drone a6 1|drone b6 3|wasp h4 3.5|mine s6 3|pod 1|bomber c1 3|dart s8 3|drone v7 3|jelly h3 4|mini mini_crab|pod 1|mine s8 2|wasp a5 1|wasp b5 3.5|bomber l2 3|drone l6 3|dart s8 3' },
  { boss: 'scorpion', hp: 2.05, waves: 'tank l3 2|dart s8 3|snake c7 4|pod 1|drone v7 2|sniper h2 5|tank l3 1|wasp h4 4|spinner h1 5|mini mini_crab|pod 1|snake c9 4|dart a7 1|dart b7 3|sniper h3 4|bomber l2 3|drone v9 3' },
  { boss: 'mantis', hp: 2.9, waves: 'wasp a6 1|wasp b6 3|splitter l3 4|pod 1|jelly h4 4|snake c8 3|weaver a2 4|drone v9 3|splitter s5 4|mini mini_eye|pod 1|spinner h2 4|wasp h6 4|weaver b2 2|jelly h4 3|dart s12 3' },
  { boss: 'cryo', hp: 4, waves: 'sniper h2 2|drone l6 3|mine s8 3|pod 1|spinner h2 5|bomber l2 2|dart s10 3|weaver a3 4|tank l4 3|mini mini_gunship|pod 1|sniper h4 4|splitter s6 3|spinner h2 2|wasp a7 1|wasp b7 4' },
  { boss: 'furnace', hp: 6, waves: 'mine s10 2|bomber l3 4|tank l4 3|pod 1|splitter l4 3|dart a8 1|dart b8 3|spinner h3 5|mine s12 3|mini mini_crab|pod 1|bomber v5 4|tank l4 2|sniper h3 4|weaver a3 3|splitter s8 4' },
  { boss: 'valkyrie', hp: 8.4, waves: 'dart s12 2|weaver a3 2|weaver b3 4|pod 1|jelly h5 3|wasp v9 3|spinner h3 5|drone a10 1|drone b10 3|mini mini_eye|pod 1|sniper h4 3|dart s14 3|bomber l3 3|weaver a4 3|jelly h6 4' },
  { boss: 'satellite', hp: 11.5, waves: 'mine s14 3|sniper h3 3|spinner h3 4|pod 1|snake c10 3|bomber l3 3|weaver a3 1|weaver b3 4|mini mini_gunship|pod 1|mine s12 1|dart s12 3|spinner h4 5|snake c12 3|sniper h5 5' },
  { boss: 'hive', hp: 15, waves: 'wasp a8 .5|wasp b8 3|jelly h6 4|splitter s8 3|pod 1|snake c12 3|wasp v11 3|spinner h3 4|dart s16 3|mini mini_eye|pod 1|splitter l5 2|jelly h6 3|weaver a4 2|wasp h8 3|snake c14 4' },
  { boss: 'omega', hp: 19, waves: 'drone v11 2|sniper h4 3|weaver a3 1|weaver b3 4|pod 1|spinner h4 4|bomber v5 4|snake c12 3|mini mini_gunship|pod 1|dart s18 3|splitter s8 3|jelly h6 3|mini mini_crab|pod 1|spinner h4 2|sniper h5 4' }
];
const freshSave = () => ({ v: 1, bolts: 0, pixels: 0, lv: { pea: 1 }, main: 'pea', side: [], bot: [], era: { mech: 0, enemies: 0, bullets: 0, effects: 0, world: 0, hud: 0, menu: 0, sound: 0 }, show: { mech: 0, enemies: 0, bullets: 0, effects: 0, world: 0, hud: 0, menu: 0, sound: 0 }, cleared: 0, best: {}, rank: 0, maxRank: 0, stamp: 0, opt: { music: .6, sfx: .7, shake: true, diff: 1 }, seen: {} });
