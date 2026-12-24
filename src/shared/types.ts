export const MAX_HP = 200;
export const MAX_SHIELD = 100;
export const STANDARD_ENEMY_DAMAGE = 15;
export const PLAYER_EYE_HEIGHT = 1.62;
export const PLAYER_CROUCH_EYE_HEIGHT = 1.12;
export const PLAYER_HEIGHT = 1.85;
export const PLAYER_CROUCH_HEIGHT = 1.32;
export const PLAYER_RADIUS = 0.34;

export type WeaponId =
  | 'm4a1'
  | 'ak47'
  | 'scarh'
  | 'm16'
  | 'famas'
  | 'aug'
  | 'hk416'
  | 'grau'
  | 'mp5'
  | 'vector'
  | 'p90'
  | 'mp7'
  | 'uzi'
  | 'bizon'
  | 'shotgun'
  | 'spas12'
  | 'aa12'
  | 'doublebarrel'
  | 'awp'
  | 'kar98k'
  | 'barrett'
  | 'sks'
  | 'm249'
  | 'pkm'
  | 'rpd'
  | 'rpg7'
  | 'crossbow'
  | 'pistol'
  | 'deagle'
  | 'glock18'
  | 'magnum'
  | 'plasma';
export type BossWeaponId = 'minigun' | 'rocket' | 'railgun';
export type MobType =
  | 'zombie'
  | 'skeleton'
  | 'creeper'
  | 'spider'
  | 'enderman'
  | 'witch'
  | 'pillager';
export type BossType =
  | 'ravager'
  | 'wither_skeleton'
  | 'enderman_sovereign'
  | 'wither'
  | 'ender_dragon';
export type SurvivalDifficulty = 'easy' | 'normal' | 'hard';
export type SurvivalPhase = 'wave' | 'boss' | 'intermission';
export type SupplyDropType = 'health' | 'shield' | 'ammo' | 'weapon' | 'grenade';
export type AnimalType = 'pig' | 'cow' | 'sheep' | 'chicken';

export interface AnimalSnapshot {
  id: string;
  type: AnimalType;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
}

export interface GrenadeSnapshot {
  id: string;
  ownerId: string;
  ownerTeam: TeamId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  landed: boolean;
  fuseRemainingMs: number;
}

export interface PlayerLoadout {
  primaryGun: WeaponId;
  secondaryGun: WeaponId;
  grenadeCount: number;
  ready: boolean;
}
export type EnemyArchetype = 'flanker' | 'shooter' | 'bruiser';
export type BossPhase = 1 | 2 | 3;
export type CoopHazardType =
  | 'mortar'
  | 'emp_ring'
  | 'hazard_lane'
  | 'shockwave'
  | 'potion_pool'
  | 'dragon_breath';

export interface DifficultyConfig {
  id: SurvivalDifficulty;
  label: string;
  hpMult: number;
  damageMult: number;
  spawnIntervalMult: number;
  maxActiveMobsOffset: number;
  supplyIntervalMult: number;
  bossCooldownMult: number;
  xpMult: number;
}

export const DIFFICULTY_CONFIGS: Record<SurvivalDifficulty, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    hpMult: 0.7,
    damageMult: 0.6,
    spawnIntervalMult: 1.32,
    maxActiveMobsOffset: -2,
    supplyIntervalMult: 0.72,
    bossCooldownMult: 1.25,
    xpMult: 0.8,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    hpMult: 1.0,
    damageMult: 1.0,
    spawnIntervalMult: 1.0,
    maxActiveMobsOffset: 0,
    supplyIntervalMult: 1.0,
    bossCooldownMult: 1.0,
    xpMult: 1.0,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    hpMult: 1.4,
    damageMult: 1.35,
    spawnIntervalMult: 0.8,
    maxActiveMobsOffset: 2,
    supplyIntervalMult: 1.28,
    bossCooldownMult: 0.78,
    xpMult: 1.5,
  },
};

export const BOSS_ROTATION: BossType[] = [
  'ravager',
  'wither_skeleton',
  'enderman_sovereign',
  'wither',
  'ender_dragon',
];

export const BOSS_META: Record<
  BossType,
  { name: string; abilityLabel: string; baseHp: number; speed: number; accent: string }
> = {
  ravager: {
    name: 'Ravager',
    abilityLabel: 'Charge & Shockwave',
    baseHp: 560,
    speed: 3.7,
    accent: '#94a3b8',
  },
  wither_skeleton: {
    name: 'Wither Skeleton Warlord',
    abilityLabel: 'Sword Dash & Wither Decay',
    baseHp: 640,
    speed: 4.15,
    accent: '#475569',
  },
  enderman_sovereign: {
    name: 'Enderman Sovereign',
    abilityLabel: 'Teleport Ambush',
    baseHp: 720,
    speed: 4.4,
    accent: '#c084fc',
  },
  wither: {
    name: 'The Wither',
    abilityLabel: 'Tri-Head Wither Skulls',
    baseHp: 820,
    speed: 3.4,
    accent: '#a855f7',
  },
  ender_dragon: {
    name: 'Ender Dragon',
    abilityLabel: "Dive & Dragon's Breath",
    baseHp: 960,
    speed: 5.0,
    accent: '#e879f9',
  },
};
export type GameMode = 'lms' | 'ffa' | 'tdm' | 'hardpoint' | 'coop';
export type RoomFormat = 'coop' | 'solo' | 'ffa' | 'duo' | 'squad' | 'hardpoint';
export type MapId =
  | 'outpost'
  | 'canyon'
  | 'frost'
  | 'magma'
  | 'snowbunker'
  | 'rooftops'
  | 'desert'
  | 'cargo'
  | 'town'
  | 'nukeblock'
  | 'containers'
  | 'rustoutpost'
  | 'terminal'
  | 'range'
  | 'raidvilla'
  | 'crashalley'
  | 'highrise'
  | 'hijacked'
  | 'crossfire'
  | 'estate'
  | 'wasteland'
  | 'overgrown'
  | 'quarry';
