import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { EventBus, EventBusSubscriptions } from '../../../game/EventBus';
import { TranslatePipe } from '../../core/pipes/translate.pipe';
import { LocalizationService } from '../../core/services/localization.service';
import { PlayerService } from '../../core/services/player.service';
import { RunUpgradeId, RUN_UPGRADES } from '../../shared/models/run-upgrade.model';
import { DefenseObjectState } from '../../shared/models/wave.model';
import { resolveAbilityStats, ResolvedAbilityStats } from '../../shared/models/ability.model';
import { DeviceDetector } from '../../../game/utils/DeviceDetector';

interface ActiveUpgrade {
  id: RunUpgradeId;
  name: string;
  description: string;
  rarity: string;
  stackNumber: number;
}

interface AbilitySlotDisplay {
  slotKey: 'ability1' | 'ability2';
  hotkey: string;
  abilityName: string;
  cooldownProgress: number;
  remainingMs: number;
  isReady: boolean;
  isEmpty: boolean;
}

@Component({
  selector: 'app-mission-hud',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  templateUrl: './mission-hud.component.html',
  styleUrl: './mission-hud.component.scss',
})
export class MissionHudComponent implements OnInit, OnDestroy {
  readonly isTouchMode = DeviceDetector.prefersTouchControls;
  currentHp = 0;
  maxHp = 0;
  waveCurrent = 0;
  waveTotal = 0;
  coins = 0;
  crystals = 0;
  bossPhase = 1;
  activeUpgrades: ActiveUpgrade[] = [];
  defenseObject: DefenseObjectState | null = null;

  get hpPercent(): number {
    if (this.maxHp <= 0) return 0;
    return Math.max(0, Math.min(100, (this.currentHp / this.maxHp) * 100));
  }

  abilitySlots: AbilitySlotDisplay[] = [
    { slotKey: 'ability1', hotkey: 'Q', abilityName: '', cooldownProgress: 0, remainingMs: 0, isReady: true, isEmpty: true },
    { slotKey: 'ability2', hotkey: 'E', abilityName: '', cooldownProgress: 0, remainingMs: 0, isReady: true, isEmpty: true },
  ];

  private readonly subs = new EventBusSubscriptions();

  constructor(
    private readonly localization: LocalizationService,
    private readonly playerService: PlayerService
  ) {}

  ngOnInit(): void {
    // Initialize abilities immediately from player state
    const player = this.playerService.snapshot;
    const ab1 = player.selectedAbilityIds.ability1;
    const ab2 = player.selectedAbilityIds.ability2;

    const resolveAb = (id: string | null) => {
      if (!id) return null;
      const owned = player.ownedAbilities.find(a => a.id === id);
      return owned ? resolveAbilityStats(id as any, owned.upgradeLevel) : null;
    };

    this.initializeAbilities({
      ability1: resolveAb(ab1),
      ability2: resolveAb(ab2)
    });

    this.subs.add(
      EventBus.on('hp_changed', (e) => { this.currentHp = e.currentHp; this.maxHp = e.maxHp; }),
      EventBus.on('wave_started', (e) => { this.waveCurrent = e.waveNumber; this.waveTotal = e.totalWaves; }),
      EventBus.on('coin_collected', (e) => { this.coins = e.totalInRun; }),
      EventBus.on('crystal_collected', (e) => { this.crystals = e.totalInRun; }),
      EventBus.on('boss_phase_changed', (e) => { this.bossPhase = e.newPhase; }),
      EventBus.on('run_upgrade_selected', (id) => { this.addUpgrade(id as RunUpgradeId); }),
      EventBus.on('defense_object_damaged', (state) => { this.defenseObject = state; }),
      EventBus.on('abilities_initialized', (data) => { this.initializeAbilities(data); }),
      EventBus.on('ability_cooldown', (data) => { this.updateAbilityCooldown(data); })
    );
  }

  ngOnDestroy(): void {
    this.activeUpgrades = [];
    this.defenseObject = null;
    this.coins = 0;
    this.crystals = 0;
    this.subs.unsubscribeAll();
  }

  private addUpgrade(upgradeId: RunUpgradeId): void {
    const upgrade = RUN_UPGRADES[upgradeId];
    if (!upgrade) return;

    const existing = this.activeUpgrades.find((u) => u.id === upgradeId);
    if (existing) {
      existing.stackNumber += 1;
    } else {
      this.activeUpgrades.push({
        id: upgradeId,
        name: this.localization.translate(`run_upgrade.${upgradeId}.name`),
        description: this.localization.translate(`run_upgrade.${upgradeId}.description`),
        rarity: upgrade.rarity,
        stackNumber: 1,
      });
    }
  }

  private initializeAbilities(data: { ability1: ResolvedAbilityStats | null; ability2: ResolvedAbilityStats | null }): void {
    if (data.ability1) {
      this.abilitySlots[0].abilityName = this.localization.translate(`ability.${data.ability1.abilityId}.name`);
      this.abilitySlots[0].isEmpty = false;
    } else {
      this.abilitySlots[0].abilityName = '';
      this.abilitySlots[0].isEmpty = true;
    }

    if (data.ability2) {
      this.abilitySlots[1].abilityName = this.localization.translate(`ability.${data.ability2.abilityId}.name`);
      this.abilitySlots[1].isEmpty = false;
    } else {
      this.abilitySlots[1].abilityName = '';
      this.abilitySlots[1].isEmpty = true;
    }
  }

  private updateAbilityCooldown(data: { slot: 'ability1' | 'ability2'; remainingMs: number; totalMs: number; progress: number; isReady: boolean }): void {
    const slotIndex = data.slot === 'ability1' ? 0 : 1;
    this.abilitySlots[slotIndex].cooldownProgress = data.progress;
    this.abilitySlots[slotIndex].remainingMs = data.remainingMs;
    this.abilitySlots[slotIndex].isReady = data.isReady;
  }

  getRarityClass(rarity: string): string {
    return `rarity-${rarity}`;
  }

  getDefenseHpPercent(): number {
    if (!this.defenseObject) return 0;
    return this.defenseObject.hpPercent * 100;
  }

  formatCooldown(ms: number): string {
    const seconds = Math.ceil(ms / 1000);
    return `${seconds}s`;
  }

  onAbilityPress(slotKey: 'ability1' | 'ability2'): void {
    if (!this.isTouchMode) return;
    EventBus.emit('ability_input_down', slotKey);
  }

  onAbilityRelease(slotKey: 'ability1' | 'ability2'): void {
    if (!this.isTouchMode) return;
    EventBus.emit('ability_input_up', slotKey);
  }
}