import * as THREE from 'three';
import type { FishVariant } from './waterPhysics';
import { MIN_FISH_WATER_DEPTH_METERS } from './waterPhysics';

export const MAX_KELP_PER_CHUNK = 22;
export const MAX_SEAGRASS_PER_CHUNK = 26;
export const MAX_CORAL_PER_CHUNK = 12;
export const MAX_SEABED_ROCKS_PER_CHUNK = 12;
export const MAX_VENTS_PER_CHUNK = 4;

export const MAX_ACTIVE_FISH = 38;
export const MAX_ACTIVE_CRUISERS = 10;
export const MAX_ACTIVE_JELLYFISH = 14;
export const MAX_ACTIVE_BUBBLE_STREAMS = 8;

export const FISH_CHUNK_CAP_RIVER = 4;
export const FISH_CHUNK_CAP_OCEAN = 6;
export const MIN_CRUISER_WATER_DEPTH_METERS = 6.5;
export const MIN_JELLYFISH_WATER_DEPTH_METERS = 4.2;

export interface FishRig {
  root: THREE.Group;
  tailPivot: THREE.Group;
  variant: FishVariant;
}

export type OceanCruiserKind = 'manta_ray' | 'reef_shark';

export interface OceanCruiserRig {
  root: THREE.Group;
  tailPivot: THREE.Group;
  leftWingPivot: THREE.Group | null;
  rightWingPivot: THREE.Group | null;
  kind: OceanCruiserKind;
}

export interface JellyfishRig {
  root: THREE.Group;
  bell: THREE.Mesh;
  tentaclePivot: THREE.Group;
}

const TROPICAL_PALETTE = [0xf97316, 0xfacc15, 0x06b6d4, 0xf43f5e, 0xa855f7] as const;
const CORAL_PALETTE = [0xf43f5e, 0xf97316, 0xc084fc, 0x2dd4bf, 0xfbbf24, 0x94a3b8] as const;
const JELLYFISH_PALETTE = [0x38bdf8, 0xc084fc, 0xf472b6, 0x2dd4bf] as const;

const _sharedAquaticMatCache = new Map<string, THREE.MeshStandardMaterial>();
let _sharedAquaticGeos: {
  fishBody: THREE.BoxGeometry;
  fishDorsal: THREE.BoxGeometry;
  fishEye: THREE.BoxGeometry;
  fishFin: THREE.BoxGeometry;
  fishTail: THREE.BoxGeometry;
  mantaBody: THREE.BoxGeometry;
  mantaBelly: THREE.BoxGeometry;
  mantaLobe: THREE.BoxGeometry;
  mantaWingInner: THREE.BoxGeometry;
  mantaWingTip: THREE.BoxGeometry;
  mantaWhip: THREE.BoxGeometry;
  sharkTorso: THREE.BoxGeometry;
  sharkSnout: THREE.BoxGeometry;
  sharkBelly: THREE.BoxGeometry;
  sharkDorsal: THREE.BoxGeometry;
  sharkEye: THREE.BoxGeometry;
  sharkPec: THREE.BoxGeometry;
  sharkPeduncle: THREE.BoxGeometry;
  sharkLobe: THREE.BoxGeometry;
  jellyBell: THREE.SphereGeometry;
  jellyStrand: THREE.BoxGeometry;
} | null = null;

function tagShared<T extends THREE.BufferGeometry | THREE.Material>(obj: T): T {
  obj.userData.shared = true;
  return obj;
}