export type TeamId = 'alpha' | 'bravo' | 'none';
export type RoomStatus = 'lobby' | 'countdown' | 'playing' | 'round_end';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  category: 'assault' | 'smg' | 'lmg' | 'sniper' | 'shotgun' | 'sidearm' | 'special' | 'plasma';
  damage: number;
  headshotMult: number;
  fireRateMs: number;
  magSize: number;
  reserveAmmo: number;
  reloadMs: number;
  spreadHip: number;
  spreadAds: number;
  adsFov: number;
  recoilPitch: number;
  recoilYaw: number;
  pellets: number;
  range: number;
  automatic: boolean;
  moveSpeedMult: number;
  description: string;
  burstCount?: number;
  burstGapMs?: number;
  explosiveRadius?: number;
  silent?: boolean;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  m4a1: {
    id: 'm4a1',
    name: 'M4A1 Tactical',
    shortName: 'M4A1',
    category: 'assault',
    damage: 34,
    headshotMult: 1.65,
    fireRateMs: 95,
    magSize: 30,
    reserveAmmo: 150,
    reloadMs: 1650,
    spreadHip: 0.022,
    spreadAds: 0.0025,
    adsFov: 52,
    recoilPitch: 0.016,
    recoilYaw: 0.006,
    pellets: 1,
    range: 120,
    automatic: true,
    moveSpeedMult: 1.0,
    description: 'Balanced tactical carbine with crisp red-dot ADS and steady recoil.',
  },
  ak47: {
    id: 'ak47',
    name: 'AK-47 Heavy',
    shortName: 'AK-47',
    category: 'assault',
    damage: 44,
    headshotMult: 1.7,
    fireRateMs: 120,
    magSize: 28,
    reserveAmmo: 140,
    reloadMs: 1850,
    spreadHip: 0.028,
    spreadAds: 0.0038,
    adsFov: 54,
    recoilPitch: 0.024,
    recoilYaw: 0.011,
    pellets: 1,
    range: 120,
    automatic: true,
    moveSpeedMult: 0.96,
    description: 'High-caliber rifle that shreds 200 HP armor in 5 body shots or 3 headshots.',
  },
  mp5: {
    id: 'mp5',
    name: 'MP5 Block SMG',
    shortName: 'MP5',
    category: 'smg',
    damage: 25,
    headshotMult: 1.55,
    fireRateMs: 70,
    magSize: 35,
    reserveAmmo: 175,
    reloadMs: 1400,
    spreadHip: 0.024,
    spreadAds: 0.0045,
    adsFov: 56,
    recoilPitch: 0.012,
    recoilYaw: 0.007,
    pellets: 1,
    range: 80,
    automatic: true,
    moveSpeedMult: 1.08,
    description: 'Ultra-fast CQB submachine gun built for aggressive flanking.',
  },
  awp: {
    id: 'awp',
    name: 'AWP Block Sniper',
    shortName: 'AWP',
    category: 'sniper',
    damage: 115,
    headshotMult: 1.85,
    fireRateMs: 1150,
    magSize: 5,
    reserveAmmo: 25,
    reloadMs: 2250,
    spreadHip: 0.08,
    spreadAds: 0.0004,
    adsFov: 24,
    recoilPitch: 0.055,
    recoilYaw: 0.012,
    pellets: 1,
    range: 180,
    automatic: false,
    moveSpeedMult: 0.9,
    description: 'Bolt-action marksman rifle. 2.8x scope zoom and 200+ lethal headshots.',
  },
  shotgun: {
    id: 'shotgun',
    name: 'M870 Breacher',
    shortName: 'M870',
    category: 'shotgun',
    damage: 20,
    headshotMult: 1.4,
    fireRateMs: 760,
    magSize: 6,
    reserveAmmo: 36,
    reloadMs: 1950,
    spreadHip: 0.072,
    spreadAds: 0.048,
    adsFov: 60,
    recoilPitch: 0.048,
    recoilYaw: 0.018,
    pellets: 8,
    range: 42,
    automatic: false,
    moveSpeedMult: 1.02,
    description: '8-pellet pump shotgun engineered for tight courtyard & building clears.',
  },
  pistol: {
    id: 'pistol',
    name: 'G18 Tactical',
    shortName: 'G18',
    category: 'sidearm',
    damage: 28,
    headshotMult: 1.6,
    fireRateMs: 160,
    magSize: 15,
    reserveAmmo: 75,
    reloadMs: 1150,
    spreadHip: 0.018,
    spreadAds: 0.003,
    adsFov: 58,
    recoilPitch: 0.014,
    recoilYaw: 0.005,
    pellets: 1,
    range: 75,
    automatic: false,
    moveSpeedMult: 1.1,
    description: 'Reliable semi-auto backup sidearm with rapid draw and reload.',
  },
  scarh: {
    id: 'scarh',
    name: 'SCAR-H Tactical',
    shortName: 'SCAR-H',
    category: 'assault',
    damage: 42,
    headshotMult: 1.72,
    fireRateMs: 112,
    magSize: 24,
    reserveAmmo: 120,
    reloadMs: 1750,
    spreadHip: 0.02,
    spreadAds: 0.0018,
    adsFov: 48,
    recoilPitch: 0.019,
    recoilYaw: 0.007,
    pellets: 1,
    range: 145,
    automatic: true,
    moveSpeedMult: 0.95,
    description: 'Accurate mid-to-long range heavy battle rifle in desert tan.',
  },
  vector: {
    id: 'vector',
    name: 'KRISS Vector SMG',
    shortName: 'VECTOR',
    category: 'smg',
    damage: 21,
    headshotMult: 1.5,
    fireRateMs: 52,
    magSize: 32,
    reserveAmmo: 192,
    reloadMs: 1320,
    spreadHip: 0.03,
    spreadAds: 0.0055,
    adsFov: 57,
    recoilPitch: 0.009,
    recoilYaw: 0.006,
    pellets: 1,
    range: 62,
    automatic: true,
    moveSpeedMult: 1.1,
    description: 'Blistering close-range SMG that shreds rushers in a blink.',
  },
  m249: {
    id: 'm249',
    name: 'M249 SAW LMG',
    shortName: 'M249',
    category: 'lmg',
    damage: 32,
    headshotMult: 1.55,
    fireRateMs: 88,
    magSize: 100,
    reserveAmmo: 200,
    reloadMs: 2650,
    spreadHip: 0.034,
    spreadAds: 0.005,
    adsFov: 54,
    recoilPitch: 0.015,
    recoilYaw: 0.009,
    pellets: 1,
    range: 115,
    automatic: true,
    moveSpeedMult: 0.87,
    description: '100-round drum mag built to mow down big mob waves and bosses.',
  },
  deagle: {
    id: 'deagle',
    name: 'Desert Eagle .50',
    shortName: 'DEAGLE',
    category: 'sidearm',
    damage: 62,
    headshotMult: 1.9,
    fireRateMs: 320,
    magSize: 7,
    reserveAmmo: 49,
    reloadMs: 1450,
    spreadHip: 0.024,
    spreadAds: 0.0022,
    adsFov: 54,
    recoilPitch: 0.036,
    recoilYaw: 0.01,
    pellets: 1,
    range: 95,
    automatic: false,
    moveSpeedMult: 1.07,
    description: 'Heavy chrome semi-auto hand cannon with brutal headshot damage.',
  },
  m16: {
    id: 'm16',
    name: 'M16A4 Burst',
    shortName: 'M16',
    category: 'assault',
    damage: 33,
    headshotMult: 1.75,
    fireRateMs: 360,
    burstCount: 3,
    burstGapMs: 58,
    magSize: 30,
    reserveAmmo: 150,
    reloadMs: 1680,
    spreadHip: 0.02,
    spreadAds: 0.0016,
    adsFov: 49,
    recoilPitch: 0.014,
    recoilYaw: 0.004,
    pellets: 1,
    range: 140,
    automatic: false,
    moveSpeedMult: 1.0,
    description: 'Crisp 3-round burst rifle with razor-tight accuracy and high headshot lethality.',
  },
  famas: {
    id: 'famas',
    name: 'FAMAS G2',
    shortName: 'FAMAS',
    category: 'assault',
    damage: 29,
    headshotMult: 1.65,
    fireRateMs: 280,
    burstCount: 3,
    burstGapMs: 46,
    magSize: 30,
    reserveAmmo: 150,
    reloadMs: 1720,
    spreadHip: 0.024,
    spreadAds: 0.0028,
    adsFov: 52,
    recoilPitch: 0.015,
    recoilYaw: 0.007,
    pellets: 1,
    range: 115,
    automatic: true,
    moveSpeedMult: 1.03,
    description: 'Bullpup French rifle unleashing ultra-fast 3-round bursts on demand.',
  },
  aug: {
    id: 'aug',
    name: 'AUG A3 Optic',
    shortName: 'AUG',
    category: 'assault',
    damage: 36,
    headshotMult: 1.7,
    fireRateMs: 102,
    magSize: 30,
    reserveAmmo: 150,
    reloadMs: 1700,
    spreadHip: 0.019,
    spreadAds: 0.0014,
    adsFov: 44,
    recoilPitch: 0.014,
    recoilYaw: 0.005,
    pellets: 1,
    range: 140,
    automatic: true,
    moveSpeedMult: 1.0,
    description: 'Integrated tactical optic bullpup AR built for mid-long range beamers.',
  },
  hk416: {
    id: 'hk416',
    name: 'HK416 Ops',
    shortName: 'HK416',
    category: 'assault',
    damage: 35,
    headshotMult: 1.68,
    fireRateMs: 90,
    magSize: 30,
    reserveAmmo: 150,
    reloadMs: 1580,
    spreadHip: 0.018,
    spreadAds: 0.0019,
    adsFov: 50,
    recoilPitch: 0.012,
    recoilYaw: 0.004,
    pellets: 1,
    range: 128,
    automatic: true,
    moveSpeedMult: 1.01,
    description: 'Special-ops piston carbine featuring silky tight, controllable recoil.',
  },
  grau: {
    id: 'grau',
    name: 'Grau 5.56',
    shortName: 'GRAU',
    category: 'assault',
    damage: 31,
    headshotMult: 1.62,
    fireRateMs: 86,
    magSize: 30,
    reserveAmmo: 180,
    reloadMs: 1520,
    spreadHip: 0.017,
    spreadAds: 0.0015,
    adsFov: 51,
    recoilPitch: 0.011,
    recoilYaw: 0.004,
    pellets: 1,
    range: 132,
    automatic: true,
    moveSpeedMult: 1.05,
    description: 'Lightweight modular rifle combining SMG mobility with laser AR control.',
  },
  p90: {
    id: 'p90',
    name: 'FN P90',
    shortName: 'P90',
    category: 'smg',
    damage: 22,
    headshotMult: 1.5,
    fireRateMs: 64,
    magSize: 50,
    reserveAmmo: 200,
    reloadMs: 1620,
    spreadHip: 0.025,
    spreadAds: 0.005,
    adsFov: 56,
    recoilPitch: 0.01,
    recoilYaw: 0.006,
    pellets: 1,
    range: 75,
    automatic: true,
    moveSpeedMult: 1.08,
    description: 'Compact PDW with a massive 50-round top-mounted translucent magazine.',
  },
  mp7: {
    id: 'mp7',
    name: 'MP7 Laser SMG',
    shortName: 'MP7',
    category: 'smg',
    damage: 23,
    headshotMult: 1.6,
    fireRateMs: 60,
    magSize: 40,
    reserveAmmo: 200,
    reloadMs: 1380,
    spreadHip: 0.019,
    spreadAds: 0.0032,
    adsFov: 55,
    recoilPitch: 0.0085,
    recoilYaw: 0.004,
    pellets: 1,
    range: 84,
    automatic: true,
    moveSpeedMult: 1.1,
    description: 'High-velocity PDW delivering laser-accurate rapid fire on the move.',
  },
  uzi: {
    id: 'uzi',
    name: 'Mini UZI',
    shortName: 'UZI',
    category: 'smg',
    damage: 24,
    headshotMult: 1.5,
    fireRateMs: 68,
    magSize: 32,
    reserveAmmo: 192,
    reloadMs: 1340,
    spreadHip: 0.032,
    spreadAds: 0.0065,
    adsFov: 58,
    recoilPitch: 0.014,
    recoilYaw: 0.01,
    pellets: 1,
    range: 64,
    automatic: true,
    moveSpeedMult: 1.12,
    description: 'Featherweight classic street SMG built for fast rushing and hipfire sprays.',
  },
  bizon: {
    id: 'bizon',
    name: 'PP-19 Bizon',
    shortName: 'BIZON',
    category: 'smg',
    damage: 24,
    headshotMult: 1.52,
    fireRateMs: 78,
    magSize: 64,
    reserveAmmo: 192,
    reloadMs: 1700,
    spreadHip: 0.026,
    spreadAds: 0.0048,
    adsFov: 56,
    recoilPitch: 0.011,
    recoilYaw: 0.006,
    pellets: 1,
    range: 74,
    automatic: true,
    moveSpeedMult: 1.07,
    description: 'High-capacity 64-round helical mag SMG for non-stop squad clears.',
  },
  spas12: {
    id: 'spas12',
    name: 'SPAS-12 Combat',
    shortName: 'SPAS-12',
    category: 'shotgun',
    damage: 19,
    headshotMult: 1.45,
    fireRateMs: 420,
    magSize: 8,
    reserveAmmo: 40,
    reloadMs: 2100,
    spreadHip: 0.068,
    spreadAds: 0.044,
    adsFov: 58,
    recoilPitch: 0.045,
    recoilYaw: 0.016,
    pellets: 8,
    range: 46,
    automatic: false,
    moveSpeedMult: 1.0,
    description: 'Heavy semi-auto tactical shotgun with heat-shielded barrel and rapid follow-ups.',
  },
  aa12: {
    id: 'aa12',
    name: 'AA-12 Auto Drum',
    shortName: 'AA-12',
    category: 'shotgun',
    damage: 14,
    headshotMult: 1.35,
    fireRateMs: 210,
    magSize: 20,
    reserveAmmo: 60,
    reloadMs: 2350,
    spreadHip: 0.078,
    spreadAds: 0.056,
    adsFov: 60,
    recoilPitch: 0.032,
    recoilYaw: 0.014,
    pellets: 6,
    range: 38,
    automatic: true,
    moveSpeedMult: 0.94,
    description: 'Relentless full-auto drum shotgun that vaporizes hordes in tight corridors.',
  },
  doublebarrel: {
    id: 'doublebarrel',
    name: '725 Double Barrel',
    shortName: 'DBARREL',
    category: 'shotgun',
    damage: 25,
    headshotMult: 1.5,
    fireRateMs: 260,
    magSize: 2,
    reserveAmmo: 28,
    reloadMs: 1480,
    spreadHip: 0.062,
    spreadAds: 0.036,
    adsFov: 56,
    recoilPitch: 0.072,
    recoilYaw: 0.02,
    pellets: 10,
    range: 36,
    automatic: false,
    moveSpeedMult: 1.04,
    description: 'Devastating break-action twin barrel delivering massive close-range blasts.',
  },
  kar98k: {
    id: 'kar98k',
    name: 'Kar98k Marksman',
    shortName: 'KAR98K',
    category: 'sniper',
    damage: 105,
    headshotMult: 2.0,
    fireRateMs: 820,
    magSize: 5,
    reserveAmmo: 30,
    reloadMs: 1900,
    spreadHip: 0.065,
    spreadAds: 0.0006,
    adsFov: 28,
    recoilPitch: 0.044,
    recoilYaw: 0.01,
    pellets: 1,
    range: 170,
    automatic: false,
    moveSpeedMult: 0.96,
    description: 'Fast snappy bolt-action rifle designed for agile quick-scope headshots.',
  },
  barrett: {
    id: 'barrett',
    name: 'Barrett .50 Cal',
    shortName: 'BARRETT',
    category: 'sniper',
    damage: 145,
    headshotMult: 2.0,
    fireRateMs: 560,
    magSize: 5,
    reserveAmmo: 25,
    reloadMs: 2550,
    spreadHip: 0.095,
    spreadAds: 0.0004,
    adsFov: 20,
    recoilPitch: 0.078,
    recoilYaw: 0.018,
    pellets: 1,
    range: 200,
    automatic: false,
    moveSpeedMult: 0.84,
    description: 'Heavy semi-auto anti-materiel cannon with massive kick and boss-shredding rounds.',
  },
  sks: {
    id: 'sks',
    name: 'SKS Tactical DMR',
    shortName: 'SKS',
    category: 'sniper',
    damage: 64,
    headshotMult: 1.9,
    fireRateMs: 215,
    magSize: 15,
    reserveAmmo: 75,
    reloadMs: 1750,
    spreadHip: 0.036,
    spreadAds: 0.0014,
    adsFov: 40,
    recoilPitch: 0.025,
    recoilYaw: 0.007,
    pellets: 1,
    range: 155,
    automatic: false,
    moveSpeedMult: 0.98,
    description: 'Fast tactical semi-auto marksman rifle excelling at mid-to-long tap fire.',
  },
  pkm: {
    id: 'pkm',
    name: 'PKM Heavy LMG',
    shortName: 'PKM',
    category: 'lmg',
    damage: 40,
    headshotMult: 1.65,
    fireRateMs: 108,
    magSize: 100,
    reserveAmmo: 200,
    reloadMs: 2850,
    spreadHip: 0.038,
    spreadAds: 0.0042,
    adsFov: 52,
    recoilPitch: 0.02,
    recoilYaw: 0.01,
    pellets: 1,
    range: 135,
    automatic: true,
    moveSpeedMult: 0.84,
    description: 'Heavy-hitting belt-fed LMG tearing through armored mobs and bosses.',
  },
  rpd: {
    id: 'rpd',
    name: 'RPD Drum LMG',
    shortName: 'RPD',
    category: 'lmg',
    damage: 34,
    headshotMult: 1.6,
    fireRateMs: 92,
    magSize: 75,
    reserveAmmo: 225,
    reloadMs: 2350,
    spreadHip: 0.031,
    spreadAds: 0.0044,
    adsFov: 53,
    recoilPitch: 0.016,
    recoilYaw: 0.008,
    pellets: 1,
    range: 120,
    automatic: true,
    moveSpeedMult: 0.89,
    description: 'Reliable Russian drum-fed LMG balancing steady fire rate and strong DPS.',
  },
  rpg7: {
    id: 'rpg7',
    name: 'RPG-7 Launcher',
    shortName: 'RPG-7',
    category: 'special',
    damage: 210,
    headshotMult: 1.0,
    fireRateMs: 1450,
    magSize: 1,
    reserveAmmo: 8,
    reloadMs: 2450,
    spreadHip: 0.012,
    spreadAds: 0.003,
    adsFov: 52,
    recoilPitch: 0.085,
    recoilYaw: 0.02,
    pellets: 1,
    range: 140,
    automatic: false,
    moveSpeedMult: 0.85,
    explosiveRadius: 5.5,
    description: 'Explosive rocket launcher with smoke trail & huge AoE blast — devastating vs bosses!',
  },
  crossbow: {
    id: 'crossbow',
    name: 'Tactical Crossbow',
    shortName: 'XBOW',
    category: 'special',
    damage: 118,
    headshotMult: 2.0,
    fireRateMs: 680,
    magSize: 1,
    reserveAmmo: 24,
    reloadMs: 1380,
    spreadHip: 0.02,
    spreadAds: 0.001,
    adsFov: 44,
    recoilPitch: 0.022,
    recoilYaw: 0.005,
    pellets: 1,
    range: 115,
    automatic: false,
    moveSpeedMult: 1.06,
    silent: true,
    description: 'Whisper-quiet carbon-fiber crossbow firing lethal high-impact bolts.',
  },
  glock18: {
    id: 'glock18',
    name: 'Glock 18 Auto',
    shortName: 'GLOCK18',
    category: 'sidearm',
    damage: 20,
    headshotMult: 1.5,
    fireRateMs: 62,
    magSize: 20,
    reserveAmmo: 100,
    reloadMs: 1220,
    spreadHip: 0.032,
    spreadAds: 0.008,
    adsFov: 59,
    recoilPitch: 0.013,
    recoilYaw: 0.009,
    pellets: 1,
    range: 62,
    automatic: true,
    moveSpeedMult: 1.12,
    description: 'Full-auto pocket SMG sidearm with furious close-quarters burst potential.',
  },
  magnum: {
    id: 'magnum',
    name: '.357 Magnum',
    shortName: '.357',
    category: 'sidearm',
    damage: 74,
    headshotMult: 2.0,
    fireRateMs: 440,
    magSize: 6,
    reserveAmmo: 42,
    reloadMs: 1620,
    spreadHip: 0.022,
    spreadAds: 0.0018,
    adsFov: 54,
    recoilPitch: 0.044,
    recoilYaw: 0.012,
    pellets: 1,
    range: 92,
    automatic: false,
    moveSpeedMult: 1.08,
    description: 'Heavy chrome revolver delivering punishing armor-piercing shots.',
  },
  plasma: {
    id: 'plasma',
    name: 'X-9 Plasma Pulse',
    shortName: 'PLASMA',
    category: 'plasma',
    damage: 48,
    headshotMult: 1.75,
    fireRateMs: 105,
    magSize: 40,
    reserveAmmo: 200,
    reloadMs: 1350,
    spreadHip: 0.014,
    spreadAds: 0.0012,
    adsFov: 50,
    recoilPitch: 0.01,
    recoilYaw: 0.004,
    pellets: 1,
    range: 145,
    automatic: true,
    moveSpeedMult: 1.04,
    description: 'High-tech Supply Drop pulse rifle with hyper-accurate plasma bolts.',
  },
};

