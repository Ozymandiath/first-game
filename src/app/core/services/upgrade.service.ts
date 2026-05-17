import { Injectable } from '@angular/core';
import {
  MetaUpgradeId,
  MetaUpgradeData,
  META_UPGRADES_DATA,
  UpgradeCategory,
  UpgradeInfo,
  getUpgradeNextLevelCost,
} from '../../shared/models/upgrade.model';
import { PlayerService } from './player.service';
import { SaveService } from './save.service';

@Injectable({ providedIn: 'root' })
export class UpgradeService {
  constructor(
    private readonly playerService: PlayerService,
    private readonly saveService: SaveService,
  ) {}

  getUpgradeInfo(
    upgradeId: MetaUpgradeId,
    currentLevel: number,
    currentStatValue: number,
    playerCoins: number,
    playerLevel: number,
  ): UpgradeInfo {
    const data        = META_UPGRADES_DATA[upgradeId];
    const isMaxLevel  = currentLevel >= data.maxLevel;
    const nextLevelData = isMaxLevel ? null : data.upgradeLevels[currentLevel];

    const nextStatValue          = nextLevelData?.resultingStatValue ?? null;
    const canAfford              = nextLevelData !== null && playerCoins >= nextLevelData.cost;
    const meetsLevelRequirement  = nextLevelData !== null
      ? playerLevel >= nextLevelData.requiredPlayerLevel
      : true;

    return {
      data,
      currentLevel,
      isMaxLevel,
      currentStatValue:      Math.round(currentStatValue * 10) / 10,
      nextStatValue,
      nextLevelCost:         nextLevelData?.cost                  ?? null,
      canAfford,
      meetsLevelRequirement,
      requiredPlayerLevel:   nextLevelData?.requiredPlayerLevel   ?? 0,
    };
  }

  getUpgradesByCategory(): Record<UpgradeCategory, MetaUpgradeData[]> {
    const result: Record<UpgradeCategory, MetaUpgradeData[]> = {
      survival: [],
      combat:   [],
      mobility: [],
      economy:  [],
    };

    Object.values(META_UPGRADES_DATA)
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .forEach(upgrade => result[upgrade.category].push(upgrade));

    return result;
  }

  purchaseUpgrade(upgradeId: MetaUpgradeId): {
    success: boolean;
    reason: 'ok' | 'max_level' | 'not_enough_coins' | 'level_too_low';
  } {
    const player        = this.playerService.snapshot;
    const currentLevel  = player.metaUpgrades[upgradeId] ?? 0;
    const data          = META_UPGRADES_DATA[upgradeId];

    if (currentLevel >= data.maxLevel) {
      return { success: false, reason: 'max_level' };
    }

    const nextLevelData = data.upgradeLevels[currentLevel];

    if (player.level < nextLevelData.requiredPlayerLevel) {
      return { success: false, reason: 'level_too_low' };
    }

    if (player.coins < nextLevelData.cost) {
      return { success: false, reason: 'not_enough_coins' };
    }

    if (!this.playerService.spendCoins(nextLevelData.cost)) {
      return { success: false, reason: 'not_enough_coins' };
    }

    this.playerService.applyMetaUpgrade(upgradeId);
    this.saveService.saveNow();
    return { success: true, reason: 'ok' };
  }
}