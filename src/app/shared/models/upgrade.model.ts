import { PlayerStats, BASE_PLAYER_STATS, MAX_CRIT_CHANCE } from './player.model';

export type MetaUpgradeId =
  | 'upgrade_max_hp'
  | 'upgrade_damage'
  | 'upgrade_move_speed'
  | 'upgrade_crit_chance'
  | 'upgrade_crit_multiplier'
  | 'upgrade_attack_speed'
  | 'upgrade_coin_radius'
  | 'upgrade_coin_multiplier';

export type UpgradeModifierType = 'flat' | 'percent' | 'override';
export type PlayerStatKey = keyof PlayerStats;

export interface MetaUpgradeLevel {
  level: number;
  value: number;
  cost: number;
  resultingStatValue: number;
  requiredPlayerLevel: number;
}

export type UpgradeCategory = 'survival' | 'combat' | 'mobility' | 'economy';

// ← ЗДЕСЬ emoji и accentColor ОБЯЗАТЕЛЬНЫ
export interface MetaUpgradeData {
  id: MetaUpgradeId;
  nameKey: string;
  descriptionKey: string;
  iconKey: string;
  emoji: string;
  accentColor: string;
  statKey: PlayerStatKey;
  modifierType: UpgradeModifierType;
  category: UpgradeCategory;
  maxLevel: number;
  upgradeLevels: MetaUpgradeLevel[];
  statCap: number | null;
  displayOrder: number;
}

export interface RecalculatedStats extends PlayerStats {}

// ← ЗДЕСЬ meetsLevelRequirement и requiredPlayerLevel ОБЯЗАТЕЛЬНЫ
export interface UpgradeInfo {
  data: MetaUpgradeData;
  currentLevel: number;
  isMaxLevel: boolean;
  currentStatValue: number;
  nextStatValue: number | null;
  nextLevelCost: number | null;
  canAfford: boolean;
  meetsLevelRequirement: boolean;
  requiredPlayerLevel: number;
}

function calcUpgradeCost(baseCost: number, level: number): number {
  return Math.floor(baseCost * Math.pow(1.5, level - 1));
}

function calcResultingStat(
  baseValue: number,
  totalValue: number,
  modifierType: UpgradeModifierType,
  cap: number | null
): number {
  let result: number;
  switch (modifierType) {
    case 'flat':    result = baseValue + totalValue; break;
    case 'percent': result = baseValue * (1 + totalValue / 100); break;
    case 'override': result = totalValue; break;
    default:        result = baseValue + totalValue;
  }
  if (cap !== null) result = Math.min(result, cap);
  return Math.round(result * 10) / 10;
}

function generateUpgradeLevels(
  maxLevel: number,
  baseStatValue: number,
  valuePerLevel: number,
  baseCost: number,
  modifierType: UpgradeModifierType,
  cap: number | null
): MetaUpgradeLevel[] {
  const levels: MetaUpgradeLevel[] = [];
  for (let lvl = 1; lvl <= maxLevel; lvl++) {
    const totalValue = valuePerLevel * lvl;
    const resultingStatValue = calcResultingStat(baseStatValue, totalValue, modifierType, cap);
    const requiredPlayerLevel = 1 + (lvl - 1) * 2;
    levels.push({
      level: lvl,
      value: valuePerLevel,
      cost: calcUpgradeCost(baseCost, lvl),
      resultingStatValue,
      requiredPlayerLevel,
    });
  }
  return levels;
}

