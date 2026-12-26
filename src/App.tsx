import { useCallback, useEffect, useRef, useState } from 'react';
import { BagModal } from './components/BagModal';
import { BountyBoardModal } from './components/BountyBoardModal';
import { CraftingModal } from './components/CraftingModal';
import { DialogueModal } from './components/DialogueModal';
import { GameHud } from './components/GameHud';
import { MilestoneSkillModal } from './components/MilestoneSkillModal';
import { MobileControls } from './components/MobileControls';
import { QuestsModal } from './components/QuestsModal';
import { SkillsModal } from './components/SkillsModal';
import { VillagersModal } from './components/VillagersModal';
import { WorldMapModal } from './components/WorldMapModal';
import { gameAudio } from './game/audio';
import { buildCombatHudSnapshot, createCombatFeelState } from './game/combatFeel';
import { createDefaultBountyBoardState } from './game/bountyRules';
import { NorthWallEngine } from './game/engine';
import { DEFAULT_DISCOVERED_RECIPES } from './game/craftingRules';
import { isPlaceableBlockItem, SURFACE_BASE_DEPTH } from './game/miningRules';
import { HARD_WORK_THRESHOLD, SKILL_BOOKS_CATALOG, buildSkillViews, xpForNextLevel } from './game/progression';
import type { CraftingBookId, DialogueSession, DialogueStance, HudSnapshot, ItemId, ModalTab, SkillId } from './game/types';
import { INITIAL_QUESTS } from './game/worldData';

