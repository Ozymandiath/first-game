import { EventBus } from '../EventBus';
import {
  RunUpgradeId,
  RunUpgradeState,
  RunUpgradeStatEffect,
  RunUpgradeSpecialEffect,
  DoubleShotParams,
  ExplosiveBulletsParams,
  VampirismParams,
  CompanionParams,
  RUN_UPGRADES,
  createEmptyRunUpgradeState,
  applyRunUpgradeStatsToBase,
} from '../../app/shared/models/run-upgrade.model';
import { HeroRuntime } from '../entities/hero/HeroRuntime';
import { BaseEnemyRuntime } from '../entities/enemies/BaseEnemyRuntime';

export class RunUpgradeSystem {
  private state: RunUpgradeState = createEmptyRunUpgradeState();
  private hero: HeroRuntime | null = null;

  constructor(private readonly scene: Phaser.Scene) {}

  reset(): void {
    this.state = createEmptyRunUpgradeState();
    this.hero = null;
  }

  setHero(hero: HeroRuntime): void {
    this.hero = hero;
  }

  getState(): RunUpgradeState {
    return this.state;
  }

  applyUpgrade(upgradeId: RunUpgradeId): void {
    const upgrade = RUN_UPGRADES[upgradeId];
    if (!upgrade) {
      console.error(`[RunUpgradeSystem] Unknown upgrade: ${upgradeId}`);
      return;
    }

    const currentStacks = this.state.stackCounts[upgradeId] || 0;
    const maxStacks = upgrade.effect.maxStacks;

    if (maxStacks !== null && currentStacks >= maxStacks) {
      console.warn(`[RunUpgradeSystem] ${upgradeId} reached max stacks (${maxStacks})`);
      return;
    }

    if (upgrade.effect.effectType === 'stat') {
      this.applyStatEffect(upgradeId, upgrade.effect);
    } else {
      this.applySpecialEffect(upgrade.effect);
    }

    this.state.stackCounts[upgradeId] = currentStacks + 1;
    this.state.selectedUpgrades.push({ upgradeId, stackNumber: currentStacks + 1 });

    console.log(`[RunUpgradeSystem] Applied ${upgradeId} (stack ${currentStacks + 1})`);

    // Пересчитываем статы героя
    this.recalculateHeroStats();
  }

  private applyStatEffect(upgradeId: RunUpgradeId, effect: RunUpgradeStatEffect): void {
    const { statKey, modifierType, value } = effect;

    if (!this.state.statModifiers[statKey]) {
      this.state.statModifiers[statKey] = { flat: 0, percent: 0 };
    }

    if (modifierType === 'flat') {
      this.state.statModifiers[statKey]!.flat += value;
    } else {
      this.state.statModifiers[statKey]!.percent += value;
    }

    // Особый случай: maxHp — сразу лечим героя
    if (statKey === 'maxHp' && this.hero) {
      this.hero.heal(value);
      EventBus.emit('hp_changed', {
        currentHp: this.hero.getHp(),
        maxHp: this.hero.getMaxHp(),
        delta: value,
        isCritical: false,
      });
    }
  }

  private applySpecialEffect(effect: RunUpgradeSpecialEffect): void {
    const { params, stackable } = effect;

    if (params.mechanicType === 'double_shot') {
      const p = params as DoubleShotParams;
      const current = this.state.activeMechanics.double_shot;
      if (current && stackable) {
        current.totalExtraProjectiles += p.extraProjectiles;
        current.stacks += 1;
      } else {
        this.state.activeMechanics.double_shot = { 
          totalExtraProjectiles: p.extraProjectiles, 
          stacks: 1 
        };
      }
    } else if (params.mechanicType === 'explosive_bullets') {
      const p = params as ExplosiveBulletsParams;
      const current = this.state.activeMechanics.explosive_bullets;
      if (current && stackable) {
        current.aoeRadius += p.stackAoeIncrease;
        current.aoeDamage += p.stackDmgIncrease;
        current.stacks += 1;
      } else {
        this.state.activeMechanics.explosive_bullets = { 
          aoeRadius: p.aoeRadius, 
          aoeDamage: p.aoeDamage, 
          stacks: 1 
        };
      }
    } else if (params.mechanicType === 'vampirism') {
      const p = params as VampirismParams;
      const current = this.state.activeMechanics.vampirism;
      if (current && stackable) {
        current.totalHealAmount += p.healAmount;
        current.stacks += 1;
      } else {
        this.state.activeMechanics.vampirism = { 
          totalHealAmount: p.healAmount, 
          stacks: 1 
        };
      }
    } else if (params.mechanicType === 'companion') {
      const p = params as CompanionParams;
      if (!this.state.activeMechanics.companion) {
        this.state.activeMechanics.companion = {
          companionDamage: p.companionDamage,
          companionAttackSpeed: p.companionAttackSpeed,
          companionRange: p.companionRange,
          stacks: 1,
        };
        EventBus.emit('spawn_companion', p);
      }
    }
  }

  onEnemyKilled(enemy: BaseEnemyRuntime): void {
    // Вампиризм
    const vampirism = this.state.activeMechanics.vampirism;
    if (vampirism && this.hero) {
      this.hero.heal(vampirism.totalHealAmount);
      EventBus.emit('hp_changed', {
        currentHp: this.hero.getHp(),
        maxHp: this.hero.getMaxHp(),
        delta: vampirism.totalHealAmount,
        isCritical: false,
      });
    }

    // Взрывные пули — Game.ts слушает create_explosion и применяет AoE.
    const explosive = this.state.activeMechanics.explosive_bullets;
    if (explosive) {
      EventBus.emit('create_explosion', {
        x: enemy.sprite.x,
        y: enemy.sprite.y,
        radius: explosive.aoeRadius,
        damage: explosive.aoeDamage,
      });
    }
  }

  // Пересчет статов героя с модификаторами
  private recalculateHeroStats(): void {
    if (!this.hero) return;

    const baseStats = this.hero.getBaseStats();
    const modifiedStats = applyRunUpgradeStatsToBase(baseStats, this.state.statModifiers);

    this.hero.updateStats(modifiedStats);

    console.log('[RunUpgradeSystem] Hero stats updated:', modifiedStats);
  }
}