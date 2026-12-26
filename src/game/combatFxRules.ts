import { SKILLS_CATALOG } from './progression';
import type { SkillId, SkillTier } from './types';

export type FloatingTextKind =
  | 'damage'
  | 'crit'
  | 'storm'
  | 'heal'
  | 'awakening'
  | 'skillCast'
  | 'xp';

export interface SkillFxPalette {
  primaryHex: number;
  secondaryHex: number;
  ringHex: number;
  textColor: string;
  strokeColor: string;
  particleCount: number;
  ringCount: number;
  spreadRadius: number;
}

export interface ActiveCastSkillSpec {
  skillId: SkillId;
  castName: string;
  tier: SkillTier;
  rank: number;
  awakening: number;
  cooldownSec: number;
  radius: number;
  damage: number;
  healAmount: number;
  isHighTier: boolean;
}

export interface ParticleSeedVelocity {
  vx: number;
  vy: number;
  vz: number;
  angularSpeed: number;
  scale: number;
  lifeSec: number;
}

const TIER_PRIORITY: Record<SkillTier, number> = {
  hidden: 6,
  god: 5,
  legendary: 4,
  epic: 3,
  rare: 2,
  common: 1,
};

const SKILL_CAST_NAMES: Record<SkillId, string> = {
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

export function getSkillTierFxPalette(tier: SkillTier): SkillFxPalette {
  switch (tier) {
    case 'god':
      return {
        primaryHex: 0xfef08a,
        secondaryHex: 0xf59e0b,
        ringHex: 0xfacc15,
        textColor: '#fef08a',
        strokeColor: '#451a03',
        particleCount: 44,
        ringCount: 3,
        spreadRadius: 6.2,
      };
    case 'hidden':
      return {
        primaryHex: 0xfb7185,
        secondaryHex: 0xc026d3,
        ringHex: 0xf43f5e,
        textColor: '#fecdd3',
        strokeColor: '#4c0519',
        particleCount: 42,
        ringCount: 3,
        spreadRadius: 6.0,
      };
    case 'legendary':
      return {
        primaryHex: 0xfbbf24,
        secondaryHex: 0x38bdf8,
        ringHex: 0xf59e0b,
        textColor: '#fde68a',
        strokeColor: '#451a03',
        particleCount: 34,
        ringCount: 3,
        spreadRadius: 5.2,
      };
    case 'epic':
      return {
        primaryHex: 0xc084fc,
        secondaryHex: 0xec4899,
        ringHex: 0xa855f7,
        textColor: '#e9d5ff',
        strokeColor: '#3b0764',
        particleCount: 28,
        ringCount: 2,
        spreadRadius: 4.5,
      };
    case 'rare':
      return {
        primaryHex: 0x38bdf8,
        secondaryHex: 0x67e8f9,
        ringHex: 0x0ea5e9,
        textColor: '#bae6fd',
        strokeColor: '#082f49',
        particleCount: 20,
        ringCount: 2,
        spreadRadius: 3.6,
      };
    case 'common':
    default:
      return {
        primaryHex: 0x34d399,
        secondaryHex: 0xa7f3d0,
        ringHex: 0x10b981,
        textColor: '#a7f3d0',
        strokeColor: '#022c22',
        particleCount: 16,
        ringCount: 1,
        spreadRadius: 3.0,
      };
  }
}

export function isHighTierSkill(tier: SkillTier, awakening = 0): boolean {
  return (
    tier === 'epic' ||
    tier === 'legendary' ||
    tier === 'god' ||
    tier === 'hidden' ||
    awakening >= 1
  );
}

export function getSkillCastName(skillId: SkillId): string {
  return SKILL_CAST_NAMES[skillId] ?? skillId;
}

export function getCastableSkillById(
  skillId: SkillId,
  params: {
    level: number;
    skillRanks: Partial<Record<SkillId, number>>;
    skillAwakenings: Partial<Record<SkillId, number>>;
    hiddenSkillUnlocked: boolean;
  },
): ActiveCastSkillSpec | null {
  const def = SKILLS_CATALOG.find((s) => s.id === skillId);
  if (!def) return null;
  const rank = Math.max(0, Math.floor(params.skillRanks[def.id] ?? 0));
  if (rank <= 0) return null;
  if (def.tier === 'hidden' && !params.hiddenSkillUnlocked && rank === 0) return null;

  const awakening = Math.max(0, Math.floor(params.skillAwakenings[def.id] ?? 0));
  const awakenMult = 1 + awakening * 0.35;
  const tierWeight = TIER_PRIORITY[def.tier];
  const baseDamage = 24 + tierWeight * 16 + params.level * 2.5 + rank * 14;
  const damage = Math.round(baseDamage * awakenMult);

  const grantsHeal =
    def.id === 'ironVitality' ||
    def.id === 'foragersFeast' ||
    def.id === 'vampiricEdge' ||
    def.id === 'immortalHearth' ||
    def.id === 'celestialAuthority' ||
    def.id === 'sovereignWrath';
  const healAmount = grantsHeal ? Math.round((14 + tierWeight * 8 + rank * 6) * awakenMult) : 0;

  return {
    skillId: def.id,
    castName: SKILL_CAST_NAMES[def.id] ?? def.name,
    tier: def.tier,
    rank,
    awakening,
    cooldownSec: Math.max(4.5, 7.5 - tierWeight * 0.25),
    radius: Number((4.8 + tierWeight * 0.72 + awakening * 0.45).toFixed(2)),
    damage,
    healAmount,
    isHighTier: isHighTierSkill(def.tier, awakening),
  };
}

export function getOwnedCastSkills(params: {
  level: number;
  skillRanks: Partial<Record<SkillId, number>>;
  skillAwakenings: Partial<Record<SkillId, number>>;
  hiddenSkillUnlocked: boolean;
}): ActiveCastSkillSpec[] {
  const scored: Array<{ spec: ActiveCastSkillSpec; score: number }> = [];
  for (const def of SKILLS_CATALOG) {
    const spec = getCastableSkillById(def.id, params);
    if (!spec) continue;
    const score = TIER_PRIORITY[spec.tier] * 100 + spec.awakening * 20 + spec.rank;
    scored.push({ spec, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.spec);
}

export function getBestCastableSkill(params: {
  level: number;
  skillRanks: Partial<Record<SkillId, number>>;
  skillAwakenings: Partial<Record<SkillId, number>>;
  hiddenSkillUnlocked: boolean;
  preferredSkillId?: SkillId | null;
}): ActiveCastSkillSpec | null {
  if (params.preferredSkillId) {
    const preferred = getCastableSkillById(params.preferredSkillId, params);
    if (preferred) return preferred;
  }
  const owned = getOwnedCastSkills(params);
  return owned[0] ?? null;
}

export function computeParticleBurstVelocities(
  count: number,
  style: 'awakening' | 'cast' | 'hit' | 'heal',
  spreadRadius: number,
  rng: () => number = Math.random,
): ParticleSeedVelocity[] {
  const safeCount = Math.max(0, Math.floor(count));
  const out: ParticleSeedVelocity[] = [];
  for (let i = 0; i < safeCount; i++) {
    const angle = (i / Math.max(1, safeCount)) * Math.PI * 2 + (rng() - 0.5) * 0.45;
    if (style === 'awakening') {
      const radialSpeed = 1.6 + rng() * (spreadRadius * 0.65);
      out.push({
        vx: Math.cos(angle) * radialSpeed,
        vy: 2.8 + rng() * 3.4,
        vz: Math.sin(angle) * radialSpeed,
        angularSpeed: (rng() < 0.5 ? -1 : 1) * (2.2 + rng() * 3.0),
        scale: 0.75 + rng() * 0.75,
        lifeSec: 0.95 + rng() * 0.55,
      });
    } else if (style === 'cast') {
      const radialSpeed = 3.2 + rng() * (spreadRadius * 1.15);
      out.push({
        vx: Math.cos(angle) * radialSpeed,
        vy: 1.4 + rng() * 3.8,
        vz: Math.sin(angle) * radialSpeed,
        angularSpeed: (rng() < 0.5 ? -1 : 1) * (3.0 + rng() * 3.5),
        scale: 0.8 + rng() * 0.9,
        lifeSec: 0.75 + rng() * 0.45,
      });
    } else if (style === 'heal') {
      const radialSpeed = 0.6 + rng() * 1.4;
      out.push({
        vx: Math.cos(angle) * radialSpeed,
        vy: 2.0 + rng() * 2.1,
        vz: Math.sin(angle) * radialSpeed,
        angularSpeed: (rng() < 0.5 ? -1 : 1) * 1.8,
        scale: 0.55 + rng() * 0.45,
        lifeSec: 0.7 + rng() * 0.35,
      });
    } else {
      const radialSpeed = 2.0 + rng() * 3.2;
      out.push({
        vx: Math.cos(angle) * radialSpeed,
        vy: 1.8 + rng() * 2.6,
        vz: Math.sin(angle) * radialSpeed,
        angularSpeed: (rng() < 0.5 ? -1 : 1) * 4.2,
        scale: 0.5 + rng() * 0.5,
        lifeSec: 0.45 + rng() * 0.25,
      });
    }
  }
  return out;
}
