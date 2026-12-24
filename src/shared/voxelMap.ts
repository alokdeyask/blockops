import { LARGE_MAPS, MapId, PLAYER_HEIGHT, PLAYER_RADIUS, Vec3 } from './types';
import {
  LARGE_ARENA_HALF,
  LARGE_MIN_X,
  LARGE_MIN_Y,
  LARGE_MIN_Z,
  LARGE_SIZE_X,
  LARGE_SIZE_Y,
  LARGE_SIZE_Z,
  generateLargeMapData,
} from './largeMaps';

export type BlockType =
  | 0 // air
  | 1 // grass
  | 2 // dirt
  | 3 // stone
  | 4 // cobble
  | 5 // stone brick
  | 6 // oak plank
  | 7 // oak log
  | 8 // leaves
  | 9 // tactical crate
  | 10 // sandstone
  | 11 // sandstone brick
  | 12 // iron block
  | 13 // glowstone lamp (emissive)
  | 14 // snow block
  | 15 // packed ice
  | 16 // basalt / dark obsidian
  | 17 // magma / lava (emissive)
  | 18 // neon cyan panel (emissive)
  | 19 // neon magenta panel (emissive)
  | 20 // container red
  | 21 // container blue
  | 22 // bunker concrete
  | 23 // rusted steel
  | 24 // asphalt
  | 25 // asphalt w/ road stripe
  | 26 // red brick
  | 27 // terracotta roof tile
  | 28 // quartz / white concrete
  | 29 // dark wood plank
  | 30 // container green
  | 31 // container yellow
  | 32 // iron bars / fence
  | 33 // translucent glass pane
  | 34 // translucent water block
  | 35 // warm glowing house window (emissive)
  | 36 // blue plaster siding
  | 37 // cream plaster stucco
  | 38 // red vehicle metal
  | 39 // yellow bus / hazard metal
  | 40 // spruce log
  | 41 // spruce plank
  | 42 // wheat crop block
  | 43 // hay bale
  | 44 // mossy cobblestone
  | 45 // overgrown vine leaves
  | 46 // andesite quarry stone
  | 47; // corrugated warehouse metal

export function isEmissiveBlock(type: BlockType): boolean {
  return type === 13 || type === 17 || type === 18 || type === 19 || type === 35;
}

export function isTranslucentBlock(type: BlockType): boolean {
  return type === 33 || type === 34;
}

export const GRID_MIN_X = -32;
export const GRID_MIN_Y = -2;
export const GRID_MIN_Z = -32;
export const GRID_SIZE_X = 64;
export const GRID_SIZE_Y = 20;
export const GRID_SIZE_Z = 64;

export const ARENA_HALF = 25;

export interface VoxelBlock {
  x: number;
  y: number;
  z: number;
  type: Exclude<BlockType, 0>;
}

export interface GridBounds {
  minX: number;
  minY: number;
  minZ: number;
  sizeX: number;
  sizeY: number;
  sizeZ: number;
  arenaHalf: number;
}

const DEFAULT_BOUNDS: GridBounds = {
  minX: GRID_MIN_X,
  minY: GRID_MIN_Y,
  minZ: GRID_MIN_Z,
  sizeX: GRID_SIZE_X,
  sizeY: GRID_SIZE_Y,
  sizeZ: GRID_SIZE_Z,
  arenaHalf: ARENA_HALF,
};

const LARGE_BOUNDS: GridBounds = {
  minX: LARGE_MIN_X,
  minY: LARGE_MIN_Y,
  minZ: LARGE_MIN_Z,
  sizeX: LARGE_SIZE_X,
  sizeY: LARGE_SIZE_Y,
  sizeZ: LARGE_SIZE_Z,
  arenaHalf: LARGE_ARENA_HALF,
};

const gridBoundsMap = new WeakMap<Uint8Array, GridBounds>();

export function getGridBounds(grid: Uint8Array): GridBounds {
  return gridBoundsMap.get(grid) ?? DEFAULT_BOUNDS;
}

export interface VoxelMapData {
  mapId: MapId;
  grid: Uint8Array;
  blocks: VoxelBlock[];
  minX: number;
  minY: number;
  minZ: number;
  sizeX: number;
  sizeY: number;
  sizeZ: number;
  arenaHalf: number;
  isLarge: boolean;
  spawns: {
    alpha: Vec3[];
    bravo: Vec3[];
    ffa: Vec3[];
  };
  hardpoints: Array<{ x: number; z: number; radius: number }>;
  dropAnchors?: Vec3[];
}

function idx(x: number, y: number, z: number, bounds: GridBounds = DEFAULT_BOUNDS): number {
  const gx = x - bounds.minX;
  const gy = y - bounds.minY;
  const gz = z - bounds.minZ;
  if (
    gx < 0 ||
    gx >= bounds.sizeX ||
    gy < 0 ||
    gy >= bounds.sizeY ||
    gz < 0 ||
    gz >= bounds.sizeZ
  ) {
    return -1;
  }
  return (gy * bounds.sizeZ + gz) * bounds.sizeX + gx;
}

export function getBlock(grid: Uint8Array, x: number, y: number, z: number): BlockType {
  const b = gridBoundsMap.get(grid) ?? DEFAULT_BOUNDS;
  const i = idx(Math.floor(x), Math.floor(y), Math.floor(z), b);
  if (i < 0) return 0;
  return grid[i] as BlockType;
}

function setBlock(grid: Uint8Array, x: number, y: number, z: number, type: BlockType): void {
  const i = idx(x, y, z);
  if (i >= 0) {
    grid[i] = type;
  }
}

function fillBox(
  grid: Uint8Array,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  type: BlockType
): void {
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  const minZ = Math.min(z1, z2);
  const maxZ = Math.max(z1, z2);
  for (let y = minY; y <= maxY; y++) {
    for (let z = minZ; z <= maxZ; z++) {
      for (let x = minX; x <= maxX; x++) {
        setBlock(grid, x, y, z, type);
      }
    }
  }
}

function buildTree(
  grid: Uint8Array,
  tx: number,
  ty: number,
  tz: number,
  height: number,
  snowy = false
): void {
  for (let i = 0; i < height; i++) {
    setBlock(grid, tx, ty + i, tz, 7);
  }
  const top = ty + height;
  for (let dy = -1; dy <= 1; dy++) {
    const r = dy === 1 ? 1 : 2;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
        if (dx === 0 && dz === 0 && dy < 1) continue;
        setBlock(grid, tx + dx, top + dy, tz + dz, snowy && dy === 1 ? 14 : 8);
      }
    }
  }
  setBlock(grid, tx, top + 2, tz, snowy ? 14 : 8);
}

function hash2d(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function isStandableSpot(grid: Uint8Array, x: number, y: number, z: number): boolean {
  const b = getGridBounds(grid);
  if (Math.abs(x) > b.arenaHalf - 0.8 || Math.abs(z) > b.arenaHalf - 0.8) return false;
  if (y < -0.5 || y > 16) return false;
  // Ground must exist beneath feet (and not lava or deep water)
  const floorBlk = getBlock(grid, Math.floor(x), Math.floor(y - 0.15), Math.floor(z));
  if (floorBlk === 0 || floorBlk === 17 || floorBlk === 34) return false;
  // Clear space for full player capsule
  return !collidesWithMap(grid, x, y, z, PLAYER_RADIUS + 0.04, PLAYER_HEIGHT + 0.05);
}

/**
 * Validates any candidate spawn point against the voxel grid and snaps to the
 * nearest walkable air block directly above solid, non-hazardous ground.
 */
export function findSafeSpawnPoint(
  grid: Uint8Array,
  preferred: Vec3,
  searchRadius = 10
): Vec3 {
  const b = getGridBounds(grid);
  const findGroundY = (cx: number, cz: number, targetY: number): number | null => {
    const startY = Math.min(b.sizeY - 4, Math.max(1, Math.floor(targetY) + 5));
    for (let y = startY; y >= -1; y--) {
      const below = getBlock(grid, cx, y - 1, cz);
      if (below !== 0 && below !== 17 && below !== 34) {
        const py = y + 0.02;
        if (isStandableSpot(grid, cx + 0.5, py, cz + 0.5)) {
          return py;
        }
      }
    }
    return null;
  };

  const bx = Math.max(-b.arenaHalf + 2, Math.min(b.arenaHalf - 2, Math.floor(preferred.x)));
  const bz = Math.max(-b.arenaHalf + 2, Math.min(b.arenaHalf - 2, Math.floor(preferred.z)));
  const directY = findGroundY(bx, bz, preferred.y);
  if (directY !== null) {
    return { x: bx + 0.5, y: directY, z: bz + 0.5 };
  }

  for (let r = 1; r <= searchRadius; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
        const cx = bx + dx;
        const cz = bz + dz;
        if (Math.abs(cx) > b.arenaHalf - 2 || Math.abs(cz) > b.arenaHalf - 2) continue;
        const gy = findGroundY(cx, cz, preferred.y);
        if (gy !== null) {
          return { x: cx + 0.5, y: gy, z: cz + 0.5 };
        }
      }
    }
  }

  // Absolute fallback near center plaza
  for (let r = 0; r <= 18; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        const gy = findGroundY(dx, dz, 0);
        if (gy !== null) {
          return { x: dx + 0.5, y: gy, z: dz + 0.5 };
        }
      }
    }
  }
  return { x: 0.5, y: 2.02, z: 0.5 };
}

