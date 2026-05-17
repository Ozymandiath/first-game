// ─────────────────────────────────────────────────────────────────────────────
// SHOP ITEM MODEL
// ─────────────────────────────────────────────────────────────────────────────

import { WeaponId, AbilityId, SkinId, AbilitySlot } from './player.model';
import { WeaponData, WEAPONS_DATA, ResolvedWeaponStats, resolveWeaponStats } from './weapon.model';
import { AbilityData, ABILITIES_DATA, ResolvedAbilityStats, resolveAbilityStats, AbilitySlotType } from './ability.model';

export type ShopItemType = 'weapon' | 'ability' | 'skin';
export type ShopCurrency = 'coins' | 'crystals';

export type ShopItemStatus =
  | 'available'
  | 'locked'
  | 'owned'
  | 'equipped'
  | 'can_upgrade';

export type ShopTab = 'weapons' | 'abilities' | 'skins';

export interface ShopOperationResult {
  success: boolean;
  reason:
    | 'ok'
    | 'not_enough_coins'
    | 'not_enough_crystals'
    | 'already_owned'
    | 'already_equipped'
    | 'level_requirement_not_met'
    | 'item_not_found';
  requiredLevel?: number;
}

// ─── Уровень улучшения скина ──────────────────────────────────────────────────
export interface SkinUpgradeLevel {
  level: number;
  upgradeCost: number;
  coinMultiplierBonus: number;
  visualEffect?: 'glow' | 'particles' | 'aura';
}

// ─── Бонус скина ─────────────────────────────────────────────────────────────
export interface SkinBonus {
  statKey: 'coinMultiplier' | 'critChance' | 'moveSpeed' | null;
  value: number | null;
  descriptionKey: string | null;
}

// ─── Визуал скина ────────────────────────────────────────────────────────────
export interface SkinVisuals {
  atlasKey: string;
  previewKey: string;
  accentColor: number;
  colorDescKey: string;
}

// ─── Модель скина ─────────────────────────────────────────────────────────────
export interface SkinData {
  id: SkinId;
  nameKey: string;
  descriptionKey: string;
  currency: ShopCurrency;
  price: number;
  isDefault: boolean;
  bonus: SkinBonus;
  visuals: SkinVisuals;
  recommendedPlayerLevel: number;
  displayOrder: number;
  maxUpgradeLevel: number;
  upgradeLevels: SkinUpgradeLevel[];
}

