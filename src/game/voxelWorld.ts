import {
  BEDROCK_Y,
  BLOCK_GRID_SIZE,
  BLOCK_LAYER_HEIGHT,
  SURFACE_BASE_DEPTH,
  computeSurfaceTopBlockY,
  computeUndergroundTopBlockY,
  isNaturalCaveAir,
  isNearWorldCaveAnchor,
  resolveTerrainBlockKind,
  snapToBlockGrid,
  type TerrainBlockKind,
} from './miningRules';
import type { BiomeId } from './types';

export type VoxelCellKind = TerrainBlockKind | 'air';

export interface ColumnTerrainInfo {
  baseSurfaceY: number;
  surfaceTopBy: number;
  biome: BiomeId;
}

export interface VoxelWorldQueryContext {
  realmKey: string;
  locationMode: 'world' | 'interior' | 'cave' | 'dungeon';
  worldSeed: number;
  removedBlocks: ReadonlySet<string>;
  placedBlocks: ReadonlyMap<string, TerrainBlockKind>;
  getColumnInfo: (bx: number, bz: number) => ColumnTerrainInfo;
  sampleSmoothSurfaceY?: (wx: number, wz: number) => number;
}

export interface VoxelRaycastHit {
  bx: number;
  by: number;
  bz: number;
  kind: TerrainBlockKind;
  centerWorldY: number;
  topWorldY: number;
  bottomWorldY: number;
}

export interface VoxelRaycastPlace {
  bx: number;
  by: number;
  bz: number;
  centerWorldY: number;
  topWorldY: number;
  bottomWorldY: number;
}

export interface VoxelRaycastResult {
  hit: VoxelRaycastHit | null;
  place: VoxelRaycastPlace | null;
}

export interface ExposedVoxelDescriptor {
  key: string;
  bx: number;
  by: number;
  bz: number;
  kind: TerrainBlockKind;
  worldY: number;
  isPlaced: boolean;
  isSurfaceCrust: boolean;
  aoShade?: number;
}

export function voxelKey(realmKey: string, bx: number, by: number, bz: number): string {
  return `${realmKey}:${bx},${by},${bz}`;
}

export function colKey(realmKey: string, bx: number, bz: number): string {
  return `${realmKey}:${bx},${bz}`;
}

export function parseVoxelKey(
  key: string,
): { realmKey: string; bx: number; by: number; bz: number } | null {
  const lastColon = key.lastIndexOf(':');
  if (lastColon <= 0) return null;
  const realmKey = key.slice(0, lastColon);
  const parts = key.slice(lastColon + 1).split(',');
  if (parts.length !== 3) return null;
  const bx = Number(parts[0]);
  const by = Number(parts[1]);
  const bz = Number(parts[2]);
  if (!Number.isFinite(bx) || !Number.isFinite(by) || !Number.isFinite(bz)) return null;
  return { realmKey, bx, by: Math.round(by), bz };
}

export function getBlockBottomWorldY(by: number, baseSurfaceY: number, surfaceTopBy: number): number {
  return baseSurfaceY - (surfaceTopBy - by + 1) * BLOCK_LAYER_HEIGHT;
}

export function getBlockTopWorldY(by: number, baseSurfaceY: number, surfaceTopBy: number): number {
  return baseSurfaceY - (surfaceTopBy - by) * BLOCK_LAYER_HEIGHT;
}

export function getBlockCenterWorldY(by: number, baseSurfaceY: number, surfaceTopBy: number): number {
  return baseSurfaceY - (surfaceTopBy - by + 0.5) * BLOCK_LAYER_HEIGHT;
}

export function worldYToBlockY(worldY: number, baseSurfaceY: number, surfaceTopBy: number): number {
  return Math.floor((worldY - baseSurfaceY) / BLOCK_LAYER_HEIGHT) + surfaceTopBy + 1;
}

export function isWalkBlockingKind(kind: VoxelCellKind): boolean {
  return kind !== 'air' && kind !== 'torchBlock';
}

