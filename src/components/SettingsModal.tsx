import React, { useEffect, useState } from 'react';
import {
  Crosshair,
  Keyboard,
  Lock,
  Monitor,
  Mouse,
  Palette,
  RotateCcw,
  Sliders,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CAMOS,
  CamoId,
  ProgressionData,
  RETICLES,
  ReticleId,
  levelFromXp,
  weaponLevelFromXp,
  xpForLevel,
} from '../shared/progression';
import {
  ControlMode,
  DEFAULT_KEYBINDS,
  DEFAULT_SETTINGS,
  FpsLimit,
  GameSettings,
  GraphicsQuality,
  KEYBIND_META,
  KeybindsConfig,
  applyControlModePreset,
  formatKeyCode,
} from '../shared/settings';
import { PRIMARY_WEAPONS, WEAPONS } from '../shared/types';
import { ItemIcon } from './ItemIcon';

type SettingsTab = 'general' | 'graphics' | 'controls' | 'loadout';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  progression?: ProgressionData;
  onSelectCamo?: (camoId: CamoId) => void;
  onSelectReticle?: (reticleId: ReticleId) => void;
  onUpdate: (next: GameSettings) => void;
  onClose: () => void;
  onRebindListeningChange?: (listening: boolean) => void;
  onOpenHudEditor?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  progression,
  onSelectCamo,
  onSelectReticle,
  onUpdate,
  onClose,
  onRebindListeningChange,
  onOpenHudEditor,
}) => {
  const [tab, setTab] = useState<SettingsTab>('general');
  const [listeningAction, setListeningAction] = useState<keyof KeybindsConfig | null>(null);

  useEffect(() => {
    onRebindListeningChange?.(listeningAction !== null);
    return () => {
      if (listeningAction !== null) {
        onRebindListeningChange?.(false);
      }
    };
  }, [listeningAction, onRebindListeningChange]);

  useEffect(() => {
    if (!open || !listeningAction) return;

    const handleKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningAction(null);
        return;
      }
      onUpdate({
        ...settings,
        keybinds: {
          ...settings.keybinds,
          [listeningAction]: e.code,
        },
      });
      setListeningAction(null);
    };

    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [open, listeningAction, settings, onUpdate]);

  if (!open) return null;

  const updateField = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onUpdate({ ...settings, [key]: value });
  };

  const resetAll = () => {
    setListeningAction(null);
    onUpdate({
      ...DEFAULT_SETTINGS,
      keybinds: { ...DEFAULT_KEYBINDS },
    });
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-[60] flex items-center justify-center bg-black/78 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0f1623] shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Sliders className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">GAME SETTINGS</h2>
              <p className="text-xs text-slate-400">
                Sensitivity, Ultra Shader Graphics, FPS & Keybinds
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setListeningAction(null);
              onClose();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#090d16] text-slate-300 hover:border-amber-400/50 hover:text-white"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex shrink-0 gap-2 overflow-x-auto border-b border-white/10 bg-[#090d16] px-6 py-2.5">
          {(
            [
              { id: 'general', label: 'General', icon: Crosshair },
              { id: 'graphics', label: 'Graphics & FPS', icon: Sparkles },
              { id: 'loadout', label: 'Camos & Mastery', icon: Palette },
              { id: 'controls', label: 'Keybinds', icon: Keyboard },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setListeningAction(null);
                  setTab(item.id);
                }}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-[#0f1623] text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'general' && (
            <div className="space-y-5">
              {/* PC Mode vs Phone Mode Switcher */}
              <div className="rounded-xl border border-white/15 bg-[#090d16] p-4">
                <div className="mb-2.5">
                  <div className="text-sm font-semibold text-white">Control Mode (PC / Phone)</div>
                  <div className="text-xs text-slate-400">
                    Choose Phone Mode for easy Android touch controls &amp; Auto-Fire, or PC Mode for keyboard &amp; mouse
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        id: 'pc' as ControlMode,
                        title: 'PC Mode',
                        desc: 'Keyboard + Mouse Lock',
                        icon: Monitor,
                      },
                      {
                        id: 'phone' as ControlMode,
                        title: 'Phone Mode',
                        desc: 'Android Touch + Easy Aim',
                        icon: Smartphone,
                      },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = settings.controlMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onUpdate(applyControlModePreset(settings, item.id))}
                        className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                          active
                            ? 'border-amber-400 bg-amber-500/18 text-white'
                            : 'border-white/10 bg-[#0f1623] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-amber-400' : 'text-slate-400'}`} />
                        <div className="min-w-0">
                          <div className="text-xs font-bold">{item.title}</div>
                          <div className="truncate text-[11px] text-slate-400">{item.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Phone Mode Easy Setup Panel */}
              {settings.controlMode === 'phone' && (
                <div className="space-y-4 rounded-xl border border-cyan-500/35 bg-cyan-950/15 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-cyan-300">
                    <Smartphone className="h-4 w-4" />
                    <span>ANDROID / PHONE EASY CONTROLS</span>
                  </div>

                  {/* Touch Look Sensitivity */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-white">Touch Look Sensitivity</div>
                        <div className="text-[11px] text-slate-400">
                          Drag-to-aim speed on phone screen &amp; Fire button
                        </div>
                      </div>
                      <span className="font-mono-num rounded bg-[#0f1623] px-2 py-0.5 text-xs font-bold text-cyan-300">
                        {settings.touchSensitivity.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={2.5}
                      step={0.05}
                      value={settings.touchSensitivity}
                      onChange={(e) => updateField('touchSensitivity', Number(e.target.value))}
                      className="h-2 w-full cursor-pointer accent-cyan-400"
                    />
                  </div>

                  {/* Touch Button Size */}
                  <div>
                    <div className="mb-1.5 text-xs font-semibold text-white">Touch Button Size</div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { val: 0.85, label: 'Compact' },
                          { val: 1.0, label: 'Normal' },
                          { val: 1.18, label: 'Large' },
                        ] as const
                      ).map((sz) => {
                        const active = Math.abs(settings.mobileButtonScale - sz.val) < 0.05;
                        return (
                          <button
                            key={sz.label}
                            type="button"
                            onClick={() => updateField('mobileButtonScale', sz.val)}
                            className={`h-9 rounded-lg border text-xs font-bold ${
                              active
                                ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                                : 'border-white/12 bg-[#090d16] text-slate-300'
                            }`}
                          >
                            {sz.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Auto-Fire & Left Fire Button */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => updateField('autoFireOnLock', !settings.autoFireOnLock)}
                      className={`rounded-lg border p-3 text-left ${
                        settings.autoFireOnLock
                          ? 'border-emerald-400/60 bg-emerald-500/15 text-white'
                          : 'border-white/10 bg-[#090d16] text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">Auto-Fire</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        Shoot when crosshair is Red
                      </div>
                      <div className="mt-1.5 text-xs font-bold text-amber-400">
                        {settings.autoFireOnLock ? 'ON' : 'OFF'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => updateField('mobileLeftFire', !settings.mobileLeftFire)}
                      className={`rounded-lg border p-3 text-left ${
                        settings.mobileLeftFire
                          ? 'border-cyan-400/60 bg-cyan-500/15 text-white'
                          : 'border-white/10 bg-[#090d16] text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">Left Fire Button</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        Extra fire pad above joystick
                      </div>
                      <div className="mt-1.5 text-xs font-bold text-amber-400">
                        {settings.mobileLeftFire ? 'ON' : 'OFF'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => updateField('verticalDragAssist', !settings.verticalDragAssist)}
                      className={`rounded-lg border p-3 text-left ${
                        settings.verticalDragAssist
                          ? 'border-amber-400/60 bg-amber-500/15 text-white'
                          : 'border-white/10 bg-[#090d16] text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">Drag Aim Assist</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        Gentle headshot lift on Fire drag
                      </div>
                      <div className="mt-1.5 text-xs font-bold text-amber-400">
                        {settings.verticalDragAssist ? 'ON' : 'OFF'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => updateField('hapticsEnabled', !settings.hapticsEnabled)}
                      className={`rounded-lg border p-3 text-left ${
                        settings.hapticsEnabled
                          ? 'border-emerald-400/60 bg-emerald-500/15 text-white'
                          : 'border-white/10 bg-[#090d16] text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">Haptic Feedback</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        Subtle pulse on fire &amp; actions
                      </div>
                      <div className="mt-1.5 text-xs font-bold text-amber-400">
                        {settings.hapticsEnabled ? 'ON' : 'OFF'}
                      </div>
                    </button>
                  </div>

                  {settings.verticalDragAssist && (
                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-semibold text-white">Drag Assist Strength</span>
                        <span className="font-mono-num font-bold text-amber-300">
                          {Math.round((settings.dragAssistStrength ?? 0.55) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={1.0}
                        step={0.05}
                        value={settings.dragAssistStrength ?? 0.55}
                        onChange={(e) => updateField('dragAssistStrength', Number(e.target.value))}
                        className="h-2 w-full cursor-pointer accent-amber-400"
                      />
                    </div>
                  )}

                  {onOpenHudEditor && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenHudEditor();
                      }}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/70 bg-cyan-500/20 text-xs font-black tracking-wide text-cyan-100 hover:bg-cyan-500/30"
                    >
                      <Sliders className="h-4 w-4" />
                      CUSTOMIZE TOUCH HUD LAYOUT
                    </button>
                  )}
                </div>
              )}

              {/* Look Sensitivity */}
              <div className="rounded-xl border border-white/10 bg-[#090d16] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {settings.controlMode === 'pc' ? 'Mouse Aim Sensitivity' : 'PC Mouse Sensitivity'}
                    </div>
                    <div className="text-xs text-slate-400">
                      Controls Mouse FPS look speed in PC Mode
                    </div>
                  </div>
                  <span className="font-mono-num rounded bg-[#0f1623] px-2.5 py-1 text-sm font-bold text-amber-400">
                    {settings.sensitivity.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={3.0}
                  step={0.05}
                  value={settings.sensitivity}
                  onChange={(e) => updateField('sensitivity', Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-amber-500"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                  <span>0.2x Slow</span>
                  <span>1.0x Normal</span>
                  <span>3.0x Fast</span>
                </div>
              </div>

              {/* ADS Sensitivity */}
              <div className="rounded-xl border border-white/10 bg-[#090d16] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-white">ADS / Scope Sensitivity</div>
                    <div className="text-xs text-slate-400">
                      Multiplier while aiming down sights or sniper scope
                    </div>
                  </div>
                  <span className="font-mono-num rounded bg-[#0f1623] px-2.5 py-1 text-sm font-bold text-amber-400">
                    {settings.adsSensitivity.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={1.5}
                  step={0.05}
                  value={settings.adsSensitivity}
                  onChange={(e) => updateField('adsSensitivity', Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-amber-500"
                />
              </div>

              {/* Field of View */}
              <div className="rounded-xl border border-white/10 bg-[#090d16] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-white">Camera Field of View (FOV)</div>
                    <div className="text-xs text-slate-400">Wider angle view for situational awareness</div>
                  </div>
                  <span className="font-mono-num rounded bg-[#0f1623] px-2.5 py-1 text-sm font-bold text-amber-400">
                    {settings.fov}°
                  </span>
                </div>
                <input
                  type="range"
                  min={65}
                  max={100}
                  step={1}
                  value={settings.fov}
                  onChange={(e) => updateField('fov', Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-amber-500"
                />
              </div>

              {/* Toggles */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => updateField('defaultAim', !settings.defaultAim)}
                  className={`rounded-xl border p-3.5 text-left ${
                    settings.defaultAim
                      ? 'border-red-500/60 bg-red-500/12 text-white'
                      : 'border-white/10 bg-[#090d16] text-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold">Default Aim</div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    Auto-track when crosshair turns Red
                  </div>
                  <div className="mt-2 text-xs font-bold text-amber-400">
                    {settings.defaultAim ? 'ON' : 'OFF'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => updateField('joystickEnabled', !settings.joystickEnabled)}
                  className={`rounded-xl border p-3.5 text-left ${
                    settings.joystickEnabled
                      ? 'border-emerald-500/50 bg-emerald-500/12 text-white'
                      : 'border-white/10 bg-[#090d16] text-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold">Virtual Joystick</div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    On-screen move pad & drag look
                  </div>
                  <div className="mt-2 text-xs font-bold text-amber-400">
                    {settings.joystickEnabled ? 'ON' : 'OFF'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => updateField('showKeyHints', !settings.showKeyHints)}
                  className={`rounded-xl border p-3.5 text-left ${
                    settings.showKeyHints
                      ? 'border-amber-400/60 bg-amber-500/12 text-white'
                      : 'border-white/10 bg-[#090d16] text-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold">Show Key Hints</div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    Display control key guides in HUD
                  </div>
                  <div className="mt-2 text-xs font-bold text-amber-400">
                    {settings.showKeyHints ? 'ON' : 'OFF'}
                  </div>
                </button>
              </div>
            </div>
          )}

          {tab === 'graphics' && (
            <div className="space-y-5">
              {/* Ultra Shader Quality Selector */}
              <div>
                <div className="mb-2 text-sm font-semibold text-white">
                  Shader & Graphics Preset
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {(
                    [
                      {
                        id: 'performance' as GraphicsQuality,
                        title: 'Performance',
                        desc: 'Max FPS · Native resolution, zero shadows & direct rendering without bloom.',
                      },
                      {
                        id: 'high' as GraphicsQuality,
                        title: 'HD High',
                        desc: '32px Bump Relief, 1K PCF sun shadows & crisp sky without post-processing.',
                      },
                      {
                        id: 'ultra' as GraphicsQuality,
                        title: 'Ultra Shader HD',
                        desc: '1K PCF shadows, ACES Filmic grading, Bump PBR & quarter-res HDR bloom.',
                      },
                    ]
                  ).map((preset) => {
                    const active = settings.graphicsQuality === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => updateField('graphicsQuality', preset.id)}
                        className={`rounded-xl border p-4 text-left transition-colors ${
                          active
                            ? 'border-amber-400 bg-amber-500/16 text-white'
                            : 'border-white/10 bg-[#090d16] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="font-display text-sm font-bold text-white">
                          {preset.title}
                        </div>
                        <div className="mt-1.5 text-xs text-slate-400">{preset.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Block-Grid Shader Level (High / Low) */}
              <div className="rounded-xl border border-white/10 bg-[#090d16] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-white">Minecraft Shaders</div>
                    <div className="text-xs text-slate-400">
                      High adds golden-hour sky, sun rays, glow sprites &amp; soft shadows
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['high', 'low'] as const).map((lvl) => {
                    const active = (settings.shaderLevel ?? 'high') === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => updateField('shaderLevel', lvl)}
                        className={`h-10 rounded-lg border text-xs font-black tracking-wide transition-colors ${
                          active
                            ? 'border-amber-400 bg-amber-500 text-slate-950'
                            : 'border-white/15 bg-[#0f1623] text-slate-300 hover:text-white'
                        }`}
                      >
                        {lvl === 'high' ? 'SHADERS: HIGH' : 'SHADERS: LOW (60 FPS)'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* FPS Cap */}
              <div className="rounded-xl border border-white/10 bg-[#090d16] p-4">
                <div className="mb-2 flex items-center gap-2">
                  <Monitor className="h-4 w-4 text-amber-400" />
                  <span className="text-sm font-semibold text-white">Max FPS Limit</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {([30, 60, 120, 0] as FpsLimit[]).map((fps) => {
                    const active = settings.fpsLimit === fps;
                    return (
                      <button
                        key={fps}
                        type="button"
                        onClick={() => updateField('fpsLimit', fps)}
                        className={`font-mono-num h-10 rounded-lg border text-xs font-bold ${
                          active
                            ? 'border-amber-400 bg-amber-500 text-slate-950'
                            : 'border-white/15 bg-[#0f1623] text-slate-300 hover:text-white'
                        }`}
                      >
                        {fps === 0 ? 'Unlimited' : `${fps} FPS`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* FPS Counter */}
              <button
                type="button"
                onClick={() => updateField('showFps', !settings.showFps)}
                className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-[#090d16] p-4 text-left"
              >
                <div>
                  <div className="text-sm font-semibold text-white">Show Live FPS Counter</div>
                  <div className="text-xs text-slate-400">
                    Displays real-time frame rate on the match HUD
                  </div>
                </div>
                <span
                  className={`rounded-lg px-3 py-1 text-xs font-bold ${
                    settings.showFps
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {settings.showFps ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          )}

          {tab === 'controls' && (
            <div className="space-y-4">
              {/* Mouse & Touch Guide */}
              <div className="rounded-xl border border-white/10 bg-[#090d16] p-4">
                <div className="mb-2 flex items-center gap-2 text-xs font-bold tracking-wide text-amber-300">
                  <Mouse className="h-4 w-4" />
                  <span>MOUSE & LOCK CONTROLS</span>
                </div>
                <div className="grid grid-cols-1 gap-2 text-xs text-slate-300 sm:grid-cols-2">
                  <div>
                    <span className="font-semibold text-white">Left Click / Hold:</span> Fire Weapon
                  </div>
                  <div>
                    <span className="font-semibold text-white">Right Click:</span> Aim Down Sights / Sniper Scope
                  </div>
                  <div>
                    <span className="font-semibold text-white">
                      [{formatKeyCode(settings.keybinds.toggleMouseLock)}] Key:
                    </span>{' '}
                    Lock or Unlock Mouse instantly
                  </div>
                  <div>
                    <span className="font-semibold text-white">[ESC] Key:</span> Pause Match & Unlock Cursor
                  </div>
                </div>
              </div>

              {/* Editable Keybinds */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {KEYBIND_META.map((item) => {
                  const isListening = listeningAction === item.action;
                  const code = settings.keybinds[item.action];
                  return (
                    <div
                      key={item.action}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-[#090d16] px-3.5 py-2.5"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="truncate text-xs font-semibold text-white">
                          {item.label}
                        </div>
                        <div className="truncate text-[11px] text-slate-400">{item.hint}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setListeningAction(isListening ? null : item.action)
                        }
                        className={`font-mono-num h-8 min-w-[74px] shrink-0 rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                          isListening
                            ? 'border-amber-400 bg-amber-500 text-slate-950'
                            : 'border-white/20 bg-[#0f1623] text-amber-300 hover:border-amber-400'
                        }`}
                      >
                        {isListening ? 'Press Key...' : formatKeyCode(code)}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'loadout' && progression && (
            <div className="space-y-5">
              {/* Player Level Banner */}
              {(() => {
                const lvl = levelFromXp(progression.xp);
                const floor = xpForLevel(lvl);
                const ceil = xpForLevel(lvl + 1);
                const currentXp = Math.max(0, progression.xp - floor);
                const nextXp = Math.max(1, ceil - floor);
                const pct = Math.min(100, Math.round((currentXp / nextXp) * 100));
                return (
                  <div className="rounded-xl border border-amber-400/35 bg-[#090d16] p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-display text-lg font-bold text-amber-400">
                          LEVEL {lvl}
                        </div>
                        <div className="text-xs text-slate-400">
                          {progression.matchesPlayed} Matches · {progression.totalKills} Kills ·{' '}
                          {progression.totalWins} Wins
                        </div>
                      </div>
                      <span className="font-mono-num text-xs font-semibold text-slate-200">
                        {currentXp} / {nextXp} XP
                      </span>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })()}

              {/* Unlockable Voxel Camos */}
              <div>
                <div className="mb-2 text-sm font-semibold text-white">Voxel Weapon Camos</div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {CAMOS.map((c) => {
                    const lvl = levelFromXp(progression.xp);
                    const unlocked = lvl >= c.unlockLevel;
                    const selected = progression.selectedCamo === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onSelectCamo?.(c.id)}
                        className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors disabled:opacity-55 ${
                          selected
                            ? 'border-amber-400 bg-amber-500/16'
                            : 'border-white/10 bg-[#090d16] hover:border-white/25'
                        }`}
                      >
                        <div className="mb-2 flex w-full items-center justify-between">
                          <div className="flex gap-1">
                            <span
                              className="h-4 w-4 rounded-sm border border-white/20"
                              style={{ backgroundColor: c.primaryColor }}
                            />
                            <span
                              className="h-4 w-4 rounded-sm border border-white/20"
                              style={{ backgroundColor: c.accentColor }}
                            />
                          </div>
                          {!unlocked && <Lock className="h-3.5 w-3.5 text-slate-500" />}
                        </div>
                        <div className="text-xs font-bold text-white">{c.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {unlocked ? (selected ? 'Equipped' : 'Unlocked') : `Unlocks at LVL ${c.unlockLevel}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Unlockable Reticles */}
              <div>
                <div className="mb-2 text-sm font-semibold text-white">Crosshair Reticles</div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {RETICLES.map((r) => {
                    const lvl = levelFromXp(progression.xp);
                    const unlocked = lvl >= r.unlockLevel;
                    const selected = progression.selectedReticle === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onSelectReticle?.(r.id)}
                        className={`flex flex-col items-center rounded-xl border p-2.5 transition-colors disabled:opacity-55 ${
                          selected
                            ? 'border-amber-400 bg-amber-500/16 text-white'
                            : 'border-white/10 bg-[#090d16] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="mb-1 flex h-8 w-8 items-center justify-center rounded bg-black/50">
                          {r.id === 'dot' && <span className="h-2 w-2 rounded-full bg-emerald-400" />}
                          {r.id === 'chevron' && (
                            <span className="text-sm font-bold text-amber-400">^</span>
                          )}
                          {r.id === 'diamond' && (
                            <span className="h-2.5 w-2.5 rotate-45 border border-cyan-400" />
                          )}
                          {r.id === 'ring' && (
                            <span className="h-3.5 w-3.5 rounded-full border border-rose-400" />
                          )}
                          {r.id === 'classic' && <Crosshair className="h-4 w-4 text-white" />}
                        </div>
                        <div className="text-[11px] font-bold">{r.name}</div>
                        <div className="text-[9px] text-slate-400">
                          {unlocked ? (selected ? 'Active' : 'Ready') : `LVL ${r.unlockLevel}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Weapon Mastery Progress */}
              <div>
                <div className="mb-2 text-sm font-semibold text-white">Weapon Mastery</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {PRIMARY_WEAPONS.map((wId) => {
                    const wxp = progression.weaponXp[wId] || 0;
                    const wl = weaponLevelFromXp(wxp);
                    const pct = Math.min(100, Math.round((wl.current / wl.next) * 100));
                    return (
                      <div
                        key={wId}
                        className="flex items-center gap-3 rounded-lg border border-white/10 bg-[#090d16] px-3 py-2"
                      >
                        <ItemIcon id={wId} className="h-6 w-12 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-white">{WEAPONS[wId].shortName}</span>
                            <span className="font-mono-num text-[10px] text-amber-300">
                              Rank {wl.level}
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div className="h-full bg-cyan-400" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between border-t border-white/10 bg-[#090d16] px-6 py-3.5">
          <button
            type="button"
            onClick={resetAll}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0f1623] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:border-white/30 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setListeningAction(null);
              onClose();
            }}
            className="rounded-lg bg-amber-500 px-5 py-2 font-display text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            Save & Close
          </button>
        </div>
      </div>
    </div>
  );
};
