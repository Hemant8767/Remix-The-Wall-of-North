import React, { useEffect, useMemo, useState } from 'react';
import { Anchor, BookMarked, BookOpen, Eye, Hammer, HelpCircle, Lock, Ship, Sparkles, Wrench, X } from 'lucide-react';
import {
  type RecipeDiscoveryFilter,
  buildRecipeBookEntries,
  filterRecipeBookEntries,
  summarizeRecipeDiscovery,
} from '../game/craftingRules';
import type { CraftingBookId, CraftingRecipe, HudSnapshot, ItemId } from '../game/types';
import { BOAT_CRAFT_TIERS, canCraftBoatTier, type BoatTierId } from '../game/worldAtlasRules';
import { CRAFTING_BOOKS, CRAFTING_RECIPES } from '../game/worldData';
import { ItemIcon } from './ItemIcon';

export type CraftingModalTab = 'workbench' | 'recipeBook' | 'shipyard';

interface CraftingModalProps {
  hud: HudSnapshot;
  initialTab?: CraftingModalTab;
  onClose: () => void;
  onCraftRecipe: (recipeId: string) => void;
  onBuyBook: (bookId: CraftingBookId) => void;
  onCraftBoat?: (tierId: BoatTierId) => void;
  onSummonBoat?: (tierId: BoatTierId) => void;
  onBuyPortRations?: (mode: 'coins' | 'wheat') => void;
  onRepairPortVessels?: () => void;
  onTravelToPort?: (portId: 'saltwind_port' | 'tidebreak_wharf' | 'riverford') => void;
}

const MAT_LABELS: Partial<Record<ItemId, string>> = {
  wood: 'Wood',
  stone: 'Stone',
  coal: 'Coal',
  iron: 'Iron',
  goldOre: 'Gold',
  mythril: 'Mythril',
  herb: 'Herb',
  crystal: 'Crystal',
  hide: 'Hide',
  rawMeat: 'Meat',
  wheat: 'Wheat',
  bone: 'Bone',
  berry: 'Berry',
  signet: 'Signet',
};

const CATEGORY_FILTERS: Array<CraftingRecipe['category'] | 'All'> = [
  'All',
  'Consumable',
  'Equipment',
  'Building',
  'Key',
];

