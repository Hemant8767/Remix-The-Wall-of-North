import type {
  HeroId,
  ItemId,
  MilestoneLevel,
  MilestoneSkillOffer,
  MilestoneSkillOption,
  SkillBookDef,
  SkillDefinition,
  SkillId,
  SkillTier,
  SkillView,
} from './types';

/** Migrates legacy player-slot hero IDs ('gama' or invalid values) safely to protagonist 'moksh'. */
export function normalizeHeroId(rawHero: unknown): HeroId {
  void rawHero;
  return 'moksh';
}

export const BASE_MAX_HP = 100;
export const HP_PER_LEVEL = 8;
export const BASE_MAX_HUNGER = 100;
export const HUNGER_PER_LEVEL = 2;
export const HARD_WORK_THRESHOLD = 100;
export const MAX_SKILL_AWAKENING = 3;
export const MILESTONE_SKILL_LEVELS: readonly MilestoneLevel[] = [10, 50, 100];

export const MAX_SKILL_HP_BONUS = 320;
export const MAX_SKILL_ATK_BONUS = 95;
export const MAX_TOTAL_HP = 950;
export const MAX_DERIVED_SPEED_MULT = 1.25;
export const MAX_LEVEL_SPEED_BOOST = 1.12;
export const MAX_COMBINED_FOOT_SPEED_MULT = 1.28;
export const MAX_COMBINED_MOUNT_SPEED_MULT = 1.22;
export const MAX_LEVEL_ATK_BONUS = 40;
export const MAX_TOTAL_ATTACK_DAMAGE = 185;

/** Smooth saturating diminishing-returns curve: grows regularly early, tapers gently toward cap. */
export function softCap(raw: number, cap: number, scale: number): number {
  if (!Number.isFinite(raw) || raw <= 0 || cap <= 0) return 0;
  return cap * (1 - Math.exp(-raw / Math.max(1e-6, scale)));
}

/** Gradual per-level attack bonus (+1/level early, tapering smoothly toward +40). */
export function computeLevelAttackBonus(level: number): number {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return Math.round(softCap(safeLevel - 1, MAX_LEVEL_ATK_BONUS, MAX_LEVEL_ATK_BONUS));
}

/** Gradual per-level speed bonus (+0.25%/level, capped at +12%). */
export function computeLevelSpeedMultiplier(level: number): number {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return Math.min(MAX_LEVEL_SPEED_BOOST, 1 + (safeLevel - 1) * 0.0025);
}

/** Clamps combined skill + level movement speed multipliers to keep traversal readable. */
export function clampCombinedMoveSpeedMultiplier(
  skillSpeedMult: number,
  level: number,
  mounted: boolean,
): number {
  const safeSkill = Number.isFinite(skillSpeedMult) ? Math.max(1, Math.min(MAX_DERIVED_SPEED_MULT, skillSpeedMult)) : 1;
  const lvlMult = computeLevelSpeedMultiplier(level);
  const cap = mounted ? MAX_COMBINED_MOUNT_SPEED_MULT : MAX_COMBINED_FOOT_SPEED_MULT;
  return Math.max(1, Math.min(cap, safeSkill * lvlMult));
}

/** Clamps total derived attack damage so stacked buffs/gear/skills never spike out of control. */
export function clampTotalAttackDamage(rawDamage: number): number {
  if (!Number.isFinite(rawDamage)) return 16;
  return Math.max(1, Math.min(MAX_TOTAL_ATTACK_DAMAGE, Math.round(rawDamage)));
}

export interface SkillBonuses {
  bonusMaxHp: number;
  bonusAttackDamage: number;
  miningPowerBonus: number;
  bonusOreChance: number;
  speedMultiplier: number;
  hungerDrainMultiplier: number;
  hpRegenPerSec: number;
  damageReduction: number;
  lifestealRatio: number;
  foodMultiplier: number;
  stormCleaves: boolean;
}

