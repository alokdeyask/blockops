import * as THREE from 'three';
import { BossWeaponId, TeamId, WeaponId } from '../shared/types';

export interface VoxelCharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  nameSprite: THREE.Sprite;
  updateAnimation: (
    dt: number,
    speed: number,
    crouching: boolean,
    pitch: number,
    isHitFlash: boolean,
    telegraphColorHex?: number
  ) => void;
  updateNametag: (name: string, hp: number, maxHp: number, team: TeamId, showHp: boolean) => void;
  setWeaponVisual: (weaponId: WeaponId) => void;
  setAvatarFace: (avatarUrl?: string) => void;
  dispose: () => void;
}

const SKIN_PALETTES = [
  { shirt: '#2b4c7e', pants: '#2c3540', skin: '#d9a477', helmet: '#334155' },
  { shirt: '#3f6212', pants: '#292524', skin: '#c68b59', helmet: '#365314' },
  { shirt: '#7c2d12', pants: '#1e293b', skin: '#e6b89c', helmet: '#451a03' },
  { shirt: '#475569', pants: '#0f172a', skin: '#8d5524', helmet: '#1e293b' },
];

const faceTextureCache = new Map<string, THREE.CanvasTexture>();
const avatarTextureCache = new Map<string, THREE.Texture>();

const SHARED_CHAR_GEOS = {
  leg: new THREE.BoxGeometry(0.22, 0.56, 0.24),
  boot: new THREE.BoxGeometry(0.23, 0.16, 0.27),
  torso: new THREE.BoxGeometry(0.5, 0.66, 0.28),
  vest: new THREE.BoxGeometry(0.56, 0.48, 0.34),
  pack: new THREE.BoxGeometry(0.36, 0.38, 0.14),
  pauldron: new THREE.BoxGeometry(0.28, 0.22, 0.34),
  head: new THREE.BoxGeometry(0.44, 0.44, 0.44),
  helmet: new THREE.BoxGeometry(0.48, 0.16, 0.48),
  arm: new THREE.BoxGeometry(0.2, 0.58, 0.2),
  glove: new THREE.BoxGeometry(0.21, 0.14, 0.21),
};

function getPixelFaceTexture(skinHex: string, visorHex: string, isBoss = false): THREE.CanvasTexture {
  const key = `${skinHex}|${visorHex}|${isBoss ? 1 : 0}`;
  const cached = faceTextureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = isBoss ? '#27272a' : skinHex;
  ctx.fillRect(0, 0, 16, 16);

  ctx.fillStyle = isBoss ? '#991b1b' : '#1f2937';
  ctx.fillRect(0, 0, 16, 4);

  // Tactical goggles / glowing boss eyes
  ctx.fillStyle = '#090d16';
  ctx.fillRect(2, 5, 12, 4);
  ctx.fillStyle = visorHex;
  ctx.fillRect(3, 6, 4, 2);
  ctx.fillRect(9, 6, 4, 2);

  // Tactical mask
  ctx.fillStyle = isBoss ? '#450a0a' : '#334155';
  ctx.fillRect(3, 11, 10, 5);
  ctx.fillStyle = isBoss ? '#f59e0b' : '#475569';
  ctx.fillRect(5, 12, 6, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  faceTextureCache.set(key, tex);
  return tex;
}

function createHeldBossGunMesh(bossWeapon: BossWeaponId): THREE.Group {
  const g = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({
    color: '#18181b',
    roughness: 0.3,
    metalness: 0.85,
  });

  if (bossWeapon === 'minigun') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      roughness: 0.32,
      metalness: 0.82,
    });
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.45), darkMetal);
    housing.position.set(0, 0, -0.18);
    g.add(housing);

    // 4-barrel gatling cluster
    const offsets = [
      [-0.06, 0.06],
      [0.06, 0.06],
      [-0.06, -0.06],
      [0.06, -0.06],
    ];
    for (const [ox, oy] of offsets) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.65), goldMat);
      b.position.set(ox, oy, -0.68);
      g.add(b);
    }
    const drum = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.22), goldMat);
    drum.position.set(0, -0.18, -0.2);
    g.add(drum);
  } else if (bossWeapon === 'rocket') {
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      roughness: 0.42,
      metalness: 0.55,
    });
    const tube = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.95), crimsonMat);
    tube.position.set(0, 0.06, -0.35);
    g.add(tube);
    const muzzleRing = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.27, 0.14), darkMetal);
    muzzleRing.position.set(0, 0.06, -0.85);
    g.add(muzzleRing);
    const warhead = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.16),
      new THREE.MeshBasicMaterial({ color: '#fbbf24' })
    );
    warhead.position.set(0, 0.06, -0.92);
    g.add(warhead);
  } else {
    // Plasma Railgun
    const plasmaMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    const railBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.62), darkMetal);
    railBody.position.set(0, 0, -0.25);
    g.add(railBody);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.68), darkMetal);
    topRail.position.set(0, 0.11, -0.62);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.68), darkMetal);
    botRail.position.set(0, -0.05, -0.62);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.64), plasmaMat);
    core.position.set(0, 0.03, -0.6);
    g.add(topRail, botRail, core);
  }
  return g;
}

