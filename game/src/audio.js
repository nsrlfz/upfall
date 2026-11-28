// Every sound in UPFALL is synthesised here with the Web Audio API: no audio files, no samples
// borrowed from anywhere. Short envelopes for mining and building, a low drone under the play,
// a rising whoosh for the flip and a small choir for the last shard.
import { MUTE_KEY } from './config.js';

export function createAudio() {
  let ctx = null;
  let master = null;
  let padGain = null;
  let noise = null;
  let muted = false;
  try {
    muted = window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    muted = false;
  }

  function ensure() {
    if (ctx) return ctx;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.34;
    master.connect(ctx.destination);
    const length = Math.floor(ctx.sampleRate * 1.2);
    noise = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function unlock() {
    ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  function env(node, gain, attack, decay) {
    const now = ctx.currentTime;
    node.gain.setValueAtTime(0.0001, now);
    node.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), now + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);
  }

  function tone({ freq, to = freq, type = 'sine', gain = 0.2, attack = 0.008, decay = 0.18, delay = 0, detune = 0 }) {
    if (!ensure()) return;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + attack + decay);
    osc.detune.value = detune;
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    osc.connect(amp).connect(master);
    osc.start(at);
    osc.stop(at + attack + decay + 0.05);
  }

  function hiss({ gain = 0.2, attack = 0.004, decay = 0.12, freq = 1400, q = 0.8, sweep = 0, delay = 0 }) {
    if (!ensure()) return;
    const at = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, at);
    if (sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(60, freq + sweep), at + attack + decay);
    filter.Q.value = q;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    src.connect(filter).connect(amp).connect(master);
    src.start(at);
    src.stop(at + attack + decay + 0.05);
  }

  /** The long, quiet pad that sits under a run: two drifting sines and a slow swell. */
  function startPad() {
    if (!ensure() || padGain) return;
    padGain = ctx.createGain();
    padGain.gain.value = 0.0001;
    padGain.gain.exponentialRampToValueAtTime(0.055, ctx.currentTime + 2.4);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    padGain.connect(filter).connect(master);
    const freqs = [55, 82.4, 110, 164.8];
    freqs.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      osc.type = index % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (index - 1.5) * 6;
      const amp = ctx.createGain();
      amp.gain.value = 0.5 / (index + 1);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.035 + index * 0.017;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.0016;
      lfo.connect(lfoGain).connect(osc.frequency);
      osc.connect(amp).connect(padGain);
      osc.start();
      lfo.start();
    });
  }

  function stopPad() {
    if (!padGain) return;
    const dying = padGain;
    padGain = null;
    try {
      dying.gain.cancelScheduledValues(ctx.currentTime);
      dying.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4);
    } catch {
      // the context may already be closed: nothing to fade.
    }
  }

  const api = {
    unlock,
    startPad,
    stopPad,
    muted: () => muted,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.34, ctx.currentTime, 0.05);
      try {
        window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
      } catch {
        // storage off: the choice lasts this visit.
      }
      return muted;
    },
    mine(name) {
      if (name === 'grit') hiss({ gain: 0.14, freq: 2400, decay: 0.1, q: 0.5 });
      else hiss({ gain: 0.16, freq: 900, decay: 0.09, q: 0.7 });
      tone({ freq: 150, to: 70, type: 'triangle', gain: 0.16, decay: 0.12 });
    },
    place() {
      tone({ freq: 260, to: 180, type: 'square', gain: 0.07, decay: 0.08 });
      hiss({ gain: 0.08, freq: 1800, decay: 0.05, q: 1.2 });
    },
    pickup() {
      tone({ freq: 660, to: 880, type: 'triangle', gain: 0.075, decay: 0.1 });
    },
    shard() {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => tone({ freq, type: 'triangle', gain: 0.1, decay: 0.4, delay: i * 0.07 }));
      hiss({ gain: 0.05, freq: 3200, decay: 0.35, q: 0.6 });
    },
    flip() {
      hiss({ gain: 0.13, freq: 300, sweep: 900, decay: 0.4, q: 0.6 });
      tone({ freq: 120, to: 340, type: 'sine', gain: 0.11, decay: 0.45 });
    },
    land(impact) {
      const weight = Math.min(1, impact / 18);
      tone({ freq: 90, to: 48, type: 'sine', gain: 0.1 + weight * 0.22, decay: 0.16 + weight * 0.16 });
      if (weight > 0.4) hiss({ gain: 0.08 * weight, freq: 420, decay: 0.16, q: 0.7 });
    },
    deny() {
      tone({ freq: 180, to: 130, type: 'square', gain: 0.045, decay: 0.06 });
    },
    win() {
      [261.6, 329.6, 392, 523.3, 659.3, 784].forEach((freq, i) => tone({ freq, type: 'sine', gain: 0.11, decay: 1.2, attack: 0.02, delay: i * 0.1, detune: i * 3 }));
    },
    lose() {
      tone({ freq: 180, to: 40, type: 'sine', gain: 0.18, decay: 1.1 });
      hiss({ gain: 0.09, freq: 700, sweep: -500, decay: 0.9, q: 0.8 });
    },
    click() {
      tone({ freq: 520, to: 620, type: 'triangle', gain: 0.05, decay: 0.05 });
    },
  };

  return api;
}
