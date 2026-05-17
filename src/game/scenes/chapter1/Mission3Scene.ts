import { Game } from '../Game';
import { EventBus } from '../../EventBus';
import { WaveManagerConfig } from '../../../app/shared/models/wave.model';
import { MissionRuntimeProfile } from '../Game';

// Phaser-сцена миссии 3 Главы 1.
export class Mission3Scene extends Game {
  private projectileTick = 0;
  private volleyTick = 0;
  private seededMiniboss = false;

  constructor() {
    super('Mission3Scene');
  }

  protected override getMissionRuntimeProfile(_config: WaveManagerConfig): MissionRuntimeProfile {
    return {
      title: 'Глава 1 • Миссия 3: Корни тьмы',
      flavorText: 'Дальние атаки деревьев и мини-босс в финале.',
      heroHpBonus: 0,
      heroDamageMultiplier: 1.08,
      enemySpeedMultiplier: 1.05
    };
  }

  protected override onMissionTick(delta: number): void {
    if (!this.hero) return;
    this.projectileTick += delta;
    this.volleyTick += delta;

    if (this.projectileTick >= 1400) {
      this.projectileTick = 0;
      for (const enemy of this.enemies) {
        if (enemy.type !== 'tree_guardian' && enemy.type !== 'corrupted_guardian') continue;
        // Телеграф дальнего удара и последующий выстрел.
        const marker = this.add.circle(enemy.sprite.x, enemy.sprite.y, 14, 0xf97316, 0.4).setDepth(enemy.sprite.depth + 1);
        this.tweens.add({
          targets: marker,
          scale: { from: 0.7, to: 1.2 },
          alpha: { from: 0.6, to: 0 },
          duration: 260,
          onComplete: () => marker.destroy(),
        });
        this.emitEnemyProjectile(enemy, enemy.type === 'corrupted_guardian' ? 300 : 240);
      }
    }

    if (this.volleyTick >= 2900) {
      this.volleyTick = 0;
      // Волна семян от корней в миссии 3 — дополнительное pressure-поведение.
      for (let i = 0; i < 3; i++) {
        const fakeRoot = this.enemies.find((enemy) => enemy.type === 'tree_guardian');
        if (!fakeRoot) break;
        this.emitEnemyProjectile(fakeRoot, 210 + i * 30);
      }
    }

    if (!this.seededMiniboss && this.waveManager?.getCurrentWaveConfig()?.waveNumber === 4) {
      this.seededMiniboss = true;
      EventBus.emit('dialog_trigger', 'miniboss_spawn');
    }
  }

  protected override onWaveCompleted(_isLastWave: boolean): void {
    this.projectileTick = 0;
    this.volleyTick = 0;
  }
}
