import type { WaterZoneKind } from './waterPhysics';
import type { BountyBoardState, BountyContract } from './bountyRules';
import type { CombatHudState } from './combatFeel';
import type { MapStampRecord, MapWaypoint } from './mapMarkerRules';
import type { BoatTierId } from './worldAtlasRules';

export type { BountyBoardState, BountyContract, CombatHudState };

export type HeroId = 'moksh' | 'gama';

export type CameraMode = 'tpp' | 'front' | 'fpp';

export type DialogueStance = 'Greet' | 'Question' | 'Bluff' | 'Antagonize';

export type ModalTab = 'inventory' | 'crafting' | 'skills' | 'map' | 'quests' | 'bounty' | 'ai' | 'climax';

export type SkillTier = 'common' | 'rare' | 'epic' | 'legendary' | 'god' | 'hidden';

export type SkillId =
  | 'ironVitality'
  | 'tirelessStride'
  | 'quarryStriker'
  | 'crushingBlow'
  | 'foragersFeast'
  | 'fleetFootwork'
  | 'vampiricEdge'
  | 'aegisBastion'
  | 'stormbreakerMight'
  | 'immortalHearth'
  | 'celestialAuthority'
  | 'eternalSovereign'
  | 'sovereignWrath';

export interface SkillBookDef {
  id: string;
  title: string;
  tier: Exclude<SkillTier, 'hidden'>;
  biomeHint: string;
  x: number;
  z: number;
  colorHex: number;
}

export interface SkillDefinition {
  id: SkillId;
  tier: SkillTier;
  name: string;
  hiddenName?: string;
  costSp: number;
  maxRank: number;
  summary: string;
  hiddenHint?: string;
  requiredLevel: number;
}

export interface SkillView {
  id: SkillId;
  tier: SkillTier;
  name: string;
  costSp: number;
  rank: number;
  maxRank: number;
  awakening: number;
  maxAwakening: number;
  summary: string;
  requiredLevel: number;
  unlocked: boolean;
  canUse: boolean;
  castName: string;
  isEquippedActive: boolean;
  lockReason: string | null;
  canAwaken: boolean;
  awakenCostSp: number;
  awakenLockReason: string | null;
}

export type MilestoneLevel = 10 | 50 | 100;

export interface MilestoneSkillOption {
  skillId: SkillId;
  name: string;
  tier: SkillTier;
  currentLevel: number;
  nextLevel: number;
  currentAwakening: number;
  nextAwakening: number;
  isAwakenChoice: boolean;
  summary: string;
}

export interface MilestoneSkillOffer {
  milestoneLevel: MilestoneLevel;
  options: MilestoneSkillOption[];
}

export type BiomeId =
  | 'village'
  | 'meadow'
  | 'cherry_blossom'
  | 'forest'
  | 'jungle'
  | 'highland'
  | 'desert'
  | 'savanna'
  | 'tundra'
  | 'autumn'
  | 'obsidian';

export type AnimalKind =
  | 'sheep'
  | 'cow'
  | 'dog'
  | 'cat'
  | 'deer'
  | 'wolf'
  | 'rabbit'
  | 'boar'
  | 'fox'
  | 'hawk';

export type DungeonRank = 'common' | 'rare' | 'epic' | 'legendary' | 'god';

export type CaveBeastKind = 'caveWolf' | 'crawler' | 'golem' | 'bat';

export type InteriorKind = 'cottage' | 'tavern' | 'forge' | 'elder' | 'barn' | 'shrine' | 'cabin' | 'hall';

export type BuildableKind = 'campfire' | 'torch' | 'cabin' | 'watchtower' | 'shrine' | 'bridge';

export type ItemId =
  | 'weapon'
  | 'ironGreatsword'
  | 'runeblade'
  | 'dragonblade'
  | 'starterPickaxe'
  | 'ironPickaxe'
  | 'mythrilPickaxe'
  | 'wardenShield'
  | 'mythrilPlate'
  | 'tonic'
  | 'elixir'
  | 'candy'
  | 'berry'
  | 'wheat'
  | 'pumpkin'
  | 'rawMeat'
  | 'cookedMeat'
  | 'bread'
  | 'bone'
  | 'wood'
  | 'stone'
  | 'grass'
  | 'dirt'
  | 'coal'
  | 'iron'
  | 'goldOre'
  | 'mythril'
  | 'herb'
  | 'crystal'
  | 'hide'
  | 'signet'
  | 'dungeonKey'
  | 'campfireKit'
  | 'torchKit'
  | 'cabinKit'
  | 'watchtowerKit'
  | 'shrineKit'
  | 'bridgeKit';

