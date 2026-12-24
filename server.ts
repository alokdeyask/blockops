import 'dotenv/config';
import crypto from 'crypto';
import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import { WebSocketServer, WebSocket } from 'ws';
import {
  ALL_MAPS,
  AnimalSnapshot,
  AnimalType,
  ClientMessage,
  GameMode,
  GrenadeSnapshot,
  HardpointZone,
  KillFeedEntry,
  MAX_HP,
  MAX_SHIELD,
  MapId,
  MatchSummary,
  PLAYER_CROUCH_EYE_HEIGHT,
  PLAYER_CROUCH_HEIGHT,
  PLAYER_EYE_HEIGHT,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  PlayerLoadout,
  RoomFormat,
  RoomSettings,
  RoomState,
  RoomSummary,
  SIDEARM_WEAPONS,
  SUPPLY_WEAPONS,
  SafeZoneState,
  ServerMessage,
  SupplyDropItem,
  SupplyDropType,
  TeamId,
  Vec3,
  WEAPONS,
  WeaponId,
} from './src/shared/types.ts';
import {
  collidesWithMap,
  findRandomOpenDropPoint,
  findSafeSpawnPoint,
  generateVoxelMap,
  rayIntersectAABB,
  raycastVoxelMap,
} from './src/shared/voxelMap.ts';
import {
  CoopHostCallbacks,
  CoopRoomLike,
  CoopRuntime,
  ServerPlayer,
  createInitialCoopRuntime,
  processCoopShot,
  serializeCoopState,
  stepCoopAllyBot,
  stepCoopRoom,
} from './src/server/coopManager.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

interface ServerAnimal extends AnimalSnapshot {
  targetYaw: number;
  nextDecisionAt: number;
}

interface ServerGrenade extends GrenadeSnapshot {
  landedAt: number;
}

interface ServerRoom extends CoopRoomLike {
  matchId: string;
  lastTickAt: number;
  lastBroadcastAt: number;
  alphaScore: number;
  bravoScore: number;
  scoreLimit: number;
  overdriveActive: boolean;
  overdriveTriggered: boolean;
  voteCandidates: MapId[];
  mapVotes: Map<string, MapId>;
  loadouts: Map<string, PlayerLoadout>;
  supplies: SupplyDropItem[];
  supplyCooldown: number;
  animals: ServerAnimal[];
  animalSpawnCooldown: number;
  chickenBurstAt: number;
  grenades: ServerGrenade[];
  hardpoint?: HardpointZone;
  hardpointIndex: number;
  hardpointTick: number;
  safeZone?: SafeZoneState;
  safeZoneDamageTick: number;
  matchSummary?: MatchSummary;
  coop?: CoopRuntime;
}

interface ClientConn {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
  sessionToken: string | null;
  isAlive: boolean;
}

interface PendingReconnect {
  roomCode: string;
  playerId: string;
  disconnectedAt: number;
  timer: ReturnType<typeof setTimeout>;
}

const rooms = new Map<string, ServerRoom>();
const clients = new Map<string, ClientConn>();
const pendingReconnects = new Map<string, PendingReconnect>();
const ipConnections = new Map<string, number>();
const RECONNECT_GRACE_MS = 20_000;
const MAX_ROOMS = 100;
const MAX_WS_PER_IP = 12;
const MAX_WS_PAYLOAD_BYTES = 32 * 1024;

function sanitizeAvatarUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 8192) return undefined;
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return undefined;
  return trimmed;
}

function isSelectableWeapon(w: unknown): w is WeaponId {
  return (
    typeof w === 'string' &&
    Object.prototype.hasOwnProperty.call(WEAPONS, w) &&
    !SUPPLY_WEAPONS.includes(w as WeaponId)
  );
}

function sanitizeText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\x00-\x1F\x7F]/g, '')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g, '')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeSessionToken(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const tok = raw.trim();
  if (tok.length < 12 || tok.length > 64) return null;
  if (!/^[a-zA-Z0-9_-]+$/.test(tok)) return null;
  return tok;
}

function isTokenInUse(token: string, excludeClientId?: string): boolean {
  if (pendingReconnects.has(token)) return true;
  for (const c of clients.values()) {
    if (c.id !== excludeClientId && c.sessionToken === token) return true;
  }
  return false;
}

function makeId(prefix = ''): string {
  return `${prefix}${crypto.randomBytes(6).toString('hex')}`;
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[crypto.randomInt(0, chars.length)];
    }
  } while (rooms.has(code));
  return code;
}

function pickVoteCandidates(current?: MapId): MapId[] {
  const pool = [...ALL_MAPS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picks = pool.slice(0, 3);
  if (current && !picks.includes(current)) {
    picks[0] = current;
  }
  return picks;
}

function sendTo(ws: WebSocket, msg: ServerMessage): void {
  try {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  } catch (err) {
    console.warn('[ws] sendTo failed:', (err as Error)?.message ?? err);
  }
}

function serializeRoom(room: ServerRoom): RoomState {
  const votesObj: Record<string, MapId> = {};
  for (const [pid, mid] of room.mapVotes.entries()) {
    votesObj[pid] = mid;
  }
  const loadoutsObj: Record<string, PlayerLoadout> = {};
  for (const [pid, lo] of room.loadouts.entries()) {
    loadoutsObj[pid] = { ...lo };
  }
  return {
    code: room.code,
    matchId: room.matchId,
    name: room.name,
    hostId: room.hostId,
    status: room.status,
    countdownSec: Math.ceil(room.countdownSec),
    roundTimeLeft: Math.max(0, Math.ceil(room.roundTimeLeft)),
    roundNumber: room.roundNumber,
    settings: { ...room.settings },
    players: Array.from(room.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      isBot: p.isBot,
      team: p.team,
      hp: p.hp,
      maxHp: p.maxHp,
      shield: p.shield,
      maxShield: p.maxShield,
      alive: p.alive,
      downed: p.downed,
      downedTimeLeft: Math.max(0, Math.ceil(p.downedTimeLeft)),
      reviveProgress: p.reviveProgress,
      revivingTargetId: p.revivingTargetId,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      pitch: p.pitch,
      crouching: p.crouching,
      sprinting: p.sprinting,
      weaponId: p.weaponId,
      secondaryGun: p.secondaryGun ?? 'pistol',
      grenades: p.grenades ?? 2,
      kills: p.kills,
      deaths: p.deaths,
      headshots: p.headshots,
      wins: p.wins,
      damageDealt: p.damageDealt,
      captures: p.captures,
      skinVariant: p.skinVariant,
      avatarUrl: p.avatarUrl,
      respawnIn: p.respawnTimer && p.respawnTimer > 0 ? Math.ceil(p.respawnTimer) : 0,
      connected: p.isBot ? true : p.connected !== false,
      spawnProtected: Boolean(p.spawnProtectedUntil && p.spawnProtectedUntil > Date.now()),
    })),
    alphaScore: room.alphaScore,
    bravoScore: room.bravoScore,
    scoreLimit: room.scoreLimit,
    overdriveActive: room.overdriveActive,
    voteCandidates: [...room.voteCandidates],
    mapVotes: votesObj,
    supplies: room.supplies.map((s) => ({ ...s })),
    animals: room.animals.map((a) => ({
      id: a.id,
      type: a.type,
      x: a.x,
      y: a.y,
      z: a.z,
      yaw: a.yaw,
      hp: a.hp,
      maxHp: a.maxHp,
    })),
    grenades: room.grenades.map((g) => ({
      id: g.id,
      ownerId: g.ownerId,
      ownerTeam: g.ownerTeam,
      x: g.x,
      y: g.y,
      z: g.z,
      vx: g.vx,
      vy: g.vy,
      vz: g.vz,
      landed: g.landed,
      fuseRemainingMs: g.landed ? Math.max(0, 2000 - (Date.now() - g.landedAt)) : 2000,
    })),
    loadouts: loadoutsObj,
    hardpoint: room.hardpoint ? { ...room.hardpoint } : undefined,
    safeZone: room.safeZone ? { ...room.safeZone } : undefined,
    winnerText: room.winnerText,
    winnerId: room.winnerId,
    winnerTeam: room.winnerTeam,
    matchSummary: room.matchSummary ? { ...room.matchSummary } : undefined,
    coop: serializeCoopState(room.coop),
  };
}

function broadcastRoom(room: CoopRoomLike, msg: ServerMessage): void {
  let payload: string;
  try {
    payload = JSON.stringify(msg);
  } catch (err) {
    console.warn('[ws] broadcast stringify failed:', (err as Error)?.message ?? err);
    return;
  }
  for (const player of room.players.values()) {
    if (player.isBot) continue;
    const client = clients.get(player.id);
    if (client && client.ws.readyState === WebSocket.OPEN) {
      if (client.ws.bufferedAmount > 512_000) {
        if (msg.type === 'room:state') continue;
      }
      try {
        client.ws.send(payload);
      } catch (err) {
        console.warn('[MP] broadcast send failed:', (err as Error)?.message ?? err);
      }
    }
  }
}

const coopCallbacks: CoopHostCallbacks = {
  makeId,
  broadcastRoom,
  sendToPlayer: (playerId, msg) => {
    const c = clients.get(playerId);
    if (c) sendTo(c.ws, msg);
  },
};

function getRoomSummaries(): RoomSummary[] {
  const list: RoomSummary[] = [];
  for (const room of rooms.values()) {
    if (room.settings.isPrivate) continue;
    const humanPlayers = Array.from(room.players.values()).filter((p) => !p.isBot);
    if (humanPlayers.length === 0) continue;
    const host = room.players.get(room.hostId);
    list.push({
      code: room.code,
      name: room.name,
      hostName: host?.name ?? 'Host',
      mode: room.settings.mode,
      format: room.settings.format,
      mapId: room.settings.mapId,
      playerCount: humanPlayers.length,
      maxPlayers: room.settings.maxPlayers,
      status: room.status,
    });
  }
  return list;
}

function normalizeMapId(raw: unknown): MapId {
  if (typeof raw === 'string' && ALL_MAPS.includes(raw as MapId)) {
    return raw as MapId;
  }
  return 'magma';
}

function normalizeFormat(raw: unknown, fallbackMode?: string): RoomFormat {
  if (
    raw === 'coop' ||
    raw === 'solo' ||
    raw === 'ffa' ||
    raw === 'duo' ||
    raw === 'squad' ||
    raw === 'hardpoint'
  ) {
    return raw;
  }
  if (fallbackMode === 'coop') return 'coop';
  if (fallbackMode === 'hardpoint') return 'hardpoint';
  if (fallbackMode === 'ffa') return 'ffa';
  if (fallbackMode === 'tdm') return 'squad';
  return 'solo';
}

function modeFromFormat(format: RoomFormat): GameMode {
  if (format === 'coop') return 'coop';
  if (format === 'hardpoint') return 'hardpoint';
  if (format === 'ffa') return 'ffa';
  if (format === 'solo') return 'lms';
  return 'tdm';
}

function isTeamMode(mode: GameMode): boolean {
  return mode === 'tdm' || mode === 'hardpoint';
}

function autoBalanceTeams(room: ServerRoom): void {
  if (room.settings.mode === 'coop') {
    for (const p of room.players.values()) p.team = 'alpha';
    return;
  }
  if (!isTeamMode(room.settings.mode)) {
    for (const p of room.players.values()) p.team = 'none';
    return;
  }
  const all = Array.from(room.players.values());
  const humans = all.filter((p) => !p.isBot);
  const bots = all.filter((p) => p.isBot);
  let idx = 0;
  for (const p of humans) {
    p.team = idx % 2 === 0 ? 'alpha' : 'bravo';
    idx++;
  }
  for (const b of bots) {
    b.team = idx % 2 === 0 ? 'alpha' : 'bravo';
    idx++;
  }
}

