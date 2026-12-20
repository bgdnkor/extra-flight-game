/**
 * Deterministic multi-biome world layout:
 * sculpted terraced mesas, natural rock arches, waterfalls, lighthouses, magma channels,
 * updraft thermals, clouds, ring course, enemy spawns, Aether Dreadnought boss, and ILS runway.
 */
import { BIOMES, createSeededRng, TOTAL_RINGS } from './config.js';

export function buildCanyonWorld(seed, difficulty, biomeId = 'sunspire') {
  const biome = BIOMES.find((b) => b.id === biomeId) || BIOMES[0];
  const rng = createSeededRng(seed + biomeId.charCodeAt(0) * 31);
  const waypoints = generateCanyonSpine(rng);
  const rings = generateRingCourse(waypoints);
  const mesas = generateTerracedMesas(waypoints, rng, biome);
  const arches = biome.id === 'sunspire' ? generateRockArches(waypoints, rng) : [];
  const waterfalls = biome.id === 'sunspire' ? generateWaterfalls(mesas, rng) : [];
  const lighthouses = biome.id === 'tempest' ? generateLighthouses(waypoints, rng) : [];
  const magmaStreams = biome.volcanic ? generateMagmaStreams(waypoints, rng) : [];
  const thermals = biome.volcanic ? generateThermals(waypoints, rng) : [];
  const islands = generateCoastalIslands(waypoints, rng);
  const clouds = generateSkyClouds(rng, biome);
  const runway = generateCliffRunway(waypoints, biome);
  const enemySpawns = generateEnemySpawns(waypoints, difficulty.enemies, rng);
  const pickups = generatePickups(waypoints, rng);
  const boss = biome.hasBoss ? createDreadnoughtBoss(waypoints[4]) : null;

  return {
    seed,
    biome,
    waypoints,
    rings,
    mesas,
    arches,
    waterfalls,
    lighthouses,
    magmaStreams,
    thermals,
    islands,
    clouds,
    runway,
    enemySpawns,
    pickups,
    boss,
    sunAzimuth: 1.98,
    sunElevation: biome.storm ? 0.24 : 0.145,
  };
}

function generateCanyonSpine(rng) {
  const baseHeading = (118 * Math.PI) / 180;
  const points = [];
  let x = 0;
  let z = 0;
  const stepDist = 1140;
  for (let i = 0; i <= TOTAL_RINGS + 2; i++) {
    const sway = i === 0 ? 0 : Math.sin(i * 0.72 + 0.4) * 0.2 + (rng() - 0.5) * 0.08;
    const hdg = baseHeading + sway;
    const altitude = 920 + Math.sin(i * 0.85) * 220 + (i === TOTAL_RINGS + 1 ? 100 : 0);
    points.push({ x, y: altitude, z, heading: hdg });
    x += Math.sin(hdg) * stepDist;
    z += Math.cos(hdg) * stepDist;
  }
  return points;
}

function generateRingCourse(waypoints) {
  const rings = [];
  for (let i = 1; i <= TOTAL_RINGS; i++) {
    const wp = waypoints[i];
    const prev = waypoints[i - 1];
    rings.push({
      id: i,
      x: wp.x,
      y: wp.y,
      z: wp.z,
      heading: Math.atan2(wp.x - prev.x, wp.z - prev.z),
      radius: 145,
      cleared: false,
      pulsePhase: i * 0.9,
    });
  }
  return rings;
}

function generateTerracedMesas(waypoints, rng, biome) {
  const mesas = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const hdg = Math.atan2(b.x - a.x, b.z - a.z);
    const rightX = Math.cos(hdg);
    const rightZ = -Math.sin(hdg);

    for (let s = 0; s < 3; s++) {
      const t = (s + 0.35) / 3;
      const cx = a.x + (b.x - a.x) * t;
      const cz = a.z + (b.z - a.z) * t;
      for (const side of [-1, 1]) {
        const lateral = 580 + rng() * 520;
        mesas.push({
          x: cx + rightX * side * lateral,
          z: cz + rightZ * side * lateral,
          width: 320 + rng() * 300,
          depth: 300 + rng() * 280,
          height: (biome.storm ? 420 : 540) + rng() * 680,
          tiers: 3 + Math.floor(rng() * 2),
          spire: biome.volcanic && rng() > 0.45,
          tint: rng() * 0.25,
          side,
        });
      }
    }
  }
  return mesas;
}

