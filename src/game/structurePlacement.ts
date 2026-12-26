import { BLOCK_GRID_SIZE } from './miningRules';
import type { BiomeId } from './types';
import {
  CHUNK_SIZE,
  OASIS_POS,
  PASTURE_POS,
  RIVERFORD_POS,
  ROAD_SEGMENTS,
  SOVYONG_POS,
  FROSTPEAK_POS,
  CATACOMBS_POS,
  HIGHLAND_CAVE_POS,
  EMBERVEIN_CAVE_POS,
  SUNSCORCH_CAVE_POS,
  JUNGLE_POS,
  WATER_LEVEL,
  getBiomeAt,
  getBridgeCrossingsForSeed,
  getOceanFactor,
  getRoadFactor,
  getTerrainHeight,
  getWaterFactor,
  isOnBridge,
  sampleTerrainColumn,
  type BridgeCrossingSpec,
  type RoadSegmentSpec,
} from './worldData';
import type { ClimateSample } from './worldNoise';

export type WorldStructureKind =
  | 'cottage'
  | 'townhouse'
  | 'desertHut'
  | 'desertTemple'
  | 'campsite'
  | 'watchtower'
  | 'windmill'
  | 'shrine'
  | 'ruin'
  | 'cave'
  | 'dungeonGate';

export interface StructureSpec {
  halfWidth: number;
  halfDepth: number;
  maxSlope: number;
  corridorMargin: number;
  minSpacing: number;
  foundationPad: number;
  allowedBiomes: ReadonlyArray<BiomeId> | 'any';
}

export const STRUCTURE_SPECS: Record<WorldStructureKind, StructureSpec> = {
  cottage: {
    halfWidth: 4.8,
    halfDepth: 3.9,
    maxSlope: 1.75,
    corridorMargin: 3.2,
    minSpacing: 22,
    foundationPad: 0.75,
    allowedBiomes: ['meadow', 'forest', 'cherry_blossom', 'autumn', 'tundra', 'highland'],
  },
  townhouse: {
    halfWidth: 4.8,
    halfDepth: 3.9,
    maxSlope: 1.7,
    corridorMargin: 3.2,
    minSpacing: 24,
    foundationPad: 0.75,
    allowedBiomes: ['meadow', 'forest', 'cherry_blossom', 'autumn', 'highland'],
  },
  desertHut: {
    halfWidth: 4.4,
    halfDepth: 3.8,
    maxSlope: 1.85,
    corridorMargin: 3.0,
    minSpacing: 22,
    foundationPad: 0.75,
    allowedBiomes: ['desert', 'savanna'],
  },
  desertTemple: {
    halfWidth: 6.0,
    halfDepth: 6.0,
    maxSlope: 2.0,
    corridorMargin: 3.6,
    minSpacing: 28,
    foundationPad: 0.9,
    allowedBiomes: ['desert', 'savanna'],
  },
  campsite: {
    halfWidth: 2.8,
    halfDepth: 2.6,
    maxSlope: 1.65,
    corridorMargin: 2.4,
    minSpacing: 16,
    foundationPad: 0.5,
    allowedBiomes: 'any',
  },
  watchtower: {
    halfWidth: 2.4,
    halfDepth: 2.4,
    maxSlope: 2.3,
    corridorMargin: 2.6,
    minSpacing: 20,
    foundationPad: 0.85,
    allowedBiomes: 'any',
  },
  windmill: {
    halfWidth: 3.4,
    halfDepth: 3.4,
    maxSlope: 1.65,
    corridorMargin: 3.4,
    minSpacing: 26,
    foundationPad: 0.8,
    allowedBiomes: ['meadow', 'highland', 'autumn', 'cherry_blossom'],
  },
  shrine: {
    halfWidth: 3.0,
    halfDepth: 3.0,
    maxSlope: 2.0,
    corridorMargin: 2.8,
    minSpacing: 20,
    foundationPad: 0.75,
    allowedBiomes: 'any',
  },
  ruin: {
    halfWidth: 3.6,
    halfDepth: 1.8,
    maxSlope: 2.3,
    corridorMargin: 2.6,
    minSpacing: 18,
    foundationPad: 0.85,
    allowedBiomes: 'any',
  },
  cave: {
    halfWidth: 4.4,
    halfDepth: 3.0,
    maxSlope: 2.5,
    corridorMargin: 3.0,
    minSpacing: 22,
    foundationPad: 0.95,
    allowedBiomes: 'any',
  },
  dungeonGate: {
    halfWidth: 3.4,
    halfDepth: 1.8,
    maxSlope: 2.0,
    corridorMargin: 3.0,
    minSpacing: 24,
    foundationPad: 0.85,
    allowedBiomes: 'any',
  },
};

