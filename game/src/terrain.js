/**
 * Multi-biome procedural terrain & weather renderer:
 * sculpted terraced mesas, natural rock arches, waterfalls, lighthouses, magma channels,
 * volumetric clouds, storm rain/lightning, and illuminated ILS/PAPI cliff & carrier runways.
 */
import { CANVAS_HEIGHT, CANVAS_WIDTH, clamp } from './config.js';
import { computeHorizonLine, projectDirectionToScreen, projectWorldToScreen } from './projection.js';

export function renderCanyonTerrain(ctx, world, camera, time, opts = {}) {
  const horizon = computeHorizonLine(camera);
  const lightning = opts.lightning || 0;
  const ilsVert = opts.ilsVert ?? 0;

  renderSkyAndOcean(ctx, world, camera, horizon, time, lightning);
  renderClouds(ctx, world, camera, time, lightning);
  if (world.biome.storm && lightning > 0.15) renderLightningBolt(ctx, time, lightning);
  renderDistantIslands(ctx, world, camera);
  if (world.magmaStreams.length > 0) renderMagmaStreams(ctx, world, camera, time);

  // Depth-sort sculpted mesas, rock arches, waterfalls, lighthouses, and runway back-to-front
  const drawables = [];
  for (let i = 0; i < world.mesas.length; i++) {
    const m = world.mesas[i];
    const p = projectWorldToScreen(camera, m.x, m.height * 0.4, m.z);
    if (p && p.depth < 8200) drawables.push({ kind: 'mesa', depth: p.depth, data: m });
  }
  for (let i = 0; i < world.arches.length; i++) {
    const a = world.arches[i];
    const p = projectWorldToScreen(camera, a.x, a.height * 0.6, a.z);
    if (p && p.depth < 7200) drawables.push({ kind: 'arch', depth: p.depth, data: a });
  }
  for (let i = 0; i < world.waterfalls.length; i++) {
    const wf = world.waterfalls[i];
    const p = projectWorldToScreen(camera, wf.x, wf.topY * 0.5, wf.z);
    if (p && p.depth < 6200) drawables.push({ kind: 'waterfall', depth: p.depth - 40, data: wf });
  }
  for (let i = 0; i < world.lighthouses.length; i++) {
    const lh = world.lighthouses[i];
    const p = projectWorldToScreen(camera, lh.x, lh.baseY + lh.height * 0.5, lh.z);
    if (p && p.depth < 7200) drawables.push({ kind: 'lighthouse', depth: p.depth, data: lh });
  }

  const rwProj = projectWorldToScreen(camera, world.runway.x, world.runway.y, world.runway.z);
  if (rwProj && rwProj.depth < 9500) {
    drawables.push({ kind: 'runway', depth: rwProj.depth, data: world.runway });
  }

  drawables.sort((a, b) => b.depth - a.depth);
  for (let i = 0; i < drawables.length; i++) {
    const item = drawables[i];
    if (item.kind === 'mesa') drawTerracedMesa(ctx, item.data, world.biome, camera, item.depth, lightning);
    else if (item.kind === 'arch') drawRockArch(ctx, item.data, world.biome, camera, item.depth);
    else if (item.kind === 'waterfall') drawWaterfall(ctx, item.data, camera, time);
    else if (item.kind === 'lighthouse') drawLighthouse(ctx, item.data, camera, time);
    else drawCliffRunway(ctx, item.data, camera, time, ilsVert);
  }
}

export function renderStormRain(ctx, time, intensity = 1) {
  ctx.save();
  ctx.strokeStyle = `rgba(186, 224, 255, ${(0.32 * intensity).toFixed(2)})`;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 0; i < 110; i++) {
    const rx = ((i * 137 + time * 520) % (CANVAS_WIDTH + 160)) - 80;
    const ry = ((i * 89 + time * 1180) % (CANVAS_HEIGHT + 120)) - 60;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 14, ry + 34);
  }
  ctx.stroke();
  ctx.restore();
}

