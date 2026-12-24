import * as THREE from 'three';
import { BossType, MobType } from '../shared/types';

export interface MinecraftMobRig {
  root: THREE.Group;
  kind: MobType | BossType;
  isBoss: boolean;
  setShadowsEnabled: (enabled: boolean) => void;
  updateAnimation: (
    dt: number,
    moveSpeed: number,
    hitFlash: boolean,
    fuseRatio?: number,
    attackPulse?: number
  ) => void;
  updateNametag: (label: string, hp: number, maxHp: number) => void;
  dispose: () => void;
}

// Strict official Minecraft block-pixel unit: 16 pixels = 1 block (1.0 world unit)
const PX = 1 / 16;

// Global renderer preferences propagated from VoxelFpsEngine
let _maxAnisotropy = 4;
let _shadowsEnabled = true;

export function configureMinecraftMobRenderer(maxAnisotropy: number, shadowsEnabled: boolean): void {
  _maxAnisotropy = Math.max(1, Math.min(16, Math.floor(maxAnisotropy || 1)));
  _shadowsEnabled = shadowsEnabled;
  for (const tex of _textureCache.values()) {
    tex.anisotropy = _maxAnisotropy;
    tex.needsUpdate = true;
  }
}

// Shared caches so textures & geometries are NEVER recreated per spawned mob
const _textureCache = new Map<string, THREE.CanvasTexture>();
const _geometryCache = new Map<string, THREE.BoxGeometry>();

// Deterministic hash for crisp Minecraft HD resource-pack pixel noise
function pixelHash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * factor)));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

// Creates a cached Minecraft-style CanvasTexture with crisp NearestFilter mag & mipmap min + anisotropy
function buildAtlasTexture(
  key: string,
  texW: number,
  texH: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  pixelScale = 2
): THREE.CanvasTexture {
  const cached = _textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = texW * pixelScale;
  canvas.height = texH * pixelScale;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  draw(ctx, pixelScale);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = _maxAnisotropy;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;

  _textureCache.set(key, tex);
  return tex;
}

// Paint a textured rectangle with subtle Minecraft pixel-pack shading, noise & edge bevel
function paintPixelRect(
  ctx: CanvasRenderingContext2D,
  s: number,
  x: number,
  y: number,
  w: number,
  h: number,
  baseHex: string,
  seed: number,
  opts?: {
    noise?: number;
    edgeShade?: number;
    topLight?: number;
    bottomDark?: number;
    speckleColors?: string[];
    speckleChance?: number;
  }
): void {
  const noise = opts?.noise ?? 0.09;
  const edgeShade = opts?.edgeShade ?? 0.06;
  const topLight = opts?.topLight ?? 0.05;
  const bottomDark = opts?.bottomDark ?? 0.08;
  const speckles = opts?.speckleColors;
  const speckleChance = opts?.speckleChance ?? 0;

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const r = pixelHash(x + px, y + py, seed);
      if (speckles && speckleChance > 0 && r < speckleChance) {
        const idx = Math.floor(pixelHash(x + px + 11, y + py + 7, seed + 5) * speckles.length);
        ctx.fillStyle = speckles[idx];
      } else {
        let factor = 1 + (r - 0.5) * 2 * noise;
        if (edgeShade > 0 && (px === 0 || px === w - 1 || py === 0 || py === h - 1)) {
          factor -= edgeShade * (0.4 + r * 0.6);
        }
        if (topLight > 0 && py === 0) factor += topLight;
        if (bottomDark > 0 && py === h - 1) factor -= bottomDark;
        ctx.fillStyle = shadeHex(baseHex, factor);
      }
      ctx.fillRect((x + px) * s, (y + py) * s, s, s);
    }
  }
}

// Fill one crisp pixel cell (or block) inside a canvas atlas
function pxFill(
  ctx: CanvasRenderingContext2D,
  s: number,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x * s, y * s, w * s, h * s);
}

// Draw a 2D pixel grid matrix onto a canvas region
function paintGrid(
  ctx: CanvasRenderingContext2D,
  s: number,
  ox: number,
  oy: number,
  rows: string[],
  palette: Record<string, string>
): void {
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      const color = palette[ch];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect((ox + c) * s, (oy + r) * s, s, s);
      }
    }
  }
}

// Map one face of a Three.js BoxGeometry to a rect inside an atlas texture
// BoxGeometry face order: 0:+X, 1:-X, 2:+Y, 3:-Y, 4:+Z, 5:-Z
// Because mobs face -Z in this game, face 5 (-Z) is FRONT and face 4 (+Z) is BACK.
function setBoxFaceUV(
  uvAttr: THREE.BufferAttribute,
  faceIdx: number,
  px: number,
  py: number,
  pw: number,
  ph: number,
  texW: number,
  texH: number
): void {
  const eps = 0.03;
  const u0 = (px + eps) / texW;
  const u1 = (px + pw - eps) / texW;
  const vTop = 1 - (py + eps) / texH;
  const vBot = 1 - (py + ph - eps) / texH;
  const base = faceIdx * 4;
  uvAttr.setXY(base + 0, u0, vTop);
  uvAttr.setXY(base + 1, u1, vTop);
  uvAttr.setXY(base + 2, u0, vBot);
  uvAttr.setXY(base + 3, u1, vBot);
}

// Paint all 6 faces of a Minecraft skin box region in standard MC layout:
// top(u+d, v, w, d) | bottom(u+d+w, v, w, d)
// right(u, v+d, d, h) | front(u+d, v+d, w, h) | left(u+d+w, v+d, d, h) | back(u+2d+w, v+d, w, h)
interface BoxUVSpec {
  w: number;
  h: number;
  d: number;
  u: number;
  v: number;
  texW: number;
  texH: number;
}

function getBoxSkinGeo(spec: BoxUVSpec, unitScale = PX): THREE.BoxGeometry {
  const key = `${spec.w}x${spec.h}x${spec.d}@${spec.u},${spec.v}/${spec.texW}x${spec.texH}*${unitScale.toFixed(5)}`;
  const cached = _geometryCache.get(key);
  if (cached) return cached;

  const geo = new THREE.BoxGeometry(spec.w * unitScale, spec.h * unitScale, spec.d * unitScale);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const { w, h, d, u, v, texW, texH } = spec;

  // Mob faces -Z:
  // Mob's Right = +X (face 0) | Mob's Left = -X (face 1)
  // Top = +Y (face 2) | Bottom = -Y (face 3)
  // Back = +Z (face 4) | Front = -Z (face 5)
  setBoxFaceUV(uv, 0, u, v + d, d, h, texW, texH);
  setBoxFaceUV(uv, 5, u + d, v + d, w, h, texW, texH);
  setBoxFaceUV(uv, 1, u + d + w, v + d, d, h, texW, texH);
  setBoxFaceUV(uv, 4, u + d + w + d, v + d, w, h, texW, texH);
  setBoxFaceUV(uv, 2, u + d, v, w, d, texW, texH);
  setBoxFaceUV(uv, 3, u + d + w, v, w, d, texW, texH);

  uv.needsUpdate = true;
  _geometryCache.set(key, geo);
  return geo;
}

function getSolidBoxGeo(wPx: number, hPx: number, dPx: number, unitScale = PX): THREE.BoxGeometry {
  const key = `solid:${wPx}x${hPx}x${dPx}*${unitScale.toFixed(5)}`;
  const cached = _geometryCache.get(key);
  if (cached) return cached;
  const geo = new THREE.BoxGeometry(wPx * unitScale, hPx * unitScale, dPx * unitScale);
  _geometryCache.set(key, geo);
  return geo;
}

// Helper to paint all 6 faces of a Minecraft box region with a shared base tone + edge shading
function paintBoxFaces(
  ctx: CanvasRenderingContext2D,
  s: number,
  spec: BoxUVSpec,
  baseHex: string,
  seed: number,
  opts?: {
    noise?: number;
    edgeShade?: number;
    topColor?: string;
    bottomColor?: string;
    speckleColors?: string[];
    speckleChance?: number;
  }
): {
  top: [number, number];
  bottom: [number, number];
  right: [number, number];
  front: [number, number];
  left: [number, number];
  back: [number, number];
} {
  const { w, h, d, u, v } = spec;
  const top: [number, number] = [u + d, v];
  const bottom: [number, number] = [u + d + w, v];
  const right: [number, number] = [u, v + d];
  const front: [number, number] = [u + d, v + d];
  const left: [number, number] = [u + d + w, v + d];
  const back: [number, number] = [u + d + w + d, v + d];

  paintPixelRect(ctx, s, top[0], top[1], w, d, opts?.topColor ?? shadeHex(baseHex, 1.08), seed + 1, opts);
  paintPixelRect(ctx, s, bottom[0], bottom[1], w, d, opts?.bottomColor ?? shadeHex(baseHex, 0.78), seed + 2, opts);
  paintPixelRect(ctx, s, right[0], right[1], d, h, shadeHex(baseHex, 0.94), seed + 3, opts);
  paintPixelRect(ctx, s, front[0], front[1], w, h, baseHex, seed + 4, opts);
  paintPixelRect(ctx, s, left[0], left[1], d, h, shadeHex(baseHex, 0.94), seed + 5, opts);
  paintPixelRect(ctx, s, back[0], back[1], w, h, shadeHex(baseHex, 0.9), seed + 6, opts);

  return { top, bottom, right, front, left, back };
}

// ============================================================================
// AUTHENTIC 1:1 MINECRAFT SKIN ATLASES (CACHED + EMISSIVE MAPS)
// ============================================================================