export interface ChunkTerrainGrid {
  cx: number;
  cz: number;
  seed: number;
  centerX: number;
  centerZ: number;
  segs: number;
  step: number;
  gridStride: number;
  heightGrid: Float32Array;
  waterFactorGrid: Float32Array;
  inlandWaterGrid: Float32Array;
  oceanFactorGrid: Float32Array;
  roadFactorGrid: Float32Array;
  biomeGrid: BiomeId[];
  climateGrid?: ClimateSample[];
  hasWater: boolean;
}

/**
 * Evaluates & caches finalized terrain heightmap, biome map, water mask, and road mask
 * for chunk (cx, cz) plus a 1-cell shared border ring.
 */
export function buildChunkTerrainGrid(
  cx: number,
  cz: number,
  seed: number,
  samplers?: {
    sampleHeight?: (wx: number, wz: number, s: number) => number;
    sampleWater?: (wx: number, wz: number, s: number) => number;
    sampleOcean?: (wx: number, wz: number, s: number) => number;
    sampleRoad?: (wx: number, wz: number) => number;
    sampleBiome?: (wx: number, wz: number, s: number) => BiomeId;
  },
): ChunkTerrainGrid {
  const useFastColumn = !samplers;
  const sampleHeight = samplers?.sampleHeight ?? getTerrainHeight;
  const sampleWater = samplers?.sampleWater ?? getWaterFactor;
  const sampleOcean = samplers?.sampleOcean ?? getOceanFactor;
  const sampleRoad = samplers?.sampleRoad ?? getRoadFactor;
  const sampleBiome = samplers?.sampleBiome ?? getBiomeAt;

  const centerX = cx * CHUNK_SIZE;
  const centerZ = cz * CHUNK_SIZE;
  const segs = Math.max(24, Math.round(CHUNK_SIZE / BLOCK_GRID_SIZE));
  const step = CHUNK_SIZE / segs;
  const gridStride = segs + 3;
  const total = gridStride * gridStride;

  const heightGrid = new Float32Array(total);
  const waterFactorGrid = new Float32Array(total);
  const inlandWaterGrid = new Float32Array(total);
  const oceanFactorGrid = new Float32Array(total);
  const roadFactorGrid = new Float32Array(total);
  const biomeGrid: BiomeId[] = new Array<BiomeId>(total);
  const climateGrid: ClimateSample[] | undefined = useFastColumn ? new Array<ClimateSample>(total) : undefined;
  let hasWater = false;

  for (let iz = 0; iz < gridStride; iz++) {
    const wz = centerZ - CHUNK_SIZE * 0.5 + (iz - 1) * step;
    for (let ix = 0; ix < gridStride; ix++) {
      const wx = centerX - CHUNK_SIZE * 0.5 + (ix - 1) * step;
      const idx = iz * gridStride + ix;
      if (useFastColumn) {
        const col = sampleTerrainColumn(wx, wz, seed);
        heightGrid[idx] = col.height;
        inlandWaterGrid[idx] = col.inlandWaterFactor;
        oceanFactorGrid[idx] = col.oceanFactor;
        waterFactorGrid[idx] = col.waterFactor;
        roadFactorGrid[idx] = col.roadFactor;
        biomeGrid[idx] = col.biome;
        climateGrid![idx] = col.climate;
        if (col.height < WATER_LEVEL + 0.14 || col.waterFactor > 0.01) {
          hasWater = true;
        }
      } else {
        const h = sampleHeight(wx, wz, seed);
        const inland = sampleWater(wx, wz, seed);
        const ocean = sampleOcean(wx, wz, seed);
        const wf = Math.max(inland, ocean);
        heightGrid[idx] = h;
        inlandWaterGrid[idx] = inland;
        oceanFactorGrid[idx] = ocean;
        waterFactorGrid[idx] = wf;
        roadFactorGrid[idx] = sampleRoad(wx, wz);
        biomeGrid[idx] = sampleBiome(wx, wz, seed);
        if (h < WATER_LEVEL + 0.14 || wf > 0.01) {
          hasWater = true;
        }
      }
    }
  }

  return {
    cx,
    cz,
    seed,
    centerX,
    centerZ,
    segs,
    step,
    gridStride,
    heightGrid,
    waterFactorGrid,
    inlandWaterGrid,
    oceanFactorGrid,
    roadFactorGrid,
    biomeGrid,
    climateGrid,
    hasWater,
  };
}

