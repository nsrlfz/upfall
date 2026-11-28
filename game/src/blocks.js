// UPFALL's block art, drawn pixel by pixel into a 16px tile atlas at boot. The palette is kept
// saturated enough to read at thumbnail size against the bright day sky. Nothing is loaded:
// the turf moss, marl strata, basalt flecks, grit sand, rime frost and glimmer crystal are all
// hand-placed here with a seeded speckle pass, so the game ships no image files at all.
import { createRandom } from './random.js';

const TILE = 16;
const COLS = 4;
const ROWS = 2;

const TILES = ['turfTop', 'turfSide', 'marl', 'basalt', 'grit', 'rime', 'shard', 'blank'];

/** Fill a tile with a base colour and a scatter of flecks, using a stable seed per tile. */
function speckle(ctx, ox, oy, base, flecks, seed) {
  const random = createRandom(seed);
  ctx.fillStyle = base;
  ctx.fillRect(ox, oy, TILE, TILE);
  for (const [color, count, size] of flecks) {
    ctx.fillStyle = color;
    for (let i = 0; i < count; i += 1) {
      const x = ox + Math.floor(random() * TILE);
      const y = oy + Math.floor(random() * TILE);
      const s = size === 1 || random() < 0.7 ? 1 : 2;
      ctx.fillRect(x, y, s, s);
    }
  }
}

function drawTurfTop(ctx, ox, oy) {
  speckle(ctx, ox, oy, '#3f9c6d', [['#5cc086', 28, 1], ['#2d7a52', 20, 1], ['#84dfa4', 9, 1]], 0x51a1);
  // A few tiny tufts: two dark pixels with a bright one above.
  const random = createRandom(0x7f3);
  ctx.fillStyle = '#2a624b';
  for (let i = 0; i < 6; i += 1) {
    const x = ox + 1 + Math.floor(random() * (TILE - 2));
    const y = oy + 1 + Math.floor(random() * (TILE - 3));
    ctx.fillRect(x, y, 1, 2);
    ctx.fillStyle = '#74c79a';
    ctx.fillRect(x, y - 1, 1, 1);
    ctx.fillStyle = '#2a624b';
  }
}

function drawTurfSide(ctx, ox, oy) {
  speckle(ctx, ox, oy, '#8a6446', [['#9c7454', 22, 1], ['#6d4d36', 16, 1], ['#a98566', 8, 1]], 0x33b7);
  // The mossy lip hangs jagged over the marl below it.
  const random = createRandom(0x9c1);
  for (let x = 0; x < TILE; x += 1) {
    const depth = 3 + (random() < 0.5 ? 0 : 1) + (random() < 0.25 ? 1 : 0);
    ctx.fillStyle = '#3f9c6d';
    ctx.fillRect(ox + x, oy, 1, depth);
    ctx.fillStyle = '#2d7a52';
    ctx.fillRect(ox + x, oy + depth - 1, 1, 1);
    if (random() < 0.45) {
      ctx.fillStyle = '#57a97f';
      ctx.fillRect(ox + x, oy, 1, 1);
    }
  }
}

function drawMarl(ctx, ox, oy) {
  speckle(ctx, ox, oy, '#a57a52', [['#bd9368', 24, 1], ['#7f5a3c', 20, 1], ['#cfa679', 11, 1]], 0x2f11);
  // Horizontal strata, one pixel tall, broken up now and then.
  ctx.fillStyle = 'rgba(78, 55, 38, 0.45)';
  ctx.fillRect(ox, oy + 5, TILE, 1);
  ctx.fillRect(ox + 3, oy + 11, TILE - 5, 1);
  ctx.fillStyle = 'rgba(190, 154, 116, 0.32)';
  ctx.fillRect(ox + 1, oy + 8, TILE - 3, 1);
}

function drawBasalt(ctx, ox, oy) {
  speckle(ctx, ox, oy, '#46516a', [['#5d6b88', 22, 1], ['#333c50', 20, 1], ['#73839e', 10, 1]], 0x6113);
  // Cold lime veins, rare: the stone remembers the shards inside it.
  const random = createRandom(0x4d2);
  ctx.fillStyle = 'rgba(94, 143, 134, 0.45)';
  for (let i = 0; i < 3; i += 1) {
    const x = ox + Math.floor(random() * TILE);
    const y = oy + Math.floor(random() * TILE);
    ctx.fillRect(x, y, 1, 2);
  }
}

function drawGrit(ctx, ox, oy) {
  speckle(ctx, ox, oy, '#d9c087', [['#f0dda8', 26, 1], ['#b39767', 20, 1], ['#faedc4', 11, 1]], 0x1a77);
  ctx.fillStyle = 'rgba(120, 96, 66, 0.35)';
  ctx.fillRect(ox + 2, oy + 3, 4, 1);
  ctx.fillRect(ox + 9, oy + 12, 5, 1);
}

function drawRime(ctx, ox, oy) {
  speckle(ctx, ox, oy, '#b9e6e4', [['#e2faf6', 26, 1], ['#8cc3ca', 16, 1], ['#f6fffd', 12, 1]], 0x5e21);
  // Frost cracks meeting like the underside of a frozen lake.
  ctx.strokeStyle = 'rgba(88, 138, 155, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ox + 2, oy + 13);
  ctx.lineTo(ox + 7, oy + 8);
  ctx.lineTo(ox + 6, oy + 2);
  ctx.moveTo(ox + 7, oy + 8);
  ctx.lineTo(ox + 13, oy + 5);
  ctx.stroke();
}

function drawShard(ctx, ox, oy) {
  speckle(ctx, ox, oy, '#0d3a3d', [['#14565a', 18, 1], ['#0a2b2f', 14, 1]], 0x77c1);
  ctx.fillStyle = '#5cffe0';
  ctx.beginPath();
  ctx.moveTo(ox + 8, oy + 2);
  ctx.lineTo(ox + 13, oy + 8);
  ctx.lineTo(ox + 8, oy + 14);
  ctx.lineTo(ox + 3, oy + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#dcfff7';
  ctx.fillRect(ox + 7, oy + 5, 2, 5);
  ctx.fillStyle = 'rgba(12, 60, 62, 0.55)';
  ctx.fillRect(ox + 8, oy + 9, 1, 4);
}

/** Draw the atlas and return its canvas plus the UV rectangle of every tile. */
export function makeAtlasCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = TILE * COLS;
  canvas.height = TILE * ROWS;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const painters = {
    turfTop: drawTurfTop,
    turfSide: drawTurfSide,
    marl: drawMarl,
    basalt: drawBasalt,
    grit: drawGrit,
    rime: drawRime,
    shard: drawShard,
    blank: (c, x, y) => speckle(c, x, y, '#000000', [], 1),
  };
  const rects = {};
  TILES.forEach((name, index) => {
    const col = index % COLS;
    const row = Math.floor(index / COLS);
    painters[name](ctx, col * TILE, row * TILE);
    rects[name] = {
      u0: col / COLS,
      u1: (col + 1) / COLS,
      v0: 1 - (row + 1) / ROWS,
      v1: 1 - row / ROWS,
    };
  });
  return { canvas, rects };
}
