/**
 * SKYLANCER: Aether Run v2 — Biomes, 4 Airframes, 9 Hangar Refits, Sorties, Palettes & Seeded RNG.
 */

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const TOTAL_RINGS = 8;
export const DEFAULT_SEED = 42;

export const PALETTE = {
  hudCyan: '#58f2e8',
  hudAmber: '#ffbe4f',
  hudGold: '#ffd966',
  hudGreen: '#56f59e',
  hudDanger: '#ff4f5e',
  hudPanel: 'rgba(8, 16, 28, 0.48)',
  hudPanelStrong: 'rgba(8, 16, 28, 0.78)',
  hudBorder: 'rgba(116, 232, 230, 0.42)',
  textMain: '#f8f3e6',
  textMuted: '#a9bcc9',
};

export const BIOMES = [
  {
    id: 'sunspire',
    name: 'SUNSPIRE CANYON',
    tag: 'GOLDEN HOUR · ARCHES & WATERFALLS',
    skyTop: '#162742',
    skyMid: '#513954',
    skyWarm: '#cc623b',
    skyHorizon: '#f8b957',
    sunCore: '#fff7da',
    oceanHorizon: '#2b7082',
    oceanMid: '#13546b',
    oceanDeep: '#0a2d40',
    fogRgb: [236, 154, 98],
    mesaBaseRgb: [104, 44, 38],
    mesaLitRgb: [218, 118, 66],
    windSpeed: 12,
    windDeg: 215,
    storm: false,
    volcanic: false,
    hasBoss: false,
  },
  {
    id: 'tempest',
    name: 'TEMPEST ARCHIPELAGO',
    tag: 'STORM NIGHT · LIGHTHOUSES & DREADNOUGHT',
    skyTop: '#06081a',
    skyMid: '#151234',
    skyWarm: '#271e4f',
    skyHorizon: '#3c2f6e',
    sunCore: '#d8e8ff',
    oceanHorizon: '#17284a',
    oceanMid: '#0b1834',
    oceanDeep: '#040a1a',
    fogRgb: [46, 38, 86],
    mesaBaseRgb: [22, 24, 46],
    mesaLitRgb: [72, 82, 134],
    windSpeed: 28,
    windDeg: 290,
    storm: true,
    volcanic: false,
    hasBoss: true,
  },
  {
    id: 'caldera',
    name: 'CALDERA FRONT',
    tag: 'VOLCANIC MAGMA · THERMALS & CARRIER ILS',
    skyTop: '#1a1122',
    skyMid: '#461e2c',
    skyWarm: '#963128',
    skyHorizon: '#e56d38',
    sunCore: '#ffe0a8',
    oceanHorizon: '#3c252c',
    oceanMid: '#241822',
    oceanDeep: '#140e16',
    fogRgb: [176, 74, 52],
    mesaBaseRgb: [46, 30, 34],
    mesaLitRgb: [132, 62, 48],
    windSpeed: 22,
    windDeg: 170,
    storm: false,
    volcanic: true,
    hasBoss: false,
  },
];

export const AIRFRAMES = [
  {
    id: 'vx9',
    name: 'VX-9 SKYLANCER',
    role: 'Delta Interceptor',
    hull: 100,
    shield: 100,
    cruiseSpeed: 540,
    maxSpeed: 840,
    stallSpeed: 265,
    turnMult: 1.05,
    pitchMult: 1.05,
    missiles: 8,
    ammo: 240,
    accent: '#f5a93b',
  },
  {
    id: 'kestrel',
    name: 'KESTREL-4',
    role: 'Twin-Boom Gunship',
    hull: 140,
    shield: 115,
    cruiseSpeed: 490,
    maxSpeed: 760,
    stallSpeed: 245,
    turnMult: 0.9,
    pitchMult: 0.92,
    missiles: 10,
    ammo: 320,
    accent: '#58f2e8',
  },
  {
    id: 'albatross',
    name: 'ALBATROSS',
    role: 'High-Lift STOL Recon',
    hull: 110,
    shield: 95,
    cruiseSpeed: 440,
    maxSpeed: 690,
    stallSpeed: 185,
    turnMult: 1.12,
    pitchMult: 1.18,
    missiles: 6,
    ammo: 220,
    accent: '#56f59e',
  },
  {
    id: 'wraith',
    name: 'WRAITH-X',
    role: 'Stealth Mach Delta',
    hull: 85,
    shield: 110,
    cruiseSpeed: 600,
    maxSpeed: 930,
    stallSpeed: 295,
    turnMult: 1.22,
    pitchMult: 1.15,
    missiles: 8,
    ammo: 240,
    accent: '#ff5d73',
  },
];

