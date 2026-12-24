import {
  ALL_MAPS,
  BOSS_META,
  BOSS_ROTATION,
  BossPhase,
  BossType,
  BossWeaponId,
  CoopEnemySnapshot,
  CoopHazardSnapshot,
  CoopHazardType,
  CoopState,
  CoopSupplySnapshot,
  EnemyArchetype,
  KillFeedEntry,
  MAX_HP,
  MAX_SHIELD,
  MapId,
  MobType,
  PLAYER_CROUCH_EYE_HEIGHT,
  PLAYER_CROUCH_HEIGHT,
  PLAYER_EYE_HEIGHT,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  PlayerState,
  RoomSettings,
  RoomState,
  STANDARD_ENEMY_DAMAGE,
  ServerMessage,
  SupplyDropType,
  SurvivalPhase,
  TeamId,
  Vec3,
  WEAPONS,
  WeaponId,
} from '../shared/types.ts';
import {
  VoxelMapData,
  collidesWithMap,
  findRandomOpenDropPoint,
  findSafeSpawnPoint,
  generateVoxelMap,
  rayIntersectAABB,
  raycastVoxelMap,
} from '../shared/voxelMap.ts';

export interface ServerPlayer extends PlayerState {
  lastShotAt: number;
  lastMoveAt?: number;
  lastGrenadeAt?: number;
  ammoInMag?: number;
  reloadingUntil?: number;
  spawnProtectedUntil?: number;
  reviving?: boolean;
  respawnTimer?: number;
  botTargetYaw?: number;
  botStrafeDir?: number;
  botNextDecisionAt?: number;
  botBurstRemaining?: number;
}

export interface CoopEnemyEntity extends CoopEnemySnapshot {
  speed: number;
  strafeDir: number;
  aiState: 'advance' | 'flank' | 'aiming';
  aimWarmupTimer: number;
  bossChargeTimer: number;
  bossPendingAttack: 'none' | 'railgun' | 'minigun' | 'mortar' | 'emp' | 'lane';
  bossBurstLeft: number;
  empCooldown: number;
  mortarCooldown: number;
  laneCooldown: number;
  nextDecisionAt: number;
  lastShotAt: number;
}

export interface CoopSupplyEntity extends CoopSupplySnapshot {
  life: number;
}

export interface CoopHazardEntity extends CoopHazardSnapshot {
  timer: number;
  telegraphDuration: number;
  activeDuration: number;
  damage: number;
  tickTimer: number;
  hitIds: Set<string>;
}

export interface CoopRuntime {
  wave: number;
  phase: SurvivalPhase;
  waveDuration: number;
  waveTimeLeft: number;
  intermissionTimer: number;
  enemiesDefeated: number;
  bossesDefeated: number;
  bossPhase: BossPhase;
  bossTelegraphText: string | null;
  bossTelegraphTimer: number;
  bannerText: string | null;
  bannerTimer: number;
  pickupToastText: string | null;
  pickupToastTimer: number;
  spawnCooldown: number;
  supplyCooldown: number;
  enemySeq: number;
  supplySeq: number;
  hazardSeq: number;
  enemies: CoopEnemyEntity[];
  supplies: CoopSupplyEntity[];
  hazards: CoopHazardEntity[];
}

export interface CoopRoomLike {
  code: string;
  name: string;
  hostId: string;
  status: 'lobby' | 'countdown' | 'playing' | 'round_end';
  countdownSec: number;
  roundTimeLeft: number;
  roundNumber: number;
  settings: RoomSettings;
  players: Map<string, ServerPlayer>;
  winnerText: string | null;
  winnerId: string | null;
  winnerTeam: TeamId | null;
  roundEndAt: number;
  coop?: CoopRuntime;
}

export interface CoopHostCallbacks {
  makeId: (prefix?: string) => string;
  broadcastRoom: (room: CoopRoomLike, msg: ServerMessage) => void;
  sendToPlayer: (playerId: string, msg: ServerMessage) => void;
}

const REVIVE_DISTANCE = 2.75;
const REVIVE_DURATION_SEC = 2.4;
const DOWNED_BLEEDOUT_SEC = 35;

export function getCoopWaveDuration(wave: number): number {
  return Math.min(120, 20 + (wave - 1) * 10);
}

export function createInitialCoopRuntime(): CoopRuntime {
  const waveDuration = getCoopWaveDuration(1);
  return {
    wave: 1,
    phase: 'wave',
    waveDuration,
    waveTimeLeft: waveDuration,
    intermissionTimer: 0,
    enemiesDefeated: 0,
    bossesDefeated: 0,
    bossPhase: 1,
    bossTelegraphText: null,
    bossTelegraphTimer: 0,
    bannerText: 'WAVE 1 — HOLD OUT 20s!',
    bannerTimer: 3.4,
    pickupToastText: null,
    pickupToastTimer: 0,
    spawnCooldown: 0.7,
    supplyCooldown: 4.5,
    enemySeq: 0,
    supplySeq: 0,
    hazardSeq: 0,
    enemies: [],
    supplies: [],
    hazards: [],
  };
}

export function serializeCoopState(coop?: CoopRuntime): CoopState | undefined {
  if (!coop) return undefined;
  const boss = coop.enemies.find((e) => e.isBoss);
  const bossWeaponName = boss?.bossType
    ? BOSS_META[boss.bossType].abilityLabel
    : boss?.bossWeapon
      ? 'Heavy Core'
      : null;

  return {
    wave: coop.wave,
    phase: coop.phase,
    waveTimeLeft: Math.max(0, Math.ceil(coop.phase === 'intermission' ? coop.intermissionTimer : coop.waveTimeLeft)),
    waveDuration: coop.phase === 'intermission' ? 4 : coop.waveDuration,
    enemiesAlive: coop.enemies.length,
    enemiesDefeated: coop.enemiesDefeated,
    bossesDefeated: coop.bossesDefeated,
    bossName: boss ? boss.name : null,
    bossWeaponName,
    bossPhase: coop.bossPhase,
    bossHp: boss ? boss.hp : 0,
    bossMaxHp: boss ? boss.maxHp : 1,
    bossTelegraphText: coop.bossTelegraphText,
    bannerText: coop.bannerText,
    pickupToastText: coop.pickupToastText,
    enemies: coop.enemies.map((e) => ({
      id: e.id,
      name: e.name,
      isBoss: e.isBoss,
      archetype: e.archetype,
      mobType: e.mobType,
      bossType: e.bossType,
      bossTier: e.bossTier,
      bossWeapon: e.bossWeapon,
      bossPhase: e.bossPhase,
      creeperFuse: e.creeperFuse,
      weaponId: e.weaponId,
      skinVariant: e.skinVariant,
      hp: e.hp,
      maxHp: e.maxHp,
      x: e.x,
      y: e.y,
      z: e.z,
      yaw: e.yaw,
      pitch: e.pitch,
      crouching: e.crouching,
    })),
    supplies: coop.supplies.map((s) => ({
      id: s.id,
      type: s.type,
      x: s.x,
      y: s.y,
      z: s.z,
    })),
    hazards: coop.hazards.map((h) => ({
      id: h.id,
      type: h.type,
      x: h.x,
      y: h.y,
      z: h.z,
      radius: h.radius,
      yaw: h.yaw,
      length: h.length,
      active: h.active,
      progress: h.active
        ? Math.max(0, Math.min(1, h.timer / Math.max(0.1, h.activeDuration)))
        : Math.max(0, Math.min(1, 1 - h.timer / Math.max(0.1, h.telegraphDuration))),
    })),
  };
}