export const PRIMARY_WEAPONS: WeaponId[] = [
  // Assault Rifles
  'm4a1',
  'ak47',
  'scarh',
  'm16',
  'famas',
  'aug',
  'hk416',
  'grau',
  // SMGs
  'mp5',
  'vector',
  'p90',
  'mp7',
  'uzi',
  'bizon',
  // Shotguns
  'shotgun',
  'spas12',
  'aa12',
  'doublebarrel',
  // Snipers & DMRs
  'awp',
  'kar98k',
  'barrett',
  'sks',
  // LMGs
  'm249',
  'pkm',
  'rpd',
  // Specials
  'rpg7',
  'crossbow',
];
export const SIDEARM_WEAPONS: WeaponId[] = ['pistol', 'deagle', 'glock18', 'magnum'];
export const SNIPER_SCOPE_WEAPONS = new Set<WeaponId>(['awp', 'kar98k', 'barrett']);
export const SHOTGUN_WEAPONS = new Set<WeaponId>(['shotgun', 'spas12', 'aa12', 'doublebarrel']);
export const SUPPLY_WEAPONS: WeaponId[] = [
  'plasma',
  'rpg7',
  'barrett',
  'aa12',
  'pkm',
  'm249',
  'rpd',
  'scarh',
  'hk416',
  'grau',
  'aug',
  'm16',
  'famas',
  'p90',
  'mp7',
  'vector',
  'bizon',
  'uzi',
  'spas12',
  'doublebarrel',
  'kar98k',
  'sks',
  'crossbow',
  'deagle',
  'magnum',
  'glock18',
  'awp',
  'ak47',
  'shotgun',
  'mp5',
];

