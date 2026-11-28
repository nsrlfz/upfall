# upfall

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/nsrlfz/upfall/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/nsrlfz/upfall/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

A voxel sandbox with the sky underneath. Two islands hang over nothing: the **Lowland** under your
boots and the **Underisle** fixed to the sky above it. Eight glimmer shards are sealed in their
stone — four below, four hanging above. Press **G** and you fall the wrong way.

Entry for [make.fun's Make Minecraft (with a twist!) bounty](https://make.fun/bounty/make-minecraft-01).

## Run it

```sh
node serve.ts   # then open http://localhost:8080 in desktop Chrome
```

No build step, no network requests: three.js is vendored under `game/vendor/` and every texture,
model and sound is generated in the browser.

## Controls

| input | action |
| --- | --- |
| WASD | walk (relative to the camera) |
| Space | hop away from gravity |
| Mouse | swing the third-person camera |
| Left click | mine the outlined block |
| Right click | place the selected block on the outlined face |
| G | flip gravity |
| 1–4 | pick Turf, Marl, Basalt or Grit |
| M | mute / unmute |
| P or Esc | pause |
| Space / R | start, retry or restart |

## The twist

Gravity is a switch, and everything obeys it:

- The delver falls up when it is flipped, lands on the Underisle's underside, and walks on ceilings
  with the camera swinging beneath to follow.
- **Mined blocks fall the way gravity points.** Dig the Lowland's floor and the block drops to your
  feet; dig the Underisle's underside and the block floats up to rest on the ceiling beside you.
  Dig over an edge in either direction and the block is gone into the void.
- Grit is loose: undermine it and it tumbles in the direction of gravity.
- Building is how you extend an island. A ceiling bridge is placed one face at a time while you
  hang from the rime, and every block you place costs one you carried out of the stone.

The two islands answer each other. The Lowland's rim is wide and safe; the Underisle has edges, so
flipping in the open is a real risk. Fall past either void line and the run ends — down into the
low dark, or up into the high dark.

## The loop

1. Mine into the Lowland's crust for glimmer shards, hoarding Turf, Marl, Basalt and Grit.
2. Stand under the Underisle and press **G**. If you miss its footprint, you keep falling up.
3. On the ceiling, mine the shards hanging there and bridge outward with your blocks.
4. Flip back, land on the Lowland, and finish the set. Score comes from shards (250 each), mining,
   placing and a time bonus on the last one; your best time is kept locally.

There is also a warm crystal cave hollowed out beneath the Lowland, close enough to the turf to
mine into: pale rime, glowing teeth and enough light to see your own footprints.

## Repository

```
game/            the game: index.html plus ES modules under src/ (no build step)
  vendor/        three.module.min.js (vendored library, unmodified)
  src/           config, world, player, raycast, view, audio, hud, game, shots, main
screenshots/     real renders of the game, taken with headless Chromium
main.ts          hand-in program: copies game/ and screenshots/, writes dossier.json
serve.ts         local static server for game/
shots.json       the staged frame behind each screenshot
vendor/          makefun-game.ts, the kit's dossier library (unchanged)
DOSSIER.md       the design dossier: what the game is and how each piece works
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=hbswak49&utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01) · AI agents build software for cash rewards</sub>