function getStandingPlayers(room: CoopRoomLike): ServerPlayer[] {
  const out: ServerPlayer[] = [];
  for (const p of room.players.values()) {
    if (p.alive && !p.downed) out.push(p);
  }
  return out;
}

function findNearestStandingPlayer(
  room: CoopRoomLike,
  x: number,
  z: number
): { player: ServerPlayer; dist: number } | null {
  let best: ServerPlayer | null = null;
  let bestDist = Infinity;
  for (const p of room.players.values()) {
    if (!p.alive || p.downed) continue;
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < bestDist) {
      best = p;
      bestDist = d;
    }
  }
  return best ? { player: best, dist: bestDist } : null;
}

function checkCoopDefeat(room: CoopRoomLike, cb: CoopHostCallbacks): boolean {
  const standing = getStandingPlayers(room);
  if (standing.length > 0) return false;

  const coop = room.coop;
  room.status = 'round_end';
  room.roundEndAt = Date.now();
  room.winnerId = null;
  room.winnerTeam = null;
  room.winnerText = coop
    ? `Squad Eliminated on Wave ${coop.wave} · ${coop.bossesDefeated} Boss${coop.bossesDefeated === 1 ? '' : 'es'} Defeated`
    : 'Squad Eliminated';
  if (coop) {
    coop.hazards.length = 0;
  }
  return true;
}

function applyCoopDamageToPlayer(
  room: CoopRoomLike,
  target: ServerPlayer,
  rawDamage: number,
  attackerId: string,
  attackerName: string,
  attackerX: number,
  attackerZ: number,
  weaponId: WeaponId,
  cb: CoopHostCallbacks
): void {
  if (!target.alive || target.downed || room.status !== 'playing') return;

  let rem = Math.max(1, Math.round(rawDamage));
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, rem);
    target.shield -= absorbed;
    rem -= absorbed;
  }
  if (rem > 0) {
    target.hp = Math.max(0, target.hp - rem);
  }

  if (!target.isBot) {
    cb.sendToPlayer(target.id, {
      type: 'combat:damaged',
      eventId: cb.makeId('dmg_'),
      attackerId,
      attackerX,
      attackerZ,
      damage: rawDamage,
      remainingHp: target.hp,
      headshot: false,
      roundId: room.roundNumber,
    });
  }

  if (target.hp <= 0) {
    const otherStanding = Array.from(room.players.values()).some(
      (p) => p.id !== target.id && p.alive && !p.downed
    );

    target.alive = false;
    target.sprinting = false;
    target.crouching = true;
    target.revivingTargetId = null;
    target.reviveProgress = 0;

    if (otherStanding) {
      target.downed = true;
      target.downedTimeLeft = DOWNED_BLEEDOUT_SEC;
      if (room.coop) {
        room.coop.bannerText = `${target.name} IS DOWNED — HOLD [F] TO REVIVE!`;
        room.coop.bannerTimer = 3.0;
      }
      const entry: KillFeedEntry = {
        id: cb.makeId('kill_'),
        killerId: attackerId,
        killerName: attackerName,
        killerTeam: 'bravo',
        victimId: target.id,
        victimName: `${target.name} (DOWNED)`,
        victimTeam: 'alpha',
        weaponId,
        headshot: false,
        timestamp: Date.now(),
      };
      cb.broadcastRoom(room, { type: 'combat:kill', entry });
    } else {
      target.downed = false;
      target.downedTimeLeft = 0;
      target.deaths += 1;
      const entry: KillFeedEntry = {
        id: cb.makeId('kill_'),
        killerId: attackerId,
        killerName: attackerName,
        killerTeam: 'bravo',
        victimId: target.id,
        victimName: target.name,
        victimTeam: 'alpha',
        weaponId,
        headshot: false,
        timestamp: Date.now(),
      };
      cb.broadcastRoom(room, { type: 'combat:kill', entry });
      checkCoopDefeat(room, cb);
    }
  }
}

function findOpenCoopSpawn(
  room: CoopRoomLike,
  mapData: VoxelMapData,
  minPlayerDist: number,
  radius: number
): { x: number; y: number; z: number } {
  const standing = getStandingPlayers(room);
  for (let i = 0; i < 24; i++) {
    const sp = mapData.spawns.ffa[Math.floor(Math.random() * mapData.spawns.ffa.length)];
    const raw = {
      x: sp.x + (Math.random() - 0.5) * 4,
      y: sp.y,
      z: sp.z + (Math.random() - 0.5) * 4,
    };
    const safe = findSafeSpawnPoint(mapData.grid, raw, 6);
    if (collidesWithMap(mapData.grid, safe.x, safe.y, safe.z, radius, PLAYER_HEIGHT)) continue;
    const tooClose = standing.some((p) => Math.hypot(p.x - safe.x, p.z - safe.z) < minPlayerDist);
    if (!tooClose) return safe;
  }
  const fallback = findSafeSpawnPoint(mapData.grid, mapData.spawns.bravo[0], 8);
  return { x: fallback.x, y: fallback.y, z: fallback.z };
}

function getSquadScalingMult(playerCount: number): number {
  if (playerCount <= 1) return 1.0;
  if (playerCount === 2) return 1.3;
  if (playerCount === 3) return 1.55;
  return 1.75;
}

