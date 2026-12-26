import type { BiomeId, ItemId } from './types';
import { mixSeed32 } from './worldNoise';

export type PickaxeTier = 'starterPickaxe' | 'ironPickaxe' | 'mythrilPickaxe';

export type OreKind = 'stone' | 'coal' | 'iron' | 'goldOre' | 'crystal' | 'mythril';

export type TerrainBlockKind =
  | 'grass'
  | 'dirt'
  | 'sand'
  | 'gravel'
  | 'clay'
  | 'mud'
  | 'stone'
  | 'wood'
  | 'torchBlock'
  | OreKind
  | 'bedrock';

export const BEDROCK_Y = 0;
export const MIN_SURFACE_DEPTH = 150;
export const MAX_SURFACE_DEPTH = 200;
export const SURFACE_BASE_DEPTH = 168;
export const UNDERGROUND_BASE_DEPTH = 150;
export const BLOCK_GRID_SIZE = 2;
export const BLOCK_LAYER_HEIGHT = 1.1;
export const MINING_REACH_METERS = 5.4;

export interface PickaxeStats {
  tier: PickaxeTier;
  label: string;
  miningPower: number;
  bonusChance: number;
  golemDamageBonus: number;
}

export interface OreYieldResult {
  stone: number;
  coal: number;
  iron: number;
  goldOre: number;
  crystal: number;
  mythril: number;
  coins: number;
  bonusTriggered: boolean;
}

export interface BlockBreakYield extends OreYieldResult {
  wood: number;
  herb: number;
  grass: number;
  dirt: number;
  torchKit: number;
}

export interface TerrainBlockStats {
  kind: TerrainBlockKind;
  label: string;
  maxHits: number;
  breakable: boolean;
  colorHex: number;
  emissiveHex?: number;
  emissiveIntensity?: number;
}

export function getPickaxeStats(tier: PickaxeTier): PickaxeStats {
  switch (tier) {
    case 'mythrilPickaxe':
      return {
        tier,
        label: 'Mythril Pickaxe',
        miningPower: 3,
        bonusChance: 0.6,
        golemDamageBonus: 26,
      };
    case 'ironPickaxe':
      return {
        tier,
        label: 'Iron Pickaxe',
        miningPower: 2,
        bonusChance: 0.3,
        golemDamageBonus: 14,
      };
    default:
      return {
        tier: 'starterPickaxe',
        label: "Miner's Pickaxe",
        miningPower: 1,
        bonusChance: 0.1,
        golemDamageBonus: 6,
      };
  }
}

export function computeOreHarvest(kind: OreKind, tier: PickaxeTier, roll: number): OreYieldResult {
  const stats = getPickaxeStats(tier);
  const bonusTriggered = roll < stats.bonusChance;
  const extra = bonusTriggered ? 1 : 0;

  switch (kind) {
    case 'stone':
      return { stone: 2 + extra, coal: 0, iron: 0, goldOre: 0, crystal: 0, mythril: 0, coins: 0, bonusTriggered };
    case 'coal':
      return { stone: 1, coal: 2 + extra, iron: 0, goldOre: 0, crystal: 0, mythril: 0, coins: 0, bonusTriggered };
    case 'iron':
      return { stone: 1, coal: 0, iron: 2 + extra, goldOre: 0, crystal: 0, mythril: 0, coins: 0, bonusTriggered };
    case 'goldOre':
      return {
        stone: 0,
        coal: 0,
        iron: 0,
        goldOre: 2 + extra,
        crystal: 0,
        mythril: 0,
        coins: 8 + extra * 4,
        bonusTriggered,
      };
    case 'crystal':
      return {
        stone: 1,
        coal: 0,
        iron: 0,
        goldOre: 0,
        crystal: 1 + extra,
        mythril: 0,
        coins: 0,
        bonusTriggered,
      };
    case 'mythril':
      return {
        stone: 0,
        coal: 0,
        iron: 0,
        goldOre: 0,
        crystal: 1,
        mythril: 1 + extra,
        coins: 0,
        bonusTriggered,
      };
  }
}

export function isOreBlockKind(kind: string): kind is OreKind {
  return (
    kind === 'stone' ||
    kind === 'coal' ||
    kind === 'iron' ||
    kind === 'goldOre' ||
    kind === 'crystal' ||
    kind === 'mythril'
  );
}

