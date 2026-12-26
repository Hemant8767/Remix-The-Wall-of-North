import {
  CHUNK_SIZE,
  RIVERFORD_POS,
  WATER_LEVEL,
  getBiomeAt,
  getOceanFactor,
  getRoadFactor,
  getTerrainHeight,
  getWaterFactor,
  getWorldSeed,
} from './worldData';

export interface MapViewport {
  centerX: number;
  centerZ: number;
  scale: number; // pixels per world meter
  width: number;
  height: number;
}

export const MIN_ATLAS_SCALE = 0.16;
export const MAX_ATLAS_SCALE = 2.6;
export const DEFAULT_ATLAS_SCALE = 0.56;
export const DEFAULT_MINIMAP_SCALE = 0.52;

export function clampAtlasScale(scale: number): number {
  if (!Number.isFinite(scale)) return DEFAULT_ATLAS_SCALE;
  return Math.max(MIN_ATLAS_SCALE, Math.min(MAX_ATLAS_SCALE, scale));
}

export function worldToMap(wx: number, wz: number, view: MapViewport): { mx: number; mz: number } {
  return {
    mx: view.width / 2 + (wx - view.centerX) * view.scale,
    mz: view.height / 2 + (wz - view.centerZ) * view.scale,
  };
}

export function mapToWorld(mx: number, mz: number, view: MapViewport): { wx: number; wz: number } {
  const safeScale = Math.max(0.001, view.scale);
  return {
    wx: view.centerX + (mx - view.width / 2) / safeScale,
    wz: view.centerZ + (mz - view.height / 2) / safeScale,
  };
}

export function clampToViewportEdge(
  mx: number,
  mz: number,
  width: number,
  height: number,
  padding = 8,
): { x: number; y: number; clamped: boolean; angle: number } {
  if (mx >= padding && mx <= width - padding && mz >= padding && mz <= height - padding) {
    return { x: mx, y: mz, clamped: false, angle: 0 };
  }
  const cx = width / 2;
  const cy = height / 2;
  const dx = mx - cx;
  const dy = mz - cy;
  const halfW = Math.max(1, width / 2 - padding);
  const halfH = Math.max(1, height / 2 - padding);
  const tx = Math.abs(dx) > 1e-6 ? halfW / Math.abs(dx) : Number.POSITIVE_INFINITY;
  const ty = Math.abs(dy) > 1e-6 ? halfH / Math.abs(dy) : Number.POSITIVE_INFINITY;
  const t = Math.min(tx, ty);
  return {
    x: cx + dx * t,
    y: cy + dy * t,
    clamped: true,
    angle: Math.atan2(dy, dx),
  };
}

export function getVisibleWorldSpanMeters(width: number, scale: number): number {
  return Math.round(width / Math.max(0.001, scale));
}

export function computeBoundsFitViewport(
  points: ReadonlyArray<{ x: number; z: number }>,
  width: number,
  height: number,
  marginMeters = 45,
): { centerX: number; centerZ: number; scale: number } {
  if (points.length === 0) {
    return { centerX: 0, centerZ: 0, scale: DEFAULT_ATLAS_SCALE };
  }
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const spanX = Math.max(120, maxX - minX + marginMeters * 2);
  const spanZ = Math.max(120, maxZ - minZ + marginMeters * 2);
  const scale = clampAtlasScale(Math.min(width / spanX, height / spanZ));
  return {
    centerX: (minX + maxX) / 2,
    centerZ: (minZ + maxZ) / 2,
    scale,
  };
}

export function parseChunkKey(key: string): { cx: number; cz: number } | null {
  const parts = key.split(',');
  if (parts.length !== 2) return null;
  const cx = Number(parts[0]);
  const cz = Number(parts[1]);
  if (!Number.isFinite(cx) || !Number.isFinite(cz)) return null;
  return { cx, cz };
}

export function getChunkWorldBounds(cx: number, cz: number): {
  minX: number;
  minZ: number;
  size: number;
} {
  return {
    minX: cx * CHUNK_SIZE - CHUNK_SIZE / 2,
    minZ: cz * CHUNK_SIZE - CHUNK_SIZE / 2,
    size: CHUNK_SIZE,
  };
}

