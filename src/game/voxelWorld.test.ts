import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BEDROCK_Y,
  BLOCK_LAYER_HEIGHT,
  DEFAULT_POST_LAND_GRACE_SEC,
  SURFACE_BASE_DEPTH,
  blockKindToItemId,
  canPerformTerrainMine,
  isPickaxeItem,
  setWorldCaveAnchors,
  type TerrainBlockKind,
} from './miningRules';
import {
  collectExposedVoxelMeshes,
  getBlockKindAt,
  getBlockTopWorldY,
  getDirtyVoxelChunksForBlock,
  getStandingAndCeilingAt,
  getSurfaceOpenPitLayers,
  hasHorizontalBlockCollision,
  isPlayerPlacedBlock,
  makeSimpleColumnLookup,
  migrateLegacyMinedColumns,
  placeVoxelBlock,
  raycastVoxelTarget,
  removeVoxelBlock,
  voxelKey,
  worldYToBlockY,
} from './voxelWorld';

function createTestCtx() {
  const removedBlocks = new Set<string>();
  const placedBlocks = new Map<string, TerrainBlockKind>();
  const getColumnInfo = makeSimpleColumnLookup(
    () => 0,
    () => 'village',
    'world',
  );
  return {
    realmKey: 'world',
    locationMode: 'world' as const,
    worldSeed: 4242,
    removedBlocks,
    placedBlocks,
    getColumnInfo,
  };
}

test('3D cave carving supports 150-200 layer shafts, horizontal tunnels under ceilings, and hole refilling', () => {
  const ctx = createTestCtx();
  assert.ok(SURFACE_BASE_DEPTH >= 150 && SURFACE_BASE_DEPTH <= 200);

  // Dig straight down 6 layers at (0, 0) (any natural cave pockets encountered are already air!)
  let brokenCount = 0;
  for (let i = 0; i < 6; i++) {
    const by = SURFACE_BASE_DEPTH - i;
    const before = getBlockKindAt(ctx, 0, by, 0);
    if (before !== 'air') {
      const removed = removeVoxelBlock(ctx, 0, by, 0);
      assert.ok(removed && removed !== 'bedrock');
      brokenCount++;
    }
    assert.equal(getBlockKindAt(ctx, 0, by, 0), 'air');
  }
  assert.ok(brokenCount >= 1);
  assert.ok(getSurfaceOpenPitLayers(ctx, 0, 0) >= 6);

  // Carve a 2-block-tall horizontal cave tunnel into adjacent column (2, 0) at y = top-5, top-4
  // while keeping the surface (y = top) and roof (y = top-3..top) completely solid!
  const tunnelLowBy = SURFACE_BASE_DEPTH - 5;
  const tunnelHighBy = SURFACE_BASE_DEPTH - 4;
  const tunnelFloorBy = SURFACE_BASE_DEPTH - 6;
  for (const by of [tunnelLowBy, tunnelHighBy]) {
    if (getBlockKindAt(ctx, 2, by, 0) !== 'air') {
      assert.ok(removeVoxelBlock(ctx, 2, by, 0));
    }
    assert.equal(getBlockKindAt(ctx, 2, by, 0), 'air');
  }
  assert.equal(getSurfaceOpenPitLayers(ctx, 2, 0), 0); // Surface above tunnel stays sealed!

  // Ensure a solid floor block at tunnelFloorBy in case a natural cavern pocket spawned underneath
  if (getBlockKindAt(ctx, 2, tunnelFloorBy, 0) === 'air') {
    assert.equal(placeVoxelBlock(ctx, 2, tunnelFloorBy, 0, 'stone'), true);
  }
  const tunnelFloorGuessY = getBlockTopWorldY(tunnelFloorBy, 0, SURFACE_BASE_DEPTH) + 0.05;
  const stance = getStandingAndCeilingAt(ctx, 2, 0, tunnelFloorGuessY);
  assert.equal(stance.blockY, tunnelFloorBy);
  assert.ok(stance.ceilingY !== null && stance.ceilingY > stance.floorY + BLOCK_LAYER_HEIGHT * 1.5);
  // Horizontal collision is clear inside tunnel body height, but solid if trying to walk into wall at (4, 0)
  assert.equal(hasHorizontalBlockCollision(ctx, 2, 0, stance.floorY), false);
  assert.equal(hasHorizontalBlockCollision(ctx, 3.8, 0, stance.floorY), true);

  // Deep layer check: layer y = 1 is breakable, while y = 0 Bedrock cannot be broken
  if (getBlockKindAt(ctx, 4, 1, 0) !== 'air') {
    assert.ok(removeVoxelBlock(ctx, 4, 1, 0));
  }
  assert.equal(removeVoxelBlock(ctx, 0, BEDROCK_Y, 0), null);

  // Fill the vertical pit at (0, 0) all the way back to top layer y = 24
  for (let i = 5; i >= 0; i--) {
    const by = SURFACE_BASE_DEPTH - i;
    const placed = placeVoxelBlock(ctx, 0, by, 0, i === 0 ? 'grass' : 'dirt');
    assert.equal(placed, true);
  }
  assert.equal(getSurfaceOpenPitLayers(ctx, 0, 0), 0);
  assert.equal(getBlockKindAt(ctx, 0, SURFACE_BASE_DEPTH, 0), 'grass');
});