export function getBlockKindAt(
  ctx: VoxelWorldQueryContext,
  bx: number,
  by: number,
  bz: number,
  columnInfo?: ColumnTerrainInfo,
): VoxelCellKind {
  if (by <= BEDROCK_Y) {
    return 'bedrock';
  }
  const key = voxelKey(ctx.realmKey, bx, by, bz);
  const placed = ctx.placedBlocks.get(key);
  if (placed) {
    return placed;
  }
  if (ctx.removedBlocks.has(key)) {
    return 'air';
  }
  const info = columnInfo ?? ctx.getColumnInfo(bx, bz);
  if (by > info.surfaceTopBy) {
    return 'air';
  }
  if (
    isNaturalCaveAir({
      worldX: bx,
      worldZ: bz,
      blockY: by,
      surfaceTopBy: info.surfaceTopBy,
      locationMode: ctx.locationMode,
      worldSeed: ctx.worldSeed,
    })
  ) {
    return 'air';
  }
  return resolveTerrainBlockKind({
    worldX: bx,
    worldZ: bz,
    blockY: by,
    surfaceTopBy: info.surfaceTopBy,
    biome: info.biome,
    locationMode: ctx.locationMode,
    worldSeed: ctx.worldSeed,
    baseSurfaceY: info.baseSurfaceY,
  });
}

export function isBlockSolidAt(
  ctx: VoxelWorldQueryContext,
  bx: number,
  by: number,
  bz: number,
  columnInfo?: ColumnTerrainInfo,
): boolean {
  return getBlockKindAt(ctx, bx, by, bz, columnInfo) !== 'air';
}

export function isPlayerPlacedBlock(
  ctx: Pick<VoxelWorldQueryContext, 'realmKey' | 'placedBlocks'>,
  bx: number,
  by: number,
  bz: number,
): boolean {
  return ctx.placedBlocks.has(voxelKey(ctx.realmKey, bx, by, bz));
}

export function removeVoxelBlock(
  ctx: {
    realmKey: string;
    locationMode: 'world' | 'interior' | 'cave' | 'dungeon';
    worldSeed: number;
    removedBlocks: Set<string>;
    placedBlocks: Map<string, TerrainBlockKind>;
    getColumnInfo: (bx: number, bz: number) => ColumnTerrainInfo;
  },
  bx: number,
  by: number,
  bz: number,
): TerrainBlockKind | null {
  const info = ctx.getColumnInfo(bx, bz);
  const kind = getBlockKindAt(ctx, bx, by, bz, info);
  if (kind === 'air' || kind === 'bedrock') {
    return null;
  }
  const key = voxelKey(ctx.realmKey, bx, by, bz);
  if (ctx.placedBlocks.has(key)) {
    ctx.placedBlocks.delete(key);
    if (
      by <= info.surfaceTopBy &&
      !isNaturalCaveAir({
        worldX: bx,
        worldZ: bz,
        blockY: by,
        surfaceTopBy: info.surfaceTopBy,
        locationMode: ctx.locationMode,
        worldSeed: ctx.worldSeed,
      })
    ) {
      ctx.removedBlocks.add(key);
    }
    return kind;
  }
  ctx.removedBlocks.add(key);
  return kind;
}

export function placeVoxelBlock(
  ctx: {
    realmKey: string;
    locationMode: 'world' | 'interior' | 'cave' | 'dungeon';
    worldSeed: number;
    removedBlocks: Set<string>;
    placedBlocks: Map<string, TerrainBlockKind>;
    getColumnInfo: (bx: number, bz: number) => ColumnTerrainInfo;
  },
  bx: number,
  by: number,
  bz: number,
  kind: TerrainBlockKind,
): boolean {
  if (by <= BEDROCK_Y || kind === 'bedrock') return false;
  const info = ctx.getColumnInfo(bx, bz);
  const existing = getBlockKindAt(ctx, bx, by, bz, info);
  if (existing !== 'air') return false;

  const key = voxelKey(ctx.realmKey, bx, by, bz);
  ctx.removedBlocks.delete(key);

  if (by <= info.surfaceTopBy) {
    const naturalKind = isNaturalCaveAir({
      worldX: bx,
      worldZ: bz,
      blockY: by,
      surfaceTopBy: info.surfaceTopBy,
      locationMode: ctx.locationMode,
      worldSeed: ctx.worldSeed,
    })
      ? null
      : resolveTerrainBlockKind({
          worldX: bx,
          worldZ: bz,
          blockY: by,
          surfaceTopBy: info.surfaceTopBy,
          biome: info.biome,
          locationMode: ctx.locationMode,
          worldSeed: ctx.worldSeed,
          baseSurfaceY: info.baseSurfaceY,
        });
    if (naturalKind === kind) {
      // Restoring exact natural block leaves zero delta!
      ctx.placedBlocks.delete(key);
      return true;
    }
  }

  ctx.placedBlocks.set(key, kind);
  return true;
}

