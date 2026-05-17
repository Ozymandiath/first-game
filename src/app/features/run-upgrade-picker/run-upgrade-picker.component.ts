import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { EventBus, EventBusSubscriptions } from '../../../game/EventBus';
import { TranslatePipe } from '../../core/pipes/translate.pipe';
import { LocalizationService } from '../../core/services/localization.service';
import {
  RUN_UPGRADES,
  RunUpgradeId,
  RunUpgradeData,
  RARITY_WEIGHTS,
  RunUpgradeState,
} from '../../shared/models/run-upgrade.model';

interface UpgradeOption {
  id: RunUpgradeId;
  data: RunUpgradeData;
  currentStacks: number;
  isMaxed: boolean;
}

@Component({
  selector: 'app-run-upgrade-picker',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  templateUrl: './run-upgrade-picker.component.html',
  styleUrl: './run-upgrade-picker.component.scss',
})
export class RunUpgradePickerComponent implements OnInit, OnDestroy {
  visible = false;
  options: UpgradeOption[] = [];
  private readonly subs = new EventBusSubscriptions();
  private currentRunState: RunUpgradeState | null = null;
  private selectionLocked = false;

  constructor(private readonly localization: LocalizationService) {}

  ngOnInit(): void {
    this.subs.add(
      EventBus.on('wave_complete', (event) => {
        if (event.shouldShowUpgradePicker && !event.isLastWave && !this.visible) {
          this.selectionLocked = false;
          this.currentRunState = event.currentRunUpgradeState;
          this.options = this.generateRandomUpgrades(3);
          this.visible = true;
          EventBus.emit('pause_game');
        }
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribeAll();
  }

  pick(upgradeId: RunUpgradeId): void {
    if (this.selectionLocked || !this.visible) return;

    this.selectionLocked = true;
    this.visible = false;
    this.options = [];

    EventBus.emit('run_upgrade_selected', upgradeId);
    EventBus.emit('resume_game');
  }

  getUpgradeName(option: UpgradeOption): string {
    const key = `run_upgrade.${option.id}.name`;
    return this.localization.translate(key);
  }

  getUpgradeDescription(option: UpgradeOption): string {
    const key = `run_upgrade.${option.id}.description`;
    return this.localization.translate(key);
  }

  getStackText(option: UpgradeOption): string {
    if (option.currentStacks === 0) return '';
    return `Стак ${option.currentStacks + 1}`;
  }

  getRarityClass(rarity: string): string {
    return `rarity-${rarity}`;
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Генерация случайных усилений
  // ═══════════════════════════════════════════════════════════════════════

  private generateRandomUpgrades(count: number): UpgradeOption[] {
    const state = this.currentRunState;
    if (!state) return this.getFallbackUpgrades(count);

    const available = Object.values(RUN_UPGRADES).filter((upgrade) => {
      const currentStacks = state.stackCounts[upgrade.id] ?? 0;
      const maxStacks = upgrade.effect.maxStacks;
      return maxStacks === null || currentStacks < maxStacks;
    });

    if (available.length === 0) return this.getFallbackUpgrades(count);

    const selected: RunUpgradeData[] = [];
    const pool = [...available];

    for (let i = 0; i < count && pool.length > 0; i++) {
      const upgrade = this.weightedRandomPick(pool);
      selected.push(upgrade);
      
      const index = pool.findIndex((u) => u.id === upgrade.id);
      if (index !== -1) pool.splice(index, 1);
    }

    while (selected.length < count && pool.length > 0) {
      selected.push(pool.shift()!);
    }

    return selected.map((data) => {
      const currentStacks = state.stackCounts[data.id] ?? 0;
      const maxStacks = data.effect.maxStacks;
      return {
        id: data.id,
        data,
        currentStacks,
        isMaxed: maxStacks !== null && currentStacks >= maxStacks,
      };
    });
  }

  private weightedRandomPick(pool: RunUpgradeData[]): RunUpgradeData {
    const totalWeight = pool.reduce(
      (sum, u) => sum + RARITY_WEIGHTS[u.rarity],
      0
    );

    let random = Math.random() * totalWeight;

    for (const upgrade of pool) {
      random -= RARITY_WEIGHTS[upgrade.rarity];
      if (random <= 0) return upgrade;
    }

    return pool[pool.length - 1];
  }

  private getFallbackUpgrades(count: number): UpgradeOption[] {
    const fallbackIds: RunUpgradeId[] = [
      'run_damage_boost',
      'run_attack_speed_boost',
      'run_max_hp_boost',
    ];

    return fallbackIds.slice(0, count).map((id) => ({
      id,
      data: RUN_UPGRADES[id],
      currentStacks: 0,
      isMaxed: false,
    }));
  }
}