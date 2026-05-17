import { Game } from '../Game';
import { EventBus } from '../../EventBus';
import { WaveManagerConfig } from '../../../app/shared/models/wave.model';
import { MissionRuntimeProfile } from '../Game';
import { BaseEnemyRuntime } from '../../entities/enemies/BaseEnemyRuntime';

export class Mission2Scene extends Game {
  private villageCoreObjects: Phaser.GameObjects.GameObject[] = [];
  private villageCoreSprite: Phaser.GameObjects.Arc | null = null;
  private villageCoreHp = 240;
  private houseSpawnTick = 0;
  private attackingEnemies: Set<BaseEnemyRuntime> = new Set();
  private villageTweens: Phaser.Tweens.Tween[] = [];
  
  private readonly houseSpawns = [
    { x: 180, y: 250 },
    { x: 860, y: 250 },
    { x: 180, y: 610 },
    { x: 860, y: 610 },
  ];

  constructor() {
    super('Mission2Scene');
  }

  protected override getMissionRuntimeProfile(_config: WaveManagerConfig): MissionRuntimeProfile {
    return {
      title: 'Глава 1 • Миссия 2: Деревня теней',
      flavorText: 'Узкие проходы и плотные стаи. Контролируйте позицию.',
      heroHpBonus: 0,
      heroDamageMultiplier: 1.05,
      enemySpeedMultiplier: 1
    };
  }

  protected override onMissionStarted(): void {
    this.houseSpawnTick = 0;
    this.attackingEnemies.clear();
    
    // Уничтожаем старую башню
    this.destroyVillageCore();
    this.villageCoreHp = 240;
    
    const coreX = 512;
    const coreY = 430;
    
    this.villageCoreSprite = this.add.circle(coreX, coreY, 35, 0x7dd3fc, 0.8)
      .setStrokeStyle(4, 0x0ea5e9)
      .setDepth(205);
    
    const innerGlow = this.add.circle(coreX, coreY, 25, 0xf0f9ff, 0.4)
      .setDepth(205);
    
    const outerRing = this.add.circle(coreX, coreY, 50, 0x7dd3fc, 0)
      .setStrokeStyle(2, 0x0ea5e9, 0.5)
      .setDepth(204);
    
    const nameText = this.add.text(coreX, coreY - 60, 'Центр деревни', {
      fontFamily: 'Arial',
      fontSize: 14,
      color: '#f0f9ff',
      stroke: '#082f49',
      strokeThickness: 3,
    }).setOrigin(0.5)
      .setDepth(206);
    
    this.villageCoreObjects.push(this.villageCoreSprite, innerGlow, outerRing, nameText);
    
    const pulseTween = this.tweens.add({
      targets: outerRing,
      alpha: 0.2,
      scale: 1.2,
      duration: 1500,
      yoyo: true,
      repeat: -1,
    });
    
    this.villageTweens.push(pulseTween);

    EventBus.emit('defense_object_damaged', {
      currentHp: Math.ceil(this.villageCoreHp),
      maxHp: 240,
      hpPercent: this.villageCoreHp / 240,
      isDestroyed: false,
      x: coreX,
      y: coreY,
    });
  }

  protected override onMissionTick(delta: number): void {
    if (!this.villageCoreSprite || !this.waveManager?.isWaveInProgress()) return;
    
    this.houseSpawnTick += delta;
    if (this.houseSpawnTick >= 1800) {
      this.houseSpawnTick = 0;
      const spawn = Phaser.Utils.Array.GetRandom(this.houseSpawns);
      const type = Phaser.Math.Between(0, 100) < 35 ? 'shadow_wolf' : 'shadow_villager';
      this.spawnEnemyAt(type, spawn.x, spawn.y);
    }

    const coreX = 512;
    const coreY = 430;
    const attackRange = 72;
    
    this.attackingEnemies.clear();
    
    for (const enemy of this.enemies) {
      if (!enemy.isAlive) continue;
      
      const dist = Phaser.Math.Distance.Between(
        enemy.sprite.x, enemy.sprite.y,
        coreX, coreY
      );
      
      if (dist < attackRange) {
        this.attackingEnemies.add(enemy);
        enemy.sprite.setStrokeStyle(3, 0xef4444);
      } else {
        enemy.sprite.setStrokeStyle(2, 0x111827);
      }
    }

    if (this.attackingEnemies.size === 0) return;
    
    const damagePerTick = this.attackingEnemies.size * 0.35;
    this.villageCoreHp = Math.max(0, this.villageCoreHp - damagePerTick);
    
    if (this.villageCoreSprite) {
      const hpPercent = this.villageCoreHp / 240;
      this.villageCoreSprite.setAlpha(0.3 + 0.7 * hpPercent);
      
      if (hpPercent < 0.3) {
        this.villageCoreSprite.setFillStyle(0xef4444, 0.8);
      } else if (hpPercent < 0.6) {
        this.villageCoreSprite.setFillStyle(0xfbbf24, 0.8);
      }
    }
    
    EventBus.emit('defense_object_damaged', {
      currentHp: Math.ceil(this.villageCoreHp),
      maxHp: 240,
      hpPercent: this.villageCoreHp / 240,
      isDestroyed: this.villageCoreHp <= 0,
      x: coreX,
      y: coreY,
    });
    
    if (this.villageCoreHp <= 0) {
      this.emitDefeat('defense_object_destroyed');
    }
  }

  protected override onWaveCompleted(isLastWave: boolean): void {
    if (isLastWave) return;
    EventBus.emit('dialog_trigger', 'diary_found');
  }

  protected override onMissionAbort(): void {
    console.log('[Mission2Scene] onMissionAbort');
    
    // Уничтожаем специфичные объекты Mission2
    this.destroyVillageCore();
    this.attackingEnemies.clear();
  }

  private destroyVillageCore(): void {
    console.log('[Mission2Scene] destroyVillageCore');
    
    // Останавливаем все tweens
    for (const tween of this.villageTweens) {
      if (tween && tween.isPlaying()) {
        tween.stop();
        tween.remove();
      }
    }
    this.villageTweens = [];
    
    // Уничтожаем все объекты башни
    for (const obj of this.villageCoreObjects) {
      if (obj && obj.active) {
        try {
          obj.destroy(true);
        } catch (e) {
          console.warn('[Mission2Scene] Error destroying object:', e);
        }
      }
    }
    this.villageCoreObjects = [];
    this.villageCoreSprite = null;
  }
}