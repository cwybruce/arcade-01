// All sound is synthesized live with WebAudio — no audio files, no network.
// The context is created on the first user gesture; every call is guarded so a
// browser without audio (or a headless screenshot run) never breaks the game.

let context = null;
let muted = false;

function audioContext() {
  if (context) return context;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
  } catch {
    context = null;
  }
  return context;
}

/** Unlock audio from a user gesture (click / key press). Safe to call any time. */
export function unlockAudio() {
  const ctx = audioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

/** One short synth blip: a sine/triangle tone sliding from `from` Hz to `to` Hz. */
function blip({ type = 'sine', from = 440, to = 440, seconds = 0.12, gain = 0.12, delay = 0 }) {
  if (muted) return;
  const ctx = audioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(30, from), start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, to), start + seconds);
    envelope.gain.setValueAtTime(gain, start);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(envelope);
    envelope.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  } catch {
    // Audio is decoration; never let it stop the game.
  }
}

/** A catch ping that climbs in pitch with the combo — the reward sound. */
export function playCatch(combo) {
  const step = Math.min(combo, 24);
  const base = 520 + step * 22;
  blip({ type: 'sine', from: base, to: base * 1.5, seconds: 0.1, gain: 0.1 });
  if (combo > 0 && combo % 8 === 0) {
    blip({ type: 'triangle', from: base * 2, to: base * 3, seconds: 0.18, gain: 0.1, delay: 0.05 });
  }
}

/** A big core is worth more, so it rings brighter. */
export function playCore() {
  blip({ type: 'triangle', from: 660, to: 1320, seconds: 0.16, gain: 0.12 });
  blip({ type: 'sine', from: 990, to: 1980, seconds: 0.2, gain: 0.08, delay: 0.06 });
}

/** A debris hit: a low thud plus a noise-ish buzz. */
export function playHit() {
  blip({ type: 'sawtooth', from: 220, to: 55, seconds: 0.28, gain: 0.16 });
  blip({ type: 'square', from: 110, to: 40, seconds: 0.2, gain: 0.08, delay: 0.02 });
}

/** A shield absorbing a hit: a soft metallic shimmer, no thud. */
export function playShieldBlock() {
  blip({ type: 'triangle', from: 880, to: 440, seconds: 0.14, gain: 0.1 });
  blip({ type: 'sine', from: 1320, to: 660, seconds: 0.2, gain: 0.06, delay: 0.05 });
}

/** A power-up pickup: a quick rising arpeggio. */
export function playPowerup() {
  blip({ type: 'sine', from: 523, to: 523, seconds: 0.09, gain: 0.1 });
  blip({ type: 'sine', from: 659, to: 659, seconds: 0.09, gain: 0.1, delay: 0.08 });
  blip({ type: 'sine', from: 784, to: 1046, seconds: 0.14, gain: 0.1, delay: 0.16 });
}

/** A new wave: a two-note fanfare. */
export function playWave() {
  blip({ type: 'triangle', from: 392, to: 392, seconds: 0.12, gain: 0.1 });
  blip({ type: 'triangle', from: 587, to: 587, seconds: 0.2, gain: 0.1, delay: 0.12 });
}

/** Game over: a short falling phrase. */
export function playGameOver() {
  blip({ type: 'triangle', from: 392, to: 392, seconds: 0.16, gain: 0.1 });
  blip({ type: 'triangle', from: 311, to: 311, seconds: 0.16, gain: 0.1, delay: 0.16 });
  blip({ type: 'triangle', from: 233, to: 155, seconds: 0.34, gain: 0.12, delay: 0.32 });
}

/** A soft click for starting / confirming. */
export function playClick() {
  blip({ type: 'sine', from: 700, to: 900, seconds: 0.06, gain: 0.08 });
}
