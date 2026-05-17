import { Game } from '../Game';
import { EventBus } from '../../EventBus';
import { BaseEnemyRuntime } from '../../entities/enemies/BaseEnemyRuntime';
import { WaveManagerConfig } from '../../../app/shared/models/wave.model';
import { MissionRuntimeProfile } from '../Game';

// Phaser-сцена миссии 4 Главы 1.
export class Mission4Scene extends Game {
  private survivalRemainingMs = 0;
  private roots: Phaser.GameObjects.Rectangle[] = [];
  private hazardTick = 0;

  constructor() {
    super('Mission4Scene');
  }

  protected override getMissionRuntimeProfile(_config: WaveManagerConfig): MissionRuntimeProfile {
    return {
      title: 'Глава 1 • Миссия 4: Ловушка',
      flavorText: 'Испытание на выживание: темп выше, паузы короче.',
      heroHpBonus: 0,
      heroDamageMultiplier: 1.1,
      enemySpeedMultiplier: 1.12
    };
  }

  protected override onEnemySpawned(enemy: BaseEnemyRuntime): void {
    if (!this.waveManager) return;
    const wave = this.waveManager.getCurrentWaveConfig();
    if (!wave?.survivalTimeSec || this.roots.length > 0) return;
    this.survivalRemainingMs = wave.survivalTimeSec * 1000;
    this.roots = [
      this.add.rectangle(320, 420, 40, 120, 0x3f2f24, 0.55),
      this.add.rectangle(704, 360, 40, 140, 0x3f2f24, 0.55),
    ];
    this.tweens.add({ targets: this.roots, alpha: { from: 0.2, to: 0.75 }, duration: 700, yoyo: true, repeat: -1 });
  }

  protected override onMissionTick(delta: number): void {
    if (this.survivalRemainingMs <= 0) return;
    this.survivalRemainingMs = Math.max(0, this.survivalRemainingMs - delta);
    this.hazardTick += delta;
    EventBus.emit('survival_timer_tick', {
      totalMs: 60000,
      elapsedMs: 60000 - this.survivalRemainingMs,
      remainingMs: this.survivalRemainingMs,
      remainingSeconds: Math.ceil(this.survivalRemainingMs / 1000),
      progress: (60000 - this.survivalRemainingMs) / 60000,
      isWarning: this.survivalRemainingMs <= 10000,
    });

    if (this.hazardTick >= 900 && this.hero) {
      this.hazardTick = 0;
      for (const root of this.roots) {
        const distance = Phaser.Math.Distance.Between(this.hero.sprite.x, this.hero.sprite.y, root.x, root.y);
        if (distance < 70) {
          console.log(`[Mission4Scene] Корень наносит урон герою, дистанция: ${distance}`);
          this.damageHero(1);
        }
      }
    }

    if (this.survivalRemainingMs === 0) {
      this.clearAllEnemies();
      // this.forceCompleteCurrentWave();
    }
  }

  protected override onWaveCompleted(_isLastWave: boolean): void {
    this.survivalRemainingMs = 0;
    this.hazardTick = 0;
    for (const root of this.roots) root.destroy();
    this.roots = [];
  }
}
