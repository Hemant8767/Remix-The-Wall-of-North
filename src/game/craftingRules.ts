import type {
  CraftingBookDef,
  CraftingBookId,
  CraftingRecipe,
  ItemId,
} from './types';
import { CRAFTING_BOOKS, CRAFTING_RECIPES } from './worldData';

export const DEFAULT_DISCOVERED_RECIPES: readonly string[] = [
  'craft_cooked_meat',
  'craft_bread',
  'craft_torch',
  'craft_campfire',
];

export type RecipeDiscoveryFilter = 'all' | 'discovered' | 'undiscovered';

export interface IngredientHint {
  itemId: ItemId;
  known: boolean;
  label: string;
  sourceClue: string;
  requiredQty: number;
}

export interface RecipeBookEntry {
  recipe: CraftingRecipe;
  book: CraftingBookDef;
  discovered: boolean;
  bookUnlocked: boolean;
  canAfford: boolean;
  silhouetteTitle: string;
  mysterySummary: string;
  unlockHint: string;
  ingredientHints: IngredientHint[];
  knownIngredientCount: number;
  totalIngredientCount: number;
}

export interface RecipeDiscoverySummary {
  discoveredCount: number;
  undiscoveredCount: number;
  totalCount: number;
  completionPct: number;
}

const MATERIAL_CLUES: Record<ItemId, { label: string; obscuredLabel: string; sourceClue: string }> = {
  wood: {
    label: 'Wood',
    obscuredLabel: 'Forest Timber',
    sourceClue: 'Chop trees across plains & forests',
  },
  stone: {
    label: 'Stone',
    obscuredLabel: 'Quarried Rock',
    sourceClue: 'Mine stone layers underground or cliffs',
  },
  coal: {
    label: 'Coal',
    obscuredLabel: 'Combustible Mineral',
    sourceClue: 'Mine upper cave seams (Y: 110–145)',
  },
  iron: {
    label: 'Iron Ore',
    obscuredLabel: 'Forged Metal Ore',
    sourceClue: 'Mine mid-depth cave veins (Y: 75–135)',
  },
  goldOre: {
    label: 'Gold Ore',
    obscuredLabel: 'Precious Vein Ore',
    sourceClue: 'Mine deep caverns or clear Dungeon Gates',
  },
  mythril: {
    label: 'Mythril',
    obscuredLabel: 'Abyssal Deep Ore',
    sourceClue: 'Mine deepest strata (Y < 55) or Rare+ Dungeons',
  },
  herb: {
    label: 'Highland Herb',
    obscuredLabel: 'Medicinal Flora',
    sourceClue: 'Forage highland meadows & valley shrines',
  },
  crystal: {
    label: 'Mana Crystal',
    obscuredLabel: 'Resonant Shard',
    sourceClue: 'Harvest deep crystal seams & Dungeon chests',
  },
  hide: {
    label: 'Beast Hide',
    obscuredLabel: 'Tanned Pelt',
    sourceClue: 'Hunt wild boars, wolves, or deer',
  },
  rawMeat: {
    label: 'Raw Meat',
    obscuredLabel: 'Fresh Cut',
    sourceClue: 'Hunt wildlife on the plains',
  },
  wheat: {
    label: 'Wheat',
    obscuredLabel: 'Harvest Grain',
    sourceClue: 'Gather golden wheat fields near the village',
  },
  bone: {
    label: 'Bone',
    obscuredLabel: 'Fossil Fragment',
    sourceClue: 'Dropped by cave beasts & predators',
  },
  berry: {
    label: 'Wild Berry',
    obscuredLabel: 'Foraged Fruit',
    sourceClue: 'Pick bushes along woodland trails',
  },
  signet: {
    label: 'Iron Hand Signet',
    obscuredLabel: 'Bandit Crest Relic',
    sourceClue: 'Defeat Iron Hand bandits at Sovyong Pass',
  },
  weapon: { label: 'Steel Blade', obscuredLabel: 'Basic Blade', sourceClue: 'Starter weapon' },
  ironGreatsword: { label: 'Iron Greatsword', obscuredLabel: 'Heavy Blade', sourceClue: 'Smithing forge' },
  runeblade: { label: 'Abyssal Runeblade', obscuredLabel: 'Rune Blade', sourceClue: 'Arcane forge' },
  dragonblade: { label: 'Monarch Dragonblade', obscuredLabel: 'Dragon Blade', sourceClue: 'Arcane forge' },
  starterPickaxe: { label: 'Stone Pickaxe', obscuredLabel: 'Basic Pick', sourceClue: 'Starter tool' },
  ironPickaxe: { label: 'Iron Pickaxe', obscuredLabel: 'Tempered Pick', sourceClue: 'Woodcraft forge' },
  mythrilPickaxe: { label: 'Mythril Pickaxe', obscuredLabel: 'Deep Pick', sourceClue: 'Smithing forge' },
  wardenShield: { label: 'Warden Shield', obscuredLabel: 'Heavy Buckler', sourceClue: 'Smithing forge' },
  mythrilPlate: { label: 'Mythril Plate', obscuredLabel: 'Abyssal Armor', sourceClue: 'Smithing forge' },
  tonic: { label: 'Crimson Tonic', obscuredLabel: 'Red Vial', sourceClue: 'Alchemy brew' },
  elixir: { label: 'Mana Elixir', obscuredLabel: 'Arcane Vial', sourceClue: 'Alchemy brew' },
  candy: { label: 'Sugar Candy', obscuredLabel: 'Sweet Treat', sourceClue: 'Village merchant' },
  pumpkin: { label: 'Pumpkin', obscuredLabel: 'Autumn Gourd', sourceClue: 'Harvest farms' },
  cookedMeat: { label: 'Roasted Steak', obscuredLabel: 'Seared Ration', sourceClue: 'Campfire roast' },
  bread: { label: 'Hearth Bread', obscuredLabel: 'Baked Loaf', sourceClue: 'Oven bake' },
  grass: { label: 'Turf Block', obscuredLabel: 'Surface Soil', sourceClue: 'Dig surface layer' },
  dirt: { label: 'Dirt Block', obscuredLabel: 'Topsoil', sourceClue: 'Dig upper terrain' },
  dungeonKey: { label: 'Gate Key', obscuredLabel: 'Resonant Key', sourceClue: 'Arcane craft' },
  campfireKit: { label: 'Campfire Kit', obscuredLabel: 'Hearth Kit', sourceClue: 'Woodcraft' },
  torchKit: { label: 'Torch Kit', obscuredLabel: 'Light Kit', sourceClue: 'Woodcraft' },
  cabinKit: { label: 'Cabin Kit', obscuredLabel: 'Shelter Kit', sourceClue: 'Woodcraft' },
  watchtowerKit: { label: 'Watchtower Kit', obscuredLabel: 'Tower Kit', sourceClue: 'Smithing' },
  shrineKit: { label: 'Shrine Kit', obscuredLabel: 'Altar Kit', sourceClue: 'Alchemy' },
  bridgeKit: { label: 'Bridge Kit', obscuredLabel: 'Span Kit', sourceClue: 'Woodcraft' },
};

