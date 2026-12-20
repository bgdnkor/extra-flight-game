/**
 * Flight HUD & Cockpit Instrument Console:
 * Chase HUD + full Cockpit Canopy Holographic ILS HUD, Boss HP Bar,
 * airspeed/altimeter tapes, heading compass, tactical radar, WIND/FLAPS/GEAR/AOA/G/BOOST.
 */
import { CANVAS_HEIGHT, CANVAS_WIDTH, FLAP_LABELS, PALETTE, clamp, normalizeAngleDeg } from './config.js';
import { projectWorldToScreen } from './projection.js';

export function renderFlightHUD(ctx, gameState, camera) {
  const { aircraft } = gameState;
  const isCockpit = gameState.cameraMode === 'cockpit';

  if (aircraft.hitFlash > 0.01) {
    ctx.fillStyle = `rgba(255, 58, 72, ${(aircraft.hitFlash * 0.24).toFixed(3)})`;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }

  if (isCockpit) {
    renderCockpitCanopyAndIls(ctx, gameState);
  }

  drawTopObjectiveBar(ctx, gameState);
  drawHeadingCompass(ctx, aircraft);
  drawTopScorePanel(ctx, gameState);
  if (gameState.world.boss && gameState.world.boss.alive) {
    drawBossHealthBar(ctx, gameState.world.boss);
  }
  drawAirspeedTape(ctx, aircraft);
  drawAltimeterTape(ctx, aircraft);
  if (!isCockpit) drawReticleAndLocks(ctx, gameState, camera);
  renderCockpitPanel(ctx, gameState);
  drawTacticalRadar(ctx, gameState);
  drawFlightWarnings(ctx, gameState);
}

