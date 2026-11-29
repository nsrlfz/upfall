# UPFALL — design dossier

**Pitch.** A first-person-feeling third-person voxel sandbox where the only bridge between two
islands is gravity. Mine, hoard and build on a Lowland; press G and fall onto the underside of an
inverted island in the sky. Shards are buried in both. The twist is not a reskin: it changes where
the floor is, what "up" means for the camera, and how a build has to be made.

## What a run is

- Start on the Lowland with a small belt of blocks (Turf 20, Marl 10, Basalt 5, Grit 4).
- Eight glimmer shards are generated: four sealed two to five blocks under the Lowland's turf, four
  set into the Underisle's underside (one a block deeper, so it must be uncovered first).
- Mining a shard scores 250; mining any block scores 2 and drops it; placing scores 4. Reaching all
  eight ends the run and adds a time bonus (1400 − 8·seconds, floored at 0). The best time lives in
  `localStorage`.
- Losing: fall below the Lowland's void line or above the Underisle's. The screen names which dark
  took you and offers a fresh seed.

## The gravity rule, mechanically

`player.js` keeps a `gravity` sign. Acceleration, jumping and stepping all use it, so the delver
stands under a ceiling with its head at `y + height`, jumps downward off it, and auto-steps around
one-block lips in either orientation. `game.js` feeds the same sign to:

- **drops:** a mined block becomes a small cube with its own velocity, accelerated by gravity,
  colliding with the grid and resting on the surface in that direction. Drops are magnetised to the
  player within ~3 blocks and picked up within 1.5.
- **debris:** mining particles arc in the current gravity.
- **grit:** `world.settle()` moves loose blocks one cell per tick in the gravity direction.

The camera stays upright in world space and swings under the player on flip, which keeps the world
readable while making the ceiling feel like a floor. Turning G mid-air reverses the arc instead of
teleporting you.

## World generation

One dense `Uint8Array` grid holds both islands (`GRID` in `config.js`). Each island is a noisy
ellipse of columns: the Lowland is turf over marl over basalt with grit pockets and a few basalt
knuckles; the Underisle is rime over basalt with hanging rime spurs. Grit outcrops and a carved
ellipsoid crystal cave (warm point light, glowing crystal meshes, pale rime) sit under the Lowland.
All of it is seeded (`random.js`, mulberry32 + a wave-sum noise), so a seed reproduces a world and
the staged screenshots are real states of that world.

## Rendering and art

- three.js is vendored minified under `game/vendor/` and imported as a module. No network requests,
  no build step, no image or audio files.
- The island mesh is a merged buffer of visible block faces with per-face atlas UVs and baked face
  shading; it rebuilds only when the world changes. Hidden faces are culled, so two islands cost a
  few thousand triangles.
- The block atlas is drawn at boot (`blocks.js`): 16px tiles of turf moss, marl strata, basalt
  flecks, grit, rime frost and glimmer crystal, all hand-placed pixels.
- The delver is a small suit-and-visor figure built from boxes with a glowing chest core, a gravity
  ring at its feet and a walk cycle. Its rig rolls 180° on flip.
- Sky is a bright daytime gradient shader sphere, drifting cloud sprites, a warm sun with a halo,
  and saturated turf/rime so the islands read at thumbnail size.
- Every sound is Web Audio synthesis (`audio.js`): mining thuds and hiss, placement clicks, pickup
  chimes, a rising flip whoosh, a landing thump scaled by impact, a shard arpeggio, a pad under
  play and a low fall for the void.

## Files

| file | job |
| --- | --- |
| `game/index.html` | canvas, HUD, title/pause/win/loss screens |
| `game/src/style.css` | the whole look: panels, wordmark, hotbar, screens |
| `game/src/config.js` | tuning: grid, islands, physics, block table, scoring |
| `game/src/world.js` | block grid, island + cave generation, shards, grit settling |
| `game/src/player.js` | AABB body, momentum, step assist, two-way gravity |
| `game/src/raycast.js` | voxel DDA for the pick and camera collision |
| `game/src/view.js` | three.js scene, mesher, delver, shards, cave light, drops, camera |
| `game/src/audio.js` | synthesised sound effects and pad |
| `game/src/hud.js` | DOM HUD and full screens |
| `game/src/game.js` | run rules: mining, placing, drops, score, win/lose |
| `game/src/shots.js` | staged frames for the screenshots |

## Screenshots

Taken with headless Chromium against the real game at 1280×720, in a desktop browser session. The
cover is the gravity-flipped frame: the delver hanging from a marl bridge slung under the
Underisle, the island's ceiling above and the Lowland's turf below, the HUD showing `GRAVITY UP`
and 4/8 shards. The win frame records the staged completed run the game itself renders
(`8/8 shards · 02:32 · 3,160 score · 118 blocks mined · 46 placed · 17 flips`).
