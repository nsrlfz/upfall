// The rules of a run: two islands, eight glimmer shards, a belt of blocks, gravity with a switch.
// Mining pops a block that falls the way gravity points; placing spends the belt; falling past
// either void line ends the run. The view and the HUD only read what this module owns.
import {
  BEST_KEY,
  BLOCKS,
  FLIP_COOLDOWN,
  HOTBAR,
  MINE_SCORE,
  PLACE_SCORE,
  PLAYER,
  SHARD_SCORE,
  SHARD_TOTAL,
  VOID_HIGH,
  VOID_LOW,
} from './config.js';
import { createPlayer } from './player.js';
import { createWorld } from './world.js';

export const MODE = { title: 'title', play: 'play', paused: 'paused', won: 'won', lost: 'lost' };

const START_STOCK = { turf: 20, marl: 10, basalt: 5, grit: 4 };
const DROP_GRAVITY = 21;
const MINE_DELAY = 0.19;
const PLACE_DELAY = 0.15;

function hexToRgb(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return { r: ((value >> 16) & 255) / 255, g: ((value >> 8) & 255) / 255, b: (value & 255) / 255 };
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

export function createGame(seed) {
  const world = createWorld(seed);
  const player = createPlayer(world);
  const drops = [];
  const particles = [];
  const events = [];

  const run = {
    mode: MODE.title,
    time: 0,
    shards: 0,
    score: 0,
    mined: 0,
    placed: 0,
    gravity: -1,
    slot: 0,
    inventory: { ...START_STOCK },
    message: '',
    flips: 0,
  };

  const state = {
    seed,
    drops,
    particles,
    events,
    target: null,
    dirty: true,
    bestTime: readBest(),
    endedBy: '',
    nextDropId: 1,
    mineTimer: 0,
    placeTimer: 0,
    started: false,
  };

  function freshRun() {
    run.time = 0;
    run.shards = 0;
    run.score = 0;
    run.mined = 0;
    run.placed = 0;
    run.slot = 0;
    run.inventory = { ...START_STOCK };
    run.message = '';
    run.flips = 0;
    drops.length = 0;
    particles.length = 0;
    state.mineTimer = 0;
    state.placeTimer = 0;
    state.endedBy = '';
    run.gravity = player.body.gravity;
  }

  function begin(nextSeed) {
    if (nextSeed !== undefined) {
      state.seed = nextSeed;
      world.reseed(nextSeed);
    }
    player.spawn(0, 6);
    freshRun();
    run.mode = MODE.play;
    state.started = true;
    state.dirty = true;
    return state.seed;
  }

  function restart() {
    const next = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
    return begin(next);
  }

  function event(type, detail) {
    events.push({ type, detail });
  }

  function takeEvents() {
    if (events.length === 0) return events;
    const taken = events.slice();
    events.length = 0;
    return taken;
  }

  function swayDust(x, y, z, color, count, force) {
    for (let i = 0; i < count && particles.length < 300; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const lift = Math.random() * force;
      particles.push({
        x: x + (Math.random() - 0.5) * 0.6,
        y: y + (Math.random() - 0.5) * 0.6,
        z: z + (Math.random() - 0.5) * 0.6,
        vx: Math.cos(angle) * lift,
        vy: (Math.random() - 0.2) * force * 0.8,
        vz: Math.sin(angle) * lift,
        life: 0.5 + Math.random() * 0.6,
        color,
        drag: 0.9,
      });
    }
  }

  function spawnDrop(x, y, z, block) {
    const drop = {
      id: state.nextDropId,
      x,
      y,
      z,
      vx: (Math.random() - 0.5) * 2.4,
      vy: (Math.random() - 0.5) * 2 + (run.gravity > 0 ? -1.6 : 1.6),
      vz: (Math.random() - 0.5) * 2.4,
      block,
      spin: Math.random() * 6,
      rest: false,
      age: 0,
    };
    state.nextDropId += 1;
    drops.push(drop);
    return drop;
  }

  function shardCounts() {
    let up = 0;
    let low = 0;
    for (const shard of world.shardList()) {
      if (shard.side === 'up') up += 1;
      else low += 1;
    }
    return { up, low };
  }

  function mine(hit) {
    if (!hit) return false;
    const name = world.dig(hit.x, hit.y, hit.z);
    if (!name) return false;
    run.mined += 1;
    run.score += MINE_SCORE;
    const swatch = BLOCKS[name].swatch;
    swayDust(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, hexToRgb(swatch), 14, 3.4);
    state.dirty = true;
    if (name === 'shard') {
      run.shards += 1;
      run.score += SHARD_SCORE;
      swayDust(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, { r: 0.55, g: 1, b: 0.9 }, 34, 5.5);
      event('shard', run.shards);
      if (run.shards >= SHARD_TOTAL) finish();
      else run.message = `${run.shards} of ${SHARD_TOTAL} shards`;
      return true;
    }
    spawnDrop(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, name);
    event('mine', name);
    return true;
  }

  function place(hit) {
    if (!hit) return false;
    const x = hit.x + hit.normal.x;
    const y = hit.y + hit.normal.y;
    const z = hit.z + hit.normal.z;
    const name = HOTBAR[run.slot];
    if ((run.inventory[name] ?? 0) <= 0) {
      event('deny');
      return false;
    }
    if (player.overlapsBlock(x, y, z) || !world.place(x, y, z, name)) {
      event('deny');
      return false;
    }
    run.inventory[name] -= 1;
    run.placed += 1;
    run.score += PLACE_SCORE;
    state.dirty = true;
    event('place', name);
    return true;
  }

  function flip() {
    if (run.mode !== MODE.play) return false;
    if (run.time - (state.lastFlip ?? -99) < FLIP_COOLDOWN) return false;
    state.lastFlip = run.time;
    player.flip();
    run.gravity = player.body.gravity;
    run.flips += 1;
    event('flip', run.gravity);
    return true;
  }

  function finish() {
    const bonus = Math.max(0, 1400 - Math.floor(run.time) * 8);
    run.score += bonus;
    run.mode = MODE.won;
    if (state.bestTime === 0 || run.time < state.bestTime) {
      state.bestTime = Math.floor(run.time);
      try {
        window.localStorage.setItem(BEST_KEY, String(state.bestTime));
      } catch {
        // storage off: the best time lasts this visit only.
      }
    }
    event('win');
  }

  function lose(reason) {
    run.mode = MODE.lost;
    state.endedBy = reason;
    event('lose', reason);
  }

  function updateDrops(dt) {
    const gravity = player.body.gravity;
    const center = player.center();
    for (let i = drops.length - 1; i >= 0; i -= 1) {
      const drop = drops[i];
      drop.age += dt;
      drop.spin += dt * 1.8;
      const dx = center.x - drop.x;
      const dy = center.y - drop.y;
      const dz = center.z - drop.z;
      const distance = Math.hypot(dx, dy, dz);
      if (distance < 3.1) {
        const pull = 26 / Math.max(0.6, distance);
        drop.vx += (dx / distance) * pull * dt;
        drop.vy += (dy / distance) * pull * dt;
        drop.vz += (dz / distance) * pull * dt;
        drop.rest = false;
      }
      if (!drop.rest) {
        drop.vy += gravity * DROP_GRAVITY * dt;
        const damping = Math.pow(0.12, dt);
        drop.vx *= damping;
        drop.vz *= damping;
        const nx = drop.x + drop.vx * dt;
        const ny = drop.y + drop.vy * dt;
        const nz = drop.z + drop.vz * dt;
        const blocked = world.solid(Math.floor(nx), Math.floor(ny), Math.floor(nz));
        if (blocked) {
          const cellY = Math.floor(ny);
          drop.y = gravity > 0 ? cellY - 0.18 : cellY + 1.18;
          drop.vx = 0;
          drop.vy = 0;
          drop.vz = 0;
          drop.rest = true;
        } else {
          drop.x = nx;
          drop.y = ny;
          drop.z = nz;
        }
      }
      if (distance < 1.5) {
        if (drop.block in run.inventory) run.inventory[drop.block] += 1;
        else run.inventory.turf += 1;
        run.score += 1;
        event('pickup', drop.block);
        drops.splice(i, 1);
        continue;
      }
      if (drop.y < VOID_LOW - 2 || drop.y > VOID_HIGH + 4 || drop.age > 150) drops.splice(i, 1);
    }
  }

  function updateParticles(dt) {
    const gravity = player.body.gravity;
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += gravity * 9 * dt;
      const damping = Math.pow(p.drag ?? 0.9, dt * 60);
      p.vx *= damping;
      p.vy *= damping;
      p.vz *= damping;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }
  }

  function step(dt, controls) {
    if (run.mode !== MODE.play) {
      state.target = controls.target ?? null;
      return;
    }
    run.time += dt;
    if (controls.slot >= 0) run.slot = controls.slot;
    state.target = controls.target ?? null;

    if (world.settle(dt, player.body.gravity < 0)) state.dirty = true;

    const impact = player.update(dt, controls.wish ?? { x: 0, z: 0 }, Boolean(controls.jump));
    run.gravity = player.body.gravity;

    if (impact > 7) {
      const center = player.center();
      swayDust(center.x, center.y, center.z, { r: 0.6, g: 0.66, b: 0.7 }, Math.min(22, Math.floor(impact)), Math.min(4, impact / 5));
      event('land', impact);
      if (impact > 21) event('thud', impact);
    }

    updateDrops(dt);
    updateParticles(dt);

    state.mineTimer = Math.max(0, state.mineTimer - dt);
    state.placeTimer = Math.max(0, state.placeTimer - dt);
    if (controls.mine && state.mineTimer === 0) {
      if (mine(state.target)) state.mineTimer = MINE_DELAY;
      else state.mineTimer = 0.08;
    }
    if (controls.place && state.placeTimer === 0) {
      place(state.target);
      state.placeTimer = PLACE_DELAY;
    }

    const body = player.body;
    if (body.y < VOID_LOW) lose('down');
    else if (body.y + PLAYER.height > VOID_HIGH) lose('up');
  }

  return {
    world,
    player,
    run,
    state,
    drops,
    particles,
    begin,
    restart,
    step,
    mine,
    place,
    flip,
    takeEvents,
    shardCounts,
    spawnDrop,
    swayDust,
    lose,
    finish,
    setMode: (mode) => {
      run.mode = mode;
    },
  };
}