function renderCockpitCanopyAndIls(ctx, gameState) {
  const { aircraft, world } = gameState;

  // Metallic canopy side pillars, upper bow & delicate glass glint
  ctx.save();
  ctx.strokeStyle = '#141d2b';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(0, 290);
  ctx.quadraticCurveTo(185, 34, CANVAS_WIDTH * 0.5, 20);
  ctx.quadraticCurveTo(CANVAS_WIDTH - 185, 34, CANVAS_WIDTH, 290);
  ctx.stroke();

  ctx.strokeStyle = '#526b88';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(14, 294);
  ctx.quadraticCurveTo(192, 44, CANVAS_WIDTH * 0.5, 31);
  ctx.quadraticCurveTo(CANVAS_WIDTH - 192, 44, CANVAS_WIDTH - 14, 294);
  ctx.stroke();

  // Subtle curved canopy glass specular reflection glint
  ctx.strokeStyle = 'rgba(220, 245, 255, 0.16)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(210, 86);
  ctx.quadraticCurveTo(CANVAS_WIDTH * 0.5, 42, CANVAS_WIDTH - 210, 86);
  ctx.stroke();

  // Lower cockpit glareshield deck
  const deckGrad = ctx.createLinearGradient(0, CANVAS_HEIGHT - 145, 0, CANVAS_HEIGHT);
  deckGrad.addColorStop(0, '#182434');
  deckGrad.addColorStop(0.28, '#0c131e');
  deckGrad.addColorStop(1, '#070c12');
  ctx.fillStyle = deckGrad;
  ctx.beginPath();
  ctx.moveTo(0, CANVAS_HEIGHT - 118);
  ctx.lineTo(270, CANVAS_HEIGHT - 146);
  ctx.lineTo(CANVAS_WIDTH - 270, CANVAS_HEIGHT - 146);
  ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT - 118);
  ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.lineTo(0, CANVAS_HEIGHT);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(86, 245, 158, 0.38)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Wide holographic HUD glass combiner frame (generous horizontal room — zero text overlap)
  const cx = CANVAS_WIDTH * 0.5;
  const cy = CANVAS_HEIGHT * 0.45;
  const hw = 264;
  const hh = 152;
  ctx.fillStyle = 'rgba(8, 26, 22, 0.34)';
  ctx.fillRect(cx - hw, cy - hh, hw * 2, hh * 2 - 12);
  ctx.strokeStyle = 'rgba(86, 245, 158, 0.46)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - hw, cy - hh, hw * 2, hh * 2 - 12);

  // Compact centered pitch ladder & artificial horizon inside combiner
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 118, cy - hh + 8, 236, hh * 2 - 28);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-aircraft.roll * 0.65);

  const pitchPx = aircraft.pitch * 360;
  ctx.strokeStyle = PALETTE.hudGreen;
  ctx.fillStyle = PALETTE.hudGreen;
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 1.8;

  for (let deg = -10; deg <= 10; deg += 5) {
    const y = pitchPx - deg * 10.5;
    const half = deg === 0 ? 86 : 42;
    ctx.setLineDash(deg < 0 ? [6, 5] : []);
    ctx.beginPath();
    ctx.moveTo(-half, y); ctx.lineTo(-16, y);
    ctx.moveTo(16, y); ctx.lineTo(half, y);
    ctx.stroke();
    if (deg !== 0) {
      ctx.textAlign = 'right';
      ctx.fillText(String(deg), -half - 6, y + 4);
      ctx.textAlign = 'left';
      ctx.fillText(String(deg), half + 6, y + 4);
    }
  }
  ctx.setLineDash([]);
  ctx.restore();

  // Flight Path Marker (velocity vector)
  ctx.strokeStyle = PALETTE.hudGreen;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.moveTo(cx - 24, cy); ctx.lineTo(cx - 10, cy);
  ctx.moveTo(cx + 10, cy); ctx.lineTo(cx + 24, cy);
  ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy - 20);
  ctx.stroke();

  // ILS Localizer & Glideslope Scales + Diamonds (positioned well clear of pitch ladder)
  const locY = cy + 114;
  const gsX = cx + 236;
  ctx.strokeStyle = 'rgba(86, 245, 158, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 88, locY); ctx.lineTo(cx + 88, locY);
  ctx.moveTo(gsX, cy - 78); ctx.lineTo(gsX, cy + 78);
  ctx.stroke();

  const locDx = clamp(aircraft.ilsHoriz, -1, 1) * 78;
  const gsDy = clamp(aircraft.ilsVert, -1, 1) * 68;
  drawDiamond(ctx, cx + locDx, locY, 7, PALETTE.hudGold);
  drawDiamond(ctx, gsX, cy + gsDy, 7, PALETTE.hudGold);

  // Cockpit diegetic annunciators anchored cleanly outside pitch-ladder rails
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  const drawHudTxt = (txt, tx, ty, col, align) => {
    ctx.textAlign = align;
    ctx.fillStyle = 'rgba(5, 14, 18, 0.78)';
    ctx.fillText(txt, tx + 1, ty + 1);
    ctx.fillStyle = col;
    ctx.fillText(txt, tx, ty);
  };
  drawHudTxt(`GEAR: ${aircraft.gearDown ? 'DOWN' : 'UP'} [G]`, cx - hw + 16, cy - hh + 24, aircraft.gearDown ? PALETTE.hudGreen : PALETTE.hudAmber, 'left');
  drawHudTxt(`FLAPS: ${FLAP_LABELS[aircraft.flaps]} [V]`, cx - hw + 16, cy - hh + 44, aircraft.flaps > 0 ? PALETTE.hudGreen : PALETTE.textMuted, 'left');
  drawHudTxt(`WIND ${world.biome.windDeg}°/${world.biome.windSpeed}KT`, cx - hw + 16, cy + hh - 26, PALETTE.hudCyan, 'left');

  drawHudTxt('ILS FINAL APPROACH', cx + hw - 16, cy - hh + 24, PALETTE.hudGold, 'right');
  drawHudTxt(`VSI ${aircraft.vsiFpm >= 0 ? '+' : ''}${aircraft.vsiFpm} FPM`, cx + hw - 16, cy - hh + 44, PALETTE.hudGreen, 'right');
  drawHudTxt(`AOA ${aircraft.aoa.toFixed(1)}° · ${aircraft.gForce.toFixed(1)}G`, cx + hw - 16, cy + hh - 26, PALETTE.hudGreen, 'right');
  ctx.restore();
}

