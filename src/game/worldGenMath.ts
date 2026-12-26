import * as THREE from 'three';
import {
  computeSurfaceTopBlockY,
  getWorldCaveAnchors,
  setWorldCaveAnchors,
  type CaveAnchorSpec,
  type TerrainBlockKind,
} from './miningRules';
import {
  buildChunkTerrainGrid,
  sampleFinalizedGridHeight,
  sampleFinalizedGridWater,
  type ChunkTerrainGrid,
} from './structurePlacement';
import type { BiomeId } from './types';
import {
  collectExposedVoxelMeshes,
  type ColumnTerrainInfo,
  type VoxelWorldQueryContext,
} from './voxelWorld';
import {
  resolveChunkFantasySpawns,
  resolveChunkFishingSkiffSite,
  resolveChunkLandmark,
  resolveChunkShipwreckSite,
  type ChunkLandmarkSpec,
  type ShipwreckSiteSpec,
} from './worldAtlasRules';
import {
  CHUNK_SIZE,
  WATER_LEVEL,
  getBiomeAt,
  getOceanFactor,
  getTerrainColor,
  getTerrainHeight,
  getWaterDepthMeters,
  getWaterFactor,
} from './worldData';

const _workerTempColor = new THREE.Color();

export const BIOME_ID_LIST: readonly BiomeId[] = [
  'village',
  'meadow',
  'cherry_blossom',
  'forest',
  'jungle',
  'highland',
  'desert',
  'savanna',
  'tundra',
  'autumn',
  'obsidian',
];

const BIOME_TO_BYTE = new Map<BiomeId, number>(BIOME_ID_LIST.map((b, i) => [b, i]));

export const VOXEL_KIND_LIST: readonly TerrainBlockKind[] = [
  'grass',
  'dirt',
  'sand',
  'gravel',
  'clay',
  'mud',
  'stone',
  'wood',
  'torchBlock',
  'coal',
  'iron',
  'goldOre',
  'crystal',
  'mythril',
  'bedrock',
];

const VOXEL_KIND_TO_BYTE = new Map<TerrainBlockKind, number>(VOXEL_KIND_LIST.map((k, i) => [k, i]));

export function decodeBiomeByte(byte: number): BiomeId {
  return BIOME_ID_LIST[byte] ?? 'meadow';
}

export function decodeVoxelKindByte(byte: number): TerrainBlockKind {
  return VOXEL_KIND_LIST[byte] ?? 'stone';
}

/**
 * Serializable, Transferable-friendly terrain stage payload computed off the main thread.
 * Contains zero Three.js objects; main thread uploads TypedArrays directly into BufferGeometry.
 */
export interface ChunkTerrainPayload {
  cx: number;
  cz: number;
  seed: number;
  centerX: number;
  centerZ: number;
  segs: number;
  step: number;
  gridStride: number;
  hasWater: boolean;
  heightGrid: Float32Array;
  waterFactorGrid: Float32Array;
  inlandWaterGrid: Float32Array;
  oceanFactorGrid: Float32Array;
  roadFactorGrid: Float32Array;
  biomeIds: Uint8Array;
  positionsY: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  waterDepths: Float32Array | null;
  waterIndices: Uint32Array | null;
}

export const CHUNK_WATER_SEGS = 28;

