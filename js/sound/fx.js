// What each sound effect is for, and its rules. How it sounds in each era: fxN.js.
// gap: least seconds between two · low: first to go when it is busy · big: may take the last voices · jit: random pitch · duck: how far the music dips
Sound.fxMeta({
  shoot: { gap: .07, low: 1, jit: .05 },       // your main gun, several times a second for minutes: soft, short, never tiring
  hit: { gap: .05, low: 1, jit: .1 },          // your shot lands on an enemy, constant
  graze: { gap: .06, low: 1, jit: .08 },       // a bullet passes close to you, a small tick
  bolt: { gap: .06, low: 1, jit: .05 },        // picking up a coin
  pixel: { gap: .05, jit: .02 },               // picking up a pixel, rarer and nicer than a coin
  dash: { gap: .1, jit: .04 },                 // a quick dodge
  ready: { gap: .2, jit: 0 },                  // the dash is back, quiet
  perfect: { gap: .1, jit: 0 },                // dashed through a bullet at the last moment, a reward
  tier: { gap: .1, jit: 0 },                   // the chain reaches a new multiplier
  laser: { gap: .08, jit: .05 },               // player laser guns
  missile: { gap: .1, jit: .08 },              // a missile starts
  zap: { gap: .08, jit: .12 },                 // electricity jumps
  punch: { gap: .08, jit: .08 },               // a rocket fist or ram lands
  block: { gap: .08, jit: .06 },               // a shield stops a bullet
  boom0: { gap: .06, jit: .12 },               // small enemy explodes, very often
  boom1: { gap: .1, jit: .1 },                 // large enemy explodes
  boom2: { gap: .25, big: 1, jit: .04, duck: .4 }, // a boss explodes, the biggest sound in the game
  bomb: { gap: .3, big: 1, jit: 0, duck: .4 }, // your bomb clears the screen
  hurt: { gap: .2, big: 1, jit: .03, duck: .6 }, // you are hit: must cut through everything
  shieldbreak: { gap: .2, big: 1, jit: .02 },  // your shield is gone
  super: { gap: .3, big: 1, jit: 0, duck: .6 }, // you take a super weapon
  beam: { gap: .2, jit: .02 },                 // a wide beam, repeats while it burns (about .45 s)
  warn: { gap: .3, big: 1, jit: 0, duck: .6 }, // boss warning
  phase: { gap: .4, big: 1, jit: 0, duck: .5 }, // the boss changes to a new phase
  charge: { gap: .5, big: 1, jit: .02, duck: .5 }, // boss gathers energy for .7 s, rises into the attack
  servo: { gap: .25, big: 1, jit: .05, duck: .6 }, // boss moves a heavy limb, .4 s
  slam: { gap: .2, big: 1, jit: .05, duck: .5 }, // a heavy limb hits the ground
  roar: { gap: .8, big: 1, jit: .04, duck: .5 }, // the boss shouts, 1 s
  swing: { gap: .12, big: 1, jit: .08, duck: .7 }, // a limb sweeps past, .4 s
  glitch: { gap: .2, jit: .2 },                // last boss breaks the picture
  type: { gap: .03, low: 1, jit: .05 },        // a letter appears in a boss introduction
  click: { gap: .03, jit: .03 },               // menu button
  buy: { gap: .1, jit: 0 },                    // something bought in a shop
  deny: { gap: .15, jit: 0 },                  // cannot afford it
  upgrade: { gap: .3, big: 1, jit: 0, duck: .4 }, // the game moves to a new era or gains a part: the best moment in the game
  clear: { gap: .4, big: 1, jit: 0 },          // level clear stamp
});
