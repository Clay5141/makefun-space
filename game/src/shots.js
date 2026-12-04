// shots.js — one clear job: the screenshot scenes. Each one plays the real
// rules forward from a fresh world for a fixed script, steered by a simple
// autopilot (turn toward the target, thrust when lined up, brake when close,
// scan in range, collect when docked), so every frame is what a real game
// looks like and the same seed always gives the same frame.

import { MISSION, SHIP, WORLD } from './config.js';
import { createWorld, distance, PHASE_COMPLETE, PHASE_PLAY, stepWorld } from './world.js';

const STEP = 1 / 60;

/** How close the straight line from (ax,ay) to (bx,by) passes to the star. */
function pathPastStar(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((WORLD.starX - ax) * dx + (WORLD.starY - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(WORLD.starX - (ax + t * dx), WORLD.starY - (ay + t * dy));
}

/** Steer toward a point: velocity steering — aim at the gap between the
 * velocity we want (toward the aim point, slower when close) and the
 * velocity we have, so overshoot and drift get cancelled instead of
 * spiralling. Returns the input frame for one step. */
export function steerTo(state, targetX, targetY) {
  const ship = state.ship;
  let aimX = targetX;
  let aimY = targetY;
  // Route around the star: if the straight line passes too close, aim at a
  // waypoint pushed 420px off the star from the line's closest point.
  if (pathPastStar(ship.x, ship.y, targetX, targetY) < 320) {
    const dx = targetX - ship.x;
    const dy = targetY - ship.y;
    const len = Math.hypot(dx, dy) || 1;
    let t = ((WORLD.starX - ship.x) * dx + (WORLD.starY - ship.y) * dy) / (len * len);
    t = Math.max(0, Math.min(1, t));
    const cx = ship.x + t * dx;
    const cy = ship.y + t * dy;
    let ox = cx - WORLD.starX;
    let oy = cy - WORLD.starY;
    if (Math.hypot(ox, oy) < 60) {
      // The line runs through the star: step aside perpendicular to the route.
      ox = -dy / len;
      oy = dx / len;
    }
    const olen = Math.hypot(ox, oy) || 1;
    aimX = WORLD.starX + (ox / olen) * 420;
    aimY = WORLD.starY + (oy / olen) * 420;
  }
  const dx = aimX - ship.x;
  const dy = aimY - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  const wantSpeed = Math.min(240, Math.max(40, dist * 0.7));
  const dvx = (dx / (dist || 1)) * wantSpeed - ship.vx;
  const dvy = (dy / (dist || 1)) * wantSpeed - ship.vy;
  const want = Math.atan2(dvy, dvx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  const thrust = Math.abs(diff) < 0.6 && Math.hypot(dvx, dvy) > 25;
  const brake = dist < 200 && speed > 90;
  return { thrust, turn, brake, scan: false, collect: false };
}

/** The nearest world not yet surveyed; once all are surveyed, the nearest
 * world whose resource is still uncollected; null when the tour is done. */
function nextTarget(state) {
  let best = null;
  let bestDist = Infinity;
  for (const world of state.worlds) {
    if (world.surveyed) continue;
    const dist = distance(state.ship.x, state.ship.y, world.x, world.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = world;
    }
  }
  if (best) return best;
  for (const world of state.worlds) {
    if (world.collected) continue;
    const dist = distance(state.ship.x, state.ship.y, world.x, world.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = world;
    }
  }
  return best;
}

/** Fly the tour: survey every world, collecting as we go, until done or out of time. */
function runTour(state, maxSeconds) {
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.phase !== PHASE_PLAY) break;
    const target = nextTarget(state);
    if (!target) break;
    const frame = steerTo(state, target.x, target.y);
    const dist = distance(state.ship.x, state.ship.y, target.x, target.y);
    // Collect first, scan after: dock and fill the hold, then survey.
    // (Scanning first would end the tour on the last world with an empty hold.)
    if (!target.collected && dist < target.radius + MISSION.dockRange) frame.collect = true;
    if (target.collected && dist < target.radius + MISSION.scanRange * 0.6) frame.scan = true;
    stepWorld(state, frame, STEP);
  }
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * Scenes: flight (cover), scan, survey, complete. Any other name is flight.
 */
export function stageShot(name, state) {
  if (name === 'complete') {
    state.phase = PHASE_PLAY;
    runTour(state, MISSION.sols * MISSION.secondsPerSol);
    return { screen: state.phase === PHASE_COMPLETE ? 'complete' : 'play' };
  }
  if (name === 'scan' || name === 'survey') {
    state.phase = PHASE_PLAY;
    const targetId = name === 'scan' ? 'vask' : 'mirell';
    const target = state.worlds.find((w) => w.id === targetId);
    const steps = Math.floor(90 / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (state.phase !== PHASE_PLAY) break;
      const frame = steerTo(state, target.x, target.y);
      const dist = distance(state.ship.x, state.ship.y, target.x, target.y);
      if (dist < target.radius + MISSION.scanRange * 0.6) frame.scan = true;
      if (name === 'survey' && dist < target.radius + MISSION.dockRange) frame.collect = true;
      stepWorld(state, frame, STEP);
      if (name === 'scan' && target.surveyed) break;
      if (name === 'survey' && state.collect.worldId === target.id && state.collect.progress > 0.4) break;
    }
    return { screen: 'play' };
  }
  // flight: head for the ringed giant, scan on the way in.
  state.phase = PHASE_PLAY;
  const kessar = state.worlds.find((w) => w.id === 'kessar');
  state.navTarget = kessar;
  const steps = Math.floor(16 / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.phase !== PHASE_PLAY) break;
    const frame = steerTo(state, kessar.x, kessar.y);
    const dist = distance(state.ship.x, state.ship.y, kessar.x, kessar.y);
    if (dist < kessar.radius + MISSION.scanRange * 0.6) frame.scan = true;
    stepWorld(state, frame, STEP);
    if (dist < 280) break;
  }
  state.scan.active = true;
  state.scan.radius = 240;
  state.scan.x = state.ship.x;
  state.scan.y = state.ship.y;
  return { screen: 'play' };
}

/** A fresh world for a scene, with the game already started. */
export function worldForShot(name, seed) {
  const state = createWorld(seed);
  const staged = stageShot(name, state);
  return { state, screen: staged.screen };
}

export { PHASE_COMPLETE, PHASE_PLAY, SHIP };