export const META_UPGRADES_DATA: Record<MetaUpgradeId, MetaUpgradeData> = {

  upgrade_max_hp: {
    id: 'upgrade_max_hp',
    nameKey: 'upgrade.max_hp.name',
    descriptionKey: 'upgrade.max_hp.description',
    iconKey: 'upgrade_hp',
    emoji: '❤️',
    accentColor: '#ef4444',
    statKey: 'maxHp',
    modifierType: 'flat',
    category: 'survival',
    maxLevel: 3,
    displayOrder: 1,
    statCap: null,
    upgradeLevels: generateUpgradeLevels(3, BASE_PLAYER_STATS.maxHp, 30, 100, 'flat', null),
  },

  upgrade_damage: {
    id: 'upgrade_damage',
    nameKey: 'upgrade.damage.name',
    descriptionKey: 'upgrade.damage.description',
    iconKey: 'upgrade_damage',
    emoji: '⚔️',
    accentColor: '#f59e0b',
    statKey: 'damage',
    modifierType: 'percent',
    category: 'combat',
    maxLevel: 3,
    displayOrder: 2,
    statCap: null,
    upgradeLevels: generateUpgradeLevels(3, BASE_PLAYER_STATS.damage, 20, 150, 'percent', null),
  },

  upgrade_attack_speed: {
    id: 'upgrade_attack_speed',
    nameKey: 'upgrade.attack_speed.name',
    descriptionKey: 'upgrade.attack_speed.description',
    iconKey: 'upgrade_attack_speed',
    emoji: '⚡',
    accentColor: '#eab308',
    statKey: 'attackSpeed',
    modifierType: 'percent',
    category: 'combat',
    maxLevel: 3,
    displayOrder: 3,
    statCap: null,
    upgradeLevels: generateUpgradeLevels(3, BASE_PLAYER_STATS.attackSpeed, 15, 200, 'percent', null),
  },

  upgrade_crit_chance: {
    id: 'upgrade_crit_chance',
    nameKey: 'upgrade.crit_chance.name',
    descriptionKey: 'upgrade.crit_chance.description',
    iconKey: 'upgrade_crit',
    emoji: '💥',
    accentColor: '#a855f7',
    statKey: 'critChance',
    modifierType: 'flat',
    category: 'combat',
    maxLevel: 3,
    displayOrder: 4,
    statCap: MAX_CRIT_CHANCE,
    upgradeLevels: generateUpgradeLevels(3, BASE_PLAYER_STATS.critChance, 5, 250, 'flat', MAX_CRIT_CHANCE),
  },

  upgrade_crit_multiplier: {
    id: 'upgrade_crit_multiplier',
    nameKey: 'upgrade.crit_multiplier.name',
    descriptionKey: 'upgrade.crit_multiplier.description',
    iconKey: 'upgrade_crit_multi',
    emoji: '💢',
    accentColor: '#ec4899',
    statKey: 'critMultiplier',
    modifierType: 'flat',
    category: 'combat',
    maxLevel: 3,
    displayOrder: 5,
    statCap: null,
    upgradeLevels: generateUpgradeLevels(3, BASE_PLAYER_STATS.critMultiplier, 0.3, 400, 'flat', null),
  },

  upgrade_move_speed: {
    id: 'upgrade_move_speed',
    nameKey: 'upgrade.move_speed.name',
    descriptionKey: 'upgrade.move_speed.description',
    iconKey: 'upgrade_speed',
    emoji: '🏃',
    accentColor: '#3b82f6',
    statKey: 'moveSpeed',
    modifierType: 'flat',
    category: 'mobility',
    maxLevel: 3,
    displayOrder: 6,
    statCap: null,
    upgradeLevels: generateUpgradeLevels(3, BASE_PLAYER_STATS.moveSpeed, 35, 180, 'flat', null),
  },

  upgrade_coin_radius: {
    id: 'upgrade_coin_radius',
    nameKey: 'upgrade.coin_radius.name',
    descriptionKey: 'upgrade.coin_radius.description',
    iconKey: 'upgrade_coin',
    emoji: '🧲',
    accentColor: '#14b8a6',
    statKey: 'coinRadius',
    modifierType: 'flat',
    category: 'economy',
    maxLevel: 3,
    displayOrder: 7,
    statCap: null,
    upgradeLevels: generateUpgradeLevels(3, BASE_PLAYER_STATS.coinRadius, 30, 120, 'flat', null),
  },

  upgrade_coin_multiplier: {
    id: 'upgrade_coin_multiplier',
    nameKey: 'upgrade.coin_multiplier.name',
    descriptionKey: 'upgrade.coin_multiplier.description',
    iconKey: 'upgrade_coin_multi',
    emoji: '💰',
    accentColor: '#f59e0b',
    statKey: 'coinMultiplier',
    modifierType: 'flat',
    category: 'economy',
    maxLevel: 3,
    displayOrder: 8,
    statCap: null,
    upgradeLevels: generateUpgradeLevels(3, BASE_PLAYER_STATS.coinMultiplier, 0.15, 200, 'flat', null),
  },
};

export function getUpgradeNextLevelCost(
  upgradeId: MetaUpgradeId,
  currentLevel: number
): number | null {
  const upgrade = META_UPGRADES_DATA[upgradeId];
  if (currentLevel >= upgrade.maxLevel) return null;
  return upgrade.upgradeLevels[currentLevel].cost;
}