function getSharedAquaticGeos() {
  if (_sharedAquaticGeos) return _sharedAquaticGeos;
  _sharedAquaticGeos = {
    fishBody: tagShared(new THREE.BoxGeometry(0.22, 0.26, 0.54)),
    fishDorsal: tagShared(new THREE.BoxGeometry(0.05, 0.12, 0.28)),
    fishEye: tagShared(new THREE.BoxGeometry(0.24, 0.05, 0.05)),
    fishFin: tagShared(new THREE.BoxGeometry(0.14, 0.03, 0.14)),
    fishTail: tagShared(new THREE.BoxGeometry(0.04, 0.24, 0.2)),
    mantaBody: tagShared(new THREE.BoxGeometry(0.75, 0.22, 1.55)),
    mantaBelly: tagShared(new THREE.BoxGeometry(0.68, 0.08, 1.35)),
    mantaLobe: tagShared(new THREE.BoxGeometry(0.14, 0.1, 0.34)),
    mantaWingInner: tagShared(new THREE.BoxGeometry(0.78, 0.12, 1.05)),
    mantaWingTip: tagShared(new THREE.BoxGeometry(0.56, 0.06, 0.55)),
    mantaWhip: tagShared(new THREE.BoxGeometry(0.06, 0.06, 1.25)),
    sharkTorso: tagShared(new THREE.BoxGeometry(0.52, 0.48, 1.68)),
    sharkSnout: tagShared(new THREE.BoxGeometry(0.38, 0.32, 0.55)),
    sharkBelly: tagShared(new THREE.BoxGeometry(0.46, 0.16, 1.48)),
    sharkDorsal: tagShared(new THREE.BoxGeometry(0.07, 0.46, 0.42)),
    sharkEye: tagShared(new THREE.BoxGeometry(0.41, 0.07, 0.08)),
    sharkPec: tagShared(new THREE.BoxGeometry(0.52, 0.05, 0.34)),
    sharkPeduncle: tagShared(new THREE.BoxGeometry(0.28, 0.28, 0.62)),
    sharkLobe: tagShared(new THREE.BoxGeometry(0.06, 0.66, 0.32)),
    jellyBell: tagShared(new THREE.SphereGeometry(0.42, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    jellyStrand: tagShared(new THREE.BoxGeometry(0.035, 0.85, 0.035)),
  };
  return _sharedAquaticGeos;
}

function getSharedAquaticMat(key: string, factory: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let mat = _sharedAquaticMatCache.get(key);
  if (!mat) {
    mat = tagShared(factory());
    _sharedAquaticMatCache.set(key, mat);
  }
  return mat;
}

export function createFishRig(variant: FishVariant, tintIndex = 0): FishRig {
  const root = new THREE.Group();
  const geos = getSharedAquaticGeos();

  let bodyHex = 0x94a3b8;
  let accentHex = 0x4d7c0f;
  let finHex = 0xcbd5e1;
  let scale = 1.0;

  if (variant === 'river') {
    bodyHex = tintIndex % 2 === 0 ? 0x94a3b8 : 0x78909c;
    accentHex = 0x4d7c0f;
    finHex = 0xe2e8f0;
    scale = 1.05;
  } else if (variant === 'ocean') {
    bodyHex = tintIndex % 2 === 0 ? 0x0ea5e9 : 0x06b6d4;
    accentHex = 0x0c4a6e;
    finHex = 0xbae6fd;
    scale = 1.32;
  } else {
    bodyHex = TROPICAL_PALETTE[Math.abs(tintIndex) % TROPICAL_PALETTE.length];
    accentHex = 0xfef9c3;
    finHex = 0xfde047;
    scale = 1.12;
  }

  const bodyMat = getSharedAquaticMat(`fish_b_${bodyHex}`, () => new THREE.MeshStandardMaterial({
    color: bodyHex,
    roughness: 0.36,
    metalness: 0.14,
  }));
  const accentMat = getSharedAquaticMat(`fish_a_${accentHex}`, () => new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.48,
    metalness: 0.08,
  }));
  const finMat = getSharedAquaticMat(`fish_f_${finHex}`, () => new THREE.MeshStandardMaterial({
    color: finHex,
    roughness: 0.45,
    side: THREE.DoubleSide,
  }));
  const eyeMat = getSharedAquaticMat('fish_eye', () => new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25 }));

  // Streamlined fish body (+Z forward)
  const body = new THREE.Mesh(geos.fishBody, bodyMat);
  root.add(body);

  // Dorsal crest
  const dorsal = new THREE.Mesh(geos.fishDorsal, accentMat);
  dorsal.position.set(0, 0.17, -0.02);
  root.add(dorsal);

  // Eyes
  const eyes = new THREE.Mesh(geos.fishEye, eyeMat);
  eyes.position.set(0, 0.04, 0.17);
  root.add(eyes);

  // Pectoral fins
  const finL = new THREE.Mesh(geos.fishFin, finMat);
  finL.position.set(-0.14, -0.02, 0.04);
  finL.rotation.z = 0.35;
  const finR = new THREE.Mesh(geos.fishFin, finMat);
  finR.position.set(0.14, -0.02, 0.04);
  finR.rotation.z = -0.35;
  root.add(finL, finR);

  // Articulated caudal tail fin
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.27);
  const tailUpper = new THREE.Mesh(geos.fishTail, finMat);
  tailUpper.position.set(0, 0, -0.1);
  tailPivot.add(tailUpper);
  root.add(tailPivot);

  root.scale.setScalar(scale);
  return { root, tailPivot, variant };
}

