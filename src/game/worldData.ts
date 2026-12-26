import * as THREE from 'three';
import type {
  AtmospherePreset,
  BiomeId,
  CraftingBookDef,
  CraftingRecipe,
  DungeonRank,
  Landmark,
  NpcProfile,
  QuestItem,
} from './types';
import {
  DEFAULT_WORLD_SEED,
  SEA_LEVEL,
  createRandomWorldSeed,
  fbmSimplex2D,
  sampleBaseTerrainHeightNoise,
  sampleBiomeFromNoise,
  sampleClimateAt,
  sampleNaturalLakeFactor,
  sampleOceanTargetY,
  sampleValleyRiverFactor,
  type ClimateSample,
} from './worldNoise';
import type { WaterZoneKind } from './waterPhysics';
import { BASE_EXTRA_ROAD_SEGMENTS } from './worldAtlasRules';

let activeWorldSeed = DEFAULT_WORLD_SEED;

export function getWorldSeed(): number {
  return activeWorldSeed;
}

export function setWorldSeed(seed: number): number {
  const normalized = (Math.floor(seed) >>> 0) || DEFAULT_WORLD_SEED;
  activeWorldSeed = normalized;
  return activeWorldSeed;
}

export function randomizeWorldSeed(): number {
  activeWorldSeed = createRandomWorldSeed();
  return activeWorldSeed;
}

export const CHUNK_SIZE = 108;
export const ACTIVE_RADIUS = 1; // 3x3 active chunks (324m x 324m) around player
export { SEA_LEVEL };
export const WATER_LEVEL = SEA_LEVEL;

export const SOVYONG_POS = { x: 245, z: -145 } as const;
export const PASTURE_POS = { x: 0, z: -210 } as const;
export const RIVERFORD_POS = { x: 98, z: 16 } as const;
export const OASIS_POS = { x: 310, z: 270 } as const;
export const FROSTPEAK_POS = { x: -260, z: -340 } as const;
export const CATACOMBS_POS = { x: -255, z: 210 } as const;
export const GORGE_GATE_POS = { x: 84, z: -230 } as const;

export const HIGHLAND_CAVE_POS = { x: -24, z: -72 } as const;
export const EMBERVEIN_CAVE_POS = { x: 82, z: -24 } as const;
export const SUNSCORCH_CAVE_POS = { x: 112, z: 78 } as const;
export const JUNGLE_POS = { x: -45, z: 280 } as const;

export interface RoadSegmentSpec {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfWidth: number;
}

export const ROAD_SEGMENTS: ReadonlyArray<RoadSegmentSpec> = [
  // Main North-South Grand Avenue (South Gate -> Plaza -> North Gate -> Highland Pasture)
  { x1: 0, z1: 44, x2: 0, z2: PASTURE_POS.z, halfWidth: 2.4 },
  // Main East-West Boulevard (West Gate -> Plaza -> East Gate -> Silverflow Bridge -> Riverford)
  { x1: -48, z1: 0, x2: RIVERFORD_POS.x, z2: 0, halfWidth: 2.4 },
  { x1: RIVERFORD_POS.x - 4, z1: 0, x2: RIVERFORD_POS.x, z2: RIVERFORD_POS.z + 4, halfWidth: 2.1 },
  // Capital District Ring / Farm Lanes
  { x1: -36, z1: 16, x2: 40, z2: 16, halfWidth: 1.5 },
  { x1: -36, z1: -16, x2: 36, z2: -16, halfWidth: 1.5 },
  // Sovyong Northeast Highway across Sovyong Pass Bridge
  { x1: 0, z1: -145, x2: SOVYONG_POS.x, z2: SOVYONG_POS.z, halfWidth: 1.9 },
  // West Trail to Catacombs
  { x1: -46, z1: 0, x2: CATACOMBS_POS.x, z2: CATACOMBS_POS.z, halfWidth: 1.7 },
  // Southern Road from Riverford down to Sunscorch Oasis
  { x1: RIVERFORD_POS.x, z1: RIVERFORD_POS.z + 4, x2: OASIS_POS.x, z2: OASIS_POS.z, halfWidth: 1.7 },
  // Regional roads linking Millbrook Hamlet, Pinewatch Outpost, Redcliff Village, Saltwind Harbor, and Tidebreak Wharf
  ...BASE_EXTRA_ROAD_SEGMENTS,
];

export interface BridgeCrossingSpec {
  id: string;
  x: number;
  z: number;
  yaw: number;
  spanLength: number;
  deckWidth: number;
  deckTopY: number;
  label: string;
}

export const BRIDGE_CROSSINGS: ReadonlyArray<{ z: number; label: string }> = [
  { z: 0, label: 'East Capital Bridge' },
  { z: -145, label: 'Sovyong Pass Bridge' },
  { z: 120, label: 'Southern Oasis Bridge' },
];

export const LANDMARKS: Landmark[] = [
  {
    id: 'harsania',
    name: 'Harsania Capital & Royal Farms',
    x: 0,
    z: 0,
    biome: 'Capital District',
    desc: 'Cobblestone avenues, Central Fountain Square, Elder Citadel Hall, Grand Tavern, Stone Forge, and sprawling working Farms.',
  },
  {
    id: 'pasture',
    name: 'Northern Highland Pasture',
    x: PASTURE_POS.x,
    z: PASTURE_POS.z,
    biome: 'Pine Highlands',
    desc: 'Broad mountain-ringed northern valley with grazing sheep, deer, wolves, wild berry bushes, and highland lakes.',
  },
  {
    id: 'highland_cave',
    name: 'Deephollow Ore Cavern',
    x: HIGHLAND_CAVE_POS.x,
    z: HIGHLAND_CAVE_POS.z,
    biome: 'Underground Cavern',
    desc: 'Sprawling subterranean mine rich in Coal, Iron, Gold, Mana Crystals, Cave Beasts, and hidden Dungeon Rifts.',
  },
  {
    id: 'embervein_cave',
    name: 'Embervein Crystal Cavern',
    x: EMBERVEIN_CAVE_POS.x,
    z: EMBERVEIN_CAVE_POS.z,
    biome: 'Underground Cavern',
    desc: 'Newly excavated eastern mine shaft packed with Coal, Iron, Mana Crystals, and Dungeon Rifts.',
  },
  {
    id: 'sunscorch_cave',
    name: 'Sunscorch Gold Mine',
    x: SUNSCORCH_CAVE_POS.x,
    z: SUNSCORCH_CAVE_POS.z,
    biome: 'Underground Cavern',
    desc: 'Sun-baked cavern teeming with rich Gold Ore veins, Mythril, and rare underground Rifts.',
  },
  {
    id: 'riverford',
    name: 'Riverford Market Town',
    x: RIVERFORD_POS.x,
    z: RIVERFORD_POS.z,
    biome: 'Silverflow Valley',
    desc: 'Bustling riverside town across the East Capital Bridge with inns, townhouses, docks, and watchtowers.',
  },
  {
    id: 'gorge',
    name: 'Silverflow Gorge (Common Gate)',
    x: GORGE_GATE_POS.x,
    z: GORGE_GATE_POS.z,
    biome: 'Silverflow Gorge',
    desc: 'Swirling Common E-Rank Mana Gate nestled beside the northern mountain river gorge.',
  },
  {
    id: 'sovyong',
    name: 'Sovyong Ambush Pass',
    x: SOVYONG_POS.x,
    z: SOVYONG_POS.z,
    biome: 'Autumn Maple Pass',
    desc: 'Wrecked merchant carriage, stone ruins, Shadow Bandits, and Great Gama’s Chapter 3 climax.',
  },
  {
    id: 'catacombs',
    name: 'Iron Hand Catacombs (Rare Gate)',
    x: CATACOMBS_POS.x,
    z: CATACOMBS_POS.z,
    biome: 'Obsidian Badlands',
    desc: 'Subterranean ruins guarding a Rare B-Rank Crimson Rift and Iron Hand contraband.',
  },
  {
    id: 'oasis',
    name: 'Sunscorch Oasis City',
    x: OASIS_POS.x,
    z: OASIS_POS.z,
    biome: 'Sunscorch Desert',
    desc: 'Walled desert villas, sandstone temple, shaded bazaar stalls, oasis pool, and sprawling southern dunes.',
  },
  {
    id: 'frostpeak',
    name: 'Frostpeak Shrine (Epic Gate)',
    x: FROSTPEAK_POS.x,
    z: FROSTPEAK_POS.z,
    biome: 'Frostpeak Tundra',
    desc: 'Snow-capped towering alpine mountains crowned by an ancient stone shrine and Epic A-Rank Void Gate.',
  },
  {
    id: 'jungle_realm',
    name: 'Whispering Emerald Jungle',
    x: JUNGLE_POS.x,
    z: JUNGLE_POS.z,
    biome: 'Emerald Jungle',
    desc: 'Lush southern rainforest canopy alive with tropical palms, wild beasts, herbs, and emerald river basins.',
  },
  {
    id: 'cherry_grove',
    name: 'Sakura Cherry Blossom Grove',
    x: -140,
    z: 115,
    biome: 'Cherry Blossom Grove',
    desc: 'Mild blossom valley painted in drifting sakura petals, soft pink turf, and serene woodland springs.',
  },
  {
    id: 'savanna_badlands',
    name: 'Sunbaked Savanna & Badlands',
    x: 180,
    z: 170,
    biome: 'Savanna / Badlands',
    desc: 'Warm dry grasslands, acacia canopies, and terraced ochre-terracotta stone ridges.',
  },
  {
    id: 'coral_coast',
    name: 'Coral Coast & Sandy Shoals',
    x: -430,
    z: 60,
    biome: 'Shallow Coast & Beach',
    desc: 'Warm sandy beaches shelving 2 to 6 blocks deep into seagrass beds, vibrant corals, and schooling tropical fish.',
  },
  {
    id: 'deep_ocean',
    name: 'Abyssal Deep Ocean',
    x: -640,
    z: 120,
    biome: 'Deep Ocean Trench',
    desc: 'Expansive 15 to 30+ block deep ocean basin filled with swaying kelp forests, sandbars, gravel trenches, and deep sea fish.',
  },
];