export const SKILLS_CATALOG: ReadonlyArray<SkillDefinition> = [
  {
    id: 'ironVitality',
    tier: 'common',
    name: 'Iron Vitality',
    costSp: 1,
    maxRank: 5,
    requiredLevel: 1,
    summary: '+6 Max Health per Skill Lv. and +0.25 HP/s passive recovery while well-fed (soft-capped).',
  },
  {
    id: 'tirelessStride',
    tier: 'common',
    name: 'Tireless Stride',
    costSp: 1,
    maxRank: 5,
    requiredLevel: 1,
    summary: '-5% Hunger drain per Skill Lv. and +1.5% movement speed across the wilds (soft-capped).',
  },
  {
    id: 'quarryStriker',
    tier: 'common',
    name: 'Quarry Striker',
    costSp: 1,
    maxRank: 5,
    requiredLevel: 1,
    summary: '+1 Mining Power (Lv. 2/4), +6% bonus ore chance, and +2 attack damage per Skill Lv.',
  },
  {
    id: 'crushingBlow',
    tier: 'rare',
    name: 'Crushing Blow',
    costSp: 2,
    maxRank: 5,
    requiredLevel: 2,
    summary: '+4 Attack Damage per Skill Lv. on all sword, staff, and cleave strikes (soft-capped).',
  },
  {
    id: 'foragersFeast',
    tier: 'rare',
    name: "Forager's Feast",
    costSp: 2,
    maxRank: 5,
    requiredLevel: 2,
    summary: 'Meals and berries restore +12% more Health and Hunger per Skill Lv. (capped at +75%).',
  },
  {
    id: 'fleetFootwork',
    tier: 'rare',
    name: 'Fleet Footwork',
    costSp: 2,
    maxRank: 5,
    requiredLevel: 2,
    summary: '+2.5% movement speed per Skill Lv. on foot and horseback (diminishing returns).',
  },
  {
    id: 'vampiricEdge',
    tier: 'epic',
    name: 'Vampiric Edge',
    costSp: 2,
    maxRank: 5,
    requiredLevel: 3,
    summary: 'Steals +2% of combat damage dealt back as Health per Skill Lv. (soft-capped).',
  },
  {
    id: 'aegisBastion',
    tier: 'epic',
    name: 'Aegis Bastion',
    costSp: 2,
    maxRank: 5,
    requiredLevel: 3,
    summary: '+10 Max Health and reduces incoming damage by 4% per Skill Lv. (capped at 45%).',
  },
  {
    id: 'stormbreakerMight',
    tier: 'legendary',
    name: 'Stormbreaker Might',
    costSp: 3,
    maxRank: 5,
    requiredLevel: 4,
    summary: '+7 Attack Damage per Skill Lv., +1 Mining Power, and shockwave AoE damage on swing.',
  },
  {
    id: 'immortalHearth',
    tier: 'legendary',
    name: 'Immortal Hearth',
    costSp: 3,
    maxRank: 5,
    requiredLevel: 4,
    summary: '+16 Max Health per Skill Lv., slower Hunger drain, and +0.55 HP/s vitality aura.',
  },
  {
    id: 'celestialAuthority',
    tier: 'god',
    name: 'Celestial God Authority',
    costSp: 4,
    maxRank: 5,
    requiredLevel: 6,
    summary: '+28 Max Health & +14 Attack Damage per Skill Lv., +2 Mining Power, +3.5% Speed, and +3% Lifesteal (soft-capped).',
  },
  {
    id: 'eternalSovereign',
    tier: 'god',
    name: "God-King's Eternal Decree",
    costSp: 4,
    maxRank: 5,
    requiredLevel: 6,
    summary: '+24 Max Health & +12 Attack Damage per Skill Lv., slower Hunger Drain, +12% Bonus Ore, and cleaves.',
  },
  {
    id: 'sovereignWrath',
    tier: 'hidden',
    name: 'Sovereign Abyssal Wrath',
    hiddenName: '???',
    costSp: 3,
    maxRank: 5,
    requiredLevel: 1,
    summary: '+10 Attack Damage & +20 Max Health per Skill Lv., +3% Move Speed, +1 Mining Power, and +2.5% Lifesteal (soft-capped).',
    hiddenHint: 'Hidden — Awaken by reaching Level 3, clearing a Dungeon Gate, or mining down to y = 0 Bedrock.',
  },
];

