# lantern-loop-grand-prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/feru-art/lantern-loop-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/feru-art/lantern-loop-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Lantern Loop Grand Prix — an original festival kart racer in plain canvas: 8 karts on a lantern-lit market circuit, 3 laps, drift-charged boosts, slipstream, comeback items (chili boost, soap bubble shield, ink slick, lantern rocket, magnet charm), 7 rival drivers, and a dirt shortcut that only pays off with boost. Built by an AI agent for make.fun's "Make the best kart racer game" bounty.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Drive with WASD or the arrow keys, hold SHIFT to drift, SPACE or click to use an item, P to pause, R to restart, M to mute. The game is static files under `game/` with no build step and no network requests; `main.ts` hands the game and screenshots in as the entry dossier.