export function computeChunkTerrainPayload(cx: number, cz: number, worldSeed: number): ChunkTerrainPayload {
  const grid = buildChunkTerrainGrid(cx, cz, worldSeed);
  const {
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
  } = grid;

  const vertsPerSide = segs + 1;
  const vertCount = vertsPerSide * vertsPerSide;
  const positionsY = new Float32Array(vertCount);
  const normals = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);

  const half = CHUNK_SIZE * 0.5;
  for (let iz = 0; iz < vertsPerSide; iz++) {
    const lz = -half + iz * step;
    const wz = lz + centerZ;
    const giz = iz + 1;
    const rowBase = iz * vertsPerSide;
    const gRowBase = giz * gridStride;
    for (let ix = 0; ix < vertsPerSide; ix++) {
      const lx = -half + ix * step;
      const wx = lx + centerX;
      const i = rowBase + ix;
      const gIdx = gRowBase + (ix + 1);
      const wy = heightGrid[gIdx];
      positionsY[i] = wy;

      const hL = heightGrid[gIdx - 1];
      const hR = heightGrid[gIdx + 1];
      const hD = heightGrid[gIdx - gridStride];
      const hU = heightGrid[gIdx + gridStride];
      const nx = hL - hR;
      const ny = 2 * step;
      const nz = hD - hU;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const wnx = nx * invLen;
      const wny = ny * invLen;
      const wnz = nz * invLen;
      const n3 = i * 3;
      normals[n3] = wnx;
      normals[n3 + 1] = wny;
      normals[n3 + 2] = wnz;

      getTerrainColor(wx, wz, wy, _workerTempColor, worldSeed, wnx, wny, wnz, {
        waterFactor: inlandWaterGrid[gIdx],
        oceanFactor: oceanFactorGrid[gIdx],
        roadFactor: roadFactorGrid[gIdx],
        biome: biomeGrid[gIdx],
        climate: climateGrid ? climateGrid[gIdx] : undefined,
      });
      colors[n3] = _workerTempColor.r;
      colors[n3 + 1] = _workerTempColor.g;
      colors[n3 + 2] = _workerTempColor.b;
    }
  }

  const biomeIds = new Uint8Array(biomeGrid.length);
  for (let i = 0; i < biomeGrid.length; i++) {
    biomeIds[i] = BIOME_TO_BYTE.get(biomeGrid[i]) ?? 1;
  }

  // Wet-triangle water index & depth buffers (pure math, avoids PlaneGeometry allocation in Worker)
  let waterDepths: Float32Array | null = null;
  let waterIndices: Uint32Array | null = null;
  if (hasWater) {
    const wSide = CHUNK_WATER_SEGS + 1;
    const wStep = CHUNK_SIZE / CHUNK_WATER_SEGS;
    const wCount = wSide * wSide;
    const isWet = new Uint8Array(wCount);
    const depths = new Float32Array(wCount);
    const fallbackH = (wx: number, wz: number) => getTerrainHeight(wx, wz, worldSeed);
    const fallbackW = (wx: number, wz: number) => getWaterFactor(wx, wz, worldSeed);

    for (let iz = 0; iz < wSide; iz++) {
      const wz = centerZ - half + iz * wStep;
      const row = iz * wSide;
      for (let ix = 0; ix < wSide; ix++) {
        const wx = centerX - half + ix * wStep;
        const idx = row + ix;
        const wh = sampleFinalizedGridHeight(grid, wx, wz, fallbackH);
        depths[idx] = Math.max(0, WATER_LEVEL - wh);
        const wf = sampleFinalizedGridWater(grid, wx, wz, fallbackW);
        if (wf > 0.01 || wh < WATER_LEVEL + 0.14) {
          isWet[idx] = 1;
        }
      }
    }

    const triBuf = new Uint32Array(CHUNK_WATER_SEGS * CHUNK_WATER_SEGS * 6);
    let triLen = 0;
    for (let iz = 0; iz < CHUNK_WATER_SEGS; iz++) {
      for (let ix = 0; ix < CHUNK_WATER_SEGS; ix++) {
        const a = iz * wSide + ix;
        const b = (iz + 1) * wSide + ix;
        const c = (iz + 1) * wSide + (ix + 1);
        const d = iz * wSide + (ix + 1);
        if (isWet[a] || isWet[b] || isWet[d]) {
          triBuf[triLen++] = a;
          triBuf[triLen++] = b;
          triBuf[triLen++] = d;
        }
        if (isWet[b] || isWet[c] || isWet[d]) {
          triBuf[triLen++] = b;
          triBuf[triLen++] = c;
          triBuf[triLen++] = d;
        }
      }
    }
    if (triLen > 0) {
      waterDepths = depths;
      waterIndices = triBuf.slice(0, triLen);
    }
  }

  return {
    cx,
    cz,
    seed: worldSeed,
    centerX,
    centerZ,
    segs,
    step,
    gridStride,
    hasWater,
    heightGrid,
    waterFactorGrid,
    inlandWaterGrid,
    oceanFactorGrid,
    roadFactorGrid,
    biomeIds,
    positionsY,
    normals,
    colors,
    waterDepths,
    waterIndices,
  };
}

