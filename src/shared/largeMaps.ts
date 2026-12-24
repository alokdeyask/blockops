import { MapId, Vec3 } from './types';
import type { BlockType } from './voxelMap';

export const LARGE_MIN_X = -48;
export const LARGE_MIN_Y = -2;
export const LARGE_MIN_Z = -48;
export const LARGE_SIZE_X = 96;
export const LARGE_SIZE_Y = 24;
export const LARGE_SIZE_Z = 96;
export const LARGE_ARENA_HALF = 41;

export interface LargeMapResult {
  rawAlpha: Vec3[];
  rawBravo: Vec3[];
  rawFfa: Vec3[];
  hardpoints: Array<{ x: number; z: number; radius: number }>;
  dropAnchors: Vec3[];
}

function lIdx(x: number, y: number, z: number): number {
  const gx = x - LARGE_MIN_X;
  const gy = y - LARGE_MIN_Y;
  const gz = z - LARGE_MIN_Z;
  if (
    gx < 0 || gx >= LARGE_SIZE_X ||
    gy < 0 || gy >= LARGE_SIZE_Y ||
    gz < 0 || gz >= LARGE_SIZE_Z
  ) {
    return -1;
  }
  return (gy * LARGE_SIZE_Z + gz) * LARGE_SIZE_X + gx;
}

function setB(grid: Uint8Array, x: number, y: number, z: number, t: BlockType): void {
  const i = lIdx(Math.floor(x), Math.floor(y), Math.floor(z));
  if (i >= 0) grid[i] = t;
}

function box(
  grid: Uint8Array,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  t: BlockType
): void {
  const a = Math.min(x1, x2), b = Math.max(x1, x2);
  const c = Math.min(y1, y2), d = Math.max(y1, y2);
  const e = Math.min(z1, z2), f = Math.max(z1, z2);
  for (let y = c; y <= d; y++) {
    for (let z = e; z <= f; z++) {
      for (let x = a; x <= b; x++) {
        setB(grid, x, y, z, t);
      }
    }
  }
}

function h2(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function addPerimeterCliffs(
  grid: Uint8Array,
  low: BlockType,
  high: BlockType,
  cap: BlockType,
  treeKind: 'none' | 'oak' | 'spruce' | 'overgrown'
): void {
  for (let x = -48; x <= 47; x++) {
    for (let z = -48; z <= 47; z++) {
      const dist = Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5));
      if (dist > 42.2) {
        const h = Math.min(13, Math.floor(3 + h2(x, z) * 4.5 + (dist - 42) * 1.15));
        for (let y = 0; y <= h; y++) {
          setB(grid, x, y, z, y < h - 1 ? low : y === h - 1 ? high : cap);
        }
        if (treeKind !== 'none' && dist > 44 && dist < 46.8 && h2(x * 3, z * 7) > 0.91) {
          if (treeKind === 'spruce') buildSpruceTree(grid, x, h + 1, z, 6);
          else buildOakTree(grid, x, h + 1, z, 4, treeKind === 'overgrown');
        }
      }
    }
  }
}

function buildOakTree(
  grid: Uint8Array,
  tx: number,
  ty: number,
  tz: number,
  height: number,
  overgrown = false
): void {
  for (let i = 0; i < height; i++) setB(grid, tx, ty + i, tz, 7);
  const top = ty + height;
  const leaf: BlockType = overgrown ? 45 : 8;
  for (let dy = -1; dy <= 1; dy++) {
    const r = dy === 1 ? 1 : 2;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
        if (dx === 0 && dz === 0 && dy < 1) continue;
        setB(grid, tx + dx, top + dy, tz + dz, overgrown && h2(tx + dx, tz + dz) > 0.55 ? 8 : leaf);
      }
    }
  }
  setB(grid, tx, top + 2, tz, leaf);
}