export const SKILL_BOOKS_CATALOG: ReadonlyArray<SkillBookDef> = [
  {
    id: 'book_capital_basics',
    title: "Recruit's Ironbound Manual",
    tier: 'common',
    biomeHint: 'Harsania Training Yard (East of Spawn)',
    x: 13,
    z: 14,
    colorHex: 0x34d399,
  },
  {
    id: 'book_riverford_forager',
    title: 'Riverford Herbalist Compendium',
    tier: 'common',
    biomeHint: 'Riverford Crossing Bank',
    x: 54,
    z: -18,
    colorHex: 0x10b981,
  },
  {
    id: 'book_pasture_stride',
    title: 'Nomad Windrunner Scroll',
    tier: 'rare',
    biomeHint: 'Sunlit Meadow Pasture',
    x: -44,
    z: 32,
    colorHex: 0x38bdf8,
  },
  {
    id: 'book_sovyong_war',
    title: 'Crimson Duelist Treatise',
    tier: 'rare',
    biomeHint: 'Sovyong Ambush Ridge',
    x: 235,
    z: -135,
    colorHex: 0x0ea5e9,
  },
  {
    id: 'book_jungle_fang',
    title: 'Whispering Jungle Fang Codex',
    tier: 'epic',
    biomeHint: 'Whispering Emerald Jungle',
    x: -36,
    z: 272,
    colorHex: 0xa855f7,
  },
  {
    id: 'book_highland_aegis',
    title: 'Highland Aegis Chronicles',
    tier: 'epic',
    biomeHint: 'Northern Highland Cliffs',
    x: -18,
    z: -216,
    colorHex: 0xc084fc,
  },
  {
    id: 'book_oasis_storm',
    title: 'Sunscorch Stormbreaker Tome',
    tier: 'legendary',
    biomeHint: 'Sunscorch Desert Oasis',
    x: 302,
    z: 262,
    colorHex: 0xf59e0b,
  },
  {
    id: 'book_frostpeak_god',
    title: 'Divine Celestial Sovereign Scripture',
    tier: 'god',
    biomeHint: 'Frostpeak Citadel Ridge',
    x: -250,
    z: -332,
    colorHex: 0xfacc15,
  },
];

export type RollableSkillTier = 'common' | 'rare' | 'epic' | 'legendary' | 'god';

export const STARTING_TIER_WEIGHTS: ReadonlyArray<{ tier: RollableSkillTier; weight: number }> = [
  { tier: 'common', weight: 44 },
  { tier: 'rare', weight: 27 },
  { tier: 'epic', weight: 16 },
  { tier: 'legendary', weight: 9 },
  { tier: 'god', weight: 4 },
];

export const HARD_WORK_TIER_WEIGHTS: ReadonlyArray<{ tier: RollableSkillTier; weight: number }> = [
  { tier: 'common', weight: 35 },
  { tier: 'rare', weight: 28 },
  { tier: 'epic', weight: 20 },
  { tier: 'legendary', weight: 12 },
  { tier: 'god', weight: 5 },
];

export function pickWeightedTier(
  weights: ReadonlyArray<{ tier: RollableSkillTier; weight: number }>,
  rng: () => number = Math.random,
): RollableSkillTier {
  const total = weights.reduce((acc, w) => acc + w.weight, 0);
  let roll = Math.max(0, Math.min(0.999999, rng())) * total;
  for (const entry of weights) {
    if (roll < entry.weight) return entry.tier;
    roll -= entry.weight;
  }
  return weights[0].tier;
}

export interface RandomSkillAwakening {
  skillId: SkillId;
  name: string;
  tier: RollableSkillTier;
  newRank: number;
  awakenedStage?: number;
}

export function rollRandomStartingSkill(rng: () => number = Math.random): RandomSkillAwakening {
  const tier = pickWeightedTier(STARTING_TIER_WEIGHTS, rng);
  const candidates = SKILLS_CATALOG.filter((s) => s.tier === tier);
  const picked =
    candidates[Math.floor(Math.max(0, Math.min(0.999999, rng())) * candidates.length)] ??
    candidates[0];
  return {
    skillId: picked.id,
    name: picked.name,
    tier,
    newRank: 1,
  };
}

export function grantRandomSkillForSource(params: {
  source: 'hardWork' | 'book';
  preferredTier?: RollableSkillTier;
  skillRanks: Partial<Record<SkillId, number>>;
  skillAwakenings?: Partial<Record<SkillId, number>>;
  rng?: () => number;
}): { awakening: RandomSkillAwakening | null; fallbackSp: number } {
  const rng = params.rng ?? Math.random;
  const rankOf = (id: SkillId): number => Math.max(0, Math.floor(params.skillRanks[id] ?? 0));
  const awakenOf = (id: SkillId): number =>
    Math.max(0, Math.floor(params.skillAwakenings?.[id] ?? 0));

  const upgradeable = SKILLS_CATALOG.filter(
    (s) =>
      s.tier !== 'hidden' &&
      (rankOf(s.id) < s.maxRank || awakenOf(s.id) < MAX_SKILL_AWAKENING),
  );
  if (upgradeable.length === 0) {
    return { awakening: null, fallbackSp: 1 };
  }

  const targetTier =
    params.preferredTier ??
    pickWeightedTier(
      params.source === 'hardWork' ? HARD_WORK_TIER_WEIGHTS : STARTING_TIER_WEIGHTS,
      rng,
    );

  let pool = upgradeable.filter((s) => s.tier === targetTier);
  if (pool.length === 0) {
    pool = upgradeable;
  }
  const picked =
    pool[Math.floor(Math.max(0, Math.min(0.999999, rng())) * pool.length)] ?? pool[0];
  const curRank = rankOf(picked.id);
  const curAwaken = awakenOf(picked.id);
  if (curRank < picked.maxRank) {
    return {
      awakening: {
        skillId: picked.id,
        name: picked.name,
        tier: picked.tier as RollableSkillTier,
        newRank: curRank + 1,
      },
      fallbackSp: 0,
    };
  }
  return {
    awakening: {
      skillId: picked.id,
      name: picked.name,
      tier: picked.tier as RollableSkillTier,
      newRank: curRank,
      awakenedStage: Math.min(MAX_SKILL_AWAKENING, curAwaken + 1),
    },
    fallbackSp: 0,
  };
}

