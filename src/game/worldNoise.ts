import type { BiomeId } from './types';

const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;

const GRAD2: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
  [1, 0],
  [-1, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0, 1],
  [0, -1],
];

export const DEFAULT_WORLD_SEED = 0x5f3759df;

export interface OctaveNoiseOptions {
  octaves?: 3 | 4;
  baseFrequency: number;
  amplitude: number;
  lacunarity?: number;
  persistence?: number;
  offsetSalt?: number;
}

export const SEA_LEVEL = -1.35;

export interface ClimateSample {
  continental: number;
  continentalness: number;
  temperature: number;
  moisture: number;
  arcane: number;
  ridge: number;
  riverField: number;
  lakeField: number;
}

/**
 * Generates a cryptographically strong random 32-bit unsigned world seed (never 0).
 */
export function createRandomWorldSeed(): number {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return (arr[0] >>> 0) || 1;
  }
  return ((Math.floor(Math.random() * 0xfffffffe) + 1) >>> 0) || 1;
}

/**
 * 32-bit SplitMix / Murmur-style avalanche mixer so neighboring integers never correlate.
 */
export function mixSeed32(value: number): number {
  let z = (value >>> 0) + 0x9e3779b9;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
  return (z ^ (z >>> 16)) >>> 0;
}

/**
 * Combines chunk coordinates (cx, cz) with the active worldSeed without symmetric or linear repetition.
 */
export function hashChunkWithWorldSeed(cx: number, cz: number, worldSeed: number): number {
  let h = mixSeed32((worldSeed >>> 0) ^ 0x6d2b79f5);
  h = mixSeed32(h ^ Math.imul(cx | 0, 0x27d4eb2d));
  h = mixSeed32(h ^ Math.imul(cz | 0, 0x165667b1));
  return h || 1;
}

/**
 * Creates a deterministic 32-bit PRNG (Mulberry32) from any seed.
 */
export function createSeededRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Seeded 2D Simplex Noise generator using Gustavson's isotropic gradient lattice
 * and a Fisher-Yates shuffled permutation table — zero trigonometric periodicity.
 */
export class SimplexNoise2D {
  private readonly perm: Uint8Array;
  private readonly permMod12: Uint8Array;

  constructor(seed: number) {
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;

    const rand = createSeededRng(mixSeed32(seed));
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = p[i];
      p[i] = p[j];
      p[j] = tmp;
    }

    this.perm = new Uint8Array(512);
    this.permMod12 = new Uint8Array(512);
    for (let i = 0; i < 512; i++) {
      this.perm[i] = p[i & 255];
      this.permMod12[i] = this.perm[i] % 12;
    }
  }

  public sample(xin: number, yin: number): number {
    let n0 = 0;
    let n1 = 0;
    let n2 = 0;

    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const x0 = xin - (i - t);
    const y0 = yin - (j - t);

    let i1 = 0;
    let j1 = 0;
    if (x0 > y0) {
      i1 = 1;
      j1 = 0;
    } else {
      i1 = 0;
      j1 = 1;
    }

    const x1 = x0 - i1 + G2;
    const y1 = y0 - j1 + G2;
    const x2 = x0 - 1.0 + 2.0 * G2;
    const y2 = y0 - 1.0 + 2.0 * G2;

    const ii = i & 255;
    const jj = j & 255;

    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 >= 0) {
      const gi0 = this.permMod12[ii + this.perm[jj]];
      const g0 = GRAD2[gi0];
      t0 *= t0;
      n0 = t0 * t0 * (g0[0] * x0 + g0[1] * y0);
    }

    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 >= 0) {
      const gi1 = this.permMod12[ii + i1 + this.perm[jj + j1]];
      const g1 = GRAD2[gi1];
      t1 *= t1;
      n1 = t1 * t1 * (g1[0] * x1 + g1[1] * y1);
    }

    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 >= 0) {
      const gi2 = this.permMod12[ii + 1 + this.perm[jj + 1]];
      const g2 = GRAD2[gi2];
      t2 *= t2;
      n2 = t2 * t2 * (g2[0] * x2 + g2[1] * y2);
    }

    return 70.0 * (n0 + n1 + n2);
  }
}

interface SeedNoiseChannels {
  seed: number;
  elevation: SimplexNoise2D;
  ridge: SimplexNoise2D;
  temperature: SimplexNoise2D;
  moisture: SimplexNoise2D;
  arcane: SimplexNoise2D;
  hydrology: SimplexNoise2D;
  warpX: SimplexNoise2D;
  warpZ: SimplexNoise2D;
  originShifts: ReadonlyArray<readonly [number, number]>;
}

