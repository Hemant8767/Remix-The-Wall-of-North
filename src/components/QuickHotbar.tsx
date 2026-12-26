import React from 'react';
import { ArrowLeftRight, Swords } from 'lucide-react';
import type { HeroId, ItemId } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface QuickHotbarProps {
  hero: HeroId;
  hotbarSlots: ItemId[];
  selectedHotbarIndex: number;
  offHandItem: ItemId | null;
  itemCounts: Record<ItemId, number>;
  playerBlockY: number;
  isUnderground: boolean;
  onSelectSlot: (index: number) => void;
  onSwapHands: () => void;
  onTriggerOffHand: () => void;
  onTriggerBothHands: () => void;
}

function getShortItemLabel(id: ItemId | null, _hero: HeroId): string {
  if (!id) return 'Empty';
  const labels: Partial<Record<ItemId, string>> = {
    weapon: 'Broadsword',
    ironGreatsword: 'Iron Sword',
    runeblade: 'Runeblade',
    dragonblade: 'Dragonblade',
    starterPickaxe: 'Pickaxe',
    ironPickaxe: 'Iron Pick',
    mythrilPickaxe: 'Mythril Pick',
    wardenShield: 'Shield',
    mythrilPlate: 'Mythril Plate',
    tonic: 'Tonic',
    elixir: 'Elixir',
    candy: 'Candy',
    berry: 'Berries',
    wheat: 'Wheat',
    pumpkin: 'Pumpkin',
    rawMeat: 'Raw Meat',
    cookedMeat: 'Steak',
    bread: 'Bread',
    bone: 'Bone',
    wood: 'Wood Block',
    stone: 'Stone Block',
    grass: 'Grass Block',
    dirt: 'Dirt Block',
    coal: 'Coal',
    iron: 'Iron',
    goldOre: 'Gold',
    mythril: 'Mythril',
    herb: 'Herb',
    crystal: 'Crystal',
    hide: 'Hide',
    signet: 'Signet',
    dungeonKey: 'Key',
    campfireKit: 'Campfire',
    torchKit: 'Torch',
    cabinKit: 'Cabin',
    watchtowerKit: 'Tower',
    shrineKit: 'Shrine',
    bridgeKit: 'Bridge',
  };
  return labels[id] ?? id;
}

const PERMANENT_TOOL_ITEMS = new Set<ItemId>(['weapon', 'starterPickaxe']);

