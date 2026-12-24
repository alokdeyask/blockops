import * as THREE from 'three';
import { GraphicsQuality } from '../shared/settings';
import { BlockType } from '../shared/voxelMap';

export interface AtlasInfo {
  texture: THREE.CanvasTexture;
  material: THREE.MeshLambertMaterial | THREE.MeshStandardMaterial;
  emissiveMaterial: THREE.MeshBasicMaterial;
  translucentMaterial: THREE.MeshLambertMaterial;
  cols: number;
  rows: number;
  /** Returns [u0, v0, u1, v1] with half-pixel inset to prevent atlas bleed */
  getFaceUv: (
    blockType: Exclude<BlockType, 0>,
    dir: 'top' | 'bottom' | 'side'
  ) => [number, number, number, number];
  dispose: () => void;
}

const TILE = 32;
const ATLAS_COLS = 8;
const ATLAS_ROWS = 6; // 48 crisp slots (0..39 used)

const TILE_INDEX = {
  grassTop: 0,
  grassSide: 1,
  dirt: 2,
  stone: 3,
  cobble: 4,
  brick: 5,
  plank: 6,
  log: 7,
  leaves: 8,
  crate: 9,
  sandstone: 10,
  sandBrick: 11,
  iron: 12,
  glow: 13,
  snow: 14,
  ice: 15,
  basalt: 16,
  lava: 17,
  neonCyan: 18,
  neonMagenta: 19,
  containerRed: 20,
  containerBlue: 21,
  concrete: 22,
  rustSteel: 23,
  asphalt: 24,
  asphaltStripe: 25,
  redBrick: 26,
  terracottaRoof: 27,
  quartz: 28,
  darkWood: 29,
  containerGreen: 30,
  containerYellow: 31,
  ironBars: 32,
  glass: 33,
  water: 34,
  warmWindow: 35,
  bluePlaster: 36,
  creamPlaster: 37,
  redMetal: 38,
  yellowMetal: 39,
  spruceLog: 40,
  sprucePlank: 41,
  wheat: 42,
  hayBale: 43,
  mossyCobble: 44,
  vineLeaves: 45,
  andesite: 46,
  corrugatedMetal: 47,
} as const;

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function fillPixelNoise(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  rng: () => number,
  palette: string[]
): void {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

export function createVoxelAtlas(
  renderer: THREE.WebGLRenderer,
  quality: GraphicsQuality = 'ultra',
  isPhoneMode = false,
  shaderLevel: 'high' | 'low' = 'high'
): AtlasInfo {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * TILE;
  canvas.height = ATLAS_ROWS * TILE;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const drawTile = (
    slot: number,
    seed: number,
    fn: (ox: number, oy: number, rng: () => number) => void
  ) => {
    const col = slot % ATLAS_COLS;
    const row = Math.floor(slot / ATLAS_COLS);
    fn(col * TILE, row * TILE, seededRand(seed));
  };

  drawTile(TILE_INDEX.grassTop, 101, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#3f7f29', '#4b9132', '#356d22', '#579e3b', '#44872c']);
    ctx.fillStyle = '#65ad46';
    for (let i = 0; i < 28; i++) {
      ctx.fillRect(ox + Math.floor(rng() * 30), oy + Math.floor(rng() * 30), 2, 1);
    }
  });

  drawTile(TILE_INDEX.grassSide, 103, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#6d4c33', '#5c3f29', '#7b563b', '#523824']);
    const greens = ['#3f7f29', '#4b9132', '#356d22', '#579e3b'];
    for (let x = 0; x < TILE; x++) {
      const drop = 4 + Math.floor(rng() * 6);
      for (let y = 0; y < drop; y++) {
        ctx.fillStyle = greens[Math.floor(rng() * greens.length)];
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
      ctx.fillStyle = '#382414';
      ctx.fillRect(ox + x, oy + drop, 1, 1);
    }
  });

  drawTile(TILE_INDEX.dirt, 102, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#6d4c33', '#5c3f29', '#7b563b', '#523824', '#63442c']);
    ctx.fillStyle = '#855f42';
    for (let i = 0; i < 18; i++) {
      ctx.fillRect(ox + Math.floor(rng() * 30), oy + Math.floor(rng() * 30), 2, 2);
    }
  });

  drawTile(TILE_INDEX.stone, 104, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#666b73', '#5c6168', '#737880', '#52575e', '#6c7178']);
    ctx.fillStyle = '#484d54';
    for (let i = 0; i < 16; i++) {
      ctx.fillRect(ox + Math.floor(rng() * 28), oy + Math.floor(rng() * 30), 4, 1);
    }
  });

  drawTile(TILE_INDEX.cobble, 105, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#686d73', '#7a7f87', '#55595f', '#898f96']);
    ctx.fillStyle = '#3d4147';
    for (let y = 0; y < 32; y += 8) ctx.fillRect(ox, oy + y, 32, 2);
    for (let x = 0; x < 32; x += 8) ctx.fillRect(ox + x, oy, 2, 32);
    ctx.fillStyle = '#9aa0a8';
    for (let y = 2; y < 32; y += 8) {
      for (let x = 2; x < 32; x += 8) {
        ctx.fillRect(ox + x, oy + y, 4, 1);
      }
    }
  });

  drawTile(TILE_INDEX.brick, 106, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#7b8088', '#6f747b', '#878c94']);
    ctx.fillStyle = '#44484f';
    ctx.fillRect(ox, oy, 32, 2);
    ctx.fillRect(ox, oy + 15, 32, 2);
    ctx.fillRect(ox + 14, oy, 2, 16);
    ctx.fillRect(ox + 30, oy + 16, 2, 16);
    ctx.fillRect(ox, oy + 16, 2, 16);
    ctx.fillStyle = '#9da3ac';
    ctx.fillRect(ox + 2, oy + 2, 12, 1);
    ctx.fillRect(ox + 16, oy + 2, 16, 1);
    ctx.fillRect(ox + 2, oy + 17, 28, 1);
  });

  drawTile(TILE_INDEX.plank, 107, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#9e7444', '#8f673a', '#ab804d', '#966d3e']);
    ctx.fillStyle = '#634423';
    for (let y = 0; y < 32; y += 8) ctx.fillRect(ox, oy + y, 32, 1);
    ctx.fillStyle = '#b98d58';
    for (let y = 1; y < 32; y += 8) ctx.fillRect(ox, oy + y, 32, 1);
    ctx.fillStyle = '#634423';
    ctx.fillRect(ox + 8, oy, 1, 8);
    ctx.fillRect(ox + 22, oy + 8, 1, 8);
    ctx.fillRect(ox + 12, oy + 16, 1, 8);
    ctx.fillRect(ox + 26, oy + 24, 1, 8);
  });

  drawTile(TILE_INDEX.log, 108, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#5a4028', '#4c3520', '#694b30']);
    for (let x = 2; x < 32; x += 4) {
      ctx.fillStyle = '#362414';
      ctx.fillRect(ox + x, oy, 1, 32);
      ctx.fillStyle = '#735336';
      ctx.fillRect(ox + x + 1, oy, 1, 32);
    }
  });

  drawTile(TILE_INDEX.leaves, 109, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#376e26', '#2b581d', '#478832', '#204415', '#52993b']);
  });

  drawTile(TILE_INDEX.crate, 110, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#8d683b', '#7d5b32', '#9c7544']);
    ctx.fillStyle = '#3b2d1d';
    ctx.fillRect(ox, oy, 32, 4);
    ctx.fillRect(ox, oy + 28, 32, 4);
    ctx.fillRect(ox, oy, 4, 32);
    ctx.fillRect(ox + 28, oy, 4, 32);
    for (let i = 4; i < 28; i++) {
      ctx.fillRect(ox + i, oy + i, 2, 2);
    }
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(ox + 10, oy + 14, 12, 4);
  });

  drawTile(TILE_INDEX.sandstone, 111, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#c9ad73', '#be9f65', '#d4ba82', '#b09156']);
    ctx.fillStyle = '#dec690';
    for (let y = 3; y < 32; y += 7) ctx.fillRect(ox, oy + y, 32, 1);
  });

  drawTile(TILE_INDEX.sandBrick, 112, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#c9af76', '#bca167', '#d4bc84']);
    ctx.fillStyle = '#8f7644';
    ctx.fillRect(ox, oy, 32, 2);
    ctx.fillRect(ox, oy + 15, 32, 2);
    ctx.fillRect(ox + 16, oy, 2, 16);
    ctx.fillRect(ox, oy + 16, 2, 16);
    ctx.fillStyle = '#e6cf9b';
    ctx.fillRect(ox + 2, oy + 2, 14, 1);
    ctx.fillRect(ox + 18, oy + 2, 14, 1);
  });

  drawTile(TILE_INDEX.iron, 113, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#9aa3ad', '#8c96a1', '#aeb7c2', '#b9c2cc']);
    ctx.fillStyle = '#525b66';
    ctx.fillRect(ox, oy, 32, 2);
    ctx.fillRect(ox, oy + 30, 32, 2);
    ctx.fillRect(ox, oy, 2, 32);
    ctx.fillRect(ox + 30, oy, 2, 32);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(ox + 4, oy + 4, 2, 2);
    ctx.fillRect(ox + 26, oy + 4, 2, 2);
    ctx.fillRect(ox + 4, oy + 26, 2, 2);
    ctx.fillRect(ox + 26, oy + 26, 2, 2);
  });

  drawTile(TILE_INDEX.glow, 114, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#fbbf24', '#f59e0b', '#fef08a', '#fcd34d']);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(ox, oy, 32, 2);
    ctx.fillRect(ox, oy + 30, 32, 2);
    ctx.fillRect(ox, oy, 2, 32);
    ctx.fillRect(ox + 30, oy, 2, 32);
  });

  drawTile(TILE_INDEX.snow, 115, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#cbd8e6', '#c0cfe0', '#d7e2ee', '#b5c6da']);
  });

  drawTile(TILE_INDEX.ice, 116, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#52a6e6', '#60b4f0', '#7ac7f8', '#3c8fd6']);
    ctx.fillStyle = '#d8efff';
    ctx.fillRect(ox + 4, oy + 4, 8, 2);
    ctx.fillRect(ox + 6, oy + 6, 4, 2);
    ctx.fillRect(ox + 18, oy + 20, 10, 2);
    ctx.fillRect(ox + 20, oy + 22, 6, 2);
  });

  drawTile(TILE_INDEX.basalt, 117, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#2d282b', '#252023', '#383236', '#1f1b1e']);
    ctx.fillStyle = '#4a3d40';
    ctx.fillRect(ox, oy, 32, 1);
    ctx.fillRect(ox, oy + 16, 32, 1);
    ctx.fillStyle = '#181416';
    for (let i = 0; i < 10; i++) {
      ctx.fillRect(ox + Math.floor(rng() * 28), oy + Math.floor(rng() * 28), 3, 2);
    }
  });

  drawTile(TILE_INDEX.lava, 118, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#ea580c', '#f97316', '#c2410c', '#fb923c', '#facc15']);
    ctx.fillStyle = '#fef08a';
    for (let i = 0; i < 12; i++) {
      ctx.fillRect(ox + Math.floor(rng() * 26), oy + Math.floor(rng() * 28), 5, 2);
    }
    ctx.fillStyle = '#9a3412';
    for (let i = 0; i < 10; i++) {
      ctx.fillRect(ox + Math.floor(rng() * 28), oy + Math.floor(rng() * 28), 4, 3);
    }
  });

  drawTile(TILE_INDEX.neonCyan, 119, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#083344', '#0e7490', '#164e63']);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(ox + 2, oy + 2, 28, 3);
    ctx.fillRect(ox + 2, oy + 27, 28, 3);
    ctx.fillRect(ox + 2, oy + 14, 28, 4);
    ctx.fillStyle = '#cffafe';
    ctx.fillRect(ox + 6, oy + 15, 20, 2);
  });

  drawTile(TILE_INDEX.neonMagenta, 120, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#4a044e', '#701a75', '#3b0764']);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(ox + 2, oy + 2, 28, 3);
    ctx.fillRect(ox + 2, oy + 27, 28, 3);
    ctx.fillRect(ox + 2, oy + 14, 28, 4);
    ctx.fillStyle = '#fae8ff';
    ctx.fillRect(ox + 6, oy + 15, 20, 2);
  });

  drawTile(TILE_INDEX.containerRed, 121, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#b91c1c', '#dc2626', '#991b1b']);
    for (let x = 2; x < 32; x += 6) {
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(ox + x, oy + 2, 2, 28);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ox + x + 2, oy + 2, 1, 28);
    }
    ctx.fillStyle = '#450a0a';
    ctx.fillRect(ox, oy, 32, 2);
    ctx.fillRect(ox, oy + 30, 32, 2);
  });

  drawTile(TILE_INDEX.containerBlue, 122, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#1d4ed8', '#2563eb', '#1e40af']);
    for (let x = 2; x < 32; x += 6) {
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(ox + x, oy + 2, 2, 28);
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(ox + x + 2, oy + 2, 1, 28);
    }
    ctx.fillStyle = '#172554';
    ctx.fillRect(ox, oy, 32, 2);
    ctx.fillRect(ox, oy + 30, 32, 2);
  });

  drawTile(TILE_INDEX.concrete, 123, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#5a6472', '#4f5866', '#677180', '#545d6b']);
    ctx.fillStyle = '#3f4754';
    ctx.fillRect(ox, oy + 15, 32, 1);
    ctx.fillRect(ox + 15, oy, 1, 32);
    ctx.fillStyle = '#788496';
    ctx.fillRect(ox + 2, oy + 2, 12, 1);
  });

  drawTile(TILE_INDEX.rustSteel, 124, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#474e59', '#3e444e', '#525a66', '#6b4432']);
    ctx.fillStyle = '#7c4328';
    for (let i = 0; i < 14; i++) {
      ctx.fillRect(ox + Math.floor(rng() * 28), oy + Math.floor(rng() * 28), 3, 2);
    }
    ctx.fillStyle = '#2c3138';
    ctx.fillRect(ox, oy, 32, 2);
    ctx.fillRect(ox, oy + 30, 32, 2);
    ctx.fillRect(ox, oy, 2, 32);
    ctx.fillRect(ox + 30, oy, 2, 32);
  });

  // === New Minecraft CoD-inspired tiles (24..39) ===
  drawTile(TILE_INDEX.asphalt, 125, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#353a42', '#3d434c', '#2e333a', '#434952']);
    ctx.fillStyle = '#525964';
    for (let i = 0; i < 20; i++) {
      ctx.fillRect(ox + Math.floor(rng() * 31), oy + Math.floor(rng() * 31), 1, 1);
    }
  });

  drawTile(TILE_INDEX.asphaltStripe, 126, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#353a42', '#3d434c', '#2e333a', '#434952']);
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(ox + 13, oy + 2, 6, 12);
    ctx.fillRect(ox + 13, oy + 19, 6, 11);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(ox + 14, oy + 3, 4, 10);
  });

  drawTile(TILE_INDEX.redBrick, 127, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#9e3a2b', '#8d3325', '#b04534', '#7f2d21']);
    ctx.fillStyle = '#c2b5a3';
    for (let y = 0; y < 32; y += 8) ctx.fillRect(ox, oy + y, 32, 2);
    for (let row = 0; row < 4; row++) {
      const shift = row % 2 === 0 ? 0 : 8;
      ctx.fillRect(ox + shift, oy + row * 8, 2, 8);
      ctx.fillRect(ox + shift + 16, oy + row * 8, 2, 8);
    }
    ctx.fillStyle = '#c45845';
    for (let row = 0; row < 4; row++) {
      ctx.fillRect(ox + 2, oy + row * 8 + 2, 12, 1);
    }
  });

  drawTile(TILE_INDEX.terracottaRoof, 128, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#b8552f', '#a64a27', '#c76238', '#964020']);
    for (let y = 0; y < 32; y += 6) {
      ctx.fillStyle = '#7c3217';
      ctx.fillRect(ox, oy + y, 32, 1);
      ctx.fillStyle = '#d47449';
      ctx.fillRect(ox, oy + y + 1, 32, 1);
    }
  });

  drawTile(TILE_INDEX.quartz, 129, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#ebeae4', '#e3e1da', '#f3f2ed', '#dad8cf']);
    ctx.fillStyle = '#d0cec4';
    ctx.fillRect(ox, oy, 32, 1);
    ctx.fillRect(ox, oy + 31, 32, 1);
    ctx.fillRect(ox, oy, 1, 32);
    ctx.fillRect(ox + 31, oy, 1, 32);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 2, oy + 2, 26, 1);
  });

  drawTile(TILE_INDEX.darkWood, 130, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#4e3422', '#422b1c', '#5b3e29', '#3b2517']);
    ctx.fillStyle = '#26170e';
    for (let y = 0; y < 32; y += 8) ctx.fillRect(ox, oy + y, 32, 1);
    ctx.fillStyle = '#684730';
    for (let y = 1; y < 32; y += 8) ctx.fillRect(ox, oy + y, 32, 1);
  });

  drawTile(TILE_INDEX.containerGreen, 131, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#166534', '#15803d', '#14532d']);
    for (let x = 2; x < 32; x += 6) {
      ctx.fillStyle = '#052e16';
      ctx.fillRect(ox + x, oy + 2, 2, 28);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ox + x + 2, oy + 2, 1, 28);
    }
    ctx.fillStyle = '#052e16';
    ctx.fillRect(ox, oy, 32, 2);
    ctx.fillRect(ox, oy + 30, 32, 2);
  });

  drawTile(TILE_INDEX.containerYellow, 132, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#ca8a04', '#eab308', '#a16207']);
    for (let x = 2; x < 32; x += 6) {
      ctx.fillStyle = '#713f12';
      ctx.fillRect(ox + x, oy + 2, 2, 28);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + x + 2, oy + 2, 1, 28);
    }
    ctx.fillStyle = '#422006';
    ctx.fillRect(ox, oy, 32, 2);
    ctx.fillRect(ox, oy + 30, 32, 2);
  });

  drawTile(TILE_INDEX.ironBars, 133, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#334155', '#1e293b', '#475569']);
    ctx.fillStyle = '#64748b';
    for (let x = 2; x < 32; x += 6) ctx.fillRect(ox + x, oy, 2, 32);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ox, oy + 4, 32, 2);
    ctx.fillRect(ox, oy + 26, 32, 2);
  });

  drawTile(TILE_INDEX.glass, 134, (ox, oy) => {
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(ox, oy, 32, 32);
    ctx.fillStyle = '#dbeafe';
    ctx.fillRect(ox + 2, oy + 2, 28, 28);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 5, oy + 5, 4, 12);
    ctx.fillRect(ox + 9, oy + 5, 2, 6);
    ctx.fillRect(ox + 20, oy + 16, 4, 8);
    ctx.fillStyle = '#475569';
    ctx.fillRect(ox, oy, 32, 2);
    ctx.fillRect(ox, oy + 30, 32, 2);
    ctx.fillRect(ox, oy, 2, 32);
    ctx.fillRect(ox + 30, oy, 2, 32);
  });

  drawTile(TILE_INDEX.water, 135, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#0284c7', '#0ea5e9', '#0369a1', '#38bdf8']);
    ctx.fillStyle = '#bae6fd';
    for (let i = 0; i < 8; i++) {
      ctx.fillRect(ox + Math.floor(rng() * 24), oy + Math.floor(rng() * 30), 6, 1);
    }
  });

  drawTile(TILE_INDEX.warmWindow, 136, (ox, oy) => {
    ctx.fillStyle = '#4a321f';
    ctx.fillRect(ox, oy, 32, 32);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(ox + 3, oy + 3, 26, 26);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(ox + 5, oy + 5, 22, 22);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(ox + 8, oy + 8, 16, 16);
    // Window mullion cross
    ctx.fillStyle = '#5c3c22';
    ctx.fillRect(ox + 15, oy + 2, 2, 28);
    ctx.fillRect(ox + 2, oy + 15, 28, 2);
  });

  drawTile(TILE_INDEX.bluePlaster, 137, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#528fb3', '#4982a4', '#5c9bc0', '#447999']);
    ctx.fillStyle = '#dbeafe';
    ctx.fillRect(ox, oy, 32, 2);
    ctx.fillRect(ox, oy + 30, 32, 2);
  });

  drawTile(TILE_INDEX.creamPlaster, 138, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#dfd1b8', '#d6c6aa', '#e7dbc6', '#cbb99b']);
    ctx.fillStyle = '#b9a688';
    ctx.fillRect(ox, oy + 30, 32, 2);
  });

  drawTile(TILE_INDEX.redMetal, 139, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#c82828', '#b91c1c', '#dc2626']);
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(ox, oy, 32, 2);
    ctx.fillRect(ox, oy + 30, 32, 2);
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(ox + 2, oy + 4, 28, 2);
  });

  drawTile(TILE_INDEX.yellowMetal, 140, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#e5b214', '#d4a20d', '#facc15']);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(ox, oy + 20, 32, 4);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(ox + 2, oy + 3, 28, 2);
  });

  // === Large CoD Map Authentic Minecraft Tiles (40..47) ===
  drawTile(TILE_INDEX.spruceLog, 141, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#3b2615', '#2e1c0f', '#472f1c', '#26170b']);
    for (let x = 2; x < 32; x += 5) {
      ctx.fillStyle = '#1c1108';
      ctx.fillRect(ox + x, oy, 1, 32);
      ctx.fillStyle = '#523721';
      ctx.fillRect(ox + x + 1, oy, 1, 32);
    }
  });

  drawTile(TILE_INDEX.sprucePlank, 142, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#6e4d2d', '#614326', '#7b5835', '#583c21']);
    ctx.fillStyle = '#3b2615';
    for (let y = 0; y < 32; y += 8) ctx.fillRect(ox, oy + y, 32, 1);
    ctx.fillStyle = '#87633e';
    for (let y = 1; y < 32; y += 8) ctx.fillRect(ox, oy + y, 32, 1);
    ctx.fillStyle = '#3b2615';
    ctx.fillRect(ox + 12, oy, 1, 8);
    ctx.fillRect(ox + 24, oy + 8, 1, 8);
    ctx.fillRect(ox + 6, oy + 16, 1, 8);
    ctx.fillRect(ox + 18, oy + 24, 1, 8);
  });

  drawTile(TILE_INDEX.wheat, 143, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#c99a26', '#d8ae32', '#b8881e', '#e3bc44']);
    for (let x = 1; x < 32; x += 4) {
      ctx.fillStyle = '#f5d76e';
      ctx.fillRect(ox + x, oy + Math.floor(rng() * 6), 2, 22);
      ctx.fillStyle = '#8c6512';
      ctx.fillRect(ox + x + 2, oy + 8, 1, 24);
    }
  });

  drawTile(TILE_INDEX.hayBale, 144, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#c79f2e', '#d6b13c', '#b38b22', '#e0be4a']);
    for (let y = 2; y < 32; y += 4) {
      ctx.fillStyle = '#8f6d18';
      ctx.fillRect(ox, oy + y, 32, 1);
    }
    // Red twine straps like authentic Minecraft hay bale
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(ox, oy + 8, 32, 3);
    ctx.fillRect(ox, oy + 22, 32, 3);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(ox, oy + 9, 32, 1);
    ctx.fillRect(ox, oy + 23, 32, 1);
  });

  drawTile(TILE_INDEX.mossyCobble, 145, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#686d73', '#7a7f87', '#55595f', '#467032']);
    ctx.fillStyle = '#3d4147';
    for (let y = 0; y < 32; y += 8) ctx.fillRect(ox, oy + y, 32, 2);
    for (let x = 0; x < 32; x += 8) ctx.fillRect(ox + x, oy, 2, 32);
    ctx.fillStyle = '#3f7f29';
    for (let i = 0; i < 22; i++) {
      ctx.fillRect(ox + Math.floor(rng() * 28), oy + Math.floor(rng() * 28), 3, 2);
    }
    ctx.fillStyle = '#5ca63e';
    for (let i = 0; i < 12; i++) {
      ctx.fillRect(ox + Math.floor(rng() * 29), oy + Math.floor(rng() * 29), 2, 2);
    }
  });

  drawTile(TILE_INDEX.vineLeaves, 146, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#2d631e', '#234d17', '#3a7a28', '#1b3d12', '#4c9436']);
    // Hanging darker vine streaks
    for (let x = 2; x < 32; x += 6) {
      const len = 14 + Math.floor(rng() * 18);
      ctx.fillStyle = '#1e4214';
      ctx.fillRect(ox + x, oy, 2, len);
      ctx.fillStyle = '#59ad3d';
      ctx.fillRect(ox + x + 1, oy + 2, 1, Math.max(4, len - 5));
    }
  });

  drawTile(TILE_INDEX.andesite, 147, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#7d8187', '#6c7076', '#8d9299', '#5f6369', '#979ca3']);
    ctx.fillStyle = '#adb2b8';
    for (let i = 0; i < 24; i++) {
      ctx.fillRect(ox + Math.floor(rng() * 30), oy + Math.floor(rng() * 30), 2, 1);
    }
    ctx.fillStyle = '#4c5056';
    for (let i = 0; i < 18; i++) {
      ctx.fillRect(ox + Math.floor(rng() * 30), oy + Math.floor(rng() * 30), 2, 2);
    }
  });

  drawTile(TILE_INDEX.corrugatedMetal, 148, (ox, oy, rng) => {
    fillPixelNoise(ctx, ox, oy, rng, ['#64707d', '#586370', '#707d8b']);
    for (let x = 0; x < 32; x += 4) {
      ctx.fillStyle = '#3f4852';
      ctx.fillRect(ox + x, oy, 1, 32);
      ctx.fillStyle = '#8b99a8';
      ctx.fillRect(ox + x + 1, oy, 1, 32);
    }
    ctx.fillStyle = '#7c4328';
    for (let i = 0; i < 10; i++) {
      ctx.fillRect(ox + Math.floor(rng() * 28), oy + Math.floor(rng() * 28), 3, 2);
    }
    ctx.fillStyle = '#2d343b';
    ctx.fillRect(ox, oy, 32, 2);
    ctx.fillRect(ox, oy + 30, 32, 2);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;

  const useStandard = quality !== 'performance' && shaderLevel === 'high';
  const material = useStandard
    ? new THREE.MeshStandardMaterial({
        map: tex,
        vertexColors: true,
        roughness: 0.78,
        metalness: 0.08,
        envMapIntensity: 0.14,
      })
    : new THREE.MeshLambertMaterial({
        map: tex,
        vertexColors: true,
      });

  const emissiveMaterial = new THREE.MeshBasicMaterial({
    map: tex,
    vertexColors: true,
  });

  const translucentMaterial = new THREE.MeshLambertMaterial({
    map: tex,
    vertexColors: true,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const blockToSlot = (blockType: Exclude<BlockType, 0>, dir: 'top' | 'bottom' | 'side'): number => {
    switch (blockType) {
      case 1:
        return dir === 'top' ? TILE_INDEX.grassTop : dir === 'bottom' ? TILE_INDEX.dirt : TILE_INDEX.grassSide;
      case 2:
        return TILE_INDEX.dirt;
      case 3:
        return TILE_INDEX.stone;
      case 4:
        return TILE_INDEX.cobble;
      case 5:
        return TILE_INDEX.brick;
      case 6:
        return TILE_INDEX.plank;
      case 7:
        return TILE_INDEX.log;
      case 8:
        return TILE_INDEX.leaves;
      case 9:
        return TILE_INDEX.crate;
      case 10:
        return TILE_INDEX.sandstone;
      case 11:
        return TILE_INDEX.sandBrick;
      case 12:
        return TILE_INDEX.iron;
      case 13:
        return TILE_INDEX.glow;
      case 14:
        return TILE_INDEX.snow;
      case 15:
        return TILE_INDEX.ice;
      case 16:
        return TILE_INDEX.basalt;
      case 17:
        return TILE_INDEX.lava;
      case 18:
        return TILE_INDEX.neonCyan;
      case 19:
        return TILE_INDEX.neonMagenta;
      case 20:
        return TILE_INDEX.containerRed;
      case 21:
        return TILE_INDEX.containerBlue;
      case 22:
        return TILE_INDEX.concrete;
      case 23:
        return TILE_INDEX.rustSteel;
      case 24:
        return TILE_INDEX.asphalt;
      case 25:
        return TILE_INDEX.asphaltStripe;
      case 26:
        return TILE_INDEX.redBrick;
      case 27:
        return TILE_INDEX.terracottaRoof;
      case 28:
        return TILE_INDEX.quartz;
      case 29:
        return TILE_INDEX.darkWood;
      case 30:
        return TILE_INDEX.containerGreen;
      case 31:
        return TILE_INDEX.containerYellow;
      case 32:
        return TILE_INDEX.ironBars;
      case 33:
        return TILE_INDEX.glass;
      case 34:
        return TILE_INDEX.water;
      case 35:
        return TILE_INDEX.warmWindow;
      case 36:
        return TILE_INDEX.bluePlaster;
      case 37:
        return TILE_INDEX.creamPlaster;
      case 38:
        return TILE_INDEX.redMetal;
      case 39:
        return TILE_INDEX.yellowMetal;
      case 40:
        return TILE_INDEX.spruceLog;
      case 41:
        return TILE_INDEX.sprucePlank;
      case 42:
        return TILE_INDEX.wheat;
      case 43:
        return TILE_INDEX.hayBale;
      case 44:
        return TILE_INDEX.mossyCobble;
      case 45:
        return TILE_INDEX.vineLeaves;
      case 46:
        return TILE_INDEX.andesite;
      case 47:
        return TILE_INDEX.corrugatedMetal;
    }
  };

  const getFaceUv = (
    blockType: Exclude<BlockType, 0>,
    dir: 'top' | 'bottom' | 'side'
  ): [number, number, number, number] => {
    const slot = blockToSlot(blockType, dir);
    const col = slot % ATLAS_COLS;
    const row = Math.floor(slot / ATLAS_COLS);
    const epsU = 0.5 / canvas.width;
    const epsV = 0.5 / canvas.height;
    const u0 = col / ATLAS_COLS + epsU;
    const u1 = (col + 1) / ATLAS_COLS - epsU;
    const v1 = 1 - row / ATLAS_ROWS - epsV;
    const v0 = 1 - (row + 1) / ATLAS_ROWS + epsV;
    return [u0, v0, u1, v1];
  };

  return {
    texture: tex,
    material,
    emissiveMaterial,
    translucentMaterial,
    cols: ATLAS_COLS,
    rows: ATLAS_ROWS,
    getFaceUv,
    dispose: () => {
      tex.dispose();
      material.dispose();
      emissiveMaterial.dispose();
      translucentMaterial.dispose();
    },
  };
}