export type CraftingBookId = 'woodcraft' | 'smithing' | 'alchemy' | 'arcane';

export interface CraftingBookDef {
  id: CraftingBookId;
  title: string;
  subtitle: string;
  description: string;
  costCoins: number;
  sellerNpc?: string;
}

export interface CraftingRecipe {
  id: string;
  outputId: ItemId;
  outputName: string;
  outputQty: number;
  bookId: CraftingBookId;
  category: 'Equipment' | 'Consumable' | 'Building' | 'Key';
  description: string;
  ingredients: Partial<Record<ItemId, number>>;
}

export interface PlacedBuildRecord {
  id: string;
  kind: BuildableKind;
  x: number;
  z: number;
  yaw: number;
}

export type PetDangerTier = 1 | 2 | 3 | 4;

export type PetCommand = 'follow' | 'stay' | 'attack' | 'recall';

export type TamedPetKind =
  | 'wolf'
  | 'fox'
  | 'dog'
  | 'boar'
  | 'mana_wisp'
  | 'shadow_stalker'
  | 'rune_guardian'
  | 'horned_dire_beast';

export interface TamedPetRecord {
  id: string;
  kind: TamedPetKind;
  name: string;
  hp: number;
  maxHp: number;
  dangerTier?: PetDangerTier;
  bond?: number;
  mood?: number;
  stamina?: number;
  command?: PetCommand;
  guardX?: number;
  guardZ?: number;
}

export interface ActiveTamingHudState {
  targetLabel: string;
  dangerTier: PetDangerTier;
  tierLabel: string;
  riskLabel: 'Low' | 'Moderate' | 'High' | 'Extreme';
  trust: number;
  maxTrust: number;
  hint: string;
  aggroResisting: boolean;
  staggered: boolean;
  hpPct: number;
}

export interface QuestItem {
  id: string;
  title: string;
  desc: string;
  done: boolean;
}

export interface Landmark {
  id: string;
  name: string;
  x: number;
  z: number;
  biome: string;
  desc: string;
}

export interface AtmospherePreset {
  name: string;
  icon: 'day' | 'dusk' | 'night';
  sky: number;
  fog: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
}

export interface RoutineWaypoint {
  x: number;
  z: number;
  activity: string;
  pauseSec: number;
}

export interface NpcProfile {
  id: string;
  name: string;
  role: string;
  job: string;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  yaw: number;
  speed: number;
  trust: number;
  fear: number;
  goal: string;
  shirtColor: number;
  pantsColor: number;
  skinColor: number;
  hairColor?: number;
  scale: number;
  waypoints: RoutineWaypoint[];
}

export interface NpcSummary {
  id: string;
  name: string;
  role: string;
  job: string;
  currentActivity: string;
  trust: number;
  fear: number;
  goal: string;
}

export interface InventoryItemView {
  id: ItemId;
  name: string;
  category: 'Consumable' | 'Resource' | 'Relic' | 'Equipment' | 'Building';
  quantity: number;
  description: string;
  actionLabel?: string;
  buildKind?: BuildableKind;
  equipped?: boolean;
}

export interface DialogueSession {
  npcId: string;
  name: string;
  role: string;
  job: string;
  currentActivity: string;
  trust: number;
  fear: number;
  goal: string;
  speech: string;
  canGiveCandy: boolean;
  canBuyTonic: boolean;
  canBuyCandy: boolean;
  canSellWheat: boolean;
  wheatCount: number;
  buyableBooks: CraftingBookDef[];
}

