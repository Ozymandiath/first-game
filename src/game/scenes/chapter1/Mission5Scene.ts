import { Game } from '../Game';
import { WaveManagerConfig } from '../../../app/shared/models/wave.model';
import { MissionRuntimeProfile } from '../Game';
import { EventBus } from '../../EventBus';
import { BaseEnemyRuntime } from '../../entities/enemies/BaseEnemyRuntime';
import { chapter1RuntimeState } from '../../runtime/chapter1RuntimeState';

// Phaser-сцена миссии 5 Главы 1.
export class Mission5Scene extends Game {
  private altar: Phaser.GameObjects.Arc | null = null;
  private altarHp = 300;
  private altarMaxHp = 300;
  private altarTick = 0;

  constructor() {
    super('Mission5Scene');
  }

  protected override getMissionRuntimeProfile(_config: WaveManagerConfig): MissionRuntimeProfile {
    return {
      title: 'Глава 1 • Миссия 5: Алтарь силы',
      flavorText: 'Оборона центра арены под давлением тяжёлых волн.',
      heroHpBonus: 2,
      heroDamageMultiplier: 1.05,
      enemySpeedMultiplier: 1.08
    };
  }

  protected override onMissionTick(delta: number): void {
    if (!this.altar || !this.hero) return;
    this.altarTick += delta;
    if (this.altarTick < 300) return;
    this.altarTick = 0;

    const attackers = this.enemies.filter((enemy) => Phaser.Math.Distance.Between(enemy.sprite.x, enemy.sprite.y, this.altar!.x, this.altar!.y) < 80);
    if (attackers.length === 0) return;

    this.altarHp = Math.max(0, this.altarHp - attackers.length * 3);
    this.altar.setFillStyle(0x7c3aed, 0.35 + 0.65 * (this.altarHp / this.altarMaxHp));
    EventBus.emit('defense_object_damaged', {
      currentHp: this.altarHp,
      maxHp: this.altarMaxHp,
      hpPercent: this.altarHp / this.altarMaxHp,
      isDestroyed: this.altarHp <= 0,
      x: this.altar.x,
      y: this.altar.y,
    });
    if (this.altarHp <= 0) {
      this.emitDefeat('defense_object_destroyed');
    }
  }

  protected override onEnemySpawned(_enemy: BaseEnemyRuntime): void {
    if (this.altar) return;
    this.altarMaxHp = this.missionConfig?.defenseObjectConfig?.maxHp ?? 300;
    this.altarHp = this.altarMaxHp;
    this.altar = this.add.circle(512, 384, 38, 0x7c3aed, 0.7).setStrokeStyle(3, 0xc4b5fd).setDepth(205);
    EventBus.emit('dialog_trigger', 'blessing_received');
  }

  protected override onWaveCompleted(isLastWave: boolean): void {
    if (isLastWave) {
      chapter1RuntimeState.blessingActive = true;
      EventBus.emit('apply_blessing');
    }
  }
}
