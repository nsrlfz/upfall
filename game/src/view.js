// The three.js side of UPFALL: a merged mesh for both islands, a dusk sky with stars, the delver
// model with its gravity ring, glimmer shards with halos, block drops, dust, and a third-person
// camera that swings under the ceiling when gravity does.
import * as THREE from '../vendor/three.module.min.js';
import { BLOCKS, PLAYER } from './config.js';
import { makeAtlasCanvas } from './blocks.js';
import { hash3 } from './random.js';
import { raycastVoxels } from './raycast.js';

const FACE_SHADE = { top: 1.0, bottom: 0.78, px: 0.9, nx: 0.78, pz: 0.85, nz: 0.74 };

/** The six faces of a block cell, each as four corners wound counter-clockwise from outside. */
const FACES = [
  { key: 'px', dir: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], tile: 'side' },
  { key: 'nx', dir: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], tile: 'side' },
  { key: 'top', dir: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], tile: 'top' },
  { key: 'bottom', dir: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], tile: 'bottom' },
  { key: 'pz', dir: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], tile: 'side' },
  { key: 'nz', dir: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], tile: 'side' },
];

function radialTexture(stops) {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  stops.forEach(([at, color]) => gradient.addColorStop(at, color));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 96, 96);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildSky(scene) {
  const geo = new THREE.SphereGeometry(280, 32, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color('#101c34') },
      mid: { value: new THREE.Color('#263d5c') },
      horizon: { value: new THREE.Color('#766c85') },
      low: { value: new THREE.Color('#151b2a') },
    },
    vertexShader: `varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec3 vPos;
      uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 low;
      void main() {
        float h = normalize(vPos).y;
        vec3 col;
        if (h > 0.16) col = mix(mid, top, smoothstep(0.16, 0.95, h));
        else if (h > -0.06) col = mix(horizon, mid, smoothstep(-0.06, 0.16, h));
        else col = mix(low, horizon, smoothstep(-0.9, -0.06, h));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(geo, mat);
  scene.add(sky);

  const count = 520;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.min(1, Math.max(-1, Math.random() * 1.32 - 0.32)));
    const radius = 190 + Math.random() * 60;
    positions[i * 3] = Math.cos(theta) * Math.sin(phi) * radius;
    positions[i * 3 + 1] = Math.cos(phi) * radius;
    positions[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * radius;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  scene.add(
    new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xbfe6dc, size: 1.35, sizeAttenuation: false, transparent: true, opacity: 0.72, depthWrite: false }),
    ),
  );

  // A cold moon and its soft halo, hung where the Lowland can see it.
  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(9, 40),
    new THREE.MeshBasicMaterial({ color: 0xe9f5e6, transparent: true, opacity: 0.9 }),
  );
  moon.position.set(-120, 92, -210);
  moon.lookAt(0, 20, 0);
  scene.add(moon);
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: radialTexture([[0, 'rgba(210,240,230,0.55)'], [0.35, 'rgba(150,210,205,0.18)'], [1, 'rgba(80,140,150,0)']]), blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  halo.position.copy(moon.position);
  halo.scale.setScalar(64);
  scene.add(halo);

  // Far-off broken isles: silhouettes only, to give the void some depth.
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x232c3d });
  const rocks = new THREE.Group();
  const spots = [
    [-64, -14, -40, 7, 3],
    [58, 30, -60, 9, 4],
    [-42, 46, 38, 5, 2],
    [72, -22, 30, 6, 3],
  ];
  for (const [x, y, z, w, h] of spots) {
    for (let i = 0; i < 7; i += 1) {
      const size = w * (0.18 + Math.random() * 0.3);
      const box = new THREE.Mesh(new THREE.BoxGeometry(size, h * (0.4 + Math.random()), size), rockMat);
      box.position.set(x + (Math.random() - 0.5) * w, y + (Math.random() - 0.5) * h, z + (Math.random() - 0.5) * w);
      box.rotation.set(Math.random(), Math.random(), Math.random());
      rocks.add(box);
    }
  }
  scene.add(rocks);
}

export function createView(canvas, world) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.38;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1a2740, 0.0062);
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 500);

  buildSky(scene);

  scene.add(new THREE.HemisphereLight(0xc4ebff, 0x66748c, 2.15));
  const sun = new THREE.DirectionalLight(0xffd9a8, 1.85);
  sun.position.set(-34, 46, 26);
  scene.add(sun);
  // The Underisle is only ever seen from underneath, so the sky itself is a second, cooler sun.
  const underLight = new THREE.DirectionalLight(0xa8f0e8, 1.85);
  underLight.position.set(18, -34, 12);
  scene.add(underLight);
  const fill = new THREE.DirectionalLight(0x8fc4e6, 0.8);
  fill.position.set(30, -20, -28);
  scene.add(fill);
  scene.add(new THREE.AmbientLight(0x5a7090, 1.5));

  const { canvas: atlasCanvas, rects } = makeAtlasCanvas();
  const atlas = new THREE.CanvasTexture(atlasCanvas);
  atlas.magFilter = THREE.NearestFilter;
  atlas.minFilter = THREE.NearestFilter;
  atlas.generateMipmaps = false;
  atlas.colorSpace = THREE.SRGBColorSpace;

  const blockMaterial = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true });
  const dropMaterials = {};
  for (const name of Object.keys(BLOCKS)) {
    if (name === 'air' || name === 'shard') continue;
    dropMaterials[name] = new THREE.MeshLambertMaterial({ map: atlas, color: 0xffffff });
  }

  const glowTexture = radialTexture([[0, 'rgba(255,255,255,0.95)'], [0.22, 'rgba(150,255,230,0.6)'], [0.6, 'rgba(70,200,190,0.16)'], [1, 'rgba(0,0,0,0)']]);
  const dotTexture = radialTexture([[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]);

  const shardGroup = new THREE.Group();
  scene.add(shardGroup);

  // The crystal cave under the Lowland gets its own warm light and glowing teeth.
  const caveGroup = new THREE.Group();
  scene.add(caveGroup);
  const caveCrystalMaterial = new THREE.MeshStandardMaterial({
    color: 0xffd8a2,
    emissive: 0xffa347,
    emissiveIntensity: 2.1,
    roughness: 0.25,
    metalness: 0.1,
  });
  const caveGlowMaterial = new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xffb066,
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const caveLight = new THREE.PointLight(0xffb872, 210, 40, 2);
  scene.add(caveLight);
  const shardMaterial = new THREE.MeshStandardMaterial({
    color: 0x8dffe6,
    emissive: 0x37e5c6,
    emissiveIntensity: 2.1,
    roughness: 0.22,
    metalness: 0.15,
    transparent: true,
    opacity: 0.96,
  });
  const shardGeometry = new THREE.OctahedronGeometry(0.52, 0);
  shardGeometry.scale(1, 1.45, 1);
  const shardHaloMaterial = new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0x8dffe6,
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });

  const islandMesh = { mesh: null };

  function rebuildIslands() {
    if (islandMesh.mesh) {
      scene.remove(islandMesh.mesh);
      islandMesh.mesh.geometry.dispose();
    }
    const positions = [];
    const normals = [];
    const uvs = [];
    const colors = [];

    const minX = -26;
    const maxX = 26;
    const minZ = -26;
    const maxZ = 26;
    const minY = -14;
    const maxY = 32;

    for (let x = minX; x <= maxX; x += 1) {
      for (let z = minZ; z <= maxZ; z += 1) {
        for (let y = minY; y <= maxY; y += 1) {
          const name = world.get(x, y, z);
          if (name === 'air' || name === 'shard') continue;
          const def = BLOCKS[name];
          if (!def || !def.solid) continue;
          const tint = 0.94 + hash3(x, y, z) * 0.1;
          for (const face of FACES) {
            const nx = x + face.dir[0];
            const ny = y + face.dir[1];
            const nz = z + face.dir[2];
            if (world.solid(nx, ny, nz)) continue;
            const rect = rects[def.tile[face.tile]];
            const shade = FACE_SHADE[face.key] * tint;
            for (const i of [0, 1, 2, 0, 2, 3]) {
              const corner = face.corners[i];
              positions.push(x + corner[0], y + corner[1], z + corner[2]);
              normals.push(face.dir[0], face.dir[1], face.dir[2]);
              uvs.push(i === 0 || i === 3 ? rect.u0 : rect.u1, i < 2 ? rect.v0 : rect.v1);
              colors.push(shade, shade, shade);
            }
          }
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, blockMaterial);
    mesh.frustumCulled = true;
    scene.add(mesh);
    islandMesh.mesh = mesh;
  }

  function rebuildShards() {
    for (const child of shardGroup.children.slice()) shardGroup.remove(child);
    for (const shard of world.shardList()) {
      const group = new THREE.Group();
      const crystal = new THREE.Mesh(shardGeometry, shardMaterial);
      group.add(crystal);
      const halo = new THREE.Sprite(shardHaloMaterial);
      halo.scale.setScalar(3.4);
      group.add(halo);
      group.userData.halo = halo;
      group.userData.crystal = crystal;
      group.position.set(shard.x + 0.5, shard.y + 0.5, shard.z + 0.5);
      shardGroup.add(group);
    }

    for (const child of caveGroup.children.slice()) caveGroup.remove(child);
    const cave = world.state.cave;
    for (const crystal of cave.crystals) {
      const mesh = new THREE.Mesh(shardGeometry, caveCrystalMaterial);
      mesh.scale.setScalar(crystal.size * 1.7);
      mesh.position.set(crystal.x, crystal.y, crystal.z);
      mesh.rotation.set(0.2, crystal.x * 0.7, 0.15);
      caveGroup.add(mesh);
      const glow = new THREE.Sprite(caveGlowMaterial);
      glow.scale.setScalar(2 + crystal.size * 3);
      glow.position.copy(mesh.position);
      caveGroup.add(glow);
    }
    caveLight.position.set(cave.x, cave.y + 1.2, cave.z);
  }

  rebuildIslands();
  rebuildShards();

  // ---- the delver ----
  const delver = new THREE.Group();
  const rig = new THREE.Group();
  rig.position.y = PLAYER.height / 2;
  delver.add(rig);
  scene.add(delver);

  const skin = new THREE.MeshStandardMaterial({ color: 0xe4dccb, roughness: 0.85, metalness: 0.05 });
  const skinDark = new THREE.MeshStandardMaterial({ color: 0xb9af9c, roughness: 0.9 });
  const suit = new THREE.MeshStandardMaterial({ color: 0x3f5b68, roughness: 0.7, metalness: 0.15 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x6d8a8f, roughness: 0.6, metalness: 0.25 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x0b2730, emissive: 0x2f8f88, emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.4 });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0xffcf7a, emissive: 0xffa53d, emissiveIntensity: 1.6, roughness: 0.4 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.4), skin);
  torso.position.y = 0.02;
  rig.add(torso);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.44), suit);
  belt.position.y = -0.28;
  rig.add(belt);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.34), skin);
  head.position.y = 0.46;
  rig.add(head);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.15, 0.05), visorMat);
  visor.position.set(0, 0.48, 0.18);
  rig.add(visor);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.4, 0.16), packMat);
  pack.position.set(0, 0.02, -0.27);
  rig.add(pack);
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.05), coreMat);
  core.position.set(0, 0.04, 0.21);
  rig.add(core);

  const limbGeometry = new THREE.BoxGeometry(0.15, 0.34, 0.17);
  const legs = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.15, -0.32, 0);
    const leg = new THREE.Mesh(limbGeometry, suit);
    leg.position.y = -0.17;
    pivot.add(leg);
    rig.add(pivot);
    return pivot;
  });
  const armGeometry = new THREE.BoxGeometry(0.11, 0.32, 0.14);
  const arms = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.33, 0.16, 0);
    const arm = new THREE.Mesh(armGeometry, skinDark);
    arm.position.y = -0.16;
    pivot.add(arm);
    rig.add(pivot);
    return pivot;
  });

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.44, 0.018, 6, 36),
    new THREE.MeshBasicMaterial({ color: 0x7dffe2, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.84;
  rig.add(ring);
  const footGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: 0x78f6d6, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.4, depthWrite: false }));
  footGlow.scale.setScalar(1.7);
  footGlow.position.y = -0.9;
  rig.add(footGlow);

  // ---- aim highlight ----
  const highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)),
    new THREE.LineBasicMaterial({ color: 0xa8ffe8, transparent: true, opacity: 0.85 }),
  );
  highlight.visible = false;
  scene.add(highlight);
  const highlightFill = new THREE.Mesh(
    new THREE.BoxGeometry(1.002, 1.002, 1.002),
    new THREE.MeshBasicMaterial({ color: 0x78f6d6, transparent: true, opacity: 0.07, depthWrite: false }),
  );
  highlight.add(highlightFill);

  // ---- drops: little cubes that fall the way gravity points ----
  const dropGeometry = new THREE.BoxGeometry(0.3, 0.3, 0.3);
  const drops = new Map();

  function syncDrops(list) {
    const live = new Set();
    for (const drop of list) {
      live.add(drop.id);
      let mesh = drops.get(drop.id);
      if (!mesh) {
        mesh = new THREE.Mesh(dropGeometry, dropMaterials[drop.block] ?? blockMaterial);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: 0xffe6a3, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.25, depthWrite: false }));
        halo.scale.setScalar(0.9);
        mesh.add(halo);
        scene.add(mesh);
        drops.set(drop.id, mesh);
      }
      mesh.position.set(drop.x, drop.y, drop.z);
      mesh.rotation.set(drop.spin * 0.7, drop.spin, drop.spin * 0.3);
    }
    for (const [id, mesh] of drops) {
      if (live.has(id)) continue;
      scene.remove(mesh);
      drops.delete(id);
    }
  }

  // ---- dust and debris ----
  const MAX_PARTICLES = 320;
  const particleGeometry = new THREE.BufferGeometry();
  const particlePositions = new Float32Array(MAX_PARTICLES * 3);
  const particleColors = new Float32Array(MAX_PARTICLES * 3);
  particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  particleGeometry.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));
  const particleMaterial = new THREE.PointsMaterial({
    size: 0.19,
    map: dotTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const particleCloud = new THREE.Points(particleGeometry, particleMaterial);
  particleCloud.frustumCulled = false;
  scene.add(particleCloud);

  const moteCount = 260;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i += 1) {
    motePositions[i * 3] = (Math.random() - 0.5) * 56;
    motePositions[i * 3 + 1] = -8 + Math.random() * 36;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 56;
  }
  const moteGeometry = new THREE.BufferGeometry();
  moteGeometry.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const motes = new THREE.Points(
    moteGeometry,
    new THREE.PointsMaterial({ map: dotTexture, color: 0x9fe8d6, size: 0.12, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  scene.add(motes);

  function syncParticles(list) {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      const particle = list[i];
      if (!particle) {
        particlePositions[i * 3 + 1] = -999;
        continue;
      }
      particlePositions[i * 3] = particle.x;
      particlePositions[i * 3 + 1] = particle.y;
      particlePositions[i * 3 + 2] = particle.z;
      particleColors[i * 3] = particle.color.r;
      particleColors[i * 3 + 1] = particle.color.g;
      particleColors[i * 3 + 2] = particle.color.b;
    }
    particleGeometry.attributes.position.needsUpdate = true;
    particleGeometry.attributes.color.needsUpdate = true;
  }

  // ---- camera ----
  const orbit = { yaw: 0.7, pitch: 0.3, targetYaw: 0.7, targetPitch: 0.3, distance: 7.4 };
  const camTarget = new THREE.Vector3(0, 8, 0);
  const desired = new THREE.Vector3();
  const direction = new THREE.Vector3();
  let titleTime = 0;

  function setOrbit(yaw, pitch) {
    orbit.targetYaw = yaw;
    orbit.targetPitch = Math.max(-1.28, Math.min(1.32, pitch));
  }

  function flipCamera() {
    orbit.targetPitch = -orbit.targetPitch;
  }

  function updateCamera(player, dt, grounded) {
    const center = player.center();
    const follow = 1 - Math.pow(0.0015, dt);
    camTarget.x += (center.x - camTarget.x) * follow;
    camTarget.y += (center.y + 0.1 - camTarget.y) * follow;
    camTarget.z += (center.z - camTarget.z) * follow;

    orbit.yaw += (orbit.targetYaw - orbit.yaw) * Math.min(1, dt * 18);
    orbit.pitch += (orbit.targetPitch - orbit.pitch) * Math.min(1, dt * 9);

    const cosPitch = Math.cos(orbit.pitch);
    direction.set(Math.sin(orbit.yaw) * cosPitch, Math.sin(orbit.pitch), Math.cos(orbit.yaw) * cosPitch).normalize();
    let distance = orbit.distance;
    const hit = raycastVoxels(world, camTarget, direction, distance + 0.4);
    if (hit) distance = Math.max(1.1, hit.distance - 0.35);

    desired.copy(camTarget).addScaledVector(direction, distance);
    camera.position.lerp(desired, 1 - Math.pow(0.0001, dt));
    if (camera.position.distanceTo(camTarget) < 0.5) camera.position.copy(desired);
    camera.lookAt(camTarget);
    camera.fov = 62 + Math.max(0, Math.min(8, (orbit.distance - distance) * 7));
    camera.updateProjectionMatrix();
    return grounded;
  }

  function updateTitleCamera(dt) {
    titleTime += dt;
    const yaw = titleTime * 0.075 + 0.4;
    camTarget.lerp(new THREE.Vector3(0, 9, 0), 1 - Math.pow(0.02, dt));
    camera.position.set(Math.sin(yaw) * 44, 15 + Math.sin(titleTime * 0.2) * 2.5, Math.cos(yaw) * 44);
    camera.lookAt(camTarget);
    camera.fov = 58;
    camera.updateProjectionMatrix();
  }

  function pick(player, reach) {
    camera.getWorldDirection(direction);
    const camDistance = camera.position.distanceTo(player.center());
    const hit = raycastVoxels(world, camera.position, direction, camDistance + reach);
    if (!hit || hit.distance > camDistance + reach) return null;
    return hit;
  }

  let clock = 0;

  function sync(game, dt) {
    clock += dt;
    if (game.dirty) {
      rebuildIslands();
      rebuildShards();
      game.dirty = false;
    }
    const body = game.player.body;
    delver.position.set(body.x, body.y, body.z);
    const flip = body.gravity > 0 ? Math.PI : 0;
    const rigTurn = rig.rotation.z + (flip - rig.rotation.z) * Math.min(1, dt * 7);
    rig.rotation.z = rigTurn;
    rig.position.y = PLAYER.height / 2 + Math.sin(body.walk * 2) * 0.018 * Math.min(1, Math.hypot(body.vx, body.vz) / 3);
    const swing = Math.sin(body.walk * 2.2) * Math.min(1, Math.hypot(body.vx, body.vz) / 5) * 0.7;
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
    arms[0].rotation.x = -swing * 0.8;
    arms[1].rotation.x = swing * 0.8;
    if (Math.hypot(body.vx, body.vz) > 0.4) delver.rotation.y += (Math.atan2(body.vx, body.vz) - delver.rotation.y) * Math.min(1, dt * 9);
    syncDrops(game.drops);
    syncParticles(game.particles);
    ring.material.opacity = 0.35 + Math.sin(clock * 3) * 0.12;
    footGlow.material.opacity = (body.grounded ? 0.42 : 0.2) + Math.sin(clock * 2.4) * 0.06;
    motes.rotation.y = clock * 0.006;
    shardGroup.children.forEach((group, index) => {
      const pulse = 1 + Math.sin(clock * 2.2 + index) * 0.06;
      group.userData.crystal.scale.setScalar(pulse);
      group.userData.crystal.rotation.y = clock * 0.8 + index;
      group.userData.halo.material.opacity = 0.6 + Math.sin(clock * 2 + index * 1.7) * 0.22;
    });
    const target = game.target;
    if (target && game.run.mode === 'play') {
      highlight.visible = true;
      highlight.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);
      const shard = world.isShard(target.x, target.y, target.z);
      highlight.material.color.setHex(shard ? 0xffd27a : 0xa8ffe8);
      highlightFill.material.color.setHex(shard ? 0xffc46b : 0x78f6d6);
    } else {
      highlight.visible = false;
    }
  }

  function zoom(delta) {
    orbit.distance = Math.max(3.6, Math.min(11, orbit.distance + delta));
  }

  function render() {
    renderer.render(scene, camera);
  }

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }

  window.addEventListener('resize', resize);

  return { render, sync, pick, setOrbit, flipCamera, updateCamera, updateTitleCamera, resize, zoom, camera, orbit, scene };
}
