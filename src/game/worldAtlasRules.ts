import type { BiomeId } from './types';
import { SEA_LEVEL } from './worldNoise';

export interface AtlasRoadSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfWidth: number;
}

export type CountryId =
  | 'harsania'
  | 'maris_reach'
  | 'sunscorch_sultanate'
  | 'frost_marches'
  | 'ironwall_march'
  | 'ashen_remnant'
  | 'jade_pavilion'
  | 'mistveil_sanctum'
  | 'aurelia_citadel'
  | 'skywatch_barony';

export interface CountryDef {
  id: CountryId;
  name: string;
  subtitle: string;
  accentHex: string;
  bannerColor: string;
  centerX: number;
  centerZ: number;
}

export const WORLD_COUNTRIES: ReadonlyArray<CountryDef> = [
  {
    id: 'harsania',
    name: 'Kingdom of Harsania',
    subtitle: 'Heartland Capital & Silverflow Valley',
    accentHex: '#34d399',
    bannerColor: 'emerald',
    centerX: 25,
    centerZ: -10,
  },
  {
    id: 'maris_reach',
    name: 'Maris Free Ports',
    subtitle: 'Coastal Harbors, Shoals & Sea Lanes',
    accentHex: '#38bdf8',
    bannerColor: 'sky',
    centerX: -340,
    centerZ: 85,
  },
  {
    id: 'sunscorch_sultanate',
    name: 'Sunscorch Sultanate',
    subtitle: 'Ochre Savannas, Dunes & Oasis Trade',
    accentHex: '#fbbf24',
    bannerColor: 'amber',
    centerX: 235,
    centerZ: 215,
  },
  {
    id: 'frost_marches',
    name: 'Frostpeak Marches',
    subtitle: 'Alpine Tundra, Passes & Ancient Shrines',
    accentHex: '#93c5fd',
    bannerColor: 'blue',
    centerX: -140,
    centerZ: -265,
  },
];

export const OUTER_KINGDOM_CELL_SIZE = 720;
export const INNER_REALM_RADIUS = 520;

export const OUTER_KINGDOMS: ReadonlyArray<CountryDef> = [
  {
    id: 'ironwall_march',
    name: 'Ironwall Border March',
    subtitle: 'Blackstone Bastions & Northern Garrison',
    accentHex: '#94a3b8',
    bannerColor: 'slate',
    centerX: 0,
    centerZ: -900,
  },
  {
    id: 'ashen_remnant',
    name: 'Ashen Crown Ruins',
    subtitle: 'Shattered Citadel & Fallen Runestones',
    accentHex: '#f87171',
    bannerColor: 'red',
    centerX: 900,
    centerZ: -360,
  },
  {
    id: 'jade_pavilion',
    name: 'Jade Cloud Sect',
    subtitle: 'Misty Courtyards & Martial Monasteries',
    accentHex: '#2dd4bf',
    bannerColor: 'teal',
    centerX: 900,
    centerZ: 540,
  },
  {
    id: 'mistveil_sanctum',
    name: 'Mistveil Sunken Sanctum',
    subtitle: 'Drowned Obelisks & Tidebound Shrines',
    accentHex: '#60a5fa',
    bannerColor: 'blue',
    centerX: -900,
    centerZ: 540,
  },
  {
    id: 'aurelia_citadel',
    name: 'Aurelia Free Citadel',
    subtitle: 'Gilded Merchant Spires & Grand Bazaars',
    accentHex: '#facc15',
    bannerColor: 'yellow',
    centerX: 180,
    centerZ: 960,
  },
  {
    id: 'skywatch_barony',
    name: 'Skywatch Frontier',
    subtitle: 'High Ridge Towers & Wind-Swept Keeps',
    accentHex: '#a78bfa',
    bannerColor: 'violet',
    centerX: -900,
    centerZ: -360,
  },
];

export const ALL_WORLD_COUNTRIES: ReadonlyArray<CountryDef> = [...WORLD_COUNTRIES, ...OUTER_KINGDOMS];

