import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BEDROCK_Y,
  MAX_SURFACE_DEPTH,
  MIN_SURFACE_DEPTH,
  SURFACE_BASE_DEPTH,
  UNDERGROUND_BASE_DEPTH,
  computeBlockBreakDrops,
  computeOreHarvest,
  computeSurfaceTopBlockY,
  computeUndergroundTopBlockY,
  getPickaxeStats,
  getTerrainBlockStats,
  isPlaceableBlockItem,
  itemToPlaceableBlockKind,
  resolveTerrainBlockKind,
  snapToBlockGrid,
} from './miningRules';
import {
  DUNGEON_META,
  EMBERVEIN_CAVE_POS,
  HIGHLAND_CAVE_POS,
  LANDMARKS,
  SUNSCORCH_CAVE_POS,
  rollCaveDungeonRarity,
} from './worldData';

test('rollCaveDungeonRarity matches exact 50% / 10% / 1% / 0.10% / 0.0001% probabilities', () => {
  // Exact boundary checks
  assert.equal(rollCaveDungeonRarity(0), 'god');
  assert.equal(rollCaveDungeonRarity(0.0000005), 'god');
  assert.equal(rollCaveDungeonRarity(0.000001), 'legendary');
  assert.equal(rollCaveDungeonRarity(0.0010009), 'legendary');
  assert.equal(rollCaveDungeonRarity(0.001001), 'epic');
  assert.equal(rollCaveDungeonRarity(0.0110009), 'epic');
  assert.equal(rollCaveDungeonRarity(0.011001), 'rare');
  assert.equal(rollCaveDungeonRarity(0.1110009), 'rare');
  assert.equal(rollCaveDungeonRarity(0.111001), 'common');
  assert.equal(rollCaveDungeonRarity(0.6110009), 'common');
  assert.equal(rollCaveDungeonRarity(0.611001), null);
  assert.equal(rollCaveDungeonRarity(0.999999), null);

  // Uniform 1,000,000-sample sweep verifies exact rate counts
  const N = 1_000_000;
  const counts = { god: 0, legendary: 0, epic: 0, rare: 0, common: 0, none: 0 };
  for (let i = 0; i < N; i++) {
    const rank = rollCaveDungeonRarity((i + 0.5) / N);
    if (rank === null) counts.none++;
    else counts[rank]++;
  }
  assert.equal(counts.god, 1); // 0.0001%
  assert.equal(counts.legendary, 1000); // 0.10%
  assert.equal(counts.epic, 10_000); // 1%
  assert.equal(counts.rare, 100_000); // 10%
  assert.equal(counts.common, 500_000); // 50%
  assert.equal(counts.none, 388_999);
});

test('Hidden God-Level dungeon metadata and new cave landmarks exist', () => {
  assert.equal(DUNGEON_META.god.findRateLabel, '0.0001% Hidden Rate');
  assert.ok(DUNGEON_META.god.bossMaxHp > DUNGEON_META.legendary.bossMaxHp);
  assert.ok(DUNGEON_META.god.rewardCoins > DUNGEON_META.legendary.rewardCoins);

  const ids = new Set(LANDMARKS.map((l) => l.id));
  assert.ok(ids.has('highland_cave'));
  assert.ok(ids.has('embervein_cave'));
  assert.ok(ids.has('sunscorch_cave'));
  assert.equal(HIGHLAND_CAVE_POS.x, -24);
  assert.equal(EMBERVEIN_CAVE_POS.x, 82);
  assert.equal(SUNSCORCH_CAVE_POS.x, 112);
});

