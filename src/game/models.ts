import * as THREE from 'three';
import type { BackSwordPose, PlayerPoseOutput, QuadrupedPoseOutput } from './locomotionAnim';
import type { ProceduralTextureSet } from './textures';
import type { AnimalKind, CaveBeastKind, DungeonRank, HeroId, ItemId } from './types';

export interface ArticulatedLeg {
  upperPivot: THREE.Group;
  lowerPivot?: THREE.Group;
}

export interface HumanoidRig {
  root: THREE.Group;
  pelvisGroup: THREE.Group;
  pelvisBaseY: number;
  bodyGroup: THREE.Group;
  headPivot: THREE.Group;
  capePivot: THREE.Group | null;
  scarfPivot?: THREE.Group | null;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  leftArm: THREE.Group;
  rightArmPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  leftHandMount: THREE.Group;
  rightHandMount: THREE.Group;
  backWeaponMount?: THREE.Group | null;
  backWeaponAlign?: THREE.Group | null;
  swordBackSocket?: THREE.Group | null;
  swordHandSocket?: THREE.Group | null;
  weaponGroup: THREE.Group | null;
  beacon: THREE.Mesh | null;
}

export interface HorseRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  bodyBaseY: number;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  tailPivot: THREE.Group;
  earL: THREE.Group;
  earR: THREE.Group;
  legs: ArticulatedLeg[];
}

export interface AnimalRig {
  root: THREE.Group;
  kind: AnimalKind;
  halfExtent: number;
  baseBodyY: number;
  bodyPivot: THREE.Group;
  neckPivot: THREE.Group | null;
  headPivot: THREE.Group | null;
  tailPivot: THREE.Group | null;
  earPivots: THREE.Group[];
  wingPivots: THREE.Group[];
  legs: ArticulatedLeg[];
}

const _sharedMatCache = new Map<string, THREE.MeshStandardMaterial>();
const _sharedGeoCache = new Map<string, THREE.BufferGeometry>();
const _sharedShadowMatCache = new Map<string, THREE.MeshBasicMaterial>();
let _sharedBuildingWindowMat: THREE.MeshStandardMaterial | null = null;
let _sharedBuildingLanternMat: THREE.MeshStandardMaterial | null = null;

function getSharedBuildingWindowMat(): THREE.MeshStandardMaterial {
  if (!_sharedBuildingWindowMat) {
    _sharedBuildingWindowMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      roughness: 0.72,
    });
    _sharedBuildingWindowMat.userData.shared = true;
    _sharedBuildingWindowMat.userData.dynamicLantern = true;
  }
  return _sharedBuildingWindowMat;
}

function getSharedBuildingLanternMat(): THREE.MeshStandardMaterial {
  if (!_sharedBuildingLanternMat) {
    _sharedBuildingLanternMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xf97316,
      emissiveIntensity: 0.55,
      roughness: 0.72,
    });
    _sharedBuildingLanternMat.userData.shared = true;
    _sharedBuildingLanternMat.userData.dynamicLantern = true;
  }
  return _sharedBuildingLanternMat;
}

export function setSharedBuildingGlowIntensity(windowIntensity: number, lanternIntensity: number): void {
  if (_sharedBuildingWindowMat) {
    _sharedBuildingWindowMat.emissiveIntensity = windowIntensity;
  }
  if (_sharedBuildingLanternMat) {
    _sharedBuildingLanternMat.emissiveIntensity = lanternIntensity;
  }
}
let _treeTextures: {
  barkAlbedo: THREE.Texture;
  barkBump: THREE.Texture;
  leafCluster: THREE.Texture;
  leafBump: THREE.Texture;
} | null = null;

const _treeWindUniforms = {
  uWindTime: { value: 0 },
  uWindStrength: { value: 1.0 },
};

export function updateTreeWind(timeSec: number, windStrength = 1.0): void {
  _treeWindUniforms.uWindTime.value = timeSec;
  _treeWindUniforms.uWindStrength.value = Math.max(0.15, Math.min(3.0, windStrength));
}

let _isMobileTreePerf = false;

function applyLeafWindShader(mat: THREE.MeshStandardMaterial): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = _treeWindUniforms.uWindTime;
    shader.uniforms.uWindStrength = _treeWindUniforms.uWindStrength;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uWindTime;