function hashMacroCoords(ix: number, iz: number, seed: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function resolveCountryAt(x: number, z: number, worldSeed = 0): CountryDef {
  // Deterministic outer macro-territories beyond the four starter realms (unbounded world)
  if (Math.hypot(x, z) > INNER_REALM_RADIUS) {
    const cellX = Math.floor(x / OUTER_KINGDOM_CELL_SIZE);
    const cellZ = Math.floor(z / OUTER_KINGDOM_CELL_SIZE);
    const idx = hashMacroCoords(cellX, cellZ, worldSeed) % OUTER_KINGDOMS.length;
    const template = OUTER_KINGDOMS[idx];
    return {
      ...template,
      centerX: (cellX + 0.5) * OUTER_KINGDOM_CELL_SIZE,
      centerZ: (cellZ + 0.5) * OUTER_KINGDOM_CELL_SIZE,
    };
  }
  // Deterministic regional territory bands anchored around each starter country's geographic core
  if (x < -190 && z > -140) {
    return WORLD_COUNTRIES[1]; // Maris Free Ports (west coast & ocean)
  }
  if (z < -155 || (x < -120 && z < -90)) {
    return WORLD_COUNTRIES[3]; // Frostpeak Marches (north/northwest highlands & tundra)
  }
  if ((x > 115 && z > 85) || (z > 195 && x > -60)) {
    return WORLD_COUNTRIES[2]; // Sunscorch Sultanate (southeast desert/savanna)
  }
  return WORLD_COUNTRIES[0]; // Kingdom of Harsania (heartland)
}

export type SettlementKind = 'capital' | 'town' | 'harbor' | 'hamlet' | 'outpost';

export interface WorldSettlementDef {
  id: string;
  name: string;
  kind: SettlementKind;
  countryId: CountryId;
  x: number;
  z: number;
  desc: string;
  waystoneName: string;
  fastTravelCost: number;
  isPort?: boolean;
  defaultUnlocked?: boolean;
}

export interface SeaLaneSpec {
  id: string;
  fromId: string;
  toId: string;
  waypoints: ReadonlyArray<{ x: number; z: number }>;
}

export type VesselKind = 'rowboat' | 'ship';
export type VesselClass = 'skiff' | 'sloop' | 'galleon';

export interface VesselState {
  id: string;
  kind: VesselKind;
  vesselClass?: VesselClass;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  pitch: number;
  roll: number;
  homeX: number;
  homeZ: number;
  dockX?: number;
  dockZ?: number;
  chunkKey?: string;
}

export interface VesselStepInput {
  vessel: VesselState;
  throttle: number; // -1..1
  steer: number; // -1..1
  boost: boolean;
  dt: number;
  elapsedSec: number;
  sampleWaterDepth: (x: number, z: number) => number;
  sampleOceanOrWater: (x: number, z: number) => boolean;
  /** Optional collider check (piers, seawalls, lighthouses, buildings). Return true when blocked. */
  isObstacleBlocked?: (x: number, z: number, radius: number) => boolean;
  /** Optional gentle provisions speed multiplier (0.78..1.0). Defaults to 1. */
  supplyFactor?: number;
}

export interface VesselStepResult {
  wakeIntensity: number;
  hitShore: boolean;
}

export const WAYSTONE_TRAVEL_COOLDOWN_SEC = 6;
export const WAYSTONE_DEFAULT_COST = 5;

export const EXTRA_SETTLEMENT_POS = {
  millbrook_hamlet: { x: -135, z: 72 },
  pinewatch_outpost: { x: -120, z: -185 },
  redcliff_village: { x: 185, z: 132 },
  saltwind_port: { x: -245, z: 36 },
  tidebreak_wharf: { x: -175, z: 225 },
} as const;

export const BASE_EXTRA_ROAD_SEGMENTS: ReadonlyArray<AtlasRoadSegment> = [
  // West trade trail from Capital West Gate -> Millbrook Hamlet -> Saltwind Harbor
  { x1: -48, z1: 0, x2: EXTRA_SETTLEMENT_POS.millbrook_hamlet.x, z2: EXTRA_SETTLEMENT_POS.millbrook_hamlet.z, halfWidth: 1.75 },
  {
    x1: EXTRA_SETTLEMENT_POS.millbrook_hamlet.x,
    z1: EXTRA_SETTLEMENT_POS.millbrook_hamlet.z,
    x2: EXTRA_SETTLEMENT_POS.saltwind_port.x,
    z2: EXTRA_SETTLEMENT_POS.saltwind_port.z,
    halfWidth: 1.65,
  },
  // South-west coastal trail linking Millbrook Hamlet -> Tidebreak Wharf
  {
    x1: EXTRA_SETTLEMENT_POS.millbrook_hamlet.x,
    z1: EXTRA_SETTLEMENT_POS.millbrook_hamlet.z,
    x2: EXTRA_SETTLEMENT_POS.tidebreak_wharf.x,
    z2: EXTRA_SETTLEMENT_POS.tidebreak_wharf.z,
    halfWidth: 1.55,
  },
  // Northern frontier trail from Highland Pasture -> Pinewatch Outpost -> Frostpeak Shrine
  { x1: 0, z1: -210, x2: EXTRA_SETTLEMENT_POS.pinewatch_outpost.x, z2: EXTRA_SETTLEMENT_POS.pinewatch_outpost.z, halfWidth: 1.65 },
  {
    x1: EXTRA_SETTLEMENT_POS.pinewatch_outpost.x,
    z1: EXTRA_SETTLEMENT_POS.pinewatch_outpost.z,
    x2: -260,
    z2: -340,
    halfWidth: 1.6,
  },
  // Southeastern road spur through Redcliff Village toward Sunscorch Oasis
  { x1: 98, z1: 16, x2: EXTRA_SETTLEMENT_POS.redcliff_village.x, z2: EXTRA_SETTLEMENT_POS.redcliff_village.z, halfWidth: 1.65 },
  {
    x1: EXTRA_SETTLEMENT_POS.redcliff_village.x,
    z1: EXTRA_SETTLEMENT_POS.redcliff_village.z,
    x2: 310,
    z2: 270,
    halfWidth: 1.65,
  },
];

export interface WaystoneNodeDef {
  id: string;
  name: string;
  regionName: string;
  countryId: CountryId;
  x: number;
  z: number;
  isPort: boolean;
  fastTravelCost: number;
  defaultUnlocked: boolean;
}

export function resolveBaseWaystones(): WaystoneNodeDef[] {
  return [
    {
      id: 'harsania',
      name: 'Harsania Square Waystone',
      regionName: 'Harsania Capital',
      countryId: 'harsania',
      x: -6.4,
      z: -3.4,
      isPort: false,
      fastTravelCost: 0,
      defaultUnlocked: true,
    },
    {
      id: 'riverford',
      name: 'Riverford Crossing Shrine',
      regionName: 'Riverford Market Town',
      countryId: 'harsania',
      x: 92,
      z: 10,
      isPort: true,
      fastTravelCost: WAYSTONE_DEFAULT_COST,
      defaultUnlocked: false,
    },
    {
      id: 'pasture',
      name: 'Highland Pasture Waystone',
      regionName: 'Northern Highland Pasture',
      countryId: 'frost_marches',
      x: 6,
      z: -206,
      isPort: false,
      fastTravelCost: WAYSTONE_DEFAULT_COST,
      defaultUnlocked: false,
    },
    {
      id: 'millbrook_hamlet',
      name: 'Millbrook Farmstead Shrine',
      regionName: 'Millbrook Hamlet',
      countryId: 'harsania',
      x: EXTRA_SETTLEMENT_POS.millbrook_hamlet.x + 6,
      z: EXTRA_SETTLEMENT_POS.millbrook_hamlet.z + 4,
      isPort: false,
      fastTravelCost: WAYSTONE_DEFAULT_COST,
      defaultUnlocked: false,
    },
    {
      id: 'pinewatch_outpost',
      name: 'Pinewatch Frontier Stone',
      regionName: 'Pinewatch Outpost',
      countryId: 'frost_marches',
      x: EXTRA_SETTLEMENT_POS.pinewatch_outpost.x + 5,
      z: EXTRA_SETTLEMENT_POS.pinewatch_outpost.z + 5,
      isPort: false,
      fastTravelCost: WAYSTONE_DEFAULT_COST,
      defaultUnlocked: false,
    },
    {
      id: 'redcliff_village',
      name: 'Redcliff Caravanserai Stone',
      regionName: 'Redcliff Village',
      countryId: 'sunscorch_sultanate',
      x: EXTRA_SETTLEMENT_POS.redcliff_village.x - 5,
      z: EXTRA_SETTLEMENT_POS.redcliff_village.z - 5,
      isPort: false,
      fastTravelCost: WAYSTONE_DEFAULT_COST,
      defaultUnlocked: false,
    },
    {
      id: 'saltwind_port',
      name: 'Saltwind Harbor Beacon',
      regionName: 'Saltwind Harbor',
      countryId: 'maris_reach',
      x: EXTRA_SETTLEMENT_POS.saltwind_port.x,
      z: EXTRA_SETTLEMENT_POS.saltwind_port.z,
      isPort: true,
      fastTravelCost: WAYSTONE_DEFAULT_COST,
      defaultUnlocked: false,
    },
    {
      id: 'tidebreak_wharf',
      name: 'Tidebreak Wharf Beacon',
      regionName: 'Tidebreak Wharf',
      countryId: 'maris_reach',
      x: EXTRA_SETTLEMENT_POS.tidebreak_wharf.x,
      z: EXTRA_SETTLEMENT_POS.tidebreak_wharf.z,
      isPort: true,
      fastTravelCost: WAYSTONE_DEFAULT_COST,
      defaultUnlocked: false,
    },
    {
      id: 'sovyong',
      name: 'Sovyong Pass Waystone',
      regionName: 'Sovyong Ambush Pass',
      countryId: 'harsania',
      x: 238,
      z: -138,
      isPort: false,
      fastTravelCost: WAYSTONE_DEFAULT_COST,
      defaultUnlocked: false,
    },
    {
      id: 'oasis',
      name: 'Sunscorch Oasis Shrine',
      regionName: 'Sunscorch Oasis City',
      countryId: 'sunscorch_sultanate',
      x: 302,
      z: 262,
      isPort: false,
      fastTravelCost: WAYSTONE_DEFAULT_COST,
      defaultUnlocked: false,
    },
    {
      id: 'frostpeak',
      name: 'Frostpeak Summit Shrine',
      regionName: 'Frostpeak Tundra',
      countryId: 'frost_marches',
      x: -252,
      z: -332,
      isPort: false,
      fastTravelCost: WAYSTONE_DEFAULT_COST,
      defaultUnlocked: false,
    },
    {
      id: 'catacombs',
      name: 'Obsidian Watch Waystone',
      regionName: 'Iron Hand Catacombs',
      countryId: 'maris_reach',
      x: -246,
      z: 204,
      isPort: false,
      fastTravelCost: WAYSTONE_DEFAULT_COST,
      defaultUnlocked: false,
    },
  ];
}

export const EXTRA_SETTLEMENTS: ReadonlyArray<WorldSettlementDef> = [
  {
    id: 'millbrook_hamlet',
    name: 'Millbrook Hamlet',
    kind: 'hamlet',
    countryId: 'harsania',
    x: EXTRA_SETTLEMENT_POS.millbrook_hamlet.x,
    z: EXTRA_SETTLEMENT_POS.millbrook_hamlet.z,
    desc: 'Inland farming hamlet with timber cottages, grain fields, and a crossroads mill.',
    waystoneName: 'Millbrook Farmstead Shrine',
    fastTravelCost: WAYSTONE_DEFAULT_COST,
  },
  {
    id: 'pinewatch_outpost',
    name: 'Pinewatch Outpost',
    kind: 'outpost',
    countryId: 'frost_marches',
    x: EXTRA_SETTLEMENT_POS.pinewatch_outpost.x,
    z: EXTRA_SETTLEMENT_POS.pinewatch_outpost.z,
    desc: 'Northern timber watchpost guarding the cold mountain road into Frostpeak Tundra.',
    waystoneName: 'Pinewatch Frontier Stone',
    fastTravelCost: WAYSTONE_DEFAULT_COST,
  },
  {
    id: 'redcliff_village',
    name: 'Redcliff Village',
    kind: 'town',
    countryId: 'sunscorch_sultanate',
    x: EXTRA_SETTLEMENT_POS.redcliff_village.x,
    z: EXTRA_SETTLEMENT_POS.redcliff_village.z,
    desc: 'Ochre-walled trade village linking Silverflow Valley with Sunscorch Oasis.',
    waystoneName: 'Redcliff Caravanserai Stone',
    fastTravelCost: WAYSTONE_DEFAULT_COST,
  },
  {
    id: 'saltwind_port',
    name: 'Saltwind Harbor',
    kind: 'harbor',
    countryId: 'maris_reach',
    x: EXTRA_SETTLEMENT_POS.saltwind_port.x,
    z: EXTRA_SETTLEMENT_POS.saltwind_port.z,
    desc: 'Coastal fishing village and timber dockyard with anchored galleons heading into the western sea.',
    waystoneName: 'Saltwind Harbor Beacon',
    fastTravelCost: WAYSTONE_DEFAULT_COST,
    isPort: true,
  },
  {
    id: 'tidebreak_wharf',
    name: 'Tidebreak Wharf',
    kind: 'harbor',
    countryId: 'maris_reach',
    x: EXTRA_SETTLEMENT_POS.tidebreak_wharf.x,
    z: EXTRA_SETTLEMENT_POS.tidebreak_wharf.z,
    desc: 'Southern harbor outpost linking coastal sea lanes with the Obsidian borderlands.',
    waystoneName: 'Tidebreak Wharf Beacon',
    fastTravelCost: WAYSTONE_DEFAULT_COST,
    isPort: true,
  },
];

export const SEA_LANES: ReadonlyArray<SeaLaneSpec> = [
  {
    id: 'lane_saltwind_coral',
    fromId: 'saltwind_port',
    toId: 'coral_coast',
    waypoints: [
      { x: EXTRA_SETTLEMENT_POS.saltwind_port.x - 18, z: EXTRA_SETTLEMENT_POS.saltwind_port.z + 4 },
      { x: -340, z: 52 },
      { x: -430, z: 60 },
    ],
  },
  {
    id: 'lane_coral_deep',
    fromId: 'coral_coast',
    toId: 'deep_ocean',
    waypoints: [
      { x: -430, z: 60 },
      { x: -535, z: 92 },
      { x: -640, z: 120 },
    ],
  },
  {
    id: 'lane_saltwind_tidebreak',
    fromId: 'saltwind_port',
    toId: 'tidebreak_wharf',
    waypoints: [
      { x: EXTRA_SETTLEMENT_POS.saltwind_port.x - 24, z: EXTRA_SETTLEMENT_POS.saltwind_port.z + 20 },
      { x: -315, z: 145 },
      { x: -255, z: 220 },
      { x: EXTRA_SETTLEMENT_POS.tidebreak_wharf.x - 14, z: EXTRA_SETTLEMENT_POS.tidebreak_wharf.z + 8 },
    ],
  },
];

/**
 * Multi-point hull draft + obstacle footprint check so vessels never clip
 * into shallow shorelines, reefs, piers, seawalls, or harbor structures.
 */
export function canOccupyWaterPosition(
  cx: number,
  cz: number,
  yaw: number,
  isShip: boolean,
  minSafeDepth: number,
  sampleWaterDepth: (x: number, z: number) => number,
  sampleOceanOrWater: (x: number, z: number) => boolean,
  isObstacleBlocked?: (x: number, z: number, radius: number) => boolean,
): boolean {
  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  const halfLen = isShip ? 4.8 : 2.1;
  const halfBeam = isShip ? 1.95 : 0.95;
  const obstacleRadius = isShip ? 1.1 : 0.65;

  const probes: ReadonlyArray<[number, number]> = isShip
    ? [
        [cx, cz],
        [cx + fwdX * halfLen, cz + fwdZ * halfLen], // bow
        [cx - fwdX * halfLen, cz - fwdZ * halfLen], // stern
        [cx + rightX * halfBeam, cz + rightZ * halfBeam], // starboard beam
        [cx - rightX * halfBeam, cz - rightZ * halfBeam], // port beam
        [cx + fwdX * halfLen * 0.62 + rightX * halfBeam * 0.85, cz + fwdZ * halfLen * 0.62 + rightZ * halfBeam * 0.85],
        [cx + fwdX * halfLen * 0.62 - rightX * halfBeam * 0.85, cz + fwdZ * halfLen * 0.62 - rightZ * halfBeam * 0.85],
        [cx - fwdX * halfLen * 0.62 + rightX * halfBeam * 0.85, cz - fwdZ * halfLen * 0.62 + rightZ * halfBeam * 0.85],
        [cx - fwdX * halfLen * 0.62 - rightX * halfBeam * 0.85, cz - fwdZ * halfLen * 0.62 - rightZ * halfBeam * 0.85],
      ]
    : [
        [cx, cz],
        [cx + fwdX * halfLen, cz + fwdZ * halfLen],
        [cx - fwdX * halfLen, cz - fwdZ * halfLen],
        [cx + rightX * halfBeam, cz + rightZ * halfBeam],
        [cx - rightX * halfBeam, cz - rightZ * halfBeam],
      ];

  for (let i = 0; i < probes.length; i++) {
    const px = probes[i][0];
    const pz = probes[i][1];
    if (!sampleOceanOrWater(px, pz) || sampleWaterDepth(px, pz) < minSafeDepth) {
      return false;
    }
    if (isObstacleBlocked && isObstacleBlocked(px, pz, obstacleRadius)) {
      return false;
    }
  }
  return true;
}

/**
 * Pure maritime simulation for dockable rowboats and anchored coastal ships.
 * Guarantees vessels remain grounded at SEA_LEVEL, bob gently with waves,
 * never clip inland into shallow reefs/land or docks, slide smoothly along obstacles, and never sink.
 */
export function stepBoatPhysics(input: VesselStepInput): VesselStepResult {
  const { vessel, throttle, steer, boost, elapsedSec, sampleWaterDepth, sampleOceanOrWater, isObstacleBlocked } = input;
  const dt = Math.min(Math.max(0, input.dt), 0.05);
  const vClass: VesselClass = vessel.vesselClass ?? (vessel.kind === 'ship' ? 'sloop' : 'skiff');
  const isShip = vClass !== 'skiff';
  const isGalleon = vClass === 'galleon';
  const supplyMult = Math.max(0.75, Math.min(1.0, input.supplyFactor ?? 1));
  const maxFwd = (isGalleon
    ? boost
      ? 13.8
      : 9.6
    : isShip
      ? boost
        ? 15.2
        : 10.8
      : boost
        ? 10.6
        : 7.6) * supplyMult;
  const maxRev = isGalleon ? -3.0 : isShip ? -3.6 : -3.0;
  const accel = (isGalleon ? 4.4 : isShip ? 5.6 : 7.4) * supplyMult;
  const drag = isGalleon ? 0.92 : isShip ? 1.08 : 1.5;
  const turnRate = isGalleon ? 0.72 : isShip ? 0.96 : 1.65;
  const minSafeDepth = isGalleon ? 2.15 : isShip ? 1.85 : 0.52;

  if (Math.abs(throttle) > 0.02) {
    vessel.speed += throttle * accel * dt;
  } else {
    vessel.speed *= Math.exp(-drag * dt);
    if (Math.abs(vessel.speed) < 0.03) vessel.speed = 0;
  }
  vessel.speed = Math.max(maxRev, Math.min(maxFwd, vessel.speed));

  const speedTurnScale = 0.52 + 0.48 * Math.min(1, Math.abs(vessel.speed) / Math.max(1, maxFwd * 0.6));
  const revFlip = vessel.speed < -0.25 ? -1 : 1;
  const prevYaw = vessel.yaw;
  const nextYaw = vessel.yaw + steer * turnRate * speedTurnScale * revFlip * dt;
  // Prevent rotating bow/stern straight into a pier or seawall while stationary/close
  if (
    Math.abs(steer) <= 0.01 ||
    !isObstacleBlocked ||
    canOccupyWaterPosition(
      vessel.x,
      vessel.z,
      nextYaw,
      isShip,
      minSafeDepth * 0.85,
      sampleWaterDepth,
      sampleOceanOrWater,
      isObstacleBlocked,
    )
  ) {
    vessel.yaw = nextYaw;
  } else {
    vessel.yaw = prevYaw;
  }

  const fwdX = -Math.sin(vessel.yaw);
  const fwdZ = -Math.cos(vessel.yaw);

  let hitShore = false;
  if (Math.abs(vessel.speed) > 0.01) {
    const moveStep = vessel.speed * dt;
    const dx = fwdX * moveStep;
    const dz = fwdZ * moveStep;
    const nextX = vessel.x + dx;
    const nextZ = vessel.z + dz;

    if (
      canOccupyWaterPosition(
        nextX,
        nextZ,
        vessel.yaw,
        isShip,
        minSafeDepth,
        sampleWaterDepth,
        sampleOceanOrWater,
        isObstacleBlocked,
      )
    ) {
      vessel.x = nextX;
      vessel.z = nextZ;
    } else {
      // Smooth sliding deflection along X or Z before bouncing gently
      hitShore = true;
      const slideX =
        Math.abs(dx) > 0.0005 &&
        canOccupyWaterPosition(
          vessel.x + dx,
          vessel.z,
          vessel.yaw,
          isShip,
          minSafeDepth,
          sampleWaterDepth,
          sampleOceanOrWater,
          isObstacleBlocked,
        );
      const slideZ =
        !slideX &&
        Math.abs(dz) > 0.0005 &&
        canOccupyWaterPosition(
          vessel.x,
          vessel.z + dz,
          vessel.yaw,
          isShip,
          minSafeDepth,
          sampleWaterDepth,
          sampleOceanOrWater,
          isObstacleBlocked,
        );
      if (slideX) {
        vessel.x += dx * 0.85;
        vessel.speed *= 0.82;
      } else if (slideZ) {
        vessel.z += dz * 0.85;
        vessel.speed *= 0.82;
      } else {
        vessel.speed *= -0.22;
        if (Math.abs(vessel.speed) < 0.16) vessel.speed = 0;
      }
    }
  }

  // Gentle multi-harmonic wave bob, pitch & roll strictly around SEA_LEVEL (never sinks, zero jitter)
  const waveFreq = isGalleon ? 0.95 : isShip ? 1.15 : 1.65;
  const phase = vessel.homeX * 0.07 + vessel.homeZ * 0.05;
  const bobAmp = isGalleon ? 0.16 : isShip ? 0.14 : 0.085;
  vessel.y =
    SEA_LEVEL +
    (isGalleon ? 0.34 : isShip ? 0.25 : 0.08) +
    Math.sin(elapsedSec * waveFreq + phase) * bobAmp +
    Math.cos(elapsedSec * waveFreq * 0.62 + phase * 1.4) * bobAmp * 0.38;
  const speedRatio = Math.min(1, Math.abs(vessel.speed) / maxFwd);
  const targetPitch =
    Math.sin(elapsedSec * waveFreq * 0.86 + phase) * (isGalleon ? 0.024 : isShip ? 0.032 : 0.044) -
    throttle * speedRatio * (isGalleon ? 0.018 : isShip ? 0.028 : 0.048);
  const targetRoll =
    Math.cos(elapsedSec * waveFreq * 1.08 + phase * 0.8) * (isGalleon ? 0.032 : isShip ? 0.042 : 0.062) -
    steer * speedRatio * (isGalleon ? 0.04 : isShip ? 0.062 : 0.09);
  const settle = 1 - Math.exp(-7.5 * Math.max(0.001, dt));
  vessel.pitch += (targetPitch - vessel.pitch) * settle;
  vessel.roll += (targetRoll - vessel.roll) * settle;

  return {
    wakeIntensity: Math.min(1, Math.abs(vessel.speed) / Math.max(1, maxFwd * 0.72)),
    hitShore,
  };
}

/**
 * Finds the nearest safe navigable water position for spawning/nudging a vessel
 * so no harbor, river, coastal, or summoned hull ever initializes trapped on land or piers.
 */
export function resolveSafeVesselSpawnPoint(params: {
  x: number;
  z: number;
  yaw: number;
  kind: VesselKind;
  vesselClass?: VesselClass;
  sampleWaterDepth: (x: number, z: number) => number;
  sampleOceanOrWater: (x: number, z: number) => boolean;
  isObstacleBlocked?: (x: number, z: number, radius: number) => boolean;
  maxRadius?: number;
}): { x: number; z: number; nudged: boolean } {
  const { x, z, yaw, kind, sampleWaterDepth, sampleOceanOrWater, isObstacleBlocked } = params;
  const vClass: VesselClass = params.vesselClass ?? (kind === 'ship' ? 'sloop' : 'skiff');
  const isShip = vClass !== 'skiff';
  const minDepth = vClass === 'galleon' ? 2.15 : isShip ? 1.85 : 0.52;
  const maxR = params.maxRadius ?? 42;

  if (canOccupyWaterPosition(x, z, yaw, isShip, minDepth, sampleWaterDepth, sampleOceanOrWater, isObstacleBlocked)) {
    return { x, z, nudged: false };
  }

  for (let r = 2.5; r <= maxR; r += 2.5) {
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const cx = x + Math.cos(ang) * r;
      const cz = z + Math.sin(ang) * r;
      if (canOccupyWaterPosition(cx, cz, yaw, isShip, minDepth, sampleWaterDepth, sampleOceanOrWater, isObstacleBlocked)) {
        return { x: cx, z: cz, nudged: true };
      }
    }
  }
  // Relaxed depth pass for narrow river channels (keeps river boats operable)
  if (!isShip) {
    for (let r = 1.5; r <= 18; r += 1.5) {
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const cx = x + Math.cos(ang) * r;
        const cz = z + Math.sin(ang) * r;
        if (sampleOceanOrWater(cx, cz) && sampleWaterDepth(cx, cz) >= 0.42 && (!isObstacleBlocked || !isObstacleBlocked(cx, cz, 0.7))) {
          return { x: cx, z: cz, nudged: true };
        }
      }
    }
  }
  return { x, z, nudged: false };
}

