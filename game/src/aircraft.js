/**
 * Player aircraft state & 4 distinct procedural airframe silhouettes:
 * VX-9 Skylancer, Kestrel-4 Twin-Boom Gunship, Albatross STOL Recon, Wraith-X Stealth Delta,
 * plus hostile drones, missiles, and the multi-turret Aether Dreadnought boss.
 */
import { AIRFRAMES, CANVAS_HEIGHT, CANVAS_WIDTH, FLIGHT_CONFIG, REFITS, clamp } from './config.js';
import { projectWorldToScreen } from './projection.js';

export function computeRefitBonuses(equippedIds) {
  const bonus = { hull: 0, shield: 0, turn: 0, maxSpeed: 0, lockSpeed: 0, radarRange: 0, fireRate: 0, missiles: 0, regen: 0 };
  for (let i = 0; i < REFITS.length; i++) {
    const r = REFITS[i];
    if (!equippedIds.includes(r.id)) continue;
    for (const k of Object.keys(bonus)) {
      if (r[k]) bonus[k] += r[k];
    }
  }
  return bonus;
}

export function createPlayerAircraft(world, difficulty, airframe = AIRFRAMES[0], equippedRefits = []) {
  const start = world.waypoints[0];
  const bonus = computeRefitBonuses(equippedRefits);
  const maxHull = Math.round((airframe.hull + bonus.hull) * (difficulty.id === 'CADET' ? 1.15 : difficulty.id === 'NIGHTMARE' ? 0.88 : 1.0));
  const maxShield = Math.round(airframe.shield + bonus.shield);
  const maxAmmo = airframe.ammo;

  return {
    airframe,
    refitBonus: bonus,
    x: start.x,
    y: start.y + 40,
    z: start.z,
    heading: start.heading,
    pitch: -0.02,
    roll: 0,
    speed: airframe.cruiseSpeed,
    cruiseSpeed: airframe.cruiseSpeed,
    maxSpeed: airframe.maxSpeed + bonus.maxSpeed,
    stallSpeed: airframe.stallSpeed,
    boost: 100,
    boosting: false,
    hull: maxHull,
    maxHull,
    shield: maxShield,
    maxShield,
    shieldDelay: 0,
    ammo: maxAmmo,
    maxAmmo,
    cannonCooldown: 0,
    reloadDelay: 0,
    missiles: airframe.missiles + bonus.missiles,
    missileCooldown: 0,
    gearDown: false,
    flaps: 0, // 0 = UP, 1 = TAKEOFF, 2 = FULL
    aoa: 2.1,
    gForce: 1.0,
    vsiFpm: 0,
    ilsHoriz: 0,
    ilsVert: 0,
    ilsActive: false,
    stallWarning: false,
    lowAltWarning: false,
    hitFlash: 0,
    time: 0,
  };
}

