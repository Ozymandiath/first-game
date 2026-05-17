import { BaseEnemyRuntime } from '../BaseEnemyRuntime';
import Phaser from 'phaser';

export class ShadowVillager extends BaseEnemyRuntime {
  private panicDirX = 0;
  private panicDirY = 0;

  constructor(
    id: number,
    type: import('../../../../app/shared/models/enemy.model').EnemyType,
    hp: number,
    maxHp: number,
    damage: number,
    speed: number,
    sprite: Phaser.GameObjects.Arc,
    hpText: Phaser.GameObjects.Text
  ) {
    super(id, type, hp, maxHp, damage, speed, sprite, hpText);
  }

  override updateMovementTowards(heroX: number, heroY: number, delta: number): void {
    if (!this.isAlive) {
      this.body.setVelocity(0, 0);
      return;
    }

    this.aiTickMs += delta;

    const currentCycle = Math.floor(this.aiTickMs / 900);
    const prevCycle = Math.floor((this.aiTickMs - delta) / 900);

    if (currentCycle !== prevCycle) {
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      this.panicDirX = Math.cos(angle);
      this.panicDirY = Math.sin(angle);
    }

    const toHeroX = heroX - this.sprite.x;
    const toHeroY = heroY - this.sprite.y;
    const dist = Math.max(1, Math.sqrt(toHeroX * toHeroX + toHeroY * toHeroY));

    const mixX = (toHeroX / dist) * 0.6 + this.panicDirX * 0.4;
    const mixY = (toHeroY / dist) * 0.6 + this.panicDirY * 0.4;
    const mixLen = Math.max(0.1, Math.sqrt(mixX * mixX + mixY * mixY));

    this.body.setVelocity((mixX / mixLen) * this.speed, (mixY / mixLen) * this.speed);
  }

  override getContactRange(): number {
    return 0;
  }
}