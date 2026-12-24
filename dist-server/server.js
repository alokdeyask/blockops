// server.ts
import "dotenv/config";
import crypto from "crypto";
import express from "express";
import fs from "fs";
import http from "http";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import zlib from "zlib";
import { WebSocketServer, WebSocket } from "ws";

// src/shared/types.ts
var MAX_HP = 200;
var MAX_SHIELD = 100;
var STANDARD_ENEMY_DAMAGE = 15;
var PLAYER_EYE_HEIGHT = 1.62;
var PLAYER_CROUCH_EYE_HEIGHT = 1.12;
var PLAYER_HEIGHT = 1.85;
var PLAYER_CROUCH_HEIGHT = 1.32;
var PLAYER_RADIUS = 0.34;
var BOSS_ROTATION = [
  "ravager",
  "wither_skeleton",
  "enderman_sovereign",
  "wither",
  "ender_dragon"
];
var BOSS_META = {
  ravager: {
    name: "Ravager",
    abilityLabel: "Charge & Shockwave",
    baseHp: 560,
    speed: 3.7,
    accent: "#94a3b8"
  },
  wither_skeleton: {
    name: "Wither Skeleton Warlord",
    abilityLabel: "Sword Dash & Wither Decay",
    baseHp: 640,
    speed: 4.15,
    accent: "#475569"
  },
  enderman_sovereign: {
    name: "Enderman Sovereign",
    abilityLabel: "Teleport Ambush",
    baseHp: 720,
    speed: 4.4,
    accent: "#c084fc"
  },
  wither: {
    name: "The Wither",
    abilityLabel: "Tri-Head Wither Skulls",
    baseHp: 820,
    speed: 3.4,
    accent: "#a855f7"
  },
  ender_dragon: {
    name: "Ender Dragon",
    abilityLabel: "Dive & Dragon's Breath",
    baseHp: 960,
    speed: 5,
    accent: "#e879f9"
  }
};
var WEAPONS = {
  m4a1: {
    id: "m4a1",
    name: "M4A1 Tactical",
    shortName: "M4A1",
    category: "assault",
    damage: 34,
    headshotMult: 1.65,
    fireRateMs: 95,
    magSize: 30,
    reserveAmmo: 150,
    reloadMs: 1650,
    spreadHip: 0.022,
    spreadAds: 25e-4,
    adsFov: 52,
    recoilPitch: 0.016,
    recoilYaw: 6e-3,
    pellets: 1,
    range: 120,
    automatic: true,
    moveSpeedMult: 1,
    description: "Balanced tactical carbine with crisp red-dot ADS and steady recoil."
  },
  ak47: {
    id: "ak47",
    name: "AK-47 Heavy",
    shortName: "AK-47",
    category: "assault",
    damage: 44,
    headshotMult: 1.7,
    fireRateMs: 120,
    magSize: 28,
    reserveAmmo: 140,
    reloadMs: 1850,
    spreadHip: 0.028,
    spreadAds: 38e-4,
    adsFov: 54,
    recoilPitch: 0.024,
    recoilYaw: 0.011,
    pellets: 1,
    range: 120,
    automatic: true,
    moveSpeedMult: 0.96,
    description: "High-caliber rifle that shreds 200 HP armor in 5 body shots or 3 headshots."
  },
  mp5: {
    id: "mp5",
    name: "MP5 Block SMG",
    shortName: "MP5",
    category: "smg",
    damage: 25,
    headshotMult: 1.55,
    fireRateMs: 70,
    magSize: 35,
    reserveAmmo: 175,
    reloadMs: 1400,
    spreadHip: 0.024,
    spreadAds: 45e-4,
    adsFov: 56,
    recoilPitch: 0.012,
    recoilYaw: 7e-3,
    pellets: 1,
    range: 80,
    automatic: true,
    moveSpeedMult: 1.08,
    description: "Ultra-fast CQB submachine gun built for aggressive flanking."
  },
  awp: {
    id: "awp",
    name: "AWP Block Sniper",
    shortName: "AWP",
    category: "sniper",
    damage: 115,
    headshotMult: 1.85,
    fireRateMs: 1150,
    magSize: 5,
    reserveAmmo: 25,
    reloadMs: 2250,
    spreadHip: 0.08,
    spreadAds: 4e-4,
    adsFov: 24,
    recoilPitch: 0.055,
    recoilYaw: 0.012,
    pellets: 1,
    range: 180,
    automatic: false,
    moveSpeedMult: 0.9,
    description: "Bolt-action marksman rifle. 2.8x scope zoom and 200+ lethal headshots."
  },
  shotgun: {
    id: "shotgun",
    name: "M870 Breacher",
    shortName: "M870",
    category: "shotgun",
    damage: 20,
    headshotMult: 1.4,
    fireRateMs: 760,
    magSize: 6,
    reserveAmmo: 36,
    reloadMs: 1950,
    spreadHip: 0.072,
    spreadAds: 0.048,
    adsFov: 60,
    recoilPitch: 0.048,
    recoilYaw: 0.018,
    pellets: 8,
    range: 42,
    automatic: false,
    moveSpeedMult: 1.02,
    description: "8-pellet pump shotgun engineered for tight courtyard & building clears."
  },
  pistol: {
    id: "pistol",
    name: "G18 Tactical",
    shortName: "G18",
    category: "sidearm",
    damage: 28,
    headshotMult: 1.6,
    fireRateMs: 160,
    magSize: 15,
    reserveAmmo: 75,
    reloadMs: 1150,
    spreadHip: 0.018,
    spreadAds: 3e-3,
    adsFov: 58,
    recoilPitch: 0.014,
    recoilYaw: 5e-3,
    pellets: 1,
    range: 75,
    automatic: false,
    moveSpeedMult: 1.1,
    description: "Reliable semi-auto backup sidearm with rapid draw and reload."
  },
  scarh: {
    id: "scarh",
    name: "SCAR-H Tactical",
    shortName: "SCAR-H",
    category: "assault",
    damage: 42,
    headshotMult: 1.72,
    fireRateMs: 112,
    magSize: 24,
    reserveAmmo: 120,
    reloadMs: 1750,
    spreadHip: 0.02,
    spreadAds: 18e-4,
    adsFov: 48,
    recoilPitch: 0.019,
    recoilYaw: 7e-3,
    pellets: 1,
    range: 145,
    automatic: true,
    moveSpeedMult: 0.95,
    description: "Accurate mid-to-long range heavy battle rifle in desert tan."
  },
  vector: {
    id: "vector",
    name: "KRISS Vector SMG",
    shortName: "VECTOR",
    category: "smg",
    damage: 21,
    headshotMult: 1.5,
    fireRateMs: 52,
    magSize: 32,
    reserveAmmo: 192,
    reloadMs: 1320,
    spreadHip: 0.03,
    spreadAds: 55e-4,
    adsFov: 57,
    recoilPitch: 9e-3,
    recoilYaw: 6e-3,
    pellets: 1,
    range: 62,
    automatic: true,
    moveSpeedMult: 1.1,
    description: "Blistering close-range SMG that shreds rushers in a blink."
  },
  m249: {
    id: "m249",
    name: "M249 SAW LMG",
    shortName: "M249",
    category: "lmg",
    damage: 32,
    headshotMult: 1.55,
    fireRateMs: 88,
    magSize: 100,
    reserveAmmo: 200,
    reloadMs: 2650,
    spreadHip: 0.034,
    spreadAds: 5e-3,
    adsFov: 54,
    recoilPitch: 0.015,
    recoilYaw: 9e-3,
    pellets: 1,
    range: 115,
    automatic: true,
    moveSpeedMult: 0.87,
    description: "100-round drum mag built to mow down big mob waves and bosses."
  },
  deagle: {
    id: "deagle",
    name: "Desert Eagle .50",
    shortName: "DEAGLE",
    category: "sidearm",
    damage: 62,
    headshotMult: 1.9,
    fireRateMs: 320,
    magSize: 7,
    reserveAmmo: 49,
    reloadMs: 1450,
    spreadHip: 0.024,
    spreadAds: 22e-4,
    adsFov: 54,
    recoilPitch: 0.036,
    recoilYaw: 0.01,
    pellets: 1,
    range: 95,
    automatic: false,
    moveSpeedMult: 1.07,
    description: "Heavy chrome semi-auto hand cannon with brutal headshot damage."
  },
  m16: {
    id: "m16",
    name: "M16A4 Burst",
    shortName: "M16",
    category: "assault",
    damage: 33,
    headshotMult: 1.75,
    fireRateMs: 360,
    burstCount: 3,
    burstGapMs: 58,
    magSize: 30,
    reserveAmmo: 150,
    reloadMs: 1680,
    spreadHip: 0.02,
    spreadAds: 16e-4,
    adsFov: 49,
    recoilPitch: 0.014,
    recoilYaw: 4e-3,
    pellets: 1,
    range: 140,
    automatic: false,
    moveSpeedMult: 1,
    description: "Crisp 3-round burst rifle with razor-tight accuracy and high headshot lethality."
  },
  famas: {
    id: "famas",
    name: "FAMAS G2",
    shortName: "FAMAS",
    category: "assault",
    damage: 29,
    headshotMult: 1.65,
    fireRateMs: 280,
    burstCount: 3,
    burstGapMs: 46,
    magSize: 30,
    reserveAmmo: 150,
    reloadMs: 1720,
    spreadHip: 0.024,
    spreadAds: 28e-4,
    adsFov: 52,
    recoilPitch: 0.015,
    recoilYaw: 7e-3,
    pellets: 1,
    range: 115,
    automatic: true,
    moveSpeedMult: 1.03,
    description: "Bullpup French rifle unleashing ultra-fast 3-round bursts on demand."
  },
  aug: {
    id: "aug",
    name: "AUG A3 Optic",
    shortName: "AUG",
    category: "assault",
    damage: 36,
    headshotMult: 1.7,
    fireRateMs: 102,
    magSize: 30,
    reserveAmmo: 150,
    reloadMs: 1700,
    spreadHip: 0.019,
    spreadAds: 14e-4,
    adsFov: 44,
    recoilPitch: 0.014,
    recoilYaw: 5e-3,
    pellets: 1,
    range: 140,
    automatic: true,
    moveSpeedMult: 1,
    description: "Integrated tactical optic bullpup AR built for mid-long range beamers."
  },
  hk416: {
    id: "hk416",
    name: "HK416 Ops",
    shortName: "HK416",
    category: "assault",
    damage: 35,
    headshotMult: 1.68,
    fireRateMs: 90,
    magSize: 30,
    reserveAmmo: 150,
    reloadMs: 1580,
    spreadHip: 0.018,
    spreadAds: 19e-4,
    adsFov: 50,
    recoilPitch: 0.012,
    recoilYaw: 4e-3,
    pellets: 1,
    range: 128,
    automatic: true,
    moveSpeedMult: 1.01,
    description: "Special-ops piston carbine featuring silky tight, controllable recoil."
  },
  grau: {
    id: "grau",
    name: "Grau 5.56",
    shortName: "GRAU",
    category: "assault",
    damage: 31,
    headshotMult: 1.62,
    fireRateMs: 86,
    magSize: 30,
    reserveAmmo: 180,
    reloadMs: 1520,
    spreadHip: 0.017,
    spreadAds: 15e-4,
    adsFov: 51,
    recoilPitch: 0.011,
    recoilYaw: 4e-3,
    pellets: 1,
    range: 132,
    automatic: true,
    moveSpeedMult: 1.05,
    description: "Lightweight modular rifle combining SMG mobility with laser AR control."
  },
  p90: {
    id: "p90",
    name: "FN P90",
    shortName: "P90",
    category: "smg",
    damage: 22,
    headshotMult: 1.5,
    fireRateMs: 64,
    magSize: 50,
    reserveAmmo: 200,
    reloadMs: 1620,
    spreadHip: 0.025,
    spreadAds: 5e-3,
    adsFov: 56,
    recoilPitch: 0.01,
    recoilYaw: 6e-3,
    pellets: 1,
    range: 75,
    automatic: true,
    moveSpeedMult: 1.08,
    description: "Compact PDW with a massive 50-round top-mounted translucent magazine."
  },
  mp7: {
    id: "mp7",
    name: "MP7 Laser SMG",
    shortName: "MP7",
    category: "smg",
    damage: 23,
    headshotMult: 1.6,
    fireRateMs: 60,
    magSize: 40,
    reserveAmmo: 200,
    reloadMs: 1380,
    spreadHip: 0.019,
    spreadAds: 32e-4,
    adsFov: 55,
    recoilPitch: 85e-4,
    recoilYaw: 4e-3,
    pellets: 1,
    range: 84,
    automatic: true,
    moveSpeedMult: 1.1,
    description: "High-velocity PDW delivering laser-accurate rapid fire on the move."
  },
  uzi: {
    id: "uzi",
    name: "Mini UZI",
    shortName: "UZI",
    category: "smg",
    damage: 24,
    headshotMult: 1.5,
    fireRateMs: 68,
    magSize: 32,
    reserveAmmo: 192,
    reloadMs: 1340,
    spreadHip: 0.032,
    spreadAds: 65e-4,
    adsFov: 58,
    recoilPitch: 0.014,
    recoilYaw: 0.01,
    pellets: 1,
    range: 64,
    automatic: true,
    moveSpeedMult: 1.12,
    description: "Featherweight classic street SMG built for fast rushing and hipfire sprays."
  },
  bizon: {
    id: "bizon",
    name: "PP-19 Bizon",
    shortName: "BIZON",
    category: "smg",
    damage: 24,
    headshotMult: 1.52,
    fireRateMs: 78,
    magSize: 64,
    reserveAmmo: 192,
    reloadMs: 1700,
    spreadHip: 0.026,
    spreadAds: 48e-4,
    adsFov: 56,
    recoilPitch: 0.011,
    recoilYaw: 6e-3,
    pellets: 1,
    range: 74,
    automatic: true,
    moveSpeedMult: 1.07,
    description: "High-capacity 64-round helical mag SMG for non-stop squad clears."
  },
  spas12: {
    id: "spas12",
    name: "SPAS-12 Combat",
    shortName: "SPAS-12",
    category: "shotgun",
    damage: 19,
    headshotMult: 1.45,
    fireRateMs: 420,
    magSize: 8,
    reserveAmmo: 40,
    reloadMs: 2100,
    spreadHip: 0.068,
    spreadAds: 0.044,
    adsFov: 58,
    recoilPitch: 0.045,
    recoilYaw: 0.016,
    pellets: 8,
    range: 46,
    automatic: false,
    moveSpeedMult: 1,
    description: "Heavy semi-auto tactical shotgun with heat-shielded barrel and rapid follow-ups."
  },
  aa12: {
    id: "aa12",
    name: "AA-12 Auto Drum",
    shortName: "AA-12",
    category: "shotgun",
    damage: 14,
    headshotMult: 1.35,
    fireRateMs: 210,
    magSize: 20,
    reserveAmmo: 60,
    reloadMs: 2350,
    spreadHip: 0.078,
    spreadAds: 0.056,
    adsFov: 60,
    recoilPitch: 0.032,
    recoilYaw: 0.014,
    pellets: 6,
    range: 38,
    automatic: true,
    moveSpeedMult: 0.94,
    description: "Relentless full-auto drum shotgun that vaporizes hordes in tight corridors."
  },
  doublebarrel: {
    id: "doublebarrel",
    name: "725 Double Barrel",
    shortName: "DBARREL",
    category: "shotgun",
    damage: 25,
    headshotMult: 1.5,
    fireRateMs: 260,
    magSize: 2,
    reserveAmmo: 28,
    reloadMs: 1480,
    spreadHip: 0.062,
    spreadAds: 0.036,
    adsFov: 56,
    recoilPitch: 0.072,
    recoilYaw: 0.02,
    pellets: 10,
    range: 36,
    automatic: false,
    moveSpeedMult: 1.04,
    description: "Devastating break-action twin barrel delivering massive close-range blasts."
  },
  kar98k: {
    id: "kar98k",
    name: "Kar98k Marksman",
    shortName: "KAR98K",
    category: "sniper",
    damage: 105,
    headshotMult: 2,
    fireRateMs: 820,
    magSize: 5,
    reserveAmmo: 30,
    reloadMs: 1900,
    spreadHip: 0.065,
    spreadAds: 6e-4,
    adsFov: 28,
    recoilPitch: 0.044,
    recoilYaw: 0.01,
    pellets: 1,
    range: 170,
    automatic: false,
    moveSpeedMult: 0.96,
    description: "Fast snappy bolt-action rifle designed for agile quick-scope headshots."
  },
  barrett: {
    id: "barrett",
    name: "Barrett .50 Cal",
    shortName: "BARRETT",
    category: "sniper",
    damage: 145,
    headshotMult: 2,
    fireRateMs: 560,
    magSize: 5,
    reserveAmmo: 25,
    reloadMs: 2550,
    spreadHip: 0.095,
    spreadAds: 4e-4,
    adsFov: 20,
    recoilPitch: 0.078,
    recoilYaw: 0.018,
    pellets: 1,
    range: 200,
    automatic: false,
    moveSpeedMult: 0.84,
    description: "Heavy semi-auto anti-materiel cannon with massive kick and boss-shredding rounds."
  },
  sks: {
    id: "sks",
    name: "SKS Tactical DMR",
    shortName: "SKS",
    category: "sniper",
    damage: 64,
    headshotMult: 1.9,
    fireRateMs: 215,
    magSize: 15,
    reserveAmmo: 75,
    reloadMs: 1750,
    spreadHip: 0.036,
    spreadAds: 14e-4,
    adsFov: 40,
    recoilPitch: 0.025,
    recoilYaw: 7e-3,
    pellets: 1,
    range: 155,
    automatic: false,
    moveSpeedMult: 0.98,
    description: "Fast tactical semi-auto marksman rifle excelling at mid-to-long tap fire."
  },
  pkm: {
    id: "pkm",
    name: "PKM Heavy LMG",
    shortName: "PKM",
    category: "lmg",
    damage: 40,
    headshotMult: 1.65,
    fireRateMs: 108,
    magSize: 100,
    reserveAmmo: 200,
    reloadMs: 2850,
    spreadHip: 0.038,
    spreadAds: 42e-4,
    adsFov: 52,
    recoilPitch: 0.02,
    recoilYaw: 0.01,
    pellets: 1,
    range: 135,
    automatic: true,
    moveSpeedMult: 0.84,
    description: "Heavy-hitting belt-fed LMG tearing through armored mobs and bosses."
  },
  rpd: {
    id: "rpd",
    name: "RPD Drum LMG",
    shortName: "RPD",
    category: "lmg",
    damage: 34,
    headshotMult: 1.6,
    fireRateMs: 92,
    magSize: 75,
    reserveAmmo: 225,
    reloadMs: 2350,
    spreadHip: 0.031,
    spreadAds: 44e-4,
    adsFov: 53,
    recoilPitch: 0.016,
    recoilYaw: 8e-3,
    pellets: 1,
    range: 120,
    automatic: true,
    moveSpeedMult: 0.89,
    description: "Reliable Russian drum-fed LMG balancing steady fire rate and strong DPS."
  },
  rpg7: {
    id: "rpg7",
    name: "RPG-7 Launcher",
    shortName: "RPG-7",
    category: "special",
    damage: 210,
    headshotMult: 1,
    fireRateMs: 1450,
    magSize: 1,
    reserveAmmo: 8,
    reloadMs: 2450,
    spreadHip: 0.012,
    spreadAds: 3e-3,
    adsFov: 52,
    recoilPitch: 0.085,
    recoilYaw: 0.02,
    pellets: 1,
    range: 140,
    automatic: false,
    moveSpeedMult: 0.85,
    explosiveRadius: 5.5,
    description: "Explosive rocket launcher with smoke trail & huge AoE blast \u2014 devastating vs bosses!"
  },
  crossbow: {
    id: "crossbow",
    name: "Tactical Crossbow",
    shortName: "XBOW",
    category: "special",
    damage: 118,
    headshotMult: 2,
    fireRateMs: 680,
    magSize: 1,
    reserveAmmo: 24,
    reloadMs: 1380,
    spreadHip: 0.02,
    spreadAds: 1e-3,
    adsFov: 44,
    recoilPitch: 0.022,
    recoilYaw: 5e-3,
    pellets: 1,
    range: 115,
    automatic: false,
    moveSpeedMult: 1.06,
    silent: true,
    description: "Whisper-quiet carbon-fiber crossbow firing lethal high-impact bolts."
  },
  glock18: {
    id: "glock18",
    name: "Glock 18 Auto",
    shortName: "GLOCK18",
    category: "sidearm",
    damage: 20,
    headshotMult: 1.5,
    fireRateMs: 62,
    magSize: 20,
    reserveAmmo: 100,
    reloadMs: 1220,
    spreadHip: 0.032,
    spreadAds: 8e-3,
    adsFov: 59,
    recoilPitch: 0.013,
    recoilYaw: 9e-3,
    pellets: 1,
    range: 62,
    automatic: true,
    moveSpeedMult: 1.12,
    description: "Full-auto pocket SMG sidearm with furious close-quarters burst potential."
  },
  magnum: {
    id: "magnum",
    name: ".357 Magnum",
    shortName: ".357",
    category: "sidearm",
    damage: 74,
    headshotMult: 2,
    fireRateMs: 440,
    magSize: 6,
    reserveAmmo: 42,
    reloadMs: 1620,
    spreadHip: 0.022,
    spreadAds: 18e-4,
    adsFov: 54,
    recoilPitch: 0.044,
    recoilYaw: 0.012,
    pellets: 1,
    range: 92,
    automatic: false,
    moveSpeedMult: 1.08,
    description: "Heavy chrome revolver delivering punishing armor-piercing shots."
  },
  plasma: {
    id: "plasma",
    name: "X-9 Plasma Pulse",
    shortName: "PLASMA",
    category: "plasma",
    damage: 48,
    headshotMult: 1.75,
    fireRateMs: 105,
    magSize: 40,
    reserveAmmo: 200,
    reloadMs: 1350,
    spreadHip: 0.014,
    spreadAds: 12e-4,
    adsFov: 50,
    recoilPitch: 0.01,
    recoilYaw: 4e-3,
    pellets: 1,
    range: 145,
    automatic: true,
    moveSpeedMult: 1.04,
    description: "High-tech Supply Drop pulse rifle with hyper-accurate plasma bolts."
  }
};
var SIDEARM_WEAPONS = ["pistol", "deagle", "glock18", "magnum"];
var SUPPLY_WEAPONS = [
  "plasma",
  "rpg7",
  "barrett",
  "aa12",
  "pkm",
  "m249",
  "rpd",
  "scarh",
  "hk416",
  "grau",
  "aug",
  "m16",
  "famas",
  "p90",
  "mp7",
  "vector",
  "bizon",
  "uzi",
  "spas12",
  "doublebarrel",
  "kar98k",
  "sks",
  "crossbow",
  "deagle",
  "magnum",
  "glock18",
  "awp",
  "ak47",
  "shotgun",
  "mp5"
];
var ALL_MAPS = [
  "crossfire",
  "estate",
  "wasteland",
  "overgrown",
  "quarry",
  "town",
  "nukeblock",
  "containers",
  "rustoutpost",
  "terminal",
  "range",
  "raidvilla",
  "crashalley",
  "highrise",
  "hijacked",
  "magma",
  "snowbunker",
  "rooftops",
  "desert",
  "cargo",
  "outpost",
  "canyon",
  "frost"
];
var LARGE_MAPS = /* @__PURE__ */ new Set([
  "crossfire",
  "estate",
  "wasteland",
  "overgrown",
  "quarry"
]);

