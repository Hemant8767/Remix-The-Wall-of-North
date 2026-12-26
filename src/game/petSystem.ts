import type { ItemId, PetCommand, PetDangerTier, TamedPetKind, TamedPetRecord } from './types';

export type TameBaitId = 'berry' | 'rawMeat' | 'bone' | 'cookedMeat' | 'tonic';

export interface TamingProfile {
  dangerTier: PetDangerTier;
  tierLabel: string;
  riskLabel: 'Low' | 'Moderate' | 'High' | 'Extreme';
  trustNeeded: number;
  decayPerSec: number;
  hitTrustPenalty: number;
  requireWeakenHpRatio: number; // 1 = no weaken required
  requireStaggerWindow: boolean;
  preferredBaits: ReadonlyArray<TameBaitId>;
  aggroResistSec: number;
  baseMaxHp: number;
  baseAttack: number;
  hint: string;
}

const TAMING_PROFILES: Readonly<Record<TamedPetKind, TamingProfile>> = {
  dog: {
    dangerTier: 1,
    tierLabel: 'T1 Docile',
    riskLabel: 'Low',
    trustNeeded: 100,
    decayPerSec: 1.5,
    hitTrustPenalty: 10,
    requireWeakenHpRatio: 1.0,
    requireStaggerWindow: false,
    preferredBaits: ['bone', 'rawMeat', 'cookedMeat', 'berry'],
    aggroResistSec: 3.0,
    baseMaxHp: 75,
    baseAttack: 10,
    hint: 'Feed steadily to earn trust.',
  },
  fox: {
    dangerTier: 1,
    tierLabel: 'T1 Docile',
    riskLabel: 'Low',
    trustNeeded: 100,
    decayPerSec: 2.0,
    hitTrustPenalty: 12,
    requireWeakenHpRatio: 1.0,
    requireStaggerWindow: false,
    preferredBaits: ['berry', 'rawMeat', 'bone'],
    aggroResistSec: 3.0,
    baseMaxHp: 65,
    baseAttack: 9,
    hint: 'Approach calmly and feed.',
  },
  wolf: {
    dangerTier: 2,
    tierLabel: 'T2 Territorial',
    riskLabel: 'Moderate',
    trustNeeded: 100,
    decayPerSec: 4.2,
    hitTrustPenalty: 16,
    requireWeakenHpRatio: 0.72,
    requireStaggerWindow: false,
    preferredBaits: ['bone', 'rawMeat', 'cookedMeat'],
    aggroResistSec: 2.4,
    baseMaxHp: 95,
    baseAttack: 14,
    hint: 'Weaken below 72% HP or offer Meat/Bone.',
  },
  boar: {
    dangerTier: 2,
    tierLabel: 'T2 Territorial',
    riskLabel: 'Moderate',
    trustNeeded: 100,
    decayPerSec: 4.6,
    hitTrustPenalty: 18,
    requireWeakenHpRatio: 0.7,
    requireStaggerWindow: false,
    preferredBaits: ['berry', 'rawMeat', 'cookedMeat'],
    aggroResistSec: 2.2,
    baseMaxHp: 105,
    baseAttack: 13,
    hint: 'Weaken below 70% HP and keep bait ready.',
  },
  mana_wisp: {
    dangerTier: 3,
    tierLabel: 'T3 Elite',
    riskLabel: 'High',
    trustNeeded: 100,
    decayPerSec: 7.2,
    hitTrustPenalty: 22,
    requireWeakenHpRatio: 0.55,
    requireStaggerWindow: false,
    preferredBaits: ['tonic', 'cookedMeat', 'bone'],
    aggroResistSec: 1.8,
    baseMaxHp: 118,
    baseAttack: 17,
    hint: 'Weaken (<55% HP) or stagger + Tonic/Steak.',
  },
  shadow_stalker: {
    dangerTier: 3,
    tierLabel: 'T3 Stalker',
    riskLabel: 'High',
    trustNeeded: 100,
    decayPerSec: 7.8,
    hitTrustPenalty: 24,
    requireWeakenHpRatio: 0.52,
    requireStaggerWindow: false,
    preferredBaits: ['cookedMeat', 'bone', 'rawMeat'],
    aggroResistSec: 1.8,
    baseMaxHp: 130,
    baseAttack: 20,
    hint: 'Weaken (<52% HP) or stagger + Bone/Steak.',
  },
  rune_guardian: {
    dangerTier: 4,
    tierLabel: 'T4 Guardian',
    riskLabel: 'Extreme',
    trustNeeded: 100,
    decayPerSec: 11.0,
    hitTrustPenalty: 28,
    requireWeakenHpRatio: 0.4,
    requireStaggerWindow: true,
    preferredBaits: ['tonic', 'cookedMeat', 'bone'],
    aggroResistSec: 1.5,
    baseMaxHp: 165,
    baseAttack: 24,
    hint: 'Stagger or <40% HP + Tonic/Steak/Bone.',
  },
  horned_dire_beast: {
    dangerTier: 4,
    tierLabel: 'T4 Apex',
    riskLabel: 'Extreme',
    trustNeeded: 100,
    decayPerSec: 11.5,
    hitTrustPenalty: 30,
    requireWeakenHpRatio: 0.38,
    requireStaggerWindow: true,
    preferredBaits: ['cookedMeat', 'tonic', 'bone'],
    aggroResistSec: 1.5,
    baseMaxHp: 178,
    baseAttack: 26,
    hint: 'Stagger or <38% HP + Steak/Tonic/Bone.',
  },
};

