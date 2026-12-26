import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildChunkTerrainGrid,
  evaluateStructurePlacement,
  isClearOfRoadCorridor,
  sampleFinalizedGridHeight,
  sampleStructureFootprint,
} from './structurePlacement';
import { ROAD_SEGMENTS, WATER_LEVEL } from './worldData';

test('sampleStructureFootprint checks all corners and computes deep foundation skirt on slopes', () => {
  const slopedTerrain = (wx: number, _wz: number) => 1.0 + wx * 0.22;
  const footprint = sampleStructureFootprint({
    x: 100,
    z: 100,
    yaw: 0,
    halfWidth: 4.5,
    halfDepth: 3.5,
    foundationPad: 0.75,
    seaLevel: WATER_LEVEL,
    sampleGroundY: slopedTerrain,
  });

  assert.ok(footprint.maxY > footprint.centerY);
  assert.ok(footprint.minY < footprint.centerY);
  assert.ok(footprint.slopeSpan > 1.8);
  assert.ok(footprint.placeY - footprint.foundationDepth <= footprint.minY - 0.5);
  assert.equal(footprint.allCornersDry, true);
});

test('isClearOfRoadCorridor rejects structures overlapping any highway or bridge corridor', () => {
  const mainEastSeg = ROAD_SEGMENTS[1]; // (0, 0) corridor
  // 4.8m wide house placed only 4.2m off highway centerline clips road corridor
  const clipsRoad = isClearOfRoadCorridor({
    x: 32,
    z: 4.2,
    yaw: 0,
    halfWidth: 4.8,
    halfDepth: 3.9,
    corridorMargin: 3.2,
    seed: 12345,
    sampleRoadFactor: () => 0,
    checkOnBridge: () => false,
  });
  assert.equal(clipsRoad, false);

  // Far from all roads & bridges stays valid
  const clearSpot = isClearOfRoadCorridor({
    x: 24,
    z: 75,
    yaw: 0.4,
    halfWidth: 4.8,
    halfDepth: 3.9,
    corridorMargin: 3.2,
    seed: 12345,
    roadSegments: [mainEastSeg],
    bridgeCrossings: [],
    sampleRoadFactor: () => 0,
    checkOnBridge: () => false,
  });
  assert.equal(clearSpot, true);
});

test('evaluateStructurePlacement enforces biome, slope, water, spacing, and road clearance rules', () => {
  const flatDry = () => WATER_LEVEL + 2.2;
  const desertOnly = () => 'desert' as const;

  // Reject cottage in desert biome
  const wrongBiome = evaluateStructurePlacement({
    kind: 'cottage',
    x: 200,
    z: 200,
    yaw: 0,
    seed: 101,
    sampleGroundY: flatDry,
    sampleBiome: desertOnly,
    sampleRoadFactor: () => 0,
    checkOnBridge: () => false,
    bridgeCrossings: [],
  });
  assert.equal(wrongBiome.valid, false);
  assert.equal(wrongBiome.reason, 'biome_mismatch');

  // Accept desert temple on flat dry desert clear of roads
  const goodTemple = evaluateStructurePlacement({
    kind: 'desertTemple',
    x: 200,
    z: 200,
    yaw: 0.5,
    seed: 101,
    sampleGroundY: flatDry,
    sampleBiome: desertOnly,
    sampleRoadFactor: () => 0,
    checkOnBridge: () => false,
    bridgeCrossings: [],
  });
  assert.equal(goodTemple.valid, true);
  assert.ok(goodTemple.footprint.foundationDepth >= 0.85);

  // Reject temple overlapping already placed neighbor
  const crowded = evaluateStructurePlacement({
    kind: 'desertTemple',
    x: 212,
    z: 204,
    yaw: 0,
    seed: 101,
    existingSpots: [{ x: 200, z: 200, radius: 6 }],
    sampleGroundY: flatDry,
    sampleBiome: desertOnly,
    sampleRoadFactor: () => 0,
    checkOnBridge: () => false,
    bridgeCrossings: [],
  });
  assert.equal(crowded.valid, false);
  assert.equal(crowded.reason, 'too_close');

  // Reject overly steep dry cliff slope
  const cliff = evaluateStructurePlacement({
    kind: 'desertHut',
    x: 260,
    z: 260,
    yaw: 0,
    seed: 101,
    sampleGroundY: (wx) => WATER_LEVEL + 6 + Math.sin(wx * 0.4) * 3.5,
    sampleBiome: desertOnly,
    sampleRoadFactor: () => 0,
    checkOnBridge: () => false,
    bridgeCrossings: [],
  });
  assert.equal(cliff.valid, false);
  assert.equal(cliff.reason, 'too_steep');
});

test('buildChunkTerrainGrid caches finalized chunk heightmap accurately for bilinear lookup', () => {
  const grid = buildChunkTerrainGrid(1, -1, 4242, {
    sampleHeight: (wx, wz) => Math.sin(wx * 0.05) + Math.cos(wz * 0.05),
    sampleWater: () => 0,
    sampleOcean: () => 0,
    sampleRoad: () => 0,
    sampleBiome: () => 'meadow',
  });
  const wx = grid.centerX + 5;
  const wz = grid.centerZ - 7;
  const approx = sampleFinalizedGridHeight(grid, wx, wz, () => 0);
  const exact = Math.sin(wx * 0.05) + Math.cos(wz * 0.05);
  assert.ok(Math.abs(approx - exact) < 0.01);
});