test('3D raycast identifies target block and adjacent placement voxel above or below ground', () => {
  const ctx = createTestCtx();

  // Standing at surface (0, y=0.02, 0), eye at y = 1.68, looking downward at (0, 0)
  const downCast = raycastVoxelTarget(ctx, 0, 1.68, 2.2, 0, -0.75, -0.66, 5.4);
  assert.ok(downCast.hit);
  assert.equal(downCast.hit?.bx, 0);
  assert.equal(downCast.hit?.by, SURFACE_BASE_DEPTH);
  assert.equal(downCast.hit?.bz, 0);
  assert.ok(downCast.place);
  assert.equal(downCast.place?.by, SURFACE_BASE_DEPTH + 1);

  // Place a stone block on top of the grass at (0, 25, 0) -> builds above surface!
  assert.equal(
    placeVoxelBlock(ctx, downCast.place!.bx, downCast.place!.by, downCast.place!.bz, 'stone'),
    true,
  );
  assert.equal(getBlockKindAt(ctx, 0, SURFACE_BASE_DEPTH + 1, 0), 'stone');

  const exposed = collectExposedVoxelMeshes(ctx, 0, 0, 24);
  assert.ok(exposed.some((b) => b.bx === 0 && b.by === SURFACE_BASE_DEPTH + 1 && b.bz === 0 && b.kind === 'stone'));

  // WorldY <-> BlockY round-trip
  const topY = getBlockTopWorldY(SURFACE_BASE_DEPTH, 0, SURFACE_BASE_DEPTH);
  assert.equal(topY, 0);
  assert.equal(worldYToBlockY(-0.2, 0, SURFACE_BASE_DEPTH), SURFACE_BASE_DEPTH);
  assert.equal(worldYToBlockY(0.2, 0, SURFACE_BASE_DEPTH), SURFACE_BASE_DEPTH + 1);
});

test('Legacy 1D minedBlocks save format migrates cleanly into 3D removedBlocks', () => {
  const migrated = new Set<string>();
  migrateLegacyMinedColumns(
    { 'world:0,8': 3 },
    () => SURFACE_BASE_DEPTH,
    migrated,
  );
  assert.equal(migrated.size, 3);
  assert.ok(migrated.has(voxelKey('world', 0, SURFACE_BASE_DEPTH, 8)));
  assert.ok(migrated.has(voxelKey('world', 0, SURFACE_BASE_DEPTH - 1, 8)));
  assert.ok(migrated.has(voxelKey('world', 0, SURFACE_BASE_DEPTH - 2, 8)));
});

