// Boot, input and the one loop: WASD walks relative to the camera, the mouse swings the camera,
// left click mines, right click builds, G flips gravity. ?seed=N fixes a world; ?shot=... stages a
// frame and paints it twice before setting window.__shotReady for a screenshot.
import { PLAYER, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createGame, MODE } from './game.js';
import { createHud, formatTime } from './hud.js';
import { stageShot } from './shots.js';
import { createView } from './view.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('stage');
const game = createGame(seed);
const view = createView(canvas, game.world);
const hud = createHud();
const audio = createAudio();
hud.setSeed(seed);

const input = {
  keys: new Set(),
  left: false,
  right: false,
  jump: false,
  slot: -1,
  yaw: 0.72,
  pitch: 0.3,
  dragging: false,
  lastX: 0,
  lastY: 0,
};
window.__upfall = { game, view, hud, input };

function wishDirection() {
  const forward = Number(input.keys.has('KeyW') || input.keys.has('ArrowUp')) - Number(input.keys.has('KeyS') || input.keys.has('ArrowDown'));
  const strafe = Number(input.keys.has('KeyD') || input.keys.has('ArrowRight')) - Number(input.keys.has('KeyA') || input.keys.has('ArrowLeft'));
  const f = { x: -Math.sin(input.yaw), z: -Math.cos(input.yaw) };
  const r = { x: Math.cos(input.yaw), z: -Math.sin(input.yaw) };
  let x = f.x * forward + r.x * strafe;
  let z = f.z * forward + r.z * strafe;
  const length = Math.hypot(x, z);
  if (length > 0) {
    x /= length;
    z /= length;
  }
  return { x, z };
}

function bindInput() {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const code = event.code;
    input.keys.add(code);
    if (code === 'Space') {
      input.jump = true;
      event.preventDefault();
    }
    if (code === 'KeyG') {
      if (game.flip()) {
        view.flipCamera();
        input.pitch = -input.pitch;
      }
    }
    if (code === 'KeyM') {
      const muted = audio.toggleMute();
      hud.toast(muted ? 'sound off' : 'sound on');
    }
    if (code === 'KeyP' || code === 'Escape') togglePause();
    if (/^Digit[1-4]$/.test(code)) input.slot = Number(code.slice(5)) - 1;
    if (code === 'KeyR') {
      if (game.run.mode === MODE.won || game.run.mode === MODE.lost) restartRun();
    }
    if (code === 'Enter' || code === 'Space') {
      if (game.run.mode === MODE.title) startRun();
      else if (game.run.mode === MODE.won || game.run.mode === MODE.lost) restartRun();
      else if (game.run.mode === MODE.paused) togglePause();
    }
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
    if (event.code === 'Space') input.jump = false;
  });
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointerdown', (event) => {
    if (game.run.mode !== MODE.play) return;
    event.preventDefault();
    if (document.pointerLockElement !== canvas) {
      canvas.requestPointerLock?.();
      input.dragging = true;
      input.lastX = event.clientX;
      input.lastY = event.clientY;
      return;
    }
    if (event.button === 0) input.left = true;
    if (event.button === 2) input.right = true;
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) input.left = false;
    if (event.button === 2) input.right = false;
    input.dragging = false;
  });
  window.addEventListener('pointermove', (event) => {
    if (document.pointerLockElement === canvas) {
      input.yaw -= event.movementX * 0.0026;
      input.pitch = Math.max(-1.25, Math.min(1.3, input.pitch - event.movementY * 0.0022));
    } else if (input.dragging) {
      input.yaw -= (event.clientX - input.lastX) * 0.005;
      input.pitch = Math.max(-1.25, Math.min(1.3, input.pitch + (event.clientY - input.lastY) * 0.004));
      input.lastX = event.clientX;
      input.lastY = event.clientY;
    }
  });
  canvas.addEventListener(
    'wheel',
    (event) => {
      if (game.run.mode !== MODE.play) return;
      event.preventDefault();
      view.zoom(Math.sign(event.deltaY) * 0.55);
    },
    { passive: false },
  );
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE.play) {
      game.setMode(MODE.paused);
      hud.showScreen('pause');
      audio.stopPad();
    }
  });
}

let shownMode = '';