export interface HardWorkOutcome {
  nextProgress: number;
  nextSkillRanks: Partial<Record<SkillId, number>>;
  nextSkillAwakenings: Partial<Record<SkillId, number>>;
  gainedSkills: RandomSkillAwakening[];
  bonusSp: number;
}

export function applyHardWorkEffort(params: {
  currentProgress: number;
  effort: number;
  skillRanks: Partial<Record<SkillId, number>>;
  skillAwakenings?: Partial<Record<SkillId, number>>;
  rng?: () => number;
}): HardWorkOutcome {
  const rng = params.rng ?? Math.random;
  let progress =
    Math.max(0, Math.floor(params.currentProgress)) + Math.max(0, Math.floor(params.effort));
  const nextSkillRanks: Partial<Record<SkillId, number>> = { ...params.skillRanks };
  const nextSkillAwakenings: Partial<Record<SkillId, number>> = {
    ...(params.skillAwakenings ?? {}),
  };
  const gainedSkills: RandomSkillAwakening[] = [];
  let bonusSp = 0;

  while (progress >= HARD_WORK_THRESHOLD) {
    progress -= HARD_WORK_THRESHOLD;
    const grant = grantRandomSkillForSource({
      source: 'hardWork',
      skillRanks: nextSkillRanks,
      skillAwakenings: nextSkillAwakenings,
      rng,
    });
    if (grant.awakening) {
      nextSkillRanks[grant.awakening.skillId] = grant.awakening.newRank;
      if (grant.awakening.awakenedStage !== undefined) {
        nextSkillAwakenings[grant.awakening.skillId] = grant.awakening.awakenedStage;
      }
      gainedSkills.push(grant.awakening);
    } else {
      bonusSp += grant.fallbackSp;
    }
  }

  return {
    nextProgress: progress,
    nextSkillRanks,
    nextSkillAwakenings,
    gainedSkills,
    bonusSp,
  };
}

export function getSkillTierLabel(tier: SkillTier): string {
  switch (tier) {
    case 'common':
      return 'Common';
    case 'rare':
      return 'Rare';
    case 'epic':
      return 'Epic';
    case 'legendary':
      return 'Legendary';
    case 'god':
      return 'God-Level';
    case 'hidden':
      return '???';
  }
}

export function getAwakeningLabel(awakening: number): string {
  switch (Math.max(0, Math.min(MAX_SKILL_AWAKENING, Math.floor(awakening)))) {
    case 1:
      return 'Awakened I';
    case 2:
      return 'Awakened II';
    case 3:
      return 'Transcendent III';
    default:
      return 'Unawakened';
  }
}

export function xpForNextLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.round(80 + (safeLevel - 1) * 35 + Math.pow(safeLevel - 1, 1.35) * 4);
}

export interface LevelRewardResult {
  level: number;
  coinsGranted: number;
  tonicsGranted: number;
  elixirsGranted: number;
  powerTitle: string;
}

export function getLevelUpReward(newLevel: number): LevelRewardResult {
  const coinsGranted = 10 + Math.min(40, Math.round(newLevel * 2.5));
  const tonicsGranted = newLevel % 2 === 0 ? 1 : 0;
  const elixirsGranted = newLevel >= 4 && newLevel % 2 === 1 ? 1 : 0;
  const powerTitle =
    newLevel === 10
      ? 'Awakening Milestone Lv. 10 (3-Skill Draft Unlocked!)'
      : newLevel === 50
        ? 'Sovereign Milestone Lv. 50 (3-Skill Draft Unlocked!)'
        : newLevel === 100
          ? 'God-Realm Milestone Lv. 100 (3-Skill Draft Unlocked!)'
          : newLevel === 2
            ? 'Awakened Stamina (+8 Max HP, +1 Base ATK, +1 SP)'
            : newLevel === 3
              ? 'Northern Surge (+8 Max HP, +1 Base ATK, +1 SP)'
              : newLevel === 4
                ? 'Warden Mastery (+8 Max HP, +1 Base ATK, +1 SP, +1 Elixir)'
                : `Ascendant Rank ${newLevel} (+8 Max HP, +1 Base ATK, +1 SP)`;
  return {
    level: newLevel,
    coinsGranted,
    tonicsGranted,
    elixirsGranted,
    powerTitle,
  };
}

