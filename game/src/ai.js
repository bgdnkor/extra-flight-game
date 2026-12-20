/**
 * Hostile drone patrol/attack AI, missile-lock telegraphing,
 * and Aether Dreadnought boss flak/salvo behavior.
 */

export function updateEnemyAI(gameState, dt, events) {
  const { enemies, aircraft, difficulty, enemyBolts, world } = gameState;
  let incomingLock = false;
  let lockSource = null;

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;

    e.phase += e.orbitSpeed * dt;
    e.x = e.anchorX + Math.cos(e.phase) * e.orbitRadius;
    e.z = e.anchorZ + Math.sin(e.phase) * e.orbitRadius;
    e.y = e.anchorY + Math.sin(e.phase * 1.6) * 58;

    const dx = aircraft.x - e.x;
    const dy = aircraft.y - e.y;
    const dz = aircraft.z - e.z;
    const dist = Math.hypot(dx, dy, dz);

    if (dist < 2400 && dist > 180) {
      e.fireTimer -= dt * difficulty.enemyFireRate;
      if (e.fireTimer <= 0.72 && e.fireTimer > 0) {
        e.telegraph = 1 - e.fireTimer / 0.72;
        incomingLock = true;
        lockSource = e;
      } else if (e.fireTimer <= 0) {
        e.telegraph = 0;
        e.fireTimer = 2.6 + ((i * 0.43) % 1.4);
        const speed = 780;
        enemyBolts.push({
          x: e.x, y: e.y, z: e.z,
          vx: (dx / dist) * speed, vy: (dy / dist) * speed, vz: (dz / dist) * speed,
          life: 3.1, damage: difficulty.enemyDamage,
        });
        if (events?.onEnemyFire) events.onEnemyFire(e);
      } else {
        e.telegraph = 0;
      }
    } else {
      e.telegraph = 0;
    }
  }

  // Aether Dreadnought boss patrol & flak barrage in Tempest Archipelago
  const boss = world.boss;
  if (boss && boss.alive) {
    boss.phase += dt * 0.24;
    boss.x = boss.anchorX + Math.sin(boss.phase) * 320;
    boss.z = boss.anchorZ + Math.cos(boss.phase * 0.7) * 240;
    boss.y = boss.anchorY + Math.sin(boss.phase * 1.3) * 42;

    const dist = Math.hypot(aircraft.x - boss.x, aircraft.y - boss.y, aircraft.z - boss.z);
    if (dist < 3200) {
      boss.flakTimer -= dt * difficulty.enemyFireRate;
      if (boss.flakTimer <= 0) {
        boss.flakTimer = 1.65;
        if (events?.onFlakBurst) {
          events.onFlakBurst(
            aircraft.x + Math.sin(aircraft.heading) * 460 + (Math.sin(boss.phase * 9) * 180),
            aircraft.y + Math.cos(boss.phase * 7) * 90,
            aircraft.z + Math.cos(aircraft.heading) * 460
          );
        }
      }
    }
  }

  telegraphMissileLock(gameState, incomingLock, lockSource);
}

export function telegraphMissileLock(gameState, active, sourceEnemy) {
  gameState.incomingLock = active;
  gameState.lockThreatId = sourceEnemy ? sourceEnemy.id : null;
}
