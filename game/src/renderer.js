/**
 * Main Canvas 2D renderer for SKYLANCER: Aether Run v2:
 * Chase & Cockpit views, Storm Rain, Dreadnought Boss, Hangar/Campaign Title Screen, Pause & Debrief Modals.
 */
import { AIRFRAMES, BIOMES, CANVAS_HEIGHT, CANVAS_WIDTH, PALETTE, REFITS, clamp } from './config.js';
import { createCameraFromAircraft, projectWorldToScreen } from './projection.js';
import { renderCanyonTerrain, renderStormRain } from './terrain.js';
import { drawAircraftSilhouette, drawDreadnoughtBoss, drawDroneSilhouette, drawMissileMesh } from './aircraft.js';
import { computeMissionRank, drawPickupOrb, drawTargetRing } from './entities.js';
import { renderConfetti, renderScreenPopups, renderWorldParticles } from './particles.js';
import { renderFlightHUD } from './hud.js';

export function getUiButtons(screen, hangarOpen = false) {
  if (screen === 'title') {
    const btns = [];
    // Single sleek compact selector bar: Airframe pill, Biome pill, [H] Hangar Refits toggle
    const barY = 478;
    const barH = 48;
    btns.push({ id: 'airframe-next', x: 244, y: barY, w: 256, h: barH });
    btns.push({ id: 'biome-next', x: 516, y: barY, w: 264, h: barH });
    btns.push({ id: 'hangar-toggle', x: 796, y: barY, w: 240, h: barH });
    btns.push({ id: 'launch', x: CANVAS_WIDTH * 0.5 - 175, y: 548, w: 350, h: 60 });

    if (hangarOpen) {
      const rw = 196;
      const rh = 64;
      const gx = (CANVAS_WIDTH - (rw * 3 + 32)) * 0.5;
      const gy = 224;
      for (let i = 0; i < 9; i++) {
        btns.push({ id: `refit-${i}`, x: gx + (i % 3) * (rw + 16), y: gy + Math.floor(i / 3) * (rh + 14), w: rw, h: rh, index: i });
      }
      btns.push({ id: 'hangar-close', x: CANVAS_WIDTH * 0.5 - 95, y: 468, w: 190, h: 40 });
    }
    return btns;
  }
  if (screen === 'victory' || screen === 'defeat') {
    return [
      { id: 'retry', x: CANVAS_WIDTH * 0.5 - 224, y: 556, w: 208, h: 52 },
      { id: 'title', x: CANVAS_WIDTH * 0.5 + 16, y: 556, w: 208, h: 52 },
    ];
  }
  return [];
}

export function renderGameFrame(ctx, gameState) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const camera = createCameraFromAircraft(gameState.aircraft, gameState.cameraShake, gameState.cameraMode);

  renderWorldScene(ctx, gameState, camera);

  if (gameState.screen === 'play') {
    renderFlightHUD(ctx, gameState, camera);
    renderScreenPopups(ctx, gameState.particles);
    if (gameState.paused) renderPauseOverlay(ctx);
  } else if (gameState.screen === 'title') {
    renderTitleScreen(ctx, gameState);
  } else if (gameState.screen === 'victory' || gameState.screen === 'defeat') {
    renderFlightHUD(ctx, gameState, camera);
    renderEndModal(ctx, gameState);
  }
}