/**
 * Bilinearly samples height from a finalized ChunkTerrainGrid when (wx, wz) lies within its border,
 * or falls back cleanly to exact sampler if outside.
 */
export function sampleFinalizedGridHeight(
  grid: ChunkTerrainGrid | undefined,
  wx: number,
  wz: number,
  fallbackHeight: (x: number, z: number) => number,
): number {
  if (!grid) return fallbackHeight(wx, wz);
  const gx = (wx - (grid.centerX - CHUNK_SIZE * 0.5)) / grid.step + 1;
  const gz = (wz - (grid.centerZ - CHUNK_SIZE * 0.5)) / grid.step + 1;
  if (gx < 0 || gz < 0 || gx >= grid.gridStride - 1.001 || gz >= grid.gridStride - 1.001) {
    return fallbackHeight(wx, wz);
  }
  const ix0 = Math.floor(gx);
  const iz0 = Math.floor(gz);
  const fx = gx - ix0;
  const fz = gz - iz0;
  const s = grid.gridStride;
  const h00 = grid.heightGrid[iz0 * s + ix0];
  const h10 = grid.heightGrid[iz0 * s + ix0 + 1];
  const h01 = grid.heightGrid[(iz0 + 1) * s + ix0];
  const h11 = grid.heightGrid[(iz0 + 1) * s + ix0 + 1];
  const hx0 = h00 + (h10 - h00) * fx;
  const hx1 = h01 + (h11 - h01) * fx;
  return hx0 + (hx1 - hx0) * fz;
}

export function sampleFinalizedGridWater(
  grid: ChunkTerrainGrid | undefined,
  wx: number,
  wz: number,
  fallback: (x: number, z: number) => number,
): number {
  if (!grid) return fallback(wx, wz);
  const gx = (wx - (grid.centerX - CHUNK_SIZE * 0.5)) / grid.step + 1;
  const gz = (wz - (grid.centerZ - CHUNK_SIZE * 0.5)) / grid.step + 1;
  if (gx < 0 || gz < 0 || gx >= grid.gridStride - 1.001 || gz >= grid.gridStride - 1.001) {
    return fallback(wx, wz);
  }
  const ix0 = Math.floor(gx);
  const iz0 = Math.floor(gz);
  const fx = gx - ix0;
  const fz = gz - iz0;
  const s = grid.gridStride;
  const w00 = grid.waterFactorGrid[iz0 * s + ix0];
  const w10 = grid.waterFactorGrid[iz0 * s + ix0 + 1];
  const w01 = grid.waterFactorGrid[(iz0 + 1) * s + ix0];
  const w11 = grid.waterFactorGrid[(iz0 + 1) * s + ix0 + 1];
  const wx0 = w00 + (w10 - w00) * fx;
  const wx1 = w01 + (w11 - w01) * fx;
  return wx0 + (wx1 - wx0) * fz;
}

export function sampleFinalizedGridBiome(
  grid: ChunkTerrainGrid | undefined,
  wx: number,
  wz: number,
  fallback: (x: number, z: number) => BiomeId,
): BiomeId {
  if (!grid) return fallback(wx, wz);
  const ix = Math.round((wx - (grid.centerX - CHUNK_SIZE * 0.5)) / grid.step) + 1;
  const iz = Math.round((wz - (grid.centerZ - CHUNK_SIZE * 0.5)) / grid.step) + 1;
  if (ix < 0 || iz < 0 || ix >= grid.gridStride || iz >= grid.gridStride) {
    return fallback(wx, wz);
  }
  return grid.biomeGrid[iz * grid.gridStride + ix];
}

export function sampleFinalizedGridRoad(
  grid: ChunkTerrainGrid | undefined,
  wx: number,
  wz: number,
  fallback: (x: number, z: number) => number,
): number {
  if (!grid) return fallback(wx, wz);
  const ix = Math.round((wx - (grid.centerX - CHUNK_SIZE * 0.5)) / grid.step) + 1;
  const iz = Math.round((wz - (grid.centerZ - CHUNK_SIZE * 0.5)) / grid.step) + 1;
  if (ix < 0 || iz < 0 || ix >= grid.gridStride || iz >= grid.gridStride) {
    return fallback(wx, wz);
  }
  return grid.roadFactorGrid[iz * grid.gridStride + ix];
}

