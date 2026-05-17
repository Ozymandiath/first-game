import Phaser from 'phaser';

export interface HeroStats
{
  maxHp: number;
  moveSpeed: number;
  damage: number;
  attackRange: number;
  attackCooldownMs: number;
  critChance: number;
  critMultiplier: number;
  coinMultiplier: number;
  coinRadius: number;
}

export class HeroRuntime
{
  readonly sprite: Phaser.GameObjects.Arc;
  readonly body: Phaser.Physics.Arcade.Body;
  readonly radius = 18;

  private hp: number;
  private maxHp: number;
  private moveSpeed: number;
  private damage: number;
  private attackRange: number;
  private attackCooldownMs: number;
  private attackCooldownLeftMs = 0;
  private critChance: number;
  private critMultiplier: number;
  private coinMultiplier: number;
  private coinRadius: number;

  private readonly baseStats: HeroStats;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    bounds: { minX: number; maxX: number; minY: number; maxY: number },
    footOffsetY: number,
    stats: HeroStats,
  )
  {
    this.baseStats = { ...stats };
    this.maxHp = stats.maxHp;
    this.hp = stats.maxHp;
    this.moveSpeed = stats.moveSpeed;
    this.damage = stats.damage;
    this.attackRange = stats.attackRange;
    this.attackCooldownMs = stats.attackCooldownMs;
    this.critChance = stats.critChance;
    this.critMultiplier = stats.critMultiplier;
    this.coinMultiplier = stats.coinMultiplier;
    this.coinRadius = stats.coinRadius;

    this.sprite = scene.add
      .circle(x, y + footOffsetY, this.radius, 0x22c55e)
      .setStrokeStyle(3, 0x064e3b)
      .setOrigin(0.5);

    scene.physics.add.existing(this.sprite);
    this.body = this.sprite.body as Phaser.Physics.Arcade.Body;
    this.body.setCircle(this.radius);
    this.body.setCollideWorldBounds(true);
    this.body.setBoundsRectangle(
      new Phaser.Geom.Rectangle(
        bounds.minX,
        bounds.minY,
        bounds.maxX - bounds.minX,
        bounds.maxY - bounds.minY,
      ),
    );
    this.body.setImmovable(true);
    this.body.pushable = false;
  }

  updateMovement(
    _delta: number,
    keys: Partial<Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>>,
  ): void
  {
    let vx = 0;
    let vy = 0;
    if (keys.W?.isDown) vy -= 1;
    if (keys.S?.isDown) vy += 1;
    if (keys.A?.isDown) vx -= 1;
    if (keys.D?.isDown) vx += 1;

    if (vx !== 0 || vy !== 0)
    {
      const len = Math.sqrt(vx * vx + vy * vy);
      this.body.setVelocity(
        (vx / len) * this.moveSpeed,
        (vy / len) * this.moveSpeed,
      );
    } else
    {
      this.body.setVelocity(0, 0);
    }
  }

  tickAttackCooldown(delta: number): void
  {
    this.attackCooldownLeftMs = Math.max(0, this.attackCooldownLeftMs - delta);
  }

  canAttack(): boolean
  {
    return this.attackCooldownLeftMs <= 0;
  }

  //Возвращает объект с damage и isCrit
  consumeAttack(): { damage: number; isCrit: boolean }
  {
    this.attackCooldownLeftMs = this.attackCooldownMs;
    const isCrit = Math.random() * 100 < this.critChance;
    const damage = isCrit
      ? Math.round(this.damage * this.critMultiplier)
      : this.damage;
    return { damage, isCrit };
  }

  isEnemyInRange(x: number, y: number): boolean
  {
    return (
      Phaser.Math.Distance.Between(this.sprite.x, this.sprite.y, x, y) <=
      this.attackRange
    );
  }

  takeDamage(damage: number): boolean
  {
    this.hp = Math.max(0, this.hp - damage);
    return this.hp <= 0;
  }

  heal(amount: number): void
  {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  getHp(): number { return this.hp; }
  getMaxHp(): number { return this.maxHp; }
  getCoinMultiplier(): number { return this.coinMultiplier; }
  getCoinRadius(): number { return this.coinRadius; }

  getBaseStats(): HeroStats
  {
    return { ...this.baseStats };
  }

  updateStats(newStats: Partial<HeroStats>): void
  {
    if (newStats.maxHp !== undefined)
    {
      const hpDiff = newStats.maxHp - this.maxHp;
      this.maxHp = Math.round(newStats.maxHp);
      if (hpDiff > 0)
      {
        this.hp = Math.min(this.maxHp, this.hp + hpDiff);
      } else
      {
        this.hp = Math.min(this.maxHp, this.hp);
      }
    }
    if (newStats.moveSpeed !== undefined)
      this.moveSpeed = Math.round(newStats.moveSpeed);
    if (newStats.damage !== undefined)
      this.damage = Math.round(newStats.damage);
    if (newStats.attackRange !== undefined)
      this.attackRange = Math.round(newStats.attackRange);
    if (newStats.attackCooldownMs !== undefined)
      this.attackCooldownMs = Math.round(newStats.attackCooldownMs);
    if (newStats.critChance !== undefined)
      this.critChance = Math.min(newStats.critChance, 30); // кап крита
    if (newStats.critMultiplier !== undefined)
      this.critMultiplier = newStats.critMultiplier;
    if (newStats.coinMultiplier !== undefined)
      this.coinMultiplier = Math.max(0, newStats.coinMultiplier);
    if (newStats.coinRadius !== undefined)
      this.coinRadius = Math.round(newStats.coinRadius);
  }

  getMoveSpeed(): number
  {
    return this.moveSpeed;
  }
}