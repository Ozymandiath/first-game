import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { UpgradeService } from '../../core/services/upgrade.service';
import { PlayerService } from '../../core/services/player.service';
import
  {
    MetaUpgradeId,
    MetaUpgradeData,
    UpgradeCategory,
    UpgradeInfo,
  } from '../../shared/models/upgrade.model';
import { TranslatePipe } from '../../core/pipes/translate.pipe';
import { WeaponId, AbilityId, AbilitySlot, SkinId, PlayerStats } from '../../shared/models/player.model';
import
  {
    WEAPONS_DATA,
    resolveWeaponStats,
    getWeaponNextUpgradeCost,
    ResolvedWeaponStats,
  } from '../../shared/models/weapon.model';
import
  {
    ABILITIES_DATA,
    resolveAbilityStats,
    getAbilityNextUpgradeCost,
    ResolvedAbilityStats,
    AbilitySlotType,
  } from '../../shared/models/ability.model';
import
  {
    SKINS_DATA,
    getSkinNextUpgradeCost,
  } from '../../shared/models/shop-item.model';
import { SaveService } from '../../core/services/save.service';

type TabType = 'hero' | 'weapons' | 'abilities' | 'skins';

interface WeaponDisplay
{
  weaponId: WeaponId;
  name: string;
  description: string;
  currentLevel: number;
  maxLevel: number;
  isEquipped: boolean;
  stats: ResolvedWeaponStats;
  nextLevelStats: ResolvedWeaponStats | null;
  nextLevelCost: number | null;
  canUpgrade: boolean;
}

interface AbilityDisplay
{
  abilityId: AbilityId;
  name: string;
  description: string;
  currentLevel: number;
  maxLevel: number;
  stats: ResolvedAbilityStats;
  nextLevelStats: ResolvedAbilityStats | null;
  nextLevelCost: number | null;
  canUpgrade: boolean;
  slotType: AbilitySlotType;
  isEquippedInSlot: AbilitySlot | null;
}

interface ActiveSlotDisplay
{
  slot: AbilitySlot;
  label: string;
  hotkey: string;
  slotType: AbilitySlotType;
  ability: AbilityDisplay | null;
}

interface SkinDisplay
{
  skinId: SkinId;
  name: string;
  description: string;
  isEquipped: boolean;
  currentLevel: number;
  maxLevel: number;
  nextLevelCost: number | null;
  canUpgrade: boolean;
  currentBonus: number;
  nextBonus: number | null;
  visualEffect: string | null;
  baseSkinBonus: string | null;
}

@Component({
  selector: 'app-upgrades',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  templateUrl: './upgrades.component.html',
  styleUrl: './upgrades.component.scss',
})
export class UpgradesComponent implements OnInit
{
  activeTab: TabType = 'hero';

  heroUpgrades: UpgradeInfo[] = [];

  readonly categoryKeys: UpgradeCategory[] = ['survival', 'combat', 'mobility', 'economy'];
  readonly categoryLabels: Record<UpgradeCategory, string> = {
    survival: 'Выживание',
    combat: 'Бой',
    mobility: 'Мобильность',
    economy: 'Экономика',
  };

  weapons: WeaponDisplay[] = [];

  activeSlots: ActiveSlotDisplay[] = [];
  allAbilities: AbilityDisplay[] = [];

  skins: SkinDisplay[] = [];

  constructor(
    private readonly router: Router,
    private readonly upgradeService: UpgradeService,
    public readonly playerService: PlayerService,
    private readonly saveService: SaveService,
  ) { }

  ngOnInit(): void
  {
    this.loadAll();
  }

  setTab(tab: TabType): void
  {
    this.activeTab = tab;
  }

  private loadAll(): void
  {
    this.loadHeroUpgrades();
    this.loadWeapons();
    this.loadAbilities();
    this.loadSkins();
  }

  // ═══════════════════════════════════════════════════════════════════
  // ГЕРОЙ
  // ═══════════════════════════════════════════════════════════════════