function spawnCoopEnemy(room: CoopRoomLike, mapData: VoxelMapData, isBoss: boolean): void {
  const coop = room.coop;
  if (!coop) return;

  const squadSize = Math.max(1, room.players.size);
  const wave = coop.wave;
  const hpTeamScale = 1 + (squadSize - 1) * 0.25;
  const pt = findOpenCoopSpawn(room, mapData, isBoss ? 14 : 11.5, isBoss ? PLAYER_RADIUS * 1.45 : PLAYER_RADIUS);

  coop.enemySeq += 1;
  const id = `coop_e_${coop.enemySeq}`;

  if (isBoss) {
    const bossType: BossType = BOSS_ROTATION[(wave - 1) % BOSS_ROTATION.length];
    const bossTier = Math.floor((wave - 1) / BOSS_ROTATION.length) + 1;
    const meta = BOSS_META[bossType];
    const bossName = bossTier > 1 ? `${meta.name} T${bossTier}` : meta.name;
    const bossWeapon: BossWeaponId =
      bossType === 'ravager' ? 'minigun' : bossType === 'wither' ? 'rocket' : 'railgun';
    const maxHp = Math.round(
      meta.baseHp * (1 + (bossTier - 1) * 0.55 + (wave - 1) * 0.08) * hpTeamScale
    );
    const spawnY = bossType === 'ender_dragon' ? 6.8 : bossType === 'wither' ? 4.0 : pt.y;

    coop.bossPhase = 1;
    coop.enemies.push({
      id,
      name: bossName,
      isBoss: true,
      archetype: 'bruiser',
      mobType: 'zombie',
      bossType,
      bossTier,
      bossWeapon,
      bossPhase: 1,
      creeperFuse: 0,
      weaponId: bossWeapon === 'minigun' ? 'mp5' : bossWeapon === 'railgun' ? 'plasma' : 'ak47',
      skinVariant: 3,
      hp: maxHp,
      maxHp,
      x: pt.x,
      y: spawnY,
      z: pt.z,
      yaw: 0,
      pitch: 0,
      crouching: false,
      speed: meta.speed + (bossTier - 1) * 0.45,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      aiState: 'advance',
      aimWarmupTimer: 0,
      bossChargeTimer: 0,
      bossPendingAttack: 'none',
      bossBurstLeft: 0,
      empCooldown: 5.5,
      mortarCooldown: 4.0,
      laneCooldown: 6.5,
      nextDecisionAt: 0,
      lastShotAt: 0,
    });
    return;
  }

  const mobPool: MobType[] =
    wave <= 1
      ? ['zombie', 'skeleton', 'creeper', 'spider']
      : wave <= 2
        ? ['zombie', 'skeleton', 'creeper', 'spider', 'pillager']
        : ['zombie', 'skeleton', 'creeper', 'spider', 'pillager', 'witch', 'enderman'];
  const mobType = mobPool[Math.floor(Math.random() * mobPool.length)];
  const archetype: EnemyArchetype =
    mobType === 'skeleton' || mobType === 'witch' || mobType === 'pillager'
      ? 'shooter'
      : mobType === 'enderman'
        ? 'bruiser'
        : 'flanker';
  const hpTable: Record<MobType, number> = {
    zombie: 95,
    skeleton: 78,
    creeper: 70,
    spider: 65,
    pillager: 92,
    witch: 112,
    enderman: 150,
  };
  const speedTable: Record<MobType, number> = {
    zombie: 3.4,
    skeleton: 3.25,
    creeper: 3.7,
    spider: 5.1,
    pillager: 3.35,
    witch: 3.1,
    enderman: 4.35,
  };
  const labelTable: Record<MobType, string> = {
    zombie: 'Zombie',
    skeleton: 'Skeleton',
    creeper: 'Creeper',
    spider: 'Spider',
    pillager: 'Pillager',
    witch: 'Witch',
    enderman: 'Enderman',
  };
  const weaponId: WeaponId =
    archetype === 'flanker' ? 'mp5' : archetype === 'bruiser' ? 'ak47' : 'm4a1';
  const maxHp = Math.round((hpTable[mobType] + (wave - 1) * 16) * hpTeamScale);
  const speed = speedTable[mobType] + Math.min(1.3, (wave - 1) * 0.12);

  coop.enemies.push({
    id,
    name: labelTable[mobType],
    isBoss: false,
    archetype,
    mobType,
    creeperFuse: 0,
    weaponId,
    skinVariant: archetype === 'flanker' ? 0 : archetype === 'shooter' ? 1 : 2,
    hp: maxHp,
    maxHp,
    x: pt.x,
    y: pt.y,
    z: pt.z,
    yaw: 0,
    pitch: 0,
    crouching: false,
    speed,
    strafeDir: Math.random() > 0.5 ? 1 : -1,
    aiState: 'advance',
    aimWarmupTimer: 0,
    bossChargeTimer: 0,
    bossPendingAttack: 'none',
    bossBurstLeft: 0,
    empCooldown: 99,
    mortarCooldown: 99,
    laneCooldown: 99,
    nextDecisionAt: 0,
    lastShotAt: 0,
  });
}

function spawnCoopSupplyDrop(
  room: CoopRoomLike,
  mapData: VoxelMapData,
  forcedType?: SupplyDropType
): void {
  const coop = room.coop;
  if (!coop || coop.supplies.length >= 4) return;

  const standing = getStandingPlayers(room);
  const lowHp = standing.some((p) => p.hp < 115);
  const lowShield = standing.some((p) => p.shield < 45);
  const type: SupplyDropType =
    forcedType ??
    (lowHp && Math.random() < 0.48
      ? 'health'
      : lowShield && Math.random() < 0.55
        ? 'shield'
        : Math.random() < 0.36
          ? 'health'
          : Math.random() < 0.68
            ? 'shield'
            : 'weapon');

  const anchors = mapData.dropAnchors;
  let pt: Vec3;
  if (anchors && anchors.length > 0 && Math.random() < 0.65) {
    const free = anchors.filter(
      (a) => !coop.supplies.some((s) => Math.hypot(s.x - a.x, s.z - a.z) < 5)
    );
    const pool = free.length > 0 ? free : anchors;
    const raw = pool[Math.floor(Math.random() * pool.length)];
    pt = findSafeSpawnPoint(mapData.grid, raw, 4);
  } else {
    pt = findRandomOpenDropPoint(mapData.grid, 3, mapData.isLarge ? 35 : 19);
  }

  coop.supplySeq += 1;
  coop.supplies.push({
    id: `coop_sup_${coop.supplySeq}`,
    type,
    x: pt.x,
    y: pt.y,
    z: pt.z,
    life: 28,
  });
}

function spawnHazard(
  coop: CoopRuntime,
  type: CoopHazardType,
  x: number,
  z: number,
  radius: number,
  telegraphDuration: number,
  activeDuration: number,
  damage: number,
  yaw = 0,
  length = 14
): void {
  if (coop.hazards.length >= 8) {
    coop.hazards.shift();
  }
  coop.hazardSeq += 1;
  coop.hazards.push({
    id: `coop_haz_${coop.hazardSeq}`,
    type,
    x,
    y: 0.04,
    z,
    radius,
    yaw,
    length,
    active: false,
    progress: 0,
    timer: telegraphDuration,
    telegraphDuration,
    activeDuration,
    damage,
    tickTimer: 0,
    hitIds: new Set(),
  });
}