export const INITIAL_QUESTS: QuestItem[] = [
  {
    id: 'q1',
    title: 'Hunt, Gather & Survive',
    desc: 'Hunt wild beasts or harvest crops, cook food at a campfire/hearth, or tame a wild wolf/fox with a bone.',
    done: false,
  },
  {
    id: 'q2',
    title: 'Capital Trades, Craft & Builds',
    desc: 'Enter any Capital building, craft gear from a Crafting Book, or construct a building in the world.',
    done: false,
  },
  {
    id: 'q3',
    title: 'Sovyong Ambush & The Girl in the Carriage',
    desc: 'Switch to Great Gama, defeat Iron Hand bandits at Sovyong Pass, and inspect the broken carriage.',
    done: false,
  },
  {
    id: 'q4',
    title: 'Delve Caves & Rare Anime Dungeons',
    desc: 'Explore underground Caverns for rich ores, survive Cave Beasts, and conquer a glowing Dungeon Gate.',
    done: false,
  },
];

export const ATMO_PRESETS: AtmospherePreset[] = [
  {
    name: 'Day',
    icon: 'day',
    sky: 0x6ec6ff,
    fog: 0xbde6ff,
    fogNear: 96,
    fogFar: 325,
    sunColor: 0xfff4d6,
    sunIntensity: 1.68,
    hemiSky: 0xbbe4ff,
    hemiGround: 0x46781f,
    hemiIntensity: 1.02,
    rimColor: 0x93e2ff,
    rimIntensity: 0.62,
  },
  {
    name: 'Dusk',
    icon: 'dusk',
    sky: 0xe06f3b,
    fog: 0xf39f6d,
    fogNear: 84,
    fogFar: 290,
    sunColor: 0xffcf8b,
    sunIntensity: 1.48,
    hemiSky: 0xfdb878,
    hemiGround: 0x3b491c,
    hemiIntensity: 0.86,
    rimColor: 0xff964f,
    rimIntensity: 0.78,
  },
  {
    name: 'Night',
    icon: 'night',
    sky: 0x0a1430,
    fog: 0x132042,
    fogNear: 70,
    fogFar: 252,
    sunColor: 0x8cc4ff,
    sunIntensity: 0.86,
    hemiSky: 0x2e4372,
    hemiGround: 0x101f12,
    hemiIntensity: 0.72,
    rimColor: 0x60a5fa,
    rimIntensity: 0.65,
  },
];

export const CRAFTING_BOOKS: CraftingBookDef[] = [
  {
    id: 'woodcraft',
    title: 'Woodland Builder & Survival Almanac',
    subtitle: 'Tier I · Food, Camp & Settlement Craft',
    description: 'Essential pioneer diagrams for cooking steaks, baking bread, campfires, torch pillars, bridges, and cabins.',
    costCoins: 0,
  },
  {
    id: 'smithing',
    title: 'Master Smithing Codex',
    subtitle: 'Tier II · Steel, Mythril Plate & Towers',
    description: 'Torin’s forged blueprints for Iron Greatswords, Warden Shields, Mythril Dragonplate, and Watchtowers.',
    costCoins: 24,
    sellerNpc: 'torin',
  },
  {
    id: 'alchemy',
    title: 'Herbalist & Alchemy Folio',
    subtitle: 'Tier II · Potions & Healing Shrines',
    description: 'Distillation formulas for Crimson Tonics, Mana Elixirs, and village Healing Shrines.',
    costCoins: 20,
    sellerNpc: 'mira',
  },
  {
    id: 'arcane',
    title: 'Arcane Dungeon Grimoire',
    subtitle: 'Tier III · Awakened Gate Forging',
    description: 'Ancient rune-carved manual teaching Abyssal Runeblades, Dragonblades, and Gate Keys from rare ores.',
    costCoins: 45,
    sellerNpc: 'orin',
  },
];

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'craft_cooked_meat',
    outputId: 'cookedMeat',
    outputName: 'Roasted Prime Steak',
    outputQty: 1,
    bookId: 'woodcraft',
    category: 'Consumable',
    description: 'Char-grilled wild meat that restores +45 Hunger and +28 HP.',
    ingredients: { rawMeat: 1, wood: 1 },
  },
  {
    id: 'craft_bread',
    outputId: 'bread',
    outputName: 'Warm Hearth Bread',
    outputQty: 1,
    bookId: 'woodcraft',
    category: 'Consumable',
    description: 'Baked golden wheat loaf restoring +35 Hunger and +14 HP.',
    ingredients: { wheat: 2 },
  },
  {
    id: 'craft_torch',
    outputId: 'torchKit',
    outputName: 'Torch Pillar Kit',
    outputQty: 2,
    bookId: 'woodcraft',
    category: 'Building',
    description: 'Placeable lit brazier pillars to mark trails and light up dark expeditions.',
    ingredients: { wood: 2, coal: 1 },
  },
  {
    id: 'craft_campfire',
    outputId: 'campfireKit',
    outputName: 'Campfire Kit',
    outputQty: 1,
    bookId: 'woodcraft',
    category: 'Building',
    description: 'Build a warm stone-ring campfire that cooks raw meat [E] and heals HP nearby.',
    ingredients: { wood: 4, stone: 3 },
  },
  {
    id: 'craft_bridge',
    outputId: 'bridgeKit',
    outputName: 'Timber Bridge Kit',
    outputQty: 1,
    bookId: 'woodcraft',
    category: 'Building',
    description: 'Construct a sturdy wooden span across rivers, ravines, or low terrain.',
    ingredients: { wood: 6, stone: 3 },
  },
  {
    id: 'craft_cabin',
    outputId: 'cabinKit',
    outputName: 'Timber Cabin Kit',
    outputQty: 1,
    bookId: 'woodcraft',
    category: 'Building',
    description: 'Build your own enterable pioneer cabin anywhere in the world!',
    ingredients: { wood: 8, stone: 5 },
  },
  {
    id: 'craft_iron_pickaxe',
    outputId: 'ironPickaxe',
    outputName: 'Iron Pickaxe',
    outputQty: 1,
    bookId: 'woodcraft',
    category: 'Equipment',
    description: 'Tempered mining pick (2x Mining Speed, +30% bonus ore yield, +14 DMG vs Golems).',
    ingredients: { iron: 3, wood: 2, stone: 2 },
  },
  {
    id: 'craft_mythril_pickaxe',
    outputId: 'mythrilPickaxe',
    outputName: 'Mythril Pickaxe',
    outputQty: 1,
    bookId: 'smithing',
    category: 'Equipment',
    description: 'Master subterranean pick (3x Mining Speed, +60% bonus ore yield, +26 DMG vs Golems).',
    ingredients: { mythril: 2, goldOre: 2, wood: 2 },
  },
  {
    id: 'craft_greatsword',
    outputId: 'ironGreatsword',
    outputName: 'Iron Greatsword',
    outputQty: 1,
    bookId: 'smithing',
    category: 'Equipment',
    description: 'Heavy forged blade (+16 Attack Damage) built to cleave through bandits and cave beasts.',
    ingredients: { iron: 5, coal: 2, wood: 2 },
  },
  {
    id: 'craft_shield',
    outputId: 'wardenShield',
    outputName: 'Warden Iron Shield',
    outputQty: 1,
    bookId: 'smithing',
    category: 'Equipment',
    description: 'Reinforces Max Health by +30 HP permanently when crafted.',
    ingredients: { iron: 4, stone: 3, hide: 2 },
  },
  {
    id: 'craft_mythril_plate',
    outputId: 'mythrilPlate',
    outputName: 'Mythril Dragonplate',
    outputQty: 1,
    bookId: 'smithing',
    category: 'Equipment',
    description: 'Dungeon-grade mythril armor reinforcing Max Health by +60 HP permanently.',
    ingredients: { mythril: 4, goldOre: 2, hide: 2 },
  },
  {
    id: 'craft_watchtower',
    outputId: 'watchtowerKit',
    outputName: 'Stone Watchtower Kit',
    outputQty: 1,
    bookId: 'smithing',
    category: 'Building',
    description: 'Erect a fortified stone lookout tower with rooftop brazier anywhere you roam.',
    ingredients: { stone: 8, wood: 5, iron: 3 },
  },
  {
    id: 'craft_tonic',
    outputId: 'tonic',
    outputName: 'Crimson Tonic',
    outputQty: 2,
    bookId: 'alchemy',
    category: 'Consumable',
    description: 'Brew 2 Crimson Tonics (+40 HP each) from highland herbs and wild berries.',
    ingredients: { herb: 3, berry: 2 },
  },
  {
    id: 'craft_elixir',
    outputId: 'elixir',
    outputName: 'Mana Elixir',
    outputQty: 1,
    bookId: 'alchemy',
    category: 'Consumable',
    description: 'Glowing restorative draught that heals +85 HP, +25 Hunger, and calms -18 Trauma.',
    ingredients: { herb: 3, crystal: 1, berry: 2 },
  },
  {
    id: 'craft_shrine',
    outputId: 'shrineKit',
    outputName: 'Healing Shrine Kit',
    outputQty: 1,
    bookId: 'alchemy',
    category: 'Building',
    description: 'Place a sacred stone shrine in the wild. Interact [E] to restore full HP.',
    ingredients: { stone: 6, crystal: 2, herb: 3 },
  },
  {
    id: 'craft_runeblade',
    outputId: 'runeblade',
    outputName: 'Abyssal Runeblade',
    outputQty: 1,
    bookId: 'arcane',
    category: 'Equipment',
    description: 'Manhwa-grade mana-infused sword (+32 Attack Damage) forged from dungeon crystals.',
    ingredients: { iron: 5, goldOre: 2, crystal: 3, signet: 1 },
  },
  {
    id: 'craft_dragonblade',
    outputId: 'dragonblade',
    outputName: 'Monarch Dragonblade',
    outputQty: 1,
    bookId: 'arcane',
    category: 'Equipment',
    description: 'Legendary S-Rank Mythril & Dragon-crystal blade (+48 Attack Damage).',
    ingredients: { mythril: 4, goldOre: 3, crystal: 4, signet: 1 },
  },
  {
    id: 'craft_gatekey',
    outputId: 'dungeonKey',
    outputName: 'Resonant Gate Key',
    outputQty: 1,
    bookId: 'arcane',
    category: 'Key',
    description: 'Boosts Dungeon Clear Coins by +25% and grants bonus rare ores on clear.',
    ingredients: { crystal: 2, goldOre: 1, iron: 2 },
  },
];