function pointToSegmentDist(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 0.0001) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

export interface RoadClearanceInput {
  x: number;
  z: number;
  yaw: number;
  halfWidth: number;
  halfDepth: number;
  corridorMargin: number;
  seed: number;
  roadSegments?: ReadonlyArray<RoadSegmentSpec>;
  bridgeCrossings?: ReadonlyArray<BridgeCrossingSpec>;
  sampleRoadFactor?: (wx: number, wz: number) => number;
  checkOnBridge?: (wx: number, wz: number, seed: number) => boolean;
}

/**
 * Checks center + rotated footprint corners + segment clearance against all roads, trails,
 * capital plaza, and bridge spans so buildings, props, and trees NEVER spawn inside paths or bridges.
 */
export function isClearOfRoadCorridor(input: RoadClearanceInput): boolean {
  const roadSegments = input.roadSegments ?? ROAD_SEGMENTS;
  const bridges = input.bridgeCrossings ?? getBridgeCrossingsForSeed(input.seed);
  const roadFactorFn = input.sampleRoadFactor ?? getRoadFactor;
  const bridgeFn = input.checkOnBridge ?? isOnBridge;

  const footprintRadius = Math.hypot(input.halfWidth, input.halfDepth);

  // Central plaza circle
  if (Math.hypot(input.x, input.z) < 11.5 + footprintRadius + input.corridorMargin * 0.5) {
    return false;
  }

  // Exact analytical clearance from every road centerline + halfWidth + corridorMargin + footprintRadius
  for (let i = 0; i < roadSegments.length; i++) {
    const seg = roadSegments[i];
    const dist = pointToSegmentDist(input.x, input.z, seg.x1, seg.z1, seg.x2, seg.z2);
    if (dist < seg.halfWidth + input.corridorMargin + footprintRadius) {
      return false;
    }
  }

  // Bridge deck & approach clearance
  for (let i = 0; i < bridges.length; i++) {
    const b = bridges[i];
    const dx = input.x - b.x;
    const dz = input.z - b.z;
    const cos = Math.cos(b.yaw);
    const sin = Math.sin(b.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (
      Math.abs(lx) <= b.spanLength * 0.5 + 3.6 + footprintRadius &&
      Math.abs(lz) <= b.deckWidth * 0.5 + input.corridorMargin + footprintRadius
    ) {
      return false;
    }
  }

  // Verify center and 4 expanded rotated corners do not touch road texture / bridge surfaces
  const hw = input.halfWidth + input.corridorMargin * 0.5;
  const hd = input.halfDepth + input.corridorMargin * 0.5;
  const cosY = Math.cos(input.yaw);
  const sinY = Math.sin(input.yaw);
  const offsets: ReadonlyArray<[number, number]> = [
    [0, 0],
    [-hw, -hd],
    [hw, -hd],
    [-hw, hd],
    [hw, hd],
  ];
  for (const [ox, oz] of offsets) {
    const wx = input.x + ox * cosY + oz * sinY;
    const wz = input.z - ox * sinY + oz * cosY;
    if (roadFactorFn(wx, wz) > 0.05 || bridgeFn(wx, wz, input.seed)) {
      return false;
    }
  }

  return true;
}

export interface FootprintSample {
  centerY: number;
  minY: number;
  maxY: number;
  slopeSpan: number;
  placeY: number;
  foundationDepth: number;
  allCornersDry: boolean;
  maxWaterFactor: number;
  minCornerHeightAboveSea: number;
}

/**
 * Samples terrain elevation at center, all 4 corners, and 4 edge midpoints of a rotated footprint.
 * Computes exact placement Y and stone foundation skirt depth so zero corners ever float.
 */
export function sampleStructureFootprint(params: {
  x: number;
  z: number;
  yaw: number;
  halfWidth: number;
  halfDepth: number;
  foundationPad?: number;
  seaLevel?: number;
  sampleGroundY: (wx: number, wz: number) => number;
  sampleWaterFactor?: (wx: number, wz: number) => number;
}): FootprintSample {
  const {
    x,
    z,
    yaw,
    halfWidth,
    halfDepth,
    foundationPad = 0.75,
    seaLevel = WATER_LEVEL,
    sampleGroundY,
    sampleWaterFactor,
  } = params;

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  const samplePts: ReadonlyArray<[number, number]> = [
    [0, 0],
    [-halfWidth, -halfDepth],
    [halfWidth, -halfDepth],
    [-halfWidth, halfDepth],
    [halfWidth, halfDepth],
    [-halfWidth, 0],
    [halfWidth, 0],
    [0, -halfDepth],
    [0, halfDepth],
  ];

  let centerY = 0;
  let minY = Infinity;
  let maxY = -Infinity;
  let maxWaterFactor = 0;

  for (let i = 0; i < samplePts.length; i++) {
    const [lx, lz] = samplePts[i];
    const wx = x + lx * cosY + lz * sinY;
    const wz = z - lx * sinY + lz * cosY;
    const y = sampleGroundY(wx, wz);
    if (i === 0) centerY = y;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (sampleWaterFactor) {
      const wf = sampleWaterFactor(wx, wz);
      if (wf > maxWaterFactor) maxWaterFactor = wf;
    }
  }

  const slopeSpan = Math.max(0, maxY - minY);
  // Seat structure close to the highest corner so doorways/walls aren't buried on the uphill side,
  // while extending a stone foundation skirt past the lowest corner or seaLevel.
  const placeY = maxY - Math.min(0.2, slopeSpan * 0.14);
  const lowestAnchorY = Math.min(minY, seaLevel - 0.15 < minY ? minY : seaLevel - 0.55);
  const foundationDepth = Math.max(0.65, placeY - lowestAnchorY + foundationPad);
  const minCornerHeightAboveSea = minY - seaLevel;
  const allCornersDry = minCornerHeightAboveSea >= 0.3 && maxWaterFactor <= 0.08;

  return {
    centerY,
    minY,
    maxY,
    slopeSpan,
    placeY,
    foundationDepth,
    allCornersDry,
    maxWaterFactor,
    minCornerHeightAboveSea,
  };
}

export interface PlacedSpotRecord {
  x: number;
  z: number;
  radius: number;
}

export const PROTECTED_SETTLEMENT_CENTERS: ReadonlyArray<PlacedSpotRecord> = [
  { x: 0, z: 0, radius: 58 },
  { x: RIVERFORD_POS.x, z: RIVERFORD_POS.z, radius: 26 },
  { x: PASTURE_POS.x, z: PASTURE_POS.z, radius: 26 },
  { x: OASIS_POS.x, z: OASIS_POS.z, radius: 30 },
  { x: FROSTPEAK_POS.x, z: FROSTPEAK_POS.z, radius: 24 },
  { x: CATACOMBS_POS.x, z: CATACOMBS_POS.z, radius: 24 },
  { x: SOVYONG_POS.x, z: SOVYONG_POS.z, radius: 24 },
  { x: HIGHLAND_CAVE_POS.x, z: HIGHLAND_CAVE_POS.z, radius: 14 },
  { x: EMBERVEIN_CAVE_POS.x, z: EMBERVEIN_CAVE_POS.z, radius: 14 },
  { x: SUNSCORCH_CAVE_POS.x, z: SUNSCORCH_CAVE_POS.z, radius: 14 },
  { x: JUNGLE_POS.x, z: JUNGLE_POS.z, radius: 18 },
];

export interface StructurePlacementCandidateResult {
  valid: boolean;
  x: number;
  z: number;
  yaw: number;
  biome: BiomeId;
  footprint: FootprintSample;
  reason?: string;
}

/**
 * Validates and snaps a candidate world structure placement against finalized terrain heightmap,
 * biome rules, slope limits, dry shoreline checks, road/bridge corridor clearance, and spacing.
 */
export function evaluateStructurePlacement(params: {
  kind: WorldStructureKind;
  x: number;
  z: number;
  yaw: number;
  seed: number;
  seaLevel?: number;
  existingSpots?: ReadonlyArray<PlacedSpotRecord>;
  sampleGroundY: (wx: number, wz: number) => number;
  sampleWaterFactor?: (wx: number, wz: number) => number;
  sampleBiome: (wx: number, wz: number) => BiomeId;
  sampleRoadFactor?: (wx: number, wz: number) => number;
  checkOnBridge?: (wx: number, wz: number, seed: number) => boolean;
  roadSegments?: ReadonlyArray<RoadSegmentSpec>;
  bridgeCrossings?: ReadonlyArray<BridgeCrossingSpec>;
}): StructurePlacementCandidateResult {
  const spec = STRUCTURE_SPECS[params.kind];
  const biome = params.sampleBiome(params.x, params.z);

  if (spec.allowedBiomes !== 'any' && !spec.allowedBiomes.includes(biome)) {
    return {
      valid: false,
      x: params.x,
      z: params.z,
      yaw: params.yaw,
      biome,
      footprint: {
        centerY: 0,
        minY: 0,
        maxY: 0,
        slopeSpan: 0,
        placeY: 0,
        foundationDepth: spec.foundationPad,
        allCornersDry: false,
        maxWaterFactor: 0,
        minCornerHeightAboveSea: 0,
      },
      reason: 'biome_mismatch',
    };
  }

  for (let i = 0; i < PROTECTED_SETTLEMENT_CENTERS.length; i++) {
    const s = PROTECTED_SETTLEMENT_CENTERS[i];
    if (Math.hypot(params.x - s.x, params.z - s.z) < s.radius) {
      return {
        valid: false,
        x: params.x,
        z: params.z,
        yaw: params.yaw,
        biome,
        footprint: {
          centerY: 0,
          minY: 0,
          maxY: 0,
          slopeSpan: 0,
          placeY: 0,
          foundationDepth: spec.foundationPad,
          allCornersDry: false,
          maxWaterFactor: 0,
          minCornerHeightAboveSea: 0,
        },
        reason: 'protected_settlement',
      };
    }
  }

  if (params.existingSpots) {
    const reqSpacing = spec.minSpacing;
    for (let i = 0; i < params.existingSpots.length; i++) {
      const sp = params.existingSpots[i];
      if (Math.hypot(params.x - sp.x, params.z - sp.z) < Math.max(reqSpacing, sp.radius + Math.hypot(spec.halfWidth, spec.halfDepth) + 4)) {
        return {
          valid: false,
          x: params.x,
          z: params.z,
          yaw: params.yaw,
          biome,
          footprint: {
            centerY: 0,
            minY: 0,
            maxY: 0,
            slopeSpan: 0,
            placeY: 0,
            foundationDepth: spec.foundationPad,
            allCornersDry: false,
            maxWaterFactor: 0,
            minCornerHeightAboveSea: 0,
          },
          reason: 'too_close',
        };
      }
    }
  }

  if (
    !isClearOfRoadCorridor({
      x: params.x,
      z: params.z,
      yaw: params.yaw,
      halfWidth: spec.halfWidth,
      halfDepth: spec.halfDepth,
      corridorMargin: spec.corridorMargin,
      seed: params.seed,
      roadSegments: params.roadSegments,
      bridgeCrossings: params.bridgeCrossings,
      sampleRoadFactor: params.sampleRoadFactor,
      checkOnBridge: params.checkOnBridge,
    })
  ) {
    return {
      valid: false,
      x: params.x,
      z: params.z,
      yaw: params.yaw,
      biome,
      footprint: {
        centerY: 0,
        minY: 0,
        maxY: 0,
        slopeSpan: 0,
        placeY: 0,
        foundationDepth: spec.foundationPad,
        allCornersDry: false,
        maxWaterFactor: 0,
        minCornerHeightAboveSea: 0,
      },
      reason: 'road_corridor',
    };
  }

  const footprint = sampleStructureFootprint({
    x: params.x,
    z: params.z,
    yaw: params.yaw,
    halfWidth: spec.halfWidth,
    halfDepth: spec.halfDepth,
    foundationPad: spec.foundationPad,
    seaLevel: params.seaLevel ?? WATER_LEVEL,
    sampleGroundY: params.sampleGroundY,
    sampleWaterFactor: params.sampleWaterFactor,
  });

  if (!footprint.allCornersDry) {
    return {
      valid: false,
      x: params.x,
      z: params.z,
      yaw: params.yaw,
      biome,
      footprint,
      reason: 'water_overlap',
    };
  }

  if (footprint.slopeSpan > spec.maxSlope) {
    return {
      valid: false,
      x: params.x,
      z: params.z,
      yaw: params.yaw,
      biome,
      footprint,
      reason: 'too_steep',
    };
  }

  return {
    valid: true,
    x: params.x,
    z: params.z,
    yaw: params.yaw,
    biome,
    footprint,
  };
}
