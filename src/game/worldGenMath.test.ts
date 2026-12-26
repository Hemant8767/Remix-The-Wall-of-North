import assert from 'node:assert/strict';
import test from 'node:test';
import { BLOCK_GRID_SIZE, computeSurfaceTopBlockY } from './miningRules';
import { buildChunkTerrainGrid } from './structurePlacement';
import {
  collectExposedVoxelMeshes,
  getDirtyVoxelChunksForBlock,
  voxelKey,
  type ColumnTerrainInfo,
} from './voxelWorld';
import { isWorkerResultValid } from './worldGenClient';
import {
  CHUNK_WATER_SEGS,
  computeChunkPlacementPayload,
  computeChunkTerrainPayload,
  computeExposedVoxelPayload,
  decodeVoxelKindByte,
  getTerrainPayloadTransferables,
  getVoxelPayloadTransferables,
  hydrateChunkTerrainGrid,
} from './worldGenMath';
import { CHUNK_SIZE, getTerrainHeight } from './worldData';

test('computeChunkTerrainPayload is deterministic with valid unit normals and unique transferables', () => {
  const seed = 42424;
  const p1 = computeChunkTerrainPayload(0, 0, seed);
  const p2 = computeChunkTerrainPayload(0, 0, seed);
  const baseGrid = buildChunkTerrainGrid(0, 0, seed);

  const verts = (p1.segs + 1) * (p1.segs + 1);
  assert.equal(p1.positionsY.length, verts);
  assert.equal(p1.normals.length, verts * 3);
  assert.equal(p1.colors.length, verts * 3);
  assert.deepEqual(p1.positionsY, p2.positionsY);
  assert.deepEqual(p1.colors, p2.colors);

  // Spot-check normal unit lengths
  for (let i = 0; i < verts; i += 17) {
    const len = Math.hypot(p1.normals[i * 3], p1.normals[i * 3 + 1], p1.normals[i * 3 + 2]);
    assert.ok(Math.abs(len - 1) < 1e-4, `expected unit normal, got ${len}`);
  }

  // Unique ArrayBuffers for zero-copy postMessage transfer
  const transfer = getTerrainPayloadTransferables(p1);
  assert.equal(new Set(transfer).size, transfer.length);

  // Hydrated ChunkTerrainGrid matches buildChunkTerrainGrid
  const hydrated = hydrateChunkTerrainGrid(p1);
  assert.deepEqual(hydrated.heightGrid, baseGrid.heightGrid);
  assert.deepEqual(hydrated.biomeGrid, baseGrid.biomeGrid);
  assert.equal(hydrated.hasWater, baseGrid.hasWater);

  // Wet water indices stay within (CHUNK_WATER_SEGS+1)^2 vertex bounds
  const wetChunk = computeChunkTerrainPayload(-2, 1, seed);
  if (wetChunk.waterIndices && wetChunk.waterDepths) {
    const maxV = (CHUNK_WATER_SEGS + 1) * (CHUNK_WATER_SEGS + 1);
    assert.equal(wetChunk.waterDepths.length, maxV);
    assert.equal(wetChunk.waterIndices.length % 3, 0);
    for (let i = 0; i < wetChunk.waterIndices.length; i++) {
      assert.ok(wetChunk.waterIndices[i] < maxV);
    }
  }
});

test('computeChunkPlacementPayload returns pure serializable descriptors', () => {
  const payload = computeChunkPlacementPayload({
    cx: 3,
    cz: -2,
    worldSeed: 77777,
    midBiome: 'meadow',
    midInlandWater: 0,
    midCenterWater: 0,
  });
  const roundTripped = JSON.parse(JSON.stringify(payload));
  assert.equal(roundTripped.cx, 3);
  assert.equal(roundTripped.cz, -2);
  assert.equal(roundTripped.seed, 77777);
  assert.ok(Array.isArray(roundTripped.fantasySpawns));
});

