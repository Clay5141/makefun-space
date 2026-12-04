// world.js — one clear job: the simulation. Ship physics, fuel and time,
// scanning, docking and collecting, discoveries, flares, rocks, and the
// win/lose conditions. It knows nothing about drawing or the DOM.

import { ANOMALIES, MISSION, RESOURCES, SHIP, SURVEY_TARGET, WORLDS, WORLD } from './config.js';
import { mulberry32, range } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_COMPLETE = 'complete';
export const PHASE_STRANDED = 'stranded';
export const PHASE_LOST = 'lost';

export const EVENT_NONE = 0;
export const EVENT_DISCOVERY = 1;
export const EVENT_COLLECTED = 2;
export const EVENT_FLARE_WARN = 4;
export const EVENT_FLARE_HIT = 8;
export const EVENT_DAMAGE = 16;

/** A fresh world state for a seed. Worlds and anomalies are copied so a run never mutates config. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const rocks = [];
  for (let i = 0; i < 26; i += 1) {
    const angle = rng() * Math.PI * 2;
    const dist = range(rng, 30, 150);
    rocks.push({
      x: 2620 + Math.cos(angle) * dist,
      y: 1760 + Math.sin(angle) * dist,
      radius: range(rng, 5, 13),
      vx: range(rng, -8, 8),
      vy: range(rng, -8, 8),
      spin: range(rng, -1, 1),
      angle: rng() * Math.PI * 2,
    });
  }
  const stars = [];
  for (let i = 0; i < 260; i += 1) {
    stars.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      size: range(rng, 0.6, 2.2),
      twinkle: range(rng, 0, Math.PI * 2),
      depth: range(rng, 0.3, 1),
    });
  }
  return {
    seed,
    phase: PHASE_TITLE,
    time: 0,
    sol: 1,
    ship: {
      x: SHIP.startX, y: SHIP.startY, vx: 0, vy: 0,
      angle: SHIP.startAngle, thrusting: false, turning: 0,
    },
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    credits: 0,
    resources: { ferrite: 0, ice: 0, helium: 0, xenocrystal: 0, relic: 0 },
    worlds: WORLDS.map((w) => ({ ...w, surveyed: false, collected: false, known: false })),
    anomalies: ANOMALIES.map((a) => ({ ...a, revealed: false, found: false })),
    rocks,
    stars,
    particles: [],
    log: [],
    navTarget: null,
    scan: { active: false, radius: 0, x: 0, y: 0, cooldown: 0 },
    collect: { worldId: null, progress: 0 },
    flare: { nextAt: MISSION.flareEverySeconds, warnAt: 0, active: false, until: 0 },
    damageCooldown: 0,
    surveyedCount: 0,
    banner: null,
    bannerUntil: 0,
    endReason: '',
  };
}

/** Push a line into the ship's log, newest first, capped at 8. */
export function addLog(state, text) {
  state.log.unshift({ time: state.time, text });
  if (state.log.length > 8) state.log.length = 8;
}

/** Distance between two points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** The world the ship is close enough to dock with, or null. */
export function dockableWorld(state) {
  for (const world of state.worlds) {
    if (distance(state.ship.x, state.ship.y, world.x, world.y) < world.radius + MISSION.dockRange) return world;
  }
  return null;
}

/** The anomaly the ship is close enough to claim, or null. */
export function claimableAnomaly(state) {
  for (const anomaly of state.anomalies) {
    if (anomaly.revealed && !anomaly.found && distance(state.ship.x, state.ship.y, anomaly.x, anomaly.y) < 60) return anomaly;
  }
  return null;
}

/** Show a big centre-screen banner for a few seconds (a discovery landing). */
function showBanner(state, title, sub) {
  state.banner = { title, sub };
  state.bannerUntil = state.time + 4;
}

/** Mark a world surveyed: log it, pay the discovery, count it. */
function surveyWorld(state, world) {
  world.surveyed = true;
  state.surveyedCount += 1;
  state.credits += world.credits;
  addLog(state, `Surveyed ${world.name} — ${world.discovery}. +${world.credits} cr`);
  showBanner(state, world.discovery, `${world.name} surveyed · +${world.credits} credits`);
  if (world.revealsAnomalies) {
    for (const anomaly of state.anomalies) anomaly.revealed = true;
    addLog(state, 'Ark charts decoded: three anomalies marked on the map.');
  }
  if (state.surveyedCount >= SURVEY_TARGET) {
    state.phase = PHASE_COMPLETE;
    state.endReason = `All ${SURVEY_TARGET} worlds surveyed. The Reach is mapped.`;
    addLog(state, 'Mission complete — every world in the Reach is surveyed.');
  }
}