export function createOceanCruiserRig(kind: OceanCruiserKind, tintIndex = 0): OceanCruiserRig {
  const root = new THREE.Group();
  const geos = getSharedAquaticGeos();

  if (kind === 'manta_ray') {
    const dorsalHex = tintIndex % 2 === 0 ? 0x1e3a5f : 0x26466d;
    const dorsalMat = getSharedAquaticMat(`manta_d_${dorsalHex}`, () => new THREE.MeshStandardMaterial({
      color: dorsalHex,
      roughness: 0.42,
      metalness: 0.1,
    }));
    const bellyMat = getSharedAquaticMat('manta_belly', () => new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.55,
    }));
    const centerBody = new THREE.Mesh(geos.mantaBody, dorsalMat);
    const belly = new THREE.Mesh(geos.mantaBelly, bellyMat);
    belly.position.y = -0.11;
    root.add(centerBody, belly);

    // Cephalic lobes
    const lobeL = new THREE.Mesh(geos.mantaLobe, dorsalMat);
    lobeL.position.set(-0.24, -0.02, 0.86);
    const lobeR = new THREE.Mesh(geos.mantaLobe, dorsalMat);
    lobeR.position.set(0.24, -0.02, 0.86);
    root.add(lobeL, lobeR);

    const leftWingPivot = new THREE.Group();
    leftWingPivot.position.set(-0.34, 0, 0.06);
    const wingLInner = new THREE.Mesh(geos.mantaWingInner, dorsalMat);
    wingLInner.position.set(-0.39, 0, -0.06);
    const wingLTip = new THREE.Mesh(geos.mantaWingTip, dorsalMat);
    wingLTip.position.set(-0.98, 0, -0.18);
    leftWingPivot.add(wingLInner, wingLTip);
    root.add(leftWingPivot);

    const rightWingPivot = new THREE.Group();
    rightWingPivot.position.set(0.34, 0, 0.06);
    const wingRInner = new THREE.Mesh(geos.mantaWingInner, dorsalMat);
    wingRInner.position.set(0.39, 0, -0.06);
    const wingRTip = new THREE.Mesh(geos.mantaWingTip, dorsalMat);
    wingRTip.position.set(0.98, 0, -0.18);
    rightWingPivot.add(wingRInner, wingRTip);
    root.add(rightWingPivot);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.02, -0.76);
    const whip = new THREE.Mesh(geos.mantaWhip, dorsalMat);
    whip.position.z = -0.62;
    tailPivot.add(whip);
    root.add(tailPivot);

    root.scale.setScalar(1.22);
    return { root, tailPivot, leftWingPivot, rightWingPivot, kind };
  }

  // Reef Shark
  const sharkHex = tintIndex % 2 === 0 ? 0x475569 : 0x3b4d63;
  const bodyMat = getSharedAquaticMat(`shark_b_${sharkHex}`, () => new THREE.MeshStandardMaterial({
    color: sharkHex,
    roughness: 0.34,
    metalness: 0.14,
  }));
  const underMat = getSharedAquaticMat('shark_under', () => new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.5,
  }));
  const eyeMat = getSharedAquaticMat('shark_eye', () => new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.2 }));

  const torso = new THREE.Mesh(geos.sharkTorso, bodyMat);
  const snout = new THREE.Mesh(geos.sharkSnout, bodyMat);
  snout.position.set(0, -0.03, 0.98);
  const belly = new THREE.Mesh(geos.sharkBelly, underMat);
  belly.position.set(0, -0.2, 0.04);
  const dorsalFin = new THREE.Mesh(geos.sharkDorsal, bodyMat);
  dorsalFin.position.set(0, 0.42, 0.05);
  dorsalFin.rotation.x = -0.28;
  const eyes = new THREE.Mesh(geos.sharkEye, eyeMat);
  eyes.position.set(0, 0.05, 0.95);
  const pecL = new THREE.Mesh(geos.sharkPec, bodyMat);
  pecL.position.set(-0.4, -0.14, 0.32);
  pecL.rotation.z = 0.28;
  pecL.rotation.y = 0.26;
  const pecR = new THREE.Mesh(geos.sharkPec, bodyMat);
  pecR.position.set(0.4, -0.14, 0.32);
  pecR.rotation.z = -0.28;
  pecR.rotation.y = -0.26;
  root.add(torso, snout, belly, dorsalFin, eyes, pecL, pecR);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.84);
  const peduncle = new THREE.Mesh(geos.sharkPeduncle, bodyMat);
  peduncle.position.z = -0.3;
  const upperLobe = new THREE.Mesh(geos.sharkLobe, bodyMat);
  upperLobe.position.set(0, 0.14, -0.68);
  upperLobe.rotation.x = -0.26;
  tailPivot.add(peduncle, upperLobe);
  root.add(tailPivot);

  root.scale.setScalar(1.16);
  return { root, tailPivot, leftWingPivot: null, rightWingPivot: null, kind };
}

export function createJellyfishRig(tintIndex = 0): JellyfishRig {
  const root = new THREE.Group();
  const geos = getSharedAquaticGeos();
  const hex = JELLYFISH_PALETTE[Math.abs(tintIndex) % JELLYFISH_PALETTE.length];
  const bellMat = getSharedAquaticMat(`jelly_b_${hex}`, () => new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: 0.46,
    roughness: 0.25,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  }));
  const tentacleMat = getSharedAquaticMat(`jelly_t_${hex}`, () => new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: hex,
    emissiveIntensity: 0.34,
    roughness: 0.4,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  }));

  const bell = new THREE.Mesh(geos.jellyBell, bellMat);
  bell.position.y = 0.08;
  root.add(bell);

  const tentaclePivot = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const strand = new THREE.Mesh(geos.jellyStrand, tentacleMat);
    strand.position.set(Math.cos(a) * 0.16, -0.34, Math.sin(a) * 0.16);
    tentaclePivot.add(strand);
  }
  root.add(tentaclePivot);
  return { root, bell, tentaclePivot };
}

