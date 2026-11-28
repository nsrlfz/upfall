// The delver's body: a small axis-aligned box with momentum, step assist, and gravity that can
// point either way. Feet are at `y` when right-side up; with gravity flipped the delver hangs
// from the ceiling and its head is at `y + height`. Jumping always pushes away from gravity.
import { PLAYER } from './config.js';

const EPS = 1e-5;

export function createPlayer(world) {
  const body = {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: false,
    gravity: -1,
    walk: 0,
    lastLand: 0,
  };

  function boxCollides(px, py, pz) {
    const half = PLAYER.width / 2;
    const x0 = Math.floor(px - half + EPS);
    const x1 = Math.floor(px + half - EPS);
    const z0 = Math.floor(pz - half + EPS);
    const z1 = Math.floor(pz + half - EPS);
    const y0 = Math.floor(py + EPS);
    const y1 = Math.floor(py + PLAYER.height - EPS);
    for (let y = y0; y <= y1; y += 1) {
      for (let z = z0; z <= z1; z += 1) {
        for (let x = x0; x <= x1; x += 1) {
          if (world.solid(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  function spawn(x, z) {
    const top = world.findSurface(x, z, 6);
    body.x = x + 0.5;
    body.z = z + 0.5;
    body.y = top + 1 + 0.001;
    body.vx = 0;
    body.vy = 0;
    body.vz = 0;
    body.gravity = -1;
    body.grounded = false;
    body.walk = 0;
    body.lastLand = 0;
  }

  /** Try to slide `dir` (an axis holding a unit vector) past one block-sized step. */
  function tryStep(dx, dz) {
    if (!body.grounded) return false;
    const lift = -body.gravity * PLAYER.stepUp;
    if (boxCollides(body.x + dx, body.y + lift, body.z)) return false;
    if (boxCollides(body.x + dx, body.y, body.z + dz)) return false;
    body.y += lift;
    return true;
  }

  /** Advance one frame. `wish` is a world-space direction, `jump` a fresh press. */
  function update(dt, wish, jump) {
    const accel = body.grounded ? 16 : 7;
    body.vx += (wish.x * PLAYER.speed - body.vx) * Math.min(1, accel * dt);
    body.vz += (wish.z * PLAYER.speed - body.vz) * Math.min(1, accel * dt);

    const stepX = body.vx * dt;
    const stepZ = body.vz * dt;
    if (!boxCollides(body.x + stepX, body.y, body.z)) body.x += stepX;
    else if (!tryStep(stepX, 0)) body.vx = 0;
    if (!boxCollides(body.x, body.y, body.z + stepZ)) body.z += stepZ;
    else if (!tryStep(0, stepZ)) body.vz = 0;

    if (jump && body.grounded) {
      body.vy = -body.gravity * PLAYER.jump;
      body.grounded = false;
      body.lastLand = 0;
    }

    body.vy += body.gravity * PLAYER.gravity * dt;
    body.vy = Math.max(-PLAYER.terminal, Math.min(PLAYER.terminal, body.vy));

    const wasGrounded = body.grounded;
    body.grounded = false;
    let impact = 0;
    const stepY = body.vy * dt;
    if (!boxCollides(body.x, body.y + stepY, body.z)) {
      body.y += stepY;
    } else {
      const falling = Math.sign(body.vy) === Math.sign(body.gravity);
      if (falling) impact = Math.abs(body.vy);
      // Walk the last few centimetres up to the surface instead of stopping a frame short.
      const stride = body.vy > 0 ? 0.02 : -0.02;
      let probe = body.y;
      for (let i = 0; i < 48; i += 1) {
        if (boxCollides(body.x, probe + stride, body.z)) break;
        probe += stride;
      }
      body.y = probe;
      body.vy = 0;
      if (falling) body.grounded = true;
    }

    if (!body.grounded && boxCollides(body.x, body.y + body.gravity * 0.045, body.z)) {
      body.grounded = true;
      body.vy = 0;
    }

    if (body.grounded && !wasGrounded) impact = Math.max(impact, body.lastLand);
    body.lastLand = body.grounded ? 0 : Math.max(body.lastLand, impact);

    const speed = Math.hypot(body.vx, body.vz);
    body.walk += dt * (2 + speed * 1.5);
    return impact;
  }

  function flip() {
    body.gravity = -body.gravity;
    body.grounded = false;
    body.vy *= 0.82;
    return body.gravity;
  }

  /** True when the cell overlaps the player's box, so blocks are never placed inside the delver. */
  function overlapsBlock(x, y, z) {
    const half = PLAYER.width / 2;
    return (
      x + 1 > body.x - half &&
      x < body.x + half &&
      y + 1 > body.y &&
      y < body.y + PLAYER.height &&
      z + 1 > body.z - half &&
      z < body.z + half
    );
  }

  function center() {
    return { x: body.x, y: body.y + PLAYER.height / 2, z: body.z };
  }

  return { body, spawn, update, flip, overlapsBlock, center, collides: boxCollides };
}