/**
 * Unsticks a vessel wedged on a sandbar, riverbank, or pier by nudging it to the nearest
 * clear water position (falling back to home berth if totally surrounded).
 */
export function recoverStuckVessel(
  vessel: VesselState,
  sampleWaterDepth: (x: number, z: number) => number,
  sampleOceanOrWater: (x: number, z: number) => boolean,
  isObstacleBlocked?: (x: number, z: number, radius: number) => boolean,
): { recovered: boolean; usedHomeBerth: boolean } {
  const safe = resolveSafeVesselSpawnPoint({
    x: vessel.x,
    z: vessel.z,
    yaw: vessel.yaw,
    kind: vessel.kind,
    vesselClass: vessel.vesselClass,
    sampleWaterDepth,
    sampleOceanOrWater,
    isObstacleBlocked,
    maxRadius: 28,
  });
  if (safe.nudged) {
    vessel.x = safe.x;
    vessel.z = safe.z;
    vessel.speed = 0;
    return { recovered: true, usedHomeBerth: false };
  }
  if (Math.hypot(vessel.homeX - vessel.x, vessel.homeZ - vessel.z) > 1.5) {
    const homeSafe = resolveSafeVesselSpawnPoint({
      x: vessel.homeX,
      z: vessel.homeZ,
      yaw: vessel.yaw,
      kind: vessel.kind,
      vesselClass: vessel.vesselClass,
      sampleWaterDepth,
      sampleOceanOrWater,
      isObstacleBlocked,
      maxRadius: 20,
    });
    vessel.x = homeSafe.x;
    vessel.z = homeSafe.z;
    vessel.speed = 0;
    return { recovered: true, usedHomeBerth: true };
  }
  return { recovered: false, usedHomeBerth: false };
}

/**
 * Explicit world-space seat transform matching oarsman bench (skiff) or helm deck (sloop/galleon),
 * rotated by vessel yaw/pitch/roll so the character never floats or clips through rails.
 */
export function computeVesselSeatWorldPos(
  vessel: VesselState,
  customLocal?: { x: number; y: number; z: number },
): { x: number; y: number; z: number; yaw: number } {
  const vClass: VesselClass = vessel.vesselClass ?? (vessel.kind === 'ship' ? 'sloop' : 'skiff');
  const local =
    customLocal ??
    (vClass === 'galleon'
      ? { x: 0, y: 2.87, z: 3.18 }
      : vClass === 'sloop'
        ? { x: 0, y: 2.66, z: 3.05 }
        : { x: 0, y: 0.44, z: 0.30 });

  // Apply vessel pitch (X), yaw (Y), roll (Z) matching Three.js Euler order XYZ approximation
  const cosP = Math.cos(vessel.pitch);
  const sinP = Math.sin(vessel.pitch);
  const cosR = Math.cos(vessel.roll);
  const sinR = Math.sin(vessel.roll);
  const cosY = Math.cos(vessel.yaw);
  const sinY = Math.sin(vessel.yaw);

  // Rotate around Z (roll) then X (pitch) then Y (yaw)
  const rx = local.x * cosR - local.y * sinR;
  const ry0 = local.x * sinR + local.y * cosR;
  const ry = ry0 * cosP - local.z * sinP;
  const rz = ry0 * sinP + local.z * cosP;

  return {
    x: vessel.x + rx * cosY + rz * sinY,
    y: vessel.y + ry,
    z: vessel.z - rx * sinY + rz * cosY,
    yaw: vessel.yaw + Math.PI,
  };
}

/**
 * Pure camera framing parameters while helm-mounted, giving Wind Waker-inspired pullback,
 * speed FOV kick, and gentle damped horizon tilt without clipping into sails/masts.
 */
export function computeBoatCameraTarget(
  vesselClass: VesselClass,
  speed: number,
  steerInput: number,
): { camDist: number; lookHeight: number; fovBoost: number; horizonRoll: number } {
  const maxRef = vesselClass === 'galleon' ? 13.8 : vesselClass === 'sloop' ? 15.2 : 10.6;
  const spdNorm = Math.min(1, Math.abs(speed) / maxRef);
  const baseDist = vesselClass === 'galleon' ? 23.0 : vesselClass === 'sloop' ? 19.4 : 11.6;
  const lookHeight = vesselClass === 'galleon' ? 2.6 : vesselClass === 'sloop' ? 2.2 : 1.55;
  return {
    camDist: baseDist + spdNorm * (vesselClass === 'skiff' ? 1.8 : 3.2),
    lookHeight,
    fovBoost: spdNorm * (vesselClass === 'skiff' ? 4.5 : 5.8),
    horizonRoll: Math.max(-0.032, Math.min(0.032, -steerInput * spdNorm * 0.028)),
  };
}