function buildSpruceTree(
  grid: Uint8Array,
  tx: number,
  ty: number,
  tz: number,
  height = 6
): void {
  for (let i = 0; i < height; i++) setB(grid, tx, ty + i, tz, 40);
  const layers = [
    { dy: 2, r: 2 },
    { dy: 3, r: 2 },
    { dy: 4, r: 1 },
    { dy: 5, r: 1 },
    { dy: 6, r: 0 },
  ];
  for (const l of layers) {
    for (let dx = -l.r; dx <= l.r; dx++) {
      for (let dz = -l.r; dz <= l.r; dz++) {
        if (l.r === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
        if (dx === 0 && dz === 0 && l.dy < height) continue;
        setB(grid, tx + dx, ty + l.dy, tz + dz, l.dy >= 5 ? 8 : 45);
      }
    }
  }
}

function buildVoxelCar(
  grid: Uint8Array,
  x: number,
  y: number,
  z: number,
  alongZ: boolean,
  body: BlockType
): void {
  if (alongZ) {
    // 3x5 voxel car
    box(grid, x, y, z, x + 2, y, z + 4, 16); // wheels/undercarriage
    box(grid, x, y, z + 1, x + 2, y, z + 3, body);
    box(grid, x, y + 1, z, x + 2, y + 1, z + 4, body);
    box(grid, x, y + 2, z + 1, x + 2, y + 2, z + 3, 33); // cabin glass
    box(grid, x, y + 2, z + 2, x + 2, y + 2, z + 2, body); // roof center
  } else {
    box(grid, x, y, z, x + 4, y, z + 2, 16);
    box(grid, x + 1, y, z, x + 3, y, z + 2, body);
    box(grid, x, y + 1, z, x + 4, y + 1, z + 2, body);
    box(grid, x + 1, y + 2, z, x + 3, y + 2, z + 2, 33);
    box(grid, x + 2, y + 2, z, x + 2, y + 2, z + 2, body);
  }
}

function buildStairRun(
  grid: Uint8Array,
  x: number,
  yStart: number,
  z: number,
  dx: number,
  dz: number,
  steps: number,
  width: number,
  mat: BlockType
): void {
  for (let i = 0; i < steps; i++) {
    const sx = x + dx * i;
    const sz = z + dz * i;
    const sy = yStart + i;
    if (dx !== 0) {
      box(grid, sx, Math.max(0, yStart), sz, sx, sy, sz + width - 1, mat);
    } else {
      box(grid, sx, Math.max(0, yStart), sz, sx + width - 1, sy, sz, mat);
    }
    // Clear headroom above each step
    if (dx !== 0) {
      box(grid, sx, sy + 1, sz, sx, sy + 3, sz + width - 1, 0);
    } else {
      box(grid, sx, sy + 1, sz, sx + width - 1, sy + 3, sz, 0);
    }
  }
}

/** 1. Crossfire Town — Massive sloping urban boulevard w/ cars, bus & sniper windows */
function buildCrossfire(grid: Uint8Array): LargeMapResult {
  box(grid, -48, -2, -48, 47, -2, 47, 3);
  box(grid, -48, -1, -48, 47, -1, 47, 4);

  // Sloping street profile along Z: low north (y=0) -> high south (y=3)
  const streetY = (z: number): number => {
    if (z < -16) return 0;
    if (z < 6) return 1;
    if (z < 26) return 2;
    return 3;
  };

  for (let z = -42; z <= 42; z++) {
    const sy = streetY(z);
    // Raised sidewalks & building lots
    box(grid, -42, 0, z, 41, sy - 1, z, 4);
    box(grid, -42, sy, z, 41, sy, z, 10); // base lot sandstone
    // Sidewalks
    box(grid, -9, sy, z, 9, sy, z, 22);
    // Asphalt boulevard
    box(grid, -7, sy, z, 7, sy, z, 24);
    if (Math.abs(z) % 4 < 2) {
      setB(grid, 0, sy, z, 25); // white dashed lane stripe
    }
    // Back alleys running cleanly behind both building rows
    box(grid, -37, sy, z, -29, sy, z, 4);
    box(grid, 29, sy, z, 37, sy, z, 4);
  }

  // Soft perimeter walls & crumbling skyline blocks
  addPerimeterCliffs(grid, 4, 10, 27, 'none');

  // Helper: Multi-story urban building w/ interior floor, stairs & sniper windows facing the boulevard
  const buildUrbanBuilding = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    wall: BlockType,
    accent: BlockType,
    facesRight: boolean
  ) => {
    const baseY = streetY(Math.floor((z1 + z2) * 0.5)) + 1;
    const f2Y = baseY + 4;
    const roofY = baseY + 8;
    // Hollow shell
    box(grid, x1, baseY, z1, x2, roofY, z2, wall);
    box(grid, x1 + 1, baseY, z1 + 1, x2 - 1, f2Y - 1, z2 - 1, 0);
    box(grid, x1 + 1, f2Y + 1, z1 + 1, x2 - 1, roofY - 1, z2 - 1, 0);
    // Second floor slab & roof parapet
    box(grid, x1 + 1, f2Y, z1 + 1, x2 - 1, f2Y, z2 - 1, 6);
    box(grid, x1, roofY, z1, x2, roofY, z2, accent);
    box(grid, x1 + 1, roofY, z1 + 1, x2 - 1, roofY, z2 - 1, 0);
    box(grid, x1 + 1, roofY - 1, z1 + 1, x2 - 1, roofY - 1, z2 - 1, 22);

    // Wide doorways on boulevard & back alley + side connectors
    const midZ = Math.floor((z1 + z2) * 0.5);
    box(grid, x1, baseY, midZ - 1, x1, baseY + 2, midZ + 1, 0);
    box(grid, x2, baseY, midZ - 1, x2, baseY + 2, midZ + 1, 0);
    const midX = Math.floor((x1 + x2) * 0.5);
    box(grid, midX - 1, baseY, z1, midX + 1, baseY + 2, z1, 0);
    box(grid, midX - 1, baseY, z2, midX + 1, baseY + 2, z2, 0);

    // Iconic upper-floor sniper windows facing the main boulevard
    const faceX = facesRight ? x2 : x1;
    for (let wz = z1 + 2; wz <= z2 - 2; wz += 4) {
      box(grid, faceX, f2Y + 1, wz, faceX, f2Y + 2, wz + 1, 0);
      // Warm glowing interior window accent near corner
      setB(grid, faceX, f2Y + 2, z1 + 1, 35);
      // Lower shop window frame
      setB(grid, faceX, baseY + 2, wz, 33);
    }
    // Glowing ceiling lamps inside hallways
    setB(grid, midX, f2Y - 1, midZ, 13);
    setB(grid, midX, roofY - 2, midZ, 13);

    // Interior accessible 1-block staircase along rear wall
    const stairX = facesRight ? x1 + 2 : x2 - 3;
    const stairZStart = z1 + 2;
    buildStairRun(grid, stairX, baseY, stairZStart, 0, 1, 4, 2, 6);
    // Cut stair well opening in 2nd floor
    box(grid, stairX, f2Y, stairZStart + 1, stairX + 1, f2Y, stairZStart + 5, 0);
  };

  // West side row (sandstone, red-brick, cobble)
  buildUrbanBuilding(-26, -34, -11, -18, 10, 11, true);
  buildUrbanBuilding(-26, -12, -11, 8, 26, 27, true);
  buildUrbanBuilding(-26, 14, -11, 30, 4, 27, true);

  // East side row
  buildUrbanBuilding(11, -34, 26, -18, 26, 27, false);
  buildUrbanBuilding(11, -12, 26, 8, 10, 11, false);
  buildUrbanBuilding(11, 14, 26, 30, 37, 27, false);

  // Abandoned blocky vehicles & iconic tilted yellow bus along boulevard
  buildVoxelCar(grid, -5, streetY(-26) + 1, -28, true, 38); // red car north
  buildVoxelCar(grid, 2, streetY(-14) + 1, -16, true, 21); // blue car
  buildVoxelCar(grid, -5, streetY(18) + 1, 16, true, 37); // cream van south
  buildVoxelCar(grid, 2, streetY(24) + 1, 22, false, 20); // red sedan east

  // Tilted diagonal yellow bus mid-boulevard (signature Crossfire landmark!)
  const busY = streetY(-2) + 1;
  for (let i = 0; i < 10; i++) {
    const bx = -4 + Math.floor(i * 0.72);
    const bz = -6 + i;
    box(grid, bx, busY, bz, bx + 2, busY, bz, 16);
    box(grid, bx, busY + 1, bz, bx + 2, busY + 1, bz, 39);
    box(grid, bx, busY + 2, bz, bx + 2, busY + 2, bz, i === 0 || i === 9 ? 39 : 33);
    box(grid, bx, busY + 3, bz, bx + 2, busY + 3, bz, 39);
  }

  // Crates & sandbag barriers in back alleys for flank fights
  for (const ax of [-33, 33]) {
    box(grid, ax - 1, streetY(-20) + 1, -20, ax + 1, streetY(-20) + 1, -19, 9);
    box(grid, ax - 1, streetY(0) + 1, -1, ax + 1, streetY(0) + 2, 0, 9);
    box(grid, ax - 1, streetY(20) + 1, 20, ax + 1, streetY(20) + 1, 21, 9);
  }

  // Street lamps along sidewalks
  for (const lz of [-28, -8, 12, 32]) {
    const ly = streetY(lz) + 1;
    for (const lx of [-8, 8]) {
      box(grid, lx, ly, lz, lx, ly + 4, lz, 32);
      setB(grid, lx, ly + 5, lz, 13);
    }
  }

  return {
    rawAlpha: [
      { x: -3, y: 4.1, z: 36 },
      { x: 4, y: 4.1, z: 37 },
      { x: -18, y: 4.1, z: 36 },
      { x: 18, y: 4.1, z: 36 },
      { x: -33, y: 4.1, z: 34 },
      { x: 33, y: 4.1, z: 34 },
    ],
    rawBravo: [
      { x: -3, y: 1.1, z: -38 },
      { x: 4, y: 1.1, z: -37 },
      { x: -18, y: 1.1, z: -38 },
      { x: 18, y: 1.1, z: -38 },
      { x: -33, y: 1.1, z: -36 },
      { x: 33, y: 1.1, z: -36 },
    ],
    rawFfa: [
      { x: -3, y: 4.1, z: 36 },
      { x: 4, y: 1.1, z: -37 },
      { x: -33, y: 2.1, z: 0 },
      { x: 33, y: 2.1, z: 0 },
      { x: -18, y: 1.1, z: -36 },
      { x: 18, y: 4.1, z: 36 },
      { x: -18, y: 4.1, z: 36 },
      { x: 18, y: 1.1, z: -36 },
      { x: -33, y: 1.1, z: -24 },
      { x: 33, y: 3.1, z: 24 },
      { x: -6, y: 2.1, z: 10 },
      { x: 6, y: 1.1, z: -12 },
    ],
    hardpoints: [
      { x: 0.5, z: -1.5, radius: 5.5 },
      { x: -33.5, z: 0.5, radius: 4.5 },
      { x: 33.5, z: 0.5, radius: 4.5 },
    ],
    dropAnchors: [
      { x: 0, y: 2.1, z: 6 },
      { x: -33, y: 2.1, z: 2 },
      { x: 33, y: 1.1, z: -10 },
      { x: 0, y: 1.1, z: -22 },
      { x: 0, y: 3.1, z: 24 },
    ],
  };
}

