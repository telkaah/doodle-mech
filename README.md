# Doodle Mech

A bullet hell game that runs in the browser. You start as a pencil sketch in a school notebook, beat bosses, steal their pixels and upgrade the game itself through eight eras of graphics and sound.

![The same boss fight in all eight eras](docs/eras.jpg)

## Play

Open the game's web page, or download this repository and open `index.html`. There is nothing to install or build.

| | Keyboard and mouse | Touch |
|---|---|---|
| Move | Arrow keys, WASD or mouse | Drag |
| Move slowly | Hold Shift | |
| Bomb | Space | Bomb button |
| Pause | P | Pause button |

## What is in it

- Ten levels and ten jointed bosses whose body language warns of every attack
- Guns, missiles, shields and helper bots to buy between levels, and super weapons that last one level
- Eight eras: Sketch, 8-bit, 16-bit, 32-bit, HD, 3D, Remake and Living ink. Mech, enemies, bullets, effects, world, HUD, menus and sound are upgraded separately
- A test lab, reached from the title screen, that shows any mix of eras and triggers any boss attack

Progress is saved in your browser. The last three eras need WebGL 2; without it they fall back to simpler graphics.

## Code

Plain JavaScript, no dependencies. Every picture is drawn by code. `docs/art-and-code-guide.md` explains how eras, joints and moves work. `node tools/fuzz.js` and `node tools/sim.js` run crash and balance tests.