function assignTeamForPlayer(room: ServerRoom): TeamId {
  if (room.settings.mode === 'coop') return 'alpha';
  if (!isTeamMode(room.settings.mode)) return 'none';
  let alphaCount = 0;
  let bravoCount = 0;
  for (const p of room.players.values()) {
    if (p.team === 'alpha') alphaCount++;
    else if (p.team === 'bravo') bravoCount++;
  }
  return alphaCount <= bravoCount ? 'alpha' : 'bravo';
}

function makeEmptyPlayer(
  id: string,
  name: string,
  isBot: boolean,
  team: TeamId,
  weaponId: WeaponId,
  skinVariant: number,
  alive = true
): ServerPlayer {
  return {
    id,
    name,
    isBot,
    team,
    hp: alive ? MAX_HP : 0,
    maxHp: MAX_HP,
    shield: 0,
    maxShield: MAX_SHIELD,
    alive,
    downed: false,
    downedTimeLeft: 0,
    reviveProgress: 0,
    revivingTargetId: null,
    x: 0.5,
    y: 0.02,
    z: 0.5,
    yaw: 0,
    pitch: 0,
    crouching: false,
    sprinting: false,
    weaponId,
    kills: 0,
    deaths: 0,
    headshots: 0,
    wins: 0,
    damageDealt: 0,
    captures: 0,
    skinVariant,
    connected: true,
    spawnProtectedUntil: 0,
    lastShotAt: 0,
    respawnTimer: 0,
    botTargetYaw: Math.random() * Math.PI * 2,
    botStrafeDir: Math.random() > 0.5 ? 1 : -1,
    botNextDecisionAt: 0,
    botBurstRemaining: 0,
  };
}

function syncBotsInRoom(room: ServerRoom): void {
  const existingBots = Array.from(room.players.values()).filter((p) => p.isBot);
  const desired = Math.max(0, Math.min(6, room.settings.botCount));

  while (existingBots.length > desired) {
    const bot = existingBots.pop()!;
    room.players.delete(bot.id);
  }

  const botNames = ['[BOT] Ghost', '[BOT] Soap', '[BOT] Price', '[BOT] Viper', '[BOT] Titan', '[BOT] Apex'];
  const botWeapons: WeaponId[] = ['m4a1', 'ak47', 'mp5', 'm4a1', 'shotgun', 'awp'];
  let idx = existingBots.length;
  while (idx < desired) {
    const id = makeId('bot_');
    const team = assignTeamForPlayer(room);
    const bot = makeEmptyPlayer(
      id,
      botNames[idx % botNames.length],
      true,
      team,
      botWeapons[idx % botWeapons.length],
      idx % 4,
      true
    );
    room.players.set(id, bot);
    idx++;
  }
}

function spawnSinglePlayer(room: ServerRoom, player: ServerPlayer, indexHint = 0): void {
  const mapData = generateVoxelMap(room.settings.mapId);
  player.hp = MAX_HP;
  player.maxHp = MAX_HP;
  player.shield = room.settings.mode === 'coop' ? 35 : 0;
  player.maxShield = MAX_SHIELD;
  player.alive = true;
  player.downed = false;
  player.downedTimeLeft = 0;
  player.reviveProgress = 0;
  player.revivingTargetId = null;
  player.reviving = false;
  player.respawnTimer = 0;
  player.lastShotAt = 0;
  player.lastMoveAt = Date.now();
  player.ammoInMag = (WEAPONS[player.weaponId] || WEAPONS.m4a1).magSize;
  player.reloadingUntil = 0;
  player.spawnProtectedUntil = Date.now() + 1500;
  player.crouching = false;
  player.sprinting = false;
  player.pitch = 0;

  let preferred: Vec3;
  if (room.settings.mode === 'coop') {
    player.team = 'alpha';
    preferred = mapData.spawns.alpha[indexHint % mapData.spawns.alpha.length];
  } else if (isTeamMode(room.settings.mode)) {
    if (player.team !== 'alpha' && player.team !== 'bravo') {
      player.team = assignTeamForPlayer(room);
    }
    preferred =
      player.team === 'alpha'
        ? mapData.spawns.alpha[indexHint % mapData.spawns.alpha.length]
        : mapData.spawns.bravo[indexHint % mapData.spawns.bravo.length];
  } else {
    player.team = 'none';
    preferred = mapData.spawns.ffa[indexHint % mapData.spawns.ffa.length];
  }

  const safe = findSafeSpawnPoint(mapData.grid, preferred, 8);
  player.x = safe.x;
  player.y = safe.y;
  player.z = safe.z;
  player.yaw = Math.atan2(-safe.x, -safe.z);
}

function spawnAllPlayers(room: ServerRoom): void {
  let alphaIdx = 0;
  let bravoIdx = 0;
  let ffaIdx = 0;

  for (const player of room.players.values()) {
    if (player.weaponId === 'plasma') {
      player.weaponId = 'm4a1';
    }
    if (room.settings.mode === 'coop') {
      spawnSinglePlayer(room, player, alphaIdx++);
    } else if (isTeamMode(room.settings.mode)) {
      if (player.team !== 'alpha' && player.team !== 'bravo') {
        player.team = assignTeamForPlayer(room);
      }
      spawnSinglePlayer(room, player, player.team === 'alpha' ? alphaIdx++ : bravoIdx++);
    } else {
      spawnSinglePlayer(room, player, ffaIdx++);
    }
  }
}

function resolveVotedMap(room: ServerRoom): MapId {
  if (room.mapVotes.size === 0) return room.settings.mapId;
  const counts = new Map<MapId, number>();
  for (const vote of room.mapVotes.values()) {
    if (room.voteCandidates.includes(vote)) {
      counts.set(vote, (counts.get(vote) ?? 0) + 1);
    }
  }
  if (counts.size === 0) return room.settings.mapId;
  let bestMap = room.settings.mapId;
  let bestCount = -1;
  const hostVote = room.mapVotes.get(room.hostId);
  for (const [m, c] of counts.entries()) {
    if (c > bestCount || (c === bestCount && m === hostVote)) {
      bestMap = m;
      bestCount = c;
    }
  }
  return bestMap;
}

function spawnMultiplayerSupplyDrop(room: ServerRoom, forcedType?: SupplyDropType): void {
  const mapData = generateVoxelMap(room.settings.mapId);
  const maxDrops = mapData.isLarge ? 6 : 4;
  if (room.supplies.length >= maxDrops) return;
  const anchors = mapData.dropAnchors;
  const pos =
    anchors && anchors.length > 0 && Math.random() < 0.65
      ? anchors[Math.floor(Math.random() * anchors.length)]
      : findRandomOpenDropPoint(mapData.grid, 3, mapData.isLarge ? 35 : 19);
  const roll = Math.random();
  const type: SupplyDropType =
    forcedType ?? (roll < 0.3 ? 'health' : roll < 0.56 ? 'shield' : roll < 0.78 ? 'ammo' : 'weapon');
  const weaponId =
    type === 'weapon'
      ? SUPPLY_WEAPONS[Math.floor(Math.random() * SUPPLY_WEAPONS.length)]
      : undefined;
  const now = Date.now();
  room.supplies.push({
    id: makeId('drop_'),
    type,
    weaponId,
    x: pos.x,
    y: pos.y,
    z: pos.z,
    spawnedAt: now,
    expiresAt: now + 45_000,
  });
}

function buildMatchSummary(room: ServerRoom): MatchSummary {
  const players = Array.from(room.players.values());
  players.sort(
    (a, b) =>
      b.kills - a.kills ||
      b.captures - a.captures ||
      b.damageDealt - a.damageDealt ||
      a.deaths - b.deaths
  );
  const mvp = players[0];
  return {
    mvpId: mvp?.id ?? '',
    mvpName: mvp?.name ?? 'Unknown',
    mvpKills: mvp?.kills ?? 0,
    mvpHeadshots: mvp?.headshots ?? 0,
    mvpDamage: mvp?.damageDealt ?? 0,
    overdriveActive: room.overdriveActive,
    mode: room.settings.mode,
    alphaScore: room.alphaScore,
    bravoScore: room.bravoScore,
  };
}

function finalizeRound(room: ServerRoom, text: string, winnerId: string | null, winnerTeam: TeamId | null): void {
  room.status = 'round_end';
  room.roundEndAt = Date.now();
  room.winnerId = winnerId;
  room.winnerTeam = winnerTeam;
  room.winnerText = text;
  room.matchSummary = buildMatchSummary(room);
  broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
}

function startRound(room: ServerRoom): void {
  syncBotsInRoom(room);
  if (room.status === 'lobby') {
    room.settings.mapId = resolveVotedMap(room);
  }
  room.roundNumber += 1;
  room.matchId = makeId('m_');
  room.status = 'countdown';
  room.countdownSec = 3;
  room.winnerText = null;
  room.winnerId = null;
  room.winnerTeam = null;
  room.matchSummary = undefined;
  room.alphaScore = 0;
  room.bravoScore = 0;
  room.overdriveActive = false;
  room.overdriveTriggered = false;
  room.supplies = [];
  room.supplyCooldown = 7;
  room.animals = [];
  room.animalSpawnCooldown = 4;
  room.chickenBurstAt = 0;
  room.grenades = [];

  for (const p of room.players.values()) {
    const lo = room.loadouts.get(p.id);
    if (lo && !p.isBot) {
      p.weaponId = isSelectableWeapon(lo.primaryGun) ? lo.primaryGun : 'm4a1';
      p.secondaryGun = SIDEARM_WEAPONS.includes(lo.secondaryGun) ? lo.secondaryGun : 'pistol';
      p.grenades = lo.grenadeCount ?? 2;
    } else {
      p.secondaryGun = 'pistol';
      p.grenades = 2;
    }
    p.ammoInMag = (WEAPONS[p.weaponId] || WEAPONS.m4a1).magSize;
    p.reloadingUntil = 0;
    p.kills = 0;
    p.deaths = 0;
    p.headshots = 0;
    p.damageDealt = 0;
    p.captures = 0;
    p.lastShotAt = 0;
    p.respawnTimer = 0;
  }

  const mapData = generateVoxelMap(room.settings.mapId);
  if (room.settings.mode === 'coop') {
    room.coop = createInitialCoopRuntime();
    room.roundTimeLeft = room.coop.waveDuration;
    room.scoreLimit = 0;
    room.hardpoint = undefined;
    room.safeZone = undefined;
    for (const p of room.players.values()) p.wins = 0;
  } else if (room.settings.mode === 'hardpoint') {
    room.coop = undefined;
    room.roundTimeLeft = room.settings.roundTimeSec;
    room.scoreLimit = 100;
    room.hardpointIndex = 0;
    room.hardpointTick = 0;
    const hp = mapData.hardpoints[0] ?? { x: 0.5, z: 0.5, radius: 4.5 };
    room.hardpoint = {
      x: hp.x,
      z: hp.z,
      radius: hp.radius,
      owner: 'none',
      contested: false,
      timeLeft: 45,
    };
    room.safeZone = undefined;
  } else if (room.settings.mode === 'lms') {
    room.coop = undefined;
    room.roundTimeLeft = room.settings.roundTimeSec;
    room.scoreLimit = 0;
    room.hardpoint = undefined;
    const lmsMapData = generateVoxelMap(room.settings.mapId);
    room.safeZone = {
      centerX: 0,
      centerZ: 0,
      radius: lmsMapData.isLarge ? 42 : 26,
      targetRadius: lmsMapData.isLarge ? 8 : 6,
      damagePerSec: 12,
    };
    room.safeZoneDamageTick = 0;
  } else {
    // TDM or FFA
    room.coop = undefined;
    room.roundTimeLeft = room.settings.roundTimeSec;
    room.scoreLimit = 15;
    room.hardpoint = undefined;
    room.safeZone = undefined;
  }

  spawnAllPlayers(room);
  broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
}