/** Collect a world's resource while docked. */
function collectFrom(state, world, dt) {
  const collect = state.collect;
  if (collect.worldId !== world.id) {
    collect.worldId = world.id;
    collect.progress = 0;
  }
  collect.progress += dt / MISSION.collectSeconds;
  if (collect.progress >= 1) {
    collect.worldId = null;
    collect.progress = 0;
    if (!world.collected) {
      world.collected = true;
      state.resources[world.resource] += world.yield;
      state.credits += world.credits;
      const label = RESOURCES[world.resource].label;
      addLog(state, `Collected ${world.yield}t ${label} from ${world.name}. +${world.credits} cr`);
      if (world.fuelSource) {
        state.fuel = Math.min(SHIP.fuelMax, state.fuel + 45);
        addLog(state, 'Helium-3 skimmed: tanks refilled +45 fuel.');
      }
      if (world.resource === 'ice') {
        state.fuel = Math.min(SHIP.fuelMax, state.fuel + 20);
        addLog(state, 'Ice refined to reaction mass: +20 fuel.');
      }
      return EVENT_COLLECTED;
    }
  }
  return EVENT_NONE;
}

/** Run one scan pulse: reveal what is in range, survey what is close. */
function fireScan(state) {
  const scan = state.scan;
  if (scan.cooldown > 0 || state.fuel < SHIP.scanBurn) return EVENT_NONE;
  state.fuel -= SHIP.scanBurn;
  scan.active = true;
  scan.radius = 10;
  scan.x = state.ship.x;
  scan.y = state.ship.y;
  scan.cooldown = 3;
  let events = EVENT_NONE;
  for (const world of state.worlds) {
    if (!world.known && distance(state.ship.x, state.ship.y, world.x, world.y) < MISSION.scanRange + world.radius) {
      world.known = true;
      addLog(state, `Scan: ${world.name} — ${world.kind}. ${world.resourceName} here.`);
    }
    if (!world.surveyed && distance(state.ship.x, state.ship.y, world.x, world.y) < world.radius + MISSION.scanRange * 0.6) {
      surveyWorld(state, world);
      events |= EVENT_DISCOVERY;
    }
  }
  for (const anomaly of state.anomalies) {
    if (!anomaly.revealed && distance(state.ship.x, state.ship.y, anomaly.x, anomaly.y) < MISSION.scanRange) {
      anomaly.revealed = true;
      addLog(state, `Scan: anomaly detected — ${anomaly.name}.`);
    }
  }
  if (events === EVENT_NONE) addLog(state, 'Scan: nothing new in range. Push further out.');
  return events;
}

