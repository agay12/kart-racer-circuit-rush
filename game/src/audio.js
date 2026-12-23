// Small WebAudio sound effects: engine hum, pickup chime, boost whoosh, hit thunk.
// All tones are synthesised — no audio files, nothing to load.
let ctx = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { ctx = null; }
  return ctx;
}

export function initAudio() {
  const c = ensure();
  if (!c || engineOsc) return;
  engineOsc = c.createOscillator();
  engineGain = c.createGain();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 70;
  engineGain.gain.value = 0;
  engineOsc.connect(engineGain).connect(c.destination);
  engineOsc.start();
}

export function setMuted(m) { muted = m; if (engineGain) engineGain.gain.value = 0; }
export function isMuted() { return muted; }

/** Engine pitch tracks speed; call each frame. */
export function engine(speedFrac, drifting) {
  if (!engineGain || muted) return;
  engineGain.gain.value = 0.025 + speedFrac * 0.02;
  engineOsc.frequency.value = 60 + speedFrac * 130 + (drifting ? 25 : 0);
}

function blip(freq, dur, type, vol) {
  const c = ensure();
  if (!c || muted) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g).connect(c.destination);
  o.start(); o.stop(c.currentTime + dur);
}

function sweep(f0, f1, dur, vol) {
  const c = ensure();
  if (!c || muted) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'square';
  o.frequency.setValueAtTime(f0, c.currentTime);
  o.frequency.exponentialRampToValueAtTime(f1, c.currentTime + dur);
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g).connect(c.destination);
  o.start(); o.stop(c.currentTime + dur);
}

export const sfx = {
  pickup: () => blip(880, 0.12, 'triangle', 0.15),
  boost: () => sweep(180, 900, 0.4, 0.12),
  hit: () => blip(110, 0.25, 'square', 0.2),
  fire: () => sweep(500, 120, 0.3, 0.12),
  lap: () => blip(660, 0.15, 'sine', 0.15),
  finish: () => { blip(523, 0.2, 'sine', 0.18); setTimeout(() => blip(784, 0.35, 'sine', 0.18), 160); },
  beep: (n) => blip(n ? 440 : 880, n ? 0.15 : 0.4, 'square', 0.14),
};