function applyMode() {
  const mode = game.run.mode;
  if (mode === shownMode) return;
  shownMode = mode;
  if (mode === MODE.play) {
    hud.showScreen('play');
    audio.startPad();
  } else if (mode === MODE.paused) {
    hud.showScreen('pause');
    audio.stopPad();
  } else if (mode === MODE.won) {
    hud.update(game);
    hud.showWin(
      `${runSummary()} · ${game.run.mined} blocks mined · ${game.run.placed} placed · ${game.run.flips} flip${game.run.flips === 1 ? '' : 's'}`,
    );
    audio.stopPad();
    audio.win();
    if (document.pointerLockElement) document.exitPointerLock?.();
  } else if (mode === MODE.lost) {
    hud.update(game);
    const up = game.state.endedBy === 'up';
    hud.showLost(
      up ? 'Lost to the high dark' : 'Swallowed by the low dark',
      runSummary(),
      up
        ? 'The Underisle has edges. Look up before you flip, and keep a few blocks for a bridge.'
        : 'The Lowland has edges too. Mind your footing when you dig at the rim.',
    );
    audio.stopPad();
    audio.lose();
    if (document.pointerLockElement) document.exitPointerLock?.();
  } else {
    hud.showScreen('title');
  }
}

function runSummary() {
  const { run } = game;
  return `${run.shards}/8 shards · ${formatTime(run.time)} · ${run.score.toLocaleString('en-US')} score`;
}

function startRun() {
  audio.unlock();
  game.begin();
  input.yaw = 0.72;
  input.pitch = 0.3;
  view.setOrbit(input.yaw, input.pitch);
  shownMode = '';
  applyMode();
  canvas.requestPointerLock?.();
}

function restartRun() {
  audio.unlock();
  game.restart();
  hud.setSeed(game.state.seed);
  input.yaw = 0.72;
  input.pitch = 0.3;
  view.setOrbit(input.yaw, input.pitch);
  shownMode = '';
  applyMode();
}

function togglePause() {
  if (game.run.mode === MODE.play) {
    game.setMode(MODE.paused);
    hud.showScreen('pause');
    audio.stopPad();
    if (document.pointerLockElement) document.exitPointerLock?.();
  } else if (game.run.mode === MODE.paused) {
    game.setMode(MODE.play);
    hud.showScreen('play');
    audio.startPad();
  }
}

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'mine') audio.mine(event.detail);
    else if (event.type === 'place') audio.place();
    else if (event.type === 'pickup') audio.pickup();
    else if (event.type === 'shard') audio.shard();
    else if (event.type === 'flip') audio.flip();
    else if (event.type === 'land') audio.land(event.detail);
    else if (event.type === 'deny') audio.deny();
  }
}

function runGame() {
  bindInput();
  hud.bind({ start: startRun, resume: togglePause, again: restartRun, retry: restartRun });
  applyMode();
  view.setOrbit(input.yaw, input.pitch);
  view.updateCamera(game.player, 1, true);
  view.updateTitleCamera(0.001);

  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;

    if (game.run.mode === MODE.play) {
      accumulator = Math.min(accumulator + dt, 0.25);
      while (accumulator >= STEP) {
        const target = view.pick(game.player, PLAYER.reach);
        game.step(STEP, {
          wish: wishDirection(),
          jump: input.jump,
          target,
          mine: input.left,
          place: input.right,
          slot: input.slot,
        });
        input.jump = false;
        input.slot = -1;
        accumulator -= STEP;
      }
      view.updateCamera(game.player, dt, game.player.body.grounded);
    } else if (game.run.mode === MODE.title) {
      view.updateTitleCamera(dt);
    }

    const events = game.takeEvents();
    handleEvents(events);
    applyMode();
    view.sync(game, dt);
    view.render();
    hud.update(game);
  }
  requestAnimationFrame(frame);
}

function runShot(name) {
  stageShot(game, name);
  hud.setSeed(game.state.seed);
  hud.update(game);
  // The framing variants (?shot=win-a, ?shot=win-b) end a run just like ?shot=win, so they get
  // the same card and the same written result instead of the play HUD.
  if (name.startsWith('win')) hud.showWin(`${runSummary()} · 118 blocks mined · 46 placed · 17 flips`);
  else if (name === 'lost') hud.showLost('Lost to the high dark', runSummary());
  else if (name.startsWith('title')) hud.showScreen('title');
  else hud.showScreen('play');

  if (name === 'title') {
    view.updateTitleCamera(12);
  } else if (game.state.shotCamera) {
    // A staged frame that knows its own framing wins over the canned orbit angles.
    const shotCamera = game.state.shotCamera;
    view.setShotCamera(shotCamera.position, shotCamera.target, shotCamera.fov);
  } else {
    if (name === 'up') view.setOrbit(0.55, -0.42);
    else if (name === 'play') view.setOrbit(0.9, 0.34);
    else if (name === 'cave') view.setOrbit(0.85, 0.1);
    view.updateCamera(game.player, 1, true);
  }
  game.state.dirty = true;

  let painted = 0;
  function paint() {
    // A long first step settles the delver's flip rotation and any staged motion before capture.
    view.sync(game, painted === 0 ? 0.25 : 0.016);
    view.render();
    hud.update(game);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

if (shot) runShot(shot);
else runGame();