export interface ExperienceGrantOutcome {
  level: number;
  xp: number;
  xpToNext: number;
  levelsGained: number;
  skillPointsGained: number;
  coinsGained: number;
  tonicsGained: number;
  elixirsGained: number;
  rewards: LevelRewardResult[];
  crossedMilestones: MilestoneLevel[];
}

export function applyExperienceGain(
  currentLevel: number,
  currentXp: number,
  gainedXp: number,
): ExperienceGrantOutcome {
  let level = Math.max(1, Math.floor(currentLevel));
  let xp = Math.max(0, Math.floor(currentXp) + Math.max(0, Math.floor(gainedXp)));
  let levelsGained = 0;
  let skillPointsGained = 0;
  let coinsGained = 0;
  let tonicsGained = 0;
  let elixirsGained = 0;
  const rewards: LevelRewardResult[] = [];
  const crossedMilestones: MilestoneLevel[] = [];

  let threshold = xpForNextLevel(level);
  while (xp >= threshold) {
    xp -= threshold;
    level += 1;
    levelsGained += 1;
    skillPointsGained += 1;
    if (level === 10 || level === 50 || level === 100) {
      crossedMilestones.push(level);
    }
    const reward = getLevelUpReward(level);
    coinsGained += reward.coinsGranted;
    tonicsGained += reward.tonicsGranted;
    elixirsGained += reward.elixirsGranted;
    rewards.push(reward);
    threshold = xpForNextLevel(level);
  }

  return {
    level,
    xp,
    xpToNext: threshold,
    levelsGained,
    skillPointsGained,
    coinsGained,
    tonicsGained,
    elixirsGained,
    rewards,
    crossedMilestones,
  };
}

export function computeSkillBonuses(
  skillRanks: Partial<Record<SkillId, number>>,
  hiddenSkillUnlocked: boolean,
  skillAwakenings: Partial<Record<SkillId, number>> = {},
): SkillBonuses {
  const rank = (id: SkillId, maxRank = 5): number =>
    Math.max(0, Math.min(maxRank, Math.floor(skillRanks[id] ?? 0)));
  const awakenMult = (id: SkillId): number =>
    1 + Math.max(0, Math.min(MAX_SKILL_AWAKENING, Math.floor(skillAwakenings[id] ?? 0))) * 0.12;
  const eff = (id: SkillId): number => rank(id) * awakenMult(id);

  const ironVitalityEff = eff('ironVitality');
  const tirelessEff = eff('tirelessStride');
  const quarryEff = eff('quarryStriker');
  const crushingEff = eff('crushingBlow');
  const foragerEff = eff('foragersFeast');
  const fleetEff = eff('fleetFootwork');
  const vampiricEff = eff('vampiricEdge');
  const aegisEff = eff('aegisBastion');
  const stormEff = eff('stormbreakerMight');
  const hearthEff = eff('immortalHearth');
  const celestialEff = eff('celestialAuthority');
  const decreeEff = eff('eternalSovereign');
  const sovereignEff =
    hiddenSkillUnlocked || rank('sovereignWrath') > 0 ? eff('sovereignWrath') : 0;

  const rawMaxHpBonus =
    ironVitalityEff * 6 +
    aegisEff * 10 +
    hearthEff * 16 +
    celestialEff * 28 +
    decreeEff * 24 +
    sovereignEff * 20;
  const bonusMaxHp = Math.round(softCap(rawMaxHpBonus, MAX_SKILL_HP_BONUS, MAX_SKILL_HP_BONUS));

  const rawAttackBonus =
    quarryEff * 2 +
    crushingEff * 4 +
    stormEff * 7 +
    celestialEff * 14 +
    decreeEff * 12 +
    sovereignEff * 10;
  const bonusAttackDamage = Math.round(softCap(rawAttackBonus, MAX_SKILL_ATK_BONUS, MAX_SKILL_ATK_BONUS));

  const miningPowerBonus = Math.min(
    6,
    (rank('quarryStriker') >= 2 ? 1 : 0) +
      (rank('quarryStriker') >= 4 ? 1 : 0) +
      (rank('stormbreakerMight') >= 1 ? 1 : 0) +
      Math.min(2, rank('celestialAuthority')) +
      (hiddenSkillUnlocked || rank('sovereignWrath') > 0 ? (rank('sovereignWrath') >= 1 ? 1 : 0) : 0),
  );

  const bonusOreChance = Math.min(
    1.0,
    quarryEff * 0.06 + decreeEff * 0.12 + sovereignEff * 0.08,
  );

  const rawSpeedBonus =
    tirelessEff * 0.015 +
    fleetEff * 0.025 +
    celestialEff * 0.035 +
    sovereignEff * 0.03;
  const speedMultiplier = Math.max(
    1.0,
    Math.min(MAX_DERIVED_SPEED_MULT, 1 + softCap(rawSpeedBonus, MAX_DERIVED_SPEED_MULT - 1, MAX_DERIVED_SPEED_MULT - 1)),
  );

  const hungerDrainMultiplier = Math.max(
    0.45,
    (1 - Math.min(0.32, tirelessEff * 0.05)) *
      (hearthEff > 0 ? 0.85 : 1) *
      (decreeEff > 0 ? 0.82 : 1) *
      (sovereignEff > 0 ? 0.9 : 1),
  );

  const rawHpRegen =
    ironVitalityEff * 0.25 +
    hearthEff * 0.55 +
    celestialEff * 0.75 +
    sovereignEff * 0.35;
  const hpRegenPerSec = Math.min(3.5, softCap(rawHpRegen, 3.5, 3.5));

  const damageReduction = Math.min(0.45, softCap(aegisEff * 0.04 + sovereignEff * 0.03, 0.45, 0.45));

  const rawLifesteal =
    vampiricEff * 0.02 + celestialEff * 0.03 + sovereignEff * 0.025;
  const lifestealRatio = Math.min(0.22, softCap(rawLifesteal, 0.22, 0.22));

  const foodMultiplier = Math.min(1.75, 1 + softCap(foragerEff * 0.12, 0.75, 0.75));

  return {
    bonusMaxHp,
    bonusAttackDamage,
    miningPowerBonus,
    bonusOreChance,
    speedMultiplier,
    hungerDrainMultiplier,
    hpRegenPerSec,
    damageReduction,
    lifestealRatio,
    foodMultiplier,
    stormCleaves: stormEff > 0 || decreeEff > 0,
  };
}

