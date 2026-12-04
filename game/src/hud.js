// hud.js — one clear job: the DOM interface around the canvas. Fuel and
// time gauges, the resource figure, the discovery log, the buttons, and
// the title / end screens. It reads state, it never steps it.

import { MISSION, RESOURCES } from './config.js';
import { missionScore, timeLeft } from './world.js';

/** Format mission time as SOL d, hh:mm left. */
function formatClock(state) {
  const left = Math.ceil(timeLeft(state));
  const sol = Math.min(MISSION.sols, 1 + Math.floor(state.time / MISSION.secondsPerSol));
  const mins = Math.floor(left / 60);
  const secs = left % 60;
  return `SOL ${sol}/${MISSION.sols} · ${mins}:${String(secs).padStart(2, '0')} left`;
}

/** A gauge bar: set its fill width and its danger class. */
function setGauge(element, fraction) {
  const fill = element.querySelector('.fill');
  if (!fill) return;
  fill.style.width = `${Math.max(0, Math.min(100, fraction * 100))}%`;
  element.classList.toggle('low', fraction < 0.25);
}

/** Refresh every HUD number from the state. Call once a frame; cheap. */
export function updateHud(state) {
  const fuel = document.getElementById('fuel');
  if (fuel) {
    setGauge(fuel, state.fuel / 100);
    fuel.querySelector('.value').textContent = `${Math.round(state.fuel)}`;
  }
  const hull = document.getElementById('hull');
  if (hull) {
    setGauge(hull, state.hull / 100);
    hull.querySelector('.value').textContent = `${Math.round(state.hull)}`;
  }
  const clock = document.getElementById('clock');
  if (clock) clock.textContent = formatClock(state);
  const surveyed = document.getElementById('surveyed');
  if (surveyed) surveyed.textContent = `${state.surveyedCount} / ${state.worlds.length} worlds`;
  const credits = document.getElementById('credits');
  if (credits) credits.textContent = `${state.credits} cr`;
  const score = document.getElementById('score');
  if (score) score.textContent = `Score ${missionScore(state)}`;

  const cargo = document.getElementById('cargo');
  if (cargo) {
    cargo.innerHTML = Object.keys(RESOURCES)
      .map((key) => {
        const res = RESOURCES[key];
        const amount = state.resources[key];
        return `<div class="cargo-row"><span class="dot" style="background:${res.color}"></span>${res.label}<b>${amount}${res.unit}</b></div>`;
      })
      .join('');
  }

  const log = document.getElementById('log');
  if (log) {
    log.innerHTML = state.log
      .map((entry) => `<div class="log-line"><span class="log-time">SOL ${1 + Math.floor(entry.time / MISSION.secondsPerSol)}</span> ${entry.text}</div>`)
      .join('') || '<div class="log-line dim">No entries yet. Fly out and scan something.</div>';
  }

  const docked = document.getElementById('dock-hint');
  if (docked) {
    const world = state.worlds.find((w) => {
      const dx = state.ship.x - w.x;
      const dy = state.ship.y - w.y;
      return Math.hypot(dx, dy) < w.radius + 46;
    });
    if (world && state.phase === 'play') {
      const collecting = state.collect.worldId === world.id;
      docked.hidden = false;
      docked.textContent = collecting
        ? `Collecting from ${world.name}… ${Math.round(state.collect.progress * 100)}%`
        : world.collected
          ? `${world.name}: surveyed${world.surveyed ? '' : ' — scan (E) to survey'}. Resource already collected.`
          : `Docked at ${world.name} — hold F or mouse to collect ${world.resourceName}`;
    } else {
      docked.hidden = true;
    }
  }
}

/** Show one of the full-screen overlays (title / complete / stranded / lost). */
export function showOverlay(id) {
  for (const overlay of document.querySelectorAll('.overlay')) overlay.hidden = true;
  const element = document.getElementById(id);
  if (element) element.hidden = false;
}

/** Hide every overlay: the game is being played. */
export function hideOverlays() {
  for (const overlay of document.querySelectorAll('.overlay')) overlay.hidden = true;
}

/** Fill the end screen with the mission totals. */
export function fillEndScreen(state, titleId, reason) {
  const title = document.getElementById(titleId);
  if (title) title.textContent = reason;
  const totals = document.getElementById('end-totals');
  if (totals) {
    totals.innerHTML = [
      `Worlds surveyed: <b>${state.surveyedCount} / ${state.worlds.length}</b>`,
      `Credits earned: <b>${state.credits} cr</b>`,
      `Final score: <b>${missionScore(state)}</b>`,
      `Fuel left: <b>${Math.round(state.fuel)}</b> · Hull: <b>${Math.round(state.hull)}</b>`,
    ].map((line) => `<div>${line}</div>`).join('');
  }
}
