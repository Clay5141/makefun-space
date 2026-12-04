// render.js — one clear job: draw the Reach. Canvas only: the starfield,
// the star, every world with its own face, the ship, the scan ring, the
// particles, the nav line. It reads state, it never changes it.

import { MISSION, SHIP, WORLD } from './config.js';
import { distance } from './world.js';
import { mulberry32, range, seedFromString } from './random.js';

const VIEW_W = 1280;
const VIEW_H = 800;

/** The camera: centred on the ship, clamped inside the world. */
export function cameraFor(state) {
  const x = Math.max(0, Math.min(WORLD.width - VIEW_W, state.ship.x - VIEW_W / 2));
  const y = Math.max(0, Math.min(WORLD.height - VIEW_H, state.ship.y - VIEW_H / 2));
  return { x, y };
}

/** Clear the frame and paint deep space. */
function drawBackground(ctx, state, camera) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  gradient.addColorStop(0, '#050914');
  gradient.addColorStop(0.6, '#0a1024');
  gradient.addColorStop(1, '#120a24');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const star of state.stars) {
    const sx = (star.x - camera.x * star.depth) % VIEW_W;
    const sy = (star.y - camera.y * star.depth) % VIEW_H;
    const x = sx < 0 ? sx + VIEW_W : sx;
    const y = sy < 0 ? sy + VIEW_H : sy;
    const alpha = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 0.8 + star.twinkle));
    ctx.globalAlpha = alpha * star.depth;
    ctx.fillStyle = '#dfe8ff';
    ctx.fillRect(x, y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

/** The star Virella: a burning disc with a halo. */
function drawStar(ctx, camera) {
  const x = WORLD.starX - camera.x;
  const y = WORLD.starY - camera.y;
  const halo = ctx.createRadialGradient(x, y, 10, x, y, WORLD.starRadius + 130);
  halo.addColorStop(0, 'rgba(255, 190, 80, 0.55)');
  halo.addColorStop(0.4, 'rgba(255, 140, 40, 0.18)');
  halo.addColorStop(1, 'rgba(255, 120, 30, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x - WORLD.starRadius - 140, y - WORLD.starRadius - 140, (WORLD.starRadius + 140) * 2, (WORLD.starRadius + 140) * 2);
  const body = ctx.createRadialGradient(x - 30, y - 30, 10, x, y, WORLD.starRadius);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.5, '#ffb347');
  body.addColorStop(1, '#e86a1e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, WORLD.starRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VIRELLA', x, y + WORLD.starRadius + 24);
}

/** Faint orbit rings so the map reads as a system. */
function drawOrbits(ctx, state, camera) {
  ctx.strokeStyle = 'rgba(160, 190, 255, 0.10)';
  ctx.lineWidth = 1;
  const seen = new Set();
  for (const world of state.worlds) {
    if (seen.has(world.orbit)) continue;
    seen.add(world.orbit);
    ctx.beginPath();
    ctx.arc(WORLD.starX - camera.x, WORLD.starY - camera.y, world.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** One world's face: a shaded disc with craters or bands, drawn the same every run. */
function drawWorldBody(ctx, world, x, y) {
  const rng = mulberry32(seedFromString(world.id));
  const body = ctx.createRadialGradient(x - world.radius * 0.35, y - world.radius * 0.35, world.radius * 0.1, x, y, world.radius);
  body.addColorStop(0, world.colors[1]);
  body.addColorStop(0.6, world.colors[0]);
  body.addColorStop(1, world.colors[2]);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, world.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface marks: craters for rock worlds, bands for the giant, glow for the ocean.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, world.radius, 0, Math.PI * 2);
  ctx.clip();
  if (world.id === 'kessar') {
    for (let i = 0; i < 7; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 240, 200, 0.20)' : 'rgba(120, 80, 30, 0.22)';
      const bandY = y - world.radius + ((i + 0.5) / 7) * world.radius * 2;
      ctx.fillRect(x - world.radius, bandY - 5, world.radius * 2, 10);
    }
    ctx.fillStyle = 'rgba(200, 90, 40, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x + world.radius * 0.3, y + world.radius * 0.25, 26, 14, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (world.id === 'mirell') {
    ctx.fillStyle = 'rgba(120, 230, 255, 0.25)';
    for (let i = 0; i < 5; i += 1) {
      const cx = x + range(rng, -0.6, 0.6) * world.radius;
      const cy = y + range(rng, -0.6, 0.6) * world.radius;
      ctx.beginPath();
      ctx.ellipse(cx, cy, range(rng, 12, 30), range(rng, 4, 9), range(rng, 0, 3), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 9; i += 1) {
      const cx = x + range(rng, -0.7, 0.7) * world.radius;
      const cy = y + range(rng, -0.7, 0.7) * world.radius;
      const cr = range(rng, 3, world.radius * 0.22);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.beginPath();
      ctx.arc(cx - cr * 0.25, cy - cr * 0.25, cr * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Night side: a soft shadow so each world reads as a ball.
  const shade = ctx.createLinearGradient(x - world.radius, y - world.radius, x + world.radius, y + world.radius);
  shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(1, 'rgba(0, 0, 10, 0.45)');
  ctx.fillStyle = shade;
  ctx.fillRect(x - world.radius, y - world.radius, world.radius * 2, world.radius * 2);
  ctx.restore();
}

/** A world: rings, body, label, and its state (surveyed tick, dock ring). */
function drawWorld(ctx, state, world, camera) {
  const x = world.x - camera.x;
  const y = world.y - camera.y;
  if (x < -220 || x > VIEW_W + 220 || y < -220 || y > VIEW_H + 220) return;
  if (world.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(232, 207, 154, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, world.radius * 1.7, world.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 207, 154, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, world.radius * 1.95, world.radius * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (world.id === 'ark') {
    // The derelict: a broken ring station, not a planet.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.5);
    ctx.strokeStyle = '#9fb2c4';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, world.radius, 0.3, Math.PI * 1.6);
    ctx.stroke();
    ctx.fillStyle = '#6a7a8a';
    ctx.fillRect(-8, -8, 16, 16);
    ctx.fillStyle = 'rgba(255, 220, 120, 0.9)';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  } else if (world.id === 'cinder') {
    // The belt: its rocks are drawn separately; the field gets a haze.
    ctx.fillStyle = 'rgba(168, 144, 106, 0.10)';
    ctx.beginPath();
    ctx.arc(x, y, world.radius + 70, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawWorldBody(ctx, world, x, y);
  }
  // Docking ring when the ship is close enough to collect.
  const shipDist = distance(state.ship.x, state.ship.y, world.x, world.y);
  if (shipDist < world.radius + MISSION.dockRange + 30) {
    ctx.strokeStyle = world.collected ? 'rgba(120, 220, 140, 0.7)' : 'rgba(255, 220, 120, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(x, y, world.radius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Label: name, and a tick once surveyed.
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = world.surveyed ? '#9fe8b0' : '#e8ecff';
  ctx.fillText(`${world.surveyed ? '✓ ' : ''}${world.name.toUpperCase()}`, x, y + world.radius + 20);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200, 212, 240, 0.75)';
  const sub = world.known ? `${world.kind} · ${world.resourceName}` : world.kind;
  ctx.fillText(sub, x, y + world.radius + 37);
}

/** The survey ship: a dart silhouette with a lit cockpit and engine flame. */
function drawShip(ctx, state, camera) {
  const ship = state.ship;
  const x = ship.x - camera.x;
  const y = ship.y - camera.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flicker = 14 + Math.random() * 10;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flicker, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 40, 0.8)');
    flame.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - flicker, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a long dart with swept fins.
  ctx.fillStyle = '#dfe6f2';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-8, -6);
  ctx.lineTo(-14, -13);
  ctx.lineTo(-10, -3);
  ctx.lineTo(-12, 0);
  ctx.lineTo(-10, 3);
  ctx.lineTo(-14, 13);
  ctx.lineTo(-8, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a6a8a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Cockpit window and stripe.
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.ellipse(8, 0, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e86a1e';
  ctx.fillRect(-4, -6, 6, 2);
  ctx.fillRect(-4, 4, 6, 2);
  ctx.restore();
  // Velocity drift arrow: the drift you can see.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 25) {
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ship.vx * 0.35, y + ship.vy * 0.35);
    ctx.stroke();
  }
}

/** Exhaust particles behind the ship. */
function drawParticles(ctx, state, camera) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life * 1.6);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(p.x - camera.x, p.y - camera.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The scan pulse: an expanding ring that answers. */
function drawScan(ctx, state, camera) {
  const scan = state.scan;
  if (!scan.active) return;
  const x = scan.x - camera.x;
  const y = scan.y - camera.y;
  ctx.strokeStyle = `rgba(127, 212, 255, ${Math.max(0, 1 - scan.radius / 320)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, scan.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(4, scan.radius - 18), 0, Math.PI * 2);
  ctx.stroke();
}

/** Revealed anomalies pulse as diamonds; the nav target gets a dashed line. */
function drawAnomaliesAndNav(ctx, state, camera) {
  for (const anomaly of state.anomalies) {
    if (!anomaly.revealed) continue;
    const x = anomaly.x - camera.x;
    const y = anomaly.y - camera.y;
    if (x < -40 || x > VIEW_W + 40 || y < -40 || y > VIEW_H + 40) continue;
    const pulse = 0.6 + 0.4 * Math.sin(state.time * 3);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = anomaly.found ? 'rgba(159, 232, 176, 0.9)' : `rgba(255, 220, 120, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(-9, -9, 18, 18);
    ctx.restore();
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = anomaly.found ? '#9fe8b0' : '#ffe9a0';
    ctx.fillText(anomaly.found ? '✓ ' : '? ' + anomaly.name.toUpperCase(), x, y - 18);
  }
  if (state.navTarget) {
    const target = state.navTarget;
    const tx = target.x - camera.x;
    const ty = target.y - camera.y;
    const sx = state.ship.x - camera.x;
    const sy = state.ship.y - camera.y;
    ctx.strokeStyle = 'rgba(255, 220, 120, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    const dist = Math.round(distance(state.ship.x, state.ship.y, target.x, target.y));
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe9a0';
    ctx.fillText(`${target.name} · ${dist} km`, tx + 12, ty - 12);
  }
}

/** The belt's rocks: grey tumbling polygons. */
function drawRocks(ctx, state, camera) {
  for (const rock of state.rocks) {
    const x = rock.x - camera.x;
    const y = rock.y - camera.y;
    if (x < -30 || x > VIEW_W + 30 || y < -30 || y > VIEW_H + 30) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.angle);
    ctx.fillStyle = '#8a7a62';
    ctx.beginPath();
    ctx.moveTo(-rock.radius, -rock.radius * 0.5);
    ctx.lineTo(-rock.radius * 0.4, -rock.radius);
    ctx.lineTo(rock.radius, -rock.radius * 0.6);
    ctx.lineTo(rock.radius * 0.8, rock.radius * 0.7);
    ctx.lineTo(-rock.radius * 0.6, rock.radius);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5a4f40';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

/** The discovery banner: big text that lands centre-screen. */
function drawBanner(ctx, state) {
  if (!state.banner) return;
  const age = state.bannerUntil - state.time;
  const alpha = Math.min(1, age);
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(5, 10, 20, 0.72)';
  ctx.fillRect(VIEW_W / 2 - 330, 120, 660, 92);
  ctx.strokeStyle = 'rgba(255, 220, 120, 0.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(VIEW_W / 2 - 330, 120, 660, 92);
  ctx.fillStyle = '#ffe9a0';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(state.banner.title, VIEW_W / 2, 158);
  ctx.fillStyle = '#e8ecff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(state.banner.sub, VIEW_W / 2, 190);
  ctx.globalAlpha = 1;
}

/** Flare warning: the frame edges burn orange while a flare builds. */
function drawFlareTint(ctx, state) {
  const flare = state.flare;
  const warning = flare.warnAt !== 0 && !flare.active;
  if (!warning && !flare.active) return;
  const strength = flare.active ? 0.28 : 0.14 + 0.08 * Math.sin(state.time * 6);
  const gradient = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
  gradient.addColorStop(0, 'rgba(255, 120, 30, 0)');
  gradient.addColorStop(1, `rgba(255, 120, 30, ${strength})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (warning) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('⚠ SOLAR FLARE INCOMING — BRACE ⚠', VIEW_W / 2, 40);
  }
}

/** Draw one frame of the game world. */
export function drawGame(ctx, state) {
  const camera = cameraFor(state);
  drawBackground(ctx, state, camera);
  drawOrbits(ctx, state, camera);
  drawStar(ctx, camera);
  drawRocks(ctx, state, camera);
  for (const world of state.worlds) drawWorld(ctx, state, world, camera);
  drawAnomaliesAndNav(ctx, state, camera);
  drawParticles(ctx, state, camera);
  drawScan(ctx, state, camera);
  drawShip(ctx, state, camera);
  drawFlareTint(ctx, state);
  drawBanner(ctx, state);
}

export { VIEW_W, VIEW_H };
