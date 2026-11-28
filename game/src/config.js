// Every number UPFALL is tuned by, in one place. Units are blocks and seconds; the two islands
// share one block grid so gravity can point either way without changing worlds.

export const STEP = 1 / 60;

/** The block grid, in blocks. Y is carved out generously so either island fits with room to fall. */
export const GRID = { minX: -30, sizeX: 60, minZ: -30, sizeZ: 60, minY: -26, sizeY: 78 };

/** The Lowland: a broad slab with its walking surface at y = 0 (top block at y = -1). */
export const LOWLAND = { cx: 0, cz: 2, rx: 15.5, rz: 12.5, top: -1, depth: 9 };

/** The Underisle: the same idea upside down, its walking surface (the underside) at y = 20. */
export const UNDERISLE = { cx: 0.5, cz: -1, rx: 11.5, rz: 9.5, bottom: 20, depth: 8 };

/** The void: fall past either line and the run is over. */
export const VOID_LOW = -15;
export const VOID_HIGH = 42;

export const PLAYER = {
  width: 0.62,
  height: 1.72,
  speed: 5.9,
  jump: 8.4,
  gravity: 24,
  terminal: 27,
  reach: 6.2,
  stepUp: 1.05,
};

export const SHARD_TOTAL = 8;
export const SHARD_SCORE = 250;
export const MINE_SCORE = 2;
export const PLACE_SCORE = 4;
export const FLIP_COOLDOWN = 0.28;

export const HOTBAR = ['turf', 'marl', 'basalt', 'grit'];

/** Block kinds. `tile` names the atlas cells a face uses; `loose` blocks fall in gravity's direction;
 *  `swatch` is the hotbar colour and is kept in step with the atlas palette. */
export const BLOCKS = {
  air: { name: 'Air', solid: false },
  turf: { name: 'Turf', solid: true, tile: { top: 'turfTop', side: 'turfSide', bottom: 'marl' }, swatch: '#3f9c6d' },
  marl: { name: 'Marl', solid: true, tile: { top: 'marl', side: 'marl', bottom: 'marl' }, swatch: '#a57a52' },
  basalt: { name: 'Basalt', solid: true, tile: { top: 'basalt', side: 'basalt', bottom: 'basalt' }, swatch: '#46516a' },
  grit: { name: 'Grit', solid: true, loose: true, tile: { top: 'grit', side: 'grit', bottom: 'grit' }, swatch: '#d9c087' },
  rime: { name: 'Rime', solid: true, tile: { top: 'rime', side: 'rime', bottom: 'rime' }, swatch: '#b9e6e4' },
  shard: { name: 'Glimmer shard', solid: true, tile: { top: 'shard', side: 'shard', bottom: 'shard' }, swatch: '#5cffe0' },
};

export const BLOCK_IDS = { air: 0, turf: 1, marl: 2, basalt: 3, grit: 4, rime: 5, shard: 6 };
export const ID_TO_BLOCK = ['air', 'turf', 'marl', 'basalt', 'grit', 'rime', 'shard'];

export const BEST_KEY = 'upfall.best.v1';
export const MUTE_KEY = 'upfall.mute.v1';
