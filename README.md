# Upgrade Upgrade Upgrade

*Drawn in a hurry. Redrawn under fire.*

A bullet hell shooter for the browser. You fly a mech through ten levels and ten bosses. Bolts buy weapons. Pixels upgrade the game itself: every picture, sound and menu can be raised, piece by piece, from a pencil sketch to a vector arcade cabinet, through the console generations and beyond.

![The same game in all nine eras](docs/eras.jpg)

## Play

Open the game's web page, or download this repository and open `index.html`. There is nothing to install or build.

| | Keyboard and mouse | Touch | Gamepad |
|---|---|---|---|
| Move | Arrow keys, WASD or mouse | Drag | Stick or cross |
| Dash through bullets | Space or click | Second finger | A |
| Bomb | X or right click | Bomb button | B |
| Move slowly | Hold Shift | | Trigger |
| Pause | Esc or P | Pause button | Start |

Guns fire on their own. Only the small red dot on the mech can be hit.

## What is in it

- Ten levels, each with its own enemies, and ten jointed bosses whose body language warns of every attack
- Walls of bullets that only a dash gets through, chains and ranks, field mods dropped by elites, and super weapons that last one level
- Guns, missiles, shields and helper bots to buy between levels
- An unfinished start: a mech, one kind of enemy and a blank page. Sound, music, background, explosions, dash, bombs, super weapons, settings, score, more enemies, a longer level and the first boss are upgrades you add, one pixel each. The levels are under a minute long, and the boss drops enough pixels for whatever is still missing
- Then the eras open. Along the way they unlock the Arsenal and level replay (Vector), side systems and Chassis (8-bit), helpers (32-bit) and field mods (3D). Without upgrading, the same things open a level later
- An upgrade screen where you compare your game with any era you own, or the next one, before you buy
- Nine eras: Sketch, Vector, 8-bit, 16-bit, 32-bit, 3D, HD, Open world and Ink. Mech, enemies, bullets, effects, world, HUD, menus and sound are raised separately and can be mixed
- An ending that runs through the whole game again, then the ten levels once more, harder: Overclocked
- A test lab (main menu, Settings) that shows any mix of eras and triggers any boss attack

Progress is saved in your browser. 3D, Open world and Ink need WebGL 2; without it they fall back to simpler graphics.

The online version can count visits with GoatCounter (`js/count.js`, off until a site name is set): no cookies, and nothing from your save is sent.

## Code

Plain JavaScript, no dependencies. Every picture is drawn by code. Every era has its own band, songs and effects in `js/sound/`; the instruments are synthesised or made from free recordings (FluidR3 GM by Frank Wen, CC BY 3.0, and the Versilian Community Sample Library, CC0; see `js/sound/LICENSES.md`). The images in `img/` are the game's own drawings, saved by `tools/stage.js` for the upgrade screen. `docs/art-and-code-guide.md` explains how eras, joints and moves work. `node tools/fuzz.js` and `node tools/sim.js` run crash and balance tests; `node tools/test_ui.js` clicks through the menus (needs Playwright).