/**
 * Picks a random open walkable coordinate suitable for supply drops (with sky clearance).
 */
export function findRandomOpenDropPoint(
  grid: Uint8Array,
  minDistFromCenter = 2,
  maxDist = 19
): Vec3 {
  for (let attempt = 0; attempt < 60; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = minDistFromCenter + Math.random() * (maxDist - minDistFromCenter);
    const x = Math.floor(Math.cos(angle) * dist);
    const z = Math.floor(Math.sin(angle) * dist);
    const pt = findSafeSpawnPoint(grid, { x, y: 0.05, z }, 2);
    // Avoid spawning crates inside tiny rooms with no beacon clearance
    const overhead1 = getBlock(grid, pt.x, pt.y + 2, pt.z);
    const overhead2 = getBlock(grid, pt.x, pt.y + 3, pt.z);
    if (overhead1 === 0 && overhead2 === 0 && isStandableSpot(grid, pt.x, pt.y, pt.z)) {
      return pt;
    }
  }
  return findSafeSpawnPoint(grid, { x: 0, y: 0.05, z: -9 }, 8);
}

const mapCache = new Map<MapId, VoxelMapData>();

export function generateVoxelMap(mapId: MapId): VoxelMapData {
  const cached = mapCache.get(mapId);
  if (cached) return cached;

  // Handle the 5 large-scale 96x24x96 CoD-inspired Minecraft maps cleanly
  if (LARGE_MAPS.has(mapId)) {
    const lGrid = new Uint8Array(LARGE_SIZE_X * LARGE_SIZE_Y * LARGE_SIZE_Z);
    gridBoundsMap.set(lGrid, LARGE_BOUNDS);
    const built = generateLargeMapData(mapId, lGrid)!;
    const blocks: VoxelBlock[] = [];
    for (let y = LARGE_MIN_Y; y < LARGE_MIN_Y + LARGE_SIZE_Y; y++) {
      for (let z = LARGE_MIN_Z; z < LARGE_MIN_Z + LARGE_SIZE_Z; z++) {
        for (let x = LARGE_MIN_X; x < LARGE_MIN_X + LARGE_SIZE_X; x++) {
          const b = getBlock(lGrid, x, y, z);
          if (b !== 0) {
            blocks.push({ x, y, z, type: b });
          }
        }
      }
    }
    const spawns = {
      alpha: built.rawAlpha.map((p) => findSafeSpawnPoint(lGrid, p, 12)),
      bravo: built.rawBravo.map((p) => findSafeSpawnPoint(lGrid, p, 12)),
      ffa: built.rawFfa.map((p) => findSafeSpawnPoint(lGrid, p, 12)),
    };
    const data: VoxelMapData = {
      mapId,
      grid: lGrid,
      blocks,
      ...LARGE_BOUNDS,
      isLarge: true,
      spawns,
      hardpoints: built.hardpoints,
      dropAnchors: built.dropAnchors.map((p) => findSafeSpawnPoint(lGrid, p, 6)),
    };
    mapCache.set(mapId, data);
    return data;
  }

  const grid = new Uint8Array(GRID_SIZE_X * GRID_SIZE_Y * GRID_SIZE_Z);
  gridBoundsMap.set(grid, DEFAULT_BOUNDS);

  // Determine base ground material per map
  const baseSub: BlockType =
    mapId === 'canyon' || mapId === 'desert' || mapId === 'rustoutpost' || mapId === 'crashalley'
      ? 4
      : mapId === 'magma' || mapId === 'rooftops'
        ? 16
        : mapId === 'hijacked'
          ? 34
          : mapId === 'cargo' || mapId === 'snowbunker' || mapId === 'containers' || mapId === 'highrise' || mapId === 'terminal'
            ? 22
            : 3;
  const baseTop: BlockType =
    mapId === 'canyon' || mapId === 'desert' || mapId === 'rustoutpost' || mapId === 'crashalley'
      ? 10
      : mapId === 'frost' || mapId === 'snowbunker'
        ? 14
        : mapId === 'magma'
          ? 16
          : mapId === 'rooftops' || mapId === 'cargo' || mapId === 'highrise'
            ? 22
            : mapId === 'containers' || mapId === 'town'
              ? 24
              : mapId === 'terminal'
                ? 28
                : mapId === 'hijacked'
                  ? 34
                  : mapId === 'range'
                    ? 2
                    : 1;

  fillBox(grid, -32, -2, -32, 31, -2, 31, baseSub);
  fillBox(grid, -32, -1, -32, 31, -1, 31, baseTop);

  // Perimeter cliffs / parapets
  const buildPerimeter = (wallLow: BlockType, wallHigh: BlockType, cap?: BlockType, withTrees = false, snowy = false) => {
    for (let x = -32; x <= 31; x++) {
      for (let z = -32; z <= 31; z++) {
        const dist = Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5));
        if (dist > 26.2) {
          const h = Math.floor(2 + hash2d(x, z) * 4.5 + (dist - 26) * 0.85);
          for (let y = 0; y <= Math.min(h, 9); y++) {
            const blk: BlockType = y < h - 1 ? wallLow : y === h - 1 ? wallHigh : cap ?? wallHigh;
            setBlock(grid, x, y, z, blk);
          }
          if (withTrees && dist > 28 && dist < 30.5 && hash2d(x * 3, z * 5) > 0.88) {
            buildTree(grid, x, Math.min(h, 6) + 1, z, 4, snowy);
          }
        }
      }
    }
  };

  let hardpoints: Array<{ x: number; z: number; radius: number }> = [
    { x: 0.5, z: 0.5, radius: 4.5 },
    { x: -15.5, z: -15.5, radius: 4.2 },
    { x: 15.5, z: 15.5, radius: 4.2 },
  ];

  if (mapId === 'outpost') {
    fillBox(grid, -3, -1, -22, 3, -1, 22, 4);
    fillBox(grid, -22, -1, -3, 22, -1, 3, 4);
    fillBox(grid, -5, -1, -5, 5, -1, 5, 5);
    buildPerimeter(3, 2, 1, true, false);

    fillBox(grid, -4, 0, -4, 4, 0, 4, 5);
    fillBox(grid, -2, 1, -2, 2, 1, 2, 12);
    setBlock(grid, 0, 2, 0, 13);
    for (const sx of [-4, 4]) {
      for (const sz of [-4, 4]) {
        fillBox(grid, sx, 1, sz, sx, 2, sz, 5);
      }
    }
    // NW & SE keeps
    for (const [ox, oz] of [[-19, -19], [11, 11]]) {
      fillBox(grid, ox, 0, oz, ox + 8, 3, oz + 8, 5);
      fillBox(grid, ox + 1, 0, oz + 1, ox + 7, 2, oz + 7, 0);
      fillBox(grid, ox, 3, oz, ox + 8, 3, oz + 8, 6);
      fillBox(grid, ox + 4, 0, oz, ox + 5, 1, oz, 0);
      fillBox(grid, ox + 4, 0, oz + 8, ox + 5, 1, oz + 8, 0);
      fillBox(grid, ox, 0, oz + 4, ox, 1, oz + 5, 0);
      fillBox(grid, ox + 8, 0, oz + 4, ox + 8, 1, oz + 5, 0);
      setBlock(grid, ox + 4, 2, oz + 4, 13);
    }
    // Stairs to keeps
    fillBox(grid, -10, 0, -18, -10, 0, -17, 6);
    fillBox(grid, -10, 1, -16, -10, 1, -15, 6);
    fillBox(grid, -10, 2, -14, -10, 2, -13, 6);
    fillBox(grid, -10, 3, -12, -10, 3, -11, 6);
    fillBox(grid, 10, 0, 17, 10, 0, 18, 6);
    fillBox(grid, 10, 1, 15, 10, 1, 16, 6);
    fillBox(grid, 10, 2, 13, 10, 2, 14, 6);
    fillBox(grid, 10, 3, 11, 10, 3, 12, 6);
    // Watchtower & Barn
    fillBox(grid, 12, 0, -18, 17, 4, -13, 7);
    fillBox(grid, 13, 0, -17, 16, 3, -14, 0);
    fillBox(grid, 12, 4, -18, 17, 4, -13, 6);
    fillBox(grid, 14, 0, -13, 15, 1, -13, 0);
    fillBox(grid, 12, 0, -16, 12, 1, -15, 0);
    setBlock(grid, 12, 5, -18, 13);
    setBlock(grid, 17, 5, -13, 13);

    fillBox(grid, -18, 0, 12, -12, 3, 18, 6);
    fillBox(grid, -17, 0, 13, -13, 2, 17, 0);
    fillBox(grid, -18, 3, 12, -12, 3, 18, 7);
    fillBox(grid, -16, 0, 12, -14, 1, 12, 0);
    fillBox(grid, -12, 0, 14, -12, 1, 16, 0);
    setBlock(grid, -15, 2, 15, 13);

    for (const [cx, cz] of [[-8, -7], [7, 7], [7, -8], [-7, 8], [0, -13], [0, 13], [-13, 0], [13, 0]]) {
      setBlock(grid, cx, 0, cz, 9);
      setBlock(grid, cx, 1, cz, 9);
    }
    buildTree(grid, -21, 0, 4, 4);
    buildTree(grid, 21, 0, -4, 4);
    buildTree(grid, 4, 0, -21, 4);
    buildTree(grid, -4, 0, 21, 4);
  } else if (mapId === 'canyon') {
    fillBox(grid, -4, -1, -22, 4, -1, 22, 11);
    fillBox(grid, -22, -1, -4, 22, -1, 4, 11);
    buildPerimeter(11, 10);

    fillBox(grid, -5, 0, -5, 5, 0, 5, 11);
    fillBox(grid, -3, 1, -3, 3, 1, 3, 10);
    fillBox(grid, -1, 2, -1, 1, 2, 1, 12);
    setBlock(grid, 0, 3, 0, 13);
    for (const [tx, tz] of [[-15, -15], [11, -15], [-15, 11], [11, 11]]) {
      fillBox(grid, tx, 0, tz, tx + 4, 4, tz + 4, 11);
      fillBox(grid, tx + 1, 0, tz + 1, tx + 3, 3, tz + 3, 0);
      fillBox(grid, tx, 4, tz, tx + 4, 4, tz + 4, 10);
      fillBox(grid, tx + 2, 0, tz, tx + 2, 1, tz, 0);
      fillBox(grid, tx + 2, 0, tz + 4, tx + 2, 1, tz + 4, 0);
      fillBox(grid, tx, 0, tz + 2, tx, 1, tz + 2, 0);
      fillBox(grid, tx + 4, 0, tz + 2, tx + 4, 1, tz + 2, 0);
      setBlock(grid, tx + 2, 3, tz + 2, 13);
    }
    fillBox(grid, -10, 4, -14, 10, 4, -12, 10);
    fillBox(grid, -10, 4, 12, 10, 4, 14, 10);
    for (let step = 0; step <= 4; step++) {
      fillBox(grid, -1, step, -7 - step, 1, step, -7 - step, 11);
      fillBox(grid, -1, step, 7 + step, 1, step, 7 + step, 11);
    }
    for (const [bx, bz] of [[-9, 0], [9, 0], [-18, -3], [18, 3], [-6, -19], [6, 19]]) {
      fillBox(grid, bx, 0, bz, bx, 1, bz, 12);
    }
  } else if (mapId === 'frost') {
    fillBox(grid, -3, -1, -22, 3, -1, 22, 15);
    fillBox(grid, -22, -1, -3, 22, -1, 3, 15);
    fillBox(grid, -6, -1, -6, 6, -1, 6, 5);
    buildPerimeter(3, 14, 14, true, true);

    fillBox(grid, -4, 0, -4, 4, 0, 4, 15);
    fillBox(grid, -2, 1, -2, 2, 1, 2, 5);
    setBlock(grid, 0, 2, 0, 13);
    for (const sx of [-4, 4]) {
      for (const sz of [-4, 4]) {
        fillBox(grid, sx, 1, sz, sx, 3, sz, 15);
        setBlock(grid, sx, 4, sz, 13);
      }
    }
    for (const sideZ of [-16, 12]) {
      fillBox(grid, -6, 0, sideZ, 6, 3, sideZ + 4, 5);
      fillBox(grid, -5, 0, sideZ + 1, 5, 2, sideZ + 3, 0);
      fillBox(grid, -6, 3, sideZ, 6, 3, sideZ + 4, 14);
      fillBox(grid, -1, 0, sideZ, 1, 1, sideZ, 0);
      fillBox(grid, -1, 0, sideZ + 4, 1, 1, sideZ + 4, 0);
      setBlock(grid, 0, 2, sideZ + 2, 13);
    }
    for (const sideX of [-18, 14]) {
      fillBox(grid, sideX, 0, -5, sideX + 4, 2, 5, 12);
      fillBox(grid, sideX + 1, 0, -4, sideX + 3, 1, 4, 0);
      fillBox(grid, sideX, 2, -5, sideX + 4, 2, 5, 14);
      fillBox(grid, sideX, 0, -1, sideX, 1, 1, 0);
      fillBox(grid, sideX + 4, 0, -1, sideX + 4, 1, 1, 0);
    }
    for (const [fx, fz] of [[-9, -9], [9, 9], [-9, 9], [9, -9], [-11, 0], [11, 0]]) {
      setBlock(grid, fx, 0, fz, 9);
      setBlock(grid, fx, 1, fz, 9);
    }
    buildTree(grid, -20, 0, -12, 4, true);
    buildTree(grid, 20, 0, 12, 4, true);
  } else if (mapId === 'magma') {
    // === MAGMA FOUNDRY ===
    // Volcanic perimeter walls + lava moat strips with wide iron bridges
    buildPerimeter(16, 16, 23);
    // Lava trenches (recessed floor tiles with safe iron catwalk bridges across)
    fillBox(grid, -12, -1, -24, -10, -1, 24, 17);
    fillBox(grid, 10, -1, -24, 12, -1, 24, 17);
    // Wide solid bridges over lava
    for (const bz of [-16, -2, 14]) {
      fillBox(grid, -13, -1, bz, -9, -1, bz + 3, 23);
      fillBox(grid, 9, -1, bz, 13, -1, bz + 3, 23);
    }
    // Central Foundry Furnace Platform
    fillBox(grid, -6, 0, -6, 6, 0, 6, 23);
    fillBox(grid, -2, 1, -2, 2, 1, 2, 16);
    setBlock(grid, 0, 2, 0, 17);
    setBlock(grid, 0, 3, 0, 13);
    for (const sx of [-6, 6]) {
      for (const sz of [-6, 6]) {
        fillBox(grid, sx, 1, sz, sx, 4, sz, 16);
        setBlock(grid, sx, 5, sz, 13);
      }
    }
    // Smelter bunkers East & West
    for (const sx of [-20, 15]) {
      fillBox(grid, sx, 0, -6, sx + 5, 3, 6, 23);
      fillBox(grid, sx + 1, 0, -5, sx + 4, 2, 5, 0);
      fillBox(grid, sx, 0, -1, sx, 1, 1, 0);
      fillBox(grid, sx + 5, 0, -1, sx + 5, 1, 1, 0);
      setBlock(grid, sx + 2, 2, 0, 13);
    }
    // Elevated iron catwalk running North & South
    fillBox(grid, -8, 3, -18, 8, 3, -15, 23);
    fillBox(grid, -8, 3, 15, 8, 3, 18, 23);
    for (let step = 0; step < 3; step++) {
      fillBox(grid, -1, step, -12 - step, 1, step, -12 - step, 12);
      fillBox(grid, -1, step, 12 + step, 1, step, 12 + step, 12);
    }
    // Tactical basalt & crate cover
    for (const [cx, cz] of [[-7, -9], [7, 9], [-7, 9], [7, -9], [-18, -14], [18, 14], [0, -10], [0, 10]]) {
      setBlock(grid, cx, 0, cz, 16);
      setBlock(grid, cx, 1, cz, 9);
    }
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: -17.5, z: 0.5, radius: 4.0 },
      { x: 17.5, z: 0.5, radius: 4.0 },
    ];
  } else if (mapId === 'snowbunker') {
    // === SNOW BUNKER ===
    fillBox(grid, -4, -1, -22, 4, -1, 22, 22);
    fillBox(grid, -22, -1, -4, 22, -1, 4, 22);
    fillBox(grid, -6, -1, -6, 6, -1, 6, 12);
    buildPerimeter(22, 14, 14, true, true);

    // Central reinforced concrete bunker
    fillBox(grid, -7, 0, -5, 7, 3, 5, 22);
    fillBox(grid, -6, 0, -4, 6, 2, 4, 0);
    fillBox(grid, -7, 3, -5, 7, 3, 5, 14);
    fillBox(grid, -2, 0, -5, 2, 1, -5, 0);
    fillBox(grid, -2, 0, 5, 2, 1, 5, 0);
    fillBox(grid, -7, 0, -1, -7, 1, 1, 0);
    fillBox(grid, 7, 0, -1, 7, 1, 1, 0);
    setBlock(grid, 0, 2, 0, 18);

    // North & South bunker ramps to roof
    for (let step = 0; step < 3; step++) {
      fillBox(grid, 8 + step, step, -1, 8 + step, step, 1, 12);
      fillBox(grid, -8 - step, step, -1, -8 - step, step, 1, 12);
    }
    // Pillbox corner nests
    for (const [bx, bz] of [[-19, -18], [13, -18], [-19, 12], [13, 12]]) {
      fillBox(grid, bx, 0, bz, bx + 5, 2, bz + 5, 22);
      fillBox(grid, bx + 1, 0, bz + 1, bx + 4, 1, bz + 4, 0);
      fillBox(grid, bx, 2, bz, bx + 5, 2, bz + 5, 14);
      fillBox(grid, bx + 2, 0, bz, bx + 3, 1, bz, 0);
      fillBox(grid, bx + 2, 0, bz + 5, bx + 3, 1, bz + 5, 0);
      fillBox(grid, bx, 0, bz + 2, bx, 1, bz + 3, 0);
      fillBox(grid, bx + 5, 0, bz + 2, bx + 5, 1, bz + 3, 0);
      setBlock(grid, bx + 2, 1, bz + 2, 13);
    }
    // Sandbag/ice trenches & crates
    for (const [cx, cz] of [[-11, -9], [11, 9], [-11, 9], [11, -9], [0, -14], [0, 14]]) {
      fillBox(grid, cx - 1, 0, cz, cx + 1, 0, cz, 15);
      setBlock(grid, cx, 1, cz, 9);
    }
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.8 },
      { x: 0.5, z: -16.5, radius: 4.0 },
      { x: 0.5, z: 16.5, radius: 4.0 },
    ];
  } else if (mapId === 'rooftops') {
    // === NEON ROOFTOPS ===
    fillBox(grid, -22, -1, -22, 22, -1, 22, 16);
    fillBox(grid, -3, -1, -24, 3, -1, 24, 18);
    fillBox(grid, -24, -1, -3, 24, -1, 3, 19);
    buildPerimeter(16, 22, 18);

    // Center Neon Helipad
    fillBox(grid, -6, 0, -6, 6, 0, 6, 22);
    fillBox(grid, -5, 0, -5, 5, 0, 5, 16);
    setBlock(grid, -5, 0, -5, 18);
    setBlock(grid, 5, 0, 5, 18);
    setBlock(grid, -5, 0, 5, 19);
    setBlock(grid, 5, 0, -5, 19);
    setBlock(grid, 0, 1, 0, 18);

    // 4 Cyberpunk Skyscraper Penthouse Blocks
    const towers: Array<[number, number, BlockType]> = [
      [-18, -18, 18],
      [11, -18, 19],
      [-18, 11, 19],
      [11, 11, 18],
    ];
    for (const [tx, tz, neon] of towers) {
      fillBox(grid, tx, 0, tz, tx + 6, 3, tz + 6, 16);
      fillBox(grid, tx + 1, 0, tz + 1, tx + 5, 2, tz + 5, 0);
      fillBox(grid, tx, 3, tz, tx + 6, 3, tz + 6, 22);
      // Glowing neon roofline trim
      fillBox(grid, tx, 4, tz, tx + 6, 4, tz, neon);
      fillBox(grid, tx, 4, tz + 6, tx + 6, 4, tz + 6, neon);
      // Wide entry openings
      fillBox(grid, tx + 2, 0, tz, tx + 4, 1, tz, 0);
      fillBox(grid, tx + 2, 0, tz + 6, tx + 4, 1, tz + 6, 0);
      fillBox(grid, tx, 0, tz + 2, tx, 1, tz + 4, 0);
      fillBox(grid, tx + 6, 0, tz + 2, tx + 6, 1, tz + 4, 0);
      setBlock(grid, tx + 3, 2, tz + 3, neon);
    }
    // Neon skybridges connecting north/south roofs
    fillBox(grid, -11, 3, -16, 10, 3, -14, 12);
    fillBox(grid, -11, 3, 14, 10, 3, 16, 12);
    // Low AC vent cover units
    for (const [vx, vz] of [[-9, 0], [9, 0], [0, -10], [0, 10], [-8, -8], [8, 8]]) {
      fillBox(grid, vx, 0, vz, vx + 1, 1, vz, 12);
    }
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: -14.5, z: -14.5, radius: 3.8 },
      { x: 14.5, z: 14.5, radius: 3.8 },
    ];
  } else if (mapId === 'desert') {
    // === DESERT RUINS ===
    fillBox(grid, -5, -1, -22, 5, -1, 22, 11);
    fillBox(grid, -22, -1, -5, 22, -1, 5, 11);
    buildPerimeter(11, 10);

    // Grand central colonnade temple ring
    fillBox(grid, -6, 0, -6, 6, 0, 6, 11);
    fillBox(grid, -4, 0, -4, 4, 0, 4, 10);
    setBlock(grid, 0, 1, 0, 13);
    for (const px of [-6, 0, 6]) {
      for (const pz of [-6, 0, 6]) {
        if (px === 0 && pz === 0) continue;
        fillBox(grid, px, 1, pz, px, 4, pz, 11);
      }
    }
    // Ancient stone arch roof rims
    fillBox(grid, -6, 5, -6, 6, 5, -6, 10);
    fillBox(grid, -6, 5, 6, 6, 5, 6, 10);
    fillBox(grid, -6, 5, -6, -6, 5, 6, 10);
    fillBox(grid, 6, 5, -6, 6, 5, 6, 10);

    // Crumbling ruined L-walls in quadrants
    for (const [rx, rz] of [[-17, -17], [13, -17], [-17, 13], [13, 13]]) {
      fillBox(grid, rx, 0, rz, rx + 4, 2, rz, 11);
      fillBox(grid, rx, 0, rz, rx, 2, rz + 4, 11);
      setBlock(grid, rx + 2, 0, rz + 2, 9);
      setBlock(grid, rx + 2, 1, rz + 2, 9);
      setBlock(grid, rx + 4, 3, rz, 13);
    }
    // Long flanking sandstone walls with gaps
    fillBox(grid, -14, 0, -2, -14, 2, -6, 11);
    fillBox(grid, -14, 0, 2, -14, 2, 6, 11);
    fillBox(grid, 14, 0, -2, 14, 2, -6, 11);
    fillBox(grid, 14, 0, 2, 14, 2, 6, 11);
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: -16.5, z: 0.5, radius: 4.2 },
      { x: 16.5, z: 0.5, radius: 4.2 },
    ];
  } else if (mapId === 'cargo') {
    // === CARGO YARD ===
    fillBox(grid, -24, -1, -24, 24, -1, 24, 22);
    fillBox(grid, -2, -1, -24, 2, -1, 24, 4);
    fillBox(grid, -24, -1, -2, 24, -1, 2, 4);
    buildPerimeter(22, 23);

    // Colorful Shipping Containers creating fast tactical lanes
    const containerDefs: Array<[number, number, number, number, number, number, BlockType]> = [
      [-15, 0, -15, -8, 2, -12, 20],
      [8, 0, 12, 15, 2, 15, 20],
      [-6, 0, 5, 1, 2, 8, 20],
      [-18, 0, 8, -11, 2, 11, 20],
      [10, 0, -15, 13, 2, -8, 21],
      [-14, 0, -3, -11, 2, 4, 21],
      [4, 0, -6, 11, 2, -3, 21],
      [-15, 3, -15, -9, 5, -12, 21],
      [16, 0, 1, 19, 2, 8, 23],
      [-3, 0, -18, 4, 2, -15, 23],
    ];
    for (const [x1, y1, z1, x2, y2, z2, t] of containerDefs) {
      fillBox(grid, x1, y1, z1, x2, y2, z2, t);
    }
    // Hollow out two central shipping containers for walk-through flanks
    fillBox(grid, -5, 0, 6, 0, 1, 7, 0);
    fillBox(grid, 5, 0, -5, 10, 1, -4, 0);
    fillBox(grid, -6, 0, 6, -6, 1, 7, 0);
    fillBox(grid, 1, 0, 6, 1, 1, 7, 0);
    fillBox(grid, 4, 0, -5, 4, 1, -4, 0);
    fillBox(grid, 11, 0, -5, 11, 1, -4, 0);

    // Overhead yard floodlights
    for (const [lx, lz] of [[-19, -19], [19, -19], [-19, 19], [19, 19]]) {
      fillBox(grid, lx, 0, lz, lx, 6, lz, 23);
      setBlock(grid, lx, 7, lz, 13);
    }
    // Scattered wooden crates
    for (const [cx, cz] of [[0, 0], [-4, -8], [4, 11], [-8, 17], [15, -9]]) {
      setBlock(grid, cx, 0, cz, 9);
      setBlock(grid, cx, 1, cz, 9);
    }
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: -12.5, z: 14.5, radius: 4.0 },
      { x: 14.5, z: -13.5, radius: 4.0 },
    ];
  } else if (mapId === 'town') {
    // === TOWN COMPOUND (Standoff-inspired) ===
    fillBox(grid, -25, -1, -25, 25, -1, 25, 1);
    // Main cross asphalt street with dashed stripes
    fillBox(grid, -3, -1, -25, 3, -1, 25, 24);
    for (let z = -22; z <= 22; z += 3) setBlock(grid, 0, -1, z, 25);
    fillBox(grid, -25, -1, -3, 25, -1, 3, 24);
    for (let x = -22; x <= 22; x += 3) setBlock(grid, x, -1, 0, 25);
    buildPerimeter(5, 26, 27, true, false);

    // Helper house builder (hollow walkable ground floor + glowing windows + terracotta roof)
    const buildHouse = (x1: number, z1: number, x2: number, z2: number, wall: BlockType, h: number) => {
      fillBox(grid, x1, 0, z1, x2, h, z2, wall);
      fillBox(grid, x1 + 1, 0, z1 + 1, x2 - 1, h - 1, z2 - 1, 0);
      fillBox(grid, x1, h + 1, z1, x2, h + 1, z2, 27);
      // Corner trim logs
      for (let y = 0; y <= h; y++) {
        setBlock(grid, x1, y, z1, 29);
        setBlock(grid, x2, y, z1, 29);
        setBlock(grid, x1, y, z2, 29);
        setBlock(grid, x2, y, z2, 29);
      }
      // Doors on street-facing sides
      const mx = Math.floor((x1 + x2) / 2);
      const mz = Math.floor((z1 + z2) / 2);
      fillBox(grid, mx, 0, z1, mx + 1, 1, z1, 0);
      fillBox(grid, mx, 0, z2, mx + 1, 1, z2, 0);
      fillBox(grid, x1, 0, mz, x1, 1, mz + 1, 0);
      fillBox(grid, x2, 0, mz, x2, 1, mz + 1, 0);
      // Glowing warm windows
      if (h >= 3) {
        setBlock(grid, x1 + 2, 2, z1, 35);
        setBlock(grid, x2 - 2, 2, z2, 35);
        setBlock(grid, x1, 2, z1 + 2, 35);
        setBlock(grid, x2, 2, z2 - 2, 35);
      }
      // Floor planks inside
      fillBox(grid, x1 + 1, -1, z1 + 1, x2 - 1, -1, z2 - 1, 6);
    };

    buildHouse(-18, -18, -7, -8, 26, 4);
    buildHouse(7, -18, 18, -8, 37, 4);
    buildHouse(-18, 8, -7, 18, 37, 4);
    buildHouse(7, 8, 18, 18, 26, 4);

    // Streetlight lanterns along road
    for (const [lx, lz] of [[-4, -10], [4, -10], [-4, 10], [4, 10], [-12, -4], [12, 4]]) {
      fillBox(grid, lx, 0, lz, lx, 3, lz, 32);
      setBlock(grid, lx, 4, lz, 13);
    }
    // Parked tactical van & red car for mid cover
    fillBox(grid, -2, 0, -13, -1, 1, -9, 39);
    setBlock(grid, -2, 1, -10, 33);
    setBlock(grid, -1, 1, -10, 33);
    fillBox(grid, 9, 0, -2, 13, 1, -1, 38);
    // Low stone courtyard walls & crates
    fillBox(grid, -2, 0, 12, 2, 0, 12, 5);
    fillBox(grid, -1, 0, 0, 1, 0, 0, 9);
    for (const [cx, cz] of [[-5, -5], [5, 5], [-14, 0], [14, 0]]) {
      setBlock(grid, cx, 0, cz, 9);
    }
    buildTree(grid, -21, 0, 0, 4, false);
    buildTree(grid, 21, 0, 0, 4, false);

    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: -12.5, z: -12.5, radius: 4.2 },
      { x: 12.5, z: 12.5, radius: 4.2 },
    ];
  } else if (mapId === 'nukeblock') {
    // === NUKE BLOCK (Nuketown-inspired) ===
    fillBox(grid, -25, -1, -25, 25, -1, 25, 1);
    // Central cul-de-sac asphalt road
    fillBox(grid, -24, -1, -5, 24, -1, 5, 24);
    for (let x = -21; x <= 21; x += 3) setBlock(grid, x, -1, 0, 25);
    buildPerimeter(5, 22, 14, true, false);

    const buildSuburbanHouse = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      siding: BlockType,
      roof: BlockType
    ) => {
      fillBox(grid, x1, 0, z1, x2, 5, z2, siding);
      fillBox(grid, x1 + 1, 0, z1 + 1, x2 - 1, 4, z2 - 1, 0);
      // Interior wood floor + mid balcony deck
      fillBox(grid, x1 + 1, -1, z1 + 1, x2 - 1, -1, z2 - 1, 6);
      fillBox(grid, x1 + 1, 3, z1 + 1, x2 - 1, 3, z2 - 1, 6);
      // Cut stairwell opening
      const mx = Math.floor((x1 + x2) / 2);
      fillBox(grid, mx, 3, z1 + 2, mx + 2, 3, z1 + 3, 0);
      // Stepped stairs to balcony
      setBlock(grid, mx + 2, 0, z1 + 4, 6);
      setBlock(grid, mx + 2, 1, z1 + 3, 6);
      setBlock(grid, mx + 2, 2, z1 + 2, 6);
      // Front & rear doors
      fillBox(grid, mx, 0, z1, mx + 1, 1, z1, 0);
      fillBox(grid, mx, 0, z2, mx + 1, 1, z2, 0);
      // Windows
      fillBox(grid, x1 + 2, 1, z1, x1 + 3, 2, z1, 35);
      fillBox(grid, x2 - 3, 1, z2, x2 - 2, 2, z2, 35);
      fillBox(grid, x1 + 2, 4, z1, x2 - 2, 4, z1, 33);
      fillBox(grid, x1 + 2, 4, z2, x2 - 2, 4, z2, 33);
      // Sloped roof trim
      fillBox(grid, x1 - 1, 6, z1 - 1, x2 + 1, 6, z2 + 1, roof);
      fillBox(grid, x1 + 1, 7, z1 + 1, x2 - 1, 7, z2 - 1, roof);
    };

    // North blue house & South cream/red house
    buildSuburbanHouse(-8, -20, 8, -10, 36, 29);
    buildSuburbanHouse(-8, 10, 8, 20, 37, 27);

    // Iconic central yellow school bus & red truck
    fillBox(grid, -7, 0, -2, -1, 2, 1, 39);
    fillBox(grid, -6, 1, -2, -2, 1, 1, 33);
    fillBox(grid, -6, 0, -1, -2, 1, 0, 0); // Walk-through bus!
    setBlock(grid, -7, 0, 0, 0);
    setBlock(grid, -7, 1, 0, 0);
    setBlock(grid, -1, 0, 0, 0);
    setBlock(grid, -1, 1, 0, 0);

    fillBox(grid, 4, 0, -1, 9, 1, 2, 38);
    fillBox(grid, 5, 2, 0, 7, 2, 1, 33);

    // Low quartz backyard fences
    fillBox(grid, -20, 0, -9, -11, 0, -9, 28);
    fillBox(grid, 11, 0, -9, 20, 0, -9, 28);
    fillBox(grid, -20, 0, 9, -11, 0, 9, 28);
    fillBox(grid, 11, 0, 9, 20, 0, 9, 28);
    // Side lane tactical crates
    for (const [cx, cz] of [[-14, -2], [14, 2], [-18, -16], [18, 16]]) {
      setBlock(grid, cx, 0, cz, 9);
      setBlock(grid, cx, 1, cz, 9);
    }

    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: 0.5, z: -15, radius: 4.0 },
      { x: 0.5, z: 15, radius: 4.0 },
    ];
  } else if (mapId === 'containers') {
    // === CONTAINER YARD (Shipment-inspired fast CQB) ===
    fillBox(grid, -24, -1, -24, 24, -1, 24, 24);
    buildPerimeter(22, 23, 12, false, false);

    // Tight high-action colored shipping container grid
    const crates: Array<[number, number, number, number, number, number, BlockType]> = [
      // Outer rings
      [-17, 0, -16, -10, 2, -13, 30],
      [-17, 0, -6, -14, 2, 1, 31],
      [-17, 0, 9, -10, 2, 12, 20],
      [10, 0, -16, 17, 2, -13, 21],
      [14, 0, -6, 17, 2, 1, 30],
      [10, 0, 9, 17, 2, 12, 31],
      // Inner X lanes
      [-8, 0, -8, -2, 2, -5, 20],
      [2, 0, -8, 8, 2, -5, 30],
      [-8, 0, 5, -2, 2, 8, 31],
      [2, 0, 5, 8, 2, 8, 21],
      // Stacked second tier for bold vertical silhouette
      [-17, 3, -16, -10, 5, -13, 21],
      [10, 3, 9, 17, 5, 12, 20],
      [-8, 3, 5, -2, 5, 8, 30],
      [2, 3, -8, 8, 5, -5, 31],
    ];
    for (const [x1, y1, z1, x2, y2, z2, t] of crates) {
      fillBox(grid, x1, y1, z1, x2, y2, z2, t);
    }
    // Walk-through center crates
    fillBox(grid, -7, 0, -7, -3, 1, -6, 0);
    fillBox(grid, -8, 0, -7, -8, 1, -6, 0);
    fillBox(grid, -2, 0, -7, -2, 1, -6, 0);
    fillBox(grid, 3, 0, 6, 7, 1, 7, 0);
    fillBox(grid, 2, 0, 6, 2, 1, 7, 0);
    fillBox(grid, 8, 0, 6, 8, 1, 7, 0);
    // Low wood crates for rapid peaking at center
    for (const [cx, cz] of [[-1, 0], [1, 0], [0, -2], [0, 2], [-11, -9], [11, 9]]) {
      setBlock(grid, cx, 0, cz, 9);
    }
    // Floodlight poles
    for (const [lx, lz] of [[-20, -20], [20, -20], [-20, 20], [20, 20]]) {
      fillBox(grid, lx, 0, lz, lx, 6, lz, 23);
      setBlock(grid, lx, 7, lz, 13);
    }

    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: -12, z: -9, radius: 3.8 },
      { x: 12, z: 9, radius: 3.8 },
    ];
  } else if (mapId === 'rustoutpost') {
    // === DESERT OUTPOST (Rust-inspired) ===
    fillBox(grid, -25, -1, -25, 25, -1, 25, 10);
    buildPerimeter(10, 11, 23, false, false);

    // Tall central rusted steel derrick tower with climbable deck
    fillBox(grid, -4, 0, -4, 4, 0, 4, 23);
    // Corner steel legs
    for (const [tx, tz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
      fillBox(grid, tx, 0, tz, tx, 10, tz, 23);
    }
    // Mid platform & upper lookout platform
    fillBox(grid, -4, 4, -4, 4, 4, 4, 23);
    fillBox(grid, -2, 4, -2, 2, 4, 2, 0);
    fillBox(grid, -3, 8, -3, 3, 8, 3, 23);
    setBlock(grid, 0, 9, 0, 13);
    // Stepped ramp up to mid platform (south & north)
    for (let i = 0; i < 4; i++) {
      fillBox(grid, -1, i, 8 - i, 1, i, 8 - i, 22);
      fillBox(grid, -1, i, -8 + i, 1, i, -8 + i, 22);
    }
    // Industrial pipelines crisscrossing yard
    fillBox(grid, -18, 0, -10, -7, 1, -9, 23);
    fillBox(grid, 7, 0, 9, 18, 1, 10, 23);
    fillBox(grid, -12, 0, 12, -11, 1, 19, 12);
    fillBox(grid, 11, 0, -19, 12, 1, -12, 12);
    // Concrete desert bunkers & crates
    fillBox(grid, -19, 0, -18, -14, 2, -14, 22);
    fillBox(grid, -18, 0, -17, -15, 1, -15, 0);
    fillBox(grid, -14, 0, -16, -14, 1, -16, 0);
    fillBox(grid, 14, 0, 14, 19, 2, 18, 22);
    fillBox(grid, 15, 0, 15, 18, 1, 17, 0);
    fillBox(grid, 14, 0, 16, 14, 1, 16, 0);
    for (const [cx, cz] of [[-9, 3], [9, -3], [0, 15], [0, -15], [-16, 6], [16, -6]]) {
      fillBox(grid, cx, 0, cz, cx + 1, 1, cz, 9);
    }

    hardpoints = [
      { x: 0.5, z: 0.5, radius: 5.0 },
      { x: -16, z: -16, radius: 4.0 },
      { x: 16, z: 16, radius: 4.0 },
    ];
  } else if (mapId === 'terminal') {
    // === TERMINAL GATE (Terminal-inspired) ===
    fillBox(grid, -25, -1, -25, 25, -1, 25, 24);
    // Clean quartz indoor airport floor on west half
    fillBox(grid, -24, -1, -24, 0, -1, 24, 28);
    buildPerimeter(22, 28, 12, false, false);

    // Tall panoramic glass concourse divider
    fillBox(grid, 0, 0, -20, 0, 5, 20, 33);
    // Open boarding doorways through glass wall
    fillBox(grid, 0, 0, -12, 0, 2, -9, 0);
    fillBox(grid, 0, 0, -2, 0, 2, 2, 0);
    fillBox(grid, 0, 0, 9, 0, 2, 12, 0);
    // Terminal ceiling overhang pillars & warm lamps
    for (let z = -18; z <= 18; z += 9) {
      fillBox(grid, -12, 0, z, -12, 5, z, 12);
      setBlock(grid, -12, 5, z, 13);
      fillBox(grid, -24, 5, z, 0, 5, z, 28);
    }
    // Check-in counters & metal detectors inside terminal
    fillBox(grid, -19, 0, -14, -17, 1, -6, 22);
    fillBox(grid, -19, 0, 6, -17, 1, 14, 22);
    fillBox(grid, -8, 0, -4, -6, 0, 4, 29);
    // Parked passenger jet fuselage on east tarmac
    fillBox(grid, 7, 0, -12, 15, 2, 12, 28);
    fillBox(grid, 8, 1, -11, 14, 1, 11, 0);
    // Cabin doorways
    fillBox(grid, 7, 0, -6, 7, 1, -4, 0);
    fillBox(grid, 7, 0, 4, 7, 1, 6, 0);
    fillBox(grid, 10, 0, -12, 12, 1, -12, 0);
    fillBox(grid, 10, 0, 12, 12, 1, 12, 0);
    // Cockpit glass & wings
    fillBox(grid, 9, 1, -13, 13, 2, -13, 33);
    fillBox(grid, 15, 1, -3, 22, 1, 3, 12);
    fillBox(grid, 2, 0, -1, 6, 0, 1, 31); // yellow baggage cart

    hardpoints = [
      { x: -12, z: 0, radius: 4.5 },
      { x: 11, z: 0, radius: 4.2 },
      { x: -12, z: -16, radius: 4.0 },
    ];
  } else if (mapId === 'range') {
    // === SHOOTING RANGE (Firing Range-inspired) ===
    fillBox(grid, -25, -1, -25, 25, -1, 25, 2);
    fillBox(grid, -24, -1, -24, 24, -1, -18, 1);
    fillBox(grid, -24, -1, 18, 24, -1, 24, 1);
    buildPerimeter(4, 22, 29, true, false);

    // Central raised wooden lookout tower
    for (const [tx, tz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
      fillBox(grid, tx, 0, tz, tx, 5, tz, 7);
    }
    fillBox(grid, -3, 3, -3, 3, 3, 3, 6);
    fillBox(grid, -2, 3, -2, 2, 3, 2, 0);
    fillBox(grid, -3, 5, -3, 3, 5, 3, 29);
    // Climb steps
    setBlock(grid, 0, 0, 6, 6);
    setBlock(grid, 0, 1, 5, 6);
    setBlock(grid, 0, 2, 4, 6);
    // Shooting range target walls & wood baffles
    for (const x of [-15, -10, 10, 15]) {
      fillBox(grid, x, 0, -8, x, 2, -4, 6);
      setBlock(grid, x, 1, -6, 38); // red target bullseye
      fillBox(grid, x, 0, 4, x, 2, 8, 6);
      setBlock(grid, x, 1, 6, 38);
    }
    // Concrete barracks buildings at corners
    fillBox(grid, -20, 0, -18, -12, 2, -13, 22);
    fillBox(grid, -19, 0, -17, -13, 1, -14, 0);
    fillBox(grid, -16, 0, -13, -15, 1, -13, 0);
    fillBox(grid, 12, 0, 13, 20, 2, 18, 22);
    fillBox(grid, 13, 0, 14, 19, 1, 17, 0);
    fillBox(grid, 15, 0, 13, 16, 1, 13, 0);
    // Sandbag / tactical crate barricades
    for (const [cx, cz] of [[-6, -12], [6, -12], [-6, 12], [6, 12], [0, -16], [0, 16]]) {
      fillBox(grid, cx - 1, 0, cz, cx + 1, 0, cz, 10);
      setBlock(grid, cx, 1, cz, 9);
    }
    fillBox(grid, -18, 0, -1, -12, 2, 1, 30); // green range trailer

    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.8 },
      { x: -16, z: -15.5, radius: 4.0 },
      { x: 16, z: 15.5, radius: 4.0 },
    ];
  } else if (mapId === 'raidvilla') {
    // === RAID VILLA (Raid-inspired luxury quartz estate) ===
    fillBox(grid, -25, -1, -25, 25, -1, 25, 28);
    // Lush lawn borders
    fillBox(grid, -25, -1, -25, -18, -1, 25, 1);
    fillBox(grid, 18, -1, -25, 25, -1, 25, 1);
    buildPerimeter(28, 26, 27, true, false);

    // Sparkling translucent azure swimming pool center-right
    fillBox(grid, 5, -1, -5, 14, -1, 5, 34);
    fillBox(grid, 4, -1, -6, 15, -1, -6, 29);
    fillBox(grid, 4, -1, 6, 15, -1, 6, 29);
    // Quartz villa rings & arches
    const buildPavilion = (x1: number, z1: number, x2: number, z2: number) => {
      fillBox(grid, x1, 0, z1, x2, 3, z2, 28);
      fillBox(grid, x1 + 1, 0, z1 + 1, x2 - 1, 2, z2 - 1, 0);
      fillBox(grid, x1, 4, z1, x2, 4, z2, 27);
      const mx = Math.floor((x1 + x2) / 2);
      const mz = Math.floor((z1 + z2) / 2);
      fillBox(grid, mx - 1, 0, z1, mx + 1, 2, z1, 0);
      fillBox(grid, mx - 1, 0, z2, mx + 1, 2, z2, 0);
      fillBox(grid, x1, 0, mz - 1, x1, 2, mz + 1, 0);
      fillBox(grid, x2, 0, mz - 1, x2, 2, mz + 1, 0);
      setBlock(grid, x1 + 2, 1, z1, 33);
      setBlock(grid, x2 - 2, 1, z2, 35);
    };
    buildPavilion(-17, -18, -6, -9);
    buildPavilion(6, -18, 17, -9);
    buildPavilion(-17, 9, -6, 18);
    buildPavilion(6, 9, 17, 18);
    // Center quartz sculpture & fountain hedge planters
    fillBox(grid, -6, 0, -2, -4, 1, 2, 8);
    fillBox(grid, -14, 0, -3, -10, 0, 3, 29);
    setBlock(grid, -12, 1, 0, 13);
    // Modern red sports car in driveway
    fillBox(grid, -1, 0, -16, 2, 1, -13, 38);
    setBlock(grid, 0, 1, -14, 33);
    setBlock(grid, 1, 1, -14, 33);
    // Glass atrium railing along pool
    fillBox(grid, 4, 0, -4, 4, 0, 4, 33);
    // Decorative cypress trees
    buildTree(grid, -21, 0, -12, 4, false);
    buildTree(grid, -21, 0, 12, 4, false);
    buildTree(grid, 21, 0, -12, 4, false);
    buildTree(grid, 21, 0, 12, 4, false);

    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: -12, z: -13.5, radius: 4.0 },
      { x: 12, z: 13.5, radius: 4.0 },
    ];
  } else if (mapId === 'crashalley') {
    // === CRASH ALLEY (Crash-inspired helicopter wreck plaza) ===
    fillBox(grid, -25, -1, -25, 25, -1, 25, 10);
    fillBox(grid, -4, -1, -24, 4, -1, 24, 24);
    buildPerimeter(10, 11, 26, false, false);

    // Crashed military helicopter wreck tilted at center plaza
    fillBox(grid, -4, 0, -2, 4, 1, 2, 23);
    fillBox(grid, -3, 2, -1, 2, 2, 1, 23);
    fillBox(grid, 3, 0, -1, 8, 1, 1, 23); // tail boom
    fillBox(grid, 7, 1, 0, 9, 3, 0, 23); // tail fin
    // Rotor blades
    fillBox(grid, -6, 3, 0, 6, 3, 0, 16);
    fillBox(grid, 0, 3, -5, 0, 3, 5, 16);
    setBlock(grid, -1, 1, 0, 17); // burning engine ember

    // Surrounding sandstone & red-brick storefronts
    const buildShop = (x1: number, z1: number, x2: number, z2: number, mat: BlockType) => {
      fillBox(grid, x1, 0, z1, x2, 4, z2, mat);
      fillBox(grid, x1 + 1, 0, z1 + 1, x2 - 1, 3, z2 - 1, 0);
      const mx = Math.floor((x1 + x2) / 2);
      const mz = Math.floor((z1 + z2) / 2);
      fillBox(grid, mx, 0, z1, mx + 1, 1, z1, 0);
      fillBox(grid, mx, 0, z2, mx + 1, 1, z2, 0);
      fillBox(grid, x1, 0, mz, x1, 1, mz + 1, 0);
      fillBox(grid, x2, 0, mz, x2, 1, mz + 1, 0);
      setBlock(grid, x1 + 2, 2, z1, 35);
      setBlock(grid, x2 - 2, 2, z2, 35);
    };
    buildShop(-19, -18, -9, -9, 11);
    buildShop(9, -18, 19, -9, 26);
    buildShop(-19, 9, -9, 18, 26);
    buildShop(9, 9, 19, 18, 11);

    // Alley cover crates & rubble blocks
    for (const [cx, cz] of [[-12, -2], [12, 2], [-7, 7], [7, -7], [0, -14], [0, 14]]) {
      fillBox(grid, cx, 0, cz, cx + 1, 0, cz, 4);
      setBlock(grid, cx, 1, cz, 9);
    }

    hardpoints = [
      { x: 0.5, z: -6, radius: 4.5 },
      { x: -14, z: -13.5, radius: 4.0 },
      { x: 14, z: 13.5, radius: 4.0 },
    ];
  } else if (mapId === 'highrise') {
    // === HIGHRISE ROOF (Highrise-inspired rooftop skyscraper) ===
    fillBox(grid, -25, -1, -25, 25, -1, 25, 22);
    // Iron safety railings around rooftop perimeter
    fillBox(grid, -25, 0, -25, 25, 1, -25, 32);
    fillBox(grid, -25, 0, 25, 25, 1, 25, 32);
    fillBox(grid, -25, 0, -25, -25, 1, 25, 32);
    fillBox(grid, 25, 0, -25, 25, 1, 25, 32);
    // Decorative low concrete parapet corners
    for (const [cx, cz] of [[-25, -25], [25, -25], [-25, 25], [25, 25]]) {
      fillBox(grid, cx, 0, cz, cx, 3, cz, 28);
      setBlock(grid, cx, 4, cz, 13);
    }

    // Twin symmetrical glass-and-concrete office lobbies
    const buildOffice = (z1: number, z2: number) => {
      fillBox(grid, -14, 0, z1, 14, 4, z2, 22);
      fillBox(grid, -13, 0, z1 + 1, 13, 3, z2 - 1, 0);
      // Glass curtain wall facing center
      const faceZ = z1 < 0 ? z2 : z1;
      fillBox(grid, -11, 1, faceZ, 11, 3, faceZ, 33);
      // Wide entry doors
      fillBox(grid, -8, 0, faceZ, -5, 2, faceZ, 0);
      fillBox(grid, -1, 0, faceZ, 1, 2, faceZ, 0);
      fillBox(grid, 5, 0, faceZ, 8, 2, faceZ, 0);
      fillBox(grid, -13, -1, z1 + 1, 13, -1, z2 - 1, 28);
      // Interior glowing office lights
      setBlock(grid, -8, 3, Math.floor((z1 + z2) / 2), 13);
      setBlock(grid, 0, 3, Math.floor((z1 + z2) / 2), 13);
      setBlock(grid, 8, 3, Math.floor((z1 + z2) / 2), 13);
    };
    buildOffice(-21, -13);
    buildOffice(13, 21);

    // Central Helipad H mark + HVAC units + skylights
    fillBox(grid, -5, -1, -5, 5, -1, 5, 24);
    fillBox(grid, -3, -1, -3, -3, -1, 3, 31);
    fillBox(grid, 3, -1, -3, 3, -1, 3, 31);
    fillBox(grid, -3, -1, 0, 3, -1, 0, 31);
    // HVAC boxes & elevated skylight glass
    fillBox(grid, -16, 0, -4, -12, 1, 4, 12);
    fillBox(grid, 12, 0, -4, 16, 1, 4, 12);
    fillBox(grid, -10, 0, -7, -6, 0, -5, 33);
    fillBox(grid, 6, 0, 5, 10, 0, 7, 33);
    // Crane beam overhead detail
    fillBox(grid, 19, 0, -14, 20, 7, -14, 39);
    fillBox(grid, 14, 7, -14, 22, 7, -14, 39);

    hardpoints = [
      { x: 0.5, z: 0.5, radius: 5.0 },
      { x: 0.5, z: -17, radius: 4.5 },
      { x: 0.5, z: 17, radius: 4.5 },
    ];
  } else if (mapId === 'hijacked') {
    // === HIJACKED YACHT (Hijacked-inspired luxury yacht deck) ===
    // Vast ocean base (already water at -1)
    fillBox(grid, -32, -2, -32, 31, -2, 31, 34);
    fillBox(grid, -32, -1, -32, 31, -1, 31, 34);

    // Sleek quartz yacht hull deck
    fillBox(grid, -14, -1, -24, 14, -1, 24, 28);
    // Tapered bow & stern corners
    fillBox(grid, -11, -1, -26, 11, -1, -25, 28);
    fillBox(grid, -11, -1, 25, 11, -1, 26, 28);
    // Rich dark wood promenade walkways
    fillBox(grid, -13, -1, -21, -9, -1, 21, 29);
    fillBox(grid, 9, -1, -21, 13, -1, 21, 29);
    fillBox(grid, -8, -1, -21, 8, -1, -17, 29);
    fillBox(grid, -8, -1, 17, 8, -1, 21, 29);
    // Glass yacht guardrails keeping players safe on deck
    fillBox(grid, -14, 0, -23, -14, 1, 23, 33);
    fillBox(grid, 14, 0, -23, 14, 1, 23, 33);
    fillBox(grid, -14, 0, -24, 14, 1, -24, 33);
    fillBox(grid, -14, 0, 24, 14, 1, 24, 33);

    // Forward & Aft luxury stateroom cabins with glowing windows
    const buildCabin = (z1: number, z2: number) => {
      fillBox(grid, -7, 0, z1, 7, 4, z2, 28);
      fillBox(grid, -6, 0, z1 + 1, 6, 3, z2 - 1, 0);
      fillBox(grid, -7, 1, z1 + 2, -7, 2, z2 - 2, 33);
      fillBox(grid, 7, 1, z1 + 2, 7, 2, z2 - 2, 33);
      fillBox(grid, -2, 0, z1, 2, 2, z1, 0);
      fillBox(grid, -2, 0, z2, 2, 2, z2, 0);
      setBlock(grid, -5, 2, z1, 35);
      setBlock(grid, 5, 2, z2, 35);
      fillBox(grid, -6, -1, z1 + 1, 6, -1, z2 - 1, 6);
    };
    buildCabin(-16, -7);
    buildCabin(7, 16);

    // Central open jacuzzi pool & white radar mast
    fillBox(grid, -3, -1, -2, 3, -1, 2, 34);
    fillBox(grid, -4, 0, -3, -4, 0, 3, 28);
    fillBox(grid, 4, 0, -3, 4, 0, 3, 28);
    fillBox(grid, 0, 0, -11, 0, 7, -11, 28);
    setBlock(grid, 0, 8, -11, 13);
    // Sun lounge cover crates
    for (const [cx, cz] of [[-11, -3], [11, -3], [-11, 3], [11, 3], [-5, -20], [5, 20]]) {
      setBlock(grid, cx, 0, cz, 9);
    }

    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: 0.5, z: -11.5, radius: 4.0 },
      { x: 0.5, z: 11.5, radius: 4.0 },
    ];
  }

  const blocks: VoxelBlock[] = [];
  for (let y = GRID_MIN_Y; y < GRID_MIN_Y + GRID_SIZE_Y; y++) {
    for (let z = GRID_MIN_Z; z < GRID_MIN_Z + GRID_SIZE_Z; z++) {
      for (let x = GRID_MIN_X; x < GRID_MIN_X + GRID_SIZE_X; x++) {
        const b = getBlock(grid, x, y, z);
        if (b !== 0) {
          blocks.push({ x, y, z, type: b });
        }
      }
    }
  }

  // Raw spawn candidates — every single one is validated & snapped against the voxel grid!
  const rawAlpha: Vec3[] = [
    { x: -21, y: 0.05, z: -21 },
    { x: -16, y: 0.05, z: -22 },
    { x: -22, y: 0.05, z: -15 },
    { x: -21, y: 0.05, z: -6 },
    { x: -6, y: 0.05, z: -21 },
    { x: -20, y: 0.05, z: -20 },
  ];
  const rawBravo: Vec3[] = [
    { x: 21, y: 0.05, z: 21 },
    { x: 16, y: 0.05, z: 22 },
    { x: 22, y: 0.05, z: 15 },
    { x: 21, y: 0.05, z: 6 },
    { x: 6, y: 0.05, z: 21 },
    { x: 20, y: 0.05, z: 20 },
  ];
  const rawFfa: Vec3[] = [
    { x: -21, y: 0.05, z: -21 },
    { x: 21, y: 0.05, z: 21 },
    { x: 21, y: 0.05, z: -21 },
    { x: -21, y: 0.05, z: 21 },
    { x: 0, y: 0.05, z: -21 },
    { x: 0, y: 0.05, z: 21 },
    { x: -21, y: 0.05, z: 0 },
    { x: 21, y: 0.05, z: 0 },
    { x: -9, y: 0.05, z: -19 },
    { x: 9, y: 0.05, z: 19 },
    { x: -19, y: 0.05, z: 9 },
    { x: 19, y: 0.05, z: -9 },
  ];

  const spawns = {
    alpha: rawAlpha.map((p) => findSafeSpawnPoint(grid, p)),
    bravo: rawBravo.map((p) => findSafeSpawnPoint(grid, p)),
    ffa: rawFfa.map((p) => findSafeSpawnPoint(grid, p)),
  };

  const data: VoxelMapData = {
    mapId,
    grid,
    blocks,
    ...DEFAULT_BOUNDS,
    isLarge: false,
    spawns,
    hardpoints,
  };
  mapCache.set(mapId, data);
  return data;
}