const channelCache = new Map<number, SeedNoiseChannels>();

function getChannels(seed: number): SeedNoiseChannels {
  const normalizedSeed = (seed >>> 0) || DEFAULT_WORLD_SEED;
  const cached = channelCache.get(normalizedSeed);
  if (cached) return cached;

  if (channelCache.size >= 8) {
    const oldest = channelCache.keys().next().value;
    if (oldest !== undefined) channelCache.delete(oldest);
  }

  const rng = createSeededRng(mixSeed32(normalizedSeed));
  const originShifts: Array<readonly [number, number]> = [];
  for (let i = 0; i < 8; i++) {
    originShifts.push([(rng() - 0.5) * 4096, (rng() - 0.5) * 4096]);
  }

  const channels: SeedNoiseChannels = {
    seed: normalizedSeed,
    elevation: new SimplexNoise2D(mixSeed32(normalizedSeed ^ 0x13579bdf)),
    ridge: new SimplexNoise2D(mixSeed32(normalizedSeed ^ 0x2468ace0)),
    temperature: new SimplexNoise2D(mixSeed32(normalizedSeed ^ 0x7f4a7c15)),
    moisture: new SimplexNoise2D(mixSeed32(normalizedSeed ^ 0x9e3779b9)),
    arcane: new SimplexNoise2D(mixSeed32(normalizedSeed ^ 0xc2b2ae35)),
    hydrology: new SimplexNoise2D(mixSeed32(normalizedSeed ^ 0x517cc1b7)),
    warpX: new SimplexNoise2D(mixSeed32(normalizedSeed ^ 0x85ebca6b)),
    warpZ: new SimplexNoise2D(mixSeed32(normalizedSeed ^ 0x27d4eb2d)),
    originShifts,
  };
  channelCache.set(normalizedSeed, channels);
  return channels;
}

function evalFbmChannel(
  noise: SimplexNoise2D,
  worldX: number,
  worldZ: number,
  shifts: ReadonlyArray<readonly [number, number]>,
  octaves: 3 | 4,
  baseFrequency: number,
  amplitude: number,
  lacunarity: number,
  persistence: number,
  shiftStart: number,
): number {
  let sum = 0;
  let freq = baseFrequency;
  let amp = amplitude;
  let norm = 0;

  for (let o = 0; o < octaves; o++) {
    const [ox, oz] = shifts[(shiftStart + o) % shifts.length];
    sum += noise.sample(worldX * freq + ox, worldZ * freq + oz) * amp;
    norm += amp;
    freq *= lacunarity;
    amp *= persistence;
  }

  return norm > 0 ? (sum / norm) * amplitude : 0;
}

/**
 * Evaluates 3 to 4 octaves of seeded 2D Simplex fBm strictly from global (worldX, worldZ) and worldSeed.
 */
export function fbmSimplex2D(
  worldX: number,
  worldZ: number,
  worldSeed: number,
  opts: OctaveNoiseOptions,
): number {
  const ch = getChannels(worldSeed);
  const octaves: 3 | 4 = opts.octaves === 3 ? 3 : 4;
  const lacunarity = opts.lacunarity ?? 2.09;
  const persistence = opts.persistence ?? 0.5;
  const salt = opts.offsetSalt ?? 0;

  return evalFbmChannel(
    ch.elevation,
    worldX,
    worldZ,
    ch.originShifts,
    octaves,
    opts.baseFrequency,
    opts.amplitude,
    lacunarity,
    persistence,
    salt,
  );
}

/**
 * Evaluates 3 to 4 octaves of seeded ridged Simplex noise strictly from global (worldX, worldZ) and worldSeed.
 * Returns [0, amplitude] with sharp mountain/ridge crests and non-repeating valley basins.
 */
export function ridgedSimplex2D(
  worldX: number,
  worldZ: number,
  worldSeed: number,
  opts: OctaveNoiseOptions,
): number {
  const ch = getChannels(worldSeed);
  const octaves: 3 | 4 = opts.octaves === 3 ? 3 : 4;
  const lacunarity = opts.lacunarity ?? 2.11;
  const persistence = opts.persistence ?? 0.5;
  const salt = opts.offsetSalt ?? 2;

  let sum = 0;
  let freq = opts.baseFrequency;
  let amp = opts.amplitude;
  let norm = 0;
  let weight = 1;

  for (let o = 0; o < octaves; o++) {
    const [ox, oz] = ch.originShifts[(salt + o) % ch.originShifts.length];
    const n = ch.ridge.sample(worldX * freq + ox, worldZ * freq + oz);
    let signal = 1 - Math.abs(n);
    signal = signal * signal * weight;
    weight = Math.max(0.18, Math.min(1, signal * 1.45));
    sum += signal * amp;
    norm += amp;
    freq *= lacunarity;
    amp *= persistence;
  }

  return norm > 0 ? (sum / norm) * opts.amplitude : 0;
}