export function hydrateChunkTerrainGrid(payload: ChunkTerrainPayload): ChunkTerrainGrid {
  const biomeGrid = new Array<BiomeId>(payload.biomeIds.length);
  for (let i = 0; i < payload.biomeIds.length; i++) {
    biomeGrid[i] = decodeBiomeByte(payload.biomeIds[i]);
  }
  return {
    cx: payload.cx,
    cz: payload.cz,
    seed: payload.seed,
    centerX: payload.centerX,
    centerZ: payload.centerZ,
    segs: payload.segs,
    step: payload.step,
    gridStride: payload.gridStride,
    heightGrid: payload.heightGrid,
    waterFactorGrid: payload.waterFactorGrid,
    inlandWaterGrid: payload.inlandWaterGrid,
    oceanFactorGrid: payload.oceanFactorGrid,
    roadFactorGrid: payload.roadFactorGrid,
    biomeGrid,
    hasWater: payload.hasWater,
  };
}

export function getTerrainPayloadTransferables(payload: ChunkTerrainPayload): ArrayBuffer[] {
  const list: ArrayBuffer[] = [
    payload.heightGrid.buffer as ArrayBuffer,
    payload.waterFactorGrid.buffer as ArrayBuffer,
    payload.inlandWaterGrid.buffer as ArrayBuffer,
    payload.oceanFactorGrid.buffer as ArrayBuffer,
    payload.roadFactorGrid.buffer as ArrayBuffer,
    payload.biomeIds.buffer as ArrayBuffer,
    payload.positionsY.buffer as ArrayBuffer,
    payload.normals.buffer as ArrayBuffer,
    payload.colors.buffer as ArrayBuffer,
  ];
  if (payload.waterDepths) list.push(payload.waterDepths.buffer as ArrayBuffer);
  if (payload.waterIndices) list.push(payload.waterIndices.buffer as ArrayBuffer);
  return list;
}

/**
 * Pure deterministic chunk placement descriptors (zero Three.js objects).
 */
export interface ChunkPlacementRequest {
  cx: number;
  cz: number;
  worldSeed: number;
  midBiome: BiomeId;
  midInlandWater: number;
  midCenterWater: number;
  skipFishingSkiff?: boolean;
  skipWreck?: boolean;
}

export interface ChunkPlacementPayload {
  cx: number;
  cz: number;
  seed: number;
  landmark: ChunkLandmarkSpec | null;
  wreckSite: ShipwreckSiteSpec | null;
  fishingSite: ReturnType<typeof resolveChunkFishingSkiffSite>;
  fantasySpawns: ReturnType<typeof resolveChunkFantasySpawns>;
}

export function computeChunkPlacementPayload(req: ChunkPlacementRequest): ChunkPlacementPayload {
  const { cx, cz, worldSeed, midBiome, midInlandWater, midCenterWater } = req;
  const sampleWaterDepth = (wx: number, wz: number) => getWaterDepthMeters(wx, wz, worldSeed);
  const sampleOceanFactor = (wx: number, wz: number) => getOceanFactor(wx, wz, worldSeed);

  const fishingSite =
    req.skipFishingSkiff || Math.hypot(cx, cz) < 2
      ? null
      : resolveChunkFishingSkiffSite({
          cx,
          cz,
          worldSeed,
          chunkSize: CHUNK_SIZE,
          sampleWaterDepth,
          sampleOceanFactor,
        });

  const wreckSite = req.skipWreck
    ? null
    : resolveChunkShipwreckSite({
        cx,
        cz,
        worldSeed,
        chunkSize: CHUNK_SIZE,
        sampleWaterDepth,
        sampleOceanFactor,
      });

  const landmark = resolveChunkLandmark(cx, cz, worldSeed, midBiome, midCenterWater, CHUNK_SIZE);
  const fantasySpawns = resolveChunkFantasySpawns(
    cx,
    cz,
    worldSeed,
    midBiome,
    midInlandWater,
    landmark,
    CHUNK_SIZE,
  );

  return {
    cx,
    cz,
    seed: worldSeed,
    landmark,
    wreckSite,
    fishingSite,
    fantasySpawns,
  };
}

