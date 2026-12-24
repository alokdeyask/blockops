import { WeaponId } from './types';

export type CamoId =
  | 'default'
  | 'desert_tan'
  | 'arctic_ice'
  | 'magma_core'
  | 'neon_cyber'
  | 'gold_elite';

export type ReticleId = 'classic' | 'dot' | 'chevron' | 'diamond' | 'ring';

export interface CamoSpec {
  id: CamoId;
  name: string;
  unlockLevel: number;
  primaryColor: string;
  accentColor: string;
  metalness: number;
  roughness: number;
  emissive?: string;
}

export interface ReticleSpec {
  id: ReticleId;
  name: string;
  unlockLevel: number;
}

export const CAMOS: CamoSpec[] = [
  {
    id: 'default',
    name: 'Factory Spec',
    unlockLevel: 1,
    primaryColor: '#2a323e',
    accentColor: '#f59e0b',
    metalness: 0.45,
    roughness: 0.55,
  },
  {
    id: 'desert_tan',
    name: 'Desert Dune',
    unlockLevel: 2,
    primaryColor: '#b5925b',
    accentColor: '#6f512a',
    metalness: 0.18,
    roughness: 0.78,
  },
  {
    id: 'arctic_ice',
    name: 'Arctic Frost',
    unlockLevel: 3,
    primaryColor: '#b9d6ed',
    accentColor: '#0284c7',
    metalness: 0.32,
    roughness: 0.42,
  },
  {
    id: 'magma_core',
    name: 'Magma Core',
    unlockLevel: 5,
    primaryColor: '#2b1b1a',
    accentColor: '#f97316',
    metalness: 0.5,
    roughness: 0.48,
    emissive: '#ea580c',
  },
  {
    id: 'neon_cyber',
    name: 'Neon Pulse',
    unlockLevel: 7,
    primaryColor: '#1e1b4b',
    accentColor: '#22d3ee',
    metalness: 0.6,
    roughness: 0.3,
    emissive: '#06b6d4',
  },
  {
    id: 'gold_elite',
    name: 'Gold Elite',
    unlockLevel: 10,
    primaryColor: '#eab308',
    accentColor: '#fef08a',
    metalness: 0.9,
    roughness: 0.22,
  },
];

export const RETICLES: ReticleSpec[] = [
  { id: 'classic', name: 'Classic Cross', unlockLevel: 1 },
  { id: 'dot', name: 'Precision Dot', unlockLevel: 2 },
  { id: 'chevron', name: 'Apex Chevron', unlockLevel: 4 },
  { id: 'diamond', name: 'Cyber Diamond', unlockLevel: 6 },
  { id: 'ring', name: 'Pro Ring', unlockLevel: 8 },
];

export interface ProgressionData {
  xp: number;
  level: number;
  weaponXp: Partial<Record<WeaponId, number>>;
  selectedCamo: CamoId;
  selectedReticle: ReticleId;
  totalKills: number;
  totalWins: number;
  matchesPlayed: number;
}

const STORAGE_KEY = 'blockops_progression_v1';

export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  // Smooth escalating curve: L2=200, L3=500, L4=900, L5=1400...
  return (level - 1) * 200 + Math.floor(((level - 1) * (level - 2)) / 2) * 100;
}

export function levelFromXp(xp: number): number {
  let lvl = 1;
  while (lvl < 50 && xp >= xpForLevel(lvl + 1)) {
    lvl++;
  }
  return lvl;
}

export function weaponLevelFromXp(xp: number): { level: number; current: number; next: number } {
  const level = Math.floor(xp / 250) + 1;
  const current = xp % 250;
  return { level, current, next: 250 };
}

export function getDefaultProgression(): ProgressionData {
  return {
    xp: 0,
    level: 1,
    weaponXp: {},
    selectedCamo: 'default',
    selectedReticle: 'classic',
    totalKills: 0,
    totalWins: 0,
    matchesPlayed: 0,
  };
}

export function loadProgression(): ProgressionData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultProgression();
    const parsed = JSON.parse(raw) as Partial<ProgressionData>;
    const xp = Math.max(0, Number(parsed.xp || 0));
    const level = levelFromXp(xp);
    const selectedCamo =
      CAMOS.find((c) => c.id === parsed.selectedCamo && c.unlockLevel <= level)?.id ?? 'default';
    const selectedReticle =
      RETICLES.find((r) => r.id === parsed.selectedReticle && r.unlockLevel <= level)?.id ?? 'classic';
    return {
      xp,
      level,
      weaponXp: parsed.weaponXp ?? {},
      selectedCamo,
      selectedReticle,
      totalKills: Math.max(0, Number(parsed.totalKills || 0)),
      totalWins: Math.max(0, Number(parsed.totalWins || 0)),
      matchesPlayed: Math.max(0, Number(parsed.matchesPlayed || 0)),
    };
  } catch {
    return getDefaultProgression();
  }
}

export function saveProgression(data: ProgressionData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function applyMatchRewards(
  prev: ProgressionData,
  opts: {
    xpEarned: number;
    weaponId: WeaponId;
    weaponXpEarned: number;
    kills: number;
    won: boolean;
  }
): { next: ProgressionData; leveledUp: boolean } {
  const nextXp = prev.xp + Math.max(0, Math.round(opts.xpEarned));
  const nextLevel = levelFromXp(nextXp);
  const nextWeaponXp = { ...prev.weaponXp };
  nextWeaponXp[opts.weaponId] =
    (nextWeaponXp[opts.weaponId] ?? 0) + Math.max(0, Math.round(opts.weaponXpEarned));
  const next: ProgressionData = {
    ...prev,
    xp: nextXp,
    level: nextLevel,
    weaponXp: nextWeaponXp,
    totalKills: prev.totalKills + Math.max(0, opts.kills),
    totalWins: prev.totalWins + (opts.won ? 1 : 0),
    matchesPlayed: prev.matchesPlayed + 1,
  };
  saveProgression(next);
  return { next, leveledUp: nextLevel > prev.level };
}

export function getCamoSpec(id: CamoId): CamoSpec {
  return CAMOS.find((c) => c.id === id) ?? CAMOS[0];
}