export interface UnderwaterAssetCache {
  timeUniform: { value: number };
  kelpGeo: THREE.BufferGeometry;
  kelpMat: THREE.MeshStandardMaterial;
  seagrassGeo: THREE.BufferGeometry;
  seagrassMat: THREE.MeshStandardMaterial;
  coralGeo: THREE.BufferGeometry;
  coralMat: THREE.MeshStandardMaterial;
  seabedRockGeo: THREE.BufferGeometry;
  seabedRockMat: THREE.MeshStandardMaterial;
  ventGeo: THREE.BufferGeometry;
  ventMat: THREE.MeshStandardMaterial;
  bubbleGeo: THREE.BufferGeometry;
  bubbleMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function attachSwayShader(
  mat: THREE.MeshStandardMaterial,
  timeUniform: { value: number },
  swayAmp: number,
  speed: number,
): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uUnderwaterTime = timeUniform;
    shader.vertexShader =
      `uniform float uUnderwaterTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float swayWeight = clamp(position.y, 0.0, 1.0);
        transformed.x += sin(uUnderwaterTime * ${speed.toFixed(2)} + position.y * 2.2) * ${swayAmp.toFixed(3)} * swayWeight;
        transformed.z += cos(uUnderwaterTime * ${(speed * 0.8).toFixed(2)} + position.y * 1.9) * ${(swayAmp * 0.75).toFixed(3)} * swayWeight;
        `,
      );
  };
}

export function createUnderwaterAssetCache(): UnderwaterAssetCache {
  const timeUniform = { value: 0 };

  const tagShared = <T extends THREE.BufferGeometry | THREE.Material>(obj: T): T => {
    obj.userData.shared = true;
    return obj;
  };

  const kelpGeo = tagShared(new THREE.BoxGeometry(0.42, 1.0, 0.24));
  kelpGeo.translate(0, 0.5, 0);
  const kelpMat = tagShared(
    new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );
  attachSwayShader(kelpMat, timeUniform, 0.16, 1.9);

  const seagrassGeo = tagShared(new THREE.BoxGeometry(0.14, 0.68, 0.06));
  seagrassGeo.translate(0, 0.34, 0);
  const seagrassMat = tagShared(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.8,
    }),
  );
  attachSwayShader(seagrassMat, timeUniform, 0.09, 2.5);

  const coralGeo = tagShared(new THREE.DodecahedronGeometry(0.46, 0));
  coralGeo.translate(0, 0.24, 0);
  const coralMat = tagShared(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.74,
      metalness: 0.05,
    }),
  );

  const seabedRockGeo = tagShared(new THREE.DodecahedronGeometry(0.85, 0));
  seabedRockGeo.translate(0, 0.32, 0);
  const seabedRockMat = tagShared(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );

  const ventGeo = tagShared(new THREE.CylinderGeometry(0.32, 0.72, 1.45, 7));
  ventGeo.translate(0, 0.72, 0);
  const ventMat = tagShared(
    new THREE.MeshStandardMaterial({
      color: 0x292524,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.28,
      roughness: 0.9,
    }),
  );

  const bubbleGeo = tagShared(new THREE.SphereGeometry(0.11, 6, 5));
  const bubbleMat = tagShared(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.56,
      roughness: 0.15,
      depthWrite: false,
    }),
  );

  return {
    timeUniform,
    kelpGeo,
    kelpMat,
    seagrassGeo,
    seagrassMat,
    coralGeo,
    coralMat,
    seabedRockGeo,
    seabedRockMat,
    ventGeo,
    ventMat,
    bubbleGeo,
    bubbleMat,
    dispose: () => {
      kelpGeo.dispose();
      kelpMat.dispose();
      seagrassGeo.dispose();
      seagrassMat.dispose();
      coralGeo.dispose();
      coralMat.dispose();
      seabedRockGeo.dispose();
      seabedRockMat.dispose();
      ventGeo.dispose();
      ventMat.dispose();
      bubbleGeo.dispose();
      bubbleMat.dispose();
    },
  };
}