test('packed-integer collectExposedVoxelMeshes & computeExposedVoxelPayload agree on placed/removed blocks', () => {
  const seed = 1337;
  const bx = 4;
  const bz = 4;
  const baseY = getTerrainHeight(bx, bz, seed);
  const topBy = computeSurfaceTopBlockY(baseY);
  const placedKey = voxelKey('world', bx, topBy + 1, bz);
  const removedKey = voxelKey('world', bx, topBy, bz);

  const placedBlocks = new Map([[placedKey, 'wood' as const]]);
  const removedBlocks = new Set([removedKey]);
  const getColumnInfo = (x: number, z: number): ColumnTerrainInfo => {
    const y = getTerrainHeight(x, z, seed);
    return { baseSurfaceY: y, surfaceTopBy: computeSurfaceTopBlockY(y), biome: 'meadow' };
  };

  const direct = collectExposedVoxelMeshes(
    {
      realmKey: 'world',
      locationMode: 'world',
      worldSeed: seed,
      removedBlocks,
      placedBlocks,
      getColumnInfo,
    },
    bx,
    bz,
    12,
    { maxFlood: 200 },
  );
  assert.ok(direct.some((d) => d.key === placedKey && d.kind === 'wood' && d.isPlaced));
  assert.ok(direct.length > 1, 'removing surface block should expose surrounding walls/floor');

  const payload = computeExposedVoxelPayload({
    realmKey: 'world',
    locationMode: 'world',
    worldSeed: seed,
    centerX: bx,
    centerZ: bz,
    renderRadius: 12,
    maxFlood: 200,
    placedEntries: [[placedKey, 'wood']],
    removedKeys: [removedKey],
    caveAnchors: [],
  });

  assert.equal(payload.count, direct.length);
  const transfer = getVoxelPayloadTransferables(payload);
  assert.equal(new Set(transfer).size, transfer.length);

  let foundWood = false;
  for (let i = 0; i < payload.count; i++) {
    if (
      payload.bx[i] === bx &&
      payload.by[i] === topBy + 1 &&
      payload.bz[i] === bz &&
      decodeVoxelKindByte(payload.kindIds[i]) === 'wood' &&
      (payload.flags[i] & 1) !== 0
    ) {
      foundWood = true;
    }
  }
  assert.ok(foundWood, 'expected placed wood block in transferable voxel payload');
});

test('getDirtyVoxelChunksForBlock only marks neighbor chunks when touching chunk boundaries', () => {
  const interior = getDirtyVoxelChunksForBlock(0, 0, CHUNK_SIZE, BLOCK_GRID_SIZE);
  assert.deepEqual(interior, ['0,0']);

  const edgePosX = getDirtyVoxelChunksForBlock(CHUNK_SIZE * 0.5 - 1, 0, CHUNK_SIZE, BLOCK_GRID_SIZE);
  assert.ok(edgePosX.includes('0,0'));
  assert.ok(edgePosX.includes('1,0'));
  assert.equal(edgePosX.length, 2);

  const corner = getDirtyVoxelChunksForBlock(-CHUNK_SIZE * 0.5, CHUNK_SIZE * 0.5 - 0.5, CHUNK_SIZE, BLOCK_GRID_SIZE);
  assert.ok(corner.includes('0,0'));
  assert.ok(corner.includes('-1,0'));
  assert.ok(corner.includes('0,1'));
  assert.ok(corner.includes('-1,1'));
  assert.equal(corner.length, 4);
});

test('isWorkerResultValid drops stale generationId and out-of-range chunk keys', () => {
  const needed = new Set(['0,0', '1,0', '0,1']);
  assert.equal(isWorkerResultValid(3, 3, '1,0', needed), true);
  assert.equal(isWorkerResultValid(2, 3, '1,0', needed), false);
  assert.equal(isWorkerResultValid(3, 3, '5,5', needed), false);
});
