import * as THREE from 'three';
import { GraphicsQuality } from '../shared/settings';
import { MapId } from '../shared/types';
import {
  BlockType,
  generateVoxelMap,
  getBlock,
  isEmissiveBlock,
  isTranslucentBlock,
} from '../shared/voxelMap';
import { createVoxelAtlas } from './textures';

export interface BuiltMap {
  group: THREE.Group;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  fogDensity: number;
  sunDir: THREE.Vector3;
  sunColor: string;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunLightColor: string;
  sunLightIntensity: number;
  updateAtmosphere?: (elapsedSec: number) => void;
  dispose: () => void;
}

export interface MapAtmosphere {
  zenith: string;
  midSky: string;
  horizon: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  fogDensity: number;
  groundColor: string;
  cloudTop: string;
  cloudBottom: string;
  cloudOpacity: number;
  sunDir: [number, number, number];
  sunColor: string;
  sunLightColor: string;
  sunLightIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  lightColor: string;
  lightIntensity: number;
}

const GOLDEN_SUN: [number, number, number] = [38, 22, 26];

export const MAP_ATMOSPHERES: Record<MapId, MapAtmosphere> = {
  // === 5 NEW LARGE Call of Duty-Inspired Minecraft Maps ===
  crossfire: {
    zenith: '#1a52ab',
    midSky: '#7ab9ed',
    horizon: '#fbd3a4',
    fogColor: '#dfc3a4',
    fogNear: 52,
    fogFar: 138,
    fogDensity: 0.0086,
    groundColor: '#8d7354',
    cloudTop: '#fffaf0',
    cloudBottom: '#f2c9a6',
    cloudOpacity: 0.9,
    sunDir: [42, 19, 22],
    sunColor: '#ffdfb0',
    sunLightColor: '#ffe0b0',
    sunLightIntensity: 2.15,
    hemiSky: '#8cc4ff',
    hemiGround: '#5c4c38',
    hemiIntensity: 0.62,
    lightColor: '#fbbf24',
    lightIntensity: 2.7,
  },
  estate: {
    zenith: '#17549e',
    midSky: '#76bded',
    horizon: '#fae2ba',
    fogColor: '#c9dfc9',
    fogNear: 56,
    fogFar: 146,
    fogDensity: 0.0076,
    groundColor: '#365e26',
    cloudTop: '#fffdf7',
    cloudBottom: '#e5d4be',
    cloudOpacity: 0.9,
    sunDir: [36, 22, 26],
    sunColor: '#ffe8bd',
    sunLightColor: '#ffe4b8',
    sunLightIntensity: 2.12,
    hemiSky: '#90cbff',
    hemiGround: '#3d5932',
    hemiIntensity: 0.66,
    lightColor: '#fb923c',
    lightIntensity: 2.6,
  },
  wasteland: {
    zenith: '#215ea8',
    midSky: '#8cc3eb',
    horizon: '#fce0a8',
    fogColor: '#dfd2b2',
    fogNear: 58,
    fogFar: 152,
    fogDensity: 0.0072,
    groundColor: '#807036',
    cloudTop: '#fffaf0',
    cloudBottom: '#efd1aa',
    cloudOpacity: 0.86,
    sunDir: [44, 18, 18],
    sunColor: '#ffe3a8',
    sunLightColor: '#ffe1a6',
    sunLightIntensity: 2.2,
    hemiSky: '#9ad0ff',
    hemiGround: '#63562c',
    hemiIntensity: 0.64,
    lightColor: '#facc15',
    lightIntensity: 2.5,
  },
  overgrown: {
    zenith: '#1d4f8f',
    midSky: '#7cb5db',
    horizon: '#f2d9b4',
    fogColor: '#b8cbb5',
    fogNear: 52,
    fogFar: 140,
    fogDensity: 0.0084,
    groundColor: '#3c5e31',
    cloudTop: '#f5f8f2',
    cloudBottom: '#d4cabd',
    cloudOpacity: 0.9,
    sunDir: [-38, 21, 24],
    sunColor: '#ffe4ba',
    sunLightColor: '#ffdfba',
    sunLightIntensity: 2.02,
    hemiSky: '#94c4e8',
    hemiGround: '#40543a',
    hemiIntensity: 0.64,
    lightColor: '#86efac',
    lightIntensity: 2.3,
  },
  quarry: {
    zenith: '#234a7a',
    midSky: '#84aecf',
    horizon: '#f5cb9c',
    fogColor: '#c4bab0',
    fogNear: 56,
    fogFar: 148,
    fogDensity: 0.0078,
    groundColor: '#5c6066',
    cloudTop: '#faf6f0',
    cloudBottom: '#d8beaa',
    cloudOpacity: 0.88,
    sunDir: [40, 20, -24],
    sunColor: '#ffdbb0',
    sunLightColor: '#ffdfb3',
    sunLightIntensity: 2.1,
    hemiSky: '#98c2eb',
    hemiGround: '#4d5056',
    hemiIntensity: 0.62,
    lightColor: '#fbbf24',
    lightIntensity: 2.8,
  },

  // === 10 Call of Duty-Inspired Minecraft Maps ===
  town: {
    zenith: '#1a56b0',
    midSky: '#74b9f0',
    horizon: '#f9cfa0',
    fogColor: '#e2c9ad',
    fogNear: 46,
    fogFar: 132,
    fogDensity: 0.0082,
    groundColor: '#4e5b42',
    cloudTop: '#fffaf0',
    cloudBottom: '#f2c8ab',
    cloudOpacity: 0.9,
    sunDir: [38, 20, 24],
    sunColor: '#ffdfb0',
    sunLightColor: '#ffe2b8',
    sunLightIntensity: 2.05,
    hemiSky: '#8ec5fc',
    hemiGround: '#59503d',
    hemiIntensity: 0.62,
    lightColor: '#fbbf24',
    lightIntensity: 2.6,
  },
  nukeblock: {
    zenith: '#1854b5',
    midSky: '#7cc0f5',
    horizon: '#fde2b8',
    fogColor: '#d7e2ec',
    fogNear: 50,
    fogFar: 140,
    fogDensity: 0.0068,
    groundColor: '#4c7c32',
    cloudTop: '#ffffff',
    cloudBottom: '#e9cfbd',
    cloudOpacity: 0.92,
    sunDir: [34, 28, 24],
    sunColor: '#fff1cc',
    sunLightColor: '#ffe5bf',
    sunLightIntensity: 2.1,
    hemiSky: '#8ec5fc',
    hemiGround: '#4b5e43',
    hemiIntensity: 0.66,
    lightColor: '#facc15',
    lightIntensity: 2.4,
  },
  containers: {
    zenith: '#284a75',
    midSky: '#80a6c7',
    horizon: '#e6c3a1',
    fogColor: '#b7b9bf',
    fogNear: 42,
    fogFar: 118,
    fogDensity: 0.0095,
    groundColor: '#3f4752',
    cloudTop: '#f1f5f9',
    cloudBottom: '#cbb5ad',
    cloudOpacity: 0.88,
    sunDir: [30, 26, -24],
    sunColor: '#ffe4c4',
    sunLightColor: '#ffdfbd',
    sunLightIntensity: 1.92,
    hemiSky: '#98b8dc',
    hemiGround: '#434a54',
    hemiIntensity: 0.58,
    lightColor: '#fbbf24',
    lightIntensity: 2.6,
  },
  rustoutpost: {
    zenith: '#335c91',
    midSky: '#b79f89',
    horizon: '#f5be82',
    fogColor: '#ddb284',
    fogNear: 38,
    fogFar: 118,
    fogDensity: 0.0102,
    groundColor: '#a67b4b',
    cloudTop: '#ffeed9',
    cloudBottom: '#dba078',
    cloudOpacity: 0.78,
    sunDir: [42, 18, 20],
    sunColor: '#ffd499',
    sunLightColor: '#ffcf94',
    sunLightIntensity: 2.2,
    hemiSky: '#e8c49a',
    hemiGround: '#6e5134',
    hemiIntensity: 0.62,
    lightColor: '#f59e0b',
    lightIntensity: 2.8,
  },
  terminal: {
    zenith: '#1a498f',
    midSky: '#7ab3e8',
    horizon: '#f7d8b5',
    fogColor: '#d0dce8',
    fogNear: 50,
    fogFar: 138,
    fogDensity: 0.0066,
    groundColor: '#56616e',
    cloudTop: '#ffffff',
    cloudBottom: '#e5d4d1',
    cloudOpacity: 0.9,
    sunDir: [-36, 26, 26],
    sunColor: '#ffe8c4',
    sunLightColor: '#ffe6c7',
    sunLightIntensity: 2.0,
    hemiSky: '#9bcafa',
    hemiGround: '#596169',
    hemiIntensity: 0.68,
    lightColor: '#38bdf8',
    lightIntensity: 2.4,
  },
  range: {
    zenith: '#1d56a3',
    midSky: '#82bceb',
    horizon: '#f8d2a2',
    fogColor: '#d4cab8',
    fogNear: 48,
    fogFar: 134,
    fogDensity: 0.0074,
    groundColor: '#6d6243',
    cloudTop: '#fffaf2',
    cloudBottom: '#ecc5a7',
    cloudOpacity: 0.88,
    sunDir: GOLDEN_SUN,
    sunColor: '#ffdfb0',
    sunLightColor: '#ffe1b5',
    sunLightIntensity: 2.05,
    hemiSky: '#8ec5fc',
    hemiGround: '#5a533c',
    hemiIntensity: 0.62,
    lightColor: '#fb923c',
    lightIntensity: 2.6,
  },
  raidvilla: {
    zenith: '#1551ad',
    midSky: '#6ebcf5',
    horizon: '#fde4c2',
    fogColor: '#cde2f2',
    fogNear: 54,
    fogFar: 146,
    fogDensity: 0.0058,
    groundColor: '#4c7a38',
    cloudTop: '#ffffff',
    cloudBottom: '#ecd6cf',
    cloudOpacity: 0.86,
    sunDir: [34, 30, 26],
    sunColor: '#fff2cf',
    sunLightColor: '#ffe8c4',
    sunLightIntensity: 2.12,
    hemiSky: '#96ceff',
    hemiGround: '#4b5e43',
    hemiIntensity: 0.7,
    lightColor: '#22d3ee',
    lightIntensity: 2.2,
  },
  crashalley: {
    zenith: '#2f4570',
    midSky: '#a8968a',
    horizon: '#f2b885',
    fogColor: '#cfab8e',
    fogNear: 40,
    fogFar: 120,
    fogDensity: 0.0096,
    groundColor: '#7a634c',
    cloudTop: '#f5e6d8',
    cloudBottom: '#c79579',
    cloudOpacity: 0.82,
    sunDir: [40, 17, -22],
    sunColor: '#ffc98d',
    sunLightColor: '#ffd09c',
    sunLightIntensity: 2.0,
    hemiSky: '#c7b09d',
    hemiGround: '#5c4b3b',
    hemiIntensity: 0.56,
    lightColor: '#f97316',
    lightIntensity: 2.8,
  },
  highrise: {
    zenith: '#163d82',
    midSky: '#6ca4db',
    horizon: '#f7c9a1',
    fogColor: '#c3c8d4',
    fogNear: 52,
    fogFar: 144,
    fogDensity: 0.0068,
    groundColor: '#363f4c',
    cloudTop: '#fff7ee',
    cloudBottom: '#dcbab0',
    cloudOpacity: 0.88,
    sunDir: [-38, 22, -24],
    sunColor: '#ffdbb0',
    sunLightColor: '#ffe0ba',
    sunLightIntensity: 2.0,
    hemiSky: '#8bbdf2',
    hemiGround: '#444b57',
    hemiIntensity: 0.62,
    lightColor: '#60a5fa',
    lightIntensity: 2.5,
  },
  hijacked: {
    zenith: '#1256b8',
    midSky: '#5db9f5',
    horizon: '#fce4c4',
    fogColor: '#9ed0f0',
    fogNear: 54,
    fogFar: 150,
    fogDensity: 0.0056,
    groundColor: '#0369a1',
    cloudTop: '#ffffff',
    cloudBottom: '#e8d7d6',
    cloudOpacity: 0.86,
    sunDir: [36, 28, 28],
    sunColor: '#fff1cc',
    sunLightColor: '#ffe8c2',
    sunLightIntensity: 2.15,
    hemiSky: '#8fd1ff',
    hemiGround: '#246696',
    hemiIntensity: 0.72,
    lightColor: '#38bdf8',
    lightIntensity: 2.2,
  },

  // === Original 8 Maps ===
  outpost: {
    zenith: '#154894',
    midSky: '#6db2e8',
    horizon: '#f5d2ab',
    fogColor: '#9dc4dc',
    fogNear: 52,
    fogFar: 135,
    fogDensity: 0.0068,
    groundColor: '#2f5b20',
    cloudTop: '#fffaf0',
    cloudBottom: '#e5cdb9',
    cloudOpacity: 0.9,
    sunDir: GOLDEN_SUN,
    sunColor: '#ffefd0',
    sunLightColor: '#ffe2b8',
    sunLightIntensity: 2.0,
    hemiSky: '#8ec5fc',
    hemiGround: '#4b5e43',
    hemiIntensity: 0.6,
    lightColor: '#fbbf24',
    lightIntensity: 2.6,
  },
  canyon: {
    zenith: '#194c94',
    midSky: '#7db8e6',
    horizon: '#f5c795',
    fogColor: '#c9b89c',
    fogNear: 52,
    fogFar: 135,
    fogDensity: 0.0074,
    groundColor: '#a68952',
    cloudTop: '#fff5e6',
    cloudBottom: '#dfbe9f',
    cloudOpacity: 0.85,
    sunDir: [38, 24, 22],
    sunColor: '#ffe5ba',
    sunLightColor: '#ffe0b3',
    sunLightIntensity: 2.05,
    hemiSky: '#98c7f2',
    hemiGround: '#75603e',
    hemiIntensity: 0.6,
    lightColor: '#fbbf24',
    lightIntensity: 2.6,
  },
  frost: {
    zenith: '#143d78',
    midSky: '#73b1e3',
    horizon: '#e8e0dc',
    fogColor: '#b3cde0',
    fogNear: 50,
    fogFar: 130,
    fogDensity: 0.0075,
    groundColor: '#9cb1c7',
    cloudTop: '#f5f9ff',
    cloudBottom: '#cfd8eb',
    cloudOpacity: 0.9,
    sunDir: [34, 30, 24],
    sunColor: '#fff3db',
    sunLightColor: '#fff0d8',
    sunLightIntensity: 1.98,
    hemiSky: '#a8d1f7',
    hemiGround: '#6c7e91',
    hemiIntensity: 0.65,
    lightColor: '#60a5fa',
    lightIntensity: 2.4,
  },
  magma: {
    zenith: '#1c0c0b',
    midSky: '#3b1510',
    horizon: '#8a2d18',
    fogColor: '#451811',
    fogNear: 36,
    fogFar: 105,
    fogDensity: 0.012,
    groundColor: '#1f1918',
    cloudTop: '#6b3123',
    cloudBottom: '#3d1912',
    cloudOpacity: 0.72,
    sunDir: [20, 28, -18],
    sunColor: '#fb923c',
    sunLightColor: '#ffb074',
    sunLightIntensity: 1.65,
    hemiSky: '#a84c2e',
    hemiGround: '#2e1612',
    hemiIntensity: 0.45,
    lightColor: '#f97316',
    lightIntensity: 4.0,
  },
  snowbunker: {
    zenith: '#1b3556',
    midSky: '#789ec2',
    horizon: '#dce3ed',
    fogColor: '#a6bed4',
    fogNear: 42,
    fogFar: 118,
    fogDensity: 0.0085,
    groundColor: '#a8b9cb',
    cloudTop: '#edf3fa',
    cloudBottom: '#c2cfde',
    cloudOpacity: 0.92,
    sunDir: [-28, 30, 26],
    sunColor: '#e0f2fe',
    sunLightColor: '#f0f7ff',
    sunLightIntensity: 1.95,
    hemiSky: '#b0cfe8',
    hemiGround: '#6d7b8c',
    hemiIntensity: 0.64,
    lightColor: '#38bdf8',
    lightIntensity: 2.4,
  },
  rooftops: {
    zenith: '#070918',
    midSky: '#15143b',
    horizon: '#3c2561',
    fogColor: '#1a173d',
    fogNear: 38,
    fogFar: 110,
    fogDensity: 0.0105,
    groundColor: '#0c0d1f',
    cloudTop: '#3c3178',
    cloudBottom: '#1c1840',
    cloudOpacity: 0.68,
    sunDir: [-20, 26, -32],
    sunColor: '#22d3ee',
    sunLightColor: '#98e8ff',
    sunLightIntensity: 1.45,
    hemiSky: '#4358a8',
    hemiGround: '#1a1630',
    hemiIntensity: 0.5,
    lightColor: '#22d3ee',
    lightIntensity: 3.6,
  },
  desert: {
    zenith: '#214473',
    midSky: '#8bb8db',
    horizon: '#f7c589',
    fogColor: '#d4b387',
    fogNear: 48,
    fogFar: 130,
    fogDensity: 0.008,
    groundColor: '#b79158',
    cloudTop: '#fff3df',
    cloudBottom: '#e3b68d',
    cloudOpacity: 0.82,
    sunDir: [40, 22, 18],
    sunColor: '#fde68a',
    sunLightColor: '#ffdaa6',
    sunLightIntensity: 2.1,
    hemiSky: '#b0cff0',
    hemiGround: '#755c3c',
    hemiIntensity: 0.6,
    lightColor: '#f59e0b',
    lightIntensity: 2.8,
  },
  cargo: {
    zenith: '#2a3d54',
    midSky: '#718ca6',
    horizon: '#d8c2b0',
    fogColor: '#8d9fb0',
    fogNear: 46,
    fogFar: 125,
    fogDensity: 0.0085,
    groundColor: '#454e59',
    cloudTop: '#e8edf2',
    cloudBottom: '#b8b2b5',
    cloudOpacity: 0.88,
    sunDir: [28, 30, -22],
    sunColor: '#ffe9d0',
    sunLightColor: '#ffead2',
    sunLightIntensity: 1.92,
    hemiSky: '#98b4d0',
    hemiGround: '#4a525e',
    hemiIntensity: 0.58,
    lightColor: '#fbbf24',
    lightIntensity: 2.6,
  },
};

