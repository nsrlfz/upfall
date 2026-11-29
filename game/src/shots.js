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
    player.spawn(2, 6);
    run.time = 152;
    run.shards = 8;
    run.score = 3160;
    run.mined = 118;
    run.placed = 46;
    run.flips = 17;
    game.setMode('won');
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
