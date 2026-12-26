import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampAtlasScale,
  clampToViewportEdge,
  computeBoundsFitViewport,
  getCartographicCellColor,
  getChunkWorldBounds,
  getVisibleWorldSpanMeters,
  mapToWorld,
  parseChunkKey,
  worldToMap,
} from './mapUtils';

test('worldToMap centers on followed player position regardless of distance from origin', () => {
  const view = { centerX: 420, centerZ: -315, scale: 0.5, width: 124, height: 124 };
  const playerPos = worldToMap(420, -315, view);
  assert.equal(playerPos.mx, 62);
  assert.equal(playerPos.mz, 62);

  const eastTarget = worldToMap(440, -315, view);
  assert.equal(eastTarget.mx, 72);
  assert.equal(eastTarget.mz, 62);
});

test('mapToWorld is the exact inverse of worldToMap', () => {
  const view = { centerX: -120, centerZ: 250, scale: 0.75, width: 480, height: 480 };
  const mapped = worldToMap(-45, 310, view);
  const roundTrip = mapToWorld(mapped.mx, mapped.mz, view);
  assert.ok(Math.abs(roundTrip.wx - -45) < 1e-6);
  assert.ok(Math.abs(roundTrip.wz - 310) < 1e-6);
});

test('clampToViewportEdge keeps on-screen markers unclamped and pins off-screen markers to border', () => {
  const inside = clampToViewportEdge(60, 60, 124, 124, 8);
  assert.equal(inside.clamped, false);
  assert.equal(inside.x, 60);
  assert.equal(inside.y, 60);

  const farEast = clampToViewportEdge(400, 62, 124, 124, 8);
  assert.equal(farEast.clamped, true);
  assert.equal(farEast.x, 116);
  assert.equal(farEast.y, 62);
  assert.ok(Math.abs(farEast.angle) < 1e-6);

  const farNorth = clampToViewportEdge(62, -300, 124, 124, 8);
  assert.equal(farNorth.clamped, true);
  assert.equal(farNorth.x, 62);
  assert.equal(farNorth.y, 8);
});

test('clampAtlasScale and getVisibleWorldSpanMeters support wide continental view', () => {
  assert.equal(clampAtlasScale(0.01), 0.16);
  assert.equal(clampAtlasScale(10), 2.6);
  assert.equal(getVisibleWorldSpanMeters(480, 0.2), 2400);
});

test('computeBoundsFitViewport fits distant points inside viewport with margin', () => {
  const fit = computeBoundsFitViewport(
    [
      { x: -112, z: -118 },
      { x: 138, z: 108 },
      { x: 500, z: 400 },
    ],
    480,
    480,
    40,
  );
  const view = { ...fit, width: 480, height: 480 };
  for (const pt of [
    { x: -112, z: -118 },
    { x: 138, z: 108 },
    { x: 500, z: 400 },
  ]) {
    const p = worldToMap(pt.x, pt.z, view);
    assert.ok(p.mx >= 0 && p.mx <= 480, `mx out of bounds: ${p.mx}`);
    assert.ok(p.mz >= 0 && p.mz <= 480, `mz out of bounds: ${p.mz}`);
  }
});

test('chunk parsing and cartographic biome coloring work far beyond origin', () => {
  assert.deepEqual(parseChunkKey('3,-4'), { cx: 3, cz: -4 });
  assert.equal(parseChunkKey('bad'), null);
  const bounds = getChunkWorldBounds(1, -1);
  assert.equal(bounds.size, 108);
  assert.equal(bounds.minX, 54);
  assert.equal(bounds.minZ, -162);

  // Distant desert, tundra, and river coordinates return valid hex colors
  assert.match(getCartographicCellColor(400, 400), /^#[0-9a-f]{6}$/i);
  assert.match(getCartographicCellColor(-400, -400), /^#[0-9a-f]{6}$/i);
  assert.equal(getCartographicCellColor(68 + Math.sin(0) * 10 + Math.cos(0) * 4, 0), '#0284c7');
});

test('worldToMap, mapToWorld, and clampToViewportEdge stay accurate at ±50,000m', () => {
  const farView = { centerX: 50000, centerZ: -50000, scale: 0.72, width: 560, height: 560 };
  const targetX = 50240.5;
  const targetZ = -50180.25;
  const mp = worldToMap(targetX, targetZ, farView);
  const back = mapToWorld(mp.mx, mp.mz, farView);
  assert.ok(Math.abs(back.wx - targetX) < 1e-6);
  assert.ok(Math.abs(back.wz - targetZ) < 1e-6);

  const originPin = worldToMap(0, 0, farView);
  const edge = clampToViewportEdge(originPin.mx, originPin.mz, 560, 560, 14);
  assert.equal(edge.clamped, true);
  assert.ok(edge.x >= 14 && edge.x <= 546);
  assert.ok(edge.y >= 14 && edge.y <= 546);
});