/**
 * Counts consecutive open air layers from surfaceTopBy downward when NO block caps the surface.
 * Filling the top block back up restores this to 0 so the ground surface mesh heals seamlessly!
 */
export function getSurfaceOpenPitLayers(
  ctx: VoxelWorldQueryContext,
  bx: number,
  bz: number,
  columnInfo?: ColumnTerrainInfo,
): number {
  const info = columnInfo ?? ctx.getColumnInfo(bx, bz);
  let open = 0;
  for (let by = info.surfaceTopBy; by > BEDROCK_Y; by--) {
    const kind = getBlockKindAt(ctx, bx, by, bz, info);
    if (isWalkBlockingKind(kind)) {
      break;
    }
    open += 1;
  }
  return open;
}

export function getStandingAndCeilingAt(
  ctx: VoxelWorldQueryContext,
  wx: number,
  wz: number,
  currentFootY: number,
  clearance = 0.02,
): { floorY: number; ceilingY: number | null; blockY: number } {
  const gbx = snapToBlockGrid(wx);
  const gbz = snapToBlockGrid(wz);

  let bestFloorY = Number.NEGATIVE_INFINITY;
  let bestFloorBy = BEDROCK_Y;
  let lowestCeilingY: number | null = null;

  for (let dx = -BLOCK_GRID_SIZE; dx <= BLOCK_GRID_SIZE; dx += BLOCK_GRID_SIZE) {
    for (let dz = -BLOCK_GRID_SIZE; dz <= BLOCK_GRID_SIZE; dz += BLOCK_GRID_SIZE) {
      const bx = gbx + dx;
      const bz = gbz + dz;
      const dist = Math.max(Math.abs(wx - bx), Math.abs(wz - bz));
      if (dist > 1.15) continue;

      const info = ctx.getColumnInfo(bx, bz);
      const refFeetBy = worldYToBlockY(currentFootY, info.baseSurfaceY, info.surfaceTopBy);
      const maxScanBy = Math.min(info.surfaceTopBy + 24, refFeetBy + 3);

      // Scan downward from just above current feet to find the floor below us
      for (let by = maxScanBy; by >= BEDROCK_Y; by--) {
        const kind = getBlockKindAt(ctx, bx, by, bz, info);
        if (!isWalkBlockingKind(kind)) continue;
        const topY = getBlockTopWorldY(by, info.baseSurfaceY, info.surfaceTopBy);
        if (topY <= currentFootY + 0.72) {
          if (topY > bestFloorY) {
            bestFloorY = topY;
            bestFloorBy = by;
          }
          break;
        }
      }

      // Check upward for solid ceiling blocks above head level
      const headScanStart = refFeetBy + 2;
      const headScanEnd = Math.min(info.surfaceTopBy + 16, refFeetBy + 14);
      for (let by = headScanStart; by <= headScanEnd; by++) {
        const kind = getBlockKindAt(ctx, bx, by, bz, info);
        if (!isWalkBlockingKind(kind)) continue;
        const bottomY = getBlockBottomWorldY(by, info.baseSurfaceY, info.surfaceTopBy);
        if (bottomY >= currentFootY + 1.1) {
          if (lowestCeilingY === null || bottomY < lowestCeilingY) {
            lowestCeilingY = bottomY;
          }
          break;
        }
      }
    }
  }

  // Smooth continuous ground surface for un-excavated mountain slopes & valleys
  const primaryInfo = ctx.getColumnInfo(gbx, gbz);
  const openPit = getSurfaceOpenPitLayers(ctx, gbx, gbz, primaryInfo);
  if (openPit === 0 && ctx.sampleSmoothSurfaceY && ctx.locationMode === 'world') {
    const smoothGround = ctx.sampleSmoothSurfaceY(wx, wz);
    if (
      currentFootY >= smoothGround - 1.65 &&
      bestFloorY <= Math.max(primaryInfo.baseSurfaceY, smoothGround) + 0.18
    ) {
      return {
        floorY: Math.max(smoothGround, bestFloorY > Number.NEGATIVE_INFINITY ? bestFloorY : smoothGround) + clearance,
        ceilingY: lowestCeilingY,
        blockY: primaryInfo.surfaceTopBy,
      };
    }
  }

  if (bestFloorY === Number.NEGATIVE_INFINITY) {
    bestFloorY = primaryInfo.baseSurfaceY - openPit * BLOCK_LAYER_HEIGHT;
    bestFloorBy = Math.max(BEDROCK_Y, primaryInfo.surfaceTopBy - openPit);
  }

  return {
    floorY: bestFloorY + clearance,
    ceilingY: lowestCeilingY,
    blockY: bestFloorBy,
  };
}

