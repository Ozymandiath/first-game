// ─────────────────────────────────────────────────────────────────────────────
// SHOP SERVICE — ИСПРАВЛЕНО
// В магазине только покупка новых предметов и экипировка.
// Улучшение — только через UpgradesComponent.
// ─────────────────────────────────────────────────────────────────────────────
import { Injectable } from '@angular/core';
import { WeaponId }  from '../../shared/models/player.model';
import { AbilityId } from '../../shared/models/player.model';
import { SkinId }    from '../../shared/models/player.model';
import { WEAPONS_DATA }   from '../../shared/models/weapon.model';
import { ABILITIES_DATA } from '../../shared/models/ability.model';
import {
  SKINS_DATA,
  ShopCatalog,
  ShopWeaponItem,
  ShopAbilityItem,
  ShopSkinItem,
  ShopItemStatus,
  ShopOperationResult,
  PurchaseRequest,
  EquipRequest,
  resolveItemStatus,
} from '../../shared/models/shop-item.model';
import { resolveWeaponStats }  from '../../shared/models/weapon.model';
import { resolveAbilityStats } from '../../shared/models/ability.model';
import { PlayerService } from './player.service';
import { SaveService }   from './save.service';

@Injectable({ providedIn: 'root' })
export class ShopService {
  constructor(
    private readonly playerService: PlayerService,
    private readonly saveService:   SaveService,
  ) {}

  // ─── Построить каталог ───────────────────────────────────────────────────
  buildCatalog(): ShopCatalog {
    const player = this.playerService.snapshot;

    const weapons = (Object.keys(WEAPONS_DATA) as WeaponId[])
      .map(id => this.buildWeaponItem(id))
      .sort(this.sortByStatus);

    const abilities = (Object.keys(ABILITIES_DATA) as AbilityId[])
      .map(id => this.buildAbilityItem(id))
      .sort(this.sortByStatus);

    const skins = (Object.keys(SKINS_DATA) as SkinId[])
      .map(id => this.buildSkinItem(id))
      .sort((a, b) => {
        if (a.isEquipped && !b.isEquipped) return -1;
        if (!a.isEquipped && b.isEquipped) return 1;
        return SKINS_DATA[a.skinId].displayOrder - SKINS_DATA[b.skinId].displayOrder;
      });

    return {
      weapons,
      abilities,
      skins,
      playerCoins:    player.coins,
      playerCrystals: player.crystals,
      playerLevel:    player.level,
    };
  }

  // ─── Покупка ─────────────────────────────────────────────────────────────
  purchaseItem(request: PurchaseRequest): ShopOperationResult {
    const player = this.playerService.snapshot;

    switch (request.itemType) {

      case 'weapon': {
        const weaponId = request.itemId as WeaponId;
        const data     = WEAPONS_DATA[weaponId];
        if (!data) return { success: false, reason: 'item_not_found' };
        if (player.ownedWeapons.some(w => w.id === weaponId)) {
          return { success: false, reason: 'already_owned' };
        }
        if (player.level < data.recommendedPlayerLevel) {
          return { success: false, reason: 'level_requirement_not_met', requiredLevel: data.recommendedPlayerLevel };
        }
        if (!this.playerService.spendCoins(data.purchaseCost)) {
          return { success: false, reason: 'not_enough_coins' };
        }
        this.playerService.addWeapon(weaponId);
        break;
      }

      case 'ability': {
        const abilityId = request.itemId as AbilityId;
        const data      = ABILITIES_DATA[abilityId];
        if (!data) return { success: false, reason: 'item_not_found' };
        if (player.ownedAbilities.some(a => a.id === abilityId)) {
          return { success: false, reason: 'already_owned' };
        }
        if (player.level < data.recommendedPlayerLevel) {
          return { success: false, reason: 'level_requirement_not_met', requiredLevel: data.recommendedPlayerLevel };
        }
        if (!this.playerService.spendCoins(data.purchaseCost)) {
          return { success: false, reason: 'not_enough_coins' };
        }
        this.playerService.addAbility(abilityId);
        break;
      }

      case 'skin': {
        const skinId = request.itemId as SkinId;
        const data   = SKINS_DATA[skinId];
        if (!data) return { success: false, reason: 'item_not_found' };
        if (player.ownedSkins.includes(skinId) || data.isDefault) {
          return { success: false, reason: 'already_owned' };
        }
        if (player.level < data.recommendedPlayerLevel) {
          return { success: false, reason: 'level_requirement_not_met', requiredLevel: data.recommendedPlayerLevel };
        }
        const spent = data.currency === 'coins'
          ? this.playerService.spendCoins(data.price)
          : this.playerService.spendCrystals(data.price);
        if (!spent) {
          return { success: false, reason: data.currency === 'coins' ? 'not_enough_coins' : 'not_enough_crystals' };
        }
        this.playerService.addSkin(skinId);
        break;
      }

      default:
        return { success: false, reason: 'item_not_found' };
    }

    this.saveService.saveNow();
    return { success: true, reason: 'ok' };
  }

