import Phaser from 'phaser';
import { EnemyType, getEnemyData } from '../../../app/shared/models/enemy.model';
import { BaseEnemyRuntime } from './BaseEnemyRuntime';
import { ShadowWolf } from './chapter1/ShadowWolf';
import { ShadowCrow } from './chapter1/ShadowCrow';
import { ShadowVillager } from './chapter1/ShadowVillager';
import { TreeGuardian } from './chapter1/TreeGuardian';
import { CorruptedGuardian } from './chapter1/CorruptedGuardian';

export class EnemyFactory {
  private enemyIdCounter = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly bounds: { minX: number; maxX: number; minY: number; maxY: number },
    private readonly difficultyScale: number
  ) {}

  create(type: EnemyType): BaseEnemyRuntime {
    const spawnPos = this.getRandomSpawnEdgePosition();
    return this.createAt(type, spawnPos.x, spawnPos.y);
  }

  createAt(type: EnemyType, x: number, y: number): BaseEnemyRuntime {
    const enemyData = getEnemyData(type);
    const hp = Math.max(1, Math.floor(enemyData.baseHp * this.difficultyScale));
    const damage = Math.max(1, Math.floor(enemyData.damage * this.difficultyScale));
    const speed = enemyData.moveSpeed;

    const spawnPos = {
      x: Phaser.Math.Clamp(x, this.bounds.minX, this.bounds.maxX),
      y: Phaser.Math.Clamp(y, this.bounds.minY, this.bounds.maxY),
    };

    const sprite = this.scene.add
      .circle(spawnPos.x, spawnPos.y, 12, this.getEnemyColor(type))
      .setStrokeStyle(2, 0x111827)
      .setOrigin(0.5);

    this.scene.physics.add.existing(sprite);
    const body = sprite.body as Phaser.Physics.Arcade.Body;

    body.setCircle(12);
    body.setCollideWorldBounds(true);
    body.setBoundsRectangle(
      new Phaser.Geom.Rectangle(
        this.bounds.minX,
        this.bounds.minY,
        this.bounds.maxX - this.bounds.minX,
        this.bounds.maxY - this.bounds.minY
      )
    );
    body.setImmovable(false);
    body.pushable = false;

    const hpText = this.scene.add.text(spawnPos.x - 8, spawnPos.y - 28, `${hp}`, {
      fontFamily: 'Arial',
      fontSize: 12,
      color: '#fef2f2',
    });

    this.enemyIdCounter += 1;
    const baseArgs = [this.enemyIdCounter, type, hp, hp, damage, speed, sprite, hpText] as const;

    if (type === 'shadow_wolf' || type === 'shadow_wolf_elite') {
      return new ShadowWolf(...baseArgs);
    }
    if (type === 'shadow_crow') {
      return new ShadowCrow(...baseArgs);
    }
    if (type === 'shadow_villager' || type === 'shadow_villager_elite') {
      return new ShadowVillager(...baseArgs);
    }
    if (type === 'tree_guardian') {
      return new TreeGuardian(...baseArgs);
    }
    if (type === 'corrupted_guardian') {
      return new CorruptedGuardian(...baseArgs);
    }

    return new BaseEnemyRuntime(...baseArgs);
  }

  private getRandomSpawnEdgePosition(): { x: number; y: number } {
    const edge = Phaser.Math.Between(0, 3);

    if (edge === 0) {
      return {
        x: Phaser.Math.Between(this.bounds.minX, this.bounds.maxX),
        y: this.bounds.minY,
      };
    }
    if (edge === 1) {
      return {
        x: Phaser.Math.Between(this.bounds.minX, this.bounds.maxX),
        y: this.bounds.maxY,
      };
    }
    if (edge === 2) {
      return {
        x: this.bounds.minX,
        y: Phaser.Math.Between(this.bounds.minY, this.bounds.maxY),
      };
    }

    return {
      x: this.bounds.maxX,
      y: Phaser.Math.Between(this.bounds.minY, this.bounds.maxY),
    };
  }

  private getEnemyColor(type: EnemyType): number {
    if (type.includes('elite')) return 0xef4444;
    if (type === 'shadow_crow') return 0x64748b;
    if (type === 'shadow_villager') return 0xa78bfa;
    return 0x94a3b8;
  }
}