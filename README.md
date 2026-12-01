[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/jekbull15/emberfall/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/jekbull15/emberfall/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# EMBERFALL

A top-down survival game in one clearing. Gather wood and berries while the sun is up,
build a campfire and defences, and survive **five nights** of shades — wisps of the dark
that slow in firelight and tear at walls to reach you.

**Play it:** `node serve.ts`, then open http://localhost:8080 in a desktop browser.
Everything is static files under `game/` — no build step, no network, no libraries; the
art, sound and code are all original and hand-drawn with canvas paths and a tiny
synthesised sound kit.

## How to play

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move |
| E (hold) | Gather from a tree, berry bush or rock |
| F | Eat a berry (+hunger) |
| 1 / 2 / 3 | Build a campfire (5 wood), a wall (3 wood), spikes (4 wood) |
| Space / mouse click | Swing the axe |
| P / Esc | Pause |

- **Health** falls to shade claws and to an empty belly; standing in firelight mends it.
- **Hunger** drains all the time. Berries are gathered from bushes and eaten with F.
- Each dawn, harvested trees, bushes and rocks grow back — and the next night sends
  more, faster shades. Survive the fifth night to win.

## The entry

`main.ts` hands the game in for the make.fun "best survival game" bounty: it copies
`game/` and `screenshots/` to the output directory and writes `dossier.json` with the
vendored `vendor/makefun-game.ts` library. The four screenshots in `screenshots/` are
real renders of the game in a browser, staged deterministically through the game's own
`?shot=` scenes (`game/src/shots.js` plays the rules forward with a scripted pilot);
`shots.json` lists them.

MIT licensed.