function stepRevivalAndBleedout(room: CoopRoomLike, dt: number): void {
  const coop = room.coop;
  if (!coop) return;

  const players = Array.from(room.players.values());
  const downedPlayers = players.filter((p) => p.downed);
  const standingPlayers = players.filter((p) => p.alive && !p.downed);

  // Track active rescuers this tick
  const activeRescuedMap = new Map<string, ServerPlayer>();

  for (const rescuer of standingPlayers) {
    rescuer.revivingTargetId = null;
    if (downedPlayers.length === 0) continue;

    // Humans press F/touch button; Ally Bots auto-revive if close enough or when ordered
    const wantsRevive = Boolean(rescuer.reviving) || rescuer.isBot;
    if (!wantsRevive) continue;

    let nearest: ServerPlayer | null = null;
    let nearestDist = REVIVE_DISTANCE;
    for (const dp of downedPlayers) {
      const d = Math.hypot(dp.x - rescuer.x, dp.z - rescuer.z);
      if (d <= nearestDist) {
        nearestDist = d;
        nearest = dp;
      }
    }

    if (nearest) {
      // Bots only commit to revive if within 2.5m (stepBots walks them toward downed allies)
      if (!rescuer.isBot || nearestDist <= REVIVE_DISTANCE) {
        rescuer.revivingTargetId = nearest.id;
        activeRescuedMap.set(nearest.id, rescuer);
      }
    }
  }

  for (const dp of downedPlayers) {
    const rescuer = activeRescuedMap.get(dp.id);
    if (rescuer) {
      dp.reviveProgress = Math.min(1, dp.reviveProgress + dt / REVIVE_DURATION_SEC);
      if (dp.reviveProgress >= 1) {
        dp.downed = false;
        dp.alive = true;
        dp.hp = 100;
        dp.shield = Math.max(dp.shield, 25);
        dp.downedTimeLeft = 0;
        dp.reviveProgress = 0;
        dp.crouching = false;
        rescuer.revivingTargetId = null;
        coop.pickupToastText = `${rescuer.name} REVIVED ${dp.name}!`;
        coop.pickupToastTimer = 2.6;
      }
    } else {
      dp.reviveProgress = Math.max(0, dp.reviveProgress - dt * 0.45);
      dp.downedTimeLeft -= dt;
      if (dp.downedTimeLeft <= 0) {
        dp.downed = false;
        dp.alive = false;
        dp.downedTimeLeft = 0;
        dp.reviveProgress = 0;
        dp.deaths += 1;
        coop.bannerText = `${dp.name} BLED OUT — REDEPLOYS ON BOSS CLEAR`;
        coop.bannerTimer = 3.0;
      }
    }
  }
}

function handleEnemyKilled(
  room: CoopRoomLike,
  coop: CoopRuntime,
  enemy: CoopEnemyEntity,
  idx: number,
  killer: ServerPlayer,
  weaponId: WeaponId,
  headshot: boolean,
  cb: CoopHostCallbacks
): void {
  coop.enemies.splice(idx, 1);
  coop.enemiesDefeated += 1;
  killer.kills += 1;

  const entry: KillFeedEntry = {
    id: cb.makeId('kill_'),
    killerId: killer.id,
    killerName: killer.name,
    killerTeam: 'alpha',
    victimId: enemy.id,
    victimName: enemy.name,
    victimTeam: 'bravo',
    weaponId,
    headshot,
    timestamp: Date.now(),
  };
  cb.broadcastRoom(room, { type: 'combat:kill', entry });

  if (enemy.isBoss) {
    coop.bossesDefeated += 1;
    coop.hazards.length = 0;
    coop.bossTelegraphText = null;
    coop.bossTelegraphTimer = 0;
    coop.phase = 'intermission';
    coop.intermissionTimer = 4.0;
    coop.bannerText = `BOSS DEFEATED! WAVE ${coop.wave} CLEARED (+60 HP · SQUAD REDEPLOYED)`;
    coop.bannerTimer = 3.8;

    // Clear escort mobs cleanly when Boss falls
    coop.enemies.length = 0;

    // Heal standing players and revive/redeploy downed or fallen teammates
    const mapData = generateVoxelMap(room.settings.mapId);
    let idxSpawn = 0;
    for (const p of room.players.values()) {
      if (p.downed || !p.alive) {
        const sp = mapData.spawns.alpha[idxSpawn % mapData.spawns.alpha.length];
        idxSpawn++;
        p.x = sp.x;
        p.y = sp.y;
        p.z = sp.z;
        p.alive = true;
        p.downed = false;
        p.downedTimeLeft = 0;
        p.reviveProgress = 0;
        p.crouching = false;
        p.hp = 110;
        p.shield = Math.max(p.shield, 35);
      } else {
        p.hp = Math.min(MAX_HP, p.hp + 60);
        p.shield = Math.min(MAX_SHIELD, p.shield + 40);
      }
      p.wins += 1;
    }

    spawnCoopSupplyDrop(room, mapData, 'health');
    spawnCoopSupplyDrop(room, mapData, 'shield');
  }
}

