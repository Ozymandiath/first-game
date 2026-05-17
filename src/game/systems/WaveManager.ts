import { EventBus } from '../EventBus';
import { EnemyType } from '../../app/shared/models/enemy.model';
import { WaveCompletionResult, WaveManagerConfig } from '../../app/shared/models/wave.model';
import { createEmptyRunUpgradeState } from '../../app/shared/models/run-upgrade.model';

type SpawnEnemyFn = (enemyType: EnemyType) => void;

export class WaveManager
{
  private currentWaveIndex = -1;
  private waveInProgress = false;
  private pendingEnemySpawns = 0;
  private activeWaveToken = 0;
  private scheduledTimers: Phaser.Time.TimerEvent[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly config: WaveManagerConfig,
    private readonly spawnEnemy: SpawnEnemyFn,
  ) { }

  start(): void
  {
    this.cancelScheduledTimers();
    this.currentWaveIndex = -1;
    this.waveInProgress = false;
    this.pendingEnemySpawns = 0;
    this.startNextWave();
  }

  startNextWave(): void
  {
    if (this.currentWaveIndex >= this.config.waves.length - 1)
    {
      return;
    }

    this.activeWaveToken += 1;
    const waveToken = this.activeWaveToken;
    this.currentWaveIndex += 1;
    this.waveInProgress = true;
    const wave = this.config.waves[this.currentWaveIndex];
    this.pendingEnemySpawns = 0;

    EventBus.emit('wave_started', {
      waveNumber: wave.waveNumber,
      totalWaves: this.config.waves.length,
      waveConfig: wave,
      displayText: `${wave.waveNumber}/${this.config.waves.length}`,
    });

    if (wave.dialogTrigger)
    {
      EventBus.emit('dialog_trigger', wave.dialogTrigger);
    }

    for (const spawn of wave.enemies)
    {
      for (let i = 0; i < spawn.count; i++)
      {
        this.pendingEnemySpawns += 1;
        const firstWaveStaggerMs = this.currentWaveIndex === 0 ? i * 500 : i * 300;
        const spawnDelay = spawn.spawnDelayMs + firstWaveStaggerMs;

        const timer = this.scene.time.delayedCall(spawnDelay, () =>
        {
          if (waveToken !== this.activeWaveToken || !this.waveInProgress) return;
          this.spawnEnemy(spawn.enemyType);
          this.pendingEnemySpawns = Math.max(0, this.pendingEnemySpawns - 1);
        });

        this.scheduledTimers.push(timer);
      }
    }
  }

  canCompleteWave(livingEnemiesCount: number): boolean
  {
    return this.waveInProgress && this.pendingEnemySpawns === 0 && livingEnemiesCount === 0;
  }

  completeCurrentWave(runCoins: number): WaveCompletionResult
  {
    if (!this.waveInProgress)
    {
      return {
        waveNumber: 0,
        waveIndex: -1,
        nextWaveNumber: null,
        enemiesKilledThisWave: 0,
        coinsCollectedThisWave: 0,
        waveTimeSec: 0,
        shouldShowUpgradePicker: false,
        pauseBeforeNextWaveMs: 0,
        isLastWave: false,
        currentRunUpgradeState: createEmptyRunUpgradeState(),
      };
    }

    this.waveInProgress = false;
    const wave = this.config.waves[this.currentWaveIndex];
    const isLastWave = this.currentWaveIndex === this.config.waves.length - 1;

    return {
      waveNumber: wave.waveNumber,
      waveIndex: this.currentWaveIndex,
      nextWaveNumber: isLastWave ? null : this.config.waves[this.currentWaveIndex + 1].waveNumber,
      enemiesKilledThisWave: 0,
      coinsCollectedThisWave: runCoins,
      waveTimeSec: 0,
      shouldShowUpgradePicker: wave.showUpgradePicker,
      pauseBeforeNextWaveMs: 0,
      isLastWave,
      currentRunUpgradeState: (this.scene as any).runUpgradeSystem?.getState()
        ?? createEmptyRunUpgradeState(),
    };
  }


  isWaveInProgress(): boolean
  {
    return this.waveInProgress;
  }

  getCurrentWaveIndex(): number
  {
    return this.currentWaveIndex;
  }

  getPendingEnemySpawns(): number
  {
    return this.pendingEnemySpawns;
  }

  getTotalWaves(): number
  {
    return this.config.waves.length;
  }

  getConfig(): WaveManagerConfig
  {
    return this.config;
  }

  getCurrentWaveConfig()
  {
    if (this.currentWaveIndex < 0 || this.currentWaveIndex >= this.config.waves.length)
    {
      return null;
    }
    return this.config.waves[this.currentWaveIndex];
  }

  forceCompleteCurrentWave(runCoins: number): WaveCompletionResult
  {
    if (!this.waveInProgress) return this.completeCurrentWave(runCoins);
    this.pendingEnemySpawns = 0;
    return this.completeCurrentWave(runCoins);
  }

  dispose(): void
  {
    this.waveInProgress = false;
    this.pendingEnemySpawns = 0;
    this.activeWaveToken += 1;
    this.cancelScheduledTimers();
  }

  private cancelScheduledTimers(): void
  {
    for (const timer of this.scheduledTimers)
    {
      if (timer && timer.hasDispatched === false)
      {
        try
        {
          timer.remove(false);
        } catch
        {
        }
      }
    }
    this.scheduledTimers = [];
  }
}