function checkWinCondition(room: ServerRoom): void {
  if (room.status !== 'playing') return;
  if (room.settings.mode === 'coop') return;

  const players = Array.from(room.players.values());
  const alive = players.filter((p) => p.alive);

  if (room.settings.mode === 'lms') {
    if (players.length >= 2 && alive.length <= 1) {
      if (alive.length === 1) {
        alive[0].wins += 1;
        finalizeRound(room, `${alive[0].name} is the Last Man Standing!`, alive[0].id, null);
      } else {
        finalizeRound(room, 'Draw — Mutual Elimination!', null, null);
      }
    }
    return;
  }

  if (room.settings.mode === 'tdm' || room.settings.mode === 'hardpoint') {
    if (room.alphaScore >= room.scoreLimit) {
      for (const p of players) if (p.team === 'alpha') p.wins += 1;
      finalizeRound(room, 'Alpha Squad Wins!', null, 'alpha');
    } else if (room.bravoScore >= room.scoreLimit) {
      for (const p of players) if (p.team === 'bravo') p.wins += 1;
      finalizeRound(room, 'Bravo Squad Wins!', null, 'bravo');
    }
    return;
  }

  if (room.settings.mode === 'ffa') {
    const top = players.find((p) => p.kills >= room.scoreLimit);
    if (top) {
      top.wins += 1;
      finalizeRound(room, `${top.name} Wins Free-for-All!`, top.id, null);
    }
  }
}

function processShot(
  room: ServerRoom,
  shooter: ServerPlayer,
  origin: Vec3,
  directions: Vec3[],
  _weaponId: WeaponId,
  roundId?: number,
  matchId?: string
): void {
  if (typeof matchId === 'string' && matchId !== room.matchId) {
    console.warn(`[MP] dropped stale shot matchId=${matchId} expected=${room.matchId}`);
    return;
  }
  if (typeof roundId === 'number' && roundId !== room.roundNumber) {
    return;
  }
  if (!origin || !Array.isArray(directions) || directions.length === 0) return;
  if (!Number.isFinite(origin.x) || !Number.isFinite(origin.y) || !Number.isFinite(origin.z)) return;
  if (room.settings.mode === 'coop') {
    processCoopShot(room, shooter, origin, directions, shooter.weaponId, coopCallbacks);
    return;
  }
  if (room.status !== 'playing' || !shooter.alive || shooter.downed) return;

  // Authoritative weapon: always use server-tracked shooter.weaponId
  const weaponId: WeaponId = WEAPONS[shooter.weaponId] ? shooter.weaponId : 'm4a1';
  const weapon = WEAPONS[weaponId];
  const now = Date.now();
  if (shooter.lastShotAt > now) shooter.lastShotAt = 0;
  if (shooter.reloadingUntil && now < shooter.reloadingUntil) return;
  if (now - shooter.lastShotAt < weapon.fireRateMs * 0.7) return;

  if (!shooter.isBot) {
    if (shooter.lastShotAt > 0 && now - shooter.lastShotAt >= weapon.reloadMs * 0.85) {
      shooter.ammoInMag = weapon.magSize;
    }
    const currentAmmo = shooter.ammoInMag ?? weapon.magSize;
    if (currentAmmo <= 0) {
      shooter.reloadingUntil = now + weapon.reloadMs * 0.75;
      shooter.ammoInMag = weapon.magSize;
      return;
    }
    shooter.ammoInMag = currentAmmo - 1;
    if (shooter.ammoInMag <= 0) {
      shooter.reloadingUntil = now + weapon.reloadMs * 0.75;
      shooter.ammoInMag = weapon.magSize;
    }
  }
  shooter.lastShotAt = now;
  // Opening fire immediately drops spawn protection
  shooter.spawnProtectedUntil = 0;

  const eyeH = shooter.crouching ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT;
  const expectedEye: Vec3 = { x: shooter.x, y: shooter.y + eyeH, z: shooter.z };
  const dxO = origin.x - expectedEye.x;
  const dyO = origin.y - expectedEye.y;
  const dzO = origin.z - expectedEye.z;
  const safeOrigin = dxO * dxO + dyO * dyO + dzO * dzO > 0.45 ? expectedEye : origin;

  const mapData = generateVoxelMap(room.settings.mapId);
  const maxDirs = Math.min(weapon.pellets, 16);
  const dirs = directions
    .slice(0, maxDirs)
    .filter((d) => d && Number.isFinite(d.x) && Number.isFinite(d.y) && Number.isFinite(d.z));
  if (dirs.length === 0) return;

  const victimHits = new Map<string, { damage: number; headshot: boolean; hitPoint: Vec3 }>();
  const fx = -Math.sin(shooter.yaw) * Math.cos(shooter.pitch);
  const fy = Math.sin(shooter.pitch);
  const fz = -Math.cos(shooter.yaw) * Math.cos(shooter.pitch);

  for (const rawDir of dirs) {
    const len = Math.hypot(rawDir.x, rawDir.y, rawDir.z);
    if (!Number.isFinite(len) || len < 1e-4) continue;
    const dir: Vec3 = { x: rawDir.x / len, y: rawDir.y / len, z: rawDir.z / len };
    if (!shooter.isBot && dir.x * fx + dir.y * fy + dir.z * fz < 0.5) continue;

    const wallHit = raycastVoxelMap(mapData.grid, safeOrigin, dir, weapon.range);
    let maxDist = wallHit ? wallHit.distance : weapon.range;
    let hitPoint: Vec3 = wallHit
      ? wallHit.point
      : {
          x: safeOrigin.x + dir.x * weapon.range,
          y: safeOrigin.y + dir.y * weapon.range,
          z: safeOrigin.z + dir.z * weapon.range,
        };

    let bestTarget: ServerPlayer | null = null;
    let bestHeadshot = false;

    for (const target of room.players.values()) {
      if (target.id === shooter.id || !target.alive) continue;
      if (target.spawnProtectedUntil && target.spawnProtectedUntil > now) continue;
      if (
        isTeamMode(room.settings.mode) &&
        !room.settings.friendlyFire &&
        target.team === shooter.team
      ) {
        continue;
      }

      const totalH = target.crouching ? PLAYER_CROUCH_HEIGHT : PLAYER_HEIGHT;
      const headBottom = target.y + totalH - 0.48;
      const headTop = target.y + totalH + 0.04;
      const headRadius = 0.28;
      const bodyRadius = PLAYER_RADIUS + 0.06;

      const headT = rayIntersectAABB(
        safeOrigin,
        dir,
        target.x - headRadius,
        headBottom,
        target.z - headRadius,
        target.x + headRadius,
        headTop,
        target.z + headRadius
      );

      if (headT !== null && headT < maxDist) {
        maxDist = headT;
        bestTarget = target;
        bestHeadshot = true;
        hitPoint = {
          x: safeOrigin.x + dir.x * headT,
          y: safeOrigin.y + dir.y * headT,
          z: safeOrigin.z + dir.z * headT,
        };
        continue;
      }

      const bodyT = rayIntersectAABB(
        safeOrigin,
        dir,
        target.x - bodyRadius,
        target.y,
        target.z - bodyRadius,
        target.x + bodyRadius,
        headBottom,
        target.z + bodyRadius
      );

      if (bodyT !== null && bodyT < maxDist) {
        maxDist = bodyT;
        bestTarget = target;
        bestHeadshot = false;
        hitPoint = {
          x: safeOrigin.x + dir.x * bodyT,
          y: safeOrigin.y + dir.y * bodyT,
          z: safeOrigin.z + dir.z * bodyT,
        };
      }
    }

    // Headshot Only modifier enforcement
    if (bestTarget && (!room.settings.headshotOnly || bestHeadshot)) {
      const falloffStart = weapon.range * 0.45;
      const falloff =
        maxDist > falloffStart
          ? Math.max(0.55, 1 - ((maxDist - falloffStart) / (weapon.range - falloffStart)) * 0.45)
          : 1;
      const dmg = Math.round(weapon.damage * (bestHeadshot ? weapon.headshotMult : 1) * falloff);
      const prev = victimHits.get(bestTarget.id);
      if (prev) {
        prev.damage += dmg;
        prev.headshot = prev.headshot || bestHeadshot;
      } else {
        victimHits.set(bestTarget.id, { damage: dmg, headshot: bestHeadshot, hitPoint });
      }
    }

    if (bestTarget && !bestTarget.isBot) {
      // no-op placeholder
    }
    // Also check if shot hit a roaming animal
    if (!bestTarget) {
      let bestAnimal: ServerAnimal | null = null;
      let bestAnimalDist = maxDist;
      for (const animal of room.animals) {
        const r = animal.type === 'chicken' ? 0.35 : 0.55;
        const h = animal.type === 'chicken' ? 0.72 : 1.05;
        const t = rayIntersectAABB(
          safeOrigin,
          dir,
          animal.x - r,
          animal.y,
          animal.z - r,
          animal.x + r,
          animal.y + h,
          animal.z + r
        );
        if (t !== null && t < bestAnimalDist) {
          bestAnimalDist = t;
          bestAnimal = animal;
        }
      }
      if (bestAnimal) {
        bestAnimal.hp -= weapon.damage;
        if (bestAnimal.hp <= 0) {
          killAnimal(room, bestAnimal);
        }
      }
    }

    broadcastRoom(room, {
      type: 'combat:shot',
      shot: {
        eventId: makeId('shot_'),
        shooterId: shooter.id,
        weaponId,
        origin: safeOrigin,
        hitPoint,
        hitPlayerId: bestTarget ? bestTarget.id : null,
        headshot: bestHeadshot,
        damage: bestTarget ? victimHits.get(bestTarget.id)?.damage ?? 0 : 0,
        isPlasma: weaponId === 'plasma',
      },
    });
  }

  for (const [targetId, hit] of victimHits.entries()) {
    const target = room.players.get(targetId);
    if (!target || !target.alive) continue;

    // Shield absorbs first
    let remaining = hit.damage;
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, remaining);
      target.shield -= absorbed;
      remaining -= absorbed;
    }
    target.hp = Math.max(0, target.hp - remaining);
    shooter.damageDealt += hit.damage;
    const killed = target.hp <= 0;

    if (!shooter.isBot) {
      const shooterClient = clients.get(shooter.id);
      if (shooterClient) {
        sendTo(shooterClient.ws, {
          type: 'combat:hit',
          eventId: makeId('hit_'),
          targetId: target.id,
          damage: hit.damage,
          headshot: hit.headshot,
          killed,
          remainingHp: target.hp,
          roundId: room.roundNumber,
          matchId: room.matchId,
        });
      }
    }

    if (!target.isBot) {
      const targetClient = clients.get(target.id);
      if (targetClient) {
        sendTo(targetClient.ws, {
          type: 'combat:damaged',
          eventId: makeId('dmg_'),
          attackerId: shooter.id,
          attackerX: shooter.x,
          attackerZ: shooter.z,
          damage: hit.damage,
          remainingHp: target.hp,
          headshot: hit.headshot,
          roundId: room.roundNumber,
          matchId: room.matchId,
        });
      }
    }

    if (killed) {
      target.alive = false;
      target.deaths += 1;
      shooter.kills += 1;
      if (hit.headshot) shooter.headshots += 1;

      if (room.settings.mode === 'tdm') {
        if (shooter.team === 'alpha') room.alphaScore += 1;
        else if (shooter.team === 'bravo') room.bravoScore += 1;
      }

      if (room.settings.mode !== 'lms') {
        target.respawnTimer = 3.0;
      }

      spawnDeathChickenBurst(room, target.x, target.y, target.z);

      const entry: KillFeedEntry = {
        id: makeId('kill_'),
        killerId: shooter.id,
        killerName: shooter.name,
        killerTeam: shooter.team,
        victimId: target.id,
        victimName: target.name,
        victimTeam: target.team,
        weaponId,
        headshot: hit.headshot,
        timestamp: Date.now(),
      };
      broadcastRoom(room, { type: 'combat:kill', entry });
    }
  }

  checkWinCondition(room);
}

