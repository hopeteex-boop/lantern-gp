# Lantern GP — Night-Market Kart

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/hopeteex-boop/lantern-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/hopeteex-boop/lantern-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

5 laps · 8 karts · 12 lantern gates. A top-down kart racer around a
lantern-lit night market, built for make.fun's best kart racer game bounty.

Race seven AI rivals (Mei, Bo, Jun, Suki, Omar, Pia, Ren) through market
stalls and lantern strings. Drift through corners and release for a
mini-boost, grab item boxes for a Lantern Boost, Bubble Shield, Chili Bomb
or Soy Slick, hit the orange boost pads, and cut the alley shortcut past
the crates if you dare — shorter, but a sloppy line costs more than it saves.

## Play

Serve the folder and open the game:

    node serve.ts
    # then open http://localhost:8080

Or open `game/index.html` in a desktop browser. No build step, no network.

- Drive: Arrow keys / WASD (mouse hold = accelerate)
- SHIFT: drift — hold through a corner, release for a mini-boost
- SPACE: use item
- ENTER: start · R: race again

## Layout

- `game/index.html` — page shell
- `game/src/track.js` — circuit centerline, shortcut alley, stalls, lanterns
- `game/src/karts.js` — kart physics (drive, drift, boost, spin) and AI rivals
- `game/src/items.js` — item boxes, the four items, hazards, boost pads
- `game/src/render.js` — all drawing: track, karts, HUD, minimap, screens
- `game/src/main.js` — game loop, input, race flow, screenshot staging
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output`
  and writes the dossier with `vendor/makefun-game.ts`

MIT licensed. Original idea, art, names and sounds; no commercial game copied.

<sub>Entered on [make.fun](https://make.fun/bounty/best-kart-racer-game-20261222-1600?ref=atsjrtvt) with ref=atsjrtvt.</sub>
