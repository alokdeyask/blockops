export type GraphicsQuality = 'performance' | 'high' | 'ultra';
export type FpsLimit = 30 | 60 | 120 | 0; // 0 = Unlimited
export type ControlMode = 'pc' | 'phone';

export interface KeybindsConfig {
  forward: string;
  backward: string;
  left: string;
  right: string;
  sprint: string;
  dash: string;
  jump: string;
  crouch: string;
  reload: string;
  primaryWeapon: string;
  pistolWeapon: string;
  toggleMouseLock: string;
  revive: string;
  scoreboard: string;
  grenade: string;
}

export interface GameSettings {
  // Mode
  controlMode: ControlMode;
  // General
  sensitivity: number; // 0.2 .. 3.0 (PC mouse)
  touchSensitivity: number; // 0.4 .. 2.5 (Phone drag-look)
  adsSensitivity: number; // 0.2 .. 1.5
  defaultAim: boolean;
  joystickEnabled: boolean;
  showKeyHints: boolean;
  // Phone Mode easy setup
  autoFireOnLock: boolean;
  mobileButtonScale: number; // 0.85 .. 1.25
  mobileLeftFire: boolean;
  verticalDragAssist: boolean;
  dragAssistStrength: number; // 0.2 .. 1.0
  hapticsEnabled: boolean;
  // Graphics & FPS
  graphicsQuality: GraphicsQuality;
  shaderLevel: 'high' | 'low';
  fpsLimit: FpsLimit;
  showFps: boolean;
  fov: number; // 65 .. 100
  // Controls
  keybinds: KeybindsConfig;
}

export function detectDefaultControlMode(): ControlMode {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'pc';
  }
  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isSmallTouch =
    navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) <= 900;
  return isMobileUa || isSmallTouch ? 'phone' : 'pc';
}

export const DEFAULT_KEYBINDS: KeybindsConfig = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  sprint: 'ShiftLeft',
  dash: 'KeyE',
  jump: 'Space',
  crouch: 'KeyC',
  reload: 'KeyR',
  primaryWeapon: 'Digit1',
  pistolWeapon: 'Digit2',
  toggleMouseLock: 'KeyL',
  revive: 'KeyF',
  scoreboard: 'Tab',
  grenade: 'KeyG',
};

export const DEFAULT_SETTINGS: GameSettings = {
  controlMode: 'pc',
  sensitivity: 1.0,
  touchSensitivity: 1.15,
  adsSensitivity: 0.7,
  defaultAim: true,
  joystickEnabled: true,
  showKeyHints: true,
  autoFireOnLock: true,
  mobileButtonScale: 1.0,
  mobileLeftFire: true,
  verticalDragAssist: true,
  dragAssistStrength: 0.55,
  hapticsEnabled: true,
  graphicsQuality: 'high',
  shaderLevel: 'high',
  fpsLimit: 60,
  showFps: true,
  fov: 78,
  keybinds: { ...DEFAULT_KEYBINDS },
};

export const KEYBIND_META: Array<{
  action: keyof KeybindsConfig;
  label: string;
  hint: string;
}> = [
  { action: 'forward', label: 'Move Forward', hint: 'Walk ahead' },
  { action: 'backward', label: 'Move Backward', hint: 'Walk back' },
  { action: 'left', label: 'Strafe Left', hint: 'Step left' },
  { action: 'right', label: 'Strafe Right', hint: 'Step right' },
  { action: 'sprint', label: 'Sprint', hint: 'Run faster' },
  { action: 'dash', label: 'Tactical Dash', hint: 'Quick evade burst to dodge attacks' },
  { action: 'jump', label: 'Jump', hint: 'Leap over blocks' },
  { action: 'crouch', label: 'Crouch / Toggle', hint: 'Lower profile & steady aim' },
  { action: 'reload', label: 'Reload Weapon', hint: 'Refill magazine' },
  { action: 'primaryWeapon', label: 'Primary Gun', hint: 'Equip rifle / SMG / sniper' },
  { action: 'pistolWeapon', label: 'Sidearm Pistol', hint: 'Switch to G18 pistol' },
  { action: 'toggleMouseLock', label: 'Lock / Unlock Mouse', hint: 'Switch FPS mouse & cursor' },
  { action: 'revive', label: 'Revive Teammate', hint: 'Hold near downed teammate in Co-op' },
  { action: 'scoreboard', label: 'Scoreboard', hint: 'Hold to view match stats' },
  { action: 'grenade', label: 'Equip Grenade', hint: 'Press G to aim & throw grenade' },
];

export function formatKeyCode(code: string): string {
  if (!code) return 'NONE';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'NUM ' + code.slice(6);
  const map: Record<string, string> = {
    Space: 'SPACE',
    ShiftLeft: 'L-SHIFT',
    ShiftRight: 'R-SHIFT',
    ControlLeft: 'L-CTRL',
    ControlRight: 'R-CTRL',
    AltLeft: 'L-ALT',
    AltRight: 'R-ALT',
    Tab: 'TAB',
    CapsLock: 'CAPS',
    ArrowUp: 'UP',
    ArrowDown: 'DOWN',
    ArrowLeft: 'LEFT',
    ArrowRight: 'RIGHT',
    Enter: 'ENTER',
    Backquote: '`',
  };
  return map[code] ?? code.toUpperCase();
}

const STORAGE_KEY = 'blockops_settings_v1';

export function loadSettings(): GameSettings {
  const autoMode = detectDefaultControlMode();
  const baseDefaults: GameSettings = {
    ...DEFAULT_SETTINGS,
    controlMode: autoMode,
    graphicsQuality: autoMode === 'phone' ? 'performance' : DEFAULT_SETTINGS.graphicsQuality,
    joystickEnabled: autoMode === 'phone' ? true : DEFAULT_SETTINGS.joystickEnabled,
    showKeyHints: autoMode === 'phone' ? false : DEFAULT_SETTINGS.showKeyHints,
    keybinds: { ...DEFAULT_KEYBINDS },
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return baseDefaults;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const controlMode: ControlMode =
      parsed.controlMode === 'phone' || parsed.controlMode === 'pc'
        ? parsed.controlMode
        : autoMode;
    return {
      ...baseDefaults,
      ...parsed,
      controlMode,
      keybinds: {
        ...DEFAULT_KEYBINDS,
        ...(parsed.keybinds ?? {}),
      },
    };
  } catch {
    return baseDefaults;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function applyControlModePreset(
  prev: GameSettings,
  mode: ControlMode
): GameSettings {
  if (mode === 'phone') {
    return {
      ...prev,
      controlMode: 'phone',
      joystickEnabled: true,
      defaultAim: true,
      autoFireOnLock: prev.autoFireOnLock ?? true,
      showKeyHints: false,
    };
  }
  return {
    ...prev,
    controlMode: 'pc',
    showKeyHints: true,
  };
}
