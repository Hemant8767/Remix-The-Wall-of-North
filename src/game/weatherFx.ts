import * as THREE from 'three';
import type { BiomeId, WeatherKind } from './types';
import { computeWeatherParticleProfile } from './weatherRules';

interface ParticleSeed {
  rx: number;
  ry: number;
  rz: number;
  speedMul: number;
  swirlPhase: number;
  scale: number;
  tintMix: number;
}

interface SplashSeed {
  rx: number;
  ry: number;
  rz: number;
  phase: number;
  speedMul: number;
  scale: number;
  tintMix: number;
}

export interface WeatherFxUpdateParams {
  dt: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  cameraYaw: number;
  kind: WeatherKind;
  biome: BiomeId;
  intensity: number;
  windSpeed: number;
  visible: boolean;
  atmoIndex: number;
  visibilityRange: number;
  visibilityPct?: number;
  snap?: boolean;
  qualityScale?: number;
  sampleSurfaceY?: (x: number, z: number) => number;
}

const SNOW_COUNT = 380;
const HAZE_COUNT = 28;
const RAIN_COUNT = 360;
const RAIN_SPLASH_COUNT = 72;
const SAND_COUNT = 180;
const PETAL_COUNT = 135;
const BREEZE_COUNT = 64;

const _dummy = new THREE.Object3D();
const _targetPrimary = new THREE.Color();
const _targetSecondary = new THREE.Color();
const _targetHaze = new THREE.Color();
const _targetSplash = new THREE.Color();
const _instanceTint = new THREE.Color();
const _petalPinkA = new THREE.Color(0xfbcfe8);
const _petalPinkB = new THREE.Color(0xf472b6);
const _petalBlush = new THREE.Color(0xfff1f2);

function wrapCoord(val: number, center: number, span: number, half: number): number {
  const rel = val - center;
  const wrapped = ((((rel + half) % span) + span) % span) - half;
  return center + wrapped;
}

function createSeeds(count: number, seedOffset: number): ParticleSeed[] {
  const out: ParticleSeed[] = [];
  let s = (1337 + seedOffset * 7919) >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    out.push({
      rx: (rand() - 0.5) * 36,
      ry: rand() * 16,
      rz: (rand() - 0.5) * 36,
      speedMul: 0.74 + rand() * 0.58,
      swirlPhase: rand() * Math.PI * 2,
      scale: 0.65 + rand() * 0.8,
      tintMix: rand(),
    });
  }
  return out;
}

function createSplashSeeds(count: number, seedOffset: number): SplashSeed[] {
  const out: SplashSeed[] = [];
  let s = (4242 + seedOffset * 6133) >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    out.push({
      rx: (rand() - 0.5) * 24,
      ry: 0,
      rz: (rand() - 0.5) * 24,
      phase: rand(),
      speedMul: 1.5 + rand() * 1.15,
      scale: 0.75 + rand() * 0.7,
      tintMix: rand(),
    });
  }
  return out;
}

function createSoftMistTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 128, 64);
  ctx.save();
  ctx.scale(2, 1);
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.5, 'rgba(246, 250, 255, 0.36)');
  grad.addColorStop(1, 'rgba(246, 250, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSnowCrystalTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 64, 64);

  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.38, 'rgba(255, 255, 255, 0.52)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  ctx.save();
  ctx.translate(32, 32);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -21);
    ctx.stroke();

    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-4.5, -13);
    ctx.lineTo(0, -17);
    ctx.lineTo(4.5, -13);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSakuraPetalTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 64, 64);

  ctx.save();
  ctx.translate(32, 34);
  const grad = ctx.createRadialGradient(0, -2, 2, 0, -2, 24);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.7, 'rgba(255, 240, 246, 0.92)');
  grad.addColorStop(1, 'rgba(255, 228, 240, 0)');
  ctx.fillStyle = grad;

  // Classic notched sakura petal silhouette
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.bezierCurveTo(-18, 6, -20, -16, -5, -20);
  ctx.lineTo(0, -12);
  ctx.lineTo(5, -20);
  ctx.bezierCurveTo(20, -16, 18, 6, 0, 18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRainStreakTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 32, 128);

  const vert = ctx.createLinearGradient(0, 4, 0, 124);
  vert.addColorStop(0, 'rgba(255, 255, 255, 0)');
  vert.addColorStop(0.35, 'rgba(255, 255, 255, 0.48)');
  vert.addColorStop(0.84, 'rgba(255, 255, 255, 0.92)');
  vert.addColorStop(0.95, 'rgba(255, 255, 255, 1)');
  vert.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.save();
  ctx.fillStyle = vert;
  ctx.beginPath();
  ctx.moveTo(16, 4);
  ctx.quadraticCurveTo(21, 90, 19, 120);
  ctx.quadraticCurveTo(16, 126, 13, 120);
  ctx.quadraticCurveTo(11, 90, 16, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRainSplashTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 64, 64);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(32, 32, 22, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(32, 32, 12, 0, Math.PI * 2);
  ctx.stroke();

  const core = ctx.createRadialGradient(32, 32, 0, 32, 32, 7);
  core.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
  core.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(25, 25, 14, 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function initInstanceColors(mesh: THREE.InstancedMesh, count: number): void {
  _instanceTint.setHex(0xffffff);
  for (let i = 0; i < count; i++) {
    mesh.setColorAt(i, _instanceTint);
  }
  if (mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
  }
}

export class WeatherFxManager {
  public readonly group = new THREE.Group();

  private readonly snowTex = createSnowCrystalTexture();
  private readonly snowGeo = new THREE.PlaneGeometry(0.24, 0.24);
  private readonly snowMat: THREE.MeshBasicMaterial;
  private readonly snowMesh: THREE.InstancedMesh;
  private readonly snowSeeds: ParticleSeed[];

  private readonly hazeTex = createSoftMistTexture();
  private readonly hazeGeo = new THREE.PlaneGeometry(6.8, 3.4);
  private readonly hazeMat: THREE.MeshBasicMaterial;
  private readonly hazeMesh: THREE.InstancedMesh;
  private readonly hazeSeeds: ParticleSeed[];

  private readonly rainTex = createRainStreakTexture();
  private readonly rainGeo = new THREE.PlaneGeometry(0.14, 1.18);
  private readonly rainMat: THREE.MeshBasicMaterial;
  private readonly rainMesh: THREE.InstancedMesh;
  private readonly rainSeeds: ParticleSeed[];

  private readonly splashTex = createRainSplashTexture();
  private readonly splashGeo = new THREE.PlaneGeometry(0.38, 0.38);
  private readonly splashMat: THREE.MeshBasicMaterial;
  private readonly splashMesh: THREE.InstancedMesh;
  private readonly splashSeeds: SplashSeed[];

  private readonly sandGeo = new THREE.OctahedronGeometry(0.11, 0);
  private readonly sandMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  private readonly sandMesh: THREE.InstancedMesh;
  private readonly sandSeeds: ParticleSeed[];

  private readonly petalTex = createSakuraPetalTexture();
  private readonly petalGeo = new THREE.PlaneGeometry(0.24, 0.24);
  private readonly petalMat: THREE.MeshBasicMaterial;
  private readonly petalMesh: THREE.InstancedMesh;
  private readonly petalSeeds: ParticleSeed[];

  private readonly breezeGeo = new THREE.OctahedronGeometry(0.08, 0);
  private readonly breezeMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  private readonly breezeMesh: THREE.InstancedMesh;
  private readonly breezeSeeds: ParticleSeed[];

  private readonly curPrimary = new THREE.Color(0xf8fbff);
  private readonly curSecondary = new THREE.Color(0xcce3f8);
  private readonly curHaze = new THREE.Color(0xe4effa);
  private readonly curSplash = new THREE.Color(0xe0f2fe);
  private curSpanXZ = 36;
  private curSpanY = 16;
  private snowPresence = 0;
  private rainPresence = 0;
  private sandPresence = 0;
  private hazePresence = 0;
  private petalPresence = 0;
  private breezePresence = 0;
  private lastSnowKind: 'snowfall' | 'snowstorm' = 'snowfall';
  private lastRainKind: 'rain' | 'thunderstorm' = 'rain';
  private colorSeed = 1;
  private elapsed = 0;
  private colorsInitialized = false;
  private snowWarmCount = 0;
  private hazeWarmCount = 0;
  private snowColorCursor = 0;
  private snowColorDirty = true;

  constructor() {
    this.group.name = 'dynamicWeatherFx';

    this.snowMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.snowTex ?? undefined,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.hazeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.hazeTex ?? undefined,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.rainMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.rainTex ?? undefined,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.splashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.splashTex ?? undefined,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.petalMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.petalTex ?? undefined,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.snowSeeds = createSeeds(SNOW_COUNT, 1);
    this.snowMesh = new THREE.InstancedMesh(this.snowGeo, this.snowMat, SNOW_COUNT);
    this.snowMesh.frustumCulled = false;
    this.snowMesh.renderOrder = 16;
    this.snowMesh.visible = false;
    initInstanceColors(this.snowMesh, SNOW_COUNT);
    this.group.add(this.snowMesh);

    this.hazeSeeds = createSeeds(HAZE_COUNT, 2);
    this.hazeMesh = new THREE.InstancedMesh(this.hazeGeo, this.hazeMat, HAZE_COUNT);
    this.hazeMesh.frustumCulled = false;
    this.hazeMesh.renderOrder = 15;
    this.hazeMesh.visible = false;
    this.group.add(this.hazeMesh);

    this.rainSeeds = createSeeds(RAIN_COUNT, 3);
    this.rainMesh = new THREE.InstancedMesh(this.rainGeo, this.rainMat, RAIN_COUNT);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.renderOrder = 16;
    this.rainMesh.visible = false;
    initInstanceColors(this.rainMesh, RAIN_COUNT);
    this.group.add(this.rainMesh);

    this.splashSeeds = createSplashSeeds(RAIN_SPLASH_COUNT, 5);
    this.splashMesh = new THREE.InstancedMesh(this.splashGeo, this.splashMat, RAIN_SPLASH_COUNT);
    this.splashMesh.frustumCulled = false;
    this.splashMesh.renderOrder = 14;
    this.splashMesh.visible = false;
    initInstanceColors(this.splashMesh, RAIN_SPLASH_COUNT);
    this.group.add(this.splashMesh);

    this.sandSeeds = createSeeds(SAND_COUNT, 4);
    this.sandMesh = new THREE.InstancedMesh(this.sandGeo, this.sandMat, SAND_COUNT);
    this.sandMesh.frustumCulled = false;
    this.sandMesh.renderOrder = 16;
    this.sandMesh.visible = false;
    initInstanceColors(this.sandMesh, SAND_COUNT);
    this.group.add(this.sandMesh);

    this.petalSeeds = createSeeds(PETAL_COUNT, 7);
    this.petalMesh = new THREE.InstancedMesh(this.petalGeo, this.petalMat, PETAL_COUNT);
    this.petalMesh.frustumCulled = false;
    this.petalMesh.renderOrder = 16;
    this.petalMesh.visible = false;
    initInstanceColors(this.petalMesh, PETAL_COUNT);
    this.group.add(this.petalMesh);

    this.breezeSeeds = createSeeds(BREEZE_COUNT, 9);
    this.breezeMesh = new THREE.InstancedMesh(this.breezeGeo, this.breezeMat, BREEZE_COUNT);
    this.breezeMesh.frustumCulled = false;
    this.breezeMesh.renderOrder = 15;
    this.breezeMesh.visible = false;
    initInstanceColors(this.breezeMesh, BREEZE_COUNT);
    this.group.add(this.breezeMesh);
  }

  private nextSplashRand(): number {
    this.colorSeed = (this.colorSeed * 1664525 + 1013904223) >>> 0;
    return this.colorSeed / 4294967296;
  }

  public update(params: WeatherFxUpdateParams): void {
    const {
      dt,
      playerX,
      playerY,
      playerZ,
      cameraYaw,
      kind,
      biome,
      intensity,
      windSpeed,
      visible,
      atmoIndex,
      visibilityRange,
      visibilityPct,
      snap = false,
      qualityScale = 1,
      sampleSurfaceY,
    } = params;
    const qScale = Math.max(0.3, Math.min(1, qualityScale));

    if (!visible) {
      this.group.visible = false;
      this.snowMesh.visible = false;
      this.hazeMesh.visible = false;
      this.rainMesh.visible = false;
      this.splashMesh.visible = false;
      this.sandMesh.visible = false;
      this.petalMesh.visible = false;
      this.breezeMesh.visible = false;
      if (snap) {
        this.snowPresence = 0;
        this.rainPresence = 0;
        this.sandPresence = 0;
        this.hazePresence = 0;
        this.petalPresence = 0;
        this.breezePresence = 0;
        this.snowWarmCount = 0;
        this.hazeWarmCount = 0;
        this.snowColorCursor = 0;
        this.snowColorDirty = true;
      }
      return;
    }

    this.group.visible = true;
    this.elapsed += dt;

    if (kind === 'snowstorm' || kind === 'snowfall') {
      this.lastSnowKind = kind;
    }
    if (kind === 'rain' || kind === 'thunderstorm') {
      this.lastRainKind = kind;
    }

    const activeStrength = Math.max(0.18, intensity);
    const targetSnow = kind === 'snowstorm' || kind === 'snowfall' ? activeStrength : 0;
    const targetRain = kind === 'rain' || kind === 'thunderstorm' ? activeStrength : 0;
    const targetSand = kind === 'sandstorm' ? activeStrength : 0;
    const targetPetal = biome === 'cherry_blossom' ? 1 : 0;
    const targetBreeze = kind === 'breeze' ? Math.max(0.45, intensity) : 0;
    const isJungleMist = biome === 'jungle' && (kind === 'overcast' || kind === 'rain' || kind === 'thunderstorm' || kind === 'breeze');
    const targetHaze =
      targetSnow > 0 || targetRain > 0 || targetSand > 0
        ? activeStrength
        : isJungleMist
          ? 0.45
          : 0;

    // Smooth 15-30s exponential particle crossfade so precipitation never pops instantaneously
    const fadeBlend = snap ? 1 : 1 - Math.exp(-0.15 * Math.max(0.001, dt));
    const ambientBlend = snap ? 1 : 1 - Math.exp(-0.42 * Math.max(0.001, dt));
    this.snowPresence += (targetSnow - this.snowPresence) * fadeBlend;
    this.rainPresence += (targetRain - this.rainPresence) * fadeBlend;
    this.sandPresence += (targetSand - this.sandPresence) * fadeBlend;
    this.hazePresence += (targetHaze - this.hazePresence) * fadeBlend;
    this.petalPresence += (targetPetal - this.petalPresence) * ambientBlend;
    this.breezePresence += (targetBreeze - this.breezePresence) * fadeBlend;

    const profileKind: WeatherKind =
      this.snowPresence > 0.02 && targetSnow === 0
        ? this.lastSnowKind
        : this.rainPresence > 0.02 && targetRain === 0
          ? this.lastRainKind
          : this.sandPresence > 0.02 && targetSand === 0
            ? 'sandstorm'
            : kind;

    const profile = computeWeatherParticleProfile({
      kind: profileKind,
      intensity: Math.max(intensity, this.snowPresence, this.rainPresence, this.sandPresence),
      atmoIndex,
      visibilityRange,
      visibilityPct,
    });

    const colorBlend = snap ? 1 : 1 - Math.exp(-0.22 * Math.max(0.001, dt));
    _targetPrimary.setHex(profile.primaryColorHex);
    _targetSecondary.setHex(profile.secondaryColorHex);
    _targetHaze.setHex(isJungleMist && targetSnow === 0 && targetRain === 0 ? 0xdbeee0 : profile.hazeColorHex);
    _targetSplash.setHex(profile.splashColorHex);

    const prevPr = this.curPrimary.r;
    const prevPg = this.curPrimary.g;
    const prevPb = this.curPrimary.b;
    const prevSr = this.curSecondary.r;
    const prevSg = this.curSecondary.g;
    const prevSb = this.curSecondary.b;
    this.curPrimary.lerp(_targetPrimary, colorBlend);
    this.curSecondary.lerp(_targetSecondary, colorBlend);
    this.curHaze.lerp(_targetHaze, colorBlend);
    this.curSplash.lerp(_targetSplash, colorBlend);
    const tintChanged =
      !this.colorsInitialized ||
      snap ||
      Math.abs(prevPr - this.curPrimary.r) +
        Math.abs(prevPg - this.curPrimary.g) +
        Math.abs(prevPb - this.curPrimary.b) +
        Math.abs(prevSr - this.curSecondary.r) +
        Math.abs(prevSg - this.curSecondary.g) +
        Math.abs(prevSb - this.curSecondary.b) >
        0.004;
    if (tintChanged) {
      this.colorsInitialized = true;
    }
    this.curSpanXZ += (profile.horizontalSpan - this.curSpanXZ) * colorBlend;
    this.curSpanY += (profile.verticalSpan - this.curSpanY) * colorBlend;

    const spanXZ = Math.max(18, this.curSpanXZ);
    const halfXZ = spanXZ * 0.5;
    const spanY = Math.max(10, this.curSpanY);

    const showSnow = this.snowPresence > 0.03;
    const isBlizzard = this.lastSnowKind === 'snowstorm';
    const showRain = this.rainPresence > 0.03;
    const showSand = this.sandPresence > 0.03;
    const showHaze = this.hazePresence > 0.03 && (profile.hazeOpacity > 0.02 || isJungleMist);
    const showPetals = this.petalPresence > 0.03;
    const showBreeze = this.breezePresence > 0.03;

    this.snowMesh.visible = showSnow;
    this.rainMesh.visible = showRain;
    this.splashMesh.visible = showRain && profile.splashRateScale > 0.05;
    this.sandMesh.visible = showSand;
    this.hazeMesh.visible = showHaze;
    this.petalMesh.visible = showPetals;
    this.breezeMesh.visible = showBreeze;

    if (!showSnow) {
      this.snowWarmCount = 0;
      this.snowColorCursor = 0;
      this.snowColorDirty = true;
    }
    if (!showHaze) {
      this.hazeWarmCount = 0;
    }

    if (showHaze) {
      const hazeFactor = isBlizzard ? 0.52 + profile.densityScale * 0.48 : 0.32 + profile.densityScale * 0.42;
      const targetHazeCount = Math.max(5, Math.min(HAZE_COUNT, Math.round(HAZE_COUNT * hazeFactor * Math.min(1, this.hazePresence + 0.25))));
      this.hazeWarmCount = snap
        ? targetHazeCount
        : Math.min(targetHazeCount, Math.max(4, this.hazeWarmCount + 4));
      const hazeCount = this.hazeWarmCount;
      this.hazeMesh.count = hazeCount;
      this.hazeMat.color.copy(this.curHaze);
      const baseHazeOpacity = isJungleMist && !showRain && !showSnow ? 0.08 : profile.hazeOpacity;
      this.hazeMat.opacity = baseHazeOpacity * Math.min(1, this.hazePresence * 1.15);

      const hazeSpanXZ = spanXZ * 0.88;
      const hazeHalfXZ = hazeSpanXZ * 0.5;
      const driftMul = showRain ? 0.42 : isBlizzard ? 0.78 : showSand ? 0.92 : 0.34;
      const sizeScale = 0.85 + profile.visibilityTightness * 0.42;

      for (let i = 0; i < hazeCount; i++) {
        const h = this.hazeSeeds[i];
        h.rx = wrapCoord(h.rx + windSpeed * driftMul * h.speedMul * dt, playerX, hazeSpanXZ, hazeHalfXZ);
        h.rz = wrapCoord(
          h.rz + windSpeed * (driftMul * 0.45) * h.speedMul * dt,
          playerZ,
          hazeSpanXZ,
          hazeHalfXZ,
        );
        const hy =
          playerY +
          (showRain ? 0.75 : 1.0) +
          (i % 4) * (showRain ? 0.85 : 1.1) +
          Math.sin(this.elapsed * 1.3 + h.swirlPhase) * 0.35;
        _dummy.position.set(h.rx, hy, h.rz);
        _dummy.rotation.set(0, cameraYaw, 0);
        _dummy.scale.set(h.scale * 1.18 * sizeScale, h.scale * 0.88 * sizeScale, 1);
        _dummy.updateMatrix();
        this.hazeMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.hazeMesh.instanceMatrix.needsUpdate = true;
    }

    if (showSnow) {
      const targetRatio = isBlizzard
        ? 0.48 + profile.densityScale * 0.52
        : 0.28 + profile.densityScale * 0.42;
      const targetSnowCount = Math.max(
        14,
        Math.min(SNOW_COUNT, Math.round(SNOW_COUNT * targetRatio * Math.min(1, this.snowPresence * 1.15) * qScale)),
      );
      this.snowWarmCount = snap
        ? targetSnowCount
        : Math.min(targetSnowCount, Math.max(14, this.snowWarmCount + 36));
      const activeCount = this.snowWarmCount;
      this.snowMesh.count = activeCount;
      this.snowMat.opacity = profile.particleAlpha * Math.min(1, this.snowPresence * 1.2);

      if (tintChanged) {
        this.snowColorCursor = 0;
        this.snowColorDirty = true;
      }

      const fallSpeed = isBlizzard ? 5.8 + this.snowPresence * 3.6 : 2.3 + this.snowPresence * 1.4;
      const driftX = (isBlizzard ? windSpeed * 0.88 : 1.65) * dt;
      const driftZ = (isBlizzard ? windSpeed * 0.42 : 0.85) * dt;
      const minY = playerY - 1.5;

      for (let i = 0; i < activeCount; i++) {
        const s = this.snowSeeds[i];
        s.rx = wrapCoord(
          s.rx + driftX * s.speedMul + Math.sin(this.elapsed * 2.1 + s.swirlPhase) * 0.045,
          playerX,
          spanXZ,
          halfXZ,
        );
        s.rz = wrapCoord(
          s.rz + driftZ * s.speedMul + Math.cos(this.elapsed * 1.85 + s.swirlPhase) * 0.045,
          playerZ,
          spanXZ,
          halfXZ,
        );
        s.ry -= fallSpeed * s.speedMul * dt;
        if (s.ry < minY) {
          s.ry = minY + spanY;
        } else if (s.ry > minY + spanY) {
          s.ry = minY + ((s.ry - minY) % spanY);
        }

        _dummy.position.set(s.rx, s.ry, s.rz);
        _dummy.rotation.set(
          0,
          cameraYaw,
          (isBlizzard ? -0.34 : -0.1) + Math.sin(this.elapsed * 2.4 + s.swirlPhase) * 0.28,
        );
        const baseScale = s.scale * (isBlizzard ? 1.16 : 0.96);
        _dummy.scale.set(baseScale, baseScale * (isBlizzard ? profile.streakLengthScale : 1.0), 1);
        _dummy.updateMatrix();
        this.snowMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.snowMesh.instanceMatrix.needsUpdate = true;

      if (this.snowColorDirty && this.snowMesh.instanceColor) {
        const colorBudget = snap ? activeCount : Math.min(activeCount, this.snowColorCursor + 48);
        for (let i = this.snowColorCursor; i < colorBudget; i++) {
          _instanceTint.copy(this.curPrimary).lerp(this.curSecondary, this.snowSeeds[i].tintMix * 0.85);
          this.snowMesh.setColorAt(i, _instanceTint);
        }
        this.snowColorCursor = colorBudget;
        this.snowMesh.instanceColor.needsUpdate = true;
        if (this.snowColorCursor >= activeCount) {
          this.snowColorDirty = false;
        }
      }
    }

    if (showRain) {
      const activeCount = Math.max(
        18,
        Math.min(RAIN_COUNT, Math.round(RAIN_COUNT * (0.4 + profile.densityScale * 0.6) * Math.min(1, this.rainPresence * 1.15) * qScale)),
      );
      this.rainMesh.count = activeCount;
      this.rainMat.opacity = profile.particleAlpha * Math.min(1, this.rainPresence * 1.25);
      const minY = playerY - 1.5;
      const fallSpeed = 17.5 + this.rainPresence * 6.5;
      const windTilt = -Math.min(0.34, 0.12 + windSpeed * 0.018);

      for (let i = 0; i < activeCount; i++) {
        const r = this.rainSeeds[i];
        r.rx = wrapCoord(r.rx + windSpeed * 0.36 * r.speedMul * dt, playerX, spanXZ, halfXZ);
        r.rz = wrapCoord(r.rz + windSpeed * 0.15 * r.speedMul * dt, playerZ, spanXZ, halfXZ);
        r.ry -= fallSpeed * r.speedMul * dt;
        if (r.ry < minY) {
          r.ry = minY + spanY;
        } else if (r.ry > minY + spanY) {
          r.ry = minY + ((r.ry - minY) % spanY);
        }

        _dummy.position.set(r.rx, r.ry, r.rz);
        _dummy.rotation.set(0, cameraYaw, windTilt);
        _dummy.scale.set(0.88 + r.scale * 0.22, r.scale * profile.streakLengthScale, 1);
        _dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, _dummy.matrix);

        if (tintChanged) {
          _instanceTint.copy(this.curPrimary).lerp(this.curSecondary, r.tintMix * 0.8);
          this.rainMesh.setColorAt(i, _instanceTint);
        }
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
      if (tintChanged && this.rainMesh.instanceColor) {
        this.rainMesh.instanceColor.needsUpdate = true;
      }

      if (this.splashMesh.visible) {
        const splashCount = Math.max(
          8,
          Math.min(RAIN_SPLASH_COUNT, Math.round(RAIN_SPLASH_COUNT * profile.splashRateScale * Math.min(1, this.rainPresence * 1.2) * qScale)),
        );
        this.splashMesh.count = splashCount;
        this.splashMat.opacity = Math.min(0.56, 0.28 + profile.particleAlpha * 0.32) * Math.min(1, this.rainPresence * 1.2);

        const splashSpan = Math.min(26, spanXZ * 0.66);
        const splashHalf = splashSpan * 0.5;

        for (let i = 0; i < splashCount; i++) {
          const sp = this.splashSeeds[i];
          const prevPhase = sp.phase;
          sp.phase += sp.speedMul * (0.75 + this.rainPresence * 0.55) * dt;
          const relX = sp.rx - playerX;
          const relZ = sp.rz - playerZ;
          const outOfBounds = Math.abs(relX) > splashHalf || Math.abs(relZ) > splashHalf;

          if (sp.phase >= 1 || outOfBounds || snap) {
            sp.phase = sp.phase % 1;
            if (prevPhase >= 0 || outOfBounds || snap) {
              sp.rx = playerX + (this.nextSplashRand() - 0.5) * splashSpan;
              sp.rz = playerZ + (this.nextSplashRand() - 0.5) * splashSpan;
              sp.ry = (sampleSurfaceY ? sampleSurfaceY(sp.rx, sp.rz) : playerY) + 0.05;
            }
          }

          const rippleScale = sp.scale * (0.35 + sp.phase * 1.12);
          const fade = Math.max(0.02, 1 - sp.phase);
          _dummy.position.set(sp.rx, sp.ry + (1 - sp.phase) * 0.03, sp.rz);
          _dummy.rotation.set(-Math.PI / 2, 0, sp.phase * 0.6);
          _dummy.scale.set(rippleScale, rippleScale, 1);
          _dummy.updateMatrix();
          this.splashMesh.setMatrixAt(i, _dummy.matrix);

          _instanceTint.copy(this.curSplash).multiplyScalar(0.55 + fade * 0.55);
          this.splashMesh.setColorAt(i, _instanceTint);
        }
        this.splashMesh.instanceMatrix.needsUpdate = true;
        if (this.splashMesh.instanceColor) {
          this.splashMesh.instanceColor.needsUpdate = true;
        }
      }
    }

    if (showSand) {
      const activeCount = Math.max(
        18,
        Math.min(SAND_COUNT, Math.round(SAND_COUNT * (0.45 + profile.densityScale * 0.55) * Math.min(1, this.sandPresence * 1.15) * qScale)),
      );
      this.sandMesh.count = activeCount;
      this.sandMat.opacity = profile.particleAlpha * Math.min(1, this.sandPresence * 1.2);
      const minY = playerY - 0.5;
      for (let i = 0; i < activeCount; i++) {
        const s = this.sandSeeds[i];
        s.rx = wrapCoord(s.rx + windSpeed * 1.05 * s.speedMul * dt, playerX, spanXZ, halfXZ);
        s.rz = wrapCoord(s.rz + windSpeed * 0.45 * s.speedMul * dt, playerZ, spanXZ, halfXZ);
        const sy = minY + (((s.ry + Math.sin(this.elapsed * 3.1 + s.swirlPhase) * 0.6) % 7.5 + 7.5) % 7.5);
        _dummy.position.set(s.rx, sy, s.rz);
        _dummy.rotation.set(this.elapsed * 3, this.elapsed * 2, 0);
        _dummy.scale.setScalar(s.scale * 0.9);
        _dummy.updateMatrix();
        this.sandMesh.setMatrixAt(i, _dummy.matrix);

        if (tintChanged) {
          _instanceTint.copy(this.curPrimary).lerp(this.curSecondary, s.tintMix * 0.75);
          this.sandMesh.setColorAt(i, _instanceTint);
        }
      }
      this.sandMesh.instanceMatrix.needsUpdate = true;
      if (tintChanged && this.sandMesh.instanceColor) {
        this.sandMesh.instanceColor.needsUpdate = true;
      }
    }

    if (showPetals) {
      const petalSpan = 28;
      const petalHalf = petalSpan * 0.5;
      const petalHeight = 13;
      const activeCount = Math.max(12, Math.round(PETAL_COUNT * Math.min(1, this.petalPresence) * qScale));
      this.petalMesh.count = activeCount;
      this.petalMat.opacity = 0.88 * Math.min(1, this.petalPresence);
      const minY = playerY - 1.0;

      for (let i = 0; i < activeCount; i++) {
        const p = this.petalSeeds[i];
        const breezeX = Math.max(1.2, windSpeed * 0.55);
        p.rx = wrapCoord(
          p.rx + (breezeX * p.speedMul + Math.sin(this.elapsed * 1.45 + p.swirlPhase) * 0.85) * dt,
          playerX,
          petalSpan,
          petalHalf,
        );
        p.rz = wrapCoord(
          p.rz + (breezeX * 0.35 * p.speedMul + Math.cos(this.elapsed * 1.2 + p.swirlPhase) * 0.85) * dt,
          playerZ,
          petalSpan,
          petalHalf,
        );
        p.ry -= (1.15 + p.speedMul * 0.55) * dt;
        if (p.ry < minY) {
          p.ry = minY + petalHeight;
        } else if (p.ry > minY + petalHeight) {
          p.ry = minY + ((p.ry - minY) % petalHeight);
        }

        _dummy.position.set(p.rx, p.ry, p.rz);
        _dummy.rotation.set(
          Math.sin(this.elapsed * 2.2 + p.swirlPhase) * 0.65,
          cameraYaw + this.elapsed * 0.8 + p.swirlPhase,
          Math.cos(this.elapsed * 1.8 + p.swirlPhase) * 0.55,
        );
        _dummy.scale.setScalar(0.72 + p.scale * 0.55);
        _dummy.updateMatrix();
        this.petalMesh.setMatrixAt(i, _dummy.matrix);

        if (tintChanged) {
          _instanceTint.copy(_petalPinkA).lerp(p.tintMix > 0.5 ? _petalPinkB : _petalBlush, Math.abs(p.tintMix - 0.5) * 1.6);
          this.petalMesh.setColorAt(i, _instanceTint);
        }
      }
      this.petalMesh.instanceMatrix.needsUpdate = true;
      if (tintChanged && this.petalMesh.instanceColor) {
        this.petalMesh.instanceColor.needsUpdate = true;
      }
    }

    if (showBreeze) {
      const bSpan = 26;
      const bHalf = bSpan * 0.5;
      const activeCount = Math.max(10, Math.round(BREEZE_COUNT * Math.min(1, this.breezePresence * 1.2) * qScale));
      this.breezeMesh.count = activeCount;
      this.breezeMat.opacity = 0.42 * Math.min(1, this.breezePresence * 1.2);
      const minY = playerY;

      for (let i = 0; i < activeCount; i++) {
        const b = this.breezeSeeds[i];
        b.rx = wrapCoord(b.rx + windSpeed * 0.85 * b.speedMul * dt, playerX, bSpan, bHalf);
        b.rz = wrapCoord(b.rz + windSpeed * 0.35 * b.speedMul * dt, playerZ, bSpan, bHalf);
        const by = minY + 0.5 + (((b.ry + Math.sin(this.elapsed * 1.9 + b.swirlPhase) * 0.7) % 6.5 + 6.5) % 6.5);
        _dummy.position.set(b.rx, by, b.rz);
        _dummy.rotation.set(this.elapsed * 1.8, this.elapsed * 2.4, b.swirlPhase);
        _dummy.scale.set(b.scale * 1.2, b.scale * 0.45, b.scale * 0.8);
        _dummy.updateMatrix();
        this.breezeMesh.setMatrixAt(i, _dummy.matrix);

        if (tintChanged) {
          _instanceTint.copy(this.curPrimary).lerp(this.curSecondary, b.tintMix);
          this.breezeMesh.setColorAt(i, _instanceTint);
        }
      }
      this.breezeMesh.instanceMatrix.needsUpdate = true;
      if (tintChanged && this.breezeMesh.instanceColor) {
        this.breezeMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  public dispose(): void {
    this.snowGeo.dispose();
    this.snowMat.dispose();
    this.snowTex?.dispose();
    this.hazeGeo.dispose();
    this.hazeMat.dispose();
    this.hazeTex?.dispose();
    this.rainGeo.dispose();
    this.rainMat.dispose();
    this.rainTex?.dispose();
    this.splashGeo.dispose();
    this.splashMat.dispose();
    this.splashTex?.dispose();
    this.sandGeo.dispose();
    this.sandMat.dispose();
    this.petalGeo.dispose();
    this.petalMat.dispose();
    this.petalTex?.dispose();
    this.breezeGeo.dispose();
    this.breezeMat.dispose();
  }
}