/** 2. Estate Lodge — Terraced green forest hillside, grand spruce lodge & boathouse lake */
function buildEstate(grid: Uint8Array): LargeMapResult {
  box(grid, -48, -2, -48, 47, -2, 47, 3);
  box(grid, -48, -1, -48, 47, -1, 47, 2);

  // Elevation slope: South lake (z=24..42, y=0) rising North to Grand Lodge (z=-38..-12, y=4)
  const hillY = (z: number): number => {
    if (z >= 22) return 0;
    if (z >= 10) return 1;
    if (z >= -2) return 2;
    if (z >= -14) return 3;
    return 4;
  };

  for (let z = -42; z <= 42; z++) {
    const hy = hillY(z);
    for (let x = -42; x <= 41; x++) {
      if (z >= 27 && z <= 39 && Math.abs(x) <= 22) {
        // Translucent blue water lake at bottom edge
        setB(grid, x, -1, z, 2);
        setB(grid, x, 0, z, 34);
      } else {
        if (hy > 0) box(grid, x, 0, z, x, hy - 1, z, 2);
        setB(grid, x, hy, z, 1);
      }
    }
  }

  // Winding dirt trails connecting lake shore -> lodge flanks & front
  for (let z = -18; z <= 26; z++) {
    const hy = hillY(z);
    const wave = Math.round(Math.sin(z * 0.14) * 6);
    box(grid, wave - 2, hy, z, wave + 2, hy, z, 2);
    // West & east logging trails
    box(grid, -28, hy, z, -25, hy, z, 2);
    box(grid, 25, hy, z, 28, hy, z, 2);
  }

  // Natural forested cliff perimeter
  addPerimeterCliffs(grid, 3, 2, 1, 'spruce');

  // Grand 2-story spruce-log & stone-brick Estate Lodge perched on the hilltop crest (y=5)
  const ly = 5;
  const lx1 = -13, lx2 = 13, lz1 = -33, lz2 = -17;
  // Stone-brick foundation deck & wrap-around wooden balcony
  box(grid, lx1 - 3, ly - 1, lz1 - 3, lx2 + 3, ly - 1, lz2 + 4, 5);
  box(grid, lx1 - 3, ly, lz1 - 3, lx2 + 3, ly, lz2 + 4, 41); // wrap-around deck
  // Lodge outer walls (stone brick base + spruce log/plank upper)
  box(grid, lx1, ly, lz1, lx2, ly + 8, lz2, 40);
  box(grid, lx1 + 1, ly + 1, lz1 + 1, lx2 - 1, ly + 3, lz2 - 1, 0);
  box(grid, lx1 + 1, ly + 5, lz1 + 1, lx2 - 1, ly + 7, lz2 - 1, 0);
  // Rich plank walls with stone-brick corners
  box(grid, lx1, ly + 1, lz1, lx2, ly + 2, lz1, 5);
  box(grid, lx1, ly + 1, lz2, lx2, ly + 2, lz2, 5);
  // 2nd floor slab & sloped spruce roof w/ skylight glass strip
  box(grid, lx1 + 1, ly + 4, lz1 + 1, lx2 - 1, ly + 4, lz2 - 1, 41);
  box(grid, lx1 - 1, ly + 8, lz1 - 1, lx2 + 1, ly + 8, lz2 + 1, 29);
  box(grid, lx1 + 2, ly + 9, lz1 + 2, lx2 - 2, ly + 9, lz2 - 2, 29);
  box(grid, -4, ly + 9, lz1 + 5, 4, ly + 9, lz2 - 5, 33); // skylight windows
  // Tall stone chimney + glowing fireplace
  box(grid, lx2 - 2, ly, lz1 - 1, lx2, ly + 12, lz1 + 2, 4);
  setB(grid, lx2 - 1, ly + 1, lz1 + 1, 17);
  setB(grid, lx2 - 1, ly + 2, lz1 + 1, 13);
  // Grand lodge doorway & panoramic windows overlooking the forested slope
  box(grid, -2, ly + 1, lz2, 2, ly + 3, lz2, 0);
  box(grid, -2, ly + 1, lz1, 2, ly + 3, lz1, 0);
  box(grid, lx1, ly + 1, -26, lx1, ly + 3, -23, 0);
  box(grid, lx2, ly + 1, -26, lx2, ly + 3, -23, 0);
  for (let wx = lx1 + 3; wx <= lx2 - 3; wx += 4) {
    box(grid, wx, ly + 5, lz2, wx + 2, ly + 6, lz2, 0); // balcony sniper windows
    box(grid, wx, ly + 2, lz2, wx + 1, ly + 2, lz2, 35); // warm window glow
  }
  // Upper wrap-around balcony deck facing the forest & lake
  box(grid, lx1 - 2, ly + 4, lz2, lx2 + 2, ly + 4, lz2 + 3, 41);
  // Balcony fence rails
  for (let fx = lx1 - 2; fx <= lx2 + 2; fx += 2) {
    setB(grid, fx, ly + 5, lz2 + 3, 29);
  }
  // Interior accessible stairs up to 2nd floor
  buildStairRun(grid, lx1 + 2, ly + 1, lz2 - 7, 0, -1, 4, 2, 41);
  box(grid, lx1 + 2, ly + 4, lz2 - 11, lx1 + 3, ly + 4, lz2 - 6, 0);
  // Cozy warm ceiling glowstones inside
  setB(grid, 0, ly + 3, -25, 13);
  setB(grid, 0, ly + 7, -25, 13);
  // Deck entrance ramp from hillside
  box(grid, -3, 4, lz2 + 5, 3, 4, lz2 + 5, 41);

  // Wooden boathouse & pier at the bottom edge lake
  box(grid, -6, 1, 25, 6, 1, 35, 6); // pier deck over water
  box(grid, -7, 1, 33, 7, 1, 40, 41); // boathouse dock
  box(grid, -6, 2, 34, 6, 5, 39, 40);
  box(grid, -5, 2, 35, 5, 4, 38, 0);
  box(grid, -2, 2, 34, 2, 4, 34, 0); // boat entrance
  box(grid, -6, 5, 34, 6, 5, 39, 29);
  setB(grid, 0, 4, 36, 13);

  // Split-rail wooden fences across the hillside pastures
  for (let fx = -24; fx <= -6; fx += 2) setB(grid, fx, hillY(4) + 1, 4, 29);
  for (let fx = 8; fx <= 26; fx += 2) setB(grid, fx, hillY(6) + 1, 6, 29);

  // Tall spruce & oak forest cover + mossy boulder clusters
  const trees: Array<[number, number, boolean]> = [
    [-34, -28, true], [-30, -18, true], [-22, -26, true],
    [-35, -4, false], [-18, -8, true], [-14, 4, false],
    [-32, 12, true], [-22, 18, false], [-14, 16, true],
    [34, -28, true], [30, -18, true], [22, -26, true],
    [35, -4, true], [18, -8, false], [14, 4, true],
    [32, 12, false], [22, 18, true], [14, 16, false],
    [-8, 12, true], [8, 12, false], [-6, -6, true], [6, -6, true],
  ];
  for (const [tx, tz, spruce] of trees) {
    const ty = hillY(tz) + 1;
    if (spruce) buildSpruceTree(grid, tx, ty, tz, 6 + (Math.abs(tx) % 2));
    else buildOakTree(grid, tx, ty, tz, 4 + (Math.abs(tz) % 2));
  }

  // Mossy boulder clusters for mid-hill cover
  for (const [bx, bz] of [[-11, -1], [11, 2], [-3, 14], [19, -15], [-20, -15], [3, -10]]) {
    const by = hillY(bz) + 1;
    box(grid, bx - 1, by, bz - 1, bx + 1, by + 1, bz + 1, 44);
    setB(grid, bx, by + 2, bz, 4);
  }

  return {
    rawAlpha: [
      { x: -24, y: 1.1, z: 33 },
      { x: 24, y: 1.1, z: 33 },
      { x: -30, y: 1.1, z: 26 },
      { x: 30, y: 1.1, z: 26 },
      { x: 0, y: 2.1, z: 27 },
      { x: -16, y: 1.1, z: 25 },
    ],
    rawBravo: [
      { x: 0, y: 5.1, z: -38 },
      { x: -16, y: 5.1, z: -36 },
      { x: 16, y: 5.1, z: -36 },
      { x: -24, y: 5.1, z: -30 },
      { x: 24, y: 5.1, z: -30 },
      { x: 0, y: 6.1, z: -26 },
    ],
    rawFfa: [
      { x: 0, y: 6.1, z: -26 },
      { x: -28, y: 1.1, z: 30 },
      { x: 28, y: 1.1, z: 30 },
      { x: -30, y: 3.1, z: 0 },
      { x: 30, y: 3.1, z: 0 },
      { x: -24, y: 5.1, z: -30 },
      { x: 24, y: 5.1, z: -30 },
      { x: 0, y: 2.1, z: 26 },
      { x: -15, y: 2.1, z: 10 },
      { x: 15, y: 2.1, z: 10 },
      { x: -14, y: 4.1, z: -12 },
      { x: 14, y: 4.1, z: -12 },
    ],
    hardpoints: [
      { x: 0.5, z: -25.5, radius: 5.5 },
      { x: 0.5, z: 3.5, radius: 5.0 },
      { x: 0.5, z: 30.5, radius: 4.8 },
    ],
    dropAnchors: [
      { x: 0, y: 3.1, z: 4 },
      { x: -22, y: 3.1, z: -4 },
      { x: 22, y: 3.1, z: -4 },
      { x: 0, y: 5.1, z: -14 },
      { x: 0, y: 2.1, z: 26 },
    ],
  };
}

