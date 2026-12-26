export type BountyTargetKind = 'bandit_camp' | 'dungeon_monster' | 'dungeon_boss';

export type BountyDifficulty = 'Standard' | 'Veteran' | 'Elite';

export type BountyStatus = 'available' | 'active' | 'ready' | 'claimed';

export interface BountyCampDefinition {
  id: string;
  name: string;
  regionHint: string;
  x: number;
  z: number;
  banditCount: number;
}

export const BOUNTY_CAMPS: readonly BountyCampDefinition[] = [
  {
    id: 'northroad_raiders',
    name: 'Northroad Raider Camp',
    regionHint: 'Northwest outside Harsania Gate',
    x: -24,
    z: -74,
    banditCount: 4,
  },
  {
    id: 'eastwatch_outlaws',
    name: 'Eastwatch Outlaw Camp',
    regionHint: 'East road beyond the village plaza',
    x: 56,
    z: -38,
    banditCount: 4,
  },
  {
    id: 'sovyong_road',
    name: 'Sovyong Road Camp',
    regionHint: 'Wrecked carriage along the eastern pass',
    x: 245,
    z: -145,
    banditCount: 6,
  },
] as const;

export interface BountyContract {
  id: string;
  title: string;
  description: string;
  targetKind: BountyTargetKind;
  targetLabel: string;
  campId?: string;
  campName?: string;
  locationHint: string;
  waypointX?: number;
  waypointZ?: number;
  requiredCount: number;
  progress: number;
  goldReward: number;
  xpReward: number;
  difficulty: BountyDifficulty;
  status: BountyStatus;
}

export interface BountyBoardState {
  dayNumber: number;
  contracts: BountyContract[];
  totalClaimed: number;
}

export interface BountyKillEvent {
  kind: BountyTargetKind;
  campId?: string;
  isBoss?: boolean;
  enemyName?: string;
}

interface MonsterContractTemplate {
  title: string;
  targetLabel: string;
  description: string;
  locationHint: string;
  requiredCount: number;
  goldReward: number;
  xpReward: number;
  difficulty: BountyDifficulty;
}

const DUNGEON_MONSTER_TEMPLATES: readonly MonsterContractTemplate[] = [
  {
    title: 'Clear Cavern Crawlers',
    targetLabel: 'Cave or Dungeon Monsters',
    description: 'Thin the monstrous pack lurking inside connected caverns and awakened dungeon gates.',
    locationHint: 'Connected caves & dungeon entrances',
    requiredCount: 2,
    goldReward: 60,
    xpReward: 105,
    difficulty: 'Veteran',
  },
  {
    title: 'Subterranean Sweep',
    targetLabel: 'Cave or Dungeon Monsters',
    description: 'Harsania scouts heard claws echoing below the hills. Slay active beasts underground.',
    locationHint: 'Nearby cave mouths & dungeon halls',
    requiredCount: 3,
    goldReward: 85,
    xpReward: 145,
    difficulty: 'Veteran',
  },
  {
    title: 'Night-Tunnel Cull',
    targetLabel: 'Cave or Dungeon Monsters',
    description: 'Keep miners safe by driving back hostile creatures roaming the subterranean tunnels.',
    locationHint: 'Underground ore caverns & gates',
    requiredCount: 2,
    goldReward: 55,
    xpReward: 95,
    difficulty: 'Standard',
  },
];

const DUNGEON_BOSS_TEMPLATES: readonly MonsterContractTemplate[] = [
  {
    title: 'Shatter the Stone Warden',
    targetLabel: 'Dungeon Boss or Cave Golem',
    description: 'Topple an ancient stone golem or dungeon boss guarding the deep subterranean chambers.',
    locationHint: 'Deep caves & awakened dungeon gates',
    requiredCount: 1,
    goldReward: 110,
    xpReward: 185,
    difficulty: 'Elite',
  },
  {
    title: 'Gatekeeper’s Head',
    targetLabel: 'Dungeon Boss or Cave Golem',
    description: 'Village elders posted a high reward for felling any alpha golem or dungeon gate boss.',
    locationHint: 'Dungeon boss chambers & deep caverns',
    requiredCount: 1,
    goldReward: 135,
    xpReward: 220,
    difficulty: 'Elite',
  },
];

function createSeededRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashDayAndSeed(dayNumber: number, worldSeed: number): number {
  const safeDay = Math.max(1, Math.floor(dayNumber) || 1);
  const safeSeed = Math.floor(worldSeed) || 1;
  let h = safeSeed ^ Math.imul(safeDay, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Generates 4 deterministic daily bounty contracts for the given in-game day and world seed.
 * Always includes 2 specific bandit camps, 1 dungeon monster contract, and 1 elite boss/golem contract.
 */
export function generateDailyBounties(dayNumber: number, worldSeed: number): BountyContract[] {
  const safeDay = Math.max(1, Math.floor(dayNumber) || 1);
  const rng = createSeededRng(hashDayAndSeed(safeDay, worldSeed));

  const campPool = [...BOUNTY_CAMPS];
  // Shuffle deterministically
  for (let i = campPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [campPool[i], campPool[j]] = [campPool[j], campPool[i]];
  }
  const chosenCamps = campPool.slice(0, 2);

  // Day scaling adds a modest bonus every few days without blowing up economy
  const dayBonusScale = 1 + Math.min(0.6, Math.floor((safeDay - 1) / 3) * 0.1);

  const banditContracts: BountyContract[] = chosenCamps.map((camp, idx) => {
    const isVeteran = idx === 1 || camp.id === 'sovyong_road';
    const requiredCount = Math.min(camp.banditCount, isVeteran ? 3 : 2);
    const baseGold = camp.id === 'sovyong_road' ? 75 : isVeteran ? 58 : 40;
    const baseXp = camp.id === 'sovyong_road' ? 130 : isVeteran ? 100 : 72;
    return {
      id: `bounty_d${safeDay}_camp_${camp.id}`,
      title: `Break ${camp.name}`,
      description: `Defeat ${requiredCount} Iron Hand raiders entrenched at ${camp.name}.`,
      targetKind: 'bandit_camp',
      targetLabel: `${camp.name} Bandits`,
      campId: camp.id,
      campName: camp.name,
      locationHint: camp.regionHint,
      waypointX: camp.x,
      waypointZ: camp.z,
      requiredCount,
      progress: 0,
      goldReward: Math.round(baseGold * dayBonusScale),
      xpReward: Math.round(baseXp * dayBonusScale),
      difficulty: isVeteran ? 'Veteran' : 'Standard',
      status: 'available',
    };
  });

  const monsterTpl = DUNGEON_MONSTER_TEMPLATES[Math.floor(rng() * DUNGEON_MONSTER_TEMPLATES.length)];
  const bossTpl = DUNGEON_BOSS_TEMPLATES[Math.floor(rng() * DUNGEON_BOSS_TEMPLATES.length)];

  const monsterContract: BountyContract = {
    id: `bounty_d${safeDay}_monster`,
    title: monsterTpl.title,
    description: monsterTpl.description,
    targetKind: 'dungeon_monster',
    targetLabel: monsterTpl.targetLabel,
    locationHint: monsterTpl.locationHint,
    requiredCount: monsterTpl.requiredCount,
    progress: 0,
    goldReward: Math.round(monsterTpl.goldReward * dayBonusScale),
    xpReward: Math.round(monsterTpl.xpReward * dayBonusScale),
    difficulty: monsterTpl.difficulty,
    status: 'available',
  };

  const bossContract: BountyContract = {
    id: `bounty_d${safeDay}_boss`,
    title: bossTpl.title,
    description: bossTpl.description,
    targetKind: 'dungeon_boss',
    targetLabel: bossTpl.targetLabel,
    locationHint: bossTpl.locationHint,
    requiredCount: bossTpl.requiredCount,
    progress: 0,
    goldReward: Math.round(bossTpl.goldReward * dayBonusScale),
    xpReward: Math.round(bossTpl.xpReward * dayBonusScale),
    difficulty: bossTpl.difficulty,
    status: 'available',
  };

  return [...banditContracts, monsterContract, bossContract];
}

export function createDefaultBountyBoardState(dayNumber: number, worldSeed: number): BountyBoardState {
  const safeDay = Math.max(1, Math.floor(dayNumber) || 1);
  return {
    dayNumber: safeDay,
    contracts: generateDailyBounties(safeDay, worldSeed),
    totalClaimed: 0,
  };
}

function isValidStatus(v: unknown): v is BountyStatus {
  return v === 'available' || v === 'active' || v === 'ready' || v === 'claimed';
}

function sanitizeContracts(raw: unknown, dayNumber: number, worldSeed: number): BountyContract[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return generateDailyBounties(dayNumber, worldSeed);
  }
  const fallbackById = new Map(generateDailyBounties(dayNumber, worldSeed).map((c) => [c.id, c]));
  const result: BountyContract[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<BountyContract>;
    if (typeof item.id !== 'string' || !item.id) continue;
    const fallback = fallbackById.get(item.id);
    const targetKind =
      item.targetKind === 'bandit_camp' ||
      item.targetKind === 'dungeon_monster' ||
      item.targetKind === 'dungeon_boss'
        ? item.targetKind
        : fallback?.targetKind;
    if (!targetKind) continue;
    const requiredCount =
      typeof item.requiredCount === 'number' && Number.isFinite(item.requiredCount) && item.requiredCount >= 1
        ? Math.floor(item.requiredCount)
        : fallback?.requiredCount ?? 1;
    const progress =
      typeof item.progress === 'number' && Number.isFinite(item.progress)
        ? Math.max(0, Math.min(requiredCount, Math.floor(item.progress)))
        : 0;
    const rawStatus = isValidStatus(item.status) ? item.status : 'available';
    const status: BountyStatus =
      rawStatus === 'claimed' ? 'claimed' : progress >= requiredCount && rawStatus !== 'available' ? 'ready' : rawStatus;
    result.push({
      id: item.id,
      title: typeof item.title === 'string' && item.title ? item.title : fallback?.title ?? 'Village Bounty',
      description:
        typeof item.description === 'string' && item.description
          ? item.description
          : fallback?.description ?? '',
      targetKind,
      targetLabel:
        typeof item.targetLabel === 'string' && item.targetLabel
          ? item.targetLabel
          : fallback?.targetLabel ?? 'Hostiles',
      campId: typeof item.campId === 'string' ? item.campId : fallback?.campId,
      campName: typeof item.campName === 'string' ? item.campName : fallback?.campName,
      locationHint:
        typeof item.locationHint === 'string' && item.locationHint
          ? item.locationHint
          : fallback?.locationHint ?? 'Near Harsania Village',
      waypointX: typeof item.waypointX === 'number' && Number.isFinite(item.waypointX) ? item.waypointX : fallback?.waypointX,
      waypointZ: typeof item.waypointZ === 'number' && Number.isFinite(item.waypointZ) ? item.waypointZ : fallback?.waypointZ,
      requiredCount,
      progress,
      goldReward:
        typeof item.goldReward === 'number' && Number.isFinite(item.goldReward) && item.goldReward >= 0
          ? Math.floor(item.goldReward)
          : fallback?.goldReward ?? 40,
      xpReward:
        typeof item.xpReward === 'number' && Number.isFinite(item.xpReward) && item.xpReward >= 0
          ? Math.floor(item.xpReward)
          : fallback?.xpReward ?? 75,
      difficulty:
        item.difficulty === 'Standard' || item.difficulty === 'Veteran' || item.difficulty === 'Elite'
          ? item.difficulty
          : fallback?.difficulty ?? 'Standard',
      status,
    });
  }
  return result.length > 0 ? result : generateDailyBounties(dayNumber, worldSeed);
}

/**
 * Ensures the bounty board matches the current in-game day.
 * Preserves totalClaimed across daily resets and safely hydrates missing/corrupt save payloads.
 */
export function syncBountyBoardForDay(
  existing: BountyBoardState | null | undefined,
  dayNumber: number,
  worldSeed: number,
): { state: BountyBoardState; refreshed: boolean } {
  const safeDay = Math.max(1, Math.floor(dayNumber) || 1);
  if (!existing || typeof existing !== 'object') {
    return { state: createDefaultBountyBoardState(safeDay, worldSeed), refreshed: false };
  }
  const totalClaimed =
    typeof existing.totalClaimed === 'number' && Number.isFinite(existing.totalClaimed)
      ? Math.max(0, Math.floor(existing.totalClaimed))
      : 0;
  const prevDay =
    typeof existing.dayNumber === 'number' && Number.isFinite(existing.dayNumber)
      ? Math.max(1, Math.floor(existing.dayNumber))
      : 0;

  if (prevDay !== safeDay) {
    return {
      state: {
        dayNumber: safeDay,
        contracts: generateDailyBounties(safeDay, worldSeed),
        totalClaimed,
      },
      refreshed: prevDay > 0,
    };
  }

  return {
    state: {
      dayNumber: safeDay,
      contracts: sanitizeContracts(existing.contracts, safeDay, worldSeed),
      totalClaimed,
    },
    refreshed: false,
  };
}

export function acceptBountyContract(
  state: BountyBoardState,
  contractId: string,
): { state: BountyBoardState; accepted: BountyContract | null } {
  let accepted: BountyContract | null = null;
  const contracts = state.contracts.map((c) => {
    if (c.id === contractId && c.status === 'available') {
      accepted = { ...c, status: 'active' };
      return accepted;
    }
    return c;
  });
  if (!accepted) return { state, accepted: null };
  return { state: { ...state, contracts }, accepted };
}

export function matchesBountyKill(contract: BountyContract, event: BountyKillEvent): boolean {
  if (contract.status !== 'active') return false;
  if (contract.targetKind === 'bandit_camp') {
    if (event.kind !== 'bandit_camp') return false;
    if (contract.campId && event.campId) {
      return contract.campId === event.campId;
    }
    return !contract.campId;
  }
  if (contract.targetKind === 'dungeon_monster') {
    return event.kind === 'dungeon_monster' || event.kind === 'dungeon_boss';
  }
  if (contract.targetKind === 'dungeon_boss') {
    return event.kind === 'dungeon_boss' || Boolean(event.isBoss);
  }
  return false;
}

export function recordBountyKill(
  state: BountyBoardState,
  event: BountyKillEvent,
): { state: BountyBoardState; updatedCount: number; newlyReady: BountyContract[] } {
  let updatedCount = 0;
  const newlyReady: BountyContract[] = [];
  const contracts = state.contracts.map((c) => {
    if (!matchesBountyKill(c, event)) return c;
    const nextProgress = Math.min(c.requiredCount, c.progress + 1);
    if (nextProgress === c.progress) return c;
    updatedCount += 1;
    const nextStatus: BountyStatus = nextProgress >= c.requiredCount ? 'ready' : 'active';
    const nextContract: BountyContract = { ...c, progress: nextProgress, status: nextStatus };
    if (nextStatus === 'ready') {
      newlyReady.push(nextContract);
    }
    return nextContract;
  });
  if (updatedCount === 0) return { state, updatedCount: 0, newlyReady };
  return { state: { ...state, contracts }, updatedCount, newlyReady };
}

export function claimBountyContract(
  state: BountyBoardState,
  contractId: string,
): { state: BountyBoardState; claimed: BountyContract | null; goldReward: number; xpReward: number } {
  let claimed: BountyContract | null = null;
  const contracts = state.contracts.map((c) => {
    if (c.id === contractId && c.status === 'ready') {
      claimed = { ...c, status: 'claimed' };
      return claimed;
    }
    return c;
  });
  if (!claimed) {
    return { state, claimed: null, goldReward: 0, xpReward: 0 };
  }
  const done = claimed as BountyContract;
  return {
    state: {
      ...state,
      contracts,
      totalClaimed: state.totalClaimed + 1,
    },
    claimed: done,
    goldReward: done.goldReward,
    xpReward: done.xpReward,
  };
}

export function getActiveBountyCount(state: BountyBoardState): number {
  return state.contracts.filter((c) => c.status === 'active').length;
}

export function getReadyBountyCount(state: BountyBoardState): number {
  return state.contracts.filter((c) => c.status === 'ready').length;
}