/**
 * Samples vast Minecraft-scale continental climate, mountain ridges, valleys, and hydrology fields.
 */
export function sampleClimateAt(worldX: number, worldZ: number, worldSeed: number): ClimateSample {
  const ch = getChannels(worldSeed);
  const warpScale = 0.00072;
  const warpStrength = 92;

  // Large-scale organic domain warp creates sweeping continents, valleys, and non-repeating river meanders
  const wx =
    (ch.warpX.sample(worldX * warpScale + ch.originShifts[0][0], worldZ * warpScale + ch.originShifts[0][1]) * 0.72 +
      ch.warpX.sample(
        worldX * warpScale * 2.15 + ch.originShifts[1][0],
        worldZ * warpScale * 2.15 + ch.originShifts[1][1],
      ) *
        0.28) *
    warpStrength;
  const wz =
    (ch.warpZ.sample(worldX * warpScale + ch.originShifts[2][0], worldZ * warpScale + ch.originShifts[2][1]) * 0.72 +
      ch.warpZ.sample(
        worldX * warpScale * 2.15 + ch.originShifts[3][0],
        worldZ * warpScale * 2.15 + ch.originShifts[3][1],
      ) *
        0.28) *
    warpStrength;

  const qx = worldX + wx;
  const qz = worldZ + wz;

  const continental = evalFbmChannel(
    ch.elevation,
    qx,
    qz,
    ch.originShifts,
    4,
    0.00074,
    1.0,
    2.06,
    0.5,
    0,
  );
  // Global low-frequency continentalness map distinguishing inland continents from shallow coasts and deep ocean basins
  const rawOceanField = evalFbmChannel(
    ch.elevation,
    qx - 540,
    qz + 410,
    ch.originShifts,
    3,
    0.00052,
    1.0,
    2.02,
    0.5,
    7,
  );
  const kingdomShelf = smoothstep(410, 145, Math.hypot(worldX - 35, worldZ + 10));
  const continentalness = Math.max(-1, Math.min(1, rawOceanField - 0.1 + kingdomShelf * 0.48));
  const rawTemperature = evalFbmChannel(
    ch.temperature,
    qx,
    qz,
    ch.originShifts,
    3,
    0.00064,
    1.0,
    2.08,
    0.5,
    1,
  );
  // Logical latitude temperature gradient: colder north (z < 0), warmer south (z > 0)
  const latitudeBias = Math.max(-0.26, Math.min(0.26, worldZ / 1150));
  const temperature = Math.max(-1, Math.min(1, rawTemperature * 0.8 + latitudeBias));

  const moisture = evalFbmChannel(
    ch.moisture,
    qx,
    qz,
    ch.originShifts,
    3,
    0.00068,
    1.0,
    2.1,
    0.5,
    3,
  );
  const arcane = evalFbmChannel(
    ch.arcane,
    qx,
    qz,
    ch.originShifts,
    3,
    0.00096,
    1.0,
    2.05,
    0.5,
    5,
  );
  const ridge = ridgedSimplex2D(qx, qz, worldSeed, {
    octaves: 4,
    baseFrequency: 0.00148,
    amplitude: 1.0,
    lacunarity: 2.12,
    persistence: 0.48,
    offsetSalt: 4,
  });

  const riverField = evalFbmChannel(
    ch.hydrology,
    qx,
    qz,
    ch.originShifts,
    3,
    0.00112,
    1.0,
    2.04,
    0.45,
    6,
  );
  const lakeField = evalFbmChannel(
    ch.hydrology,
    qx + 380,
    qz - 290,
    ch.originShifts,
    3,
    0.00175,
    1.0,
    2.02,
    0.5,
    2,
  );

  return { continental, continentalness, temperature, moisture, arcane, ridge, riverField, lakeField };
}

/**
 * Classifies large, coherent, smoothly transitioning Minecraft-style biomes from low-frequency
 * Temperature (cold -> hot) and Humidity/Moisture (dry -> wet) noise plus elevation relief.
 */
