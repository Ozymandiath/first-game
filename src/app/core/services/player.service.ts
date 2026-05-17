// ─────────────────────────────────────────────────────────────────────────────
// PLAYER SERVICE
// Центральный Angular сервис управления данными игрока.
// Хранит PlayerData, пересчитывает статы, управляет прогрессией.
// Зависит от: (SaveService — инжектируется позже через forwardRef чтобы
//              избежать circular dependency: SaveService → PlayerService → SaveService)
// Используется в: SaveService, UpgradeService, ShopService,
//                 MainMenuComponent, VictoryComponent, DefeatComponent,
//                 MissionHudComponent, phaser-game.component.ts (через EventBus)
// ─────────────────────────────────────────────────────────────────────────────
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { SKINS_DATA, getActiveSkinBonuses } from '../../shared/models/shop-item.model';

import
{
  PlayerData,
  PlayerStats,
  PlayerMetaUpgradeState,
  BASE_PLAYER_STATS,
  MAX_PLAYER_LEVEL,
  MAX_CRIT_CHANCE,
  createNewPlayer,
  calcExpToNextLevel,
  WeaponId,
  AbilityId,
  AbilitySlot,
  SkinId,
  OwnedWeapon,
  OwnedAbility,
} from '../../shared/models/player.model';

import
{
  META_UPGRADES_DATA,
  MetaUpgradeId,
  RecalculatedStats,
} from '../../shared/models/upgrade.model';

import
{
  resolveWeaponStats,
  ResolvedWeaponStats,
  WEAPONS_DATA,
} from '../../shared/models/weapon.model';

import
{
  resolveAbilityStats,
  ResolvedAbilityStats,
  ABILITIES_DATA,
} from '../../shared/models/ability.model';

// ─────────────────────────────────────────────────────────────────────────────
// Payload для EventBus при старте миссии
// phaser-game.component.ts читает это и передаёт в Phaser
// ─────────────────────────────────────────────────────────────────────────────
export interface PlayerMissionPayload
{
  stats: PlayerStats;
  weaponStats: ResolvedWeaponStats;
  ability1Stats: ResolvedAbilityStats;
  ability2Stats: ResolvedAbilityStats;
  blessingActive: boolean;
}

@Injectable({ providedIn: 'root' })
export class PlayerService
{

  // ─── BehaviorSubject — реактивное состояние игрока ───────────────────────
  // Все компоненты подписываются на player$ для получения актуальных данных
  private readonly _player$ = new BehaviorSubject<PlayerData>(createNewPlayer());

  // Публичный Observable — только для чтения
  readonly player$: Observable<PlayerData> = this._player$.asObservable();