export function canAffordFastTravel(
  node: WaystoneNodeDef,
  unlockedIds: ReadonlySet<string>,
  coins: number,
  cooldownRemainingSec: number,
): { allowed: boolean; reason?: string } {
  if (!unlockedIds.has(node.id) && !node.defaultUnlocked) {
    return { allowed: false, reason: 'Discover and attune this shrine first.' };
  }
  if (cooldownRemainingSec > 0.05) {
    return { allowed: false, reason: `Waystone recharging (${Math.ceil(cooldownRemainingSec)}s).` };
  }
  if (node.fastTravelCost > 0 && coins < node.fastTravelCost) {
    return { allowed: false, reason: `Requires ${node.fastTravelCost} coins.` };
  }
  return { allowed: true };
}

export function findSafeDisembarkSpot(
  vesselX: number,
  vesselZ: number,
  vesselYaw: number,
  sampleWaterDepth: (x: number, z: number) => number,
  maxRadius = 9,
): { x: number; z: number; inWater: boolean } {
  const rightX = Math.cos(vesselYaw);
  const rightZ = -Math.sin(vesselYaw);
  // Prefer dry shore within reach first (left/right sides, then radial rings)
  for (let r = 2.6; r <= maxRadius; r += 1.6) {
    for (const side of [1, -1, 0]) {
      const candX = vesselX + rightX * side * r;
      const candZ = vesselZ + rightZ * side * r;
      if (sampleWaterDepth(candX, candZ) <= 0.12) {
        return { x: candX, z: candZ, inWater: false };
      }
    }
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      const candX = vesselX + Math.cos(ang) * r;
      const candZ = vesselZ + Math.sin(ang) * r;
      if (sampleWaterDepth(candX, candZ) <= 0.12) {
        return { x: candX, z: candZ, inWater: false };
      }
    }
  }
  // Open sea fallback: swim cleanly beside the hull
  return {
    x: vesselX + rightX * 3.4,
    z: vesselZ + rightZ * 3.4,
    inWater: true,
  };
}

// ============================================================================
// Floating-Origin Precision Guard (Unbounded Exploration)
// ============================================================================

export const FLOATING_ORIGIN_THRESHOLD = 2048;

/**
 * Computes a chunk-aligned floating-origin shift when the player drifts far
 * from the active render origin, keeping float32 GPU math jitter-free while
 * canonical simulation & save coordinates stay in JS float64.
 */
export function computeFloatingOriginShift(
  playerX: number,
  playerZ: number,
  currentOriginX: number,
  currentOriginZ: number,
  chunkSize: number,
  threshold = FLOATING_ORIGIN_THRESHOLD,
): { originX: number; originZ: number; shifted: boolean } {
  if (
    Math.abs(playerX - currentOriginX) <= threshold &&
    Math.abs(playerZ - currentOriginZ) <= threshold
  ) {
    return { originX: currentOriginX, originZ: currentOriginZ, shifted: false };
  }
  const safeChunk = Math.max(1, chunkSize);
  const originX = Math.round(playerX / safeChunk) * safeChunk || 0;
  const originZ = Math.round(playerZ / safeChunk) * safeChunk || 0;
  return {
    originX,
    originZ,
    shifted: originX !== currentOriginX || originZ !== currentOriginZ,
  };
}

// ============================================================================
// Seeded Outer-Realm Landmarks (Anime/Manhwa-Inspired Kingdoms & Ruins)
// ============================================================================

export type LandmarkKind =
  | 'border_fortress'
  | 'ancient_ruin'
  | 'sect_courtyard'
  | 'sunken_shrine'
  | 'merchant_citadel'
  | 'watchtower_keep';

export interface ChunkLandmarkSpec {
  id: string;
  kind: LandmarkKind;
  name: string;
  countryId: CountryId;
  x: number;
  z: number;
  yaw: number;
  halfWidth: number;
  halfDepth: number;
  accentHex: string;
}

const LANDMARK_NAMES: Readonly<Record<LandmarkKind, string>> = {
  border_fortress: 'Ironwall Bastion',
  ancient_ruin: 'Ashen Crown Ruin',
  sect_courtyard: 'Jade Cloud Courtyard',
  sunken_shrine: 'Mistveil Shrine',
  merchant_citadel: 'Aurelia Citadel Hall',
  watchtower_keep: 'Skywatch Keep',
};

const LANDMARK_FOOTPRINTS: Readonly<Record<LandmarkKind, { hw: number; hd: number }>> = {
  border_fortress: { hw: 6.4, hd: 6.4 },
  ancient_ruin: { hw: 5.5, hd: 5.5 },
  sect_courtyard: { hw: 6.0, hd: 5.6 },
  sunken_shrine: { hw: 4.8, hd: 4.8 },
  merchant_citadel: { hw: 6.2, hd: 5.8 },
  watchtower_keep: { hw: 3.6, hd: 3.6 },
};

function landmarkKindForBiomeAndCountry(
  biome: BiomeId,
  countryId: CountryId,
  roll: number,
): LandmarkKind {
  if (biome === 'cherry_blossom' || biome === 'jungle' || countryId === 'jade_pavilion') {
    return roll < 0.72 ? 'sect_courtyard' : 'sunken_shrine';
  }
  if (biome === 'desert' || biome === 'savanna' || countryId === 'aurelia_citadel') {
    return roll < 0.65 ? 'merchant_citadel' : 'ancient_ruin';
  }
  if (biome === 'obsidian' || countryId === 'ashen_remnant') {
    return roll < 0.65 ? 'ancient_ruin' : 'border_fortress';
  }
  if (biome === 'tundra' || countryId === 'ironwall_march') {
    return roll < 0.62 ? 'border_fortress' : 'watchtower_keep';
  }
  if (countryId === 'mistveil_sanctum') return 'sunken_shrine';
  if (countryId === 'skywatch_barony') return 'watchtower_keep';
  const pool: LandmarkKind[] = [
    'border_fortress',
    'ancient_ruin',
    'sect_courtyard',
    'sunken_shrine',
    'merchant_citadel',
    'watchtower_keep',
  ];
  return pool[Math.floor(roll * pool.length) % pool.length];
}

export function resolveChunkLandmark(
  cx: number,
  cz: number,
  worldSeed: number,
  biome: BiomeId,
  waterFactor: number,
  chunkSize = 80,
): ChunkLandmarkSpec | null {
  if (Math.hypot(cx, cz) < 3) return null;
  if (waterFactor > 0.14) return null;
  const h = hashMacroCoords(cx, cz, worldSeed ^ 0x51a7c3);
  const chance = (h & 0xffff) / 0xffff;
  if (chance > 0.22) return null;

  const h2 = hashMacroCoords(cx + 17, cz - 31, worldSeed ^ 0x2f9b11);
  const ox = (((h2 & 0xff) / 255) - 0.5) * (chunkSize * 0.42);
  const oz = ((((h2 >>> 8) & 0xff) / 255) - 0.5) * (chunkSize * 0.42);
  const yaw = (((h2 >>> 16) & 0x3) * Math.PI) / 2;
  const x = cx * chunkSize + ox;
  const z = cz * chunkSize + oz;
  const country = resolveCountryAt(x, z, worldSeed);
  const kind = landmarkKindForBiomeAndCountry(biome, country.id, ((h2 >>> 18) & 0xff) / 255);
  const fp = LANDMARK_FOOTPRINTS[kind];
  return {
    id: `lm_${cx}_${cz}`,
    kind,
    name: LANDMARK_NAMES[kind],
    countryId: country.id,
    x,
    z,
    yaw,
    halfWidth: fp.hw,
    halfDepth: fp.hd,
    accentHex: country.accentHex,
  };
}

// ============================================================================
// Anime/Manhwa-Inspired Fantasy Creatures & Telegraphed Field Bosses
// ============================================================================

export type FantasyCreatureKind =
  | 'mana_wisp'
  | 'rune_guardian'
  | 'shadow_stalker'
  | 'horned_dire_beast';

export const MAX_ACTIVE_FANTASY_CREATURES = 14;
export const MAX_ACTIVE_FIELD_BOSSES = 2;

export interface FantasyCreatureStats {
  label: string;
  maxHp: number;
  damage: number;
  moveSpeed: number;
  aggroRange: number;
  attackRange: number;
  telegraphRadius: number;
  windupSec: number;
  cooldownSec: number;
  xpReward: number;
  coinReward: number;
  dropItem: 'iron' | 'tonic' | 'signet' | 'berry';
  barHeight: number;
  accentHex: string;
}

export const FANTASY_CREATURE_STATS: Readonly<Record<FantasyCreatureKind, FantasyCreatureStats>> = {
  mana_wisp: {
    label: 'Mana Wisp',
    maxHp: 38,
    damage: 7,
    moveSpeed: 3.1,
    aggroRange: 14,
    attackRange: 6.2,
    telegraphRadius: 2.3,
    windupSec: 0.72,
    cooldownSec: 2.1,
    xpReward: 24,
    coinReward: 9,
    dropItem: 'tonic',
    barHeight: 2.15,
    accentHex: '#38bdf8',
  },
  rune_guardian: {
    label: 'Rune Guardian',
    maxHp: 78,
    damage: 12,
    moveSpeed: 2.4,
    aggroRange: 16,
    attackRange: 3.4,
    telegraphRadius: 3.1,
    windupSec: 0.92,
    cooldownSec: 2.4,
    xpReward: 42,
    coinReward: 16,
    dropItem: 'iron',
    barHeight: 2.85,
    accentHex: '#2dd4bf',
  },
  shadow_stalker: {
    label: 'Shadow Stalker',
    maxHp: 56,
    damage: 11,
    moveSpeed: 4.5,
    aggroRange: 19,
    attackRange: 2.9,
    telegraphRadius: 2.5,
    windupSec: 0.64,
    cooldownSec: 1.75,
    xpReward: 36,
    coinReward: 13,
    dropItem: 'signet',
    barHeight: 2.05,
    accentHex: '#a78bfa',
  },
  horned_dire_beast: {
    label: 'Horned Dire-Beast',
    maxHp: 96,
    damage: 15,
    moveSpeed: 3.6,
    aggroRange: 18,
    attackRange: 3.8,
    telegraphRadius: 3.4,
    windupSec: 0.88,
    cooldownSec: 2.25,
    xpReward: 52,
    coinReward: 20,
    dropItem: 'berry',
    barHeight: 2.75,
    accentHex: '#fbbf24',
  },
};

export interface ChunkFantasySpawnSpec {
  id: string;
  kind: FantasyCreatureKind;
  isBoss: boolean;
  label: string;
  x: number;
  z: number;
  yaw: number;
  maxHp: number;
  damage: number;
  xpReward: number;
  coinReward: number;
  dropItem: 'iron' | 'tonic' | 'signet' | 'berry';
  barHeight: number;
}

const FIELD_BOSS_TITLES: Readonly<Record<FantasyCreatureKind, string>> = {
  mana_wisp: 'Astral Sovereign Wisp',
  rune_guardian: 'Ancient Rune Colossus',
  shadow_stalker: 'Ashen Dire Sovereign',
  horned_dire_beast: 'Frostfang Behemoth',
};

