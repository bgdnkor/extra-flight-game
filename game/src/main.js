/**
 * SKYLANCER: Aether Run v2 — Main bootstrap, multi-biome campaign loop, and window.__SKYLANCER__ API.
 */
import { AIRFRAMES, BIOMES, CANVAS_WIDTH, DIFFICULTIES, FLAP_LABELS, REFITS, normalizeAngleDeg } from './config.js';
import { buildCanyonWorld } from './world.js';
import { createCameraFromAircraft } from './projection.js';
import { createPlayerAircraft } from './aircraft.js';
import { updateFlightPhysics } from './physics.js';
import { createEnemiesFromWorld, resolvePickups, resolveRingPass } from './entities.js';
import { updateEnemyAI } from './ai.js';
import { fireCannonBurst, launchHomingMissile, updateTargetLock, updateWeaponsAndProjectiles } from './weapons.js';
import { createParticleSystem, seedVictoryConfetti, spawnExplosion, spawnFlakBurst, spawnHitSparks, spawnScorePopup, updateParticles } from './particles.js';
import { renderGameFrame } from './renderer.js';
import { createAudioEngine } from './audio.js';
import { createInputController } from './input.js';
import { applyShotState, parseShotParams } from './shots.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const audio = createAudioEngine();
const { shot: shotParam, seed: initialSeed } = parseShotParams();

let airframeIndex = 0;
let biomeIndex = 0;
let difficultyIndex = 1;
let credits = 1200;
let equippedRefits = ['ribs', 'ils', 'cluster'];
let isStaticShot = false;
let stallBeepCooldown = 0;

let gameState = createSessionState(initialSeed, 'title');

function createSessionState(seed, screen) {
  const difficulty = DIFFICULTIES[difficultyIndex];
  const biome = BIOMES[biomeIndex];
  const airframe = AIRFRAMES[airframeIndex];
  const world = buildCanyonWorld(seed, difficulty, biome.id);
  const aircraft = createPlayerAircraft(world, difficulty, airframe, equippedRefits);
  const enemies = createEnemiesFromWorld(world);

  return {
    screen,
    seed,
    airframeIndex,
    biomeIndex,
    difficultyIndex,
    difficulty,
    credits,
    equippedRefits: [...equippedRefits],
    cameraMode: 'chase',
    world,
    aircraft,
    enemies,
    projectiles: [],
    enemyBolts: [],
    particles: createParticleSystem(),
    score: 0,
    combo: 1,
    comboTimer: 0,
    ringsCleared: 0,
    enemiesDown: 0,
    shotsFired: 0,
    shotsHit: 0,
    timeLeft: difficulty.timer,
    lockTargetId: null,
    lockProgress: 0,
    incomingLock: false,
    lockThreatId: null,
    aimOffsetX: 0,
    aimOffsetY: 0,
    cameraShake: 0,
    lightningFlash: 0,
    lightningTimer: 3.5,
    paused: false,
    hangarOpen: false,
    defeatReason: '',
    landingSummary: '',
  };
}

function startSortie() {
  isStaticShot = false;
  gameState = createSessionState(initialSeed, 'play');
  input.reset();
  audio.playUiClick();
}

function returnToTitle() {
  isStaticShot = false;
  gameState = createSessionState(initialSeed, 'title');
  input.reset();
  audio.playUiClick();
}

function toggleRefit(index) {
  const refit = REFITS[index];
  if (!refit) return;
  const pos = equippedRefits.indexOf(refit.id);
  if (pos >= 0) {
    equippedRefits.splice(pos, 1);
    credits += refit.cost;
  } else if (credits >= refit.cost) {
    credits -= refit.cost;
    equippedRefits.push(refit.id);
  }
  gameState.credits = credits;
  gameState.equippedRefits = [...equippedRefits];
  audio.playUiClick();
}

