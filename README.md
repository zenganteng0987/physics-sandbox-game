# Tumbleworks — Gravity Yard

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/zenganteng0987/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/zenganteng0987/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game that runs offline in a desktop browser from static
files. Build towers, bridges and cars from beams, crates, balls, wheels and
ropes — then knock them down with a wrecking ball, drive across them, or sink
a ball in the basket. The physics engine (gravity, boxes, circles, spinning
wheels, collisions, friction, springs, ropes, pin joints) is written from
scratch in `game/physics.js`, no library.

## Play

Open `game/index.html` in desktop Chrome, or serve `game/` with any static
server. No network request is made.

- **Tools (keys 1–7):** Beam, Crate, Ball, Wheel, Rope, Eraser, Grab.
- **R** rotates the part being placed, **Space** pauses, **D** demolishes.
- **Challenges:** Topple the Tower (wrecking ball vs. crate pyramid),
  Bridge Run (drive the car across the trestle bridge), Basket Shot (sink
  the ball in the red basket). Each challenge scores on screen.
- **Preset scenes:** `?scene=tower`, `?scene=bridge`, `?scene=vehicle`,
  `?scene=basket`, `?scene=build`, with `&t=<seconds>` to fast-forward the
  physics and `&freeze=1` to hold the frame — the screenshots were taken
  this way, as real renders of the game.

## Layout

- `game/index.html` — page, toolbar, HUD
- `game/style.css` — yard chrome
- `game/main.js` — boot, loop, challenges, fast-forward
- `game/physics.js` — the custom physics engine
- `game/parts.js` — part factories (beam, crate, ball, wheel, car, rope)
- `game/scenes.js` — deterministic preset scenes
- `game/render.js` — canvas drawing, dust, ghost preview
- `game/ui.js` — toolbar, mouse input, challenge panel
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with `buildDossier`.

## Entry

Competition: [Make the best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) — $100, 50 places.
Repo: `zenganteng0987/physics-sandbox-game`. License: MIT.