test('Pickaxe tiers scale mining power, bonus chance, and ore yields', () => {
  const starter = getPickaxeStats('starterPickaxe');
  const iron = getPickaxeStats('ironPickaxe');
  const mythril = getPickaxeStats('mythrilPickaxe');

  assert.equal(starter.miningPower, 1);
  assert.equal(iron.miningPower, 2);
  assert.equal(mythril.miningPower, 3);
  assert.ok(mythril.bonusChance > iron.bonusChance && iron.bonusChance > starter.bonusChance);
  assert.ok(mythril.golemDamageBonus > iron.golemDamageBonus);

  // Bonus roll triggered (< bonusChance) vs standard roll (>= bonusChance)
  const baseIron = computeOreHarvest('iron', 'ironPickaxe', 0.9);
  assert.equal(baseIron.bonusTriggered, false);
  assert.equal(baseIron.iron, 2);
  assert.equal(baseIron.stone, 1);

  const bonusMythril = computeOreHarvest('mythril', 'mythrilPickaxe', 0.25);
  assert.equal(bonusMythril.bonusTriggered, true);
  assert.equal(bonusMythril.mythril, 2);
  assert.equal(bonusMythril.crystal, 1);

  const bonusGold = computeOreHarvest('goldOre', 'ironPickaxe', 0.1);
  assert.equal(bonusGold.bonusTriggered, true);
  assert.equal(bonusGold.goldOre, 3);
  assert.equal(bonusGold.coins, 12);
});

test('Terrain block resolution allows 150-200 layer deep mining & placeable grass/dirt drops everywhere except y = 0 bedrock', () => {
  assert.equal(BEDROCK_Y, 0);
  assert.equal(MIN_SURFACE_DEPTH, 150);
  assert.equal(MAX_SURFACE_DEPTH, 200);
  assert.ok(SURFACE_BASE_DEPTH >= 150 && SURFACE_BASE_DEPTH <= 200);
  assert.ok(UNDERGROUND_BASE_DEPTH >= 150 && UNDERGROUND_BASE_DEPTH <= 200);
  assert.equal(snapToBlockGrid(2.6), 2);
  assert.equal(snapToBlockGrid(3.1), 4);
  assert.equal(computeSurfaceTopBlockY(-40), 150);
  assert.equal(computeSurfaceTopBlockY(50), 200);
  assert.equal(computeSurfaceTopBlockY(0.2), SURFACE_BASE_DEPTH);
  assert.equal(computeUndergroundTopBlockY(), UNDERGROUND_BASE_DEPTH);

  // Overworld strata: surface grass -> subsurface dirt -> deep stone/ore -> y=0 bedrock
  const topY = computeSurfaceTopBlockY(0.2); // 168
  assert.ok(topY >= 150 && topY <= 200);
  assert.equal(
    resolveTerrainBlockKind({
      worldX: 0,
      worldZ: 8,
      blockY: topY,
      surfaceTopBy: topY,
      biome: 'village',
      locationMode: 'world',
      worldSeed: 12345,
    }),
    'grass',
  );
  assert.equal(
    resolveTerrainBlockKind({
      worldX: 0,
      worldZ: 8,
      blockY: topY - 1,
      surfaceTopBy: topY,
      biome: 'village',
      locationMode: 'world',
      worldSeed: 12345,
    }),
    'dirt',
  );
  assert.equal(
    resolveTerrainBlockKind({
      worldX: 0,
      worldZ: 8,
      blockY: BEDROCK_Y,
      surfaceTopBy: topY,
      biome: 'village',
      locationMode: 'world',
      worldSeed: 12345,
    }),
    'bedrock',
  );

  // Interiors allow timber wood floor above y = 0, bedrock at y = 0
  assert.equal(
    resolveTerrainBlockKind({
      worldX: 0,
      worldZ: 0,
      blockY: 1,
      surfaceTopBy: 8,
      biome: 'village',
      locationMode: 'interior',
      worldSeed: 12345,
    }),
    'wood',
  );
  assert.equal(
    resolveTerrainBlockKind({
      worldX: 0,
      worldZ: 0,
      blockY: 0,
      surfaceTopBy: 8,
      biome: 'village',
      locationMode: 'cave',
      worldSeed: 12345,
    }),
    'bedrock',
  );

  // Bedrock is unbreakable and yields zero drops
  const bedrockStats = getTerrainBlockStats('bedrock');
  assert.equal(bedrockStats.breakable, false);
  const bedrockDrops = computeBlockBreakDrops('bedrock', 'mythrilPickaxe', 0.0);
  assert.equal(bedrockDrops.stone + bedrockDrops.wood + bedrockDrops.herb + bedrockDrops.coins, 0);

  // Breakable terrain blocks yield placeable grass/dirt/wood blocks
  const grassDrops = computeBlockBreakDrops('grass', 'starterPickaxe', 0.9);
  assert.equal(grassDrops.grass, 1);
  const dirtDrops = computeBlockBreakDrops('dirt', 'starterPickaxe', 0.9);
  assert.equal(dirtDrops.dirt, 1);
  const woodDrops = computeBlockBreakDrops('wood', 'ironPickaxe', 0.05);
  assert.equal(woodDrops.wood, 3);
  assert.equal(woodDrops.bonusTriggered, true);

  assert.equal(isPlaceableBlockItem('dirt'), true);
  assert.equal(isPlaceableBlockItem('grass'), true);
  assert.equal(isPlaceableBlockItem('torchKit'), true);
  assert.equal(isPlaceableBlockItem('weapon'), false);
  assert.equal(itemToPlaceableBlockKind('stone'), 'stone');
  assert.equal(itemToPlaceableBlockKind('torchKit'), 'torchBlock');
});