export function collidesWithMap(
  grid: Uint8Array,
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number
): boolean {
  const b = getGridBounds(grid);
  if (Math.abs(x) > b.arenaHalf || Math.abs(z) > b.arenaHalf) {
    return true;
  }
  const minX = Math.floor(x - radius);
  const maxX = Math.floor(x + radius);
  const minY = Math.floor(y + 0.001);
  const maxY = Math.floor(y + height - 0.001);
  const minZ = Math.floor(z - radius);
  const maxZ = Math.floor(z + radius);

  for (let by = minY; by <= maxY; by++) {
    for (let bz = minZ; bz <= maxZ; bz++) {
      for (let bx = minX; bx <= maxX; bx++) {
        if (getBlock(grid, bx, by, bz) !== 0) {
          return true;
        }
      }
    }
  }
  return false;
}

export function raycastVoxelMap(
  grid: Uint8Array,
  origin: Vec3,
  dir: Vec3,
  maxDist: number
): { distance: number; point: Vec3; normal: Vec3; blockType: BlockType } | null {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const stepX = dir.x >= 0 ? 1 : -1;
  const stepY = dir.y >= 0 ? 1 : -1;
  const stepZ = dir.z >= 0 ? 1 : -1;

  const tDeltaX = dir.x !== 0 ? Math.abs(1 / dir.x) : 1e9;
  const tDeltaY = dir.y !== 0 ? Math.abs(1 / dir.y) : 1e9;
  const tDeltaZ = dir.z !== 0 ? Math.abs(1 / dir.z) : 1e9;

  let tMaxX =
    dir.x !== 0 ? (dir.x > 0 ? x + 1 - origin.x : origin.x - x) * tDeltaX : 1e9;
  let tMaxY =
    dir.y !== 0 ? (dir.y > 0 ? y + 1 - origin.y : origin.y - y) * tDeltaY : 1e9;
  let tMaxZ =
    dir.z !== 0 ? (dir.z > 0 ? z + 1 - origin.z : origin.z - z) * tDeltaZ : 1e9;

  let dist = 0;
  let nx = 0;
  let ny = 0;
  let nz = 0;

  for (let iter = 0; iter < 250; iter++) {
    if (dist > maxDist) return null;

    const blk = getBlock(grid, x, y, z);
    if (blk !== 0 && dist > 0.01) {
      return {
        distance: dist,
        point: {
          x: origin.x + dir.x * dist,
          y: origin.y + dir.y * dist,
          z: origin.z + dir.z * dist,
        },
        normal: { x: nx, y: ny, z: nz },
        blockType: blk,
      };
    }

    if (tMaxX < tMaxY) {
      if (tMaxX < tMaxZ) {
        dist = tMaxX;
        x += stepX;
        tMaxX += tDeltaX;
        nx = -stepX;
        ny = 0;
        nz = 0;
      } else {
        dist = tMaxZ;
        z += stepZ;
        tMaxZ += tDeltaZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }
    } else {
      if (tMaxY < tMaxZ) {
        dist = tMaxY;
        y += stepY;
        tMaxY += tDeltaY;
        nx = 0;
        ny = -stepY;
        nz = 0;
      } else {
        dist = tMaxZ;
        z += stepZ;
        tMaxZ += tDeltaZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }
    }
  }
  return null;
}