export function resolveChunkFantasySpawns(
  cx: number,
  cz: number,
  worldSeed: number,
  biome: BiomeId,
  waterFactor: number,
  landmark: ChunkLandmarkSpec | null,
  chunkSize = 80,
): ChunkFantasySpawnSpec[] {
  if (Math.hypot(cx, cz) < 2) return [];
  if (waterFactor > 0.25 && !landmark) return [];
  const h = hashMacroCoords(cx, cz, worldSeed ^ 0x7c4e91);
  const spawnRoll = (h & 0xffff) / 0xffff;
  if (!landmark && spawnRoll > 0.34) return [];

  const biomePool: ReadonlyArray<FantasyCreatureKind> =
    biome === 'tundra' || biome === 'highland'
      ? ['horned_dire_beast', 'rune_guardian', 'mana_wisp']
      : biome === 'obsidian'
        ? ['shadow_stalker', 'rune_guardian', 'horned_dire_beast']
        : biome === 'cherry_blossom' || biome === 'jungle'
          ? ['mana_wisp', 'shadow_stalker', 'rune_guardian']
          : biome === 'desert' || biome === 'savanna'
            ? ['rune_guardian', 'horned_dire_beast', 'shadow_stalker']
            : ['mana_wisp', 'shadow_stalker', 'horned_dire_beast'];

  const out: ChunkFantasySpawnSpec[] = [];
  const count = landmark ? 2 : spawnRoll < 0.14 ? 2 : 1;
  const baseX = landmark ? landmark.x : cx * chunkSize;
  const baseZ = landmark ? landmark.z : cz * chunkSize;

  for (let i = 0; i < count; i++) {
    const hi = hashMacroCoords(cx * 7 + i, cz * 13 - i, worldSeed ^ 0x3b8a55);
    const kind = biomePool[hi % biomePool.length];
    const stats = FANTASY_CREATURE_STATS[kind];
    const bossChance = ((hi >>> 8) & 0xff) / 255;
    const isBoss = Boolean(landmark) && i === 0 && bossChance < 0.28;
    const angle = (((hi >>> 16) & 0xff) / 255) * Math.PI * 2;
    const dist = landmark ? 8 + i * 5 : 8 + (((hi >>> 24) & 0xff) / 255) * (chunkSize * 0.24);
    out.push({
      id: `fc_${cx}_${cz}_${i}`,
      kind,
      isBoss,
      label: isBoss ? FIELD_BOSS_TITLES[kind] : stats.label,
      x: baseX + Math.cos(angle) * dist,
      z: baseZ + Math.sin(angle) * dist,
      yaw: angle + Math.PI,
      maxHp: isBoss ? Math.round(stats.maxHp * 2.5) : stats.maxHp,
      damage: isBoss ? Math.round(stats.damage * 1.45) : stats.damage,
      xpReward: isBoss ? stats.xpReward * 3 : stats.xpReward,
      coinReward: isBoss ? stats.coinReward * 3 : stats.coinReward,
      dropItem: isBoss ? 'signet' : stats.dropItem,
      barHeight: isBoss ? stats.barHeight + 0.9 : stats.barHeight,
    });
  }
  return out;
}

export type FantasyCreaturePhase = 'patrol' | 'chase' | 'windup' | 'cooldown';

export interface FantasyCreatureAIState {
  phase: FantasyCreaturePhase;
  phaseTimer: number;
  targetX: number;
  targetZ: number;
  patrolAngle: number;
}

export interface FantasyCreatureStepResult {
  x: number;
  z: number;
  yaw: number;
  dealDamage: boolean;
  damage: number;
  telegraphVisible: boolean;
  telegraphProgress: number; // 0..1 during windup
  telegraphRadius: number;
  telegraphX: number;
  telegraphZ: number;
}

export function stepFantasyCreatureAI(params: {
  kind: FantasyCreatureKind;
  isBoss: boolean;
  x: number;
  z: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  playerX: number;
  playerZ: number;
  dt: number;
  ai: FantasyCreatureAIState;
}): FantasyCreatureStepResult {
  const { kind, isBoss, homeX, homeZ, playerX, playerZ, ai } = params;
  const dt = Math.min(Math.max(0, params.dt), 0.05);
  const stats = FANTASY_CREATURE_STATS[kind];
  const scale = isBoss ? 1.38 : 1.0;
  const aggroRange = stats.aggroRange * (isBoss ? 1.25 : 1.0);
  const attackRange = stats.attackRange * (isBoss ? 1.2 : 1.0);
  const telegraphRadius = stats.telegraphRadius * scale;
  const windupSec = stats.windupSec * (isBoss ? 1.18 : 1.0);
  const dmg = isBoss ? Math.round(stats.damage * 1.45) : stats.damage;

  const dxP = playerX - params.x;
  const dzP = playerZ - params.z;
  const distPlayer = Math.hypot(dxP, dzP);
  const distHome = Math.hypot(params.x - homeX, params.z - homeZ);

  let nextX = params.x;
  let nextZ = params.z;
  let nextYaw = params.yaw;
  let dealDamage = false;
  let telegraphVisible = false;
  let telegraphProgress = 0;

  if (ai.phase === 'windup') {
    ai.phaseTimer += dt;
    telegraphVisible = true;
    telegraphProgress = Math.min(1, ai.phaseTimer / windupSec);
    nextYaw = Math.atan2(ai.targetX - params.x, ai.targetZ - params.z);
    if (ai.phaseTimer >= windupSec) {
      if (Math.hypot(playerX - ai.targetX, playerZ - ai.targetZ) <= telegraphRadius) {
        dealDamage = true;
      }
      ai.phase = 'cooldown';
      ai.phaseTimer = stats.cooldownSec;
      telegraphVisible = false;
    }
  } else if (ai.phase === 'cooldown') {
    ai.phaseTimer -= dt;
    if (ai.phaseTimer <= 0) {
      ai.phase = distPlayer <= aggroRange ? 'chase' : 'patrol';
      ai.phaseTimer = 0;
    }
  } else if (distPlayer <= aggroRange && distHome < 42) {
    ai.phase = 'chase';
    nextYaw = Math.atan2(dxP, dzP);
    if (distPlayer <= attackRange) {
      ai.phase = 'windup';
      ai.phaseTimer = 0;
      ai.targetX = playerX;
      ai.targetZ = playerZ;
      telegraphVisible = true;
      telegraphProgress = 0;
    } else if (distPlayer > 0.1) {
      const step = stats.moveSpeed * (isBoss ? 0.92 : 1.0) * dt;
      nextX += (dxP / distPlayer) * step;
      nextZ += (dzP / distPlayer) * step;
    }
  } else {
    ai.phase = 'patrol';
    ai.patrolAngle += dt * 0.45;
    const goalX = homeX + Math.cos(ai.patrolAngle) * 5.2;
    const goalZ = homeZ + Math.sin(ai.patrolAngle) * 5.2;
    const gdx = goalX - params.x;
    const gdz = goalZ - params.z;
    const gd = Math.hypot(gdx, gdz);
    if (gd > 0.2) {
      const step = stats.moveSpeed * 0.42 * dt;
      nextX += (gdx / gd) * Math.min(step, gd);
      nextZ += (gdz / gd) * Math.min(step, gd);
      nextYaw = Math.atan2(gdx, gdz);
    }
  }

  return {
    x: nextX,
    z: nextZ,
    yaw: nextYaw,
    dealDamage,
    damage: dealDamage ? dmg : 0,
    telegraphVisible,
    telegraphProgress,
    telegraphRadius,
    telegraphX: ai.targetX,
    telegraphZ: ai.targetZ,
  };
}

// ============================================================================
// Land & Sea Travel Network: Stables, Signposts, Carriages & Merchant Ships
// ============================================================================

export interface HorseStableSite {
  id: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
  halfWidth: number;
  halfDepth: number;
  spawnOffsetX: number;
  spawnOffsetZ: number;
}

export const HORSE_STABLE_SITES: ReadonlyArray<HorseStableSite> = [
  {
    id: 'stable_harsania',
    name: 'Harsania West Gate Stable',
    x: -42,
    z: -12,
    yaw: 0,
    halfWidth: 4.8,
    halfDepth: 4.2,
    spawnOffsetX: 0,
    spawnOffsetZ: 5.5,
  },
  {
    id: 'stable_riverford',
    name: 'Riverford Crossing Stable',
    x: 74,
    z: -12,
    yaw: -Math.PI * 0.5,
    halfWidth: 4.8,
    halfDepth: 4.2,
    spawnOffsetX: -5.5,
    spawnOffsetZ: 0,
  },
  {
    id: 'stable_millbrook',
    name: 'Millbrook Crossroads Stable',
    x: EXTRA_SETTLEMENT_POS.millbrook_hamlet.x + 12,
    z: EXTRA_SETTLEMENT_POS.millbrook_hamlet.z - 12,
    yaw: Math.PI * 0.25,
    halfWidth: 4.8,
    halfDepth: 4.2,
    spawnOffsetX: 0,
    spawnOffsetZ: 5.5,
  },
  {
    id: 'stable_pinewatch',
    name: 'Pinewatch Frontier Stable',
    x: EXTRA_SETTLEMENT_POS.pinewatch_outpost.x + 13,
    z: EXTRA_SETTLEMENT_POS.pinewatch_outpost.z - 10,
    yaw: Math.PI * 0.5,
    halfWidth: 4.8,
    halfDepth: 4.2,
    spawnOffsetX: 0,
    spawnOffsetZ: 5.5,
  },
  {
    id: 'stable_redcliff',
    name: 'Redcliff Caravan Stable',
    x: EXTRA_SETTLEMENT_POS.redcliff_village.x - 13,
    z: EXTRA_SETTLEMENT_POS.redcliff_village.z - 10,
    yaw: -Math.PI * 0.2,
    halfWidth: 4.8,
    halfDepth: 4.2,
    spawnOffsetX: 0,
    spawnOffsetZ: 5.5,
  },
  {
    id: 'stable_oasis',
    name: 'Sunscorch Oasis Stable',
    x: 288,
    z: 248,
    yaw: -Math.PI * 0.65,
    halfWidth: 4.8,
    halfDepth: 4.2,
    spawnOffsetX: -5.2,
    spawnOffsetZ: 4.0,
  },
];

export interface RoadSignpostSite {
  id: string;
  x: number;
  z: number;
  yaw: number;
  hasLantern: boolean;
}

export const ROAD_SIGNPOST_SITES: ReadonlyArray<RoadSignpostSite> = [
  { id: 'sign_cap_west', x: -45, z: -4.2, yaw: 0.2, hasLantern: true },
  { id: 'sign_cap_east', x: 46, z: -4.2, yaw: -0.15, hasLantern: true },
  { id: 'sign_cap_north', x: 4.2, z: -46, yaw: Math.PI * 0.5, hasLantern: true },
  { id: 'sign_cap_south', x: 4.2, z: 42, yaw: Math.PI * 0.5, hasLantern: true },
  { id: 'sign_riverford', x: 84, z: -4.4, yaw: -0.4, hasLantern: true },
  { id: 'sign_pasture', x: 4.5, z: -195, yaw: 0.1, hasLantern: false },
  { id: 'sign_sovyong', x: 118, z: -149, yaw: 0.3, hasLantern: false },
  { id: 'sign_millbrook', x: EXTRA_SETTLEMENT_POS.millbrook_hamlet.x - 4, z: EXTRA_SETTLEMENT_POS.millbrook_hamlet.z - 5, yaw: 0.5, hasLantern: true },
  { id: 'sign_saltwind', x: EXTRA_SETTLEMENT_POS.saltwind_port.x + 8, z: EXTRA_SETTLEMENT_POS.saltwind_port.z - 5, yaw: -0.3, hasLantern: true },
  { id: 'sign_tidebreak', x: EXTRA_SETTLEMENT_POS.tidebreak_wharf.x + 8, z: EXTRA_SETTLEMENT_POS.tidebreak_wharf.z - 5, yaw: -0.2, hasLantern: true },
  { id: 'sign_redcliff', x: EXTRA_SETTLEMENT_POS.redcliff_village.x - 6, z: EXTRA_SETTLEMENT_POS.redcliff_village.z + 5, yaw: 0.2, hasLantern: false },
  { id: 'sign_pinewatch', x: EXTRA_SETTLEMENT_POS.pinewatch_outpost.x - 5, z: EXTRA_SETTLEMENT_POS.pinewatch_outpost.z + 5, yaw: 0.4, hasLantern: false },
];

