import React from 'react';
import {
  Crosshair,
  Lock,
  LogOut,
  Maximize2,
  Minimize2,
  Monitor,
  Pause,
  RotateCcw,
  Shield,
  Skull,
  Sliders,
  Smartphone,
  Trophy,
  Unlock,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { LocalHudSnapshot } from '../game/engine';
import { ReticleId } from '../shared/progression';
import { ControlMode, GameSettings, formatKeyCode } from '../shared/settings';
import {
  KillFeedEntry,
  MAP_LABELS,
  MAX_HP,
  MAX_SHIELD,
  SurvivalHudState,
  WEAPONS,
} from '../shared/types';
import { DamageFlashState, HitMarkerState } from './GameHud';
import { ItemIcon } from './ItemIcon';
import { HudLayout } from '../shared/hudLayout';
import { TacticalMinimap, TacticalMinimapHandle } from './TacticalMinimap';

interface SurvivalHudProps {
  hudLayout?: HudLayout;
  survival: SurvivalHudState;
  hud: LocalHudSnapshot;
  minimapRef: React.RefObject<TacticalMinimapHandle | null>;
  killFeed: KillFeedEntry[];
  hitMarker: HitMarkerState | null;
  damageFlash: DamageFlashState | null;
  paused: boolean;
  muted: boolean;
  joystickEnabled: boolean;
  isFullscreen: boolean;
  settings: GameSettings;
  selectedReticle?: ReticleId;
  lastReward?: { xpGained: number; leveledUp: boolean; newLevel: number } | null;
  onToggleMute: () => void;
  onToggleDefaultAim: () => void;
  onToggleAutoFire: () => void;
  onToggleJoystick: () => void;
  onSetControlMode: (mode: ControlMode) => void;
  onToggleFullscreen: () => void;
  onLockPointer: () => void;
  onUnlockPointer: () => void;
  onOpenSettings: () => void;
  onPause: () => void;
  onResume: () => void;
  onSwitchWeapon: (slot: 'primary' | 'pistol') => void;
  onRestart: () => void;
  onExit: () => void;
}

function formatSec(sec: number): string {
  if (sec >= 60) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }
  return `${sec}s`;
}