export function sampleBiomeFromNoise(worldX: number, worldZ: number, worldSeed: number, precomputed?: ClimateSample): BiomeId {
  if (Math.hypot(worldX, worldZ) < 64) {
    return 'village';
  }

  const c = precomputed ?? sampleClimateAt(worldX, worldZ, worldSeed);

  // Cold Zone: Snowy Tundra / Frostpeak Taiga (cold across all humidity levels, or frozen alpine peaks)
  if (c.temperature < -0.17 || (c.continental > 0.25 && c.ridge > 0.68 && c.temperature < 0.03)) {
    return 'tundra';
  }

  // Towering Mountain Ranges & Highland Ridges
  if (c.continental > 0.14 || (c.ridge > 0.63 && c.continental > 0.01)) {
    return 'highland';
  }

  // Hot / Warm Belt (Temperature > 0.12): Desert (very low), Savanna/Badlands (low), Autumn/Forest (mod), Jungle (high)
  if (c.temperature > 0.12) {
    if (c.moisture < -0.13) {
      return 'desert';
    }
    if (c.moisture < 0.03) {
      return c.arcane > 0.2 ? 'obsidian' : 'savanna';
    }
    if (c.moisture > 0.09 && c.continental < 0.24) {
      return 'jungle';
    }
    return c.arcane > 0.15 ? 'savanna' : 'forest';
  }

  // Warm-to-Temperate edge humid lowlands -> Jungle
  if (c.moisture > 0.18 && c.continental < 0.16 && c.temperature > -0.02) {
    return 'jungle';
  }

  // Cool/Mild & arcane highlands or rocky mesas
  if (c.arcane > 0.24 && c.moisture < 0.08) {
    return 'obsidian';
  }

  // Mild / Temperate Belt (-0.17 <= Temperature <= 0.12):
  // - Low/Moderate humidity -> Plains ('meadow')
  // - Moderate/Wet mild sweet spot -> Cherry Blossom Grove ('cherry_blossom') or Crimson Maple ('autumn')
  // - Moderate/High humidity -> Lush Forest ('forest')
  if (c.moisture < -0.04) {
    if (c.temperature > 0.05 && c.moisture < -0.14) {
      return 'savanna';
    }
    return 'meadow';
  }

  if (c.moisture >= -0.01 && c.moisture <= 0.19 && c.temperature >= -0.08 && c.temperature <= 0.09 && c.arcane >= 0.02) {
    return 'cherry_blossom';
  }

  if (c.arcane < -0.14 && c.temperature < 0.04) {
    return 'autumn';
  }

  if (c.moisture >= 0.01) {
    return 'forest';
  }

  return 'meadow';
}

/**
 * Natural lake basin factor (0 = dry land, 1 = deep lake center) strictly inside non-arid valleys.
 */
export function sampleNaturalLakeFactor(worldX: number, worldZ: number, worldSeed: number, c?: ClimateSample): number {
  if (Math.hypot(worldX, worldZ) < 84) return 0;
  const climate = c ?? sampleClimateAt(worldX, worldZ, worldSeed);
  // Lakes form logically in lowland valleys & moist basins, never on steep mountain crests or dry desert dunes
  if (climate.continental > 0.08 || climate.moisture < -0.14) return 0;
  if (climate.temperature > 0.16 && climate.moisture < 0.02) return 0;
  if (climate.lakeField >= -0.21) return 0;
  const valleyMask = smoothstep(0.08, -0.12, climate.continental);
  const basin = smoothstep(-0.21, -0.42, climate.lakeField);
  return basin * valleyMask;
}

/**
 * Natural meandering tributary river factor (0 = dry land, 1 = channel center) flowing through valleys.
 */
export function sampleValleyRiverFactor(worldX: number, worldZ: number, worldSeed: number, c?: ClimateSample): number {
  if (Math.hypot(worldX, worldZ) < 80) return 0;
  const climate = c ?? sampleClimateAt(worldX, worldZ, worldSeed);
  // Rivers naturally cut through valleys & plains (continental < 0.14), fading out at arid desert or alpine peaks
  if (climate.continental >= 0.14 || climate.moisture < -0.18) return 0;
  if (climate.temperature > 0.18 && climate.moisture < 0.0) return 0;
  const width = 0.028 + smoothstep(0.06, -0.26, climate.continental) * 0.012;
  const absR = Math.abs(climate.riverField);
  if (absR >= width) return 0;
  const channel = 1 - absR / width;
  const valleyMask = smoothstep(0.14, 0.0, climate.continental);
  return channel * channel * (3 - 2 * channel) * valleyMask;
}

/**
 * Computes ocean & coastal seabed elevation drop-off relative to SEA_LEVEL:
 * - Shallow coasts & beaches (continentalness in [-0.15, 0.02]): 2 to 6 blocks deep (~2.2m to 6.6m below SEA_LEVEL)
 * - Ocean & Deep Ocean (continentalness < -0.15): 6 to 34+ blocks deep with sandbars, drop-offs, and ocean trenches
 */
