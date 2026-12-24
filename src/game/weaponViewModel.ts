import * as THREE from 'three';
import { CamoSpec } from '../shared/progression';
import { SNIPER_SCOPE_WEAPONS, SHOTGUN_WEAPONS, WeaponId } from '../shared/types';

export interface WeaponViewModel {
  root: THREE.Group;
  setWeapon: (weaponId: WeaponId) => void;
  applyCamo: (spec: CamoSpec) => void;
  triggerRecoil: () => void;
  getMuzzleWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  getEjectWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  update: (
    dt: number,
    adsAlpha: number,
    moveSpeed: number,
    sprinting: boolean,
    reloading: boolean,
    reloadProgress: number
  ) => void;
  dispose: () => void;
}

export function createWeaponViewModel(): WeaponViewModel {
  const root = new THREE.Group();
  const gunPivot = new THREE.Group();
  root.add(gunPivot);

  let currentWeapon: WeaponId = 'm4a1';
  let weaponMeshGroup: THREE.Group | null = null;
  let muzzleStarGroup: THREE.Group | null = null;
  let muzzleAnchor: THREE.Object3D | null = null;
  let ejectAnchor: THREE.Object3D | null = null;
  let magMesh: THREE.Object3D | null = null;
  let magRestY = -0.11;
  let boltMesh: THREE.Object3D | null = null;
  let boltRestZ = -0.14;
  let pumpMesh: THREE.Mesh | null = null;
  let pumpRestZ = -0.36;
  let rocketTipMesh: THREE.Object3D | null = null;
  let adsEyeY = -0.078;

  let recoilZ = 0;
  let recoilPitch = 0;
  let recoilRoll = 0;
  let muzzleTimer = 0;
  let pumpKick = 0;
  let boltKick = 0;
  let bobPhase = 0;

  // Brief dynamic muzzle flash point light (~38ms) lighting up barrel & nearby walls
  const muzzleLight = new THREE.PointLight('#ffbd55', 0, 7.5, 1.8);
  root.add(muzzleLight);

  const mats: THREE.Material[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const regMat = <T extends THREE.Material>(m: T) => {
    mats.push(m);
    return m;
  };
  const regGeo = <T extends THREE.BufferGeometry>(g: T) => {
    geos.push(g);
    return g;
  };

  // HD Tactical PBR Materials — matte polymer vs brushed steel/chrome glint under golden-hour sun
  const polymerMat = regMat(
    new THREE.MeshStandardMaterial({ color: '#1b2029', roughness: 0.78, metalness: 0.1 })
  );
  const gunSteel = regMat(
    new THREE.MeshStandardMaterial({ color: '#333d4b', roughness: 0.3, metalness: 0.82 })
  );
  const brushedSteel = regMat(
    new THREE.MeshStandardMaterial({ color: '#5c6675', roughness: 0.26, metalness: 0.86 })
  );
  const chromeMat = regMat(
    new THREE.MeshStandardMaterial({ color: '#d4dce6', roughness: 0.18, metalness: 0.92 })
  );
  const woodMat = regMat(
    new THREE.MeshStandardMaterial({ color: '#7a4419', roughness: 0.74, metalness: 0.04 })
  );
  const darkWoodMat = regMat(
    new THREE.MeshStandardMaterial({ color: '#522c12', roughness: 0.76, metalness: 0.04 })
  );
  const oliveMat = regMat(
    new THREE.MeshStandardMaterial({ color: '#2b4f2f', roughness: 0.68, metalness: 0.12 })
  );
  const tanMat = regMat(
    new THREE.MeshStandardMaterial({ color: '#b8945e', roughness: 0.66, metalness: 0.1 })
  );
  const boxMagMat = regMat(
    new THREE.MeshStandardMaterial({ color: '#3f5a20', roughness: 0.72, metalness: 0.14 })
  );
  const rpgGreenMat = regMat(
    new THREE.MeshStandardMaterial({ color: '#364d2b', roughness: 0.62, metalness: 0.28 })
  );
  const brassMat = regMat(
    new THREE.MeshStandardMaterial({ color: '#d4a63a', roughness: 0.28, metalness: 0.88 })
  );
  const opticGlassMat = regMat(
    new THREE.MeshStandardMaterial({
      color: '#67e8f9',
      roughness: 0.08,
      metalness: 0.9,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    })
  );
  const redDotMat = regMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ff3b30').multiplyScalar(2.4),
      toneMapped: false,
    })
  );
  const greenDotMat = regMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#22ff66').multiplyScalar(2.4),
      toneMapped: false,
    })
  );
  const plasmaGlowMat = regMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#38bdf8').multiplyScalar(2.6),
      toneMapped: false,
    })
  );
  const sleeveMat = regMat(
    new THREE.MeshStandardMaterial({ color: '#26436e', roughness: 0.86, metalness: 0.02 })
  );
  const skinMat = regMat(
    new THREE.MeshStandardMaterial({ color: '#d6a174', roughness: 0.88, metalness: 0.0 })
  );
  const muzzleMat = regMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffdf6b').multiplyScalar(3.0),
      transparent: true,
      opacity: 0.94,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const muzzleCoreMat = regMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffffff').multiplyScalar(3.2),
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const plasmaMuzzleMat = regMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#38bdf8').multiplyScalar(3.2),
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // Reusable box helper
  const box = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(regGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    return m;
  };

  // Multi-layered star/cross muzzle flash sprite group
  const buildMuzzleFlash = (isPlasma: boolean, scale = 1.0): THREE.Group => {
    const fg = new THREE.Group();
    const outerMat = isPlasma ? plasmaMuzzleMat : muzzleMat;
    const p1 = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(0.18 * scale, 0.055 * scale)), outerMat);
    const p2 = p1.clone();
    p2.rotation.z = Math.PI / 2;
    const p3 = p1.clone();
    p3.rotation.z = Math.PI / 4;
    p3.scale.set(0.75, 0.75, 1);
    const p4 = p1.clone();
    p4.rotation.z = -Math.PI / 4;
    p4.scale.set(0.75, 0.75, 1);
    const core = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.05 * scale, 0.05 * scale, 0.08 * scale)),
      isPlasma ? plasmaMuzzleMat : muzzleCoreMat
    );
    fg.add(p1, p2, p3, p4, core);
    fg.visible = false;
    return fg;
  };

  // Picatinny rail teeth along top of receiver
  const addPicatinnyRail = (g: THREE.Group, y: number, zStart: number, zEnd: number) => {
    const len = Math.abs(zEnd - zStart);
    const zMid = (zStart + zEnd) * 0.5;
    g.add(box(0.044, 0.011, len, polymerMat, 0, y, zMid));
    const steps = Math.max(3, Math.min(9, Math.floor(len / 0.036)));
    for (let i = 0; i < steps; i++) {
      const z = zStart - (len * (i + 0.5)) / steps;
      g.add(box(0.048, 0.008, 0.014, brushedSteel, 0, y + 0.006, z));
    }
  };

  // Reflective glass holographic/red-dot sight with glowing reticle dot
  const addHoloOptic = (g: THREE.Group, y: number, z: number, green = false) => {
    const h = 0.046;
    const w = 0.052;
    g.add(box(0.058, 0.014, 0.072, polymerMat, 0, y, z));
    g.add(box(0.008, h, 0.056, gunSteel, -w * 0.5, y + h * 0.5 + 0.005, z));
    g.add(box(0.008, h, 0.056, gunSteel, w * 0.5, y + h * 0.5 + 0.005, z));
    g.add(box(w + 0.008, 0.008, 0.056, gunSteel, 0, y + h + 0.006, z));
    g.add(box(w - 0.008, h - 0.008, 0.006, opticGlassMat, 0, y + h * 0.5 + 0.004, z));
    const dot = box(0.007, 0.007, 0.004, green ? greenDotMat : redDotMat, 0, y + h * 0.5 + 0.004, z);
    g.add(dot);
    return y + h * 0.5 + 0.004;
  };

  // Integrated sniper / AUG scope housing
  const addScope = (g: THREE.Group, y: number, z: number, len = 0.25, thick = 0.052) => {
    g.add(box(0.022, 0.026, 0.026, gunSteel, 0, y - 0.024, z + 0.05));
    g.add(box(0.022, 0.026, 0.026, gunSteel, 0, y - 0.024, z - 0.05));
    const tube = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(thick * 0.45, thick * 0.45, len, 10)),
      polymerMat
    );
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, y, z);
    g.add(tube);
    const bell = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(thick * 0.58, thick * 0.48, 0.06, 10)),
      gunSteel
    );
    bell.rotation.x = Math.PI / 2;
    bell.position.set(0, y, z - len * 0.5);
    g.add(bell);
    const lens = new THREE.Mesh(
      regGeo(new THREE.CircleGeometry(thick * 0.4, 10)),
      opticGlassMat
    );
    lens.position.set(0, y, z + len * 0.5 + 0.002);
    g.add(lens);
    g.add(box(0.008, 0.008, 0.004, greenDotMat, 0, y, z + len * 0.49));
    return y;
  };

  const buildWeapon = (weaponId: WeaponId) => {
    if (weaponMeshGroup) gunPivot.remove(weaponMeshGroup);
    pumpMesh = null;
    magMesh = null;
    boltMesh = null;
    rocketTipMesh = null;
    muzzleStarGroup = null;

    const g = new THREE.Group();
    const isSidearm = weaponId === 'pistol' || weaponId === 'deagle' || weaponId === 'glock18' || weaponId === 'magnum';
    const isSniper = SNIPER_SCOPE_WEAPONS.has(weaponId);

    // Choose authentic silhouette colors per weapon
    const bodyMat =
      weaponId === 'ak47' || weaponId === 'kar98k' || weaponId === 'sks' || weaponId === 'doublebarrel' || weaponId === 'rpd'
        ? woodMat
        : weaponId === 'scarh' || weaponId === 'vector' || weaponId === 'grau'
          ? tanMat
          : weaponId === 'awp' || weaponId === 'aug'
            ? oliveMat
            : weaponId === 'deagle' || weaponId === 'magnum'
              ? chromeMat
              : weaponId === 'm249' || weaponId === 'pkm'
                ? boxMagMat
                : weaponId === 'rpg7'
                  ? rpgGreenMat
                  : polymerMat;

    const metalMat =
      weaponId === 'deagle' || weaponId === 'magnum' || weaponId === 'barrett'
        ? chromeMat
        : weaponId === 'hk416' || weaponId === 'mp7' || weaponId === 'p90'
          ? brushedSteel
          : gunSteel;

    let muzzleZ = -0.68;
    let muzzleY = 0.028;
    let ejectX = 0.055;
    let ejectY = 0.02;
    let ejectZ = -0.1;
    let sightCenterY = 0.078;

    if (weaponId === 'rpg7') {
      // Iconic RPG-7 rocket launcher tube, wood heat shield, warhead & iron sight!
      const tube = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.86, 10)),
        rpgGreenMat
      );
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, 0.02, -0.16);
      const wrap = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 10)),
        woodMat
      );
      wrap.rotation.x = Math.PI / 2;
      wrap.position.set(0, 0.02, -0.04);
      const exhaust = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.055, 0.088, 0.16, 10)),
        gunSteel
      );
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(0, 0.02, 0.34);
      // Exposed explosive PG-7V warhead sticking out the front (hides during reload!)
      const warhead = new THREE.Group();
      const shaft = box(0.048, 0.048, 0.16, brushedSteel, 0, 0.02, -0.66);
      const cone = new THREE.Mesh(
        regGeo(new THREE.ConeGeometry(0.078, 0.24, 8)),
        boxMagMat
      );
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(0, 0.02, -0.82);
      const tip = box(0.024, 0.024, 0.05, brassMat, 0, 0.02, -0.95);
      warhead.add(shaft, cone, tip);
      rocketTipMesh = warhead;
      magMesh = warhead;
      magRestY = 0;

      // Vertical grips & side iron sight leaf
      g.add(tube, wrap, exhaust, warhead);
      g.add(box(0.048, 0.14, 0.068, woodMat, 0, -0.09, -0.08));
      g.add(box(0.042, 0.13, 0.056, woodMat, 0, -0.08, -0.28));
      g.add(box(0.012, 0.08, 0.018, gunSteel, 0, 0.1, -0.44));
      g.add(box(0.012, 0.06, 0.018, redDotMat, 0, 0.1, -0.2));
      sightCenterY = 0.1;
      muzzleZ = -0.96;
      muzzleY = 0.02;
    } else if (weaponId === 'crossbow') {
      // Carbon tactical crossbow with limbs, string, rail & glowing reflex sight
      g.add(box(0.062, 0.072, 0.56, polymerMat, 0, 0, -0.18));
      g.add(box(0.054, 0.018, 0.34, brushedSteel, 0, 0.038, -0.32));
      // Twin swept carbon limbs
      const lLimb = box(0.28, 0.028, 0.046, polymerMat, -0.15, 0.02, -0.44);
      lLimb.rotation.y = 0.28;
      const rLimb = box(0.28, 0.028, 0.046, polymerMat, 0.15, 0.02, -0.44);
      rLimb.rotation.y = -0.28;
      const str = box(0.5, 0.006, 0.006, chromeMat, 0, 0.042, -0.35);
      // Loaded carbon bolt
      const bolt = new THREE.Group();
      bolt.add(box(0.014, 0.014, 0.4, brushedSteel, 0, 0.048, -0.38));
      bolt.add(box(0.024, 0.024, 0.048, greenDotMat, 0, 0.048, -0.58));
      rocketTipMesh = bolt;
      magMesh = bolt;
      magRestY = 0;

      g.add(lLimb, rLimb, str, bolt);
      g.add(box(0.056, 0.088, 0.16, polymerMat, 0, -0.01, 0.16));
      sightCenterY = addHoloOptic(g, 0.048, -0.08, true);
      muzzleZ = -0.62;
      muzzleY = 0.04;
    } else if (weaponId === 'doublebarrel') {
      // Classic 725 side-by-side double barrel shotgun with walnut stock
      g.add(box(0.105, 0.08, 0.28, brushedSteel, 0, 0.01, -0.08));
      const bL = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.52, 8)),
        gunSteel
      );
      bL.rotation.x = Math.PI / 2;
      bL.position.set(-0.024, 0.026, -0.42);
      const bR = bL.clone();
      bR.position.x = 0.024;
      const stock = box(0.072, 0.095, 0.26, woodMat, 0, -0.035, 0.16);
      stock.rotation.x = 0.14;
      const forend = box(0.094, 0.052, 0.24, darkWoodMat, 0, -0.016, -0.34);
      g.add(bL, bR, stock, forend);
      g.add(box(0.012, 0.016, 0.016, brassMat, 0, 0.056, -0.66));
      sightCenterY = 0.056;
      muzzleZ = -0.7;
      muzzleY = 0.026;
      ejectX = 0.04;
    } else if (weaponId === 'magnum') {
      // Chrome .357 Magnum revolver with rotating cylinder & vented barrel rib
      g.add(box(0.056, 0.085, 0.18, chromeMat, 0, 0.01, -0.04));
      const cyl = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.078, 8)),
        brushedSteel
      );
      cyl.rotation.x = Math.PI / 2;
      cyl.position.set(0, 0.016, -0.08);
      g.add(cyl);
      g.add(box(0.042, 0.052, 0.24, chromeMat, 0, 0.032, -0.24));
      g.add(box(0.024, 0.018, 0.22, gunSteel, 0, 0.058, -0.24));
      const grip = box(0.052, 0.15, 0.076, darkWoodMat, 0, -0.088, 0.04);
      grip.rotation.x = 0.28;
      g.add(grip);
      g.add(box(0.012, 0.018, 0.016, redDotMat, 0, 0.072, -0.34));
      sightCenterY = 0.072;
      muzzleZ = -0.38;
      muzzleY = 0.032;
    } else {
      // Modular HD Tactical Receiver + Handguard + Barrel + Mag + Bolt + Optic
      const recLen =
        weaponId === 'pistol' || weaponId === 'glock18'
          ? 0.24
          : weaponId === 'deagle'
            ? 0.29
            : weaponId === 'uzi'
              ? 0.28
              : weaponId === 'vector' || weaponId === 'mp7'
                ? 0.34
                : weaponId === 'mp5' || weaponId === 'bizon'
                  ? 0.37
                  : weaponId === 'p90'
                    ? 0.42
                    : weaponId === 'm249' || weaponId === 'pkm' || weaponId === 'rpd'
                      ? 0.56
                      : weaponId === 'barrett'
                        ? 0.58
                        : 0.48;

      const recW =
        weaponId === 'm249' || weaponId === 'pkm' || weaponId === 'aa12'
          ? 0.112
          : weaponId === 'barrett' || weaponId === 'deagle'
            ? 0.098
            : weaponId === 'vector' || weaponId === 'p90'
              ? 0.092
              : 0.084;

      const recH =
        weaponId === 'm249' || weaponId === 'pkm' || weaponId === 'aa12'
          ? 0.128
          : weaponId === 'vector'
            ? 0.145
            : weaponId === 'deagle'
              ? 0.112
              : 0.105;

      const receiver = box(recW, recH, recLen, weaponId === 'deagle' ? chromeMat : bodyMat, 0, 0, -0.1);
      g.add(receiver);

      // Upper metallic slide/receiver bevel for crisp specular glint under HD sun
      const upper = box(recW * 0.9, recH * 0.36, recLen * 0.96, metalMat, 0, recH * 0.38, -0.1);
      g.add(upper);

      // Trigger guard
      g.add(box(0.022, 0.036, 0.085, polymerMat, 0, -recH * 0.5 - 0.015, -0.02));

      // Moving charging handle / bolt
      const bolt = box(0.026, 0.022, 0.055, brushedSteel, 0.044, recH * 0.25, -0.14);
      boltRestZ = -0.14;
      boltMesh = bolt;
      g.add(bolt);

      // Stock
      if (!isSidearm) {
        const stockMat =
          weaponId === 'ak47' || weaponId === 'kar98k' || weaponId === 'sks' || weaponId === 'pkm' || weaponId === 'rpd'
            ? woodMat
            : weaponId === 'scarh' || weaponId === 'grau'
              ? tanMat
              : weaponId === 'awp' || weaponId === 'aug'
                ? oliveMat
                : polymerMat;
        g.add(box(recW * 0.85, recH * 0.82, 0.22, stockMat, 0, -0.008, 0.18));
      }

      // Handguard
      if (!isSidearm) {
        const hgLen =
          weaponId === 'barrett' || weaponId === 'kar98k' || weaponId === 'sks'
            ? 0.34
            : weaponId === 'm249' || weaponId === 'pkm' || weaponId === 'rpd'
              ? 0.3
              : weaponId === 'spas12'
                ? 0.28
                : weaponId === 'uzi' || weaponId === 'mp7' || weaponId === 'vector'
                  ? 0.17
                  : 0.25;
        const hgMat = weaponId === 'ak47' || weaponId === 'kar98k' || weaponId === 'sks' || weaponId === 'rpd'
          ? woodMat
          : weaponId === 'hk416' || weaponId === 'grau' || weaponId === 'm16' || weaponId === 'famas'
            ? metalMat
            : bodyMat;
        g.add(box(recW * 0.86, recH * 0.72, hgLen, hgMat, 0, 0.012, -0.1 - recLen * 0.5 - hgLen * 0.34));
      }

      // Brushed metallic barrel + muzzle brake
      const barrelLen =
        weaponId === 'barrett'
          ? 0.54
          : weaponId === 'awp' || weaponId === 'kar98k'
            ? 0.48
            : weaponId === 'm249' || weaponId === 'pkm' || weaponId === 'rpd' || weaponId === 'sks'
              ? 0.4
              : weaponId === 'shotgun' || weaponId === 'spas12'
                ? 0.36
                : weaponId === 'scarh' || weaponId === 'm16' || weaponId === 'grau'
                  ? 0.32
                  : weaponId === 'uzi' || weaponId === 'mp7' || weaponId === 'vector' || weaponId === 'p90'
                    ? 0.16
                    : weaponId === 'deagle'
                      ? 0.16
                      : isSidearm
                        ? 0.12
                        : 0.26;
      const bThick =
        weaponId === 'barrett'
          ? 0.056
          : weaponId === 'deagle'
            ? 0.048
            : SHOTGUN_WEAPONS.has(weaponId)
              ? 0.048
              : 0.034;
      const bZ = -0.1 - recLen * 0.5 - barrelLen * 0.52;
      g.add(box(bThick, bThick, barrelLen, metalMat, 0, 0.025, bZ));
      // Muzzle brake on heavy rifles & snipers
      if (isSniper || weaponId === 'm249' || weaponId === 'pkm' || weaponId === 'scarh') {
        g.add(
          box(
            bThick * 1.38,
            bThick * 1.18,
            weaponId === 'barrett' ? 0.095 : 0.055,
            gunSteel,
            0,
            0.025,
            bZ - barrelLen * 0.5 - 0.02
          )
        );
      }
      muzzleZ = bZ - barrelLen * 0.5 - 0.05;
      muzzleY = 0.025;

      // Iconic weapon-specific magazines, drums, helical tubes & pumps!
      if (weaponId === 'shotgun' || weaponId === 'spas12') {
        const pump = box(
          0.068,
          0.06,
          0.22,
          weaponId === 'spas12' ? polymerMat : woodMat,
          0,
          -0.044,
          -0.38
        );
        pumpRestZ = -0.38;
        pumpMesh = pump;
        g.add(pump);
        if (weaponId === 'spas12') {
          // Perforated tactical barrel shroud accent
          g.add(box(0.066, 0.042, 0.26, brushedSteel, 0, 0.042, -0.38));
        }
      } else if (weaponId === 'aa12') {
        // Huge 20-round cylindrical drum under AA-12
        const drum = new THREE.Mesh(
          regGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.09, 12)),
          polymerMat
        );
        drum.rotation.x = Math.PI / 2;
        drum.position.set(0, -0.125, -0.2);
        magMesh = drum;
        magRestY = -0.125;
        g.add(drum);
      } else if (weaponId === 'p90') {
        // Iconic translucent top-mounted 50-round horizontal magazine
        const topMag = box(0.072, 0.036, 0.34, opticGlassMat, 0, recH * 0.55, -0.16);
        const rounds = box(0.056, 0.022, 0.28, brassMat, 0, recH * 0.54, -0.16);
        const grp = new THREE.Group();
        grp.add(topMag, rounds);
        magMesh = grp;
        magRestY = 0;
        g.add(grp);
      } else if (weaponId === 'bizon') {
        // Iconic 64-round cylindrical helical mag under barrel
        const helical = new THREE.Mesh(
          regGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.34, 10)),
          gunSteel
        );
        helical.rotation.x = Math.PI / 2;
        helical.position.set(0, -0.064, -0.34);
        magMesh = helical;
        magRestY = -0.064;
        g.add(helical);
      } else if (weaponId === 'm249' || weaponId === 'pkm' || weaponId === 'rpd') {
        const mag = new THREE.Group();
        if (weaponId === 'rpd') {
          const drum = new THREE.Mesh(
            regGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.09, 12)),
            boxMagMat
          );
          drum.rotation.x = Math.PI / 2;
          mag.add(drum);
        } else {
          mag.add(box(0.145, 0.148, 0.165, boxMagMat, 0, 0, 0));
        }
        mag.position.set(0, -0.118, -0.18);
        magRestY = -0.118;
        magMesh = mag;
        g.add(mag);
        // Brass ammo belt link peeking out side
        g.add(box(0.062, 0.036, 0.075, brassMat, 0.068, 0.022, -0.16));
        // Twin folded bipod legs
        const biL = box(0.018, 0.13, 0.02, gunSteel, -0.046, -0.088, -0.46);
        biL.rotation.z = -0.22;
        const biR = biL.clone();
        biR.position.x = 0.046;
        biR.rotation.z = 0.22;
        g.add(biL, biR);
      } else if (weaponId === 'vector') {
        const housing = box(0.08, 0.14, 0.11, polymerMat, 0, -0.09, -0.21);
        housing.rotation.x = 0.28;
        const mag = box(0.042, 0.22, 0.056, gunSteel, 0, -0.145, -0.14);
        mag.rotation.x = 0.34;
        magRestY = -0.145;
        magMesh = mag;
        g.add(housing, mag);
      } else if (weaponId === 'glock18') {
        const mag = box(0.042, 0.2, 0.062, polymerMat, 0, -0.125, -0.01);
        mag.rotation.x = 0.16;
        magRestY = -0.125;
        magMesh = mag;
        g.add(mag);
      } else {
        const magH = isSidearm ? 0.12 : weaponId === 'barrett' ? 0.14 : weaponId === 'scarh' ? 0.16 : 0.18;
        const mag = box(
          weaponId === 'scarh' || weaponId === 'barrett' ? 0.052 : 0.046,
          magH,
          weaponId === 'barrett' ? 0.115 : weaponId === 'scarh' ? 0.088 : 0.072,
          weaponId === 'ak47' || weaponId === 'sks' ? woodMat : weaponId === 'scarh' ? tanMat : gunSteel,
          0,
          -0.11,
          isSidearm ? -0.01 : weaponId === 'famas' || weaponId === 'aug' ? 0.04 : -0.16
        );
        mag.rotation.x = weaponId === 'ak47' || weaponId === 'mp5' ? 0.26 : 0.12;
        magRestY = -0.11;
        magMesh = mag;
        g.add(mag);
      }

      // Picatinny rail + reflective glass optic / scope / iron sights
      if (!isSidearm) {
        addPicatinnyRail(g, recH * 0.56, -0.02, -0.1 - recLen * 0.44);
        if (isSniper) {
          sightCenterY = addScope(g, 0.1, -0.12, weaponId === 'barrett' ? 0.29 : 0.24, 0.054);
        } else if (weaponId === 'aug') {
          sightCenterY = addScope(g, 0.098, -0.1, 0.2, 0.044);
        } else if (weaponId === 'sks') {
          sightCenterY = addScope(g, 0.094, -0.1, 0.2, 0.042);
        } else if (weaponId === 'plasma') {
          sightCenterY = addHoloOptic(g, recH * 0.58, -0.06, true);
          g.add(box(0.094, 0.026, 0.18, plasmaGlowMat, 0, 0.024, -0.34));
        } else if (weaponId === 'm16' || weaponId === 'famas') {
          // Iconic carry handle rail
          g.add(box(0.036, 0.042, 0.18, polymerMat, 0, recH * 0.56 + 0.024, -0.08));
          sightCenterY = addHoloOptic(g, recH * 0.56 + 0.046, -0.08, false);
        } else {
          sightCenterY = addHoloOptic(
            g,
            recH * 0.58,
            -0.06,
            weaponId === 'hk416' || weaponId === 'mp7' || weaponId === 'p90'
          );
        }
      } else {
        // Sidearm fiber-optic front & rear sights
        g.add(box(0.014, 0.018, 0.016, redDotMat, 0, recH * 0.56 + 0.008, -0.22));
        g.add(box(0.012, 0.016, 0.016, greenDotMat, -0.02, recH * 0.56 + 0.006, 0.01));
        g.add(box(0.012, 0.016, 0.016, greenDotMat, 0.02, recH * 0.56 + 0.006, 0.01));
        sightCenterY = recH * 0.56 + 0.008;
      }

      ejectX = recW * 0.62;
      ejectY = recH * 0.25;
      ejectZ = -0.14;
    }

    adsEyeY = -sightCenterY;

    // First-Person Minecraft-style Arm + Hand
    const arm = box(0.115, 0.115, 0.35, sleeveMat, 0.072, -0.112, 0.185);
    arm.rotation.y = -0.24;
    arm.rotation.x = 0.14;
    const hand = box(0.086, 0.095, 0.105, skinMat, 0, -0.082, 0.02);
    g.add(arm, hand);

    // Muzzle flash star (skip on quiet crossbow!)
    const mAnchor = new THREE.Object3D();
    mAnchor.position.set(0, muzzleY, muzzleZ);
    g.add(mAnchor);
    muzzleAnchor = mAnchor;

    const eAnchor = new THREE.Object3D();
    eAnchor.position.set(ejectX, ejectY, ejectZ);
    g.add(eAnchor);
    ejectAnchor = eAnchor;

    if (weaponId !== 'crossbow') {
      const flashScale =
        weaponId === 'barrett' || weaponId === 'rpg7'
          ? 1.55
          : SHOTGUN_WEAPONS.has(weaponId)
            ? 1.38
            : weaponId === 'deagle' || weaponId === 'magnum'
              ? 1.2
              : isSidearm
                ? 0.8
                : 1.0;
      const fg = buildMuzzleFlash(weaponId === 'plasma', flashScale);
      fg.position.set(0, muzzleY, muzzleZ - 0.03);
      g.add(fg);
      muzzleStarGroup = fg;
    }

    muzzleLight.position.set(0, muzzleY + 0.02, muzzleZ - 0.08);
    muzzleLight.color.set(weaponId === 'plasma' ? '#38bdf8' : '#ffb84d');

    weaponMeshGroup = g;
    gunPivot.add(g);
  };

  const setWeapon = (weaponId: WeaponId) => {
    if (weaponId === currentWeapon && weaponMeshGroup) return;
    currentWeapon = weaponId;
    buildWeapon(weaponId);
  };

  setWeapon('m4a1');

  const triggerRecoil = () => {
    const w = currentWeapon;
    if (w === 'barrett' || w === 'rpg7') {
      recoilZ = 0.16;
      recoilPitch = 0.2;
      recoilRoll = (Math.random() - 0.5) * 0.06;
      boltKick = 1.0;
    } else if (w === 'doublebarrel') {
      recoilZ = 0.145;
      recoilPitch = 0.19;
      recoilRoll = (Math.random() - 0.5) * 0.06;
    } else if (SHOTGUN_WEAPONS.has(w)) {
      recoilZ = 0.125;
      recoilPitch = 0.145;
      if (w === 'shotgun' || w === 'spas12') pumpKick = 1.0;
    } else if (w === 'awp' || w === 'kar98k') {
      recoilZ = 0.132;
      recoilPitch = 0.15;
      boltKick = 1.0;
    } else if (w === 'deagle' || w === 'magnum') {
      recoilZ = 0.118;
      recoilPitch = 0.165;
    } else if (w === 'vector' || w === 'mp7' || w === 'uzi' || w === 'glock18') {
      recoilZ = 0.044;
      recoilPitch = 0.052;
      boltKick = 0.45;
    } else if (w === 'm249' || w === 'pkm' || w === 'rpd') {
      recoilZ = 0.068;
      recoilPitch = 0.075;
      boltKick = 0.55;
    } else if (w === 'crossbow') {
      recoilZ = 0.05;
      recoilPitch = 0.04;
    } else {
      recoilZ = 0.072;
      recoilPitch = 0.088;
      boltKick = 0.5;
    }

    if (w !== 'crossbow') {
      muzzleTimer = 0.042;
      muzzleLight.intensity = w === 'barrett' || w === 'rpg7' || SHOTGUN_WEAPONS.has(w) ? 5.2 : 3.4;
    }
  };

  const getMuzzleWorldPos = (out: THREE.Vector3): THREE.Vector3 => {
    if (muzzleAnchor) {
      muzzleAnchor.getWorldPosition(out);
    } else {
      out.set(0, 0, -0.5);
      root.localToWorld(out);
    }
    return out;
  };

  const getEjectWorldPos = (out: THREE.Vector3): THREE.Vector3 => {
    if (ejectAnchor) {
      ejectAnchor.getWorldPosition(out);
    } else {
      out.set(0.08, 0, -0.2);
      root.localToWorld(out);
    }
    return out;
  };

  const update = (
    dt: number,
    adsAlpha: number,
    moveSpeed: number,
    sprinting: boolean,
    reloading: boolean,
    reloadProgress: number
  ) => {
    recoilZ = THREE.MathUtils.damp(recoilZ, 0, 18, dt);
    recoilPitch = THREE.MathUtils.damp(recoilPitch, 0, 16, dt);
    recoilRoll = THREE.MathUtils.damp(recoilRoll, 0, 14, dt);

    // Pump-action & bolt-action slide animations
    if (pumpKick > 0) {
      pumpKick = Math.max(0, pumpKick - dt * 2.8);
      if (pumpMesh) pumpMesh.position.z = pumpRestZ + Math.sin(pumpKick * Math.PI) * 0.14;
    } else if (pumpMesh) {
      pumpMesh.position.z = pumpRestZ;
    }

    if (boltKick > 0) {
      boltKick = Math.max(0, boltKick - dt * 5.2);
      if (boltMesh) boltMesh.position.z = boltRestZ + Math.sin(boltKick * Math.PI) * 0.08;
    } else if (boltMesh) {
      boltMesh.position.z = boltRestZ;
    }

    // Reload magazine drop-out & insert animation + RPG warhead / crossbow bolt hide
    if (magMesh) {
      if (reloading) {
        if (currentWeapon === 'rpg7' || currentWeapon === 'crossbow') {
          magMesh.visible = reloadProgress > 0.6;
        } else {
          const dropPhase = reloadProgress < 0.5 ? reloadProgress * 2 : (1 - reloadProgress) * 2;
          magMesh.position.y = magRestY - Math.sin(dropPhase * Math.PI * 0.5) * 0.24;
          magMesh.visible = reloadProgress < 0.35 || reloadProgress > 0.52;
        }
      } else {
        magMesh.position.y = magRestY;
        magMesh.visible = true;
      }
    }
    if (rocketTipMesh && !reloading) rocketTipMesh.visible = true;

    // Brief dynamic muzzle flash + light decay (~35–42ms)
    if (muzzleTimer > 0) {
      muzzleTimer -= dt;
      if (muzzleStarGroup) {
        muzzleStarGroup.visible = muzzleTimer > 0;
        muzzleStarGroup.rotation.z += dt * 42;
      }
      muzzleLight.intensity = muzzleTimer > 0 ? muzzleLight.intensity * Math.max(0, muzzleTimer / 0.042) : 0;
    } else {
      if (muzzleStarGroup) muzzleStarGroup.visible = false;
      muzzleLight.intensity = 0;
    }

    // Smooth walk bob
    if (moveSpeed > 0.3) bobPhase += dt * (sprinting ? 13 : 8.5);
    const bobScale = (1 - adsAlpha * 0.85) * Math.min(1, moveSpeed / 5);
    const bobX = Math.cos(bobPhase * 0.5) * 0.012 * bobScale;
    const bobY = Math.abs(Math.sin(bobPhase)) * 0.012 * bobScale;

    // Exact Hipfire -> Centered ADS optic/iron-sight alignment
    const hipX = 0.25;
    const hipY = -0.22;
    const hipZ = -0.34;
    const adsX = 0.0;
    const adsY = adsEyeY;
    const adsZ = currentWeapon === 'rpg7' ? -0.3 : -0.26;

    const targetX = THREE.MathUtils.lerp(hipX, adsX, adsAlpha) + bobX;
    const targetY =
      THREE.MathUtils.lerp(hipY, adsY, adsAlpha) -
      bobY -
      (reloading ? Math.sin(reloadProgress * Math.PI) * 0.14 : 0);
    const targetZ = THREE.MathUtils.lerp(hipZ, adsZ, adsAlpha) + recoilZ;

    gunPivot.position.x = THREE.MathUtils.damp(gunPivot.position.x, targetX, 20, dt);
    gunPivot.position.y = THREE.MathUtils.damp(gunPivot.position.y, targetY, 20, dt);
    gunPivot.position.z = THREE.MathUtils.damp(gunPivot.position.z, targetZ, 22, dt);

    const sprintRotY = sprinting && adsAlpha < 0.2 ? 0.45 : 0;
    const sprintRotX = sprinting && adsAlpha < 0.2 ? -0.22 : 0;
    const reloadRotX = reloading ? -Math.sin(reloadProgress * Math.PI) * 0.62 : 0;
    const reloadRotZ = reloading ? Math.sin(reloadProgress * Math.PI) * 0.34 : 0;

    gunPivot.rotation.x = THREE.MathUtils.damp(
      gunPivot.rotation.x,
      recoilPitch + sprintRotX + reloadRotX,
      18,
      dt
    );
    gunPivot.rotation.y = THREE.MathUtils.damp(gunPivot.rotation.y, sprintRotY, 14, dt);
    gunPivot.rotation.z = THREE.MathUtils.damp(gunPivot.rotation.z, reloadRotZ + recoilRoll, 14, dt);

    // Hide viewmodel cleanly when fully zoomed into sniper scope overlay
    gunPivot.visible = !(SNIPER_SCOPE_WEAPONS.has(currentWeapon) && adsAlpha > 0.72);
  };

  const applyCamo = (spec: CamoSpec) => {
    polymerMat.color.set(spec.id === 'default' ? '#1b2029' : spec.primaryColor);
    gunSteel.color.set(spec.id === 'default' ? '#333d4b' : spec.primaryColor);
    woodMat.color.set(spec.id === 'default' ? '#7a4419' : spec.accentColor);
    oliveMat.color.set(spec.id === 'default' ? '#2b4f2f' : spec.accentColor);
    if (spec.emissive) {
      polymerMat.emissive.set(spec.emissive);
      polymerMat.emissiveIntensity = 0.24;
    } else {
      polymerMat.emissive.set('#000000');
      polymerMat.emissiveIntensity = 0;
    }
    if (spec.id !== 'default') {
      polymerMat.metalness = spec.metalness;
      polymerMat.roughness = spec.roughness;
    } else {
      polymerMat.metalness = 0.1;
      polymerMat.roughness = 0.78;
    }
  };

  return {
    root,
    setWeapon,
    applyCamo,
    triggerRecoil,
    getMuzzleWorldPos,
    getEjectWorldPos,
    update,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
