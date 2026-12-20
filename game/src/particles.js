/**
 * Particle & tween system:
 * explosions, hit sparks, atmospheric anti-air flak bursts, floating score popups, and victory confetti.
 */
import { CANVAS_WIDTH, clamp } from './config.js';
import { projectWorldToScreen } from './projection.js';

export function createParticleSystem() {
  return {
    sparks: [],
    flaks: [],
    popups: [],
    confetti: [],
  };
}

export function spawnExplosion(ps, wx, wy, wz, count = 24) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (i % 3) * 0.25;
    const elev = ((i % 5) - 2) * 0.35;
    const spd = 140 + (i % 7) * 55;
    ps.sparks.push({
      x: wx, y: wy, z: wz,
      vx: Math.cos(a) * Math.cos(elev) * spd,
      vy: Math.sin(elev) * spd,
      vz: Math.sin(a) * Math.cos(elev) * spd,
      life: 0.55 + (i % 4) * 0.14,
      maxLife: 0.95,
      size: 16 + (i % 5) * 7,
      color: i % 3 === 0 ? '#fff6d6' : i % 3 === 1 ? '#ff9838' : '#ff4757',
    });
  }
}

export function spawnFlakBurst(ps, wx, wy, wz, radius = 92) {
  ps.flaks.push({ x: wx, y: wy, z: wz, radius, life: 1.4, maxLife: 1.4 });
}

export function spawnHitSparks(ps, wx, wy, wz) {
  spawnExplosion(ps, wx, wy, wz, 8);
}

export function spawnScorePopup(ps, text, x, y, color = '#ffd966') {
  ps.popups.push({ text, x, y, vy: -42, life: 1.25, maxLife: 1.25, color });
}

export function seedVictoryConfetti(ps, count = 64) {
  ps.confetti.length = 0;
  const colors = ['#ffd966', '#56f5eb', '#ff7a45', '#ffffff', '#ffbe4f'];
  for (let i = 0; i < count; i++) {
    ps.confetti.push({
      x: (i * 97) % CANVAS_WIDTH,
      y: ((i * 53) % 620) - 40,
      vx: Math.sin(i * 1.7) * 34,
      vy: 42 + (i % 6) * 16,
      rot: i * 0.45,
      vrot: (i % 2 === 0 ? 1 : -1) * 2.4,
      w: 8 + (i % 4) * 3,
      h: 4 + (i % 3) * 2,
      color: colors[i % colors.length],
    });
  }
}

export function updateParticles(ps, dt, isVictory) {
  for (let i = ps.sparks.length - 1; i >= 0; i--) {
    const s = ps.sparks[i];
    s.life -= dt;
    if (s.life <= 0) { ps.sparks.splice(i, 1); continue; }
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    s.vx *= 0.95; s.vy *= 0.95; s.vz *= 0.95;
  }
  for (let i = ps.flaks.length - 1; i >= 0; i--) {
    ps.flaks[i].life -= dt;
    if (ps.flaks[i].life <= 0) ps.flaks.splice(i, 1);
  }
  for (let i = ps.popups.length - 1; i >= 0; i--) {
    const p = ps.popups[i];
    p.life -= dt;
    if (p.life <= 0) { ps.popups.splice(i, 1); continue; }
    p.y += p.vy * dt;
  }
  if (isVictory) {
    for (let i = 0; i < ps.confetti.length; i++) {
      const c = ps.confetti[i];
      c.x = (c.x + c.vx * dt + CANVAS_WIDTH) % CANVAS_WIDTH;
      c.y = (c.y + c.vy * dt) % 740;
      c.rot += c.vrot * dt;
    }
  }
}

export function renderWorldParticles(ctx, ps, camera) {
  for (let i = 0; i < ps.flaks.length; i++) {
    const f = ps.flaks[i];
    const proj = projectWorldToScreen(camera, f.x, f.y, f.z);
    if (!proj) continue;
    const alpha = clamp(f.life / f.maxLife, 0, 1);
    const rad = clamp(f.radius * proj.scale, 12, 74) * (1.2 - alpha * 0.25);
    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.globalAlpha = alpha * 0.94;

    // Dark smoke puffs around core
    ctx.fillStyle = 'rgba(20, 22, 34, 0.72)';
    for (let p = 0; p < 5; p++) {
      const a = p * 1.26 + i;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rad * 0.36, Math.sin(a) * rad * 0.32, rad * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Expanding thin incandescent shockwave ring
    ctx.strokeStyle = 'rgba(255, 210, 124, 0.75)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.92, 0, Math.PI * 2);
    ctx.stroke();

    // Radial hot spark streaks
    ctx.strokeStyle = '#ffbe55';
    ctx.lineWidth = 1.6;
    for (let s = 0; s < 10; s++) {
      const a = (s / 10) * Math.PI * 2 + i * 0.7;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rad * 0.22, Math.sin(a) * rad * 0.22);
      ctx.lineTo(Math.cos(a) * rad * (0.72 + (s % 2) * 0.24), Math.sin(a) * rad * (0.72 + (s % 2) * 0.24));
      ctx.stroke();
    }

    // Crisp hot explosion core
    const core = ctx.createRadialGradient(0, 0, 1, 0, 0, rad * 0.42);
    core.addColorStop(0, '#fffbe6');
    core.addColorStop(0.45, '#ff9f43');
    core.addColorStop(1, 'rgba(255, 72, 48, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < ps.sparks.length; i++) {
    const s = ps.sparks[i];
    const proj = projectWorldToScreen(camera, s.x, s.y, s.z);
    if (!proj) continue;
    const alpha = clamp(s.life / s.maxLife, 0, 1);
    const rad = clamp(s.size * proj.scale, 2, 26) * alpha;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function renderScreenPopups(ctx, ps) {
  ctx.save();
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < ps.popups.length; i++) {
    const p = ps.popups[i];
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = '#07111e';
    ctx.fillText(p.text, p.x + 1.5, p.y + 1.5);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.restore();
}

export function renderConfetti(ctx, ps) {
  ctx.save();
  for (let i = 0; i < ps.confetti.length; i++) {
    const c = ps.confetti[i];
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
    ctx.restore();
  }
  ctx.restore();
}