const SKY_VERTEX_SHADER = `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = `
  uniform vec3 uZenith;
  uniform vec3 uMidSky;
  uniform vec3 uHorizon;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uHighShader;
  varying vec3 vWorldDir;

  void main() {
    vec3 d = normalize(vWorldDir);
    float h = clamp(d.y, 0.0, 1.0);
    // Smooth 3-stop gradient: warm peach/gold horizon -> pastel sky blue -> deep azure zenith
    vec3 lower = mix(uHorizon, uMidSky, smoothstep(0.0, 0.28, h));
    vec3 sky = mix(lower, uZenith, smoothstep(0.22, 0.88, h));

    float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
    if (uHighShader > 0.5) {
      // Warm horizon scattering glow toward sun
      float horizGlow = pow(sunDot, 4.0) * (1.0 - smoothstep(0.0, 0.52, h)) * 0.28;
      float halo = pow(sunDot, 16.0) * 0.20 + pow(sunDot, 96.0) * 0.26;
      float disc = smoothstep(0.9980, 0.9993, sunDot);
      sky = min(sky + uSunColor * (horizGlow + halo), vec3(0.96));
      sky += uSunColor * (disc * 0.88);
    } else {
      float halo = pow(sunDot, 36.0) * 0.16;
      float disc = smoothstep(0.9985, 0.9995, sunDot);
      sky = min(sky + uSunColor * halo, vec3(0.92));
      sky += uSunColor * (disc * 0.72);
    }

    if (d.y < 0.0) {
      sky = mix(uHorizon, uHorizon * 0.45, clamp(-d.y * 4.5, 0.0, 1.0));
    }

    gl_FragColor = vec4(sky, 1.0);
  }