export const ALL_MAPS: MapId[] = [
  'crossfire',
  'estate',
  'wasteland',
  'overgrown',
  'quarry',
  'town',
  'nukeblock',
  'containers',
  'rustoutpost',
  'terminal',
  'range',
  'raidvilla',
  'crashalley',
  'highrise',
  'hijacked',
  'magma',
  'snowbunker',
  'rooftops',
  'desert',
  'cargo',
  'outpost',
  'canyon',
  'frost',
];

export const LARGE_MAPS: ReadonlySet<MapId> = new Set<MapId>([
  'crossfire',
  'estate',
  'wasteland',
  'overgrown',
  'quarry',
]);

export const MAP_LABELS: Record<
  MapId,
  {
    name: string;
    subtitle: string;
    skyAccent: string;
    groundAccent: string;
    accentHex: string;
    isLarge?: boolean;
    themeTag?: string;
  }
> = {
  crossfire: {
    name: 'Crossfire Town',
    subtitle: 'Sloping Boulevard & Snipers',
    skyAccent: '#1b50a8',
    groundAccent: '#c49a6c',
    accentHex: '#f59e0b',
    isLarge: true,
    themeTag: 'Boulevard',
  },
  estate: {
    name: 'Estate Lodge',
    subtitle: 'Forested Hill, Lodge & Lake',
    skyAccent: '#19549c',
    groundAccent: '#3f7f29',
    accentHex: '#4ade80',
    isLarge: true,
    themeTag: 'Forest',
  },
  wasteland: {
    name: 'Wasteland Farm',
    subtitle: 'Wheat Plains & Central Bunker',
    skyAccent: '#2563a8',
    groundAccent: '#d4a72c',
    accentHex: '#facc15',
    isLarge: true,
    themeTag: 'Farmland',
  },
  overgrown: {
    name: 'Overgrown Village',
    subtitle: 'Mossy Creek & Arch Bridge',
    skyAccent: '#1d4f8f',
    groundAccent: '#4b7f36',
    accentHex: '#86efac',
    isLarge: true,
    themeTag: 'Village',
  },
  quarry: {
    name: 'Quarry Mine',
    subtitle: 'Excavation Pit & Dump Trucks',
    skyAccent: '#2a4a78',
    groundAccent: '#7b8088',
    accentHex: '#fbbf24',
    isLarge: true,
    themeTag: 'Quarry',
  },
  town: {
    name: 'Town Compound',
    subtitle: 'Sunlit Street & Courtyard',
    skyAccent: '#2563a8',
    groundAccent: '#b45309',
    accentHex: '#f59e0b',
  },
  nukeblock: {
    name: 'Nuke Block',
    subtitle: 'Two Houses & Bus',
    skyAccent: '#1d4ed8',
    groundAccent: '#eab308',
    accentHex: '#facc15',
  },
  containers: {
    name: 'Container Yard',
    subtitle: 'CQB Crate Maze',
    skyAccent: '#334155',
    groundAccent: '#22c55e',
    accentHex: '#4ade80',
  },
  rustoutpost: {
    name: 'Desert Outpost',
    subtitle: 'Central Tower & Pipes',
    skyAccent: '#92400e',
    groundAccent: '#d97706',
    accentHex: '#fbbf24',
  },
  terminal: {
    name: 'Terminal Gate',
    subtitle: 'Glass Lobby & Jet',
    skyAccent: '#1e3a8a',
    groundAccent: '#e2e8f0',
    accentHex: '#38bdf8',
  },
  range: {
    name: 'Shooting Range',
    subtitle: 'Targets & Wood Tower',
    skyAccent: '#0369a1',
    groundAccent: '#a16207',
    accentHex: '#fb923c',
  },
  raidvilla: {
    name: 'Raid Villa',
    subtitle: 'Quartz Estate & Pool',
    skyAccent: '#0284c7',
    groundAccent: '#06b6d4',
    accentHex: '#22d3ee',
  },
  crashalley: {
    name: 'Crash Alley',
    subtitle: 'Wrecked Heli Plaza',
    skyAccent: '#78350f',
    groundAccent: '#b91c1c',
    accentHex: '#f87171',
  },
  highrise: {
    name: 'Highrise Roof',
    subtitle: 'Twin Offices & Helipad',
    skyAccent: '#0f172a',
    groundAccent: '#64748b',
    accentHex: '#60a5fa',
  },
  hijacked: {
    name: 'Hijacked Yacht',
    subtitle: 'Ocean Deck & Cabins',
    skyAccent: '#0369a1',
    groundAccent: '#38bdf8',
    accentHex: '#7dd3fc',
  },
  magma: {
    name: 'Magma Foundry',
    subtitle: 'Lava Forge & Catwalks',
    skyAccent: '#3b1510',
    groundAccent: '#f97316',
    accentHex: '#fb923c',
  },
  snowbunker: {
    name: 'Snow Bunker',
    subtitle: 'Arctic Concrete Outpost',
    skyAccent: '#1b3e69',
    groundAccent: '#cbd5e1',
    accentHex: '#7dd3fc',
  },
  rooftops: {
    name: 'Neon Rooftops',
    subtitle: 'Cyber Towers & Glow',
    skyAccent: '#13163b',
    groundAccent: '#06b6d4',
    accentHex: '#22d3ee',
  },
  desert: {
    name: 'Desert Ruins',
    subtitle: 'Sunlit Arches & Temple',
    skyAccent: '#244d7e',
    groundAccent: '#d6a45b',
    accentHex: '#fbbf24',
  },
  cargo: {
    name: 'Cargo Yard',
    subtitle: 'Shipping Containers',
    skyAccent: '#334e6b',
    groundAccent: '#dc2626',
    accentHex: '#f87171',
  },
  outpost: {
    name: 'Oakstone Outpost',
    subtitle: 'Green Keep & Tower',
    skyAccent: '#154894',
    groundAccent: '#4b9132',
    accentHex: '#4ade80',
  },
  canyon: {
    name: 'Sandstone Stronghold',
    subtitle: 'Desert Temple Ruins',
    skyAccent: '#194c94',
    groundAccent: '#c9ad73',
    accentHex: '#f59e0b',
  },
  frost: {
    name: 'Frost Citadel',
    subtitle: 'Snow Bastion & Ice',
    skyAccent: '#143d78',
    groundAccent: '#60b4f0',
    accentHex: '#60a5fa',
  },
};

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface SupplyDropItem {
  id: string;
  type: SupplyDropType;
  weaponId?: WeaponId;
  x: number;
  y: number;
  z: number;
  spawnedAt: number;
  expiresAt: number;
}