function stepSupplies(room: ServerRoom, dt: number): void {
  const now = Date.now();
  room.supplyCooldown -= dt;
  if (room.supplyCooldown <= 0) {
    room.supplyCooldown = room.overdriveActive ? 12 : 20;
    spawnMultiplayerSupplyDrop(room);
  }

  for (let i = room.supplies.length - 1; i >= 0; i--) {
    const drop = room.supplies[i];
    if (now >= drop.expiresAt) {
      room.supplies.splice(i, 1);
      continue;
    }

    let claimedBy: ServerPlayer | null = null;
    for (const p of room.players.values()) {
      if (!p.alive || p.downed) continue;
      if (Math.hypot(p.x - drop.x, p.z - drop.z) <= 1.75 && Math.abs(p.y - drop.y) <= 2.2) {
        claimedBy = p;
        break;
      }
    }
    if (!claimedBy) continue;

    // Atomic removal so nobody else can double-claim
    room.supplies.splice(i, 1);

    let label = '';
    if (drop.type === 'health') {
      claimedBy.hp = Math.min(MAX_HP, claimedBy.hp + 90);
      label = '+90 HP MEDKIT';
    } else if (drop.type === 'shield') {
      claimedBy.shield = Math.min(MAX_SHIELD, claimedBy.shield + 65);
      label = '+65 SHIELD CELL';
    } else if (drop.type === 'ammo') {
      label = 'AMMO REFILLED';
    } else if (drop.type === 'weapon' && drop.weaponId) {
      claimedBy.weaponId = drop.weaponId;
      label = WEAPONS[drop.weaponId].name.toUpperCase();
    } else if (drop.type === 'grenade') {
      claimedBy.grenades = Math.min(4, (claimedBy.grenades ?? 2) + 1);
      label = '+1 FRAG GRENADE';
    }

    broadcastRoom(room, {
      type: 'supply:claimed',
      claim: {
        dropId: drop.id,
        type: drop.type,
        weaponId: drop.weaponId,
        playerId: claimedBy.id,
        playerName: claimedBy.name,
        label,
      },
    });
  }
}

const MAX_ANIMALS = 12;
const ANIMAL_TYPES: AnimalType[] = ['pig', 'cow', 'sheep', 'chicken'];

function getAnimalCap(room: ServerRoom): number {
  if (room.safeZone) {
    const mapData = generateVoxelMap(room.settings.mapId);
    const initialR = mapData.isLarge ? 42 : 26;
    const ratio = Math.max(0.3, Math.min(1, room.safeZone.radius / initialR));
    return Math.max(4, Math.round(MAX_ANIMALS * ratio));
  }
  return MAX_ANIMALS;
}

function spawnRandomAnimal(room: ServerRoom, typeOverride?: AnimalType, near?: Vec3): void {
  const cap = getAnimalCap(room);
  if (room.animals.length >= cap) return;

  const mapData = generateVoxelMap(room.settings.mapId);
  let pos: Vec3;
  if (near) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 1.4 + Math.random() * 1.1;
    pos = findSafeSpawnPoint(mapData.grid, {
      x: near.x + Math.cos(angle) * dist,
      y: near.y + 0.2,
      z: near.z + Math.sin(angle) * dist,
    }, 3);
  } else {
    pos = findRandomOpenDropPoint(mapData.grid, 3, mapData.isLarge ? 35 : 19);
    for (const p of room.players.values()) {
      if (p.alive && Math.hypot(p.x - pos.x, p.z - pos.z) < 6) {
        return; // maintain minimum spacing from active players
      }
    }
  }

  const type = typeOverride ?? ANIMAL_TYPES[Math.floor(Math.random() * ANIMAL_TYPES.length)];
  const maxHp = type === 'chicken' ? 35 : type === 'sheep' ? 60 : 80;
  room.animals.push({
    id: makeId('ani_'),
    type,
    x: pos.x,
    y: pos.y,
    z: pos.z,
    yaw: Math.random() * Math.PI * 2,
    hp: maxHp,
    maxHp,
    targetYaw: Math.random() * Math.PI * 2,
    nextDecisionAt: Date.now() + 1500,
  });
}

function killAnimal(room: ServerRoom, animal: ServerAnimal): void {
  const idx = room.animals.findIndex((a) => a.id === animal.id);
  if (idx === -1) return;
  room.animals.splice(idx, 1);

  const roll = Math.random();
  let dropType: SupplyDropType = 'health';
  let weaponId: WeaponId | undefined;
  if (roll < 0.35) dropType = 'health';
  else if (roll < 0.6) dropType = 'shield';
  else if (roll < 0.8) dropType = 'ammo';
  else if (roll < 0.9) dropType = 'grenade';
  else {
    dropType = 'weapon';
    weaponId = SUPPLY_WEAPONS[Math.floor(Math.random() * SUPPLY_WEAPONS.length)];
  }

  room.supplies.push({
    id: makeId('sup_'),
    type: dropType,
    weaponId,
    x: animal.x,
    y: animal.y,
    z: animal.z,
    spawnedAt: Date.now(),
    expiresAt: Date.now() + 35_000,
  });
}

function spawnDeathChickenBurst(room: ServerRoom, x: number, y: number, z: number): void {
  const now = Date.now();
  if (now - room.chickenBurstAt < 3000) return;
  room.chickenBurstAt = now;
  const cap = getAnimalCap(room);
  const count = Math.min(3, Math.max(0, cap - room.animals.length));
  for (let i = 0; i < count; i++) {
    spawnRandomAnimal(room, 'chicken', { x, y, z });
  }
}

function stepAnimals(room: ServerRoom, dt: number): void {
  const now = Date.now();
  room.animalSpawnCooldown -= dt;
  if (room.animalSpawnCooldown <= 0) {
    room.animalSpawnCooldown = 7;
    spawnRandomAnimal(room);
  }

  const mapData = generateVoxelMap(room.settings.mapId);
  for (const a of room.animals) {
    if (now > a.nextDecisionAt) {
      a.nextDecisionAt = now + 1500 + Math.random() * 2000;
      a.targetYaw = a.yaw + (Math.random() - 0.5) * 2.2;
    }
    let diff = a.targetYaw - a.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    a.yaw += diff * Math.min(1, dt * 4);

    const speed = a.type === 'chicken' ? 2.4 : 1.7;
    const nx = a.x - Math.sin(a.yaw) * speed * dt;
    const nz = a.z - Math.cos(a.yaw) * speed * dt;
    const r = a.type === 'chicken' ? 0.25 : 0.4;
    if (!collidesWithMap(mapData.grid, nx, a.y, nz, r, 0.8)) {
      a.x = nx;
      a.z = nz;
    } else {
      a.targetYaw += Math.PI * 0.75;
    }
    if (a.y > 0.02 && !collidesWithMap(mapData.grid, a.x, a.y - 0.12, a.z, r, 0.8)) {
      a.y = Math.max(0.02, a.y - 9.8 * dt);
    }
  }
}

function stepGrenades(room: ServerRoom, dt: number): void {
  if (room.grenades.length === 0) return;
  const now = Date.now();
  const mapData = generateVoxelMap(room.settings.mapId);
  const gravity = room.settings.lowGravity ? 9 : 18;

  for (let i = room.grenades.length - 1; i >= 0; i--) {
    const g = room.grenades[i];
    g.vy -= gravity * dt;

    const nx = g.x + g.vx * dt;
    const ny = g.y + g.vy * dt;
    const nz = g.z + g.vz * dt;

    if (!collidesWithMap(mapData.grid, nx, g.y, g.z, 0.16, 0.2)) {
      g.x = nx;
    } else {
      g.vx *= -0.35;
    }
    if (!collidesWithMap(mapData.grid, g.x, g.y, nz, 0.16, 0.2)) {
      g.z = nz;
    } else {
      g.vz *= -0.35;
    }
    if (ny > 0.12 && !collidesWithMap(mapData.grid, g.x, ny, g.z, 0.16, 0.2)) {
      g.y = ny;
    } else {
      if (g.vy < 0) {
        if (!g.landed) {
          g.landed = true;
          g.landedAt = now;
        }
        if (Math.abs(g.vy) > 1.8) {
          g.vy = -g.vy * 0.32;
        } else {
          g.vy = 0;
        }
        g.vx *= 0.72;
        g.vz *= 0.72;
      } else {
        g.vy = 0;
      }
      if (g.y < 0.12) g.y = 0.12;
    }

    if (g.landed && now - g.landedAt >= 2000) {
      room.grenades.splice(i, 1);
      const radius = 6.5;
      broadcastRoom(room, {
        type: 'grenade:explode',
        id: g.id,
        x: g.x,
        y: g.y,
        z: g.z,
        radius,
        ownerId: g.ownerId,
      });

      const owner = room.players.get(g.ownerId);
      for (const target of room.players.values()) {
        if (!target.alive) continue;
        if (target.spawnProtectedUntil && target.spawnProtectedUntil > now) continue;
        if (
          target.id !== g.ownerId &&
          isTeamMode(room.settings.mode) &&
          target.team === g.ownerTeam &&
          !room.settings.friendlyFire
        ) {
          continue;
        }
        const dx = target.x - g.x;
        const dy = target.y + 0.9 - g.y;
        const dz = target.z - g.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > radius) continue;

        // Line-of-sight cover check
        const dir = { x: dx / (dist || 1), y: dy / (dist || 1), z: dz / (dist || 1) };
        const wall = raycastVoxelMap(mapData.grid, { x: g.x, y: g.y + 0.2, z: g.z }, dir, dist);
        if (wall && wall.distance < dist - 0.35) continue;

        let dmg = Math.round(125 * (1 - dist / radius));
        if (target.id === g.ownerId) dmg = Math.round(dmg * 0.65);
        if (dmg <= 0) continue;

        if (target.shield > 0) {
          const absorb = Math.min(target.shield, dmg);
          target.shield -= absorb;
          dmg -= absorb;
        }
        target.hp = Math.max(0, target.hp - dmg);
        if (owner && target.id !== owner.id) owner.damageDealt += dmg;

        if (!target.isBot) {
          const tc = clients.get(target.id);
          if (tc) {
            sendTo(tc.ws, {
              type: 'combat:damaged',
              eventId: makeId('dmg_'),
              attackerId: g.ownerId,
              attackerX: g.x,
              attackerZ: g.z,
              damage: dmg,
              remainingHp: target.hp,
              headshot: false,
              roundId: room.roundNumber,
              matchId: room.matchId,
            });
          }
        }

        if (target.hp <= 0) {
          target.alive = false;
          target.deaths += 1;
          if (owner && target.id !== owner.id) {
            owner.kills += 1;
            if (room.settings.mode === 'tdm') {
              if (owner.team === 'alpha') room.alphaScore += 1;
              else if (owner.team === 'bravo') room.bravoScore += 1;
            }
          }
          if (room.settings.mode !== 'lms') {
            target.respawnTimer = 3.0;
          }
          spawnDeathChickenBurst(room, target.x, target.y, target.z);
          broadcastRoom(room, {
            type: 'combat:kill',
            entry: {
              id: makeId('kill_'),
              killerId: g.ownerId,
              killerName: owner?.name ?? 'Grenade',
              killerTeam: g.ownerTeam,
              victimId: target.id,
              victimName: target.name,
              victimTeam: target.team,
              weaponId: 'm4a1',
              headshot: false,
              timestamp: now,
            },
          });
        }
      }

      // Also damage nearby animals
      for (let ai = room.animals.length - 1; ai >= 0; ai--) {
        const ani = room.animals[ai];
        if (Math.hypot(ani.x - g.x, ani.z - g.z) <= radius) {
          killAnimal(room, ani);
        }
      }
      checkWinCondition(room);
    }
  }
}