`;

interface FaceDef {
  dir: [number, number, number];
  uvKind: 'top' | 'bottom' | 'side';
  shade: number;
  corners: Array<[number, number, number]>;
  uvs: Array<[number, number]>;
}

const FACES: FaceDef[] = [
  {
    dir: [0, 1, 0],
    uvKind: 'top',
    shade: 1.0,
    corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  {
    dir: [0, -1, 0],
    uvKind: 'bottom',
    shade: 0.58,
    corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  {
    dir: [1, 0, 0],
    uvKind: 'side',
    shade: 0.88,
    corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  {
    dir: [-1, 0, 0],
    uvKind: 'side',
    shade: 0.78,
    corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  {
    dir: [0, 0, 1],
    uvKind: 'side',
    shade: 0.94,
    corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  {
    dir: [0, 0, -1],
    uvKind: 'side',
    shade: 0.72,
    corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
    uvs: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
];

interface MeshArrays {
  pos: number[];
  norm: number[];
  uv: number[];
  col: number[];
  idx: number[];
}

function makeArrays(): MeshArrays {
  return { pos: [], norm: [], uv: [], col: [], idx: [] };
}

function vertexAoFactor(
  grid: Uint8Array,
  x: number,
  y: number,
  z: number,
  n: [number, number, number],
  corner: [number, number, number]
): number {
  const isSolidOcc = (bx: number, by: number, bz: number) => {
    const b = getBlock(grid, bx, by, bz);
    return b !== 0 && !isTranslucentBlock(b);
  };
  const sx = corner[0] === 0 ? -1 : 1;
  const sy = corner[1] === 0 ? -1 : 1;
  const sz = corner[2] === 0 ? -1 : 1;
  let occ = 0;
  if (n[1] !== 0) {
    if (isSolidOcc(x + sx, y + n[1], z)) occ++;
    if (isSolidOcc(x, y + n[1], z + sz)) occ++;
    if (isSolidOcc(x + sx, y + n[1], z + sz)) occ++;
  } else if (n[0] !== 0) {
    if (isSolidOcc(x + n[0], y + sy, z)) occ++;
    if (isSolidOcc(x + n[0], y, z + sz)) occ++;
    if (isSolidOcc(x + n[0], y + sy, z + sz)) occ++;
  } else {
    if (isSolidOcc(x + sx, y, z + n[2])) occ++;
    if (isSolidOcc(x, y + sy, z + n[2])) occ++;
    if (isSolidOcc(x + sx, y + sy, z + n[2])) occ++;
  }
  return occ === 0 ? 1.0 : occ === 1 ? 0.86 : occ === 2 ? 0.72 : 0.6;
}

function buildBufferGeometry(a: MeshArrays): THREE.BufferGeometry | null {
  if (a.idx.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(a.norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(a.uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(a.col, 3));
  geo.setIndex(a.idx);
  geo.computeBoundingSphere();
  return geo;
}

function createSoftGlowTexture(inner: string, outer: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, outer);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildVoxelArena(
  mapId: MapId,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  quality: GraphicsQuality = 'ultra',
  isPhoneMode = false,
  shaderLevel: 'high' | 'low' = 'high'
): BuiltMap {
  const group = new THREE.Group();
  const mapData = generateVoxelMap(mapId);
  const atlas = createVoxelAtlas(renderer, quality, isPhoneMode, shaderLevel);
  const atmo = MAP_ATMOSPHERES[mapId];
  const enableShadows = !isSoftwareGl && quality !== 'performance' && shaderLevel === 'high';
  const highShaders = shaderLevel === 'high';

  const geometries: THREE.BufferGeometry[] = [];
  const extraTextures: THREE.Texture[] = [];
  const extraMaterials: THREE.Material[] = [];
  const glowCoords: Array<[number, number, number, string]> = [];
  const CHUNK_SIZE = 16;

  for (let cz0 = mapData.minZ; cz0 < mapData.minZ + mapData.sizeZ; cz0 += CHUNK_SIZE) {
    for (let cx0 = mapData.minX; cx0 < mapData.minX + mapData.sizeX; cx0 += CHUNK_SIZE) {
      const solid = makeArrays();
      const emissive = makeArrays();
      const translucent = makeArrays();

      for (let y = mapData.minY; y < mapData.minY + mapData.sizeY; y++) {
        for (let z = cz0; z < Math.min(cz0 + CHUNK_SIZE, mapData.minZ + mapData.sizeZ); z++) {
          for (let x = cx0; x < Math.min(cx0 + CHUNK_SIZE, mapData.minX + mapData.sizeX); x++) {
            const bt = getBlock(mapData.grid, x, y, z);
            if (bt === 0) continue;
            const em = isEmissiveBlock(bt);
            const tr = isTranslucentBlock(bt);
            const target = em ? emissive : tr ? translucent : solid;
            const vary =
              bt === 1 || bt === 4 || bt === 8 || bt === 10 || bt === 16 || bt === 24 || bt === 26 || bt === 42 || bt === 44 || bt === 46;
            const hashShade = vary
              ? 0.94 + (Math.abs(Math.sin(x * 12.9898 + y * 78.233 + z * 37.719)) % 1) * 0.08
              : 1.0;

            if (highShaders && (bt === 13 || bt === 35) && glowCoords.length < 28 && y >= 1) {
              if ((Math.abs(x * 7 + z * 13 + y) % 3) === 0) {
                glowCoords.push([x + 0.5, y + 0.5, z + 0.5, bt === 13 ? '#fef08a' : '#ffcf70']);
              }
            }

            for (let f = 0; f < FACES.length; f++) {
              const face = FACES[f];
              const nx = x + face.dir[0];
              const ny = y + face.dir[1];
              const nz = z + face.dir[2];
              const neighbor = getBlock(mapData.grid, nx, ny, nz);
              if (tr) {
                // Only cull internal faces between identical translucent blocks
                if (neighbor === bt || (neighbor !== 0 && !isTranslucentBlock(neighbor))) continue;
              } else {
                // Solid/emissive faces stay visible behind glass & water
                if (neighbor !== 0 && !isTranslucentBlock(neighbor)) continue;
              }

              const [u0, v0, u1, v1] = atlas.getFaceUv(bt as Exclude<BlockType, 0>, face.uvKind);
              const baseIdx = target.pos.length / 3;

              for (let c = 0; c < 4; c++) {
                const corner = face.corners[c];
                target.pos.push(x + corner[0], y + corner[1], z + corner[2]);
                target.norm.push(face.dir[0], face.dir[1], face.dir[2]);
                const cu = face.uvs[c][0] === 0 ? u0 : u1;
                const cv = face.uvs[c][1] === 0 ? v0 : v1;
                target.uv.push(cu, cv);

                const ao = em || tr ? 1.0 : vertexAoFactor(mapData.grid, x, y, z, face.dir, corner);
                const lum = em ? 1.0 : face.shade * ao * hashShade;
                target.col.push(lum, lum, lum);
              }
              target.idx.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
            }
          }
        }
      }

      const solidGeo = buildBufferGeometry(solid);
      if (solidGeo) {
        geometries.push(solidGeo);
        const mesh = new THREE.Mesh(solidGeo, atlas.material);
        mesh.frustumCulled = true;
        mesh.receiveShadow = enableShadows;
        mesh.castShadow = enableShadows;
        group.add(mesh);
      }

      const emGeo = buildBufferGeometry(emissive);
      if (emGeo) {
        geometries.push(emGeo);
        const emMesh = new THREE.Mesh(emGeo, atlas.emissiveMaterial);
        emMesh.frustumCulled = true;
        group.add(emMesh);
      }

      const trGeo = buildBufferGeometry(translucent);
      if (trGeo) {
        geometries.push(trGeo);
        const trMesh = new THREE.Mesh(trGeo, atlas.translucentMaterial);
        trMesh.frustumCulled = true;
        trMesh.renderOrder = 2;
        group.add(trMesh);
      }
    }
  }

  // Extended horizon plane
  const outerGroundGeo = new THREE.PlaneGeometry(460, 460);
  const outerGroundMat = new THREE.MeshBasicMaterial({ color: atmo.groundColor });
  const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.05;
  group.add(outerGround);

  // Smooth gradient sky dome (azure zenith -> pastel blue -> warm peach/gold horizon)
  const sunDirVec = new THREE.Vector3(...atmo.sunDir).normalize();
  const skyGeo = new THREE.SphereGeometry(220, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(atmo.zenith) },
      uMidSky: { value: new THREE.Color(atmo.midSky) },
      uHorizon: { value: new THREE.Color(atmo.horizon) },
      uSunDir: { value: sunDirVec.clone() },
      uSunColor: { value: new THREE.Color(atmo.sunColor) },
      uHighShader: { value: highShaders ? 1.0 : 0.0 },
    },
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // Soft additive sun glow sprite aligned with sky sun disc
  const sunGlowTex = createSoftGlowTexture('rgba(255,248,220,0.95)', 'rgba(255,205,130,0.36)');
  extraTextures.push(sunGlowTex);
  const sunSpriteMat = new THREE.SpriteMaterial({
    map: sunGlowTex,
    color: new THREE.Color(atmo.sunColor),
    transparent: true,
    opacity: highShaders ? 0.85 : 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  extraMaterials.push(sunSpriteMat);
  const sunSprite = new THREE.Sprite(sunSpriteMat);
  sunSprite.position.copy(sunDirVec).multiplyScalar(195);
  sunSprite.scale.set(highShaders ? 48 : 28, highShaders ? 48 : 28, 1);
  group.add(sunSprite);

  // Layered drifting voxel clouds (bright white sunlit top + warm peach/lavender underside)
  const cloudGroup = new THREE.Group();
  const cloudTopGeo = new THREE.BoxGeometry(1, 0.72, 1);
  const cloudBotGeo = new THREE.BoxGeometry(1.02, 0.45, 1.02);
  const cloudTopMat = new THREE.MeshBasicMaterial({
    color: atmo.cloudTop,
    transparent: true,
    opacity: atmo.cloudOpacity,
  });
  const cloudBotMat = new THREE.MeshBasicMaterial({
    color: atmo.cloudBottom,
    transparent: true,
    opacity: Math.max(0.5, atmo.cloudOpacity - 0.14),
  });
  const cloudCount = highShaders ? 28 : 18;
  const cloudsTop = new THREE.InstancedMesh(cloudTopGeo, cloudTopMat, cloudCount);
  const cloudsBot = new THREE.InstancedMesh(cloudBotGeo, cloudBotMat, cloudCount);
  const dummy = new THREE.Object3D();
  const cloudSpread = mapData.isLarge ? 19 : 15;
  const cloudBase = mapData.isLarge ? 34 : 28;
  for (let i = 0; i < cloudCount; i++) {
    const angle = (i / cloudCount) * Math.PI * 2 + (i % 3) * 0.12;
    const rad = cloudBase + (i % 6) * cloudSpread;
    const cy = (mapData.isLarge ? 27 : 24) + (i % 3) * 4.5;
    const sx = 9 + (i % 4) * 3.8;
    const sz = 5.5 + ((i + 2) % 3) * 2.8;
    dummy.position.set(Math.cos(angle) * rad, cy + 0.35, Math.sin(angle) * rad);
    dummy.scale.set(sx, 1.35, sz);
    dummy.updateMatrix();
    cloudsTop.setMatrixAt(i, dummy.matrix);

    dummy.position.set(Math.cos(angle) * rad, cy - 0.25, Math.sin(angle) * rad);
    dummy.scale.set(sx * 0.96, 0.9, sz * 0.96);
    dummy.updateMatrix();
    cloudsBot.setMatrixAt(i, dummy.matrix);
  }
  cloudsTop.instanceMatrix.needsUpdate = true;
  cloudsBot.instanceMatrix.needsUpdate = true;
  cloudsTop.frustumCulled = false;
  cloudsBot.frustumCulled = false;
  cloudGroup.add(cloudsTop, cloudsBot);
  group.add(cloudGroup);

  // Subtle warm volumetric golden-hour god rays streaming from the sun disc
  if (highShaders && !isSoftwareGl) {
    const rayGeo = new THREE.PlaneGeometry(mapData.isLarge ? 18 : 13, mapData.isLarge ? 92 : 68);
    geometries.push(rayGeo);
    const rayMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(atmo.sunColor),
      transparent: true,
      opacity: mapData.isLarge ? 0.055 : 0.04,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    extraMaterials.push(rayMat);
    const rayOffsets = [-18, 0, 18];
    for (let i = 0; i < rayOffsets.length; i++) {
      const ray = new THREE.Mesh(rayGeo, rayMat);
      ray.position
        .copy(sunDirVec)
        .multiplyScalar(mapData.isLarge ? 58 : 44)
        .add(new THREE.Vector3(rayOffsets[i], -6, -rayOffsets[i] * 0.5));
      ray.lookAt(rayOffsets[i] * 0.4, 2, 0);
      ray.rotateX(Math.PI * 0.48);
      group.add(ray);
    }
  }

  // Subtle warm glow sprites around glowing windows / lanterns in High Shaders
  if (highShaders && glowCoords.length > 0) {
    const lampTex = createSoftGlowTexture('rgba(255,235,165,0.65)', 'rgba(255,175,75,0.18)');
    extraTextures.push(lampTex);
    const lampMat = new THREE.SpriteMaterial({
      map: lampTex,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    extraMaterials.push(lampMat);
    const maxSprites = 20;
    for (let i = 0; i < Math.min(glowCoords.length, maxSprites); i++) {
      const [gx, gy, gz] = glowCoords[i];
      const sp = new THREE.Sprite(lampMat);
      sp.position.set(gx, gy, gz);
      sp.scale.set(2.4, 2.4, 1);
      group.add(sp);
    }
  }

  const beaconLights: THREE.PointLight[] = [];
  if (quality !== 'performance') {
    const beaconCoords =
      mapData.isLarge && mapData.hardpoints.length > 0
        ? mapData.hardpoints.map((hp) => [hp.x, 4.5, hp.z] as [number, number, number])
        : ([
            [0.5, 3.2, 0.5],
            [-14.5, 2.5, -14.5],
            [15.5, 2.5, 15.5],
          ] as Array<[number, number, number]>);
    for (const [lx, ly, lz] of beaconCoords) {
      const pl = new THREE.PointLight(atmo.lightColor, atmo.lightIntensity, mapData.isLarge ? 22 : 16, 1.5);
      pl.position.set(lx, ly, lz);
      group.add(pl);
      beaconLights.push(pl);
    }
  }

  return {
    group,
    fogColor: atmo.fogColor,
    fogNear: atmo.fogNear,
    fogFar: atmo.fogFar,
    fogDensity: atmo.fogDensity,
    sunDir: sunDirVec,
    sunColor: atmo.sunColor,
    hemiSky: atmo.hemiSky,
    hemiGround: atmo.hemiGround,
    hemiIntensity: atmo.hemiIntensity,
    sunLightColor: atmo.sunLightColor,
    sunLightIntensity: atmo.sunLightIntensity,
    updateAtmosphere: (elapsedSec: number) => {
      cloudGroup.rotation.y = elapsedSec * 0.009;
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      geometries.length = 0;
      outerGroundGeo.dispose();
      outerGroundMat.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      cloudTopGeo.dispose();
      cloudBotGeo.dispose();
      cloudTopMat.dispose();
      cloudBotMat.dispose();
      for (const t of extraTextures) t.dispose();
      for (const m of extraMaterials) m.dispose();
      atlas.dispose();
      beaconLights.length = 0;
    },
  };
}