export interface HardpointZone {
  x: number;
  z: number;
  radius: number;
  owner: TeamId; // 'alpha' | 'bravo' | 'none'
  contested: boolean;
  timeLeft: number;
}

export interface SafeZoneState {
  centerX: number;
  centerZ: number;
  radius: number;
  targetRadius: number;
  damagePerSec: number;
}

export interface PlayerState {
  id: string;
  name: string;
  isBot: boolean;
  team: TeamId;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  alive: boolean;
  downed: boolean;
  downedTimeLeft: number;
  reviveProgress: number;
  revivingTargetId: string | null;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  crouching: boolean;
  sprinting: boolean;
  weaponId: WeaponId;
  secondaryGun?: WeaponId;
  grenades?: number;
  kills: number;
  deaths: number;
  headshots: number;
  wins: number;
  damageDealt: number;
  captures: number;
  skinVariant: number;
  avatarUrl?: string;
  respawnIn?: number;
  connected?: boolean;
  spawnProtected?: boolean;
}

export interface RoomSettings {
  mode: GameMode;
  format: RoomFormat;
  mapId: MapId;
  maxPlayers: number;
  botCount: number;
  friendlyFire: boolean;
  isPrivate: boolean;
  roundTimeSec: number;
  lowGravity: boolean;
  headshotOnly: boolean;
  chickenDecoy?: boolean;
  supplyBeacons?: boolean;
}