/** 3. Wasteland Farm — Open golden wheat farmland, dug-in trenches & central bunker */
function buildWasteland(grid: Uint8Array): LargeMapResult {
  box(grid, -48, -2, -48, 47, -2, 47, 3);
  box(grid, -48, -1, -48, 47, 1, 47, 2); // elevated farmland earth so trenches carve down cleanly
  box(grid, -42, 2, -42, 41, 2, 41, 1); // open grass plain base at y=2

  // Vast golden wheat-block farmland fields around center
  box(grid, -34, 2, -32, -13, 2, -12, 42);
  box(grid, 13, 2, -32, 34, 2, -12, 42);
  box(grid, -34, 2, 12, -13, 2, 32, 42);
  box(grid, 13, 2, 12, 34, 2, 32, 42);

  // Carve deep dug-in dirt trenches (y=0 floor, y=2 rim) radiating from center
  box(grid, -30, 0, -2, 30, 2, 2, 0); // main east-west trench
  box(grid, -30, -1, -2, 30, -1, 2, 2);
  box(grid, -2, 0, -28, 2, 2, 28, 0); // main north-south trench
  box(grid, -2, -1, -28, 2, -1, 28, 2);
  // 1-block walkable dirt ramps out of trenches at outer ends
  for (let i = 0; i < 2; i++) {
    box(grid, -31 - i, i, -2, -31 - i, i, 2, 2);
    box(grid, 31 + i, i, -2, 31 + i, i, 2, 2);
    box(grid, -2, i, -29 - i, 2, i, -29 - i, 2);
    box(grid, -2, i, 29 + i, 2, i, 29 + i, 2);
  }

  // Central underground stone-brick bunker (floor y=0, ceiling y=3, armored parapet y=4)
  box(grid, -9, 0, -9, 9, 3, 9, 5);
  box(grid, -7, 0, -7, 7, 2, 7, 0); // spacious bunker interior
  box(grid, -9, 3, -9, 9, 3, 9, 22); // reinforced bunker roof
  box(grid, -9, 4, -9, 9, 4, 9, 44); // low mossy rooftop sniper cover
  box(grid, -7, 4, -7, 7, 4, 7, 0); // recessed roof well
  // Glowing bunker interior lamps
  for (const [lx, lz] of [[-5, -5], [5, -5], [-5, 5], [5, 5], [0, 0]]) {
    setB(grid, lx, 3, lz, 13);
  }
  // 3 wide sloping entrance ramps (north, southwest, southeast)
  box(grid, -2, 0, -9, 2, 2, -7, 0); // north trench tunnel entry
  box(grid, -9, 0, 4, -7, 2, 7, 0); // southwest tunnel
  box(grid, -12, 0, 4, -9, 2, 7, 0);
  box(grid, -11, 0, 4, -11, 0, 7, 4);
  box(grid, -12, 1, 4, -12, 1, 7, 4);
  box(grid, 7, 0, 4, 9, 2, 7, 0); // southeast tunnel
  box(grid, 9, 0, 4, 12, 2, 7, 0);
  box(grid, 11, 0, 4, 11, 0, 7, 4);
  box(grid, 12, 1, 4, 12, 1, 7, 4);
  // Roof access stairs on east flank
  buildStairRun(grid, 10, 2, -4, 0, -1, 2, 2, 4);

  // Low mossy stone farm walls framing sniper lanes
  for (const wx of [-22, 22]) {
    box(grid, wx, 3, -36, wx, 3, -18, 44);
    box(grid, wx, 3, 18, wx, 3, 36, 44);
  }
  for (const wz of [-20, 20]) {
    box(grid, -38, 3, wz, -26, 3, wz, 44);
    box(grid, 26, 3, wz, 38, 3, wz, 44);
  }

  // Rusted corrugated barn sheds on west & east flanks
  const buildBarn = (bx1: number, bz1: number, bx2: number, bz2: number, wall: BlockType) => {
    box(grid, bx1, 3, bz1, bx2, 7, bz2, wall);
    box(grid, bx1 + 1, 3, bz1 + 1, bx2 - 1, 6, bz2 - 1, 0);
    box(grid, bx1, 7, bz1, bx2, 7, bz2, 23);
    const mz = Math.floor((bz1 + bz2) * 0.5);
    box(grid, bx1, 3, mz - 2, bx1, 5, mz + 2, 0);
    box(grid, bx2, 3, mz - 2, bx2, 5, mz + 2, 0);
    // Hay bales inside
    box(grid, bx1 + 2, 3, bz1 + 2, bx1 + 3, 4, bz1 + 3, 43);
    setB(grid, Math.floor((bx1 + bx2) * 0.5), 6, mz, 13);
  };
  buildBarn(-36, -12, -28, -4, 26); // red-brick farm barn west
  buildBarn(28, 4, 36, 12, 47); // corrugated rusted barn east

  // Scattered hay bale stacks across open fields for sniper/LMG cover
  for (const [hx, hz] of [
    [-16, -18], [16, -18], [-16, 18], [16, 18],
    [-26, -26], [26, -26], [-26, 26], [26, 26],
    [-14, 7], [14, -7], [-24, 9], [24, -9],
  ]) {
    box(grid, hx, 3, hz, hx + 2, 3, hz + 1, 43);
    setB(grid, hx + 1, 4, hz, 43);
  }

  addPerimeterCliffs(grid, 4, 2, 1, 'oak');

  return {
    rawAlpha: [
      { x: -16, y: 3.1, z: 36 },
      { x: 0, y: 3.1, z: 37 },
      { x: 16, y: 3.1, z: 36 },
      { x: -28, y: 3.1, z: 34 },
      { x: 28, y: 3.1, z: 34 },
      { x: 0, y: 1.1, z: 24 },
    ],
    rawBravo: [
      { x: -16, y: 3.1, z: -36 },
      { x: 0, y: 3.1, z: -37 },
      { x: 16, y: 3.1, z: -36 },
      { x: -28, y: 3.1, z: -34 },
      { x: 28, y: 3.1, z: -34 },
      { x: 0, y: 1.1, z: -24 },
    ],
    rawFfa: [
      { x: 0, y: 3.1, z: 36 },
      { x: 0, y: 3.1, z: -36 },
      { x: -34, y: 3.1, z: 0 },
      { x: 34, y: 3.1, z: 0 },
      { x: -24, y: 3.1, z: -24 },
      { x: 24, y: 3.1, z: -24 },
      { x: -24, y: 3.1, z: 24 },
      { x: 24, y: 3.1, z: 24 },
      { x: -14, y: 3.1, z: 0 },
      { x: 14, y: 3.1, z: 0 },
      { x: 0, y: 1.1, z: -18 },
      { x: 0, y: 1.1, z: 18 },
    ],
    hardpoints: [
      { x: 0.5, z: 0.5, radius: 5.5 },
      { x: -32.5, z: -8.5, radius: 4.5 },
      { x: 32.5, z: 8.5, radius: 4.5 },
    ],
    dropAnchors: [
      { x: 0, y: 4.1, z: 0 },
      { x: -20, y: 3.1, z: 14 },
      { x: 20, y: 3.1, z: -14 },
      { x: -20, y: 3.1, z: -14 },
      { x: 20, y: 3.1, z: 14 },
    ],
  };
}