export const SurvivalHud: React.FC<SurvivalHudProps> = ({
  survival,
  hud,
  hudLayout,
  minimapRef,
  killFeed,
  hitMarker,
  damageFlash,
  paused,
  muted,
  joystickEnabled,
  isFullscreen,
  settings,
  selectedReticle = 'classic',
  lastReward,
  onToggleMute,
  onToggleDefaultAim,
  onToggleAutoFire,
  onToggleJoystick,
  onSetControlMode,
  onToggleFullscreen,
  onLockPointer,
  onUnlockPointer,
  onOpenSettings,
  onPause,
  onResume,
  onSwitchWeapon,
  onRestart,
  onExit,
}) => {
  const isPhone = settings.controlMode === 'phone';
  const showActiveHud = !paused && !survival.gameOver;
  const hpPct = Math.max(0, Math.min(100, (survival.hp / MAX_HP) * 100));
  const shieldPct = Math.max(0, Math.min(100, (survival.shield / MAX_SHIELD) * 100));
  const dashPct = Math.round((1 - survival.dashCooldownRatio) * 100);
  const timerPct =
    survival.rankDuration > 0
      ? Math.max(0, Math.min(100, (survival.rankTimeLeft / survival.rankDuration) * 100))
      : 0;
  const bossPct =
    survival.bossMaxHp > 0
      ? Math.max(0, Math.min(100, (survival.bossHp / survival.bossMaxHp) * 100))
      : 0;
  const spreadPx = Math.round(6 + hud.crosshairSpread * 340);
  const weaponSpec = WEAPONS[hud.weaponId];
  const visibleKills = isPhone ? killFeed.slice(0, 3) : killFeed.slice(0, 5);

  const phaseLabel =
    survival.phase === 'boss'
      ? 'BOSS FIGHT'
      : survival.phase === 'intermission'
        ? 'NEXT WAVE'
        : 'WAVE TIMER';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {/* ALL IN-GAME HUD HIDDEN WHEN PAUSED OR GAME OVER */}
      {showActiveHud && (
        <>
          {/* Damage Vignette */}
          {damageFlash && (
            <div
              key={damageFlash.id}
              className="pointer-events-none absolute inset-0 border-[10px] border-red-600/55 bg-red-600/12"
            />
          )}

          {/* Wither Decay Vignette */}
          {(survival.witherTimeLeft ?? 0) > 0 && (
            <div className="pointer-events-none absolute inset-0 border-[6px] border-purple-700/65 bg-purple-950/15" />
          )}

          {/* Directional Hit Arc around Crosshair */}
          {damageFlash && damageFlash.hitAngleRad !== undefined && (
            <div
              key={`arc_${damageFlash.id}`}
              className="pointer-events-none absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2"
              style={{ transform: `translate(-50%, -50%) rotate(${damageFlash.hitAngleRad}rad)` }}
            >
              <div className="mx-auto h-2.5 w-14 rounded-full bg-red-500/90 shadow-[0_0_16px_rgba(239,68,68,0.85)]" />
            </div>
          )}

          {/* AWP Sniper Scope */}
          {hud.isSniperScoped && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-[min(86vh,86vw)] w-[min(86vh,86vw)] rounded-full border-4 border-slate-900 shadow-[0_0_0_9999px_rgba(4,7,12,0.94)]">
                <div className="relative h-full w-full">
                  <div className="absolute left-0 right-0 top-1/2 h-[1.5px] -translate-y-1/2 bg-black/85" />
                  <div className="absolute bottom-0 left-1/2 top-0 w-[1.5px] -translate-x-1/2 bg-black/85" />
                  <div className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500" />
                </div>
              </div>
            </div>
          )}

          {/* Dynamic Center Crosshair */}
          {!hud.isSniperScoped && (
            <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              {hud.targetLocked && (
                <div className="absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded border border-red-500/80 shadow-[0_0_10px_rgba(239,68,68,0.55)]" />
              )}
              {selectedReticle === 'dot' ? (
                <div
                  className={`h-2 w-2 rounded-full ${
                    hud.targetLocked ? 'bg-red-500' : 'bg-emerald-400'
                  }`}
                />
              ) : selectedReticle === 'diamond' ? (
                <div
                  className={`h-3.5 w-3.5 rotate-45 border-2 ${
                    hud.targetLocked ? 'border-red-500' : 'border-cyan-400'
                  }`}
                />
              ) : selectedReticle === 'ring' ? (
                <div
                  className={`h-5 w-5 rounded-full border-2 ${
                    hud.targetLocked ? 'border-red-500' : 'border-amber-300'
                  }`}
                />
              ) : selectedReticle === 'chevron' ? (
                <svg width="20" height="20" viewBox="0 0 20 20">
                  <path
                    d="M4 13L10 7L16 13"
                    stroke={hud.targetLocked ? '#ef4444' : '#fbbf24'}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </svg>
              ) : (
                <>
                  <div
                    className={`h-1.5 w-1.5 rounded-full transition-colors duration-75 ${
                      hud.targetLocked
                        ? 'bg-red-500 shadow-[0_0_8px_#ef4444]'
                        : 'bg-white shadow-[0_0_2px_#000]'
                    }`}
                  />
                  <div
                    className={`absolute left-1/2 w-[2px] -translate-x-1/2 transition-colors duration-75 ${
                      hud.targetLocked
                        ? 'bg-red-500 shadow-[0_0_6px_#ef4444]'
                        : 'bg-white shadow-[0_0_2px_#000]'
                    }`}
                    style={{ bottom: `${spreadPx}px`, height: '8px' }}
                  />
                  <div
                    className={`absolute left-1/2 w-[2px] -translate-x-1/2 transition-colors duration-75 ${
                      hud.targetLocked
                        ? 'bg-red-500 shadow-[0_0_6px_#ef4444]'
                        : 'bg-white shadow-[0_0_2px_#000]'
                    }`}
                    style={{ top: `${spreadPx}px`, height: '8px' }}
                  />
                  <div
                    className={`absolute top-1/2 h-[2px] -translate-y-1/2 transition-colors duration-75 ${
                      hud.targetLocked
                        ? 'bg-red-500 shadow-[0_0_6px_#ef4444]'
                        : 'bg-white shadow-[0_0_2px_#000]'
                    }`}
                    style={{ right: `${spreadPx}px`, width: '8px' }}
                  />
                  <div
                    className={`absolute top-1/2 h-[2px] -translate-y-1/2 transition-colors duration-75 ${
                      hud.targetLocked
                        ? 'bg-red-500 shadow-[0_0_6px_#ef4444]'
                        : 'bg-white shadow-[0_0_2px_#000]'
                    }`}
                    style={{ left: `${spreadPx}px`, width: '8px' }}
                  />
                </>
              )}
            </div>
          )}

          {/* Hitmarker */}
          {hitMarker && (
            <div
              key={hitMarker.id}
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
            >
              <svg width="34" height="34" viewBox="0 0 36 36">
                <path
                  d="M7 7L14 14M29 7L22 14M7 29L14 22M29 29L22 22"
                  stroke={hitMarker.killed || hitMarker.headshot ? '#ef4444' : '#ffffff'}
                  strokeWidth={hitMarker.killed ? '3' : '2.2'}
                  strokeLinecap="round"
                />
              </svg>
              <div
                className={`font-mono-num mt-3 text-center text-[11px] font-bold ${
                  hitMarker.headshot ? 'text-amber-400' : 'text-white'
                }`}
              >
                -{hitMarker.damage} {hitMarker.headshot ? 'HS' : ''}
              </div>
            </div>
          )}

          {/* Top-Left: Compact Circular Minimap (+ Wave Card on Desktop only) */}
          {(!isPhone || (hudLayout?.minimap.visible ?? true)) && (
            <div
              className="absolute z-20 flex items-start gap-2.5"
              style={
                isPhone && hudLayout
                  ? {
                      left: `${hudLayout.minimap.xPct}%`,
                      top: `${hudLayout.minimap.yPct}%`,
                      opacity: hudLayout.minimap.opacity,
                      transform: `translate(-50%, -50%) scale(${hudLayout.minimap.scale})`,
                    }
                  : {
                      left: 'max(0.5rem, env(safe-area-inset-left))',
                      top: 'max(0.45rem, env(safe-area-inset-top))',
                    }
              }
            >
              <TacticalMinimap ref={minimapRef} />

            {/* Desktop Detailed Wave Card */}
            {!isPhone && (
              <div className="hud-desktop-only w-52 rounded-xl border border-white/15 bg-[#0b0f17]/84 p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-[10px] font-semibold text-slate-400">
                      {MAP_LABELS[survival.mapId].name}
                      {settings.showFps && (
                        <span className="font-mono-num ml-1.5 text-emerald-400">
                          {hud.fps} FPS
                        </span>
                      )}
                    </div>
                    <div className="font-display text-base font-bold text-amber-400">
                      WAVE {survival.wave}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div
                      className={`text-[9px] font-bold tracking-wider ${
                        survival.phase === 'boss'
                          ? 'text-rose-400'
                          : survival.phase === 'intermission'
                            ? 'text-emerald-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {phaseLabel}
                    </div>
                    <div className="font-mono-num text-lg font-bold text-white">
                      {survival.phase === 'boss' ? 'BOSS' : formatSec(survival.rankTimeLeft)}
                    </div>
                  </div>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-slate-800">
                  <div
                    className={`h-full transition-all duration-150 ${
                      survival.phase === 'boss'
                        ? 'bg-rose-500'
                        : survival.phase === 'intermission'
                          ? 'bg-emerald-400'
                          : 'bg-amber-400'
                    }`}
                    style={{ width: `${survival.phase === 'boss' ? bossPct : timerPct}%` }}
                  />
                </div>
                <div className="font-mono-num mt-1.5 flex items-center justify-between text-[11px] text-slate-300">
                  <span>Kills {survival.kills}</span>
                  <span>Mob {survival.enemiesAlive}</span>
                  {survival.streak >= 3 ? (
                    <span className="font-bold text-amber-300">{survival.streak}x</span>
                  ) : (
                    <span>{survival.score} pts</span>
                  )}
                </div>
              </div>
            )}

            {/* Subtle corner FPS micro-badge on Phone Mode */}
            {isPhone && settings.showFps && (
              <span className="font-mono-num mt-0.5 rounded bg-black/40 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300/90">
                {hud.fps}
              </span>
            )}
          </div>
          )}

          {/* Top-Center: Slim Translucent Pill + Slim Boss Bar + Auto-Fading Single-Line Banner */}
          <div
            className="absolute left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1"
            style={{ top: 'max(0.45rem, env(safe-area-inset-top))' }}
          >
            {/* Compact Mobile Landscape Pill Strip */}
            <div
              className={`items-center gap-2 rounded-full border border-white/20 bg-[#0b0f17]/55 px-3 py-1 font-mono-num text-[11px] font-bold text-white shadow-sm ${
                isPhone ? 'flex' : 'flex xl:hidden'
              }`}
            >
              <span className="text-amber-300">W{survival.wave}</span>
              <span className="text-white/30">•</span>
              <span className={survival.phase === 'boss' ? 'text-rose-400' : 'text-white'}>
                {survival.phase === 'boss' ? 'BOSS' : formatSec(survival.rankTimeLeft)}
              </span>
              <span className="text-white/30">•</span>
              <span className="text-slate-200">K:{survival.kills}</span>
              <span className="text-white/30">•</span>
              <span className="text-rose-300">M:{survival.enemiesAlive}</span>
            </div>

            {/* Slim Boss Health Bar (6px-8px) */}
            {survival.isBossWave && survival.bossName && (
              <div className="w-52 sm:w-64 rounded-full border border-rose-500/45 bg-[#1a0b0e]/70 px-2.5 py-1 shadow-md">
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold leading-none">
                  <span className="truncate text-amber-300">{survival.bossName}</span>
                  <span className="font-mono-num shrink-0 text-rose-200">
                    {survival.bossHp}/{survival.bossMaxHp}
                  </span>
                </div>
                <div className="mt-1 h-[6px] w-full overflow-hidden rounded-full bg-rose-950/90">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-100"
                    style={{ width: `${bossPct}%` }}
                  />
                </div>
              </div>
            )}

            {survival.bossTelegraphText && (
              <div className="rounded-full border border-rose-400/70 bg-rose-950/85 px-3 py-0.5 font-display text-[10px] font-bold tracking-wide text-rose-100">
                {survival.bossTelegraphText}
              </div>
            )}

            {survival.rankUpBannerText && (
              <div className="whitespace-nowrap rounded-full border border-amber-400/50 bg-[#0b0f17]/70 px-3 py-0.5 font-display text-[11px] font-bold tracking-wide text-amber-300">
                {survival.rankUpBannerText}
              </div>
            )}

            {survival.pickupToastText && (
              <div className="flex items-center gap-1.5 rounded-full border border-cyan-400/50 bg-[#0b0f17]/75 px-2.5 py-0.5">
                {survival.pickupToast && (
                  <ItemIcon
                    id={survival.pickupToast.weaponId ?? survival.pickupToast.type}
                    className="h-4 w-5 shrink-0"
                  />
                )}
                <span className="font-display text-[10px] font-bold text-cyan-200">
                  {survival.pickupToastText}
                </span>
              </div>
            )}
          </div>

          {/* Top-Right: Compact 32px Circular Icon Buttons + Short Kill Feed */}
          <div
            className="absolute z-30 flex flex-col items-end gap-1.5"
            style={{
              right: 'max(0.5rem, env(safe-area-inset-right))',
              top: 'max(0.45rem, env(safe-area-inset-top))',
            }}
          >
            <div className="pointer-events-auto flex items-center gap-1.5">
              {isPhone ? (
                <>
                  <button
                    type="button"
                    onClick={onToggleAutoFire}
                    aria-label="Toggle Auto-Fire"
                    className={`codm-btn flex h-8 w-8 items-center justify-center rounded-full ${
                      settings.autoFireOnLock
                        ? '!border-red-400/80 !bg-red-500/35 text-red-100'
                        : 'text-slate-200'
                    }`}
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleFullscreen}
                    aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                    className={`codm-btn flex h-8 w-8 items-center justify-center rounded-full ${
                      isFullscreen
                        ? '!border-cyan-400/70 !bg-cyan-500/25 text-cyan-200'
                        : 'text-slate-200'
                    }`}
                  >
                    {isFullscreen ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    aria-label="Settings"
                    className="codm-btn flex h-8 w-8 items-center justify-center rounded-full text-amber-300"
                  >
                    <Sliders className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onPause}
                    aria-label="Pause"
                    className="codm-btn flex h-8 w-8 items-center justify-center rounded-full text-white"
                  >
                    <Pause className="h-3.5 w-3.5" />
                  </button>
                </>
              ) : (
                <div className="flex flex-wrap items-center justify-end gap-1.5 rounded-xl border border-white/15 bg-[#0b0f17]/82 px-2 py-1.5">
                  {!hud.pointerLocked ? (
                    <>
                      <button
                        type="button"
                        onClick={onLockPointer}
                        className="flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                      >
                        <Lock className="h-3 w-3" />
                        <span>Lock Mouse ({formatKeyCode(settings.keybinds.toggleMouseLock)})</span>
                      </button>
                      <button
                        type="button"
                        onClick={onToggleDefaultAim}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                          hud.defaultAimEnabled
                            ? 'border-red-500/60 bg-red-500/20 text-red-200'
                            : 'border-white/15 bg-[#090d16] text-slate-300'
                        }`}
                      >
                        Aim Assist: {hud.defaultAimEnabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={onToggleJoystick}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                          joystickEnabled
                            ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200'
                            : 'border-white/15 bg-[#090d16] text-slate-300'
                        }`}
                      >
                        Touch: {joystickEnabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={onOpenSettings}
                        className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#090d16] px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-amber-400"
                      >
                        <Sliders className="h-3 w-3 text-amber-400" />
                        <span>Settings</span>
                      </button>
                    </>
                  ) : (
                    <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-slate-200">
                      <Unlock className="h-3 w-3 text-amber-400" />
                      <span>
                        <strong className="text-amber-300">
                          [{formatKeyCode(settings.keybinds.toggleMouseLock)}]
                        </strong>{' '}
                        Unlock · <strong className="text-amber-300">[ESC]</strong> Pause
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Compact Kill Feed (max 3 short lines on phone, fades out after 3s) */}
            <div className="flex flex-col items-end gap-0.5">
              {visibleKills.map((k) => (
                <div
                  key={k.id}
                  className={`flex items-center gap-1 rounded border border-white/10 bg-[#0b0f17]/55 px-1.5 py-0.5 ${
                    isPhone ? 'text-[9px]' : 'text-[11px]'
                  }`}
                >
                  <span className="max-w-[68px] truncate font-semibold text-amber-300">
                    {k.killerName}
                  </span>
                  <span className="font-mono-num text-[9px] text-slate-400">
                    [{WEAPONS[k.weaponId].shortName}{k.headshot ? ' HS' : ''}]
                  </span>
                  <span className="max-w-[68px] truncate font-semibold text-rose-300">
                    {k.victimName}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* MOBILE COMPACT BOTTOM-CENTER DOCK: Status Bars + Tap-to-Switch Weapon Pills */}
          {isPhone ? (
            (hudLayout?.dock.visible ?? true) && (
            <div
              className="pointer-events-auto absolute z-20 flex items-center gap-2 rounded-full border border-white/20 bg-[#0b0f17]/60 px-2.5 py-1.5 shadow-lg"
              style={
                hudLayout
                  ? {
                      left: `${hudLayout.dock.xPct}%`,
                      top: `${hudLayout.dock.yPct}%`,
                      opacity: hudLayout.dock.opacity,
                      transform: `translate(-50%, -50%) scale(${hudLayout.dock.scale})`,
                    }
                  : { left: '50%', transform: 'translateX(-50%)', bottom: 'max(0.45rem, env(safe-area-inset-bottom))' }
              }
            >
              {/* Left: Shield + HP + Dash thin stacked bars */}
              <div className="flex w-28 flex-col gap-0.5">
                <div className="flex items-center gap-1.5">
                  <div className="flex flex-1 flex-col gap-[3px]">
                    <div className="h-[3px] w-full overflow-hidden rounded-full bg-slate-800/90">
                      <div
                        className="h-full bg-cyan-400 transition-all duration-150"
                        style={{ width: `${shieldPct}%` }}
                      />
                    </div>
                    <div className="h-[5px] w-full overflow-hidden rounded-full bg-slate-800/90">
                      <div
                        className={`h-full transition-all duration-150 ${
                          hpPct > 55 ? 'bg-emerald-400' : hpPct > 25 ? 'bg-amber-400' : 'bg-rose-500'
                        }`}
                        style={{ width: `${hpPct}%` }}
                      />
                    </div>
                  </div>
                  <span className="font-mono-num w-7 text-right text-[11px] font-bold leading-none text-white">
                    {survival.hp}
                  </span>
                </div>
                <div className="h-[2px] w-full overflow-hidden rounded-full bg-slate-800/70">
                  <div
                    className={`h-full transition-all duration-75 ${
                      dashPct >= 100 ? 'bg-cyan-300' : 'bg-slate-400/70'
                    }`}
                    style={{ width: `${dashPct}%` }}
                  />
                </div>
              </div>

              <div className="h-6 w-px bg-white/15" />

              {/* Right: Tap-to-Switch Weapon Selector Pills */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSwitchWeapon('primary');
                  }}
                  className={`flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-bold transition-colors ${
                    hud.activeSlot === 'primary'
                      ? 'border-amber-400/80 bg-amber-500/25 text-amber-200'
                      : 'border-white/15 bg-white/5 text-slate-300'
                  }`}
                >
                  <span className="uppercase">
                    {hud.activeSlot === 'primary' ? weaponSpec.shortName : 'MAIN'}
                  </span>
                  {hud.activeSlot === 'primary' && (
                    <span
                      className={`font-mono-num ${
                        hud.reloading
                          ? 'text-amber-300'
                          : hud.ammoInMag === 0
                            ? 'text-rose-400'
                            : 'text-white'
                      }`}
                    >
                      {hud.reloading ? '...' : `${hud.ammoInMag}/${hud.reserveAmmo}`}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSwitchWeapon('pistol');
                  }}
                  className={`flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-bold transition-colors ${
                    hud.activeSlot === 'pistol'
                      ? 'border-amber-400/80 bg-amber-500/25 text-amber-200'
                      : 'border-white/15 bg-white/5 text-slate-300'
                  }`}
                >
                  <span className="uppercase">
                    {hud.activeSlot === 'pistol' ? weaponSpec.shortName : 'PISTOL'}
                  </span>
                  {hud.activeSlot === 'pistol' && (
                    <span
                      className={`font-mono-num ${
                        hud.reloading
                          ? 'text-amber-300'
                          : hud.ammoInMag === 0
                            ? 'text-rose-400'
                            : 'text-white'
                      }`}
                    >
                      {hud.reloading ? '...' : `${hud.ammoInMag}/${hud.reserveAmmo}`}
                    </span>
                  )}
                </button>
              </div>
            </div>
            )
          ) : (
            <>
              {/* DESKTOP Bottom-Left: Shield + 200 HP + Dash */}
              <div className="absolute bottom-2.5 left-3 z-20 w-56 rounded-xl border border-white/15 bg-[#0b0f17]/84 p-3 sm:w-64">
                <div className="mb-1.5">
                  <div className="mb-0.5 flex items-center justify-between text-[10px] font-semibold text-cyan-300">
                    <span className="flex items-center gap-1">
                      <Shield className="h-3 w-3" />
                      SHIELD
                    </span>
                    <span className="font-mono-num">
                      {survival.shield} / {MAX_SHIELD}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded bg-slate-800">
                    <div
                      className="h-full bg-cyan-400 transition-all duration-150"
                      style={{ width: `${shieldPct}%` }}
                    />
                  </div>
                </div>

                <div className="mb-0.5 flex items-baseline justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-slate-300">
                    HEALTH {hud.crouching ? '· CROUCH' : hud.sprinting ? '· SPRINT' : ''}
                  </span>
                  <span className="font-mono-num shrink-0 text-lg font-bold text-white">
                    {survival.hp}{' '}
                    <span className="text-[10px] font-medium text-slate-400">/ {MAX_HP}</span>
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded bg-slate-800">
                  <div
                    className={`h-full transition-all duration-150 ${
                      hpPct > 55 ? 'bg-emerald-500' : hpPct > 25 ? 'bg-amber-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>

                <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px]">
                  <span className="flex items-center gap-1 font-semibold text-slate-300">
                    <Zap className={`h-3 w-3 ${dashPct >= 100 ? 'text-cyan-400' : 'text-slate-500'}`} />
                    DASH [{formatKeyCode(settings.keybinds.dash)}]
                  </span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded bg-slate-800">
                    <div
                      className={`h-full transition-all duration-75 ${
                        dashPct >= 100 ? 'bg-cyan-400' : 'bg-slate-500'
                      }`}
                      style={{ width: `${dashPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* DESKTOP Bottom-Right: Weapon & Ammo */}
              <div className="absolute bottom-2.5 right-3 z-20 w-52 rounded-xl border border-white/15 bg-[#0b0f17]/84 p-3 text-right sm:w-60">
                <div className="flex items-center justify-end gap-2 text-xs text-slate-400">
                  <ItemIcon id={hud.weaponId} className="h-5 w-11 shrink-0" />
                  <span
                    className={`truncate font-semibold ${
                      hud.weaponId === 'plasma' ? 'text-cyan-400' : 'text-amber-400'
                    }`}
                  >
                    {weaponSpec.shortName}
                  </span>
                </div>
                {hud.reloading ? (
                  <div className="mt-1">
                    <div className="mb-1 text-[10px] font-bold text-amber-300">RELOADING...</div>
                    <div className="h-2 w-full overflow-hidden rounded bg-slate-800">
                      <div
                        className="h-full bg-amber-400"
                        style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="font-mono-num mt-0.5 flex items-baseline justify-end gap-1">
                    <span
                      className={`text-3xl font-bold ${
                        hud.ammoInMag === 0 ? 'text-rose-400' : 'text-white'
                      }`}
                    >
                      {hud.ammoInMag}
                    </span>
                    <span className="text-xs font-medium text-slate-400">/ {hud.reserveAmmo}</span>
                  </div>
                )}
                <div className="mt-1 flex items-center justify-end gap-1.5 text-[10px] font-bold">
                  <span
                    className={`rounded px-1.5 py-0.5 ${
                      hud.holdingGrenade
                        ? 'bg-amber-400 text-slate-950'
                        : 'border border-white/15 bg-white/5 text-slate-300'
                    }`}
                  >
                    [{formatKeyCode(settings.keybinds.grenade || 'KeyG')}] GRENADE x{hud.grenades ?? 2}
                  </span>
                </div>
              </div>

              {/* Desktop Bottom-Center Key Hints */}
              {settings.showKeyHints && (
                <div className="hud-desktop-only pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#0b0f17]/75 px-3 py-1 text-[11px] font-medium text-slate-300 xl:block">
                  {formatKeyCode(settings.keybinds.forward)}/{formatKeyCode(settings.keybinds.left)}/{formatKeyCode(settings.keybinds.backward)}/{formatKeyCode(settings.keybinds.right)} Move · {formatKeyCode(settings.keybinds.dash)} Dash · {formatKeyCode(settings.keybinds.jump)} Jump · {formatKeyCode(settings.keybinds.reload)} Reload · {formatKeyCode(settings.keybinds.toggleMouseLock)} Lock/Unlock
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Pause Modal — z-50 with clean dark backdrop blur */}
      {paused && !survival.gameOver && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-xl border border-white/15 bg-[#0f1623] p-5 text-center shadow-2xl">
            <h2 className="font-display text-xl font-bold text-white">SURVIVAL PAUSED</h2>
            <p className="font-mono-num mt-1 text-xs text-slate-400">
              Wave {survival.wave} · {survival.kills} Kills
            </p>
            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={onResume}
                className="h-10 w-full rounded-lg bg-amber-500 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                Resume Fight
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onSetControlMode('pc')}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold ${
                    !isPhone
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-white/15 bg-[#090d16] text-slate-300'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>PC Mode</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSetControlMode('phone')}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold ${
                    isPhone
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/15 bg-[#090d16] text-slate-300'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>Phone Mode</span>
                </button>
              </div>
              {!isPhone && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onLockPointer}
                    className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#090d16] text-xs font-semibold text-amber-300 hover:border-amber-400"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>Lock Mouse</span>
                  </button>
                  <button
                    type="button"
                    onClick={onUnlockPointer}
                    className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#090d16] text-xs font-semibold text-slate-200 hover:border-white/30"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    <span>Unlock Mouse</span>
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-amber-400/40 bg-[#090d16] text-xs font-semibold text-amber-300 hover:border-amber-400"
              >
                <Sliders className="h-4 w-4" />
                <span>Settings</span>
              </button>
              <button
                type="button"
                onClick={onToggleDefaultAim}
                className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#090d16] text-xs font-semibold text-white"
              >
                <Crosshair className={`h-4 w-4 ${hud.defaultAimEnabled ? 'text-red-400' : 'text-slate-400'}`} />
                <span>Aim Assist: {hud.defaultAimEnabled ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#090d16] text-xs font-semibold text-white"
              >
                {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-amber-400" />}
                <span>{muted ? 'Unmute Sound' : 'Mute Sound'}</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/50 text-xs font-semibold text-rose-200"
              >
                <LogOut className="h-4 w-4" />
                <span>Quit to Menu</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Survival Game Over Modal — z-50 with clean dark backdrop blur */}
      {survival.gameOver && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-rose-500/40 bg-[#0f1623] p-5 text-center shadow-2xl">
            <Skull className="mx-auto mb-2 h-9 w-9 text-rose-400" />
            <h2 className="font-display text-2xl font-bold text-white">YOU WERE ELIMINATED</h2>
            <p className="mt-1 text-xs text-slate-400">Survival Run Complete</p>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-[#090d16] p-3">
              <div>
                <div className="text-[11px] text-slate-400">Wave</div>
                <div className="font-mono-num text-xl font-bold text-amber-400">
                  {survival.wave}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Kills</div>
                <div className="font-mono-num text-xl font-bold text-white">
                  {survival.kills}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Score</div>
                <div className="font-mono-num text-xl font-bold text-emerald-400">
                  {survival.score}
                </div>
              </div>
            </div>

            {lastReward && (
              <div className="mt-3 rounded-lg border border-emerald-400/40 bg-emerald-500/12 px-3 py-2 text-xs font-bold text-emerald-300">
                {lastReward.leveledUp
                  ? `LEVEL UP! LVL ${lastReward.newLevel} · +${lastReward.xpGained} XP`
                  : `+${lastReward.xpGained} XP EARNED`}
              </div>
            )}

            <div className="mt-3 flex items-center justify-center gap-2 text-xs text-slate-300">
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              <span className="font-mono-num">
                Best: Wave {survival.bestRank} · {survival.bestKills} Kills
              </span>
            </div>

            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={onExit}
                className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#090d16] text-xs font-semibold text-slate-200 hover:border-white/30"
              >
                <LogOut className="h-4 w-4" />
                <span>Main Menu</span>
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-500 font-display text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Play Again</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
