import Phaser from 'phaser';
import { BaseEnemyRuntime } from './enemies/BaseEnemyRuntime';
import { DamageNumber } from '../systems/DamageNumber';

export class CompanionSprite {
  readonly sprite: Phaser.GameObjects.Arc;
  private readonly damage: number;
  private readonly attackSpeed: number;
  private readonly range: number;
  private nextAttackTime = 0;
  private readonly damageNumber: DamageNumber;
  private readonly onEnemyKilled: (enemy: BaseEnemyRuntime) => void;
  
  // Орбитальное движение
  private orbitAngle = 0;
  private readonly orbitRadius = 50;
  private readonly orbitSpeed = 2; // радиан/сек

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly heroSprite: Phaser.GameObjects.Arc,
    damage: number,
    attackSpeed: number,
    range: number,
    damageNumber: DamageNumber,
    onEnemyKilled: (enemy: BaseEnemyRuntime) => void
  ) {
    this.damage = damage;
    this.attackSpeed = attackSpeed;
    this.range = range;
    this.damageNumber = damageNumber;
    this.onEnemyKilled = onEnemyKilled;

    this.sprite = scene.add
      .circle(heroSprite.x, heroSprite.y, 14, 0x60a5fa)
      .setStrokeStyle(2, 0x1e3a8a)
      .setOrigin(0.5)
      .setAlpha(0.85)
      .setDepth(300);
  }

  update(delta: number, enemies: BaseEnemyRuntime[]): void {
    // Орбитальное движение вокруг героя
    this.orbitAngle += (this.orbitSpeed * delta) / 1000;
    if (this.orbitAngle > Math.PI * 2) this.orbitAngle -= Math.PI * 2;

    const targetX = this.heroSprite.x + Math.cos(this.orbitAngle) * this.orbitRadius;
    const targetY = this.heroSprite.y + Math.sin(this.orbitAngle) * this.orbitRadius;
    
    // Плавное следование
    const lerpSpeed = 0.15;
    this.sprite.x += (targetX - this.sprite.x) * lerpSpeed;
    this.sprite.y += (targetY - this.sprite.y) * lerpSpeed;

    // Атака
    this.nextAttackTime -= delta;
    if (this.nextAttackTime <= 0) {
      this.tryAttack(enemies);
      this.nextAttackTime = 1000 / this.attackSpeed;
    }
  }

  private tryAttack(enemies: BaseEnemyRuntime[]): void {
    if (enemies.length === 0) return;

    let nearest: BaseEnemyRuntime | null = null;
    let minDist = Infinity;

    for (const enemy of enemies) {
      if (!enemy.isAlive) continue;
      
      const dist = Phaser.Math.Distance.Between(
        this.sprite.x,
        this.sprite.y,
        enemy.sprite.x,
        enemy.sprite.y
      );

      if (dist <= this.range && dist < minDist) {
        minDist = dist;
        nearest = enemy;
      }
    }

    if (!nearest) return;

    nearest.hp -= this.damage;
    
    // Синий урон от компаньона
    this.damageNumber.showCompanion(nearest.sprite.x, nearest.sprite.y - 18, this.damage);
    
    nearest.hpText.setText(`${Math.max(0, Math.ceil(nearest.hp))}`);

    if (nearest.hp <= 0 && nearest.isAlive) {
      this.onEnemyKilled(nearest);
    }

    this.showAttackEffect(nearest.sprite.x, nearest.sprite.y);
  }

  private showAttackEffect(targetX: number, targetY: number): void {
    const line = this.scene.add.line(
      0, 0,
      this.sprite.x, this.sprite.y,
      targetX, targetY,
      0x60a5fa,
      0.6
    ).setLineWidth(2).setDepth(299);

    this.scene.tweens.add({
      targets: line,
      alpha: 0,
      duration: 200,
      onComplete: () => line.destroy(),
    });

    const flash = this.scene.add.circle(targetX, targetY, 8, 0x60a5fa, 0.6)
      .setDepth(299);

    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      scale: 1.5,
      duration: 150,
      onComplete: () => flash.destroy(),
    });
  }

  destroy(): void {
    this.sprite.destroy();
  }
}