  // ─── Экипировка ──────────────────────────────────────────────────────────
  equipItem(request: EquipRequest): ShopOperationResult {
    const player = this.playerService.snapshot;

    switch (request.itemType) {

      case 'weapon': {
        const weaponId = request.itemId as WeaponId;
        if (!player.ownedWeapons.some(w => w.id === weaponId)) {
          return { success: false, reason: 'item_not_found' };
        }
        if (player.selectedWeaponId === weaponId) {
          return { success: false, reason: 'already_equipped' };
        }
        this.playerService.equipWeapon(weaponId);
        break;
      }

      case 'ability': {
        const abilityId = request.itemId as AbilityId;
        if (!player.ownedAbilities.some(a => a.id === abilityId)) {
          return { success: false, reason: 'item_not_found' };
        }
        if (!request.abilitySlot) {
          return { success: false, reason: 'item_not_found' };
        }
        this.playerService.equipAbility(abilityId, request.abilitySlot);
        break;
      }

      case 'skin': {
        const skinId = request.itemId as SkinId;
        if (!player.ownedSkins.includes(skinId)) {
          return { success: false, reason: 'item_not_found' };
        }
        if (player.selectedSkinId === skinId) {
          return { success: false, reason: 'already_equipped' };
        }
        this.playerService.equipSkin(skinId);
        break;
      }

      default:
        return { success: false, reason: 'item_not_found' };
    }

    this.saveService.saveNow();
    return { success: true, reason: 'ok' };
  }

  // ─── Приватные методы ─────────────────────────────────────────────────────

  private buildWeaponItem(weaponId: WeaponId): ShopWeaponItem {
    const player     = this.playerService.snapshot;
    const data       = WEAPONS_DATA[weaponId];
    const ownedEntry = player.ownedWeapons.find(w => w.id === weaponId);
    const isOwned    = !!ownedEntry || data.isStarterWeapon;
    const isEquipped = player.selectedWeaponId === weaponId;
    const upgradeLevel = ownedEntry?.upgradeLevel ?? 0;

    const status = resolveItemStatus(
      isOwned, isEquipped, player.level, data.recommendedPlayerLevel
    );

    return {
      type:                'weapon',
      weaponId,
      data,
      status,
      currentUpgradeLevel: upgradeLevel,
      resolvedStats:       resolveWeaponStats(weaponId, upgradeLevel),
      nextUpgradeCost:     null, // В магазине не улучшаем
      isMaxUpgradeLevel:   false,
      isEquipped,
    };
  }

  private buildAbilityItem(abilityId: AbilityId): ShopAbilityItem {
    const player     = this.playerService.snapshot;
    const data       = ABILITIES_DATA[abilityId];
    const ownedEntry = player.ownedAbilities.find(a => a.id === abilityId);
    const isOwned    = !!ownedEntry || data.isStarterAbility;
    const upgradeLevel = ownedEntry?.upgradeLevel ?? 0;

    let equippedInSlot = null;
    if (player.selectedAbilityIds.ability1 === abilityId) equippedInSlot = 'ability1' as const;
    if (player.selectedAbilityIds.ability2 === abilityId) equippedInSlot = 'ability2' as const;
    const isEquipped = equippedInSlot !== null;

    const status = resolveItemStatus(
      isOwned, isEquipped, player.level, data.recommendedPlayerLevel
    );

    return {
      type:                'ability',
      abilityId,
      data,
      status,
      currentUpgradeLevel: upgradeLevel,
      resolvedStats:       resolveAbilityStats(abilityId, upgradeLevel),
      nextUpgradeCost:     null, // В магазине не улучшаем
      isMaxUpgradeLevel:   false,
      equippedInSlot,
      slotType:            data.slotType,
    };
  }

  private buildSkinItem(skinId: SkinId): ShopSkinItem {
    const player  = this.playerService.snapshot;
    const data    = SKINS_DATA[skinId];
    const isOwned = player.ownedSkins.includes(skinId) || data.isDefault;
    const isEquipped = player.selectedSkinId === skinId;

    const status = resolveItemStatus(
      isOwned, isEquipped, player.level, data.recommendedPlayerLevel
    );

    return { type: 'skin', skinId, data, status, isEquipped };
  }

  private sortByStatus(
    a: ShopWeaponItem | ShopAbilityItem,
    b: ShopWeaponItem | ShopAbilityItem
  ): number {
    const order: Record<ShopItemStatus, number> = {
      equipped: 0, can_upgrade: 1, owned: 2, available: 3, locked: 4,
    };
    if (order[a.status] !== order[b.status]) {
      return order[a.status] - order[b.status];
    }
    return a.data.recommendedPlayerLevel - b.data.recommendedPlayerLevel;
  }
}