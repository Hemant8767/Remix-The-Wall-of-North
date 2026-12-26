import type { HeroId, InventoryItemView, ItemId } from './types';

export interface InventoryBuildInput {
  hero: HeroId;
  equippedWeapon: 'default' | 'ironGreatsword' | 'runeblade' | 'dragonblade';
  equippedPickaxe: 'starterPickaxe' | 'ironPickaxe' | 'mythrilPickaxe';
  hp: number;
  maxHp: number;
  hunger: number;
  maxHunger: number;
  itemCounts: Record<ItemId, number>;
}

const ITEM_NAMES: Record<ItemId, string> = {
  weapon: 'Active Weapon',
  ironGreatsword: 'Iron Greatsword',
  runeblade: 'Abyssal Runeblade',
  dragonblade: 'Monarch Dragonblade',
  starterPickaxe: "Miner's Pickaxe",
  ironPickaxe: 'Iron Pickaxe',
  mythrilPickaxe: 'Mythril Pickaxe',
  wardenShield: 'Warden Steel Shield',
  mythrilPlate: 'Mythril Dragonplate',
  tonic: 'Crimson Tonic',
  elixir: 'Mana Elixir',
  candy: 'Honey Candy',
  berry: 'Highland Berries',
  wheat: 'Golden Wheat',
  pumpkin: 'Farm Pumpkin',
  rawMeat: 'Raw Beast Meat',
  cookedMeat: 'Roasted Prime Steak',
  bread: 'Warm Hearth Bread',
  bone: 'Beast Bone',
  wood: 'Timber Wood Block',
  stone: 'Carved Stone Block',
  grass: 'Grass Turf Block',
  dirt: 'Packed Dirt Block',
  coal: 'Coal Seam',
  iron: 'Iron Ingot & Ore',
  goldOre: 'Gold Ore',
  mythril: 'Mythril Ore',
  herb: 'Highland Herbs',
  crystal: 'Mana Crystal',
  hide: 'Tanned Beast Hide',
  signet: 'Iron Hand Signet',
  dungeonKey: 'Gate Key',
  campfireKit: 'Campfire Kit',
  torchKit: 'Torch Pillar Kit',
  cabinKit: 'Timber Cabin Kit',
  watchtowerKit: 'Watchtower Kit',
  shrineKit: 'Healing Shrine Kit',
  bridgeKit: 'Timber Bridge Kit',
};

export function getItemDisplayName(itemId: ItemId, _hero: HeroId): string {
  if (itemId === 'weapon') {
    return 'Northern Broadsword';
  }
  return ITEM_NAMES[itemId] ?? itemId;
}