export function populateChunkUnderwaterFlora(params: {
  group: THREE.Group;
  centerX: number;
  centerZ: number;
  chunkSize: number;
  seaLevel: number;
  rand: () => number;
  assets: UnderwaterAssetCache;
  sampleGroundY: (wx: number, wz: number) => number;
  sampleTemperature: (wx: number, wz: number) => number;
  getOceanFactor: (wx: number, wz: number) => number;
}): void {
  const {
    group,
    centerX,
    centerZ,
    chunkSize,
    seaLevel,
    rand,
    assets,
    sampleGroundY,
    sampleTemperature,
    getOceanFactor,
  } = params;

  const kelpTransforms: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }> = [];
  const grassTransforms: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }> = [];
  const coralTransforms: Array<{ x: number; y: number; z: number; s: number; ry: number; color: number }> = [];
  const rockTransforms: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }> = [];
  const ventTransforms: Array<{ x: number; y: number; z: number; s: number; ry: number }> = [];

  const samples = 56;
  for (let i = 0; i < samples; i++) {
    const wx = centerX + (rand() - 0.5) * (chunkSize - 6);
    const wz = centerZ + (rand() - 0.5) * (chunkSize - 6);
    const groundY = sampleGroundY(wx, wz);
    const depth = seaLevel - groundY;
    if (depth < 1.9) continue;

    const ocean = getOceanFactor(wx, wz);
    const temp = sampleTemperature(wx, wz);

    if (depth >= 4.4 && kelpTransforms.length < MAX_KELP_PER_CHUNK && (ocean > 0.12 || depth >= 5.5)) {
      const maxAllowedH = Math.max(0.8, depth - 0.72);
      const kelpH = Math.min(maxAllowedH, 2.2 + rand() * Math.min(12.5, depth * 0.68));
      kelpTransforms.push({
        x: wx,
        y: groundY - 0.04,
        z: wz,
        sx: 0.85 + rand() * 0.45,
        sy: kelpH,
        sz: 0.85 + rand() * 0.45,
        ry: rand() * Math.PI * 2,
      });
    } else if (depth >= 1.9 && depth <= 9.5 && grassTransforms.length < MAX_SEAGRASS_PER_CHUNK) {
      const maxScaleY = Math.max(0.5, (depth - 0.45) / 0.68);
      const sy = Math.min(maxScaleY, 0.7 + rand() * 0.65);
      grassTransforms.push({
        x: wx,
        y: groundY - 0.03,
        z: wz,
        sx: 0.8 + rand() * 0.5,
        sy,
        sz: 0.8 + rand() * 0.5,
        ry: rand() * Math.PI * 2,
      });
    }

    if (
      depth >= 2.1 &&
      depth <= 11.2 &&
      ocean > 0.08 &&
      temp > -0.08 &&
      coralTransforms.length < MAX_CORAL_PER_CHUNK &&
      rand() < 0.48
    ) {
      coralTransforms.push({
        x: wx + (rand() - 0.5) * 1.1,
        y: groundY - 0.06,
        z: wz + (rand() - 0.5) * 1.1,
        s: 0.72 + rand() * 0.72,
        ry: rand() * Math.PI * 2,
        color: CORAL_PALETTE[Math.floor(rand() * CORAL_PALETTE.length)],
      });
    }

    if (depth >= 6.5 && ocean > 0.14 && rockTransforms.length < MAX_SEABED_ROCKS_PER_CHUNK && rand() < 0.45) {
      rockTransforms.push({
        x: wx + (rand() - 0.5) * 1.6,
        y: groundY - 0.15,
        z: wz + (rand() - 0.5) * 1.6,
        sx: 0.8 + rand() * 1.1,
        sy: 0.65 + rand() * 0.75,
        sz: 0.8 + rand() * 1.1,
        ry: rand() * Math.PI * 2,
      });
    }

    if (depth >= 12.0 && ocean > 0.2 && ventTransforms.length < MAX_VENTS_PER_CHUNK && rand() < 0.24) {
      ventTransforms.push({
        x: wx,
        y: groundY - 0.1,
        z: wz,
        s: 0.85 + rand() * 0.75,
        ry: rand() * Math.PI * 2,
      });
    }
  }

  const dummy = new THREE.Object3D();

  if (kelpTransforms.length > 0) {
    const kelpMesh = new THREE.InstancedMesh(assets.kelpGeo, assets.kelpMat, kelpTransforms.length);
    kelpTransforms.forEach((k, idx) => {
      dummy.position.set(k.x, k.y, k.z);
      dummy.rotation.set(0, k.ry, 0);
      dummy.scale.set(k.sx, k.sy, k.sz);
      dummy.updateMatrix();
      kelpMesh.setMatrixAt(idx, dummy.matrix);
    });
    kelpMesh.instanceMatrix.needsUpdate = true;
    kelpMesh.computeBoundingSphere();
    group.add(kelpMesh);
  }

  if (grassTransforms.length > 0) {
    const grassMesh = new THREE.InstancedMesh(assets.seagrassGeo, assets.seagrassMat, grassTransforms.length);
    grassTransforms.forEach((g, idx) => {
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(0, g.ry, 0);
      dummy.scale.set(g.sx, g.sy, g.sz);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(idx, dummy.matrix);
    });
    grassMesh.instanceMatrix.needsUpdate = true;
    grassMesh.computeBoundingSphere();
    group.add(grassMesh);
  }

  if (coralTransforms.length > 0) {
    const coralMesh = new THREE.InstancedMesh(assets.coralGeo, assets.coralMat, coralTransforms.length);
    const col = new THREE.Color();
    coralTransforms.forEach((c, idx) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, c.ry, 0);
      dummy.scale.set(c.s, c.s * 0.86, c.s);
      dummy.updateMatrix();
      coralMesh.setMatrixAt(idx, dummy.matrix);
      col.setHex(c.color);
      coralMesh.setColorAt(idx, col);
    });
    coralMesh.instanceMatrix.needsUpdate = true;
    if (coralMesh.instanceColor) coralMesh.instanceColor.needsUpdate = true;
    coralMesh.computeBoundingSphere();
    group.add(coralMesh);
  }

  if (rockTransforms.length > 0) {
    const rockMesh = new THREE.InstancedMesh(assets.seabedRockGeo, assets.seabedRockMat, rockTransforms.length);
    rockTransforms.forEach((r, idx) => {
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.set(0, r.ry, 0);
      dummy.scale.set(r.sx, r.sy, r.sz);
      dummy.updateMatrix();
      rockMesh.setMatrixAt(idx, dummy.matrix);
    });
    rockMesh.instanceMatrix.needsUpdate = true;
    rockMesh.computeBoundingSphere();
    group.add(rockMesh);
  }

  if (ventTransforms.length > 0) {
    const ventMesh = new THREE.InstancedMesh(assets.ventGeo, assets.ventMat, ventTransforms.length);
    ventTransforms.forEach((v, idx) => {
      dummy.position.set(v.x, v.y, v.z);
      dummy.rotation.set(0, v.ry, 0);
      dummy.scale.setScalar(v.s);
      dummy.updateMatrix();
      ventMesh.setMatrixAt(idx, dummy.matrix);
    });
    ventMesh.instanceMatrix.needsUpdate = true;
    ventMesh.computeBoundingSphere();
    group.add(ventMesh);
  }
}

