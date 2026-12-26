import React from 'react';
import { Brain, X } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface VillagersModalProps {
  hud: HudSnapshot;
  onClose: () => void;
}

export const VillagersModal: React.FC<VillagersModalProps> = ({ hud, onClose }) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="villagers-modal-title"
    >
      <div className="hud-panel rounded-2xl max-w-3xl w-full p-5 text-stone-100 max-h-[88vh] overflow-y-auto border-sky-500/35">
        <div className="flex items-center justify-between gap-3 border-b border-stone-800 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-center">
              <Brain className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <h2 id="villagers-modal-title" className="font-display text-lg font-bold text-sky-300">
                Citizens of Harsania & Daily Routines
              </h2>
              <p className="text-[11px] text-stone-400">
                Every villager follows their own patrol schedule, trade post, and night rest routine
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close citizen directory"
            className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {hud.npcs.map((n) => (
            <div
              key={n.id}
              className="p-3.5 rounded-xl bg-stone-900/90 border border-sky-500/25 flex flex-col justify-between gap-2.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-sky-200">{n.name}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-stone-950 border border-stone-800 text-amber-200">
                    {n.role}
                  </span>
                </div>
                <div className="text-[11px] text-stone-400 mt-0.5">{n.job}</div>
                <div className="text-xs text-emerald-300 mt-2 font-medium">
                  Activity: {n.currentActivity}
                </div>
                <p className="text-xs text-stone-300 mt-1 leading-snug">{n.goal}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-stone-800/80 text-[10px] font-numeric">
                <div>
                  <div className="flex justify-between text-emerald-300 mb-0.5">
                    <span>Trust</span>
                    <span>{n.trust}%</span>
                  </div>
                  <div className="h-1.5 bg-stone-800 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500" style={{ width: `${n.trust}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-rose-300 mb-0.5">
                    <span>Fear</span>
                    <span>{n.fear}%</span>
                  </div>
                  <div className="h-1.5 bg-stone-800 rounded-full overflow-hidden">
                    <div className="h-full bg-rose-500" style={{ width: `${n.fear}%` }} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