export function getCartographicCellColor(
  wx: number,
  wz: number,
  seed: number = getWorldSeed(),
): string {
  const water = getWaterFactor(wx, wz, seed);
  const h = getTerrainHeight(wx, wz, seed);
  const depth = WATER_LEVEL - h;
  if (depth > 0.04) {
    if (depth >= 13.5) return '#0c4a6e';
    if (depth >= 6.8) return '#0369a1';
    if (depth >= 2.2) return '#0284c7';
    return '#38bdf8';
  }
  if (water > 0.45) return '#0284c7';
  if (water > 0.22) return '#38bdf8';

  const road = getRoadFactor(wx, wz);
  if (road > 0.42) {
    const inStoneTown =
      Math.hypot(wx, wz) < 56 || Math.hypot(wx - RIVERFORD_POS.x, wz - RIVERFORD_POS.z) < 28;
    return inStoneTown ? '#8a8278' : '#b2986d';
  }

  if (h <= WATER_LEVEL + 0.85 && getOceanFactor(wx, wz, seed) > 0.05) {
    return '#d8c38c';
  }

  const biome = getBiomeAt(wx, wz, seed);
  if (h > 20.5 && biome !== 'desert' && biome !== 'obsidian') {
    return '#e2e8f0';
  }
  if (h > 12.5 && biome !== 'desert') {
    return biome === 'obsidian' ? '#352f42' : biome === 'tundra' ? '#cbd5e1' : '#64748b';
  }

  switch (biome) {
    case 'village':
      return '#3c6a1f';
    case 'meadow':
      return h > 3.5 ? '#3b6c20' : '#31591b';
    case 'cherry_blossom':
      return h > 3.8 ? '#f472b6' : '#ec8cbd';
    case 'forest':
      return h > 3.8 ? '#1b5e2e' : '#246d34';
    case 'jungle':
      return h > 3.0 ? '#15803d' : '#166534';
    case 'highland':
      return h > 7.5 ? '#475569' : h > 2.4 ? '#2f5822' : '#26491b';
    case 'desert':
      return h > 4.2 ? '#c68b44' : '#ab7536';
    case 'savanna':
      return h > 4.5 ? '#b45309' : '#968731';
    case 'tundra':
      return h > 3.2 ? '#cbd5e1' : '#8da5be';
    case 'autumn':
      return h > 4.2 ? '#8b4d21' : '#655c1d';
    case 'obsidian':
      return h > 4.8 ? '#352f42' : '#453e52';
  }
}

export interface CachedTerrainCanvasSpec {
  worldMinX: number;
  worldMinZ: number;
  worldSpan: number;
  sizePx: number;
  seed: number;
  mode: 'surface' | 'caves';
}

/**
 * Renders the biome & bathymetry base map onto a reusable offscreen canvas.
 * Call only when worldSeed or view mode changes, then blit slices on pan/zoom.
 */
export function renderCachedTerrainCanvas(
  canvas: HTMLCanvasElement,
  spec: CachedTerrainCanvasSpec,
): void {
  const { worldMinX, worldMinZ, worldSpan, sizePx, seed, mode } = spec;
  if (canvas.width !== sizePx || canvas.height !== sizePx) {
    canvas.width = sizePx;
    canvas.height = sizePx;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const cellPx = 2;
  const metersPerPx = worldSpan / sizePx;
  for (let py = 0; py < sizePx; py += cellPx) {
    const wz = worldMinZ + (py + cellPx * 0.5) * metersPerPx;
    for (let px = 0; px < sizePx; px += cellPx) {
      const wx = worldMinX + (px + cellPx * 0.5) * metersPerPx;
      if (mode === 'caves') {
        const h = getTerrainHeight(wx, wz, seed);
        const depth = WATER_LEVEL - h;
        if (depth > 0.25) {
          ctx.fillStyle = depth >= 10 ? '#0b1c2d' : '#11263c';
        } else if (h > 14) {
          ctx.fillStyle = '#2d3345';
        } else if (h > 6) {
          ctx.fillStyle = '#1f2536';
        } else {
          ctx.fillStyle = '#141926';
        }
      } else {
        ctx.fillStyle = getCartographicCellColor(wx, wz, seed);
      }
      ctx.fillRect(px, py, cellPx, cellPx);
    }
  }
}