export const QuickHotbar: React.FC<QuickHotbarProps> = ({
  hero,
  hotbarSlots,
  selectedHotbarIndex,
  offHandItem,
  itemCounts,
  playerBlockY,
  isUnderground,
  onSelectSlot,
  onSwapHands,
  onTriggerOffHand,
  onTriggerBothHands,
}) => {
  const mainItem = hotbarSlots[selectedHotbarIndex] ?? 'starterPickaxe';
  const mainLabel = getShortItemLabel(mainItem, hero);
  const offLabel = getShortItemLabel(offHandItem, hero);

  const slots = Array.from({ length: 9 }, (_, i) => hotbarSlots[i] ?? 'starterPickaxe');

  return (
    <div
      className="pointer-events-auto flex flex-col items-center gap-1 max-w-[calc(100vw-16px)]"
      data-testid="quick-hotbar"
    >
      <div className="hud-panel px-2.5 py-0.5 rounded-lg text-[10px] sm:text-[11px] flex items-center gap-2 text-stone-300 border-stone-700/80">
        <span className="truncate max-w-[110px] sm:max-w-none">
          <span className="text-sky-300 font-semibold">L:</span> {offLabel}
        </span>
        <span className="text-stone-600" aria-hidden="true">|</span>
        <span className="truncate max-w-[115px] sm:max-w-none">
          <span className="text-amber-300 font-semibold">R:</span> {mainLabel}
        </span>
        <span className="text-stone-600" aria-hidden="true">|</span>
        <span
          className={`font-numeric font-semibold whitespace-nowrap ${
            isUnderground ? 'text-cyan-300' : 'text-stone-300'
          }`}
          data-testid="player-depth-y"
        >
          Y:{playerBlockY}
        </span>
      </div>

      <div className="hud-panel p-1 sm:p-1.5 rounded-xl flex items-center gap-[2px] sm:gap-1 border-amber-500/35 shadow-xl">
        <button
          type="button"
          onClick={onTriggerOffHand}
          title={`Left Off-Hand (RMB / T): ${offLabel}`}
          aria-label={`Off-hand slot: ${offLabel}`}
          data-testid="hotbar-offhand"
          className="relative w-[27px] h-[27px] sm:w-11 sm:h-11 rounded-lg border border-sky-400/65 bg-sky-950/55 hover:bg-sky-900/60 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          {offHandItem ? (
            <ItemIcon id={offHandItem} className="w-4 h-4 sm:w-7 sm:h-7" />
          ) : (
            <span className="text-[9px] text-stone-500 font-semibold">—</span>
          )}
          <span className="absolute top-0.5 left-1 text-[8px] sm:text-[9px] font-bold text-sky-300 leading-none">
            L
          </span>
          {offHandItem && !PERMANENT_TOOL_ITEMS.has(offHandItem) && (
            <span
              className={`absolute bottom-0.5 right-0.5 px-0.5 rounded bg-stone-950/85 font-numeric text-[8px] sm:text-[9px] font-bold leading-tight ${
                (itemCounts[offHandItem] ?? 0) > 0 ? 'text-sky-200' : 'text-stone-500'
              }`}
            >
              {itemCounts[offHandItem] ?? 0}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onSwapHands}
          title="Swap Main & Off-Hand (Z)"
          aria-label="Swap Main and Off-Hand"
          data-testid="hotbar-swap"
          className="w-5 h-[27px] sm:w-8 sm:h-11 rounded-lg border border-stone-700/80 bg-stone-900/90 hover:bg-stone-800 text-stone-300 hover:text-amber-200 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeftRight className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" />
          <span className="hidden sm:inline text-[8px] font-bold leading-none text-stone-400">Z</span>
        </button>

        <div className="w-px h-5 sm:h-8 bg-stone-700/70 mx-0.5 shrink-0" aria-hidden="true" />

        {slots.map((itemId, idx) => {
          const isSelected = idx === selectedHotbarIndex;
          const count = itemCounts[itemId] ?? 0;
          const showQty = !PERMANENT_TOOL_ITEMS.has(itemId);
          const depleted = showQty && count <= 0;
          const label = getShortItemLabel(itemId, hero);

          return (
            <button
              key={`hb_${idx}`}
              type="button"
              onClick={() => onSelectSlot(idx)}
              title={`Slot ${idx + 1}: ${label}`}
              aria-label={`Hotbar slot ${idx + 1}: ${label}`}
              aria-pressed={isSelected}
              data-testid={`hotbar-slot-${idx + 1}`}
              className={`relative w-[27px] h-[27px] sm:w-11 sm:h-11 rounded-lg border flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                isSelected
                  ? 'border-amber-400 bg-amber-950/75 ring-1 ring-amber-400/60 -translate-y-0.5'
                  : 'border-stone-700/80 bg-stone-900/85 hover:border-amber-500/50 hover:bg-stone-800/90'
              } ${depleted ? 'opacity-50' : ''}`}
            >
              <ItemIcon id={itemId} className="w-4 h-4 sm:w-7 sm:h-7" />
              <span
                className={`absolute top-0.5 left-0.5 sm:left-1 font-numeric text-[7px] sm:text-[9px] font-bold leading-none ${
                  isSelected ? 'text-amber-300' : 'text-stone-400'
                }`}
              >
                {idx + 1}
              </span>
              {showQty && (
                <span
                  className={`absolute bottom-0.5 right-0.5 px-0.5 rounded bg-stone-950/85 font-numeric text-[7px] sm:text-[9px] font-bold leading-tight ${
                    count > 0 ? 'text-amber-200' : 'text-stone-500'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={onTriggerBothHands}
          title="Use Both Hands Together (Y)"
          aria-label="Use both hands together"
          data-testid="hotbar-both"
          className="flex w-[26px] h-[27px] sm:w-9 sm:h-11 rounded-lg border border-amber-500/40 bg-amber-950/45 hover:bg-amber-900/60 text-amber-200 flex-col items-center justify-center sm:gap-0.5 transition-colors cursor-pointer shrink-0 ml-0.5"
        >
          <Swords className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          <span className="hidden sm:inline text-[8px] font-bold leading-none">Y</span>
        </button>
      </div>
    </div>
  );
};