export function computeMaxHp(params: {
  level: number;
  itemCounts: Partial<Record<ItemId, number>>;
  skillRanks: Partial<Record<SkillId, number>>;
  hiddenSkillUnlocked: boolean;
  skillAwakenings?: Partial<Record<SkillId, number>>;
}): number {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(params.level) ? params.level : 1));
  const levelHp = Math.round(softCap((safeLevel - 1) * HP_PER_LEVEL, 480, 480));
  const gearHp =
    ((params.itemCounts.wardenShield ?? 0) > 0 ? 18 : 0) +
    ((params.itemCounts.mythrilPlate ?? 0) > 0 ? 35 : 0);
  const bonuses = computeSkillBonuses(
    params.skillRanks,
    params.hiddenSkillUnlocked,
    params.skillAwakenings ?? {},
  );
  return Math.min(MAX_TOTAL_HP, BASE_MAX_HP + levelHp + gearHp + bonuses.bonusMaxHp);
}

export function computeMaxHunger(level: number): number {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return Math.min(220, BASE_MAX_HUNGER + (safeLevel - 1) * HUNGER_PER_LEVEL);
}

export function computeHungerDrainRate(params: {
  isSprinting: boolean;
  isActive: boolean;
  hungerDrainMultiplier?: number;
}): number {
  const base = params.isSprinting ? 0.085 : params.isActive ? 0.045 : 0.025;
  const mult = Math.max(0.2, params.hungerDrainMultiplier ?? 1);
  return base * mult;
}

const PROGRESSION_CAST_NAMES: Record<SkillId, string> = {
  ironVitality: 'Iron Heart Surge',
  tirelessStride: 'Gale Step Burst',
  quarryStriker: 'Earthsplitter Strike',
  crushingBlow: 'Shatterblow Wave',
  foragersFeast: 'Verdant Renewal',
  fleetFootwork: 'Tempest Dash',
  vampiricEdge: 'Crimson Bloodburst',
  aegisBastion: 'Aegis Sanctuary Nova',
  stormbreakerMight: 'Stormbreaker Tempest',
  immortalHearth: 'Immortal Sunburst',
  celestialAuthority: 'Celestial Judgment',
  eternalSovereign: 'Eternal Sovereign Nova',
  sovereignWrath: 'Abyssal Wrath Surge',
};