export const REFITS = [
  { id: 'ribs', cat: 'AIRFRAME', name: 'Ti-Ribs', desc: '+20 Hull', cost: 400, hull: 20 },
  { id: 'plating', cat: 'AIRFRAME', name: 'Aether Shield', desc: '+25 Shield', cost: 450, shield: 25 },
  { id: 'nozzles', cat: 'ENGINES', name: 'Vec Nozzles', desc: '+15% Turn', cost: 500, turn: 0.15 },
  { id: 'burner', cat: 'ENGINES', name: 'Plasma AB', desc: '+75 Max Spd', cost: 550, maxSpeed: 75 },
  { id: 'ils', cat: 'AVIONICS', name: 'ILS Assist', desc: '+25% Lock', cost: 350, lockSpeed: 0.25 },
  { id: 'radar', cat: 'AVIONICS', name: 'Storm Radar', desc: '+25% Range', cost: 400, radarRange: 0.25 },
  { id: 'rotary', cat: 'WEAPONS', name: 'Overclock', desc: '+20% ROF', cost: 500, fireRate: 0.2 },
  { id: 'cluster', cat: 'WEAPONS', name: 'Seeker Pod', desc: '+4 Missiles', cost: 450, missiles: 4 },
  { id: 'cap', cat: 'WEAPONS', name: 'Thermal Cap', desc: '+40% Regen', cost: 350, regen: 0.4 },
];

export const DIFFICULTIES = [
  { id: 'CADET', label: 'CADET', enemies: 5, timer: 170, enemyFireRate: 0.72, enemyDamage: 9, scoreMult: 1.0 },
  { id: 'ACE', label: 'ACE', enemies: 6, timer: 145, enemyFireRate: 1.0, enemyDamage: 13, scoreMult: 1.25 },
  { id: 'NIGHTMARE', label: 'NIGHTMARE', enemies: 8, timer: 120, enemyFireRate: 1.35, enemyDamage: 17, scoreMult: 1.6 },
];

export const FLIGHT_CONFIG = {
  minSpeed: 210,
  boostAccel: 265,
  dragRate: 125,
  pitchRate: 1.38,
  maxPitch: 0.64,
  rollRate: 2.35,
  maxRoll: 0.88,
  turnFactor: 1.14,
  maxAltitude: 2800,
  cannonCooldown: 0.105,
  cannonReloadDelay: 1.15,
  cannonReloadRate: 38,
  missileCooldown: 1.05,
  lockTime: 0.8,
  lockRange: 2700,
  shieldRegenDelay: 3.2,
  shieldRegenRate: 10,
  worldScale: 0.55,
};

export const FLAP_LABELS = ['UP', 'TAKEOFF', 'FULL'];

export const ENEMY_TYPES = {
  scout: { name: 'VASP-IV', hp: 46, radius: 34, score: 350, colorBody: '#2b2433', colorAccent: '#ff4f5e' },
  interceptor: { name: 'WRAITH-IX', hp: 68, radius: 38, score: 520, colorBody: '#231f2e', colorAccent: '#ff7847' },
};

export function createSeededRng(seed = DEFAULT_SEED) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function normalizeAngleDeg(deg) {
  return ((deg % 360) + 360) % 360;
}
