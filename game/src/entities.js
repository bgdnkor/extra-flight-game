/**
 * World entities: target rings, hostile drones, pickups, collision/scoring resolution,
 * and 3D world rendering for glowing rings and pickups.
 */
import { ENEMY_TYPES, clamp } from './config.js';
import { projectWorldToScreen } from './projection.js';

export function createEnemiesFromWorld(world) {
  return world.enemySpawns.map((sp) => {
    const spec = ENEMY_TYPES[sp.type] || ENEMY_TYPES.scout;
    return {
      id: sp.id,
      type: sp.type,
      spec,
      anchorX: sp.anchorX,
      anchorY: sp.anchorY,
      anchorZ: sp.anchorZ,
      x: sp.anchorX + Math.cos(sp.phase) * sp.orbitRadius,
      y: sp.anchorY,
      z: sp.anchorZ + Math.sin(sp.phase) * sp.orbitRadius,
      orbitRadius: sp.orbitRadius,
      orbitSpeed: sp.orbitSpeed,
      phase: sp.phase,
      hp: spec.hp,
      maxHp: spec.hp,
      alive: true,
      fireTimer: 1.8 + (sp.phase % 2.2),
      telegraph: 0,
    };
  });
}

export function resolveRingPass(gameState, events) {
  const { world, aircraft } = gameState;
  const idx = gameState.ringsCleared;
  if (idx >= world.rings.length) return false;

  const ring = world.rings[idx];
  const dx = aircraft.x - ring.x;
  const dy = aircraft.y - ring.y;
  const dz = aircraft.z - ring.z;
  const dist = Math.hypot(dx, dy, dz);

  if (dist < ring.radius + 58) {
    ring.cleared = true;
    gameState.ringsCleared += 1;
    gameState.combo = Math.min(8, gameState.combo + 1);
    gameState.comboTimer = 9.0;
    const bonus = Math.round(400 * gameState.combo * gameState.difficulty.scoreMult);
    gameState.score += bonus;
    aircraft.boost = Math.min(100, aircraft.boost + 24);

    if (events?.onRingCleared) {
      events.onRingCleared(ring, bonus, gameState.ringsCleared, world.rings.length);
    }
    return true;
  }
  return false;
}

export function resolvePickups(gameState, events) {
  const { world, aircraft } = gameState;
  for (let i = 0; i < world.pickups.length; i++) {
    const p = world.pickups[i];
    if (p.collected) continue;
    const dist = Math.hypot(aircraft.x - p.x, aircraft.y - p.y, aircraft.z - p.z);
    if (dist < p.radius + 55) {
      p.collected = true;
      if (p.kind === 'shield') {
        aircraft.shield = Math.min(aircraft.maxShield, aircraft.shield + 35);
      } else {
        aircraft.missiles = Math.min(12, aircraft.missiles + 2);
      }
      gameState.score += 150;
      if (events?.onPickup) events.onPickup(p);
    }
  }
}

export function computeMissionRank(gameState) {
  const ringRatio = gameState.ringsCleared / gameState.world.rings.length;
  const enemyRatio = gameState.enemies.length > 0 ? gameState.enemiesDown / gameState.enemies.length : 1;
  const hullRatio = gameState.aircraft.hull / gameState.aircraft.maxHull;
  const total = ringRatio * 45 + enemyRatio * 35 + hullRatio * 20;
  if (total >= 86) return 'S';
  if (total >= 70) return 'A';
  if (total >= 52) return 'B';
  return 'C';
}

export function drawTargetRing(ctx, ring, camera, isNext, time) {
  const center = projectWorldToScreen(camera, ring.x, ring.y, ring.z);
  if (!center || center.depth > 6200) return;

  const radPx = clamp(ring.radius * center.scale, 10, 260);
  const pulse = 0.86 + 0.14 * Math.sin(time * 5.2 + ring.pulsePhase);
  const mainColor = isNext ? '#56f5eb' : '#ffbe4f';
  const glowColor = isNext ? 'rgba(72, 245, 232, 0.36)' : 'rgba(255, 190, 79, 0.24)';

  ctx.save();
  ctx.translate(center.x, center.y);

  // Outer radiant halo
  const halo = ctx.createRadialGradient(0, 0, radPx * 0.72, 0, 0, radPx * 1.28);
  halo.addColorStop(0, 'rgba(86, 245, 235, 0)');
  halo.addColorStop(0.55, glowColor);
  halo.addColorStop(1, 'rgba(86, 245, 235, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, radPx * 1.28, 0, Math.PI * 2);
  ctx.fill();

  // Main hexagonal-circular energy ring
  ctx.strokeStyle = mainColor;
  ctx.lineWidth = clamp(radPx * 0.11, 2.5, 14) * pulse;
  ctx.beginPath();
  ctx.arc(0, 0, radPx, 0, Math.PI * 2);
  ctx.stroke();

  // Inner bright rim
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = clamp(radPx * 0.032, 1.2, 4);
  ctx.beginPath();
  ctx.arc(0, 0, radPx * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating directional chevrons on the active next ring
  if (isNext && radPx > 24) {
    ctx.rotate(time * 0.75);
    ctx.strokeStyle = '#ffd966';
    ctx.lineWidth = clamp(radPx * 0.045, 2, 5.5);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(0, 0, radPx * 1.12, a - 0.18, a + 0.18);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function drawPickupOrb(ctx, pickup, camera, time) {
  if (pickup.collected) return;
  const proj = projectWorldToScreen(camera, pickup.x, pickup.y + Math.sin(time * 3.4) * 14, pickup.z);
  if (!proj || proj.depth > 3800) return;

  const r = clamp(proj.scale * 36, 4, 24);
  const color = pickup.kind === 'shield' ? '#4df2d6' : '#ffbe4f';
  ctx.save();
  ctx.translate(proj.x, proj.y);
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.85, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.85, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}