const PLACEABLE_MAP: Partial<Record<ItemId, TerrainBlockKind>> = {
  grass: 'grass',
  dirt: 'dirt',
  stone: 'stone',
  wood: 'wood',
  coal: 'coal',
  iron: 'iron',
  goldOre: 'goldOre',
  crystal: 'crystal',
  mythril: 'mythril',
  torchKit: 'torchBlock',
};

export function isPlaceableBlockItem(itemId: ItemId | null | undefined): boolean {
  if (!itemId) return false;
  return itemId in PLACEABLE_MAP;
}

export function itemToPlaceableBlockKind(itemId: ItemId | null | undefined): TerrainBlockKind | null {
  if (!itemId) return null;
  return PLACEABLE_MAP[itemId] ?? null;
}

const BLOCK_KIND_TO_ITEM: Partial<Record<TerrainBlockKind, ItemId>> = {
  grass: 'grass',
  dirt: 'dirt',
  sand: 'dirt',
  mud: 'dirt',
  gravel: 'stone',
  clay: 'stone',
  stone: 'stone',
  wood: 'wood',
  coal: 'coal',
  iron: 'iron',
  goldOre: 'goldOre',
  crystal: 'crystal',
  mythril: 'mythril',
  torchBlock: 'torchKit',
};

export function blockKindToItemId(kind: TerrainBlockKind | null | undefined): ItemId | null {
  if (!kind || kind === 'bedrock') return null;
  return BLOCK_KIND_TO_ITEM[kind] ?? null;
}

export function isPickaxeItem(itemId: ItemId | null | undefined): boolean {
  return itemId === 'starterPickaxe' || itemId === 'ironPickaxe' || itemId === 'mythrilPickaxe';
}

export const DEFAULT_POST_LAND_GRACE_SEC = 0.2;

export function canPerformTerrainMine(params: {
  uiPaused: boolean;
  mounted: boolean;
  postLandGraceTimer: number;
  hasAimedHit: boolean;
  explicitMine: boolean;
}): boolean {
  if (params.uiPaused || params.mounted) return false;
  if (!params.explicitMine || !params.hasAimedHit) return false;
  return params.postLandGraceTimer <= 0;
}

/**
 * Deep Minecraft-style overworld strata: 150-200 block layers above y = 0 Bedrock.
 */
export function computeSurfaceTopBlockY(terrainY: number): number {
  return Math.max(
    MIN_SURFACE_DEPTH,
    Math.min(MAX_SURFACE_DEPTH, Math.round(terrainY + SURFACE_BASE_DEPTH)),
  );
}

export function computeUndergroundTopBlockY(): number {
  return BEDROCK_Y + UNDERGROUND_BASE_DEPTH;
}

export function snapToBlockGrid(coord: number): number {
  return Math.round(coord / BLOCK_GRID_SIZE) * BLOCK_GRID_SIZE;
}

function hashBlock3D(bx: number, by: number, bz: number, worldSeed: number): number {
  let h = mixSeed32((worldSeed >>> 0) ^ 0x4f1bbcdc);
  h = mixSeed32(h ^ Math.imul(bx | 0, 0x27d4eb2d));
  h = mixSeed32(h ^ Math.imul(by | 0, 0x85ebca6b));
  h = mixSeed32(h ^ Math.imul(bz | 0, 0x165667b1));
  return (h >>> 0) / 4294967296;
}

function smoothNoise3D(x: number, y: number, z: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const xf = x - xi;
  const yf = y - yi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = zf * zf * (3 - 2 * zf);

  const n000 = hashBlock3D(xi, yi, zi, seed);
  const n100 = hashBlock3D(xi + 1, yi, zi, seed);
  const n010 = hashBlock3D(xi, yi + 1, zi, seed);
  const n110 = hashBlock3D(xi + 1, yi + 1, zi, seed);
  const n001 = hashBlock3D(xi, yi, zi + 1, seed);
  const n101 = hashBlock3D(xi + 1, yi, zi + 1, seed);
  const n011 = hashBlock3D(xi, yi + 1, zi + 1, seed);
  const n111 = hashBlock3D(xi + 1, yi + 1, zi + 1, seed);

  const nx00 = n000 + (n100 - n000) * u;
  const nx10 = n010 + (n110 - n010) * u;
  const nx01 = n001 + (n101 - n001) * u;
  const nx11 = n011 + (n111 - n011) * u;

  const nxy0 = nx00 + (nx10 - nx00) * v;
  const nxy1 = nx01 + (nx11 - nx01) * v;
  return nxy0 + (nxy1 - nxy0) * w;
}