export function hasHorizontalBlockCollision(
  ctx: VoxelWorldQueryContext,
  wx: number,
  wz: number,
  footWorldY: number,
  radius = 0.42,
): boolean {
  const gbx = snapToBlockGrid(wx);
  const gbz = snapToBlockGrid(wz);
  const half = BLOCK_GRID_SIZE * 0.5;
  const bodyMinY = footWorldY + 0.65;
  const bodyMaxY = footWorldY + 1.65;

  for (let dx = -BLOCK_GRID_SIZE; dx <= BLOCK_GRID_SIZE; dx += BLOCK_GRID_SIZE) {
    for (let dz = -BLOCK_GRID_SIZE; dz <= BLOCK_GRID_SIZE; dz += BLOCK_GRID_SIZE) {
      const bx = gbx + dx;
      const bz = gbz + dz;
      const cx = Math.max(bx - half, Math.min(bx + half, wx));
      const cz = Math.max(bz - half, Math.min(bz + half, wz));
      if ((wx - cx) * (wx - cx) + (wz - cz) * (wz - cz) >= radius * radius) {
        continue;
      }
      const info = ctx.getColumnInfo(bx, bz);
      const minBy = Math.max(BEDROCK_Y + 1, worldYToBlockY(bodyMinY, info.baseSurfaceY, info.surfaceTopBy));
      const maxBy = worldYToBlockY(bodyMaxY, info.baseSurfaceY, info.surfaceTopBy);
      for (let by = minBy; by <= maxBy; by++) {
        const kind = getBlockKindAt(ctx, bx, by, bz, info);
        if (!isWalkBlockingKind(kind)) continue;
        const bBot = getBlockBottomWorldY(by, info.baseSurfaceY, info.surfaceTopBy);
        const bTop = getBlockTopWorldY(by, info.baseSurfaceY, info.surfaceTopBy);
        if (bTop > bodyMinY && bBot < bodyMaxY) {
          return true;
        }
      }
    }
  }
  return false;
}

export function raycastVoxelTarget(
  ctx: VoxelWorldQueryContext,
  originX: number,
  originY: number,
  originZ: number,
  dirX: number,
  dirY: number,
  dirZ: number,
  maxReach: number,
): VoxelRaycastResult {
  const len = Math.hypot(dirX, dirY, dirZ) || 1;
  const ndx = dirX / len;
  const ndy = dirY / len;
  const ndz = dirZ / len;

  const step = 0.10;
  let lastAir: VoxelRaycastPlace | null = null;
  let lastCoordKey = '';

  for (let d = 0.16; d <= maxReach; d += step) {
    const rx = originX + ndx * d;
    const ry = originY + ndy * d;
    const rz = originZ + ndz * d;
    const bx = snapToBlockGrid(rx);
    const bz = snapToBlockGrid(rz);
    const info = ctx.getColumnInfo(bx, bz);
    const by = worldYToBlockY(ry, info.baseSurfaceY, info.surfaceTopBy);

    const coordKey = `${bx},${by},${bz}`;
    if (coordKey === lastCoordKey) continue;
    lastCoordKey = coordKey;

    const kind = getBlockKindAt(ctx, bx, by, bz, info);
    const centerWorldY = getBlockCenterWorldY(by, info.baseSurfaceY, info.surfaceTopBy);
    const topWorldY = getBlockTopWorldY(by, info.baseSurfaceY, info.surfaceTopBy);
    const bottomWorldY = getBlockBottomWorldY(by, info.baseSurfaceY, info.surfaceTopBy);

    if (kind !== 'air') {
      const place =
        lastAir && (lastAir.bx !== bx || lastAir.by !== by || lastAir.bz !== bz) && lastAir.by > BEDROCK_Y
          ? lastAir
          : null;
      return {
        hit: { bx, by, bz, kind, centerWorldY, topWorldY, bottomWorldY },
        place,
      };
    }

    lastAir = { bx, by, bz, centerWorldY, topWorldY, bottomWorldY };
  }

  return { hit: null, place: null };
}

const VOXEL_DX = [BLOCK_GRID_SIZE, -BLOCK_GRID_SIZE, 0, 0, 0, 0] as const;
const VOXEL_DY = [0, 0, 0, 0, 1, -1] as const;
const VOXEL_DZ = [0, 0, BLOCK_GRID_SIZE, -BLOCK_GRID_SIZE, 0, 0] as const;

