import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Gamepad2,
  Globe,
  LogOut,
  Maximize2,
  Minimize2,
  Play,
  RefreshCw,
  Shield,
  Shuffle,
  Skull,
  Sliders,
  Smartphone,
  Monitor,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { LanInfoResponse, ServerMode } from '../shared/lanServer';
import { ProgressionData, levelFromXp, xpForLevel } from '../shared/progression';
import { ControlMode, GameSettings, formatKeyCode } from '../shared/settings';
import {
  ALL_MAPS,
  DIFFICULTY_CONFIGS,
  MAP_LABELS,
  MapId,
  PRIMARY_WEAPONS,
  RoomFormat,
  RoomSettings,
  RoomSummary,
  SIDEARM_WEAPONS,
  SurvivalDifficulty,
  WEAPONS,
  WeaponId,
} from '../shared/types';
import { ItemIcon } from './ItemIcon';
import { MapPreviewThumb } from './MapPreviewThumb';

type MenuScreen = 'home' | 'single' | 'multi';

interface TitleScreenProps {
  connected: boolean;
  playerName: string;
  setPlayerName: (name: string) => void;
  avatarUrl?: string | null;
  onOpenProfile?: () => void;
  authEmail?: string;
  onLogout?: () => void;
  selectedWeapon: WeaponId;
  setSelectedWeapon: (w: WeaponId) => void;
  selectedSidearm: WeaponId;
  setSelectedSidearm: (w: WeaponId) => void;
  difficulty: SurvivalDifficulty;
  setDifficulty: (d: SurvivalDifficulty) => void;
  soloMapId: MapId | 'random';
  setSoloMapId: (m: MapId | 'random') => void;
  initialJoinCode: string;
  rooms: RoomSummary[];
  errorMsg: string | null;
  muted: boolean;
  bestRank: number;
  bestKills: number;
  progression: ProgressionData;
  settings: GameSettings;
  isFullscreen: boolean;
  showInstallButton: boolean;
  isOnline: boolean;
  serverMode: ServerMode;
  lanHost: string;
  lanInfo: LanInfoResponse | null;
  onChangeServerMode: (mode: ServerMode) => void;
  onConnectLanHost: (host: string) => void;
  onSetControlMode: (mode: ControlMode) => void;
  onToggleFullscreen: () => void;
  onInstallApp: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onRefreshRooms: () => void;
  onStartSurvival: () => void;
  onCreateRoom: (roomName: string, settings: Partial<RoomSettings>) => void;
  onJoinRoom: (code: string) => void;
  onPreviewMap: (mapId: MapId) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  connected,
  playerName,
  setPlayerName,
  avatarUrl,
  onOpenProfile,
  authEmail,
  onLogout,
  selectedWeapon,
  setSelectedWeapon,
  selectedSidearm,
  setSelectedSidearm,
  difficulty,
  setDifficulty,
  soloMapId,
  setSoloMapId,
  initialJoinCode,
  rooms,
  errorMsg,
  muted,
  bestRank,
  bestKills,
  progression,
  settings,
  isFullscreen,
  showInstallButton,
  isOnline,
  serverMode,
  lanHost,
  lanInfo,
  onChangeServerMode,
  onConnectLanHost,
  onSetControlMode,
  onToggleFullscreen,
  onInstallApp,
  onOpenSettings,
  onToggleMute,
  onRefreshRooms,
  onStartSurvival,
  onCreateRoom,
  onJoinRoom,
  onPreviewMap,
}) => {
  const [screen, setScreen] = useState<MenuScreen>(initialJoinCode ? 'multi' : 'home');
  const [roomName, setRoomName] = useState('');
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [lanHostInput, setLanHostInput] = useState(lanHost || '192.168.43.1:3000');
  const [copiedHost, setCopiedHost] = useState<string | null>(null);
  const [format, setFormat] = useState<RoomFormat>('squad');
  const [mapId, setMapId] = useState<MapId>('magma');
  const [botCount, setBotCount] = useState(2);
  const [isPrivate, setIsPrivate] = useState(false);
  const [lowGravity, setLowGravity] = useState(false);
  const [headshotOnly, setHeadshotOnly] = useState(false);
  const [soloMapFilter, setSoloMapFilter] = useState<'all' | 'large' | 'classic'>('all');
  const [weaponCat, setWeaponCat] = useState<
    'all' | 'assault' | 'smg' | 'shotgun' | 'sniper' | 'lmg' | 'special'
  >('all');
  const handleCopyHost = (text: string) => {
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      // ignore clipboard errors on non-HTTPS LAN origins
    }
    setCopiedHost(text);
    window.setTimeout(() => setCopiedHost((prev) => (prev === text ? null : prev)), 1800);
  };
  const filteredSoloMaps = ALL_MAPS.filter((m) => {
    if (soloMapFilter === 'large') return Boolean(MAP_LABELS[m].isLarge);
    if (soloMapFilter === 'classic') return !MAP_LABELS[m].isLarge;
    return true;
  });
  const WEAPON_FILTERS: {
    id: 'all' | 'assault' | 'smg' | 'shotgun' | 'sniper' | 'lmg' | 'special';
    label: string;
  }[] = [
    { id: 'all', label: 'All' },
    { id: 'assault', label: 'AR' },
    { id: 'smg', label: 'SMG' },
    { id: 'shotgun', label: 'SG' },
    { id: 'sniper', label: 'SN' },
    { id: 'lmg', label: 'LMG' },
    { id: 'special', label: 'SP' },
  ];
  const filteredPrimaries = PRIMARY_WEAPONS.filter((wId) => {
    if (weaponCat === 'all') return true;
    const cat = WEAPONS[wId].category;
    return cat === weaponCat || (weaponCat === 'special' && cat === 'plasma');
  });
  const playerLevel = levelFromXp(progression.xp);
  const lvlFloor = xpForLevel(playerLevel);
  const lvlCeil = xpForLevel(playerLevel + 1);
  const lvlPct = Math.min(100, Math.max(0, Math.round(((progression.xp - lvlFloor) / Math.max(1, lvlCeil - lvlFloor)) * 100)));

  const handleMapSelect = (nextMap: MapId) => {
    setMapId(nextMap);
    onPreviewMap(nextMap);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const maxPlayers = format === 'duo' ? 4 : format === 'coop' ? 4 : 8;
    const mode =
      format === 'coop'
        ? 'coop'
        : format === 'hardpoint'
          ? 'hardpoint'
          : format === 'ffa'
            ? 'ffa'
            : format === 'solo'
              ? 'lms'
              : 'tdm';
    onCreateRoom(roomName || `${playerName || 'Soldier'}'s Room`, {
      format,
      mode,
      mapId,
      maxPlayers,
      botCount,
      isPrivate,
      lowGravity,
      headshotOnly,
    });
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    onJoinRoom(joinCode.trim().toUpperCase());
  };

  return (
    <div className="relative z-10 flex h-dvh w-full flex-col justify-between gap-3 overflow-y-auto bg-gradient-to-b from-[#0b0f17]/82 via-[#0b0f17]/55 to-[#0b0f17]/85 px-4 py-3 sm:p-5 md:p-8">
      {/* Top Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3.5">
          {screen !== 'home' && (
            <button
              type="button"
              onClick={() => setScreen('home')}
              className="flex h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-[#111827]/90 px-3 text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
          )}
          <svg
            width="38"
            height="38"
            viewBox="0 0 44 44"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect x="2" y="2" width="40" height="40" rx="6" fill="#131b2b" stroke="#f59e0b" strokeWidth="2" />
            <rect x="10" y="10" width="10" height="10" fill="#f59e0b" />
            <rect x="24" y="10" width="10" height="10" fill="#334155" />
            <rect x="10" y="24" width="10" height="10" fill="#334155" />
            <rect x="24" y="24" width="10" height="10" fill="#e2e8f0" />
            <path d="M22 6V14M22 30V38M6 22H14M30 22H38" stroke="#f8fafc" strokeWidth="2" />
          </svg>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white md:text-3xl">
              BLOCKOPS
            </h1>
            <p className="text-xs text-slate-300">
              Voxel Tactical Shooter · 200 HP Combat
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#111827]/90 px-2.5 text-xs font-semibold text-white transition-colors hover:border-amber-400/60"
              title="Edit Soldier Profile & In-Game Face Avatar"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Avatar"
                  className="h-6 w-6 rounded-md border border-amber-400/50 object-cover"
                />
              ) : (
                <User className="h-4 w-4 text-amber-400" />
              )}
              <span className="hidden max-w-[90px] truncate sm:inline">{playerName}</span>
            </button>
          )}

          {/* Player Level / XP Progress */}
          <div className="hidden h-10 items-center gap-2 rounded-lg border border-amber-400/30 bg-[#111827]/90 px-3 sm:flex">
            <span className="font-mono-num text-xs font-bold text-amber-400">
              LVL {playerLevel}
            </span>
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${lvlPct}%` }}
              />
            </div>
          </div>

          {/* Quick PC / Phone Mode Switch */}
          <div className="flex h-10 items-center rounded-lg border border-white/15 bg-[#111827]/90 p-0.5">
            <button
              type="button"
              onClick={() => onSetControlMode('pc')}
              className={`flex h-full items-center gap-1.5 rounded-md px-2.5 text-xs font-bold transition-colors ${
                settings.controlMode === 'pc'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>PC</span>
            </button>
            <button
              type="button"
              onClick={() => onSetControlMode('phone')}
              className={`flex h-full items-center gap-1.5 rounded-md px-2.5 text-xs font-bold transition-colors ${
                settings.controlMode === 'phone'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Phone</span>
            </button>
          </div>

          {showInstallButton && (
            <button
              type="button"
              onClick={onInstallApp}
              className="flex h-10 items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2.5 text-xs font-bold text-emerald-200 transition-colors hover:bg-emerald-500/30"
              title="Install BlockOps for fullscreen with no address bar"
            >
              <Download className="h-4 w-4" />
              <span>Install</span>
            </button>
          )}

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              title={authEmail ? `Signed in as ${authEmail} — Log out` : 'Log out'}
              className="flex h-10 items-center gap-1.5 rounded-lg border border-rose-400/30 bg-[#111827]/90 px-2.5 text-xs font-semibold text-rose-200 transition-colors hover:border-rose-400/60 hover:bg-rose-500/15"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}
            className={`flex h-10 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
              isFullscreen
                ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                : 'border-white/15 bg-[#111827]/90 text-slate-200 hover:border-cyan-400/50 hover:text-white'
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4 text-cyan-400" />
            )}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit Full' : 'Full Screen'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#111827]/90 px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-amber-400/50 hover:text-white"
          >
            <Sliders className="h-4 w-4 text-amber-400" />
            <span className="hidden sm:inline">Settings</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#111827]/90 px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-amber-400/50 hover:text-white"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-amber-400" />
            )}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Audio On'}</span>
          </button>
        </div>
      </div>

      {/* CENTER CONTENT — ZERO SCROLL */}
      {screen === 'home' && (
        <div className="mx-auto my-auto grid w-full max-w-3xl grid-cols-1 gap-5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setScreen('single')}
            className="group flex flex-col justify-between rounded-2xl border border-white/15 bg-[#0f1623]/92 p-7 text-left shadow-2xl transition-all hover:-translate-y-0.5 hover:border-amber-400"
          >
            <div>
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                <Skull className="h-6 w-6" />
              </div>
              <h2 className="font-display text-2xl font-bold text-white">SINGLE PLAYER</h2>
              <p className="mt-1.5 text-sm text-slate-300">
                Dynamic waves (20s up to 2m max) ending with heavy Boss fights. Grab random Health, Shield &amp; Weapon drops and use Tactical Dash to survive.
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
              <span className="font-mono-num text-xs font-semibold text-slate-400">
                Best Wave {bestRank} · {bestKills} Kills
              </span>
              <span className="rounded-lg bg-amber-500 px-4 py-2 font-display text-xs font-bold text-slate-950 group-hover:bg-amber-400">
                Play Survival
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setScreen('multi')}
            className="group flex flex-col justify-between rounded-2xl border border-white/15 bg-[#0f1623]/92 p-7 text-left shadow-2xl transition-all hover:-translate-y-0.5 hover:border-amber-400"
          >
            <div>
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
                <Users className="h-6 w-6" />
              </div>
              <h2 className="font-display text-2xl font-bold text-white">MULTIPLAYER</h2>
              <p className="mt-1.5 text-sm text-slate-300">
                Create or join custom friend rooms. Play Co-op Survival (Waves &amp; Bosses), Solo FFA, Duo, or Squad.
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
              <span className="font-mono-num text-xs font-semibold text-slate-400">
                {serverMode === 'lan'
                  ? connected
                    ? `LAN · ${rooms.length} Room${rooms.length === 1 ? '' : 's'}`
                    : 'LAN / Hotspot Mode'
                  : connected
                    ? `${rooms.length} Open Room${rooms.length === 1 ? '' : 's'}`
                    : !isOnline
                      ? 'Offline · Use Hotspot LAN'
                      : 'Connecting...'}
              </span>
              <span className="rounded-lg bg-white/12 px-4 py-2 font-display text-xs font-bold text-white group-hover:bg-amber-500 group-hover:text-slate-950">
                {serverMode === 'lan' || !isOnline ? 'Hotspot / LAN' : 'Enter Online'}
              </span>
            </div>
          </button>
        </div>
      )}

      {screen === 'single' && (
        <div className="mx-auto my-auto w-full max-w-3xl rounded-2xl border border-white/15 bg-[#0f1623]/94 p-5 shadow-2xl sm:p-6">
          <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                SINGLE PLAYER SURVIVAL
              </h2>
              <p className="text-xs text-slate-400">
                20s–2m Waves · End-of-Wave Bosses · Health/Shield/Plasma Drops · Tactical Dash [{formatKeyCode(settings.keybinds.dash)}]
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Trophy className="h-4 w-4" />
              <span className="font-mono-num">Best Wave {bestRank}</span>
            </div>
          </div>

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Difficulty
              </label>
              <div className="inline-flex rounded-xl border border-white/15 bg-[#090d16] p-1">
                {(['easy', 'normal', 'hard'] as SurvivalDifficulty[]).map((d) => {
                  const active = difficulty === d;
                  const cfg = DIFFICULTY_CONFIGS[d];
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
                        active
                          ? d === 'easy'
                            ? 'bg-emerald-500 text-slate-950'
                            : d === 'hard'
                              ? 'bg-rose-500 text-white'
                              : 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Sidearm
              </label>
              <div className="inline-flex flex-wrap gap-1 rounded-xl border border-white/15 bg-[#090d16] p-1">
                {SIDEARM_WEAPONS.map((sId) => {
                  const active = selectedSidearm === sId;
                  return (
                    <button
                      key={sId}
                      type="button"
                      onClick={() => setSelectedSidearm(sId)}
                      className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                        active
                          ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/60'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <ItemIcon id={sId} className="h-4 w-7" />
                      <span>{WEAPONS[sId].shortName}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mb-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-300">
                Choose Map{' '}
                <span className="font-bold text-amber-300">
                  · {soloMapId === 'random' ? 'Random (Rotates / 3 Waves)' : MAP_LABELS[soloMapId].name}
                </span>
              </label>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { id: 'all', label: `All (${ALL_MAPS.length})` },
                    { id: 'large', label: 'Large' },
                    { id: 'classic', label: 'Classic' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSoloMapFilter(f.id)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide transition-colors ${
                      soloMapFilter === f.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'border border-white/10 bg-[#090d16] text-slate-300 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid max-h-[168px] grid-cols-3 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-5">
              {soloMapFilter === 'all' && (
                <button
                  type="button"
                  onClick={() => setSoloMapId('random')}
                  className={`flex flex-col items-center justify-center rounded-lg border px-1.5 py-2 text-center transition-colors ${
                    soloMapId === 'random'
                      ? 'border-amber-400 bg-amber-500/18 text-amber-200'
                      : 'border-white/10 bg-[#090d16] text-slate-300 hover:border-white/25'
                  }`}
                >
                  <Shuffle className="mb-1 h-4 w-4 text-amber-400" />
                  <div className="text-[10px] font-bold leading-tight">Random</div>
                  <div className="text-[8px] text-slate-400">Auto-Rotate</div>
                </button>
              )}
              {filteredSoloMaps.map((m) => {
                const meta = MAP_LABELS[m];
                const active = soloMapId === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSoloMapId(m)}
                    className={`overflow-hidden rounded-lg border text-left transition-colors ${
                      active
                        ? 'border-amber-400 bg-amber-500/18 text-amber-200 ring-1 ring-amber-400/50'
                        : 'border-white/10 bg-[#090d16] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="relative">
                      <MapPreviewThumb mapId={m} className="h-10 w-full" />
                      {meta.isLarge && (
                        <span className="absolute top-0.5 left-0.5 rounded bg-amber-500 px-1 py-[1px] text-[7px] font-black tracking-wider text-slate-950">
                          LARGE
                        </span>
                      )}
                    </div>
                    <div className="truncate px-1.5 pt-0.5 text-[10px] font-bold leading-tight">
                      {meta.name}
                    </div>
                    <div className="truncate px-1.5 pb-0.5 text-[8px] text-emerald-300/85">
                      {meta.themeTag ?? meta.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mb-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-300">
                Choose Starting Weapon ({filteredPrimaries.length}/{PRIMARY_WEAPONS.length})
              </label>
              <div className="flex flex-wrap gap-1">
                {WEAPON_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setWeaponCat(f.id)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide transition-colors ${
                      weaponCat === f.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'border border-white/10 bg-[#090d16] text-slate-300 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid max-h-[168px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
              {filteredPrimaries.map((wId) => {
                const spec = WEAPONS[wId];
                const active = selectedWeapon === wId;
                return (
                  <button
                    key={wId}
                    type="button"
                    onClick={() => setSelectedWeapon(wId)}
                    className={`flex flex-col items-start rounded-lg border p-2 text-left transition-colors ${
                      active
                        ? 'border-amber-400 bg-amber-500/16 text-white'
                        : 'border-white/10 bg-[#090d16] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <ItemIcon id={wId} className="mb-1 h-5 w-full max-w-[66px]" />
                    <div className="text-xs font-bold">{spec.shortName}</div>
                    <div className="font-mono-num mt-0.5 text-[10px] text-amber-300">
                      {spec.damage * spec.pellets} DMG · {spec.magSize}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onStartSurvival}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-500 font-display text-sm font-bold tracking-wide text-slate-950 transition-colors hover:bg-amber-400"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>
              {soloMapId === 'random'
                ? 'Drop Into Random Stage'
                : `Deploy to ${MAP_LABELS[soloMapId].name}${MAP_LABELS[soloMapId].isLarge ? ' (LARGE)' : ''}`}
            </span>
          </button>
        </div>
      )}

      {screen === 'multi' && (
        <div className="mx-auto my-auto w-full max-w-4xl rounded-2xl border border-white/15 bg-[#0f1623]/94 p-5 shadow-2xl">
          {/* Server Mode Bar: Online vs Offline Hotspot / LAN */}
          <div className="mb-3 rounded-xl border border-white/10 bg-[#090d16]/90 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-white/12 bg-[#0f1623] p-0.5">
                <button
                  type="button"
                  onClick={() => onChangeServerMode('online')}
                  className={`flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-bold transition-colors ${
                    serverMode === 'online'
                      ? 'bg-blue-500 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Online Server</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeServerMode('lan')}
                  className={`flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-bold transition-colors ${
                    serverMode === 'lan'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Wifi className="h-3.5 w-3.5" />
                  <span>Hotspot / LAN (No Internet)</span>
                </button>
              </div>

              <div className="flex items-center gap-2 text-[11px] font-semibold">
                <span
                  className={`h-2 w-2 rounded-full ${
                    connected ? 'bg-emerald-400' : 'animate-pulse bg-amber-400'
                  }`}
                />
                <span className={connected ? 'text-emerald-300' : 'text-amber-300'}>
                  {connected
                    ? serverMode === 'lan'
                      ? `Connected · ${lanHost || 'LAN'}`
                      : 'Online Connected'
                    : serverMode === 'lan'
                      ? lanHost
                        ? `Trying ${lanHost}...`
                        : 'Enter Host IP below'
                      : !isOnline
                        ? 'No Internet — Switch to Hotspot / LAN'
                        : 'Connecting...'}
                </span>
              </div>
            </div>

            {serverMode === 'lan' && (
              <div className="mt-2.5 space-y-2 border-t border-white/10 pt-2.5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (lanHostInput.trim()) onConnectLanHost(lanHostInput.trim());
                  }}
                  className="flex flex-wrap gap-2"
                >
                  <input
                    type="text"
                    value={lanHostInput}
                    onChange={(e) => setLanHostInput(e.target.value)}
                    placeholder="Host IP (e.g. 192.168.43.1:3000)"
                    className="font-mono-num h-9 min-w-[200px] flex-1 rounded-lg border border-white/15 bg-[#0f1623] px-3 text-xs text-white outline-none focus:border-emerald-400"
                  />
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-emerald-500 px-4 font-display text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    Connect Host
                  </button>
                </form>

                {lanInfo && lanInfo.addresses.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
                    <span className="font-semibold text-emerald-300">This Host IP:</span>
                    {lanInfo.addresses.map((addr) => {
                      const hostPort = `${addr.ip}:${lanInfo.port}`;
                      const copied = copiedHost === hostPort;
                      return (
                        <button
                          key={hostPort}
                          type="button"
                          onClick={() => {
                            setLanHostInput(hostPort);
                            handleCopyHost(hostPort);
                          }}
                          className="font-mono-num inline-flex items-center gap-1 rounded-md border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/20"
                          title="Tap to copy & fill IP"
                        >
                          <span>{hostPort}</span>
                          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                <p className="text-[11px] leading-relaxed text-slate-400">
                  Same network / hotspot setup: 1) Turn on phone hotspot &amp; connect all phones. 2) Start the BlockOps local server on the host PC or Termux (<span className="font-mono-num text-slate-200">npm start</span> or <span className="font-mono-num text-slate-200">start-hotspot</span>). 3) Friends enter the Host IP above and tap <span className="font-semibold text-emerald-300">Connect Host</span>.
                </p>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-950/70 px-3.5 py-2 text-xs font-medium text-rose-200">
              {errorMsg}
            </div>
          )}

          {/* Row 1: Name & Solo/Duo/Squad */}
          <div className="mb-3.5 grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-5">
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                1. Your Name
              </label>
              <input
                type="text"
                maxLength={18}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Enter callsign"
                className="h-10 w-full rounded-lg border border-white/15 bg-[#090d16] px-3 text-sm font-medium text-white outline-none focus:border-amber-400"
              />
            </div>

            <div className="md:col-span-7">
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                2. Mode (TDM / Hardpoint / FFA / LMS / Co-op)
              </label>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                {(
                  [
                    { id: 'squad', label: 'TDM' },
                    { id: 'hardpoint', label: 'Hardpoint' },
                    { id: 'ffa', label: 'FFA' },
                    { id: 'solo', label: 'LMS' },
                    { id: 'coop', label: 'Co-op' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFormat(item.id)}
                    className={`h-10 rounded-lg border text-xs font-semibold transition-colors ${
                      format === item.id
                        ? item.id === 'coop'
                          ? 'border-cyan-400 bg-cyan-500/18 text-cyan-200'
                          : item.id === 'hardpoint'
                            ? 'border-emerald-400 bg-emerald-500/18 text-emerald-200'
                            : 'border-amber-400 bg-amber-500/18 text-amber-300'
                        : 'border-white/12 bg-[#090d16] text-slate-300 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Row 2: Select Gun */}
          <div className="mb-4">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-300">
                3. Select Gun (+ {WEAPONS[selectedSidearm].shortName} Sidearm)
              </label>
              <div className="flex flex-wrap gap-1">
                {WEAPON_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setWeaponCat(f.id)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide transition-colors ${
                      weaponCat === f.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'border border-white/10 bg-[#090d16] text-slate-300 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid max-h-[210px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
              {filteredPrimaries.map((wId) => {
                const spec = WEAPONS[wId];
                const active = selectedWeapon === wId;
                return (
                  <button
                    key={wId}
                    type="button"
                    onClick={() => setSelectedWeapon(wId)}
                    className={`flex flex-col items-start rounded-lg border px-2 py-1.5 text-left transition-colors ${
                      active
                        ? 'border-amber-400 bg-amber-500/18 text-white'
                        : 'border-white/10 bg-[#090d16] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <ItemIcon id={wId} className="mb-0.5 h-5 w-full max-w-[58px]" />
                    <div className="truncate text-[11px] font-bold">{spec.shortName}</div>
                    <div className="font-mono-num text-[10px] text-amber-300">
                      {spec.damage * spec.pellets} DMG
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 3: Create Room | Join Room */}
          <div className="grid grid-cols-1 gap-4 border-t border-white/10 pt-3.5 md:grid-cols-2">
            <form onSubmit={handleCreate} className="space-y-2.5 rounded-xl border border-white/10 bg-[#090d16]/85 p-3.5">
              <div className="text-xs font-bold tracking-wide text-amber-300">CREATE ROOM</div>
              <input
                type="text"
                maxLength={28}
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="Room Name (optional)"
                className="h-9 w-full rounded-lg border border-white/15 bg-[#0f1623] px-3 text-xs text-white outline-none focus:border-amber-400"
              />
              <div className="grid max-h-[188px] grid-cols-3 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-4">
                {ALL_MAPS.map((m) => {
                  const meta = MAP_LABELS[m];
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleMapSelect(m)}
                      className={`overflow-hidden rounded border text-left transition-colors ${
                        mapId === m
                          ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                          : 'border-white/10 bg-[#0f1623] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="relative">
                        <MapPreviewThumb mapId={m} className="h-9 w-full" />
                        {meta.isLarge && (
                          <span className="absolute top-0.5 left-0.5 rounded bg-amber-500 px-1 py-[1px] text-[7px] font-black tracking-wider text-slate-950">
                            LARGE
                          </span>
                        )}
                      </div>
                      <div className="truncate px-1 pt-0.5 text-[9px] font-semibold">
                        {meta.name.split(' ')[0]}
                      </div>
                      {meta.themeTag && (
                        <div className="truncate px-1 pb-0.5 text-[8px] text-emerald-300/90">
                          {meta.themeTag}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setLowGravity(!lowGravity)}
                  className={`h-8 rounded border px-2 text-[11px] font-semibold ${
                    lowGravity
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-white/10 bg-[#0f1623] text-slate-400'
                  }`}
                >
                  Low Gravity: {lowGravity ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => setHeadshotOnly(!headshotOnly)}
                  className={`h-8 rounded border px-2 text-[11px] font-semibold ${
                    headshotOnly
                      ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                      : 'border-white/10 bg-[#0f1623] text-slate-400'
                  }`}
                >
                  Headshots: {headshotOnly ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={botCount}
                  onChange={(e) => setBotCount(Number(e.target.value))}
                  className="h-8 rounded-lg border border-white/15 bg-[#0f1623] px-2 text-xs text-white outline-none"
                >
                  {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n === 0
                        ? format === 'coop'
                          ? '0 Ally Bots'
                          : '0 Bots (PvP)'
                        : `${n} ${format === 'coop' ? 'Ally' : 'AI'} Bot${n > 1 ? 's' : ''}`}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setIsPrivate(!isPrivate)}
                  className="flex h-8 items-center justify-center gap-1 rounded-lg border border-white/15 bg-[#0f1623] text-xs font-medium text-slate-200"
                >
                  <Shield className="h-3 w-3 text-amber-400" />
                  <span>{isPrivate ? 'Private' : 'Public'}</span>
                </button>
              </div>
              <button
                type="submit"
                disabled={!connected}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-amber-500 font-display text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                <Gamepad2 className="h-4 w-4" />
                <span>Create Room</span>
              </button>
            </form>

            <div className="flex flex-col justify-between space-y-2.5 rounded-xl border border-white/10 bg-[#090d16]/85 p-3.5">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wide text-blue-300">JOIN ROOM</span>
                  <button
                    type="button"
                    onClick={onRefreshRooms}
                    className="flex items-center gap-1 text-[11px] font-medium text-amber-400 hover:text-amber-300"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Refresh</span>
                  </button>
                </div>
                <form onSubmit={handleJoin} className="flex gap-2">
                  <input
                    type="text"
                    maxLength={8}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Room Code"
                    className="font-mono-num h-9 flex-1 rounded-lg border border-white/15 bg-[#0f1623] px-3 text-xs font-bold uppercase tracking-widest text-white outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    disabled={!connected || !joinCode.trim()}
                    className="h-9 rounded-lg bg-amber-500 px-4 font-display text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                  >
                    Join
                  </button>
                </form>
              </div>

              <div className="h-24 space-y-1.5 overflow-y-auto pr-1">
                {rooms.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded-lg border border-white/10 text-xs text-slate-500">
                    No open public rooms yet
                  </div>
                ) : (
                  rooms.map((r) => (
                    <div
                      key={r.code}
                      className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0f1623] px-2.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-white">{r.name}</div>
                        <div className="font-mono-num text-[10px] text-slate-400">
                          {r.code} · {r.format.toUpperCase()} · {r.playerCount}/{r.maxPlayers}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onJoinRoom(r.code)}
                        className="ml-2 shrink-0 rounded bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-500 hover:text-slate-950"
                      >
                        Join
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Control Hint */}
      <div className="shrink-0 text-center text-xs text-slate-300">
        {settings.controlMode === 'phone'
          ? 'Phone Mode: Left Joystick Move (push far to Sprint) · Drag Screen or Fire Button to Aim · Auto-Fire fires when Crosshair turns Red'
          : `${formatKeyCode(settings.keybinds.forward)}/${formatKeyCode(settings.keybinds.left)}/${formatKeyCode(settings.keybinds.backward)}/${formatKeyCode(settings.keybinds.right)} Move · ${formatKeyCode(settings.keybinds.sprint)} Sprint · ${formatKeyCode(settings.keybinds.dash)} Dash · ${formatKeyCode(settings.keybinds.jump)} Jump · ${formatKeyCode(settings.keybinds.crouch)} Crouch · ${formatKeyCode(settings.keybinds.reload)} Reload · ${formatKeyCode(settings.keybinds.toggleMouseLock)} Lock/Unlock Mouse · Click Shoot · Right-Click Aim`}
      </div>
    </div>
  );
};