export interface RoomSummary {
  code: string;
  name: string;
  hostName: string;
  mode: GameMode;
  format: RoomFormat;
  mapId: MapId;
  playerCount: number;
  maxPlayers: number;
  status: RoomStatus;
}

export interface CoopEnemySnapshot {
  id: string;
  name: string;
  isBoss: boolean;
  archetype: EnemyArchetype;
  mobType?: MobType;
  bossType?: BossType;
  bossTier?: number;
  bossWeapon?: BossWeaponId;
  bossPhase?: BossPhase;
  creeperFuse?: number;
  weaponId: WeaponId;
  skinVariant: number;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  crouching: boolean;
}

export interface CoopSupplySnapshot {
  id: string;
  type: SupplyDropType;
  weaponId?: WeaponId;
  x: number;
  y: number;
  z: number;
}

export interface CoopHazardSnapshot {
  id: string;
  type: CoopHazardType;
  x: number;
  y: number;
  z: number;
  radius: number;
  yaw?: number;
  length?: number;
  active: boolean;
  progress: number;
}

export interface CoopState {
  wave: number;
  phase: SurvivalPhase;
  waveTimeLeft: number;
  waveDuration: number;
  enemiesAlive: number;
  enemiesDefeated: number;
  bossesDefeated: number;
  bossName: string | null;
  bossWeaponName: string | null;
  bossPhase: BossPhase;
  bossHp: number;
  bossMaxHp: number;
  bossTelegraphText: string | null;
  bannerText: string | null;
  pickupToastText: string | null;
  enemies: CoopEnemySnapshot[];
  supplies: CoopSupplySnapshot[];
  hazards: CoopHazardSnapshot[];
}

