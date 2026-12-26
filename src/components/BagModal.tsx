import React, { useState } from 'react';
import { Backpack, Pickaxe, Shield, Sword, X } from 'lucide-react';
import type { HudSnapshot, ItemId } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface BagModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onUseInventoryItem: (itemId: ItemId) => void;
  onAssignHotbarSlot: (slotIndex: number, itemId: ItemId) => void;
  onEquipOffHand: (itemId: ItemId) => void;
}

const BAG_SLOT_COUNT = 24;

type BagFilter = 'All' | 'Equipment' | 'Consumable' | 'Building' | 'Resource';

export const BagModal: React.FC<BagModalProps> = ({
  hud,
  onClose,
  onUseInventoryItem,
  onAssignHotbarSlot,
  onEquipOffHand,
}) => {
  const [filter, setFilter] = useState<BagFilter>('All');
  const [selectedSlotId, setSelectedSlotId] = useState<ItemId | null>(null);

  const filledItems = hud.inventory.filter((it) => {
    if (it.quantity <= 0 && !it.equipped) return false;
    if (filter === 'All') return true;
    if (filter === 'Resource') return it.category === 'Resource' || it.category === 'Relic';
    return it.category === filter;
  });

  const bagSlots = Array.from({ length: BAG_SLOT_COUNT }, (_, idx) => filledItems[idx] ?? null);
  const activeSlot = filledItems.find((it) => it.id === selectedSlotId) ?? filledItems[0] ?? null;

  const weaponAtk =
    hud.equippedWeapon === 'dragonblade'
      ? '+24 ATK'
      : hud.equippedWeapon === 'runeblade'
        ? '+16 ATK'
        : hud.equippedWeapon === 'ironGreatsword'
          ? '+8 ATK'
          : 'Base ATK';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bag-modal-title"
    >
      <div className="hud-panel rounded-2xl max-w-3xl w-full p-5 text-stone-100 max-h-[88vh] overflow-y-auto border-amber-500/35">
        <div className="flex items-center justify-between gap-3 border-b border-stone-800 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center">
              <Backpack className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 id="bag-modal-title" className="font-display text-lg font-bold text-amber-300">
                Adventurer Satchel & Loadout
              </h2>
              <p className="text-[11px] text-stone-400 font-numeric">
                {filledItems.length}/{BAG_SLOT_COUNT} Occupied Slots · Click to inspect, double-click to use/equip
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close satchel"
            className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Left Hero Loadout Summary */}
          <div className="md:col-span-4 space-y-3">
            <div className="p-3.5 rounded-xl bg-stone-900/90 border border-stone-800 space-y-2.5">
              <div className="text-xs font-semibold text-amber-200 flex items-center justify-between">
                <span>
                  Moksh · Lv. {hud.level}
                </span>
                <span className="font-numeric text-amber-300">{hud.coins} Coins</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] font-numeric">
                <div className="p-2 rounded-lg bg-stone-950/90 border border-stone-800">
                  <div className="text-stone-400">Vitality</div>
                  <div className="text-emerald-300 font-bold">
                    {hud.hp}/{hud.maxHp} HP
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-stone-950/90 border border-stone-800">
                  <div className="text-stone-400">Hunger</div>
                  <div className="text-orange-300 font-bold">
                    {Math.round(hud.hunger)}/{hud.maxHunger}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-stone-950/90 border border-stone-800">
                  <div className="text-stone-400">Skill Power</div>
                  <div className="text-sky-300 font-bold">+{hud.bonusAttackDamage} ATK</div>
                </div>
                <div className="p-2 rounded-lg bg-stone-950/90 border border-stone-800">
                  <div className="text-stone-400">Tamed Pack</div>
                  <div className="text-emerald-300 font-bold">{hud.tamedPets.length}/3</div>
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-stone-950/85 border border-stone-800 flex items-center gap-2.5">
                <Sword className="w-4 h-4 text-amber-300 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-stone-400">Active Blade</div>
                  <div className="text-xs font-semibold text-stone-100 truncate">
                    {hud.equippedWeapon === 'dragonblade'
                      ? 'Monarch Dragonblade'
                      : hud.equippedWeapon === 'runeblade'
                        ? 'Abyssal Runeblade'
                        : hud.equippedWeapon === 'ironGreatsword'
                          ? 'Iron Greatsword'
                          : 'Northern Broadsword'}{' '}
                    <span className="text-amber-300">({weaponAtk})</span>
                  </div>
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-stone-950/85 border border-stone-800 flex items-center gap-2.5">
                <Pickaxe className="w-4 h-4 text-cyan-300 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-stone-400">Mining Pick · {hud.oresMined} Veins Mined</div>
                  <div className="text-xs font-semibold text-stone-100 truncate">
                    {hud.equippedPickaxe === 'mythrilPickaxe'
                      ? 'Mythril Pickaxe (3x)'
                      : hud.equippedPickaxe === 'ironPickaxe'
                        ? 'Iron Pickaxe (2x)'
                        : "Miner's Pickaxe (1x)"}
                  </div>
                </div>
              </div>
              {hud.itemCounts.wardenShield > 0 && (
                <div className="p-2 rounded-lg bg-emerald-950/35 border border-emerald-500/40 flex items-center gap-2 text-xs text-emerald-200">
                  <Shield className="w-4 h-4 shrink-0" />
                  <span>Warden Iron Shield (+30 Max HP)</span>
                </div>
              )}
              {hud.itemCounts.mythrilPlate > 0 && (
                <div className="p-2 rounded-lg bg-cyan-950/35 border border-cyan-500/40 flex items-center gap-2 text-xs text-cyan-200">
                  <Shield className="w-4 h-4 shrink-0" />
                  <span>Mythril Dragonplate (+60 Max HP)</span>
                </div>
              )}
            </div>

            {/* Category Filters */}
            <div className="flex flex-wrap gap-1.5">
              {(['All', 'Equipment', 'Consumable', 'Building', 'Resource'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilter(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border transition-colors ${
                    filter === cat
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                      : 'bg-stone-900/80 border-stone-800 text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Right 24-Slot Pure Icon Grid */}
          <div className="md:col-span-8 space-y-3">
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 p-3 rounded-2xl bg-stone-950/90 border border-stone-800/90">
              {bagSlots.map((slotItem, idx) => {
                if (!slotItem) {
                  return (
                    <div
                      key={`empty_${idx}`}
                      className="aspect-square rounded-xl bg-stone-900/45 border border-dashed border-stone-800/80 shadow-inner"
                      aria-label="Empty bag slot"
                    />
                  );
                }

                const isSelected = activeSlot?.id === slotItem.id;
                const hotbarIdx = hud.hotbarSlots.indexOf(slotItem.id);
                const isOffHand = hud.offHandItem === slotItem.id;
                return (
                  <button
                    key={slotItem.id}
                    type="button"
                    title={slotItem.name}
                    aria-label={`${slotItem.name} x${slotItem.quantity}`}
                    onClick={() => setSelectedSlotId(slotItem.id)}
                    onDoubleClick={() => {
                      if (slotItem.actionLabel) {
                        onUseInventoryItem(slotItem.id);
                        if (slotItem.buildKind) onClose();
                      }
                    }}
                    className={`relative aspect-square rounded-xl flex items-center justify-center p-2 transition-all cursor-pointer border shadow-inner focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      isSelected
                        ? 'bg-amber-950/55 border-amber-400 ring-1 ring-amber-400/50 scale-[1.03]'
                        : slotItem.equipped
                          ? 'bg-emerald-950/35 border-emerald-500/60 hover:border-emerald-400'
                          : 'bg-stone-900/90 border-stone-700/80 hover:border-amber-500/50 hover:bg-stone-800/90'
                    }`}
                  >
                    <ItemIcon id={slotItem.id} className="w-9 h-9 drop-shadow" />
                    {slotItem.equipped && (
                      <span className="absolute top-1 left-1 px-1 rounded bg-emerald-500/25 border border-emerald-400/50 text-[9px] font-bold text-emerald-200 leading-tight">
                        E
                      </span>
                    )}
                    {(hotbarIdx !== -1 || isOffHand) && (
                      <span className="absolute top-1 right-1 px-1 rounded bg-sky-500/25 border border-sky-400/50 font-numeric text-[9px] font-bold text-sky-200 leading-tight">
                        {isOffHand && hotbarIdx !== -1
                          ? `L·${hotbarIdx + 1}`
                          : isOffHand
                            ? 'L'
                            : `${hotbarIdx + 1}`}
                      </span>
                    )}
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-stone-950/90 border border-stone-700/80 font-numeric text-[10px] font-bold text-amber-200 leading-none">
                      {slotItem.quantity}
                    </span>
                  </button>
                );
              })}
            </div>

            {activeSlot && (
              <div className="p-3.5 rounded-xl bg-stone-900/90 border border-stone-700/80 flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-stone-950 border border-stone-700 flex items-center justify-center shrink-0 p-1.5">
                    <ItemIcon id={activeSlot.id} className="w-8 h-8" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-amber-200 truncate">{activeSlot.name}</span>
                      <span className="text-[11px] text-stone-400 shrink-0 font-numeric">
                        x{activeSlot.quantity}
                      </span>
                    </div>
                    <p className="text-xs text-stone-300 mt-0.5 leading-snug">{activeSlot.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  <button
                    type="button"
                    onClick={() => onAssignHotbarSlot(hud.selectedHotbarIndex, activeSlot.id)}
                    className="px-2.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-200 border border-amber-500/35 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Hotbar #{hud.selectedHotbarIndex + 1}
                  </button>
                  <button
                    type="button"
                    onClick={() => onEquipOffHand(activeSlot.id)}
                    className="px-2.5 py-2 rounded-xl bg-sky-950/70 hover:bg-sky-900/75 text-sky-200 border border-sky-400/40 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Off-Hand (L)
                  </button>
                  {activeSlot.actionLabel && (
                    <button
                      type="button"
                      onClick={() => {
                        onUseInventoryItem(activeSlot.id);
                        if (activeSlot.buildKind) onClose();
                      }}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      {activeSlot.actionLabel}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