export interface ActiveDungeonHud {
  rank: DungeonRank;
  rarityLabel: string;
  findRateLabel: string;
  title: string;
  monstersRemaining: number;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  cleared: boolean;
}

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export type WeatherKind =
  | 'clear'
  | 'breeze'
  | 'overcast'
  | 'rain'
  | 'thunderstorm'
  | 'snowfall'
  | 'snowstorm'
  | 'sandstorm';

export interface WeatherStateHud {
  kind: WeatherKind;
  label: string;
  intensity: number;
  speedMultiplier: number;
  visibilityRange: number;
  visibilityPct: number;
  fogNear: number;
  fogFar: number;
  ambientHint: string;
  dayNumber: number;
  weekNumber: number;
  dayOfWeek: number;
  season: SeasonId;
  seasonLabel: string;
  dayOfSeason: number;
  daysPerSeason: number;
}

export interface ActiveCastSkillHud {
  skillId: SkillId;
  castName: string;
  tier: SkillTier;
  rank: number;
  awakening: number;
  cooldownRemaining: number;
  cooldownTotal: number;
  isHighTier: boolean;
}

export interface HudSnapshot {
  hero: HeroId;
  cameraMode: CameraMode;
  freeLook360: boolean;
  mounted: boolean;
  sprintActive: boolean;
  horsePromptMode: 'dismount' | 'mount' | 'whistle';
  hp: number;
  maxHp: number;
  hunger: number;
  maxHunger: number;
  oxygen: number;
  maxOxygen: number;
  isUnderwater: boolean;
  waterDepthBlocks: number;
  waterZone: WaterZoneKind;
  level: number;
  xp: number;
  xpToNext: number;
  skillPoints: number;
  bonusAttackDamage: number;
  hungerDrainMultiplier: number;
  hiddenSkillUnlocked: boolean;
  startingSkillId: SkillId | null;
  startingSkillName: string | null;
  startingSkillTier: SkillTier | null;
  hardWorkProgress: number;
  hardWorkThreshold: number;
  hardWorkSkillsEarned: number;
  foundSkillBookIds: string[];
  totalWorldSkillBooks: number;
  skillBooksLootedCount: number;
  claimedMilestoneLevels: number[];
  pendingMilestoneOffer: MilestoneSkillOffer | null;
  selectedActiveSkillId: SkillId | null;
  activeCastSkill: ActiveCastSkillHud | null;
  ownedCastSkills: ActiveCastSkillHud[];
  skills: SkillView[];
  coins: number;
  tonics: number;
  candies: number;
  berries: number;
  wheatHarvested: number;
  signets: number;
  banditsDefeated: number;
  dungeonsCleared: number;
  oresMined: number;
  equippedWeapon: 'default' | 'ironGreatsword' | 'runeblade' | 'dragonblade';
  equippedPickaxe: 'starterPickaxe' | 'ironPickaxe' | 'mythrilPickaxe';
  selectedBuildKind: BuildableKind | null;
  atmoIndex: number;
  atmoName: string;
  atmoIcon: 'day' | 'dusk' | 'night';
  weather: WeatherStateHud;
  zoneName: string;
  biomeName: string;
  locationMode: 'world' | 'interior' | 'cave' | 'dungeon';
  interiorTitle: string | null;
  caveTitle: string | null;
  activeDungeon: ActiveDungeonHud | null;
  activeQuestTitle: string;
  interactLabel: string | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  worldSeed: number;
  chunkX: number;
  chunkZ: number;
  discoveredChunksCount: number;
  discoveredChunks: string[];
  mapCaves: Array<{ x: number; z: number; title: string }>;
  mapGates: Array<{ x: number; z: number; rank: string }>;
  mapBuilds: Array<{ x: number; z: number; kind: string }>;
  minimapSpanMeters: number;
  quests: QuestItem[];
  bountyBoard: BountyBoardState;
  npcs: NpcSummary[];
  tamedPets: TamedPetRecord[];
  inventory: InventoryItemView[];
  unlockedBooks: CraftingBookId[];
  discoveredRecipes: string[];
  itemCounts: Record<ItemId, number>;
  hotbarSlots: ItemId[];
  selectedHotbarIndex: number;
  offHandItem: ItemId | null;
  playerBlockY: number;
  isUnderground: boolean;
  placedBuildsCount: number;
  targetBlock: {
    label: string;
    blockY: number;
    hp: number;
    maxHits: number;
    breakable: boolean;
    canPlaceHere: boolean;
    isPlaced?: boolean;
    isRemovable?: boolean;
  } | null;
  targetMob: {
    name: string;
    hp: number;
    maxHp: number;
    hostile: boolean;
  } | null;
  unlockedWaystones: string[];
  waystoneNodes: Array<{
    id: string;
    name: string;
    regionName: string;
    countryId: string;
    x: number;
    z: number;
    isPort: boolean;
    fastTravelCost: number;
    unlocked: boolean;
  }>;
  fastTravelCooldownSec: number;
  discoveredRegions: string[];
  currentCountry: { id: string; name: string; subtitle: string; accentHex: string };
  regionBanner: { name: string; subtitle: string; accentHex: string } | null;
  activeVessel: {
    id: string;
    kind: 'rowboat' | 'ship';
    name: string;
    speedKnots: number;
    supplies?: number;
  } | null;
  ownedBoats: BoatTierId[];
  activeCraftedBoatTier: BoatTierId;
  vesselPrompt: string | null;
  activeWaypoint: MapWaypoint | null;
  mapStamps: MapStampRecord[];
  mapVessels: Array<{ id: string; kind: 'rowboat' | 'ship'; name: string; x: number; z: number }>;
  activeTaming: ActiveTamingHudState | null;
  combat?: CombatHudState;
  perfStats?: {
    fps: number;
    frameMs: number;
    worstFrameMs: number;
    drawCalls: number;
    triangles: number;
    geometries: number;
    textures: number;
    renderAvgMs: number;
    renderMaxMs: number;
    topPhases: Array<{ name: string; avgMs: number; maxMs: number }>;
    chunkQueue: number;
    loadedChunks: number;
    particles: number;
  };
}

