import React from 'react';
import {
  CheckCircle2,
  Coins,
  Compass,
  Crown,
  ScrollText,
  Sparkles,
  Skull,
  Swords,
  X,
} from 'lucide-react';
import type { BountyContract, HudSnapshot } from '../game/types';

interface BountyBoardModalProps {
  hud: HudSnapshot;
  onAccept: (contractId: string) => void;
  onClaim: (contractId: string) => void;
  onClose: () => void;
}

function getDifficultyBadgeClass(difficulty: BountyContract['difficulty']): string {
  if (difficulty === 'Elite') {
    return 'bg-rose-500/20 text-rose-200 border border-rose-400/40';
  }
  if (difficulty === 'Veteran') {
    return 'bg-amber-500/20 text-amber-200 border border-amber-400/40';
  }
  return 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40';
}

function renderTargetIcon(kind: BountyContract['targetKind']) {
  if (kind === 'dungeon_boss') return <Crown className="w-4 h-4 text-rose-300 shrink-0" />;
  if (kind === 'dungeon_monster') return <Skull className="w-4 h-4 text-violet-300 shrink-0" />;
  return <Swords className="w-4 h-4 text-amber-300 shrink-0" />;
}

export const BountyBoardModal: React.FC<BountyBoardModalProps> = ({
  hud,
  onAccept,
  onClaim,
  onClose,
}) => {
  const board = hud.bountyBoard;
  const activeCount = board.contracts.filter((c) => c.status === 'active').length;
  const readyCount = board.contracts.filter((c) => c.status === 'ready').length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bounty-board-title"
      data-testid="bounty-board-modal"
    >
      <div className="hud-panel bg-stone-950/95 rounded-2xl max-w-2xl w-full p-4 sm:p-5 text-stone-100 max-h-[90vh] overflow-y-auto border-amber-400/35">
        <div className="flex items-center justify-between gap-3 border-b border-stone-800 pb-2.5 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 shrink-0 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
              <ScrollText className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 id="bounty-board-title" className="font-display text-base sm:text-lg font-bold text-amber-300 leading-tight">
                Harsania Daily Bounty Board
              </h2>
              <p className="text-[11px] text-stone-400 font-numeric">
                Day {board.dayNumber} · {hud.weather.seasonLabel} · Refreshes daily at dawn
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bounty board"
            className="px-2.5 py-1.5 shrink-0 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-3 text-center font-numeric">
          <div className="rounded-xl bg-stone-900/95 border border-stone-800 py-1.5 px-2">
            <div className="text-[10px] uppercase tracking-wide text-stone-400">Active</div>
            <div className="text-base font-bold text-amber-300">{activeCount}</div>
          </div>
          <div className="rounded-xl bg-stone-900/95 border border-stone-800 py-1.5 px-2">
            <div className="text-[10px] uppercase tracking-wide text-stone-400">Ready to Claim</div>
            <div className="text-base font-bold text-emerald-300">{readyCount}</div>
          </div>
          <div className="rounded-xl bg-stone-900/95 border border-stone-800 py-1.5 px-2">
            <div className="text-[10px] uppercase tracking-wide text-stone-400">Total Claimed</div>
            <div className="text-base font-bold text-stone-100">{board.totalClaimed}</div>
          </div>
        </div>

        <div className="space-y-2.5">
          {board.contracts.map((contract) => {
            const pct = Math.min(100, Math.round((contract.progress / Math.max(1, contract.requiredCount)) * 100));
            const isReady = contract.status === 'ready';
            const isClaimed = contract.status === 'claimed';
            const isActive = contract.status === 'active';

            return (
              <div
                key={contract.id}
                data-testid={`bounty-card-${contract.id}`}
                className={`p-3 rounded-xl bg-stone-900/95 border transition-colors ${
                  isReady
                    ? 'border-emerald-400/60'
                    : isActive
                      ? 'border-amber-400/45'
                      : isClaimed
                        ? 'border-stone-800 opacity-75'
                        : 'border-stone-700/80'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {renderTargetIcon(contract.targetKind)}
                      <h3
                        className={`font-semibold text-sm ${
                          isClaimed ? 'text-stone-400 line-through' : 'text-amber-100'
                        }`}
                      >
                        {contract.title}
                      </h3>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${getDifficultyBadgeClass(contract.difficulty)}`}
                      >
                        {contract.difficulty}
                      </span>
                    </div>
                    <p className="text-xs text-stone-300 mt-1 leading-snug">{contract.description}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[11px] text-stone-400">
                      <span className="inline-flex items-center gap-1">
                        <Compass className="w-3.5 h-3.5 shrink-0 text-amber-300/80" />
                        <span>
                          {contract.locationHint}
                          {typeof contract.waypointX === 'number' && typeof contract.waypointZ === 'number'
                            ? ` (${contract.waypointX}, ${contract.waypointZ})`
                            : ''}
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 shrink-0 pt-1 sm:pt-0">
                    <div className="flex items-center gap-2 text-xs font-numeric font-semibold">
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Coins className="w-3.5 h-3.5" />
                        +{contract.goldReward}g
                      </span>
                      <span className="inline-flex items-center gap-1 text-sky-300">
                        <Sparkles className="w-3.5 h-3.5" />
                        +{contract.xpReward} XP
                      </span>
                    </div>

                    {contract.status === 'available' && (
                      <button
                        type="button"
                        onClick={() => onAccept(contract.id)}
                        data-testid="bounty-accept-btn"
                        className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                      >
                        Accept Bounty
                      </button>
                    )}

                    {isActive && (
                      <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs font-semibold whitespace-nowrap">
                        In Progress
                      </span>
                    )}

                    {isReady && (
                      <button
                        type="button"
                        onClick={() => onClaim(contract.id)}
                        data-testid="bounty-claim-btn"
                        className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                      >
                        Claim Reward
                      </button>
                    )}

                    {isClaimed && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-800 text-emerald-300 text-xs font-medium whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Claimed</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-2">
                  <div className="flex items-center justify-between text-[11px] font-numeric text-stone-400 mb-1">
                    <span>{contract.targetLabel}</span>
                    <span className={isReady || isClaimed ? 'text-emerald-300 font-semibold' : 'text-stone-200'}>
                      {contract.progress}/{contract.requiredCount}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-stone-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${
                        isReady || isClaimed ? 'bg-emerald-400' : isActive ? 'bg-amber-400' : 'bg-stone-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3 pt-2.5 border-t border-stone-800 text-[11px] text-stone-400 flex flex-wrap items-center justify-between gap-2">
          <span>Return to this board in Harsania Village to claim completed rewards.</span>
          <span className="font-numeric text-stone-300">Gold: {hud.coins}g · Level {hud.level}</span>
        </div>
      </div>
    </div>
  );
};