interface SkinAtlasBundle {
  map: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

const ZOMBIE_LAYOUT = {
  head: { w: 8, h: 8, d: 8, u: 0, v: 0, texW: 64, texH: 64 },
  torso: { w: 8, h: 12, d: 4, u: 16, v: 16, texW: 64, texH: 64 },
  arm: { w: 4, h: 12, d: 4, u: 40, v: 16, texW: 64, texH: 64 },
  leg: { w: 4, h: 12, d: 4, u: 0, v: 16, texW: 64, texH: 64 },
};

function getZombieAtlas(): SkinAtlasBundle {
  const map = buildAtlasTexture('mob:zombie', 64, 64, (ctx, s) => {
    const skin = '#5e8c3a';
    const skinDark = '#416626';
    const skinLite = '#73a447';
    const hair = '#3c5e25';
    const shirt = '#0e9ab8';
    const shirtDark = '#0b718a';
    const pants = '#383b8c';
    const boot = '#57534e';

    // Head
    const hf = paintBoxFaces(ctx, s, ZOMBIE_LAYOUT.head, skin, 11, {
      noise: 0.1,
      topColor: hair,
      speckleColors: [skinLite, skinDark],
      speckleChance: 0.25,
    });
    // Hair fringe on sides & back
    pxFill(ctx, s, hf.front[0], hf.front[1], 8, 2, hair);
    pxFill(ctx, s, hf.front[0], hf.front[1] + 2, 1, 1, hair);
    pxFill(ctx, s, hf.front[0] + 7, hf.front[1] + 2, 1, 1, hair);
    pxFill(ctx, s, hf.right[0], hf.right[1], 8, 2, hair);
    pxFill(ctx, s, hf.left[0], hf.left[1], 8, 2, hair);
    pxFill(ctx, s, hf.back[0], hf.back[1], 8, 3, hair);
    // Authentic zombie eyes & shaded mouth
    paintGrid(ctx, s, hf.front[0], hf.front[1] + 3, [
      '.##..##.',
      '.ee..ee.',
      '...nn...',
      '..mmmm..',
      '.mssssm.',
    ], {
      '#': '#243818',
      e: '#121a0d',
      n: '#3c5e25',
      m: '#365222',
      s: '#4c732e',
    });

    // Torso (teal cyan shirt with torn collar & folded shading)
    const tf = paintBoxFaces(ctx, s, ZOMBIE_LAYOUT.torso, shirt, 21, {
      noise: 0.08,
      speckleColors: [shirtDark, '#1cb4d0'],
      speckleChance: 0.18,
    });
    // V-neck collar showing olive skin
    paintGrid(ctx, s, tf.front[0] + 2, tf.front[1], [
      'ssss',
      '.ss.',
    ], { s: skin });
    // Torn dirty hem at bottom
    pxFill(ctx, s, tf.front[0] + 1, tf.front[1] + 11, 2, 1, '#314e4a');
    pxFill(ctx, s, tf.front[0] + 5, tf.front[1] + 11, 3, 1, shirtDark);
    pxFill(ctx, s, tf.back[0] + 2, tf.back[1] + 10, 3, 2, shirtDark);

    // Arms (teal sleeve top 4px + olive zombie skin lower 8px)
    const af = paintBoxFaces(ctx, s, ZOMBIE_LAYOUT.arm, skin, 31, {
      noise: 0.09,
      speckleColors: [skinLite, skinDark],
      speckleChance: 0.22,
    });
    paintPixelRect(ctx, s, af.top[0], af.top[1], 4, 4, shirt, 32);
    paintPixelRect(ctx, s, af.front[0], af.front[1], 4, 4, shirt, 33);
    paintPixelRect(ctx, s, af.right[0], af.right[1], 4, 4, shirtDark, 34);
    paintPixelRect(ctx, s, af.left[0], af.left[1], 4, 4, shirtDark, 35);
    paintPixelRect(ctx, s, af.back[0], af.back[1], 4, 4, shirtDark, 36);
    // Darker knuckles/hands
    pxFill(ctx, s, af.bottom[0], af.bottom[1], 4, 4, skinDark);

    // Legs (dark blue pants + worn boots at bottom 2px)
    const lf = paintBoxFaces(ctx, s, ZOMBIE_LAYOUT.leg, pants, 41, {
      noise: 0.09,
      speckleColors: ['#282a6b', '#4448a3'],
      speckleChance: 0.2,
    });
    pxFill(ctx, s, lf.front[0], lf.front[1] + 10, 4, 2, boot);
    pxFill(ctx, s, lf.right[0], lf.right[1] + 10, 4, 2, boot);
    pxFill(ctx, s, lf.left[0], lf.left[1] + 10, 4, 2, boot);
    pxFill(ctx, s, lf.back[0], lf.back[1] + 10, 4, 2, boot);
    pxFill(ctx, s, lf.bottom[0], lf.bottom[1], 4, 4, '#292524');
    // Subtle torn knee stain
    pxFill(ctx, s, lf.front[0] + 1, lf.front[1] + 5, 2, 1, '#262969');
  });
  return { map };
}

const SKELETON_LAYOUT = {
  head: { w: 8, h: 8, d: 8, u: 0, v: 0, texW: 64, texH: 32 },
  torso: { w: 8, h: 12, d: 4, u: 16, v: 16, texW: 64, texH: 32 },
  limb: { w: 2, h: 12, d: 2, u: 40, v: 16, texW: 64, texH: 32 },
};

function getSkeletonAtlas(): SkinAtlasBundle {
  const map = buildAtlasTexture('mob:skeleton', 64, 32, (ctx, s) => {
    const bone = '#d6d6d6';
    const boneLite = '#ececec';
    const boneDark = '#a1a1aa';
    const cavity = '#1e1f24';
    const innerRib = '#2d3138';

    const hf = paintBoxFaces(ctx, s, SKELETON_LAYOUT.head, bone, 51, {
      noise: 0.08,
      speckleColors: [boneLite, boneDark],
      speckleChance: 0.25,
    });
    // Authentic Minecraft skull face: hollow dark eyes, nose cavity, wide grim frown
    paintGrid(ctx, s, hf.front[0], hf.front[1] + 4, [
      '.EE..EE.',
      '...NN...',
      '.MMMMMM.',
      '.m.m.m..',
    ], {
      E: cavity,
      N: '#3f3f46',
      M: cavity,
      m: '#71717a',
    });
    // Subtle brow ridge & cheek cracks
    pxFill(ctx, s, hf.front[0] + 1, hf.front[1] + 3, 2, 1, boneLite);
    pxFill(ctx, s, hf.front[0] + 5, hf.front[1] + 3, 2, 1, boneLite);

    // Ribcage-painted torso
    const tf = paintBoxFaces(ctx, s, SKELETON_LAYOUT.torso, bone, 61, {
      noise: 0.06,
      speckleColors: [boneLite, boneDark],
      speckleChance: 0.2,
    });
    const ribPattern = [
      'BBBBBBBB',
      'B..BB..B',
      'BBBBBBBB',
      'B..BB..B',
      'BBBBBBBB',
      'B..BB..B',
      'BB.BB.BB',
      '...BB...',
      '...BB...',
      'BBBBBBBB',
      'BB....BB',
      'BBBBBBBB',
    ];
    paintGrid(ctx, s, tf.front[0], tf.front[1], ribPattern, { B: boneLite, '.': innerRib });
    paintGrid(ctx, s, tf.back[0], tf.back[1], ribPattern, { B: bone, '.': innerRib });
    // Rib gaps on sides
    for (let y = 1; y <= 6; y += 2) {
      pxFill(ctx, s, tf.right[0] + 1, tf.right[1] + y, 2, 1, innerRib);
      pxFill(ctx, s, tf.left[0] + 1, tf.left[1] + y, 2, 1, innerRib);
    }

    // Thin 2x12x2 bone limbs
    paintBoxFaces(ctx, s, SKELETON_LAYOUT.limb, bone, 71, {
      noise: 0.09,
      speckleColors: [boneLite, boneDark],
      speckleChance: 0.28,
    });
  });
  return { map };
}

const CREEPER_LAYOUT = {
  head: { w: 8, h: 8, d: 8, u: 0, v: 0, texW: 64, texH: 32 },
  torso: { w: 8, h: 12, d: 4, u: 16, v: 16, texW: 64, texH: 32 },
  foot: { w: 4, h: 6, d: 4, u: 0, v: 16, texW: 64, texH: 32 },
};

function getCreeperAtlas(): SkinAtlasBundle {
  const map = buildAtlasTexture('mob:creeper', 64, 32, (ctx, s) => {
    const base = '#44c13f';
    const mossPalette = ['#2d9228', '#55d84f', '#72e36b', '#1e6e1b', '#9ce694', '#38ab33'];

    const hf = paintBoxFaces(ctx, s, CREEPER_LAYOUT.head, base, 81, {
      noise: 0.14,
      speckleColors: mossPalette,
      speckleChance: 0.55,
    });
    // Exact official 8x8 Minecraft Creeper face matrix
    paintGrid(ctx, s, hf.front[0], hf.front[1], [
      '........',
      '........',
      '.##..##.',
      '.##..##.',
      '...##...',
      '..####..',
      '..####..',
      '..#..#..',
    ], { '#': '#0c120b' });
    // Tiny dark green rim inside face for HD depth
    pxFill(ctx, s, hf.front[0] + 1, hf.front[1] + 1, 2, 1, '#266d22');
    pxFill(ctx, s, hf.front[0] + 5, hf.front[1] + 1, 2, 1, '#266d22');

    paintBoxFaces(ctx, s, CREEPER_LAYOUT.torso, base, 82, {
      noise: 0.14,
      speckleColors: mossPalette,
      speckleChance: 0.55,
    });
    const ff = paintBoxFaces(ctx, s, CREEPER_LAYOUT.foot, base, 83, {
      noise: 0.14,
      speckleColors: mossPalette,
      speckleChance: 0.55,
    });
    // Authentic dark toenail notches at bottom of creeper feet
    pxFill(ctx, s, ff.front[0] + 1, ff.front[1] + 5, 1, 1, '#111d10');
    pxFill(ctx, s, ff.front[0] + 3, ff.front[1] + 5, 1, 1, '#111d10');
    pxFill(ctx, s, ff.back[0] + 1, ff.back[1] + 5, 1, 1, '#111d10');
    pxFill(ctx, s, ff.back[0] + 3, ff.back[1] + 5, 1, 1, '#111d10');
  });
  return { map };
}

const SPIDER_LAYOUT = {
  head: { w: 8, h: 8, d: 8, u: 32, v: 4, texW: 64, texH: 32 },
  thorax: { w: 6, h: 6, d: 6, u: 0, v: 0, texW: 64, texH: 32 },
  abdomen: { w: 12, h: 8, d: 12, u: 0, v: 12, texW: 64, texH: 32 },
  leg: { w: 12, h: 2, d: 2, u: 18, v: 0, texW: 64, texH: 32 },
};

function getSpiderAtlas(): SkinAtlasBundle {
  const map = buildAtlasTexture('mob:spider', 64, 32, (ctx, s) => {
    const chitin = '#2a2422';
    const speckles = ['#1a1615', '#3d332f', '#4a3a35', '#151212'];

    const hf = paintBoxFaces(ctx, s, SPIDER_LAYOUT.head, chitin, 91, {
      noise: 0.12,
      speckleColors: speckles,
      speckleChance: 0.45,
    });
    // Exact 8 red spider eyes + mandibles on front face
    paintGrid(ctx, s, hf.front[0], hf.front[1] + 3, [
      '.rr..rr.',
      'rr.rr.rr',
      '........',
      '.m.mm.m.',
      '..m..m..',
    ], {
      r: '#ff2b2b',
      m: '#120e0e',
    });

    paintBoxFaces(ctx, s, SPIDER_LAYOUT.thorax, '#332c2a', 92, {
      noise: 0.12,
      speckleColors: speckles,
      speckleChance: 0.4,
    });

    const af = paintBoxFaces(ctx, s, SPIDER_LAYOUT.abdomen, '#26201f', 93, {
      noise: 0.14,
      speckleColors: speckles,
      speckleChance: 0.5,
    });
    // Subtle dark-reddish chitin chevron ridge on abdomen top
    pxFill(ctx, s, af.top[0] + 4, af.top[1] + 2, 4, 2, '#3d2825');
    pxFill(ctx, s, af.top[0] + 3, af.top[1] + 5, 6, 2, '#382522');
    pxFill(ctx, s, af.top[0] + 4, af.top[1] + 8, 4, 2, '#301f1d');

    paintBoxFaces(ctx, s, SPIDER_LAYOUT.leg, '#2f2725', 94, {
      noise: 0.15,
      speckleColors: ['#1b1615', '#4c3f39', '#6b5548'],
      speckleChance: 0.35,
    });
  });

  const emissiveMap = buildAtlasTexture('mob:spider:em', 64, 32, (ctx, s) => {
    const { w, h, d, u, v } = SPIDER_LAYOUT.head;
    const fx = u + d;
    const fy = v + d;
    paintGrid(ctx, s, fx, fy + 3, [
      '.RR..RR.',
      'rr.rr.rr',
    ], {
      R: '#ff3b30',
      r: '#ff1f1f',
    });
  });

  return { map, emissiveMap };
}

const ENDERMAN_LAYOUT = {
  head: { w: 8, h: 8, d: 8, u: 0, v: 0, texW: 64, texH: 32 },
  jaw: { w: 8, h: 8, d: 8, u: 32, v: 0, texW: 64, texH: 32 },
  torso: { w: 8, h: 12, d: 4, u: 32, v: 16, texW: 64, texH: 32 },
  limb: { w: 2, h: 16, d: 2, u: 56, v: 0, texW: 64, texH: 32 },
};

function getEndermanAtlas(sovereign = false): SkinAtlasBundle {
  const key = sovereign ? 'mob:enderman_sov' : 'mob:enderman';
  const map = buildAtlasTexture(key, 64, 32, (ctx, s) => {
    const base = sovereign ? '#0d0917' : '#121216';
    const speckles = sovereign
      ? ['#07040e', '#1f113a', '#2e1654', '#160d29']
      : ['#09090c', '#1e1c26', '#2a2436', '#16161c'];

    const hf = paintBoxFaces(ctx, s, ENDERMAN_LAYOUT.head, base, 101, {
      noise: 0.14,
      speckleColors: speckles,
      speckleChance: 0.45,
    });
    // Iconic horizontal magenta-purple eyes with white-pink pupil centers
    pxFill(ctx, s, hf.front[0], hf.front[1] + 4, 3, 1, '#df6bff');
    pxFill(ctx, s, hf.front[0] + 1, hf.front[1] + 4, 1, 1, '#fbe8ff');
    pxFill(ctx, s, hf.front[0] + 5, hf.front[1] + 4, 3, 1, '#df6bff');
    pxFill(ctx, s, hf.front[0] + 6, hf.front[1] + 4, 1, 1, '#fbe8ff');

    // Inner jaw/head (revealed when aggravated / screaming!)
    const jf = paintBoxFaces(ctx, s, ENDERMAN_LAYOUT.jaw, '#0b0910', 102, {
      noise: 0.1,
      speckleColors: speckles,
      speckleChance: 0.35,
    });
    pxFill(ctx, s, jf.front[0] + 1, jf.front[1] + 2, 6, 4, '#240b38');
    pxFill(ctx, s, jf.top[0] + 1, jf.top[1] + 1, 6, 6, '#3b0764');

    paintBoxFaces(ctx, s, ENDERMAN_LAYOUT.torso, base, 103, {
      noise: 0.14,
      speckleColors: speckles,
      speckleChance: 0.45,
    });
    if (sovereign) {
      // Subtle amethyst armor trim across sovereign's chest
      const tf = { x: ENDERMAN_LAYOUT.torso.u + ENDERMAN_LAYOUT.torso.d, y: ENDERMAN_LAYOUT.torso.v + ENDERMAN_LAYOUT.torso.d };
      pxFill(ctx, s, tf.x + 2, tf.y + 1, 4, 2, '#9333ea');
      pxFill(ctx, s, tf.x + 3, tf.y + 3, 2, 4, '#a855f7');
    }

    paintBoxFaces(ctx, s, ENDERMAN_LAYOUT.limb, base, 104, {
      noise: 0.14,
      speckleColors: speckles,
      speckleChance: 0.4,
    });
  });

  const emissiveMap = buildAtlasTexture(`${key}:em`, 64, 32, (ctx, s) => {
    const fx = ENDERMAN_LAYOUT.head.u + ENDERMAN_LAYOUT.head.d;
    const fy = ENDERMAN_LAYOUT.head.v + ENDERMAN_LAYOUT.head.d;
    pxFill(ctx, s, fx, fy + 4, 3, 1, '#e879f9');
    pxFill(ctx, s, fx + 1, fy + 4, 1, 1, '#ffffff');
    pxFill(ctx, s, fx + 5, fy + 4, 3, 1, '#e879f9');
    pxFill(ctx, s, fx + 6, fy + 4, 1, 1, '#ffffff');
    // Glowing violet throat inside hinged screaming jaw
    const jx = ENDERMAN_LAYOUT.jaw.u + ENDERMAN_LAYOUT.jaw.d;
    const jy = ENDERMAN_LAYOUT.jaw.v + ENDERMAN_LAYOUT.jaw.d;
    pxFill(ctx, s, jx + 2, jy + 3, 4, 2, '#a855f7');
    if (sovereign) {
      const tx = ENDERMAN_LAYOUT.torso.u + ENDERMAN_LAYOUT.torso.d;
      const ty = ENDERMAN_LAYOUT.torso.v + ENDERMAN_LAYOUT.torso.d;
      pxFill(ctx, s, tx + 3, ty + 2, 2, 3, '#c084fc');
    }
  });

  return { map, emissiveMap };
}

const VILLAGER_LAYOUT = {
  head: { w: 8, h: 10, d: 8, u: 0, v: 0, texW: 64, texH: 64 },
  torso: { w: 8, h: 12, d: 4, u: 16, v: 20, texW: 64, texH: 64 },
  robe: { w: 8, h: 18, d: 6, u: 0, v: 38, texW: 64, texH: 64 },
  arm: { w: 4, h: 12, d: 4, u: 40, v: 20, texW: 64, texH: 64 },
  leg: { w: 4, h: 12, d: 4, u: 0, v: 22, texW: 64, texH: 64 },
};

function getWitchAtlas(): SkinAtlasBundle {
  const map = buildAtlasTexture('mob:witch', 64, 64, (ctx, s) => {
    const skin = '#c9a684';
    const robe = '#4a236b';
    const robeDark = '#2f1545';
    const trim = '#5c9e31';

    const hf = paintBoxFaces(ctx, s, VILLAGER_LAYOUT.head, skin, 111, {
      noise: 0.08,
      speckleColors: ['#b89270', '#d6b696'],
      speckleChance: 0.25,
    });
    // Villager stern unibrow & glowing green witch eyes
    paintGrid(ctx, s, hf.front[0], hf.front[1] + 4, [
      '.bbbbbb.',
      '.wg..gw.',
      '........',
      '..mmmm..',
    ], {
      b: '#2d241e',
      w: '#f5f5f4',
      g: '#15803d',
      m: '#6b4f3a',
    });
    // Subtle dark collar hair behind head
    pxFill(ctx, s, hf.back[0], hf.back[1], 8, 6, '#3b2416');

    paintBoxFaces(ctx, s, VILLAGER_LAYOUT.torso, robe, 112, {
      noise: 0.1,
      speckleColors: [robeDark, '#622e8c'],
      speckleChance: 0.28,
    });
    const rf = paintBoxFaces(ctx, s, VILLAGER_LAYOUT.robe, robe, 113, {
      noise: 0.1,
      speckleColors: [robeDark, '#5e2c87', '#3d1c59'],
      speckleChance: 0.3,
    });
    // Gold-trimmed sash & buttons down front of witch robe
    pxFill(ctx, s, rf.front[0] + 3, rf.front[1], 2, 18, robeDark);
    pxFill(ctx, s, rf.front[0] + 3, rf.front[1] + 2, 2, 1, trim);
    pxFill(ctx, s, rf.front[0] + 3, rf.front[1] + 6, 2, 1, '#a855f7');
    pxFill(ctx, s, rf.front[0] + 3, rf.front[1] + 10, 2, 1, '#a855f7');

    paintBoxFaces(ctx, s, VILLAGER_LAYOUT.arm, robe, 114, {
      noise: 0.1,
      speckleColors: [robeDark, '#5e2c87'],
      speckleChance: 0.25,
    });
    paintBoxFaces(ctx, s, VILLAGER_LAYOUT.leg, '#262129', 115, { noise: 0.08 });
  });
  return { map };
}

function getPillagerAtlas(): SkinAtlasBundle {
  const map = buildAtlasTexture('mob:pillager', 64, 64, (ctx, s) => {
    const skin = '#959d99';
    const coat = '#433834';
    const armor = '#2d333b';
    const crimson = '#8c2323';

    const hf = paintBoxFaces(ctx, s, VILLAGER_LAYOUT.head, skin, 121, {
      noise: 0.09,
      speckleColors: ['#7f8783', '#a9b2ad'],
      speckleChance: 0.25,
    });
    // Fierce illager angled brow & slate eyes
    paintGrid(ctx, s, hf.front[0], hf.front[1] + 3, [
      '.b....b.',
      '.bbbbbb.',
      '.wg..gw.',
      '........',
      '..mmmm..',
    ], {
      b: '#1d1c1a',
      w: '#e2e8f0',
      g: '#166534',
      m: '#4b5563',
    });

    const tf = paintBoxFaces(ctx, s, VILLAGER_LAYOUT.torso, coat, 122, {
      noise: 0.1,
      speckleColors: [armor, '#524540', '#26211f'],
      speckleChance: 0.3,
    });
    // Crimson shoulder sash + brass buckle belt
    pxFill(ctx, s, tf.front[0] + 1, tf.front[1], 2, 12, crimson);
    pxFill(ctx, s, tf.front[0], tf.front[1] + 9, 8, 2, '#1f2329');
    pxFill(ctx, s, tf.front[0] + 3, tf.front[1] + 9, 2, 2, '#ca8a04');

    const af = paintBoxFaces(ctx, s, VILLAGER_LAYOUT.arm, armor, 123, {
      noise: 0.1,
      speckleColors: ['#1f242b', '#414954'],
      speckleChance: 0.28,
    });
    pxFill(ctx, s, af.front[0], af.front[1] + 9, 4, 3, skin);
    pxFill(ctx, s, af.bottom[0], af.bottom[1], 4, 4, '#7a827e');

    const lf = paintBoxFaces(ctx, s, VILLAGER_LAYOUT.leg, '#2c2f36', 124, {
      noise: 0.09,
      speckleColors: ['#1f2228', '#3c414a'],
      speckleChance: 0.25,
    });
    pxFill(ctx, s, lf.front[0], lf.front[1] + 8, 4, 4, '#1b1a1c');
    pxFill(ctx, s, lf.back[0], lf.back[1] + 8, 4, 4, '#1b1a1c');
  });
  return { map };
}

// ---- Boss Skin Atlases ----

const RAVAGER_LAYOUT = {
  body: { w: 16, h: 14, d: 20, u: 0, v: 0, texW: 128, texH: 64 },
  head: { w: 16, h: 16, d: 14, u: 0, v: 34, texW: 128, texH: 64 },
  leg: { w: 6, h: 12, d: 6, u: 72, v: 0, texW: 128, texH: 64 },
};

function getRavagerAtlas(): SkinAtlasBundle {
  const map = buildAtlasTexture('boss:ravager', 128, 64, (ctx, s) => {
    const stone = '#525861';
    const speckles = ['#3d424a', '#666d78', '#2f333a', '#787f8a'];
    const saddle = '#5c3c28';

    const bf = paintBoxFaces(ctx, s, RAVAGER_LAYOUT.body, stone, 201, {
      noise: 0.12,
      speckleColors: speckles,
      speckleChance: 0.4,
    });
    // Leather saddle strap + iron rivets over ravager's back
    pxFill(ctx, s, bf.top[0], bf.top[1] + 5, 16, 10, saddle);
    pxFill(ctx, s, bf.top[0] + 2, bf.top[1] + 5, 12, 1, '#9ca3af');
    pxFill(ctx, s, bf.top[0] + 2, bf.top[1] + 14, 12, 1, '#9ca3af');
    pxFill(ctx, s, bf.right[0] + 5, bf.right[1], 10, 8, saddle);
    pxFill(ctx, s, bf.left[0] + 5, bf.left[1], 10, 8, saddle);

    const hf = paintBoxFaces(ctx, s, RAVAGER_LAYOUT.head, '#5b616b', 202, {
      noise: 0.11,
      speckleColors: speckles,
      speckleChance: 0.38,
    });
    // Heavy iron brow ridge, fierce eyes, broad snout nostrils
    pxFill(ctx, s, hf.front[0] + 1, hf.front[1] + 3, 14, 2, '#2d3238');
    pxFill(ctx, s, hf.front[0] + 2, hf.front[1] + 5, 3, 2, '#facc15');
    pxFill(ctx, s, hf.front[0] + 11, hf.front[1] + 5, 3, 2, '#facc15');
    pxFill(ctx, s, hf.front[0] + 4, hf.front[1] + 8, 8, 6, '#393e46');
    pxFill(ctx, s, hf.front[0] + 5, hf.front[1] + 10, 2, 2, '#181a1f');
    pxFill(ctx, s, hf.front[0] + 9, hf.front[1] + 10, 2, 2, '#181a1f');

    const lf = paintBoxFaces(ctx, s, RAVAGER_LAYOUT.leg, '#484e57', 203, {
      noise: 0.12,
      speckleColors: speckles,
      speckleChance: 0.35,
    });
    // Armored stone hooves
    pxFill(ctx, s, lf.front[0], lf.front[1] + 9, 6, 3, '#272a30');
    pxFill(ctx, s, lf.right[0], lf.right[1] + 9, 6, 3, '#272a30');
    pxFill(ctx, s, lf.left[0], lf.left[1] + 9, 6, 3, '#272a30');
    pxFill(ctx, s, lf.back[0], lf.back[1] + 9, 6, 3, '#272a30');
  });

  const emissiveMap = buildAtlasTexture('boss:ravager:em', 128, 64, (ctx, s) => {
    const fx = RAVAGER_LAYOUT.head.u + RAVAGER_LAYOUT.head.d;
    const fy = RAVAGER_LAYOUT.head.v + RAVAGER_LAYOUT.head.d;
    pxFill(ctx, s, fx + 2, fy + 5, 3, 2, '#fbbf24');
    pxFill(ctx, s, fx + 11, fy + 5, 3, 2, '#fbbf24');
  });

  return { map, emissiveMap };
}

const WITHER_SKEL_LAYOUT = {
  head: { w: 8, h: 8, d: 8, u: 0, v: 0, texW: 64, texH: 32 },
  torso: { w: 8, h: 12, d: 4, u: 16, v: 16, texW: 64, texH: 32 },
  limb: { w: 2, h: 12, d: 2, u: 40, v: 16, texW: 64, texH: 32 },
};

function getWitherSkeletonAtlas(): SkinAtlasBundle {
  const map = buildAtlasTexture('boss:wither_skeleton', 64, 32, (ctx, s) => {
    const bone = '#282a30';
    const boneLite = '#3f434d';
    const boneDark = '#14161a';

    const hf = paintBoxFaces(ctx, s, WITHER_SKEL_LAYOUT.head, bone, 211, {
      noise: 0.1,
      speckleColors: [boneLite, boneDark],
      speckleChance: 0.35,
    });
    paintGrid(ctx, s, hf.front[0], hf.front[1] + 4, [
      '.EE..EE.',
      '...NN...',
      '.MMMMMM.',
      '.m.m.m..',
    ], {
      E: '#08090c',
      N: '#0e1014',
      M: '#08090c',
      m: '#525866',
    });

    const tf = paintBoxFaces(ctx, s, WITHER_SKEL_LAYOUT.torso, bone, 212, {
      noise: 0.09,
      speckleColors: [boneLite, boneDark],
      speckleChance: 0.3,
    });
    const ribPattern = [
      'BBBBBBBB',
      'B..BB..B',
      'BBBBBBBB',
      'B..BB..B',
      'BBBBBBBB',
      'B..BB..B',
      'BB.BB.BB',
      '...BB...',
      '...BB...',
      'BBBBBBBB',
      'BB....BB',
      'BBBBBBBB',
    ];
    paintGrid(ctx, s, tf.front[0], tf.front[1], ribPattern, { B: boneLite, '.': '#0a0b0f' });
    paintGrid(ctx, s, tf.back[0], tf.back[1], ribPattern, { B: bone, '.': '#0a0b0f' });

    paintBoxFaces(ctx, s, WITHER_SKEL_LAYOUT.limb, bone, 213, {
      noise: 0.12,
      speckleColors: [boneLite, boneDark],
      speckleChance: 0.35,
    });
  });

  const emissiveMap = buildAtlasTexture('boss:wither_skeleton:em', 64, 32, (ctx, s) => {
    const fx = WITHER_SKEL_LAYOUT.head.u + WITHER_SKEL_LAYOUT.head.d;
    const fy = WITHER_SKEL_LAYOUT.head.v + WITHER_SKEL_LAYOUT.head.d;
    // Subtle smoldering violet-amber eye glints inside dark Wither Skeleton sockets
    pxFill(ctx, s, fx + 1, fy + 4, 2, 1, '#a855f7');
    pxFill(ctx, s, fx + 5, fy + 4, 2, 1, '#a855f7');
  });

  return { map, emissiveMap };
}

const WITHER_LAYOUT = {
  skull: { w: 8, h: 8, d: 8, u: 0, v: 0, texW: 64, texH: 64 },
  bar: { w: 20, h: 3, d: 3, u: 0, v: 18, texW: 64, texH: 64 },
  spine: { w: 3, h: 12, d: 3, u: 0, v: 26, texW: 64, texH: 64 },
};

function getWitherAtlas(): SkinAtlasBundle {
  const map = buildAtlasTexture('boss:wither', 64, 64, (ctx, s) => {
    const obsidian = '#1f222a';
    const speckles = ['#0f1116', '#323742', '#474e5e', '#171a21'];

    const sf = paintBoxFaces(ctx, s, WITHER_LAYOUT.skull, obsidian, 221, {
      noise: 0.12,
      speckleColors: speckles,
      speckleChance: 0.4,
    });
    // Authentic Wither glowing pale-blue eyes & skeletal grimace
    paintGrid(ctx, s, sf.front[0], sf.front[1] + 3, [
      '.EE..EE.',
      '.bb..bb.',
      '...nn...',
      '.mmmmmm.',
      '..m..m..',
    ], {
      E: '#bfe9ff',
      b: '#7dd3fc',
      n: '#0a0d12',
      m: '#0c1017',
    });

    paintBoxFaces(ctx, s, WITHER_LAYOUT.bar, '#252933', 222, {
      noise: 0.12,
      speckleColors: speckles,
      speckleChance: 0.45,
    });
    paintBoxFaces(ctx, s, WITHER_LAYOUT.spine, '#252933', 223, {
      noise: 0.12,
      speckleColors: speckles,
      speckleChance: 0.45,
    });
  });

  const emissiveMap = buildAtlasTexture('boss:wither:em', 64, 64, (ctx, s) => {
    const fx = WITHER_LAYOUT.skull.u + WITHER_LAYOUT.skull.d;
    const fy = WITHER_LAYOUT.skull.v + WITHER_LAYOUT.skull.d;
    pxFill(ctx, s, fx + 1, fy + 3, 2, 1, '#e0f2fe');
    pxFill(ctx, s, fx + 5, fy + 3, 2, 1, '#e0f2fe');
    pxFill(ctx, s, fx + 1, fy + 4, 2, 1, '#38bdf8');
    pxFill(ctx, s, fx + 5, fy + 4, 2, 1, '#38bdf8');
  });

  return { map, emissiveMap };
}

const DRAGON_LAYOUT = {
  head: { w: 12, h: 10, d: 12, u: 0, v: 0, texW: 128, texH: 64 },
  body: { w: 16, h: 16, d: 28, u: 40, v: 0, texW: 128, texH: 64 },
  membrane: { w: 24, h: 2, d: 16, u: 0, v: 44, texW: 128, texH: 64 },
};

function getDragonAtlas(): SkinAtlasBundle {
  const map = buildAtlasTexture('boss:ender_dragon', 128, 64, (ctx, s) => {
    const scale = '#141418';
    const speckles = ['#09090d', '#24222c', '#30293d', '#1b1a21'];

    const hf = paintBoxFaces(ctx, s, DRAGON_LAYOUT.head, scale, 231, {
      noise: 0.12,
      speckleColors: speckles,
      speckleChance: 0.45,
    });
    // Piercing purple Ender Dragon eyes
    pxFill(ctx, s, hf.front[0] + 1, hf.front[1] + 4, 3, 2, '#d946ef');
    pxFill(ctx, s, hf.front[0] + 2, hf.front[1] + 4, 1, 2, '#fae8ff');
    pxFill(ctx, s, hf.front[0] + 8, hf.front[1] + 4, 3, 2, '#d946ef');
    pxFill(ctx, s, hf.front[0] + 9, hf.front[1] + 4, 1, 2, '#fae8ff');

    const bf = paintBoxFaces(ctx, s, DRAGON_LAYOUT.body, scale, 232, {
      noise: 0.14,
      speckleColors: speckles,
      speckleChance: 0.5,
    });
    // Lighter grey armored underbelly ribs on bottom face
    for (let z = 2; z < 26; z += 4) {
      pxFill(ctx, s, bf.bottom[0] + 2, bf.bottom[1] + z, 12, 2, '#52525b');
    }

    // Wing membrane with deep purple-black webbing & glowing purple energy veins
    const mf = paintBoxFaces(ctx, s, DRAGON_LAYOUT.membrane, '#1f102b', 233, {
      noise: 0.12,
      speckleColors: ['#13081c', '#3b1557', '#2b123d'],
      speckleChance: 0.45,
    });
    for (let x = 2; x < 24; x += 5) {
      pxFill(ctx, s, mf.top[0] + x, mf.top[1], 1, 16, '#6b21a8');
      pxFill(ctx, s, mf.bottom[0] + x, mf.bottom[1], 1, 16, '#6b21a8');
    }
    pxFill(ctx, s, mf.top[0], mf.top[1] + 15, 24, 1, '#a855f7');
    pxFill(ctx, s, mf.bottom[0], mf.bottom[1] + 15, 24, 1, '#a855f7');
  });

  const emissiveMap = buildAtlasTexture('boss:ender_dragon:em', 128, 64, (ctx, s) => {
    const fx = DRAGON_LAYOUT.head.u + DRAGON_LAYOUT.head.d;
    const fy = DRAGON_LAYOUT.head.v + DRAGON_LAYOUT.head.d;
    pxFill(ctx, s, fx + 1, fy + 4, 3, 2, '#e879f9');
    pxFill(ctx, s, fx + 2, fy + 4, 1, 2, '#ffffff');
    pxFill(ctx, s, fx + 8, fy + 4, 3, 2, '#e879f9');
    pxFill(ctx, s, fx + 9, fy + 4, 1, 2, '#ffffff');

    const mx = DRAGON_LAYOUT.membrane.u + DRAGON_LAYOUT.membrane.d;
    const my = DRAGON_LAYOUT.membrane.v;
    pxFill(ctx, s, mx, my + 15, 24, 1, '#9333ea');
    for (let x = 2; x < 24; x += 5) {
      pxFill(ctx, s, mx + x, my + 10, 1, 6, '#7e22ce');
    }
  });

  return { map, emissiveMap };
}

// ============================================================================
// NAMETAG SPRITE
// ============================================================================

function createNametag(): {
  sprite: THREE.Sprite;
  update: (label: string, hp: number, maxHp: number, isBoss: boolean) => void;
  dispose: () => void;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 56;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);