function renderWorldScene(ctx, gameState, camera) {
  const { world, aircraft, enemies, projectiles, enemyBolts, particles } = gameState;
  const time = aircraft.time;

  renderCanyonTerrain(ctx, world, camera, time, {
    lightning: gameState.lightningFlash || 0,
    ilsVert: aircraft.ilsVert || 0,
  });

  if (gameState.screen === 'title') return;

  const items = [];
  for (let i = gameState.ringsCleared; i < world.rings.length; i++) {
    const r = world.rings[i];
    const p = projectWorldToScreen(camera, r.x, r.y, r.z);
    if (p && p.depth < 6500) items.push({ kind: 'ring', depth: p.depth, data: r, isNext: i === gameState.ringsCleared });
  }
  if (world.boss && world.boss.alive) {
    const bp = projectWorldToScreen(camera, world.boss.x, world.boss.y, world.boss.z);
    if (bp && bp.depth < 6400) items.push({ kind: 'boss', depth: bp.depth, data: world.boss });
  }
  for (let i = 0; i < world.pickups.length; i++) {
    const pk = world.pickups[i];
    if (pk.collected) continue;
    const p = projectWorldToScreen(camera, pk.x, pk.y, pk.z);
    if (p && p.depth < 4000) items.push({ kind: 'pickup', depth: p.depth, data: pk });
  }
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    const p = projectWorldToScreen(camera, e.x, e.y, e.z);
    if (p && p.depth < 5200) items.push({ kind: 'drone', depth: p.depth, data: e, proj: p });
  }
  for (let i = 0; i < projectiles.length; i++) {
    const p = projectWorldToScreen(camera, projectiles[i].x, projectiles[i].y, projectiles[i].z);
    if (p) items.push({ kind: 'proj', depth: p.depth, data: projectiles[i], proj: p });
  }
  for (let i = 0; i < enemyBolts.length; i++) {
    const p = projectWorldToScreen(camera, enemyBolts[i].x, enemyBolts[i].y, enemyBolts[i].z);
    if (p) items.push({ kind: 'bolt', depth: p.depth, data: enemyBolts[i], proj: p });
  }

  items.sort((a, b) => b.depth - a.depth);
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.kind === 'ring') drawTargetRing(ctx, it.data, camera, it.isNext, time);
    else if (it.kind === 'boss') drawDreadnoughtBoss(ctx, it.data, camera, time);
    else if (it.kind === 'pickup') drawPickupOrb(ctx, it.data, camera, time);
    else if (it.kind === 'drone') drawDroneSilhouette(ctx, it.proj, it.data, time);
    else if (it.kind === 'proj') drawPlayerProjectile(ctx, it.data, it.proj, camera);
    else drawMissileMesh(ctx, it.proj, false);
  }

  renderWorldParticles(ctx, particles, camera);
  if (world.biome.storm) renderStormRain(ctx, time, 1.0);

  if (gameState.cameraMode !== 'cockpit') {
    drawAircraftSilhouette(ctx, aircraft);
  }
}