function stepHardpoint(room: ServerRoom, dt: number): void {
  if (room.settings.mode !== 'hardpoint' || !room.hardpoint) return;
  const mapData = generateVoxelMap(room.settings.mapId);
  const zone = room.hardpoint;
  zone.timeLeft -= dt;

  if (zone.timeLeft <= 0) {
    room.hardpointIndex = (room.hardpointIndex + 1) % mapData.hardpoints.length;
    const next = mapData.hardpoints[room.hardpointIndex];
    zone.x = next.x;
    zone.z = next.z;
    zone.radius = next.radius;
    zone.timeLeft = 45;
    zone.owner = 'none';
    zone.contested = false;
  }

  const alphaIn: ServerPlayer[] = [];
  const bravoIn: ServerPlayer[] = [];
  for (const p of room.players.values()) {
    if (!p.alive) continue;
    if (Math.hypot(p.x - zone.x, p.z - zone.z) <= zone.radius) {
      if (p.team === 'alpha') alphaIn.push(p);
      else if (p.team === 'bravo') bravoIn.push(p);
    }
  }

  zone.contested = alphaIn.length > 0 && bravoIn.length > 0;
  if (alphaIn.length > 0 && bravoIn.length === 0) {
    zone.owner = 'alpha';
  } else if (bravoIn.length > 0 && alphaIn.length === 0) {
    zone.owner = 'bravo';
  } else if (alphaIn.length === 0 && bravoIn.length === 0) {
    zone.owner = 'none';
  }

  room.hardpointTick += dt;
  if (room.hardpointTick >= 1.0 && !zone.contested) {
    room.hardpointTick = 0;
    if (zone.owner === 'alpha') {
      room.alphaScore = Math.min(room.scoreLimit, room.alphaScore + 2);
      for (const p of alphaIn) p.captures += 1;
    } else if (zone.owner === 'bravo') {
      room.bravoScore = Math.min(room.scoreLimit, room.bravoScore + 2);
      for (const p of bravoIn) p.captures += 1;
    }
    checkWinCondition(room);
  }
}

function stepSafeZone(room: ServerRoom, dt: number): void {
  if (room.settings.mode !== 'lms' || !room.safeZone) return;
  const mapData = generateVoxelMap(room.settings.mapId);
  const sz = room.safeZone;
  const startR = mapData.isLarge ? 42 : 26;
  const elapsedFrac = 1 - Math.max(0, room.roundTimeLeft / Math.max(1, room.settings.roundTimeSec));
  sz.radius = Math.max(sz.targetRadius, startR - elapsedFrac * (startR - sz.targetRadius));

  room.safeZoneDamageTick += dt;
  if (room.safeZoneDamageTick >= 1.0) {
    room.safeZoneDamageTick = 0;
    for (const p of room.players.values()) {
      if (!p.alive) continue;
      if (Math.hypot(p.x - sz.centerX, p.z - sz.centerZ) > sz.radius) {
        p.hp = Math.max(0, p.hp - sz.damagePerSec);
        if (!p.isBot) {
          const c = clients.get(p.id);
          if (c) {
            sendTo(c.ws, {
              type: 'combat:damaged',
              attackerId: 'zone',
              attackerX: sz.centerX,
              attackerZ: sz.centerZ,
              damage: sz.damagePerSec,
              remainingHp: p.hp,
              headshot: false,
            });
          }
        }
        if (p.hp <= 0) {
          p.alive = false;
          p.deaths += 1;
        }
      }
    }
    checkWinCondition(room);
  }
}

function stepRespawns(room: ServerRoom, dt: number): void {
  if (room.settings.mode === 'coop' || room.settings.mode === 'lms') return;
  let idx = Math.floor(Math.random() * 12);
  for (const p of room.players.values()) {
    if (p.alive || !p.respawnTimer || p.respawnTimer <= 0) continue;
    p.respawnTimer -= dt;
    if (p.respawnTimer <= 0) {
      spawnSinglePlayer(room, p, idx++);
    }
  }
}

function stepBots(room: ServerRoom, dt: number): void {
  const mapData = generateVoxelMap(room.settings.mapId);
  const now = Date.now();
  const players = Array.from(room.players.values());

  for (const bot of players) {
    if (!bot.isBot || !bot.alive || bot.downed) continue;

    if (room.settings.mode === 'coop') {
      stepCoopAllyBot(room, bot, dt, mapData, now, coopCallbacks);
      continue;
    }

    let nearestEnemy: ServerPlayer | null = null;
    let nearestDist = Infinity;
    let hasLos = false;

    for (const other of players) {
      if (other.id === bot.id || !other.alive) continue;
      if (isTeamMode(room.settings.mode) && other.team === bot.team) continue;

      const dx = other.x - bot.x;
      const dy = other.y - bot.y;
      const dz = other.z - bot.z;
      const d = Math.hypot(dx, dy, dz);

      const eyeOrigin: Vec3 = { x: bot.x, y: bot.y + PLAYER_EYE_HEIGHT, z: bot.z };
      const targetEye: Vec3 = {
        x: other.x,
        y: other.y + (other.crouching ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT) - 0.15,
        z: other.z,
      };
      const dir: Vec3 = {
        x: (targetEye.x - eyeOrigin.x) / (d || 1),
        y: (targetEye.y - eyeOrigin.y) / (d || 1),
        z: (targetEye.z - eyeOrigin.z) / (d || 1),
      };
      const wall = raycastVoxelMap(mapData.grid, eyeOrigin, dir, d);
      const clear = !wall || wall.distance >= d - 0.35;

      if (clear && (!hasLos || d < nearestDist)) {
        nearestEnemy = other;
        nearestDist = d;
        hasLos = true;
      } else if (!hasLos && d < nearestDist) {
        nearestEnemy = other;
        nearestDist = d;
      }
    }

    if (now > (bot.botNextDecisionAt ?? 0)) {
      bot.botNextDecisionAt = now + 700 + Math.random() * 900;
      bot.botStrafeDir = Math.random() > 0.5 ? 1 : -1;
      if (!hasLos) {
        bot.botTargetYaw = (bot.botTargetYaw ?? bot.yaw) + (Math.random() - 0.5) * 1.4;
      }
    }

    let moveX = 0;
    let moveZ = 0;
    const speed = room.overdriveActive ? 5.2 : 4.3;

    // Hardpoint bots prioritize the active zone when no enemy is in sight
    if (room.settings.mode === 'hardpoint' && room.hardpoint && !hasLos) {
      const dx = room.hardpoint.x - bot.x;
      const dz = room.hardpoint.z - bot.z;
      if (Math.hypot(dx, dz) > 2.2) {
        bot.yaw = Math.atan2(-dx, -dz);
        moveX = -Math.sin(bot.yaw) * speed;
        moveZ = -Math.cos(bot.yaw) * speed;
      }
    } else if (nearestEnemy && hasLos) {
      const dx = nearestEnemy.x - bot.x;
      const dz = nearestEnemy.z - bot.z;
      const dy = nearestEnemy.y + 1.35 - (bot.y + PLAYER_EYE_HEIGHT);
      const horiz = Math.hypot(dx, dz) || 1;
      const desiredYaw = Math.atan2(-dx, -dz);
      const desiredPitch = Math.atan2(dy, horiz);

      let diff = desiredYaw - bot.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      bot.yaw += diff * Math.min(1, dt * 8);
      bot.pitch += (desiredPitch - bot.pitch) * Math.min(1, dt * 8);

      const strafe = bot.botStrafeDir ?? 1;
      const forwardPush = nearestDist > 12 ? 0.65 : nearestDist < 5 ? -0.55 : 0.05;
      moveX = (-Math.sin(bot.yaw) * forwardPush + Math.cos(bot.yaw) * strafe * 0.75) * speed;
      moveZ = (-Math.cos(bot.yaw) * forwardPush - Math.sin(bot.yaw) * strafe * 0.75) * speed;

      const weapon = WEAPONS[bot.weaponId];
      if (Math.abs(diff) < 0.22 && now - bot.lastShotAt >= weapon.fireRateMs * 2.1) {
        const origin: Vec3 = { x: bot.x, y: bot.y + PLAYER_EYE_HEIGHT, z: bot.z };
        const aimDir: Vec3 = {
          x: -Math.sin(bot.yaw) * Math.cos(bot.pitch) + (Math.random() - 0.5) * 0.075,
          y: Math.sin(bot.pitch) + (Math.random() - 0.5) * 0.055,
          z: -Math.cos(bot.yaw) * Math.cos(bot.pitch) + (Math.random() - 0.5) * 0.075,
        };
        processShot(room, bot, origin, [aimDir], bot.weaponId);
      }
    } else if (nearestEnemy) {
      const dx = nearestEnemy.x - bot.x;
      const dz = nearestEnemy.z - bot.z;
      bot.yaw = Math.atan2(-dx, -dz);
      bot.pitch = 0;
      moveX = -Math.sin(bot.yaw) * speed;
      moveZ = -Math.cos(bot.yaw) * speed;
    }

    const nextX = bot.x + moveX * dt;
    if (!collidesWithMap(mapData.grid, nextX, bot.y, bot.z, PLAYER_RADIUS, PLAYER_HEIGHT)) {
      bot.x = nextX;
    } else if (!collidesWithMap(mapData.grid, nextX, bot.y + 1.05, bot.z, PLAYER_RADIUS, PLAYER_HEIGHT)) {
      bot.x = nextX;
      bot.y += 1.0;
    } else {
      bot.botStrafeDir = -(bot.botStrafeDir ?? 1);
    }

    const nextZ = bot.z + moveZ * dt;
    if (!collidesWithMap(mapData.grid, bot.x, bot.y, nextZ, PLAYER_RADIUS, PLAYER_HEIGHT)) {
      bot.z = nextZ;
    } else if (!collidesWithMap(mapData.grid, bot.x, bot.y + 1.05, nextZ, PLAYER_RADIUS, PLAYER_HEIGHT)) {
      bot.z = nextZ;
      bot.y += 1.0;
    } else {
      bot.botStrafeDir = -(bot.botStrafeDir ?? 1);
    }

    if (bot.y > 0.02 && !collidesWithMap(mapData.grid, bot.x, bot.y - 0.12, bot.z, PLAYER_RADIUS, PLAYER_HEIGHT)) {
      bot.y = Math.max(0.02, bot.y - (room.settings.lowGravity ? 4.8 : 9.8) * dt);
    }
  }
}