const input = createInputController(canvas, {
  getScreen: () => gameState.screen,
  isHangarOpen: () => Boolean(gameState.hangarOpen),
  onToggleHangar: () => {
    if (gameState.screen === 'title') {
      gameState.hangarOpen = !gameState.hangarOpen;
      audio.playUiClick();
    }
  },
  onUserGesture: () => audio.unlock(),
  onTogglePause: () => {
    if (gameState.screen === 'play') {
      gameState.paused = !gameState.paused;
      audio.playUiClick();
    }
  },
  onToggleMute: () => { audio.toggleMute(); },
  onToggleCamera: () => {
    if (gameState.screen === 'play') {
      gameState.cameraMode = gameState.cameraMode === 'chase' ? 'cockpit' : 'chase';
      audio.playUiClick();
    }
  },
  onToggleGear: () => {
    if (gameState.screen === 'play') {
      gameState.aircraft.gearDown = !gameState.aircraft.gearDown;
      spawnScorePopup(gameState.particles, `GEAR ${gameState.aircraft.gearDown ? 'DOWN' : 'UP'}`, CANVAS_WIDTH * 0.5, 220, '#56f59e');
      audio.playUiClick();
    }
  },
  onCycleFlaps: () => {
    if (gameState.screen === 'play') {
      gameState.aircraft.flaps = (gameState.aircraft.flaps + 1) % 3;
      spawnScorePopup(gameState.particles, `FLAPS ${FLAP_LABELS[gameState.aircraft.flaps]}`, CANVAS_WIDTH * 0.5, 220, '#58f2e8');
      audio.playUiClick();
    }
  },
  onCycleBiome: () => {
    biomeIndex = (biomeIndex + 1) % BIOMES.length;
    gameState = createSessionState(initialSeed, 'title');
    audio.playUiClick();
  },
  onCycleAirframe: (delta) => {
    airframeIndex = (airframeIndex + delta + AIRFRAMES.length) % AIRFRAMES.length;
    gameState.airframeIndex = airframeIndex;
    audio.playUiClick();
  },
  onFireMissile: () => {
    if (gameState.screen === 'play' && !gameState.paused) {
      launchHomingMissile(gameState, { onMissileLaunch: () => audio.playMissile() });
    }
  },
  onRestart: () => { if (gameState.screen !== 'title') startSortie(); },
  onReturnTitle: () => { returnToTitle(); },
  onConfirm: () => {
    if (gameState.screen === 'title' || gameState.screen === 'victory' || gameState.screen === 'defeat') startSortie();
  },
  onUiButton: (btn) => {
    if (btn.id === 'airframe-next') {
      airframeIndex = (airframeIndex + 1) % AIRFRAMES.length;
      gameState.airframeIndex = airframeIndex;
      audio.playUiClick();
    } else if (btn.id === 'biome-next') {
      biomeIndex = (biomeIndex + 1) % BIOMES.length;
      gameState = createSessionState(initialSeed, 'title');
      audio.playUiClick();
    } else if (btn.id === 'hangar-toggle' || btn.id === 'hangar-close') {
      gameState.hangarOpen = !gameState.hangarOpen;
      audio.playUiClick();
    } else if (btn.id.startsWith('refit-')) {
      toggleRefit(btn.index);
    } else if (btn.id === 'launch' || btn.id === 'retry') {
      startSortie();
    } else if (btn.id === 'title') {
      returnToTitle();
    }
  },
});

const simEvents = {
  onRingCleared: (_ring, bonus, cleared, total) => {
    audio.playRingChime();
    spawnScorePopup(gameState.particles, `+${bonus} RING ${cleared}/${total}`, CANVAS_WIDTH * 0.5, 220, '#58f2e8');
  },
  onPickup: (pickup) => {
    audio.playRingChime();
    spawnScorePopup(gameState.particles, pickup.kind === 'shield' ? '+35 SHIELD' : '+2 MISSILES', CANVAS_WIDTH * 0.5, 255, '#ffd966');
  },
  onCannonFire: () => audio.playCannon(),
  onEnemyHit: (enemy, proj) => {
    spawnHitSparks(gameState.particles, proj.x, proj.y, proj.z);
    if (enemy.hp > 0) audio.playHit();
  },
  onEnemyDown: (enemy, pts) => {
    audio.playExplosion();
    spawnExplosion(gameState.particles, enemy.x, enemy.y, enemy.z, 28);
    spawnScorePopup(gameState.particles, `+${pts} ${enemy.spec.name} DOWN`, CANVAS_WIDTH * 0.5, 245, '#ffbe4f');
    gameState.cameraShake = 0.55;
  },
  onBossTurretDown: (turret, boss) => {
    audio.playExplosion();
    spawnExplosion(gameState.particles, boss.x + turret.ox, boss.y + turret.oy, boss.z + turret.oz, 36);
    spawnScorePopup(gameState.particles, `+1200 ${turret.label} DESTROYED`, CANVAS_WIDTH * 0.5, 225, '#ffbe4f');
    gameState.cameraShake = 0.85;
  },
  onBossDestroyed: (boss) => {
    audio.playExplosion();
    spawnExplosion(gameState.particles, boss.x, boss.y, boss.z, 64);
    spawnScorePopup(gameState.particles, '+3500 DREADNOUGHT DESTROYED!', CANVAS_WIDTH * 0.5, 200, '#ffd966');
    gameState.cameraShake = 1.2;
  },
  onFlakBurst: (wx, wy, wz) => {
    spawnFlakBurst(gameState.particles, wx, wy, wz, 96);
    audio.playHit();
  },
  onStall: () => {
    if (stallBeepCooldown <= 0) {
      audio.playStallHorn();
      stallBeepCooldown = 0.45;
    }
  },
  onHit: (_dmg, destroyed) => {
    audio.playHit();
    gameState.cameraShake = 0.7;
    if (destroyed) triggerDefeat('HULL BREACHED — AIRCRAFT DESTROYED');
  },
  onRunwayApproach: (fpm, grade) => {
    if (gameState.ringsCleared >= gameState.world.rings.length) {
      audio.playTouchdownChirp();
      gameState.landingSummary = `TOUCHDOWN ${fpm} FPM (${grade}) · +${Math.round(gameState.score * 0.15)} CR`;
      triggerVictory();
    }
  },
};