export const MAX_ACTIVE_CARRIAGES = 4;

export interface CarriageState {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  pitch: number;
  roll: number;
  wheelAngle: number;
  bumpPhase: number;
  homeX: number;
  homeZ: number;
  chunkKey?: string;
}

export const CARRIAGE_SPAWN_SITES: ReadonlyArray<{
  id: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
}> = [
  { id: 'carriage_harsania', name: 'Royal Post Carriage', x: -34, z: -8, yaw: Math.PI * 0.5 },
  { id: 'carriage_riverford', name: 'Riverford Merchant Cart', x: 76, z: 6, yaw: -Math.PI * 0.5 },
  { id: 'carriage_millbrook', name: 'Millbrook Grain Wagon', x: EXTRA_SETTLEMENT_POS.millbrook_hamlet.x + 10, z: EXTRA_SETTLEMENT_POS.millbrook_hamlet.z + 8, yaw: 0.3 },
  { id: 'carriage_redcliff', name: 'Sunscorch Caravan Cart', x: EXTRA_SETTLEMENT_POS.redcliff_village.x - 10, z: EXTRA_SETTLEMENT_POS.redcliff_village.z + 8, yaw: -0.6 },
];

export function stepCarriagePhysics(params: {
  carriage: CarriageState;
  throttle: number; // -1..1
  steer: number; // -1..1
  boost: boolean;
  dt: number;
  sampleGroundY: (x: number, z: number) => number;
  sampleWaterDepth: (x: number, z: number) => number;
}): { swayRoll: number; bumpOffset: number; hitWater: boolean } {
  const { carriage, throttle, steer, boost, sampleGroundY, sampleWaterDepth } = params;
  const dt = Math.min(Math.max(0, params.dt), 0.05);
  const maxFwd = boost ? 12.2 : 8.4;
  const maxRev = -3.0;
  const accel = 5.4;
  const drag = 1.65;

  if (Math.abs(throttle) > 0.02) {
    carriage.speed += throttle * accel * dt;
  } else {
    carriage.speed *= Math.exp(-drag * dt);
    if (Math.abs(carriage.speed) < 0.03) carriage.speed = 0;
  }
  carriage.speed = Math.max(maxRev, Math.min(maxFwd, carriage.speed));

  const speedFactor = Math.min(1, Math.abs(carriage.speed) / 4.5);
  const revFlip = carriage.speed < -0.2 ? -1 : 1;
  carriage.yaw += steer * 1.15 * (0.35 + 0.65 * speedFactor) * revFlip * dt;

  // Forward direction matches Three.js local -Z nose / shafts
  const fwdX = -Math.sin(carriage.yaw);
  const fwdZ = -Math.cos(carriage.yaw);
  let hitWater = false;
  if (Math.abs(carriage.speed) > 0.01) {
    const nextX = carriage.x + fwdX * carriage.speed * dt;
    const nextZ = carriage.z + fwdZ * carriage.speed * dt;
    if (sampleWaterDepth(nextX, nextZ) <= 0.65) {
      carriage.x = nextX;
      carriage.z = nextZ;
    } else {
      hitWater = true;
      carriage.speed *= -0.15;
    }
  }

  carriage.wheelAngle += (carriage.speed * dt) / 0.56;
  carriage.bumpPhase += Math.abs(carriage.speed) * dt * 2.2;

  const halfLen = 2.05;
  const halfWid = 1.05;
  const rightX = Math.cos(carriage.yaw);
  const rightZ = -Math.sin(carriage.yaw);
  const hFront = sampleGroundY(carriage.x + fwdX * halfLen, carriage.z + fwdZ * halfLen);
  const hBack = sampleGroundY(carriage.x - fwdX * halfLen, carriage.z - fwdZ * halfLen);
  const hLeft = sampleGroundY(carriage.x - rightX * halfWid, carriage.z - rightZ * halfWid);
  const hRight = sampleGroundY(carriage.x + rightX * halfWid, carriage.z + rightZ * halfWid);
  const targetPitch = Math.max(-0.28, Math.min(0.28, Math.atan2(hFront - hBack, halfLen * 2)));
  const targetRoll = Math.max(-0.22, Math.min(0.22, Math.atan2(hLeft - hRight, halfWid * 2)));

  const blend = 1 - Math.exp(-8 * dt);
  carriage.pitch += (targetPitch - carriage.pitch) * blend;
  carriage.roll += (targetRoll - carriage.roll) * blend;

  const bumpOffset = Math.sin(carriage.bumpPhase) * 0.032 * speedFactor;
  const swayRoll = Math.cos(carriage.bumpPhase * 0.55) * 0.028 * speedFactor - steer * 0.045 * speedFactor;
  carriage.y = (hFront + hBack) * 0.5 + bumpOffset;

  return { swayRoll, bumpOffset, hitWater };
}

export const MAX_MERCHANT_SHIPS = 3;

export interface MerchantShipSpec {
  id: string;
  name: string;
  laneId: string;
  speed: number;
  startT: number; // 0..1 progress along lane
}

export const MERCHANT_SHIP_SPAWNS: ReadonlyArray<MerchantShipSpec> = [
  { id: 'merchant_silverwind', name: 'MS Silverwind Trader', laneId: 'lane_saltwind_tidebreak', speed: 6.2, startT: 0.15 },
  { id: 'merchant_coralstar', name: 'MS Coral Star', laneId: 'lane_saltwind_coral', speed: 5.6, startT: 0.55 },
  { id: 'merchant_horizon', name: 'MS Dawn Horizon', laneId: 'lane_coral_deep', speed: 6.8, startT: 0.35 },
];

/**
 * Smooth Catmull-Rom spline sampling for coastal sea lanes so merchant ships
 * carve gentle curved routes around headlands instead of sharp polyline corners.
 */