export const DUNGEON_META: Record<
  DungeonRank,
  {
    rarityLabel: string;
    findRateLabel: string;
    title: string;
    bossName: string;
    bossMaxHp: number;
    monsterCount: number;
    colorHex: number;
    accentHex: number;
    rewardCoins: number;
    rewardCrystals: number;
    rewardGold: number;
    rewardMythril: number;
  }
> = {
  common: {
    rarityLabel: 'Common (E-Rank)',
    findRateLabel: '50% Cave Rate',
    title: 'Common E-Rank: Shadow Goblin Warren',
    bossName: 'Goblin Warlord Krug',
    bossMaxHp: 165,
    monsterCount: 4,
    colorHex: 0x38bdf8,
    accentHex: 0x0284c7,
    rewardCoins: 45,
    rewardCrystals: 2,
    rewardGold: 1,
    rewardMythril: 0,
  },
  rare: {
    rarityLabel: 'Rare (B-Rank)',
    findRateLabel: '10% Cave Rate',
    title: 'Rare B-Rank: Crimson Blood Rift',
    bossName: 'Blood-Iron Sovereign',
    bossMaxHp: 280,
    monsterCount: 5,
    colorHex: 0x3b82f6,
    accentHex: 0x1d4ed8,
    rewardCoins: 120,
    rewardCrystals: 5,
    rewardGold: 3,
    rewardMythril: 1,
  },
  epic: {
    rarityLabel: 'Epic (A-Rank)',
    findRateLabel: '1% Cave Rate',
    title: 'Epic A-Rank: Void Monarch Citadel',
    bossName: 'Baruka, Frost Shadow Sovereign',
    bossMaxHp: 420,
    monsterCount: 6,
    colorHex: 0xa855f7,
    accentHex: 0x7e22ce,
    rewardCoins: 240,
    rewardCrystals: 9,
    rewardGold: 5,
    rewardMythril: 3,
  },
  legendary: {
    rarityLabel: 'Legendary (S-Rank)',
    findRateLabel: '0.10% Cave Rate',
    title: 'Legendary S-Rank: Abyssal Dragon Monarch Gate',
    bossName: 'Kamish, Dragon Monarch of Ash',
    bossMaxHp: 680,
    monsterCount: 7,
    colorHex: 0xf59e0b,
    accentHex: 0xdc2626,
    rewardCoins: 600,
    rewardCrystals: 18,
    rewardGold: 12,
    rewardMythril: 7,
  },
  god: {
    rarityLabel: 'Hidden God-Level (SSS-Rank)',
    findRateLabel: '0.0001% Hidden Rate',
    title: 'Hidden God-Level: Astral Sovereign Sanctum',
    bossName: 'Ashborn, Eternal God of Shadows',
    bossMaxHp: 1450,
    monsterCount: 9,
    colorHex: 0xfef08a,
    accentHex: 0xec4899,
    rewardCoins: 2500,
    rewardCrystals: 45,
    rewardGold: 30,
    rewardMythril: 20,
  },
};

export function rollCaveDungeonRarity(roll: number): DungeonRank | null {
  if (roll < 0.000001) return 'god';
  if (roll < 0.001001) return 'legendary';
  if (roll < 0.011001) return 'epic';
  if (roll < 0.111001) return 'rare';
  if (roll < 0.611001) return 'common';
  return null;
}