export interface MatchSummary {
  mvpId: string;
  mvpName: string;
  mvpKills: number;
  mvpHeadshots: number;
  mvpDamage: number;
  overdriveActive: boolean;
  mode: GameMode;
  alphaScore: number;
  bravoScore: number;
}

export interface RoomState {
  code: string;
  matchId?: string;
  name: string;
  hostId: string;
  status: RoomStatus;
  countdownSec: number;
  roundTimeLeft: number;
  roundNumber: number;
  settings: RoomSettings;
  players: PlayerState[];
  alphaScore: number;
  bravoScore: number;
  scoreLimit: number;
  overdriveActive: boolean;
  voteCandidates: MapId[];
  mapVotes: Record<string, MapId>;
  supplies: SupplyDropItem[];
  animals?: AnimalSnapshot[];
  grenades?: GrenadeSnapshot[];
  loadouts?: Record<string, PlayerLoadout>;
  hardpoint?: HardpointZone;
  safeZone?: SafeZoneState;
  winnerText: string | null;
  winnerId: string | null;
  winnerTeam: TeamId | null;
  matchSummary?: MatchSummary;
  coop?: CoopState;
}

export interface KillFeedEntry {
  id: string;
  killerId: string;
  killerName: string;
  killerTeam: TeamId;
  victimId: string;
  victimName: string;
  victimTeam: TeamId;
  weaponId: WeaponId;
  headshot: boolean;
  timestamp: number;
}

