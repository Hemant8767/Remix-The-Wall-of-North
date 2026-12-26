import * as THREE from 'three';
import type { BiomeId } from './types';
import type { SmokeAnchor } from './ambientWorldRules';

const BIRD_COUNT = 12;
const FLUTTER_COUNT = 26;
const FIREFLY_COUNT = 30;
const SMOKE_PUFF_COUNT = 42;
const MAX_SMOKE_DIST_SQ = 115 * 115;

const _dummy = new THREE.Object3D();
const _tint = new THREE.Color();
const _wingDark = new THREE.Color(0x27272a);
const _wingGull = new THREE.Color(0xf8fafc);
const _petalPink = new THREE.Color(0xf9a8d4);
const _butterflyGold = new THREE.Color(0xfde047);
const _butterflySky = new THREE.Color(0x7dd3fc);
const _fireflyWarm = new THREE.Color(0xfef08a);
const _wispCyan = new THREE.Color(0x67e8f9);
const _emberOrange = new THREE.Color(0xfb923c);
const _emberCrimson = new THREE.Color(0xef4444);
const _snowIce = new THREE.Color(0xe0f2fe);
const _wispSakura = new THREE.Color(0xf472b6);

interface AmbientSeed {
  ang: number;
  radius: number;
  height: number;
  speed: number;
  phase: number;
  scale: number;
  mix: number;
}

function makeSeeds(count: number, salt: number): AmbientSeed[] {
  const out: AmbientSeed[] = [];
  let s = (0x9e3779b9 + salt * 7919) >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    out.push({
      ang: rand() * Math.PI * 2,
      radius: 10 + rand() * 34,
      height: 1.5 + rand() * 14,
      speed: 0.25 + rand() * 0.55,
      phase: rand() * Math.PI * 2,
      scale: 0.72 + rand() * 0.62,
      mix: rand(),
    });
  }
  return out;
}

/**
 * Low-cost ambient world life rendered with exactly 4 InstancedMeshes:
 * - Circling birds (overhead / cliffs / ports)
 * - Butterflies & sakura petals (plains / meadow / cherry biomes)
 * - Fireflies & mana-wisps (dusk & night)
 * - Rising smoke columns (nearby campfires & house chimneys)
 */
export class AmbientLifeSystem {
  public readonly group = new THREE.Group();

  private readonly birdGeo: THREE.BufferGeometry;
  private readonly birdMat: THREE.MeshBasicMaterial;
  private readonly birds: THREE.InstancedMesh;
  private readonly birdSeeds = makeSeeds(BIRD_COUNT, 11);

  private readonly flutterGeo: THREE.BufferGeometry;
  private readonly flutterMat: THREE.MeshBasicMaterial;
  private readonly flutters: THREE.InstancedMesh;
  private readonly flutterSeeds = makeSeeds(FLUTTER_COUNT, 23);

  private readonly fireflyGeo: THREE.BufferGeometry;
  private readonly fireflyMat: THREE.MeshBasicMaterial;
  private readonly fireflies: THREE.InstancedMesh;
  private readonly fireflySeeds = makeSeeds(FIREFLY_COUNT, 37);

  private readonly smokeGeo: THREE.BufferGeometry;
  private readonly smokeMat: THREE.MeshBasicMaterial;
  private readonly smoke: THREE.InstancedMesh;

  private readonly nearAnchors: SmokeAnchor[] = [];
  private tickAccum = 0;