export interface FishSpawnCandidate {
  x: number;
  y: number;
  z: number;
  schoolCenterX: number;
  schoolCenterZ: number;
  variant: FishVariant;
  phase: number;
  speed: number;
  tintIndex: number;
}

export function computeChunkFishSpawnCandidates(params: {
  centerX: number;
  centerZ: number;
  chunkSize: number;
  seaLevel: number;
  rand: () => number;
  sampleGroundY: (wx: number, wz: number) => number;
  sampleTemperature: (wx: number, wz: number) => number;
  getOceanFactor: (wx: number, wz: number) => number;
}): FishSpawnCandidate[] {
  const { centerX, centerZ, chunkSize, seaLevel, rand, sampleGroundY, sampleTemperature, getOceanFactor } = params;
  const out: FishSpawnCandidate[] = [];

  let schoolsFound = 0;
  for (let attempt = 0; attempt < 24 && schoolsFound < 2; attempt++) {
    const sx = centerX + (rand() - 0.5) * (chunkSize - 14);
    const sz = centerZ + (rand() - 0.5) * (chunkSize - 14);
    const gY = sampleGroundY(sx, sz);
    const depth = seaLevel - gY;
    if (depth < MIN_FISH_WATER_DEPTH_METERS) continue;

    const ocean = getOceanFactor(sx, sz);
    const temp = sampleTemperature(sx, sz);
    const isOcean = ocean > 0.14 || depth >= 11.5;
    const variant: FishVariant = !isOcean
      ? 'river'
      : temp > 0.02 && depth < 14
        ? 'tropical'
        : 'ocean';
    const targetCount = isOcean ? Math.ceil(FISH_CHUNK_CAP_OCEAN * 0.65) : FISH_CHUNK_CAP_RIVER;

    let addedHere = 0;
    for (let i = 0; i < targetCount; i++) {
      const a = (i / targetCount) * Math.PI * 2 + rand() * 0.5;
      const r = isOcean ? 1.8 + rand() * 3.8 : 1.0 + rand() * 2.2;
      const fx = sx + Math.cos(a) * r;
      const fz = sz + Math.sin(a) * r;
      const fgY = sampleGroundY(fx, fz);
      const fDepth = seaLevel - fgY;
      if (fDepth < MIN_FISH_WATER_DEPTH_METERS) continue;

      const minY = fgY + 0.65;
      const maxY = seaLevel - 0.58;
      const fy = minY < maxY ? minY + (maxY - minY) * (0.4 + rand() * 0.25) : (minY + maxY) * 0.5;

      out.push({
        x: fx,
        y: fy,
        z: fz,
        schoolCenterX: sx,
        schoolCenterZ: sz,
        variant,
        phase: rand() * Math.PI * 2,
        speed: variant === 'river' ? 1.45 + rand() * 0.4 : 1.85 + rand() * 0.65,
        tintIndex: Math.floor(rand() * 10),
      });
      addedHere++;
    }
    if (addedHere > 0) {
      schoolsFound++;
      if (!isOcean) break;
    }
  }

  return out;
}

