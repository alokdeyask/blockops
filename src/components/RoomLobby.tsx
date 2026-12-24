import React, { useState } from 'react';
import {
  Check,
  Copy,
  Crosshair,
  Crown,
  LogOut,
  Play,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
  Vote,
} from 'lucide-react';
import {
  ALL_MAPS,
  MAP_LABELS,
  MapId,
  PRIMARY_WEAPONS,
  RoomFormat,
  RoomSettings,
  RoomState,
  SIDEARM_WEAPONS,
  TeamId,
  WEAPONS,
  WeaponId,
} from '../shared/types';
import { ItemIcon } from './ItemIcon';
import { MapPreviewThumb } from './MapPreviewThumb';

export interface ChatMsg {
  id: string;
  sender: string;
  team: TeamId;
  text: string;
}

interface RoomLobbyProps {
  room: RoomState;
  youId: string;
  chatMessages: ChatMsg[];
  errorMsg: string | null;
  onLeave: () => void;
  onStart: () => void;
  onSetTeam: (team: TeamId) => void;
  onSetWeapon: (weaponId: WeaponId) => void;
  selectedSidearm: WeaponId;
  onSetSidearm: (weaponId: WeaponId) => void;
  onToggleReady?: (ready: boolean) => void;
  onUpdateSettings: (settings: Partial<RoomSettings>) => void;
  onVoteMap: (mapId: MapId) => void;
  onRerollVotes: () => void;
  onSendChat: (text: string) => void;
}

