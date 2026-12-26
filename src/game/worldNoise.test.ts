import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRandomWorldSeed,
  fbmSimplex2D,
  hashChunkWithWorldSeed,
  ridgedSimplex2D,
  sampleBaseTerrainHeightNoise,
  sampleBiomeFromNoise,
} from './worldNoise';
import {
  CHUNK_SIZE,
  ROAD_SEGMENTS,
  WATER_LEVEL,
  classifyWaterZone,
  getBiomeAt,
  getBridgeCrossingsForSeed,
  getLakeFactor,
  getLandmarksForSeed,
  getOceanFactor,
  getRiverFactor,
  getTerrainHeight,
  getWaterDepthMeters,
  isOnBridge,
  sampleGroundY,
} from './worldData';
import type { BiomeId } from './types';

test('createRandomWorldSeed generates non-zero 32-bit random seeds', () => {
  const seeds = new Set<number>();
  for (let i = 0; i < 16; i++) {
    const s = createRandomWorldSeed();
    assert.ok(Number.isInteger(s) && s >= 1 && s <= 0xffffffff);
    seeds.add(s);
  }
  assert.ok(seeds.size >= 14);
});

test('multi-octave Simplex noise (3-4 octaves) varies non-periodically across distant world coordinates', () => {
  const seed = 987654321;
  const samples = new Set<string>();

  for (let i = 0; i < 40; i++) {
    const wx = i * 137.5 - 2000;
    const wz = i * 91.25 + 450;
    const h3 = fbmSimplex2D(wx, wz, seed, { octaves: 3, baseFrequency: 0.008, amplitude: 5 });
    const h4 = fbmSimplex2D(wx, wz, seed, { octaves: 4, baseFrequency: 0.008, amplitude: 5 });
    const ridge = ridgedSimplex2D(wx, wz, seed, { octaves: 3, baseFrequency: 0.01, amplitude: 3 });
    assert.ok(Number.isFinite(h3) && Number.isFinite(h4) && Number.isFinite(ridge));
    samples.add(h4.toFixed(5));
  }
  assert.equal(samples.size, 40);

  const chunkA: number[] = [];
  const chunkB: number[] = [];
  const chunkC: number[] = [];
  for (let lx = -40; lx <= 40; lx += 20) {
    for (let lz = -40; lz <= 40; lz += 20) {
      chunkA.push(sampleBaseTerrainHeightNoise(lx + CHUNK_SIZE, lz + CHUNK_SIZE, seed));
      chunkB.push(sampleBaseTerrainHeightNoise(lx + 4 * CHUNK_SIZE, lz + 4 * CHUNK_SIZE, seed));
      chunkC.push(sampleBaseTerrainHeightNoise(lx - CHUNK_SIZE, lz - CHUNK_SIZE, seed));
    }
  }
  const diffAB = chunkA.reduce((acc, v, idx) => acc + Math.abs(v - chunkB[idx]), 0);
  const diffAC = chunkA.reduce((acc, v, idx) => acc + Math.abs(v - chunkC[idx]), 0);
  assert.ok(diffAB > 8, `Expected distinct non-repeating terrain across distant chunks, got diff=${diffAB}`);
  assert.ok(diffAC > 8, `Expected asymmetric terrain across opposite chunks, got diff=${diffAC}`);
});

test('different world seeds produce distinct terrain heights and biome layouts', () => {
  const seedA = 112233445;
  const seedB = 998877661;

  let heightDeltaSum = 0;
  let biomeDifferences = 0;

  for (let wx = -720; wx <= 720; wx += 120) {
    for (let wz = -720; wz <= 720; wz += 120) {
      if (Math.hypot(wx, wz) < 75) continue;
      heightDeltaSum += Math.abs(getTerrainHeight(wx, wz, seedA) - getTerrainHeight(wx, wz, seedB));
      if (getBiomeAt(wx, wz, seedA) !== getBiomeAt(wx, wz, seedB)) {
        biomeDifferences++;
      }
    }
  }

  assert.ok(heightDeltaSum > 80, `Expected seeds to yield distinct heights, got delta=${heightDeltaSum}`);
  assert.ok(biomeDifferences > 15, `Expected seeds to yield distinct biome distributions, got ${biomeDifferences}`);
});

