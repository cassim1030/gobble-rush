# gobble-rush

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/cassim1030/gobble-rush/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/cassim1030/gobble-rush/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Gobble Rush is a turkey escape game: run 1000 m through the farmyard, the barn and the kitchen, dodging fences, flying carving knives and oven flames while the farmer chases you. Jump, slide, hide in haystacks and sprint to escape becoming Thanksgiving dinner.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Keyboard and mouse, no network needed.

## How to play

- **Space / ↑ / W / click** — jump (hold for a higher jump)
- **↓ / S** — slide under beams, and hide in haystacks when the farmer is close
- **Shift** — sprint (uses stamina)
- **P / Esc** — pause · **M** — mute · **R / Enter** — restart

Run 1000 m to escape. Grab corn (+10), pie (+25) and golden feathers (+50, and +1 life). Stumble into a fence, a hay bale, a pumpkin, a beam, a carving knife or an oven flame and the farmer gains on you — three stumbles and dinner is served. Hide in a haystack to push him back.

## How to build the submission package

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json`. The build is deterministic: two runs produce identical bytes.

## Layout

- `game/index.html` — page shell (canvas, status line, offline, no external assets)
- `game/src/config.js` — all tuning: physics, spawning, stages, palette
- `game/src/random.js` — seeded RNG (mulberry32), deterministic runs
- `game/src/audio.js` — WebAudio synth sound effects (no audio files)
- `game/src/input.js` — keyboard / mouse / touch, edge-triggered actions
- `game/src/world.js` — simulation: physics, spawning, farmer AI, collisions
- `game/src/render.js` — canvas art, parallax, HUD, title / pause / end screens
- `game/src/shots.js` — scripted autopilot that stages the screenshots
- `game/src/main.js` — boot, game loop, screens
- `main.ts` — submission builder (copies `game/` + `screenshots/`, writes `dossier.json`)
- `serve.ts` — tiny dev server
- `screenshots/` — 4 real in-browser renders (1280×720): title, farmyard, kitchen, escaped

## License

MIT — see `LICENSE`.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
