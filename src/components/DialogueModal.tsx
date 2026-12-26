import React from 'react';
import { BookOpen, X } from 'lucide-react';
import type { CraftingBookId, DialogueSession, DialogueStance } from '../game/types';

interface DialogueModalProps {
  session: DialogueSession | null;
  onClose: () => void;
  onStance: (stance: DialogueStance) => void;
  onGiveCandy: () => void;
  onBuyTonic: () => void;
  onBuyCandy: () => void;
  onSellWheat: () => void;
  onBuyBook: (bookId: CraftingBookId) => void;
}

const STANCES: ReadonlyArray<{ stance: DialogueStance; label: string; style: string }> = [
  { stance: 'Greet', label: 'Greet', style: 'bg-emerald-950/80 hover:bg-emerald-900/80 border-emerald-500/35 text-emerald-200' },
  { stance: 'Question', label: 'Question', style: 'bg-sky-950/80 hover:bg-sky-900/80 border-sky-500/35 text-sky-200' },
  { stance: 'Bluff', label: 'Bluff', style: 'bg-amber-950/80 hover:bg-amber-900/80 border-amber-500/35 text-amber-200' },
  { stance: 'Antagonize', label: 'Antagonize', style: 'bg-rose-950/80 hover:bg-rose-900/80 border-rose-500/35 text-rose-200' },
];

export const DialogueModal: React.FC<DialogueModalProps> = ({
  session,
  onClose,
  onStance,
  onGiveCandy,
  onBuyTonic,
  onBuyCandy,
  onSellWheat,
  onBuyBook,
}) => {
  if (!session) return null;

  const hasTrades =
    session.canGiveCandy ||
    session.canBuyTonic ||
    session.canBuyCandy ||
    session.canSellWheat ||
    session.buyableBooks.length > 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dialogue-npc-name"
    >
      <div className="hud-panel rounded-2xl max-w-lg w-full p-5 text-stone-100 max-h-[88vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-stone-800 pb-3 mb-4">
          <div>
            <h2 id="dialogue-npc-name" className="font-display text-lg font-bold text-amber-300">
              {session.name}
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              {session.role} · {session.job}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialogue"
            className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>

        <div className="mb-4 p-3 rounded-xl bg-sky-950/45 border border-sky-500/25 text-xs text-sky-100">
          <div className="flex items-center justify-between text-[11px] text-sky-300 font-semibold mb-1">
            <span>Autonomous Mind-State</span>
            <span className="font-numeric">
              Trust {session.trust}% · Fear {session.fear}%
            </span>
          </div>
          <p className="text-stone-300 leading-relaxed">Routine: {session.currentActivity}</p>
          <p className="text-stone-400 leading-relaxed mt-1">Goal: {session.goal}</p>
        </div>

        <p className="text-sm text-stone-100 leading-relaxed mb-4 bg-stone-900/85 p-3.5 rounded-xl border border-stone-800">
          {session.speech}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
          {STANCES.map((item) => (
            <button
              key={item.stance}
              type="button"
              onClick={() => onStance(item.stance)}
              className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${item.style}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {hasTrades && (
          <div className="flex flex-wrap gap-2 pt-2 border-t border-stone-800">
            {session.canGiveCandy && (
              <button
                type="button"
                onClick={onGiveCandy}
                className="px-3.5 py-2 rounded-xl bg-pink-900/50 hover:bg-pink-800/60 border border-pink-400/40 text-pink-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Give Honey Candy (+Trust & Honor)
              </button>
            )}
            {session.canBuyTonic && (
              <button
                type="button"
                onClick={onBuyTonic}
                className="px-3.5 py-2 rounded-xl bg-emerald-900/50 hover:bg-emerald-800/60 border border-emerald-400/40 text-emerald-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Buy Crimson Tonic (10 Coins)
              </button>
            )}
            {session.canBuyCandy && (
              <button
                type="button"
                onClick={onBuyCandy}
                className="px-3.5 py-2 rounded-xl bg-pink-900/50 hover:bg-pink-800/60 border border-pink-400/40 text-pink-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Buy Honey Candy (6 Coins)
              </button>
            )}
            {session.canSellWheat && (
              <button
                type="button"
                onClick={onSellWheat}
                disabled={session.wheatCount <= 0}
                className="px-3.5 py-2 rounded-xl bg-amber-900/50 hover:bg-amber-800/60 disabled:opacity-45 border border-amber-400/40 text-amber-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Sell Wheat (+5 Coins · {session.wheatCount} owned)
              </button>
            )}
            {session.buyableBooks.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => onBuyBook(book.id)}
                className="px-3.5 py-2 rounded-xl bg-indigo-900/55 hover:bg-indigo-800/65 border border-indigo-400/45 text-indigo-100 text-xs font-semibold cursor-pointer whitespace-nowrap flex items-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>
                  Buy {book.title} ({book.costCoins} Coins)
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
