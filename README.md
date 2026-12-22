[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/bal-mond/kart-racer-20261222/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/bal-mond/kart-racer-20261222/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

# Lantern Bay Grand Prix

A firefly-kart racer on a dusk harbor circuit, built for the make.fun bounty
at https://make.fun/bounty/best-kart-racer-game-20261222-1600

Eight karts, three laps, one glowing harbor track with curves, hills, a
shortcut of lantern item boxes, and a finish gantry you can cross first.

## How to play

Serve the `game/` folder with any static server and open `index.html`, or
just open the file in desktop Chrome. No network, no build step.

- Drive: Arrow keys or WASD (steer, accelerate, brake / reverse)
- Drift: hold Shift while steering; release for a boost burst
- Item: Space or click the item slot
- Mouse: hold and move to steer; click buttons to start, pause, mute
- Pause: P or Esc · Mute: M · Restart: R

Drive through glowing lantern boxes to pick up an item: Lantern Boost,
Bubble Shield, Oil Slick (dropped behind you), or a Homing Spark that
slows the kart ahead. Off-road sand slows you down, rival karts bump,
and the minimap plus standings keep the whole field in sight.

## Layout

- `game/index.html` + `game/style.css` — page shell
- `game/src/track.js` — segment track, curves, hills, item boxes, minimap
- `game/src/karts.js` — the eight racers and AI driving
- `game/src/items.js` — item definitions and effects
- `game/src/render.js` — pseudo-3D road, karts, scenery and HUD drawing
- `game/src/audio.js` — synthesized engine, music and sound effects
- `game/src/input.js` — keyboard and mouse input
- `game/src/shots.js` — deterministic screenshot presets (`?shot=grid` etc.)
- `game/src/main.js` — race state, physics, laps, standings, game loop
- `screenshots/` — renders of the game (first is the cover)
- `main.ts` — copies `game/` and `screenshots/` out and writes the dossier
