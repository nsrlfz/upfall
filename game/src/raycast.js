// A voxel ray march (Amanatides & Woo): used for aiming the pick at blocks, for drops settling,
// and for keeping the third-person camera out of the islands. It reports the first solid cell,
// the face it was entered through, and how far away it is.

export function raycastVoxels(world, origin, direction, maxDistance) {
  const len = Math.hypot(direction.x, direction.y, direction.z) || 1;
  const dx = direction.x / len;
  const dy = direction.y / len;
  const dz = direction.z / len;

  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const stepX = dx > 0 ? 1 : -1;
  const stepY = dy > 0 ? 1 : -1;
  const stepZ = dz > 0 ? 1 : -1;

  const invX = dx === 0 ? Infinity : Math.abs(1 / dx);
  const invY = dy === 0 ? Infinity : Math.abs(1 / dy);
  const invZ = dz === 0 ? Infinity : Math.abs(1 / dz);

  let tMaxX = dx === 0 ? Infinity : (dx > 0 ? x + 1 - origin.x : origin.x - x) * invX;
  let tMaxY = dy === 0 ? Infinity : (dy > 0 ? y + 1 - origin.y : origin.y - y) * invY;
  let tMaxZ = dz === 0 ? Infinity : (dz > 0 ? z + 1 - origin.z : origin.z - z) * invZ;

  let distance = 0;
  let axis = 0;
  for (let guard = 0; guard < 256; guard += 1) {
    if (world.solid(x, y, z)) {
      const normal = { x: 0, y: 0, z: 0 };
      if (axis === 0) normal.x = -stepX;
      else if (axis === 1) normal.y = -stepY;
      else normal.z = -stepZ;
      return { x, y, z, distance, normal, block: world.get(x, y, z) };
    }
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX;
      distance = tMaxX;
      tMaxX += invX;
      axis = 0;
    } else if (tMaxY < tMaxZ) {
      y += stepY;
      distance = tMaxY;
      tMaxY += invY;
      axis = 1;
    } else {
      z += stepZ;
      distance = tMaxZ;
      tMaxZ += invZ;
      axis = 2;
    }
    if (distance > maxDistance) return null;
  }
  return null;
}