  private loadHeroUpgrades(): void
  {
    const player = this.playerService.snapshot;
    const byCategory = this.upgradeService.getUpgradesByCategory();

    this.heroUpgrades = [];

    for (const category of this.categoryKeys)
    {
      for (const upgradeData of byCategory[category])
      {
        const currentLevel = player.metaUpgrades[upgradeData.id] ?? 0;

        // Правильная типобезопасная индексация PlayerStats
        const statKey = upgradeData.statKey;
        const currentStatValue = player.stats[statKey] as number;

        const info = this.upgradeService.getUpgradeInfo(
          upgradeData.id,
          currentLevel,
          currentStatValue,
          player.coins,
          player.level,
        );

        this.heroUpgrades.push(info);
      }
    }
  }

  getUpgradesByCategory(category: UpgradeCategory): UpgradeInfo[]
  {
    return this.heroUpgrades.filter(u => u.data.category === category);
  }

  hasCategoryUpgrades(category: UpgradeCategory): boolean
  {
    return this.getUpgradesByCategory(category).length > 0;
  }

  buyHeroUpgrade(id: MetaUpgradeId): void
  {
    const result = this.upgradeService.purchaseUpgrade(id);
    if (result.success)
    {
      this.loadAll();
    }
  }

  // ═══════════════════════════════════════════════════════════════════
  // ОРУЖИЕ
  // ═══════════════════════════════════════════════════════════════════

  private loadWeapons(): void
  {
    const player = this.playerService.snapshot;
    this.weapons = [];

    for (const owned of player.ownedWeapons)
    {
      const data = WEAPONS_DATA[owned.id];
      if (!data) continue;

      const stats = resolveWeaponStats(owned.id, owned.upgradeLevel);
      const nextLevelStats = owned.upgradeLevel < data.maxUpgradeLevel
        ? resolveWeaponStats(owned.id, owned.upgradeLevel + 1)
        : null;
      const nextLevelCost = getWeaponNextUpgradeCost(owned.id, owned.upgradeLevel);

      this.weapons.push({
        weaponId: owned.id,
        name: data.nameKey,
        description: data.descriptionKey,
        currentLevel: owned.upgradeLevel,
        maxLevel: data.maxUpgradeLevel,
        isEquipped: player.selectedWeaponId === owned.id,
        stats,
        nextLevelStats,
        nextLevelCost,
        canUpgrade: nextLevelCost !== null && player.coins >= nextLevelCost,
      });
    }

    this.weapons.sort((a, b) =>
    {
      if (a.isEquipped && !b.isEquipped) return -1;
      if (!a.isEquipped && b.isEquipped) return 1;
      return 0;
    });
  }

  equipWeapon(weaponId: WeaponId): void
  {
    this.playerService.equipWeapon(weaponId);
    this.saveService.saveNow();
    this.loadWeapons();
  }

  upgradeWeapon(weaponId: WeaponId): void
  {
    const weapon = this.weapons.find(w => w.weaponId === weaponId);
    if (!weapon || !weapon.nextLevelCost) return;

    if (this.playerService.spendCoins(weapon.nextLevelCost))
    {
      this.playerService.upgradeWeapon(weaponId);
      this.saveService.saveNow();
      this.loadAll();
    }
  }

  // ═══════════════════════════════════════════════════════════════════
  // СПОСОБНОСТИ
  // ═══════════════════════════════════════════════════════════════════

  private loadAbilities(): void
  {
    const player = this.playerService.snapshot;
    this.allAbilities = [];

    for (const owned of player.ownedAbilities)
    {
      const data = ABILITIES_DATA[owned.id];
      if (!data) continue;

      const stats = resolveAbilityStats(owned.id, owned.upgradeLevel);
      const nextLevelStats = owned.upgradeLevel < data.maxUpgradeLevel
        ? resolveAbilityStats(owned.id, owned.upgradeLevel + 1)
        : null;
      const nextLevelCost = getAbilityNextUpgradeCost(owned.id, owned.upgradeLevel);

      let isEquippedInSlot: AbilitySlot | null = null;
      if (player.selectedAbilityIds.ability1 === owned.id) isEquippedInSlot = 'ability1';
      if (player.selectedAbilityIds.ability2 === owned.id) isEquippedInSlot = 'ability2';

      this.allAbilities.push({
        abilityId: owned.id,
        name: data.nameKey,
        description: data.descriptionKey,
        currentLevel: owned.upgradeLevel,
        maxLevel: data.maxUpgradeLevel,
        stats,
        nextLevelStats,
        nextLevelCost,
        canUpgrade: nextLevelCost !== null && player.coins >= nextLevelCost,
        slotType: data.slotType,
        isEquippedInSlot,
      });
    }

    this.activeSlots = [
      {
        slot: 'ability1',
        label: 'Активная способность',
        hotkey: 'Q',
        slotType: 'active',
        ability: this.allAbilities.find(a => a.isEquippedInSlot === 'ability1') ?? null,
      },
      {
        slot: 'ability2',
        label: 'Ультимативная',
        hotkey: 'E',
        slotType: 'ultimate',
        ability: this.allAbilities.find(a => a.isEquippedInSlot === 'ability2') ?? null,
      },
    ];
  }

