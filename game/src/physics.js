/**
 * Authentic arcade flight physics:
 * pitch, roll/turn, throttle/boost, flaps (UP/TAKEOFF/FULL), landing gear drag,
 * crosswind & turbulence, thermal updrafts, AOA, G-force, ILS glideslope, and FPM touchdown rating.
 */
import { FLIGHT_CONFIG, clamp } from './config.js';
import { sampleTerrainElevation } from './world.js';

export function updateFlightPhysics(aircraft, input, world, dt, events) {
  aircraft.time += dt;
  if (aircraft.hitFlash > 0) aircraft.hitFlash = Math.max(0, aircraft.hitFlash - dt * 2.6);

  const af = aircraft.airframe;
  const bonus = aircraft.refitBonus || {};
  const turnMult = (af?.turnMult || 1) * (1 + (bonus.turn || 0));
  const pitchMult = af?.pitchMult || 1;

  const pitchCmd = clamp(input.pitch + input.mousePitch * 0.42, -1, 1);
  const rollCmd = clamp(input.roll + input.mouseRoll * 0.55, -1, 1);

  const prevPitch = aircraft.pitch;
  if (Math.abs(pitchCmd) > 0.02) {
    aircraft.pitch = clamp(aircraft.pitch + pitchCmd * FLIGHT_CONFIG.pitchRate * pitchMult * dt, -FLIGHT_CONFIG.maxPitch, FLIGHT_CONFIG.maxPitch);
  } else {
    aircraft.pitch *= Math.max(0, 1 - dt * 1.45);
  }

  if (Math.abs(rollCmd) > 0.02) {
    aircraft.roll = clamp(aircraft.roll + rollCmd * FLIGHT_CONFIG.rollRate * turnMult * dt, -FLIGHT_CONFIG.maxRoll, FLIGHT_CONFIG.maxRoll);
  } else {
    aircraft.roll *= Math.max(0, 1 - dt * 2.8);
  }

  // Storm turbulence micro-buffet
  const turb = world.biome.storm ? Math.sin(aircraft.time * 7.3) * 0.014 : 0;
  aircraft.heading += (aircraft.roll * FLIGHT_CONFIG.turnFactor * turnMult + turb) * dt;

  // Flaps & Landing Gear aerodynamics
  const flapDrag = aircraft.flaps * 46;
  const gearDrag = aircraft.gearDown ? 58 : 0;
  const flapLiftBonus = aircraft.flaps * 28;
  const effectiveStall = Math.max(150, (aircraft.stallSpeed || 265) - aircraft.flaps * 36);

  aircraft.boosting = Boolean(input.boost && aircraft.boost > 2);
  if (aircraft.boosting) {
    aircraft.boost = Math.max(0, aircraft.boost - dt * 34);
    aircraft.speed = Math.min(aircraft.maxSpeed, aircraft.speed + FLIGHT_CONFIG.boostAccel * dt);
  } else {
    aircraft.boost = Math.min(100, aircraft.boost + dt * 14);
    const targetSpeed = Math.max(FLIGHT_CONFIG.minSpeed, aircraft.cruiseSpeed - aircraft.pitch * 130 - flapDrag - gearDrag);
    if (aircraft.speed > targetSpeed) {
      aircraft.speed = Math.max(targetSpeed, aircraft.speed - FLIGHT_CONFIG.dragRate * dt);
    } else {
      aircraft.speed = Math.min(targetSpeed, aircraft.speed + 95 * dt);
    }
  }
  aircraft.speed = clamp(aircraft.speed, FLIGHT_CONFIG.minSpeed, aircraft.maxSpeed);

  // Stall, AOA, and G-Force telemetry
  const pitchRateNow = (aircraft.pitch - prevPitch) / Math.max(0.001, dt);
  aircraft.aoa = clamp(2.2 + aircraft.pitch * 14 + (aircraft.cruiseSpeed - aircraft.speed) * 0.015 - aircraft.flaps * 1.8, -6, 24);
  aircraft.gForce = clamp(1.0 + Math.abs(aircraft.roll) * 1.9 + pitchRateNow * 1.6, 0.3, 7.5);
  aircraft.stallWarning = aircraft.speed < effectiveStall && aircraft.pitch > 0.14;
  if (aircraft.stallWarning) {
    aircraft.pitch -= 0.45 * dt;
    if (events?.onStall) events.onStall();
  }

  // Integrate world position + crosswind drift + Caldera thermal updrafts
  const moveSpeed = aircraft.speed * FLIGHT_CONFIG.worldScale;
  const cosP = Math.cos(aircraft.pitch);
  const windRad = (world.biome.windDeg * Math.PI) / 180;
  const windPush = world.biome.windSpeed * 0.42;

  let thermalLift = 0;
  for (let i = 0; i < world.thermals.length; i++) {
    const th = world.thermals[i];
    if (Math.hypot(aircraft.x - th.x, aircraft.z - th.z) < th.radius) thermalLift = th.lift;
  }

  const prevY = aircraft.y;
  aircraft.x += (Math.sin(aircraft.heading) * cosP * moveSpeed + Math.sin(windRad) * windPush) * dt;
  aircraft.z += (Math.cos(aircraft.heading) * cosP * moveSpeed + Math.cos(windRad) * windPush) * dt;
  aircraft.y += (Math.sin(aircraft.pitch) * moveSpeed * 1.35 + flapLiftBonus * 0.22 + thermalLift * 0.35) * dt;
  aircraft.y = clamp(aircraft.y, 40, FLIGHT_CONFIG.maxAltitude);
  aircraft.vsiFpm = Math.round(((aircraft.y - prevY) / Math.max(0.001, dt)) * 60);

  // Shield regeneration
  if (aircraft.shieldDelay > 0) {
    aircraft.shieldDelay = Math.max(0, aircraft.shieldDelay - dt);
  } else if (aircraft.shield < aircraft.maxShield) {
    aircraft.shield = Math.min(aircraft.maxShield, aircraft.shield + FLIGHT_CONFIG.shieldRegenRate * dt);
  }

  // ILS Localizer & Glideslope computation to runway
  const rw = world.runway;
  const rdx = aircraft.x - rw.x;
  const rdz = aircraft.z - rw.z;
  const rwFwd = rdx * Math.sin(rw.heading) + rdz * Math.cos(rw.heading);
  const rwLat = rdx * Math.cos(rw.heading) - rdz * Math.sin(rw.heading);
  const distToThresh = Math.max(100, -(rwFwd + rw.length * 0.45));
  const idealAlt = rw.y + distToThresh * 0.145;
  aircraft.ilsActive = rwFwd < 400 && Math.abs(rwFwd) < 4800 && Math.abs(rwLat) < 1600;
  aircraft.ilsHoriz = clamp(rwLat / 280, -1, 1);
  aircraft.ilsVert = clamp((aircraft.y - idealAlt) / 220, -1, 1);

  // Terrain clearance & runway landing check
  const groundH = sampleTerrainElevation(world, aircraft.x, aircraft.z);
  aircraft.lowAltWarning = aircraft.y - groundH < 150 && !aircraft.gearDown;

  const onRunway =
    Math.abs(rwFwd) < rw.length * 0.54 &&
    Math.abs(rwLat) < rw.width * 0.65 &&
    aircraft.y <= rw.y + 120 &&
    aircraft.y >= rw.y - 30;

  if (onRunway && events?.onRunwayApproach) {
    const fpm = Math.abs(aircraft.vsiFpm);
    const grade = aircraft.gearDown ? (fpm < 260 ? 'BUTTER' : fpm < 520 ? 'FIRM' : 'HARD') : 'GEAR-UP';
    events.onRunwayApproach(fpm, grade);
    aircraft.y = Math.max(aircraft.y, rw.y + 24);
    return;
  }

  if (aircraft.y < groundH + 34) {
    aircraft.y = groundH + 46;
    aircraft.pitch = Math.max(0.16, aircraft.pitch);
    applyAircraftDamage(aircraft, 22, events);
  }
}

export function applyAircraftDamage(aircraft, amount, events) {
  aircraft.shieldDelay = FLIGHT_CONFIG.shieldRegenDelay;
  aircraft.hitFlash = 1;
  let remaining = amount;

  if (aircraft.shield > 0) {
    const absorbed = Math.min(aircraft.shield, remaining);
    aircraft.shield -= absorbed;
    remaining -= absorbed;
  }
  if (remaining > 0) {
    aircraft.hull = Math.max(0, aircraft.hull - remaining);
  }
  if (events?.onHit) events.onHit(amount, aircraft.hull <= 0);
}
