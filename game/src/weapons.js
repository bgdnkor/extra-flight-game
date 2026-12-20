/**
 * Weapons system: rotary cannon tracers, target lock acquisition (drones & Dreadnought turrets),
 * homing missiles, projectile simulation, and hit resolution.
 */
import { CANVAS_HEIGHT, CANVAS_WIDTH, FLIGHT_CONFIG } from './config.js';
import { applyAircraftDamage } from './physics.js';
import { projectWorldToScreen } from './projection.js';

export function updateTargetLock(gameState, camera, dt) {
  const { enemies, aircraft, world } = gameState;
  const bonus = aircraft.refitBonus || {};
  let bestId = null;
  let bestScore = Infinity;

  const aimX = CANVAS_WIDTH * 0.5 + gameState.aimOffsetX;
  const aimY = CANVAS_HEIGHT * 0.44 + gameState.aimOffsetY;
  const maxRange = FLIGHT_CONFIG.lockRange * (1 + (bonus.radarRange || 0));

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    if (Math.hypot(e.x - aircraft.x, e.y - aircraft.y, e.z - aircraft.z) > maxRange) continue;
    const proj = projectWorldToScreen(camera, e.x, e.y, e.z);
    if (!proj) continue;
    const sd = Math.hypot(proj.x - aimX, proj.y - aimY);
    if (sd < 195 && sd < bestScore) {
      bestScore = sd;
      bestId = e.id;
    }
  }

  // Allow locking onto Aether Dreadnought boss turrets
  if (world.boss && world.boss.alive) {
    const b = world.boss;
    for (let i = 0; i < b.turrets.length; i++) {
      const t = b.turrets[i];
      if (!t.alive) continue;
      const wx = b.x + t.ox;
      const wy = b.y + t.oy;
      const wz = b.z + t.oz;
      if (Math.hypot(wx - aircraft.x, wy - aircraft.y, wz - aircraft.z) > maxRange * 1.2) continue;
      const proj = projectWorldToScreen(camera, wx, wy, wz);
      if (!proj) continue;
      const sd = Math.hypot(proj.x - aimX, proj.y - aimY);
      if (sd < 210 && sd < bestScore) {
        bestScore = sd;
        bestId = t.id;
      }
    }
  }

  const lockRate = (1 + (bonus.lockSpeed || 0)) / FLIGHT_CONFIG.lockTime;
  if (bestId) {
    if (gameState.lockTargetId === bestId) {
      gameState.lockProgress = Math.min(1, gameState.lockProgress + dt * lockRate);
    } else {
      gameState.lockTargetId = bestId;
      gameState.lockProgress = 0.2;
    }
  } else {
    gameState.lockTargetId = null;
    gameState.lockProgress = Math.max(0, gameState.lockProgress - dt * 1.8);
  }
}

export function fireCannonBurst(gameState, events) {
  const { aircraft, projectiles } = gameState;
  if (aircraft.cannonCooldown > 0 || aircraft.ammo < 2) return false;

  const fireRateMult = 1 + (aircraft.refitBonus?.fireRate || 0);
  aircraft.cannonCooldown = FLIGHT_CONFIG.cannonCooldown / fireRateMult;
  aircraft.reloadDelay = FLIGHT_CONFIG.cannonReloadDelay;
  aircraft.ammo = Math.max(0, aircraft.ammo - 2);
  gameState.shotsFired += 2;

  const sinY = Math.sin(aircraft.heading);
  const cosY = Math.cos(aircraft.heading);
  const sinP = Math.sin(aircraft.pitch);
  const cosP = Math.cos(aircraft.pitch);
  const rightX = cosY;
  const rightZ = -sinY;

  const aimYaw = aircraft.heading + gameState.aimOffsetX * 0.00055;
  const aimPitch = aircraft.pitch - gameState.aimOffsetY * 0.00055;
  const dirX = Math.sin(aimYaw) * Math.cos(aimPitch);
  const dirY = Math.sin(aimPitch);
  const dirZ = Math.cos(aimYaw) * Math.cos(aimPitch);
  const boltSpeed = 1680 + aircraft.speed * 0.5;

  for (const side of [-1, 1]) {
    projectiles.push({
      kind: 'cannon',
      x: aircraft.x + rightX * side * 26 + sinY * cosP * 34,
      y: aircraft.y - 4 + sinP * 34,
      z: aircraft.z + rightZ * side * 26 + cosY * cosP * 34,
      vx: dirX * boltSpeed, vy: dirY * boltSpeed, vz: dirZ * boltSpeed,
      life: 1.55, damage: 17, trail: [],
    });
  }

  if (events?.onCannonFire) events.onCannonFire();
  return true;
}