test('Every terrain block has distinct Minecraft-style strength progression', () => {
  const torch = getTerrainBlockStats('torchBlock').maxHits;
  const grass = getTerrainBlockStats('grass').maxHits;
  const dirt = getTerrainBlockStats('dirt').maxHits;
  const wood = getTerrainBlockStats('wood').maxHits;
  const stone = getTerrainBlockStats('stone').maxHits;
  const coal = getTerrainBlockStats('coal').maxHits;
  const iron = getTerrainBlockStats('iron').maxHits;
  const gold = getTerrainBlockStats('goldOre').maxHits;
  const crystal = getTerrainBlockStats('crystal').maxHits;
  const mythril = getTerrainBlockStats('mythril').maxHits;
  const bedrock = getTerrainBlockStats('bedrock').maxHits;

  assert.equal(torch, 1);
  assert.equal(grass, 2);
  assert.equal(dirt, 2);
  assert.ok(wood > dirt);
  assert.ok(stone > wood);
  assert.ok(coal > stone);
  assert.ok(iron > coal);
  assert.ok(gold > iron);
  assert.ok(crystal > gold);
  assert.ok(mythril > crystal);
  assert.equal(bedrock, Number.POSITIVE_INFINITY);
});

test('Underwater seabed blocks resolve solidly as sand, gravel, mud, clay, or stone and remain breakable', () => {
  const shallowSeen = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const k = resolveTerrainBlockKind({
      worldX: i * 2,
      worldZ: 10,
      blockY: 164,
      surfaceTopBy: 164,
      biome: 'meadow',
      locationMode: 'world',
      worldSeed: 555,
      baseSurfaceY: -4.5,
      seaLevel: -1.35,
    });
    shallowSeen.add(k);
    assert.equal(getTerrainBlockStats(k).breakable, true);
  }
  assert.ok(shallowSeen.has('sand') || shallowSeen.has('gravel') || shallowSeen.has('mud'));

  const deepSeen = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const k = resolveTerrainBlockKind({
      worldX: i * 2,
      worldZ: 40,
      blockY: 150,
      surfaceTopBy: 150,
      biome: 'meadow',
      locationMode: 'world',
      worldSeed: 555,
      baseSurfaceY: -20.0,
      seaLevel: -1.35,
    });
    deepSeen.add(k);
    assert.equal(getTerrainBlockStats(k).breakable, true);
  }
  assert.ok(deepSeen.has('stone') && deepSeen.has('clay') && deepSeen.has('gravel'));
});