export const INITIAL_NPCS: NpcProfile[] = [
  {
    id: 'cherry',
    name: 'Cherry',
    role: 'Moksh’s Younger Sister',
    job: 'Foraging & Roaming',
    x: 6,
    z: 10,
    homeX: 6,
    homeZ: 10,
    yaw: 0,
    speed: 2.35,
    trust: 75,
    fear: 10,
    goal: 'Looking for wild berries and sweet candy around the Capital Market without Father finding out.',
    shirtColor: 0xe11d48,
    pantsColor: 0x78350f,
    skinColor: 0xf1c27d,
    hairColor: 0x3b1f14,
    scale: 0.86,
    waypoints: [
      { x: 6, z: 10, activity: 'Admiring the Capital Fountain Square', pauseSec: 2.2 },
      { x: -6, z: 18, activity: 'Peeking at Mira’s Grand Tavern sweets', pauseSec: 3.4 },
      { x: -20, z: 16, activity: 'Checking in near Mother Helga’s homestead', pauseSec: 2.6 },
      { x: 11, z: 18, activity: 'Watching the farm pumpkin patch', pauseSec: 2.5 },
    ],
  },
  {
    id: 'den',
    name: 'Uncle Den',
    role: 'Capital Elder & Rumor Keeper',
    job: 'Patrolling Citadel Avenue',
    x: -12,
    z: -4,
    homeX: -12,
    homeZ: -4,
    yaw: 0.8,
    speed: 1.75,
    trust: 65,
    fear: 35,
    goal: 'Warn citizens about the "Iron Hand" bandits and strange blue Gates opening in the north.',
    shirtColor: 0x92400e,
    pantsColor: 0x292524,
    skinColor: 0xd9a066,
    hairColor: 0xd6d3d1,
    scale: 1.02,
    waypoints: [
      { x: -18, z: -8, activity: 'Standing before the Elder Citadel Hall', pauseSec: 3.0 },
      { x: -2, z: -32, activity: 'Inspecting the North Gate Avenue', pauseSec: 3.5 },
      { x: 10, z: -6, activity: 'Sharing rumors along East Boulevard', pauseSec: 2.8 },
      { x: -4, z: 6, activity: 'Greeting townsfolk by the Capital Fountain', pauseSec: 2.8 },
    ],
  },
  {
    id: 'helga',
    name: 'Mother Helga',
    role: 'Strict Guardian of Moksh & Cherry',
    job: 'Guarding West Quarter',
    x: -22,
    z: 16,
    homeX: -22,
    homeZ: 16,
    yaw: 2.2,
    speed: 1.65,
    trust: 60,
    fear: 45,
    goal: 'Keep Moksh and Cherry safe behind the Capital’s stone gates in a ruthless world.',
    shirtColor: 0x4338ca,
    pantsColor: 0x1e1b4b,
    skinColor: 0xedc498,
    hairColor: 0x451a03,
    scale: 1.0,
    waypoints: [
      { x: -22, z: 16, activity: 'Watching over the homestead porch', pauseSec: 3.4 },
      { x: -16, z: 8, activity: 'Browsing the West Quarter market stalls', pauseSec: 2.6 },
      { x: -30, z: 12, activity: 'Checking the residential lane', pauseSec: 3.0 },
      { x: -8, z: 14, activity: 'Keeping an eye on the tavern street', pauseSec: 2.6 },
    ],
  },
  {
    id: 'garon',
    name: 'Master Farmer Garon',
    role: 'Royal Estate Farmer',
    job: 'Managing Royal Wheat & Windmill',
    x: 24,
    z: 20,
    homeX: 24,
    homeZ: 20,
    yaw: 0,
    speed: 1.9,
    trust: 55,
    fear: 15,
    goal: 'Keep Harsania Capital’s massive wheat fields, pumpkins, and windmill turning at peak yield.',
    shirtColor: 0x65a30d,
    pantsColor: 0x713f12,
    skinColor: 0xe0ac69,
    hairColor: 0x422006,
    scale: 1.02,
    waypoints: [
      { x: 19, z: 18, activity: 'Tending the western golden wheat plots', pauseSec: 2.6 },
      { x: 32, z: 22, activity: 'Inspecting ripe pumpkins near the barn', pauseSec: 2.8 },
      { x: 38, z: 16, activity: 'Stacking grain sacks at the Granary Barn', pauseSec: 3.2 },
      { x: 38, z: 32, activity: 'Checking the spinning windmill gears', pauseSec: 2.8 },
      { x: 16, z: 34, activity: 'Checking cows in the fenced pasture', pauseSec: 2.6 },
    ],
  },
  {
    id: 'bram',
    name: 'Farmhand Bram',
    role: 'Irrigation & Livestock Tender',
    job: 'Working Waterwheel & Crops',
    x: 15,
    z: 26,
    homeX: 15,
    homeZ: 26,
    yaw: 1.2,
    speed: 1.8,
    trust: 58,
    fear: 12,
    goal: 'Keep the wooden irrigation wheel clear and haul fresh harvests into the Granary.',
    shirtColor: 0x0f766e,
    pantsColor: 0x451a03,
    skinColor: 0xe0ac69,
    hairColor: 0x78350f,
    scale: 0.98,
    waypoints: [
      { x: 13, z: 24, activity: 'Oiling the wooden irrigation waterwheel', pauseSec: 3.0 },
      { x: 26, z: 28, activity: 'Harvesting southern barley & pumpkin rows', pauseSec: 2.8 },
      { x: 22, z: 38, activity: 'Feeding sheep and cows in the pasture', pauseSec: 3.0 },
      { x: 36, z: 26, activity: 'Loading the harvest wagon', pauseSec: 2.6 },
    ],
  },
  {
    id: 'torin',
    name: 'Blacksmith Torin',
    role: 'Master Armorer & Book Keeper',
    job: 'Hammering Steel Blades',
    x: 20,
    z: -12,
    homeX: 20,
    homeZ: -12,
    yaw: -1.1,
    speed: 1.7,
    trust: 60,
    fear: 10,
    goal: 'Temper steel for Great Gama and pass down the Master Smithing Codex.',
    shirtColor: 0xb91c1c,
    pantsColor: 0x1c1917,
    skinColor: 0xd9a066,
    hairColor: 0x1c1917,
    scale: 1.08,
    waypoints: [
      { x: 20, z: -12, activity: 'Hammering steel at the Grand Stone Forge', pauseSec: 4.0 },
      { x: 30, z: -14, activity: 'Inspecting Guard Barracks weapons', pauseSec: 2.8 },
      { x: 10, z: -4, activity: 'Checking the market square anvil order', pauseSec: 2.4 },
      { x: 22, z: -6, activity: 'Stoking outdoor forge furnaces', pauseSec: 2.8 },
    ],
  },
  {
    id: 'mira',
    name: 'Merchant Mira',
    role: 'Tavernkeeper & Herbalist',
    job: 'Trading Sweets & Folios',
    x: -6,
    z: 18,
    homeX: -6,
    homeZ: 18,
    yaw: 0.2,
    speed: 1.6,
    trust: 68,
    fear: 12,
    goal: 'Buy Royal Farm wheat, stock Honey Candy, and share her Herbalist Folio.',
    shirtColor: 0x0f766e,
    pantsColor: 0x451a03,
    skinColor: 0xf1c27d,
    hairColor: 0x292524,
    scale: 0.98,
    waypoints: [
      { x: -6, z: 18, activity: 'Tending the Grand Guild Tavern patio', pauseSec: 3.6 },
      { x: 4, z: 8, activity: 'Buying grain at the Central Market stalls', pauseSec: 2.6 },
      { x: -12, z: 18, activity: 'Arranging tavern ale barrels', pauseSec: 3.0 },
      { x: -2, z: 5, activity: 'Drawing water at the Capital Fountain', pauseSec: 2.4 },
    ],
  },
  {
    id: 'vance',
    name: 'Captain Vance',
    role: 'Capital Gate Warden',
    job: 'Patrolling City Gates',
    x: 4,
    z: -24,
    homeX: 4,
    homeZ: -24,
    yaw: 0,
    speed: 2.1,
    trust: 60,
    fear: 15,
    goal: 'Keep the four stone gatehouses of Harsania Capital manned against raiders.',
    shirtColor: 0x334155,
    pantsColor: 0x0f172a,
    skinColor: 0xd9a066,
    hairColor: 0x292524,
    scale: 1.08,
    waypoints: [
      { x: 2, z: -42, activity: 'Guarding the North Capital Gatehouse', pauseSec: 3.0 },
      { x: 2, z: -4, activity: 'Marching down the Grand Boulevard', pauseSec: 2.2 },
      { x: 40, z: -2, activity: 'Inspecting the East Gate toward Silverflow Bridge', pauseSec: 3.0 },
      { x: 2, z: 36, activity: 'Checking the South Gatehouse', pauseSec: 3.0 },
    ],
  },
  {
    id: 'lyra',
    name: 'Ranger Lyra',
    role: 'Riverford Market Scout',
    job: 'Patrolling Silverflow Bridge',
    x: 94,
    z: 12,
    homeX: 94,
    homeZ: 12,
    yaw: -0.6,
    speed: 2.0,
    trust: 62,
    fear: 18,
    goal: 'Guard the Silverflow River bridge crossings and Riverford Market Town.',
    shirtColor: 0x0284c7,
    pantsColor: 0x1e293b,
    skinColor: 0xf1c27d,
    hairColor: 0x713f12,
    scale: 0.99,
    waypoints: [
      { x: 94, z: 12, activity: 'Watching the Riverford market square', pauseSec: 3.0 },
      { x: 76, z: 2, activity: 'Guarding the East Capital Bridge', pauseSec: 3.2 },
      { x: 104, z: 24, activity: 'Checking riverside supply crates', pauseSec: 2.8 },
    ],
  },
  {
    id: 'kael',
    name: 'Trader Kael',
    role: 'Sunscorch Oasis Merchant',
    job: 'Managing Spice Caravans',
    x: OASIS_POS.x - 6,
    z: OASIS_POS.z - 4,
    homeX: OASIS_POS.x - 6,
    homeZ: OASIS_POS.z - 4,
    yaw: 0.4,
    speed: 1.55,
    trust: 58,
    fear: 22,
    goal: 'Keep the oasis bazaar caravan provisioned across the Sunscorch Dunes.',
    shirtColor: 0xd97706,
    pantsColor: 0x78350f,
    skinColor: 0xd9a066,
    hairColor: 0x1c1917,
    scale: 1.02,
    waypoints: [
      { x: OASIS_POS.x - 6, z: OASIS_POS.z - 4, activity: 'Sorting desert spice bazaar bales', pauseSec: 3.4 },
      { x: OASIS_POS.x + 4, z: OASIS_POS.z + 4, activity: 'Watering caravan stock at the oasis', pauseSec: 2.8 },
      { x: OASIS_POS.x - 12, z: OASIS_POS.z + 6, activity: 'Scanning the eastern dunes', pauseSec: 3.0 },
    ],
  },
  {
    id: 'orin',
    name: 'Gatekeeper Orin',
    role: 'Frostpeak Hunter Guild Scholar',
    job: 'Monitoring S-Rank Red Gate',
    x: FROSTPEAK_POS.x + 10,
    z: FROSTPEAK_POS.z + 8,
    homeX: FROSTPEAK_POS.x + 10,
    homeZ: FROSTPEAK_POS.z + 8,
    yaw: 0.9,
    speed: 1.5,
    trust: 54,
    fear: 38,
    goal: 'Study mana waves radiating from the Frostpeak Gate and guard the Arcane Grimoire.',
    shirtColor: 0x6d28d9,
    pantsColor: 0x1e1b4b,
    skinColor: 0xedc498,
    hairColor: 0xe5e7eb,
    scale: 1.04,
    waypoints: [
      { x: FROSTPEAK_POS.x + 10, z: FROSTPEAK_POS.z + 8, activity: 'Recording mana readings by the shrine', pauseSec: 3.8 },
      { x: FROSTPEAK_POS.x + 4, z: FROSTPEAK_POS.z + 6, activity: 'Observing the Frostpeak Gate', pauseSec: 3.2 },
      { x: FROSTPEAK_POS.x + 16, z: FROSTPEAK_POS.z, activity: 'Tending the snow peak brazier', pauseSec: 2.6 },
    ],
  },
];

export const BERRY_COORDS: ReadonlyArray<[number, number]> = [
  [PASTURE_POS.x - 12, PASTURE_POS.z + 12],
  [PASTURE_POS.x + 10, PASTURE_POS.z - 2],
  [PASTURE_POS.x + 20, PASTURE_POS.z + 14],
  [PASTURE_POS.x - 18, PASTURE_POS.z - 8],
  [PASTURE_POS.x, PASTURE_POS.z - 16],
  [86, 4],
  [-56, -34],
];

export function riverCenterX(z: number): number {
  return 68 + Math.sin(z * 0.024) * 10 + Math.cos(z * 0.012) * 4;
}

function isNearProtectedSettlement(x: number, z: number): boolean {
  if (Math.hypot(x, z) < 76) return true;
  if (Math.hypot(x - RIVERFORD_POS.x, z - RIVERFORD_POS.z) < 34) return true;
  if (Math.hypot(x - PASTURE_POS.x, z - PASTURE_POS.z) < 34) return true;
  if (Math.hypot(x - OASIS_POS.x, z - OASIS_POS.z) < 38) return true;
  if (Math.hypot(x - FROSTPEAK_POS.x, z - FROSTPEAK_POS.z) < 32) return true;
  if (Math.hypot(x - CATACOMBS_POS.x, z - CATACOMBS_POS.z) < 30) return true;
  if (Math.hypot(x - SOVYONG_POS.x, z - SOVYONG_POS.z) < 28) return true;
  if (Math.hypot(x - HIGHLAND_CAVE_POS.x, z - HIGHLAND_CAVE_POS.z) < 16) return true;
  if (Math.hypot(x - EMBERVEIN_CAVE_POS.x, z - EMBERVEIN_CAVE_POS.z) < 16) return true;
  if (Math.hypot(x - SUNSCORCH_CAVE_POS.x, z - SUNSCORCH_CAVE_POS.z) < 16) return true;
  return false;
}