/**
 * Packs a column coordinate relative to (gcx, gcz) into a small non-negative integer
 * with zero heap allocation. Supports offsets within [-511, 511] grid cells.
 */
function packRelCol(bx: number, bz: number, gcx: number, gcz: number): number {
  const ox = Math.round((bx - gcx) / BLOCK_GRID_SIZE) + 512;
  const oz = Math.round((bz - gcz) / BLOCK_GRID_SIZE) + 512;
  if (ox < 0 || ox >= 1024 || oz < 0 || oz >= 1024) return -1;
  return (oz << 10) | ox;
}

/**
 * Packs a 3D voxel coordinate relative to (gcx, gcz) into a 30-bit signed-safe integer
 * with zero heap allocation. Supports offsets within [-511, 511] XZ cells and by in [-64, 959].
 */
function packRelVoxel(bx: number, by: number, bz: number, gcx: number, gcz: number): number {
  const ox = Math.round((bx - gcx) / BLOCK_GRID_SIZE) + 512;
  const oz = Math.round((bz - gcz) / BLOCK_GRID_SIZE) + 512;
  const oy = by + 64;
  if (ox < 0 || ox >= 1024 || oz < 0 || oz >= 1024 || oy < 0 || oy >= 1024) return -1;
  return (oy << 20) | (oz << 10) | ox;
}

/**
 * Returns the chunk key containing (bx, bz) plus any immediately adjacent chunk key(s)
 * ONLY when (bx, bz) touches a chunk boundary within BLOCK_GRID_SIZE.
 */
export function getDirtyVoxelChunksForBlock(
  bx: number,
  bz: number,
  chunkSize: number,
  margin = BLOCK_GRID_SIZE,
): string[] {
  const cx = Math.floor((bx + chunkSize * 0.5) / chunkSize);
  const cz = Math.floor((bz + chunkSize * 0.5) / chunkSize);
  const localX = bx - cx * chunkSize;
  const localZ = bz - cz * chunkSize;
  const half = chunkSize * 0.5;

  const keys: string[] = [`${cx},${cz}`];
  const touchNegX = localX <= -half + margin;
  const touchPosX = localX >= half - margin;
  const touchNegZ = localZ <= -half + margin;
  const touchPosZ = localZ >= half - margin;

  if (touchNegX) keys.push(`${cx - 1},${cz}`);
  if (touchPosX) keys.push(`${cx + 1},${cz}`);
  if (touchNegZ) keys.push(`${cx},${cz - 1}`);
  if (touchPosZ) keys.push(`${cx},${cz + 1}`);
  if (touchNegX && touchNegZ) keys.push(`${cx - 1},${cz - 1}`);
  if (touchNegX && touchPosZ) keys.push(`${cx - 1},${cz + 1}`);
  if (touchPosX && touchNegZ) keys.push(`${cx + 1},${cz - 1}`);
  if (touchPosX && touchPosZ) keys.push(`${cx + 1},${cz + 1}`);

  return keys;
}

/**
 * Collects all visible 3D voxel blocks that need explicit block meshes:
 * 1) All player-placed blocks within renderRadius
 * 2) Exposed floors, walls, and ceilings surrounding all removed blocks & connected natural cave pockets
 *
 * Hot loops use packed 30-bit relative integer keys to avoid per-voxel string allocations.
 */