  constructor() {
    this.group.name = 'ambientLifeGroup';

    // Simple folded V-wing bird silhouette (2 triangles = 6 verts)
    this.birdGeo = new THREE.BufferGeometry();
    const wingVerts = new Float32Array([
      -0.85, 0.22, -0.1, 0, 0, 0.25, 0, 0, -0.22,
      0.85, 0.22, -0.1, 0, 0, -0.22, 0, 0, 0.25,
    ]);
    this.birdGeo.setAttribute('position', new THREE.BufferAttribute(wingVerts, 3));
    this.birdGeo.computeVertexNormals();
    this.birdMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    });
    this.birds = new THREE.InstancedMesh(this.birdGeo, this.birdMat, BIRD_COUNT);
    this.birds.frustumCulled = false;
    this.group.add(this.birds);

    // Tiny flutter diamond for butterflies & blossom petals
    this.flutterGeo = new THREE.PlaneGeometry(0.28, 0.22);
    this.flutterMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });
    this.flutters = new THREE.InstancedMesh(this.flutterGeo, this.flutterMat, FLUTTER_COUNT);
    this.flutters.frustumCulled = false;
    this.group.add(this.flutters);

    // Glowing fireflies / mana-wisps (additive)
    this.fireflyGeo = new THREE.OctahedronGeometry(0.11, 0);
    this.fireflyMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.fireflies = new THREE.InstancedMesh(this.fireflyGeo, this.fireflyMat, FIREFLY_COUNT);
    this.fireflies.frustumCulled = false;
    this.group.add(this.fireflies);

    // Soft rising smoke puffs for nearby campfires & house chimneys
    this.smokeGeo = new THREE.DodecahedronGeometry(0.36, 0);
    this.smokeMat = new THREE.MeshBasicMaterial({
      color: 0xd6d3d1,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.smoke = new THREE.InstancedMesh(this.smokeGeo, this.smokeMat, SMOKE_PUFF_COUNT);
    this.smoke.frustumCulled = false;
    this.group.add(this.smoke);
  }

  public update(params: {
    dt: number;
    timeSec: number;
    visible: boolean;
    playerX: number;
    playerY: number;
    playerZ: number;
    biome: BiomeId;
    nearCoast: boolean;
    isDuskOrNight: boolean;
    isNight: boolean;
    smokeAnchors: ReadonlyArray<SmokeAnchor>;
  }): void {
    this.group.visible = params.visible;
    if (!params.visible) return;

    // Throttle to ~20 Hz to keep CPU & matrix upload cost negligible
    this.tickAccum += params.dt;
    if (this.tickAccum < 0.05) return;
    this.tickAccum = 0;

    const { timeSec, playerX, playerY, playerZ, biome, nearCoast, isDuskOrNight, isNight, smokeAnchors } = params;

    // 1. Circling birds overhead (gulls near coasts, dark hawks/crows inland)
    const showBirds = !isNight && biome !== 'obsidian';
    this.birds.visible = showBirds;
    if (showBirds) {
      for (let i = 0; i < BIRD_COUNT; i++) {
        const s = this.birdSeeds[i];
        const a = s.ang + timeSec * (s.speed * 0.42);
        const r = s.radius + (nearCoast ? 6 : 0);
        const bx = playerX + Math.cos(a) * r;
        const bz = playerZ + Math.sin(a) * r;
        const by = playerY + 13 + s.height + Math.sin(timeSec * 0.9 + s.phase) * 1.4;
        const flap = 0.45 + Math.abs(Math.sin(timeSec * 5.2 + s.phase)) * 0.95;
        _dummy.position.set(bx, by, bz);
        _dummy.rotation.set(0, -a, Math.sin(timeSec * 0.7 + s.phase) * 0.14);
        _dummy.scale.set(s.scale, s.scale * flap, s.scale);
        _dummy.updateMatrix();
        this.birds.setMatrixAt(i, _dummy.matrix);
        _tint.copy(nearCoast || s.mix > 0.65 ? _wingGull : _wingDark);
        this.birds.setColorAt(i, _tint);
      }
      this.birds.instanceMatrix.needsUpdate = true;
      if (this.birds.instanceColor) this.birds.instanceColor.needsUpdate = true;
    }

    // 2. Biome air particles (butterflies/sakura petals in plains/forest/cherry, rising embers in obsidian, snow flurries in tundra)
    const isObsidian = biome === 'obsidian';
    const isTundra = biome === 'tundra';
    const isCherry = biome === 'cherry_blossom';
    const showFlutter =
      isObsidian ||
      isTundra ||
      isCherry ||
      (!isNight &&
        (biome === 'meadow' || biome === 'village' || biome === 'forest' || biome === 'savanna' || biome === 'jungle'));
    this.flutters.visible = showFlutter;
    if (showFlutter) {
      for (let i = 0; i < FLUTTER_COUNT; i++) {
        const s = this.flutterSeeds[i];
        if (isObsidian) {
          const rise = ((timeSec * 1.45 * s.speed + s.phase) % 9.5);
          const a = s.ang + timeSec * 0.35 + rise * 0.14;
          const r = s.radius * 0.65;
          const fx = playerX + Math.cos(a) * r + Math.sin(timeSec * 2.4 + s.phase) * 0.7;
          const fz = playerZ + Math.sin(a) * r + Math.cos(timeSec * 2.1 + s.phase) * 0.7;
          const fy = playerY + 0.3 + rise;
          _dummy.position.set(fx, fy, fz);
          _dummy.rotation.set(timeSec * 3.0 + s.phase, timeSec * 2.2, s.phase);
          _dummy.scale.setScalar(s.scale * (0.7 + (1 - rise / 9.5) * 0.5));
          _dummy.updateMatrix();
          this.flutters.setMatrixAt(i, _dummy.matrix);
          _tint.copy(s.mix > 0.45 ? _emberOrange : _emberCrimson);
          this.flutters.setColorAt(i, _tint);
        } else if (isTundra) {
          const drift = ((timeSec * 3.8 * s.speed + s.phase * 3.0) % 24) - 12;
          const fall = 7.2 - ((timeSec * 1.65 * s.speed + s.phase) % 7.2);
          const fx = playerX + Math.cos(s.ang) * (s.radius * 0.62) + drift;
          const fz = playerZ + Math.sin(s.ang) * (s.radius * 0.62) + drift * 0.45;
          const fy = playerY + 0.4 + fall;
          _dummy.position.set(fx, fy, fz);
          _dummy.rotation.set(timeSec * 2.4 + s.phase, timeSec * 1.8, 0.4);
          _dummy.scale.setScalar(s.scale * 0.85);
          _dummy.updateMatrix();
          this.flutters.setMatrixAt(i, _dummy.matrix);
          _tint.copy(s.mix > 0.3 ? _wingGull : _snowIce);
          this.flutters.setColorAt(i, _tint);
        } else {
          const a = s.ang + timeSec * (isCherry ? 0.18 : 0.48 * s.speed);
          const r = (s.radius * 0.52) + Math.sin(timeSec * 0.8 + s.phase) * 2.2;
          const fx = playerX + Math.cos(a) * r;
          const fz = playerZ + Math.sin(a) * r;
          const fy = isCherry
            ? playerY + 0.6 + ((7.5 - ((timeSec * 0.95 * s.speed + s.phase) % 7.5)))
            : playerY + 1.0 + Math.abs(Math.sin(timeSec * 1.45 + s.phase)) * 2.8;
          _dummy.position.set(fx, fy, fz);
          _dummy.rotation.set(
            Math.sin(timeSec * 8.5 + s.phase) * 0.85,
            timeSec * 1.6 + s.phase,
            Math.cos(timeSec * 7.2 + s.phase) * 0.55,
          );
          _dummy.scale.setScalar(s.scale * (isCherry ? 0.95 : 0.72));
          _dummy.updateMatrix();
          this.flutters.setMatrixAt(i, _dummy.matrix);
          _tint.copy(isCherry ? _petalPink : s.mix > 0.45 ? _butterflyGold : _butterflySky);
          this.flutters.setColorAt(i, _tint);
        }
      }
      this.flutters.instanceMatrix.needsUpdate = true;
      if (this.flutters.instanceColor) this.flutters.instanceColor.needsUpdate = true;
    }

    // 3. Fireflies & bioluminescent mana-wisps (dusk/night — glowing gold, cyan, cherry-pink, or magma embers)
    this.fireflies.visible = isDuskOrNight;
    if (isDuskOrNight) {
      const wispBiome = isCherry || biome === 'jungle' || isObsidian || isTundra;
      for (let i = 0; i < FIREFLY_COUNT; i++) {
        const s = this.fireflySeeds[i];
        const a = s.ang + timeSec * (0.16 * s.speed);
        const r = s.radius * 0.78;
        const gx = playerX + Math.cos(a) * r + Math.sin(timeSec * 1.3 + s.phase) * 1.6;
        const gz = playerZ + Math.sin(a) * r + Math.cos(timeSec * 1.1 + s.phase) * 1.6;
        const gy = playerY + 0.9 + Math.sin(timeSec * 1.7 + s.phase * 2) * 0.9 + (s.mix * 2.2);
        const pulse = 0.45 + Math.pow(0.5 + 0.5 * Math.sin(timeSec * 3.1 + s.phase * 3.7), 2) * 1.05;
        _dummy.position.set(gx, gy, gz);
        _dummy.rotation.set(0, timeSec + s.phase, 0);
        _dummy.scale.setScalar(s.scale * pulse * (isNight ? 1.18 : 0.84));
        _dummy.updateMatrix();
        this.fireflies.setMatrixAt(i, _dummy.matrix);
        _tint.copy(
          isObsidian
            ? _emberOrange
            : isCherry && s.mix > 0.45
              ? _wispSakura
              : wispBiome || s.mix > 0.65
                ? _wispCyan
                : _fireflyWarm,
        );
        this.fireflies.setColorAt(i, _tint);
      }
      this.fireflies.instanceMatrix.needsUpdate = true;
      if (this.fireflies.instanceColor) this.fireflies.instanceColor.needsUpdate = true;
    }

    // 4. Rising smoke columns for closest active campfires & house chimneys
    this.nearAnchors.length = 0;
    for (let i = 0; i < smokeAnchors.length; i++) {
      const a = smokeAnchors[i];
      const dx = a.x - playerX;
      const dz = a.z - playerZ;
      if (dx * dx + dz * dz <= MAX_SMOKE_DIST_SQ) {
        this.nearAnchors.push(a);
        if (this.nearAnchors.length >= 14) break;
      }
    }

    const activePuffs = Math.min(SMOKE_PUFF_COUNT, this.nearAnchors.length * 3);
    this.smoke.visible = activePuffs > 0;
    if (activePuffs > 0) {
      let idx = 0;
      for (let aIdx = 0; aIdx < this.nearAnchors.length && idx < SMOKE_PUFF_COUNT; aIdx++) {
        const a = this.nearAnchors[aIdx];
        const riseH = a.kind === 'chimney' ? 6.5 : 5.2;
        for (let p = 0; p < 3 && idx < SMOKE_PUFF_COUNT; p++) {
          const life = ((timeSec * 0.36 + p / 3 + aIdx * 0.19) % 1);
          const drift = life * (a.kind === 'chimney' ? 2.6 : 1.7);
          const sx = a.x + drift + Math.sin(timeSec * 1.4 + p + aIdx) * 0.35;
          const sz = a.z + drift * 0.45 + Math.cos(timeSec * 1.1 + p + aIdx) * 0.35;
          const sy = a.y + life * riseH;
          const scale = (0.55 + life * 1.65) * (1 - life * 0.25) * (a.kind === 'chimney' ? 1.15 : 0.85);
          _dummy.position.set(sx, sy, sz);
          _dummy.rotation.set(life * 2.2, timeSec * 0.6 + p, life * 1.4);
          _dummy.scale.setScalar(Math.max(0.05, scale));
          _dummy.updateMatrix();
          this.smoke.setMatrixAt(idx, _dummy.matrix);
          idx++;
        }
      }
      this.smoke.count = idx;
      this.smoke.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.birdGeo.dispose();
    this.birdMat.dispose();
    this.flutterGeo.dispose();
    this.flutterMat.dispose();
    this.fireflyGeo.dispose();
    this.fireflyMat.dispose();
    this.smokeGeo.dispose();
    this.smokeMat.dispose();
  }
}
