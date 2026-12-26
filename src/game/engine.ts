import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { gameAudio, type TerrainSurface } from './audio';
import { COMBAT_HOLD_SECONDS, resolveMusicTrack } from './audioDirector';
import {
  getBestCastableSkill,
  getCastableSkillById,
  getOwnedCastSkills,
  getSkillTierFxPalette,
  isHighTierSkill,
} from './combatFxRules';
import { DEFAULT_DISCOVERED_RECIPES, normalizeDiscoveredRecipes } from './craftingRules';
import { createEntityHpSprite, getAnimalStats, updateEntityHpSprite } from './entityHpBar';
import { WorldVisualFxManager } from './visualFx';
import { WeatherFxManager } from './weatherFx';
import {
  GAME_DAY_SECONDS,
  WEATHER_TRANSITION_RATE,
  getGameCalendar,
  getSeasonVisualTint,
  resolveRegionalWeather,
  type WeatherResolvedState,
} from './weatherRules';
import {
  BOUNTY_CAMPS,
  acceptBountyContract,
  claimBountyContract,
  createDefaultBountyBoardState,
  recordBountyKill,
  syncBountyBoardForDay,
  type BountyBoardState,
  type BountyKillEvent,
} from './bountyRules';
import {
  computeBackSwordPose,
  createPlayerLocomotionState,
  createQuadrupedAnimState,
  createSmoothCameraFollowState,
  cycleCameraMode,
  dampCameraBob,
  normalizeCameraMode,
  stepAnimalAiState,
  stepBackFollowCameraYaw,
  stepPlayerLocomotion,
  stepQuadrupedLocomotion,
  stepSmoothedCameraFollow,
  wrapAngleDiff,
  type AnimalAiState,
  type PlayerLocomotionState,
  type QuadrupedAnimState,
  type SmoothCameraFollowState,
} from './locomotionAnim';
import {
  applyAnimalPose,
  applyBackSwordPose,
  applyHorsePose,
  applyHumanoidPose,
  applySeasonFoliageTint,
  createAnimalRig,
  createBarnGroup,
  createBoatGroup,
  createDockPierGroup,
  createHeldItemMesh,
  createHorseRig,
  createHouseGroup,
  createHumanoidRig,
  createMerchantGalleonGroup,
  createRuinArchGroup,
  createShipGroup,
  createShipwreckGroup,
  createTavernGroup,
  createTreeGroup,
  getMergedTreeTemplate,
  createWatchtowerGroup,
  createWaystoneShrineGroup,
  createWellGroup,
  createWreckedCarriage,
  registerTreeTextures,
  setSharedBuildingGlowIntensity,
  updateTreeWind,
  type AnimalRig,
  type HorseRig,
  type HumanoidRig,
  type TreeVariant,
  type WaystoneShrineRig,
} from './models';
import {
  BOAT_CRAFT_TIERS,
  CARRIAGE_SPAWN_SITES,
  EXTRA_SETTLEMENTS,
  FANTASY_CREATURE_STATS,
  HORSE_STABLE_SITES,
  MAX_ACTIVE_CARRIAGES,
  MAX_ACTIVE_FANTASY_CREATURES,
  MAX_ACTIVE_FIELD_BOSSES,
  MERCHANT_SHIP_SPAWNS,
  ROAD_SIGNPOST_SITES,
  SEA_LANES,
  VESSEL_MAX_SUPPLIES,
  VESSEL_PROVISION_RESUPPLY_RADIUS,
  WAYSTONE_TRAVEL_COOLDOWN_SEC,
  buildValidatedDeepWaterLane,
  canAffordFastTravel,
  canCraftBoatTier,
  computeBoatCameraTarget,
  computeFloatingOriginShift,
  computeRowingOarAngles,
  computeVesselSeatWorldPos,
  findSafeDisembarkSpot,
  getBoatTierDef,
  normalizeOwnedBoatTiers,
  portLocalToWorld,
  recoverStuckVessel,
  resolveBaseWaystones,
  resolveChunkFantasySpawns,
  resolveChunkFishingSkiffSite,
  resolveChunkLandmark,
  resolveChunkShipwreckSite,
  resolveCountryAt,
  resolveHarborApproachBuoys,
  resolveSafeVesselSpawnPoint,
  resolveShorelinePortPlacement,
  type ShorelinePortPlacement,
  resolveSupplySpeedFactor,
  resolveWhistleSpawnPoint,
  stepBoatPhysics,
  stepCarriagePhysics,
  stepFantasyCreatureAI,
  stepMerchantShipAlongLane,
  stepVesselSupplies,
  type BoatTierId,
  type CarriageState,
  type ChunkLandmarkSpec,
  type FantasyCreatureAIState,
  type FantasyCreatureKind,
  type VesselClass,
  type VesselState,
  type WaystoneNodeDef,
} from './worldAtlasRules';
import {
  MAX_CUSTOM_STAMPS,
  hasArrivedAtWaypoint,
  sanitizeMapStamps,
  sanitizeMapWaypoint,
  type MapStampKind,
  type MapStampRecord,
  type MapWaypoint,
} from './mapMarkerRules';
import {
  DODGE_SPEED_MULTIPLIER,
  buildCombatHudSnapshot,
  computeDodgeRollAngle,
  computeTelegraphPulse,
  createCombatFeelState,
  getComboDamageMultiplier,
  registerComboHit,
  resolveIncomingHit,
  setBlockState,
  stepCombatFeel,
  triggerCombatPunch,
  triggerOutcomeFlash,
  tryStartDodge,
  type CombatFeelState,
} from './combatFeel';
import {
  attachStoneFoundation,
  createBountyBoardGroup,
  createBridgeGroup,
  createCampsiteGroup,
  createCarriageGroup,
  createCaveEntranceGroup,
  createChannelBuoyGroup,
  createDesertHutGroup,
  createDesertTempleGroup,
  createDungeonGateGroup,
  createFantasyCreatureRig,
  createFountainGroup,
  createGatehouseGroup,
  createGrandHarborComplexGroup,
  createHorseStableGroup,
  createInteriorSceneGroup,
  createIrrigationWheelGroup,
  createKingdomLandmarkGroup,
  createLootCrateGroup,
  createMarketStallGroup,
  createOreVeinGroup,
  createPlayerBuildGroup,
  createPortPropsGroup,
  createRoadSignpostGroup,
  createScarecrowGroup,
  createShrineGroup,
  createSkillBookPedestalGroup,
  createStreetLanternGroup,
  createWindmillGroup,
  setSharedWorldLanternIntensity,
  type CarriageRig,
  type CaveSystemVisual,
  type DungeonChamberVisual,
  type DungeonGateVisual,
  type FantasyCreatureRig,
  type GrandHarborRig,
  type InteriorSceneVisual,
} from './modelsWorldExtra';
import { batchStaticMeshesInGroup } from './staticBatch';
import { AmbientLifeSystem } from './ambientLife';
import {
  buildRoadTravelerStates,
  getCacheRewardSpec,
  resolveBiomeAmbientAudioCue,
  resolveChunkCachePlacements,
  resolveChunkSightlines,
  resolveLanternAtmosphere,
  stepRoadTraveler,
  type CacheKind,
  type RoadTravelerState,
  type SmokeAnchor,
} from './ambientWorldRules';
import {
  STRUCTURE_SPECS,
  buildChunkTerrainGrid,
  evaluateStructurePlacement,
  isClearOfRoadCorridor,
  sampleFinalizedGridBiome,
  sampleFinalizedGridHeight,
  sampleFinalizedGridRoad,
  sampleFinalizedGridWater,
  sampleStructureFootprint,
  type ChunkTerrainGrid,
  type PlacedSpotRecord,
  type WorldStructureKind,
} from './structurePlacement';
import {
  MAX_SPRINT_STAMINA,
  computePhysicsSubsteps,
  createAttackBufferState,
  createJumpAssistState,
  createSprintStaminaState,
  mapScreenDeltaToLocal,
  queueAttackBuffer,
  queueJumpBuffer,
  resolveStepUpAndClimb,
  stepAttackBuffer,
  stepJumpAssistTimers,
  stepSprintStamina,
  type AttackBufferState,
  type JumpAssistState,
  type SprintStaminaState,
} from './traversalPhysics';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type {
  AnimalKind,
  BuildableKind,
  CameraMode,
  CaveBeastKind,
  CraftingBookId,
  DialogueSession,
  DialogueStance,
  DungeonRank,
  HeroId,
  HudSnapshot,
  InteriorKind,
  ItemId,
  MilestoneSkillOffer,
  NpcProfile,
  PersistedProgress,
  PetCommand,
  PlacedBuildRecord,
  SeasonId,
  SkillId,
  TamedPetKind,
  TamedPetRecord,
} from './types';
import {
  MAX_PET_AI_ACTIVE_DIST,
  MAX_TAMED_PETS,
  TAMING_ABANDON_DIST,
  applyPetting,
  computePetBondAttackMultiplier,
  decayTamingTrust,
  getTamingProfile,
  pickBestAvailableBait,
  resolvePetAnchor,
  sanitizeTamedPetRecord,
  stepTamingAttempt,
} from './petSystem';
import {
  ACTIVE_RADIUS,
  ATMO_PRESETS,
  BERRY_COORDS,
  CATACOMBS_POS,
  CHUNK_SIZE,
  CRAFTING_BOOKS,
  CRAFTING_RECIPES,
  DUNGEON_META,
  EMBERVEIN_CAVE_POS,
  FROSTPEAK_POS,
  GORGE_GATE_POS,
  HIGHLAND_CAVE_POS,
  INITIAL_NPCS,
  INITIAL_QUESTS,
  JUNGLE_POS,
  OASIS_POS,
  PASTURE_POS,
  RIVERFORD_POS,
  ROAD_SEGMENTS,
  SOVYONG_POS,
  SUNSCORCH_CAVE_POS,
  WATER_LEVEL,
  classifyWaterZone,
  findNearestBiomeSpot,
  getBiomeAt,
  getBiomeLabel,
  getBridgeCrossingsForSeed,
  getOceanFactor,
  getRoadFactor,
  getTerrainHeight,
  getWaterDepthMeters,
  getWaterFactor,
  isOnBridge,
  randomizeWorldSeed,
  rollCaveDungeonRarity,
  sampleGroundY,
  setWorldSeed,
} from './worldData';
import { createSeededRng, hashChunkWithWorldSeed, sampleClimateAt } from './worldNoise';
import {
  MAX_LAND_WADE_METERS,
  MAX_OXYGEN,
  resolveLandActorWaterMovement,
  stepFishSimulation,
  stepOxygenLevel,
  stepPlayerWaterPhysics,
  type FishSimState,
} from './waterPhysics';
import {
  MAX_ACTIVE_BUBBLE_STREAMS,
  MAX_ACTIVE_CRUISERS,
  MAX_ACTIVE_FISH,
  MAX_ACTIVE_JELLYFISH,
  computeChunkBubbleStreamCandidates,
  computeChunkFishSpawnCandidates,
  computeChunkJellyfishCandidates,
  computeChunkOceanCruiserCandidates,
  createFishRig,
  createJellyfishRig,
  createOceanCruiserRig,
  createUnderwaterAssetCache,
  populateChunkUnderwaterFlora,
  stepJellyfishSimulation,
  stepOceanCruiserSimulation,
  type FishRig,
  type JellyfishRig,
  type JellyfishSimState,
  type OceanBubbleStream,
  type OceanCruiserRig,
  type OceanCruiserSimState,
  type UnderwaterAssetCache,
} from './underwaterEcosystem';
import { getVisibleWorldSpanMeters } from './mapUtils';
import { buildInventoryView, getItemDisplayName } from './inventoryBuilder';
import { MinimapRenderer } from './minimapRenderer';
import {
  BEDROCK_Y,
  BLOCK_GRID_SIZE,
  BLOCK_LAYER_HEIGHT,
  MINING_REACH_METERS,
  SURFACE_BASE_DEPTH,
  computeBlockBreakDrops,
  computeOreHarvest,
  computeSurfaceTopBlockY,
  computeUndergroundTopBlockY,
  getPickaxeStats,
  getTerrainBlockStats,
  getWorldCaveAnchors,
  isNearWorldCaveAnchor,
  isOreBlockKind,
  isPlaceableBlockItem,
  itemToPlaceableBlockKind,
  setWorldCaveAnchors,
  DEFAULT_POST_LAND_GRACE_SEC,
  blockKindToItemId,
  canPerformTerrainMine,
  isPickaxeItem,
  snapToBlockGrid,
  type OreKind,
  type PickaxeTier,
  type TerrainBlockKind,
} from './miningRules';
import {
  collectExposedVoxelMeshes,
  getBlockBottomWorldY,
  getBlockKindAt,
  getBlockTopWorldY,
  getDirtyVoxelChunksForBlock,
  getStandingAndCeilingAt,
  getSurfaceOpenPitLayers,
  hasHorizontalBlockCollision,
  isPlayerPlacedBlock,
  migrateLegacyMinedColumns,
  parseVoxelKey,
  placeVoxelBlock,
  raycastVoxelTarget,
  removeVoxelBlock,
  voxelKey,
  worldYToBlockY,
  type ColumnTerrainInfo,
  type VoxelRaycastResult,
} from './voxelWorld';
import { WorldGenClient, isWorkerResultValid } from './worldGenClient';
import {
  CHUNK_WATER_SEGS,
  computeChunkTerrainPayload,
  decodeVoxelKindByte,
  hydrateChunkTerrainGrid,
  type ChunkPlacementPayload,
  type ChunkTerrainPayload,
  type ExposedVoxelPayload,
} from './worldGenMath';
import {
  HARD_WORK_THRESHOLD,
  MAX_SKILL_AWAKENING,
  MILESTONE_SKILL_LEVELS,
  SKILLS_CATALOG,
  SKILL_BOOKS_CATALOG,
  applyExperienceGain,
  applyHardWorkEffort,
  applyMilestoneOfferChoice,
  attemptAwakenSkill,
  buildSkillViews,
  clampCombinedMoveSpeedMultiplier,
  clampTotalAttackDamage,
  computeHungerDrainRate,
  computeLevelAttackBonus,
  computeMaxHp,
  computeMaxHunger,
  computeSkillBonuses,
  generateMilestoneSkillOffer,
  getAwakeningLabel,
  getSkillTierLabel,
  grantRandomSkillForSource,
  normalizeHeroId,
  rollRandomStartingSkill,
  xpForNextLevel,
  type RollableSkillTier,
} from './progression';

const STORAGE_KEY = 'wall_of_north_progress_v2';
const CAMERA_MODE_KEY = 'wall_of_north_camera_mode_v1';

// Module-scope reusable math helpers (zero per-frame allocations)
const _camDesired = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _rockDummy = new THREE.Object3D();
const _voxelMatrix = new THREE.Matrix4();
const _tempColor = new THREE.Color();
const _weatherBaseFog = new THREE.Color();
const _weatherTargetFog = new THREE.Color();
const _weatherBaseSky = new THREE.Color();
const _weatherTargetSky = new THREE.Color();
const _weatherCurFogTint = new THREE.Color(0xbde3f7);
const _weatherCurSkyTint = new THREE.Color(0x87ceeb);
const _seasonTargetGround = new THREE.Color(0xffffff);
const _seasonTargetSun = new THREE.Color(0xfff5db);
const _seasonTargetHemiGround = new THREE.Color(0x456b17);
const _underwaterFogColor = new THREE.Color(0x0b4f6c);
const _underwaterDeepFogColor = new THREE.Color(0x041e2e);
const _underwaterSkyColor = new THREE.Color(0x073b52);
const _underwaterDeepSkyColor = new THREE.Color(0x02131f);

interface RuntimeFish extends FishSimState {
  id: string;
  chunkKey: string;
  rig: FishRig;
}

interface RuntimeCruiser extends OceanCruiserSimState {
  id: string;
  chunkKey: string;
  rig: OceanCruiserRig;
}

interface RuntimeJellyfish extends JellyfishSimState {
  id: string;
  chunkKey: string;
  rig: JellyfishRig;
}

interface RuntimeBubbleStream extends OceanBubbleStream {
  chunkKey: string;
}

interface ChunkBuildQueueEntry {
  ncx: number;
  ncz: number;
  key: string;
  phase: 'terrain' | 'structures' | 'ecology';
  distSq: number;
  grid?: ChunkTerrainGrid;
}

interface RuntimeNpc extends NpcProfile {
  rig: HumanoidRig;
  waypointIndex: number;
  pauseTimer: number;
  walkTime: number;
  currentActivity: string;
  locomotion: PlayerLocomotionState;
}

type ColliderEntry =
  | { kind: 'circle'; x: number; z: number; r: number; chunkKey: string }
  | { kind: 'aabb'; x: number; z: number; hw: number; hd: number; yaw?: number; chunkKey: string };

interface RuntimeAnimal {
  id: string;
  kind: AnimalKind;
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  yaw: number;
  phase: number;
  radius: number;
  speed: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  hitFlash: number;
  aggro: boolean;
  attackCd: number;
  staggerTimer?: number;
  aggroResistTimer?: number;
  aiState?: AnimalAiState;
  aiTimer?: number;
  grazeBlend?: number;
  herdAlertTimer?: number;
  fleeDirX?: number;
  fleeDirZ?: number;
  rig: AnimalRig;
  animState: QuadrupedAnimState;
  hpSprite?: THREE.Sprite;
  chunkKey?: string;
}

interface RuntimeTamedPet extends TamedPetRecord {
  x: number;
  z: number;
  yaw: number;
  attackCd: number;
  lastPetAtSec?: number;
  petHopTimer?: number;
  parkedForTravel?: boolean;
  phase?: number;
  rig?: AnimalRig;
  fantasyRig?: FantasyCreatureRig;
  animState: QuadrupedAnimState;
  hpSprite?: THREE.Sprite;
}

interface RuntimeBerry {
  id: number;
  mesh: THREE.Mesh;
  dot: THREE.Mesh;
  x: number;
  z: number;
  available: boolean;
  respawnTimer: number;
}

interface ResourceInstanceRef {
  mesh: THREE.InstancedMesh;
  index: number;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  baseScale: THREE.Vector3;
  localOffset?: THREE.Vector3;
}

interface RuntimeResourceNode {
  id: string;
  chunkKey: string;
  kind: 'wood' | 'stone' | 'coal' | 'iron' | 'goldOre' | 'crystal' | 'mythril' | 'herb' | 'crate' | 'wheat' | 'pumpkin';
  x: number;
  z: number;
  hitsLeft: number;
  maxHits: number;
  cooldown: number;
  mesh: THREE.Object3D;
  instancedRefs?: ResourceInstanceRef[];
  cacheVariant?: CacheKind;
}

interface ChunkLodRecord {
  centerX: number;
  centerZ: number;
  midDetailGroup: THREE.Group;
  rocksMesh: THREE.InstancedMesh;
  shadowTreeInsts: THREE.InstancedMesh[];
}

interface RuntimeChunkRock {
  id: string;
  chunkKey: string;
  mesh: THREE.InstancedMesh;
  index: number;
  x: number;
  z: number;
  baseScale: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  hitsLeft: number;
  maxHits: number;
  broken: boolean;
  collider: ColliderEntry;
}

interface ActiveBlockDamage {
  realmKey: string;
  colKey: string;
  bx: number;
  bz: number;
  blockY: number;
  kind: TerrainBlockKind;
  hitsLeft: number;
  maxHits: number;
}

interface RuntimeSkillBook {
  id: string;
  title: string;
  tier: RollableSkillTier;
  biomeHint: string;
  x: number;
  z: number;
  collected: boolean;
  group: THREE.Group;
  bookMesh: THREE.Group;
}

interface RuntimeDoor {
  id: string;
  title: string;
  kind: InteriorKind;
  x: number;
  z: number;
  chunkKey: string;
}

interface RuntimeCaveEntrance {
  id: string;
  title: string;
  seed: number;
  x: number;
  z: number;
  chunkKey: string;
}

interface RuntimeCaveBeast {
  id: number;
  kind: CaveBeastKind;
  name: string;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hitFlash: number;
  attackCd: number;
  rig: THREE.Group;
  hpSprite?: THREE.Sprite;
}

interface RuntimeCaveChest {
  id: string;
  x: number;
  z: number;
  opened: boolean;
  mesh: THREE.Group;
  lid: THREE.Object3D;
}

interface RuntimeDungeonGate {
  id: string;
  rank: DungeonRank;
  x: number;
  z: number;
  chunkKey: string;
  visual: DungeonGateVisual;
}

interface RuntimeVessel extends VesselState {
  chunkKey: string;
  group: THREE.Group;
  sailMesh?: THREE.Mesh;
  jibSailMesh?: THREE.Mesh;
  flagMesh?: THREE.Mesh;
  pennantMesh?: THREE.Mesh;
  wheelPivot?: THREE.Group;
  foamMat?: THREE.MeshBasicMaterial;
  wakeRingMesh?: THREE.Mesh;
  bowWaveGroup?: THREE.Group;
  seatLocal?: { x: number; y: number; z: number };
  lanternMat?: THREE.MeshStandardMaterial;
  oarLeftPivot?: THREE.Group;
  oarRightPivot?: THREE.Group;
  crewGroup?: THREE.Group;
  crewFigures?: THREE.Object3D[];
  brazierFlame?: THREE.Mesh;
  supplies: number;
  isMerchant?: boolean;
  laneId?: string;
  validatedWaypoints?: Array<{ x: number; z: number }>;
  laneProgress?: number;
  laneDirection?: 1 | -1;
  laneSpeed?: number;
  wakeAccum: number;
  distantTickAccum?: number;
}

interface RuntimeShipwreck {
  id: string;
  x: number;
  z: number;
  lootX: number;
  lootZ: number;
  salvageLabel: string;
  looted: boolean;
  chunkKey: string;
  lanternMat: THREE.MeshStandardMaterial;
}

interface RuntimeDockmaster {
  id: string;
  portId: string;
  portName: string;
  x: number;
  z: number;
  quayYaw: number;
  shipBerthX: number;
  shipBerthZ: number;
  boatBerthX: number;
  boatBerthZ: number;
  chunkKey: string;
}

interface RuntimeCarriage extends CarriageState {
  chunkKey: string;
  rig: CarriageRig;
}

interface RuntimeWaystone extends WaystoneNodeDef {
  chunkKey: string;
  rig: WaystoneShrineRig;
}

interface RuntimeBandit {
  id: number;
  name: string;
  campId: string;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hitFlash: number;
  attackCd: number;
  rig: HumanoidRig;
  hpSprite?: THREE.Sprite;
}

interface RuntimeDungeonMonster {
  id: number;
  name: string;
  isBoss: boolean;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hitFlash: number;
  attackCd: number;
  rig: HumanoidRig;
}

interface RuntimeFantasyCreature {
  id: string;
  chunkKey: string;
  kind: FantasyCreatureKind;
  isBoss: boolean;
  label: string;
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  yaw: number;
  phase: number;
  hp: number;
  maxHp: number;
  damage: number;
  xpReward: number;
  coinReward: number;
  dropItem: 'iron' | 'tonic' | 'signet' | 'berry';
  alive: boolean;
  hitFlash: number;
  staggerTimer?: number;
  aggroResistTimer?: number;
  ai: FantasyCreatureAIState;
  rig: FantasyCreatureRig;
  hpSprite: THREE.Sprite;
}

interface ChunkSimRecord {
  lastVisit: number;
  catchupCount: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onToast: (message: string) => void;
  onDialogueChange: (session: DialogueSession | null) => void;
  onClimaxTriggered: () => void;
  onOpenCraftingModal: (initialTab?: 'workbench' | 'recipeBook' | 'shipyard') => void;
  onOpenBountyBoard: () => void;
  onWebGlStatus: (available: boolean, reason?: string) => void;
}

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if ((obj as THREE.InstancedMesh).isInstancedMesh) {
      (obj as THREE.InstancedMesh).dispose();
    }
    if (mesh.geometry && !mesh.geometry.userData?.shared) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const disposeMat = (m: THREE.Material) => {
        if (!m.userData?.shared) {
          const matAny = m as unknown as Record<string, unknown>;
          for (const texKey of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
            const tex = matAny[texKey] as THREE.Texture | undefined;
            if (tex && tex.isTexture && !tex.userData?.shared) {
              tex.dispose();
            }
          }
          m.dispose();
        }
      };
      if (Array.isArray(mesh.material)) {
        for (const m of mesh.material) {
          disposeMat(m);
        }
      } else {
        disposeMat(mesh.material);
      }
    }
  });
}

function removeByChunkKey<T extends { chunkKey?: string }>(arr: T[], key: string): void {
  let write = 0;
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    if (item.chunkKey !== key) {
      arr[write++] = item;
    }
  }
  arr.length = write;
}

function removeDead<T extends { alive: boolean }>(arr: T[]): void {
  let write = 0;
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    if (item.alive) {
      arr[write++] = item;
    }
  }
  arr.length = write;
}

const DEFAULT_HOTBAR_SLOTS: ItemId[] = [
  'starterPickaxe',
  'weapon',
  'dirt',
  'stone',
  'wood',
  'torchKit',
  'berry',
  'tonic',
  'grass',
];

function makeDefaultItemCounts(): Record<ItemId, number> {
  return {
    weapon: 1,
    ironGreatsword: 0,
    runeblade: 0,
    dragonblade: 0,
    starterPickaxe: 1,
    ironPickaxe: 0,
    mythrilPickaxe: 0,
    wardenShield: 0,
    mythrilPlate: 0,
    tonic: 1,
    elixir: 0,
    candy: 1,
    berry: 2,
    wheat: 0,
    pumpkin: 0,
    rawMeat: 0,
    cookedMeat: 0,
    bread: 0,
    bone: 0,
    wood: 4,
    stone: 4,
    grass: 2,
    dirt: 6,
    coal: 0,
    iron: 0,
    goldOre: 0,
    mythril: 0,
    herb: 1,
    crystal: 0,
    hide: 0,
    signet: 0,
    dungeonKey: 0,
    campfireKit: 0,
    torchKit: 2,
    cabinKit: 0,
    watchtowerKit: 0,
    shrineKit: 0,
    bridgeKit: 0,
  };
}

export class NorthWallEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envMapTex: THREE.Texture | null = null;
  private textures: ProceduralTextureSet | null = null;
  private isSoftwareGl = false;

  private overworldGroup = new THREE.Group();
  private chunksGroup = new THREE.Group();
  private entitiesGroup = new THREE.Group();
  private placedBuildsGroup = new THREE.Group();
  private worldExcavationGroup = new THREE.Group();
  private realmExcavationGroup = new THREE.Group();
  private interiorGroup = new THREE.Group();
  private caveGroup = new THREE.Group();
  private dungeonGroup = new THREE.Group();
  private petsGroup = new THREE.Group();

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private caveTorchLight = new THREE.PointLight(0xffb454, 0, 34, 1.45);

  private mokshRig!: HumanoidRig;
  private horseRig!: HorseRig;
  private npcs: RuntimeNpc[] = [];
  private worldAnimals: RuntimeAnimal[] = [];
  private chunkAnimals: RuntimeAnimal[] = [];
  private chunkFish: RuntimeFish[] = [];
  private chunkCruisers: RuntimeCruiser[] = [];
  private chunkJellyfish: RuntimeJellyfish[] = [];
  private chunkBubbleStreams: RuntimeBubbleStream[] = [];
  private oceanBubblePoolMesh: THREE.InstancedMesh | null = null;
  private oceanBubbleDummy = new THREE.Object3D();
  private chunkTerrainGrids = new Map<string, ChunkTerrainGrid>();
  private columnInfoCache = new Map<string, ColumnTerrainInfo>();
  private chunkStageQueue: ChunkBuildQueueEntry[] = [];
  private chunkUnloadQueue: string[] = [];
  private deferredPropQueue: Array<{ chunkKey: string; run: () => void }> = [];
  private worldGenClient = new WorldGenClient();
  private neededChunkKeys = new Set<string>();
  private completedTerrainPayloads = new Map<string, ChunkTerrainPayload>();
  private inFlightTerrainKeys = new Set<string>();
  private completedPlacementPayloads = new Map<string, ChunkPlacementPayload>();
  private inFlightPlacementKeys = new Set<string>();
  private dirtyVoxelChunks = new Set<string>();
  private voxelWorkerInFlight = false;
  private chunkLodRecords = new Map<string, ChunkLodRecord>();
  private lodTickAccum = 0;
  private ambientLife = new AmbientLifeSystem();
  private smokeAnchors: SmokeAnchor[] = [];
  private campfireFlames: Array<{ chunkKey: string; mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  private cacheGlints: Array<{ chunkKey: string; nodeId: string; x: number; y: number; z: number; colorHex: number; cooldown: number }> = [];
  private dynamicLanternMat: THREE.MeshStandardMaterial | null = null;
  private ambientPoiAssets: {
    stoneMat: THREE.MeshStandardMaterial;
    woodMat: THREE.MeshStandardMaterial;
    ironMat: THREE.MeshStandardMaterial;
    flameMat: THREE.MeshStandardMaterial;
    mossMat: THREE.MeshStandardMaterial;
    chestGoldMat: THREE.MeshStandardMaterial;
    stoneGeo: THREE.BufferGeometry;
    logGeo: THREE.BufferGeometry;
    flameGeo: THREE.BufferGeometry;
    pillarGeo: THREE.BufferGeometry;
    lintelGeo: THREE.BufferGeometry;
    plinthGeo: THREE.BufferGeometry;
    torsoGeo: THREE.BufferGeometry;
    headGeo: THREE.BufferGeometry;
    cartBedGeo: THREE.BufferGeometry;
    wheelGeo: THREE.BufferGeometry;
    glowRingGeo: THREE.BufferGeometry;
    glowCyanMat: THREE.MeshBasicMaterial;
    glowGoldMat: THREE.MeshBasicMaterial;
    glowSkyMat: THREE.MeshBasicMaterial;
    crateGeo: THREE.BufferGeometry;
    postGeo: THREE.BufferGeometry;
    armGeo: THREE.BufferGeometry;
    lampGeo: THREE.BufferGeometry;
  } | null = null;
  private biomePropAssets: {
    basaltMat: THREE.MeshStandardMaterial;
    magmaMat: THREE.MeshStandardMaterial;
    blackFlagMat: THREE.MeshStandardMaterial;
    iceMat: THREE.MeshStandardMaterial;
    snowDriftMat: THREE.MeshStandardMaterial;
    runeCyanMat: THREE.MeshStandardMaterial;
    toriiMat: THREE.MeshStandardMaterial;
    mossStoneMat: THREE.MeshStandardMaterial;
    manaBlossomMat: THREE.MeshStandardMaterial;
    manaTealMat: THREE.MeshStandardMaterial;
    sandMonolithMat: THREE.MeshStandardMaterial;
    basaltGeo: THREE.BufferGeometry;
    crystalGeo: THREE.BufferGeometry;
    poleGeo: THREE.BufferGeometry;
    bannerGeo: THREE.BufferGeometry;
    iceSpireGeo: THREE.BufferGeometry;
    snowRidgeGeo: THREE.BufferGeometry;
    pillarGeo: THREE.BufferGeometry;
    lintelGeo: THREE.BufferGeometry;
    flowerGeo: THREE.BufferGeometry;
    stemGeo: THREE.BufferGeometry;
  } | null = null;
  private roadTravelers: Array<{
    state: RoadTravelerState;
    rig: HumanoidRig;
    locomotion: PlayerLocomotionState;
  }> = [];
  private ambientAudioTimer = 2.5;
  private ambientTickAccum = 0;
  private tamedPets: RuntimeTamedPet[] = [];
  private activeTaming: {
    targetType: 'animal' | 'fantasy';
    animal?: RuntimeAnimal;
    fantasy?: RuntimeFantasyCreature;
    kind: TamedPetKind;
    label: string;
    trust: number;
  } | null = null;
  private berries: RuntimeBerry[] = [];
  private skillBooks: RuntimeSkillBook[] = [];
  private resourceNodes: RuntimeResourceNode[] = [];
  private chunkRocks: RuntimeChunkRock[] = [];
  private worldDoors: RuntimeDoor[] = [];
  private caveEntrances: RuntimeCaveEntrance[] = [];
  private dungeonGates: RuntimeDungeonGate[] = [];
  private vessels: RuntimeVessel[] = [];
  private activeVesselId: string | null = null;
  private readonly waystoneDefs: WaystoneNodeDef[] = resolveBaseWaystones();
  private waystoneShrines: RuntimeWaystone[] = [];
  private unlockedWaystones = new Set<string>(['harsania']);
  private discoveredRegions = new Set<string>(['harsania']);
  private fastTravelCooldownSec = 0;
  private lastCountryId = 'harsania';
  private regionBanner: { name: string; subtitle: string; accentHex: string; timer: number } | null = null;
  private fantasyCreatures: RuntimeFantasyCreature[] = [];
  private chunkLandmarks = new Map<string, ChunkLandmarkSpec>();
  private worldRenderOriginX = 0;
  private worldRenderOriginZ = 0;
  private readonly vesselGroup = new THREE.Group();
  private readonly carriageGroup = new THREE.Group();
  private carriages: RuntimeCarriage[] = [];
  private activeCarriageId: string | null = null;
  private merchantShipsSpawned = false;
  private harborComplexes: Array<{
    x: number;
    z: number;
    quayYaw: number;
    chunkKey: string;
    rig: GrandHarborRig;
    phase: number;
  }> = [];
  private harborBuoys: Array<{
    x: number;
    z: number;
    chunkKey: string;
    group: THREE.Group;
    phase: number;
  }> = [];
  private harborDockmasters: RuntimeDockmaster[] = [];
  private resolvedHarbors = new Map<string, ShorelinePortPlacement>();
  private vesselOnlyColliders: ColliderEntry[] = [];
  private shipwrecks: RuntimeShipwreck[] = [];
  private lootedShipwrecks = new Set<string>();
  private ownedBoats: BoatTierId[] = ['raft_skiff'];
  private activeCraftedBoatTier: BoatTierId = 'raft_skiff';
  private isNavigableWater = (wx: number, wz: number): boolean =>
    getWaterFactor(wx, wz, this.worldSeed) > 0.12 ||
    getOceanFactor(wx, wz, this.worldSeed) > 0.08 ||
    getWaterDepthMeters(wx, wz, this.worldSeed) > 0.25;
  private boatRowPhase = 0;
  private rowSplashAccum = 0;
  private activeSteerInput = 0;
  private vesselStuckTimer = 0;
  private vesselBoostBurstTimer = 0;
  private cameraHorizonRoll = 0;
  private static readonly MAX_DOCKABLE_VESSELS = 16;
  private activeWaypoint: MapWaypoint | null = null;
  private mapStamps: MapStampRecord[] = [];
  private waypointBeaconGroup = new THREE.Group();
  private waypointBeaconDiamond: THREE.Mesh | null = null;
  private waypointBeaconBeamMat: THREE.MeshBasicMaterial | null = null;
  private bandits: RuntimeBandit[] = [];
  private readonly bountyBoardPos = { x: -4.6, z: 4.6 };
  private spinningWheels: { mesh: THREE.Object3D; axis: 'x' | 'z'; speed: number; chunkKey: string }[] = [];
  private loadedChunks = new Map<string, THREE.Group>();
  private chunkGroundMeshes = new Map<
    string,
    {
      geo: THREE.PlaneGeometry;
      centerX: number;
      centerZ: number;
      baseY: Float32Array;
      baseColors: Float32Array;
    }
  >();
  private plazaPadMesh: {
    geo: THREE.PlaneGeometry;
    baseY: Float32Array;
  } | null = null;
  private realmFloorMesh: {
    geo: THREE.BufferGeometry;
    offsetX: number;
    offsetZ: number;
    baseY: Float32Array;
  } | null = null;
  private removedBlocks = new Set<string>();
  private placedBlocks = new Map<string, TerrainBlockKind>();
  private voxelBlockGeo = new THREE.BoxGeometry(
    BLOCK_GRID_SIZE * 1.005,
    BLOCK_LAYER_HEIGHT * 1.005,
    BLOCK_GRID_SIZE * 1.005,
  );
  private voxelCrustGeo = new THREE.BoxGeometry(
    BLOCK_GRID_SIZE * 1.005,
    BLOCK_LAYER_HEIGHT * 0.96,
    BLOCK_GRID_SIZE * 1.005,
  );
  private torchStickGeo = new THREE.BoxGeometry(0.2, 0.72, 0.2);
  private torchFlameGeo = new THREE.BoxGeometry(0.28, 0.26, 0.28);
  private voxelMaterials = new Map<TerrainBlockKind, THREE.MeshStandardMaterial>();
  private worldVoxelGroup = new THREE.Group();
  private realmVoxelGroup = new THREE.Group();
  private voxelTorchLights: THREE.PointLight[] = [];
  private activeTorchPositions: Array<{ x: number; y: number; z: number; phase: number }> = [];
  private torchEmberAccum = 0;
  private voxelDirty = true;
  private lastVoxelRebuildPos = { x: 9999, z: 9999, realm: '' };
  private playerTorchLight = new THREE.PointLight(0xffa940, 0, 24, 1.25);

  private fppHandsGroup = new THREE.Group();
  private fppLeftArm = new THREE.Group();
  private fppRightArm = new THREE.Group();
  private fppLeftMount = new THREE.Group();
  private fppRightMount = new THREE.Group();
  private lastRightVisualKey = '';
  private lastLeftVisualKey = '';
  private lastBackVisualKey = '';
  private swordDrawHoldTimer = 0;
  private backSwordDrawBlend = 0;
  private mokshSwordMesh: THREE.Group | null = null;
  private mokshSwordSocket: 'back' | 'hand' = 'back';
  private static readonly SWORD_SHEATH_DELAY_SEC = 2.0;

  private activeBlockDamage: ActiveBlockDamage | null = null;
  private postLandGraceTimer = 0;
  private removeBlockTimer = 0;
  private blockHighlightMesh!: THREE.LineSegments;
  private blockHighlightMat!: THREE.LineBasicMaterial;
  private mobTargetRingMesh!: THREE.Mesh;
  private mobTargetRingMat!: THREE.MeshBasicMaterial;
  private placePreviewMesh!: THREE.LineSegments;
  private placePreviewMat!: THREE.LineBasicMaterial;
  private placePreviewFillMesh!: THREE.Mesh;
  private placePreviewFillMat!: THREE.MeshBasicMaterial;
  private bedrockFlashTimer = 0;
  private lastHighlightKey = '';
  private lastTargetBlockInfo: HudSnapshot['targetBlock'] = null;
  private aimRayScratch = { ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: 0 };
  private aimRayCache: {
    valid: boolean;
    realmKey: string;
    loc: string;
    mut: number;
    maxDist: number;
    ox: number;
    oy: number;
    oz: number;
    dx: number;
    dy: number;
    dz: number;
    result: VoxelRaycastResult | null;
  } = {
    valid: false,
    realmKey: '',
    loc: '',
    mut: -1,
    maxDist: 0,
    ox: 0,
    oy: 0,
    oz: 0,
    dx: 0,
    dy: 0,
    dz: 0,
    result: null,
  };
  private targetMobCache: {
    valid: boolean;
    ts: number;
    loc: string;
    px: number;
    pz: number;
    cyaw: number;
    cpitch: number;
    range: number;
    result: HudSnapshot['targetMob'];
    worldPos: { x: number; z: number; hostile: boolean } | null;
  } = {
    valid: false,
    ts: -99,
    loc: '',
    px: 0,
    pz: 0,
    cyaw: 0,
    cpitch: 0,
    range: 0,
    result: null,
    worldPos: null,
  };
  private lastHighlightNums = {
    loc: '',
    cam: '',
    px: 999999,
    py: 999999,
    pz: 999999,
    yaw: 999999,
    cyaw: 999999,
    cpitch: 999999,
    fpitch: 999999,
    mut: -1,
    flash: -1,
    place: -1,
    placeKind: '',
    dmgCol: '',
    dmgY: -999,
    dmgHits: -1,
  };
  private lastSunX = 999999;
  private lastSunY = 999999;
  private lastSunZ = 999999;
  private lastStreamCx = 999999;
  private lastStreamCz = 999999;
  private lastSaveSignature = '';
  private frameCounter = 0;
  private isTouchDevice = false;
  private smoothFrameMs = 16.7;
  private lastRawFrameMs = 16.7;
  private lastGlitchWarnMs = 0;
  private perfProfilerEnabled = false;
  private perfWindowStartMs = 0;
  private perfFrames = 0;
  private perfWorstFrameMs = 0;
  private perfRenderSumMs = 0;
  private perfRenderMaxMs = 0;
  // Phase indices: 0=terrain, 1=chunk meshing, 2=physics, 3=AI, 4=water, 5=audio, 6=HUD
  private readonly perfPhaseNames = [
    'terrain',
    'chunk meshing',
    'physics',
    'AI',
    'water',
    'audio',
    'HUD',
  ] as const;
  private readonly perfPhaseSumMs = new Float64Array(7);
  private readonly perfPhaseMaxMs = new Float64Array(7);
  private readonly perfPhaseFrameMs = new Float64Array(7);
  private perfReport: NonNullable<HudSnapshot['perfStats']> = {
    fps: 60,
    frameMs: 16.7,
    worstFrameMs: 16.7,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
    renderAvgMs: 0,
    renderMaxMs: 0,
    topPhases: [],
    chunkQueue: 0,
    loadedChunks: 0,
    particles: 0,
  };
  private eventsBound = false;
  private contextListenersBound = false;
  private wasSwimming = false;
  private perfDistScale = 1.0;
  private readonly sampleSmoothSurfaceYFn = (wx: number, wz: number) => {
    const base = sampleGroundY(wx, wz, 0, this.worldSeed);
    const harborDeck = this.getHarborDeckY(wx, wz);
    return harborDeck !== null ? Math.max(base, harborDeck) : base;
  };
  private readonly sampleWeatherSurfaceYFn = (wx: number, wz: number) =>
    Math.max(WATER_LEVEL, sampleGroundY(wx, wz, 0, this.worldSeed));
  private cachedVoxelQueryCtx: {
    realmKey: string;
    locationMode: 'world' | 'interior' | 'cave' | 'dungeon';
    worldSeed: number;
    removedBlocks: Set<string>;
    placedBlocks: Map<string, TerrainBlockKind>;
    getColumnInfo: (bx: number, bz: number) => ColumnTerrainInfo;
    sampleSmoothSurfaceY: ((wx: number, wz: number) => number) | undefined;
  } | null = null;
  private shadowsEnabled(): boolean {
    return !this.isSoftwareGl && !this.isTouchDevice;
  }
  private worldMutationsCount = 0;
  private discoveredChunks = new Set<string>(['0,0']);
  private chunkSimData = new Map<string, ChunkSimRecord>();
  private chunkAssetCache: {
    groundMatCap: THREE.MeshStandardMaterial;
    groundMatWild: THREE.MeshStandardMaterial;
    waterMat: THREE.ShaderMaterial;
    rockGeo: THREE.BufferGeometry;
    rockMat: THREE.MeshStandardMaterial;
    herbLeafMat: THREE.MeshStandardMaterial;
    herbBloomMat: THREE.MeshStandardMaterial;
    herbStemGeo: THREE.BufferGeometry;
    herbFlowerGeo: THREE.BufferGeometry;
    soilMat: THREE.MeshStandardMaterial;
    wheatMat: THREE.MeshStandardMaterial;
    soilGeo: THREE.BufferGeometry;
    wheatGeo: THREE.BufferGeometry;
  } | null = null;
  private underwaterAssets: UnderwaterAssetCache | null = null;

  private overworldColliders: ColliderEntry[] = [];
  private interiorColliders: ColliderEntry[] = [];
  private caveColliders: ColliderEntry[] = [];
  private dungeonColliders: ColliderEntry[] = [];

  private placedBuilds: PlacedBuildRecord[] = [];
  private openedInteriorChests = new Set<string>();
  private openedCaveChests = new Set<string>();

  // Active Interior / Cave / Dungeon state
  private locationMode: 'world' | 'interior' | 'cave' | 'dungeon' = 'world';
  private returnWorldPos = { x: 0, z: 8, yaw: 0 };
  private returnCavePos = { x: 0, z: 0, yaw: 0 };
  private dungeonEntrySource: 'world' | 'cave' = 'world';

  private activeInterior: {
    id: string;
    title: string;
    kind: InteriorKind;
    visual: InteriorSceneVisual;
    chestOpened: boolean;
    hasChest: boolean;
  } | null = null;

  private activeCave: {
    id: string;
    title: string;
    seed: number;
    visual: CaveSystemVisual;
    ores: RuntimeResourceNode[];
    beasts: RuntimeCaveBeast[];
    chests: RuntimeCaveChest[];
    gates: RuntimeDungeonGate[];
  } | null = null;

  private activeDungeon: {
    gateId: string;
    rank: DungeonRank;
    title: string;
    bossName: string;
    bossMaxHp: number;
    visual: DungeonChamberVisual;
    monsters: RuntimeDungeonMonster[];
    cleared: boolean;
    chestClaimed: boolean;
  } | null = null;

  private lastFramePerfMs = 0;
  private elapsedSec = 0;
  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private hudSyncAccum = 0;
  private saveAccum = 0;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private minimapRenderer = new MinimapRenderer();
  private minimapZoomIndex = 1;
  private static readonly MINIMAP_SCALES = [0.68, 0.42, 0.24] as const;

  private keys: Record<string, boolean> = {};
  private moveCodes = new Set<string>();
  private shiftHeld = false;
  private sprintToggled = false;
  private sprintStamina: SprintStaminaState = createSprintStaminaState();
  private combatFeel: CombatFeelState = createCombatFeelState();
  private blockKeyHeld = false;
  private blockMouseHeld = false;
  private jumpAssist: JumpAssistState = createJumpAssistState();
  private uiPaused = false;
  private cameraMode: CameraMode = 'tpp';
  private freeLook360 = false;
  private camYaw = 0;
  private manualCameraHoldTimer = 0;
  private camPitch = 0.58;
  private fppPitch = 0.02;
  private camFollowState: SmoothCameraFollowState = createSmoothCameraFollowState();
  private stepAccum = 0;
  private swordComboStep = 0;
  private lastSwordSwingMs = 0;
  private interiorGraceTimer = 0;
  private isDraggingMouse = false;
  private lastMinimapX = 999999;
  private lastMinimapZ = 999999;
  private lastMinimapYaw = 999999;
  private lastMinimapLoc = '';
  private lastMinimapZoom = -1;
  private minimapIdleAccum = 0;
  private prevMouse = { x: 0, y: 0 };
  private mouseDownPos = { x: 0, y: 0 };
  private mouseMovedDist = 0;
  private hasPrevFreeMouse = false;
  private touchMoveVec = { x: 0, z: 0 };
  private touchMoveSprint = false;
  private touchSwimUp = false;
  private touchSwimDown = false;
  private ctrlHeld = false;
  private attackHold = false;
  private mouseHoldAttack = false;
  private mouseHoldTimer = 0;
  private swipeTouchId: number | null = null;
  private lastSwipePos = { x: 0, y: 0 };
  private touchLookVel = { x: 0, y: 0 };
  private rotatedLandscape = false;
  private attackBuffer: AttackBufferState = createAttackBufferState();
  private activeDialogueNpcId: string | null = null;
  private savedNpcTrust: Record<string, { trust: number; fear: number }> | null = null;
  private combatHoldTimer = 0;
  private visualFx = new WorldVisualFxManager();
  private weatherFx = new WeatherFxManager();
  private activeWeather: WeatherResolvedState = resolveRegionalWeather({
    x: 0,
    z: 8,
    biome: 'village',
    elapsedSec: 0,
    locationMode: 'world',
    atmoFogNear: ATMO_PRESETS[0].fogNear,
    atmoFogFar: ATMO_PRESETS[0].fogFar,
    atmoIndex: 0,
  });
  private lastNotifiedWeatherKey = 'world:clear';
  private lastAppliedSeason: SeasonId | null = null;
  private thunderFlashTimer = 0;
  private nextThunderDelay = 9;
  private activeSkillCooldown = 0;
  private oxygen = MAX_OXYGEN;
  private isHeadUnderwater = false;
  private isCameraUnderwater = false;
  private lastDrownToastAt = -99;

  private updateDynamicAudio(dt = 0): void {
    if (dt > 0 && this.combatHoldTimer > 0) {
      this.combatHoldTimer = Math.max(0, this.combatHoldTimer - dt);
    }

    let hasActiveThreat = false;
    if (this.locationMode === 'dungeon' && this.activeDungeon) {
      hasActiveThreat = !this.activeDungeon.cleared;
    } else if (this.locationMode === 'cave' && this.activeCave) {
      hasActiveThreat = this.activeCave.beasts.some(
        (b) => b.alive && Math.hypot(b.x - this.player.x, b.z - this.player.z) < 15,
      );
    } else if (this.locationMode === 'world') {
      const threatSight = Math.max(8, this.activeWeather.mobAggroRange);
      hasActiveThreat = this.bandits.some(
        (b) => b.alive && Math.hypot(b.x - this.player.x, b.z - this.player.z) < threatSight,
      );
      if (!hasActiveThreat) {
        for (let i = 0; i < this.worldAnimals.length; i++) {
          const a = this.worldAnimals[i];
          if (a.alive && a.aggro && Math.hypot(a.x - this.player.x, a.z - this.player.z) < threatSight) {
            hasActiveThreat = true;
            break;
          }
        }
      }
      if (!hasActiveThreat) {
        for (let i = 0; i < this.chunkAnimals.length; i++) {
          const a = this.chunkAnimals[i];
          if (a.alive && a.aggro && Math.hypot(a.x - this.player.x, a.z - this.player.z) < threatSight) {
            hasActiveThreat = true;
            break;
          }
        }
      }
    }

    const biome = this.locationMode === 'world' ? getBiomeAt(this.player.x, this.player.z, this.worldSeed) : 'village';
    const track = resolveMusicTrack({
      locationMode: this.locationMode,
      biome,
      dungeonCleared: Boolean(this.activeDungeon?.cleared),
      hasActiveThreat,
      combatHoldTimer: this.combatHoldTimer,
    });
    const audioBiome =
      this.locationMode === 'world' && this.activeWeather.kind === 'snowstorm' ? 'tundra' : biome;
    gameAudio.setMusicState(track, audioBiome);
    gameAudio.setWeatherState(this.activeWeather.kind, {
      intensity: this.activeWeather.intensity,
      sheltered: this.locationMode !== 'world',
      underwater: this.isHeadUnderwater,
    });
  }

  private clearCombatTransientFlags(): void {
    this.attackHold = false;
    this.mouseHoldAttack = false;
    this.mouseHoldTimer = 0;
    this.attackBuffer.bufferTimer = 0;
    this.sprintToggled = false;
    this.player.attackTimer = 0;
    this.player.offAttackTimer = 0;
    this.combatHoldTimer = 0;
    this.lastHighlightKey = '';
    this.lastTargetBlockInfo = null;
    this.blockKeyHeld = false;
    this.blockMouseHeld = false;
    this.combatFeel.outcomeFlashTimer = 0;
    this.combatFeel.lastOutcome = null;
    setBlockState(this.combatFeel, false);
  }

  private clearLookAndPointerState(): void {
    this.isDraggingMouse = false;
    this.mouseHoldAttack = false;
    this.mouseHoldTimer = 0;
    this.mouseMovedDist = 0;
    this.hasPrevFreeMouse = false;
    this.swipeTouchId = null;
    this.touchLookVel.x = 0;
    this.touchLookVel.y = 0;
    this.attackHold = false;
    this.attackBuffer.bufferTimer = 0;
    this.blockMouseHeld = false;
    setBlockState(this.combatFeel, this.blockKeyHeld);
  }

  public clearInputs = (): void => {
    this.moveCodes.clear();
    this.keys = {};
    this.shiftHeld = false;
    this.ctrlHeld = false;
    this.blockKeyHeld = false;
    this.touchMoveVec.x = 0;
    this.touchMoveVec.z = 0;
    this.touchMoveSprint = false;
    this.touchSwimUp = false;
    this.touchSwimDown = false;
    this.clearLookAndPointerState();
    this.combatFeel.outcomeFlashTimer = 0;
    this.combatFeel.lastOutcome = null;
    setBlockState(this.combatFeel, false);
  };

  public setUiPaused(paused: boolean): void {
    this.uiPaused = paused;
    if (paused) {
      this.clearInputs();
      this.clearCombatTransientFlags();
      this.setFreeLook360(false);
    }
    gameAudio.setMusicPaused(paused || (typeof document !== 'undefined' && document.hidden));
  }

  public setPerfProfilerEnabled(enabled: boolean): void {
    this.perfProfilerEnabled = enabled;
    if (enabled) {
      this.perfWindowStartMs = typeof performance !== 'undefined' ? performance.now() : 0;
      this.perfFrames = 0;
      this.perfWorstFrameMs = 0;
      this.perfRenderSumMs = 0;
      this.perfRenderMaxMs = 0;
      this.perfPhaseSumMs.fill(0);
      this.perfPhaseMaxMs.fill(0);
      this.perfPhaseFrameMs.fill(0);
      this.emitHud();
    }
  }

  private player = {
    x: 0,
    z: 8,
    worldY: 0.22,
    yaw: Math.PI,
    yOffset: 0,
    vy: 0,
    grounded: true,
    animTime: 0,
    attackTimer: 0,
    offAttackTimer: 0,
  };
  private playerLocomotion: PlayerLocomotionState = createPlayerLocomotionState(Math.PI);

  private horseEntity = {
    x: 5,
    z: 6,
    yaw: 0.6,
    hp: 120,
    maxHp: 120,
    whistlingToPlayer: false,
    hpSprite: undefined as THREE.Sprite | undefined,
  };
  private horseAnimState: QuadrupedAnimState = createQuadrupedAnimState(5, 6, 0.6, 0);

  private state = {
    hero: 'moksh' as HeroId,
    mounted: false,
    hp: 100,
    maxHp: 100,
    hunger: 100,
    maxHunger: 100,
    level: 1,
    xp: 0,
    skillPoints: 1,
    skillRanks: {} as Partial<Record<SkillId, number>>,
    skillAwakenings: {} as Partial<Record<SkillId, number>>,
    hiddenSkillUnlocked: false,
    startingSkillId: null as SkillId | null,
    selectedActiveSkillId: null as SkillId | null,
    hardWorkProgress: 0,
    hardWorkSkillsEarned: 0,
    foundSkillBookIds: [] as string[],
    skillBooksLootedCount: 0,
    claimedMilestoneLevels: [] as number[],
    pendingMilestoneOffers: [] as MilestoneSkillOffer[],
    coins: 15,
    banditsDefeated: 0,
    dungeonsCleared: 0,
    oresMined: 0,
    equippedWeapon: 'default' as 'default' | 'ironGreatsword' | 'runeblade' | 'dragonblade',
    equippedPickaxe: 'starterPickaxe' as PickaxeTier,
    selectedBuildKind: 'campfire' as BuildableKind | null,
    hotbarSlots: [...DEFAULT_HOTBAR_SLOTS] as ItemId[],
    selectedHotbarIndex: 0,
    offHandItem: 'dirt' as ItemId | null,
    carriageInspected: false,
    girlFound: false,
    atmoIndex: 0,
    worldTimeSec: 0,
    quests: INITIAL_QUESTS.map((q) => ({ ...q })),
    unlockedBooks: ['woodcraft'] as CraftingBookId[],
    discoveredRecipes: [...DEFAULT_DISCOVERED_RECIPES] as string[],
    itemCounts: makeDefaultItemCounts(),
    bountyBoard: createDefaultBountyBoardState(1, 1) as BountyBoardState,
  };

  private worldSeed = randomizeWorldSeed();

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      54,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.2,
      440,
    );

    this.hemiLight = new THREE.HemisphereLight(0xc2e7ff, 0x456b17, 0.95);
    this.sunLight = new THREE.DirectionalLight(0xfff5db, 1.55);
    this.rimLight = new THREE.DirectionalLight(0xbae6fd, 0.45);
  }

  public init(): void {
    setWorldCaveAnchors([
      { x: HIGHLAND_CAVE_POS.x, z: HIGHLAND_CAVE_POS.z, yaw: 0 },
      { x: EMBERVEIN_CAVE_POS.x, z: EMBERVEIN_CAVE_POS.z, yaw: 0 },
      { x: SUNSCORCH_CAVE_POS.x, z: SUNSCORCH_CAVE_POS.z, yaw: 0 },
      { x: GORGE_GATE_POS.x, z: GORGE_GATE_POS.z, yaw: 0.35 },
      { x: CATACOMBS_POS.x + 8, z: CATACOMBS_POS.z - 6, yaw: 0 },
      { x: FROSTPEAK_POS.x, z: FROSTPEAK_POS.z, yaw: 0 },
    ]);
    this.cameraMode = this.loadSavedCameraMode();
    this.isSoftwareGl = detectSoftwareGl();
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl && !this.isTouchDevice,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      this.callbacks.onWebGlStatus(false, err instanceof Error ? err.message : 'WebGL unavailable');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    this.perfDistScale = this.isTouchDevice ? 0.72 : 1.0;
    this.visualFx.setMaxParticles(this.isTouchDevice || this.isSoftwareGl ? 64 : 120);
    renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.isTouchDevice ? 1.0 : 1.25),
    );
    renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = this.shadowsEnabled();
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    renderer.domElement.className = 'block w-full h-full touch-none';
    this.container.innerHTML = '';
    this.container.appendChild(renderer.domElement);
    this.renderer = renderer;

    if (!this.contextListenersBound) {
      renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
      this.contextListenersBound = true;
    }

    if (!this.isTouchDevice && !this.isSoftwareGl) {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      this.envMapTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = this.envMapTex;
      pmremGenerator.dispose();
    }

    const maxAniso = this.isTouchDevice ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());
    this.textures = createProceduralTextures(maxAniso);
    registerTreeTextures(this.textures, this.isTouchDevice);

    this.setupLighting();
    // Subtle translucent 3D waypoint beacon (beam + floating diamond)
    this.waypointBeaconBeamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.55, 68, 8, 1, true),
      this.waypointBeaconBeamMat,
    );
    beam.position.y = 34;
    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.75, 0),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    diamond.scale.set(0.75, 1.35, 0.75);
    diamond.position.y = 5.2;
    this.waypointBeaconDiamond = diamond;
    this.waypointBeaconGroup.add(beam, diamond);
    this.waypointBeaconGroup.visible = false;

    this.overworldGroup.add(
      this.chunksGroup,
      this.entitiesGroup,
      this.vesselGroup,
      this.carriageGroup,
      this.waypointBeaconGroup,
      this.placedBuildsGroup,
      this.worldExcavationGroup,
      this.worldVoxelGroup,
      this.ambientLife.group,
    );
    this.interiorGroup.visible = false;
    this.caveGroup.visible = false;
    this.dungeonGroup.visible = false;
    this.caveTorchLight.position.set(0, 2.2, 8);
    this.caveGroup.add(this.caveTorchLight);
    this.blockHighlightMat = new THREE.LineBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.78,
    });
    const highlightBoxGeo = new THREE.EdgesGeometry(
      new THREE.BoxGeometry(BLOCK_GRID_SIZE * 1.02, BLOCK_LAYER_HEIGHT * 1.02, BLOCK_GRID_SIZE * 1.02),
    );
    this.blockHighlightMesh = new THREE.LineSegments(highlightBoxGeo, this.blockHighlightMat);
    this.blockHighlightMesh.visible = false;
    this.placePreviewMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
    });
    this.placePreviewMesh = new THREE.LineSegments(highlightBoxGeo, this.placePreviewMat);
    this.placePreviewFillMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    });
    const previewFillGeo = new THREE.BoxGeometry(
      BLOCK_GRID_SIZE * 0.99,
      BLOCK_LAYER_HEIGHT * 0.99,
      BLOCK_GRID_SIZE * 0.99,
    );
    this.placePreviewFillMesh = new THREE.Mesh(previewFillGeo, this.placePreviewFillMat);
    this.placePreviewMesh.add(this.placePreviewFillMesh);
    this.placePreviewMesh.visible = false;
    this.mobTargetRingMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.mobTargetRingMesh = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.84, 24), this.mobTargetRingMat);
    this.mobTargetRingMesh.rotation.x = -Math.PI / 2;
    this.mobTargetRingMesh.visible = false;
    this.setupFppDualHands();
    this.scene.add(
      this.camera,
      this.overworldGroup,
      this.interiorGroup,
      this.caveGroup,
      this.dungeonGroup,
      this.realmExcavationGroup,
      this.realmVoxelGroup,
      this.petsGroup,
      this.blockHighlightMesh,
      this.mobTargetRingMesh,
      this.placePreviewMesh,
      this.playerTorchLight,
      this.visualFx.group,
      this.weatherFx.group,
    );
    this.applyAtmosphere(this.state.atmoIndex);

    this.loadProgress();
    this.preResolveHarbors();
    const rolledStarter = this.ensureStartingSkillRolled();
    this.player.worldY = this.getStandingFloorY(this.player.x, this.player.z, 0.02);
    this.buildWorldActors();
    this.syncHeroDualHandMeshes();
    this.rebuildTamedPets();
    this.rebuildPlacedBuilds();

    this.updateChunkStreaming(0, 5);

    this.rebuildExposedVoxelMeshes(true);

    this.updateWeatherSystem(0.016, true);
    this.snapCameraToPlayer();

    if (!this.isSoftwareGl) {
      renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.callbacks.onWebGlStatus(true);
    this.updateDynamicAudio(0);
    this.emitHud();
    this.drawMinimap();
    if (rolledStarter) {
      this.saveProgress();
      this.callbacks.onToast(
        `Awakened Starting Skill [${getSkillTierLabel(rolledStarter.tier)}]: ${rolledStarter.name}!`,
      );
    }
    this.tick();
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
    this.drawMinimap();
  }

  public setTouchMoveVector(x: number, z: number, sprinting = false): void {
    this.touchMoveVec.x = x;
    this.touchMoveVec.z = z;
    this.touchMoveSprint = sprinting;
    if (Math.abs(x) > 0.05 || Math.abs(z) > 0.05) {
      gameAudio.unlockFromGesture();
    }
  }

  public setTouchSwimUp(held: boolean): void {
    this.touchSwimUp = held;
    if (held) {
      gameAudio.unlockFromGesture();
    }
  }

  public setTouchSwimDown(held: boolean): void {
    this.touchSwimDown = held;
    if (held) {
      gameAudio.unlockFromGesture();
    }
  }

  public setAttackHold(held: boolean): void {
    this.attackHold = held;
    if (held) {
      gameAudio.unlockFromGesture();
      this.triggerAttack();
    }
  }

  public setRotatedLandscape(rotated: boolean): void {
    if (this.rotatedLandscape === rotated) return;
    this.rotatedLandscape = rotated;
    this.swipeTouchId = null;
    this.touchLookVel.x = 0;
    this.touchLookVel.y = 0;
    this.handleResize();
    window.requestAnimationFrame(() => this.handleResize());
  }

  private addCircleCollider(list: ColliderEntry[], chunkKey: string, x: number, z: number, r: number): void {
    list.push({ kind: 'circle', chunkKey, x, z, r });
  }

  private addBoxCollider(
    list: ColliderEntry[],
    chunkKey: string,
    x: number,
    z: number,
    hw: number,
    hd: number,
    yaw = 0,
  ): void {
    list.push({ kind: 'aabb', chunkKey, x, z, hw, hd, yaw });
  }

  private isVesselObstacleBlocked = (x: number, z: number, radius: number): boolean => {
    const checkList = (colliders: ColliderEntry[]): boolean => {
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (c.kind === 'circle') {
          const dx = x - c.x;
          const dz = z - c.z;
          const minD = c.r + radius;
          if (dx * dx + dz * dz < minD * minD) return true;
        } else {
          const dx = x - c.x;
          const dz = z - c.z;
          const maxR = c.hw + c.hd + radius + 0.5;
          if (Math.abs(dx) > maxR || Math.abs(dz) > maxR) continue;
          const yaw = c.yaw ?? 0;
          let lx = dx;
          let lz = dz;
          if (yaw !== 0) {
            // Inverse of Three.js Object3D.rotation.y (matches resolveCollisions)
            const cosY = Math.cos(yaw);
            const sinY = Math.sin(yaw);
            lx = dx * cosY - dz * sinY;
            lz = dx * sinY + dz * cosY;
          }
          const cx = Math.max(-c.hw, Math.min(c.hw, lx));
          const cz = Math.max(-c.hd, Math.min(c.hd, lz));
          const ex = lx - cx;
          const ez = lz - cz;
          if (ex * ex + ez * ez < radius * radius) return true;
        }
      }
      return false;
    };
    return checkList(this.overworldColliders) || checkList(this.vesselOnlyColliders);
  };

  /**
   * Returns exact top surface elevation of walkable harbor decks (stone quay, promenade ramp,
   * timber pier, and stepped rowboat slipway) so players stand solidly above deep water
   * without clipping into meshes or falling through into the sea.
   */
  private getHarborDeckY(wx: number, wz: number): number | null {
    for (let i = 0; i < this.harborComplexes.length; i++) {
      const hc = this.harborComplexes[i];
      const dx = wx - hc.x;
      const dz = wz - hc.z;
      if (Math.abs(dx) > 25 || Math.abs(dz) > 25) continue;
      const cos = Math.cos(hc.quayYaw);
      const sin = Math.sin(hc.quayYaw);
      // Inverse of portLocalToWorld (Three.js rotation.y)
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (lx >= -1.05 && lx <= 10.05 && Math.abs(lz) <= 13.3) {
        return WATER_LEVEL + 0.87;
      }
      if (lx > 10.05 && lx <= 22.5 && Math.abs(lz) <= 3.6) {
        return WATER_LEVEL + 0.85;
      }
      if (lx >= -16.6 && lx < -0.5 && Math.abs(lz) <= 2.0) {
        return WATER_LEVEL + 0.86;
      }
      if (lx >= -1.2 && lx < -0.05 && lz >= -7.0 && lz <= -4.2) {
        return WATER_LEVEL + 0.6;
      }
      if (lx >= -1.85 && lx < -1.2 && lz >= -7.0 && lz <= -4.2) {
        return WATER_LEVEL + 0.42;
      }
      if (lx >= -7.1 && lx < -1.85 && lz >= -7.15 && lz <= -4.05) {
        return WATER_LEVEL + 0.26;
      }
    }
    return null;
  }

  private preResolveHarbors(): void {
    this.resolvedHarbors.clear();
    for (const s of EXTRA_SETTLEMENTS) {
      if (s.kind !== 'harbor') continue;
      const placement = resolveShorelinePortPlacement({
        targetX: s.x,
        targetZ: s.z,
        sampleWaterDepth: (wx, wz) => getWaterDepthMeters(wx, wz, this.worldSeed),
        sampleGroundY: (wx, wz) => getTerrainHeight(wx, wz, this.worldSeed),
        maxSearchRadius: 240,
      });
      if (!placement) continue;
      this.resolvedHarbors.set(s.id, placement);
      const wsDef = this.waystoneDefs.find((w) => w.id === s.id);
      if (wsDef) {
        wsDef.x = placement.shrineX;
        wsDef.z = placement.shrineZ;
      }
    }
  }

  private isOnPlacedBridge(x: number, z: number): boolean {
    for (const b of this.placedBuilds) {
      if (b.kind !== 'bridge') continue;
      const dx = x - b.x;
      const dz = z - b.z;
      const cos = Math.cos(b.yaw);
      const sin = Math.sin(b.yaw);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) <= 9.2 && Math.abs(lz) <= 3.0) {
        return true;
      }
    }
    return false;
  }

  private resolveCollisions(px: number, pz: number, radius: number, list: ColliderEntry[]): { x: number; z: number } {
    let x = px;
    let z = pz;
    const radiusSq = radius * radius;
    const listLen = list.length;
    for (let pass = 0; pass < 2; pass++) {
      let collided = false;
      for (let i = 0; i < listLen; i++) {
        const c = list[i];
        if (c.kind === 'circle') {
          const minDist = c.r + radius;
          const dx = x - c.x;
          if (dx > minDist || dx < -minDist) continue;
          const dz = z - c.z;
          if (dz > minDist || dz < -minDist) continue;
          const distSq = dx * dx + dz * dz;
          if (distSq < minDist * minDist) {
            collided = true;
            const dist = Math.sqrt(distSq);
            if (dist > 0.0001) {
              const inv = minDist / dist;
              x = c.x + dx * inv;
              z = c.z + dz * inv;
            } else {
              z = c.z + minDist;
            }
          }
        } else {
          const maxReach = c.hw + c.hd + radius;
          const dx = x - c.x;
          if (dx > maxReach || dx < -maxReach) continue;
          const dz = z - c.z;
          if (dz > maxReach || dz < -maxReach) continue;
          const yaw = c.yaw || 0;
          let lx: number;
          let lz: number;
          let cos = 1;
          let sin = 0;
          if (yaw === 0) {
            lx = dx;
            lz = dz;
          } else {
            cos = Math.cos(yaw);
            sin = Math.sin(yaw);
            lx = dx * cos - dz * sin;
            lz = dx * sin + dz * cos;
          }
          const clampedX = Math.max(-c.hw, Math.min(c.hw, lx));
          const clampedZ = Math.max(-c.hd, Math.min(c.hd, lz));
          const diffX = lx - clampedX;
          const diffZ = lz - clampedZ;
          const distSq = diffX * diffX + diffZ * diffZ;
          if (distSq < radiusSq) {
            collided = true;
            let nlx = lx;
            let nlz = lz;
            const dist = Math.sqrt(distSq);
            if (dist > 0.0001) {
              const inv = radius / dist;
              nlx = clampedX + diffX * inv;
              nlz = clampedZ + diffZ * inv;
            } else {
              const penX = c.hw - Math.abs(lx);
              const penZ = c.hd - Math.abs(lz);
              if (penX < penZ) {
                nlx = (lx >= 0 ? 1 : -1) * (c.hw + radius);
              } else {
                nlz = (lz >= 0 ? 1 : -1) * (c.hd + radius);
              }
            }
            if (yaw === 0) {
              x = c.x + nlx;
              z = c.z + nlz;
            } else {
              x = c.x + nlx * cos + nlz * sin;
              z = c.z - nlx * sin + nlz * cos;
            }
          }
        }
      }
      if (!collided) break;
    }
    return { x, z };
  }

  private setupLighting(): void {
    this.scene.add(this.hemiLight);

    this.sunLight.position.set(45, 70, 35);
    if (this.shadowsEnabled()) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.width = 1024;
      this.sunLight.shadow.mapSize.height = 1024;
      this.sunLight.shadow.camera.near = 16;
      this.sunLight.shadow.camera.far = 155;
      const d = 30;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.02;
    } else {
      this.sunLight.castShadow = false;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight.position.set(-40, 28, -45);
    this.scene.add(this.rimLight);
  }

  private applyAtmosphere(idx: number): void {
    this.caveTorchLight.intensity = 0;

    if (this.locationMode === 'interior') {
      this.scene.background = new THREE.Color(0x3b2f26);
      this.scene.fog = new THREE.Fog(0x3b2f26, 26, 75);
      this.sunLight.color.setHex(0xffe7c2);
      this.sunLight.intensity = 1.65;
      this.hemiLight.color.setHex(0xfef3c7);
      this.hemiLight.groundColor.setHex(0x78350f);
      this.hemiLight.intensity = 1.28;
      this.rimLight.color.setHex(0xfbbf24);
      this.rimLight.intensity = 0.65;
      return;
    }
    if (this.locationMode === 'cave') {
      this.scene.background = new THREE.Color(0x05060b);
      this.scene.fog = new THREE.Fog(0x090d16, 12, 46);
      this.sunLight.color.setHex(0x64748b);
      this.sunLight.intensity = 0.22;
      this.hemiLight.color.setHex(0x334155);
      this.hemiLight.groundColor.setHex(0x0f172a);
      this.hemiLight.intensity = 0.38;
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 0.28;
      this.caveTorchLight.intensity = 3.2;
      return;
    }
    if (this.locationMode === 'dungeon' && this.activeDungeon) {
      const meta = DUNGEON_META[this.activeDungeon.rank];
      this.scene.background = new THREE.Color(0x070913);
      this.scene.fog = new THREE.Fog(0x0b1022, 18, 62);
      this.sunLight.color.setHex(meta.colorHex);
      this.sunLight.intensity = 1.15;
      this.hemiLight.color.setHex(meta.colorHex);
      this.hemiLight.groundColor.setHex(0x0f172a);
      this.hemiLight.intensity = 0.85;
      this.rimLight.color.setHex(meta.accentHex);
      this.rimLight.intensity = 0.65;
      return;
    }

    const envFill = this.scene.environment ? 1.0 : 1.58;
    const p = ATMO_PRESETS[idx % ATMO_PRESETS.length];
    this.scene.background = new THREE.Color(p.sky);
    this.scene.fog = new THREE.Fog(p.fog, p.fogNear, p.fogFar);
    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity * envFill;
    this.rimLight.color.setHex(p.rimColor);
    this.rimLight.intensity = p.rimIntensity * (this.scene.environment ? 1.0 : 1.45);
    this.syncDynamicLanterns(idx);
    this.applyActiveWeatherToScene();
  }

  private applyActiveWeatherToScene(dt = 0.016, snap = false): void {
    if (this.locationMode !== 'world') return;
    const p = ATMO_PRESETS[this.state.atmoIndex % ATMO_PRESETS.length];
    const seasonTint = getSeasonVisualTint(this.activeWeather.season);
    const tintLerp = snap ? 1 : 1 - Math.exp(-WEATHER_TRANSITION_RATE * Math.max(0.001, dt));

    if (this.chunkAssetCache) {
      _seasonTargetGround.setHex(seasonTint.groundHex);
      if (snap) {
        this.chunkAssetCache.groundMatCap.color.copy(_seasonTargetGround);
        this.chunkAssetCache.groundMatWild.color.copy(_seasonTargetGround);
      } else {
        this.chunkAssetCache.groundMatCap.color.lerp(_seasonTargetGround, tintLerp);
        this.chunkAssetCache.groundMatWild.color.lerp(_seasonTargetGround, tintLerp);
      }
    }
    if (this.lastAppliedSeason !== this.activeWeather.season) {
      this.lastAppliedSeason = this.activeWeather.season;
      applySeasonFoliageTint(this.activeWeather.season);
    }

    _weatherBaseFog.setHex(p.fog);
    _seasonTargetHemiGround.setHex(seasonTint.hemiGroundHex);
    _weatherTargetFog.setHex(p.hemiGround).lerp(_seasonTargetHemiGround, 0.45);
    this.hemiLight.groundColor.copy(_weatherTargetFog);

    _seasonTargetSun.setHex(seasonTint.sunTintHex);
    this.sunLight.color.setHex(p.sunColor).lerp(_seasonTargetSun, 0.35);

    const flashBoost = this.activeWeather.kind === 'thunderstorm' ? this.thunderFlashTimer : 0;

    if (this.scene.fog instanceof THREE.Fog) {
      _weatherTargetFog.setHex(this.activeWeather.fogTintHex);
      this.scene.fog.color.copy(_weatherBaseFog).lerp(_weatherTargetFog, this.activeWeather.skyBlend);
      if (flashBoost > 0) {
        _weatherTargetFog.setHex(0xe2e8f0);
        this.scene.fog.color.lerp(_weatherTargetFog, Math.min(0.45, flashBoost * 0.45));
      }
      const maxFogFar = Math.min(this.activeWeather.fogFar, CHUNK_SIZE * 1.48) * this.perfDistScale;
      const clampedFogFar = Math.max(48, maxFogFar);
      const clampedFogNear = Math.min(
        this.activeWeather.fogNear * this.perfDistScale,
        clampedFogFar * 0.42,
      );
      this.scene.fog.near = Math.max(12, clampedFogNear);
      this.scene.fog.far = clampedFogFar;
    }
    if (this.scene.background instanceof THREE.Color) {
      _weatherBaseSky.setHex(p.sky);
      _weatherTargetSky.setHex(this.activeWeather.skyTintHex);
      this.scene.background.copy(_weatherBaseSky).lerp(_weatherTargetSky, this.activeWeather.skyBlend);
      if (flashBoost > 0) {
        _weatherTargetSky.setHex(0xf1f5f9);
        this.scene.background.lerp(_weatherTargetSky, Math.min(0.55, flashBoost * 0.55));
      }
    }
    const envFill = this.scene.environment ? 1.0 : 1.58;
    this.sunLight.intensity = p.sunIntensity * this.activeWeather.sunScale + flashBoost * 1.45;
    this.hemiLight.intensity = (p.hemiIntensity * (0.68 + 0.32 * this.activeWeather.sunScale) + flashBoost * 0.55) * envFill;
    this.rimLight.intensity = (p.rimIntensity * (0.72 + 0.28 * this.activeWeather.sunScale) + flashBoost * 0.45) * (this.scene.environment ? 1.0 : 1.45);

    if (this.isCameraUnderwater) {
      const camSubmergeDepth = Math.max(0, WATER_LEVEL - this.camera.position.y);
      const depthFrac = Math.min(1, camSubmergeDepth / 22);
      if (this.scene.fog instanceof THREE.Fog) {
        _weatherTargetFog.copy(_underwaterFogColor).lerp(_underwaterDeepFogColor, depthFrac);
        this.scene.fog.color.lerp(_weatherTargetFog, 0.9);
        this.scene.fog.near = 2.2 - depthFrac * 1.3;
        this.scene.fog.far = 36 - depthFrac * 22;
      }
      if (this.scene.background instanceof THREE.Color) {
        _weatherTargetSky.copy(_underwaterSkyColor).lerp(_underwaterDeepSkyColor, depthFrac);
        this.scene.background.lerp(_weatherTargetSky, 0.9);
      }
      this.sunLight.intensity *= Math.max(0.24, 0.68 - depthFrac * 0.42);
      this.hemiLight.intensity *= Math.max(0.32, 0.74 - depthFrac * 0.36);
    } else if (this.isPlayerUnderground()) {
      const bx = snapToBlockGrid(this.player.x);
      const bz = snapToBlockGrid(this.player.z);
      const col = this.getColumnInfo(bx, bz);
      const depthLayers = Math.max(0, col.surfaceTopBy - this.getPlayerBlockY());
      const undergroundBlend = Math.min(1, Math.max(0.35, (depthLayers - 1) / 8));
      if (this.scene.fog instanceof THREE.Fog) {
        _weatherTargetFog.setHex(0x111827);
        this.scene.fog.color.lerp(_weatherTargetFog, undergroundBlend * 0.88);
        this.scene.fog.near = THREE.MathUtils.lerp(this.scene.fog.near, 10, undergroundBlend);
        this.scene.fog.far = THREE.MathUtils.lerp(this.scene.fog.far, 48, undergroundBlend);
      }
      if (this.scene.background instanceof THREE.Color) {
        _weatherTargetSky.setHex(0x0b101b);
        this.scene.background.lerp(_weatherTargetSky, undergroundBlend * 0.9);
      }
      this.sunLight.intensity *= 1 - undergroundBlend * 0.78;
      this.hemiLight.intensity = Math.max(0.38, this.hemiLight.intensity * (1 - undergroundBlend * 0.52));
      this.rimLight.intensity *= 1 - undergroundBlend * 0.45;
    }

    if (this.chunkAssetCache) {
      const wu = this.chunkAssetCache.waterMat.uniforms;
      if (this.scene.fog instanceof THREE.Fog) {
        wu.uFogColor.value.copy(this.scene.fog.color);
        wu.uFogNear.value = this.scene.fog.near;
        wu.uFogFar.value = this.scene.fog.far;
      }
      if (this.scene.background instanceof THREE.Color) {
        wu.uSkyColor.value.copy(this.scene.background);
      }
      wu.uSunColor.value.copy(this.sunLight.color).multiplyScalar(Math.min(1.3, 0.65 + this.sunLight.intensity * 0.35));
      wu.uSunDir.value.copy(this.sunLight.position).normalize();
      wu.uWindStrength.value = Math.max(0.35, Math.min(2.2, 0.55 + this.activeWeather.windSpeed * 0.65));
    }
  }

  private updateWeatherSystem(dt: number, snap = false): void {
    const p = ATMO_PRESETS[this.state.atmoIndex % ATMO_PRESETS.length];
    const biome = this.locationMode === 'world' ? getBiomeAt(this.player.x, this.player.z, this.worldSeed) : 'village';
    const target = resolveRegionalWeather({
      x: this.player.x,
      z: this.player.z,
      biome,
      elapsedSec: this.state.worldTimeSec,
      locationMode: this.locationMode,
      atmoFogNear: p.fogNear,
      atmoFogFar: p.fogFar,
      atmoIndex: this.state.atmoIndex % ATMO_PRESETS.length,
      worldSeed: this.worldSeed,
      elevationY: this.player.worldY,
    });

    // Smooth 15-30s exponential transition across sky, fog, lighting, speed, and particles
    const alpha = snap ? 1 : 1 - Math.exp(-WEATHER_TRANSITION_RATE * Math.max(0.001, dt));
    const lerp = (a: number, b: number) => a + (b - a) * alpha;

    _weatherCurFogTint.setHex(this.activeWeather.fogTintHex);
    _weatherTargetFog.setHex(target.fogTintHex);
    _weatherCurFogTint.lerp(_weatherTargetFog, alpha);

    _weatherCurSkyTint.setHex(this.activeWeather.skyTintHex);
    _weatherTargetSky.setHex(target.skyTintHex);
    _weatherCurSkyTint.lerp(_weatherTargetSky, alpha);

    if (this.locationMode === 'world' && target.kind === 'thunderstorm' && !snap) {
      if (this.thunderFlashTimer > 0) {
        this.thunderFlashTimer = Math.max(0, this.thunderFlashTimer - dt * 2.8);
      }
      this.nextThunderDelay -= dt;
      if (this.nextThunderDelay <= 0) {
        this.thunderFlashTimer = 0.95;
        this.nextThunderDelay = 8 + ((Math.sin(this.state.worldTimeSec * 3.7) * 0.5 + 0.5) * 9);
      }
    } else {
      this.thunderFlashTimer = 0;
    }

    this.activeWeather = {
      kind: target.kind,
      label: target.label,
      intensity: lerp(this.activeWeather.intensity, target.intensity),
      speedMultiplier: lerp(this.activeWeather.speedMultiplier, target.speedMultiplier),
      visibilityRange: lerp(this.activeWeather.visibilityRange, target.visibilityRange),
      visibilityPct: Math.round(lerp(this.activeWeather.visibilityPct, target.visibilityPct)),
      mobAggroRange: lerp(this.activeWeather.mobAggroRange, target.mobAggroRange),
      targetLockRange: lerp(this.activeWeather.targetLockRange, target.targetLockRange),
      meleeReachScale: lerp(this.activeWeather.meleeReachScale, target.meleeReachScale),
      fogNear: lerp(this.activeWeather.fogNear, target.fogNear),
      fogFar: lerp(this.activeWeather.fogFar, target.fogFar),
      fogTintHex: _weatherCurFogTint.getHex(),
      skyTintHex: _weatherCurSkyTint.getHex(),
      skyBlend: lerp(this.activeWeather.skyBlend, target.skyBlend),
      sunScale: lerp(this.activeWeather.sunScale, target.sunScale),
      windSpeed: lerp(this.activeWeather.windSpeed, target.windSpeed),
      ambientHint: target.ambientHint,
      dayNumber: target.dayNumber,
      weekNumber: target.weekNumber,
      dayOfWeek: target.dayOfWeek,
      season: target.season,
      seasonLabel: target.seasonLabel,
      dayOfSeason: target.dayOfSeason,
      daysPerSeason: target.daysPerSeason,
    };

    this.applyActiveWeatherToScene(dt, snap);
    this.weatherFx.update({
      dt: Math.max(0.016, dt),
      playerX: this.player.x,
      playerY: this.player.worldY,
      playerZ: this.player.z,
      cameraYaw: this.camYaw,
      kind: this.activeWeather.kind,
      biome,
      intensity: this.activeWeather.intensity,
      windSpeed: this.activeWeather.windSpeed,
      visible: this.locationMode === 'world' && !this.isCameraUnderwater,
      atmoIndex: this.state.atmoIndex % ATMO_PRESETS.length,
      visibilityRange: this.activeWeather.visibilityRange,
      visibilityPct: this.activeWeather.visibilityPct,
      snap,
      qualityScale: this.isSoftwareGl ? 0.5 : this.isTouchDevice ? 0.55 : 1.0,
      sampleSurfaceY:
        this.locationMode === 'world' ? this.sampleWeatherSurfaceYFn : undefined,
    });

    if (typeof document !== 'undefined') {
      document.body.dataset.weather = this.activeWeather.kind;
      document.body.dataset.season = this.activeWeather.season;
      document.body.dataset.biome = this.locationMode === 'world' ? biome : this.locationMode;
      document.body.dataset.weatherSpeed = this.activeWeather.speedMultiplier.toFixed(2);
      document.body.dataset.weatherVis = String(Math.round(this.activeWeather.visibilityRange));
      document.body.dataset.underwater = String(this.isCameraUnderwater || this.isHeadUnderwater);
      document.body.dataset.waterZone =
        this.locationMode === 'world' ? classifyWaterZone(this.player.x, this.player.z, this.worldSeed) : 'land';
      document.body.dataset.oxygen = String(Math.round(this.oxygen));
    }

    const notifyKey = `${this.locationMode}:${target.kind}:${target.season}`;
    if (notifyKey !== this.lastNotifiedWeatherKey) {
      const prevSeason = this.lastNotifiedWeatherKey.split(':')[2];
      this.lastNotifiedWeatherKey = notifyKey;
      if (!snap && this.locationMode === 'world') {
        if (prevSeason && prevSeason !== target.season) {
          this.callbacks.onToast(`${target.seasonLabel} has arrived across the realm!`);
        } else if (target.kind === 'snowstorm') {
          this.callbacks.onToast('Blizzard incoming — movement slowed & combat visibility reduced!');
        } else if (target.kind === 'thunderstorm') {
          this.callbacks.onToast('A thunderstorm is rolling across the sky!');
        } else if (target.kind === 'sandstorm') {
          this.callbacks.onToast('Desert Sandstorm rising — visibility & pace reduced!');
        }
      }
    }
  }

  private buildWorldActors(): void {
    if (!this.textures) return;
    const castShadow = this.shadowsEnabled();

    this.mokshRig = createHumanoidRig({
      shirtColor: 0x1b2538,
      pantsColor: 0x0f172a,
      skinColor: 0xe0ac69,
      hairColor: 0x181826,
      hasCape: true,
      hasSword: true,
      manhwaHero: true,
      scale: 1.18,
      markerColor: 0xfbbf24,
      castShadow,
      contactShadowTex: this.textures.contactShadow,
    });

    this.mokshRig.root.visible = true;
    const startY = sampleGroundY(this.player.x, this.player.z, 0.02);
    this.mokshRig.root.position.set(this.player.x, startY, this.player.z);
    this.scene.add(this.mokshRig.root);

    this.horseRig = createHorseRig(this.textures.contactShadow, castShadow);
    this.horseEntity.hpSprite = createEntityHpSprite(
      'Warhorse',
      this.horseEntity.hp,
      this.horseEntity.maxHp,
      2.35,
      false,
    );
    this.horseRig.group.add(this.horseEntity.hpSprite);
    this.horseRig.group.position.set(
      this.horseEntity.x,
      sampleGroundY(this.horseEntity.x, this.horseEntity.z, 0.02),
      this.horseEntity.z,
    );
    this.entitiesGroup.add(this.horseRig.group);

    this.npcs = INITIAL_NPCS.map((profile) => {
      const saved = this.savedNpcTrust?.[profile.id];
      const rig = createHumanoidRig({
        shirtColor: profile.shirtColor,
        pantsColor: profile.pantsColor,
        skinColor: profile.skinColor,
        hairColor: profile.hairColor,
        scale: profile.scale,
        castShadow,
        contactShadowTex: this.textures!.contactShadow,
      });
      rig.root.position.set(profile.x, sampleGroundY(profile.x, profile.z, 0.02), profile.z);
      rig.root.rotation.y = profile.yaw;
      this.entitiesGroup.add(rig.root);
      return {
        ...profile,
        trust: typeof saved?.trust === 'number' ? saved.trust : profile.trust,
        fear: typeof saved?.fear === 'number' ? saved.fear : profile.fear,
        waypointIndex: 0,
        pauseTimer: 1.0,
        walkTime: 0,
        currentActivity: profile.waypoints[0]?.activity || profile.job,
        locomotion: createPlayerLocomotionState(profile.yaw),
        rig,
      };
    });

    // Spawn lightweight moving travelers & patrol guards walking along road shoulders
    const roadStates = buildRoadTravelerStates(ROAD_SEGMENTS, 6);
    for (let i = 0; i < roadStates.length; i++) {
      const st = roadStates[i];
      const rig = createHumanoidRig({
        shirtColor: st.coatColor,
        pantsColor: st.role === 'guard' ? 0x1f2937 : 0x3f2e21,
        skinColor: i % 2 === 0 ? 0xf1c27d : 0xd2a375,
        hairColor: i % 3 === 0 ? 0x2c1b12 : 0x5c3a21,
        scale: st.role === 'guard' ? 1.04 : 0.98,
        castShadow: false,
        contactShadowTex: this.textures!.contactShadow,
      });
      rig.root.position.set(st.x, sampleGroundY(st.x, st.z, 0.02), st.z);
      rig.root.rotation.y = st.yaw;
      this.entitiesGroup.add(rig.root);
      this.roadTravelers.push({
        state: st,
        rig,
        locomotion: createPlayerLocomotionState(st.yaw),
      });
    }

    const animalSpecs: ReadonlyArray<{
      kind: AnimalKind;
      x: number;
      z: number;
      yaw: number;
      radius: number;
      speed: number;
    }> = [
      { kind: 'sheep', x: 24, z: 36, yaw: 0.3, radius: 3.4, speed: 0.32 },
      { kind: 'sheep', x: 28, z: 39, yaw: -0.6, radius: 2.8, speed: 0.3 },
      { kind: 'sheep', x: PASTURE_POS.x - 10, z: PASTURE_POS.z + 6, yaw: 0.8, radius: 3.6, speed: 0.32 },
      { kind: 'cow', x: 18, z: 37, yaw: 1.2, radius: 2.6, speed: 0.24 },
      { kind: 'cow', x: 22, z: 40, yaw: 0.5, radius: 2.4, speed: 0.22 },
      { kind: 'cow', x: PASTURE_POS.x + 12, z: PASTURE_POS.z - 8, yaw: 0.5, radius: 3.0, speed: 0.26 },
      { kind: 'dog', x: 16, z: 34, yaw: -0.4, radius: 3.8, speed: 0.58 },
      { kind: 'dog', x: 4, z: 6, yaw: 0.4, radius: 3.2, speed: 0.52 },
      { kind: 'cat', x: -5, z: 22, yaw: 0.9, radius: 2.1, speed: 0.42 },
      { kind: 'deer', x: PASTURE_POS.x - 14, z: PASTURE_POS.z - 10, yaw: 0.4, radius: 4.5, speed: 0.48 },
      { kind: 'deer', x: -14, z: -56, yaw: 1.1, radius: 4.2, speed: 0.46 },
      { kind: 'boar', x: PASTURE_POS.x + 16, z: PASTURE_POS.z + 10, yaw: -0.5, radius: 3.5, speed: 0.5 },
      { kind: 'wolf', x: PASTURE_POS.x - 24, z: PASTURE_POS.z - 18, yaw: 0.7, radius: 4.4, speed: 0.55 },
      { kind: 'rabbit', x: 8, z: -32, yaw: 1.1, radius: 2.2, speed: 0.85 },
      { kind: 'fox', x: -34, z: 32, yaw: -0.5, radius: 3.2, speed: 0.58 },
      { kind: 'hawk', x: 0, z: 0, yaw: 0, radius: 24, speed: 0.42 },
    ];
    this.worldAnimals = animalSpecs.map((a, idx) => {
      const rig = createAnimalRig(a.kind, this.textures!.contactShadow, idx * 7 + (this.worldSeed % 17));
      rig.root.position.set(a.x, sampleGroundY(a.x, a.z, 0.02), a.z);
      rig.root.rotation.y = a.yaw;
      const stats = getAnimalStats(a.kind);
      const hpSprite = createEntityHpSprite(stats.label, stats.maxHp, stats.maxHp, stats.barHeight, false);
      rig.root.add(hpSprite);
      this.entitiesGroup.add(rig.root);
      return {
        id: `world_animal_${idx}`,
        kind: a.kind,
        homeX: a.x,
        homeZ: a.z,
        x: a.x,
        z: a.z,
        yaw: a.yaw,
        phase: idx * 1.4,
        radius: a.radius,
        speed: a.speed,
        hp: stats.maxHp,
        maxHp: stats.maxHp,
        alive: true,
        respawnTimer: 0,
        hitFlash: 0,
        aggro: false,
        attackCd: 0,
        rig,
        animState: createQuadrupedAnimState(a.x, a.z, a.yaw, idx * 1.4),
        hpSprite,
      };
    });

    this.berries = BERRY_COORDS.map(([bx, bz], idx) => {
      const bush = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85 }),
      );
      const berryDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4 }),
      );
      berryDot.position.set(0.35, 0.35, 0.35);
      bush.add(berryDot);
      bush.position.set(bx, sampleGroundY(bx, bz, 0.65), bz);
      this.entitiesGroup.add(bush);
      return { id: idx, mesh: bush, dot: berryDot, x: bx, z: bz, available: true, respawnTimer: 0 };
    });

    this.skillBooks = SKILL_BOOKS_CATALOG.map((def) => {
      const collected = this.state.foundSkillBookIds.includes(def.id);
      const visual = createSkillBookPedestalGroup(def.colorHex);
      visual.group.position.set(def.x, sampleGroundY(def.x, def.z, 0.02), def.z);
      visual.bookMesh.visible = !collected;
      this.entitiesGroup.add(visual.group);
      this.addBoxCollider(this.overworldColliders, 'world_static', def.x, def.z, 0.55, 0.55, 0);
      return {
        id: def.id,
        title: def.title,
        tier: def.tier,
        biomeHint: def.biomeHint,
        x: def.x,
        z: def.z,
        collected,
        group: visual.group,
        bookMesh: visual.bookMesh,
      };
    });

    const carriage = createWreckedCarriage(castShadow);
    carriage.position.set(SOVYONG_POS.x, sampleGroundY(SOVYONG_POS.x, SOVYONG_POS.z, 0.02), SOVYONG_POS.z);
    this.entitiesGroup.add(carriage);
    this.addBoxCollider(this.overworldColliders, 'world_static', SOVYONG_POS.x, SOVYONG_POS.z, 2.0, 2.4, 0);

    let nextBanditId = 0;
    for (const camp of BOUNTY_CAMPS) {
      if (camp.id !== 'sovyong_road') {
        const campProp = createCampsiteGroup(castShadow);
        campProp.position.set(camp.x, sampleGroundY(camp.x, camp.z, 0.02), camp.z);
        this.entitiesGroup.add(campProp);
      }
      const radius = camp.id === 'sovyong_road' ? 11 : 6.2;
      const baseHp = camp.id === 'sovyong_road' ? 45 : 38;
      const label =
        camp.id === 'sovyong_road'
          ? 'Shadow Bandit'
          : camp.id === 'northroad_raiders'
            ? 'Northroad Raider'
            : 'Eastwatch Outlaw';
      const shirtColor =
        camp.id === 'sovyong_road' ? 0x111827 : camp.id === 'northroad_raiders' ? 0x3f1d1d : 0x1e293b;
      for (let i = 0; i < camp.banditCount; i++) {
        const angle = (i / camp.banditCount) * Math.PI * 2;
        const bx = camp.x + Math.cos(angle) * radius;
        const bz = camp.z + Math.sin(angle) * radius;
        const rig = createHumanoidRig({
          shirtColor,
          pantsColor: 0x090d16,
          skinColor: 0x9ca3af,
          hasSword: true,
          scale: 1.02,
          castShadow,
          contactShadowTex: this.textures.contactShadow,
        });
        const hpSprite = createEntityHpSprite(label, baseHp, baseHp, 2.35, true);
        rig.root.add(hpSprite);
        rig.root.position.set(bx, sampleGroundY(bx, bz, 0.02), bz);
        this.entitiesGroup.add(rig.root);
        this.bandits.push({
          id: nextBanditId++,
          name: label,
          campId: camp.id,
          x: bx,
          z: bz,
          homeX: bx,
          homeZ: bz,
          hp: baseHp,
          maxHp: baseHp,
          alive: true,
          hitFlash: 0,
          attackCd: 0,
          rig,
          hpSprite,
        });
      }
    }
  }

  private rebuildTamedPets(): void {
    if (!this.textures) return;
    while (this.petsGroup.children.length > 0) {
      const ch = this.petsGroup.children[0];
      this.petsGroup.remove(ch);
      disposeObjectTree(ch);
    }
    const basePets = this.tamedPets
      .map((p) => sanitizeTamedPetRecord(p))
      .filter((p): p is TamedPetRecord => p !== null);
    this.tamedPets = basePets.map((p, idx) => {
      const isFantasy =
        p.kind === 'mana_wisp' ||
        p.kind === 'shadow_stalker' ||
        p.kind === 'rune_guardian' ||
        p.kind === 'horned_dire_beast';
      const stats = isFantasy ? null : getAnimalStats(p.kind as AnimalKind);
      const barH = stats ? stats.barHeight : FANTASY_CREATURE_STATS[p.kind as FantasyCreatureKind].barHeight;
      const hpSprite = createEntityHpSprite(p.name, p.hp, p.maxHp, barH, false);
      const px =
        p.command === 'stay' && p.guardX !== undefined ? p.guardX : this.player.x - 1.8 - idx * 1.1;
      const pz =
        p.command === 'stay' && p.guardZ !== undefined ? p.guardZ : this.player.z - 1.5;
      const py = this.locationMode === 'world' ? sampleGroundY(px, pz, 0.02) : 0.02;
      let rig: AnimalRig | undefined;
      let fantasyRig: FantasyCreatureRig | undefined;
      if (isFantasy) {
        fantasyRig = createFantasyCreatureRig(p.kind as FantasyCreatureKind, false, false);
        fantasyRig.telegraphRing.visible = false;
        fantasyRig.root.add(hpSprite);
        fantasyRig.root.position.set(px, py, pz);
        this.petsGroup.add(fantasyRig.root);
      } else {
        rig = createAnimalRig(p.kind as AnimalKind, this.textures!.contactShadow);
        rig.root.add(hpSprite);
        rig.root.position.set(px, py, pz);
        this.petsGroup.add(rig.root);
      }
      return {
        ...p,
        x: px,
        z: pz,
        yaw: this.player.yaw,
        attackCd: 0,
        lastPetAtSec: -999,
        petHopTimer: 0,
        parkedForTravel: false,
        phase: idx * 1.37,
        rig,
        fantasyRig,
        animState: createQuadrupedAnimState(px, pz, this.player.yaw, idx * 1.1),
        hpSprite,
      };
    });
  }

  private rebuildPlacedBuilds(): void {
    if (!this.textures) return;
    while (this.placedBuildsGroup.children.length > 0) {
      const child = this.placedBuildsGroup.children[0];
      this.placedBuildsGroup.remove(child);
      disposeObjectTree(child);
    }
    this.worldDoors = this.worldDoors.filter((d) => !d.id.startsWith('build_'));
    this.overworldColliders = this.overworldColliders.filter((c) => !c.chunkKey.startsWith('build_'));
    const castShadow = this.shadowsEnabled();

    for (const rec of this.placedBuilds) {
      const mesh = createPlayerBuildGroup(rec.kind, this.textures, castShadow);
      if (rec.kind === 'cabin' || rec.kind === 'watchtower' || rec.kind === 'shrine') {
        const hw = rec.kind === 'cabin' ? 3.85 : rec.kind === 'watchtower' ? 2.25 : 1.75;
        const hd = rec.kind === 'cabin' ? 3.1 : rec.kind === 'watchtower' ? 2.25 : 1.75;
        const fp = sampleStructureFootprint({
          x: rec.x,
          z: rec.z,
          yaw: rec.yaw,
          halfWidth: hw,
          halfDepth: hd,
          foundationPad: 0.75,
          sampleGroundY: this.sampleWorldGroundY,
        });
        mesh.position.set(rec.x, fp.placeY, rec.z);
        attachStoneFoundation(mesh, hw * 2, hd * 2, fp.foundationDepth, {
          cylindrical: rec.kind === 'shrine',
          receiveShadow: castShadow,
        });
      } else {
        mesh.position.set(rec.x, this.fastGroundY(rec.x, rec.z, 0.0), rec.z);
      }
      mesh.rotation.y = rec.yaw;
      this.placedBuildsGroup.add(mesh);

      const cKey = `build_${rec.id}`;
      if (rec.kind === 'cabin') {
        this.addBoxCollider(this.overworldColliders, cKey, rec.x, rec.z, 3.85, 3.1, rec.yaw);
        const doorX = rec.x + Math.sin(rec.yaw) * 4.6;
        const doorZ = rec.z + Math.cos(rec.yaw) * 4.6;
        this.worldDoors.push({
          id: cKey,
          title: 'Pioneer Timber Cabin',
          kind: 'cabin',
          x: doorX,
          z: doorZ,
          chunkKey: 'player',
        });
      } else if (rec.kind === 'watchtower') {
        this.addBoxCollider(this.overworldColliders, cKey, rec.x, rec.z, 2.25, 2.25, rec.yaw);
      } else if (rec.kind === 'shrine') {
        this.addCircleCollider(this.overworldColliders, cKey, rec.x, rec.z, 1.65);
      } else if (rec.kind === 'campfire') {
        this.addCircleCollider(this.overworldColliders, cKey, rec.x, rec.z, 0.9);
      } else if (rec.kind === 'torch') {
        this.addCircleCollider(this.overworldColliders, cKey, rec.x, rec.z, 0.45);
      }
    }
  }

  private getChunkCoords(x: number, z: number): { cx: number; cz: number } {
    return {
      cx: Math.round(x / CHUNK_SIZE),
      cz: Math.round(z / CHUNK_SIZE),
    };
  }

  private addResourceNode(
    group: THREE.Group,
    chunkKey: string,
    id: string,
    kind: RuntimeResourceNode['kind'],
    x: number,
    z: number,
    mesh: THREE.Object3D,
    maxHits = 1,
    instancedRefs?: ResourceInstanceRef[],
    cacheVariant?: CacheKind,
  ): void {
    if (!instancedRefs) {
      group.add(mesh);
    }
    this.resourceNodes.push({
      id,
      chunkKey,
      kind,
      x,
      z,
      hitsLeft: maxHits,
      maxHits,
      cooldown: 0,
      mesh,
      instancedRefs,
      cacheVariant,
    });
  }

  private setResourceNodeVisual(node: RuntimeResourceNode, visible: boolean, scaleMul: number): void {
    if (node.instancedRefs && node.instancedRefs.length > 0) {
      const mat4 = _voxelMatrix;
      const effScale = visible ? scaleMul : 0;
      const pos = new THREE.Vector3();
      const scl = new THREE.Vector3();
      for (let i = 0; i < node.instancedRefs.length; i++) {
        const ref = node.instancedRefs[i];
        if (ref.localOffset) {
          pos.copy(ref.pos).addScaledVector(ref.localOffset, effScale);
        } else {
          pos.copy(ref.pos);
        }
        scl.copy(ref.baseScale).multiplyScalar(effScale);
        mat4.compose(pos, ref.quat, scl);
        ref.mesh.setMatrixAt(ref.index, mat4);
        ref.mesh.instanceMatrix.needsUpdate = true;
      }
      return;
    }
    node.mesh.visible = visible;
    if (visible) {
      node.mesh.scale.setScalar(scaleMul);
    }
  }

  private flushTreeBatch(
    group: THREE.Group,
    chunkKey: string,
    specs: ReadonlyArray<{
      nodeId: string;
      tx: number;
      ty: number;
      tz: number;
      rotX: number;
      rotY: number;
      rotZ: number;
      scale: number;
      variant: TreeVariant;
      tintIdx: number;
    }>,
    castShadow: boolean,
  ): THREE.InstancedMesh[] {
    const shadowTreeInsts: THREE.InstancedMesh[] = [];
    if (specs.length === 0) return shadowTreeInsts;
    const buckets = new Map<string, typeof specs[number][]>();
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const key = `${s.variant}_${Math.abs(Math.round(s.tintIdx)) % 3}`;
      let list = buckets.get(key);
      if (!list) {
        list = [];
        buckets.set(key, list);
      }
      list.push(s);
    }
    const euler = new THREE.Euler();
    const dummyAnchor = new THREE.Object3D();
    for (const list of buckets.values()) {
      const sample = list[0];
      const tpl = getMergedTreeTemplate(sample.variant, sample.tintIdx);
      const count = list.length;
      const barkInst = new THREE.InstancedMesh(tpl.barkGeo, tpl.barkMat, count);
      barkInst.castShadow = castShadow;
      barkInst.receiveShadow = false;
      const leafInst =
        tpl.leafGeo && tpl.leafMat ? new THREE.InstancedMesh(tpl.leafGeo, tpl.leafMat, count) : null;
      if (leafInst) {
        leafInst.castShadow = false;
        leafInst.receiveShadow = false;
      }
      for (let i = 0; i < count; i++) {
        const sp = list[i];
        euler.set(sp.rotX, sp.rotY, sp.rotZ);
        const quat = new THREE.Quaternion().setFromEuler(euler);
        const pos = new THREE.Vector3(sp.tx, sp.ty - 0.08, sp.tz);
        const baseScale = new THREE.Vector3(sp.scale, sp.scale, sp.scale);
        _voxelMatrix.compose(pos, quat, baseScale);
        barkInst.setMatrixAt(i, _voxelMatrix);
        if (leafInst) {
          leafInst.setMatrixAt(i, _voxelMatrix);
        }
        const refs: ResourceInstanceRef[] = [{ mesh: barkInst, index: i, pos, quat, baseScale }];
        if (leafInst) {
          refs.push({ mesh: leafInst, index: i, pos, quat, baseScale });
        }
        this.addResourceNode(group, chunkKey, sp.nodeId, 'wood', sp.tx, sp.tz, dummyAnchor, 3, refs);
        this.addCircleCollider(this.overworldColliders, chunkKey, sp.tx, sp.tz, 0.7 * sp.scale);
      }
      barkInst.instanceMatrix.needsUpdate = true;
      barkInst.computeBoundingSphere();
      group.add(barkInst);
      shadowTreeInsts.push(barkInst);
      if (leafInst) {
        leafInst.instanceMatrix.needsUpdate = true;
        leafInst.computeBoundingSphere();
        group.add(leafInst);
      }
    }
    return shadowTreeInsts;
  }

  private updateChunkLodRings(): void {
    const px = this.player.x;
    const pz = this.player.z;
    const allowShadows = this.shadowsEnabled();
    for (const rec of this.chunkLodRecords.values()) {
      const dist = Math.hypot(rec.centerX - px, rec.centerZ - pz);
      // Near (<=105m): full detail + tree shadows; Mid (<=135m): herbs/clutter; Far (<=190m): rocks
      rec.midDetailGroup.visible = dist <= 135;
      rec.rocksMesh.visible = dist <= 190;
      const treeShadow = allowShadows && dist <= 105;
      for (let i = 0; i < rec.shadowTreeInsts.length; i++) {
        rec.shadowTreeInsts[i].castShadow = treeShadow;
      }
    }
  }

  private getOrBuildChunkGrid(cx: number, cz: number): ChunkTerrainGrid {
    const key = `${cx},${cz}`;
    const cached = this.chunkTerrainGrids.get(key);
    if (cached && cached.seed === this.worldSeed) {
      return cached;
    }
    const grid = buildChunkTerrainGrid(cx, cz, this.worldSeed);
    if (this.chunkTerrainGrids.size >= 36) {
      const oldestKey = this.chunkTerrainGrids.keys().next().value;
      if (oldestKey !== undefined) this.chunkTerrainGrids.delete(oldestKey);
    }
    this.chunkTerrainGrids.set(key, grid);
    return grid;
  }

  private fastGroundY = (x: number, z: number, clearance = 0): number => {
    const { cx, cz } = this.getChunkCoords(x, z);
    const grid = this.chunkTerrainGrids.get(`${cx},${cz}`);
    if (grid && grid.seed === this.worldSeed) {
      return (
        sampleFinalizedGridHeight(grid, x, z, (wx, wz) => getTerrainHeight(wx, wz, this.worldSeed)) +
        clearance
      );
    }
    return getTerrainHeight(x, z, this.worldSeed) + clearance;
  };

  private sampleWorldGroundY = (wx: number, wz: number): number => {
    const { cx, cz } = this.getChunkCoords(wx, wz);
    const grid = this.chunkTerrainGrids.get(`${cx},${cz}`);
    if (grid && grid.seed === this.worldSeed) {
      return sampleFinalizedGridHeight(grid, wx, wz, (ax, az) => getTerrainHeight(ax, az, this.worldSeed));
    }
    return getTerrainHeight(wx, wz, this.worldSeed);
  };

  private sampleActorGroundY = (wx: number, wz: number): number => {
    const base = this.sampleWorldGroundY(wx, wz);
    const harborDeck = this.getHarborDeckY(wx, wz);
    if (harborDeck !== null) {
      return Math.max(base, harborDeck);
    }
    const bridge = this.isOnPlacedBridge(wx, wz);
    if (bridge) {
      return Math.max(base, sampleGroundY(wx, wz, 0, this.worldSeed));
    }
    if (isOnBridge(wx, wz, this.worldSeed)) {
      return sampleGroundY(wx, wz, 0, this.worldSeed);
    }
    return base;
  };

  private seatStructureWithFoundation(
    obj: THREE.Object3D,
    x: number,
    z: number,
    yaw: number,
    halfWidth: number,
    halfDepth: number,
    options?: {
      cylindrical?: boolean;
      desertTint?: boolean;
      foundationPad?: number;
      receiveShadow?: boolean;
    },
  ): void {
    const fp = sampleStructureFootprint({
      x,
      z,
      yaw,
      halfWidth,
      halfDepth,
      foundationPad: options?.foundationPad ?? 0.75,
      sampleGroundY: this.sampleWorldGroundY,
    });
    obj.position.set(x, fp.placeY, z);
    obj.rotation.y = yaw;
    attachStoneFoundation(obj, halfWidth * 2, halfDepth * 2, fp.foundationDepth, {
      cylindrical: options?.cylindrical,
      desertTint: options?.desertTint,
      receiveShadow: options?.receiveShadow,
    });
  }

  private isAnyBridgeAt = (wx: number, wz: number): boolean => {
    return isOnBridge(wx, wz, this.worldSeed) || this.isOnPlacedBridge(wx, wz) || this.getHarborDeckY(wx, wz) !== null;
  };

  private sampleGroundSlopeHeights(
    x: number,
    z: number,
    yaw: number,
    halfExtent: number,
  ): { front: number; back: number; left: number; right: number; halfExtent: number } | undefined {
    if (this.locationMode !== 'world' || this.isAnyBridgeAt(x, z)) return undefined;
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    return {
      front: this.fastGroundY(x + sinY * halfExtent, z + cosY * halfExtent, 0),
      back: this.fastGroundY(x - sinY * halfExtent, z - cosY * halfExtent, 0),
      left: this.fastGroundY(x + cosY * halfExtent, z - sinY * halfExtent, 0),
      right: this.fastGroundY(x - cosY * halfExtent, z + sinY * halfExtent, 0),
      halfExtent,
    };
  }

  private getUnderwaterAssets(): UnderwaterAssetCache {
    if (!this.underwaterAssets) {
      this.underwaterAssets = createUnderwaterAssetCache();
    }
    return this.underwaterAssets;
  }

  private getChunkAssets() {
    if (this.chunkAssetCache) return this.chunkAssetCache;
    const tag = <T extends THREE.Material | THREE.BufferGeometry>(obj: T): T => {
      obj.userData.shared = true;
      return obj;
    };
    const applyWorldTriplanarDetail = (
      mat: THREE.MeshStandardMaterial,
      rockTex: THREE.Texture | undefined,
      isCapital: boolean,
      useSlopeRockSamples: boolean,
    ): THREE.MeshStandardMaterial => {
      if (!rockTex) return mat;
      const originUniform = { value: new THREE.Vector2(0, 0) };
      mat.userData.triOriginOffset = originUniform;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uRockDetailMap = { value: rockTex };
        shader.uniforms.uGroundScale = { value: isCapital ? 0.3 : 0.26 };
        shader.uniforms.uRockScale = { value: 0.24 };
        shader.uniforms.uOriginOffset = originUniform;

        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
uniform vec2 uOriginOffset;
varying vec3 vTriWorldPos;
varying vec3 vTriWorldNormal;`,
          )
          .replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
vec4 triWp = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  triWp = instanceMatrix * triWp;
#endif
triWp = modelMatrix * triWp;
vTriWorldPos = triWp.xyz + vec3( uOriginOffset.x, 0.0, uOriginOffset.y );
vTriWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );`,
          );

        const slopeSamplesGlsl = useSlopeRockSamples
          ? `  vec4 triColor = topSample * triW.y;
  if ( triW.x > 0.05 ) {
    vec4 rx = texture2D( uRockDetailMap, vTriWorldPos.zy * uRockScale );
    triColor += clamp( rx * 1.38 + 0.14, 0.0, 1.0 ) * triW.x;
  }
  if ( triW.z > 0.05 ) {
    vec4 rz = texture2D( uRockDetailMap, vTriWorldPos.xy * uRockScale );
    triColor += clamp( rz * 1.38 + 0.14, 0.0, 1.0 ) * triW.z;
  }`
          : `  vec4 triColor = topSample;`;

        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
uniform sampler2D uRockDetailMap;
uniform float uGroundScale;
uniform float uRockScale;
varying vec3 vTriWorldPos;
varying vec3 vTriWorldNormal;`,
          )
          .replace(
            '#include <map_fragment>',
            `vec3 triW = pow( max( abs( vTriWorldNormal ), vec3( 0.0001 ) ), vec3( 4.0 ) );
triW /= max( triW.x + triW.y + triW.z, 0.0001 );
float triLumDetail = 0.85;
float snowSurfaceMask = 0.0;
#ifdef USE_COLOR
  float cMin = min( vColor.r, min( vColor.g, vColor.b ) );
  snowSurfaceMask = smoothstep( 0.22, 0.54, cMin ) * smoothstep( 0.88, 1.08, vColor.b / max( vColor.r, 0.02 ) );
#endif
#ifdef USE_MAP
  vec4 topSample = texture2D( map, vTriWorldPos.xz * uGroundScale );
${slopeSamplesGlsl}
  // Centered around neutral terrain linear luminance (~0.72) so biome & season colors stay rich and balanced
  vec3 detailBoost = clamp( ( triColor.rgb - 0.72 ) * 1.15 + 0.96, 0.66, 1.14 );
  if ( snowSurfaceMask > 0.01 ) {
    // High-frequency snow micro-noise + anisotropic wind-drift bands + cool lee-slope shadow
    vec2 sCell = vTriWorldPos.xz * 3.1;
    float sMicro = fract( sin( dot( floor( sCell * 2.4 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
    float driftCoord = vTriWorldPos.x * 0.17 + vTriWorldPos.z * 0.14;
    float driftRipple = sin( driftCoord * 1.35 + sin( vTriWorldPos.z * 0.11 - vTriWorldPos.x * 0.08 ) * 1.6 ) * 0.5 + 0.5;
    float leeShade = clamp( 1.0 - max( 0.0, dot( normalize( vTriWorldNormal ), normalize( vec3( 0.502, 0.781, 0.39 ) ) ) ), 0.0, 1.0 );
    float slopeCrest = clamp( 1.0 - abs( vTriWorldNormal.y ), 0.0, 1.0 );
    vec3 snowShade = mix( vec3( 0.86, 0.91, 0.97 ), vec3( 1.0, 1.0, 1.01 ), driftRipple * 0.68 + sMicro * 0.32 );
    snowShade *= mix( 1.0, 0.78, clamp( leeShade * 0.85 + slopeCrest * 0.35, 0.0, 1.0 ) );
    vec3 snowBoost = clamp( detailBoost * 0.55 + 0.43, 0.78, 1.0 ) * snowShade;
    detailBoost = mix( detailBoost, snowBoost, snowSurfaceMask );
  }
  diffuseColor.rgb *= detailBoost;
  triLumDetail = dot( detailBoost, vec3( 0.299, 0.587, 0.114 ) );
#endif`,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
float slopeRockMask = clamp( 1.0 - abs( vTriWorldNormal.y ), 0.0, 1.0 );
roughnessFactor = clamp( roughnessFactor + ( 0.86 - triLumDetail ) * 0.3 - slopeRockMask * 0.08 + snowSurfaceMask * 0.06, 0.62, 0.99 );`,
          );
      };
      mat.customProgramCacheKey = () =>
        `triplanar_ground_v7_${isCapital ? 'cap' : 'wild'}_${useSlopeRockSamples ? 'full' : 'lite'}`;
      return mat;
    };

    const useHeavyPbr = !this.isTouchDevice && !this.isSoftwareGl;
    this.chunkAssetCache = {
      groundMatCap: tag(
        applyWorldTriplanarDetail(
          new THREE.MeshStandardMaterial({
            map: this.textures?.villageGround,
            bumpMap: useHeavyPbr ? this.textures?.groundBump : null,
            bumpScale: 0.14,
            roughnessMap: useHeavyPbr ? this.textures?.groundRoughness : null,
            vertexColors: true,
            roughness: 0.93,
            metalness: 0.03,
          }),
          this.textures?.rockAlbedo,
          true,
          useHeavyPbr,
        ),
      ),
      groundMatWild: tag(
        applyWorldTriplanarDetail(
          new THREE.MeshStandardMaterial({
            map: this.textures?.highlandGround,
            bumpMap: useHeavyPbr ? this.textures?.groundBump : null,
            bumpScale: 0.18,
            roughnessMap: useHeavyPbr ? this.textures?.groundRoughness : null,
            vertexColors: true,
            roughness: 0.93,
            metalness: 0.03,
          }),
          this.textures?.rockAlbedo,
          false,
          useHeavyPbr,
        ),
      ),
      waterMat: tag(
        new THREE.ShaderMaterial({
          uniforms: {
            uWaterTime: { value: 0 },
            uWindStrength: { value: 1.0 },
            uWaterMap: { value: this.textures?.waterSurface ?? null },
            uHasMap: { value: this.textures?.waterSurface ? 1.0 : 0.0 },
            uSkyColor: { value: new THREE.Color(0x93c5fd) },
            uSunColor: { value: new THREE.Color(0xfffbeb) },
            uSunDir: { value: new THREE.Vector3(0.45, 0.75, 0.45).normalize() },
            uFogColor: { value: new THREE.Color(0xcbd5e1) },
            uFogNear: { value: 45.0 },
            uFogFar: { value: 210.0 },
            uOriginOffset: { value: new THREE.Vector2(0, 0) },
          },
          vertexShader: `
attribute float aDepth;
uniform float uWaterTime;
uniform float uWindStrength;
uniform vec2 uOriginOffset;
varying vec3 vWorldPos;
varying float vDepth;
varying float vWaveH;
varying float vFogDepth;

void main() {
  vec4 wBase = modelMatrix * vec4(position, 1.0);
  vec2 phasePos = wBase.xz + uOriginOffset;
  float waveMask = smoothstep(0.12, 1.4, aDepth);
  float w1 = sin(phasePos.x * 0.28 + uWaterTime * 1.45 + phasePos.y * 0.19);
  float w2 = cos(phasePos.y * 0.34 - uWaterTime * 1.18 + phasePos.x * 0.14);
  float waveH = (w1 * 0.065 + w2 * 0.048) * waveMask * clamp(uWindStrength, 0.3, 2.2);
  vec3 displaced = position + vec3(0.0, waveH, 0.0);
  vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
  vWorldPos = worldPos.xyz;
  vDepth = aDepth;
  vWaveH = waveH;
  vec4 mvPosition = viewMatrix * worldPos;
  vFogDepth = -mvPosition.z;
  gl_Position = projectionMatrix * mvPosition;
}`,
          fragmentShader: `
uniform float uWaterTime;
uniform sampler2D uWaterMap;
uniform float uHasMap;
uniform vec2 uOriginOffset;
uniform vec3 uSkyColor;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
varying vec3 vWorldPos;
varying float vDepth;
varying float vWaveH;
varying float vFogDepth;

void main() {
  vec2 phaseXZ = vWorldPos.xz + uOriginOffset;
  vec2 uvA = phaseXZ * 0.065 + vec2(uWaterTime * 0.032, uWaterTime * 0.021);
  vec2 uvB = phaseXZ * 0.095 + vec2(-uWaterTime * 0.024, uWaterTime * 0.035);
  vec4 sA = uHasMap > 0.5 ? texture2D(uWaterMap, uvA) : vec4(0.5 + 0.5 * sin(uvA.x * 12.0 + uvA.y * 8.0));
  vec4 sB = uHasMap > 0.5 ? texture2D(uWaterMap, uvB) : vec4(0.5 + 0.5 * cos(uvB.x * 10.0 - uvB.y * 13.0));
  float nA = sA.b;
  float nB = sB.g;
  float rA = sA.r;
  float rB = sB.r;
  float rippleNoise = (nA + nB) * 0.5;
  float crest = smoothstep(0.54, 0.86, rippleNoise + vWaveH * 2.1);

  float nx = (rA - rB) * 0.42 + cos(phaseXZ.x * 0.36 + uWaterTime * 1.45) * 0.14;
  float nz = (nA - nB) * 0.42 - sin(phaseXZ.y * 0.42 - uWaterTime * 1.18) * 0.14;
  vec3 N = normalize(vec3(nx, 1.0, nz));
  vec3 V = normalize(cameraPosition - vWorldPos);
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(max(1.0 - ndotv, 0.0001), 3.0);

  vec3 shallowCol = vec3(0.14, 0.78, 0.76);
  vec3 midCol = vec3(0.05, 0.46, 0.74);
  vec3 deepCol = vec3(0.03, 0.17, 0.38);
  float shallowT = smoothstep(0.0, 3.2, vDepth);
  float deepT = smoothstep(2.6, 15.0, vDepth);
  vec3 baseCol = mix(shallowCol, midCol, shallowT);
  baseCol = mix(baseCol, deepCol, deepT);
  baseCol += vec3(0.09, 0.2, 0.22) * crest * (1.0 - deepT * 0.65);

  float foamBand = 1.0 - smoothstep(0.04, 0.96, vDepth);
  float foamRipple = sin(vDepth * 14.0 - uWaterTime * 2.9 + rippleNoise * 5.2) * 0.5 + 0.5;
  float edgeLine = (1.0 - smoothstep(0.0, 0.28, vDepth)) * 0.86;
  float foam = clamp(edgeLine + foamBand * smoothstep(0.4, 0.82, foamRipple) * 0.68, 0.0, 1.0);
  baseCol = mix(baseCol, vec3(0.92, 0.97, 1.0), foam * 0.82);

  baseCol = mix(baseCol, uSkyColor * 0.95 + vec3(0.08, 0.12, 0.16), fresnel * 0.44);
  vec3 L = normalize(uSunDir);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0001), 64.0);
  float glint = smoothstep(0.45, 0.92, spec) * 0.85 + spec * 0.35;
  baseCol += uSunColor * glint;

  float alpha = clamp(mix(0.56, 0.88, smoothstep(0.2, 9.5, vDepth)) + foam * 0.28 + fresnel * 0.1, 0.45, 0.94);
  float fogFactor = smoothstep(uFogNear, max(uFogNear + 1.0, uFogFar), vFogDepth);
  baseCol = mix(baseCol, uFogColor, clamp(fogFactor, 0.0, 1.0));
  gl_FragColor = vec4(baseCol, alpha);
}`,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
      rockGeo: tag(new THREE.DodecahedronGeometry(0.65, 0)),
      rockMat: tag(
        new THREE.MeshStandardMaterial({
          map: this.textures?.rockAlbedo,
          bumpMap: useHeavyPbr ? this.textures?.rockBump : null,
          bumpScale: 0.16,
          color: 0xb0b5ba,
          roughness: 0.9,
          metalness: 0.04,
        }),
      ),
      herbLeafMat: tag(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.78 })),
      herbBloomMat: tag(new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x881337, emissiveIntensity: 0.3 })),
      herbStemGeo: tag(new THREE.ConeGeometry(0.18, 0.55, 5)),
      herbFlowerGeo: tag(new THREE.SphereGeometry(0.11, 6, 6)),
      soilMat: tag(
        new THREE.MeshStandardMaterial({
          map: this.textures?.highlandGround,
          bumpMap: useHeavyPbr ? this.textures?.groundBump : null,
          bumpScale: 0.08,
          color: 0x6b3516,
          roughness: 0.95,
        }),
      ),
      wheatMat: tag(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.8 })),
      soilGeo: tag(new THREE.BoxGeometry(1.2, 0.16, 1.4)),
      wheatGeo: tag(new THREE.ConeGeometry(0.35, 1.05, 5)),
    };
    return this.chunkAssetCache;
  }

  private buildChunkTerrainStage(
    cx: number,
    cz: number,
    precomputed?: ChunkTerrainPayload,
  ): { group: THREE.Group; grid: ChunkTerrainGrid } {
    const group = new THREE.Group();
    const chunkKey = `${cx},${cz}`;
    const centerX = cx * CHUNK_SIZE;
    const centerZ = cz * CHUNK_SIZE;
    const castShadow = this.shadowsEnabled();
    const assets = this.getChunkAssets();

    // Reuse Worker-computed transferable payload when available, otherwise run identical pure math synchronously
    const payload = precomputed ?? computeChunkTerrainPayload(cx, cz, this.worldSeed);
    const grid = hydrateChunkTerrainGrid(payload);
    if (this.chunkTerrainGrids.size >= 36) {
      const oldestKey = this.chunkTerrainGrids.keys().next().value;
      if (oldestKey !== undefined) this.chunkTerrainGrids.delete(oldestKey);
    }
    this.chunkTerrainGrids.set(chunkKey, grid);
    const { segs, hasWater } = grid;

    const geo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const norms = geo.attributes.normal as THREE.BufferAttribute;
    const posArr = pos.array as Float32Array;
    const normArr = norms.array as Float32Array;
    const { positionsY, normals, colors } = payload;

    for (let i = 0; i < pos.count; i++) {
      posArr[i * 3 + 1] = positionsY[i];
    }
    normArr.set(normals);
    pos.needsUpdate = true;
    norms.needsUpdate = true;
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const baseY = new Float32Array(positionsY);
    const baseColors = new Float32Array(colors);
    this.chunkGroundMeshes.set(chunkKey, {
      geo,
      centerX,
      centerZ,
      baseY,
      baseColors,
    });

    const isCapitalChunk = cx === 0 && cz === 0;
    const groundMat = isCapitalChunk ? assets.groundMatCap : assets.groundMatWild;
    const ground = new THREE.Mesh(geo, groundMat);
    ground.position.set(centerX, 0, centerZ);
    ground.receiveShadow = castShadow;
    group.add(ground);
    this.applyChunkExcavations(chunkKey);

    // River, lake & ocean water plane restricted strictly to wet triangles (index/depth computed in Worker)
    if (hasWater && this.textures && payload.waterDepths && payload.waterIndices && payload.waterIndices.length > 0) {
      const waterGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, CHUNK_WATER_SEGS, CHUNK_WATER_SEGS);
      waterGeo.rotateX(-Math.PI / 2);
      waterGeo.setAttribute('aDepth', new THREE.BufferAttribute(payload.waterDepths, 1));
      waterGeo.setIndex(new THREE.BufferAttribute(payload.waterIndices, 1));
      const water = new THREE.Mesh(waterGeo, assets.waterMat);
      water.position.set(centerX, WATER_LEVEL, centerZ);
      group.add(water);
    }

    // Bridges wherever any highway/road crosses Silverflow River or valley tributaries in this chunk
    for (const crossing of getBridgeCrossingsForSeed(this.worldSeed)) {
      const bc = this.getChunkCoords(crossing.x, crossing.z);
      if (bc.cx === cx && bc.cz === cz) {
        const bridge = createBridgeGroup({
          castShadow,
          spanLength: crossing.spanLength,
          deckWidth: crossing.deckWidth,
          heightOffsetFromWater: crossing.deckTopY - WATER_LEVEL,
        });
        bridge.position.set(crossing.x, WATER_LEVEL, crossing.z);
        bridge.rotation.y = crossing.yaw;
        group.add(bridge);
      }
    }

    return { group, grid };
  }

  private populateChunkStructuresStage(cx: number, cz: number, group: THREE.Group, grid: ChunkTerrainGrid): void {
    const chunkKey = `${cx},${cz}`;
    const centerX = cx * CHUNK_SIZE;
    const centerZ = cz * CHUNK_SIZE;
    const castShadow = this.shadowsEnabled();
    const assets = this.getChunkAssets();
    const isCapitalChunk = cx === 0 && cz === 0;
    const rand = createSeededRng(hashChunkWithWorldSeed(cx, cz, this.worldSeed));

    // Reuse finalized chunk grid lookups so tree/structure placement avoids redundant noise evaluations
    const sampleHeightFinalized = (wx: number, wz: number) =>
      sampleFinalizedGridHeight(grid, wx, wz, this.sampleWorldGroundY);
    const sampleWaterTotal = (wx: number, wz: number) =>
      sampleFinalizedGridWater(grid, wx, wz, (ax, az) =>
        Math.max(getWaterFactor(ax, az, this.worldSeed), getOceanFactor(ax, az, this.worldSeed)),
      );
    const sampleBiomeFn = (wx: number, wz: number) =>
      sampleFinalizedGridBiome(grid, wx, wz, (ax, az) => getBiomeAt(ax, az, this.worldSeed));

    const midCell = Math.round(grid.segs * 0.5) + 1;
    const midIdx = midCell * grid.gridStride + midCell;
    const chunkBiome = grid.biomeGrid[midIdx];
    const centerTemp = grid.climateGrid
      ? grid.climateGrid[midIdx].temperature
      : sampleClimateAt(centerX, centerZ, this.worldSeed).temperature;
    const deferChunkProps = chunkBiome === 'tundra' || centerTemp < -0.08;
    const riverfordChunk = this.getChunkCoords(RIVERFORD_POS.x, RIVERFORD_POS.z);
    const oasisChunk = this.getChunkCoords(OASIS_POS.x, OASIS_POS.z);
    const isMajorCityChunk =
      isCapitalChunk ||
      (cx === riverfordChunk.cx && cz === riverfordChunk.cz) ||
      (cx === oasisChunk.cx && cz === oasisChunk.cz);

    const baseTreeCount = isCapitalChunk
      ? 8
      : chunkBiome === 'desert'
        ? 7
        : chunkBiome === 'meadow'
          ? 7
          : chunkBiome === 'savanna'
            ? 9
            : chunkBiome === 'cherry_blossom'
              ? 18
              : chunkBiome === 'forest' || chunkBiome === 'jungle'
                ? 24
                : 15;
    const treeCount =
      this.isTouchDevice || this.isSoftwareGl
        ? Math.max(4, Math.round(baseTreeCount * 0.65))
        : baseTreeCount;
    const batchedTreeSpecs: Array<{
      nodeId: string;
      tx: number;
      ty: number;
      tz: number;
      rotX: number;
      rotY: number;
      rotZ: number;
      scale: number;
      variant: TreeVariant;
      tintIdx: number;
    }> = [];
    for (let t = 0; t < treeCount; t++) {
      const tx = centerX + (rand() - 0.5) * (CHUNK_SIZE - 10);
      const tz = centerZ + (rand() - 0.5) * (CHUNK_SIZE - 10);
      if (Math.hypot(tx, tz) < 54) continue;
      if (Math.hypot(tx - RIVERFORD_POS.x, tz - RIVERFORD_POS.z) < 22) continue;
      if (Math.hypot(tx - HIGHLAND_CAVE_POS.x, tz - HIGHLAND_CAVE_POS.z) < 12) continue;
      if (Math.hypot(tx - EMBERVEIN_CAVE_POS.x, tz - EMBERVEIN_CAVE_POS.z) < 12) continue;
      if (Math.hypot(tx - SUNSCORCH_CAVE_POS.x, tz - SUNSCORCH_CAVE_POS.z) < 12) continue;
      if (sampleFinalizedGridRoad(grid, tx, tz, (ax, az) => getRoadFactor(ax, az)) > 0.35) continue;
      if (sampleWaterTotal(tx, tz) > 0.08 || sampleHeightFinalized(tx, tz) <= WATER_LEVEL + 0.45) continue;
      if (
        !isClearOfRoadCorridor({
          x: tx,
          z: tz,
          yaw: 0,
          halfWidth: 1.2,
          halfDepth: 1.2,
          corridorMargin: 2.6,
          seed: this.worldSeed,
        })
      ) {
        continue;
      }
      const treeBiome = sampleBiomeFn(tx, tz);
      const treeVariant: TreeVariant =
        treeBiome === 'desert'
          ? rand() > 0.52
            ? 'cactus'
            : rand() > 0.38
              ? 'shrub'
              : 'palm'
          : treeBiome === 'savanna'
            ? rand() > 0.25
              ? 'savanna'
              : 'shrub'
            : treeBiome === 'cherry_blossom'
              ? 'cherry'
              : treeBiome === 'forest'
                ? rand() > 0.32
                  ? 'forest'
                  : 'pine'
                : treeBiome === 'jungle'
                  ? rand() > 0.28
                    ? 'jungle'
                    : 'palm'
                  : treeBiome === 'tundra'
                    ? 'snow'
                    : treeBiome === 'autumn'
                      ? 'autumn'
                      : treeBiome === 'meadow'
                        ? rand() > 0.45
                          ? 'forest'
                          : 'pine'
                        : 'pine';
      const ty = sampleHeightFinalized(tx, tz);
      const tScale = 0.86 + rand() * 0.44;
      const tintVariantSeed = Math.floor(rand() * 3);
      const tRotX = (rand() - 0.5) * 0.1;
      const tRotY = rand() * Math.PI * 2;
      const tRotZ = (rand() - 0.5) * 0.1;
      const nodeId = `tree_${chunkKey}_${t}`;
      if (deferChunkProps) {
        const spawnTree = () => {
          if (!this.loadedChunks.has(chunkKey)) return;
          const tree = createTreeGroup(tScale, castShadow, treeVariant, tintVariantSeed);
          tree.position.set(tx, ty - 0.08, tz);
          tree.rotation.set(tRotX, tRotY, tRotZ);
          this.addResourceNode(group, chunkKey, nodeId, 'wood', tx, tz, tree, 3);
          this.addCircleCollider(this.overworldColliders, chunkKey, tx, tz, 0.7 * tScale);
        };
        this.deferredPropQueue.push({ chunkKey, run: spawnTree });
      } else {
        batchedTreeSpecs.push({
          nodeId,
          tx,
          ty,
          tz,
          rotX: tRotX,
          rotY: tRotY,
          rotZ: tRotZ,
          scale: tScale,
          variant: treeVariant,
          tintIdx: tintVariantSeed,
        });
      }
    }
    const shadowTreeInsts = this.flushTreeBatch(group, chunkKey, batchedTreeSpecs, castShadow);

    // Instanced highland rocks (with strict road corridor clearance)
    const rockCount = isCapitalChunk ? 6 : 24;
    const rocks = new THREE.InstancedMesh(assets.rockGeo, assets.rockMat, rockCount);
    rocks.castShadow = false;
    rocks.receiveShadow = false;
    let placedRocks = 0;
    for (let r = 0; r < rockCount; r++) {
      const rx = centerX + (rand() - 0.5) * (CHUNK_SIZE - 8);
      const rz = centerZ + (rand() - 0.5) * (CHUNK_SIZE - 8);
      if (Math.hypot(rx, rz) < 54) continue;
      if (
        !isClearOfRoadCorridor({
          x: rx,
          z: rz,
          yaw: 0,
          halfWidth: 0.9,
          halfDepth: 0.9,
          corridorMargin: 2.4,
          seed: this.worldSeed,
        })
      ) {
        continue;
      }
      if (sampleWaterTotal(rx, rz) > 0.08 || sampleHeightFinalized(rx, rz) <= WATER_LEVEL + 0.35) continue;
      if (Math.hypot(rx - HIGHLAND_CAVE_POS.x, rz - HIGHLAND_CAVE_POS.z) < 10) continue;
      if (Math.hypot(rx - EMBERVEIN_CAVE_POS.x, rz - EMBERVEIN_CAVE_POS.z) < 10) continue;
      if (Math.hypot(rx - SUNSCORCH_CAVE_POS.x, rz - SUNSCORCH_CAVE_POS.z) < 10) continue;
      const ry = sampleHeightFinalized(rx, rz) + 0.08;
      const rotX = rand() * 0.5;
      const rotY = rand() * Math.PI;
      const rotZ = rand() * 0.5;
      _rockDummy.position.set(rx, ry, rz);
      _rockDummy.rotation.set(rotX, rotY, rotZ);
      const s = 0.75 + rand() * 1.1;
      _rockDummy.scale.set(s * 1.2, s * 0.75, s);
      _rockDummy.updateMatrix();
      rocks.setMatrixAt(placedRocks, _rockDummy.matrix);
      _tempColor.setHSL(0.08, 0.06, 0.38 + rand() * 0.14);
      rocks.setColorAt(placedRocks, _tempColor);
      const collider: ColliderEntry = { kind: 'circle', chunkKey, x: rx, z: rz, r: 0.68 * s };
      this.overworldColliders.push(collider);
      this.chunkRocks.push({
        id: `rock_${chunkKey}_${placedRocks}`,
        chunkKey,
        mesh: rocks,
        index: placedRocks,
        x: rx,
        z: rz,
        baseScale: s,
        rotX,
        rotY,
        rotZ,
        hitsLeft: 3,
        maxHits: 3,
        broken: false,
        collider,
      });
      placedRocks++;
    }
    rocks.count = placedRocks;
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    group.add(rocks);

    // Interactive Ore Veins
    if (isCapitalChunk) {
      const capitalSurfaceVeins: ReadonlyArray<[number, number, 'stone' | 'coal' | 'iron']> = [
        [-52, 8, 'stone'],
        [50, 9, 'coal'],
        [-38, -36, 'iron'],
      ];
      capitalSurfaceVeins.forEach(([ox, oz, oreKind], idx) => {
        const vein = createOreVeinGroup(oreKind, castShadow);
        vein.position.set(ox, sampleHeightFinalized(ox, oz), oz);
        vein.rotation.y = idx * 1.1;
        const maxHits = oreKind === 'iron' ? 4 : 3;
        this.addResourceNode(group, chunkKey, `cap_ore_${idx}`, oreKind, ox, oz, vein, maxHits);
        this.addCircleCollider(this.overworldColliders, chunkKey, ox, oz, 1.05);
      });
    }

    const oreCount = isCapitalChunk ? 2 : 5;
    for (let o = 0; o < oreCount; o++) {
      const ox = centerX + (rand() - 0.5) * (CHUNK_SIZE - 16);
      const oz = centerZ + (rand() - 0.5) * (CHUNK_SIZE - 16);
      if (Math.hypot(ox, oz) < 54) continue;
      if (
        !isClearOfRoadCorridor({
          x: ox,
          z: oz,
          yaw: 0,
          halfWidth: 1.1,
          halfDepth: 1.1,
          corridorMargin: 2.4,
          seed: this.worldSeed,
        })
      ) {
        continue;
      }
      if (sampleWaterTotal(ox, oz) > 0.08 || sampleHeightFinalized(ox, oz) <= WATER_LEVEL + 0.4) continue;
      if (Math.hypot(ox - EMBERVEIN_CAVE_POS.x, oz - EMBERVEIN_CAVE_POS.z) < 8) continue;
      if (Math.hypot(ox - SUNSCORCH_CAVE_POS.x, oz - SUNSCORCH_CAVE_POS.z) < 8) continue;
      const oreRoll = rand();
      const oreBiome = getBiomeAt(ox, oz, this.worldSeed);
      const oreKind: 'stone' | 'coal' | 'iron' | 'goldOre' | 'crystal' =
        oreBiome === 'tundra' || oreBiome === 'obsidian'
          ? oreRoll > 0.65
            ? 'crystal'
            : oreRoll > 0.35
              ? 'iron'
              : 'coal'
          : oreBiome === 'desert'
            ? oreRoll > 0.65
              ? 'goldOre'
              : oreRoll > 0.35
                ? 'iron'
                : 'stone'
            : oreRoll > 0.68
              ? 'iron'
              : oreRoll > 0.35
                ? 'coal'
                : 'stone';
      const oy = sampleHeightFinalized(ox, oz) - 0.04;
      const oRotY = rand() * Math.PI * 2;
      const maxHits = oreKind === 'crystal' || oreKind === 'goldOre' ? 5 : oreKind === 'iron' ? 4 : 3;
      const oreNodeId = `ore_${chunkKey}_${o}`;
      const spawnOre = () => {
        if (!this.loadedChunks.has(chunkKey)) return;
        const vein = createOreVeinGroup(oreKind, castShadow);
        vein.position.set(ox, oy, oz);
        vein.rotation.y = oRotY;
        this.addResourceNode(group, chunkKey, oreNodeId, oreKind, ox, oz, vein, maxHits);
        this.addCircleCollider(this.overworldColliders, chunkKey, ox, oz, 1.05);
      };
      if (deferChunkProps) {
        this.deferredPropQueue.push({ chunkKey, run: spawnOre });
      } else {
        spawnOre();
      }
    }

    // Herb patches (batched into 2 InstancedMeshes inside mid-detail LOD group instead of 6 meshes/patch)
    const midDetailGroup = new THREE.Group();
    group.add(midDetailGroup);
    const herbBatchSpots: Array<{ herbId: string; hx: number; hy: number; hz: number }> = [];
    for (let h = 0; h < 2; h++) {
      const hx = centerX + (rand() - 0.5) * (CHUNK_SIZE - 16);
      const hz = centerZ + (rand() - 0.5) * (CHUNK_SIZE - 16);
      if (
        Math.hypot(hx, hz) < 52 ||
        sampleWaterTotal(hx, hz) > 0.08 ||
        sampleHeightFinalized(hx, hz) <= WATER_LEVEL + 0.4 ||
        !isClearOfRoadCorridor({
          x: hx,
          z: hz,
          yaw: 0,
          halfWidth: 0.7,
          halfDepth: 0.7,
          corridorMargin: 1.4,
          seed: this.worldSeed,
        })
      ) {
        continue;
      }
      const hy = sampleHeightFinalized(hx, hz);
      const herbId = `herb_${chunkKey}_${h}`;
      if (deferChunkProps) {
        const spawnHerb = () => {
          if (!this.loadedChunks.has(chunkKey)) return;
          const herbMesh = new THREE.Group();
          for (let k = 0; k < 3; k++) {
            const stem = new THREE.Mesh(assets.herbStemGeo, assets.herbLeafMat);
            stem.position.set((k - 1) * 0.25, 0.28, (k % 2) * 0.2);
            const flower = new THREE.Mesh(assets.herbFlowerGeo, assets.herbBloomMat);
            flower.position.set((k - 1) * 0.25, 0.56, (k % 2) * 0.2);
            herbMesh.add(stem, flower);
          }
          herbMesh.position.set(hx, hy, hz);
          this.addResourceNode(midDetailGroup, chunkKey, herbId, 'herb', hx, hz, herbMesh, 1);
        };
        this.deferredPropQueue.push({ chunkKey, run: spawnHerb });
      } else {
        herbBatchSpots.push({ herbId, hx, hy, hz });
      }
    }
    if (herbBatchSpots.length > 0) {
      const totalStems = herbBatchSpots.length * 3;
      const stemInst = new THREE.InstancedMesh(assets.herbStemGeo, assets.herbLeafMat, totalStems);
      const bloomInst = new THREE.InstancedMesh(assets.herbFlowerGeo, assets.herbBloomMat, totalStems);
      const idQuat = new THREE.Quaternion();
      const unitScale = new THREE.Vector3(1, 1, 1);
      const dummyAnchor = new THREE.Object3D();
      for (let hi = 0; hi < herbBatchSpots.length; hi++) {
        const sp = herbBatchSpots[hi];
        const refs: ResourceInstanceRef[] = [];
        for (let k = 0; k < 3; k++) {
          const idx = hi * 3 + k;
          const lx = (k - 1) * 0.25;
          const lz = (k % 2) * 0.2;
          const sPos = new THREE.Vector3(sp.hx + lx, sp.hy + 0.28, sp.hz + lz);
          const fPos = new THREE.Vector3(sp.hx + lx, sp.hy + 0.56, sp.hz + lz);
          _voxelMatrix.compose(sPos, idQuat, unitScale);
          stemInst.setMatrixAt(idx, _voxelMatrix);
          _voxelMatrix.compose(fPos, idQuat, unitScale);
          bloomInst.setMatrixAt(idx, _voxelMatrix);
          refs.push(
            { mesh: stemInst, index: idx, pos: sPos, quat: idQuat, baseScale: unitScale },
            { mesh: bloomInst, index: idx, pos: fPos, quat: idQuat, baseScale: unitScale },
          );
        }
        this.addResourceNode(midDetailGroup, chunkKey, sp.herbId, 'herb', sp.hx, sp.hz, dummyAnchor, 1, refs);
      }
      stemInst.instanceMatrix.needsUpdate = true;
      bloomInst.instanceMatrix.needsUpdate = true;
      stemInst.computeBoundingSphere();
      bloomInst.computeBoundingSphere();
      midDetailGroup.add(stemInst, bloomInst);
    }
    this.chunkLodRecords.set(chunkKey, {
      centerX,
      centerZ,
      midDetailGroup,
      rocksMesh: rocks,
      shadowTreeInsts,
    });

    // Guaranteed Landmark Cave Entrances: Deephollow, Embervein, Sunscorch (with stone foundations)
    const landmarkCaves: ReadonlyArray<{ id: string; title: string; seed: number; pos: { x: number; z: number } }> = [
      { id: 'cave_deephollow', title: 'Deephollow Ore Cavern', seed: 90421, pos: HIGHLAND_CAVE_POS },
      { id: 'cave_embervein', title: 'Embervein Crystal Cavern', seed: 44817, pos: EMBERVEIN_CAVE_POS },
      { id: 'cave_sunscorch', title: 'Sunscorch Gold Mine', seed: 77319, pos: SUNSCORCH_CAVE_POS },
    ];
    for (const lc of landmarkCaves) {
      const lcChunk = this.getChunkCoords(lc.pos.x, lc.pos.z);
      if (cx === lcChunk.cx && cz === lcChunk.cz) {
        const caveVis = createCaveEntranceGroup(castShadow);
        const caveFp = sampleStructureFootprint({
          x: lc.pos.x,
          z: lc.pos.z,
          yaw: 0,
          halfWidth: 4.4,
          halfDepth: 3.0,
          foundationPad: 0.95,
          sampleGroundY: this.sampleWorldGroundY,
        });
        caveVis.position.set(lc.pos.x, caveFp.placeY - 0.25, lc.pos.z);
        caveVis.rotation.y = 0;
        group.add(caveVis);
        // Side boulders only — back tunnel stays physically open so players walk straight into the earth!
        this.addCircleCollider(this.overworldColliders, chunkKey, lc.pos.x - 4.2, lc.pos.z, 1.95);
        this.addCircleCollider(this.overworldColliders, chunkKey, lc.pos.x + 4.2, lc.pos.z, 1.95);
        const curAnchors = [...getWorldCaveAnchors()];
        if (!curAnchors.some((a) => Math.abs(a.x - lc.pos.x) < 2 && Math.abs(a.z - lc.pos.z) < 2)) {
          curAnchors.push({ x: lc.pos.x, z: lc.pos.z, yaw: 0 });
          setWorldCaveAnchors(curAnchors);
          this.applyChunkExcavations(chunkKey);
        }
        this.caveEntrances.push({
          id: lc.id,
          title: lc.title,
          seed: lc.seed,
          x: lc.pos.x,
          z: lc.pos.z + 1.4,
          chunkKey,
        });
      }
    }

    // Frontier / Wilderness Structures (Deferred until chunk terrain grid is finalized, 4-corner snapped & road-cleared)
    if (!isCapitalChunk && this.textures) {
      const usedSpots: PlacedSpotRecord[] = [
        { x: RIVERFORD_POS.x, z: RIVERFORD_POS.z, radius: 24 },
        { x: OASIS_POS.x, z: OASIS_POS.z, radius: 28 },
        { x: FROSTPEAK_POS.x, z: FROSTPEAK_POS.z, radius: 22 },
        { x: CATACOMBS_POS.x, z: CATACOMBS_POS.z, radius: 22 },
        { x: SOVYONG_POS.x, z: SOVYONG_POS.z, radius: 22 },
        { x: GORGE_GATE_POS.x, z: GORGE_GATE_POS.z, radius: 14 },
        { x: HIGHLAND_CAVE_POS.x, z: HIGHLAND_CAVE_POS.z, radius: 14 },
        { x: EMBERVEIN_CAVE_POS.x, z: EMBERVEIN_CAVE_POS.z, radius: 14 },
        { x: SUNSCORCH_CAVE_POS.x, z: SUNSCORCH_CAVE_POS.z, radius: 14 },
        { x: JUNGLE_POS.x, z: JUNGLE_POS.z, radius: 16 },
      ];
      const numBuilds = isMajorCityChunk ? 2 : 3;
      const quadrants: ReadonlyArray<[number, number]> = [
        [-28, -28],
        [28, -28],
        [-28, 28],
        [28, 28],
      ];
      const retryOffsets: ReadonlyArray<[number, number]> = [
        [0, 0],
        [6, 0],
        [-6, 0],
        [0, 6],
        [0, -6],
      ];

      for (let b = 0; b < numBuilds; b++) {
        const [qx, qz] = quadrants[(b + Math.abs(cx + cz)) % quadrants.length];
        const baseX = centerX + qx + (rand() - 0.5) * 16;
        const baseZ = centerZ + qz + (rand() - 0.5) * 16;
        const yaw = rand() * Math.PI * 2;
        const buildRoll = rand();

        let structKind: WorldStructureKind;
        let variantType:
          | 'desertTemple'
          | 'desertHut'
          | 'cottage'
          | 'campsite'
          | 'watchtower'
          | 'windmill'
          | 'shrine'
          | 'ruin';

        if (chunkBiome === 'desert' && buildRoll < 0.45) {
          structKind = buildRoll < 0.2 ? 'desertTemple' : 'desertHut';
          variantType = structKind;
        } else if (buildRoll < 0.22) {
          structKind = 'cottage';
          variantType = 'cottage';
        } else if (buildRoll < 0.42) {
          structKind = 'campsite';
          variantType = 'campsite';
        } else if (buildRoll < 0.6) {
          structKind = 'watchtower';
          variantType = 'watchtower';
        } else if (buildRoll < 0.78 && (chunkBiome === 'meadow' || chunkBiome === 'highland' || chunkBiome === 'autumn')) {
          structKind = 'windmill';
          variantType = 'windmill';
        } else if (buildRoll < 0.9) {
          structKind = 'shrine';
          variantType = 'shrine';
        } else {
          structKind = 'ruin';
          variantType = 'ruin';
        }

        let accepted: ReturnType<typeof evaluateStructurePlacement> | null = null;
        for (const [ox, oz] of retryOffsets) {
          const check = evaluateStructurePlacement({
            kind: structKind,
            x: baseX + ox,
            z: baseZ + oz,
            yaw,
            seed: this.worldSeed,
            existingSpots: usedSpots,
            sampleGroundY: sampleHeightFinalized,
            sampleWaterFactor: sampleWaterTotal,
            sampleBiome: sampleBiomeFn,
          });
          if (check.valid) {
            accepted = check;
            break;
          }
        }
        if (!accepted) continue;

        const { x: rx, z: rz, footprint } = accepted;
        const spec = STRUCTURE_SPECS[structKind];
        usedSpots.push({ x: rx, z: rz, radius: Math.hypot(spec.halfWidth, spec.halfDepth) });

        if (variantType === 'desertTemple') {
          const temple = createDesertTempleGroup(castShadow);
          temple.position.set(rx, footprint.placeY, rz);
          temple.rotation.y = yaw;
          attachStoneFoundation(temple, spec.halfWidth * 2, spec.halfDepth * 2, footprint.foundationDepth, {
            desertTint: true,
            receiveShadow: castShadow,
          });
          group.add(temple);
          this.addBoxCollider(this.overworldColliders, chunkKey, rx, rz, 4.6, 4.6, yaw);
        } else if (variantType === 'desertHut') {
          const villa = createDesertHutGroup(castShadow);
          villa.position.set(rx, footprint.placeY, rz);
          villa.rotation.y = yaw;
          attachStoneFoundation(villa, spec.halfWidth * 2, spec.halfDepth * 2, footprint.foundationDepth, {
            desertTint: true,
            receiveShadow: castShadow,
          });
          batchStaticMeshesInGroup(villa);
          group.add(villa);
          this.addBoxCollider(this.overworldColliders, chunkKey, rx, rz, 3.8, 3.4, yaw);
          this.worldDoors.push({
            id: `wild_villa_${chunkKey}_${b}`,
            title: 'Desert Nomad Villa',
            kind: 'cottage',
            x: rx + Math.sin(yaw) * 5.4,
            z: rz + Math.cos(yaw) * 5.4,
            chunkKey,
          });
        } else if (variantType === 'cottage') {
          const cottage = createHouseGroup(rand() > 0.5 ? 'cottage' : 'townhouse', this.textures, castShadow);
          cottage.position.set(rx, footprint.placeY, rz);
          cottage.rotation.y = yaw;
          attachStoneFoundation(cottage, spec.halfWidth * 2, spec.halfDepth * 2, footprint.foundationDepth, {
            receiveShadow: castShadow,
          });
          batchStaticMeshesInGroup(cottage);
          group.add(cottage);
          this.addBoxCollider(this.overworldColliders, chunkKey, rx, rz, 4.7, 3.7, yaw);
          this.worldDoors.push({
            id: `wild_house_${chunkKey}_${b}`,
            title: 'Frontier Timber Homestead',
            kind: 'cabin',
            x: rx + Math.sin(yaw) * 5.4,
            z: rz + Math.cos(yaw) * 5.4,
            chunkKey,
          });
        } else if (variantType === 'campsite') {
          const camp = createCampsiteGroup(castShadow);
          camp.position.set(rx, footprint.placeY, rz);
          camp.rotation.y = yaw;
          attachStoneFoundation(camp, spec.halfWidth * 2, spec.halfDepth * 2, Math.min(footprint.foundationDepth, 1.4), {
            cylindrical: true,
            receiveShadow: castShadow,
          });
          group.add(camp);
          this.addCircleCollider(this.overworldColliders, chunkKey, rx, rz, 2.2);
          if (rand() < 0.08) {
            const crateX = rx - 2.8;
            const crateZ = rz + 1.8;
            if (isClearOfRoadCorridor({ x: crateX, z: crateZ, yaw: 0, halfWidth: 0.9, halfDepth: 0.9, corridorMargin: 1.5, seed: this.worldSeed })) {
              const crate = createLootCrateGroup(castShadow);
              crate.position.set(crateX, sampleHeightFinalized(crateX, crateZ), crateZ);
              this.addResourceNode(group, chunkKey, `crate_${chunkKey}_${b}`, 'crate', crateX, crateZ, crate, 1);
              this.addCircleCollider(this.overworldColliders, chunkKey, crateX, crateZ, 0.85);
            }
          }
        } else if (variantType === 'watchtower') {
          const tower = createWatchtowerGroup(this.textures, castShadow);
          tower.position.set(rx, footprint.placeY, rz);
          tower.rotation.y = yaw;
          attachStoneFoundation(tower, spec.halfWidth * 2, spec.halfDepth * 2, footprint.foundationDepth, {
            receiveShadow: castShadow,
          });
          group.add(tower);
          this.addBoxCollider(this.overworldColliders, chunkKey, rx, rz, 2.25, 2.25, yaw);
        } else if (variantType === 'windmill') {
          const mill = createWindmillGroup(this.textures, castShadow);
          mill.group.position.set(rx, footprint.placeY, rz);
          mill.group.rotation.y = yaw;
          attachStoneFoundation(mill.group, spec.halfWidth * 2, spec.halfDepth * 2, footprint.foundationDepth, {
            cylindrical: true,
            receiveShadow: castShadow,
          });
          group.add(mill.group);
          this.addCircleCollider(this.overworldColliders, chunkKey, rx, rz, 3.1);
          this.spinningWheels.push({ mesh: mill.bladeHub, axis: 'z', speed: 0.75, chunkKey });

          for (let px = -1; px <= 1; px++) {
            const wx = rx + 5.2 + px * 1.4;
            const wz = rz + 1.5;
            if (!isClearOfRoadCorridor({ x: wx, z: wz, yaw: 0, halfWidth: 0.8, halfDepth: 0.8, corridorMargin: 1.5, seed: this.worldSeed })) {
              continue;
            }
            const patch = new THREE.Group();
            const soil = new THREE.Mesh(assets.soilGeo, assets.soilMat);
            soil.position.y = 0.08;
            const stalk = new THREE.Mesh(assets.wheatGeo, assets.wheatMat);
            stalk.position.y = 0.62;
            patch.add(soil, stalk);
            patch.position.set(wx, sampleHeightFinalized(wx, wz), wz);
            this.addResourceNode(group, chunkKey, `wildwheat_${chunkKey}_${b}_${px}`, 'wheat', wx, wz, patch, 1);
          }
        } else if (variantType === 'shrine') {
          const shrine = createShrineGroup(castShadow);
          shrine.position.set(rx, footprint.placeY, rz);
          shrine.rotation.y = yaw;
          attachStoneFoundation(shrine, spec.halfWidth * 2, spec.halfDepth * 2, footprint.foundationDepth, {
            cylindrical: true,
            receiveShadow: castShadow,
          });
          group.add(shrine);
          this.addCircleCollider(this.overworldColliders, chunkKey, rx, rz, 1.85);
        } else {
          const ruin = createRuinArchGroup(this.textures, castShadow);
          ruin.position.set(rx, footprint.placeY, rz);
          ruin.rotation.y = yaw;
          attachStoneFoundation(ruin, spec.halfWidth * 2, spec.halfDepth * 2, footprint.foundationDepth, {
            receiveShadow: castShadow,
          });
          group.add(ruin);
          const cos = Math.cos(yaw);
          this.addCircleCollider(this.overworldColliders, chunkKey, rx - cos * 2.8, rz + Math.sin(yaw) * 2.8, 1.15);
          this.addCircleCollider(this.overworldColliders, chunkKey, rx + cos * 2.8, rz - Math.sin(yaw) * 2.8, 1.15);
        }
      }

      // Procedural Underground Cave Entrances across outer wilderness (~78% of chunks)
      if (!isMajorCityChunk && rand() < 0.78) {
        const cvx = centerX + (rand() - 0.5) * 44;
        const cvz = centerZ + (rand() - 0.5) * 44;
        const cavePlacement = evaluateStructurePlacement({
          kind: 'cave',
          x: cvx,
          z: cvz,
          yaw: 0,
          seed: this.worldSeed,
          existingSpots: usedSpots,
          sampleGroundY: sampleHeightFinalized,
          sampleWaterFactor: sampleWaterTotal,
          sampleBiome: sampleBiomeFn,
        });
        if (cavePlacement.valid) {
          usedSpots.push({ x: cvx, z: cvz, radius: 14 });
          const caveMesh = createCaveEntranceGroup(castShadow);
          caveMesh.position.set(cvx, cavePlacement.footprint.placeY - 0.25, cvz);
          group.add(caveMesh);
          // Side boulders only — tunnel mouth stays physically open into the linked 3D cave network
          this.addCircleCollider(this.overworldColliders, chunkKey, cvx - 4.2, cvz, 1.95);
          this.addCircleCollider(this.overworldColliders, chunkKey, cvx + 4.2, cvz, 1.95);
          const curAnchors = [...getWorldCaveAnchors()];
          if (!curAnchors.some((a) => Math.abs(a.x - cvx) < 2 && Math.abs(a.z - cvz) < 2)) {
            curAnchors.push({ x: cvx, z: cvz, yaw: 0 });
            setWorldCaveAnchors(curAnchors);
            this.applyChunkExcavations(chunkKey);
          }
          const caveNames = [
            'Ironvein Hollow',
            'Shadowmist Grotto',
            'Crystalvault Mine',
            'Obsidian Fissure',
            'Echoing Cavern',
            'Goldseam Drift',
            'Mythril Shaft',
          ];
          const caveChunkHash = hashChunkWithWorldSeed(cx, cz, this.worldSeed);
          this.caveEntrances.push({
            id: `cave_${chunkKey}`,
            title: `${caveNames[caveChunkHash % caveNames.length]} (${cx},${cz})`,
            seed: (caveChunkHash ^ 0x29a1b3) >>> 0,
            x: cvx,
            z: cvz + 1.4,
            chunkKey,
          });
        }
      }

      // Very rare overworld roaming Dungeon Gates (~9% in distant chunks; road-cleared & snapped)
      if (Math.abs(cx) + Math.abs(cz) >= 2 && rand() < 0.09) {
        const gx = centerX + (rand() - 0.5) * 24;
        const gz = centerZ + (rand() - 0.5) * 24;
        const gyaw = rand() * Math.PI;
        const gateCheck = evaluateStructurePlacement({
          kind: 'dungeonGate',
          x: gx,
          z: gz,
          yaw: gyaw,
          seed: this.worldSeed,
          existingSpots: usedSpots,
          sampleGroundY: sampleHeightFinalized,
          sampleWaterFactor: sampleWaterTotal,
          sampleBiome: sampleBiomeFn,
        });
        if (gateCheck.valid) {
          const rank: DungeonRank = rollCaveDungeonRarity(rand()) ?? 'common';
          const visual = createDungeonGateGroup(rank, this.textures, castShadow);
          visual.group.position.set(gx, gateCheck.footprint.placeY - 0.15, gz);
          visual.group.rotation.y = gyaw;
          group.add(visual.group);
          const curAnchors = [...getWorldCaveAnchors()];
          if (!curAnchors.some((a) => Math.abs(a.x - gx) < 4 && Math.abs(a.z - gz) < 4)) {
            curAnchors.push({ x: gx, z: gz, yaw: gyaw });
            setWorldCaveAnchors(curAnchors);
            this.applyChunkExcavations(chunkKey);
          }
          this.dungeonGates.push({
            id: `gate_${chunkKey}`,
            rank,
            x: gx,
            z: gz,
            chunkKey,
            visual,
          });
        }
      }
    }

    // =========================================================================
    // HARSANIA CAPITAL & WORKING ROYAL FARM ESTATE (Chunk 0,0)
    // =========================================================================
    if (isCapitalChunk && this.textures) {
      const plazaGeo = new THREE.PlaneGeometry(24, 24, 24, 24);
      plazaGeo.rotateX(-Math.PI / 2);
      const pPos = plazaGeo.attributes.position;
      const pIdx = plazaGeo.getIndex();
      if (pIdx) {
        const insideOctagon = new Uint8Array(pPos.count);
        for (let i = 0; i < pPos.count; i++) {
          const px = pPos.getX(i);
          const pz = pPos.getZ(i);
          const octDist = Math.max(Math.abs(px), Math.abs(pz), (Math.abs(px) + Math.abs(pz)) * 0.7071);
          if (octDist <= 11.8) {
            insideOctagon[i] = 1;
          }
        }
        const kept: number[] = [];
        for (let i = 0; i < pIdx.count; i += 3) {
          const a = pIdx.getX(i);
          const b = pIdx.getX(i + 1);
          const c = pIdx.getX(i + 2);
          if (insideOctagon[a] && insideOctagon[b] && insideOctagon[c]) {
            kept.push(a, b, c);
          }
        }
        plazaGeo.setIndex(kept);
      }
      const plazaBaseY = new Float32Array(pPos.count);
      for (let i = 0; i < pPos.count; i++) {
        plazaBaseY[i] = pPos.getY(i);
      }
      this.plazaPadMesh = { geo: plazaGeo, baseY: plazaBaseY };
      const plazaPad = new THREE.Mesh(
        plazaGeo,
        new THREE.MeshStandardMaterial({ map: this.textures.stoneWall, color: 0xb6b0a4, roughness: 0.88 }),
      );
      plazaPad.position.set(0, sampleGroundY(0, 0, 0.06, this.worldSeed), 0);
      plazaPad.receiveShadow = castShadow;
      group.add(plazaPad);
      this.applyPlazaExcavations();

      const capitalStaticBatch = new THREE.Group();

      const fountain = createFountainGroup(castShadow);
      fountain.position.set(0, sampleGroundY(0, 0, 0.16), 0);
      capitalStaticBatch.add(fountain);
      this.addCircleCollider(this.overworldColliders, chunkKey, 0, 0, 3.15);

      const bountyBoard = createBountyBoardGroup(castShadow);
      const boardYaw = Math.atan2(0 - this.bountyBoardPos.x, 8 - this.bountyBoardPos.z);
      bountyBoard.position.set(
        this.bountyBoardPos.x,
        sampleGroundY(this.bountyBoardPos.x, this.bountyBoardPos.z, 0.06, this.worldSeed),
        this.bountyBoardPos.z,
      );
      bountyBoard.rotation.y = boardYaw;
      capitalStaticBatch.add(bountyBoard);
      this.addBoxCollider(
        this.overworldColliders,
        chunkKey,
        this.bountyBoardPos.x,
        this.bountyBoardPos.z,
        1.45,
        0.55,
        boardYaw,
      );

      const stallSpecs: ReadonlyArray<[number, number, number, number]> = [
        [-8.2, -8.2, Math.PI / 4, 0xb91c1c],
        [8.2, -8.2, -Math.PI / 4, 0x1d4ed8],
        [-8.2, 8.2, Math.PI * 0.75, 0x0f766e],
        [8.2, 8.2, -Math.PI * 0.75, 0xd97706],
      ];
      for (const [sx, sz, syaw, scol] of stallSpecs) {
        const stall = createMarketStallGroup(scol, castShadow);
        this.seatStructureWithFoundation(stall, sx, sz, syaw, 1.85, 1.3, {
          foundationPad: 0.4,
          receiveShadow: castShadow,
        });
        capitalStaticBatch.add(stall);
        this.addBoxCollider(this.overworldColliders, chunkKey, sx, sz, 1.85, 1.3, syaw);
      }

      const lanternPoints: ReadonlyArray<[number, number, number]> = [
        [-3.8, -14, Math.PI / 2],
        [3.8, -14, -Math.PI / 2],
        [-3.8, -28, Math.PI / 2],
        [3.8, -28, -Math.PI / 2],
        [-3.8, 14, Math.PI / 2],
        [3.8, 14, -Math.PI / 2],
        [-3.8, 28, Math.PI / 2],
        [3.8, 28, -Math.PI / 2],
        [-14, -3.8, 0],
        [-14, 3.8, Math.PI],
        [-28, -3.8, 0],
        [-28, 3.8, Math.PI],
        [14, -3.8, 0],
        [14, 3.8, Math.PI],
        [28, -3.8, 0],
        [28, 3.8, Math.PI],
      ];
      const sharedLanternMat = this.getDynamicLanternMat();
      for (const [lx, lz, lyaw] of lanternPoints) {
        const lamp = createStreetLanternGroup(sharedLanternMat);
        lamp.position.set(lx, sampleHeightFinalized(lx, lz), lz);
        lamp.rotation.y = lyaw;
        capitalStaticBatch.add(lamp);
        this.addCircleCollider(this.overworldColliders, chunkKey, lx, lz, 0.42);
      }

      // Four Capital Stone Gatehouses with solid side towers & walkable center archway
      const gateSpecs: ReadonlyArray<[number, number, number]> = [
        [0, -48, 0],
        [0, 44, Math.PI],
        [46, 0, Math.PI / 2],
        [-48, 0, -Math.PI / 2],
      ];
      for (const [gx, gz, gyaw] of gateSpecs) {
        const gate = createGatehouseGroup(this.textures, castShadow);
        gate.position.set(gx, sampleHeightFinalized(gx, gz), gz);
        gate.rotation.y = gyaw;
        capitalStaticBatch.add(gate);
        const cos = Math.cos(gyaw);
        const sin = Math.sin(gyaw);
        this.addBoxCollider(this.overworldColliders, chunkKey, gx - cos * 4.8, gz + sin * 4.8, 2.25, 2.35, gyaw);
        this.addBoxCollider(this.overworldColliders, chunkKey, gx + cos * 4.8, gz - sin * 4.8, 2.25, 2.35, gyaw);
      }

      const capitalHouses: ReadonlyArray<{
        id: string;
        title: string;
        kind: InteriorKind;
        variant: 'cottage' | 'forge' | 'townhouse' | 'capitalHall';
        x: number;
        z: number;
        yaw: number;
        doorLocalX: number;
        doorLocalZ: number;
        hw: number;
        hd: number;
      }> = [
        {
          id: 'elder_hall',
          title: 'Elder & Royal Capital Hall',
          kind: 'hall',
          variant: 'capitalHall',
          x: -22,
          z: -22,
          yaw: 0,
          doorLocalX: 0,
          doorLocalZ: 7.2,
          hw: 6.4,
          hd: 5.0,
        },
        {
          id: 'torin_forge',
          title: 'Torin’s Grand Stone Forge',
          kind: 'forge',
          variant: 'forge',
          x: 22,
          z: -21,
          yaw: 0,
          doorLocalX: -1.6,
          doorLocalZ: 4.4,
          hw: 5.6,
          hd: 4.0,
        },
        {
          id: 'guard_barracks',
          title: 'Capital Guard Barracks',
          kind: 'elder',
          variant: 'townhouse',
          x: 39,
          z: -22,
          yaw: 0,
          doorLocalX: 0,
          doorLocalZ: 5.4,
          hw: 4.7,
          hd: 3.8,
        },
        {
          id: 'scholar_manor',
          title: 'Northern Guild Manor',
          kind: 'elder',
          variant: 'townhouse',
          x: -39,
          z: -22,
          yaw: 0,
          doorLocalX: 0,
          doorLocalZ: 5.4,
          hw: 4.7,
          hd: 3.8,
        },
        {
          id: 'helga_cottage',
          title: 'Helga & Moksh’s Homestead',
          kind: 'cottage',
          variant: 'cottage',
          x: -24,
          z: 24,
          yaw: Math.PI,
          doorLocalX: 0,
          doorLocalZ: 5.4,
          hw: 4.7,
          hd: 3.8,
        },
        {
          id: 'bakery_house',
          title: 'West Quarter Bakery Townhouse',
          kind: 'cottage',
          variant: 'townhouse',
          x: -38,
          z: 24,
          yaw: Math.PI,
          doorLocalX: 0,
          doorLocalZ: 5.4,
          hw: 4.7,
          hd: 3.8,
        },
      ];

      for (const spec of capitalHouses) {
        const house = createHouseGroup(spec.variant, this.textures, castShadow);
        this.seatStructureWithFoundation(house, spec.x, spec.z, spec.yaw, spec.hw, spec.hd, {
          receiveShadow: castShadow,
        });
        capitalStaticBatch.add(house);
        this.addBoxCollider(this.overworldColliders, chunkKey, spec.x, spec.z, spec.hw, spec.hd, spec.yaw);

        if (spec.variant === 'capitalHall' || spec.variant === 'cottage' || spec.variant === 'townhouse') {
          const chLx = spec.variant === 'capitalHall' ? 1.2 : 2.8;
          const chLz = spec.variant === 'capitalHall' ? -2.5 : -1.6;
          const chLy = spec.variant === 'capitalHall' ? 8.3 : 9.3;
          const chWx = spec.x + Math.cos(spec.yaw) * chLx + Math.sin(spec.yaw) * chLz;
          const chWz = spec.z - Math.sin(spec.yaw) * chLx + Math.cos(spec.yaw) * chLz;
          this.smokeAnchors.push({
            id: `chimney_${spec.id}`,
            chunkKey,
            x: chWx,
            y: sampleHeightFinalized(spec.x, spec.z) + chLy,
            z: chWz,
            kind: 'chimney',
          });
        }

        const worldDoorX = spec.x + Math.cos(spec.yaw) * spec.doorLocalX + Math.sin(spec.yaw) * spec.doorLocalZ;
        const worldDoorZ = spec.z - Math.sin(spec.yaw) * spec.doorLocalX + Math.cos(spec.yaw) * spec.doorLocalZ;
        this.worldDoors.push({
          id: spec.id,
          title: spec.title,
          kind: spec.kind,
          x: worldDoorX,
          z: worldDoorZ,
          chunkKey,
        });
      }

      const tavern = createTavernGroup(this.textures, castShadow);
      this.seatStructureWithFoundation(tavern, -6, 30, 0, 5.8, 4.5, { receiveShadow: castShadow });
      capitalStaticBatch.add(tavern);
      this.smokeAnchors.push({
        id: 'chimney_mira_tavern',
        chunkKey,
        x: -9.8,
        y: sampleHeightFinalized(-6, 30) + 9.6,
        z: 32.2,
        kind: 'chimney',
      });
      this.addBoxCollider(this.overworldColliders, chunkKey, -6, 30, 5.8, 4.5, 0);
      this.worldDoors.push({
        id: 'mira_tavern',
        title: 'Mira’s Grand Guild Tavern',
        kind: 'tavern',
        x: -6,
        z: 22.6,
        chunkKey,
      });

      const barn = createBarnGroup(this.textures, castShadow);
      this.seatStructureWithFoundation(barn, 43, 21, -Math.PI / 2, 5.6, 7.0, { receiveShadow: castShadow });
      capitalStaticBatch.add(barn);
      this.addBoxCollider(this.overworldColliders, chunkKey, 43, 21, 5.6, 7.0, -Math.PI / 2);
      this.worldDoors.push({
        id: 'garon_barn',
        title: 'Royal Granary Barn',
        kind: 'barn',
        x: 35.4,
        z: 21,
        chunkKey,
      });

      const farmMill = createWindmillGroup(this.textures, castShadow);
      this.seatStructureWithFoundation(farmMill.group, 42, 37, -Math.PI * 0.75, 3.2, 3.2, {
        cylindrical: true,
        receiveShadow: castShadow,
      });
      group.add(farmMill.group);
      this.addCircleCollider(this.overworldColliders, chunkKey, 42, 37, 3.1);
      this.spinningWheels.push({ mesh: farmMill.bladeHub, axis: 'z', speed: 0.9, chunkKey });

      const irr = createIrrigationWheelGroup(castShadow);
      irr.group.position.set(12, sampleHeightFinalized(12, 26), 26);
      group.add(irr.group);
      this.addCircleCollider(this.overworldColliders, chunkKey, 12, 26, 2.0);
      this.spinningWheels.push({ mesh: irr.wheel, axis: 'x', speed: -1.1, chunkKey });

      const fenceMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
      fenceMat.userData.shared = true;
      const postGeo = new THREE.BoxGeometry(0.16, 1.15, 0.16);
      postGeo.userData.shared = true;
      const railUnitGeo = new THREE.BoxGeometry(0.1, 0.1, 1);
      railUnitGeo.userData.shared = true;
      const addFenceSegment = (x1: number, z1: number, x2: number, z2: number) => {
        const len = Math.hypot(x2 - x1, z2 - z1);
        const mx = (x1 + x2) / 2;
        const mz = (z1 + z2) / 2;
        const my = sampleHeightFinalized(mx, mz);
        const ang = Math.atan2(x2 - x1, z2 - z1);
        const fg = new THREE.Group();
        for (const ry of [0.45, 0.88]) {
          const rail = new THREE.Mesh(railUnitGeo, fenceMat);
          rail.scale.z = len;
          rail.position.y = ry;
          fg.add(rail);
        }
        const posts = Math.max(2, Math.round(len / 3));
        for (let p = 0; p <= posts; p++) {
          const pz = -len / 2 + (p / posts) * len;
          const post = new THREE.Mesh(postGeo, fenceMat);
          post.position.set(0, 0.56, pz);
          fg.add(post);
        }
        fg.position.set(mx, my, mz);
        fg.rotation.y = ang;
        capitalStaticBatch.add(fg);
        this.addBoxCollider(this.overworldColliders, chunkKey, mx, mz, 0.25, len / 2, ang);
      };

      addFenceSegment(15, 13, 23.5, 13);
      addFenceSegment(26.5, 13, 34, 13);
      addFenceSegment(34, 13, 34, 20.5);
      addFenceSegment(34, 23.5, 34, 31);
      addFenceSegment(15, 13, 15, 20.5);
      addFenceSegment(15, 23.5, 15, 31);

      addFenceSegment(15, 32, 22, 32);
      addFenceSegment(26, 32, 33, 32);
      addFenceSegment(33, 32, 33, 43);
      addFenceSegment(15, 43, 33, 43);
      addFenceSegment(15, 32, 15, 43);

      for (const [scx, scz] of [[20.5, 17.5], [29.5, 26.5]] as const) {
        const sc = createScarecrowGroup();
        sc.position.set(scx, sampleHeightFinalized(scx, scz), scz);
        sc.rotation.y = scx < 25 ? 0.4 : -0.5;
        capitalStaticBatch.add(sc);
        this.addCircleCollider(this.overworldColliders, chunkKey, scx, scz, 0.45);
      }

      const soilMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.95 });
      const wheatMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.8 });
      const wheatTipMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.78 });
      const pumpkinMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.7 });
      const vineMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.85 });
      soilMat.userData.shared = true;
      wheatMat.userData.shared = true;
      wheatTipMat.userData.shared = true;
      pumpkinMat.userData.shared = true;
      vineMat.userData.shared = true;

      const stripGeo = new THREE.BoxGeometry(7.6, 0.14, 2.2);
      const pumpkinAGeo = new THREE.SphereGeometry(0.42, 8, 7);
      const pumpkinBGeo = new THREE.SphereGeometry(0.32, 8, 7);
      const vineGeo = new THREE.BoxGeometry(0.95, 0.1, 0.75);
      const stalkGeo = new THREE.ConeGeometry(0.24, 1.05, 5);
      const tipGeo = new THREE.ConeGeometry(0.14, 0.35, 5);
      stripGeo.userData.shared = true;
      pumpkinAGeo.userData.shared = true;
      pumpkinBGeo.userData.shared = true;
      vineGeo.userData.shared = true;
      stalkGeo.userData.shared = true;
      tipGeo.userData.shared = true;

      const farmCols = [16.5, 19.2, 22.0, 26.5, 29.3, 32.1];
      const farmRows = [15.0, 18.2, 24.5, 28.2];

      farmRows.forEach((fz, rIdx) => {
        for (const stripX of [19.2, 29.3]) {
          const strip = new THREE.Mesh(stripGeo, soilMat);
          strip.position.set(stripX, sampleHeightFinalized(stripX, fz) + 0.06, fz);
          strip.receiveShadow = castShadow;
          capitalStaticBatch.add(strip);
        }

        farmCols.forEach((fx, cIdx) => {
          const fy = sampleHeightFinalized(fx, fz);
          const isPumpkin = rIdx === 3 || (rIdx === 2 && cIdx >= 3);
          const cropNode = new THREE.Group();

          if (isPumpkin) {
            const pA = new THREE.Mesh(pumpkinAGeo, pumpkinMat);
            pA.scale.set(1.15, 0.82, 1.15);
            pA.position.set(-0.28, 0.36, 0);
            const pB = new THREE.Mesh(pumpkinBGeo, pumpkinMat);
            pB.scale.set(1.15, 0.82, 1.15);
            pB.position.set(0.34, 0.28, 0.25);
            const leaf = new THREE.Mesh(vineGeo, vineMat);
            leaf.position.set(0.05, 0.14, 0);
            cropNode.add(pA, pB, leaf);
            cropNode.position.set(fx, fy + 0.08, fz);
            batchStaticMeshesInGroup(cropNode);
            this.addResourceNode(group, chunkKey, `farm_pumpkin_${rIdx}_${cIdx}`, 'pumpkin', fx, fz, cropNode, 1);
          } else {
            for (const [ox, oz] of [[-0.35, -0.32], [0.35, -0.3], [-0.3, 0.32], [0.35, 0.3], [0, 0]]) {
              const stalk = new THREE.Mesh(stalkGeo, wheatMat);
              stalk.position.set(ox, 0.56, oz);
              const tip = new THREE.Mesh(tipGeo, wheatTipMat);
              tip.position.set(ox, 1.08, oz);
              cropNode.add(stalk, tip);
            }
            cropNode.position.set(fx, fy + 0.08, fz);
            batchStaticMeshesInGroup(cropNode);
            this.addResourceNode(group, chunkKey, `farm_wheat_${rIdx}_${cIdx}`, 'wheat', fx, fz, cropNode, 1);
          }
        });
      });

      batchStaticMeshesInGroup(capitalStaticBatch);
      group.add(capitalStaticBatch);
    }

    // =========================================================================
    // RIVERFORD MARKET TOWN (snapped to 4-corner footprint + foundations)
    // =========================================================================
    if (cx === riverfordChunk.cx && cz === riverfordChunk.cz && this.textures) {
      const townBuildings: ReadonlyArray<{
        id: string;
        title: string;
        kind: InteriorKind;
        variant: 'cottage' | 'townhouse' | 'forge';
        x: number;
        z: number;
        yaw: number;
      }> = [
        { id: 'riverford_house_a', title: 'Riverford Townhouse', kind: 'cottage', variant: 'townhouse', x: RIVERFORD_POS.x + 12, z: RIVERFORD_POS.z - 8, yaw: -0.45 },
        { id: 'riverford_house_b', title: 'Riverford Fisher Cottage', kind: 'cottage', variant: 'cottage', x: RIVERFORD_POS.x - 10, z: RIVERFORD_POS.z - 12, yaw: 0.35 },
      ];
      const riverfordStaticBatch = new THREE.Group();
      for (const b of townBuildings) {
        const hMesh = createHouseGroup(b.variant, this.textures, castShadow);
        this.seatStructureWithFoundation(hMesh, b.x, b.z, b.yaw, 4.7, 3.7, { receiveShadow: castShadow });
        riverfordStaticBatch.add(hMesh);
        this.addBoxCollider(this.overworldColliders, chunkKey, b.x, b.z, 4.7, 3.7, b.yaw);
        this.worldDoors.push({
          id: b.id,
          title: b.title,
          kind: b.kind,
          x: b.x + Math.sin(b.yaw) * 5.4,
          z: b.z + Math.cos(b.yaw) * 5.4,
          chunkKey,
        });
      }

      const tavernR = createTavernGroup(this.textures, castShadow);
      this.seatStructureWithFoundation(tavernR, RIVERFORD_POS.x - 2, RIVERFORD_POS.z + 14, 0, 5.8, 4.5, {
        receiveShadow: castShadow,
      });
      const wellR = createWellGroup(castShadow);
      this.seatStructureWithFoundation(wellR, RIVERFORD_POS.x, RIVERFORD_POS.z, 0, 1.5, 1.5, {
        cylindrical: true,
        foundationPad: 0.5,
        receiveShadow: castShadow,
      });
      const towerR = createWatchtowerGroup(this.textures, castShadow);
      this.seatStructureWithFoundation(towerR, RIVERFORD_POS.x - 16, RIVERFORD_POS.z + 6, 0, 2.3, 2.3, {
        receiveShadow: castShadow,
      });
      const stallR1 = createMarketStallGroup(0x0284c7, castShadow);
      this.seatStructureWithFoundation(stallR1, RIVERFORD_POS.x + 7, RIVERFORD_POS.z + 3, -0.8, 1.85, 1.3, {
        foundationPad: 0.45,
        receiveShadow: castShadow,
      });
      riverfordStaticBatch.add(tavernR, wellR, towerR, stallR1);
      batchStaticMeshesInGroup(riverfordStaticBatch);
      group.add(riverfordStaticBatch);

      this.addBoxCollider(this.overworldColliders, chunkKey, RIVERFORD_POS.x - 2, RIVERFORD_POS.z + 14, 5.8, 4.5, 0);
      this.addCircleCollider(this.overworldColliders, chunkKey, RIVERFORD_POS.x, RIVERFORD_POS.z, 1.45);
      this.addBoxCollider(this.overworldColliders, chunkKey, RIVERFORD_POS.x - 16, RIVERFORD_POS.z + 6, 2.25, 2.25, 0);
      this.addBoxCollider(this.overworldColliders, chunkKey, RIVERFORD_POS.x + 7, RIVERFORD_POS.z + 3, 1.85, 1.3, -0.8);

      this.worldDoors.push({
        id: 'riverford_inn',
        title: 'Riverford Market Inn',
        kind: 'tavern',
        x: RIVERFORD_POS.x - 2,
        z: RIVERFORD_POS.z + 6.8,
        chunkKey,
      });

      if (rand() < 0.25) {
        const dockCrate = createLootCrateGroup(castShadow);
        dockCrate.position.set(RIVERFORD_POS.x - 12, sampleHeightFinalized(RIVERFORD_POS.x - 12, RIVERFORD_POS.z - 2), RIVERFORD_POS.z - 2);
        this.addResourceNode(group, chunkKey, 'crate_riverford', 'crate', RIVERFORD_POS.x - 12, RIVERFORD_POS.z - 2, dockCrate, 1);
        this.addCircleCollider(this.overworldColliders, chunkKey, RIVERFORD_POS.x - 12, RIVERFORD_POS.z - 2, 0.85);
      }
    }

    // Sovyong Pass Ruins
    const sovyongChunk = this.getChunkCoords(SOVYONG_POS.x, SOVYONG_POS.z);
    if (cx === sovyongChunk.cx && cz === sovyongChunk.cz && this.textures) {
      const passArch = createRuinArchGroup(this.textures, castShadow);
      this.seatStructureWithFoundation(passArch, SOVYONG_POS.x - 14, SOVYONG_POS.z - 8, 0.65, 3.6, 1.8, {
        receiveShadow: castShadow,
      });
      group.add(passArch);
      this.addCircleCollider(this.overworldColliders, chunkKey, SOVYONG_POS.x - 14 - Math.cos(0.65) * 2.8, SOVYONG_POS.z - 8 + Math.sin(0.65) * 2.8, 1.15);
      this.addCircleCollider(this.overworldColliders, chunkKey, SOVYONG_POS.x - 14 + Math.cos(0.65) * 2.8, SOVYONG_POS.z - 8 - Math.sin(0.65) * 2.8, 1.15);
    }

    // Silverflow Gorge Common E-Rank Dungeon Gate
    const gorgeChunk = this.getChunkCoords(GORGE_GATE_POS.x, GORGE_GATE_POS.z);
    if (cx === gorgeChunk.cx && cz === gorgeChunk.cz && this.textures) {
      const gateVis = createDungeonGateGroup('common', this.textures, castShadow);
      const gorgeFp = sampleStructureFootprint({
        x: GORGE_GATE_POS.x,
        z: GORGE_GATE_POS.z,
        yaw: 0.35,
        halfWidth: 3.4,
        halfDepth: 1.8,
        sampleGroundY: this.sampleWorldGroundY,
      });
      gateVis.group.position.set(GORGE_GATE_POS.x, gorgeFp.placeY - 0.15, GORGE_GATE_POS.z);
      gateVis.group.rotation.y = 0.35;
      group.add(gateVis.group);
      this.dungeonGates.push({
        id: 'gate_gorge_common',
        rank: 'common',
        x: GORGE_GATE_POS.x,
        z: GORGE_GATE_POS.z,
        chunkKey,
        visual: gateVis,
      });
    }

    // Iron Hand Catacombs + Rare B-Rank Gate
    const cataChunk = this.getChunkCoords(CATACOMBS_POS.x, CATACOMBS_POS.z);
    if (cx === cataChunk.cx && cz === cataChunk.cz && this.textures) {
      const catacombArch = createRuinArchGroup(this.textures, castShadow);
      this.seatStructureWithFoundation(catacombArch, CATACOMBS_POS.x, CATACOMBS_POS.z, -0.45, 3.6, 1.8, {
        receiveShadow: castShadow,
      });
      const catacombTower = createWatchtowerGroup(this.textures, castShadow);
      this.seatStructureWithFoundation(catacombTower, CATACOMBS_POS.x + 14, CATACOMBS_POS.z - 12, 0, 2.3, 2.3, {
        receiveShadow: castShadow,
      });
      const gateVis = createDungeonGateGroup('rare', this.textures, castShadow);
      const cataGateFp = sampleStructureFootprint({
        x: CATACOMBS_POS.x + 8,
        z: CATACOMBS_POS.z - 6,
        yaw: 0,
        halfWidth: 3.4,
        halfDepth: 1.8,
        sampleGroundY: this.sampleWorldGroundY,
      });
      gateVis.group.position.set(CATACOMBS_POS.x + 8, cataGateFp.placeY - 0.15, CATACOMBS_POS.z - 6);
      group.add(catacombArch, catacombTower, gateVis.group);
      this.addBoxCollider(this.overworldColliders, chunkKey, CATACOMBS_POS.x + 14, CATACOMBS_POS.z - 12, 2.25, 2.25, 0);
      this.dungeonGates.push({
        id: 'gate_catacomb_rare',
        rank: 'rare',
        x: CATACOMBS_POS.x + 8,
        z: CATACOMBS_POS.z - 6,
        chunkKey,
        visual: gateVis,
      });
    }

    // Whispering Emerald Jungle Canopy Grove at seeded jungle sanctuary coordinates
    const jungleSpot = findNearestBiomeSpot('jungle', this.worldSeed, JUNGLE_POS.x, JUNGLE_POS.z);
    const jungleChunk = this.getChunkCoords(jungleSpot.x, jungleSpot.z);
    if (cx === jungleChunk.cx && cz === jungleChunk.cz) {
      const groveOffsets: ReadonlyArray<[number, number, 'jungle' | 'palm', number]> = [
        [-8, -6, 'jungle', 1.25],
        [-3, -9, 'palm', 1.18],
        [4, -8, 'jungle', 1.3],
        [9, -4, 'palm', 1.1],
        [-12, -1, 'jungle', 1.15],
        [-6, -13, 'jungle', 1.28],
        [1, -14, 'jungle', 1.22],
        [-10, 6, 'palm', 1.12],
        [-4, 10, 'jungle', 1.2],
        [7, -12, 'palm', 1.15],
      ];
      const jungleSpecs: Array<{
        nodeId: string;
        tx: number;
        ty: number;
        tz: number;
        rotX: number;
        rotY: number;
        rotZ: number;
        scale: number;
        variant: TreeVariant;
        tintIdx: number;
      }> = [];
      groveOffsets.forEach(([ox, oz, variant, sc], idx) => {
        const tx = jungleSpot.x + ox;
        const tz = jungleSpot.z + oz;
        const ty = sampleHeightFinalized(tx, tz);
        if (ty <= WATER_LEVEL + 0.35 || sampleWaterTotal(tx, tz) > 0.08) return;
        jungleSpecs.push({
          nodeId: `jungle_grove_${idx}`,
          tx,
          ty,
          tz,
          rotX: 0,
          rotY: idx * 0.85,
          rotZ: 0,
          scale: sc,
          variant,
          tintIdx: idx % 3,
        });
      });
      const jInsts = this.flushTreeBatch(group, chunkKey, jungleSpecs, castShadow);
      const jLod = this.chunkLodRecords.get(chunkKey);
      if (jLod) jLod.shadowTreeInsts.push(...jInsts);
    }

    // Sakura Cherry Blossom Sanctuary Grove at seeded grove coordinates
    const cherrySpot = findNearestBiomeSpot('cherry_blossom', this.worldSeed, -140, 115, 1300);
    const cherryChunk = this.getChunkCoords(cherrySpot.x, cherrySpot.z);
    if (cx === cherryChunk.cx && cz === cherryChunk.cz) {
      const sakuraOffsets: ReadonlyArray<[number, number, number]> = [
        [-7, -5, 1.22],
        [6, -7, 1.18],
        [-9, 5, 1.12],
        [8, 6, 1.26],
        [0, -11, 1.3],
        [-12, -2, 1.14],
        [11, -3, 1.15],
      ];
      const cherrySpecs: Array<{
        nodeId: string;
        tx: number;
        ty: number;
        tz: number;
        rotX: number;
        rotY: number;
        rotZ: number;
        scale: number;
        variant: TreeVariant;
        tintIdx: number;
      }> = [];
      sakuraOffsets.forEach(([ox, oz, sc], idx) => {
        const tx = cherrySpot.x + ox;
        const tz = cherrySpot.z + oz;
        const ty = sampleHeightFinalized(tx, tz);
        if (ty <= WATER_LEVEL + 0.35 || sampleWaterTotal(tx, tz) > 0.08) return;
        cherrySpecs.push({
          nodeId: `cherry_grove_${idx}`,
          tx,
          ty,
          tz,
          rotX: 0,
          rotY: idx * 1.1,
          rotZ: 0,
          scale: sc,
          variant: 'cherry',
          tintIdx: idx % 3,
        });
      });
      const cInsts = this.flushTreeBatch(group, chunkKey, cherrySpecs, castShadow);
      const cLod = this.chunkLodRecords.get(chunkKey);
      if (cLod) cLod.shadowTreeInsts.push(...cInsts);
    }

    // Sunscorch Oasis City (sandstone foundation skirts so nothing floats on dunes)
    if (cx === oasisChunk.cx && cz === oasisChunk.cz && this.textures) {
      const hut1 = createDesertHutGroup(castShadow);
      this.seatStructureWithFoundation(hut1, OASIS_POS.x - 13, OASIS_POS.z - 10, 0, 4.4, 3.8, {
        desertTint: true,
        receiveShadow: castShadow,
      });
      const hut2 = createDesertHutGroup(castShadow);
      this.seatStructureWithFoundation(hut2, OASIS_POS.x + 13, OASIS_POS.z + 8, -0.8, 4.4, 3.8, {
        desertTint: true,
        receiveShadow: castShadow,
      });
      const hut3 = createDesertHutGroup(castShadow);
      this.seatStructureWithFoundation(hut3, OASIS_POS.x - 11, OASIS_POS.z + 12, 2.4, 4.4, 3.8, {
        desertTint: true,
        receiveShadow: castShadow,
      });

      const temple = createDesertTempleGroup(castShadow);
      this.seatStructureWithFoundation(temple, OASIS_POS.x + 16, OASIS_POS.z - 14, -0.6, 6.0, 6.0, {
        desertTint: true,
        receiveShadow: castShadow,
      });

      const stallO1 = createMarketStallGroup(0xd97706, castShadow);
      this.seatStructureWithFoundation(stallO1, OASIS_POS.x + 4, OASIS_POS.z - 10, 0, 1.85, 1.3, {
        desertTint: true,
        foundationPad: 0.45,
        receiveShadow: castShadow,
      });

      const oasisPool = new THREE.Mesh(
        new THREE.CircleGeometry(7.2, 20),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.14, metalness: 0.25 }),
      );
      oasisPool.rotation.x = -Math.PI / 2;
      oasisPool.position.set(OASIS_POS.x, sampleHeightFinalized(OASIS_POS.x, OASIS_POS.z) + 0.05, OASIS_POS.z);
      const oasisStaticBatch = new THREE.Group();
      oasisStaticBatch.add(hut1, hut2, hut3, temple, stallO1);
      batchStaticMeshesInGroup(oasisStaticBatch);
      group.add(oasisStaticBatch, oasisPool);

      this.addBoxCollider(this.overworldColliders, chunkKey, OASIS_POS.x - 13, OASIS_POS.z - 10, 3.8, 3.4, 0);
      this.addBoxCollider(this.overworldColliders, chunkKey, OASIS_POS.x + 13, OASIS_POS.z + 8, 3.8, 3.4, -0.8);
      this.addBoxCollider(this.overworldColliders, chunkKey, OASIS_POS.x - 11, OASIS_POS.z + 12, 3.8, 3.4, 2.4);
      this.addBoxCollider(this.overworldColliders, chunkKey, OASIS_POS.x + 16, OASIS_POS.z - 14, 4.6, 4.6, -0.6);
      this.addBoxCollider(this.overworldColliders, chunkKey, OASIS_POS.x + 4, OASIS_POS.z - 10, 1.85, 1.3, 0);

      this.worldDoors.push({
        id: 'oasis_hall',
        title: 'Sunscorch Oasis Trade Hall',
        kind: 'cottage',
        x: OASIS_POS.x - 12.4,
        z: OASIS_POS.z - 4.2,
        chunkKey,
      });
    }

    // Frostpeak Shrine + Epic A-Rank Gate
    const frostChunk = this.getChunkCoords(FROSTPEAK_POS.x, FROSTPEAK_POS.z);
    if (cx === frostChunk.cx && cz === frostChunk.cz && this.textures) {
      const shrine = createShrineGroup(castShadow);
      this.seatStructureWithFoundation(shrine, FROSTPEAK_POS.x + 8, FROSTPEAK_POS.z + 6, 0, 2.8, 2.8, {
        cylindrical: true,
        receiveShadow: castShadow,
      });
      const gateVis = createDungeonGateGroup('epic', this.textures, castShadow);
      const frostFp = sampleStructureFootprint({
        x: FROSTPEAK_POS.x,
        z: FROSTPEAK_POS.z,
        yaw: 0,
        halfWidth: 3.4,
        halfDepth: 1.8,
        sampleGroundY: this.sampleWorldGroundY,
      });
      gateVis.group.position.set(FROSTPEAK_POS.x, frostFp.placeY - 0.15, FROSTPEAK_POS.z);
      group.add(shrine, gateVis.group);
      this.addCircleCollider(this.overworldColliders, chunkKey, FROSTPEAK_POS.x + 8, FROSTPEAK_POS.z + 6, 1.85);
      this.dungeonGates.push({
        id: 'gate_frostpeak_epic',
        rank: 'epic',
        x: FROSTPEAK_POS.x,
        z: FROSTPEAK_POS.z,
        chunkKey,
        visual: gateVis,
      });
    }

    this.populateBiomeSignatureProps(cx, cz, group, chunkKey, grid, sampleHeightFinalized, sampleWaterTotal, sampleBiomeFn);
    this.populateAtlasChunkStage(cx, cz, chunkKey, group, castShadow, sampleHeightFinalized, sampleWaterTotal);

    void grid;
  }

  private spawnVessel(
    id: string,
    kind: 'rowboat' | 'ship',
    name: string,
    x: number,
    z: number,
    yaw: number,
    chunkKey: string,
    castShadow: boolean,
    vesselClass?: VesselClass,
    boatVariant: 'skiff' | 'fishing' = 'skiff',
  ): void {
    if (this.vessels.some((v) => v.id === id)) return;
    const dockableCount = this.vessels.reduce((acc, v) => acc + (v.isMerchant ? 0 : 1), 0);
    if (dockableCount >= NorthWallEngine.MAX_DOCKABLE_VESSELS) return;
    const resolvedClass: VesselClass = vesselClass ?? (kind === 'ship' ? 'sloop' : 'skiff');
    const isShip = kind === 'ship';
    const safeSpawn = resolveSafeVesselSpawnPoint({
      x,
      z,
      yaw,
      kind,
      vesselClass: resolvedClass,
      sampleWaterDepth: (wx, wz) => getWaterDepthMeters(wx, wz, this.worldSeed),
      sampleOceanOrWater: this.isNavigableWater,
      isObstacleBlocked: this.isVesselObstacleBlocked,
      maxRadius: 42,
    });
    const sx = safeSpawn.x;
    const sz = safeSpawn.z;
    let group: THREE.Group;
    let sailMesh: THREE.Mesh | undefined;
    let jibSailMesh: THREE.Mesh | undefined;
    let flagMesh: THREE.Mesh | undefined;
    let pennantMesh: THREE.Mesh | undefined;
    let wheelPivot: THREE.Group | undefined;
    let foamMat: THREE.MeshBasicMaterial | undefined;
    let wakeRingMesh: THREE.Mesh | undefined;
    let bowWaveGroup: THREE.Group | undefined;
    let seatLocal: { x: number; y: number; z: number } | undefined;
    let lanternMat: THREE.MeshStandardMaterial | undefined;
    let oarLeftPivot: THREE.Group | undefined;
    let oarRightPivot: THREE.Group | undefined;
    let crewGroup: THREE.Group | undefined;
    let crewFigures: THREE.Object3D[] | undefined;
    let brazierFlame: THREE.Mesh | undefined;
    if (isShip) {
      const rig =
        resolvedClass === 'galleon' ? createMerchantGalleonGroup(castShadow) : createShipGroup(castShadow);
      group = rig.group;
      sailMesh = rig.sailMesh;
      jibSailMesh = rig.jibSailMesh;
      flagMesh = rig.flagMesh;
      wheelPivot = rig.wheelPivot;
      foamMat = rig.foamMat;
      wakeRingMesh = rig.wakeRingMesh;
      bowWaveGroup = rig.bowWaveGroup;
      seatLocal = rig.seatLocal;
      lanternMat = rig.lanternMat;
      crewGroup = rig.crewGroup;
      crewFigures = rig.crewFigures;
      brazierFlame = rig.brazierFlame;
    } else {
      const rig = createBoatGroup(castShadow, boatVariant);
      group = rig.group;
      oarLeftPivot = rig.oarLeftPivot;
      oarRightPivot = rig.oarRightPivot;
      pennantMesh = rig.pennantMesh;
      foamMat = rig.foamMat;
      wakeRingMesh = rig.wakeRingMesh;
      bowWaveGroup = rig.bowWaveGroup;
      seatLocal = rig.seatLocal;
      lanternMat = rig.lanternMat;
    }
    const y = WATER_LEVEL + (resolvedClass === 'galleon' ? 0.28 : isShip ? 0.25 : 0.08);
    group.position.set(sx, y, sz);
    group.rotation.y = yaw;
    this.vesselGroup.add(group);
    this.vessels.push({
      id,
      kind,
      vesselClass: resolvedClass,
      name,
      x: sx,
      y,
      z: sz,
      yaw,
      speed: 0,
      pitch: 0,
      roll: 0,
      homeX: sx,
      homeZ: sz,
      chunkKey,
      group,
      sailMesh,
      jibSailMesh,
      flagMesh,
      pennantMesh,
      wheelPivot,
      foamMat,
      wakeRingMesh,
      bowWaveGroup,
      seatLocal,
      lanternMat,
      oarLeftPivot,
      oarRightPivot,
      crewGroup,
      crewFigures,
      brazierFlame,
      supplies: VESSEL_MAX_SUPPLIES,
      wakeAccum: 0,
      distantTickAccum: 0,
    });
  }

  private populateAtlasChunkStage(
    cx: number,
    cz: number,
    chunkKey: string,
    group: THREE.Group,
    castShadow: boolean,
    sampleHeightFinalized: (wx: number, wz: number) => number,
    sampleWaterTotal: (wx: number, wz: number) => number,
  ): void {
    // 1. Physical Waystone / Save Shrines in major hubs, harbors, and frontier crossings
    for (let i = 0; i < this.waystoneDefs.length; i++) {
      const ws = this.waystoneDefs[i];
      if (ws.isPort && ws.id !== 'riverford') continue; // Harbor shrines are anchored directly onto the shoreline quay
      const wChunk = this.getChunkCoords(ws.x, ws.z);
      if (wChunk.cx !== cx || wChunk.cz !== cz) continue;
      if (this.waystoneShrines.some((s) => s.id === ws.id)) continue;
      const rig = createWaystoneShrineGroup(castShadow);
      const fp = sampleStructureFootprint({
        x: ws.x,
        z: ws.z,
        yaw: 0,
        halfWidth: 2.0,
        halfDepth: 2.0,
        foundationPad: 0.6,
        sampleGroundY: this.sampleWorldGroundY,
      });
      const placeY = Math.max(WATER_LEVEL + 0.35, fp.placeY);
      rig.group.position.set(ws.x, placeY, ws.z);
      attachStoneFoundation(rig.group, 2.1, 2.1, Math.max(0.8, placeY - fp.minY + 0.8), {
        cylindrical: true,
        receiveShadow: castShadow,
      });
      const unlocked = this.unlockedWaystones.has(ws.id) || ws.defaultUnlocked;
      rig.glowMat.color.setHex(unlocked ? 0x5eead4 : 0xfbbf24);
      rig.glowMat.emissive.setHex(unlocked ? 0x0d9488 : 0x78350f);
      rig.glowMat.emissiveIntensity = unlocked ? 1.55 : 0.72;
      group.add(rig.group);
      this.addCircleCollider(this.overworldColliders, chunkKey, ws.x, ws.z, 1.55);
      this.waystoneShrines.push({ ...ws, chunkKey, rig });
    }

    // 2. Expanded deterministic villages, farming hamlets, frontier outposts, and coastal harbors
    if (this.textures) {
      for (const s of EXTRA_SETTLEMENTS) {
        const preHarbor = s.kind === 'harbor' ? this.resolvedHarbors.get(s.id) : undefined;
        const sc = this.getChunkCoords(preHarbor?.quayX ?? s.x, preHarbor?.quayZ ?? s.z);
        if (sc.cx !== cx || sc.cz !== cz) continue;

        const canPlaceDry = (bx: number, bz: number, hw: number, hd: number) =>
          sampleWaterTotal(bx, bz) < 0.08 &&
          sampleHeightFinalized(bx, bz) > WATER_LEVEL + 0.3 &&
          isClearOfRoadCorridor({
            x: bx,
            z: bz,
            yaw: 0,
            halfWidth: hw,
            halfDepth: hd,
            corridorMargin: 1.4,
            seed: this.worldSeed,
          });

        if (s.kind === 'hamlet') {
          if (canPlaceDry(s.x - 10, s.z - 8, 3.6, 3.2)) {
            const c1 = createHouseGroup('cottage', this.textures, castShadow);
            this.seatStructureWithFoundation(c1, s.x - 10, s.z - 8, 0.35, 3.4, 3.0, { receiveShadow: castShadow });
            group.add(c1);
            this.addBoxCollider(this.overworldColliders, chunkKey, s.x - 10, s.z - 8, 3.2, 2.8, 0.35);
          }
          if (canPlaceDry(s.x + 12, s.z - 7, 3.6, 3.2)) {
            const c2 = createHouseGroup('cottage', this.textures, castShadow);
            this.seatStructureWithFoundation(c2, s.x + 12, s.z - 7, -0.45, 3.4, 3.0, { receiveShadow: castShadow });
            group.add(c2);
            this.addBoxCollider(this.overworldColliders, chunkKey, s.x + 12, s.z - 7, 3.2, 2.8, -0.45);
          }
          if (canPlaceDry(s.x - 13, s.z + 10, 4.6, 4.0)) {
            const barn = createBarnGroup(this.textures, castShadow);
            this.seatStructureWithFoundation(barn, s.x - 13, s.z + 10, 0, 4.4, 3.8, { receiveShadow: castShadow });
            group.add(barn);
            this.addBoxCollider(this.overworldColliders, chunkKey, s.x - 13, s.z + 10, 4.2, 3.6, 0);
          }
          if (canPlaceDry(s.x + 14, s.z + 12, 2.8, 2.8)) {
            const mill = createWindmillGroup(this.textures, castShadow);
            this.seatStructureWithFoundation(mill.group, s.x + 14, s.z + 12, -0.2, 2.6, 2.6, {
              cylindrical: true,
              receiveShadow: castShadow,
            });
            group.add(mill.group);
            this.spinningWheels.push({ mesh: mill.bladeHub, axis: 'z', speed: 0.9, chunkKey });
            this.addCircleCollider(this.overworldColliders, chunkKey, s.x + 14, s.z + 12, 2.4);
          }
          if (canPlaceDry(s.x + 1, s.z + 9, 1.3, 1.3)) {
            const well = createWellGroup(castShadow);
            this.seatStructureWithFoundation(well, s.x + 1, s.z + 9, 0, 1.25, 1.25, { cylindrical: true, receiveShadow: castShadow });
            group.add(well);
            this.addCircleCollider(this.overworldColliders, chunkKey, s.x + 1, s.z + 9, 1.2);
          }
        } else if (s.kind === 'outpost') {
          if (canPlaceDry(s.x - 7, s.z - 8, 2.5, 2.5)) {
            const tower = createWatchtowerGroup(this.textures, castShadow);
            this.seatStructureWithFoundation(tower, s.x - 7, s.z - 8, 0.25, 2.3, 2.3, { receiveShadow: castShadow });
            group.add(tower);
            this.addBoxCollider(this.overworldColliders, chunkKey, s.x - 7, s.z - 8, 2.2, 2.2, 0.25);
          }
          if (canPlaceDry(s.x + 9, s.z - 7, 3.6, 3.2)) {
            const lodge = createHouseGroup('cottage', this.textures, castShadow);
            this.seatStructureWithFoundation(lodge, s.x + 9, s.z - 7, -0.35, 3.4, 3.0, { receiveShadow: castShadow });
            group.add(lodge);
            this.addBoxCollider(this.overworldColliders, chunkKey, s.x + 9, s.z - 7, 3.2, 2.8, -0.35);
          }
          if (canPlaceDry(s.x - 2, s.z + 8, 1.8, 1.4)) {
            const stall = createMarketStallGroup(0x38bdf8, castShadow);
            this.seatStructureWithFoundation(stall, s.x - 2, s.z + 8, 0, 1.65, 1.2, { receiveShadow: castShadow });
            group.add(stall);
          }
        } else if (s.kind === 'town') {
          if (canPlaceDry(s.x - 11, s.z - 9, 4.4, 3.8)) {
            const h1 = createDesertHutGroup(castShadow);
            this.seatStructureWithFoundation(h1, s.x - 11, s.z - 9, 0.4, 4.2, 3.6, { desertTint: true, receiveShadow: castShadow });
            group.add(h1);
            this.addBoxCollider(this.overworldColliders, chunkKey, s.x - 11, s.z - 9, 3.9, 3.4, 0.4);
          }
          if (canPlaceDry(s.x + 11, s.z + 7, 4.4, 3.8)) {
            const h2 = createDesertHutGroup(castShadow);
            this.seatStructureWithFoundation(h2, s.x + 11, s.z + 7, -0.6, 4.2, 3.6, { desertTint: true, receiveShadow: castShadow });
            group.add(h2);
            this.addBoxCollider(this.overworldColliders, chunkKey, s.x + 11, s.z + 7, 3.9, 3.4, -0.6);
          }
          if (canPlaceDry(s.x + 4, s.z - 9, 1.9, 1.4)) {
            const stall = createMarketStallGroup(0xf59e0b, castShadow);
            this.seatStructureWithFoundation(stall, s.x + 4, s.z - 9, 0.1, 1.7, 1.2, { desertTint: true, receiveShadow: castShadow });
            group.add(stall);
          }
          if (canPlaceDry(s.x - 2, s.z + 10, 1.3, 1.3)) {
            const well = createWellGroup(castShadow);
            this.seatStructureWithFoundation(well, s.x - 2, s.z + 10, 0, 1.25, 1.25, { cylindrical: true, desertTint: true, receiveShadow: castShadow });
            group.add(well);
            this.addCircleCollider(this.overworldColliders, chunkKey, s.x - 2, s.z + 10, 1.2);
          }
        } else if (s.kind === 'harbor') {
          // Reuse pre-resolved real shoreline placement (never detached in mid-sea; always matches map pin)
          const placement =
            this.resolvedHarbors.get(s.id) ??
            resolveShorelinePortPlacement({
              targetX: s.x,
              targetZ: s.z,
              sampleWaterDepth: (wx, wz) => getWaterDepthMeters(wx, wz, this.worldSeed),
              sampleGroundY: (wx, wz) => sampleHeightFinalized(wx, wz),
              maxSearchRadius: 240,
            });
          if (!placement) continue;
          this.resolvedHarbors.set(s.id, placement);

          const { quayX, quayZ, quayYaw, seaDirX, seaDirZ } = placement;
          const l2w = (lx: number, lz: number) => portLocalToWorld(quayX, quayZ, quayYaw, lx, lz);

          const cottageSpot = l2w(24, -12);
          if (canPlaceDry(cottageSpot.x, cottageSpot.z, 3.6, 3.2)) {
            const c1 = createHouseGroup('cottage', this.textures, castShadow);
            this.seatStructureWithFoundation(c1, cottageSpot.x, cottageSpot.z, quayYaw - Math.PI * 0.45, 3.4, 3.0, { receiveShadow: castShadow });
            group.add(c1);
            this.addBoxCollider(this.overworldColliders, chunkKey, cottageSpot.x, cottageSpot.z, 3.2, 2.8, quayYaw - Math.PI * 0.45);
          }
          const stallSpot = l2w(20, 9);
          if (canPlaceDry(stallSpot.x, stallSpot.z, 1.9, 1.4)) {
            const stall = createMarketStallGroup(0x0284c7, castShadow);
            this.seatStructureWithFoundation(stall, stallSpot.x, stallSpot.z, quayYaw - Math.PI * 0.5, 1.7, 1.2, { receiveShadow: castShadow });
            group.add(stall);
          }

          const harborRig = createGrandHarborComplexGroup(castShadow);
          harborRig.group.position.set(quayX, WATER_LEVEL, quayZ);
          harborRig.group.rotation.y = quayYaw;
          group.add(harborRig.group);
          this.harborComplexes.push({
            x: quayX,
            z: quayZ,
            quayYaw,
            chunkKey,
            rig: harborRig,
            phase: (quayX + quayZ) * 0.017,
          });
          // Stone seawall deck (index 0) blocks vessels only so players walk freely onto the quay, Dockmaster & shrine.
          // Vertical props (crane base, dockmaster booth, lighthouse tower) remain solid for both players and ships.
          for (let bi = 0; bi < harborRig.boxColliders.length; bi++) {
            const bc = harborRig.boxColliders[bi];
            const wc = l2w(bc.lx, bc.lz);
            const targetList = bi === 0 ? this.vesselOnlyColliders : this.overworldColliders;
            this.addBoxCollider(targetList, chunkKey, wc.x, wc.z, bc.hx, bc.hz, quayYaw);
          }
          for (let ci = 0; ci < harborRig.circleColliders.length; ci++) {
            const cc = harborRig.circleColliders[ci];
            const wc = l2w(cc.lx, cc.lz);
            this.addCircleCollider(this.overworldColliders, chunkKey, wc.x, wc.z, cc.r);
          }
          // Walkable rowboat floating slipway (vessel-only collider so ships deflect while players board boats)
          const slipWorld = l2w(-3.6, -5.6);
          this.addBoxCollider(this.vesselOnlyColliders, chunkKey, slipWorld.x, slipWorld.z, 3.4, 1.65, quayYaw);

          const pier = createDockPierGroup(16, castShadow);
          pier.position.set(placement.pierCenterX, WATER_LEVEL + 0.15, placement.pierCenterZ);
          pier.rotation.y = quayYaw + Math.PI * 0.5;
          group.add(pier);
          this.addBoxCollider(this.vesselOnlyColliders, chunkKey, placement.pierCenterX, placement.pierCenterZ, 8.0, 2.0, quayYaw);

          const portProps = createPortPropsGroup();
          const propsPos = l2w(-5.3, 1.2);
          portProps.position.set(propsPos.x, WATER_LEVEL + 0.25, propsPos.z);
          portProps.rotation.y = quayYaw + Math.PI * 0.5;
          group.add(portProps);

          // Grounded save-point / fast-travel Waystone Shrine directly on the stone quay
          const wsDef = this.waystoneDefs.find((w) => w.id === s.id);
          if (wsDef && !this.waystoneShrines.some((w) => w.id === wsDef.id)) {
            wsDef.x = placement.shrineX;
            wsDef.z = placement.shrineZ;
            const sRig = createWaystoneShrineGroup(castShadow);
            sRig.group.position.set(placement.shrineX, WATER_LEVEL + 0.86, placement.shrineZ);
            const unlocked = this.unlockedWaystones.has(wsDef.id) || wsDef.defaultUnlocked;
            sRig.glowMat.color.setHex(unlocked ? 0x5eead4 : 0xfbbf24);
            sRig.glowMat.emissive.setHex(unlocked ? 0x0d9488 : 0x78350f);
            sRig.glowMat.emissiveIntensity = unlocked ? 1.55 : 0.72;
            group.add(sRig.group);
            this.addCircleCollider(this.overworldColliders, chunkKey, placement.shrineX, placement.shrineZ, 1.45);
            this.waystoneShrines.push({ ...wsDef, chunkKey, rig: sRig });
          }

          // Floating deep-water channel buoys marking safe harbor entry gate
          const buoys = resolveHarborApproachBuoys(
            placement.pierTipX,
            placement.pierTipZ,
            seaDirX,
            seaDirZ,
            (wx, wz) => getWaterDepthMeters(wx, wz, this.worldSeed),
          );
          for (let bi = 0; bi < buoys.length; bi++) {
            const b = buoys[bi];
            const bGroup = createChannelBuoyGroup(b.side);
            bGroup.position.set(b.x, WATER_LEVEL, b.z);
            group.add(bGroup);
            this.harborBuoys.push({ x: b.x, z: b.z, chunkKey, group: bGroup, phase: bi * 1.3 + quayZ * 0.05 });
          }

          // Spawn anchored coastal ship & rowboat strictly at validated safe berths facing parallel to quay
          const berthYaw = quayYaw + Math.PI * 0.5;
          const playerTierDef = getBoatTierDef(this.activeCraftedBoatTier);
          this.spawnVessel(
            `ship_${s.id}`,
            'ship',
            s.id === 'saltwind_port' ? 'MS Silverwind' : 'MS Tidebreaker',
            placement.shipBerthX,
            placement.shipBerthZ,
            berthYaw,
            chunkKey,
            castShadow,
            playerTierDef.vesselKind === 'ship' ? playerTierDef.vesselClass : 'sloop',
          );
          const skiffVariant = this.ownedBoats.includes('coastal_rowboat') ? 'fishing' : 'skiff';
          this.spawnVessel(
            `boat_${s.id}`,
            'rowboat',
            skiffVariant === 'fishing' ? 'Coastal Rowboat' : 'Harbor Skiff',
            placement.boatBerthX,
            placement.boatBerthZ,
            berthYaw,
            chunkKey,
            castShadow,
            'skiff',
            skiffVariant,
          );

          // Register Dockmaster / Shipwright booth interaction spot for [E] vessel repair, rations & crafting
          const dmWorld = l2w(harborRig.dockmasterLocalPos.x, harborRig.dockmasterLocalPos.z);
          this.harborDockmasters.push({
            id: `dm_${s.id}`,
            portId: s.id,
            portName: s.name,
            x: dmWorld.x,
            z: dmWorld.z,
            quayYaw,
            shipBerthX: placement.shipBerthX,
            shipBerthZ: placement.shipBerthZ,
            boatBerthX: placement.boatBerthX,
            boatBerthZ: placement.boatBerthZ,
            chunkKey,
          });
        }
      }
    }

    // 3. Dockable rowboat near Riverford crossing & coastal shoreline chunks
    const riverChunk = this.getChunkCoords(RIVERFORD_POS.x, RIVERFORD_POS.z);
    if (cx === riverChunk.cx && cz === riverChunk.cz) {
      for (let ox = -30; ox <= 20; ox += 4) {
        const bx = RIVERFORD_POS.x + ox;
        const bz = RIVERFORD_POS.z + 10;
        if (getWaterDepthMeters(bx, bz, this.worldSeed) >= 0.48) {
          this.spawnVessel('boat_riverford', 'rowboat', 'Riverford Skiff', bx, bz, 0, chunkKey, castShadow, 'skiff');
          break;
        }
      }
    } else if (
      Math.hypot(cx, cz) >= 2 &&
      this.vessels.reduce((acc, v) => acc + (v.isMerchant ? 0 : 1), 0) < NorthWallEngine.MAX_DOCKABLE_VESSELS - 2
    ) {
      const prePlacement = this.completedPlacementPayloads.get(chunkKey);
      const rawFishingSite = prePlacement
        ? prePlacement.fishingSite
        : resolveChunkFishingSkiffSite({
            cx,
            cz,
            worldSeed: this.worldSeed,
            chunkSize: CHUNK_SIZE,
            sampleWaterDepth: (wx, wz) => getWaterDepthMeters(wx, wz, this.worldSeed),
            sampleOceanFactor: (wx, wz) => getOceanFactor(wx, wz, this.worldSeed),
            isObstacleBlocked: this.isVesselObstacleBlocked,
          });
      const fishingSite =
        rawFishingSite && !this.isVesselObstacleBlocked(rawFishingSite.x, rawFishingSite.z, 2.2)
          ? rawFishingSite
          : null;
      if (fishingSite) {
        this.spawnVessel(
          `boat_${cx}_${cz}`,
          'rowboat',
          'Coastal Fishing Skiff',
          fishingSite.x,
          fishingSite.z,
          fishingSite.yaw,
          chunkKey,
          false,
          'skiff',
          'fishing',
        );
      }
    }

    // 3a. Grounded coastal shallows, sandbar, cove & reef shipwrecks (never mid-ocean)
    const prePlacementWreck = this.completedPlacementPayloads.get(chunkKey);
    const rawWreckSite = prePlacementWreck
      ? prePlacementWreck.wreckSite
      : resolveChunkShipwreckSite({
          cx,
          cz,
          worldSeed: this.worldSeed,
          chunkSize: CHUNK_SIZE,
          sampleWaterDepth: (wx, wz) => getWaterDepthMeters(wx, wz, this.worldSeed),
          sampleOceanFactor: (wx, wz) => getOceanFactor(wx, wz, this.worldSeed),
          isObstacleBlocked: this.isVesselObstacleBlocked,
        });
    const wreckSite =
      rawWreckSite && !this.isVesselObstacleBlocked(rawWreckSite.x, rawWreckSite.z, 3.6)
        ? rawWreckSite
        : null;
    if (wreckSite && !this.shipwrecks.some((w) => w.id === wreckSite.id)) {
      const wreckRig = createShipwreckGroup(wreckSite.variant, castShadow);
      wreckRig.group.position.set(wreckSite.x, wreckSite.seabedY - 0.16, wreckSite.z);
      wreckRig.group.rotation.set(wreckSite.tiltPitch, wreckSite.yaw, wreckSite.tiltRoll);
      const alreadyLooted = this.lootedShipwrecks.has(wreckSite.id);
      if (alreadyLooted) {
        wreckRig.lanternMat.emissiveIntensity = 0.08;
      }
      group.add(wreckRig.group);
      this.shipwrecks.push({
        id: wreckSite.id,
        x: wreckSite.x,
        z: wreckSite.z,
        lootX: wreckSite.x + wreckSite.lootOffsetX,
        lootZ: wreckSite.z + wreckSite.lootOffsetZ,
        salvageLabel: wreckSite.salvageLabel,
        looted: alreadyLooted,
        chunkKey,
        lanternMat: wreckRig.lanternMat,
      });
    }

    // 3b. Grounded Horse Stables near town/village gates & road junctions
    for (let i = 0; i < HORSE_STABLE_SITES.length; i++) {
      const st = HORSE_STABLE_SITES[i];
      const sc = this.getChunkCoords(st.x, st.z);
      if (sc.cx !== cx || sc.cz !== cz) continue;
      if (sampleWaterTotal(st.x, st.z) > 0.14) continue;
      if (sampleHeightFinalized(st.x, st.z) <= WATER_LEVEL + 0.45) continue;
      if (
        !isClearOfRoadCorridor({
          x: st.x,
          z: st.z,
          yaw: st.yaw,
          halfWidth: st.halfWidth * 0.72,
          halfDepth: st.halfDepth * 0.72,
          corridorMargin: 0.6,
          seed: this.worldSeed,
        })
      ) {
        continue;
      }
      const stableGroup = createHorseStableGroup(castShadow);
      this.seatStructureWithFoundation(stableGroup, st.x, st.z, st.yaw, st.halfWidth, st.halfDepth, {
        receiveShadow: castShadow,
      });
      group.add(stableGroup);
      this.addBoxCollider(this.overworldColliders, chunkKey, st.x, st.z, st.halfWidth * 0.72, st.halfDepth * 0.48, st.yaw);
    }

    // 3c. Shared-geometry roadside signposts & lanterns at road junctions/entrances
    for (let i = 0; i < ROAD_SIGNPOST_SITES.length; i++) {
      const sp = ROAD_SIGNPOST_SITES[i];
      const sc = this.getChunkCoords(sp.x, sp.z);
      if (sc.cx !== cx || sc.cz !== cz) continue;
      if (sampleWaterTotal(sp.x, sp.z) > 0.12) continue;
      const sign = createRoadSignpostGroup(sp.hasLantern);
      sign.position.set(sp.x, sampleHeightFinalized(sp.x, sp.z), sp.z);
      sign.rotation.y = sp.yaw;
      group.add(sign);
    }

    // 3d. Rideable wooden carriages near stables/major roads (budget-capped)
    for (let i = 0; i < CARRIAGE_SPAWN_SITES.length; i++) {
      if (this.carriages.length >= MAX_ACTIVE_CARRIAGES) break;
      const cs = CARRIAGE_SPAWN_SITES[i];
      const cc = this.getChunkCoords(cs.x, cs.z);
      if (cc.cx !== cx || cc.cz !== cz) continue;
      if (this.carriages.some((c) => c.id === cs.id)) continue;
      if (sampleWaterTotal(cs.x, cs.z) > 0.14) continue;
      const rig = createCarriageGroup(castShadow);
      const gy = sampleHeightFinalized(cs.x, cs.z);
      rig.group.position.set(cs.x, gy, cs.z);
      rig.group.rotation.y = cs.yaw;
      this.carriageGroup.add(rig.group);
      this.carriages.push({
        id: cs.id,
        name: cs.name,
        x: cs.x,
        y: gy,
        z: cs.z,
        yaw: cs.yaw,
        speed: 0,
        pitch: 0,
        roll: 0,
        wheelAngle: 0,
        bumpPhase: 0,
        homeX: cs.x,
        homeZ: cs.z,
        chunkKey,
        rig,
      });
    }

    // 3e. Ambient Merchant Ships patrolling validated deep-water sea lanes (never across islands/land)
    if (!this.merchantShipsSpawned) {
      this.merchantShipsSpawned = true;
      for (let i = 0; i < MERCHANT_SHIP_SPAWNS.length; i++) {
        const ms = MERCHANT_SHIP_SPAWNS[i];
        const lane = SEA_LANES.find((l) => l.id === ms.laneId);
        if (!lane || lane.waypoints.length < 2) continue;
        const validated = buildValidatedDeepWaterLane(
          lane.waypoints,
          (wx, wz) => getWaterDepthMeters(wx, wz, this.worldSeed),
          2.6,
        );
        if (validated.length < 2) continue;
        const rawStartPt = validated[0];
        const startSafe = resolveSafeVesselSpawnPoint({
          x: rawStartPt.x,
          z: rawStartPt.z,
          yaw: 0,
          kind: 'ship',
          vesselClass: 'galleon',
          sampleWaterDepth: (wx, wz) => getWaterDepthMeters(wx, wz, this.worldSeed),
          sampleOceanOrWater: this.isNavigableWater,
          isObstacleBlocked: this.isVesselObstacleBlocked,
          maxRadius: 36,
        });
        const shipRig = createMerchantGalleonGroup(false);
        const y = WATER_LEVEL + 0.28;
        shipRig.group.position.set(startSafe.x, y, startSafe.z);
        this.vesselGroup.add(shipRig.group);
        this.vessels.push({
          id: ms.id,
          kind: 'ship',
          vesselClass: 'galleon',
          name: ms.name,
          x: startSafe.x,
          y,
          z: startSafe.z,
          yaw: 0,
          speed: ms.speed * 0.6,
          pitch: 0,
          roll: 0,
          homeX: startSafe.x,
          homeZ: startSafe.z,
          chunkKey: '__merchant__',
          group: shipRig.group,
          sailMesh: shipRig.sailMesh,
          jibSailMesh: shipRig.jibSailMesh,
          flagMesh: shipRig.flagMesh,
          wheelPivot: shipRig.wheelPivot,
          foamMat: shipRig.foamMat,
          wakeRingMesh: shipRig.wakeRingMesh,
          bowWaveGroup: shipRig.bowWaveGroup,
          seatLocal: shipRig.seatLocal,
          lanternMat: shipRig.lanternMat,
          crewGroup: shipRig.crewGroup,
          crewFigures: shipRig.crewFigures,
          brazierFlame: shipRig.brazierFlame,
          supplies: VESSEL_MAX_SUPPLIES,
          isMerchant: true,
          laneId: ms.laneId,
          validatedWaypoints: validated,
          laneProgress: ms.startT,
          laneDirection: 1,
          laneSpeed: ms.speed,
          wakeAccum: 0,
          distantTickAccum: 0,
        });
      }
    }

    // 4. Seeded outer-realm anime/manhwa-inspired kingdom landmarks (road-cleared & foundation-snapped)
    const lmGrid = this.chunkTerrainGrids.get(chunkKey);
    if (this.textures && lmGrid) {
      const lmCenterX = cx * CHUNK_SIZE;
      const lmCenterZ = cz * CHUNK_SIZE;
      const lmMidCell = Math.round(lmGrid.segs * 0.5) + 1;
      const lmMidIdx = lmMidCell * lmGrid.gridStride + lmMidCell;
      const lmBiome = lmGrid.biomeGrid[lmMidIdx];
      const lmCenterWater = Math.max(lmGrid.inlandWaterGrid[lmMidIdx], lmGrid.oceanFactorGrid[lmMidIdx]);
      const preLm = this.completedPlacementPayloads.get(chunkKey);
      const lm = preLm
        ? preLm.landmark
        : resolveChunkLandmark(cx, cz, this.worldSeed, lmBiome, lmCenterWater, CHUNK_SIZE);
      const lmWaterAt = lm
        ? sampleFinalizedGridWater(lmGrid, lm.x, lm.z, (ax, az) =>
            Math.max(getWaterFactor(ax, az, this.worldSeed), getOceanFactor(ax, az, this.worldSeed)),
          )
        : 1;
      if (
        lm &&
        Math.hypot(lm.x - OASIS_POS.x, lm.z - OASIS_POS.z) > 48 &&
        Math.hypot(lm.x - RIVERFORD_POS.x, lm.z - RIVERFORD_POS.z) > 48 &&
        Math.hypot(lm.x - lmCenterX, lm.z - lmCenterZ) < CHUNK_SIZE * 0.5 &&
        lmWaterAt < 0.14 &&
        this.sampleWorldGroundY(lm.x, lm.z) > WATER_LEVEL + 0.55 &&
        isClearOfRoadCorridor({
          x: lm.x,
          z: lm.z,
          yaw: lm.yaw,
          halfWidth: lm.halfWidth,
          halfDepth: lm.halfDepth,
          corridorMargin: 2.5,
          seed: this.worldSeed,
        })
      ) {
        const lmGroup = createKingdomLandmarkGroup(lm.kind, this.textures, lm.accentHex, castShadow);
        this.seatStructureWithFoundation(lmGroup, lm.x, lm.z, lm.yaw, lm.halfWidth, lm.halfDepth, {
          receiveShadow: castShadow,
        });
        group.add(lmGroup);
        this.addBoxCollider(
          this.overworldColliders,
          chunkKey,
          lm.x,
          lm.z,
          lm.halfWidth * 0.65,
          lm.halfDepth * 0.65,
          lm.yaw,
        );
        this.chunkLandmarks.set(chunkKey, lm);
      }
    }

    // 5. Horizon sightlines, roadside lanterns, campfires & off-road discoverable caches
    this.populateChunkSightlines(cx, cz, group, chunkKey);
  }

  private getDynamicLanternMat(): THREE.MeshStandardMaterial {
    if (!this.dynamicLanternMat) {
      const atm = resolveLanternAtmosphere(this.state.atmoIndex);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: atm.emissiveIntensity,
        roughness: 0.25,
      });
      mat.userData.shared = true;
      mat.userData.dynamicLantern = true;
      this.dynamicLanternMat = mat;
    }
    return this.dynamicLanternMat;
  }

  private syncDynamicLanterns(atmoIndex: number): void {
    const atm = resolveLanternAtmosphere(atmoIndex);
    if (this.dynamicLanternMat) {
      this.dynamicLanternMat.emissiveIntensity = atm.emissiveIntensity;
    }
    setSharedWorldLanternIntensity(atm.emissiveIntensity);
    const windowGlow = atmoIndex === 2 ? 1.85 : atmoIndex === 1 ? 1.25 : 0.24;
    setSharedBuildingGlowIntensity(windowGlow, atm.emissiveIntensity);
  }

  private ensureBiomePropAssets() {
    if (this.biomePropAssets) return this.biomePropAssets;
    const mark = <T extends { userData: Record<string, unknown> }>(obj: T): T => {
      obj.userData.shared = true;
      return obj;
    };
    this.biomePropAssets = {
      basaltMat: mark(new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.88, metalness: 0.14 })),
      magmaMat: mark(new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xef4444, emissiveIntensity: 1.55, roughness: 0.25 })),
      blackFlagMat: mark(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72, side: THREE.DoubleSide })),
      iceMat: mark(new THREE.MeshStandardMaterial({ color: 0x93c5fd, emissive: 0x0284c7, emissiveIntensity: 0.68, roughness: 0.18, metalness: 0.22 })),
      snowDriftMat: mark(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 })),
      runeCyanMat: mark(new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x38bdf8, emissiveIntensity: 1.45, roughness: 0.2 })),
      toriiMat: mark(new THREE.MeshStandardMaterial({ color: 0xc8332b, roughness: 0.62, metalness: 0.08 })),
      mossStoneMat: mark(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 })),
      manaBlossomMat: mark(new THREE.MeshStandardMaterial({ color: 0xf9a8d4, emissive: 0xf472b6, emissiveIntensity: 1.1, roughness: 0.35 })),
      manaTealMat: mark(new THREE.MeshStandardMaterial({ color: 0x5eead4, emissive: 0x14b8a6, emissiveIntensity: 1.1, roughness: 0.35 })),
      sandMonolithMat: mark(new THREE.MeshStandardMaterial({ color: 0xd6b17a, roughness: 0.88 })),
      basaltGeo: mark(new THREE.CylinderGeometry(0.42, 0.56, 3.6, 6)),
      crystalGeo: mark(new THREE.OctahedronGeometry(0.48, 0)),
      poleGeo: mark(new THREE.CylinderGeometry(0.06, 0.08, 3.8, 6)),
      bannerGeo: mark(new THREE.PlaneGeometry(0.9, 1.65)),
      iceSpireGeo: mark(new THREE.ConeGeometry(0.68, 3.4, 5)),
      snowRidgeGeo: mark(new THREE.DodecahedronGeometry(0.95, 0)),
      pillarGeo: mark(new THREE.CylinderGeometry(0.22, 0.26, 3.6, 8)),
      lintelGeo: mark(new THREE.BoxGeometry(4.2, 0.32, 0.5)),
      flowerGeo: mark(new THREE.OctahedronGeometry(0.22, 0)),
      stemGeo: mark(new THREE.CylinderGeometry(0.04, 0.06, 0.55, 5)),
    };
    return this.biomePropAssets;
  }

  private populateBiomeSignatureProps(
    cx: number,
    cz: number,
    group: THREE.Group,
    chunkKey: string,
    _grid: ChunkTerrainGrid,
    sampleHeight: (wx: number, wz: number) => number,
    sampleWater: (wx: number, wz: number) => number,
    sampleBiome: (wx: number, wz: number) => ReturnType<typeof getBiomeAt>,
  ): void {
    const assets = this.ensureBiomePropAssets();
    const rand = createSeededRng((hashChunkWithWorldSeed(cx, cz, this.worldSeed) ^ 0x71b3e9) >>> 0);
    const centerX = cx * CHUNK_SIZE;
    const centerZ = cz * CHUNK_SIZE;
    const propBatch = new THREE.Group();
    let placedAny = false;

    const spotCount = this.isTouchDevice || this.isSoftwareGl ? 5 : 8;
    let gatePlaced = false;
    for (let i = 0; i < spotCount; i++) {
      const px = centerX + (rand() - 0.5) * (CHUNK_SIZE - 16);
      const pz = centerZ + (rand() - 0.5) * (CHUNK_SIZE - 16);
      if (Math.hypot(px, pz) < 58) continue;
      if (sampleWater(px, pz) > 0.06) continue;
      const py = sampleHeight(px, pz);
      if (py <= WATER_LEVEL + 0.45) continue;
      if (
        !isClearOfRoadCorridor({
          x: px,
          z: pz,
          yaw: 0,
          halfWidth: 1.5,
          halfDepth: 1.5,
          corridorMargin: 2.8,
          seed: this.worldSeed,
        })
      ) {
        continue;
      }

      const biome = sampleBiome(px, pz);
      const yaw = rand() * Math.PI * 2;
      const pg = new THREE.Group();
      pg.position.set(px, py - 0.08, pz);
      pg.rotation.y = yaw;

      if (biome === 'obsidian') {
        for (let k = 0; k < 3; k++) {
          const col = new THREE.Mesh(assets.basaltGeo, assets.basaltMat);
          const hScale = 0.6 + rand() * 0.95;
          col.scale.set(0.75 + rand() * 0.4, hScale, 0.75 + rand() * 0.4);
          col.position.set((k - 1) * 0.72, 1.5 * hScale, (k % 2 === 0 ? 0.35 : -0.35));
          col.rotation.z = (rand() - 0.5) * 0.16;
          pg.add(col);
        }
        const crystal = new THREE.Mesh(assets.crystalGeo, assets.magmaMat);
        crystal.scale.set(0.7, 1.45, 0.7);
        crystal.position.set(0.45, 0.72, 0.65);
        pg.add(crystal);
        if (i === 0) {
          const pole = new THREE.Mesh(assets.poleGeo, assets.basaltMat);
          pole.position.set(-0.9, 1.8, -0.4);
          const flag = new THREE.Mesh(assets.bannerGeo, assets.blackFlagMat);
          flag.position.set(-0.45, 2.9, -0.4);
          pg.add(pole, flag);
        }
        this.addCircleCollider(this.overworldColliders, chunkKey, px, pz, 1.05);
        placedAny = true;
      } else if (biome === 'tundra') {
        if (i % 3 === 0) {
          const mono = new THREE.Mesh(assets.basaltGeo, assets.mossStoneMat);
          mono.scale.set(1.2, 1.05, 1.2);
          mono.position.y = 1.75;
          const runeBand = new THREE.Mesh(assets.crystalGeo, assets.runeCyanMat);
          runeBand.scale.set(0.75, 1.35, 0.75);
          runeBand.position.y = 3.85;
          pg.add(mono, runeBand);
        } else {
          const spireA = new THREE.Mesh(assets.iceSpireGeo, assets.iceMat);
          spireA.position.set(0, 1.55, 0);
          spireA.rotation.z = 0.09;
          const spireB = new THREE.Mesh(assets.iceSpireGeo, assets.iceMat);
          spireB.scale.set(0.65, 0.68, 0.65);
          spireB.position.set(0.65, 1.0, 0.35);
          spireB.rotation.z = -0.22;
          const drift = new THREE.Mesh(assets.snowRidgeGeo, assets.snowDriftMat);
          drift.scale.set(1.5, 0.38, 1.1);
          drift.position.set(-0.4, 0.16, 0.2);
          pg.add(spireA, spireB, drift);
        }
        this.addCircleCollider(this.overworldColliders, chunkKey, px, pz, 0.95);
        placedAny = true;
      } else if (biome === 'cherry_blossom' || biome === 'forest' || biome === 'meadow') {
        if (!gatePlaced && (biome === 'cherry_blossom' || biome === 'forest') && i === 0) {
          gatePlaced = true;
          const mat = biome === 'cherry_blossom' ? assets.toriiMat : assets.mossStoneMat;
          for (const gx of [-1.45, 1.45]) {
            const p = new THREE.Mesh(assets.pillarGeo, mat);
            p.position.set(gx, 1.75, 0);
            pg.add(p);
          }
          const topBar = new THREE.Mesh(assets.lintelGeo, biome === 'cherry_blossom' ? assets.basaltMat : assets.mossStoneMat);
          topBar.position.set(0, 3.62, 0);
          const subBar = new THREE.Mesh(assets.lintelGeo, mat);
          subBar.scale.set(0.84, 0.7, 0.78);
          subBar.position.set(0, 2.95, 0);
          pg.add(topBar, subBar);
          this.addCircleCollider(this.overworldColliders, chunkKey, px - Math.cos(yaw) * 1.45, pz + Math.sin(yaw) * 1.45, 0.45);
          this.addCircleCollider(this.overworldColliders, chunkKey, px + Math.cos(yaw) * 1.45, pz - Math.sin(yaw) * 1.45, 0.45);
          placedAny = true;
        } else {
          // Glowing anime mana-blossom cluster
          const bloomMat = biome === 'cherry_blossom' ? assets.manaBlossomMat : assets.manaTealMat;
          for (let f = 0; f < 3; f++) {
            const fx = (f - 1) * 0.42;
            const fz = (f % 2 === 0 ? 0.25 : -0.2);
            const stem = new THREE.Mesh(assets.stemGeo, assets.mossStoneMat);
            stem.position.set(fx, 0.24, fz);
            const bloom = new THREE.Mesh(assets.flowerGeo, bloomMat);
            bloom.position.set(fx, 0.56, fz);
            pg.add(stem, bloom);
          }
          placedAny = true;
        }
      } else if (biome === 'desert' && i % 4 === 0) {
        const obelisk = new THREE.Mesh(assets.basaltGeo, assets.sandMonolithMat);
        obelisk.scale.set(0.95, 0.9, 0.95);
        obelisk.position.y = 1.45;
        pg.add(obelisk);
        this.addCircleCollider(this.overworldColliders, chunkKey, px, pz, 0.85);
        placedAny = true;
      }

      if (pg.children.length > 0) {
        propBatch.add(pg);
      }
    }

    if (placedAny && propBatch.children.length > 0) {
      batchStaticMeshesInGroup(propBatch);
      group.add(propBatch);
    }
  }

  private ensureAmbientPoiAssets() {
    if (this.ambientPoiAssets) return this.ambientPoiAssets;
    const mark = <T extends { userData: Record<string, unknown> }>(obj: T): T => {
      obj.userData.shared = true;
      return obj;
    };
    this.ambientPoiAssets = {
      stoneMat: mark(new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 })),
      woodMat: mark(new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.88 })),
      ironMat: mark(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.72 })),
      flameMat: mark(new THREE.MeshStandardMaterial({ color: 0xfdba74, emissive: 0xf97316, emissiveIntensity: 1.85, roughness: 0.3 })),
      mossMat: mark(new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.92 })),
      chestGoldMat: mark(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42, metalness: 0.65 })),
      stoneGeo: mark(new THREE.DodecahedronGeometry(0.28, 0)),
      logGeo: mark(new THREE.CylinderGeometry(0.09, 0.11, 1.35, 6)),
      flameGeo: mark(new THREE.ConeGeometry(0.32, 0.82, 6)),
      pillarGeo: mark(new THREE.BoxGeometry(0.95, 5.2, 0.95)),
      lintelGeo: mark(new THREE.BoxGeometry(5.6, 0.92, 1.15)),
      plinthGeo: mark(new THREE.BoxGeometry(1.8, 1.05, 1.8)),
      torsoGeo: mark(new THREE.BoxGeometry(0.95, 1.9, 0.68)),
      headGeo: mark(new THREE.OctahedronGeometry(0.45, 0)),
      cartBedGeo: mark(new THREE.BoxGeometry(1.9, 0.35, 2.8)),
      wheelGeo: mark(new THREE.CylinderGeometry(0.68, 0.68, 0.18, 10)),
      glowRingGeo: mark(new THREE.RingGeometry(0.55, 0.92, 16)),
      glowCyanMat: mark(new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })),
      glowGoldMat: mark(new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })),
      glowSkyMat: mark(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })),
      crateGeo: mark(new THREE.BoxGeometry(0.92, 0.72, 0.92)),
      postGeo: mark(new THREE.CylinderGeometry(0.11, 0.15, 3.6, 6)),
      armGeo: mark(new THREE.BoxGeometry(0.1, 0.1, 0.72)),
      lampGeo: mark(new THREE.BoxGeometry(0.28, 0.38, 0.28)),
    };
    return this.ambientPoiAssets;
  }

  private populateChunkSightlines(cx: number, cz: number, group: THREE.Group, chunkKey: string): void {
    const assets = this.ensureAmbientPoiAssets();
    const lanternMat = this.getDynamicLanternMat();
    const sampleHeight = (x: number, z: number) => this.sampleWorldGroundY(x, z);
    const sampleDepth = (x: number, z: number) => getWaterDepthMeters(x, z, this.worldSeed);
    const isRoad = (x: number, z: number) => getRoadFactor(x, z) > 0.22;

    const sightlines = resolveChunkSightlines({
      cx,
      cz,
      chunkSize: CHUNK_SIZE,
      seed: this.worldSeed,
      waterLevel: WATER_LEVEL,
      sampleHeight,
      sampleWaterDepth: sampleDepth,
      sampleBiome: (x, z) => getBiomeAt(x, z, this.worldSeed),
      isRoadAt: isRoad,
      roadSegments: ROAD_SEGMENTS,
    });

    const sightlineStaticBatch = new THREE.Group();
    group.add(sightlineStaticBatch);

    for (let i = 0; i < sightlines.length; i++) {
      const sl = sightlines[i];
      const sg = new THREE.Group();
      sg.position.set(sl.x, sl.y, sl.z);
      sg.rotation.y = sl.yaw;
      sg.scale.setScalar(sl.scale);

      if (sl.kind === 'campfire') {
        for (let r = 0; r < 7; r++) {
          const ang = (r / 7) * Math.PI * 2;
          const st = new THREE.Mesh(assets.stoneGeo, assets.stoneMat);
          st.position.set(Math.cos(ang) * 0.85, 0.12, Math.sin(ang) * 0.85);
          sg.add(st);
        }
        const logA = new THREE.Mesh(assets.logGeo, assets.woodMat);
        logA.rotation.z = Math.PI * 0.5;
        logA.rotation.y = 0.55;
        logA.position.y = 0.16;
        const logB = new THREE.Mesh(assets.logGeo, assets.woodMat);
        logB.rotation.z = Math.PI * 0.5;
        logB.rotation.y = -0.65;
        logB.position.y = 0.19;
        const flame = new THREE.Mesh(assets.flameGeo, assets.flameMat);
        flame.position.y = 0.48;
        flame.userData.noBatch = true;
        sg.add(logA, logB, flame);
        this.campfireFlames.push({ chunkKey, mesh: flame, baseY: 0.48, phase: i * 1.7 + sl.x * 0.1 });
        this.smokeAnchors.push({
          id: sl.id,
          chunkKey,
          x: sl.x,
          y: sl.y + 0.72,
          z: sl.z,
          kind: 'campfire',
        });
        this.addCircleCollider(this.overworldColliders, chunkKey, sl.x, sl.z, 0.9);
      } else if (sl.kind === 'milestoneLantern') {
        const post = new THREE.Mesh(assets.postGeo, assets.ironMat);
        post.position.y = 1.8;
        const arm = new THREE.Mesh(assets.armGeo, assets.ironMat);
        arm.position.set(0, 3.55, 0.3);
        const bulb = new THREE.Mesh(assets.lampGeo, lanternMat);
        bulb.position.set(0, 3.24, 0.58);
        sg.add(post, arm, bulb);
        this.addCircleCollider(this.overworldColliders, chunkKey, sl.x, sl.z, 0.38);
      } else if (sl.kind === 'ruinArch') {
        const pL = new THREE.Mesh(assets.pillarGeo, assets.stoneMat);
        pL.position.set(-2.1, 2.5, 0);
        const pR = new THREE.Mesh(assets.pillarGeo, assets.stoneMat);
        pR.position.set(2.1, 2.35, 0);
        pR.rotation.z = -0.05;
        const lintel = new THREE.Mesh(assets.lintelGeo, assets.stoneMat);
        lintel.position.set(0, 5.15, 0);
        lintel.rotation.z = 0.03;
        const moss = new THREE.Mesh(assets.logGeo, assets.mossMat);
        moss.position.set(-1.3, 5.62, 0.18);
        moss.rotation.z = Math.PI * 0.5;
        sg.add(pL, pR, lintel, moss);
        this.addCircleCollider(this.overworldColliders, chunkKey, sl.x - Math.cos(sl.yaw) * 2.1, sl.z + Math.sin(sl.yaw) * 2.1, 0.72);
        this.addCircleCollider(this.overworldColliders, chunkKey, sl.x + Math.cos(sl.yaw) * 2.1, sl.z - Math.sin(sl.yaw) * 2.1, 0.72);
      } else if (sl.kind === 'statue') {
        const plinth = new THREE.Mesh(assets.plinthGeo, assets.stoneMat);
        plinth.position.y = 0.52;
        const torso = new THREE.Mesh(assets.torsoGeo, assets.stoneMat);
        torso.position.y = 1.98;
        const head = new THREE.Mesh(assets.headGeo, assets.mossMat);
        head.position.y = 3.45;
        sg.add(plinth, torso, head);
        this.addCircleCollider(this.overworldColliders, chunkKey, sl.x, sl.z, 1.1);
      } else if (sl.kind === 'abandonedCart') {
        const bed = new THREE.Mesh(assets.cartBedGeo, assets.woodMat);
        bed.position.y = 0.85;
        bed.rotation.x = 0.16;
        const wL = new THREE.Mesh(assets.wheelGeo, assets.woodMat);
        wL.rotation.z = Math.PI * 0.5;
        wL.position.set(-1.05, 0.68, 0.15);
        const wR = new THREE.Mesh(assets.wheelGeo, assets.woodMat);
        wR.rotation.z = Math.PI * 0.5;
        wR.position.set(1.05, 0.68, 0.15);
        sg.add(bed, wL, wR);
        this.addBoxCollider(this.overworldColliders, chunkKey, sl.x, sl.z, 1.2, 1.5, sl.yaw);
      } else if (sl.kind === 'lookoutTower' && this.textures) {
        const tower = createWatchtowerGroup(this.textures, this.shadowsEnabled());
        sg.add(tower);
        const lantern = new THREE.Mesh(assets.lampGeo, lanternMat);
        lantern.position.set(0, 7.6, 1.5);
        sg.add(lantern);
        this.addBoxCollider(this.overworldColliders, chunkKey, sl.x, sl.z, 2.2, 2.2, sl.yaw);
      }
      sightlineStaticBatch.add(sg);
    }

    if (sightlines.length > 0) {
      batchStaticMeshesInGroup(sightlineStaticBatch);
    }

    const caches = resolveChunkCachePlacements({
      cx,
      cz,
      seed: this.worldSeed,
      waterLevel: WATER_LEVEL,
      sightlines,
      sampleHeight,
      sampleWaterDepth: sampleDepth,
      isRoadAt: isRoad,
    });

    for (let i = 0; i < caches.length; i++) {
      const cp = caches[i];
      const cg = new THREE.Group();
      const boxMat = cp.kind === 'relicChest' ? assets.chestGoldMat : cp.kind === 'shrineOffering' ? assets.mossMat : assets.woodMat;
      const box = new THREE.Mesh(assets.crateGeo, boxMat);
      box.position.y = 0.36;
      const ringMat =
        cp.kind === 'relicChest'
          ? assets.glowGoldMat
          : cp.kind === 'shrineOffering'
            ? assets.glowCyanMat
            : assets.glowSkyMat;
      const ring = new THREE.Mesh(assets.glowRingGeo, ringMat);
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.y = 0.08;
      cg.add(box, ring);
      cg.position.set(cp.x, cp.y, cp.z);
      cg.rotation.y = cp.yaw;
      this.addResourceNode(group, chunkKey, cp.id, 'crate', cp.x, cp.z, cg, 1, undefined, cp.kind);
      this.cacheGlints.push({
        chunkKey,
        nodeId: cp.id,
        x: cp.x,
        y: cp.y + 0.72,
        z: cp.z,
        colorHex: cp.glowColor,
        cooldown: 0.4 + i * 0.55,
      });
      this.addCircleCollider(this.overworldColliders, chunkKey, cp.x, cp.z, 0.72);
    }
  }

  private populateChunkEcologyStage(cx: number, cz: number, group: THREE.Group, grid: ChunkTerrainGrid): void {
    const chunkKey = `${cx},${cz}`;
    const centerX = cx * CHUNK_SIZE;
    const centerZ = cz * CHUNK_SIZE;
    const isCapitalChunk = cx === 0 && cz === 0;
    const rand = createSeededRng((hashChunkWithWorldSeed(cx, cz, this.worldSeed) ^ 0x51a9d3) >>> 0);

    // Dynamic Wildlife Animals per chunk
    if (this.textures) {
      const animalCount = isCapitalChunk ? 2 : 4;
      for (let a = 0; a < animalCount; a++) {
        const ax = centerX + (rand() - 0.5) * (CHUNK_SIZE - 16);
        const az = centerZ + (rand() - 0.5) * (CHUNK_SIZE - 16);
        if (
          Math.hypot(ax, az) < 48 ||
          getWaterFactor(ax, az, this.worldSeed) > 0.08 ||
          this.sampleWorldGroundY(ax, az) <= WATER_LEVEL + 0.4
        ) {
          continue;
        }
        const animalBiome = getBiomeAt(ax, az, this.worldSeed);
        const biomeAnimals: ReadonlyArray<AnimalKind> =
          animalBiome === 'desert'
            ? ['fox', 'hawk', 'rabbit']
            : animalBiome === 'savanna'
              ? ['boar', 'wolf', 'hawk', 'fox']
              : animalBiome === 'cherry_blossom'
                ? ['deer', 'fox', 'rabbit']
                : animalBiome === 'forest'
                  ? ['deer', 'wolf', 'boar', 'fox']
                  : animalBiome === 'jungle'
                    ? ['boar', 'wolf', 'hawk', 'deer']
                    : animalBiome === 'tundra'
                      ? ['wolf', 'deer', 'rabbit']
                      : animalBiome === 'autumn'
                        ? ['fox', 'boar', 'deer']
                        : animalBiome === 'obsidian'
                          ? ['wolf', 'hawk', 'boar']
                          : ['deer', 'rabbit', 'sheep', 'boar', 'fox', 'wolf'];
        const kind = biomeAnimals[Math.floor(rand() * biomeAnimals.length)];
        const rig = createAnimalRig(kind, this.textures.contactShadow, Math.floor(rand() * 1000) + a * 13);
        const stats = getAnimalStats(kind);
        const hpSprite = createEntityHpSprite(stats.label, stats.maxHp, stats.maxHp, stats.barHeight, false);
        rig.root.add(hpSprite);
        rig.root.position.set(ax, this.sampleWorldGroundY(ax, az) + 0.02, az);
        group.add(rig.root);
        const yaw = rand() * Math.PI * 2;
        const phase = rand() * 6.28;
        this.chunkAnimals.push({
          id: `animal_${chunkKey}_${a}`,
          kind,
          homeX: ax,
          homeZ: az,
          x: ax,
          z: az,
          yaw,
          phase,
          radius: kind === 'hawk' ? 12 : 2.8 + rand() * 2.4,
          speed: kind === 'rabbit' ? 0.85 : kind === 'hawk' ? 0.55 : 0.38,
          hp: stats.maxHp,
          maxHp: stats.maxHp,
          alive: true,
          respawnTimer: 0,
          hitFlash: 0,
          aggro: false,
          attackCd: 0,
          rig,
          animState: createQuadrupedAnimState(ax, az, yaw, phase),
          hpSprite,
          chunkKey,
        });
      }

      // Seeded anime/manhwa-inspired fantasy creatures & rare field bosses (distance/budget capped, shared geometry)
      if (this.fantasyCreatures.length < MAX_ACTIVE_FANTASY_CREATURES) {
        const activeBossCount = this.fantasyCreatures.reduce((n, fc) => n + (fc.alive && fc.isBoss ? 1 : 0), 0);
        let bossesAdded = 0;
        const landmarkForChunk = this.chunkLandmarks.get(chunkKey) ?? null;
        const midIdx = (Math.round(grid.segs * 0.5) + 1) * grid.gridStride + (Math.round(grid.segs * 0.5) + 1);
        const ecoBiome = grid.biomeGrid[midIdx];
        const preEco = this.completedPlacementPayloads.get(chunkKey);
        const spawns =
          preEco && !landmarkForChunk
            ? preEco.fantasySpawns
            : resolveChunkFantasySpawns(
                cx,
                cz,
                this.worldSeed,
                ecoBiome,
                grid.inlandWaterGrid[midIdx],
                landmarkForChunk,
                CHUNK_SIZE,
              );
        for (let fi = 0; fi < spawns.length && this.fantasyCreatures.length < MAX_ACTIVE_FANTASY_CREATURES; fi++) {
          const sp = spawns[fi];
          if (sp.isBoss && activeBossCount + bossesAdded >= MAX_ACTIVE_FIELD_BOSSES) continue;
          if (
            getWaterFactor(sp.x, sp.z, this.worldSeed) > 0.16 ||
            this.sampleWorldGroundY(sp.x, sp.z) <= WATER_LEVEL + 0.3
          ) {
            continue;
          }
          const rig = createFantasyCreatureRig(sp.kind, sp.isBoss, sp.isBoss && this.shadowsEnabled());
          const hpSprite = createEntityHpSprite(sp.label, sp.maxHp, sp.maxHp, sp.barHeight, true);
          rig.root.add(hpSprite);
          const gy = this.sampleWorldGroundY(sp.x, sp.z) + 0.02;
          rig.root.position.set(sp.x, gy, sp.z);
          rig.root.rotation.y = sp.yaw;
          group.add(rig.root);
          group.add(rig.telegraphRing);
          if (sp.isBoss) bossesAdded += 1;
          this.fantasyCreatures.push({
            id: sp.id,
            chunkKey,
            kind: sp.kind,
            isBoss: sp.isBoss,
            label: sp.label,
            homeX: sp.x,
            homeZ: sp.z,
            x: sp.x,
            z: sp.z,
            yaw: sp.yaw,
            phase: rand() * Math.PI * 2,
            hp: sp.maxHp,
            maxHp: sp.maxHp,
            damage: sp.damage,
            xpReward: sp.xpReward,
            coinReward: sp.coinReward,
            dropItem: sp.dropItem,
            alive: true,
            hitFlash: 0,
            ai: {
              phase: 'patrol',
              phaseTimer: 0,
              targetX: sp.x,
              targetZ: sp.z,
              patrolAngle: rand() * Math.PI * 2,
            },
            rig,
            hpSprite,
          });
        }
      }
    }

    // Lively Layered Underwater Flora & Fauna (kelp, seagrass, coral, boulders, vents, fish, rays/sharks, jellyfish, bubbles)
    if (grid.hasWater) {
      const underwaterAssets = this.getUnderwaterAssets();
      populateChunkUnderwaterFlora({
        group,
        centerX,
        centerZ,
        chunkSize: CHUNK_SIZE,
        seaLevel: WATER_LEVEL,
        rand,
        assets: underwaterAssets,
        sampleGroundY: this.sampleWorldGroundY,
        sampleTemperature: (wx, wz) => sampleClimateAt(wx, wz, this.worldSeed).temperature,
        getOceanFactor: (wx, wz) => getOceanFactor(wx, wz, this.worldSeed),
      });

      if (this.chunkFish.length < MAX_ACTIVE_FISH) {
        const candidates = computeChunkFishSpawnCandidates({
          centerX,
          centerZ,
          chunkSize: CHUNK_SIZE,
          seaLevel: WATER_LEVEL,
          rand,
          sampleGroundY: this.sampleWorldGroundY,
          sampleTemperature: (wx, wz) => sampleClimateAt(wx, wz, this.worldSeed).temperature,
          getOceanFactor: (wx, wz) => getOceanFactor(wx, wz, this.worldSeed),
        });
        for (let fi = 0; fi < candidates.length && this.chunkFish.length < MAX_ACTIVE_FISH; fi++) {
          const c = candidates[fi];
          const rig = createFishRig(c.variant, c.tintIndex);
          rig.root.position.set(c.x, c.y, c.z);
          rig.root.rotation.y = c.phase;
          group.add(rig.root);
          this.chunkFish.push({
            id: `fish_${chunkKey}_${fi}`,
            chunkKey,
            rig,
            x: c.x,
            y: c.y,
            z: c.z,
            yaw: c.phase,
            schoolCenterX: c.schoolCenterX,
            schoolCenterZ: c.schoolCenterZ,
            variant: c.variant,
            phase: c.phase,
            speed: c.speed,
            fleeTimer: 0,
            strandedTimer: 0,
            alive: true,
          });
        }
      }

      if (this.chunkCruisers.length < MAX_ACTIVE_CRUISERS) {
        const cruiserCandidates = computeChunkOceanCruiserCandidates({
          centerX,
          centerZ,
          chunkSize: CHUNK_SIZE,
          seaLevel: WATER_LEVEL,
          rand,
          sampleGroundY: this.sampleWorldGroundY,
          getOceanFactor: (wx, wz) => getOceanFactor(wx, wz, this.worldSeed),
        });
        for (let ci = 0; ci < cruiserCandidates.length && this.chunkCruisers.length < MAX_ACTIVE_CRUISERS; ci++) {
          const cc = cruiserCandidates[ci];
          const rig = createOceanCruiserRig(cc.kind, cc.tintIndex);
          rig.root.position.set(cc.x, cc.y, cc.z);
          rig.root.rotation.y = cc.phase;
          group.add(rig.root);
          this.chunkCruisers.push({
            id: `cruiser_${chunkKey}_${ci}`,
            chunkKey,
            rig,
            x: cc.x,
            y: cc.y,
            z: cc.z,
            yaw: cc.phase,
            centerX: cc.centerX,
            centerZ: cc.centerZ,
            kind: cc.kind,
            phase: cc.phase,
            speed: cc.speed,
            orbitRadius: cc.orbitRadius,
            alive: true,
          });
        }
      }

      if (this.chunkJellyfish.length < MAX_ACTIVE_JELLYFISH) {
        const jellyCandidates = computeChunkJellyfishCandidates({
          centerX,
          centerZ,
          chunkSize: CHUNK_SIZE,
          seaLevel: WATER_LEVEL,
          rand,
          sampleGroundY: this.sampleWorldGroundY,
          getOceanFactor: (wx, wz) => getOceanFactor(wx, wz, this.worldSeed),
        });
        for (let ji = 0; ji < jellyCandidates.length && this.chunkJellyfish.length < MAX_ACTIVE_JELLYFISH; ji++) {
          const jc = jellyCandidates[ji];
          const rig = createJellyfishRig(jc.tintIndex);
          rig.root.position.set(jc.x, jc.y, jc.z);
          group.add(rig.root);
          this.chunkJellyfish.push({
            id: `jelly_${chunkKey}_${ji}`,
            chunkKey,
            rig,
            x: jc.x,
            y: jc.y,
            z: jc.z,
            baseY: jc.y,
            anchorX: jc.x,
            anchorZ: jc.z,
            phase: jc.phase,
            tintIndex: jc.tintIndex,
            alive: true,
          });
        }
      }

      if (this.chunkBubbleStreams.length < MAX_ACTIVE_BUBBLE_STREAMS) {
        const streams = computeChunkBubbleStreamCandidates({
          centerX,
          centerZ,
          chunkSize: CHUNK_SIZE,
          seaLevel: WATER_LEVEL,
          rand,
          sampleGroundY: this.sampleWorldGroundY,
          getOceanFactor: (wx, wz) => getOceanFactor(wx, wz, this.worldSeed),
        });
        for (let bi = 0; bi < streams.length && this.chunkBubbleStreams.length < MAX_ACTIVE_BUBBLE_STREAMS; bi++) {
          this.chunkBubbleStreams.push({ ...streams[bi], chunkKey });
        }
      }
    }
  }

  private unloadChunkKey(key: string): void {
    const mesh = this.loadedChunks.get(key);
    if (mesh) {
      this.chunksGroup.remove(mesh);
      disposeObjectTree(mesh);
      this.loadedChunks.delete(key);
    }
    this.chunkGroundMeshes.delete(key);
    if (key === '0,0') {
      this.plazaPadMesh = null;
    }
    removeByChunkKey(this.chunkRocks, key);
    removeByChunkKey(this.resourceNodes, key);
    removeByChunkKey(this.worldDoors, key);
    removeByChunkKey(this.caveEntrances, key);
    removeByChunkKey(this.dungeonGates, key);
    removeByChunkKey(this.waystoneShrines, key);
    removeByChunkKey(this.harborComplexes, key);
    removeByChunkKey(this.harborBuoys, key);
    removeByChunkKey(this.harborDockmasters, key);
    removeByChunkKey(this.shipwrecks, key);
    // Keep actively helmed vessel alive across chunk border unloads; dispose inactive ones cleanly
    let vWrite = 0;
    for (let i = 0; i < this.vessels.length; i++) {
      const v = this.vessels[i];
      if (v.chunkKey === key && v.id !== this.activeVesselId) {
        this.vesselGroup.remove(v.group);
        disposeObjectTree(v.group);
      } else {
        this.vessels[vWrite++] = v;
      }
    }
    this.vessels.length = vWrite;
    let cWrite = 0;
    for (let i = 0; i < this.carriages.length; i++) {
      const c = this.carriages[i];
      if (c.chunkKey === key && c.id !== this.activeCarriageId) {
        this.carriageGroup.remove(c.rig.group);
        disposeObjectTree(c.rig.group);
      } else {
        this.carriages[cWrite++] = c;
      }
    }
    this.carriages.length = cWrite;
    removeByChunkKey(this.chunkAnimals, key);
    removeByChunkKey(this.fantasyCreatures, key);
    this.chunkLandmarks.delete(key);
    this.chunkLodRecords.delete(key);
    removeByChunkKey(this.smokeAnchors, key);
    removeByChunkKey(this.campfireFlames, key);
    removeByChunkKey(this.cacheGlints, key);
    removeByChunkKey(this.chunkFish, key);
    removeByChunkKey(this.chunkCruisers, key);
    removeByChunkKey(this.chunkJellyfish, key);
    removeByChunkKey(this.chunkBubbleStreams, key);
    removeByChunkKey(this.spinningWheels, key);
    removeByChunkKey(this.overworldColliders, key);
    removeByChunkKey(this.vesselOnlyColliders, key);
    let qWrite = 0;
    for (let i = 0; i < this.chunkStageQueue.length; i++) {
      const q = this.chunkStageQueue[i];
      if (q.key !== key) this.chunkStageQueue[qWrite++] = q;
    }
    this.chunkStageQueue.length = qWrite;
    let pWrite = 0;
    for (let i = 0; i < this.deferredPropQueue.length; i++) {
      const job = this.deferredPropQueue[i];
      if (job.chunkKey !== key) this.deferredPropQueue[pWrite++] = job;
    }
    this.deferredPropQueue.length = pWrite;
    this.completedTerrainPayloads.delete(key);
    this.inFlightTerrainKeys.delete(key);
    this.completedPlacementPayloads.delete(key);
    this.inFlightPlacementKeys.delete(key);
    this.dirtyVoxelChunks.delete(key);
  }

  private updateChunkStreaming(nowSec: number, maxNewPerFrame = 1): void {
    const { cx, cz } = this.getChunkCoords(this.player.x, this.player.z);
    const borderChanged = cx !== this.lastStreamCx || cz !== this.lastStreamCz || maxNewPerFrame > 1;

    if (
      !borderChanged &&
      this.chunkStageQueue.length === 0 &&
      this.chunkUnloadQueue.length === 0 &&
      this.deferredPropQueue.length === 0
    ) {
      return;
    }

    if (borderChanged) {
      this.lastStreamCx = cx;
      this.lastStreamCz = cz;

      const neededKeys = new Set<string>();
      const queuedKeys = new Set<string>();
      for (let i = 0; i < this.chunkStageQueue.length; i++) {
        queuedKeys.add(this.chunkStageQueue[i].key);
      }

      for (let dx = -ACTIVE_RADIUS; dx <= ACTIVE_RADIUS; dx++) {
        for (let dz = -ACTIVE_RADIUS; dz <= ACTIVE_RADIUS; dz++) {
          const ncx = cx + dx;
          const ncz = cz + dz;
          const key = `${ncx},${ncz}`;
          neededKeys.add(key);
          this.discoveredChunks.add(key);

          if (!this.loadedChunks.has(key)) {
            if (!queuedKeys.has(key)) {
              this.chunkStageQueue.push({
                ncx,
                ncz,
                key,
                phase: 'terrain',
                distSq: dx * dx + dz * dz,
              });
              queuedKeys.add(key);
            }
          } else {
            const rec = this.chunkSimData.get(key);
            if (rec) rec.lastVisit = nowSec;
          }
        }
      }

      for (let i = 0; i < this.chunkStageQueue.length; i++) {
        const q = this.chunkStageQueue[i];
        q.distSq = (q.ncx - cx) * (q.ncx - cx) + (q.ncz - cz) * (q.ncz - cz);
      }

      // Drop queued builds that fell out of range in place
      this.neededChunkKeys = neededKeys;
      let qWrite = 0;
      for (let i = 0; i < this.chunkStageQueue.length; i++) {
        const q = this.chunkStageQueue[i];
        if (neededKeys.has(q.key)) this.chunkStageQueue[qWrite++] = q;
      }
      this.chunkStageQueue.length = qWrite;
      this.chunkStageQueue.sort((a, b) => a.distSq - b.distSq);

      // Immediately discard completed Worker payloads for chunks no longer needed
      for (const pKey of this.completedTerrainPayloads.keys()) {
        if (!neededKeys.has(pKey)) this.completedTerrainPayloads.delete(pKey);
      }
      for (const pKey of this.completedPlacementPayloads.keys()) {
        if (!neededKeys.has(pKey)) this.completedPlacementPayloads.delete(pKey);
      }

      // Queue out-of-range loaded chunks instead of disposing all of them in a single frame spike
      const pendingUnload = new Set(this.chunkUnloadQueue);
      for (const key of this.loadedChunks.keys()) {
        if (!neededKeys.has(key) && !pendingUnload.has(key)) {
          this.chunkUnloadQueue.push(key);
          pendingUnload.add(key);
        }
      }
      // If player walked back into a chunk awaiting unload, cancel its unload
      let uWrite = 0;
      for (let i = 0; i < this.chunkUnloadQueue.length; i++) {
        const uk = this.chunkUnloadQueue[i];
        if (!neededKeys.has(uk)) this.chunkUnloadQueue[uWrite++] = uk;
      }
      this.chunkUnloadQueue.length = uWrite;
    }

    if (
      this.chunkStageQueue.length === 0 &&
      this.chunkUnloadQueue.length === 0 &&
      this.deferredPropQueue.length === 0
    ) {
      return;
    }

    const processEntry = (entry: ChunkBuildQueueEntry): boolean => {
      const { ncx, ncz, key } = entry;
      if (entry.phase === 'terrain') {
        const prev = this.chunkSimData.get(key);
        if (prev && nowSec - prev.lastVisit > 2) {
          const elapsed = Math.floor(nowSec - prev.lastVisit);
          prev.catchupCount += 1;
          if (key === '0,0') {
            const bonusCoins = Math.min(10, Math.floor(elapsed / 5) * 2 + 2);
            this.state.coins += bonusCoins;
            this.state.itemCounts.wheat += 1;
            this.callbacks.onToast(`Harsania Royal Farms harvested wheat while you were away (+${bonusCoins} coins)`);
          }
        }
        if (this.chunkSimData.size >= 256 && !this.chunkSimData.has(key)) {
          for (const oldKey of this.chunkSimData.keys()) {
            if (oldKey !== '0,0') {
              this.chunkSimData.delete(oldKey);
              break;
            }
          }
        }
        this.chunkSimData.set(key, { lastVisit: nowSec, catchupCount: prev ? prev.catchupCount : 0 });

        const preTerrain = this.completedTerrainPayloads.get(key);
        if (preTerrain) this.completedTerrainPayloads.delete(key);
        const { group, grid } = this.buildChunkTerrainStage(ncx, ncz, preTerrain);
        this.chunksGroup.add(group);
        this.loadedChunks.set(key, group);
        entry.grid = grid;
        entry.phase = 'structures';
        return false;
      }

      const group = this.loadedChunks.get(key);
      if (!group) return true;
      const grid = entry.grid ?? this.getOrBuildChunkGrid(ncx, ncz);

      if (entry.phase === 'structures') {
        this.populateChunkStructuresStage(ncx, ncz, group, grid);
        entry.phase = 'ecology';
        return false;
      }

      this.populateChunkEcologyStage(ncx, ncz, group, grid);
      this.completedPlacementPayloads.delete(key);
      return true;
    };

    // Synchronous multi-chunk finish on init / fastTravel
    if (maxNewPerFrame > 1) {
      while (this.chunkUnloadQueue.length > 0) {
        const uk = this.chunkUnloadQueue.pop();
        if (uk) this.unloadChunkKey(uk);
      }
      const count = Math.min(maxNewPerFrame, this.chunkStageQueue.length);
      for (let i = 0; i < count; i++) {
        const entry = this.chunkStageQueue.shift();
        if (!entry) break;
        while (!processEntry(entry)) {
          // advance terrain -> structures -> ecology for immediate destination visibility
        }
      }
      while (this.deferredPropQueue.length > 0) {
        const job = this.deferredPropQueue.shift();
        if (job) job.run();
      }
      return;
    }

    // Dispatch up to 4 terrain & 4 placement jobs to the Web Worker so pure math never blocks frames
    const usingWorker = this.worldGenClient.isUsingWorker();
    if (usingWorker) {
      const MAX_IN_FLIGHT = 4;
      for (let i = 0; i < this.chunkStageQueue.length; i++) {
        const q = this.chunkStageQueue[i];
        if (q.phase === 'terrain') {
          if (this.inFlightTerrainKeys.size >= MAX_IN_FLIGHT) continue;
          if (!this.completedTerrainPayloads.has(q.key) && !this.inFlightTerrainKeys.has(q.key)) {
            this.inFlightTerrainKeys.add(q.key);
            const activeGen = this.worldGenClient.getGenerationId();
            void this.worldGenClient.requestTerrain(q.ncx, q.ncz, this.worldSeed).then((res) => {
              this.inFlightTerrainKeys.delete(q.key);
              if (
                !res ||
                this.disposed ||
                !isWorkerResultValid(res.generationId, this.worldGenClient.getGenerationId(), q.key, this.neededChunkKeys) ||
                res.generationId !== activeGen
              ) {
                return;
              }
              this.completedTerrainPayloads.set(q.key, res.payload);
            });
          }
        } else if (q.phase === 'structures' && q.grid) {
          if (this.inFlightPlacementKeys.size >= MAX_IN_FLIGHT) continue;
          if (!this.completedPlacementPayloads.has(q.key) && !this.inFlightPlacementKeys.has(q.key)) {
            this.inFlightPlacementKeys.add(q.key);
            const midCell = Math.round(q.grid.segs * 0.5) + 1;
            const midIdx = midCell * q.grid.gridStride + midCell;
            const midBiome = q.grid.biomeGrid[midIdx];
            const midInlandWater = q.grid.inlandWaterGrid[midIdx];
            const midCenterWater = Math.max(midInlandWater, q.grid.oceanFactorGrid[midIdx]);
            const activeGen = this.worldGenClient.getGenerationId();
            void this.worldGenClient
              .requestPlacement(q.key, {
                cx: q.ncx,
                cz: q.ncz,
                worldSeed: this.worldSeed,
                midBiome,
                midInlandWater,
                midCenterWater,
                skipFishingSkiff:
                  this.vessels.reduce((acc, v) => acc + (v.isMerchant ? 0 : 1), 0) >=
                  NorthWallEngine.MAX_DOCKABLE_VESSELS - 2,
              })
              .then((res) => {
                this.inFlightPlacementKeys.delete(q.key);
                if (
                  !res ||
                  this.disposed ||
                  !isWorkerResultValid(res.generationId, this.worldGenClient.getGenerationId(), q.key, this.neededChunkKeys) ||
                  res.generationId !== activeGen
                ) {
                  return;
                }
                this.completedPlacementPayloads.set(q.key, res.payload);
              });
          }
        }
      }
    }

    // Strict frame budget: allow draining 1 already-completed Worker stage even on slow frames (<1ms upload)
    // so queued chunks never stall on software-GL/mobile; gate sync builds & unloads behind <= 20ms frames.
    const standingKey = `${cx},${cz}`;
    const slowFrame = this.lastRawFrameMs > 20 && this.loadedChunks.has(standingKey);
    const hasReadyWorkerStage =
      usingWorker &&
      this.chunkStageQueue.some(
        (e) =>
          (e.phase === 'terrain' && this.completedTerrainPayloads.has(e.key)) ||
          (e.phase === 'structures' && this.completedPlacementPayloads.has(e.key)),
      );
    if (slowFrame && !hasReadyWorkerStage) {
      return;
    }
    if (!slowFrame && this.chunkUnloadQueue.length > 0 && this.loadedChunks.has(standingKey)) {
      const uk = this.chunkUnloadQueue.shift();
      if (uk) this.unloadChunkKey(uk);
      return;
    }
    const stageStartMs = typeof performance !== 'undefined' ? performance.now() : 0;
    const maxStages = slowFrame ? 1 : usingWorker ? 2 : 1;
    let drained = 0;
    for (let i = 0; i < this.chunkStageQueue.length && drained < maxStages; ) {
      const entry = this.chunkStageQueue[i];
      const terrainReady = !usingWorker || entry.key === standingKey || this.completedTerrainPayloads.has(entry.key);
      const placementReady = !usingWorker || entry.key === standingKey || this.completedPlacementPayloads.has(entry.key);
      if (entry.phase === 'terrain' && !terrainReady) {
        i++;
        continue;
      }
      if (entry.phase === 'structures' && !placementReady) {
        i++;
        continue;
      }
      if (slowFrame && entry.phase === 'ecology') {
        i++;
        continue;
      }
      const finished = processEntry(entry);
      drained += 1;
      if (finished) {
        this.chunkStageQueue.splice(i, 1);
      } else {
        i++;
      }
      if (typeof performance !== 'undefined' && performance.now() - stageStartMs >= 6.0) {
        break;
      }
    }
    if (drained > 0) return;

    // Drain deferred tundra props across short frames without hitching camera rotation or movement
    if (this.deferredPropQueue.length > 0) {
      const drainBudget = this.isTouchDevice || this.isSoftwareGl ? 2 : 3;
      const drainCount = Math.min(drainBudget, this.deferredPropQueue.length);
      for (let i = 0; i < drainCount; i++) {
        const job = this.deferredPropQueue.shift();
        if (job) job.run();
      }
    }
  }

  private enterInterior(door: RuntimeDoor): void {
    if (!this.textures) return;
    this.clearInputs();
    this.clearCombatTransientFlags();
    this.returnWorldPos = { x: this.player.x, z: this.player.z, yaw: this.player.yaw };
    this.state.mounted = false;

    while (this.interiorGroup.children.length > 0) {
      const ch = this.interiorGroup.children[0];
      this.interiorGroup.remove(ch);
      disposeObjectTree(ch);
    }
    this.interiorColliders = [];

    const visual = createInteriorSceneGroup(door.kind, this.textures, this.shadowsEnabled());
    this.interiorGroup.add(visual.group);

    let idHash = 0;
    for (let i = 0; i < door.id.length; i++) {
      idHash = (idHash * 31 + door.id.charCodeAt(i)) >>> 0;
    }
    const hasChest = door.kind === 'cabin' || idHash % 4 === 0;
    const chestOpened = !hasChest || this.openedInteriorChests.has(door.id);
    if (chestOpened && visual.chestLid) {
      visual.chestLid.rotation.x = -0.75;
    }

    const isLarge =
      door.kind === 'tavern' || door.kind === 'barn' || door.kind === 'hall' || door.kind === 'elder';
    const d = isLarge ? 15 : 12;
    this.addBoxCollider(this.interiorColliders, 'interior', 0, -d / 2 + 0.78, 1.5, 0.75, 0);
    if (visual.workbenchPos) {
      this.addCircleCollider(this.interiorColliders, 'interior', visual.workbenchPos.x, visual.workbenchPos.z, 0.8);
    }
    if (visual.bedPos) {
      this.addBoxCollider(this.interiorColliders, 'interior', visual.bedPos.x, visual.bedPos.z, 1.05, 1.5, 0);
    }
    if (visual.chestPos) {
      this.addBoxCollider(this.interiorColliders, 'interior', visual.chestPos.x, visual.chestPos.z, 0.8, 0.55, 0);
    }
    if (door.kind === 'forge') {
      this.addBoxCollider(this.interiorColliders, 'interior', -2.8, -1.6, 0.7, 0.45, 0);
      this.addBoxCollider(this.interiorColliders, 'interior', -4.2, -d / 2 + 0.55, 1.25, 0.35, 0);
    } else if (door.kind === 'tavern') {
      this.addBoxCollider(this.interiorColliders, 'interior', -3.6, -3.5, 2.95, 0.55, 0);
      for (const [tx, tz] of [
        [3.2, -1.4],
        [3.2, 2.2],
        [-3.6, 1.8],
      ]) {
        this.addBoxCollider(this.interiorColliders, 'interior', tx, tz, 1.05, 0.68, 0);
      }
      this.addBoxCollider(this.interiorColliders, 'interior', -6.8, 0, 0.35, 1.25, 0);
    } else if (door.kind === 'hall' || door.kind === 'elder') {
      this.addBoxCollider(this.interiorColliders, 'interior', 0, -0.6, 2.55, 1.2, 0);
      for (const sx of [-6.0, 6.0]) {
        for (const sz of [-3.5, 1.8]) {
          this.addBoxCollider(this.interiorColliders, 'interior', sx, sz, 0.5, 0.5, 0);
        }
      }
    } else {
      this.addBoxCollider(this.interiorColliders, 'interior', -3.2, 0.6, 1.1, 0.7, 0);
      this.addBoxCollider(this.interiorColliders, 'interior', -4.2, -d / 2 + 0.55, 1.25, 0.35, 0);
    }

    this.activeInterior = {
      id: door.id,
      title: door.title,
      kind: door.kind,
      visual,
      chestOpened,
      hasChest,
    };
    this.locationMode = 'interior';
    this.overworldGroup.visible = false;
    this.caveGroup.visible = false;
    this.dungeonGroup.visible = false;
    this.interiorGroup.visible = true;
    this.bindRealmFloor(visual.group, 0, 0);

    this.player.x = 0;
    this.player.z = visual.exitDoorPos.z - 2.6;
    this.player.yaw = Math.PI;
    this.resetPlayerJump();
    this.snapCameraToPlayer();
    this.interiorGraceTimer = 0.9;
    this.applyAtmosphere(this.state.atmoIndex);
    this.updateWeatherSystem(0.016, true);
    gameAudio.playDoor(true);
    this.updateDynamicAudio(0);
    this.callbacks.onToast(`Entered ${door.title} — walk onto the golden doormat or press E to step out`);
    this.emitHud();
    this.drawMinimap();
    this.renderImmediateFrame();
  }

  private exitInterior(): void {
    this.clearInputs();
    this.clearCombatTransientFlags();
    this.clearRealmExcavations();
    this.locationMode = 'world';
    this.activeInterior = null;
    this.interiorColliders = [];
    this.interiorGroup.visible = false;
    this.overworldGroup.visible = true;
    this.player.x = this.returnWorldPos.x;
    this.player.z = this.returnWorldPos.z;
    this.player.yaw = this.returnWorldPos.yaw;
    this.resetPlayerJump();
    this.snapCameraToPlayer();
    this.applyAtmosphere(this.state.atmoIndex);
    this.updateWeatherSystem(0.016, true);
    gameAudio.playDoor(false);
    this.updateDynamicAudio(0);
    this.callbacks.onToast('Stepped outside into the open world.');
    this.emitHud();
    this.drawMinimap();
    this.renderImmediateFrame();
  }

  private enterCave(entrance: RuntimeCaveEntrance): void {
    // Caves are linked directly to the overworld ground — step smoothly into the real descending stone tunnel
    this.clearInputs();
    this.state.mounted = false;
    this.locationMode = 'world';
    this.overworldGroup.visible = true;
    this.caveGroup.visible = false;
    this.dungeonGroup.visible = false;
    this.interiorGroup.visible = false;
    this.player.x = entrance.x;
    this.player.z = Math.max(entrance.z - 2.8, entrance.z - 1.4);
    this.player.yaw = Math.PI;
    this.resetPlayerJump();
    this.voxelDirty = true;
    this.rebuildExposedVoxelMeshes(true);
    this.snapCameraToPlayer();
    gameAudio.playCaveDiscover();
    this.callbacks.onToast(`Entering ${entrance.title} — walk straight down the stone tunnel into the connected underground caves!`);
    this.emitHud();
    this.drawMinimap();
    return;
  }

  private exitCave(): void {
    this.clearInputs();
    this.clearRealmExcavations();
    this.locationMode = 'world';
    this.activeCave = null;
    this.caveColliders = [];
    this.caveGroup.visible = false;
    this.overworldGroup.visible = true;
    this.player.x = this.returnWorldPos.x;
    this.player.z = this.returnWorldPos.z;
    this.player.yaw = this.returnWorldPos.yaw;
    this.resetPlayerJump();
    this.snapCameraToPlayer();
    this.applyAtmosphere(this.state.atmoIndex);
    this.updateWeatherSystem(0.016, true);
    gameAudio.playCaveDiscover();
    this.updateDynamicAudio(0);
    this.callbacks.onToast('Emerged from the underground cavern into daylight.');
    this.emitHud();
    this.drawMinimap();
    this.renderImmediateFrame();
  }

  public exitCurrentLocation(): void {
    if (this.locationMode === 'interior') {
      this.exitInterior();
    } else if (this.locationMode === 'cave') {
      this.exitCave();
    } else if (this.locationMode === 'dungeon') {
      this.exitDungeon();
    }
  }

  private loadSavedCameraMode(): CameraMode {
    try {
      if (typeof window === 'undefined') return 'tpp';
      return normalizeCameraMode(window.localStorage.getItem(CAMERA_MODE_KEY));
    } catch {
      return 'tpp';
    }
  }

  private persistCameraMode(mode: CameraMode): void {
    try {
      if (typeof window === 'undefined') return;
      window.localStorage.setItem(CAMERA_MODE_KEY, mode);
    } catch {
      // ignore storage quota errors
    }
  }

  public toggleCameraMode(nextMode?: CameraMode): void {
    this.cameraMode = nextMode ? normalizeCameraMode(nextMode) : cycleCameraMode(this.cameraMode);
    this.persistCameraMode(this.cameraMode);
    this.clearLookAndPointerState();
    this.camFollowState.initialized = false;
    if (this.cameraMode === 'fpp' || this.cameraMode === 'tpp') {
      this.camYaw = this.player.yaw + Math.PI;
      if (this.cameraMode === 'fpp') this.fppPitch = 0.02;
    }
    this.snapCameraToPlayer();
    gameAudio.playCameraToggle();
    const label =
      this.cameraMode === 'fpp'
        ? 'Camera: First-Person (FPP) — F5 / F to cycle'
        : this.cameraMode === 'front'
          ? 'Camera: Front (3rd-Person) — F5 / F to cycle'
          : 'Camera: Back (3rd-Person) — F5 / F to cycle';
    this.callbacks.onToast(label);
    this.emitHud();
  }

  public setFreeLook360(enabled: boolean, silent = false): void {
    if (this.freeLook360 === enabled && enabled === false) {
      this.hasPrevFreeMouse = false;
      return;
    }
    this.freeLook360 = enabled;
    this.hasPrevFreeMouse = false;
    const dom = this.renderer?.domElement;
    if (dom) {
      dom.style.cursor = enabled ? 'crosshair' : '';
    }
    if (enabled && dom && !this.uiPaused) {
      try {
        const req = dom.requestPointerLock?.() as unknown;
        if (req && typeof (req as Promise<void>).catch === 'function') {
          (req as Promise<void>).catch(() => {});
        }
      } catch {
        // Fallback manual mouse-move 360° mode remains active
      }
      if (!silent) {
        this.callbacks.onToast('360° Free-Look ON — move mouse freely to look around, press L or Esc to release');
      }
    } else {
      try {
        if (document.pointerLockElement && document.exitPointerLock) {
          document.exitPointerLock();
        }
      } catch {
        // ignore pointer lock exit errors
      }
      if (!silent && !enabled) {
        this.callbacks.onToast('360° Free-Look released (drag mouse anytime to rotate 360°)');
      }
    }
    this.emitHud();
  }

  public toggleFreeLook360(): void {
    if (this.uiPaused) return;
    gameAudio.playUiClick();
    this.setFreeLook360(!this.freeLook360);
  }

  private resetPlayerJump(): void {
    this.player.yOffset = 0;
    this.player.vy = 0;
    this.player.grounded = true;
    this.postLandGraceTimer = DEFAULT_POST_LAND_GRACE_SEC;
    this.sprintStamina = createSprintStaminaState();
    this.jumpAssist = createJumpAssistState();
    this.oxygen = MAX_OXYGEN;
    this.isHeadUnderwater = false;
    this.isCameraUnderwater = false;
    const isWorld = this.locationMode === 'world';
    const baseY = isWorld ? sampleGroundY(this.player.x, this.player.z, 0, this.worldSeed) : 0;
    const topBy = isWorld ? computeSurfaceTopBlockY(baseY) : computeUndergroundTopBlockY();
    const stance = getStandingAndCeilingAt(
      this.getVoxelQueryContext(),
      this.player.x,
      this.player.z,
      baseY + 0.02,
      0.02,
    );
    const onBridge = isWorld && this.isAnyBridgeAt(this.player.x, this.player.z);
    const waterDepth = isWorld && !onBridge ? Math.max(0, WATER_LEVEL - stance.floorY) : 0;
    if (waterDepth > MAX_LAND_WADE_METERS) {
      const floatDraft = this.state.mounted ? 0.72 : 0.58;
      this.player.worldY = Math.max(stance.floorY, WATER_LEVEL - floatDraft);
    } else {
      this.player.worldY = stance.floorY;
    }
    this.lastVoxelRebuildPos.realm = '';
    this.voxelDirty = true;
    if (!Number.isFinite(this.player.worldY)) {
      this.player.worldY = isWorld ? sampleGroundY(this.player.x, this.player.z, 0.02, this.worldSeed) : 0.02;
    }
    void topBy;
  }

  private getCurrentRealmKey(): string {
    if (this.locationMode === 'interior') return `interior:${this.activeInterior?.id || 'room'}`;
    if (this.locationMode === 'cave') return `cave:${this.activeCave?.id || 'cavern'}`;
    if (this.locationMode === 'dungeon') {
      return `dungeon:${this.activeDungeon?.gateId || this.activeDungeon?.rank || 'gate'}`;
    }
    return 'world';
  }

  private getColumnInfo = (bx: number, bz: number): ColumnTerrainInfo => {
    if (this.locationMode !== 'world') {
      return {
        baseSurfaceY: 0,
        surfaceTopBy: computeUndergroundTopBlockY(),
        biome: 'village',
      };
    }
    const cacheKey = `${bx},${bz}`;
    const cached = this.columnInfoCache.get(cacheKey);
    if (cached) {
      return cached;
    }
    const baseSurfaceY = sampleGroundY(bx, bz, 0, this.worldSeed);
    const info: ColumnTerrainInfo = {
      baseSurfaceY,
      surfaceTopBy: computeSurfaceTopBlockY(baseSurfaceY),
      biome: getBiomeAt(bx, bz, this.worldSeed),
    };
    if (this.columnInfoCache.size >= 8192) {
      const oldest = this.columnInfoCache.keys().next().value;
      if (oldest !== undefined) this.columnInfoCache.delete(oldest);
    }
    this.columnInfoCache.set(cacheKey, info);
    return info;
  };

  private getVoxelQueryContext(realmKey = this.getCurrentRealmKey()) {
    const smoothFn = this.locationMode === 'world' ? this.sampleSmoothSurfaceYFn : undefined;
    let ctx = this.cachedVoxelQueryCtx;
    if (!ctx) {
      ctx = {
        realmKey,
        locationMode: this.locationMode,
        worldSeed: this.worldSeed,
        removedBlocks: this.removedBlocks,
        placedBlocks: this.placedBlocks,
        getColumnInfo: this.getColumnInfo,
        sampleSmoothSurfaceY: smoothFn,
      };
      this.cachedVoxelQueryCtx = ctx;
    } else {
      ctx.realmKey = realmKey;
      ctx.locationMode = this.locationMode;
      ctx.worldSeed = this.worldSeed;
      ctx.sampleSmoothSurfaceY = smoothFn;
    }
    return ctx;
  }

  private getExcavationMetersAt(
    realmKey: string,
    wx: number,
    wz: number,
    opts?: {
      knownBaseY?: number;
      colCache?: Map<string, ColumnTerrainInfo>;
      openPitCache?: Map<string, number>;
      removedCols?: Set<string>;
      chunkNearCave?: boolean;
    },
  ): number {
    const isWorld = realmKey === 'world';
    const nearCave = isWorld && (opts?.chunkNearCave === false ? false : isNearWorldCaveAnchor(wx, wz, 14));
    const gbx = snapToBlockGrid(wx);
    const gbz = snapToBlockGrid(wz);

    let hasRemovedNear = false;
    if (opts?.removedCols) {
      if (opts.removedCols.size > 0) {
        for (let dx = -BLOCK_GRID_SIZE; dx <= BLOCK_GRID_SIZE && !hasRemovedNear; dx += BLOCK_GRID_SIZE) {
          for (let dz = -BLOCK_GRID_SIZE; dz <= BLOCK_GRID_SIZE; dz += BLOCK_GRID_SIZE) {
            if (opts.removedCols.has(`${gbx + dx},${gbz + dz}`)) {
              hasRemovedNear = true;
              break;
            }
          }
        }
      }
    } else {
      hasRemovedNear = this.removedBlocks.size > 0;
    }

    if (!hasRemovedNear && !nearCave) {
      if (!isWorld) return 0;
      const baseY = opts?.knownBaseY ?? sampleGroundY(wx, wz, 0, this.worldSeed);
      const topBy = computeSurfaceTopBlockY(baseY);
      if (topBy < SURFACE_BASE_DEPTH + 7) return 0;
    }

    const ctx = this.getVoxelQueryContext(realmKey);
    const colCache = opts?.colCache;
    const openPitCache = opts?.openPitCache;
    let maxExc = 0;
    for (let dx = -BLOCK_GRID_SIZE; dx <= BLOCK_GRID_SIZE; dx += BLOCK_GRID_SIZE) {
      for (let dz = -BLOCK_GRID_SIZE; dz <= BLOCK_GRID_SIZE; dz += BLOCK_GRID_SIZE) {
        const bx = gbx + dx;
        const bz = gbz + dz;
        const dist = Math.max(Math.abs(wx - bx), Math.abs(wz - bz));
        if (dist >= 1.95) continue;
        const colKey = openPitCache || colCache ? `${bx},${bz}` : '';
        let layers: number;
        if (openPitCache && openPitCache.has(colKey)) {
          layers = openPitCache.get(colKey)!;
        } else {
          let info: ColumnTerrainInfo | undefined;
          if (colCache) {
            info = colCache.get(colKey);
            if (!info) {
              info = ctx.getColumnInfo(bx, bz);
              colCache.set(colKey, info);
            }
          }
          layers = getSurfaceOpenPitLayers(ctx, bx, bz, info);
          if (openPitCache) {
            openPitCache.set(colKey, layers);
          }
        }
        if (layers <= 0) continue;
        const weight = dist <= 1.05 ? 1 : 1 - (dist - 1.05) / 0.9;
        const exc = layers * BLOCK_LAYER_HEIGHT * weight;
        if (exc > maxExc) maxExc = exc;
      }
    }
    return maxExc;
  }

  private getStandingFloorY(x: number, z: number, clearance = 0.02, refFootY?: number): number {
    const ctx = this.getVoxelQueryContext();
    const fallbackSurface = this.locationMode === 'world' ? sampleGroundY(x, z, 0, this.worldSeed) : 0;
    const refY = refFootY ?? fallbackSurface + 0.02;
    return getStandingAndCeilingAt(ctx, x, z, refY, clearance).floorY;
  }

  private getPlayerBlockY(): number {
    const bx = snapToBlockGrid(this.player.x);
    const bz = snapToBlockGrid(this.player.z);
    const info = this.getColumnInfo(bx, bz);
    return Math.max(BEDROCK_Y, worldYToBlockY(this.player.worldY + 0.06, info.baseSurfaceY, info.surfaceTopBy) - 1);
  }

  private isPlayerUnderground(playerBlockY = this.getPlayerBlockY()): boolean {
    if (this.locationMode === 'cave' || this.locationMode === 'dungeon') return true;
    if (this.locationMode === 'interior') return false;
    const bx = snapToBlockGrid(this.player.x);
    const bz = snapToBlockGrid(this.player.z);
    const info = this.getColumnInfo(bx, bz);
    return playerBlockY <= info.surfaceTopBy - 2;
  }

  private getVoxelMaterial(kind: TerrainBlockKind): THREE.MeshStandardMaterial {
    const existing = this.voxelMaterials.get(kind);
    if (existing) return existing;
    const stats = getTerrainBlockStats(kind);
    const isStoneLike =
      kind === 'stone' || kind === 'bedrock' || isOreBlockKind(kind);
    const map =
      kind === 'wood'
        ? this.textures?.timberWall ?? null
        : isStoneLike
          ? this.textures?.stoneWall ?? null
          : null;
    const mat = new THREE.MeshStandardMaterial({
      color: kind === 'bedrock' ? 0x292524 : stats.colorHex,
      map,
      roughness: kind === 'bedrock' ? 0.96 : isStoneLike ? 0.88 : 0.84,
      metalness: isOreBlockKind(kind) ? 0.28 : 0.04,
      emissive: stats.emissiveHex ?? (kind === 'bedrock' ? 0x450a0a : 0x000000),
      emissiveIntensity: stats.emissiveIntensity ?? (kind === 'bedrock' ? 0.16 : 0),
    });
    this.voxelMaterials.set(kind, mat);
    return mat;
  }

  private clearVoxelGroup(group: THREE.Group): void {
    for (let i = 0; i < group.children.length; i++) {
      const child = group.children[i];
      if ((child as THREE.InstancedMesh).isInstancedMesh) {
        (child as THREE.InstancedMesh).dispose();
      }
    }
    group.clear();
  }

  private applyVoxelDescriptors(
    targetGroup: THREE.Group,
    isWorld: boolean,
    descriptors: ReadonlyArray<{
      bx: number;
      by: number;
      bz: number;
      kind: TerrainBlockKind;
      worldY: number;
      isPlaced: boolean;
      isSurfaceCrust: boolean;
      aoShade?: number;
    }>,
    anchorCenterX: number,
    anchorCenterZ: number,
  ): void {
    this.clearVoxelGroup(targetGroup);
    this.activeTorchPositions = [];
    const torchCandidates: Array<{ bx: number; wy: number; bz: number; distSq: number; phase: number }> = [];
    const stickMat = this.getVoxelMaterial('wood');
    const flameMat = this.getVoxelMaterial('torchBlock');
    const receiveShadow = this.shadowsEnabled();

    const buckets = new Map<
      string,
      {
        kind: TerrainBlockKind;
        isCrust: boolean;
        list: Array<{ bx: number; bz: number; worldY: number; isSurfaceCrust: boolean; aoShade: number }>;
      }
    >();

    for (let i = 0; i < descriptors.length; i++) {
      const d = descriptors[i];
      if (d.kind === 'torchBlock') {
        const dx = d.bx - this.player.x;
        const dz = d.bz - this.player.z;
        torchCandidates.push({
          bx: d.bx,
          wy: d.worldY + 0.55,
          bz: d.bz,
          distSq: dx * dx + dz * dz,
          phase: (d.bx * 1.7 + d.by * 3.1 + d.bz * 2.3) % (Math.PI * 2),
        });
        continue;
      }

      const bKey = d.isSurfaceCrust ? `${d.kind}:c` : d.kind;
      let bucket = buckets.get(bKey);
      if (!bucket) {
        bucket = { kind: d.kind, isCrust: d.isSurfaceCrust, list: [] };
        buckets.set(bKey, bucket);
      }
      bucket.list.push({
        bx: d.bx,
        bz: d.bz,
        worldY: d.worldY,
        isSurfaceCrust: d.isSurfaceCrust,
        aoShade: d.aoShade ?? 1.0,
      });
    }

    const voxelAnchorX = isWorld ? Math.round(anchorCenterX / CHUNK_SIZE) * CHUNK_SIZE : 0;
    const voxelAnchorZ = isWorld ? Math.round(anchorCenterZ / CHUNK_SIZE) * CHUNK_SIZE : 0;

    if (torchCandidates.length > 0) {
      const stickInst = new THREE.InstancedMesh(this.torchStickGeo, stickMat, torchCandidates.length);
      const flameInst = new THREE.InstancedMesh(this.torchFlameGeo, flameMat, torchCandidates.length);
      stickInst.position.set(voxelAnchorX, 0, voxelAnchorZ);
      flameInst.position.set(voxelAnchorX, 0, voxelAnchorZ);
      stickInst.castShadow = false;
      stickInst.receiveShadow = false;
      flameInst.castShadow = false;
      flameInst.receiveShadow = false;
      for (let i = 0; i < torchCandidates.length; i++) {
        const tc = torchCandidates[i];
        const baseY = tc.wy - 0.55;
        _voxelMatrix.makeTranslation(tc.bx - voxelAnchorX, baseY - 0.14, tc.bz - voxelAnchorZ);
        stickInst.setMatrixAt(i, _voxelMatrix);
        _voxelMatrix.makeTranslation(tc.bx - voxelAnchorX, baseY + 0.28, tc.bz - voxelAnchorZ);
        flameInst.setMatrixAt(i, _voxelMatrix);
      }
      stickInst.instanceMatrix.needsUpdate = true;
      flameInst.instanceMatrix.needsUpdate = true;
      targetGroup.add(stickInst, flameInst);
    }

    torchCandidates.sort((a, b) => a.distSq - b.distSq);
    const maxTorchLights = this.isSoftwareGl || this.isTouchDevice ? 4 : 6;
    const activeCount = Math.min(maxTorchLights, torchCandidates.length);
    for (let i = 0; i < activeCount; i++) {
      const tc = torchCandidates[i];
      let light = this.voxelTorchLights[i];
      if (!light) {
        light = new THREE.PointLight(0xffa940, 2.5, 19, 1.3);
        this.voxelTorchLights.push(light);
      }
      light.position.set(tc.bx, tc.wy, tc.bz);
      light.intensity = 2.5;
      targetGroup.add(light);
      this.activeTorchPositions.push({ x: tc.bx, y: tc.wy, z: tc.bz, phase: tc.phase });
    }
    for (let i = activeCount; i < this.voxelTorchLights.length; i++) {
      this.voxelTorchLights[i].intensity = 0;
    }

    for (const bucket of buckets.values()) {
      const count = bucket.list.length;
      if (count === 0) continue;
      const geo = bucket.isCrust ? this.voxelCrustGeo : this.voxelBlockGeo;
      const mat = this.getVoxelMaterial(bucket.kind);
      const inst = new THREE.InstancedMesh(geo, mat, count);
      inst.position.set(voxelAnchorX, 0, voxelAnchorZ);
      inst.receiveShadow = receiveShadow;
      const applyAoTint = !bucket.isCrust && bucket.kind !== 'bedrock';
      for (let i = 0; i < count; i++) {
        const d = bucket.list[i];
        _voxelMatrix.makeTranslation(
          d.bx - voxelAnchorX,
          d.isSurfaceCrust ? d.worldY - 0.025 : d.worldY,
          d.bz - voxelAnchorZ,
        );
        inst.setMatrixAt(i, _voxelMatrix);
        if (applyAoTint) {
          const ao = d.aoShade;
          _tempColor.setRGB(ao, ao * 0.99, ao * 1.01);
          inst.setColorAt(i, _tempColor);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      if (applyAoTint && inst.instanceColor) {
        inst.instanceColor.needsUpdate = true;
      }
      targetGroup.add(inst);
    }
  }

  private applyExposedVoxelPayload(targetGroup: THREE.Group, isWorld: boolean, payload: ExposedVoxelPayload): void {
    const list = new Array<{
      bx: number;
      by: number;
      bz: number;
      kind: TerrainBlockKind;
      worldY: number;
      isPlaced: boolean;
      isSurfaceCrust: boolean;
      aoShade: number;
    }>(payload.count);
    for (let i = 0; i < payload.count; i++) {
      const fl = payload.flags[i];
      list[i] = {
        bx: payload.bx[i],
        by: payload.by[i],
        bz: payload.bz[i],
        kind: decodeVoxelKindByte(payload.kindIds[i]),
        worldY: payload.worldY[i],
        isPlaced: (fl & 1) !== 0,
        isSurfaceCrust: (fl & 2) !== 0,
        aoShade: payload.aoShade[i],
      };
    }
    this.applyVoxelDescriptors(targetGroup, isWorld, list, payload.centerX, payload.centerZ);
  }

  private rebuildExposedVoxelMeshes(force = false): void {
    const realmKey = this.getCurrentRealmKey();
    const movedDist = Math.hypot(
      this.player.x - this.lastVoxelRebuildPos.x,
      this.player.z - this.lastVoxelRebuildPos.z,
    );
    const isWorld = this.locationMode === 'world';
    const playerBlockY = this.getPlayerBlockY();
    const nearCaveMouth = isWorld && isNearWorldCaveAnchor(this.player.x, this.player.z, 34);
    const underground = isWorld && this.isPlayerUnderground(playerBlockY);
    const rebuildStep = nearCaveMouth || underground ? 4 : 8;
    if (!force && !this.voxelDirty && this.lastVoxelRebuildPos.realm === realmKey && movedDist < rebuildStep) {
      return;
    }

    const targetGroup = isWorld ? this.worldVoxelGroup : this.realmVoxelGroup;
    if (
      isWorld &&
      this.removedBlocks.size === 0 &&
      this.placedBlocks.size === 0 &&
      !nearCaveMouth &&
      !underground
    ) {
      this.voxelDirty = false;
      this.dirtyVoxelChunks.clear();
      this.lastVoxelRebuildPos = { x: this.player.x, z: this.player.z, realm: realmKey };
      this.clearVoxelGroup(targetGroup);
      return;
    }

    const radius = isWorld ? (this.isSoftwareGl || this.isTouchDevice ? 24 : 30) : 34;
    const maxFlood = this.isSoftwareGl || this.isTouchDevice ? 300 : 600;

    // Offload non-forced overworld voxel exposure calculation to Web Worker when available
    if (!force && isWorld && this.worldGenClient.isUsingWorker()) {
      if (this.voxelWorkerInFlight) return;
      this.voxelDirty = false;
      this.dirtyVoxelChunks.clear();
      const centerX = this.player.x;
      const centerZ = this.player.z;
      this.lastVoxelRebuildPos = { x: centerX, z: centerZ, realm: realmKey };
      this.voxelWorkerInFlight = true;
      const activeGen = this.worldGenClient.getGenerationId();
      const placedEntries: Array<[string, TerrainBlockKind]> = [];
      const realmPrefix = `${realmKey}:`;
      for (const [k, v] of this.placedBlocks) {
        if (k.startsWith(realmPrefix)) placedEntries.push([k, v]);
      }
      const removedKeys: string[] = [];
      for (const k of this.removedBlocks) {
        if (k.startsWith(realmPrefix)) removedKeys.push(k);
      }
      const cc = this.getChunkCoords(centerX, centerZ);
      void this.worldGenClient
        .requestVoxels(`${cc.cx},${cc.cz}`, {
          realmKey,
          locationMode: this.locationMode,
          worldSeed: this.worldSeed,
          centerX,
          centerZ,
          renderRadius: radius,
          seedBlockY: playerBlockY,
          maxFlood,
          placedEntries,
          removedKeys,
          caveAnchors: [...getWorldCaveAnchors()],
        })
        .then((res) => {
          this.voxelWorkerInFlight = false;
          if (
            !res ||
            this.disposed ||
            res.generationId !== activeGen ||
            res.generationId !== this.worldGenClient.getGenerationId() ||
            this.getCurrentRealmKey() !== res.payload.realmKey ||
            this.locationMode !== 'world'
          ) {
            return;
          }
          this.applyExposedVoxelPayload(this.worldVoxelGroup, true, res.payload);
        });
      return;
    }

    this.voxelDirty = false;
    this.dirtyVoxelChunks.clear();
    this.lastVoxelRebuildPos = { x: this.player.x, z: this.player.z, realm: realmKey };

    const ctx = this.getVoxelQueryContext(realmKey);
    const descriptors = collectExposedVoxelMeshes(ctx, this.player.x, this.player.z, radius, {
      seedBlockY: playerBlockY,
      maxFlood,
    });
    this.applyVoxelDescriptors(targetGroup, isWorld, descriptors, this.player.x, this.player.z);
  }

  private setupFppDualHands(): void {
    this.fppHandsGroup.name = 'fppDualHands';
    this.fppHandsGroup.visible = false;

    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe5b887, roughness: 0.68 });

    const buildFppLimb = (armGroup: THREE.Group, mount: THREE.Group, side: -1 | 1) => {
      armGroup.position.set(side * 0.34, -0.26, -0.5);
      armGroup.rotation.set(0.22, side * -0.15, side * -0.08);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.36), sleeveMat);
      sleeve.position.set(0, -0.02, 0.08);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.12), skinMat);
      hand.position.set(0, 0, -0.1);
      mount.position.set(0, 0.04, -0.16);
      mount.scale.setScalar(0.42);
      armGroup.add(sleeve, hand, mount);
      this.fppHandsGroup.add(armGroup);
    };

    buildFppLimb(this.fppLeftArm, this.fppLeftMount, -1);
    buildFppLimb(this.fppRightArm, this.fppRightMount, 1);
    this.camera.add(this.fppHandsGroup);
  }

  private getEquippedSwordItemId(): ItemId | null {
    const eq = this.state.equippedWeapon;
    if (eq === 'ironGreatsword' || eq === 'runeblade' || eq === 'dragonblade') {
      if ((this.state.itemCounts[eq] ?? 0) > 0) return eq;
    }
    return 'weapon';
  }

  private isSwordItem(itemId: ItemId | null): boolean {
    if (!itemId) return false;
    return (
      itemId === 'weapon' ||
      itemId === 'ironGreatsword' ||
      itemId === 'runeblade' ||
      itemId === 'dragonblade'
    );
  }

  public syncHeroDualHandMeshes(): void {
    const mainItem = this.getMainHandItem();
    const offItem = this.state.offHandItem;
    const backSwordItem = this.getEquippedSwordItemId();
    const rightKey = `${this.state.hero}:${mainItem ?? 'none'}`;
    const leftKey = `${this.state.hero}:${offItem ?? 'none'}`;
    const backKey = `${this.state.hero}:${backSwordItem ?? 'none'}`;

    const replaceMountChild = (mount: THREE.Group, itemId: ItemId | null) => {
      for (let i = mount.children.length - 1; i >= 0; i--) {
        const ch = mount.children[i];
        if (ch.name === 'swordHandSocket') continue;
        mount.remove(ch);
        disposeObjectTree(ch);
      }
      const mesh = createHeldItemMesh(itemId, this.state.hero);
      if (mesh) mount.add(mesh);
    };

    if (rightKey !== this.lastRightVisualKey) {
      this.lastRightVisualKey = rightKey;
      if (this.mokshRig) {
        const rightToolItem = this.isSwordItem(mainItem) ? null : mainItem;
        replaceMountChild(this.mokshRig.rightHandMount, rightToolItem);
        if (this.mokshRig.swordHandSocket && !this.mokshRig.swordHandSocket.parent) {
          this.mokshRig.rightHandMount.add(this.mokshRig.swordHandSocket);
        }
      }
      replaceMountChild(this.fppRightMount, mainItem);
    }
    if (leftKey !== this.lastLeftVisualKey) {
      this.lastLeftVisualKey = leftKey;
      if (this.mokshRig) replaceMountChild(this.mokshRig.leftHandMount, offItem);
      replaceMountChild(this.fppLeftMount, offItem);
    }
    if (backKey !== this.lastBackVisualKey) {
      this.lastBackVisualKey = backKey;
      if (this.mokshSwordMesh) {
        this.mokshSwordMesh.parent?.remove(this.mokshSwordMesh);
        disposeObjectTree(this.mokshSwordMesh);
        this.mokshSwordMesh = null;
      }
      const nextSword = createHeldItemMesh(backSwordItem, this.state.hero);
      if (nextSword && this.mokshRig) {
        this.mokshSwordMesh = nextSword;
        const backAnchor = this.mokshRig.backWeaponAlign ?? this.mokshRig.swordBackSocket;
        if (backAnchor) {
          backAnchor.add(nextSword);
          this.mokshSwordSocket = 'back';
        }
      }
    }
  }

  public getMainHandItem(): ItemId {
    return this.hotbarSlotsItemAt(this.state.selectedHotbarIndex);
  }

  private hotbarSlotsItemAt(idx: number): ItemId {
    return this.state.hotbarSlots[idx] ?? 'starterPickaxe';
  }

  public selectHotbarSlot(index: number): void {
    const clamped = Math.max(0, Math.min(8, Math.floor(index)));
    if (this.state.selectedHotbarIndex === clamped) return;
    this.state.selectedHotbarIndex = clamped;
    const itemId = this.getMainHandItem();
    if (itemId === 'ironGreatsword' || itemId === 'runeblade' || itemId === 'dragonblade') {
      if (this.state.itemCounts[itemId] > 0) this.state.equippedWeapon = itemId;
    } else if (itemId === 'weapon') {
      this.state.equippedWeapon = 'default';
    } else if (itemId === 'ironPickaxe' || itemId === 'mythrilPickaxe' || itemId === 'starterPickaxe') {
      if (itemId === 'starterPickaxe' || this.state.itemCounts[itemId] > 0) {
        this.state.equippedPickaxe = itemId;
      }
    }
    gameAudio.playUiClick();
    this.syncHeroDualHandMeshes();
    this.emitHud();
    this.saveProgress();
  }

  public cycleHotbarSlot(delta: number): void {
    const next = (this.state.selectedHotbarIndex + delta + 9) % 9;
    this.selectHotbarSlot(next);
  }

  public swapHands(): void {
    const mainItem = this.getMainHandItem();
    const prevOff = this.state.offHandItem;
    if (prevOff) {
      this.state.hotbarSlots[this.state.selectedHotbarIndex] = prevOff;
      this.state.offHandItem = mainItem;
    } else {
      this.state.offHandItem = mainItem;
    }
    gameAudio.playUiClick();
    this.syncHeroDualHandMeshes();
    this.callbacks.onToast(
      `Swapped Hands — Main: ${this.getItemDisplayName(this.getMainHandItem())} | Off-Hand: ${
        this.state.offHandItem ? this.getItemDisplayName(this.state.offHandItem) : 'Empty'
      }`,
    );
    this.emitHud();
    this.saveProgress();
  }

  public setHotbarSlotItem(slotIndex: number, itemId: ItemId): void {
    const clamped = Math.max(0, Math.min(8, Math.floor(slotIndex)));
    this.state.hotbarSlots[clamped] = itemId;
    this.state.selectedHotbarIndex = clamped;
    gameAudio.playUiClick();
    this.syncHeroDualHandMeshes();
    this.callbacks.onToast(`Assigned ${this.getItemDisplayName(itemId)} to Hotbar Slot ${clamped + 1}`);
    this.emitHud();
    this.saveProgress();
  }

  public setOffHandItem(itemId: ItemId | null): void {
    this.state.offHandItem = itemId;
    gameAudio.playUiClick();
    this.syncHeroDualHandMeshes();
    this.callbacks.onToast(
      itemId ? `Equipped ${this.getItemDisplayName(itemId)} in Left Off-Hand` : 'Cleared Off-Hand',
    );
    this.emitHud();
    this.saveProgress();
  }

  private getItemDisplayName(itemId: ItemId): string {
    return getItemDisplayName(itemId, this.state.hero);
  }

  private clearRealmExcavations(): void {
    while (this.realmExcavationGroup.children.length > 0) {
      const ch = this.realmExcavationGroup.children[0];
      this.realmExcavationGroup.remove(ch);
      disposeObjectTree(ch);
    }
    this.clearVoxelGroup(this.realmVoxelGroup);
    this.realmFloorMesh = null;
  }

  private bindRealmFloor(group: THREE.Group, offsetX: number, offsetZ: number): void {
    this.clearRealmExcavations();
    const mesh = group.getObjectByName('realmFloor') as THREE.Mesh | undefined;
    if (mesh && mesh.geometry) {
      const geo = mesh.geometry as THREE.BufferGeometry;
      const pos = geo.attributes.position;
      const baseY = new Float32Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        baseY[i] = pos.getY(i);
      }
      this.realmFloorMesh = { geo, offsetX, offsetZ, baseY };
      this.rebuildRealmExcavations();
    }
    this.rebuildExposedVoxelMeshes(true);
  }

  private collectRemovedColumnsInBounds(
    realmKey: string,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
  ): Set<string> {
    const cols = new Set<string>();
    if (this.removedBlocks.size === 0) return cols;
    const prefix = `${realmKey}:`;
    for (const key of this.removedBlocks) {
      if (!key.startsWith(prefix)) continue;
      const parsed = parseVoxelKey(key);
      if (!parsed) continue;
      if (parsed.bx < minX || parsed.bx > maxX || parsed.bz < minZ || parsed.bz > maxZ) continue;
      cols.add(`${parsed.bx},${parsed.bz}`);
    }
    return cols;
  }

  private rebuildRealmExcavations(): void {
    const realmKey = this.getCurrentRealmKey();
    if (this.realmFloorMesh) {
      const { geo, offsetX, offsetZ, baseY } = this.realmFloorMesh;
      const pos = geo.attributes.position;
      const colCache = new Map<string, ColumnTerrainInfo>();
      const openPitCache = new Map<string, number>();
      for (let i = 0; i < pos.count; i++) {
        const wx = pos.getX(i) + offsetX;
        const wz = pos.getZ(i) + offsetZ;
        pos.setY(i, baseY[i] - this.getExcavationMetersAt(realmKey, wx, wz, { knownBaseY: baseY[i], colCache, openPitCache }));
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }
    this.voxelDirty = true;
    this.rebuildExposedVoxelMeshes(true);
  }

  private applyPlazaExcavations(): void {
    if (!this.plazaPadMesh) return;
    const { geo, baseY } = this.plazaPadMesh;
    const pos = geo.attributes.position;
    const half = 42;
    const removedCols = this.collectRemovedColumnsInBounds('world', -half, half, -half, half);
    const chunkNearCave = isNearWorldCaveAnchor(0, 0, half + 16);
    const colCache = new Map<string, ColumnTerrainInfo>();
    const openPitCache = new Map<string, number>();
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      const exc = this.getExcavationMetersAt('world', wx, wz, {
        knownBaseY: baseY[i],
        colCache,
        openPitCache,
        removedCols,
        chunkNearCave,
      });
      pos.setY(i, exc > 0.05 ? baseY[i] - exc - 0.18 : baseY[i]);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  private applyChunkExcavations(chunkKey: string): void {
    const entry = this.chunkGroundMeshes.get(chunkKey);
    if (!entry) return;
    const { geo, centerX, centerZ, baseY, baseColors } = entry;
    const pos = geo.attributes.position;
    const colorAttr = geo.attributes.color as THREE.BufferAttribute;
    const half = CHUNK_SIZE * 0.5 + 4;
    const removedCols = this.collectRemovedColumnsInBounds(
      'world',
      centerX - half,
      centerX + half,
      centerZ - half,
      centerZ + half,
    );
    const chunkNearCave = isNearWorldCaveAnchor(centerX, centerZ, CHUNK_SIZE * 0.5 + 16);
    const colCache = new Map<string, ColumnTerrainInfo>();
    const openPitCache = new Map<string, number>();
    const opts = { colCache, openPitCache, removedCols, chunkNearCave, knownBaseY: 0 };
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + centerX;
      const wz = pos.getZ(i) + centerZ;
      opts.knownBaseY = baseY[i];
      const exc = this.getExcavationMetersAt('world', wx, wz, opts);
      pos.setY(i, baseY[i] - exc);
      if (exc > 0.05) {
        const layers = Math.max(1, Math.round(exc / BLOCK_LAYER_HEIGHT));
        const baseTopBy = computeSurfaceTopBlockY(baseY[i]);
        const exposedBy = Math.max(BEDROCK_Y, baseTopBy - layers);
        const tintHex = exposedBy <= BEDROCK_Y ? 0x1c1917 : layers <= 2 ? 0x6f4e37 : 0x57534e;
        _tempColor.setHex(tintHex);
        colorAttr.setXYZ(i, _tempColor.r, _tempColor.g, _tempColor.b);
      } else {
        colorAttr.setXYZ(i, baseColors[i * 3], baseColors[i * 3 + 1], baseColors[i * 3 + 2]);
      }
    }
    pos.needsUpdate = true;
    colorAttr.needsUpdate = true;
    geo.computeVertexNormals();
    if (chunkKey === '0,0' || (Math.abs(centerX) <= 64 && Math.abs(centerZ) <= 64)) {
      this.applyPlazaExcavations();
    }
  }

  private refreshWorldExcavationAt(bx: number, bz: number): void {
    // Only rebuild the edited chunk (plus neighbor chunk ONLY when block touches a chunk boundary)
    const dirtyKeys = getDirtyVoxelChunksForBlock(bx, bz, CHUNK_SIZE, 4);
    for (let i = 0; i < dirtyKeys.length; i++) {
      const chunkKey = dirtyKeys[i];
      if (this.chunkGroundMeshes.has(chunkKey)) {
        this.applyChunkExcavations(chunkKey);
      }
      this.dirtyVoxelChunks.add(chunkKey);
    }
    this.voxelDirty = true;
    this.rebuildExposedVoxelMeshes(true);
  }

  private isPointInsideBuildingAabb(px: number, pz: number, pad = 0.55): boolean {
    for (let i = 0; i < this.overworldColliders.length; i++) {
      const c = this.overworldColliders[i];
      if (c.kind !== 'aabb' || c.hw < 1.5 || c.hd < 1.5) continue;
      const dx = px - c.x;
      const dz = pz - c.z;
      if (Math.abs(dx) > c.hw + c.hd + pad + 1 || Math.abs(dz) > c.hw + c.hd + pad + 1) continue;
      const yaw = c.yaw || 0;
      const cosY = Math.cos(-yaw);
      const sinY = Math.sin(-yaw);
      const lx = dx * cosY - dz * sinY;
      const lz = dx * sinY + dz * cosY;
      if (Math.abs(lx) <= c.hw + pad && Math.abs(lz) <= c.hd + pad) {
        return true;
      }
    }
    return false;
  }

  private computeSafeTppCameraPos(
    targetLookX: number,
    targetLookY: number,
    targetLookZ: number,
    baseCamDist: number,
    py: number,
  ): { camX: number; camY: number; camZ: number } {
    const sideSign = this.cameraMode === 'front' ? -1 : 1;
    const dirX = Math.sin(this.camYaw) * Math.cos(this.camPitch) * sideSign;
    const dirZ = Math.cos(this.camYaw) * Math.cos(this.camPitch) * sideSign;
    let safeDist = baseCamDist;
    if (this.locationMode === 'world' && baseCamDist > 3.0) {
      const steps = 6;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const probeD = baseCamDist * t;
        const px = targetLookX + dirX * probeD;
        const pz = targetLookZ + dirZ * probeD;
        if (this.isPointInsideBuildingAabb(px, pz, 0.55)) {
          safeDist = Math.max(2.6, baseCamDist * ((s - 1) / steps) - 0.35);
          break;
        }
      }
    }
    const camX = targetLookX + dirX * safeDist;
    const camZ = targetLookZ + dirZ * safeDist;
    const camStance = getStandingAndCeilingAt(this.getVoxelQueryContext(), camX, camZ, py, 0.65);
    let minCamY = camStance.floorY + 0.25;
    if (camStance.ceilingY === null && this.locationMode === 'world') {
      const midX = (targetLookX + camX) * 0.52;
      const midZ = (targetLookZ + camZ) * 0.52;
      const peakSlope = Math.max(
        this.fastGroundY(camX + 1.25, camZ, 0),
        this.fastGroundY(camX - 1.25, camZ, 0),
        this.fastGroundY(camX, camZ + 1.25, 0),
        this.fastGroundY(camX, camZ - 1.25, 0),
        this.fastGroundY(midX, midZ, 0),
      );
      minCamY = Math.max(minCamY, peakSlope + 0.95);
    }
    let camY = Math.max(minCamY, targetLookY + Math.sin(this.camPitch) * safeDist);
    if (camStance.ceilingY !== null) {
      camY = Math.min(camY, camStance.ceilingY - 0.35);
    }
    return { camX, camY, camZ };
  }

  private snapCameraToPlayer(): void {
    const py = this.player.worldY;
    this.camFollowState.smoothedPlayerY = py;
    if (this.cameraMode === 'fpp') {
      const eyeY = py + (this.state.mounted ? 2.25 : 1.66);
      const lookX = this.player.x - Math.sin(this.camYaw) * Math.cos(this.fppPitch) * 12;
      const lookY = eyeY - Math.sin(this.fppPitch) * 12;
      const lookZ = this.player.z - Math.cos(this.camYaw) * Math.cos(this.fppPitch) * 12;
      this.camera.position.set(this.player.x, eyeY, this.player.z);
      this.camera.lookAt(lookX, lookY, lookZ);
      this.camFollowState.initialized = false;
      stepSmoothedCameraFollow(this.camFollowState, this.player.x, eyeY, this.player.z, lookX, lookY, lookZ, 0.016, 1, 1, 1, 1);
      return;
    }
    const stance = getStandingAndCeilingAt(this.getVoxelQueryContext(), this.player.x, this.player.z, py, 0.02);
    const inTunnel = stance.ceilingY !== null;
    const activeVessel = this.activeVesselId ? this.vessels.find((v) => v.id === this.activeVesselId) : null;
    const vClass: VesselClass = activeVessel
      ? activeVessel.vesselClass ?? (activeVessel.kind === 'ship' ? 'sloop' : 'skiff')
      : 'skiff';
    const boatCam = activeVessel
      ? computeBoatCameraTarget(vClass, activeVessel.speed, this.activeSteerInput)
      : null;
    const camDist = inTunnel
      ? 4.6
      : this.locationMode === 'interior'
        ? 6.2
        : boatCam
          ? boatCam.camDist
          : this.state.mounted
            ? 11.2
            : 8.6;
    const lookY = py + (boatCam ? boatCam.lookHeight : 1.85);
    const rawCam = this.computeSafeTppCameraPos(this.player.x, lookY, this.player.z, camDist, py);
    const camX = rawCam.camX;
    const camY = activeVessel ? Math.max(rawCam.camY, WATER_LEVEL + 1.35) : rawCam.camY;
    const camZ = rawCam.camZ;
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(this.player.x, lookY, this.player.z);
    this.camera.rotation.z = activeVessel ? this.cameraHorizonRoll : 0;
    this.camFollowState.initialized = false;
    stepSmoothedCameraFollow(this.camFollowState, camX, camY, camZ, this.player.x, lookY, this.player.z, 0.016, 1, 1, 1, 1);
  }

  private renderImmediateFrame(): void {
    if (this.disposed || this.contextLost || !this.renderer) return;
    const playerY = this.player.worldY;
    const activeRig = this.mokshRig;
    if (activeRig) {
      activeRig.root.position.set(this.player.x, playerY, this.player.z);
      activeRig.root.rotation.y = this.player.yaw;
    }
    this.renderWithOriginAndShake();
  }

  private mapVoxelKindToSurface(kind: TerrainBlockKind): TerrainSurface {
    if (kind === 'wood') return 'wood';
    if (kind === 'sand') return 'sand';
    if (kind === 'mud' || kind === 'clay') return 'mud';
    if (kind === 'dirt') return 'dirt';
    if (kind === 'grass') return 'grass';
    if (kind === 'crystal') return 'obsidian';
    return 'stone';
  }

  private sampleSurfaceAtPlayer(): TerrainSurface {
    if (this.locationMode === 'interior') {
      return this.activeInterior?.kind === 'forge' ||
        this.activeInterior?.kind === 'shrine' ||
        this.activeInterior?.kind === 'hall' ||
        this.activeInterior?.kind === 'elder'
        ? 'stone'
        : 'wood';
    }
    if (
      this.locationMode === 'world' &&
      (isOnBridge(this.player.x, this.player.z, this.worldSeed) ||
        this.isOnPlacedBridge(this.player.x, this.player.z) ||
        this.getHarborDeckY(this.player.x, this.player.z) !== null)
    ) {
      return 'wood';
    }
    if (this.placedBlocks.size > 0) {
      const gbx = snapToBlockGrid(this.player.x);
      const gbz = snapToBlockGrid(this.player.z);
      const info = this.getColumnInfo(gbx, gbz);
      const footBy = worldYToBlockY(this.player.worldY - 0.12, info.baseSurfaceY, info.surfaceTopBy);
      const ctx = this.getVoxelQueryContext();
      const placedKey = voxelKey(ctx.realmKey, gbx, footBy, gbz);
      const placedKind = this.placedBlocks.get(placedKey);
      if (placedKind) {
        return this.mapVoxelKindToSurface(placedKind);
      }
      const underKind = getBlockKindAt(ctx, gbx, footBy - 1, gbz, info);
      if (this.placedBlocks.has(voxelKey(ctx.realmKey, gbx, footBy - 1, gbz)) && underKind !== 'air') {
        return this.mapVoxelKindToSurface(underKind);
      }
    }
    if (this.locationMode === 'dungeon' || this.locationMode === 'cave') {
      return 'stone';
    }
    const waterDepth = getWaterDepthMeters(this.player.x, this.player.z, this.worldSeed);
    const waterFactor = getWaterFactor(this.player.x, this.player.z, this.worldSeed);
    if (waterDepth > 0.24 || waterFactor > 0.25 || this.player.worldY < WATER_LEVEL - 0.14) {
      return 'water';
    }
    if (waterDepth > 0.03 || waterFactor > 0.17) {
      return 'shallowWater';
    }
    if (getRoadFactor(this.player.x, this.player.z) > 0.3) {
      return 'stone';
    }
    const biome = getBiomeAt(this.player.x, this.player.z, this.worldSeed);
    if (waterFactor > 0.1 && biome !== 'desert' && biome !== 'tundra') {
      return 'mud';
    }
    if (biome === 'desert') return 'sand';
    if (biome === 'tundra') return 'snow';
    if (biome === 'obsidian') return 'obsidian';
    if (biome === 'autumn' || biome === 'forest' || biome === 'cherry_blossom' || biome === 'jungle') {
      return 'leaves';
    }
    if (biome === 'savanna') return 'dirt';
    if (biome === 'highland' && this.player.worldY > 10) return 'stone';
    return 'grass';
  }

  public triggerJump(): void {
    if (this.uiPaused) return;
    if (this.activeVesselId) {
      const av = this.vessels.find((v) => v.id === this.activeVesselId);
      if (av) {
        if (this.vesselStuckTimer > 0.35 || Math.abs(av.speed) < 0.2) {
          const rec = recoverStuckVessel(
            av,
            (wx, wz) => getWaterDepthMeters(wx, wz, this.worldSeed),
            this.isNavigableWater,
            this.isVesselObstacleBlocked,
          );
          av.group.position.set(av.x, av.y, av.z);
          this.vesselStuckTimer = 0;
          if (rec.recovered) {
            this.callbacks.onToast(
              rec.usedHomeBerth
                ? `Re-docked ${av.name} at safe harbor berth.`
                : `Unstuck! Re-centered ${av.name} in clear water.`,
            );
            gameAudio.playUiClick();
            return;
          }
        }
        this.vesselBoostBurstTimer = 0.75;
        gameAudio.playJump(false);
        return;
      }
    }
    if (
      this.locationMode === 'world' &&
      !this.isAnyBridgeAt(this.player.x, this.player.z) &&
      WATER_LEVEL - this.sampleWorldGroundY(this.player.x, this.player.z) > MAX_LAND_WADE_METERS
    ) {
      this.player.grounded = true;
      if (this.player.worldY < WATER_LEVEL + 0.18) {
        this.player.vy = Math.max(this.player.vy, 5.6);
      }
      return;
    }
    queueJumpBuffer(this.jumpAssist);
    if (!this.player.grounded && this.jumpAssist.coyoteTimer <= 0) return;
    stepJumpAssistTimers(this.jumpAssist, false, true, 0);
    const onHorse = this.state.mounted;
    this.player.grounded = false;
    this.player.vy = onHorse ? 10.6 : 9.4;
    gameAudio.playJump(onHorse);
  }

  public toggleSprint(): void {
    this.sprintToggled = !this.sprintToggled;
    gameAudio.playUiClick();
    this.callbacks.onToast(
      this.sprintToggled ? 'Run mode active (hold Shift anytime to sprint)' : 'Walk pace restored',
    );
    this.emitHud();
  }

  private enterDungeon(gate: RuntimeDungeonGate): void {
    // Anchor dungeon gates directly into the continuous underground cave network (no detached pocket teleport)
    this.clearInputs();
    this.state.mounted = false;
    this.locationMode = 'world';
    this.overworldGroup.visible = true;
    this.caveGroup.visible = false;
    this.dungeonGroup.visible = false;
    this.interiorGroup.visible = false;
    const curAnchors = [...getWorldCaveAnchors()];
    if (!curAnchors.some((a) => Math.abs(a.x - gate.x) < 4 && Math.abs(a.z - gate.z) < 4)) {
      curAnchors.push({ x: gate.x, z: gate.z, yaw: 0 });
      setWorldCaveAnchors(curAnchors);
      const gateChunk = this.getChunkCoords(gate.x, gate.z);
      this.applyChunkExcavations(`${gateChunk.cx},${gateChunk.cz}`);
    }
    this.player.x = gate.x;
    this.player.z = gate.z - 1.4;
    this.player.yaw = Math.PI;
    this.resetPlayerJump();
    this.voxelDirty = true;
    this.rebuildExposedVoxelMeshes(true);
    this.snapCameraToPlayer();
    const meta = DUNGEON_META[gate.rank];
    gameAudio.playPortal();
    this.callbacks.onToast(`Entering ${meta.title} — descend straight into the connected underground caverns!`);
    this.emitHud();
    this.drawMinimap();
    return;
  }

  private exitDungeon(): void {
    this.clearInputs();
    this.clearRealmExcavations();
    this.activeDungeon = null;
    this.dungeonColliders = [];
    this.dungeonGroup.visible = false;
    if (this.dungeonEntrySource === 'cave' && this.activeCave) {
      this.locationMode = 'cave';
      this.caveGroup.visible = true;
      this.bindRealmFloor(this.activeCave.visual.group, 0, 0);
      this.player.x = this.returnCavePos.x;
      this.player.z = this.returnCavePos.z;
      this.player.yaw = this.returnCavePos.yaw;
      this.resetPlayerJump();
      this.snapCameraToPlayer();
      this.callbacks.onToast(`Emerged back into ${this.activeCave.title}.`);
    } else {
      this.locationMode = 'world';
      this.overworldGroup.visible = true;
      this.player.x = this.returnWorldPos.x;
      this.player.z = this.returnWorldPos.z;
      this.player.yaw = this.returnWorldPos.yaw;
      this.resetPlayerJump();
      this.snapCameraToPlayer();
      this.callbacks.onToast('Emerged from the Dungeon Gate.');
    }
    this.applyAtmosphere(this.state.atmoIndex);
    this.updateWeatherSystem(0.016, true);
    gameAudio.playPortal();
    this.updateDynamicAudio(0);
    this.emitHud();
    this.drawMinimap();
    this.renderImmediateFrame();
  }

  public cycleMinimapZoom(): void {
    this.minimapZoomIndex = (this.minimapZoomIndex + 1) % NorthWallEngine.MINIMAP_SCALES.length;
    gameAudio.playUiClick();
    this.emitHud();
    this.drawMinimap();
  }

  public switchHero(): void {
    this.state.hero = 'moksh';
    this.mokshRig.root.visible = this.cameraMode !== 'fpp';
    gameAudio.playUiClick();
    this.callbacks.onToast('Moksh is the main hero — press H for Warhorse.');
    this.clearLookAndPointerState();
    this.postLandGraceTimer = Math.max(this.postLandGraceTimer, DEFAULT_POST_LAND_GRACE_SEC);
    this.syncHeroDualHandMeshes();
    this.emitHud();
    this.saveProgress();
  }

  public toggleHorse(): void {
    if (this.activeVesselId) {
      this.callbacks.onToast('Disembark from your vessel first before summoning the warhorse.');
      return;
    }
    if (this.locationMode !== 'world') {
      this.callbacks.onToast('Warhorse cannot enter buildings, caves, or dungeon gates.');
      return;
    }
    if (this.state.mounted) {
      this.state.mounted = false;
      this.clearCombatTransientFlags();
      this.clearLookAndPointerState();
      this.postLandGraceTimer = Math.max(this.postLandGraceTimer, DEFAULT_POST_LAND_GRACE_SEC);
      this.horseEntity.x = this.player.x - Math.cos(this.player.yaw) * 2.2;
      this.horseEntity.z = this.player.z + Math.sin(this.player.yaw) * 2.2;
      this.horseEntity.yaw = this.player.yaw;
      this.horseEntity.whistlingToPlayer = false;
      this.callbacks.onToast('Moksh dismounted beside his warhorse.');
    } else {
      const d = Math.hypot(this.player.x - this.horseEntity.x, this.player.z - this.horseEntity.z);
      if (d <= 5.5) {
        this.state.mounted = true;
        this.activeCarriageId = null;
        this.clearCombatTransientFlags();
        this.clearLookAndPointerState();
        this.postLandGraceTimer = Math.max(this.postLandGraceTimer, DEFAULT_POST_LAND_GRACE_SEC);
        this.horseEntity.whistlingToPlayer = false;
        gameAudio.playWhistle();
        this.callbacks.onToast('Mounted Warhorse. Ride across the highlands.');
      } else {
        if (d > 65) {
          const near = resolveWhistleSpawnPoint(this.player.x, this.player.z, this.player.yaw);
          if (getWaterDepthMeters(near.x, near.z, this.worldSeed) <= 0.6) {
            this.horseEntity.x = near.x;
            this.horseEntity.z = near.z;
            this.horseEntity.yaw = Math.atan2(this.player.x - near.x, this.player.z - near.z);
          }
        }
        this.horseEntity.whistlingToPlayer = true;
        gameAudio.playWhistle();
        this.callbacks.onToast('Moksh whistles — your warhorse is galloping toward you.');
      }
    }
    this.emitHud();
  }

  public useTonic(): void {
    if (this.state.itemCounts.tonic <= 0) {
      this.callbacks.onToast('No Crimson Tonics remaining.');
      return;
    }
    if (this.state.hp >= this.state.maxHp) {
      this.callbacks.onToast('Health is already full.');
      return;
    }
    this.state.itemCounts.tonic -= 1;
    this.state.hp = Math.min(this.state.maxHp, this.state.hp + 40);
    gameAudio.playHeal();
    this.callbacks.onToast('Drank Crimson Tonic (+40 HP)');
    this.emitHud();
    this.saveProgress();
  }

  public eatFood(preferred?: ItemId): void {
    const order: ItemId[] = ['cookedMeat', 'bread', 'pumpkin', 'berry', 'rawMeat'];
    let chosen: ItemId | undefined = preferred && this.state.itemCounts[preferred] > 0 ? preferred : undefined;
    if (!chosen) {
      chosen = order.find((id) => this.state.itemCounts[id] > 0);
    }
    if (!chosen) {
      this.callbacks.onToast('No food in bag — hunt beasts, gather berries, or bake bread!');
      return;
    }
    if (this.state.hunger >= this.state.maxHunger && this.state.hp >= this.state.maxHp) {
      this.callbacks.onToast('Both Hunger and Health are already full.');
      return;
    }
    const bonuses = this.getSkillBonuses();
    this.state.itemCounts[chosen] -= 1;
    let baseHungerGain = 15;
    let baseHpGain = 10;
    let label = 'Wild Berries';
    if (chosen === 'cookedMeat') {
      baseHungerGain = 45;
      baseHpGain = 28;
      label = 'Roasted Prime Steak';
    } else if (chosen === 'bread') {
      baseHungerGain = 35;
      baseHpGain = 14;
      label = 'Warm Hearth Bread';
    } else if (chosen === 'pumpkin') {
      baseHungerGain = 25;
      baseHpGain = 18;
      label = 'Farm Pumpkin';
    } else if (chosen === 'rawMeat') {
      baseHungerGain = 18;
      baseHpGain = 4;
      label = 'Raw Meat (cook at campfire for +45 Hunger!)';
    }
    const hungerGain = Math.round(baseHungerGain * bonuses.foodMultiplier);
    const hpGain = Math.round(baseHpGain * bonuses.foodMultiplier);
    this.state.hunger = Math.min(this.state.maxHunger, this.state.hunger + hungerGain);
    this.state.hp = Math.min(this.state.maxHp, this.state.hp + hpGain);
    gameAudio.playEat();
    this.callbacks.onToast(`Ate ${label} (+${hungerGain} Hunger, +${hpGain} HP)`);
    this.emitHud();
    this.saveProgress();
  }

  private getSkillBonuses() {
    return computeSkillBonuses(
      this.state.skillRanks,
      this.state.hiddenSkillUnlocked,
      this.state.skillAwakenings,
    );
  }

  private recalculateVitals(healDelta = false): void {
    const prevMaxHp = this.state.maxHp;
    const nextMaxHp = computeMaxHp({
      level: this.state.level,
      itemCounts: this.state.itemCounts,
      skillRanks: this.state.skillRanks,
      skillAwakenings: this.state.skillAwakenings,
      hiddenSkillUnlocked: this.state.hiddenSkillUnlocked,
    });
    const nextMaxHunger = computeMaxHunger(this.state.level);
    this.state.maxHp = nextMaxHp;
    this.state.maxHunger = nextMaxHunger;
    if (healDelta && nextMaxHp > prevMaxHp) {
      this.state.hp = Math.min(nextMaxHp, this.state.hp + (nextMaxHp - prevMaxHp));
    } else {
      this.state.hp = Math.min(nextMaxHp, this.state.hp);
    }
    this.state.hunger = Math.min(nextMaxHunger, this.state.hunger);
  }

  private getFxOrigin(): { x: number; y: number; z: number } {
    if (this.cameraMode === 'fpp') {
      return {
        x: this.player.x - Math.sin(this.camYaw) * 2.3,
        y: this.player.worldY + 0.35,
        z: this.player.z - Math.cos(this.camYaw) * 2.3,
      };
    }
    return {
      x: this.player.x,
      y: this.player.worldY,
      z: this.player.z,
    };
  }

  private recordFxTag(tag: string): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.lastFx = tag;
    }
  }

  private unlockHiddenSkill(sourceReason: string): void {
    if (this.state.hiddenSkillUnlocked) return;
    this.state.hiddenSkillUnlocked = true;
    const o = this.getFxOrigin();
    this.visualFx.spawnAwakeningBurst(o.x, o.y, o.z, 'hidden', 'SECRET SKILL AWAKENED!', 'Sovereign Abyssal Wrath');
    this.recordFxTag('awakening:hidden');
    this.callbacks.onToast(
      ` Secret Skill Awakened (${sourceReason}): Sovereign Abyssal Wrath! Open Skills (K).`,
    );
  }

  private ensureStartingSkillRolled(): { skillId: SkillId; name: string; tier: RollableSkillTier } | null {
    if (this.state.startingSkillId) return null;
    const rolled = rollRandomStartingSkill();
    this.state.startingSkillId = rolled.skillId;
    if (!this.state.selectedActiveSkillId) {
      this.state.selectedActiveSkillId = rolled.skillId;
    }
    const prevRank = Math.max(0, this.state.skillRanks[rolled.skillId] ?? 0);
    this.state.skillRanks = { ...this.state.skillRanks, [rolled.skillId]: Math.max(1, prevRank) };
    this.recalculateVitals(false);
    this.state.hp = this.state.maxHp;
    return { skillId: rolled.skillId, name: rolled.name, tier: rolled.tier };
  }

  private ensureMilestoneOffersQueued(): void {
    for (const mLv of MILESTONE_SKILL_LEVELS) {
      if (
        this.state.level >= mLv &&
        !this.state.claimedMilestoneLevels.includes(mLv) &&
        !this.state.pendingMilestoneOffers.some((o) => o.milestoneLevel === mLv)
      ) {
        const offer = generateMilestoneSkillOffer({
          milestoneLevel: mLv,
          skillRanks: this.state.skillRanks,
          skillAwakenings: this.state.skillAwakenings,
        });
        this.state.pendingMilestoneOffers = [...this.state.pendingMilestoneOffers, offer];
      }
    }
  }

  private addHardWorkEffort(effort: number): void {
    if (effort <= 0) return;
    const outcome = applyHardWorkEffort({
      currentProgress: this.state.hardWorkProgress,
      effort,
      skillRanks: this.state.skillRanks,
      skillAwakenings: this.state.skillAwakenings,
    });
    this.state.hardWorkProgress = outcome.nextProgress;
    if (outcome.gainedSkills.length > 0 || outcome.bonusSp > 0) {
      this.state.skillRanks = outcome.nextSkillRanks;
      this.state.skillAwakenings = outcome.nextSkillAwakenings;
      this.state.skillPoints += outcome.bonusSp;
      this.state.hardWorkSkillsEarned += outcome.gainedSkills.length;
      this.recalculateVitals(true);
      gameAudio.playHeal();
      if (outcome.gainedSkills.length > 0) {
        const last = outcome.gainedSkills[outcome.gainedSkills.length - 1];
        const stageText =
          last.awakenedStage !== undefined
            ? getAwakeningLabel(last.awakenedStage)
            : `Skill Lv. ${last.newRank}`;
        const o = this.getFxOrigin();
        this.visualFx.spawnAwakeningBurst(o.x, o.y, o.z, last.tier, `${last.name.toUpperCase()}!`, stageText);
        this.recordFxTag(`hardWork:${last.skillId}`);
        this.callbacks.onToast(
          `Hard Work Mastery! Gained [${getSkillTierLabel(last.tier)}] ${last.name} (${stageText})!`,
        );
      } else if (outcome.bonusSp > 0) {
        this.callbacks.onToast(`Hard Work Mastery! Earned +${outcome.bonusSp} Skill Point!`);
      }
    }
  }

  private grantSkillFromBookDiscovery(bookTitle: string, preferredTier?: RollableSkillTier): string {
    const grant = grantRandomSkillForSource({
      source: 'book',
      preferredTier,
      skillRanks: this.state.skillRanks,
      skillAwakenings: this.state.skillAwakenings,
    });
    if (grant.awakening) {
      this.state.skillRanks = {
        ...this.state.skillRanks,
        [grant.awakening.skillId]: grant.awakening.newRank,
      };
      if (!this.state.selectedActiveSkillId) {
        this.state.selectedActiveSkillId = grant.awakening.skillId;
      }
      if (grant.awakening.awakenedStage !== undefined) {
        this.state.skillAwakenings = {
          ...this.state.skillAwakenings,
          [grant.awakening.skillId]: grant.awakening.awakenedStage,
        };
      }
      this.recalculateVitals(true);
      gameAudio.playHeal();
      const progressText =
        grant.awakening.awakenedStage !== undefined
          ? getAwakeningLabel(grant.awakening.awakenedStage)
          : `Skill Lv. ${grant.awakening.newRank}`;
      const o = this.getFxOrigin();
      this.visualFx.spawnAwakeningBurst(
        o.x,
        o.y,
        o.z,
        grant.awakening.tier,
        `${grant.awakening.name.toUpperCase()}!`,
        progressText,
      );
      this.recordFxTag(`book:${grant.awakening.skillId}`);
      return `[${getSkillTierLabel(grant.awakening.tier)}] ${grant.awakening.name} (${progressText}) from ${bookTitle}`;
    }
    this.state.skillPoints += grant.fallbackSp;
    return `+${grant.fallbackSp} Skill Point from ${bookTitle}`;
  }

  private awardXp(amount: number): void {
    if (amount <= 0) return;
    const outcome = applyExperienceGain(this.state.level, this.state.xp, amount);
    this.state.level = outcome.level;
    this.state.xp = outcome.xp;
    if (outcome.levelsGained > 0) {
      this.state.skillPoints += outcome.skillPointsGained;
      this.state.coins += outcome.coinsGained;
      this.state.itemCounts.tonic += outcome.tonicsGained;
      this.state.itemCounts.elixir += outcome.elixirsGained;
      this.recalculateVitals(false);
      this.state.hp = this.state.maxHp;
      this.state.hunger = Math.min(this.state.maxHunger, this.state.hunger + 15);
      if (this.state.level >= 3) {
        this.unlockHiddenSkill('Reaching Level 3');
      }
      this.ensureMilestoneOffersQueued();
      const latest = outcome.rewards[outcome.rewards.length - 1];
      const extras: string[] = [`+${outcome.coinsGained} Coins`];
      if (outcome.tonicsGained > 0) extras.push(`+${outcome.tonicsGained} Tonic`);
      if (outcome.elixirsGained > 0) extras.push(`+${outcome.elixirsGained} Elixir`);
      gameAudio.playHeal();
      const o = this.getFxOrigin();
      this.visualFx.spawnAwakeningBurst(
        o.x,
        o.y,
        o.z,
        outcome.crossedMilestones.length > 0 ? 'god' : 'legendary',
        outcome.crossedMilestones.length > 0
          ? `MILESTONE LV. ${outcome.crossedMilestones[outcome.crossedMilestones.length - 1]}!`
          : `LEVEL UP! LV. ${outcome.level}`,
      );
      this.recordFxTag(`levelUp:${outcome.level}`);
      this.callbacks.onToast(
        outcome.crossedMilestones.length > 0
          ? `MILESTONE LV. ${outcome.crossedMilestones[outcome.crossedMilestones.length - 1]}! Choose 1 of 3 Awakening Skills!`
          : `LEVEL UP! Lv. ${outcome.level} — ${latest.powerTitle} (${extras.join(', ')})`,
      );
    }
  }

  public equipActiveSkill(skillId: SkillId): void {
    const spec = getCastableSkillById(skillId, {
      level: this.state.level,
      skillRanks: this.state.skillRanks,
      skillAwakenings: this.state.skillAwakenings,
      hiddenSkillUnlocked: this.state.hiddenSkillUnlocked,
    });
    if (!spec) {
      this.callbacks.onToast('Earn this skill first via Hard Work, Skill Books, or Lv. 10/50/100!');
      return;
    }
    this.state.selectedActiveSkillId = skillId;
    gameAudio.playUiClick();
    this.callbacks.onToast(`Active Skill set to [${getSkillTierLabel(spec.tier)}] ${spec.castName} (U)!`);
    this.emitHud();
    this.saveProgress();
  }

  public usePlayerSkill(skillId: SkillId): void {
    const spec = getCastableSkillById(skillId, {
      level: this.state.level,
      skillRanks: this.state.skillRanks,
      skillAwakenings: this.state.skillAwakenings,
      hiddenSkillUnlocked: this.state.hiddenSkillUnlocked,
    });
    if (!spec) {
      this.callbacks.onToast('Earn this skill first before using it!');
      return;
    }
    this.state.selectedActiveSkillId = skillId;
    this.executeSkillCast(spec);
  }

  public awakenPlayerSkill(skillId: SkillId): void {
    const res = attemptAwakenSkill({
      skillId,
      skillPoints: this.state.skillPoints,
      skillRanks: this.state.skillRanks,
      skillAwakenings: this.state.skillAwakenings,
      hiddenSkillUnlocked: this.state.hiddenSkillUnlocked,
    });
    if (!res.ok) {
      this.callbacks.onToast(res.reason);
      return;
    }
    this.state.skillPoints = res.nextSkillPoints;
    this.state.skillAwakenings = { ...this.state.skillAwakenings, [skillId]: res.nextAwakening };
    this.recalculateVitals(true);
    gameAudio.playHeal();
    const o = this.getFxOrigin();
    const awakenTitle = `${getAwakeningLabel(res.nextAwakening).toUpperCase()}!`;
    this.visualFx.spawnAwakeningBurst(
      o.x,
      o.y,
      o.z,
      res.tier,
      `${awakenTitle} ${res.skillName.toUpperCase()}`,
      `+${res.nextAwakening * 35}% POWER`,
    );
    this.recordFxTag(`awaken:${skillId}:${res.nextAwakening}`);
    this.callbacks.onToast(
      `Skill Awakened! ${res.skillName} reached ${getAwakeningLabel(res.nextAwakening)} (+${res.nextAwakening * 35}% Power)!`,
    );
    this.emitHud();
    this.saveProgress();
  }

  public chooseMilestoneSkill(skillId: SkillId): void {
    const currentOffer = this.state.pendingMilestoneOffers[0];
    if (!currentOffer) return;
    const applied = applyMilestoneOfferChoice({
      offer: currentOffer,
      chosenSkillId: skillId,
      skillRanks: this.state.skillRanks,
      skillAwakenings: this.state.skillAwakenings,
      hiddenSkillUnlocked: this.state.hiddenSkillUnlocked,
    });
    if (!applied) return;

    this.state.skillRanks = applied.nextSkillRanks;
    this.state.skillAwakenings = applied.nextSkillAwakenings;
    this.state.hiddenSkillUnlocked = applied.nextHiddenSkillUnlocked;
    this.state.selectedActiveSkillId = skillId;
    if (!this.state.claimedMilestoneLevels.includes(currentOffer.milestoneLevel)) {
      this.state.claimedMilestoneLevels = [
        ...this.state.claimedMilestoneLevels,
        currentOffer.milestoneLevel,
      ];
    }
    this.state.pendingMilestoneOffers = this.state.pendingMilestoneOffers.slice(1);
    this.recalculateVitals(true);
    gameAudio.playHeal();
    const opt = applied.appliedOption;
    const o = this.getFxOrigin();
    const sub = opt.isAwakenChoice ? getAwakeningLabel(opt.nextAwakening) : `SKILL LV. ${opt.nextLevel}`;
    this.visualFx.spawnAwakeningBurst(o.x, o.y, o.z, opt.tier, `${opt.name.toUpperCase()}!`, sub);
    this.recordFxTag(`milestone:${currentOffer.milestoneLevel}:${opt.skillId}`);
    this.callbacks.onToast(
      `Lv. ${currentOffer.milestoneLevel} Draft Claimed: [${getSkillTierLabel(opt.tier)}] ${opt.name} (${
        opt.isAwakenChoice ? getAwakeningLabel(opt.nextAwakening) : `Skill Lv. ${opt.nextLevel}`
      })!`,
    );
    this.emitHud();
    this.saveProgress();
  }

  public castActiveSkill(): void {
    const spec = getBestCastableSkill({
      level: this.state.level,
      skillRanks: this.state.skillRanks,
      skillAwakenings: this.state.skillAwakenings,
      hiddenSkillUnlocked: this.state.hiddenSkillUnlocked,
      preferredSkillId: this.state.selectedActiveSkillId,
    });
    if (!spec) {
      this.callbacks.onToast('Earn a skill via Hard Work, Skill Books, or Lv. 10/50/100 before casting!');
      return;
    }
    this.executeSkillCast(spec);
  }

  private executeSkillCast(spec: NonNullable<ReturnType<typeof getBestCastableSkill>>): void {
    if (this.activeSkillCooldown > 0.05) {
      this.callbacks.onToast(`${spec.castName} recharging (${this.activeSkillCooldown.toFixed(1)}s)`);
      this.emitHud();
      return;
    }

    this.activeSkillCooldown = spec.cooldownSec;
    this.player.attackTimer = 0.36;
    const origin = this.getFxOrigin();
    this.visualFx.spawnSkillCastBurst(origin.x, origin.y, origin.z, spec);
    this.visualFx.spawnWeaponTrail(this.player.x, this.player.worldY, this.player.z, this.player.yaw, {
      comboStep: 2,
      heavy: true,
      scale: 2.55,
      colorHex: spec.isHighTier ? 0xfbbf24 : 0x38bdf8,
    });
    this.recordFxTag(`cast:${spec.skillId}`);
    gameAudio.playSwordClash(spec.isHighTier ? 'crit' : 'heavySlash', { comboStep: 2 });
    gameAudio.playHeal();

    let targetsHit = 0;
    let totalDamageDealt = 0;

    if (this.locationMode === 'dungeon' && this.activeDungeon) {
      this.activeDungeon.monsters.forEach((m) => {
        if (!m.alive) return;
        const dist = Math.hypot(m.x - this.player.x, m.z - this.player.z);
        if (dist <= spec.radius + (m.isBoss ? 1.2 : 0)) {
          targetsHit += 1;
          this.combatHoldTimer = COMBAT_HOLD_SECONDS;
          m.hp -= spec.damage;
          totalDamageDealt += spec.damage;
          m.hitFlash = 0.24;
          this.visualFx.spawnCombatImpact(m.x, 0.4, m.z, spec.damage, {
            isCrit: spec.isHighTier,
            isStorm: spec.skillId === 'stormbreakerMight' || spec.skillId === 'eternalSovereign',
            tier: spec.tier,
          });
          if (spec.isHighTier || m.isBoss) {
            triggerCombatPunch(this.combatFeel, spec.isHighTier ? 0.05 : 0.032, 0.22, -2.2);
          }
          if (m.hp <= 0) {
            m.alive = false;
            m.rig.root.visible = false;
            this.state.coins += m.isBoss ? 35 : 8;
            if (m.isBoss && this.activeDungeon) {
              this.activeDungeon.cleared = true;
              this.activeDungeon.visual.chestGroup.visible = true;
              this.awardXp(140);
              this.addHardWorkEffort(40);
              this.recordBountyKillEvent({ kind: 'dungeon_boss', isBoss: true, enemyName: m.name });
            } else {
              this.state.itemCounts.crystal += 1;
              this.awardXp(35);
              this.addHardWorkEffort(16);
              this.recordBountyKillEvent({ kind: 'dungeon_monster', enemyName: m.name });
            }
          }
        }
      });
    } else if (this.locationMode === 'cave' && this.activeCave) {
      for (const b of this.activeCave.beasts) {
        if (!b.alive) continue;
        if (Math.hypot(b.x - this.player.x, b.z - this.player.z) <= spec.radius) {
          targetsHit += 1;
          this.combatHoldTimer = COMBAT_HOLD_SECONDS;
          b.hp -= spec.damage;
          totalDamageDealt += spec.damage;
          b.hitFlash = 0.24;
          this.visualFx.spawnCombatImpact(b.x, 0.35, b.z, spec.damage, {
            isCrit: spec.isHighTier,
            isStorm: spec.skillId === 'stormbreakerMight',
            tier: spec.tier,
          });
          if (b.hp <= 0) this.handleCaveBeastDefeated(b);
        }
      }
    } else if (this.locationMode === 'world') {
      for (const b of this.bandits) {
        if (!b.alive) continue;
        if (Math.hypot(b.x - this.player.x, b.z - this.player.z) <= spec.radius) {
          targetsHit += 1;
          this.combatHoldTimer = COMBAT_HOLD_SECONDS;
          b.hp -= spec.damage;
          totalDamageDealt += spec.damage;
          b.hitFlash = 0.24;
          this.visualFx.spawnCombatImpact(b.x, this.fastGroundY(b.x, b.z, 0.2), b.z, spec.damage, {
            isCrit: spec.isHighTier,
            isStorm: spec.skillId === 'stormbreakerMight' || spec.skillId === 'eternalSovereign',
            tier: spec.tier,
          });
          if (b.hp <= 0) {
            b.alive = false;
            b.rig.root.visible = false;
            this.state.banditsDefeated += 1;
            this.state.coins += 12;
            this.state.itemCounts.signet += 1;
            this.awardXp(32);
            this.addHardWorkEffort(20);
            this.recordBountyKillEvent({ kind: 'bandit_camp', campId: b.campId, enemyName: b.name });
          }
        }
      }

      for (const a of [...this.worldAnimals, ...this.chunkAnimals]) {
        if (!a.alive) continue;
        const isHostile = a.aggro || a.kind === 'wolf' || a.kind === 'boar';
        if (!isHostile) continue;
        if (Math.hypot(a.x - this.player.x, a.z - this.player.z) <= spec.radius) {
          targetsHit += 1;
          a.hp -= spec.damage;
          totalDamageDealt += spec.damage;
          a.hitFlash = 0.24;
          a.aggro = true;
          this.combatHoldTimer = COMBAT_HOLD_SECONDS;
          const aY = this.fastGroundY(a.x, a.z, 0.2);
          this.visualFx.spawnCombatImpact(a.x, aY, a.z, spec.damage, {
            isCrit: spec.isHighTier,
            tier: spec.tier,
          });
          const aStats = getAnimalStats(a.kind);
          updateEntityHpSprite(a.hpSprite, aStats.label, a.hp, a.maxHp, a.aggro);
          if (a.hp <= 0) {
            this.handleAnimalDefeated(a);
          }
        }
      }
    }

    if (spec.healAmount > 0) {
      const before = this.state.hp;
      this.state.hp = Math.min(this.state.maxHp, this.state.hp + spec.healAmount);
      const gainedHp = Math.max(spec.healAmount, Math.round(this.state.hp - before));
      this.visualFx.spawnHealBurst(origin.x, origin.y + 0.4, origin.z, gainedHp);
    }
    if (spec.skillId === 'foragersFeast' || spec.skillId === 'immortalHearth') {
      this.state.hunger = Math.min(this.state.maxHunger, this.state.hunger + 18);
    } else if (spec.skillId === 'tirelessStride' || spec.skillId === 'fleetFootwork') {
      this.state.hunger = Math.min(this.state.maxHunger, this.state.hunger + 10);
    }

    if (totalDamageDealt > 0) {
      registerComboHit(this.combatFeel);
    }
    this.addHardWorkEffort(targetsHit > 0 ? 14 : 6);
    this.callbacks.onToast(
      `Used [${getSkillTierLabel(spec.tier)}] ${spec.castName}!${
        targetsHit > 0 ? ` Hit ${targetsHit} foe${targetsHit === 1 ? '' : 's'} for ${totalDamageDealt} DMG!` : ''
      }${spec.healAmount > 0 ? ` (+${spec.healAmount} HP)` : ''}`,
    );
    this.emitHud();
    this.saveProgress();
  }

  private getAttackDamage(): number {
    const base = 24;
    const levelBonus = computeLevelAttackBonus(this.state.level);
    const bonuses = this.getSkillBonuses();
    const weaponBonus =
      this.state.equippedWeapon === 'dragonblade'
        ? 24
        : this.state.equippedWeapon === 'runeblade'
          ? 16
          : this.state.equippedWeapon === 'ironGreatsword'
            ? 8
            : 0;
    return clampTotalAttackDamage(base + levelBonus + weaponBonus + bonuses.bonusAttackDamage);
  }

  private handleAnimalDefeated(a: RuntimeAnimal): void {
    a.alive = false;
    a.aggro = false;
    a.respawnTimer = 45;
    a.rig.root.visible = false;
    const meatQty = a.kind === 'cow' || a.kind === 'boar' || a.kind === 'deer' ? 2 : 1;
    this.state.itemCounts.rawMeat += meatQty;
    const drops: string[] = [`+${meatQty} Raw Meat`];
    if (a.kind !== 'rabbit' && a.kind !== 'cat') {
      this.state.itemCounts.hide += 1;
      drops.push('+1 Wild Hide');
    }
    if (a.kind === 'wolf' || a.kind === 'boar' || a.kind === 'deer' || a.kind === 'cow' || a.kind === 'dog') {
      this.state.itemCounts.bone += 1;
      drops.push('+1 Beast Bone');
    }
    this.state.quests[0].done = true;
    const xp = a.kind === 'wolf' || a.kind === 'boar' ? 28 : 16;
    const name = a.kind.charAt(0).toUpperCase() + a.kind.slice(1);
    this.callbacks.onToast(`Hunted Wild ${name} (${drops.join(', ')}, +${xp} XP)`);
    this.awardXp(xp);
    this.addHardWorkEffort(a.kind === 'wolf' || a.kind === 'boar' ? 18 : 12);
  }

  private handleCaveBeastDefeated(b: RuntimeCaveBeast): void {
    b.alive = false;
    b.rig.visible = false;
    if (b.kind === 'golem') {
      this.state.coins += 18;
      this.state.itemCounts.stone += 2;
      this.state.itemCounts.goldOre += 1;
      if (Math.random() < 0.45) {
        this.state.itemCounts.mythril += 1;
        this.callbacks.onToast(`Shattered ${b.name} (+18 Coins, +1 Gold Ore, +1 Mythril, +55 XP)`);
      } else {
        this.callbacks.onToast(`Shattered ${b.name} (+18 Coins, +1 Gold Ore, +2 Stone, +55 XP)`);
      }
      this.awardXp(55);
      this.addHardWorkEffort(28);
    } else if (b.kind === 'crawler') {
      this.state.coins += 12;
      this.state.itemCounts.crystal += 1;
      this.state.itemCounts.rawMeat += 1;
      this.callbacks.onToast(`Slain ${b.name} (+12 Coins, +1 Mana Crystal, +1 Raw Meat, +36 XP)`);
      this.awardXp(36);
      this.addHardWorkEffort(20);
    } else if (b.kind === 'caveWolf') {
      this.state.coins += 9;
      this.state.itemCounts.rawMeat += 2;
      this.state.itemCounts.bone += 1;
      this.state.itemCounts.hide += 1;
      this.callbacks.onToast(`Slain ${b.name} (+9 Coins, +2 Raw Meat, +1 Bone, +1 Hide, +24 XP)`);
      this.awardXp(24);
      this.addHardWorkEffort(16);
    } else {
      this.state.coins += 6;
      this.state.itemCounts.coal += 1;
      this.callbacks.onToast(`Slain ${b.name} (+6 Coins, +1 Coal, +20 XP)`);
      this.awardXp(20);
      this.addHardWorkEffort(12);
    }
    this.recordBountyKillEvent({
      kind: b.kind === 'golem' ? 'dungeon_boss' : 'dungeon_monster',
      isBoss: b.kind === 'golem',
      enemyName: b.name,
    });
  }

  private recordBountyKillEvent(event: BountyKillEvent): void {
    const res = recordBountyKill(this.state.bountyBoard, event);
    if (res.updatedCount > 0) {
      this.state.bountyBoard = res.state;
      for (const readyContract of res.newlyReady) {
        this.callbacks.onToast(
          `Bounty ready: ${readyContract.title}! Claim +${readyContract.goldReward}g & +${readyContract.xpReward} XP at Harsania Bounty Board.`,
        );
      }
    }
  }

  private syncBountyBoardDay(notifyOnRefresh: boolean): void {
    const dayNumber = getGameCalendar(this.state.worldTimeSec).dayNumber;
    if (this.state.bountyBoard.dayNumber === dayNumber) return;
    const synced = syncBountyBoardForDay(this.state.bountyBoard, dayNumber, this.worldSeed);
    this.state.bountyBoard = synced.state;
    if (notifyOnRefresh && synced.refreshed) {
      this.callbacks.onToast(`Day ${dayNumber}: New daily bounties posted at Harsania Village!`);
    }
  }

  public acceptBounty(contractId: string): void {
    this.syncBountyBoardDay(false);
    const res = acceptBountyContract(this.state.bountyBoard, contractId);
    if (!res.accepted) return;
    this.state.bountyBoard = res.state;
    gameAudio.playUiClick();
    this.callbacks.onToast(`Accepted bounty: ${res.accepted.title}`);
    this.emitHud();
    this.saveProgress();
  }

  public claimBounty(contractId: string): void {
    const res = claimBountyContract(this.state.bountyBoard, contractId);
    if (!res.claimed) return;
    this.state.bountyBoard = res.state;
    this.state.coins += res.goldReward;
    gameAudio.playCoins();
    this.callbacks.onToast(
      `Bounty claimed: ${res.claimed.title} (+${res.goldReward}g, +${res.xpReward} XP)!`,
    );
    this.awardXp(res.xpReward);
    this.addHardWorkEffort(24);
    this.emitHud();
    this.saveProgress();
  }

  private getAimRay(): { ox: number; oy: number; oz: number; dx: number; dy: number; dz: number } {
    const out = this.aimRayScratch;
    if (this.cameraMode === 'fpp') {
      const eyeY = this.player.worldY + (this.state.mounted ? 2.25 : 1.66);
      const cosPitch = Math.cos(this.fppPitch);
      out.ox = this.player.x;
      out.oy = eyeY;
      out.oz = this.player.z;
      out.dx = -Math.sin(this.camYaw) * cosPitch;
      out.dy = -Math.sin(this.fppPitch);
      out.dz = -Math.cos(this.camYaw) * cosPitch;
      return out;
    }
    const eyeY = this.player.worldY + (this.state.mounted ? 2.15 : 1.56);
    const aimPitch = Math.max(-1.35, Math.min(0.65, -(this.camPitch - 0.32)));
    const cosT = Math.cos(aimPitch);
    out.ox = this.player.x;
    out.oy = eyeY;
    out.oz = this.player.z;
    out.dx = -Math.sin(this.camYaw) * cosT;
    out.dy = Math.sin(aimPitch);
    out.dz = -Math.cos(this.camYaw) * cosT;
    return out;
  }

  private raycastAimTarget(maxDist = MINING_REACH_METERS): VoxelRaycastResult | null {
    const ray = this.getAimRay();
    const realmKey = this.getCurrentRealmKey();
    const qox = Math.round(ray.ox * 50);
    const qoy = Math.round(ray.oy * 50);
    const qoz = Math.round(ray.oz * 50);
    const qdx = Math.round(ray.dx * 200);
    const qdy = Math.round(ray.dy * 200);
    const qdz = Math.round(ray.dz * 200);
    const cache = this.aimRayCache;
    if (
      cache.valid &&
      cache.loc === this.locationMode &&
      cache.realmKey === realmKey &&
      cache.mut === this.worldMutationsCount &&
      cache.maxDist === maxDist &&
      cache.ox === qox &&
      cache.oy === qoy &&
      cache.oz === qoz &&
      cache.dx === qdx &&
      cache.dy === qdy &&
      cache.dz === qdz
    ) {
      return cache.result;
    }
    const result = raycastVoxelTarget(
      this.getVoxelQueryContext(realmKey),
      ray.ox,
      ray.oy,
      ray.oz,
      ray.dx,
      ray.dy,
      ray.dz,
      maxDist,
    );
    cache.valid = true;
    cache.loc = this.locationMode;
    cache.realmKey = realmKey;
    cache.mut = this.worldMutationsCount;
    cache.maxDist = maxDist;
    cache.ox = qox;
    cache.oy = qoy;
    cache.oz = qoz;
    cache.dx = qdx;
    cache.dy = qdy;
    cache.dz = qdz;
    cache.result = result;
    return result;
  }

  public triggerAttack(): void {
    const mainItem = this.getMainHandItem();
    if (isPickaxeItem(mainItem) && this.postLandGraceTimer > 0) {
      this.mouseHoldTimer = 0;
      this.attackBuffer.bufferTimer = 0;
      return;
    }
    if (this.player.attackTimer > 0) {
      queueAttackBuffer(this.attackBuffer);
      return;
    }
    this.attackBuffer.bufferTimer = 0;
    this.player.attackTimer = 0.34;
    this.performHandAction('main', mainItem);
  }

  public triggerOffHand(): void {
    if (this.player.offAttackTimer > 0) return;
    const offItem = this.state.offHandItem;
    if (isPickaxeItem(offItem) && this.postLandGraceTimer > 0) return;
    this.player.offAttackTimer = 0.32;
    if (!offItem) {
      this.callbacks.onToast('Left Off-Hand is empty — press Z to swap or assign from Bag (I).');
      return;
    }
    this.performHandAction('off', offItem);
  }

  public triggerBothHands(): void {
    this.triggerAttack();
    if (this.state.offHandItem) {
      this.triggerOffHand();
    }
  }

  /**
   * Explicit salvage/remove action for player-placed voxel blocks:
   * clears the block, refunds 1x item to inventory, rebuilds only the affected chunk (+ edge neighbor), and persists state.
   */
  public removeTargetedPlacedBlock(): boolean {
    if (this.uiPaused || this.state.mounted) return false;
    const rayHit = this.raycastAimTarget(MINING_REACH_METERS);
    const hit = rayHit?.hit;
    if (!hit) {
      this.callbacks.onToast('Aim at a placed block within reach to remove it.');
      return false;
    }
    const realmKey = this.getCurrentRealmKey();
    const ctx = this.getVoxelQueryContext(realmKey);
    if (!isPlayerPlacedBlock(ctx, hit.bx, hit.by, hit.bz)) {
      this.callbacks.onToast('Only player-placed blocks can be removed with [P / Del] (use Pickaxe [G] for natural terrain).');
      return false;
    }
    const removedKind = removeVoxelBlock(ctx, hit.bx, hit.by, hit.bz);
    if (!removedKind) return false;

    this.activeBlockDamage = null;
    this.lastHighlightKey = '';
    this.worldMutationsCount += 1;
    this.player.attackTimer = 0.24;
    this.removeBlockTimer = 0.24;

    const refundItem = blockKindToItemId(removedKind);
    if (refundItem) {
      this.state.itemCounts[refundItem] = (this.state.itemCounts[refundItem] ?? 0) + 1;
    }

    if (this.locationMode === 'world') {
      this.refreshWorldExcavationAt(hit.bx, hit.bz);
    } else {
      this.rebuildRealmExcavations();
    }

    const col = this.getColumnInfo(hit.bx, hit.bz);
    const centerY = getBlockBottomWorldY(hit.by, col.baseSurfaceY, col.surfaceTopBy) + BLOCK_LAYER_HEIGHT * 0.5;
    const stats = getTerrainBlockStats(removedKind);
    this.visualFx.spawnBurstParticles(hit.bx, centerY, hit.bz, stats.colorHex, 0x38bdf8, 8, 'hit', 0.85);
    this.syncHeroDualHandMeshes();
    gameAudio.playBuild();
    const refundLabel = refundItem ? ` (+1 ${this.getItemDisplayName(refundItem)})` : '';
    this.callbacks.onToast(`Removed ${stats.label}${refundLabel}`);
    this.emitHud();
    this.saveProgress();
    return true;
  }

  /**
   * Dedicated placement action for Mobile Place button & Laptop Right-Click:
   * places the held placeable block or torch (main hand first, then off-hand) without triggering Strike/Mine.
   */
  public triggerPlace(): boolean {
    if (this.uiPaused) return false;
    const mainItem = this.getMainHandItem();
    if (isPlaceableBlockItem(mainItem)) {
      return this.placeBlockFromHand(mainItem);
    }
    const offItem = this.state.offHandItem;
    if (offItem && isPlaceableBlockItem(offItem)) {
      return this.placeBlockFromHand(offItem);
    }
    this.callbacks.onToast('Select a block or Torch in your hotbar (slots 3–6, 9) to place.');
    return false;
  }

  private performHandAction(hand: 'main' | 'off', itemId: ItemId): void {
    if (isPlaceableBlockItem(itemId)) {
      this.placeBlockFromHand(itemId);
      return;
    }
    if (itemId === 'tonic') {
      this.useTonic();
      return;
    }
    if (itemId === 'elixir') {
      this.useInventoryItem('elixir');
      return;
    }
    if (itemId === 'berry' || itemId === 'cookedMeat' || itemId === 'bread' || itemId === 'pumpkin' || itemId === 'rawMeat') {
      this.eatFood(itemId);
      return;
    }
    if (itemId === 'campfireKit' || itemId === 'cabinKit' || itemId === 'watchtowerKit' || itemId === 'shrineKit' || itemId === 'bridgeKit') {
      this.useInventoryItem(itemId);
      return;
    }
    if (itemId === 'starterPickaxe' || itemId === 'ironPickaxe' || itemId === 'mythrilPickaxe') {
      this.executeMiningSwing(hand);
      return;
    }
    this.executeCombatSwing(hand);
  }

  private placeBlockFromHand(itemId: ItemId): boolean {
    const kind = itemToPlaceableBlockKind(itemId);
    if (!kind) return false;
    if ((this.state.itemCounts[itemId] ?? 0) <= 0) {
      this.callbacks.onToast(`Out of ${this.getItemDisplayName(itemId)} — mine blocks to gather more!`);
      return false;
    }

    const ray = this.getAimRay();
    const hit = this.raycastAimTarget(MINING_REACH_METERS);
    let targetPlace: { bx: number; by: number; bz: number } | null = hit ? hit.place : null;

    if (!targetPlace) {
      const lookingSteepDown = ray.dy < -0.58;
      const fx = snapToBlockGrid(
        lookingSteepDown ? this.player.x : this.player.x + ray.dx * 2.1,
      );
      const fz = snapToBlockGrid(
        lookingSteepDown ? this.player.z : this.player.z + ray.dz * 2.1,
      );
      const info = this.getColumnInfo(fx, fz);
      const standBy = Math.max(
        BEDROCK_Y + 1,
        worldYToBlockY(this.player.worldY + 0.15, info.baseSurfaceY, info.surfaceTopBy),
      );
      targetPlace = { bx: fx, by: standBy, bz: fz };
    }

    if (targetPlace.by <= BEDROCK_Y) {
      this.callbacks.onToast('Cannot place blocks below y = 0 Bedrock.');
      return false;
    }

    const col = this.getColumnInfo(targetPlace.bx, targetPlace.bz);
    const blockBottomY = getBlockBottomWorldY(targetPlace.by, col.baseSurfaceY, col.surfaceTopBy);
    const blockTopY = getBlockTopWorldY(targetPlace.by, col.baseSurfaceY, col.surfaceTopBy);
    const overlapsHoriz =
      Math.abs(targetPlace.bx - this.player.x) < 0.78 &&
      Math.abs(targetPlace.bz - this.player.z) < 0.78;

    const ctx = this.getVoxelQueryContext(this.getCurrentRealmKey());
    let shouldPillarLift = false;
    if (overlapsHoriz && kind !== 'torchBlock') {
      if (blockBottomY <= this.player.worldY + 0.85 && blockTopY <= this.player.worldY + 1.35) {
        const headroom = getStandingAndCeilingAt(ctx, this.player.x, this.player.z, blockTopY, 0.02);
        if (headroom.ceilingY !== null && blockTopY + 1.72 > headroom.ceilingY) {
          this.callbacks.onToast('Not enough headroom above to place a block under yourself.');
          return false;
        }
        shouldPillarLift = true;
      } else if (blockBottomY < this.player.worldY + 1.75 && blockTopY > this.player.worldY + 0.85) {
        this.callbacks.onToast('Look straight down to pillar up, or step back to place at chest height.');
        return false;
      }
    }

    if (!placeVoxelBlock(ctx, targetPlace.bx, targetPlace.by, targetPlace.bz, kind)) {
      return false;
    }

    if (shouldPillarLift) {
      this.player.worldY = Math.max(this.player.worldY, blockTopY + 0.02);
      this.player.vy = Math.max(0, this.player.vy);
      this.player.grounded = true;
    }

    this.state.itemCounts[itemId] = Math.max(0, (this.state.itemCounts[itemId] ?? 0) - 1);
    this.worldMutationsCount += 1;
    this.lastHighlightKey = '';
    if (this.locationMode === 'world') {
      this.refreshWorldExcavationAt(targetPlace.bx, targetPlace.bz);
    } else {
      this.rebuildRealmExcavations();
    }
    this.syncHeroDualHandMeshes();
    gameAudio.playBuild();
    const stats = getTerrainBlockStats(kind);
    this.callbacks.onToast(
      `Placed ${stats.label} [y=${targetPlace.by}] (${this.state.itemCounts[itemId]} left)`,
    );
    this.awardXp(4);
    this.emitHud();
    this.saveProgress();
    return true;
  }

  private executeCombatSwing(_hand: 'main' | 'off'): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.swordComboStep = nowMs - this.lastSwordSwingMs < 1250 ? (this.swordComboStep + 1) % 3 : 0;
    this.lastSwordSwingMs = nowMs;
    const baseDmg = this.getAttackDamage();
    const comboMult = getComboDamageMultiplier(this.combatFeel.comboCount);
    const dmg = Math.round(baseDmg * comboMult);
    const bonuses = this.getSkillBonuses();
    let hitAny = false;
    let combatDmgDealt = 0;

    const activeSpec = getBestCastableSkill({
      level: this.state.level,
      skillRanks: this.state.skillRanks,
      skillAwakenings: this.state.skillAwakenings,
      hiddenSkillUnlocked: this.state.hiddenSkillUnlocked,
      preferredSkillId: this.state.selectedActiveSkillId,
    });
    const highTierSlash = Boolean(activeSpec && isHighTierSkill(activeSpec.tier, activeSpec.awakening));
    const slashTier = activeSpec?.tier;
    const heldSwordId = _hand === 'off' ? this.state.offHandItem : this.getMainHandItem();
    if (this.isSwordItem(heldSwordId)) {
      this.swordDrawHoldTimer = NorthWallEngine.SWORD_SHEATH_DELAY_SEC;
    }
    const trailColor =
      heldSwordId === 'dragonblade'
        ? 0xf97316
        : heldSwordId === 'runeblade'
          ? 0x38bdf8
          : heldSwordId === 'ironGreatsword'
            ? 0xfde047
            : highTierSlash
              ? 0x38bdf8
              : 0x7dd3fc;
    this.visualFx.spawnWeaponTrail(this.player.x, this.player.worldY, this.player.z, this.player.yaw, {
      comboStep: this.swordComboStep,
      isOffhand: _hand === 'off',
      colorHex: trailColor,
      heavy: highTierSlash || this.swordComboStep === 2,
    });
    gameAudio.playSlash(true, { comboStep: this.swordComboStep });

    if (this.locationMode === 'dungeon' && this.activeDungeon) {
      const pickStats = getPickaxeStats(this.state.equippedPickaxe);
      this.activeDungeon.monsters.forEach((m) => {
        if (!m.alive) return;
        const dist = Math.hypot(m.x - this.player.x, m.z - this.player.z);
        if (dist < (m.isBoss ? 5.2 : 4.4)) {
          hitAny = true;
          this.combatHoldTimer = COMBAT_HOLD_SECONDS;
          const golemBonus = m.name.includes('Golem') ? pickStats.golemDamageBonus : 0;
          const totalHit = dmg + golemBonus;
          m.hp -= totalHit;
          combatDmgDealt += totalHit;
          m.hitFlash = 0.18;
          gameAudio.playSwordClash(
            highTierSlash ? 'crit' : m.name.includes('Golem') ? 'stoneHit' : 'clash',
            { comboStep: this.swordComboStep },
          );
          this.visualFx.spawnCombatImpact(m.x, 0.4, m.z, totalHit, {
            isCrit: highTierSlash,
            tier: slashTier,
          });
          if (highTierSlash || m.isBoss) {
            triggerCombatPunch(this.combatFeel, highTierSlash ? 0.046 : 0.028, m.isBoss ? 0.2 : 0.14, -1.6);
          }
          if (m.hp <= 0) {
            m.alive = false;
            m.rig.root.visible = false;
            this.state.coins += m.isBoss ? 35 : 8;
            if (m.isBoss && this.activeDungeon) {
              this.activeDungeon.cleared = true;
              this.activeDungeon.visual.chestGroup.visible = true;
              this.callbacks.onToast(`Boss Defeated: ${m.name}! Open the glowing Reward Chest! (+140 XP)`);
              this.awardXp(140);
              this.addHardWorkEffort(40);
              this.recordBountyKillEvent({ kind: 'dungeon_boss', isBoss: true, enemyName: m.name });
            } else {
              this.state.itemCounts.crystal += 1;
              this.callbacks.onToast(`Slain ${m.name} (+8 Coins, +1 Mana Crystal, +35 XP)`);
              this.awardXp(35);
              this.addHardWorkEffort(16);
              this.recordBountyKillEvent({ kind: 'dungeon_monster', enemyName: m.name });
            }
          }
        }
      });
    } else if (this.locationMode === 'cave' && this.activeCave) {
      const pickStats = getPickaxeStats(this.state.equippedPickaxe);
      for (const b of this.activeCave.beasts) {
        if (!b.alive) continue;
        const dist = Math.hypot(b.x - this.player.x, b.z - this.player.z);
        if (dist < 4.2) {
          hitAny = true;
          this.combatHoldTimer = COMBAT_HOLD_SECONDS;
          const golemBonus = b.kind === 'golem' ? pickStats.golemDamageBonus : 0;
          const totalHit = dmg + golemBonus;
          b.hp -= totalHit;
          combatDmgDealt += totalHit;
          b.hitFlash = 0.18;
          gameAudio.playSwordClash(
            b.kind === 'golem' ? 'stoneHit' : highTierSlash ? 'crit' : 'fleshHit',
            { comboStep: this.swordComboStep },
          );
          this.visualFx.spawnCombatImpact(b.x, 0.35, b.z, totalHit, {
            isCrit: highTierSlash,
            tier: slashTier,
          });
          if (b.hp <= 0) {
            this.handleCaveBeastDefeated(b);
          }
        }
      }
      if (!hitAny) {
        for (const ore of this.activeCave.ores) {
          if (ore.cooldown <= 0 && Math.hypot(ore.x - this.player.x, ore.z - this.player.z) < 3.8) {
            this.strikeResourceNode(ore);
            hitAny = true;
            break;
          }
        }
      }
    } else if (this.locationMode === 'world') {
      const banditReach = 4.5 * this.activeWeather.meleeReachScale;
      const huntReach = 4.1 * this.activeWeather.meleeReachScale;
      this.bandits.forEach((b) => {
        if (!b.alive) return;
        const dist = Math.hypot(b.x - this.player.x, b.z - this.player.z);
        if (dist < banditReach) {
          hitAny = true;
          this.combatHoldTimer = COMBAT_HOLD_SECONDS;
          b.hp -= dmg;
          combatDmgDealt += dmg;
          b.hitFlash = 0.18;
          gameAudio.playSwordClash(highTierSlash ? 'crit' : 'clash', {
            comboStep: this.swordComboStep,
          });
          this.visualFx.spawnCombatImpact(b.x, this.fastGroundY(b.x, b.z, 0.2), b.z, dmg, {
            isCrit: highTierSlash,
            tier: slashTier,
          });
          if (b.hp <= 0) {
            b.alive = false;
            b.rig.root.visible = false;
            this.state.banditsDefeated += 1;
            this.state.coins += 12;
            this.state.itemCounts.signet += 1;
            this.callbacks.onToast(`Defeated ${b.name} (+12 Coins, +1 Iron Hand Signet, +32 XP)`);
            this.awardXp(32);
            this.addHardWorkEffort(20);
            this.recordBountyKillEvent({ kind: 'bandit_camp', campId: b.campId, enemyName: b.name });
          }
        }
      });

      if (!hitAny) {
        const fcTarget = this.fantasyCreatures.find((fc) => {
          if (!fc.alive) return false;
          const reach = fc.isBoss ? huntReach + 1.15 : huntReach;
          if (Math.hypot(fc.x - this.player.x, fc.z - this.player.z) >= reach) return false;
          const fcY = this.fastGroundY(fc.x, fc.z, 0.4);
          return Math.abs(fcY - this.player.worldY) < 4.8;
        });
        if (fcTarget) {
          hitAny = true;
          fcTarget.hp -= dmg;
          combatDmgDealt += dmg;
          fcTarget.hitFlash = 0.2;
          fcTarget.staggerTimer = 3.2;
          if (this.activeTaming?.fantasy === fcTarget) {
            this.activeTaming.trust = decayTamingTrust({
              kind: fcTarget.kind,
              currentTrust: this.activeTaming.trust,
              dt: 0,
              hitJustOccurred: true,
            });
          }
          this.combatHoldTimer = COMBAT_HOLD_SECONDS;
          gameAudio.playSwordClash(
            highTierSlash ? 'crit' : fcTarget.isBoss ? 'clash' : 'fleshHit',
            { comboStep: this.swordComboStep },
          );
          this.visualFx.spawnCombatImpact(
            fcTarget.x,
            this.fastGroundY(fcTarget.x, fcTarget.z, 0.5),
            fcTarget.z,
            dmg,
            { isCrit: highTierSlash, tier: slashTier },
          );
          if (highTierSlash || fcTarget.isBoss) {
            triggerCombatPunch(this.combatFeel, highTierSlash ? 0.048 : 0.032, fcTarget.isBoss ? 0.22 : 0.15, -1.8);
          }
          updateEntityHpSprite(fcTarget.hpSprite, fcTarget.label, Math.max(0, fcTarget.hp), fcTarget.maxHp, true);
          if (fcTarget.hp <= 0) {
            if (this.activeTaming?.fantasy === fcTarget) this.activeTaming = null;
            fcTarget.alive = false;
            fcTarget.rig.root.visible = false;
            fcTarget.rig.telegraphRing.visible = false;
            this.state.coins += fcTarget.coinReward;
            this.state.itemCounts[fcTarget.dropItem] += 1;
            this.awardXp(fcTarget.xpReward);
            this.addHardWorkEffort(fcTarget.isBoss ? 48 : 22);
            this.callbacks.onToast(
              `${fcTarget.isBoss ? 'Field Boss Defeated! ' : 'Defeated '}${fcTarget.label} (+${fcTarget.coinReward} Coins, +${fcTarget.xpReward} XP)`,
            );
          } else {
            this.callbacks.onToast(
              `Struck ${fcTarget.label} (${Math.max(1, Math.round(fcTarget.hp))}/${fcTarget.maxHp} HP)${!fcTarget.isBoss ? ' · Staggered!' : ''}`,
            );
          }
        }
      }

      if (!hitAny) {
        const huntTarget = [...this.worldAnimals, ...this.chunkAnimals].find((a) => {
          if (!a.alive) return false;
          if (Math.hypot(a.x - this.player.x, a.z - this.player.z) >= huntReach) return false;
          const aY = this.fastGroundY(a.x, a.z, a.kind === 'hawk' ? 6.2 : 0.4);
          return Math.abs(aY - (this.player.worldY + 1.1)) < 4.5;
        });
        if (huntTarget) {
          hitAny = true;
          huntTarget.hp -= dmg;
          combatDmgDealt += dmg;
          huntTarget.hitFlash = 0.18;
          huntTarget.staggerTimer = 2.6;
          if (this.activeTaming?.animal === huntTarget) {
            this.activeTaming.trust = decayTamingTrust({
              kind: this.activeTaming.kind,
              currentTrust: this.activeTaming.trust,
              dt: 0,
              hitJustOccurred: true,
            });
          }
          gameAudio.playSwordClash(highTierSlash ? 'crit' : 'fleshHit', {
            comboStep: this.swordComboStep,
          });
          this.visualFx.spawnCombatImpact(
            huntTarget.x,
            this.fastGroundY(huntTarget.x, huntTarget.z, huntTarget.kind === 'hawk' ? 6.0 : 0.2),
            huntTarget.z,
            dmg,
            { isCrit: highTierSlash, tier: slashTier },
          );
          if (huntTarget.kind === 'wolf' || huntTarget.kind === 'boar') {
            huntTarget.aggro = true;
            this.combatHoldTimer = COMBAT_HOLD_SECONDS;
            gameAudio.playRoar();
          }
          const aStats = getAnimalStats(huntTarget.kind);
          updateEntityHpSprite(
            huntTarget.hpSprite,
            aStats.label,
            huntTarget.hp,
            huntTarget.maxHp,
            huntTarget.aggro,
          );
          if (huntTarget.hp <= 0) {
            if (this.activeTaming?.animal === huntTarget) this.activeTaming = null;
            this.handleAnimalDefeated(huntTarget);
          } else {
            this.callbacks.onToast(
              `Struck ${aStats.label} (${Math.max(1, Math.round(huntTarget.hp))}/${huntTarget.maxHp} HP)`,
            );
          }
        }
      }

      if (!hitAny) {
        for (const node of this.resourceNodes) {
          if (node.cooldown <= 0 && Math.hypot(node.x - this.player.x, node.z - this.player.z) < MINING_REACH_METERS) {
            this.strikeResourceNode(node);
            hitAny = true;
            break;
          }
        }
      }
      if (!hitAny) {
        const rock = this.findTargetChunkRock(3.8);
        if (rock) {
          this.strikeChunkRock(rock);
          hitAny = true;
        }
      }
    }

    if (!hitAny) {
      this.callbacks.onToast('Moksh cleaves the air.');
    }
    if (combatDmgDealt > 0) {
      registerComboHit(this.combatFeel);
    }
    if (combatDmgDealt > 0 && bonuses.stormCleaves) {
      const shockDmg = Math.max(8, Math.round(dmg * 0.45));
      const pfx = getSkillTierFxPalette(slashTier ?? 'legendary');
      this.visualFx.spawnShockwaveRing(this.player.x, this.player.worldY, this.player.z, pfx.ringHex, 0.8, 6.4, 0.55);
      if (this.locationMode === 'world') {
        for (const b of this.bandits) {
          if (b.alive && Math.hypot(b.x - this.player.x, b.z - this.player.z) < 6.4) {
            b.hp -= shockDmg;
            this.visualFx.spawnCombatImpact(b.x, this.fastGroundY(b.x, b.z, 0.4), b.z, shockDmg, { isStorm: true });
            if (b.hp <= 0) {
              b.alive = false;
              b.rig.root.visible = false;
              this.state.banditsDefeated += 1;
              this.state.coins += 12;
              this.state.itemCounts.signet += 1;
              this.awardXp(32);
              this.recordBountyKillEvent({ kind: 'bandit_camp', campId: b.campId, enemyName: b.name });
            }
          }
        }
      } else if (this.locationMode === 'cave' && this.activeCave) {
        for (const cb of this.activeCave.beasts) {
          if (cb.alive && Math.hypot(cb.x - this.player.x, cb.z - this.player.z) < 6.4) {
            cb.hp -= shockDmg;
            this.visualFx.spawnCombatImpact(cb.x, 0.4, cb.z, shockDmg, { isStorm: true });
            if (cb.hp <= 0) this.handleCaveBeastDefeated(cb);
          }
        }
      }
    }
    if (combatDmgDealt > 0 && bonuses.lifestealRatio > 0 && this.state.hp < this.state.maxHp) {
      const stolen = Math.max(1, Math.round(combatDmgDealt * bonuses.lifestealRatio));
      this.state.hp = Math.min(this.state.maxHp, this.state.hp + stolen);
      const o = this.getFxOrigin();
      this.visualFx.spawnHealBurst(o.x, o.y + 0.3, o.z, stolen);
    }
    this.updateDynamicAudio(0);
    this.emitHud();
    this.saveProgress();
  }

  private isOreKind(kind: RuntimeResourceNode['kind']): kind is OreKind {
    return isOreBlockKind(kind);
  }

  private getTargetVoxelForMining(): { bx: number; by: number; bz: number } | null {
    const rayHit = this.raycastAimTarget(MINING_REACH_METERS);
    if (!rayHit?.hit) {
      return null;
    }
    return { bx: rayHit.hit.bx, by: rayHit.hit.by, bz: rayHit.hit.bz };
  }

  private findTargetResourceNode(list: RuntimeResourceNode[], maxReach: number): RuntimeResourceNode | null {
    const fwdX = Math.sin(this.player.yaw);
    const fwdZ = Math.cos(this.player.yaw);
    let best: RuntimeResourceNode | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const node of list) {
      if (node.cooldown > 0) continue;
      const dx = node.x - this.player.x;
      const dz = node.z - this.player.z;
      const d = Math.hypot(dx, dz);
      if (d > maxReach) continue;
      const dot = d > 0.05 ? (dx * fwdX + dz * fwdZ) / d : 1;
      if (d > 3.2 && dot < 0.2) continue;
      const score = d - dot * 0.8;
      if (score < bestScore) {
        bestScore = score;
        best = node;
      }
    }
    return best;
  }

  private findTargetChunkRock(maxReach: number): RuntimeChunkRock | null {
    const fwdX = Math.sin(this.player.yaw);
    const fwdZ = Math.cos(this.player.yaw);
    let best: RuntimeChunkRock | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const rock of this.chunkRocks) {
      if (rock.broken) continue;
      const dx = rock.x - this.player.x;
      const dz = rock.z - this.player.z;
      const d = Math.hypot(dx, dz);
      if (d > maxReach) continue;
      const dot = d > 0.05 ? (dx * fwdX + dz * fwdZ) / d : 1;
      if (d > 3.0 && dot < 0.2) continue;
      const score = d - dot * 0.8;
      if (score < bestScore) {
        bestScore = score;
        best = rock;
      }
    }
    return best;
  }

  private strikeChunkRock(rock: RuntimeChunkRock): void {
    if (rock.broken) return;
    const pickStats = getPickaxeStats(this.state.equippedPickaxe);
    const bonuses = this.getSkillBonuses();
    this.player.yaw = Math.atan2(rock.x - this.player.x, rock.z - this.player.z);
    rock.hitsLeft = Math.max(0, rock.hitsLeft - (pickStats.miningPower + bonuses.miningPowerBonus));
    gameAudio.playMineRock(false);

    if (rock.hitsLeft > 0) {
      const ratio = 0.7 + (rock.hitsLeft / Math.max(1, rock.maxHits)) * 0.3;
      const s = rock.baseScale * ratio;
      _rockDummy.position.set(rock.x, sampleGroundY(rock.x, rock.z, 0.12, this.worldSeed), rock.z);
      _rockDummy.rotation.set(rock.rotX, rock.rotY, rock.rotZ);
      _rockDummy.scale.set(s * 1.2, s * 0.75, s);
      _rockDummy.updateMatrix();
      rock.mesh.setMatrixAt(rock.index, _rockDummy.matrix);
      rock.mesh.instanceMatrix.needsUpdate = true;
      this.callbacks.onToast(
        `Mining Boulder (${rock.maxHits - rock.hitsLeft}/${rock.maxHits} — strike again!)`,
      );
      return;
    }

    rock.broken = true;
    _rockDummy.position.set(rock.x, -100, rock.z);
    _rockDummy.scale.set(0, 0, 0);
    _rockDummy.updateMatrix();
    rock.mesh.setMatrixAt(rock.index, _rockDummy.matrix);
    rock.mesh.instanceMatrix.needsUpdate = true;
    const cIdx = this.overworldColliders.indexOf(rock.collider);
    if (cIdx >= 0) {
      this.overworldColliders.splice(cIdx, 1);
    }

    const res = computeOreHarvest('stone', this.state.equippedPickaxe, Math.random());
    const extraStone = bonuses.bonusOreChance > 0 && Math.random() < bonuses.bonusOreChance ? 1 : 0;
    this.state.itemCounts.stone += res.stone + extraStone;
    this.state.oresMined += 1;
    this.state.quests[0].done = true;
    const bonusNote = res.bonusTriggered || extraStone > 0 ? ' · Bonus Yield!' : '';
    this.callbacks.onToast(`Broke Stone Boulder (+${res.stone + extraStone} Stone${bonusNote}, +14 XP)`);
    this.awardXp(14);
  }

  private strikeVoxelBlock(bx: number, by: number, bz: number): boolean {
    const realmKey = this.getCurrentRealmKey();
    const ctx = this.getVoxelQueryContext(realmKey);
    const col = this.getColumnInfo(bx, bz);
    const centerY = getBlockBottomWorldY(by, col.baseSurfaceY, col.surfaceTopBy) + BLOCK_LAYER_HEIGHT * 0.5;
    if (Math.hypot(bx - this.player.x, centerY - (this.player.worldY + 1.0), bz - this.player.z) > MINING_REACH_METERS + 1.2) {
      return false;
    }
    const kind = getBlockKindAt(ctx, bx, by, bz);
    if (kind === 'air') return false;
    const stats = getTerrainBlockStats(kind);
    if (!stats.breakable || kind === 'bedrock' || by <= BEDROCK_Y) {
      gameAudio.playMineRock(false);
      this.bedrockFlashTimer = 0.45;
      this.callbacks.onToast('Bedrock layer (y = 0) — cannot be broken!');
      this.unlockHiddenSkill('Reaching y = 0 Bedrock');
      return true;
    }

    const vKey = voxelKey(realmKey, bx, by, bz);
    const pickStats = getPickaxeStats(this.state.equippedPickaxe);
    const bonuses = this.getSkillBonuses();
    if (
      !this.activeBlockDamage ||
      this.activeBlockDamage.colKey !== vKey ||
      this.activeBlockDamage.blockY !== by
    ) {
      this.activeBlockDamage = {
        realmKey,
        colKey: vKey,
        bx,
        bz,
        blockY: by,
        kind,
        hitsLeft: stats.maxHits,
        maxHits: stats.maxHits,
      };
    }

    this.activeBlockDamage.hitsLeft = Math.max(
      0,
      this.activeBlockDamage.hitsLeft - (pickStats.miningPower + bonuses.miningPowerBonus),
    );
    if (kind === 'wood') {
      gameAudio.playChopWood();
    } else {
      gameAudio.playMineRock(kind === 'crystal' || kind === 'mythril' || kind === 'goldOre');
    }

    if (this.activeBlockDamage.hitsLeft > 0) {
      const done = this.activeBlockDamage.maxHits - this.activeBlockDamage.hitsLeft;
      this.callbacks.onToast(
        `Mining ${stats.label} [y=${by}] (${done}/${this.activeBlockDamage.maxHits})`,
      );
      this.lastHighlightKey = '';
      return true;
    }

    this.activeBlockDamage = null;
    this.lastHighlightKey = '';
    removeVoxelBlock(ctx, bx, by, bz);
    this.worldMutationsCount += 1;

    const drops = computeBlockBreakDrops(kind, this.state.equippedPickaxe, Math.random());
    const skillOreBonus = bonuses.bonusOreChance > 0 && isOreBlockKind(kind) && Math.random() < bonuses.bonusOreChance;
    this.state.itemCounts.grass += drops.grass;
    this.state.itemCounts.dirt += drops.dirt;
    this.state.itemCounts.stone += drops.stone;
    this.state.itemCounts.coal += drops.coal + (skillOreBonus && kind === 'coal' ? 1 : 0);
    this.state.itemCounts.iron += drops.iron + (skillOreBonus && kind === 'iron' ? 1 : 0);
    this.state.itemCounts.goldOre += drops.goldOre + (skillOreBonus && kind === 'goldOre' ? 1 : 0);
    this.state.itemCounts.crystal += drops.crystal + (skillOreBonus && kind === 'crystal' ? 1 : 0);
    this.state.itemCounts.mythril += drops.mythril + (skillOreBonus && kind === 'mythril' ? 1 : 0);
    this.state.itemCounts.wood += drops.wood;
    this.state.itemCounts.herb += drops.herb;
    this.state.itemCounts.torchKit += drops.torchKit;
    this.state.coins += drops.coins;
    if (isOreBlockKind(kind)) {
      this.state.oresMined += 1;
    }
    this.state.quests[0].done = true;

    if (this.locationMode === 'world') {
      this.refreshWorldExcavationAt(bx, bz);
    } else {
      this.rebuildRealmExcavations();
    }

    const gains: string[] = [];
    if (drops.mythril > 0) gains.push(`+${drops.mythril + (skillOreBonus && kind === 'mythril' ? 1 : 0)} Mythril`);
    if (drops.goldOre > 0) gains.push(`+${drops.goldOre + (skillOreBonus && kind === 'goldOre' ? 1 : 0)} Gold Ore`);
    if (drops.crystal > 0) gains.push(`+${drops.crystal + (skillOreBonus && kind === 'crystal' ? 1 : 0)} Mana Crystal`);
    if (drops.iron > 0) gains.push(`+${drops.iron + (skillOreBonus && kind === 'iron' ? 1 : 0)} Iron Ore`);
    if (drops.coal > 0) gains.push(`+${drops.coal + (skillOreBonus && kind === 'coal' ? 1 : 0)} Coal`);
    if (drops.stone > 0) gains.push(`+${drops.stone} Stone`);
    if (drops.grass > 0) gains.push(`+${drops.grass} Grass`);
    if (drops.dirt > 0) gains.push(`+${drops.dirt} Dirt`);
    if (drops.wood > 0) gains.push(`+${drops.wood} Wood`);
    if (drops.torchKit > 0) gains.push(`+${drops.torchKit} Torch`);
    if (drops.herb > 0) gains.push(`+${drops.herb} Herb`);
    if (drops.coins > 0) gains.push(`+${drops.coins} Coins`);
    const nextY = Math.max(BEDROCK_Y, by - 1);
    const bedrockNote = nextY === BEDROCK_Y ? ' · Exposed Bedrock (y = 0)' : '';
    const bonusNote = drops.bonusTriggered || skillOreBonus ? ' · Bonus Yield!' : '';
    const xp = isOreBlockKind(kind) ? 24 : 8;
    this.callbacks.onToast(
      `Broke ${stats.label} [y=${by}] (${gains.join(', ')}${bonusNote}${bedrockNote})`,
    );
    this.awardXp(xp);
    this.addHardWorkEffort(isOreBlockKind(kind) ? 14 : 6);
    if (nextY === BEDROCK_Y) {
      this.unlockHiddenSkill('Mining down to y = 0 Bedrock');
    }
    return true;
  }

  private updateBlockHighlight(): void {
    if (!this.blockHighlightMesh || !this.blockHighlightMat) return;
    if (this.uiPaused || this.state.mounted) {
      this.blockHighlightMesh.visible = false;
      this.placePreviewMesh.visible = false;
      this.lastTargetBlockInfo = null;
      return;
    }
    const mainItem = this.getMainHandItem();
    const offItem = this.state.offHandItem;
    const placeItem = isPlaceableBlockItem(mainItem)
      ? mainItem
      : isPlaceableBlockItem(offItem)
        ? offItem
        : null;
    const holdingPlaceable = placeItem !== null;
    const placeKind = placeItem ?? '';
    const flashActive = this.bedrockFlashTimer > 0 ? 1 : 0;
    const dmgCol = this.activeBlockDamage ? this.activeBlockDamage.colKey : '';
    const dmgY = this.activeBlockDamage ? this.activeBlockDamage.blockY : -999;
    const dmgHits = this.activeBlockDamage ? Math.round(this.activeBlockDamage.hitsLeft) : -1;
    const px = Math.round(this.player.x * 10);
    const py = Math.round(this.player.worldY * 10);
    const pz = Math.round(this.player.z * 10);
    const yaw = Math.round(this.player.yaw * 50);
    const cyaw = Math.round(this.camYaw * 50);
    const cpitch = Math.round(this.camPitch * 50);
    const fpitch = Math.round(this.fppPitch * 50);
    const placeFlag = holdingPlaceable ? 1 : 0;
    const prev = this.lastHighlightNums;
    if (
      this.lastHighlightKey !== '' &&
      prev.loc === this.locationMode &&
      prev.cam === this.cameraMode &&
      prev.px === px &&
      prev.py === py &&
      prev.pz === pz &&
      prev.yaw === yaw &&
      prev.cyaw === cyaw &&
      prev.cpitch === cpitch &&
      prev.fpitch === fpitch &&
      prev.mut === this.worldMutationsCount &&
      prev.flash === flashActive &&
      prev.place === placeFlag &&
      prev.placeKind === placeKind &&
      prev.dmgCol === dmgCol &&
      prev.dmgY === dmgY &&
      prev.dmgHits === dmgHits
    ) {
      return;
    }
    this.lastHighlightKey = '1';
    prev.loc = this.locationMode;
    prev.cam = this.cameraMode;
    prev.px = px;
    prev.py = py;
    prev.pz = pz;
    prev.yaw = yaw;
    prev.cyaw = cyaw;
    prev.cpitch = cpitch;
    prev.fpitch = fpitch;
    prev.mut = this.worldMutationsCount;
    prev.flash = flashActive;
    prev.place = placeFlag;
    prev.placeKind = placeKind;
    prev.dmgCol = dmgCol;
    prev.dmgY = dmgY;
    prev.dmgHits = dmgHits;

    const rayResult = this.raycastAimTarget(MINING_REACH_METERS);
    const target = rayResult?.hit
      ? { bx: rayResult.hit.bx, by: rayResult.hit.by, bz: rayResult.hit.bz }
      : null;
    if (!target || !rayResult?.hit) {
      this.blockHighlightMesh.visible = false;
      this.placePreviewMesh.visible = false;
      this.lastTargetBlockInfo = null;
      return;
    }
    const realmKey = this.getCurrentRealmKey();
    const kind = rayResult.hit.kind;
    const col = this.getColumnInfo(target.bx, target.bz);
    const centerY = getBlockBottomWorldY(target.by, col.baseSurfaceY, col.surfaceTopBy) + BLOCK_LAYER_HEIGHT * 0.5;
    if (Math.hypot(target.bx - this.player.x, centerY - (this.player.worldY + 1.0), target.bz - this.player.z) > MINING_REACH_METERS + 1.2) {
      this.blockHighlightMesh.visible = false;
      this.placePreviewMesh.visible = false;
      this.lastTargetBlockInfo = null;
      return;
    }
    const stats = getTerrainBlockStats(kind);
    const vKey = voxelKey(realmKey, target.bx, target.by, target.bz);
    const isPlaced = this.placedBlocks.has(vKey);
    const hp =
      this.activeBlockDamage && this.activeBlockDamage.colKey === vKey && this.activeBlockDamage.blockY === target.by
        ? this.activeBlockDamage.hitsLeft
        : stats.maxHits;
    this.lastTargetBlockInfo = {
      label: stats.label,
      blockY: target.by,
      hp: stats.breakable ? Math.max(0, Math.round(hp)) : 999,
      maxHits: stats.breakable ? stats.maxHits : 999,
      breakable: stats.breakable,
      canPlaceHere: Boolean(rayResult?.place && rayResult.place.by > BEDROCK_Y),
      isPlaced,
      isRemovable: isPlaced,
    };

    this.blockHighlightMesh.visible = true;
    this.blockHighlightMesh.position.set(target.bx, centerY, target.bz);
    if (flashActive || !stats.breakable) {
      this.blockHighlightMat.color.setHex(0xef4444);
      this.blockHighlightMat.opacity = flashActive ? 0.95 : 0.65;
    } else if (isPlaced) {
      this.blockHighlightMat.color.setHex(0x22d3ee);
      this.blockHighlightMat.opacity = 0.86;
    } else {
      this.blockHighlightMat.color.setHex(0xfde047);
      this.blockHighlightMat.opacity = 0.72;
    }

    if (holdingPlaceable && rayResult?.place && rayResult.place.by > BEDROCK_Y) {
      const previewHex = placeKind === 'torchKit' ? 0xfbbf24 : 0x38bdf8;
      this.placePreviewMat.color.setHex(previewHex);
      this.placePreviewFillMat.color.setHex(previewHex);
      this.placePreviewMesh.visible = true;
      this.placePreviewMesh.position.set(
        rayResult.place.bx,
        rayResult.place.centerWorldY,
        rayResult.place.bz,
      );
    } else {
      this.placePreviewMesh.visible = false;
    }
  }

  public triggerMine(): void {
    if (this.uiPaused || this.state.mounted || this.postLandGraceTimer > 0 || this.player.attackTimer > 0) return;
    this.player.attackTimer = 0.3;
    this.executeMiningSwing('main');
  }

  private executeMiningSwing(_hand: 'main' | 'off'): void {
    if (this.uiPaused || this.state.mounted || this.postLandGraceTimer > 0) return;
    const pickStats = getPickaxeStats(this.state.equippedPickaxe);

    if (this.locationMode === 'cave' && this.activeCave) {
      const golem = this.activeCave.beasts.find(
        (b) => b.alive && b.kind === 'golem' && Math.hypot(b.x - this.player.x, b.z - this.player.z) < 4.5,
      );
      if (golem) {
        this.combatHoldTimer = COMBAT_HOLD_SECONDS;
        const totalDmg = Math.round(this.getAttackDamage() * 0.75 + pickStats.golemDamageBonus * 1.5);
        golem.hp -= totalDmg;
        golem.hitFlash = 0.18;
        gameAudio.playMineRock(true);
        if (golem.hp <= 0) {
          this.handleCaveBeastDefeated(golem);
        } else {
          this.callbacks.onToast(
            `${pickStats.label} cracks ${golem.name} for ${totalDmg} DMG (${Math.max(1, Math.round(golem.hp))}/${golem.maxHp} HP)`,
          );
        }
        this.updateDynamicAudio(0);
        this.emitHud();
        this.saveProgress();
        return;
      }

      const nearestOre = this.findTargetResourceNode(this.activeCave.ores, MINING_REACH_METERS);
      if (nearestOre) {
        this.player.yaw = Math.atan2(nearestOre.x - this.player.x, nearestOre.z - this.player.z);
        this.strikeResourceNode(nearestOre);
        this.emitHud();
        this.saveProgress();
        return;
      }

      const target = this.getTargetVoxelForMining();
      if (
        canPerformTerrainMine({
          uiPaused: this.uiPaused,
          mounted: this.state.mounted,
          postLandGraceTimer: this.postLandGraceTimer,
          hasAimedHit: Boolean(target),
          explicitMine: true,
        }) &&
        target
      ) {
        this.strikeVoxelBlock(target.bx, target.by, target.bz);
      }
      this.emitHud();
      this.saveProgress();
      return;
    }

    if (this.locationMode === 'dungeon' && this.activeDungeon) {
      const golem = this.activeDungeon.monsters.find(
        (m) => m.alive && m.name.includes('Golem') && Math.hypot(m.x - this.player.x, m.z - this.player.z) < 4.6,
      );
      if (golem) {
        this.combatHoldTimer = COMBAT_HOLD_SECONDS;
        const totalDmg = Math.round(
          this.getAttackDamage() * 0.75 +
            pickStats.golemDamageBonus * 1.5 +
            this.getSkillBonuses().miningPowerBonus * 6,
        );
        golem.hp -= totalDmg;
        golem.hitFlash = 0.18;
        gameAudio.playMineRock(true);
        if (golem.hp <= 0) {
          golem.alive = false;
          golem.rig.root.visible = false;
          this.state.coins += 10;
          this.state.itemCounts.crystal += 1;
          this.callbacks.onToast(`Shattered ${golem.name} with ${pickStats.label}! (+10 Coins, +1 Crystal, +45 XP)`);
          this.awardXp(45);
          this.recordBountyKillEvent({ kind: 'dungeon_boss', isBoss: true, enemyName: golem.name });
        } else {
          this.callbacks.onToast(`${pickStats.label} chips ${golem.name} (${Math.max(1, Math.round(golem.hp))}/${golem.maxHp} HP)`);
        }
        this.updateDynamicAudio(0);
        this.emitHud();
        this.saveProgress();
        return;
      }

      const target = this.getTargetVoxelForMining();
      if (
        canPerformTerrainMine({
          uiPaused: this.uiPaused,
          mounted: this.state.mounted,
          postLandGraceTimer: this.postLandGraceTimer,
          hasAimedHit: Boolean(target),
          explicitMine: true,
        }) &&
        target
      ) {
        this.strikeVoxelBlock(target.bx, target.by, target.bz);
      }
      this.emitHud();
      this.saveProgress();
      return;
    }

    if (this.locationMode === 'interior') {
      const target = this.getTargetVoxelForMining();
      if (
        canPerformTerrainMine({
          uiPaused: this.uiPaused,
          mounted: this.state.mounted,
          postLandGraceTimer: this.postLandGraceTimer,
          hasAimedHit: Boolean(target),
          explicitMine: true,
        }) &&
        target
      ) {
        this.strikeVoxelBlock(target.bx, target.by, target.bz);
      }
      this.emitHud();
      this.saveProgress();
      return;
    }

    const nearestNode = this.findTargetResourceNode(this.resourceNodes, MINING_REACH_METERS);
    if (nearestNode) {
      this.player.yaw = Math.atan2(nearestNode.x - this.player.x, nearestNode.z - this.player.z);
      this.strikeResourceNode(nearestNode);
      this.emitHud();
      this.saveProgress();
      return;
    }

    const nearestRock = this.findTargetChunkRock(MINING_REACH_METERS);
    if (nearestRock) {
      this.strikeChunkRock(nearestRock);
      this.emitHud();
      this.saveProgress();
      return;
    }

    const target = this.getTargetVoxelForMining();
    if (
      canPerformTerrainMine({
        uiPaused: this.uiPaused,
        mounted: this.state.mounted,
        postLandGraceTimer: this.postLandGraceTimer,
        hasAimedHit: Boolean(target),
        explicitMine: true,
      }) &&
      target
    ) {
      this.strikeVoxelBlock(target.bx, target.by, target.bz);
    }
    this.emitHud();
    this.saveProgress();
  }

  private strikeResourceNode(node: RuntimeResourceNode): void {
    if (node.cooldown > 0) return;
    if (node.kind === 'herb' || node.kind === 'wheat' || node.kind === 'pumpkin' || node.kind === 'crate') {
      this.harvestResourceNode(node);
      return;
    }
    const isOre = this.isOreKind(node.kind);
    const pickStats = getPickaxeStats(this.state.equippedPickaxe);
    const bonuses = this.getSkillBonuses();
    const step = pickStats.miningPower + bonuses.miningPowerBonus;
    node.hitsLeft = Math.max(0, node.hitsLeft - step);
    if (node.kind === 'wood') {
      gameAudio.playChopWood();
    } else {
      gameAudio.playMineRock(node.kind === 'crystal' || node.kind === 'mythril' || node.kind === 'goldOre');
    }
    if (node.hitsLeft > 0) {
      const ratio = 0.72 + (node.hitsLeft / Math.max(1, node.maxHits)) * 0.28;
      this.setResourceNodeVisual(node, true, ratio);
      this.callbacks.onToast(
        isOre
          ? `Mining ${node.kind} with ${pickStats.label} (${node.maxHits - node.hitsLeft}/${node.maxHits} — strike again!)`
          : `Mining ${node.kind} with ${pickStats.label} (${node.maxHits - node.hitsLeft}/${node.maxHits} — strike again!)`,
      );
      return;
    }
    this.harvestResourceNode(node);
  }

  private harvestResourceNode(node: RuntimeResourceNode): void {
    node.cooldown = node.kind === 'crate' ? 9999 : 34;
    node.hitsLeft = node.maxHits;
    if (node.kind === 'crate') {
      this.setResourceNodeVisual(node, false, 1);
    } else if (node.instancedRefs) {
      this.setResourceNodeVisual(node, node.kind !== 'herb', 0.5);
    } else {
      node.mesh.scale.multiplyScalar(0.5);
    }

    const bonuses = this.getSkillBonuses();

    if (this.isOreKind(node.kind)) {
      const res = computeOreHarvest(node.kind, this.state.equippedPickaxe, Math.random());
      const skillBonusOre = bonuses.bonusOreChance > 0 && Math.random() < bonuses.bonusOreChance;
      gameAudio.playMineRock(node.kind === 'crystal' || node.kind === 'mythril' || node.kind === 'goldOre');
      this.state.itemCounts.stone += res.stone + (skillBonusOre && node.kind === 'stone' ? 1 : 0);
      this.state.itemCounts.coal += res.coal + (skillBonusOre && node.kind === 'coal' ? 1 : 0);
      this.state.itemCounts.iron += res.iron + (skillBonusOre && node.kind === 'iron' ? 1 : 0);
      this.state.itemCounts.goldOre += res.goldOre + (skillBonusOre && node.kind === 'goldOre' ? 1 : 0);
      this.state.itemCounts.crystal += res.crystal + (skillBonusOre && node.kind === 'crystal' ? 1 : 0);
      this.state.itemCounts.mythril += res.mythril + (skillBonusOre && node.kind === 'mythril' ? 1 : 0);
      this.state.coins += res.coins;
      this.state.oresMined += 1;

      const gains: string[] = [];
      if (res.mythril > 0) gains.push(`+${res.mythril + (skillBonusOre && node.kind === 'mythril' ? 1 : 0)} Mythril Ore`);
      if (res.goldOre > 0) gains.push(`+${res.goldOre + (skillBonusOre && node.kind === 'goldOre' ? 1 : 0)} Gold Ore`);
      if (res.crystal > 0) gains.push(`+${res.crystal + (skillBonusOre && node.kind === 'crystal' ? 1 : 0)} Mana Crystal`);
      if (res.iron > 0) gains.push(`+${res.iron + (skillBonusOre && node.kind === 'iron' ? 1 : 0)} Iron Ore`);
      if (res.coal > 0) gains.push(`+${res.coal + (skillBonusOre && node.kind === 'coal' ? 1 : 0)} Coal`);
      if (res.stone > 0) gains.push(`+${res.stone + (skillBonusOre && node.kind === 'stone' ? 1 : 0)} Stone`);
      if (res.coins > 0) gains.push(`+${res.coins} Coins`);
      const bonusNote = res.bonusTriggered || skillBonusOre ? ' · Bonus Yield!' : '';
      const xp = node.kind === 'mythril' || node.kind === 'crystal' ? 28 : 16;
      this.callbacks.onToast(`Mined ${node.kind} vein (${gains.join(', ')}${bonusNote})`);
      this.state.quests[0].done = true;
      this.awardXp(xp);
      this.addHardWorkEffort(node.kind === 'mythril' || node.kind === 'crystal' ? 16 : 10);
      return;
    }

    if (node.kind === 'wood') {
      gameAudio.playChopWood();
      this.state.itemCounts.wood += 2;
      this.callbacks.onToast('Felled Timber (+2 Wood Logs, +10 XP)');
      this.awardXp(10);
      this.addHardWorkEffort(8);
    } else if (node.kind === 'herb') {
      gameAudio.playGather();
      this.state.itemCounts.herb += 2;
      this.callbacks.onToast('Foraged Highland Herbs (+2 Herbs, +10 XP)');
      this.awardXp(10);
      this.addHardWorkEffort(7);
    } else if (node.kind === 'wheat') {
      gameAudio.playGather();
      this.state.itemCounts.wheat += 2;
      this.state.coins += 3;
      this.callbacks.onToast('Harvested Golden Wheat (+2 Wheat, +3 Coins, +10 XP)');
      this.awardXp(10);
      this.addHardWorkEffort(7);
    } else if (node.kind === 'pumpkin') {
      gameAudio.playGather();
      this.state.itemCounts.pumpkin += 1;
      this.state.coins += 4;
      this.callbacks.onToast('Harvested Farm Pumpkin (+1 Pumpkin, +4 Coins, +10 XP)');
      this.awardXp(10);
      this.addHardWorkEffort(7);
    } else if (node.kind === 'crate') {
      gameAudio.playCoins();
      const spec = getCacheRewardSpec(node.cacheVariant ?? 'crate');
      for (let gi = 0; gi < this.cacheGlints.length; gi++) {
        if (this.cacheGlints[gi].nodeId === node.id) {
          this.cacheGlints.splice(gi, 1);
          break;
        }
      }
      this.state.coins += spec.coins;
      this.state.itemCounts.wood += spec.wood;
      this.state.itemCounts.iron += spec.iron;
      this.state.itemCounts.coal += spec.coal;
      this.state.itemCounts.goldOre += spec.goldOre;
      this.state.itemCounts.crystal += spec.crystal;
      this.state.itemCounts.herb += spec.herb;
      this.state.itemCounts.cookedMeat += spec.cookedMeat;
      if (spec.healHp > 0) {
        this.state.hp = Math.min(this.state.maxHp, this.state.hp + spec.healHp);
      }
      this.visualFx.spawnBurstParticles(
        node.x,
        this.fastGroundY(node.x, node.z, 0.6),
        node.z,
        node.cacheVariant === 'shrineOffering' ? 0x5eead4 : node.cacheVariant === 'shoreSalvage' ? 0x38bdf8 : 0xfbbf24,
        0xfef08a,
        10,
        'heal',
        1.1,
      );
      let bonus = '';
      if (!this.state.unlockedBooks.includes('smithing')) {
        this.state.unlockedBooks.push('smithing');
        bonus = ' + Master Smithing Codex!';
      }
      if (Math.random() < (spec.kind === 'relicChest' ? 0.5 : 0.35)) {
        this.state.skillBooksLootedCount += 1;
        const tomeRes = this.grantSkillFromBookDiscovery('Found Cache Skill Tome', spec.kind === 'relicChest' ? 'rare' : 'common');
        bonus += ` · ${tomeRes}!`;
      }
      const lootParts: string[] = [`+${spec.coins} Coins`];
      if (spec.wood > 0) lootParts.push(`+${spec.wood} Wood`);
      if (spec.iron > 0) lootParts.push(`+${spec.iron} Iron`);
      if (spec.coal > 0) lootParts.push(`+${spec.coal} Coal`);
      if (spec.goldOre > 0) lootParts.push(`+${spec.goldOre} Gold`);
      if (spec.crystal > 0) lootParts.push(`+${spec.crystal} Crystal`);
      if (spec.herb > 0) lootParts.push(`+${spec.herb} Herb`);
      if (spec.cookedMeat > 0) lootParts.push(`+${spec.cookedMeat} Meat`);
      if (spec.healHp > 0) lootParts.push(`+${spec.healHp} HP`);
      this.callbacks.onToast(`${spec.toastTitle} (${lootParts.join(', ')}${bonus})`);
      this.awardXp(spec.xp);
      this.addHardWorkEffort(14);
    }
    this.state.quests[0].done = true;
  }

  private tameTargetCreature(animal?: RuntimeAnimal, fantasy?: RuntimeFantasyCreature): void {
    if (this.tamedPets.length >= MAX_TAMED_PETS) {
      this.callbacks.onToast('Max 3 tamed companions can accompany you at once.');
      return;
    }
    const kind = (fantasy ? fantasy.kind : animal?.kind) as TamedPetKind | undefined;
    if (!kind) return;
    const profile = getTamingProfile(kind);
    const bait = pickBestAvailableBait(kind, this.state.itemCounts);
    if (!bait) {
      this.callbacks.onToast(`Carry bait (${profile.preferredBaits.join(', ')}) to tame ${profile.tierLabel}.`);
      return;
    }
    const label = fantasy ? fantasy.label : getAnimalStats(animal!.kind).label;
    const hp = fantasy ? fantasy.hp : animal!.hp;
    const maxHp = fantasy ? fantasy.maxHp : animal!.maxHp;
    const staggered = (fantasy ? fantasy.staggerTimer ?? 0 : animal?.staggerTimer ?? 0) > 0;
    const matchesCurrent =
      this.activeTaming &&
      ((animal && this.activeTaming.animal === animal) || (fantasy && this.activeTaming.fantasy === fantasy));
    const currentTrust = matchesCurrent ? this.activeTaming!.trust : 0;

    const res = stepTamingAttempt({
      kind,
      currentTrust,
      hpRatio: Math.max(0, Math.min(1, hp / Math.max(1, maxHp))),
      staggered,
      bait,
    });

    if (res.gain > 0) {
      this.state.itemCounts[bait] = Math.max(0, (this.state.itemCounts[bait] ?? 0) - 1);
    }

    if (res.aggroResistSec > 0) {
      if (animal) {
        animal.aggroResistTimer = Math.max(animal.aggroResistTimer ?? 0, res.aggroResistSec);
        animal.aggro = false;
      }
      if (fantasy) {
        fantasy.aggroResistTimer = Math.max(fantasy.aggroResistTimer ?? 0, res.aggroResistSec);
        fantasy.ai.phase = 'cooldown';
        fantasy.ai.phaseTimer = Math.max(fantasy.ai.phaseTimer, res.aggroResistSec);
        fantasy.rig.telegraphRing.visible = false;
      }
    }

    const tx = fantasy ? fantasy.x : animal!.x;
    const tz = fantasy ? fantasy.z : animal!.z;
    const ty = this.fastGroundY(tx, tz, 0.8);

    if (!res.tamed) {
      this.activeTaming = {
        targetType: fantasy ? 'fantasy' : 'animal',
        animal,
        fantasy,
        kind,
        label,
        trust: res.nextTrust,
      };
      this.visualFx.spawnHealBurst(tx, ty, tz, res.gain);
      this.callbacks.onToast(
        res.feedback ??
          `${label} trust ${Math.round(res.nextTrust)}% (${profile.tierLabel} · +${res.gain} from ${bait})`,
      );
      this.emitHud();
      return;
    }

    // Complete tame!
    this.activeTaming = null;
    if (animal) {
      animal.alive = false;
      animal.aggro = false;
      animal.respawnTimer = 65;
      animal.rig.root.visible = false;
    } else if (fantasy) {
      fantasy.alive = false;
      fantasy.rig.root.visible = false;
      fantasy.rig.telegraphRing.visible = false;
    }

    const names: Readonly<Record<TamedPetKind, ReadonlyArray<string>>> = {
      wolf: ['Fenris', 'Ashfang', 'Shadowclaw'],
      fox: ['Ember', 'Russet', 'Vulpis'],
      dog: ['Bramwell', 'Barkley', 'Scout'],
      boar: ['Tusker', 'Bramble', 'Ironback'],
      mana_wisp: ['Lumen', 'Aether', 'Celes'],
      shadow_stalker: ['Nyx', 'Umbra', 'Vesper'],
      rune_guardian: ['Aegis', 'Runestone', 'Bastion'],
      horned_dire_beast: ['Stormhorn', 'Boreal', 'Gorgon'],
    };
    const pool = names[kind];
    const petName = pool[this.tamedPets.length % pool.length];
    const newPet: RuntimeTamedPet = {
      id: `pet_${Date.now()}_${this.tamedPets.length}`,
      kind,
      name: petName,
      hp: profile.baseMaxHp,
      maxHp: profile.baseMaxHp,
      dangerTier: profile.dangerTier,
      bond: 22,
      mood: 88,
      stamina: 100,
      command: 'follow',
      x: this.player.x,
      z: this.player.z,
      yaw: this.player.yaw,
      attackCd: 0,
      lastPetAtSec: -999,
      petHopTimer: 0,
      animState: createQuadrupedAnimState(this.player.x, this.player.z, this.player.yaw),
    };
    this.tamedPets.push(newPet);
    this.rebuildTamedPets();
    this.state.quests[0].done = true;
    this.visualFx.spawnHealBurst(this.player.x, this.player.worldY + 1.4, this.player.z, 0);
    gameAudio.playTame();
    this.callbacks.onToast(`Tamed ${petName} (${profile.tierLabel})! Use Pack controls to pet or command.`);
    this.emitHud();
    this.saveProgress();
  }

  public petCompanion(petId: string): void {
    const pet = this.tamedPets.find((p) => p.id === petId);
    if (!pet) return;
    if (Math.hypot(pet.x - this.player.x, pet.z - this.player.z) > 6.5) {
      this.callbacks.onToast(`Move closer to ${pet.name} to pet them (or Recall).`);
      return;
    }
    const nowSec = performance.now() / 1000;
    const res = applyPetting(pet, pet.lastPetAtSec ?? -999, nowSec);
    if (!res.allowed) {
      this.callbacks.onToast(`${pet.name} is still happy! (${Math.ceil(res.cooldownLeft)}s)`);
      return;
    }
    pet.lastPetAtSec = nowSec;
    pet.bond = res.bond;
    pet.mood = res.mood;
    pet.stamina = res.stamina;
    pet.hp = res.hp;
    pet.petHopTimer = 0.65;
    const py = this.locationMode === 'world' ? this.fastGroundY(pet.x, pet.z, 1.2) : this.player.worldY + 1.2;
    this.visualFx.spawnHealBurst(pet.x, py, pet.z, res.bondGain);
    gameAudio.playTame();
    this.callbacks.onToast(`Petted ${pet.name}! Bond +${res.bondGain} (${pet.bond}/100) · Mood ${pet.mood}%`);
    this.emitHud();
    this.saveProgress();
  }

  public commandPets(cmd: PetCommand, petId?: string): void {
    const targets = petId ? this.tamedPets.filter((p) => p.id === petId) : this.tamedPets;
    if (targets.length === 0) return;
    targets.forEach((pet, idx) => {
      if (cmd === 'recall') {
        pet.command = 'follow';
        pet.guardX = undefined;
        pet.guardZ = undefined;
        pet.parkedForTravel = false;
        const backAng = this.player.yaw + (idx - 1) * 0.7;
        pet.x = this.player.x - Math.sin(backAng) * 2.5;
        pet.z = this.player.z - Math.cos(backAng) * 2.5;
        const gy = this.locationMode === 'world' ? this.fastGroundY(pet.x, pet.z, 0.02) : this.player.worldY;
        const root = pet.fantasyRig ? pet.fantasyRig.root : pet.rig?.root;
        if (root) {
          root.visible = true;
          root.position.set(pet.x, gy, pet.z);
        }
      } else if (cmd === 'stay') {
        pet.command = 'stay';
        pet.guardX = pet.x;
        pet.guardZ = pet.z;
      } else {
        pet.command = cmd;
      }
    });
    gameAudio.playUiClick();
    const label =
      cmd === 'recall'
        ? 'Whistled pack to your side!'
        : cmd === 'stay'
          ? 'Pack holding position & guarding.'
          : cmd === 'attack'
            ? 'Pack ordered to engage threats!'
            : 'Pack following.';
    this.callbacks.onToast(label);
    this.emitHud();
    this.saveProgress();
  }

  public releasePet(petId: string): void {
    const idx = this.tamedPets.findIndex((p) => p.id === petId);
    if (idx < 0) return;
    const pet = this.tamedPets[idx];
    const rx = this.player.x + Math.sin(this.player.yaw) * 6;
    const rz = this.player.z + Math.cos(this.player.yaw) * 6;
    this.tamedPets.splice(idx, 1);
    this.rebuildTamedPets();
    // Return a matching calm wild counterpart back to the world biome/pack cleanly
    const isFantasy =
      pet.kind === 'mana_wisp' ||
      pet.kind === 'shadow_stalker' ||
      pet.kind === 'rune_guardian' ||
      pet.kind === 'horned_dire_beast';
    if (!isFantasy && this.locationMode === 'world' && this.textures) {
      const stats = getAnimalStats(pet.kind as AnimalKind);
      const rig = createAnimalRig(pet.kind as AnimalKind, this.textures.contactShadow);
      const hpSprite = createEntityHpSprite(stats.label, stats.maxHp, stats.maxHp, stats.barHeight, false);
      rig.root.add(hpSprite);
      rig.root.position.set(rx, this.fastGroundY(rx, rz, 0.02), rz);
      this.entitiesGroup.add(rig.root);
      this.worldAnimals.push({
        id: `released_animal_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        kind: pet.kind as AnimalKind,
        x: rx,
        z: rz,
        homeX: rx,
        homeZ: rz,
        yaw: this.player.yaw,
        phase: Math.random() * Math.PI * 2,
        radius: 0.9,
        speed: pet.kind === 'wolf' ? 3.2 : 2.6,
        hp: stats.maxHp,
        maxHp: stats.maxHp,
        alive: true,
        respawnTimer: 0,
        hitFlash: 0,
        aggro: false,
        attackCd: 0,
        rig,
        animState: createQuadrupedAnimState(rx, rz, this.player.yaw),
        hpSprite,
      });
    }
    this.callbacks.onToast(`Released ${pet.name} back into the wild.`);
    this.emitHud();
    this.saveProgress();
  }

  public triggerInteract(): void {
    const target = this.findNearestInteractable();
    if (!target) {
      this.callbacks.onToast('Move closer to a villager, building door, cave mouth, beast, or resource.');
      return;
    }

    if (target.kind === 'interiorExit') {
      this.exitInterior();
      return;
    }
    if (target.kind === 'interiorChest' && this.activeInterior) {
      if (!this.activeInterior.hasChest || this.activeInterior.chestOpened) {
        this.callbacks.onToast('This storage chest is empty.');
        return;
      }
      this.activeInterior.chestOpened = true;
      this.openedInteriorChests.add(this.activeInterior.id);
      if (this.activeInterior.visual.chestLid) {
        this.activeInterior.visual.chestLid.rotation.x = -0.75;
      }
      this.state.coins += 14;
      this.state.itemCounts.wood += 2;
      this.state.itemCounts.tonic += 1;
      let extraBook = '';
      if (!this.state.unlockedBooks.includes('alchemy') && this.activeInterior.kind === 'tavern') {
        this.state.unlockedBooks.push('alchemy');
        extraBook = ' · Found Herbalist & Alchemy Folio!';
      }
      gameAudio.playCoins();
      this.callbacks.onToast(`Opened Interior Chest (+14 Coins, +1 Tonic, +2 Wood${extraBook})`);
      this.awardXp(25);
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (target.kind === 'interiorBench') {
      this.state.quests[1].done = true;
      gameAudio.playUiClick();
      this.callbacks.onOpenCraftingModal();
      return;
    }
    if (target.kind === 'interiorBed') {
      this.state.hp = this.state.maxHp;
      const nextDayIndex = Math.floor(this.state.worldTimeSec / GAME_DAY_SECONDS) + 1;
      this.state.worldTimeSec = nextDayIndex * GAME_DAY_SECONDS;
      this.state.atmoIndex = 0;
      this.updateWeatherSystem(0.016, true);
      gameAudio.playSleep();
      gameAudio.speak('Rested deeply until dawn. Strength restored.', { speakerId: 'narrator' });
      this.callbacks.onToast(
        `Slept until Day ${nextDayIndex + 1} Dawn — Full HP restored!`,
      );
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (target.kind === 'interiorStove') {
      gameAudio.playCook();
      if (this.state.itemCounts.rawMeat > 0) {
        this.state.itemCounts.rawMeat -= 1;
        this.state.itemCounts.cookedMeat += 1;
        this.state.quests[0].done = true;
        this.callbacks.onToast('Grilled Raw Meat into Roasted Prime Steak (+1 Cooked Steak)');
      } else if (this.state.itemCounts.pumpkin > 0) {
        this.state.itemCounts.pumpkin -= 1;
        this.state.hunger = Math.min(this.state.maxHunger, this.state.hunger + 40);
        this.state.hp = Math.min(this.state.maxHp, this.state.hp + 45);
        this.state.coins += 6;
        this.callbacks.onToast('Cooked Honey Pumpkin Pie (+40 Hunger, +45 HP, +6 Coins)');
      } else if (this.state.itemCounts.wheat > 0) {
        this.state.itemCounts.wheat -= 1;
        this.state.itemCounts.bread += 1;
        this.callbacks.onToast('Baked Golden Wheat into Warm Hearth Bread (+1 Bread)');
      } else if (this.state.itemCounts.iron > 0) {
        this.state.itemCounts.iron -= 1;
        this.state.coins += 10;
        this.callbacks.onToast('Smelted Iron Ingot at the Hearth (+10 Coins)');
      } else {
        this.state.hp = Math.min(this.state.maxHp, this.state.hp + 15);
        this.callbacks.onToast('Warmed up beside the crackling hearth (+15 HP)');
      }
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (target.kind === 'caveExit') {
      this.exitCave();
      return;
    }
    if (target.kind === 'caveChest' && target.caveChest) {
      const ch = target.caveChest;
      if (ch.opened) {
        this.callbacks.onToast('This subterranean chest has already been looted.');
        return;
      }
      ch.opened = true;
      this.openedCaveChests.add(ch.id);
      ch.mesh.scale.set(1, 0.62, 1);
      this.state.coins += 28;
      this.state.itemCounts.goldOre += 2;
      this.state.itemCounts.crystal += 2;
      this.state.itemCounts.mythril += 1;
      this.state.skillBooksLootedCount += 1;
      const caveTomeMsg = this.grantSkillFromBookDiscovery('Ancient Cavern Skill Tome', Math.random() < 0.35 ? 'epic' : 'rare');
      gameAudio.playCoins();
      this.callbacks.onToast(
        `Looted Rare Cavern Chest! (+28 Coins, +2 Gold Ore, +2 Crystal, +1 Mythril) · ${caveTomeMsg}`,
      );
      this.awardXp(45);
      this.addHardWorkEffort(20);
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (target.kind === 'caveOre' && target.node) {
      this.strikeResourceNode(target.node);
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (target.kind === 'caveGate' && target.gate) {
      this.enterDungeon(target.gate);
      return;
    }
    if (target.kind === 'dungeonExit') {
      this.exitDungeon();
      return;
    }
    if (target.kind === 'dungeonChest' && this.activeDungeon) {
      if (this.activeDungeon.chestClaimed) return;
      this.activeDungeon.chestClaimed = true;
      if (this.activeDungeon.visual.chestLid) {
        this.activeDungeon.visual.chestLid.rotation.x = -0.8;
      }
      const meta = DUNGEON_META[this.activeDungeon.rank];
      const keyMult = this.state.itemCounts.dungeonKey > 0 ? 1.25 : 1;
      const coinsEarned = Math.round(meta.rewardCoins * keyMult);
      this.state.coins += coinsEarned;
      this.state.itemCounts.crystal += meta.rewardCrystals;
      this.state.itemCounts.goldOre += meta.rewardGold;
      this.state.itemCounts.mythril += meta.rewardMythril + (this.state.itemCounts.dungeonKey > 0 ? 1 : 0);
      this.state.itemCounts.iron += 3;
      this.state.dungeonsCleared += 1;
      this.state.quests[3].done = true;

      let bookMsg = '';
      if (!this.state.unlockedBooks.includes('arcane')) {
        this.state.unlockedBooks.push('arcane');
        bookMsg = ' + Unlocked Arcane Dungeon Grimoire!';
      }
      this.state.skillBooksLootedCount += 1;
      const dungeonBookTier: RollableSkillTier =
        this.activeDungeon.rank === 'god' || this.activeDungeon.rank === 'legendary'
          ? 'god'
          : this.activeDungeon.rank === 'epic'
            ? 'legendary'
            : this.activeDungeon.rank === 'rare'
              ? 'epic'
              : 'rare';
      const dungeonSkillMsg = this.grantSkillFromBookDiscovery(`${meta.rarityLabel} Skill Tome`, dungeonBookTier);
      gameAudio.playCoins();
      gameAudio.speak(`${meta.rarityLabel} Gate cleared!`, { speakerId: 'narrator' });
      this.callbacks.onToast(
        `${meta.rarityLabel} Cleared! +${coinsEarned} Coins, +${meta.rewardCrystals} Crystals, +${meta.rewardGold} Gold${meta.rewardMythril > 0 ? `, +${meta.rewardMythril} Mythril` : ''}${bookMsg} · ${dungeonSkillMsg}`,
      );
      const xpByRank: Record<DungeonRank, number> = {
        common: 120,
        rare: 220,
        epic: 420,
        legendary: 750,
        god: 1400,
      };
      this.awardXp(xpByRank[this.activeDungeon.rank]);
      this.addHardWorkEffort(55);
      this.unlockHiddenSkill('Clearing a Dungeon Gate');
      this.emitHud();
      this.saveProgress();
      return;
    }

    if (target.kind === 'caveEntrance' && target.caveEntrance) {
      this.enterCave(target.caveEntrance);
      return;
    }
    if (target.kind === 'door' && target.door) {
      this.enterInterior(target.door);
      return;
    }
    if (target.kind === 'gate' && target.gate) {
      this.enterDungeon(target.gate);
      return;
    }
    if (target.kind === 'campfireCook') {
      gameAudio.playCook();
      if (this.state.itemCounts.rawMeat > 0) {
        this.state.itemCounts.rawMeat -= 1;
        this.state.itemCounts.cookedMeat += 1;
        this.state.quests[0].done = true;
        this.callbacks.onToast('Roasted Raw Meat over Campfire (+1 Roasted Prime Steak)');
      } else if (this.state.itemCounts.wheat > 0) {
        this.state.itemCounts.wheat -= 1;
        this.state.itemCounts.bread += 1;
        this.callbacks.onToast('Baked Hearth Bread over Campfire (+1 Bread)');
      } else {
        this.state.hp = Math.min(this.state.maxHp, this.state.hp + 18);
        this.callbacks.onToast('Warmed up beside the glowing campfire (+18 HP)');
      }
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (target.kind === 'tameAnimal' && (target.animal || target.fantasy)) {
      this.tameTargetCreature(target.animal, target.fantasy);
      return;
    }
    if (target.kind === 'petCompanion' && target.petId) {
      this.petCompanion(target.petId);
      return;
    }
    if (target.kind === 'shrineBuild') {
      this.state.hp = this.state.maxHp;
      gameAudio.playHeal();
      this.callbacks.onToast('Blessed at Healing Shrine — Full HP restored!');
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (target.kind === 'skillBook' && target.skillBook) {
      const book = target.skillBook;
      book.collected = true;
      book.bookMesh.visible = false;
      if (!this.state.foundSkillBookIds.includes(book.id)) {
        this.state.foundSkillBookIds = [...this.state.foundSkillBookIds, book.id];
      }
      const learnedMsg = this.grantSkillFromBookDiscovery(book.title, book.tier);
      this.awardXp(30);
      this.addHardWorkEffort(12);
      this.callbacks.onToast(`Found Skill Book! Awakened ${learnedMsg}`);
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (target.kind === 'berry' && target.berry) {
      target.berry.available = false;
      target.berry.respawnTimer = 28;
      target.berry.dot.visible = false;
      const extraBerry = (this.state.skillRanks.foragersFeast ?? 0) > 0 ? 1 : 0;
      this.state.itemCounts.berry += 1 + extraBerry;
      this.state.coins += 2;
      if (this.state.itemCounts.berry >= 2) {
        this.state.quests[0].done = true;
      }
      gameAudio.playGather();
      this.callbacks.onToast(`Gathered Wild Berries (${this.state.itemCounts.berry} collected, +2 Coins)`);
      this.awardXp(8);
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (target.kind === 'resource' && target.node) {
      this.strikeResourceNode(target.node);
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (target.kind === 'carriage') {
      this.state.carriageInspected = true;
      this.state.girlFound = true;
      this.state.quests[2].done = true;
      this.awardXp(40);
      gameAudio.speak(
        'A surviving young girl huddled behind the broken crates, wide-eyed as the Wall of North lowers his blade.',
        { speakerId: 'narrator' },
      );
      this.callbacks.onClimaxTriggered();
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (target.kind === 'disembarkVessel') {
      const v = this.vessels.find((item) => item.id === this.activeVesselId);
      if (v) {
        const spot = findSafeDisembarkSpot(
          v.x,
          v.z,
          v.yaw,
          (wx, wz) => getWaterDepthMeters(wx, wz, this.worldSeed),
        );
        this.player.x = spot.x;
        this.player.z = spot.z;
        this.player.worldY = spot.inWater
          ? WATER_LEVEL - 0.55
          : this.sampleWorldGroundY(spot.x, spot.z) + 0.05;
        this.player.vy = 0;
        this.player.grounded = !spot.inWater;
        v.speed = 0;
      }
      this.activeVesselId = null;
      this.vesselStuckTimer = 0;
      this.vesselBoostBurstTimer = 0;
      this.cameraHorizonRoll = 0;
      this.camera.rotation.z = 0;
      this.camFollowState.initialized = false;
      this.tamedPets.forEach((p, idx) => {
        if (p.command !== 'stay') {
          p.parkedForTravel = false;
          p.x = this.player.x - Math.sin(this.player.yaw + (idx - 1) * 0.7) * 2.4;
          p.z = this.player.z - Math.cos(this.player.yaw + (idx - 1) * 0.7) * 2.4;
        }
      });
      this.clearCombatTransientFlags();
      this.clearLookAndPointerState();
      gameAudio.playUiClick();
      this.callbacks.onToast(v ? `Left the helm of ${v.name}.` : 'Disembarked.');
      this.emitHud();
      return;
    }
    if (target.kind === 'exitCarriage') {
      const c = this.carriages.find((item) => item.id === this.activeCarriageId);
      if (c) {
        const rightX = Math.cos(c.yaw);
        const rightZ = -Math.sin(c.yaw);
        this.player.x = c.x + rightX * 2.2;
        this.player.z = c.z + rightZ * 2.2;
        this.player.worldY = this.sampleWorldGroundY(this.player.x, this.player.z) + 0.05;
        this.player.vy = 0;
        this.player.grounded = true;
        c.speed = 0;
      }
      this.activeCarriageId = null;
      this.tamedPets.forEach((p, idx) => {
        if (p.command !== 'stay') {
          p.parkedForTravel = false;
          p.x = this.player.x - Math.sin(this.player.yaw + (idx - 1) * 0.7) * 2.4;
          p.z = this.player.z - Math.cos(this.player.yaw + (idx - 1) * 0.7) * 2.4;
        }
      });
      this.clearCombatTransientFlags();
      this.clearLookAndPointerState();
      gameAudio.playUiClick();
      this.callbacks.onToast(c ? `Stepped down from ${c.name}.` : 'Exited carriage.');
      this.emitHud();
      return;
    }
    if (target.kind === 'boardCarriage' && target.carriage) {
      this.state.mounted = false;
      this.activeVesselId = null;
      this.clearCombatTransientFlags();
      this.clearLookAndPointerState();
      this.activeCarriageId = target.carriage.id;
      this.tamedPets.forEach((p) => {
        p.parkedForTravel = true;
      });
      this.player.x = target.carriage.x;
      this.player.z = target.carriage.z;
      this.player.worldY = target.carriage.y + 1.1;
      this.player.yaw = target.carriage.yaw + Math.PI;
      this.player.vy = 0;
      this.player.grounded = true;
      gameAudio.playUiClick();
      this.callbacks.onToast(`Driving ${target.carriage.name}. Pack waits safely nearby.`);
      this.emitHud();
      return;
    }
    if (target.kind === 'boardVessel' && target.vessel) {
      const v = target.vessel;
      this.state.mounted = false;
      this.activeCarriageId = null;
      this.clearCombatTransientFlags();
      this.clearLookAndPointerState();
      this.activeVesselId = v.id;
      this.vesselStuckTimer = 0;
      this.vesselBoostBurstTimer = 0;
      this.tamedPets.forEach((p) => {
        p.parkedForTravel = true;
      });
      const seat = computeVesselSeatWorldPos(v, v.seatLocal);
      this.player.x = seat.x;
      this.player.z = seat.z;
      this.player.worldY = seat.y;
      this.player.yaw = seat.yaw;
      this.camYaw = v.yaw;
      this.camFollowState.initialized = false;
      this.player.vy = 0;
      this.player.grounded = true;
      gameAudio.playUiClick();
      this.callbacks.onToast(
        `At the helm of ${v.name}. W/S throttle · A/D steer · Space boost/unstick · E disembark`,
      );
      this.emitHud();
      return;
    }
    if (target.kind === 'dockmaster' && target.dockmaster) {
      this.repairPortVessels(target.dockmaster.portId);
      this.callbacks.onOpenCraftingModal('shipyard');
      return;
    }
    if (target.kind === 'shipwreck' && target.shipwreck) {
      const wr = target.shipwreck;
      if (wr.looted) {
        this.callbacks.onToast('This wreck has already been salvaged.');
        return;
      }
      wr.looted = true;
      this.lootedShipwrecks.add(wr.id);
      wr.lanternMat.emissiveIntensity = 0.08;
      this.state.itemCounts.wood += 3;
      this.state.itemCounts.iron += 1;
      this.state.itemCounts.berry += 2;
      this.state.coins += 12;
      if (this.activeVesselId) {
        const av = this.vessels.find((v) => v.id === this.activeVesselId);
        if (av) av.supplies = VESSEL_MAX_SUPPLIES;
      }
      gameAudio.playGather();
      this.visualFx.spawnBurstParticles(wr.lootX, WATER_LEVEL + 0.6, wr.lootZ, 0xfde68a, 0x38bdf8, 10, 'hit', 1.2);
      this.callbacks.onToast('Salvaged wreck: +3 Wood · +1 Iron · +2 Berries · +12 Coins · Supplies refilled!');
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (target.kind === 'waystone' && target.waystone) {
      const ws = target.waystone;
      const wasUnlocked = this.unlockedWaystones.has(ws.id);
      this.unlockedWaystones.add(ws.id);
      this.discoveredRegions.add(ws.countryId);
      this.state.hp = this.state.maxHp;
      this.state.hunger = Math.max(this.state.hunger, Math.round(this.state.maxHunger * 0.65));
      ws.rig.glowMat.color.setHex(0x5eead4);
      ws.rig.glowMat.emissive.setHex(0x0d9488);
      ws.rig.glowMat.emissiveIntensity = 1.65;
      this.visualFx.spawnHealBurst(ws.x, ws.rig.group.position.y + 1.8, ws.z, 0);
      gameAudio.playHeal();
      this.saveProgress(true);
      this.callbacks.onToast(
        wasUnlocked
          ? `Progress saved at ${ws.name}. HP restored.`
          : `Waystone attuned & saved: ${ws.name}! Fast travel unlocked.`,
      );
      this.emitHud();
      return;
    }
    if (target.kind === 'bountyBoard') {
      this.syncBountyBoardDay(true);
      gameAudio.playUiClick();
      this.callbacks.onOpenBountyBoard();
      this.emitHud();
      return;
    }
    if (target.kind === 'npc' && target.npc) {
      this.openNpcDialogue(target.npc);
    }
  }

  public cycleAtmosphere(): void {
    this.state.atmoIndex = (this.state.atmoIndex + 1) % ATMO_PRESETS.length;
    this.applyAtmosphere(this.state.atmoIndex);
    this.updateWeatherSystem(0.016, false);
    this.callbacks.onToast(`Atmosphere: ${ATMO_PRESETS[this.state.atmoIndex].name}`);
    this.emitHud();
    this.saveProgress();
  }

  public repairPortVessels(portId?: string): void {
    const dm = portId
      ? this.harborDockmasters.find((d) => d.portId === portId)
      : this.harborDockmasters.reduce<RuntimeDockmaster | null>((best, d) => {
          const dist = Math.hypot(d.x - this.player.x, d.z - this.player.z);
          if (!best) return d;
          return dist < Math.hypot(best.x - this.player.x, best.z - this.player.z) ? d : best;
        }, null);
    let restored = 0;
    if (dm) {
      const berthYaw = dm.quayYaw + Math.PI * 0.5;
      const ship = this.vessels.find((item) => item.id === `ship_${dm.portId}`);
      if (ship) {
        ship.x = dm.shipBerthX;
        ship.z = dm.shipBerthZ;
        ship.y = WATER_LEVEL + (ship.vesselClass === 'galleon' ? 0.28 : 0.25);
        ship.yaw = berthYaw;
        ship.speed = 0;
        ship.supplies = VESSEL_MAX_SUPPLIES;
        ship.group.position.set(ship.x, ship.y, ship.z);
        ship.group.rotation.set(0, ship.yaw, 0);
        restored++;
      }
      const boat = this.vessels.find((item) => item.id === `boat_${dm.portId}`);
      if (boat) {
        boat.x = dm.boatBerthX;
        boat.z = dm.boatBerthZ;
        boat.y = WATER_LEVEL + 0.08;
        boat.yaw = berthYaw;
        boat.speed = 0;
        boat.supplies = VESSEL_MAX_SUPPLIES;
        boat.group.position.set(boat.x, boat.y, boat.z);
        boat.group.rotation.set(0, boat.yaw, 0);
        restored++;
      }
      if (this.activeVesselId === `ship_${dm.portId}` || this.activeVesselId === `boat_${dm.portId}`) {
        this.activeVesselId = null;
      }
    } else {
      for (const v of this.vessels) {
        if (!v.isMerchant) {
          v.supplies = VESSEL_MAX_SUPPLIES;
          restored++;
        }
      }
    }
    gameAudio.playUiClick();
    this.callbacks.onToast(
      restored > 0
        ? `${dm ? dm.portName : 'Harbor'} Dockmaster: ${restored} vessel${restored > 1 ? 's' : ''} repaired & provisioned.`
        : 'Shipyard berths ready for launch.',
    );
    this.emitHud();
  }

  public buyPortRations(mode: 'coins' | 'wheat' = 'coins'): void {
    if (mode === 'wheat') {
      if (this.state.itemCounts.wheat < 2) {
        this.callbacks.onToast('Need 2 Wheat to trade for shipboard rations.');
        return;
      }
      this.state.itemCounts.wheat -= 2;
      this.state.itemCounts.berry += 1;
      for (const v of this.vessels) {
        if (!v.isMerchant) v.supplies = Math.min(VESSEL_MAX_SUPPLIES, v.supplies + 60);
      }
      gameAudio.playGather();
      this.callbacks.onToast('Traded 2 Wheat for +60% vessel supplies & +1 Berry.');
    } else {
      if (this.state.coins < 6) {
        this.callbacks.onToast('Need 6 Coins to buy port rations.');
        return;
      }
      this.state.coins -= 6;
      this.state.itemCounts.berry += 2;
      for (const v of this.vessels) {
        if (!v.isMerchant) v.supplies = VESSEL_MAX_SUPPLIES;
      }
      gameAudio.playUiClick();
      this.callbacks.onToast('Bought port rations: vessels provisioned to 100% & +2 Berries.');
    }
    this.emitHud();
    this.saveProgress();
  }

  public craftBoatTier(tierId: BoatTierId): void {
    const def = getBoatTierDef(tierId);
    const check = canCraftBoatTier(def, this.state.itemCounts, this.ownedBoats);
    if (check.alreadyOwned) {
      this.summonOwnedBoat(tierId);
      return;
    }
    if (!check.allowed) {
      const missStr = check.missing.map((m) => `${m.need - m.have} ${m.id}`).join(', ');
      this.callbacks.onToast(`Need ${missStr} to build ${def.name}.`);
      return;
    }
    for (const [id, qty] of Object.entries(def.ingredients)) {
      const k = id as keyof typeof this.state.itemCounts;
      this.state.itemCounts[k] = Math.max(0, (this.state.itemCounts[k] ?? 0) - (qty ?? 0));
    }
    this.ownedBoats = normalizeOwnedBoatTiers([...this.ownedBoats, tierId]);
    this.activeCraftedBoatTier = tierId;
    gameAudio.playGather();
    this.summonOwnedBoat(tierId);
    this.callbacks.onToast(`Built & moored ${def.name} at the nearest berth!`);
    this.saveProgress();
  }

  public travelToPort(portId: 'saltwind_port' | 'tidebreak_wharf' | 'riverford' = 'saltwind_port'): void {
    if (portId === 'riverford') {
      this.fastTravelTo(RIVERFORD_POS.x, RIVERFORD_POS.z, 'Riverford Boat Landing');
      return;
    }
    if (this.resolvedHarbors.size === 0) {
      this.preResolveHarbors();
    }
    const placement =
      this.resolvedHarbors.get(portId) ?? this.resolvedHarbors.values().next().value ?? null;
    const def = EXTRA_SETTLEMENTS.find((s) => s.id === portId && s.kind === 'harbor');
    if (!placement) {
      this.fastTravelTo(RIVERFORD_POS.x, RIVERFORD_POS.z, 'Riverford Boat Landing');
      return;
    }
    this.unlockedWaystones.add(portId);
    const quayStand = portLocalToWorld(placement.quayX, placement.quayZ, placement.quayYaw, -2.6, 0);
    this.fastTravelTo(quayStand.x, quayStand.z, def?.name ?? 'Saltwind Harbor');
    // Face straight down the timber pier toward the docked vessels
    this.player.yaw = Math.atan2(placement.seaDirX, placement.seaDirZ);
    this.player.worldY = WATER_LEVEL + 0.86;
    this.player.grounded = true;
    this.snapCameraToPlayer();
    this.renderImmediateFrame();
  }

  public summonOwnedBoat(tierId: BoatTierId): void {
    if (!this.ownedBoats.includes(tierId)) {
      this.callbacks.onToast('Craft this vessel at the Shipyard first.');
      return;
    }
    const def = getBoatTierDef(tierId);
    this.activeCraftedBoatTier = tierId;
    let nearestDm = this.harborDockmasters.reduce<RuntimeDockmaster | null>((best, d) => {
      const dist = Math.hypot(d.x - this.player.x, d.z - this.player.z);
      if (!best) return d;
      return dist < Math.hypot(best.x - this.player.x, best.z - this.player.z) ? d : best;
    }, null);
    let movedToHarbor = false;
    // If inland far from any loaded harbor quay, take the player straight to the nearest real shoreline port
    // so the crafted vessel is never dropped dry on town dirt.
    if (!nearestDm || Math.hypot(nearestDm.x - this.player.x, nearestDm.z - this.player.z) > 160) {
      if (this.resolvedHarbors.size === 0) this.preResolveHarbors();
      const firstHarborId = this.resolvedHarbors.has('saltwind_port')
        ? 'saltwind_port'
        : this.resolvedHarbors.has('tidebreak_wharf')
          ? 'tidebreak_wharf'
          : null;
      if (firstHarborId) {
        this.travelToPort(firstHarborId);
        movedToHarbor = true;
        nearestDm =
          this.harborDockmasters.find((d) => d.portId === firstHarborId) ??
          this.harborDockmasters[0] ??
          null;
      }
    }
    const targetX = nearestDm
      ? def.vesselKind === 'ship'
        ? nearestDm.shipBerthX
        : nearestDm.boatBerthX
      : this.player.x + Math.sin(this.player.yaw) * 14;
    const targetZ = nearestDm
      ? def.vesselKind === 'ship'
        ? nearestDm.shipBerthZ
        : nearestDm.boatBerthZ
      : this.player.z + Math.cos(this.player.yaw) * 14;
    const targetYaw = nearestDm ? nearestDm.quayYaw + Math.PI * 0.5 : this.player.yaw;
    const chunkKey = this.getChunkCoords(targetX, targetZ);
    const cKey = `${chunkKey.cx},${chunkKey.cz}`;
    const vid = `crafted_${tierId}`;
    const existingIdx = this.vessels.findIndex((v) => v.id === vid);
    if (existingIdx >= 0) {
      this.vesselGroup.remove(this.vessels[existingIdx].group);
      disposeObjectTree(this.vessels[existingIdx].group);
      this.vessels.splice(existingIdx, 1);
    }
    if (this.activeVesselId === vid) {
      this.activeVesselId = null;
    }
    this.spawnVessel(
      vid,
      def.vesselKind,
      def.name,
      targetX,
      targetZ,
      targetYaw,
      cKey,
      !this.isTouchDevice && !this.isSoftwareGl,
      def.vesselClass,
      def.boatVariant,
    );
    const spawned = this.vessels.find((v) => v.id === vid);
    if (spawned) {
      this.callbacks.onToast(
        movedToHarbor
          ? `${def.name} launched at ${nearestDm ? nearestDm.portName : 'the harbor'} — walk the pier & press [E] to board!`
          : `${def.name} launched at ${nearestDm ? nearestDm.portName : 'nearest shore'} berth!`,
      );
    } else {
      this.callbacks.onToast('Fleet limit reached — free a slipway or sail from the harbor.');
    }
    this.emitHud();
    this.saveProgress();
  }

  public fastTravelTo(x: number, z: number, label: string): void {
    this.clearInputs();
    if (this.locationMode !== 'world') {
      this.locationMode = 'world';
      this.activeInterior = null;
      this.activeCave = null;
      this.activeDungeon = null;
      this.interiorGroup.visible = false;
      this.caveGroup.visible = false;
      this.dungeonGroup.visible = false;
      this.overworldGroup.visible = true;
      this.applyAtmosphere(this.state.atmoIndex);
    }
    const isCaveLandmark = [HIGHLAND_CAVE_POS, EMBERVEIN_CAVE_POS, SUNSCORCH_CAVE_POS].some(
      (c) => Math.hypot(c.x - x, c.z - z) < 5,
    );
    const isRiverfordCenter = Math.hypot(RIVERFORD_POS.x - x, RIVERFORD_POS.z - z) < 3.5;
    this.player.x = isRiverfordCenter ? x + 1.5 : x;
    this.player.z = isCaveLandmark ? z + 4.5 : isRiverfordCenter ? z - 5.5 : z;
    if (isCaveLandmark || isRiverfordCenter) {
      this.player.yaw = 0;
    }
    this.clearInputs();
    this.clearCombatTransientFlags();
    this.activeVesselId = null;
    this.state.mounted = false;
    this.worldGenClient.bumpGeneration();
    this.completedTerrainPayloads.clear();
    this.inFlightTerrainKeys.clear();
    this.completedPlacementPayloads.clear();
    this.inFlightPlacementKeys.clear();
    this.voxelWorkerInFlight = false;
    this.updateChunkStreaming(this.elapsedSec, 9);
    this.resetPlayerJump();
    this.rebuildExposedVoxelMeshes(true);
    this.updateWeatherSystem(0.016, true);
    this.snapCameraToPlayer();
    this.updateDynamicAudio(0);
    this.emitHud();
    this.drawMinimap();
    this.renderImmediateFrame();
    this.saveProgress();
    const weatherNote =
      this.activeWeather.kind === 'snowstorm'
        ? ` — ${this.activeWeather.label} active!`
        : '';
    this.callbacks.onToast(`Fast-traveled to ${label}${weatherNote}`);
  }

  public fastTravelToWaystone(nodeId: string): void {
    const node = this.waystoneDefs.find((n) => n.id === nodeId);
    if (!node) return;
    const check = canAffordFastTravel(
      node,
      this.unlockedWaystones,
      this.state.coins,
      this.fastTravelCooldownSec,
    );
    if (!check.allowed) {
      this.callbacks.onToast(check.reason ?? 'Waystone unavailable.');
      return;
    }
    if (node.fastTravelCost > 0) {
      this.state.coins = Math.max(0, this.state.coins - node.fastTravelCost);
    }
    this.fastTravelCooldownSec = WAYSTONE_TRAVEL_COOLDOWN_SEC;
    this.activeVesselId = null;
    gameAudio.playUiClick();
    this.fastTravelTo(node.x + 2.4, node.z + 2.4, node.name);
  }

  public setWaypoint(x: number, z: number, label?: string): void {
    const clean = sanitizeMapWaypoint({ x, z, label });
    if (!clean) return;
    this.activeWaypoint = clean;
    this.syncWaypointBeaconVisual();
    gameAudio.playUiClick();
    const dist = Math.round(Math.hypot(clean.x - this.player.x, clean.z - this.player.z));
    this.callbacks.onToast(`Waypoint placed (${dist}m away). Auto-clears on arrival.`);
    this.emitHud();
    this.drawMinimap();
    this.saveProgress(false);
  }

  public clearWaypoint(): void {
    if (!this.activeWaypoint) return;
    this.activeWaypoint = null;
    this.waypointBeaconGroup.visible = false;
    gameAudio.playUiClick();
    this.callbacks.onToast('Waypoint cleared.');
    this.emitHud();
    this.drawMinimap();
    this.saveProgress(false);
  }

  public addMapStamp(kind: MapStampKind, x: number, z: number, label?: string): void {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    if (this.mapStamps.length >= MAX_CUSTOM_STAMPS) {
      this.callbacks.onToast(`Maximum of ${MAX_CUSTOM_STAMPS} custom map stamps reached.`);
      return;
    }
    const stamp: MapStampRecord = {
      id: `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      kind,
      x: Math.round(x * 10) / 10,
      z: Math.round(z * 10) / 10,
      label: label?.trim().slice(0, 32) || undefined,
      createdAt: Date.now(),
    };
    this.mapStamps.push(stamp);
    gameAudio.playUiClick();
    this.emitHud();
    this.drawMinimap();
    this.saveProgress(false);
  }

  public removeMapStamp(id: string): void {
    const before = this.mapStamps.length;
    this.mapStamps = this.mapStamps.filter((s) => s.id !== id);
    if (this.mapStamps.length !== before) {
      gameAudio.playUiClick();
      this.emitHud();
      this.drawMinimap();
      this.saveProgress(false);
    }
  }

  private syncWaypointBeaconVisual(): void {
    if (!this.activeWaypoint || this.locationMode !== 'world') {
      this.waypointBeaconGroup.visible = false;
      return;
    }
    const groundY = Math.max(WATER_LEVEL, this.sampleWorldGroundY(this.activeWaypoint.x, this.activeWaypoint.z));
    this.waypointBeaconGroup.position.set(this.activeWaypoint.x, groundY, this.activeWaypoint.z);
    this.waypointBeaconGroup.visible = true;
  }

  public craftRecipe(recipeId: string): void {
    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;

    if (!this.state.unlockedBooks.includes(recipe.bookId)) {
      const book = CRAFTING_BOOKS.find((b) => b.id === recipe.bookId);
      this.callbacks.onToast(`Locked! Acquire "${book?.title || 'Crafting Book'}" first.`);
      return;
    }

    for (const [k, req] of Object.entries(recipe.ingredients)) {
      const need = req || 0;
      if ((this.state.itemCounts[k as ItemId] || 0) < need) {
        this.callbacks.onToast(`Missing materials to craft ${recipe.outputName}.`);
        return;
      }
    }

    for (const [k, req] of Object.entries(recipe.ingredients)) {
      const need = req || 0;
      this.state.itemCounts[k as ItemId] -= need;
    }

    this.state.itemCounts[recipe.outputId] = (this.state.itemCounts[recipe.outputId] || 0) + recipe.outputQty;
    if (recipe.outputId === 'ironGreatsword') {
      this.state.equippedWeapon = 'ironGreatsword';
    } else if (recipe.outputId === 'runeblade') {
      this.state.equippedWeapon = 'runeblade';
    } else if (recipe.outputId === 'dragonblade') {
      this.state.equippedWeapon = 'dragonblade';
    } else if (recipe.outputId === 'ironPickaxe') {
      this.state.equippedPickaxe = 'ironPickaxe';
    } else if (recipe.outputId === 'mythrilPickaxe') {
      this.state.equippedPickaxe = 'mythrilPickaxe';
    } else if (recipe.outputId === 'wardenShield' || recipe.outputId === 'mythrilPlate') {
      this.recalculateVitals(true);
    }

    const buildKindMap: Partial<Record<ItemId, BuildableKind>> = {
      campfireKit: 'campfire',
      torchKit: 'torch',
      cabinKit: 'cabin',
      watchtowerKit: 'watchtower',
      shrineKit: 'shrine',
      bridgeKit: 'bridge',
    };
    const kitKind = buildKindMap[recipe.outputId];
    if (kitKind) {
      this.state.selectedBuildKind = kitKind;
    }

    this.state.quests[1].done = true;
    const newlyDiscovered = !this.state.discoveredRecipes.includes(recipe.id);
    if (newlyDiscovered) {
      this.state.discoveredRecipes = [...this.state.discoveredRecipes, recipe.id];
    }
    this.syncHeroDualHandMeshes();
    gameAudio.playCraft();
    this.callbacks.onToast(
      newlyDiscovered
        ? `New Recipe Discovered & Crafted: ${recipe.outputQty}x ${recipe.outputName}! (+22 XP)`
        : `Crafted ${recipe.outputQty}x ${recipe.outputName}! (+22 XP)`,
    );
    this.awardXp(22);
    this.addHardWorkEffort(10);
    this.emitHud();
    this.saveProgress();
  }

  public buyCraftingBook(bookId: CraftingBookId): void {
    if (this.state.unlockedBooks.includes(bookId)) {
      this.callbacks.onToast('You already own this Crafting Book.');
      return;
    }
    const book = CRAFTING_BOOKS.find((b) => b.id === bookId);
    if (!book) return;
    if (this.state.coins < book.costCoins) {
      this.callbacks.onToast(`Need ${book.costCoins} Coins to unlock ${book.title}.`);
      return;
    }
    this.state.coins -= book.costCoins;
    this.state.unlockedBooks.push(book.id);
    this.state.quests[1].done = true;
    gameAudio.playCoins();
    this.callbacks.onToast(`Learned "${book.title}"! New recipes unlocked.`);
    if (this.activeDialogueNpcId) {
      const npc = this.npcs.find((n) => n.id === this.activeDialogueNpcId);
      if (npc) {
        const line = `"Study every page of the ${book.title} carefully."`;
        gameAudio.speak(line, { speakerId: npc.id });
        this.callbacks.onDialogueChange(this.buildDialogueSession(npc, line));
      }
    }
    this.emitHud();
    this.saveProgress();
  }

  public placeBuild(kind: BuildableKind): void {
    if (this.locationMode !== 'world') {
      this.callbacks.onToast('Return to the open world to construct buildings.');
      return;
    }
    const kitKeyMap: Record<BuildableKind, ItemId> = {
      campfire: 'campfireKit',
      torch: 'torchKit',
      cabin: 'cabinKit',
      watchtower: 'watchtowerKit',
      shrine: 'shrineKit',
      bridge: 'bridgeKit',
    };
    const kitId = kitKeyMap[kind];
    if ((this.state.itemCounts[kitId] || 0) <= 0) {
      this.callbacks.onToast(`Craft a ${kind} kit in the Crafting Book first!`);
      return;
    }

    this.state.itemCounts[kitId] -= 1;
    const dist = kind === 'bridge' ? 6.5 : 4.2;
    const bx = this.player.x + Math.sin(this.player.yaw) * dist;
    const bz = this.player.z + Math.cos(this.player.yaw) * dist;
    const rec: PlacedBuildRecord = {
      id: `${Date.now()}_${Math.floor(Math.random() * 999)}`,
      kind,
      x: Math.round(bx * 10) / 10,
      z: Math.round(bz * 10) / 10,
      yaw: this.player.yaw,
    };
    this.placedBuilds.push(rec);
    this.state.quests[1].done = true;
    this.rebuildPlacedBuilds();
    gameAudio.playBuild();
    this.callbacks.onToast(`Built ${kind} in the world!${kind === 'cabin' ? ' Walk to its door to enter.' : ''} (+25 XP)`);
    this.awardXp(25);
    this.addHardWorkEffort(14);
    this.emitHud();
    this.drawMinimap();
    this.saveProgress();
  }

  public placeSelectedBuild(): void {
    if (this.state.selectedBuildKind) {
      this.placeBuild(this.state.selectedBuildKind);
      return;
    }
    const fallbackOrder: BuildableKind[] = ['campfire', 'torch', 'cabin', 'watchtower', 'shrine', 'bridge'];
    const mapKit: Record<BuildableKind, ItemId> = {
      campfire: 'campfireKit',
      torch: 'torchKit',
      cabin: 'cabinKit',
      watchtower: 'watchtowerKit',
      shrine: 'shrineKit',
      bridge: 'bridgeKit',
    };
    const owned = fallbackOrder.find((k) => (this.state.itemCounts[mapKit[k]] || 0) > 0);
    if (owned) {
      this.placeBuild(owned);
    } else {
      this.callbacks.onToast('No building kits in satchel — open Crafting (C) to craft one!');
    }
  }

  public sendStance(stance: DialogueStance): void {
    const npc = this.npcs.find((n) => n.id === this.activeDialogueNpcId);
    if (!npc) return;

    let spoken = '';
    let speech = '';
    if (stance === 'Greet') {
      npc.trust = Math.min(100, npc.trust + 5);
      spoken = 'Good day to you. May the northern wind stay in your favor.';
      speech = `${npc.name} nods warmly: "${spoken}"`;
    } else if (stance === 'Question') {
      spoken = `My priority right now is ${npc.goal.toLowerCase()}`;
      speech = `${npc.name} lowers their voice: "${spoken}"`;
    } else if (stance === 'Bluff') {
      spoken = 'You speak bold words... just make sure you can back them up.';
      speech = `${npc.name} eyes you steadily: "${spoken}"`;
    } else {
      npc.trust = Math.max(0, npc.trust - 12);
      npc.fear = Math.min(100, npc.fear + 10);
      spoken = "Watch your tone! We don't tolerate reckless tempers here.";
      speech = `${npc.name} steps back sharply: "${spoken}"`;
    }

    gameAudio.speak(spoken, { speakerId: npc.id });
    this.callbacks.onDialogueChange(this.buildDialogueSession(npc, speech));
    this.emitHud();
    this.saveProgress();
  }

  public giveCandyToCherry(): void {
    const npc = this.npcs.find((n) => n.id === 'cherry');
    if (!npc || this.state.itemCounts.candy <= 0) return;

    this.state.itemCounts.candy -= 1;
    npc.trust = Math.min(100, npc.trust + 15);
    this.state.quests[1].done = true;
    this.awardXp(15);
    gameAudio.playGather();
    const reply = '"Yay!! Thank you! I won’t tell a soul!"';
    gameAudio.speak('Yay! Thank you! I will not tell a soul!', { speakerId: 'cherry' });

    this.callbacks.onDialogueChange(this.buildDialogueSession(npc, reply));
    this.emitHud();
    this.saveProgress();
  }

  public buyTonicFromTorin(): void {
    const npc = this.npcs.find((n) => n.id === 'torin');
    if (!npc) return;
    if (this.state.coins < 10) {
      this.callbacks.onToast('Need 10 coins for a Healing Tonic.');
      return;
    }

    this.state.coins -= 10;
    this.state.itemCounts.tonic += 1;
    this.state.quests[1].done = true;
    gameAudio.playCoins();
    const reply = '"Keep that crimson tonic close. The northern gates show no mercy."';
    gameAudio.speak('Keep that crimson tonic close. The northern gates show no mercy.', { speakerId: 'torin' });
    this.callbacks.onToast('Bought Crimson Tonic (-10 Coins)');
    this.callbacks.onDialogueChange(this.buildDialogueSession(npc, reply));
    this.emitHud();
    this.saveProgress();
  }

  public buyCandyFromMira(): void {
    const npc = this.npcs.find((n) => n.id === 'mira');
    if (!npc) return;
    if (this.state.coins < 6) {
      this.callbacks.onToast('Need 6 coins for Honey Candy.');
      return;
    }

    this.state.coins -= 6;
    this.state.itemCounts.candy += 1;
    this.state.quests[1].done = true;
    gameAudio.playCoins();
    const reply = '"Fresh honey-glazed candy! Cherry will spot it a mile away."';
    gameAudio.speak('Fresh honey-glazed candy! Cherry will spot it a mile away.', { speakerId: 'mira' });
    this.callbacks.onToast('Bought Honey Candy (-6 Coins)');
    this.callbacks.onDialogueChange(this.buildDialogueSession(npc, reply));
    this.emitHud();
    this.saveProgress();
  }

  public sellWheatToMira(): void {
    const npc = this.npcs.find((n) => n.id === 'mira');
    if (!npc) return;
    if (this.state.itemCounts.wheat <= 0) {
      this.callbacks.onToast('No harvested wheat bundles to sell.');
      return;
    }

    this.state.itemCounts.wheat -= 1;
    this.state.coins += 5;
    this.state.quests[1].done = true;
    gameAudio.playCoins();
    const reply = '"Fine golden grain from Harsania fields! Here are 5 coins for the bundle."';
    gameAudio.speak('Fine golden grain from Harsania fields! Here are 5 coins for the bundle.', { speakerId: 'mira' });
    this.callbacks.onToast('Sold Wheat Bundle (+5 Coins)');
    this.callbacks.onDialogueChange(this.buildDialogueSession(npc, reply));
    this.emitHud();
    this.saveProgress();
  }

  public useInventoryItem(itemId: ItemId): void {
    if (itemId === 'tonic') {
      this.useTonic();
      return;
    }
    if (itemId === 'elixir') {
      if (this.state.itemCounts.elixir <= 0) return;
      this.state.itemCounts.elixir -= 1;
      this.state.hp = Math.min(this.state.maxHp, this.state.hp + 85);
      this.state.hunger = Math.min(this.state.maxHunger, this.state.hunger + 25);
      gameAudio.playHeal();
      this.callbacks.onToast('Drank Mana Elixir (+85 HP, +25 Hunger)');
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (itemId === 'cookedMeat' || itemId === 'bread' || itemId === 'rawMeat' || itemId === 'berry') {
      this.eatFood(itemId);
      return;
    }
    if (itemId === 'wheat') {
      if (this.state.itemCounts.wheat <= 0) return;
      if (Math.hypot(this.player.x, this.player.z) > 58) {
        this.callbacks.onToast('Return to Harsania Capital to sell wheat or bake bread at a hearth/campfire.');
        return;
      }
      this.state.itemCounts.wheat -= 1;
      this.state.coins += 5;
      this.state.quests[1].done = true;
      gameAudio.playCoins();
      this.callbacks.onToast('Sold Harvested Wheat at Capital Market (+5 Coins)');
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (itemId === 'pumpkin') {
      if (this.state.itemCounts.pumpkin <= 0) return;
      if (this.state.hp < this.state.maxHp || this.state.hunger < this.state.maxHunger) {
        this.eatFood('pumpkin');
      } else if (Math.hypot(this.player.x, this.player.z) <= 58) {
        this.state.itemCounts.pumpkin -= 1;
        this.state.coins += 7;
        gameAudio.playCoins();
        this.callbacks.onToast('Sold Harvested Pumpkin at Capital Market (+7 Coins)');
      } else {
        this.callbacks.onToast('Health & Hunger are full — sell pumpkins in Harsania Capital for 7 Coins.');
        return;
      }
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (itemId === 'ironGreatsword' && this.state.itemCounts.ironGreatsword > 0) {
      this.state.equippedWeapon = 'ironGreatsword';
      this.syncHeroDualHandMeshes();
      gameAudio.playUiClick();
      this.callbacks.onToast('Equipped Iron Greatsword (+8 Attack Damage)');
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (itemId === 'runeblade' && this.state.itemCounts.runeblade > 0) {
      this.state.equippedWeapon = 'runeblade';
      this.syncHeroDualHandMeshes();
      gameAudio.playUiClick();
      this.callbacks.onToast('Equipped Abyssal Runeblade (+16 Attack Damage)');
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (itemId === 'dragonblade' && this.state.itemCounts.dragonblade > 0) {
      this.state.equippedWeapon = 'dragonblade';
      this.syncHeroDualHandMeshes();
      gameAudio.playUiClick();
      this.callbacks.onToast('Equipped Monarch Dragonblade (+24 Attack Damage)');
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (itemId === 'starterPickaxe') {
      this.state.equippedPickaxe = 'starterPickaxe';
      this.syncHeroDualHandMeshes();
      gameAudio.playUiClick();
      this.callbacks.onToast("Equipped Miner's Pickaxe (1x Mining Power)");
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (itemId === 'ironPickaxe' && this.state.itemCounts.ironPickaxe > 0) {
      this.state.equippedPickaxe = 'ironPickaxe';
      this.syncHeroDualHandMeshes();
      gameAudio.playUiClick();
      this.callbacks.onToast('Equipped Iron Pickaxe (2x Mining Speed, +30% Bonus Ore)');
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (itemId === 'mythrilPickaxe' && this.state.itemCounts.mythrilPickaxe > 0) {
      this.state.equippedPickaxe = 'mythrilPickaxe';
      this.syncHeroDualHandMeshes();
      gameAudio.playUiClick();
      this.callbacks.onToast('Equipped Mythril Pickaxe (3x Mining Speed, +60% Bonus Ore)');
      this.emitHud();
      this.saveProgress();
      return;
    }
    if (itemId === 'weapon') {
      this.state.equippedWeapon = 'default';
      this.syncHeroDualHandMeshes();
      gameAudio.playUiClick();
      this.callbacks.onToast('Equipped: Moksh’s Northern Broadsword');
      this.emitHud();
      return;
    }

    const kitMap: Partial<Record<ItemId, BuildableKind>> = {
      campfireKit: 'campfire',
      torchKit: 'torch',
      cabinKit: 'cabin',
      watchtowerKit: 'watchtower',
      shrineKit: 'shrine',
      bridgeKit: 'bridge',
    };
    const buildKind = kitMap[itemId];
    if (buildKind) {
      if (itemId === 'torchKit') {
        this.setHotbarSlotItem(this.state.selectedHotbarIndex, itemId);
        return;
      }
      this.placeBuild(buildKind);
      return;
    }

    if (isPlaceableBlockItem(itemId)) {
      this.setHotbarSlotItem(this.state.selectedHotbarIndex, itemId);
      return;
    }

    if (itemId === 'goldOre' || itemId === 'hide' || itemId === 'signet') {
      if ((this.state.itemCounts[itemId] ?? 0) <= 0) return;
      const prices = { goldOre: 14, hide: 8, signet: 15 } as const;
      const gain = prices[itemId];
      this.state.itemCounts[itemId] -= 1;
      this.state.coins += gain;
      gameAudio.playCoins();
      this.callbacks.onToast(`Sold ${this.getItemDisplayName(itemId)} (+${gain} Coins)`);
      this.emitHud();
      this.saveProgress();
      return;
    }

    if (itemId === 'candy') {
      this.callbacks.onToast('Find Cherry in Harsania Village and press E to gift Honey Candy.');
    } else if (itemId === 'bone') {
      this.callbacks.onToast('Approach a wild Wolf, Fox, or Dog and press E to tame them as a companion!');
    } else {
      this.callbacks.onToast('Crafting material — open Crafting Books (C) to forge gear & buildings.');
    }
  }

  public closeDialogue(): void {
    this.activeDialogueNpcId = null;
    gameAudio.stopSpeaking();
    this.callbacks.onDialogueChange(null);
  }

  public resetProgress(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    this.locationMode = 'world';
    this.activeInterior = null;
    this.activeCave = null;
    this.activeDungeon = null;
    this.interiorColliders = [];
    this.caveColliders = [];
    this.dungeonColliders = [];
    this.interiorGroup.visible = false;
    this.caveGroup.visible = false;
    this.dungeonGroup.visible = false;
    this.overworldGroup.visible = true;

    this.player.x = 0;
    this.player.z = 8;
    this.player.yaw = 0;
    this.resetPlayerJump();
    this.sprintToggled = false;
    this.state.hero = 'moksh';
    this.state.mounted = false;
    this.state.level = 1;
    this.state.xp = 0;
    this.state.skillPoints = 1;
    this.state.skillRanks = {};
    this.state.skillAwakenings = {};
    this.state.hiddenSkillUnlocked = false;
    this.state.startingSkillId = null;
    this.state.selectedActiveSkillId = null;
    this.state.hardWorkProgress = 0;
    this.state.hardWorkSkillsEarned = 0;
    this.state.foundSkillBookIds = [];
    this.state.skillBooksLootedCount = 0;
    this.state.claimedMilestoneLevels = [];
    this.state.pendingMilestoneOffers = [];
    const resetAwakening = this.ensureStartingSkillRolled();
    this.state.hunger = 100;
    this.state.maxHunger = 100;
    this.state.coins = 15;
    this.state.banditsDefeated = 0;
    this.state.dungeonsCleared = 0;
    this.state.oresMined = 0;
    this.state.equippedWeapon = 'default';
    this.state.equippedPickaxe = 'starterPickaxe';
    this.state.selectedBuildKind = 'campfire';
    this.state.carriageInspected = false;
    this.state.girlFound = false;
    this.state.atmoIndex = 0;
    this.state.worldTimeSec = 0;
    this.state.quests = INITIAL_QUESTS.map((q) => ({ ...q }));
    this.state.bountyBoard = createDefaultBountyBoardState(1, this.worldSeed);
    this.unlockedWaystones = new Set<string>(['harsania']);
    this.discoveredRegions = new Set<string>(['harsania']);
    this.fastTravelCooldownSec = 0;
    this.activeVesselId = null;
    this.activeCarriageId = null;
    this.ownedBoats = ['raft_skiff'];
    this.activeCraftedBoatTier = 'raft_skiff';
    this.merchantShipsSpawned = false;
    for (const c of this.carriages) {
      this.carriageGroup.remove(c.rig.group);
      disposeObjectTree(c.rig.group);
    }
    this.carriages = [];
    this.lastCountryId = 'harsania';
    this.regionBanner = null;
    this.fantasyCreatures = [];
    this.chunkLandmarks.clear();
    this.chunkLodRecords.clear();
    this.smokeAnchors = [];
    this.campfireFlames = [];
    this.cacheGlints = [];
    this.shipwrecks = [];
    this.lootedShipwrecks.clear();
    this.worldRenderOriginX = 0;
    this.worldRenderOriginZ = 0;
    this.activeWaypoint = null;
    this.mapStamps = [];
    this.waypointBeaconGroup.visible = false;
    this.state.unlockedBooks = ['woodcraft'];
    this.state.discoveredRecipes = [...DEFAULT_DISCOVERED_RECIPES];
    this.state.itemCounts = makeDefaultItemCounts();
    this.placedBuilds = [];
    this.tamedPets = [];
    this.activeTaming = null;
    this.openedInteriorChests.clear();
    this.openedCaveChests.clear();
    this.skillBooks.forEach((sb) => {
      sb.collected = false;
      sb.bookMesh.visible = true;
    });
    this.rebuildPlacedBuilds();
    this.rebuildTamedPets();
    if (resetAwakening) {
      this.callbacks.onToast(
        `New Journey Awakening [${getSkillTierLabel(resetAwakening.tier)}]: ${resetAwakening.name}!`,
      );
    }

    this.npcs.forEach((npc, idx) => {
      const base = INITIAL_NPCS[idx];
      npc.trust = base.trust;
      npc.fear = base.fear;
      npc.x = base.x;
      npc.z = base.z;
      npc.yaw = base.yaw;
      npc.waypointIndex = 0;
      npc.pauseTimer = 1.0;
      npc.walkTime = 0;
      npc.currentActivity = base.waypoints[0]?.activity || base.job;
    });
    this.bandits.forEach((b) => {
      b.alive = true;
      b.hp = 45;
      b.x = b.homeX;
      b.z = b.homeZ;
      b.rig.root.position.set(b.x, sampleGroundY(b.x, b.z, 0.02), b.z);
      b.rig.root.visible = true;
    });
    this.worldAnimals.forEach((a) => {
      a.alive = true;
      a.aggro = false;
      a.hp = a.maxHp;
      a.rig.root.position.set(a.x, sampleGroundY(a.x, a.z, 0.02), a.z);
      a.rig.root.visible = true;
    });
    // Roll a fresh random world seed and rebuild all overworld chunks
    this.worldSeed = randomizeWorldSeed();
    this.minimapRenderer.invalidate();
    this.worldMutationsCount += 1;
    for (const [, mesh] of this.loadedChunks.entries()) {
      this.chunksGroup.remove(mesh);
      disposeObjectTree(mesh);
    }
    this.loadedChunks.clear();
    this.chunkGroundMeshes.clear();
    this.plazaPadMesh = null;
    this.chunkRocks = [];
    this.removedBlocks.clear();
    this.placedBlocks.clear();
    this.state.hotbarSlots = [...DEFAULT_HOTBAR_SLOTS];
    this.state.selectedHotbarIndex = 0;
    this.state.offHandItem = 'dirt';
    this.syncHeroDualHandMeshes();
    this.activeBlockDamage = null;
    this.bedrockFlashTimer = 0;
    this.clearVoxelGroup(this.worldVoxelGroup);
    this.clearRealmExcavations();
    this.voxelDirty = true;
    this.chunkSimData.clear();
    this.chunkTerrainGrids.clear();
    this.columnInfoCache.clear();
    this.chunkStageQueue = [];
    this.chunkUnloadQueue = [];
    this.deferredPropQueue = [];
    this.worldGenClient.bumpGeneration();
    this.completedTerrainPayloads.clear();
    this.inFlightTerrainKeys.clear();
    this.completedPlacementPayloads.clear();
    this.inFlightPlacementKeys.clear();
    this.dirtyVoxelChunks.clear();
    this.voxelWorkerInFlight = false;
    this.lastStreamCx = 999999;
    this.lastStreamCz = 999999;
    this.lastSaveSignature = '';
    this.lastHighlightKey = '';
    this.lastTargetBlockInfo = null;
    this.discoveredChunks.clear();
    this.resourceNodes = [];
    this.worldDoors = [];
    this.caveEntrances = [];
    setWorldCaveAnchors([
      { x: HIGHLAND_CAVE_POS.x, z: HIGHLAND_CAVE_POS.z, yaw: 0 },
      { x: EMBERVEIN_CAVE_POS.x, z: EMBERVEIN_CAVE_POS.z, yaw: 0 },
      { x: SUNSCORCH_CAVE_POS.x, z: SUNSCORCH_CAVE_POS.z, yaw: 0 },
      { x: GORGE_GATE_POS.x, z: GORGE_GATE_POS.z, yaw: 0.35 },
      { x: CATACOMBS_POS.x + 8, z: CATACOMBS_POS.z - 6, yaw: 0 },
      { x: FROSTPEAK_POS.x, z: FROSTPEAK_POS.z, yaw: 0 },
    ]);
    this.dungeonGates = [];
    this.chunkAnimals = [];
    this.chunkFish = [];
    this.chunkCruisers = [];
    this.chunkJellyfish = [];
    this.chunkBubbleStreams = [];
    if (this.oceanBubblePoolMesh) {
      this.oceanBubblePoolMesh.visible = false;
      this.oceanBubblePoolMesh.count = 0;
    }
    this.spinningWheels = [];
    this.overworldColliders = this.overworldColliders.filter((c) => c.chunkKey === 'world_static');
    this.vesselOnlyColliders = [];
    this.preResolveHarbors();
    this.applyAtmosphere(0);
    this.combatHoldTimer = 0;
    this.updateChunkStreaming(this.elapsedSec, 5);
    this.updateWeatherSystem(0.016, true);
    this.snapCameraToPlayer();
    this.updateDynamicAudio(0);
    this.emitHud();
    this.drawMinimap();
    this.renderImmediateFrame();
    this.callbacks.onToast('Generated a fresh seeded world & survival adventure in Harsania Capital.');
  }

  private openNpcDialogue(npc: RuntimeNpc): void {
    this.clearInputs();
    this.activeDialogueNpcId = npc.id;
    let line = '';
    if (npc.id === 'cherry') {
      line =
        this.state.itemCounts.candy > 0
          ? '"Brother! Did you bring sweet candy from Mira’s stall? Don’t tell Mother I slipped out!"'
          : '"You’re so serious today! Have you seen any sweet treats in Harsania?"';
    } else if (npc.id === 'den') {
      line = '"Careful near Sovyong Pass and the swirling Dungeon Gates opening across the north!"';
    } else if (npc.id === 'helga') {
      line = '"This world rewards only the strong. Mind our cottage, craft solid gear, and stay sharp."';
    } else if (npc.id === 'garon') {
      line = '"The wheat and pumpkins are coming in well. Sell surplus bundles to Mira or store them in the granary."';
    } else if (npc.id === 'mira') {
      line = '"Welcome! Step inside the tavern anytime, sell wheat, or study my Herbalist & Alchemy Folio."';
    } else if (npc.id === 'lyra') {
      line = '"Silverflow River runs fast today. Cross by the wooden bridges and watch the gorge for the Blue E-Rank Gate."';
    } else if (npc.id === 'kael') {
      line = '"Few travelers brave the Sunscorch Dunes. Mine iron veins or rest by our oasis pool."';
    } else if (npc.id === 'orin') {
      line = '"That Crimson S-Rank Gate radiates Monarch mana. Only an awakened warrior with the Arcane Grimoire should enter!"';
    } else {
      line = '"Great Gama’s steel has kept the northern border unbroken. Want a tonic or my Master Smithing Codex?"';
    }
    this.callbacks.onDialogueChange(this.buildDialogueSession(npc, line));
    gameAudio.speak(line, { speakerId: npc.id });
  }

  private buildDialogueSession(npc: RuntimeNpc, speech: string): DialogueSession {
    const buyableBooks = CRAFTING_BOOKS.filter(
      (b) => b.sellerNpc === npc.id && !this.state.unlockedBooks.includes(b.id),
    );
    return {
      npcId: npc.id,
      name: npc.name,
      role: npc.role,
      job: npc.job,
      currentActivity: npc.currentActivity,
      trust: npc.trust,
      fear: npc.fear,
      goal: npc.goal,
      speech,
      canGiveCandy: npc.id === 'cherry' && this.state.itemCounts.candy > 0,
      canBuyTonic: npc.id === 'torin',
      canBuyCandy: npc.id === 'mira',
      canSellWheat: npc.id === 'mira',
      wheatCount: this.state.itemCounts.wheat,
      buyableBooks,
    };
  }

  private findNearestInteractable(): {
    kind:
      | 'berry'
      | 'carriage'
      | 'npc'
      | 'door'
      | 'gate'
      | 'caveEntrance'
      | 'caveExit'
      | 'caveChest'
      | 'caveOre'
      | 'caveGate'
      | 'tameAnimal'
      | 'petCompanion'
      | 'campfireCook'
      | 'resource'
      | 'skillBook'
      | 'shrineBuild'
      | 'interiorExit'
      | 'interiorChest'
      | 'interiorBench'
      | 'interiorBed'
      | 'interiorStove'
      | 'bountyBoard'
      | 'waystone'
      | 'boardVessel'
      | 'disembarkVessel'
      | 'boardCarriage'
      | 'exitCarriage'
      | 'dockmaster'
      | 'shipwreck'
      | 'dungeonExit'
      | 'dungeonChest';
    label: string;
    berry?: RuntimeBerry;
    skillBook?: RuntimeSkillBook;
    npc?: RuntimeNpc;
    door?: RuntimeDoor;
    gate?: RuntimeDungeonGate;
    caveEntrance?: RuntimeCaveEntrance;
    caveChest?: RuntimeCaveChest;
    animal?: RuntimeAnimal;
    fantasy?: RuntimeFantasyCreature;
    petId?: string;
    node?: RuntimeResourceNode;
    waystone?: RuntimeWaystone;
    vessel?: RuntimeVessel;
    carriage?: RuntimeCarriage;
    dockmaster?: RuntimeDockmaster;
    shipwreck?: RuntimeShipwreck;
  } | null {
    if (this.locationMode === 'interior' && this.activeInterior) {
      const v = this.activeInterior.visual;
      if (Math.hypot(v.exitDoorPos.x - this.player.x, v.exitDoorPos.z - this.player.z) < 2.2) {
        return { kind: 'interiorExit', label: '[E] Step Outside' };
      }
      if (
        v.bedPos &&
        Math.hypot(v.bedPos.x - this.player.x, v.bedPos.z - this.player.z) < 2.6
      ) {
        return { kind: 'interiorBed', label: '[E] Sleep in Bed (Full HP & Dawn)' };
      }
      if (
        v.stovePos &&
        Math.hypot(v.stovePos.x - this.player.x, v.stovePos.z - this.player.z) < 2.5
      ) {
        return { kind: 'interiorStove', label: '[E] Cook Hearth Meal / Bake Bread' };
      }
      if (
        this.activeInterior.hasChest &&
        !this.activeInterior.chestOpened &&
        v.chestPos &&
        Math.hypot(v.chestPos.x - this.player.x, v.chestPos.z - this.player.z) < 2.6
      ) {
        return { kind: 'interiorChest', label: '[E] Open Storage Chest' };
      }
      if (
        v.workbenchPos &&
        Math.hypot(v.workbenchPos.x - this.player.x, v.workbenchPos.z - this.player.z) < 2.6
      ) {
        return { kind: 'interiorBench', label: '[E] Open Crafting Workbench' };
      }
      return null;
    }

    if (this.locationMode === 'cave' && this.activeCave) {
      const ep = this.activeCave.visual.exitPos;
      if (Math.hypot(ep.x - this.player.x, ep.z - this.player.z) < 3.8) {
        return { kind: 'caveExit', label: '[E] Climb Out to Surface' };
      }
      for (const g of this.activeCave.gates) {
        if (Math.hypot(g.x - this.player.x, g.z - this.player.z) < 4.8) {
          return {
            kind: 'caveGate',
            gate: g,
            label: `[E] Enter ${DUNGEON_META[g.rank].rarityLabel} Gate`,
          };
        }
      }
      for (const ch of this.activeCave.chests) {
        if (!ch.opened && Math.hypot(ch.x - this.player.x, ch.z - this.player.z) < 3.0) {
          return { kind: 'caveChest', caveChest: ch, label: '[E] Loot Rare Cavern Chest' };
        }
      }
      for (const ore of this.activeCave.ores) {
        if (ore.cooldown <= 0 && Math.hypot(ore.x - this.player.x, ore.z - this.player.z) < 3.4) {
          const oreName =
            ore.kind === 'mythril'
              ? 'Mythril Ore'
              : ore.kind === 'goldOre'
                ? 'Gold Vein'
                : ore.kind === 'crystal'
                  ? 'Mana Crystal'
                  : ore.kind === 'iron'
                    ? 'Iron Vein'
                    : ore.kind === 'coal'
                      ? 'Coal Seam'
                      : 'Cavern Stone';
          return { kind: 'caveOre', node: ore, label: `[E] Mine ${oreName}` };
        }
      }
      return null;
    }

    if (this.locationMode === 'dungeon' && this.activeDungeon) {
      if (
        this.activeDungeon.cleared &&
        !this.activeDungeon.chestClaimed &&
        Math.hypot(0 - this.player.x, -34 - this.player.z) < 3.6
      ) {
        return {
          kind: 'dungeonChest',
          label: `[E] Claim ${DUNGEON_META[this.activeDungeon.rank].rarityLabel} Clear Chest`,
        };
      }
      if (Math.hypot(0 - this.player.x, 13.6 - this.player.z) < 3.4) {
        return { kind: 'dungeonExit', label: '[E] Exit Dungeon Gate' };
      }
      return null;
    }

    for (const c of this.caveEntrances) {
      if (Math.hypot(c.x - this.player.x, c.z - this.player.z) < 5.0) {
        return { kind: 'caveEntrance', caveEntrance: c, label: `[E] Enter ${c.title}` };
      }
    }
    for (const g of this.dungeonGates) {
      if (Math.hypot(g.x - this.player.x, g.z - this.player.z) < 4.8) {
        return {
          kind: 'gate',
          gate: g,
          label: `[E] Enter ${DUNGEON_META[g.rank].rarityLabel} Gate`,
        };
      }
    }
    for (const d of this.worldDoors) {
      if (Math.hypot(d.x - this.player.x, d.z - this.player.z) < 5.2) {
        return { kind: 'door', door: d, label: `[E] Enter ${d.title}` };
      }
    }
    for (const b of this.placedBuilds) {
      if (b.kind === 'shrine' && Math.hypot(b.x - this.player.x, b.z - this.player.z) < 3.6) {
        return { kind: 'shrineBuild', label: '[E] Pray at Healing Shrine' };
      }
      if (b.kind === 'campfire' && Math.hypot(b.x - this.player.x, b.z - this.player.z) < 3.4) {
        return { kind: 'campfireCook', label: '[E] Cook Meat / Warm at Campfire' };
      }
    }
    if (this.activeVesselId) {
      const av = this.vessels.find((v) => v.id === this.activeVesselId);
      return {
        kind: 'disembarkVessel',
        vessel: av,
        label: av ? `[E] Leave Helm · ${av.name}` : '[E] Disembark Vessel',
      };
    }
    for (let i = 0; i < this.vessels.length; i++) {
      const v = this.vessels[i];
      const vClass: VesselClass = v.vesselClass ?? (v.kind === 'ship' ? 'sloop' : 'skiff');
      // Ship berths sit ~10.3m off the pier tip; keep reach generous so players can board directly from pier/slipway
      const range = vClass === 'galleon' ? 12.8 : vClass === 'sloop' ? 11.8 : 6.8;
      if (Math.hypot(v.x - this.player.x, v.z - this.player.z) < range) {
        return {
          kind: 'boardVessel',
          vessel: v,
          label: v.kind === 'ship' ? `[E] Take Helm · ${v.name}` : `[E] Board ${v.name}`,
        };
      }
    }
    for (let i = 0; i < this.shipwrecks.length; i++) {
      const wr = this.shipwrecks[i];
      if (!wr.looted && Math.hypot(wr.lootX - this.player.x, wr.lootZ - this.player.z) < 6.4) {
        return { kind: 'shipwreck', shipwreck: wr, label: wr.salvageLabel };
      }
    }
    for (const b of this.berries) {
      if (b.available && Math.hypot(b.x - this.player.x, b.z - this.player.z) < 3.2) {
        return { kind: 'berry', berry: b, label: '[E] Gather Wild Berries' };
      }
    }
    for (const sb of this.skillBooks) {
      if (!sb.collected && Math.hypot(sb.x - this.player.x, sb.z - this.player.z) < 3.2) {
        return {
          kind: 'skillBook',
          skillBook: sb,
          label: `[E] Read Skill Tome (${getSkillTierLabel(sb.tier)}): ${sb.title}`,
        };
      }
    }
    if (this.activeCarriageId) {
      const ac = this.carriages.find((c) => c.id === this.activeCarriageId);
      return {
        kind: 'exitCarriage',
        carriage: ac,
        label: ac ? `[E] Exit ${ac.name}` : '[E] Exit Carriage',
      };
    }
    for (let i = 0; i < this.carriages.length; i++) {
      const c = this.carriages[i];
      if (Math.hypot(c.x - this.player.x, c.z - this.player.z) < 4.8) {
        return {
          kind: 'boardCarriage',
          carriage: c,
          label: `[E] Drive ${c.name}`,
        };
      }
    }
    for (let i = 0; i < this.harborDockmasters.length; i++) {
      const dm = this.harborDockmasters[i];
      if (Math.hypot(dm.x - this.player.x, dm.z - this.player.z) < 4.2) {
        return {
          kind: 'dockmaster',
          dockmaster: dm,
          label: `[E] Dockmaster · Recall & Repair Vessels`,
        };
      }
    }
    for (let i = 0; i < this.waystoneShrines.length; i++) {
      const ws = this.waystoneShrines[i];
      if (Math.hypot(ws.x - this.player.x, ws.z - this.player.z) < 4.2) {
        const unlocked = this.unlockedWaystones.has(ws.id) || ws.defaultUnlocked;
        return {
          kind: 'waystone',
          waystone: ws,
          label: unlocked
            ? `[E] Rest & Save · ${ws.name}`
            : `[E] Attune & Save · ${ws.name}`,
        };
      }
    }
    if (Math.hypot(this.bountyBoardPos.x - this.player.x, this.bountyBoardPos.z - this.player.z) < 3.8) {
      return { kind: 'bountyBoard', label: '[E] Inspect Daily Bounty Board' };
    }
    if (Math.hypot(SOVYONG_POS.x - this.player.x, SOVYONG_POS.z - this.player.z) < 5.5) {
      return { kind: 'carriage', label: '[E] Inspect Wrecked Sovyong Carriage' };
    }
    for (const n of this.npcs) {
      if (Math.hypot(n.x - this.player.x, n.z - this.player.z) < 3.8) {
        return { kind: 'npc', npc: n, label: `[E] Talk to ${n.name}` };
      }
    }
    const canTameWith =
      this.state.itemCounts.bone > 0 ||
      this.state.itemCounts.rawMeat > 0 ||
      this.state.itemCounts.cookedMeat > 0 ||
      this.state.itemCounts.tonic > 0 ||
      this.state.itemCounts.berry > 0;
    if (canTameWith && this.tamedPets.length < MAX_TAMED_PETS) {
      for (const a of [...this.worldAnimals, ...this.chunkAnimals]) {
        if (
          a.alive &&
          (a.kind === 'wolf' || a.kind === 'fox' || a.kind === 'dog' || a.kind === 'boar') &&
          Math.hypot(a.x - this.player.x, a.z - this.player.z) < 3.8
        ) {
          const prof = getTamingProfile(a.kind);
          return {
            kind: 'tameAnimal',
            animal: a,
            label: `[E] Tame ${getAnimalStats(a.kind).label} (${prof.tierLabel})`,
          };
        }
      }
      for (const fc of this.fantasyCreatures) {
        if (fc.alive && !fc.isBoss && Math.hypot(fc.x - this.player.x, fc.z - this.player.z) < 4.4) {
          const prof = getTamingProfile(fc.kind);
          return {
            kind: 'tameAnimal',
            fantasy: fc,
            label: `[E] Tame ${fc.label} (${prof.tierLabel})`,
          };
        }
      }
    }
    for (const p of this.tamedPets) {
      if (!p.parkedForTravel && Math.hypot(p.x - this.player.x, p.z - this.player.z) < 2.8) {
        return { kind: 'petCompanion', petId: p.id, label: `[E] Pet ${p.name}` };
      }
    }
    for (const node of this.resourceNodes) {
      if (node.cooldown <= 0 && Math.hypot(node.x - this.player.x, node.z - this.player.z) < 3.5) {
        const action =
          node.kind === 'wood'
            ? 'Chop Timber'
            : node.kind === 'crate'
              ? getCacheRewardSpec(node.cacheVariant ?? 'crate').actionLabel
              : node.kind === 'herb'
                ? 'Gather Highland Herbs'
                : node.kind === 'wheat'
                  ? 'Harvest Golden Wheat'
                  : node.kind === 'pumpkin'
                    ? 'Harvest Farm Pumpkin'
                    : node.kind === 'crystal'
                      ? 'Mine Mana Crystal'
                      : node.kind === 'iron'
                        ? 'Mine Iron Ore'
                        : node.kind === 'coal'
                          ? 'Mine Coal Seam'
                          : node.kind === 'goldOre'
                            ? 'Mine Gold Ore'
                            : node.kind === 'mythril'
                              ? 'Mine Mythril Ore'
                              : 'Mine Stone';
        return { kind: 'resource', node, label: `[E] ${action}` };
      }
    }
    return null;
  }

  private emitHud(): void {
    const { cx, cz } = this.getChunkCoords(this.player.x, this.player.z);
    const distSovyong = Math.hypot(this.player.x - SOVYONG_POS.x, this.player.z - SOVYONG_POS.z);
    const distPasture = Math.hypot(this.player.x - PASTURE_POS.x, this.player.z - PASTURE_POS.z);
    const distRiverford = Math.hypot(this.player.x - RIVERFORD_POS.x, this.player.z - RIVERFORD_POS.z);
    const distOasis = Math.hypot(this.player.x - OASIS_POS.x, this.player.z - OASIS_POS.z);
    const distFrostpeak = Math.hypot(this.player.x - FROSTPEAK_POS.x, this.player.z - FROSTPEAK_POS.z);
    const distCatacombs = Math.hypot(this.player.x - CATACOMBS_POS.x, this.player.z - CATACOMBS_POS.z);

    let zoneName = 'Wilderness Frontier';
    if (this.locationMode === 'interior' && this.activeInterior) {
      zoneName = this.activeInterior.title;
    } else if (this.locationMode === 'cave' && this.activeCave) {
      zoneName = this.activeCave.title;
    } else if (this.locationMode === 'dungeon' && this.activeDungeon) {
      zoneName = this.activeDungeon.title;
    } else if (
      this.player.x >= 10 &&
      this.player.x <= 48 &&
      this.player.z >= 10 &&
      this.player.z <= 45
    ) {
      zoneName = 'Harsania Royal Farm Estate';
    } else if (Math.hypot(this.player.x, this.player.z) < 56) {
      zoneName = 'Harsania Capital';
    } else if (distSovyong < 28) {
      zoneName = 'Sovyong Ambush Pass';
    } else if (distPasture < 30) {
      zoneName = 'Northern Highland Pasture';
    } else if (distRiverford < 30) {
      zoneName = 'Riverford Market Town';
    } else if (distOasis < 34) {
      zoneName = 'Sunscorch Oasis City';
    } else if (distFrostpeak < 28) {
      zoneName = 'Frostpeak Shrine';
    } else if (distCatacombs < 28) {
      zoneName = 'Iron Hand Catacombs';
    } else {
      const wZoneCheck = classifyWaterZone(this.player.x, this.player.z, this.worldSeed);
      if (wZoneCheck === 'deep_ocean') zoneName = 'Abyssal Deep Ocean';
      else if (wZoneCheck === 'ocean') zoneName = 'Open Ocean';
      else if (wZoneCheck === 'shallow_coast') zoneName = 'Coral Coast & Shoals';
      else zoneName = getBiomeLabel(getBiomeAt(this.player.x, this.player.z, this.worldSeed));
    }

    const nextQ = this.state.quests.find((q) => !q.done) || this.state.quests[this.state.quests.length - 1];
    const dHorse = Math.hypot(this.player.x - this.horseEntity.x, this.player.z - this.horseEntity.z);
    const horsePromptMode: 'dismount' | 'mount' | 'whistle' = this.state.mounted
      ? 'dismount'
      : dHorse < 5.5
        ? 'mount'
        : 'whistle';

    const interact = this.findNearestInteractable();
    const atmo = ATMO_PRESETS[this.state.atmoIndex % ATMO_PRESETS.length];
    const c = this.state.itemCounts;

    const inventory = buildInventoryView({
      hero: this.state.hero,
      equippedWeapon: this.state.equippedWeapon,
      equippedPickaxe: this.state.equippedPickaxe,
      hp: this.state.hp,
      maxHp: this.state.maxHp,
      hunger: this.state.hunger,
      maxHunger: this.state.maxHunger,
      itemCounts: c,
    });

    const boss = this.activeDungeon?.monsters.find((m) => m.isBoss);
    const activeDungeonHud = this.activeDungeon
      ? {
          rank: this.activeDungeon.rank,
          rarityLabel: DUNGEON_META[this.activeDungeon.rank].rarityLabel,
          findRateLabel: DUNGEON_META[this.activeDungeon.rank].findRateLabel,
          title: this.activeDungeon.title,
          monstersRemaining: this.activeDungeon.monsters.filter((m) => m.alive).length,
          bossName: this.activeDungeon.bossName,
          bossHp: boss && boss.alive ? Math.max(0, Math.round(boss.hp)) : 0,
          bossMaxHp: this.activeDungeon.bossMaxHp,
          cleared: this.activeDungeon.cleared,
        }
      : null;

    const skillBonuses = this.getSkillBonuses();
    const startSkillDef = this.state.startingSkillId
      ? SKILLS_CATALOG.find((s) => s.id === this.state.startingSkillId) ?? null
      : null;
    const skillParams = {
      level: this.state.level,
      skillRanks: this.state.skillRanks,
      skillAwakenings: this.state.skillAwakenings,
      hiddenSkillUnlocked: this.state.hiddenSkillUnlocked,
    };
    const castSpec = getBestCastableSkill({
      ...skillParams,
      preferredSkillId: this.state.selectedActiveSkillId,
    });
    const cooldownRemaining = Number(Math.max(0, this.activeSkillCooldown).toFixed(1));
    const ownedCastSkills = getOwnedCastSkills(skillParams).map((s) => ({
      skillId: s.skillId,
      castName: s.castName,
      tier: s.tier,
      rank: s.rank,
      awakening: s.awakening,
      cooldownRemaining,
      cooldownTotal: s.cooldownSec,
      isHighTier: s.isHighTier,
    }));
    const activeSkillId = castSpec?.skillId ?? null;
    const playerWaterDepthM =
      this.locationMode === 'world' && !this.isAnyBridgeAt(this.player.x, this.player.z)
        ? getWaterDepthMeters(this.player.x, this.player.z, this.worldSeed)
        : 0;
    const hudWaterZone =
      this.locationMode === 'world' ? classifyWaterZone(this.player.x, this.player.z, this.worldSeed) : 'land';
    const hudUnderwater = this.isCameraUnderwater || this.isHeadUnderwater;
    if (typeof document !== 'undefined') {
      document.body.dataset.underwater = String(hudUnderwater);
      document.body.dataset.waterZone = hudWaterZone;
      document.body.dataset.oxygen = String(Math.round(this.oxygen));
    }
    this.callbacks.onHudUpdate({
      hero: this.state.hero,
      mounted: this.state.mounted,
      sprintActive: (this.shiftHeld || this.sprintToggled) && !this.sprintStamina.fatigued,
      horsePromptMode,
      hp: Math.max(0, Math.round(this.state.hp)),
      maxHp: this.state.maxHp,
      hunger: Math.max(0, Math.round(this.state.hunger)),
      maxHunger: this.state.maxHunger,
      oxygen: Math.round(this.oxygen),
      maxOxygen: MAX_OXYGEN,
      isUnderwater: hudUnderwater,
      waterDepthBlocks: Number((playerWaterDepthM / BLOCK_LAYER_HEIGHT).toFixed(1)),
      waterZone: hudWaterZone,
      level: this.state.level,
      xp: this.state.xp,
      xpToNext: xpForNextLevel(this.state.level),
      skillPoints: this.state.skillPoints,
      bonusAttackDamage: skillBonuses.bonusAttackDamage + computeLevelAttackBonus(this.state.level),
      hungerDrainMultiplier: skillBonuses.hungerDrainMultiplier,
      hiddenSkillUnlocked: this.state.hiddenSkillUnlocked,
      startingSkillId: this.state.startingSkillId,
      startingSkillName: startSkillDef ? startSkillDef.name : null,
      startingSkillTier: startSkillDef ? startSkillDef.tier : null,
      hardWorkProgress: this.state.hardWorkProgress,
      hardWorkThreshold: HARD_WORK_THRESHOLD,
      hardWorkSkillsEarned: this.state.hardWorkSkillsEarned,
      foundSkillBookIds: [...this.state.foundSkillBookIds],
      totalWorldSkillBooks: SKILL_BOOKS_CATALOG.length,
      skillBooksLootedCount: this.state.skillBooksLootedCount,
      claimedMilestoneLevels: [...this.state.claimedMilestoneLevels],
      pendingMilestoneOffer: this.state.pendingMilestoneOffers[0] ?? null,
      selectedActiveSkillId: activeSkillId,
      activeCastSkill: castSpec
        ? {
            skillId: castSpec.skillId,
            castName: castSpec.castName,
            tier: castSpec.tier,
            rank: castSpec.rank,
            awakening: castSpec.awakening,
            cooldownRemaining,
            cooldownTotal: castSpec.cooldownSec,
            isHighTier: castSpec.isHighTier,
          }
        : null,
      ownedCastSkills,
      skills: buildSkillViews({
        level: this.state.level,
        skillPoints: this.state.skillPoints,
        skillRanks: this.state.skillRanks,
        skillAwakenings: this.state.skillAwakenings,
        hiddenSkillUnlocked: this.state.hiddenSkillUnlocked,
        selectedActiveSkillId: activeSkillId,
      }),
      coins: this.state.coins,
      tonics: c.tonic,
      candies: c.candy,
      berries: c.berry,
      wheatHarvested: c.wheat,
      signets: c.signet,
      banditsDefeated: this.state.banditsDefeated,
      dungeonsCleared: this.state.dungeonsCleared,
      oresMined: this.state.oresMined,
      equippedWeapon: this.state.equippedWeapon,
      equippedPickaxe: this.state.equippedPickaxe,
      selectedBuildKind: this.state.selectedBuildKind,
      atmoIndex: this.state.atmoIndex,
      atmoName: atmo.name,
      atmoIcon: atmo.icon,
      weather: {
        kind: this.activeWeather.kind,
        label: this.activeWeather.label,
        intensity: Number(this.activeWeather.intensity.toFixed(2)),
        speedMultiplier: Number(this.activeWeather.speedMultiplier.toFixed(2)),
        visibilityRange: Number(this.activeWeather.visibilityRange.toFixed(1)),
        visibilityPct: this.activeWeather.visibilityPct,
        fogNear: Number(this.activeWeather.fogNear.toFixed(1)),
        fogFar: Number(this.activeWeather.fogFar.toFixed(1)),
        ambientHint: this.activeWeather.ambientHint,
        dayNumber: this.activeWeather.dayNumber,
        weekNumber: this.activeWeather.weekNumber,
        dayOfWeek: this.activeWeather.dayOfWeek,
        season: this.activeWeather.season,
        seasonLabel: this.activeWeather.seasonLabel,
        dayOfSeason: this.activeWeather.dayOfSeason,
        daysPerSeason: this.activeWeather.daysPerSeason,
      },
      zoneName,
      biomeName:
        this.locationMode === 'world'
          ? hudWaterZone === 'deep_ocean'
            ? 'Deep Ocean Trench'
            : hudWaterZone === 'ocean'
              ? 'Oceanic Waters'
              : hudWaterZone === 'shallow_coast'
                ? 'Coastal Reef & Beach'
                : getBiomeLabel(getBiomeAt(this.player.x, this.player.z, this.worldSeed))
          : this.locationMode === 'cave'
            ? 'Underground Ore Cavern'
            : this.locationMode === 'dungeon'
              ? 'Awakened Dungeon Instance'
              : 'Building Interior',
      locationMode: this.locationMode,
      interiorTitle: this.activeInterior ? this.activeInterior.title : null,
      caveTitle: this.activeCave ? this.activeCave.title : null,
      activeDungeon: activeDungeonHud,
      activeQuestTitle: nextQ.title,
      interactLabel: interact ? interact.label : null,
      playerX: this.player.x,
      playerZ: this.player.z,
      playerYaw: this.player.yaw,
      worldSeed: this.worldSeed,
      chunkX: cx,
      chunkZ: cz,
      discoveredChunksCount: this.discoveredChunks.size,
      discoveredChunks: Array.from(this.discoveredChunks),
      mapCaves: this.caveEntrances.map((c) => ({ x: c.x, z: c.z, title: c.title })),
      mapGates: this.dungeonGates.map((g) => ({ x: g.x, z: g.z, rank: g.rank })),
      mapBuilds: this.placedBuilds.map((b) => ({ x: b.x, z: b.z, kind: b.kind })),
      minimapSpanMeters: getVisibleWorldSpanMeters(
        132,
        NorthWallEngine.MINIMAP_SCALES[this.minimapZoomIndex],
      ),
      quests: this.state.quests.map((q) => ({ ...q })),
      bountyBoard: {
        dayNumber: this.state.bountyBoard.dayNumber,
        totalClaimed: this.state.bountyBoard.totalClaimed,
        contracts: this.state.bountyBoard.contracts.map((ct) => ({ ...ct })),
      },
      npcs: this.npcs.map((n) => ({
        id: n.id,
        name: n.name,
        role: n.role,
        job: n.job,
        currentActivity: n.currentActivity,
        trust: n.trust,
        fear: n.fear,
        goal: n.goal,
      })),
      tamedPets: this.tamedPets.map(({ id, kind, name, hp, maxHp, dangerTier, bond, mood, stamina, command, guardX, guardZ }) => ({
        id,
        kind,
        name,
        hp,
        maxHp,
        dangerTier,
        bond,
        mood,
        stamina,
        command,
        guardX,
        guardZ,
      })),
      inventory,
      unlockedBooks: [...this.state.unlockedBooks],
      discoveredRecipes: [...this.state.discoveredRecipes],
      itemCounts: { ...c },
      hotbarSlots: [...this.state.hotbarSlots],
      selectedHotbarIndex: this.state.selectedHotbarIndex,
      offHandItem: this.state.offHandItem,
      playerBlockY: this.getPlayerBlockY(),
      isUnderground: this.isPlayerUnderground(),
      placedBuildsCount: this.placedBuilds.length,
      targetBlock: this.getHudTargetBlockInfo(),
      targetMob: this.getHudTargetMobInfo(),
      cameraMode: this.cameraMode,
      freeLook360: this.freeLook360,
      unlockedWaystones: Array.from(this.unlockedWaystones),
      waystoneNodes: this.waystoneDefs.map((w) => ({
        id: w.id,
        name: w.name,
        regionName: w.regionName,
        countryId: w.countryId,
        x: w.x,
        z: w.z,
        isPort: w.isPort,
        fastTravelCost: w.fastTravelCost,
        unlocked: this.unlockedWaystones.has(w.id) || w.defaultUnlocked,
      })),
      fastTravelCooldownSec: Number(this.fastTravelCooldownSec.toFixed(1)),
      discoveredRegions: Array.from(this.discoveredRegions),
      currentCountry: (() => {
        const ctry = resolveCountryAt(this.player.x, this.player.z, this.worldSeed);
        return { id: ctry.id, name: ctry.name, subtitle: ctry.subtitle, accentHex: ctry.accentHex };
      })(),
      regionBanner: this.regionBanner
        ? {
            name: this.regionBanner.name,
            subtitle: this.regionBanner.subtitle,
            accentHex: this.regionBanner.accentHex,
          }
        : null,
      activeVessel: (() => {
        const av = this.activeVesselId ? this.vessels.find((v) => v.id === this.activeVesselId) : null;
        return av
          ? {
              id: av.id,
              kind: av.kind,
              name: av.name,
              speedKnots: Math.round(Math.abs(av.speed) * 19.4) / 10,
              supplies: Math.round(av.supplies),
            }
          : null;
      })(),
      ownedBoats: [...this.ownedBoats],
      activeCraftedBoatTier: this.activeCraftedBoatTier,
      vesselPrompt:
        interact && (interact.kind === 'boardVessel' || interact.kind === 'disembarkVessel')
          ? interact.label
          : null,
      activeWaypoint: this.activeWaypoint ? { ...this.activeWaypoint } : null,
      mapStamps: this.mapStamps.map((s) => ({ ...s })),
      mapVessels: this.vessels.map((v) => ({
        id: v.id,
        kind: v.kind,
        name: v.name,
        x: v.x,
        z: v.z,
      })),
      activeTaming: (() => {
        const t = this.activeTaming;
        if (!t) return null;
        const prof = getTamingProfile(t.kind);
        const curHp = t.fantasy ? t.fantasy.hp : t.animal?.hp ?? 0;
        const maxHp = Math.max(1, t.fantasy ? t.fantasy.maxHp : t.animal?.maxHp ?? 1);
        const stagger = (t.fantasy ? t.fantasy.staggerTimer ?? 0 : t.animal?.staggerTimer ?? 0) > 0;
        const resist = (t.fantasy ? t.fantasy.aggroResistTimer ?? 0 : t.animal?.aggroResistTimer ?? 0) > 0;
        return {
          targetLabel: t.label,
          dangerTier: prof.dangerTier,
          tierLabel: prof.tierLabel,
          riskLabel: prof.riskLabel,
          trust: Math.round(t.trust),
          maxTrust: prof.trustNeeded,
          hint: prof.hint,
          aggroResisting: resist,
          staggered: stagger,
          hpPct: Math.round((curHp / maxHp) * 100),
        };
      })(),
      perfStats: this.renderer ? this.perfReport : undefined,
      combat: buildCombatHudSnapshot(
        this.combatFeel,
        this.sprintStamina.stamina,
        MAX_SPRINT_STAMINA,
        this.sprintStamina.fatigued,
      ),
    });
  }

  private getHudTargetBlockInfo(): HudSnapshot['targetBlock'] {
    if (this.uiPaused || this.state.mounted) return null;
    if (this.lastHighlightKey !== '') return this.lastTargetBlockInfo;
    const rayResult = this.raycastAimTarget(MINING_REACH_METERS);
    const hit = rayResult?.hit;
    if (!hit) return null;
    const realmKey = this.getCurrentRealmKey();
    const bx = hit.bx;
    const by = hit.by;
    const bz = hit.bz;
    const kind = hit.kind;

    const stats = getTerrainBlockStats(kind);
    const vKey = voxelKey(realmKey, bx, by, bz);
    const isPlaced = this.placedBlocks.has(vKey);
    const hp =
      this.activeBlockDamage && this.activeBlockDamage.colKey === vKey && this.activeBlockDamage.blockY === by
        ? this.activeBlockDamage.hitsLeft
        : stats.maxHits;

    return {
      label: stats.label,
      blockY: by,
      hp: stats.breakable ? Math.max(0, Math.round(hp)) : 999,
      maxHits: stats.breakable ? stats.maxHits : 999,
      breakable: stats.breakable,
      canPlaceHere: Boolean(rayResult?.place && rayResult.place.by > BEDROCK_Y),
      isPlaced,
      isRemovable: isPlaced,
    };
  }

  private getHudTargetMobInfo(): HudSnapshot['targetMob'] {
    if (this.uiPaused) return null;
    const maxTargetRange =
      this.locationMode === 'world' ? Math.min(8.5, this.activeWeather.targetLockRange) : 8.5;
    const nowSec = this.elapsedSec;
    const qpx = Math.round(this.player.x * 6);
    const qpz = Math.round(this.player.z * 6);
    const qyaw = Math.round(this.camYaw * 25);
    const qpitch = Math.round((this.cameraMode === 'fpp' ? this.fppPitch : this.camPitch) * 25);
    const cache = this.targetMobCache;
    if (
      cache.valid &&
      nowSec >= cache.ts &&
      nowSec - cache.ts < 0.14 &&
      cache.loc === this.locationMode &&
      cache.px === qpx &&
      cache.pz === qpz &&
      cache.cyaw === qyaw &&
      cache.cpitch === qpitch &&
      cache.range === maxTargetRange
    ) {
      return cache.result;
    }

    const ray = this.getAimRay();
    const lookLen = Math.hypot(ray.dx, ray.dz) || 1;
    const ldx = ray.dx / lookLen;
    const ldz = ray.dz / lookLen;
    const maxRangeSq = maxTargetRange * maxTargetRange;
    const playerX = this.player.x;
    const playerZ = this.player.z;

    let bestScore = Infinity;
    let bestName = '';
    let bestHp = 0;
    let bestMaxHp = 0;
    let bestHostile = false;
    let bestX = 0;
    let bestZ = 0;

    const considerAnimal = (a: RuntimeAnimal) => {
      if (!a.alive) return;
      const dx = a.x - playerX;
      if (dx > maxTargetRange || dx < -maxTargetRange) return;
      const dz = a.z - playerZ;
      if (dz > maxTargetRange || dz < -maxTargetRange) return;
      const distSq = dx * dx + dz * dz;
      if (distSq > maxRangeSq) return;
      const d = Math.sqrt(distSq);
      const dot = d > 0.1 ? (dx * ldx + dz * ldz) / d : 1;
      if (d > 3.8 && dot < 0.25) return;
      const score = d - dot * 2.5;
      if (score < bestScore) {
        bestScore = score;
        bestName = getAnimalStats(a.kind).label;
        bestHp = a.hp;
        bestMaxHp = a.maxHp;
        bestHostile = a.aggro;
        bestX = a.x;
        bestZ = a.z;
      }
    };

    const consider = (x: number, z: number, name: string, hp: number, maxHp: number, hostile: boolean) => {
      const dx = x - playerX;
      if (dx > maxTargetRange || dx < -maxTargetRange) return;
      const dz = z - playerZ;
      if (dz > maxTargetRange || dz < -maxTargetRange) return;
      const distSq = dx * dx + dz * dz;
      if (distSq > maxRangeSq) return;
      const d = Math.sqrt(distSq);
      const dot = d > 0.1 ? (dx * ldx + dz * ldz) / d : 1;
      if (d > 3.8 && dot < 0.25) return;
      const score = d - dot * 2.5;
      if (score < bestScore) {
        bestScore = score;
        bestName = name;
        bestHp = hp;
        bestMaxHp = maxHp;
        bestHostile = hostile;
        bestX = x;
        bestZ = z;
      }
    };

    if (this.locationMode === 'world') {
      for (let i = 0; i < this.worldAnimals.length; i++) considerAnimal(this.worldAnimals[i]);
      for (let i = 0; i < this.chunkAnimals.length; i++) considerAnimal(this.chunkAnimals[i]);
      for (let i = 0; i < this.bandits.length; i++) {
        const b = this.bandits[i];
        if (!b.alive) continue;
        consider(b.x, b.z, b.name, b.hp, b.maxHp, true);
      }
      if (!this.state.mounted) {
        consider(this.horseEntity.x, this.horseEntity.z, 'Warhorse', this.horseEntity.hp, this.horseEntity.maxHp, false);
      }
    } else if (this.locationMode === 'cave' && this.activeCave) {
      const beasts = this.activeCave.beasts;
      for (let i = 0; i < beasts.length; i++) {
        const b = beasts[i];
        if (!b.alive) continue;
        consider(b.x, b.z, b.name, b.hp, b.maxHp, true);
      }
    } else if (this.locationMode === 'dungeon' && this.activeDungeon) {
      const monsters = this.activeDungeon.monsters;
      for (let i = 0; i < monsters.length; i++) {
        const m = monsters[i];
        if (!m.alive) continue;
        consider(m.x, m.z, m.name, m.hp, m.maxHp, true);
      }
    }
    for (let i = 0; i < this.tamedPets.length; i++) {
      const p = this.tamedPets[i];
      consider(p.x, p.z, p.name, p.hp, p.maxHp, false);
    }

    const result: HudSnapshot['targetMob'] =
      bestScore < Infinity
        ? { name: bestName, hp: bestHp, maxHp: bestMaxHp, hostile: bestHostile }
        : null;
    const worldPos = bestScore < Infinity ? { x: bestX, z: bestZ, hostile: bestHostile } : null;
    cache.valid = true;
    cache.ts = nowSec;
    cache.loc = this.locationMode;
    cache.px = qpx;
    cache.pz = qpz;
    cache.cyaw = qyaw;
    cache.cpitch = qpitch;
    cache.range = maxTargetRange;
    cache.result = result;
    cache.worldPos = worldPos;
    return result;
  }

  private drawMinimap(): void {
    this.minimapRenderer.render({
      canvas: this.minimapCanvas,
      locationMode: this.locationMode,
      worldSeed: this.worldSeed,
      minimapScale: NorthWallEngine.MINIMAP_SCALES[this.minimapZoomIndex],
      playerX: this.player.x,
      playerZ: this.player.z,
      playerYaw: this.player.yaw,
      activeDungeon: this.activeDungeon,
      activeCave: this.activeCave,
      caveEntrances: this.caveEntrances,
      dungeonGates: this.dungeonGates,
      placedBuilds: this.placedBuilds,
      bandits: this.bandits,
      npcs: this.npcs,
      horse: {
        x: this.horseEntity.x,
        z: this.horseEntity.z,
        mounted: this.state.mounted,
        isGama: true,
      },
      activeWaypoint: this.activeWaypoint,
      mapStamps: this.mapStamps,
      vessels: this.vessels,
      waystones: this.waystoneDefs.map((w) => ({
        x: w.x,
        z: w.z,
        unlocked: this.unlockedWaystones.has(w.id) || w.defaultUnlocked,
        isPort: w.isPort,
      })),
    });
  }

  public triggerDodgeRoll(): void {
    if (this.uiPaused || this.wasSwimming || this.activeVesselId || this.activeCarriageId || this.state.mounted) {
      return;
    }
    const moveRight = this.moveCodes.has('KeyD') || this.moveCodes.has('ArrowRight');
    const moveLeft = this.moveCodes.has('KeyA') || this.moveCodes.has('ArrowLeft');
    const moveDown = this.moveCodes.has('KeyS') || this.moveCodes.has('ArrowDown');
    const moveUp = this.moveCodes.has('KeyW') || this.moveCodes.has('ArrowUp');
    const rawX = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0) + this.touchMoveVec.x;
    const rawZ = (moveDown ? 1 : 0) - (moveUp ? 1 : 0) + this.touchMoveVec.z;
    let dirX = Math.sin(this.player.yaw);
    let dirZ = Math.cos(this.player.yaw);
    const rawLen = Math.hypot(rawX, rawZ);
    if (rawLen > 0.05) {
      const nx = rawX / rawLen;
      const nz = rawZ / rawLen;
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      dirX = nx * cosY + nz * sinY;
      dirZ = -nx * sinY + nz * cosY;
    }
    const res = tryStartDodge(
      this.combatFeel,
      this.sprintStamina.stamina,
      this.sprintStamina.fatigued,
      dirX,
      dirZ,
    );
    if (!res.started) {
      if (res.reason === 'stamina' || res.reason === 'fatigued') {
        this.callbacks.onToast('Low stamina — wait a moment before dodging!');
      }
      return;
    }
    this.sprintStamina.stamina = Math.max(0, this.sprintStamina.stamina - res.staminaCost);
    this.blockKeyHeld = false;
    this.blockMouseHeld = false;
    this.visualFx.spawnBurstParticles(this.player.x, this.player.worldY + 0.25, this.player.z, 0xe2e8f0, 0x93c5fd, 5, 'hit', 1.2);
  }

  public setBlockHeld(held: boolean): void {
    if (this.uiPaused && held) return;
    this.blockKeyHeld = held;
    setBlockState(this.combatFeel, held || this.blockMouseHeld);
    if (!this.uiPaused) {
      this.emitHud();
    }
  }

  private applyIncomingPlayerHit(
    rawDamage: number,
    damageReduction: number,
    isBoss: boolean,
    label?: string,
  ): { outcome: 'dodged' | 'parry' | 'blocked' | 'hit'; damage: number; staggerTarget: boolean } {
    const res = resolveIncomingHit(this.combatFeel, rawDamage, damageReduction, isBoss);
    triggerCombatPunch(this.combatFeel, res.hitstopSec, res.shakeIntensity, res.fovKick);
    triggerOutcomeFlash(this.combatFeel, res.outcome);
    if (res.staminaDrain > 0) {
      this.sprintStamina.stamina = Math.max(0, this.sprintStamina.stamina - res.staminaDrain);
    }
    if (res.outcome === 'dodged') {
      this.visualFx.spawnCombatLabel(this.player.x, this.player.worldY, this.player.z, 'DODGE!', '#7dd3fc', '#0f172a', 0x38bdf8, 5);
    } else if (res.outcome === 'parry') {
      gameAudio.playSwordClash('parry');
      this.visualFx.spawnCombatLabel(this.player.x, this.player.worldY, this.player.z, 'PARRY!', '#fde047', '#451a03', 0xfacc15, 10);
      this.callbacks.onToast(label ? `Perfect Parry vs ${label}!` : 'Perfect Parry!');
    } else if (res.outcome === 'blocked') {
      gameAudio.playSwordClash('block');
      this.state.hp = Math.max(0, this.state.hp - res.damage);
      this.visualFx.spawnCombatLabel(this.player.x, this.player.worldY, this.player.z, `BLOCKED -${res.damage}`, '#e2e8f0', '#0f172a', 0x94a3b8, 5);
    } else {
      this.state.hp = Math.max(0, this.state.hp - res.damage);
    }
    this.emitHud();
    return { outcome: res.outcome, damage: res.damage, staggerTarget: res.staggerTarget };
  }

  private renderWithOriginAndShake(): void {
    if (!this.renderer) return;
    let ox = 0;
    let oz = 0;
    if (this.locationMode === 'world') {
      const shift = computeFloatingOriginShift(
        this.player.x,
        this.player.z,
        this.worldRenderOriginX,
        this.worldRenderOriginZ,
        CHUNK_SIZE,
      );
      this.worldRenderOriginX = shift.originX;
      this.worldRenderOriginZ = shift.originZ;
      ox = shift.originX;
      oz = shift.originZ;
    } else {
      this.worldRenderOriginX = 0;
      this.worldRenderOriginZ = 0;
    }

    const s = this.combatFeel.shakeIntensity;
    const shakeX = s > 0 ? Math.sin(this.elapsedSec * 91.3) * s : 0;
    const shakeY = s > 0 ? Math.cos(this.elapsedSec * 113.7) * s * 0.72 : 0;
    const shakeZ = s > 0 ? Math.sin(this.elapsedSec * 77.9 + 1.3) * s * 0.65 : 0;
    if (s > 0) {
      this.camera.position.x += shakeX;
      this.camera.position.y += shakeY;
      this.camera.position.z += shakeZ;
    }
    try {
      if (this.chunkAssetCache?.waterMat.uniforms.uOriginOffset) {
        this.chunkAssetCache.waterMat.uniforms.uOriginOffset.value.set(ox, oz);
      }
      const capTriOffset = this.chunkAssetCache?.groundMatCap.userData.triOriginOffset as
        | { value: THREE.Vector2 }
        | undefined;
      if (capTriOffset) capTriOffset.value.set(ox, oz);
      const wildTriOffset = this.chunkAssetCache?.groundMatWild.userData.triOriginOffset as
        | { value: THREE.Vector2 }
        | undefined;
      if (wildTriOffset) wildTriOffset.value.set(ox, oz);
      if (ox !== 0 || oz !== 0) {
        this.overworldGroup.position.x -= ox;
        this.overworldGroup.position.z -= oz;
        this.camera.position.x -= ox;
        this.camera.position.z -= oz;
        this.petsGroup.position.x -= ox;
        this.petsGroup.position.z -= oz;
        this.blockHighlightMesh.position.x -= ox;
        this.blockHighlightMesh.position.z -= oz;
        this.placePreviewMesh.position.x -= ox;
        this.placePreviewMesh.position.z -= oz;
        this.playerTorchLight.position.x -= ox;
        this.playerTorchLight.position.z -= oz;
        this.visualFx.group.position.x -= ox;
        this.visualFx.group.position.z -= oz;
        this.weatherFx.group.position.x -= ox;
        this.weatherFx.group.position.z -= oz;
        this.sunLight.position.x -= ox;
        this.sunLight.position.z -= oz;
        this.sunLight.target.position.x -= ox;
        this.sunLight.target.position.z -= oz;
        this.rimLight.position.x -= ox;
        this.rimLight.position.z -= oz;
        if (this.mokshRig) {
          this.mokshRig.root.position.x -= ox;
          this.mokshRig.root.position.z -= oz;
        }
        try {
          this.renderer.render(this.scene, this.camera);
        } finally {
          this.overworldGroup.position.x += ox;
          this.overworldGroup.position.z += oz;
          this.camera.position.x += ox;
          this.camera.position.z += oz;
          this.petsGroup.position.x += ox;
          this.petsGroup.position.z += oz;
          this.blockHighlightMesh.position.x += ox;
          this.blockHighlightMesh.position.z += oz;
          this.placePreviewMesh.position.x += ox;
          this.placePreviewMesh.position.z += oz;
          this.playerTorchLight.position.x += ox;
          this.playerTorchLight.position.z += oz;
          this.visualFx.group.position.x += ox;
          this.visualFx.group.position.z += oz;
          this.weatherFx.group.position.x += ox;
          this.weatherFx.group.position.z += oz;
          this.sunLight.position.x += ox;
          this.sunLight.position.z += oz;
          this.sunLight.target.position.x += ox;
          this.sunLight.target.position.z += oz;
          this.rimLight.position.x += ox;
          this.rimLight.position.z += oz;
          if (this.mokshRig) {
            this.mokshRig.root.position.x += ox;
            this.mokshRig.root.position.z += oz;
          }
        }
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    } finally {
      if (s > 0) {
        this.camera.position.x -= shakeX;
        this.camera.position.y -= shakeY;
        this.camera.position.z -= shakeZ;
      }
    }
  }

  private tick = (): void => {
    if (this.disposed || this.contextLost || !this.renderer) return;

    const frameStartMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let terrainMs = 0;
    let meshMs = 0;
    let aiMs = 0;
    let renderMs = 0;
    const profiling = this.perfProfilerEnabled && typeof performance !== 'undefined';
    if (profiling) {
      this.perfPhaseFrameMs.fill(0);
    }

    this.frameCounter = (this.frameCounter + 1) | 0;
    const rawDeltaSec = this.lastFramePerfMs > 0 ? Math.max(0, (frameStartMs - this.lastFramePerfMs) / 1000) : 0.016;
    this.lastFramePerfMs = frameStartMs;
    const dt = Math.min(rawDeltaSec, 0.05);
    if (!this.uiPaused) {
      this.elapsedSec += dt;
      setBlockState(this.combatFeel, this.blockKeyHeld || this.blockMouseHeld);
      const wasHitstop = this.combatFeel.hitstopTimer > 0;
      stepCombatFeel(this.combatFeel, dt);
      if (wasHitstop) {
        this.renderWithOriginAndShake();
        if (this.isSoftwareGl) {
          this.scheduleAfterDraw(this.tick);
        } else {
          this.frameId = requestAnimationFrame(this.tick);
        }
        return;
      }
    }
    const nowSec = this.elapsedSec;
    this.lastRawFrameMs = Math.min(rawDeltaSec, 0.5) * 1000;
    if (!this.uiPaused && rawDeltaSec > 0 && rawDeltaSec < 0.25) {
      const frameMs = this.lastRawFrameMs;
      this.smoothFrameMs = this.smoothFrameMs * 0.94 + frameMs * 0.06;
      if (!this.isSoftwareGl) {
        const targetMaxScale = this.isTouchDevice ? 0.78 : 1.0;
        if (this.smoothFrameMs > 28) {
          this.perfDistScale = Math.max(0.55, this.perfDistScale - 0.01);
          this.visualFx.setMaxParticles(this.isTouchDevice ? 48 : 80);
        } else if (this.smoothFrameMs < 19) {
          this.perfDistScale = Math.min(targetMaxScale, this.perfDistScale + 0.004);
          this.visualFx.setMaxParticles(this.isTouchDevice ? 64 : 120);
        }
      }
    }
    if (!this.uiPaused && this.activeSkillCooldown > 0) {
      this.activeSkillCooldown = Math.max(0, this.activeSkillCooldown - dt);
    }
    const vfxStartMs = typeof performance !== 'undefined' ? performance.now() : 0;
    this.visualFx.update(dt, this.camera);
    meshMs += (typeof performance !== 'undefined' ? performance.now() : 0) - vfxStartMs;

    const moveRight = !this.uiPaused && (this.moveCodes.has('KeyD') || this.moveCodes.has('ArrowRight'));
    const moveLeft = !this.uiPaused && (this.moveCodes.has('KeyA') || this.moveCodes.has('ArrowLeft'));
    const moveDown = !this.uiPaused && (this.moveCodes.has('KeyS') || this.moveCodes.has('ArrowDown'));
    const moveUp = !this.uiPaused && (this.moveCodes.has('KeyW') || this.moveCodes.has('ArrowUp'));

    const rawX =
      (moveRight ? 1 : 0) -
      (moveLeft ? 1 : 0) +
      (this.uiPaused ? 0 : this.touchMoveVec.x);
    const rawZ =
      (moveDown ? 1 : 0) -
      (moveUp ? 1 : 0) +
      (this.uiPaused ? 0 : this.touchMoveVec.z);
    const rawLen = Math.hypot(rawX, rawZ);

    let isMoving = false;
    const sprintInput = !this.uiPaused && (this.shiftHeld || this.sprintToggled || this.touchMoveSprint);

    if (!this.uiPaused) {
      if (this.manualCameraHoldTimer > 0) {
        this.manualCameraHoldTimer = Math.max(0, this.manualCameraHoldTimer - dt);
      }
      const spinLeft = this.keys[','] || this.keys['<'];
      const spinRight = this.keys['.'] || this.keys['>'];
      if (spinLeft) {
        this.camYaw += 2.4 * dt;
        this.manualCameraHoldTimer = 1.2;
      }
      if (spinRight) {
        this.camYaw -= 2.4 * dt;
        this.manualCameraHoldTimer = 1.2;
      }
    }

    if (!this.uiPaused) {
      this.state.worldTimeSec += dt;
      const weatherStartMs = typeof performance !== 'undefined' ? performance.now() : 0;
      this.updateWeatherSystem(dt, false);
      meshMs += (typeof performance !== 'undefined' ? performance.now() : 0) - weatherStartMs;
      this.syncBountyBoardDay(true);
    }

    const physPreStartMs = profiling ? performance.now() : 0;
    const preStance = getStandingAndCeilingAt(
      this.getVoxelQueryContext(),
      this.player.x,
      this.player.z,
      this.player.worldY,
      0.02,
    );
    const preOnBridge =
      this.locationMode === 'world' && this.isAnyBridgeAt(this.player.x, this.player.z);
    const preWaterDepth =
      this.locationMode === 'world' && !preOnBridge ? Math.max(0, WATER_LEVEL - preStance.floorY) : 0;
    const preMounted = this.state.mounted;
    const preIsSwimming = preWaterDepth > MAX_LAND_WADE_METERS;
    const preIsWading = preWaterDepth > 0.18 && !preIsSwimming;

    const movingInput = !this.uiPaused && rawLen > 0.05;
    const sprintRes = stepSprintStamina({
      state: this.sprintStamina,
      sprintInput,
      isMoving: movingInput,
      canSprint: this.player.grounded || preIsSwimming || this.jumpAssist.coyoteTimer > 0,
      dt,
    });
    const wantSprint = sprintRes.sprinting;

    const prevPlayerX = this.player.x;
    const prevPlayerZ = this.player.z;
    let moveDirX = Math.sin(this.player.yaw);
    let moveDirZ = Math.cos(this.player.yaw);

    const activeVessel =
      this.locationMode === 'world' && this.activeVesselId
        ? this.vessels.find((v) => v.id === this.activeVesselId) ?? null
        : null;
    if (this.activeVesselId && !activeVessel) {
      this.activeVesselId = null;
    }

    const activeCarriage =
      this.locationMode === 'world' && this.activeCarriageId
        ? this.carriages.find((c) => c.id === this.activeCarriageId) ?? null
        : null;
    if (this.activeCarriageId && !activeCarriage) {
      this.activeCarriageId = null;
    }

    const bonuses = this.getSkillBonuses();
    this.activeSteerInput = 0;
    if (activeCarriage) {
      const cThrottle = !this.uiPaused ? Math.max(-1, Math.min(1, -rawZ)) : 0;
      const cSteer = !this.uiPaused ? Math.max(-1, Math.min(1, -rawX)) : 0;
      this.activeSteerInput = cSteer;
      const cRes = stepCarriagePhysics({
        carriage: activeCarriage,
        throttle: cThrottle,
        steer: cSteer,
        boost: sprintInput,
        dt,
        sampleGroundY: (wx, wz) => this.sampleWorldGroundY(wx, wz),
        sampleWaterDepth: (wx, wz) => getWaterDepthMeters(wx, wz, this.worldSeed),
      });
      activeCarriage.rig.group.position.set(activeCarriage.x, activeCarriage.y, activeCarriage.z);
      activeCarriage.rig.group.rotation.set(activeCarriage.pitch, activeCarriage.yaw, activeCarriage.roll);
      activeCarriage.rig.bodyPivot.rotation.z = cRes.swayRoll;
      for (let wi = 0; wi < activeCarriage.rig.wheels.length; wi++) {
        activeCarriage.rig.wheels[wi].rotation.x = -activeCarriage.wheelAngle;
      }
      // Seat hero cleanly on driver front bench (local z = -1.12)
      const fwdX = -Math.sin(activeCarriage.yaw);
      const fwdZ = -Math.cos(activeCarriage.yaw);
      this.player.x = activeCarriage.x + fwdX * 1.05;
      this.player.z = activeCarriage.z + fwdZ * 1.05;
      this.player.worldY = activeCarriage.y + 1.02;
      this.player.yaw = activeCarriage.yaw + Math.PI;
      this.player.vy = 0;
      this.player.grounded = true;
      isMoving = Math.abs(activeCarriage.speed) > 0.35;
      // Hitch the warhorse directly in front of the carriage shafts
      this.horseEntity.x = activeCarriage.x + fwdX * 3.8;
      this.horseEntity.z = activeCarriage.z + fwdZ * 3.8;
      this.horseEntity.yaw = activeCarriage.yaw + Math.PI;
      this.horseEntity.whistlingToPlayer = false;
    } else if (activeVessel) {
      const helmThrottle = !this.uiPaused ? Math.max(-1, Math.min(1, -rawZ)) : 0;
      const helmSteer = !this.uiPaused ? Math.max(-1, Math.min(1, -rawX)) : 0;
      this.activeSteerInput = helmSteer;
      if (this.vesselBoostBurstTimer > 0) {
        this.vesselBoostBurstTimer = Math.max(0, this.vesselBoostBurstTimer - dt);
      }
      const nearResupplyPort = this.harborDockmasters.some(
        (dm) => Math.hypot(dm.x - activeVessel.x, dm.z - activeVessel.z) <= VESSEL_PROVISION_RESUPPLY_RADIUS,
      );
      if (!this.uiPaused) {
        const supRes = stepVesselSupplies({
          supplies: activeVessel.supplies,
          isMoving: Math.abs(activeVessel.speed) > 0.35,
          isShip: activeVessel.kind === 'ship',
          nearPort: nearResupplyPort,
          dt,
        });
        activeVessel.supplies = supRes.supplies;
        if (supRes.crossedLow) {
          this.callbacks.onToast('Low provisions — dock at any port or salvage a coastal wreck.');
        }
      }
      const sailRes = stepBoatPhysics({
        vessel: activeVessel,
        throttle: helmThrottle,
        steer: helmSteer,
        boost: sprintInput || this.vesselBoostBurstTimer > 0,
        dt,
        elapsedSec: nowSec,
        sampleWaterDepth: (wx, wz) => getWaterDepthMeters(wx, wz, this.worldSeed),
        sampleOceanOrWater: this.isNavigableWater,
        isObstacleBlocked: this.isVesselObstacleBlocked,
        supplyFactor: resolveSupplySpeedFactor(activeVessel.supplies),
      });
      if (!this.uiPaused && Math.abs(helmThrottle) > 0.25 && Math.abs(activeVessel.speed) < 0.15) {
        this.vesselStuckTimer += dt;
        if (this.vesselStuckTimer >= 1.6) {
          this.vesselStuckTimer = 0;
          const rec = recoverStuckVessel(
            activeVessel,
            (wx, wz) => getWaterDepthMeters(wx, wz, this.worldSeed),
            this.isNavigableWater,
            this.isVesselObstacleBlocked,
          );
          if (rec.recovered) {
            this.callbacks.onToast(
              rec.usedHomeBerth
                ? `Re-docked ${activeVessel.name} at safe berth.`
                : 'Nudged hull free into deeper water.',
            );
          }
        }
      } else {
        this.vesselStuckTimer = Math.max(0, this.vesselStuckTimer - dt * 2.5);
      }
      activeVessel.group.position.set(activeVessel.x, activeVessel.y, activeVessel.z);
      activeVessel.group.rotation.set(activeVessel.pitch, activeVessel.yaw, activeVessel.roll);
      if (activeVessel.wheelPivot) {
        activeVessel.wheelPivot.rotation.z = -helmSteer * 1.15;
      }
      if (activeVessel.pennantMesh) {
        activeVessel.pennantMesh.rotation.y =
          Math.PI * 0.5 + Math.sin(nowSec * (4.2 + Math.abs(activeVessel.speed) * 0.45)) * 0.22;
      }
      if (activeVessel.sailMesh) {
        const sailFill = 0.78 + sailRes.wakeIntensity * 0.42;
        activeVessel.sailMesh.scale.z = sailFill + Math.sin(nowSec * 2.2) * 0.08;
      }
      if (activeVessel.jibSailMesh) {
        activeVessel.jibSailMesh.scale.x = 0.86 + sailRes.wakeIntensity * 0.28 + Math.sin(nowSec * 2.6) * 0.06;
      }
      if (activeVessel.foamMat) {
        activeVessel.foamMat.opacity = 0.16 + sailRes.wakeIntensity * 0.42;
      }
      if (activeVessel.bowWaveGroup) {
        activeVessel.bowWaveGroup.visible = sailRes.wakeIntensity > 0.18;
        if (activeVessel.bowWaveGroup.visible) {
          const bwScale = 0.7 + sailRes.wakeIntensity * 0.55;
          activeVessel.bowWaveGroup.scale.set(bwScale, 1, 0.8 + sailRes.wakeIntensity * 0.45);
        }
      }
      if (activeVessel.kind === 'rowboat') {
        if (Math.abs(activeVessel.speed) > 0.25) {
          this.boatRowPhase += dt * (2.6 + Math.abs(activeVessel.speed) * 0.52);
        }
        const oarAngles = computeRowingOarAngles(this.boatRowPhase, activeVessel.speed, helmSteer);
        if (activeVessel.oarLeftPivot) {
          activeVessel.oarLeftPivot.rotation.y = oarAngles.oarLeftYaw;
          activeVessel.oarLeftPivot.rotation.z = oarAngles.oarLeftRoll;
        }
        if (activeVessel.oarRightPivot) {
          activeVessel.oarRightPivot.rotation.y = oarAngles.oarRightYaw;
          activeVessel.oarRightPivot.rotation.z = oarAngles.oarRightRoll;
        }
        if (oarAngles.strokeDip > 0.72 && !this.uiPaused) {
          this.rowSplashAccum += dt;
          if (this.rowSplashAccum >= 0.22) {
            this.rowSplashAccum = 0;
            const rX = Math.cos(activeVessel.yaw);
            const rZ = -Math.sin(activeVessel.yaw);
            this.visualFx.spawnBurstParticles(activeVessel.x - rX * 2.1, WATER_LEVEL + 0.08, activeVessel.z - rZ * 2.1, 0xe0f2fe, 0x7dd3fc, 2, 'hit', 0.36);
            this.visualFx.spawnBurstParticles(activeVessel.x + rX * 2.1, WATER_LEVEL + 0.08, activeVessel.z + rZ * 2.1, 0xe0f2fe, 0x7dd3fc, 2, 'hit', 0.36);
          }
        }
      }
      const seat = computeVesselSeatWorldPos(activeVessel, activeVessel.seatLocal);
      this.player.x = seat.x;
      this.player.z = seat.z;
      this.player.worldY = seat.y;
      this.player.yaw = seat.yaw;
      this.player.vy = 0;
      this.player.grounded = true;
      isMoving = Math.abs(activeVessel.speed) > 0.35;
      if (sailRes.wakeIntensity > 0.18 && !this.uiPaused) {
        activeVessel.wakeAccum += dt;
        const wakeInterval = Math.max(0.09, 0.18 - sailRes.wakeIntensity * 0.08);
        if (activeVessel.wakeAccum >= wakeInterval) {
          activeVessel.wakeAccum = 0;
          const sinY = Math.sin(activeVessel.yaw);
          const cosY = Math.cos(activeVessel.yaw);
          const rightX = cosY;
          const rightZ = -sinY;
          const isGalleon = activeVessel.vesselClass === 'galleon';
          const isShip = activeVessel.kind === 'ship';
          const sternDist = isGalleon ? 6.2 : isShip ? 5.6 : 2.4;
          const bowDist = isGalleon ? 5.3 : isShip ? 4.8 : 2.1;
          const spread = isGalleon ? 2.3 : isShip ? 2.05 : 0.95;
          const wakeX = activeVessel.x + sinY * sternDist;
          const wakeZ = activeVessel.z + cosY * sternDist;
          this.visualFx.spawnBurstParticles(wakeX, WATER_LEVEL + 0.09, wakeZ, 0xf0f9ff, 0x7dd3fc, isShip ? 2 : 1, 'hit', 0.42 + sailRes.wakeIntensity * 0.2);
          if (sailRes.wakeIntensity > 0.42) {
            const bowX = activeVessel.x - sinY * bowDist;
            const bowZ = activeVessel.z - cosY * bowDist;
            this.visualFx.spawnBurstParticles(bowX + rightX * spread, WATER_LEVEL + 0.08, bowZ + rightZ * spread, 0xe0f2fe, 0xbae6fd, 1, 'hit', 0.3);
            this.visualFx.spawnBurstParticles(bowX - rightX * spread, WATER_LEVEL + 0.08, bowZ - rightZ * spread, 0xe0f2fe, 0xbae6fd, 1, 'hit', 0.3);
          }
        }
      }
    } else if (this.combatFeel.dodgeTimer > 0 && !this.uiPaused) {
      const dodgeSpd = 5.2 * DODGE_SPEED_MULTIPLIER;
      const voxelCtx = this.getVoxelQueryContext();
      const substeps = computePhysicsSubsteps(dt);
      for (let si = 0; si < substeps.length; si++) {
        const subDt = substeps[si];
        const stepX = this.player.x + this.combatFeel.dodgeDirX * dodgeSpd * subDt;
        const stepZ = this.player.z + this.combatFeel.dodgeDirZ * dodgeSpd * subDt;
        const climbRes = resolveStepUpAndClimb({
          curX: this.player.x,
          curZ: this.player.z,
          curY: this.player.worldY,
          vy: this.player.vy,
          nextX: stepX,
          nextZ: stepZ,
          bodyRadius: 0.42,
          isMovingForward: true,
          jumpHeld: false,
          grounded: this.player.grounded || preIsSwimming,
          hasCollision: (wx, wz, footY, radius) =>
            hasHorizontalBlockCollision(voxelCtx, wx, wz, footY, radius),
          getFloorAndCeiling: (wx, wz, refY) =>
            getStandingAndCeilingAt(voxelCtx, wx, wz, refY, 0.02),
          dt: subDt,
        });
        this.player.x = climbRes.x;
        this.player.z = climbRes.z;
        this.player.worldY = climbRes.worldY;
        this.player.vy = climbRes.vy;
        this.player.grounded = climbRes.grounded;
      }
      moveDirX = this.combatFeel.dodgeDirX;
      moveDirZ = this.combatFeel.dodgeDirZ;
      if (this.cameraMode !== 'fpp') {
        this.player.yaw = Math.atan2(moveDirX, moveDirZ);
      }
      isMoving = true;
    } else if (movingInput) {
      const nx = rawX / rawLen;
      const nz = rawZ / rawLen;
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      const worldDx = nx * cosY + nz * sinY;
      const worldDz = -nx * sinY + nz * cosY;
      moveDirX = worldDx;
      moveDirZ = worldDz;

      const speedScale = Math.min(1, rawLen);
      const hungerMult = this.state.hunger <= 0 ? 0.84 : 1.0;
      const combinedStatSpeedMult = clampCombinedMoveSpeedMultiplier(
        bonuses.speedMultiplier,
        this.state.level,
        preMounted,
      );
      const baseWalk = preMounted ? 13.5 : 5.2 * 1.3;
      const sprintMult = preIsSwimming ? 1.0 : sprintRes.speedMultiplier;
      const weatherSpeedMult = this.locationMode === 'world' ? this.activeWeather.speedMultiplier : 1.0;
      const waterSpeedMult = preIsSwimming
        ? preMounted
          ? 0.52
          : (this.player.worldY < WATER_LEVEL - 1.2 ? 0.56 : 0.64) * sprintRes.swimSpeedBoost
        : preIsWading
          ? preMounted
            ? 0.88
            : 0.78
          : 1.0;
      const moveSpd =
        baseWalk *
        sprintMult *
        combinedStatSpeedMult *
        hungerMult *
        weatherSpeedMult *
        waterSpeedMult *
        speedScale;

      const voxelCtx = this.getVoxelQueryContext();
      const bodyRadius = this.state.mounted ? 0.62 : 0.42;
      const substeps = computePhysicsSubsteps(dt);
      const jumpHeld = Boolean(this.keys[' '] || this.touchSwimUp);
      for (let si = 0; si < substeps.length; si++) {
        const subDt = substeps[si];
        const stepX = this.player.x + worldDx * moveSpd * subDt;
        const stepZ = this.player.z + worldDz * moveSpd * subDt;
        const climbRes = resolveStepUpAndClimb({
          curX: this.player.x,
          curZ: this.player.z,
          curY: this.player.worldY,
          vy: this.player.vy,
          nextX: stepX,
          nextZ: stepZ,
          bodyRadius,
          isMovingForward: true,
          jumpHeld,
          grounded: this.player.grounded || preIsSwimming,
          hasCollision: (wx, wz, footY, radius) =>
            hasHorizontalBlockCollision(voxelCtx, wx, wz, footY, radius),
          getFloorAndCeiling: (wx, wz, refY) =>
            getStandingAndCeilingAt(voxelCtx, wx, wz, refY, 0.02),
          dt: subDt,
        });
        this.player.x = climbRes.x;
        this.player.z = climbRes.z;
        this.player.worldY = climbRes.worldY;
        this.player.vy = climbRes.vy;
        this.player.grounded = climbRes.grounded;
      }

      if (this.cameraMode === 'fpp') {
        this.player.yaw = this.camYaw + Math.PI;
      } else {
        const targetYaw = Math.atan2(worldDx, worldDz);
        const turnRate = preMounted ? 10.0 : 14.5;
        this.player.yaw += wrapAngleDiff(targetYaw, this.player.yaw) * (1 - Math.exp(-turnRate * dt));
        const dom = this.renderer?.domElement;
        const isPointerLocked = Boolean(dom && document.pointerLockElement === dom);
        const manualLookActive = Boolean(
          isPointerLocked ||
            this.freeLook360 ||
            this.isDraggingMouse ||
            this.swipeTouchId !== null ||
            this.manualCameraHoldTimer > 0,
        );
        this.camYaw = stepBackFollowCameraYaw({
          cameraMode: this.cameraMode,
          camYaw: this.camYaw,
          playerYaw: this.player.yaw,
          isMoving: true,
          localMoveX: nx,
          localMoveZ: nz,
          manualLookActive,
          dt,
          followRate: preMounted ? 3.8 : 3.2,
          maxTurnSpeed: preMounted ? 2.35 : 2.0,
        });
      }
      isMoving = true;
    } else if (this.cameraMode === 'fpp' && !this.uiPaused) {
      this.player.yaw = this.camYaw + Math.PI;
    }
    const isSprinting = isMoving && wantSprint;

    // Long-lasting Survival Hunger drain, health regen when nourished, and gentle starvation penalty
    if (!this.uiPaused) {
      const drainRate = computeHungerDrainRate({
        isSprinting,
        isActive: isMoving || this.player.attackTimer > 0,
        hungerDrainMultiplier: bonuses.hungerDrainMultiplier,
      });
      this.state.hunger = Math.max(0, this.state.hunger - dt * drainRate);
      if (this.state.hunger >= 55 && this.state.hp < this.state.maxHp) {
        this.state.hp = Math.min(
          this.state.maxHp,
          this.state.hp + dt * (1.4 + bonuses.hpRegenPerSec),
        );
      } else if (this.state.hunger > 0 && bonuses.hpRegenPerSec > 0 && this.state.hp < this.state.maxHp) {
        this.state.hp = Math.min(
          this.state.maxHp,
          this.state.hp + dt * bonuses.hpRegenPerSec * 0.5,
        );
      } else if (this.state.hunger <= 0) {
        this.state.hp = Math.max(0, this.state.hp - dt * 0.45);
        if (this.state.hp <= 0) {
          this.state.hp = Math.round(this.state.maxHp * 0.65);
          this.state.hunger = 45;
          this.clearInputs();
          this.clearCombatTransientFlags();
          this.resetPlayerJump();
          if (this.locationMode === 'cave') this.exitCave();
          else if (this.locationMode === 'dungeon') this.exitDungeon();
          else {
            this.player.x = 0;
            this.player.z = 8;
          }
          this.callbacks.onToast('Collapsed from starvation — revived at Harsania Capital. Keep food stocked [R]!');
        }
      }
    }

    // Solid object collision & boundary enforcement across all realms
    if (this.locationMode === 'interior' && this.activeInterior) {
      if (this.interiorGraceTimer > 0) {
        this.interiorGraceTimer = Math.max(0, this.interiorGraceTimer - dt);
      }
      const k = this.activeInterior.kind;
      const isLarge = k === 'tavern' || k === 'barn' || k === 'hall' || k === 'elder';
      const maxX = isLarge ? 7.8 : 5.8;
      const maxZ = isLarge ? 6.4 : 4.9;
      this.player.x = Math.max(-maxX, Math.min(maxX, this.player.x));
      this.player.z = Math.max(-maxZ, Math.min(maxZ, this.player.z));
      const resInt = this.resolveCollisions(this.player.x, this.player.z, 0.48, this.interiorColliders);
      this.player.x = resInt.x;
      this.player.z = resInt.z;

      const exitPos = this.activeInterior.visual.exitDoorPos;
      if (
        this.interiorGraceTimer <= 0 &&
        this.player.z >= exitPos.z - 0.15 &&
        Math.abs(this.player.x - exitPos.x) <= 1.45
      ) {
        this.exitInterior();
        return;
      }
    } else if (this.locationMode === 'cave' && this.activeCave) {
      this.player.x = Math.max(-53, Math.min(53, this.player.x));
      this.player.z = Math.max(-53, Math.min(53, this.player.z));
      const resCave = this.resolveCollisions(this.player.x, this.player.z, 0.55, this.caveColliders);
      this.player.x = resCave.x;
      this.player.z = resCave.z;
    } else if (this.locationMode === 'dungeon' && this.activeDungeon) {
      this.player.x = Math.max(-12.8, Math.min(12.8, this.player.x));
      this.player.z = Math.max(-39.5, Math.min(13.2, this.player.z));
      const resDung = this.resolveCollisions(this.player.x, this.player.z, 0.55, this.dungeonColliders);
      this.player.x = resDung.x;
      this.player.z = resDung.z;
    } else if (!activeVessel) {
      const playerRadius = this.state.mounted ? 0.85 : 0.58;
      let resWorld = this.resolveCollisions(this.player.x, this.player.z, playerRadius, this.overworldColliders);
      // Block swimming players from passing horizontally through the solid stone seawall & pier pilings
      if (this.player.worldY < WATER_LEVEL + 0.15 && this.vesselOnlyColliders.length > 0) {
        resWorld = this.resolveCollisions(resWorld.x, resWorld.z, playerRadius, this.vesselOnlyColliders);
      }
      this.player.x = resWorld.x;
      this.player.z = resWorld.z;
    }

    const stance = getStandingAndCeilingAt(
      this.getVoxelQueryContext(),
      this.player.x,
      this.player.z,
      this.player.worldY,
      0.02,
    );
    const postOnBridge =
      this.locationMode === 'world' && this.isAnyBridgeAt(this.player.x, this.player.z);
    const inDryCave =
      this.locationMode === 'world' && (stance.ceilingY !== null || this.isPlayerUnderground());
    const waterDepth =
      this.locationMode === 'world' && !postOnBridge && !inDryCave
        ? Math.max(0, WATER_LEVEL - stance.floorY)
        : 0;
    const shoreAheadFloorY =
      this.locationMode === 'world' && waterDepth > MAX_LAND_WADE_METERS && isMoving
        ? getStandingAndCeilingAt(
            this.getVoxelQueryContext(),
            this.player.x + moveDirX * 1.15,
            this.player.z + moveDirZ * 1.15,
            this.player.worldY + 0.85,
            0.02,
          ).floorY
        : null;
    const swimDirY =
      this.cameraMode === 'fpp'
        ? Math.abs(this.fppPitch) > 0.14
          ? -Math.sin(this.fppPitch)
          : 0
        : this.camPitch > 0.78
          ? -Math.min(0.85, (this.camPitch - 0.72) * 1.4)
          : this.camPitch < 0.16
            ? Math.min(0.85, (0.2 - this.camPitch) * 1.4)
            : 0;
    if (profiling) {
      this.perfPhaseFrameMs[2] += performance.now() - physPreStartMs;
    }
    const waterStepStartMs = profiling ? performance.now() : 0;
    const waterStep = stepPlayerWaterPhysics({
      worldY: this.player.worldY,
      vy: this.player.vy,
      floorY: stance.floorY,
      ceilingY: stance.ceilingY,
      seaLevel: WATER_LEVEL,
      waterDepth,
      onBridge: postOnBridge,
      mounted: this.state.mounted,
      swimUp: Boolean(this.touchSwimUp || this.keys[' ']),
      diveDown: Boolean(
        this.touchSwimDown ||
          this.keys['c'] ||
          this.ctrlHeld ||
          (this.isHeadUnderwater && this.keys['q']) ||
          (this.shiftHeld && !isMoving),
      ),
      lookDiveInput: this.cameraMode === 'fpp' ? this.fppPitch : 0,
      isMoving,
      sprintSwim: sprintRes.sprinting,
      swimDirY,
      shoreExitFloorY: shoreAheadFloorY,
      dt,
    });
    if (profiling) {
      this.perfPhaseFrameMs[4] += performance.now() - waterStepStartMs;
    }
    const physPostStartMs = profiling ? performance.now() : 0;

    if (this.postLandGraceTimer > 0) {
      this.postLandGraceTimer = Math.max(0, this.postLandGraceTimer - dt);
    }
    if (this.removeBlockTimer > 0) {
      this.removeBlockTimer = Math.max(0, this.removeBlockTimer - dt);
    }
    const wasGroundedBeforePhys = this.player.grounded;
    const wasSwimmingBeforePhys = this.wasSwimming;

    if (!this.uiPaused) {
      if (activeVessel) {
        this.wasSwimming = false;
        this.player.grounded = true;
        this.player.vy = 0;
      } else if (waterStep.inSwimWater) {
        if (!this.wasSwimming) {
          this.wasSwimming = true;
          this.clearCombatTransientFlags();
        }
        this.player.worldY = waterStep.worldY;
        this.player.vy = waterStep.vy;
        this.player.grounded = waterStep.grounded;
        stepJumpAssistTimers(this.jumpAssist, true, false, dt);
      } else {
        this.wasSwimming = false;
        if (wasSwimmingBeforePhys) {
          this.postLandGraceTimer = Math.max(this.postLandGraceTimer, DEFAULT_POST_LAND_GRACE_SEC);
          this.attackHold = false;
          this.mouseHoldAttack = false;
          this.mouseHoldTimer = 0;
          this.attackBuffer.bufferTimer = 0;
        }
        const swimFloorY = stance.floorY;
        if (this.player.grounded && swimFloorY > this.player.worldY && swimFloorY - this.player.worldY <= 1.25) {
          this.player.worldY = swimFloorY;
        } else if (this.player.grounded && this.player.worldY > swimFloorY + 0.08) {
          this.player.grounded = false;
        }

        if (!this.player.grounded || this.player.vy !== 0) {
          const prevVy = this.player.vy;
          this.player.vy -= 24.5 * dt;
          this.player.worldY += this.player.vy * dt;
          if (stance.ceilingY !== null && this.player.vy > 0 && this.player.worldY + 1.82 > stance.ceilingY) {
            this.player.worldY = Math.max(swimFloorY, stance.ceilingY - 1.82);
            this.player.vy = 0;
          }
          if (this.player.worldY <= swimFloorY) {
            this.player.worldY = swimFloorY;
            this.player.vy = 0;
            this.player.grounded = true;
            if (!wasGroundedBeforePhys) {
              this.postLandGraceTimer = Math.max(this.postLandGraceTimer, DEFAULT_POST_LAND_GRACE_SEC);
              this.attackHold = false;
              this.mouseHoldAttack = false;
              this.mouseHoldTimer = 0;
              this.attackBuffer.bufferTimer = 0;
            }
            if (prevVy < -3.5) {
              gameAudio.playLand(this.sampleSurfaceAtPlayer());
            }
          }
        } else {
          this.player.worldY = Math.max(swimFloorY, this.player.worldY);
        }

        const bufferedReady = stepJumpAssistTimers(this.jumpAssist, this.player.grounded, false, dt);
        if (bufferedReady) {
          const onHorse = this.state.mounted;
          stepJumpAssistTimers(this.jumpAssist, false, true, 0);
          this.player.grounded = false;
          this.player.vy = onHorse ? 10.6 : 9.4;
          gameAudio.playJump(onHorse);
        }
      }

      const headY = this.player.worldY + (this.state.mounted ? 2.15 : 1.52);
      const oxyRes = stepOxygenLevel({
        oxygen: this.oxygen,
        dt,
        isHeadUnderwater:
          !activeVessel &&
          this.locationMode === 'world' &&
          !postOnBridge &&
          !inDryCave &&
          waterDepth > 1.1 &&
          headY < WATER_LEVEL - 0.08,
      });
      this.oxygen = oxyRes.oxygen;
      this.isHeadUnderwater = oxyRes.isHeadUnderwater;
      if (oxyRes.drownDamage > 0) {
        this.state.hp = Math.max(0, this.state.hp - oxyRes.drownDamage);
        if (nowSec - this.lastDrownToastAt > 2.2) {
          this.lastDrownToastAt = nowSec;
          this.callbacks.onToast('Out of oxygen — hold Space to swim upward!');
        }
        if (this.state.hp <= 0) {
          this.state.hp = this.state.maxHp;
          this.oxygen = MAX_OXYGEN;
          this.player.x = 0;
          this.player.z = 8;
          this.clearInputs();
          this.clearCombatTransientFlags();
          this.resetPlayerJump();
          this.callbacks.onToast('Drowned in deep water — revived at Harsania Capital.');
        }
      }
    }
    if (profiling) {
      this.perfPhaseFrameMs[2] += performance.now() - physPostStartMs;
    }

    if (this.player.attackTimer > 0) {
      this.player.attackTimer = Math.max(0, this.player.attackTimer - dt);
    }
    if (!this.uiPaused) {
      if (this.swipeTouchId === null && (Math.abs(this.touchLookVel.x) > 1.5 || Math.abs(this.touchLookVel.y) > 1.5)) {
        const momDx = this.touchLookVel.x * dt;
        const momDy = this.touchLookVel.y * dt;
        this.camYaw -= momDx * 0.0068;
        if (this.cameraMode === 'fpp') {
          this.fppPitch = Math.max(-1.48, Math.min(1.48, this.fppPitch + momDy * 0.0055));
        } else {
          this.camPitch = Math.max(-0.22, Math.min(1.38, this.camPitch + momDy * 0.0055));
        }
        const damp = Math.exp(-16 * dt);
        this.touchLookVel.x *= damp;
        this.touchLookVel.y *= damp;
      } else if (this.swipeTouchId === null) {
        this.touchLookVel.x = 0;
        this.touchLookVel.y = 0;
      }

      if (this.mouseHoldAttack) {
        this.mouseHoldTimer += dt;
      }
      const dom = this.renderer?.domElement;
      const isLockedNow = Boolean(dom && document.pointerLockElement === dom);
      const holdRepeatDelay = isLockedNow || this.freeLook360 ? 0.16 : 0.26;
      const holdRepeatActive =
        this.attackHold ||
        (this.mouseHoldAttack && this.mouseMovedDist < 5 && this.mouseHoldTimer >= holdRepeatDelay);
      const suppressPickaxeOnLand = isPickaxeItem(this.getMainHandItem()) && this.postLandGraceTimer > 0;
      if (holdRepeatActive && this.player.attackTimer <= 0 && !suppressPickaxeOnLand) {
        this.triggerAttack();
      } else if (stepAttackBuffer(this.attackBuffer, this.player.attackTimer <= 0 && !suppressPickaxeOnLand, dt)) {
        this.triggerAttack();
      }
    }
    if (this.player.offAttackTimer > 0) {
      this.player.offAttackTimer = Math.max(0, this.player.offAttackTimer - dt);
    }
    if (this.bedrockFlashTimer > 0) {
      this.bedrockFlashTimer = Math.max(0, this.bedrockFlashTimer - dt);
    }

    const py = this.player.worldY;
    const playerY = py;
    const playerBlockY = this.getPlayerBlockY();
    const holdingTorch = this.getMainHandItem() === 'torchKit' || this.state.offHandItem === 'torchKit';
    const isNightOrDark = this.isPlayerUnderground(playerBlockY) || (this.state.atmoIndex % ATMO_PRESETS.length) === 2;
    if (holdingTorch) {
      const flicker =
        0.92 +
        Math.sin(nowSec * 11.4) * 0.055 +
        Math.sin(nowSec * 23.7 + 1.1) * 0.035;
      const fwdX = -Math.sin(this.camYaw) * 0.48;
      const fwdZ = -Math.cos(this.camYaw) * 0.48;
      this.playerTorchLight.position.set(this.player.x + fwdX, playerY + 1.62, this.player.z + fwdZ);
      this.playerTorchLight.color.setHex(0xffa940);
      this.playerTorchLight.distance = 24;
      this.playerTorchLight.intensity = (isNightOrDark ? 2.95 : 2.15) * flicker;
    } else if (this.isPlayerUnderground(playerBlockY)) {
      this.playerTorchLight.position.set(this.player.x, playerY + 1.75, this.player.z);
      this.playerTorchLight.color.setHex(0xcbd5e1);
      this.playerTorchLight.distance = 15;
      this.playerTorchLight.intensity = 0.95;
    } else {
      this.playerTorchLight.intensity = 0;
    }

    // Flicker pooled placed torches & emit subtle rising embers on the nearest 3
    if (this.activeTorchPositions.length > 0) {
      for (let i = 0; i < this.activeTorchPositions.length; i++) {
        const tp = this.activeTorchPositions[i];
        const light = this.voxelTorchLights[i];
        if (!light) continue;
        const flick =
          0.9 +
          Math.sin(nowSec * 9.2 + tp.phase) * 0.07 +
          Math.sin(nowSec * 19.3 + tp.phase * 2.1) * 0.04;
        light.intensity = 2.55 * flick;
      }
      this.torchEmberAccum += dt;
      if (this.torchEmberAccum >= 0.24) {
        this.torchEmberAccum = 0;
        const emberCount = Math.min(3, this.activeTorchPositions.length);
        const pickIdx = Math.floor(Math.random() * emberCount);
        const tp = this.activeTorchPositions[pickIdx];
        this.visualFx.spawnTorchEmber(tp.x, tp.y - 0.1, tp.z);
      }
    }

    if (this.placePreviewMesh?.visible) {
      this.placePreviewFillMat.opacity = 0.16 + Math.sin(nowSec * 5.0) * 0.06;
    }
    if (this.lastRawFrameMs <= 20 || this.voxelDirty) {
      const voxelStartMs = typeof performance !== 'undefined' ? performance.now() : 0;
      this.rebuildExposedVoxelMeshes(false);
      const voxelElapsed = (typeof performance !== 'undefined' ? performance.now() : 0) - voxelStartMs;
      terrainMs += voxelElapsed;
      if (profiling) this.perfPhaseFrameMs[0] += voxelElapsed;
    }

    if (isMoving && this.player.grounded && !this.uiPaused) {
      const stepPeriod = this.state.mounted
        ? isSprinting
          ? 0.18
          : 0.25
        : isSprinting
          ? 0.28
          : 0.42;
      this.stepAccum += dt;
      if (this.stepAccum >= stepPeriod) {
        this.stepAccum = 0;
        if (this.state.mounted) {
          gameAudio.playHoofbeat();
        } else {
          gameAudio.playFootstep(this.sampleSurfaceAtPlayer(), { sprinting: isSprinting });
        }
      }
    } else {
      this.stepAccum = 0.2;
    }

    const actualPlayerVx = dt > 0.0001 ? (this.player.x - prevPlayerX) / dt : 0;
    const actualPlayerVz = dt > 0.0001 ? (this.player.z - prevPlayerZ) / dt : 0;
    const actualPlayerSpeed = Math.hypot(actualPlayerVx, actualPlayerVz);

    const mainHand = this.getMainHandItem();
    const isSwordMainHand = this.isSwordItem(mainHand);
    const isWorkingTool =
      isPickaxeItem(mainHand) || isPlaceableBlockItem(mainHand) || this.removeBlockTimer > 0;
    const isSwingingNow = this.player.attackTimer > 0 || this.player.offAttackTimer > 0;
    if (this.swordDrawHoldTimer > 0) {
      this.swordDrawHoldTimer = isWorkingTool ? 0 : Math.max(0, this.swordDrawHoldTimer - dt);
    }
    if (isSwordMainHand && isSwingingNow) {
      this.swordDrawHoldTimer = Math.max(
        this.swordDrawHoldTimer,
        NorthWallEngine.SWORD_SHEATH_DELAY_SEC,
      );
    }
    const isSwordDrawnNow = isSwordMainHand && this.swordDrawHoldTimer > 0 && !isWorkingTool;
    const targetDrawBlend = isSwordDrawnNow ? 1 : 0;
    this.backSwordDrawBlend +=
      (targetDrawBlend - this.backSwordDrawBlend) * (1 - Math.exp(-14 * dt));
    const weaponDrawn = isSwordDrawnNow;

    const playerPose = stepPlayerLocomotion({
      state: this.playerLocomotion,
      rawSpeed: this.uiPaused ? 0 : actualPlayerSpeed,
      sprintIntent: wantSprint,
      yaw: this.player.yaw,
      grounded: this.player.grounded,
      inWater: waterStep.inSwimWater || waterDepth > 0.38,
      isSwimming: waterStep.inSwimWater,
      mounted: this.state.mounted,
      seatMode: activeCarriage
        ? 'carriage'
        : activeVessel
          ? activeVessel.kind === 'ship'
            ? 'ship_helm'
            : 'rowboat'
          : 'none',
      boatSpeed: activeCarriage ? activeCarriage.speed : activeVessel ? activeVessel.speed : 0,
      steerInput: this.activeSteerInput,
      rowPhase: activeCarriage ? activeCarriage.bumpPhase : activeVessel ? (activeVessel.kind === 'ship' ? nowSec * 1.15 : this.boatRowPhase) : 0,
      attackTimer: this.player.attackTimer,
      offAttackTimer: this.player.offAttackTimer,
      combatHoldTimer: this.combatHoldTimer,
      weaponDrawn,
      aimFocused: Boolean(this.lastTargetBlockInfo || this.targetMobCache.result),
      removeBlockTimer: this.removeBlockTimer,
      dt,
    });

    if (playerPose.footDustSide !== null && !this.uiPaused) {
      const sideSign = playerPose.footDustSide === 'left' ? 1 : -1;
      const cosYaw = Math.cos(this.player.yaw);
      const sinYaw = Math.sin(this.player.yaw);
      const footX = this.player.x + cosYaw * 0.16 * sideSign - sinYaw * 0.14;
      const footZ = this.player.z - sinYaw * 0.16 * sideSign - cosYaw * 0.14;
      this.visualFx.spawnFootDust(
        footX,
        playerY,
        footZ,
        this.sampleSurfaceAtPlayer(),
        actualPlayerVx,
        actualPlayerVz,
      );
    }

    // Throttled to HUD sync rate below to avoid 7 DOM attribute writes per animation frame

    this.player.animTime += dt * (isMoving ? (isSprinting ? 15.5 : 10) : 2);
    const atkSwing =
      this.player.attackTimer > 0
        ? Math.sin((1 - this.player.attackTimer / 0.34) * Math.PI) * 1.4
        : 0;
    const offSwing =
      this.player.offAttackTimer > 0
        ? Math.sin((1 - this.player.offAttackTimer / 0.32) * Math.PI) * 1.35
        : 0;

    const showHeroRig = this.cameraMode !== 'fpp';
    this.mokshRig.root.visible = showHeroRig;
    this.fppHandsGroup.visible = this.cameraMode === 'fpp';
    this.horseRig.group.visible = !(this.cameraMode === 'fpp' && this.state.mounted);
    this.petsGroup.visible = this.locationMode !== 'interior';

    const activeRig = this.mokshRig;
    if (activeRig.beacon) {
      activeRig.beacon.rotation.y += dt * 1.8;
    }

    const aiStartMs = typeof performance !== 'undefined' ? performance.now() : 0;
    let streamMs = 0;
    if (this.locationMode === 'world') {
      const streamStartMs = typeof performance !== 'undefined' ? performance.now() : 0;
      this.updateChunkStreaming(nowSec);
      this.lodTickAccum += dt;
      if (this.lodTickAccum >= 0.35) {
        this.lodTickAccum = 0;
        this.updateChunkLodRings();
      }
      // Update road travelers, campfire flame flicker, ambient life & biome audio cues (low-cost throttled)
      this.ambientTickAccum += dt;
      const ambDt = this.ambientTickAccum;
      if (ambDt >= 0.05) {
        this.ambientTickAccum = 0;
        const playerBiome = getBiomeAt(this.player.x, this.player.z, this.worldSeed);
        const atmoIdx = this.state.atmoIndex % ATMO_PRESETS.length;
        const nearCoast = getWaterDepthMeters(this.player.x, this.player.z, this.worldSeed) > -0.2 ||
          getWaterDepthMeters(this.player.x + 24, this.player.z, this.worldSeed) > 0.6 ||
          getWaterDepthMeters(this.player.x - 24, this.player.z, this.worldSeed) > 0.6 ||
          getWaterDepthMeters(this.player.x, this.player.z + 24, this.worldSeed) > 0.6 ||
          getWaterDepthMeters(this.player.x, this.player.z - 24, this.worldSeed) > 0.6;
        let nearCampfire = false;
        for (let i = 0; i < this.campfireFlames.length; i++) {
          const cf = this.campfireFlames[i];
          const dx = cf.mesh.parent ? cf.mesh.parent.position.x - this.player.x : 999;
          const dz = cf.mesh.parent ? cf.mesh.parent.position.z - this.player.z : 999;
          const dSq = dx * dx + dz * dz;
          if (dSq <= 95 * 95) {
            const flick = 0.86 + Math.sin(nowSec * 12.5 + cf.phase) * 0.14 + Math.cos(nowSec * 19.1 + cf.phase) * 0.07;
            cf.mesh.scale.set(0.95 + (flick - 0.86) * 0.4, flick, 0.95 + (flick - 0.86) * 0.4);
            cf.mesh.position.y = cf.baseY + (flick - 1) * 0.16;
            if (dSq <= 16 * 16) nearCampfire = true;
          }
        }
        for (let i = 0; i < this.roadTravelers.length; i++) {
          const rt = this.roadTravelers[i];
          const dist = Math.hypot(rt.state.x - this.player.x, rt.state.z - this.player.z);
          if (dist > 110) {
            rt.rig.root.visible = false;
            continue;
          }
          rt.rig.root.visible = true;
          stepRoadTraveler(rt.state, ambDt);
          const gy = this.sampleActorGroundY(rt.state.x, rt.state.z);
          rt.rig.root.position.set(rt.state.x, gy, rt.state.z);
          rt.rig.root.rotation.y = rt.state.yaw;
          if (dist <= 52 || ((this.frameCounter + i) & 1) === 0) {
            const pose = stepPlayerLocomotion({
              state: rt.locomotion,
              rawSpeed: rt.state.moving ? rt.state.speed : 0,
              sprintIntent: false,
              yaw: rt.state.yaw,
              grounded: true,
              inWater: false,
              mounted: false,
              attackTimer: 0,
              offAttackTimer: 0,
              combatHoldTimer: 0,
              dt: ambDt,
            });
            applyHumanoidPose(rt.rig, pose);
          }
        }
        this.ambientLife.update({
          dt: ambDt,
          timeSec: nowSec,
          visible: true,
          playerX: this.player.x,
          playerY: this.player.worldY,
          playerZ: this.player.z,
          biome: playerBiome,
          nearCoast,
          isDuskOrNight: atmoIdx === 1 || atmoIdx === 2,
          isNight: atmoIdx === 2,
          smokeAnchors: this.smokeAnchors,
        });
        for (let i = 0; i < this.cacheGlints.length; i++) {
          const cg = this.cacheGlints[i];
          cg.cooldown -= ambDt;
          if (cg.cooldown <= 0) {
            cg.cooldown = 0.85;
            const dx = cg.x - this.player.x;
            const dz = cg.z - this.player.z;
            if (dx * dx + dz * dz <= 32 * 32) {
              this.visualFx.spawnBurstParticles(cg.x, cg.y, cg.z, cg.colorHex, 0xfef9c3, 2, 'heal', 0.48);
            }
          }
        }
        this.ambientAudioTimer -= ambDt;
        if (this.ambientAudioTimer <= 0) {
          const decision = resolveBiomeAmbientAudioCue({
            biome: playerBiome,
            locationMode: this.locationMode,
            nearCoast,
            nearCampfire,
            isNight: atmoIdx === 2,
            isUnderground: this.isPlayerUnderground(this.player.worldY),
            randVal: Math.random(),
          });
          this.ambientAudioTimer = decision.cooldownSec;
          if (decision.kind !== 'none') {
            gameAudio.playAmbientCue(decision.kind, decision.gainScale);
          }
        }
      }
      streamMs = (typeof performance !== 'undefined' ? performance.now() : 0) - streamStartMs;
      terrainMs += streamMs;
      if (profiling) this.perfPhaseFrameMs[1] += streamMs;

      this.berries.forEach((b) => {
        if (!b.available) {
          b.respawnTimer -= dt;
          if (b.respawnTimer <= 0) {
            b.available = true;
            b.dot.visible = true;
          }
        }
      });

      this.skillBooks.forEach((sb, idx) => {
        if (!sb.collected && Math.abs(sb.x - this.player.x) < 70 && Math.abs(sb.z - this.player.z) < 70) {
          sb.bookMesh.rotation.y += dt * 1.1;
          sb.bookMesh.position.y = 1.55 + Math.sin(nowSec * 2.2 + idx) * 0.08;
        }
      });

      this.resourceNodes.forEach((n) => {
        if (n.cooldown > 0) {
          n.cooldown -= dt;
          if (n.cooldown <= 0) {
            n.cooldown = 0;
            n.hitsLeft = n.maxHits;
            this.setResourceNodeVisual(n, true, 1);
          }
        }
      });

      // Cooldown timer for Waystone fast travel & regional discovery banner fade
      if (this.fastTravelCooldownSec > 0) {
        this.fastTravelCooldownSec = Math.max(0, this.fastTravelCooldownSec - dt);
      }
      if (this.regionBanner) {
        this.regionBanner.timer -= dt;
        if (this.regionBanner.timer <= 0) {
          this.regionBanner = null;
        }
      }
      const countryNow = resolveCountryAt(this.player.x, this.player.z, this.worldSeed);
      if (countryNow.id !== this.lastCountryId) {
        this.lastCountryId = countryNow.id;
        if (!this.discoveredRegions.has(countryNow.id)) {
          this.discoveredRegions.add(countryNow.id);
          this.saveProgress(false);
          gameAudio.playUiClick();
          this.regionBanner = {
            name: countryNow.name,
            subtitle: countryNow.subtitle,
            accentHex: countryNow.accentHex,
            timer: 4.0,
          };
        }
      }

      // Animate 3D Waypoint Beacon & auto-clear when hero arrives within ~13.5m
      if (this.activeWaypoint) {
        if (hasArrivedAtWaypoint(this.player.x, this.player.z, this.activeWaypoint)) {
          this.activeWaypoint = null;
          this.waypointBeaconGroup.visible = false;
          gameAudio.playUiClick();
          this.callbacks.onToast('Arrived at Waypoint!');
          this.saveProgress(false);
        } else {
          if (!this.waypointBeaconGroup.visible) this.syncWaypointBeaconVisual();
          if (this.waypointBeaconDiamond) {
            this.waypointBeaconDiamond.rotation.y += dt * 2.1;
            this.waypointBeaconDiamond.position.y = 5.2 + Math.sin(nowSec * 3.0) * 0.45;
          }
          if (this.waypointBeaconBeamMat) {
            this.waypointBeaconBeamMat.opacity = 0.16 + Math.sin(nowSec * 2.4) * 0.06;
          }
        }
      } else if (this.waypointBeaconGroup.visible) {
        this.waypointBeaconGroup.visible = false;
      }

      // Animate Waystone shrine crystals & rings within visible distance
      for (let i = 0; i < this.waystoneShrines.length; i++) {
        const ws = this.waystoneShrines[i];
        if (Math.abs(ws.x - this.player.x) > 120 || Math.abs(ws.z - this.player.z) > 120) continue;
        ws.rig.crystal.rotation.y += dt * 1.1;
        ws.rig.crystal.position.y = 2.85 + Math.sin(nowSec * 2.1 + i) * 0.14;
        ws.rig.ringMesh.rotation.z -= dt * 0.85;
      }

      // Ambient wave bobbing, sail sway, harbor animations & validated deep-water merchant cruising
      const vesselWaterStartMs = profiling ? performance.now() : 0;
      const isDuskOrNightAtmo = this.state.atmoIndex === 1 || this.state.atmoIndex === 2;
      const isNightAtmo = this.state.atmoIndex === 2;
      for (let i = 0; i < this.harborComplexes.length; i++) {
        const hc = this.harborComplexes[i];
        if (Math.abs(hc.x - this.player.x) > 220 || Math.abs(hc.z - this.player.z) > 220) continue;
        hc.rig.beaconPivot.rotation.y += dt * 0.58;
        hc.rig.beaconMat.opacity = isNightAtmo ? 0.42 : isDuskOrNightAtmo ? 0.3 : 0.18;
        hc.rig.lanternMat.emissiveIntensity = isNightAtmo ? 2.5 : isDuskOrNightAtmo ? 1.95 : 1.25;
        hc.rig.craneArmPivot.rotation.y = Math.sin(nowSec * 0.42 + hc.phase) * 0.22;
        for (let fi = 0; fi < hc.rig.flags.length; fi++) {
          hc.rig.flags[fi].rotation.y = Math.sin(nowSec * 3.4 + hc.phase + fi * 1.1) * 0.24;
        }
      }
      for (let i = 0; i < this.harborBuoys.length; i++) {
        const b = this.harborBuoys[i];
        if (Math.abs(b.x - this.player.x) > 220 || Math.abs(b.z - this.player.z) > 220) continue;
        b.group.position.y = WATER_LEVEL + Math.sin(nowSec * 1.65 + b.phase) * 0.14;
        b.group.rotation.z = Math.sin(nowSec * 1.35 + b.phase) * 0.12;
        b.group.rotation.x = Math.cos(nowSec * 1.15 + b.phase) * 0.08;
      }
      for (let i = 0; i < this.vessels.length; i++) {
        const v = this.vessels[i];
        const dx = Math.abs(v.x - this.player.x);
        const dz = Math.abs(v.z - this.player.z);
        const cullDist = v.isMerchant ? 260 : 180;
        const farOut = dx > cullDist || dz > cullDist;
        v.group.visible = !farOut || v.id === this.activeVesselId;
        if (!v.group.visible) continue;
        if (v.id !== this.activeVesselId) {
          const isDistant = dx > 85 || dz > 85;
          let stepDt = dt;
          if (isDistant) {
            v.distantTickAccum = (v.distantTickAccum ?? 0) + dt;
            if (v.distantTickAccum < 0.1) continue;
            stepDt = Math.min(0.2, v.distantTickAccum);
            v.distantTickAccum = 0;
          }
          if (v.isMerchant && v.validatedWaypoints && v.validatedWaypoints.length >= 2) {
            const res = stepMerchantShipAlongLane({
              vessel: v,
              waypoints: v.validatedWaypoints,
              progress: v.laneProgress ?? 0,
              direction: v.laneDirection ?? 1,
              speed: v.laneSpeed ?? 5.8,
              dt: stepDt,
              elapsedSec: nowSec,
              sampleWaterDepth: (wx, wz) => getWaterDepthMeters(wx, wz, this.worldSeed),
              sampleOceanOrWater: this.isNavigableWater,
            });
            v.laneProgress = res.progress;
            v.laneDirection = res.direction;
          } else {
            stepBoatPhysics({
              vessel: v,
              throttle: 0,
              steer: 0,
              boost: false,
              dt: stepDt,
              elapsedSec: nowSec,
              sampleWaterDepth: (wx, wz) => getWaterDepthMeters(wx, wz, this.worldSeed),
              sampleOceanOrWater: this.isNavigableWater,
            });
          }
          v.group.position.set(v.x, v.y, v.z);
          v.group.rotation.set(v.pitch, v.yaw, v.roll);
          const cruising = Math.abs(v.speed) > 0.45;
          if (v.foamMat) {
            v.foamMat.opacity = cruising ? 0.36 : 0.16;
          }
          if (v.bowWaveGroup) {
            v.bowWaveGroup.visible = cruising;
          }
          if (v.sailMesh) {
            v.sailMesh.scale.z = (cruising ? 1.02 : 0.86) + Math.sin(nowSec * 2.0 + i) * 0.1;
          }
          if (v.jibSailMesh) {
            v.jibSailMesh.scale.x = 0.94 + Math.sin(nowSec * 2.4 + i) * 0.1;
          }
          if (v.pennantMesh) {
            v.pennantMesh.rotation.y = Math.PI * 0.5 + Math.sin(nowSec * 3.6 + i) * 0.18;
          }
        }
        if (v.flagMesh) {
          v.flagMesh.rotation.y = Math.PI * 0.5 + Math.sin(nowSec * 3.8 + i) * 0.18;
        }
        if (v.lanternMat) {
          v.lanternMat.emissiveIntensity = isNightAtmo ? 2.3 : 1.15;
        }
        if (v.crewGroup) {
          const crewVisible = dx < 85 && dz < 85;
          v.crewGroup.visible = crewVisible;
          if (crewVisible) {
            if (v.crewFigures) {
              for (let fi = 0; fi < v.crewFigures.length; fi++) {
                v.crewFigures[fi].rotation.z = Math.sin(nowSec * 1.9 + i + fi * 1.4) * 0.045;
              }
            }
            if (v.brazierFlame) {
              const fScale = 0.88 + Math.sin(nowSec * 9.5 + i * 2.1) * 0.18;
              v.brazierFlame.scale.set(fScale, 0.92 + Math.cos(nowSec * 11.3 + i) * 0.22, fScale);
            }
          }
        }
      }
      if (profiling) {
        this.perfPhaseFrameMs[4] += performance.now() - vesselWaterStartMs;
      }

      // Animate Dungeon Gate vortices within visible range
      this.dungeonGates.forEach((g, idx) => {
        if (Math.abs(g.x - this.player.x) < 110 && Math.abs(g.z - this.player.z) < 110) {
          g.visual.runeRing.rotation.z += dt * (1.2 + idx * 0.1);
          g.visual.vortex.rotation.z -= dt * 0.9;
        }
      });

      // Animate spinning windmill sails & farm irrigation waterwheels within visible range
      for (let i = 0; i < this.spinningWheels.length; i++) {
        const w = this.spinningWheels[i];
        const wp = w.mesh.parent?.position;
        if (wp && (Math.abs(wp.x - this.player.x) > 120 || Math.abs(wp.z - this.player.z) > 120)) {
          continue;
        }
        w.mesh.rotation[w.axis] += dt * w.speed;
      }

      // Gentle campfire healing aura from player-placed campfires
      for (const b of this.placedBuilds) {
        if (
          b.kind === 'campfire' &&
          this.state.hp < this.state.maxHp &&
          Math.hypot(b.x - this.player.x, b.z - this.player.z) < 4.2
        ) {
          this.state.hp = Math.min(this.state.maxHp, this.state.hp + dt * 4);
        }
      }

      if (this.state.mounted) {
        this.horseEntity.x = this.player.x;
        this.horseEntity.z = this.player.z;
        this.horseEntity.yaw = this.player.yaw;
        this.horseRig.group.position.set(this.horseEntity.x, playerY, this.horseEntity.z);
        this.horseRig.group.rotation.y = this.horseEntity.yaw;
        const mountedHorsePose = stepQuadrupedLocomotion({
          state: this.horseAnimState,
          x: this.horseEntity.x,
          z: this.horseEntity.z,
          yaw: this.horseEntity.yaw,
          dt,
          inDeepWater: waterStep.inSwimWater,
          grounded: this.player.grounded,
          aggro: isSprinting,
          walkCadenceScale: 0.92,
          gallopThreshold: 7.4,
          groundHeights:
            this.player.grounded && !waterStep.inSwimWater
              ? this.sampleGroundSlopeHeights(this.horseEntity.x, this.horseEntity.z, this.horseEntity.yaw, 0.85)
              : undefined,
        });
        applyHorsePose(this.horseRig, mountedHorsePose);
        activeRig.root.position.set(this.player.x, playerY + 0.62 + mountedHorsePose.bodyYOffset, this.player.z);
        if (this.horseEntity.hpSprite) {
          this.horseEntity.hpSprite.visible = false;
        }
      } else {
        activeRig.root.position.set(this.player.x, playerY, this.player.z);
        if (this.horseEntity.whistlingToPlayer) {
          const toPx = this.player.x - this.horseEntity.x;
          const toPz = this.player.z - this.horseEntity.z;
          const distP = Math.hypot(toPx, toPz);
          if (distP > 2.6) {
            const hStep = 12.5 * dt;
            const desiredHx = this.horseEntity.x + (toPx / distP) * hStep;
            const desiredHz = this.horseEntity.z + (toPz / distP) * hStep;
            const hWater = resolveLandActorWaterMovement({
              x: this.horseEntity.x,
              z: this.horseEntity.z,
              desiredX: desiredHx,
              desiredZ: desiredHz,
              seaLevel: WATER_LEVEL,
              bodyDraft: 0.72,
              sampleGroundY: this.sampleActorGroundY,
              isOnBridge: this.isAnyBridgeAt,
              timeSec: nowSec,
              phase: 0,
            });
            const resHorse = this.resolveCollisions(hWater.x, hWater.z, 0.85, this.overworldColliders);
            this.horseEntity.x = resHorse.x;
            this.horseEntity.z = resHorse.z;
            const targetHorseYaw = hWater.steeredYaw ?? Math.atan2(toPx, toPz);
            this.horseEntity.yaw += wrapAngleDiff(targetHorseYaw, this.horseEntity.yaw) * (1 - Math.exp(-10 * dt));
          } else {
            this.horseEntity.whistlingToPlayer = false;
            this.callbacks.onToast('Your warhorse arrived. Press H to mount.');
          }
        }
        const horseGroundY = sampleGroundY(this.horseEntity.x, this.horseEntity.z, 0.02, this.worldSeed);
        const horseWaterDepth = this.isAnyBridgeAt(this.horseEntity.x, this.horseEntity.z)
          ? 0
          : Math.max(0, WATER_LEVEL - horseGroundY);
        const horseSwimming = horseWaterDepth > MAX_LAND_WADE_METERS;
        const hy = horseSwimming
          ? Math.max(horseGroundY, WATER_LEVEL - 0.72 + Math.sin(nowSec * 3.8) * 0.06)
          : horseGroundY;
        this.horseRig.group.position.set(this.horseEntity.x, hy, this.horseEntity.z);
        this.horseRig.group.rotation.y = this.horseEntity.yaw;
        const idleHorsePose = stepQuadrupedLocomotion({
          state: this.horseAnimState,
          x: this.horseEntity.x,
          z: this.horseEntity.z,
          yaw: this.horseEntity.yaw,
          dt,
          inDeepWater: horseSwimming,
          grounded: true,
          aggro: this.horseEntity.whistlingToPlayer,
          gallopThreshold: 7.4,
          groundHeights: !horseSwimming
            ? this.sampleGroundSlopeHeights(this.horseEntity.x, this.horseEntity.z, this.horseEntity.yaw, 0.85)
            : undefined,
        });
        applyHorsePose(this.horseRig, idleHorsePose);
        if (this.horseEntity.hpSprite) {
          const dHorse = Math.hypot(this.player.x - this.horseEntity.x, this.player.z - this.horseEntity.z);
          this.horseEntity.hpSprite.visible = dHorse <= this.activeWeather.visibilityRange;
          if (this.horseEntity.hpSprite.visible) {
            updateEntityHpSprite(this.horseEntity.hpSprite, 'Warhorse', this.horseEntity.hp, this.horseEntity.maxHp, false);
          }
        }
      }

      const isNight = this.state.atmoIndex === 2;
      const npcHideDist = Math.max(58, 96 * this.perfDistScale);
      const npcAnimDist = Math.max(28, 48 * this.perfDistScale);
      const aiNpcStartMs = profiling ? performance.now() : 0;
      this.npcs.forEach((n, idx) => {
        const distPlayer = Math.hypot(this.player.x - n.x, this.player.z - n.z);
        const isTalking = this.activeDialogueNpcId === n.id;
        if (!isTalking && distPlayer > npcHideDist) {
          n.rig.root.visible = false;
          return;
        }
        n.rig.root.visible = true;
        if (!isTalking && distPlayer > npcAnimDist && ((this.frameCounter + idx) & 3) !== 0) {
          return;
        }
        const prevNx = n.x;
        const prevNz = n.z;

        if (isTalking || distPlayer < 2.6) {
          const stayWater = resolveLandActorWaterMovement({
            x: n.x,
            z: n.z,
            desiredX: n.x,
            desiredZ: n.z,
            seaLevel: WATER_LEVEL,
            bodyDraft: 0.62,
            sampleGroundY: this.sampleActorGroundY,
            isOnBridge: this.isAnyBridgeAt,
            timeSec: nowSec,
            phase: idx,
          });
          n.x = stayWater.x;
          n.z = stayWater.z;
          const desiredNpcYaw = stayWater.inDeepWater && stayWater.steeredYaw !== null
            ? stayWater.steeredYaw
            : Math.atan2(this.player.x - n.x, this.player.z - n.z);
          n.yaw += wrapAngleDiff(desiredNpcYaw, n.yaw) * (1 - Math.exp(-8 * dt));
          n.currentActivity = isTalking ? 'Speaking with you' : 'Listening nearby';
          n.rig.root.position.set(n.x, stayWater.y, n.z);
          n.rig.root.rotation.y = n.yaw;
          const npcSpd = dt > 0.0001 ? Math.hypot(n.x - prevNx, n.z - prevNz) / dt : 0;
          const npcPose = stepPlayerLocomotion({
            state: n.locomotion,
            rawSpeed: npcSpd,
            sprintIntent: false,
            yaw: n.yaw,
            grounded: true,
            inWater: stayWater.inDeepWater,
            mounted: false,
            attackTimer: 0,
            offAttackTimer: 0,
            combatHoldTimer: 0,
            dt,
          });
          applyHumanoidPose(n.rig, npcPose);
        } else {
          const targetPt = isNight
            ? { x: n.homeX, z: n.homeZ, activity: 'Resting near home for the night', pauseSec: 4 }
            : n.waypoints[n.waypointIndex % n.waypoints.length];
          const dx = targetPt.x - n.x;
          const dz = targetPt.z - n.z;
          const distTarget = Math.hypot(dx, dz);

          let desiredNpcX = n.x;
          let desiredNpcZ = n.z;
          if (distTarget > 0.35) {
            const step = Math.min(distTarget, n.speed * dt);
            desiredNpcX = n.x + (dx / distTarget) * step;
            desiredNpcZ = n.z + (dz / distTarget) * step;
          }

          const npcWater = resolveLandActorWaterMovement({
            x: n.x,
            z: n.z,
            desiredX: desiredNpcX,
            desiredZ: desiredNpcZ,
            seaLevel: WATER_LEVEL,
            bodyDraft: 0.62,
            sampleGroundY: this.sampleActorGroundY,
            isOnBridge: this.isAnyBridgeAt,
            timeSec: nowSec,
            phase: idx,
          });
          n.x = npcWater.x;
          n.z = npcWater.z;

          if (npcWater.inDeepWater || (distTarget > 0.35 && npcWater.speedScale > 0)) {
            const targetYaw = npcWater.steeredYaw ?? Math.atan2(dx, dz);
            n.yaw += wrapAngleDiff(targetYaw, n.yaw) * (1 - Math.exp(-8 * dt));
            n.currentActivity = npcWater.inDeepWater ? 'Swimming back toward shore' : targetPt.activity;
          } else {
            n.currentActivity = targetPt.activity;
            if (!isNight) {
              n.pauseTimer -= dt;
              if (n.pauseTimer <= 0 || (distTarget > 0.35 && npcWater.speedScale === 0)) {
                n.waypointIndex = (n.waypointIndex + 1) % n.waypoints.length;
                n.pauseTimer = n.waypoints[n.waypointIndex].pauseSec;
              }
            }
          }
          n.rig.root.rotation.y = n.yaw;
          n.rig.root.position.set(n.x, npcWater.y, n.z);
          const npcSpd = dt > 0.0001 ? Math.hypot(n.x - prevNx, n.z - prevNz) / dt : 0;
          const npcPose = stepPlayerLocomotion({
            state: n.locomotion,
            rawSpeed: npcSpd,
            sprintIntent: false,
            yaw: n.yaw,
            grounded: true,
            inWater: npcWater.inDeepWater,
            mounted: false,
            attackTimer: 0,
            offAttackTimer: 0,
            combatHoldTimer: 0,
            dt,
          });
          applyHumanoidPose(n.rig, npcPose);
        }
      });

      const worldVisRange = this.activeWeather.visibilityRange;
      const animalAggroLeash = Math.max(9, this.activeWeather.mobAggroRange + 1);
      const banditAggroRange = Math.max(7.5, this.activeWeather.mobAggroRange);

      const animalHideDist = Math.round(58 * this.perfDistScale);
      const animalAnimMaxDist = Math.round(36 * this.perfDistScale);

      const updateAnimalList = (list: RuntimeAnimal[], isDynamicChunk: boolean) => {
        for (let i = 0; i < list.length; i++) {
          const a = list[i];
          if (!a.alive) {
            a.respawnTimer -= dt;
            if (a.respawnTimer <= 0) {
              a.alive = true;
              a.aggro = false;
              a.hp = a.maxHp;
              a.x = a.homeX;
              a.z = a.homeZ;
              a.animState = createQuadrupedAnimState(a.x, a.z, a.yaw, a.phase);
              a.rig.root.visible = true;
              const stats = getAnimalStats(a.kind);
              updateEntityHpSprite(a.hpSprite, stats.label, a.hp, a.maxHp, false);
            }
            continue;
          }
          if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt);
          if (a.attackCd > 0) a.attackCd -= dt;
          if ((a.staggerTimer ?? 0) > 0) a.staggerTimer = Math.max(0, (a.staggerTimer ?? 0) - dt);
          if ((a.aggroResistTimer ?? 0) > 0) {
            a.aggroResistTimer = Math.max(0, (a.aggroResistTimer ?? 0) - dt);
            a.aggro = false;
          }

          const dPlayer = Math.hypot(this.player.x - a.x, this.player.z - a.z);
          if (isDynamicChunk && !a.aggro && dPlayer > animalHideDist) {
            a.rig.root.visible = false;
            continue;
          }
          a.rig.root.visible = true;
          if (a.hpSprite) {
            a.hpSprite.visible = dPlayer <= worldVisRange;
            if (a.hpSprite.visible) {
              const stats = getAnimalStats(a.kind);
              updateEntityHpSprite(a.hpSprite, stats.label, a.hp, a.maxHp, a.aggro);
            }
          }

          // Reduced AI/animation tick rate (every 4th frame, staggered) for distant non-aggro animals
          const isDistantLod = !a.aggro && dPlayer > 20;
          if (isDistantLod && (this.frameCounter & 3) !== (i & 3)) continue;
          const stepDt = isDistantLod ? Math.min(0.14, dt * 4) : dt;

          let desiredX = a.x;
          let desiredZ = a.z;
          const isPredator = a.kind === 'wolf' || a.kind === 'boar';
          const isFlying = a.kind === 'hawk';
          if ((a.herdAlertTimer ?? 0) > 0) {
            a.herdAlertTimer = Math.max(0, (a.herdAlertTimer ?? 0) - stepDt);
          }

          let grazeBlendTarget = 0;
          let lookAtPlayer = false;

          if (a.aggro && dPlayer < animalAggroLeash) {
            a.aiState = isPredator ? 'attack' : 'flee';
            lookAtPlayer = isPredator;
            if (isPredator) {
              if (dPlayer > 1.8) {
                const dx = (this.player.x - a.x) / dPlayer;
                const dz = (this.player.z - a.z) / dPlayer;
                desiredX = a.x + dx * 4.8 * stepDt;
                desiredZ = a.z + dz * 4.8 * stepDt;
              } else if (a.attackCd <= 0) {
                a.attackCd = 1.35;
                this.combatHoldTimer = COMBAT_HOLD_SECONDS;
                const hitRes = this.applyIncomingPlayerHit(6, bonuses.damageReduction, false, 'Wild Beast');
                if (hitRes.outcome === 'hit') {
                  gameAudio.playBite();
                } else if (hitRes.staggerTarget) {
                  a.hitFlash = 0.25;
                  a.attackCd = 2.1;
                }
                if (this.state.hp <= 0) {
                  this.state.hp = this.state.maxHp;
                  a.aggro = false;
                  this.player.x = 0;
                  this.player.z = 8;
                  this.resetPlayerJump();
                  this.callbacks.onToast('Mauled by wild beast — rescued to Harsania Capital.');
                }
              }
            } else {
              const safeD = Math.max(0.05, dPlayer);
              desiredX = a.x - ((this.player.x - a.x) / safeD) * 5.2 * stepDt;
              desiredZ = a.z - ((this.player.z - a.z) / safeD) * 5.2 * stepDt;
            }
          } else {
            if (a.aggro && dPlayer >= animalAggroLeash) a.aggro = false;
            const ai = stepAnimalAiState({
              state: a.aiState ?? 'wander',
              timer: a.aiTimer ?? (2.4 + (a.phase % 3.5)),
              isPredator,
              isFlying,
              distToPlayer: dPlayer,
              aggro: a.aggro,
              herdAlertActive: (a.herdAlertTimer ?? 0) > 0,
              dt: stepDt,
              phase: a.phase,
            });
            a.aiState = ai.state;
            a.aiTimer = ai.timer;
            grazeBlendTarget = ai.grazeBlendTarget;
            lookAtPlayer = ai.lookAtPlayer;

            if (ai.shouldTriggerHerdAlert) {
              for (const other of list) {
                if (other === a || !other.alive || other.kind !== a.kind) continue;
                if (Math.hypot(other.x - a.x, other.z - a.z) < 12.5) {
                  other.herdAlertTimer = 3.2;
                }
              }
            }

            if (ai.state === 'flee') {
              const safeD = Math.max(0.05, dPlayer);
              const awayX = dPlayer < 18 ? (a.x - this.player.x) / safeD : (a.fleeDirX ?? Math.cos(a.phase));
              const awayZ = dPlayer < 18 ? (a.z - this.player.z) / safeD : (a.fleeDirZ ?? Math.sin(a.phase));
              a.fleeDirX = awayX;
              a.fleeDirZ = awayZ;
              desiredX = a.x + awayX * 4.9 * stepDt;
              desiredZ = a.z + awayZ * 4.9 * stepDt;
            } else if (ai.moveSpeedScale > 0) {
              a.phase += stepDt * a.speed * ai.moveSpeedScale;
              desiredX = a.homeX + Math.cos(a.phase) * a.radius;
              desiredZ = a.homeZ + Math.sin(a.phase * 0.8) * a.radius;
            }
          }

          a.grazeBlend = (a.grazeBlend ?? 0) + (grazeBlendTarget - (a.grazeBlend ?? 0)) * (1 - Math.exp(-5.5 * stepDt));

          let inDeepWater = false;
          if (a.kind === 'hawk') {
            const dx = desiredX - a.x;
            const dz = desiredZ - a.z;
            if (Math.hypot(dx, dz) > 0.001) {
              const targetYaw = Math.atan2(dx, dz);
              a.yaw += wrapAngleDiff(targetYaw, a.yaw) * (1 - Math.exp(-7 * stepDt));
            }
            a.x = desiredX;
            a.z = desiredZ;
            a.rig.root.position.set(a.x, this.fastGroundY(a.x, a.z, 0.02), a.z);
          } else {
            const waterRes = resolveLandActorWaterMovement({
              x: a.x,
              z: a.z,
              desiredX,
              desiredZ,
              seaLevel: WATER_LEVEL,
              bodyDraft: 0.48,
              sampleGroundY: this.sampleActorGroundY,
              isOnBridge: this.isAnyBridgeAt,
              timeSec: nowSec,
              phase: a.phase,
            });
            inDeepWater = waterRes.inDeepWater;
            a.x = waterRes.x;
            a.z = waterRes.z;
            if (waterRes.steeredYaw !== null) {
              a.yaw += wrapAngleDiff(waterRes.steeredYaw, a.yaw) * (1 - Math.exp(-8 * stepDt));
            }
            a.rig.root.position.set(a.x, waterRes.y, a.z);
          }
          a.rig.root.rotation.y = a.yaw;

          // Distance LOD: pause fine limb animation past scaled distance cutoff
          if (dPlayer > animalAnimMaxDist && !a.aggro) continue;

          const lookOffsetYaw =
            (lookAtPlayer || dPlayer < 12) && dPlayer <= 36
              ? wrapAngleDiff(Math.atan2(this.player.x - a.x, this.player.z - a.z), a.yaw)
              : 0;
          const animalPose = stepQuadrupedLocomotion({
            state: a.animState,
            x: a.x,
            z: a.z,
            yaw: a.yaw,
            dt: stepDt,
            inDeepWater,
            grounded: true,
            aggro: a.aggro || a.aiState === 'alert',
            lookOffsetYaw,
            grazeBlend: inDeepWater ? 0 : a.grazeBlend,
            walkCadenceScale: a.kind === 'cow' ? 0.85 : a.kind === 'wolf' || a.kind === 'fox' ? 1.15 : 1.0,
            gallopThreshold: a.kind === 'wolf' || a.kind === 'deer' ? 2.6 : 3.2,
            groundHeights:
              !inDeepWater &&
              a.kind !== 'hawk' &&
              dPlayer <= 24 &&
              (a.aggro || (this.frameCounter & 1) === 0)
                ? this.sampleGroundSlopeHeights(a.x, a.z, a.yaw, a.rig.halfExtent)
                : undefined,
          });
          if (!inDeepWater && a.kind === 'rabbit' && animalPose.speedBlend > 0.1) {
            const hop = Math.abs(Math.sin(nowSec * 8.5 + a.phase)) * 0.16 * animalPose.speedBlend;
            a.rig.root.position.y += hop;
          }
          applyAnimalPose(a.rig, animalPose, nowSec, a.phase);
        }
      };
      updateAnimalList(this.worldAnimals, false);
      updateAnimalList(this.chunkAnimals, true);

      const banditHideDist = Math.max(60, 96 * this.perfDistScale);
      const banditAnimDist = Math.max(30, 50 * this.perfDistScale);
      this.bandits.forEach((b, bIdx) => {
        if (!b.alive) return;
        const dPlayer = Math.hypot(this.player.x - b.x, this.player.z - b.z);
        if (dPlayer > banditHideDist) {
          b.rig.root.visible = false;
          if (b.hpSprite) b.hpSprite.visible = false;
          return;
        }
        b.rig.root.visible = true;
        if (dPlayer > banditAnimDist && ((this.frameCounter + bIdx) & 3) !== 0) {
          if (b.hpSprite) b.hpSprite.visible = false;
          return;
        }
        if (b.hpSprite) {
          b.hpSprite.visible = dPlayer <= worldVisRange;
          if (b.hpSprite.visible) {
            updateEntityHpSprite(b.hpSprite, 'Bandit', b.hp, b.maxHp, true);
          }
        }
        let desiredBx = b.x;
        let desiredBz = b.z;
        const chasing = dPlayer < banditAggroRange && dPlayer > 1.8;
        if (chasing) {
          const dx = (this.player.x - b.x) / dPlayer;
          const dz = (this.player.z - b.z) / dPlayer;
          desiredBx = b.x + dx * 4.2 * dt;
          desiredBz = b.z + dz * 4.2 * dt;
        }
        const bWater = resolveLandActorWaterMovement({
          x: b.x,
          z: b.z,
          desiredX: desiredBx,
          desiredZ: desiredBz,
          seaLevel: WATER_LEVEL,
          bodyDraft: 0.62,
          sampleGroundY: this.sampleActorGroundY,
          isOnBridge: this.isAnyBridgeAt,
          timeSec: nowSec,
          phase: b.id,
        });
        b.x = bWater.x;
        b.z = bWater.z;
        if (bWater.steeredYaw !== null) {
          b.rig.root.rotation.y +=
            wrapAngleDiff(bWater.steeredYaw, b.rig.root.rotation.y) * (1 - Math.exp(-8 * dt));
        }
        if (chasing || bWater.inDeepWater) {
          const bPhase = nowSec * 9.5 + b.id;
          const bSwing = Math.sin(bPhase) * 0.56;
          b.rig.pelvisGroup.position.y = b.rig.pelvisBaseY + (Math.abs(Math.cos(bPhase)) - 0.5) * 0.06;
          b.rig.pelvisGroup.rotation.y = bSwing * 0.16;
          b.rig.bodyGroup.rotation.y = -bSwing * 0.22;
          b.rig.leftLeg.rotation.x = bSwing;
          b.rig.rightLeg.rotation.x = -bSwing;
          b.rig.leftKneePivot.rotation.x = Math.max(0, -Math.cos(bPhase)) * 0.55;
          b.rig.rightKneePivot.rotation.x = Math.max(0, Math.cos(bPhase)) * 0.55;
          b.rig.leftArm.rotation.x = -bSwing * 0.65;
          b.rig.rightArmPivot.rotation.x = bSwing * 0.65;
          b.rig.leftElbowPivot.rotation.x = -0.35;
          b.rig.rightElbowPivot.rotation.x = -0.45;
          if (b.rig.capePivot) {
            b.rig.capePivot.rotation.x = 0.28 + Math.abs(bSwing) * 0.22;
          }
        } else {
          const idleBreath = Math.sin(nowSec * 2.1 + b.id);
          b.rig.pelvisGroup.position.y = b.rig.pelvisBaseY + idleBreath * 0.012;
          b.rig.pelvisGroup.rotation.y = 0;
          b.rig.bodyGroup.rotation.y = 0;
          b.rig.leftLeg.rotation.x = 0;
          b.rig.rightLeg.rotation.x = 0;
          b.rig.leftKneePivot.rotation.x = 0;
          b.rig.rightKneePivot.rotation.x = 0;
          b.rig.leftArm.rotation.x = idleBreath * 0.04;
          b.rig.rightArmPivot.rotation.x = -idleBreath * 0.04;
          b.rig.leftElbowPivot.rotation.x = -0.18;
          b.rig.rightElbowPivot.rotation.x = -0.28;
          if (b.rig.capePivot) {
            b.rig.capePivot.rotation.x = 0.14 + idleBreath * 0.025;
          }
        }
        if (dPlayer <= 2.1 && b.attackCd <= 0) {
          b.attackCd = 1.4;
          if (!this.state.mounted) {
            this.combatHoldTimer = COMBAT_HOLD_SECONDS;
            const hitRes = this.applyIncomingPlayerHit(7, bonuses.damageReduction, false, b.name);
            if (hitRes.outcome === 'hit') {
              gameAudio.playSwordClash('clash');
            } else if (hitRes.staggerTarget) {
              b.hitFlash = 0.3;
              b.attackCd = 2.3;
            }
            if (this.state.hp <= 0) {
              this.state.hp = this.state.maxHp;
              this.player.x = 0;
              this.player.z = 8;
              this.resetPlayerJump();
              this.callbacks.onToast('Fallen in battle — awakened at Harsania Village.');
            }
          }
        }
        if (b.attackCd > 0) b.attackCd -= dt;
        if (b.hitFlash > 0) {
          b.hitFlash = Math.max(0, b.hitFlash - dt);
          b.rig.bodyGroup.rotation.x = -0.35;
        } else {
          b.rig.bodyGroup.rotation.x = chasing ? 0.14 : 0.02;
        }
        b.rig.root.position.set(b.x, bWater.y, b.z);
      });

      // Fantasy creatures & rare field bosses (distance-culled, telegraphed ground warning ring)
      if (this.fantasyCreatures.length > 0) {
        const fcHideDist = Math.max(66, 108 * this.perfDistScale);
        for (let i = 0; i < this.fantasyCreatures.length; i++) {
          const fc = this.fantasyCreatures[i];
          if (!fc.alive) continue;
          const dPlayer = Math.hypot(this.player.x - fc.x, this.player.z - fc.z);
          if (dPlayer > fcHideDist) {
            fc.rig.root.visible = false;
            fc.rig.telegraphRing.visible = false;
            continue;
          }
          fc.rig.root.visible = true;
          fc.hpSprite.visible = dPlayer <= worldVisRange + 8;
          if ((fc.staggerTimer ?? 0) > 0) fc.staggerTimer = Math.max(0, (fc.staggerTimer ?? 0) - dt);
          if (dPlayer > 48 && ((this.frameCounter + i) & 1) !== 0) {
            continue;
          }
          if ((fc.aggroResistTimer ?? 0) > 0) {
            fc.aggroResistTimer = Math.max(0, (fc.aggroResistTimer ?? 0) - dt);
            fc.rig.telegraphRing.visible = false;
            continue;
          }
          const step = stepFantasyCreatureAI({
            kind: fc.kind,
            isBoss: fc.isBoss,
            x: fc.x,
            z: fc.z,
            yaw: fc.yaw,
            homeX: fc.homeX,
            homeZ: fc.homeZ,
            playerX: this.player.x,
            playerZ: this.player.z,
            dt,
            ai: fc.ai,
          });
          fc.x = step.x;
          fc.z = step.z;
          fc.yaw = step.yaw;
          const fcY = this.fastGroundY(fc.x, fc.z, 0.02);
          fc.rig.root.position.set(fc.x, fcY, fc.z);
          fc.rig.root.rotation.y = fc.yaw;
          if (fc.rig.orbGroup) {
            fc.rig.orbGroup.rotation.y = nowSec * 1.9 + fc.phase;
          }
          const bob = fc.kind === 'mana_wisp' ? Math.sin(nowSec * 3.1 + fc.phase) * 0.28 : Math.sin(nowSec * 2.2 + fc.phase) * 0.05;
          fc.rig.bodyPivot.position.y = bob;
          if (fc.hitFlash > 0) {
            fc.hitFlash = Math.max(0, fc.hitFlash - dt);
            fc.rig.bodyPivot.rotation.x = -0.26;
          } else {
            fc.rig.bodyPivot.rotation.x = fc.ai.phase === 'windup' ? -0.14 : fc.ai.phase === 'chase' ? 0.1 : 0;
          }
          const telePulse = step.telegraphVisible
            ? computeTelegraphPulse(step.telegraphProgress, fc.isBoss)
            : null;
          if (telePulse) {
            const ty = this.fastGroundY(step.telegraphX, step.telegraphZ, 0.08);
            fc.rig.telegraphRing.visible = true;
            fc.rig.telegraphRing.position.set(step.telegraphX, ty + 0.08, step.telegraphZ);
            fc.rig.telegraphRing.scale.setScalar(step.telegraphRadius * telePulse.scale);
            fc.rig.telegraphMat.opacity = telePulse.opacity;
            fc.rig.telegraphMat.color.setHex(telePulse.colorHex);
            fc.rig.bodyPivot.position.y = bob + telePulse.bodyLift;
          } else {
            fc.rig.telegraphRing.visible = false;
          }
          if (step.dealDamage && !this.state.mounted) {
            this.combatHoldTimer = COMBAT_HOLD_SECONDS;
            const hitRes = this.applyIncomingPlayerHit(step.damage, bonuses.damageReduction, fc.isBoss, fc.label);
            if (hitRes.outcome === 'hit') {
              gameAudio.playSwordClash(fc.isBoss ? 'clash' : 'fleshHit');
              this.callbacks.onToast(`${fc.label} struck you for ${hitRes.damage}!`);
            } else if (hitRes.staggerTarget) {
              fc.hitFlash = 0.32;
              fc.staggerTimer = 3.0;
              fc.ai.phase = 'cooldown';
              fc.ai.phaseTimer = fc.isBoss ? 1.8 : 2.2;
            }
            if (this.state.hp <= 0) {
              this.state.hp = this.state.maxHp;
              this.player.x = 0;
              this.player.z = 8;
              this.resetPlayerJump();
              this.callbacks.onToast('Fallen in battle — awakened at Harsania Village.');
            }
          }
        }
      }
      if (profiling) {
        this.perfPhaseFrameMs[3] += performance.now() - aiNpcStartMs;
      }

      // Animate GPU tree foliage wind & water surface shader (single uniform write each, zero per-tree CPU loop)
      updateTreeWind(nowSec, 0.6 + this.activeWeather.windSpeed * 0.62);
      const aquaWaterStartMs = profiling ? performance.now() : 0;
      if (this.chunkAssetCache) {
        this.chunkAssetCache.waterMat.uniforms.uWaterTime.value = nowSec;
      }
      // Animate underwater flora & step ambient fish, cruising rays/sharks, jellyfish, and rising bubbles (distance-culled + staggered LOD)
      const nearWater = this.isCameraUnderwater || this.player.worldY <= WATER_LEVEL + 10;
      if (this.underwaterAssets && (nearWater || (this.frameCounter & 3) === 0)) {
        this.underwaterAssets.timeUniform.value = nowSec;
      }
      const fishCullDist = 72 * this.perfDistScale;
      const cruiserCullDist = 82 * this.perfDistScale;
      const jellyCullDist = 70 * this.perfDistScale;
      const bubbleCullDist = 64 * this.perfDistScale;

      if (this.chunkFish.length > 0) {
        const playerSwinging = this.player.attackTimer > 0 || this.player.offAttackTimer > 0;
        let removedFish = false;
        for (let i = 0; i < this.chunkFish.length; i++) {
          const fish = this.chunkFish[i];
          const fDist = Math.hypot(this.player.x - fish.x, this.player.z - fish.z);
          fish.rig.root.visible = fDist <= fishCullDist;
          if (!fish.rig.root.visible) continue;
          const farLod = fDist > 18 * this.perfDistScale && fish.fleeTimer <= 0;
          if (farLod && (this.frameCounter & 3) !== (i & 3)) continue;
          const res = stepFishSimulation({
            fish,
            playerX: this.player.x,
            playerY: this.player.worldY,
            playerZ: this.player.z,
            playerSwinging,
            seaLevel: WATER_LEVEL,
            dt: farLod ? Math.min(0.14, dt * 4) : dt,
            sampleGroundY: this.fastGroundY,
          });
          if (!fish.alive) {
            fish.rig.root.parent?.remove(fish.rig.root);
            disposeObjectTree(fish.rig.root);
            removedFish = true;
            continue;
          }
          fish.rig.root.position.set(fish.x, fish.y, fish.z);
          fish.rig.root.rotation.y = fish.yaw;
          fish.rig.root.rotation.z = res.flopRoll;
          fish.rig.tailPivot.rotation.y =
            Math.sin(nowSec * (fish.fleeTimer > 0 ? 22 : 10) + fish.phase) * 0.45;
        }
        if (removedFish) {
          removeDead(this.chunkFish);
        }
      }

      if (this.chunkCruisers.length > 0) {
        for (let i = 0; i < this.chunkCruisers.length; i++) {
          const cruiser = this.chunkCruisers[i];
          const cDist = Math.hypot(this.player.x - cruiser.x, this.player.z - cruiser.z);
          cruiser.rig.root.visible = cDist <= cruiserCullDist;
          if (!cruiser.rig.root.visible) continue;
          const farLod = cDist > 20 * this.perfDistScale;
          if (farLod && (this.frameCounter & 3) !== (i & 3)) continue;
          const cAnim = stepOceanCruiserSimulation({
            cruiser,
            playerX: this.player.x,
            playerZ: this.player.z,
            seaLevel: WATER_LEVEL,
            dt: farLod ? Math.min(0.14, dt * 4) : dt,
            sampleGroundY: this.fastGroundY,
          });
          cruiser.rig.root.position.set(cruiser.x, cruiser.y, cruiser.z);
          cruiser.rig.root.rotation.y = cruiser.yaw;
          if (cruiser.rig.leftWingPivot) cruiser.rig.leftWingPivot.rotation.z = cAnim.wingAngle;
          if (cruiser.rig.rightWingPivot) cruiser.rig.rightWingPivot.rotation.z = -cAnim.wingAngle;
          cruiser.rig.tailPivot.rotation.y = cAnim.tailAngle;
        }
      }

      if (this.chunkJellyfish.length > 0) {
        let removedJelly = false;
        for (let i = 0; i < this.chunkJellyfish.length; i++) {
          const jelly = this.chunkJellyfish[i];
          const jDist = Math.hypot(this.player.x - jelly.x, this.player.z - jelly.z);
          jelly.rig.root.visible = jDist <= jellyCullDist;
          if (!jelly.rig.root.visible) continue;
          const farLod = jDist > 18 * this.perfDistScale;
          if (farLod && (this.frameCounter & 3) !== (i & 3)) continue;
          const jAnim = stepJellyfishSimulation({
            jelly,
            seaLevel: WATER_LEVEL,
            dt: farLod ? Math.min(0.14, dt * 4) : dt,
            sampleGroundY: this.fastGroundY,
          });
          if (!jelly.alive) {
            jelly.rig.root.parent?.remove(jelly.rig.root);
            disposeObjectTree(jelly.rig.root);
            removedJelly = true;
            continue;
          }
          jelly.rig.root.position.set(jelly.x, jelly.y, jelly.z);
          jelly.rig.root.rotation.z = jAnim.swayTilt;
          jelly.rig.bell.scale.set(jAnim.pulseScaleXZ, jAnim.pulseScaleY, jAnim.pulseScaleXZ);
          jelly.rig.tentaclePivot.rotation.z = -jAnim.swayTilt * 0.7;
        }
        if (removedJelly) {
          removeDead(this.chunkJellyfish);
        }
      }

      if (this.chunkBubbleStreams.length > 0 && (nearWater || (this.frameCounter & 3) === 0)) {
        if (!this.oceanBubblePoolMesh) {
          const assets = this.getUnderwaterAssets();
          const pool = new THREE.InstancedMesh(assets.bubbleGeo, assets.bubbleMat, 48);
          pool.frustumCulled = false;
          this.overworldGroup.add(pool);
          this.oceanBubblePoolMesh = pool;
        }
        let bubbleIdx = 0;
        for (let si = 0; si < this.chunkBubbleStreams.length && bubbleIdx < 48; si++) {
          const st = this.chunkBubbleStreams[si];
          if (Math.hypot(this.player.x - st.x, this.player.z - st.z) > bubbleCullDist) continue;
          const span = Math.max(1.5, st.topY - st.floorY);
          for (let bi = 0; bi < 3 && bubbleIdx < 48; bi++) {
            const frac = ((nowSec * st.speed + st.phase + bi * 2.1) % span) / span;
            const by = st.floorY + frac * span;
            const wobbleX = Math.sin(nowSec * 3.1 + bi * 1.7 + st.phase) * 0.24;
            const wobbleZ = Math.cos(nowSec * 2.7 + bi * 2.3 + st.phase) * 0.24;
            this.oceanBubbleDummy.position.set(st.x + wobbleX, by, st.z + wobbleZ);
            this.oceanBubbleDummy.scale.setScalar(0.65 + (1 - frac) * 0.55);
            this.oceanBubbleDummy.updateMatrix();
            this.oceanBubblePoolMesh.setMatrixAt(bubbleIdx++, this.oceanBubbleDummy.matrix);
          }
        }
        this.oceanBubblePoolMesh.count = bubbleIdx;
        this.oceanBubblePoolMesh.visible = bubbleIdx > 0;
        if (bubbleIdx > 0) {
          this.oceanBubblePoolMesh.instanceMatrix.needsUpdate = true;
        }
      } else if (this.chunkBubbleStreams.length === 0 && this.oceanBubblePoolMesh) {
        this.oceanBubblePoolMesh.visible = false;
      }
      if (profiling) {
        this.perfPhaseFrameMs[4] += performance.now() - aquaWaterStartMs;
      }
    } else if (this.locationMode === 'cave' && this.activeCave) {
      activeRig.root.position.set(this.player.x, playerY, this.player.z);
      this.caveTorchLight.position.set(this.player.x, playerY + 2.35, this.player.z);
      this.caveTorchLight.intensity =
        3.1 + Math.sin(nowSec * 14) * 0.25 + Math.cos(nowSec * 9) * 0.14;

      this.activeCave.ores.forEach((ore) => {
        if (ore.cooldown > 0) {
          ore.cooldown -= dt;
          if (ore.cooldown <= 0) {
            ore.cooldown = 0;
            ore.hitsLeft = ore.maxHits;
            ore.mesh.scale.setScalar(1);
          }
        }
      });

      this.activeCave.gates.forEach((g, idx) => {
        g.visual.runeRing.rotation.z += dt * (1.2 + idx * 0.1);
        g.visual.vortex.rotation.z -= dt * 0.9;
      });

      for (const b of this.activeCave.beasts) {
        if (!b.alive) continue;
        const dPlayer = Math.hypot(this.player.x - b.x, this.player.z - b.z);
        if (b.hpSprite) {
          b.hpSprite.visible = dPlayer <= 20;
          if (b.hpSprite.visible) {
            updateEntityHpSprite(b.hpSprite, b.name, b.hp, b.maxHp, true);
          }
        }
        const beastMoving = dPlayer < 15 && dPlayer > 1.85;
        if (beastMoving) {
          const dx = (this.player.x - b.x) / dPlayer;
          const dz = (this.player.z - b.z) / dPlayer;
          const spd = b.kind === 'golem' ? 3.3 : b.kind === 'bat' ? 4.8 : 4.2;
          b.x += dx * spd * dt;
          b.z += dz * spd * dt;
          const resBeast = this.resolveCollisions(b.x, b.z, 0.52, this.caveColliders);
          b.x = resBeast.x;
          b.z = resBeast.z;
          const targetBeastYaw = Math.atan2(dx, dz);
          b.rig.rotation.y += wrapAngleDiff(targetBeastYaw, b.rig.rotation.y) * (1 - Math.exp(-8 * dt));
        }
        const beastAnim = b.rig.userData.anim as
          | {
              kind: string;
              baseBodyY: number;
              bodyPivot: THREE.Group;
              headPivot?: THREE.Group;
              arms?: THREE.Group[];
              legs?: THREE.Group[];
              wings?: THREE.Group[];
            }
          | undefined;
        if (beastAnim) {
          const phase = nowSec * (beastMoving ? (b.kind === 'golem' ? 5.2 : 10.5) : 2.2) + b.id;
          if (beastAnim.kind === 'bat' && beastAnim.wings) {
            const flap = Math.sin(nowSec * 13 + b.id) * 0.58;
            beastAnim.wings[0].rotation.z = flap;
            beastAnim.wings[1].rotation.z = -flap;
            beastAnim.bodyPivot.position.y = beastAnim.baseBodyY + Math.sin(nowSec * 9 + b.id) * 0.14;
            beastAnim.bodyPivot.rotation.x = beastMoving ? 0.2 : 0.04;
          } else if (beastAnim.kind === 'caveWolf' && beastAnim.legs) {
            const amp = beastMoving ? 0.58 : 0;
            beastAnim.legs[0].rotation.x = Math.sin(phase) * amp;
            beastAnim.legs[1].rotation.x = Math.sin(phase + Math.PI) * amp;
            beastAnim.legs[2].rotation.x = Math.sin(phase + Math.PI * 0.85) * amp;
            beastAnim.legs[3].rotation.x = Math.sin(phase + Math.PI * 1.85) * amp;
            beastAnim.bodyPivot.position.y = beastAnim.baseBodyY + (beastMoving ? Math.abs(Math.cos(phase)) * 0.05 : Math.sin(phase) * 0.015);
            beastAnim.bodyPivot.rotation.x = beastMoving ? 0.06 + Math.cos(phase) * 0.05 : 0;
            if (beastAnim.headPivot) {
              beastAnim.headPivot.rotation.y = beastMoving ? 0 : Math.sin(nowSec * 0.8 + b.id) * 0.22;
              beastAnim.headPivot.rotation.x = beastMoving ? Math.sin(phase + 0.4) * 0.06 : Math.sin(phase) * 0.03;
            }
          } else if (beastAnim.kind === 'crawler' && beastAnim.legs) {
            const amp = beastMoving ? 0.36 : 0.04;
            for (let li = 0; li < beastAnim.legs.length; li++) {
              const side = li < 3 ? -1 : 1;
              beastAnim.legs[li].rotation.y = Math.sin(phase + (li % 3) * 1.1 + (side > 0 ? Math.PI : 0)) * amp;
            }
            beastAnim.bodyPivot.position.y = beastAnim.baseBodyY + Math.sin(phase) * (beastMoving ? 0.03 : 0.015);
          } else if (beastAnim.kind === 'golem' && beastAnim.legs && beastAnim.arms) {
            const amp = beastMoving ? 0.44 : 0;
            beastAnim.legs[0].rotation.x = Math.sin(phase) * amp;
            beastAnim.legs[1].rotation.x = -Math.sin(phase) * amp;
            beastAnim.arms[0].rotation.x = -Math.sin(phase) * (beastMoving ? 0.52 : 0.04);
            beastAnim.arms[1].rotation.x = Math.sin(phase) * (beastMoving ? 0.52 : 0.04);
            beastAnim.bodyPivot.position.y = beastAnim.baseBodyY + (beastMoving ? Math.abs(Math.cos(phase)) * 0.07 : Math.sin(phase) * 0.02);
            if (beastAnim.headPivot) {
              beastAnim.headPivot.rotation.y = beastMoving ? 0 : Math.sin(nowSec * 0.6 + b.id) * 0.18;
            }
          }
        }
        if (dPlayer <= 2.1 && b.attackCd <= 0) {
          b.attackCd = b.kind === 'golem' ? 1.55 : 1.25;
          this.combatHoldTimer = COMBAT_HOLD_SECONDS;
          const rawDmg = b.kind === 'golem' ? 13 : b.kind === 'crawler' ? 10 : b.kind === 'caveWolf' ? 9 : 6;
          const hitRes = this.applyIncomingPlayerHit(rawDmg, bonuses.damageReduction, b.kind === 'golem', b.kind);
          if (hitRes.outcome === 'hit') {
            gameAudio.playBite();
          } else if (hitRes.staggerTarget) {
            b.hitFlash = 0.3;
            b.attackCd = 2.2;
          }
          if (this.state.hp <= 0) {
            this.state.hp = Math.round(this.state.maxHp * 0.8);
            this.exitCave();
            this.callbacks.onToast('Overwhelmed by Cave Beasts — escaped back to the surface!');
            return;
          }
        }
        if (b.attackCd > 0) b.attackCd -= dt;
        if (b.hitFlash > 0) {
          b.hitFlash = Math.max(0, b.hitFlash - dt);
        }
        const bob = !beastAnim && b.kind === 'bat' ? Math.sin(nowSec * 9 + b.id) * 0.18 : 0;
        b.rig.position.set(b.x, 0.02 + bob, b.z);
      }
    } else if (this.locationMode === 'dungeon' && this.activeDungeon) {
      activeRig.root.position.set(this.player.x, playerY, this.player.z);
      this.activeDungeon.visual.exitPortal.rotation.z += dt * 1.4;
      this.activeDungeon.visual.runeRing.rotation.z -= dt * 0.5;

      const dmgScale =
        this.activeDungeon.rank === 'god'
          ? 32
          : this.activeDungeon.rank === 'legendary'
            ? 22
            : this.activeDungeon.rank === 'epic'
              ? 15
              : this.activeDungeon.rank === 'rare'
                ? 11
                : 7;
      this.activeDungeon.monsters.forEach((m) => {
        if (!m.alive) return;
        const dPlayer = Math.hypot(this.player.x - m.x, this.player.z - m.z);
        const aggroDist = m.isBoss ? 18 : 14;
        if (dPlayer < aggroDist && dPlayer > (m.isBoss ? 2.4 : 1.8)) {
          const dx = (this.player.x - m.x) / dPlayer;
          const dz = (this.player.z - m.z) / dPlayer;
          const spd = m.isBoss ? 4.4 : 3.8;
          m.x += dx * spd * dt;
          m.z += dz * spd * dt;
          m.rig.root.rotation.y = Math.atan2(dx, dz);
          const mSwing = Math.sin(nowSec * 8 + m.id) * 0.45;
          m.rig.leftLeg.rotation.x = mSwing;
          m.rig.rightLeg.rotation.x = -mSwing;
        }
        if (dPlayer <= (m.isBoss ? 2.8 : 2.1) && m.attackCd <= 0) {
          m.attackCd = m.isBoss ? 1.3 : 1.5;
          const rawDmg = m.isBoss ? dmgScale + 6 : dmgScale;
          const hitRes = this.applyIncomingPlayerHit(rawDmg, bonuses.damageReduction, m.isBoss, m.name);
          if (hitRes.outcome === 'hit') {
            gameAudio.playSwordClash('clash');
          } else if (hitRes.staggerTarget) {
            m.hitFlash = 0.34;
            m.attackCd = m.isBoss ? 2.1 : 2.3;
          }
          if (this.state.hp <= 0) {
            this.state.hp = this.state.maxHp;
            this.exitDungeon();
            this.callbacks.onToast('Overwhelmed inside the Gate — pulled back out!');
            return;
          }
        }
        if (m.attackCd > 0) m.attackCd -= dt;
        if (m.hitFlash > 0) {
          m.hitFlash = Math.max(0, m.hitFlash - dt);
          m.rig.bodyGroup.rotation.x = -0.35;
        } else {
          m.rig.bodyGroup.rotation.x = 0;
        }
        m.rig.root.position.set(m.x, 0.02, m.z);
      });
    } else {
      activeRig.root.position.set(this.player.x, playerY, this.player.z);
    }

    // Step active danger-scaled taming trust decay & abandon distance
    if (this.activeTaming) {
      const t = this.activeTaming;
      const alive = t.fantasy ? t.fantasy.alive : Boolean(t.animal?.alive);
      const tx = t.fantasy ? t.fantasy.x : t.animal?.x ?? 0;
      const tz = t.fantasy ? t.fantasy.z : t.animal?.z ?? 0;
      const resist = (t.fantasy ? t.fantasy.aggroResistTimer ?? 0 : t.animal?.aggroResistTimer ?? 0) > 0;
      if (!alive || Math.hypot(this.player.x - tx, this.player.z - tz) > TAMING_ABANDON_DIST) {
        this.activeTaming = null;
      } else {
        t.trust = decayTamingTrust({
          kind: t.kind,
          currentTrust: t.trust,
          dt,
          aggroResistActive: resist,
        });
        if (t.trust <= 0) {
          this.activeTaming = null;
        }
      }
    }

    // Update Tamed Companions (distance-capped, honoring Follow / Stay / Attack / travel hold)
    if (this.tamedPets.length > 0 && this.locationMode !== 'interior') {
      this.tamedPets.forEach((pet, idx) => {
        if (pet.attackCd > 0) pet.attackCd -= dt;
        if ((pet.petHopTimer ?? 0) > 0) pet.petHopTimer = Math.max(0, (pet.petHopTimer ?? 0) - dt);

        const petRoot = pet.fantasyRig ? pet.fantasyRig.root : pet.rig?.root;
        if (!petRoot) return;
        if (pet.parkedForTravel) {
          petRoot.visible = Math.hypot(this.player.x - pet.x, this.player.z - pet.z) <= MAX_PET_AI_ACTIVE_DIST;
          return;
        }

        const cmd = pet.command ?? 'follow';
        const dFromPlayer = Math.hypot(this.player.x - pet.x, this.player.z - pet.z);
        if (cmd === 'stay' && dFromPlayer > MAX_PET_AI_ACTIVE_DIST) {
          petRoot.visible = false;
          return;
        }
        petRoot.visible = true;

        const anchor = resolvePetAnchor({
          command: cmd,
          idx,
          playerX: this.player.x,
          playerZ: this.player.z,
          playerYaw: this.player.yaw,
          guardX: pet.guardX,
          guardZ: pet.guardZ,
        });
        let targetX = anchor.x;
        let targetZ = anchor.z;
        let hostileFound = false;
        const petProfile = getTamingProfile(pet.kind);
        const petAtk = Math.round(
          petProfile.baseAttack * computePetBondAttackMultiplier(pet.bond ?? 20, pet.mood ?? 75),
        );

        if (this.locationMode === 'world') {
          const targetBandit = this.bandits.find(
            (b) => b.alive && Math.hypot(b.x - anchor.x, b.z - anchor.z) < anchor.engageRadius,
          );
          if (targetBandit) {
            hostileFound = true;
            targetX = targetBandit.x;
            targetZ = targetBandit.z;
            if (Math.hypot(targetX - pet.x, targetZ - pet.z) < 2.1 && pet.attackCd <= 0) {
              pet.attackCd = 1.3;
              targetBandit.hp -= petAtk;
              targetBandit.hitFlash = 0.16;
              gameAudio.playBite();
              if (targetBandit.hp <= 0) {
                targetBandit.alive = false;
                targetBandit.rig.root.visible = false;
                this.state.banditsDefeated += 1;
                this.state.coins += 12;
                this.state.itemCounts.signet += 1;
                this.callbacks.onToast(`${pet.name} defeated ${targetBandit.name}! (+12 Coins, +1 Signet, +24 XP)`);
                this.awardXp(24);
                this.recordBountyKillEvent({
                  kind: 'bandit_camp',
                  campId: targetBandit.campId,
                  enemyName: targetBandit.name,
                });
              }
            }
          } else {
            let targetBeast: RuntimeAnimal | undefined;
            for (let i = 0; i < this.worldAnimals.length; i++) {
              const a = this.worldAnimals[i];
              if (a.alive && a.aggro && Math.hypot(a.x - anchor.x, a.z - anchor.z) < anchor.engageRadius) {
                targetBeast = a;
                break;
              }
            }
            if (!targetBeast) {
              for (let i = 0; i < this.chunkAnimals.length; i++) {
                const a = this.chunkAnimals[i];
                if (a.alive && a.aggro && Math.hypot(a.x - anchor.x, a.z - anchor.z) < anchor.engageRadius) {
                  targetBeast = a;
                  break;
                }
              }
            }
            if (targetBeast) {
              hostileFound = true;
              targetX = targetBeast.x;
              targetZ = targetBeast.z;
              if (Math.hypot(targetX - pet.x, targetZ - pet.z) < 2.1 && pet.attackCd <= 0) {
                pet.attackCd = 1.3;
                targetBeast.hp -= petAtk;
                targetBeast.hitFlash = 0.16;
                gameAudio.playBite();
                if (targetBeast.hp <= 0) {
                  this.handleAnimalDefeated(targetBeast);
                }
              }
            }
          }
        } else if (this.locationMode === 'cave' && this.activeCave) {
          const cb = this.activeCave.beasts.find(
            (b) => b.alive && Math.hypot(b.x - anchor.x, b.z - anchor.z) < anchor.engageRadius,
          );
          if (cb) {
            hostileFound = true;
            targetX = cb.x;
            targetZ = cb.z;
            if (Math.hypot(targetX - pet.x, targetZ - pet.z) < 2.1 && pet.attackCd <= 0) {
              pet.attackCd = 1.3;
              cb.hp -= petAtk;
              cb.hitFlash = 0.16;
              gameAudio.playBite();
              if (cb.hp <= 0) {
                this.handleCaveBeastDefeated(cb);
              }
            }
          }
        } else if (this.locationMode === 'dungeon' && this.activeDungeon) {
          const dm = this.activeDungeon.monsters.find(
            (m) => m.alive && Math.hypot(m.x - anchor.x, m.z - anchor.z) < anchor.engageRadius + 1,
          );
          if (dm) {
            hostileFound = true;
            targetX = dm.x;
            targetZ = dm.z;
            if (Math.hypot(targetX - pet.x, targetZ - pet.z) < 2.2 && pet.attackCd <= 0) {
              pet.attackCd = 1.3;
              dm.hp -= petAtk + 1;
              dm.hitFlash = 0.16;
              gameAudio.playBite();
              if (dm.hp <= 0) {
                dm.alive = false;
                dm.rig.root.visible = false;
                this.state.coins += dm.isBoss ? 35 : 8;
                if (dm.isBoss && this.activeDungeon) {
                  this.activeDungeon.cleared = true;
                  this.activeDungeon.visual.chestGroup.visible = true;
                  this.callbacks.onToast(`${pet.name} helped slay ${dm.name}! Open the Reward Chest!`);
                  this.awardXp(120);
                  this.recordBountyKillEvent({ kind: 'dungeon_boss', isBoss: true, enemyName: dm.name });
                } else {
                  this.awardXp(30);
                  this.recordBountyKillEvent({ kind: 'dungeon_monster', enemyName: dm.name });
                }
              }
            }
          }
        }

        const dx = targetX - pet.x;
        const dz = targetZ - pet.z;
        const dist = Math.hypot(dx, dz);
        let petSwimming = false;
        const hopOffset = (pet.petHopTimer ?? 0) > 0 ? Math.sin((pet.petHopTimer! / 0.65) * Math.PI) * 0.42 : 0;
        if (this.locationMode === 'world') {
          let desiredPx = pet.x;
          let desiredPz = pet.z;
          if (dist > (hostileFound ? 1.5 : 0.45)) {
            const spd = dist > 9 ? 9.2 : 6.0;
            desiredPx += (dx / dist) * Math.min(dist, spd * dt);
            desiredPz += (dz / dist) * Math.min(dist, spd * dt);
          }
          const petWater = resolveLandActorWaterMovement({
            x: pet.x,
            z: pet.z,
            desiredX: desiredPx,
            desiredZ: desiredPz,
            seaLevel: WATER_LEVEL,
            bodyDraft: 0.48,
            sampleGroundY: this.sampleActorGroundY,
            isOnBridge: this.isAnyBridgeAt,
            timeSec: nowSec,
            phase: idx * 1.3,
          });
          petSwimming = petWater.inDeepWater;
          if (petWater.inDeepWater && dist > 4.5) {
            pet.x = desiredPx;
            pet.z = desiredPz;
            const targetYaw = Math.atan2(dx, dz);
            pet.yaw += wrapAngleDiff(targetYaw, pet.yaw) * (1 - Math.exp(-10 * dt));
            const gY = this.sampleWorldGroundY(pet.x, pet.z);
            const bob = Math.sin(nowSec * 4.2 + idx) * 0.08;
            petRoot.position.set(pet.x, Math.max(gY + 0.02, WATER_LEVEL - 0.48 + bob) + hopOffset, pet.z);
          } else {
            pet.x = petWater.x;
            pet.z = petWater.z;
            if (petWater.steeredYaw !== null) {
              pet.yaw += wrapAngleDiff(petWater.steeredYaw, pet.yaw) * (1 - Math.exp(-10 * dt));
            }
            petRoot.position.set(pet.x, petWater.y + hopOffset, pet.z);
          }
        } else {
          if (dist > (hostileFound ? 1.5 : 0.45)) {
            const spd = dist > 9 ? 9.2 : 6.0;
            pet.x += (dx / dist) * Math.min(dist, spd * dt);
            pet.z += (dz / dist) * Math.min(dist, spd * dt);
            const targetYaw = Math.atan2(dx, dz);
            pet.yaw += wrapAngleDiff(targetYaw, pet.yaw) * (1 - Math.exp(-10 * dt));
          }
          petRoot.position.set(pet.x, this.player.worldY + hopOffset, pet.z);
        }
        petRoot.rotation.y = pet.yaw;
        if (pet.rig) {
          const petPose = stepQuadrupedLocomotion({
            state: pet.animState,
            x: pet.x,
            z: pet.z,
            yaw: pet.yaw,
            dt,
            inDeepWater: petSwimming,
            grounded: true,
            aggro: hostileFound,
            walkCadenceScale: 1.12,
            gallopThreshold: 3.4,
            groundHeights:
              this.locationMode === 'world' && !petSwimming
                ? this.sampleGroundSlopeHeights(pet.x, pet.z, pet.yaw, pet.rig.halfExtent)
                : undefined,
          });
          applyAnimalPose(pet.rig, petPose, nowSec, idx * 1.3);
        } else if (pet.fantasyRig) {
          if (pet.fantasyRig.orbGroup) {
            pet.fantasyRig.orbGroup.rotation.y = nowSec * 1.9 + (pet.phase ?? 0);
          }
          const bob =
            pet.kind === 'mana_wisp'
              ? Math.sin(nowSec * 3.1 + (pet.phase ?? 0)) * 0.25
              : Math.sin(nowSec * 2.2 + (pet.phase ?? 0)) * 0.05;
          pet.fantasyRig.bodyPivot.position.y = bob;
        }
        if (pet.hpSprite) {
          pet.hpSprite.visible = Math.hypot(this.player.x - pet.x, this.player.z - pet.z) <= 20;
          if (pet.hpSprite.visible) {
            updateEntityHpSprite(pet.hpSprite, pet.name, pet.hp, pet.maxHp, false);
          }
        }
      });
    }

    const rawAiTotal = Math.max(0, (typeof performance !== 'undefined' ? performance.now() : 0) - aiStartMs - streamMs);
    aiMs = rawAiTotal;
    if (profiling && this.locationMode !== 'world') {
      this.perfPhaseFrameMs[3] += rawAiTotal;
    }

    activeRig.root.rotation.y = this.player.yaw;
    applyHumanoidPose(activeRig, playerPose);
    const hasBackSword = Boolean(this.getEquippedSwordItemId());
    const backSwordPose = computeBackSwordPose({
      gait: playerPose.gait,
      walkBlend: playerPose.walkBlend,
      sprintBlend: playerPose.sprintBlend,
      stridePhase: this.playerLocomotion.stridePhase,
      smoothSpeed: playerPose.smoothSpeed,
      turnBank: this.playerLocomotion.turnBank,
      torsoPitch: playerPose.torsoPitch,
      isDrawn: isSwordDrawnNow,
      isWorking: isWorkingTool,
      isSwimming: waterStep.inSwimWater,
      isMountedOrSeated: Boolean(
        this.state.mounted || activeCarriage || activeVessel,
      ),
      drawBlend: this.backSwordDrawBlend,
    });
    const backSocket = activeRig.swordBackSocket ?? activeRig.backWeaponMount;
    const backAnchor = activeRig.backWeaponAlign ?? backSocket;
    const handSocket = activeRig.swordHandSocket;
    if (backSocket) {
      backSocket.visible = hasBackSword;
      if (hasBackSword) {
        applyBackSwordPose(activeRig, backSwordPose);
      }
    }
    // Reparent the single live Moksh sword mesh between swordBackSocket and swordHandSocket
    if (this.mokshSwordMesh && activeRig === this.mokshRig) {
      const wantSocket: 'back' | 'hand' =
        hasBackSword && backSwordPose.visibleInHand && handSocket ? 'hand' : 'back';
      if (wantSocket !== this.mokshSwordSocket) {
        const targetParent = wantSocket === 'hand' ? handSocket : backAnchor;
        if (targetParent) {
          this.mokshSwordMesh.parent?.remove(this.mokshSwordMesh);
          targetParent.add(this.mokshSwordMesh);
          this.mokshSwordSocket = wantSocket;
        }
      }
      const expectedOwner = this.mokshSwordSocket === 'hand' ? handSocket : backAnchor;
      console.assert(
        this.mokshSwordMesh.parent === expectedOwner,
        `Sword socket owner mismatch: expected ${this.mokshSwordSocket} (${expectedOwner?.name}), got ${this.mokshSwordMesh.parent?.name}`,
      );
    }
    // Never hide non-sword tools (pickaxe/block/torch); hide hand socket only when stowed on back
    activeRig.rightHandMount.visible = !isSwordMainHand || backSwordPose.visibleInHand;
    const dodgeTilt = computeDodgeRollAngle(this.combatFeel);
    if (dodgeTilt > 0) {
      activeRig.bodyGroup.rotation.x += dodgeTilt;
    } else if (this.combatFeel.blockActive) {
      activeRig.bodyGroup.rotation.x += 0.14;
      activeRig.leftArm.rotation.x = -0.95;
      activeRig.leftElbowPivot.rotation.x = -0.85;
      activeRig.rightArmPivot.rotation.x = -0.78;
      activeRig.rightElbowPivot.rotation.x = -0.72;
    }

    if (this.cameraMode === 'fpp') {
      this.fppLeftArm.position.set(-0.34 + playerPose.fppBobX, -0.26 + playerPose.fppBobY, -0.5);
      this.fppRightArm.position.set(0.34 - playerPose.fppBobX, -0.26 - playerPose.fppBobY, -0.5);
      this.fppLeftArm.rotation.set(0.22 + offSwing * 0.68, 0.15, 0.08);
      this.fppRightArm.rotation.set(0.22 + atkSwing * 0.68, -0.15, -0.08);
    }

    const mobTarget = this.getHudTargetMobInfo() ? this.targetMobCache.worldPos : null;
    if (mobTarget && mobTarget.hostile && !this.uiPaused) {
      const mY = this.fastGroundY(mobTarget.x, mobTarget.z, 0.08);
      this.mobTargetRingMesh.visible = true;
      this.mobTargetRingMesh.position.set(mobTarget.x, mY, mobTarget.z);
      this.mobTargetRingMat.color.setHex(0xf43f5e);
      this.mobTargetRingMesh.rotation.z = nowSec * 0.9;
    } else {
      this.mobTargetRingMesh.visible = false;
    }

    if (!this.isSoftwareGl && !this.uiPaused) {
      // Snap shadow camera center on a 2.0m grid to curb shadow shimmer and reduce target updates
      const sx = Math.round(this.player.x * 0.5) * 2;
      const sy = Math.round(py * 0.5) * 2;
      const sz = Math.round(this.player.z * 0.5) * 2;
      if (sx !== this.lastSunX || sy !== this.lastSunY || sz !== this.lastSunZ) {
        this.lastSunX = sx;
        this.lastSunY = sy;
        this.lastSunZ = sz;
        this.sunLight.position.set(sx + 45, sy + 70, sz + 35);
        this.sunLight.target.position.set(sx, sy, sz);
        this.sunLight.target.updateMatrixWorld();
      }
    }

    // Smooth vertical ground tracking separately from physics playerY to absorb slope/voxel micro-steps
    if (!this.camFollowState.initialized || Math.abs(playerY - this.camFollowState.smoothedPlayerY) > 6) {
      this.camFollowState.smoothedPlayerY = playerY;
    } else {
      const yTrackLambda = this.player.grounded ? 11.5 : 18.0;
      this.camFollowState.smoothedPlayerY +=
        (playerY - this.camFollowState.smoothedPlayerY) * (1 - Math.exp(-yTrackLambda * Math.min(0.05, dt)));
    }
    const camBaseY = this.camFollowState.smoothedPlayerY;

    // Continuous FOV transition driven by smoothed sprintBlend & boat speed
    const activeVesselClass: VesselClass = activeVessel
      ? activeVessel.vesselClass ?? (activeVessel.kind === 'ship' ? 'sloop' : 'skiff')
      : 'skiff';
    const boatCam = activeVessel
      ? computeBoatCameraTarget(activeVesselClass, activeVessel.speed, this.activeSteerInput)
      : null;
    const baseFov = this.cameraMode === 'fpp' ? 68 : this.state.mounted && isMoving ? 60 : 54;
    const targetFov =
      baseFov + (boatCam ? boatCam.fovBoost : playerPose.sprintBlend * 5.2) + this.combatFeel.fovKick;
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7.5, dt);
      this.camera.updateProjectionMatrix();
    }
    const targetHorizonRoll = boatCam ? boatCam.horizonRoll : 0;
    this.cameraHorizonRoll = THREE.MathUtils.damp(this.cameraHorizonRoll, targetHorizonRoll, 6.5, dt);

    if (this.cameraMode === 'fpp') {
      const headBob = dampCameraBob(playerPose.fppBobY, playerPose.sprintBlend, this.state.mounted);
      const eyeY = camBaseY + (this.state.mounted ? 2.25 : 1.66) + headBob;
      const lookDist = 12;
      const rawLookX = this.player.x - Math.sin(this.camYaw) * Math.cos(this.fppPitch) * lookDist;
      const rawLookY = eyeY - Math.sin(this.fppPitch) * lookDist;
      const rawLookZ = this.player.z - Math.cos(this.camYaw) * Math.cos(this.fppPitch) * lookDist;
      stepSmoothedCameraFollow(
        this.camFollowState,
        this.player.x,
        eyeY,
        this.player.z,
        rawLookX,
        rawLookY,
        rawLookZ,
        dt,
        42,
        14,
        120,
        120,
      );
      _camDesired.set(this.camFollowState.posX, this.camFollowState.posY, this.camFollowState.posZ);
      _camLookAt.set(
        this.camFollowState.posX - Math.sin(this.camYaw) * Math.cos(this.fppPitch) * lookDist,
        this.camFollowState.posY - Math.sin(this.fppPitch) * lookDist,
        this.camFollowState.posZ - Math.cos(this.camYaw) * Math.cos(this.fppPitch) * lookDist,
      );
      this.camera.position.copy(_camDesired);
      this.camera.lookAt(_camLookAt);
      if (Math.abs(this.cameraHorizonRoll) > 0.0005) {
        this.camera.rotation.z += this.cameraHorizonRoll;
      }
    } else {
      const inTunnel = stance.ceilingY !== null;
      const camDist = inTunnel
        ? 4.6
        : this.locationMode === 'interior'
          ? 6.2
          : boatCam
            ? boatCam.camDist
            : activeCarriage
              ? 11.2
              : this.state.mounted
                ? 11.2
                : 8.6;
      const targetLookX = this.player.x;
      const targetLookY = camBaseY + (boatCam ? boatCam.lookHeight : 1.85);
      const targetLookZ = this.player.z;

      const rawCam = this.computeSafeTppCameraPos(
        targetLookX,
        targetLookY,
        targetLookZ,
        camDist,
        camBaseY,
      );
      const camX = rawCam.camX;
      const camY = activeVessel ? Math.max(rawCam.camY, WATER_LEVEL + 1.35) : rawCam.camY;
      const camZ = rawCam.camZ;

      // Smooth both camera position AND lookAt together so pitch/yaw never wobble against position lag
      stepSmoothedCameraFollow(
        this.camFollowState,
        camX,
        camY,
        camZ,
        targetLookX,
        targetLookY,
        targetLookZ,
        dt,
        11.5,
        8.5,
        14.0,
        10.0,
      );
      _camDesired.set(this.camFollowState.posX, this.camFollowState.posY, this.camFollowState.posZ);
      _camLookAt.set(this.camFollowState.lookX, this.camFollowState.lookY, this.camFollowState.lookZ);
      this.camera.position.copy(_camDesired);
      this.camera.lookAt(_camLookAt);
      if (Math.abs(this.cameraHorizonRoll) > 0.0005) {
        this.camera.rotation.z += this.cameraHorizonRoll;
      }
    }

    const prevCamUnderwater = this.isCameraUnderwater;
    if (this.locationMode === 'world') {
      const camDepth =
        this.isAnyBridgeAt(this.camera.position.x, this.camera.position.z) ||
        this.isPlayerUnderground()
          ? 0
          : getWaterDepthMeters(this.camera.position.x, this.camera.position.z, this.worldSeed);
      this.isCameraUnderwater = camDepth > 0.25 && this.camera.position.y < WATER_LEVEL - 0.05;
      if (this.isCameraUnderwater || prevCamUnderwater) {
        this.applyActiveWeatherToScene(dt, false);
      }
    } else {
      this.isCameraUnderwater = false;
    }

    const hlStartMs = typeof performance !== 'undefined' ? performance.now() : 0;
    this.updateBlockHighlight();
    meshMs += (typeof performance !== 'undefined' ? performance.now() : 0) - hlStartMs;

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= (this.isTouchDevice ? 0.25 : 0.18)) {
      const syncDt = this.hudSyncAccum;
      this.hudSyncAccum = 0;
      const hudStartMs = profiling ? performance.now() : 0;
      if (typeof document !== 'undefined') {
        document.body.dataset.gait = playerPose.gait;
        document.body.dataset.speed = playerPose.smoothSpeed.toFixed(2);
        document.body.dataset.x = this.player.x.toFixed(2);
        document.body.dataset.y = this.player.worldY.toFixed(2);
        document.body.dataset.z = this.player.z.toFixed(2);
        document.body.dataset.stamina = Math.round(this.sprintStamina.stamina).toString();
        document.body.dataset.swimming = String(waterStep.inSwimWater);
        document.body.dataset.dodgeActive = String(this.combatFeel.dodgeTimer > 0);
        document.body.dataset.blockActive = String(this.combatFeel.blockActive);
        document.body.dataset.combo = String(this.combatFeel.comboCount);
      }
      const hudBeforeAudioMs = profiling ? performance.now() : 0;
      if (profiling) this.perfPhaseFrameMs[6] += hudBeforeAudioMs - hudStartMs;
      this.updateDynamicAudio(syncDt);
      const audioEndMs = profiling ? performance.now() : 0;
      if (profiling) this.perfPhaseFrameMs[5] += audioEndMs - hudBeforeAudioMs;
      this.emitHud();
      this.minimapIdleAccum += syncDt;
      const moved =
        Math.abs(this.player.x - this.lastMinimapX) >= 0.35 ||
        Math.abs(this.player.z - this.lastMinimapZ) >= 0.35 ||
        Math.abs(this.player.yaw - this.lastMinimapYaw) >= 0.08 ||
        this.locationMode !== this.lastMinimapLoc ||
        this.minimapZoomIndex !== this.lastMinimapZoom;
      if (moved || this.minimapIdleAccum >= 1.0) {
        this.lastMinimapX = this.player.x;
        this.lastMinimapZ = this.player.z;
        this.lastMinimapYaw = this.player.yaw;
        this.lastMinimapLoc = this.locationMode;
        this.lastMinimapZoom = this.minimapZoomIndex;
        this.minimapIdleAccum = 0;
        this.drawMinimap();
      }
      if (profiling) this.perfPhaseFrameMs[6] += performance.now() - audioEndMs;
    }

    this.saveAccum += dt;
    if (this.saveAccum >= 8) {
      this.saveAccum = 0;
      this.saveProgress(false);
    }

    const renderStartMs = typeof performance !== 'undefined' ? performance.now() : 0;
    this.renderWithOriginAndShake();
    renderMs = (typeof performance !== 'undefined' ? performance.now() : 0) - renderStartMs;

    if (profiling && (typeof document === 'undefined' || !document.hidden)) {
      const nowPerfMs = performance.now();
      if (this.perfWindowStartMs === 0) this.perfWindowStartMs = nowPerfMs;
      const frameWallMs = nowPerfMs - frameStartMs;
      const pacedMs = Math.min(5000, Math.max(frameWallMs, rawDeltaSec * 1000));
      this.perfFrames++;
      if (pacedMs > this.perfWorstFrameMs) this.perfWorstFrameMs = pacedMs;
      this.perfRenderSumMs += renderMs;
      if (renderMs > this.perfRenderMaxMs) this.perfRenderMaxMs = renderMs;
      for (let pi = 0; pi < 7; pi++) {
        const pm = this.perfPhaseFrameMs[pi];
        this.perfPhaseSumMs[pi] += pm;
        if (pm > this.perfPhaseMaxMs[pi]) this.perfPhaseMaxMs[pi] = pm;
      }
      const winElapsedMs = nowPerfMs - this.perfWindowStartMs;
      if (winElapsedMs >= 1000 && this.perfFrames > 0) {
        const invF = 1 / this.perfFrames;
        const ranked: Array<{ name: string; avgMs: number; maxMs: number }> = [];
        for (let pi = 0; pi < 7; pi++) {
          ranked.push({
            name: this.perfPhaseNames[pi],
            avgMs: Math.round(this.perfPhaseSumMs[pi] * invF * 100) / 100,
            maxMs: Math.round(this.perfPhaseMaxMs[pi] * 10) / 10,
          });
        }
        ranked.sort((a, b) => b.avgMs - a.avgMs || b.maxMs - a.maxMs);
        const top3 = ranked.slice(0, 3);
        const fps = Math.max(1, Math.round((this.perfFrames * 1000) / winElapsedMs));
        const renderAvgMs = Math.round(this.perfRenderSumMs * invF * 100) / 100;
        const renderMaxMs = Math.round(this.perfRenderMaxMs * 10) / 10;
        const worstFrameMs = Math.round(this.perfWorstFrameMs * 10) / 10;
        this.perfReport = {
          fps,
          frameMs: Math.round(this.smoothFrameMs * 10) / 10,
          worstFrameMs,
          drawCalls: this.renderer.info.render.calls,
          triangles: this.renderer.info.render.triangles,
          geometries: this.renderer.info.memory.geometries,
          textures: this.renderer.info.memory.textures,
          renderAvgMs,
          renderMaxMs,
          topPhases: top3,
          chunkQueue: this.chunkStageQueue.length + this.chunkUnloadQueue.length,
          loadedChunks: this.loadedChunks.size,
          particles: this.visualFx.getActiveCounts().particles,
        };
        const phaseText = top3.map((p) => `${p.name} ${p.avgMs}/${p.maxMs}ms`).join(' | ');
        console.info(
          `[Perf 1s] ${fps} FPS | worst ${worstFrameMs}ms | calls ${this.perfReport.drawCalls} | tris ${this.perfReport.triangles} | geo ${this.perfReport.geometries} | tex ${this.perfReport.textures} | render ${renderAvgMs}/${renderMaxMs}ms | top: ${phaseText} | Q:${this.perfReport.chunkQueue} C:${this.perfReport.loadedChunks} FX:${this.perfReport.particles}`,
        );
        this.perfWindowStartMs = nowPerfMs;
        this.perfFrames = 0;
        this.perfWorstFrameMs = 0;
        this.perfRenderSumMs = 0;
        this.perfRenderMaxMs = 0;
        this.perfPhaseSumMs.fill(0);
        this.perfPhaseMaxMs.fill(0);
        this.emitHud();
      }
    }

    if (
      !this.uiPaused &&
      typeof performance !== 'undefined' &&
      (typeof document === 'undefined' || !document.hidden)
    ) {
      const frameEndMs = performance.now();
      const totalFrameMs = frameEndMs - frameStartMs;
      if (totalFrameMs > 80 && frameEndMs - this.lastGlitchWarnMs > 3000) {
        this.lastGlitchWarnMs = frameEndMs;
        let topPhase: 'terrain' | 'mesh' | 'AI' | 'render' = 'render';
        let topMs = renderMs;
        if (terrainMs > topMs) {
          topPhase = 'terrain';
          topMs = terrainMs;
        }
        if (meshMs > topMs) {
          topPhase = 'mesh';
          topMs = meshMs;
        }
        if (aiMs > topMs) {
          topPhase = 'AI';
          topMs = aiMs;
        }
        console.warn(`[GlitchGuard] ${Math.round(totalFrameMs)}ms frame (phase: ${topPhase} ${Math.round(topMs)}ms)`);
      }
    }

    if (this.isSoftwareGl) {
      this.scheduleAfterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private scheduleAfterDraw(cb: () => void): void {
    if (!this.renderer) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 32);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed || this.contextLost) return;
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 4);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 32);
      }
    };
    this.frameId = window.setTimeout(poll, 4);
  }

  private static readonly MOVE_CODES = new Set([
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
  ]);

  private handleKeyDown = (e: KeyboardEvent): void => {
    gameAudio.unlockFromGesture();
    if (e.metaKey || e.altKey) {
      this.clearInputs();
      return;
    }

    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
      this.clearInputs();
      return;
    }

    if (e.code === 'ControlLeft' || e.code === 'ControlRight') {
      if (!this.uiPaused) {
        this.ctrlHeld = true;
        if (!e.repeat && !this.wasSwimming) {
          this.triggerDodgeRoll();
        }
      }
      return;
    }

    if (e.ctrlKey) {
      const kLower = e.key.toLowerCase();
      if (kLower === 'r' || kLower === 't' || kLower === 'n' || kLower === 'p') {
        this.clearInputs();
        return;
      }
      if (!this.uiPaused) this.ctrlHeld = true;
    }

    if (this.uiPaused) {
      return;
    }

    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.shiftKey) {
      if (!e.repeat && (e.code === 'ShiftLeft' || e.code === 'ShiftRight')) {
        const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (this.combatFeel.lastShiftTapMs > 0 && nowMs - this.combatFeel.lastShiftTapMs <= 260) {
          this.triggerDodgeRoll();
          this.combatFeel.lastShiftTapMs = 0;
        } else {
          this.combatFeel.lastShiftTapMs = nowMs;
        }
      }
      this.shiftHeld = true;
    }

    if (NorthWallEngine.MOVE_CODES.has(e.code)) {
      if (e.code.startsWith('Arrow')) {
        e.preventDefault();
      }
      this.moveCodes.add(e.code);
    }

    const k = e.key.toLowerCase();
    this.keys[k] = true;

    if (e.code === 'KeyN' || k === 'n') {
      this.blockKeyHeld = true;
      setBlockState(this.combatFeel, true);
      return;
    }

    if (e.repeat) return;
    if (e.code >= 'Digit1' && e.code <= 'Digit9') {
      const idx = Number(e.code.slice(5)) - 1;
      this.selectHotbarSlot(idx);
      return;
    }
    if (e.code === 'KeyE' || k === 'e') this.triggerInteract();
    else if (e.code === 'Space' || k === ' ') {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === 'KeyX' || k === 'x' || e.code === 'Enter') {
      this.triggerAttack();
    } else if (e.code === 'KeyT' || k === 't') {
      this.triggerOffHand();
    } else if (e.code === 'KeyY' || k === 'y') {
      this.triggerBothHands();
    } else if (e.code === 'KeyZ' || k === 'z') {
      this.swapHands();
    } else if (e.code === 'KeyG' || k === 'g') {
      this.triggerMine();
    } else if (e.code === 'KeyP' || k === 'p' || e.code === 'Backspace' || e.code === 'Delete') {
      if (e.code === 'Backspace' || e.code === 'Delete') e.preventDefault();
      this.removeTargetedPlacedBlock();
    } else if (e.code === 'KeyU' || k === 'u') {
      this.castActiveSkill();
    } else if (e.code === 'KeyJ' || k === 'j') {
      this.triggerDodgeRoll();
    } else if (e.code === 'KeyH' || k === 'h') this.toggleHorse();
    else if (e.code === 'KeyQ' || k === 'q') {
      if (!this.isHeadUnderwater) this.useTonic();
    } else if (e.code === 'KeyR' || k === 'r') this.eatFood();
    else if (e.code === 'KeyB' || k === 'b') this.placeSelectedBuild();
    else if (e.code === 'F5') {
      e.preventDefault();
      this.toggleCameraMode();
    } else if (e.code === 'KeyF' || k === 'f') this.toggleCameraMode();
    else if (e.code === 'KeyL' || k === 'l') this.toggleFreeLook360();
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.moveCodes.delete(e.code);
    this.keys[e.key.toLowerCase()] = false;
    if (e.code === 'KeyN' || e.key.toLowerCase() === 'n') {
      this.blockKeyHeld = false;
      setBlockState(this.combatFeel, this.blockMouseHeld);
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || !e.shiftKey) {
      this.shiftHeld = false;
    }
    if (e.code === 'ControlLeft' || e.code === 'ControlRight' || !e.ctrlKey) {
      this.ctrlHeld = false;
    }
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
    gameAudio.setMusicPaused(this.uiPaused || document.hidden);
  };

  private handleCanvasContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.uiPaused) return;
    e.preventDefault();
    this.cycleHotbarSlot(e.deltaY > 0 ? 1 : -1);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    gameAudio.unlockFromGesture();
    const dom = this.renderer?.domElement;
    const isLocked = Boolean(dom && document.pointerLockElement === dom);
    if (dom && !isLocked && e.target !== dom) {
      return;
    }
    if (isLocked || this.freeLook360) {
      if (!this.uiPaused) {
        if (e.button === 0) {
          this.mouseHoldAttack = true;
          this.mouseHoldTimer = 0;
          this.triggerAttack();
        } else if (e.button === 2) {
          if (e.shiftKey && this.lastTargetBlockInfo?.isPlaced) {
            this.removeTargetedPlacedBlock();
          } else if (isPlaceableBlockItem(this.getMainHandItem()) || isPlaceableBlockItem(this.state.offHandItem)) {
            this.triggerPlace();
          } else {
            this.blockMouseHeld = true;
            setBlockState(this.combatFeel, true);
            this.triggerOffHand();
          }
        }
      }
      return;
    }
    if (e.button === 0 || e.button === 1 || e.button === 2) {
      this.isDraggingMouse = true;
      this.prevMouse.x = e.clientX;
      this.prevMouse.y = e.clientY;
      this.mouseDownPos.x = e.clientX;
      this.mouseDownPos.y = e.clientY;
      this.mouseMovedDist = 0;
      if (e.button === 0 && !this.uiPaused) {
        this.mouseHoldAttack = true;
        this.mouseHoldTimer = 0;
      }
    }
  };

  private applyCameraRotationDelta(dx: number, dy: number): void {
    this.camYaw -= dx * 0.0068;
    if (Math.abs(dx) > 0.25) this.manualCameraHoldTimer = 1.2;
    if (this.cameraMode === 'fpp') {
      this.fppPitch = Math.max(-1.48, Math.min(1.48, this.fppPitch + dy * 0.0055));
    } else {
      this.camPitch = Math.max(-0.35, Math.min(1.38, this.camPitch + dy * 0.0055));
    }
  }

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.uiPaused) return;
    const dom = this.renderer?.domElement;
    const isLocked = Boolean(dom && document.pointerLockElement === dom);

    if (isLocked) {
      this.applyCameraRotationDelta(e.movementX || 0, e.movementY || 0);
      return;
    }

    if (this.freeLook360) {
      let dx = e.movementX || 0;
      let dy = e.movementY || 0;
      if (dx === 0 && dy === 0) {
        if (this.hasPrevFreeMouse) {
          dx = e.clientX - this.prevMouse.x;
          dy = e.clientY - this.prevMouse.y;
        }
      }
      this.prevMouse = { x: e.clientX, y: e.clientY };
      this.hasPrevFreeMouse = true;
      if (Math.abs(dx) < 160 && Math.abs(dy) < 160) {
        this.applyCameraRotationDelta(dx, dy);
      }
      return;
    }

    if (!this.isDraggingMouse) return;
    const rawDx = e.clientX - this.prevMouse.x;
    const rawDy = e.clientY - this.prevMouse.y;
    const mapped = mapScreenDeltaToLocal(rawDx, rawDy, this.rotatedLandscape);
    this.mouseMovedDist += Math.hypot(mapped.dx, mapped.dy);
    if (this.mouseMovedDist > 5) {
      this.mouseHoldAttack = false;
      this.mouseHoldTimer = 0;
    }
    this.prevMouse = { x: e.clientX, y: e.clientY };
    if (Math.abs(mapped.dx) < 160 && Math.abs(mapped.dy) < 160) {
      this.applyCameraRotationDelta(mapped.dx, mapped.dy);
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    const dom = this.renderer?.domElement;
    const isLocked = Boolean(dom && document.pointerLockElement === dom);
    if (e.button === 0) {
      this.mouseHoldAttack = false;
      this.mouseHoldTimer = 0;
    } else if (e.button === 2) {
      this.blockMouseHeld = false;
      setBlockState(this.combatFeel, this.blockKeyHeld);
    }
    if (isLocked || this.freeLook360) {
      this.isDraggingMouse = false;
      return;
    }
    const releasedOnCanvas = !dom || e.target === dom;
    const isShortClick =
      releasedOnCanvas &&
      this.isDraggingMouse &&
      this.mouseMovedDist < 5 &&
      Math.hypot(e.clientX - this.mouseDownPos.x, e.clientY - this.mouseDownPos.y) < 5 &&
      !this.uiPaused;
    if (isShortClick) {
      if (e.button === 0) this.triggerAttack();
      else if (e.button === 2) {
        if (e.shiftKey && this.lastTargetBlockInfo?.isPlaced) {
          this.removeTargetedPlacedBlock();
        } else if (isPlaceableBlockItem(this.getMainHandItem()) || isPlaceableBlockItem(this.state.offHandItem)) {
          this.triggerPlace();
        } else {
          this.triggerOffHand();
        }
      }
    }
    this.isDraggingMouse = false;
    this.mouseMovedDist = 0;
  };

  private handlePointerLockChange = (): void => {
    const dom = this.renderer?.domElement;
    const isLocked = Boolean(dom && document.pointerLockElement === dom);
    this.hasPrevFreeMouse = false;
    if (!isLocked && this.freeLook360) {
      // Allow Esc key to cleanly exit Pointer Lock & 360° Free-Look together when lock was previously active
      this.freeLook360 = false;
      if (dom) dom.style.cursor = '';
      this.emitHud();
    }
  };

  private handleTouchStart = (e: TouchEvent): void => {
    gameAudio.unlockFromGesture();
    if (this.uiPaused) return;
    const dom = this.renderer?.domElement;
    if (dom && e.target !== dom) return;
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        'button, [role="button"], a, input, select, textarea, [data-joystick-zone], [data-touch-controls], .hud-panel',
      )
    ) {
      return;
    }
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (this.swipeTouchId !== null) break;
      this.swipeTouchId = t.identifier;
      this.lastSwipePos = { x: t.clientX, y: t.clientY };
      this.touchLookVel.x = 0;
      this.touchLookVel.y = 0;
      break;
    }
  };

  private handleTouchMove = (e: TouchEvent): void => {
    if (this.uiPaused || this.swipeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier !== this.swipeTouchId) continue;
      const rawDx = t.clientX - this.lastSwipePos.x;
      const rawDy = t.clientY - this.lastSwipePos.y;
      const mapped = mapScreenDeltaToLocal(rawDx, rawDy, this.rotatedLandscape);
      const dx = Math.max(-48, Math.min(48, mapped.dx));
      const dy = Math.max(-48, Math.min(48, mapped.dy));
      this.lastSwipePos = { x: t.clientX, y: t.clientY };
      this.camYaw -= dx * 0.008;
      if (Math.abs(dx) > 0.25) this.manualCameraHoldTimer = 1.2;
      if (this.cameraMode === 'fpp') {
        this.fppPitch = Math.max(-1.48, Math.min(1.48, this.fppPitch + dy * 0.0055));
      } else {
        this.camPitch = Math.max(-0.22, Math.min(1.38, this.camPitch + dy * 0.0055));
      }
      this.touchLookVel.x = Math.max(-360, Math.min(360, dx * 10));
      this.touchLookVel.y = Math.max(-360, Math.min(360, dy * 10));
    }
  };

  private handleTouchEnd = (e: TouchEvent): void => {
    let matched = false;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.swipeTouchId) {
        matched = true;
        break;
      }
    }
    if (matched || e.touches.length === 0) {
      this.swipeTouchId = null;
      if (e.type === 'touchcancel') {
        this.touchLookVel.x = 0;
        this.touchLookVel.y = 0;
      }
    }
  };

  private handleResize = (): void => {
    if (!this.renderer) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.isTouchDevice ? 1.0 : 1.25),
    );
    this.renderer.setSize(w, h);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.callbacks.onWebGlStatus(false, 'Graphics context paused — waiting to restore.');
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.callbacks.onWebGlStatus(true);
    this.tick();
  };

  private bindEvents(): void {
    if (this.eventsBound) return;
    this.eventsBound = true;
    const dom = this.renderer?.domElement;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.clearInputs);
    window.addEventListener('pointercancel', this.clearInputs);
    window.addEventListener('contextmenu', this.clearInputs);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('resize', this.handleResize);
    if (dom) {
      dom.addEventListener('mousedown', this.handleMouseDown);
      dom.addEventListener('contextmenu', this.handleCanvasContextMenu);
      dom.addEventListener('wheel', this.handleWheel, { passive: false });
      dom.addEventListener('touchstart', this.handleTouchStart, { passive: true });
      dom.addEventListener('touchmove', this.handleTouchMove, { passive: true });
      dom.addEventListener('touchend', this.handleTouchEnd);
      dom.addEventListener('touchcancel', this.handleTouchEnd);
    }
  }

  private saveProgress(force = true): void {
    try {
      const saveX = this.locationMode === 'world' ? this.player.x : this.returnWorldPos.x;
      const saveZ = this.locationMode === 'world' ? this.player.z : this.returnWorldPos.z;
      const bountySig = `${this.state.bountyBoard.dayNumber}:${this.state.bountyBoard.totalClaimed}:${this.state.bountyBoard.contracts.map((ct) => `${ct.status[0]}${ct.progress}`).join(',')}`;
      const sig = `${this.state.hero}|${Math.round(saveX * 2)},${Math.round(saveZ * 2)}|${Math.round(this.state.hp)}|${Math.round(this.state.hunger)}|${this.state.level}|${this.state.xp}|${this.state.coins}|${this.worldMutationsCount}|${this.placedBuilds.length}|${this.tamedPets.length}|${this.state.atmoIndex}|${this.state.selectedHotbarIndex}|${this.state.offHandItem}|${this.state.banditsDefeated}|${this.state.dungeonsCleared}|${this.state.oresMined}|${bountySig}`;
      if (!force && sig === this.lastSaveSignature) {
        return;
      }
      this.lastSaveSignature = sig;
      const payload: PersistedProgress = {
        hero: this.state.hero,
        hp: Math.round(this.state.hp),
        maxHp: this.state.maxHp,
        hunger: Math.round(this.state.hunger),
        level: this.state.level,
        xp: this.state.xp,
        skillPoints: this.state.skillPoints,
        skillRanks: { ...this.state.skillRanks },
        skillAwakenings: { ...this.state.skillAwakenings },
        hiddenSkillUnlocked: this.state.hiddenSkillUnlocked,
        startingSkillId: this.state.startingSkillId,
        selectedActiveSkillId: this.state.selectedActiveSkillId,
        hardWorkProgress: this.state.hardWorkProgress,
        hardWorkSkillsEarned: this.state.hardWorkSkillsEarned,
        foundSkillBookIds: [...this.state.foundSkillBookIds],
        skillBooksLootedCount: this.state.skillBooksLootedCount,
        claimedMilestoneLevels: [...this.state.claimedMilestoneLevels],
        pendingMilestoneOffers: [...this.state.pendingMilestoneOffers],
        coins: this.state.coins,
        tonics: this.state.itemCounts.tonic,
        candies: this.state.itemCounts.candy,
        berries: this.state.itemCounts.berry,
        wheatHarvested: this.state.itemCounts.wheat,
        signets: this.state.itemCounts.signet,
        banditsDefeated: this.state.banditsDefeated,
        dungeonsCleared: this.state.dungeonsCleared,
        oresMined: this.state.oresMined,
        equippedWeapon: this.state.equippedWeapon,
        equippedPickaxe: this.state.equippedPickaxe,
        carriageInspected: this.state.carriageInspected,
        girlFound: this.state.girlFound,
        atmoIndex: this.state.atmoIndex,
        worldTimeSec: Math.round(this.state.worldTimeSec * 10) / 10,
        playerX: Math.round(saveX * 10) / 10,
        playerZ: Math.round(saveZ * 10) / 10,
        worldSeed: this.worldSeed,
        questDoneIds: this.state.quests.filter((q) => q.done).map((q) => q.id),
        npcTrust: Object.fromEntries(this.npcs.map((n) => [n.id, { trust: n.trust, fear: n.fear }])),
        itemCounts: { ...this.state.itemCounts },
        unlockedBooks: [...this.state.unlockedBooks],
        discoveredRecipes: [...this.state.discoveredRecipes],
        placedBuilds: [...this.placedBuilds],
        removedBlocks: Array.from(this.removedBlocks),
        placedBlocks: Object.fromEntries(this.placedBlocks.entries()),
        hotbarSlots: [...this.state.hotbarSlots],
        selectedHotbarIndex: this.state.selectedHotbarIndex,
        offHandItem: this.state.offHandItem,
        tamedPets: this.tamedPets.map(({ id, kind, name, hp, maxHp, dangerTier, bond, mood, stamina, command, guardX, guardZ }) => ({
          id,
          kind,
          name,
          hp,
          maxHp,
          dangerTier,
          bond,
          mood,
          stamina,
          command,
          guardX,
          guardZ,
        })),
        bountyBoard: {
          dayNumber: this.state.bountyBoard.dayNumber,
          totalClaimed: this.state.bountyBoard.totalClaimed,
          contracts: this.state.bountyBoard.contracts.map((ct) => ({ ...ct })),
        },
        unlockedWaystones: Array.from(this.unlockedWaystones),
        discoveredRegions: Array.from(this.discoveredRegions),
        activeWaypoint: this.activeWaypoint ? { ...this.activeWaypoint } : null,
        mapStamps: this.mapStamps.map((s) => ({ ...s })),
        ownedBoats: [...this.ownedBoats],
        activeCraftedBoatTier: this.activeCraftedBoatTier,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }

  private loadProgress(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        this.worldSeed = randomizeWorldSeed();
        this.state.bountyBoard = createDefaultBountyBoardState(1, this.worldSeed);
        return;
      }
      const data = JSON.parse(raw) as Partial<PersistedProgress>;
      if (typeof data.worldSeed === 'number' && Number.isFinite(data.worldSeed) && data.worldSeed > 0) {
        this.worldSeed = setWorldSeed(data.worldSeed);
      } else {
        this.worldSeed = randomizeWorldSeed();
      }
      this.state.hero = normalizeHeroId(data.hero);
      if (typeof data.level === 'number' && Number.isFinite(data.level)) {
        this.state.level = Math.max(1, Math.floor(data.level));
      }
      if (typeof data.xp === 'number' && Number.isFinite(data.xp)) {
        this.state.xp = Math.max(0, Math.floor(data.xp));
      }
      if (typeof data.skillPoints === 'number' && Number.isFinite(data.skillPoints)) {
        this.state.skillPoints = Math.max(0, Math.floor(data.skillPoints));
      }
      if (data.skillRanks && typeof data.skillRanks === 'object') {
        const sanitizedRanks: Partial<Record<SkillId, number>> = {};
        for (const [k, v] of Object.entries(data.skillRanks)) {
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
            sanitizedRanks[k as SkillId] = Math.max(0, Math.min(5, Math.floor(v)));
          }
        }
        this.state.skillRanks = sanitizedRanks;
      }
      if (data.skillAwakenings && typeof data.skillAwakenings === 'object') {
        const sanitizedAwakenings: Partial<Record<SkillId, number>> = {};
        for (const [k, v] of Object.entries(data.skillAwakenings)) {
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
            sanitizedAwakenings[k as SkillId] = Math.max(0, Math.min(MAX_SKILL_AWAKENING, Math.floor(v)));
          }
        }
        this.state.skillAwakenings = sanitizedAwakenings;
      }
      if (typeof data.hiddenSkillUnlocked === 'boolean') {
        this.state.hiddenSkillUnlocked = data.hiddenSkillUnlocked;
      }
      if (typeof data.startingSkillId === 'string') {
        this.state.startingSkillId = data.startingSkillId as SkillId;
      }
      if (typeof data.selectedActiveSkillId === 'string') {
        this.state.selectedActiveSkillId = data.selectedActiveSkillId as SkillId;
      }
      if (typeof data.hardWorkProgress === 'number' && Number.isFinite(data.hardWorkProgress)) {
        this.state.hardWorkProgress = Math.max(0, Math.floor(data.hardWorkProgress));
      }
      if (typeof data.hardWorkSkillsEarned === 'number' && Number.isFinite(data.hardWorkSkillsEarned)) {
        this.state.hardWorkSkillsEarned = Math.max(0, Math.floor(data.hardWorkSkillsEarned));
      }
      if (Array.isArray(data.foundSkillBookIds)) {
        this.state.foundSkillBookIds = data.foundSkillBookIds.filter((id): id is string => typeof id === 'string');
      }
      if (typeof data.skillBooksLootedCount === 'number' && Number.isFinite(data.skillBooksLootedCount)) {
        this.state.skillBooksLootedCount = Math.max(0, Math.floor(data.skillBooksLootedCount));
      }
      if (Array.isArray(data.claimedMilestoneLevels)) {
        this.state.claimedMilestoneLevels = data.claimedMilestoneLevels.filter(
          (n): n is number => typeof n === 'number' && Number.isFinite(n),
        );
      }
      if (Array.isArray(data.pendingMilestoneOffers)) {
        this.state.pendingMilestoneOffers = data.pendingMilestoneOffers;
      }
      this.ensureMilestoneOffersQueued();
      if (typeof data.coins === 'number') this.state.coins = data.coins;
      if (typeof data.banditsDefeated === 'number') this.state.banditsDefeated = data.banditsDefeated;
      if (typeof data.dungeonsCleared === 'number') this.state.dungeonsCleared = data.dungeonsCleared;
      if (typeof data.oresMined === 'number') this.state.oresMined = data.oresMined;
      if (
        data.equippedWeapon === 'default' ||
        data.equippedWeapon === 'ironGreatsword' ||
        data.equippedWeapon === 'runeblade' ||
        data.equippedWeapon === 'dragonblade'
      ) {
        this.state.equippedWeapon = data.equippedWeapon;
      }
      if (
        data.equippedPickaxe === 'starterPickaxe' ||
        data.equippedPickaxe === 'ironPickaxe' ||
        data.equippedPickaxe === 'mythrilPickaxe'
      ) {
        this.state.equippedPickaxe = data.equippedPickaxe;
      }
      if (typeof data.carriageInspected === 'boolean') this.state.carriageInspected = data.carriageInspected;
      if (typeof data.girlFound === 'boolean') this.state.girlFound = data.girlFound;
      if (typeof data.atmoIndex === 'number') {
        this.state.atmoIndex = data.atmoIndex % ATMO_PRESETS.length;
        this.applyAtmosphere(this.state.atmoIndex);
      }
      if (typeof data.worldTimeSec === 'number' && Number.isFinite(data.worldTimeSec) && data.worldTimeSec >= 0) {
        this.state.worldTimeSec = data.worldTimeSec;
      }
      if (typeof data.playerX === 'number') this.player.x = data.playerX;
      if (typeof data.playerZ === 'number') this.player.z = data.playerZ;
      if (Array.isArray(data.questDoneIds)) {
        const doneSet = new Set(data.questDoneIds);
        this.state.quests.forEach((q) => {
          if (doneSet.has(q.id)) q.done = true;
        });
      }
      if (data.npcTrust && typeof data.npcTrust === 'object') {
        this.savedNpcTrust = data.npcTrust;
      }
      if (data.itemCounts && typeof data.itemCounts === 'object') {
        this.state.itemCounts = { ...makeDefaultItemCounts(), ...data.itemCounts };
      }
      if (Array.isArray(data.unlockedBooks)) {
        this.state.unlockedBooks = Array.from(new Set(['woodcraft', ...data.unlockedBooks]));
      }
      if (Array.isArray(data.discoveredRecipes)) {
        this.state.discoveredRecipes = normalizeDiscoveredRecipes(data.discoveredRecipes);
      } else {
        this.state.discoveredRecipes = [...DEFAULT_DISCOVERED_RECIPES];
      }
      if (Array.isArray(data.placedBuilds)) {
        this.placedBuilds = data.placedBuilds;
      }
      this.ownedBoats = normalizeOwnedBoatTiers(data.ownedBoats);
      if (
        typeof data.activeCraftedBoatTier === 'string' &&
        BOAT_CRAFT_TIERS.some((t) => t.id === data.activeCraftedBoatTier) &&
        this.ownedBoats.includes(data.activeCraftedBoatTier as BoatTierId)
      ) {
        this.activeCraftedBoatTier = data.activeCraftedBoatTier as BoatTierId;
      } else {
        this.activeCraftedBoatTier = this.ownedBoats[this.ownedBoats.length - 1] ?? 'raft_skiff';
      }

      this.removedBlocks.clear();
      this.placedBlocks.clear();
      if (Array.isArray(data.removedBlocks)) {
        for (const k of data.removedBlocks) {
          if (typeof k === 'string') this.removedBlocks.add(k);
        }
      } else if (data.minedBlocks && typeof data.minedBlocks === 'object') {
        migrateLegacyMinedColumns(
          data.minedBlocks,
          (realmKey, bx, bz) =>
            realmKey === 'world'
              ? computeSurfaceTopBlockY(sampleGroundY(bx, bz, 0, this.worldSeed))
              : computeUndergroundTopBlockY(),
          this.removedBlocks,
        );
      }
      if (data.placedBlocks && typeof data.placedBlocks === 'object') {
        const validKinds = new Set<string>([
          'grass',
          'dirt',
          'stone',
          'wood',
          'torchBlock',
          'coal',
          'iron',
          'goldOre',
          'crystal',
          'mythril',
        ]);
        for (const [k, v] of Object.entries(data.placedBlocks)) {
          if (typeof v === 'string' && validKinds.has(v)) {
            this.placedBlocks.set(k, v as TerrainBlockKind);
          }
        }
      }

      if (Array.isArray(data.hotbarSlots) && data.hotbarSlots.length === 9) {
        this.state.hotbarSlots = [...data.hotbarSlots];
      }
      if (typeof data.selectedHotbarIndex === 'number' && Number.isFinite(data.selectedHotbarIndex)) {
        this.state.selectedHotbarIndex = Math.max(0, Math.min(8, Math.floor(data.selectedHotbarIndex)));
      }
      if (data.offHandItem !== undefined) {
        this.state.offHandItem = data.offHandItem;
      }

      if (Array.isArray(data.tamedPets)) {
        this.tamedPets = data.tamedPets
          .slice(0, MAX_TAMED_PETS)
          .map((raw) => sanitizeTamedPetRecord(raw))
          .filter((p): p is TamedPetRecord => p !== null)
          .map((p) => ({
            ...p,
            x: this.player.x,
            z: this.player.z,
            yaw: 0,
            attackCd: 0,
            lastPetAtSec: -999,
            petHopTimer: 0,
            animState: createQuadrupedAnimState(this.player.x, this.player.z, 0),
          }));
      }
      this.recalculateVitals(false);
      if (typeof data.hp === 'number') {
        this.state.hp = Math.max(10, Math.min(this.state.maxHp, data.hp));
      } else {
        this.state.hp = this.state.maxHp;
      }
      if (typeof data.hunger === 'number') {
        this.state.hunger = Math.max(0, Math.min(this.state.maxHunger, data.hunger));
      } else {
        this.state.hunger = this.state.maxHunger;
      }
      const loadDay = getGameCalendar(this.state.worldTimeSec).dayNumber;
      this.state.bountyBoard = syncBountyBoardForDay(data.bountyBoard, loadDay, this.worldSeed).state;
      this.unlockedWaystones = new Set<string>(
        Array.isArray(data.unlockedWaystones) && data.unlockedWaystones.length > 0
          ? ['harsania', ...data.unlockedWaystones]
          : ['harsania'],
      );
      this.discoveredRegions = new Set<string>(
        Array.isArray(data.discoveredRegions) && data.discoveredRegions.length > 0
          ? ['harsania', ...data.discoveredRegions]
          : ['harsania'],
      );
      this.activeWaypoint = sanitizeMapWaypoint(data.activeWaypoint);
      this.mapStamps = sanitizeMapStamps(data.mapStamps);
      this.syncWaypointBeaconVisual();
      this.resetPlayerJump();
      this.syncHeroDualHandMeshes();
    } catch {
      // ignore malformed storage
    }
  }

  public dispose(): void {
    this.disposed = true;
    gameAudio.dispose();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    if (this.eventsBound) {
      this.eventsBound = false;
      window.removeEventListener('keydown', this.handleKeyDown);
      window.removeEventListener('keyup', this.handleKeyUp);
      window.removeEventListener('blur', this.clearInputs);
      window.removeEventListener('pointercancel', this.clearInputs);
      window.removeEventListener('contextmenu', this.clearInputs);
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
      window.removeEventListener('mousemove', this.handleMouseMove);
      window.removeEventListener('mouseup', this.handleMouseUp);
      window.removeEventListener('resize', this.handleResize);
    }

    const dom = this.renderer?.domElement;
    if (dom) {
      dom.removeEventListener('mousedown', this.handleMouseDown);
      dom.removeEventListener('contextmenu', this.handleCanvasContextMenu);
      dom.removeEventListener('wheel', this.handleWheel);
      dom.removeEventListener('touchstart', this.handleTouchStart);
      dom.removeEventListener('touchmove', this.handleTouchMove);
      dom.removeEventListener('touchend', this.handleTouchEnd);
      dom.removeEventListener('touchcancel', this.handleTouchEnd);
      if (this.contextListenersBound) {
        dom.removeEventListener('webglcontextlost', this.handleContextLost);
        dom.removeEventListener('webglcontextrestored', this.handleContextRestored);
        this.contextListenersBound = false;
      }
    }

    this.voxelBlockGeo.dispose();
    this.voxelCrustGeo.dispose();
    this.torchStickGeo.dispose();
    this.torchFlameGeo.dispose();
    this.placePreviewFillMesh?.geometry?.dispose();
    this.placePreviewFillMat?.dispose();
    for (const mat of this.voxelMaterials.values()) {
      mat.dispose();
    }
    this.voxelMaterials.clear();

    if (this.chunkAssetCache) {
      const c = this.chunkAssetCache;
      c.groundMatCap.dispose();
      c.groundMatWild.dispose();
      c.waterMat.dispose();
      c.rockGeo.dispose();
      c.rockMat.dispose();
      c.herbLeafMat.dispose();
      c.herbBloomMat.dispose();
      c.herbStemGeo.dispose();
      c.herbFlowerGeo.dispose();
      c.soilMat.dispose();
      c.wheatMat.dispose();
      c.soilGeo.dispose();
      c.wheatGeo.dispose();
      this.chunkAssetCache = null;
    }

    this.visualFx.dispose();
    this.weatherFx.dispose();
    this.ambientLife.dispose();
    if (this.dynamicLanternMat) {
      this.dynamicLanternMat.dispose();
      this.dynamicLanternMat = null;
    }
    if (this.ambientPoiAssets) {
      Object.values(this.ambientPoiAssets).forEach((res) => res.dispose());
      this.ambientPoiAssets = null;
    }
    if (this.biomePropAssets) {
      Object.values(this.biomePropAssets).forEach((res) => res.dispose());
      this.biomePropAssets = null;
    }
    this.roadTravelers = [];
    this.smokeAnchors = [];
    this.campfireFlames = [];
    this.cacheGlints = [];
    this.underwaterAssets?.dispose();
    this.underwaterAssets = null;
    if (this.oceanBubblePoolMesh) {
      this.overworldGroup.remove(this.oceanBubblePoolMesh);
      this.oceanBubblePoolMesh = null;
    }
    this.chunkFish = [];
    this.chunkCruisers = [];
    this.chunkJellyfish = [];
    this.chunkBubbleStreams = [];
    this.chunkTerrainGrids.clear();
    this.columnInfoCache.clear();
    this.chunkLandmarks.clear();
    this.chunkLodRecords.clear();
    this.fantasyCreatures = [];
    this.carriages = [];
    this.activeCarriageId = null;
    this.merchantShipsSpawned = false;
    this.harborComplexes = [];
    this.harborBuoys = [];
    this.harborDockmasters = [];
    this.shipwrecks = [];
    this.lootedShipwrecks.clear();
    this.worldRenderOriginX = 0;
    this.worldRenderOriginZ = 0;
    this.chunkStageQueue = [];
    this.chunkUnloadQueue = [];
    this.deferredPropQueue = [];
    this.completedTerrainPayloads.clear();
    this.inFlightTerrainKeys.clear();
    this.completedPlacementPayloads.clear();
    this.inFlightPlacementKeys.clear();
    this.dirtyVoxelChunks.clear();
    this.neededChunkKeys.clear();
    this.worldGenClient.dispose();
    disposeObjectTree(this.scene);
    this.envMapTex?.dispose();
    this.textures?.dispose();
    this.renderer?.dispose();
    this.renderer = null;
  }
}