export function collectExposedVoxelMeshes(
  ctx: VoxelWorldQueryContext,
  centerX: number,
  centerZ: number,
  renderRadius: number,
  options?: { seedBlockY?: number; maxFlood?: number },
): ExposedVoxelDescriptor[] {
  const gcx = snapToBlockGrid(centerX);
  const gcz = snapToBlockGrid(centerZ);
  const realmPrefix = `${ctx.realmKey}:`;

  // Pre-index in-radius placed & removed blocks into packed integer tables once (zero string allocs in flood fill)
  const margin = renderRadius + BLOCK_GRID_SIZE * 2;
  const placedMap = new Map<number, TerrainBlockKind>();
  const placedList: Array<{ bx: number; by: number; bz: number; pKey: number }> = [];
  for (const [key, kind] of ctx.placedBlocks) {
    if (!key.startsWith(realmPrefix)) continue;
    const parsed = parseVoxelKey(key);
    if (!parsed) continue;
    if (Math.abs(parsed.bx - centerX) > margin || Math.abs(parsed.bz - centerZ) > margin) continue;
    const pKey = packRelVoxel(parsed.bx, parsed.by, parsed.bz, gcx, gcz);
    if (pKey >= 0) {
      placedMap.set(pKey, kind);
      if (Math.abs(parsed.bx - centerX) <= renderRadius && Math.abs(parsed.bz - centerZ) <= renderRadius) {
        placedList.push({ bx: parsed.bx, by: parsed.by, bz: parsed.bz, pKey });
      }
    }
  }

  const removedSet = new Set<number>();
  const removedList: Array<{ bx: number; by: number; bz: number; pKey: number }> = [];
  for (const key of ctx.removedBlocks) {
    if (!key.startsWith(realmPrefix)) continue;
    const parsed = parseVoxelKey(key);
    if (!parsed) continue;
    if (Math.abs(parsed.bx - centerX) > margin || Math.abs(parsed.bz - centerZ) > margin) continue;
    const pKey = packRelVoxel(parsed.bx, parsed.by, parsed.bz, gcx, gcz);
    if (pKey >= 0) {
      removedSet.add(pKey);
      if (Math.abs(parsed.bx - centerX) <= renderRadius && Math.abs(parsed.bz - centerZ) <= renderRadius) {
        removedList.push({ bx: parsed.bx, by: parsed.by, bz: parsed.bz, pKey });
      }
    }
  }

  const result = new Map<number, ExposedVoxelDescriptor>();
  const colCache = new Map<number, ColumnTerrainInfo>();
  const getCol = (bx: number, bz: number): ColumnTerrainInfo => {
    const ck = packRelCol(bx, bz, gcx, gcz);
    if (ck >= 0) {
      let cached = colCache.get(ck);
      if (!cached) {
        cached = ctx.getColumnInfo(bx, bz);
        colCache.set(ck, cached);
      }
      return cached;
    }
    return ctx.getColumnInfo(bx, bz);
  };

  const getKindFast = (bx: number, by: number, bz: number, info: ColumnTerrainInfo): VoxelCellKind => {
    if (by <= BEDROCK_Y) return 'bedrock';
    const pk = packRelVoxel(bx, by, bz, gcx, gcz);
    if (pk >= 0) {
      const placed = placedMap.get(pk);
      if (placed) return placed;
      if (removedSet.has(pk)) return 'air';
    } else {
      return getBlockKindAt(ctx, bx, by, bz, info);
    }
    if (by > info.surfaceTopBy) return 'air';
    if (
      isNaturalCaveAir({
        worldX: bx,
        worldZ: bz,
        blockY: by,
        surfaceTopBy: info.surfaceTopBy,
        locationMode: ctx.locationMode,
        worldSeed: ctx.worldSeed,
      })
    ) {
      return 'air';
    }
    return resolveTerrainBlockKind({
      worldX: bx,
      worldZ: bz,
      blockY: by,
      surfaceTopBy: info.surfaceTopBy,
      biome: info.biome,
      locationMode: ctx.locationMode,
      worldSeed: ctx.worldSeed,
      baseSurfaceY: info.baseSurfaceY,
    });
  };

  const tryAddSolidBlock = (
    bx: number,
    by: number,
    bz: number,
    pKeyHint?: number,
    isPlacedOverride?: boolean,
  ) => {
    if (by < BEDROCK_Y) return;
    if (Math.abs(bx - centerX) > renderRadius || Math.abs(bz - centerZ) > renderRadius) return;
    const pKey = pKeyHint ?? packRelVoxel(bx, by, bz, gcx, gcz);
    if (pKey < 0 || result.has(pKey)) return;

    const info = getCol(bx, bz);
    const kind = getKindFast(bx, by, bz, info);
    if (kind === 'air') return;

    const isPlaced = isPlacedOverride ?? placedMap.has(pKey);
    const isSurfaceCrust = !isPlaced && by === info.surfaceTopBy;
    // Skip completely buried opaque player-placed blocks surrounded on all 6 sides by solid blocks
    if (isPlaced && kind !== 'torchBlock') {
      const isOpaqueAt = (nx: number, ny: number, nz: number) => {
        if (ny < BEDROCK_Y) return true;
        const nInfo = nx === bx && nz === bz ? info : getCol(nx, nz);
        const nk = getKindFast(nx, ny, nz, nInfo);
        return nk !== 'air' && nk !== 'torchBlock';
      };
      if (
        isOpaqueAt(bx + BLOCK_GRID_SIZE, by, bz) &&
        isOpaqueAt(bx - BLOCK_GRID_SIZE, by, bz) &&
        isOpaqueAt(bx, by, bz + BLOCK_GRID_SIZE) &&
        isOpaqueAt(bx, by, bz - BLOCK_GRID_SIZE) &&
        isOpaqueAt(bx, by + 1, bz) &&
        isOpaqueAt(bx, by - 1, bz)
      ) {
        return;
      }
    }
    // Skip un-excavated surface grass tops unless a side/bottom neighbor is carved or a natural cave mouth
    if (isSurfaceCrust) {
      const aboveKind = getKindFast(bx, by + 1, bz, info);
      if (aboveKind === 'air') {
        const hasOpenNeighbor =
          getKindFast(bx + BLOCK_GRID_SIZE, by, bz, getCol(bx + BLOCK_GRID_SIZE, bz)) === 'air' ||
          getKindFast(bx - BLOCK_GRID_SIZE, by, bz, getCol(bx - BLOCK_GRID_SIZE, bz)) === 'air' ||
          getKindFast(bx, by, bz + BLOCK_GRID_SIZE, getCol(bx, bz + BLOCK_GRID_SIZE)) === 'air' ||
          getKindFast(bx, by, bz - BLOCK_GRID_SIZE, getCol(bx, bz - BLOCK_GRID_SIZE)) === 'air' ||
          getKindFast(bx, by - 1, bz, info) === 'air';
        if (!hasOpenNeighbor) return;
      }
    }

    const depthBelowTop = Math.max(0, info.surfaceTopBy - by);
    const hasRoofAbove = !isPlaced && getKindFast(bx, by + 1, bz, info) !== 'air';
    let aoShade = 1.0;
    if (!isPlaced && !isSurfaceCrust && kind !== 'torchBlock') {
      const depthDark = Math.min(0.42, depthBelowTop * 0.045);
      const roofDark = hasRoofAbove ? 0.14 : 0;
      aoShade = Math.max(0.42, 1.0 - depthDark - roofDark);
    } else if (isSurfaceCrust) {
      aoShade = 0.96;
    }

    result.set(pKey, {
      key: voxelKey(ctx.realmKey, bx, by, bz),
      bx,
      by,
      bz,
      kind,
      worldY: getBlockCenterWorldY(by, info.baseSurfaceY, info.surfaceTopBy),
      isPlaced,
      isSurfaceCrust,
      aoShade,
    });
  };

  // 1) Render every player-placed block within radius
  for (let i = 0; i < placedList.length; i++) {
    const p = placedList[i];
    tryAddSolidBlock(p.bx, p.by, p.bz, p.pKey, true);
  }

  // 2) Flood-fill connected air spaces around removedBlocks AND natural hillside/underground cave openings
  const visitedAir = new Set<number>();
  const airX: number[] = [];
  const airY: number[] = [];
  const airZ: number[] = [];
  const pushAirSeed = (bx: number, by: number, bz: number, pKeyHint?: number) => {
    const pk = pKeyHint ?? packRelVoxel(bx, by, bz, gcx, gcz);
    if (pk < 0 || visitedAir.has(pk)) return;
    visitedAir.add(pk);
    airX.push(bx);
    airY.push(by);
    airZ.push(bz);
  };

  for (let i = 0; i < removedList.length; i++) {
    const r = removedList[i];
    pushAirSeed(r.bx, r.by, r.bz, r.pKey);
  }

  // Seed natural surface cave mouths & nearby underground air when in the overworld
  if (ctx.locationMode === 'world') {
    const seedBy = options?.seedBlockY;
    const centerInfo = getCol(gcx, gcz);
    const nearUnderground = seedBy !== undefined && seedBy <= centerInfo.surfaceTopBy - 1;

    if (nearUnderground && seedBy !== undefined) {
      for (let dx = -4; dx <= 4; dx += BLOCK_GRID_SIZE) {
        for (let dz = -4; dz <= 4; dz += BLOCK_GRID_SIZE) {
          const sx = gcx + dx;
          const sz = gcz + dz;
          const sInfo = getCol(sx, sz);
          for (let dy = -2; dy <= 3; dy++) {
            const sy = seedBy + dy;
            if (sy <= BEDROCK_Y || sy > sInfo.surfaceTopBy) continue;
            if (getKindFast(sx, sy, sz, sInfo) === 'air') {
              pushAirSeed(sx, sy, sz);
            }
          }
        }
      }
    }

    // Probe surface-opening hillside cave mouths within render radius so entrances render immediately
    const probeSpan = Math.min(renderRadius, 24);
    const shouldProbeSurface =
      nearUnderground ||
      isNearWorldCaveAnchor(gcx, gcz, probeSpan + 46) ||
      centerInfo.surfaceTopBy >= SURFACE_BASE_DEPTH + 4;
    if (shouldProbeSurface) {
      const probeStep = BLOCK_GRID_SIZE * 2;
      for (let dx = -probeSpan; dx <= probeSpan; dx += probeStep) {
        for (let dz = -probeSpan; dz <= probeSpan; dz += probeStep) {
          const sx = gcx + dx;
          const sz = gcz + dz;
          const sInfo = getCol(sx, sz);
          if (getKindFast(sx, sInfo.surfaceTopBy, sz, sInfo) === 'air') {
            pushAirSeed(sx, sInfo.surfaceTopBy, sz);
          } else if (getKindFast(sx, sInfo.surfaceTopBy - 1, sz, sInfo) === 'air') {
            pushAirSeed(sx, sInfo.surfaceTopBy - 1, sz);
          }
        }
      }
    }
  }

  const MAX_CAVE_FLOOD = options?.maxFlood ?? 650;
  let head = 0;

  while (head < airX.length) {
    const cx0 = airX[head];
    const cy0 = airY[head];
    const cz0 = airZ[head];
    head++;
    for (let d = 0; d < 6; d++) {
      const nx = cx0 + VOXEL_DX[d];
      const ny = cy0 + VOXEL_DY[d];
      const nz = cz0 + VOXEL_DZ[d];
      if (ny < BEDROCK_Y) continue;
      if (Math.abs(nx - centerX) > renderRadius || Math.abs(nz - centerZ) > renderRadius) continue;

      const info = getCol(nx, nz);
      if (ny > info.surfaceTopBy + 2) continue;

      const nKind = getKindFast(nx, ny, nz, info);
      if (nKind !== 'air') {
        tryAddSolidBlock(nx, ny, nz);
      } else if (
        visitedAir.size < MAX_CAVE_FLOOD &&
        ny <= info.surfaceTopBy
      ) {
        pushAirSeed(nx, ny, nz);
      }
    }
  }

  return Array.from(result.values());
}