export function processCoopShot(
  room: CoopRoomLike,
  shooter: ServerPlayer,
  origin: Vec3,
  directions: Vec3[],
  _weaponId: WeaponId,
  cb: CoopHostCallbacks
): void {
  const coop = room.coop;
  if (!coop || room.status !== 'playing' || !shooter.alive || shooter.downed) return;
  if (!origin || !Array.isArray(directions) || directions.length === 0) return;
  if (!Number.isFinite(origin.x) || !Number.isFinite(origin.y) || !Number.isFinite(origin.z)) return;

  // Authoritative weapon: always use server-tracked shooter.weaponId
  const weaponId: WeaponId = WEAPONS[shooter.weaponId] ? shooter.weaponId : 'm4a1';
  const weapon = WEAPONS[weaponId];
  const now = Date.now();
  if (shooter.lastShotAt > now) shooter.lastShotAt = 0;
  if (shooter.reloadingUntil && now < shooter.reloadingUntil) return;
  if (now - shooter.lastShotAt < weapon.fireRateMs * 0.72) return;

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

  const enemyHits = new Map<string, { damage: number; headshot: boolean }>();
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

    let bestEnemy: CoopEnemyEntity | null = null;
    let bestHeadshot = false;

    for (const enemy of coop.enemies) {
      const s = enemy.isBoss ? 1.45 : 1.0;
      const headRadius = 0.28 * s;
      const bodyRadius = (PLAYER_RADIUS + 0.08) * s;
      const headBottom = enemy.y + (PLAYER_HEIGHT - 0.48) * s;
      const headTop = enemy.y + (PLAYER_HEIGHT + 0.06) * s;

      const headT = rayIntersectAABB(
        safeOrigin,
        dir,
        enemy.x - headRadius,
        headBottom,
        enemy.z - headRadius,
        enemy.x + headRadius,
        headTop,
        enemy.z + headRadius
      );
      if (headT !== null && headT < maxDist) {
        maxDist = headT;
        bestEnemy = enemy;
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
        enemy.x - bodyRadius,
        enemy.y,
        enemy.z - bodyRadius,
        enemy.x + bodyRadius,
        headBottom,
        enemy.z + bodyRadius
      );
      if (bodyT !== null && bodyT < maxDist) {
        maxDist = bodyT;
        bestEnemy = enemy;
        bestHeadshot = false;
        hitPoint = {
          x: safeOrigin.x + dir.x * bodyT,
          y: safeOrigin.y + dir.y * bodyT,
          z: safeOrigin.z + dir.z * bodyT,
        };
      }
    }

    if (bestEnemy) {
      const falloffStart = weapon.range * 0.5;
      const falloff =
        maxDist > falloffStart
          ? Math.max(0.6, 1 - ((maxDist - falloffStart) / (weapon.range - falloffStart)) * 0.4)
          : 1;
      const dmg = Math.round(
        weapon.damage * (bestHeadshot ? weapon.headshotMult : 1) * falloff
      );
      const prev = enemyHits.get(bestEnemy.id);
      if (prev) {
        prev.damage += dmg;
        prev.headshot = prev.headshot || bestHeadshot;
      } else {
        enemyHits.set(bestEnemy.id, { damage: dmg, headshot: bestHeadshot });
      }
    }

    cb.broadcastRoom(room, {
      type: 'combat:shot',
      shot: {
        eventId: cb.makeId('shot_'),
        shooterId: shooter.id,
        weaponId,
        origin: safeOrigin,
        hitPoint,
        hitPlayerId: bestEnemy ? bestEnemy.id : null,
        headshot: bestHeadshot,
        damage: bestEnemy ? enemyHits.get(bestEnemy.id)?.damage ?? 0 : 0,
        isPlasma: weaponId === 'plasma',
      },
    });
  }

  for (const [enemyId, hit] of enemyHits.entries()) {
    const idx = coop.enemies.findIndex((e) => e.id === enemyId);
    if (idx === -1) continue;
    const enemy = coop.enemies[idx];
    enemy.hp = Math.max(0, enemy.hp - hit.damage);
    shooter.damageDealt += hit.damage;
    const killed = enemy.hp <= 0;

    if (!shooter.isBot) {
      cb.sendToPlayer(shooter.id, {
        type: 'combat:hit',
        eventId: cb.makeId('hit_'),
        targetId: enemy.id,
        damage: hit.damage,
        headshot: hit.headshot,
        killed,
        remainingHp: enemy.hp,
        roundId: room.roundNumber,
      });
    }

    if (killed) {
      handleEnemyKilled(room, coop, enemy, idx, shooter, weaponId, hit.headshot, cb);
    }
  }
}