// src/shared/largeMaps.ts
var LARGE_MIN_X = -48;
var LARGE_MIN_Y = -2;
var LARGE_MIN_Z = -48;
var LARGE_SIZE_X = 96;
var LARGE_SIZE_Y = 24;
var LARGE_SIZE_Z = 96;
var LARGE_ARENA_HALF = 41;
function lIdx(x, y, z) {
  const gx = x - LARGE_MIN_X;
  const gy = y - LARGE_MIN_Y;
  const gz = z - LARGE_MIN_Z;
  if (gx < 0 || gx >= LARGE_SIZE_X || gy < 0 || gy >= LARGE_SIZE_Y || gz < 0 || gz >= LARGE_SIZE_Z) {
    return -1;
  }
  return (gy * LARGE_SIZE_Z + gz) * LARGE_SIZE_X + gx;
}
function setB(grid, x, y, z, t) {
  const i = lIdx(Math.floor(x), Math.floor(y), Math.floor(z));
  if (i >= 0) grid[i] = t;
}
function box(grid, x1, y1, z1, x2, y2, z2, t) {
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
function h2(x, z) {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}
function addPerimeterCliffs(grid, low, high, cap, treeKind) {
  for (let x = -48; x <= 47; x++) {
    for (let z = -48; z <= 47; z++) {
      const dist = Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5));
      if (dist > 42.2) {
        const h = Math.min(13, Math.floor(3 + h2(x, z) * 4.5 + (dist - 42) * 1.15));
        for (let y = 0; y <= h; y++) {
          setB(grid, x, y, z, y < h - 1 ? low : y === h - 1 ? high : cap);
        }
        if (treeKind !== "none" && dist > 44 && dist < 46.8 && h2(x * 3, z * 7) > 0.91) {
          if (treeKind === "spruce") buildSpruceTree(grid, x, h + 1, z, 6);
          else buildOakTree(grid, x, h + 1, z, 4, treeKind === "overgrown");
        }
      }
    }
  }
}
function buildOakTree(grid, tx, ty, tz, height, overgrown = false) {
  for (let i = 0; i < height; i++) setB(grid, tx, ty + i, tz, 7);
  const top = ty + height;
  const leaf = overgrown ? 45 : 8;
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
function buildSpruceTree(grid, tx, ty, tz, height = 6) {
  for (let i = 0; i < height; i++) setB(grid, tx, ty + i, tz, 40);
  const layers = [
    { dy: 2, r: 2 },
    { dy: 3, r: 2 },
    { dy: 4, r: 1 },
    { dy: 5, r: 1 },
    { dy: 6, r: 0 }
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
function buildVoxelCar(grid, x, y, z, alongZ, body) {
  if (alongZ) {
    box(grid, x, y, z, x + 2, y, z + 4, 16);
    box(grid, x, y, z + 1, x + 2, y, z + 3, body);
    box(grid, x, y + 1, z, x + 2, y + 1, z + 4, body);
    box(grid, x, y + 2, z + 1, x + 2, y + 2, z + 3, 33);
    box(grid, x, y + 2, z + 2, x + 2, y + 2, z + 2, body);
  } else {
    box(grid, x, y, z, x + 4, y, z + 2, 16);
    box(grid, x + 1, y, z, x + 3, y, z + 2, body);
    box(grid, x, y + 1, z, x + 4, y + 1, z + 2, body);
    box(grid, x + 1, y + 2, z, x + 3, y + 2, z + 2, 33);
    box(grid, x + 2, y + 2, z, x + 2, y + 2, z + 2, body);
  }
}
function buildStairRun(grid, x, yStart, z, dx, dz, steps, width, mat) {
  for (let i = 0; i < steps; i++) {
    const sx = x + dx * i;
    const sz = z + dz * i;
    const sy = yStart + i;
    if (dx !== 0) {
      box(grid, sx, Math.max(0, yStart), sz, sx, sy, sz + width - 1, mat);
    } else {
      box(grid, sx, Math.max(0, yStart), sz, sx + width - 1, sy, sz, mat);
    }
    if (dx !== 0) {
      box(grid, sx, sy + 1, sz, sx, sy + 3, sz + width - 1, 0);
    } else {
      box(grid, sx, sy + 1, sz, sx + width - 1, sy + 3, sz, 0);
    }
  }
}
function buildCrossfire(grid) {
  box(grid, -48, -2, -48, 47, -2, 47, 3);
  box(grid, -48, -1, -48, 47, -1, 47, 4);
  const streetY = (z) => {
    if (z < -16) return 0;
    if (z < 6) return 1;
    if (z < 26) return 2;
    return 3;
  };
  for (let z = -42; z <= 42; z++) {
    const sy = streetY(z);
    box(grid, -42, 0, z, 41, sy - 1, z, 4);
    box(grid, -42, sy, z, 41, sy, z, 10);
    box(grid, -9, sy, z, 9, sy, z, 22);
    box(grid, -7, sy, z, 7, sy, z, 24);
    if (Math.abs(z) % 4 < 2) {
      setB(grid, 0, sy, z, 25);
    }
    box(grid, -37, sy, z, -29, sy, z, 4);
    box(grid, 29, sy, z, 37, sy, z, 4);
  }
  addPerimeterCliffs(grid, 4, 10, 27, "none");
  const buildUrbanBuilding = (x1, z1, x2, z2, wall, accent, facesRight) => {
    const baseY = streetY(Math.floor((z1 + z2) * 0.5)) + 1;
    const f2Y = baseY + 4;
    const roofY = baseY + 8;
    box(grid, x1, baseY, z1, x2, roofY, z2, wall);
    box(grid, x1 + 1, baseY, z1 + 1, x2 - 1, f2Y - 1, z2 - 1, 0);
    box(grid, x1 + 1, f2Y + 1, z1 + 1, x2 - 1, roofY - 1, z2 - 1, 0);
    box(grid, x1 + 1, f2Y, z1 + 1, x2 - 1, f2Y, z2 - 1, 6);
    box(grid, x1, roofY, z1, x2, roofY, z2, accent);
    box(grid, x1 + 1, roofY, z1 + 1, x2 - 1, roofY, z2 - 1, 0);
    box(grid, x1 + 1, roofY - 1, z1 + 1, x2 - 1, roofY - 1, z2 - 1, 22);
    const midZ = Math.floor((z1 + z2) * 0.5);
    box(grid, x1, baseY, midZ - 1, x1, baseY + 2, midZ + 1, 0);
    box(grid, x2, baseY, midZ - 1, x2, baseY + 2, midZ + 1, 0);
    const midX = Math.floor((x1 + x2) * 0.5);
    box(grid, midX - 1, baseY, z1, midX + 1, baseY + 2, z1, 0);
    box(grid, midX - 1, baseY, z2, midX + 1, baseY + 2, z2, 0);
    const faceX = facesRight ? x2 : x1;
    for (let wz = z1 + 2; wz <= z2 - 2; wz += 4) {
      box(grid, faceX, f2Y + 1, wz, faceX, f2Y + 2, wz + 1, 0);
      setB(grid, faceX, f2Y + 2, z1 + 1, 35);
      setB(grid, faceX, baseY + 2, wz, 33);
    }
    setB(grid, midX, f2Y - 1, midZ, 13);
    setB(grid, midX, roofY - 2, midZ, 13);
    const stairX = facesRight ? x1 + 2 : x2 - 3;
    const stairZStart = z1 + 2;
    buildStairRun(grid, stairX, baseY, stairZStart, 0, 1, 4, 2, 6);
    box(grid, stairX, f2Y, stairZStart + 1, stairX + 1, f2Y, stairZStart + 5, 0);
  };
  buildUrbanBuilding(-26, -34, -11, -18, 10, 11, true);
  buildUrbanBuilding(-26, -12, -11, 8, 26, 27, true);
  buildUrbanBuilding(-26, 14, -11, 30, 4, 27, true);
  buildUrbanBuilding(11, -34, 26, -18, 26, 27, false);
  buildUrbanBuilding(11, -12, 26, 8, 10, 11, false);
  buildUrbanBuilding(11, 14, 26, 30, 37, 27, false);
  buildVoxelCar(grid, -5, streetY(-26) + 1, -28, true, 38);
  buildVoxelCar(grid, 2, streetY(-14) + 1, -16, true, 21);
  buildVoxelCar(grid, -5, streetY(18) + 1, 16, true, 37);
  buildVoxelCar(grid, 2, streetY(24) + 1, 22, false, 20);
  const busY = streetY(-2) + 1;
  for (let i = 0; i < 10; i++) {
    const bx = -4 + Math.floor(i * 0.72);
    const bz = -6 + i;
    box(grid, bx, busY, bz, bx + 2, busY, bz, 16);
    box(grid, bx, busY + 1, bz, bx + 2, busY + 1, bz, 39);
    box(grid, bx, busY + 2, bz, bx + 2, busY + 2, bz, i === 0 || i === 9 ? 39 : 33);
    box(grid, bx, busY + 3, bz, bx + 2, busY + 3, bz, 39);
  }
  for (const ax of [-33, 33]) {
    box(grid, ax - 1, streetY(-20) + 1, -20, ax + 1, streetY(-20) + 1, -19, 9);
    box(grid, ax - 1, streetY(0) + 1, -1, ax + 1, streetY(0) + 2, 0, 9);
    box(grid, ax - 1, streetY(20) + 1, 20, ax + 1, streetY(20) + 1, 21, 9);
  }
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
      { x: 33, y: 4.1, z: 34 }
    ],
    rawBravo: [
      { x: -3, y: 1.1, z: -38 },
      { x: 4, y: 1.1, z: -37 },
      { x: -18, y: 1.1, z: -38 },
      { x: 18, y: 1.1, z: -38 },
      { x: -33, y: 1.1, z: -36 },
      { x: 33, y: 1.1, z: -36 }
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
      { x: 6, y: 1.1, z: -12 }
    ],
    hardpoints: [
      { x: 0.5, z: -1.5, radius: 5.5 },
      { x: -33.5, z: 0.5, radius: 4.5 },
      { x: 33.5, z: 0.5, radius: 4.5 }
    ],
    dropAnchors: [
      { x: 0, y: 2.1, z: 6 },
      { x: -33, y: 2.1, z: 2 },
      { x: 33, y: 1.1, z: -10 },
      { x: 0, y: 1.1, z: -22 },
      { x: 0, y: 3.1, z: 24 }
    ]
  };
}
function buildEstate(grid) {
  box(grid, -48, -2, -48, 47, -2, 47, 3);
  box(grid, -48, -1, -48, 47, -1, 47, 2);
  const hillY = (z) => {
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
        setB(grid, x, -1, z, 2);
        setB(grid, x, 0, z, 34);
      } else {
        if (hy > 0) box(grid, x, 0, z, x, hy - 1, z, 2);
        setB(grid, x, hy, z, 1);
      }
    }
  }
  for (let z = -18; z <= 26; z++) {
    const hy = hillY(z);
    const wave = Math.round(Math.sin(z * 0.14) * 6);
    box(grid, wave - 2, hy, z, wave + 2, hy, z, 2);
    box(grid, -28, hy, z, -25, hy, z, 2);
    box(grid, 25, hy, z, 28, hy, z, 2);
  }
  addPerimeterCliffs(grid, 3, 2, 1, "spruce");
  const ly = 5;
  const lx1 = -13, lx2 = 13, lz1 = -33, lz2 = -17;
  box(grid, lx1 - 3, ly - 1, lz1 - 3, lx2 + 3, ly - 1, lz2 + 4, 5);
  box(grid, lx1 - 3, ly, lz1 - 3, lx2 + 3, ly, lz2 + 4, 41);
  box(grid, lx1, ly, lz1, lx2, ly + 8, lz2, 40);
  box(grid, lx1 + 1, ly + 1, lz1 + 1, lx2 - 1, ly + 3, lz2 - 1, 0);
  box(grid, lx1 + 1, ly + 5, lz1 + 1, lx2 - 1, ly + 7, lz2 - 1, 0);
  box(grid, lx1, ly + 1, lz1, lx2, ly + 2, lz1, 5);
  box(grid, lx1, ly + 1, lz2, lx2, ly + 2, lz2, 5);
  box(grid, lx1 + 1, ly + 4, lz1 + 1, lx2 - 1, ly + 4, lz2 - 1, 41);
  box(grid, lx1 - 1, ly + 8, lz1 - 1, lx2 + 1, ly + 8, lz2 + 1, 29);
  box(grid, lx1 + 2, ly + 9, lz1 + 2, lx2 - 2, ly + 9, lz2 - 2, 29);
  box(grid, -4, ly + 9, lz1 + 5, 4, ly + 9, lz2 - 5, 33);
  box(grid, lx2 - 2, ly, lz1 - 1, lx2, ly + 12, lz1 + 2, 4);
  setB(grid, lx2 - 1, ly + 1, lz1 + 1, 17);
  setB(grid, lx2 - 1, ly + 2, lz1 + 1, 13);
  box(grid, -2, ly + 1, lz2, 2, ly + 3, lz2, 0);
  box(grid, -2, ly + 1, lz1, 2, ly + 3, lz1, 0);
  box(grid, lx1, ly + 1, -26, lx1, ly + 3, -23, 0);
  box(grid, lx2, ly + 1, -26, lx2, ly + 3, -23, 0);
  for (let wx = lx1 + 3; wx <= lx2 - 3; wx += 4) {
    box(grid, wx, ly + 5, lz2, wx + 2, ly + 6, lz2, 0);
    box(grid, wx, ly + 2, lz2, wx + 1, ly + 2, lz2, 35);
  }
  box(grid, lx1 - 2, ly + 4, lz2, lx2 + 2, ly + 4, lz2 + 3, 41);
  for (let fx = lx1 - 2; fx <= lx2 + 2; fx += 2) {
    setB(grid, fx, ly + 5, lz2 + 3, 29);
  }
  buildStairRun(grid, lx1 + 2, ly + 1, lz2 - 7, 0, -1, 4, 2, 41);
  box(grid, lx1 + 2, ly + 4, lz2 - 11, lx1 + 3, ly + 4, lz2 - 6, 0);
  setB(grid, 0, ly + 3, -25, 13);
  setB(grid, 0, ly + 7, -25, 13);
  box(grid, -3, 4, lz2 + 5, 3, 4, lz2 + 5, 41);
  box(grid, -6, 1, 25, 6, 1, 35, 6);
  box(grid, -7, 1, 33, 7, 1, 40, 41);
  box(grid, -6, 2, 34, 6, 5, 39, 40);
  box(grid, -5, 2, 35, 5, 4, 38, 0);
  box(grid, -2, 2, 34, 2, 4, 34, 0);
  box(grid, -6, 5, 34, 6, 5, 39, 29);
  setB(grid, 0, 4, 36, 13);
  for (let fx = -24; fx <= -6; fx += 2) setB(grid, fx, hillY(4) + 1, 4, 29);
  for (let fx = 8; fx <= 26; fx += 2) setB(grid, fx, hillY(6) + 1, 6, 29);
  const trees = [
    [-34, -28, true],
    [-30, -18, true],
    [-22, -26, true],
    [-35, -4, false],
    [-18, -8, true],
    [-14, 4, false],
    [-32, 12, true],
    [-22, 18, false],
    [-14, 16, true],
    [34, -28, true],
    [30, -18, true],
    [22, -26, true],
    [35, -4, true],
    [18, -8, false],
    [14, 4, true],
    [32, 12, false],
    [22, 18, true],
    [14, 16, false],
    [-8, 12, true],
    [8, 12, false],
    [-6, -6, true],
    [6, -6, true]
  ];
  for (const [tx, tz, spruce] of trees) {
    const ty = hillY(tz) + 1;
    if (spruce) buildSpruceTree(grid, tx, ty, tz, 6 + Math.abs(tx) % 2);
    else buildOakTree(grid, tx, ty, tz, 4 + Math.abs(tz) % 2);
  }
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
      { x: -16, y: 1.1, z: 25 }
    ],
    rawBravo: [
      { x: 0, y: 5.1, z: -38 },
      { x: -16, y: 5.1, z: -36 },
      { x: 16, y: 5.1, z: -36 },
      { x: -24, y: 5.1, z: -30 },
      { x: 24, y: 5.1, z: -30 },
      { x: 0, y: 6.1, z: -26 }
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
      { x: 14, y: 4.1, z: -12 }
    ],
    hardpoints: [
      { x: 0.5, z: -25.5, radius: 5.5 },
      { x: 0.5, z: 3.5, radius: 5 },
      { x: 0.5, z: 30.5, radius: 4.8 }
    ],
    dropAnchors: [
      { x: 0, y: 3.1, z: 4 },
      { x: -22, y: 3.1, z: -4 },
      { x: 22, y: 3.1, z: -4 },
      { x: 0, y: 5.1, z: -14 },
      { x: 0, y: 2.1, z: 26 }
    ]
  };
}
function buildWasteland(grid) {
  box(grid, -48, -2, -48, 47, -2, 47, 3);
  box(grid, -48, -1, -48, 47, 1, 47, 2);
  box(grid, -42, 2, -42, 41, 2, 41, 1);
  box(grid, -34, 2, -32, -13, 2, -12, 42);
  box(grid, 13, 2, -32, 34, 2, -12, 42);
  box(grid, -34, 2, 12, -13, 2, 32, 42);
  box(grid, 13, 2, 12, 34, 2, 32, 42);
  box(grid, -30, 0, -2, 30, 2, 2, 0);
  box(grid, -30, -1, -2, 30, -1, 2, 2);
  box(grid, -2, 0, -28, 2, 2, 28, 0);
  box(grid, -2, -1, -28, 2, -1, 28, 2);
  for (let i = 0; i < 2; i++) {
    box(grid, -31 - i, i, -2, -31 - i, i, 2, 2);
    box(grid, 31 + i, i, -2, 31 + i, i, 2, 2);
    box(grid, -2, i, -29 - i, 2, i, -29 - i, 2);
    box(grid, -2, i, 29 + i, 2, i, 29 + i, 2);
  }
  box(grid, -9, 0, -9, 9, 3, 9, 5);
  box(grid, -7, 0, -7, 7, 2, 7, 0);
  box(grid, -9, 3, -9, 9, 3, 9, 22);
  box(grid, -9, 4, -9, 9, 4, 9, 44);
  box(grid, -7, 4, -7, 7, 4, 7, 0);
  for (const [lx, lz] of [[-5, -5], [5, -5], [-5, 5], [5, 5], [0, 0]]) {
    setB(grid, lx, 3, lz, 13);
  }
  box(grid, -2, 0, -9, 2, 2, -7, 0);
  box(grid, -9, 0, 4, -7, 2, 7, 0);
  box(grid, -12, 0, 4, -9, 2, 7, 0);
  box(grid, -11, 0, 4, -11, 0, 7, 4);
  box(grid, -12, 1, 4, -12, 1, 7, 4);
  box(grid, 7, 0, 4, 9, 2, 7, 0);
  box(grid, 9, 0, 4, 12, 2, 7, 0);
  box(grid, 11, 0, 4, 11, 0, 7, 4);
  box(grid, 12, 1, 4, 12, 1, 7, 4);
  buildStairRun(grid, 10, 2, -4, 0, -1, 2, 2, 4);
  for (const wx of [-22, 22]) {
    box(grid, wx, 3, -36, wx, 3, -18, 44);
    box(grid, wx, 3, 18, wx, 3, 36, 44);
  }
  for (const wz of [-20, 20]) {
    box(grid, -38, 3, wz, -26, 3, wz, 44);
    box(grid, 26, 3, wz, 38, 3, wz, 44);
  }
  const buildBarn = (bx1, bz1, bx2, bz2, wall) => {
    box(grid, bx1, 3, bz1, bx2, 7, bz2, wall);
    box(grid, bx1 + 1, 3, bz1 + 1, bx2 - 1, 6, bz2 - 1, 0);
    box(grid, bx1, 7, bz1, bx2, 7, bz2, 23);
    const mz = Math.floor((bz1 + bz2) * 0.5);
    box(grid, bx1, 3, mz - 2, bx1, 5, mz + 2, 0);
    box(grid, bx2, 3, mz - 2, bx2, 5, mz + 2, 0);
    box(grid, bx1 + 2, 3, bz1 + 2, bx1 + 3, 4, bz1 + 3, 43);
    setB(grid, Math.floor((bx1 + bx2) * 0.5), 6, mz, 13);
  };
  buildBarn(-36, -12, -28, -4, 26);
  buildBarn(28, 4, 36, 12, 47);
  for (const [hx, hz] of [
    [-16, -18],
    [16, -18],
    [-16, 18],
    [16, 18],
    [-26, -26],
    [26, -26],
    [-26, 26],
    [26, 26],
    [-14, 7],
    [14, -7],
    [-24, 9],
    [24, -9]
  ]) {
    box(grid, hx, 3, hz, hx + 2, 3, hz + 1, 43);
    setB(grid, hx + 1, 4, hz, 43);
  }
  addPerimeterCliffs(grid, 4, 2, 1, "oak");
  return {
    rawAlpha: [
      { x: -16, y: 3.1, z: 36 },
      { x: 0, y: 3.1, z: 37 },
      { x: 16, y: 3.1, z: 36 },
      { x: -28, y: 3.1, z: 34 },
      { x: 28, y: 3.1, z: 34 },
      { x: 0, y: 1.1, z: 24 }
    ],
    rawBravo: [
      { x: -16, y: 3.1, z: -36 },
      { x: 0, y: 3.1, z: -37 },
      { x: 16, y: 3.1, z: -36 },
      { x: -28, y: 3.1, z: -34 },
      { x: 28, y: 3.1, z: -34 },
      { x: 0, y: 1.1, z: -24 }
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
      { x: 0, y: 1.1, z: 18 }
    ],
    hardpoints: [
      { x: 0.5, z: 0.5, radius: 5.5 },
      { x: -32.5, z: -8.5, radius: 4.5 },
      { x: 32.5, z: 8.5, radius: 4.5 }
    ],
    dropAnchors: [
      { x: 0, y: 4.1, z: 0 },
      { x: -20, y: 3.1, z: 14 },
      { x: 20, y: 3.1, z: -14 },
      { x: -20, y: 3.1, z: -14 },
      { x: 20, y: 3.1, z: 14 }
    ]
  };
}
function buildOvergrown(grid) {
  box(grid, -48, -2, -48, 47, -2, 47, 3);
  box(grid, -48, -1, -48, 47, 1, 47, 2);
  box(grid, -42, 2, -42, 41, 2, 41, 1);
  for (let x = -42; x <= 41; x++) {
    const meander = Math.round(Math.sin(x * 0.1) * 1.5);
    const zMin = -4 + meander;
    const zMax = 4 + meander;
    box(grid, x, 0, zMin, x, 2, zMax, 0);
    box(grid, x, -1, zMin, x, -1, zMax, 44);
    box(grid, x, 0, zMin + 1, x, 0, zMax - 1, 34);
    setB(grid, x, 1, zMin, 44);
    setB(grid, x, 1, zMax, 44);
  }
  for (let z = -7; z <= 7; z++) {
    const archY = Math.abs(z) <= 2 ? 4 : Math.abs(z) <= 5 ? 3 : 2;
    box(grid, -5, archY, z, 5, archY, z, 44);
    setB(grid, -5, archY + 1, z, 5);
    setB(grid, 5, archY + 1, z, 5);
    if (Math.abs(z) <= 2) {
      setB(grid, -5, archY + 2, z, 13);
      setB(grid, 5, archY + 2, z, 13);
    }
    if (Math.abs(z) === 5) {
      box(grid, -5, 0, z, 5, 2, z, 44);
    }
  }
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
  for (let z = -6; z <= 6; z++) {
    box(grid, -29, 1, z, -23, 1, z, 4);
  }
  box(grid, -3, 2, -38, 3, 2, -7, 44);
  box(grid, -3, 2, 7, 3, 2, 38, 44);
  box(grid, -24, 3, -30, -8, 10, -14, 26);
  box(grid, -23, 3, -29, -9, 9, -15, 0);
  box(grid, -23, 7, -29, -9, 7, -15, 6);
  box(grid, -18, 3, -14, -14, 6, -14, 0);
  box(grid, -18, 3, -30, -14, 6, -30, 0);
  box(grid, -19, 8, -14, -13, 9, -14, 0);
  box(grid, -24, 10, -30, -8, 10, -14, 45);
  buildStairRun(grid, -22, 3, -27, 0, 1, 4, 2, 6);
  box(grid, -22, 7, -26, -21, 7, -22, 0);
  box(grid, -12, 3, -28, -10, 4, -26, 43);
  box(grid, 10, 3, -28, 28, 7, -14, 22);
  box(grid, 11, 3, -27, 27, 6, -15, 0);
  box(grid, 17, 3, -14, 21, 5, -14, 0);
  box(grid, 10, 3, -22, 10, 5, -19, 0);
  box(grid, 10, 6, -28, 28, 7, -14, 44);
  box(grid, 14, 7, -24, 24, 7, -18, 0);
  setB(grid, 19, 6, -21, 13);
  box(grid, 8, 3, 14, 26, 7, 28, 28);
  box(grid, 9, 3, 15, 25, 6, 27, 0);
  box(grid, 13, 3, 14, 21, 5, 14, 0);
  box(grid, 8, 7, 14, 26, 7, 28, 22);
  box(grid, 8, 6, 8, 24, 6, 13, 28);
  box(grid, 9, 3, 9, 9, 5, 9, 12);
  box(grid, 23, 3, 9, 23, 5, 9, 12);
  buildVoxelCar(grid, 14, 3, 10, false, 38);
  buildVoxelCar(grid, -14, 3, 16, true, 21);
  box(grid, -28, 3, 16, -16, 7, 28, 44);
  box(grid, -27, 3, 17, -17, 6, 27, 0);
  box(grid, -23, 3, 16, -20, 5, 16, 0);
  box(grid, -16, 3, 21, -16, 5, 24, 0);
  box(grid, -28, 7, 16, -16, 7, 28, 45);
  setB(grid, -22, 6, 22, 35);
  for (const [tx, tz] of [
    [-34, -24],
    [-32, -10],
    [34, -24],
    [34, -12],
    [-34, 14],
    [-34, 30],
    [32, 16],
    [34, 30],
    [-8, 32],
    [8, 32],
    [-6, -34],
    [6, -34]
  ]) {
    buildOakTree(grid, tx, 3, tz, 4 + Math.abs(tx) % 2, true);
  }
  addPerimeterCliffs(grid, 44, 2, 45, "overgrown");
  return {
    rawAlpha: [
      { x: 0, y: 3.1, z: 36 },
      { x: -12, y: 3.1, z: 34 },
      { x: 12, y: 3.1, z: 34 },
      { x: -24, y: 3.1, z: 34 },
      { x: 24, y: 3.1, z: 34 },
      { x: -32, y: 3.1, z: 24 }
    ],
    rawBravo: [
      { x: 0, y: 3.1, z: -36 },
      { x: -12, y: 3.1, z: -34 },
      { x: 12, y: 3.1, z: -34 },
      { x: -24, y: 3.1, z: -34 },
      { x: 24, y: 3.1, z: -34 },
      { x: 32, y: 3.1, z: -24 }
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
      { x: 18, y: 3.1, z: 20 }
    ],
    hardpoints: [
      { x: 0.5, z: 0.5, radius: 5.5 },
      { x: -16.5, z: -22.5, radius: 4.8 },
      { x: 17.5, z: 20.5, radius: 4.8 }
    ],
    dropAnchors: [
      { x: 0, y: 5.1, z: 0 },
      { x: 26, y: 4.1, z: 0 },
      { x: -26, y: 2.1, z: 0 },
      { x: -6, y: 3.1, z: -16 },
      { x: 6, y: 3.1, z: 16 }
    ]
  };
}
function buildQuarry(grid) {
  box(grid, -48, -2, -48, 47, -2, 47, 3);
  box(grid, -48, -1, -48, 47, -1, 47, 46);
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
  box(grid, 14, 0, -3, 16, 2, 3, 0);
  box(grid, 14, 0, -3, 14, 0, 3, 4);
  box(grid, 15, 1, -3, 15, 1, 3, 4);
  box(grid, -16, 0, -3, -14, 2, 3, 0);
  box(grid, -14, 0, -3, -14, 0, 3, 4);
  box(grid, -15, 1, -3, -15, 1, 3, 4);
  for (let i = 0; i < 3; i++) {
    box(grid, -3, 2 + i, -24 - i, 3, 2 + i, -24 - i, 4);
    box(grid, -3, 3 + i, -24 - i, 3, 6, -24 - i, 0);
    box(grid, -3, 2 + i, 24 + i, 3, 2 + i, 24 + i, 4);
    box(grid, -3, 3 + i, 24 + i, 3, 6, 24 + i, 0);
  }
  const buildDumpTruck = (dx, dy, dz) => {
    box(grid, dx, dy, dz, dx + 1, dy + 1, dz + 1, 16);
    box(grid, dx + 4, dy, dz, dx + 5, dy + 1, dz + 1, 16);
    box(grid, dx, dy, dz + 6, dx + 1, dy + 1, dz + 7, 16);
    box(grid, dx + 4, dy, dz + 6, dx + 5, dy + 1, dz + 7, 16);
    box(grid, dx + 1, dy + 1, dz, dx + 4, dy + 1, dz + 7, 39);
    box(grid, dx + 1, dy + 2, dz, dx + 4, dy + 4, dz + 2, 39);
    box(grid, dx + 2, dy + 3, dz, dx + 3, dy + 3, dz, 33);
    box(grid, dx, dy + 2, dz + 3, dx + 5, dy + 4, dz + 8, 39);
    box(grid, dx + 1, dy + 3, dz + 4, dx + 4, dy + 4, dz + 7, 46);
    setB(grid, dx + 2, dy + 5, dz + 5, 4);
  };
  buildDumpTruck(-8, 0, -5);
  buildDumpTruck(18, 3, 8);
  const buildWarehouse = (x1, yBase, z1, x2, z2) => {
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
  box(grid, -27, 6, -2, 27, 6, 2, 23);
  for (let cx = -27; cx <= 27; cx += 3) {
    setB(grid, cx, 7, -2, 32);
    setB(grid, cx, 7, 2, 32);
  }
  for (const px of [-12, 0, 12]) {
    box(grid, px, 0, -2, px, 5, -2, 23);
    box(grid, px, 0, 2, px, 5, 2, 23);
  }
  setB(grid, 0, 7, -2, 13);
  setB(grid, 0, 7, 2, 13);
  for (const [cx, cy, cz] of [
    [6, 0, 5],
    [-6, 0, 6],
    [4, 0, -7],
    [-21, 3, -10],
    [-21, 3, 12],
    [21, 3, -12],
    [12, 6, -30],
    [-12, 6, 30],
    [28, 6, -4],
    [-28, 6, 4]
  ]) {
    box(grid, cx, cy, cz, cx + 2, cy + 1, cz + 2, 9);
    setB(grid, cx + 1, cy + 2, cz + 1, 12);
  }
  addPerimeterCliffs(grid, 3, 46, 4, "none");
  return {
    rawAlpha: [
      { x: 0, y: 6.1, z: 36 },
      { x: -16, y: 6.1, z: 36 },
      { x: 10, y: 6.1, z: 35 },
      { x: -28, y: 6.1, z: 32 },
      { x: 0, y: 3.1, z: 20 },
      { x: -18, y: 3.1, z: 18 }
    ],
    rawBravo: [
      { x: 0, y: 6.1, z: -36 },
      { x: 16, y: 6.1, z: -36 },
      { x: -10, y: 6.1, z: -35 },
      { x: 28, y: 6.1, z: -32 },
      { x: 0, y: 3.1, z: -20 },
      { x: 18, y: 3.1, z: -18 }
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
      { x: 12, y: 7.1, z: 0 }
    ],
    hardpoints: [
      { x: 0.5, z: 0.5, radius: 5.5 },
      { x: -20.5, z: -16.5, radius: 4.8 },
      { x: 20.5, z: 16.5, radius: 4.8 }
    ],
    dropAnchors: [
      { x: 4, y: 0.1, z: 2 },
      { x: 0, y: 7.1, z: 0 },
      { x: -20, y: 3.1, z: 6 },
      { x: 20, y: 3.1, z: -6 },
      { x: 0, y: 6.1, z: -28 }
    ]
  };
}
function generateLargeMapData(mapId, grid) {
  switch (mapId) {
    case "crossfire":
      return buildCrossfire(grid);
    case "estate":
      return buildEstate(grid);
    case "wasteland":
      return buildWasteland(grid);
    case "overgrown":
      return buildOvergrown(grid);
    case "quarry":
      return buildQuarry(grid);
    default:
      return null;
  }
}

// src/shared/voxelMap.ts
var GRID_MIN_X = -32;
var GRID_MIN_Y = -2;
var GRID_MIN_Z = -32;
var GRID_SIZE_X = 64;
var GRID_SIZE_Y = 20;
var GRID_SIZE_Z = 64;
var ARENA_HALF = 25;
var DEFAULT_BOUNDS = {
  minX: GRID_MIN_X,
  minY: GRID_MIN_Y,
  minZ: GRID_MIN_Z,
  sizeX: GRID_SIZE_X,
  sizeY: GRID_SIZE_Y,
  sizeZ: GRID_SIZE_Z,
  arenaHalf: ARENA_HALF
};
var LARGE_BOUNDS = {
  minX: LARGE_MIN_X,
  minY: LARGE_MIN_Y,
  minZ: LARGE_MIN_Z,
  sizeX: LARGE_SIZE_X,
  sizeY: LARGE_SIZE_Y,
  sizeZ: LARGE_SIZE_Z,
  arenaHalf: LARGE_ARENA_HALF
};
var gridBoundsMap = /* @__PURE__ */ new WeakMap();
function getGridBounds(grid) {
  return gridBoundsMap.get(grid) ?? DEFAULT_BOUNDS;
}
function idx(x, y, z, bounds = DEFAULT_BOUNDS) {
  const gx = x - bounds.minX;
  const gy = y - bounds.minY;
  const gz = z - bounds.minZ;
  if (gx < 0 || gx >= bounds.sizeX || gy < 0 || gy >= bounds.sizeY || gz < 0 || gz >= bounds.sizeZ) {
    return -1;
  }
  return (gy * bounds.sizeZ + gz) * bounds.sizeX + gx;
}
function getBlock(grid, x, y, z) {
  const b = gridBoundsMap.get(grid) ?? DEFAULT_BOUNDS;
  const i = idx(Math.floor(x), Math.floor(y), Math.floor(z), b);
  if (i < 0) return 0;
  return grid[i];
}
function setBlock(grid, x, y, z, type) {
  const i = idx(x, y, z);
  if (i >= 0) {
    grid[i] = type;
  }
}
function fillBox(grid, x1, y1, z1, x2, y2, z2, type) {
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
function buildTree(grid, tx, ty, tz, height, snowy = false) {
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
function hash2d(x, z) {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}
function isStandableSpot(grid, x, y, z) {
  const b = getGridBounds(grid);
  if (Math.abs(x) > b.arenaHalf - 0.8 || Math.abs(z) > b.arenaHalf - 0.8) return false;
  if (y < -0.5 || y > 16) return false;
  const floorBlk = getBlock(grid, Math.floor(x), Math.floor(y - 0.15), Math.floor(z));
  if (floorBlk === 0 || floorBlk === 17 || floorBlk === 34) return false;
  return !collidesWithMap(grid, x, y, z, PLAYER_RADIUS + 0.04, PLAYER_HEIGHT + 0.05);
}
function findSafeSpawnPoint(grid, preferred, searchRadius = 10) {
  const b = getGridBounds(grid);
  const findGroundY = (cx, cz, targetY) => {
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
function findRandomOpenDropPoint(grid, minDistFromCenter = 2, maxDist = 19) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = minDistFromCenter + Math.random() * (maxDist - minDistFromCenter);
    const x = Math.floor(Math.cos(angle) * dist);
    const z = Math.floor(Math.sin(angle) * dist);
    const pt = findSafeSpawnPoint(grid, { x, y: 0.05, z }, 2);
    const overhead1 = getBlock(grid, pt.x, pt.y + 2, pt.z);
    const overhead2 = getBlock(grid, pt.x, pt.y + 3, pt.z);
    if (overhead1 === 0 && overhead2 === 0 && isStandableSpot(grid, pt.x, pt.y, pt.z)) {
      return pt;
    }
  }
  return findSafeSpawnPoint(grid, { x: 0, y: 0.05, z: -9 }, 8);
}
var mapCache = /* @__PURE__ */ new Map();
function generateVoxelMap(mapId) {
  const cached = mapCache.get(mapId);
  if (cached) return cached;
  if (LARGE_MAPS.has(mapId)) {
    const lGrid = new Uint8Array(LARGE_SIZE_X * LARGE_SIZE_Y * LARGE_SIZE_Z);
    gridBoundsMap.set(lGrid, LARGE_BOUNDS);
    const built = generateLargeMapData(mapId, lGrid);
    const blocks2 = [];
    for (let y = LARGE_MIN_Y; y < LARGE_MIN_Y + LARGE_SIZE_Y; y++) {
      for (let z = LARGE_MIN_Z; z < LARGE_MIN_Z + LARGE_SIZE_Z; z++) {
        for (let x = LARGE_MIN_X; x < LARGE_MIN_X + LARGE_SIZE_X; x++) {
          const b = getBlock(lGrid, x, y, z);
          if (b !== 0) {
            blocks2.push({ x, y, z, type: b });
          }
        }
      }
    }
    const spawns2 = {
      alpha: built.rawAlpha.map((p) => findSafeSpawnPoint(lGrid, p, 12)),
      bravo: built.rawBravo.map((p) => findSafeSpawnPoint(lGrid, p, 12)),
      ffa: built.rawFfa.map((p) => findSafeSpawnPoint(lGrid, p, 12))
    };
    const data2 = {
      mapId,
      grid: lGrid,
      blocks: blocks2,
      ...LARGE_BOUNDS,
      isLarge: true,
      spawns: spawns2,
      hardpoints: built.hardpoints,
      dropAnchors: built.dropAnchors.map((p) => findSafeSpawnPoint(lGrid, p, 6))
    };
    mapCache.set(mapId, data2);
    return data2;
  }
  const grid = new Uint8Array(GRID_SIZE_X * GRID_SIZE_Y * GRID_SIZE_Z);
  gridBoundsMap.set(grid, DEFAULT_BOUNDS);
  const baseSub = mapId === "canyon" || mapId === "desert" || mapId === "rustoutpost" || mapId === "crashalley" ? 4 : mapId === "magma" || mapId === "rooftops" ? 16 : mapId === "hijacked" ? 34 : mapId === "cargo" || mapId === "snowbunker" || mapId === "containers" || mapId === "highrise" || mapId === "terminal" ? 22 : 3;
  const baseTop = mapId === "canyon" || mapId === "desert" || mapId === "rustoutpost" || mapId === "crashalley" ? 10 : mapId === "frost" || mapId === "snowbunker" ? 14 : mapId === "magma" ? 16 : mapId === "rooftops" || mapId === "cargo" || mapId === "highrise" ? 22 : mapId === "containers" || mapId === "town" ? 24 : mapId === "terminal" ? 28 : mapId === "hijacked" ? 34 : mapId === "range" ? 2 : 1;
  fillBox(grid, -32, -2, -32, 31, -2, 31, baseSub);
  fillBox(grid, -32, -1, -32, 31, -1, 31, baseTop);
  const buildPerimeter = (wallLow, wallHigh, cap, withTrees = false, snowy = false) => {
    for (let x = -32; x <= 31; x++) {
      for (let z = -32; z <= 31; z++) {
        const dist = Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5));
        if (dist > 26.2) {
          const h = Math.floor(2 + hash2d(x, z) * 4.5 + (dist - 26) * 0.85);
          for (let y = 0; y <= Math.min(h, 9); y++) {
            const blk = y < h - 1 ? wallLow : y === h - 1 ? wallHigh : cap ?? wallHigh;
            setBlock(grid, x, y, z, blk);
          }
          if (withTrees && dist > 28 && dist < 30.5 && hash2d(x * 3, z * 5) > 0.88) {
            buildTree(grid, x, Math.min(h, 6) + 1, z, 4, snowy);
          }
        }
      }
    }
  };
  let hardpoints = [
    { x: 0.5, z: 0.5, radius: 4.5 },
    { x: -15.5, z: -15.5, radius: 4.2 },
    { x: 15.5, z: 15.5, radius: 4.2 }
  ];
  if (mapId === "outpost") {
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
    fillBox(grid, -10, 0, -18, -10, 0, -17, 6);
    fillBox(grid, -10, 1, -16, -10, 1, -15, 6);
    fillBox(grid, -10, 2, -14, -10, 2, -13, 6);
    fillBox(grid, -10, 3, -12, -10, 3, -11, 6);
    fillBox(grid, 10, 0, 17, 10, 0, 18, 6);
    fillBox(grid, 10, 1, 15, 10, 1, 16, 6);
    fillBox(grid, 10, 2, 13, 10, 2, 14, 6);
    fillBox(grid, 10, 3, 11, 10, 3, 12, 6);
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
  } else if (mapId === "canyon") {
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
  } else if (mapId === "frost") {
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
  } else if (mapId === "magma") {
    buildPerimeter(16, 16, 23);
    fillBox(grid, -12, -1, -24, -10, -1, 24, 17);
    fillBox(grid, 10, -1, -24, 12, -1, 24, 17);
    for (const bz of [-16, -2, 14]) {
      fillBox(grid, -13, -1, bz, -9, -1, bz + 3, 23);
      fillBox(grid, 9, -1, bz, 13, -1, bz + 3, 23);
    }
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
    for (const sx of [-20, 15]) {
      fillBox(grid, sx, 0, -6, sx + 5, 3, 6, 23);
      fillBox(grid, sx + 1, 0, -5, sx + 4, 2, 5, 0);
      fillBox(grid, sx, 0, -1, sx, 1, 1, 0);
      fillBox(grid, sx + 5, 0, -1, sx + 5, 1, 1, 0);
      setBlock(grid, sx + 2, 2, 0, 13);
    }
    fillBox(grid, -8, 3, -18, 8, 3, -15, 23);
    fillBox(grid, -8, 3, 15, 8, 3, 18, 23);
    for (let step = 0; step < 3; step++) {
      fillBox(grid, -1, step, -12 - step, 1, step, -12 - step, 12);
      fillBox(grid, -1, step, 12 + step, 1, step, 12 + step, 12);
    }
    for (const [cx, cz] of [[-7, -9], [7, 9], [-7, 9], [7, -9], [-18, -14], [18, 14], [0, -10], [0, 10]]) {
      setBlock(grid, cx, 0, cz, 16);
      setBlock(grid, cx, 1, cz, 9);
    }
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: -17.5, z: 0.5, radius: 4 },
      { x: 17.5, z: 0.5, radius: 4 }
    ];
  } else if (mapId === "snowbunker") {
    fillBox(grid, -4, -1, -22, 4, -1, 22, 22);
    fillBox(grid, -22, -1, -4, 22, -1, 4, 22);
    fillBox(grid, -6, -1, -6, 6, -1, 6, 12);
    buildPerimeter(22, 14, 14, true, true);
    fillBox(grid, -7, 0, -5, 7, 3, 5, 22);
    fillBox(grid, -6, 0, -4, 6, 2, 4, 0);
    fillBox(grid, -7, 3, -5, 7, 3, 5, 14);
    fillBox(grid, -2, 0, -5, 2, 1, -5, 0);
    fillBox(grid, -2, 0, 5, 2, 1, 5, 0);
    fillBox(grid, -7, 0, -1, -7, 1, 1, 0);
    fillBox(grid, 7, 0, -1, 7, 1, 1, 0);
    setBlock(grid, 0, 2, 0, 18);
    for (let step = 0; step < 3; step++) {
      fillBox(grid, 8 + step, step, -1, 8 + step, step, 1, 12);
      fillBox(grid, -8 - step, step, -1, -8 - step, step, 1, 12);
    }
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
    for (const [cx, cz] of [[-11, -9], [11, 9], [-11, 9], [11, -9], [0, -14], [0, 14]]) {
      fillBox(grid, cx - 1, 0, cz, cx + 1, 0, cz, 15);
      setBlock(grid, cx, 1, cz, 9);
    }
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.8 },
      { x: 0.5, z: -16.5, radius: 4 },
      { x: 0.5, z: 16.5, radius: 4 }
    ];
  } else if (mapId === "rooftops") {
    fillBox(grid, -22, -1, -22, 22, -1, 22, 16);
    fillBox(grid, -3, -1, -24, 3, -1, 24, 18);
    fillBox(grid, -24, -1, -3, 24, -1, 3, 19);
    buildPerimeter(16, 22, 18);
    fillBox(grid, -6, 0, -6, 6, 0, 6, 22);
    fillBox(grid, -5, 0, -5, 5, 0, 5, 16);
    setBlock(grid, -5, 0, -5, 18);
    setBlock(grid, 5, 0, 5, 18);
    setBlock(grid, -5, 0, 5, 19);
    setBlock(grid, 5, 0, -5, 19);
    setBlock(grid, 0, 1, 0, 18);
    const towers = [
      [-18, -18, 18],
      [11, -18, 19],
      [-18, 11, 19],
      [11, 11, 18]
    ];
    for (const [tx, tz, neon] of towers) {
      fillBox(grid, tx, 0, tz, tx + 6, 3, tz + 6, 16);
      fillBox(grid, tx + 1, 0, tz + 1, tx + 5, 2, tz + 5, 0);
      fillBox(grid, tx, 3, tz, tx + 6, 3, tz + 6, 22);
      fillBox(grid, tx, 4, tz, tx + 6, 4, tz, neon);
      fillBox(grid, tx, 4, tz + 6, tx + 6, 4, tz + 6, neon);
      fillBox(grid, tx + 2, 0, tz, tx + 4, 1, tz, 0);
      fillBox(grid, tx + 2, 0, tz + 6, tx + 4, 1, tz + 6, 0);
      fillBox(grid, tx, 0, tz + 2, tx, 1, tz + 4, 0);
      fillBox(grid, tx + 6, 0, tz + 2, tx + 6, 1, tz + 4, 0);
      setBlock(grid, tx + 3, 2, tz + 3, neon);
    }
    fillBox(grid, -11, 3, -16, 10, 3, -14, 12);
    fillBox(grid, -11, 3, 14, 10, 3, 16, 12);
    for (const [vx, vz] of [[-9, 0], [9, 0], [0, -10], [0, 10], [-8, -8], [8, 8]]) {
      fillBox(grid, vx, 0, vz, vx + 1, 1, vz, 12);
    }
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: -14.5, z: -14.5, radius: 3.8 },
      { x: 14.5, z: 14.5, radius: 3.8 }
    ];
  } else if (mapId === "desert") {
    fillBox(grid, -5, -1, -22, 5, -1, 22, 11);
    fillBox(grid, -22, -1, -5, 22, -1, 5, 11);
    buildPerimeter(11, 10);
    fillBox(grid, -6, 0, -6, 6, 0, 6, 11);
    fillBox(grid, -4, 0, -4, 4, 0, 4, 10);
    setBlock(grid, 0, 1, 0, 13);
    for (const px of [-6, 0, 6]) {
      for (const pz of [-6, 0, 6]) {
        if (px === 0 && pz === 0) continue;
        fillBox(grid, px, 1, pz, px, 4, pz, 11);
      }
    }
    fillBox(grid, -6, 5, -6, 6, 5, -6, 10);
    fillBox(grid, -6, 5, 6, 6, 5, 6, 10);
    fillBox(grid, -6, 5, -6, -6, 5, 6, 10);
    fillBox(grid, 6, 5, -6, 6, 5, 6, 10);
    for (const [rx, rz] of [[-17, -17], [13, -17], [-17, 13], [13, 13]]) {
      fillBox(grid, rx, 0, rz, rx + 4, 2, rz, 11);
      fillBox(grid, rx, 0, rz, rx, 2, rz + 4, 11);
      setBlock(grid, rx + 2, 0, rz + 2, 9);
      setBlock(grid, rx + 2, 1, rz + 2, 9);
      setBlock(grid, rx + 4, 3, rz, 13);
    }
    fillBox(grid, -14, 0, -2, -14, 2, -6, 11);
    fillBox(grid, -14, 0, 2, -14, 2, 6, 11);
    fillBox(grid, 14, 0, -2, 14, 2, -6, 11);
    fillBox(grid, 14, 0, 2, 14, 2, 6, 11);
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: -16.5, z: 0.5, radius: 4.2 },
      { x: 16.5, z: 0.5, radius: 4.2 }
    ];
  } else if (mapId === "cargo") {
    fillBox(grid, -24, -1, -24, 24, -1, 24, 22);
    fillBox(grid, -2, -1, -24, 2, -1, 24, 4);
    fillBox(grid, -24, -1, -2, 24, -1, 2, 4);
    buildPerimeter(22, 23);
    const containerDefs = [
      [-15, 0, -15, -8, 2, -12, 20],
      [8, 0, 12, 15, 2, 15, 20],
      [-6, 0, 5, 1, 2, 8, 20],
      [-18, 0, 8, -11, 2, 11, 20],
      [10, 0, -15, 13, 2, -8, 21],
      [-14, 0, -3, -11, 2, 4, 21],
      [4, 0, -6, 11, 2, -3, 21],
      [-15, 3, -15, -9, 5, -12, 21],
      [16, 0, 1, 19, 2, 8, 23],
      [-3, 0, -18, 4, 2, -15, 23]
    ];
    for (const [x1, y1, z1, x2, y2, z2, t] of containerDefs) {
      fillBox(grid, x1, y1, z1, x2, y2, z2, t);
    }
    fillBox(grid, -5, 0, 6, 0, 1, 7, 0);
    fillBox(grid, 5, 0, -5, 10, 1, -4, 0);
    fillBox(grid, -6, 0, 6, -6, 1, 7, 0);
    fillBox(grid, 1, 0, 6, 1, 1, 7, 0);
    fillBox(grid, 4, 0, -5, 4, 1, -4, 0);
    fillBox(grid, 11, 0, -5, 11, 1, -4, 0);
    for (const [lx, lz] of [[-19, -19], [19, -19], [-19, 19], [19, 19]]) {
      fillBox(grid, lx, 0, lz, lx, 6, lz, 23);
      setBlock(grid, lx, 7, lz, 13);
    }
    for (const [cx, cz] of [[0, 0], [-4, -8], [4, 11], [-8, 17], [15, -9]]) {
      setBlock(grid, cx, 0, cz, 9);
      setBlock(grid, cx, 1, cz, 9);
    }
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: -12.5, z: 14.5, radius: 4 },
      { x: 14.5, z: -13.5, radius: 4 }
    ];
  } else if (mapId === "town") {
    fillBox(grid, -25, -1, -25, 25, -1, 25, 1);
    fillBox(grid, -3, -1, -25, 3, -1, 25, 24);
    for (let z = -22; z <= 22; z += 3) setBlock(grid, 0, -1, z, 25);
    fillBox(grid, -25, -1, -3, 25, -1, 3, 24);
    for (let x = -22; x <= 22; x += 3) setBlock(grid, x, -1, 0, 25);
    buildPerimeter(5, 26, 27, true, false);
    const buildHouse = (x1, z1, x2, z2, wall, h) => {
      fillBox(grid, x1, 0, z1, x2, h, z2, wall);
      fillBox(grid, x1 + 1, 0, z1 + 1, x2 - 1, h - 1, z2 - 1, 0);
      fillBox(grid, x1, h + 1, z1, x2, h + 1, z2, 27);
      for (let y = 0; y <= h; y++) {
        setBlock(grid, x1, y, z1, 29);
        setBlock(grid, x2, y, z1, 29);
        setBlock(grid, x1, y, z2, 29);
        setBlock(grid, x2, y, z2, 29);
      }
      const mx = Math.floor((x1 + x2) / 2);
      const mz = Math.floor((z1 + z2) / 2);
      fillBox(grid, mx, 0, z1, mx + 1, 1, z1, 0);
      fillBox(grid, mx, 0, z2, mx + 1, 1, z2, 0);
      fillBox(grid, x1, 0, mz, x1, 1, mz + 1, 0);
      fillBox(grid, x2, 0, mz, x2, 1, mz + 1, 0);
      if (h >= 3) {
        setBlock(grid, x1 + 2, 2, z1, 35);
        setBlock(grid, x2 - 2, 2, z2, 35);
        setBlock(grid, x1, 2, z1 + 2, 35);
        setBlock(grid, x2, 2, z2 - 2, 35);
      }
      fillBox(grid, x1 + 1, -1, z1 + 1, x2 - 1, -1, z2 - 1, 6);
    };
    buildHouse(-18, -18, -7, -8, 26, 4);
    buildHouse(7, -18, 18, -8, 37, 4);
    buildHouse(-18, 8, -7, 18, 37, 4);
    buildHouse(7, 8, 18, 18, 26, 4);
    for (const [lx, lz] of [[-4, -10], [4, -10], [-4, 10], [4, 10], [-12, -4], [12, 4]]) {
      fillBox(grid, lx, 0, lz, lx, 3, lz, 32);
      setBlock(grid, lx, 4, lz, 13);
    }
    fillBox(grid, -2, 0, -13, -1, 1, -9, 39);
    setBlock(grid, -2, 1, -10, 33);
    setBlock(grid, -1, 1, -10, 33);
    fillBox(grid, 9, 0, -2, 13, 1, -1, 38);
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
      { x: 12.5, z: 12.5, radius: 4.2 }
    ];
  } else if (mapId === "nukeblock") {
    fillBox(grid, -25, -1, -25, 25, -1, 25, 1);
    fillBox(grid, -24, -1, -5, 24, -1, 5, 24);
    for (let x = -21; x <= 21; x += 3) setBlock(grid, x, -1, 0, 25);
    buildPerimeter(5, 22, 14, true, false);
    const buildSuburbanHouse = (x1, z1, x2, z2, siding, roof) => {
      fillBox(grid, x1, 0, z1, x2, 5, z2, siding);
      fillBox(grid, x1 + 1, 0, z1 + 1, x2 - 1, 4, z2 - 1, 0);
      fillBox(grid, x1 + 1, -1, z1 + 1, x2 - 1, -1, z2 - 1, 6);
      fillBox(grid, x1 + 1, 3, z1 + 1, x2 - 1, 3, z2 - 1, 6);
      const mx = Math.floor((x1 + x2) / 2);
      fillBox(grid, mx, 3, z1 + 2, mx + 2, 3, z1 + 3, 0);
      setBlock(grid, mx + 2, 0, z1 + 4, 6);
      setBlock(grid, mx + 2, 1, z1 + 3, 6);
      setBlock(grid, mx + 2, 2, z1 + 2, 6);
      fillBox(grid, mx, 0, z1, mx + 1, 1, z1, 0);
      fillBox(grid, mx, 0, z2, mx + 1, 1, z2, 0);
      fillBox(grid, x1 + 2, 1, z1, x1 + 3, 2, z1, 35);
      fillBox(grid, x2 - 3, 1, z2, x2 - 2, 2, z2, 35);
      fillBox(grid, x1 + 2, 4, z1, x2 - 2, 4, z1, 33);
      fillBox(grid, x1 + 2, 4, z2, x2 - 2, 4, z2, 33);
      fillBox(grid, x1 - 1, 6, z1 - 1, x2 + 1, 6, z2 + 1, roof);
      fillBox(grid, x1 + 1, 7, z1 + 1, x2 - 1, 7, z2 - 1, roof);
    };
    buildSuburbanHouse(-8, -20, 8, -10, 36, 29);
    buildSuburbanHouse(-8, 10, 8, 20, 37, 27);
    fillBox(grid, -7, 0, -2, -1, 2, 1, 39);
    fillBox(grid, -6, 1, -2, -2, 1, 1, 33);
    fillBox(grid, -6, 0, -1, -2, 1, 0, 0);
    setBlock(grid, -7, 0, 0, 0);
    setBlock(grid, -7, 1, 0, 0);
    setBlock(grid, -1, 0, 0, 0);
    setBlock(grid, -1, 1, 0, 0);
    fillBox(grid, 4, 0, -1, 9, 1, 2, 38);
    fillBox(grid, 5, 2, 0, 7, 2, 1, 33);
    fillBox(grid, -20, 0, -9, -11, 0, -9, 28);
    fillBox(grid, 11, 0, -9, 20, 0, -9, 28);
    fillBox(grid, -20, 0, 9, -11, 0, 9, 28);
    fillBox(grid, 11, 0, 9, 20, 0, 9, 28);
    for (const [cx, cz] of [[-14, -2], [14, 2], [-18, -16], [18, 16]]) {
      setBlock(grid, cx, 0, cz, 9);
      setBlock(grid, cx, 1, cz, 9);
    }
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: 0.5, z: -15, radius: 4 },
      { x: 0.5, z: 15, radius: 4 }
    ];
  } else if (mapId === "containers") {
    fillBox(grid, -24, -1, -24, 24, -1, 24, 24);
    buildPerimeter(22, 23, 12, false, false);
    const crates = [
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
      [2, 3, -8, 8, 5, -5, 31]
    ];
    for (const [x1, y1, z1, x2, y2, z2, t] of crates) {
      fillBox(grid, x1, y1, z1, x2, y2, z2, t);
    }
    fillBox(grid, -7, 0, -7, -3, 1, -6, 0);
    fillBox(grid, -8, 0, -7, -8, 1, -6, 0);
    fillBox(grid, -2, 0, -7, -2, 1, -6, 0);
    fillBox(grid, 3, 0, 6, 7, 1, 7, 0);
    fillBox(grid, 2, 0, 6, 2, 1, 7, 0);
    fillBox(grid, 8, 0, 6, 8, 1, 7, 0);
    for (const [cx, cz] of [[-1, 0], [1, 0], [0, -2], [0, 2], [-11, -9], [11, 9]]) {
      setBlock(grid, cx, 0, cz, 9);
    }
    for (const [lx, lz] of [[-20, -20], [20, -20], [-20, 20], [20, 20]]) {
      fillBox(grid, lx, 0, lz, lx, 6, lz, 23);
      setBlock(grid, lx, 7, lz, 13);
    }
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: -12, z: -9, radius: 3.8 },
      { x: 12, z: 9, radius: 3.8 }
    ];
  } else if (mapId === "rustoutpost") {
    fillBox(grid, -25, -1, -25, 25, -1, 25, 10);
    buildPerimeter(10, 11, 23, false, false);
    fillBox(grid, -4, 0, -4, 4, 0, 4, 23);
    for (const [tx, tz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
      fillBox(grid, tx, 0, tz, tx, 10, tz, 23);
    }
    fillBox(grid, -4, 4, -4, 4, 4, 4, 23);
    fillBox(grid, -2, 4, -2, 2, 4, 2, 0);
    fillBox(grid, -3, 8, -3, 3, 8, 3, 23);
    setBlock(grid, 0, 9, 0, 13);
    for (let i = 0; i < 4; i++) {
      fillBox(grid, -1, i, 8 - i, 1, i, 8 - i, 22);
      fillBox(grid, -1, i, -8 + i, 1, i, -8 + i, 22);
    }
    fillBox(grid, -18, 0, -10, -7, 1, -9, 23);
    fillBox(grid, 7, 0, 9, 18, 1, 10, 23);
    fillBox(grid, -12, 0, 12, -11, 1, 19, 12);
    fillBox(grid, 11, 0, -19, 12, 1, -12, 12);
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
      { x: 0.5, z: 0.5, radius: 5 },
      { x: -16, z: -16, radius: 4 },
      { x: 16, z: 16, radius: 4 }
    ];
  } else if (mapId === "terminal") {
    fillBox(grid, -25, -1, -25, 25, -1, 25, 24);
    fillBox(grid, -24, -1, -24, 0, -1, 24, 28);
    buildPerimeter(22, 28, 12, false, false);
    fillBox(grid, 0, 0, -20, 0, 5, 20, 33);
    fillBox(grid, 0, 0, -12, 0, 2, -9, 0);
    fillBox(grid, 0, 0, -2, 0, 2, 2, 0);
    fillBox(grid, 0, 0, 9, 0, 2, 12, 0);
    for (let z = -18; z <= 18; z += 9) {
      fillBox(grid, -12, 0, z, -12, 5, z, 12);
      setBlock(grid, -12, 5, z, 13);
      fillBox(grid, -24, 5, z, 0, 5, z, 28);
    }
    fillBox(grid, -19, 0, -14, -17, 1, -6, 22);
    fillBox(grid, -19, 0, 6, -17, 1, 14, 22);
    fillBox(grid, -8, 0, -4, -6, 0, 4, 29);
    fillBox(grid, 7, 0, -12, 15, 2, 12, 28);
    fillBox(grid, 8, 1, -11, 14, 1, 11, 0);
    fillBox(grid, 7, 0, -6, 7, 1, -4, 0);
    fillBox(grid, 7, 0, 4, 7, 1, 6, 0);
    fillBox(grid, 10, 0, -12, 12, 1, -12, 0);
    fillBox(grid, 10, 0, 12, 12, 1, 12, 0);
    fillBox(grid, 9, 1, -13, 13, 2, -13, 33);
    fillBox(grid, 15, 1, -3, 22, 1, 3, 12);
    fillBox(grid, 2, 0, -1, 6, 0, 1, 31);
    hardpoints = [
      { x: -12, z: 0, radius: 4.5 },
      { x: 11, z: 0, radius: 4.2 },
      { x: -12, z: -16, radius: 4 }
    ];
  } else if (mapId === "range") {
    fillBox(grid, -25, -1, -25, 25, -1, 25, 2);
    fillBox(grid, -24, -1, -24, 24, -1, -18, 1);
    fillBox(grid, -24, -1, 18, 24, -1, 24, 1);
    buildPerimeter(4, 22, 29, true, false);
    for (const [tx, tz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
      fillBox(grid, tx, 0, tz, tx, 5, tz, 7);
    }
    fillBox(grid, -3, 3, -3, 3, 3, 3, 6);
    fillBox(grid, -2, 3, -2, 2, 3, 2, 0);
    fillBox(grid, -3, 5, -3, 3, 5, 3, 29);
    setBlock(grid, 0, 0, 6, 6);
    setBlock(grid, 0, 1, 5, 6);
    setBlock(grid, 0, 2, 4, 6);
    for (const x of [-15, -10, 10, 15]) {
      fillBox(grid, x, 0, -8, x, 2, -4, 6);
      setBlock(grid, x, 1, -6, 38);
      fillBox(grid, x, 0, 4, x, 2, 8, 6);
      setBlock(grid, x, 1, 6, 38);
    }
    fillBox(grid, -20, 0, -18, -12, 2, -13, 22);
    fillBox(grid, -19, 0, -17, -13, 1, -14, 0);
    fillBox(grid, -16, 0, -13, -15, 1, -13, 0);
    fillBox(grid, 12, 0, 13, 20, 2, 18, 22);
    fillBox(grid, 13, 0, 14, 19, 1, 17, 0);
    fillBox(grid, 15, 0, 13, 16, 1, 13, 0);
    for (const [cx, cz] of [[-6, -12], [6, -12], [-6, 12], [6, 12], [0, -16], [0, 16]]) {
      fillBox(grid, cx - 1, 0, cz, cx + 1, 0, cz, 10);
      setBlock(grid, cx, 1, cz, 9);
    }
    fillBox(grid, -18, 0, -1, -12, 2, 1, 30);
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.8 },
      { x: -16, z: -15.5, radius: 4 },
      { x: 16, z: 15.5, radius: 4 }
    ];
  } else if (mapId === "raidvilla") {
    fillBox(grid, -25, -1, -25, 25, -1, 25, 28);
    fillBox(grid, -25, -1, -25, -18, -1, 25, 1);
    fillBox(grid, 18, -1, -25, 25, -1, 25, 1);
    buildPerimeter(28, 26, 27, true, false);
    fillBox(grid, 5, -1, -5, 14, -1, 5, 34);
    fillBox(grid, 4, -1, -6, 15, -1, -6, 29);
    fillBox(grid, 4, -1, 6, 15, -1, 6, 29);
    const buildPavilion = (x1, z1, x2, z2) => {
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
    fillBox(grid, -6, 0, -2, -4, 1, 2, 8);
    fillBox(grid, -14, 0, -3, -10, 0, 3, 29);
    setBlock(grid, -12, 1, 0, 13);
    fillBox(grid, -1, 0, -16, 2, 1, -13, 38);
    setBlock(grid, 0, 1, -14, 33);
    setBlock(grid, 1, 1, -14, 33);
    fillBox(grid, 4, 0, -4, 4, 0, 4, 33);
    buildTree(grid, -21, 0, -12, 4, false);
    buildTree(grid, -21, 0, 12, 4, false);
    buildTree(grid, 21, 0, -12, 4, false);
    buildTree(grid, 21, 0, 12, 4, false);
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: -12, z: -13.5, radius: 4 },
      { x: 12, z: 13.5, radius: 4 }
    ];
  } else if (mapId === "crashalley") {
    fillBox(grid, -25, -1, -25, 25, -1, 25, 10);
    fillBox(grid, -4, -1, -24, 4, -1, 24, 24);
    buildPerimeter(10, 11, 26, false, false);
    fillBox(grid, -4, 0, -2, 4, 1, 2, 23);
    fillBox(grid, -3, 2, -1, 2, 2, 1, 23);
    fillBox(grid, 3, 0, -1, 8, 1, 1, 23);
    fillBox(grid, 7, 1, 0, 9, 3, 0, 23);
    fillBox(grid, -6, 3, 0, 6, 3, 0, 16);
    fillBox(grid, 0, 3, -5, 0, 3, 5, 16);
    setBlock(grid, -1, 1, 0, 17);
    const buildShop = (x1, z1, x2, z2, mat) => {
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
    for (const [cx, cz] of [[-12, -2], [12, 2], [-7, 7], [7, -7], [0, -14], [0, 14]]) {
      fillBox(grid, cx, 0, cz, cx + 1, 0, cz, 4);
      setBlock(grid, cx, 1, cz, 9);
    }
    hardpoints = [
      { x: 0.5, z: -6, radius: 4.5 },
      { x: -14, z: -13.5, radius: 4 },
      { x: 14, z: 13.5, radius: 4 }
    ];
  } else if (mapId === "highrise") {
    fillBox(grid, -25, -1, -25, 25, -1, 25, 22);
    fillBox(grid, -25, 0, -25, 25, 1, -25, 32);
    fillBox(grid, -25, 0, 25, 25, 1, 25, 32);
    fillBox(grid, -25, 0, -25, -25, 1, 25, 32);
    fillBox(grid, 25, 0, -25, 25, 1, 25, 32);
    for (const [cx, cz] of [[-25, -25], [25, -25], [-25, 25], [25, 25]]) {
      fillBox(grid, cx, 0, cz, cx, 3, cz, 28);
      setBlock(grid, cx, 4, cz, 13);
    }
    const buildOffice = (z1, z2) => {
      fillBox(grid, -14, 0, z1, 14, 4, z2, 22);
      fillBox(grid, -13, 0, z1 + 1, 13, 3, z2 - 1, 0);
      const faceZ = z1 < 0 ? z2 : z1;
      fillBox(grid, -11, 1, faceZ, 11, 3, faceZ, 33);
      fillBox(grid, -8, 0, faceZ, -5, 2, faceZ, 0);
      fillBox(grid, -1, 0, faceZ, 1, 2, faceZ, 0);
      fillBox(grid, 5, 0, faceZ, 8, 2, faceZ, 0);
      fillBox(grid, -13, -1, z1 + 1, 13, -1, z2 - 1, 28);
      setBlock(grid, -8, 3, Math.floor((z1 + z2) / 2), 13);
      setBlock(grid, 0, 3, Math.floor((z1 + z2) / 2), 13);
      setBlock(grid, 8, 3, Math.floor((z1 + z2) / 2), 13);
    };
    buildOffice(-21, -13);
    buildOffice(13, 21);
    fillBox(grid, -5, -1, -5, 5, -1, 5, 24);
    fillBox(grid, -3, -1, -3, -3, -1, 3, 31);
    fillBox(grid, 3, -1, -3, 3, -1, 3, 31);
    fillBox(grid, -3, -1, 0, 3, -1, 0, 31);
    fillBox(grid, -16, 0, -4, -12, 1, 4, 12);
    fillBox(grid, 12, 0, -4, 16, 1, 4, 12);
    fillBox(grid, -10, 0, -7, -6, 0, -5, 33);
    fillBox(grid, 6, 0, 5, 10, 0, 7, 33);
    fillBox(grid, 19, 0, -14, 20, 7, -14, 39);
    fillBox(grid, 14, 7, -14, 22, 7, -14, 39);
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 5 },
      { x: 0.5, z: -17, radius: 4.5 },
      { x: 0.5, z: 17, radius: 4.5 }
    ];
  } else if (mapId === "hijacked") {
    fillBox(grid, -32, -2, -32, 31, -2, 31, 34);
    fillBox(grid, -32, -1, -32, 31, -1, 31, 34);
    fillBox(grid, -14, -1, -24, 14, -1, 24, 28);
    fillBox(grid, -11, -1, -26, 11, -1, -25, 28);
    fillBox(grid, -11, -1, 25, 11, -1, 26, 28);
    fillBox(grid, -13, -1, -21, -9, -1, 21, 29);
    fillBox(grid, 9, -1, -21, 13, -1, 21, 29);
    fillBox(grid, -8, -1, -21, 8, -1, -17, 29);
    fillBox(grid, -8, -1, 17, 8, -1, 21, 29);
    fillBox(grid, -14, 0, -23, -14, 1, 23, 33);
    fillBox(grid, 14, 0, -23, 14, 1, 23, 33);
    fillBox(grid, -14, 0, -24, 14, 1, -24, 33);
    fillBox(grid, -14, 0, 24, 14, 1, 24, 33);
    const buildCabin = (z1, z2) => {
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
    fillBox(grid, -3, -1, -2, 3, -1, 2, 34);
    fillBox(grid, -4, 0, -3, -4, 0, 3, 28);
    fillBox(grid, 4, 0, -3, 4, 0, 3, 28);
    fillBox(grid, 0, 0, -11, 0, 7, -11, 28);
    setBlock(grid, 0, 8, -11, 13);
    for (const [cx, cz] of [[-11, -3], [11, -3], [-11, 3], [11, 3], [-5, -20], [5, 20]]) {
      setBlock(grid, cx, 0, cz, 9);
    }
    hardpoints = [
      { x: 0.5, z: 0.5, radius: 4.5 },
      { x: 0.5, z: -11.5, radius: 4 },
      { x: 0.5, z: 11.5, radius: 4 }
    ];
  }
  const blocks = [];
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
  const rawAlpha = [
    { x: -21, y: 0.05, z: -21 },
    { x: -16, y: 0.05, z: -22 },
    { x: -22, y: 0.05, z: -15 },
    { x: -21, y: 0.05, z: -6 },
    { x: -6, y: 0.05, z: -21 },
    { x: -20, y: 0.05, z: -20 }
  ];
  const rawBravo = [
    { x: 21, y: 0.05, z: 21 },
    { x: 16, y: 0.05, z: 22 },
    { x: 22, y: 0.05, z: 15 },
    { x: 21, y: 0.05, z: 6 },
    { x: 6, y: 0.05, z: 21 },
    { x: 20, y: 0.05, z: 20 }
  ];
  const rawFfa = [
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
    { x: 19, y: 0.05, z: -9 }
  ];
  const spawns = {
    alpha: rawAlpha.map((p) => findSafeSpawnPoint(grid, p)),
    bravo: rawBravo.map((p) => findSafeSpawnPoint(grid, p)),
    ffa: rawFfa.map((p) => findSafeSpawnPoint(grid, p))
  };
  const data = {
    mapId,
    grid,
    blocks,
    ...DEFAULT_BOUNDS,
    isLarge: false,
    spawns,
    hardpoints
  };
  mapCache.set(mapId, data);
  return data;
}
function collidesWithMap(grid, x, y, z, radius, height) {
  const b = getGridBounds(grid);
  if (Math.abs(x) > b.arenaHalf || Math.abs(z) > b.arenaHalf) {
    return true;
  }
  const minX = Math.floor(x - radius);
  const maxX = Math.floor(x + radius);
  const minY = Math.floor(y + 1e-3);
  const maxY = Math.floor(y + height - 1e-3);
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
function raycastVoxelMap(grid, origin, dir, maxDist) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);
  const stepX = dir.x >= 0 ? 1 : -1;
  const stepY = dir.y >= 0 ? 1 : -1;
  const stepZ = dir.z >= 0 ? 1 : -1;
  const tDeltaX = dir.x !== 0 ? Math.abs(1 / dir.x) : 1e9;
  const tDeltaY = dir.y !== 0 ? Math.abs(1 / dir.y) : 1e9;
  const tDeltaZ = dir.z !== 0 ? Math.abs(1 / dir.z) : 1e9;
  let tMaxX = dir.x !== 0 ? (dir.x > 0 ? x + 1 - origin.x : origin.x - x) * tDeltaX : 1e9;
  let tMaxY = dir.y !== 0 ? (dir.y > 0 ? y + 1 - origin.y : origin.y - y) * tDeltaY : 1e9;
  let tMaxZ = dir.z !== 0 ? (dir.z > 0 ? z + 1 - origin.z : origin.z - z) * tDeltaZ : 1e9;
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
          z: origin.z + dir.z * dist
        },
        normal: { x: nx, y: ny, z: nz },
        blockType: blk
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
function rayIntersectAABB(origin, dir, minX, minY, minZ, maxX, maxY, maxZ) {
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

// src/server/coopManager.ts
var REVIVE_DISTANCE = 2.75;
var REVIVE_DURATION_SEC = 2.4;
var DOWNED_BLEEDOUT_SEC = 35;
function getCoopWaveDuration(wave) {
  return Math.min(120, 20 + (wave - 1) * 10);
}
function createInitialCoopRuntime() {
  const waveDuration = getCoopWaveDuration(1);
  return {
    wave: 1,
    phase: "wave",
    waveDuration,
    waveTimeLeft: waveDuration,
    intermissionTimer: 0,
    enemiesDefeated: 0,
    bossesDefeated: 0,
    bossPhase: 1,
    bossTelegraphText: null,
    bossTelegraphTimer: 0,
    bannerText: "WAVE 1 \u2014 HOLD OUT 20s!",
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
    hazards: []
  };
}
function serializeCoopState(coop) {
  if (!coop) return void 0;
  const boss = coop.enemies.find((e) => e.isBoss);
  const bossWeaponName = boss?.bossType ? BOSS_META[boss.bossType].abilityLabel : boss?.bossWeapon ? "Heavy Core" : null;
  return {
    wave: coop.wave,
    phase: coop.phase,
    waveTimeLeft: Math.max(0, Math.ceil(coop.phase === "intermission" ? coop.intermissionTimer : coop.waveTimeLeft)),
    waveDuration: coop.phase === "intermission" ? 4 : coop.waveDuration,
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
      crouching: e.crouching
    })),
    supplies: coop.supplies.map((s) => ({
      id: s.id,
      type: s.type,
      x: s.x,
      y: s.y,
      z: s.z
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
      progress: h.active ? Math.max(0, Math.min(1, h.timer / Math.max(0.1, h.activeDuration))) : Math.max(0, Math.min(1, 1 - h.timer / Math.max(0.1, h.telegraphDuration)))
    }))
  };
}
function getStandingPlayers(room) {
  const out = [];
  for (const p of room.players.values()) {
    if (p.alive && !p.downed) out.push(p);
  }
  return out;
}
function findNearestStandingPlayer(room, x, z) {
  let best = null;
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
function checkCoopDefeat(room, cb) {
  const standing = getStandingPlayers(room);
  if (standing.length > 0) return false;
  const coop = room.coop;
  room.status = "round_end";
  room.roundEndAt = Date.now();
  room.winnerId = null;
  room.winnerTeam = null;
  room.winnerText = coop ? `Squad Eliminated on Wave ${coop.wave} \xB7 ${coop.bossesDefeated} Boss${coop.bossesDefeated === 1 ? "" : "es"} Defeated` : "Squad Eliminated";
  if (coop) {
    coop.hazards.length = 0;
  }
  return true;
}
function applyCoopDamageToPlayer(room, target, rawDamage, attackerId, attackerName, attackerX, attackerZ, weaponId, cb) {
  if (!target.alive || target.downed || room.status !== "playing") return;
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
      type: "combat:damaged",
      eventId: cb.makeId("dmg_"),
      attackerId,
      attackerX,
      attackerZ,
      damage: rawDamage,
      remainingHp: target.hp,
      headshot: false,
      roundId: room.roundNumber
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
        room.coop.bannerText = `${target.name} IS DOWNED \u2014 HOLD [F] TO REVIVE!`;
        room.coop.bannerTimer = 3;
      }
      const entry = {
        id: cb.makeId("kill_"),
        killerId: attackerId,
        killerName: attackerName,
        killerTeam: "bravo",
        victimId: target.id,
        victimName: `${target.name} (DOWNED)`,
        victimTeam: "alpha",
        weaponId,
        headshot: false,
        timestamp: Date.now()
      };
      cb.broadcastRoom(room, { type: "combat:kill", entry });
    } else {
      target.downed = false;
      target.downedTimeLeft = 0;
      target.deaths += 1;
      const entry = {
        id: cb.makeId("kill_"),
        killerId: attackerId,
        killerName: attackerName,
        killerTeam: "bravo",
        victimId: target.id,
        victimName: target.name,
        victimTeam: "alpha",
        weaponId,
        headshot: false,
        timestamp: Date.now()
      };
      cb.broadcastRoom(room, { type: "combat:kill", entry });
      checkCoopDefeat(room, cb);
    }
  }
}
function findOpenCoopSpawn(room, mapData, minPlayerDist, radius) {
  const standing = getStandingPlayers(room);
  for (let i = 0; i < 24; i++) {
    const sp = mapData.spawns.ffa[Math.floor(Math.random() * mapData.spawns.ffa.length)];
    const raw = {
      x: sp.x + (Math.random() - 0.5) * 4,
      y: sp.y,
      z: sp.z + (Math.random() - 0.5) * 4
    };
    const safe = findSafeSpawnPoint(mapData.grid, raw, 6);
    if (collidesWithMap(mapData.grid, safe.x, safe.y, safe.z, radius, PLAYER_HEIGHT)) continue;
    const tooClose = standing.some((p) => Math.hypot(p.x - safe.x, p.z - safe.z) < minPlayerDist);
    if (!tooClose) return safe;
  }
  const fallback = findSafeSpawnPoint(mapData.grid, mapData.spawns.bravo[0], 8);
  return { x: fallback.x, y: fallback.y, z: fallback.z };
}
function getSquadScalingMult(playerCount) {
  if (playerCount <= 1) return 1;
  if (playerCount === 2) return 1.3;
  if (playerCount === 3) return 1.55;
  return 1.75;
}
function spawnCoopEnemy(room, mapData, isBoss) {
  const coop = room.coop;
  if (!coop) return;
  const squadSize = Math.max(1, room.players.size);
  const wave = coop.wave;
  const hpTeamScale = 1 + (squadSize - 1) * 0.25;
  const pt = findOpenCoopSpawn(room, mapData, isBoss ? 14 : 11.5, isBoss ? PLAYER_RADIUS * 1.45 : PLAYER_RADIUS);
  coop.enemySeq += 1;
  const id = `coop_e_${coop.enemySeq}`;
  if (isBoss) {
    const bossType = BOSS_ROTATION[(wave - 1) % BOSS_ROTATION.length];
    const bossTier = Math.floor((wave - 1) / BOSS_ROTATION.length) + 1;
    const meta = BOSS_META[bossType];
    const bossName = bossTier > 1 ? `${meta.name} T${bossTier}` : meta.name;
    const bossWeapon = bossType === "ravager" ? "minigun" : bossType === "wither" ? "rocket" : "railgun";
    const maxHp2 = Math.round(
      meta.baseHp * (1 + (bossTier - 1) * 0.55 + (wave - 1) * 0.08) * hpTeamScale
    );
    const spawnY = bossType === "ender_dragon" ? 6.8 : bossType === "wither" ? 4 : pt.y;
    coop.bossPhase = 1;
    coop.enemies.push({
      id,
      name: bossName,
      isBoss: true,
      archetype: "bruiser",
      mobType: "zombie",
      bossType,
      bossTier,
      bossWeapon,
      bossPhase: 1,
      creeperFuse: 0,
      weaponId: bossWeapon === "minigun" ? "mp5" : bossWeapon === "railgun" ? "plasma" : "ak47",
      skinVariant: 3,
      hp: maxHp2,
      maxHp: maxHp2,
      x: pt.x,
      y: spawnY,
      z: pt.z,
      yaw: 0,
      pitch: 0,
      crouching: false,
      speed: meta.speed + (bossTier - 1) * 0.45,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      aiState: "advance",
      aimWarmupTimer: 0,
      bossChargeTimer: 0,
      bossPendingAttack: "none",
      bossBurstLeft: 0,
      empCooldown: 5.5,
      mortarCooldown: 4,
      laneCooldown: 6.5,
      nextDecisionAt: 0,
      lastShotAt: 0
    });
    return;
  }
  const mobPool = wave <= 1 ? ["zombie", "skeleton", "creeper", "spider"] : wave <= 2 ? ["zombie", "skeleton", "creeper", "spider", "pillager"] : ["zombie", "skeleton", "creeper", "spider", "pillager", "witch", "enderman"];
  const mobType = mobPool[Math.floor(Math.random() * mobPool.length)];
  const archetype = mobType === "skeleton" || mobType === "witch" || mobType === "pillager" ? "shooter" : mobType === "enderman" ? "bruiser" : "flanker";
  const hpTable = {
    zombie: 95,
    skeleton: 78,
    creeper: 70,
    spider: 65,
    pillager: 92,
    witch: 112,
    enderman: 150
  };
  const speedTable = {
    zombie: 3.4,
    skeleton: 3.25,
    creeper: 3.7,
    spider: 5.1,
    pillager: 3.35,
    witch: 3.1,
    enderman: 4.35
  };
  const labelTable = {
    zombie: "Zombie",
    skeleton: "Skeleton",
    creeper: "Creeper",
    spider: "Spider",
    pillager: "Pillager",
    witch: "Witch",
    enderman: "Enderman"
  };
  const weaponId = archetype === "flanker" ? "mp5" : archetype === "bruiser" ? "ak47" : "m4a1";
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
    skinVariant: archetype === "flanker" ? 0 : archetype === "shooter" ? 1 : 2,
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
    aiState: "advance",
    aimWarmupTimer: 0,
    bossChargeTimer: 0,
    bossPendingAttack: "none",
    bossBurstLeft: 0,
    empCooldown: 99,
    mortarCooldown: 99,
    laneCooldown: 99,
    nextDecisionAt: 0,
    lastShotAt: 0
  });
}
function spawnCoopSupplyDrop(room, mapData, forcedType) {
  const coop = room.coop;
  if (!coop || coop.supplies.length >= 4) return;
  const standing = getStandingPlayers(room);
  const lowHp = standing.some((p) => p.hp < 115);
  const lowShield = standing.some((p) => p.shield < 45);
  const type = forcedType ?? (lowHp && Math.random() < 0.48 ? "health" : lowShield && Math.random() < 0.55 ? "shield" : Math.random() < 0.36 ? "health" : Math.random() < 0.68 ? "shield" : "weapon");
  const anchors = mapData.dropAnchors;
  let pt;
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
    life: 28
  });
}
function spawnHazard(coop, type, x, z, radius, telegraphDuration, activeDuration, damage, yaw = 0, length = 14) {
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
    hitIds: /* @__PURE__ */ new Set()
  });
}
function stepRevivalAndBleedout(room, dt) {
  const coop = room.coop;
  if (!coop) return;
  const players = Array.from(room.players.values());
  const downedPlayers = players.filter((p) => p.downed);
  const standingPlayers = players.filter((p) => p.alive && !p.downed);
  const activeRescuedMap = /* @__PURE__ */ new Map();
  for (const rescuer of standingPlayers) {
    rescuer.revivingTargetId = null;
    if (downedPlayers.length === 0) continue;
    const wantsRevive = Boolean(rescuer.reviving) || rescuer.isBot;
    if (!wantsRevive) continue;
    let nearest = null;
    let nearestDist = REVIVE_DISTANCE;
    for (const dp of downedPlayers) {
      const d = Math.hypot(dp.x - rescuer.x, dp.z - rescuer.z);
      if (d <= nearestDist) {
        nearestDist = d;
        nearest = dp;
      }
    }
    if (nearest) {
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
        coop.bannerText = `${dp.name} BLED OUT \u2014 REDEPLOYS ON BOSS CLEAR`;
        coop.bannerTimer = 3;
      }
    }
  }
}
function handleEnemyKilled(room, coop, enemy, idx2, killer, weaponId, headshot, cb) {
  coop.enemies.splice(idx2, 1);
  coop.enemiesDefeated += 1;
  killer.kills += 1;
  const entry = {
    id: cb.makeId("kill_"),
    killerId: killer.id,
    killerName: killer.name,
    killerTeam: "alpha",
    victimId: enemy.id,
    victimName: enemy.name,
    victimTeam: "bravo",
    weaponId,
    headshot,
    timestamp: Date.now()
  };
  cb.broadcastRoom(room, { type: "combat:kill", entry });
  if (enemy.isBoss) {
    coop.bossesDefeated += 1;
    coop.hazards.length = 0;
    coop.bossTelegraphText = null;
    coop.bossTelegraphTimer = 0;
    coop.phase = "intermission";
    coop.intermissionTimer = 4;
    coop.bannerText = `BOSS DEFEATED! WAVE ${coop.wave} CLEARED (+60 HP \xB7 SQUAD REDEPLOYED)`;
    coop.bannerTimer = 3.8;
    coop.enemies.length = 0;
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
    spawnCoopSupplyDrop(room, mapData, "health");
    spawnCoopSupplyDrop(room, mapData, "shield");
  }
}
function processCoopShot(room, shooter, origin, directions, _weaponId, cb) {
  const coop = room.coop;
  if (!coop || room.status !== "playing" || !shooter.alive || shooter.downed) return;
  if (!origin || !Array.isArray(directions) || directions.length === 0) return;
  if (!Number.isFinite(origin.x) || !Number.isFinite(origin.y) || !Number.isFinite(origin.z)) return;
  const weaponId = WEAPONS[shooter.weaponId] ? shooter.weaponId : "m4a1";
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
  const expectedEye = { x: shooter.x, y: shooter.y + eyeH, z: shooter.z };
  const dxO = origin.x - expectedEye.x;
  const dyO = origin.y - expectedEye.y;
  const dzO = origin.z - expectedEye.z;
  const safeOrigin = dxO * dxO + dyO * dyO + dzO * dzO > 0.45 ? expectedEye : origin;
  const mapData = generateVoxelMap(room.settings.mapId);
  const maxDirs = Math.min(weapon.pellets, 16);
  const dirs = directions.slice(0, maxDirs).filter((d) => d && Number.isFinite(d.x) && Number.isFinite(d.y) && Number.isFinite(d.z));
  if (dirs.length === 0) return;
  const enemyHits = /* @__PURE__ */ new Map();
  const fx = -Math.sin(shooter.yaw) * Math.cos(shooter.pitch);
  const fy = Math.sin(shooter.pitch);
  const fz = -Math.cos(shooter.yaw) * Math.cos(shooter.pitch);
  for (const rawDir of dirs) {
    const len = Math.hypot(rawDir.x, rawDir.y, rawDir.z);
    if (!Number.isFinite(len) || len < 1e-4) continue;
    const dir = { x: rawDir.x / len, y: rawDir.y / len, z: rawDir.z / len };
    if (!shooter.isBot && dir.x * fx + dir.y * fy + dir.z * fz < 0.5) continue;
    const wallHit = raycastVoxelMap(mapData.grid, safeOrigin, dir, weapon.range);
    let maxDist = wallHit ? wallHit.distance : weapon.range;
    let hitPoint = wallHit ? wallHit.point : {
      x: safeOrigin.x + dir.x * weapon.range,
      y: safeOrigin.y + dir.y * weapon.range,
      z: safeOrigin.z + dir.z * weapon.range
    };
    let bestEnemy = null;
    let bestHeadshot = false;
    for (const enemy of coop.enemies) {
      const s = enemy.isBoss ? 1.45 : 1;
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
          z: safeOrigin.z + dir.z * headT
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
          z: safeOrigin.z + dir.z * bodyT
        };
      }
    }
    if (bestEnemy) {
      const falloffStart = weapon.range * 0.5;
      const falloff = maxDist > falloffStart ? Math.max(0.6, 1 - (maxDist - falloffStart) / (weapon.range - falloffStart) * 0.4) : 1;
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
      type: "combat:shot",
      shot: {
        eventId: cb.makeId("shot_"),
        shooterId: shooter.id,
        weaponId,
        origin: safeOrigin,
        hitPoint,
        hitPlayerId: bestEnemy ? bestEnemy.id : null,
        headshot: bestHeadshot,
        damage: bestEnemy ? enemyHits.get(bestEnemy.id)?.damage ?? 0 : 0,
        isPlasma: weaponId === "plasma"
      }
    });
  }
  for (const [enemyId, hit] of enemyHits.entries()) {
    const idx2 = coop.enemies.findIndex((e) => e.id === enemyId);
    if (idx2 === -1) continue;
    const enemy = coop.enemies[idx2];
    enemy.hp = Math.max(0, enemy.hp - hit.damage);
    shooter.damageDealt += hit.damage;
    const killed = enemy.hp <= 0;
    if (!shooter.isBot) {
      cb.sendToPlayer(shooter.id, {
        type: "combat:hit",
        eventId: cb.makeId("hit_"),
        targetId: enemy.id,
        damage: hit.damage,
        headshot: hit.headshot,
        killed,
        remainingHp: enemy.hp,
        roundId: room.roundNumber
      });
    }
    if (killed) {
      handleEnemyKilled(room, coop, enemy, idx2, shooter, weaponId, hit.headshot, cb);
    }
  }
}
function stepCoopRoom(room, dt, cb) {
  const coop = room.coop;
  if (!coop || room.status !== "playing") return;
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
  stepRevivalAndBleedout(room, dt);
  if (checkCoopDefeat(room, cb)) return;
  if (coop.phase === "wave") {
    coop.waveTimeLeft -= dt;
    room.roundTimeLeft = Math.max(0, Math.ceil(coop.waveTimeLeft));
    if (coop.waveTimeLeft <= 0) {
      coop.waveTimeLeft = 0;
      coop.phase = "boss";
      spawnCoopEnemy(room, mapData, true);
      coop.bannerText = `WAVE ${coop.wave} BOSS INCOMING \u2014 DEFEAT TO ADVANCE!`;
      coop.bannerTimer = 3.8;
    }
  } else if (coop.phase === "intermission") {
    coop.intermissionTimer -= dt;
    room.roundTimeLeft = Math.max(0, Math.ceil(coop.intermissionTimer));
    if (coop.intermissionTimer <= 0) {
      coop.wave += 1;
      coop.phase = "wave";
      coop.waveDuration = getCoopWaveDuration(coop.wave);
      coop.waveTimeLeft = coop.waveDuration;
      room.roundTimeLeft = coop.waveDuration;
      if (coop.wave > 1 && coop.wave % 3 === 1) {
        const nextMap = ALL_MAPS[(ALL_MAPS.indexOf(room.settings.mapId) + 1) % ALL_MAPS.length];
        room.settings.mapId = nextMap;
        const nextMapData = generateVoxelMap(nextMap);
        let idx2 = 0;
        for (const p of room.players.values()) {
          const sp = nextMapData.spawns.alpha[idx2 % nextMapData.spawns.alpha.length];
          idx2++;
          p.x = sp.x;
          p.y = sp.y;
          p.z = sp.z;
        }
      }
      coop.bannerText = `WAVE ${coop.wave} \u2014 SURVIVE ${coop.waveDuration}s!`;
      coop.bannerTimer = 3.2;
      coop.spawnCooldown = 0.6;
    }
  } else {
    room.roundTimeLeft = 0;
  }
  const squadMult = getSquadScalingMult(squadSize);
  const maxActiveMobs = Math.max(6, Math.min(10, Math.round((4 + coop.wave * 0.7) * squadMult)));
  const desiredMobs = coop.phase === "intermission" ? 0 : coop.phase === "boss" ? Math.min(4, Math.max(2, Math.round(2 * squadMult))) : maxActiveMobs;
  const nonBossCount = coop.enemies.filter((e) => !e.isBoss).length;
  if (nonBossCount < desiredMobs) {
    coop.spawnCooldown -= dt;
    if (coop.spawnCooldown <= 0) {
      spawnCoopEnemy(room, mapData, false);
      coop.spawnCooldown = Math.max(1.5, Math.min(2.5, 2.5 - coop.wave * 0.09 - (squadMult - 1) * 0.35));
    }
  }
  coop.supplyCooldown -= dt;
  if (coop.supplyCooldown <= 0) {
    const forced = Math.random() < 0.5 ? "health" : "shield";
    spawnCoopSupplyDrop(room, mapData, Math.random() < 0.72 ? forced : void 0);
    coop.supplyCooldown = coop.phase === "boss" ? 6.5 : 8;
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
        if (s.type === "health") {
          p.hp = Math.min(MAX_HP, p.hp + 80);
          coop.pickupToastText = `${p.name} PICKED UP MEDKIT (+80 HP)`;
        } else if (s.type === "shield") {
          p.shield = Math.min(MAX_SHIELD, p.shield + 65);
          coop.pickupToastText = `${p.name} EQUIPPED SHIELD (+65 ARMOR)`;
        } else {
          p.weaponId = "plasma";
          p.shield = Math.min(MAX_SHIELD, p.shield + 25);
          coop.pickupToastText = `${p.name} EQUIPPED X-9 PLASMA PULSE!`;
        }
        coop.pickupToastTimer = 2.6;
        coop.supplies.splice(i, 1);
        break;
      }
    }
  }
  for (let i = coop.hazards.length - 1; i >= 0; i--) {
    const h = coop.hazards[i];
    h.timer -= dt;
    if (!h.active) {
      if (h.timer <= 0) {
        h.active = true;
        h.timer = h.activeDuration;
        h.tickTimer = 0;
        if (h.type === "mortar" || h.type === "emp_ring") {
          for (const p of room.players.values()) {
            if (!p.alive || p.downed) continue;
            const d = Math.hypot(p.x - h.x, p.z - h.z);
            if (d <= h.radius + 0.35 && !h.hitIds.has(p.id)) {
              h.hitIds.add(p.id);
              applyCoopDamageToPlayer(
                room,
                p,
                h.damage,
                "coop_hazard",
                h.type === "emp_ring" ? "EMP Shockwave" : "Boss Mortar",
                h.x,
                h.z,
                "plasma",
                cb
              );
            }
          }
        }
      }
    } else {
      if (h.type === "hazard_lane") {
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
                "coop_hazard",
                "Plasma Barrage Lane",
                h.x,
                h.z,
                "plasma",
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
  for (let i = 0; i < coop.enemies.length; i++) {
    const e = coop.enemies[i];
    const targetInfo = findNearestStandingPlayer(room, e.x, e.z);
    if (!targetInfo) continue;
    const target = targetInfo.player;
    const dist = targetInfo.dist;
    const scale = e.isBoss ? 1.45 : 1;
    const radius = PLAYER_RADIUS * scale;
    const colH = PLAYER_HEIGHT * scale;
    const eyeOrigin = { x: e.x, y: e.y + 1.5 * scale, z: e.z };
    const targetEye = {
      x: target.x,
      y: target.y + (target.crouching ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT) - 0.12,
      z: target.z
    };
    const toTarget = {
      x: (targetEye.x - eyeOrigin.x) / (dist || 1),
      y: (targetEye.y - eyeOrigin.y) / (dist || 1),
      z: (targetEye.z - eyeOrigin.z) / (dist || 1)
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
    let phaseMult = 1;
    if (e.isBoss) {
      const hpRatio = e.hp / Math.max(1, e.maxHp);
      const nextPhase = hpRatio <= 0.3 ? 3 : hpRatio <= 0.65 ? 2 : 1;
      if (nextPhase > (e.bossPhase ?? 1)) {
        e.bossPhase = nextPhase;
        coop.bossPhase = nextPhase;
        if (nextPhase === 2) {
          coop.bannerText = `${e.name.toUpperCase()} \u2014 PHASE 2: WEAPONS OVERCLOCKED!`;
          coop.bannerTimer = 3.2;
          spawnCoopEnemy(room, mapData, false);
        } else {
          coop.bannerText = `${e.name.toUpperCase()} \u2014 PHASE 3 ENRAGE!`;
          coop.bannerTimer = 3.4;
          spawnCoopEnemy(room, mapData, false);
          spawnCoopSupplyDrop(room, mapData, "health");
        }
      }
      phaseMult = e.bossPhase === 3 ? 1.38 : e.bossPhase === 2 ? 1.18 : 1;
      e.mortarCooldown -= dt * phaseMult;
      if (e.mortarCooldown <= 0) {
        e.mortarCooldown = e.bossPhase === 3 ? 4.4 : e.bossPhase === 2 ? 5.4 : 6.8;
        const strikeCount = e.bossPhase === 3 ? 3 : e.bossPhase === 2 ? 2 : 1;
        const candidates = getStandingPlayers(room);
        for (let k = 0; k < strikeCount; k++) {
          const p = candidates[k % candidates.length];
          const jx = k > 0 ? (Math.random() - 0.5) * 4.5 : 0;
          const jz = k > 0 ? (Math.random() - 0.5) * 4.5 : 0;
          spawnHazard(coop, "mortar", p.x + jx, p.z + jz, 3.4, 1.25, 0.45, 28 + coop.wave * 2);
        }
        coop.bossTelegraphText = "MORTAR STRIKE INCOMING \u2014 EVADE RED CIRCLES!";
        coop.bossTelegraphTimer = 1.35;
      }
      if ((e.bossPhase ?? 1) >= 2) {
        e.laneCooldown -= dt * phaseMult;
        if (e.laneCooldown <= 0) {
          e.laneCooldown = e.bossPhase === 3 ? 5.8 : 7.5;
          const midX = e.x + -Math.sin(e.yaw) * 7.5;
          const midZ = e.z + -Math.cos(e.yaw) * 7.5;
          spawnHazard(coop, "hazard_lane", midX, midZ, 1.65, 1.15, 2.1, 11, e.yaw, 15);
          coop.bossTelegraphText = "HEAVY SUPPRESSIVE LANE LOCKED \u2014 STRAFE CLEAR!";
          coop.bossTelegraphTimer = 1.25;
        }
      }
      e.empCooldown -= dt * phaseMult;
      if (e.empCooldown <= 0 && (dist < 10.5 || e.bossPhase === 3)) {
        e.empCooldown = e.bossPhase === 3 ? 6.2 : 8.5;
        spawnHazard(coop, "emp_ring", e.x, e.z, 9.2, 1.2, 0.45, 26);
        coop.bossTelegraphText = "BOSS EMP SHOCKWAVE CHARGING \u2014 DASH BACK!";
        coop.bossTelegraphTimer = 1.25;
      }
    }
    let moveX = 0;
    let moveZ = 0;
    const moveSpeed = e.speed * phaseMult;
    const prefMin = e.isBoss ? 8 : e.archetype === "flanker" ? 3.5 : 7;
    const prefMax = e.isBoss ? 15 : e.archetype === "flanker" ? 7 : 13;
    if (hasLos) {
      const fwdPush = dist > prefMax ? 0.72 : dist < prefMin ? -0.45 : 0.08;
      const strafeWeight = e.archetype === "flanker" ? 0.92 : 0.68;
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
      e.y += 1;
    } else {
      e.strafeDir = -e.strafeDir;
    }
    const nz = e.z + moveZ * dt;
    if (!collidesWithMap(mapData.grid, e.x, e.y, nz, radius, colH)) {
      e.z = nz;
    } else if (!collidesWithMap(mapData.grid, e.x, e.y + 1.05, nz, radius, colH)) {
      e.z = nz;
      e.y += 1;
    } else {
      e.strafeDir = -e.strafeDir;
    }
    if (e.y > 0.05 && !collidesWithMap(mapData.grid, e.x, e.y - 0.12, e.z, radius, colH)) {
      e.y = Math.max(0.05, e.y - 9.8 * dt);
    }
    if (hasLos && Math.abs(yDiff) < 0.32 && dist < (e.isBoss ? 52 : 38)) {
      if (e.isBoss) {
        const fireInterval = e.bossWeapon === "minigun" ? Math.round(210 / phaseMult) : e.bossWeapon === "railgun" ? Math.round(1350 / phaseMult) : Math.round(920 / phaseMult);
        if (now - e.lastShotAt >= fireInterval) {
          e.lastShotAt = now;
          const accRoll = Math.random();
          const hitProb = e.bossWeapon === "railgun" ? 0.65 : e.bossWeapon === "minigun" ? 0.32 : 0.48;
          const hitPlayer = accRoll < hitProb;
          const hitPt = hitPlayer ? { ...targetEye } : {
            x: targetEye.x + (Math.random() - 0.5) * 2.4,
            y: targetEye.y + (Math.random() - 0.5) * 1.2,
            z: targetEye.z + (Math.random() - 0.5) * 2.4
          };
          cb.broadcastRoom(room, {
            type: "combat:shot",
            shot: {
              eventId: cb.makeId("shot_"),
              shooterId: e.id,
              weaponId: e.weaponId,
              origin: eyeOrigin,
              hitPoint: hitPt,
              hitPlayerId: hitPlayer ? target.id : null,
              headshot: false,
              damage: hitPlayer ? e.bossWeapon === "minigun" ? 12 : 24 : 0,
              isPlasma: true
            }
          });
          if (hitPlayer) {
            applyCoopDamageToPlayer(
              room,
              target,
              e.bossWeapon === "minigun" ? 12 : 24,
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
          const hitPt = hitPlayer ? { ...targetEye } : {
            x: targetEye.x + (Math.random() - 0.5) * 2.6,
            y: targetEye.y + (Math.random() - 0.5) * 1.3,
            z: targetEye.z + (Math.random() - 0.5) * 2.6
          };
          cb.broadcastRoom(room, {
            type: "combat:shot",
            shot: {
              eventId: cb.makeId("shot_"),
              shooterId: e.id,
              weaponId: e.weaponId,
              origin: eyeOrigin,
              hitPoint: hitPt,
              hitPlayerId: hitPlayer ? target.id : null,
              headshot: false,
              damage: hitPlayer ? STANDARD_ENEMY_DAMAGE : 0
            }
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
function stepCoopAllyBot(room, bot, dt, mapData, now, cb) {
  const coop = room.coop;
  if (!coop || !bot.alive || bot.downed) return;
  const downedAlly = Array.from(room.players.values()).find((p) => p.downed);
  if (downedAlly) {
    const dx2 = downedAlly.x - bot.x;
    const dz2 = downedAlly.z - bot.z;
    const dist = Math.hypot(dx2, dz2);
    bot.yaw = Math.atan2(-dx2, -dz2);
    bot.pitch = 0;
    if (dist > 1.8) {
      const speed2 = 5;
      const nx2 = bot.x + -Math.sin(bot.yaw) * speed2 * dt;
      const nz2 = bot.z + -Math.cos(bot.yaw) * speed2 * dt;
      if (!collidesWithMap(mapData.grid, nx2, bot.y, bot.z, PLAYER_RADIUS, PLAYER_HEIGHT)) bot.x = nx2;
      if (!collidesWithMap(mapData.grid, bot.x, bot.y, nz2, PLAYER_RADIUS, PLAYER_HEIGHT)) bot.z = nz2;
    }
    return;
  }
  let nearest = null;
  let nearestDist = Infinity;
  let hasLos = false;
  for (const e of coop.enemies) {
    const d = Math.hypot(e.x - bot.x, e.z - bot.z);
    const eyeOrigin = { x: bot.x, y: bot.y + PLAYER_EYE_HEIGHT, z: bot.z };
    const targetEye = { x: e.x, y: e.y + (e.isBoss ? 1.8 : 1.3), z: e.z };
    const dir = {
      x: (targetEye.x - eyeOrigin.x) / (d || 1),
      y: (targetEye.y - eyeOrigin.y) / (d || 1),
      z: (targetEye.z - eyeOrigin.z) / (d || 1)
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
      const origin = { x: bot.x, y: bot.y + PLAYER_EYE_HEIGHT, z: bot.z };
      const aimDir = {
        x: -Math.sin(bot.yaw) * Math.cos(bot.pitch) + (Math.random() - 0.5) * 0.06,
        y: Math.sin(bot.pitch) + (Math.random() - 0.5) * 0.045,
        z: -Math.cos(bot.yaw) * Math.cos(bot.pitch) + (Math.random() - 0.5) * 0.06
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
    bot.y += 1;
  }
  const nz = bot.z + moveZ * dt;
  if (!collidesWithMap(mapData.grid, bot.x, bot.y, nz, PLAYER_RADIUS, PLAYER_HEIGHT)) bot.z = nz;
  else if (!collidesWithMap(mapData.grid, bot.x, bot.y + 1.05, nz, PLAYER_RADIUS, PLAYER_HEIGHT)) {
    bot.z = nz;
    bot.y += 1;
  }
  if (bot.y > 0.05 && !collidesWithMap(mapData.grid, bot.x, bot.y - 0.12, bot.z, PLAYER_RADIUS, PLAYER_HEIGHT)) {
    bot.y = Math.max(0.05, bot.y - 9.8 * dt);
  }
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT || 3e3);
var rooms = /* @__PURE__ */ new Map();
var clients = /* @__PURE__ */ new Map();
var pendingReconnects = /* @__PURE__ */ new Map();
var ipConnections = /* @__PURE__ */ new Map();
var RECONNECT_GRACE_MS = 2e4;
var MAX_ROOMS = 100;
var MAX_WS_PER_IP = 12;
var MAX_WS_PAYLOAD_BYTES = 32 * 1024;
function sanitizeAvatarUrl(raw) {
  if (typeof raw !== "string") return void 0;
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 8192) return void 0;
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return void 0;
  return trimmed;
}
function isSelectableWeapon(w) {
  return typeof w === "string" && Object.prototype.hasOwnProperty.call(WEAPONS, w) && !SUPPLY_WEAPONS.includes(w);
}
function sanitizeText(raw, maxLen, fallback = "") {
  if (typeof raw !== "string") return fallback;
  const cleaned = raw.replace(/[\x00-\x1F\x7F]/g, "").replace(/[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g, "").trim().slice(0, maxLen);
  return cleaned || fallback;
}
function sanitizeSessionToken(raw) {
  if (typeof raw !== "string") return null;
  const tok = raw.trim();
  if (tok.length < 12 || tok.length > 64) return null;
  if (!/^[a-zA-Z0-9_-]+$/.test(tok)) return null;
  return tok;
}
function isTokenInUse(token, excludeClientId) {
  if (pendingReconnects.has(token)) return true;
  for (const c of clients.values()) {
    if (c.id !== excludeClientId && c.sessionToken === token) return true;
  }
  return false;
}
function makeId(prefix = "") {
  return `${prefix}${crypto.randomBytes(6).toString("hex")}`;
}
function makeRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  do {
    code = "";
    for (let i = 0; i < 6; i++) {
      code += chars[crypto.randomInt(0, chars.length)];
    }
  } while (rooms.has(code));
  return code;
}
function pickVoteCandidates(current) {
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
function sendTo(ws, msg) {
  try {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  } catch (err) {
    console.warn("[ws] sendTo failed:", err?.message ?? err);
  }
}
function serializeRoom(room) {
  const votesObj = {};
  for (const [pid, mid] of room.mapVotes.entries()) {
    votesObj[pid] = mid;
  }
  const loadoutsObj = {};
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
      secondaryGun: p.secondaryGun ?? "pistol",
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
      spawnProtected: Boolean(p.spawnProtectedUntil && p.spawnProtectedUntil > Date.now())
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
      maxHp: a.maxHp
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
      fuseRemainingMs: g.landed ? Math.max(0, 2e3 - (Date.now() - g.landedAt)) : 2e3
    })),
    loadouts: loadoutsObj,
    hardpoint: room.hardpoint ? { ...room.hardpoint } : void 0,
    safeZone: room.safeZone ? { ...room.safeZone } : void 0,
    winnerText: room.winnerText,
    winnerId: room.winnerId,
    winnerTeam: room.winnerTeam,
    matchSummary: room.matchSummary ? { ...room.matchSummary } : void 0,
    coop: serializeCoopState(room.coop)
  };
}
function broadcastRoom(room, msg) {
  let payload;
  try {
    payload = JSON.stringify(msg);
  } catch (err) {
    console.warn("[ws] broadcast stringify failed:", err?.message ?? err);
    return;
  }
  for (const player of room.players.values()) {
    if (player.isBot) continue;
    const client = clients.get(player.id);
    if (client && client.ws.readyState === WebSocket.OPEN) {
      if (client.ws.bufferedAmount > 512e3) {
        if (msg.type === "room:state") continue;
      }
      try {
        client.ws.send(payload);
      } catch (err) {
        console.warn("[MP] broadcast send failed:", err?.message ?? err);
      }
    }
  }
}
var coopCallbacks = {
  makeId,
  broadcastRoom,
  sendToPlayer: (playerId, msg) => {
    const c = clients.get(playerId);
    if (c) sendTo(c.ws, msg);
  }
};
function getRoomSummaries() {
  const list = [];
  for (const room of rooms.values()) {
    if (room.settings.isPrivate) continue;
    const humanPlayers = Array.from(room.players.values()).filter((p) => !p.isBot);
    if (humanPlayers.length === 0) continue;
    const host = room.players.get(room.hostId);
    list.push({
      code: room.code,
      name: room.name,
      hostName: host?.name ?? "Host",
      mode: room.settings.mode,
      format: room.settings.format,
      mapId: room.settings.mapId,
      playerCount: humanPlayers.length,
      maxPlayers: room.settings.maxPlayers,
      status: room.status
    });
  }
  return list;
}
function normalizeMapId(raw) {
  if (typeof raw === "string" && ALL_MAPS.includes(raw)) {
    return raw;
  }
  return "magma";
}
function normalizeFormat(raw, fallbackMode) {
  if (raw === "coop" || raw === "solo" || raw === "ffa" || raw === "duo" || raw === "squad" || raw === "hardpoint") {
    return raw;
  }
  if (fallbackMode === "coop") return "coop";
  if (fallbackMode === "hardpoint") return "hardpoint";
  if (fallbackMode === "ffa") return "ffa";
  if (fallbackMode === "tdm") return "squad";
  return "solo";
}
function modeFromFormat(format) {
  if (format === "coop") return "coop";
  if (format === "hardpoint") return "hardpoint";
  if (format === "ffa") return "ffa";
  if (format === "solo") return "lms";
  return "tdm";
}
function isTeamMode(mode) {
  return mode === "tdm" || mode === "hardpoint";
}
function autoBalanceTeams(room) {
  if (room.settings.mode === "coop") {
    for (const p of room.players.values()) p.team = "alpha";
    return;
  }
  if (!isTeamMode(room.settings.mode)) {
    for (const p of room.players.values()) p.team = "none";
    return;
  }
  const all = Array.from(room.players.values());
  const humans = all.filter((p) => !p.isBot);
  const bots = all.filter((p) => p.isBot);
  let idx2 = 0;
  for (const p of humans) {
    p.team = idx2 % 2 === 0 ? "alpha" : "bravo";
    idx2++;
  }
  for (const b of bots) {
    b.team = idx2 % 2 === 0 ? "alpha" : "bravo";
    idx2++;
  }
}
function assignTeamForPlayer(room) {
  if (room.settings.mode === "coop") return "alpha";
  if (!isTeamMode(room.settings.mode)) return "none";
  let alphaCount = 0;
  let bravoCount = 0;
  for (const p of room.players.values()) {
    if (p.team === "alpha") alphaCount++;
    else if (p.team === "bravo") bravoCount++;
  }
  return alphaCount <= bravoCount ? "alpha" : "bravo";
}
function makeEmptyPlayer(id, name, isBot, team, weaponId, skinVariant, alive = true) {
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
    botBurstRemaining: 0
  };
}
function syncBotsInRoom(room) {
  const existingBots = Array.from(room.players.values()).filter((p) => p.isBot);
  const desired = Math.max(0, Math.min(6, room.settings.botCount));
  while (existingBots.length > desired) {
    const bot = existingBots.pop();
    room.players.delete(bot.id);
  }
  const botNames = ["[BOT] Ghost", "[BOT] Soap", "[BOT] Price", "[BOT] Viper", "[BOT] Titan", "[BOT] Apex"];
  const botWeapons = ["m4a1", "ak47", "mp5", "m4a1", "shotgun", "awp"];
  let idx2 = existingBots.length;
  while (idx2 < desired) {
    const id = makeId("bot_");
    const team = assignTeamForPlayer(room);
    const bot = makeEmptyPlayer(
      id,
      botNames[idx2 % botNames.length],
      true,
      team,
      botWeapons[idx2 % botWeapons.length],
      idx2 % 4,
      true
    );
    room.players.set(id, bot);
    idx2++;
  }
}
function spawnSinglePlayer(room, player, indexHint = 0) {
  const mapData = generateVoxelMap(room.settings.mapId);
  player.hp = MAX_HP;
  player.maxHp = MAX_HP;
  player.shield = room.settings.mode === "coop" ? 35 : 0;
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
  let preferred;
  if (room.settings.mode === "coop") {
    player.team = "alpha";
    preferred = mapData.spawns.alpha[indexHint % mapData.spawns.alpha.length];
  } else if (isTeamMode(room.settings.mode)) {
    if (player.team !== "alpha" && player.team !== "bravo") {
      player.team = assignTeamForPlayer(room);
    }
    preferred = player.team === "alpha" ? mapData.spawns.alpha[indexHint % mapData.spawns.alpha.length] : mapData.spawns.bravo[indexHint % mapData.spawns.bravo.length];
  } else {
    player.team = "none";
    preferred = mapData.spawns.ffa[indexHint % mapData.spawns.ffa.length];
  }
  const safe = findSafeSpawnPoint(mapData.grid, preferred, 8);
  player.x = safe.x;
  player.y = safe.y;
  player.z = safe.z;
  player.yaw = Math.atan2(-safe.x, -safe.z);
}
function spawnAllPlayers(room) {
  let alphaIdx = 0;
  let bravoIdx = 0;
  let ffaIdx = 0;
  for (const player of room.players.values()) {
    if (player.weaponId === "plasma") {
      player.weaponId = "m4a1";
    }
    if (room.settings.mode === "coop") {
      spawnSinglePlayer(room, player, alphaIdx++);
    } else if (isTeamMode(room.settings.mode)) {
      if (player.team !== "alpha" && player.team !== "bravo") {
        player.team = assignTeamForPlayer(room);
      }
      spawnSinglePlayer(room, player, player.team === "alpha" ? alphaIdx++ : bravoIdx++);
    } else {
      spawnSinglePlayer(room, player, ffaIdx++);
    }
  }
}
function resolveVotedMap(room) {
  if (room.mapVotes.size === 0) return room.settings.mapId;
  const counts = /* @__PURE__ */ new Map();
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
    if (c > bestCount || c === bestCount && m === hostVote) {
      bestMap = m;
      bestCount = c;
    }
  }
  return bestMap;
}
function spawnMultiplayerSupplyDrop(room, forcedType) {
  const mapData = generateVoxelMap(room.settings.mapId);
  const maxDrops = mapData.isLarge ? 6 : 4;
  if (room.supplies.length >= maxDrops) return;
  const anchors = mapData.dropAnchors;
  const pos = anchors && anchors.length > 0 && Math.random() < 0.65 ? anchors[Math.floor(Math.random() * anchors.length)] : findRandomOpenDropPoint(mapData.grid, 3, mapData.isLarge ? 35 : 19);
  const roll = Math.random();
  const type = forcedType ?? (roll < 0.3 ? "health" : roll < 0.56 ? "shield" : roll < 0.78 ? "ammo" : "weapon");
  const weaponId = type === "weapon" ? SUPPLY_WEAPONS[Math.floor(Math.random() * SUPPLY_WEAPONS.length)] : void 0;
  const now = Date.now();
  room.supplies.push({
    id: makeId("drop_"),
    type,
    weaponId,
    x: pos.x,
    y: pos.y,
    z: pos.z,
    spawnedAt: now,
    expiresAt: now + 45e3
  });
}
function buildMatchSummary(room) {
  const players = Array.from(room.players.values());
  players.sort(
    (a, b) => b.kills - a.kills || b.captures - a.captures || b.damageDealt - a.damageDealt || a.deaths - b.deaths
  );
  const mvp = players[0];
  return {
    mvpId: mvp?.id ?? "",
    mvpName: mvp?.name ?? "Unknown",
    mvpKills: mvp?.kills ?? 0,
    mvpHeadshots: mvp?.headshots ?? 0,
    mvpDamage: mvp?.damageDealt ?? 0,
    overdriveActive: room.overdriveActive,
    mode: room.settings.mode,
    alphaScore: room.alphaScore,
    bravoScore: room.bravoScore
  };
}
function finalizeRound(room, text, winnerId, winnerTeam) {
  room.status = "round_end";
  room.roundEndAt = Date.now();
  room.winnerId = winnerId;
  room.winnerTeam = winnerTeam;
  room.winnerText = text;
  room.matchSummary = buildMatchSummary(room);
  broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
}
function startRound(room) {
  syncBotsInRoom(room);
  if (room.status === "lobby") {
    room.settings.mapId = resolveVotedMap(room);
  }
  room.roundNumber += 1;
  room.matchId = makeId("m_");
  room.status = "countdown";
  room.countdownSec = 3;
  room.winnerText = null;
  room.winnerId = null;
  room.winnerTeam = null;
  room.matchSummary = void 0;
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
      p.weaponId = isSelectableWeapon(lo.primaryGun) ? lo.primaryGun : "m4a1";
      p.secondaryGun = SIDEARM_WEAPONS.includes(lo.secondaryGun) ? lo.secondaryGun : "pistol";
      p.grenades = lo.grenadeCount ?? 2;
    } else {
      p.secondaryGun = "pistol";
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
  if (room.settings.mode === "coop") {
    room.coop = createInitialCoopRuntime();
    room.roundTimeLeft = room.coop.waveDuration;
    room.scoreLimit = 0;
    room.hardpoint = void 0;
    room.safeZone = void 0;
    for (const p of room.players.values()) p.wins = 0;
  } else if (room.settings.mode === "hardpoint") {
    room.coop = void 0;
    room.roundTimeLeft = room.settings.roundTimeSec;
    room.scoreLimit = 100;
    room.hardpointIndex = 0;
    room.hardpointTick = 0;
    const hp = mapData.hardpoints[0] ?? { x: 0.5, z: 0.5, radius: 4.5 };
    room.hardpoint = {
      x: hp.x,
      z: hp.z,
      radius: hp.radius,
      owner: "none",
      contested: false,
      timeLeft: 45
    };
    room.safeZone = void 0;
  } else if (room.settings.mode === "lms") {
    room.coop = void 0;
    room.roundTimeLeft = room.settings.roundTimeSec;
    room.scoreLimit = 0;
    room.hardpoint = void 0;
    const lmsMapData = generateVoxelMap(room.settings.mapId);
    room.safeZone = {
      centerX: 0,
      centerZ: 0,
      radius: lmsMapData.isLarge ? 42 : 26,
      targetRadius: lmsMapData.isLarge ? 8 : 6,
      damagePerSec: 12
    };
    room.safeZoneDamageTick = 0;
  } else {
    room.coop = void 0;
    room.roundTimeLeft = room.settings.roundTimeSec;
    room.scoreLimit = 15;
    room.hardpoint = void 0;
    room.safeZone = void 0;
  }
  spawnAllPlayers(room);
  broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
}
function checkWinCondition(room) {
  if (room.status !== "playing") return;
  if (room.settings.mode === "coop") return;
  const players = Array.from(room.players.values());
  const alive = players.filter((p) => p.alive);
  if (room.settings.mode === "lms") {
    if (players.length >= 2 && alive.length <= 1) {
      if (alive.length === 1) {
        alive[0].wins += 1;
        finalizeRound(room, `${alive[0].name} is the Last Man Standing!`, alive[0].id, null);
      } else {
        finalizeRound(room, "Draw \u2014 Mutual Elimination!", null, null);
      }
    }
    return;
  }
  if (room.settings.mode === "tdm" || room.settings.mode === "hardpoint") {
    if (room.alphaScore >= room.scoreLimit) {
      for (const p of players) if (p.team === "alpha") p.wins += 1;
      finalizeRound(room, "Alpha Squad Wins!", null, "alpha");
    } else if (room.bravoScore >= room.scoreLimit) {
      for (const p of players) if (p.team === "bravo") p.wins += 1;
      finalizeRound(room, "Bravo Squad Wins!", null, "bravo");
    }
    return;
  }
  if (room.settings.mode === "ffa") {
    const top = players.find((p) => p.kills >= room.scoreLimit);
    if (top) {
      top.wins += 1;
      finalizeRound(room, `${top.name} Wins Free-for-All!`, top.id, null);
    }
  }
}
function processShot(room, shooter, origin, directions, _weaponId, roundId, matchId) {
  if (typeof matchId === "string" && matchId !== room.matchId) {
    console.warn(`[MP] dropped stale shot matchId=${matchId} expected=${room.matchId}`);
    return;
  }
  if (typeof roundId === "number" && roundId !== room.roundNumber) {
    return;
  }
  if (!origin || !Array.isArray(directions) || directions.length === 0) return;
  if (!Number.isFinite(origin.x) || !Number.isFinite(origin.y) || !Number.isFinite(origin.z)) return;
  if (room.settings.mode === "coop") {
    processCoopShot(room, shooter, origin, directions, shooter.weaponId, coopCallbacks);
    return;
  }
  if (room.status !== "playing" || !shooter.alive || shooter.downed) return;
  const weaponId = WEAPONS[shooter.weaponId] ? shooter.weaponId : "m4a1";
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
  shooter.spawnProtectedUntil = 0;
  const eyeH = shooter.crouching ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT;
  const expectedEye = { x: shooter.x, y: shooter.y + eyeH, z: shooter.z };
  const dxO = origin.x - expectedEye.x;
  const dyO = origin.y - expectedEye.y;
  const dzO = origin.z - expectedEye.z;
  const safeOrigin = dxO * dxO + dyO * dyO + dzO * dzO > 0.45 ? expectedEye : origin;
  const mapData = generateVoxelMap(room.settings.mapId);
  const maxDirs = Math.min(weapon.pellets, 16);
  const dirs = directions.slice(0, maxDirs).filter((d) => d && Number.isFinite(d.x) && Number.isFinite(d.y) && Number.isFinite(d.z));
  if (dirs.length === 0) return;
  const victimHits = /* @__PURE__ */ new Map();
  const fx = -Math.sin(shooter.yaw) * Math.cos(shooter.pitch);
  const fy = Math.sin(shooter.pitch);
  const fz = -Math.cos(shooter.yaw) * Math.cos(shooter.pitch);
  for (const rawDir of dirs) {
    const len = Math.hypot(rawDir.x, rawDir.y, rawDir.z);
    if (!Number.isFinite(len) || len < 1e-4) continue;
    const dir = { x: rawDir.x / len, y: rawDir.y / len, z: rawDir.z / len };
    if (!shooter.isBot && dir.x * fx + dir.y * fy + dir.z * fz < 0.5) continue;
    const wallHit = raycastVoxelMap(mapData.grid, safeOrigin, dir, weapon.range);
    let maxDist = wallHit ? wallHit.distance : weapon.range;
    let hitPoint = wallHit ? wallHit.point : {
      x: safeOrigin.x + dir.x * weapon.range,
      y: safeOrigin.y + dir.y * weapon.range,
      z: safeOrigin.z + dir.z * weapon.range
    };
    let bestTarget = null;
    let bestHeadshot = false;
    for (const target of room.players.values()) {
      if (target.id === shooter.id || !target.alive) continue;
      if (target.spawnProtectedUntil && target.spawnProtectedUntil > now) continue;
      if (isTeamMode(room.settings.mode) && !room.settings.friendlyFire && target.team === shooter.team) {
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
          z: safeOrigin.z + dir.z * headT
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
          z: safeOrigin.z + dir.z * bodyT
        };
      }
    }
    if (bestTarget && (!room.settings.headshotOnly || bestHeadshot)) {
      const falloffStart = weapon.range * 0.45;
      const falloff = maxDist > falloffStart ? Math.max(0.55, 1 - (maxDist - falloffStart) / (weapon.range - falloffStart) * 0.45) : 1;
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
    }
    if (!bestTarget) {
      let bestAnimal = null;
      let bestAnimalDist = maxDist;
      for (const animal of room.animals) {
        const r = animal.type === "chicken" ? 0.35 : 0.55;
        const h = animal.type === "chicken" ? 0.72 : 1.05;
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
      type: "combat:shot",
      shot: {
        eventId: makeId("shot_"),
        shooterId: shooter.id,
        weaponId,
        origin: safeOrigin,
        hitPoint,
        hitPlayerId: bestTarget ? bestTarget.id : null,
        headshot: bestHeadshot,
        damage: bestTarget ? victimHits.get(bestTarget.id)?.damage ?? 0 : 0,
        isPlasma: weaponId === "plasma"
      }
    });
  }
  for (const [targetId, hit] of victimHits.entries()) {
    const target = room.players.get(targetId);
    if (!target || !target.alive) continue;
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
          type: "combat:hit",
          eventId: makeId("hit_"),
          targetId: target.id,
          damage: hit.damage,
          headshot: hit.headshot,
          killed,
          remainingHp: target.hp,
          roundId: room.roundNumber,
          matchId: room.matchId
        });
      }
    }
    if (!target.isBot) {
      const targetClient = clients.get(target.id);
      if (targetClient) {
        sendTo(targetClient.ws, {
          type: "combat:damaged",
          eventId: makeId("dmg_"),
          attackerId: shooter.id,
          attackerX: shooter.x,
          attackerZ: shooter.z,
          damage: hit.damage,
          remainingHp: target.hp,
          headshot: hit.headshot,
          roundId: room.roundNumber,
          matchId: room.matchId
        });
      }
    }
    if (killed) {
      target.alive = false;
      target.deaths += 1;
      shooter.kills += 1;
      if (hit.headshot) shooter.headshots += 1;
      if (room.settings.mode === "tdm") {
        if (shooter.team === "alpha") room.alphaScore += 1;
        else if (shooter.team === "bravo") room.bravoScore += 1;
      }
      if (room.settings.mode !== "lms") {
        target.respawnTimer = 3;
      }
      spawnDeathChickenBurst(room, target.x, target.y, target.z);
      const entry = {
        id: makeId("kill_"),
        killerId: shooter.id,
        killerName: shooter.name,
        killerTeam: shooter.team,
        victimId: target.id,
        victimName: target.name,
        victimTeam: target.team,
        weaponId,
        headshot: hit.headshot,
        timestamp: Date.now()
      };
      broadcastRoom(room, { type: "combat:kill", entry });
    }
  }
  checkWinCondition(room);
}
function stepSupplies(room, dt) {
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
    let claimedBy = null;
    for (const p of room.players.values()) {
      if (!p.alive || p.downed) continue;
      if (Math.hypot(p.x - drop.x, p.z - drop.z) <= 1.75 && Math.abs(p.y - drop.y) <= 2.2) {
        claimedBy = p;
        break;
      }
    }
    if (!claimedBy) continue;
    room.supplies.splice(i, 1);
    let label = "";
    if (drop.type === "health") {
      claimedBy.hp = Math.min(MAX_HP, claimedBy.hp + 90);
      label = "+90 HP MEDKIT";
    } else if (drop.type === "shield") {
      claimedBy.shield = Math.min(MAX_SHIELD, claimedBy.shield + 65);
      label = "+65 SHIELD CELL";
    } else if (drop.type === "ammo") {
      label = "AMMO REFILLED";
    } else if (drop.type === "weapon" && drop.weaponId) {
      claimedBy.weaponId = drop.weaponId;
      label = WEAPONS[drop.weaponId].name.toUpperCase();
    } else if (drop.type === "grenade") {
      claimedBy.grenades = Math.min(4, (claimedBy.grenades ?? 2) + 1);
      label = "+1 FRAG GRENADE";
    }
    broadcastRoom(room, {
      type: "supply:claimed",
      claim: {
        dropId: drop.id,
        type: drop.type,
        weaponId: drop.weaponId,
        playerId: claimedBy.id,
        playerName: claimedBy.name,
        label
      }
    });
  }
}
var MAX_ANIMALS = 12;
var ANIMAL_TYPES = ["pig", "cow", "sheep", "chicken"];
function getAnimalCap(room) {
  if (room.safeZone) {
    const mapData = generateVoxelMap(room.settings.mapId);
    const initialR = mapData.isLarge ? 42 : 26;
    const ratio = Math.max(0.3, Math.min(1, room.safeZone.radius / initialR));
    return Math.max(4, Math.round(MAX_ANIMALS * ratio));
  }
  return MAX_ANIMALS;
}
function spawnRandomAnimal(room, typeOverride, near) {
  const cap = getAnimalCap(room);
  if (room.animals.length >= cap) return;
  const mapData = generateVoxelMap(room.settings.mapId);
  let pos;
  if (near) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 1.4 + Math.random() * 1.1;
    pos = findSafeSpawnPoint(mapData.grid, {
      x: near.x + Math.cos(angle) * dist,
      y: near.y + 0.2,
      z: near.z + Math.sin(angle) * dist
    }, 3);
  } else {
    pos = findRandomOpenDropPoint(mapData.grid, 3, mapData.isLarge ? 35 : 19);
    for (const p of room.players.values()) {
      if (p.alive && Math.hypot(p.x - pos.x, p.z - pos.z) < 6) {
        return;
      }
    }
  }
  const type = typeOverride ?? ANIMAL_TYPES[Math.floor(Math.random() * ANIMAL_TYPES.length)];
  const maxHp = type === "chicken" ? 35 : type === "sheep" ? 60 : 80;
  room.animals.push({
    id: makeId("ani_"),
    type,
    x: pos.x,
    y: pos.y,
    z: pos.z,
    yaw: Math.random() * Math.PI * 2,
    hp: maxHp,
    maxHp,
    targetYaw: Math.random() * Math.PI * 2,
    nextDecisionAt: Date.now() + 1500
  });
}
function killAnimal(room, animal) {
  const idx2 = room.animals.findIndex((a) => a.id === animal.id);
  if (idx2 === -1) return;
  room.animals.splice(idx2, 1);
  const roll = Math.random();
  let dropType = "health";
  let weaponId;
  if (roll < 0.35) dropType = "health";
  else if (roll < 0.6) dropType = "shield";
  else if (roll < 0.8) dropType = "ammo";
  else if (roll < 0.9) dropType = "grenade";
  else {
    dropType = "weapon";
    weaponId = SUPPLY_WEAPONS[Math.floor(Math.random() * SUPPLY_WEAPONS.length)];
  }
  room.supplies.push({
    id: makeId("sup_"),
    type: dropType,
    weaponId,
    x: animal.x,
    y: animal.y,
    z: animal.z,
    spawnedAt: Date.now(),
    expiresAt: Date.now() + 35e3
  });
}
function spawnDeathChickenBurst(room, x, y, z) {
  const now = Date.now();
  if (now - room.chickenBurstAt < 3e3) return;
  room.chickenBurstAt = now;
  const cap = getAnimalCap(room);
  const count = Math.min(3, Math.max(0, cap - room.animals.length));
  for (let i = 0; i < count; i++) {
    spawnRandomAnimal(room, "chicken", { x, y, z });
  }
}
function stepAnimals(room, dt) {
  const now = Date.now();
  room.animalSpawnCooldown -= dt;
  if (room.animalSpawnCooldown <= 0) {
    room.animalSpawnCooldown = 7;
    spawnRandomAnimal(room);
  }
  const mapData = generateVoxelMap(room.settings.mapId);
  for (const a of room.animals) {
    if (now > a.nextDecisionAt) {
      a.nextDecisionAt = now + 1500 + Math.random() * 2e3;
      a.targetYaw = a.yaw + (Math.random() - 0.5) * 2.2;
    }
    let diff = a.targetYaw - a.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    a.yaw += diff * Math.min(1, dt * 4);
    const speed = a.type === "chicken" ? 2.4 : 1.7;
    const nx = a.x - Math.sin(a.yaw) * speed * dt;
    const nz = a.z - Math.cos(a.yaw) * speed * dt;
    const r = a.type === "chicken" ? 0.25 : 0.4;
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
function stepGrenades(room, dt) {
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
    if (g.landed && now - g.landedAt >= 2e3) {
      room.grenades.splice(i, 1);
      const radius = 6.5;
      broadcastRoom(room, {
        type: "grenade:explode",
        id: g.id,
        x: g.x,
        y: g.y,
        z: g.z,
        radius,
        ownerId: g.ownerId
      });
      const owner = room.players.get(g.ownerId);
      for (const target of room.players.values()) {
        if (!target.alive) continue;
        if (target.spawnProtectedUntil && target.spawnProtectedUntil > now) continue;
        if (target.id !== g.ownerId && isTeamMode(room.settings.mode) && target.team === g.ownerTeam && !room.settings.friendlyFire) {
          continue;
        }
        const dx = target.x - g.x;
        const dy = target.y + 0.9 - g.y;
        const dz = target.z - g.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > radius) continue;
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
              type: "combat:damaged",
              eventId: makeId("dmg_"),
              attackerId: g.ownerId,
              attackerX: g.x,
              attackerZ: g.z,
              damage: dmg,
              remainingHp: target.hp,
              headshot: false,
              roundId: room.roundNumber,
              matchId: room.matchId
            });
          }
        }
        if (target.hp <= 0) {
          target.alive = false;
          target.deaths += 1;
          if (owner && target.id !== owner.id) {
            owner.kills += 1;
            if (room.settings.mode === "tdm") {
              if (owner.team === "alpha") room.alphaScore += 1;
              else if (owner.team === "bravo") room.bravoScore += 1;
            }
          }
          if (room.settings.mode !== "lms") {
            target.respawnTimer = 3;
          }
          spawnDeathChickenBurst(room, target.x, target.y, target.z);
          broadcastRoom(room, {
            type: "combat:kill",
            entry: {
              id: makeId("kill_"),
              killerId: g.ownerId,
              killerName: owner?.name ?? "Grenade",
              killerTeam: g.ownerTeam,
              victimId: target.id,
              victimName: target.name,
              victimTeam: target.team,
              weaponId: "m4a1",
              headshot: false,
              timestamp: now
            }
          });
        }
      }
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
function stepHardpoint(room, dt) {
  if (room.settings.mode !== "hardpoint" || !room.hardpoint) return;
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
    zone.owner = "none";
    zone.contested = false;
  }
  const alphaIn = [];
  const bravoIn = [];
  for (const p of room.players.values()) {
    if (!p.alive) continue;
    if (Math.hypot(p.x - zone.x, p.z - zone.z) <= zone.radius) {
      if (p.team === "alpha") alphaIn.push(p);
      else if (p.team === "bravo") bravoIn.push(p);
    }
  }
  zone.contested = alphaIn.length > 0 && bravoIn.length > 0;
  if (alphaIn.length > 0 && bravoIn.length === 0) {
    zone.owner = "alpha";
  } else if (bravoIn.length > 0 && alphaIn.length === 0) {
    zone.owner = "bravo";
  } else if (alphaIn.length === 0 && bravoIn.length === 0) {
    zone.owner = "none";
  }
  room.hardpointTick += dt;
  if (room.hardpointTick >= 1 && !zone.contested) {
    room.hardpointTick = 0;
    if (zone.owner === "alpha") {
      room.alphaScore = Math.min(room.scoreLimit, room.alphaScore + 2);
      for (const p of alphaIn) p.captures += 1;
    } else if (zone.owner === "bravo") {
      room.bravoScore = Math.min(room.scoreLimit, room.bravoScore + 2);
      for (const p of bravoIn) p.captures += 1;
    }
    checkWinCondition(room);
  }
}
function stepSafeZone(room, dt) {
  if (room.settings.mode !== "lms" || !room.safeZone) return;
  const mapData = generateVoxelMap(room.settings.mapId);
  const sz = room.safeZone;
  const startR = mapData.isLarge ? 42 : 26;
  const elapsedFrac = 1 - Math.max(0, room.roundTimeLeft / Math.max(1, room.settings.roundTimeSec));
  sz.radius = Math.max(sz.targetRadius, startR - elapsedFrac * (startR - sz.targetRadius));
  room.safeZoneDamageTick += dt;
  if (room.safeZoneDamageTick >= 1) {
    room.safeZoneDamageTick = 0;
    for (const p of room.players.values()) {
      if (!p.alive) continue;
      if (Math.hypot(p.x - sz.centerX, p.z - sz.centerZ) > sz.radius) {
        p.hp = Math.max(0, p.hp - sz.damagePerSec);
        if (!p.isBot) {
          const c = clients.get(p.id);
          if (c) {
            sendTo(c.ws, {
              type: "combat:damaged",
              attackerId: "zone",
              attackerX: sz.centerX,
              attackerZ: sz.centerZ,
              damage: sz.damagePerSec,
              remainingHp: p.hp,
              headshot: false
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
function stepRespawns(room, dt) {
  if (room.settings.mode === "coop" || room.settings.mode === "lms") return;
  let idx2 = Math.floor(Math.random() * 12);
  for (const p of room.players.values()) {
    if (p.alive || !p.respawnTimer || p.respawnTimer <= 0) continue;
    p.respawnTimer -= dt;
    if (p.respawnTimer <= 0) {
      spawnSinglePlayer(room, p, idx2++);
    }
  }
}
function stepBots(room, dt) {
  const mapData = generateVoxelMap(room.settings.mapId);
  const now = Date.now();
  const players = Array.from(room.players.values());
  for (const bot of players) {
    if (!bot.isBot || !bot.alive || bot.downed) continue;
    if (room.settings.mode === "coop") {
      stepCoopAllyBot(room, bot, dt, mapData, now, coopCallbacks);
      continue;
    }
    let nearestEnemy = null;
    let nearestDist = Infinity;
    let hasLos = false;
    for (const other of players) {
      if (other.id === bot.id || !other.alive) continue;
      if (isTeamMode(room.settings.mode) && other.team === bot.team) continue;
      const dx = other.x - bot.x;
      const dy = other.y - bot.y;
      const dz = other.z - bot.z;
      const d = Math.hypot(dx, dy, dz);
      const eyeOrigin = { x: bot.x, y: bot.y + PLAYER_EYE_HEIGHT, z: bot.z };
      const targetEye = {
        x: other.x,
        y: other.y + (other.crouching ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT) - 0.15,
        z: other.z
      };
      const dir = {
        x: (targetEye.x - eyeOrigin.x) / (d || 1),
        y: (targetEye.y - eyeOrigin.y) / (d || 1),
        z: (targetEye.z - eyeOrigin.z) / (d || 1)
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
    if (room.settings.mode === "hardpoint" && room.hardpoint && !hasLos) {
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
        const origin = { x: bot.x, y: bot.y + PLAYER_EYE_HEIGHT, z: bot.z };
        const aimDir = {
          x: -Math.sin(bot.yaw) * Math.cos(bot.pitch) + (Math.random() - 0.5) * 0.075,
          y: Math.sin(bot.pitch) + (Math.random() - 0.5) * 0.055,
          z: -Math.cos(bot.yaw) * Math.cos(bot.pitch) + (Math.random() - 0.5) * 0.075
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
      bot.y += 1;
    } else {
      bot.botStrafeDir = -(bot.botStrafeDir ?? 1);
    }
    const nextZ = bot.z + moveZ * dt;
    if (!collidesWithMap(mapData.grid, bot.x, bot.y, nextZ, PLAYER_RADIUS, PLAYER_HEIGHT)) {
      bot.z = nextZ;
    } else if (!collidesWithMap(mapData.grid, bot.x, bot.y + 1.05, nextZ, PLAYER_RADIUS, PLAYER_HEIGHT)) {
      bot.z = nextZ;
      bot.y += 1;
    } else {
      bot.botStrafeDir = -(bot.botStrafeDir ?? 1);
    }
    if (bot.y > 0.02 && !collidesWithMap(mapData.grid, bot.x, bot.y - 0.12, bot.z, PLAYER_RADIUS, PLAYER_HEIGHT)) {
      bot.y = Math.max(0.02, bot.y - (room.settings.lowGravity ? 4.8 : 9.8) * dt);
    }
  }
}
function removeClientFromRoom(client, isIntentionalLeave = true) {
  if (!client.roomCode) return;
  const roomCode = client.roomCode;
  const room = rooms.get(roomCode);
  client.roomCode = null;
  if (!room) return;
  if (!isIntentionalLeave && client.sessionToken && room.status !== "lobby") {
    const droppingPlayer = room.players.get(client.id);
    if (droppingPlayer) {
      droppingPlayer.connected = false;
    }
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
      broadcastRoom(r, { type: "room:state", room: serializeRoom(r) });
    }, RECONNECT_GRACE_MS);
    pendingReconnects.set(token, {
      roomCode,
      playerId: client.id,
      disconnectedAt: Date.now(),
      timer
    });
    console.warn(`[MP] client ${client.id} dropped in ${roomCode}; waiting ${RECONNECT_GRACE_MS / 1e3}s for rejoin`);
    broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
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
  broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
}
var simInterval = setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    try {
      const dt = Math.min(0.05, Math.max(1e-3, (now - room.lastTickAt) / 1e3));
      room.lastTickAt = now;
      if (room.status === "countdown") {
        room.countdownSec -= dt;
        if (room.countdownSec <= 0) {
          room.status = "playing";
          room.countdownSec = 0;
        }
        broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
      } else if (room.status === "playing") {
        if (room.settings.mode === "coop") {
          stepCoopRoom(room, dt, coopCallbacks);
          stepBots(room, dt);
        } else {
          room.roundTimeLeft -= dt;
          if (room.roundTimeLeft <= 30 && !room.overdriveTriggered) {
            room.overdriveTriggered = true;
            room.overdriveActive = true;
            spawnMultiplayerSupplyDrop(room, "weapon");
          }
          stepSupplies(room, dt);
          stepAnimals(room, dt);
          stepGrenades(room, dt);
          stepHardpoint(room, dt);
          stepSafeZone(room, dt);
          stepRespawns(room, dt);
          stepBots(room, dt);
          if (room.roundTimeLeft <= 0 && room.status === "playing") {
            room.roundTimeLeft = 0;
            const players = Array.from(room.players.values());
            if (room.settings.mode === "lms") {
              const alive = players.filter((p) => p.alive).sort((a, b) => b.hp - a.hp || b.kills - a.kills);
              if (alive.length > 0) {
                alive[0].wins += 1;
                finalizeRound(room, `Time Up \u2014 ${alive[0].name} Wins (${alive[0].hp} HP)!`, alive[0].id, null);
              } else {
                finalizeRound(room, "Time Up \u2014 Draw!", null, null);
              }
            } else if (room.settings.mode === "ffa") {
              const sorted = [...players].sort((a, b) => b.kills - a.kills || b.damageDealt - a.damageDealt);
              if (sorted.length > 0) {
                sorted[0].wins += 1;
                finalizeRound(room, `Time Up \u2014 ${sorted[0].name} Wins (${sorted[0].kills} Kills)!`, sorted[0].id, null);
              } else {
                finalizeRound(room, "Time Up \u2014 Draw!", null, null);
              }
            } else {
              if (room.alphaScore > room.bravoScore) {
                for (const p of players) if (p.team === "alpha") p.wins += 1;
                finalizeRound(room, `Time Up \u2014 Alpha Wins (${room.alphaScore}\u2013${room.bravoScore})!`, null, "alpha");
              } else if (room.bravoScore > room.alphaScore) {
                for (const p of players) if (p.team === "bravo") p.wins += 1;
                finalizeRound(room, `Time Up \u2014 Bravo Wins (${room.bravoScore}\u2013${room.alphaScore})!`, null, "bravo");
              } else {
                finalizeRound(room, `Time Up \u2014 Draw (${room.alphaScore}\u2013${room.bravoScore})!`, null, null);
              }
            }
            continue;
          }
        }
        if (now - room.lastBroadcastAt >= 66) {
          room.lastBroadcastAt = now;
          broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
        }
      }
    } catch (err) {
      console.warn(`[sim] room ${room.code} tick error:`, err?.message ?? err);
    }
  }
}, 50);
function getLanAddresses(port) {
  const results = [];
  const nets = os.networkInterfaces();
  for (const [iface, addrs] of Object.entries(nets)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.family !== "IPv4" || addr.internal) continue;
      if (addr.address.startsWith("169.254.")) continue;
      results.push({
        ip: addr.address,
        iface,
        url: `http://${addr.address}:${port}`,
        wsUrl: `ws://${addr.address}:${port}/ws`
      });
    }
  }
  results.sort((a, b) => {
    const score = (ip) => ip.startsWith("192.168.43.") || ip.startsWith("192.168.137.") ? 0 : ip.startsWith("192.168.") ? 1 : ip.startsWith("10.") ? 2 : 3;
    return score(a.ip) - score(b.ip);
  });
  return results;
}
var COMPRESSIBLE_RE = /^(text\/|application\/(javascript|json|manifest\+json|xml|xhtml\+xml)|image\/svg\+xml)/i;
function compressionMiddleware() {
  return (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }
    const acceptEncoding = String(req.headers["accept-encoding"] || "");
    const useBrotli = /\bbr\b/i.test(acceptEncoding);
    const useGzip = /\bgzip\b/i.test(acceptEncoding);
    if (!useBrotli && !useGzip) {
      next();
      return;
    }
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    let compressor = null;
    let decided = false;
    const decide = () => {
      if (decided) return compressor !== null;
      decided = true;
      if (res.statusCode < 200 || res.statusCode === 204 || res.statusCode === 304) {
        return false;
      }
      if (res.getHeader("Content-Encoding")) {
        return false;
      }
      const contentType = String(res.getHeader("Content-Type") || "");
      if (!COMPRESSIBLE_RE.test(contentType)) {
        return false;
      }
      res.removeHeader("Content-Length");
      res.setHeader("Vary", "Accept-Encoding");
      if (useBrotli) {
        res.setHeader("Content-Encoding", "br");
        compressor = zlib.createBrotliCompress({
          params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 }
        });
      } else {
        res.setHeader("Content-Encoding", "gzip");
        compressor = zlib.createGzip({ level: 6 });
      }
      compressor.on("data", (chunk) => {
        origWrite(chunk);
      });
      compressor.on("end", () => {
        origEnd();
      });
      compressor.on("error", () => {
        origEnd();
      });
      return true;
    };
    res.write = ((chunk, encodingOrCb, cb) => {
      if (decide() && compressor) {
        if (typeof encodingOrCb === "function") {
          return compressor.write(chunk, encodingOrCb);
        }
        return compressor.write(chunk, encodingOrCb, cb);
      }
      return origWrite(chunk, encodingOrCb, cb);
    });
    res.end = ((chunk, encodingOrCb, cb) => {
      if (decide() && compressor) {
        if (typeof chunk === "function") {
          compressor.end(chunk);
          return res;
        }
        if (typeof encodingOrCb === "function") {
          compressor.end(chunk, encodingOrCb);
          return res;
        }
        compressor.end(chunk, encodingOrCb, cb);
        return res;
      }
      return origEnd(chunk, encodingOrCb, cb);
    });
    next();
  };
}
async function bootstrap() {
  const isProd = process.env.NODE_ENV === "production";
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", process.env.TRUST_PROXY !== "false" ? 1 : false);
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
    next();
  });
  if (isProd) {
    app.use(compressionMiddleware());
  }
  app.use(express.json({ limit: "16kb" }));
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean);
  const apiRateMap = /* @__PURE__ */ new Map();
  app.use("/api", (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    let bucket = apiRateMap.get(ip);
    if (!bucket || now > bucket.resetAt) {
      bucket = { count: 0, resetAt: now + 1e4 };
      apiRateMap.set(ip, bucket);
    }
    bucket.count += 1;
    if (bucket.count > 60) {
      res.status(429).json({ ok: false, error: "Too many requests" });
      return;
    }
    next();
  });
  app.use("/api", (req, res, next) => {
    const reqOrigin = req.headers.origin;
    if (allowedOrigins.length > 0 && isProd) {
      if (reqOrigin && allowedOrigins.includes(reqOrigin)) {
        res.setHeader("Access-Control-Allow-Origin", reqOrigin);
        res.setHeader("Vary", "Origin");
      }
    } else {
      res.setHeader("Access-Control-Allow-Origin", "*");
    }
    res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, mode: "blockops-host" });
  });
  app.get("/api/lan-info", (_req, res) => {
    if (isProd) {
      res.status(403).json({ ok: false, error: "LAN info is disabled in production" });
      return;
    }
    const addresses = getLanAddresses(PORT);
    res.json({
      ok: true,
      port: PORT,
      addresses,
      primaryUrl: addresses[0]?.url ?? null,
      primaryHost: addresses[0] ? `${addresses[0].ip}:${PORT}` : null,
      rooms: rooms.size
    });
  });
  app.get("/api/rooms", (_req, res) => {
    res.json({ rooms: getRoomSummaries() });
  });
  const server = http.createServer(app);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_WS_PAYLOAD_BYTES
  });
  function isOriginAllowed(req) {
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
  server.on("upgrade", (req, socket, head) => {
    try {
      const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
      if (url.pathname !== "/ws") {
        socket.destroy();
        return;
      }
      if (!isOriginAllowed(req)) {
        socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
        socket.destroy();
        return;
      }
      const rawIp = (typeof req.headers["x-forwarded-for"] === "string" ? req.headers["x-forwarded-for"].split(",")[0].trim() : "") || req.socket.remoteAddress || "unknown";
      const currentConns = ipConnections.get(rawIp) || 0;
      if (currentConns >= MAX_WS_PER_IP) {
        socket.write("HTTP/1.1 429 Too Many Requests\r\n\r\n");
        socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        ws._clientIp = rawIp;
        ipConnections.set(rawIp, currentConns + 1);
        wss.emit("connection", ws, req);
      });
    } catch {
      socket.destroy();
    }
  });
  const heartbeatInterval = setInterval(() => {
    for (const c of clients.values()) {
      if (!c.isAlive) {
        console.warn(`[ws] terminating unresponsive socket ${c.id}`);
        try {
          c.ws.terminate();
        } catch {
        }
        continue;
      }
      c.isAlive = false;
      try {
        c.ws.ping();
      } catch {
      }
    }
  }, 1e4);
  wss.on("close", () => clearInterval(heartbeatInterval));
  wss.on("connection", (ws) => {
    const clientIp = ws._clientIp || "unknown";
    let clientId = makeId("p_");
    const client = { id: clientId, ws, roomCode: null, sessionToken: null, isAlive: true };
    clients.set(clientId, client);
    const rateBuckets = /* @__PURE__ */ new Map();
    const checkRate = (key, maxCount, windowMs) => {
      const now = Date.now();
      let b = rateBuckets.get(key);
      if (!b || now > b.resetAt) {
        b = { count: 0, resetAt: now + windowMs };
        rateBuckets.set(key, b);
      }
      b.count += 1;
      return b.count <= maxCount;
    };
    ws.on("pong", () => {
      client.isAlive = true;
    });
    ws.on("error", (err) => {
      console.warn(`[ws] socket error (${client.id}):`, err?.message ?? err);
    });
    sendTo(ws, { type: "welcome", clientId });
    sendTo(ws, { type: "room:list", rooms: getRoomSummaries() });
    ws.on("message", (raw) => {
      client.isAlive = true;
      let msg;
      try {
        const parsed = JSON.parse(raw.toString());
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || typeof parsed.type !== "string") {
          return;
        }
        msg = parsed;
      } catch {
        console.warn("[ws] malformed JSON packet ignored");
        return;
      }
      try {
        if (msg.type === "ping") {
          if (!checkRate("ping", 10, 1e3)) return;
          sendTo(ws, { type: "pong", t: Number(msg.t) || Date.now() });
          return;
        }
        if (msg.type === "room:rejoin") {
          if (!checkRate("rejoin", 5, 5e3)) return;
          const code = sanitizeText(msg.code, 10).toUpperCase();
          const token = sanitizeSessionToken(msg.sessionToken);
          const pend = token ? pendingReconnects.get(token) : void 0;
          const room2 = pend && pend.roomCode === code ? rooms.get(code) : void 0;
          if (!pend || !room2 || !room2.players.has(pend.playerId) || clients.has(pend.playerId)) {
            sendTo(ws, { type: "room:error", message: "Reconnect session expired. Please rejoin the room." });
            return;
          }
          clearTimeout(pend.timer);
          pendingReconnects.delete(token);
          clients.delete(client.id);
          client.id = pend.playerId;
          clientId = pend.playerId;
          client.roomCode = code;
          client.sessionToken = token;
          clients.set(client.id, client);
          const restored = room2.players.get(pend.playerId);
          restored.lastShotAt = 0;
          restored.lastMoveAt = Date.now();
          restored.connected = true;
          sendTo(ws, { type: "room:joined", room: serializeRoom(room2), youId: client.id });
          broadcastRoom(room2, { type: "room:state", room: serializeRoom(room2) });
          console.warn(`[MP] client ${client.id} rejoined room ${code}`);
          return;
        }
        if (msg.type === "room:list") {
          if (!checkRate("list", 10, 1e3)) return;
          sendTo(ws, { type: "room:list", rooms: getRoomSummaries() });
          return;
        }
        if (msg.type === "room:create") {
          if (!checkRate("create", 3, 3e4)) {
            sendTo(ws, { type: "room:error", message: "Creating rooms too quickly. Please wait a moment." });
            return;
          }
          if (rooms.size >= MAX_ROOMS) {
            sendTo(ws, { type: "room:error", message: "Server room capacity reached. Try again later." });
            return;
          }
          removeClientFromRoom(client, true);
          const reqToken = sanitizeSessionToken(msg.sessionToken);
          client.sessionToken = reqToken && !isTokenInUse(reqToken, client.id) ? reqToken : makeId("st_");
          const rawSettings = msg.settings && typeof msg.settings === "object" ? msg.settings : {};
          const code = makeRoomCode();
          const format = normalizeFormat(rawSettings.format, rawSettings.mode);
          const mode = modeFromFormat(format);
          const defaultMax = format === "duo" || format === "coop" ? 4 : 8;
          const initialMap = normalizeMapId(rawSettings.mapId);
          const settings = {
            mode,
            format,
            mapId: initialMap,
            maxPlayers: Math.max(2, Math.min(12, Number(rawSettings.maxPlayers) || defaultMax)),
            botCount: Math.max(0, Math.min(6, Number(rawSettings.botCount) || 0)),
            friendlyFire: Boolean(rawSettings.friendlyFire),
            isPrivate: Boolean(rawSettings.isPrivate),
            roundTimeSec: Math.max(60, Math.min(600, Number(rawSettings.roundTimeSec) || 180)),
            lowGravity: Boolean(rawSettings.lowGravity),
            headshotOnly: Boolean(rawSettings.headshotOnly)
          };
          const safeName = sanitizeText(msg.playerName, 18, "Soldier");
          const safeRoomName = sanitizeText(msg.roomName, 28, `${safeName}'s Room`);
          const safeWeapon = isSelectableWeapon(msg.weaponId) ? msg.weaponId : "m4a1";
          const safeSkin = Number.isFinite(Number(msg.skinVariant)) ? Math.max(0, Math.min(20, Math.floor(Number(msg.skinVariant)))) : 0;
          const room2 = {
            code,
            matchId: makeId("m_"),
            name: safeRoomName,
            hostId: clientId,
            status: "lobby",
            countdownSec: 0,
            roundTimeLeft: settings.roundTimeSec,
            roundNumber: 0,
            settings,
            players: /* @__PURE__ */ new Map(),
            alphaScore: 0,
            bravoScore: 0,
            scoreLimit: mode === "hardpoint" ? 100 : 15,
            overdriveActive: false,
            overdriveTriggered: false,
            voteCandidates: pickVoteCandidates(initialMap),
            mapVotes: /* @__PURE__ */ new Map([[clientId, initialMap]]),
            loadouts: /* @__PURE__ */ new Map([
              [
                clientId,
                {
                  primaryGun: safeWeapon,
                  secondaryGun: "pistol",
                  grenadeCount: 2,
                  ready: false
                }
              ]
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
            roundEndAt: 0
          };
          const player2 = makeEmptyPlayer(
            clientId,
            safeName,
            false,
            isTeamMode(mode) || mode === "coop" ? "alpha" : "none",
            safeWeapon,
            safeSkin,
            true
          );
          player2.avatarUrl = sanitizeAvatarUrl(msg.avatarUrl);
          room2.players.set(clientId, player2);
          syncBotsInRoom(room2);
          rooms.set(code, room2);
          client.roomCode = code;
          sendTo(ws, { type: "room:joined", room: serializeRoom(room2), youId: clientId });
          return;
        }
        if (msg.type === "room:join") {
          if (!checkRate("join", 10, 1e4)) return;
          const code = sanitizeText(msg.code, 10).toUpperCase();
          const room2 = rooms.get(code);
          if (!room2) {
            sendTo(ws, { type: "room:error", message: `Room "${code}" not found.` });
            return;
          }
          const humans = Array.from(room2.players.values()).filter((p) => !p.isBot);
          if (humans.length >= room2.settings.maxPlayers) {
            sendTo(ws, { type: "room:error", message: "Room is full." });
            return;
          }
          removeClientFromRoom(client, true);
          const reqToken = sanitizeSessionToken(msg.sessionToken);
          client.sessionToken = reqToken && !isTokenInUse(reqToken, client.id) ? reqToken : makeId("st_");
          const safeName = sanitizeText(msg.playerName, 18, "Soldier");
          const isInProgress = room2.status === "playing" || room2.status === "countdown";
          const safeWeapon = isSelectableWeapon(msg.weaponId) ? msg.weaponId : "m4a1";
          const safeSkin = Number.isFinite(Number(msg.skinVariant)) ? Math.max(0, Math.min(20, Math.floor(Number(msg.skinVariant)))) : 1;
          const player2 = makeEmptyPlayer(
            clientId,
            safeName,
            false,
            assignTeamForPlayer(room2),
            safeWeapon,
            safeSkin,
            !isInProgress
          );
          player2.avatarUrl = sanitizeAvatarUrl(msg.avatarUrl);
          room2.players.set(clientId, player2);
          room2.loadouts.set(clientId, {
            primaryGun: safeWeapon,
            secondaryGun: "pistol",
            grenadeCount: 2,
            ready: false
          });
          if ((isTeamMode(room2.settings.mode) || room2.settings.mode === "coop") && room2.status === "lobby") {
            autoBalanceTeams(room2);
          }
          client.roomCode = code;
          sendTo(ws, { type: "room:joined", room: serializeRoom(room2), youId: clientId });
          broadcastRoom(room2, { type: "room:state", room: serializeRoom(room2) });
          return;
        }
        if (msg.type === "room:leave") {
          removeClientFromRoom(client, true);
          sendTo(ws, { type: "room:list", rooms: getRoomSummaries() });
          return;
        }
        const room = client.roomCode ? rooms.get(client.roomCode) : void 0;
        if (!room) return;
        const player = room.players.get(clientId);
        if (!player) return;
        if (msg.type === "room:vote_map") {
          if (room.status !== "lobby") return;
          const mapId = normalizeMapId(msg.mapId);
          if (!room.voteCandidates.includes(mapId)) return;
          room.mapVotes.set(clientId, mapId);
          room.settings.mapId = resolveVotedMap(room);
          broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
          return;
        }
        if (msg.type === "room:reroll_votes") {
          if (room.hostId !== clientId || room.status !== "lobby") return;
          room.voteCandidates = pickVoteCandidates();
          room.mapVotes.clear();
          room.settings.mapId = room.voteCandidates[0];
          broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
          return;
        }
        if (msg.type === "room:update_settings") {
          if (room.hostId !== clientId || room.status !== "lobby") return;
          if (!msg.settings || typeof msg.settings !== "object" || Array.isArray(msg.settings)) return;
          const incoming = msg.settings;
          const nextFormat = incoming.format ? normalizeFormat(incoming.format) : incoming.mode ? normalizeFormat(void 0, incoming.mode) : room.settings.format;
          const nextMode = modeFromFormat(nextFormat);
          const nextMap = incoming.mapId ? normalizeMapId(incoming.mapId) : room.settings.mapId;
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
            headshotOnly: Boolean(incoming.headshotOnly ?? room.settings.headshotOnly)
          };
          if (incoming.mapId && !room.voteCandidates.includes(nextMap)) {
            room.voteCandidates[0] = nextMap;
          }
          syncBotsInRoom(room);
          autoBalanceTeams(room);
          broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
          return;
        }
        if (msg.type === "room:set_team") {
          if (!isTeamMode(room.settings.mode) || room.status !== "lobby") return;
          if (msg.team === "alpha" || msg.team === "bravo") {
            player.team = msg.team;
            broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
          }
          return;
        }
        if (msg.type === "room:set_weapon") {
          if (room.status === "lobby" && isSelectableWeapon(msg.weaponId)) {
            player.weaponId = msg.weaponId;
            player.ammoInMag = WEAPONS[msg.weaponId].magSize;
            const cur = room.loadouts.get(clientId) ?? {
              primaryGun: msg.weaponId,
              secondaryGun: "pistol",
              grenadeCount: 2,
              ready: false
            };
            cur.primaryGun = msg.weaponId;
            room.loadouts.set(clientId, cur);
            broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
          }
          return;
        }
        if (msg.type === "room:set_loadout") {
          if (room.status !== "lobby") return;
          const cur = room.loadouts.get(clientId) ?? {
            primaryGun: player.weaponId,
            secondaryGun: player.secondaryGun ?? "pistol",
            grenadeCount: 2,
            ready: false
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
          if (typeof msg.ready === "boolean") {
            cur.ready = msg.ready;
          }
          room.loadouts.set(clientId, cur);
          broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
          return;
        }
        if (msg.type === "room:set_profile") {
          if (typeof msg.playerName === "string") {
            player.name = sanitizeText(msg.playerName, 18, player.name);
          }
          if (msg.avatarUrl === null) {
            player.avatarUrl = void 0;
          } else if (typeof msg.avatarUrl === "string") {
            player.avatarUrl = sanitizeAvatarUrl(msg.avatarUrl);
          }
          broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
          return;
        }
        if (msg.type === "room:start") {
          if (room.hostId !== clientId || room.status !== "lobby") return;
          if (room.settings.mode !== "coop" && room.players.size < 2) {
            sendTo(ws, {
              type: "room:error",
              message: "Need at least 2 players (invite friends or add Practice Bots) to start."
            });
            return;
          }
          startRound(room);
          return;
        }
        if (msg.type === "room:rematch") {
          if (room.hostId !== clientId || room.status !== "round_end") return;
          if (room.settings.mode !== "coop" && room.players.size < 2) {
            sendTo(ws, {
              type: "room:error",
              message: "Need at least 2 players (invite friends or add Practice Bots) to start."
            });
            return;
          }
          startRound(room);
          return;
        }
        if (msg.type === "player:state") {
          if (!checkRate("state", 45, 1e3)) return;
          if (typeof msg.matchId === "string" && msg.matchId !== room.matchId) return;
          if (typeof msg.roundId === "number" && msg.roundId !== room.roundNumber) return;
          if (!player.alive && !player.downed) return;
          if (room.status === "playing" || room.status === "countdown") {
            if (room.status === "playing") {
              const mapData = generateVoxelMap(room.settings.mapId);
              const maxH = Math.max(12, mapData.sizeY - 3);
              const bound = mapData.arenaHalf;
              const now = Date.now();
              const dtSec = Math.max(0.05, Math.min(1, (now - (player.lastMoveAt || now)) / 1e3));
              player.lastMoveAt = now;
              let nextX = Number.isFinite(msg.x) ? Math.max(-bound, Math.min(bound, Number(msg.x))) : player.x;
              let nextY = Number.isFinite(msg.y) ? Math.max(0, Math.min(maxH, Number(msg.y))) : player.y;
              let nextZ = Number.isFinite(msg.z) ? Math.max(-bound, Math.min(bound, Number(msg.z))) : player.z;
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
            if (isSelectableWeapon(msg.weaponId) && player.weaponId !== "plasma") {
              player.weaponId = msg.weaponId;
            }
          }
          return;
        }
        if (msg.type === "player:shoot") {
          if (!checkRate("shoot", 25, 1e3)) return;
          processShot(room, player, msg.origin, msg.directions, player.weaponId, msg.roundId, msg.matchId);
          return;
        }
        if (msg.type === "player:throw_grenade") {
          if (!checkRate("grenade", 4, 2e3)) return;
          if (room.status !== "playing" || !player.alive || player.downed) return;
          if (typeof msg.matchId === "string" && msg.matchId !== room.matchId) return;
          if (typeof msg.roundId === "number" && msg.roundId !== room.roundNumber) return;
          const now = Date.now();
          if (player.lastGrenadeAt && now - player.lastGrenadeAt < 800) return;
          if ((player.grenades ?? 0) <= 0) return;
          if (!msg.origin || !msg.velocity) return;
          if (!Number.isFinite(msg.velocity.x) || !Number.isFinite(msg.velocity.y) || !Number.isFinite(msg.velocity.z)) {
            return;
          }
          player.lastGrenadeAt = now;
          player.grenades = Math.max(0, (player.grenades ?? 1) - 1);
          const eyeH = player.crouching ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT;
          const speed = Math.hypot(msg.velocity.x, msg.velocity.y, msg.velocity.z) || 1;
          const maxSpd = 22;
          const scale = speed > maxSpd ? maxSpd / speed : 1;
          room.grenades.push({
            id: makeId("grd_"),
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
            fuseRemainingMs: 2e3
          });
          broadcastRoom(room, { type: "room:state", room: serializeRoom(room) });
          return;
        }
        if (msg.type === "chat:send") {
          if (!checkRate("chat", 3, 5e3)) return;
          const text = sanitizeText(msg.text, 140);
          if (!text) return;
          broadcastRoom(room, {
            type: "chat:message",
            id: makeId("msg_"),
            sender: player.name,
            team: player.team,
            text,
            timestamp: Date.now()
          });
        }
      } catch (err) {
        console.warn("[ws] message handler error:", err?.message ?? err);
      }
    });
    ws.on("close", () => {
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
    const { createServer: createViteServer } = await import("vite");
    const enableHmr = process.env.ENABLE_HMR === "true";
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: enableHmr ? { server, path: "/__vite_hmr" } : false,
        ws: { server, path: "/__vite_hmr" }
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const projectRoot = fs.existsSync(path.resolve(__dirname, "dist")) ? __dirname : path.resolve(__dirname, "..");
    const distDir = path.resolve(projectRoot, "dist");
    const hasDist = fs.existsSync(path.join(distDir, "index.html"));
    if (hasDist) {
      app.use(
        express.static(distDir, {
          index: false,
          etag: true,
          lastModified: true,
          setHeaders: (res, filePath) => {
            const normalized = filePath.replace(/\\/g, "/");
            const base = path.basename(normalized);
            if (base === "index.html" || base === "sw.js" || base === "registerSW.js" || base === "manifest.webmanifest" || /^workbox-.*\.js$/.test(base)) {
              res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
            } else if (normalized.includes("/assets/")) {
              res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
            } else {
              res.setHeader("Cache-Control", "public, max-age=86400");
            }
          }
        })
      );
      app.get("/api/*", (_req, res) => {
        res.status(404).json({ ok: false, error: "API endpoint not found" });
      });
      app.get("*", (_req, res) => {
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        res.sendFile(path.join(distDir, "index.html"));
      });
    } else {
      app.get("/api/*", (_req, res) => {
        res.status(404).json({ ok: false, error: "API endpoint not found" });
      });
      app.get("/", (_req, res) => {
        res.json({ ok: true, rooms: rooms.size, mode: "blockops-host" });
      });
    }
  }
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`BlockOps multiplayer server listening on http://0.0.0.0:${PORT}`);
  });
  let shuttingDown = false;
  const shutdown = (signal) => {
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
        client.ws.close(1001, "Server shutting down");
      } catch {
      }
    }
    wss.close(() => {
      server.close(() => {
        console.log("[server] HTTP and WebSocket servers closed.");
        process.exit(0);
      });
    });
    setTimeout(() => {
      console.warn("[server] Forced shutdown after timeout.");
      process.exit(0);
    }, 5e3).unref();
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}
bootstrap().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