/**
 * Migrates legacy 1D minedBlocks save format (`realmKey:bx,bz -> layers`) into 3D `removedBlocks`.
 */
export function migrateLegacyMinedColumns(
  legacy: Record<string, number>,
  getTopBy: (realmKey: string, bx: number, bz: number) => number,
  removedBlocks: Set<string>,
): void {
  for (const [legacyKey, rawLayers] of Object.entries(legacy)) {
    if (typeof rawLayers !== 'number' || !Number.isFinite(rawLayers) || rawLayers <= 0) continue;
    const colon = legacyKey.lastIndexOf(':');
    if (colon <= 0) continue;
    const realmKey = legacyKey.slice(0, colon);
    const [bxStr, bzStr] = legacyKey.slice(colon + 1).split(',');
    const bx = Number(bxStr);
    const bz = Number(bzStr);
    if (!Number.isFinite(bx) || !Number.isFinite(bz)) continue;
    const topBy = getTopBy(realmKey, bx, bz);
    const layers = Math.floor(rawLayers);
    for (let i = 0; i < layers; i++) {
      const by = topBy - i;
      if (by <= BEDROCK_Y) break;
      removedBlocks.add(voxelKey(realmKey, bx, by, bz));
    }
  }
}

export function makeSimpleColumnLookup(
  sampleSurfaceY: (bx: number, bz: number) => number,
  sampleBiome: (bx: number, bz: number) => BiomeId,
  locationMode: 'world' | 'interior' | 'cave' | 'dungeon',
): (bx: number, bz: number) => ColumnTerrainInfo {
  return (bx: number, bz: number) => {
    if (locationMode !== 'world') {
      return {
        baseSurfaceY: 0,
        surfaceTopBy: computeUndergroundTopBlockY(),
        biome: 'village',
      };
    }
    const baseSurfaceY = sampleSurfaceY(bx, bz);
    return {
      baseSurfaceY,
      surfaceTopBy: computeSurfaceTopBlockY(baseSurfaceY),
      biome: sampleBiome(bx, bz),
    };
  };
}
