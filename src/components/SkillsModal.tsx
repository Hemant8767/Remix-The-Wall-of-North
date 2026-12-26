import React, { useState } from 'react';
import { BookOpen, Crown, Flame, Hammer, Lock, Play, Sparkles, X } from 'lucide-react';
import { SKILL_BOOKS_CATALOG, getAwakeningLabel, getSkillTierLabel } from '../game/progression';
import type { HudSnapshot, SkillId, SkillTier } from '../game/types';

interface SkillsModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onUseSkill: (skillId: SkillId) => void;
  onEquipSkill?: (skillId: SkillId) => void;
  onAwakenSkill: (skillId: SkillId) => void;
  onOpenMilestoneOffer?: () => void;
}

type SkillFilter = 'all' | SkillTier;

const TIER_FILTERS: ReadonlyArray<{ id: SkillFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'common', label: 'Common' },
  { id: 'rare', label: 'Rare' },
  { id: 'epic', label: 'Epic' },
  { id: 'legendary', label: 'Legendary' },
  { id: 'god', label: 'God-Level' },
  { id: 'hidden', label: '???' },
];

const TIER_CARD_ACCENTS: Record<SkillTier, { border: string; title: string; tierText: string }> = {
  common: {
    border: 'border-emerald-500/30',
    title: 'text-emerald-200',
    tierText: 'text-emerald-300',
  },
  rare: {
    border: 'border-sky-500/35',
    title: 'text-sky-200',
    tierText: 'text-sky-300',
  },
  epic: {
    border: 'border-purple-500/40',
    title: 'text-purple-200',
    tierText: 'text-purple-300',
  },
  legendary: {
    border: 'border-amber-400/45',
    title: 'text-amber-200',
    tierText: 'text-amber-300',
  },
  god: {
    border: 'border-yellow-300/60',
    title: 'text-yellow-200',
    tierText: 'text-yellow-300',
  },
  hidden: {
    border: 'border-rose-500/45',
    title: 'text-rose-200',
    tierText: 'text-rose-300',
  },
};