const BAIT_VALUE: Readonly<Record<TameBaitId, number>> = {
  berry: 26,
  rawMeat: 36,
  bone: 42,
  cookedMeat: 54,
  tonic: 58,
};

export const MAX_TAMED_PETS = 3;
export const PET_PETTING_COOLDOWN_SEC = 6.0;
export const MAX_PET_AI_ACTIVE_DIST = 52;
export const TAMING_ABANDON_DIST = 26;

export function getTamingProfile(kind: TamedPetKind): TamingProfile {
  return TAMING_PROFILES[kind];
}

export function isTamedPetKind(kind: string): kind is TamedPetKind {
  return Object.prototype.hasOwnProperty.call(TAMING_PROFILES, kind);
}

export function pickBestAvailableBait(
  kind: TamedPetKind,
  itemCounts: Partial<Record<ItemId, number>>,
): TameBaitId | null {
  const profile = getTamingProfile(kind);
  for (const bait of profile.preferredBaits) {
    if ((itemCounts[bait] ?? 0) > 0) return bait;
  }
  const fallback: ReadonlyArray<TameBaitId> = ['cookedMeat', 'tonic', 'bone', 'rawMeat', 'berry'];
  for (const bait of fallback) {
    if ((itemCounts[bait] ?? 0) > 0) return bait;
  }
  return null;
}

export interface TamingFeedInput {
  kind: TamedPetKind;
  currentTrust: number;
  hpRatio: number; // 0..1
  staggered: boolean;
  bait: TameBaitId;
}

export interface TamingFeedResult {
  nextTrust: number;
  gain: number;
  tamed: boolean;
  preferredBait: boolean;
  aggroResistSec: number;
  feedback?: string;
}

export function stepTamingAttempt(input: TamingFeedInput): TamingFeedResult {
  const profile = getTamingProfile(input.kind);
  const preferredBait = profile.preferredBaits.includes(input.bait);
  const baseBait = BAIT_VALUE[input.bait];
  const weakenedEnough = input.hpRatio <= profile.requireWeakenHpRatio;

  let mult = preferredBait ? 1.0 : 0.48;
  let feedback: string | undefined;

  if (profile.dangerTier === 1) {
    // Tier 1 is docile: steady trust gain regardless of HP.
    mult = preferredBait ? 1.35 : 0.95;
  } else if (profile.dangerTier === 2) {
    if (!weakenedEnough && !preferredBait) {
      mult *= 0.4;
      feedback = 'Too wary — weaken it or offer Meat/Bone.';
    } else if (!weakenedEnough) {
      mult *= 0.72;
      feedback = 'Still guarded — weaken slightly for faster trust.';
    }
  } else if (profile.dangerTier === 3) {
    if (!input.staggered && !weakenedEnough) {
      mult *= 0.28;
      feedback = 'Too dangerous! Weaken or stagger it first.';
    } else if (input.staggered) {
      mult *= 1.2;
    }
  } else {
    // Tier 4 apex/guardian requires stagger window or critical HP + preferred high-tier bait.
    if (!input.staggered && !weakenedEnough) {
      return {
        nextTrust: Math.max(0, input.currentTrust - 4),
        gain: 0,
        tamed: false,
        preferredBait,
        aggroResistSec: 0,
        feedback: `Requires stagger or <${Math.round(profile.requireWeakenHpRatio * 100)}% HP!`,
      };
    }
    if (!preferredBait) {
      mult *= 0.35;
      feedback = 'Rejects low-tier bait! Use Tonic, Steak, or Bone.';
    } else if (input.staggered) {
      mult *= 1.15;
    }
  }

  const gain = Math.max(0, Math.round(baseBait * mult));
  const nextTrust = Math.min(profile.trustNeeded, Math.max(0, input.currentTrust + gain));
  return {
    nextTrust,
    gain,
    tamed: nextTrust >= profile.trustNeeded,
    preferredBait,
    aggroResistSec: gain >= 12 ? profile.aggroResistSec : profile.aggroResistSec * 0.4,
    feedback,
  };
}

export function decayTamingTrust(params: {
  kind: TamedPetKind;
  currentTrust: number;
  dt: number;
  hitJustOccurred?: boolean;
  aggroResistActive?: boolean;
}): number {
  const profile = getTamingProfile(params.kind);
  const dt = Math.max(0, Math.min(params.dt, 0.2));
  let trust = params.currentTrust;
  if (params.hitJustOccurred) {
    trust -= profile.hitTrustPenalty;
  } else if (!params.aggroResistActive) {
    trust -= profile.decayPerSec * dt;
  }
  return Math.max(0, Math.min(profile.trustNeeded, trust));
}