function generateRockArches(waypoints, rng) {
  const arches = [];
  for (const idx of [2, 4, 6]) {
    const wp = waypoints[idx];
    if (!wp) continue;
    arches.push({
      x: wp.x + (rng() - 0.5) * 90,
      z: wp.z + (rng() - 0.5) * 90,
      heading: wp.heading,
      span: 680 + rng() * 140,
      height: 820 + rng() * 180,
      thickness: 140,
    });
  }
  return arches;
}

function generateWaterfalls(mesas, rng) {
  const falls = [];
  for (let i = 2; i < mesas.length; i += 5) {
    const m = mesas[i];
    falls.push({
      x: m.x - m.side * m.width * 0.34,
      z: m.z,
      topY: m.height * 0.88,
      width: 48 + rng() * 34,
      phase: rng() * Math.PI * 2,
    });
  }
  return falls;
}

function generateLighthouses(waypoints, rng) {
  const houses = [];
  for (let i = 1; i < waypoints.length - 1; i += 2) {
    const wp = waypoints[i];
    const side = i % 4 === 1 ? -1 : 1;
    const rightX = Math.cos(wp.heading);
    const rightZ = -Math.sin(wp.heading);
    houses.push({
      x: wp.x + rightX * side * (620 + rng() * 220),
      z: wp.z + rightZ * side * (620 + rng() * 220),
      baseY: 220 + rng() * 140,
      height: 280,
      beamPhase: rng() * Math.PI * 2,
    });
  }
  return houses;
}

function generateMagmaStreams(waypoints, rng) {
  const streams = [];
  for (let i = 1; i < waypoints.length - 1; i++) {
    const wp = waypoints[i];
    streams.push({
      x: wp.x + (rng() - 0.5) * 520,
      z: wp.z + (rng() - 0.5) * 520,
      length: 520 + rng() * 440,
      width: 65 + rng() * 45,
      angle: wp.heading + (rng() - 0.5) * 0.8,
    });
  }
  return streams;
}

function generateThermals(waypoints, rng) {
  const thermals = [];
  for (let i = 2; i < waypoints.length - 2; i += 2) {
    const wp = waypoints[i];
    thermals.push({
      x: wp.x + (rng() - 0.5) * 260,
      z: wp.z + (rng() - 0.5) * 260,
      radius: 190,
      lift: 220,
    });
  }
  return thermals;
}

function generateCoastalIslands(waypoints, rng) {
  const islands = [];
  for (let i = 0; i < 16; i++) {
    const wp = waypoints[Math.min(waypoints.length - 1, Math.floor((i / 16) * waypoints.length))];
    const angle = wp.heading + (i % 2 === 0 ? -1 : 1) * (0.75 + rng() * 0.9);
    const dist = 2800 + rng() * 3200;
    islands.push({
      x: wp.x + Math.sin(angle) * dist,
      z: wp.z + Math.cos(angle) * dist,
      width: 680 + rng() * 920,
      height: 220 + rng() * 440,
    });
  }
  return islands;
}

function generateSkyClouds(rng, biome) {
  const clouds = [];
  const count = biome.storm ? 34 : 26;
  for (let i = 0; i < count; i++) {
    clouds.push({
      azimuth: rng() * Math.PI * 2,
      elevation: 0.05 + rng() * 0.34,
      scale: (biome.storm ? 0.95 : 0.7) + rng() * 1.15,
      puffs: 3 + Math.floor(rng() * 3),
      warmth: rng(),
    });
  }
  return clouds;
}