export interface OceanCruiserSimState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  centerX: number;
  centerZ: number;
  kind: OceanCruiserKind;
  phase: number;
  speed: number;
  orbitRadius: number;
  alive: boolean;
}

export interface OceanCruiserCandidate {
  x: number;
  y: number;
  z: number;
  centerX: number;
  centerZ: number;
  kind: OceanCruiserKind;
  phase: number;
  speed: number;
  orbitRadius: number;
  tintIndex: number;
}

export function computeChunkOceanCruiserCandidates(params: {
  centerX: number;
  centerZ: number;
  chunkSize: number;
  seaLevel: number;
  rand: () => number;
  sampleGroundY: (wx: number, wz: number) => number;
  getOceanFactor: (wx: number, wz: number) => number;
}): OceanCruiserCandidate[] {
  const { centerX, centerZ, chunkSize, seaLevel, rand, sampleGroundY, getOceanFactor } = params;
  const out: OceanCruiserCandidate[] = [];
  for (let attempt = 0; attempt < 12 && out.length < 2; attempt++) {
    const cx = centerX + (rand() - 0.5) * (chunkSize - 18);
    const cz = centerZ + (rand() - 0.5) * (chunkSize - 18);
    const gY = sampleGroundY(cx, cz);
    const depth = seaLevel - gY;
    if (depth < MIN_CRUISER_WATER_DEPTH_METERS || getOceanFactor(cx, cz) < 0.16) continue;
    const kind: OceanCruiserKind = rand() < 0.54 ? 'manta_ray' : 'reef_shark';
    const minY = gY + 1.5;
    const maxY = seaLevel - 1.3;
    const cy = minY < maxY ? minY + (maxY - minY) * (0.45 + rand() * 0.35) : (minY + maxY) * 0.5;
    out.push({
      x: cx,
      y: cy,
      z: cz,
      centerX: cx,
      centerZ: cz,
      kind,
      phase: rand() * Math.PI * 2,
      speed: kind === 'manta_ray' ? 2.4 + rand() * 0.7 : 3.2 + rand() * 0.9,
      orbitRadius: 9 + rand() * 7,
      tintIndex: Math.floor(rand() * 8),
    });
  }
  return out;
}

export function stepOceanCruiserSimulation(params: {
  cruiser: OceanCruiserSimState;
  playerX: number;
  playerZ: number;
  seaLevel: number;
  dt: number;
  sampleGroundY: (wx: number, wz: number) => number;
}): { wingAngle: number; tailAngle: number } {
  const { cruiser, seaLevel, sampleGroundY } = params;
  if (!cruiser.alive) return { wingAngle: 0, tailAngle: 0 };
  const dt = Math.max(0.001, Math.min(0.08, params.dt));

  cruiser.phase += dt * (cruiser.kind === 'manta_ray' ? 0.34 : 0.44);
  const goalX = cruiser.centerX + Math.cos(cruiser.phase) * cruiser.orbitRadius;
  const goalZ = cruiser.centerZ + Math.sin(cruiser.phase * 0.85) * cruiser.orbitRadius;
  let dx = goalX - cruiser.x;
  let dz = goalZ - cruiser.z;
  const playerDist = Math.hypot(cruiser.x - params.playerX, cruiser.z - params.playerZ);
  if (playerDist < 5.5 && playerDist > 0.1) {
    dx += ((cruiser.x - params.playerX) / playerDist) * 4.5;
    dz += ((cruiser.z - params.playerZ) / playerDist) * 4.5;
  }
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len;
  const uz = dz / len;

  const nextX = cruiser.x + ux * cruiser.speed * dt;
  const nextZ = cruiser.z + uz * cruiser.speed * dt;
  const nextGroundY = sampleGroundY(nextX, nextZ);
  const nextDepth = seaLevel - nextGroundY;

  if (nextDepth >= MIN_CRUISER_WATER_DEPTH_METERS - 1.2) {
    cruiser.x = nextX;
    cruiser.z = nextZ;
    cruiser.yaw = Math.atan2(ux, uz);
    const minY = nextGroundY + 1.35;
    const maxY = seaLevel - 1.15;
    const targetY = minY + (maxY - minY) * (0.58 + 0.18 * Math.sin(cruiser.phase * 2.1));
    cruiser.y += (targetY - cruiser.y) * Math.min(1, dt * 2.0);
    cruiser.y = Math.max(minY, Math.min(maxY, cruiser.y));
  } else {
    // Bank cleanly back toward deep basin anchor
    const bx = cruiser.centerX - cruiser.x;
    const bz = cruiser.centerZ - cruiser.z;
    const bLen = Math.hypot(bx, bz) || 1;
    cruiser.x += (bx / bLen) * cruiser.speed * 0.7 * dt;
    cruiser.z += (bz / bLen) * cruiser.speed * 0.7 * dt;
    cruiser.yaw = Math.atan2(bx, bz);
  }

  return {
    wingAngle: cruiser.kind === 'manta_ray' ? Math.sin(cruiser.phase * 8.5) * 0.34 : 0,
    tailAngle:
      cruiser.kind === 'reef_shark'
        ? Math.sin(cruiser.phase * 11.5) * 0.38
        : Math.sin(cruiser.phase * 6.5) * 0.16,
  };
}