function drawPlayerProjectile(ctx, pr, proj, camera) {
  if (pr.kind === 'missile') {
    if (pr.trail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 1; i < pr.trail.length; i++) {
        const a = projectWorldToScreen(camera, pr.trail[i - 1].x, pr.trail[i - 1].y, pr.trail[i - 1].z);
        const b = projectWorldToScreen(camera, pr.trail[i].x, pr.trail[i].y, pr.trail[i].z);
        if (!a || !b) continue;
        const frac = i / pr.trail.length;
        ctx.strokeStyle = `rgba(255, 224, 168, ${(frac * 0.78).toFixed(2)})`;
        ctx.lineWidth = clamp(frac * 7.5, 1.5, 8);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawMissileMesh(ctx, proj, true);
    return;
  }

  const tail = projectWorldToScreen(camera, pr.x - pr.vx * 0.045, pr.y - pr.vy * 0.045, pr.z - pr.vz * 0.045);
  ctx.save();
  ctx.strokeStyle = '#ffef9f';
  ctx.lineWidth = clamp(proj.scale * 11, 2, 5.5);
  ctx.beginPath();
  if (tail) { ctx.moveTo(tail.x, tail.y); ctx.lineTo(proj.x, proj.y); }
  else { ctx.arc(proj.x, proj.y, 2.5, 0, Math.PI * 2); }
  ctx.stroke();
  ctx.restore();
}

function renderTitleScreen(ctx, gameState) {
  // Cinematic gradient framing that lets the sunset canyon & shimmering ocean breathe
  const vig = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  vig.addColorStop(0, 'rgba(8, 16, 28, 0.62)');
  vig.addColorStop(0.45, 'rgba(10, 19, 32, 0.14)');
  vig.addColorStop(1, 'rgba(7, 14, 24, 0.82)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Subtle luminous delta emblem behind title
  ctx.save();
  ctx.translate(CANVAS_WIDTH * 0.5, 128);
  ctx.strokeStyle = 'rgba(255, 217, 102, 0.52)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -64); ctx.lineTo(132, 14); ctx.lineTo(0, -6); ctx.lineTo(-132, 14);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';

  // Bold metallic display title & crisp subtitle
  ctx.font = '900 76px "Trebuchet MS", "Segoe UI", sans-serif';
  ctx.fillStyle = 'rgba(7, 14, 24, 0.72)';
  ctx.fillText('SKYLANCER', CANVAS_WIDTH * 0.5 + 3, 152);
  const titleGrad = ctx.createLinearGradient(0, 86, 0, 162);
  titleGrad.addColorStop(0, '#fffaf0');
  titleGrad.addColorStop(0.55, '#ffd470');
  titleGrad.addColorStop(1, '#f08a3c');
  ctx.fillStyle = titleGrad;
  ctx.fillText('SKYLANCER', CANVAS_WIDTH * 0.5, 148);

  ctx.font = 'bold 21px "Trebuchet MS", sans-serif';
  ctx.fillStyle = PALETTE.hudCyan;
  ctx.fillText('A E T H E R   R U N', CANVAS_WIDTH * 0.5, 184);

  // Large hero fighter jet centered in flight over the canyon
  const selAf = AIRFRAMES[gameState.airframeIndex] || AIRFRAMES[0];
  const selBiome = BIOMES[gameState.biomeIndex] || BIOMES[0];
  drawAircraftSilhouette(ctx, gameState.aircraft, {
    x: CANVAS_WIDTH * 0.5,
    y: 330,
    scale: 1.56,
    bank: -0.14,
    burner: 0.94,
    airframeId: selAf.id,
    accent: selAf.accent,
    hideGear: true,
  });

  // Single sleek compact selector bar (Airframe pill · Biome pill · [H] Hangar Refits pill)
  const buttons = getUiButtons('title', gameState.hangarOpen);
  drawSelectorPill(ctx, buttons[0], 'AIRFRAME  [←/→]', selAf.name, selAf.accent);
  drawSelectorPill(ctx, buttons[1], 'REGION  [B]', selBiome.name, PALETTE.hudCyan);
  drawSelectorPill(ctx, buttons[2], 'HANGAR REFITS  [H]', `${gameState.equippedRefits.length}/9 EQUIPPED · ${gameState.credits} CR`, PALETTE.hudGreen);

  // Glowing golden LAUNCH SORTIE CTA
  const launch = buttons[3];
  const btnGrad = ctx.createLinearGradient(launch.x, launch.y, launch.x, launch.y + launch.h);
  btnGrad.addColorStop(0, '#ffe48a');
  btnGrad.addColorStop(1, '#e8892c');
  ctx.fillStyle = btnGrad;
  ctx.fillRect(launch.x, launch.y, launch.w, launch.h);
  ctx.strokeStyle = '#fff7d6';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(launch.x, launch.y, launch.w, launch.h);
  ctx.fillStyle = '#101926';
  ctx.font = '900 22px "Trebuchet MS", sans-serif';
  ctx.fillText('LAUNCH SORTIE  [ENTER]', launch.x + launch.w * 0.5, launch.y + 38);

  // Minimalist controls footer
  ctx.fillStyle = 'rgba(218, 232, 242, 0.84)';
  ctx.font = '12px "Trebuchet MS", sans-serif';
  ctx.fillText(
    'W/S Climb & Dive  ·  A/D Bank  ·  SHIFT Boost  ·  SPACE Cannon  ·  F Missile  ·  C Cockpit  ·  G Gear  ·  V Flaps  ·  P Pause  ·  M Mute',
    CANVAS_WIDTH * 0.5,
    678
  );

  // Optional Hangar Refits Drawer (toggled with [H] or clicking the Hangar Refits pill)
  if (gameState.hangarOpen) {
    renderHangarDrawer(ctx, gameState, buttons);
  }
  ctx.restore();
}

function drawSelectorPill(ctx, b, label, value, accent) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 16, 28, 0.58)';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.textMuted;
  ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
  ctx.fillText(label, b.x + b.w * 0.5, b.y + 17);
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
  ctx.fillText(value, b.x + b.w * 0.5, b.y + 37);
  ctx.restore();
}

