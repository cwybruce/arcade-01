# arcade-01 — Starlight Salvage

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/cwybruce/arcade-01/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/cwybruce/arcade-01/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**Starlight Salvage** is a fast neon arcade catcher: pilot a little salvage drone
along the bottom of a starfield, catch the falling star-shards, and dodge the
space debris. Streaks build a combo multiplier — miss a shard and it resets.
Every 20 seconds a new wave arrives: faster falls, denser debris. Grab shields,
magnets and slow-time power-ups to survive the later waves. Three credits; lose
them all and the run is over.

## How to play

- **Move:** ← → or A / D, or steer with the mouse
- **Pause:** P (or Esc)
- **Mute:** M
- **Start / restart:** Space or click — restarts are instant

**Scoring:** gold shards +10, cyan star-cores +30, multiplied by your combo
(x2 at 8 in a row, up to x5). A shard that hits the floor breaks the combo;
a debris hit costs one credit and resets the combo too. A shield eats one hit.

## How to run it

No build step, no network: everything the game loads is a file under `game/`.

```sh
# from this repo root — any static server works, e.g. Python's:
cd game && python3 -m http.server 8080
# then open http://localhost:8080/index.html in desktop Chrome
```

Or open `game/index.html` directly — it plays the same way.

## Layout

- `game/index.html` — the page, one canvas, no external references
- `game/src/config.js` — tuning numbers and palette
- `game/src/random.js` — seeded RNG (fixed seeds replay the same sky)
- `game/src/audio.js` — WebAudio synth effects, no audio files
- `game/src/input.js` — keyboard + mouse input
- `game/src/world.js` — the simulation: drone, shards, debris, power-ups, waves
- `game/src/render.js` — canvas drawing: HUD, drone, particles, screens
- `game/src/shots.js` — screenshot scenes (`?shot=title|play|power|over&seed=N`)
- `game/src/main.js` — boot and the fixed-step game loop
- `main.ts` — the make.fun hand-in program (writes `dossier.json`)
- `screenshots/` — four real renders of the game running in Chrome

## Screenshots

`?shot=` stages a scene from the real rules with a fixed seed, so each shot is
what a short game really looks like: `1-action` is mid-wave play, `2-title` the
title screen, `3-powerup` a power-up live on screen, `4-gameover` the final
score screen.

<sub>Entered on [make.fun](https://make.fun/?ref=d5a50dzy&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