export function launchHomingMissile(gameState, events) {
  const { aircraft, projectiles } = gameState;
  if (aircraft.missileCooldown > 0 || aircraft.missiles <= 0) return false;

  aircraft.missiles -= 1;
  aircraft.missileCooldown = FLIGHT_CONFIG.missileCooldown;
  gameState.shotsFired += 1;

  const sinY = Math.sin(aircraft.heading);
  const cosY = Math.cos(aircraft.heading);
  const sinP = Math.sin(aircraft.pitch);
  const cosP = Math.cos(aircraft.pitch);
  const speed = 1140;

  projectiles.push({
    kind: 'missile',
    x: aircraft.x + sinY * cosP * 40,
    y: aircraft.y - 12 + sinP * 40,
    z: aircraft.z + cosY * cosP * 40,
    vx: sinY * cosP * speed, vy: sinP * speed, vz: cosY * cosP * speed,
    targetId: gameState.lockTargetId,
    life: 4.2, damage: 80, trail: [],
  });

  if (events?.onMissileLaunch) events.onMissileLaunch();
  return true;
}

function resolveTargetPos(gameState, targetId) {
  if (!targetId) return null;
  const enemy = gameState.enemies.find((e) => e.alive && e.id === targetId);
  if (enemy) return enemy;
  const b = gameState.world.boss;
  if (b && b.alive) {
    const t = b.turrets.find((tr) => tr.alive && tr.id === targetId);
    if (t) return { x: b.x + t.ox, y: b.y + t.oy, z: b.z + t.oz };
  }
  return null;
}

export function updateWeaponsAndProjectiles(gameState, dt, events) {
  const { aircraft, projectiles, enemies, enemyBolts, world } = gameState;

  if (aircraft.cannonCooldown > 0) aircraft.cannonCooldown = Math.max(0, aircraft.cannonCooldown - dt);
  if (aircraft.missileCooldown > 0) aircraft.missileCooldown = Math.max(0, aircraft.missileCooldown - dt);

  const regenMult = 1 + (aircraft.refitBonus?.regen || 0);
  if (aircraft.reloadDelay > 0) {
    aircraft.reloadDelay = Math.max(0, aircraft.reloadDelay - dt);
  } else if (aircraft.ammo < aircraft.maxAmmo) {
    aircraft.ammo = Math.min(aircraft.maxAmmo, aircraft.ammo + FLIGHT_CONFIG.cannonReloadRate * regenMult * dt);
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    if (p.life <= 0) {
      projectiles.splice(i, 1);
      continue;
    }

    if (p.kind === 'missile') {
      p.trail.push({ x: p.x, y: p.y, z: p.z });
      if (p.trail.length > 18) p.trail.shift();
      const tgt = resolveTargetPos(gameState, p.targetId);
      if (tgt) {
        const dx = tgt.x - p.x;
        const dy = tgt.y - p.y;
        const dz = tgt.z - p.z;
        const d = Math.hypot(dx, dy, dz) || 1;
        const turn = Math.min(1, dt * 6.5);
        p.vx += ((dx / d) * 1280 - p.vx) * turn;
        p.vy += ((dy / d) * 1280 - p.vy) * turn;
        p.vz += ((dz / d) * 1280 - p.vz) * turn;
      }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;

    let hit = false;
    for (let j = 0; j < enemies.length; j++) {
      const e = enemies[j];
      if (!e.alive) continue;
      if (Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z) < e.spec.radius + (p.kind === 'missile' ? 46 : 34)) {
        e.hp -= p.damage;
        gameState.shotsHit += 1;
        hit = true;
        if (events?.onEnemyHit) events.onEnemyHit(e, p);
        if (e.hp <= 0) {
          e.alive = false;
          gameState.enemiesDown += 1;
          gameState.combo = Math.min(8, gameState.combo + 1);
          gameState.comboTimer = 9.0;
          const pts = Math.round(e.spec.score * gameState.combo * gameState.difficulty.scoreMult);
          gameState.score += pts;
          if (events?.onEnemyDown) events.onEnemyDown(e, pts);
        }
        break;
      }
    }

    // Check hits against Dreadnought boss turrets
    if (!hit && world.boss && world.boss.alive) {
      const b = world.boss;
      for (let j = 0; j < b.turrets.length; j++) {
        const t = b.turrets[j];
        if (!t.alive) continue;
        if (Math.hypot(p.x - (b.x + t.ox), p.y - (b.y + t.oy), p.z - (b.z + t.oz)) < 95) {
          t.hp -= p.damage;
          b.hp = Math.max(0, b.hp - p.damage);
          gameState.shotsHit += 1;
          hit = true;
          if (events?.onEnemyHit) events.onEnemyHit({ hp: t.hp }, p);
          if (t.hp <= 0) {
            t.alive = false;
            gameState.score += 1200;
            if (events?.onBossTurretDown) events.onBossTurretDown(t, b);
          }
          if (b.hp <= 0 || b.turrets.every((tr) => !tr.alive)) {
            b.alive = false;
            b.hp = 0;
            gameState.score += 3500;
            if (events?.onBossDestroyed) events.onBossDestroyed(b);
          }
          break;
        }
      }
    }
    if (hit) projectiles.splice(i, 1);
  }

  for (let i = enemyBolts.length - 1; i >= 0; i--) {
    const b = enemyBolts[i];
    b.life -= dt;
    if (b.life <= 0) {
      enemyBolts.splice(i, 1);
      continue;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (Math.hypot(b.x - aircraft.x, b.y - aircraft.y, b.z - aircraft.z) < 52) {
      applyAircraftDamage(aircraft, b.damage, events);
      enemyBolts.splice(i, 1);
    }
  }
}
