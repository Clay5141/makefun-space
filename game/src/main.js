// main.js — one clear job: wire the game together. The loop, the screens,
// the click-to-navigate, the buttons, the sounds on events, and the
// ?shot= scenes the screenshots are taken from. No physics, no drawing:
// those live in world.js and render.js.

import { MISSION } from './config.js';
import {
  createWorld, dockableWorld, EVENT_COLLECTED, EVENT_DAMAGE, EVENT_DISCOVERY,
  EVENT_FLARE_WARN, PHASE_COMPLETE, PHASE_LOST, PHASE_PLAY, PHASE_STRANDED,
  PHASE_TITLE, stepWorld,
} from './world.js';
import { attachInput, createInput, readInputFrame, takeClick } from './input.js';
import { cameraFor, drawGame, VIEW_H, VIEW_W } from './render.js';
import { fillEndScreen, hideOverlays, showOverlay, updateHud } from './hud.js';
import {
  ensureAudio, isMuted, playCollect, playDamage, playDiscovery,
  playFlareAlarm, playScan, startThrustHum, stopThrustHum, toggleMute,
} from './audio.js';
import { worldForShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '20261204');
const shotName = params.get('shot');

const input = createInput();
let state = createWorld(seed);
let screen = PHASE_TITLE;
let lastTime = 0;

// A small read-only handle for play-testing (and for players' own tooling):
// the live state and screen, nothing writable.
window.__starfall = { state: () => state, screen: () => screen };

attachInput(input, canvas, (key) => {
  ensureAudio();
  if (key === 'enter') {
    if (screen === PHASE_TITLE) startGame();
    else if (screen === PHASE_COMPLETE || screen === PHASE_LOST || screen === PHASE_STRANDED) restartGame();
  }
});

/** Begin a fresh survey from the title screen. */
function startGame() {
  state.phase = PHASE_PLAY;
  screen = PHASE_PLAY;
  hideOverlays();
}

/** Restart after an ending, or from the Restart button. */
function restartGame() {
  state = createWorld(seed);
  state.phase = PHASE_PLAY;
  screen = PHASE_PLAY;
  hideOverlays();
}

/** A canvas click sets the nav target to the world clicked, or clears it. */
function handleClick() {
  const click = takeClick(input);
  if (!click || screen !== PHASE_PLAY) return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW_W / rect.width;
  const scaleY = VIEW_H / rect.height;
  const camera = cameraFor(state);
  const worldX = click.x * scaleX + camera.x;
  const worldY = click.y * scaleY + camera.y;
  let best = null;
  let bestDist = Infinity;
  const targets = [...state.worlds, ...state.anomalies.filter((a) => a.revealed)];
  for (const target of targets) {
    const dist = Math.hypot(worldX - target.x, worldY - target.y);
    if (dist < (target.radius || 40) + 30 && dist < bestDist) {
      bestDist = dist;
      best = target;
    }
  }
  state.navTarget = best;
}

/** Sounds for the events this frame produced. */
function playEvents(events) {
  if (events & EVENT_DISCOVERY) playDiscovery();
  if (events & EVENT_COLLECTED) playCollect();
  if (events & EVENT_DAMAGE) playDamage();
  if (events & EVENT_FLARE_WARN) playFlareAlarm();
}

/** One animation frame: step, draw, update the HUD, watch for endings. */
function frame(time) {
  const dt = Math.min(0.05, (time - lastTime) / 1000 || 0.016);
  lastTime = time;
  handleClick();
  const inputFrame = readInputFrame(input);
  if (screen === PHASE_PLAY) {
    const events = stepWorld(state, inputFrame, dt);
    playEvents(events);
    if (inputFrame.scan) playScan();
    if (state.ship.thrusting) startThrustHum();
    else stopThrustHum();
    if (state.phase === PHASE_COMPLETE || state.phase === PHASE_LOST || state.phase === PHASE_STRANDED) {
      screen = state.phase;
      stopThrustHum();
      const titles = {
        [PHASE_COMPLETE]: 'MISSION COMPLETE',
        [PHASE_LOST]: 'MISSION LOST',
        [PHASE_STRANDED]: 'ADRIFT',
      };
      document.getElementById('end-title').textContent = titles[state.phase];
      fillEndScreen(state, 'end-reason', state.endReason);
      showOverlay('end-screen');
    }
  }
  drawGame(ctx, state);
  updateHud(state);
  requestAnimationFrame(frame);
}

// Buttons: scan, hold-to-collect, mute, restart, launch, fly again.
document.getElementById('btn-scan').addEventListener('click', () => {
  ensureAudio();
  input.scanPressed = true;
});
const collectButton = document.getElementById('btn-collect');
collectButton.addEventListener('mousedown', () => {
  ensureAudio();
  input.collectHeld = true;
});
window.addEventListener('mouseup', () => {
  input.collectHeld = false;
});
document.getElementById('btn-mute').addEventListener('click', (event) => {
  ensureAudio();
  event.currentTarget.textContent = toggleMute() ? 'SOUND: OFF' : 'SOUND: ON';
});
document.getElementById('btn-restart').addEventListener('click', restartGame);
document.getElementById('btn-start').addEventListener('click', () => {
  ensureAudio();
  startGame();
});
document.getElementById('btn-again').addEventListener('click', restartGame);
window.addEventListener('keydown', () => ensureAudio(), { once: true });

// Screenshot scenes (?shot=flight|scan|survey|complete): play the real
// rules forward, draw the frame, and tell the driver it is ready.
if (shotName) {
  const staged = worldForShot(shotName, seed);
  state = staged.state;
  screen = staged.screen;
  if (staged.screen === 'complete') {
    document.getElementById('end-title').textContent = 'MISSION COMPLETE';
    fillEndScreen(state, 'end-reason', state.endReason);
    showOverlay('end-screen');
  } else {
    hideOverlays();
  }
  drawGame(ctx, state);
  updateHud(state);
  window.__shotReady = true;
  window.__shotState = { phase: state.phase, surveyed: state.surveyedCount, fuel: Math.round(state.fuel), credits: state.credits };
} else {
  showOverlay('title-screen');
  updateHud(state);
  requestAnimationFrame(frame);
}