/** Advance the simulation by dt seconds. `input` is { thrust, turn, scan, collect, brake }. */
export function stepWorld(state, input, dt) {
  if (state.phase !== PHASE_PLAY) return EVENT_NONE;
  let events = EVENT_NONE;
  state.time += dt;
  state.sol = 1 + Math.floor(state.time / MISSION.secondsPerSol);
  const ship = state.ship;

  // --- steering and thrust: fuel is the route decision ---
  ship.turning = input.turn;
  ship.angle += input.turn * SHIP.turnSpeed * dt;
  ship.thrusting = input.thrust && state.fuel > 0;
  if (ship.thrusting) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    state.fuel = Math.max(0, state.fuel - SHIP.thrustBurn * dt);
    spawnExhaust(state);
  }
  if (input.brake) {
    ship.vx *= Math.max(0, 1 - 2.2 * dt);
    ship.vy *= Math.max(0, 1 - 2.2 * dt);
    state.fuel = Math.max(0, state.fuel - SHIP.thrustBurn * 0.4 * dt);
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.vx *= Math.max(0, 1 - SHIP.drag * dt);
  ship.vy *= Math.max(0, 1 - SHIP.drag * dt);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(40, Math.min(WORLD.width - 40, ship.x));
  ship.y = Math.max(40, Math.min(WORLD.height - 40, ship.y));

  // --- the star burns: drift too close and the hull pays ---
  const starDist = distance(ship.x, ship.y, WORLD.starX, WORLD.starY);
  if (starDist < WORLD.starRadius + 90) {
    state.hull -= 12 * dt;
    if (state.damageCooldown <= 0) {
      addLog(state, 'Warning: hull heating near Virella — pull away!');
      state.damageCooldown = 4;
    }
    events |= EVENT_DAMAGE;
  }
  state.damageCooldown = Math.max(0, state.damageCooldown - dt);

  // --- rocks in the Cinder Belt: a bump costs hull ---
  for (const rock of state.rocks) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    if (rock.x < 2440 || rock.x > 2800) rock.vx *= -1;
    if (rock.y < 1580 || rock.y > 1940) rock.vy *= -1;
    if (distance(ship.x, ship.y, rock.x, rock.y) < rock.radius + SHIP.radius) {
      if (state.damageCooldown <= 0) {
        state.hull -= 5;
        ship.vx = -ship.vx * 0.6;
        ship.vy = -ship.vy * 0.6;
        addLog(state, 'Rock strike in the Cinder Belt — hull -5.');
        state.damageCooldown = 2.5;
        events |= EVENT_DAMAGE;
      }
    }
  }

  // --- solar flare: a warning, then a gust that shoves the ship ---
  const flare = state.flare;
  if (!flare.active && state.time >= flare.nextAt - MISSION.flareWarnSeconds && flare.warnAt === 0) {
    flare.warnAt = state.time;
    addLog(state, 'Solar flare building — brace for a gust!');
    events |= EVENT_FLARE_WARN;
  }
  if (!flare.active && state.time >= flare.nextAt) {
    flare.active = true;
    flare.until = state.time + 3;
    const push = Math.random() * Math.PI * 2;
    ship.vx += Math.cos(push) * 90;
    ship.vy += Math.sin(push) * 90;
    addLog(state, 'Solar flare! The gust shoves the ship off course.');
    events |= EVENT_FLARE_HIT;
  }
  if (flare.active && state.time >= flare.until) {
    flare.active = false;
    flare.nextAt = state.time + MISSION.flareEverySeconds;
    flare.warnAt = 0;
  }

  // --- scan pulse and its expanding ring ---
  if (input.scan) events |= fireScan(state);
  const scan = state.scan;
  scan.cooldown = Math.max(0, scan.cooldown - dt);
  if (scan.active) {
    scan.radius += 260 * dt;
    if (scan.radius > MISSION.scanRange) scan.active = false;
  }

  // --- docking: hold near a world to collect; anomalies claim on touch ---
  const docked = dockableWorld(state);
  if (input.collect && docked) {
    events |= collectFrom(state, docked, dt);
  } else {
    state.collect.worldId = null;
    state.collect.progress = 0;
  }
  const anomaly = claimableAnomaly(state);
  if (anomaly) {
    anomaly.found = true;
    state.credits += anomaly.credits;
    addLog(state, `Found ${anomaly.name} — ${anomaly.discovery}. +${anomaly.credits} cr`);
    showBanner(state, anomaly.discovery, `${anomaly.name} · +${anomaly.credits} credits`);
    events |= EVENT_DISCOVERY;
  }

  // --- exhaust particles fade ---
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  // --- the clock and the fuel are the mission ---
  if (state.banner && state.time > state.bannerUntil) state.banner = null;
  if (state.hull <= 0) {
    state.phase = PHASE_LOST;
    state.endReason = 'Hull breached. The survey ship is lost in the Reach.';
  } else if (state.fuel <= 0 && speed < 4) {
    state.phase = PHASE_STRANDED;
    state.endReason = 'Out of fuel, adrift between worlds. The Reach keeps its secrets.';
  } else if (state.time >= MISSION.sols * MISSION.secondsPerSol) {
    state.phase = state.surveyedCount >= SURVEY_TARGET ? PHASE_COMPLETE : PHASE_LOST;
    state.endReason = state.phase === PHASE_COMPLETE
      ? `All ${SURVEY_TARGET} worlds surveyed. The Reach is mapped.`
      : `The ${MISSION.sols}-sol window closed with ${state.surveyedCount} of ${SURVEY_TARGET} worlds surveyed.`;
  }
  return events;
}

/** Exhaust puffs behind the ship while it thrusts. */
function spawnExhaust(state) {
  const ship = state.ship;
  const back = ship.angle + Math.PI;
  for (let i = 0; i < 2; i += 1) {
    state.particles.push({
      x: ship.x + Math.cos(back) * 16 + (Math.random() - 0.5) * 6,
      y: ship.y + Math.sin(back) * 16 + (Math.random() - 0.5) * 6,
      vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 30,
      vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 30,
      life: 0.5 + Math.random() * 0.3,
      size: 2 + Math.random() * 3,
    });
  }
  if (state.particles.length > 240) state.particles.splice(0, state.particles.length - 240);
}

/** Seconds left on the mission clock. */
export function timeLeft(state) {
  return Math.max(0, MISSION.sols * MISSION.secondsPerSol - state.time);
}

/** Mission score: credits plus a bonus per surveyed world. */
export function missionScore(state) {
  return state.credits + state.surveyedCount * 25;
}