export const SKINS_DATA: Record<SkinId, SkinData> = {

  default: {
    id: 'default',
    nameKey: 'skin.default.name',
    descriptionKey: 'skin.default.description',
    currency: 'coins',
    price: 0,
    isDefault: true,
    recommendedPlayerLevel: 0,
    displayOrder: 1,
    maxUpgradeLevel: 0,
    upgradeLevels: [],
    bonus: { statKey: null, value: null, descriptionKey: null },
    visuals: {
      atlasKey: 'murlok_default',
      previewKey: 'skin_preview_default',
      accentColor: 0xE8A44A,
      colorDescKey: 'skin.default.color',
    },
  },

  black_cat: {
    id: 'black_cat',
    nameKey: 'skin.black_cat.name',
    descriptionKey: 'skin.black_cat.description',
    currency: 'coins',
    price: 800,
    isDefault: false,
    recommendedPlayerLevel: 3,
    displayOrder: 2,
    maxUpgradeLevel: 3,
    upgradeLevels: [
      { level: 0, upgradeCost: 0,    coinMultiplierBonus: 0 },
      { level: 1, upgradeCost: 300,  coinMultiplierBonus: 0.05 },
      { level: 2, upgradeCost: 600,  coinMultiplierBonus: 0.10, visualEffect: 'glow' },
      { level: 3, upgradeCost: 1200, coinMultiplierBonus: 0.15, visualEffect: 'particles' },
    ],
    bonus: { statKey: null, value: null, descriptionKey: null },
    visuals: {
      atlasKey: 'murlok_black',
      previewKey: 'skin_preview_black',
      accentColor: 0x2A2A3A,
      colorDescKey: 'skin.black_cat.color',
    },
  },

  white_cat: {
    id: 'white_cat',
    nameKey: 'skin.white_cat.name',
    descriptionKey: 'skin.white_cat.description',
    currency: 'coins',
    price: 800,
    isDefault: false,
    recommendedPlayerLevel: 3,
    displayOrder: 3,
    maxUpgradeLevel: 3,
    upgradeLevels: [
      { level: 0, upgradeCost: 0,    coinMultiplierBonus: 0 },
      { level: 1, upgradeCost: 300,  coinMultiplierBonus: 0.05 },
      { level: 2, upgradeCost: 600,  coinMultiplierBonus: 0.10, visualEffect: 'glow' },
      { level: 3, upgradeCost: 1200, coinMultiplierBonus: 0.15, visualEffect: 'particles' },
    ],
    bonus: { statKey: null, value: null, descriptionKey: null },
    visuals: {
      atlasKey: 'murlok_white',
      previewKey: 'skin_preview_white',
      accentColor: 0xF0F0F0,
      colorDescKey: 'skin.white_cat.color',
    },
  },

  ninja_cat: {
    id: 'ninja_cat',
    nameKey: 'skin.ninja_cat.name',
    descriptionKey: 'skin.ninja_cat.description',
    currency: 'crystals',
    price: 50,
    isDefault: false,
    recommendedPlayerLevel: 5,
    displayOrder: 4,
    maxUpgradeLevel: 3,
    upgradeLevels: [
      { level: 0, upgradeCost: 0,    coinMultiplierBonus: 0.02 },
      { level: 1, upgradeCost: 400,  coinMultiplierBonus: 0.07 },
      { level: 2, upgradeCost: 800,  coinMultiplierBonus: 0.12, visualEffect: 'glow' },
      { level: 3, upgradeCost: 1600, coinMultiplierBonus: 0.18, visualEffect: 'aura' },
    ],
    bonus: { statKey: 'coinMultiplier', value: 0.02, descriptionKey: 'skin.ninja_cat.bonus' },
    visuals: {
      atlasKey: 'murlok_ninja',
      previewKey: 'skin_preview_ninja',
      accentColor: 0x1A1A2E,
      colorDescKey: 'skin.ninja_cat.color',
    },
  },

  wizard_cat: {
    id: 'wizard_cat',
    nameKey: 'skin.wizard_cat.name',
    descriptionKey: 'skin.wizard_cat.description',
    currency: 'crystals',
    price: 75,
    isDefault: false,
    recommendedPlayerLevel: 8,
    displayOrder: 5,
    maxUpgradeLevel: 3,
    upgradeLevels: [
      { level: 0, upgradeCost: 0,    coinMultiplierBonus: 0 },
      { level: 1, upgradeCost: 500,  coinMultiplierBonus: 0.05 },
      { level: 2, upgradeCost: 1000, coinMultiplierBonus: 0.10, visualEffect: 'glow' },
      { level: 3, upgradeCost: 2000, coinMultiplierBonus: 0.15, visualEffect: 'aura' },
    ],
    bonus: { statKey: 'critChance', value: 1, descriptionKey: 'skin.wizard_cat.bonus' },
    visuals: {
      atlasKey: 'murlok_wizard',
      previewKey: 'skin_preview_wizard',
      accentColor: 0x6A0DAD,
      colorDescKey: 'skin.wizard_cat.color',
    },
  },
};

// ─── Вспомогательные функции ─────────────────────────────────────────────────

export function getSkinNextUpgradeCost(
  skinId: SkinId,
  currentLevel: number
): number | null {
  const skin = SKINS_DATA[skinId];
  if (!skin || currentLevel >= skin.maxUpgradeLevel) return null;
  return skin.upgradeLevels[currentLevel + 1]?.upgradeCost ?? null;
}

export function getActiveSkinBonuses(
  selectedSkinId: SkinId,
  skinLevel: number = 0
): SkinBonus[] {
  const skin = SKINS_DATA[selectedSkinId];
  if (!skin) return [];

  const bonuses: SkinBonus[] = [];

  if (skin.bonus.statKey !== null && skin.bonus.value !== null) {
    bonuses.push(skin.bonus);
  }

  if (skin.maxUpgradeLevel > 0 && skinLevel > 0) {
    const levelData = skin.upgradeLevels[skinLevel];
    if (levelData && levelData.coinMultiplierBonus > 0) {
      bonuses.push({
        statKey: 'coinMultiplier',
        value: levelData.coinMultiplierBonus,
        descriptionKey: null,
      });
    }
  }

  return bonuses;
}

export function resolveItemStatus(
  isOwned: boolean,
  isEquipped: boolean,
  playerLevel: number,
  requiredLevel: number
): ShopItemStatus {
  if (isEquipped) return 'equipped';
  if (isOwned) return 'owned';
  if (playerLevel < requiredLevel) return 'locked';
  return 'available';
}

// ─── Интерфейсы предметов магазина ───────────────────────────────────────────

export interface ShopWeaponItem {
  type: 'weapon';
  weaponId: WeaponId;
  data: WeaponData;
  status: ShopItemStatus;
  currentUpgradeLevel: number;
  resolvedStats: ResolvedWeaponStats;
  nextUpgradeCost: number | null;
  isMaxUpgradeLevel: boolean;
  isEquipped: boolean;
}

export interface ShopAbilityItem {
  type: 'ability';
  abilityId: AbilityId;
  data: AbilityData;
  status: ShopItemStatus;
  currentUpgradeLevel: number;
  resolvedStats: ResolvedAbilityStats;
  nextUpgradeCost: number | null;
  isMaxUpgradeLevel: boolean;
  equippedInSlot: AbilitySlot | null;
  slotType: AbilitySlotType;
}