/**
 * Returns 0 outside rivers, up to 1 at the deepest centerline of Silverflow River or valley tributaries.
 */
export function getRiverFactor(
  x: number,
  z: number,
  seed: number = activeWorldSeed,
  precomputedClimate?: ClimateSample,
  isProtected?: boolean,
): number {
  const distCapital = Math.hypot(x, z);
  if (distCapital < 54) return 0;

  let mainRiver = 0;
  const distMain = Math.abs(x - riverCenterX(z));
  const halfWidth = 7.4;
  if (distMain < halfWidth) {
    const t = 1 - distMain / halfWidth;
    mainRiver = t * t * (3 - 2 * t);
  }

  if (isProtected ?? isNearProtectedSettlement(x, z)) {
    return mainRiver;
  }

  const tributary = sampleValleyRiverFactor(x, z, seed, precomputedClimate);
  return Math.max(mainRiver, tributary);
}

/**
 * Returns 0 outside lakes, up to 1 in the center of broad valley lakes.
 */
export function getLakeFactor(
  x: number,
  z: number,
  seed: number = activeWorldSeed,
  precomputedClimate?: ClimateSample,
  isProtected?: boolean,
): number {
  if (isProtected ?? isNearProtectedSettlement(x, z)) return 0;
  return sampleNaturalLakeFactor(x, z, seed, precomputedClimate);
}

/**
 * Combined inland water body factor (Silverflow River, valley tributaries, and natural lakes).
 */
export function getWaterFactor(
  x: number,
  z: number,
  seed: number = activeWorldSeed,
  precomputedClimate?: ClimateSample,
): number {
  const isProtected = isNearProtectedSettlement(x, z);
  return Math.max(
    getRiverFactor(x, z, seed, precomputedClimate, isProtected),
    getLakeFactor(x, z, seed, precomputedClimate, isProtected),
  );
}

function getSettlementOceanSuppression(x: number, z: number, precomputedRoad?: number, isProtected?: boolean): number {
  if (isProtected ?? isNearProtectedSettlement(x, z)) return 0;
  let mask = 1;
  const smoothProtect = (cx: number, cz: number, innerR: number, outerR: number) => {
    const d = Math.hypot(x - cx, z - cz);
    if (d <= innerR) mask = 0;
    else if (d < outerR) {
      const t = (d - innerR) / (outerR - innerR);
      mask = Math.min(mask, t * t * (3 - 2 * t));
    }
  };
  smoothProtect(0, 0, 80, 145);
  smoothProtect(RIVERFORD_POS.x, RIVERFORD_POS.z, 38, 78);
  smoothProtect(PASTURE_POS.x, PASTURE_POS.z, 38, 82);
  smoothProtect(OASIS_POS.x, OASIS_POS.z, 44, 92);
  smoothProtect(FROSTPEAK_POS.x, FROSTPEAK_POS.z, 36, 84);
  smoothProtect(CATACOMBS_POS.x, CATACOMBS_POS.z, 34, 76);
  smoothProtect(SOVYONG_POS.x, SOVYONG_POS.z, 32, 74);
  const road = precomputedRoad ?? getRoadFactor(x, z);
  if (road > 0.05) {
    mask = Math.min(mask, Math.max(0, 1 - road * 1.15));
  }
  return mask;
}

/**
 * Global low-frequency continentalness ocean mask (0 = inland continent, >0 = coast/ocean/deep ocean).
 */
export function getOceanFactor(
  x: number,
  z: number,
  seed: number = activeWorldSeed,
  precomputedClimate?: ClimateSample,
): number {
  const protect = getSettlementOceanSuppression(x, z);
  if (protect <= 0.01) return 0;
  return sampleOceanTargetY(x, z, seed, precomputedClimate).oceanWeight * protect;
}

export interface TerrainColumnSample {
  height: number;
  waterFactor: number;
  inlandWaterFactor: number;
  oceanFactor: number;
  roadFactor: number;
  biome: BiomeId;
  climate: ClimateSample;
}

/**
 * Evaluates height, water/ocean/road masks, biome, and climate for (x, z) with a single
 * sampleClimateAt() pass so chunk grid builds and vertex shading avoid redundant noise work.
 */
export function sampleTerrainColumn(x: number, z: number, seed: number = activeWorldSeed): TerrainColumnSample {
  const smoothPlateau = (dist: number, innerR: number, outerR: number): number => {
    if (dist <= innerR) return 0;
    if (dist >= outerR) return 1;
    const t = (dist - innerR) / (outerR - innerR);
    return t * t * (3 - 2 * t);
  };

  const capitalFlatten = smoothPlateau(Math.hypot(x, z), 54, 88);
  const pastureFlatten = smoothPlateau(Math.hypot(x - PASTURE_POS.x, z - PASTURE_POS.z), 24, 52);
  const oasisFlatten = smoothPlateau(Math.hypot(x - OASIS_POS.x, z - OASIS_POS.z), 28, 58);
  const riverfordFlatten = smoothPlateau(Math.hypot(x - RIVERFORD_POS.x, z - RIVERFORD_POS.z), 24, 50);
  const sovyongFlatten = smoothPlateau(Math.hypot(x - SOVYONG_POS.x, z - SOVYONG_POS.z), 16, 40);
  const frostpeakFlatten = smoothPlateau(Math.hypot(x - FROSTPEAK_POS.x, z - FROSTPEAK_POS.z), 18, 44);
  const catacombsFlatten = smoothPlateau(Math.hypot(x - CATACOMBS_POS.x, z - CATACOMBS_POS.z), 16, 38);
  const settlementFlatten =
    capitalFlatten *
    pastureFlatten *
    oasisFlatten *
    riverfordFlatten *
    sovyongFlatten *
    frostpeakFlatten *
    catacombsFlatten;

  const climate = sampleClimateAt(x, z, seed);
  const baseH = sampleBaseTerrainHeightNoise(x, z, seed, climate);
  let h = baseH * settlementFlatten;

  const roadFactor = getRoadFactor(x, z);
  if (roadFactor > 0.1) {
    h = h * (1 - roadFactor * 0.58);
  }

  const isProtected = isNearProtectedSettlement(x, z);
  const oceanProtect = getSettlementOceanSuppression(x, z, roadFactor, isProtected);
  let oceanFactor = 0;
  if (oceanProtect > 0.01) {
    const ocean = sampleOceanTargetY(x, z, seed, climate);
    oceanFactor = ocean.oceanWeight * oceanProtect;
    if (oceanFactor > 0) {
      h = h * (1 - oceanFactor) + ocean.seabedY * oceanFactor;
    }
  }

  const lake = isProtected ? 0 : sampleNaturalLakeFactor(x, z, seed, climate);
  if (lake > 0) {
    const lakeBed = SEA_LEVEL - (4.4 + lake * 6.4);
    h = h * (1 - lake) + lakeBed * lake;
  }

  const river = getRiverFactor(x, z, seed, climate, isProtected);
  if (river > 0) {
    const depthVar = Math.max(0, 0.5 + 0.5 * climate.riverField * 2.5);
    const riverBed = SEA_LEVEL - (2.35 + river * 2.85 + depthVar * 1.15);
    h = h * (1 - river) + riverBed * river;
  }

  const inlandWaterFactor = Math.max(river, lake);
  const waterFactor = Math.max(inlandWaterFactor, oceanFactor);
  const biome = sampleBiomeFromNoise(x, z, seed, climate);

  return {
    height: h,
    waterFactor,
    inlandWaterFactor,
    oceanFactor,
    roadFactor,
    biome,
    climate,
  };
}

const bridgeCache = new Map<number, BridgeCrossingSpec[]>();

/**
 * Dynamically finds every intersection where a highway/road crosses Silverflow River
 * or any procedural valley tributary/waterway for a given worldSeed.
 */
