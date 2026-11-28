// The block grid and the two islands in it. One dense array holds both the Lowland and the
// Underisle, read and written by world-space block coordinates. Generation is seeded, grit obeys
// whichever way gravity points, and the glimmer shards are remembered as they are sealed in.
import { BLOCKS, BLOCK_IDS, GRID, ID_TO_BLOCK, LOWLAND, SHARD_TOTAL, UNDERISLE } from './config.js';
import { createNoise, createRandom, hash3 } from './random.js';

const SOLID = ID_TO_BLOCK.map((name) => !!BLOCKS[name].solid);
const LOOSE = ID_TO_BLOCK.map((name) => !!BLOCKS[name].loose);
const FALL_EVERY = 0.14;

export function createWorld(seed) {
  let worldSeed = seed;
  let random = createRandom(seed);
  const cells = new Uint8Array(GRID.sizeX * GRID.sizeY * GRID.sizeZ);
  const shards = new Map();
  const hints = [];
  const cave = { x: 0, y: -6, z: 3, rx: 7.2, ry: 3.3, rz: 6.2, crystals: [] };
  const state = { seed, fallClock: 0, shards, hints, cave };

  const { minX, sizeX, minY, sizeY, minZ, sizeZ } = GRID;

  function index(x, y, z) {
    return ((y - minY) * sizeZ + (z - minZ)) * sizeX + (x - minX);
  }

  function inside(x, y, z) {
    return x >= minX && x < minX + sizeX && z >= minZ && z < minZ + sizeZ && y >= minY && y < minY + sizeY;
  }

  function idAt(x, y, z) {
    return inside(x, y, z) ? cells[index(x, y, z)] : BLOCK_IDS.air;
  }

  function get(x, y, z) {
    return ID_TO_BLOCK[idAt(x, y, z)];
  }

  function set(x, y, z, name) {
    if (inside(x, y, z)) cells[index(x, y, z)] = BLOCK_IDS[name] ?? 0;
  }

  function solid(x, y, z) {
    return SOLID[idAt(x, y, z)];
  }

  function shardKey(x, y, z) {
    return `${x},${y},${z}`;
  }

  function addShard(x, y, z, side) {
    set(x, y, z, 'shard');
    shards.set(shardKey(x, y, z), { x, y, z, side });
    if (side === 'low') hints.push({ x: x + 0.5, y: y + 1, z: z + 0.5 });
  }

  /** Walk a rough ellipse of columns, calling `visit` with the column's grid position. */
  function footprint(bounds, visit) {
    const noise = createNoise(random);
    const ripple = createNoise(random);
    const x0 = Math.floor(bounds.cx - bounds.rx - 4);
    const x1 = Math.ceil(bounds.cx + bounds.rx + 4);
    const z0 = Math.floor(bounds.cz - bounds.rz - 4);
    const z1 = Math.ceil(bounds.cz + bounds.rz + 4);
    const columns = [];
    for (let x = x0; x <= x1; x += 1) {
      for (let z = z0; z <= z1; z += 1) {
        const nx = (x - bounds.cx) / bounds.rx;
        const nz = (z - bounds.cz) / bounds.rz;
        const edge = Math.sqrt(nx * nx + nz * nz);
        const wobble = noise(x * 0.22, z * 0.22) * 0.13 + ripple(x * 0.75, z * 0.75) * 0.055;
        if (edge > 1 + wobble) continue;
        columns.push({ x, z, edge });
        visit(x, z, edge);
      }
    }
    return columns;
  }

  function generate() {
    cells.fill(BLOCK_IDS.air);
    shards.clear();
    hints.length = 0;
    state.fallClock = 0;

    const shelfNoise = createNoise(random);
    const lowColumns = footprint(LOWLAND, (x, z) => {
      const shelf = shelfNoise(x * 0.13 + 4, z * 0.13 - 2);
      let top = LOWLAND.top;
      if (shelf > 0.26) top -= 1;
      if (shelf > 0.6) top -= 1;
      for (let d = 0; d < LOWLAND.depth; d += 1) {
        const y = top - d;
        let name = 'basalt';
        if (d === 0) name = 'turf';
        else if (d < 3) name = 'marl';
        if (d >= 1 && d <= 3 && hash3(x, d, z) < 0.05) name = 'grit';
        if (d > 5 && hash3(x, d + 41, z) < 0.035) name = 'grit';
        set(x, y, z, name);
      }
      // A few basalt knuckles push up through the turf, so the Lowland is not a flat plate.
      if (hash3(x, 3, z) < 0.018 && top === LOWLAND.top) set(x, top + 1, z, 'basalt');
    });

    const sagNoise = createNoise(random);
    const upColumns = footprint(UNDERISLE, (x, z) => {
      const sag = sagNoise(x * 0.17 - 9, z * 0.17 + 5);
      const bottom = UNDERISLE.bottom + (sag > 0.32 ? 1 : 0) + (sag > 0.7 ? 1 : 0);
      for (let d = 0; d < UNDERISLE.depth; d += 1) {
        const y = bottom + d;
        let name = 'basalt';
        if (d === 0) name = 'rime';
        else if (d === 1 && hash3(x, 9, z) < 0.18) name = 'rime';
        set(x, y, z, name);
      }
      // Rime spurs hang from the underside: short frozen teeth under the island.
      if (hash3(x, 77, z) < 0.055) set(x, bottom - 1, z, 'rime');
      if (hash3(x, 78, z) < 0.02) set(x, bottom - 2, z, 'rime');
    });

    carveCave();
    placeShards(lowColumns, upColumns);
  }

  /** Hollow a warm crystal cave under the Lowland, close enough to the turf to mine into. */
  function carveCave() {
    cave.crystals.length = 0;
    cave.x = (random() - 0.5) * 4;
    cave.z = (random() - 0.5) * 4;
    for (let x = Math.floor(cave.x - cave.rx); x <= cave.x + cave.rx; x += 1) {
      for (let y = Math.floor(cave.y - cave.ry); y <= cave.y + cave.ry; y += 1) {
        for (let z = Math.floor(cave.z - cave.rz); z <= cave.z + cave.rz; z += 1) {
          const nx = (x - cave.x) / cave.rx;
          const ny = (y - cave.y) / cave.ry;
          const nz = (z - cave.z) / cave.rz;
          if (nx * nx + ny * ny + nz * nz < 1) set(x, y, z, 'air');
        }
      }
    }
    // A pale floor and crystal teeth around the rim, plus a few on the ceiling of the hollow.
    for (let ring = 0; ring < 16; ring += 1) {
      const angle = (ring / 16) * Math.PI * 2 + random() * 0.2;
      const radius = 2.4 + random() * 3.6;
      const x = cave.x + Math.cos(angle) * radius;
      const z = cave.z + Math.sin(angle) * radius;
      const floor = cave.y - cave.ry + 0.9 + random() * 0.6;
      cave.crystals.push({ x, y: floor, z, size: 0.35 + random() * 0.7 });
    }
    for (let i = 0; i < 7; i += 1) {
      cave.crystals.push({
        x: cave.x + (random() - 0.5) * cave.rx * 1.5,
        y: cave.y + cave.ry - 0.5 - random() * 0.7,
        z: cave.z + (random() - 0.5) * cave.rz * 1.5,
        size: 0.3 + random() * 0.5,
      });
    }
  }

  /** Seal four shards in the Lowland's crust and four in the Underisle's underside. */
  function placeShards(lowColumns, upColumns) {
    const spread = (columns, count) => {
      const picks = [];
      const pool = columns.slice();
      let guard = 0;
      while (picks.length < count && pool.length > 0 && guard < 900) {
        guard += 1;
        const candidate = pool[Math.floor(random() * pool.length)];
        if (picks.some((pick) => Math.hypot(pick.x - candidate.x, pick.z - candidate.z) < 5)) continue;
        picks.push(candidate);
      }
      return picks;
    };

    const lowPicks = spread(lowColumns, 4);
    for (const pick of lowPicks) {
      const surface = findSurface(pick.x, pick.z, 3);
      const depth = 2 + Math.floor(random() * 4);
      addShard(pick.x, surface - depth, pick.z, 'low');
    }

    const upPicks = spread(upColumns, 4);
    upPicks.forEach((pick, shardIndex) => {
      let underside = UNDERISLE.bottom;
      for (let y = UNDERISLE.bottom - 3; y < UNDERISLE.bottom + 8; y += 1) {
        if (solid(pick.x, y, pick.z)) {
          underside = y;
          break;
        }
      }
      // One shard sits a block deeper than the ceiling, so it must be uncovered first.
      const lift = shardIndex === 0 ? 1 : 0;
      addShard(pick.x, underside + lift, pick.z, 'up');
    });

    if (shards.size !== SHARD_TOTAL) {
      // Extremely rare, but never ship a run that cannot be finished: seal any missing shards in
      // the deepest layer of the Lowland, which always exists.
      for (let i = 0; shards.size < SHARD_TOTAL && i < 64; i += 1) {
        addShard(LOWLAND.cx + (i % 8) - 4, LOWLAND.top - 4, LOWLAND.cz + Math.floor(i / 8) - 2, 'low');
      }
    }
  }

  /** Remove a block. Returns the block's name, or null when nothing could be mined. */
  function dig(x, y, z) {
    const name = get(x, y, z);
    if (!name || name === 'air') return null;
    set(x, y, z, 'air');
    shards.delete(shardKey(x, y, z));
    return name;
  }

  /** Put a block into an empty cell. False when the cell is taken or off the grid. */
  function place(x, y, z, name) {
    if (!inside(x, y, z) || idAt(x, y, z) !== BLOCK_IDS.air) return false;
    set(x, y, z, name);
    return true;
  }

  /**
   * The loose-block rule: grit falls one cell every FALL_EVERY seconds, in whichever direction
   * gravity points. Returns how many blocks moved so the view can refresh once.
   */
  function settle(dt, gravityDown) {
    state.fallClock += dt;
    if (state.fallClock < FALL_EVERY) return 0;
    state.fallClock -= FALL_EVERY;
    const dir = gravityDown ? -1 : 1;
    const yTop = 30;
    const yBottom = -12;
    let fell = 0;
    const pass = (y) => {
      for (let x = -22; x <= 22; x += 1) {
        for (let z = -22; z <= 22; z += 1) {
          const id = idAt(x, y, z);
          if (!LOOSE[id]) continue;
          if (idAt(x, y + dir, z) !== BLOCK_IDS.air) continue;
          cells[index(x, y + dir, z)] = id;
          cells[index(x, y, z)] = BLOCK_IDS.air;
          fell += 1;
        }
      }
    };
    if (dir === -1) for (let y = yBottom; y <= yTop; y += 1) pass(y);
    else for (let y = yTop; y >= yBottom; y -= 1) pass(y);
    return fell;
  }

  /** The highest solid block at or below `fromY` in a column (used for spawns and drops). */
  function findSurface(x, z, fromY) {
    for (let y = fromY; y >= minY; y -= 1) if (solid(x, y, z)) return y;
    return minY;
  }

  function shardList() {
    return Array.from(shards.values());
  }

  /** Build a whole new pair of islands from a new seed, in place. */
  function reseed(nextSeed) {
    worldSeed = nextSeed;
    random = createRandom(nextSeed);
    state.seed = nextSeed;
    generate();
  }

  generate();

  return {
    seed: () => worldSeed,
    state,
    width: GRID.sizeX,
    get,
    idAt,
    set,
    solid,
    dig,
    place,
    settle,
    findSurface,
    generate,
    reseed,
    shardList,
    isShard: (x, y, z) => shards.has(shardKey(x, y, z)),
  };
}
