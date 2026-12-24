export type HudElementId =
  | 'primaryFire'
  | 'leftFire'
  | 'ads'
  | 'jump'
  | 'crouch'
  | 'reload'
  | 'dash'
  | 'dock'
  | 'minimap';

export interface HudElementConfig {
  xPct: number; // 0..100 horizontal anchor (% of viewport width)
  yPct: number; // 0..100 vertical anchor (% of viewport height)
  scale: number; // 0.6..1.5
  opacity: number; // 0.2..1.0
  visible: boolean;
}

export type HudLayout = Record<HudElementId, HudElementConfig>;

export const HUD_ELEMENT_META: Record<
  HudElementId,
  { label: string; shortLabel: string; baseSize: string }
> = {
  primaryFire: { label: 'Primary Fire', shortLabel: 'FIRE', baseSize: '72×72' },
  leftFire: { label: 'Left Fire', shortLabel: 'L-FIRE', baseSize: '46×46' },
  ads: { label: 'ADS / Scope', shortLabel: 'ADS', baseSize: '48×48' },
  jump: { label: 'Jump', shortLabel: 'JUMP', baseSize: '44×44' },
  crouch: { label: 'Crouch', shortLabel: 'CRCH', baseSize: '42×42' },
  reload: { label: 'Reload', shortLabel: 'RLD', baseSize: '40×40' },
  dash: { label: 'Tactical Dash', shortLabel: 'DASH', baseSize: '40×40' },
  dock: { label: 'Weapon / HP Dock', shortLabel: 'DOCK', baseSize: '210×48' },
  minimap: { label: 'Minimap', shortLabel: 'MAP', baseSize: '84×84' },
};

export const HUD_ELEMENT_IDS: HudElementId[] = [
  'primaryFire',
  'leftFire',
  'ads',
  'jump',
  'crouch',
  'reload',
  'dash',
  'dock',
  'minimap',
];

export const DEFAULT_HUD_LAYOUT: HudLayout = {
  primaryFire: { xPct: 86, yPct: 72, scale: 1.0, opacity: 0.92, visible: true },
  leftFire: { xPct: 8, yPct: 48, scale: 1.0, opacity: 0.85, visible: true },
  ads: { xPct: 76, yPct: 54, scale: 1.0, opacity: 0.9, visible: true },
  jump: { xPct: 91, yPct: 46, scale: 1.0, opacity: 0.9, visible: true },
  crouch: { xPct: 75, yPct: 84, scale: 1.0, opacity: 0.9, visible: true },
  reload: { xPct: 71, yPct: 68, scale: 1.0, opacity: 0.88, visible: true },
  dash: { xPct: 94, yPct: 28, scale: 1.0, opacity: 0.88, visible: true },
  dock: { xPct: 50, yPct: 92, scale: 1.0, opacity: 0.96, visible: true },
  minimap: { xPct: 7.5, yPct: 16, scale: 1.0, opacity: 0.94, visible: true },
};

const STORAGE_KEY = 'blockops_hud_layout_v1';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function cloneDefaultHudLayout(): HudLayout {
  const out = {} as HudLayout;
  for (const id of HUD_ELEMENT_IDS) {
    out[id] = { ...DEFAULT_HUD_LAYOUT[id] };
  }
  return out;
}

export function loadHudLayout(): HudLayout {
  const base = cloneDefaultHudLayout();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Record<HudElementId, Partial<HudElementConfig>>>;
    for (const id of HUD_ELEMENT_IDS) {
      const p = parsed[id];
      if (!p) continue;
      base[id] = {
        xPct: typeof p.xPct === 'number' && Number.isFinite(p.xPct) ? clamp(p.xPct, 4, 96) : base[id].xPct,
        yPct: typeof p.yPct === 'number' && Number.isFinite(p.yPct) ? clamp(p.yPct, 5, 96) : base[id].yPct,
        scale: typeof p.scale === 'number' && Number.isFinite(p.scale) ? clamp(p.scale, 0.6, 1.5) : base[id].scale,
        opacity:
          typeof p.opacity === 'number' && Number.isFinite(p.opacity) ? clamp(p.opacity, 0.2, 1.0) : base[id].opacity,
        visible: typeof p.visible === 'boolean' ? p.visible : base[id].visible,
      };
    }
  } catch {
    // ignore storage errors
  }
  return base;
}

export function saveHudLayout(layout: HudLayout): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // ignore storage errors
  }
}

export function resetHudLayout(): HudLayout {
  const fresh = cloneDefaultHudLayout();
  saveHudLayout(fresh);
  return fresh;
}
