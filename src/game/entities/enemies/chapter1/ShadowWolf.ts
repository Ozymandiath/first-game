import { BaseEnemyRuntime } from '../BaseEnemyRuntime';
import Phaser from 'phaser';

export class ShadowWolf extends BaseEnemyRuntime {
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

  override getContactRange(): number {
    return 0;
  }

  override getAttackCooldownAfterHit(): number {
    return 620;
  }
}