export function sampleSeaLaneSpline(
  waypoints: ReadonlyArray<{ x: number; z: number }>,
  t: number,
): { x: number; z: number; dx: number; dz: number } {
  const n = waypoints.length;
  if (n === 0) return { x: 0, z: 0, dx: 0, dz: -1 };
  if (n === 1) return { x: waypoints[0].x, z: waypoints[0].z, dx: 0, dz: -1 };
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (n - 1);
  const seg = Math.min(n - 2, Math.floor(scaled));
  const u = scaled - seg;

  const p0 = waypoints[Math.max(0, seg - 1)];
  const p1 = waypoints[seg];
  const p2 = waypoints[seg + 1];
  const p3 = waypoints[Math.min(n - 1, seg + 2)];

  const u2 = u * u;
  const u3 = u2 * u;

  const x =
    0.5 *
    (2 * p1.x +
      (-p0.x + p2.x) * u +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3);
  const z =
    0.5 *
    (2 * p1.z +
      (-p0.z + p2.z) * u +
      (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * u2 +
      (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * u3);

  const dx =
    0.5 *
    ((-p0.x + p2.x) +
      2 * (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u +
      3 * (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u2);
  const dz =
    0.5 *
    ((-p0.z + p2.z) +
      2 * (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * u +
      3 * (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * u2);

  return { x, z, dx, dz };
}

/**
 * Ensures an ambient merchant ship sea lane never crosses shallow reefs or dry land
 * on ANY world seed by validating candidates and falling back to a traced deep-water
 * loop from the nearest navigable ocean basin.
 */
export function buildValidatedDeepWaterLane(
  candidateWaypoints: ReadonlyArray<{ x: number; z: number }>,
  sampleWaterDepth: (x: number, z: number) => number,
  minDepth = 2.6,
): Array<{ x: number; z: number }> {
  const isSplineClear = (pts: ReadonlyArray<{ x: number; z: number }>): boolean => {
    if (pts.length < 2) return false;
    const samples = Math.max(24, pts.length * 10);
    for (let i = 0; i <= samples; i++) {
      const p = sampleSeaLaneSpline(pts, i / samples);
      if (sampleWaterDepth(p.x, p.z) < minDepth) return false;
    }
    return true;
  };

  if (isSplineClear(candidateWaypoints)) {
    return candidateWaypoints.map((w) => ({ x: w.x, z: w.z }));
  }

  // Fallback: trace a contiguous deep-water heading starting near candidate[0] or known ocean basins
  const seeds = [
    candidateWaypoints[0] ?? { x: -480, z: -140 },
    { x: -480, z: -140 },
    { x: -320, z: 280 },
    { x: -245, z: 96 },
  ];

  let startPt: { x: number; z: number } | null = null;
  for (let si = 0; si < seeds.length && !startPt; si++) {
    const s = seeds[si];
    if (sampleWaterDepth(s.x, s.z) >= minDepth + 0.4) {
      startPt = { x: s.x, z: s.z };
      break;
    }
    for (let r = 12; r <= 180 && !startPt; r += 16) {
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        const tx = s.x + Math.cos(ang) * r;
        const tz = s.z + Math.sin(ang) * r;
        if (sampleWaterDepth(tx, tz) >= minDepth + 0.4) {
          startPt = { x: tx, z: tz };
          break;
        }
      }
    }
  }

  if (!startPt) return [];

  // Walk smoothly along the deepest navigable corridor (zero sharp turns, zero land cuts)
  const traced: Array<{ x: number; z: number }> = [startPt];
  let heading = 0;
  let bestStartScore = -999;
  for (let a = 0; a < 16; a++) {
    const ang = (a / 16) * Math.PI * 2;
    const d1 = sampleWaterDepth(startPt.x + Math.cos(ang) * 28, startPt.z + Math.sin(ang) * 28);
    const d2 = sampleWaterDepth(startPt.x + Math.cos(ang) * 56, startPt.z + Math.sin(ang) * 56);
    if (d1 >= minDepth && d2 >= minDepth) {
      const score = d1 + d2;
      if (score > bestStartScore) {
        bestStartScore = score;
        heading = ang;
      }
    }
  }

  const stepLen = 28;
  for (let step = 0; step < 6; step++) {
    const prev = traced[traced.length - 1];
    let chosen: { x: number; z: number; ang: number } | null = null;
    let bestScore = -999;
    const offsets = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05];
    for (let oi = 0; oi < offsets.length; oi++) {
      const ang = heading + offsets[oi];
      const nx = prev.x + Math.cos(ang) * stepLen;
      const nz = prev.z + Math.sin(ang) * stepLen;
      const midD = sampleWaterDepth((prev.x + nx) * 0.5, (prev.z + nz) * 0.5);
      const endD = sampleWaterDepth(nx, nz);
      if (midD >= minDepth && endD >= minDepth) {
        const score = endD * 1.4 - Math.abs(offsets[oi]) * 3.5;
        if (score > bestScore) {
          bestScore = score;
          chosen = { x: nx, z: nz, ang };
        }
      }
    }
    if (!chosen) break;
    traced.push({ x: chosen.x, z: chosen.z });
    heading = chosen.ang;
  }

  return traced.length >= 2 ? traced : [];
}

/**
 * Computes deep-water channel buoy coordinates marking safe seaward departure from a harbor pier.
 */
export function resolveHarborApproachBuoys(
  pierTipX: number,
  pierTipZ: number,
  outDirX: number,
  outDirZ: number,
  sampleWaterDepth: (x: number, z: number) => number,
): Array<{ x: number; z: number; side: 'port' | 'starboard' }> {
  const buoys: Array<{ x: number; z: number; side: 'port' | 'starboard' }> = [];
  const rightX = -outDirZ;
  const rightZ = outDirX;
  const distances = [18, 36];
  const halfGate = 7.5;
  for (let i = 0; i < distances.length; i++) {
    const dist = distances[i];
    const lx = pierTipX + outDirX * dist - rightX * halfGate;
    const lz = pierTipZ + outDirZ * dist - rightZ * halfGate;
    const rx = pierTipX + outDirX * dist + rightX * halfGate;
    const rz = pierTipZ + outDirZ * dist + rightZ * halfGate;
    if (sampleWaterDepth(lx, lz) >= 1.2) {
      buoys.push({ x: lx, z: lz, side: 'port' });
    }
    if (sampleWaterDepth(rx, rz) >= 1.2) {
      buoys.push({ x: rx, z: rz, side: 'starboard' });
    }
  }
  return buoys;
}

export function stepMerchantShipAlongLane(params: {
  vessel: VesselState;
  waypoints: ReadonlyArray<{ x: number; z: number }>;
  progress: number; // 0..1 pingpong
  direction: 1 | -1;
  speed: number;
  dt: number;
  elapsedSec: number;
  sampleWaterDepth?: (x: number, z: number) => number;
  sampleOceanOrWater?: (x: number, z: number) => boolean;
}): { progress: number; direction: 1 | -1 } {
  const { vessel, waypoints, speed, elapsedSec, sampleWaterDepth, sampleOceanOrWater } = params;
  if (waypoints.length < 2) {
    return { progress: params.progress, direction: params.direction };
  }
  const dt = Math.min(Math.max(0, params.dt), 0.08);
  let totalLen = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    totalLen += Math.hypot(waypoints[i + 1].x - waypoints[i].x, waypoints[i + 1].z - waypoints[i].z);
  }
  totalLen = Math.max(1, totalLen);

  let nextP = params.progress + (params.direction * speed * dt) / totalLen;
  let nextDir: 1 | -1 = params.direction;
  if (nextP >= 1) {
    nextP = 1;
    nextDir = -1;
  } else if (nextP <= 0) {
    nextP = 0;
    nextDir = 1;
  }

  const pt = sampleSeaLaneSpline(waypoints, nextP);
  const minShipDepth = 2.0;
  if (
    sampleWaterDepth &&
    (sampleWaterDepth(pt.x, pt.z) < minShipDepth ||
      (sampleOceanOrWater && !sampleOceanOrWater(pt.x, pt.z)))
  ) {
    // Safety reversal before ever touching shallow water or land
    nextDir = params.direction === 1 ? -1 : 1;
    nextP = params.progress;
    return { progress: nextP, direction: nextDir };
  }

  const dirX = pt.dx * nextDir;
  const dirZ = pt.dz * nextDir;
  if (Math.hypot(dirX, dirZ) > 0.001) {
    vessel.yaw = Math.atan2(-dirX, -dirZ);
  }
  vessel.x = pt.x;
  vessel.z = pt.z;
  vessel.speed = speed * 0.6;
  const phase = vessel.homeX * 0.05 + vessel.homeZ * 0.03;
  vessel.y = SEA_LEVEL + 0.28 + Math.sin(elapsedSec * 1.1 + phase) * 0.14;
  vessel.pitch = Math.sin(elapsedSec * 0.9 + phase) * 0.03;
  vessel.roll = Math.cos(elapsedSec * 1.05 + phase) * 0.038;
  return { progress: nextP, direction: nextDir };
}

export function computeRowingOarAngles(
  rowPhase: number,
  boatSpeed: number,
  steerInput = 0,
): {
  oarLeftYaw: number;
  oarLeftRoll: number;
  oarRightYaw: number;
  oarRightRoll: number;
  strokeDip: number;
} {
  const moveBlend = Math.min(1, Math.abs(boatSpeed) / 3.8);
  const s = Math.sin(rowPhase) * moveBlend;
  const c = Math.cos(rowPhase) * moveBlend;
  const leftScale = moveBlend > 0.05 ? Math.max(0.45, Math.min(1.25, 1 + steerInput * 0.32)) : 0;
  const rightScale = moveBlend > 0.05 ? Math.max(0.45, Math.min(1.25, 1 - steerInput * 0.32)) : 0;
  return {
    oarLeftYaw: s * 0.58 * leftScale || 0,
    oarLeftRoll: -0.18 - c * 0.22 * leftScale,
    oarRightYaw: -s * 0.58 * rightScale || 0,
    oarRightRoll: 0.18 + c * 0.22 * rightScale,
    strokeDip: Math.max(0, c) * moveBlend,
  };
}

export function resolveWhistleSpawnPoint(
  playerX: number,
  playerZ: number,
  playerYaw: number,
): { x: number; z: number } {
  // Place horse cleanly 14m behind-right of player so it gallops straight in without getting stuck behind oceans
  const backX = Math.sin(playerYaw);
  const backZ = Math.cos(playerYaw);
  const rightX = Math.cos(playerYaw);
  const rightZ = -Math.sin(playerYaw);
  return {
    x: playerX + backX * 14 + rightX * 4,
    z: playerZ + backZ * 14 + rightZ * 4,
  };
}

export const VESSEL_MAX_SUPPLIES = 100;
export const VESSEL_PROVISION_RESUPPLY_RADIUS = 26;
export const SHIPWRECK_MIN_DEPTH = 0.25;
export const SHIPWRECK_MAX_DEPTH = 3.2;
export const SHIPWRECK_COASTAL_OCEAN_MIN = 0.08;

export type ShipwreckVariant = 'cove' | 'sandbar' | 'reef';

export interface ShipwreckSiteSpec {
  id: string;
  x: number;
  z: number;
  seabedY: number;
  yaw: number;
  tiltRoll: number;
  tiltPitch: number;
  variant: ShipwreckVariant;
  lootOffsetX: number;
  lootOffsetZ: number;
  salvageLabel: string;
}

/**
 * Returns a gentle speed multiplier based on remaining provisions/supplies.
 * Never stalls or kills the player — lowest factor is 0.78 when exhausted.
 */
export function resolveSupplySpeedFactor(supplies: number): number {
  const s = Math.max(0, Math.min(VESSEL_MAX_SUPPLIES, Number.isFinite(supplies) ? supplies : VESSEL_MAX_SUPPLIES));
  if (s >= 15) return 1.0;
  return 0.78 + (s / 15) * 0.22;
}

/**
 * Steps vessel rations & water provisions slowly during offshore voyages.
 * Refills automatically when moored near any port/dockmaster.
 */
export function stepVesselSupplies(params: {
  supplies: number;
  isMoving: boolean;
  isShip: boolean;
  nearPort: boolean;
  dt: number;
}): { supplies: number; crossedLow: boolean } {
  const prev = Math.max(0, Math.min(VESSEL_MAX_SUPPLIES, Number.isFinite(params.supplies) ? params.supplies : VESSEL_MAX_SUPPLIES));
  const dt = Math.min(Math.max(0, params.dt), 0.1);
  if (params.nearPort) {
    return { supplies: Math.min(VESSEL_MAX_SUPPLIES, prev + 28 * dt), crossedLow: false };
  }
  const drainRate = params.isShip
    ? params.isMoving
      ? 0.55
      : 0.1
    : params.isMoving
      ? 0.28
      : 0.04;
  const next = Math.max(0, prev - drainRate * dt);
  return { supplies: next, crossedLow: prev >= 20 && next < 20 };
}

/**
 * Deterministically picks a grounded shore, sandbar, cove, or reef shipwreck site.
 * Strictly rejects deep open ocean (depth > 3.2m) and dry inland points.
 */
export function resolveChunkShipwreckSite(params: {
  cx: number;
  cz: number;
  worldSeed: number;
  chunkSize: number;
  sampleWaterDepth: (wx: number, wz: number) => number;
  sampleOceanFactor: (wx: number, wz: number) => number;
  isObstacleBlocked?: (wx: number, wz: number, radius: number) => boolean;
}): ShipwreckSiteSpec | null {
  const { cx, cz, worldSeed, chunkSize, sampleWaterDepth, sampleOceanFactor, isObstacleBlocked } = params;
  if (Math.hypot(cx, cz) < 1) return null;
  const h0 = hashMacroCoords(cx, cz, worldSeed ^ 0x51a7f3);
  if ((h0 % 100) >= 62) return null;

  const centerX = cx * chunkSize;
  const centerZ = cz * chunkSize;
  const randAt = (salt: number) => (hashMacroCoords(cx * 17 + salt, cz * 31 - salt, worldSeed ^ 0x9e3779b1) & 0xffff) / 0xffff;

  for (let i = 0; i < 16; i++) {
    const x = centerX + (randAt(i * 5 + 1) - 0.5) * (chunkSize * 0.78);
    const z = centerZ + (randAt(i * 5 + 2) - 0.5) * (chunkSize * 0.78);
    const depth = sampleWaterDepth(x, z);
    const ocean = sampleOceanFactor(x, z);
    if (ocean < SHIPWRECK_COASTAL_OCEAN_MIN) continue;
    if (depth < SHIPWRECK_MIN_DEPTH || depth > SHIPWRECK_MAX_DEPTH) continue;
    if (isObstacleBlocked && isObstacleBlocked(x, z, 5.2)) continue;

    // Require nearby shore, sandbar, or shallow reef lip within 7m (never mid-ocean!)
    let minNeighborDepth = depth;
    let hasShallowEdge = false;
    for (const [ox, oz] of [
      [7, 0],
      [-7, 0],
      [0, 7],
      [0, -7],
    ] as const) {
      const nd = sampleWaterDepth(x + ox, z + oz);
      if (nd < minNeighborDepth) minNeighborDepth = nd;
      if (nd <= 0.65) hasShallowEdge = true;
    }
    if (!hasShallowEdge && minNeighborDepth > 1.35) continue;

    const variant: ShipwreckVariant =
      depth <= 0.95 ? 'sandbar' : minNeighborDepth <= 0.35 ? 'cove' : 'reef';
    const yaw = randAt(i * 5 + 3) * Math.PI * 2;
    const tiltDir = randAt(i * 5 + 4) < 0.5 ? -1 : 1;
    const tiltRoll = tiltDir * (0.16 + randAt(i * 5 + 5) * 0.14);
    const tiltPitch = (randAt(i * 5 + 6) - 0.5) * 0.14;
    const salvageLabel =
      variant === 'sandbar'
        ? '[E] Salvage Stranded Wreckage'
        : variant === 'cove'
          ? '[E] Salvage Cove Shipwreck'
          : '[E] Salvage Reef Shipwreck';

    return {
      id: `wreck_${cx}_${cz}`,
      x,
      z,
      seabedY: SEA_LEVEL - depth,
      yaw,
      tiltRoll,
      tiltPitch,
      variant,
      lootOffsetX: Math.cos(yaw) * 2.4,
      lootOffsetZ: Math.sin(yaw) * 2.4,
      salvageLabel,
    };
  }
  return null;
}

/**
 * Picks a calm coastal shoreline spot for a working fishing skiff (rod, net & basket).
 */
export function resolveChunkFishingSkiffSite(params: {
  cx: number;
  cz: number;
  worldSeed: number;
  chunkSize: number;
  sampleWaterDepth: (wx: number, wz: number) => number;
  sampleOceanFactor: (wx: number, wz: number) => number;
  isObstacleBlocked?: (wx: number, wz: number, radius: number) => boolean;
}): { x: number; z: number; yaw: number } | null {
  const { cx, cz, worldSeed, chunkSize, sampleWaterDepth, sampleOceanFactor, isObstacleBlocked } = params;
  if (Math.hypot(cx, cz) < 1) return null;
  const h0 = hashMacroCoords(cx, cz, worldSeed ^ 0x71c4a9);
  if ((h0 % 100) >= 58) return null;

  const centerX = cx * chunkSize;
  const centerZ = cz * chunkSize;
  const randAt = (salt: number) => (hashMacroCoords(cx * 23 + salt, cz * 19 + salt, worldSeed ^ 0x62b82175) & 0xffff) / 0xffff;

  for (let i = 0; i < 10; i++) {
    const x = centerX + (randAt(i * 4 + 1) - 0.5) * (chunkSize * 0.72);
    const z = centerZ + (randAt(i * 4 + 2) - 0.5) * (chunkSize * 0.72);
    const depth = sampleWaterDepth(x, z);
    const ocean = sampleOceanFactor(x, z);
    if (ocean < 0.14 || depth < 0.9 || depth > 6.5) continue;
    if (isObstacleBlocked && isObstacleBlocked(x, z, 3.4)) continue;
    return { x, z, yaw: randAt(i * 4 + 3) * Math.PI * 2 };
  }
  return null;
}

export type BoatTierId = 'raft_skiff' | 'coastal_rowboat' | 'adventure_sloop' | 'merchant_warship';

export interface BoatCraftTierDef {
  id: BoatTierId;
  name: string;
  vesselKind: VesselKind;
  vesselClass: VesselClass;
  boatVariant: 'skiff' | 'fishing';
  desc: string;
  topSpeedKnots: number;
  minDraftM: number;
  ingredients: Partial<Record<'wood' | 'stone' | 'iron' | 'hide' | 'goldOre', number>>;
}

export const BOAT_CRAFT_TIERS: ReadonlyArray<BoatCraftTierDef> = [
  {
    id: 'raft_skiff',
    name: 'River Skiff',
    vesselKind: 'rowboat',
    vesselClass: 'skiff',
    boatVariant: 'skiff',
    desc: 'Agile shallow-draft timber skiff for rivers, coves, and calm coastlines.',
    topSpeedKnots: 14.7,
    minDraftM: 0.5,
    ingredients: { wood: 4, hide: 1 },
  },
  {
    id: 'coastal_rowboat',
    name: 'Coastal Rowboat',
    vesselKind: 'rowboat',
    vesselClass: 'skiff',
    boatVariant: 'fishing',
    desc: 'Equipped with fishing rod, catch net, and basket for long coastal outings.',
    topSpeedKnots: 16.0,
    minDraftM: 0.6,
    ingredients: { wood: 6, hide: 2, iron: 1 },
  },
  {
    id: 'adventure_sloop',
    name: 'Adventure Sloop',
    vesselKind: 'ship',
    vesselClass: 'sloop',
    boatVariant: 'skiff',
    desc: 'Full square sail, fore-jib, brass helm wheel, and deck crew for open seas.',
    topSpeedKnots: 21.0,
    minDraftM: 1.9,
    ingredients: { wood: 12, iron: 4, hide: 3, stone: 2 },
  },
  {
    id: 'merchant_warship',
    name: 'Merchant Galleon',
    vesselKind: 'ship',
    vesselClass: 'galleon',
    boatVariant: 'skiff',
    desc: 'Double-tier flagship with lookout, cook brazier, cargo deck, and heavy keel.',
    topSpeedKnots: 18.6,
    minDraftM: 2.2,
    ingredients: { wood: 20, iron: 8, hide: 5, goldOre: 2 },
  },
];

const VALID_BOAT_TIER_IDS = new Set<string>(BOAT_CRAFT_TIERS.map((t) => t.id));

export function getBoatTierDef(id: BoatTierId): BoatCraftTierDef {
  return BOAT_CRAFT_TIERS.find((t) => t.id === id) ?? BOAT_CRAFT_TIERS[0];
}

export function normalizeOwnedBoatTiers(raw: unknown): BoatTierId[] {
  const out = new Set<BoatTierId>(['raft_skiff']);
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && VALID_BOAT_TIER_IDS.has(item)) {
        out.add(item as BoatTierId);
      }
    }
  }
  return Array.from(out);
}