/**
 * Serializable voxel exposure request/response for off-thread collectExposedVoxelMeshes.
 */
export interface VoxelExposureRequest {
  realmKey: string;
  locationMode: 'world' | 'interior' | 'cave' | 'dungeon';
  worldSeed: number;
  centerX: number;
  centerZ: number;
  renderRadius: number;
  seedBlockY?: number;
  maxFlood: number;
  placedEntries: Array<[string, TerrainBlockKind]>;
  removedKeys: string[];
  caveAnchors: CaveAnchorSpec[];
}

export interface ExposedVoxelPayload {
  realmKey: string;
  centerX: number;
  centerZ: number;
  count: number;
  bx: Float32Array;
  by: Int16Array;
  bz: Float32Array;
  worldY: Float32Array;
  aoShade: Float32Array;
  kindIds: Uint8Array;
  /** bit 0 = isPlaced, bit 1 = isSurfaceCrust */
  flags: Uint8Array;
}

export function computeExposedVoxelPayload(req: VoxelExposureRequest): ExposedVoxelPayload {
  const prevAnchors = getWorldCaveAnchors();
  const needRestore = req.caveAnchors.length > 0;
  if (needRestore) {
    setWorldCaveAnchors(req.caveAnchors);
  }
  try {
    const placedBlocks = new Map<string, TerrainBlockKind>(req.placedEntries);
    const removedBlocks = new Set<string>(req.removedKeys);
    const colMemo = new Map<string, ColumnTerrainInfo>();

    const ctx: VoxelWorldQueryContext = {
      realmKey: req.realmKey,
      locationMode: req.locationMode,
      worldSeed: req.worldSeed,
      placedBlocks,
      removedBlocks,
      getColumnInfo: (bx: number, bz: number): ColumnTerrainInfo => {
        const k = `${bx},${bz}`;
        const hit = colMemo.get(k);
        if (hit) return hit;
        const baseSurfaceY = getTerrainHeight(bx, bz, req.worldSeed);
        const info: ColumnTerrainInfo = {
          baseSurfaceY,
          surfaceTopBy: computeSurfaceTopBlockY(baseSurfaceY),
          biome: getBiomeAt(bx, bz, req.worldSeed),
        };
        colMemo.set(k, info);
        return info;
      },
    };

    const descriptors = collectExposedVoxelMeshes(ctx, req.centerX, req.centerZ, req.renderRadius, {
      seedBlockY: req.seedBlockY,
      maxFlood: req.maxFlood,
    });

    const count = descriptors.length;
    const bx = new Float32Array(count);
    const by = new Int16Array(count);
    const bz = new Float32Array(count);
    const worldY = new Float32Array(count);
    const aoShade = new Float32Array(count);
    const kindIds = new Uint8Array(count);
    const flags = new Uint8Array(count);

    for (let i = 0; i < count; i++) {
      const d = descriptors[i];
      bx[i] = d.bx;
      by[i] = d.by;
      bz[i] = d.bz;
      worldY[i] = d.worldY;
      aoShade[i] = d.aoShade ?? 1.0;
      kindIds[i] = VOXEL_KIND_TO_BYTE.get(d.kind) ?? 6;
      flags[i] = (d.isPlaced ? 1 : 0) | (d.isSurfaceCrust ? 2 : 0);
    }

    return {
      realmKey: req.realmKey,
      centerX: req.centerX,
      centerZ: req.centerZ,
      count,
      bx,
      by,
      bz,
      worldY,
      aoShade,
      kindIds,
      flags,
    };
  } finally {
    if (needRestore) {
      setWorldCaveAnchors(prevAnchors);
    }
  }
}

export function getVoxelPayloadTransferables(payload: ExposedVoxelPayload): ArrayBuffer[] {
  return [
    payload.bx.buffer as ArrayBuffer,
    payload.by.buffer as ArrayBuffer,
    payload.bz.buffer as ArrayBuffer,
    payload.worldY.buffer as ArrayBuffer,
    payload.aoShade.buffer as ArrayBuffer,
    payload.kindIds.buffer as ArrayBuffer,
    payload.flags.buffer as ArrayBuffer,
  ];
}
