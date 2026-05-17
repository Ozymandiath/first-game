import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import { EventBus, EventBusSubscriptions } from '../../../../game/EventBus';
import { TranslatePipe } from '../../../core/pipes/translate.pipe';
import { GameStateService } from '../../../core/services/game-state.service';
import { MissionService } from '../../../core/services/mission.service';
import { PlayerService } from '../../../core/services/player.service';
import { ChapterId } from '../../../shared/models/chapter.model';
import { DialogSequence } from '../../../shared/models/dialog.model';
import { MissionData } from '../../../shared/models/mission.model';
import {
  HpChangedEvent,
  MissionDefeatEvent,
  MissionVictoryEvent,
  WaveIntermissionTickEvent,
  WaveCompletionResult,
  WaveStartedEvent,
} from '../../../shared/models/wave.model';
import { DialogBoxComponent } from '../../../shared/components/dialog-box/dialog-box.component';
import { PauseMenuComponent } from "../../pause-menu/pause-menu.component";
import { MissionHudComponent } from "../../mission-hud/mission-hud.component";
import { RunUpgradePickerComponent } from "../../run-upgrade-picker/run-upgrade-picker.component";
import { MissionUiConfig } from '../mission-ui-config/mission-ui-config.types';
import { CHAPTER1_MISSION_UI_CONFIGS } from '../mission-ui-config/chapter1';
import { resolveAbilityStats, ResolvedAbilityStats } from '../../../shared/models/ability.model';
import { AbilityId } from '../../../shared/models/player.model';

@Component({
  selector: 'app-mission-base',
  standalone: true,
  imports: [CommonModule, TranslatePipe, DialogBoxComponent, PauseMenuComponent, MissionHudComponent, RunUpgradePickerComponent],
  templateUrl: './mission-base.component.html',
  styleUrl: './mission-base.component.scss',
})
export class MissionBaseComponent implements OnInit, OnDestroy
{
  chapterId: ChapterId = 1;
  missionId = 1;
  mission: MissionData | null = null;
  loading = true;
  hintText = '';
  missionStarted = false;
  activeDialog: DialogSequence | null = null;
  showDialog = false;
  showHud = false;
  isPaused = false;
  currentObjective = '';
  intermissionBanner = '';
  waveStartBanner = '';