const RECIPE_MYSTERY_CLUES: Record<string, { silhouetteTitle: string; mysterySummary: string }> = {
  craft_cooked_meat: {
    silhouetteTitle: 'Charred Camp Ration',
    mysterySummary: 'A hearty wilderness meal seared over timber embers.',
  },
  craft_bread: {
    silhouetteTitle: 'Golden Hearth Loaf',
    mysterySummary: 'Simple frontier staple baked from milled harvest grain.',
  },
  craft_torch: {
    silhouetteTitle: 'Expedition Beacon',
    mysterySummary: 'Illuminates dark cavern shafts and marks underground paths.',
  },
  craft_campfire: {
    silhouetteTitle: 'Pioneer Hearth Ring',
    mysterySummary: 'A warm stone-ringed fire for cooking and resting afield.',
  },
  craft_bridge: {
    silhouetteTitle: 'Outpost Crossing Blueprint',
    mysterySummary: 'Structural timber span designed to cross wide ravines and streams.',
  },
  craft_cabin: {
    silhouetteTitle: 'Frontier Dwelling Blueprint',
    mysterySummary: 'Full-scale timber shelter large enough to step inside and rest.',
  },
  craft_iron_pickaxe: {
    silhouetteTitle: 'Tempered Excavation Tool',
    mysterySummary: 'Reinforced metal mining head for faster cave extraction and bonus ore.',
  },
  craft_mythril_pickaxe: {
    silhouetteTitle: 'Abyssal Master Pick',
    mysterySummary: 'Deep-strata pickaxe able to shatter dense stone and golems swiftly.',
  },
  craft_greatsword: {
    silhouetteTitle: 'Heavy Forged Blade',
    mysterySummary: 'Broad two-handed steel weapon built to cleave bandits and beasts.',
  },
  craft_shield: {
    silhouetteTitle: 'Bastion Armament',
    mysterySummary: 'Heavy defensive gear that permanently fortifies your vitality.',
  },
  craft_mythril_plate: {
    silhouetteTitle: 'Subterranean Sovereign Armor',
    mysterySummary: 'Rare deep-ore cuirass granting formidable durability in dungeons.',
  },
  craft_watchtower: {
    silhouetteTitle: 'Fortified Lookout Blueprint',
    mysterySummary: 'Tall stone defensive spire crowned with an expedition brazier.',
  },
  craft_tonic: {
    silhouetteTitle: 'Crimson Restorative Draught',
    mysterySummary: 'Alchemical field flask distilled from wild herbs and berries.',
  },
  craft_elixir: {
    silhouetteTitle: 'Luminous Arcane Flask',
    mysterySummary: 'Concentrated crystal infusion restoring high vitality and stamina.',
  },
  craft_shrine: {
    silhouetteTitle: 'Sanctuary Altar Blueprint',
    mysterySummary: 'Sacred crystal monument that fully restores health upon interaction.',
  },
  craft_runeblade: {
    silhouetteTitle: 'Awakened Mana Weapon',
    mysterySummary: 'Crystal-etched sword surging with resonant power from dungeon raids.',
  },
  craft_dragonblade: {
    silhouetteTitle: 'S-Rank Monarch Relic Blade',
    mysterySummary: 'Apex mythril-and-crystal armament forged for dungeon sovereigns.',
  },
  craft_gatekey: {
    silhouetteTitle: 'Resonant Rift Artifact',
    mysterySummary: 'Attuned key boosting coin and rare ore spoils from cleared gates.',
  },
};