function renderSkyAndOcean(ctx, world, camera, horizon, time, lightning) {
  const b = world.biome;
  ctx.save();
  ctx.translate(horizon.cx, horizon.cy);
  ctx.rotate(-horizon.roll);

  const span = CANVAS_WIDTH * 1.45;
  const skyH = CANVAS_HEIGHT * 1.45;
  const seaH = CANVAS_HEIGHT * 1.45;

  const skyGrad = ctx.createLinearGradient(0, -skyH * 0.75, 0, 20);
  skyGrad.addColorStop(0, b.skyTop);
  skyGrad.addColorStop(0.45, b.skyMid);
  skyGrad.addColorStop(0.78, b.skyWarm);
  skyGrad.addColorStop(1, b.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-span, -skyH, span * 2, skyH + 16);

  if (lightning > 0.05) {
    ctx.fillStyle = `rgba(198, 228, 255, ${(lightning * 0.28).toFixed(2)})`;
    ctx.fillRect(-span, -skyH, span * 2, skyH + 16);
  }

  const seaGrad = ctx.createLinearGradient(0, 0, 0, seaH * 0.65);
  seaGrad.addColorStop(0, b.oceanHorizon);
  seaGrad.addColorStop(0.24, b.oceanMid);
  seaGrad.addColorStop(0.65, b.oceanDeep);
  seaGrad.addColorStop(1, '#040d18');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(-span, 0, span * 2, seaH);

  ctx.strokeStyle = b.storm ? 'rgba(130, 195, 235, 0.14)' : b.volcanic ? 'rgba(255, 130, 72, 0.16)' : 'rgba(255, 213, 132, 0.14)';
  for (let i = 1; i <= 14; i++) {
    const t = i / 14;
    const y = Math.pow(t, 2.25) * 440 + ((time * 18) % 16) * t;
    ctx.lineWidth = 1 + t * 1.8;
    ctx.beginPath();
    ctx.moveTo(-span * 0.75, y);
    ctx.lineTo(span * 0.75, y);
    ctx.stroke();
  }

  const hazeGrad = ctx.createLinearGradient(0, -56, 0, 48);
  const [fr, fg, fb] = b.fogRgb;
  hazeGrad.addColorStop(0, `rgba(${fr}, ${fg}, ${fb}, 0)`);
  hazeGrad.addColorStop(0.5, `rgba(${fr}, ${fg}, ${fb}, 0.42)`);
  hazeGrad.addColorStop(1, `rgba(${fr}, ${fg}, ${fb}, 0)`);
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(-span, -56, span * 2, 104);
  ctx.restore();

  // Sun or storm moon + volumetric sunbeams
  const sun = projectDirectionToScreen(camera, world.sunAzimuth, world.sunElevation);
  if (sun && sun.x > -240 && sun.x < CANVAS_WIDTH + 240) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 10, sun.x, sun.y, b.storm ? 170 : 260);
    halo.addColorStop(0, b.storm ? 'rgba(215, 238, 255, 0.78)' : 'rgba(255, 248, 220, 0.96)');
    halo.addColorStop(0.25, b.storm ? 'rgba(110, 168, 220, 0.30)' : 'rgba(255, 206, 106, 0.62)');
    halo.addColorStop(1, 'rgba(245, 128, 66, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, b.storm ? 170 : 260, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = b.sunCore;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, b.storm ? 24 : 38, 0, Math.PI * 2);
    ctx.fill();

    if (!b.storm) {
      // Shimmering golden sun-path reflection across the ocean waves
      ctx.save();
      for (let i = 0; i < 16; i++) {
        const f = i / 16;
        const gy = horizon.cy + 12 + Math.pow(f, 1.72) * 315;
        const gw = 28 + f * 185 + Math.sin(time * 3.1 + i * 1.4) * 16;
        ctx.fillStyle = `rgba(255, 214, 128, ${(0.34 - f * 0.22).toFixed(3)})`;
        ctx.fillRect(sun.x - gw * 0.5, gy, gw, 2.2 + f * 2.4);
      }
      ctx.restore();

      ctx.save();
      ctx.translate(sun.x, sun.y);
      for (let ray = 0; ray < 7; ray++) {
        const ang = -0.52 + ray * 0.175;
        ctx.save();
        ctx.rotate(ang);
        const beam = ctx.createLinearGradient(0, 0, 0, 440);
        beam.addColorStop(0, 'rgba(255, 228, 160, 0.17)');
        beam.addColorStop(0.6, 'rgba(255, 176, 86, 0.05)');
        beam.addColorStop(1, 'rgba(255, 176, 86, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(-14, 24);
        ctx.lineTo(14, 24);
        ctx.lineTo(66, 440);
        ctx.lineTo(-66, 440);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }
}

function renderLightningBolt(ctx, time, intensity) {
  ctx.save();
  const bx = 280 + ((Math.floor(time * 2) * 317) % 720);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = '#a4c8ff';
  ctx.shadowBlur = 20;

  const pts = [{ x: bx, y: 6 }];
  let x = bx;
  let y = 6;
  for (let s = 1; s <= 8; s++) {
    x += (s % 2 === 0 ? -1 : 1) * (16 + (s * 9) % 24);
    y += 40;
    pts.push({ x, y });
  }

  // Outer indigo-cyan glow stroke + bright white core
  ctx.strokeStyle = `rgba(148, 212, 255, ${(0.55 * intensity).toFixed(2)})`;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();

  ctx.strokeStyle = `rgba(244, 250, 255, ${(0.96 * intensity).toFixed(2)})`;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Secondary forked branches
  ctx.lineWidth = 1.6;
  for (const idx of [2, 4]) {
    const start = pts[idx];
    const dir = idx === 2 ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(start.x + dir * 28, start.y + 28);
    ctx.lineTo(start.x + dir * 52, start.y + 62);
    ctx.stroke();
  }
  ctx.restore();
}

function renderClouds(ctx, world, camera, time, lightning) {
  const storm = world.biome.storm;
  for (let i = 0; i < world.clouds.length; i++) {
    const c = world.clouds[i];
    const p = projectDirectionToScreen(camera, c.azimuth + time * 0.002, c.elevation);
    if (!p || p.x < -220 || p.x > CANVAS_WIDTH + 220 || p.y < -120 || p.y > CANVAS_HEIGHT * 0.72) continue;

    const r = 46 * c.scale;
    ctx.save();
    for (let k = 0; k < c.puffs; k++) {
      const ox = (k - (c.puffs - 1) * 0.5) * r * 1.12;
      const oy = Math.sin(k * 1.8) * r * 0.18;
      const pr = r * (0.82 + (k % 2) * 0.28);
      ctx.save();
      ctx.translate(p.x + ox, p.y + oy);
      ctx.scale(1.85, 0.5);
      const grad = ctx.createRadialGradient(0, -pr * 0.15, pr * 0.08, 0, 0, pr);
      if (storm) {
        const flash = Math.round(lightning * 75);
        grad.addColorStop(0, `rgba(${52 + flash}, ${46 + flash}, ${96 + flash}, 0.56)`);
        grad.addColorStop(0.55, 'rgba(24, 20, 56, 0.34)');
        grad.addColorStop(1, 'rgba(10, 12, 32, 0)');
      } else {
        grad.addColorStop(0, c.warmth > 0.45 ? 'rgba(255, 224, 152, 0.48)' : 'rgba(252, 186, 132, 0.38)');
        grad.addColorStop(0.55, 'rgba(182, 92, 92, 0.16)');
        grad.addColorStop(1, 'rgba(98, 56, 86, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}

function renderDistantIslands(ctx, world, camera) {
  for (let i = 0; i < world.islands.length; i++) {
    const isl = world.islands[i];
    const base = projectWorldToScreen(camera, isl.x, 0, isl.z);
    if (!base || base.depth > 9500 || base.x < -300 || base.x > CANVAS_WIDTH + 300) continue;
    const w = isl.width * base.scale;
    const h = isl.height * base.scale;
    if (w < 12) continue;

    ctx.fillStyle = world.biome.storm ? 'rgba(18, 32, 48, 0.72)' : 'rgba(84, 62, 82, 0.68)';
    ctx.beginPath();
    ctx.moveTo(base.x - w * 0.55, base.y);
    ctx.lineTo(base.x - w * 0.28, base.y - h * 0.72);
    ctx.lineTo(base.x - w * 0.05, base.y - h * 0.55);
    ctx.lineTo(base.x + w * 0.16, base.y - h);
    ctx.lineTo(base.x + w * 0.42, base.y - h * 0.42);
    ctx.lineTo(base.x + w * 0.58, base.y);
    ctx.closePath();
    ctx.fill();
  }
}

function renderMagmaStreams(ctx, world, camera, time) {
  const pulse = 0.75 + 0.25 * Math.sin(time * 3.4);
  for (let i = 0; i < world.magmaStreams.length; i++) {
    const ms = world.magmaStreams[i];
    const sA = Math.sin(ms.angle) * ms.length * 0.5;
    const cA = Math.cos(ms.angle) * ms.length * 0.5;
    const a = projectWorldToScreen(camera, ms.x - sA, 6, ms.z - cA);
    const b = projectWorldToScreen(camera, ms.x + sA, 6, ms.z + cA);
    if (!a || !b) continue;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 110, 36, ${(0.72 * pulse).toFixed(2)})`;
    ctx.lineWidth = clamp(a.scale * ms.width * 0.45, 3, 22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
}

function drawTerracedMesa(ctx, mesa, biome, camera, depth, lightning) {
  // Two-tier sculpted terraced canyon formation (broad talus skirt + tapered upper spire/plateau)
  const haze = clamp((depth - 900) / 6800, 0, 0.72);
  drawMesaTier(ctx, mesa.x, mesa.z, mesa.width * 1.06, mesa.depth * 1.06, 0, mesa.height * 0.48, 0.84, biome, camera, haze, mesa.tint, lightning);
  drawMesaTier(ctx, mesa.x, mesa.z, mesa.width * 0.82, mesa.depth * 0.82, mesa.height * 0.46, mesa.height, mesa.spire ? 0.36 : 0.68, biome, camera, haze, mesa.tint, lightning);
}

function drawMesaTier(ctx, cx, cz, w, d, y0, y1, topShrink, biome, camera, haze, tint, lightning) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const b0 = projectWorldToScreen(camera, cx - hw, y0, cz - hd);
  const b1 = projectWorldToScreen(camera, cx + hw, y0, cz - hd);
  const b2 = projectWorldToScreen(camera, cx + hw, y0, cz + hd);
  const b3 = projectWorldToScreen(camera, cx - hw, y0, cz + hd);
  const t0 = projectWorldToScreen(camera, cx - hw * topShrink, y1, cz - hd * topShrink);
  const t1 = projectWorldToScreen(camera, cx + hw * topShrink, y1, cz - hd * topShrink);
  const t2 = projectWorldToScreen(camera, cx + hw * topShrink, y1, cz + hd * topShrink);
  const t3 = projectWorldToScreen(camera, cx - hw * topShrink, y1, cz + hd * topShrink);
  if (!b0 || !b1 || !b2 || !b3 || !t0 || !t1 || !t2 || !t3) return;

  const faces = [
    { pts: [b0, b1, t1, t0], light: 0.78 },
    { pts: [b1, b2, t2, t1], light: 1.05 },
    { pts: [b2, b3, t3, t2], light: 0.44 },
    { pts: [b3, b0, t0, t3], light: 0.28 },
  ];
  faces.sort((a, b) => avgDepth(b.pts) - avgDepth(a.pts));

  for (let i = 0; i < faces.length; i++) {
    const f = faces[i];
    const topY = Math.min(f.pts[2].y, f.pts[3].y);
    const botY = Math.max(f.pts[0].y, f.pts[1].y);
    const grad = ctx.createLinearGradient(0, topY, 0, botY);
    grad.addColorStop(0, blendBiomeMesa(biome, f.light * 1.15 + lightning * 0.35, haze, tint));
    grad.addColorStop(1, blendBiomeMesa(biome, f.light * 0.62 + lightning * 0.2, Math.min(0.86, haze + 0.1), tint));
    ctx.fillStyle = grad;
    fillPoly(ctx, f.pts);

    // Horizontal geological rock strata bands
    for (const [f0, f1, alpha] of [[0.26, 0.34, 0.18], [0.54, 0.64, 0.24], [0.78, 0.84, 0.15]]) {
      ctx.fillStyle = `rgba(38, 16, 22, ${(alpha * (1 - haze)).toFixed(2)})`;
      fillPoly(ctx, [
        lerpPt(f.pts[0], f.pts[3], f0),
        lerpPt(f.pts[1], f.pts[2], f0),
        lerpPt(f.pts[1], f.pts[2], f1),
        lerpPt(f.pts[0], f.pts[3], f1),
      ]);
    }
  }

  ctx.fillStyle = blendBiomeMesa(biome, 1.2 + lightning * 0.4, haze, tint);
  fillPoly(ctx, [t0, t1, t2, t3]);
  ctx.strokeStyle = biome.storm
    ? `rgba(148, 208, 255, ${(0.28 * (1 - haze)).toFixed(2)})`
    : `rgba(255, 208, 134, ${(0.42 * (1 - haze)).toFixed(2)})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(t0.x, t0.y);
  ctx.lineTo(t1.x, t1.y);
  ctx.lineTo(t2.x, t2.y);
  ctx.stroke();
}

function drawRockArch(ctx, arch, biome, camera, depth) {
  const rightX = Math.cos(arch.heading);
  const rightZ = -Math.sin(arch.heading);
  const half = arch.span * 0.5;
  const haze = clamp((depth - 900) / 6800, 0, 0.7);

  const lBase = projectWorldToScreen(camera, arch.x - rightX * half, 0, arch.z - rightZ * half);
  const rBase = projectWorldToScreen(camera, arch.x + rightX * half, 0, arch.z + rightZ * half);
  const lTop = projectWorldToScreen(camera, arch.x - rightX * (half * 0.78), arch.height * 0.86, arch.z - rightZ * (half * 0.78));
  const rTop = projectWorldToScreen(camera, arch.x + rightX * (half * 0.78), arch.height * 0.86, arch.z + rightZ * (half * 0.78));
  const crown = projectWorldToScreen(camera, arch.x, arch.height, arch.z);
  const underCrown = projectWorldToScreen(camera, arch.x, arch.height * 0.76, arch.z);
  if (!lBase || !rBase || !lTop || !rTop || !crown || !underCrown) return;

  const colW = clamp(lBase.scale * arch.thickness, 12, 95);
  ctx.save();
  ctx.fillStyle = blendBiomeMesa(biome, 0.85, haze, 0.1);
  // Left & right sculpted stone piers
  ctx.beginPath();
  ctx.moveTo(lBase.x - colW * 0.7, lBase.y);
  ctx.lineTo(lBase.x + colW * 0.5, lBase.y);
  ctx.lineTo(lTop.x + colW * 0.4, lTop.y);
  ctx.lineTo(lTop.x - colW * 0.5, lTop.y);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(rBase.x - colW * 0.5, rBase.y);
  ctx.lineTo(rBase.x + colW * 0.7, rBase.y);
  ctx.lineTo(rTop.x + colW * 0.5, rTop.y);
  ctx.lineTo(rTop.x - colW * 0.4, rTop.y);
  ctx.closePath();
  ctx.fill();

  // Natural curved sandstone arch span
  ctx.fillStyle = blendBiomeMesa(biome, 1.08, haze, 0.12);
  ctx.beginPath();
  ctx.moveTo(lTop.x - colW * 0.45, lTop.y);
  ctx.quadraticCurveTo(crown.x, crown.y - colW * 0.45, rTop.x + colW * 0.45, rTop.y);
  ctx.lineTo(rTop.x - colW * 0.35, rTop.y + colW * 0.18);
  ctx.quadraticCurveTo(underCrown.x, underCrown.y, lTop.x + colW * 0.35, lTop.y + colW * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawWaterfall(ctx, wf, camera, time) {
  // Subtle coastal mist & spray plumes at canyon base (no hard vertical rectangle)
  const bot = projectWorldToScreen(camera, wf.x, 18, wf.z);
  if (!bot || bot.depth > 5600) return;
  const r = clamp(bot.scale * wf.width * 1.4, 10, 62);
  const pulse = 0.85 + 0.15 * Math.sin(time * 3.2 + wf.phase);
  ctx.save();
  for (let k = -1; k <= 1; k++) {
    const mx = bot.x + k * r * 0.65;
    const my = bot.y - Math.abs(k) * r * 0.12;
    const mr = r * (k === 0 ? 1.15 : 0.85) * pulse;
    const mist = ctx.createRadialGradient(mx, my, 2, mx, my, mr);
    mist.addColorStop(0, 'rgba(235, 248, 255, 0.32)');
    mist.addColorStop(0.55, 'rgba(186, 232, 244, 0.14)');
    mist.addColorStop(1, 'rgba(160, 220, 240, 0)');
    ctx.fillStyle = mist;
    ctx.beginPath();
    ctx.ellipse(mx, my, mr * 1.45, mr * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLighthouse(ctx, lh, camera, time) {
  const base = projectWorldToScreen(camera, lh.x, lh.baseY, lh.z);
  const top = projectWorldToScreen(camera, lh.x, lh.baseY + lh.height, lh.z);
  if (!base || !top) return;
  const w = clamp(base.scale * 42, 4, 24);

  ctx.save();
  ctx.fillStyle = '#cfdbe8';
  ctx.beginPath();
  ctx.moveTo(base.x - w * 0.55, base.y);
  ctx.lineTo(base.x + w * 0.55, base.y);
  ctx.lineTo(top.x + w * 0.32, top.y);
  ctx.lineTo(top.x - w * 0.32, top.y);
  ctx.closePath();
  ctx.fill();

  // Soft-fading volumetric lighthouse beam (feathered oval halo, zero harsh cutoff edges)
  const beamAngle = Math.sin(time * 1.2 + lh.beamPhase) * 0.5;
  const beamLen = clamp(top.scale * 860, 75, 270);
  ctx.translate(top.x, top.y);
  ctx.rotate(beamAngle);
  ctx.save();
  ctx.translate(beamLen * 0.48, 0);
  ctx.scale(1, 0.22);
  const beamGrad = ctx.createRadialGradient(-beamLen * 0.45, 0, 2, 0, 0, beamLen * 0.55);
  beamGrad.addColorStop(0, 'rgba(255, 246, 200, 0.62)');
  beamGrad.addColorStop(0.45, 'rgba(255, 224, 140, 0.20)');
  beamGrad.addColorStop(1, 'rgba(255, 224, 140, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.arc(0, 0, beamLen * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Glowing lantern room halo
  const bulb = ctx.createRadialGradient(0, 0, 1, 0, 0, clamp(w * 1.5, 8, 22));
  bulb.addColorStop(0, '#fffce0');
  bulb.addColorStop(0.4, 'rgba(255, 226, 130, 0.55)');
  bulb.addColorStop(1, 'rgba(255, 226, 130, 0)');
  ctx.fillStyle = bulb;
  ctx.beginPath();
  ctx.arc(0, 0, clamp(w * 1.5, 8, 22), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCliffRunway(ctx, rw, camera, time, ilsVert) {
  const sinH = Math.sin(rw.heading);
  const cosH = Math.cos(rw.heading);
  const rightX = cosH;
  const rightZ = -sinH;
  const halfL = rw.length * 0.5;
  const halfW = rw.width * 0.5;
  const mesaW = rw.mesaWidth * 0.5;

  const pt = (fwd, lat, y) =>
    projectWorldToScreen(camera, rw.x + sinH * fwd + rightX * lat, y, rw.z + cosH * fwd + rightZ * lat);

  const c0 = pt(-halfL - 80, -mesaW, 0);
  const c1 = pt(-halfL - 80, mesaW, 0);
  const p0 = pt(-halfL - 50, -mesaW * 0.88, rw.y);
  const p1 = pt(-halfL - 50, mesaW * 0.88, rw.y);
  const p2 = pt(halfL + 50, mesaW * 0.88, rw.y);
  const p3 = pt(halfL + 50, -mesaW * 0.88, rw.y);
  if (c0 && c1 && p0 && p1) {
    ctx.fillStyle = rw.isCarrier ? '#202a38' : '#4a262a';
    fillPoly(ctx, [c0, c1, p1, p0]);
  }
  if (p0 && p1 && p2 && p3) {
    ctx.fillStyle = rw.isCarrier ? '#2f3a4a' : '#5c463d';
    fillPoly(ctx, [p0, p1, p2, p3]);
  }

  const r0 = pt(-halfL, -halfW, rw.y + 3);
  const r1 = pt(-halfL, halfW, rw.y + 3);
  const r2 = pt(halfL, halfW, rw.y + 3);
  const r3 = pt(halfL, -halfW, rw.y + 3);
  if (!r0 || !r1 || !r2 || !r3) return;

  ctx.fillStyle = '#222833';
  fillPoly(ctx, [r0, r1, r2, r3]);

  // Glowing amber edge lines
  ctx.strokeStyle = '#f5be4f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(r0.x, r0.y);
  ctx.lineTo(r3.x, r3.y);
  ctx.moveTo(r1.x, r1.y);
  ctx.lineTo(r2.x, r2.y);
  ctx.stroke();

  // Threshold piano keys
  for (let k = -3; k <= 3; k++) {
    if (k === 0) continue;
    const ta = pt(-halfL + 22, k * 28, rw.y + 5);
    const tb = pt(-halfL + 110, k * 28, rw.y + 5);
    if (ta && tb) {
      ctx.strokeStyle = '#f8f3e6';
      ctx.lineWidth = clamp(ta.scale * 14, 1.5, 5);
      ctx.beginPath();
      ctx.moveTo(ta.x, ta.y);
      ctx.lineTo(tb.x, tb.y);
      ctx.stroke();
    }
  }

  // Dashed centerline
  for (let i = -3; i <= 4; i++) {
    const a = pt(i * 125 - 35, 0, rw.y + 5);
    const b = pt(i * 125 + 35, 0, rw.y + 5);
    if (a && b) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = clamp(a.scale * 13, 1.5, 5);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  // Approach Lighting System (ALSF) lead-in strobe bars before threshold
  for (let s = 1; s <= 4; s++) {
    const la = pt(-halfL - s * 115, -36, rw.y + 4);
    const lb = pt(-halfL - s * 115, 36, rw.y + 4);
    if (la && lb) {
      ctx.strokeStyle = s === 1 ? 'rgba(86, 245, 158, 0.85)' : 'rgba(255, 244, 210, 0.65)';
      ctx.lineWidth = clamp(la.scale * 16, 2, 5);
      ctx.beginPath();
      ctx.moveTo(la.x, la.y);
      ctx.lineTo(lb.x, lb.y);
      ctx.stroke();
    }
  }

  // Painted runway number "27" past threshold piano keys
  const numPt = pt(-halfL + 195, 0, rw.y + 5);
  if (numPt && numPt.scale * 100 > 10) {
    ctx.save();
    ctx.fillStyle = 'rgba(248, 243, 230, 0.88)';
    ctx.font = `900 ${Math.round(clamp(numPt.scale * 62, 10, 28))}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('27', numPt.x, numPt.y);
    ctx.restore();
  }

  // 4-Lamp PAPI (Precision Approach Path Indicator) with soft glow halos
  const whites = ilsVert > 0.45 ? 4 : ilsVert > 0.15 ? 3 : ilsVert > -0.15 ? 2 : ilsVert > -0.45 ? 1 : 0;
  for (let i = 0; i < 4; i++) {
    const lamp = pt(-halfL + 165, -halfW - 36 - i * 28, rw.y + 16);
    if (!lamp) continue;
    const isWhite = i < whites;
    const rad = clamp(lamp.scale * 22, 3, 9);
    const halo = ctx.createRadialGradient(lamp.x, lamp.y, 1, lamp.x, lamp.y, rad * 2.2);
    halo.addColorStop(0, isWhite ? 'rgba(255, 253, 240, 0.9)' : 'rgba(255, 66, 82, 0.9)');
    halo.addColorStop(1, 'rgba(255, 66, 82, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, rad * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isWhite ? '#fffdf0' : '#ff4252';
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, rad * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing green threshold + amber edge runway beacons
  const pulse = 0.72 + 0.28 * Math.sin(time * 5.4);
  for (let i = -3; i <= 3; i++) {
    for (const side of [-1, 1]) {
      const b = pt(i * 190, side * (halfW + 10), rw.y + 12);
      if (!b) continue;
      const rad = clamp(b.scale * 22, 2.4, 8.5);
      ctx.fillStyle = i === -3 ? `rgba(76, 250, 178, ${pulse.toFixed(2)})` : `rgba(255, 204, 96, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function lerpPt(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function avgDepth(pts) {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) sum += pts[i].depth;
  return sum / pts.length;
}

function fillPoly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
}

function blendBiomeMesa(biome, light, haze, tint) {
  const [br, bg, bb] = biome.mesaBaseRgb;
  const [lr, lg, lb] = biome.mesaLitRgb;
  const [fr, fg, fb] = biome.fogRgb;
  const f = clamp(light * 0.72 + tint * 0.3, 0, 1.35);
  const r0 = clamp(Math.round(br + (lr - br) * f), 12, 245);
  const g0 = clamp(Math.round(bg + (lg - bg) * f), 14, 215);
  const b0 = clamp(Math.round(bb + (lb - bb) * f), 18, 210);
  return `rgb(${Math.round(r0 + (fr - r0) * haze)}, ${Math.round(g0 + (fg - g0) * haze)}, ${Math.round(b0 + (fb - b0) * haze)})`;
}
