import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DISCOVERED_RECIPES,
  buildRecipeBookEntries,
  filterRecipeBookEntries,
  normalizeDiscoveredRecipes,
  summarizeRecipeDiscovery,
} from './craftingRules';
import { CRAFTING_RECIPES } from './worldData';

test('normalizeDiscoveredRecipes always preserves starter recipes and drops invalid IDs', () => {
  const normalized = normalizeDiscoveredRecipes(['craft_iron_pickaxe', 'nonexistent_recipe']);
  for (const starter of DEFAULT_DISCOVERED_RECIPES) {
    assert.equal(normalized.includes(starter), true);
  }
  assert.equal(normalized.includes('craft_iron_pickaxe'), true);
  assert.equal(normalized.includes('nonexistent_recipe'), false);
});

test('undiscovered recipes conceal missing ingredients while hinting materials already in inventory', () => {
  const entries = buildRecipeBookEntries({
    discoveredRecipes: DEFAULT_DISCOVERED_RECIPES,
    unlockedBooks: ['woodcraft'],
    itemCounts: { wood: 4, iron: 0, stone: 2 },
  });

  const pickaxe = entries.find((e) => e.recipe.id === 'craft_iron_pickaxe');
  assert.ok(pickaxe);
  assert.equal(pickaxe.discovered, false);
  assert.equal(pickaxe.bookUnlocked, true);

  const ironHint = pickaxe.ingredientHints.find((h) => h.itemId === 'iron');
  const woodHint = pickaxe.ingredientHints.find((h) => h.itemId === 'wood');
  assert.ok(ironHint && woodHint);
  assert.equal(ironHint.known, false);
  assert.equal(ironHint.label, 'Forged Metal Ore');
  assert.equal(woodHint.known, true);
  assert.equal(woodHint.label, 'Wood');
});

test('discovering a recipe turns it from silhouette to full entry with all ingredients revealed', () => {
  const entries = buildRecipeBookEntries({
    discoveredRecipes: [...DEFAULT_DISCOVERED_RECIPES, 'craft_dragonblade'],
    unlockedBooks: ['woodcraft', 'arcane'],
    itemCounts: {},
  });

  const dragon = entries.find((e) => e.recipe.id === 'craft_dragonblade');
  assert.ok(dragon);
  assert.equal(dragon.discovered, true);
  assert.equal(dragon.ingredientHints.every((h) => h.known), true);
  assert.equal(dragon.knownIngredientCount, dragon.totalIngredientCount);
});

test('filterRecipeBookEntries and summarizeRecipeDiscovery compute accurate counts', () => {
  const entries = buildRecipeBookEntries({
    discoveredRecipes: DEFAULT_DISCOVERED_RECIPES,
    unlockedBooks: ['woodcraft'],
    itemCounts: {},
  });

  const summary = summarizeRecipeDiscovery(entries);
  assert.equal(summary.totalCount, CRAFTING_RECIPES.length);
  assert.equal(summary.discoveredCount, DEFAULT_DISCOVERED_RECIPES.length);
  assert.equal(summary.undiscoveredCount, CRAFTING_RECIPES.length - DEFAULT_DISCOVERED_RECIPES.length);

  const undiscoveredOnly = filterRecipeBookEntries(entries, 'undiscovered', 'All');
  assert.equal(undiscoveredOnly.length, summary.undiscoveredCount);

  const discoveredBuildings = filterRecipeBookEntries(entries, 'discovered', 'Building');
  assert.equal(discoveredBuildings.length, 2); // torchKit + campfireKit
});
