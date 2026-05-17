import { EventBus } from '../EventBus';
import { HeroRuntime } from '../entities/hero/HeroRuntime';
import { EnemyType, getEnemyData, rollCoinDrop } from '../../app/shared/models/enemy.model';
import { resolveLootDropConfig } from '../config/loot-drop.config';

type DropKind = 'coin' | 'heart' | 'crystal';

interface RuntimeDrop {
  id: number;
  kind: DropKind;
  amount: number;
  sprite: Phaser.GameObjects.Image;
}

interface ArenaBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export class LootDropSystem {
  private readonly drops: RuntimeDrop[] = [];
  private nextDropId = 1;
  private collectedCoins    = 0;
  private collectedCrystals = 0;

  private coinDropChance            = 100;
  private coinAmountFlatBonus       = 0;
  private coinAmountMultiplier      = 1;
  private heartDropChanceMultiplier = 1;
  private crystalDropChance         = 2;
  private basePickupRadius          = 26;
  private runtimePickupRadiusBonus  = 0;

  // Множитель монет из мета-апгрейдов + run-бонусов
  private runtimeCoinMultiplier = 1;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly arenaBounds: ArenaBounds,
  ) {
    this.ensureDropTextures();
  }

  configureForMission(chapterId: number, missionId: number): void {
    const config = resolveLootDropConfig(chapterId, missionId);
    this.coinDropChance            = Phaser.Math.Clamp(config.coinDropChancePercent, 0, 100);
    this.coinAmountFlatBonus       = Math.floor(config.coinAmountFlatBonus);
    this.coinAmountMultiplier      = Math.max(0, config.coinAmountMultiplier);
    this.heartDropChanceMultiplier = Math.max(0, config.heartDropChanceMultiplier);
    this.crystalDropChance         = config.crystalDropChancePercent;
    this.basePickupRadius          = config.pickupRadius;
  }

  // Радиус подбора — run-бонус (flat px от RunUpgradeSystem)
  setRuntimeCoinPickupBonus(radiusBonusPx: number): void {
    this.runtimePickupRadiusBonus = Math.max(0, Math.floor(radiusBonusPx));
  }

  // Множитель монет из мета + run-апгрейдов
  setCoinMultiplier(multiplier: number): void {
    this.runtimeCoinMultiplier = Math.max(0, multiplier);
  }

  resetRun(): void {
    this.collectedCoins       = 0;
    this.collectedCrystals    = 0;
    this.runtimeCoinMultiplier = 1;
    this.runtimePickupRadiusBonus = 0;
    this.clear();
  }

  clear(): void {
    for (const drop of this.drops) {
      drop.sprite.destroy();
    }
    this.drops.length = 0;
  }

  getCollectedCoins(): number    { return this.collectedCoins; }
  getCollectedCrystals(): number { return this.collectedCrystals; }

  spawnDropsForEnemy(enemyType: EnemyType, x: number, y: number): void {
    const enemyDrop      = getEnemyData(enemyType).drop;
    const rolledCoinAmount = rollCoinDrop(enemyDrop);

    // Применяем мета-множитель монет при спавне дропа
    const coinAmount = Math.max(
      0,
      Math.round(
        (rolledCoinAmount + this.coinAmountFlatBonus)
        * this.coinAmountMultiplier
        * this.runtimeCoinMultiplier
      ),
    );

    const shouldDropCoins = Math.random() * 100 < this.coinDropChance;
    const adjustedHeartChance = Phaser.Math.Clamp(
      enemyDrop.heartDropChance * this.heartDropChanceMultiplier,
      0,
      100,
    );
    const shouldDropHeart   = Math.random() * 100 < adjustedHeartChance;
    const shouldDropCrystal = Math.random() * 100 < this.crystalDropChance;

    if (shouldDropCoins && coinAmount > 0) this.spawnDrop('coin',    x,      y,     coinAmount);
    if (shouldDropHeart)                   this.spawnDrop('heart',   x + 10, y - 8, 1);
    if (shouldDropCrystal)                 this.spawnDrop('crystal', x - 10, y - 8, 1);
  }

  update(hero: HeroRuntime): void {
    if (this.drops.length === 0) return;

    for (const drop of [...this.drops]) {
      const dist = Phaser.Math.Distance.Between(
        hero.sprite.x, hero.sprite.y,
        drop.sprite.x, drop.sprite.y,
      );
      const pickupRadius = hero.radius + this.basePickupRadius + this.runtimePickupRadiusBonus;
      if (dist <= pickupRadius) {
        this.collectDrop(drop, hero);
      }
    }
  }

  collectAllRemaining(hero: HeroRuntime | null): void {
    for (const drop of [...this.drops]) {
      this.collectDrop(drop, hero);
    }
  }

  private collectDrop(drop: RuntimeDrop, hero: HeroRuntime | null): void {
    const dropIndex = this.drops.findIndex(d => d.id === drop.id);
    if (dropIndex >= 0) this.drops.splice(dropIndex, 1);

    if (drop.kind === 'coin') {
      this.collectedCoins += drop.amount;
      EventBus.emit('coin_collected', {
        amount:     drop.amount,
        totalInRun: this.collectedCoins,
        x:          drop.sprite.x,
        y:          drop.sprite.y,
      });
    } else if (drop.kind === 'heart') {
      if (hero) {
        const before = hero.getHp();
        hero.heal(drop.amount);
        const delta = hero.getHp() - before;
        if (delta > 0) {
          EventBus.emit('hp_healed', { amount: delta, source: 'heart_pickup' });
        }
        EventBus.emit('hp_changed', {
          currentHp:  hero.getHp(),
          maxHp:      hero.getMaxHp(),
          delta,
          isCritical: false,
        });
      }
    } else {
      this.collectedCrystals += drop.amount;
      EventBus.emit('crystal_collected', {
        amount:     drop.amount,
        totalInRun: this.collectedCrystals,
        x:          drop.sprite.x,
        y:          drop.sprite.y,
      });
    }

    drop.sprite.destroy();
  }

  private spawnDrop(kind: DropKind, x: number, y: number, amount: number): void {
    const textureKey = kind === 'coin'
      ? 'drop_coin'
      : kind === 'heart' ? 'drop_heart' : 'drop_crystal';

    const sprite = this.scene.add.image(x, y, textureKey).setDepth(285);

    const scatterX = Phaser.Math.Between(-16, 16);
    const scatterY = Phaser.Math.Between(-16, 16);
    sprite.setPosition(
      Phaser.Math.Clamp(x + scatterX, this.arenaBounds.minX, this.arenaBounds.maxX),
      Phaser.Math.Clamp(y + scatterY, this.arenaBounds.minY, this.arenaBounds.maxY),
    );

    this.drops.push({ id: this.nextDropId++, kind, amount, sprite });
  }

  private ensureDropTextures(): void {
    if (!this.scene.textures.exists('drop_coin')) {
      const g = this.scene.add.graphics();
      g.fillStyle(0xfbbf24, 1);
      g.fillCircle(8, 8, 7);
      g.lineStyle(2, 0xf59e0b, 1);
      g.strokeCircle(8, 8, 7);
      g.generateTexture('drop_coin', 16, 16);
      g.destroy();
    }

    if (!this.scene.textures.exists('drop_heart')) {
      const g = this.scene.add.graphics();
      g.fillStyle(0xef4444, 1);
      g.fillTriangle(8, 14, 2, 7, 14, 7);
      g.fillCircle(5, 6, 4);
      g.fillCircle(11, 6, 4);
      g.generateTexture('drop_heart', 16, 16);
      g.destroy();
    }

    if (!this.scene.textures.exists('drop_crystal')) {
      const g = this.scene.add.graphics();
      g.fillStyle(0x60a5fa, 1);
      g.fillTriangle(8, 1, 14, 8, 8, 15);
      g.fillTriangle(8, 1, 2, 8, 8, 15);
      g.lineStyle(1, 0xbfdbfe, 1);
      g.strokeTriangle(8, 1, 14, 8, 8, 15);
      g.strokeTriangle(8, 1, 2, 8, 8, 15);
      g.generateTexture('drop_crystal', 16, 16);
      g.destroy();
    }
  }
}