/** 4. Overgrown Village — Lush village, sunken rocky creek ravine & grand stone-arch bridge */
function buildOvergrown(grid: Uint8Array): LargeMapResult {
  box(grid, -48, -2, -48, 47, -2, 47, 3);
  box(grid, -48, -1, -48, 47, 1, 47, 2);
  box(grid, -42, 2, -42, 41, 2, 41, 1);

  // Carve sunken rocky creek ravine running east-west through middle (z = -5..5)
  for (let x = -42; x <= 41; x++) {
    const meander = Math.round(Math.sin(x * 0.1) * 1.5);
    const zMin = -4 + meander;
    const zMax = 4 + meander;
    box(grid, x, 0, zMin, x, 2, zMax, 0);
    box(grid, x, -1, zMin, x, -1, zMax, 44); // mossy rocky bed
    box(grid, x, 0, zMin + 1, x, 0, zMax - 1, 34); // shallow translucent water
    // Bank step boulders so players can climb out of creek smoothly
    setB(grid, x, 1, zMin, 44);
    setB(grid, x, 1, zMax, 44);
  }

  // Grand central STONE-ARCH bridge (x = -5..5)
  for (let z = -7; z <= 7; z++) {
    const archY = Math.abs(z) <= 2 ? 4 : Math.abs(z) <= 5 ? 3 : 2;
    box(grid, -5, archY, z, 5, archY, z, 44);
    // Mossy stone bridge parapets
    setB(grid, -5, archY + 1, z, 5);
    setB(grid, 5, archY + 1, z, 5);
    if (Math.abs(z) <= 2) {
      setB(grid, -5, archY + 2, z, 13); // warm lantern glow mid-bridge
      setB(grid, 5, archY + 2, z, 13);
    }
    // Arch pillars into water
    if (Math.abs(z) === 5) {
      box(grid, -5, 0, z, 5, 2, z, 44);
    }
  }

  // Side wooden footbridge (east flank x = 23..29)
  for (let z = -7; z <= 7; z++) {
    const py = Math.abs(z) <= 5 ? 3 : 2;
    box(grid, 23, py, z, 28, py, z, 41);
    setB(grid, 23, py + 1, z, 29);
    setB(grid, 28, py + 1, z, 29);
  }
  box(grid, 23, 0, -6, 23, 2, -6, 40);
  box(grid, 28, 0, -6, 28, 2, -6, 40);
  box(grid, 23, 0, 6, 23, 2, 6, 40);
  box(grid, 28, 0, 6, 28, 2, 6, 40);

  // Western stepping-stone culvert / rocky ford (x = -29..-22)
  for (let z = -6; z <= 6; z++) {
    box(grid, -29, 1, z, -23, 1, z, 4);
  }

  // Cobble village lane north-south leading to central arch bridge
  box(grid, -3, 2, -38, 3, 2, -7, 44);
  box(grid, -3, 2, 7, 3, 2, 38, 44);

  // North Bank: Multi-story ruined brick barn w/ hay bales & sniper loft
  box(grid, -24, 3, -30, -8, 10, -14, 26);
  box(grid, -23, 3, -29, -9, 9, -15, 0);
  box(grid, -23, 7, -29, -9, 7, -15, 6); // upper sniper loft
  box(grid, -18, 3, -14, -14, 6, -14, 0); // wide barn doorway
  box(grid, -18, 3, -30, -14, 6, -30, 0);
  box(grid, -19, 8, -14, -13, 9, -14, 0); // loft sniper overlook facing bridge
  box(grid, -24, 10, -30, -8, 10, -14, 45); // overgrown vine roof!
  buildStairRun(grid, -22, 3, -27, 0, 1, 4, 2, 6);
  box(grid, -22, 7, -26, -21, 7, -22, 0);
  box(grid, -12, 3, -28, -10, 4, -26, 43); // hay bales

  // North-East: Mossy concrete ruined house
  box(grid, 10, 3, -28, 28, 7, -14, 22);
  box(grid, 11, 3, -27, 27, 6, -15, 0);
  box(grid, 17, 3, -14, 21, 5, -14, 0);
  box(grid, 10, 3, -22, 10, 5, -19, 0);
  box(grid, 10, 6, -28, 28, 7, -14, 44);
  box(grid, 14, 7, -24, 24, 7, -18, 0); // collapsed roof opening
  setB(grid, 19, 6, -21, 13);

  // South Bank: Gas station garage w/ canopy & voxel car cover
  box(grid, 8, 3, 14, 26, 7, 28, 28);
  box(grid, 9, 3, 15, 25, 6, 27, 0);
  box(grid, 13, 3, 14, 21, 5, 14, 0); // open garage bays facing creek
  box(grid, 8, 7, 14, 26, 7, 28, 22);
  // Forecourt canopy
  box(grid, 8, 6, 8, 24, 6, 13, 28);
  box(grid, 9, 3, 9, 9, 5, 9, 12);
  box(grid, 23, 3, 9, 23, 5, 9, 12);
  buildVoxelCar(grid, 14, 3, 10, false, 38); // red car under canopy
  buildVoxelCar(grid, -14, 3, 16, true, 21); // blue car near south cottages

  // South-West: Overgrown mossy cottages
  box(grid, -28, 3, 16, -16, 7, 28, 44);
  box(grid, -27, 3, 17, -17, 6, 27, 0);
  box(grid, -23, 3, 16, -20, 5, 16, 0);
  box(grid, -16, 3, 21, -16, 5, 24, 0);
  box(grid, -28, 7, 16, -16, 7, 28, 45); // thick mossy vines
  setB(grid, -22, 6, 22, 35);

  // Overgrown oak trees draped across the village
  for (const [tx, tz] of [
    [-34, -24], [-32, -10], [34, -24], [34, -12],
    [-34, 14], [-34, 30], [32, 16], [34, 30],
    [-8, 32], [8, 32], [-6, -34], [6, -34],
  ]) {
    buildOakTree(grid, tx, 3, tz, 4 + (Math.abs(tx) % 2), true);
  }

  addPerimeterCliffs(grid, 44, 2, 45, 'overgrown');

  return {
    rawAlpha: [
      { x: 0, y: 3.1, z: 36 },
      { x: -12, y: 3.1, z: 34 },
      { x: 12, y: 3.1, z: 34 },
      { x: -24, y: 3.1, z: 34 },
      { x: 24, y: 3.1, z: 34 },
      { x: -32, y: 3.1, z: 24 },
    ],
    rawBravo: [
      { x: 0, y: 3.1, z: -36 },
      { x: -12, y: 3.1, z: -34 },
      { x: 12, y: 3.1, z: -34 },
      { x: -24, y: 3.1, z: -34 },
      { x: 24, y: 3.1, z: -34 },
      { x: 32, y: 3.1, z: -24 },
    ],
    rawFfa: [
      { x: 0, y: 3.1, z: 36 },
      { x: 0, y: 3.1, z: -36 },
      { x: -32, y: 3.1, z: -16 },
      { x: 32, y: 3.1, z: 16 },
      { x: -26, y: 3.1, z: 34 },
      { x: 26, y: 3.1, z: -34 },
      { x: -16, y: 3.1, z: 10 },
      { x: 16, y: 3.1, z: -10 },
      { x: 26, y: 4.1, z: 0 },
      { x: -26, y: 2.1, z: 0 },
      { x: 0, y: 5.1, z: 0 },
      { x: 18, y: 3.1, z: 20 },
    ],
    hardpoints: [
      { x: 0.5, z: 0.5, radius: 5.5 },
      { x: -16.5, z: -22.5, radius: 4.8 },
      { x: 17.5, z: 20.5, radius: 4.8 },
    ],
    dropAnchors: [
      { x: 0, y: 5.1, z: 0 },
      { x: 26, y: 4.1, z: 0 },
      { x: -26, y: 2.1, z: 0 },
      { x: -6, y: 3.1, z: -16 },
      { x: 6, y: 3.1, z: 16 },
    ],
  };
}