export function getBridgeCrossingsForSeed(seed: number = activeWorldSeed): BridgeCrossingSpec[] {
  const normSeed = (seed >>> 0) || DEFAULT_WORLD_SEED;
  const cached = bridgeCache.get(normSeed);
  if (cached) return cached;

  if (bridgeCache.size >= 16) {
    const oldest = bridgeCache.keys().next().value;
    if (oldest !== undefined) bridgeCache.delete(oldest);
  }

  const bridges: BridgeCrossingSpec[] = [];
  const stepMeters = 1.5;

  const isWetCrossingSample = (px: number, pz: number): boolean => {
    if (Math.hypot(px, pz) < 52) return false;
    if (Math.hypot(px - OASIS_POS.x, pz - OASIS_POS.z) < 20) return false;
    const river = getRiverFactor(px, pz, normSeed);
    if (river > 0.1) return true;
    const water = getWaterFactor(px, pz, normSeed);
    const depth = SEA_LEVEL - getTerrainHeight(px, pz, normSeed);
    return (water > 0.12 && depth > 0.12) || depth > 0.25;
  };

  for (let segIdx = 0; segIdx < ROAD_SEGMENTS.length; segIdx++) {
    const seg = ROAD_SEGMENTS[segIdx];
    const segDx = seg.x2 - seg.x1;
    const segDz = seg.z2 - seg.z1;
    const segLen = Math.hypot(segDx, segDz);
    if (segLen < 8) continue;

    const ux = segDx / segLen;
    const uz = segDz / segLen;
    const yaw = Math.atan2(-uz, ux);

    // Track contiguous wet runs along the highway segment
    const steps = Math.ceil(segLen / stepMeters);
    let inRun = false;
    let runStartS = 0;
    let runEndS = 0;
    let dryGapSteps = 0;

    const flushRun = () => {
      if (!inRun) return;
      const wetWidth = runEndS - runStartS;
      if (wetWidth < 2.5) {
        inRun = false;
        return;
      }
      const midS = (runStartS + runEndS) * 0.5;
      const mx = seg.x1 + ux * midS;
      const mz = seg.z1 + uz * midS;

      // Avoid duplicating bridges at shared highway junctions
      if (bridges.some((b) => Math.hypot(b.x - mx, b.z - mz) < 14)) {
        inRun = false;
        return;
      }

      const spanLength = Math.max(17.6, Math.min(62, Math.ceil((wetWidth + 8.0) * 2) / 2));
      const deckWidth = Math.max(4.8, Math.min(5.8, seg.halfWidth * 2 + 0.8));
      const endOffset = spanLength * 0.5 + 1.0;
      const endAY = getTerrainHeight(mx - ux * endOffset, mz - uz * endOffset, normSeed);
      const endBY = getTerrainHeight(mx + ux * endOffset, mz + uz * endOffset, normSeed);
      const deckTopY = Math.max(
        WATER_LEVEL + 1.92,
        Math.min(WATER_LEVEL + 5.2, Math.max(endAY, endBY) + 0.18),
      );

      let label = 'River Crossing Bridge';
      if (Math.abs(mx - riverCenterX(0)) <= spanLength * 0.5 + 4 && Math.abs(mz) < 8) {
        label = 'East Capital Bridge';
      } else if (Math.abs(mx - riverCenterX(-145)) <= spanLength * 0.5 + 4 && Math.abs(mz + 145) < 8) {
        label = 'Sovyong Pass Bridge';
      }

      bridges.push({
        id: `bridge_${segIdx}_${bridges.length}`,
        x: mx,
        z: mz,
        yaw,
        spanLength,
        deckWidth,
        deckTopY,
        label,
      });
      inRun = false;
    };

    for (let i = 0; i <= steps; i++) {
      const s = Math.min(segLen, i * stepMeters);
      const px = seg.x1 + ux * s;
      const pz = seg.z1 + uz * s;
      const wet = isWetCrossingSample(px, pz);

      if (wet) {
        if (!inRun) {
          inRun = true;
          runStartS = s;
        }
        runEndS = s;
        dryGapSteps = 0;
      } else if (inRun) {
        dryGapSteps++;
        if (dryGapSteps >= 3) {
          flushRun();
        }
      }
    }
    flushRun();
  }

  bridgeCache.set(normSeed, bridges);
  return bridges;
}

export function getBridgeSurfaceAt(
  x: number,
  z: number,
  seed: number = activeWorldSeed,
): { onBridge: boolean; deckTopY: number; crossing: BridgeCrossingSpec | null } {
  const crossings = getBridgeCrossingsForSeed(seed);
  for (let i = 0; i < crossings.length; i++) {
    const b = crossings[i];
    const dx = x - b.x;
    const dz = z - b.z;
    const maxR = b.spanLength * 0.5 + b.deckWidth;
    if (Math.abs(dx) > maxR || Math.abs(dz) > maxR) continue;

    const cos = Math.cos(b.yaw);
    const sin = Math.sin(b.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    const halfSpan = b.spanLength * 0.5 + 0.65;
    const halfW = b.deckWidth * 0.5 + 0.35;

    if (Math.abs(lx) <= halfSpan && Math.abs(lz) <= halfW) {
      // Smoothly ramp outer 2.8m approach so player & mounts step up seamlessly from any bank slope
      const rampStart = halfSpan - 2.8;
      let surfaceY = b.deckTopY;
      if (Math.abs(lx) > rampStart) {
        const edgeFrac = Math.min(1, (Math.abs(lx) - rampStart) / 2.8);
        surfaceY = b.deckTopY - edgeFrac * 0.65;
      }
      return { onBridge: true, deckTopY: surfaceY, crossing: b };
    }
  }
  return { onBridge: false, deckTopY: WATER_LEVEL, crossing: null };
}

export function isOnBridge(x: number, z: number, seed: number = activeWorldSeed): boolean {
  return getBridgeSurfaceAt(x, z, seed).onBridge;
}

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 0.0001) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

/**
 * Returns 0..1 intensity of paved cobblestones / packed highways at (x, z).
 */
export function getRoadFactor(x: number, z: number): number {
  let dMin = 999;

  // Central Capital Fountain Plaza
  const dPlaza = Math.max(0, Math.hypot(x, z) - 9.5);
  dMin = Math.min(dMin, dPlaza);

  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const seg = ROAD_SEGMENTS[i];
    dMin = Math.min(dMin, distToSegment(x, z, seg.x1, seg.z1, seg.x2, seg.z2) - seg.halfWidth);
  }

  if (dMin <= 0) return 1;
  if (dMin >= 2.2) return 0;
  return 1 - dMin / 2.2;
}

export function getBiomeAt(x: number, z: number, seed: number = activeWorldSeed): BiomeId {
  return sampleBiomeFromNoise(x, z, seed);
}

export function getBiomeLabel(biome: BiomeId): string {
  switch (biome) {
    case 'village':
      return 'Harsania Capital District';
    case 'meadow':
      return 'Emerald Plains';
    case 'cherry_blossom':
      return 'Cherry Blossom Grove';
    case 'forest':
      return 'Whispering Oak Forest';
    case 'jungle':
      return 'Whispering Emerald Jungle';
    case 'highland':
      return 'Terraced Pine Highlands';
    case 'desert':
      return 'Sunscorch Dunes';
    case 'savanna':
      return 'Sunbaked Savanna & Badlands';
    case 'tundra':
      return 'Frostpeak Tundra';
    case 'autumn':
      return 'Crimson Maple Woods';
    case 'obsidian':
      return 'Obsidian Badlands';
  }
}

export function getTerrainHeight(x: number, z: number, seed: number = activeWorldSeed): number {
  const smoothPlateau = (dist: number, innerR: number, outerR: number): number => {
    if (dist <= innerR) return 0;
    if (dist >= outerR) return 1;
    const t = (dist - innerR) / (outerR - innerR);
    return t * t * (3 - 2 * t);
  };

  const capitalFlatten = smoothPlateau(Math.hypot(x, z), 54, 88);
  const pastureFlatten = smoothPlateau(Math.hypot(x - PASTURE_POS.x, z - PASTURE_POS.z), 24, 52);
  const oasisFlatten = smoothPlateau(Math.hypot(x - OASIS_POS.x, z - OASIS_POS.z), 28, 58);
  const riverfordFlatten = smoothPlateau(Math.hypot(x - RIVERFORD_POS.x, z - RIVERFORD_POS.z), 24, 50);
  const sovyongFlatten = smoothPlateau(Math.hypot(x - SOVYONG_POS.x, z - SOVYONG_POS.z), 16, 40);
  const frostpeakFlatten = smoothPlateau(Math.hypot(x - FROSTPEAK_POS.x, z - FROSTPEAK_POS.z), 18, 44);
  const catacombsFlatten = smoothPlateau(Math.hypot(x - CATACOMBS_POS.x, z - CATACOMBS_POS.z), 16, 38);
  const settlementFlatten =
    capitalFlatten *
    pastureFlatten *
    oasisFlatten *
    riverfordFlatten *
    sovyongFlatten *
    frostpeakFlatten *
    catacombsFlatten;

  const climate = sampleClimateAt(x, z, seed);
  const baseH = sampleBaseTerrainHeightNoise(x, z, seed, climate);
  let h = baseH * settlementFlatten;

  // Gently level highways so roads stay traversable across valleys & passes
  const road = getRoadFactor(x, z);
  if (road > 0.1) {
    h = h * (1 - road * 0.58);
  }

  const isProtected = isNearProtectedSettlement(x, z);
  // Global continentalness shelf -> Shallow Coasts (2-6 blocks) -> Oceans (6-16) -> Deep Oceans (12-30+ blocks)
  const oceanProtect = getSettlementOceanSuppression(x, z, road, isProtected);
  if (oceanProtect > 0.01) {
    const ocean = sampleOceanTargetY(x, z, seed, climate);
    const ow = ocean.oceanWeight * oceanProtect;
    if (ow > 0) {
      h = h * (1 - ow) + ocean.seabedY * ow;
    }
  }

  // Carve lakes cleanly into broad lowland valley basins (4 to 10 blocks deep)
  const lake = isProtected ? 0 : sampleNaturalLakeFactor(x, z, seed, climate);
  if (lake > 0) {
    const lakeBed = SEA_LEVEL - (4.4 + lake * 6.4);
    h = h * (1 - lake) + lakeBed * lake;
  }

  // Carve Silverflow River & valley tributaries cleanly (2 to 6 blocks deep with gently sloped banks)
  const river = getRiverFactor(x, z, seed, climate, isProtected);
  if (river > 0) {
    const depthVar = Math.max(0, 0.5 + 0.5 * climate.riverField * 2.5);
    const riverBed = SEA_LEVEL - (2.35 + river * 2.85 + depthVar * 1.15);
    h = h * (1 - river) + riverBed * river;
  }

  return h;
}

export function getWaterDepthMeters(x: number, z: number, seed: number = activeWorldSeed): number {
  if (isOnBridge(x, z, seed)) return 0;
  return Math.max(0, SEA_LEVEL - getTerrainHeight(x, z, seed));
}