  let prevKey = '';
  const update = (label: string, hp: number, maxHp: number, isBoss: boolean) => {
    const safeHp = Math.max(0, Math.round(hp));
    const key = `${label}|${safeHp}|${maxHp}`;
    if (key === prevKey) return;
    prevKey = key;

    ctx.clearRect(0, 0, 256, 56);
    ctx.fillStyle = isBoss ? 'rgba(24, 10, 34, 0.86)' : 'rgba(10, 14, 22, 0.78)';
    ctx.beginPath();
    ctx.roundRect(14, 4, 228, 48, 8);
    ctx.fill();
    if (isBoss) {
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.font = isBoss ? 'bold 17px Inter, sans-serif' : 'bold 15px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isBoss ? '#f5d0fe' : '#f8fafc';
    ctx.fillText(label, 128, 25);

    const ratio = Math.max(0, Math.min(1, safeHp / Math.max(1, maxHp)));
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(28, 34, 200, 9);
    ctx.fillStyle = isBoss ? '#c084fc' : ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(28, 34, 200 * ratio, 9);
    tex.needsUpdate = true;
  };

  return {
    sprite,
    update,
    dispose: () => {
      tex.dispose();
      mat.dispose();
    },
  };
}

// ============================================================================
// MATERIAL & MESH HELPERS (HD SHADER MeshStandardMaterial + FLASH STATE)
// ============================================================================

interface TrackedMat {
  mat: THREE.MeshStandardMaterial;
  baseEmissive: THREE.Color;
  baseIntensity: number;
}

function createRigBuilder() {
  const mats: THREE.Material[] = [];
  const tracked: TrackedMat[] = [];
  const shadowMeshes: THREE.Mesh[] = [];

  const makeStdMat = (opts: {
    color?: string;
    map?: THREE.Texture;
    emissive?: string;
    emissiveMap?: THREE.Texture;
    emissiveIntensity?: number;
    roughness?: number;
    metalness?: number;
  }): THREE.MeshStandardMaterial => {
    const emColor = new THREE.Color(opts.emissive ?? '#000000');
    const emIntensity = opts.emissiveIntensity ?? 0;
    const mat = new THREE.MeshStandardMaterial({
      color: opts.map ? '#ffffff' : (opts.color ?? '#ffffff'),
      map: opts.map ?? null,
      emissive: emColor,
      emissiveMap: opts.emissiveMap ?? null,
      emissiveIntensity: emIntensity,
      roughness: opts.roughness ?? 0.9,
      metalness: opts.metalness ?? 0.0,
    });
    mats.push(mat);
    tracked.push({ mat, baseEmissive: emColor.clone(), baseIntensity: emIntensity });
    return mat;
  };

  const makeSkinMesh = (spec: BoxUVSpec, mat: THREE.Material, x = 0, y = 0, z = 0, unit = PX) => {
    const mesh = new THREE.Mesh(getBoxSkinGeo(spec, unit), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = _shadowsEnabled;
    mesh.receiveShadow = _shadowsEnabled;
    shadowMeshes.push(mesh);
    return mesh;
  };

  const makeBox = (wPx: number, hPx: number, dPx: number, mat: THREE.Material, x = 0, y = 0, z = 0, unit = PX) => {
    const mesh = new THREE.Mesh(getSolidBoxGeo(wPx, hPx, dPx, unit), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = _shadowsEnabled;
    mesh.receiveShadow = _shadowsEnabled;
    shadowMeshes.push(mesh);
    return mesh;
  };

  const applyFlash = (colorHex: string | null, intensity = 0.72) => {
    for (let i = 0; i < tracked.length; i++) {
      const t = tracked[i];
      if (colorHex) {
        t.mat.emissive.set(colorHex);
        t.mat.emissiveIntensity = intensity;
      } else {
        t.mat.emissive.copy(t.baseEmissive);
        t.mat.emissiveIntensity = t.baseIntensity;
      }
    }
  };

  const setShadowsEnabled = (enabled: boolean) => {
    for (let i = 0; i < shadowMeshes.length; i++) {
      shadowMeshes[i].castShadow = enabled;
      shadowMeshes[i].receiveShadow = enabled;
    }
  };

  const dispose = () => {
    for (let i = 0; i < mats.length; i++) mats[i].dispose();
  };

  return { makeStdMat, makeSkinMesh, makeBox, applyFlash, setShadowsEnabled, dispose, tracked };
}

// Crisp multi-voxel Minecraft bow attached to a Skeleton hand pivot
function buildPixelBow(builder: ReturnType<typeof createRigBuilder>): THREE.Group {
  const g = new THREE.Group();
  const wood = builder.makeStdMat({ color: '#6b4226', roughness: 0.88 });
  const woodLight = builder.makeStdMat({ color: '#8a5a32', roughness: 0.86 });
  const stringMat = builder.makeStdMat({ color: '#e2e8f0', roughness: 0.75 });
  const arrowTip = builder.makeStdMat({ color: '#cbd5e1', roughness: 0.45, metalness: 0.3 });

  // Vertical stepped pixel arc + string + loaded arrow
  g.add(builder.makeBox(1, 7, 1.5, wood, 0, 0, -1.5 * PX));
  g.add(builder.makeBox(1, 3, 1.5, woodLight, 0, 4.5 * PX, -0.5 * PX));
  g.add(builder.makeBox(1, 3, 1.5, woodLight, 0, -4.5 * PX, -0.5 * PX));
  g.add(builder.makeBox(1, 2, 1.5, wood, 0, 6.2 * PX, 0.8 * PX));
  g.add(builder.makeBox(1, 2, 1.5, wood, 0, -6.2 * PX, 0.8 * PX));
  g.add(builder.makeBox(0.4, 13, 0.4, stringMat, 0, 0, 1.2 * PX));
  // Nocked arrow pointing forward (-Z)
  g.add(builder.makeBox(0.5, 0.5, 10, woodLight, 0, 0, -3.5 * PX));
  g.add(builder.makeBox(1.1, 1.1, 1.8, arrowTip, 0, 0, -8.5 * PX));
  return g;
}

// Crisp multi-voxel Minecraft Crossbow for Pillager
function buildPixelCrossbow(builder: ReturnType<typeof createRigBuilder>): THREE.Group {
  const g = new THREE.Group();
  const wood = builder.makeStdMat({ color: '#5c3a21', roughness: 0.88 });
  const iron = builder.makeStdMat({ color: '#9ca3af', roughness: 0.45, metalness: 0.35 });
  const stringMat = builder.makeStdMat({ color: '#e5e7eb', roughness: 0.8 });
  const boltTip = builder.makeStdMat({ color: '#cbd5e1', roughness: 0.4, metalness: 0.4 });

  g.add(builder.makeBox(1.6, 1.6, 8.5, wood, 0, 0, -2.5 * PX));
  g.add(builder.makeBox(10, 1.4, 1.6, iron, 0, 0.3 * PX, -6.2 * PX));
  g.add(builder.makeBox(1.5, 1.4, 2.2, wood, -4.8 * PX, 0.3 * PX, -4.8 * PX));
  g.add(builder.makeBox(1.5, 1.4, 2.2, wood, 4.8 * PX, 0.3 * PX, -4.8 * PX));
  g.add(builder.makeBox(9, 0.4, 0.4, stringMat, 0, 0.4 * PX, -3.8 * PX));
  g.add(builder.makeBox(0.7, 0.7, 7, boltTip, 0, 0.95 * PX, -5.2 * PX));
  return g;
}

// Crisp multi-voxel Minecraft Stone Sword for Wither Skeleton Warlord
function buildPixelStoneSword(builder: ReturnType<typeof createRigBuilder>): THREE.Group {
  const g = new THREE.Group();
  const grip = builder.makeStdMat({ color: '#5c3a21', roughness: 0.9 });
  const guard = builder.makeStdMat({ color: '#52525b', roughness: 0.6, metalness: 0.18 });
  const blade = builder.makeStdMat({ color: '#9ca3af', roughness: 0.55, metalness: 0.22 });
  const edge = builder.makeStdMat({ color: '#d4d4d8', roughness: 0.45, metalness: 0.28 });

  g.add(builder.makeBox(1.2, 1.2, 5, grip, 0, 0, 1.5 * PX));
  g.add(builder.makeBox(4.8, 1.4, 1.6, guard, 0, 0, -1.2 * PX));
  g.add(builder.makeBox(2.4, 1.0, 15, blade, 0, 0, -9.2 * PX));
  g.add(builder.makeBox(1.2, 1.1, 13, edge, 0, 0, -10.5 * PX));
  g.add(builder.makeBox(1.4, 1.0, 2.2, edge, 0, 0, -17.4 * PX));
  return g;
}

// ============================================================================
// NORMAL MINECRAFT MOBS (1:1 PROPORTIONS & ARTICULATED JOINTS)
// ============================================================================

export function createMinecraftMobRig(mobType: MobType): MinecraftMobRig {
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  const b = createRigBuilder();
  const limbs: THREE.Object3D[] = [];
  const particles: THREE.Mesh[] = [];
  let headPivot: THREE.Object3D | null = null;
  let jawGroup: THREE.Object3D | null = null;
  let leftArmPivot: THREE.Object3D | null = null;
  let rightArmPivot: THREE.Object3D | null = null;
  let nametagY = 2.28;

  if (mobType === 'zombie') {
    const atlas = getZombieAtlas();
    const mat = b.makeStdMat({ map: atlas.map, roughness: 0.9 });

    // Torso: 8×12×4 (y = 12..24px)
    const torso = b.makeSkinMesh(ZOMBIE_LAYOUT.torso, mat, 0, 18 * PX, 0);

    // Head: 8×8×8 pivoted at neck (y = 24px) -> total height 32px = 2 blocks
    headPivot = new THREE.Group();
    headPivot.position.set(0, 24 * PX, 0);
    headPivot.add(b.makeSkinMesh(ZOMBIE_LAYOUT.head, mat, 0, 4 * PX, 0));

    // Arms: 4×12×4 pivoted at shoulders (±6px, 22px), raised straight forward (-Z)
    leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-6 * PX, 22 * PX, 0);
    leftArmPivot.add(b.makeSkinMesh(ZOMBIE_LAYOUT.arm, mat, 0, -4 * PX, 0));
    leftArmPivot.rotation.x = Math.PI / 2;

    rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(6 * PX, 22 * PX, 0);
    rightArmPivot.add(b.makeSkinMesh(ZOMBIE_LAYOUT.arm, mat, 0, -4 * PX, 0));
    rightArmPivot.rotation.x = Math.PI / 2;

    // Legs: 4×12×4 pivoted at hips (±2px, 12px)
    const legLPivot = new THREE.Group();
    legLPivot.position.set(-2 * PX, 12 * PX, 0);
    legLPivot.add(b.makeSkinMesh(ZOMBIE_LAYOUT.leg, mat, 0, -6 * PX, 0));

    const legRPivot = new THREE.Group();
    legRPivot.position.set(2 * PX, 12 * PX, 0);
    legRPivot.add(b.makeSkinMesh(ZOMBIE_LAYOUT.leg, mat, 0, -6 * PX, 0));

    bodyRoot.add(torso, headPivot, leftArmPivot, rightArmPivot, legLPivot, legRPivot);
    limbs.push(legLPivot, legRPivot);
    nametagY = 2.25;
  } else if (mobType === 'skeleton') {
    const atlas = getSkeletonAtlas();
    const mat = b.makeStdMat({ map: atlas.map, roughness: 0.88 });

    // Ribcage-painted torso + slim inner spine for 3D silhouette depth
    const torso = b.makeSkinMesh(SKELETON_LAYOUT.torso, mat, 0, 18 * PX, 0);
    const spine = b.makeBox(2, 12, 2, mat, 0, 18 * PX, 0);

    headPivot = new THREE.Group();
    headPivot.position.set(0, 24 * PX, 0);
    headPivot.add(b.makeSkinMesh(SKELETON_LAYOUT.head, mat, 0, 4 * PX, 0));

    // Ultra-thin 2×12×2 bone arms holding bow straight forward
    leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-5 * PX, 22 * PX, 0);
    leftArmPivot.add(b.makeSkinMesh(SKELETON_LAYOUT.limb, mat, 0, -4 * PX, 0));
    leftArmPivot.rotation.x = Math.PI / 2 - 0.1;
    leftArmPivot.rotation.z = -0.08;

    rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(5 * PX, 22 * PX, 0);
    rightArmPivot.add(b.makeSkinMesh(SKELETON_LAYOUT.limb, mat, 0, -4 * PX, 0));
    const bow = buildPixelBow(b);
    bow.position.set(0, -10 * PX, 0);
    bow.rotation.x = -Math.PI / 2;
    rightArmPivot.add(bow);
    rightArmPivot.rotation.x = Math.PI / 2;

    const legLPivot = new THREE.Group();
    legLPivot.position.set(-2 * PX, 12 * PX, 0);
    legLPivot.add(b.makeSkinMesh(SKELETON_LAYOUT.limb, mat, 0, -6 * PX, 0));

    const legRPivot = new THREE.Group();
    legRPivot.position.set(2 * PX, 12 * PX, 0);
    legRPivot.add(b.makeSkinMesh(SKELETON_LAYOUT.limb, mat, 0, -6 * PX, 0));

    bodyRoot.add(torso, spine, headPivot, leftArmPivot, rightArmPivot, legLPivot, legRPivot);
    limbs.push(legLPivot, legRPivot);
    nametagY = 2.25;
  } else if (mobType === 'creeper') {
    const atlas = getCreeperAtlas();
    const mat = b.makeStdMat({ map: atlas.map, roughness: 0.92 });

    // Classic 1.7-block tall Creeper (26px * 1.04 = 27.04px)
    bodyRoot.scale.setScalar(1.04);

    // Torso: 8×12×4 sitting on top of 6px tall feet (y = 6..18px)
    const torso = b.makeSkinMesh(CREEPER_LAYOUT.torso, mat, 0, 12 * PX, 0);

    // Iconic 8×8×8 head pivoted at y = 18px
    headPivot = new THREE.Group();
    headPivot.position.set(0, 18 * PX, 0);
    headPivot.add(b.makeSkinMesh(CREEPER_LAYOUT.head, mat, 0, 4 * PX, 0));

    // 4 short stubby 4×6×4 corner feet extending front/back
    const makeFoot = (x: number, z: number) => {
      const p = new THREE.Group();
      p.position.set(x * PX, 6 * PX, z * PX);
      p.add(b.makeSkinMesh(CREEPER_LAYOUT.foot, mat, 0, -3 * PX, 0));
      return p;
    };
    const fL = makeFoot(-2, -4);
    const fR = makeFoot(2, -4);
    const bL = makeFoot(-2, 4);
    const bR = makeFoot(2, 4);

    bodyRoot.add(torso, headPivot, fL, fR, bL, bR);
    limbs.push(fL, bR, fR, bL);
    nametagY = 2.05;
  } else if (mobType === 'spider') {
    const atlas = getSpiderAtlas();
    const mat = b.makeStdMat({
      map: atlas.map,
      emissive: '#ff2b2b',
      emissiveMap: atlas.emissiveMap,
      emissiveIntensity: 2.3,
      roughness: 0.86,
      metalness: 0.04,
    });

    // Authentic low & wide Spider proportions
    const head = b.makeSkinMesh(SPIDER_LAYOUT.head, mat, 0, 9 * PX, -6 * PX);
    headPivot = head;
    const thorax = b.makeSkinMesh(SPIDER_LAYOUT.thorax, mat, 0, 9 * PX, 0);
    const abdomen = b.makeSkinMesh(SPIDER_LAYOUT.abdomen, mat, 0, 9 * PX, 9 * PX);
    bodyRoot.add(head, thorax, abdomen);

    // 8 segmented angled voxel legs that scurry in alternating pairs
    const yawAngles = [-0.62, -0.22, 0.22, 0.62];
    for (let i = 0; i < 4; i++) {
      // Right side (+X)
      const rPivot = new THREE.Group();
      rPivot.position.set(3 * PX, 9 * PX, (-2 + i * 1.4) * PX);
      rPivot.rotation.y = yawAngles[i];
      const rUpper = new THREE.Group();
      rUpper.rotation.z = 0.42;
      rUpper.add(b.makeSkinMesh(SPIDER_LAYOUT.leg, mat, 6 * PX, 0, 0));
      const rKnee = new THREE.Group();
      rKnee.position.set(11.2 * PX, 0, 0);
      rKnee.rotation.z = -1.18;
      rKnee.add(b.makeBox(8, 1.8, 1.8, mat, 3.8 * PX, 0, 0));
      rUpper.add(rKnee);
      rPivot.add(rUpper);

      // Left side (-X)
      const lPivot = new THREE.Group();
      lPivot.position.set(-3 * PX, 9 * PX, (-2 + i * 1.4) * PX);
      lPivot.rotation.y = -yawAngles[i];
      const lUpper = new THREE.Group();
      lUpper.rotation.z = -0.42;
      lUpper.add(b.makeSkinMesh(SPIDER_LAYOUT.leg, mat, -6 * PX, 0, 0));
      const lKnee = new THREE.Group();
      lKnee.position.set(-11.2 * PX, 0, 0);
      lKnee.rotation.z = 1.18;
      lKnee.add(b.makeBox(8, 1.8, 1.8, mat, -3.8 * PX, 0, 0));
      lUpper.add(lKnee);
      lPivot.add(lUpper);

      bodyRoot.add(rPivot, lPivot);
      limbs.push(rPivot, lPivot);
    }
    nametagY = 1.25;
  } else if (mobType === 'enderman') {
    const atlas = getEndermanAtlas(false);
    const mat = b.makeStdMat({
      map: atlas.map,
      emissive: '#e879f9',
      emissiveMap: atlas.emissiveMap,
      emissiveIntensity: 2.6,
      roughness: 0.92,
    });
    const portalMat = b.makeStdMat({
      color: '#e879f9',
      emissive: '#c026d3',
      emissiveIntensity: 2.4,
      roughness: 0.5,
    });

    // Exact 3-block tall (48px) slender Enderman!
    const torso = b.makeSkinMesh(ENDERMAN_LAYOUT.torso, mat, 0, 36 * PX, 0);

    // Head + hinged open-jaw inner skull
    headPivot = new THREE.Group();
    headPivot.position.set(0, 42 * PX, 0);
    const outerHead = b.makeSkinMesh(ENDERMAN_LAYOUT.head, mat, 0, 4 * PX, 0);
    const innerJaw = b.makeSkinMesh(ENDERMAN_LAYOUT.jaw, mat, 0, 3.6 * PX, 0);
    innerJaw.scale.setScalar(0.92);
    headPivot.add(innerJaw, outerHead);
    jawGroup = outerHead;

    // Ultra-long 2×30×2 legs (scaled from 16px limb atlas vertically -> exact 30px height!)
    const makeLongLimb = (x: number, y: number, hPx: number) => {
      const p = new THREE.Group();
      p.position.set(x * PX, y * PX, 0);
      const mesh = b.makeSkinMesh(ENDERMAN_LAYOUT.limb, mat, 0, -(hPx * 0.5) * PX, 0);
      mesh.scale.y = hPx / 16;
      p.add(mesh);
      return p;
    };
    const legL = makeLongLimb(-2, 30, 30);
    const legR = makeLongLimb(2, 30, 30);
    leftArmPivot = makeLongLimb(-5, 40, 30);
    rightArmPivot = makeLongLimb(5, 40, 30);

    bodyRoot.add(torso, headPivot, legL, legR, leftArmPivot, rightArmPivot);
    limbs.push(legL, legR, leftArmPivot, rightArmPivot);

    // Floating magenta portal particles
    for (let i = 0; i < 6; i++) {
      const p = b.makeBox(1.1, 1.1, 1.1, portalMat);
      p.castShadow = false;
      p.receiveShadow = false;
      bodyRoot.add(p);
      particles.push(p);
    }
    nametagY = 3.25;
  } else if (mobType === 'witch') {
    const atlas = getWitchAtlas();
    const mat = b.makeStdMat({ map: atlas.map, roughness: 0.9 });
    const hatMat = b.makeStdMat({ color: '#1b1921', roughness: 0.92 });
    const bandMat = b.makeStdMat({ color: '#3b8c2e', roughness: 0.85 });
    const skinMat = b.makeStdMat({ color: '#c9a684', roughness: 0.9 });
    const wartMat = b.makeStdMat({ color: '#5c4d3e', roughness: 0.95 });
    const potionGlass = b.makeStdMat({
      color: '#e879f9',
      emissive: '#c026d3',
      emissiveIntensity: 1.8,
      roughness: 0.3,
    });
    const corkMat = b.makeStdMat({ color: '#78350f', roughness: 0.92 });

    const torso = b.makeSkinMesh(VILLAGER_LAYOUT.torso, mat, 0, 18 * PX, 0);
    const robe = b.makeSkinMesh(VILLAGER_LAYOUT.robe, mat, 0, 15 * PX, 0);

    // Authentic villager-style head + prominent voxel nose + tilted Witch hat
    headPivot = new THREE.Group();
    headPivot.position.set(0, 24 * PX, 0);
    headPivot.add(b.makeSkinMesh(VILLAGER_LAYOUT.head, mat, 0, 5 * PX, 0));
    headPivot.add(b.makeBox(2, 4, 2, skinMat, 0, 2.5 * PX, -5 * PX));
    headPivot.add(b.makeBox(1, 1, 1, wartMat, 0.7 * PX, 2.2 * PX, -6.1 * PX));

    // Wide-brimmed tilted purple/black Witch hat
    const hat = new THREE.Group();
    hat.position.set(0, 9.8 * PX, 0);
    hat.add(b.makeBox(10, 2, 10, hatMat, 0, 0, 0));
    const tier1 = new THREE.Group();
    tier1.position.set(-0.2 * PX, 1.5 * PX, 0.2 * PX);
    tier1.rotation.set(0.06, 0, -0.05);
    tier1.add(b.makeBox(7, 4, 7, hatMat, 0, 2 * PX, 0));
    tier1.add(b.makeBox(7.3, 1.1, 7.3, bandMat, 0, 0.6 * PX, 0));
    const tier2 = new THREE.Group();
    tier2.position.set(0, 4 * PX, 0.4 * PX);
    tier2.rotation.set(0.14, 0, -0.1);
    tier2.add(b.makeBox(4, 4, 4, hatMat, 0, 2 * PX, 0));
    const tip = new THREE.Group();
    tip.position.set(0, 4 * PX, 0.5 * PX);
    tip.rotation.set(0.24, 0, -0.16);
    tip.add(b.makeBox(2, 3, 2, hatMat, 0, 1.5 * PX, 0));
    tier2.add(tip);
    tier1.add(tier2);
    hat.add(tier1);
    headPivot.add(hat);

    // Robed arms — right arm holds glowing splash potion
    leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-6 * PX, 22 * PX, 0);
    leftArmPivot.add(b.makeSkinMesh(VILLAGER_LAYOUT.arm, mat, 0, -4 * PX, 0));
    leftArmPivot.rotation.x = 0.72;
    leftArmPivot.rotation.z = -0.25;

    rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(6 * PX, 22 * PX, 0);
    rightArmPivot.add(b.makeSkinMesh(VILLAGER_LAYOUT.arm, mat, 0, -4 * PX, 0));
    const potion = new THREE.Group();
    potion.position.set(0, -10.5 * PX, -1.5 * PX);
    potion.add(b.makeBox(3, 3.2, 3, potionGlass, 0, 0, 0));
    potion.add(b.makeBox(1.4, 1.2, 1.4, corkMat, 0, 2.1 * PX, 0));
    rightArmPivot.add(potion);
    rightArmPivot.rotation.x = 1.05;

    const legL = new THREE.Group();
    legL.position.set(-2 * PX, 12 * PX, 0);
    legL.add(b.makeSkinMesh(VILLAGER_LAYOUT.leg, mat, 0, -6 * PX, 0));
    const legR = new THREE.Group();
    legR.position.set(2 * PX, 12 * PX, 0);
    legR.add(b.makeSkinMesh(VILLAGER_LAYOUT.leg, mat, 0, -6 * PX, 0));

    bodyRoot.add(torso, robe, headPivot, leftArmPivot, rightArmPivot, legL, legR);
    limbs.push(legL, legR);
    nametagY = 2.75;
  } else {
    // Pillager: accurate villager/illager head + prominent nose + armor coat + pixel crossbow
    const atlas = getPillagerAtlas();
    const mat = b.makeStdMat({ map: atlas.map, roughness: 0.88, metalness: 0.05 });
    const skinMat = b.makeStdMat({ color: '#959d99', roughness: 0.9 });
    const coatOverlay = b.makeStdMat({ color: '#332b28', roughness: 0.92 });

    const torso = b.makeSkinMesh(VILLAGER_LAYOUT.torso, mat, 0, 18 * PX, 0);
    const coatSkirt = b.makeBox(8.6, 5, 4.6, coatOverlay, 0, 10.5 * PX, 0);

    headPivot = new THREE.Group();
    headPivot.position.set(0, 24 * PX, 0);
    headPivot.add(b.makeSkinMesh(VILLAGER_LAYOUT.head, mat, 0, 5 * PX, 0));
    headPivot.add(b.makeBox(2, 4, 2, skinMat, 0, 2.5 * PX, -5 * PX));

    leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-6 * PX, 22 * PX, 0);
    leftArmPivot.add(b.makeSkinMesh(VILLAGER_LAYOUT.arm, mat, 0, -4 * PX, 0));
    leftArmPivot.rotation.x = Math.PI / 2 - 0.14;
    leftArmPivot.rotation.y = 0.25;

    rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(6 * PX, 22 * PX, 0);
    rightArmPivot.add(b.makeSkinMesh(VILLAGER_LAYOUT.arm, mat, 0, -4 * PX, 0));
    const crossbow = buildPixelCrossbow(b);
    crossbow.position.set(-1.5 * PX, -10.5 * PX, 0);
    crossbow.rotation.x = -Math.PI / 2;
    rightArmPivot.add(crossbow);
    rightArmPivot.rotation.x = Math.PI / 2 - 0.08;

    const legL = new THREE.Group();
    legL.position.set(-2 * PX, 12 * PX, 0);
    legL.add(b.makeSkinMesh(VILLAGER_LAYOUT.leg, mat, 0, -6 * PX, 0));
    const legR = new THREE.Group();
    legR.position.set(2 * PX, 12 * PX, 0);
    legR.add(b.makeSkinMesh(VILLAGER_LAYOUT.leg, mat, 0, -6 * PX, 0));

    bodyRoot.add(torso, coatSkirt, headPivot, leftArmPivot, rightArmPivot, legL, legR);
    limbs.push(legL, legR);
    nametagY = 2.35;
  }

  const tag = createNametag();
  tag.sprite.position.set(0, nametagY, 0);
  tag.sprite.scale.set(1.75, 0.38, 1);
  root.add(tag.sprite);

  let animTime = Math.random() * 10;
  let lastFlashKey = '';

  return {
    root,
    kind: mobType,
    isBoss: false,
    setShadowsEnabled: b.setShadowsEnabled,
    updateAnimation: (dt, moveSpeed, hitFlash, fuseRatio = 0, attackPulse = 0) => {
      animTime += dt * Math.max(2.0, moveSpeed * 2.15);

      // Fuse swell/flash for Creeper; crisp red damage flash (~120ms) for all mobs
      if (mobType === 'creeper' && fuseRatio > 0) {
        const swell = 1.04 * (1 + fuseRatio * 0.28);
        const squash = 1.04 * (1 - fuseRatio * 0.07);
        bodyRoot.scale.set(swell, squash, swell);
        const flashOn = Math.floor(fuseRatio * 14) % 2 === 0;
        const fk = flashOn ? 'creeper_white' : 'creeper_green';
        if (fk !== lastFlashKey) {
          lastFlashKey = fk;
          if (flashOn) b.applyFlash('#ffffff', 2.0);
          else b.applyFlash('#4ade80', 0.25);
        }
      } else {
        if (mobType === 'creeper') bodyRoot.scale.setScalar(1.04);
        const fk = hitFlash ? 'hit' : 'none';
        if (fk !== lastFlashKey) {
          lastFlashKey = fk;
          b.applyFlash(hitFlash ? '#ef4444' : null, 0.78);
        }
      }

      // Articulated walk cycles synced to movement speed
      const amp = Math.min(1, moveSpeed / 3.8);
      const swing = Math.sin(animTime) * (0.06 + amp * 0.62);

      if (mobType === 'spider') {
        for (let i = 0; i < limbs.length; i++) {
          const pair = Math.floor(i / 2) % 2 === 0 ? 1 : -1;
          const side = i % 2 === 0 ? 1 : -1;
          limbs[i].rotation.y = (side === 1 ? [-0.62, -0.22, 0.22, 0.62] : [0.62, 0.22, -0.22, -0.62])[Math.floor(i / 2)] + side * pair * swing * 0.42;
          limbs[i].rotation.z = Math.abs(Math.sin(animTime + i * 0.9)) * 0.14 * amp;
        }
      } else if (mobType === 'creeper') {
        limbs[0].rotation.x = swing * 0.9;
        limbs[1].rotation.x = swing * 0.9;
        limbs[2].rotation.x = -swing * 0.9;
        limbs[3].rotation.x = -swing * 0.9;
      } else {
        if (limbs.length >= 2) {
          limbs[0].rotation.x = swing;
          limbs[1].rotation.x = -swing;
        }
        if (limbs.length >= 4) {
          // Enderman ultra-long arms swing counter to legs
          limbs[2].rotation.x = -swing * 0.8;
          limbs[3].rotation.x = swing * 0.8;
        }
      }

      // Subtle mob personality animations
      if (mobType === 'zombie' && headPivot) {
        headPivot.rotation.z = Math.sin(animTime * 0.42) * 0.055;
        if (leftArmPivot && rightArmPivot) {
          leftArmPivot.rotation.x = Math.PI / 2 + Math.sin(animTime * 0.5) * 0.08;
          rightArmPivot.rotation.x = Math.PI / 2 - Math.sin(animTime * 0.5) * 0.08;
        }
      } else if (mobType === 'enderman' && jawGroup) {
        const aggroOpen = attackPulse > 0 ? 1 : moveSpeed > 3.6 ? 0.85 : 0;
        const targetY = 4 * PX + aggroOpen * 2.5 * PX;
        jawGroup.position.y = THREE.MathUtils.damp(jawGroup.position.y, targetY, 12, dt);
        if (aggroOpen > 0.3 && leftArmPivot && rightArmPivot) {
          leftArmPivot.rotation.z = Math.sin(animTime * 6) * 0.06;
          rightArmPivot.rotation.z = -Math.sin(animTime * 6) * 0.06;
        }
      } else if (mobType === 'witch' && rightArmPivot) {
        rightArmPivot.rotation.x = 1.05 + attackPulse * 0.35 + Math.sin(animTime * 0.6) * 0.05;
      }

      // Orbiting Enderman purple portal particles
      if (particles.length > 0) {
        for (let i = 0; i < particles.length; i++) {
          const ang = animTime * 0.72 + (i * Math.PI * 2) / particles.length;
          particles[i].position.set(
            Math.cos(ang) * 0.56,
            1.4 + Math.sin(animTime * 1.15 + i * 1.3) * 0.85,
            Math.sin(ang) * 0.56
          );
          particles[i].rotation.y += dt * 3;
        }
      }
    },
    updateNametag: (label, hp, maxHp) => {
      tag.update(label, hp, maxHp, false);
    },
    dispose: () => {
      b.dispose();
      tag.dispose();
    },
  };
}

