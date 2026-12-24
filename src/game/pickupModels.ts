import * as THREE from 'three';
import { SupplyDropType, WeaponId, WEAPONS } from '../shared/types';

export interface BuiltPickupModel {
  group: THREE.Group;
  model: THREE.Group;
  ring: THREE.Mesh;
  beam: THREE.Mesh;
  badge: THREE.Sprite;
  dispose: () => void;
}

function makeMedCrossTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 64, 64);
  // subtle beveled border
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 60, 60);
  // bold crisp red medical cross
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(24, 12, 16, 40);
  ctx.fillRect(12, 24, 40, 16);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(26, 14, 12, 36);
  ctx.fillRect(14, 26, 36, 12);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  return t;
}

function makeArmorPlateTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f2942';
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 56, 56);
  // glowing chevron stripes
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(12, 14, 40, 6);
  ctx.fillRect(16, 28, 32, 6);
  ctx.fillRect(20, 42, 24, 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  return t;
}

function makeAmmoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#365314';
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = '#a3e635';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 58, 58);
  // three golden bullets
  ctx.fillStyle = '#facc15';
  for (const x of [16, 28, 40]) {
    ctx.fillRect(x, 22, 8, 28);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(x + 2, 14, 4, 8);
    ctx.fillStyle = '#facc15';
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  return t;
}

function makeFloatingBadge(text: string, borderHex: string, bgHex: string, textHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);

  const rx = 18;
  const ry = 10;
  const rw = 220;
  const rh = 44;
  const rad = 22;

  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, rad);
  ctx.fill();
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.font = '900 24px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textHex;
  ctx.fillText(text, 128, 33);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function buildGunSilhouette(weaponId: WeaponId | undefined, disposables: { geos: THREE.BufferGeometry[]; mats: THREE.Material[] }): THREE.Group {
  const g = new THREE.Group();
  const isSidearm = weaponId === 'deagle' || weaponId === 'pistol' || weaponId === 'glock18' || weaponId === 'magnum';
  const isSniper = weaponId === 'awp' || weaponId === 'kar98k' || weaponId === 'barrett' || weaponId === 'sks';
  const isLmg = weaponId === 'm249' || weaponId === 'pkm' || weaponId === 'rpd';
  const isSmg =
    weaponId === 'mp5' ||
    weaponId === 'vector' ||
    weaponId === 'p90' ||
    weaponId === 'mp7' ||
    weaponId === 'uzi' ||
    weaponId === 'bizon';
  const isShotgun =
    weaponId === 'shotgun' ||
    weaponId === 'spas12' ||
    weaponId === 'aa12' ||
    weaponId === 'doublebarrel';

  const bodyColor =
    weaponId === 'plasma'
      ? '#0ea5e9'
      : weaponId === 'awp' || weaponId === 'aug' || weaponId === 'rpg7'
        ? '#3f6212'
        : weaponId === 'scarh' || weaponId === 'vector' || weaponId === 'grau'
          ? '#c29b61'
          : weaponId === 'deagle' || weaponId === 'magnum'
            ? '#cbd5e1'
            : weaponId === 'm249' || weaponId === 'pkm'
              ? '#3f6212'
              : weaponId === 'ak47' || weaponId === 'kar98k' || weaponId === 'sks' || weaponId === 'rpd'
                ? '#4b5563'
                : isShotgun
                  ? '#374151'
                  : '#334155';
  const accentColor =
    weaponId === 'plasma'
      ? '#22d3ee'
      : weaponId === 'ak47' ||
          weaponId === 'shotgun' ||
          weaponId === 'kar98k' ||
          weaponId === 'sks' ||
          weaponId === 'doublebarrel' ||
          weaponId === 'rpd' ||
          weaponId === 'rpg7'
        ? '#92400e'
        : isSniper || weaponId === 'deagle' || weaponId === 'magnum'
          ? '#1e293b'
          : isLmg
            ? '#facc15'
            : weaponId === 'crossbow'
              ? '#22c55e'
              : '#f59e0b';

  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.62, metalness: 0.25 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.48, metalness: 0.35 });
  const glowMat = new THREE.MeshBasicMaterial({
    color: weaponId === 'plasma' ? '#67e8f9' : weaponId === 'crossbow' ? '#4ade80' : '#facc15',
  });
  disposables.mats.push(bodyMat, accentMat, glowMat);

  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    disposables.geos.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    g.add(mesh);
  };

  // Receiver
  const len =
    weaponId === 'rpg7'
      ? 0.72
      : isSniper
        ? 0.54
        : isLmg
          ? 0.52
          : isShotgun
            ? 0.44
            : isSidearm
              ? 0.28
              : isSmg
                ? 0.34
                : 0.44;
  addBox(isLmg ? 0.14 : 0.11, weaponId === 'vector' ? 0.17 : 0.14, len, 0, 0.04, 0, bodyMat);
  // Barrel / Warhead / Crossbow limbs
  if (weaponId === 'rpg7') {
    addBox(0.16, 0.16, 0.28, 0, 0.04, -(len * 0.5 + 0.14), glowMat);
  } else if (weaponId === 'crossbow') {
    addBox(0.68, 0.05, 0.08, 0, 0.06, -0.22, accentMat);
  } else {
    const bLen = isSniper ? 0.48 : isShotgun || isLmg ? 0.38 : isSidearm ? 0.14 : isSmg ? 0.18 : 0.28;
    addBox(0.055, 0.055, bLen, 0, 0.06, -(len * 0.5 + bLen * 0.45), isSidearm ? bodyMat : accentMat);
  }
  // Stock (skip on sidearms)
  if (!isSidearm && weaponId !== 'rpg7') {
    addBox(0.08, 0.12, 0.24, 0, 0.02, len * 0.5 + 0.11, accentMat);
  }
  // Grip
  addBox(0.06, 0.16, 0.08, 0, -0.09, isSidearm ? 0.06 : 0.09, isSidearm ? accentMat : bodyMat);
  // Magazine / Drum / Core
  if (weaponId === 'plasma') {
    addBox(0.13, 0.06, 0.22, 0, 0.06, -0.06, glowMat);
  } else if (isLmg || weaponId === 'aa12') {
    addBox(0.18, 0.17, 0.2, 0, -0.11, -0.06, bodyMat);
    addBox(0.07, 0.05, 0.09, 0.09, 0.05, -0.06, glowMat);
  } else if (!isShotgun && !isSidearm && weaponId !== 'rpg7' && weaponId !== 'crossbow') {
    addBox(0.055, 0.18, 0.075, 0, -0.1, weaponId === 'p90' ? 0.1 : -0.08, accentMat);
  }
  // Scope / Sight
  if (isSniper || weaponId === 'aug') {
    addBox(0.07, 0.07, 0.24, 0, 0.16, -0.02, accentMat);
    addBox(0.05, 0.05, 0.03, 0, 0.16, -0.14, glowMat);
  } else {
    addBox(0.06, 0.05, 0.09, 0, 0.13, 0.02, glowMat);
  }

  g.rotation.z = 0.22;
  g.rotation.x = -0.14;
  return g;
}