export function classifyWaterZone(x: number, z: number, seed: number = activeWorldSeed): WaterZoneKind {
  const depth = getWaterDepthMeters(x, z, seed);
  if (depth <= 0.08) return 'land';
  const lake = getLakeFactor(x, z, seed);
  const river = getRiverFactor(x, z, seed);
  const ocean = getOceanFactor(x, z, seed);
  if (ocean > 0.25) {
    if (depth >= 13.5) return 'deep_ocean';
    if (depth >= 6.8) return 'ocean';
    return 'shallow_coast';
  }
  if (lake > 0.22 && lake >= river) return 'lake';
  if (river > 0.12) return 'river';
  if (depth >= 13.5) return 'deep_ocean';
  if (depth >= 6.8) return 'ocean';
  return 'shallow_coast';
}

const _detailColorTemp = new THREE.Color();
const _climateColorTarget = new THREE.Color();
const _climateColorBlend = new THREE.Color();

function smoothstepBiome(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getTerrainColor(
  x: number,
  z: number,
  y: number,
  target: THREE.Color,
  seed: number = activeWorldSeed,
  normalX = 0,
  normalY = 1,
  normalZ = 0,
  precomputed?: {
    waterFactor?: number;
    oceanFactor?: number;
    roadFactor?: number;
    biome?: BiomeId;
    climate?: ClimateSample;
  },
): THREE.Color {
  const ocean = precomputed?.oceanFactor ?? getOceanFactor(x, z, seed, precomputed?.climate);
  const water = precomputed?.waterFactor ?? getWaterFactor(x, z, seed, precomputed?.climate);
  const waterDepth = SEA_LEVEL - y;
  if (waterDepth > 0.05 || water > 0.25) {
    const riverbedNoise = fbmSimplex2D(x, z, seed, {
      octaves: 3,
      baseFrequency: 0.045,
      amplitude: 1,
      offsetSalt: 4,
    });
    if (waterDepth >= 13.5) {
      // Deep ocean clay, dark gravel & abyssal trench stone
      target.setHex(riverbedNoise > 0.12 ? 0x3b4856 : 0x293542);
    } else if (waterDepth >= 6.5) {
      // Mid ocean gravel & blue-gray clay
      target.setHex(riverbedNoise > 0.0 ? 0x5c6b78 : 0x4b5c6b);
    } else if (water > 0.22 && ocean < 0.2) {
      // Rivers & lakes: sand, river gravel, and dark mud silt
      target.setHex(riverbedNoise > 0.18 ? 0x7c7468 : riverbedNoise < -0.15 ? 0x5d4935 : 0xa6946c);
    } else {
      // Shallow coasts & beaches: warm golden sand + gravel speckles
      target.setHex(riverbedNoise > 0.28 ? 0x9b8f7a : 0xd2bc84);
    }
    return target;
  }

  // Sandy coastal beaches right above SEA_LEVEL
  if (ocean > 0.02 && y <= SEA_LEVEL + 1.05) {
    return target.setHex(0xd8c38c);
  }

  const road = precomputed?.roadFactor ?? getRoadFactor(x, z);
  const distCapital = Math.hypot(x, z);
  if (road > 0.35) {
    return target.setHex(
      distCapital < 56 || Math.hypot(x - RIVERFORD_POS.x, z - RIVERFORD_POS.z) < 28 ? 0x8a8278 : 0xa68f68,
    );
  }

  const climate = precomputed?.climate ?? sampleClimateAt(x, z, seed);
  const biome = precomputed?.biome ?? sampleBiomeFromNoise(x, z, seed, climate);
  const microTint = fbmSimplex2D(x, z, seed, {
    octaves: 3,
    baseFrequency: 0.024,
    amplitude: 1,
    offsetSalt: 6,
  });

  // Base temperate green turf, smoothly modulated across Temperature & Humidity
  target.setHex(y < 1.2 ? 0x467a1c : 0x51831d);

  // Smooth Moisture / Forest lushness transition
  const forestBlend = smoothstepBiome(-0.04, 0.14, climate.moisture) * (1 - smoothstepBiome(0.14, 0.26, climate.temperature));
  if (forestBlend > 0.01) {
    _climateColorBlend.setHex(0x2f6b28);
    target.lerp(_climateColorBlend, forestBlend * 0.72);
  }

  // Smooth Cherry Blossom Grove petal-infused spring grass
  const sakuraZone =
    smoothstepBiome(-0.1, -0.02, climate.temperature) *
    (1 - smoothstepBiome(0.05, 0.13, climate.temperature)) *
    smoothstepBiome(-0.03, 0.06, climate.moisture) *
    (1 - smoothstepBiome(0.16, 0.24, climate.moisture)) *
    smoothstepBiome(-0.02, 0.08, climate.arcane);
  if (sakuraZone > 0.01 || biome === 'cherry_blossom') {
    const w = biome === 'cherry_blossom' ? Math.max(0.62, sakuraZone) : sakuraZone * 0.65;
    _climateColorBlend.setHex(y > 4.0 ? 0x6b9e4b : 0x7ab85a);
    target.lerp(_climateColorBlend, w);
    // Subtle fallen pink petal speckles across the meadow floor
    if (microTint > 0.12) {
      _climateColorTarget.setHex(0xf9a8d4);
      target.lerp(_climateColorTarget, Math.min(0.42, (microTint - 0.12) * 0.75 * w));
    }
  }

  // Smooth Jungle moisture transition
  const jungleBlend = smoothstepBiome(0.05, 0.22, climate.moisture) * smoothstepBiome(-0.06, 0.18, climate.temperature);
  if (jungleBlend > 0.01) {
    _climateColorBlend.setHex(y > 4.5 ? 0x1e6b34 : 0x267b36);
    target.lerp(_climateColorBlend, jungleBlend * 0.9);
  }

  // Smooth Savanna / Badlands warm dry grass & terracotta rocks
  const savannaBlend = smoothstepBiome(0.04, 0.18, climate.temperature) * smoothstepBiome(0.06, -0.1, climate.moisture);
  if (savannaBlend > 0.01 || biome === 'savanna') {
    const w = biome === 'savanna' ? Math.max(0.84, savannaBlend) : savannaBlend;
    _climateColorBlend.setHex(y > 3.6 ? 0xb45309 : 0xb88f38);
    target.lerp(_climateColorBlend, w * 0.94);
  }

  // Smooth Desert hot arid sands
  const desertBlend = smoothstepBiome(0.09, 0.2, climate.temperature) * smoothstepBiome(-0.08, -0.2, climate.moisture);
  if (desertBlend > 0.01 || biome === 'desert') {
    const w = biome === 'desert' ? Math.max(0.85, desertBlend) : desertBlend;
    _climateColorBlend.setHex(y > 4.2 ? 0xd9a05b : 0xe3b874);
    target.lerp(_climateColorBlend, w);
  }

  // Smooth Autumn crimson/ochre woodland blend
  const autumnBlend = smoothstepBiome(-0.1, -0.22, climate.arcane) * (1 - smoothstepBiome(0.02, 0.12, climate.temperature));
  if (autumnBlend > 0.01 || biome === 'autumn') {
    const w = biome === 'autumn' ? Math.max(0.72, autumnBlend) : autumnBlend * 0.7;
    _climateColorBlend.setHex(y > 5.5 ? 0x8f5b28 : 0x6f7c22);
    target.lerp(_climateColorBlend, w);
  }

  // Smooth Obsidian Badlands plateau blend
  const obsidianBlend = smoothstepBiome(0.18, 0.28, climate.arcane) * smoothstepBiome(0.16, 0.02, climate.moisture);
  if (obsidianBlend > 0.01 || biome === 'obsidian') {
    const w = biome === 'obsidian' ? Math.max(0.82, obsidianBlend) : obsidianBlend;
    _climateColorBlend.setHex(y > 5.0 ? 0x3b3545 : 0x4b4754);
    target.lerp(_climateColorBlend, w);
  }

  // Smooth Frostpeak Tundra cold frost transition with drift shading, micro-noise & slope rock/shadow readability
  const tundraBlend = smoothstepBiome(-0.1, -0.22, climate.temperature);
  const needsSnowShading = tundraBlend > 0.01 || biome === 'tundra' || (y > 19.5 && biome !== 'desert' && biome !== 'obsidian' && biome !== 'savanna');
  let snowMask = 0;
  let snowSunShade = 1;
  if (needsSnowShading) {
    const safeNY = Math.max(0, Math.min(1, normalY));
    const slope = 1 - safeNY;
    // Normalized directional sun vector matching engine sunLight offset (45, 70, 35)
    const sunDot = Math.max(-0.5, Math.min(1, normalX * 0.502 + safeNY * 0.781 + normalZ * 0.39));
    snowSunShade = 0.78 + Math.max(0, sunDot) * 0.24 - Math.max(0, -sunDot) * 0.14;

    const driftAlong = x * 0.72 + z * 0.69;
    const driftCross = x * -0.69 + z * 0.72;
    const driftBands = fbmSimplex2D(driftAlong * 0.62, driftCross * 1.38, seed, {
      octaves: 3,
      baseFrequency: 0.055,
      amplitude: 1,
      offsetSalt: 19,
    });
    const snowMicro = fbmSimplex2D(x, z, seed, {
      octaves: 3,
      baseFrequency: 0.115,
      amplitude: 1,
      offsetSalt: 31,
    });
    // Cool powder shadow troughs (0x8fa7c2) -> wind-packed snow crests (0xcfdde9)
    const driftT = Math.max(0, Math.min(1, 0.52 + driftBands * 0.36 + snowMicro * 0.18));
    _climateColorBlend.setHex(0x8fa7c2);
    _climateColorTarget.setHex(y > 3.2 ? 0xd2dfec : 0xc0d2e3);
    _climateColorBlend.lerp(_climateColorTarget, driftT);

    // Subtle cool slope tint on gentle hillsides and exposed alpine slate on steep cliffs/ridges
    const midSlope = smoothstepBiome(0.08, 0.26, slope);
    if (midSlope > 0.01) {
      _detailColorTemp.setHex(0x7e96b2);
      _climateColorBlend.lerp(_detailColorTemp, midSlope * 0.48);
    }
    const rockSlope = smoothstepBiome(0.22, 0.46, slope);
    if (rockSlope > 0.01) {
      _detailColorTemp.setHex(0x4f5d6e);
      _climateColorBlend.lerp(_detailColorTemp, rockSlope * 0.85);
    }
    _climateColorBlend.multiplyScalar(Math.max(0.7, Math.min(1.02, snowSunShade - rockSlope * 0.08)));

    if (tundraBlend > 0.01 || biome === 'tundra') {
      const w = biome === 'tundra' ? Math.max(0.84, tundraBlend) : tundraBlend;
      target.lerp(_climateColorBlend, w);
      snowMask = w;
    }
  }

  // Capital meadow crisp trim
  if (biome === 'village') {
    _climateColorBlend.setHex(0x55881e);
    target.lerp(_climateColorBlend, 0.85);
  } else if (biome === 'highland' && y > 6.5) {
    _climateColorBlend.setHex(0x5c6860);
    target.lerp(_climateColorBlend, smoothstepBiome(6.0, 9.5, y));
  }

  // Tall mountain alpine elevation bands (alpine granite rock -> readable shaded snowy peaks)
  if (y > 20.5 && biome !== 'desert' && biome !== 'obsidian' && biome !== 'savanna') {
    const peakW = smoothstepBiome(19.5, 22.0, y);
    if (needsSnowShading && snowMask < 0.01) {
      // _climateColorBlend already holds drift + slope-shaded snow from above
      target.lerp(_climateColorBlend, peakW);
      snowMask = Math.max(snowMask, peakW);
    } else if (needsSnowShading) {
      _climateColorBlend.setHex(0xd0deec).multiplyScalar(Math.max(0.74, Math.min(0.98, snowSunShade)));
      target.lerp(_climateColorBlend, peakW * 0.32);
    }
  } else if (y > 12.5 && biome !== 'desert') {
    const rockW = smoothstepBiome(11.8, 14.2, y);
    const slopeRock = smoothstepBiome(0.18, 0.42, 1 - Math.max(0, Math.min(1, normalY)));
    _climateColorBlend.setHex(
      biome === 'obsidian' ? 0x2f2939 : biome === 'tundra' ? (slopeRock > 0.35 ? 0x526173 : 0xa6bad0) : 0x677078,
    );
    target.lerp(_climateColorBlend, biome === 'tundra' ? rockW * (0.45 + slopeRock * 0.45) : rockW);
  }

  const lightnessShift = microTint * (snowMask > 0.35 ? 0.028 : 0.042);
  _detailColorTemp.copy(target).offsetHSL(microTint * (snowMask > 0.35 ? 0.008 : 0.015), microTint * 0.03, lightnessShift);
  return target.copy(_detailColorTemp);
}

export function sampleGroundY(x: number, z: number, clearance = 0, seed: number = activeWorldSeed): number {
  const r = 0.45;
  const hCenter = getTerrainHeight(x, z, seed);
  let hMax = Math.max(
    hCenter,
    getTerrainHeight(x + r, z, seed),
    getTerrainHeight(x - r, z, seed),
    getTerrainHeight(x, z + r, seed),
    getTerrainHeight(x, z - r, seed),
  );
  const bridge = getBridgeSurfaceAt(x, z, seed);
  if (bridge.onBridge) {
    hMax = Math.max(hMax, bridge.deckTopY);
  }
  return hMax + clearance;
}

const biomeSpotCache = new Map<string, { x: number; z: number }>();

/**
 * Spirals outward across global world coordinates to locate the nearest dry terrain spot
 * matching `targetBiome` for a given `worldSeed`.
 */
export function findNearestBiomeSpot(
  targetBiome: BiomeId,
  seed: number = activeWorldSeed,
  startX = 0,
  startZ = 0,
  maxRadius = 1100,
): { x: number; z: number } {
  const key = `${seed >>> 0}:${targetBiome}:${Math.round(startX)}:${Math.round(startZ)}`;
  const cached = biomeSpotCache.get(key);
  if (cached) return cached;

  if (biomeSpotCache.size > 32) {
    biomeSpotCache.clear();
  }

  const step = 24;
  const maxRings = Math.ceil(maxRadius / step);
  let best: { x: number; z: number } | null = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (let ring = 0; ring <= maxRings; ring++) {
    for (let dx = -ring; dx <= ring; dx++) {
      for (let dz = -ring; dz <= ring; dz++) {
        if (ring > 0 && Math.abs(dx) !== ring && Math.abs(dz) !== ring) continue;
        const wx = startX + dx * step;
        const wz = startZ + dz * step;
        if (Math.hypot(wx, wz) < 75) continue;
        if (getWaterFactor(wx, wz, seed) > 0.08) continue;
        if (getBiomeAt(wx, wz, seed) !== targetBiome) continue;
        if (getTerrainHeight(wx, wz, seed) <= WATER_LEVEL + 0.55) continue;
        const d = Math.hypot(wx - startX, wz - startZ);
        if (d < bestDist) {
          bestDist = d;
          best = { x: wx, z: wz };
        }
      }
    }
    if (best) break;
  }

  const resolved = best ?? { x: JUNGLE_POS.x, z: JUNGLE_POS.z };
  biomeSpotCache.set(key, resolved);
  return resolved;
}

export function findNearestWaterZoneSpot(
  targetZone: 'shallow_coast' | 'deep_ocean',
  seed: number = activeWorldSeed,
  startX = -280,
  startZ = 40,
  maxRadius = 1500,
): { x: number; z: number } {
  const step = 32;
  const maxRings = Math.ceil(maxRadius / step);
  let best: { x: number; z: number } | null = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (let ring = 0; ring <= maxRings; ring++) {
    for (let dx = -ring; dx <= ring; dx++) {
      for (let dz = -ring; dz <= ring; dz++) {
        if (ring > 0 && Math.abs(dx) !== ring && Math.abs(dz) !== ring) continue;
        const wx = startX + dx * step;
        const wz = startZ + dz * step;
        if (Math.hypot(wx, wz) < 120) continue;
        const zone = classifyWaterZone(wx, wz, seed);
        if (zone !== targetZone) continue;
        const depth = getWaterDepthMeters(wx, wz, seed);
        if (targetZone === 'shallow_coast') {
          if (depth < 2.2 || depth > 5.8 || getOceanFactor(wx, wz, seed) < 0.25) continue;
        } else if (targetZone === 'deep_ocean') {
          if (depth < 15.0) continue;
        }
        const d = Math.hypot(wx - startX, wz - startZ);
        if (d < bestDist) {
          bestDist = d;
          best = { x: wx, z: wz };
        }
      }
    }
    if (best) break;
  }
  return best ?? (targetZone === 'deep_ocean' ? { x: -640, z: 120 } : { x: -430, z: 60 });
}

export function getLandmarksForSeed(seed: number = activeWorldSeed): Landmark[] {
  const jungleSpot = findNearestBiomeSpot('jungle', seed, JUNGLE_POS.x, JUNGLE_POS.z, 1100);
  const cherrySpot = findNearestBiomeSpot('cherry_blossom', seed, -140, 115, 1300);
  const savannaSpot = findNearestBiomeSpot('savanna', seed, 180, 170, 1300);
  const coastSpot = findNearestWaterZoneSpot('shallow_coast', seed, -320, 40, 1500);
  const deepOceanSpot = findNearestWaterZoneSpot('deep_ocean', seed, -560, 80, 1600);
  return LANDMARKS.map((lm) => {
    const isCave =
      lm.id === 'highland_cave' || lm.id === 'embervein_cave' || lm.id === 'sunscorch_cave';
    if (lm.id === 'jungle_realm') {
      return {
        ...lm,
        x: jungleSpot.x,
        z: jungleSpot.z,
        biome: getBiomeLabel('jungle'),
      };
    }
    if (lm.id === 'cherry_grove') {
      return {
        ...lm,
        x: cherrySpot.x,
        z: cherrySpot.z,
        biome: getBiomeLabel('cherry_blossom'),
      };
    }
    if (lm.id === 'savanna_badlands') {
      return {
        ...lm,
        x: savannaSpot.x,
        z: savannaSpot.z,
        biome: getBiomeLabel('savanna'),
      };
    }
    if (lm.id === 'coral_coast') {
      return {
        ...lm,
        x: coastSpot.x,
        z: coastSpot.z,
      };
    }
    if (lm.id === 'deep_ocean') {
      return {
        ...lm,
        x: deepOceanSpot.x,
        z: deepOceanSpot.z,
      };
    }
    if (isCave) {
      return lm;
    }
    return {
      ...lm,
      biome: getBiomeLabel(getBiomeAt(lm.x, lm.z, seed)),
    };
  });
}