function removeClientFromRoom(client: ClientConn, isIntentionalLeave = true): void {
  if (!client.roomCode) return;
  const roomCode = client.roomCode;
  const room = rooms.get(roomCode);
  client.roomCode = null;
  if (!room) return;

  // Keep player slot briefly on unexpected socket drop so rejoin restores exact state
  if (!isIntentionalLeave && client.sessionToken && room.status !== 'lobby') {
    const droppingPlayer = room.players.get(client.id);
    if (droppingPlayer) {
      droppingPlayer.connected = false;
    }
    // Fail over host immediately to the next connected human so lobby/rematch never stalls
    if (room.hostId === client.id) {
      const nextConnectedHost = Array.from(room.players.values()).find(
        (p) => !p.isBot && p.id !== client.id && p.connected !== false
      );
      if (nextConnectedHost) {
        room.hostId = nextConnectedHost.id;
        console.warn(`[MP] host failover in ${roomCode}: ${client.id} -> ${nextConnectedHost.id}`);
      }
    }

    const token = client.sessionToken;
    const prev = pendingReconnects.get(token);
    if (prev) clearTimeout(prev.timer);
    const timer = setTimeout(() => {
      pendingReconnects.delete(token);
      const r = rooms.get(roomCode);
      if (!r) return;
      if (clients.has(client.id)) return;
      r.players.delete(client.id);
      r.mapVotes.delete(client.id);
      const rem = Array.from(r.players.values()).filter((p) => !p.isBot);
      if (rem.length === 0) {
        rooms.delete(r.code);
        return;
      }
      if (r.hostId === client.id) {
        const aliveHost = rem.find((p) => p.connected !== false) ?? rem[0];
        r.hostId = aliveHost.id;
      }
      checkWinCondition(r);
      broadcastRoom(r, { type: 'room:state', room: serializeRoom(r) });
    }, RECONNECT_GRACE_MS);
    pendingReconnects.set(token, {
      roomCode,
      playerId: client.id,
      disconnectedAt: Date.now(),
      timer,
    });
    console.warn(`[MP] client ${client.id} dropped in ${roomCode}; waiting ${RECONNECT_GRACE_MS / 1000}s for rejoin`);
    broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
    return;
  }

  if (client.sessionToken) {
    const pend = pendingReconnects.get(client.sessionToken);
    if (pend) {
      clearTimeout(pend.timer);
      pendingReconnects.delete(client.sessionToken);
    }
  }

  room.players.delete(client.id);
  room.mapVotes.delete(client.id);
  const remainingHumans = Array.from(room.players.values()).filter((p) => !p.isBot);

  if (remainingHumans.length === 0) {
    rooms.delete(room.code);
    return;
  }

  if (room.hostId === client.id) {
    room.hostId = remainingHumans[0].id;
  }

  checkWinCondition(room);
  broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
}

// Authoritative 20Hz simulation loop (isolated per room so errors never halt loop)
const simInterval = setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    try {
      const dt = Math.min(0.05, Math.max(0.001, (now - room.lastTickAt) / 1000));
      room.lastTickAt = now;

      if (room.status === 'countdown') {
        room.countdownSec -= dt;
        if (room.countdownSec <= 0) {
          room.status = 'playing';
          room.countdownSec = 0;
        }
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
      } else if (room.status === 'playing') {
        if (room.settings.mode === 'coop') {
          stepCoopRoom(room, dt, coopCallbacks);
          stepBots(room, dt);
        } else {
          room.roundTimeLeft -= dt;

          // Final 30s Overdrive / Double-XP event
          if (room.roundTimeLeft <= 30 && !room.overdriveTriggered) {
            room.overdriveTriggered = true;
            room.overdriveActive = true;
            spawnMultiplayerSupplyDrop(room, 'weapon');
          }

          stepSupplies(room, dt);
          stepAnimals(room, dt);
          stepGrenades(room, dt);
          stepHardpoint(room, dt);
          stepSafeZone(room, dt);
          stepRespawns(room, dt);
          stepBots(room, dt);

          if (room.roundTimeLeft <= 0 && room.status === 'playing') {
            room.roundTimeLeft = 0;
            const players = Array.from(room.players.values());
            if (room.settings.mode === 'lms') {
              const alive = players.filter((p) => p.alive).sort((a, b) => b.hp - a.hp || b.kills - a.kills);
              if (alive.length > 0) {
                alive[0].wins += 1;
                finalizeRound(room, `Time Up — ${alive[0].name} Wins (${alive[0].hp} HP)!`, alive[0].id, null);
              } else {
                finalizeRound(room, 'Time Up — Draw!', null, null);
              }
            } else if (room.settings.mode === 'ffa') {
              const sorted = [...players].sort((a, b) => b.kills - a.kills || b.damageDealt - a.damageDealt);
              if (sorted.length > 0) {
                sorted[0].wins += 1;
                finalizeRound(room, `Time Up — ${sorted[0].name} Wins (${sorted[0].kills} Kills)!`, sorted[0].id, null);
              } else {
                finalizeRound(room, 'Time Up — Draw!', null, null);
              }
            } else {
              if (room.alphaScore > room.bravoScore) {
                for (const p of players) if (p.team === 'alpha') p.wins += 1;
                finalizeRound(room, `Time Up — Alpha Wins (${room.alphaScore}–${room.bravoScore})!`, null, 'alpha');
              } else if (room.bravoScore > room.alphaScore) {
                for (const p of players) if (p.team === 'bravo') p.wins += 1;
                finalizeRound(room, `Time Up — Bravo Wins (${room.bravoScore}–${room.alphaScore})!`, null, 'bravo');
              } else {
                finalizeRound(room, `Time Up — Draw (${room.alphaScore}–${room.bravoScore})!`, null, null);
              }
            }
            continue;
          }
        }
        if (now - room.lastBroadcastAt >= 66) {
          room.lastBroadcastAt = now;
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        }
      }
    } catch (err) {
      console.warn(`[sim] room ${room.code} tick error:`, (err as Error)?.message ?? err);
    }
  }
}, 50);

function getLanAddresses(port: number): { ip: string; iface: string; url: string; wsUrl: string }[] {
  const results: { ip: string; iface: string; url: string; wsUrl: string }[] = [];
  const nets = os.networkInterfaces();
  for (const [iface, addrs] of Object.entries(nets)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.family !== 'IPv4' || addr.internal) continue;
      if (addr.address.startsWith('169.254.')) continue;
      results.push({
        ip: addr.address,
        iface,
        url: `http://${addr.address}:${port}`,
        wsUrl: `ws://${addr.address}:${port}/ws`,
      });
    }
  }
  // Prefer typical hotspot/private Wi-Fi ranges first (192.168.x.x -> 172.x -> 10.x)
  results.sort((a, b) => {
    const score = (ip: string) =>
      ip.startsWith('192.168.43.') || ip.startsWith('192.168.137.')
        ? 0
        : ip.startsWith('192.168.')
          ? 1
          : ip.startsWith('10.')
            ? 2
            : 3;
    return score(a.ip) - score(b.ip);
  });
  return results;
}

const COMPRESSIBLE_RE =
  /^(text\/|application\/(javascript|json|manifest\+json|xml|xhtml\+xml)|image\/svg\+xml)/i;

function compressionMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    const useBrotli = /\bbr\b/i.test(acceptEncoding);
    const useGzip = /\bgzip\b/i.test(acceptEncoding);
    if (!useBrotli && !useGzip) {
      next();
      return;
    }

    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    let compressor: zlib.BrotliCompress | zlib.Gzip | null = null;
    let decided = false;

    const decide = (): boolean => {
      if (decided) return compressor !== null;
      decided = true;

      if (res.statusCode < 200 || res.statusCode === 204 || res.statusCode === 304) {
        return false;
      }
      if (res.getHeader('Content-Encoding')) {
        return false;
      }
      const contentType = String(res.getHeader('Content-Type') || '');
      if (!COMPRESSIBLE_RE.test(contentType)) {
        return false;
      }

      res.removeHeader('Content-Length');
      res.setHeader('Vary', 'Accept-Encoding');
      if (useBrotli) {
        res.setHeader('Content-Encoding', 'br');
        compressor = zlib.createBrotliCompress({
          params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
        });
      } else {
        res.setHeader('Content-Encoding', 'gzip');
        compressor = zlib.createGzip({ level: 6 });
      }

      compressor.on('data', (chunk: Buffer) => {
        origWrite(chunk);
      });
      compressor.on('end', () => {
        origEnd();
      });
      compressor.on('error', () => {
        origEnd();
      });
      return true;
    };

    res.write = ((
      chunk: unknown,
      encodingOrCb?: BufferEncoding | ((error?: Error | null) => void),
      cb?: (error?: Error | null) => void
    ) => {
      if (decide() && compressor) {
        if (typeof encodingOrCb === 'function') {
          return compressor.write(chunk as Uint8Array, encodingOrCb);
        }
        return compressor.write(chunk as Uint8Array, encodingOrCb as BufferEncoding, cb);
      }
      return origWrite(chunk as Uint8Array, encodingOrCb as BufferEncoding, cb);
    }) as typeof res.write;

    res.end = ((
      chunk?: unknown,
      encodingOrCb?: BufferEncoding | (() => void),
      cb?: () => void
    ) => {
      if (decide() && compressor) {
        if (typeof chunk === 'function') {
          compressor.end(chunk);
          return res;
        }
        if (typeof encodingOrCb === 'function') {
          compressor.end(chunk as Uint8Array, encodingOrCb);
          return res;
        }
        compressor.end(chunk as Uint8Array, encodingOrCb as BufferEncoding, cb);
        return res;
      }
      return origEnd(chunk as Uint8Array, encodingOrCb as BufferEncoding, cb);
    }) as typeof res.end;

    next();
  };
}