uniform float uWindStrength;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vec3 _twW = (modelMatrix * vec4(transformed, 1.0)).xyz;
float _twPhase = uWindTime * 1.55 + _twW.x * 0.21 + _twW.z * 0.17;
float _twGust = sin(_twPhase) + 0.42 * sin(_twPhase * 2.27 + _twW.y * 0.85);
float _twTip = smoothstep(1.2, 5.2, transformed.y);
transformed.x += _twGust * 0.095 * uWindStrength * (0.28 + 0.72 * _twTip);
transformed.z += cos(_twPhase * 0.89 + _twW.z * 0.23) * 0.068 * uWindStrength * (0.28 + 0.72 * _twTip);
transformed.y += sin(_twPhase * 1.82 + _twW.x * 0.45) * 0.02 * uWindStrength * _twTip;`,
      );
  };
  mat.customProgramCacheKey = () => 'leaf_wind_sway_v2';
}

export function registerTreeTextures(textures: ProceduralTextureSet, isMobile = false): void {
  _isMobileTreePerf = isMobile;
  _treeTextures = {
    barkAlbedo: textures.barkAlbedo,
    barkBump: textures.barkBump,
    leafCluster: textures.leafCluster,
    leafBump: textures.leafBump,
  };
  for (const [key, mat] of _sharedMatCache.entries()) {
    if (key.startsWith('bark_')) {
      mat.map = textures.barkAlbedo;
      mat.bumpMap = isMobile ? null : textures.barkBump;
      mat.bumpScale = 0.24;
      mat.needsUpdate = true;
    } else if (key.startsWith('leafcard_') || key.startsWith('leafmerged_')) {
      mat.map = textures.leafCluster;
      mat.bumpMap = null;
      mat.alphaTest = 0.36;
      mat.needsUpdate = true;
    } else if (key.startsWith('leafcore_')) {
      mat.map = textures.barkAlbedo;
      mat.bumpMap = isMobile ? null : textures.leafBump;
      mat.bumpScale = 0.14;
      mat.needsUpdate = true;
    }
  }
}

function barkMat(color: number, roughness = 0.94): THREE.MeshStandardMaterial {
  const key = `bark_${color}_${roughness}`;
  let mat = _sharedMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      map: _treeTextures?.barkAlbedo ?? null,
      bumpMap: _isMobileTreePerf ? null : (_treeTextures?.barkBump ?? null),
      bumpScale: 0.22,
    });
    mat.userData.shared = true;
    mat.userData.baseColorHex = color;
    _sharedMatCache.set(key, mat);
  }
  return mat;
}

function leafCardMat(color: number, roughness = 0.8, shadeMul = 1.0): THREE.MeshStandardMaterial {
  const sKey = Math.round(shadeMul * 100);
  const key = `leafcard_${color}_${roughness}_${sKey}`;
  let mat = _sharedMatCache.get(key);
  if (!mat) {
    const shaded = new THREE.Color(color).multiplyScalar(shadeMul);
    mat = new THREE.MeshStandardMaterial({
      color: shaded,
      roughness,
      map: _treeTextures?.leafCluster ?? null,
      bumpMap: null,
      alphaTest: _treeTextures ? 0.36 : 0,
      side: THREE.DoubleSide,
    });
    mat.userData.shared = true;
    mat.userData.baseColorHex = color;
    mat.userData.shadeMul = shadeMul;
    applyLeafWindShader(mat);
    _sharedMatCache.set(key, mat);
  }
  return mat;
}

function getMergedLeafMat(seasonal: boolean): THREE.MeshStandardMaterial {
  const key = seasonal ? 'leafmerged_seasonal' : 'leafmerged_fixed';
  let mat = _sharedMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      vertexColors: true,
      map: _treeTextures?.leafCluster ?? null,
      bumpMap: null,
      alphaTest: _treeTextures ? 0.36 : 0,
      side: THREE.DoubleSide,
    });
    mat.userData.shared = true;
    mat.userData.seasonalLeaf = seasonal;
    applyLeafWindShader(mat);
    _sharedMatCache.set(key, mat);
  }
  return mat;
}

interface TreeMergePart {
  geo: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  color?: THREE.Color;
}

function mergeTreeParts(parts: TreeMergePart[], includeColors: boolean): THREE.BufferGeometry {
  let totalVerts = 0;
  for (let i = 0; i < parts.length; i++) {
    const g = parts[i].geo;
    totalVerts += g.index ? g.index.count : g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = includeColors ? new Float32Array(totalVerts * 3) : null;

  const vPos = new THREE.Vector3();
  const vNorm = new THREE.Vector3();
  const normMat = new THREE.Matrix3();
  let offset = 0;

  for (let p = 0; p < parts.length; p++) {
    const part = parts[p];
    const g = part.geo;
    const posAttr = g.attributes.position;
    const normAttr = g.attributes.normal;
    const uvAttr = g.attributes.uv;
    const idx = g.index;
    const count = idx ? idx.count : posAttr.count;
    normMat.getNormalMatrix(part.matrix);
    const cr = part.color ? part.color.r : 1;
    const cg = part.color ? part.color.g : 1;
    const cb = part.color ? part.color.b : 1;

    for (let i = 0; i < count; i++) {
      const vi = idx ? idx.getX(i) : i;
      vPos.fromBufferAttribute(posAttr, vi).applyMatrix4(part.matrix);
      const o3 = (offset + i) * 3;
      const o2 = (offset + i) * 2;
      positions[o3] = vPos.x;
      positions[o3 + 1] = vPos.y;
      positions[o3 + 2] = vPos.z;

      if (normAttr) {
        vNorm.fromBufferAttribute(normAttr, vi).applyMatrix3(normMat).normalize();
        normals[o3] = vNorm.x;
        normals[o3 + 1] = vNorm.y;
        normals[o3 + 2] = vNorm.z;
      } else {
        normals[o3 + 1] = 1;
      }

      if (uvAttr) {
        uvs[o2] = uvAttr.getX(vi);
        uvs[o2 + 1] = uvAttr.getY(vi);
      }

      if (colors) {
        colors[o3] = cr;
        colors[o3 + 1] = cg;
        colors[o3 + 2] = cb;
      }
    }
    offset += count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) {
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  merged.computeBoundingSphere();
  merged.userData.shared = true;
  return merged;
}

interface MergedTreeTemplate {
  barkGeo: THREE.BufferGeometry;
  barkMat: THREE.MeshStandardMaterial;
  leafGeo: THREE.BufferGeometry | null;
  leafMat: THREE.MeshStandardMaterial | null;
}

const _mergedTreeCache = new Map<string, MergedTreeTemplate>();

function addLeafClusterShell(
  tree: THREE.Group,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  color: number,
  count: number,
  flattenY = 0.78,
  _castShadow = true,
  tintScale = 1.0,
): void {
  const cardGeo = sharedGeo('leaf_card_plane', () => new THREE.PlaneGeometry(1.55, 1.55));
  // Three-tier fake volumetric canopy shading (dark interior/underneath -> mid -> sunlit outer crown)
  const innerMat = leafCardMat(color, 0.88, 0.56 * tintScale);
  const midMat = leafCardMat(color, 0.8, 0.84 * tintScale);
  const brightMat = leafCardMat(color, 0.72, 1.12 * tintScale);

  // Dense shadowed inner core cards replacing opaque sphere/cone blobs
  const innerCount = Math.max(4, Math.floor(count * 0.45));
  for (let i = 0; i < innerCount; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / innerCount);
    const theta = i * 2.3999632 + cx * 2.3 + cz * 1.4;
    const r = radius * 0.36;
    const card = new THREE.Mesh(cardGeo, innerMat);
    card.position.set(
      cx + Math.sin(phi) * Math.cos(theta) * r,
      cy + Math.cos(phi) * r * flattenY - radius * 0.08,
      cz + Math.sin(phi) * Math.sin(theta) * r,
    );
    const s = 0.92 + radius * 0.42;
    card.scale.set(s, s, s);
    card.rotation.set(
      Math.cos(theta) * 0.6 + (phi - Math.PI * 0.5) * 0.5,
      theta + 0.7,
      ((i * 17) % 9) * 0.14 - 0.56,
    );
    card.castShadow = false;
    tree.add(card);
  }

  for (let i = 0; i < count; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
    const theta = i * 2.3999632 + cx * 1.7 + cz * 0.9; // golden-angle distribution
    const r = radius * (0.68 + ((i * 37) % 11) * 0.035);
    const lx = cx + Math.sin(phi) * Math.cos(theta) * r;
    const ly = cy + Math.cos(phi) * r * flattenY;
    const lz = cz + Math.sin(phi) * Math.sin(theta) * r;

    const normY = (ly - cy) / Math.max(0.25, radius * flattenY);
    const mat = normY < -0.22 ? innerMat : normY > 0.22 ? brightMat : midMat;
    const card = new THREE.Mesh(cardGeo, mat);
    card.position.set(lx, ly, lz);
    const s = 0.84 + radius * 0.38 + ((i * 13) % 7) * 0.06;
    card.scale.set(s, s, s);
    card.rotation.set(
      Math.sin(theta) * 0.58 + (phi - Math.PI * 0.5) * 0.48,
      theta + (i % 2 === 0 ? 0.45 : -0.45),
      ((i * 19) % 10) * 0.12 - 0.6,
    );
    card.castShadow = false;
    tree.add(card);
  }
}

function addBranchingTrunkBase(
  tree: THREE.Group,
  bMat: THREE.MeshStandardMaterial,
  baseRadius: number,
  midRadius: number,
  height: number,
  leanZ: number,
  leanX: number,
  castShadow: boolean,
  rootCount = 3,
): void {
  const segH = height * 0.56;
  const lower = new THREE.Mesh(
    sharedGeo(`trunk_l_${baseRadius.toFixed(2)}_${midRadius.toFixed(2)}_${segH.toFixed(2)}`, () =>
      new THREE.CylinderGeometry(midRadius, baseRadius, segH, 7),
    ),
    bMat,
  );
  lower.position.y = segH * 0.5 - 0.06;
  lower.rotation.set(leanX * 0.6, 0, leanZ * 0.6);
  lower.castShadow = castShadow;
  tree.add(lower);

  const upperH = height * 0.52;
  const upperTopR = midRadius * 0.68;
  const upper = new THREE.Mesh(
    sharedGeo(`trunk_u_${midRadius.toFixed(2)}_${upperTopR.toFixed(2)}_${upperH.toFixed(2)}`, () =>
      new THREE.CylinderGeometry(upperTopR, midRadius * 1.03, upperH, 6),
    ),
    bMat,
  );
  upper.position.set(-Math.sin(leanZ * 0.6) * segH * 0.44, segH - 0.14 + upperH * 0.46, Math.sin(leanX * 0.6) * segH * 0.44);
  upper.rotation.set(leanX, 0.4, leanZ);
  upper.castShadow = castShadow;
  tree.add(upper);

  // Flared surface roots anchored into terrain
  const rootGeo = sharedGeo('tree_root_spur', () => new THREE.CylinderGeometry(0.08, 0.2, 0.85, 5));
  for (let i = 0; i < rootCount; i++) {
    const ang = (i / rootCount) * Math.PI * 2 + 0.35;
    const spur = new THREE.Mesh(rootGeo, bMat);
    const out = baseRadius * 0.92;
    spur.position.set(Math.cos(ang) * out, 0.18, Math.sin(ang) * out);
    spur.rotation.order = 'YXZ';
    spur.rotation.y = -ang + Math.PI * 0.5;
    spur.rotation.x = 0.86;
    spur.scale.set(0.9 + (i % 2) * 0.2, 0.85 + baseRadius * 0.65, 1.0);
    tree.add(spur);
  }
}

function addBranchSegment(
  tree: THREE.Group,
  bMat: THREE.MeshStandardMaterial,
  x: number,
  y: number,
  z: number,
  rx: number,
  rz: number,
  len: number,
  rTop: number,
  rBot: number,
  castShadow: boolean,
): void {
  const b = new THREE.Mesh(
    sharedGeo(`br_${rTop.toFixed(2)}_${rBot.toFixed(2)}_${len.toFixed(2)}`, () =>
      new THREE.CylinderGeometry(rTop, rBot, len, 5),
    ),
    bMat,
  );
  b.position.set(x, y, z);
  b.rotation.set(rx, 0, rz);
  b.castShadow = castShadow;
  tree.add(b);
}

function sharedGeo<T extends THREE.BufferGeometry>(key: string, create: () => T): T {
  let geo = _sharedGeoCache.get(key) as T | undefined;
  if (!geo) {
    geo = create();
    geo.userData.shared = true;
    _sharedGeoCache.set(key, geo);
  }
  return geo;
}

function makeContactShadow(tex: THREE.Texture, radius: number): THREE.Mesh {
  let mat = _sharedShadowMatCache.get(tex.uuid);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    mat.userData.shared = true;
    _sharedShadowMatCache.set(tex.uuid, mat);
  }
  const geo = sharedGeo(`shadow_${radius}`, () => new THREE.PlaneGeometry(radius * 2, radius * 2));
  const plane = new THREE.Mesh(geo, mat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.03;
  return plane;
}

export interface HumanoidOptions {
  shirtColor: number;
  pantsColor: number;
  skinColor: number;
  hairColor?: number;
  scale?: number;
  hasCape?: boolean;
  hasSword?: boolean;
  hasStaff?: boolean;
  skipDefaultWeapon?: boolean;
  manhwaHero?: boolean;
  markerColor?: number | null;
  castShadow?: boolean;
  contactShadowTex: THREE.Texture;
}

export function createHumanoidRig({
  shirtColor,
  pantsColor,
  skinColor,
  hairColor = 0x291d14,
  scale = 1,
  hasCape = false,
  hasSword = false,
  hasStaff = false,
  skipDefaultWeapon = false,
  manhwaHero = false,
  markerColor = null,
  castShadow = true,
  contactShadowTex,
}: HumanoidOptions): HumanoidRig {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  root.add(makeContactShadow(contactShadowTex, 0.78));

  // Pelvis/Hip center at y = 0.72; upper torso & legs articulate around this center of gravity
  const pelvisBaseY = 0.72;
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.y = pelvisBaseY;
  root.add(pelvisGroup);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.24; // resting center of torso at y = 0.96
  pelvisGroup.add(bodyGroup);

  const tunicMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.86, metalness: 0.0 });
  const armorTrimMat = new THREE.MeshStandardMaterial({
    color: manhwaHero ? 0x64748b : hasSword ? 0x94a3b8 : 0x78350f,
    roughness: hasSword || manhwaHero ? 0.52 : 0.74,
    metalness: hasSword || manhwaHero ? 0.4 : 0.08,
  });
  const leatherStrapMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.88, metalness: 0.0 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.84, metalness: 0.0 });
  const crimsonDarkMat = new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.88, metalness: 0.0 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.74, 0.34), tunicMat);
  torso.castShadow = castShadow;
  bodyGroup.add(torso);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.12, 0.38), manhwaHero ? leatherStrapMat : armorTrimMat);
  belt.position.y = -0.28;
  bodyGroup.add(belt);

  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.11, 0.07),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.86, roughness: 0.2 }),
  );
  buckle.position.set(0, -0.28, 0.19);
  bodyGroup.add(buckle);

  const collar = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, manhwaHero ? 0.13 : 0.14, 0.37),
    armorTrimMat,
  );
  collar.position.y = manhwaHero ? 0.3 : 0.32;
  bodyGroup.add(collar);

  let scarfPivot: THREE.Group | null = null;
  if (manhwaHero) {
    const collarPiping = new THREE.Mesh(new THREE.BoxGeometry(0.67, 0.032, 0.39), crimsonMat);
    collarPiping.position.y = 0.365;
    bodyGroup.add(collarPiping);

    // Layered armored traveling coat lapels, diagonal hunter strap, crimson waist sash & flared coat tails
    const coatLiningMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.14 });
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.54, 0.07), coatLiningMat);
      lapel.position.set(side * 0.21, 0.06, 0.17);
      lapel.rotation.z = side * -0.14;
      bodyGroup.add(lapel);

      const hipCoatFlap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.38), tunicMat);
      hipCoatFlap.position.set(side * 0.33, -0.44, -0.02);
      hipCoatFlap.rotation.z = side * 0.16;
      hipCoatFlap.castShadow = castShadow;
      bodyGroup.add(hipCoatFlap);

      const flapTrim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.54, 0.06), crimsonMat);
      flapTrim.position.set(side * 0.35, -0.44, 0.15);
      flapTrim.rotation.z = side * 0.16;
      bodyGroup.add(flapTrim);
    }

    const backCoatTail = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.54, 0.07), tunicMat);
    backCoatTail.position.set(0, -0.46, -0.19);
    backCoatTail.rotation.x = 0.16;
    backCoatTail.castShadow = castShadow;
    bodyGroup.add(backCoatTail);

    // Diagonal leather chest bandolier + secondary hip belt
    const bandolier = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.86, 0.39), leatherStrapMat);
    bandolier.position.set(0, 0.02, 0.01);
    bandolier.rotation.z = -0.68;
    const strapClasp = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.065, 0),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.75, metalness: 0.6, roughness: 0.25 }),
    );
    strapClasp.position.set(-0.08, 0.12, 0.21);
    const hipStrap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.07, 0.39), leatherStrapMat);
    hipStrap.position.set(0, -0.17, 0);
    hipStrap.rotation.z = 0.09;
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.4), crimsonMat);
    sash.position.y = -0.35;
    bodyGroup.add(bandolier, strapClasp, hipStrap, sash);

    // Distinct neck scarf cleanly separated above the armored coat collar
    const neckWrap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.11, 0.46), crimsonMat);
    neckWrap.position.set(0, 0.425, 0.01);
    const scarfKnot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.1), crimsonDarkMat);
    scarfKnot.position.set(-0.04, 0.4, 0.22);
    scarfKnot.rotation.z = 0.12;
    bodyGroup.add(neckWrap, scarfKnot);

    scarfPivot = new THREE.Group();
    scarfPivot.position.set(0.06, 0.43, -0.22);
    const scarfTailMain = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.78, 0.048), crimsonMat);
    scarfTailMain.position.set(0.04, -0.35, -0.02);
    scarfTailMain.rotation.z = -0.1;
    scarfTailMain.castShadow = castShadow;
    const scarfTailSub = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.56, 0.042), crimsonDarkMat);
    scarfTailSub.position.set(-0.1, -0.26, -0.04);
    scarfTailSub.rotation.z = 0.16;
    scarfPivot.add(scarfTailMain, scarfTailSub);
    scarfPivot.rotation.x = 0.2;
    bodyGroup.add(scarfPivot);
  }

  let capePivot: THREE.Group | null = null;
  if (hasCape) {
    capePivot = new THREE.Group();
    capePivot.position.set(0, 0.3, -0.2);
    if (manhwaHero) {
      // Shoulder mantle + tattered multi-strip crimson hunter cape
      const mantle = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.22), crimsonDarkMat);
      mantle.position.set(0, 0.02, 0.03);
      const capeMain = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.065), crimsonMat);
      capeMain.position.set(0, -0.37, -0.02);
      capeMain.castShadow = castShadow;
      const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.36, 0.055), crimsonDarkMat);
      stripL.position.set(-0.24, -0.82, -0.025);
      stripL.rotation.z = 0.09;
      const stripC = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.055), crimsonMat);
      stripC.position.set(0.02, -0.86, -0.02);
      stripC.rotation.z = -0.04;
      const stripR = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.3, 0.055), crimsonDarkMat);
      stripR.position.set(0.25, -0.78, -0.025);
      stripR.rotation.z = -0.11;
      capePivot.add(mantle, capeMain, stripL, stripC, stripR);
    } else {
      const cape = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.88, 0.07),
        crimsonMat,
      );
      cape.position.set(0, -0.42, -0.02);
      cape.castShadow = castShadow;
      capePivot.add(cape);
    }
    capePivot.rotation.x = 0.14;
    bodyGroup.add(capePivot);
  }

  // Explicit back-carry socket (hilt up over right shoulder, blade sweeping diagonally down-left, Z=-0.40 clears cape)
  const swordBackSocket = new THREE.Group();
  swordBackSocket.name = 'swordBackSocket';
  swordBackSocket.position.set(-0.02, 0.14, -0.4);
  swordBackSocket.rotation.order = 'YXZ';
  swordBackSocket.rotation.set(0.08, 0.18, 0.62);

  const backWeaponMount = swordBackSocket;
  const backWeaponAlign = new THREE.Group();
  backWeaponAlign.name = 'swordBackAlign';
  backWeaponAlign.rotation.x = Math.PI / 2;
  backWeaponAlign.position.set(0, 0.5, 0);
  swordBackSocket.add(backWeaponAlign);

  if (manhwaHero) {
    // Sleek open-top leather back scabbard frog & brass harness collars (leaves glowing rune blade visible)
    const frogStrap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.1), leatherStrapMat);
    frogStrap.position.set(0, 0.1, 0);
    frogStrap.castShadow = castShadow;
    const throatBand = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.06, 0.12), armorTrimMat);
    throatBand.position.set(0, 0.28, 0);
    const lowerRing = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.05, 0.11),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.26 }),
    );
    lowerRing.position.set(0, -0.08, 0);
    swordBackSocket.add(frogStrap, throatBand, lowerRing);
  }
  bodyGroup.add(swordBackSocket);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.4, 0);
  bodyGroup.add(headPivot);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.44, 0.44),
    new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.68 }),
  );
  head.position.y = 0.24;
  head.castShadow = castShadow;
  headPivot.add(head);

  const hairMat = new THREE.MeshStandardMaterial({ color: manhwaHero ? 0x181826 : hairColor, roughness: 0.84 });
  const hair = new THREE.Mesh(
    new THREE.BoxGeometry(0.49, manhwaHero ? 0.16 : 0.19, 0.49),
    hairMat,
  );
  hair.position.set(0, manhwaHero ? 0.45 : 0.44, -0.02);
  headPivot.add(hair);

  if (manhwaHero) {
    // Crisp anime hunter eyes with subtle brow & glint, framed by layered windswept hair
    const browMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
    const eyeIrisMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    for (const side of [-1, 1]) {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.018, 0.015), browMat);
      brow.position.set(side * 0.105, 0.282, 0.225);
      brow.rotation.z = side * 0.12;
      const eyeSocket = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.044, 0.02), browMat);
      eyeSocket.position.set(side * 0.105, 0.242, 0.22);
      const iris = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.034, 0.015), eyeIrisMat);
      iris.position.set(side * 0.102, 0.238, 0.226);
      const glint = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.015, 0.01), glintMat);
      glint.position.set(side * 0.09, 0.246, 0.232);
      const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.15), hairMat);
      sideburn.position.set(side * 0.228, 0.29, 0.085);
      sideburn.rotation.x = 0.08;
      headPivot.add(brow, eyeSocket, iris, glint, sideburn);
    }
    const hairline = new THREE.Mesh(new THREE.BoxGeometry(0.485, 0.068, 0.05), hairMat);
    hairline.position.set(0, 0.392, 0.214);
    const crownCrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.32), hairMat);
    crownCrest.position.set(-0.04, 0.53, -0.02);
    crownCrest.rotation.z = 0.14;
    const bangCenter = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.115, 0.045), hairMat);
    bangCenter.position.set(0.008, 0.348, 0.225);
    bangCenter.rotation.z = -0.15;
    const bangSideL = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.11, 0.042), hairMat);
    bangSideL.position.set(0.185, 0.335, 0.218);
    bangSideL.rotation.z = 0.12;
    const bangSideR = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.11, 0.042), hairMat);
    bangSideR.position.set(-0.185, 0.335, 0.218);
    bangSideR.rotation.z = -0.12;
    const backLockC = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.12), hairMat);
    backLockC.position.set(0, 0.25, -0.235);
    backLockC.rotation.x = 0.18;
    const backLockL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.11), hairMat);
    backLockL.position.set(0.16, 0.27, -0.22);
    backLockL.rotation.set(0.16, 0, -0.18);
    const backLockR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.11), hairMat);
    backLockR.position.set(-0.16, 0.27, -0.22);
    backLockR.rotation.set(0.16, 0, 0.18);
    headPivot.add(hairline, crownCrest, bangCenter, bangSideL, bangSideR, backLockC, backLockL, backLockR);
  }

  const legMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.86 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.55, metalness: 0.1 });

  const makeLeg = (xOff: number): { hipPivot: THREE.Group; kneePivot: THREE.Group } => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(xOff, -0.06, 0); // 0.72 - 0.06 = 0.66 world Y

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.24), legMat);
    thigh.position.y = -0.17;
    thigh.castShadow = castShadow;

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.32, 0);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.22), legMat);
    shin.position.y = -0.1;
    shin.castShadow = castShadow;

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.28), bootMat);
    boot.position.set(0, -0.26, 0.02);
    boot.castShadow = castShadow;

    kneePivot.add(shin, boot);
    hipPivot.add(thigh, kneePivot);
    return { hipPivot, kneePivot };
  };

  const leftLegParts = makeLeg(0.16);
  const rightLegParts = makeLeg(-0.16);
  const leftLeg = leftLegParts.hipPivot;
  const rightLeg = rightLegParts.hipPivot;
  const leftKneePivot = leftLegParts.kneePivot;
  const rightKneePivot = rightLegParts.kneePivot;
  pelvisGroup.add(leftLeg, rightLeg);

  const armMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.74 });
  const handMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.68 });

  const makeArm = (
    xOff: number,
    mountZ: number,
  ): { shoulderPivot: THREE.Group; elbowPivot: THREE.Group; handMount: THREE.Group } => {
    const shoulderPivot = new THREE.Group();
    // Parented inside bodyGroup so arms stay locked to torso pitch/roll/twist
    shoulderPivot.position.set(xOff, 0.3, 0);

    if (manhwaHero) {
      const sideSign = xOff >= 0 ? 1 : -1;
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.3), armorTrimMat);
      pauldron.position.set(sideSign * 0.035, 0.04, 0);
      pauldron.rotation.z = sideSign * -0.24;
      pauldron.castShadow = castShadow;
      const pauldronCap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.24), armorTrimMat);
      pauldronCap.position.set(sideSign * 0.02, 0.11, 0);
      pauldronCap.rotation.z = sideSign * -0.2;
      const pauldronTrim = new THREE.Mesh(new THREE.BoxGeometry(0.315, 0.045, 0.315), crimsonMat);
      pauldronTrim.position.set(sideSign * 0.04, -0.025, 0);
      pauldronTrim.rotation.z = sideSign * -0.24;
      shoulderPivot.add(pauldron, pauldronCap, pauldronTrim);
    }

    const upperSleeve = new THREE.Mesh(
      new THREE.BoxGeometry(manhwaHero ? 0.185 : 0.2, 0.26, manhwaHero ? 0.205 : 0.22),
      armMat,
    );
    upperSleeve.position.y = -0.13;
    upperSleeve.castShadow = castShadow;

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.26, 0);

    const lowerSleeve = new THREE.Mesh(
      new THREE.BoxGeometry(manhwaHero ? 0.175 : 0.18, 0.22, manhwaHero ? 0.195 : 0.2),
      manhwaHero ? leatherStrapMat : armMat,
    );
    lowerSleeve.position.y = -0.1;
    lowerSleeve.castShadow = castShadow;

    if (manhwaHero) {
      const wristBracer = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.06, 0.21), armorTrimMat);
      wristBracer.position.y = -0.165;
      elbowPivot.add(wristBracer);
    }

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.155, 0.155), handMat);
    hand.position.y = -0.24;

    const handMount = new THREE.Group();
    handMount.position.set(0, -0.24, mountZ);

    elbowPivot.add(lowerSleeve, hand, handMount);
    shoulderPivot.add(upperSleeve, elbowPivot);
    bodyGroup.add(shoulderPivot);
    return { shoulderPivot, elbowPivot, handMount };
  };

  const leftArmParts = makeArm(0.42, 0.14);
  const rightArmParts = makeArm(-0.42, 0.15);
  const leftArm = leftArmParts.shoulderPivot;
  const rightArmPivot = rightArmParts.shoulderPivot;
  const leftElbowPivot = leftArmParts.elbowPivot;
  const rightElbowPivot = rightArmParts.elbowPivot;
  const leftHandMount = leftArmParts.handMount;
  const rightHandMount = rightArmParts.handMount;

  // Explicit palm-grip socket on right hand/wrist for drawn sword swaps
  const swordHandSocket = new THREE.Group();
  swordHandSocket.name = 'swordHandSocket';
  swordHandSocket.position.set(0, -0.02, 0.02);
  rightHandMount.add(swordHandSocket);

  let weaponGroup: THREE.Group | null = null;
  if (hasSword && !manhwaHero && !skipDefaultWeapon) {
    weaponGroup = new THREE.Group();

    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.04, 0.28, 8),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.82 }),
    );
    grip.rotation.x = Math.PI / 2;

    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.07, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.24 }),
    );
    guard.position.z = 0.14;

    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.14, 1.22),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.2 }),
    );
    blade.position.z = 0.76;

    weaponGroup.add(grip, guard, blade);
    rightHandMount.add(weaponGroup);
  } else if (hasStaff) {
    weaponGroup = new THREE.Group();

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.048, 1.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }),
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.38;

    const tip = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.03, 6, 12, Math.PI * 1.4),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.65, roughness: 0.35 }),
    );
    tip.position.set(0, 0.08, 1.28);

    weaponGroup.add(shaft, tip);
    rightHandMount.add(weaponGroup);
  }

  let beacon: THREE.Mesh | null = null;
  if (markerColor !== null) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.66, 0.82, 24),
      new THREE.MeshBasicMaterial({ color: markerColor, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    root.add(ring);

    beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: markerColor }),
    );
    beacon.position.y = 2.42;
    root.add(beacon);
  }

  return {
    root,
    pelvisGroup,
    pelvisBaseY,
    bodyGroup,
    headPivot,
    capePivot,
    scarfPivot,
    leftLeg,
    rightLeg,
    leftKneePivot,
    rightKneePivot,
    leftArm,
    rightArmPivot,
    leftElbowPivot,
    rightElbowPivot,
    leftHandMount,
    rightHandMount,
    backWeaponMount,
    backWeaponAlign,
    swordBackSocket,
    swordHandSocket,
    weaponGroup,
    beacon,
  };
}

interface SharedSwordAssets {
  bladeLen: number;
  bladeWidth: number;
  gripGeo: THREE.BufferGeometry;
  wrapRingGeo: THREE.BufferGeometry;
  pommelGeo: THREE.BufferGeometry;
  pommelGemGeo: THREE.BufferGeometry;
  guardCenterGeo: THREE.BufferGeometry;
  guardWingGeo: THREE.BufferGeometry;
  quillonTipGeo: THREE.BufferGeometry;
  ricassoGeo: THREE.BufferGeometry;
  guardCoreGeo: THREE.BufferGeometry;
  bladeGeo: THREE.BufferGeometry;
  fullerGeo: THREE.BufferGeometry;
  runeEdgeGeo: THREE.BufferGeometry;
  bladeMat: THREE.MeshStandardMaterial;
  fullerMat: THREE.MeshStandardMaterial;
  runeMat: THREE.MeshStandardMaterial;
  guardMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  wrapMat: THREE.MeshStandardMaterial;
}

const _sharedSwordAssetsCache = new Map<string, SharedSwordAssets>();
let _sharedSwordGripGeo: THREE.BufferGeometry | null = null;
let _sharedSwordWrapRingGeo: THREE.BufferGeometry | null = null;
let _sharedSwordPommelGeo: THREE.BufferGeometry | null = null;
let _sharedSwordPommelGemGeo: THREE.BufferGeometry | null = null;
let _sharedSwordGuardCenterGeo: THREE.BufferGeometry | null = null;
let _sharedSwordGuardWingGeo: THREE.BufferGeometry | null = null;
let _sharedSwordQuillonTipGeo: THREE.BufferGeometry | null = null;
let _sharedSwordRicassoGeo: THREE.BufferGeometry | null = null;
let _sharedSwordGuardCoreGeo: THREE.BufferGeometry | null = null;
let _sharedSwordTrimMat: THREE.MeshStandardMaterial | null = null;

function markShared<T extends THREE.BufferGeometry | THREE.Material>(asset: T): T {
  asset.userData.shared = true;
  return asset;
}

/** Builds a lightweight double-bevel tapered sword blade along +Z starting at z=0. */
function buildTaperedBevelBladeGeo(len: number, halfWidth: number, halfThick: number): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const s1 = len * 0.14;
  const s2 = len * 0.78;
  const w0 = halfWidth * 1.06;
  const w1 = halfWidth;
  const w2 = halfWidth * 0.74;
  const t0 = halfThick;
  const t1 = halfThick * 0.88;
  const t2 = halfThick * 0.62;
  const tipZ = len + 0.18;

  // 4-point diamond cross-section rings: Right(+X), Top(+Y), Left(-X), Bottom(-Y)
  const rings = [
    [w0, 0, 0, 0, t0, 0, -w0, 0, 0, 0, -t0, 0],
    [w1, 0, s1, 0, t1, s1, -w1, 0, s1, 0, -t1, s1],
    [w2, 0, s2, 0, t2, s2, -w2, 0, s2, 0, -t2, s2],
  ];
  const positions: number[] = [];
  const pushTri = (a: number[], b: number[], c: number[]) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const pt = (r: number[], i: number) => [r[i * 3], r[i * 3 + 1], r[i * 3 + 2]];

  for (let ri = 0; ri < rings.length - 1; ri++) {
    const rA = rings[ri];
    const rB = rings[ri + 1];
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      pushTri(pt(rA, k), pt(rB, k), pt(rB, k2));
      pushTri(pt(rA, k), pt(rB, k2), pt(rA, k2));
    }
  }
  const tip = [0, 0, tipZ];
  const last = rings[rings.length - 1];
  for (let k = 0; k < 4; k++) {
    const k2 = (k + 1) % 4;
    pushTri(pt(last, k), tip, pt(last, k2));
  }
  // Base cap
  const base = rings[0];
  pushTri(pt(base, 0), pt(base, 2), pt(base, 1));
  pushTri(pt(base, 0), pt(base, 3), pt(base, 2));

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return markShared(geo);
}

function getSharedSwordAssets(itemId: ItemId): SharedSwordAssets {
  const existing = _sharedSwordAssetsCache.get(itemId);
  if (existing) return existing;

  const isDragon = itemId === 'dragonblade';
  const isRune = itemId === 'runeblade';
  const isGreatsword = itemId === 'ironGreatsword';
  const bladeLen = itemId === 'weapon' ? 1.24 : isDragon ? 1.48 : 1.38;
  const bladeWidth = isDragon || isGreatsword ? 0.145 : 0.118;
  const bladeHex = isDragon ? 0xf59e0b : isRune ? 0x38bdf8 : isGreatsword ? 0xf8fafc : 0xe2e8f0;
  const runeHex = isDragon ? 0xff4500 : isRune ? 0x7dd3fc : isGreatsword ? 0xfbbf24 : 0x60a5fa;
  const guardHex = isDragon ? 0xb45309 : isRune ? 0x4f46e5 : 0xd97706;
  const wrapHex = isDragon ? 0x7f1d1d : isRune ? 0x1e1b4b : 0x451a03;

  if (!_sharedSwordGripGeo) _sharedSwordGripGeo = markShared(new THREE.CylinderGeometry(0.036, 0.042, 0.28, 8));
  if (!_sharedSwordWrapRingGeo) _sharedSwordWrapRingGeo = markShared(new THREE.TorusGeometry(0.042, 0.012, 6, 10));
  if (!_sharedSwordPommelGeo) _sharedSwordPommelGeo = markShared(new THREE.OctahedronGeometry(0.072, 0));
  if (!_sharedSwordPommelGemGeo) _sharedSwordPommelGemGeo = markShared(new THREE.OctahedronGeometry(0.04, 0));
  if (!_sharedSwordGuardCenterGeo) _sharedSwordGuardCenterGeo = markShared(new THREE.BoxGeometry(0.36, 0.072, 0.095));
  if (!_sharedSwordGuardWingGeo) _sharedSwordGuardWingGeo = markShared(new THREE.BoxGeometry(0.15, 0.056, 0.068));
  if (!_sharedSwordQuillonTipGeo) _sharedSwordQuillonTipGeo = markShared(new THREE.ConeGeometry(0.034, 0.09, 4));
  if (!_sharedSwordRicassoGeo) _sharedSwordRicassoGeo = markShared(new THREE.BoxGeometry(0.15, 0.064, 0.08));
  if (!_sharedSwordGuardCoreGeo) _sharedSwordGuardCoreGeo = markShared(new THREE.OctahedronGeometry(0.058, 0));
  if (!_sharedSwordTrimMat) {
    _sharedSwordTrimMat = markShared(
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.78, roughness: 0.26 }),
    );
  }

  const assets: SharedSwordAssets = {
    bladeLen,
    bladeWidth,
    gripGeo: _sharedSwordGripGeo,
    wrapRingGeo: _sharedSwordWrapRingGeo,
    pommelGeo: _sharedSwordPommelGeo,
    pommelGemGeo: _sharedSwordPommelGemGeo,
    guardCenterGeo: _sharedSwordGuardCenterGeo,
    guardWingGeo: _sharedSwordGuardWingGeo,
    quillonTipGeo: _sharedSwordQuillonTipGeo,
    ricassoGeo: _sharedSwordRicassoGeo,
    guardCoreGeo: _sharedSwordGuardCoreGeo,
    bladeGeo: buildTaperedBevelBladeGeo(bladeLen, bladeWidth * 0.62, 0.042),
    fullerGeo: markShared(new THREE.BoxGeometry(bladeWidth * 0.22, 0.09, bladeLen * 0.68)),
    runeEdgeGeo: markShared(new THREE.BoxGeometry(0.016, 0.028, bladeLen * 0.66)),
    bladeMat: markShared(
      new THREE.MeshStandardMaterial({
        color: bladeHex,
        metalness: 0.9,
        roughness: 0.16,
        flatShading: true,
        emissive: isDragon ? 0x9a3412 : isRune ? 0x0284c7 : 0x000000,
        emissiveIntensity: isRune || isDragon ? 0.42 : 0,
      }),
    ),
    fullerMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.95,
        roughness: 0.1,
        emissive: runeHex,
        emissiveIntensity: isRune || isDragon ? 0.65 : 0.28,
      }),
    ),
    runeMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: runeHex,
        emissiveIntensity: isRune || isDragon ? 1.8 : isGreatsword ? 0.95 : 0.65,
        roughness: 0.15,
      }),
    ),
    guardMat: markShared(
      new THREE.MeshStandardMaterial({ color: guardHex, metalness: 0.86, roughness: 0.22 }),
    ),
    trimMat: _sharedSwordTrimMat,
    wrapMat: markShared(new THREE.MeshStandardMaterial({ color: wrapHex, roughness: 0.85 })),
  };
  _sharedSwordAssetsCache.set(itemId, assets);
  return assets;
}

export function createHeldItemMesh(itemId: ItemId | null, hero: HeroId = 'moksh'): THREE.Group | null {
  if (!itemId) return null;
  const g = new THREE.Group();

  // Pickaxes
  if (itemId === 'starterPickaxe' || itemId === 'ironPickaxe' || itemId === 'mythrilPickaxe') {
    const headColor = itemId === 'mythrilPickaxe' ? 0x06b6d4 : itemId === 'ironPickaxe' ? 0xcbd5e1 : 0x78716c;
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.034, 0.72, 6),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }),
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 0.24;
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.09, 0.12),
      new THREE.MeshStandardMaterial({
        color: headColor,
        metalness: itemId === 'starterPickaxe' ? 0.25 : 0.75,
        roughness: 0.3,
        emissive: itemId === 'mythrilPickaxe' ? 0x0891b2 : 0x000000,
        emissiveIntensity: itemId === 'mythrilPickaxe' ? 0.35 : 0,
      }),
    );
    head.position.z = 0.56;
    g.add(handle, head);
    return g;
  }

  // Swords: multi-part tapered bevel blade silhouette reusing shared geometries/materials
  if (
    itemId === 'weapon' ||
    itemId === 'ironGreatsword' ||
    itemId === 'runeblade' ||
    itemId === 'dragonblade'
  ) {
    void hero;
    const assets = getSharedSwordAssets(itemId);
    g.name = `sword_${itemId}`;

    // Wrapped leather hilt + brass grip bands
    const grip = new THREE.Mesh(assets.gripGeo, assets.wrapMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.z = 0.025;
    g.add(grip);

    for (const wz of [-0.045, 0.025, 0.095]) {
      const wrapRing = new THREE.Mesh(assets.wrapRingGeo, assets.trimMat);
      wrapRing.position.z = wz;
      g.add(wrapRing);
    }

    // Balanced faceted pommel & glowing stone
    const pommel = new THREE.Mesh(assets.pommelGeo, assets.guardMat);
    pommel.scale.set(1.0, 0.85, 1.18);
    pommel.position.z = -0.145;
    const pommelGem = new THREE.Mesh(assets.pommelGemGeo, assets.runeMat);
    pommelGem.position.z = -0.19;
    g.add(pommel, pommelGem);

    // Distinct winged crossguard with swept quillon tips & rune core
    const guard = new THREE.Mesh(assets.guardCenterGeo, assets.guardMat);
    guard.position.z = 0.175;
    const collar = new THREE.Mesh(assets.ricassoGeo, assets.trimMat);
    collar.position.z = 0.225;
    g.add(guard, collar);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(assets.guardWingGeo, assets.guardMat);
      wing.position.set(side * 0.205, 0, 0.215);
      wing.rotation.y = side * -0.44;
      const quillonTip = new THREE.Mesh(assets.quillonTipGeo, assets.trimMat);
      quillonTip.position.set(side * 0.275, 0, 0.265);
      quillonTip.rotation.y = side * -0.44;
      quillonTip.rotation.x = Math.PI / 2;
      g.add(wing, quillonTip);
    }
    const guardCore = new THREE.Mesh(assets.guardCoreGeo, assets.runeMat);
    guardCore.position.set(0, 0.02, 0.185);
    g.add(guardCore);

    // Tapered double-bevel blade body (diamond/hex cross-section tapering toward point)
    const blade = new THREE.Mesh(assets.bladeGeo, assets.bladeMat);
    blade.position.z = 0.205;
    g.add(blade);

    // Polished central fuller ridge highlight + twin glowing rune edge inlays
    const fuller = new THREE.Mesh(assets.fullerGeo, assets.fullerMat);
    fuller.position.z = 0.25 + assets.bladeLen * 0.4;
    g.add(fuller);

    for (const side of [-1, 1]) {
      const runeEdge = new THREE.Mesh(assets.runeEdgeGeo, assets.runeMat);
      runeEdge.position.set(side * (assets.bladeWidth * 0.34), 0, 0.26 + assets.bladeLen * 0.42);
      g.add(runeEdge);
    }

    g.rotation.x = -0.06;
    return g;
  }

  // Torch
  if (itemId === 'torchKit') {
    const stick = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.56, 0.09),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 }),
    );
    stick.position.set(0, 0.16, 0.18);
    stick.rotation.x = 0.35;
    const flame = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.16, 0.14),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf97316,
        emissiveIntensity: 1.5,
      }),
    );
    flame.position.set(0, 0.44, 0.28);
    g.add(stick, flame);
    return g;
  }

  // Shield
  if (itemId === 'wardenShield') {
    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.52, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.3 }),
    );
    shield.position.set(0, 0.02, 0.18);
    g.add(shield);
    return g;
  }

  // Placeable Terrain / Ore / Material Blocks
  const blockColors: Partial<Record<ItemId, { color: number; top?: number; emissive?: number }>> = {
    grass: { color: 0x78502b, top: 0x4d7c0f },
    dirt: { color: 0x78502b },
    stone: { color: 0x6b7280 },
    wood: { color: 0x854d0e },
    coal: { color: 0x27272a },
    iron: { color: 0x94a3b8 },
    goldOre: { color: 0xeab308 },
    crystal: { color: 0x38bdf8, emissive: 0x0284c7 },
    mythril: { color: 0x8b5cf6, emissive: 0x6d28d9 },
  };
  const bc = blockColors[itemId];
  if (bc) {
    const cube = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, 0.28),
      new THREE.MeshStandardMaterial({
        color: bc.color,
        roughness: 0.85,
        emissive: bc.emissive ?? 0x000000,
        emissiveIntensity: bc.emissive ? 0.35 : 0,
      }),
    );
    cube.position.set(0, 0.04, 0.16);
    g.add(cube);
    if (bc.top !== undefined) {
      const turfCap = new THREE.Mesh(
        new THREE.BoxGeometry(0.29, 0.09, 0.29),
        new THREE.MeshStandardMaterial({ color: bc.top, roughness: 0.86 }),
      );
      turfCap.position.set(0, 0.15, 0.16);
      g.add(turfCap);
    }
    return g;
  }

  // Consumables (Berry, Tonic, Elixir, Bread, Steak, Candy, etc.)
  const itemColor =
    itemId === 'tonic'
      ? 0xef4444
      : itemId === 'elixir'
        ? 0x38bdf8
        : itemId === 'berry'
          ? 0xe11d48
          : itemId === 'cookedMeat'
            ? 0x9a3412
            : itemId === 'bread'
              ? 0xd97706
              : 0xf59e0b;
  const pouch = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.22, 0.18),
    new THREE.MeshStandardMaterial({ color: itemColor, roughness: 0.45 }),
  );
  pouch.position.set(0, 0.04, 0.15);
  g.add(pouch);
  return g;
}

export function createHorseRig(contactShadowTex: THREE.Texture, castShadow = true): HorseRig {
  const group = new THREE.Group();
  group.add(makeContactShadow(contactShadowTex, 1.35));

  const coat = new THREE.MeshStandardMaterial({ color: 0x4a2c18, roughness: 0.76, metalness: 0.05 });
  const maneMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.52, metalness: 0.1 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 });

  const bodyBaseY = 1.15;
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, bodyBaseY, 0);
  group.add(bodyPivot);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.84, 1.92), coat);
  body.position.set(0, 0.11, 0);
  body.castShadow = castShadow;
  bodyPivot.add(body);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.28, 0.72);
  neckPivot.rotation.x = 0.42;
  bodyPivot.add(neckPivot);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.78, 0.54), coat);
  neck.position.set(0, 0.26, 0.06);
  neck.castShadow = castShadow;
  neckPivot.add(neck);

  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.42), maneMat);
  mane.position.set(0, 0.34, -0.1);
  neckPivot.add(mane);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.62, 0.18);
  headPivot.rotation.x = -0.16;
  neckPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.8), coat);
  head.position.set(0, 0, 0.24);
  head.castShadow = castShadow;
  headPivot.add(head);

  const earL = new THREE.Group();
  earL.position.set(-0.14, 0.24, 0.02);
  const earLMesh = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 4), coat);
  earLMesh.position.y = 0.08;
  earL.add(earLMesh);

  const earR = new THREE.Group();
  earR.position.set(0.14, 0.24, 0.02);
  const earRMesh = earLMesh.clone();
  earR.add(earRMesh);
  headPivot.add(earL, earR);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.28, -0.94);
  tailPivot.rotation.x = -0.25;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.84, 0.2), maneMat);
  tail.position.set(0, -0.4, -0.04);
  tailPivot.add(tail);
  bodyPivot.add(tailPivot);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.7), leatherMat);
  saddle.position.set(0, 0.55, -0.05);
  bodyPivot.add(saddle);

  const stirrupL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.14), brassMat);
  stirrupL.position.set(-0.48, 0.23, 0);
  const stirrupR = stirrupL.clone();
  stirrupR.position.x = 0.48;
  bodyPivot.add(stirrupL, stirrupR);

  const legs: ArticulatedLeg[] = [];
  // [BL, BR, FL, FR]
  const legCoords: ReadonlyArray<[number, number]> = [
    [-0.28, -0.68],
    [0.28, -0.68],
    [-0.28, 0.68],
    [0.28, 0.68],
  ];
  legCoords.forEach(([lx, lz]) => {
    const upperPivot = new THREE.Group();
    upperPivot.position.set(lx, -0.23, lz); // 1.15 - 0.23 = 0.92 world Y

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.46, 0.21), coat);
    upper.position.y = -0.23;
    upper.castShadow = castShadow;

    const lowerPivot = new THREE.Group();
    lowerPivot.position.set(0, -0.44, 0);

    const cannon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.18), coat);
    cannon.position.y = -0.18;
    cannon.castShadow = castShadow;

    const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.14, 0.23), maneMat);
    hoof.position.y = -0.41;

    lowerPivot.add(cannon, hoof);
    upperPivot.add(upper, lowerPivot);
    bodyPivot.add(upperPivot);
    legs.push({ upperPivot, lowerPivot });
  });

  return { group, bodyPivot, bodyBaseY, neckPivot, headPivot, tailPivot, earL, earR, legs };
}

function createArticulatedLeg(
  lx: number,
  hipYLocal: number,
  lz: number,
  width: number,
  totalHeight: number,
  upperMat: THREE.Material,
  lowerMat: THREE.Material = upperMat,
): ArticulatedLeg {
  const upperPivot = new THREE.Group();
  upperPivot.position.set(lx, hipYLocal, lz);
  const upperH = totalHeight * 0.54;
  const lowerH = totalHeight * 0.46;

  const upperMesh = new THREE.Mesh(new THREE.BoxGeometry(width, upperH, width), upperMat);
  upperMesh.position.y = -upperH * 0.5;

  const lowerPivot = new THREE.Group();
  lowerPivot.position.set(0, -upperH, 0);
  const lowerMesh = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, lowerH, width * 0.88), lowerMat);
  lowerMesh.position.y = -lowerH * 0.5;

  lowerPivot.add(lowerMesh);
  upperPivot.add(upperMesh, lowerPivot);
  return { upperPivot, lowerPivot };
}

function makeEarPivot(
  x: number,
  y: number,
  z: number,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  tiltZ = 0,
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  pivot.rotation.z = tiltZ;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.08;
  pivot.add(mesh);
  return pivot;
}

export function createAnimalRig(
  kind: AnimalKind,
  contactShadowTex: THREE.Texture,
  variantSeed = 0,
): AnimalRig {
  const root = new THREE.Group();
  const vHash = Math.abs(Math.sin(variantSeed * 12.9898 + 78.233) * 43758.5453) % 1;
  const vHash2 = Math.abs(Math.sin(variantSeed * 41.37 + 19.19) * 19283.4712) % 1;
  const coatMul = 0.88 + vHash * 0.24;
  const coatWarm = (vHash2 - 0.5) * 0.05;
  const scaleVar = 0.92 + vHash2 * 0.16;
  const tintCoat = (hex: number, mul = coatMul) => {
    const c = new THREE.Color(hex);
    c.offsetHSL(coatWarm, (vHash - 0.5) * 0.06, 0);
    c.multiplyScalar(mul);
    return c;
  };

  const shadowRadius =
    kind === 'cow' || kind === 'deer'
      ? 1.05
      : kind === 'sheep' || kind === 'wolf' || kind === 'boar'
        ? 0.72
        : 0.48;
  root.add(makeContactShadow(contactShadowTex, shadowRadius));

  const halfExtent =
    kind === 'cow' || kind === 'deer'
      ? 0.68
      : kind === 'sheep' || kind === 'wolf' || kind === 'boar'
        ? 0.52
        : 0.34;

  const bodyPivot = new THREE.Group();
  let neckPivot: THREE.Group | null = null;
  let headPivot: THREE.Group | null = null;
  let tailPivot: THREE.Group | null = null;
  const earPivots: THREE.Group[] = [];
  const wingPivots: THREE.Group[] = [];
  const legs: ArticulatedLeg[] = [];
  let baseBodyY = 0.5;

  root.add(bodyPivot);
  if (kind !== 'hawk') {
    root.scale.setScalar(scaleVar);
  }

  if (kind === 'sheep') {
    baseBodyY = 0.68;
    bodyPivot.position.y = baseBodyY;
    const woolMat = new THREE.MeshStandardMaterial({ color: tintCoat(0xf8fafc, 0.9 + vHash * 0.12), roughness: 0.94 });
    const skinMat = new THREE.MeshStandardMaterial({ color: tintCoat(0x334155, 0.85 + vHash2 * 0.3), roughness: 0.82 });

    const wool = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.62, 0.98), woolMat);
    const fleeceCap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.82), woolMat);
    fleeceCap.position.set(0, 0.34, -0.02);
    bodyPivot.add(wool, fleeceCap);

    headPivot = new THREE.Group();
    headPivot.position.set(0, 0.12, 0.48);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.32, 0.38), skinMat);
    head.position.set(0, 0, 0.12);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.18), skinMat);
    muzzle.position.set(0, -0.06, 0.34);
    const earGeo = sharedGeo('sheep_ear', () => new THREE.BoxGeometry(0.14, 0.08, 0.08));
    const earL = makeEarPivot(-0.2, 0.08, 0.06, earGeo, skinMat, 0.25);
    const earR = makeEarPivot(0.2, 0.08, 0.06, earGeo, skinMat, -0.25);
    earPivots.push(earL, earR);
    headPivot.add(head, muzzle, earL, earR);
    bodyPivot.add(headPivot);

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.04, -0.49);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.14), woolMat);
    tail.position.set(0, -0.06, -0.05);
    tailPivot.add(tail);
    bodyPivot.add(tailPivot);

    for (const [lx, lz] of [[-0.22, -0.3], [0.22, -0.3], [-0.22, 0.3], [0.22, 0.3]]) {
      const leg = createArticulatedLeg(lx, -0.26, lz, 0.14, 0.42, skinMat);
      bodyPivot.add(leg.upperPivot);
      legs.push(leg);
    }
  } else if (kind === 'cow') {
    baseBodyY = 0.95;
    bodyPivot.position.y = baseBodyY;
    const hideMat = new THREE.MeshStandardMaterial({ color: tintCoat(0xfefce8, 0.88 + vHash * 0.16), roughness: 0.82 });
    const darkMat = new THREE.MeshStandardMaterial({ color: tintCoat(vHash > 0.55 ? 0x5c341e : 0x292524), roughness: 0.85 });
    const muzzleMat = new THREE.MeshStandardMaterial({ color: 0xf4b6c2, roughness: 0.72 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.45 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 1.64), hideMat);
    const patch = new THREE.Mesh(new THREE.BoxGeometry(1.03, 0.54, 0.72), darkMat);
    patch.position.set(0.01, 0.09, -0.1);
    const patch2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.48), darkMat);
    patch2.position.set(vHash > 0.5 ? 0.24 : -0.24, -0.08, 0.42);
    bodyPivot.add(body, patch, patch2);

    neckPivot = new THREE.Group();
    neckPivot.position.set(0, 0.16, 0.72);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.36), darkMat);
    neck.position.set(0, 0.04, 0.1);
    neckPivot.add(neck);
    bodyPivot.add(neckPivot);

    headPivot = new THREE.Group();
    headPivot.position.set(0, 0.06, 0.22);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.5), darkMat);
    head.position.set(0, 0, 0.16);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.24), muzzleMat);
    muzzle.position.set(0, -0.11, 0.44);
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 6), hornMat);
    hornL.position.set(-0.24, 0.29, 0.14);
    hornL.rotation.z = 0.55;
    const hornR = hornL.clone();
    hornR.position.x = 0.24;
    hornR.rotation.z = -0.55;
    const earGeo = sharedGeo('cow_ear', () => new THREE.BoxGeometry(0.2, 0.09, 0.08));
    const earL = makeEarPivot(-0.28, 0.12, 0.08, earGeo, darkMat, 0.22);
    const earR = makeEarPivot(0.28, 0.12, 0.08, earGeo, darkMat, -0.22);
    earPivots.push(earL, earR);
    headPivot.add(head, muzzle, hornL, hornR, earL, earR);
    neckPivot.add(headPivot);

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.18, -0.82);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 0.1), darkMat);
    tail.position.set(0, -0.28, -0.04);
    const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), darkMat);
    tuft.position.set(0, -0.58, -0.04);
    tailPivot.add(tail, tuft);
    bodyPivot.add(tailPivot);

    for (const [lx, lz] of [[-0.34, -0.55], [0.34, -0.55], [-0.34, 0.55], [0.34, 0.55]]) {
      const leg = createArticulatedLeg(lx, -0.39, lz, 0.18, 0.56, hideMat, darkMat);
      bodyPivot.add(leg.upperPivot);
      legs.push(leg);
    }
  } else if (kind === 'deer') {
    baseBodyY = 1.02;
    bodyPivot.position.y = baseBodyY;
    const coatMat = new THREE.MeshStandardMaterial({ color: tintCoat(0xa16207), roughness: 0.8 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: tintCoat(0xfef3c7, 0.96), roughness: 0.85 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.55 });
    const antlerMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.55 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 1.32), coatMat);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.48), bellyMat);
    chest.position.set(0, -0.1, 0.4);
    bodyPivot.add(body, chest);

    neckPivot = new THREE.Group();
    neckPivot.position.set(0, 0.18, 0.46);
    neckPivot.rotation.x = 0.28;
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.58, 0.28), coatMat);
    neck.position.set(0, 0.2, 0.04);
    neckPivot.add(neck);
    bodyPivot.add(neckPivot);

    headPivot = new THREE.Group();
    headPivot.position.set(0, 0.44, 0.12);
    headPivot.rotation.x = -0.24;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.27, 0.4), coatMat);
    head.position.set(0, 0, 0.1);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.24), coatMat);
    snout.position.set(0, -0.05, 0.34);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.06), noseMat);
    nose.position.set(0, -0.02, 0.46);
    // Branched stag antlers on most deer (smaller does for natural herd variety)
    if (vHash > 0.28) {
      const antL = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.042, 0.52, 5), antlerMat);
      antL.position.set(-0.14, 0.3, 0.02);
      antL.rotation.set(-0.12, 0, 0.38);
      const tineL1 = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.24, 4), antlerMat);
      tineL1.position.set(-0.26, 0.42, 0.1);
      tineL1.rotation.set(0.45, 0, 0.72);
      const tineL2 = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.2, 4), antlerMat);
      tineL2.position.set(-0.22, 0.5, -0.08);
      tineL2.rotation.set(-0.5, 0, 0.55);
      const antR = antL.clone();
      antR.position.x = 0.14;
      antR.rotation.z = -0.38;
      const tineR1 = tineL1.clone();
      tineR1.position.x = 0.26;
      tineR1.rotation.z = -0.72;
      const tineR2 = tineL2.clone();
      tineR2.position.x = 0.22;
      tineR2.rotation.z = -0.55;
      headPivot.add(antL, tineL1, tineL2, antR, tineR1, tineR2);
    }
    const earGeo = sharedGeo('deer_ear', () => new THREE.ConeGeometry(0.06, 0.19, 4));
    const earL = makeEarPivot(-0.16, 0.14, -0.02, earGeo, coatMat, 0.38);
    const earR = makeEarPivot(0.16, 0.14, -0.02, earGeo, coatMat, -0.38);
    earPivots.push(earL, earR);
    headPivot.add(head, snout, nose, earL, earR);
    neckPivot.add(headPivot);

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.13, -0.66);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.14), bellyMat);
    tail.position.set(0, 0.04, -0.05);
    tailPivot.add(tail);
    bodyPivot.add(tailPivot);

    for (const [lx, lz] of [[-0.2, -0.45], [0.2, -0.45], [-0.2, 0.45], [0.2, 0.45]]) {
      const leg = createArticulatedLeg(lx, -0.28, lz, 0.12, 0.74, coatMat);
      bodyPivot.add(leg.upperPivot);
      legs.push(leg);
    }
  } else if (kind === 'wolf') {
    baseBodyY = 0.58;
    bodyPivot.position.y = baseBodyY;
    const baseWolf = vHash > 0.68 ? 0x475569 : vHash < 0.22 ? 0x78716c : 0x64748b;
    const furMat = new THREE.MeshStandardMaterial({ color: tintCoat(baseWolf), roughness: 0.86 });
    const lightMat = new THREE.MeshStandardMaterial({ color: tintCoat(0xcbd5e1, 0.94), roughness: 0.85 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.46, 1.02), furMat);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.4), lightMat);
    chest.position.set(0, 0.05, 0.34);
    bodyPivot.add(body, chest);

    neckPivot = new THREE.Group();
    neckPivot.position.set(0, 0.14, 0.42);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.28), furMat);
    neck.position.set(0, 0.06, 0.08);
    neckPivot.add(neck);
    bodyPivot.add(neckPivot);

    headPivot = new THREE.Group();
    headPivot.position.set(0, 0.1, 0.16);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.31, 0.38), furMat);
    head.position.set(0, 0, 0.1);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.26), lightMat);
    snout.position.set(0, -0.05, 0.34);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.07), noseMat);
    nose.position.set(0, -0.01, 0.47);
    const earGeo = sharedGeo('wolf_ear', () => new THREE.ConeGeometry(0.06, 0.17, 4));
    const earL = makeEarPivot(-0.12, 0.17, 0.02, earGeo, furMat, 0.14);
    const earR = makeEarPivot(0.12, 0.17, 0.02, earGeo, furMat, -0.14);
    earPivots.push(earL, earR);
    headPivot.add(head, snout, nose, earL, earR);
    neckPivot.add(headPivot);

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.1, -0.5);
    tailPivot.rotation.x = -0.65;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 0.16), furMat);
    tail.position.set(0, -0.14, -0.06);
    const tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.12), lightMat);
    tailTip.position.set(0, -0.36, -0.08);
    tailPivot.add(tail, tailTip);
    bodyPivot.add(tailPivot);

    for (const [lx, lz] of [[-0.16, -0.35], [0.16, -0.35], [-0.16, 0.35], [0.16, 0.35]]) {
      const leg = createArticulatedLeg(lx, -0.18, lz, 0.12, 0.4, furMat, lightMat);
      bodyPivot.add(leg.upperPivot);
      legs.push(leg);
    }
  } else if (kind === 'boar') {
    baseBodyY = 0.54;
    bodyPivot.position.y = baseBodyY;
    const hideMat = new THREE.MeshStandardMaterial({ color: tintCoat(0x573b26), roughness: 0.9 });
    const crestMat = new THREE.MeshStandardMaterial({ color: tintCoat(0x292524), roughness: 0.94 });
    const snoutMat = new THREE.MeshStandardMaterial({ color: 0xb08972, roughness: 0.78 });
    const tuskMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.35 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.58, 1.05), hideMat);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.88), crestMat);
    ridge.position.set(0, 0.32, 0.02);
    bodyPivot.add(body, ridge);

    headPivot = new THREE.Group();
    headPivot.position.set(0, -0.02, 0.5);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.42), hideMat);
    head.position.set(0, 0, 0.14);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.18), snoutMat);
    snout.position.set(0, -0.06, 0.38);
    const tuskL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 5), tuskMat);
    tuskL.position.set(-0.18, -0.06, 0.38);
    tuskL.rotation.x = 0.8;
    const tuskR = tuskL.clone();
    tuskR.position.x = 0.18;
    const earGeo = sharedGeo('boar_ear', () => new THREE.BoxGeometry(0.12, 0.12, 0.06));
    const earL = makeEarPivot(-0.2, 0.18, 0.02, earGeo, hideMat, 0.3);
    const earR = makeEarPivot(0.2, 0.18, 0.02, earGeo, hideMat, -0.3);
    earPivots.push(earL, earR);
    headPivot.add(head, snout, tuskL, tuskR, earL, earR);
    bodyPivot.add(headPivot);

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.08, -0.52);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.09), hideMat);
    tail.position.set(0, -0.08, -0.05);
    tailPivot.add(tail);
    bodyPivot.add(tailPivot);

    for (const [lx, lz] of [[-0.22, -0.32], [0.22, -0.32], [-0.22, 0.32], [0.22, 0.32]]) {
      const leg = createArticulatedLeg(lx, -0.24, lz, 0.14, 0.3, hideMat);
      bodyPivot.add(leg.upperPivot);
      legs.push(leg);
    }
  } else if (kind === 'rabbit') {
    baseBodyY = 0.22;
    bodyPivot.position.y = baseBodyY;
    const furMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 });
    const earMat = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.78 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.42), furMat);
    bodyPivot.add(body);

    headPivot = new THREE.Group();
    headPivot.position.set(0, 0.12, 0.18);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.24), furMat);
    head.position.set(0, 0.02, 0.04);
    const earGeo = sharedGeo('rabbit_ear', () => new THREE.BoxGeometry(0.06, 0.22, 0.06));
    const earL = makeEarPivot(-0.07, 0.12, 0, earGeo, earMat, 0.12);
    const earR = makeEarPivot(0.07, 0.12, 0, earGeo, earMat, -0.12);
    earPivots.push(earL, earR);
    headPivot.add(head, earL, earR);
    bodyPivot.add(headPivot);

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.02, -0.22);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), furMat);
    tailPivot.add(tail);
    bodyPivot.add(tailPivot);

    for (const [lx, lz, h] of [
      [-0.12, -0.14, 0.14],
      [0.12, -0.14, 0.14],
      [-0.09, 0.14, 0.12],
      [0.09, 0.14, 0.12],
    ]) {
      const leg = createArticulatedLeg(lx, -0.08, lz, 0.07, h, furMat);
      bodyPivot.add(leg.upperPivot);
      legs.push(leg);
    }
  } else if (kind === 'fox') {
    baseBodyY = 0.42;
    bodyPivot.position.y = baseBodyY;
    const furMat = new THREE.MeshStandardMaterial({ color: tintCoat(0xea580c), roughness: 0.8 });
    const tipMat = new THREE.MeshStandardMaterial({ color: tintCoat(0xfefce8, 0.96), roughness: 0.85 });
    const pawMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.88 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.68), furMat);
    bodyPivot.add(body);

    headPivot = new THREE.Group();
    headPivot.position.set(0, 0.14, 0.34);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.3), furMat);
    head.position.set(0, 0, 0.06);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.18), tipMat);
    snout.position.set(0, -0.04, 0.26);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.05), pawMat);
    nose.position.set(0, -0.02, 0.36);
    const earGeo = sharedGeo('fox_ear', () => new THREE.ConeGeometry(0.06, 0.16, 4));
    const earL = makeEarPivot(-0.1, 0.12, 0.02, earGeo, pawMat, 0.14);
    const earR = makeEarPivot(0.1, 0.12, 0.02, earGeo, pawMat, -0.14);
    earPivots.push(earL, earR);
    headPivot.add(head, snout, nose, earL, earR);
    bodyPivot.add(headPivot);

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.04, -0.34);
    tailPivot.rotation.x = 0.22;
    const tailBase = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.17, 0.28), furMat);
    tailBase.position.set(0, 0, -0.14);
    const tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.2), tipMat);
    tailTip.position.set(0, 0, -0.36);
    tailPivot.add(tailBase, tailTip);
    bodyPivot.add(tailPivot);

    for (const [lx, lz] of [[-0.11, -0.24], [0.11, -0.24], [-0.11, 0.24], [0.11, 0.24]]) {
      const leg = createArticulatedLeg(lx, -0.12, lz, 0.085, 0.3, furMat, pawMat);
      bodyPivot.add(leg.upperPivot);
      legs.push(leg);
    }
  } else if (kind === 'hawk') {
    baseBodyY = 6.2;
    bodyPivot.position.y = baseBodyY;
    const featherMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.76 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.56), featherMat);
    bodyPivot.add(body);

    headPivot = new THREE.Group();
    headPivot.position.set(0, 0.02, 0.26);
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 0.18, 4),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4 }),
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0, 0.09);
    headPivot.add(beak);
    bodyPivot.add(headPivot);

    const wingGeo = sharedGeo('hawk_wing', () => new THREE.BoxGeometry(0.72, 0.06, 0.34));
    const leftWingPivot = new THREE.Group();
    leftWingPivot.position.set(-0.1, 0.04, 0);
    const leftWingMesh = new THREE.Mesh(wingGeo, wingMat);
    leftWingMesh.position.x = -0.34;
    leftWingPivot.add(leftWingMesh);

    const rightWingPivot = new THREE.Group();
    rightWingPivot.position.set(0.1, 0.04, 0);
    const rightWingMesh = new THREE.Mesh(wingGeo, wingMat);
    rightWingMesh.position.x = 0.34;
    rightWingPivot.add(rightWingMesh);
    wingPivots.push(leftWingPivot, rightWingPivot);
    bodyPivot.add(leftWingPivot, rightWingPivot);

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -0.28);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.26), wingMat);
    tail.position.z = -0.12;
    tailPivot.add(tail);
    bodyPivot.add(tailPivot);
  } else if (kind === 'dog') {
    baseBodyY = 0.5;
    bodyPivot.position.y = baseBodyY;
    const furA = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.82 });
    const furB = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.8 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.76), furA);
    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.09, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }),
    );
    collar.position.set(0, 0.1, 0.26);
    bodyPivot.add(body, collar);

    headPivot = new THREE.Group();
    headPivot.position.set(0, 0.2, 0.38);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.36), furB);
    head.position.set(0, 0, 0.08);
    const earGeo = sharedGeo('dog_ear', () => new THREE.BoxGeometry(0.08, 0.15, 0.08));
    const earL = makeEarPivot(-0.15, 0.12, 0.02, earGeo, furA, 0.22);
    const earR = makeEarPivot(0.15, 0.12, 0.02, earGeo, furA, -0.22);
    earPivots.push(earL, earR);
    headPivot.add(head, earL, earR);
    bodyPivot.add(headPivot);

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.14, -0.38);
    tailPivot.rotation.x = -0.55;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.1), furA);
    tail.position.set(0, 0.1, -0.04);
    tailPivot.add(tail);
    bodyPivot.add(tailPivot);

    for (const [lx, lz] of [[-0.14, -0.26], [0.14, -0.26], [-0.14, 0.26], [0.14, 0.26]]) {
      const leg = createArticulatedLeg(lx, -0.15, lz, 0.11, 0.35, furA, furB);
      bodyPivot.add(leg.upperPivot);
      legs.push(leg);
    }
  } else {
    // cat
    baseBodyY = 0.34;
    bodyPivot.position.y = baseBodyY;
    const catFur = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.76 });
    const catLight = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.76 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.25, 0.54), catFur);
    bodyPivot.add(body);

    headPivot = new THREE.Group();
    headPivot.position.set(0, 0.15, 0.26);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.25), catLight);
    head.position.set(0, 0, 0.05);
    const earGeo = sharedGeo('cat_ear', () => new THREE.ConeGeometry(0.05, 0.11, 4));
    const earL = makeEarPivot(-0.08, 0.1, 0.02, earGeo, catFur, 0.14);
    const earR = makeEarPivot(0.08, 0.1, 0.02, earGeo, catFur, -0.14);
    earPivots.push(earL, earR);
    headPivot.add(head, earL, earR);
    bodyPivot.add(headPivot);

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.08, -0.27);
    tailPivot.rotation.x = -0.35;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.32, 0.07), catFur);
    tail.position.set(0, 0.12, -0.04);
    tailPivot.add(tail);
    bodyPivot.add(tailPivot);

    for (const [lx, lz] of [[-0.09, -0.19], [0.09, -0.19], [-0.09, 0.19], [0.09, 0.19]]) {
      const leg = createArticulatedLeg(lx, -0.1, lz, 0.075, 0.24, catFur, catLight);
      bodyPivot.add(leg.upperPivot);
      legs.push(leg);
    }
  }

  return {
    root,
    kind,
    halfExtent,
    baseBodyY,
    bodyPivot,
    neckPivot,
    headPivot,
    tailPivot,
    earPivots,
    wingPivots,
    legs,
  };
}

export function applyHumanoidPose(rig: HumanoidRig, pose: PlayerPoseOutput): void {
  rig.pelvisGroup.position.y = rig.pelvisBaseY + pose.pelvisYOffset;
  rig.pelvisGroup.rotation.set(0, pose.pelvisYaw, pose.pelvisRoll);
  rig.bodyGroup.rotation.set(pose.torsoPitch, pose.torsoYaw, pose.torsoRoll);
  rig.headPivot.rotation.set(pose.headPitch, pose.headYaw, pose.headRoll ?? 0);
  if (rig.capePivot) {
    rig.capePivot.rotation.x = pose.capePitch;
    rig.capePivot.rotation.z = pose.capeRoll ?? 0;
  }
  if (rig.scarfPivot) {
    rig.scarfPivot.rotation.x = pose.scarfPitch ?? pose.capePitch * 1.15;
    rig.scarfPivot.rotation.y = pose.scarfYaw ?? 0;
    rig.scarfPivot.rotation.z = -(pose.capeRoll ?? 0) * 0.75;
  }

  rig.leftLeg.rotation.x = pose.leftThighPitch;
  rig.rightLeg.rotation.x = pose.rightThighPitch;
  rig.leftLeg.rotation.z = pose.leftThighRoll ?? 0;
  rig.rightLeg.rotation.z = pose.rightThighRoll ?? 0;
  rig.leftKneePivot.rotation.x = pose.leftKneePitch;
  rig.rightKneePivot.rotation.x = pose.rightKneePitch;

  rig.leftArm.rotation.set(pose.leftShoulderPitch, 0, pose.leftShoulderRoll);
  rig.rightArmPivot.rotation.set(pose.rightShoulderPitch, 0, pose.rightShoulderRoll);
  rig.leftElbowPivot.rotation.x = pose.leftElbowPitch;
  rig.rightElbowPivot.rotation.x = pose.rightElbowPitch;
}

export function applyBackSwordPose(rig: HumanoidRig, pose: BackSwordPose): void {
  const socket = rig.swordBackSocket ?? rig.backWeaponMount;
  if (!socket) return;
  socket.position.set(pose.posX, pose.posY, pose.posZ);
  socket.rotation.set(pose.rotX, pose.rotY, pose.rotZ);
  if (rig.backWeaponAlign) {
    rig.backWeaponAlign.visible = true;
  }
}

export function applyHorsePose(rig: HorseRig, pose: QuadrupedPoseOutput): void {
  rig.bodyPivot.position.y = rig.bodyBaseY + pose.bodyYOffset;
  rig.bodyPivot.rotation.set(pose.bodyPitch, 0, pose.bodyRoll);
  rig.bodyPivot.scale.set(pose.bodyBreathScale, 1 + (pose.bodyBreathScale - 1) * 0.6, 1);

  rig.neckPivot.rotation.x = 0.42 + pose.neckPitch;
  rig.headPivot.rotation.set(-0.16 + pose.headPitch, pose.headYaw, 0);
  rig.earL.rotation.x = pose.earLeftFlick;
  rig.earR.rotation.x = pose.earRightFlick;
  rig.tailPivot.rotation.set(-0.25 + pose.tailPitch, pose.tailYaw, 0);

  for (let i = 0; i < rig.legs.length && i < 4; i++) {
    const leg = rig.legs[i];
    leg.upperPivot.rotation.x = pose.legUpperPitch[i];
    if (leg.lowerPivot) {
      leg.lowerPivot.rotation.x = pose.legLowerPitch[i];
    }
  }
}

export function applyAnimalPose(rig: AnimalRig, pose: QuadrupedPoseOutput, timeSec: number, phase: number): void {
  if (rig.kind === 'hawk') {
    const flap = Math.sin(timeSec * 8.5 + phase) * 0.45;
    rig.bodyPivot.position.y = rig.baseBodyY + Math.sin(timeSec * 2.5 + phase) * 0.22;
    rig.bodyPivot.rotation.set(pose.bodyPitch * 0.4, 0, pose.bodyRoll * 1.4);
    if (rig.wingPivots.length >= 2) {
      rig.wingPivots[0].rotation.z = flap;
      rig.wingPivots[1].rotation.z = -flap;
    }
    if (rig.tailPivot) {
      rig.tailPivot.rotation.x = Math.sin(timeSec * 3.0 + phase) * 0.14;
      rig.tailPivot.rotation.z = -pose.bodyRoll * 0.85;
    }
    return;
  }

  rig.bodyPivot.position.y = rig.baseBodyY + pose.bodyYOffset;
  rig.bodyPivot.rotation.set(pose.bodyPitch, 0, pose.bodyRoll);
  rig.bodyPivot.scale.set(pose.bodyBreathScale, 1 + (pose.bodyBreathScale - 1) * 0.7, 1);

  if (rig.neckPivot) {
    rig.neckPivot.rotation.x = 0.28 + pose.neckPitch;
  }
  if (rig.headPivot) {
    const baseHeadPitch = rig.neckPivot ? -0.24 : 0;
    rig.headPivot.rotation.set(baseHeadPitch + pose.headPitch, pose.headYaw, 0);
  }
  if (rig.tailPivot) {
    const baseTailX = rig.kind === 'wolf' ? -0.65 : rig.kind === 'dog' ? -0.55 : rig.kind === 'cat' ? -0.35 : rig.kind === 'fox' ? 0.22 : 0;
    rig.tailPivot.rotation.set(baseTailX + pose.tailPitch, pose.tailYaw, 0);
  }
  if (rig.earPivots.length >= 2) {
    rig.earPivots[0].rotation.x = pose.earLeftFlick;
    rig.earPivots[1].rotation.x = pose.earRightFlick;
  }

  if (rig.kind === 'rabbit') {
    const hopBlend = pose.speedBlend;
    const hopWave = Math.sin(timeSec * 8.5 + phase);
    rig.bodyPivot.rotation.x += -hopWave * 0.22 * hopBlend;
    for (let i = 0; i < rig.legs.length && i < 4; i++) {
      const isHind = i < 2;
      const leg = rig.legs[i];
      leg.upperPivot.rotation.x = (isHind ? hopWave * 0.65 : -hopWave * 0.55) * hopBlend;
      if (leg.lowerPivot) {
        leg.lowerPivot.rotation.x = (isHind ? -Math.max(0, hopWave) * 0.45 : Math.max(0, -hopWave) * 0.4) * hopBlend;
      }
    }
    return;
  }

  for (let i = 0; i < rig.legs.length && i < 4; i++) {
    const leg = rig.legs[i];
    leg.upperPivot.rotation.x = pose.legUpperPitch[i];
    if (leg.lowerPivot) {
      leg.lowerPivot.rotation.x = pose.legLowerPitch[i];
    }
  }
}

export type TreeVariant =
  | 'pine'
  | 'autumn'
  | 'snow'
  | 'palm'
  | 'cactus'
  | 'jungle'
  | 'cherry'
  | 'savanna'
  | 'forest'
  | 'shrub';

const SEASONAL_DECIDUOUS_COLORS = new Set<number>([0x166534, 0x15803d, 0x22c55e, 0x157f3d, 0x268944]);

export function applySeasonFoliageTint(season: 'spring' | 'summer' | 'autumn' | 'winter'): void {
  const tintHex =
    season === 'spring'
      ? 0xf4fff2
      : season === 'summer'
        ? 0xfffce8
        : season === 'autumn'
          ? 0xf6cf92
          : 0xdbeafe;
  const tint = new THREE.Color(tintHex);
  for (const [key, mat] of _sharedMatCache.entries()) {
    if (mat.userData.seasonalLeaf) {
      mat.color.copy(tint);
      continue;
    }
    const rawBase =
      typeof mat.userData.baseColorHex === 'number'
        ? mat.userData.baseColorHex
        : Number(key.replace(/^(bark|leafcore|leafcard)_/, '').split(/[_:]/)[0]);
    if (SEASONAL_DECIDUOUS_COLORS.has(rawBase)) {
      const shadeMul = typeof mat.userData.shadeMul === 'number' ? mat.userData.shadeMul : 1.0;
      mat.color.setHex(rawBase).multiplyScalar(shadeMul).multiply(tint);
    }
  }
}

export function createTreeGroup(
  scale = 1,
  castShadow = true,
  variant: TreeVariant = 'pine',
  tintVariantSeed = 0,
): THREE.Group {
  const tintIdx = Math.abs(Math.round(tintVariantSeed)) % 3;
  const cacheKey = `${variant}_${tintIdx}`;
  let tpl = _mergedTreeCache.get(cacheKey);

  if (!tpl) {
    // Build the full branching tree once per (variant, tintSeed), then collapse into 1 bark + 1 leaf mesh.
    const tmp = new THREE.Group();
    const tintScale = 0.92 + tintIdx * 0.075;
    let bMat: THREE.MeshStandardMaterial;
    let seasonalLeaf = false;

    if (variant === 'cherry') {
      bMat = barkMat(0x4a251d, 0.94);
      addBranchingTrunkBase(tmp, bMat, 0.48, 0.26, 3.1, 0.12, 0.04, false, 3);
      addBranchSegment(tmp, bMat, 0.72, 2.75, 0.08, 0.06, -0.78, 1.9, 0.11, 0.19, false);
      addBranchSegment(tmp, bMat, -0.68, 2.95, 0.34, 0.42, 0.72, 1.6, 0.1, 0.17, false);
      addLeafClusterShell(tmp, -0.2, 3.7, 0, 1.65, 0xf472b6, 13, 0.56, false, tintScale);
      addLeafClusterShell(tmp, 1.05, 4.12, -0.28, 1.25, 0xfbcfe8, 8, 0.52, false, tintScale);
      addLeafClusterShell(tmp, -0.95, 4.18, 0.52, 1.08, 0xf9a8d4, 7, 0.54, false, tintScale);
    } else if (variant === 'savanna') {
      bMat = barkMat(0x6b4c35, 0.94);
      addBranchingTrunkBase(tmp, bMat, 0.44, 0.22, 3.4, -0.14, 0.05, false, 3);
      addBranchSegment(tmp, bMat, 0.58, 3.05, -0.05, -0.08, -0.74, 1.65, 0.09, 0.17, false);
      addBranchSegment(tmp, bMat, -0.78, 2.92, 0.38, 0.45, 0.85, 1.75, 0.09, 0.16, false);
      addLeafClusterShell(tmp, 0.28, 3.68, -0.04, 2.05, 0x99b836, 13, 0.26, false, tintScale);
      addLeafClusterShell(tmp, -1.15, 3.35, 0.58, 1.38, 0xaec23c, 8, 0.25, false, tintScale);
    } else if (variant === 'shrub') {
      bMat = barkMat(0x8d6e46, 0.95);
      const stem = new THREE.Mesh(sharedGeo('tree_sh_stem', () => new THREE.CylinderGeometry(0.08, 0.14, 0.72, 5)), bMat);
      stem.position.y = 0.32;
      const twigA = new THREE.Mesh(sharedGeo('tree_sh_twigA', () => new THREE.CylinderGeometry(0.04, 0.08, 0.75, 5)), bMat);
      twigA.position.set(0.22, 0.58, 0.08);
      twigA.rotation.z = -0.68;
      const twigB = new THREE.Mesh(sharedGeo('tree_sh_twigB', () => new THREE.CylinderGeometry(0.04, 0.08, 0.68, 5)), bMat);
      twigB.position.set(-0.2, 0.52, -0.06);
      twigB.rotation.z = 0.72;
      tmp.add(stem, twigA, twigB);
      addLeafClusterShell(tmp, 0, 0.76, 0, 0.68, 0x4d7c0f, 6, 0.65, false, tintScale);
    } else if (variant === 'forest') {
      bMat = barkMat(0x52341e, 0.94);
      seasonalLeaf = true;
      addBranchingTrunkBase(tmp, bMat, 0.5, 0.28, 3.05, 0.05, -0.03, false, 3);
      addBranchSegment(tmp, bMat, -0.58, 2.75, 0.25, 0.38, 0.72, 1.45, 0.1, 0.18, false);
      addBranchSegment(tmp, bMat, 0.56, 2.95, -0.28, -0.35, -0.66, 1.5, 0.1, 0.18, false);
      addLeafClusterShell(tmp, 0, 3.42, 0, 1.68, 0x157f3d, 14, 0.78, false, tintScale);
      addLeafClusterShell(tmp, 0.62, 4.25, -0.32, 1.24, 0x268944, 9, 0.72, false, tintScale);
      addLeafClusterShell(tmp, -0.68, 3.85, 0.38, 1.05, 0x15803d, 7, 0.7, false, tintScale);
    } else if (variant === 'jungle') {
      bMat = barkMat(0x4b321d, 0.94);
      seasonalLeaf = true;
      addBranchingTrunkBase(tmp, bMat, 0.58, 0.32, 4.75, -0.05, 0.04, false, 4);
      addBranchSegment(tmp, bMat, 0.85, 4.18, -0.32, -0.3, -0.78, 1.9, 0.12, 0.22, false);
      addBranchSegment(tmp, bMat, -0.82, 4.05, 0.36, 0.35, 0.82, 1.8, 0.12, 0.21, false);
      const vineMat = leafCardMat(0x166534, 0.86, 0.85 * tintScale);
      const vineGeo = sharedGeo('tree_j_vine_card', () => new THREE.PlaneGeometry(0.46, 1.85));
      const vineL = new THREE.Mesh(vineGeo, vineMat);
      vineL.position.set(-1.35, 3.55, 0.68);
      vineL.rotation.y = 0.6;
      const vineR = new THREE.Mesh(vineGeo, vineMat);
      vineR.position.set(1.3, 3.65, -0.58);
      vineR.rotation.y = -0.8;
      tmp.add(vineL, vineR);
      addLeafClusterShell(tmp, 0, 4.85, 0, 2.02, 0x15803d, 14, 0.5, false, tintScale);
      addLeafClusterShell(tmp, 0.78, 5.48, -0.45, 1.44, 0x22c55e, 10, 0.48, false, tintScale);
    } else if (variant === 'cactus') {
      bMat = barkMat(0x15803d, 0.88);
      const stem = new THREE.Mesh(sharedGeo('tree_c_stem', () => new THREE.CylinderGeometry(0.27, 0.31, 2.8, 7)), bMat);
      stem.position.y = 1.38;
      const armL = new THREE.Mesh(sharedGeo('tree_c_armL', () => new THREE.CylinderGeometry(0.18, 0.2, 0.85, 6)), bMat);
      armL.position.set(-0.52, 1.62, 0);
      armL.rotation.z = Math.PI * 0.5;
      const tipL = new THREE.Mesh(sharedGeo('tree_c_tipL', () => new THREE.CylinderGeometry(0.17, 0.19, 0.9, 6)), bMat);
      tipL.position.set(-0.85, 2.02, 0);
      const armR = new THREE.Mesh(sharedGeo('tree_c_armR', () => new THREE.CylinderGeometry(0.16, 0.19, 0.75, 6)), bMat);
      armR.position.set(0.46, 1.35, 0);
      armR.rotation.z = Math.PI * 0.5;
      const tipR = new THREE.Mesh(sharedGeo('tree_c_tipR', () => new THREE.CylinderGeometry(0.15, 0.17, 0.65, 6)), bMat);
      tipR.position.set(0.75, 1.62, 0);
      tmp.add(stem, armL, tipL, armR, tipR);
    } else if (variant === 'palm') {
      bMat = barkMat(0x78350f, 0.92);
      seasonalLeaf = true;
      addBranchingTrunkBase(tmp, bMat, 0.4, 0.22, 4.35, 0.14, 0.04, false, 3);
      const frondGeo = sharedGeo('tree_p_frond_card', () => new THREE.PlaneGeometry(2.25, 0.95));
      const frondMat = leafCardMat(0x22c55e, 0.8, tintScale);
      const frondSunMat = leafCardMat(0x22c55e, 0.72, 1.12 * tintScale);
      for (let i = 0; i < 6; i++) {
        const frond = new THREE.Mesh(frondGeo, i % 2 === 0 ? frondSunMat : frondMat);
        const ang = (i / 6) * Math.PI * 2;
        frond.position.set(Math.cos(ang) * 0.98 - 0.34, 4.18 + (i % 2) * 0.18, Math.sin(ang) * 0.98 + 0.1);
        frond.rotation.order = 'YXZ';
        frond.rotation.y = -ang;
        frond.rotation.x = 0.52;
        frond.rotation.z = -0.32;
        tmp.add(frond);
      }
      addLeafClusterShell(tmp, -0.34, 4.25, 0.08, 1.48, 0x22c55e, 9, 0.28, false, tintScale);
    } else {
      // Pine / autumn / snow: tapered branching trunk + flared roots + tiered alpha-cutout bough layers
      bMat = barkMat(0x5c3a21, 0.94);
      seasonalLeaf = variant === 'pine';
      addBranchingTrunkBase(tmp, bMat, 0.46, 0.23, 3.85, 0.04, -0.02, false, 3);
      addBranchSegment(tmp, bMat, -0.42, 2.3, 0.15, 0.25, 0.88, 1.1, 0.06, 0.12, false);
      addBranchSegment(tmp, bMat, 0.42, 2.45, -0.18, -0.25, -0.84, 1.1, 0.06, 0.12, false);
      addBranchSegment(tmp, bMat, 0.12, 3.15, 0.35, 0.72, -0.2, 0.88, 0.05, 0.1, false);
      const lowColor = variant === 'autumn' ? 0xd97706 : variant === 'snow' ? 0x1e4d3b : 0x166534;
      const midColor = variant === 'autumn' ? 0xea580c : variant === 'snow' ? 0x336655 : 0x15803d;
      const topColor = variant === 'autumn' ? 0xdc2626 : variant === 'snow' ? 0xe2e8f0 : 0x15803d;
      addLeafClusterShell(tmp, 0, 2.38, 0, 1.68, lowColor, 11, 0.36, false, tintScale);
      addLeafClusterShell(tmp, 0, 3.35, 0, 1.28, midColor, 9, 0.42, false, tintScale);
      addLeafClusterShell(tmp, 0, 4.32, 0, 0.88, topColor, 7, 0.56, false, tintScale);
    }

    tmp.updateMatrixWorld(true);
    const barkParts: TreeMergePart[] = [];
    const leafParts: TreeMergePart[] = [];
    for (let i = 0; i < tmp.children.length; i++) {
      const child = tmp.children[i] as THREE.Mesh;
      if (!child.isMesh) continue;
      const mat = child.material as THREE.MeshStandardMaterial;
      if (mat === bMat) {
        barkParts.push({ geo: child.geometry, matrix: child.matrixWorld.clone() });
      } else {
        const baseHex = typeof mat.userData.baseColorHex === 'number' ? mat.userData.baseColorHex : 0xffffff;
        const shadeMul = typeof mat.userData.shadeMul === 'number' ? mat.userData.shadeMul : 1.0;
        leafParts.push({
          geo: child.geometry,
          matrix: child.matrixWorld.clone(),
          color: new THREE.Color(baseHex).multiplyScalar(shadeMul),
        });
      }
    }

    tpl = {
      barkGeo: mergeTreeParts(barkParts, false),
      barkMat: bMat,
      leafGeo: leafParts.length > 0 ? mergeTreeParts(leafParts, true) : null,
      leafMat: leafParts.length > 0 ? getMergedLeafMat(seasonalLeaf) : null,
    };
    _mergedTreeCache.set(cacheKey, tpl);
  }

  const tree = new THREE.Group();
  const barkMesh = new THREE.Mesh(tpl.barkGeo, tpl.barkMat);
  barkMesh.castShadow = castShadow;
  barkMesh.matrixAutoUpdate = false;
  barkMesh.updateMatrix();
  tree.add(barkMesh);
  if (tpl.leafGeo && tpl.leafMat) {
    const leafMesh = new THREE.Mesh(tpl.leafGeo, tpl.leafMat);
    leafMesh.castShadow = false;
    leafMesh.matrixAutoUpdate = false;
    leafMesh.updateMatrix();
    tree.add(leafMesh);
  }
  tree.scale.setScalar(scale);
  return tree;
}

/**
 * Returns the cached merged (bark + leaf) geometry/material pair for (variant, tintVariantSeed),
 * building and caching it on first request so chunk builders can batch trees into InstancedMesh.
 */
export function getMergedTreeTemplate(
  variant: TreeVariant = 'pine',
  tintVariantSeed = 0,
): {
  barkGeo: THREE.BufferGeometry;
  barkMat: THREE.MeshStandardMaterial;
  leafGeo: THREE.BufferGeometry | null;
  leafMat: THREE.MeshStandardMaterial | null;
} {
  const tintIdx = Math.abs(Math.round(tintVariantSeed)) % 3;
  const cacheKey = `${variant}_${tintIdx}`;
  let tpl = _mergedTreeCache.get(cacheKey);
  if (!tpl) {
    createTreeGroup(1, false, variant, tintIdx);
    tpl = _mergedTreeCache.get(cacheKey)!;
  }
  return tpl;
}

export function createDungeonMonsterRig(
  kind: 'goblin' | 'knight' | 'golem' | 'boss',
  rank: DungeonRank,
  contactShadowTex: THREE.Texture,
  castShadow = true,
): HumanoidRig {
  const rankGlow =
    rank === 'god'
      ? 0xfef08a
      : rank === 'legendary'
        ? 0xf59e0b
        : rank === 'epic'
          ? 0xa855f7
          : rank === 'rare'
            ? 0x3b82f6
            : 0x38bdf8;
  if (kind === 'goblin') {
    return createHumanoidRig({
      shirtColor: 0x3f6212,
      pantsColor: 0x292524,
      skinColor: 0x65a30d,
      hairColor: 0x1c1917,
      scale: 0.84,
      hasSword: true,
      castShadow,
      contactShadowTex,
    });
  }
  if (kind === 'golem') {
    return createHumanoidRig({
      shirtColor: 0x334155,
      pantsColor: 0x1e293b,
      skinColor: rankGlow,
      hairColor: rankGlow,
      scale: rank === 'god' ? 1.75 : rank === 'legendary' ? 1.56 : 1.38,
      hasStaff: true,
      castShadow,
      contactShadowTex,
    });
  }
  if (kind === 'boss') {
    return createHumanoidRig({
      shirtColor: rank === 'god' ? 0x831843 : rank === 'legendary' ? 0x7f1d1d : 0x1e1b4b,
      pantsColor: 0x090d16,
      skinColor: rankGlow,
      hairColor: 0xfef3c7,
      scale: rank === 'god' ? 2.35 : rank === 'legendary' ? 2.05 : rank === 'epic' ? 1.85 : 1.68,
      hasCape: true,
      hasSword: true,
      markerColor: rankGlow,
      castShadow,
      contactShadowTex,
    });
  }
  return createHumanoidRig({
    shirtColor: 0x1e293b,
    pantsColor: 0x0f172a,
    skinColor: 0xcbd5e1,
    hairColor: 0x090d16,
    scale: 1.15,
    hasCape: true,
    hasSword: true,
    castShadow,
    contactShadowTex,
  });
}

export function createCaveBeastRig(
  kind: CaveBeastKind,
  contactShadowTex: THREE.Texture,
  castShadow = true,
): THREE.Group {
  const group = new THREE.Group();
  group.add(makeContactShadow(contactShadowTex, kind === 'golem' ? 1.2 : 0.72));

  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xfef2f2,
    emissive: kind === 'golem' ? 0x06b6d4 : 0xef4444,
    emissiveIntensity: 1.8,
  });

  if (kind === 'caveWolf') {
    const furMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    const maneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 });
    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 0.68;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 1.25), furMat);
    body.castShadow = castShadow;
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.62, 0.48), maneMat);
    mane.position.set(0, 0.08, 0.36);
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.14, 0.58);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.52), furMat);
    head.position.set(0, 0.08, 0.14);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.06), eyeMat);
    eyeL.position.set(-0.12, 0.14, 0.4);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.12;
    headPivot.add(head, eyeL, eyeR);
    bodyPivot.add(body, mane, headPivot);
    const legs: THREE.Group[] = [];
    for (const [lx, lz] of [[-0.2, -0.44], [0.2, -0.44], [-0.2, 0.44], [0.2, 0.44]]) {
      const hip = new THREE.Group();
      hip.position.set(lx, -0.22, lz);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.14), furMat);
      leg.position.y = -0.23;
      hip.add(leg);
      bodyPivot.add(hip);
      legs.push(hip);
    }
    group.add(bodyPivot);
    group.userData.anim = { kind, baseBodyY: 0.68, bodyPivot, headPivot, legs };
  } else if (kind === 'crawler') {
    const shellMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.65, metalness: 0.25 });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x7e22ce,
      emissiveIntensity: 0.85,
    });
    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 0.52;
    const abdomen = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 0), shellMat);
    abdomen.position.set(0, 0, -0.25);
    abdomen.scale.set(1.15, 0.78, 1.35);
    const headPivot = new THREE.Group();
    headPivot.position.set(0, -0.06, 0.34);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.36, 0.44), shellMat);
    head.position.set(0, 0, 0.08);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), eyeMat);
    eyeL.position.set(-0.15, 0.04, 0.3);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.15;
    headPivot.add(head, eyeL, eyeR);
    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), crystalMat);
    spire.position.set(0, 0.42, -0.2);
    bodyPivot.add(abdomen, headPivot, spire);
    const legs: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      for (const lz of [-0.36, 0, 0.36]) {
        const legPivot = new THREE.Group();
        legPivot.position.set(side * 0.32, -0.14, lz);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.08), shellMat);
        leg.position.set(side * 0.26, -0.12, 0);
        leg.rotation.z = side * -0.45;
        legPivot.add(leg);
        bodyPivot.add(legPivot);
        legs.push(legPivot);
      }
    }
    group.add(bodyPivot);
    group.userData.anim = { kind, baseBodyY: 0.52, bodyPivot, headPivot, legs };
  } else if (kind === 'golem') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.92 });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 1.4,
    });
    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 1.1;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.35, 0.85), stoneMat);
    torso.position.y = 0.55;
    torso.castShadow = castShadow;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coreMat);
    core.position.set(0, 0.62, 0.42);
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.24, 0.06);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.56), stoneMat);
    head.position.y = 0.24;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.06), eyeMat);
    eyeL.position.set(-0.14, 0.26, 0.29);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.14;
    headPivot.add(head, eyeL, eyeR);
    const armLPivot = new THREE.Group();
    armLPivot.position.set(-0.88, 1.0, 0);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.3, 0.38), stoneMat);
    armL.position.y = -0.6;
    armLPivot.add(armL);
    const armRPivot = new THREE.Group();
    armRPivot.position.set(0.88, 1.0, 0);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.3, 0.38), stoneMat);
    armR.position.y = -0.6;
    armRPivot.add(armR);
    bodyPivot.add(torso, core, headPivot, armLPivot, armRPivot);
    const legLPivot = new THREE.Group();
    legLPivot.position.set(-0.34, 0.96, 0);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.42), stoneMat);
    legL.position.y = -0.48;
    legLPivot.add(legL);
    const legRPivot = new THREE.Group();
    legRPivot.position.set(0.34, 0.96, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.42), stoneMat);
    legR.position.y = -0.48;
    legRPivot.add(legR);
    group.add(bodyPivot, legLPivot, legRPivot);
    group.userData.anim = {
      kind,
      baseBodyY: 1.1,
      bodyPivot,
      headPivot,
      arms: [armLPivot, armRPivot],
      legs: [legLPivot, legRPivot],
    };
  } else {
    // Screaming Cave Bat
    const batMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.8 });
    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 1.85;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.44), batMat);
    const wingLPivot = new THREE.Group();
    wingLPivot.position.set(-0.14, 0.05, 0);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.32), batMat);
    wingL.position.set(-0.32, 0, 0);
    wingLPivot.add(wingL);
    const wingRPivot = new THREE.Group();
    wingRPivot.position.set(0.14, 0.05, 0);
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.32), batMat);
    wingR.position.set(0.32, 0, 0);
    wingRPivot.add(wingR);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), eyeMat);
    eyeL.position.set(-0.08, 0.07, 0.22);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.08;
    bodyPivot.add(body, wingLPivot, wingRPivot, eyeL, eyeR);
    group.add(bodyPivot);
    group.userData.anim = { kind, baseBodyY: 1.85, bodyPivot, wings: [wingLPivot, wingRPivot] };
  }
  return group;
}

// ---------- Architectural Helpers for Big Detailed Buildings ----------

function createGableRoofGroup(
  width: number,
  depth: number,
  height: number,
  roofColor: number,
  beamMat: THREE.Material,
  castShadow: boolean,
): THREE.Group {
  const rg = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(0, height);
  shape.lineTo(width / 2, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -depth / 2);

  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.72, metalness: 0.06 });
  const mesh = new THREE.Mesh(geo, roofMat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  rg.add(mesh);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, depth + 0.55), beamMat);
  ridge.position.y = height + 0.06;
  rg.add(ridge);

  // Brass gable crest finials at front & back ridge ends for crisp manhwa silhouette
  const finialMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.82, roughness: 0.25 });
  for (const fz of [-depth * 0.5 - 0.14, depth * 0.5 + 0.14]) {
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), finialMat);
    finial.position.set(0, height + 0.24, fz);
    rg.add(finial);
  }

  return rg;
}

function createGambrelRoofGroup(
  width: number,
  depth: number,
  height: number,
  roofColor: number,
  beamMat: THREE.Material,
  castShadow: boolean,
): THREE.Group {
  const rg = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(-width * 0.34, height * 0.65);
  shape.lineTo(0, height);
  shape.lineTo(width * 0.34, height * 0.65);
  shape.lineTo(width / 2, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -depth / 2);

  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.82 });
  const mesh = new THREE.Mesh(geo, roofMat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  rg.add(mesh);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, depth + 0.5), beamMat);
  ridge.position.y = height + 0.06;
  rg.add(ridge);

  return rg;
}

function createFramedWindow(
  w: number,
  h: number,
  frameMat: THREE.Material,
  glassMat: THREE.Material,
  shutterMat: THREE.Material,
  withFlowers = false,
): THREE.Group {
  const win = new THREE.Group();
  const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), glassMat);
  win.add(pane);

  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.12, 0.22), frameMat);
  sill.position.y = -h / 2 - 0.05;
  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.12, 0.16), frameMat);
  topTrim.position.y = h / 2 + 0.05;
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.11), frameMat);
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.11), frameMat);
  win.add(sill, topTrim, mullionV, mullionH);

  const shutterW = w * 0.32;
  const shutL = new THREE.Mesh(new THREE.BoxGeometry(shutterW, h, 0.08), shutterMat);
  shutL.position.set(-w / 2 - shutterW / 2 - 0.04, 0, 0.02);
  const shutR = shutL.clone();
  shutR.position.x = w / 2 + shutterW / 2 + 0.04;
  win.add(shutL, shutR);

  if (withFlowers) {
    const planter = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.22, 0.28), frameMat);
    planter.position.set(0, -h / 2 - 0.18, 0.14);
    const bush = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.18, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.85 }),
    );
    bush.position.set(0, -h / 2 - 0.04, 0.15);
    const bloom = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.72, 0.14, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.65 }),
    );
    bloom.position.set(0, -h / 2 + 0.06, 0.16);
    win.add(planter, bush, bloom);
  }
  return win;
}

function createDetailedDoorway(
  w: number,
  h: number,
  frameMat: THREE.Material,
  doorMat: THREE.Material,
  ironMat: THREE.Material,
  lanternMat: THREE.Material,
): THREE.Group {
  const dg = new THREE.Group();
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.45, 0.28, 0.28), frameMat);
  lintel.position.y = h / 2 + 0.12;
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.26), frameMat);
  postL.position.set(-w / 2 - 0.1, 0, 0);
  const postR = postL.clone();
  postR.position.x = w / 2 + 0.1;

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), doorMat);
  const braceA = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.1, 0.18), ironMat);
  braceA.position.y = h * 0.22;
  const braceB = braceA.clone();
  braceB.position.y = -h * 0.22;
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.09, 0.025, 6, 10),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.25 }),
  );
  handle.position.set(w * 0.3, 0, 0.1);

  const lanternArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.45), ironMat);
  lanternArm.position.set(w / 2 + 0.32, h * 0.4, 0.22);
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.24), lanternMat);
  lantern.position.set(w / 2 + 0.32, h * 0.4 - 0.22, 0.42);

  dg.add(lintel, postL, postR, doorPanel, braceA, braceB, handle, lanternArm, lantern);
  return dg;
}

export function createHouseGroup(
  variant: 'cottage' | 'forge' | 'townhouse' | 'capitalHall',
  textures: ProceduralTextureSet,
  castShadow = true,
): THREE.Group {
  const house = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stoneWall, roughness: 0.9 });
  const timberMat = new THREE.MeshStandardMaterial({ map: textures.timberWall, color: 0xf8f3eb, roughness: 0.82 });
  const oakBeamMat = new THREE.MeshStandardMaterial({ color: 0x3b210e, roughness: 0.86 });
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.74 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.32 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.25 });
  const glassMat = getSharedBuildingWindowMat();
  const lanternMat = getSharedBuildingLanternMat();

  if (variant === 'capitalHall') {
    // Grand 14m wide x 10.6m deep x 10.5m tall Royal / Elder Capital Hall
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.85, 11.4), stoneMat);
    plinth.position.y = 0.42;
    plinth.receiveShadow = true;
    house.add(plinth);

    // Ceremonial Entry Steps
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(5.2 - s * 0.4, 0.28, 0.9), stoneMat);
      step.position.set(0, 0.14 + s * 0.26, 6.4 - s * 0.48);
      house.add(step);
    }

    // Main Lower & Upper Stone/Timber Council Hall
    const lowerHall = new THREE.Mesh(new THREE.BoxGeometry(11.4, 3.6, 8.6), stoneMat);
    lowerHall.position.y = 2.65;
    lowerHall.castShadow = castShadow;
    lowerHall.receiveShadow = true;

    const upperHall = new THREE.Mesh(new THREE.BoxGeometry(11.8, 3.1, 9.0), timberMat);
    upperHall.position.y = 5.95;
    upperHall.castShadow = castShadow;

    const belt = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.35, 9.4), oakBeamMat);
    belt.position.y = 4.45;
    house.add(lowerHall, upperHall, belt);

    const roof = createGableRoofGroup(13.2, 9.8, 3.2, 0x1e3a8a, oakBeamMat, castShadow);
    roof.position.y = 7.48;
    house.add(roof);

    // Flanking Corner Stone Turrets
    for (const sx of [-5.8, 5.8]) {
      const turret = new THREE.Mesh(new THREE.BoxGeometry(2.8, 8.4, 3.2), stoneMat);
      turret.position.set(sx, 4.6, 3.8);
      turret.castShadow = castShadow;
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(2.3, 2.7, 4),
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.72 }),
      );
      cap.position.set(sx, 10.1, 3.8);
      cap.rotation.y = Math.PI / 4;
      const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), goldMat);
      spire.position.set(sx, 11.6, 3.8);
      house.add(turret, cap, spire);

      // Crimson Royal Banner on each turret
      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 2.4, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.75 }),
      );
      banner.position.set(sx, 5.4, 5.46);
      house.add(banner);
    }

    // Grand Double Entry Door + Balcony Overhang
    const doorway = createDetailedDoorway(2.3, 2.9, stoneMat, oakBeamMat, ironMat, lanternMat);
    doorway.position.set(0, 2.3, 4.38);
    const balcony = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.28, 1.4), oakBeamMat);
    balcony.position.set(0, 4.5, 4.9);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.65, 0.14), oakBeamMat);
    rail.position.set(0, 4.95, 5.55);
    house.add(doorway, balcony, rail);

    // Tall Multi-pane Windows
    for (const wx of [-2.8, 2.8]) {
      const wLow = createFramedWindow(1.25, 1.4, oakBeamMat, glassMat, shutterMat, true);
      wLow.position.set(wx, 2.55, 4.36);
      const wHigh = createFramedWindow(1.25, 1.35, oakBeamMat, glassMat, shutterMat, false);
      wHigh.position.set(wx, 6.05, 4.56);
      house.add(wLow, wHigh);
    }
    const centerWin = createFramedWindow(1.4, 1.45, oakBeamMat, glassMat, shutterMat, false);
    centerWin.position.set(0, 6.1, 4.56);
    house.add(centerWin);

    return house;
  }

  if (variant === 'forge') {
    // Big 11.2m wide x 8.4m deep Stone Forge + Open Covered Smithy Veranda
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.55, 8.6), stoneMat);
    plinth.position.y = 0.27;
    house.add(plinth);

    const hall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.4, 6.8), stoneMat);
    hall.position.set(-1.6, 2.7, -0.4);
    hall.castShadow = castShadow;
    hall.receiveShadow = true;
    house.add(hall);

    const roof = createGableRoofGroup(8.4, 7.6, 2.8, 0x7f1d1d, oakBeamMat, castShadow);
    roof.position.set(-1.6, 4.9, -0.4);
    house.add(roof);

    // Towering Blacksmith Chimney with glowing furnace base
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.75, 7.6, 1.75), stoneMat);
    chimney.position.set(1.2, 4.2, -2.5);
    chimney.castShadow = castShadow;
    const hearthOpening = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 1.0, 0.6),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.7 }),
    );
    hearthOpening.position.set(2.8, 1.15, -2.1);
    house.add(chimney, hearthOpening);

    // Open-air covered Smithy Patio on East side (+X)
    const smithyRoof = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.24, 6.6),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.82 }),
    );
    smithyRoof.position.set(3.8, 3.6, -0.2);
    smithyRoof.rotation.z = -0.24;
    smithyRoof.castShadow = castShadow;
    house.add(smithyRoof);

    for (const [px, pz] of [[5.5, 2.6], [5.5, -2.8]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.1, 0.28), oakBeamMat);
      post.position.set(px, 2.0, pz);
      house.add(post);
    }

    // Anvil, Stump & Weapon Rack under Smithy Porch
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.75, 8), oakBeamMat);
    stump.position.set(3.8, 0.85, 0.8);
    const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.45, 0.52), ironMat);
    anvil.position.set(3.8, 1.38, 0.8);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 0.95, 10), oakBeamMat);
    barrel.position.set(4.8, 0.95, 1.9);
    house.add(stump, anvil, barrel);

    // Front Door + Steps + Forge Windows
    const doorway = createDetailedDoorway(1.65, 2.55, oakBeamMat, shutterMat, ironMat, lanternMat);
    doorway.position.set(-1.6, 1.82, 3.04);
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 0.8), stoneMat);
    step.position.set(-1.6, 0.42, 3.6);
    house.add(doorway, step);

    const winL = createFramedWindow(1.1, 1.05, oakBeamMat, glassMat, shutterMat, false);
    winL.position.set(-3.9, 2.35, 3.04);
    const winSide = createFramedWindow(1.2, 1.1, oakBeamMat, glassMat, shutterMat, false);
    winSide.rotation.y = -Math.PI / 2;
    winSide.position.set(-5.24, 2.4, -0.4);
    house.add(winL, winSide);

    return house;
  }

  // Big Two-Story Cottage / Townhouse (~9.2m wide x 7.4m deep x 7.8m tall)
  const isTownhouse = variant === 'townhouse';
  const roofHex = isTownhouse ? 0x264178 : 0xb43f22;

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.55, 7.8), stoneMat);
  plinth.position.y = 0.27;
  plinth.receiveShadow = true;
  house.add(plinth);

  const lowerFloor = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.95, 6.8), stoneMat);
  lowerFloor.position.y = 2.0;
  lowerFloor.castShadow = castShadow;
  lowerFloor.receiveShadow = true;

  const upperFloor = new THREE.Mesh(new THREE.BoxGeometry(9.3, 2.45, 7.3), timberMat);
  upperFloor.position.y = 4.65;
  upperFloor.castShadow = castShadow;

  // Exposed Half-Timbered Framing Beams
  const beltBeam = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.24, 7.5), oakBeamMat);
  beltBeam.position.y = 3.46;
  house.add(lowerFloor, upperFloor, beltBeam);

  for (const bx of [-4.58, -1.6, 1.6, 4.58]) {
    const beamF = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.45, 0.14), oakBeamMat);
    beamF.position.set(bx, 4.65, 3.68);
    const beamB = beamF.clone();
    beamB.position.z = -3.68;
    house.add(beamF, beamB);
  }

  const roof = createGableRoofGroup(10.5, 8.2, 2.85, roofHex, oakBeamMat, castShadow);
  roof.position.y = 5.88;
  house.add(roof);

  // Dormer Window popping out of front roof slope
  const dormerBox = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.35, 1.6), timberMat);
  dormerBox.position.set(0, 6.75, 2.35);
  const dormerRoof = createGableRoofGroup(2.1, 1.9, 0.85, roofHex, oakBeamMat, castShadow);
  dormerRoof.position.set(0, 7.42, 2.35);
  const dormerWin = createFramedWindow(0.85, 0.85, oakBeamMat, glassMat, shutterMat, false);
  dormerWin.position.set(0, 6.72, 3.18);
  house.add(dormerBox, dormerRoof, dormerWin);

  // Tall Stone Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.05, 3.6, 1.05), stoneMat);
  chimney.position.set(2.8, 7.2, -1.6);
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.24, 1.3), oakBeamMat);
  chimneyCap.position.set(2.8, 9.05, -1.6);
  house.add(chimney, chimneyCap);

  // Wooden Front Porch Deck + Steps + Awning + Posts
  const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.32, 1.6), oakBeamMat);
  porchDeck.position.set(0, 0.46, 4.1);
  const porchStep = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.85), stoneMat);
  porchStep.position.set(0, 0.14, 5.15);
  const porchAwning = new THREE.Mesh(
    new THREE.BoxGeometry(4.7, 0.18, 2.1),
    new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.82 }),
  );
  porchAwning.position.set(0, 3.15, 4.25);
  porchAwning.rotation.x = 0.26;
  for (const px of [-2.0, 2.0]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.55, 0.22), oakBeamMat);
    post.position.set(px, 1.75, 4.72);
    house.add(post);
  }
  house.add(porchDeck, porchStep, porchAwning);

  // Detailed Doorway + Framed Windows on Front, Upper & Sides
  const doorway = createDetailedDoorway(1.5, 2.35, oakBeamMat, shutterMat, ironMat, lanternMat);
  doorway.position.set(0, 1.78, 3.44);
  house.add(doorway);

  for (const wx of [-2.85, 2.85]) {
    const wLow = createFramedWindow(1.1, 1.05, oakBeamMat, glassMat, shutterMat, true);
    wLow.position.set(wx, 2.05, 3.44);
    const wHigh = createFramedWindow(1.1, 1.0, oakBeamMat, glassMat, shutterMat, false);
    wHigh.position.set(wx, 4.7, 3.68);
    house.add(wLow, wHigh);
  }

  for (const sx of [-1, 1]) {
    const sideWin = createFramedWindow(1.2, 1.05, oakBeamMat, glassMat, shutterMat, true);
    sideWin.rotation.y = (sx * Math.PI) / 2;
    sideWin.position.set(sx * 4.44, 2.1, 0);
    const sideHigh = createFramedWindow(1.15, 1.0, oakBeamMat, glassMat, shutterMat, false);
    sideHigh.rotation.y = (sx * Math.PI) / 2;
    sideHigh.position.set(sx * 4.68, 4.7, 0);
    house.add(sideWin, sideHigh);
  }

  // Heraldic front banner beside porch for vivid anime town silhouette
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 1.55, 0.06),
    new THREE.MeshStandardMaterial({ color: isTownhouse ? 0x0284c7 : 0xb91c1c, roughness: 0.68 }),
  );
  banner.position.set(-1.32, 4.55, 3.74);
  const bannerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.09), goldMat);
  bannerTrim.position.set(-1.32, 5.36, 3.74);
  house.add(banner, bannerTrim);

  return house;
}

export function createWreckedCarriage(castShadow = true): THREE.Group {
  const carriageGroup = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.86 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x292524, metalness: 0.55, roughness: 0.45 });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.82 });

  const wagonBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.45, 4.2), woodMat);
  wagonBody.position.y = 1.1;
  wagonBody.rotation.z = 0.24;
  wagonBody.castShadow = castShadow;
  carriageGroup.add(wagonBody);

  const canopyRibs = new THREE.Mesh(
    new THREE.CylinderGeometry(1.25, 1.25, 3.8, 8, 1, true, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.9, side: THREE.DoubleSide }),
  );
  canopyRibs.rotation.x = Math.PI / 2;
  canopyRibs.rotation.z = 0.24;
  canopyRibs.position.set(-0.22, 1.85, 0);
  carriageGroup.add(canopyRibs);

  const wheelGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.16, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelA = new THREE.Mesh(wheelGeo, trimMat);
  wheelA.position.set(1.3, 0.75, 1.1);
  const wheelB = new THREE.Mesh(wheelGeo, trimMat);
  wheelB.position.set(-1.8, 0.12, -1.4);
  wheelB.rotation.z = Math.PI / 2 - 0.15;
  carriageGroup.add(wheelA, wheelB);

  const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.75, 0.85), crateMat);
  crate1.position.set(1.9, 0.38, -0.7);
  crate1.rotation.y = 0.4;
  const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.7), crateMat);
  crate2.position.set(-1.6, 0.3, 1.6);
  crate2.rotation.y = -0.3;
  carriageGroup.add(crate1, crate2);

  return carriageGroup;
}

export function createTavernGroup(textures: ProceduralTextureSet, castShadow = true): THREE.Group {
  // Grand 11.6m x 9.0m Two-Story Guild Tavern & Inn (entrance faces -Z toward plaza)
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stoneWall, roughness: 0.9 });
  const timberMat = new THREE.MeshStandardMaterial({ map: textures.timberWall, color: 0xf8f3eb, roughness: 0.82 });
  const oakMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
  const awningMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 });
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.82 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.32 });
  const glassMat = getSharedBuildingWindowMat();
  const lanternMat = getSharedBuildingLanternMat();

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.5, 9.6), stoneMat);
  plinth.position.y = 0.25;

  const lower = new THREE.Mesh(new THREE.BoxGeometry(11.0, 3.1, 8.2), stoneMat);
  lower.position.y = 2.05;
  lower.castShadow = castShadow;
  lower.receiveShadow = true;

  const upper = new THREE.Mesh(new THREE.BoxGeometry(11.6, 2.6, 8.8), timberMat);
  upper.position.y = 4.9;
  upper.castShadow = castShadow;

  const roof = createGableRoofGroup(12.8, 9.6, 3.1, 0xa8381d, oakMat, castShadow);
  roof.position.y = 6.2;

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.8, 1.2), stoneMat);
  chimney.position.set(-3.8, 7.6, 2.2);

  group.add(plinth, lower, upper, roof, chimney);

  // Wide Outdoor Veranda Awning + Dining Deck on -Z side
  const verandaDeck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.28, 3.2), oakMat);
  verandaDeck.position.set(0, 0.38, -5.6);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.18, 3.4), awningMat);
  awning.position.set(0, 3.4, -5.5);
  awning.rotation.x = -0.24;
  group.add(verandaDeck, awning);

  for (const px of [-4.4, -1.6, 1.6, 4.4]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.0, 0.24), oakMat);
    post.position.set(px, 1.85, -6.9);
    group.add(post);
  }

  // Front Tavern Entrance & Multi-pane Windows (facing -Z)
  const doorway = createDetailedDoorway(1.65, 2.45, oakMat, barrelMat, ironMat, lanternMat);
  doorway.rotation.y = Math.PI;
  doorway.position.set(0, 1.72, -4.16);
  group.add(doorway);

  for (const wx of [-3.4, 3.4]) {
    const wLow = createFramedWindow(1.3, 1.15, oakMat, glassMat, awningMat, true);
    wLow.rotation.y = Math.PI;
    wLow.position.set(wx, 2.1, -4.16);
    const wHigh = createFramedWindow(1.25, 1.05, oakMat, glassMat, awningMat, false);
    wHigh.rotation.y = Math.PI;
    wHigh.position.set(wx, 4.95, -4.44);
    group.add(wLow, wHigh);
  }
  const midHigh = createFramedWindow(1.35, 1.1, oakMat, glassMat, awningMat, false);
  midHigh.rotation.y = Math.PI;
  midHigh.position.set(0, 5.0, -4.44);
  group.add(midHigh);

  // Outdoor Patio Bar Counter, Dining Tables & Stacked Barrels
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.0, 0.75), oakMat);
  counter.position.set(2.6, 0.95, -5.0);
  group.add(counter);

  for (const [tx, tz] of [[-2.6, -5.4], [-2.6, -6.3]]) {
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.9), oakMat);
    tbl.position.set(tx, 1.15, tz);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.75, 0.32), oakMat);
    leg.position.set(tx, 0.75, tz);
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.11, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.7, roughness: 0.3 }),
    );
    mug.position.set(tx + 0.25, 1.32, tz);
    group.add(tbl, leg, mug);
  }

  for (const [bx, bz] of [[-4.8, -4.7], [-5.5, -4.1], [-4.8, -3.7]]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 10), barrelMat);
    barrel.position.set(bx, 0.85, bz);
    group.add(barrel);
  }

  // Swinging Guild Signboard
  const signPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.6), ironMat);
  signPost.position.set(2.4, 3.9, -4.9);
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.85, 0.12), oakMat);
  signBoard.position.set(2.4, 3.35, -5.4);
  group.add(signPost, signBoard);

  return group;
}

export function createBarnGroup(textures: ProceduralTextureSet, castShadow = true): THREE.Group {
  // Massive Working Granary Barn (11.6m wide x 14.4m deep x 9.6m tall) + Silo + Wagon
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x881c1c, roughness: 0.84 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.78 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stoneWall, roughness: 0.9 });
  const hayMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.92 });
  const oakMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.86 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.65, 14.4), stoneMat);
  base.position.y = 0.32;
  base.receiveShadow = true;

  const body = new THREE.Mesh(new THREE.BoxGeometry(10.8, 5.2, 13.6), woodMat);
  body.position.y = 3.25;
  body.castShadow = castShadow;
  body.receiveShadow = true;

  const roof = createGambrelRoofGroup(12.2, 14.4, 3.8, 0x374151, trimMat, castShadow);
  roof.position.y = 5.85;

  // Rooftop Cupola Vent
  const cupola = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.8), trimMat);
  cupola.position.y = 10.1;
  const cupolaCap = new THREE.Mesh(
    new THREE.ConeGeometry(1.5, 1.2, 4),
    new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.8 }),
  );
  cupolaCap.position.y = 11.4;
  cupolaCap.rotation.y = Math.PI / 4;

  // Cross-Braced Double Barn Doors (+Z)
  for (const dx of [-1.25, 1.25]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.6, 0.2), woodMat);
    door.position.set(dx, 2.45, 6.85);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.35, 3.75, 0.14), trimMat);
    frame.position.set(dx, 2.45, 6.82);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 0.24), trimMat);
    cross.position.set(dx, 2.45, 6.9);
    cross.rotation.z = dx < 0 ? 0.85 : -0.85;
    group.add(frame, door, cross);
  }

  // Upper Hayloft Door & Pulley Beam
  const loftDoor = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.7, 0.2), oakMat);
  loftDoor.position.set(0, 6.4, 6.88);
  const pulleyBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.8), oakMat);
  pulleyBeam.position.set(0, 8.1, 7.2);
  group.add(loftDoor, pulleyBeam);

  // Side Cylindrical Grain Silo
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 8.6, 14), stoneMat);
  silo.position.set(7.2, 4.3, -2.5);
  silo.castShadow = castShadow;
  const siloRoof = new THREE.Mesh(
    new THREE.ConeGeometry(2.45, 2.1, 14),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.45, roughness: 0.4 }),
  );
  siloRoof.position.set(7.2, 9.65, -2.5);
  group.add(silo, siloRoof);

  // Stacked Golden Hay Bales & Grain Sacks Outside
  for (const [hx, hy, hz] of [[-4.2, 0.65, 7.6], [-2.8, 0.65, 7.6], [-3.5, 1.45, 7.6], [4.2, 0.65, 7.8]]) {
    const bale = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.78, 0.95), hayMat);
    bale.position.set(hx, hy, hz);
    bale.castShadow = castShadow;
    group.add(bale);
  }

  group.add(base, body, roof, cupola, cupolaCap);
  return group;
}

export function createWellGroup(castShadow = true): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.86 });

  const curb = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.85, 12, 1, true), stoneMat);
  curb.position.y = 0.42;
  curb.castShadow = castShadow;

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(1.12, 12),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.15, metalness: 0.25 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.58;

  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.9, 0.16), woodMat);
  postL.position.set(-1.1, 1.35, 0);
  const postR = postL.clone();
  postR.position.x = 1.1;

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(1.75, 1.0, 4),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.82 }),
  );
  roof.position.y = 2.7;
  roof.rotation.y = Math.PI / 4;

  group.add(curb, water, postL, postR, roof);
  return group;
}

export function createWatchtowerGroup(textures: ProceduralTextureSet, castShadow = true): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stoneWall, roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 });
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.65, 4.6), stoneMat);
  plinth.position.y = 0.32;

  const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 6.4, 3.8), stoneMat);
  base.position.y = 3.5;
  base.castShadow = castShadow;
  base.receiveShadow = true;

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 2.0, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.86 }),
  );
  door.position.set(0, 1.4, 1.92);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.55, 5.0), woodMat);
  deck.position.y = 6.85;

  // Battlement Corner Posts & Parapet Rail
  for (const [cx, cz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.1, 0.45), woodMat);
    post.position.set(cx, 7.9, cz);
    group.add(post);
  }

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(4.0, 2.4, 4),
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.8 }),
  );
  roof.position.y = 9.95;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = castShadow;

  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.1, 0.08), bannerMat);
  banner.position.set(0, 5.1, 1.98);

  const brazier = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.22, 0.48, 8),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, metalness: 0.7, roughness: 0.4 }),
  );
  brazier.position.set(1.9, 7.35, 1.9);

  const ember = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.5 }),
  );
  ember.position.set(1.9, 7.65, 1.9);

  group.add(plinth, base, door, deck, roof, banner, brazier, ember);
  return group;
}

export function createRuinArchGroup(textures: ProceduralTextureSet, castShadow = true): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stoneWall, roughness: 0.94 });

  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.6, 1.5), stoneMat);
  pillarL.position.set(-2.8, 2.3, 0);
  pillarL.castShadow = castShadow;

  const pillarR = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.8, 1.5), stoneMat);
  pillarR.position.set(2.8, 1.9, 0);
  pillarR.rotation.z = -0.08;
  pillarR.castShadow = castShadow;

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.1, 1.6), stoneMat);
  lintel.position.set(-0.2, 4.7, 0);
  lintel.rotation.z = -0.09;
  lintel.castShadow = castShadow;

  group.add(pillarL, pillarR, lintel);
  return group;
}

function markSharedBoat<T extends THREE.BufferGeometry | THREE.Material>(obj: T): T {
  obj.userData.shared = true;
  return obj;
}

interface SharedBoatAssets {
  hullMat: THREE.MeshStandardMaterial;
  hullLightMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  benchMat: THREE.MeshStandardMaterial;
  deckMat: THREE.MeshStandardMaterial;
  oarMat: THREE.MeshStandardMaterial;
  waterlineMat: THREE.MeshStandardMaterial;
  stripeBlueMat: THREE.MeshStandardMaterial;
  crimsonMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  ropeMat: THREE.MeshStandardMaterial;
  sailMat: THREE.MeshStandardMaterial;
  sailStripeMat: THREE.MeshStandardMaterial;
  flagBlueMat: THREE.MeshStandardMaterial;
  flagCrimsonMat: THREE.MeshStandardMaterial;
  emblemMat: THREE.MeshStandardMaterial;
  crateMat: THREE.MeshStandardMaterial;
  lanternMat: THREE.MeshStandardMaterial;
  // Shared reusable geometries
  crateGeo: THREE.BoxGeometry;
  barrelGeo: THREE.CylinderGeometry;
  ropeCoilGeo: THREE.TorusGeometry;
  lanternBoxGeo: THREE.BoxGeometry;
  oarGeo: THREE.CylinderGeometry;
  oarBladeGeo: THREE.BoxGeometry;
  ribGeo: THREE.BoxGeometry;
  foamRingSkiffGeo: THREE.RingGeometry;
  foamRingShipGeo: THREE.RingGeometry;
  foamRingGalleonGeo: THREE.RingGeometry;
  bowWaveSkiffGeo: THREE.PlaneGeometry;
  bowWaveShipGeo: THREE.PlaneGeometry;
  stanchionGeo: THREE.BoxGeometry;
  helmWheelGeo: THREE.TorusGeometry;
  helmSpokeGeo: THREE.BoxGeometry;
  helmHubGeo: THREE.SphereGeometry;
}

let cachedBoatAssets: SharedBoatAssets | null = null;

function getSharedBoatAssets(): SharedBoatAssets {
  if (cachedBoatAssets) return cachedBoatAssets;
  cachedBoatAssets = {
    hullMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0x5c381c, roughness: 0.84 })),
    hullLightMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0x6f4726, roughness: 0.85 })),
    trimMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0x3b2312, roughness: 0.92 })),
    benchMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0x8b5e34, roughness: 0.84 })),
    deckMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0x936639, roughness: 0.82 })),
    oarMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0xa47148, roughness: 0.82 })),
    waterlineMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.72 })),
    stripeBlueMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.68, metalness: 0.08 })),
    crimsonMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.72, side: THREE.DoubleSide })),
    brassMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.82 })),
    ropeMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0xc8ad7f, roughness: 0.95 })),
    sailMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.78, side: THREE.DoubleSide })),
    sailStripeMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.76, side: THREE.DoubleSide })),
    flagBlueMat: markSharedBoat(
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x0369a1,
        emissiveIntensity: 0.35,
        side: THREE.DoubleSide,
      }),
    ),
    flagCrimsonMat: markSharedBoat(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x991b1b,
        emissiveIntensity: 0.35,
        side: THREE.DoubleSide,
      }),
    ),
    emblemMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.72, side: THREE.DoubleSide })),
    crateMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0x9c6e44, roughness: 0.86 })),
    lanternMat: markSharedBoat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.35,
        roughness: 0.28,
      }),
    ),
    crateGeo: markSharedBoat(new THREE.BoxGeometry(0.76, 0.66, 0.76)),
    barrelGeo: markSharedBoat(new THREE.CylinderGeometry(0.34, 0.34, 0.76, 8)),
    ropeCoilGeo: markSharedBoat(new THREE.TorusGeometry(0.24, 0.065, 6, 12)),
    lanternBoxGeo: markSharedBoat(new THREE.BoxGeometry(0.28, 0.34, 0.28)),
    oarGeo: markSharedBoat(new THREE.CylinderGeometry(0.035, 0.03, 2.55, 6)),
    oarBladeGeo: markSharedBoat(new THREE.BoxGeometry(0.18, 0.04, 0.62)),
    ribGeo: markSharedBoat(new THREE.BoxGeometry(1.48, 0.14, 0.1)),
    foamRingSkiffGeo: markSharedBoat(new THREE.RingGeometry(1.05, 1.85, 16)),
    foamRingShipGeo: markSharedBoat(new THREE.RingGeometry(2.25, 3.6, 20)),
    foamRingGalleonGeo: markSharedBoat(new THREE.RingGeometry(2.85, 4.4, 20)),
    bowWaveSkiffGeo: markSharedBoat(new THREE.PlaneGeometry(0.95, 2.8)),
    bowWaveShipGeo: markSharedBoat(new THREE.PlaneGeometry(1.85, 5.4)),
    stanchionGeo: markSharedBoat(new THREE.BoxGeometry(0.1, 0.56, 0.1)),
    helmWheelGeo: markSharedBoat(new THREE.TorusGeometry(0.5, 0.068, 6, 12)),
    helmSpokeGeo: markSharedBoat(new THREE.BoxGeometry(0.06, 1.18, 0.05)),
    helmHubGeo: markSharedBoat(new THREE.SphereGeometry(0.11, 6, 6)),
  };
  return cachedBoatAssets;
}

function createWakeVisuals(kind: 'skiff' | 'sloop' | 'galleon'): {
  foamRing: THREE.Mesh;
  bowWaveGroup: THREE.Group;
  foamMat: THREE.MeshBasicMaterial;
} {
  const a = getSharedBoatAssets();
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ringGeo =
    kind === 'galleon' ? a.foamRingGalleonGeo : kind === 'sloop' ? a.foamRingShipGeo : a.foamRingSkiffGeo;
  const foamRing = new THREE.Mesh(ringGeo, foamMat);
  foamRing.rotation.x = -Math.PI / 2;
  foamRing.scale.set(0.85, kind === 'skiff' ? 1.55 : kind === 'galleon' ? 1.9 : 1.75, 1);
  foamRing.position.set(0, kind === 'skiff' ? 0.03 : 0.05, 0);

  const bowWaveGroup = new THREE.Group();
  const waveGeo = kind === 'skiff' ? a.bowWaveSkiffGeo : a.bowWaveShipGeo;
  const waveZ = kind === 'skiff' ? -2.25 : kind === 'galleon' ? -5.85 : -5.1;
  const waveSpread = kind === 'skiff' ? 0.92 : kind === 'galleon' ? 2.15 : 1.85;
  const waveL = new THREE.Mesh(waveGeo, foamMat);
  waveL.rotation.x = -Math.PI / 2;
  waveL.rotation.z = -0.52;
  waveL.position.set(-waveSpread, kind === 'skiff' ? 0.05 : 0.08, waveZ);
  const waveR = new THREE.Mesh(waveGeo, foamMat);
  waveR.rotation.x = -Math.PI / 2;
  waveR.rotation.z = 0.52;
  waveR.position.set(waveSpread, kind === 'skiff' ? 0.05 : 0.08, waveZ);
  bowWaveGroup.add(waveL, waveR);
  return { foamRing, bowWaveGroup, foamMat };
}

function createHelmWheelPivot(): THREE.Group {
  const a = getSharedBoatAssets();
  const pivot = new THREE.Group();
  const rim = new THREE.Mesh(a.helmWheelGeo, a.trimMat);
  pivot.add(rim);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(a.helmSpokeGeo, a.brassMat);
    spoke.rotation.z = (i * Math.PI) / 4;
    pivot.add(spoke);
  }
  const hub = new THREE.Mesh(a.helmHubGeo, a.brassMat);
  pivot.add(hub);
  return pivot;
}

export interface BoatRig {
  group: THREE.Group;
  lanternMat: THREE.MeshStandardMaterial;
  oarLeftPivot?: THREE.Group;
  oarRightPivot?: THREE.Group;
  pennantMesh?: THREE.Mesh;
  foamMat?: THREE.MeshBasicMaterial;
  wakeRingMesh?: THREE.Mesh;
  bowWaveGroup?: THREE.Group;
  seatLocal?: { x: number; y: number; z: number };
}

export function createBoatGroup(
  castShadow = true,
  variant: 'skiff' | 'fishing' = 'skiff',
): BoatRig {
  const a = getSharedBoatAssets();
  const group = new THREE.Group();

  // Floor, keel & carved interior timber ribs
  const floor = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(1.56, 0.22, 3.7)), a.hullLightMat);
  floor.position.set(0, 0.08, 0);
  floor.castShadow = castShadow;
  floor.receiveShadow = true;

  const keel = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(0.24, 0.26, 4.3)), a.trimMat);
  keel.position.set(0, -0.06, -0.08);

  for (const rz of [-1.05, -0.35, 0.35, 1.05]) {
    const rib = new THREE.Mesh(a.ribGeo, a.trimMat);
    rib.position.set(0, 0.24, rz);
    group.add(rib);
  }

  // Side walls (gunwales), rails & waterline stripe
  const wallGeo = markSharedBoat(new THREE.BoxGeometry(0.16, 0.56, 3.7));
  const sideL = new THREE.Mesh(wallGeo, a.hullLightMat);
  sideL.position.set(-0.78, 0.36, 0);
  sideL.castShadow = castShadow;
  const sideR = new THREE.Mesh(wallGeo, a.hullLightMat);
  sideR.position.set(0.78, 0.36, 0);
  sideR.castShadow = castShadow;

  const railGeo = markSharedBoat(new THREE.BoxGeometry(0.22, 0.1, 3.85));
  const railL = new THREE.Mesh(railGeo, a.trimMat);
  railL.position.set(-0.8, 0.66, 0);
  const railR = new THREE.Mesh(railGeo, a.trimMat);
  railR.position.set(0.8, 0.66, 0);

  const stripeGeo = markSharedBoat(new THREE.BoxGeometry(0.05, 0.14, 3.72));
  const stripeL = new THREE.Mesh(stripeGeo, a.waterlineMat);
  stripeL.position.set(-0.87, 0.16, 0);
  const stripeR = new THREE.Mesh(stripeGeo, a.waterlineMat);
  stripeR.position.set(0.87, 0.16, 0);

  // Curved upturned bow (-Z forward) & brass crest trim
  const bowGeo = markSharedBoat(new THREE.BoxGeometry(0.18, 0.64, 1.22));
  const bowL = new THREE.Mesh(bowGeo, a.hullLightMat);
  bowL.position.set(-0.42, 0.43, -2.22);
  bowL.rotation.y = 0.66;
  const bowR = new THREE.Mesh(bowGeo, a.hullLightMat);
  bowR.position.set(0.42, 0.43, -2.22);
  bowR.rotation.y = -0.66;
  const prow = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(0.28, 1.05, 0.3)), a.trimMat);
  prow.position.set(0, 0.62, -2.68);
  prow.rotation.x = 0.28;
  const prowCap = new THREE.Mesh(markSharedBoat(new THREE.OctahedronGeometry(0.16, 0)), a.brassMat);
  prowCap.position.set(0, 1.18, -2.84);

  const bowDeck = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(1.18, 0.12, 0.94)), a.benchMat);
  bowDeck.position.set(0, 0.56, -1.72);
  const bowCleat = new THREE.Mesh(markSharedBoat(new THREE.CylinderGeometry(0.05, 0.07, 0.18, 6)), a.brassMat);
  bowCleat.position.set(0, 0.69, -1.92);
  const ropeCoil = new THREE.Mesh(a.ropeCoilGeo, a.ropeMat);
  ropeCoil.rotation.x = Math.PI / 2;
  ropeCoil.position.set(-0.35, 0.24, -1.25);

  const stern = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(1.76, 0.64, 0.2)), a.trimMat);
  stern.position.set(0, 0.4, 1.84);

  // Seats / benches
  const benchGeo = markSharedBoat(new THREE.BoxGeometry(1.48, 0.1, 0.42));
  const benchFwd = new THREE.Mesh(benchGeo, a.benchMat);
  benchFwd.position.set(0, 0.4, -0.78);
  const benchMid = new THREE.Mesh(benchGeo, a.benchMat);
  benchMid.position.set(0, 0.4, 0.32);
  const benchStern = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(1.48, 0.1, 0.55)), a.benchMat);
  benchStern.position.set(0, 0.44, 1.42);

  // Brass oarlock brackets + twin pivoting oars
  const lockGeo = markSharedBoat(new THREE.BoxGeometry(0.16, 0.18, 0.16));
  const lockL = new THREE.Mesh(lockGeo, a.brassMat);
  lockL.position.set(-0.82, 0.72, 0.16);
  const lockR = new THREE.Mesh(lockGeo, a.brassMat);
  lockR.position.set(0.82, 0.72, 0.16);

  const oarLeftPivot = new THREE.Group();
  oarLeftPivot.position.set(-0.82, 0.74, 0.16);
  const oarL = new THREE.Mesh(a.oarGeo, a.oarMat);
  oarL.rotation.z = Math.PI / 2;
  oarL.position.set(-1.02, 0, 0);
  const bladeL = new THREE.Mesh(a.oarBladeGeo, a.oarMat);
  bladeL.rotation.y = Math.PI / 2;
  bladeL.position.set(-2.14, 0, 0);
  oarLeftPivot.add(oarL, bladeL);
  oarLeftPivot.rotation.z = -0.18;

  const oarRightPivot = new THREE.Group();
  oarRightPivot.position.set(0.82, 0.74, 0.16);
  const oarR = new THREE.Mesh(a.oarGeo, a.oarMat);
  oarR.rotation.z = Math.PI / 2;
  oarR.position.set(1.02, 0, 0);
  const bladeR = new THREE.Mesh(a.oarBladeGeo, a.oarMat);
  bladeR.rotation.y = Math.PI / 2;
  bladeR.position.set(2.14, 0, 0);
  oarRightPivot.add(oarR, bladeR);
  oarRightPivot.rotation.z = 0.18;

  // Stern lantern post + fluttering cloth pennant + bow miniature lamp
  const post = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(0.1, 1.05, 0.1)), a.trimMat);
  post.position.set(0.56, 0.96, 1.72);
  const lantern = new THREE.Mesh(a.lanternBoxGeo, a.lanternMat);
  lantern.scale.setScalar(0.82);
  lantern.position.set(0.56, 1.54, 1.72);

  const penPole = new THREE.Mesh(markSharedBoat(new THREE.CylinderGeometry(0.03, 0.04, 1.25, 5)), a.trimMat);
  penPole.position.set(-0.56, 1.15, 1.72);
  const pennantMesh = new THREE.Mesh(markSharedBoat(new THREE.PlaneGeometry(0.88, 0.32)), a.flagBlueMat);
  pennantMesh.position.set(-0.56, 1.62, 2.15);
  pennantMesh.rotation.y = Math.PI / 2;

  const bowLamp = new THREE.Mesh(a.lanternBoxGeo, a.lanternMat);
  bowLamp.scale.setScalar(0.58);
  bowLamp.position.set(0, 0.96, -2.55);

  const wake = createWakeVisuals('skiff');

  group.add(
    floor,
    keel,
    sideL,
    sideR,
    railL,
    railR,
    stripeL,
    stripeR,
    bowL,
    bowR,
    prow,
    prowCap,
    bowDeck,
    bowCleat,
    ropeCoil,
    stern,
    benchFwd,
    benchMid,
    benchStern,
    lockL,
    lockR,
    oarLeftPivot,
    oarRightPivot,
    post,
    lantern,
    penPole,
    pennantMesh,
    bowLamp,
    wake.foamRing,
    wake.bowWaveGroup,
  );
  if (variant === 'fishing') {
    const rod = new THREE.Mesh(a.oarGeo, a.trimMat);
    rod.scale.set(0.55, 0.95, 0.55);
    rod.rotation.x = -0.92;
    rod.rotation.z = -0.32;
    rod.position.set(0.68, 1.15, -1.65);
    const basket = new THREE.Mesh(a.barrelGeo, a.crateMat);
    basket.scale.set(0.76, 0.56, 0.76);
    basket.position.set(0.32, 0.42, -0.78);
    const netCoil = new THREE.Mesh(a.ropeCoilGeo, a.ropeMat);
    netCoil.scale.set(1.25, 1.25, 1.6);
    netCoil.rotation.x = Math.PI * 0.5;
    netCoil.position.set(-0.36, 0.28, -0.92);
    group.add(rod, basket, netCoil);
  }
  return {
    group,
    lanternMat: a.lanternMat,
    oarLeftPivot,
    oarRightPivot,
    pennantMesh,
    foamMat: wake.foamMat,
    wakeRingMesh: wake.foamRing,
    bowWaveGroup: wake.bowWaveGroup,
    seatLocal: { x: 0, y: 0.44, z: 0.30 },
  };
}

export interface ShipRig {
  group: THREE.Group;
  sailMesh: THREE.Mesh;
  flagMesh: THREE.Mesh;
  lanternMat?: THREE.MeshStandardMaterial;
  jibSailMesh?: THREE.Mesh;
  wheelPivot?: THREE.Group;
  foamMat?: THREE.MeshBasicMaterial;
  wakeRingMesh?: THREE.Mesh;
  bowWaveGroup?: THREE.Group;
  seatLocal?: { x: number; y: number; z: number };
  crewGroup?: THREE.Group;
  crewFigures?: THREE.Object3D[];
  brazierFlame?: THREE.Mesh;
}

interface SharedCrewAssets {
  torsoGeo: THREE.CylinderGeometry;
  headGeo: THREE.SphereGeometry;
  hatGeo: THREE.CylinderGeometry;
  coatBlueMat: THREE.MeshStandardMaterial;
  coatRedMat: THREE.MeshStandardMaterial;
  coatTanMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  hatMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  flameMat: THREE.MeshStandardMaterial;
  brazierGeo: THREE.CylinderGeometry;
  flameGeo: THREE.OctahedronGeometry;
}

let cachedCrewAssets: SharedCrewAssets | null = null;

function getSharedCrewAssets(): SharedCrewAssets {
  if (cachedCrewAssets) return cachedCrewAssets;
  cachedCrewAssets = {
    torsoGeo: markSharedBoat(new THREE.CylinderGeometry(0.18, 0.24, 0.88, 6)),
    headGeo: markSharedBoat(new THREE.SphereGeometry(0.18, 7, 6)),
    hatGeo: markSharedBoat(new THREE.CylinderGeometry(0.24, 0.19, 0.18, 6)),
    coatBlueMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.85 })),
    coatRedMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.84 })),
    coatTanMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.88 })),
    skinMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.78 })),
    hatMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })),
    ironMat: markSharedBoat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.78 })),
    flameMat: markSharedBoat(
      new THREE.MeshStandardMaterial({
        color: 0xfb923c,
        emissive: 0xf97316,
        emissiveIntensity: 1.85,
        roughness: 0.25,
      }),
    ),
    brazierGeo: markSharedBoat(new THREE.CylinderGeometry(0.32, 0.2, 0.36, 7)),
    flameGeo: markSharedBoat(new THREE.OctahedronGeometry(0.2, 0)),
  };
  return cachedCrewAssets;
}

function makeCrewFigure(
  coatMat: THREE.MeshStandardMaterial,
  x: number,
  y: number,
  z: number,
  yaw: number,
): THREE.Group {
  const c = getSharedCrewAssets();
  const fig = new THREE.Group();
  const body = new THREE.Mesh(c.torsoGeo, coatMat);
  body.position.y = 0.44;
  const head = new THREE.Mesh(c.headGeo, c.skinMat);
  head.position.y = 1.02;
  const hat = new THREE.Mesh(c.hatGeo, c.hatMat);
  hat.position.y = 1.18;
  fig.add(body, head, hat);
  fig.position.set(x, y, z);
  fig.rotation.y = yaw;
  return fig;
}

/**
 * Low-poly crew presence + shipboard galley brazier/provisions props wrapped
 * in a single Group so callers can distance-cull cleanly beyond ~85m.
 */
export function createShipCrewGroup(kind: 'sloop' | 'galleon'): {
  group: THREE.Group;
  figures: THREE.Object3D[];
  brazierFlame?: THREE.Mesh;
} {
  const a = getSharedBoatAssets();
  const c = getSharedCrewAssets();
  const group = new THREE.Group();
  const figures: THREE.Object3D[] = [];

  if (kind === 'sloop') {
    const helmMate = makeCrewFigure(c.coatBlueMat, -0.78, 2.54, 2.75, 0.22);
    const bowMate = makeCrewFigure(c.coatTanMat, 0.65, 1.18, -2.1, -0.45);
    const waterCask = new THREE.Mesh(a.barrelGeo, a.waterlineMat);
    waterCask.position.set(-1.18, 1.56, -0.15);
    figures.push(helmMate, bowMate);
    group.add(helmMate, bowMate, waterCask);
    return { group, figures };
  }

  // Galleon: captain near quarterdeck rail, lookout in crow's nest, cook by galley brazier
  const captain = makeCrewFigure(c.coatRedMat, 0.92, 2.54, 2.8, -0.35);
  const lookout = makeCrewFigure(c.coatBlueMat, 0.12, 8.28, -0.5, 0);
  const cook = makeCrewFigure(c.coatTanMat, -0.78, 1.18, -0.25, Math.PI * 0.48);
  figures.push(captain, lookout, cook);

  const brazier = new THREE.Mesh(c.brazierGeo, c.ironMat);
  brazier.position.set(-0.22, 1.38, -0.28);
  const brazierFlame = new THREE.Mesh(c.flameGeo, c.flameMat);
  brazierFlame.position.set(-0.22, 1.68, -0.28);
  const waterCask = new THREE.Mesh(a.barrelGeo, a.waterlineMat);
  waterCask.position.set(-1.18, 1.56, 0.05);
  const rationCrate = new THREE.Mesh(a.crateGeo, a.crateMat);
  rationCrate.scale.setScalar(0.84);
  rationCrate.position.set(1.18, 1.48, 0.95);

  group.add(captain, lookout, cook, brazier, brazierFlame, waterCask, rationCrate);
  return { group, figures, brazierFlame };
}

export function createShipGroup(castShadow = true, includeCrew = true): ShipRig {
  const a = getSharedBoatAssets();
  const group = new THREE.Group();

  // Layered flared hull silhouette (keel + lower hull + flared upper strakes + coastal stripe)
  const keel = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(0.45, 0.78, 10.6)), a.trimMat);
  keel.position.set(0, -0.45, -0.35);
  const lowerHull = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(3.4, 1.15, 9.2)), a.hullMat);
  lowerHull.position.set(0, 0.15, 0);
  lowerHull.castShadow = castShadow;
  lowerHull.receiveShadow = true;
  const upperHull = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(3.98, 0.64, 9.45)), a.hullMat);
  upperHull.position.set(0, 0.78, 0);
  upperHull.castShadow = castShadow;
  upperHull.receiveShadow = true;
  const hullStripe = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(4.08, 0.24, 9.48)), a.stripeBlueMat);
  hullStripe.position.set(0, 0.88, 0);

  const deck = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(3.85, 0.2, 9.45)), a.deckMat);
  deck.position.set(0, 1.08, 0);
  deck.receiveShadow = true;

  // Raised gunwales, deck rail stanchions & brass rail caps
  const bulwarkGeo = markSharedBoat(new THREE.BoxGeometry(0.24, 0.84, 9.35));
  const bwL = new THREE.Mesh(bulwarkGeo, a.trimMat);
  bwL.position.set(-1.92, 1.5, 0);
  bwL.castShadow = castShadow;
  const bwR = new THREE.Mesh(bulwarkGeo, a.trimMat);
  bwR.position.set(1.92, 1.5, 0);
  bwR.castShadow = castShadow;
  const railCapGeo = markSharedBoat(new THREE.BoxGeometry(0.32, 0.12, 9.45));
  const capL = new THREE.Mesh(railCapGeo, a.brassMat);
  capL.position.set(-1.92, 1.94, 0);
  const capR = new THREE.Mesh(railCapGeo, a.brassMat);
  capR.position.set(1.92, 1.94, 0);
  for (const sz of [-3.4, -1.7, 0, 1.7]) {
    const stL = new THREE.Mesh(a.stanchionGeo, a.trimMat);
    stL.position.set(-1.82, 1.66, sz);
    const stR = new THREE.Mesh(a.stanchionGeo, a.trimMat);
    stR.position.set(1.82, 1.66, sz);
    group.add(stL, stR);
  }

  // Curved tapered bow (-Z forward) + sculpted golden figurehead/prow crest + bowsprit + bow lantern
  const bowGeo = markSharedBoat(new THREE.BoxGeometry(0.36, 1.95, 2.85));
  const bowL = new THREE.Mesh(bowGeo, a.hullMat);
  bowL.position.set(-1.08, 0.92, -5.5);
  bowL.rotation.y = 0.66;
  const bowR = new THREE.Mesh(bowGeo, a.hullMat);
  bowR.position.set(1.08, 0.92, -5.5);
  bowR.rotation.y = -0.66;
  const bowStem = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(0.42, 2.48, 0.62)), a.trimMat);
  bowStem.position.set(0, 1.12, -6.58);
  bowStem.rotation.x = 0.25;
  const bowDeck = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(2.9, 0.28, 2.65)), a.deckMat);
  bowDeck.position.set(0, 1.38, -4.95);
  const figurehead = new THREE.Mesh(markSharedBoat(new THREE.OctahedronGeometry(0.46, 0)), a.brassMat);
  figurehead.scale.set(0.75, 1.35, 1.2);
  figurehead.position.set(0, 2.02, -6.96);
  const crestWingGeo = markSharedBoat(new THREE.BoxGeometry(0.12, 0.36, 0.72));
  const wingL = new THREE.Mesh(crestWingGeo, a.brassMat);
  wingL.position.set(-0.34, 2.05, -6.82);
  wingL.rotation.y = 0.42;
  const wingR = new THREE.Mesh(crestWingGeo, a.brassMat);
  wingR.position.set(0.34, 2.05, -6.82);
  wingR.rotation.y = -0.42;
  const bowsprit = new THREE.Mesh(markSharedBoat(new THREE.CylinderGeometry(0.11, 0.19, 5.2, 7)), a.trimMat);
  bowsprit.rotation.x = Math.PI * 0.41;
  bowsprit.position.set(0, 2.32, -7.7);
  const bowLantern = new THREE.Mesh(a.lanternBoxGeo, a.lanternMat);
  bowLantern.scale.setScalar(1.15);
  bowLantern.position.set(0, 2.85, -9.65);

  // Raised stern quarterdeck + cabin windows + rotating spoked helm wheel + twin stern lanterns
  const quarterDeck = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(4.08, 1.5, 3.35)), a.hullMat);
  quarterDeck.position.set(0, 1.75, 3.5);
  quarterDeck.castShadow = castShadow;
  const sternTrim = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(4.2, 0.24, 3.5)), a.trimMat);
  sternTrim.position.set(0, 2.54, 3.5);
  const windowGeo = markSharedBoat(new THREE.BoxGeometry(0.62, 0.46, 0.12));
  const winL = new THREE.Mesh(windowGeo, a.lanternMat);
  winL.position.set(-1.12, 1.82, 5.18);
  const winM = new THREE.Mesh(windowGeo, a.lanternMat);
  winM.position.set(0, 1.88, 5.18);
  const winR = new THREE.Mesh(windowGeo, a.lanternMat);
  winR.position.set(1.12, 1.82, 5.18);

  const helmPost = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(0.24, 0.98, 0.24)), a.trimMat);
  helmPost.position.set(0, 3.04, 2.48);
  const wheelPivot = createHelmWheelPivot();
  wheelPivot.position.set(0, 3.32, 2.36);

  // Main mast + crow's nest + yardarms + billowing square sail + azure crest band
  const mast = new THREE.Mesh(markSharedBoat(new THREE.CylinderGeometry(0.19, 0.28, 10.6, 8)), a.trimMat);
  mast.position.set(0, 6.05, -0.5);
  mast.castShadow = castShadow;

  const crowsNest = new THREE.Mesh(markSharedBoat(new THREE.CylinderGeometry(0.84, 0.68, 0.62, 8)), a.trimMat);
  crowsNest.position.set(0, 8.25, -0.5);

  const yardarm = new THREE.Mesh(markSharedBoat(new THREE.CylinderGeometry(0.1, 0.1, 7.2, 7)), a.trimMat);
  yardarm.rotation.z = Math.PI / 2;
  yardarm.position.set(0, 7.28, -0.58);
  const lowYard = new THREE.Mesh(markSharedBoat(new THREE.CylinderGeometry(0.08, 0.08, 6.4, 7)), a.trimMat);
  lowYard.rotation.z = Math.PI / 2;
  lowYard.position.set(0, 2.95, -0.95);

  const sailGeo = markSharedBoat(new THREE.PlaneGeometry(6.4, 4.6, 5, 3));
  const posAttr = sailGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const billow = Math.cos((x / 3.2) * (Math.PI * 0.5)) * Math.cos((y / 2.3) * (Math.PI * 0.5)) * -1.12;
    posAttr.setZ(i, billow);
  }
  sailGeo.computeVertexNormals();
  const sailMesh = new THREE.Mesh(sailGeo, a.sailMat);
  sailMesh.position.set(0, 5.05, -0.64);
  const crestBand = new THREE.Mesh(markSharedBoat(new THREE.PlaneGeometry(6.15, 0.66)), a.emblemMat);
  crestBand.position.set(0, 0.1, -0.88);
  sailMesh.add(crestBand);

  // Fore-jib triangular sail connecting mast head to bowsprit
  const jibShape = new THREE.Shape();
  jibShape.moveTo(0, 0);
  jibShape.lineTo(4.2, 0.2);
  jibShape.lineTo(0.2, 4.5);
  jibShape.closePath();
  const jibSailMesh = new THREE.Mesh(markSharedBoat(new THREE.ShapeGeometry(jibShape)), a.sailMat);
  jibSailMesh.rotation.y = Math.PI * 0.5;
  jibSailMesh.position.set(0, 2.85, -3.55);

  // Standing rigging shrouds (mast-to-gunwale + forestay)
  const shroudGeo = markSharedBoat(new THREE.CylinderGeometry(0.032, 0.032, 7.6, 5));
  const shroudL = new THREE.Mesh(shroudGeo, a.ropeMat);
  shroudL.position.set(-1.12, 4.9, -0.2);
  shroudL.rotation.z = -0.26;
  const shroudR = new THREE.Mesh(shroudGeo, a.ropeMat);
  shroudR.position.set(1.12, 4.9, -0.2);
  shroudR.rotation.z = 0.26;
  const forestay = new THREE.Mesh(markSharedBoat(new THREE.CylinderGeometry(0.035, 0.035, 9.6, 5)), a.ropeMat);
  forestay.position.set(0, 5.4, -4.6);
  forestay.rotation.x = 0.82;

  // Masthead pennant flag
  const flagMesh = new THREE.Mesh(markSharedBoat(new THREE.PlaneGeometry(2.6, 0.84)), a.flagBlueMat);
  flagMesh.position.set(0, 11.2, 0.65);
  flagMesh.rotation.y = Math.PI / 2;

  // Twin stern lanterns, brass capstan, coiled rope, cargo crates & barrels
  const lanternL = new THREE.Mesh(a.lanternBoxGeo, a.lanternMat);
  lanternL.scale.setScalar(1.3);
  lanternL.position.set(-1.35, 3.35, 5.05);
  const lanternR = new THREE.Mesh(a.lanternBoxGeo, a.lanternMat);
  lanternR.scale.setScalar(1.3);
  lanternR.position.set(1.35, 3.35, 5.05);
  const capstan = new THREE.Mesh(markSharedBoat(new THREE.CylinderGeometry(0.28, 0.34, 0.72, 8)), a.brassMat);
  capstan.position.set(0, 1.54, -2.55);
  const deckRope = new THREE.Mesh(a.ropeCoilGeo, a.ropeMat);
  deckRope.scale.setScalar(1.35);
  deckRope.rotation.x = Math.PI / 2;
  deckRope.position.set(0.95, 1.24, -2.4);
  const barrel1 = new THREE.Mesh(a.barrelGeo, a.deckMat);
  barrel1.position.set(-1.18, 1.56, 0.9);
  const barrel2 = new THREE.Mesh(a.barrelGeo, a.deckMat);
  barrel2.position.set(1.18, 1.56, -1.6);
  const crate1 = new THREE.Mesh(a.crateGeo, a.crateMat);
  crate1.position.set(-1.05, 1.51, -1.5);
  crate1.rotation.y = 0.22;

  const wake = createWakeVisuals('sloop');

  group.add(
    keel,
    lowerHull,
    upperHull,
    hullStripe,
    deck,
    bwL,
    bwR,
    capL,
    capR,
    bowL,
    bowR,
    bowStem,
    bowDeck,
    figurehead,
    wingL,
    wingR,
    bowsprit,
    bowLantern,
    quarterDeck,
    sternTrim,
    winL,
    winM,
    winR,
    helmPost,
    wheelPivot,
    mast,
    crowsNest,
    yardarm,
    lowYard,
    sailMesh,
    jibSailMesh,
    shroudL,
    shroudR,
    forestay,
    flagMesh,
    lanternL,
    lanternR,
    capstan,
    deckRope,
    barrel1,
    barrel2,
    crate1,
    wake.foamRing,
    wake.bowWaveGroup,
  );
  const crew = includeCrew ? createShipCrewGroup('sloop') : null;
  if (crew) group.add(crew.group);
  return {
    group,
    sailMesh,
    flagMesh,
    lanternMat: a.lanternMat,
    jibSailMesh,
    wheelPivot,
    foamMat: wake.foamMat,
    wakeRingMesh: wake.foamRing,
    bowWaveGroup: wake.bowWaveGroup,
    seatLocal: { x: 0, y: 2.66, z: 3.05 },
    crewGroup: crew?.group,
    crewFigures: crew?.figures,
    brazierFlame: crew?.brazierFlame,
  };
}

/**
 * Layered Merchant Galleon (ambient sea-lane trader + boardable flagship)
 * reusing shared ship geometries & materials with crimson striped sails,
 * double-tier stern cabin, side lanterns, and clear elevated helm platform.
 */
export function createMerchantGalleonGroup(castShadow = false): ShipRig {
  const a = getSharedBoatAssets();
  const base = createShipGroup(castShadow, false);
  const g = base.group;

  // Replace default coastal wake visuals with larger galleon foam ring
  if (base.wakeRingMesh) g.remove(base.wakeRingMesh);
  if (base.bowWaveGroup) g.remove(base.bowWaveGroup);
  const wake = createWakeVisuals('galleon');
  g.add(wake.foamRing, wake.bowWaveGroup);

  // Layered crimson-and-gold upper stern cabin shifted aft so helm deck stays unobstructed
  const upperCabin = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(3.85, 1.35, 2.0)), a.crimsonMat);
  upperCabin.position.set(0, 3.25, 4.55);
  const cabinRoof = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(4.1, 0.24, 2.24)), a.brassMat);
  cabinRoof.position.set(0, 3.98, 4.55);
  const gWinGeo = markSharedBoat(new THREE.BoxGeometry(0.55, 0.42, 0.14));
  for (const wx of [-1.15, 0, 1.15]) {
    const w = new THREE.Mesh(gWinGeo, a.lanternMat);
    w.position.set(wx, 3.26, 5.56);
    g.add(w);
  }

  // Twin side lanterns illuminating the midship cargo deck
  const sideLanternGeo = a.lanternBoxGeo;
  const slL = new THREE.Mesh(sideLanternGeo, a.lanternMat);
  slL.position.set(-2.12, 2.38, -0.4);
  const slR = new THREE.Mesh(sideLanternGeo, a.lanternMat);
  slR.position.set(2.12, 2.38, -0.4);

  // Extra striped crimson bands on the billowing main sail + merchant pennant
  const stripe1 = new THREE.Mesh(markSharedBoat(new THREE.PlaneGeometry(6.2, 0.58)), a.sailStripeMat);
  stripe1.position.set(0, 1.18, -0.78);
  const stripe2 = new THREE.Mesh(markSharedBoat(new THREE.PlaneGeometry(6.2, 0.58)), a.sailStripeMat);
  stripe2.position.set(0, -1.05, -0.78);
  base.sailMesh.add(stripe1, stripe2);
  base.flagMesh.material = a.flagCrimsonMat;

  // Stacked merchant cargo crates on main deck
  const cStack1 = new THREE.Mesh(a.crateGeo, a.crateMat);
  cStack1.position.set(0.95, 1.52, -0.35);
  const cStack2 = new THREE.Mesh(a.crateGeo, a.crateMat);
  cStack2.scale.setScalar(0.84);
  cStack2.position.set(0.92, 2.1, -0.32);

  const crew = createShipCrewGroup('galleon');
  g.add(upperCabin, cabinRoof, slL, slR, cStack1, cStack2, crew.group);
  g.scale.setScalar(1.08);

  return {
    group: g,
    sailMesh: base.sailMesh,
    flagMesh: base.flagMesh,
    lanternMat: a.lanternMat,
    jibSailMesh: base.jibSailMesh,
    wheelPivot: base.wheelPivot,
    foamMat: wake.foamMat,
    wakeRingMesh: wake.foamRing,
    bowWaveGroup: wake.bowWaveGroup,
    seatLocal: { x: 0, y: 2.87, z: 3.18 },
    crewGroup: crew.group,
    crewFigures: crew.figures,
    brazierFlame: crew.brazierFlame,
  };
}

export interface ShipwreckRig {
  group: THREE.Group;
  salvageLantern: THREE.Mesh;
  lanternMat: THREE.MeshStandardMaterial;
}

/**
 * Grounded broken wooden hull for coastal shallows, sandbars, rocky coves, and reef edges.
 * Reuses shared boat materials/geometries for minimal memory & draw-call impact.
 */
export function createShipwreckGroup(
  variant: 'cove' | 'sandbar' | 'reef',
  castShadow = false,
): ShipwreckRig {
  const a = getSharedBoatAssets();
  const group = new THREE.Group();

  // Broken lower hull half-buried into sand/reef with splintered bow & deck planks
  const hullCore = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(3.2, 1.35, 6.8)), a.hullMat);
  hullCore.position.set(0, 0.35, 0);
  hullCore.castShadow = castShadow;
  hullCore.receiveShadow = true;

  const sideBreakL = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(0.28, 1.5, 5.4)), a.trimMat);
  sideBreakL.position.set(-1.55, 0.85, -0.35);
  sideBreakL.rotation.z = -0.14;
  const sideBreakR = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(0.28, 1.05, 4.1)), a.trimMat);
  sideBreakR.position.set(1.52, 0.62, 0.75);
  sideBreakR.rotation.z = 0.22;

  const brokenDeck = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(2.9, 0.2, 4.8)), a.deckMat);
  brokenDeck.position.set(-0.08, 1.02, 0.4);
  brokenDeck.rotation.x = 0.08;

  // Exposed curved ribs near the smashed bow
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(a.ribGeo, a.trimMat);
    rib.scale.set(1.85, 2.2, 1.2);
    rib.position.set(0, 0.92 + i * 0.06, -2.55 + i * 0.85);
    rib.rotation.z = i === 1 ? -0.18 : 0.14;
    group.add(rib);
  }

  // Snapped mast stump + fallen timber + tattered sail cloth
  const mastStump = new THREE.Mesh(markSharedBoat(new THREE.CylinderGeometry(0.16, 0.24, 3.4, 7)), a.trimMat);
  mastStump.position.set(0, 2.2, -0.45);
  mastStump.rotation.z = 0.28;
  mastStump.rotation.x = -0.12;
  const fallenMast = new THREE.Mesh(markSharedBoat(new THREE.CylinderGeometry(0.11, 0.15, 5.8, 6)), a.trimMat);
  fallenMast.position.set(1.85, 0.45, -1.65);
  fallenMast.rotation.z = Math.PI * 0.46;
  fallenMast.rotation.y = 0.55;
  const tatteredSail = new THREE.Mesh(markSharedBoat(new THREE.PlaneGeometry(2.8, 1.65)), a.sailMat);
  tatteredSail.position.set(1.65, 0.62, -1.45);
  tatteredSail.rotation.x = -Math.PI * 0.44;
  tatteredSail.rotation.z = 0.42;

  // Salvageable spilled crates, barrels, coiled rope & glowing lantern marker
  const crate1 = new THREE.Mesh(a.crateGeo, a.crateMat);
  crate1.position.set(2.35, 0.34, 2.05);
  crate1.rotation.y = 0.5;
  const crate2 = new THREE.Mesh(a.crateGeo, a.crateMat);
  crate2.scale.setScalar(0.8);
  crate2.position.set(-1.95, 0.28, 2.2);
  crate2.rotation.y = -0.4;
  const barrel1 = new THREE.Mesh(a.barrelGeo, variant === 'reef' ? a.waterlineMat : a.deckMat);
  barrel1.position.set(2.65, 0.38, 0.95);
  barrel1.rotation.z = Math.PI * 0.45;
  const barrel2 = new THREE.Mesh(a.barrelGeo, a.deckMat);
  barrel2.position.set(-0.65, 1.38, 1.15);
  const rope = new THREE.Mesh(a.ropeCoilGeo, a.ropeMat);
  rope.rotation.x = Math.PI * 0.5;
  rope.position.set(0.85, 1.15, 1.55);

  const lanternMat = a.lanternMat.clone();
  const lanternPost = new THREE.Mesh(markSharedBoat(new THREE.BoxGeometry(0.12, 1.35, 0.12)), a.trimMat);
  lanternPost.position.set(2.25, 0.72, 2.55);
  const salvageLantern = new THREE.Mesh(a.lanternBoxGeo, lanternMat);
  salvageLantern.scale.setScalar(1.22);
  salvageLantern.position.set(2.25, 1.48, 2.55);

  group.add(
    hullCore,
    sideBreakL,
    sideBreakR,
    brokenDeck,
    mastStump,
    fallenMast,
    tatteredSail,
    crate1,
    crate2,
    barrel1,
    barrel2,
    rope,
    lanternPost,
    salvageLantern,
  );
  return { group, salvageLantern, lanternMat };
}

export function createDockPierGroup(length = 12, castShadow = true): THREE.Group {
  const group = new THREE.Group();
  const plankMat = new THREE.MeshStandardMaterial({ color: 0x7c5634, roughness: 0.9 });
  const pilingMat = new THREE.MeshStandardMaterial({ color: 0x4b321d, roughness: 0.95 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc8ad7f, roughness: 0.95 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.25,
  });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.32, length), plankMat);
  deck.position.set(0, 0.55, 0);
  deck.receiveShadow = true;
  deck.castShadow = castShadow;
  group.add(deck);

  // Side timber curb rails for crisp pier silhouette
  const curbGeo = new THREE.BoxGeometry(0.22, 0.22, length);
  const curbL = new THREE.Mesh(curbGeo, pilingMat);
  curbL.position.set(-1.78, 0.78, 0);
  const curbR = new THREE.Mesh(curbGeo, pilingMat);
  curbR.position.set(1.78, 0.78, 0);
  group.add(curbL, curbR);

  // Deep-seated seabed pilings (zero floating gap even in deep water!)
  const pilingGeo = new THREE.CylinderGeometry(0.2, 0.23, 10.6, 7);
  const braceGeo = new THREE.BoxGeometry(3.5, 0.2, 0.24);
  const steps = Math.max(2, Math.floor(length / 4));
  for (let i = 0; i <= steps; i++) {
    const z = -length * 0.45 + (i / steps) * (length * 0.9);
    const pL = new THREE.Mesh(pilingGeo, pilingMat);
    pL.position.set(-1.68, -4.4, z);
    const pR = new THREE.Mesh(pilingGeo, pilingMat);
    pR.position.set(1.68, -4.4, z);
    const brace = new THREE.Mesh(braceGeo, pilingMat);
    brace.position.set(0, 0.2, z);
    group.add(pL, pR, brace);
  }

  // Mooring bollards with coiled ropes & end hanging lanterns
  const bollardGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.92, 7);
  const bL = new THREE.Mesh(bollardGeo, pilingMat);
  bL.position.set(-1.55, 1.05, length * 0.42);
  const bR = new THREE.Mesh(bollardGeo, pilingMat);
  bR.position.set(1.55, 1.05, length * 0.42);
  const ropeL = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 6, 10), ropeMat);
  ropeL.rotation.x = Math.PI / 2;
  ropeL.position.set(-1.55, 0.95, length * 0.42);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.85, 0.18), pilingMat);
  post.position.set(1.55, 1.62, length * 0.46);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.1), pilingMat);
  arm.position.set(1.32, 2.48, length * 0.46);
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.3), lanternMat);
  lantern.position.set(1.12, 2.26, length * 0.46);
  group.add(bL, bR, ropeL, post, arm, lantern);

  return group;
}

export interface WaystoneShrineRig {
  group: THREE.Group;
  crystal: THREE.Mesh;
  ringMesh: THREE.Mesh;
  glowMat: THREE.MeshStandardMaterial;
}

export function createWaystoneShrineGroup(castShadow = true): WaystoneShrineRig {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, metalness: 0.08 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92, metalness: 0.12 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    emissive: 0x475569,
    emissiveIntensity: 0.6,
    roughness: 0.25,
    metalness: 0.35,
  });

  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.45, 0.42, 8), darkStoneMat);
  base1.position.y = 0.21;
  base1.receiveShadow = true;
  base1.castShadow = castShadow;

  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.72, 0.36, 8), stoneMat);
  base2.position.y = 0.58;
  base2.receiveShadow = true;

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.82, 1.1, 6), darkStoneMat);
  pedestal.position.y = 1.25;
  pedestal.castShadow = castShadow;

  // Flanking rune pillars
  const pillarGeo = new THREE.BoxGeometry(0.38, 2.35, 0.38);
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const pillar = new THREE.Mesh(pillarGeo, stoneMat);
    pillar.position.set(Math.cos(ang) * 1.48, 1.58, Math.sin(ang) * 1.48);
    pillar.rotation.y = -ang;
    pillar.castShadow = castShadow;
    group.add(pillar);
  }

  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 24), glowMat);
  ringMesh.position.y = 2.65;
  ringMesh.rotation.x = Math.PI * 0.5;

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 0), glowMat);
  crystal.scale.set(0.75, 1.38, 0.75);
  crystal.position.y = 2.85;

  group.add(base1, base2, pedestal, ringMesh, crystal);
  return { group, crystal, ringMesh, glowMat };
}
