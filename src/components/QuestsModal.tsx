import React from 'react';
import { CheckCircle2, Circle, RotateCcw, ScrollText, X } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface QuestsModalProps {
  mode: 'quests' | 'climax';
  hud: HudSnapshot;
  onClose: () => void;
  onResetProgress: () => void;
  onOpenBounties?: () => void;
}

export const QuestsModal: React.FC<QuestsModalProps> = ({
  mode,
  hud,
  onClose,
  onResetProgress,
  onOpenBounties,
}) => {
  const isClimax = mode === 'climax';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quests-modal-title"
    >
      <div className="hud-panel rounded-2xl max-w-2xl w-full p-5 text-stone-100 max-h-[88vh] overflow-y-auto border-amber-400/35">
        <div className="flex items-center justify-between gap-3 border-b border-stone-800 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
              <ScrollText className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 id="quests-modal-title" className="font-display text-lg font-bold text-amber-300">
                {isClimax ? 'Chapter 3 Climax — The Girl in the Broken Carriage' : 'Story Chronicle & Quests'}
              </h2>
              {!isClimax && (
                <p className="text-[11px] text-stone-400 font-numeric">
                  {hud.quests.filter((q) => q.done).length}/{hud.quests.length} Chapters Completed · Level {hud.level}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chronicle"
            className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>

        {isClimax ? (
          <div className="space-y-3 text-sm text-stone-200 leading-relaxed">
            <p>
              Standing over the overturned trade wagon and the fallen coachman, Great Gama’s buried grief
              surges — memories of fleeing while bandits slaughtered his own family ignite a blinding fury against the
              raiders.
            </p>
            <p>
              As the smoke settles over the wreckage, a faint sound comes from inside the splintered carriage:{' '}
              <strong className="text-amber-300 font-semibold">a surviving young girl</strong> huddled behind the
              broken crates, wide-eyed as the “Wall of North” lowers his blade.
            </p>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs cursor-pointer"
              >
                Continue Journey
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-2.5">
              {hud.quests.map((q) => (
                <div
                  key={q.id}
                  className={`p-3.5 rounded-xl bg-stone-900/90 border flex items-start gap-3 ${
                    q.done ? 'border-emerald-500/40' : 'border-amber-500/30'
                  }`}
                >
                  {q.done ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-semibold text-sm ${
                          q.done ? 'text-emerald-300 line-through' : 'text-amber-200'
                        }`}
                      >
                        {q.title}
                      </span>
                      <span className="text-[11px] font-medium text-stone-400">
                        {q.done ? 'Completed' : 'In Progress'}
                      </span>
                    </div>
                    <p className="text-xs text-stone-300 mt-1 leading-relaxed">{q.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-stone-800 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-stone-400">
                Progress saves automatically every few seconds.
              </span>
              <div className="flex items-center gap-2">
                {onOpenBounties && (() => {
                  const ready = hud.bountyBoard.contracts.filter((c) => c.status === 'ready').length;
                  const active = hud.bountyBoard.contracts.filter((c) => c.status === 'active').length;
                  return (
                    <button
                      type="button"
                      onClick={onOpenBounties}
                      className="px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-medium cursor-pointer whitespace-nowrap"
                    >
                      Bounty Board{ready > 0 ? ` (${ready} Ready)` : active > 0 ? ` (${active} Active)` : ''}
                    </button>
                  );
                })()}
                <button
                  type="button"
                  onClick={onResetProgress}
                  className="px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-300 text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Save</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