function renderHangarDrawer(ctx, gameState, buttons) {
  ctx.save();
  ctx.fillStyle = 'rgba(5, 11, 20, 0.82)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const dw = 680;
  const dh = 370;
  const dx = (CANVAS_WIDTH - dw) * 0.5;
  const dy = 158;
  ctx.fillStyle = 'rgba(10, 20, 34, 0.94)';
  ctx.fillRect(dx, dy, dw, dh);
  ctx.strokeStyle = PALETTE.hudCyan;
  ctx.lineWidth = 2;
  ctx.strokeRect(dx, dy, dw, dh);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudGold;
  ctx.font = '900 22px "Trebuchet MS", sans-serif';
  ctx.fillText(`HANGAR REFITS  ·  CREDITS: ${gameState.credits.toLocaleString()} CR`, CANVAS_WIDTH * 0.5, dy + 38);

  for (let i = 0; i < 9; i++) {
    const b = buttons[4 + i];
    const rf = REFITS[i];
    const eq = gameState.equippedRefits.includes(rf.id);
    ctx.fillStyle = eq ? 'rgba(86, 245, 158, 0.22)' : 'rgba(14, 24, 38, 0.86)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = eq ? PALETTE.hudGreen : 'rgba(169, 188, 201, 0.36)';
    ctx.lineWidth = eq ? 2 : 1.2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);

    ctx.fillStyle = eq ? PALETTE.hudGreen : PALETTE.textMain;
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.fillText(`${rf.name} (${rf.cat})`, b.x + b.w * 0.5, b.y + 24);
    ctx.fillStyle = eq ? '#d8ffe8' : PALETTE.textMuted;
    ctx.font = '11px "Trebuchet MS", sans-serif';
    ctx.fillText(`${rf.desc} · ${eq ? 'EQUIPPED' : `${rf.cost} CR`}`, b.x + b.w * 0.5, b.y + 46);
  }

  const closeBtn = buttons[buttons.length - 1];
  drawActionButton(ctx, closeBtn, 'CLOSE  [H]', 'rgba(88, 242, 232, 0.16)', PALETTE.hudCyan, PALETTE.hudCyan);
  ctx.restore();
}

function renderPauseOverlay(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 13, 22, 0.68)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = PALETTE.hudPanelStrong;
  ctx.fillRect(CANVAS_WIDTH * 0.5 - 210, 270, 420, 150);
  ctx.strokeStyle = PALETTE.hudCyan;
  ctx.lineWidth = 2;
  ctx.strokeRect(CANVAS_WIDTH * 0.5 - 210, 270, 420, 150);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudGold;
  ctx.font = '900 36px "Trebuchet MS", sans-serif';
  ctx.fillText('SORTIE PAUSED', CANVAS_WIDTH * 0.5, 330);
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = '16px "Trebuchet MS", sans-serif';
  ctx.fillText('[P] Resume  ·  [C] Cockpit  ·  [R] Restart  ·  [T] Hangar', CANVAS_WIDTH * 0.5, 380);
  ctx.restore();
}