/** 5. Quarry Mine — Huge multi-tiered excavation pit, dump trucks & steel catwalks */
function buildQuarry(grid: Uint8Array): LargeMapResult {
  box(grid, -48, -2, -48, 47, -2, 47, 3);
  box(grid, -48, -1, -48, 47, -1, 47, 46); // andesite pit floor base

  // Stepped quarry excavation tiers:
  // Center pit floor: y=0 (|x|<=14, |z|<=12)
  // Mid terrace: y=2 (|x|<=27, |z|<=24)
  // Upper rim / sniper cliffs: y=5 (outer border)
  for (let z = -42; z <= 41; z++) {
    for (let x = -42; x <= 41; x++) {
      const ax = Math.abs(x);
      const az = Math.abs(z);
      if (ax <= 14 && az <= 12) {
        setB(grid, x, -1, z, (x + z) % 3 === 0 ? 46 : 4);
      } else if (ax <= 27 && az <= 24) {
        box(grid, x, 0, z, x, 1, z, 3);
        setB(grid, x, 2, z, (ax + az) % 4 === 0 ? 4 : 46);
      } else {
        box(grid, x, 0, z, x, 4, z, 3);
        setB(grid, x, 5, z, (ax + az) % 3 === 0 ? 46 : 4);
      }
    }
  }

  // Smooth 1-block haul ramps connecting Pit (y=0) <-> Mid (y=2) <-> Upper Rim (y=5)
  // East & West Pit-to-Mid ramps
  box(grid, 14, 0, -3, 16, 2, 3, 0);
  box(grid, 14, 0, -3, 14, 0, 3, 4);
  box(grid, 15, 1, -3, 15, 1, 3, 4);
  box(grid, -16, 0, -3, -14, 2, 3, 0);
  box(grid, -14, 0, -3, -14, 0, 3, 4);
  box(grid, -15, 1, -3, -15, 1, 3, 4);
  // North & South Mid-to-Rim ramps
  for (let i = 0; i < 3; i++) {
    box(grid, -3, 2 + i, -24 - i, 3, 2 + i, -24 - i, 4);
    box(grid, -3, 3 + i, -24 - i, 3, 6, -24 - i, 0);
    box(grid, -3, 2 + i, 24 + i, 3, 2 + i, 24 + i, 4);
    box(grid, -3, 3 + i, 24 + i, 3, 6, 24 + i, 0);
  }

  // Massive blocky yellow/black voxel DUMP TRUCKS!
  const buildDumpTruck = (dx: number, dy: number, dz: number) => {
    // 4 giant black wheels
    box(grid, dx, dy, dz, dx + 1, dy + 1, dz + 1, 16);
    box(grid, dx + 4, dy, dz, dx + 5, dy + 1, dz + 1, 16);
    box(grid, dx, dy, dz + 6, dx + 1, dy + 1, dz + 7, 16);
    box(grid, dx + 4, dy, dz + 6, dx + 5, dy + 1, dz + 7, 16);
    // Yellow chassis + armored cab
    box(grid, dx + 1, dy + 1, dz, dx + 4, dy + 1, dz + 7, 39);
    box(grid, dx + 1, dy + 2, dz, dx + 4, dy + 4, dz + 2, 39);
    box(grid, dx + 2, dy + 3, dz, dx + 3, dy + 3, dz, 33); // windshield
    // Huge rock-filled dump bed
    box(grid, dx, dy + 2, dz + 3, dx + 5, dy + 4, dz + 8, 39);
    box(grid, dx + 1, dy + 3, dz + 4, dx + 4, dy + 4, dz + 7, 46); // mined andesite load
    setB(grid, dx + 2, dy + 5, dz + 5, 4);
  };
  buildDumpTruck(-8, 0, -5); // giant dump truck inside pit floor!
  buildDumpTruck(18, 3, 8); // second dump truck on mid terrace!

  // Corrugated metal quarry warehouses on North-West & South-East upper rims
  const buildWarehouse = (x1: number, yBase: number, z1: number, x2: number, z2: number) => {
    box(grid, x1, yBase, z1, x2, yBase + 5, z2, 47);
    box(grid, x1 + 1, yBase, z1 + 1, x2 - 1, yBase + 4, z2 - 1, 0);
    box(grid, x1, yBase + 5, z1, x2, yBase + 5, z2, 23);
    const mx = Math.floor((x1 + x2) * 0.5);
    const mz = Math.floor((z1 + z2) * 0.5);
    box(grid, mx - 2, yBase, z1, mx + 2, yBase + 3, z1, 0);
    box(grid, mx - 2, yBase, z2, mx + 2, yBase + 3, z2, 0);
    box(grid, x1, yBase, mz - 1, x1, yBase + 2, mz + 1, 0);
    box(grid, x2, yBase, mz - 1, x2, yBase + 2, mz + 1, 0);
    setB(grid, mx, yBase + 4, mz, 13);
  };
  buildWarehouse(-36, 6, -38, -18, -26);
  buildWarehouse(18, 6, 26, 36, 38);

  // Elevated steel catwalk / conveyor bridge spanning above the excavation pit!
  box(grid, -27, 6, -2, 27, 6, 2, 23);
  for (let cx = -27; cx <= 27; cx += 3) {
    setB(grid, cx, 7, -2, 32); // steel safety rails
    setB(grid, cx, 7, 2, 32);
  }
  // Support steel truss legs down into pit
  for (const px of [-12, 0, 12]) {
    box(grid, px, 0, -2, px, 5, -2, 23);
    box(grid, px, 0, 2, px, 5, 2, 23);
  }
  setB(grid, 0, 7, -2, 13);
  setB(grid, 0, 7, 2, 13);

  // Stacked wood/mineral crates for mid-terrace & pit cover
  for (const [cx, cy, cz] of [
    [6, 0, 5], [-6, 0, 6], [4, 0, -7],
    [-21, 3, -10], [-21, 3, 12], [21, 3, -12],
    [12, 6, -30], [-12, 6, 30], [28, 6, -4], [-28, 6, 4],
  ]) {
    box(grid, cx, cy, cz, cx + 2, cy + 1, cz + 2, 9);
    setB(grid, cx + 1, cy + 2, cz + 1, 12);
  }

  // Tall rocky quarry cliff wall perimeter
  addPerimeterCliffs(grid, 3, 46, 4, 'none');

  return {
    rawAlpha: [
      { x: 0, y: 6.1, z: 36 },
      { x: -16, y: 6.1, z: 36 },
      { x: 10, y: 6.1, z: 35 },
      { x: -28, y: 6.1, z: 32 },
      { x: 0, y: 3.1, z: 20 },
      { x: -18, y: 3.1, z: 18 },
    ],
    rawBravo: [
      { x: 0, y: 6.1, z: -36 },
      { x: 16, y: 6.1, z: -36 },
      { x: -10, y: 6.1, z: -35 },
      { x: 28, y: 6.1, z: -32 },
      { x: 0, y: 3.1, z: -20 },
      { x: 18, y: 3.1, z: -18 },
    ],
    rawFfa: [
      { x: 0, y: 6.1, z: 36 },
      { x: 0, y: 6.1, z: -36 },
      { x: -34, y: 6.1, z: 0 },
      { x: 34, y: 6.1, z: 0 },
      { x: -24, y: 3.1, z: -16 },
      { x: 24, y: 3.1, z: 16 },
      { x: 24, y: 3.1, z: -16 },
      { x: -24, y: 3.1, z: 16 },
      { x: 0, y: 0.1, z: 6 },
      { x: 8, y: 0.1, z: -6 },
      { x: -12, y: 7.1, z: 0 },
      { x: 12, y: 7.1, z: 0 },
    ],
    hardpoints: [
      { x: 0.5, z: 0.5, radius: 5.5 },
      { x: -20.5, z: -16.5, radius: 4.8 },
      { x: 20.5, z: 16.5, radius: 4.8 },
    ],
    dropAnchors: [
      { x: 4, y: 0.1, z: 2 },
      { x: 0, y: 7.1, z: 0 },
      { x: -20, y: 3.1, z: 6 },
      { x: 20, y: 3.1, z: -6 },
      { x: 0, y: 6.1, z: -28 },
    ],
  };
}

export function generateLargeMapData(
  mapId: MapId,
  grid: Uint8Array
): LargeMapResult | null {
  switch (mapId) {
    case 'crossfire':
      return buildCrossfire(grid);
    case 'estate':
      return buildEstate(grid);
    case 'wasteland':
      return buildWasteland(grid);
    case 'overgrown':
      return buildOvergrown(grid);
    case 'quarry':
      return buildQuarry(grid);
    default:
      return null;
  }
}