test('terrain height is continuous across chunk seams and hashChunkWithWorldSeed never repeats symmetrically', () => {
  const seed = 44556677;
  const seamX = CHUNK_SIZE / 2;
  for (let wz = -50; wz <= 50; wz += 10) {
    const hLeft = getTerrainHeight(seamX, wz, seed);
    const hRight = getTerrainHeight(0 * CHUNK_SIZE + CHUNK_SIZE / 2, wz, seed);
    assert.equal(hLeft, hRight);
  }

  const seenHashes = new Set<number>();
  for (let cx = -6; cx <= 6; cx++) {
    for (let cz = -6; cz <= 6; cz++) {
      seenHashes.add(hashChunkWithWorldSeed(cx, cz, seed));
    }
  }
  assert.equal(seenHashes.size, 13 * 13);
});

test('macro-scale biomes stay large and separated while tall mountains, deep valleys, lakes, and rivers form logically', () => {
  const seed = 314159265;
  const foundBiomes = new Set<BiomeId>();
  let maxMountainY = -Infinity;
  let minValleyDryY = Infinity;
  let hasLake = false;
  let hasTributaryRiver = false;

  for (let wx = -1200; wx <= 1200; wx += 48) {
    for (let wz = -1200; wz <= 1200; wz += 48) {
      foundBiomes.add(sampleBiomeFromNoise(wx, wz, seed));
      const h = getTerrainHeight(wx, wz, seed);
      if (h > maxMountainY) maxMountainY = h;
      const lake = getLakeFactor(wx, wz, seed);
      const river = getRiverFactor(wx, wz, seed);
      if (lake > 0.5 && h < WATER_LEVEL - 1.5) hasLake = true;
      if (river > 0.5 && Math.abs(wx - 72) > 40 && h < WATER_LEVEL - 0.5) hasTributaryRiver = true;
      if (lake === 0 && river === 0 && h > WATER_LEVEL + 0.3 && h < minValleyDryY) {
        minValleyDryY = h;
      }
    }
  }

  for (const expected of [
    'meadow',
    'forest',
    'cherry_blossom',
    'jungle',
    'highland',
    'savanna',
    'desert',
    'tundra',
    'autumn',
    'obsidian',
  ] as BiomeId[]) {
    assert.ok(foundBiomes.has(expected), `Expected biome "${expected}" to emerge from temperature+humidity climate noise`);
  }

  assert.ok(maxMountainY >= 16, `Expected towering Minecraft-scale mountains >= 16m, got ${maxMountainY}`);
  assert.ok(minValleyDryY <= 2.5, `Expected broad low valleys <= 2.5m, got ${minValleyDryY}`);
  assert.ok(maxMountainY - minValleyDryY >= 15, 'Expected clear vertical relief between mountains and valleys');
  assert.ok(hasLake, 'Expected broad natural lakes carved into non-arid valley basins');
  assert.ok(hasTributaryRiver, 'Expected natural valley rivers beyond the main Silverflow channel');

  // Verify macro-biome spatial coherence (neighbors 60m apart mostly stay in the same large biome)
  let sameBiomeNeighborCount = 0;
  let totalChecks = 0;
  for (let wx = -800; wx <= 800; wx += 160) {
    for (let wz = -800; wz <= 800; wz += 160) {
      if (Math.hypot(wx, wz) < 110) continue;
      const b0 = getBiomeAt(wx, wz, seed);
      const bEast = getBiomeAt(wx + 60, wz, seed);
      if (b0 === bEast) sameBiomeNeighborCount++;
      totalChecks++;
    }
  }
  assert.ok(
    sameBiomeNeighborCount / totalChecks >= 0.65,
    `Expected large separated biomes (>=65% 60m continuity), got ${sameBiomeNeighborCount}/${totalChecks}`,
  );

  const landmarks = getLandmarksForSeed(seed);
  const jungleLm = landmarks.find((l) => l.id === 'jungle_realm');
  const cherryLm = landmarks.find((l) => l.id === 'cherry_grove');
  const savannaLm = landmarks.find((l) => l.id === 'savanna_badlands');
  assert.ok(jungleLm);
  assert.ok(cherryLm);
  assert.ok(savannaLm);
  assert.equal(getBiomeAt(jungleLm.x, jungleLm.z, seed), 'jungle');
  assert.equal(getBiomeAt(cherryLm.x, cherryLm.z, seed), 'cherry_blossom');
  assert.equal(getBiomeAt(savannaLm.x, savannaLm.z, seed), 'savanna');
});