test('Raycast resolves under-foot placement and side wall placement accurately', () => {
  const ctx = createTestCtx();

  // Looking straight down while standing at (0, y=0.02, 0), eye at y=1.68 -> place at SURFACE_BASE_DEPTH + 1
  const underFootCast = raycastVoxelTarget(ctx, 0, 1.68, 0, 0, -1, 0, 5.4);
  assert.ok(underFootCast.hit);
  assert.equal(underFootCast.hit?.bx, 0);
  assert.equal(underFootCast.hit?.by, SURFACE_BASE_DEPTH);
  assert.equal(underFootCast.hit?.bz, 0);
  assert.ok(underFootCast.place);
  assert.equal(underFootCast.place?.bx, 0);
  assert.equal(underFootCast.place?.by, SURFACE_BASE_DEPTH + 1);
  assert.equal(underFootCast.place?.bz, 0);

  // Build a 2-high stone wall at (2, 169..170, 0), then look horizontally at its west face from (0, y=1.68, 0)
  assert.equal(placeVoxelBlock(ctx, 2, SURFACE_BASE_DEPTH + 1, 0, 'stone'), true);
  assert.equal(placeVoxelBlock(ctx, 2, SURFACE_BASE_DEPTH + 2, 0, 'stone'), true);

  const wallCast = raycastVoxelTarget(ctx, 0, 1.68, 0, 1, 0, 0, 5.4);
  assert.ok(wallCast.hit);
  assert.equal(wallCast.hit?.bx, 2);
  assert.equal(wallCast.hit?.by, SURFACE_BASE_DEPTH + 2);
  assert.equal(wallCast.hit?.bz, 0);
  assert.ok(wallCast.place);
  assert.equal(wallCast.place?.bx, 0);
  assert.equal(wallCast.place?.by, SURFACE_BASE_DEPTH + 2);
  assert.equal(wallCast.place?.bz, 0);

  // Place a block on that wall face
  assert.equal(placeVoxelBlock(ctx, wallCast.place!.bx, wallCast.place!.by, wallCast.place!.bz, 'wood'), true);
  assert.equal(getBlockKindAt(ctx, 0, SURFACE_BASE_DEPTH + 2, 0), 'wood');
});

test('Linked cave mouths open straight from ground hills into descending ramps, vaulted halls, and connected underground caves', () => {
  const ctx = createTestCtx();
  setWorldCaveAnchors([{ x: -24, z: -72, yaw: 0 }]);
  try {
    // Cave mouth opens straight through the surface layer at (-24, -72)
    assert.equal(getBlockKindAt(ctx, -24, SURFACE_BASE_DEPTH, -72), 'air');
    assert.ok(getSurfaceOpenPitLayers(ctx, -24, -72) >= 1);

    // Mid-ramp descends beneath the intact hill surface while staying walkable
    assert.equal(getBlockKindAt(ctx, -24, SURFACE_BASE_DEPTH - 8, -86), 'air');
    assert.equal(getBlockKindAt(ctx, -24, SURFACE_BASE_DEPTH - 9, -86), 'air');

    // Vaulted underground cavern hall at lz = -32 (z = -104) is wide open
    const hallFloorBy = SURFACE_BASE_DEPTH - 19;
    assert.equal(getBlockKindAt(ctx, -24, hallFloorBy + 1, -104), 'air');
    assert.equal(getBlockKindAt(ctx, -24, hallFloorBy + 4, -104), 'air');
    // Radiating east/west/north drifts connect out of the hall
    assert.equal(getBlockKindAt(ctx, -10, hallFloorBy + 1, -104), 'air');
    assert.equal(getBlockKindAt(ctx, -38, hallFloorBy + 1, -104), 'air');
    assert.equal(getBlockKindAt(ctx, -24, hallFloorBy + 1, -118), 'air');

    // Far-away flat ground surface remains sealed
    assert.equal(getBlockKindAt(ctx, 40, SURFACE_BASE_DEPTH, 40), 'grass');
    assert.equal(getSurfaceOpenPitLayers(ctx, 40, 40), 0);

    // Underground strata across a broad grid contain substantial connected open cave volume
    let airCells = 0;
    let totalCells = 0;
    for (let x = -40; x <= 40; x += 4) {
      for (let z = -40; z <= 40; z += 4) {
        for (let by = SURFACE_BASE_DEPTH - 36; by <= SURFACE_BASE_DEPTH - 10; by += 4) {
          totalCells++;
          if (getBlockKindAt(ctx, x, by, z) === 'air') airCells++;
        }
      }
    }
    assert.ok(airCells / totalCells > 0.12, `Expected rich open underground caves, got ${airCells}/${totalCells}`);

    // Exposed voxel builder shows cave mouth stone walls with interior ambient occlusion even with zero player edits
    const mouthVoxels = collectExposedVoxelMeshes(ctx, -24, -72, 20, {
      seedBlockY: SURFACE_BASE_DEPTH,
      maxFlood: 300,
    });
    assert.ok(mouthVoxels.length > 0, 'Expected visible carved cave mouth walls');
    assert.ok(
      mouthVoxels.some((b) => !b.isSurfaceCrust && (b.aoShade ?? 1) < 0.9),
      'Expected darkened interior AO shading on cave mouth walls',
    );
    // Solid floor shelf prevents accidental cliff drop right out of the descending ramp
    assert.notEqual(getBlockKindAt(ctx, -24, hallFloorBy - 1, -104), 'air');
  } finally {
    setWorldCaveAnchors([]);
  }
});