export interface CaveAnchorSpec {
  x: number;
  z: number;
  yaw?: number;
}

let _worldCaveAnchors: CaveAnchorSpec[] = [];

export function setWorldCaveAnchors(anchors: ReadonlyArray<CaveAnchorSpec>): void {
  _worldCaveAnchors = anchors.map((a) => ({ x: a.x, z: a.z, yaw: a.yaw ?? 0 }));
}

export function getWorldCaveAnchors(): ReadonlyArray<CaveAnchorSpec> {
  return _worldCaveAnchors;
}

export function isNearWorldCaveAnchor(wx: number, wz: number, margin = 42): boolean {
  for (let i = 0; i < _worldCaveAnchors.length; i++) {
    const a = _worldCaveAnchors[i];
    if (Math.abs(wx - a.x) <= margin && Math.abs(wz - a.z) <= margin) {
      return true;
    }
  }
  return false;
}

/**
 * Carves a physical walk-in hillside cave mouth, descending sloped mine ramp,
 * vaulted underground cavern hall, and radiating side tunnels straight from the ground
 * down into the connected 3D cave network (no separate realm/teleport).
 */
export function isLinkedCaveMouthAir(params: {
  worldX: number;
  worldZ: number;
  blockY: number;
  surfaceTopBy: number;
}): boolean {
  const { worldX, worldZ, blockY, surfaceTopBy } = params;
  if (_worldCaveAnchors.length === 0 || blockY <= BEDROCK_Y + 2) return false;

  for (let i = 0; i < _worldCaveAnchors.length; i++) {
    const a = _worldCaveAnchors[i];
    const yaw = a.yaw ?? 0;
    const dx = worldX - a.x;
    const dz = worldZ - a.z;
    if (Math.abs(dx) > 46 || Math.abs(dz) > 46) continue;

    // Local space: +lz faces outside the cave arch, -lz descends inward underground
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;

    // 1) Open surface mouth notch & descending stone ramp (lz from +4 down to -30)
    if (lz >= -30 && lz <= 4) {
      const distIn = Math.max(0, 4 - lz); // 0 at entrance lip -> 34 at cavern floor
      const halfW = lz >= -4 ? 2.6 : 2.3;
      if (Math.abs(lx) <= halfW) {
        const floorBy = Math.max(BEDROCK_Y + 6, surfaceTopBy - Math.floor(distIn * 0.56));
        const roofBy = lz >= 0 ? surfaceTopBy + 2 : Math.min(surfaceTopBy - 2, floorBy + 4);
        if (blockY >= floorBy && blockY <= roofBy) {
          return true;
        }
        // Punch cleanly through the front hill arch lip so terrain opens into a real hole
        if (lz >= -2 && blockY >= floorBy && blockY <= surfaceTopBy) {
          return true;
        }
      }
    }

    // 2) Vaulted underground mine/cavern hall directly beneath the hill (lz in -40..-24)
    const hallFloorBy = Math.max(BEDROCK_Y + 6, surfaceTopBy - 19);
    if (lz >= -40 && lz <= -24 && Math.abs(lx) <= 9.5) {
      const rx = lx / 9.5;
      const rz = (lz + 32) / 8.5;
      if (rx * rx + rz * rz <= 1.05) {
        const vaultH = Math.max(4, Math.round(7.5 * (1 - (rx * rx + rz * rz) * 0.38)));
        if (blockY >= hallFloorBy && blockY <= hallFloorBy + vaultH) {
          return true;
        }
      }
    }

    // 3) Radiating connected underground drifts leading from the hall into open caves
    if (Math.abs(lz + 32) <= 2.3 && Math.abs(lx) <= 24) {
      if (blockY >= hallFloorBy && blockY <= hallFloorBy + 4) {
        return true;
      }
    }
    if (Math.abs(lx) <= 2.3 && lz >= -52 && lz <= -32) {
      if (blockY >= hallFloorBy && blockY <= hallFloorBy + 4) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Deterministic 3D Minecraft-style connected underground cave system:
 * - Linked hillside cave mouths & descending ramps open directly from the surface
 * - Intersecting spaghetti/noodle tunnels connect horizontally & vertically across chunks
 * - Deep cheese caverns open into large dramatic underground halls
 * - Flat surface terrain (outside hills/cave anchors) stays sealed with a protective crust
 */
export function isNaturalCaveAir(params: {
  worldX: number;
  worldZ: number;
  blockY: number;
  surfaceTopBy: number;
  locationMode: 'world' | 'interior' | 'cave' | 'dungeon';
  worldSeed: number;
}): boolean {
  const { worldX, worldZ, blockY, surfaceTopBy, locationMode, worldSeed } = params;
  if (locationMode !== 'world') return false;
  if (blockY <= BEDROCK_Y + 1) return false;

  // Linked surface-to-underground ramps, vaulted halls & radiating drifts
  if (isLinkedCaveMouthAir({ worldX, worldZ, blockY, surfaceTopBy })) {
    return true;
  }

  // Keep a solid stone shelf directly underneath vaulted hall centers so players don't drop straight off a cliff at the ramp exit
  if (_worldCaveAnchors.length > 0) {
    for (let i = 0; i < _worldCaveAnchors.length; i++) {
      const a = _worldCaveAnchors[i];
      const dx = worldX - a.x;
      const dz = worldZ - a.z;
      if (Math.abs(dx) > 12 || Math.abs(dz) > 44) continue;
      const yaw = a.yaw ?? 0;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      const hallFloorBy = Math.max(BEDROCK_Y + 6, surfaceTopBy - 19);
      if (lz >= -38 && lz <= -22 && Math.abs(lx) <= 6.5 && blockY <= hallFloorBy - 1 && blockY >= hallFloorBy - 2) {
        return false;
      }
    }
  }

  const depth = surfaceTopBy - blockY;
  // Natural hillside cave breakthroughs on tall hills/mountains (keeps flat plains & plaza sealed)
  if (depth <= 5) {
    if (depth >= 0 && surfaceTopBy >= SURFACE_BASE_DEPTH + 7) {
      const gx = Math.round(worldX / BLOCK_GRID_SIZE);
      const gz = Math.round(worldZ / BLOCK_GRID_SIZE);
      const hA = smoothNoise3D(gx * 0.085, blockY * 0.14, gz * 0.085, worldSeed ^ 0x517cc1b7);
      const hB = smoothNoise3D(gx * 0.085 + 31.4, blockY * 0.12 - 7.1, gz * 0.085 - 19.3, worldSeed ^ 0x27d4eb2d);
      if (Math.abs(hA - 0.5) < 0.085 && Math.abs(hB - 0.5) < 0.085) {
        return true;
      }
    }
    return false;
  }

  const gx = Math.round(worldX / BLOCK_GRID_SIZE);
  const gz = Math.round(worldZ / BLOCK_GRID_SIZE);

  // 1) Winding connected spaghetti/noodle tunnels linking caves everywhere underground
  const tA = smoothNoise3D(gx * 0.095, blockY * 0.14, gz * 0.095, worldSeed ^ 0x9e3779b9);
  const tB = smoothNoise3D(gx * 0.095 + 17.3, blockY * 0.11 + 5.1, gz * 0.095 - 11.7, worldSeed ^ 0x85ebca6b);
  if (Math.abs(tA - 0.5) < 0.115 && Math.abs(tB - 0.5) < 0.125) {
    return true;
  }

  // 2) Large open "cheese" cavern halls in deeper strata (y <= surfaceTopBy - 8)
  if (depth >= 8) {
    const chamber = smoothNoise3D(gx * 0.075 - 4.2, blockY * 0.105, gz * 0.075 + 8.6, worldSeed ^ 0xc2b2ae35);
    const detail = smoothNoise3D(gx * 0.22 + 13.7, blockY * 0.26, gz * 0.22 - 9.2, worldSeed ^ 0x165667b1);
    if (chamber * 0.78 + detail * 0.22 > 0.6) {
      return true;
    }
  }

  // 3) Deep abandoned mine drift network connecting chambers horizontally
  const isMineLevel =
    (depth >= 17 && depth <= 20) ||
    (depth >= 34 && depth <= 37);
  if (isMineLevel) {
    const modX = Math.abs(gx) % 26;
    const modZ = Math.abs(gz) % 26;
    const mineNoise = smoothNoise3D(gx * 0.04, 1.5, gz * 0.04, worldSeed ^ 0x7f4a7c15);
    if (mineNoise > 0.42 && (modX <= 1 || modZ <= 1)) {
      return true;
    }
  }

  return false;
}

/**
 * Resolves the solid block kind at any world coordinate & layer (bx, blockY, bz).
 * Layer y <= 0 is always indestructible Bedrock; everything above y = 0 is solid & breakable.
 */
export function resolveTerrainBlockKind(params: {
  worldX: number;
  worldZ: number;
  blockY: number;
  surfaceTopBy: number;
  biome: BiomeId;
  locationMode: 'world' | 'interior' | 'cave' | 'dungeon';
  worldSeed: number;
  baseSurfaceY?: number;
  seaLevel?: number;
}): TerrainBlockKind {
  const { worldX, worldZ, blockY, surfaceTopBy, biome, locationMode, worldSeed } = params;
  if (blockY <= BEDROCK_Y) {
    return 'bedrock';
  }

  if (locationMode === 'interior') {
    return 'wood';
  }

  const roll = hashBlock3D(Math.round(worldX), blockY, Math.round(worldZ), worldSeed);

  if (locationMode === 'cave' || locationMode === 'dungeon') {
    if (blockY <= 35 && roll < 0.045) return 'mythril';
    if (roll < 0.03) return 'mythril';
    if (roll < 0.085) return 'crystal';
    if (roll < 0.16) return 'goldOre';
    if (roll < 0.3) return 'iron';
    if (roll < 0.46) return 'coal';
    return 'stone';
  }

  // Overworld surface & 150-200 layer deep subsurface strata
  const seaLevel = params.seaLevel ?? -1.35;
  const underwaterDepth = params.baseSurfaceY !== undefined ? seaLevel - params.baseSurfaceY : -1;
  const depthFromSurface = surfaceTopBy - blockY;
  if (depthFromSurface <= 0) {
    if (underwaterDepth > 0.05) {
      if (underwaterDepth >= 14) {
        return roll < 0.38 ? 'stone' : roll < 0.7 ? 'clay' : 'gravel';
      }
      if (underwaterDepth >= 6.5) {
        return roll < 0.4 ? 'gravel' : roll < 0.75 ? 'clay' : 'sand';
      }
      return roll < 0.45 ? 'sand' : roll < 0.78 ? 'gravel' : 'mud';
    }
    if (biome === 'obsidian' || surfaceTopBy >= SURFACE_BASE_DEPTH + 10) return 'stone';
    if (biome === 'desert') return 'sand';
    return 'grass';
  }

  if (depthFromSurface <= 4 && blockY >= 10) {
    if (underwaterDepth > 0.05) {
      return underwaterDepth >= 12 ? (roll < 0.5 ? 'stone' : 'clay') : roll < 0.55 ? 'gravel' : 'clay';
    }
    if (biome === 'obsidian' || surfaceTopBy >= SURFACE_BASE_DEPTH + 10) return 'stone';
    return 'dirt';
  }

  // Deep underground mineral seams scaled across y=1..168+ layers
  if (blockY <= 40 && roll < 0.045) return 'mythril';
  if (blockY <= 40 && roll < 0.095) return 'crystal';
  if (blockY <= 95 && roll < 0.055) return 'crystal';
  if (blockY <= 95 && roll < 0.125) return 'goldOre';
  if (roll < 0.04) return 'goldOre';
  if (roll < 0.22) return 'iron';
  if (roll < 0.36) return 'coal';
  return 'stone';
}

export function getTerrainBlockStats(kind: TerrainBlockKind): TerrainBlockStats {
  switch (kind) {
    case 'bedrock':
      return {
        kind,
        label: 'Bedrock (y = 0)',
        maxHits: Number.POSITIVE_INFINITY,
        breakable: false,
        colorHex: 0x1c1917,
      };
    case 'grass':
      return { kind, label: 'Grass Turf Block', maxHits: 2, breakable: true, colorHex: 0x4d7c0f };
    case 'dirt':
      return { kind, label: 'Packed Dirt Block', maxHits: 2, breakable: true, colorHex: 0x78502b };
    case 'sand':
      return { kind, label: 'Sand Bed Block', maxHits: 2, breakable: true, colorHex: 0xd6be8a };
    case 'gravel':
      return { kind, label: 'Sea Gravel Block', maxHits: 3, breakable: true, colorHex: 0x78716c };
    case 'clay':
      return { kind, label: 'Ocean Clay Block', maxHits: 3, breakable: true, colorHex: 0x64748b };
    case 'mud':
      return { kind, label: 'Riverbed Mud Block', maxHits: 2, breakable: true, colorHex: 0x5c4632 };
    case 'wood':
      return { kind, label: 'Timber Wood Block', maxHits: 3, breakable: true, colorHex: 0x854d0e };
    case 'stone':
      return { kind, label: 'Solid Stone Block', maxHits: 4, breakable: true, colorHex: 0x6b7280 };
    case 'coal':
      return { kind, label: 'Coal Seam Block', maxHits: 5, breakable: true, colorHex: 0x27272a };
    case 'iron':
      return { kind, label: 'Iron Ore Block', maxHits: 7, breakable: true, colorHex: 0x94a3b8 };
    case 'goldOre':
      return { kind, label: 'Gold Ore Block', maxHits: 9, breakable: true, colorHex: 0xeab308 };
    case 'crystal':
      return {
        kind,
        label: 'Mana Crystal Block',
        maxHits: 10,
        breakable: true,
        colorHex: 0x38bdf8,
        emissiveHex: 0x0284c7,
        emissiveIntensity: 0.35,
      };
    case 'mythril':
      return {
        kind,
        label: 'Mythril Ore Block',
        maxHits: 12,
        breakable: true,
        colorHex: 0x8b5cf6,
        emissiveHex: 0x6d28d9,
        emissiveIntensity: 0.38,
      };
    case 'torchBlock':
      return {
        kind,
        label: 'Torch Block',
        maxHits: 1,
        breakable: true,
        colorHex: 0xf59e0b,
        emissiveHex: 0xf97316,
        emissiveIntensity: 0.9,
      };
  }
}

export function computeBlockBreakDrops(
  kind: TerrainBlockKind,
  tier: PickaxeTier,
  roll: number,
): BlockBreakYield {
  const empty: BlockBreakYield = {
    stone: 0,
    coal: 0,
    iron: 0,
    goldOre: 0,
    crystal: 0,
    mythril: 0,
    wood: 0,
    herb: 0,
    grass: 0,
    dirt: 0,
    torchKit: 0,
    coins: 0,
    bonusTriggered: false,
  };

  if (kind === 'bedrock') {
    return empty;
  }

  if (kind === 'torchBlock') {
    return { ...empty, torchKit: 1 };
  }

  if (isOreBlockKind(kind)) {
    return {
      ...empty,
      ...computeOreHarvest(kind, tier, roll),
    };
  }

  const stats = getPickaxeStats(tier);
  const bonusTriggered = roll < stats.bonusChance;
  const extra = bonusTriggered ? 1 : 0;

  if (kind === 'wood') {
    return {
      ...empty,
      wood: 2 + extra,
      bonusTriggered,
    };
  }

  if (kind === 'dirt' || kind === 'sand' || kind === 'mud') {
    return {
      ...empty,
      dirt: 1 + extra,
      coins: bonusTriggered ? 1 : 0,
      bonusTriggered,
    };
  }

  if (kind === 'gravel' || kind === 'clay') {
    return {
      ...empty,
      stone: 1 + extra,
      dirt: 1,
      coins: bonusTriggered ? 1 : 0,
      bonusTriggered,
    };
  }

  // grass drops grass block + optional herb
  return {
    ...empty,
    grass: 1,
    dirt: extra,
    herb: bonusTriggered ? 1 : 0,
    coins: bonusTriggered ? 1 : 0,
    bonusTriggered,
  };
}