  canEquipInSlot(ability: AbilityDisplay, slot: AbilitySlot): boolean
  {
    if (slot === 'ability1') return ability.slotType === 'active';
    if (slot === 'ability2') return ability.slotType === 'ultimate';
    return false;
  }

  isAlreadyEquippedInSlot(ability: AbilityDisplay, slot: AbilitySlot): boolean
  {
    return ability.isEquippedInSlot === slot;
  }

  equipAbility(abilityId: AbilityId, slot: AbilitySlot): void
  {
    this.playerService.equipAbility(abilityId, slot);
    this.saveService.saveNow();
    this.loadAbilities();
  }

  upgradeAbility(abilityId: AbilityId): void
  {
    const ability = this.allAbilities.find(a => a.abilityId === abilityId);
    if (!ability || !ability.nextLevelCost) return;

    if (this.playerService.spendCoins(ability.nextLevelCost))
    {
      this.playerService.upgradeAbility(abilityId);
      this.saveService.saveNow();
      this.loadAll();
    }
  }

  // ═══════════════════════════════════════════════════════════════════
  // СКИНЫ
  // ═══════════════════════════════════════════════════════════════════

  private loadSkins(): void
  {
    const player = this.playerService.snapshot;
    this.skins = [];

    for (const skinId of player.ownedSkins)
    {
      const data = SKINS_DATA[skinId];
      if (!data) continue;

      const currentLevel = player.skinUpgradeLevels?.[skinId] ?? 0;
      const currentLevelData = data.upgradeLevels[currentLevel] ?? null;
      const nextLevelData = currentLevel < data.maxUpgradeLevel
        ? data.upgradeLevels[currentLevel + 1] ?? null
        : null;
      const nextLevelCost = getSkinNextUpgradeCost(skinId, currentLevel);

      let baseSkinBonus: string | null = null;
      if (data.bonus.statKey && data.bonus.value !== null)
      {
        const statLabels: Record<string, string> = {
          coinMultiplier: '💰 Монеты',
          critChance: '💥 Крит',
          moveSpeed: '🏃 Скорость',
        };
        baseSkinBonus = `+${data.bonus.value} ${statLabels[data.bonus.statKey] ?? data.bonus.statKey}`;
      }

      this.skins.push({
        skinId,
        name: data.nameKey,
        description: data.descriptionKey,
        isEquipped: player.selectedSkinId === skinId,
        currentLevel,
        maxLevel: data.maxUpgradeLevel,
        nextLevelCost,
        canUpgrade: nextLevelCost !== null && player.coins >= nextLevelCost,
        currentBonus: currentLevelData?.coinMultiplierBonus ?? 0,
        nextBonus: nextLevelData?.coinMultiplierBonus ?? null,
        visualEffect: currentLevelData?.visualEffect ?? null,
        baseSkinBonus,
      });
    }

    this.skins.sort((a, b) =>
    {
      if (a.isEquipped && !b.isEquipped) return -1;
      if (!a.isEquipped && b.isEquipped) return 1;
      return SKINS_DATA[a.skinId].displayOrder - SKINS_DATA[b.skinId].displayOrder;
    });
  }

  equipSkin(skinId: SkinId): void
  {
    this.playerService.equipSkin(skinId);
    this.saveService.saveNow();
    this.loadAll();
  }

  upgradeSkin(skinId: SkinId): void
  {
    const skin = this.skins.find(s => s.skinId === skinId);
    if (!skin || !skin.nextLevelCost) return;

    if (this.playerService.spendCoins(skin.nextLevelCost))
    {
      this.playerService.upgradeSkin(skinId);
      this.saveService.saveNow();
      this.loadAll();
    }
  }

  async onBack(): Promise<void>
  {
    await this.router.navigate(['/menu']);
  }
}