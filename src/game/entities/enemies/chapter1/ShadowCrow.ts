import { BaseEnemyRuntime } from '../BaseEnemyRuntime';
import Phaser from 'phaser';

export class ShadowCrow extends BaseEnemyRuntime {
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

    const angle = Phaser.Math.Angle.Between(this.sprite.x, this.sprite.y, heroX, heroY);
    const wave = Math.sin(this.aiTickMs / 140) * 0.8;

    const vx =
      Math.cos(angle) * this.speed * 1.1 +
      Math.cos(angle + Math.PI / 2) * this.speed * wave;
    const vy =
      Math.sin(angle) * this.speed * 1.1 +
      Math.sin(angle + Math.PI / 2) * this.speed * wave;

    this.body.setVelocity(vx, vy);
  }

  override getContactRange(): number {
    return 0;
  }

  override getAttackCooldownAfterHit(): number {
    return 520;
  }
}