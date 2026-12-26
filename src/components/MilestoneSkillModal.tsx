import React from 'react';
import { Crown, Sparkles, X } from 'lucide-react';
import { getAwakeningLabel, getSkillTierLabel } from '../game/progression';
import type { MilestoneSkillOffer, SkillId, SkillTier } from '../game/types';

interface MilestoneSkillModalProps {
  offer: MilestoneSkillOffer;
  onSelectSkill: (skillId: SkillId) => void;
  onDefer: () => void;
}

const TIER_STYLES: Record<SkillTier, { border: string; title: string; tierText: string; btn: string }> = {
  common: {
    border: 'border-emerald-500/40 bg-stone-900/95',
    title: 'text-emerald-200',
    tierText: 'text-emerald-300',
    btn: 'bg-emerald-600 hover:bg-emerald-500 text-stone-950',
  },
  rare: {
    border: 'border-sky-500/45 bg-stone-900/95',
    title: 'text-sky-200',
    tierText: 'text-sky-300',
    btn: 'bg-sky-500 hover:bg-sky-400 text-stone-950',
  },
  epic: {
    border: 'border-purple-500/50 bg-stone-900/95',
    title: 'text-purple-200',
    tierText: 'text-purple-300',
    btn: 'bg-purple-500 hover:bg-purple-400 text-stone-950',
  },
  legendary: {
    border: 'border-amber-400/55 bg-stone-900/95',
    title: 'text-amber-200',
    tierText: 'text-amber-300',
    btn: 'bg-amber-500 hover:bg-amber-400 text-stone-950',
  },
  god: {
    border: 'border-yellow-300/65 bg-stone-900/95',
    title: 'text-yellow-200',
    tierText: 'text-yellow-300',
    btn: 'bg-yellow-400 hover:bg-yellow-300 text-stone-950',
  },
  hidden: {
    border: 'border-rose-500/55 bg-stone-900/95',
    title: 'text-rose-200',
    tierText: 'text-rose-300',
    btn: 'bg-rose-500 hover:bg-rose-400 text-stone-950',
  },
};

export const MilestoneSkillModal: React.FC<MilestoneSkillModalProps> = ({
  offer,
  onSelectSkill,
  onDefer,
}) => {
  const milestoneTitle =
    offer.milestoneLevel === 100
      ? 'God-Realm Milestone Lv. 100'
      : offer.milestoneLevel === 50
        ? 'Sovereign Milestone Lv. 50'
        : 'Awakening Milestone Lv. 10';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="milestone-modal-title"
      data-testid="milestone-skill-modal"
    >
      <div className="hud-panel rounded-2xl max-w-4xl w-full p-5 text-stone-100 border-amber-400/45 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 border-b border-stone-800 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/45 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 id="milestone-modal-title" className="font-display text-lg font-bold text-amber-300">
                {milestoneTitle} · Choose 1 of 3 Skills
              </h2>
              <p className="text-xs text-stone-400 font-numeric">
                Milestone Drafts unlock at Level 10, 50, and 100 · Claim 1 blessing below
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onDefer}
            aria-label="Choose milestone skill later"
            className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>Later</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5" data-testid="milestone-options-grid">
          {offer.options.map((opt) => {
            const style = TIER_STYLES[opt.tier];
            const transitionText = opt.isAwakenChoice
              ? `${getAwakeningLabel(opt.currentAwakening)} → ${getAwakeningLabel(opt.nextAwakening)} (+${opt.nextAwakening * 35}% Power)`
              : `Skill Lv. ${opt.currentLevel} → Skill Lv. ${opt.nextLevel}`;

            return (
              <div
                key={opt.skillId}
                data-testid={`milestone-option-${opt.skillId}`}
                className={`p-4 rounded-xl border flex flex-col justify-between gap-4 ${style.border}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold font-numeric">
                    <span className={style.tierText}>{getSkillTierLabel(opt.tier)}</span>
                    <span className="text-stone-400">
                      {opt.isAwakenChoice ? 'Awakening Boost' : opt.currentLevel === 0 ? 'New Skill' : 'Skill Level Up'}
                    </span>
                  </div>
                  <h3 className={`font-display text-base font-bold mt-1.5 ${style.title}`}>
                    {opt.name}
                  </h3>
                  <div className="text-xs text-amber-200/90 font-numeric font-semibold mt-1">
                    {transitionText}
                  </div>
                  <p className="text-xs text-stone-300 mt-2.5 leading-relaxed">{opt.summary}</p>
                </div>

                <button
                  type="button"
                  data-testid={`choose-milestone-${opt.skillId}`}
                  onClick={() => onSelectSkill(opt.skillId)}
                  className={`w-full py-2 px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${style.btn}`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Choose {opt.name}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
