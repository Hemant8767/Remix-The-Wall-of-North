import type { BiomeId } from './types';
import { hashChunkWithWorldSeed } from './worldNoise';

export type SightlineKind =
  | 'campfire'
  | 'ruinArch'
  | 'abandonedCart'
  | 'milestoneLantern'
  | 'lookoutTower'
  | 'statue';

export interface SightlinePlacement {
  id: string;
  kind: SightlineKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  hasSmoke: boolean;
  smokeOffsetY: number;
  hasLantern: boolean;
}

export type CacheKind = 'crate' | 'relicChest' | 'shrineOffering' | 'shoreSalvage';

export interface CachePlacement {
  id: string;
  kind: CacheKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  glowColor: number;
}

export interface SmokeAnchor {
  id: string;
  chunkKey: string;
  x: number;
  y: number;
  z: number;
  kind: 'campfire' | 'chimney';
}

export interface RoadSegmentInput {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfWidth: number;
}

export interface RoadTravelerState {
  id: string;
  role: 'traveler' | 'guard';
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  pauseTimer: number;
  pauseDuration: number;
  x: number;
  z: number;
  yaw: number;
  moving: boolean;
  coatColor: number;
}

export interface LanternAtmosphereState {
  emissiveIntensity: number;
  on: boolean;
}

export type AmbientAudioCueKind =
  | 'none'
  | 'wind'
  | 'forestBird'
  | 'seaGull'
  | 'oceanWave'
  | 'campfireCrackle'
  | 'nightCricket';

export interface AmbientAudioCueDecision {
  kind: AmbientAudioCueKind;
  gainScale: number;
  cooldownSec: number;
}

export interface CacheRewardSpec {
  kind: CacheKind;
  actionLabel: string;
  toastTitle: string;
  coins: number;
  wood: number;
  iron: number;
  coal: number;
  goldOre: number;
  crystal: number;
  herb: number;
  cookedMeat: number;
  healHp: number;
  xp: number;
}

export function getCacheRewardSpec(kind: CacheKind): CacheRewardSpec {
  switch (kind) {
    case 'relicChest':
      return {
        kind,
        actionLabel: 'Open Ancient Relic Chest',
        toastTitle: 'Opened Ancient Relic Chest',
        coins: 20,
        wood: 0,
        iron: 1,
        coal: 0,
        goldOre: 1,
        crystal: 1,
        herb: 0,
        cookedMeat: 0,
        healHp: 0,
        xp: 48,
      };
    case 'shrineOffering':
      return {
        kind,
        actionLabel: 'Collect Shrine Offering',
        toastTitle: 'Received Shrine Offering',
        coins: 12,
        wood: 0,
        iron: 0,
        coal: 0,
        goldOre: 0,
        crystal: 1,
        herb: 2,
        cookedMeat: 0,
        healHp: 18,
        xp: 38,
      };
    case 'shoreSalvage':
      return {
        kind,
        actionLabel: 'Salvage Coastal Cache',
        toastTitle: 'Recovered Shoreline Salvage',
        coins: 15,
        wood: 3,
        iron: 1,
        coal: 1,
        goldOre: 0,
        crystal: 0,
        herb: 0,
        cookedMeat: 1,
        healHp: 0,
        xp: 40,
      };
    case 'crate':
    default:
      return {
        kind: 'crate',
        actionLabel: 'Loot Supply Crate',
        toastTitle: 'Found Rare Supply Crate',
        coins: 12,
        wood: 2,
        iron: 1,
        coal: 1,
        goldOre: 0,
        crystal: 0,
        herb: 0,
        cookedMeat: 0,
        healHp: 0,
        xp: 35,
      };
  }
}

