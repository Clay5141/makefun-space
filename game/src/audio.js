// audio.js — one clear job: every sound the game makes, synthesized live
// with the Web Audio API. No audio files, no network: the game ships no
// sound assets at all, and silence is fine until the first key press.

let context = null;
let thrustNodes = null;
let muted = false;

/** Create the audio context on the first user gesture (browsers require it). */
export function ensureAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume().catch(() => {});
    return;
  }
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    context = new AudioContext();
  } catch {
    context = null;
  }
}

/** Toggle sound on or off; returns the new muted state. */
export function toggleMute() {
  muted = !muted;
  if (muted) stopThrustHum();
  return muted;
}

export function isMuted() {
  return muted;
}

/** A short tone: frequency, seconds, shape, volume. */
function tone(frequency, seconds, type, volume, when = 0) {
  if (!context || muted) return;
  try {
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  } catch {
    // Sound is garnish: a failure here must never stop the game.
  }
}

/** The scan ping: a high note that answers back. */
export function playScan() {
  tone(880, 0.35, 'sine', 0.12);
  tone(1320, 0.5, 'sine', 0.08, 0.08);
}

/** The discovery chime: three notes climbing. */
export function playDiscovery() {
  tone(523, 0.25, 'triangle', 0.14);
  tone(659, 0.25, 'triangle', 0.14, 0.09);
  tone(784, 0.5, 'triangle', 0.16, 0.18);
}

/** The collect blip: a coin of ore landing in the hold. */
export function playCollect() {
  tone(392, 0.12, 'square', 0.07);
  tone(587, 0.18, 'square', 0.07, 0.07);
}

/** A dull thud for hull damage. */
export function playDamage() {
  tone(110, 0.3, 'sawtooth', 0.16);
}

/** A rising flare alarm. */
export function playFlareAlarm() {
  tone(440, 0.2, 'sawtooth', 0.08);
  tone(554, 0.25, 'sawtooth', 0.08, 0.15);
}

/** The engine hum while thrusting: a low sawtooth through a gain node. */
export function startThrustHum() {
  if (!context || muted || thrustNodes) return;
  try {
    const osc = context.createOscillator();
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(55, context.currentTime);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, context.currentTime);
    gain.gain.setValueAtTime(0.05, context.currentTime);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    osc.start();
    thrustNodes = { osc, gain };
  } catch {
    thrustNodes = null;
  }
}

/** Stop the engine hum when thrust ends. */
export function stopThrustHum() {
  if (!thrustNodes) return;
  try {
    thrustNodes.osc.stop();
    thrustNodes.gain.disconnect();
  } catch {
    // Already stopped.
  }
  thrustNodes = null;
}
