import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { CamoId, getCamoSpec } from '../shared/progression';
import {
  DEFAULT_SETTINGS,
  GameSettings,
  GraphicsQuality,
} from '../shared/settings';
import {
  ALL_MAPS,
  AnimalSnapshot,
  BOSS_META,
  BOSS_ROTATION,
  BossType,
  BossWeaponId,
  CoopHazardSnapshot,
  DIFFICULTY_CONFIGS,
  EnemyArchetype,
  GameMode,
  GrenadeSnapshot,
  KillFeedEntry,
  MAX_HP,
  MAX_SHIELD,
  MapId,
  MinimapEnemyBlip,
  MinimapHazardBlip,
  MinimapSnapshot,
  MinimapSupplyBlip,
  MinimapTeammateBlip,
  MobType,
  PLAYER_CROUCH_EYE_HEIGHT,
  PLAYER_CROUCH_HEIGHT,
  PLAYER_EYE_HEIGHT,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  PickupToastData,
  PlayerState,
  RoomState,
  SHOTGUN_WEAPONS,
  SIDEARM_WEAPONS,
  SNIPER_SCOPE_WEAPONS,
  STANDARD_ENEMY_DAMAGE,
  SUPPLY_WEAPONS,
  ShotVisualEvent,
  SupplyClaimEvent,
  SupplyDropType,
  SurvivalDifficulty,
  SurvivalHudState,
  SurvivalPhase,
  TeamId,
  Vec3,
  WEAPONS,
  WeaponId,
} from '../shared/types';
import {
  VoxelMapData,
  collidesWithMap,
  findRandomOpenDropPoint,
  findSafeSpawnPoint,
  generateVoxelMap,
  rayIntersectAABB,
  raycastVoxelMap,
} from '../shared/voxelMap';
import { soundEngine } from './audio';
import { VoxelAnimalRig, VoxelCharacterRig, createVoxelAnimal, createVoxelCharacter } from './characterModel';
import { BuiltMap, buildVoxelArena } from './mapBuilder';
import {
  MinecraftMobRig,
  configureMinecraftMobRenderer,
  createMinecraftBossRig,
  createMinecraftMobRig,
} from './minecraftMobs';
import { BuiltPickupModel, createPickupModel } from './pickupModels';
import { WeaponViewModel, createWeaponViewModel } from './weaponViewModel';

export interface LocalHudSnapshot {
  ammoInMag: number;
  magSize: number;
  reserveAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  activeSlot: 'primary' | 'pistol';
  weaponId: WeaponId;
  ads: boolean;
  sprinting: boolean;
  crouching: boolean;
  crosshairSpread: number;
  pointerLocked: boolean;
  isSniperScoped: boolean;
  targetLocked: boolean;
  defaultAimEnabled: boolean;
  fps: number;
  frameTimeMs: number;
  dashCooldownRatio: number;
  grenades: number;
  holdingGrenade: boolean;
  nearbyGrenadeAngle: number | null;
}

export interface EngineCallbacks {
  onSendState: (state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    crouching: boolean;
    sprinting: boolean;
    reviving?: boolean;
    weaponId: WeaponId;
    roundId?: number;
    matchId?: string;
  }) => void;
  onSendShoot: (
    origin: Vec3,
    directions: Vec3[],
    weaponId: WeaponId,
    roundId?: number,
    matchId?: string
  ) => void;
  onSendThrowGrenade?: (
    origin: Vec3,
    velocity: Vec3,
    roundId?: number,
    matchId?: string
  ) => void;
  onHudUpdate: (hud: LocalHudSnapshot) => void;
  onPointerLockChange: (locked: boolean) => void;
  onPauseRequest: () => void;
  onSurvivalUpdate?: (state: SurvivalHudState) => void;
  onSurvivalHit?: (damage: number, headshot: boolean, killed: boolean) => void;
  onSurvivalDamaged?: (damage: number, hitAngleRad?: number) => void;
  onSurvivalKill?: (entry: KillFeedEntry) => void;
  onMinimapUpdate?: (snapshot: MinimapSnapshot) => void;
  onSunFlareUpdate?: (flare: SunFlareState) => void;
}

export interface SunFlareState {
  visible: boolean;
  xPct: number;
  yPct: number;
  intensity: number;
}

interface TracerFX {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface SparkFX {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface RocketFX {
  mesh: THREE.Mesh;
  kind: 'rocket' | 'arrow' | 'bolt' | 'potion' | 'wither_skull';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  life: number;
  gravity: number;
  splashRadius: number;
  appliesWither?: boolean;
  leavesPool?: 'potion' | 'dragon_breath';
}

interface GroundPoolFX {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  radius: number;
  damagePerTick: number;
  tickTimer: number;
  life: number;
  appliesWither?: boolean;
}

interface ShellCasingFX {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  life: number;
  bounced: boolean;
}

interface SmokePuffFX {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface BulletHoleFX {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface PlayerRocketFX {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  radius: number;
  life: number;
  smokeTimer: number;
}

interface SupplyDrop {
  id: string;
  type: SupplyDropType;
  weaponId?: WeaponId;
  x: number;
  y: number;
  z: number;
  life: number;
  bobPhase: number;
  group: THREE.Group;
  builtPickup?: BuiltPickupModel;
}

interface RemoteActor {
  rig: VoxelCharacterRig;
  team: string;
  skinVariant: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  targetPitch: number;
  crouching: boolean;
  alive: boolean;
  downed: boolean;
  lastHp: number;
  hitFlashTimer: number;
}

interface CoopActor {
  id: string;
  isBoss: boolean;
  mobType?: MobType;
  bossType?: BossType;
  bossWeapon?: BossWeaponId;
  skinVariant: number;
  weaponId: WeaponId;
  rig: MinecraftMobRig;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  targetPitch: number;
  crouching: boolean;
  creeperFuse: number;
  lastHp: number;
  hitFlashTimer: number;
}

interface CoopHazardVisual {
  id: string;
  type: CoopHazardSnapshot['type'];
  mesh: THREE.Mesh;
  active: boolean;
  progress: number;
}

interface SurvivalEnemy {
  id: string;
  name: string;
  isBoss: boolean;
  archetype: EnemyArchetype;
  mobType: MobType;
  bossType?: BossType;
  bossTier?: number;
  bossWeapon?: BossWeaponId;
  weaponId: WeaponId;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  speed: number;
  strafeDir: number;
  aiState: 'advance' | 'flank' | 'seek_cover' | 'aiming';
  aimWarmupTimer: number;
  creeperFuse: number;
  abilityCooldown: number;
  bossChargeTimer: number;
  bossPendingAttack: 'none' | 'shockwave' | 'dash' | 'teleport' | 'wither_skull' | 'dragon_breath' | 'dragon_dive';
  bossBurstLeft: number;
  empCooldown: number;
  flightAngle: number;
  hoverY: number;
  nextDecisionAt: number;
  lastShotAt: number;
  hitFlashTimer: number;
  rig: MinecraftMobRig;
}

const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _startVec = new THREE.Vector3();
const _endVec = new THREE.Vector3();
const _eyeVec: Vec3 = { x: 0, y: 0, z: 0 };
const _fwdVec: Vec3 = { x: 0, y: 0, z: -1 };
const _losDirVec: Vec3 = { x: 0, y: 0, z: -1 };
const _enemyOrigin: Vec3 = { x: 0, y: 0, z: 0 };
const _enemyTarget: Vec3 = { x: 0, y: 0, z: 0 };
const _enemyDir: Vec3 = { x: 0, y: 0, z: 0 };

interface AimCandidate {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  aimY: number;
}

const DASH_COOLDOWN_SEC = 2.2;
const DASH_DURATION_SEC = 0.18;
const DASH_IFRAME_SEC = 0.25;

function getWaveDuration(wave: number): number {
  return Math.min(120, 20 + (wave - 1) * 10);
}

const ULTRA_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 0.94 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uExposure;
    varying vec2 vUv;

    vec3 applyAcesFilmic(vec3 color) {
      color *= uExposure / 0.6;
      const mat3 ACESIn = mat3(
        vec3(0.59719, 0.07600, 0.02840),
        vec3(0.35458, 0.90834, 0.13383),
        vec3(0.04823, 0.01566, 0.83777)
      );
      const mat3 ACESOut = mat3(
        vec3(1.60475, -0.10208, -0.00327),
        vec3(-0.53108, 1.10813, -0.07276),
        vec3(-0.07367, -0.00605, 1.07602)
      );
      vec3 v = ACESIn * color;
      vec3 a = v * (v + 0.0245786) - 0.000090537;
      vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
      return clamp(ACESOut * (a / b), vec3(0.0), vec3(1.0));
    }

