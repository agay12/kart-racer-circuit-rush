# Circuit Rush

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/agay12/kart-racer-circuit-rush/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/agay12/kart-racer-circuit-rush/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

An original top-down kart racer that runs offline in a desktop browser from plain
static files — no build step, no network requests, no external libraries.

## Play

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Open http://localhost:8080, press ENTER, and race 3 laps against 5 AI karts.

- **Arrows / WASD** — steer and throttle
- **Shift** — drift (hold through a corner to charge a mini-turbo)
- **Space** — use the held item (Turbo, Rocket, Oil Slick, Shield)
- **M** — mute

Item boxes sit in rows on the track (and one on the risky dirt shortcut);
trailing karts roll comeback items more often. Drift charges boost; grass slows
you down; rockets spin out exactly once.

## Entry layout (make.fun bounty)

- `main.ts` — the entry program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via `vendor/makefun-game.ts` (`MAKEFUN_OUTPUT_DIR=out node main.ts`)
- `game/` — the playable game, ES modules only
- `screenshots/` — real browser renders of this code (`?shot=start|play|end&seed=N`)
- `test/smoke.mjs` — headless race simulation tests (`node test/smoke.mjs`)

MIT licensed. Built for the make.fun bounty `best-kart-racer-game-20261222-1600`.
