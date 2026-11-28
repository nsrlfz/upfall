// The DOM layer over the 3D scene: shard pips and score, the gravity badge, the clock and block
// belt, a toast line, and the four full screens (title, pause, won, lost). It only touches the
// page when a value actually changes, which keeps a 60fps loop cheap.
import { BLOCKS, HOTBAR, SHARD_TOTAL } from './config.js';

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createHud() {
  const $ = (id) => document.getElementById(id);
  const el = {
    hud: $('hud'),
    shardCount: $('shard-count'),
    pips: $('shard-pips'),
    score: $('score'),
    time: $('time'),
    best: $('best'),
    gravity: $('gravity-panel'),
    gravArrow: $('grav-arrow'),
    gravDir: $('grav-dir'),
    hotbar: $('hotbar'),
    toast: $('toast'),
    objective: $('objective-text'),
    seed: $('seed-line'),
    wonStats: $('won-stats'),
    lostStats: $('lost-stats'),
    lostTitle: $('lost-title'),
    lostTip: $('lost-tip'),
    crosshair: $('crosshair'),
  };
  const screens = {
    title: $('screen-title'),
    pause: $('screen-pause'),
    won: $('screen-won'),
    lost: $('screen-lost'),
  };

  const pips = [];
  for (let i = 0; i < SHARD_TOTAL; i += 1) {
    const pip = document.createElement('span');
    pip.className = 'pip';
    el.pips.appendChild(pip);
    pips.push(pip);
  }

  const slots = HOTBAR.map((name, index) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.style.background = BLOCKS[name].swatch;
    const count = document.createElement('span');
    count.className = 'count';
    const key = document.createElement('span');
    key.className = 'key';
    key.textContent = String(index + 1);
    slot.append(swatch, count, key);
    el.hotbar.appendChild(slot);
    return { slot, count };
  });

  const cache = new Map();
  let toastTimer = 0;
  let current = 'title';

  function set(key, value, apply) {
    if (cache.get(key) === value) return;
    cache.set(key, value);
    apply(value);
  }

  function showScreen(name) {
    current = name;
    for (const [key, node] of Object.entries(screens)) node.classList.toggle('active', key === name);
    el.hud.classList.toggle('on', name === 'play' || name === 'pause');
  }

  function toast(text, ms = 1900) {
    el.toast.textContent = text;
    el.toast.classList.add('on');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.toast.classList.remove('on'), ms);
  }

  function update(game) {
    const { run, world } = game;
    set('shards', run.shards, (v) => {
      el.shardCount.innerHTML = `${v}<span class="dim">/${SHARD_TOTAL}</span>`;
      pips.forEach((pip, index) => pip.classList.toggle('on', index < v));
    });
    set('score', run.score, (v) => {
      el.score.textContent = v.toLocaleString('en-US');
    });
    set('time', formatTime(run.time), (v) => {
      el.time.textContent = v;
    });
    set('best', game.bestTime, (v) => {
      el.best.textContent = v > 0 ? `best ${formatTime(v)}` : 'best —';
    });
    set('gravity', run.gravity, (v) => {
      const flipped = v > 0;
      el.gravity.classList.toggle('flipped', flipped);
      el.gravArrow.textContent = '▼';
      el.gravDir.textContent = flipped ? 'UP' : 'DOWN';
    });
    HOTBAR.forEach((name, index) => {
      set(`count:${name}`, run.inventory[name] ?? 0, (v) => {
        slots[index].count.textContent = String(v);
        slots[index].slot.classList.toggle('empty', v <= 0);
      });
      set(`slot:${index}`, index === run.slot, (on) => slots[index].slot.classList.toggle('sel', on));
    });
    const left = world.shardList();
    const above = left.filter((shard) => shard.side === 'up').length;
    const below = left.filter((shard) => shard.side === 'low').length;
    set('objective', `${left.length}:${above}:${below}`, () => {
      if (left.length === 0) {
        el.objective.textContent = 'Every shard is yours. The sky is quiet.';
        return;
      }
      el.objective.innerHTML =
        `${left.length} glimmer shard${left.length === 1 ? '' : 's'} left: ` +
        `<b>${below}</b> buried in the Lowland, <b>${above}</b> hanging from the Underisle. ` +
        `Press <b>G</b> to fall ${run.gravity > 0 ? 'back down' : 'up'}.`;
    });
  }

  function bind({ start, resume, again, retry }) {
    $('start').addEventListener('click', start);
    $('resume').addEventListener('click', resume);
    $('again').addEventListener('click', again);
    $('retry').addEventListener('click', retry);
  }

  function setSeed(seed) {
    el.seed.textContent = `SEED ${seed.toString(36).toUpperCase()}`;
  }

  function showWin(stats) {
    el.wonStats.textContent = stats;
    showScreen('won');
  }

  function showLost(title, stats, tip) {
    el.lostTitle.textContent = title;
    el.lostStats.textContent = stats;
    if (tip) el.lostTip.textContent = tip;
    showScreen('lost');
  }

  return { update, showScreen, toast, bind, setSeed, showWin, showLost, screen: () => current, formatTime };
}