export function rayIntersectAABB(
  origin: Vec3,
  dir: Vec3,
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number
): number | null {
  let tmin = -Infinity;
  let tmax = Infinity;

  if (Math.abs(dir.x) > 1e-8) {
    const tx1 = (minX - origin.x) / dir.x;
    const tx2 = (maxX - origin.x) / dir.x;
    tmin = Math.max(tmin, Math.min(tx1, tx2));
    tmax = Math.min(tmax, Math.max(tx1, tx2));
  } else if (origin.x < minX || origin.x > maxX) {
    return null;
  }

  if (Math.abs(dir.y) > 1e-8) {
    const ty1 = (minY - origin.y) / dir.y;
    const ty2 = (maxY - origin.y) / dir.y;
    tmin = Math.max(tmin, Math.min(ty1, ty2));
    tmax = Math.min(tmax, Math.max(ty1, ty2));
  } else if (origin.y < minY || origin.y > maxY) {
    return null;
  }

  if (Math.abs(dir.z) > 1e-8) {
    const tz1 = (minZ - origin.z) / dir.z;
    const tz2 = (maxZ - origin.z) / dir.z;
    tmin = Math.max(tmin, Math.min(tz1, tz2));
    tmax = Math.min(tmax, Math.max(tz1, tz2));
  } else if (origin.z < minZ || origin.z > maxZ) {
    return null;
  }

  if (tmax >= Math.max(0, tmin)) {
    return Math.max(0, tmin);
  }
  return null;
}
