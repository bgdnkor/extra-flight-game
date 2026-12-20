/**
 * Deterministic v2 showcase screenshot states via URL query params:
 *   ?shot=play&seed=42    -> Sunspire Canyon Chase View (arches, waterfall, ring, missile lock)
 *   ?shot=boss&seed=42    -> Tempest Archipelago Storm Night Boss (rain, lightning, lighthouses, flak, Dreadnought)
 *   ?shot=cockpit&seed=42 -> Caldera Front Cockpit View ILS Final Approach (PAPI runway, pitch ladder, GEAR DOWN, FLAPS FULL)
 *   ?shot=title&seed=42   -> Hangar & Campaign Select (4 airframes, 3 biomes, 9 refits)
 */
import { AIRFRAMES, DEFAULT_SEED } from './config.js';
import { buildCanyonWorld } from './world.js';
import { createPlayerAircraft } from './aircraft.js';
import { createEnemiesFromWorld } from './entities.js';
import { spawnFlakBurst } from './particles.js';

export function parseShotParams(search = window.location.search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  const seedRaw = Number.parseInt(params.get('seed') || '', 10);
  const seed = Number.isFinite(seedRaw) ? seedRaw : DEFAULT_SEED;
  return { shot, seed };
}

export function applyShotState(gameState, shot) {
  const biomeId = shot === 'boss' ? 'tempest' : shot === 'cockpit' ? 'caldera' : 'sunspire';
  const af = shot === 'boss' ? AIRFRAMES[3] : AIRFRAMES[0];

  gameState.biomeIndex = biomeId === 'tempest' ? 1 : biomeId === 'caldera' ? 2 : 0;
  gameState.world = buildCanyonWorld(gameState.seed, gameState.difficulty, biomeId);
  gameState.aircraft = createPlayerAircraft(gameState.world, gameState.difficulty, af, gameState.equippedRefits);
  gameState.enemies = createEnemiesFromWorld(gameState.world);
  gameState.projectiles = [];
  gameState.enemyBolts = [];
  gameState.particles.flaks = [];
  gameState.particles.sparks = [];

  const { world, aircraft, enemies, projectiles } = gameState;
  const hdg = (118 * Math.PI) / 180;
  const pSin = Math.sin(hdg);
  const pCos = Math.cos(hdg);
  const pRightX = pCos;
  const pRightZ = -pSin;

  aircraft.heading = hdg;
  aircraft.time = 14.2;

  if (shot === 'title') {
    const wp = world.waypoints[2];
    aircraft.x = wp.x;
    aircraft.y = 1220;
    aircraft.z = wp.z;
    aircraft.speed = 640;
    aircraft.roll = -0.18;
    gameState.screen = 'title';
    gameState.cameraMode = 'chase';
    return;
  }

  if (shot === 'play') {
    const wp = world.waypoints[3];
    for (let i = 0; i < 3; i++) world.rings[i].cleared = true;
    aircraft.x = wp.x - pSin * 690 - pRightX * 36;
    aircraft.y = 1240;
    aircraft.z = wp.z - pCos * 690 - pRightZ * 36;
    aircraft.pitch = -0.05;
    aircraft.roll = -0.24;
    aircraft.speed = 640;
    aircraft.boost = 78;
    aircraft.boosting = true;
    aircraft.hull = 88;
    aircraft.shield = 74;
    aircraft.ammo = 196;
    aircraft.missiles = 6;
    aircraft.aoa = 3.4;
    aircraft.gForce = 1.6;

    // Frame Ring 4, sculpted rock arch, waterfall, and cliff runway down the canyon
    world.rings[3].x = aircraft.x + pSin * 760 + pRightX * 18;
    world.rings[3].y = 1140;
    world.rings[3].z = aircraft.z + pCos * 760 + pRightZ * 18;
    world.rings[4].x = aircraft.x + pSin * 1720 - pRightX * 105;
    world.rings[4].y = 1040;
    world.rings[4].z = aircraft.z + pCos * 1720 - pRightZ * 105;
    if (world.arches[0]) {
      world.arches[0].x = aircraft.x + pSin * 1360;
      world.arches[0].z = aircraft.z + pCos * 1360;
      world.arches[0].heading = hdg;
      world.arches[0].span = 960;
      world.arches[0].height = 1480;
    }
    if (world.waterfalls[0]) {
      world.waterfalls[0].x = aircraft.x + pSin * 1120 - pRightX * 370;
      world.waterfalls[0].z = aircraft.z + pCos * 1120 - pRightZ * 370;
      world.waterfalls[0].topY = 960;
      world.waterfalls[0].width = 88;
    }
    world.runway.x = aircraft.x + pSin * 3350 + pRightX * 150;
    world.runway.y = 520;
    world.runway.z = aircraft.z + pCos * 3350 + pRightZ * 150;
    world.runway.heading = hdg;

    for (let k = 0; k < world.pickups.length; k++) world.pickups[k].collected = true;
    enemies[0].alive = false;
    enemies[1].alive = false;
    const locked = enemies[2];
    locked.x = aircraft.x + pSin * 1180 + pRightX * 225;
    locked.y = 1285;
    locked.z = aircraft.z + pCos * 1180 + pRightZ * 225;
    for (let j = 3; j < enemies.length; j++) {
      const side = j % 2 === 0 ? 1 : -1;
      enemies[j].x = aircraft.x + pSin * (2250 + (j - 3) * 480) + pRightX * side * 620;
      enemies[j].y = 1180;
      enemies[j].z = aircraft.z + pCos * (2250 + (j - 3) * 480) + pRightZ * side * 620;
    }

    gameState.lockTargetId = locked.id;
    gameState.lockProgress = 1.0;
    addShowcaseMissile(projectiles, aircraft, locked.x, locked.y, locked.z, pSin, pCos, pRightX, pRightZ, locked.id);

    gameState.screen = 'play';
    gameState.cameraMode = 'chase';
    gameState.ringsCleared = 3;
    gameState.enemiesDown = 2;
    gameState.score = 4850;
    gameState.combo = 3;
    gameState.timeLeft = 89;
    return;
  }

  if (shot === 'boss') {
    const wp = world.waypoints[4];
    // Clear all rings during the Dreadnought boss showcase so no rings overlap the battleship
    for (let i = 0; i < world.rings.length; i++) world.rings[i].cleared = true;
    aircraft.x = wp.x - pSin * 960;
    aircraft.y = 1120;
    aircraft.z = wp.z - pCos * 960;
    aircraft.pitch = 0.03;
    aircraft.roll = 0.22;
    aircraft.speed = 710;
    aircraft.boost = 64;
    aircraft.boosting = true;
    aircraft.hull = 76;
    aircraft.shield = 62;
    aircraft.ammo = 168;
    aircraft.missiles = 5;
    aircraft.aoa = 4.2;
    aircraft.gForce = 2.1;

    // Position massive Aether Dreadnought ahead in storm night
    const boss = world.boss;
    boss.x = aircraft.x + pSin * 1180 + pRightX * 40;
    boss.y = 1230;
    boss.z = aircraft.z + pCos * 1180 + pRightZ * 40;
    boss.hp = 420;
    boss.turrets[0].alive = false;

    // Frame two glowing storm lighthouses on flanking islands
    if (world.lighthouses[0]) {
      world.lighthouses[0].x = aircraft.x + pSin * 1650 - pRightX * 680;
      world.lighthouses[0].z = aircraft.z + pCos * 1650 - pRightZ * 680;
      world.lighthouses[0].baseY = 240;
    }
    if (world.lighthouses[1]) {
      world.lighthouses[1].x = aircraft.x + pSin * 1950 + pRightX * 720;
      world.lighthouses[1].z = aircraft.z + pCos * 1950 + pRightZ * 720;
      world.lighthouses[1].baseY = 210;
    }

    // Spawn dramatic anti-air flak bursts & lightning flash
    spawnFlakBurst(gameState.particles, aircraft.x + pSin * 820 - pRightX * 260, 1260, aircraft.z + pCos * 820 - pRightZ * 260, 96);
    spawnFlakBurst(gameState.particles, aircraft.x + pSin * 950 + pRightX * 310, 1140, aircraft.z + pCos * 950 + pRightZ * 310, 88);
    spawnFlakBurst(gameState.particles, aircraft.x + pSin * 1400 - pRightX * 140, 1340, aircraft.z + pCos * 1400 - pRightZ * 140, 105);

    for (let i = 0; i < enemies.length; i++) enemies[i].alive = i >= 4;
    gameState.lightningFlash = 0.85;
    gameState.lockTargetId = boss.turrets[2].id;
    gameState.lockProgress = 1.0;
    addShowcaseMissile(projectiles, aircraft, boss.x + boss.turrets[2].ox, boss.y + boss.turrets[2].oy, boss.z + boss.turrets[2].oz, pSin, pCos, pRightX, pRightZ, boss.turrets[2].id);

    gameState.screen = 'play';
    gameState.cameraMode = 'chase';
    gameState.ringsCleared = world.rings.length;
    gameState.enemiesDown = 4;
    gameState.score = 11420;
    gameState.combo = 5;
    gameState.timeLeft = 64;
    return;
  }

  if (shot === 'cockpit') {
    for (let i = 0; i < world.rings.length; i++) world.rings[i].cleared = true;
    const rw = world.runway;
    rw.heading = hdg;
    rw.y = 260;
    rw.x = 6400;
    rw.z = 3400;

    // Place aircraft cleanly on 3-degree ILS final approach 1,450 units from runway threshold
    aircraft.x = rw.x - pSin * 1680 - pRightX * 18;
    aircraft.y = 680;
    aircraft.z = rw.z - pCos * 1680 - pRightZ * 18;
    aircraft.pitch = -0.065;
    aircraft.roll = -0.04;
    aircraft.speed = 275;
    aircraft.boost = 92;
    aircraft.boosting = false;
    aircraft.gearDown = true;
    aircraft.flaps = 2; // FULL
    aircraft.vsiFpm = -340;
    aircraft.aoa = 5.6;
    aircraft.gForce = 1.0;
    aircraft.ilsActive = true;
    aircraft.ilsHoriz = -0.06;
    aircraft.ilsVert = 0.04; // 2 white, 2 red PAPI = perfect glideslope!
    aircraft.hull = 94;
    aircraft.shield = 100;
    aircraft.ammo = 212;
    aircraft.missiles = 4;

    // Place glowing magma streams and flanking volcanic spires along the approach corridor
    if (world.magmaStreams[0]) {
      world.magmaStreams[0].x = aircraft.x + pSin * 960 - pRightX * 380;
      world.magmaStreams[0].z = aircraft.z + pCos * 960 - pRightZ * 380;
      world.magmaStreams[0].width = 95;
    }
    if (world.magmaStreams[1]) {
      world.magmaStreams[1].x = aircraft.x + pSin * 1020 + pRightX * 410;
      world.magmaStreams[1].z = aircraft.z + pCos * 1020 + pRightZ * 410;
      world.magmaStreams[1].width = 95;
    }
    if (world.mesas[0] && world.mesas[1]) {
      world.mesas[0].x = aircraft.x + pSin * 1450 - pRightX * 680;
      world.mesas[0].z = aircraft.z + pCos * 1450 - pRightZ * 680;
      world.mesas[0].height = 920;
      world.mesas[0].spire = true;
      world.mesas[1].x = aircraft.x + pSin * 1520 + pRightX * 720;
      world.mesas[1].z = aircraft.z + pCos * 1520 + pRightZ * 720;
      world.mesas[1].height = 880;
      world.mesas[1].spire = true;
    }

    for (let i = 0; i < enemies.length; i++) enemies[i].alive = false;
    gameState.screen = 'play';
    gameState.cameraMode = 'cockpit';
    gameState.ringsCleared = world.rings.length;
    gameState.enemiesDown = enemies.length;
    gameState.score = 16280;
    gameState.combo = 4;
    gameState.timeLeft = 48;
  }
}

function addShowcaseMissile(projectiles, aircraft, tx, ty, tz, pSin, pCos, pRightX, pRightZ, targetId) {
  const trail = [];
  for (let k = 0; k < 14; k++) {
    const f = k / 14;
    const curve = Math.sin(f * Math.PI) * 85;
    trail.push({
      x: aircraft.x + (tx - aircraft.x) * (0.12 + f * 0.68) + pRightX * curve,
      y: aircraft.y - 16 + (ty - aircraft.y) * (0.12 + f * 0.68) - Math.sin(f * Math.PI) * 20,
      z: aircraft.z + (tz - aircraft.z) * (0.12 + f * 0.68) + pRightZ * curve,
    });
  }
  const tip = trail[trail.length - 1];
  projectiles.push({
    kind: 'missile',
    x: tip.x, y: tip.y, z: tip.z,
    vx: pSin * 1100, vy: 40, vz: pCos * 1100,
    targetId, life: 2.5, damage: 80, trail,
  });
}