// ============================================================================
// ROTATING WAVE MINECRAFT BOSSES (HD SHADERS + FULL ARTICULATION)
// ============================================================================

export function createMinecraftBossRig(bossType: BossType): MinecraftMobRig {
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  const b = createRigBuilder();
  const limbs: THREE.Object3D[] = [];
  const particles: THREE.Mesh[] = [];
  const extraHeads: THREE.Object3D[] = [];
  let headPivot: THREE.Object3D | null = null;
  let jawPivot: THREE.Object3D | null = null;
  let wingLPivot: THREE.Object3D | null = null;
  let wingLOuter: THREE.Object3D | null = null;
  let wingRPivot: THREE.Object3D | null = null;
  let wingROuter: THREE.Object3D | null = null;
  const neckSegments: THREE.Object3D[] = [];
  const tailSegments: THREE.Object3D[] = [];
  let nametagY = 3.8;

  if (bossType === 'ravager') {
    const atlas = getRavagerAtlas();
    const mat = b.makeStdMat({
      map: atlas.map,
      emissive: '#f59e0b',
      emissiveMap: atlas.emissiveMap,
      emissiveIntensity: 2.2,
      roughness: 0.78,
      metalness: 0.12,
    });
    const hornMat = b.makeStdMat({ color: '#e5e0d5', roughness: 0.62, metalness: 0.08 });
    const jawMat = b.makeStdMat({ color: '#393e46', roughness: 0.85, metalness: 0.1 });

    // Heavy armored Ravager scale (slightly elevated above player for boss presence)
    const u = PX * 1.38;

    const body = b.makeSkinMesh(RAVAGER_LAYOUT.body, mat, 0, 19 * u, 2 * u, u);
    const shoulders = b.makeBox(18, 12, 10, mat, 0, 21 * u, -4 * u, u);

    // Massive armored head with hinged jaw & curved voxel tusks
    headPivot = new THREE.Group();
    headPivot.position.set(0, 19 * u, -10 * u);
    headPivot.add(b.makeSkinMesh(RAVAGER_LAYOUT.head, mat, 0, 0, -6 * u, u));

    jawPivot = new THREE.Group();
    jawPivot.position.set(0, -6 * u, -1 * u);
    jawPivot.add(b.makeBox(14, 4, 12, jawMat, 0, -1.5 * u, -5.5 * u, u));
    headPivot.add(jawPivot);

    // Curved forward-swept ivory voxel horns
    for (const side of [-1, 1]) {
      const horn = new THREE.Group();
      horn.position.set(side * 9 * u, 3 * u, -4 * u);
      horn.add(b.makeBox(3, 3, 6, hornMat, side * 1 * u, 0, -2.5 * u, u));
      horn.add(b.makeBox(2.5, 6, 2.5, hornMat, side * 1.2 * u, 3 * u, -5.5 * u, u));
      headPivot.add(horn);
    }

    // 4 thick stubby pillar legs
    const makeLeg = (x: number, z: number) => {
      const p = new THREE.Group();
      p.position.set(x * u, 12 * u, z * u);
      p.add(b.makeSkinMesh(RAVAGER_LAYOUT.leg, mat, 0, -6 * u, 0, u));
      return p;
    };
    const lFL = makeLeg(-6, -4);
    const lFR = makeLeg(6, -4);
    const lBL = makeLeg(-6, 9);
    const lBR = makeLeg(6, 9);

    bodyRoot.add(body, shoulders, headPivot, lFL, lFR, lBL, lBR);
    limbs.push(lFL, lBR, lFR, lBL);
    nametagY = 3.4;
  } else if (bossType === 'wither_skeleton') {
    const atlas = getWitherSkeletonAtlas();
    const mat = b.makeStdMat({
      map: atlas.map,
      emissive: '#a855f7',
      emissiveMap: atlas.emissiveMap,
      emissiveIntensity: 1.9,
      roughness: 0.85,
      metalness: 0.08,
    });
    const armorMat = b.makeStdMat({ color: '#17191f', roughness: 0.55, metalness: 0.25 });
    const smokeMat = b.makeStdMat({ color: '#262626', roughness: 1 });

    // Authentic 2.4-block proportions scaled up for Warlord boss (~3.3 blocks tall!)
    const u = PX * 1.55;
    const torso = b.makeSkinMesh(WITHER_SKEL_LAYOUT.torso, mat, 0, 18 * u, 0, u);
    const spine = b.makeBox(2, 12, 2, mat, 0, 18 * u, 0, u);
    const pauldronL = b.makeBox(3.5, 2.5, 4.8, armorMat, -5.2 * u, 23.5 * u, 0, u);
    const pauldronR = b.makeBox(3.5, 2.5, 4.8, armorMat, 5.2 * u, 23.5 * u, 0, u);

    headPivot = new THREE.Group();
    headPivot.position.set(0, 24 * u, 0);
    headPivot.add(b.makeSkinMesh(WITHER_SKEL_LAYOUT.head, mat, 0, 4 * u, 0, u));

    const leftArm = new THREE.Group();
    leftArm.position.set(-5.2 * u, 22 * u, 0);
    leftArm.add(b.makeSkinMesh(WITHER_SKEL_LAYOUT.limb, mat, 0, -5 * u, 0, u));

    const rightArm = new THREE.Group();
    rightArm.position.set(5.2 * u, 22 * u, 0);
    rightArm.add(b.makeSkinMesh(WITHER_SKEL_LAYOUT.limb, mat, 0, -5 * u, 0, u));
    const sword = buildPixelStoneSword(b);
    sword.scale.setScalar(1.45);
    sword.position.set(0, -10.5 * u, 0);
    sword.rotation.x = -Math.PI / 2;
    rightArm.add(sword);
    rightArm.rotation.x = Math.PI / 2 - 0.15;
    jawPivot = rightArm; // used for sword swing pulse

    const legL = new THREE.Group();
    legL.position.set(-2.2 * u, 12 * u, 0);
    legL.add(b.makeSkinMesh(WITHER_SKEL_LAYOUT.limb, mat, 0, -6 * u, 0, u));
    const legR = new THREE.Group();
    legR.position.set(2.2 * u, 12 * u, 0);
    legR.add(b.makeSkinMesh(WITHER_SKEL_LAYOUT.limb, mat, 0, -6 * u, 0, u));

    bodyRoot.add(torso, spine, pauldronL, pauldronR, headPivot, leftArm, rightArm, legL, legR);
    limbs.push(legL, legR, leftArm);

    for (let i = 0; i < 6; i++) {
      const s = b.makeBox(1.8, 1.8, 1.8, smokeMat);
      s.castShadow = false;
      s.receiveShadow = false;
      bodyRoot.add(s);
      particles.push(s);
    }
    nametagY = 4.25;
  } else if (bossType === 'enderman_sovereign') {
    const atlas = getEndermanAtlas(true);
    const mat = b.makeStdMat({
      map: atlas.map,
      emissive: '#e879f9',
      emissiveMap: atlas.emissiveMap,
      emissiveIntensity: 3.0,
      roughness: 0.84,
      metalness: 0.08,
    });
    const crownMat = b.makeStdMat({
      color: '#e879f9',
      emissive: '#a855f7',
      emissiveIntensity: 2.2,
      roughness: 0.35,
      metalness: 0.3,
    });

    const u = PX * 1.28;
    const torso = b.makeSkinMesh(ENDERMAN_LAYOUT.torso, mat, 0, 36 * u, 0, u);
    const pauldronL = b.makeBox(4, 3, 5, crownMat, -5.5 * u, 41 * u, 0, u);
    const pauldronR = b.makeBox(4, 3, 5, crownMat, 5.5 * u, 41 * u, 0, u);

    headPivot = new THREE.Group();
    headPivot.position.set(0, 42 * u, 0);
    const outerHead = b.makeSkinMesh(ENDERMAN_LAYOUT.head, mat, 0, 4 * u, 0, u);
    const innerJaw = b.makeSkinMesh(ENDERMAN_LAYOUT.jaw, mat, 0, 3.6 * u, 0, u);
    innerJaw.scale.setScalar(0.92);
    const crown = b.makeBox(9, 2.2, 9, crownMat, 0, 8.8 * u, 0, u);
    outerHead.add(crown);
    headPivot.add(innerJaw, outerHead);
    jawPivot = outerHead;

    const makeLimb = (x: number, y: number, hPx: number) => {
      const p = new THREE.Group();
      p.position.set(x * u, y * u, 0);
      const m = b.makeSkinMesh(ENDERMAN_LAYOUT.limb, mat, 0, -(hPx * 0.5) * u, 0, u);
      m.scale.y = hPx / 16;
      p.add(m);
      return p;
    };
    const legL = makeLimb(-2, 30, 30);
    const legR = makeLimb(2, 30, 30);
    const armL = makeLimb(-5, 40, 30);
    const armR = makeLimb(5, 40, 30);

    bodyRoot.add(torso, pauldronL, pauldronR, headPivot, legL, legR, armL, armR);
    limbs.push(legL, legR, armL, armR);

    for (let i = 0; i < 6; i++) {
      const orb = b.makeBox(2.2, 2.2, 2.2, crownMat);
      orb.castShadow = false;
      orb.receiveShadow = false;
      bodyRoot.add(orb);
      particles.push(orb);
    }
    nametagY = 4.75;
  } else if (bossType === 'wither') {
    const atlas = getWitherAtlas();
    const mat = b.makeStdMat({
      map: atlas.map,
      emissive: '#38bdf8',
      emissiveMap: atlas.emissiveMap,
      emissiveIntensity: 2.3,
      roughness: 0.72,
      metalness: 0.14,
    });
    const ribGlowMat = b.makeStdMat({
      color: '#bae6fd',
      emissive: '#38bdf8',
      emissiveIntensity: 1.4,
      roughness: 0.5,
      metalness: 0.1,
    });
    const smokeMat = b.makeStdMat({ color: '#171717', roughness: 1 });

    const u = PX * 1.45;
    // Floating classic T-frame obsidian torso & ribcage
    const crossbar = b.makeSkinMesh(WITHER_LAYOUT.bar, mat, 0, 26 * u, 0, u);
    const spine = b.makeSkinMesh(WITHER_LAYOUT.spine, mat, 0, 19 * u, 0, u);
    const rib1 = b.makeBox(11, 2, 4.4, mat, 0, 22 * u, -0.5 * u, u);
    const rib2 = b.makeBox(10, 2, 4.4, ribGlowMat, 0, 18.2 * u, -0.5 * u, u);
    const rib3 = b.makeBox(8, 2, 4.2, mat, 0, 14.5 * u, -0.5 * u, u);
    const tail = b.makeBox(3, 5, 3, mat, 0, 11 * u, 1.5 * u, u);
    tail.rotation.x = 0.55;

    // 3 articulated Wither Skulls (1 larger central + 2 flanking)
    headPivot = new THREE.Group();
    headPivot.position.set(0, 31.5 * u, 0);
    const centerSkull = b.makeSkinMesh(WITHER_LAYOUT.skull, mat, 0, 0, 0, u * 1.2);
    headPivot.add(centerSkull);

    const skullL = new THREE.Group();
    skullL.position.set(-12.5 * u, 29 * u, 0.5 * u);
    skullL.add(b.makeSkinMesh(WITHER_LAYOUT.skull, mat, 0, 0, 0, u * 0.92));

    const skullR = new THREE.Group();
    skullR.position.set(12.5 * u, 29 * u, 0.5 * u);
    skullR.add(b.makeSkinMesh(WITHER_LAYOUT.skull, mat, 0, 0, 0, u * 0.92));

    extraHeads.push(skullL, skullR);
    bodyRoot.add(crossbar, spine, rib1, rib2, rib3, tail, headPivot, skullL, skullR);

    for (let i = 0; i < 6; i++) {
      const s = b.makeBox(2.2, 2.2, 2.2, i % 2 === 0 ? smokeMat : ribGlowMat);
      s.castShadow = false;
      s.receiveShadow = false;
      bodyRoot.add(s);
      particles.push(s);
    }
    nametagY = 4.15;
  } else {
    // ENDER DRAGON: iconic massive articulated winged dragon!
    const atlas = getDragonAtlas();
    const mat = b.makeStdMat({
      map: atlas.map,
      emissive: '#a855f7',
      emissiveMap: atlas.emissiveMap,
      emissiveIntensity: 2.2,
      roughness: 0.72,
      metalness: 0.14,
    });
    const scaleDark = b.makeStdMat({ color: '#141418', roughness: 0.78, metalness: 0.12 });
    const boneGrey = b.makeStdMat({ color: '#8f939e', roughness: 0.65, metalness: 0.1 });

    const u = PX * 1.48;
    // Armored torso + dorsal spines
    const body = b.makeSkinMesh(DRAGON_LAYOUT.body, mat, 0, 0, 0, u);
    bodyRoot.add(body);
    for (let i = 0; i < 3; i++) {
      bodyRoot.add(b.makeBox(2.4, 3.8, 4.8, boneGrey, 0, 9.5 * u, (-8 + i * 8) * u, u));
    }

    // Long segmented neck (5 articulated blocks)
    let parentObj: THREE.Object3D = bodyRoot;
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Group();
      if (i === 0) seg.position.set(0, 1.5 * u, -14 * u);
      else seg.position.set(0, 0.3 * u, -6.5 * u);
      seg.add(b.makeBox(7.2, 7.2, 7, scaleDark, 0, 0, -3.2 * u, u));
      seg.add(b.makeBox(1.8, 3.2, 3.6, boneGrey, 0, 4.8 * u, -3.2 * u, u));
      parentObj.add(seg);
      neckSegments.push(seg);
      parentObj = seg;
    }

    // Iconic Ender Dragon head + long snout + horns + articulated hinged jaw
    headPivot = new THREE.Group();
    headPivot.position.set(0, 0.5 * u, -6.5 * u);
    headPivot.add(b.makeSkinMesh(DRAGON_LAYOUT.head, mat, 0, 0, -5 * u, u));
    headPivot.add(b.makeBox(8.5, 4.2, 9.5, scaleDark, 0, 1.6 * u, -14.5 * u, u));
    headPivot.add(b.makeBox(1.8, 1.4, 2.2, boneGrey, -2.5 * u, 4.1 * u, -17.5 * u, u));
    headPivot.add(b.makeBox(1.8, 1.4, 2.2, boneGrey, 2.5 * u, 4.1 * u, -17.5 * u, u));
    // Swept horns
    headPivot.add(b.makeBox(2, 3.2, 5.5, boneGrey, -3.8 * u, 6.2 * u, -2.5 * u, u));
    headPivot.add(b.makeBox(2, 3.2, 5.5, boneGrey, 3.8 * u, 6.2 * u, -2.5 * u, u));
    // Hinged lower jaw
    jawPivot = new THREE.Group();
    jawPivot.position.set(0, -1.8 * u, -8.5 * u);
    jawPivot.add(b.makeBox(8, 2.8, 10, scaleDark, 0, -1.2 * u, -5.2 * u, u));
    headPivot.add(jawPivot);
    parentObj.add(headPivot);

    // Dual massive articulated bent flapping wings with purple webbing accents
    wingLPivot = new THREE.Group();
    wingLPivot.position.set(-8 * u, 4.5 * u, -6 * u);
    wingLPivot.add(b.makeBox(22, 3, 3, boneGrey, -11 * u, 0, 0, u));
    wingLPivot.add(b.makeSkinMesh(DRAGON_LAYOUT.membrane, mat, -11.5 * u, -0.5 * u, 8 * u, u));
    wingLOuter = new THREE.Group();
    wingLOuter.position.set(-22 * u, 0, 0);
    wingLOuter.add(b.makeBox(22, 2.4, 2.4, boneGrey, -11 * u, 0, 0, u));
    const lOutMem = b.makeSkinMesh(DRAGON_LAYOUT.membrane, mat, -11 * u, -0.4 * u, 8 * u, u);
    lOutMem.scale.x = 0.92;
    wingLOuter.add(lOutMem);
    wingLPivot.add(wingLOuter);

    wingRPivot = new THREE.Group();
    wingRPivot.position.set(8 * u, 4.5 * u, -6 * u);
    wingRPivot.add(b.makeBox(22, 3, 3, boneGrey, 11 * u, 0, 0, u));
    wingRPivot.add(b.makeSkinMesh(DRAGON_LAYOUT.membrane, mat, 11.5 * u, -0.5 * u, 8 * u, u));
    wingROuter = new THREE.Group();
    wingROuter.position.set(22 * u, 0, 0);
    wingROuter.add(b.makeBox(22, 2.4, 2.4, boneGrey, 11 * u, 0, 0, u));
    const rOutMem = b.makeSkinMesh(DRAGON_LAYOUT.membrane, mat, 11 * u, -0.4 * u, 8 * u, u);
    rOutMem.scale.x = 0.92;
    wingROuter.add(rOutMem);
    wingRPivot.add(wingROuter);

    bodyRoot.add(wingLPivot, wingRPivot);

    // 4 tucked flying legs/claws
    for (const [lx, lz] of [[-5.5, -8], [5.5, -8], [-6, 9], [6, 9]]) {
      const leg = b.makeBox(4.5, 8, 4.5, scaleDark, lx * u, -8 * u, lz * u, u);
      leg.rotation.x = 0.65;
      bodyRoot.add(leg);
    }

    // Long articulated swaying tail (7 tapered segments)
    let tailParent: THREE.Object3D = bodyRoot;
    for (let i = 0; i < 7; i++) {
      const seg = new THREE.Group();
      if (i === 0) seg.position.set(0, 0, 14 * u);
      else seg.position.set(0, 0, 7.2 * u);
      const sz = Math.max(3.2, 7.2 - i * 0.6);
      seg.add(b.makeBox(sz, sz * 0.9, 7.5, scaleDark, 0, 0, 3.6 * u, u));
      seg.add(b.makeBox(1.5, 2.6, 3.2, boneGrey, 0, sz * 0.52 * u, 3.6 * u, u));
      tailParent.add(seg);
      tailSegments.push(seg);
      tailParent = seg;
    }

    nametagY = 3.05;
  }

  const tag = createNametag();
  tag.sprite.position.set(0, nametagY, 0);
  tag.sprite.scale.set(2.9, 0.62, 1);
  root.add(tag.sprite);

  let animTime = 0;
  let lastFlashKey = '';

  return {
    root,
    kind: bossType,
    isBoss: true,
    setShadowsEnabled: b.setShadowsEnabled,
    updateAnimation: (dt, moveSpeed, hitFlash, _fuseRatio = 0, attackPulse = 0) => {
      animTime += dt * Math.max(2.2, moveSpeed * 1.4);

      // Boss hit flash (crisp red tint ~120ms) or Wither charge pale-blue flare
      const fk = hitFlash ? 'hit' : bossType === 'wither' && attackPulse > 0.15 ? 'wither_charge' : 'none';
      if (fk !== lastFlashKey) {
        lastFlashKey = fk;
        if (fk === 'hit') b.applyFlash('#ef4444', 0.85);
        else if (fk === 'wither_charge') b.applyFlash('#7dd3fc', 1.65);
        else b.applyFlash(null);
      }

      if (bossType === 'ender_dragon' && wingLPivot && wingRPivot && wingLOuter && wingROuter) {
        const innerFlap = Math.sin(animTime * 1.65) * 0.48;
        const outerFlap = Math.sin(animTime * 1.65 - 0.85) * 0.52;
        wingLPivot.rotation.z = innerFlap;
        wingLOuter.rotation.z = outerFlap;
        wingRPivot.rotation.z = -innerFlap;
        wingROuter.rotation.z = -outerFlap;
        bodyRoot.position.y = Math.sin(animTime * 0.9) * 0.34;

        for (let i = 0; i < neckSegments.length; i++) {
          neckSegments[i].rotation.x = Math.sin(animTime * 0.95 - i * 0.45) * 0.06;
        }
        for (let i = 0; i < tailSegments.length; i++) {
          tailSegments[i].rotation.y = Math.sin(animTime * 1.1 - i * 0.5) * 0.11;
        }
        if (jawPivot) {
          jawPivot.rotation.x = -(0.12 + attackPulse * 0.55 + Math.abs(Math.sin(animTime * 0.8)) * 0.08);
        }
      } else if (bossType === 'wither') {
        bodyRoot.position.y = Math.sin(animTime * 0.9) * 0.28;
        bodyRoot.scale.setScalar(1 + attackPulse * 0.08);
        if (headPivot) {
          headPivot.rotation.y = Math.sin(animTime * 0.6) * 0.12;
        }
        for (let i = 0; i < extraHeads.length; i++) {
          extraHeads[i].rotation.y = Math.sin(animTime * 0.85 + i * 2.1) * 0.28;
          extraHeads[i].rotation.x = Math.cos(animTime * 0.65 + i) * 0.1;
        }
      } else if (bossType === 'ravager') {
        const amp = Math.min(1, moveSpeed / 3.4);
        const swing = Math.sin(animTime) * (0.05 + amp * 0.48);
        limbs[0].rotation.x = swing;
        limbs[1].rotation.x = swing;
        limbs[2].rotation.x = -swing;
        limbs[3].rotation.x = -swing;
        bodyRoot.position.y = Math.abs(Math.sin(animTime)) * 0.14 * amp;
        if (jawPivot) {
          jawPivot.rotation.x = -(attackPulse * 0.48 + Math.abs(Math.sin(animTime * 0.7)) * 0.08);
        }
      } else if (bossType === 'wither_skeleton') {
        const amp = Math.min(1, moveSpeed / 3.2);
        const swing = Math.sin(animTime) * (0.05 + amp * 0.5);
        limbs[0].rotation.x = swing;
        limbs[1].rotation.x = -swing;
        if (limbs[2]) limbs[2].rotation.x = -swing * 0.5;
        if (jawPivot) {
          // Right sword arm swings down on attackPulse
          jawPivot.rotation.x = Math.PI / 2 - 0.15 - attackPulse * 0.85;
        }
      } else if (bossType === 'enderman_sovereign') {
        const amp = Math.min(1, moveSpeed / 3.5);
        const swing = Math.sin(animTime) * (0.05 + amp * 0.55);
        limbs[0].rotation.x = swing;
        limbs[1].rotation.x = -swing;
        limbs[2].rotation.x = -swing * 0.75;
        limbs[3].rotation.x = swing * 0.75;
        if (jawPivot) {
          const targetY = 4 * PX * 1.28 + (attackPulse > 0 ? 1 : 0.3) * 2.4 * PX * 1.28;
          jawPivot.position.y = THREE.MathUtils.damp(jawPivot.position.y, targetY, 12, dt);
        }
      }

      if (particles.length > 0) {
        for (let i = 0; i < particles.length; i++) {
          const ang = animTime * 0.88 + (i * Math.PI * 2) / particles.length;
          const rad = bossType === 'wither' ? 1.85 : bossType === 'wither_skeleton' ? 0.95 : 1.45;
          particles[i].position.set(
            Math.cos(ang) * rad,
            1.65 + ((animTime * 0.55 + i * 0.7) % 2.1),
            Math.sin(ang) * rad
          );
          particles[i].rotation.y += dt * 2.8;
        }
      }
    },
    updateNametag: (label, hp, maxHp) => {
      tag.update(label, hp, maxHp, true);
    },
    dispose: () => {
      b.dispose();
      tag.dispose();
    },
  };
}
