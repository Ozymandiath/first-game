import Phaser from 'phaser';
import { EnemyType } from '../../../app/shared/models/enemy.model';

export class BaseEnemyRuntime {
  readonly body: Phaser.Physics.Arcade.Body;
  protected aiTickMs = 0;
  readonly radius = 12;
  isAlive = true;
  nextAttackTime = 0;

  constructor(
    public readonly id: number,
    public readonly type: EnemyType,
    public hp: number,
    public readonly maxHp: number,
    public readonly damage: number,
    public speed: number,
    public readonly sprite: Phaser.GameObjects.Arc,
    public readonly hpText: Phaser.GameObjects.Text
  ) {
    this.body = sprite.body as Phaser.Physics.Arcade.Body;
  }

  updateMovementTowards(heroX: number, heroY: number, _delta: number): void {
    if (!this.isAlive) {
      this.body.setVelocity(0, 0);
      return;
    }

    const angle = Phaser.Math.Angle.Between(this.sprite.x, this.sprite.y, heroX, heroY);
    this.body.setVelocity(Math.cos(angle) * this.speed, Math.sin(angle) * this.speed);
  }

  getContactRange(): number {
    return 0;
  }

  getAttackCooldownAfterHit(): number {
    return 700;
  }

  canAttack(currentTime: number): boolean {
    return currentTime >= this.nextAttackTime;
  }

  triggerAttack(currentTime: number): void {
    this.nextAttackTime = currentTime + this.getAttackCooldownAfterHit();
  }

  destroy(): void {
    this.isAlive = false;
    this.body.enable = false;
    this.sprite.destroy();
    this.hpText.destroy();
  }
}