export const SkillsModal: React.FC<SkillsModalProps> = ({
  hud,
  onClose,
  onUseSkill,
  onEquipSkill,
  onAwakenSkill,
  onOpenMilestoneOffer,
}) => {
  const [filter, setFilter] = useState<SkillFilter>('all');

  const filteredSkills =
    filter === 'all' ? hud.skills : hud.skills.filter((skill) => skill.tier === filter);
  const visibleSkills = [...filteredSkills].sort((a, b) => {
    const aOwned = a.rank > 0 ? 1 : 0;
    const bOwned = b.rank > 0 ? 1 : 0;
    return bOwned - aOwned;
  });
  const ownedCount = hud.skills.filter((s) => s.rank > 0).length;
  const learnedLevels = hud.skills.reduce((sum, s) => sum + s.rank, 0);
  const totalAwakenings = hud.skills.reduce((sum, s) => sum + s.awakening, 0);
  const hungerKeepPct = Math.round((1 - hud.hungerDrainMultiplier) * 100);
  const hardWorkPct = Math.max(
    0,
    Math.min(100, Math.round((hud.hardWorkProgress / Math.max(1, hud.hardWorkThreshold)) * 100)),
  );
  const startTierStyle = hud.startingSkillTier
    ? TIER_CARD_ACCENTS[hud.startingSkillTier]
    : TIER_CARD_ACCENTS.common;
  const cooldownRemaining = hud.activeCastSkill?.cooldownRemaining ?? 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="skills-modal-title"
    >
      <div className="hud-panel rounded-2xl max-w-4xl w-full p-5 text-stone-100 max-h-[88vh] overflow-y-auto border-amber-500/35">
        <div className="flex items-center justify-between gap-3 border-b border-stone-800 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 id="skills-modal-title" className="font-display text-lg font-bold text-amber-300">
                Hero Mastery &amp; Skill Tome
              </h2>
              <p className="text-[11px] text-stone-400 font-numeric">
                Level {hud.level} · {hud.xp}/{hud.xpToNext} XP · {ownedCount} Skills Owned · {learnedLevels} Skill Lv · {totalAwakenings} {totalAwakenings === 1 ? 'Awakening' : 'Awakenings'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close skill tome"
            className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>

        {hud.pendingMilestoneOffer && onOpenMilestoneOffer && (
          <div
            data-testid="milestone-pending-banner"
            className="mb-3 px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-400/50 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 text-xs text-amber-200 font-semibold">
              <Crown className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                Milestone Level {hud.pendingMilestoneOffer.milestoneLevel} Draft Ready · Pick 1 of 3 Skills
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenMilestoneOffer}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Open 3-Skill Draft
            </button>
          </div>
        )}

        {/* Active Hero Scaling & Power Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs bg-stone-900/85 px-3.5 py-2.5 rounded-xl border border-stone-800 font-numeric mb-3">
          <div>
            <div className="text-[11px] text-stone-400">Max Health</div>
            <div className="text-emerald-300 font-bold">{hud.maxHp} HP</div>
          </div>
          <div>
            <div className="text-[11px] text-stone-400">Skill Bonus ATK</div>
            <div className="text-amber-300 font-bold">+{hud.bonusAttackDamage} DMG</div>
          </div>
          <div>
            <div className="text-[11px] text-stone-400">Hunger Efficiency</div>
            <div className="text-orange-300 font-bold">
              {hungerKeepPct > 0 ? `${hungerKeepPct}% Slower Drain` : 'Long-Lasting'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-stone-400">Milestone Drafts</div>
            <div className="text-sky-300 font-bold">Lv. 10 · 50 · 100</div>
          </div>
        </div>

        {/* Starting Roll, Hard Work Mastery, and Found Books Tracks */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 mb-4">
          <div
            data-testid="starting-skill-badge"
            className={`p-3 rounded-xl bg-stone-950/90 border ${startTierStyle.border}`}
          >
            <div className="text-[11px] text-stone-400 flex items-center justify-between gap-2">
              <span>Starting Awakening Roll</span>
              {hud.startingSkillTier && (
                <span className={`font-semibold ${startTierStyle.tierText}`}>
                  {getSkillTierLabel(hud.startingSkillTier)}
                </span>
              )}
            </div>
            <div className={`text-sm font-bold mt-1 truncate ${startTierStyle.title}`}>
              {hud.startingSkillName ?? 'Rolling Awakening...'}
            </div>
            <div className="text-[11px] text-stone-400 mt-1">
              Randomly bestowed at start (Common to God-Level)
            </div>
          </div>

          <div
            data-testid="hard-work-progress"
            className="p-3 rounded-xl bg-stone-950/90 border border-stone-800 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-stone-300 font-semibold flex items-center gap-1.5">
                <Hammer className="w-3.5 h-3.5 text-amber-300" />
                <span>Hard Work Mastery</span>
              </span>
              <span className="text-amber-300 font-numeric font-semibold">
                {hud.hardWorkProgress}/{hud.hardWorkThreshold}
              </span>
            </div>
            <div className="h-2 rounded-full bg-stone-900 border border-stone-800 overflow-hidden my-1.5">
              <div
                className="h-full bg-amber-400 transition-[width] duration-200"
                style={{ width: `${hardWorkPct}%` }}
              />
            </div>
            <div className="text-[11px] text-stone-400 font-numeric">
              Mine, fight, craft &amp; build to earn skills ({hud.hardWorkSkillsEarned} earned)
            </div>
          </div>

          <div
            data-testid="skill-books-summary"
            className="p-3 rounded-xl bg-stone-950/90 border border-stone-800 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-stone-300 font-semibold flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-sky-300" />
                <span>Skill Books Found</span>
              </span>
              <span className="text-sky-300 font-numeric font-semibold">
                {hud.foundSkillBookIds.length}/{hud.totalWorldSkillBooks} World
              </span>
            </div>
            <div className="text-sm font-bold text-stone-200 mt-1 font-numeric">
              +{hud.skillBooksLootedCount} Chest &amp; Dungeon Tomes
            </div>
            <div className="text-[11px] text-stone-400 mt-1">
              Explore pedestals, caves &amp; gates for Common–God books
            </div>
          </div>
        </div>

        {/* Interactive Tier Filter Controls */}
        <div
          className="flex flex-wrap items-center gap-1.5 mb-4"
          role="tablist"
          aria-label="Filter skills by rarity tier"
        >
          {TIER_FILTERS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              data-testid={`skill-filter-${t.id}`}
              aria-selected={filter === t.id}
              onClick={() => setFilter(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-colors whitespace-nowrap shrink-0 ${
                filter === t.id
                  ? 'bg-amber-500/20 border-amber-400/55 text-amber-200'
                  : 'bg-stone-900/80 border-stone-800 text-stone-400 hover:text-stone-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Skills Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-5">
          {visibleSkills.map((skill) => {
            const style = TIER_CARD_ACCENTS[skill.tier];
            const isVeiled = skill.tier === 'hidden' && !hud.hiddenSkillUnlocked && skill.rank === 0;
            const isOwned = skill.rank > 0 && !isVeiled;
            const isAwakenMax = skill.awakening >= skill.maxAwakening;
            const isStarter = hud.startingSkillId === skill.id;
            const awakeningLabel = getAwakeningLabel(skill.awakening);
            const powerBoostPct = skill.awakening * 35;

            return (
              <div
                key={skill.id}
                data-testid={`skill-card-${skill.id}`}
                className={`p-3.5 rounded-xl bg-stone-900/90 border flex flex-col justify-between gap-3 ${
                  skill.awakening > 0
                    ? 'border-yellow-400/55'
                    : isOwned
                      ? 'border-emerald-500/45'
                      : style.border
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className={`font-semibold text-sm ${style.title}`}>
                      {skill.name}
                      {isStarter && (
                        <span className="text-[11px] font-medium text-amber-300/90"> · Starting Roll</span>
                      )}
                    </h3>
                    <span className={`text-[11px] font-semibold font-numeric shrink-0 ${style.tierText}`}>
                      {getSkillTierLabel(skill.tier)}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-400 font-numeric mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <span className={isOwned ? 'text-emerald-300 font-semibold' : ''}>
                      Skill Lv. {skill.rank}/{skill.maxRank}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={skill.awakening > 0 ? 'text-yellow-300 font-semibold' : ''}>
                      {awakeningLabel}
                      {powerBoostPct > 0 ? ` (+${powerBoostPct}%)` : ''}
                    </span>
                    {isOwned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-sky-300 font-semibold">Active: {skill.castName}</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-stone-300 mt-2 leading-relaxed">{skill.summary}</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-800/80">
                  {isOwned ? (
                    <>
                      <span className="text-[11px] text-emerald-300/90 font-numeric flex items-center gap-1.5">
                        {skill.isEquippedActive ? (
                          <span className="font-semibold text-amber-300">Equipped on (U)</span>
                        ) : (
                          <span>Ready to Use</span>
                        )}
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                        {skill.rank >= 2 && !isAwakenMax && (
                          <button
                            type="button"
                            data-testid={`awaken-skill-${skill.id}`}
                            disabled={!skill.canAwaken}
                            onClick={() => onAwakenSkill(skill.id)}
                            title={skill.awakenLockReason ?? `Awaken ${skill.name} (+35% Power per stage)`}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-1 ${
                              skill.canAwaken
                                ? 'bg-purple-500 hover:bg-purple-400 text-stone-950 cursor-pointer'
                                : 'bg-stone-800/90 text-stone-500 cursor-not-allowed'
                            }`}
                          >
                            <Flame className="w-3 h-3" />
                            <span>Awaken ({skill.awakenCostSp} SP)</span>
                          </button>
                        )}

                        {ownedCount > 1 && onEquipSkill && !skill.isEquippedActive && (
                          <button
                            type="button"
                            data-testid={`equip-skill-${skill.id}`}
                            onClick={() => onEquipSkill(skill.id)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-stone-200 cursor-pointer transition-colors whitespace-nowrap"
                          >
                            Bind (U)
                          </button>
                        )}

                        <button
                          type="button"
                          data-testid={`use-skill-${skill.id}`}
                          disabled={cooldownRemaining > 0}
                          onClick={() => onUseSkill(skill.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                            cooldownRemaining > 0
                              ? 'bg-stone-800 text-stone-400 cursor-not-allowed'
                              : 'bg-emerald-500 hover:bg-emerald-400 text-stone-950 cursor-pointer'
                          }`}
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>
                            {cooldownRemaining > 0
                              ? `Cooldown ${cooldownRemaining.toFixed(1)}s`
                              : 'Use Skill'}
                          </span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="w-full flex items-center justify-between gap-2 text-[11px] text-stone-400">
                      <span className="flex items-center gap-1.5">
                        <Lock className="w-3 h-3 text-stone-500 shrink-0" />
                        <span>{skill.lockReason ?? 'Earn via Hard Work, Skill Books, or Lv. 10/50/100'}</span>
                      </span>
                      <span className="text-stone-500 font-semibold shrink-0">Unobtained</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* World Skill Books Ledger */}
        <div className="border-t border-stone-800 pt-4">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h3 className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Discoverable World Skill Books ({hud.foundSkillBookIds.length}/{SKILL_BOOKS_CATALOG.length})</span>
            </h3>
            <span className="text-[11px] text-stone-400">
              Approach glowing pedestals in the wild &amp; press E to learn
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" data-testid="world-skill-books-list">
            {SKILL_BOOKS_CATALOG.map((book) => {
              const found = hud.foundSkillBookIds.includes(book.id);
              const style = TIER_CARD_ACCENTS[book.tier];
              return (
                <div
                  key={book.id}
                  data-testid={`skill-book-entry-${book.id}`}
                  className={`px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                    found
                      ? 'bg-stone-900/90 border-emerald-500/35'
                      : 'bg-stone-950/70 border-stone-800/90'
                  }`}
                >
                  <div className="min-w-0">
                    <div className={`font-semibold truncate ${found ? style.title : 'text-stone-300'}`}>
                      {book.title}
                    </div>
                    <div className="text-[11px] text-stone-400 truncate">
                      {getSkillTierLabel(book.tier)} · {book.biomeHint}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold shrink-0 font-numeric ${
                      found ? 'text-emerald-300' : style.tierText
                    }`}
                  >
                    {found ? 'Found' : `${book.x}, ${book.z}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