export function buildSkillViews(params: {
  level: number;
  skillPoints: number;
  skillRanks: Partial<Record<SkillId, number>>;
  skillAwakenings?: Partial<Record<SkillId, number>>;
  hiddenSkillUnlocked: boolean;
  selectedActiveSkillId?: SkillId | null;
}): SkillView[] {
  return SKILLS_CATALOG.map((def) => {
    const rank = Math.max(0, Math.min(def.maxRank, Math.floor(params.skillRanks[def.id] ?? 0)));
    const awakening = Math.max(
      0,
      Math.min(MAX_SKILL_AWAKENING, Math.floor(params.skillAwakenings?.[def.id] ?? 0)),
    );
    const isHiddenLocked = def.tier === 'hidden' && !params.hiddenSkillUnlocked && rank === 0;
    const owned = rank > 0 && !isHiddenLocked;
    let lockReason: string | null = null;
    if (isHiddenLocked) {
      lockReason = def.hiddenHint ?? 'Hidden — discover its secret condition to reveal.';
    } else if (!owned) {
      lockReason = 'Earn via Hard Work, Skill Books, or Lv. 10/50/100';
    } else if (rank >= def.maxRank && awakening >= MAX_SKILL_AWAKENING) {
      lockReason = 'Max Lv & Transcendent';
    } else if (rank >= def.maxRank) {
      lockReason = 'Max Skill Lv · Ready to Use';
    } else {
      lockReason = 'Obtained · Ready to Use';
    }

    const awakenCostSp = 2 + awakening;
    let awakenLockReason: string | null = null;
    if (isHiddenLocked) {
      awakenLockReason = 'Sealed';
    } else if (awakening >= MAX_SKILL_AWAKENING) {
      awakenLockReason = 'Transcendent Max';
    } else if (rank < 2) {
      awakenLockReason = 'Needs Skill Lv. 2';
    } else if (params.skillPoints < awakenCostSp) {
      awakenLockReason = `Needs ${awakenCostSp} SP`;
    }

    return {
      id: def.id,
      tier: def.tier,
      name: isHiddenLocked ? (def.hiddenName ?? '???') : def.name,
      costSp: def.costSp,
      rank,
      maxRank: def.maxRank,
      awakening,
      maxAwakening: MAX_SKILL_AWAKENING,
      summary: isHiddenLocked
        ? (def.hiddenHint ?? 'Hidden skill — unlock condition unknown.')
        : def.summary,
      requiredLevel: def.requiredLevel,
      unlocked: owned,
      canUse: owned,
      castName: isHiddenLocked ? '???' : (PROGRESSION_CAST_NAMES[def.id] ?? def.name),
      isEquippedActive: owned && params.selectedActiveSkillId === def.id,
      lockReason,
      canAwaken: owned && rank >= 2 && awakening < MAX_SKILL_AWAKENING && params.skillPoints >= awakenCostSp,
      awakenCostSp,
      awakenLockReason,
    };
  });
}

export function attemptAwakenSkill(params: {
  skillId: SkillId;
  skillPoints: number;
  skillRanks: Partial<Record<SkillId, number>>;
  skillAwakenings: Partial<Record<SkillId, number>>;
  hiddenSkillUnlocked: boolean;
}):
  | {
      ok: true;
      nextSkillPoints: number;
      nextAwakening: number;
      skillName: string;
      tier: SkillTier;
    }
  | { ok: false; reason: string } {
  const def = SKILLS_CATALOG.find((s) => s.id === params.skillId);
  if (!def) {
    return { ok: false, reason: 'Unknown skill.' };
  }
  const rank = Math.max(0, Math.floor(params.skillRanks[def.id] ?? 0));
  if (def.tier === 'hidden' && !params.hiddenSkillUnlocked && rank === 0) {
    return { ok: false, reason: 'Cannot awaken a sealed hidden skill.' };
  }
  if (rank < 2) {
    return { ok: false, reason: `Reach Skill Lv. 2 on ${def.name} before Awakening it.` };
  }
  const currentAwakening = Math.max(0, Math.floor(params.skillAwakenings[def.id] ?? 0));
  if (currentAwakening >= MAX_SKILL_AWAKENING) {
    return { ok: false, reason: `${def.name} has already reached Transcendent Awakening!` };
  }
  const cost = 2 + currentAwakening;
  if (params.skillPoints < cost) {
    return { ok: false, reason: `Need ${cost} Skill Points to awaken ${def.name}.` };
  }
  return {
    ok: true,
    nextSkillPoints: params.skillPoints - cost,
    nextAwakening: currentAwakening + 1,
    skillName: def.name,
    tier: def.tier,
  };
}