function drawDiamond(ctx, x, y, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBossHealthBar(ctx, boss) {
  const w = 440;
  const h = 38;
  const x = (CANVAS_WIDTH - w) * 0.5;
  const y = 92;
  drawGlassBox(ctx, x, y, w, h, 0.88);

  const liveTurrets = boss.turrets.filter((t) => t.alive).length;
  ctx.fillStyle = PALETTE.hudDanger;
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`BOSS · ${boss.name}`, x + 12, y + 15);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudGold;
  ctx.fillText(`TURRETS ${liveTurrets}/${boss.turrets.length}  ·  ${Math.ceil(boss.hp)}/${boss.maxHp}`, x + w - 12, y + 15);

  const frac = clamp(boss.hp / boss.maxHp, 0, 1);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(x + 12, y + 22, w - 24, 9);
  const grad = ctx.createLinearGradient(x + 12, 0, x + w - 12, 0);
  grad.addColorStop(0, '#ff4757');
  grad.addColorStop(1, '#ff9f43');
  ctx.fillStyle = grad;
  ctx.fillRect(x + 12, y + 22, (w - 24) * frac, 9);
}

export function drawHeadingCompass(ctx, aircraft) {
  const cx = CANVAS_WIDTH * 0.5;
  const y = 20;
  const w = 310;
  const h = 42;
  const hdgDeg = normalizeAngleDeg((aircraft.heading * 180) / Math.PI);

  drawGlassBox(ctx, cx - w * 0.5, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - w * 0.5 + 8, y + 2, w - 16, h - 4);
  ctx.clip();

  const startDeg = Math.floor(hdgDeg / 10) * 10 - 50;
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  for (let d = startDeg; d <= startDeg + 110; d += 10) {
    const x = cx + (d - hdgDeg) * 3.2;
    const norm = normalizeAngleDeg(d);
    const isMajor = norm % 30 === 0;
    ctx.strokeStyle = isMajor ? PALETTE.hudCyan : 'rgba(169, 188, 201, 0.5)';
    ctx.lineWidth = isMajor ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y + h - 4);
    ctx.lineTo(x, y + h - (isMajor ? 14 : 9));
    ctx.stroke();
    if (isMajor) {
      const label = norm === 0 ? 'N' : norm === 90 ? 'E' : norm === 180 ? 'S' : norm === 270 ? 'W' : String(norm).padStart(3, '0');
      ctx.fillStyle = PALETTE.textMain;
      ctx.fillText(label, x, y + 21);
    }
  }
  ctx.restore();

  ctx.fillStyle = PALETTE.hudPanelStrong;
  ctx.fillRect(cx - 46, y + h - 2, 92, 22);
  ctx.strokeStyle = PALETTE.hudCyan;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(cx - 46, y + h - 2, 92, 22);
  ctx.fillStyle = PALETTE.hudCyan;
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(Math.round(hdgDeg)).padStart(3, '0')}°`, cx, y + h + 13);
}

export function drawAirspeedTape(ctx, aircraft) {
  const x = 26;
  const y = 175;
  const w = 96;
  const h = 230;
  const spd = Math.round(aircraft.speed);

  drawGlassBox(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 4, y + 24, w - 8, h - 48);
  ctx.clip();

  const midY = y + h * 0.5;
  const base = Math.floor(spd / 40) * 40;
  ctx.font = '11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  for (let v = base - 160; v <= base + 160; v += 40) {
    const ty = midY - (v - spd) * 0.62;
    if (Math.abs(ty - midY) < 22) continue;
    ctx.strokeStyle = 'rgba(88, 242, 232, 0.45)';
    ctx.beginPath();
    ctx.moveTo(x + w - 18, ty);
    ctx.lineTo(x + w - 6, ty);
    ctx.stroke();
    ctx.fillStyle = PALETTE.textMuted;
    ctx.fillText(String(Math.max(0, v)), x + w - 22, ty + 4);
  }
  ctx.restore();

  ctx.fillStyle = PALETTE.hudCyan;
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AIRSPEED KT', x + w * 0.5, y + 16);

  ctx.fillStyle = PALETTE.hudPanelStrong;
  ctx.fillRect(x + 6, midY - 15, w - 12, 30);
  ctx.strokeStyle = PALETTE.hudCyan;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x + 6, midY - 15, w - 12, 30);
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.fillText(`SPD ${spd}`, x + w * 0.5, midY + 5);
}

export function drawAltimeterTape(ctx, aircraft) {
  const w = 104;
  const h = 230;
  const x = CANVAS_WIDTH - w - 26;
  const y = 175;
  const alt = Math.round(aircraft.y);

  drawGlassBox(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 4, y + 24, w - 8, h - 48);
  ctx.clip();

  const midY = y + h * 0.5;
  const base = Math.floor(alt / 100) * 100;
  ctx.font = '11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  for (let v = base - 400; v <= base + 400; v += 100) {
    if (v < 0) continue;
    const ty = midY - (v - alt) * 0.24;
    if (Math.abs(ty - midY) < 22) continue;
    ctx.strokeStyle = 'rgba(255, 190, 79, 0.5)';
    ctx.beginPath();
    ctx.moveTo(x + 6, ty);
    ctx.lineTo(x + 18, ty);
    ctx.stroke();
    ctx.fillStyle = PALETTE.textMuted;
    ctx.fillText(v.toLocaleString(), x + 22, ty + 4);
  }
  ctx.restore();

  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ALTITUDE FT', x + w * 0.5, y + 16);

  ctx.fillStyle = PALETTE.hudPanelStrong;
  ctx.fillRect(x + 6, midY - 15, w - 12, 30);
  ctx.strokeStyle = PALETTE.hudAmber;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x + 6, midY - 15, w - 12, 30);
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
  ctx.fillText(`ALT ${alt.toLocaleString()}`, x + w * 0.5, midY + 5);
}

export function renderCockpitPanel(ctx, gameState) {
  const { aircraft, world } = gameState;
  const panelW = 610;
  const panelH = 108;
  const px = (CANVAS_WIDTH - panelW) * 0.5;
  const py = CANVAS_HEIGHT - panelH - 14;

  drawGlassBox(ctx, px, py, panelW, panelH, 0.56);

  const bx = px + 16;
  drawStatusBar(ctx, bx, py + 16, 178, 14, 'HULL', aircraft.hull / aircraft.maxHull, '#ff6b6b', `${Math.ceil(aircraft.hull)}%`);
  drawStatusBar(ctx, bx, py + 44, 178, 14, 'SHLD', aircraft.shield / aircraft.maxShield, '#58f2e8', `${Math.ceil(aircraft.shield)}%`);
  drawStatusBar(ctx, bx, py + 72, 178, 14, 'BOOST', aircraft.boost / 100, '#ffbe4f', `${Math.round(aircraft.boost)}%`);

  // Center artificial horizon ball
  const ahX = px + panelW * 0.5 - 12;
  const ahY = py + panelH * 0.5;
  const ahR = 40;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ahX, ahY, ahR, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(ahX, ahY);
  ctx.rotate(-aircraft.roll * 0.7);
  const pOff = aircraft.pitch * 48;
  ctx.fillStyle = '#255a7c';
  ctx.fillRect(-ahR - 10, -ahR - 10, ahR * 2 + 20, ahR + 10 + pOff);
  ctx.fillStyle = '#6f3e2d';
  ctx.fillRect(-ahR - 10, pOff, ahR * 2 + 20, ahR + 20);
  ctx.strokeStyle = '#ffd966';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-ahR, pOff); ctx.lineTo(ahR, pOff);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = PALETTE.hudCyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ahX, ahY, ahR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ahX - 18, ahY); ctx.lineTo(ahX - 6, ahY); ctx.lineTo(ahX, ahY + 5);
  ctx.lineTo(ahX + 6, ahY); ctx.lineTo(ahX + 18, ahY);
  ctx.stroke();

  // Right telemetry block: Weapons + Flight Surfaces (FLAPS / GEAR / WIND / AOA / G)
  const rx = px + panelW - 236;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.textMuted;
  ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
  ctx.fillText('CANNON', rx, py + 22);
  ctx.fillText('MISSILES [F]', rx + 112, py + 22);

  ctx.fillStyle = PALETTE.textMain;
  ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
  ctx.fillText(`${Math.floor(aircraft.ammo)}/${aircraft.maxAmmo}`, rx, py + 41);
  ctx.fillStyle = aircraft.missiles > 0 ? PALETTE.hudGold : PALETTE.hudDanger;
  ctx.fillText(`${aircraft.missiles} READY`, rx + 112, py + 41);

  ctx.fillStyle = PALETTE.hudCyan;
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.fillText(`WIND ${world.biome.windSpeed}KT  ·  FLAPS ${FLAP_LABELS[aircraft.flaps]}`, rx, py + 68);
  ctx.fillStyle = aircraft.gearDown ? PALETTE.hudGreen : PALETTE.textMuted;
  ctx.fillText(`GEAR ${aircraft.gearDown ? 'DOWN' : 'UP'}  ·  AOA ${aircraft.aoa.toFixed(1)}°  ·  ${aircraft.gForce.toFixed(1)}G`, rx, py + 88);
}

export function drawTacticalRadar(ctx, gameState) {
  const r = 64;
  const cx = CANVAS_WIDTH - r - 26;
  const cy = CANVAS_HEIGHT - r - 22;
  const { aircraft, world, enemies } = gameState;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 17, 29, 0.88)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(88, 242, 232, 0.55)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(88, 242, 232, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
  ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
  ctx.stroke();

  const range = 3600 * (1 + (aircraft.refitBonus?.radarRange || 0));
  const scale = r / range;
  const sinH = Math.sin(aircraft.heading);
  const cosH = Math.cos(aircraft.heading);

  const toRadar = (wx, wz) => {
    const dx = wx - aircraft.x;
    const dz = wz - aircraft.z;
    const right = dx * cosH - dz * sinH;
    const fwd = dx * sinH + dz * cosH;
    const dist = Math.hypot(right, fwd);
    const f = dist > 0 ? Math.min(dist, range * 0.94) / dist : 0;
    return { x: cx + right * f * scale, y: cy - fwd * f * scale };
  };

  const nextRing = world.rings[gameState.ringsCleared];
  if (nextRing) {
    const p = toRadar(nextRing.x, nextRing.z);
    ctx.strokeStyle = PALETTE.hudCyan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  const rwP = toRadar(world.runway.x, world.runway.z);
  ctx.fillStyle = PALETTE.hudGold;
  ctx.fillRect(rwP.x - 3.5, rwP.y - 3.5, 7, 7);

  if (world.boss && world.boss.alive) {
    const bp = toRadar(world.boss.x, world.boss.z);
    ctx.fillStyle = PALETTE.hudDanger;
    ctx.fillRect(bp.x - 5, bp.y - 5, 10, 10);
  }

  for (let i = 0; i < enemies.length; i++) {
    if (!enemies[i].alive) continue;
    const ep = toRadar(enemies[i].x, enemies[i].z);
    ctx.fillStyle = PALETTE.hudDanger;
    ctx.beginPath();
    ctx.arc(ep.x, ep.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 6); ctx.lineTo(cx + 4.5, cy + 4); ctx.lineTo(cx - 4.5, cy + 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.hudCyan;
  ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RADAR', cx, cy - r - 6);
  ctx.restore();
}

function drawTopObjectiveBar(ctx, gameState) {
  const x = 26;
  const y = 20;
  const w = 326;
  const h = 68;
  drawGlassBox(ctx, x, y, w, h);

  const bossAlive = gameState.world.boss && gameState.world.boss.alive;
  const ringsDone = gameState.ringsCleared >= gameState.world.rings.length;
  const objective = bossAlive
    ? 'DESTROY AETHER DREADNOUGHT'
    : ringsDone
      ? 'ILS FINAL APPROACH TO RUNWAY'
      : `THREAD RING ${gameState.ringsCleared + 1} OF ${gameState.world.rings.length}`;

  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${gameState.world.biome.name} · ${gameState.aircraft.airframe.name}`, x + 14, y + 20);

  ctx.fillStyle = PALETTE.textMain;
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.fillText(objective, x + 14, y + 41);

  const mins = Math.floor(gameState.timeLeft / 60);
  const secs = Math.floor(gameState.timeLeft % 60);
  ctx.fillStyle = gameState.timeLeft < 20 ? PALETTE.hudDanger : PALETTE.hudCyan;
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.fillText(`TIME ${mins}:${String(secs).padStart(2, '0')}  ·  DRONES ${gameState.enemiesDown}/${gameState.enemies.length}  ·  [C] VIEW`, x + 14, y + 59);
}