function makeChunkRng(seed: number, cx: number, cz: number, salt: number): () => number {
  let s = (hashChunkWithWorldSeed(cx + salt * 19, cz - salt * 37, (seed ^ (salt * 0x9e3779b9)) >>> 0) ^ 0x6d2b79f5) >>> 0;
  if (s === 0) s = 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function resolveLanternAtmosphere(atmoIndex: number): LanternAtmosphereState {
  const idx = ((Math.round(atmoIndex) % 3) + 3) % 3;
  if (idx === 2) {
    // Night: warm bright lantern glow
    return { emissiveIntensity: 2.35, on: true };
  }
  if (idx === 1) {
    // Dusk: warmly ignited as sun dips
    return { emissiveIntensity: 1.65, on: true };
  }
  // Day: lanterns unlit
  return { emissiveIntensity: 0.08, on: false };
}

/**
 * Computes deterministic, low-cost sightline landmarks for a chunk:
 * - Roadside milestone lanterns & abandoned carts beside road corridors
 * - Glowing campfires & smoke columns on clear dry flats / coasts
 * - Ruined arches, mossy statues, and lone lookout towers on hills / vistas
 */
export function resolveChunkSightlines(params: {
  cx: number;
  cz: number;
  chunkSize: number;
  seed: number;
  waterLevel: number;
  sampleHeight: (x: number, z: number) => number;
  sampleWaterDepth: (x: number, z: number) => number;
  sampleBiome: (x: number, z: number) => BiomeId;
  isRoadAt: (x: number, z: number) => boolean;
  roadSegments?: ReadonlyArray<RoadSegmentInput>;
}): SightlinePlacement[] {
  const {
    cx,
    cz,
    chunkSize,
    seed,
    waterLevel,
    sampleHeight,
    sampleWaterDepth,
    sampleBiome,
    isRoadAt,
    roadSegments,
  } = params;
  const out: SightlinePlacement[] = [];
  const half = chunkSize * 0.5;
  const baseX = cx * chunkSize;
  const baseZ = cz * chunkSize;
  const rand = makeChunkRng(seed, cx, cz, 71);

  // Skip placing random ruined clutter right inside Capital plaza center
  const isCapitalCenter = cx === 0 && cz === 0;

  // 1. Roadside milestone lantern / abandoned cart along any road passing through this chunk
  if (roadSegments && roadSegments.length > 0 && !isCapitalCenter) {
    const candidates: Array<{ x: number; z: number; yaw: number; side: number }> = [];
    for (let i = 0; i < roadSegments.length; i++) {
      const seg = roadSegments[i];
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const len = Math.hypot(dx, dz);
      if (len < 12) continue;
      const steps = Math.max(1, Math.floor(len / 46));
      for (let k = 1; k < steps; k++) {
        const t = k / steps;
        const rx = seg.x1 + dx * t;
        const rz = seg.z1 + dz * t;
        if (Math.abs(rx - baseX) > half - 8 || Math.abs(rz - baseZ) > half - 8) continue;
        const nx = -dz / len;
        const nz = dx / len;
        const side = (i + k) % 2 === 0 ? 1 : -1;
        const off = seg.halfWidth + 2.15;
        candidates.push({
          x: rx + nx * side * off,
          z: rz + nz * side * off,
          yaw: Math.atan2(dx, dz),
          side,
        });
      }
    }
    if (candidates.length > 0) {
      const pick = candidates[Math.floor(rand() * candidates.length)];
      const depth = sampleWaterDepth(pick.x, pick.z);
      const y = sampleHeight(pick.x, pick.z);
      if (depth <= 0.15 && y > waterLevel + 0.35 && !isRoadAt(pick.x, pick.z)) {
        const isCart = rand() < 0.28;
        out.push({
          id: `sl_road_${cx}_${cz}`,
          kind: isCart ? 'abandonedCart' : 'milestoneLantern',
          x: pick.x,
          y,
          z: pick.z,
          yaw: isCart ? pick.yaw + (rand() - 0.5) * 0.6 : pick.yaw + (pick.side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5),
          scale: 1,
          hasSmoke: false,
          smokeOffsetY: 0,
          hasLantern: !isCart,
        });
      }
    }
  }

  // 2. Organic horizon POI (campfire, ruin arch, statue, or lookout tower)
  const targetCount = isCapitalCenter ? 1 : 2;
  for (let attempt = 0; attempt < 10 && out.length < targetCount; attempt++) {
    const px = baseX + (rand() - 0.5) * (chunkSize - 26);
    const pz = baseZ + (rand() - 0.5) * (chunkSize - 26);
    if (isCapitalCenter && Math.hypot(px, pz) < 38) continue;
    if (isRoadAt(px, pz)) continue;
    if (out.some((p) => Math.hypot(p.x - px, p.z - pz) < 28)) continue;

    const depth = sampleWaterDepth(px, pz);
    if (depth > 0.18) continue;
    const y = sampleHeight(px, pz);
    if (y < waterLevel + 0.45) continue;

    const biome = sampleBiome(px, pz);
    const nearbyLow =
      Math.min(
        sampleHeight(px + 9, pz),
        sampleHeight(px - 9, pz),
        sampleHeight(px, pz + 9),
        sampleHeight(px, pz - 9),
      );
    const isCrest = y - nearbyLow > 1.4;
    const isCoast =
      sampleWaterDepth(px + 12, pz) > 0.6 ||
      sampleWaterDepth(px - 12, pz) > 0.6 ||
      sampleWaterDepth(px, pz + 12) > 0.6 ||
      sampleWaterDepth(px, pz - 12) > 0.6;

    const roll = rand();
    let kind: SightlineKind;
    if (isCoast && roll < 0.62) {
      kind = 'campfire';
    } else if (isCrest && roll < 0.55) {
      kind = rand() < 0.5 ? 'lookoutTower' : 'ruinArch';
    } else if (biome === 'desert' || biome === 'obsidian' || biome === 'tundra') {
      kind = roll < 0.38 ? 'ruinArch' : roll < 0.68 ? 'statue' : 'campfire';
    } else if (roll < 0.36) {
      kind = 'campfire';
    } else if (roll < 0.62) {
      kind = 'ruinArch';
    } else if (roll < 0.82) {
      kind = 'statue';
    } else {
      kind = 'abandonedCart';
    }

    out.push({
      id: `sl_${kind}_${cx}_${cz}_${out.length}`,
      kind,
      x: px,
      y,
      z: pz,
      yaw: rand() * Math.PI * 2,
      scale: kind === 'ruinArch' ? 0.9 + rand() * 0.25 : 0.92 + rand() * 0.18,
      hasSmoke: kind === 'campfire',
      smokeOffsetY: kind === 'campfire' ? 0.6 : 0,
      hasLantern: kind === 'lookoutTower',
    });
  }

  return out;
}

/**
 * Anchors 0-2 discoverable exploration caches beside chunk sightlines or sandy coasts
 * so stepping off-road always offers lightweight rewards.
 */
export function resolveChunkCachePlacements(params: {
  cx: number;
  cz: number;
  seed: number;
  waterLevel: number;
  sightlines: ReadonlyArray<SightlinePlacement>;
  sampleHeight: (x: number, z: number) => number;
  sampleWaterDepth: (x: number, z: number) => number;
  isRoadAt: (x: number, z: number) => boolean;
}): CachePlacement[] {
  const { cx, cz, seed, waterLevel, sightlines, sampleHeight, sampleWaterDepth, isRoadAt } = params;
  const rand = makeChunkRng(seed, cx, cz, 193);
  const out: CachePlacement[] = [];

  for (let i = 0; i < sightlines.length && out.length < 2; i++) {
    const sl = sightlines[i];
    if (sl.kind === 'milestoneLantern') continue;
    if (rand() > 0.62) continue;
    const ang = rand() * Math.PI * 2;
    const dist = sl.kind === 'lookoutTower' ? 4.2 : 2.8 + rand() * 1.4;
    const px = sl.x + Math.cos(ang) * dist;
    const pz = sl.z + Math.sin(ang) * dist;
    if (isRoadAt(px, pz) || sampleWaterDepth(px, pz) > 0.15) continue;
    const py = sampleHeight(px, pz);
    if (py < waterLevel + 0.25) continue;

    const nearWater =
      sampleWaterDepth(px + 9, pz) > 0.5 ||
      sampleWaterDepth(px - 9, pz) > 0.5 ||
      sampleWaterDepth(px, pz + 9) > 0.5 ||
      sampleWaterDepth(px, pz - 9) > 0.5;

    let kind: CacheKind;
    let glowColor: number;
    if (nearWater && sl.kind === 'campfire') {
      kind = 'shoreSalvage';
      glowColor = 0x38bdf8;
    } else if (sl.kind === 'ruinArch' || sl.kind === 'lookoutTower') {
      kind = 'relicChest';
      glowColor = 0xfbbf24;
    } else if (sl.kind === 'statue') {
      kind = 'shrineOffering';
      glowColor = 0x5eead4;
    } else {
      kind = 'crate';
      glowColor = 0xf59e0b;
    }

    out.push({
      id: `cache_${kind}_${cx}_${cz}_${out.length}`,
      kind,
      x: px,
      y: py,
      z: pz,
      yaw: rand() * Math.PI * 2,
      glowColor,
    });
  }

  return out;
}

const TRAVELER_COATS = [0x3b82f6, 0x0f766e, 0xb45309, 0x7c2d12, 0x475569, 0x6d28d9];

export function buildRoadTravelerStates(
  roadSegments: ReadonlyArray<RoadSegmentInput>,
  maxCount = 6,
): RoadTravelerState[] {
  const usable = roadSegments.filter((s) => Math.hypot(s.x2 - s.x1, s.z2 - s.z1) >= 24);
  if (usable.length === 0 || maxCount <= 0) return [];
  const count = Math.min(maxCount, usable.length);
  const out: RoadTravelerState[] = [];
  for (let i = 0; i < count; i++) {
    const seg = usable[i % usable.length];
    const t = ((i * 0.31 + 0.15) % 0.72) + 0.12;
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len = Math.max(1, Math.hypot(dx, dz));
    // Walk on the side shoulder so travelers/guards don't block the player's center road line
    const sideOff = (i % 2 === 0 ? 1 : -1) * Math.max(0.8, seg.halfWidth * 0.58);
    const nx = (-dz / len) * sideOff;
    const nz = (dx / len) * sideOff;
    const x1 = seg.x1 + nx;
    const z1 = seg.z1 + nz;
    const x2 = seg.x2 + nx;
    const z2 = seg.z2 + nz;
    const role = i % 2 === 0 ? 'guard' : 'traveler';
    out.push({
      id: `road_${role}_${i}`,
      role,
      x1,
      z1,
      x2,
      z2,
      t,
      dir: i % 3 === 0 ? -1 : 1,
      speed: role === 'guard' ? 2.55 : 2.15,
      pauseTimer: 0,
      pauseDuration: 2.8 + (i % 3) * 0.9,
      x: x1 + (x2 - x1) * t,
      z: z1 + (z2 - z1) * t,
      yaw: Math.atan2(x2 - x1, z2 - z1),
      moving: true,
      coatColor: role === 'guard' ? 0x1e3a8a : TRAVELER_COATS[i % TRAVELER_COATS.length],
    });
  }
  return out;
}

export function stepRoadTraveler(state: RoadTravelerState, dt: number): RoadTravelerState {
  if (dt <= 0) return state;
  if (state.pauseTimer > 0) {
    state.pauseTimer = Math.max(0, state.pauseTimer - dt);
    state.moving = false;
    return state;
  }

  const dx = state.x2 - state.x1;
  const dz = state.z2 - state.z1;
  const len = Math.max(1, Math.hypot(dx, dz));
  const stepT = (state.speed * dt) / len;
  let nextT = state.t + state.dir * stepT;
  if (nextT >= 0.96) {
    nextT = 0.96;
    state.dir = -1;
    state.pauseTimer = state.pauseDuration;
    state.moving = false;
  } else if (nextT <= 0.04) {
    nextT = 0.04;
    state.dir = 1;
    state.pauseTimer = state.pauseDuration;
    state.moving = false;
  } else {
    state.moving = true;
  }
  state.t = nextT;
  state.x = state.x1 + dx * nextT;
  state.z = state.z1 + dz * nextT;
  state.yaw = state.dir === 1 ? Math.atan2(dx, dz) : Math.atan2(-dx, -dz);
  return state;
}

export function resolveBiomeAmbientAudioCue(params: {
  biome: BiomeId;
  locationMode: 'world' | 'interior' | 'cave' | 'dungeon';
  nearCoast: boolean;
  nearCampfire: boolean;
  isNight: boolean;
  isUnderground: boolean;
  randVal: number;
}): AmbientAudioCueDecision {
  const { biome, locationMode, nearCoast, nearCampfire, isNight, isUnderground, randVal } = params;
  if (locationMode !== 'world' || isUnderground) {
    return { kind: 'none', gainScale: 0, cooldownSec: 4.5 };
  }
  if (nearCampfire && randVal < 0.65) {
    return { kind: 'campfireCrackle', gainScale: 0.9, cooldownSec: 1.9 + randVal * 1.4 };
  }
  if (nearCoast) {
    return randVal < 0.55
      ? { kind: 'oceanWave', gainScale: 0.85, cooldownSec: 4.2 + randVal * 2.5 }
      : { kind: 'seaGull', gainScale: 0.65, cooldownSec: 5.5 + randVal * 3.5 };
  }
  if (isNight && biome !== 'tundra') {
    return { kind: 'nightCricket', gainScale: 0.65, cooldownSec: 2.8 + randVal * 2.2 };
  }
  if (
    biome === 'highland' ||
    biome === 'desert' ||
    biome === 'savanna' ||
    biome === 'tundra' ||
    biome === 'obsidian'
  ) {
    return { kind: 'wind', gainScale: biome === 'highland' || biome === 'tundra' ? 0.85 : 0.72, cooldownSec: 4.5 + randVal * 3.0 };
  }
  if (
    biome === 'forest' ||
    biome === 'village' ||
    biome === 'meadow' ||
    biome === 'cherry_blossom' ||
    biome === 'jungle' ||
    biome === 'autumn'
  ) {
    if (biome === 'meadow' && randVal < 0.25) {
      return { kind: 'wind', gainScale: 0.55, cooldownSec: 4.6 + randVal * 2.8 };
    }
    return { kind: 'forestBird', gainScale: 0.65, cooldownSec: 3.8 + randVal * 3.4 };
  }
  return { kind: 'none', gainScale: 0, cooldownSec: 4.5 };
}