export interface ShopSkinItem {
  type: 'skin';
  skinId: SkinId;
  data: SkinData;
  status: ShopItemStatus;
  isEquipped: boolean;
}

export type ShopItem = ShopWeaponItem | ShopAbilityItem | ShopSkinItem;

export interface ShopCatalog {
  weapons: ShopWeaponItem[];
  abilities: ShopAbilityItem[];
  skins: ShopSkinItem[];
  playerCoins: number;
  playerCrystals: number;
  playerLevel: number;
}

export interface ShopUiState {
  activeTab: ShopTab;
  selectedItemId: string | null;
  isLoading: boolean;
  lastOperationResult: ShopOperationResult | null;
}

export interface PurchaseRequest {
  itemType: ShopItemType;
  itemId: WeaponId | AbilityId | SkinId;
}

export interface EquipRequest {
  itemType: ShopItemType;
  itemId: WeaponId | AbilityId | SkinId;
  abilitySlot?: AbilitySlot;
}

export interface UpgradeItemRequest {
  itemType: 'weapon' | 'ability';
  itemId: WeaponId | AbilityId;
}

export function canPurchaseItem(
  itemType: ShopItemType,
  itemId: WeaponId | AbilityId | SkinId,
  playerCoins: number,
  playerCrystals: number,
  playerLevel: number,
  ownedWeapons: Array<{ id: WeaponId }>,
  ownedAbilities: Array<{ id: AbilityId }>,
  ownedSkins: SkinId[]
): ShopOperationResult {
  switch (itemType) {
    case 'weapon': {
      const wData = WEAPONS_DATA[itemId as WeaponId];
      if (!wData) return { success: false, reason: 'item_not_found' };
      if (ownedWeapons.some(w => w.id === itemId)) return { success: false, reason: 'already_owned' };
      if (playerLevel < wData.recommendedPlayerLevel) return { success: false, reason: 'level_requirement_not_met', requiredLevel: wData.recommendedPlayerLevel };
      if (playerCoins < wData.purchaseCost) return { success: false, reason: 'not_enough_coins' };
      return { success: true, reason: 'ok' };
    }
    case 'ability': {
      const aData = ABILITIES_DATA[itemId as AbilityId];
      if (!aData) return { success: false, reason: 'item_not_found' };
      if (ownedAbilities.some(a => a.id === itemId)) return { success: false, reason: 'already_owned' };
      if (playerLevel < aData.recommendedPlayerLevel) return { success: false, reason: 'level_requirement_not_met', requiredLevel: aData.recommendedPlayerLevel };
      if (playerCoins < aData.purchaseCost) return { success: false, reason: 'not_enough_coins' };
      return { success: true, reason: 'ok' };
    }
    case 'skin': {
      const sData = SKINS_DATA[itemId as SkinId];
      if (!sData) return { success: false, reason: 'item_not_found' };
      if (ownedSkins.includes(itemId as SkinId) || sData.isDefault) return { success: false, reason: 'already_owned' };
      if (playerLevel < sData.recommendedPlayerLevel) return { success: false, reason: 'level_requirement_not_met', requiredLevel: sData.recommendedPlayerLevel };
      if (sData.currency === 'coins' && playerCoins < sData.price) return { success: false, reason: 'not_enough_coins' };
      if (sData.currency === 'crystals' && playerCrystals < sData.price) return { success: false, reason: 'not_enough_crystals' };
      return { success: true, reason: 'ok' };
    }
    default:
      return { success: false, reason: 'item_not_found' };
  }
}

export function canUpgradeItem(
  request: UpgradeItemRequest,
  currentLevel: number,
  playerCoins: number
): ShopOperationResult {
  if (request.itemType === 'weapon') {
    const data = WEAPONS_DATA[request.itemId as WeaponId];
    if (!data) return { success: false, reason: 'item_not_found' };
    if (currentLevel >= data.maxUpgradeLevel) return { success: false, reason: 'already_owned' };
    const cost = data.upgradeLevels[currentLevel + 1].upgradeCost;
    if (playerCoins < cost) return { success: false, reason: 'not_enough_coins' };
    return { success: true, reason: 'ok' };
  }
  if (request.itemType === 'ability') {
    const data = ABILITIES_DATA[request.itemId as AbilityId];
    if (!data) return { success: false, reason: 'item_not_found' };
    if (currentLevel >= data.maxUpgradeLevel) return { success: false, reason: 'already_owned' };
    const cost = data.upgradeLevels[currentLevel + 1].upgradeCost;
    if (playerCoins < cost) return { success: false, reason: 'not_enough_coins' };
    return { success: true, reason: 'ok' };
  }
  return { success: false, reason: 'item_not_found' };
}

export function createInitialShopUiState(): ShopUiState {
  return {
    activeTab: 'weapons',
    selectedItemId: null,
    isLoading: false,
    lastOperationResult: null,
  };
}