export const CraftingModal: React.FC<CraftingModalProps> = ({
  hud,
  initialTab = 'workbench',
  onClose,
  onCraftRecipe,
  onBuyBook,
  onCraftBoat,
  onSummonBoat,
  onBuyPortRations,
  onRepairPortVessels,
  onTravelToPort,
}) => {
  const [activeTab, setActiveTab] = useState<CraftingModalTab>(initialTab);
  const [selectedBook, setSelectedBook] = useState<CraftingBookId | 'all'>('all');
  const [discoveryFilter, setDiscoveryFilter] = useState<RecipeDiscoveryFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CraftingRecipe['category'] | 'All'>('All');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const discoveredSet = useMemo(() => new Set(hud.discoveredRecipes), [hud.discoveredRecipes]);

  const visibleRecipes =
    selectedBook === 'all'
      ? CRAFTING_RECIPES
      : CRAFTING_RECIPES.filter((r) => r.bookId === selectedBook);

  const recipeBookEntries = useMemo(
    () =>
      buildRecipeBookEntries({
        discoveredRecipes: hud.discoveredRecipes,
        unlockedBooks: hud.unlockedBooks,
        itemCounts: hud.itemCounts,
      }),
    [hud.discoveredRecipes, hud.unlockedBooks, hud.itemCounts],
  );

  const discoverySummary = useMemo(
    () => summarizeRecipeDiscovery(recipeBookEntries),
    [recipeBookEntries],
  );

  const filteredBookEntries = useMemo(
    () => filterRecipeBookEntries(recipeBookEntries, discoveryFilter, categoryFilter),
    [recipeBookEntries, discoveryFilter, categoryFilter],
  );

  const jumpToWorkbenchBook = (bookId: CraftingBookId) => {
    setSelectedBook(bookId);
    setActiveTab('workbench');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="craft-modal-title"
    >
      <div className="hud-panel rounded-2xl max-w-4xl w-full p-5 text-stone-100 max-h-[88vh] overflow-y-auto border-emerald-500/35">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center shrink-0">
              {activeTab === 'workbench' ? (
                <Hammer className="w-5 h-5 text-emerald-300" />
              ) : activeTab === 'shipyard' ? (
                <Anchor className="w-5 h-5 text-sky-300" />
              ) : (
                <BookMarked className="w-5 h-5 text-amber-300" />
              )}
            </div>
            <div>
              <h2 id="craft-modal-title" className="font-display text-lg font-bold text-emerald-300">
                Craftsman’s Workbench &amp; Recipe Book
              </h2>
              <p className="text-[11px] text-stone-400">
                {activeTab === 'shipyard'
                  ? 'Craft hulls, launch owned craft, repair docked vessels & stock voyage rations'
                  : 'Forge gear & study undiscovered silhouettes with ingredient hints'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="tablist"
              aria-label="Crafting sections"
              className="flex items-center bg-stone-950/90 border border-stone-800 rounded-lg p-1 gap-1"
            >
              <button
                type="button"
                role="tab"
                data-testid="tab-workbench"
                aria-selected={activeTab === 'workbench'}
                onClick={() => setActiveTab('workbench')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  activeTab === 'workbench'
                    ? 'bg-emerald-600/30 text-emerald-200 border border-emerald-500/45'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Hammer className="w-3.5 h-3.5" />
                <span>Workbench</span>
              </button>
              <button
                type="button"
                role="tab"
                data-testid="tab-recipe-book"
                aria-selected={activeTab === 'recipeBook'}
                onClick={() => setActiveTab('recipeBook')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap font-numeric ${
                  activeTab === 'recipeBook'
                    ? 'bg-amber-600/25 text-amber-200 border border-amber-500/45'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <BookMarked className="w-3.5 h-3.5" />
                <span>
                  Recipe Book ({discoverySummary.discoveredCount}/{discoverySummary.totalCount})
                </span>
              </button>
              <button
                type="button"
                role="tab"
                data-testid="tab-shipyard"
                aria-selected={activeTab === 'shipyard'}
                onClick={() => setActiveTab('shipyard')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap font-numeric ${
                  activeTab === 'shipyard'
                    ? 'bg-sky-600/25 text-sky-200 border border-sky-500/45'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Anchor className="w-3.5 h-3.5" />
                <span>Shipyard ({hud.ownedBoats.length}/{BOAT_CRAFT_TIERS.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close workbench"
              className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Material Stock Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs text-stone-300 bg-stone-900/85 px-3.5 py-2.5 rounded-xl border border-stone-800 font-numeric mb-4">
          {(
            ['wood', 'stone', 'coal', 'iron', 'goldOre', 'mythril', 'crystal', 'rawMeat', 'wheat', 'herb', 'hide'] as const
          ).map((mat) => (
            <span key={mat} className="flex items-center gap-1">
              <ItemIcon id={mat} className="w-4 h-4" />
              <span>{MAT_LABELS[mat]}</span>
              <b className="text-amber-300">{hud.itemCounts[mat] ?? 0}</b>
            </span>
          ))}
          <span>
            Purse <b className="text-amber-300">{hud.coins}c</b>
          </span>
        </div>

        {activeTab === 'workbench' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Column: Crafting Books Shelf */}
            <div className="lg:col-span-5 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-amber-200">
                <span className="flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>
                    Codex Shelf ({hud.unlockedBooks.length}/{CRAFTING_BOOKS.length})
                  </span>
                </span>
                {selectedBook !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedBook('all')}
                    className="text-[11px] text-stone-400 hover:text-amber-200 cursor-pointer"
                  >
                    Show All Recipes
                  </button>
                )}
              </div>

              {CRAFTING_BOOKS.map((book) => {
                const unlocked = hud.unlockedBooks.includes(book.id);
                const isSelected = selectedBook === book.id;
                return (
                  <div
                    key={book.id}
                    className={`p-3 rounded-xl border transition-colors ${
                      unlocked
                        ? isSelected
                          ? 'bg-amber-950/35 border-amber-400/60'
                          : 'bg-stone-900/85 border-stone-700'
                        : 'bg-stone-950/85 border-stone-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                          {!unlocked && <Lock className="w-3 h-3 text-stone-400" />}
                          <span>{book.title}</span>
                        </div>
                        <div className="text-[11px] text-stone-400">{book.subtitle}</div>
                      </div>
                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => setSelectedBook(isSelected ? 'all' : book.id)}
                          className="px-2.5 py-1 rounded-md bg-stone-800 hover:bg-stone-700 text-[11px] text-amber-200 cursor-pointer whitespace-nowrap"
                        >
                          {isSelected ? 'All' : 'Filter'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onBuyBook(book.id)}
                          className="px-2.5 py-1 rounded-md bg-indigo-900/60 hover:bg-indigo-800/70 border border-indigo-400/40 text-[11px] text-indigo-100 font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Learn ({book.costCoins}c)
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-stone-300 mt-1.5 leading-relaxed">{book.description}</p>
                  </div>
                );
              })}
            </div>

            {/* Right Column: Craftable Blueprints */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
                <span>Workbench Blueprints ({visibleRecipes.length})</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('recipeBook')}
                  className="text-[11px] font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  Open Recipe Book →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visibleRecipes.map((rec) => {
                  const bookUnlocked = hud.unlockedBooks.includes(rec.bookId);
                  const discovered = discoveredSet.has(rec.id);
                  const canAfford = Object.entries(rec.ingredients).every(
                    ([k, req]) => (hud.itemCounts[k as ItemId] ?? 0) >= (req ?? 0),
                  );
                  return (
                    <div
                      key={rec.id}
                      className={`p-3.5 rounded-xl bg-stone-900/90 border flex flex-col justify-between gap-2.5 ${
                        bookUnlocked ? 'border-stone-700' : 'border-stone-800 opacity-65'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-lg bg-stone-950 border border-stone-800 flex items-center justify-center shrink-0 p-1">
                            <ItemIcon id={rec.outputId} className="w-8 h-8" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-sm text-emerald-200 truncate">
                              {rec.outputName} {rec.outputQty > 1 ? `x${rec.outputQty}` : ''}
                            </div>
                            <div className="text-[10px] text-stone-400">
                              {rec.category} · {discovered ? 'Recorded' : 'Undiscovered'}
                            </div>
                          </div>
                        </div>
                        <p className="text-xs text-stone-300 mt-2 leading-snug">{rec.description}</p>
                        <div className="flex flex-wrap gap-2 mt-2 text-[11px] font-numeric">
                          {Object.entries(rec.ingredients).map(([k, req]) => {
                            const have = hud.itemCounts[k as ItemId] ?? 0;
                            const need = req ?? 0;
                            return (
                              <span
                                key={k}
                                className={`flex items-center gap-1 ${have >= need ? 'text-emerald-300' : 'text-rose-300'}`}
                              >
                                <ItemIcon id={k as ItemId} className="w-4 h-4" />
                                <span>
                                  {have}/{need}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!bookUnlocked || !canAfford}
                        onClick={() => onCraftRecipe(rec.id)}
                        className="w-full py-1.5 rounded-lg bg-emerald-700/45 hover:bg-emerald-600/55 disabled:opacity-40 border border-emerald-500/45 text-emerald-100 text-xs font-semibold cursor-pointer"
                      >
                        {!bookUnlocked ? 'Book Locked' : canAfford ? 'Craft Now' : 'Need Materials'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : activeTab === 'shipyard' ? (
          /* Shipyard & Boat Crafting Tab */
          <div className="space-y-4" data-testid="shipyard-panel">
            <div className="p-3.5 rounded-xl bg-stone-900/90 border border-sky-500/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-sky-200 flex items-center gap-1.5">
                    <Ship className="w-4 h-4 text-sky-300" />
                    <span>Harbor Services &amp; Provisioning</span>
                  </div>
                  <p className="text-[11px] text-stone-400">
                    Restore vessel hulls &amp; full supplies at port, or stock rations for open-sea voyages.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 font-numeric">
                  <button
                    type="button"
                    data-testid="shipyard-repair-btn"
                    onClick={() => onRepairPortVessels?.()}
                    disabled={!onRepairPortVessels}
                    className="px-3 py-1.5 rounded-lg bg-sky-700/45 hover:bg-sky-600/55 disabled:opacity-40 border border-sky-400/45 text-sky-100 text-xs font-semibold cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Repair &amp; Provision Fleet</span>
                  </button>
                  <button
                    type="button"
                    data-testid="shipyard-buy-rations-coins"
                    onClick={() => onBuyPortRations?.('coins')}
                    disabled={!onBuyPortRations || hud.coins < 6}
                    className="px-3 py-1.5 rounded-lg bg-amber-700/40 hover:bg-amber-600/50 disabled:opacity-40 border border-amber-400/45 text-amber-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Buy Rations (6c)
                  </button>
                  <button
                    type="button"
                    data-testid="shipyard-buy-rations-wheat"
                    onClick={() => onBuyPortRations?.('wheat')}
                    disabled={!onBuyPortRations || (hud.itemCounts.wheat ?? 0) < 2}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700/40 hover:bg-emerald-600/50 disabled:opacity-40 border border-emerald-400/45 text-emerald-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Trade 2 Wheat
                  </button>
                </div>
              </div>
              {onTravelToPort && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-800/80">
                  <span className="text-[11px] font-semibold text-stone-300 mr-1">Go to Port / Slip:</span>
                  <button
                    type="button"
                    data-testid="shipyard-goto-saltwind"
                    onClick={() => onTravelToPort('saltwind_port')}
                    className="px-2.5 py-1 rounded-md bg-sky-900/50 hover:bg-sky-800/60 border border-sky-400/40 text-sky-100 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Saltwind Harbor
                  </button>
                  <button
                    type="button"
                    data-testid="shipyard-goto-tidebreak"
                    onClick={() => onTravelToPort('tidebreak_wharf')}
                    className="px-2.5 py-1 rounded-md bg-sky-900/50 hover:bg-sky-800/60 border border-sky-400/40 text-sky-100 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Tidebreak Wharf
                  </button>
                  <button
                    type="button"
                    data-testid="shipyard-goto-riverford"
                    onClick={() => onTravelToPort('riverford')}
                    className="px-2.5 py-1 rounded-md bg-emerald-900/45 hover:bg-emerald-800/55 border border-emerald-400/40 text-emerald-100 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Riverford Boat Slip
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {BOAT_CRAFT_TIERS.map((tier) => {
                const check = canCraftBoatTier(tier, hud.itemCounts, hud.ownedBoats);
                const isActive = hud.activeCraftedBoatTier === tier.id;
                const isShip = tier.vesselKind === 'ship';
                return (
                  <div
                    key={tier.id}
                    data-testid={`boat-tier-${tier.id}`}
                    className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                      isActive
                        ? 'bg-sky-950/35 border-sky-400/60'
                        : check.alreadyOwned
                          ? 'bg-stone-900/90 border-emerald-500/35'
                          : 'bg-stone-900/80 border-stone-700'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                              isShip
                                ? 'bg-sky-950/70 border-sky-500/40 text-sky-300'
                                : 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                            }`}
                          >
                            {isShip ? <Ship className="w-5 h-5" /> : <Anchor className="w-5 h-5" />}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-stone-100 truncate">{tier.name}</div>
                            <div className="text-[11px] text-stone-400 font-numeric whitespace-nowrap">
                              {isShip ? 'Ship' : 'Boat'} · {tier.topSpeedKnots.toFixed(1)} kt · Draft {tier.minDraftM.toFixed(1)}m
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-semibold uppercase tracking-wide shrink-0 ${
                            isActive ? 'text-sky-300' : check.alreadyOwned ? 'text-emerald-300' : 'text-stone-400'
                          }`}
                        >
                          {isActive ? 'Active' : check.alreadyOwned ? 'Owned' : 'Blueprint'}
                        </span>
                      </div>

                      <p className="text-xs text-stone-300 leading-snug">{tier.desc}</p>

                      {!check.alreadyOwned && (
                        <div className="flex flex-wrap gap-2.5 pt-1 text-[11px] font-numeric">
                          {Object.entries(tier.ingredients).map(([k, req]) => {
                            const have = hud.itemCounts[k as ItemId] ?? 0;
                            const need = req ?? 0;
                            return (
                              <span
                                key={k}
                                className={`flex items-center gap-1 ${have >= need ? 'text-emerald-300' : 'text-rose-300'}`}
                              >
                                <ItemIcon id={k as ItemId} className="w-4 h-4" />
                                <span>
                                  {MAT_LABELS[k as ItemId] ?? k} {have}/{need}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {check.alreadyOwned ? (
                      <button
                        type="button"
                        data-testid={`summon-boat-${tier.id}`}
                        onClick={() => onSummonBoat?.(tier.id)}
                        disabled={!onSummonBoat}
                        className={`w-full py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                          isActive
                            ? 'bg-sky-600/35 hover:bg-sky-500/45 border-sky-400/55 text-sky-100'
                            : 'bg-emerald-700/40 hover:bg-emerald-600/50 border-emerald-500/45 text-emerald-100'
                        }`}
                      >
                        {isActive ? 'Launch / Re-Berth Active Vessel' : 'Switch & Launch Vessel'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid={`craft-boat-${tier.id}`}
                        disabled={!check.allowed || !onCraftBoat}
                        onClick={() => onCraftBoat?.(tier.id)}
                        className="w-full py-1.5 rounded-lg bg-amber-600/35 hover:bg-amber-500/45 disabled:opacity-40 border border-amber-400/50 text-amber-100 text-xs font-semibold cursor-pointer"
                      >
                        {check.allowed ? 'Craft Vessel' : 'Need Materials'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Dedicated Recipe Book Tab */
          <div className="space-y-4" data-testid="recipe-book-panel">
            {/* Progress & Filter Header */}
            <div className="p-3.5 rounded-xl bg-stone-900/90 border border-stone-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-stone-200 font-semibold flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    Compendium Mastery ·{' '}
                    <span className="font-numeric text-amber-300" data-testid="recipe-discovery-count">
                      {discoverySummary.discoveredCount} / {discoverySummary.totalCount} Discovered ({discoverySummary.completionPct}%)
                    </span>
                  </span>
                </div>
                <span className="text-[11px] text-stone-400">
                  Craft undiscovered blueprints or study codices to reveal every silhouette
                </span>
              </div>

              <div className="h-2 rounded-full bg-stone-950 border border-stone-800 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${discoverySummary.completionPct}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1" role="group" aria-label="Filter by discovery state">
                  {(
                    [
                      { id: 'all', label: `All (${discoverySummary.totalCount})` },
                      { id: 'undiscovered', label: `Undiscovered (${discoverySummary.undiscoveredCount})` },
                      { id: 'discovered', label: `Discovered (${discoverySummary.discoveredCount})` },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`filter-discovery-${item.id}`}
                      onClick={() => setDiscoveryFilter(item.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer font-numeric ${
                        discoveryFilter === item.id
                          ? 'bg-amber-600/25 text-amber-200 border border-amber-500/45'
                          : 'bg-stone-950/70 text-stone-400 hover:text-stone-200 border border-stone-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by category">
                  {CATEGORY_FILTERS.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                        categoryFilter === cat
                          ? 'bg-emerald-600/25 text-emerald-200 border border-emerald-500/45'
                          : 'bg-stone-950/70 text-stone-400 hover:text-stone-200 border border-stone-800'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredBookEntries.length === 0 ? (
              <div className="p-8 rounded-xl bg-stone-900/70 border border-stone-800 text-center space-y-2">
                <p className="text-sm font-medium text-stone-300">No recipes match the current filters.</p>
                <button
                  type="button"
                  onClick={() => {
                    setDiscoveryFilter('all');
                    setCategoryFilter('All');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs text-amber-200 cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredBookEntries.map((entry) => {
                  const { recipe, book, discovered, bookUnlocked, canAfford } = entry;
                  return (
                    <div
                      key={recipe.id}
                      data-testid={`recipe-entry-${recipe.id}`}
                      data-discovered={discovered ? 'true' : 'false'}
                      className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                        discovered
                          ? 'bg-stone-900/90 border-emerald-500/30'
                          : 'bg-stone-950/90 border-stone-800'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start gap-3">
                          <div
                            className={`relative w-12 h-12 rounded-xl flex items-center justify-center shrink-0 p-1.5 border ${
                              discovered
                                ? 'bg-stone-950 border-emerald-500/35'
                                : 'bg-stone-900/90 border-stone-700/70'
                            }`}
                          >
                            {discovered ? (
                              <ItemIcon id={recipe.outputId} className="w-9 h-9" />
                            ) : (
                              <div
                                data-testid={`silhouette-${recipe.id}`}
                                aria-label={`Undiscovered silhouette for ${entry.silhouetteTitle}`}
                                className="w-9 h-9 flex items-center justify-center select-none pointer-events-none brightness-0 invert opacity-25"
                              >
                                <ItemIcon id={recipe.outputId} className="w-9 h-9" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div
                              className={`font-semibold text-sm flex items-center gap-1.5 ${
                                discovered ? 'text-emerald-200' : 'text-stone-200'
                              }`}
                            >
                              {!discovered && (
                                <HelpCircle
                                  aria-hidden="true"
                                  className="w-3.5 h-3.5 text-amber-300/80 shrink-0"
                                />
                              )}
                              <span className="truncate">
                                {discovered
                                  ? `${recipe.outputName}${recipe.outputQty > 1 ? ` x${recipe.outputQty}` : ''}`
                                  : `??? · ${entry.silhouetteTitle}`}
                              </span>
                            </div>
                            <div className="text-[11px] text-stone-400">
                              {recipe.category} · {book.title} · {discovered ? 'Discovered' : 'Silhouette'}
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-stone-300 leading-relaxed">
                          {discovered ? recipe.description : entry.mysterySummary}
                        </p>

                        {/* Ingredients or Progressive Ingredient Hints */}
                        {discovered ? (
                          <div className="flex flex-wrap gap-2.5 pt-1 text-[11px] font-numeric">
                            {entry.ingredientHints.map((hint) => {
                              const have = hud.itemCounts[hint.itemId] ?? 0;
                              return (
                                <span
                                  key={hint.itemId}
                                  className={`flex items-center gap-1 ${
                                    have >= hint.requiredQty ? 'text-emerald-300' : 'text-rose-300'
                                  }`}
                                >
                                  <ItemIcon id={hint.itemId} className="w-4 h-4" />
                                  <span>
                                    {hint.label} {have}/{hint.requiredQty}
                                  </span>
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="rounded-lg bg-stone-900/75 border border-stone-800/90 p-2.5 space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-200/90 font-numeric">
                              <span>
                                Ingredient Hints ({entry.knownIngredientCount}/{entry.totalIngredientCount} Recognized)
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              {entry.ingredientHints.map((hint) => {
                                const owned = hud.itemCounts[hint.itemId] ?? 0;
                                return (
                                  <div key={hint.itemId} className="text-[11px] leading-snug">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <ItemIcon
                                          id={hint.itemId}
                                          className={`w-3.5 h-3.5 shrink-0 ${
                                            hint.known ? '' : 'brightness-0 invert opacity-30'
                                          }`}
                                        />
                                        <span
                                          className={`truncate ${
                                            hint.known ? 'text-amber-200 font-medium' : 'text-stone-300 font-medium'
                                          }`}
                                        >
                                          {hint.label}
                                        </span>
                                      </div>
                                      <span className="text-stone-400 shrink-0 font-numeric">
                                        {hint.known ? `? req · Have ${owned}` : '? req · Unknown'}
                                      </span>
                                    </div>
                                    {!hint.known && (
                                      <div className="text-[10px] text-stone-400 pl-5 mt-0.5">
                                        Hint: {hint.sourceClue}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-stone-800/80 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-stone-400 leading-snug flex-1">
                          {entry.unlockHint}
                        </span>
                        {discovered ? (
                          bookUnlocked && canAfford ? (
                            <button
                              type="button"
                              onClick={() => onCraftRecipe(recipe.id)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-700/45 hover:bg-emerald-600/55 border border-emerald-500/45 text-emerald-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Craft Now
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => jumpToWorkbenchBook(book.id)}
                              className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-medium cursor-pointer whitespace-nowrap flex items-center gap-1"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Workbench</span>
                            </button>
                          )
                        ) : bookUnlocked ? (
                          canAfford ? (
                            <button
                              type="button"
                              onClick={() => onCraftRecipe(recipe.id)}
                              data-testid={`discover-craft-${recipe.id}`}
                              className="px-3 py-1.5 rounded-lg bg-amber-600/35 hover:bg-amber-500/45 border border-amber-400/50 text-amber-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Craft to Discover
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => jumpToWorkbenchBook(book.id)}
                              className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-medium cursor-pointer whitespace-nowrap"
                            >
                              Open in Workbench
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() => onBuyBook(book.id)}
                            disabled={hud.coins < book.costCoins}
                            className="px-3 py-1.5 rounded-lg bg-indigo-900/60 hover:bg-indigo-800/70 disabled:opacity-45 border border-indigo-400/40 text-indigo-100 text-xs font-semibold cursor-pointer whitespace-nowrap font-numeric"
                          >
                            Unlock ({book.costCoins}c)
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