    vec3 encodeSrgb(vec3 lin) {
      vec3 lo = lin * 12.92;
      vec3 hi = pow(max(lin, vec3(0.0)), vec3(1.0 / 2.4)) * 1.055 - vec3(0.055);
      return mix(hi, lo, step(lin, vec3(0.0031308)));
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      // Guard against NaN/Inf or negative HDR values before tone mapping
      vec3 hdr = texel.rgb;
      hdr = mix(vec3(0.0), clamp(hdr, vec3(0.0), vec3(32.0)), vec3(greaterThanEqual(hdr, vec3(0.0))));

      vec3 mapped = encodeSrgb(applyAcesFilmic(hdr));
      // Natural crisp contrast & vibrant BSL/Complementary color grading
      vec3 rgb = mix(mapped, mapped * mapped * (3.0 - 2.0 * mapped), 0.16);
      float luma = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
      rgb = mix(vec3(luma), rgb, 1.14);
      // Very gentle edge framing (no dark or murky tint)
      vec2 d = vUv - 0.5;
      float vig = 1.0 - dot(d, d) * 0.10;
      gl_FragColor = vec4(clamp(rgb * vig, vec3(0.0), vec3(1.0)), 1.0);
    }
  `,
};

export class VoxelFpsEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private clock = new THREE.Clock();
  private elapsedAtmosphere = 0;
  private frameId = 0;
  private disposed = false;

  private settings: GameSettings = {
    ...DEFAULT_SETTINGS,
    keybinds: { ...DEFAULT_SETTINGS.keybinds },
  };
  private rebindListening = false;
  private currentFps = 60;
  private frameTimeMs = 16.7;
  private fpsFrameCount = 0;
  private fpsWindowStart = performance.now();
  private nextFrameDue = 0;
  private lastShadowCenterX = 9999;
  private lastShadowCenterZ = 9999;
  private shadowFrameToggle = false;

  private builtMap: BuiltMap | null = null;
  private currentMapId: MapId | null = null;
  private mapData: VoxelMapData | null = null;

  private viewModel: WeaponViewModel;
  private remoteActors = new Map<string, RemoteActor>();
  private mobRigPool = new Map<string, MinecraftMobRig[]>();
  private bossRigPool = new Map<BossType, MinecraftMobRig[]>();
  private tracers: TracerFX[] = [];
  private tracerPool: THREE.Mesh[] = [];
  private sparks: SparkFX[] = [];
  private sparkPool: THREE.Mesh[] = [];
  private rockets: RocketFX[] = [];
  private groundPools: GroundPoolFX[] = [];
  private arrowGeo = new THREE.BoxGeometry(0.06, 0.06, 0.72);
  private arrowMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });
  private boltGeo = new THREE.BoxGeometry(0.07, 0.07, 0.56);
  private boltMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  private potionGeo = new THREE.BoxGeometry(0.24, 0.28, 0.24);
  private potionMat = new THREE.MeshBasicMaterial({ color: '#e879f9' });
  private skullGeo = new THREE.BoxGeometry(0.46, 0.46, 0.46);
  private skullMat = new THREE.MeshBasicMaterial({ color: '#3b0764' });
  private poolGeo = new THREE.CircleGeometry(1, 20);
  private dragonPoolMat = new THREE.MeshBasicMaterial({
    color: '#c026d3',
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private potionPoolMat = new THREE.MeshBasicMaterial({
    color: '#a855f7',
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private aimCandidates: AimCandidate[] = [];
  private mpAnimalActors = new Map<
    string,
    {
      rig: VoxelAnimalRig;
      targetX: number;
      targetY: number;
      targetZ: number;
      targetYaw: number;
      lastHp: number;
      hitFlash: number;
    }
  >();
  private holdingGrenade = false;
  private localGrenades = 2;
  private lastGrenadeThrowAt = 0;
  private nearbyGrenadeAngle: number | null = null;
  private grenadeArcLine: THREE.Line | null = null;
  private grenadeLandingRing: THREE.Mesh | null = null;
  private mpGrenadeVisuals = new Map<
    string,
    { mesh: THREE.Mesh; ring: THREE.Mesh; mat: THREE.MeshStandardMaterial }
  >();
  private localSpGrenades: Array<{
    id: string;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    landed: boolean;
    landedAt: number;
  }> = [];
  private tracerGeo = new THREE.BoxGeometry(0.035, 0.035, 1);
  private tracerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#fde047').multiplyScalar(2.6),
    transparent: true,
    opacity: 0.9,
    toneMapped: false,
  });
  private bossTracerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#38bdf8').multiplyScalar(2.8),
    transparent: true,
    opacity: 0.94,
    toneMapped: false,
  });
  private rocketGeo = new THREE.BoxGeometry(0.22, 0.22, 0.42);
  private rocketMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#fb923c').multiplyScalar(2.5),
    toneMapped: false,
  });
  private sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  private sparkMatWood = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.8 });
  private sparkMatBlood = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.5 });

  // Pooled Firing VFX (shells, smoke puffs, bullet holes, player RPG rockets)
  private shells: ShellCasingFX[] = [];
  private shellPool: THREE.Mesh[] = [];
  private shellGeo = new THREE.BoxGeometry(0.022, 0.022, 0.056);
  private shellMatBrass = new THREE.MeshStandardMaterial({ color: '#e2b144', roughness: 0.28, metalness: 0.88 });
  private shellMatShotgun = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.55, metalness: 0.2 });

  private smokePuffs: SmokePuffFX[] = [];
  private smokePool: THREE.Mesh[] = [];
  private smokeGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  private smokeMat = new THREE.MeshBasicMaterial({
    color: '#cbd5e1',
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  private bulletHoles: BulletHoleFX[] = [];
  private bulletHolePool: THREE.Mesh[] = [];
  private bulletHoleGeo = new THREE.PlaneGeometry(0.14, 0.14);
  private bulletHoleMat = new THREE.MeshBasicMaterial({
    color: '#0f172a',
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  private playerRockets: PlayerRocketFX[] = [];
  private sniperTracerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#fff7cc').multiplyScalar(3.2),
    transparent: true,
    opacity: 0.96,
    toneMapped: false,
  });
  private muzzleTmpVec = new THREE.Vector3();
  private ejectTmpVec = new THREE.Vector3();
  private camRightVec = new THREE.Vector3();
  private camUpVec = new THREE.Vector3();
  private burstRemaining = 0;
  private burstNextAt = 0;
  private burstWeapon: WeaponId = 'm16';

  // Pooled Supply Drops & Boss Telegraphs (zero runtime allocations)
  private supplyDrops: SupplyDrop[] = [];
  private supplyPool: Record<SupplyDropType, THREE.Group[]> = {
    health: [],
    shield: [],
    ammo: [],
    weapon: [],
    grenade: [],
  };
  private supplyCrateGeo = new THREE.BoxGeometry(0.72, 0.56, 0.72);
  private supplyBandGeo = new THREE.BoxGeometry(0.76, 0.16, 0.76);
  private supplyBeaconGeo = new THREE.CylinderGeometry(0.08, 0.28, 12.0, 8);
  private supplyBodyMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.35 });
  private supplyTrimMats: Record<SupplyDropType, THREE.MeshBasicMaterial> = {
    health: new THREE.MeshBasicMaterial({ color: new THREE.Color('#10b981').multiplyScalar(1.9), toneMapped: false }),
    shield: new THREE.MeshBasicMaterial({ color: new THREE.Color('#38bdf8').multiplyScalar(2.0), toneMapped: false }),
    ammo: new THREE.MeshBasicMaterial({ color: new THREE.Color('#f59e0b').multiplyScalar(2.0), toneMapped: false }),
    weapon: new THREE.MeshBasicMaterial({ color: new THREE.Color('#a855f7').multiplyScalar(2.0), toneMapped: false }),
    grenade: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ef4444').multiplyScalar(2.0), toneMapped: false }),
  };
  private supplyBeaconMats: Record<SupplyDropType, THREE.MeshBasicMaterial> = {
    health: new THREE.MeshBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.28, depthWrite: false }),
    shield: new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.28, depthWrite: false }),
    ammo: new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.28, depthWrite: false }),
    weapon: new THREE.MeshBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0.3, depthWrite: false }),
    grenade: new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.3, depthWrite: false }),
  };
  private mpSupplies = new Map<string, SupplyDrop>();
  private hardpointRingGeo = new THREE.RingGeometry(0.86, 1.0, 40);
  private hardpointRingMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  private hardpointRingMesh: THREE.Mesh | null = null;
  private hardpointBeaconGeo = new THREE.CylinderGeometry(0.25, 0.25, 16, 12, 1, true);
  private hardpointBeaconMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private hardpointBeaconMesh: THREE.Mesh | null = null;
  private safeZoneGeo = new THREE.CylinderGeometry(1, 1, 18, 48, 1, true);
  private safeZoneMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private safeZoneMesh: THREE.Mesh | null = null;
  private latestHardpoint: { x: number; z: number; radius: number; owner: TeamId } | null = null;
  private latestSafeZone: { centerX: number; centerZ: number; radius: number } | null = null;
  private roomLowGravity = false;
  private roomOverdrive = false;
  private spawnCheckTime = 0;
  private unstuckTimer = 0;
  private lastSpawnPos = new THREE.Vector3();
  private telegraphBeamGeo = new THREE.BoxGeometry(0.1, 0.1, 1);
  private telegraphBeamMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#fb7185').multiplyScalar(2.6),
    transparent: true,
    opacity: 0.85,
    toneMapped: false,
  });
  private telegraphBeamMesh: THREE.Mesh | null = null;
  private empRingGeo = new THREE.RingGeometry(0.68, 1.0, 28);
  private empRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#38bdf8').multiplyScalar(2.4),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    toneMapped: false,
  });
  private empRingMesh: THREE.Mesh | null = null;

  // Mode & Room state
  private inMatch = false;
  private roomStatus: RoomState['status'] = 'lobby';
  private roomMode: GameMode = 'lms';
  private myTeam: TeamId = 'none';
  private youId: string | null = null;
  private isAlive = false;
  private isDowned = false;
  private virtualReviving = false;
  private flyoverAngle = 0;
  private lastSunFlareCheck = 0;
  private sunNdc = new THREE.Vector3();
  private sunWorldPt = new THREE.Vector3();
  private sunRayDir = new THREE.Vector3();

  // Pooled Multiplayer Co-op entities
  private coopActors = new Map<string, CoopActor>();
  private coopSupplies = new Map<string, SupplyDrop>();
  private coopHazards = new Map<string, CoopHazardVisual>();
  private coopHazardRingPool: THREE.Mesh[] = [];
  private coopHazardLanePool: THREE.Mesh[] = [];
  private coopHazardCircleGeo = new THREE.RingGeometry(0.18, 1.0, 28);
  private coopHazardLaneGeo = new THREE.PlaneGeometry(1, 1);
  private coopHazardWarnMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f59e0b').multiplyScalar(1.8),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    toneMapped: false,
  });
  private coopHazardLiveMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ef4444').multiplyScalar(2.4),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    toneMapped: false,
  });

  // Single Player Survival state
  private survivalActive = false;
  private survivalPaused = false;
  private survivalDifficulty: SurvivalDifficulty = 'normal';
  private witherTimeLeft = 0;
  private witherTickTimer = 0;
  private roomRoundNumber = 0;
  private roomMatchId = '';
  private seenMpEventIds = new Set<string>();
  private survivalWave = 1;
  private survivalPhase: SurvivalPhase = 'wave';
  private survivalWaveDuration = 20;
  private survivalWaveTimeLeft = 20;
  private survivalIntermissionTimer = 0;
  private survivalHp = MAX_HP;
  private survivalShield = 0;
  private survivalKills = 0;
  private survivalStreak = 0;
  private survivalScore = 0;
  private survivalGameOver = false;
  private survivalBestRank = 1;
  private survivalBestKills = 0;
  private survivalBannerText: string | null = null;
  private survivalBannerTimer = 0;
  private survivalPickupToast: string | null = null;
  private survivalPickupToastData: PickupToastData | null = null;
  private survivalPickupTimer = 0;
  private pickupToastSeq = 0;
  private survivalBossTelegraph: string | null = null;
  private survivalEnemies: SurvivalEnemy[] = [];
  private survivalSpawnCooldown = 0;
  private survivalSupplyCooldown = 4.5;
  private lastSurvivalHudSentAt = 0;
  private lastMinimapSentAt = 0;
  private survivalEnemySeq = 0;
  private survivalSupplySeq = 0;

  // Preallocated Minimap Snapshot (zero per-frame garbage)
  private minimapEnemyPool: MinimapEnemyBlip[] = Array.from({ length: 18 }, () => ({
    x: 0,
    z: 0,
    isBoss: false,
  }));
  private minimapSupplyPool: MinimapSupplyBlip[] = Array.from({ length: 8 }, () => ({
    x: 0,
    z: 0,
    type: 'health',
  }));
  private minimapTeammatePool: MinimapTeammateBlip[] = Array.from({ length: 12 }, () => ({
    x: 0,
    z: 0,
    downed: false,
  }));
  private minimapHazardPool: MinimapHazardBlip[] = Array.from({ length: 8 }, () => ({
    x: 0,
    z: 0,
    radius: 1,
    active: false,
  }));
  private minimapSnapshot: MinimapSnapshot = {
    mapId: 'outpost',
    playerX: 0,
    playerZ: 0,
    playerYaw: 0,
    enemies: [],
    supplies: [],
    teammates: [],
    hazards: [],
  };

  // Player physics, tactical dash & look state
  private pos = new THREE.Vector3(0, 0.05, 18);
  private vel = new THREE.Vector3(0, 0, 0);
  private yaw = 0;
  private pitch = 0;
  private onGround = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private crouching = false;
  private eyeHeight = PLAYER_EYE_HEIGHT;
  private dashCooldown = 0;
  private dashActiveTimer = 0;
  private dashIFrameTimer = 0;
  private dashDirX = 0;
  private dashDirZ = -1;

  // Default Aim / Aim Assist state
  private defaultAimEnabled = true;
  private targetLocked = false;

  // Virtual Joystick & Touch/Drag Controls
  private joyRawX = 0;
  private joyRawY = 0;
  private joySmoothX = 0;
  private joySmoothY = 0;
  private virtualFiring = false;
  private virtualAds = false;

  // Camera shake & recoil
  private recoilOffsetPitch = 0;
  private recoilOffsetYaw = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private footstepTimer = 0;

  // Input tracking
  private heldKeys = new Set<string>();
  private mouseLeftDown = false;
  private mouseRightDown = false;
  private pointerLocked = false;
  private adsAlpha = 0;
  private lastStateSentAt = 0;
  private lastHudSentAt = 0;

  // Weapon & Ammo state
  private primaryWeapon: WeaponId = 'm4a1';
  private sidearmWeapon: WeaponId = 'pistol';
  private activeSlot: 'primary' | 'pistol' = 'primary';
  private ammoState: Record<'primary' | 'pistol', { mag: number; reserve: number }> = {
    primary: { mag: WEAPONS.m4a1.magSize, reserve: WEAPONS.m4a1.reserveAmmo },
    pistol: { mag: WEAPONS.pistol.magSize, reserve: WEAPONS.pistol.reserveAmmo },
  };
  private lastShotAt = 0;
  private reloading = false;
  private reloadElapsed = 0;
  private reloadDuration = 1.6;
  private dynamicSpread = 0;
  private spectatorTargetPos = new THREE.Vector3(0, 5, 12);

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    try {
      this.survivalBestRank = Number(localStorage.getItem('blockops_best_rank') || '1') || 1;
      this.survivalBestKills = Number(localStorage.getItem('blockops_best_kills') || '0') || 0;
    } catch {
      this.survivalBestRank = 1;
      this.survivalBestKills = 0;
    }

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const initQ = this.settings.graphicsQuality;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.setClearColor('#0b0f17', 1);
    this.renderer.setPixelRatio(
      this.isSoftwareGl
        ? 1
        : initQ === 'ultra'
          ? Math.min(window.devicePixelRatio, 2.0)
          : initQ === 'high'
            ? Math.min(window.devicePixelRatio, 1.5)
            : 1
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && initQ !== 'performance';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    configureMinecraftMobRenderer(
      this.renderer.capabilities.getMaxAnisotropy(),
      !this.isSoftwareGl && initQ !== 'performance'
    );
    const initW = Math.max(1, container.clientWidth || window.innerWidth);
    const initH = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(initW, initH);

    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(78, initW / initH, 0.08, 280);
    this.camera.rotation.order = 'YXZ';
    this.camera.up.set(0, 1, 0);
    this.scene.add(this.camera);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.22;
    pmrem.dispose();

    // True Shader Rig: strong warm sunlight + cool blue-gray hemisphere fill for crisp 3D depth
    this.hemiLight = new THREE.HemisphereLight('#6baee8', '#1e293b', 0.42);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff2d6', 1.88);
    this.sunLight.position.set(34, 42, 24);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 110;
    const d = 24;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.018;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight('#5a9ef2', 0.26);
    this.rimLight.position.set(-26, 18, -28);
    this.scene.add(this.rimLight);

    if (!this.isSoftwareGl) {
      // Zero 4x MSAA resolve + quarter-res selective bloom + single ACES/sRGB grade pass for locked 60+ FPS
      const pr = this.renderer.getPixelRatio();
      const rt = new THREE.WebGLRenderTarget(
        Math.max(1, Math.floor(initW * pr)),
        Math.max(1, Math.floor(initH * pr)),
        {
          type: THREE.HalfFloatType,
          samples: 0,
        }
      );
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.setPixelRatio(pr);
      this.composer.setSize(initW, initH);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      // Strict HDR-only threshold (1.85): ZERO bloom on sky, snow, ice, clouds, or stone;
      // ONLY true emissives (glowstone lamps, weapon tracers, muzzle flash) bloom.
      const bloomW = Math.max(64, Math.floor(initW * 0.25));
      const bloomH = Math.max(64, Math.floor(initH * 0.25));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(bloomW, bloomH),
        0.24,
        0.28,
        1.85
      );
      this.composer.addPass(this.bloomPass);
      this.bloomPass.setSize(bloomW, bloomH);
      this.gradePass = new ShaderPass(ULTRA_GRADE_SHADER);
      this.gradePass.material.toneMapped = false;
      this.gradePass.uniforms.uExposure.value = this.renderer.toneMappingExposure;
      this.composer.addPass(this.gradePass);
    }

    this.viewModel = createWeaponViewModel();
    this.camera.add(this.viewModel.root);
    this.viewModel.root.visible = false;

    this.loadMap('outpost');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  public setDefaultAim(enabled: boolean): void {
    this.defaultAimEnabled = enabled;
    this.settings.defaultAim = enabled;
  }

  public setRebindListening(listening: boolean): void {
    this.rebindListening = listening;
    if (listening) this.heldKeys.clear();
  }

  public setCamo(camoId: CamoId): void {
    this.viewModel.applyCamo(getCamoSpec(camoId));
  }

  public applySettings(next: GameSettings): void {
    const prevQuality: GraphicsQuality = this.settings.graphicsQuality;
    const prevFps = this.settings.fpsLimit;
    const prevControlMode = this.settings.controlMode;
    const prevShader = this.settings.shaderLevel;
    this.settings = {
      ...next,
      keybinds: { ...next.keybinds },
    };
    this.defaultAimEnabled = next.defaultAim;

    if (prevFps !== next.fpsLimit) {
      this.nextFrameDue = 0;
      this.fpsFrameCount = 0;
      this.fpsWindowStart = performance.now();
    }

    if (next.controlMode === 'phone' && this.pointerLocked) {
      this.exitPointerLock();
    }

    if (!this.isSoftwareGl) {
      const q = next.graphicsQuality;
      const highShaders = (next.shaderLevel ?? 'high') === 'high';
      this.renderer.setPixelRatio(
        q === 'ultra'
          ? Math.min(window.devicePixelRatio, 2.0)
          : q === 'high'
            ? Math.min(window.devicePixelRatio, 1.5)
            : 1
      );
      const enableShadows = q !== 'performance' && highShaders;
      this.renderer.shadowMap.enabled = enableShadows;
      this.sunLight.castShadow = enableShadows;
      configureMinecraftMobRenderer(
        this.renderer.capabilities.getMaxAnisotropy(),
        enableShadows
      );
      for (const e of this.survivalEnemies) e.rig.setShadowsEnabled(enableShadows);
      for (const a of this.coopActors.values()) a.rig.setShadowsEnabled(enableShadows);
      for (const bucket of this.mobRigPool.values()) {
        for (const r of bucket) r.setShadowsEnabled(enableShadows);
      }
      for (const bucket of this.bossRigPool.values()) {
        for (const r of bucket) r.setShadowsEnabled(enableShadows);
      }
      const targetShadowSize = q === 'ultra' ? 2048 : 1024;
      if (this.sunLight.shadow.mapSize.width !== targetShadowSize) {
        this.sunLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.toneMappingExposure = q === 'ultra' ? 0.96 : q === 'high' ? 0.95 : 0.96;
      if (this.gradePass) {
        this.gradePass.uniforms.uExposure.value = this.renderer.toneMappingExposure;
      }
      if (this.builtMap) {
        this.sunLight.color.set(this.builtMap.sunLightColor);
        this.sunLight.intensity = highShaders
          ? this.builtMap.sunLightIntensity
          : this.builtMap.sunLightIntensity * 0.88;
        this.hemiLight.color.set(this.builtMap.hemiSky);
        this.hemiLight.groundColor.set(this.builtMap.hemiGround);
        this.hemiLight.intensity = this.builtMap.hemiIntensity;
      } else {
        this.sunLight.intensity = q === 'ultra' ? 2.05 : q === 'high' ? 1.85 : 1.55;
        this.hemiLight.intensity = q === 'ultra' ? 0.62 : q === 'high' ? 0.6 : 0.64;
      }

      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.composer?.setPixelRatio(this.renderer.getPixelRatio());
      this.composer?.setSize(w, h);
      if (this.bloomPass) {
        const bloomW = Math.max(64, Math.floor(w * 0.25));
        const bloomH = Math.max(64, Math.floor(h * 0.25));
        this.bloomPass.setSize(bloomW, bloomH);
        this.bloomPass.resolution.set(bloomW, bloomH);
      }
    }

    if (
      (prevQuality !== next.graphicsQuality ||
        prevControlMode !== next.controlMode ||
        prevShader !== next.shaderLevel) &&
      this.currentMapId
    ) {
      const mapToReload = this.currentMapId;
      this.currentMapId = null;
      this.loadMap(mapToReload);
    }
  }

  public triggerHaptic(ms = 12): void {
    if (!this.settings.hapticsEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // ignore unsupported browsers
    }
  }

  public setVirtualJoystick(x: number, y: number): void {
    this.joyRawX = THREE.MathUtils.clamp(x, -1, 1);
    this.joyRawY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public applyLookDelta(dx: number, dy: number, fromFireDrag = false): void {
    if (!this.inMatch || (!this.isAlive && !this.isDowned)) return;
    if (this.survivalActive && this.survivalPaused) return;
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    // Clamp extreme single-frame touch spikes so the camera can never snap crooked/upside down
    const safeDx = THREE.MathUtils.clamp(dx, -160, 160);
    const safeDy = THREE.MathUtils.clamp(dy, -160, 160);
    const adsSens =
      this.adsAlpha > 0.4
        ? (SNIPER_SCOPE_WEAPONS.has(this.getCurrentWeaponId()) ? 0.38 : this.settings.adsSensitivity)
        : 1.0;
    const activeSens =
      this.settings.controlMode === 'phone'
        ? this.settings.touchSensitivity
        : this.settings.sensitivity;
    const sens = 0.0034 * activeSens * adsSens;
    this.yaw -= safeDx * sens;
    let nextPitch = this.pitch - safeDy * sens;

    // Gentle Free Fire-style vertical drag aim assist toward upper-body/head while drag-firing
    if (fromFireDrag && safeDy < -0.5 && this.settings.verticalDragAssist && this.targetLocked) {
      const boost = Math.min(0.018, Math.abs(safeDy) * 0.00055 * (this.settings.dragAssistStrength ?? 0.55));
      nextPitch += boost;
    }

    this.pitch = THREE.MathUtils.clamp(nextPitch, -1.45, 1.45);
    this.camera.up.set(0, 1, 0);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.z = 0;
  }

  public togglePointerLock(): void {
    if (this.pointerLocked) {
      this.exitPointerLock();
    } else {
      this.requestPointerLock();
    }
  }

  public setVirtualFiring(active: boolean): void {
    this.virtualFiring = active;
    if (active) {
      this.tryShoot();
    }
  }

  public setVirtualAds(active: boolean): void {
    this.virtualAds = active;
  }

  public triggerJump(): void {
    this.jumpBufferTimer = 0.16;
  }

  public triggerDash(): void {
    if (!this.inMatch || this.roomStatus !== 'playing' || !this.isAlive) return;
    if (this.survivalActive && (this.survivalPaused || this.survivalGameOver)) return;
    if (this.dashCooldown > 0 || this.dashActiveTimer > 0) return;

    const kb = this.settings.keybinds;
    let fwd = 0;
    let right = 0;
    if (this.heldKeys.has(kb.forward) || this.heldKeys.has('ArrowUp')) fwd += 1;
    if (this.heldKeys.has(kb.backward) || this.heldKeys.has('ArrowDown')) fwd -= 1;
    if (this.heldKeys.has(kb.right) || this.heldKeys.has('ArrowRight')) right += 1;
    if (this.heldKeys.has(kb.left) || this.heldKeys.has('ArrowLeft')) right -= 1;
    fwd += this.joySmoothY;
    right += this.joySmoothX;

    if (Math.hypot(fwd, right) < 0.15) {
      fwd = 1;
      right = 0;
    }

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const dx = -sinY * fwd + cosY * right;
    const dz = -cosY * fwd - sinY * right;
    const len = Math.hypot(dx, dz) || 1;

    this.dashDirX = dx / len;
    this.dashDirZ = dz / len;
    this.dashActiveTimer = DASH_DURATION_SEC;
    this.dashIFrameTimer = DASH_IFRAME_SEC;
    this.dashCooldown = DASH_COOLDOWN_SEC;
    this.crouching = false;
    soundEngine.playDash();
  }

  public triggerReload(): void {
    this.startReload();
  }

  public toggleCrouch(): void {
    this.crouching = !this.crouching;
  }

  public setVirtualReviving(reviving: boolean): void {
    this.virtualReviving = reviving;
  }

  public switchWeaponSlot(slot: 'primary' | 'pistol'): void {
    if (this.holdingGrenade) {
      this.holdingGrenade = false;
      this.viewModel.root.visible = true;
    }
    if (slot === 'primary' && this.activeSlot !== 'primary') {
      this.activeSlot = 'primary';
      this.reloading = false;
      this.viewModel.setWeapon(this.primaryWeapon);
    } else if (slot === 'pistol' && this.activeSlot !== 'pistol') {
      this.activeSlot = 'pistol';
      this.reloading = false;
      this.viewModel.setWeapon(this.sidearmWeapon);
    }
  }

  public loadMap(mapId: MapId): void {
    if (this.currentMapId === mapId && this.builtMap) return;
    this.clearEffects();
    if (this.builtMap) {
      this.scene.remove(this.builtMap.group);
      this.builtMap.dispose();
    }
    this.currentMapId = mapId;
    this.mapData = generateVoxelMap(mapId);
    const shaderLevel = this.settings.shaderLevel ?? 'high';
    this.builtMap = buildVoxelArena(
      mapId,
      this.renderer,
      this.isSoftwareGl,
      this.settings.graphicsQuality,
      false,
      shaderLevel
    );
    this.scene.add(this.builtMap.group);

    // Sync golden-hour sunlight & cool sky hemisphere fill from map atmosphere
    this.sunLight.color.set(this.builtMap.sunLightColor);
    this.sunLight.intensity = shaderLevel === 'high' ? this.builtMap.sunLightIntensity : this.builtMap.sunLightIntensity * 0.88;
    this.sunLight.position.copy(this.builtMap.sunDir).multiplyScalar(42);
    this.hemiLight.color.set(this.builtMap.hemiSky);
    this.hemiLight.groundColor.set(this.builtMap.hemiGround);
    this.hemiLight.intensity = this.builtMap.hemiIntensity;

    this.scene.background = new THREE.Color(this.builtMap.fogColor);
    if (shaderLevel === 'high') {
      this.scene.fog = new THREE.FogExp2(
        this.builtMap.fogColor,
        this.builtMap.fogDensity
      );
    } else {
      this.scene.fog = new THREE.Fog(
        this.builtMap.fogColor,
        this.builtMap.fogNear,
        this.builtMap.fogFar
      );
    }
    this.lastShadowCenterX = 9999;
    this.lastShadowCenterZ = 9999;
    this.renderer.shadowMap.needsUpdate = true;
  }

  private resetMovementState(): void {
    this.vel.set(0, 0, 0);
    this.heldKeys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.virtualFiring = false;
    this.virtualAds = false;
    this.virtualReviving = false;
    this.joyRawX = 0;
    this.joyRawY = 0;
    this.joySmoothX = 0;
    this.joySmoothY = 0;
    this.crouching = false;
    this.reloading = false;
    this.reloadElapsed = 0;
    this.dashActiveTimer = 0;
    this.dashIFrameTimer = 0;
    this.dashCooldown = 0;
    this.hitstopTimer = 0;
    this.recoilOffsetPitch = 0;
    this.recoilOffsetYaw = 0;
    this.dynamicSpread = 0;
    this.adsAlpha = 0;
    this.shakeIntensity = 0;
    this.lastShotAt = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.unstuckTimer = 0;
    this.spawnCheckTime = performance.now();
    this.lastSpawnPos.copy(this.pos);
    this.camera.up.set(0, 1, 0);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.z = 0;
    if (!Number.isFinite(this.yaw)) this.yaw = 0;
    if (!Number.isFinite(this.pitch)) this.pitch = 0;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -1.45, 1.45);
  }

  public setSidearmWeapon(weaponId: WeaponId): void {
    if (!SIDEARM_WEAPONS.includes(weaponId)) return;
    if (this.sidearmWeapon !== weaponId) {
      this.sidearmWeapon = weaponId;
      this.ammoState.pistol = {
        mag: WEAPONS[weaponId].magSize,
        reserve: WEAPONS[weaponId].reserveAmmo,
      };
      if (this.activeSlot === 'pistol') {
        this.viewModel.setWeapon(weaponId);
        this.reloading = false;
        this.burstRemaining = 0;
      }
    }
  }

  public setSurvivalDifficulty(difficulty: SurvivalDifficulty): void {
    this.survivalDifficulty = difficulty;
  }

  public setPrimaryWeapon(weaponId: WeaponId): void {
    if (SIDEARM_WEAPONS.includes(weaponId)) {
      this.setSidearmWeapon(weaponId);
      return;
    }
    if (this.primaryWeapon !== weaponId) {
      this.primaryWeapon = weaponId;
      this.ammoState.primary = {
        mag: WEAPONS[weaponId].magSize,
        reserve: WEAPONS[weaponId].reserveAmmo,
      };
      if (this.activeSlot === 'primary') {
        this.viewModel.setWeapon(weaponId);
        this.reloading = false;
        this.burstRemaining = 0;
      }
    }
  }

  public resetRoundAmmo(): void {
    const pSpec = WEAPONS[this.primaryWeapon];
    const sSpec = WEAPONS[this.sidearmWeapon];
    this.ammoState.primary = { mag: pSpec.magSize, reserve: pSpec.reserveAmmo };
    this.ammoState.pistol = { mag: sSpec.magSize, reserve: sSpec.reserveAmmo };
    this.activeSlot = 'primary';
    this.holdingGrenade = false;
    this.localGrenades = 2;
    this.reloading = false;
    this.burstRemaining = 0;
    this.viewModel.setWeapon(this.primaryWeapon);
  }

  public toggleGrenade(): void {
    if (!this.inMatch || this.roomStatus !== 'playing' || !this.isAlive || this.isDowned) return;
    if (this.holdingGrenade) {
      this.holdingGrenade = false;
      this.viewModel.root.visible = true;
      return;
    }
    if (this.localGrenades <= 0) return;
    this.holdingGrenade = true;
    this.reloading = false;
    this.burstRemaining = 0;
  }

  public handleGrenadeExplosion(x: number, y: number, z: number, radius: number): void {
    this.createImpactSparks({ x, y: y + 0.25, z }, false);
    this.createImpactSparks({ x: x + 0.3, y: y + 0.4, z: z - 0.3 }, false);
    this.spawnSmokePuff(x, y + 0.3, z, 2.4);
    soundEngine.playExplosion();
    const dist = Math.hypot(this.pos.x - x, this.pos.y - y, this.pos.z - z);
    if (dist < radius * 1.8) {
      this.recoilOffsetPitch += (1 - dist / (radius * 1.8)) * 0.08;
    }
  }

  private survivalSelectedMap: MapId | 'random' = 'random';

  // === SINGLE PLAYER SURVIVAL CONTROLS ===
  public startSurvival(
    weaponId: WeaponId,
    difficulty: SurvivalDifficulty = this.survivalDifficulty,
    sidearmId: WeaponId = this.sidearmWeapon,
    mapSelection: MapId | 'random' = 'random'
  ): void {
    this.clearRemoteActors();
    this.clearSurvivalEntities();

    this.survivalDifficulty = difficulty;
    this.survivalSelectedMap = mapSelection;
    const chosenMap =
      mapSelection === 'random'
        ? ALL_MAPS[Math.floor(Math.random() * ALL_MAPS.length)]
        : mapSelection;
    this.loadMap(chosenMap);
    this.setPrimaryWeapon(weaponId);
    this.setSidearmWeapon(SIDEARM_WEAPONS.includes(sidearmId) ? sidearmId : 'pistol');
    this.resetRoundAmmo();

    this.survivalActive = true;
    this.survivalPaused = false;
    this.inMatch = true;
    this.roomStatus = 'playing';
    this.isAlive = true;
    this.survivalWave = 1;
    this.survivalPhase = 'wave';
    this.survivalWaveDuration = getWaveDuration(1);
    this.survivalWaveTimeLeft = this.survivalWaveDuration;
    this.survivalIntermissionTimer = 0;
    this.survivalHp = MAX_HP;
    this.survivalShield = 0;
    this.witherTimeLeft = 0;
    this.witherTickTimer = 0;
    this.survivalKills = 0;
    this.survivalStreak = 0;
    this.survivalScore = 0;
    this.survivalGameOver = false;
    const diffLabel = DIFFICULTY_CONFIGS[difficulty].label.toUpperCase();
    this.survivalBannerText = `W1 • ${this.survivalWaveDuration}s • ${diffLabel}`;
    this.survivalBannerTimer = 2.2;
    this.survivalPickupToast = null;
    this.survivalPickupToastData = null;
    this.survivalPickupTimer = 0;
    this.survivalBossTelegraph = null;
    this.survivalSpawnCooldown = 0.6;
    this.survivalSupplyCooldown = 6.5 * DIFFICULTY_CONFIGS[difficulty].supplyIntervalMult;
    this.dashCooldown = 0;
    this.roomLowGravity = false;
    this.roomOverdrive = false;
    this.latestHardpoint = null;
    this.latestSafeZone = null;

    const spawns = this.mapData!.spawns.ffa;
    const rawSp = spawns[Math.floor(Math.random() * spawns.length)];
    const sp = findSafeSpawnPoint(this.mapData!.grid, rawSp);
    this.pos.set(sp.x, sp.y, sp.z);
    this.resetMovementState();
    this.yaw = Math.atan2(-sp.x, -sp.z);
    this.pitch = 0;
    this.viewModel.root.visible = true;
    this.prewarmSurvivalAssets();

    // Seed initial supply crates in the arena so players can grab crates immediately
    this.spawnSupplyDrop('shield');
    this.spawnSupplyDrop('ammo');

    this.emitSurvivalHud(true);
    this.emitMinimap(true);
  }

  public setSurvivalPaused(paused: boolean): void {
    this.survivalPaused = paused;
    if (paused) {
      this.virtualFiring = false;
      this.virtualAds = false;
      this.joyRawX = 0;
      this.joyRawY = 0;
      this.exitPointerLock();
    }
  }

  public stopSurvival(): void {
    this.survivalActive = false;
    this.survivalPaused = false;
    this.inMatch = false;
    this.roomStatus = 'lobby';
    this.isAlive = false;
    this.virtualFiring = false;
    this.virtualAds = false;
    this.joyRawX = 0;
    this.joyRawY = 0;
    this.viewModel.root.visible = false;
    this.clearSurvivalEntities();
    this.exitPointerLock();
  }

  private clearEffects(): void {
    for (const tr of this.tracers) {
      this.scene.remove(tr.mesh);
      if (this.tracerPool.length < 32) this.tracerPool.push(tr.mesh);
    }
    this.tracers.length = 0;

    for (const sp of this.sparks) {
      this.scene.remove(sp.mesh);
      if (this.sparkPool.length < 48) this.sparkPool.push(sp.mesh);
    }
    this.sparks.length = 0;

    for (const r of this.rockets) {
      this.scene.remove(r.mesh);
    }
    this.rockets.length = 0;

    for (const p of this.groundPools) {
      this.scene.remove(p.mesh);
    }
    this.groundPools.length = 0;

    for (const sh of this.shells) {
      this.scene.remove(sh.mesh);
      if (this.shellPool.length < 24) this.shellPool.push(sh.mesh);
    }
    this.shells.length = 0;

    for (const sm of this.smokePuffs) {
      this.scene.remove(sm.mesh);
      if (this.smokePool.length < 20) this.smokePool.push(sm.mesh);
    }
    this.smokePuffs.length = 0;

    for (const bh of this.bulletHoles) {
      this.scene.remove(bh.mesh);
      if (this.bulletHolePool.length < 28) this.bulletHolePool.push(bh.mesh);
    }
    this.bulletHoles.length = 0;

    for (const rk of this.playerRockets) {
      this.scene.remove(rk.mesh);
    }
    this.playerRockets.length = 0;
    this.burstRemaining = 0;

    if (this.telegraphBeamMesh) this.telegraphBeamMesh.visible = false;
    if (this.empRingMesh) this.empRingMesh.visible = false;
  }

  private acquireMobRig(mobType: MobType): MinecraftMobRig {
    const bucket = this.mobRigPool.get(mobType);
    const pooled = bucket?.pop();
    if (pooled) {
      pooled.root.visible = true;
      return pooled;
    }
    return createMinecraftMobRig(mobType);
  }

  private releaseMobRig(mobType: MobType, rig: MinecraftMobRig): void {
    this.scene.remove(rig.root);
    let bucket = this.mobRigPool.get(mobType);
    if (!bucket) {
      bucket = [];
      this.mobRigPool.set(mobType, bucket);
    }
    if (bucket.length < 4) {
      bucket.push(rig);
    } else {
      rig.dispose();
    }
  }

  private acquireBossRig(bossType: BossType): MinecraftMobRig {
    const bucket = this.bossRigPool.get(bossType);
    const pooled = bucket?.pop();
    if (pooled) {
      pooled.root.visible = true;
      return pooled;
    }
    return createMinecraftBossRig(bossType);
  }

  private releaseBossRig(bossType: BossType, rig: MinecraftMobRig): void {
    this.scene.remove(rig.root);
    let bucket = this.bossRigPool.get(bossType);
    if (!bucket) {
      bucket = [];
      this.bossRigPool.set(bossType, bucket);
    }
    if (bucket.length < 2) {
      bucket.push(rig);
    } else {
      rig.dispose();
    }
  }

  private prewarmSurvivalAssets(): void {
    const warmMobs: MobType[] = ['zombie', 'skeleton', 'creeper', 'spider'];
    for (const m of warmMobs) {
      const existing = this.mobRigPool.get(m);
      if (!existing || existing.length === 0) {
        const rig = createMinecraftMobRig(m);
        this.releaseMobRig(m, rig);
      }
    }
  }

  private acquireSupplyGroup(type: SupplyDropType, weaponId?: WeaponId): BuiltPickupModel {
    return createPickupModel(type, weaponId);
  }

  private releaseSupplyDrop(drop: SupplyDrop): void {
    this.scene.remove(drop.group);
    if (drop.builtPickup) {
      drop.builtPickup.dispose();
      drop.builtPickup = undefined;
    }
  }

  private spawnSupplyDrop(forcedType?: SupplyDropType): void {
    const maxDrops = this.mapData?.isLarge ? 6 : 4;
    if (!this.mapData || this.supplyDrops.length >= maxDrops) return;
    const type: SupplyDropType =
      forcedType ??
      (() => {
        const r = Math.random();
        if (this.survivalHp < 110 && r < 0.38) return 'health';
        if (this.survivalShield < 50 && r < 0.62) return 'shield';
        return r < 0.28 ? 'health' : r < 0.52 ? 'shield' : r < 0.76 ? 'ammo' : 'weapon';
      })();

    const anchors = this.mapData.dropAnchors;
    const open =
      anchors && anchors.length > 0 && Math.random() < 0.65
        ? anchors[Math.floor(Math.random() * anchors.length)]
        : findRandomOpenDropPoint(this.mapData.grid, 4.5, this.mapData.isLarge ? 35 : 22);
    const chosenX = open.x;
    const chosenZ = open.z;

    let weaponId: WeaponId | undefined;
    if (type === 'weapon') {
      const pool = SUPPLY_WEAPONS.filter(
        (w) => w !== this.primaryWeapon && w !== this.sidearmWeapon,
      );
      weaponId =
        this.primaryWeapon !== 'plasma' && Math.random() < 0.14
          ? 'plasma'
          : pool[Math.floor(Math.random() * pool.length)];
    }

    this.survivalSupplySeq += 1;
    const builtPickup = this.acquireSupplyGroup(type, weaponId);
    builtPickup.group.position.set(chosenX, open.y + 0.02, chosenZ);
    this.scene.add(builtPickup.group);
    this.supplyDrops.push({
      id: `sup_${this.survivalSupplySeq}`,
      type,
      weaponId,
      x: chosenX,
      y: open.y + 0.02,
      z: chosenZ,
      life: 28,
      bobPhase: Math.random() * Math.PI * 2,
      group: builtPickup.group,
      builtPickup,
    });
  }

  private collectSupplyDrop(drop: SupplyDrop): void {
    soundEngine.playPickup(drop.type);
    this.pickupToastSeq += 1;
    if (drop.type === 'health') {
      const before = this.survivalHp;
      this.survivalHp = Math.min(MAX_HP, this.survivalHp + 50);
      const gained = this.survivalHp - before;
      const msg = gained > 0 ? `+${gained} HP` : 'HP FULL';
      this.survivalPickupToast = msg;
      this.survivalPickupToastData = { id: this.pickupToastSeq, type: 'health', text: msg };
    } else if (drop.type === 'shield') {
      const before = this.survivalShield;
      this.survivalShield = Math.min(MAX_SHIELD, this.survivalShield + 50);
      const gained = this.survivalShield - before;
      const msg = gained > 0 ? `+${gained} ARMOR` : 'ARMOR FULL';
      this.survivalPickupToast = msg;
      this.survivalPickupToastData = { id: this.pickupToastSeq, type: 'shield', text: msg };
    } else if (drop.type === 'ammo') {
      const spec = WEAPONS[this.primaryWeapon];
      this.ammoState.primary.mag = spec.magSize;
      this.ammoState.primary.reserve = Math.max(this.ammoState.primary.reserve, spec.reserveAmmo);
      this.ammoState.pistol.mag = WEAPONS[this.sidearmWeapon].magSize;
      this.ammoState.pistol.reserve = WEAPONS[this.sidearmWeapon].reserveAmmo;
      this.reloading = false;
      const msg = 'Ammo Refilled';
      this.survivalPickupToast = msg;
      this.survivalPickupToastData = { id: this.pickupToastSeq, type: 'ammo', text: msg };
    } else {
      const chosen: WeaponId = drop.weaponId ?? 'plasma';
      if (SIDEARM_WEAPONS.includes(chosen)) {
        this.setSidearmWeapon(chosen);
        this.activeSlot = 'pistol';
        this.reloading = false;
        this.viewModel.setWeapon(chosen);
        const msg = `Equipped ${WEAPONS[chosen].name}`;
        this.survivalPickupToast = msg;
        this.survivalPickupToastData = {
          id: this.pickupToastSeq,
          type: 'weapon',
          weaponId: chosen,
          text: msg,
        };
      } else if (chosen !== this.primaryWeapon) {
        this.setPrimaryWeapon(chosen);
        this.activeSlot = 'primary';
        this.reloading = false;
        this.viewModel.setWeapon(chosen);
        const msg = `Equipped ${WEAPONS[chosen].name}`;
        this.survivalPickupToast = msg;
        this.survivalPickupToastData = {
          id: this.pickupToastSeq,
          type: 'weapon',
          weaponId: chosen,
          text: msg,
        };
      } else {
        const spec = WEAPONS[this.primaryWeapon];
        this.ammoState.primary.mag = spec.magSize;
        this.ammoState.primary.reserve = Math.max(this.ammoState.primary.reserve, spec.reserveAmmo);
        this.reloading = false;
        const msg = `${WEAPONS[chosen].shortName} Full Ammo`;
        this.survivalPickupToast = msg;
        this.survivalPickupToastData = {
          id: this.pickupToastSeq,
          type: 'ammo',
          weaponId: chosen,
          text: msg,
        };
      }
    }
    this.survivalPickupTimer = 2.6;
    this.emitSurvivalHud(true);
  }

  private clearSurvivalEntities(): void {
    for (const enemy of this.survivalEnemies) {
      if (enemy.isBoss && enemy.bossType) {
        this.releaseBossRig(enemy.bossType, enemy.rig);
      } else {
        this.releaseMobRig(enemy.mobType, enemy.rig);
      }
    }
    this.survivalEnemies.length = 0;

    for (const drop of this.supplyDrops) {
      this.releaseSupplyDrop(drop);
    }
    this.supplyDrops.length = 0;
    this.survivalBossTelegraph = null;
    this.witherTimeLeft = 0;
    this.clearEffects();
  }

  private saveSurvivalRecords(): void {
    if (this.survivalWave > this.survivalBestRank) {
      this.survivalBestRank = this.survivalWave;
      try {
        localStorage.setItem('blockops_best_rank', String(this.survivalBestRank));
      } catch {
        // ignore storage errors
      }
    }
    if (this.survivalKills > this.survivalBestKills) {
      this.survivalBestKills = this.survivalKills;
      try {
        localStorage.setItem('blockops_best_kills', String(this.survivalBestKills));
      } catch {
        // ignore storage errors
      }
    }
  }

  private spawnSurvivalEnemy(isBoss: boolean): void {
    if (!this.mapData) return;
    const spawns = this.mapData.spawns.ffa;
    const candidates = spawns.filter(
      (s) => Math.hypot(s.x - this.pos.x, s.z - this.pos.z) > 11.5
    );
    const pool = candidates.length > 0 ? candidates : spawns;
    const sp = pool[Math.floor(Math.random() * pool.length)];

    this.survivalEnemySeq += 1;
    const wave = this.survivalWave;
    const diffCfg = DIFFICULTY_CONFIGS[this.survivalDifficulty];

    if (isBoss) {
      const bossType: BossType = BOSS_ROTATION[(wave - 1) % BOSS_ROTATION.length];
      const bossTier = Math.floor((wave - 1) / BOSS_ROTATION.length) + 1;
      const meta = BOSS_META[bossType];
      const bossName = bossTier > 1 ? `${meta.name} T${bossTier}` : meta.name;
      const maxHp = Math.round(
        meta.baseHp * (1 + (bossTier - 1) * 0.65 + (wave - 1) * 0.08) * diffCfg.hpMult
      );
      const rig = this.acquireBossRig(bossType);
      const hoverY = bossType === 'ender_dragon' ? 7.2 : bossType === 'wither' ? 4.2 : sp.y;
      rig.root.position.set(sp.x, hoverY, sp.z);
      rig.updateNametag(bossName, maxHp, maxHp);
      this.scene.add(rig.root);

      this.survivalEnemies.push({
        id: `boss_${this.survivalEnemySeq}`,
        name: bossName,
        isBoss: true,
        archetype: 'bruiser',
        mobType: 'zombie',
        bossType,
        bossTier,
        weaponId: 'ak47',
        hp: maxHp,
        maxHp,
        x: sp.x,
        y: hoverY,
        z: sp.z,
        yaw: Math.atan2(this.pos.x - sp.x, this.pos.z - sp.z),
        pitch: 0,
        speed: meta.speed + (bossTier - 1) * 0.65,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        aiState: 'advance',
        aimWarmupTimer: 0,
        creeperFuse: 0,
        abilityCooldown: 3.2 * diffCfg.bossCooldownMult,
        bossChargeTimer: 0,
        bossPendingAttack: 'none',
        bossBurstLeft: 0,
        empCooldown: 4.5,
        flightAngle: Math.random() * Math.PI * 2,
        hoverY,
        nextDecisionAt: 0,
        lastShotAt: performance.now() + 900,
        hitFlashTimer: 0,
        rig,
      });
      return;
    }

    // Authentic Minecraft mob pool escalating by wave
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
      skeleton: 75,
      creeper: 68,
      spider: 62,
      pillager: 90,
      witch: 110,
      enderman: 155,
    };
    const speedTable: Record<MobType, number> = {
      zombie: 3.45,
      skeleton: 3.2,
      creeper: 3.65,
      spider: 5.3,
      pillager: 3.3,
      witch: 3.1,
      enderman: 4.35,
    };
    const nameTable: Record<MobType, string> = {
      zombie: 'Zombie',
      skeleton: 'Skeleton',
      creeper: 'Creeper',
      spider: 'Spider',
      pillager: 'Pillager',
      witch: 'Witch',
      enderman: 'Enderman',
    };

    const maxHp = Math.round((hpTable[mobType] + (wave - 1) * 14) * diffCfg.hpMult);
    const rig = this.acquireMobRig(mobType);
    rig.root.position.set(sp.x, sp.y, sp.z);
    rig.updateNametag(nameTable[mobType], maxHp, maxHp);
    this.scene.add(rig.root);

    this.survivalEnemies.push({
      id: `mob_${this.survivalEnemySeq}`,
      name: nameTable[mobType],
      isBoss: false,
      archetype,
      mobType,
      weaponId: 'm4a1',
      hp: maxHp,
      maxHp,
      x: sp.x,
      y: sp.y,
      z: sp.z,
      yaw: Math.atan2(this.pos.x - sp.x, this.pos.z - sp.z),
      pitch: 0,
      speed: speedTable[mobType] + Math.min(1.6, (wave - 1) * 0.14),
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      aiState: archetype === 'flanker' ? 'flank' : 'advance',
      aimWarmupTimer: 0,
      creeperFuse: 0,
      abilityCooldown: 1.6 + Math.random() * 1.4,
      bossChargeTimer: 0,
      bossPendingAttack: 'none',
      bossBurstLeft: 0,
      empCooldown: 0,
      flightAngle: 0,
      hoverY: sp.y,
      nextDecisionAt: 0,
      lastShotAt: performance.now() + 900,
      hitFlashTimer: 0,
      rig,
    });
  }

  private damageSurvivalPlayer(
    dmg: number,
    attackerX?: number,
    attackerZ?: number,
    evadable = false
  ): void {
    if (!this.survivalActive || this.survivalGameOver || !this.isAlive) return;
    if (evadable && this.dashIFrameTimer > 0) {
      this.survivalPickupToast = 'DASH EVADED!';
      this.survivalPickupTimer = 1.1;
      return;
    }

    const rounded = Math.max(1, Math.round(dmg));
    const absorbed = Math.min(this.survivalShield, rounded);
    this.survivalShield -= absorbed;
    const hpDmg = rounded - absorbed;
    this.survivalHp = Math.max(0, this.survivalHp - hpDmg);

    let hitAngleRad: number | undefined;
    if (attackerX !== undefined && attackerZ !== undefined) {
      const worldAngle = Math.atan2(attackerX - this.pos.x, attackerZ - this.pos.z);
      // Camera forward is (-sin(yaw), -cos(yaw)); angle relative to player view
      hitAngleRad = Math.atan2(
        Math.sin(worldAngle + this.yaw),
        -Math.cos(worldAngle + this.yaw)
      );
    }

    this.onLocalDamaged();
    this.callbacks.onSurvivalDamaged?.(rounded, hitAngleRad);

    if (this.survivalHp <= 0) {
      this.isAlive = false;
      this.survivalGameOver = true;
      this.virtualFiring = false;
      this.virtualAds = false;
      this.viewModel.root.visible = false;
      this.saveSurvivalRecords();
      this.exitPointerLock();
      this.emitSurvivalHud(true);
    }
  }

  private stepSurvival(dt: number): void {
    if (!this.survivalActive || this.survivalPaused || this.survivalGameOver || !this.mapData) {
      return;
    }

    if (this.survivalBannerTimer > 0) {
      this.survivalBannerTimer -= dt;
      if (this.survivalBannerTimer <= 0) {
        this.survivalBannerText = null;
      }
    }
    if (this.survivalPickupTimer > 0) {
      this.survivalPickupTimer -= dt;
      if (this.survivalPickupTimer <= 0) {
        this.survivalPickupToast = null;
      }
    }

    const diffCfg = DIFFICULTY_CONFIGS[this.survivalDifficulty];

    // Wither decay DoT
    if (this.witherTimeLeft > 0) {
      this.witherTimeLeft = Math.max(0, this.witherTimeLeft - dt);
      this.witherTickTimer -= dt;
      if (this.witherTickTimer <= 0) {
        this.witherTickTimer = 0.65;
        this.damageSurvivalPlayer(Math.max(4, Math.round(6 * diffCfg.damageMult)));
      }
    }

    // Update & collect Supply Drops
    this.survivalSupplyCooldown -= dt;
    if (this.survivalSupplyCooldown <= 0) {
      this.spawnSupplyDrop();
      this.survivalSupplyCooldown = (9.5 + Math.random() * 3.5) * diffCfg.supplyIntervalMult;
    }
    for (let i = this.supplyDrops.length - 1; i >= 0; i--) {
      const drop = this.supplyDrops[i];
      drop.life -= dt;
      drop.bobPhase += dt * 3.0;
      if (drop.builtPickup) {
        drop.builtPickup.model.position.y = 0.58 + Math.sin(drop.bobPhase) * 0.12;
        drop.builtPickup.model.rotation.y += dt * 1.45;
        const pulse = 0.94 + Math.sin(drop.bobPhase * 1.5) * 0.12;
        drop.builtPickup.ring.scale.set(pulse, pulse, 1);
      } else {
        drop.group.position.y = drop.y + Math.sin(drop.bobPhase) * 0.12;
        drop.group.rotation.y += dt * 1.4;
      }

      const dPlayer = Math.hypot(drop.x - this.pos.x, drop.z - this.pos.z);
      if (dPlayer < 1.55 && Math.abs(drop.y - this.pos.y) < 2.2) {
        this.collectSupplyDrop(drop);
        this.releaseSupplyDrop(drop);
        this.supplyDrops.splice(i, 1);
      } else if (drop.life <= 0) {
        this.releaseSupplyDrop(drop);
        this.supplyDrops.splice(i, 1);
      }
    }

    // Dynamic Wave -> End-of-Wave Boss -> Intermission State Machine
    if (this.survivalPhase === 'wave') {
      this.survivalWaveTimeLeft -= dt;
      if (this.survivalWaveTimeLeft <= 0) {
        this.survivalWaveTimeLeft = 0;
        this.survivalPhase = 'boss';
        this.spawnSurvivalEnemy(true);
        soundEngine.playBossAlert();
        this.survivalBannerText = `W${this.survivalWave} • BOSS`;
        this.survivalBannerTimer = 2.0;
      }
    } else if (this.survivalPhase === 'intermission') {
      this.survivalIntermissionTimer -= dt;
      if (this.survivalIntermissionTimer <= 0) {
        this.survivalWave += 1;
        this.survivalWaveDuration = getWaveDuration(this.survivalWave);
        this.survivalWaveTimeLeft = this.survivalWaveDuration;
        this.survivalPhase = 'wave';

        if (
          this.survivalSelectedMap === 'random' &&
          this.survivalWave > 1 &&
          (this.survivalWave - 1) % 3 === 0
        ) {
          const otherMaps = ALL_MAPS.filter((m) => m !== this.currentMapId);
          const nextMap = otherMaps[Math.floor(Math.random() * otherMaps.length)];
          this.loadMap(nextMap);
          this.clearSurvivalEntities();
          const sp = findSafeSpawnPoint(this.mapData!.grid, this.mapData!.spawns.ffa[0]);
          this.pos.set(sp.x, sp.y, sp.z);
          this.vel.set(0, 0, 0);
          this.spawnSupplyDrop('shield');
        }

        this.survivalBannerText = `WAVE ${this.survivalWave} • ${this.survivalWaveDuration}s`;
        this.survivalBannerTimer = 2.0;
      }
    }

    // Mob spawning scales gently with wave & difficulty
    const baseCap = Math.min(8, 3 + Math.floor(this.survivalWave * 0.7));
    const desiredMobs =
      this.survivalPhase === 'intermission'
        ? 0
        : this.survivalPhase === 'boss'
          ? Math.max(1, 2 + Math.min(0, diffCfg.maxActiveMobsOffset))
          : Math.max(2, Math.min(10, baseCap + diffCfg.maxActiveMobsOffset));
    const currentNonBoss = this.survivalEnemies.filter((e) => !e.isBoss).length;
    this.survivalSpawnCooldown -= dt;
    if (currentNonBoss < desiredMobs && this.survivalSpawnCooldown <= 0) {
      this.spawnSurvivalEnemy(false);
      this.survivalSpawnCooldown = Math.max(
        1.1,
        (2.45 - this.survivalWave * 0.1) * diffCfg.spawnIntervalMult
      );
    }

    const now = performance.now();
    let activeBossTelegraph: string | null = null;
    let showEmpRing = false;
    const enemiesToExplode: number[] = [];

    for (let idx = 0; idx < this.survivalEnemies.length; idx++) {
      const enemy = this.survivalEnemies[idx];
      const dx = this.pos.x - enemy.x;
      const dz = this.pos.z - enemy.z;
      const dist = Math.hypot(dx, dz) || 1;
      const eyeH = enemy.isBoss ? (enemy.bossType === 'ender_dragon' ? 0.5 : 2.35) : PLAYER_EYE_HEIGHT;
      const dy = this.pos.y + this.eyeHeight - (enemy.y + eyeH);
      _enemyOrigin.x = enemy.x;
      _enemyOrigin.y = enemy.y + eyeH;
      _enemyOrigin.z = enemy.z;
      _enemyTarget.x = this.pos.x;
      _enemyTarget.y = this.pos.y + this.eyeHeight - 0.15;
      _enemyTarget.z = this.pos.z;
      const fullDist =
        Math.hypot(
          _enemyTarget.x - _enemyOrigin.x,
          _enemyTarget.y - _enemyOrigin.y,
          _enemyTarget.z - _enemyOrigin.z
        ) || 1;
      _enemyDir.x = (_enemyTarget.x - _enemyOrigin.x) / fullDist;
      _enemyDir.y = (_enemyTarget.y - _enemyOrigin.y) / fullDist;
      _enemyDir.z = (_enemyTarget.z - _enemyOrigin.z) / fullDist;
      const origin = _enemyOrigin;
      const dir = _enemyDir;
      const wall = raycastVoxelMap(this.mapData.grid, origin, dir, fullDist);
      const hasLos = !wall || wall.distance >= fullDist - 0.4;

      if (now > enemy.nextDecisionAt) {
        enemy.nextDecisionAt = now + 650 + Math.random() * 650;
        enemy.strafeDir = Math.random() > 0.5 ? 1 : -1;
      }

      const desiredYaw = Math.atan2(-dx, -dz);
      let diff = desiredYaw - enemy.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      enemy.yaw += diff * Math.min(1, dt * (hasLos ? 8.5 : 5));
      enemy.pitch = Math.atan2(dy, dist);

      const dmgScale = diffCfg.damageMult;
      let moveSpeed = enemy.speed;
      let attackPulse = 0;

      // === ROTATING MINECRAFT BOSS AI ===
      if (enemy.isBoss && enemy.bossType) {
        const bType = enemy.bossType;
        enemy.abilityCooldown -= dt;

        if (bType === 'ender_dragon') {
          // Circles overhead, alternates swooping dive & Dragon's Breath acid pools
          enemy.flightAngle += dt * (enemy.bossPendingAttack === 'dragon_dive' ? 0.4 : 0.72);
          if (enemy.bossPendingAttack === 'dragon_dive') {
            enemy.bossChargeTimer -= dt;
            const targetX = this.pos.x;
            const targetZ = this.pos.z;
            enemy.x += (targetX - enemy.x) * Math.min(1, dt * 3.1);
            enemy.z += (targetZ - enemy.z) * Math.min(1, dt * 3.1);
            enemy.y = THREE.MathUtils.lerp(enemy.y, 1.8, dt * 3.5);
            activeBossTelegraph = 'ENDER DRAGON SWOOPING — DASH SIDEWAYS!';
            if (dist < 3.6) {
              this.damageSurvivalPlayer(Math.round(24 * dmgScale), enemy.x, enemy.z, true);
              this.spawnGroundPool(enemy.x, enemy.z, 3.6, 'dragon_breath', Math.round(7 * dmgScale));
              enemy.bossPendingAttack = 'none';
            } else if (enemy.bossChargeTimer <= 0) {
              enemy.bossPendingAttack = 'none';
            }
          } else {
            const orbitR = 13.5;
            const goalX = Math.cos(enemy.flightAngle) * orbitR;
            const goalZ = Math.sin(enemy.flightAngle) * orbitR;
            enemy.x = THREE.MathUtils.lerp(enemy.x, goalX, dt * 2.2);
            enemy.z = THREE.MathUtils.lerp(enemy.z, goalZ, dt * 2.2);
            enemy.y = THREE.MathUtils.lerp(enemy.y, enemy.hoverY, dt * 2.2);
            enemy.yaw = Math.atan2(-(goalX - enemy.x), -(goalZ - enemy.z));
            if (enemy.abilityCooldown <= 0) {
              enemy.abilityCooldown = (3.6 - Math.min(1.1, (enemy.bossTier ?? 1) * 0.25)) * diffCfg.bossCooldownMult;
              if (Math.random() < 0.55) {
                soundEngine.playDragonBreath();
                this.spawnGroundPool(this.pos.x, this.pos.z, 3.8, 'dragon_breath', Math.round(8 * dmgScale));
                this.spawnGroundPool(
                  this.pos.x + (Math.random() - 0.5) * 5,
                  this.pos.z + (Math.random() - 0.5) * 5,
                  3.2,
                  'dragon_breath',
                  Math.round(7 * dmgScale)
                );
                activeBossTelegraph = "DRAGON'S BREATH — LEAVE PURPLE ACID!";
              } else {
                enemy.bossPendingAttack = 'dragon_dive';
                enemy.bossChargeTimer = 1.85;
                soundEngine.playBossAlert();
              }
            }
          }
        } else if (bType === 'wither') {
          // Floating 3-headed Wither hovers above arena & fires exploding Wither Skulls!
          enemy.flightAngle += dt * 0.65;
          const ox = Math.cos(enemy.flightAngle) * 10;
          const oz = Math.sin(enemy.flightAngle) * 10;
          enemy.x += (ox + this.pos.x * 0.25 - enemy.x) * Math.min(1, dt * 1.4);
          enemy.z += (oz + this.pos.z * 0.25 - enemy.z) * Math.min(1, dt * 1.4);
          enemy.y = THREE.MathUtils.lerp(enemy.y, 4.2 + Math.sin(enemy.flightAngle * 2) * 0.5, dt * 3);
          if (enemy.abilityCooldown <= 0) {
            enemy.abilityCooldown = (2.15 - Math.min(0.6, (enemy.bossTier ?? 1) * 0.15)) * diffCfg.bossCooldownMult;
            soundEngine.playWitherShoot();
            attackPulse = 1;
            const skulls = (enemy.bossTier ?? 1) >= 2 ? 3 : 1;
            for (let s = 0; s < skulls; s++) {
              const yawOff = skulls === 3 ? (s - 1) * 0.12 : 0;
              this.spawnMobProjectile('wither_skull', origin, {
                x: dir.x + yawOff,
                y: dir.y,
                z: dir.z - yawOff * 0.5,
              }, Math.round(24 * dmgScale));
            }
            activeBossTelegraph = 'WITHER SKULL INCOMING — DODGE BLAST!';
          }
        } else {
          // Grounded bosses: Ravager, Wither Skeleton Warlord, Enderman Sovereign
          const stepBoss = (vx: number, vz: number) => {
            const rad = 0.55;
            const h = 2.65;
            const nx = enemy.x + vx * dt;
            if (!collidesWithMap(this.mapData!.grid, nx, enemy.y, enemy.z, rad, h)) enemy.x = nx;
            else if (!collidesWithMap(this.mapData!.grid, nx, enemy.y + 1.05, enemy.z, rad, h)) {
              enemy.x = nx;
              enemy.y += 1.0;
            } else enemy.strafeDir *= -1;
            const nz = enemy.z + vz * dt;
            if (!collidesWithMap(this.mapData!.grid, enemy.x, enemy.y, nz, rad, h)) enemy.z = nz;
            else if (!collidesWithMap(this.mapData!.grid, enemy.x, enemy.y + 1.05, nz, rad, h)) {
              enemy.z = nz;
              enemy.y += 1.0;
            } else enemy.strafeDir *= -1;
          };

          if (bType === 'ravager') {
            if (enemy.bossChargeTimer > 0) {
              enemy.bossChargeTimer -= dt;
              showEmpRing = true;
              this.updateEmpRing(enemy.x, enemy.y + 0.18, enemy.z, 1 - Math.max(0, enemy.bossChargeTimer) / 0.85);
              activeBossTelegraph = 'RAVAGER SHOCKWAVE — JUMP OR DASH BACK!';
              if (enemy.bossChargeTimer <= 0) {
                soundEngine.playExplosion();
                if (dist < 7.2) {
                  this.damageSurvivalPlayer(Math.round(26 * dmgScale), enemy.x, enemy.z, true);
                  const push = 10.5;
                  this.vel.x += (dx / dist) * push;
                  this.vel.z += (dz / dist) * push;
                  this.vel.y = 4.6;
                }
              }
            } else {
              const vx = (-Math.sin(enemy.yaw) * 0.95 + Math.cos(enemy.yaw) * enemy.strafeDir * 0.35) * moveSpeed;
              const vz = (-Math.cos(enemy.yaw) * 0.95 - Math.sin(enemy.yaw) * enemy.strafeDir * 0.35) * moveSpeed;
              stepBoss(vx, vz);
              if (dist < 6.4 && enemy.abilityCooldown <= 0) {
                enemy.bossChargeTimer = 0.85;
                enemy.abilityCooldown = 4.6 * diffCfg.bossCooldownMult;
                soundEngine.playTelegraph();
              } else if (dist < 2.5 && now - enemy.lastShotAt >= 900) {
                enemy.lastShotAt = now;
                this.damageSurvivalPlayer(Math.round(18 * dmgScale), enemy.x, enemy.z, true);
              }
            }
          } else if (bType === 'wither_skeleton') {
            const dashing = enemy.bossChargeTimer > 0;
            if (dashing) {
              enemy.bossChargeTimer -= dt;
              moveSpeed *= 2.1;
              activeBossTelegraph = 'WITHER WARLORD DASHING!';
            }
            const vx = (-Math.sin(enemy.yaw) * 1.0 + Math.cos(enemy.yaw) * enemy.strafeDir * (dashing ? 0.1 : 0.45)) * moveSpeed;
            const vz = (-Math.cos(enemy.yaw) * 1.0 - Math.sin(enemy.yaw) * enemy.strafeDir * (dashing ? 0.1 : 0.45)) * moveSpeed;
            stepBoss(vx, vz);
            if (!dashing && dist > 5.5 && dist < 15 && enemy.abilityCooldown <= 0) {
              enemy.bossChargeTimer = 0.65;
              enemy.abilityCooldown = 4.0 * diffCfg.bossCooldownMult;
              soundEngine.playTelegraph();
            }
            if (dist < 2.8 && now - enemy.lastShotAt >= 820) {
              enemy.lastShotAt = now;
              this.damageSurvivalPlayer(Math.round(20 * dmgScale), enemy.x, enemy.z, true);
              this.witherTimeLeft = Math.max(this.witherTimeLeft, 3.5);
              this.witherTickTimer = 0.6;
            }
          } else {
            // Enderman Sovereign: teleports behind/beside player + ambush pulse
            const vx = (-Math.sin(enemy.yaw) * 0.9 + Math.cos(enemy.yaw) * enemy.strafeDir * 0.55) * moveSpeed;
            const vz = (-Math.cos(enemy.yaw) * 0.9 - Math.sin(enemy.yaw) * enemy.strafeDir * 0.55) * moveSpeed;
            stepBoss(vx, vz);
            if (enemy.abilityCooldown <= 0) {
              enemy.abilityCooldown = 4.2 * diffCfg.bossCooldownMult;
              const ang = Math.random() * Math.PI * 2;
              const tx = this.pos.x + Math.cos(ang) * 4.5;
              const tz = this.pos.z + Math.sin(ang) * 4.5;
              if (!collidesWithMap(this.mapData.grid, tx, 0.1, tz, 0.55, 2.7)) {
                this.createImpactSparks({ x: enemy.x, y: enemy.y + 1.4, z: enemy.z }, false);
                enemy.x = tx;
                enemy.z = tz;
                soundEngine.playTeleport();
                this.createImpactSparks({ x: tx, y: enemy.y + 1.4, z: tz }, false);
                activeBossTelegraph = 'ENDERMAN SOVEREIGN TELEPORTED!';
              }
            }
            if (dist < 2.9 && now - enemy.lastShotAt >= 800) {
              enemy.lastShotAt = now;
              this.damageSurvivalPlayer(Math.round(22 * dmgScale), enemy.x, enemy.z, true);
            }
          }

          if (enemy.y > 0.05 && !collidesWithMap(this.mapData.grid, enemy.x, enemy.y - 0.12, enemy.z, 0.55, 2.65)) {
            enemy.y = Math.max(0.05, enemy.y - 9.8 * dt);
          }
        }
      } else {
        // === AUTHENTIC MINECRAFT NORMAL MOBS ===
        const mType = enemy.mobType;
        enemy.abilityCooldown -= dt;

        // Movement per mob
        let forwardPush = 1.0;
        let strafeWeight = 0.25;
        if (mType === 'skeleton' || mType === 'witch' || mType === 'pillager') {
          forwardPush = hasLos ? (dist > 14 ? 0.65 : dist < 8 ? -0.45 : 0.05) : 0.9;
          strafeWeight = hasLos ? 0.72 : 0.3;
        } else if (mType === 'spider') {
          forwardPush = 1.05;
          strafeWeight = hasLos ? 0.85 : 0.35;
        } else if (mType === 'creeper') {
          if (enemy.creeperFuse > 0) {
            forwardPush = 0;
            strafeWeight = 0;
          } else {
            forwardPush = 1.05;
            strafeWeight = 0.22;
          }
        } else if (mType === 'enderman') {
          forwardPush = 1.0;
          strafeWeight = 0.62;
        }

        const moveX =
          (-Math.sin(enemy.yaw) * forwardPush + Math.cos(enemy.yaw) * enemy.strafeDir * strafeWeight) *
          moveSpeed;
        const moveZ =
          (-Math.cos(enemy.yaw) * forwardPush - Math.sin(enemy.yaw) * enemy.strafeDir * strafeWeight) *
          moveSpeed;

        const rad = PLAYER_RADIUS;
        const h = mType === 'spider' ? 0.95 : PLAYER_HEIGHT;
        const nx = enemy.x + moveX * dt;
        if (!collidesWithMap(this.mapData.grid, nx, enemy.y, enemy.z, rad, h)) {
          enemy.x = nx;
        } else if (!collidesWithMap(this.mapData.grid, nx, enemy.y + 1.05, enemy.z, rad, h)) {
          enemy.x = nx;
          enemy.y += 1.0;
        } else {
          enemy.strafeDir *= -1;
        }
        const nz = enemy.z + moveZ * dt;
        if (!collidesWithMap(this.mapData.grid, enemy.x, enemy.y, nz, rad, h)) {
          enemy.z = nz;
        } else if (!collidesWithMap(this.mapData.grid, enemy.x, enemy.y + 1.05, nz, rad, h)) {
          enemy.z = nz;
          enemy.y += 1.0;
        } else {
          enemy.strafeDir *= -1;
        }
        if (enemy.y > 0.05 && !collidesWithMap(this.mapData.grid, enemy.x, enemy.y - 0.12, enemy.z, rad, h)) {
          enemy.y = Math.max(0.05, enemy.y - 9.8 * dt);
        }

        // Real mob signature abilities
        if (mType === 'creeper') {
          if (enemy.creeperFuse > 0) {
            enemy.creeperFuse += dt / 1.45;
            if (enemy.creeperFuse >= 1.0) {
              soundEngine.playExplosion();
              this.createImpactSparks({ x: enemy.x, y: enemy.y + 0.9, z: enemy.z }, false);
              if (dist < 4.6) {
                const dmg = Math.round(44 * dmgScale * (1 - dist / 5.4));
                if (dmg > 0) this.damageSurvivalPlayer(dmg, enemy.x, enemy.z, true);
              }
              enemiesToExplode.push(idx);
            }
          } else if (dist < 3.4) {
            enemy.creeperFuse = 0.05;
            soundEngine.playCreeperHiss();
          }
        } else if (mType === 'zombie') {
          if (dist < 2.25 && now - enemy.lastShotAt >= 950) {
            enemy.lastShotAt = now;
            this.damageSurvivalPlayer(Math.round(STANDARD_ENEMY_DAMAGE * dmgScale), enemy.x, enemy.z, false);
          }
        } else if (mType === 'spider') {
          if (dist > 3.2 && dist < 8.5 && enemy.abilityCooldown <= 0 && hasLos) {
            enemy.abilityCooldown = 3.2;
            const leapX = enemy.x + (dx / dist) * 3.0;
            const leapZ = enemy.z + (dz / dist) * 3.0;
            if (!collidesWithMap(this.mapData.grid, leapX, enemy.y + 0.4, leapZ, rad, h)) {
              enemy.x = leapX;
              enemy.z = leapZ;
              enemy.y += 0.45;
            }
          }
          if (dist < 2.35 && now - enemy.lastShotAt >= 800) {
            enemy.lastShotAt = now;
            this.damageSurvivalPlayer(Math.round(13 * dmgScale), enemy.x, enemy.z, false);
          }
        } else if (mType === 'skeleton') {
          if (hasLos && Math.abs(diff) < 0.45 && now - enemy.lastShotAt >= 1950 * diffCfg.spawnIntervalMult) {
            enemy.lastShotAt = now;
            soundEngine.playArrowShoot();
            this.spawnMobProjectile('arrow', origin, dir, Math.round(14 * dmgScale));
          }
        } else if (mType === 'pillager') {
          if (hasLos && Math.abs(diff) < 0.45 && now - enemy.lastShotAt >= 1450 * diffCfg.spawnIntervalMult) {
            enemy.lastShotAt = now;
            soundEngine.playArrowShoot();
            this.spawnMobProjectile('bolt', origin, dir, Math.round(16 * dmgScale));
          }
        } else if (mType === 'witch') {
          if (hasLos && dist < 19 && now - enemy.lastShotAt >= 2850 * diffCfg.spawnIntervalMult) {
            enemy.lastShotAt = now;
            this.spawnMobProjectile(
              'potion',
              origin,
              { x: dir.x, y: dir.y + 0.14, z: dir.z },
              Math.round(16 * dmgScale)
            );
          }
        } else if (mType === 'enderman') {
          if (enemy.abilityCooldown <= 0 && dist > 5.5 && dist < 18) {
            enemy.abilityCooldown = 4.6;
            const ang = Math.random() * Math.PI * 2;
            const tx = this.pos.x + Math.cos(ang) * 4.2;
            const tz = this.pos.z + Math.sin(ang) * 4.2;
            if (!collidesWithMap(this.mapData.grid, tx, 0.1, tz, rad, PLAYER_HEIGHT)) {
              enemy.x = tx;
              enemy.z = tz;
              soundEngine.playTeleport();
              this.createImpactSparks({ x: tx, y: enemy.y + 1.2, z: tz }, false);
            }
          }
          if (dist < 2.55 && now - enemy.lastShotAt >= 860) {
            enemy.lastShotAt = now;
            this.damageSurvivalPlayer(Math.round(22 * dmgScale), enemy.x, enemy.z, false);
          }
        }
      }

      enemy.rig.root.position.set(enemy.x, enemy.y, enemy.z);
      enemy.rig.root.rotation.y = enemy.yaw;
      if (enemy.hitFlashTimer > 0) enemy.hitFlashTimer -= dt;
      enemy.rig.updateAnimation(
        dt,
        enemy.creeperFuse > 0 ? 0.1 : moveSpeed,
        enemy.hitFlashTimer > 0,
        enemy.creeperFuse,
        attackPulse
      );
      enemy.rig.updateNametag(enemy.name, enemy.hp, enemy.maxHp);
    }

    // Remove exploded creepers cleanly
    for (let i = enemiesToExplode.length - 1; i >= 0; i--) {
      const idx = enemiesToExplode[i];
      const e = this.survivalEnemies[idx];
      if (!e) continue;
      this.releaseMobRig(e.mobType, e.rig);
      this.survivalEnemies.splice(idx, 1);
    }

    if (this.telegraphBeamMesh) this.telegraphBeamMesh.visible = false;
    if (this.empRingMesh) this.empRingMesh.visible = showEmpRing;
    this.survivalBossTelegraph = activeBossTelegraph;

    // Update projectiles (arrows, bolts, potions, Wither Skulls)
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.life -= dt;
      r.vy -= r.gravity * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;
      r.mesh.position.set(r.x, r.y, r.z);
      if (r.kind === 'arrow' || r.kind === 'bolt') {
        r.mesh.lookAt(r.x + r.vx, r.y + r.vy, r.z + r.vz);
      } else {
        r.mesh.rotation.y += dt * 4;
      }

      const distToPlayer = Math.hypot(
        r.x - this.pos.x,
        r.y - (this.pos.y + 1.0),
        r.z - this.pos.z
      );
      const hitWall =
        r.y <= 0.12 || collidesWithMap(this.mapData.grid, r.x, r.y, r.z, 0.15, 0.2);

      if (r.life <= 0 || distToPlayer < 0.95 || hitWall) {
        if (r.kind === 'wither_skull') {
          soundEngine.playExplosion();
          this.createImpactSparks({ x: r.x, y: r.y, z: r.z }, false);
        }
        if (r.leavesPool) {
          this.spawnGroundPool(r.x, r.z, 2.8, r.leavesPool, Math.round(6 * diffCfg.damageMult));
        }
        if (r.splashRadius > 0 && distToPlayer < r.splashRadius) {
          const splash = Math.round(r.damage * Math.max(0.4, 1 - distToPlayer / (r.splashRadius + 0.8)));
          if (splash > 0) this.damageSurvivalPlayer(splash, r.x, r.z, true);
          if (r.appliesWither) {
            this.witherTimeLeft = Math.max(this.witherTimeLeft, 3.8);
            this.witherTickTimer = 0.6;
          }
        } else if (distToPlayer < 1.05) {
          this.damageSurvivalPlayer(r.damage, r.x, r.z, false);
        }
        this.scene.remove(r.mesh);
        this.rockets.splice(i, 1);
      }
    }

    // Update damaging ground acid/potion pools
    for (let i = this.groundPools.length - 1; i >= 0; i--) {
      const p = this.groundPools[i];
      p.life -= dt;
      p.tickTimer -= dt;
      const dp = Math.hypot(this.pos.x - p.x, this.pos.z - p.z);
      if (dp < p.radius && this.pos.y < 1.6 && p.tickTimer <= 0) {
        p.tickTimer = 0.55;
        this.damageSurvivalPlayer(p.damagePerTick, p.x, p.z, false);
      }
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.groundPools.splice(i, 1);
      }
    }

    this.emitSurvivalHud(false);
    this.emitMinimap(false);
  }

  private spawnMobProjectile(
    kind: RocketFX['kind'],
    origin: Vec3,
    rawDir: Vec3,
    damage: number
  ): void {
    const len = Math.hypot(rawDir.x, rawDir.y, rawDir.z) || 1;
    const dx = rawDir.x / len;
    const dy = rawDir.y / len;
    const dz = rawDir.z / len;
    if (this.rockets.length >= 16) {
      const oldest = this.rockets.shift()!;
      this.scene.remove(oldest.mesh);
    }

    const geo =
      kind === 'arrow'
        ? this.arrowGeo
        : kind === 'bolt'
          ? this.boltGeo
          : kind === 'potion'
            ? this.potionGeo
            : kind === 'wither_skull'
              ? this.skullGeo
              : this.rocketGeo;
    const mat =
      kind === 'arrow'
        ? this.arrowMat
        : kind === 'bolt'
          ? this.boltMat
          : kind === 'potion'
            ? this.potionMat
            : kind === 'wither_skull'
              ? this.skullMat
              : this.rocketMat;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(origin.x, origin.y, origin.z);
    mesh.lookAt(origin.x + dx * 5, origin.y + dy * 5, origin.z + dz * 5);
    this.scene.add(mesh);

    const speed =
      kind === 'bolt' ? 24 : kind === 'arrow' ? 19 : kind === 'wither_skull' ? 15.5 : 13.5;
    this.rockets.push({
      mesh,
      kind,
      x: origin.x,
      y: origin.y,
      z: origin.z,
      vx: dx * speed,
      vy: dy * speed,
      vz: dz * speed,
      damage,
      life: 3.6,
      gravity: kind === 'potion' ? 9.2 : kind === 'arrow' ? 2.2 : 0,
      splashRadius: kind === 'wither_skull' ? 3.8 : kind === 'potion' ? 2.8 : 0,
      appliesWither: kind === 'wither_skull',
      leavesPool: kind === 'potion' ? 'potion' : undefined,
    });
  }

  private spawnGroundPool(
    x: number,
    z: number,
    radius: number,
    kind: 'potion' | 'dragon_breath',
    damagePerTick: number
  ): void {
    if (this.groundPools.length >= 6) {
      const oldest = this.groundPools.shift()!;
      this.scene.remove(oldest.mesh);
    }
    const mesh = new THREE.Mesh(
      this.poolGeo,
      kind === 'dragon_breath' ? this.dragonPoolMat : this.potionPoolMat
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.08, z);
    mesh.scale.set(radius, radius, 1);
    this.scene.add(mesh);
    this.groundPools.push({
      mesh,
      x,
      z,
      radius,
      damagePerTick,
      tickTimer: 0.25,
      life: kind === 'dragon_breath' ? 4.8 : 3.4,
    });
  }

  private updateTelegraphBeam(from: Vec3, to: Vec3): void {
    if (!this.telegraphBeamMesh) {
      this.telegraphBeamMesh = new THREE.Mesh(this.telegraphBeamGeo, this.telegraphBeamMat);
      this.scene.add(this.telegraphBeamMesh);
    }
    _startVec.set(from.x, from.y, from.z);
    _endVec.set(to.x, to.y, to.z);
    const dist = Math.max(0.5, _startVec.distanceTo(_endVec));
    _mid.lerpVectors(_startVec, _endVec, 0.5);
    this.telegraphBeamMesh.position.copy(_mid);
    this.telegraphBeamMesh.scale.set(1, 1, dist);
    this.telegraphBeamMesh.lookAt(_endVec);
    this.telegraphBeamMesh.visible = true;
  }

  private updateEmpRing(x: number, y: number, z: number, progress: number): void {
    if (!this.empRingMesh) {
      this.empRingMesh = new THREE.Mesh(this.empRingGeo, this.empRingMat);
      this.empRingMesh.rotation.x = -Math.PI / 2;
      this.scene.add(this.empRingMesh);
    }
    const radius = 1.2 + progress * 6.0;
    this.empRingMesh.position.set(x, y, z);
    this.empRingMesh.scale.set(radius, radius, 1);
    this.empRingMesh.visible = true;
  }

  private fireEnemyHitscan(
    origin: Vec3,
    rawDir: Vec3,
    damage: number,
    isPlasma: boolean,
    attackerX?: number,
    attackerZ?: number,
    evadable = false
  ): void {
    if (!this.mapData) return;
    const len = Math.hypot(rawDir.x, rawDir.y, rawDir.z) || 1;
    const dir: Vec3 = { x: rawDir.x / len, y: rawDir.y / len, z: rawDir.z / len };
    const wall = raycastVoxelMap(this.mapData.grid, origin, dir, 90);
    const maxDist = wall ? wall.distance : 90;

    const pHit = rayIntersectAABB(
      origin,
      dir,
      this.pos.x - PLAYER_RADIUS,
      this.pos.y,
      this.pos.z - PLAYER_RADIUS,
      this.pos.x + PLAYER_RADIUS,
      this.pos.y + PLAYER_HEIGHT,
      this.pos.z + PLAYER_RADIUS
    );

    const hitDist = pHit !== null && pHit < maxDist ? pHit : maxDist;
    const endPt: Vec3 = {
      x: origin.x + dir.x * hitDist,
      y: origin.y + dir.y * hitDist,
      z: origin.z + dir.z * hitDist,
    };
    this.createTracer(origin, endPt, isPlasma);

    if (pHit !== null && pHit < maxDist) {
      this.damageSurvivalPlayer(damage, attackerX, attackerZ, evadable);
    }
  }

  private handleSurvivalShoot(origin: Vec3, directions: Vec3[], weaponId: WeaponId): void {
    if (!this.mapData || this.survivalGameOver) return;
    const spec = WEAPONS[weaponId];

    // RPG-7 fires a real smoke-trailing rocket with explosive AoE blast!
    if (weaponId === 'rpg7') {
      const dir = directions[0];
      if (dir) {
        this.viewModel.getMuzzleWorldPos(this.muzzleTmpVec);
        this.spawnPlayerRocket(
          this.muzzleTmpVec.x,
          this.muzzleTmpVec.y,
          this.muzzleTmpVec.z,
          dir.x,
          dir.y,
          dir.z,
          spec.damage,
          spec.explosiveRadius ?? 5.5
        );
      }
      return;
    }

    const enemyHits = new Map<string, { damage: number; headshot: boolean }>();

    this.viewModel.getMuzzleWorldPos(this.muzzleTmpVec);
    const muzzleOrigin: Vec3 = {
      x: this.muzzleTmpVec.x,
      y: this.muzzleTmpVec.y,
      z: this.muzzleTmpVec.z,
    };

    for (const dir of directions) {
      const wall = raycastVoxelMap(this.mapData.grid, origin, dir, spec.range);
      let maxDist = wall ? wall.distance : spec.range;
      let hitEnemy: SurvivalEnemy | null = null;
      let headshot = false;
      let hitPt: Vec3 = wall
        ? wall.point
        : {
            x: origin.x + dir.x * spec.range,
            y: origin.y + dir.y * spec.range,
            z: origin.z + dir.z * spec.range,
          };

      for (const enemy of this.survivalEnemies) {
        const scale = enemy.isBoss ? 1.45 : 1.0;
        const headBottom = enemy.y + (PLAYER_HEIGHT - 0.48) * scale;
        const headTop = enemy.y + (PLAYER_HEIGHT + 0.04) * scale;
        const headR = 0.28 * scale;
        const bodyR = (PLAYER_RADIUS + 0.08) * scale;

        const hT = rayIntersectAABB(
          origin,
          dir,
          enemy.x - headR,
          headBottom,
          enemy.z - headR,
          enemy.x + headR,
          headTop,
          enemy.z + headR
        );
        if (hT !== null && hT < maxDist) {
          maxDist = hT;
          hitEnemy = enemy;
          headshot = true;
          hitPt = {
            x: origin.x + dir.x * hT,
            y: origin.y + dir.y * hT,
            z: origin.z + dir.z * hT,
          };
          continue;
        }

        const bT = rayIntersectAABB(
          origin,
          dir,
          enemy.x - bodyR,
          enemy.y,
          enemy.z - bodyR,
          enemy.x + bodyR,
          headBottom,
          enemy.z + bodyR
        );
        if (bT !== null && bT < maxDist) {
          maxDist = bT;
          hitEnemy = enemy;
          headshot = false;
          hitPt = {
            x: origin.x + dir.x * bT,
            y: origin.y + dir.y * bT,
            z: origin.z + dir.z * bT,
          };
        }
      }

      const tracerKind =
        weaponId === 'plasma'
          ? 'plasma'
          : SNIPER_SCOPE_WEAPONS.has(weaponId)
            ? 'sniper'
            : 'bullet';
      this.createTracer(muzzleOrigin, hitPt, tracerKind);
      this.createImpactSparks(hitPt, Boolean(hitEnemy));
      if (!hitEnemy && wall) {
        this.spawnBulletHole(hitPt, wall.normal);
      }

      if (hitEnemy) {
        const dmg = Math.round(spec.damage * (headshot ? spec.headshotMult : 1));
        const prev = enemyHits.get(hitEnemy.id);
        if (prev) {
          prev.damage += dmg;
          prev.headshot = prev.headshot || headshot;
        } else {
          enemyHits.set(hitEnemy.id, { damage: dmg, headshot });
        }
      }
    }

    for (const [eid, hit] of enemyHits.entries()) {
      const idx = this.survivalEnemies.findIndex((e) => e.id === eid);
      if (idx === -1) continue;
      const enemy = this.survivalEnemies[idx];
      enemy.hp = Math.max(0, enemy.hp - hit.damage);
      enemy.hitFlashTimer = 0.12;
      const killed = enemy.hp <= 0;

      this.onLocalHitConfirmed(hit.headshot, killed);
      this.callbacks.onSurvivalHit?.(hit.damage, hit.headshot, killed);

      if (killed) {
        this.survivalKills += 1;
        this.survivalStreak += 1;
        const streakBonus = Math.min(3, 1 + Math.floor(this.survivalStreak / 5) * 0.25);
        this.survivalScore += Math.round(
          (enemy.isBoss ? 500 * this.survivalWave : 100) *
            streakBonus *
            DIFFICULTY_CONFIGS[this.survivalDifficulty].xpMult
        );
        this.saveSurvivalRecords();

        this.callbacks.onSurvivalKill?.({
          id: `sk_${Date.now()}_${eid}`,
          killerId: 'you',
          killerName: 'You',
          killerTeam: 'alpha',
          victimId: enemy.id,
          victimName: enemy.name,
          victimTeam: 'bravo',
          weaponId,
          headshot: hit.headshot,
          timestamp: Date.now(),
        });

        if (enemy.isBoss && enemy.bossType) {
          this.releaseBossRig(enemy.bossType, enemy.rig);
        } else {
          this.releaseMobRig(enemy.mobType, enemy.rig);
        }
        this.survivalEnemies.splice(idx, 1);

        if (enemy.isBoss) {
          // Boss Defeated -> Reward + Intermission before next Wave
          this.survivalPhase = 'intermission';
          this.survivalIntermissionTimer = 3.5;
          this.survivalBossTelegraph = null;
          if (this.telegraphBeamMesh) this.telegraphBeamMesh.visible = false;
          if (this.empRingMesh) this.empRingMesh.visible = false;

          this.survivalHp = Math.min(MAX_HP, this.survivalHp + 50);
          this.survivalShield = Math.min(MAX_SHIELD, this.survivalShield + 40);
          const pSpec = WEAPONS[this.primaryWeapon];
          this.ammoState.primary.reserve = Math.max(this.ammoState.primary.reserve, pSpec.reserveAmmo);
          this.ammoState.pistol.reserve = Math.max(this.ammoState.pistol.reserve, WEAPONS[this.sidearmWeapon].reserveAmmo);
          this.spawnSupplyDrop('weapon');
          soundEngine.playRoundWin();

          this.survivalBannerText = `BOSS DOWN • +50 HP`;
          this.survivalBannerTimer = 2.0;
        }
      }
    }
    this.emitSurvivalHud(true);
    this.emitMinimap(true);
  }

  private emitMinimap(force: boolean): void {
    if (!this.callbacks.onMinimapUpdate) return;
    if (!this.inMatch) return;

    const now = performance.now();
    if (!force && now - this.lastMinimapSentAt < 33) return;
    this.lastMinimapSentAt = now;

    const coopActive = !this.survivalActive && this.roomMode === 'coop';

    this.minimapSnapshot.mapId = this.currentMapId ?? 'outpost';
    this.minimapSnapshot.playerX = this.pos.x;
    this.minimapSnapshot.playerZ = this.pos.z;
    this.minimapSnapshot.playerYaw = this.yaw;

    this.minimapSnapshot.enemies.length = 0;
    if (this.survivalActive) {
      const eCount = Math.min(this.survivalEnemies.length, this.minimapEnemyPool.length);
      for (let i = 0; i < eCount; i++) {
        const e = this.survivalEnemies[i];
        const slot = this.minimapEnemyPool[i];
        slot.x = e.x;
        slot.z = e.z;
        slot.isBoss = e.isBoss;
        this.minimapSnapshot.enemies.push(slot);
      }
    } else if (coopActive) {
      let idx = 0;
      for (const e of this.coopActors.values()) {
        if (idx >= this.minimapEnemyPool.length) break;
        const slot = this.minimapEnemyPool[idx++];
        slot.x = e.targetX;
        slot.z = e.targetZ;
        slot.isBoss = e.isBoss;
        this.minimapSnapshot.enemies.push(slot);
      }
    } else {
      let idx = 0;
      const teamMode = this.roomMode === 'tdm' || this.roomMode === 'hardpoint';
      for (const actor of this.remoteActors.values()) {
        if (!actor.alive) continue;
        if (teamMode && actor.team === this.myTeam && this.myTeam !== 'none') continue;
        if (idx >= this.minimapEnemyPool.length) break;
        const slot = this.minimapEnemyPool[idx++];
        slot.x = actor.targetX;
        slot.z = actor.targetZ;
        slot.isBoss = false;
        this.minimapSnapshot.enemies.push(slot);
      }
    }

    this.minimapSnapshot.supplies.length = 0;
    if (this.survivalActive) {
      const sCount = Math.min(this.supplyDrops.length, this.minimapSupplyPool.length);
      for (let i = 0; i < sCount; i++) {
        const s = this.supplyDrops[i];
        const slot = this.minimapSupplyPool[i];
        slot.x = s.x;
        slot.z = s.z;
        slot.type = s.type;
        slot.weaponId = s.weaponId;
        this.minimapSnapshot.supplies.push(slot);
      }
    } else {
      let idx = 0;
      for (const s of this.mpSupplies.values()) {
        if (idx >= this.minimapSupplyPool.length) break;
        const slot = this.minimapSupplyPool[idx++];
        slot.x = s.x;
        slot.z = s.z;
        slot.type = s.type;
        slot.weaponId = s.weaponId;
        this.minimapSnapshot.supplies.push(slot);
      }
      for (const s of this.coopSupplies.values()) {
        if (idx >= this.minimapSupplyPool.length) break;
        const slot = this.minimapSupplyPool[idx++];
        slot.x = s.x;
        slot.z = s.z;
        slot.type = s.type;
        slot.weaponId = s.weaponId;
        this.minimapSnapshot.supplies.push(slot);
      }
    }

    if (this.minimapSnapshot.teammates) this.minimapSnapshot.teammates.length = 0;
    if (!this.survivalActive && this.minimapSnapshot.teammates) {
      let idx = 0;
      const teamMode = this.roomMode === 'tdm' || this.roomMode === 'hardpoint' || this.roomMode === 'coop';
      if (teamMode) {
        for (const actor of this.remoteActors.values()) {
          if (!actor.alive && !actor.downed) continue;
          if (this.roomMode !== 'coop' && actor.team !== this.myTeam) continue;
          if (idx >= this.minimapTeammatePool.length) break;
          const slot = this.minimapTeammatePool[idx++];
          slot.x = actor.targetX;
          slot.z = actor.targetZ;
          slot.downed = actor.downed;
          this.minimapSnapshot.teammates.push(slot);
        }
      }
    }

    if (this.minimapSnapshot.hazards) this.minimapSnapshot.hazards.length = 0;
    if (coopActive && this.minimapSnapshot.hazards) {
      let idx = 0;
      for (const h of this.coopHazards.values()) {
        if (idx >= this.minimapHazardPool.length) break;
        const slot = this.minimapHazardPool[idx++];
        slot.x = h.mesh.position.x;
        slot.z = h.mesh.position.z;
        slot.radius = h.mesh.scale.x;
        slot.active = h.active;
        this.minimapSnapshot.hazards.push(slot);
      }
    }

    this.minimapSnapshot.hardpoint = this.latestHardpoint ?? undefined;
    this.minimapSnapshot.safeZone = this.latestSafeZone ?? undefined;

    this.callbacks.onMinimapUpdate(this.minimapSnapshot);
  }

  private emitSurvivalHud(force: boolean): void {
    if (!this.callbacks.onSurvivalUpdate) return;
    const now = performance.now();
    if (!force && now - this.lastSurvivalHudSentAt < 65) return;
    this.lastSurvivalHudSentAt = now;

    const boss = this.survivalEnemies.find((e) => e.isBoss);
    const bossWeaponLabel = boss?.bossType ? BOSS_META[boss.bossType].abilityLabel : null;

    this.callbacks.onSurvivalUpdate({
      active: this.survivalActive,
      mapId: this.currentMapId ?? 'outpost',
      wave: this.survivalWave,
      phase: this.survivalPhase,
      rank: this.survivalWave,
      rankTimeLeft: Math.max(
        0,
        Math.ceil(
          this.survivalPhase === 'intermission'
            ? this.survivalIntermissionTimer
            : this.survivalWaveTimeLeft
        )
      ),
      rankDuration:
        this.survivalPhase === 'intermission' ? 4 : this.survivalWaveDuration,
      hp: this.survivalHp,
      maxHp: MAX_HP,
      shield: this.survivalShield,
      maxShield: MAX_SHIELD,
      kills: this.survivalKills,
      streak: this.survivalStreak,
      score: this.survivalScore,
      enemiesAlive: this.survivalEnemies.length,
      supplyCount: this.supplyDrops.length,
      isBossWave: Boolean(boss),
      bossName: boss ? boss.name : null,
      bossWeaponName: bossWeaponLabel,
      bossHp: boss ? boss.hp : 0,
      bossMaxHp: boss ? boss.maxHp : 1,
      bossTelegraphText: this.survivalBossTelegraph,
      rankUpBannerText: this.survivalBannerText,
      pickupToastText: this.survivalPickupToast,
      pickupToast: this.survivalPickupToastData,
      dashCooldownRatio: Math.min(1, Math.max(0, this.dashCooldown / DASH_COOLDOWN_SEC)),
      gameOver: this.survivalGameOver,
      bestRank: this.survivalBestRank,
      bestKills: this.survivalBestKills,
      difficulty: this.survivalDifficulty,
      bossTier: boss?.bossTier,
      witherTimeLeft: this.witherTimeLeft > 0 ? this.witherTimeLeft : undefined,
    });
  }

  private clearCoopEntities(): void {
    for (const actor of this.coopActors.values()) {
      if (actor.isBoss) {
        this.releaseBossRig(actor.bossType ?? 'ravager', actor.rig);
      } else {
        this.releaseMobRig(actor.mobType ?? 'zombie', actor.rig);
      }
    }
    this.coopActors.clear();

    for (const drop of this.coopSupplies.values()) {
      this.releaseSupplyDrop(drop);
    }
    this.coopSupplies.clear();

    for (const h of this.coopHazards.values()) {
      this.scene.remove(h.mesh);
      if (h.type === 'hazard_lane') {
        if (this.coopHazardLanePool.length < 8) this.coopHazardLanePool.push(h.mesh);
      } else {
        if (this.coopHazardRingPool.length < 10) this.coopHazardRingPool.push(h.mesh);
      }
    }
    this.coopHazards.clear();
  }

  private syncCoopEntities(room: RoomState): void {
    const coop = room.coop;
    if (!coop || !this.inMatch || room.settings.mode !== 'coop') {
      this.clearCoopEntities();
      return;
    }

    // 1. Sync Co-op Enemies & Boss
    const seenEnemies = new Set<string>();
    for (const e of coop.enemies) {
      seenEnemies.add(e.id);
      let actor = this.coopActors.get(e.id);
      if (!actor) {
        const mobType: MobType = e.mobType ?? 'zombie';
        const bossType: BossType = e.bossType ?? 'ravager';
        const rig = e.isBoss
          ? this.acquireBossRig(bossType)
          : this.acquireMobRig(mobType);
        rig.root.position.set(e.x, e.y, e.z);
        rig.root.rotation.y = e.yaw;
        this.scene.add(rig.root);
        actor = {
          id: e.id,
          isBoss: e.isBoss,
          mobType,
          bossType,
          bossWeapon: e.bossWeapon,
          skinVariant: e.skinVariant,
          weaponId: e.weaponId,
          rig,
          targetX: e.x,
          targetY: e.y,
          targetZ: e.z,
          targetYaw: e.yaw,
          targetPitch: e.pitch,
          crouching: e.crouching,
          creeperFuse: e.creeperFuse ?? 0,
          lastHp: e.hp,
          hitFlashTimer: 0,
        };
        this.coopActors.set(e.id, actor);
      }
      if (e.hp < actor.lastHp) actor.hitFlashTimer = 0.12;
      actor.lastHp = e.hp;
      actor.targetX = e.x;
      actor.targetY = e.y;
      actor.targetZ = e.z;
      actor.targetYaw = e.yaw;
      actor.targetPitch = e.pitch;
      actor.crouching = e.crouching;
      actor.creeperFuse = e.creeperFuse ?? 0;
      actor.rig.root.visible = true;
      const phaseTag = e.isBoss && (e.bossPhase ?? 1) > 1 ? ` [P${e.bossPhase}]` : '';
      actor.rig.updateNametag(`${e.name}${phaseTag}`, e.hp, e.maxHp);
    }

    for (const [id, actor] of this.coopActors.entries()) {
      if (!seenEnemies.has(id)) {
        if (actor.isBoss) {
          this.releaseBossRig(actor.bossType ?? 'ravager', actor.rig);
        } else {
          this.releaseMobRig(actor.mobType ?? 'zombie', actor.rig);
        }
        this.coopActors.delete(id);
      }
    }

    // 2. Sync Co-op Supply Drops
    const seenSupplies = new Set<string>();
    for (const s of coop.supplies) {
      seenSupplies.add(s.id);
      if (!this.coopSupplies.has(s.id)) {
        const builtPickup = this.acquireSupplyGroup(s.type, s.weaponId);
        builtPickup.group.position.set(s.x, s.y, s.z);
        this.scene.add(builtPickup.group);
        this.coopSupplies.set(s.id, {
          id: s.id,
          type: s.type,
          weaponId: s.weaponId,
          x: s.x,
          y: s.y,
          z: s.z,
          life: 28,
          bobPhase: Math.random() * Math.PI * 2,
          group: builtPickup.group,
          builtPickup,
        });
      }
    }
    for (const [id, drop] of this.coopSupplies.entries()) {
      if (!seenSupplies.has(id)) {
        this.releaseSupplyDrop(drop);
        this.coopSupplies.delete(id);
      }
    }

    // 3. Sync Telegraphed Floor Hazards (Mortars, EMP Rings, Plasma Lanes)
    const seenHazards = new Set<string>();
    for (const h of coop.hazards) {
      seenHazards.add(h.id);
      let vis = this.coopHazards.get(h.id);
      if (!vis) {
        let mesh: THREE.Mesh;
        if (h.type === 'hazard_lane') {
          mesh =
            this.coopHazardLanePool.pop() ??
            new THREE.Mesh(this.coopHazardLaneGeo, this.coopHazardWarnMat);
          mesh.rotation.set(-Math.PI / 2, 0, h.yaw ?? 0);
        } else {
          mesh =
            this.coopHazardRingPool.pop() ??
            new THREE.Mesh(this.coopHazardCircleGeo, this.coopHazardWarnMat);
          mesh.rotation.set(-Math.PI / 2, 0, 0);
        }
        this.scene.add(mesh);
        vis = { id: h.id, type: h.type, mesh, active: h.active, progress: h.progress };
        this.coopHazards.set(h.id, vis);
      }

      vis.active = h.active;
      vis.progress = h.progress;
      vis.mesh.material = h.active ? this.coopHazardLiveMat : this.coopHazardWarnMat;
      vis.mesh.position.set(h.x, 0.06, h.z);
      if (h.type === 'hazard_lane') {
        vis.mesh.rotation.set(-Math.PI / 2, 0, h.yaw ?? 0);
        vis.mesh.scale.set(h.radius * 2, h.length ?? 14, 1);
      } else if (h.type === 'emp_ring') {
        const s = h.active ? Math.max(1.2, h.radius * (1 - h.progress * 0.35)) : Math.max(0.8, h.radius * (0.35 + h.progress * 0.65));
        vis.mesh.scale.set(s, s, 1);
      } else {
        const s = h.active ? h.radius : Math.max(0.7, h.radius * (0.4 + h.progress * 0.6));
        vis.mesh.scale.set(s, s, 1);
      }
    }
    for (const [id, vis] of this.coopHazards.entries()) {
      if (!seenHazards.has(id)) {
        this.scene.remove(vis.mesh);
        if (vis.type === 'hazard_lane') {
          if (this.coopHazardLanePool.length < 8) this.coopHazardLanePool.push(vis.mesh);
        } else {
          if (this.coopHazardRingPool.length < 10) this.coopHazardRingPool.push(vis.mesh);
        }
        this.coopHazards.delete(id);
      }
    }
  }

  public handleSupplyClaimed(claim: SupplyClaimEvent): void {
    const dedupKey = `sup_${claim.dropId}`;
    if (this.seenMpEventIds.has(dedupKey)) return;
    this.markMpEventSeen(dedupKey);
    soundEngine.playPickup(claim.type);
    if (claim.playerId !== this.youId) return;
    if (claim.type === 'ammo') {
      const spec = WEAPONS[this.primaryWeapon];
      const sSpec = WEAPONS[this.sidearmWeapon];
      this.ammoState.primary.mag = spec.magSize;
      this.ammoState.primary.reserve = Math.max(this.ammoState.primary.reserve, spec.reserveAmmo);
      this.ammoState.pistol.mag = sSpec.magSize;
      this.ammoState.pistol.reserve = sSpec.reserveAmmo;
      this.reloading = false;
    } else if (claim.type === 'weapon' && claim.weaponId) {
      if (claim.weaponId !== this.primaryWeapon) {
        this.setPrimaryWeapon(claim.weaponId);
      }
      const spec = WEAPONS[claim.weaponId];
      this.ammoState.primary.mag = spec.magSize;
      this.ammoState.primary.reserve = Math.max(this.ammoState.primary.reserve, spec.reserveAmmo);
      this.activeSlot = 'primary';
      this.reloading = false;
      this.viewModel.setWeapon(claim.weaponId);
    }
  }

  private markMpEventSeen(id: string): void {
    this.seenMpEventIds.add(id);
    if (this.seenMpEventIds.size > 240) {
      const oldest = this.seenMpEventIds.values().next().value;
      if (oldest) this.seenMpEventIds.delete(oldest);
    }
  }

  private clearWorldOverlaysAndSupplies(): void {
    for (const drop of this.mpSupplies.values()) {
      this.releaseSupplyDrop(drop);
    }
    this.mpSupplies.clear();
    for (const ani of this.mpAnimalActors.values()) {
      this.scene.remove(ani.rig.root);
      ani.rig.dispose();
    }
    this.mpAnimalActors.clear();
    for (const grd of this.mpGrenadeVisuals.values()) {
      this.scene.remove(grd.mesh, grd.ring);
      grd.mesh.geometry.dispose();
      grd.ring.geometry.dispose();
      grd.mat.dispose();
      (grd.ring.material as THREE.Material).dispose();
    }
    this.mpGrenadeVisuals.clear();
    this.localSpGrenades = [];
    this.holdingGrenade = false;
    if (this.grenadeArcLine) this.grenadeArcLine.visible = false;
    if (this.grenadeLandingRing) this.grenadeLandingRing.visible = false;
    if (this.hardpointRingMesh) this.hardpointRingMesh.visible = false;
    if (this.hardpointBeaconMesh) this.hardpointBeaconMesh.visible = false;
    if (this.safeZoneMesh) this.safeZoneMesh.visible = false;
    this.latestHardpoint = null;
    this.latestSafeZone = null;
  }

  private syncWorldOverlaysAndSupplies(room: RoomState): void {
    if (!this.inMatch) {
      this.clearWorldOverlaysAndSupplies();
      return;
    }

    // 1. Server-authoritative multiplayer supply drops
    const seen = new Set<string>();
    const list = room.supplies || [];
    for (const s of list) {
      seen.add(s.id);
      if (!this.mpSupplies.has(s.id)) {
        const builtPickup = this.acquireSupplyGroup(s.type, s.weaponId);
        builtPickup.group.position.set(s.x, s.y, s.z);
        this.scene.add(builtPickup.group);
        this.mpSupplies.set(s.id, {
          id: s.id,
          type: s.type,
          weaponId: s.weaponId,
          x: s.x,
          y: s.y,
          z: s.z,
          life: 60,
          bobPhase: Math.random() * Math.PI * 2,
          group: builtPickup.group,
          builtPickup,
        });
      }
    }
    for (const [id, drop] of this.mpSupplies.entries()) {
      if (!seen.has(id)) {
        this.releaseSupplyDrop(drop);
        this.mpSupplies.delete(id);
      }
    }

    // 1b. Sync roaming Minecraft animals
    const seenAnimals = new Set<string>();
    for (const a of room.animals || []) {
      seenAnimals.add(a.id);
      let ani = this.mpAnimalActors.get(a.id);
      if (!ani) {
        const rig = createVoxelAnimal(a.type);
        rig.root.position.set(a.x, a.y, a.z);
        rig.root.rotation.y = a.yaw;
        this.scene.add(rig.root);
        ani = {
          rig,
          targetX: a.x,
          targetY: a.y,
          targetZ: a.z,
          targetYaw: a.yaw,
          lastHp: a.hp,
          hitFlash: 0,
        };
        this.mpAnimalActors.set(a.id, ani);
      }
      if (a.hp < ani.lastHp) ani.hitFlash = 0.14;
      ani.lastHp = a.hp;
      ani.targetX = a.x;
      ani.targetY = a.y;
      ani.targetZ = a.z;
      ani.targetYaw = a.yaw;
    }
    for (const [id, ani] of this.mpAnimalActors.entries()) {
      if (!seenAnimals.has(id)) {
        this.scene.remove(ani.rig.root);
        ani.rig.dispose();
        this.mpAnimalActors.delete(id);
      }
    }

    // 1c. Sync active grenades & enemy grenade proximity warning
    const seenGrenades = new Set<string>();
    let closestEnemyGrenadeAngle: number | null = null;
    let closestEnemyGrenadeDist = 10;
    for (const g of room.grenades || []) {
      seenGrenades.add(g.id);
      let vis = this.mpGrenadeVisuals.get(g.id);
      if (!vis) {
        const mat = new THREE.MeshStandardMaterial({
          color: '#1e293b',
          emissive: '#ef4444',
          emissiveIntensity: 0.4,
          roughness: 0.4,
        });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.2), mat);
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#ef4444',
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.45, 24), ringMat);
        ring.rotation.x = -Math.PI / 2;
        this.scene.add(mesh, ring);
        vis = { mesh, ring, mat };
        this.mpGrenadeVisuals.set(g.id, vis);
      }
      vis.mesh.position.set(g.x, g.y, g.z);
      vis.ring.position.set(g.x, g.y + 0.04, g.z);
      vis.ring.visible = g.landed;
      if (g.landed) {
        const ratio = Math.max(0.15, g.fuseRemainingMs / 2000);
        vis.ring.scale.set(ratio * 2.2, ratio * 2.2, 1);
        vis.mat.emissiveIntensity = Math.sin(performance.now() * 0.03) > 0 ? 1.5 : 0.2;
      }
      const dist = Math.hypot(g.x - this.pos.x, g.z - this.pos.z);
      if (g.ownerId !== this.youId && dist < closestEnemyGrenadeDist) {
        closestEnemyGrenadeDist = dist;
        const worldAngle = Math.atan2(-(g.x - this.pos.x), -(g.z - this.pos.z));
        closestEnemyGrenadeAngle = worldAngle - this.yaw;
      }
    }
    this.nearbyGrenadeAngle = closestEnemyGrenadeAngle;
    for (const [id, vis] of this.mpGrenadeVisuals.entries()) {
      if (!seenGrenades.has(id)) {
        this.scene.remove(vis.mesh, vis.ring);
        vis.mesh.geometry.dispose();
        vis.ring.geometry.dispose();
        vis.mat.dispose();
        (vis.ring.material as THREE.Material).dispose();
        this.mpGrenadeVisuals.delete(id);
      }
    }

    // 2. Hardpoint Zone Ring + Sky Beam
    if (room.hardpoint) {
      const hp = room.hardpoint;
      this.latestHardpoint = { x: hp.x, z: hp.z, radius: hp.radius, owner: hp.owner };
      if (!this.hardpointRingMesh) {
        this.hardpointRingMesh = new THREE.Mesh(this.hardpointRingGeo, this.hardpointRingMat);
        this.hardpointRingMesh.rotation.x = -Math.PI / 2;
        this.scene.add(this.hardpointRingMesh);
      }
      if (!this.hardpointBeaconMesh) {
        this.hardpointBeaconMesh = new THREE.Mesh(this.hardpointBeaconGeo, this.hardpointBeaconMat);
        this.scene.add(this.hardpointBeaconMesh);
      }
      const hex = hp.contested
        ? '#f59e0b'
        : hp.owner === 'alpha'
          ? '#38bdf8'
          : hp.owner === 'bravo'
            ? '#ef4444'
            : '#fbbf24';
      this.hardpointRingMat.color.set(hex);
      this.hardpointBeaconMat.color.set(hex);
      this.hardpointRingMesh.visible = true;
      this.hardpointRingMesh.position.set(hp.x, 0.08, hp.z);
      this.hardpointRingMesh.scale.set(hp.radius, hp.radius, 1);
      this.hardpointBeaconMesh.visible = true;
      this.hardpointBeaconMesh.position.set(hp.x, 8, hp.z);
    } else {
      this.latestHardpoint = null;
      if (this.hardpointRingMesh) this.hardpointRingMesh.visible = false;
      if (this.hardpointBeaconMesh) this.hardpointBeaconMesh.visible = false;
    }

    // 3. LMS Shrinking Safe Zone Cylinder
    if (room.safeZone) {
      const sz = room.safeZone;
      this.latestSafeZone = { centerX: sz.centerX, centerZ: sz.centerZ, radius: sz.radius };
      if (!this.safeZoneMesh) {
        this.safeZoneMesh = new THREE.Mesh(this.safeZoneGeo, this.safeZoneMat);
        this.scene.add(this.safeZoneMesh);
      }
      this.safeZoneMesh.visible = true;
      this.safeZoneMesh.position.set(sz.centerX, 9, sz.centerZ);
      this.safeZoneMesh.scale.set(Math.max(1, sz.radius), 1, Math.max(1, sz.radius));
    } else {
      this.latestSafeZone = null;
      if (this.safeZoneMesh) this.safeZoneMesh.visible = false;
    }
  }

  // === MULTIPLAYER SYNC ===
  public syncRoomState(room: RoomState | null, youId: string | null): void {
    this.youId = youId;
    if (!room) {
      if (!this.survivalActive) {
        this.inMatch = false;
        this.roomStatus = 'lobby';
        this.isDowned = false;
        this.roomLowGravity = false;
        this.roomOverdrive = false;
        this.viewModel.root.visible = false;
        this.resetMovementState();
      }
      this.clearRemoteActors();
      this.clearCoopEntities();
      this.clearWorldOverlaysAndSupplies();
      return;
    }

    this.survivalActive = false;
    this.survivalPaused = false;
    this.clearSurvivalEntities();

    this.loadMap(room.settings.mapId);
    const prevStatus = this.roomStatus;
    const prevAlive = this.isAlive;
    const prevRound = this.roomRoundNumber;
    this.roomStatus = room.status;
    this.roomRoundNumber = room.roundNumber;
    this.roomMatchId = room.matchId ?? '';
    this.roomMode = room.settings.mode;
    this.roomLowGravity = Boolean(room.settings.lowGravity);
    this.roomOverdrive = Boolean(room.overdriveActive);
    this.inMatch =
      room.status === 'countdown' ||
      room.status === 'playing' ||
      room.status === 'round_end';

    if (
      (prevStatus !== 'countdown' && room.status === 'countdown') ||
      (room.roundNumber !== prevRound && room.status !== 'lobby')
    ) {
      this.seenMpEventIds.clear();
      this.resetRoundAmmo();
      this.resetMovementState();
    }
    if (prevStatus !== 'round_end' && room.status === 'round_end') {
      this.resetMovementState();
    }

    const me = room.players.find((p) => p.id === youId);
    this.myTeam = me ? me.team : 'none';
    if (me) {
      if (typeof me.grenades === 'number') {
        this.localGrenades = me.grenades;
      }
      if (me.secondaryGun && SIDEARM_WEAPONS.includes(me.secondaryGun) && me.secondaryGun !== this.sidearmWeapon) {
        this.setSidearmWeapon(me.secondaryGun);
      }
      if (!SIDEARM_WEAPONS.includes(me.weaponId) && me.weaponId !== this.primaryWeapon) {
        this.setPrimaryWeapon(me.weaponId);
      }

      const justRespawned = !prevAlive && me.alive;
      const justRevived = (!this.isAlive || this.isDowned) && me.alive && !me.downed;
      this.isAlive = me.alive;
      this.isDowned = Boolean(me.downed);
      if (room.status === 'countdown' || justRevived || justRespawned) {
        const safe = this.mapData
          ? findSafeSpawnPoint(this.mapData.grid, { x: me.x, y: me.y, z: me.z })
          : { x: me.x, y: me.y, z: me.z };
        this.pos.set(safe.x, safe.y, safe.z);
        this.resetMovementState();
        if (justRespawned) {
          this.resetRoundAmmo();
        }
        this.yaw = Number.isFinite(me.yaw) ? me.yaw : 0;
        this.pitch = Number.isFinite(me.pitch) ? THREE.MathUtils.clamp(me.pitch, -1.45, 1.45) : 0;
        this.camera.up.set(0, 1, 0);
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      }
    } else {
      this.isAlive = false;
      this.isDowned = false;
    }

    this.viewModel.root.visible = this.inMatch && this.isAlive && !this.isDowned;
    this.syncWorldOverlaysAndSupplies(room);

    const seenIds = new Set<string>();
    let firstAliveRemote: PlayerState | null = null;
    for (const p of room.players) {
      if (p.id === youId) continue;
      seenIds.add(p.id);
      if ((p.alive || p.downed) && !firstAliveRemote) firstAliveRemote = p;

      let actor = this.remoteActors.get(p.id);
      if (actor && (actor.team !== p.team || actor.skinVariant !== p.skinVariant)) {
        this.scene.remove(actor.rig.root);
        actor.rig.dispose();
        this.remoteActors.delete(p.id);
        actor = undefined;
      }

      if (!actor) {
        const rig = createVoxelCharacter(
          p.team,
          p.skinVariant,
          p.weaponId,
          this.isSoftwareGl,
          { avatarUrl: p.avatarUrl }
        );
        rig.root.position.set(p.x, p.y, p.z);
        this.scene.add(rig.root);
        actor = {
          rig,
          team: p.team,
          skinVariant: p.skinVariant,
          targetX: p.x,
          targetY: p.y,
          targetZ: p.z,
          targetYaw: p.yaw,
          targetPitch: p.pitch,
          crouching: p.crouching,
          alive: p.alive,
          downed: Boolean(p.downed),
          lastHp: p.hp,
          hitFlashTimer: 0,
        };
        this.remoteActors.set(p.id, actor);
      }

      if (p.hp < actor.lastHp) {
        actor.hitFlashTimer = 0.14;
      }
      actor.lastHp = p.hp;
      actor.targetX = p.x;
      actor.targetY = p.y;
      actor.targetZ = p.z;
      actor.targetYaw = p.yaw;
      actor.targetPitch = p.pitch;
      actor.crouching = p.crouching || Boolean(p.downed);
      actor.alive = p.alive;
      actor.downed = Boolean(p.downed);
      actor.rig.root.visible = this.inMatch && (p.alive || Boolean(p.downed));
      actor.rig.setWeaponVisual(p.weaponId);
      actor.rig.setAvatarFace(p.avatarUrl);

      const isTeammate =
        (room.settings.mode === 'tdm' && me && p.team === me.team) ||
        room.settings.mode === 'coop';
      const label = p.downed
        ? p.reviveProgress > 0.02
          ? `REVIVING ${Math.round(p.reviveProgress * 100)}%`
          : `DOWNED ${p.downedTimeLeft}s [F]`
        : p.name;
      actor.rig.updateNametag(label, p.downed ? 0 : p.hp, p.maxHp, p.team, Boolean(isTeammate));
    }

    for (const [id, actor] of this.remoteActors.entries()) {
      if (!seenIds.has(id)) {
        this.scene.remove(actor.rig.root);
        actor.rig.dispose();
        this.remoteActors.delete(id);
      }
    }

    if (firstAliveRemote) {
      this.spectatorTargetPos.set(
        firstAliveRemote.x,
        firstAliveRemote.y + 1.5,
        firstAliveRemote.z
      );
    }

    this.syncCoopEntities(room);
    if (this.inMatch) {
      this.emitMinimap(false);
    }
  }

  public spawnShotVisual(shot: ShotVisualEvent): void {
    if (shot.eventId) {
      if (this.seenMpEventIds.has(shot.eventId)) return;
      this.markMpEventSeen(shot.eventId);
    }
    if (shot.shooterId !== this.youId) {
      const dist = Math.hypot(
        shot.origin.x - this.pos.x,
        shot.origin.y - this.pos.y,
        shot.origin.z - this.pos.z
      );
      if (dist < 45) {
        const vol = Math.max(0.06, 0.35 * (1 - dist / 45));
        soundEngine.playGunshot(shot.weaponId, vol);
      }
    }

    this.createTracer(shot.origin, shot.hitPoint, Boolean(shot.isPlasma));
    this.createImpactSparks(shot.hitPoint, Boolean(shot.hitPlayerId));
  }

  public onLocalHitConfirmed(headshot: boolean, killed: boolean): void {
    soundEngine.playHitmarker(headshot);
    if (killed) {
      this.hitstopTimer = 0.042;
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.03);
    }
  }

  public onLocalDamaged(): void {
    soundEngine.playDamageTaken();
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.065);
  }

  public requestPointerLock(): void {
    if (!this.inMatch) return;
    if (!this.survivalActive && this.roomStatus === 'round_end') return;
    if (this.survivalActive && this.survivalGameOver) return;
    if (document.pointerLockElement !== this.renderer.domElement) {
      this.renderer.domElement.requestPointerLock?.();
    }
  }

  public exitPointerLock(): void {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  private clearRemoteActors(): void {
    for (const actor of this.remoteActors.values()) {
      this.scene.remove(actor.rig.root);
      actor.rig.dispose();
    }
    this.remoteActors.clear();
  }

  private createTracer(
    from: Vec3,
    to: Vec3,
    kind: boolean | 'bullet' | 'plasma' | 'sniper'
  ): void {
    const mode = kind === true ? 'plasma' : kind === false ? 'bullet' : kind;
    _startVec.set(from.x, from.y, from.z);
    _endVec.set(to.x, to.y, to.z);
    const dist = _startVec.distanceTo(_endVec);
    if (dist < 0.4) return;

    if (this.tracers.length >= 24) {
      const oldest = this.tracers.shift()!;
      this.scene.remove(oldest.mesh);
      this.tracerPool.push(oldest.mesh);
    }

    const mat =
      mode === 'plasma'
        ? this.bossTracerMat
        : mode === 'sniper'
          ? this.sniperTracerMat
          : this.tracerMat;
    const mesh = this.tracerPool.pop() ?? new THREE.Mesh(this.tracerGeo, mat);
    mesh.material = mat;
    const thickness = mode === 'plasma' ? 2.2 : mode === 'sniper' ? 2.5 : 1.05;
    mesh.scale.set(thickness, thickness, Math.min(dist, 50));
    _mid.lerpVectors(_startVec, _endVec, 0.5);
    mesh.position.copy(_mid);
    mesh.lookAt(_endVec);
    this.scene.add(mesh);
    const life = mode === 'sniper' ? 0.16 : mode === 'plasma' ? 0.14 : 0.08;
    this.tracers.push({
      mesh,
      life,
      maxLife: life,
    });
  }

  private spawnShellCasing(weaponId: WeaponId): void {
    if (weaponId === 'crossbow' || weaponId === 'rpg7' || weaponId === 'plasma') return;
    if (this.shells.length >= 20) {
      const oldest = this.shells.shift()!;
      this.scene.remove(oldest.mesh);
      this.shellPool.push(oldest.mesh);
    }
    const isShotgun = SHOTGUN_WEAPONS.has(weaponId);
    const mat = isShotgun ? this.shellMatShotgun : this.shellMatBrass;
    const mesh = this.shellPool.pop() ?? new THREE.Mesh(this.shellGeo, mat);
    mesh.material = mat;
    mesh.scale.set(isShotgun ? 1.5 : 1, isShotgun ? 1.5 : 1, isShotgun ? 1.45 : 1);
    this.viewModel.getEjectWorldPos(this.ejectTmpVec);
    mesh.position.copy(this.ejectTmpVec);
    this.camRightVec.set(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
    this.camUpVec.set(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
    const outSpeed = 1.6 + Math.random() * 0.9;
    const upSpeed = 1.3 + Math.random() * 0.65;
    this.scene.add(mesh);
    this.shells.push({
      mesh,
      vx: this.camRightVec.x * outSpeed + this.camUpVec.x * upSpeed,
      vy: this.camRightVec.y * outSpeed + this.camUpVec.y * upSpeed,
      vz: this.camRightVec.z * outSpeed + this.camUpVec.z * upSpeed,
      rx: (Math.random() - 0.5) * 18,
      ry: (Math.random() - 0.5) * 18,
      rz: (Math.random() - 0.5) * 18,
      life: 1.45,
      bounced: false,
    });
  }

  private spawnSmokePuff(x: number, y: number, z: number, scale = 1.0): void {
    if (this.smokePuffs.length >= 16) {
      const oldest = this.smokePuffs.shift()!;
      this.scene.remove(oldest.mesh);
      this.smokePool.push(oldest.mesh);
    }
    const mesh = this.smokePool.pop() ?? new THREE.Mesh(this.smokeGeo, this.smokeMat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(scale);
    this.scene.add(mesh);
    this.smokePuffs.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.5,
      vy: 0.65 + Math.random() * 0.45,
      vz: (Math.random() - 0.5) * 0.5,
      life: 0.48,
      maxLife: 0.48,
    });
  }

  private spawnBulletHole(point: Vec3, normal: Vec3): void {
    if (this.bulletHoles.length >= 24) {
      const oldest = this.bulletHoles.shift()!;
      this.scene.remove(oldest.mesh);
      this.bulletHolePool.push(oldest.mesh);
    }
    const mesh = this.bulletHolePool.pop() ?? new THREE.Mesh(this.bulletHoleGeo, this.bulletHoleMat);
    mesh.position.set(
      point.x + normal.x * 0.025,
      point.y + normal.y * 0.025,
      point.z + normal.z * 0.025
    );
    mesh.lookAt(point.x + normal.x, point.y + normal.y, point.z + normal.z);
    this.scene.add(mesh);
    this.bulletHoles.push({ mesh, life: 6.0, maxLife: 6.0 });
  }

  private spawnPlayerRocket(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    damage: number,
    radius: number
  ): void {
    const mesh = new THREE.Mesh(this.rocketGeo, this.rocketMat);
    mesh.position.set(x, y, z);
    mesh.lookAt(x + dx, y + dy, z + dz);
    this.scene.add(mesh);
    const speed = 36;
    this.playerRockets.push({
      mesh,
      x,
      y,
      z,
      vx: dx * speed,
      vy: dy * speed,
      vz: dz * speed,
      damage,
      radius,
      life: 3.5,
      smokeTimer: 0,
    });
  }

  private detonatePlayerRocket(r: PlayerRocketFX): void {
    soundEngine.playExplosion();
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.085);
    this.createImpactSparks({ x: r.x, y: r.y, z: r.z }, false);
    this.createImpactSparks({ x: r.x, y: r.y + 0.3, z: r.z }, false);
    for (let k = 0; k < 4; k++) {
      this.spawnSmokePuff(
        r.x + (Math.random() - 0.5) * 1.1,
        r.y + Math.random() * 0.8,
        r.z + (Math.random() - 0.5) * 1.1,
        2.6
      );
    }
    const rSq = r.radius * r.radius;
    const toKill: string[] = [];
    for (const enemy of this.survivalEnemies) {
      const dx = enemy.x - r.x;
      const dy = enemy.y + 0.9 - r.y;
      const dz = enemy.z - r.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq <= rSq) {
        const falloff = 1 - Math.min(0.6, Math.sqrt(distSq) / (r.radius * 1.3));
        const dmg = Math.round(r.damage * falloff);
        enemy.hp = Math.max(0, enemy.hp - dmg);
        enemy.hitFlashTimer = 0.14;
        const killed = enemy.hp <= 0;
        this.onLocalHitConfirmed(false, killed);
        this.callbacks.onSurvivalHit?.(dmg, false, killed);
        if (killed) toKill.push(enemy.id);
      }
    }
    for (const id of toKill) {
      const idx = this.survivalEnemies.findIndex((e) => e.id === id);
      if (idx === -1) continue;
      const enemy = this.survivalEnemies[idx];
      this.survivalKills += 1;
      this.survivalStreak += 1;
      const streakBonus = Math.min(3, 1 + Math.floor(this.survivalStreak / 5) * 0.25);
      this.survivalScore += Math.round(
        (enemy.isBoss ? 500 * this.survivalWave : 100) *
          streakBonus *
          DIFFICULTY_CONFIGS[this.survivalDifficulty].xpMult
      );
      this.saveSurvivalRecords();
      if (enemy.isBoss) {
        this.releaseBossRig(enemy.bossType ?? 'ravager', enemy.rig);
      } else {
        this.releaseMobRig(enemy.mobType, enemy.rig);
      }
      this.survivalEnemies.splice(idx, 1);
    }
  }

  private createImpactSparks(point: Vec3, isPlayer: boolean): void {
    const count = isPlayer ? 5 : 4;
    const mat = isPlayer ? this.sparkMatBlood : this.sparkMatWood;
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= 36) {
        const oldest = this.sparks.shift()!;
        this.scene.remove(oldest.mesh);
        this.sparkPool.push(oldest.mesh);
      }
      const mesh = this.sparkPool.pop() ?? new THREE.Mesh(this.sparkGeo, mat);
      mesh.material = mat;
      mesh.position.set(point.x, point.y, point.z);
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 1.5 + Math.random() * 3.5,
        vz: (Math.random() - 0.5) * 4.5,
        life: 0.25 + Math.random() * 0.15,
      });
    }
  }

  private getCurrentWeaponId(): WeaponId {
    return this.activeSlot === 'primary' ? this.primaryWeapon : this.sidearmWeapon;
  }

  private startReload(): void {
    if (this.reloading) return;
    const slot = this.activeSlot;
    const wId = this.getCurrentWeaponId();
    const spec = WEAPONS[wId];
    const st = this.ammoState[slot];
    if (st.mag >= spec.magSize || st.reserve <= 0) return;

    this.reloading = true;
    this.reloadElapsed = 0;
    this.reloadDuration = spec.reloadMs / 1000;
    soundEngine.playReload();
  }

  // Checks if crosshair is on enemy (turns crosshair RED) & gently magnetizes aim when Default Aim is ON
  private updateTargetDetectionAndAimAssist(dt: number): void {
    this.targetLocked = false;
    if (!this.mapData || this.roomStatus !== 'playing' || !this.isAlive) return;

    _eyeVec.x = this.pos.x;
    _eyeVec.y = this.pos.y + this.eyeHeight;
    _eyeVec.z = this.pos.z;

    const fwdX = -Math.sin(this.yaw) * Math.cos(this.pitch);
    const fwdY = Math.sin(this.pitch);
    const fwdZ = -Math.cos(this.yaw) * Math.cos(this.pitch);
    _fwdVec.x = fwdX;
    _fwdVec.y = fwdY;
    _fwdVec.z = fwdZ;

    let candCount = 0;
    const pushCand = (
      x: number,
      y: number,
      z: number,
      radius: number,
      height: number,
      aimY: number
    ) => {
      if (candCount < this.aimCandidates.length) {
        const c = this.aimCandidates[candCount];
        c.x = x;
        c.y = y;
        c.z = z;
        c.radius = radius;
        c.height = height;
        c.aimY = aimY;
      } else {
        this.aimCandidates.push({ x, y, z, radius, height, aimY });
      }
      candCount += 1;
    };

    if (this.survivalActive) {
      for (const e of this.survivalEnemies) {
        const s = e.isBoss ? 1.45 : 1.0;
        pushCand(
          e.x,
          e.y,
          e.z,
          (PLAYER_RADIUS + 0.1) * s,
          PLAYER_HEIGHT * s,
          e.y + 1.32 * s
        );
      }
    } else if (this.roomMode === 'coop') {
      for (const e of this.coopActors.values()) {
        const s = e.isBoss ? 1.45 : 1.0;
        pushCand(
          e.targetX,
          e.targetY,
          e.targetZ,
          (PLAYER_RADIUS + 0.1) * s,
          PLAYER_HEIGHT * s,
          e.targetY + 1.32 * s
        );
      }
    } else {
      for (const actor of this.remoteActors.values()) {
        if (!actor.alive) continue;
        if (this.roomMode === 'tdm' && actor.team === this.myTeam) continue;
        const h = actor.crouching ? PLAYER_CROUCH_HEIGHT : PLAYER_HEIGHT;
        pushCand(
          actor.targetX,
          actor.targetY,
          actor.targetZ,
          PLAYER_RADIUS + 0.1,
          h,
          actor.targetY + (actor.crouching ? 0.92 : 1.32)
        );
      }
    }

    if (candCount === 0) return;

    // 1. Direct center-ray check -> turns crosshair RED whenever pointing at a visible enemy
    const wallHit = raycastVoxelMap(this.mapData.grid, _eyeVec, _fwdVec, 130);
    const wallDist = wallHit ? wallHit.distance : 130;

    let hasBestAssist = false;
    let bestYawDiff = 0;
    let bestPitchDiff = 0;
    let bestAngle = Infinity;

    const isEngaging =
      this.mouseLeftDown || this.virtualFiring || this.mouseRightDown || this.virtualAds;
    const maxAngle = isEngaging ? 0.175 : 0.115;

    for (let i = 0; i < candCount; i++) {
      const c = this.aimCandidates[i];
      const hitT = rayIntersectAABB(
        _eyeVec,
        _fwdVec,
        c.x - c.radius,
        c.y,
        c.z - c.radius,
        c.x + c.radius,
        c.y + c.height,
        c.z + c.radius
      );
      if (hitT !== null && hitT < wallDist) {
        this.targetLocked = true;
      }

      if (!this.defaultAimEnabled) continue;

      const dx = c.x - _eyeVec.x;
      const dy = c.aimY - _eyeVec.y;
      const dz = c.z - _eyeVec.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 75 || dist < 0.8) continue;

      const dirX = dx / dist;
      const dirY = dy / dist;
      const dirZ = dz / dist;

      const dot = THREE.MathUtils.clamp(fwdX * dirX + fwdY * dirY + fwdZ * dirZ, -1, 1);
      const angle = Math.acos(dot);
      if (angle > maxAngle) continue;

      _losDirVec.x = dirX;
      _losDirVec.y = dirY;
      _losDirVec.z = dirZ;
      const losWall = raycastVoxelMap(this.mapData.grid, _eyeVec, _losDirVec, dist);
      if (losWall && losWall.distance < dist - 0.35) continue;

      if (angle < 0.055) {
        this.targetLocked = true;
      }

      const desiredYaw = Math.atan2(-dx, -dz);
      const horiz = Math.hypot(dx, dz) || 1;
      const desiredPitch = Math.atan2(dy, horiz);

      let yawDiff = desiredYaw - this.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      const pitchDiff = desiredPitch - this.pitch;

      if (!hasBestAssist || angle < bestAngle) {
        hasBestAssist = true;
        bestYawDiff = yawDiff;
        bestPitchDiff = pitchDiff;
        bestAngle = angle;
      }
    }

    if (this.defaultAimEnabled && hasBestAssist) {
      const pullRate = isEngaging ? 11.5 : 4.5;
      const alpha = 1 - Math.exp(-pullRate * dt);
      this.yaw += bestYawDiff * alpha;
      this.pitch = THREE.MathUtils.clamp(this.pitch + bestPitchDiff * alpha, -1.48, 1.48);
    }
  }

  private tryShoot(isAutoFire = false, isBurstFollowup = false): void {
    if (!this.inMatch || this.roomStatus !== 'playing' || !this.isAlive || this.isDowned) return;
    if (this.survivalActive && (this.survivalPaused || this.survivalGameOver)) return;
    if (this.reloading) return;
    if (!isBurstFollowup && !this.pointerLocked && !this.virtualFiring && !isAutoFire) return;

    const now = performance.now();
    if (this.holdingGrenade) {
      if (now - this.lastGrenadeThrowAt < 800 || this.localGrenades <= 0) return;
      this.lastGrenadeThrowAt = now;
      this.localGrenades -= 1;
      this.holdingGrenade = false;
      this.viewModel.root.visible = true;

      const throwDir = new THREE.Vector3(0, 0, -1).applyEuler(this.camera.rotation).normalize();
      const throwSpeed = 19;
      const origin: Vec3 = {
        x: this.camera.position.x,
        y: this.camera.position.y - 0.1,
        z: this.camera.position.z,
      };
      const velocity: Vec3 = {
        x: throwDir.x * throwSpeed,
        y: throwDir.y * throwSpeed + 3.2,
        z: throwDir.z * throwSpeed,
      };
      if (this.survivalActive) {
        this.localSpGrenades.push({
          id: `spg_${Math.random().toString(36).slice(2, 8)}`,
          x: origin.x,
          y: origin.y,
          z: origin.z,
          vx: velocity.x,
          vy: velocity.y,
          vz: velocity.z,
          landed: false,
          landedAt: 0,
        });
      } else {
        this.callbacks.onSendThrowGrenade?.(
          origin,
          velocity,
          this.roomRoundNumber,
          this.roomMatchId
        );
      }
      return;
    }
    const wId = isBurstFollowup ? this.burstWeapon : this.getCurrentWeaponId();
    const spec = WEAPONS[wId];
    if (!isBurstFollowup && now - this.lastShotAt < spec.fireRateMs) return;

    const st = this.ammoState[this.activeSlot];
    if (st.mag <= 0) {
      this.burstRemaining = 0;
      this.lastShotAt = now;
      soundEngine.playDryFire();
      this.startReload();
      return;
    }

    if (!isBurstFollowup) {
      this.lastShotAt = now;
      if (spec.burstCount && spec.burstCount > 1) {
        this.burstWeapon = wId;
        this.burstRemaining = spec.burstCount - 1;
        this.burstNextAt = now + (spec.burstGapMs ?? 55);
      }
    }
    st.mag -= 1;

    soundEngine.playGunshot(wId, 0.45);
    this.viewModel.triggerRecoil();
    this.spawnShellCasing(wId);
    if (!spec.silent) {
      this.viewModel.getMuzzleWorldPos(this.muzzleTmpVec);
      this.spawnSmokePuff(
        this.muzzleTmpVec.x,
        this.muzzleTmpVec.y + 0.02,
        this.muzzleTmpVec.z,
        wId === 'rpg7' || SHOTGUN_WEAPONS.has(wId) ? 1.55 : 0.9
      );
    }

    const baseSpread = THREE.MathUtils.lerp(spec.spreadHip, spec.spreadAds, this.adsAlpha);
    // When Default Aim has a RED lock on target, tighten spread for crisp shots
    const aimAssistTighten = this.defaultAimEnabled && this.targetLocked ? 0.25 : 1.0;
    const totalSpread = (baseSpread + this.dynamicSpread * 0.35) * aimAssistTighten;

    const eyePos: Vec3 = {
      x: this.pos.x,
      y: this.pos.y + this.eyeHeight,
      z: this.pos.z,
    };
    this.viewModel.getMuzzleWorldPos(this.muzzleTmpVec);
    const muzzleOrigin: Vec3 = {
      x: this.muzzleTmpVec.x,
      y: this.muzzleTmpVec.y,
      z: this.muzzleTmpVec.z,
    };

    const directions: Vec3[] = [];
    for (let i = 0; i < spec.pellets; i++) {
      _dir.set(0, 0, -1).applyEuler(this.camera.rotation);
      _dir.x += (Math.random() - 0.5) * 2 * totalSpread;
      _dir.y += (Math.random() - 0.5) * 2 * totalSpread;
      _dir.z += (Math.random() - 0.5) * 2 * totalSpread;
      _dir.normalize();
      directions.push({ x: _dir.x, y: _dir.y, z: _dir.z });

      if (!this.survivalActive && this.mapData) {
        const hit = raycastVoxelMap(
          this.mapData.grid,
          eyePos,
          { x: _dir.x, y: _dir.y, z: _dir.z },
          spec.range
        );
        const endPt = hit
          ? hit.point
          : {
              x: eyePos.x + _dir.x * spec.range,
              y: eyePos.y + _dir.y * spec.range,
              z: eyePos.z + _dir.z * spec.range,
            };
        this.createTracer(
          muzzleOrigin,
          endPt,
          wId === 'plasma' ? 'plasma' : SNIPER_SCOPE_WEAPONS.has(wId) ? 'sniper' : 'bullet'
        );
        if (hit) {
          this.createImpactSparks(hit.point, false);
          this.spawnBulletHole(hit.point, hit.normal);
        }
      }
    }

    if (this.survivalActive) {
      this.handleSurvivalShoot(eyePos, directions, wId);
    } else {
      try {
        this.callbacks.onSendShoot(
          eyePos,
          directions,
          wId,
          this.roomRoundNumber,
          this.roomMatchId || undefined
        );
      } catch (err) {
        console.warn('[engine] onSendShoot failed:', (err as Error)?.message ?? err);
      }
    }

    const recoilScale =
      (1 - this.adsAlpha * 0.25) * (this.defaultAimEnabled && this.targetLocked ? 0.55 : 1.0);
    this.recoilOffsetPitch += spec.recoilPitch * recoilScale;
    this.recoilOffsetYaw += (Math.random() - 0.5) * 2 * spec.recoilYaw * recoilScale;
    this.dynamicSpread = Math.min(0.05, this.dynamicSpread + 0.012);
    const punch =
      wId === 'barrett' || wId === 'rpg7'
        ? 0.072
        : SNIPER_SCOPE_WEAPONS.has(wId) || wId === 'doublebarrel'
          ? 0.052
          : SHOTGUN_WEAPONS.has(wId) || wId === 'deagle' || wId === 'magnum'
            ? 0.032
            : 0.014;
    this.shakeIntensity = Math.max(this.shakeIntensity, punch);

    if (!spec.automatic && !isBurstFollowup) {
      this.mouseLeftDown = false;
    }
    if (st.mag === 0 && st.reserve > 0) {
      this.burstRemaining = 0;
      this.startReload();
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onOrientationOrFullscreen);
    window.visualViewport?.addEventListener('resize', this.onResize);
    document.addEventListener('fullscreenchange', this.onOrientationOrFullscreen);
    document.addEventListener('webkitfullscreenchange', this.onOrientationOrFullscreen);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
  }

  private onOrientationOrFullscreen = (): void => {
    this.onResize();
    window.setTimeout(() => this.onResize(), 120);
    window.setTimeout(() => this.onResize(), 320);
  };

  private onResize = (): void => {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      const bloomW = Math.max(64, Math.floor(w * 0.25));
      const bloomH = Math.max(64, Math.floor(h * 0.25));
      this.bloomPass.setSize(bloomW, bloomH);
      this.bloomPass.resolution.set(bloomW, bloomH);
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onWindowBlur = (): void => {
    this.heldKeys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.virtualFiring = false;
    this.virtualAds = false;
    this.virtualReviving = false;
    this.joyRawX = 0;
    this.joyRawY = 0;
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked) {
      this.heldKeys.clear();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
    }
    this.callbacks.onPointerLockChange(this.pointerLocked);
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.pointerLocked || !this.inMatch || (!this.isAlive && !this.isDowned)) return;
    if (this.survivalActive && this.survivalPaused) return;
    if (!Number.isFinite(e.movementX) || !Number.isFinite(e.movementY)) return;
    // Ignore sudden browser pointer-lock warp spikes (>240px in a single event)
    if (Math.abs(e.movementX) > 240 || Math.abs(e.movementY) > 240) return;
    const adsSens =
      this.adsAlpha > 0.4
        ? (SNIPER_SCOPE_WEAPONS.has(this.getCurrentWeaponId()) ? 0.35 : this.settings.adsSensitivity)
        : 1.0;
    const sens = 0.0021 * this.settings.sensitivity * adsSens;
    this.yaw -= THREE.MathUtils.clamp(e.movementX, -120, 120) * sens;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch - THREE.MathUtils.clamp(e.movementY, -120, 120) * sens,
      -1.45,
      1.45
    );
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (!this.inMatch) return;
    if (this.survivalActive && (this.survivalPaused || this.survivalGameOver)) return;
    if (!this.pointerLocked) {
      return;
    }
    if (e.button === 0) {
      this.mouseLeftDown = true;
      this.tryShoot();
    } else if (e.button === 2) {
      this.mouseRightDown = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseLeftDown = false;
    if (e.button === 2) this.mouseRightDown = false;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.rebindListening) return;
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
      return;
    }
    if (!this.inMatch) return;
    if (e.code === 'Escape') {
      this.callbacks.onPauseRequest();
      return;
    }

    const kb = this.settings.keybinds;
    if (e.code === kb.toggleMouseLock) {
      e.preventDefault();
      this.togglePointerLock();
      return;
    }

    this.heldKeys.add(e.code);

    if (e.code === kb.jump) {
      e.preventDefault();
      this.jumpBufferTimer = 0.14;
    } else if (e.code === kb.reload) {
      this.startReload();
    } else if (e.code === kb.dash) {
      this.triggerDash();
    } else if (e.code === kb.primaryWeapon) {
      this.switchWeaponSlot('primary');
    } else if (e.code === kb.pistolWeapon) {
      this.switchWeaponSlot('pistol');
    } else if (e.code === (kb.grenade || 'KeyG')) {
      this.toggleGrenade();
    } else if (e.code === kb.crouch) {
      this.crouching = !this.crouching;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private stepLocalPlayer(dt: number): void {
    if (!this.mapData) return;
    if (this.survivalActive && this.survivalPaused) return;

    if (this.roomStatus !== 'playing') {
      this.vel.set(0, 0, 0);
      this.camera.position.set(this.pos.x, this.pos.y + PLAYER_EYE_HEIGHT, this.pos.z);
      this.camera.up.set(0, 1, 0);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.set(
        Number.isFinite(this.pitch) ? THREE.MathUtils.clamp(this.pitch, -1.45, 1.45) : 0,
        Number.isFinite(this.yaw) ? this.yaw : 0,
        0,
        'YXZ'
      );
      return;
    }

    const wId = this.getCurrentWeaponId();
    const spec = WEAPONS[wId];

    if (this.reloading) {
      this.reloadElapsed += dt;
      if (this.reloadElapsed >= this.reloadDuration) {
        const st = this.ammoState[this.activeSlot];
        const needed = spec.magSize - st.mag;
        const take = Math.min(needed, st.reserve);
        st.mag += take;
        st.reserve -= take;
        this.reloading = false;
        this.reloadElapsed = 0;
      }
    }

    const kb = this.settings.keybinds;
    const isCrouchHeld = this.isDowned || this.crouching || this.heldKeys.has('ControlLeft');
    const targetEye = this.isDowned ? 0.78 : isCrouchHeld ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 16, dt);
    const colHeight = isCrouchHeld ? PLAYER_CROUCH_HEIGHT : PLAYER_HEIGHT;

    // Smooth virtual joystick interpolation
    this.joySmoothX = THREE.MathUtils.damp(this.joySmoothX, this.joyRawX, 18, dt);
    this.joySmoothY = THREE.MathUtils.damp(this.joySmoothY, this.joyRawY, 18, dt);

    let fwd = 0;
    let right = 0;
    if (this.heldKeys.has(kb.forward) || this.heldKeys.has('ArrowUp')) fwd += 1;
    if (this.heldKeys.has(kb.backward) || this.heldKeys.has('ArrowDown')) fwd -= 1;
    if (this.heldKeys.has(kb.right) || this.heldKeys.has('ArrowRight')) right += 1;
    if (this.heldKeys.has(kb.left) || this.heldKeys.has('ArrowLeft')) right -= 1;

    // Combine custom keys + Smooth Analog Joystick
    fwd += this.joySmoothY;
    right += this.joySmoothX;

    const adsInput = !this.isDowned && (this.mouseRightDown || this.virtualAds);
    const adsTarget = adsInput && !this.reloading ? 1 : 0;
    this.adsAlpha = THREE.MathUtils.damp(this.adsAlpha, adsTarget, 16, dt);

    const joyMag = Math.hypot(this.joySmoothX, this.joySmoothY);
    const isSprinting =
      !this.isDowned &&
      (this.heldKeys.has(kb.sprint) || (joyMag > 0.82 && this.joySmoothY > 0.45)) &&
      fwd > 0.1 &&
      !isCrouchHeld &&
      this.adsAlpha < 0.2 &&
      !this.reloading;

    const overdriveMult = !this.survivalActive && this.roomOverdrive ? 1.18 : 1.0;
    const baseSpeed = 6.2 * spec.moveSpeedMult * overdriveMult;
    const speed = this.isDowned
      ? 1.55
      : isCrouchHeld
        ? baseSpeed * 0.56
        : this.adsAlpha > 0.3
          ? baseSpeed * 0.65
          : isSprinting
            ? baseSpeed * 1.38
            : baseSpeed;

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    let moveX = -sinY * fwd + cosY * right;
    let moveZ = -cosY * fwd - sinY * right;
    const moveLen = Math.hypot(moveX, moveZ);
    const analogScale = Math.min(1, Math.hypot(fwd, right));
    if (moveLen > 0.001) {
      moveX = (moveX / moveLen) * speed * analogScale;
      moveZ = (moveZ / moveLen) * speed * analogScale;
    }

    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.dashIFrameTimer > 0) this.dashIFrameTimer = Math.max(0, this.dashIFrameTimer - dt);
    if (this.dashActiveTimer > 0 && !this.isDowned) {
      this.dashActiveTimer = Math.max(0, this.dashActiveTimer - dt);
      this.vel.x = this.dashDirX * 19.5;
      this.vel.z = this.dashDirZ * 19.5;
    } else {
      const accel = this.onGround ? 18 : 6;
      this.vel.x = THREE.MathUtils.damp(this.vel.x, moveX, accel, dt);
      this.vel.z = THREE.MathUtils.damp(this.vel.z, moveZ, accel, dt);
    }

    if (this.onGround) this.coyoteTimer = 0.11;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;

    const lowGrav = !this.survivalActive && this.roomLowGravity;
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && !this.isDowned) {
      this.vel.y = lowGrav ? 10.3 : 8.4;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.crouching = false;
    }

    this.vel.y -= (lowGrav ? 11.2 : 23.0) * dt;

    // 2s post-spawn unstuck/respawn safeguard
    if (this.inMatch && this.roomStatus === 'playing' && this.isAlive && !this.isDowned) {
      const sinceSpawn = (performance.now() - this.spawnCheckTime) * 0.001;
      const movedFromSpawn = Math.hypot(
        this.pos.x - this.lastSpawnPos.x,
        this.pos.z - this.lastSpawnPos.z
      );
      const tryingToMove = analogScale > 0.15;
      const stuckInSolid = collidesWithMap(
        this.mapData.grid,
        this.pos.x,
        this.pos.y,
        this.pos.z,
        PLAYER_RADIUS,
        colHeight
      );
      if (stuckInSolid || (sinceSpawn < 5.0 && tryingToMove && movedFromSpawn < 0.12)) {
        this.unstuckTimer += dt;
        if (this.unstuckTimer >= 2.0 || (stuckInSolid && this.unstuckTimer >= 0.45)) {
          const safe = findSafeSpawnPoint(this.mapData.grid, {
            x: this.pos.x,
            y: this.pos.y,
            z: this.pos.z,
          });
          this.pos.set(safe.x, safe.y, safe.z);
          this.vel.set(0, 0, 0);
          this.lastSpawnPos.copy(this.pos);
          this.unstuckTimer = 0;
        }
      } else {
        this.unstuckTimer = 0;
      }
    }

    const nextX = this.pos.x + this.vel.x * dt;
    if (!collidesWithMap(this.mapData.grid, nextX, this.pos.y, this.pos.z, PLAYER_RADIUS, colHeight)) {
      this.pos.x = nextX;
    } else if (
      this.onGround &&
      !collidesWithMap(this.mapData.grid, nextX, this.pos.y + 1.04, this.pos.z, PLAYER_RADIUS, colHeight)
    ) {
      this.pos.x = nextX;
      this.pos.y += 1.02;
    } else {
      this.vel.x = 0;
    }

    const nextZ = this.pos.z + this.vel.z * dt;
    if (!collidesWithMap(this.mapData.grid, this.pos.x, this.pos.y, nextZ, PLAYER_RADIUS, colHeight)) {
      this.pos.z = nextZ;
    } else if (
      this.onGround &&
      !collidesWithMap(this.mapData.grid, this.pos.x, this.pos.y + 1.04, nextZ, PLAYER_RADIUS, colHeight)
    ) {
      this.pos.z = nextZ;
      this.pos.y += 1.02;
    } else {
      this.vel.z = 0;
    }

    const nextY = this.pos.y + this.vel.y * dt;
    if (this.vel.y <= 0) {
      if (nextY <= 0.01) {
        this.pos.y = 0.01;
        this.vel.y = 0;
        this.onGround = true;
      } else if (
        collidesWithMap(this.mapData.grid, this.pos.x, nextY, this.pos.z, PLAYER_RADIUS, colHeight)
      ) {
        const snapped = Math.ceil(nextY - 0.05);
        if (!collidesWithMap(this.mapData.grid, this.pos.x, snapped + 0.01, this.pos.z, PLAYER_RADIUS, colHeight)) {
          this.pos.y = snapped + 0.01;
        }
        this.vel.y = 0;
        this.onGround = true;
      } else {
        this.pos.y = nextY;
        this.onGround = false;
      }
    } else {
      if (!collidesWithMap(this.mapData.grid, this.pos.x, nextY, this.pos.z, PLAYER_RADIUS, colHeight)) {
        this.pos.y = nextY;
        this.onGround = false;
      } else {
        this.vel.y = 0;
      }
    }

    const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && horizSpeed > 1.8) {
      this.footstepTimer -= dt * (isSprinting ? 1.4 : 1.0);
      if (this.footstepTimer <= 0) {
        this.footstepTimer = 0.36;
        soundEngine.playFootstep();
      }
    }

    // Update target detection (red crosshair) & Default Aim Assist before shooting
    if (!this.isDowned) {
      this.updateTargetDetectionAndAimAssist(dt);
      const autoFireReady =
        this.settings.controlMode === 'phone' &&
        this.settings.autoFireOnLock &&
        this.targetLocked;
      if (this.burstRemaining > 0 && performance.now() >= this.burstNextAt) {
        this.burstRemaining -= 1;
        this.burstNextAt = performance.now() + (WEAPONS[this.burstWeapon].burstGapMs ?? 55);
        this.tryShoot(false, true);
      } else if ((this.mouseLeftDown || this.virtualFiring) && (spec.automatic || this.virtualFiring)) {
        this.tryShoot();
      } else if (autoFireReady) {
        this.tryShoot(true);
      }
    }

    this.recoilOffsetPitch = THREE.MathUtils.damp(this.recoilOffsetPitch, 0, 12, dt);
    this.recoilOffsetYaw = THREE.MathUtils.damp(this.recoilOffsetYaw, 0, 12, dt);
    this.dynamicSpread = THREE.MathUtils.damp(this.dynamicSpread, 0, 10, dt);
    this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 14, dt);

    const baseFov = this.settings.fov;
    const targetFov = THREE.MathUtils.lerp(
      this.dashActiveTimer > 0 ? baseFov + 9 : isSprinting ? baseFov + 6 : baseFov,
      Math.min(spec.adsFov, baseFov - 6),
      this.adsAlpha
    );
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 18, dt);
      this.camera.updateProjectionMatrix();
    }

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity;

    this.camera.position.set(
      this.pos.x + shakeX,
      this.pos.y + this.eyeHeight + shakeY,
      this.pos.z
    );
    if (!Number.isFinite(this.yaw)) this.yaw = 0;
    if (!Number.isFinite(this.pitch)) this.pitch = 0;
    this.camera.up.set(0, 1, 0);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(
      THREE.MathUtils.clamp(this.pitch + this.recoilOffsetPitch, -1.48, 1.48),
      this.yaw + this.recoilOffsetYaw,
      0,
      'YXZ'
    );

    const reloadProg = this.reloading ? Math.min(1, this.reloadElapsed / this.reloadDuration) : 0;
    this.viewModel.update(dt, this.adsAlpha, horizSpeed, isSprinting, this.reloading, reloadProg);

    const now = performance.now();
    const isRevivingHeld = this.heldKeys.has(kb.revive) || this.virtualReviving;
    // Throttle outbound state updates to ~16.6Hz (every 60ms) to avoid queue buildup/drops
    if (!this.survivalActive && now - this.lastStateSentAt >= 60) {
      this.lastStateSentAt = now;
      try {
        this.callbacks.onSendState({
          x: this.pos.x,
          y: this.pos.y,
          z: this.pos.z,
          yaw: this.yaw,
          pitch: this.pitch,
          crouching: isCrouchHeld,
          sprinting: isSprinting,
          reviving: !this.isDowned && isRevivingHeld,
          weaponId: wId,
          roundId: this.roomRoundNumber,
          matchId: this.roomMatchId || undefined,
        });
      } catch (err) {
        console.warn('[engine] onSendState failed:', (err as Error)?.message ?? err);
      }
    }

    if (now - this.lastHudSentAt >= 45) {
      this.lastHudSentAt = now;
      const st = this.ammoState[this.activeSlot];
      const baseSpread = THREE.MathUtils.lerp(spec.spreadHip, spec.spreadAds, this.adsAlpha);
      this.callbacks.onHudUpdate({
        ammoInMag: st.mag,
        magSize: spec.magSize,
        reserveAmmo: st.reserve,
        reloading: this.reloading,
        reloadProgress: reloadProg,
        activeSlot: this.activeSlot,
        weaponId: wId,
        ads: this.adsAlpha > 0.35,
        sprinting: isSprinting,
        crouching: isCrouchHeld,
        crosshairSpread: baseSpread + this.dynamicSpread + horizSpeed * 0.0022,
        pointerLocked: this.pointerLocked,
        isSniperScoped: SNIPER_SCOPE_WEAPONS.has(wId) && this.adsAlpha > 0.72,
        targetLocked: this.targetLocked,
        defaultAimEnabled: this.defaultAimEnabled,
        fps: this.currentFps,
        frameTimeMs: this.frameTimeMs,
        dashCooldownRatio: Math.min(1, Math.max(0, this.dashCooldown / DASH_COOLDOWN_SEC)),
        grenades: this.localGrenades,
        holdingGrenade: this.holdingGrenade,
        nearbyGrenadeAngle: this.nearbyGrenadeAngle,
      });
    }
  }

  private stepVisuals(dt: number): void {
    this.elapsedAtmosphere += dt;
    this.builtMap?.updateAtmosphere?.(this.elapsedAtmosphere);

    // Animate roaming Minecraft animals
    for (const ani of this.mpAnimalActors.values()) {
      const prevX = ani.rig.root.position.x;
      const prevZ = ani.rig.root.position.z;
      const alpha = Math.min(1, dt * 12);
      ani.rig.root.position.x = THREE.MathUtils.lerp(prevX, ani.targetX, alpha);
      ani.rig.root.position.y = THREE.MathUtils.lerp(ani.rig.root.position.y, ani.targetY, alpha);
      ani.rig.root.position.z = THREE.MathUtils.lerp(prevZ, ani.targetZ, alpha);
      ani.rig.root.rotation.y = ani.targetYaw;
      const spd = Math.hypot(ani.rig.root.position.x - prevX, ani.rig.root.position.z - prevZ) / Math.max(dt, 0.001);
      if (ani.hitFlash > 0) ani.hitFlash = Math.max(0, ani.hitFlash - dt);
      ani.rig.update(dt, spd, ani.hitFlash > 0);
    }

    // PUBG-style ballistic grenade trajectory arc + ground landing ring
    if (this.holdingGrenade && this.inMatch && this.roomStatus === 'playing' && this.isAlive && !this.isDowned && this.mapData) {
      this.viewModel.root.visible = false;
      if (!this.grenadeArcLine) {
        const arcGeo = new THREE.BufferGeometry();
        const arcMat = new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.85 });
        this.grenadeArcLine = new THREE.Line(arcGeo, arcMat);
        this.scene.add(this.grenadeArcLine);
      }
      if (!this.grenadeLandingRing) {
        const ringGeo = new THREE.RingGeometry(0.35, 0.55, 28);
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#f59e0b',
          transparent: true,
          opacity: 0.8,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        this.grenadeLandingRing = new THREE.Mesh(ringGeo, ringMat);
        this.grenadeLandingRing.rotation.x = -Math.PI / 2;
        this.scene.add(this.grenadeLandingRing);
      }

      const throwDir = new THREE.Vector3(0, 0, -1).applyEuler(this.camera.rotation).normalize();
      const throwSpeed = 19;
      let gx = this.camera.position.x;
      let gy = this.camera.position.y - 0.1;
      let gz = this.camera.position.z;
      let vx = throwDir.x * throwSpeed;
      let vy = throwDir.y * throwSpeed + 3.2;
      let vz = throwDir.z * throwSpeed;
      const gravity = this.roomLowGravity ? 9 : 18;
      const pts: THREE.Vector3[] = [new THREE.Vector3(gx, gy, gz)];
      let landPt: THREE.Vector3 | null = null;
      const stepDt = 0.04;

      for (let s = 0; s < 45; s++) {
        vy -= gravity * stepDt;
        const nx = gx + vx * stepDt;
        const ny = gy + vy * stepDt;
        const nz = gz + vz * stepDt;
        if (ny <= 0.05 || collidesWithMap(this.mapData.grid, nx, ny, nz, 0.12, 0.16)) {
          landPt = new THREE.Vector3(gx, Math.max(0.06, gy), gz);
          pts.push(landPt);
          break;
        }
        gx = nx;
        gy = ny;
        gz = nz;
        pts.push(new THREE.Vector3(gx, gy, gz));
      }
      this.grenadeArcLine.geometry.setFromPoints(pts);
      this.grenadeArcLine.visible = true;
      if (landPt) {
        this.grenadeLandingRing.position.set(landPt.x, landPt.y + 0.04, landPt.z);
        this.grenadeLandingRing.visible = true;
      } else {
        this.grenadeLandingRing.visible = false;
      }
    } else {
      if (this.grenadeArcLine) this.grenadeArcLine.visible = false;
      if (this.grenadeLandingRing) this.grenadeLandingRing.visible = false;
      if (this.inMatch && this.isAlive && !this.isDowned) {
        this.viewModel.root.visible = true;
      }
    }

    // Step Single-Player local grenades (2s post-landing fuse)
    if (this.localSpGrenades.length > 0 && this.mapData) {
      const nowMs = performance.now();
      const gravity = this.roomLowGravity ? 9 : 18;
      for (let i = this.localSpGrenades.length - 1; i >= 0; i--) {
        const g = this.localSpGrenades[i];
        g.vy -= gravity * dt;
        const nx = g.x + g.vx * dt;
        const ny = g.y + g.vy * dt;
        const nz = g.z + g.vz * dt;
        if (!collidesWithMap(this.mapData.grid, nx, g.y, g.z, 0.16, 0.2)) g.x = nx;
        else g.vx *= -0.35;
        if (!collidesWithMap(this.mapData.grid, g.x, g.y, nz, 0.16, 0.2)) g.z = nz;
        else g.vz *= -0.35;
        if (ny > 0.12 && !collidesWithMap(this.mapData.grid, g.x, ny, g.z, 0.16, 0.2)) {
          g.y = ny;
        } else {
          if (g.vy < 0) {
            if (!g.landed) {
              g.landed = true;
              g.landedAt = nowMs;
            }
            g.vy = Math.abs(g.vy) > 1.8 ? -g.vy * 0.32 : 0;
            g.vx *= 0.72;
            g.vz *= 0.72;
          } else {
            g.vy = 0;
          }
          if (g.y < 0.12) g.y = 0.12;
        }

        let vis = this.mpGrenadeVisuals.get(g.id);
        if (!vis) {
          const mat = new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#ef4444', emissiveIntensity: 0.5 });
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.2), mat);
          const ringMat = new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false });
          const ring = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.45, 24), ringMat);
          ring.rotation.x = -Math.PI / 2;
          this.scene.add(mesh, ring);
          vis = { mesh, ring, mat };
          this.mpGrenadeVisuals.set(g.id, vis);
        }
        vis.mesh.position.set(g.x, g.y, g.z);
        vis.ring.position.set(g.x, g.y + 0.04, g.z);
        vis.ring.visible = g.landed;
        if (g.landed) {
          const rem = Math.max(0, 2000 - (nowMs - g.landedAt));
          const ratio = Math.max(0.15, rem / 2000);
          vis.ring.scale.set(ratio * 2.2, ratio * 2.2, 1);
          vis.mat.emissiveIntensity = Math.sin(nowMs * 0.03) > 0 ? 1.5 : 0.2;
        }

        if (g.landed && nowMs - g.landedAt >= 2000) {
          this.localSpGrenades.splice(i, 1);
          this.scene.remove(vis.mesh, vis.ring);
          vis.mesh.geometry.dispose();
          vis.ring.geometry.dispose();
          vis.mat.dispose();
          (vis.ring.material as THREE.Material).dispose();
          this.mpGrenadeVisuals.delete(g.id);

          const radius = 6.5;
          this.handleGrenadeExplosion(g.x, g.y, g.z, radius);
          for (const enemy of this.survivalEnemies) {
            if (enemy.hp <= 0) continue;
            const d = Math.hypot(enemy.x - g.x, enemy.y + 0.9 - g.y, enemy.z - g.z);
            if (d <= radius) {
              const dmg = Math.round(135 * (1 - d / radius));
              enemy.hp = Math.max(0, enemy.hp - dmg);
              enemy.hitFlashTimer = 0.14;
              this.callbacks.onSurvivalHit?.(dmg, false, enemy.hp <= 0);
            }
          }
        }
      }
    }

    for (const actor of this.remoteActors.values()) {
      const prevX = actor.rig.root.position.x;
      const prevY = actor.rig.root.position.y;
      const prevZ = actor.rig.root.position.z;
      const teleportDist = Math.hypot(actor.targetX - prevX, actor.targetZ - prevZ);
      let nx: number;
      let ny: number;
      let nz: number;
      if (teleportDist > 8) {
        nx = actor.targetX;
        ny = actor.targetY;
        nz = actor.targetZ;
      } else {
        nx = THREE.MathUtils.damp(prevX, actor.targetX, 16, dt);
        ny = THREE.MathUtils.damp(prevY, actor.targetY, 16, dt);
        nz = THREE.MathUtils.damp(prevZ, actor.targetZ, 16, dt);
      }
      actor.rig.root.position.set(nx, ny, nz);

      let diff = actor.targetYaw - actor.rig.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      actor.rig.root.rotation.y += diff * Math.min(1, dt * 16);

      const moveDist = Math.hypot(nx - prevX, nz - prevZ);
      const approxSpeed = dt > 0 ? moveDist / dt : 0;
      if (actor.hitFlashTimer > 0) actor.hitFlashTimer -= dt;
      actor.rig.updateAnimation(
        dt,
        approxSpeed,
        actor.crouching,
        actor.targetPitch,
        actor.hitFlashTimer > 0,
        actor.downed ? 0x38bdf8 : 0
      );
    }

    for (const actor of this.coopActors.values()) {
      const prevX = actor.rig.root.position.x;
      const prevZ = actor.rig.root.position.z;
      const nx = THREE.MathUtils.damp(prevX, actor.targetX, 14, dt);
      const ny = THREE.MathUtils.damp(actor.rig.root.position.y, actor.targetY, 14, dt);
      const nz = THREE.MathUtils.damp(prevZ, actor.targetZ, 14, dt);
      actor.rig.root.position.set(nx, ny, nz);

      let diff = actor.targetYaw - actor.rig.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      actor.rig.root.rotation.y += diff * Math.min(1, dt * 14);

      const moveDist = Math.hypot(nx - prevX, nz - prevZ);
      const approxSpeed = dt > 0 ? moveDist / dt : 0;
      if (actor.hitFlashTimer > 0) actor.hitFlashTimer -= dt;
      actor.rig.updateAnimation(
        dt,
        actor.creeperFuse > 0 ? 0.1 : approxSpeed,
        actor.hitFlashTimer > 0,
        actor.creeperFuse
      );
    }

    for (const drop of this.coopSupplies.values()) {
      drop.bobPhase += dt * 2.5;
      if (drop.builtPickup) {
        drop.builtPickup.model.position.y = 0.58 + Math.sin(drop.bobPhase) * 0.12;
        drop.builtPickup.model.rotation.y += dt * 1.4;
        const pulse = 0.94 + Math.sin(drop.bobPhase * 1.5) * 0.12;
        drop.builtPickup.ring.scale.set(pulse, pulse, 1);
      } else {
        drop.group.position.y = drop.y + Math.sin(drop.bobPhase) * 0.12;
        drop.group.rotation.y += dt * 1.4;
      }
    }
    for (const drop of this.mpSupplies.values()) {
      drop.bobPhase += dt * 2.6;
      if (drop.builtPickup) {
        drop.builtPickup.model.position.y = 0.58 + Math.sin(drop.bobPhase) * 0.12;
        drop.builtPickup.model.rotation.y += dt * 1.5;
        const pulse = 0.94 + Math.sin(drop.bobPhase * 1.5) * 0.12;
        drop.builtPickup.ring.scale.set(pulse, pulse, 1);
      } else {
        drop.group.position.y = drop.y + Math.sin(drop.bobPhase) * 0.14;
        drop.group.rotation.y += dt * 1.5;
      }
    }

    // Throttled (~100ms) raycast-occluded sun flare & diagonal god-rays update
    if (this.callbacks.onSunFlareUpdate && this.builtMap && this.mapData) {
      const nowMs = performance.now();
      if (nowMs - this.lastSunFlareCheck >= 100) {
        this.lastSunFlareCheck = nowMs;
        const highShader = (this.settings.shaderLevel ?? 'high') === 'high';
        if (!highShader || !this.inMatch) {
          this.callbacks.onSunFlareUpdate({ visible: false, xPct: 50, yPct: 20, intensity: 0 });
        } else {
          this.sunRayDir.copy(this.builtMap.sunDir).normalize();
          const camDir = new THREE.Vector3();
          this.camera.getWorldDirection(camDir);
          const dot = camDir.dot(this.sunRayDir);
          if (dot > 0.25) {
            this.sunWorldPt.copy(this.camera.position).addScaledVector(this.sunRayDir, 120);
            this.sunNdc.copy(this.sunWorldPt).project(this.camera);
            const xPct = (this.sunNdc.x * 0.5 + 0.5) * 100;
            const yPct = (-this.sunNdc.y * 0.5 + 0.5) * 100;
            const inFrame = xPct > -12 && xPct < 112 && yPct > -12 && yPct < 112;
            const occluded = raycastVoxelMap(
              this.mapData.grid,
              this.camera.position,
              this.sunRayDir,
              48
            );
            if (inFrame && !occluded) {
              const intensity = Math.min(1, (dot - 0.25) / 0.65);
              this.callbacks.onSunFlareUpdate({ visible: true, xPct, yPct, intensity });
            } else {
              this.callbacks.onSunFlareUpdate({ visible: false, xPct, yPct, intensity: 0 });
            }
          } else {
            this.callbacks.onSunFlareUpdate({ visible: false, xPct: 50, yPct: 20, intensity: 0 });
          }
        }
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        this.tracerPool.push(tr.mesh);
        this.tracers.splice(i, 1);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      sp.vy -= 14 * dt;
      sp.mesh.position.x += sp.vx * dt;
      sp.mesh.position.y += sp.vy * dt;
      sp.mesh.position.z += sp.vz * dt;
      if (sp.life <= 0 || sp.mesh.position.y < -0.5) {
        this.scene.remove(sp.mesh);
        this.sparkPool.push(sp.mesh);
        this.sparks.splice(i, 1);
      }
    }

    // Update spinning brass & shotgun shell casings with bounce
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const sh = this.shells[i];
      sh.life -= dt;
      sh.vy -= 12 * dt;
      sh.mesh.position.x += sh.vx * dt;
      sh.mesh.position.y += sh.vy * dt;
      sh.mesh.position.z += sh.vz * dt;
      sh.mesh.rotation.x += sh.rx * dt;
      sh.mesh.rotation.y += sh.ry * dt;
      sh.mesh.rotation.z += sh.rz * dt;
      if (!sh.bounced && sh.mesh.position.y <= 0.04) {
        sh.mesh.position.y = 0.04;
        sh.vy = Math.abs(sh.vy) * 0.36;
        sh.vx *= 0.55;
        sh.vz *= 0.55;
        sh.bounced = true;
      }
      if (sh.life <= 0) {
        this.scene.remove(sh.mesh);
        this.shellPool.push(sh.mesh);
        this.shells.splice(i, 1);
      }
    }

    // Update gentle rising gunsmoke puffs
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const sm = this.smokePuffs[i];
      sm.life -= dt;
      sm.mesh.position.x += sm.vx * dt;
      sm.mesh.position.y += sm.vy * dt;
      sm.mesh.position.z += sm.vz * dt;
      sm.mesh.scale.addScalar(dt * 1.4);
      if (sm.life <= 0) {
        this.scene.remove(sm.mesh);
        this.smokePool.push(sm.mesh);
        this.smokePuffs.splice(i, 1);
      }
    }

    // Update fading bullet-hole marks
    for (let i = this.bulletHoles.length - 1; i >= 0; i--) {
      const bh = this.bulletHoles[i];
      bh.life -= dt;
      if (bh.life <= 0) {
        this.scene.remove(bh.mesh);
        this.bulletHolePool.push(bh.mesh);
        this.bulletHoles.splice(i, 1);
      }
    }

    // Update player RPG-7 rockets w/ smoke trail & explosive AoE detonation
    for (let i = this.playerRockets.length - 1; i >= 0; i--) {
      const rk = this.playerRockets[i];
      rk.life -= dt;
      const nx = rk.x + rk.vx * dt;
      const ny = rk.y + rk.vy * dt;
      const nz = rk.z + rk.vz * dt;
      rk.smokeTimer -= dt;
      if (rk.smokeTimer <= 0) {
        rk.smokeTimer = 0.035;
        this.spawnSmokePuff(rk.x, rk.y, rk.z, 1.35);
      }
      let hit = rk.life <= 0 || ny <= 0.05;
      if (!hit && this.mapData) {
        hit = collidesWithMap(this.mapData.grid, nx, ny - 0.1, nz, 0.18, 0.2);
      }
      if (!hit) {
        for (const e of this.survivalEnemies) {
          const distSq = (e.x - nx) ** 2 + (e.y + 0.9 - ny) ** 2 + (e.z - nz) ** 2;
          if (distSq <= (e.isBoss ? 1.9 : 0.95) ** 2) {
            hit = true;
            break;
          }
        }
      }
      rk.x = nx;
      rk.y = ny;
      rk.z = nz;
      rk.mesh.position.set(nx, ny, nz);
      if (hit) {
        this.scene.remove(rk.mesh);
        this.detonatePlayerRocket(rk);
        this.playerRockets.splice(i, 1);
      }
    }
  }

  private startLoop(): void {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const limit = this.settings.fpsLimit;
      if (!this.isSoftwareGl && limit > 0) {
        const minMs = 1000 / limit;
        if (this.nextFrameDue > 0 && now + 2.5 < this.nextFrameDue) {
          this.frameId = requestAnimationFrame(tick);
          return;
        }
        this.nextFrameDue =
          this.nextFrameDue === 0
            ? now + minMs
            : Math.max(now, this.nextFrameDue + minMs);
      } else {
        this.nextFrameDue = 0;
      }

      // Rolling 0.5-second average of actual rendered frames
      this.fpsFrameCount += 1;
      const fpsElapsed = now - this.fpsWindowStart;
      if (fpsElapsed >= 500) {
        this.currentFps = Math.round((this.fpsFrameCount * 1000) / fpsElapsed);
        this.frameTimeMs = Math.round((fpsElapsed / this.fpsFrameCount) * 10) / 10;
        this.fpsFrameCount = 0;
        this.fpsWindowStart = now;
      }

      const rawDt = this.clock.getDelta();
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      try {
        if (this.hitstopTimer > 0) {
          this.hitstopTimer -= dt;
        } else {
          if (!this.inMatch) {
            this.flyoverAngle += dt * 0.14;
            const rad = 23;
            this.camera.position.set(
              Math.cos(this.flyoverAngle) * rad,
              11.5 + Math.sin(this.flyoverAngle * 1.5) * 1.5,
              Math.sin(this.flyoverAngle) * rad
            );
            this.camera.up.set(0, 1, 0);
            this.camera.lookAt(0, 2.2, 0);
            if (Math.abs(this.camera.fov - 62) > 0.1) {
              this.camera.fov = 62;
              this.camera.updateProjectionMatrix();
            }
          } else if (this.isAlive || this.isDowned) {
            this.stepLocalPlayer(dt);
            if (this.survivalActive) {
              this.stepSurvival(dt);
            } else if (this.inMatch) {
              this.emitMinimap(false);
            }
          } else {
            this.flyoverAngle += dt * 0.35;
            const focus = this.survivalActive ? this.pos : this.spectatorTargetPos;
            this.camera.position.set(
              focus.x + Math.cos(this.flyoverAngle) * 7,
              focus.y + 4.5,
              focus.z + Math.sin(this.flyoverAngle) * 7
            );
            this.camera.up.set(0, 1, 0);
            this.camera.lookAt(focus);
          }
          this.stepVisuals(dt);
        }
      } catch (err) {
        console.warn('[engine] frame simulation error:', (err as Error)?.message ?? err);
      }

      const highShaderMode = (this.settings.shaderLevel ?? 'high') === 'high';
      if (!this.isSoftwareGl && this.settings.graphicsQuality !== 'performance' && highShaderMode) {
        const cx = this.inMatch ? Math.round(this.pos.x * 0.5) * 2 : 0;
        const cz = this.inMatch ? Math.round(this.pos.z * 0.5) * 2 : 0;
        const movedShadow =
          Math.abs(cx - this.lastShadowCenterX) >= 1.5 ||
          Math.abs(cz - this.lastShadowCenterZ) >= 1.5;
        if (movedShadow) {
          this.lastShadowCenterX = cx;
          this.lastShadowCenterZ = cz;
          this.sunLight.target.position.set(cx, 0, cz);
          if (this.builtMap) {
            this.sunLight.position.set(
              cx + this.builtMap.sunDir.x * 48,
              this.builtMap.sunDir.y * 48,
              cz + this.builtMap.sunDir.z * 48
            );
          } else {
            this.sunLight.position.set(cx + 34, 42, cz + 24);
          }
          this.sunLight.target.updateMatrixWorld();
          this.renderer.shadowMap.needsUpdate = true;
        } else if (this.inMatch && (!this.survivalActive || !this.survivalPaused)) {
          this.shadowFrameToggle = !this.shadowFrameToggle;
          if (this.shadowFrameToggle) {
            this.renderer.shadowMap.needsUpdate = true;
          }
        }
      }

      if (
        !this.isSoftwareGl &&
        this.settings.graphicsQuality === 'ultra' &&
        highShaderMode &&
        this.composer
      ) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onOrientationOrFullscreen);
    window.visualViewport?.removeEventListener('resize', this.onResize);
    document.removeEventListener('fullscreenchange', this.onOrientationOrFullscreen);
    document.removeEventListener('webkitfullscreenchange', this.onOrientationOrFullscreen);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);

    this.exitPointerLock();
    this.clearRemoteActors();
    this.clearCoopEntities();
    this.clearWorldOverlaysAndSupplies();
    this.clearSurvivalEntities();
    for (const bucket of this.mobRigPool.values()) {
      for (const rig of bucket) rig.dispose();
    }
    this.mobRigPool.clear();
    for (const bucket of this.bossRigPool.values()) {
      for (const rig of bucket) rig.dispose();
    }
    this.bossRigPool.clear();
    this.tracerPool.length = 0;
    this.sparkPool.length = 0;
    this.coopHazardRingPool.length = 0;
    this.coopHazardLanePool.length = 0;
    this.supplyPool.health.length = 0;
    this.supplyPool.shield.length = 0;
    this.supplyPool.ammo.length = 0;
    this.supplyPool.weapon.length = 0;
    this.viewModel.dispose();
    if (this.builtMap) this.builtMap.dispose();
    this.composer?.dispose();
    this.tracerGeo.dispose();
    this.tracerMat.dispose();
    this.bossTracerMat.dispose();
    this.rocketGeo.dispose();
    this.rocketMat.dispose();
    this.sparkGeo.dispose();
    this.sparkMatWood.dispose();
    this.sparkMatBlood.dispose();
    this.shellGeo.dispose();
    this.shellMatBrass.dispose();
    this.shellMatShotgun.dispose();
    this.smokeGeo.dispose();
    this.smokeMat.dispose();
    this.bulletHoleGeo.dispose();
    this.bulletHoleMat.dispose();
    this.sniperTracerMat.dispose();
    this.shellPool.length = 0;
    this.smokePool.length = 0;
    this.bulletHolePool.length = 0;
    this.supplyCrateGeo.dispose();
    this.supplyBandGeo.dispose();
    this.supplyBeaconGeo.dispose();
    this.supplyBodyMat.dispose();
    this.supplyTrimMats.health.dispose();
    this.supplyTrimMats.shield.dispose();
    this.supplyTrimMats.ammo.dispose();
    this.supplyTrimMats.weapon.dispose();
    this.supplyBeaconMats.health.dispose();
    this.supplyBeaconMats.shield.dispose();
    this.supplyBeaconMats.ammo.dispose();
    this.supplyBeaconMats.weapon.dispose();
    this.hardpointRingGeo.dispose();
    this.hardpointRingMat.dispose();
    this.hardpointBeaconGeo.dispose();
    this.hardpointBeaconMat.dispose();
    this.safeZoneGeo.dispose();
    this.safeZoneMat.dispose();
    this.telegraphBeamGeo.dispose();
    this.telegraphBeamMat.dispose();
    this.empRingGeo.dispose();
    this.empRingMat.dispose();
    this.coopHazardCircleGeo.dispose();
    this.coopHazardLaneGeo.dispose();
    this.coopHazardWarnMat.dispose();
    this.coopHazardLiveMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