const SELLER_LABELS: Record<string, string> = {
  torin: 'Blacksmith Torin',
  mira: 'Healer Mira',
  orin: 'Scholar Orin',
};

export function normalizeDiscoveredRecipes(ids?: readonly string[] | null): string[] {
  const validIds = new Set(CRAFTING_RECIPES.map((r) => r.id));
  const merged = new Set<string>(DEFAULT_DISCOVERED_RECIPES);
  if (Array.isArray(ids)) {
    for (const id of ids) {
      if (typeof id === 'string' && validIds.has(id)) {
        merged.add(id);
      }
    }
  }
  return Array.from(merged);
}

export function getBookById(bookId: CraftingBookId): CraftingBookDef {
  return CRAFTING_BOOKS.find((b) => b.id === bookId) ?? CRAFTING_BOOKS[0];
}

export function buildRecipeBookEntries(params: {
  discoveredRecipes: readonly string[];
  unlockedBooks: readonly CraftingBookId[];
  itemCounts: Partial<Record<ItemId, number>>;
}): RecipeBookEntry[] {
  const discoveredSet = new Set(normalizeDiscoveredRecipes(params.discoveredRecipes));
  const unlockedSet = new Set<CraftingBookId>(['woodcraft', ...params.unlockedBooks]);

  return CRAFTING_RECIPES.map((recipe) => {
    const book = getBookById(recipe.bookId);
    const discovered = discoveredSet.has(recipe.id);
    const bookUnlocked = unlockedSet.has(recipe.bookId);

    const ingredientEntries = Object.entries(recipe.ingredients) as Array<[ItemId, number]>;
    const canAfford = ingredientEntries.every(
      ([matId, req]) => (params.itemCounts[matId] ?? 0) >= (req ?? 0),
    );

    const ingredientHints: IngredientHint[] = ingredientEntries.map(([matId, req]) => {
      const owned = params.itemCounts[matId] ?? 0;
      const meta = MATERIAL_CLUES[matId] ?? {
        label: matId,
        obscuredLabel: 'Unknown Material',
        sourceClue: 'Explore the realm to gather this material',
      };
      const known = discovered || owned > 0;
      return {
        itemId: matId,
        known,
        label: discovered || owned > 0 ? meta.label : meta.obscuredLabel,
        sourceClue: meta.sourceClue,
        requiredQty: req ?? 0,
      };
    });

    const knownIngredientCount = ingredientHints.filter((h) => h.known).length;
    const mystery = RECIPE_MYSTERY_CLUES[recipe.id] ?? {
      silhouetteTitle: `Undiscovered ${recipe.category} Blueprint`,
      mysterySummary: 'Gather unfamiliar materials or study advanced codices to uncover this blueprint.',
    };

    const sellerName = book.sellerNpc ? SELLER_LABELS[book.sellerNpc] ?? book.sellerNpc : null;
    const unlockHint = discovered
      ? `Recorded in ${book.title}. Ready to craft at the Workbench.`
      : bookUnlocked
        ? `${book.title} is unlocked — craft this item once at the Workbench to reveal its full entry.`
        : sellerName
          ? `Learn "${book.title}" (${book.costCoins}c from ${sellerName} or Codex Shelf), then craft to reveal.`
          : `Requires "${book.title}" — craft once to reveal.`;

    return {
      recipe,
      book,
      discovered,
      bookUnlocked,
      canAfford,
      silhouetteTitle: mystery.silhouetteTitle,
      mysterySummary: mystery.mysterySummary,
      unlockHint,
      ingredientHints,
      knownIngredientCount,
      totalIngredientCount: ingredientHints.length,
    };
  });
}

export function filterRecipeBookEntries(
  entries: readonly RecipeBookEntry[],
  filter: RecipeDiscoveryFilter,
  category: CraftingRecipe['category'] | 'All',
): RecipeBookEntry[] {
  return entries.filter((entry) => {
    if (filter === 'discovered' && !entry.discovered) return false;
    if (filter === 'undiscovered' && entry.discovered) return false;
    if (category !== 'All' && entry.recipe.category !== category) return false;
    return true;
  });
}

export function summarizeRecipeDiscovery(
  entries: readonly RecipeBookEntry[],
): RecipeDiscoverySummary {
  const totalCount = entries.length;
  const discoveredCount = entries.filter((e) => e.discovered).length;
  const undiscoveredCount = totalCount - discoveredCount;
  const completionPct = totalCount > 0 ? Math.round((discoveredCount / totalCount) * 100) : 0;
  return {
    discoveredCount,
    undiscoveredCount,
    totalCount,
    completionPct,
  };
}