const INITIAL_HUD: HudSnapshot = {
  hero: 'moksh',
  mounted: false,
  sprintActive: false,
  horsePromptMode: 'mount',
  hp: 100,
  maxHp: 100,
  hunger: 100,
  maxHunger: 100,
  oxygen: 100,
  maxOxygen: 100,
  isUnderwater: false,
  waterDepthBlocks: 0,
  waterZone: 'land',
  level: 1,
  xp: 0,
  xpToNext: xpForNextLevel(1),
  skillPoints: 1,
  bonusAttackDamage: 0,
  hungerDrainMultiplier: 1,
  hiddenSkillUnlocked: false,
  startingSkillId: null,
  startingSkillName: null,
  startingSkillTier: null,
  hardWorkProgress: 0,
  hardWorkThreshold: HARD_WORK_THRESHOLD,
  hardWorkSkillsEarned: 0,
  foundSkillBookIds: [],
  totalWorldSkillBooks: SKILL_BOOKS_CATALOG.length,
  skillBooksLootedCount: 0,
  claimedMilestoneLevels: [],
  pendingMilestoneOffer: null,
  selectedActiveSkillId: null,
  activeCastSkill: null,
  ownedCastSkills: [],
  skills: buildSkillViews({
    level: 1,
    skillPoints: 1,
    skillRanks: {},
    skillAwakenings: {},
    hiddenSkillUnlocked: false,
  }),
  coins: 15,
  tonics: 1,
  candies: 1,
  berries: 1,
  wheatHarvested: 1,
  signets: 0,
  banditsDefeated: 0,
  dungeonsCleared: 0,
  oresMined: 0,
  equippedWeapon: 'default',
  equippedPickaxe: 'starterPickaxe',
  selectedBuildKind: null,
  atmoIndex: 0,
  atmoName: 'Day',
  atmoIcon: 'day',
  weather: {
    kind: 'clear',
    label: 'Clear & Sunny',
    intensity: 0,
    speedMultiplier: 1,
    visibilityRange: 20,
    visibilityPct: 100,
    fogNear: 90,
    fogFar: 295,
    ambientHint: 'Full Visibility',
    dayNumber: 1,
    weekNumber: 1,
    dayOfWeek: 1,
    season: 'spring',
    seasonLabel: 'Spring',
    dayOfSeason: 1,
    daysPerSeason: 8,
  },
  zoneName: 'Harsania Capital',
  biomeName: 'Harsania Capital District',
  locationMode: 'world',
  interiorTitle: null,
  caveTitle: null,
  activeDungeon: null,
  activeQuestTitle: INITIAL_QUESTS[0].title,
  interactLabel: null,
  playerX: 0,
  playerZ: 8,
  playerYaw: 0,
  worldSeed: 0,
  chunkX: 0,
  chunkZ: 0,
  discoveredChunksCount: 1,
  discoveredChunks: ['0,0'],
  mapCaves: [],
  mapGates: [],
  mapBuilds: [],
  minimapSpanMeters: 310,
  quests: INITIAL_QUESTS,
  npcs: [],
  tamedPets: [],
  inventory: [],
  unlockedBooks: ['woodcraft'],
  discoveredRecipes: [...DEFAULT_DISCOVERED_RECIPES],
  itemCounts: {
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
    wheat: 1,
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
  },
  hotbarSlots: ['starterPickaxe', 'weapon', 'dirt', 'stone', 'wood', 'torchKit', 'berry', 'tonic', 'grass'],
  selectedHotbarIndex: 0,
  offHandItem: 'dirt',
  playerBlockY: SURFACE_BASE_DEPTH,
  isUnderground: false,
  placedBuildsCount: 0,
  targetBlock: null,
  targetMob: null,
  bountyBoard: createDefaultBountyBoardState(1, 1),
  cameraMode: 'tpp',
  freeLook360: false,
  unlockedWaystones: ['harsania'],
  waystoneNodes: [],
  fastTravelCooldownSec: 0,
  discoveredRegions: ['harsania'],
  currentCountry: {
    id: 'harsania',
    name: 'Kingdom of Harsania',
    subtitle: 'Heartland Capital & Silverflow Valley',
    accentHex: '#34d399',
  },
  regionBanner: null,
  activeVessel: null,
  vesselPrompt: null,
  activeWaypoint: null,
  mapStamps: [],
  mapVessels: [],
  ownedBoats: ['raft_skiff'],
  activeCraftedBoatTier: 'raft_skiff',
  activeTaming: null,
  combat: buildCombatHudSnapshot(createCombatFeelState(), 100, 100, false),
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<NorthWallEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [toast, setToast] = useState<string | null>(null);
  const [dialogue, setDialogue] = useState<DialogueSession | null>(null);
  const [modalTab, setModalTab] = useState<ModalTab | null>(null);
  const [craftingInitialTab, setCraftingInitialTab] = useState<'workbench' | 'recipeBook' | 'shipyard'>('workbench');
  const [hudHidden, setHudHidden] = useState(false);
  const [muted, setMuted] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [deferredMilestoneLevel, setDeferredMilestoneLevel] = useState<number | null>(null);
  const [inputMode, setInputMode] = useState<'auto' | 'touch' | 'desktop'>(() => {
    try {
      const saved = window.localStorage.getItem('wall_of_north_input_mode_v1');
      if (saved === 'touch' || saved === 'desktop' || saved === 'auto') return saved;
    } catch {
      // ignore storage errors
    }
    return 'auto';
  });
  const [lastUsedTouch, setLastUsedTouch] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
  });
  const [mobileOrientation, setMobileOrientation] = useState<'portrait' | 'landscape'>(() => {
    try {
      const saved = window.localStorage.getItem('wall_of_north_mobile_layout_v1');
      if (saved === 'landscape' || saved === 'portrait') return saved;
    } catch {
      // ignore storage errors
    }
    return 'portrait';
  });
  const [isPhysicalPortrait, setIsPhysicalPortrait] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight > window.innerWidth;
  });
  const [hudIdle, setHudIdle] = useState(false);
  const hudIdleTimerRef = useRef<number | null>(null);

  const showTouchControls =
    inputMode === 'touch' ? true : inputMode === 'desktop' ? false : lastUsedTouch;
  const rotatedLandscape = showTouchControls && mobileOrientation === 'landscape' && isPhysicalPortrait;

  const pokeHudActivity = useCallback(() => {
    setHudIdle(false);
    if (hudIdleTimerRef.current !== null) {
      window.clearTimeout(hudIdleTimerRef.current);
    }
    hudIdleTimerRef.current = window.setTimeout(() => {
      setHudIdle(true);
    }, 5200);
  }, []);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        setLastUsedTouch(true);
      } else if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
        setLastUsedTouch(false);
      }
      pokeHudActivity();
    };
    const onKeyDetect = () => {
      setLastUsedTouch(false);
      pokeHudActivity();
    };
    pokeHudActivity();
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('keydown', onKeyDetect, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDetect);
      if (hudIdleTimerRef.current !== null) {
        window.clearTimeout(hudIdleTimerRef.current);
      }
    };
  }, [pokeHudActivity]);

  useEffect(() => {
    const updateOrientation = () => {
      setIsPhysicalPortrait(window.innerHeight > window.innerWidth);
    };
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setRotatedLandscape(rotatedLandscape);
  }, [rotatedLandscape]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  const handleCycleInputMode = useCallback(() => {
    gameAudio.playUiClick();
    const next = inputMode === 'auto' ? 'touch' : inputMode === 'touch' ? 'desktop' : 'auto';
    setInputMode(next);
    try {
      window.localStorage.setItem('wall_of_north_input_mode_v1', next);
    } catch {
      // ignore storage errors
    }
    showToast(
      next === 'auto'
        ? 'Controls: Auto (switches with Touch / Keyboard)'
        : next === 'touch'
          ? 'Controls: Touch pads forced ON'
          : 'Controls: Desktop / Laptop keys only',
    );
  }, [inputMode, showToast]);

  const handleToggleMobileOrientation = useCallback(() => {
    gameAudio.playUiClick();
    const next: 'portrait' | 'landscape' = mobileOrientation === 'landscape' ? 'portrait' : 'landscape';
    setMobileOrientation(next);
    try {
      window.localStorage.setItem('wall_of_north_mobile_layout_v1', next);
    } catch {
      // ignore storage errors
    }

    const orientationApi = screen.orientation as
      | (ScreenOrientation & { lock?: (o: string) => Promise<void>; unlock?: () => void })
      | undefined;

    if (next === 'landscape') {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {
          // ignore if blocked in iframe/iOS
        });
      }
      if (orientationApi?.lock) {
        orientationApi.lock('landscape').catch(() => {
          // CSS rotated PUBG stage handles orientation seamlessly as fallback
        });
      }
      showToast('PUBG Landscape mode ON — tap Vertical anytime to switch back');
    } else {
      try {
        orientationApi?.unlock?.();
      } catch {
        // ignore unsupported unlock
      }
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {
          // ignore
        });
      }
      showToast('Vertical Portrait mode ON');
    }
  }, [mobileOrientation, showToast]);

  const pendingOffer = hud.pendingMilestoneOffer;
  const showMilestoneModal =
    Boolean(pendingOffer) && deferredMilestoneLevel !== pendingOffer?.milestoneLevel;

  useEffect(() => {
    if (!pendingOffer && deferredMilestoneLevel !== null) {
      setDeferredMilestoneLevel(null);
    }
  }, [pendingOffer, deferredMilestoneLevel]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new NorthWallEngine(container, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onToast: showToast,
      onDialogueChange: (session) => setDialogue(session),
      onClimaxTriggered: () => setModalTab('climax'),
      onOpenCraftingModal: (tab = 'workbench') => {
        setCraftingInitialTab(tab);
        setModalTab('crafting');
      },
      onOpenBountyBoard: () => setModalTab('bounty'),
      onWebGlStatus: (available, reason) => {
        setWebglError(available ? null : reason || 'WebGL is unavailable in this browser.');
      },
    });

    engineRef.current = engine;
    engine.init();
    engine.setMinimapCanvas(minimapRef.current);

    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      engine.dispose();
      engineRef.current = null;
    };
  }, [showToast]);

  useEffect(() => {
    engineRef.current?.setMinimapCanvas(minimapRef.current);
  }, [hudHidden]);

  useEffect(() => {
    engineRef.current?.setUiPaused(Boolean(modalTab || dialogue || showMilestoneModal));
  }, [modalTab, dialogue, showMilestoneModal]);

  useEffect(() => {
    gameAudio.syncWeatherFromHud(hud.weather, {
      sheltered: hud.locationMode !== 'world',
      underwater: hud.isUnderwater,
    });
  }, [hud.weather.kind, hud.weather.intensity, hud.locationMode, hud.isUnderwater]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (k === 'm') {
        gameAudio.playUiClick();
        setModalTab((prev) => (prev === 'map' ? null : 'map'));
      } else if (k === 'i') {
        gameAudio.playUiClick();
        setModalTab((prev) => (prev === 'inventory' ? null : 'inventory'));
      } else if (k === 'c') {
        if (document.body.dataset.swimming === 'true') return;
        gameAudio.playUiClick();
        setModalTab((prev) => (prev === 'crafting' ? null : 'crafting'));
      } else if (k === 'k') {
        gameAudio.playUiClick();
        setModalTab((prev) => (prev === 'skills' ? null : 'skills'));
      } else if (k === 'v') {
        setHudHidden((prev) => !prev);
      } else if (k === 'escape') {
        setModalTab(null);
        engineRef.current?.closeDialogue();
        engineRef.current?.setFreeLook360(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleMute = () => {
    const nextMuted = gameAudio.toggleMute();
    setMuted(nextMuted);
    showToast(nextMuted ? 'Audio muted' : 'Audio enabled');
  };

  const openModalSegment = (tab: ModalTab) => {
    gameAudio.playUiClick();
    setModalTab(tab);
  };

  return (
    <main
      data-rotated-landscape={rotatedLandscape ? 'true' : 'false'}
      className={
        rotatedLandscape
          ? 'pubg-landscape-stage overflow-hidden bg-[#0c0a09]'
          : 'relative w-full h-[100dvh] overflow-hidden bg-[#0c0a09]'
      }
    >
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/95 p-6">
          <div className="hud-panel rounded-2xl max-w-md w-full p-6 text-center space-y-3">
            <h1 className="font-display text-xl font-bold text-amber-300">The Wall of North</h1>
            <p className="text-sm text-stone-300 leading-relaxed">{webglError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-semibold text-xs cursor-pointer"
            >
              Reload Viewport
            </button>
          </div>
        </div>
      )}

      {!webglError && (
        <>
          <GameHud
            hud={hud}
            hudHidden={hudHidden}
            muted={muted}
            toast={toast}
            minimapRef={minimapRef}
            onSwitchHero={() => engineRef.current?.switchHero()}
            onToggleHorse={() => engineRef.current?.toggleHorse()}
            onCycleAtmosphere={() => engineRef.current?.cycleAtmosphere()}
            onToggleCamera={() => engineRef.current?.toggleCameraMode()}
            onToggleFreeLook={() => engineRef.current?.toggleFreeLook360()}
            onExitLocation={() => engineRef.current?.exitCurrentLocation()}
            onToggleMute={handleToggleMute}
            onToggleHud={() => setHudHidden((prev) => !prev)}
            onOpenModal={openModalSegment}
            onTriggerInteract={() => engineRef.current?.triggerInteract()}
            onPlaceBuild={() => engineRef.current?.placeSelectedBuild()}
            onEatFood={() => engineRef.current?.eatFood()}
            onToggleSprint={() => engineRef.current?.toggleSprint()}
            onCycleMinimapZoom={() => engineRef.current?.cycleMinimapZoom()}
            onMine={() => engineRef.current?.triggerMine()}
            onRemovePlacedBlock={() => engineRef.current?.removeTargetedPlacedBlock()}
            onSelectHotbarSlot={(idx) => engineRef.current?.selectHotbarSlot(idx)}
            onSwapHands={() => engineRef.current?.swapHands()}
            onTriggerOffHand={() => engineRef.current?.triggerOffHand()}
            onTriggerBothHands={() => engineRef.current?.triggerBothHands()}
            onOpenMilestoneOffer={() => {
              gameAudio.playUiClick();
              setModalTab(null);
              setDeferredMilestoneLevel(null);
            }}
            onCastSkill={() => engineRef.current?.castActiveSkill()}
            onUseSkill={(skillId: SkillId) => engineRef.current?.usePlayerSkill(skillId)}
            inputMode={inputMode}
            showTouchControls={showTouchControls}
            hudIdle={hudIdle && !modalTab && !dialogue && !showMilestoneModal}
            onCycleInputMode={handleCycleInputMode}
            mobileOrientation={mobileOrientation}
            onToggleMobileOrientation={handleToggleMobileOrientation}
            onHudActivity={pokeHudActivity}
            onTogglePerfProfiler={(enabled) => engineRef.current?.setPerfProfilerEnabled(enabled)}
            onPetCompanion={(petId) => engineRef.current?.petCompanion(petId)}
            onCommandPets={(cmd, petId) => engineRef.current?.commandPets(cmd, petId)}
            onReleasePet={(petId) => engineRef.current?.releasePet(petId)}
            onDodge={() => engineRef.current?.triggerDodgeRoll()}
            onBlockHoldChange={(held) => engineRef.current?.setBlockHeld(held)}
          />

          {!hudHidden && (
            <MobileControls
              visible={showTouchControls && !modalTab && !dialogue && !showMilestoneModal}
              rotatedLandscape={rotatedLandscape}
              isUnderwater={hud.isUnderwater}
              canDive={hud.waterDepthBlocks > 1}
              mounted={hud.mounted}
              horsePromptMode={hud.horsePromptMode}
              showMountButton={hud.mounted || hud.locationMode === 'world'}
              interactLabel={hud.interactLabel}
              onMoveVector={(x, z, sprinting) => engineRef.current?.setTouchMoveVector(x, z, sprinting)}
              onToggleHorse={() => engineRef.current?.toggleHorse()}
              onInteract={() => engineRef.current?.triggerInteract()}
              onAttack={() => engineRef.current?.triggerAttack()}
              onAttackHoldChange={(held) => engineRef.current?.setAttackHold(held)}
              onJump={() => engineRef.current?.triggerJump()}
              holdingPlaceable={
                isPlaceableBlockItem(hud.hotbarSlots[hud.selectedHotbarIndex] ?? null) ||
                isPlaceableBlockItem(hud.offHandItem)
              }
              onPlace={() => engineRef.current?.triggerPlace()}
              canRemovePlacedBlock={Boolean(hud.targetBlock?.isPlaced)}
              onRemovePlacedBlock={() => engineRef.current?.removeTargetedPlacedBlock()}
              onSwimUpChange={(held) => engineRef.current?.setTouchSwimUp(held)}
              onSwimDownChange={(held) => engineRef.current?.setTouchSwimDown(held)}
              onDodge={() => engineRef.current?.triggerDodgeRoll()}
              onBlockHoldChange={(held) => engineRef.current?.setBlockHeld(held)}
            />
          )}

          <DialogueModal
            session={dialogue}
            onClose={() => engineRef.current?.closeDialogue()}
            onStance={(stance: DialogueStance) => engineRef.current?.sendStance(stance)}
            onGiveCandy={() => engineRef.current?.giveCandyToCherry()}
            onBuyTonic={() => engineRef.current?.buyTonicFromTorin()}
            onBuyCandy={() => engineRef.current?.buyCandyFromMira()}
            onSellWheat={() => engineRef.current?.sellWheatToMira()}
            onBuyBook={(bookId: CraftingBookId) => engineRef.current?.buyCraftingBook(bookId)}
          />

          {modalTab === 'inventory' && (
            <BagModal
              hud={hud}
              onClose={() => setModalTab(null)}
              onUseInventoryItem={(itemId: ItemId) => engineRef.current?.useInventoryItem(itemId)}
              onAssignHotbarSlot={(slotIndex, itemId) => engineRef.current?.setHotbarSlotItem(slotIndex, itemId)}
              onEquipOffHand={(itemId) => engineRef.current?.setOffHandItem(itemId)}
            />
          )}

          {modalTab === 'crafting' && (
            <CraftingModal
              hud={hud}
              initialTab={craftingInitialTab}
              onClose={() => {
                setCraftingInitialTab('workbench');
                setModalTab(null);
              }}
              onCraftRecipe={(recipeId: string) => engineRef.current?.craftRecipe(recipeId)}
              onBuyBook={(bookId: CraftingBookId) => engineRef.current?.buyCraftingBook(bookId)}
              onCraftBoat={(tierId) => engineRef.current?.craftBoatTier(tierId)}
              onSummonBoat={(tierId) => engineRef.current?.summonOwnedBoat(tierId)}
              onBuyPortRations={(mode) => engineRef.current?.buyPortRations(mode)}
              onRepairPortVessels={() => engineRef.current?.repairPortVessels()}
              onTravelToPort={(portId) => {
                setCraftingInitialTab('workbench');
                setModalTab(null);
                engineRef.current?.travelToPort(portId);
              }}
            />
          )}

          {modalTab === 'skills' && (
            <SkillsModal
              hud={hud}
              onClose={() => setModalTab(null)}
              onUseSkill={(skillId: SkillId) => {
                setModalTab(null);
                engineRef.current?.usePlayerSkill(skillId);
              }}
              onEquipSkill={(skillId: SkillId) => engineRef.current?.equipActiveSkill(skillId)}
              onAwakenSkill={(skillId: SkillId) => engineRef.current?.awakenPlayerSkill(skillId)}
              onOpenMilestoneOffer={
                pendingOffer
                  ? () => {
                      gameAudio.playUiClick();
                      setModalTab(null);
                      setDeferredMilestoneLevel(null);
                    }
                  : undefined
              }
            />
          )}

          {showMilestoneModal && pendingOffer && (
            <MilestoneSkillModal
              offer={pendingOffer}
              onSelectSkill={(skillId: SkillId) => {
                setDeferredMilestoneLevel(null);
                engineRef.current?.chooseMilestoneSkill(skillId);
              }}
              onDefer={() => setDeferredMilestoneLevel(pendingOffer.milestoneLevel)}
            />
          )}

          {modalTab === 'map' && (
            <WorldMapModal
              hud={hud}
              onClose={() => setModalTab(null)}
              onFastTravel={(x, z, name) => {
                engineRef.current?.fastTravelTo(x, z, name);
                setModalTab(null);
              }}
              onFastTravelWaystone={(nodeId) => {
                engineRef.current?.fastTravelToWaystone(nodeId);
                setModalTab(null);
              }}
              onSetWaypoint={(x, z, label) => engineRef.current?.setWaypoint(x, z, label)}
              onClearWaypoint={() => engineRef.current?.clearWaypoint()}
              onAddStamp={(kind, x, z, label) => engineRef.current?.addMapStamp(kind, x, z, label)}
              onRemoveStamp={(id) => engineRef.current?.removeMapStamp(id)}
            />
          )}

          {modalTab === 'ai' && (
            <VillagersModal hud={hud} onClose={() => setModalTab(null)} />
          )}

          {modalTab === 'bounty' && (
            <BountyBoardModal
              hud={hud}
              onAccept={(contractId) => engineRef.current?.acceptBounty(contractId)}
              onClaim={(contractId) => engineRef.current?.claimBounty(contractId)}
              onClose={() => setModalTab(null)}
            />
          )}

          {(modalTab === 'quests' || modalTab === 'climax') && (
            <QuestsModal
              mode={modalTab}
              hud={hud}
              onClose={() => setModalTab(null)}
              onOpenBounties={() => setModalTab('bounty')}
              onResetProgress={() => {
                engineRef.current?.resetProgress();
                setModalTab(null);
              }}
            />
          )}
        </>
      )}
    </main>
  );
}