function generateCliffRunway(waypoints, biome) {
  const approach = waypoints[waypoints.length - 2];
  const end = waypoints[waypoints.length - 1];
  return {
    x: end.x,
    y: biome.volcanic ? 120 : 440,
    z: end.z,
    heading: Math.atan2(end.x - approach.x, end.z - approach.z),
    length: 1320,
    width: 250,
    mesaWidth: 460,
    isCarrier: biome.volcanic || biome.storm,
  };
}

function createDreadnoughtBoss(wp) {
  return {
    name: 'AETHER DREADNOUGHT',
    x: wp.x,
    y: wp.y + 180,
    z: wp.z,
    anchorX: wp.x,
    anchorY: wp.y + 180,
    anchorZ: wp.z,
    phase: 0,
    hp: 600,
    maxHp: 600,
    alive: true,
    flakTimer: 1.2,
    turrets: [
      { id: 't-port', label: 'PORT FLAK', ox: -155, oy: 12, oz: 20, hp: 150, maxHp: 150, alive: true },
      { id: 't-stbd', label: 'STBD FLAK', ox: 155, oy: 12, oz: 20, hp: 150, maxHp: 150, alive: true },
      { id: 't-dorsal', label: 'DORSAL RAIL', ox: 0, oy: 56, oz: -10, hp: 150, maxHp: 150, alive: true },
      { id: 't-core', label: 'AETHER CORE', ox: 0, oy: -18, oz: 45, hp: 150, maxHp: 150, alive: true },
    ],
  };
}

function generateEnemySpawns(waypoints, count, rng) {
  const spawns = [];
  for (let i = 0; i < count; i++) {
    const wpIndex = Math.min(waypoints.length - 2, 1 + Math.floor(((i + 0.5) / count) * (TOTAL_RINGS - 0.5)));
    const wp = waypoints[wpIndex];
    const side = i % 2 === 0 ? 1 : -1;
    const rightX = Math.cos(wp.heading);
    const rightZ = -Math.sin(wp.heading);
    spawns.push({
      id: `drone-${i + 1}`,
      type: i % 3 === 2 ? 'interceptor' : 'scout',
      anchorX: wp.x + rightX * side * (220 + rng() * 240),
      anchorY: wp.y + 80 + (rng() - 0.5) * 200,
      anchorZ: wp.z + rightZ * side * (220 + rng() * 240),
      orbitRadius: 230 + rng() * 180,
      orbitSpeed: 0.55 + rng() * 0.35,
      phase: rng() * Math.PI * 2,
    });
  }
  return spawns;
}

function generatePickups(waypoints, rng) {
  const pickups = [];
  for (let i = 2; i < TOTAL_RINGS; i += 2) {
    const wp = waypoints[i];
    pickups.push({
      id: `pickup-${i}`,
      kind: i % 4 === 0 ? 'missile' : 'shield',
      x: wp.x + (rng() - 0.5) * 180,
      y: wp.y + 50,
      z: wp.z + (rng() - 0.5) * 180,
      collected: false,
      radius: 68,
    });
  }
  return pickups;
}

export function sampleTerrainElevation(world, x, z) {
  let maxH = 0;
  for (let i = 0; i < world.mesas.length; i++) {
    const m = world.mesas[i];
    if (Math.abs(x - m.x) < m.width * 0.48 && Math.abs(z - m.z) < m.depth * 0.48) {
      if (m.height > maxH) maxH = m.height;
    }
  }
  const rw = world.runway;
  const rdx = x - rw.x;
  const rdz = z - rw.z;
  const fwd = rdx * Math.sin(rw.heading) + rdz * Math.cos(rw.heading);
  const lat = rdx * Math.cos(rw.heading) - rdz * Math.sin(rw.heading);
  if (Math.abs(fwd) < rw.length * 0.58 && Math.abs(lat) < rw.mesaWidth * 0.52) {
    if (rw.y > maxH) maxH = rw.y;
  }
  return maxH;
}