export interface SupplyClaimEvent {
  dropId: string;
  type: SupplyDropType;
  weaponId?: WeaponId;
  playerId: string;
  playerName: string;
  label: string;
}

export interface ShotVisualEvent {
  eventId?: string;
  shooterId: string;
  weaponId: WeaponId;
  origin: Vec3;
  hitPoint: Vec3;
  hitPlayerId: string | null;
  headshot: boolean;
  damage: number;
  isPlasma?: boolean;
}

export interface MinimapEnemyBlip {
  x: number;
  z: number;
  isBoss: boolean;
}

export interface MinimapSupplyBlip {
  x: number;
  z: number;
  type: SupplyDropType;
  weaponId?: WeaponId;
}

export interface MinimapTeammateBlip {
  x: number;
  z: number;
  downed: boolean;
}

export interface MinimapHazardBlip {
  x: number;
  z: number;
  radius: number;
  active: boolean;
}

export interface MinimapSnapshot {
  mapId: MapId;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  enemies: MinimapEnemyBlip[];
  supplies: MinimapSupplyBlip[];
  teammates?: MinimapTeammateBlip[];
  hazards?: MinimapHazardBlip[];
  hardpoint?: { x: number; z: number; radius: number; owner: TeamId };
  safeZone?: { centerX: number; centerZ: number; radius: number };
}

export interface PickupToastData {
  id: number;
  type: SupplyDropType;
  weaponId?: WeaponId;
  text: string;
}

export interface SurvivalHudState {
  active: boolean;
  mapId: MapId;
  wave: number;
  phase: SurvivalPhase;
  rank: number;
  rankTimeLeft: number;
  rankDuration: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  kills: number;
  score: number;
  streak: number;
  enemiesAlive: number;
  supplyCount: number;
  dashCooldownRatio: number;
  isBossWave: boolean;
  bossName: string | null;
  bossWeaponName: string | null;
  bossHp: number;
  bossMaxHp: number;
  bossTelegraphText: string | null;
  rankUpBannerText: string | null;
  pickupToastText: string | null;
  pickupToast?: PickupToastData | null;
  gameOver: boolean;
  bestRank: number;
  bestKills: number;
  difficulty?: SurvivalDifficulty;
  bossTier?: number;
  witherTimeLeft?: number;
}

export type ClientMessage =
  | { type: 'ping'; t: number }
  | { type: 'room:list' }
  | {
      type: 'room:create';
      playerName: string;
      roomName: string;
      weaponId: WeaponId;
      skinVariant: number;
      avatarUrl?: string;
      sessionToken?: string;
      settings: Partial<RoomSettings>;
    }
  | {
      type: 'room:join';
      code: string;
      playerName: string;
      weaponId: WeaponId;
      skinVariant: number;
      avatarUrl?: string;
      sessionToken?: string;
    }
  | {
      type: 'room:rejoin';
      code: string;
      sessionToken: string;
    }
  | { type: 'room:leave' }
  | { type: 'room:update_settings'; settings: Partial<RoomSettings> }
  | { type: 'room:vote_map'; mapId: MapId }
  | { type: 'room:reroll_votes' }
  | { type: 'room:set_team'; team: TeamId }
  | { type: 'room:set_weapon'; weaponId: WeaponId }
  | {
      type: 'room:set_loadout';
      primaryGun?: WeaponId;
      secondaryGun?: WeaponId;
      ready?: boolean;
    }
  | { type: 'room:set_profile'; playerName?: string; avatarUrl?: string | null }
  | { type: 'room:start' }
  | { type: 'room:rematch' }
  | {
      type: 'player:state';
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      crouching: boolean;
      sprinting: boolean;
      reviving?: boolean;
      weaponId: WeaponId;
      roundId?: number;
      matchId?: string;
    }
  | {
      type: 'player:shoot';
      origin: Vec3;
      directions: Vec3[];
      weaponId: WeaponId;
      roundId?: number;
      matchId?: string;
    }
  | {
      type: 'player:throw_grenade';
      origin: Vec3;
      velocity: Vec3;
      roundId?: number;
      matchId?: string;
    }
  | { type: 'chat:send'; text: string };

export type ServerMessage =
  | { type: 'pong'; t: number }
  | { type: 'welcome'; clientId: string }
  | { type: 'room:list'; rooms: RoomSummary[] }
  | { type: 'room:joined'; room: RoomState; youId: string }
  | { type: 'room:state'; room: RoomState }
  | { type: 'room:error'; message: string }
  | { type: 'combat:shot'; shot: ShotVisualEvent }
  | {
      type: 'combat:hit';
      eventId?: string;
      targetId: string;
      damage: number;
      headshot: boolean;
      killed: boolean;
      remainingHp: number;
      roundId?: number;
      matchId?: string;
    }
  | {
      type: 'combat:damaged';
      eventId?: string;
      attackerId: string;
      attackerX: number;
      attackerZ: number;
      damage: number;
      remainingHp: number;
      headshot: boolean;
      roundId?: number;
      matchId?: string;
    }
  | { type: 'combat:kill'; entry: KillFeedEntry }
  | { type: 'supply:claimed'; claim: SupplyClaimEvent }
  | {
      type: 'grenade:explode';
      id: string;
      x: number;
      y: number;
      z: number;
      radius: number;
      ownerId: string;
    }
  | { type: 'chat:message'; id: string; sender: string; team: TeamId; text: string; timestamp: number };