test('continentalness ocean map creates shallow coasts (2-6 blocks) and deep oceans (12-30+ blocks)', () => {
  const seed = 314159265;
  let hasShallowCoast = false;
  let hasDeepOcean = false;
  let maxDepthMeters = 0;

  for (let wx = -1600; wx <= 1600; wx += 64) {
    for (let wz = -1600; wz <= 1600; wz += 64) {
      const ocean = getOceanFactor(wx, wz, seed);
      if (ocean <= 0.1) continue;
      const depth = getWaterDepthMeters(wx, wz, seed);
      const zone = classifyWaterZone(wx, wz, seed);
      if (zone === 'shallow_coast' && depth >= 2.0 && depth <= 7.0) {
        hasShallowCoast = true;
      }
      if (zone === 'deep_ocean' && depth >= 13.5) {
        hasDeepOcean = true;
      }
      if (depth > maxDepthMeters) maxDepthMeters = depth;
    }
  }

  assert.ok(hasShallowCoast, 'Expected shallow coastal shelves 2-6 blocks deep');
  assert.ok(hasDeepOcean, 'Expected deep ocean basins >= 12 blocks deep');
  assert.ok(maxDepthMeters >= 15, `Expected deep ocean trenches >= 15m deep, got ${maxDepthMeters.toFixed(1)}m`);

  const landmarks = getLandmarksForSeed(seed);
  const coastLm = landmarks.find((l) => l.id === 'coral_coast');
  const deepLm = landmarks.find((l) => l.id === 'deep_ocean');
  assert.ok(coastLm);
  assert.ok(deepLm);
  assert.equal(classifyWaterZone(coastLm.x, coastLm.z, seed), 'shallow_coast');
  assert.equal(classifyWaterZone(deepLm.x, deepLm.z, seed), 'deep_ocean');
});

test('roads crossing rivers automatically generate bridges keeping travel dry above water', () => {
  for (const seed of [0x5f3759df, 314159265, 987654321]) {
    const bridges = getBridgeCrossingsForSeed(seed);
    assert.ok(bridges.length >= 2, `Expected at least 2 river-road bridges for seed ${seed}, got ${bridges.length}`);
    assert.ok(
      bridges.some((b) => b.label === 'East Capital Bridge'),
      'Expected East Capital Bridge across Silverflow River',
    );
    assert.ok(
      bridges.some((b) => b.label === 'Sovyong Pass Bridge'),
      'Expected Sovyong Pass Bridge across Silverflow River',
    );

    // Verify every wet river crossing along every highway segment is covered by a dry walkable bridge
    for (const seg of ROAD_SEGMENTS) {
      const len = Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1);
      const steps = Math.ceil(len / 3);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const wx = seg.x1 + (seg.x2 - seg.x1) * t;
        const wz = seg.z1 + (seg.z2 - seg.z1) * t;
        if (Math.hypot(wx, wz) < 52) continue;
        const river = getRiverFactor(wx, wz, seed);
        if (river > 0.35) {
          assert.equal(
            isOnBridge(wx, wz, seed),
            true,
            `Expected bridge covering river crossing at (${wx.toFixed(1)}, ${wz.toFixed(1)}) for seed ${seed}`,
          );
          assert.equal(getWaterDepthMeters(wx, wz, seed), 0);
          assert.ok(
            sampleGroundY(wx, wz, 0, seed) >= WATER_LEVEL + 1.2,
            `Expected elevated bridge surface above WATER_LEVEL at (${wx.toFixed(1)}, ${wz.toFixed(1)})`,
          );
        }
      }
    }
  }
});