function drawTopScorePanel(ctx, gameState) {
  const w = 250;
  const h = 68;
  const x = CANVAS_WIDTH - w - 26;
  const y = 20;
  drawGlassBox(ctx, x, y, w, h);

  ctx.fillStyle = PALETTE.hudCyan;
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE   ·   COMBO x${gameState.combo}`, x + w - 14, y + 20);

  ctx.fillStyle = PALETTE.hudGold;
  ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
  ctx.fillText(gameState.score.toLocaleString(), x + w - 14, y + 47);

  ctx.fillStyle = PALETTE.textMuted;
  ctx.font = '11px "Trebuchet MS", sans-serif';
  ctx.fillText(`RINGS ${gameState.ringsCleared}/${gameState.world.rings.length}   [P] PAUSE  [M] MUTE`, x + w - 14, y + 61);
}

function drawReticleAndLocks(ctx, gameState, camera) {
  const rx = CANVAS_WIDTH * 0.5 + gameState.aimOffsetX;
  const ry = CANVAS_HEIGHT * 0.44 + gameState.aimOffsetY;

  ctx.save();
  ctx.strokeStyle = 'rgba(88, 242, 232, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(rx, ry, 20, 0, Math.PI * 2);
  ctx.moveTo(rx - 30, ry); ctx.lineTo(rx - 12, ry);
  ctx.moveTo(rx + 12, ry); ctx.lineTo(rx + 30, ry);
  ctx.moveTo(rx, ry - 30); ctx.lineTo(rx, ry - 12);
  ctx.moveTo(rx, ry + 12); ctx.lineTo(rx, ry + 30);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudGold;
  ctx.beginPath();
  ctx.arc(rx, ry, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  for (let i = 0; i < gameState.enemies.length; i++) {
    const e = gameState.enemies[i];
    if (!e.alive) continue;
    const proj = projectWorldToScreen(camera, e.x, e.y, e.z);
    if (!proj || proj.depth > 3400 || proj.x < 40 || proj.x > CANVAS_WIDTH - 40 || proj.y < 60 || proj.y > CANVAS_HEIGHT - 120) continue;
    drawLockBox(ctx, proj, e.id, e.spec.name, gameState);
  }

  if (gameState.world.boss && gameState.world.boss.alive) {
    const b = gameState.world.boss;
    const lockedT = b.turrets.find((t) => t.alive && t.id === gameState.lockTargetId);
    if (lockedT) {
      const proj = projectWorldToScreen(camera, b.x + lockedT.ox, b.y + lockedT.oy, b.z + lockedT.oz);
      if (proj) drawLockBox(ctx, proj, lockedT.id, lockedT.label, gameState);
    }
  }
}

function drawLockBox(ctx, proj, id, label, gameState) {
  const isLocked = gameState.lockTargetId === id;
  const fullLock = isLocked && gameState.lockProgress >= 0.99;
  const box = clamp(proj.scale * 54, 18, 42);
  const color = fullLock ? PALETTE.hudDanger : isLocked ? PALETTE.hudGold : 'rgba(255, 190, 79, 0.72)';

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = fullLock ? 2.4 : 1.6;
  const k = Math.max(6, box * 0.38);
  ctx.beginPath();
  ctx.moveTo(proj.x - box, proj.y - box + k); ctx.lineTo(proj.x - box, proj.y - box); ctx.lineTo(proj.x - box + k, proj.y - box);
  ctx.moveTo(proj.x + box - k, proj.y - box); ctx.lineTo(proj.x + box, proj.y - box); ctx.lineTo(proj.x + box, proj.y - box + k);
  ctx.moveTo(proj.x + box, proj.y + box - k); ctx.lineTo(proj.x + box, proj.y + box); ctx.lineTo(proj.x + box - k, proj.y + box);
  ctx.moveTo(proj.x - box + k, proj.y + box); ctx.lineTo(proj.x - box, proj.y + box); ctx.lineTo(proj.x - box, proj.y + box - k);
  ctx.stroke();

  if (isLocked) {
    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.rotate(Math.PI / 4);
    const dSize = box * (1.28 - gameState.lockProgress * 0.45);
    ctx.strokeRect(-dSize * 0.5, -dSize * 0.5, dSize, dSize);
    ctx.restore();
  }
  if (isLocked || proj.depth < 1450) {
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    const txt = fullLock ? `LOCK · ${label} · ${Math.round(proj.depth)}m` : `${label} ${Math.round(proj.depth)}m`;
    ctx.fillStyle = 'rgba(7, 14, 24, 0.85)';
    ctx.fillText(txt, proj.x + 1, proj.y - box - 7);
    ctx.fillStyle = color;
    ctx.fillText(txt, proj.x, proj.y - box - 8);
  }
  ctx.restore();
}

function drawFlightWarnings(ctx, gameState) {
  const { aircraft } = gameState;
  const warnings = [];
  if (gameState.incomingLock) warnings.push('MISSILE LOCK — EVADE');
  if (aircraft.stallWarning) warnings.push('STALL WARNING — NOSE DOWN');
  else if (aircraft.lowAltWarning) warnings.push('PULL UP — LOW ALTITUDE');
  if (warnings.length === 0) return;

  const y = gameState.world.boss && gameState.world.boss.alive ? 138 : 96;
  ctx.save();
  ctx.fillStyle = 'rgba(180, 24, 38, 0.85)';
  ctx.fillRect(CANVAS_WIDTH * 0.5 - 155, y, 310, 26);
  ctx.strokeStyle = '#ff8a93';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(CANVAS_WIDTH * 0.5 - 155, y, 310, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(warnings[0], CANVAS_WIDTH * 0.5, y + 18);
  ctx.restore();
}

function drawStatusBar(ctx, x, y, w, h, label, frac, color, valueText) {
  const f = clamp(frac, 0, 1);
  ctx.fillStyle = PALETTE.textMuted;
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 11);

  const bx = x + 46;
  const bw = w - 84;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(bx, y + 2, bw, h - 4);
  ctx.fillStyle = color;
  ctx.fillRect(bx, y + 2, bw * f, h - 4);

  ctx.fillStyle = PALETTE.textMain;
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w + 2, y + 11);
}

function drawGlassBox(ctx, x, y, w, h, alpha = 0.48) {
  ctx.save();
  ctx.fillStyle = `rgba(8, 16, 28, ${alpha})`;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(116, 232, 230, 0.24)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);

  // Crisp thin corner L-brackets
  const c = 9;
  ctx.strokeStyle = 'rgba(116, 232, 230, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y + c); ctx.lineTo(x, y); ctx.lineTo(x + c, y);
  ctx.moveTo(x + w - c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + c);
  ctx.moveTo(x + w, y + h - c); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - c, y + h);
  ctx.moveTo(x + c, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - c);
  ctx.stroke();
  ctx.restore();
}