export function sanitizeTamedPetRecord(raw: Partial<TamedPetRecord> & { id?: string; kind?: string }): TamedPetRecord | null {
  if (!raw || typeof raw.id !== 'string' || typeof raw.kind !== 'string') return null;
  if (!isTamedPetKind(raw.kind)) return null;
  const profile = getTamingProfile(raw.kind);
  const maxHp =
    typeof raw.maxHp === 'number' && Number.isFinite(raw.maxHp) && raw.maxHp > 0
      ? Math.round(raw.maxHp)
      : profile.baseMaxHp;
  const hp =
    typeof raw.hp === 'number' && Number.isFinite(raw.hp)
      ? Math.max(1, Math.min(maxHp, Math.round(raw.hp)))
      : maxHp;
  const command: PetCommand =
    raw.command === 'follow' || raw.command === 'stay' || raw.command === 'attack'
      ? raw.command
      : 'follow';
  const bond =
    typeof raw.bond === 'number' && Number.isFinite(raw.bond)
      ? Math.max(0, Math.min(100, Math.round(raw.bond)))
      : 20;
  const mood =
    typeof raw.mood === 'number' && Number.isFinite(raw.mood)
      ? Math.max(0, Math.min(100, Math.round(raw.mood)))
      : 75;
  const stamina =
    typeof raw.stamina === 'number' && Number.isFinite(raw.stamina)
      ? Math.max(0, Math.min(100, Math.round(raw.stamina)))
      : 100;
  return {
    id: raw.id,
    kind: raw.kind,
    name: typeof raw.name === 'string' && raw.name.trim().length > 0 ? raw.name.trim() : raw.kind,
    hp,
    maxHp,
    dangerTier: profile.dangerTier,
    bond,
    mood,
    stamina,
    command,
    guardX: typeof raw.guardX === 'number' && Number.isFinite(raw.guardX) ? raw.guardX : undefined,
    guardZ: typeof raw.guardZ === 'number' && Number.isFinite(raw.guardZ) ? raw.guardZ : undefined,
  };
}

export function applyPetting(
  pet: Pick<TamedPetRecord, 'bond' | 'mood' | 'stamina' | 'hp' | 'maxHp'>,
  lastPetAtSec: number,
  nowSec: number,
): {
  allowed: boolean;
  cooldownLeft: number;
  bond: number;
  mood: number;
  stamina: number;
  hp: number;
  bondGain: number;
} {
  const elapsed = nowSec - lastPetAtSec;
  if (elapsed < PET_PETTING_COOLDOWN_SEC && lastPetAtSec > -999) {
    return {
      allowed: false,
      cooldownLeft: PET_PETTING_COOLDOWN_SEC - elapsed,
      bond: pet.bond ?? 20,
      mood: pet.mood ?? 75,
      stamina: pet.stamina ?? 100,
      hp: pet.hp,
      bondGain: 0,
    };
  }
  const prevBond = pet.bond ?? 20;
  const nextBond = Math.min(100, prevBond + 8);
  const nextMood = Math.min(100, (pet.mood ?? 75) + 22);
  const nextStamina = Math.min(100, (pet.stamina ?? 100) + 25);
  const healAmt = Math.max(6, Math.round(pet.maxHp * 0.12));
  const nextHp = Math.min(pet.maxHp, pet.hp + healAmt);
  return {
    allowed: true,
    cooldownLeft: 0,
    bond: nextBond,
    mood: nextMood,
    stamina: nextStamina,
    hp: nextHp,
    bondGain: nextBond - prevBond,
  };
}

export function computePetBondAttackMultiplier(bond: number, mood: number): number {
  const b = Math.max(0, Math.min(100, bond)) / 100;
  const m = Math.max(0, Math.min(100, mood)) / 100;
  return 0.92 + b * 0.42 + m * 0.12;
}

export function needsHighTierReleaseWarning(pet: Pick<TamedPetRecord, 'dangerTier' | 'bond'>): boolean {
  return (pet.dangerTier ?? 1) >= 3 || (pet.bond ?? 0) >= 60;
}

export function resolvePetAnchor(params: {
  command: PetCommand;
  idx: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  guardX?: number;
  guardZ?: number;
}): { x: number; z: number; engageRadius: number } {
  if (params.command === 'stay' && params.guardX !== undefined && params.guardZ !== undefined) {
    return {
      x: params.guardX,
      z: params.guardZ,
      engageRadius: 9,
    };
  }
  const angle = params.playerYaw + (params.idx - 1) * 0.7;
  const anchorX = params.playerX - Math.sin(angle) * 2.5;
  const anchorZ = params.playerZ - Math.cos(angle) * 2.5;
  if (params.command === 'attack') {
    return {
      x: anchorX,
      z: anchorZ,
      engageRadius: 22,
    };
  }
  return {
    x: anchorX,
    z: anchorZ,
    engageRadius: 11,
  };
}