async function bootstrap() {
  const isProd = process.env.NODE_ENV === 'production';
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', process.env.TRUST_PROXY !== 'false' ? 1 : false);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    next();
  });
  if (isProd) {
    app.use(compressionMiddleware());
  }
  app.use(express.json({ limit: '16kb' }));

  const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  // Simple per-IP rate limiter for /api/* (60 requests per 10 seconds)
  const apiRateMap = new Map<string, { count: number; resetAt: number }>();
  app.use('/api', (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    let bucket = apiRateMap.get(ip);
    if (!bucket || now > bucket.resetAt) {
      bucket = { count: 0, resetAt: now + 10_000 };
      apiRateMap.set(ip, bucket);
    }
    bucket.count += 1;
    if (bucket.count > 60) {
      res.status(429).json({ ok: false, error: 'Too many requests' });
      return;
    }
    next();
  });

  // Allow cross-origin LAN / Android APK / configured origin requests to query host health & rooms
  app.use('/api', (req, res, next) => {
    const reqOrigin = req.headers.origin;
    if (allowedOrigins.length > 0 && isProd) {
      if (reqOrigin && allowedOrigins.includes(reqOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', reqOrigin);
        res.setHeader('Vary', 'Origin');
      }
    } else {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, mode: 'blockops-host' });
  });

  app.get('/api/lan-info', (_req, res) => {
    if (isProd) {
      res.status(403).json({ ok: false, error: 'LAN info is disabled in production' });
      return;
    }
    const addresses = getLanAddresses(PORT);
    res.json({
      ok: true,
      port: PORT,
      addresses,
      primaryUrl: addresses[0]?.url ?? null,
      primaryHost: addresses[0] ? `${addresses[0].ip}:${PORT}` : null,
      rooms: rooms.size,
    });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getRoomSummaries() });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_WS_PAYLOAD_BYTES,
  });

  function isOriginAllowed(req: http.IncomingMessage): boolean {
    if (!isProd) return true;
    const origin = req.headers.origin;
    if (!origin) return false;
    if (allowedOrigins.length > 0) {
      return allowedOrigins.includes(origin);
    }
    const host = req.headers.host;
    if (!host) return false;
    try {
      const parsed = new URL(origin);
      return parsed.host === host;
    } catch {
      return false;
    }
  }

  server.on('upgrade', (req, socket, head) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      if (url.pathname !== '/ws') {
        socket.destroy();
        return;
      }
      if (!isOriginAllowed(req)) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }
      const rawIp =
        (typeof req.headers['x-forwarded-for'] === 'string'
          ? req.headers['x-forwarded-for'].split(',')[0].trim()
          : '') ||
        req.socket.remoteAddress ||
        'unknown';
      const currentConns = ipConnections.get(rawIp) || 0;
      if (currentConns >= MAX_WS_PER_IP) {
        socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
        socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        (ws as WebSocket & { _clientIp?: string })._clientIp = rawIp;
        ipConnections.set(rawIp, currentConns + 1);
        wss.emit('connection', ws, req);
      });
    } catch {
      socket.destroy();
    }
  });

  // Server-side WebSocket heartbeat keepalive every 15s (prevents silent proxy timeouts)
  const heartbeatInterval = setInterval(() => {
    for (const c of clients.values()) {
      if (!c.isAlive) {
        console.warn(`[ws] terminating unresponsive socket ${c.id}`);
        try {
          c.ws.terminate();
        } catch {
          // ignore
        }
        continue;
      }
      c.isAlive = false;
      try {
        c.ws.ping();
      } catch {
        // ignore
      }
    }
  }, 10_000);
  wss.on('close', () => clearInterval(heartbeatInterval));

  wss.on('connection', (ws) => {
    const clientIp = (ws as WebSocket & { _clientIp?: string })._clientIp || 'unknown';
    let clientId = makeId('p_');
    const client: ClientConn = { id: clientId, ws, roomCode: null, sessionToken: null, isAlive: true };
    clients.set(clientId, client);

    const rateBuckets = new Map<string, { count: number; resetAt: number }>();
    const checkRate = (key: string, maxCount: number, windowMs: number): boolean => {
      const now = Date.now();
      let b = rateBuckets.get(key);
      if (!b || now > b.resetAt) {
        b = { count: 0, resetAt: now + windowMs };
        rateBuckets.set(key, b);
      }
      b.count += 1;
      return b.count <= maxCount;
    };

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('error', (err) => {
      console.warn(`[ws] socket error (${client.id}):`, err?.message ?? err);
    });

    sendTo(ws, { type: 'welcome', clientId });
    sendTo(ws, { type: 'room:list', rooms: getRoomSummaries() });

    ws.on('message', (raw) => {
      client.isAlive = true;
      let msg: ClientMessage;
      try {
        const parsed = JSON.parse(raw.toString());
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || typeof parsed.type !== 'string') {
          return;
        }
        msg = parsed as ClientMessage;
      } catch {
        console.warn('[ws] malformed JSON packet ignored');
        return;
      }

      try {
        if (msg.type === 'ping') {
          if (!checkRate('ping', 10, 1000)) return;
          sendTo(ws, { type: 'pong', t: Number(msg.t) || Date.now() });
          return;
        }

        if (msg.type === 'room:rejoin') {
          if (!checkRate('rejoin', 5, 5000)) return;
          const code = sanitizeText(msg.code, 10).toUpperCase();
          const token = sanitizeSessionToken(msg.sessionToken);
          const pend = token ? pendingReconnects.get(token) : undefined;
          const room = pend && pend.roomCode === code ? rooms.get(code) : undefined;
          if (!pend || !room || !room.players.has(pend.playerId) || clients.has(pend.playerId)) {
            sendTo(ws, { type: 'room:error', message: 'Reconnect session expired. Please rejoin the room.' });
            return;
          }
          clearTimeout(pend.timer);
          pendingReconnects.delete(token!);
          clients.delete(client.id);
          client.id = pend.playerId;
          clientId = pend.playerId;
          client.roomCode = code;
          client.sessionToken = token;
          clients.set(client.id, client);
          const restored = room.players.get(pend.playerId)!;
          restored.lastShotAt = 0;
          restored.lastMoveAt = Date.now();
          restored.connected = true;
          sendTo(ws, { type: 'room:joined', room: serializeRoom(room), youId: client.id });
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
          console.warn(`[MP] client ${client.id} rejoined room ${code}`);
          return;
        }

        if (msg.type === 'room:list') {
          if (!checkRate('list', 10, 1000)) return;
          sendTo(ws, { type: 'room:list', rooms: getRoomSummaries() });
          return;
        }

        if (msg.type === 'room:create') {
          if (!checkRate('create', 3, 30_000)) {
            sendTo(ws, { type: 'room:error', message: 'Creating rooms too quickly. Please wait a moment.' });
            return;
          }
          if (rooms.size >= MAX_ROOMS) {
            sendTo(ws, { type: 'room:error', message: 'Server room capacity reached. Try again later.' });
            return;
          }
          removeClientFromRoom(client, true);
          const reqToken = sanitizeSessionToken(msg.sessionToken);
          client.sessionToken = reqToken && !isTokenInUse(reqToken, client.id) ? reqToken : makeId('st_');
          const rawSettings = (msg.settings && typeof msg.settings === 'object' ? msg.settings : {}) as Partial<RoomSettings>;
          const code = makeRoomCode();
          const format = normalizeFormat(rawSettings.format, rawSettings.mode);
          const mode = modeFromFormat(format);
          const defaultMax = format === 'duo' || format === 'coop' ? 4 : 8;
          const initialMap = normalizeMapId(rawSettings.mapId);
          const settings: RoomSettings = {
            mode,
            format,
            mapId: initialMap,
            maxPlayers: Math.max(2, Math.min(12, Number(rawSettings.maxPlayers) || defaultMax)),
            botCount: Math.max(0, Math.min(6, Number(rawSettings.botCount) || 0)),
            friendlyFire: Boolean(rawSettings.friendlyFire),
            isPrivate: Boolean(rawSettings.isPrivate),
            roundTimeSec: Math.max(60, Math.min(600, Number(rawSettings.roundTimeSec) || 180)),
            lowGravity: Boolean(rawSettings.lowGravity),
            headshotOnly: Boolean(rawSettings.headshotOnly),
          };
          const safeName = sanitizeText(msg.playerName, 18, 'Soldier');
          const safeRoomName = sanitizeText(msg.roomName, 28, `${safeName}'s Room`);
          const safeWeapon: WeaponId = isSelectableWeapon(msg.weaponId) ? msg.weaponId : 'm4a1';
          const safeSkin = Number.isFinite(Number(msg.skinVariant)) ? Math.max(0, Math.min(20, Math.floor(Number(msg.skinVariant)))) : 0;

          const room: ServerRoom = {
            code,
            matchId: makeId('m_'),
            name: safeRoomName,
            hostId: clientId,
            status: 'lobby',
            countdownSec: 0,
            roundTimeLeft: settings.roundTimeSec,
            roundNumber: 0,
            settings,
            players: new Map(),
            alphaScore: 0,
            bravoScore: 0,
            scoreLimit: mode === 'hardpoint' ? 100 : 15,
            overdriveActive: false,
            overdriveTriggered: false,
            voteCandidates: pickVoteCandidates(initialMap),
            mapVotes: new Map([[clientId, initialMap]]),
            loadouts: new Map([
              [
                clientId,
                {
                  primaryGun: safeWeapon,
                  secondaryGun: 'pistol',
                  grenadeCount: 2,
                  ready: false,
                },
              ],
            ]),
            supplies: [],
            supplyCooldown: 8,
            animals: [],
            animalSpawnCooldown: 4,
            chickenBurstAt: 0,
            grenades: [],
            hardpointIndex: 0,
            hardpointTick: 0,
            safeZoneDamageTick: 0,
            winnerText: null,
            winnerId: null,
            winnerTeam: null,
            lastTickAt: Date.now(),
            lastBroadcastAt: 0,
            roundEndAt: 0,
          };

          const player = makeEmptyPlayer(
            clientId,
            safeName,
            false,
            isTeamMode(mode) || mode === 'coop' ? 'alpha' : 'none',
            safeWeapon,
            safeSkin,
            true
          );
          player.avatarUrl = sanitizeAvatarUrl(msg.avatarUrl);

          room.players.set(clientId, player);
          syncBotsInRoom(room);
          rooms.set(code, room);
          client.roomCode = code;

          sendTo(ws, { type: 'room:joined', room: serializeRoom(room), youId: clientId });
          return;
        }

        if (msg.type === 'room:join') {
          if (!checkRate('join', 10, 10_000)) return;
          const code = sanitizeText(msg.code, 10).toUpperCase();
          const room = rooms.get(code);
          if (!room) {
            sendTo(ws, { type: 'room:error', message: `Room "${code}" not found.` });
            return;
          }
          const humans = Array.from(room.players.values()).filter((p) => !p.isBot);
          if (humans.length >= room.settings.maxPlayers) {
            sendTo(ws, { type: 'room:error', message: 'Room is full.' });
            return;
          }

          removeClientFromRoom(client, true);
          const reqToken = sanitizeSessionToken(msg.sessionToken);
          client.sessionToken = reqToken && !isTokenInUse(reqToken, client.id) ? reqToken : makeId('st_');
          const safeName = sanitizeText(msg.playerName, 18, 'Soldier');
          const isInProgress = room.status === 'playing' || room.status === 'countdown';
          const safeWeapon: WeaponId = isSelectableWeapon(msg.weaponId) ? msg.weaponId : 'm4a1';
          const safeSkin = Number.isFinite(Number(msg.skinVariant)) ? Math.max(0, Math.min(20, Math.floor(Number(msg.skinVariant)))) : 1;

          const player = makeEmptyPlayer(
            clientId,
            safeName,
            false,
            assignTeamForPlayer(room),
            safeWeapon,
            safeSkin,
            !isInProgress
          );
          player.avatarUrl = sanitizeAvatarUrl(msg.avatarUrl);

          room.players.set(clientId, player);
          room.loadouts.set(clientId, {
            primaryGun: safeWeapon,
            secondaryGun: 'pistol',
            grenadeCount: 2,
            ready: false,
          });
          if ((isTeamMode(room.settings.mode) || room.settings.mode === 'coop') && room.status === 'lobby') {
            autoBalanceTeams(room);
          }
          client.roomCode = code;

          sendTo(ws, { type: 'room:joined', room: serializeRoom(room), youId: clientId });
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
          return;
        }

        if (msg.type === 'room:leave') {
          removeClientFromRoom(client, true);
          sendTo(ws, { type: 'room:list', rooms: getRoomSummaries() });
          return;
        }

        const room = client.roomCode ? rooms.get(client.roomCode) : undefined;
        if (!room) return;
        const player = room.players.get(clientId);
        if (!player) return;

        if (msg.type === 'room:vote_map') {
          if (room.status !== 'lobby') return;
          const mapId = normalizeMapId(msg.mapId);
          if (!room.voteCandidates.includes(mapId)) return;
          room.mapVotes.set(clientId, mapId);
          room.settings.mapId = resolveVotedMap(room);
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
          return;
        }

        if (msg.type === 'room:reroll_votes') {
          if (room.hostId !== clientId || room.status !== 'lobby') return;
          room.voteCandidates = pickVoteCandidates();
          room.mapVotes.clear();
          room.settings.mapId = room.voteCandidates[0];
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
          return;
        }

        if (msg.type === 'room:update_settings') {
          if (room.hostId !== clientId || room.status !== 'lobby') return;
          if (!msg.settings || typeof msg.settings !== 'object' || Array.isArray(msg.settings)) return;
          const incoming = msg.settings;
          const nextFormat = incoming.format
            ? normalizeFormat(incoming.format)
            : incoming.mode
              ? normalizeFormat(undefined, incoming.mode)
              : room.settings.format;
          const nextMode = modeFromFormat(nextFormat);
          const nextMap: MapId = incoming.mapId
            ? normalizeMapId(incoming.mapId)
            : room.settings.mapId;
          room.settings = {
            mode: nextMode,
            format: nextFormat,
            mapId: nextMap,
            maxPlayers: Math.max(2, Math.min(12, Number(incoming.maxPlayers ?? room.settings.maxPlayers) || 8)),
            botCount: Math.max(0, Math.min(6, Number(incoming.botCount ?? room.settings.botCount) || 0)),
            friendlyFire: Boolean(incoming.friendlyFire ?? room.settings.friendlyFire),
            isPrivate: Boolean(incoming.isPrivate ?? room.settings.isPrivate),
            roundTimeSec: Math.max(60, Math.min(600, Number(incoming.roundTimeSec ?? room.settings.roundTimeSec) || 180)),
            lowGravity: Boolean(incoming.lowGravity ?? room.settings.lowGravity),
            headshotOnly: Boolean(incoming.headshotOnly ?? room.settings.headshotOnly),
          };
          if (incoming.mapId && !room.voteCandidates.includes(nextMap)) {
            room.voteCandidates[0] = nextMap;
          }
          syncBotsInRoom(room);
          autoBalanceTeams(room);
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
          return;
        }

        if (msg.type === 'room:set_team') {
          if (!isTeamMode(room.settings.mode) || room.status !== 'lobby') return;
          if (msg.team === 'alpha' || msg.team === 'bravo') {
            player.team = msg.team;
            broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
          }
          return;
        }

        if (msg.type === 'room:set_weapon') {
          if (room.status === 'lobby' && isSelectableWeapon(msg.weaponId)) {
            player.weaponId = msg.weaponId;
            player.ammoInMag = WEAPONS[msg.weaponId].magSize;
            const cur = room.loadouts.get(clientId) ?? {
              primaryGun: msg.weaponId,
              secondaryGun: 'pistol' as WeaponId,
              grenadeCount: 2,
              ready: false,
            };
            cur.primaryGun = msg.weaponId;
            room.loadouts.set(clientId, cur);
            broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
          }
          return;
        }

        if (msg.type === 'room:set_loadout') {
          if (room.status !== 'lobby') return;
          const cur = room.loadouts.get(clientId) ?? {
            primaryGun: player.weaponId,
            secondaryGun: (player.secondaryGun ?? 'pistol') as WeaponId,
            grenadeCount: 2,
            ready: false,
          };
          if (msg.primaryGun && isSelectableWeapon(msg.primaryGun) && !SIDEARM_WEAPONS.includes(msg.primaryGun)) {
            cur.primaryGun = msg.primaryGun;
            player.weaponId = msg.primaryGun;
            player.ammoInMag = WEAPONS[msg.primaryGun].magSize;
          }
          if (msg.secondaryGun && SIDEARM_WEAPONS.includes(msg.secondaryGun)) {
            cur.secondaryGun = msg.secondaryGun;
            player.secondaryGun = msg.secondaryGun;
          }
          if (typeof msg.ready === 'boolean') {
            cur.ready = msg.ready;
          }
          room.loadouts.set(clientId, cur);
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
          return;
        }

        if (msg.type === 'room:set_profile') {
          if (typeof msg.playerName === 'string') {
            player.name = sanitizeText(msg.playerName, 18, player.name);
          }
          if (msg.avatarUrl === null) {
            player.avatarUrl = undefined;
          } else if (typeof msg.avatarUrl === 'string') {
            player.avatarUrl = sanitizeAvatarUrl(msg.avatarUrl);
          }
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
          return;
        }

        if (msg.type === 'room:start') {
          if (room.hostId !== clientId || room.status !== 'lobby') return;
          if (room.settings.mode !== 'coop' && room.players.size < 2) {
            sendTo(ws, {
              type: 'room:error',
              message: 'Need at least 2 players (invite friends or add Practice Bots) to start.',
            });
            return;
          }
          startRound(room);
          return;
        }

        if (msg.type === 'room:rematch') {
          if (room.hostId !== clientId || room.status !== 'round_end') return;
          if (room.settings.mode !== 'coop' && room.players.size < 2) {
            sendTo(ws, {
              type: 'room:error',
              message: 'Need at least 2 players (invite friends or add Practice Bots) to start.',
            });
            return;
          }
          startRound(room);
          return;
        }

        if (msg.type === 'player:state') {
          if (!checkRate('state', 45, 1000)) return;
          if (typeof msg.matchId === 'string' && msg.matchId !== room.matchId) return;
          if (typeof msg.roundId === 'number' && msg.roundId !== room.roundNumber) return;
          if (!player.alive && !player.downed) return;
          if (room.status === 'playing' || room.status === 'countdown') {
            if (room.status === 'playing') {
              const mapData = generateVoxelMap(room.settings.mapId);
              const maxH = Math.max(12, mapData.sizeY - 3);
              const bound = mapData.arenaHalf;
              const now = Date.now();
              const dtSec = Math.max(0.05, Math.min(1.0, (now - (player.lastMoveAt || now)) / 1000));
              player.lastMoveAt = now;

              let nextX = Number.isFinite(msg.x) ? Math.max(-bound, Math.min(bound, Number(msg.x))) : player.x;
              let nextY = Number.isFinite(msg.y) ? Math.max(0, Math.min(maxH, Number(msg.y))) : player.y;
              let nextZ = Number.isFinite(msg.z) ? Math.max(-bound, Math.min(bound, Number(msg.z))) : player.z;

              // Speedhack / teleport check with generous lag/dash tolerance
              const maxHoriz = 18 * dtSec + 2.5;
              const hDist = Math.hypot(nextX - player.x, nextZ - player.z);
              if (hDist > maxHoriz) {
                nextX = player.x;
                nextZ = player.z;
              }
              const maxVertUp = (room.settings.lowGravity ? 14 : 9) * dtSec + 2.5;
              if (nextY - player.y > maxVertUp) {
                nextY = player.y + maxVertUp;
              }

              // Noclip check against solid voxel blocks
              const colRadius = PLAYER_RADIUS * 0.72;
              const colHeight = player.crouching ? PLAYER_CROUCH_HEIGHT * 0.85 : PLAYER_HEIGHT * 0.85;
              if (!collidesWithMap(mapData.grid, nextX, nextY, nextZ, colRadius, colHeight)) {
                player.x = nextX;
                player.y = nextY;
                player.z = nextZ;
              } else if (!collidesWithMap(mapData.grid, nextX, player.y, player.z, colRadius, colHeight)) {
                player.x = nextX;
              } else if (!collidesWithMap(mapData.grid, player.x, player.y, nextZ, colRadius, colHeight)) {
                player.z = nextZ;
              }
            }
            if (Number.isFinite(msg.yaw)) player.yaw = Number(msg.yaw);
            if (Number.isFinite(msg.pitch)) player.pitch = Math.max(-1.55, Math.min(1.55, Number(msg.pitch)));
            player.crouching = Boolean(msg.crouching) || player.downed;
            player.sprinting = player.downed ? false : Boolean(msg.sprinting);
            player.reviving = player.downed ? false : Boolean(msg.reviving);
            if (isSelectableWeapon(msg.weaponId) && player.weaponId !== 'plasma') {
              player.weaponId = msg.weaponId;
            }
          }
          return;
        }

        if (msg.type === 'player:shoot') {
          if (!checkRate('shoot', 25, 1000)) return;
          processShot(room, player, msg.origin, msg.directions, player.weaponId, msg.roundId, msg.matchId);
          return;
        }

        if (msg.type === 'player:throw_grenade') {
          if (!checkRate('grenade', 4, 2000)) return;
          if (room.status !== 'playing' || !player.alive || player.downed) return;
          if (typeof msg.matchId === 'string' && msg.matchId !== room.matchId) return;
          if (typeof msg.roundId === 'number' && msg.roundId !== room.roundNumber) return;
          const now = Date.now();
          if (player.lastGrenadeAt && now - player.lastGrenadeAt < 800) return;
          if ((player.grenades ?? 0) <= 0) return;
          if (!msg.origin || !msg.velocity) return;
          if (
            !Number.isFinite(msg.velocity.x) ||
            !Number.isFinite(msg.velocity.y) ||
            !Number.isFinite(msg.velocity.z)
          ) {
            return;
          }
          player.lastGrenadeAt = now;
          player.grenades = Math.max(0, (player.grenades ?? 1) - 1);

          const eyeH = player.crouching ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT;
          const speed = Math.hypot(msg.velocity.x, msg.velocity.y, msg.velocity.z) || 1;
          const maxSpd = 22;
          const scale = speed > maxSpd ? maxSpd / speed : 1;

          room.grenades.push({
            id: makeId('grd_'),
            ownerId: player.id,
            ownerTeam: player.team,
            x: player.x,
            y: player.y + eyeH - 0.1,
            z: player.z,
            vx: msg.velocity.x * scale,
            vy: msg.velocity.y * scale,
            vz: msg.velocity.z * scale,
            landed: false,
            landedAt: 0,
            fuseRemainingMs: 2000,
          });
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
          return;
        }

        if (msg.type === 'chat:send') {
          if (!checkRate('chat', 3, 5000)) return;
          const text = sanitizeText(msg.text, 140);
          if (!text) return;
          broadcastRoom(room, {
            type: 'chat:message',
            id: makeId('msg_'),
            sender: player.name,
            team: player.team,
            text,
            timestamp: Date.now(),
          });
        }
      } catch (err) {
        console.warn('[ws] message handler error:', (err as Error)?.message ?? err);
      }
    });

    ws.on('close', () => {
      const count = ipConnections.get(clientIp) || 1;
      if (count <= 1) ipConnections.delete(clientIp);
      else ipConnections.set(clientIp, count - 1);

      if (clients.get(client.id) === client) {
        removeClientFromRoom(client, false);
        clients.delete(client.id);
      }
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const enableHmr = process.env.ENABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: enableHmr ? { server, path: '/__vite_hmr' } : false,
        ws: { server, path: '/__vite_hmr' },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const projectRoot = fs.existsSync(path.resolve(__dirname, 'dist'))
      ? __dirname
      : path.resolve(__dirname, '..');
    const distDir = path.resolve(projectRoot, 'dist');
    const hasDist = fs.existsSync(path.join(distDir, 'index.html'));
    if (hasDist) {
      app.use(
        express.static(distDir, {
          index: false,
          etag: true,
          lastModified: true,
          setHeaders: (res, filePath) => {
            const normalized = filePath.replace(/\\/g, '/');
            const base = path.basename(normalized);
            if (
              base === 'index.html' ||
              base === 'sw.js' ||
              base === 'registerSW.js' ||
              base === 'manifest.webmanifest' ||
              /^workbox-.*\.js$/.test(base)
            ) {
              res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            } else if (normalized.includes('/assets/')) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            } else {
              res.setHeader('Cache-Control', 'public, max-age=86400');
            }
          },
        })
      );
      app.get('/api/*', (_req, res) => {
        res.status(404).json({ ok: false, error: 'API endpoint not found' });
      });
      app.get('*', (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      app.get('/api/*', (_req, res) => {
        res.status(404).json({ ok: false, error: 'API endpoint not found' });
      });
      app.get('/', (_req, res) => {
        res.json({ ok: true, rooms: rooms.size, mode: 'blockops-host' });
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`BlockOps multiplayer server listening on http://0.0.0.0:${PORT}`);
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[server] Received ${signal}, shutting down gracefully...`);

    clearInterval(simInterval);
    clearInterval(heartbeatInterval);
    for (const pend of pendingReconnects.values()) {
      clearTimeout(pend.timer);
    }
    pendingReconnects.clear();

    for (const client of clients.values()) {
      try {
        client.ws.close(1001, 'Server shutting down');
      } catch {
        // ignore
      }
    }

    wss.close(() => {
      server.close(() => {
        console.log('[server] HTTP and WebSocket servers closed.');
        process.exit(0);
      });
    });

    setTimeout(() => {
      console.warn('[server] Forced shutdown after timeout.');
      process.exit(0);
    }, 5000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
