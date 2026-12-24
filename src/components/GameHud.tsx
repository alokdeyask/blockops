import React from 'react';
import {
  Crosshair,
  HeartPulse,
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
  WifiOff,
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
  PickupToastData,
  RoomState,
  WEAPONS,
} from '../shared/types';
import { ItemIcon } from './ItemIcon';
import { HudLayout } from '../shared/hudLayout';
import { TacticalMinimap, TacticalMinimapHandle } from './TacticalMinimap';

export interface HitMarkerState {
  id: number;
  headshot: boolean;
  killed: boolean;
  damage: number;
}

export interface DamageFlashState {
  id: number;
  damage: number;
  hitAngleRad?: number;
}

interface GameHudProps {
  hudLayout?: HudLayout;
  room: RoomState;
  youId: string;
  hud: LocalHudSnapshot;
  minimapRef: React.RefObject<TacticalMinimapHandle | null>;
  killFeed: KillFeedEntry[];
  hitMarker: HitMarkerState | null;
  damageFlash: DamageFlashState | null;
  paused: boolean;
  showScoreboard: boolean;
  muted: boolean;
  reconnecting?: boolean;
  latencyMs?: number | null;
  joystickEnabled: boolean;
  isFullscreen: boolean;
  settings: GameSettings;
  selectedReticle?: ReticleId;
  pickupToast?: PickupToastData | null;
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
  onRematch: () => void;
  onLeaveRoom: () => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  room,
  youId,
  hud,
  hudLayout,
  minimapRef,
  killFeed,
  hitMarker,
  damageFlash,
  paused,
  showScoreboard,
  muted,
  reconnecting = false,
  latencyMs = null,
  joystickEnabled,
  isFullscreen,
  settings,
  selectedReticle = 'classic',
  pickupToast,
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
  onRematch,
  onLeaveRoom,
}) => {
  const isPhone = settings.controlMode === 'phone';
  const me = room.players.find((p) => p.id === youId);
  const hp = me ? me.hp : 0;
  const shield = me ? me.shield : 0;
  const hpPct = Math.max(0, Math.min(100, (hp / MAX_HP) * 100));
  const shieldPct = Math.max(0, Math.min(100, (shield / MAX_SHIELD) * 100));
  const dashPct = Math.round((1 - hud.dashCooldownRatio) * 100);
  const isCoop = room.settings.mode === 'coop';
  const coop = room.coop;
  const isAliveOrDowned = Boolean(me?.alive || me?.downed);
  const showActiveHud = !paused && room.status !== 'round_end' && isAliveOrDowned;

  const alivePlayers = room.players.filter((p) => p.alive && !p.downed);
  const alphaAlive = alivePlayers.filter((p) => p.team === 'alpha').length;
  const bravoAlive = alivePlayers.filter((p) => p.team === 'bravo').length;
  const isHost = room.hostId === youId;
  const weaponSpec = WEAPONS[hud.weaponId];
  const spreadPx = Math.round(6 + hud.crosshairSpread * 340);
  const visibleKills = isPhone ? killFeed.slice(0, 3) : killFeed.slice(0, 5);

  const downedPlayers = isCoop
    ? room.players.filter((p) => p.id !== youId && p.downed)
    : [];
  const nearDowned =
    me && me.alive && !me.downed
      ? downedPlayers.find((dp) => Math.hypot(dp.x - me.x, dp.z - me.z) <= 2.85) ?? null
      : null;

  const bossPct =
    coop && coop.bossMaxHp > 0
      ? Math.max(0, Math.min(100, (coop.bossHp / coop.bossMaxHp) * 100))
      : 0;
  const wavePct =
    coop && coop.waveDuration > 0
      ? Math.max(0, Math.min(100, (coop.waveTimeLeft / coop.waveDuration) * 100))
      : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {/* Unobtrusive Connection / Latency Badge (never pauses match) */}
      {reconnecting ? (
        <div
          className="absolute left-1/2 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-amber-400/60 bg-[#0b0f17]/85 px-3 py-1 text-[11px] font-bold text-amber-300 shadow-lg"
          style={{ top: 'max(2.6rem, calc(env(safe-area-inset-top) + 2.2rem))' }}
        >
          <WifiOff className="h-3.5 w-3.5 animate-pulse" />
          <span>Reconnecting...</span>
        </div>
      ) : (
        latencyMs !== null &&
        showActiveHud && (
          <div
            className={`font-mono-num pointer-events-none fixed z-30 flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold ${
              latencyMs < 110
                ? 'bg-[#0b0f17]/65 text-emerald-300'
                : latencyMs < 220
                  ? 'bg-[#0b0f17]/65 text-amber-300'
                  : 'bg-[#0b0f17]/65 text-rose-300'
            }`}
            style={{
              bottom: 'max(0.35rem, env(safe-area-inset-bottom))',
              left: '50%',
              transform: 'translateX(-50%)',
            }}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                latencyMs < 110 ? 'bg-emerald-400' : latencyMs < 220 ? 'bg-amber-400' : 'bg-rose-400'
              }`}
            />
            <span>Online · {latencyMs}ms</span>
          </div>
        )
      )}

      {/* Eliminated / Respawning Notice (shown cleanly mid-match while not paused/round_end) */}
      {!paused && room.status === 'playing' && me && !me.alive && !me.downed && (
        <div className="absolute left-1/2 top-1/3 z-30 -translate-x-1/2 rounded-full border border-rose-500/50 bg-[#0b0f17]/80 px-5 py-2 text-center shadow-lg">
          <div className="flex items-center justify-center gap-2 text-xs font-bold text-rose-300">
            <Skull className="h-4 w-4 text-rose-400" />
            <span>
              {me.respawnIn && me.respawnIn > 0
                ? `RESPAWNING IN ${Math.ceil(me.respawnIn)}s`
                : isCoop
                  ? 'FALLEN • SPECTATING'
                  : 'ELIMINATED • SPECTATING'}
            </span>
          </div>
        </div>
      )}

      {/* ALL IN-GAME HUD ELEMENTS HIDDEN WHEN PAUSED, ROUND END, OR ELIMINATED */}
      {showActiveHud && (
        <>
          {/* Damage Vignette */}
          {damageFlash && (
            <div
              key={damageFlash.id}
              className="pointer-events-none absolute inset-0 border-[12px] border-red-600/55 bg-red-600/15"
            />
          )}

          {/* AWP Sniper Scope Overlay */}
          {hud.isSniperScoped && me?.alive && !me.downed && (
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
          {room.status === 'playing' && me?.alive && !me.downed && !hud.isSniperScoped && (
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

          {/* Top-Left: Compact Circular Minimap (+ Desktop Card) */}
          {(!isPhone || (hudLayout?.minimap.visible ?? true)) && (
          <div
            className="absolute z-20 flex flex-col gap-1.5"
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
            <div className="flex items-start gap-2.5">
              <TacticalMinimap ref={minimapRef} />

              {!isPhone && isCoop && coop && (
                <div className="hud-desktop-only w-56 rounded-xl border border-white/15 bg-[#0b0f17]/84 p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[10px] font-semibold text-slate-400">
                        {MAP_LABELS[room.settings.mapId].name}
                        {settings.showFps && (
                          <span className="font-mono-num ml-1.5 text-emerald-400">
                            {hud.fps} FPS
                          </span>
                        )}
                      </div>
                      <div className="font-display text-base font-bold text-cyan-300">
                        CO-OP WAVE {coop.wave}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div
                        className={`text-[9px] font-bold tracking-wider ${
                          coop.phase === 'boss'
                            ? 'text-rose-400'
                            : coop.phase === 'intermission'
                              ? 'text-emerald-400'
                              : 'text-slate-400'
                        }`}
                      >
                        {coop.phase === 'boss' ? 'BOSS' : coop.phase === 'intermission' ? 'NEXT' : 'TIME'}
                      </div>
                      <div className="font-mono-num text-lg font-bold text-white">
                        {coop.phase === 'boss' ? 'BOSS' : `${coop.waveTimeLeft}s`}
                      </div>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-slate-800">
                    <div
                      className={`h-full transition-all duration-150 ${
                        coop.phase === 'boss'
                          ? 'bg-rose-500'
                          : coop.phase === 'intermission'
                            ? 'bg-emerald-400'
                            : 'bg-cyan-400'
                      }`}
                      style={{ width: `${coop.phase === 'boss' ? bossPct : wavePct}%` }}
                    />
                  </div>
                  <div className="font-mono-num mt-1.5 flex items-center justify-between text-[11px] text-slate-300">
                    <span>Mob {coop.enemiesAlive}</span>
                    <span>Kills {me?.kills ?? 0}</span>
                    <span>Boss {coop.bossesDefeated}</span>
                  </div>
                </div>
              )}

              {!isPhone && !isCoop && (
                <div className="hud-desktop-only flex flex-col gap-1.5 rounded-xl border border-white/15 bg-[#0b0f17]/84 px-3.5 py-2.5">
                  <div className="flex items-center gap-3">
                    <div>
                      <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                        {room.settings.mode.toUpperCase()} · {MAP_LABELS[room.settings.mapId].name.split(' ')[0]}
                      </div>
                      {room.settings.mode === 'tdm' || room.settings.mode === 'hardpoint' ? (
                        <div className="font-mono-num flex items-center gap-1.5 text-base font-bold">
                          <span className="text-blue-400">{room.alphaScore}</span>
                          <span className="text-[10px] text-slate-500">/{room.scoreLimit}</span>
                          <span className="text-slate-500">-</span>
                          <span className="text-red-400">{room.bravoScore}</span>
                          <span className="text-[10px] text-slate-500">({alphaAlive}v{bravoAlive})</span>
                        </div>
                      ) : room.settings.mode === 'ffa' ? (
                        <div className="font-mono-num text-base font-bold text-white">
                          {me?.kills ?? 0}/{room.scoreLimit} KILLS
                        </div>
                      ) : (
                        <div className="font-mono-num text-base font-bold text-white">
                          {alivePlayers.length}/{room.players.length} ALIVE
                        </div>
                      )}
                    </div>
                    <div className="h-7 w-px bg-white/12" />
                    <div
                      className={`font-mono-num text-xl font-bold ${
                        room.overdriveActive ? 'text-rose-400' : 'text-amber-400'
                      }`}
                    >
                      {formatTimer(room.roundTimeLeft)}
                    </div>
                    {settings.showFps && (
                      <>
                        <div className="h-7 w-px bg-white/12" />
                        <div className="font-mono-num whitespace-nowrap text-[11px] font-bold text-emerald-400">
                          {hud.fps} FPS
                        </div>
                      </>
                    )}
                  </div>
                  {room.hardpoint && (
                    <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-1 text-[10px] font-bold">
                      <span
                        className={
                          room.hardpoint.contested
                            ? 'text-amber-300'
                            : room.hardpoint.owner === 'alpha'
                              ? 'text-blue-400'
                              : room.hardpoint.owner === 'bravo'
                                ? 'text-red-400'
                                : 'text-slate-300'
                        }
                      >
                        ZONE:{' '}
                        {room.hardpoint.contested
                          ? 'CONTESTED'
                          : room.hardpoint.owner === 'none'
                            ? 'NEUTRAL'
                            : room.hardpoint.owner.toUpperCase()}
                      </span>
                      <span className="font-mono-num text-slate-400">
                        {Math.ceil(room.hardpoint.timeLeft)}s
                      </span>
                    </div>
                  )}
                  {room.safeZone && (
                    <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-1 text-[10px] font-bold text-cyan-300">
                      <span>SAFE ZONE</span>
                      <span className="font-mono-num">{Math.round(room.safeZone.radius)}m</span>
                    </div>
                  )}
                </div>
              )}

              {/* Subtle FPS corner badge on Phone Mode */}
              {isPhone && settings.showFps && (
                <span className="font-mono-num mt-0.5 rounded bg-black/40 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300/90">
                  {hud.fps}
                </span>
              )}
            </div>

            {/* Desktop Co-op Squad List */}
            {!isPhone && isCoop && coop && (
              <div className="hud-desktop-only w-56 space-y-1 rounded-xl border border-white/12 bg-[#0b0f17]/80 p-2">
                {room.players.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 text-[11px]">
                    <span
                      className={`truncate font-semibold ${
                        p.downed
                          ? 'text-amber-300'
                          : p.alive
                            ? p.id === youId
                              ? 'text-cyan-300'
                              : 'text-slate-200'
                            : 'text-slate-500'
                      }`}
                    >
                      {p.name}
                      {p.id === youId ? ' (You)' : ''}
                    </span>
                    <span className="font-mono-num shrink-0 font-bold">
                      {p.downed ? (
                        <span className="text-amber-400">DOWN {p.downedTimeLeft}s</span>
                      ) : p.alive ? (
                        <span className="text-emerald-400">
                          {p.hp}
                          {p.shield > 0 ? `+${p.shield}` : ''}
                        </span>
                      ) : (
                        <span className="text-rose-400">OUT</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          )}

          {/* Top-Center: Slim Mobile Pill + Slim Boss Bar + Banners + Pickup Toast */}
          <div
            className="absolute left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1"
            style={{ top: 'max(0.45rem, env(safe-area-inset-top))' }}
          >
            {/* Compact Mobile Top-Center Pill */}
            <div
              className={`items-center gap-2 rounded-full border border-white/20 bg-[#0b0f17]/55 px-3 py-1 font-mono-num text-[11px] font-bold text-white shadow-sm ${
                isPhone ? 'flex' : 'flex xl:hidden'
              }`}
            >
              {isCoop && coop ? (
                <>
                  <span className="text-cyan-300">W{coop.wave}</span>
                  <span className="text-white/30">•</span>
                  <span className={coop.phase === 'boss' ? 'text-rose-400' : 'text-white'}>
                    {coop.phase === 'boss' ? 'BOSS' : `${coop.waveTimeLeft}s`}
                  </span>
                  <span className="text-white/30">•</span>
                  <span className="text-slate-200">K:{me?.kills ?? 0}</span>
                  <span className="text-white/30">•</span>
                  <span className="text-rose-300">M:{coop.enemiesAlive}</span>
                </>
              ) : room.settings.mode === 'tdm' || room.settings.mode === 'hardpoint' ? (
                <>
                  <span className="text-blue-400">{room.alphaScore}</span>
                  <span className="text-white/35">-</span>
                  <span className="text-red-400">{room.bravoScore}</span>
                  <span className="text-white/30">•</span>
                  <span className={room.overdriveActive ? 'text-rose-400' : 'text-amber-300'}>
                    {formatTimer(room.roundTimeLeft)}
                  </span>
                  <span className="text-white/30">•</span>
                  <span className="text-slate-200">K:{me?.kills ?? 0}</span>
                </>
              ) : room.settings.mode === 'ffa' ? (
                <>
                  <span className="text-amber-300">K:{me?.kills ?? 0}/{room.scoreLimit}</span>
                  <span className="text-white/30">•</span>
                  <span>{formatTimer(room.roundTimeLeft)}</span>
                </>
              ) : (
                <>
                  <span className="text-emerald-300">{alivePlayers.length} ALIVE</span>
                  <span className="text-white/30">•</span>
                  <span>{formatTimer(room.roundTimeLeft)}</span>
                </>
              )}
            </div>

            {/* Co-op Slim Boss Health Bar (6px) */}
            {isCoop && coop && coop.phase === 'boss' && coop.bossName && (
              <div className="w-52 sm:w-68 rounded-full border border-rose-500/45 bg-[#1a0b0e]/75 px-2.5 py-1 shadow-md">
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold leading-none">
                  <span className="truncate text-amber-300">{coop.bossName}</span>
                  <span className="font-mono-num shrink-0 text-rose-200">
                    {coop.bossHp}/{coop.bossMaxHp}
                  </span>
                </div>
                <div className="relative mt-1 h-[6px] w-full overflow-hidden rounded-full bg-rose-950/90">
                  <div
                    className={`h-full rounded-full transition-all duration-100 ${
                      coop.bossPhase === 3
                        ? 'bg-rose-400'
                        : coop.bossPhase === 2
                          ? 'bg-orange-500'
                          : 'bg-rose-500'
                    }`}
                    style={{ width: `${bossPct}%` }}
                  />
                </div>
              </div>
            )}

            {isCoop && coop?.bossTelegraphText && (
              <div className="rounded-full border border-rose-400/70 bg-rose-950/85 px-3 py-0.5 font-display text-[10px] font-bold text-rose-100">
                {coop.bossTelegraphText}
              </div>
            )}

            {isCoop && coop?.bannerText && (
              <div className="whitespace-nowrap rounded-full border border-amber-400/50 bg-[#0b0f17]/75 px-3 py-0.5 font-display text-[11px] font-bold text-amber-300">
                {coop.bannerText}
              </div>
            )}

            {room.status === 'playing' && room.overdriveActive && (
              <div className="whitespace-nowrap rounded-full border border-amber-400/80 bg-rose-950/85 px-3 py-0.5 font-display text-[10px] font-bold tracking-wider text-amber-300">
                OVERDRIVE • 2× XP
              </div>
            )}

            {pickupToast && (
              <div
                key={pickupToast.id}
                className="flex items-center gap-1.5 rounded-full border border-cyan-400/60 bg-[#0b0f17]/80 px-2.5 py-0.5 shadow-md"
              >
                <ItemIcon
                  id={pickupToast.weaponId ?? pickupToast.type}
                  className="h-4 w-5 shrink-0"
                />
                <span className="font-display text-[10px] font-bold text-cyan-200">
                  {pickupToast.text}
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
                        Unlock · <strong className="text-amber-300">[ESC]</strong> Menu
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Compact Kill Feed (max 3 short lines on phone, auto-fades after 3s) */}
            <div className="flex flex-col items-end gap-0.5">
              {visibleKills.map((k) => (
                <div
                  key={k.id}
                  className={`flex items-center gap-1 rounded border border-white/10 bg-[#0b0f17]/55 px-1.5 py-0.5 ${
                    isPhone ? 'text-[9px]' : 'text-[11px]'
                  }`}
                >
                  <span
                    className={`max-w-[68px] truncate font-semibold ${
                      k.killerTeam === 'alpha'
                        ? 'text-blue-400'
                        : k.killerTeam === 'bravo'
                          ? 'text-red-400'
                          : 'text-amber-300'
                    }`}
                  >
                    {k.killerName}
                  </span>
                  <span className="font-mono-num text-[9px] text-slate-400">
                    [{WEAPONS[k.weaponId].shortName}{k.headshot ? ' HS' : ''}]
                  </span>
                  <span
                    className={`max-w-[68px] truncate font-semibold ${
                      k.victimTeam === 'alpha'
                        ? 'text-blue-400'
                        : k.victimTeam === 'bravo'
                          ? 'text-red-400'
                          : 'text-slate-200'
                    }`}
                  >
                    {k.victimName}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Countdown Banner */}
          {room.status === 'countdown' && (
            <div className="absolute left-1/2 top-1/3 z-20 -translate-x-1/2 -translate-y-1/2 rounded-xl border border-amber-400/40 bg-[#0b0f17]/85 px-8 py-4 text-center">
              <div className="text-xs font-semibold tracking-widest text-amber-300">
                GET READY
              </div>
              <div className="font-mono-num font-display text-5xl font-bold text-white">
                {room.countdownSec}
              </div>
            </div>
          )}

          {/* Center-Bottom: Downed Status / Revive Prompt */}
          {room.status === 'playing' && me?.downed && (
            <div className="absolute bottom-16 left-1/2 z-30 w-68 -translate-x-1/2 rounded-xl border border-amber-400/70 bg-[#1a1106]/90 px-4 py-2.5 text-center shadow-2xl">
              <div className="flex items-center justify-center gap-2 font-display text-xs font-bold text-amber-300">
                <HeartPulse className="h-4 w-4 text-rose-400" />
                <span>DOWNED — CRAWL TO COVER</span>
              </div>
              <div className="font-mono-num mt-0.5 text-[11px] font-semibold text-slate-200">
                {me.reviveProgress > 0.02
                  ? `REVIVING ${Math.round(me.reviveProgress * 100)}%`
                  : `BLEEDOUT ${me.downedTimeLeft}s`}
              </div>
              {me.reviveProgress > 0.02 && (
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-slate-800">
                  <div
                    className="h-full bg-cyan-400 transition-all duration-100"
                    style={{ width: `${Math.round(me.reviveProgress * 100)}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {room.status === 'playing' && nearDowned && (
            <div className="absolute bottom-16 left-1/2 z-30 w-64 -translate-x-1/2 rounded-xl border border-cyan-400/70 bg-[#081722]/90 px-3 py-2 text-center shadow-2xl">
              <div className="flex items-center justify-center gap-1.5 font-display text-[11px] font-bold text-cyan-200">
                <HeartPulse className="h-3.5 w-3.5 text-cyan-400" />
                <span>
                  {isPhone
                    ? `HOLD REVIVE • ${nearDowned.name}`
                    : `HOLD [${formatKeyCode(settings.keybinds.revive)}] REVIVE ${nearDowned.name}`}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded bg-slate-800">
                <div
                  className="h-full bg-cyan-400 transition-all duration-75"
                  style={{ width: `${Math.round(nearDowned.reviveProgress * 100)}%` }}
                />
              </div>
            </div>
          )}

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
                    {hp}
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
                {isCoop && (
                  <div className="mb-1.5">
                    <div className="mb-0.5 flex items-center justify-between text-[10px] font-semibold text-cyan-300">
                      <span className="flex items-center gap-1">
                        <Shield className="h-3 w-3" />
                        SHIELD
                      </span>
                      <span className="font-mono-num">
                        {shield} / {MAX_SHIELD}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded bg-slate-800">
                      <div
                        className="h-full bg-cyan-400 transition-all duration-150"
                        style={{ width: `${shieldPct}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="mb-0.5 flex items-baseline justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-slate-300">
                    {me?.downed
                      ? 'DOWNED'
                      : `HP ${hud.crouching ? '· CROUCH' : hud.sprinting ? '· SPRINT' : ''}`}
                  </span>
                  <span className="font-mono-num shrink-0 text-xl font-bold text-white">
                    {hp} <span className="text-xs font-medium text-slate-400">/ {MAX_HP}</span>
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded bg-slate-800">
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
                    <span className="text-sm font-medium text-slate-400">/ {hud.reserveAmmo}</span>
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

              {hud.nearbyGrenadeAngle !== null && hud.nearbyGrenadeAngle !== undefined && (
                <div className="pointer-events-none fixed top-24 left-1/2 z-40 -translate-x-1/2 animate-pulse rounded-lg border border-rose-500/70 bg-rose-950/85 px-3 py-1 text-xs font-bold tracking-wider text-rose-200 shadow-lg">
                  ⚠ ENEMY GRENADE NEARBY
                </div>
              )}

              {settings.showKeyHints && room.status === 'playing' && (
                <div className="hud-desktop-only pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#0b0f17]/75 px-3 py-1 text-[11px] font-medium text-slate-300 xl:block">
                  {formatKeyCode(settings.keybinds.forward)}/{formatKeyCode(settings.keybinds.left)}/{formatKeyCode(settings.keybinds.backward)}/{formatKeyCode(settings.keybinds.right)} Move · {formatKeyCode(settings.keybinds.dash)} Dash · {formatKeyCode(settings.keybinds.reload)} Reload{isCoop ? ` · ${formatKeyCode(settings.keybinds.revive)} Revive` : ''} · {formatKeyCode(settings.keybinds.toggleMouseLock)} Lock/Unlock · {formatKeyCode(settings.keybinds.scoreboard)} Score
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Tab Scoreboard — z-50 */}
      {showScoreboard && room.status !== 'round_end' && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-xl border border-white/15 bg-[#0b0f17]/95 p-5 shadow-2xl">
            <h3 className="mb-3 font-display text-base font-bold text-white">
              SCOREBOARD · ROOM {room.code}
            </h3>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-2">Player</th>
                  <th className="py-2">Status</th>
                  <th className="py-2 text-right">HP</th>
                  <th className="py-2 text-right">Kills</th>
                  <th className="py-2 text-right">Deaths</th>
                  <th className="py-2 text-right">{isCoop ? 'Waves' : 'Wins'}</th>
                </tr>
              </thead>
              <tbody>
                {[...room.players]
                  .sort((a, b) => Number(b.alive) - Number(a.alive) || b.kills - a.kills)
                  .map((p) => (
                    <tr key={p.id} className="border-b border-white/5 text-slate-200">
                      <td className="py-2 font-semibold">
                        {p.name} {p.id === youId ? '(You)' : ''}
                      </td>
                      <td className="py-2">
                        {p.downed ? 'Downed' : p.alive ? 'Alive' : 'Eliminated'}
                      </td>
                      <td className="font-mono-num py-2 text-right">{p.hp}</td>
                      <td className="font-mono-num py-2 text-right">{p.kills}</td>
                      <td className="font-mono-num py-2 text-right">{p.deaths}</td>
                      <td className="font-mono-num py-2 text-right">{p.wins}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pause Modal — z-50 with backdrop blur */}
      {paused && room.status !== 'round_end' && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-xl border border-white/15 bg-[#0f1623] p-5 text-center shadow-2xl">
            <h2 className="font-display text-xl font-bold text-white">MATCH PAUSED</h2>
            <p className="mt-1 text-xs text-slate-400">
              Room {room.code} · {room.players.length} Players
            </p>
            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={onResume}
                className="h-10 w-full rounded-lg bg-amber-500 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                Resume Match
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
                className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#090d16] text-xs font-semibold text-white hover:border-white/30"
              >
                <Crosshair className={`h-4 w-4 ${hud.defaultAimEnabled ? 'text-red-400' : 'text-slate-400'}`} />
                <span>Aim Assist: {hud.defaultAimEnabled ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#090d16] text-xs font-semibold text-white hover:border-white/30"
              >
                {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-amber-400" />}
                <span>{muted ? 'Unmute Sound' : 'Mute Sound'}</span>
              </button>
              <button
                type="button"
                onClick={onLeaveRoom}
                className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/50 text-xs font-semibold text-rose-200 hover:bg-rose-900/50"
              >
                <LogOut className="h-4 w-4" />
                <span>Leave Room</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Round / Co-op End Modal — z-50 with backdrop blur */}
      {room.status === 'round_end' && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-xl border border-amber-400/40 bg-[#0f1623] p-5 shadow-2xl">
            <div className="text-center">
              <Trophy className="mx-auto mb-2 h-9 w-9 text-amber-400" />
              <div className="text-xs font-bold tracking-widest text-amber-300">
                {isCoop ? 'CO-OP RUN COMPLETE' : `ROUND ${room.roundNumber} COMPLETE`}
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold text-white">
                {room.winnerText || 'Match Complete'}
              </h2>
            </div>

            {(room.matchSummary || lastReward) && (
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {room.matchSummary && (
                  <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-2">
                    <div className="text-[10px] font-bold tracking-wider text-amber-300">
                      MATCH MVP
                    </div>
                    <div className="truncate font-display text-sm font-bold text-white">
                      {room.matchSummary.mvpName}
                    </div>
                    <div className="font-mono-num text-[10px] text-slate-300">
                      {room.matchSummary.mvpKills} K · {room.matchSummary.mvpHeadshots} HS ·{' '}
                      {room.matchSummary.mvpDamage} DMG
                    </div>
                  </div>
                )}
                {lastReward && (
                  <div className="rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-3 py-2">
                    <div className="text-[10px] font-bold tracking-wider text-emerald-300">
                      {lastReward.leveledUp ? `LEVEL UP! LVL ${lastReward.newLevel}` : 'XP EARNED'}
                    </div>
                    <div className="font-mono-num font-display text-lg font-bold text-emerald-300">
                      +{lastReward.xpGained} XP
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 max-h-48 overflow-y-auto rounded-lg border border-white/10 bg-[#090d16] p-3">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-1.5">Fighter</th>
                    <th className="py-1.5 text-right">K / D</th>
                    <th className="py-1.5 text-right">HS</th>
                    <th className="py-1.5 text-right">Damage</th>
                    <th className="py-1.5 text-right">
                      {room.settings.mode === 'hardpoint' ? 'Caps' : isCoop ? 'Waves' : 'Wins'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[...room.players]
                    .sort((a, b) => b.kills - a.kills || b.wins - a.wins || b.damageDealt - a.damageDealt)
                    .map((p) => (
                      <tr key={p.id} className="border-b border-white/5 text-slate-200">
                        <td className="py-2 font-semibold">
                          {p.name}
                          {p.id === room.matchSummary?.mvpId && (
                            <span className="ml-1.5 rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-bold text-amber-300">
                              MVP
                            </span>
                          )}
                        </td>
                        <td className="font-mono-num py-2 text-right">
                          {p.kills}/{p.deaths}
                        </td>
                        <td className="font-mono-num py-2 text-right text-amber-300">
                          {p.headshots}
                        </td>
                        <td className="font-mono-num py-2 text-right">{p.damageDealt}</td>
                        <td className="font-mono-num py-2 text-right font-bold text-emerald-300">
                          {room.settings.mode === 'hardpoint' ? p.captures : p.wins}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onLeaveRoom}
                className="flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#090d16] px-4 text-xs font-semibold text-slate-200 hover:border-white/30"
              >
                <LogOut className="h-4 w-4" />
                <span>Exit to Menu</span>
              </button>

              {isHost ? (
                <button
                  type="button"
                  onClick={onRematch}
                  className="flex h-10 items-center gap-2 rounded-lg bg-amber-500 px-6 font-display text-sm font-bold text-slate-950 hover:bg-amber-400"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>{isCoop ? 'Restart Co-op' : 'Play Next Round'}</span>
                </button>
              ) : (
                <span className="text-xs font-medium text-amber-300">
                  Waiting for host...
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