  private readonly subscriptions = new EventBusSubscriptions();
  private pendingWaveConfig: ReturnType<MissionService['createWaveManagerConfig']> | null = null;
  private dialogCompletionResolver: (() => void) | null = null;
  private autoDialogCloseTimer: number | null = null;
  private lastKnownHeroHp = 0;
  private missionCompleted = false;
  private targetSceneKey = '';
  private sceneReadyForMission = false;
  private sceneReadyUnsub: (() => void) | null = null;
  private uiConfig: MissionUiConfig | null = null;
  private waveStartBannerTimer: number | null = null;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly missionService: MissionService,
    private readonly gameStateService: GameStateService,
    private readonly playerService: PlayerService
  ) { }

  async ngOnInit(): Promise<void>
  {
    const { chapterId, missionId } = this.resolveMissionRouteIds();

    if (!this.missionService.isValidChapterId(chapterId) || Number.isNaN(missionId))
    {
      await this.router.navigate(['/world-map']);
      return;
    }

    this.chapterId = chapterId;
    this.missionId = missionId;
    this.mission = this.missionService.getMissionData(this.chapterId, this.missionId);

    if (!this.mission || !this.missionService.canStartMission(this.chapterId, this.missionId))
    {
      await this.router.navigate(['/chapter', this.chapterId]);
      return;
    }

    this.missionCompleted = false;
    this.uiConfig = this.resolveMissionUiConfig();

    this.subscriptions.add(
      EventBus.on('mission_victory', (event) =>
      {
        if (!this.missionCompleted)
        {
          this.missionCompleted = true;
          void this.onMissionVictory(event);
        }
      }),
      EventBus.on('mission_defeat', (event) =>
      {
        if (!this.missionCompleted)
        {
          this.missionCompleted = true;
          void this.onMissionDefeat(event);
        }
      }),
      EventBus.on('hp_changed', (event) => this.onHpChanged(event)),
      EventBus.on('wave_started', (event) => this.onWaveStarted(event)),
      EventBus.on('wave_intermission_tick', (event) => this.onWaveIntermissionTick(event)),
      EventBus.on('wave_complete', (event) => this.applyWaveCompletedObjective(event)),
      EventBus.on('dialog_trigger', (dialogKey) => this.applyDialogTrigger(dialogKey))
    );

    const waveConfig = this.missionService.createWaveManagerConfig(this.mission);

    // Добавляем способности в конфигурацию миссии
    const player = this.playerService.snapshot;
    const ability1Id = player.selectedAbilityIds.ability1;
    const ability2Id = player.selectedAbilityIds.ability2;

    waveConfig.abilities = {
      ability1: this.getResolvedAbility(ability1Id, player.ownedAbilities),
      ability2: this.getResolvedAbility(ability2Id, player.ownedAbilities),
    };

    this.loading = false;
    this.pendingWaveConfig = waveConfig;
    this.lastKnownHeroHp = 0;
    this.hintText = this.uiConfig?.hintText ?? this.getInitialHintText();
    this.currentObjective = this.uiConfig?.initialObjective ?? '';
    this.targetSceneKey = this.uiConfig?.sceneKey ?? this.getTargetSceneKey();
    this.sceneReadyForMission = false;

    await this.preloadTargetScene();
    await this.runIntroDialogIfAny();

    if (!this.showDialog)
    {
      this.startMissionRuntime();
    }
  }

  ngOnDestroy(): void
  {
    if (this.autoDialogCloseTimer !== null)
    {
      window.clearTimeout(this.autoDialogCloseTimer);
      this.autoDialogCloseTimer = null;
    }
    if (this.waveStartBannerTimer !== null)
    {
      window.clearTimeout(this.waveStartBannerTimer);
      this.waveStartBannerTimer = null;
    }

    if (!this.missionCompleted)
    {
      EventBus.emit('abort_mission');
    }

    this.subscriptions.unsubscribeAll();
    this.sceneReadyUnsub?.();
    this.sceneReadyUnsub = null;
  }

  async onExit(): Promise<void>
  {
    if (!this.missionCompleted)
    {
      EventBus.emit('abort_mission');
    }
    await this.router.navigate(['/chapter', this.chapterId]);
  }

  onPause(): void
  {
    if (this.isPaused || !this.missionStarted) return;
    this.isPaused = true;
    EventBus.emit('pause_game');
  }

  onResume(): void
  {
    this.isPaused = false;
    EventBus.emit('resume_game');
  }

  private preloadTargetScene(): Promise<void>
  {
    if (!this.pendingWaveConfig) return Promise.resolve();

    this.sceneReadyUnsub?.();

    return new Promise<void>((resolve) => {
      this.sceneReadyUnsub = EventBus.on('current-scene-ready', (scene: unknown) =>
      {
        const key = (scene as { scene?: { key?: string } })?.scene?.key;
        if (key !== this.targetSceneKey) return;

        this.sceneReadyForMission = true;
        this.sceneReadyUnsub?.();
        this.sceneReadyUnsub = null;
        resolve();
      });

      EventBus.emit('switch_scene', this.targetSceneKey);
    });
  }

  onDialogCompleted(): void
  {
    if (this.autoDialogCloseTimer !== null)
    {
      window.clearTimeout(this.autoDialogCloseTimer);
      this.autoDialogCloseTimer = null;
    }

    this.showDialog = false;
    this.activeDialog = null;
    this.showHud = true;

    if (this.dialogCompletionResolver)
    {
      const resolver = this.dialogCompletionResolver;
      this.dialogCompletionResolver = null;
      resolver();
    }

    if (!this.missionStarted)
    {
      this.startMissionRuntime();
      return;
    }
  }

  private resolveMissionUiConfig(): MissionUiConfig | null
  {
    if (this.chapterId === 1)
    {
      return CHAPTER1_MISSION_UI_CONFIGS[this.missionId] ?? null;
    }

    return null;
  }

  private applyWaveStartedObjective(event: WaveStartedEvent): void
  {
    const objective = this.uiConfig?.getWaveStartedObjective?.(event) ?? null;
    if (objective) this.currentObjective = objective;
  }

  private onWaveStarted(event: WaveStartedEvent): void
  {
    this.intermissionBanner = '';
    this.showWaveStartBanner(`Волна ${event.waveNumber}/${event.totalWaves} началась!`);
    this.applyWaveStartedObjective(event);
  }

  private onWaveIntermissionTick(event: WaveIntermissionTickEvent): void
  {
    this.intermissionBanner = `Волна завершена. Следующая (${event.nextWaveNumber}) через ${event.secondsLeft}...`;
  }

  private showWaveStartBanner(message: string): void
  {
    this.waveStartBanner = message;
    if (this.waveStartBannerTimer !== null)
    {
      window.clearTimeout(this.waveStartBannerTimer);
    }
    this.waveStartBannerTimer = window.setTimeout(() =>
    {
      this.waveStartBanner = '';
      this.waveStartBannerTimer = null;
    }, 1500);
  }

  private applyWaveCompletedObjective(event: WaveCompletionResult): void
  {
    const objective = this.uiConfig?.getWaveCompletedObjective?.(event) ?? null;
    if (objective) this.currentObjective = objective;
  }

  private applyDialogTrigger(dialogKey: string): void
  {
    const sequence = this.uiConfig?.getDialogSequence?.(dialogKey) ?? null;
    if (sequence) this.showDialogSequence(sequence);
  }

  private async runIntroDialogIfAny(): Promise<void>
  {
    const intro = this.uiConfig?.introDialog ?? null;
    if (intro) await this.playDialogSequenceBlocking(intro);
  }

  protected getInitialHintText(): string
  {
    return 'WASD — движение. Герой атакует автоматически ближайшую цель.';
  }

  protected getTargetSceneKey(): string
  {
    if (this.chapterId === 1)
    {
      if (this.missionId === 1) return 'Mission1Scene';
      if (this.missionId === 2) return 'Mission2Scene';
      if (this.missionId === 3) return 'Mission3Scene';
      if (this.missionId === 4) return 'Mission4Scene';
      if (this.missionId === 5) return 'Mission5Scene';
      if (this.missionId === 6) return 'Mission6BossScene';
    }
    return 'Game';
  }

  protected showDialogSequence(sequence: DialogSequence): void
  {
    this.showDialog = false;
    this.activeDialog = sequence;
    this.showHud = false;
    // Следующий тик — чтобы Angular успел отрисовать диалог после смены сцены
    requestAnimationFrame(() => {
      this.showDialog = true;
    });
  }

  protected playDialogSequenceBlocking(sequence: DialogSequence): Promise<void>
  {
    this.showDialogSequence(sequence);
    return new Promise<void>((resolve) =>
    {
      this.dialogCompletionResolver = resolve;
    });
  }

  private async onMissionVictory(event: MissionVictoryEvent): Promise<void>
  {
    if (event.chapterId !== this.chapterId || event.missionId !== this.missionId) return;

    const rewards = this.missionService.computeVictoryRewards(this.chapterId, this.missionId);
    const totalCoins = event.statistics.totalCoinsCollected + rewards.coinsReward;

    this.playerService.addCoins(totalCoins);
    this.playerService.addCrystals(event.crystalsCollectedDuringRun);
    this.playerService.addExp(rewards.expReward);
    this.gameStateService.completeMission(this.chapterId, this.missionId);

    if (this.chapterId === 1 && this.missionId === 5)
    {
      this.playerService.setBlessingActive(true);
    }

    if (this.chapterId === 1 && this.missionId === 6)
    {
      this.playerService.setBlessingActive(false);
      await this.router.navigate(['/cutscene', 'chapter1_end']);
      return;
    }

    const victoryOutro = this.uiConfig?.victoryOutroDialog ?? null;
    if (victoryOutro)
    {
      await this.playDialogSequenceBlocking(victoryOutro);
    }

    await this.router.navigate(['/victory'], {
      queryParams: {
        chapterId: this.chapterId,
        missionId: this.missionId,
        coins: event.coinsEarned,
        crystals: event.crystalsCollectedDuringRun,
        exp: event.expEarned,
        kills: event.statistics.totalEnemiesKilled,
      },
    });
  }

  private async onMissionDefeat(event: MissionDefeatEvent): Promise<void>
  {
    if (event.chapterId !== this.chapterId || event.missionId !== this.missionId) return;

    const defeatExp = this.missionService.computeDefeatExp(
      this.chapterId,
      this.missionId,
      event.wavesCompleted
    );

    this.playerService.addCoins(event.coinsCollectedDuringRun);
    this.playerService.addCrystals(event.crystalsCollectedDuringRun);
    this.playerService.addExp(defeatExp);

    const defeatObjective = this.uiConfig?.defeatObjective ?? null;
    if (defeatObjective)
    {
      this.currentObjective = defeatObjective;
    }

    await this.router.navigate(['/defeat'], {
      queryParams: {
        chapterId: this.chapterId,
        missionId: this.missionId,
        wavesCompleted: event.wavesCompleted,
        totalWaves: event.totalWaves,
        reason: event.reason,
        coins: event.coinsCollectedDuringRun,
        crystals: event.crystalsCollectedDuringRun,
        exp: defeatExp,
      },
    });
  }

  private onHpChanged(event: HpChangedEvent): void
  {
    this.lastKnownHeroHp = event.currentHp;
  }

  private startMissionRuntime(): void
  {
    if (this.missionStarted || !this.pendingWaveConfig) return;

    this.missionStarted = true;
    const config = this.pendingWaveConfig;
    this.pendingWaveConfig = null;

    if (this.sceneReadyForMission)
    {
      EventBus.emit('start_mission', config);
      return;
    }

    const unsubscribe = EventBus.on('current-scene-ready', (scene: unknown) =>
    {
      const key = (scene as { scene?: { key?: string } })?.scene?.key;
      if (key !== this.targetSceneKey) return;

      unsubscribe();
      EventBus.emit('start_mission', config);
    });
  }

  private resolveMissionRouteIds(): { chapterId: number; missionId: number }
  {
    const chapterIdParam = this.route.snapshot.paramMap.get('chapterId');
    const missionIdParam = this.route.snapshot.paramMap.get('missionId');

    return {
      chapterId: chapterIdParam ? Number(chapterIdParam) : Number.NaN,
      missionId: missionIdParam ? Number(missionIdParam) : Number.NaN,
    };
  }

  //Получение способности с учётом уровня
  private getResolvedAbility(abilityId: AbilityId | null, ownedAbilities: any[]): ResolvedAbilityStats | null {
    if (!abilityId) return null;
    const owned = ownedAbilities.find((a) => a.id === abilityId);
    if (!owned) return null;
    return resolveAbilityStats(abilityId, owned.upgradeLevel);
  }
}