test('canPerformTerrainMine blocks ground mining during post-land grace, missing aim ray, mounted state, or non-explicit swings', () => {
  assert.equal(isPickaxeItem('starterPickaxe'), true);
  assert.equal(isPickaxeItem('weapon'), false);

  assert.equal(
    canPerformTerrainMine({
      uiPaused: false,
      mounted: false,
      postLandGraceTimer: DEFAULT_POST_LAND_GRACE_SEC,
      hasAimedHit: true,
      explicitMine: true,
    }),
    false,
    'mining must be suppressed during post-land grace window',
  );

  assert.equal(
    canPerformTerrainMine({
      uiPaused: false,
      mounted: false,
      postLandGraceTimer: 0,
      hasAimedHit: false,
      explicitMine: true,
    }),
    false,
    'mining must require an actual aimed voxel hit rather than breaking ground underfoot',
  );

  assert.equal(
    canPerformTerrainMine({
      uiPaused: false,
      mounted: false,
      postLandGraceTimer: 0,
      hasAimedHit: true,
      explicitMine: false,
    }),
    false,
    'sword/combat swing without explicit mining intent must never mine terrain',
  );

  assert.equal(
    canPerformTerrainMine({
      uiPaused: false,
      mounted: false,
      postLandGraceTimer: 0,
      hasAimedHit: true,
      explicitMine: true,
    }),
    true,
  );
});

test('player-placed blocks can be cleanly removed, refunded via blockKindToItemId, and scoped to affected chunk(s)', () => {
  const ctx = createTestCtx();
  const bx = 4;
  const bz = 4;
  const placedBy = SURFACE_BASE_DEPTH + 1;

  // Natural terrain is NOT marked player-placed
  assert.equal(isPlayerPlacedBlock(ctx, bx, SURFACE_BASE_DEPTH, bz), false);

  // Place a stone block above ground -> becomes player-placed
  assert.equal(placeVoxelBlock(ctx, bx, placedBy, bz, 'stone'), true);
  assert.equal(isPlayerPlacedBlock(ctx, bx, placedBy, bz), true);
  assert.equal(getBlockKindAt(ctx, bx, placedBy, bz), 'stone');

  // Remove the placed block cleanly and verify exact refund mapping
  const removedKind = removeVoxelBlock(ctx, bx, placedBy, bz);
  assert.equal(removedKind, 'stone');
  assert.equal(blockKindToItemId(removedKind), 'stone');
  assert.equal(isPlayerPlacedBlock(ctx, bx, placedBy, bz), false);
  assert.equal(getBlockKindAt(ctx, bx, placedBy, bz), 'air');
  // Ground underneath stays completely solid and intact
  assert.equal(getSurfaceOpenPitLayers(ctx, bx, bz), 0);
  assert.equal(getBlockKindAt(ctx, bx, SURFACE_BASE_DEPTH, bz), 'grass');

  // Torch block maps cleanly back to torchKit on salvage
  assert.equal(blockKindToItemId('torchBlock'), 'torchKit');
  assert.equal(blockKindToItemId('bedrock'), null);

  // Interior block mutation only rebuilds 1 chunk; boundary block rebuilds touching edge neighbor
  assert.deepEqual(getDirtyVoxelChunksForBlock(4, 4, 60, 4), ['0,0']);
  assert.equal(getDirtyVoxelChunksForBlock(28, 4, 60, 4).length >= 2, true);
});

test('getStandingAndCeilingAt stabilizes smooth slope landing without dipping below continuous surface', () => {
  const smoothSlopeCtx = {
    realmKey: 'world',
    locationMode: 'world' as const,
    worldSeed: 4242,
    removedBlocks: new Set<string>(),
    placedBlocks: new Map<string, TerrainBlockKind>(),
    getColumnInfo: makeSimpleColumnLookup(
      (wx) => wx * 0.25,
      () => 'village',
      'world',
    ),
    sampleSmoothSurfaceY: (wx: number) => wx * 0.25,
  };

  // Simulated drop onto slope at wx = 10 (smooth height = 2.5): even if step dips -1.2m, floor stays anchored to 2.52
  const landing = getStandingAndCeilingAt(smoothSlopeCtx, 10, 0, 1.35, 0.02);
  assert.ok(
    Math.abs(landing.floorY - 2.52) < 0.05,
    `expected smooth slope landing floor near 2.52, got ${landing.floorY}`,
  );
});