export function generateMilestoneSkillOffer(params: {
  milestoneLevel: MilestoneLevel;
  skillRanks: Partial<Record<SkillId, number>>;
  skillAwakenings: Partial<Record<SkillId, number>>;
  rng?: () => number;
}): MilestoneSkillOffer {
  const rng = params.rng ?? Math.random;
  const preferredTiersByMilestone: Record<MilestoneLevel, SkillTier[]> = {
    10: ['rare', 'epic', 'legendary', 'common', 'god', 'hidden'],
    50: ['epic', 'legendary', 'god', 'rare', 'common', 'hidden'],
    100: ['god', 'hidden', 'legendary', 'epic', 'rare', 'common'],
  };
  const tierPriority = preferredTiersByMilestone[params.milestoneLevel];
  const tierOrder = (tier: SkillTier): number => {
    const idx = tierPriority.indexOf(tier);
    return idx === -1 ? 99 : idx;
  };

  const rankOf = (id: SkillId): number => Math.max(0, Math.floor(params.skillRanks[id] ?? 0));
  const awakenOf = (id: SkillId): number =>
    Math.max(0, Math.floor(params.skillAwakenings[id] ?? 0));

  const candidates = SKILLS_CATALOG.filter(
    (def) => rankOf(def.id) < def.maxRank || awakenOf(def.id) < MAX_SKILL_AWAKENING,
  );

  // Order by milestone tier affinity with deterministic shuffle inside tier
  const sortedPool = [...candidates].sort((a, b) => {
    const tierDiff = tierOrder(a.tier) - tierOrder(b.tier);
    if (tierDiff !== 0) return tierDiff;
    return rng() - 0.5;
  });

  // Always pick 3 distinct skills (diversifying tiers when possible)
  const chosen: SkillDefinition[] = [];
  const usedTiers = new Set<SkillTier>();
  for (const def of sortedPool) {
    if (chosen.length >= 3) break;
    if (!usedTiers.has(def.tier)) {
      chosen.push(def);
      usedTiers.add(def.tier);
    }
  }
  for (const def of sortedPool) {
    if (chosen.length >= 3) break;
    if (!chosen.some((c) => c.id === def.id)) {
      chosen.push(def);
    }
  }

  // Fallback if everything in catalog is maxed: include top 3 apex skills
  if (chosen.length < 3) {
    for (const def of SKILLS_CATALOG) {
      if (chosen.length >= 3) break;
      if (!chosen.some((c) => c.id === def.id)) {
        chosen.push(def);
      }
    }
  }

  const options: MilestoneSkillOption[] = chosen.slice(0, 3).map((def) => {
    const currentLevel = rankOf(def.id);
    const currentAwakening = awakenOf(def.id);
    const shouldAwaken =
      (currentLevel >= 2 &&
        params.milestoneLevel >= 50 &&
        currentAwakening < MAX_SKILL_AWAKENING) ||
      (currentLevel >= def.maxRank && currentAwakening < MAX_SKILL_AWAKENING);

    const nextLevel = shouldAwaken
      ? currentLevel
      : Math.min(def.maxRank, currentLevel + 1);
    const nextAwakening = shouldAwaken
      ? Math.min(MAX_SKILL_AWAKENING, currentAwakening + 1)
      : currentAwakening;

    return {
      skillId: def.id,
      name: def.name,
      tier: def.tier,
      currentLevel,
      nextLevel,
      currentAwakening,
      nextAwakening,
      isAwakenChoice: shouldAwaken,
      summary: def.summary,
    };
  });

  return {
    milestoneLevel: params.milestoneLevel,
    options,
  };
}

export function applyMilestoneOfferChoice(params: {
  offer: MilestoneSkillOffer;
  chosenSkillId: SkillId;
  skillRanks: Partial<Record<SkillId, number>>;
  skillAwakenings: Partial<Record<SkillId, number>>;
  hiddenSkillUnlocked: boolean;
}): {
  appliedOption: MilestoneSkillOption;
  nextSkillRanks: Partial<Record<SkillId, number>>;
  nextSkillAwakenings: Partial<Record<SkillId, number>>;
  nextHiddenSkillUnlocked: boolean;
} | null {
  const option = params.offer.options.find((o) => o.skillId === params.chosenSkillId);
  if (!option) return null;

  const nextSkillRanks = { ...params.skillRanks };
  const nextSkillAwakenings = { ...params.skillAwakenings };
  nextSkillRanks[option.skillId] = option.nextLevel;
  if (option.nextAwakening > 0) {
    nextSkillAwakenings[option.skillId] = option.nextAwakening;
  }

  return {
    appliedOption: option,
    nextSkillRanks,
    nextSkillAwakenings,
    nextHiddenSkillUnlocked: params.hiddenSkillUnlocked || option.tier === 'hidden',
  };
}