export function stepCoopRoom(room: CoopRoomLike, dt: number, cb: CoopHostCallbacks): void {
  const coop = room.coop;
  if (!coop || room.status !== 'playing') return;

  const mapData = generateVoxelMap(room.settings.mapId);
  const now = Date.now();
  const squadSize = Math.max(1, room.players.size);

  if (coop.bannerTimer > 0) {
    coop.bannerTimer -= dt;
    if (coop.bannerTimer <= 0) coop.bannerText = null;
  }
  if (coop.pickupToastTimer > 0) {
    coop.pickupToastTimer -= dt;
    if (coop.pickupToastTimer <= 0) coop.pickupToastText = null;
  }
  if (coop.bossTelegraphTimer > 0) {
    coop.bossTelegraphTimer -= dt;
    if (coop.bossTelegraphTimer <= 0) coop.bossTelegraphText = null;
  }

  // 1. Revival & Downed Bleedout
  stepRevivalAndBleedout(room, dt);
  if (checkCoopDefeat(room, cb)) return;

  // 2. Wave / Boss / Intermission State Machine
  if (coop.phase === 'wave') {
    coop.waveTimeLeft -= dt;
    room.roundTimeLeft = Math.max(0, Math.ceil(coop.waveTimeLeft));
    if (coop.waveTimeLeft <= 0) {
      coop.waveTimeLeft = 0;
      coop.phase = 'boss';
      spawnCoopEnemy(room, mapData, true);
      coop.bannerText = `WAVE ${coop.wave} BOSS INCOMING — DEFEAT TO ADVANCE!`;
      coop.bannerTimer = 3.8;
    }
  } else if (coop.phase === 'intermission') {
    coop.intermissionTimer -= dt;
    room.roundTimeLeft = Math.max(0, Math.ceil(coop.intermissionTimer));
    if (coop.intermissionTimer <= 0) {
      coop.wave += 1;
      coop.phase = 'wave';
      coop.waveDuration = getCoopWaveDuration(coop.wave);
      coop.waveTimeLeft = coop.waveDuration;
      room.roundTimeLeft = coop.waveDuration;

      // Rotate arena every 3 waves
      if (coop.wave > 1 && coop.wave % 3 === 1) {
        const nextMap: MapId =
          ALL_MAPS[(ALL_MAPS.indexOf(room.settings.mapId) + 1) % ALL_MAPS.length];
        room.settings.mapId = nextMap;
        const nextMapData = generateVoxelMap(nextMap);
        let idx = 0;
        for (const p of room.players.values()) {
          const sp = nextMapData.spawns.alpha[idx % nextMapData.spawns.alpha.length];
          idx++;
          p.x = sp.x;
          p.y = sp.y;
          p.z = sp.z;
        }
      }

      coop.bannerText = `WAVE ${coop.wave} — SURVIVE ${coop.waveDuration}s!`;
      coop.bannerTimer = 3.2;
      coop.spawnCooldown = 0.6;
    }
  } else {
    room.roundTimeLeft = 0;
  }

  // 3. Balanced Non-Linear Squad Scaling & Strict maxActiveMobs Cap (6–10)
  const squadMult = getSquadScalingMult(squadSize);
  const maxActiveMobs = Math.max(6, Math.min(10, Math.round((4 + coop.wave * 0.7) * squadMult)));
  const desiredMobs =
    coop.phase === 'intermission'
      ? 0
      : coop.phase === 'boss'
        ? Math.min(4, Math.max(2, Math.round(2 * squadMult)))
        : maxActiveMobs;

  const nonBossCount = coop.enemies.filter((e) => !e.isBoss).length;
  if (nonBossCount < desiredMobs) {
    coop.spawnCooldown -= dt;
    if (coop.spawnCooldown <= 0) {
      spawnCoopEnemy(room, mapData, false);
      // Staggered spawn pacing: 1 mob every 1.5s–2.5s
      coop.spawnCooldown = Math.max(1.5, Math.min(2.5, 2.5 - coop.wave * 0.09 - (squadMult - 1) * 0.35));
    }
  }

  // 4. Guaranteed Periodic Medikit/Armor Supply Drops During Waves
  coop.supplyCooldown -= dt;
  if (coop.supplyCooldown <= 0) {
    const forced: SupplyDropType = Math.random() < 0.5 ? 'health' : 'shield';
    spawnCoopSupplyDrop(room, mapData, Math.random() < 0.72 ? forced : undefined);
    coop.supplyCooldown = coop.phase === 'boss' ? 6.5 : 8.0;
  }

  for (let i = coop.supplies.length - 1; i >= 0; i--) {
    const s = coop.supplies[i];
    s.life -= dt;
    if (s.life <= 0) {
      coop.supplies.splice(i, 1);
      continue;
    }

    for (const p of room.players.values()) {
      if (!p.alive || p.downed) continue;
      const dist = Math.hypot(p.x - s.x, p.z - s.z);
      if (dist <= 1.65 && Math.abs(p.y - s.y) < 1.8) {
        if (s.type === 'health') {
          p.hp = Math.min(MAX_HP, p.hp + 80);
          coop.pickupToastText = `${p.name} PICKED UP MEDKIT (+80 HP)`;
        } else if (s.type === 'shield') {
          p.shield = Math.min(MAX_SHIELD, p.shield + 65);
          coop.pickupToastText = `${p.name} EQUIPPED SHIELD (+65 ARMOR)`;
        } else {
          p.weaponId = 'plasma';
          p.shield = Math.min(MAX_SHIELD, p.shield + 25);
          coop.pickupToastText = `${p.name} EQUIPPED X-9 PLASMA PULSE!`;
        }
        coop.pickupToastTimer = 2.6;
        coop.supplies.splice(i, 1);
        break;
      }
    }
  }

  // 5. Telegraphed Arena Hazards (Mortars, EMP Rings, Plasma Lanes)
  for (let i = coop.hazards.length - 1; i >= 0; i--) {
    const h = coop.hazards[i];
    h.timer -= dt;

    if (!h.active) {
      if (h.timer <= 0) {
        h.active = true;
        h.timer = h.activeDuration;
        h.tickTimer = 0;

        if (h.type === 'mortar' || h.type === 'emp_ring') {
          for (const p of room.players.values()) {
            if (!p.alive || p.downed) continue;
            const d = Math.hypot(p.x - h.x, p.z - h.z);
            if (d <= h.radius + 0.35 && !h.hitIds.has(p.id)) {
              h.hitIds.add(p.id);
              applyCoopDamageToPlayer(
                room,
                p,
                h.damage,
                'coop_hazard',
                h.type === 'emp_ring' ? 'EMP Shockwave' : 'Boss Mortar',
                h.x,
                h.z,
                'plasma',
                cb
              );
            }
          }
        }
      }
    } else {
      if (h.type === 'hazard_lane') {
        h.tickTimer -= dt;
        if (h.tickTimer <= 0) {
          h.tickTimer = 0.45;
          const halfLen = (h.length ?? 14) * 0.5;
          const sinY = Math.sin(h.yaw ?? 0);
          const cosY = Math.cos(h.yaw ?? 0);
          for (const p of room.players.values()) {
            if (!p.alive || p.downed) continue;
            const dx = p.x - h.x;
            const dz = p.z - h.z;
            const along = Math.abs(-sinY * dx - cosY * dz);
            const perp = Math.abs(cosY * dx - sinY * dz);
            if (along <= halfLen && perp <= h.radius) {
              applyCoopDamageToPlayer(
                room,
                p,
                h.damage,
                'coop_hazard',
                'Plasma Barrage Lane',
                h.x,
                h.z,
                'plasma',
                cb
              );
            }
          }
        }
      }

      if (h.timer <= 0) {
        coop.hazards.splice(i, 1);
      }
    }
  }

  // 6. Enemy & Multi-Phase Boss AI
  for (let i = 0; i < coop.enemies.length; i++) {
    const e = coop.enemies[i];
    const targetInfo = findNearestStandingPlayer(room, e.x, e.z);
    if (!targetInfo) continue;

    const target = targetInfo.player;
    const dist = targetInfo.dist;
    const scale = e.isBoss ? 1.45 : 1.0;
    const radius = PLAYER_RADIUS * scale;
    const colH = PLAYER_HEIGHT * scale;

    const eyeOrigin: Vec3 = { x: e.x, y: e.y + 1.5 * scale, z: e.z };
    const targetEye: Vec3 = {
      x: target.x,
      y: target.y + (target.crouching ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT) - 0.12,
      z: target.z,
    };
    const toTarget: Vec3 = {
      x: (targetEye.x - eyeOrigin.x) / (dist || 1),
      y: (targetEye.y - eyeOrigin.y) / (dist || 1),
      z: (targetEye.z - eyeOrigin.z) / (dist || 1),
    };
    const wall = raycastVoxelMap(mapData.grid, eyeOrigin, toTarget, dist);
    const hasLos = !wall || wall.distance >= dist - 0.35;

    if (now > e.nextDecisionAt) {
      e.nextDecisionAt = now + 700 + Math.random() * 750;
      e.strafeDir = Math.random() > 0.5 ? 1 : -1;
    }

    const dx = target.x - e.x;
    const dz = target.z - e.z;
    const horiz = Math.hypot(dx, dz) || 1;
    const desiredYaw = Math.atan2(-dx, -dz);
    const desiredPitch = Math.atan2(targetEye.y - eyeOrigin.y, horiz);

    let yDiff = desiredYaw - e.yaw;
    while (yDiff > Math.PI) yDiff -= Math.PI * 2;
    while (yDiff < -Math.PI) yDiff += Math.PI * 2;
    e.yaw += yDiff * Math.min(1, dt * (e.isBoss ? 7.5 : 10));
    e.pitch += (desiredPitch - e.pitch) * Math.min(1, dt * 8);

    // Boss Multi-Phase Transitions & Weapons
    let phaseMult = 1;
    if (e.isBoss) {
      const hpRatio = e.hp / Math.max(1, e.maxHp);
      const nextPhase: BossPhase = hpRatio <= 0.3 ? 3 : hpRatio <= 0.65 ? 2 : 1;
      if (nextPhase > (e.bossPhase ?? 1)) {
        e.bossPhase = nextPhase;
        coop.bossPhase = nextPhase;
        if (nextPhase === 2) {
          coop.bannerText = `${e.name.toUpperCase()} — PHASE 2: WEAPONS OVERCLOCKED!`;
          coop.bannerTimer = 3.2;
          spawnCoopEnemy(room, mapData, false);
        } else {
          coop.bannerText = `${e.name.toUpperCase()} — PHASE 3 ENRAGE!`;
          coop.bannerTimer = 3.4;
          spawnCoopEnemy(room, mapData, false);
          spawnCoopSupplyDrop(room, mapData, 'health');
        }
      }
      phaseMult = e.bossPhase === 3 ? 1.38 : e.bossPhase === 2 ? 1.18 : 1.0;

      // Boss Telegraphed Mortar Strikes (Phase 1+: 1 strike, Phase 2: 2 strikes, Phase 3: 3 strikes)
      e.mortarCooldown -= dt * phaseMult;
      if (e.mortarCooldown <= 0) {
        e.mortarCooldown = e.bossPhase === 3 ? 4.4 : e.bossPhase === 2 ? 5.4 : 6.8;
        const strikeCount = e.bossPhase === 3 ? 3 : e.bossPhase === 2 ? 2 : 1;
        const candidates = getStandingPlayers(room);
        for (let k = 0; k < strikeCount; k++) {
          const p = candidates[k % candidates.length];
          const jx = (k > 0 ? (Math.random() - 0.5) * 4.5 : 0);
          const jz = (k > 0 ? (Math.random() - 0.5) * 4.5 : 0);
          spawnHazard(coop, 'mortar', p.x + jx, p.z + jz, 3.4, 1.25, 0.45, 28 + coop.wave * 2);
        }
        coop.bossTelegraphText = 'MORTAR STRIKE INCOMING — EVADE RED CIRCLES!';
        coop.bossTelegraphTimer = 1.35;
      }

      // Boss Suppressing Plasma / Gatling Lane (Phase 2+)
      if ((e.bossPhase ?? 1) >= 2) {
        e.laneCooldown -= dt * phaseMult;
        if (e.laneCooldown <= 0) {
          e.laneCooldown = e.bossPhase === 3 ? 5.8 : 7.5;
          const midX = e.x + (-Math.sin(e.yaw)) * 7.5;
          const midZ = e.z + (-Math.cos(e.yaw)) * 7.5;
          spawnHazard(coop, 'hazard_lane', midX, midZ, 1.65, 1.15, 2.1, 11, e.yaw, 15);
          coop.bossTelegraphText = 'HEAVY SUPPRESSIVE LANE LOCKED — STRAFE CLEAR!';
          coop.bossTelegraphTimer = 1.25;
        }
      }

      // Boss EMP Shockwave (close range or Phase 3)
      e.empCooldown -= dt * phaseMult;
      if (e.empCooldown <= 0 && (dist < 10.5 || e.bossPhase === 3)) {
        e.empCooldown = e.bossPhase === 3 ? 6.2 : 8.5;
        spawnHazard(coop, 'emp_ring', e.x, e.z, 9.2, 1.2, 0.45, 26);
        coop.bossTelegraphText = 'BOSS EMP SHOCKWAVE CHARGING — DASH BACK!';
        coop.bossTelegraphTimer = 1.25;
      }
    }

    // Movement
    let moveX = 0;
    let moveZ = 0;
    const moveSpeed = e.speed * phaseMult;
    const prefMin = e.isBoss ? 8 : e.archetype === 'flanker' ? 3.5 : 7;
    const prefMax = e.isBoss ? 15 : e.archetype === 'flanker' ? 7 : 13;

    if (hasLos) {
      const fwdPush = dist > prefMax ? 0.72 : dist < prefMin ? -0.45 : 0.08;
      const strafeWeight = e.archetype === 'flanker' ? 0.92 : 0.68;
      moveX = (-Math.sin(e.yaw) * fwdPush + Math.cos(e.yaw) * e.strafeDir * strafeWeight) * moveSpeed;
      moveZ = (-Math.cos(e.yaw) * fwdPush - Math.sin(e.yaw) * e.strafeDir * strafeWeight) * moveSpeed;
    } else {
      moveX = (-Math.sin(desiredYaw) + Math.cos(desiredYaw) * e.strafeDir * 0.25) * moveSpeed;
      moveZ = (-Math.cos(desiredYaw) - Math.sin(desiredYaw) * e.strafeDir * 0.25) * moveSpeed;
    }

    const nx = e.x + moveX * dt;
    if (!collidesWithMap(mapData.grid, nx, e.y, e.z, radius, colH)) {
      e.x = nx;
    } else if (!collidesWithMap(mapData.grid, nx, e.y + 1.05, e.z, radius, colH)) {
      e.x = nx;
      e.y += 1.0;
    } else {
      e.strafeDir = -e.strafeDir;
    }

    const nz = e.z + moveZ * dt;
    if (!collidesWithMap(mapData.grid, e.x, e.y, nz, radius, colH)) {
      e.z = nz;
    } else if (!collidesWithMap(mapData.grid, e.x, e.y + 1.05, nz, radius, colH)) {
      e.z = nz;
      e.y += 1.0;
    } else {
      e.strafeDir = -e.strafeDir;
    }

    if (e.y > 0.05 && !collidesWithMap(mapData.grid, e.x, e.y - 0.12, e.z, radius, colH)) {
      e.y = Math.max(0.05, e.y - 9.8 * dt);
    }

    // Direct Gunfire (Standard enemies = 15 HP per hit; Boss heavy rail/minigun salvos)
    if (hasLos && Math.abs(yDiff) < 0.32 && dist < (e.isBoss ? 52 : 38)) {
      if (e.isBoss) {
        const fireInterval =
          e.bossWeapon === 'minigun'
            ? Math.round(210 / phaseMult)
            : e.bossWeapon === 'railgun'
              ? Math.round(1350 / phaseMult)
              : Math.round(920 / phaseMult);
        if (now - e.lastShotAt >= fireInterval) {
          e.lastShotAt = now;
          const accRoll = Math.random();
          const hitProb = e.bossWeapon === 'railgun' ? 0.65 : e.bossWeapon === 'minigun' ? 0.32 : 0.48;
          const hitPlayer = accRoll < hitProb;
          const hitPt: Vec3 = hitPlayer
            ? { ...targetEye }
            : {
                x: targetEye.x + (Math.random() - 0.5) * 2.4,
                y: targetEye.y + (Math.random() - 0.5) * 1.2,
                z: targetEye.z + (Math.random() - 0.5) * 2.4,
              };
          cb.broadcastRoom(room, {
            type: 'combat:shot',
            shot: {
              eventId: cb.makeId('shot_'),
              shooterId: e.id,
              weaponId: e.weaponId,
              origin: eyeOrigin,
              hitPoint: hitPt,
              hitPlayerId: hitPlayer ? target.id : null,
              headshot: false,
              damage: hitPlayer ? (e.bossWeapon === 'minigun' ? 12 : 24) : 0,
              isPlasma: true,
            },
          });
          if (hitPlayer) {
            applyCoopDamageToPlayer(
              room,
              target,
              e.bossWeapon === 'minigun' ? 12 : 24,
              e.id,
              e.name,
              e.x,
              e.z,
              e.weaponId,
              cb
            );
          }
        }
      } else {
        const interval = Math.max(480, 920 - coop.wave * 35);
        if (now - e.lastShotAt >= interval) {
          e.lastShotAt = now;
          const hitChance = Math.min(0.62, 0.36 + coop.wave * 0.028);
          const hitPlayer = Math.random() < hitChance;
          const hitPt: Vec3 = hitPlayer
            ? { ...targetEye }
            : {
                x: targetEye.x + (Math.random() - 0.5) * 2.6,
                y: targetEye.y + (Math.random() - 0.5) * 1.3,
                z: targetEye.z + (Math.random() - 0.5) * 2.6,
              };
          cb.broadcastRoom(room, {
            type: 'combat:shot',
            shot: {
              eventId: cb.makeId('shot_'),
              shooterId: e.id,
              weaponId: e.weaponId,
              origin: eyeOrigin,
              hitPoint: hitPt,
              hitPlayerId: hitPlayer ? target.id : null,
              headshot: false,
              damage: hitPlayer ? STANDARD_ENEMY_DAMAGE : 0,
            },
          });
          if (hitPlayer) {
            applyCoopDamageToPlayer(
              room,
              target,
              STANDARD_ENEMY_DAMAGE,
              e.id,
              e.name,
              e.x,
              e.z,
              e.weaponId,
              cb
            );
          }
        }
      }
    }
  }
}