function createHeldGunMesh(weaponId: WeaponId): THREE.Group {
  const g = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.35,
    metalness: 0.75,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: weaponId === 'ak47' ? '#78350f' : weaponId === 'awp' ? '#166534' : '#475569',
    roughness: 0.65,
    metalness: 0.2,
  });

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.44), darkMetal);
  receiver.position.set(0, 0, -0.2);
  g.add(receiver);

  const barrelLen = weaponId === 'awp' ? 0.55 : weaponId === 'pistol' ? 0.16 : 0.32;
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, barrelLen), darkMetal);
  barrel.position.set(0, 0.03, -0.42 - barrelLen * 0.5);
  g.add(barrel);

  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.22), accentMat);
  stock.position.set(0, -0.02, 0.08);
  g.add(stock);

  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.09), darkMetal);
  mag.position.set(0, -0.12, -0.22);
  mag.rotation.x = 0.2;
  g.add(mag);

  if (weaponId === 'awp') {
    const scope = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.24), darkMetal);
    scope.position.set(0, 0.11, -0.2);
    g.add(scope);
  }
  return g;
}

export function createVoxelCharacter(
  team: TeamId,
  skinVariant: number,
  weaponId: WeaponId,
  isSoftwareGl: boolean,
  options?: { isBoss?: boolean; bossWeapon?: BossWeaponId; avatarUrl?: string }
): VoxelCharacterRig {
  const isBoss = Boolean(options?.isBoss);
  const bossWeapon = options?.bossWeapon;

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  if (isBoss) {
    root.scale.set(1.45, 1.45, 1.45);
  }

  const pal = SKIN_PALETTES[Math.abs(skinVariant) % SKIN_PALETTES.length];
  const teamAccent = isBoss
    ? '#b91c1c'
    : team === 'alpha'
      ? '#2563eb'
      : team === 'bravo'
        ? '#dc2626'
        : pal.shirt;
  const visorColor = isBoss
    ? bossWeapon === 'railgun'
      ? '#38bdf8'
      : '#fbbf24'
    : team === 'alpha'
      ? '#38bdf8'
      : team === 'bravo'
        ? '#f87171'
        : '#f59e0b';

  const mats: THREE.Material[] = [];
  const regMat = <T extends THREE.Material>(m: T) => {
    mats.push(m);
    return m;
  };

  const skinMat = regMat(
    new THREE.MeshStandardMaterial({ color: isBoss ? '#27272a' : pal.skin, roughness: 0.85 })
  );
  const defaultFaceTex = getPixelFaceTexture(pal.skin, visorColor, isBoss);
  const faceMat = regMat(new THREE.MeshStandardMaterial({ map: defaultFaceTex, roughness: 0.78 }));

  let currentAvatarUrl: string | undefined;
  const setAvatarFace = (avatarUrl?: string) => {
    if (isBoss) return;
    if (avatarUrl === currentAvatarUrl) return;
    currentAvatarUrl = avatarUrl;
    if (!avatarUrl || !avatarUrl.startsWith('data:image/')) {
      faceMat.map = defaultFaceTex;
      faceMat.needsUpdate = true;
      return;
    }
    const cached = avatarTextureCache.get(avatarUrl);
    if (cached) {
      faceMat.map = cached;
      faceMat.needsUpdate = true;
      return;
    }
    const img = new Image();
    img.onload = () => {
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.needsUpdate = true;
      avatarTextureCache.set(avatarUrl, tex);
      if (currentAvatarUrl === avatarUrl) {
        faceMat.map = tex;
        faceMat.needsUpdate = true;
      }
    };
    img.src = avatarUrl;
  };
  if (options?.avatarUrl) {
    setAvatarFace(options.avatarUrl);
  }
  const shirtMat = regMat(new THREE.MeshStandardMaterial({ color: teamAccent, roughness: 0.7 }));
  const vestMat = regMat(
    new THREE.MeshStandardMaterial({
      color: isBoss ? '#f59e0b' : '#1e293b',
      roughness: isBoss ? 0.35 : 0.6,
      metalness: isBoss ? 0.75 : 0.22,
    })
  );
  const pantsMat = regMat(
    new THREE.MeshStandardMaterial({ color: isBoss ? '#18181b' : pal.pants, roughness: 0.88 })
  );
  const helmetMat = regMat(
    new THREE.MeshStandardMaterial({
      color: isBoss
        ? '#7f1d1d'
        : team === 'alpha'
          ? '#1d4ed8'
          : team === 'bravo'
            ? '#b91c1c'
            : pal.helmet,
      roughness: 0.42,
      metalness: 0.38,
    })
  );
  const bootMat = regMat(new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 }));

  const flashMatList: THREE.MeshStandardMaterial[] = [
    skinMat,
    faceMat,
    shirtMat,
    vestMat,
    pantsMat,
    helmetMat,
  ];

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, 0.72, 0);
  const lLegMesh = new THREE.Mesh(SHARED_CHAR_GEOS.leg, pantsMat);
  lLegMesh.position.y = -0.28;
  const lBootMesh = new THREE.Mesh(SHARED_CHAR_GEOS.boot, bootMat);
  lBootMesh.position.set(0, -0.64, -0.01);
  leftLeg.add(lLegMesh, lBootMesh);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, 0.72, 0);
  const rLegMesh = new THREE.Mesh(SHARED_CHAR_GEOS.leg, pantsMat);
  rLegMesh.position.y = -0.28;
  const rBootMesh = new THREE.Mesh(SHARED_CHAR_GEOS.boot, bootMat);
  rBootMesh.position.set(0, -0.64, -0.01);
  rightLeg.add(rLegMesh, rBootMesh);
  bodyGroup.add(rightLeg);

  // Torso + Armor Vest
  const torsoMesh = new THREE.Mesh(SHARED_CHAR_GEOS.torso, shirtMat);
  torsoMesh.position.set(0, 1.05, 0);
  const vestMesh = new THREE.Mesh(SHARED_CHAR_GEOS.vest, vestMat);
  vestMesh.position.set(0, 1.08, 0);
  const packMesh = new THREE.Mesh(SHARED_CHAR_GEOS.pack, vestMat);
  packMesh.position.set(0, 1.08, 0.21);
  bodyGroup.add(torsoMesh, vestMesh, packMesh);

  if (isBoss) {
    // Heavy shoulder pauldrons
    const pL = new THREE.Mesh(SHARED_CHAR_GEOS.pauldron, vestMat);
    pL.position.set(-0.38, 1.38, 0);
    const pR = new THREE.Mesh(SHARED_CHAR_GEOS.pauldron, vestMat);
    pR.position.set(0.38, 1.38, 0);
    bodyGroup.add(pL, pR);
  }

  // Head + Helmet
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.38, 0);
  const headMesh = new THREE.Mesh(SHARED_CHAR_GEOS.head, [
    skinMat,
    skinMat,
    helmetMat,
    skinMat,
    skinMat,
    faceMat,
  ]);
  headMesh.position.y = 0.22;
  const helmetCap = new THREE.Mesh(SHARED_CHAR_GEOS.helmet, helmetMat);
  helmetCap.position.y = 0.41;
  headGroup.add(headMesh, helmetCap);
  bodyGroup.add(headGroup);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.36, 1.32, 0);
  const lArmMesh = new THREE.Mesh(SHARED_CHAR_GEOS.arm, shirtMat);
  lArmMesh.position.set(0, -0.22, 0);
  const lGlove = new THREE.Mesh(SHARED_CHAR_GEOS.glove, vestMat);
  lGlove.position.set(0, -0.5, 0);
  leftArm.add(lArmMesh, lGlove);
  leftArm.rotation.x = Math.PI * 0.42;
  leftArm.rotation.z = -0.25;
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.36, 1.32, 0);
  const rArmMesh = new THREE.Mesh(SHARED_CHAR_GEOS.arm, shirtMat);
  rArmMesh.position.set(0, -0.22, 0);
  const rGlove = new THREE.Mesh(SHARED_CHAR_GEOS.glove, vestMat);
  rGlove.position.set(0, -0.5, 0);
  rightArm.add(rArmMesh, rGlove);
  rightArm.rotation.x = Math.PI * 0.46;

  let currentWeaponId = weaponId;
  let weaponGroup = bossWeapon ? createHeldBossGunMesh(bossWeapon) : createHeldGunMesh(weaponId);
  weaponGroup.position.set(-0.08, -0.52, -0.04);
  weaponGroup.rotation.x = -Math.PI * 0.46;
  rightArm.add(weaponGroup);
  bodyGroup.add(rightArm);

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = !isSoftwareGl;
      obj.receiveShadow = !isSoftwareGl;
    }
  });

  // Floating Nametag Sprite
  const tagCanvas = document.createElement('canvas');
  tagCanvas.width = 256;
  tagCanvas.height = 64;
  const tagCtx = tagCanvas.getContext('2d')!;
  const tagTex = new THREE.CanvasTexture(tagCanvas);
  tagTex.colorSpace = THREE.SRGBColorSpace;
  const spriteMat = new THREE.SpriteMaterial({
    map: tagTex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const nameSprite = new THREE.Sprite(spriteMat);
  nameSprite.position.set(0, 2.25, 0);
  nameSprite.scale.set(1.8, 0.45, 1);
  root.add(nameSprite);

  let walkPhase = 0;
  let lastTagKey = '';

  const updateNametag = (
    name: string,
    hp: number,
    maxHp: number,
    t: TeamId,
    showHp: boolean
  ) => {
    const key = `${name}|${Math.ceil(hp)}|${t}|${showHp}|${isBoss}`;
    if (key === lastTagKey) return;
    lastTagKey = key;

    tagCtx.clearRect(0, 0, 256, 64);
    tagCtx.fillStyle = isBoss ? 'rgba(69, 10, 10, 0.85)' : 'rgba(11, 15, 23, 0.72)';
    tagCtx.fillRect(12, 6, 232, showHp ? 46 : 32);

    tagCtx.font = '700 19px "Chakra Petch", sans-serif';
    tagCtx.textAlign = 'center';
    tagCtx.fillStyle = isBoss
      ? '#fbbf24'
      : t === 'alpha'
        ? '#60a5fa'
        : t === 'bravo'
          ? '#f87171'
          : '#f8fafc';
    tagCtx.fillText(name.slice(0, 18), 128, 28);

    if (showHp) {
      const pct = Math.max(0, Math.min(1, hp / maxHp));
      tagCtx.fillStyle = 'rgba(255,255,255,0.16)';
      tagCtx.fillRect(32, 38, 192, 7);
      tagCtx.fillStyle = isBoss ? '#ef4444' : pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#f59e0b' : '#ef4444';
      tagCtx.fillRect(32, 38, Math.round(192 * pct), 7);
    }
    tagTex.needsUpdate = true;
  };

  const setWeaponVisual = (nextWeapon: WeaponId) => {
    if (bossWeapon || nextWeapon === currentWeaponId) return;
    currentWeaponId = nextWeapon;
    rightArm.remove(weaponGroup);
    weaponGroup.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        (c as THREE.Mesh).geometry.dispose();
        ((c as THREE.Mesh).material as THREE.Material).dispose();
      }
    });
    weaponGroup = createHeldGunMesh(nextWeapon);
    weaponGroup.position.set(-0.08, -0.52, -0.04);
    weaponGroup.rotation.x = -Math.PI * 0.46;
    rightArm.add(weaponGroup);
  };

  const updateAnimation = (
    dt: number,
    speed: number,
    crouching: boolean,
    pitch: number,
    isHitFlash: boolean,
    telegraphColorHex = 0
  ) => {
    if (speed > 0.2) {
      walkPhase += dt * Math.min(14, 4 + speed * 1.6);
      const swing = Math.sin(walkPhase) * Math.min(0.65, speed * 0.11);
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
    } else {
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 12, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 12, dt);
    }

    const targetScaleY = crouching ? 0.72 : 1.0;
    bodyGroup.scale.y = THREE.MathUtils.damp(bodyGroup.scale.y, targetScaleY, 14, dt);
    nameSprite.position.y = crouching ? 1.75 : 2.25;

    headGroup.rotation.x = THREE.MathUtils.clamp(pitch, -1.2, 1.2);
    rightArm.rotation.x = Math.PI * 0.46 + THREE.MathUtils.clamp(pitch * 0.65, -0.8, 0.8);

    const flashColor = isHitFlash ? 0xef4444 : telegraphColorHex;
    const flashInt = isHitFlash ? 0.55 : telegraphColorHex ? 0.42 : 0;
    for (const m of flashMatList) {
      m.emissive.setHex(flashColor);
      m.emissiveIntensity = flashInt;
    }
  };

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    nameSprite,
    updateAnimation,
    updateNametag,
    setWeaponVisual,
    setAvatarFace,
    dispose: () => {
      mats.forEach((m) => m.dispose());
      tagTex.dispose();
      spriteMat.dispose();
      weaponGroup.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          (c as THREE.Mesh).geometry.dispose();
          ((c as THREE.Mesh).material as THREE.Material).dispose();
        }
      });
    },
  };
}