export function buildInventoryView(input: InventoryBuildInput): InventoryItemView[] {
  const { itemCounts: c, equippedWeapon, equippedPickaxe } = input;
  const weaponName =
    equippedWeapon === 'dragonblade'
      ? 'Monarch Dragonblade (+24 ATK)'
      : equippedWeapon === 'runeblade'
        ? 'Abyssal Runeblade (+16 ATK)'
        : equippedWeapon === 'ironGreatsword'
          ? 'Iron Greatsword (+8 ATK)'
          : 'Northern Broadsword';

  const optEquip = (
    id: ItemId,
    name: string,
    description: string,
    equipped: boolean,
    action?: string,
  ): InventoryItemView[] =>
    c[id] > 0
      ? [{ id, name, category: 'Equipment', quantity: c[id], description, actionLabel: action, equipped }]
      : [];

  const needVital = input.hunger < input.maxHunger || input.hp < input.maxHp;

  const list: InventoryItemView[] = [
    {
      id: 'weapon',
      name: weaponName,
      category: 'Equipment',
      quantity: 1,
      description: 'Active combat weapon. Craft stronger blades via Crafting Books.',
      actionLabel: equippedWeapon !== 'default' ? 'Equip Base' : undefined,
      equipped: equippedWeapon === 'default',
    },
    ...optEquip(
      'ironGreatsword',
      'Iron Greatsword',
      'Forged steel blade (+16 Attack Damage).',
      equippedWeapon === 'ironGreatsword',
      equippedWeapon === 'ironGreatsword' ? 'Equipped' : 'Equip',
    ),
    ...optEquip(
      'runeblade',
      'Abyssal Runeblade',
      'Awakened mana-infused blade (+32 Attack Damage).',
      equippedWeapon === 'runeblade',
      equippedWeapon === 'runeblade' ? 'Equipped' : 'Equip',
    ),
    ...optEquip(
      'dragonblade',
      'Monarch Dragonblade',
      'Legendary S-Rank mythril & dragon-crystal blade (+48 Attack Damage).',
      equippedWeapon === 'dragonblade',
      equippedWeapon === 'dragonblade' ? 'Equipped' : 'Equip',
    ),
    {
      id: 'starterPickaxe',
      name: "Miner's Pickaxe",
      category: 'Equipment',
      quantity: Math.max(1, c.starterPickaxe),
      description: 'Press [G] anywhere to mine solid terrain blocks, ore veins, stone, and wood (1x Speed, +10% Bonus).',
      actionLabel: equippedPickaxe === 'starterPickaxe' ? 'Equipped' : 'Equip',
      equipped: equippedPickaxe === 'starterPickaxe',
    },
    ...optEquip(
      'ironPickaxe',
      'Iron Pickaxe',
      'Tempered steel pickaxe (2x Mining Speed, +30% Bonus Ore, +14 Golem DMG).',
      equippedPickaxe === 'ironPickaxe',
      equippedPickaxe === 'ironPickaxe' ? 'Equipped' : 'Equip',
    ),
    ...optEquip(
      'mythrilPickaxe',
      'Mythril Pickaxe',
      'Masterwork subterranean pickaxe (3x Mining Speed, +60% Bonus Ore, +26 Golem DMG).',
      equippedPickaxe === 'mythrilPickaxe',
      equippedPickaxe === 'mythrilPickaxe' ? 'Equipped' : 'Equip',
    ),
    ...optEquip('wardenShield', 'Warden Steel Shield', 'Reinforced vanguard shield boosting Max HP to 130.', true),
    ...optEquip('mythrilPlate', 'Mythril Dragonplate', 'Subterranean mythril armor raising Max HP to 160.', true),
    {
      id: 'cookedMeat',
      name: 'Roasted Prime Steak',
      category: 'Consumable',
      quantity: c.cookedMeat,
      description: 'Cooked wild meat restoring +45 Hunger and +28 HP.',
      actionLabel: c.cookedMeat > 0 ? 'Eat (+45 Hunger)' : undefined,
    },
    {
      id: 'bread',
      name: 'Warm Hearth Bread',
      category: 'Consumable',
      quantity: c.bread,
      description: 'Freshly baked wheat loaf restoring +35 Hunger and +14 HP.',
      actionLabel: c.bread > 0 ? 'Eat (+35 Hunger)' : undefined,
    },
    {
      id: 'rawMeat',
      name: 'Raw Beast Meat',
      category: 'Consumable',
      quantity: c.rawMeat,
      description: 'Hunted game meat. Roast at a campfire/hearth (+45 Hunger) or eat raw (+18).',
      actionLabel: c.rawMeat > 0 ? 'Eat Raw (+18)' : undefined,
    },
    {
      id: 'tonic',
      name: 'Crimson Tonic',
      category: 'Consumable',
      quantity: c.tonic,
      description: 'Restores +40 HP during field ambushes or dungeon raids.',
      actionLabel: c.tonic > 0 ? 'Drink (+40 HP)' : undefined,
    },
    {
      id: 'elixir',
      name: 'Mana Elixir',
      category: 'Consumable',
      quantity: c.elixir,
      description: 'Brewed potion restoring +85 HP and +25 Hunger.',
      actionLabel: c.elixir > 0 ? 'Drink (+85 HP)' : undefined,
    },
    {
      id: 'berry',
      name: 'Highland Berries',
      category: 'Consumable',
      quantity: c.berry,
      description: 'Foraged from bushes. Restores +15 Hunger & +10 HP (also tames foxes).',
      actionLabel: c.berry > 0 ? 'Eat (+15 Hunger)' : undefined,
    },
    {
      id: 'pumpkin',
      name: 'Farm Pumpkin',
      category: 'Consumable',
      quantity: c.pumpkin,
      description: 'Harvested from Royal Farms. Eat (+25 Hunger, +18 HP) or sell in Capital.',
      actionLabel: c.pumpkin > 0 ? (needVital ? 'Eat (+25 Hunger)' : 'Sell (+7c)') : undefined,
    },
    {
      id: 'candy',
      name: 'Honey Candy',
      category: 'Consumable',
      quantity: c.candy,
      description: 'Sweet market confection prized by Cherry in Harsania.',
      actionLabel: c.candy > 0 ? 'Gift Hint' : undefined,
    },
    {
      id: 'campfireKit',
      name: 'Campfire Kit',
      category: 'Building',
      quantity: c.campfireKit,
      description: 'Place an outdoor campfire anywhere to cook meat [E] and heal.',
      actionLabel: c.campfireKit > 0 ? 'Build Here' : undefined,
      buildKind: 'campfire',
    },
    {
      id: 'torchKit',
      name: 'Torch Pillar Kit',
      category: 'Building',
      quantity: c.torchKit,
      description: 'Equip in Main/Off-Hand to place a lit wall/floor torch anywhere, or build a Stone Pillar Torch.',
      actionLabel: c.torchKit > 0 ? 'Build Here' : undefined,
      buildKind: 'torch',
    },
    {
      id: 'cabinKit',
      name: 'Timber Cabin Kit',
      category: 'Building',
      quantity: c.cabinKit,
      description: 'Construct your own Minecraft-style timber cabin anywhere outdoors.',
      actionLabel: c.cabinKit > 0 ? 'Build Here' : undefined,
      buildKind: 'cabin',
    },
    {
      id: 'watchtowerKit',
      name: 'Watchtower Kit',
      category: 'Building',
      quantity: c.watchtowerKit,
      description: 'Erect a tall frontier stone lookout tower in the wild.',
      actionLabel: c.watchtowerKit > 0 ? 'Build Here' : undefined,
      buildKind: 'watchtower',
    },
    {
      id: 'shrineKit',
      name: 'Healing Shrine Kit',
      category: 'Building',
      quantity: c.shrineKit,
      description: 'Place a blessed sanctuary stone that restores HP & Hunger when interacted with.',
      actionLabel: c.shrineKit > 0 ? 'Build Here' : undefined,
      buildKind: 'shrine',
    },
    {
      id: 'bridgeKit',
      name: 'Timber Bridge Kit',
      category: 'Building',
      quantity: c.bridgeKit,
      description: 'Build a walkable wooden river bridge across Silverflow River.',
      actionLabel: c.bridgeKit > 0 ? 'Build Here' : undefined,
      buildKind: 'bridge',
    },
    {
      id: 'grass',
      name: 'Grass Block',
      category: 'Building',
      quantity: c.grass,
      description: 'Placeable surface grass block. Equip in Main/Off-Hand to refill holes or landscape terrain.',
      actionLabel: c.grass > 0 ? 'Equip Block' : undefined,
    },
    {
      id: 'dirt',
      name: 'Dirt Block',
      category: 'Building',
      quantity: c.dirt,
      description: 'Placeable earthen block. Equip in Main/Off-Hand to fill dug holes or shape caves.',
      actionLabel: c.dirt > 0 ? 'Equip Block' : undefined,
    },
    {
      id: 'wood',
      name: 'Wood Logs',
      category: 'Resource',
      quantity: c.wood,
      description: 'Chopped timber for building cabins & crafting tools — also placeable as Wood Blocks!',
      actionLabel: c.wood > 0 ? 'Equip Block' : undefined,
    },
    {
      id: 'stone',
      name: 'Carved Stone',
      category: 'Resource',
      quantity: c.stone,
      description: 'Mined stone blocks for structures — also placeable anywhere in 3D space!',
      actionLabel: c.stone > 0 ? 'Equip Block' : undefined,
    },
    {
      id: 'coal',
      name: 'Coal Seam',
      category: 'Resource',
      quantity: c.coal,
      description: 'Subterranean fuel used in torches and forge smelting.',
    },
    {
      id: 'iron',
      name: 'Iron Ingot & Ore',
      category: 'Resource',
      quantity: c.iron,
      description: 'Refined metal for Greatswords, Shields, and Iron Pickaxes.',
    },
    {
      id: 'goldOre',
      name: 'Gold Ore',
      category: 'Resource',
      quantity: c.goldOre,
      description: 'Precious ore traded in Harsania or forged into gilded relics.',
      actionLabel: c.goldOre > 0 ? 'Sell (+14c)' : undefined,
    },
    {
      id: 'mythril',
      name: 'Mythril Ore',
      category: 'Resource',
      quantity: c.mythril,
      description: 'Ultra-rare subterranean metal for Mythril armor, blades & tools.',
    },
    {
      id: 'herb',
      name: 'Highland Herbs',
      category: 'Resource',
      quantity: c.herb,
      description: 'Wild botanicals brewed with berries into Crimson Tonics.',
    },
    {
      id: 'crystal',
      name: 'Mana Crystal',
      category: 'Resource',
      quantity: c.crystal,
      description: 'Radiant shard powering Runeblades and Healing Shrines.',
    },
    {
      id: 'wheat',
      name: 'Golden Wheat',
      category: 'Resource',
      quantity: c.wheat,
      description: 'Harvested on the Royal Farm. Bake into Warm Bread or sell.',
      actionLabel: c.wheat > 0 ? 'Sell (+5c)' : undefined,
    },
    {
      id: 'hide',
      name: 'Tanned Beast Hide',
      category: 'Resource',
      quantity: c.hide,
      description: 'Hunted pelt used in armor straps or sold at the tavern.',
      actionLabel: c.hide > 0 ? 'Sell (+8c)' : undefined,
    },
    {
      id: 'bone',
      name: 'Beast Bone',
      category: 'Resource',
      quantity: c.bone,
      description: 'Used to tame Wild Dogs [E] into loyal hunting companions.',
    },
    {
      id: 'signet',
      name: 'Iron Hand Signet',
      category: 'Resource',
      quantity: c.signet,
      description: 'Proof of defeated bandits (+15 Coins on trade).',
      actionLabel: c.signet > 0 ? 'Sell (+15c)' : undefined,
    },
    {
      id: 'dungeonKey',
      name: 'Gate Key',
      category: 'Resource',
      quantity: c.dungeonKey,
      description: 'Master key empowering rewards from Rare–S-Rank Dungeon Chests.',
    },
  ];

  return list.filter(
    (item) =>
      item.quantity > 0 ||
      item.id === 'weapon' ||
      item.id === 'starterPickaxe' ||
      item.id === 'tonic',
  );
}