function renderEndModal(ctx, gameState) {
  const isVictory = gameState.screen === 'victory';
  ctx.fillStyle = isVictory ? 'rgba(8, 16, 28, 0.68)' : 'rgba(24, 8, 12, 0.74)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  if (isVictory) renderConfetti(ctx, gameState.particles);

  const mw = 700;
  const mh = 540;
  const mx = (CANVAS_WIDTH - mw) * 0.5;
  const my = 92;

  ctx.save();
  ctx.fillStyle = 'rgba(9, 17, 29, 0.93)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = isVictory ? PALETTE.hudGold : PALETTE.hudDanger;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(mx, my, mw, mh);

  ctx.textAlign = 'center';
  ctx.font = '900 50px "Trebuchet MS", sans-serif';
  ctx.fillStyle = isVictory ? PALETTE.hudGold : PALETTE.hudDanger;
  ctx.fillText(isVictory ? 'MISSION COMPLETE' : 'SHOT DOWN', CANVAS_WIDTH * 0.5, my + 72);

  ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
  ctx.fillStyle = PALETTE.textMuted;
  ctx.fillText(
    isVictory ? (gameState.landingSummary || 'RUNWAY TOUCHDOWN CONFIRMED · SECTOR SECURED') : (gameState.defeatReason || 'AIRCRAFT LOST'),
    CANVAS_WIDTH * 0.5,
    my + 100
  );

  const sbX = mx + 64;
  const sbY = my + 122;
  const sbW = mw - 128;
  const sbH = 86;
  ctx.fillStyle = isVictory ? 'rgba(255, 198, 79, 0.14)' : 'rgba(255, 79, 94, 0.14)';
  ctx.fillRect(sbX, sbY, sbW, sbH);
  ctx.strokeStyle = isVictory ? 'rgba(255, 217, 102, 0.55)' : 'rgba(255, 79, 94, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(sbX, sbY, sbW, sbH);
  ctx.fillStyle = PALETTE.textMuted;
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillText('FINAL SCORE', CANVAS_WIDTH * 0.5, sbY + 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 42px "Trebuchet MS", sans-serif';
  ctx.fillText(gameState.score.toLocaleString(), CANVAS_WIDTH * 0.5, sbY + 68);

  const acc = gameState.shotsFired > 0 ? Math.min(100, Math.round((gameState.shotsHit / gameState.shotsFired) * 100)) : 0;
  const elapsed = Math.max(1, Math.round(gameState.difficulty.timer - gameState.timeLeft));
  const stats = [
    { label: 'RINGS CLEARED', value: `${gameState.ringsCleared} / ${gameState.world.rings.length}` },
    { label: 'DRONES DOWNED', value: `${gameState.enemiesDown} / ${gameState.enemies.length}` },
    { label: 'ACCURACY', value: `${acc}%` },
    { label: 'HULL REMAINING', value: `${Math.round((gameState.aircraft.hull / gameState.aircraft.maxHull) * 100)}%` },
    { label: 'TIME', value: `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}` },
    { label: 'RANK', value: isVictory ? computeMissionRank(gameState) : 'C' },
  ];

  const tileW = 186;
  const tileH = 74;
  const gridX = CANVAS_WIDTH * 0.5 - (tileW * 3 + 32) * 0.5;
  const gridY = sbY + sbH + 22;
  for (let i = 0; i < stats.length; i++) {
    const tx = gridX + (i % 3) * (tileW + 16);
    const ty = gridY + Math.floor(i / 3) * (tileH + 14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(tx, ty, tileW, tileH);
    ctx.strokeStyle = 'rgba(116, 232, 230, 0.30)';
    ctx.strokeRect(tx, ty, tileW, tileH);
    ctx.fillStyle = PALETTE.textMuted;
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.fillText(stats[i].label, tx + tileW * 0.5, ty + 24);
    ctx.fillStyle = i === 5 ? (isVictory ? PALETTE.hudGold : PALETTE.hudDanger) : PALETTE.textMain;
    ctx.font = '900 26px "Trebuchet MS", sans-serif';
    ctx.fillText(stats[i].value, tx + tileW * 0.5, ty + 56);
  }

  const btns = getUiButtons(gameState.screen);
  drawActionButton(ctx, btns[0], 'FLY AGAIN  [R]', isVictory ? PALETTE.hudGold : PALETTE.hudDanger, '#101824');
  drawActionButton(ctx, btns[1], 'HANGAR  [T]', 'rgba(255, 255, 255, 0.10)', PALETTE.textMain, PALETTE.hudBorder);
  ctx.restore();
}

function drawActionButton(ctx, b, label, fill, textColor, border = '#fff5cc') {
  ctx.fillStyle = fill;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = textColor;
  ctx.font = '900 18px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, b.x + b.w * 0.5, b.y + 33);
}