export interface PersistedProgress {
  hero: HeroId;
  hp: number;
  maxHp?: number;
  hunger?: number;
  level?: number;
  xp?: number;
  skillPoints?: number;
  skillRanks?: Partial<Record<SkillId, number>>;
  skillAwakenings?: Partial<Record<SkillId, number>>;
  hiddenSkillUnlocked?: boolean;
  startingSkillId?: SkillId | null;
  selectedActiveSkillId?: SkillId | null;
  hardWorkProgress?: number;
  hardWorkSkillsEarned?: number;
  foundSkillBookIds?: string[];
  skillBooksLootedCount?: number;
  claimedMilestoneLevels?: number[];
  pendingMilestoneOffers?: MilestoneSkillOffer[];
  coins: number;
  tonics: number;
  candies: number;
  berries: number;
  wheatHarvested: number;
  signets: number;
  banditsDefeated: number;
  dungeonsCleared?: number;
  oresMined?: number;
  equippedWeapon?: 'default' | 'ironGreatsword' | 'runeblade' | 'dragonblade';
  equippedPickaxe?: 'starterPickaxe' | 'ironPickaxe' | 'mythrilPickaxe';
  carriageInspected: boolean;
  girlFound: boolean;
  atmoIndex: number;
  playerX: number;
  playerZ: number;
  worldSeed?: number;
  questDoneIds: string[];
  npcTrust: Record<string, { trust: number; fear: number }>;
  itemCounts?: Partial<Record<ItemId, number>>;
  unlockedBooks?: CraftingBookId[];
  discoveredRecipes?: string[];
  placedBuilds?: PlacedBuildRecord[];
  tamedPets?: TamedPetRecord[];
  minedBlocks?: Record<string, number>;
  removedBlocks?: string[];
  placedBlocks?: Record<string, string>;
  hotbarSlots?: ItemId[];
  selectedHotbarIndex?: number;
  offHandItem?: ItemId | null;
  worldTimeSec?: number;
  bountyBoard?: BountyBoardState;
  unlockedWaystones?: string[];
  discoveredRegions?: string[];
  activeWaypoint?: MapWaypoint | null;
  mapStamps?: MapStampRecord[];
  ownedBoats?: BoatTierId[];
  activeCraftedBoatTier?: BoatTierId;
}