export function sampleOceanTargetY(worldX: number, worldZ: number, worldSeed: number, c?: ClimateSample): {
  oceanWeight: number;
  seabedY: number;
} {
  const climate = c ?? sampleClimateAt(worldX, worldZ, worldSeed);
  if (climate.continentalness >= 0.02) {
    return { oceanWeight: 0, seabedY: SEA_LEVEL + 0.6 };
  }

  const coastBlend = smoothstep(0.02, -0.05, climate.continentalness);
  const shallowDrop = smoothstep(0.0, -0.16, climate.continentalness);
  const shelfDrop = smoothstep(-0.15, -0.34, climate.continentalness);
  const abyssalDrop = smoothstep(-0.32, -0.68, climate.continentalness);

  // Underwater sandbars on shelves, volcanic ridges, and winding abyssal trenches
  const sandbar = Math.max(0, 0.5 + 0.5 * climate.arcane) * 2.1 * (1 - abyssalDrop * 0.78);
  const ridgeLift = Math.pow(Math.max(0, climate.ridge - 0.52) / 0.48, 1.35) * 4.8 * shelfDrop * (1 - abyssalDrop * 0.45);
  const canyonCut = smoothstep(0.24, 0.0, Math.abs(climate.riverField)) * abyssalDrop * 8.4;
  const trenchRelief = climate.ridge * 7.2 * abyssalDrop;

  const depthMeters =
    1.4 +
    shallowDrop * 5.1 + // Shallow Coast: ~2.2m to 6.5m below SEA_LEVEL (2 to 6 blocks deep)
    shelfDrop * 11.4 + // Continental Shelf / Ocean: ~6.5m to 18m below SEA_LEVEL
    abyssalDrop * 20.5 + // Deep Ocean / Trenches: ~18m to 38m+ below SEA_LEVEL
    trenchRelief +
    canyonCut -
    ridgeLift -
    sandbar;

  return {
    oceanWeight: coastBlend,
    seabedY: SEA_LEVEL - Math.max(1.2, depthMeters),
  };
}

export function sampleBaseTerrainHeightNoise(worldX: number, worldZ: number, worldSeed: number, precomputed?: ClimateSample): number {
  const c = precomputed ?? sampleClimateAt(worldX, worldZ, worldSeed);

  // Rolling medium-scale relief
  const fbmRelief = fbmSimplex2D(worldX, worldZ, worldSeed, {
    octaves: 4,
    baseFrequency: 0.0046,
    amplitude: 4.8,
    lacunarity: 2.08,
    persistence: 0.48,
    offsetSalt: 0,
  });

  // Valley depression weight vs towering Mountain Massif weight
  const valleyWeight = smoothstep(0.04, -0.28, c.continental);
  const mountainMass = smoothstep(0.04, 0.42, c.continental);
  const coldAlpine = smoothstep(-0.08, -0.35, c.temperature) * smoothstep(-0.04, 0.28, c.continental);
  const aridWeight = smoothstep(0.12, 0.34, c.temperature) * smoothstep(-0.04, -0.24, c.moisture);
  const savannaWeight = smoothstep(0.08, 0.28, c.temperature) * smoothstep(0.06, -0.1, c.moisture) * (1 - aridWeight);
  const jungleWeight = smoothstep(0.06, 0.3, c.moisture) * smoothstep(-0.04, 0.24, c.temperature);
  const arcaneWeight = smoothstep(0.16, 0.38, c.arcane) * smoothstep(0.14, -0.12, c.moisture);

  // Towering ridged mountain ranges (+14m to +31m peaks!) & flat lush river valleys
  const mountainHeight =
    Math.pow(mountainMass, 1.25) * (9.5 + c.ridge * 19.5) +
    coldAlpine * (4.0 + Math.pow(c.ridge, 1.6) * 8.5);
  const valleyFlatten = 1 - valleyWeight * 0.58;
  const valleyBase = -valleyWeight * 1.15;
  const jungleLowland = -jungleWeight * 0.7;
  const duneWaves = aridWeight * (c.ridge * 4.2 - 0.8);
  const badlandsTerrace =
    savannaWeight * (Math.round((fbmRelief * 0.55 + 1.5) * 0.9) / 0.9 - fbmRelief * 0.55) * 0.45;
  const obsidianMesa =
    arcaneWeight * (Math.round((fbmRelief + mountainHeight * 0.35 + 2.0) * 0.85) / 0.85 - fbmRelief) * 0.55;

  return fbmRelief * valleyFlatten + valleyBase + mountainHeight + jungleLowland + duneWaves + badlandsTerrace + obsidianMesa;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
