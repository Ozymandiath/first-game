import { BaseEnemyRuntime } from '../BaseEnemyRuntime';
import Phaser from 'phaser';
export class TreeGuardian extends BaseEnemyRuntime {
  constructor(id: number, type: import('../../../../app/shared/models/enemy.model').EnemyType, hp: number, maxHp: number, damage: number, speed: number, sprite: Phaser.GameObjects.Arc, hpText: Phaser.GameObjects.Text) {
    super(id, type, hp, maxHp, damage, speed, sprite, hpText);
  }
  override updateMovementTowards(_heroX: number, _heroY: number, _delta: number): void {
    if (!this.isAlive) return;
    this.body.setVelocity(0, 0);
  }
  override getContactRange(): number { return 18; }
  override getAttackCooldownAfterHit(): number { return 1100; }
}