export interface JellyfishSimState {
  x: number;
  y: number;
  z: number;
  baseY: number;
  anchorX: number;
  anchorZ: number;
  phase: number;
  tintIndex: number;
  alive: boolean;
}

export function computeChunkJellyfishCandidates(params: {
  centerX: number;
  centerZ: number;
  chunkSize: number;
  seaLevel: number;
  rand: () => number;
  sampleGroundY: (wx: number, wz: number) => number;
  getOceanFactor: (wx: number, wz: number) => number;
}): Array<{ x: number; y: number; z: number; phase: number; tintIndex: number }> {
  const { centerX, centerZ, chunkSize, seaLevel, rand, sampleGroundY, getOceanFactor } = params;
  const out: Array<{ x: number; y: number; z: number; phase: number; tintIndex: number }> = [];
  for (let attempt = 0; attempt < 16 && out.length < 3; attempt++) {
    const jx = centerX + (rand() - 0.5) * (chunkSize - 12);
    const jz = centerZ + (rand() - 0.5) * (chunkSize - 12);
    const gY = sampleGroundY(jx, jz);
    const depth = seaLevel - gY;
    if (depth < MIN_JELLYFISH_WATER_DEPTH_METERS || getOceanFactor(jx, jz) < 0.12) continue;
    const minY = gY + 1.1;
    const maxY = seaLevel - 0.9;
    const jy = minY < maxY ? minY + (maxY - minY) * (0.35 + rand() * 0.45) : (minY + maxY) * 0.5;
    out.push({
      x: jx,
      y: jy,
      z: jz,
      phase: rand() * Math.PI * 2,
      tintIndex: Math.floor(rand() * JELLYFISH_PALETTE.length),
    });
  }
  return out;
}

export function stepJellyfishSimulation(params: {
  jelly: JellyfishSimState;
  seaLevel: number;
  dt: number;
  sampleGroundY: (wx: number, wz: number) => number;
}): { pulseScaleXZ: number; pulseScaleY: number; swayTilt: number } {
  const { jelly, seaLevel, sampleGroundY } = params;
  if (!jelly.alive) return { pulseScaleXZ: 1, pulseScaleY: 1, swayTilt: 0 };
  const dt = Math.max(0.001, Math.min(0.08, params.dt));
  jelly.phase += dt * 1.9;

  jelly.x = jelly.anchorX + Math.sin(jelly.phase * 0.35) * 1.4;
  jelly.z = jelly.anchorZ + Math.cos(jelly.phase * 0.28) * 1.4;
  const groundY = sampleGroundY(jelly.x, jelly.z);
  const depth = seaLevel - groundY;
  if (depth < 1.6) {
    jelly.alive = false;
    return { pulseScaleXZ: 1, pulseScaleY: 1, swayTilt: 0 };
  }

  const pulse = Math.sin(jelly.phase);
  const minY = groundY + 0.9;
  const maxY = seaLevel - 0.85;
  const targetY = Math.max(minY, Math.min(maxY, jelly.baseY + Math.sin(jelly.phase * 0.55) * 0.85));
  jelly.y = targetY;

  return {
    pulseScaleXZ: 1 + pulse * 0.14,
    pulseScaleY: 1 - pulse * 0.11,
    swayTilt: Math.sin(jelly.phase * 0.65) * 0.14,
  };
}

export interface OceanBubbleStream {
  x: number;
  z: number;
  floorY: number;
  topY: number;
  phase: number;
  speed: number;
}

export function computeChunkBubbleStreamCandidates(params: {
  centerX: number;
  centerZ: number;
  chunkSize: number;
  seaLevel: number;
  rand: () => number;
  sampleGroundY: (wx: number, wz: number) => number;
  getOceanFactor: (wx: number, wz: number) => number;
}): OceanBubbleStream[] {
  const { centerX, centerZ, chunkSize, seaLevel, rand, sampleGroundY, getOceanFactor } = params;
  const out: OceanBubbleStream[] = [];
  for (let i = 0; i < 10 && out.length < 2; i++) {
    const bx = centerX + (rand() - 0.5) * (chunkSize - 12);
    const bz = centerZ + (rand() - 0.5) * (chunkSize - 12);
    const gY = sampleGroundY(bx, bz);
    const depth = seaLevel - gY;
    if (depth < 6.0 || getOceanFactor(bx, bz) < 0.14) continue;
    out.push({
      x: bx,
      z: bz,
      floorY: gY + 0.65,
      topY: seaLevel - 0.35,
      phase: rand() * Math.PI * 2,
      speed: 1.55 + rand() * 0.75,
    });
  }
  return out;
}