export function drawAircraftSilhouette(ctx, aircraft, opts = {}) {
  const cx = opts.x ?? CANVAS_WIDTH * 0.5 + aircraft.roll * 46;
  const cy = opts.y ?? CANVAS_HEIGHT * 0.655 + aircraft.pitch * 48;
  const scale = opts.scale ?? 1.08;
  const bank = opts.bank ?? aircraft.roll * 0.62;
  const pitchShift = clamp(aircraft.pitch * 22, -16, 16);
  const burner = opts.burner ?? (aircraft.boosting ? 1.0 : 0.45 + (aircraft.speed - 350) / 900);
  const id = opts.airframeId ?? aircraft.airframe?.id ?? 'vx9';
  const accent = opts.accent ?? aircraft.airframe?.accent ?? '#f5a93b';

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank);
  ctx.scale(scale, scale);

  // Subtle underside shadow halo
  const shadowGrad = ctx.createRadialGradient(0, 12, 10, 0, 18, 130);
  shadowGrad.addColorStop(0, 'rgba(6, 14, 24, 0.45)');
  shadowGrad.addColorStop(1, 'rgba(6, 14, 24, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(0, 18, 130, 34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Landing gear legs if deployed
  if (aircraft.gearDown && !opts.hideGear) {
    ctx.strokeStyle = '#9aa8b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-28, 18);
    ctx.lineTo(-32, 34);
    ctx.moveTo(28, 18);
    ctx.lineTo(32, 34);
    ctx.stroke();
    ctx.fillStyle = '#121820';
    ctx.beginPath();
    ctx.arc(-32, 36, 4.5, 0, Math.PI * 2);
    ctx.arc(32, 36, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Smooth curved translucent wingtip contrail ribbons
  if (burner > 0.35) {
    for (const s of [-1, 1]) {
      const cGrad = ctx.createLinearGradient(s * 116, 18, s * 150, 62);
      cGrad.addColorStop(0, 'rgba(235, 248, 255, 0.46)');
      cGrad.addColorStop(1, 'rgba(235, 248, 255, 0)');
      ctx.strokeStyle = cGrad;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(s * 115, 17);
      ctx.quadraticCurveTo(s * 130, 34, s * 148, 62);
      ctx.stroke();
    }
  }

  if (id === 'kestrel') {
    drawKestrelGunship(ctx, pitchShift, accent);
  } else if (id === 'albatross') {
    drawAlbatrossRecon(ctx, pitchShift, accent);
  } else if (id === 'wraith') {
    drawWraithStealth(ctx, pitchShift, accent);
  } else {
    drawVx9Skylancer(ctx, pitchShift, accent);
  }

  // Twin afterburner / exhaust plumes
  const nozzles = id === 'kestrel' ? [-32, 32] : id === 'albatross' ? [-38, 38] : [-13, 13];
  const pulse = 0.88 + Math.sin(aircraft.time * 42) * 0.12;
  const plumeLen = (22 + burner * 58) * pulse * (id === 'albatross' ? 0.55 : 1);
  for (let i = 0; i < nozzles.length; i++) {
    const nx = nozzles[i];
    ctx.fillStyle = '#161e2a';
    ctx.beginPath();
    ctx.ellipse(nx, 23, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const outer = ctx.createRadialGradient(nx, 25, 2, nx, 25 + plumeLen * 0.45, plumeLen);
    outer.addColorStop(0, 'rgba(255, 250, 230, 0.98)');
    outer.addColorStop(0.28, id === 'wraith' ? 'rgba(255, 92, 132, 0.88)' : 'rgba(92, 232, 255, 0.88)');
    outer.addColorStop(0.65, 'rgba(255, 146, 48, 0.52)');
    outer.addColorStop(1, 'rgba(255, 86, 30, 0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.moveTo(nx - 6.5, 23);
    ctx.quadraticCurveTo(nx, 25 + plumeLen * 1.15, nx + 6.5, 23);
    ctx.closePath();
    ctx.fill();

    // Luminous afterburner shock-diamonds
    ctx.fillStyle = 'rgba(242, 252, 255, 0.92)';
    for (let d = 0; d < 3; d++) {
      const dy = 28 + d * (plumeLen * 0.24);
      const ds = 3.8 - d * 0.9;
      ctx.beginPath();
      ctx.moveTo(nx, dy - ds);
      ctx.lineTo(nx + ds * 0.75, dy);
      ctx.lineTo(nx, dy + ds);
      ctx.lineTo(nx - ds * 0.75, dy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Wingtip nav lights
  drawNavLight(ctx, -115, 17, '#ff5964');
  drawNavLight(ctx, 115, 17, '#4cf5d0');
  ctx.restore();
}

function drawVx9Skylancer(ctx, p, accent) {
  const wingGrad = ctx.createLinearGradient(0, -40, 0, 32);
  wingGrad.addColorStop(0, '#cedce9');
  wingGrad.addColorStop(0.45, '#5b6f87');
  wingGrad.addColorStop(1, '#263244');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(0, -48 - p * 0.4);
  ctx.lineTo(28, -14);
  ctx.lineTo(118, 16);
  ctx.lineTo(106, 26);
  ctx.lineTo(36, 16);
  ctx.lineTo(24, 24);
  ctx.lineTo(-24, 24);
  ctx.lineTo(-36, 16);
  ctx.lineTo(-106, 26);
  ctx.lineTo(-118, 16);
  ctx.lineTo(-28, -14);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-118, 16); ctx.lineTo(-82, 4); ctx.lineTo(-76, 10); ctx.lineTo(-108, 22); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(118, 16); ctx.lineTo(82, 4); ctx.lineTo(76, 10); ctx.lineTo(108, 22); ctx.closePath(); ctx.fill();

  drawFuselageAndCanopy(ctx, p, '#eef5fc', '#2f3d52', '#a6fff8');
  drawTwinFins(ctx, p, 20, 34);
}

function drawKestrelGunship(ctx, p, accent) {
  ctx.fillStyle = '#4f6072';
  ctx.beginPath();
  ctx.moveTo(-118, 4); ctx.lineTo(118, 4); ctx.lineTo(112, 22); ctx.lineTo(-112, 22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(-108, 8, 26, 6);
  ctx.fillRect(82, 8, 26, 6);
  // Twin booms
  ctx.fillStyle = '#324152';
  ctx.fillRect(-39, -18, 14, 44);
  ctx.fillRect(25, -18, 14, 44);
  drawFuselageAndCanopy(ctx, p, '#cfdbe6', '#2a3644', '#7af5ff');
  drawTwinFins(ctx, p, 32, 38);
}

function drawAlbatrossRecon(ctx, p, accent) {
  ctx.fillStyle = '#dbe5ed';
  ctx.beginPath();
  ctx.moveTo(-122, -2); ctx.lineTo(122, -2); ctx.lineTo(118, 16); ctx.lineTo(-118, 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(-118, 2, 24, 6);
  ctx.fillRect(94, 2, 24, 6);
  drawFuselageAndCanopy(ctx, p, '#f4f8fc', '#42566b', '#8effd2');
  // Tall single T-tail
  ctx.fillStyle = '#44586d';
  ctx.fillRect(-4, -26 - p * 0.2, 8, 42);
  ctx.fillRect(-30, -28 - p * 0.2, 60, 7);
}

function drawWraithStealth(ctx, p, accent) {
  const grad = ctx.createLinearGradient(0, -56, 0, 28);
  grad.addColorStop(0, '#5a647a');
  grad.addColorStop(0.5, '#252a3a');
  grad.addColorStop(1, '#121520');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -62 - p * 0.45);
  ctx.lineTo(42, -10);
  ctx.lineTo(118, 22);
  ctx.lineTo(70, 26);
  ctx.lineTo(24, 16);
  ctx.lineTo(0, 28);
  ctx.lineTo(-24, 16);
  ctx.lineTo(-70, 26);
  ctx.lineTo(-118, 22);
  ctx.lineTo(-42, -10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  drawFuselageAndCanopy(ctx, p, '#707b94', '#1b2030', '#ff94a8');
  drawTwinFins(ctx, p, 18, 42);
}

function drawFuselageAndCanopy(ctx, p, topCol, botCol, canopyTop) {
  const g = ctx.createLinearGradient(0, -54, 0, 24);
  g.addColorStop(0, topCol);
  g.addColorStop(1, botCol);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -56 - p * 0.45);
  ctx.lineTo(16, -12);
  ctx.lineTo(20, 22);
  ctx.lineTo(-20, 22);
  ctx.lineTo(-16, -12);
  ctx.closePath();
  ctx.fill();

  const cg = ctx.createLinearGradient(0, -40, 0, -8);
  cg.addColorStop(0, canopyTop);
  cg.addColorStop(1, '#123a52');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(0, -42 - p * 0.4);
  ctx.quadraticCurveTo(9, -24, 6, -8);
  ctx.lineTo(-6, -8);
  ctx.quadraticCurveTo(-9, -24, 0, -42 - p * 0.4);
  ctx.closePath();
  ctx.fill();

  // Specular glass highlight on canopy
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-2, -37 - p * 0.4);
  ctx.quadraticCurveTo(-5, -25, -3, -15);
  ctx.stroke();
}

function drawTwinFins(ctx, p, baseOff, tipOff) {
  ctx.fillStyle = '#3c4c63';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * baseOff, 12);
    ctx.lineTo(s * tipOff, -22 - p * 0.2);
    ctx.lineTo(s * (tipOff - 8), -24 - p * 0.2);
    ctx.lineTo(s * (baseOff - 9), 12);
    ctx.closePath();
    ctx.fill();
  }
}

function drawNavLight(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, 1.3, 0, Math.PI * 2);
  ctx.fill();
}

export function drawDreadnoughtBoss(ctx, boss, camera, time) {
  if (!boss || !boss.alive) return;
  const center = projectWorldToScreen(camera, boss.x, boss.y, boss.z);
  if (!center || center.depth > 6400) return;

  const s = clamp(center.scale * 220, 28, 280);
  ctx.save();
  ctx.translate(center.x, center.y);

  // Armored flying battleship hull silhouette with recessed steel deck plating
  const hullGrad = ctx.createLinearGradient(0, -s * 0.45, 0, s * 0.42);
  hullGrad.addColorStop(0, '#5a6e8a');
  hullGrad.addColorStop(0.45, '#252f44');
  hullGrad.addColorStop(1, '#0e1422');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.36);
  ctx.lineTo(s * 0.42, -s * 0.24);
  ctx.lineTo(s * 1.14, -s * 0.04);
  ctx.lineTo(s * 0.98, s * 0.22);
  ctx.lineTo(s * 0.34, s * 0.32);
  ctx.lineTo(-s * 0.34, s * 0.32);
  ctx.lineTo(-s * 0.98, s * 0.22);
  ctx.lineTo(-s * 1.14, -s * 0.04);
  ctx.lineTo(-s * 0.42, -s * 0.24);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(136, 218, 255, 0.72)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Armor deck seam lines & amber rim accents
  ctx.strokeStyle = 'rgba(18, 24, 38, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-s * 0.88, s * 0.04); ctx.lineTo(s * 0.88, s * 0.04);
  ctx.moveTo(-s * 0.4, -s * 0.22); ctx.lineTo(-s * 0.34, s * 0.30);
  ctx.moveTo(s * 0.4, -s * 0.22); ctx.lineTo(s * 0.34, s * 0.30);
  ctx.stroke();

  // Command bridge superstructure
  ctx.fillStyle = '#364762';
  ctx.fillRect(-s * 0.24, -s * 0.46, s * 0.48, s * 0.2);
  ctx.strokeStyle = 'rgba(255, 196, 98, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-s * 0.24, -s * 0.46, s * 0.48, s * 0.2);
  ctx.fillStyle = '#ff5964';
  ctx.fillRect(-s * 0.16, -s * 0.4, s * 0.32, s * 0.055);

  // Glowing energy core & lift thrusters
  const pulse = 0.86 + 0.14 * Math.sin(time * 8);
  for (const tx of [-s * 0.62, 0, s * 0.62]) {
    const glow = ctx.createRadialGradient(tx, s * 0.14, 2, tx, s * 0.14, s * 0.22);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.35, tx === 0 ? '#ff4f62' : '#58f2e8');
    glow.addColorStop(1, 'rgba(88, 242, 232, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(tx, s * 0.14, s * 0.22 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Draw individual destructible turret hardpoints + crisp rail/laser tracer beams
  for (let i = 0; i < boss.turrets.length; i++) {
    const t = boss.turrets[i];
    const tp = projectWorldToScreen(camera, boss.x + t.ox, boss.y + t.oy, boss.z + t.oz);
    if (!tp) continue;
    const r = clamp(tp.scale * 20, 4, 14);
    ctx.save();
    if (t.alive && (i === 1 || i === 2)) {
      const aimX = tp.x + (i === 1 ? 150 : -130);
      const aimY = tp.y + 125;
      ctx.strokeStyle = 'rgba(255, 82, 98, 0.42)';
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(tp.x, tp.y); ctx.lineTo(aimX, aimY); ctx.stroke();
      ctx.strokeStyle = '#ffd6dc';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(tp.x, tp.y); ctx.lineTo(aimX, aimY); ctx.stroke();
    }
    ctx.fillStyle = t.alive ? '#ff4f5e' : '#323846';
    ctx.beginPath();
    ctx.arc(tp.x, tp.y, r, 0, Math.PI * 2);
    ctx.fill();
    if (t.alive) {
      ctx.strokeStyle = '#ffd966';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tp.x - r * 1.35, tp.y - r * 1.35, r * 2.7, r * 2.7);
    }
    ctx.restore();
  }
}

export function drawDroneSilhouette(ctx, proj, enemy, time) {
  const s = clamp(proj.scale * 44, 6, 56);
  ctx.save();
  ctx.translate(proj.x, proj.y);
  ctx.rotate(Math.sin(time * 2.5 + enemy.phase) * 0.14);

  ctx.fillStyle = enemy.spec.colorBody;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.45);
  ctx.lineTo(s * 1.15, s * 0.12);
  ctx.lineTo(s * 0.72, s * 0.38);
  ctx.lineTo(0, s * 0.18);
  ctx.lineTo(-s * 0.72, s * 0.38);
  ctx.lineTo(-s * 1.15, s * 0.12);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = enemy.spec.colorAccent;
  ctx.lineWidth = Math.max(1.2, s * 0.08);
  ctx.stroke();

  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 0.42);
  glow.addColorStop(0, '#fff2e6');
  glow.addColorStop(0.35, enemy.spec.colorAccent);
  glow.addColorStop(1, 'rgba(255, 64, 80, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawMissileMesh(ctx, proj, isFriendly) {
  const r = clamp(proj.scale * 16, 2.5, 11);
  ctx.save();
  ctx.translate(proj.x, proj.y);
  const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 2.4);
  if (isFriendly) {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.4, '#7af5ff');
    grad.addColorStop(1, 'rgba(255, 178, 72, 0)');
  } else {
    grad.addColorStop(0, '#fff6d6');
    grad.addColorStop(0.4, '#ff4f5e');
    grad.addColorStop(1, 'rgba(255, 48, 70, 0)');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