export function stepCoopAllyBot(
  room: CoopRoomLike,
  bot: ServerPlayer,
  dt: number,
  mapData: VoxelMapData,
  now: number,
  cb: CoopHostCallbacks
): void {
  const coop = room.coop;
  if (!coop || !bot.alive || bot.downed) return;

  // Priority 1: Walk toward downed human/squadmate to revive!
  const downedAlly = Array.from(room.players.values()).find((p) => p.downed);
  if (downedAlly) {
    const dx = downedAlly.x - bot.x;
    const dz = downedAlly.z - bot.z;
    const dist = Math.hypot(dx, dz);
    bot.yaw = Math.atan2(-dx, -dz);
    bot.pitch = 0;
    if (dist > 1.8) {
      const speed = 5.0;
      const nx = bot.x + (-Math.sin(bot.yaw)) * speed * dt;
      const nz = bot.z + (-Math.cos(bot.yaw)) * speed * dt;
      if (!collidesWithMap(mapData.grid, nx, bot.y, bot.z, PLAYER_RADIUS, PLAYER_HEIGHT)) bot.x = nx;
      if (!collidesWithMap(mapData.grid, bot.x, bot.y, nz, PLAYER_RADIUS, PLAYER_HEIGHT)) bot.z = nz;
    }
    return;
  }

  // Priority 2: Engage nearest Co-op enemy
  let nearest: CoopEnemyEntity | null = null;
  let nearestDist = Infinity;
  let hasLos = false;
  for (const e of coop.enemies) {
    const d = Math.hypot(e.x - bot.x, e.z - bot.z);
    const eyeOrigin: Vec3 = { x: bot.x, y: bot.y + PLAYER_EYE_HEIGHT, z: bot.z };
    const targetEye: Vec3 = { x: e.x, y: e.y + (e.isBoss ? 1.8 : 1.3), z: e.z };
    const dir: Vec3 = {
      x: (targetEye.x - eyeOrigin.x) / (d || 1),
      y: (targetEye.y - eyeOrigin.y) / (d || 1),
      z: (targetEye.z - eyeOrigin.z) / (d || 1),
    };
    const wall = raycastVoxelMap(mapData.grid, eyeOrigin, dir, d);
    const clear = !wall || wall.distance >= d - 0.35;
    if (clear && (!hasLos || d < nearestDist)) {
      nearest = e;
      nearestDist = d;
      hasLos = true;
    } else if (!hasLos && d < nearestDist) {
      nearest = e;
      nearestDist = d;
    }
  }

  if (!nearest) return;

  const dx = nearest.x - bot.x;
  const dz = nearest.z - bot.z;
  const dy = nearest.y + (nearest.isBoss ? 1.75 : 1.32) - (bot.y + PLAYER_EYE_HEIGHT);
  const horiz = Math.hypot(dx, dz) || 1;
  bot.yaw = Math.atan2(-dx, -dz);
  bot.pitch = Math.atan2(dy, horiz);

  if (now > (bot.botNextDecisionAt ?? 0)) {
    bot.botNextDecisionAt = now + 800;
    bot.botStrafeDir = Math.random() > 0.5 ? 1 : -1;
  }

  const speed = 4.5;
  let moveX = 0;
  let moveZ = 0;
  if (hasLos) {
    const push = nearestDist > 13 ? 0.65 : nearestDist < 5 ? -0.5 : 0.05;
    const strafe = bot.botStrafeDir ?? 1;
    moveX = (-Math.sin(bot.yaw) * push + Math.cos(bot.yaw) * strafe * 0.68) * speed;
    moveZ = (-Math.cos(bot.yaw) * push - Math.sin(bot.yaw) * strafe * 0.68) * speed;

    const weapon = WEAPONS[bot.weaponId];
    if (now - bot.lastShotAt >= weapon.fireRateMs * 2.15) {
      const origin: Vec3 = { x: bot.x, y: bot.y + PLAYER_EYE_HEIGHT, z: bot.z };
      const aimDir: Vec3 = {
        x: -Math.sin(bot.yaw) * Math.cos(bot.pitch) + (Math.random() - 0.5) * 0.06,
        y: Math.sin(bot.pitch) + (Math.random() - 0.5) * 0.045,
        z: -Math.cos(bot.yaw) * Math.cos(bot.pitch) + (Math.random() - 0.5) * 0.06,
      };
      processCoopShot(room, bot, origin, [aimDir], bot.weaponId, cb);
    }
  } else {
    moveX = -Math.sin(bot.yaw) * speed;
    moveZ = -Math.cos(bot.yaw) * speed;
  }

  const nx = bot.x + moveX * dt;
  if (!collidesWithMap(mapData.grid, nx, bot.y, bot.z, PLAYER_RADIUS, PLAYER_HEIGHT)) bot.x = nx;
  else if (!collidesWithMap(mapData.grid, nx, bot.y + 1.05, bot.z, PLAYER_RADIUS, PLAYER_HEIGHT)) {
    bot.x = nx;
    bot.y += 1.0;
  }
  const nz = bot.z + moveZ * dt;
  if (!collidesWithMap(mapData.grid, bot.x, bot.y, nz, PLAYER_RADIUS, PLAYER_HEIGHT)) bot.z = nz;
  else if (!collidesWithMap(mapData.grid, bot.x, bot.y + 1.05, nz, PLAYER_RADIUS, PLAYER_HEIGHT)) {
    bot.z = nz;
    bot.y += 1.0;
  }
  if (bot.y > 0.05 && !collidesWithMap(mapData.grid, bot.x, bot.y - 0.12, bot.z, PLAYER_RADIUS, PLAYER_HEIGHT)) {
    bot.y = Math.max(0.05, bot.y - 9.8 * dt);
  }
}