export function createPickupModel(type: SupplyDropType, weaponId?: WeaponId): BuiltPickupModel {
  const group = new THREE.Group();
  const model = new THREE.Group();
  model.position.y = 0.58;
  group.add(model);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const disposables = { geos, mats };

  let beamColor = '#22c55e';
  let ringColor = '#4ade80';
  let badgeText = '[+] MED';
  let badgeBorder = '#ef4444';
  let badgeBg = 'rgba(20, 12, 16, 0.88)';
  let badgeFg = '#fecaca';

  if (type === 'health') {
    beamColor = '#ef4444';
    ringColor = '#f87171';
    badgeText = '[+] MEDKIT';
    badgeBorder = '#f87171';
    badgeBg = 'rgba(28, 12, 14, 0.90)';
    badgeFg = '#fef2f2';

    const medTex = makeMedCrossTexture();
    texs.push(medTex);
    const caseGeo = new THREE.BoxGeometry(0.64, 0.44, 0.44);
    const handleGeo = new THREE.BoxGeometry(0.28, 0.09, 0.08);
    const trimGeo = new THREE.BoxGeometry(0.67, 0.06, 0.47);
    const caseMat = new THREE.MeshBasicMaterial({ map: medTex });
    const redMat = new THREE.MeshBasicMaterial({ color: '#dc2626' });
    geos.push(caseGeo, handleGeo, trimGeo);
    mats.push(caseMat, redMat);

    const box = new THREE.Mesh(caseGeo, caseMat);
    const handle = new THREE.Mesh(handleGeo, redMat);
    handle.position.y = 0.27;
    const trim = new THREE.Mesh(trimGeo, redMat);
    trim.position.y = -0.18;
    model.add(box, handle, trim);
  } else if (type === 'shield') {
    beamColor = '#06b6d4';
    ringColor = '#22d3ee';
    badgeText = 'ARMOR';
    badgeBorder = '#22d3ee';
    badgeBg = 'rgba(8, 28, 42, 0.90)';
    badgeFg = '#cffafe';

    const armorTex = makeArmorPlateTexture();
    texs.push(armorTex);
    const chestGeo = new THREE.BoxGeometry(0.56, 0.56, 0.24);
    const shoulderGeo = new THREE.BoxGeometry(0.18, 0.14, 0.28);
    const plateGeo = new THREE.OctahedronGeometry(0.16, 0);
    const vestMat = new THREE.MeshBasicMaterial({ map: armorTex });
    const cyanMat = new THREE.MeshBasicMaterial({ color: '#22d3ee' });
    const navyMat = new THREE.MeshLambertMaterial({ color: '#1e3a5f' });
    geos.push(chestGeo, shoulderGeo, plateGeo);
    mats.push(vestMat, cyanMat, navyMat);

    const chest = new THREE.Mesh(chestGeo, vestMat);
    const shL = new THREE.Mesh(shoulderGeo, navyMat);
    shL.position.set(-0.22, 0.31, 0);
    const shR = new THREE.Mesh(shoulderGeo, navyMat);
    shR.position.set(0.22, 0.31, 0);
    const crest = new THREE.Mesh(plateGeo, cyanMat);
    crest.position.set(0, 0.04, 0.16);
    model.add(chest, shL, shR, crest);
  } else if (type === 'ammo') {
    beamColor = '#84cc16';
    ringColor = '#a3e635';
    badgeText = 'AMMO';
    badgeBorder = '#a3e635';
    badgeBg = 'rgba(18, 30, 12, 0.90)';
    badgeFg = '#ecfccb';

    const ammoTex = makeAmmoTexture();
    texs.push(ammoTex);
    const boxGeo = new THREE.BoxGeometry(0.6, 0.4, 0.36);
    const lidGeo = new THREE.BoxGeometry(0.63, 0.07, 0.39);
    const boxMat = new THREE.MeshBasicMaterial({ map: ammoTex });
    const lidMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
    geos.push(boxGeo, lidGeo);
    mats.push(boxMat, lidMat);

    const box = new THREE.Mesh(boxGeo, boxMat);
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.position.y = 0.21;
    model.add(box, lid);
  } else {
    beamColor = '#f59e0b';
    ringColor = '#fbbf24';
    const wName = weaponId ? WEAPONS[weaponId].shortName : 'GUN';
    badgeText = `${wName}`;
    badgeBorder = '#fbbf24';
    badgeBg = 'rgba(34, 22, 8, 0.92)';
    badgeFg = '#fef3c7';

    const gunGroup = buildGunSilhouette(weaponId, disposables);
    gunGroup.scale.setScalar(1.18);
    model.add(gunGroup);

    // Subtle amber halo ring behind weapon
    const haloGeo = new THREE.TorusGeometry(0.46, 0.028, 6, 20);
    const haloMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.78,
    });
    geos.push(haloGeo);
    mats.push(haloMat);
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = -0.14;
    model.add(halo);
  }

  // Pulsing ground ring (crisp, non-obstructive)
  const ringGeo = new THREE.RingGeometry(0.46, 0.62, 24);
  const ringMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  geos.push(ringGeo);
  mats.push(ringMat);
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  // Thinner, softer vertical light beam so it never clutters the view
  const beamGeo = new THREE.CylinderGeometry(0.08, 0.22, 7.5, 10, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: beamColor,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  geos.push(beamGeo);
  mats.push(beamMat);
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.y = 3.8;
  group.add(beam);

  // Floating crisp label sprite above item
  const badgeTex = makeFloatingBadge(badgeText, badgeBorder, badgeBg, badgeFg);
  texs.push(badgeTex);
  const badgeMat = new THREE.SpriteMaterial({
    map: badgeTex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  mats.push(badgeMat);
  const badge = new THREE.Sprite(badgeMat);
  badge.position.y = 1.48;
  badge.scale.set(1.55, 0.39, 1);
  group.add(badge);

  return {
    group,
    model,
    ring,
    beam,
    badge,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}