export function canCraftBoatTier(
  tier: BoatCraftTierDef,
  itemCounts: Partial<Record<string, number>>,
  owned: ReadonlyArray<BoatTierId>,
): { allowed: boolean; alreadyOwned: boolean; missing: Array<{ id: string; have: number; need: number }> } {
  if (owned.includes(tier.id)) {
    return { allowed: false, alreadyOwned: true, missing: [] };
  }
  const missing: Array<{ id: string; have: number; need: number }> = [];
  for (const [id, needRaw] of Object.entries(tier.ingredients)) {
    const need = needRaw ?? 0;
    const have = itemCounts[id] ?? 0;
    if (have < need) missing.push({ id, have, need });
  }
  return { allowed: missing.length === 0, alreadyOwned: false, missing };
}

export interface ShorelinePortPlacement {
  valid: boolean;
  quayX: number;
  quayZ: number;
  seaDirX: number;
  seaDirZ: number;
  /** Y-axis rotation aligning createGrandHarborComplexGroup's local -X axis with (seaDirX, seaDirZ). */
  quayYaw: number;
  pierCenterX: number;
  pierCenterZ: number;
  pierTipX: number;
  pierTipZ: number;
  shipBerthX: number;
  shipBerthZ: number;
  boatBerthX: number;
  boatBerthZ: number;
  shrineX: number;
  shrineZ: number;
  roadEndX: number;
  roadEndZ: number;
  anchoredToLand: boolean;
}

/** Rotates local (lx, lz) around Y by quayYaw and adds (originX, originZ) — matches Three.js Object3D.rotation.y. */
export function portLocalToWorld(
  originX: number,
  originZ: number,
  quayYaw: number,
  lx: number,
  lz: number,
): { x: number; z: number } {
  const c = Math.cos(quayYaw);
  const s = Math.sin(quayYaw);
  return {
    x: originX + lx * c + lz * s,
    z: originZ - lx * s + lz * c,
  };
}

const PORT_DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-Math.SQRT1_2, -Math.SQRT1_2],
  [Math.SQRT1_2, -Math.SQRT1_2],
  [-Math.SQRT1_2, Math.SQRT1_2],
  [Math.SQRT1_2, Math.SQRT1_2],
];

/**
 * Strictly anchors a harbor quay onto a real shoreline transition:
 * adjacent dry land behind the quay (+X local) and navigable water deepening seaward (-X local).
 * Rejects deep mid-ocean points and completely landlocked sites.
 */
export function resolveShorelinePortPlacement(params: {
  targetX: number;
  targetZ: number;
  sampleWaterDepth: (wx: number, wz: number) => number;
  sampleGroundY?: (wx: number, wz: number) => number;
  maxSearchRadius?: number;
}): ShorelinePortPlacement | null {
  const { targetX, targetZ, sampleWaterDepth, sampleGroundY } = params;
  const maxR = params.maxSearchRadius ?? 96;

  // Test concentric rings starting at the settlement anchor to stay closest to town/roads
  for (let r = 0; r <= maxR; r += 8) {
    const steps = r === 0 ? 1 : Math.max(8, Math.round((Math.PI * 2 * r) / 14));
    for (let si = 0; si < steps; si++) {
      const ang = r === 0 ? 0 : (si / steps) * Math.PI * 2;
      const baseX = targetX + Math.cos(ang) * r;
      const baseZ = targetZ + Math.sin(ang) * r;
      const baseDepth = sampleWaterDepth(baseX, baseZ);
      // Must start on dry/shallow shore (never in open mid-sea!)
      if (baseDepth > 0.35) continue;

      for (const [seaDirX, seaDirZ] of PORT_DIRECTIONS) {
        const landX = baseX - seaDirX * 10;
        const landZ = baseZ - seaDirZ * 10;
        const landBackX = baseX - seaDirX * 20;
        const landBackZ = baseZ - seaDirZ * 20;
        const landDepth = sampleWaterDepth(landX, landZ);
        const landBackDepth = sampleWaterDepth(landBackX, landBackZ);
        if (landDepth > 0.1 || landBackDepth > 0.15) continue;

        if (sampleGroundY && sampleGroundY(landX, landZ) < SEA_LEVEL + 0.08) continue;

        // Walk seaward to find the shoreline edge transitioning into safe draft depth
        let edgeDist = -1;
        for (let d = 2; d <= 28; d += 2) {
          const sx = baseX + seaDirX * d;
          const sz = baseZ + seaDirZ * d;
          if (sampleWaterDepth(sx, sz) >= 0.35) {
            edgeDist = d;
            break;
          }
        }
        if (edgeDist < 0) continue;

        const quayDist = Math.max(0, edgeDist - 2);
        const quayX = baseX + seaDirX * quayDist;
        const quayZ = baseZ + seaDirZ * quayDist;

        // Verify seaward pier tip reaches safe draft depth (never stranded on dry sand)
        const quayYaw = Math.atan2(seaDirZ, -seaDirX);
        const pierCenter = portLocalToWorld(quayX, quayZ, quayYaw, -8.5, 0);
        const pierTip = portLocalToWorld(quayX, quayZ, quayYaw, -16.5, 0);
        const tipDepth = sampleWaterDepth(pierTip.x, pierTip.z);
        if (tipDepth < 1.05) continue;

        // Verify a navigable ship berth exists off the pier tip
        let shipBerth = portLocalToWorld(quayX, quayZ, quayYaw, -24.5, 6.5);
        let foundShipDepth = sampleWaterDepth(shipBerth.x, shipBerth.z) >= 1.85;
        if (!foundShipDepth) {
          for (let off = 4; off <= 36; off += 4) {
            const cand = portLocalToWorld(quayX, quayZ, quayYaw, -18.5 - off, off < 12 ? 6.5 : 0);
            if (sampleWaterDepth(cand.x, cand.z) >= 1.85) {
              shipBerth = cand;
              foundShipDepth = true;
              break;
            }
          }
        }
        if (!foundShipDepth) continue;

        let boatBerth = portLocalToWorld(quayX, quayZ, quayYaw, -8.5, -6.8);
        if (sampleWaterDepth(boatBerth.x, boatBerth.z) < 0.7) {
          for (let off = 3; off <= 24; off += 3) {
            const cand = portLocalToWorld(quayX, quayZ, quayYaw, -8.5 - off, -6.8);
            if (sampleWaterDepth(cand.x, cand.z) >= 0.7) {
              boatBerth = cand;
              break;
            }
          }
        }

        const shrine = portLocalToWorld(quayX, quayZ, quayYaw, 6.4, 5.8);
        const roadEnd = portLocalToWorld(quayX, quayZ, quayYaw, 20, 0);
        return {
          valid: true,
          quayX,
          quayZ,
          seaDirX,
          seaDirZ,
          quayYaw,
          pierCenterX: pierCenter.x,
          pierCenterZ: pierCenter.z,
          pierTipX: pierTip.x,
          pierTipZ: pierTip.z,
          shipBerthX: shipBerth.x,
          shipBerthZ: shipBerth.z,
          boatBerthX: boatBerth.x,
          boatBerthZ: boatBerth.z,
          shrineX: shrine.x,
          shrineZ: shrine.z,
          roadEndX: roadEnd.x,
          roadEndZ: roadEnd.z,
          anchoredToLand: true,
        };
      }
    }
  }

  return null;
}