export const RoomLobby: React.FC<RoomLobbyProps> = ({
  room,
  youId,
  chatMessages,
  errorMsg,
  onLeave,
  onStart,
  onSetTeam,
  onSetWeapon,
  selectedSidearm,
  onSetSidearm,
  onToggleReady,
  onUpdateSettings,
  onVoteMap,
  onRerollVotes,
  onSendChat,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [chatText, setChatText] = useState('');
  const [weaponCat, setWeaponCat] = useState<
    'all' | 'assault' | 'smg' | 'shotgun' | 'sniper' | 'lmg' | 'special'
  >('all');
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

  const isHost = room.hostId === youId;
  const me = room.players.find((p) => p.id === youId);
  const isCoop = room.settings.mode === 'coop';
  const isTeamMode = room.settings.mode === 'tdm' || room.settings.mode === 'hardpoint';
  const canStart = isCoop ? room.players.length >= 1 : room.players.length >= 2;
  const myVote = room.mapVotes?.[youId];
  const voteCandidates = room.voteCandidates && room.voteCandidates.length > 0
    ? room.voteCandidates
    : ALL_MAPS.slice(0, 3);

  const countVotes = (mId: MapId) =>
    Object.values(room.mapVotes || {}).filter((v) => v === mId).length;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    onSendChat(trimmed);
    setChatText('');
  };

  const handleModeSelect = (format: RoomFormat) => {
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
    const maxPlayers = format === 'duo' ? 4 : format === 'coop' ? 4 : 8;
    onUpdateSettings({ format, mode, maxPlayers });
  };

  return (
    <div className="relative z-10 h-dvh w-full overflow-y-auto bg-gradient-to-b from-[#0b0f17]/88 via-[#0b0f17]/74 to-[#0b0f17]/92">
      <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col gap-4 p-4 sm:p-6">
        {/* 1. Room Header */}
        <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#0f1623]/95 px-4 py-3.5 shadow-xl">
          <div className="min-w-0">
            <div className="font-mono-num text-[11px] font-semibold tracking-wider text-slate-400">
              {isCoop
                ? 'CO-OP SURVIVAL LOBBY'
                : room.settings.mode === 'hardpoint'
                  ? 'HARDPOINT LOBBY'
                  : room.settings.mode === 'tdm'
                    ? 'TEAM DEATHMATCH LOBBY'
                    : room.settings.mode === 'ffa'
                      ? 'FREE-FOR-ALL LOBBY'
                      : 'LAST MAN STANDING LOBBY'}
            </div>
            <h2 className="truncate font-display text-lg font-bold text-white sm:text-xl">
              {room.name}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="flex h-9 items-center gap-2 rounded-lg border border-amber-400/45 bg-[#090d16] px-3 text-xs font-semibold text-amber-300 transition-colors hover:border-amber-400"
            >
              <span className="font-mono-num font-bold tracking-widest">{room.code}</span>
              {copiedCode ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedCode ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              type="button"
              onClick={onLeave}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-900/60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Leave</span>
            </button>
          </div>
        </header>

        {errorMsg && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-950/80 px-3.5 py-2 text-xs font-medium text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Main Content Grid (Clean vertical stacking on narrow screens, 2 columns on lg+) */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left Column: Players & Team Switch + Match Settings */}
          <div className="flex min-h-0 flex-col gap-4 lg:col-span-7">
            {/* 2. Players & Team Switch */}
            <section className="flex min-h-0 flex-col rounded-xl border border-white/15 bg-[#0f1623]/94 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Users className="h-4 w-4 text-amber-400" />
                  <span>
                    Players ({room.players.length}/{room.settings.maxPlayers})
                  </span>
                </div>

                {isTeamMode && me && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSetTeam('alpha')}
                      className={`h-8 rounded-lg border px-3 text-xs font-bold transition-colors ${
                        me.team === 'alpha'
                          ? 'border-blue-400 bg-blue-500/20 text-blue-300'
                          : 'border-white/15 bg-[#090d16] text-slate-300 hover:text-white'
                      }`}
                    >
                      Team Alpha
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetTeam('bravo')}
                      className={`h-8 rounded-lg border px-3 text-xs font-bold transition-colors ${
                        me.team === 'bravo'
                          ? 'border-red-400 bg-red-500/20 text-red-300'
                          : 'border-white/15 bg-[#090d16] text-slate-300 hover:text-white'
                      }`}
                    >
                      Team Bravo
                    </button>
                  </div>
                )}

                {isCoop && (
                  <span className="font-mono-num text-[11px] font-semibold text-cyan-300">
                    CO-OP SQUAD · REVIVE ENABLED
                  </span>
                )}
              </div>

              <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#090d16]/90 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {p.id === room.hostId && (
                        <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      )}
                      <span className="truncate text-sm font-semibold text-white">
                        {p.name}
                        {p.id === youId ? ' (You)' : ''}
                      </span>
                      {p.isBot && (
                        <span className="rounded border border-slate-600/50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                          {isCoop ? 'ALLY BOT' : 'BOT'}
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2 text-xs">
                      {(() => {
                        const lo = room.loadouts?.[p.id];
                        const pGun = lo?.primaryGun ?? p.weaponId;
                        const sGun = lo?.secondaryGun ?? p.secondaryGun ?? 'pistol';
                        const isReady = Boolean(lo?.ready);
                        return (
                          <>
                            <span className="rounded border border-white/10 bg-[#111827] px-1.5 py-0.5 font-mono-num text-[10px] font-medium text-slate-300">
                              {WEAPONS[pGun]?.shortName ?? 'M4A1'} + {WEAPONS[sGun]?.shortName ?? 'G18'}
                            </span>
                            {isReady && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                                READY
                              </span>
                            )}
                          </>
                        );
                      })()}
                      <span
                        className={`font-semibold ${
                          isCoop
                            ? 'text-cyan-300'
                            : p.team === 'alpha'
                              ? 'text-blue-400'
                              : p.team === 'bravo'
                                ? 'text-red-400'
                                : 'text-amber-300'
                        }`}
                      >
                        {isCoop
                          ? 'Squad'
                          : p.team === 'alpha'
                            ? 'Alpha'
                            : p.team === 'bravo'
                              ? 'Bravo'
                              : 'FFA'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 3. 3-Map Lobby Vote */}
            <section className="rounded-xl border border-white/15 bg-[#0f1623]/94 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                <div className="flex items-center gap-2">
                  <Vote className="h-4 w-4 text-amber-400" />
                  <h3 className="font-display text-sm font-bold text-white">NEXT MAP VOTE</h3>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-[11px] text-slate-400">
                    Active: <strong className="text-amber-300">{MAP_LABELS[room.settings.mapId].name}</strong>
                  </span>
                  {isHost && (
                    <button
                      type="button"
                      onClick={onRerollVotes}
                      className="flex h-7 items-center gap-1 rounded-md border border-white/15 bg-[#090d16] px-2 text-[11px] font-semibold text-slate-300 hover:border-amber-400 hover:text-white"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Reroll</span>
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {voteCandidates.map((mId) => {
                  const votes = countVotes(mId);
                  const voted = myVote === mId;
                  const active = room.settings.mapId === mId;
                  return (
                    <button
                      key={mId}
                      type="button"
                      onClick={() => onVoteMap(mId)}
                      className={`group overflow-hidden rounded-xl border text-left transition-all ${
                        active
                          ? 'border-amber-400 bg-amber-500/12'
                          : voted
                            ? 'border-cyan-400 bg-cyan-500/12'
                            : 'border-white/12 bg-[#090d16] hover:border-white/30'
                      }`}
                    >
                      <div className="relative">
                        <MapPreviewThumb mapId={mId} className="h-20 w-full" />
                        {MAP_LABELS[mId].isLarge && (
                          <span className="absolute top-1.5 left-1.5 rounded bg-amber-500 px-1.5 py-0.5 text-[9px] font-black tracking-wide text-slate-950">
                            LARGE
                          </span>
                        )}
                        <span
                          className={`font-mono-num absolute top-1.5 right-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            votes > 0 ? 'bg-amber-500 text-slate-950' : 'bg-black/70 text-slate-200'
                          }`}
                        >
                          {votes} {votes === 1 ? 'vote' : 'votes'}
                        </span>
                        {active && (
                          <span className="absolute bottom-1.5 left-1.5 rounded bg-emerald-500 px-1.5 py-0.5 text-[9px] font-bold text-slate-950">
                            SELECTED
                          </span>
                        )}
                      </div>
                      <div className="p-2">
                        <div className="flex items-center justify-between gap-1">
                          <div className="truncate text-xs font-bold text-white">
                            {MAP_LABELS[mId].name}
                          </div>
                          {MAP_LABELS[mId].themeTag && (
                            <span className="shrink-0 rounded bg-emerald-500/15 px-1 py-0.5 text-[9px] font-semibold text-emerald-300">
                              {MAP_LABELS[mId].themeTag}
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[10px] text-slate-400">
                          {MAP_LABELS[mId].subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 4. Match Settings */}
            <section className="rounded-xl border border-white/15 bg-[#0f1623]/94 p-4">
              <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
                <h3 className="font-display text-sm font-bold text-white">MATCH SETTINGS</h3>
                {!isHost && (
                  <span className="text-[11px] font-medium text-slate-400">Host controls</span>
                )}
              </div>

              <div className="space-y-3">
                {/* Mode Selector */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">Mode</label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {(
                      [
                        { id: 'coop', label: 'Co-op Waves' },
                        { id: 'squad', label: 'TDM (Teams)' },
                        { id: 'hardpoint', label: 'Hardpoint' },
                        { id: 'ffa', label: 'Free-for-All' },
                        { id: 'solo', label: 'LMS (Zone)' },
                        { id: 'duo', label: 'Duo (2v2)' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        disabled={!isHost}
                        onClick={() => handleModeSelect(m.id)}
                        className={`h-9 rounded-lg border px-2 text-xs font-semibold transition-colors disabled:opacity-70 ${
                          room.settings.format === m.id
                            ? m.id === 'coop'
                              ? 'border-cyan-400 bg-cyan-500/18 text-cyan-200'
                              : m.id === 'hardpoint'
                                ? 'border-emerald-400 bg-emerald-500/18 text-emerald-200'
                                : 'border-amber-400 bg-amber-500/18 text-amber-300'
                            : 'border-white/12 bg-[#090d16] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Modifiers & Bots */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-8">
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                      <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                      <span>Custom Modifiers</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          onUpdateSettings({ lowGravity: !room.settings.lowGravity })
                        }
                        className={`h-9 rounded-lg border px-2 text-xs font-semibold transition-colors disabled:opacity-70 ${
                          room.settings.lowGravity
                            ? 'border-cyan-400 bg-cyan-500/18 text-cyan-200'
                            : 'border-white/12 bg-[#090d16] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        Low Gravity: {room.settings.lowGravity ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          onUpdateSettings({ headshotOnly: !room.settings.headshotOnly })
                        }
                        className={`h-9 rounded-lg border px-2 text-xs font-semibold transition-colors disabled:opacity-70 ${
                          room.settings.headshotOnly
                            ? 'border-rose-400 bg-rose-500/18 text-rose-200'
                            : 'border-white/12 bg-[#090d16] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        Headshot Only: {room.settings.headshotOnly ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                      {isCoop ? 'Ally Bots' : 'AI Bots'}
                    </label>
                    <select
                      disabled={!isHost}
                      value={room.settings.botCount}
                      onChange={(e) => onUpdateSettings({ botCount: Number(e.target.value) })}
                      className="h-9 w-full rounded-lg border border-white/15 bg-[#090d16] px-2.5 text-xs font-medium text-white outline-none focus:border-amber-400 disabled:opacity-70"
                    >
                      {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {n === 0 ? '0 Bots' : `${n} Bot${n > 1 ? 's' : ''}`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Your Weapon + Room Chat + Start Match */}
          <div className="flex min-h-0 flex-col gap-4 lg:col-span-5">
            {/* 4. Your Weapon */}
            <section className="rounded-xl border border-white/15 bg-[#0f1623]/94 p-4">
              <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
                <h3 className="font-display text-sm font-bold text-white">YOUR WEAPON</h3>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400">
                    {filteredPrimaries.length}/{PRIMARY_WEAPONS.length} · + Sidearm
                  </span>
                  {onToggleReady && (
                    <button
                      type="button"
                      onClick={() => onToggleReady(!Boolean(room.loadouts?.[youId]?.ready))}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition-colors ${
                        room.loadouts?.[youId]?.ready
                          ? 'bg-emerald-500 text-slate-950'
                          : 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                      }`}
                    >
                      {room.loadouts?.[youId]?.ready ? 'READY ✓' : 'LOCK IN'}
                    </button>
                  )}
                </div>
              </div>
              <div className="mb-2 flex flex-wrap gap-1">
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
              <div className="grid max-h-[210px] grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-4">
                {filteredPrimaries.map((wId) => {
                  const spec = WEAPONS[wId];
                  const active = me?.weaponId === wId;
                  return (
                    <button
                      key={wId}
                      type="button"
                      onClick={() => onSetWeapon(wId)}
                      className={`flex flex-col items-start rounded-lg border px-2 py-1.5 text-left transition-colors ${
                        active
                          ? 'border-amber-400 bg-amber-500/18 text-white'
                          : 'border-white/10 bg-[#090d16] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <ItemIcon
                        id={wId}
                        className="mb-0.5 h-5 w-full max-w-[58px]"
                      />
                      <div className="flex w-full items-center justify-between gap-1 text-[11px] font-bold">
                        <span className="truncate">{spec.shortName}</span>
                        <span className="font-mono-num text-[9px] text-amber-300">
                          {spec.damage * spec.pellets}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Sidearm selector in room */}
              <div className="mt-3 border-t border-white/10 pt-2.5">
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Sidearm (Key 2)
                </p>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                  {SIDEARM_WEAPONS.map((sId) => {
                    const spec = WEAPONS[sId];
                    const active = selectedSidearm === sId;
                    return (
                      <button
                        key={sId}
                        type="button"
                        onClick={() => onSetSidearm(sId)}
                        className={`flex flex-col items-start rounded-lg border px-2 py-1 text-left transition-colors ${
                          active
                            ? 'border-cyan-400 bg-cyan-500/18 text-white'
                            : 'border-white/10 bg-[#090d16] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <span className="truncate text-[10px] font-bold">{spec.shortName}</span>
                        <span className="font-mono-num text-[9px] text-cyan-300">
                          {spec.damage * spec.pellets} DMG
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 5. Room Chat */}
            <section className="flex min-h-[210px] flex-1 flex-col rounded-xl border border-white/15 bg-[#0f1623]/94 p-4">
              <h3 className="mb-2 border-b border-white/10 pb-2 font-display text-sm font-bold text-white">
                ROOM CHAT
              </h3>
              <div className="min-h-[110px] max-h-48 flex-1 space-y-1.5 overflow-y-auto pr-1 text-xs">
                {chatMessages.length === 0 ? (
                  <p className="py-6 text-center text-slate-500">
                    Share code <span className="font-mono-num text-slate-300">{room.code}</span> with friends to team up.
                  </p>
                ) : (
                  chatMessages.map((m) => (
                    <div key={m.id} className="break-words leading-relaxed">
                      <span
                        className={`font-bold ${
                          m.team === 'alpha'
                            ? 'text-blue-400'
                            : m.team === 'bravo'
                              ? 'text-red-400'
                              : 'text-amber-300'
                        }`}
                      >
                        {m.sender}:{' '}
                      </span>
                      <span className="text-slate-200">{m.text}</span>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={handleSend} className="mt-3 flex gap-2">
                <input
                  type="text"
                  maxLength={140}
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Type message..."
                  className="h-9 min-w-0 flex-1 rounded-lg border border-white/15 bg-[#090d16] px-3 text-xs text-white outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/12 text-white hover:bg-amber-500 hover:text-slate-950"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </section>

            {/* 6. Start Match Footer Card */}
            <section className="relative z-20 rounded-xl border border-white/15 bg-[#0f1623]/95 p-4">
              {isHost ? (
                <>
                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={onStart}
                    className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl font-display text-sm font-bold tracking-wide transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                      isCoop
                        ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                        : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    }`}
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>{isCoop ? 'START CO-OP SURVIVAL' : 'START MATCH'}</span>
                  </button>
                  {!canStart && (
                    <div className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-amber-300">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      <span>Need at least 2 players or 1 Bot to start PvP</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex h-11 items-center justify-center rounded-xl border border-white/10 bg-[#090d16] text-xs font-semibold text-amber-300">
                  Waiting for host to start the match...
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