function triggerVictory() {
  if (gameState.screen !== 'play') return;
  gameState.score += Math.round((1500 + gameState.timeLeft * 25) * gameState.difficulty.scoreMult);
  credits += Math.round(gameState.score * 0.15);
  gameState.credits = credits;
  gameState.screen = 'victory';
  seedVictoryConfetti(gameState.particles, 72);
  audio.playRingChime();
}

function triggerDefeat(reason) {
  if (gameState.screen !== 'play') return;
  gameState.screen = 'defeat';
  gameState.defeatReason = reason;
  audio.playExplosion();
}

function stepSimulation(dt) {
  if (isStaticShot) return;

  if (gameState.screen === 'title') {
    gameState.aircraft.time += dt;
    gameState.aircraft.heading += dt * 0.045;
    gameState.aircraft.x += Math.sin(gameState.aircraft.heading) * 75 * dt;
    gameState.aircraft.z += Math.cos(gameState.aircraft.heading) * 75 * dt;
    audio.updateEngineHum(false, 0, false);
    return;
  }

  if (gameState.screen === 'victory' || gameState.screen === 'defeat') {
    updateParticles(gameState.particles, dt, gameState.screen === 'victory');
    audio.updateEngineHum(false, 0, false);
    return;
  }

  if (gameState.paused) {
    audio.updateEngineHum(false, 0, false);
    return;
  }

  if (stallBeepCooldown > 0) stallBeepCooldown -= dt;
  const ctrl = input.getState();
  gameState.aimOffsetX = ctrl.aimOffsetX;
  gameState.aimOffsetY = ctrl.aimOffsetY;
  if (gameState.cameraShake > 0) gameState.cameraShake = Math.max(0, gameState.cameraShake - dt * 2.2);

  // Storm lightning cadence in Tempest Archipelago
  if (gameState.world.biome.storm) {
    gameState.lightningTimer -= dt;
    if (gameState.lightningTimer <= 0) {
      gameState.lightningFlash = 1.0;
      gameState.lightningTimer = 4.2 + ((gameState.aircraft.time * 1.7) % 3.4);
      audio.playThunder();
    }
    if (gameState.lightningFlash > 0) gameState.lightningFlash = Math.max(0, gameState.lightningFlash - dt * 2.4);
  }

  updateFlightPhysics(gameState.aircraft, ctrl, gameState.world, dt, simEvents);
  if (gameState.screen !== 'play') return;

  const camera = createCameraFromAircraft(gameState.aircraft, gameState.cameraShake, gameState.cameraMode);
  const prevLock = gameState.lockProgress;
  updateTargetLock(gameState, camera, dt);
  if (prevLock < 0.99 && gameState.lockProgress >= 0.99) audio.playLockTone();

  if (ctrl.fireCannon) fireCannonBurst(gameState, simEvents);

  updateEnemyAI(gameState, dt, simEvents);
  updateWeaponsAndProjectiles(gameState, dt, simEvents);
  resolveRingPass(gameState, simEvents);
  resolvePickups(gameState, simEvents);
  updateParticles(gameState.particles, dt, false);

  if (gameState.comboTimer > 0) {
    gameState.comboTimer -= dt;
    if (gameState.comboTimer <= 0) gameState.combo = 1;
  }

  gameState.timeLeft = Math.max(0, gameState.timeLeft - dt);
  if (gameState.timeLeft <= 0) triggerDefeat('MISSION TIMER EXPIRED');

  const bossDone = !gameState.world.boss || !gameState.world.boss.alive;
  if (bossDone && gameState.ringsCleared >= gameState.world.rings.length && gameState.enemiesDown >= gameState.enemies.length) {
    triggerVictory();
  }

  audio.updateEngineHum(true, gameState.aircraft.speed, gameState.aircraft.boosting);
}

window.__SKYLANCER__ = {
  getState() {
    const a = gameState.aircraft;
    return {
      screen: gameState.screen,
      score: Math.round(gameState.score),
      hull: Math.round(a.hull),
      shield: Math.round(a.shield),
      altitude: Math.round(a.y),
      speed: Math.round(a.speed),
      heading: Math.round(normalizeAngleDeg((a.heading * 180) / Math.PI) * 10) / 10,
      boost: Math.round(a.boost),
      ammo: Math.floor(a.ammo),
      missiles: a.missiles,
      ringsCleared: gameState.ringsCleared,
      enemiesDown: gameState.enemiesDown,
      paused: gameState.paused,
      muted: audio.isMuted(),
      cameraMode: gameState.cameraMode,
      biome: gameState.world.biome.id,
      airframe: a.airframe.id,
      gearDown: a.gearDown,
      flaps: FLAP_LABELS[a.flaps],
    };
  },
};

if (shotParam && ['play', 'boss', 'cockpit', 'title', 'victory', 'defeat'].includes(shotParam)) {
  isStaticShot = true;
  applyShotState(gameState, shotParam);
  renderGameFrame(ctx, gameState);
} else {
  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    stepSimulation(dt);
    renderGameFrame(ctx, gameState);
    requestAnimationFrame(frame);
  }
  renderGameFrame(ctx, gameState);
  requestAnimationFrame(frame);
}
