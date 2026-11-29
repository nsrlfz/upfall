// The staged frames behind ?shot=title|play|up|cave|win. Each one builds a real world from the
// seed and uses the game's own mining, placing and gravity rules, so what a screenshot shows is
// exactly what the code does when a person plays. `up` also clears the four Lowland shards so
// the HUD's 4/8 and the world's remaining four ceiling shards agree with each other.
import { PLAYER } from './config.js';

function ceilingAbove(world, x, z) {
  for (let y = 18; y < 30; y += 1) if (world.solid(x, y, z)) return y;
  return 20;
}

function digColumn(game, x, z, depth) {
  for (let i = 0; i < depth; i += 1) {
    const top = game.world.findSurface(x, z, 5);
    game.mine({ x, y: top, z, normal: { x: 0, y: 1, z: 0 } });
  }
}

export function stageShot(game, name) {
  game.begin();
  const { run, player, world } = game;

  if (name === 'title') {
    game.setMode('title');
    return;
  }

  if (name === 'play') {
    player.body.gravity = -1;
    player.spawn(3, 5);
    digColumn(game, 4, 2, 2);
    digColumn(game, 5, 2, 3);
    digColumn(game, 2, 1, 2);
    const top = world.findSurface(4, 0, 5);
    run.slot = 1;
    game.place({ x: 4, y: top, z: 0, normal: { x: 0, y: 1, z: 0 } });
    run.slot = 0;
    game.place({ x: 5, y: top, z: 0, normal: { x: 0, y: 1, z: 0 } });
    const towerBase = world.findSurface(6, 4, 5);
    for (let i = 0; i < 2; i += 1) game.place({ x: 6, y: towerBase + i, z: 4, normal: { x: 0, y: 1, z: 0 } });
    run.time = 86;
    run.shards = 3;
    run.score = 1314;
    run.inventory.turf = 23;
    run.inventory.marl = 6;
    run.inventory.grit = 2;
    run.message = '3 of 8 shards';
    const aim = world.findSurface(5, 3, 5);
    game.state.target = { x: 5, y: aim, z: 3, normal: { x: 0, y: 1, z: 0 } };
    return;
  }

  if (name === 'up') {
    // Mid-descent: the delver hangs from a marl bridge slung under the Underisle, so the frame
    // holds the island's ceiling above, the Lowland's grass below and the delver large in the
    // middle. The four Lowland shards are already gathered.
    const shard = world.shardList().filter((entry) => entry.side === 'up')[2];
    player.body.gravity = 1;
    run.gravity = 1;
    run.flips = 4;
    const ceiling = ceilingAbove(world, shard.x, shard.z);
    // Marl, not basalt: the bridge under the island reads as bright brown, never near-black.
    const shelfY = ceiling - 7;
    for (let y = ceiling - 1; y > shelfY; y -= 1) world.place(shard.x, y, shard.z, 'marl');
    for (let dx = -2; dx <= 2; dx += 1) {
      world.place(shard.x + dx, shelfY, shard.z, 'marl');
      world.place(shard.x + dx, shelfY, shard.z - 1, 'marl');
    }
    player.body.x = shard.x + 0.5;
    player.body.z = shard.z + 0.5;
    player.body.y = shelfY - PLAYER.height - 0.01;
    player.body.vy = 0;
    player.body.vz = -0.6;
    player.body.grounded = true;
    // The four Lowland shards are already gathered in this frame, so the HUD and the world agree.
    for (const entry of world.shardList().filter((entry) => entry.side === 'low')) world.dig(entry.x, entry.y, entry.z);
    // A short ceiling bridge beside the shaft, built the way the player would.
    const bridgeY = ceiling - 1;
    run.inventory.basalt = 2;
    run.inventory.marl = 0;
    run.slot = 2;
    for (let i = 1; i <= 3; i += 1) world.place(shard.x + 2 + i, bridgeY, shard.z + 1, 'basalt');
    world.place(shard.x + 2, bridgeY, shard.z + 1, 'basalt');
    // A shaft dug up through the Lowland, visible far below.
    digColumn(game, 0, 6, 3);
    run.time = 121;
    run.shards = 4;
    run.score = 1782;
    run.message = '4 of 8 shards';
    game.state.target = { x: shard.x, y: shard.y, z: shard.z, normal: { x: 0, y: -1, z: 0 } };
    // A camera aimed straight at the delver from mid-gap, a hair above its centre and tilted down
    // so the Lowland's turf fills more of the lower frame: open daylight all around.
    const centerY = player.body.y + PLAYER.height / 2;
    game.state.shotCamera = {
      position: [player.body.x, centerY + 0.6, player.body.z - 4.3],
      target: [player.body.x, centerY, player.body.z],
      fov: 80,
    };
    game.state.dirty = true;
    return;
  }

  if (name === 'cave') {
    const cave = world.state.cave;
    player.body.x = cave.x;
    player.body.z = cave.z + 1.4;
    player.body.y = cave.y - 2.1;
    player.body.vy = 0;
    player.body.gravity = -1;
    run.gravity = -1;
    for (let i = 0; i < 3; i += 1) {
      game.mine({ x: Math.round(cave.x + 2), y: Math.round(cave.y - 1 - i), z: Math.round(cave.z - 2), normal: { x: 0, y: 0, z: 1 } });
    }
    game.spawnDrop(cave.x + 1.2, cave.y - 1.4, cave.z, 'basalt');
    game.swayDust(cave.x, cave.y - 1, cave.z, { r: 1, g: 0.75, b: 0.45 }, 20, 2);
    run.time = 97;
    run.shards = 5;
    run.score = 2044;
    run.inventory.marl = 7;
    run.message = '5 of 8 shards';
    game.state.target = { x: Math.round(cave.x + 3), y: Math.round(cave.y), z: Math.round(cave.z), normal: { x: -1, y: 0, z: 0 } };
    game.state.dirty = true;
    return;
  }

  if (name === 'win') {
    // The run is over, so the frame is a wide look back at both islands: a built spur on the
    // Lowland, rime spurs and a bridge hanging under the Underisle, and the last glimmer crystals
    // still sealed in the world. The card sits over the middle of that view.
    const tower = (x, z, height, base, cap) => {
      const floor = world.findSurface(x, z, 8);
      for (let i = 1; i <= height; i += 1) world.place(x, floor + i, z, base);
      if (cap) world.place(x, floor + height + 1, z, cap);
    };

    // A marl and basalt watchtower on the Lowland's left rim, tall enough to stand beside the card.
    tower(-13, 6, 7, 'marl', 'basalt');
    tower(-11, 7, 5, 'marl', 'grit');
    tower(-13, 8, 6, 'basalt', 'rime');
    for (let i = 0; i < 3; i += 1) world.place(-12, world.findSurface(-12, 7, 8) + 1 + i, 7, 'marl');

    // A low terraced spur running out from the right rim, with grit steps and a crystal-lit cairn.
    for (let i = 0; i < 7; i += 1) {
      const x = 12 + i;
      const z = 8 - Math.floor(i / 2);
      const floor = world.findSurface(x, z, 6);
      world.place(x, floor + 1, z, 'marl');
      world.place(x, floor + 2, z, i % 3 === 1 ? 'grit' : 'turf');
    }
    world.place(17, world.findSurface(17, 5, 6) + 1, 5, 'basalt');
    world.place(17, world.findSurface(17, 5, 6) + 2, 5, 'basalt');

    // A cantilever runs out from the Lowland's left rim and becomes a tall marl watch post, so the
    // left edge of the frame is held by built stone instead of open sky.
    for (let x = -15; x >= -28; x -= 1) {
      world.place(x, 3, 7, x % 3 === 0 ? 'basalt' : 'marl');
      world.place(x, 3, 8, 'marl');
    }
    for (let y = 4; y <= 13; y += 1) {
      world.place(-24, y, 7, y % 4 === 0 ? 'grit' : 'marl');
      world.place(-24, y, 8, 'basalt');
    }
    for (let dx = -1; dx <= 1; dx += 1) {
      world.place(-24 + dx, 14, 7, 'rime');
      world.place(-24 + dx, 14, 8, 'grit');
    }

    // Underisle: rime teeth lengthened into spurs, and a marl bridge slung between two of them.
    for (const [x, z, depth] of [[7, -4, 5], [5, -5, 3], [-6, 2, 4], [-8, 1, 2], [2, 5, 4]]) {
      for (let y = 19; y > 19 - depth; y -= 1) world.place(x, y, z, 'rime');
    }
    for (let i = 0; i < 6; i += 1) world.place(6 - i, 14, -5, 'marl');
    for (let i = 0; i < 4; i += 1) world.place(3 + i, 14, -5, 'basalt');

    // A second, longer bridge reaches out from the Underisle's right edge, dripping rime teeth and
    // shards into the right side of the frame.
    for (let x = 11; x <= 27; x += 1) {
      world.place(x, 17, 1, x % 4 === 0 ? 'grit' : 'marl');
      world.place(x, 17, 0, 'basalt');
    }
    for (const [x, z] of [[15, 1], [20, 0], [26, 1]]) {
      for (let y = 16; y > 16 - (4 + (x % 3)); y -= 1) world.place(x, y, z, 'rime');
    }

    // A far watch keep on the Lowland's left quarter, where the wide shot leaves an open column of
    // sky: two thick courses, a rime crown and an arm running back toward the rim.
    for (let y = 2; y <= 15; y += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        world.place(-26 + dx, y, 21, y % 5 === 0 ? 'grit' : 'marl');
        world.place(-26 + dx, y, 22, y % 6 === 0 ? 'rime' : 'basalt');
      }
    }
    for (let dx = -2; dx <= 2; dx += 1) {
      world.place(-26 + dx, 16, 21, 'rime');
      world.place(-26 + dx, 16, 22, 'grit');
    }
    for (let i = 0; i < 9; i += 1) {
      world.place(-25 + i, 9 - Math.floor(i / 4), 21 - Math.floor(i / 3), i % 3 === 0 ? 'basalt' : 'marl');
    }

    // Two glimmer crystals still hanging under the Underisle, so the backdrop carries its light.
    const glimmer = (x, y, z) => {
      if (!world.place(x, y, z, 'shard')) return;
      world.state.shards.set(`${x},${y},${z}`, { x, y, z, side: 'up' });
    };
    glimmer(9, 13, 1);
    glimmer(-4, 17, 6);
    glimmer(21, 10, 0);
    glimmer(-25, 4, 8);
    glimmer(-26, 18, 21);

    // The delver stands on the right spur, looking back over the islands.
    player.spawn(8, 5);
    player.body.x = 14.5;
    player.body.z = 7.5;
    player.body.y = world.findSurface(14, 7, 6) + 1.02;
    player.body.vy = 0;
    player.body.grounded = true;

    game.setMode('won');
    run.time = 152;
    run.shards = 8;
    run.score = 3160;
    run.mined = 118;
    run.placed = 46;
    run.flips = 17;
    game.state.target = null;
    game.state.shotCamera = {
      position: [25, 13, 30],
      target: [-2, 10, 0],
      fov: 68,
    };
    game.state.dirty = true;
    return;
  }

  if (name === 'lost') {
    player.spawn(2, 6);
    run.time = 63;
    run.shards = 2;
    run.score = 742;
    player.body.gravity = 1;
    run.gravity = 1;
    game.lose('up');
  }
}