  // ─── Геттер текущего состояния (синхронно) ───────────────────────────────
  get snapshot(): PlayerData
  {
    return this._player$.getValue();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ИНИЦИАЛИЗАЦИЯ
  // Вызывается из SaveService.load() при старте приложения
  // ─────────────────────────────────────────────────────────────────────────
  initialize(savedData: PlayerData | null): void
  {
    if (savedData)
    {
      const recalculated = this.recalculateStats(
        savedData.metaUpgrades,
        savedData.selectedSkinId,
        savedData.skinUpgradeLevels,
      );
      this._player$.next({ ...savedData, stats: recalculated });
    } else
    {
      this._player$.next(createNewPlayer());
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ПЕРЕСЧЁТ СТАТОВ
  // Перенесено из upgrade.model.applyMetaUpgrades()
  //
  // Алгоритм:
  // 1. Начинаем с BASE_PLAYER_STATS
  // 2. Применяем flat бонусы от мета-апгрейдов
  // 3. Применяем percent бонусы (от BASE, не от уже изменённых значений)
  // 4. Применяем ограничения (statCap)
  // 5. Применяем бонус активного скина
  // 6. Синхронизируем hp = maxHp (вне боя HP всегда полное)
  // ─────────────────────────────────────────────────────────────────────────
  recalculateStats(
    metaUpgrades: PlayerMetaUpgradeState,
    activeSkinId?: SkinId,
    skinUpgradeLevels?: Partial<Record<SkinId, number>>,
  ): RecalculatedStats
  {
    const result: PlayerStats = { ...BASE_PLAYER_STATS };

    const flatBonuses: Partial<Record<keyof PlayerStats, number>> = {};
    const percentBonuses: Partial<Record<keyof PlayerStats, number>> = {};

    for (const [upgradeId, purchasedLevel] of Object.entries(metaUpgrades))
    {
      if (purchasedLevel <= 0) continue;

      const upgradeData = META_UPGRADES_DATA[upgradeId as MetaUpgradeId];
      if (!upgradeData) continue;

      const topLevel = upgradeData.upgradeLevels[purchasedLevel - 1];
      if (!topLevel) continue;

      const totalValue = topLevel.value * purchasedLevel;
      const statKey = upgradeData.statKey;

      if (upgradeData.modifierType === 'flat')
      {
        flatBonuses[statKey] = (flatBonuses[statKey] ?? 0) + totalValue;
      } else if (upgradeData.modifierType === 'percent')
      {
        percentBonuses[statKey] = (percentBonuses[statKey] ?? 0) + totalValue;
      }
    }

    // Применяем flat бонусы — проверяем что bonus не undefined
    for (const [key, bonus] of Object.entries(flatBonuses))
    {
      if (bonus === undefined) continue;
      const statKey = key as keyof PlayerStats;
      (result[statKey] as number) += bonus;
    }

    // Применяем percent бонусы — проверяем что bonus не undefined
    for (const [key, bonus] of Object.entries(percentBonuses))
    {
      if (bonus === undefined) continue;
      const statKey = key as keyof PlayerStats;
      const baseVal = BASE_PLAYER_STATS[statKey] as number;
      (result[statKey] as number) = baseVal * (1 + bonus / 100);
    }

    // Применяем ограничения statCap
    for (const upgradeData of Object.values(META_UPGRADES_DATA))
    {
      if (upgradeData.statCap !== null)
      {
        const key = upgradeData.statKey;
        (result[key] as number) = Math.min(result[key] as number, upgradeData.statCap);
      }
    }

    result['critChance'] = Math.min(result['critChance'], MAX_CRIT_CHANCE);

    // Бонусы скина
    if (activeSkinId)
    {
      const skinLevel = skinUpgradeLevels?.[activeSkinId] ?? 0;
      const skinBonuses = getActiveSkinBonuses(activeSkinId, skinLevel);
      for (const bonus of skinBonuses)
      {
        if (bonus.statKey && bonus.value !== null)
        {
          (result[bonus.statKey] as number) += bonus.value;
        }
      }
    }

    result['maxHp'] = Math.floor(result['maxHp']);
    result['hp'] = result['maxHp'];
    result['damage'] = Math.round(result['damage'] * 10) / 10;
    result['attackSpeed'] = Math.round(result['attackSpeed'] * 100) / 100;
    result['moveSpeed'] = Math.floor(result['moveSpeed']);
    result['critChance'] = Math.round(result['critChance'] * 10) / 10;
    result['critMultiplier'] = Math.round(result['critMultiplier'] * 10) / 10;
    result['coinRadius'] = Math.floor(result['coinRadius']);
    result['coinMultiplier'] = Math.round(result['coinMultiplier'] * 100) / 100;

    return result;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ПРОГРЕССИЯ: ОПЫТ И УРОВНИ
  // ─────────────────────────────────────────────────────────────────────────

  addExp(amount: number): { leveledUp: boolean; newLevel: number }
  {
    const current = this.snapshot;
    let exp = current.exp + amount;
    let level = current.level;
    let leveledUp = false;

    while (level < MAX_PLAYER_LEVEL)
    {
      const expToNextLevel = calcExpToNextLevel(level);
      if (exp < expToNextLevel) break;
      exp -= expToNextLevel;
      level += 1;
      leveledUp = true;
    }

    if (leveledUp)
    {
      const newStats = this.recalculateStats(
        current.metaUpgrades,
        current.selectedSkinId,
        current.skinUpgradeLevels,
      );
      this._player$.next({
        ...current,
        level,
        exp,
        expToNextLevel: calcExpToNextLevel(level),
        stats: newStats,
      });
    } else
    {
      this._player$.next({ ...current, exp });
    }

    return { leveledUp, newLevel: level };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ВАЛЮТА
  // ─────────────────────────────────────────────────────────────────────────

  addCoins(amount: number): void
  {
    if (amount <= 0) return;
    const current = this.snapshot;
    this._player$.next({
      ...current,
      coins: current.coins + amount,
    });
  }

  spendCoins(amount: number): boolean
  {
    if (amount <= 0) return true;
    const current = this.snapshot;
    if (current.coins < amount) return false;
    this._player$.next({
      ...current,
      coins: current.coins - amount,
    });
    return true;
  }

  addCrystals(amount: number): void
  {
    if (amount <= 0) return;
    const current = this.snapshot;
    this._player$.next({
      ...current,
      crystals: current.crystals + amount,
    });
  }

  spendCrystals(amount: number): boolean
  {
    if (amount <= 0) return true;
    const current = this.snapshot;
    if (current.crystals < amount) return false;
    this._player$.next({
      ...current,
      crystals: current.crystals - amount,
    });
    return true;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // МЕТ-АПГРЕЙДЫ
  // ─────────────────────────────────────────────────────────────────────────

  applyMetaUpgrade(upgradeId: MetaUpgradeId): void
  {
    const current = this.snapshot;
    const currentLevel = current.metaUpgrades[upgradeId] ?? 0;
    const upgradeData = META_UPGRADES_DATA[upgradeId];
    if (currentLevel >= upgradeData.maxLevel) return;

    const newMetaUpgrades: PlayerMetaUpgradeState = {
      ...current.metaUpgrades,
      [upgradeId]: currentLevel + 1,
    };

    const newStats = this.recalculateStats(
      newMetaUpgrades,
      current.selectedSkinId,
      current.skinUpgradeLevels,
    );

    this._player$.next({
      ...current,
      metaUpgrades: newMetaUpgrades,
      stats: newStats,
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ОРУЖИЕ
  // ─────────────────────────────────────────────────────────────────────────

  addWeapon(weaponId: WeaponId): void
  {
    const current = this.snapshot;
    const already = current.ownedWeapons.some(w => w.id === weaponId);
    if (already) return;

    this._player$.next({
      ...current,
      ownedWeapons: [
        ...current.ownedWeapons,
        { id: weaponId, upgradeLevel: 0 },
      ],
    });
  }

  equipWeapon(weaponId: WeaponId): void
  {
    const current = this.snapshot;
    const owned = current.ownedWeapons.some(w => w.id === weaponId);
    if (!owned) return;

    this._player$.next({
      ...current,
      selectedWeaponId: weaponId,
    });
  }

  upgradeWeapon(weaponId: WeaponId): void
  {
    const current = this.snapshot;
    const owned = current.ownedWeapons.find(w => w.id === weaponId);
    if (!owned) return;
    const maxLevel = WEAPONS_DATA[weaponId].maxUpgradeLevel;
    if (owned.upgradeLevel >= maxLevel) return;
    const ownedWeapons: OwnedWeapon[] = current.ownedWeapons.map(w =>
      w.id === weaponId
        ? { ...w, upgradeLevel: w.upgradeLevel + 1 }
        : w
    );
    this._player$.next({ ...current, ownedWeapons });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // СПОСОБНОСТИ
  // ─────────────────────────────────────────────────────────────────────────

  addAbility(abilityId: AbilityId): void
  {
    const current = this.snapshot;
    const already = current.ownedAbilities.some(a => a.id === abilityId);
    if (already) return;

    this._player$.next({
      ...current,
      ownedAbilities: [
        ...current.ownedAbilities,
        { id: abilityId, upgradeLevel: 0 },
      ],
    });
  }

  equipAbility(abilityId: AbilityId, slot: AbilitySlot): void
  {
    const current = this.snapshot;
    const owned = current.ownedAbilities.some(a => a.id === abilityId);
    if (!owned) return;

    // Проверяем соответствие слота типу способности
    const abilityData = ABILITIES_DATA[abilityId];
    const isSlotValid =
      (slot === 'ability1' && abilityData.slotType === 'active') ||
      (slot === 'ability2' && abilityData.slotType === 'ultimate');

    if (!isSlotValid)
    {
      console.warn(
        `[PlayerService] Ability '${abilityId}' (${abilityData.slotType}) ` +
        `cannot be equipped in slot '${slot}'`
      );
      return;
    }

    this._player$.next({
      ...current,
      selectedAbilityIds: {
        ...current.selectedAbilityIds,
        [slot]: abilityId,
      },
    });
  }

  upgradeAbility(abilityId: AbilityId): void
  {
    const current = this.snapshot;
    const owned = current.ownedAbilities.find(a => a.id === abilityId);
    if (!owned) return;
    const maxLevel = ABILITIES_DATA[abilityId].maxUpgradeLevel;
    if (owned.upgradeLevel >= maxLevel) return;
    const ownedAbilities: OwnedAbility[] = current.ownedAbilities.map(a =>
      a.id === abilityId
        ? { ...a, upgradeLevel: a.upgradeLevel + 1 }
        : a
    );
    this._player$.next({ ...current, ownedAbilities });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // СКИНЫ
  // ─────────────────────────────────────────────────────────────────────────

  equipSkin(skinId: SkinId): void
  {
    const current = this.snapshot;
    if (!current.ownedSkins.includes(skinId)) return;

    const newStats = this.recalculateStats(
      current.metaUpgrades,
      skinId,
      current.skinUpgradeLevels,
    );

    this._player$.next({
      ...current,
      selectedSkinId: skinId,
      stats: newStats,
    });
  }

  addSkin(skinId: SkinId): void
  {
    const current = this.snapshot;
    if (current.ownedSkins.includes(skinId)) return;

    this._player$.next({
      ...current,
      ownedSkins: [...current.ownedSkins, skinId],
      skinUpgradeLevels: {
        ...current.skinUpgradeLevels,
        [skinId]: 0,
      },
    });
  }

  upgradeSkin(skinId: SkinId): void
  {
    const current = this.snapshot;
    if (!current.ownedSkins.includes(skinId)) return;

    const skinData = SKINS_DATA[skinId];
    const currentLevel = current.skinUpgradeLevels?.[skinId] ?? 0;

    if (currentLevel >= skinData.maxUpgradeLevel) return;

    const skinUpgradeLevels: Partial<Record<SkinId, number>> = {
      ...current.skinUpgradeLevels,
      [skinId]: currentLevel + 1,
    };

    const newStats = skinId === current.selectedSkinId
      ? this.recalculateStats(current.metaUpgrades, skinId, skinUpgradeLevels)
      : current.stats;

    this._player$.next({
      ...current,
      skinUpgradeLevels,
      stats: newStats,
    });
  }
  // ─────────────────────────────────────────────────────────────────────────
  // БЛАГОСЛОВЕНИЕ (Миссия 5 → Миссия 6)
  // ─────────────────────────────────────────────────────────────────────────

  setBlessingActive(active: boolean): void
  {
    const current = this.snapshot;
    this._player$.next({ ...current, blessingActive: active });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ПОЛУЧИТЬ ДАННЫЕ ДЛЯ ПЕРЕДАЧИ В PHASER ЧЕРЕЗ EventBus
  // phaser-game.component.ts вызывает перед EventBus.emit('start_mission')
  // ─────────────────────────────────────────────────────────────────────────
  getMissionPayload(): PlayerMissionPayload
  {
    const current = this.snapshot;

    const weaponOwned = current.ownedWeapons.find(
      w => w.id === current.selectedWeaponId
    );
    const ability1Owned = current.ownedAbilities.find(
      a => a.id === current.selectedAbilityIds.ability1
    );
    const ability2Owned = current.ownedAbilities.find(
      a => a.id === current.selectedAbilityIds.ability2
    );

    return {
      stats: current.stats,
      weaponStats: resolveWeaponStats(
        current.selectedWeaponId,
        weaponOwned?.upgradeLevel ?? 0,
      ),
      ability1Stats: resolveAbilityStats(
        current.selectedAbilityIds.ability1,
        ability1Owned?.upgradeLevel ?? 0,
      ),
      ability2Stats: resolveAbilityStats(
        current.selectedAbilityIds.ability2,
        ability2Owned?.upgradeLevel ?? 0,
      ),
      blessingActive: current.blessingActive,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ПРЯМАЯ УСТАНОВКА (для SaveService.load())
  // ─────────────────────────────────────────────────────────────────────────
  setPlayerData(data: PlayerData): void
  {
    this._player$.next(data);
  }
}