import { EventBus } from '../EventBus';
import { BaseEnemyRuntime } from '../entities/enemies/BaseEnemyRuntime';
import { HeroRuntime } from '../entities/hero/HeroRuntime';
import { ResolvedAbilityStats } from '../../app/shared/models/ability.model';
import { DamageNumber } from './DamageNumber';

export interface AbilityDamageResult
{
  damageDealt: number;
  killedEnemyIds: number[];
}

export class AbilitySystem
{
  private ability1: ResolvedAbilityStats | null = null;
  private ability2: ResolvedAbilityStats | null = null;
  private ability1CooldownLeftMs = 0;
  private ability2CooldownLeftMs = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly damageNumber: DamageNumber,
    private readonly onEnemyKilled: (enemy: BaseEnemyRuntime) => void
  ) { }

  initialize(abilities: { ability1: ResolvedAbilityStats | null; ability2: ResolvedAbilityStats | null }): void
  {
    this.ability1 = abilities.ability1;
    this.ability2 = abilities.ability2;
    this.ability1CooldownLeftMs = 0;
    this.ability2CooldownLeftMs = 0;
    EventBus.emit('abilities_initialized', abilities);
    this.emitCooldowns();
  }

  update(delta: number): void
  {
    this.ability1CooldownLeftMs = Math.max(0, this.ability1CooldownLeftMs - delta);
    this.ability2CooldownLeftMs = Math.max(0, this.ability2CooldownLeftMs - delta);
    this.emitCooldowns();
  }

  castAbility1(hero: HeroRuntime, enemies: BaseEnemyRuntime[], targetX?: number, targetY?: number): AbilityDamageResult
  {
    if (!this.ability1 || this.ability1CooldownLeftMs > 0)
    {
      return { damageDealt: 0, killedEnemyIds: [] };
    }

    this.ability1CooldownLeftMs = this.ability1.cooldownMs;

    const result = this.executeAbility(this.ability1, hero, enemies, targetX, targetY);

    this.emitCooldowns();
    return result;
  }

  castAbility2(hero: HeroRuntime, enemies: BaseEnemyRuntime[], targetX?: number, targetY?: number): AbilityDamageResult
  {
    if (!this.ability2 || this.ability2CooldownLeftMs > 0)
    {
      return { damageDealt: 0, killedEnemyIds: [] };
    }

    this.ability2CooldownLeftMs = this.ability2.cooldownMs;

    const result = this.executeAbility(this.ability2, hero, enemies, targetX, targetY);

    this.emitCooldowns();
    return result;
  }

  reset(): void
  {
    this.ability1CooldownLeftMs = 0;
    this.ability2CooldownLeftMs = 0;
    this.emitCooldowns();
  }

  private executeAbility(
    ability: ResolvedAbilityStats,
    hero: HeroRuntime,
    enemies: BaseEnemyRuntime[],
    targetX?: number,
    targetY?: number
  ): AbilityDamageResult
  {
    const needsTarget = ability.effectType === 'dash' || ability.effectType === 'shield';

    if (needsTarget && targetX !== undefined && targetY !== undefined)
    {
      return this.executeAbilityWithTarget(ability, hero, enemies, targetX, targetY);
    }

    return this.executeAbilityWithoutTarget(ability, hero, enemies);
  }

  // Способности БЕЗ прицеливания (fireball, aoe_around)
  private executeAbilityWithoutTarget(
    ability: ResolvedAbilityStats,
    hero: HeroRuntime,
    enemies: BaseEnemyRuntime[]
  ): AbilityDamageResult
  {
    switch (ability.effectType)
    {
      case 'projectile':
        return this.castProjectileAutoTarget(ability, hero, enemies);
      case 'aoe_around':
        return this.castAoeAround(ability, hero);
      default:
        return { damageDealt: 0, killedEnemyIds: [] };
    }
  }

  // Способности С прицеливанием (dash, shield)
  private executeAbilityWithTarget(
    ability: ResolvedAbilityStats,
    hero: HeroRuntime,
    enemies: BaseEnemyRuntime[],
    targetX: number,
    targetY: number
  ): AbilityDamageResult
  {
    switch (ability.effectType)
    {
      case 'dash':
        return this.castDash(ability, hero, enemies, targetX, targetY);
      case 'shield':
        return this.castShield(ability, hero, enemies);
      default:
        return { damageDealt: 0, killedEnemyIds: [] };
    }
  }

  // Fireball - автоприцел на ближайшего врага
  private castProjectileAutoTarget(
    ability: ResolvedAbilityStats,
    hero: HeroRuntime,
    enemies: BaseEnemyRuntime[]
  ): AbilityDamageResult
  {
    // Находим ближайшего врага в радиусе атаки
    const aliveEnemies = enemies.filter(e => e.isAlive);
    if (aliveEnemies.length === 0)
    {
      return { damageDealt: 0, killedEnemyIds: [] };
    }

    let nearest: BaseEnemyRuntime | null = null;
    let minDist = Infinity;

    for (const e of aliveEnemies)
    {
      const d = Phaser.Math.Distance.Between(hero.sprite.x, hero.sprite.y, e.sprite.x, e.sprite.y);
      if (d < minDist)
      {
        minDist = d;
        nearest = e;
      }
    }

    if (!nearest)
    {
      return { damageDealt: 0, killedEnemyIds: [] };
    }

    // Летим к ближайшему врагу
    const angle = Phaser.Math.Angle.Between(
      hero.sprite.x,
      hero.sprite.y,
      nearest.sprite.x,
      nearest.sprite.y
    );

    const flash = this.scene.add
      .circle(hero.sprite.x, hero.sprite.y, 22, ability.visuals.heroFlashColor ?? ability.visuals.particleColor, 0.55)
      .setDepth(310);
    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      scale: 1.6,
      duration: 200,
      onComplete: () => flash.destroy(),
    });

    const speed = ability.projectileSpeed || 400;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    const radius = 14;

    const projectile = this.scene.add
      .circle(hero.sprite.x, hero.sprite.y, radius, ability.visuals.particleColor, 0.95)
      .setStrokeStyle(3, ability.visuals.particleColorSecondary, 1)
      .setDepth(320);

    this.scene.tweens.add({
      targets: projectile,
      scaleX: 1.15,
      scaleY: 1.15,
      duration: 120,
      yoyo: true,
      repeat: -1,
    });

    const maxLifetime = 3000;
    const startTime = this.scene.time.now;
    let lastX = projectile.x;
    let lastY = projectile.y;

    const stepProjectile = (): void =>
    {
      if (!projectile.active)
      {
        return;
      }

      const elapsed = this.scene.time.now - startTime;
      if (elapsed > maxLifetime)
      {
        this.explodeProjectile(projectile, ability, enemies);
        return;
      }

      const dt = Math.min(32, this.scene.game.loop.delta) / 1000;
      lastX += vx * dt;
      lastY += vy * dt;
      projectile.setPosition(lastX, lastY);

      for (const enemy of enemies)
      {
        if (!enemy.isAlive) continue;
        const hitRadius = (enemy.radius || 18) + radius;
        const dist = Phaser.Math.Distance.Between(lastX, lastY, enemy.sprite.x, enemy.sprite.y);
        if (dist <= hitRadius)
        {
          this.explodeProjectile(projectile, ability, enemies);
          return;
        }
      }

      this.scene.time.delayedCall(16, stepProjectile);
    };
    stepProjectile();

    return { damageDealt: 0, killedEnemyIds: [] };
  }

  private explodeProjectile(
    projectile: Phaser.GameObjects.Arc,
    ability: ResolvedAbilityStats,
    enemies: BaseEnemyRuntime[]
  ): void
  {
    if (!projectile.active) return;

    const x = projectile.x;
    const y = projectile.y;
    this.scene.tweens.killTweensOf(projectile);
    projectile.destroy();

    const blast = this.scene.add
      .circle(x, y, ability.aoeRadius, ability.visuals.particleColor, 0.45)
      .setStrokeStyle(2, ability.visuals.particleColorSecondary, 0.9)
      .setDepth(315);

    this.scene.tweens.add({
      targets: blast,
      alpha: 0,
      scale: 1.35,
      duration: 280,
      onComplete: () => blast.destroy(),
    });

    for (const enemy of enemies)
    {
      if (!enemy.isAlive) continue;
      const dist = Phaser.Math.Distance.Between(x, y, enemy.sprite.x, enemy.sprite.y);
      if (dist > ability.aoeRadius) continue;

      enemy.hp -= ability.damage;
      this.damageNumber?.showExplosion(enemy.sprite.x, enemy.sprite.y - 18, ability.damage);
      enemy.hpText.setText(`${Math.max(0, Math.ceil(enemy.hp))}`);

      if (enemy.hp <= 0 && enemy.isAlive)
      {
        this.onEnemyKilled(enemy);
      }
    }
  }

  // Dash - рывок к курсору
  private castDash(
    ability: ResolvedAbilityStats,
    hero: HeroRuntime,
    enemies: BaseEnemyRuntime[],
    targetX: number,
    targetY: number
  ): AbilityDamageResult
  {
    const startX = hero.sprite.x;
    const startY = hero.sprite.y;

    // Вычисляем угол к курсору
    const angle = Phaser.Math.Angle.Between(startX, startY, targetX, targetY);
    const distanceToCursor = Phaser.Math.Distance.Between(startX, startY, targetX, targetY);
    const maxDashDistance = ability.dashDistance || 300;

    // Ограничиваем дистанцию максимумом
    const actualDashDistance = Math.min(distanceToCursor, maxDashDistance);

    // Вычисляем конечную точку рывка
    let endX = startX + Math.cos(angle) * actualDashDistance;
    let endY = startY + Math.sin(angle) * actualDashDistance;

    // Ограничиваем границами арены
    const bounds = (this.scene as any).arenaBounds || {
      minX: 110,
      maxX: 914,
      minY: 182,
      maxY: 700,
    };
    endX = Phaser.Math.Clamp(endX, bounds.minX, bounds.maxX);
    endY = Phaser.Math.Clamp(endY, bounds.minY, bounds.maxY);

    // Визуальный эффект начала рывка
    this.scene.cameras.main.flash(150, 100, 150, 255, false);

    // Trail эффект
    this.createDashTrail(startX, startY, endX, endY, ability.visuals.particleColor);

    // Телепортируем героя
    hero.sprite.setPosition(endX, endY);
    hero.body.reset(endX, endY);

    // Наносим урон врагам в радиусе конечной точки
    let totalDamage = 0;
    const killedIds: number[] = [];
    const damageRadius = 120;

    for (const enemy of enemies)
    {
      if (!enemy.isAlive) continue;
      const dist = Phaser.Math.Distance.Between(endX, endY, enemy.sprite.x, enemy.sprite.y);

      if (dist <= damageRadius)
      {
        enemy.hp -= ability.damage;
        totalDamage += ability.damage;
        this.damageNumber.show(enemy.sprite.x, enemy.sprite.y - 18, ability.damage, true);

        // Knockback от точки приземления
        const knockbackForce = ability.statusEffect.knockbackForce || 200;
        const angleToEnemy = Phaser.Math.Angle.Between(endX, endY, enemy.sprite.x, enemy.sprite.y);
        enemy.body.setVelocity(
          Math.cos(angleToEnemy) * knockbackForce,
          Math.sin(angleToEnemy) * knockbackForce
        );

        this.scene.time.delayedCall(300, () =>
        {
          if (enemy.body) enemy.body.setVelocity(0, 0);
        });

        enemy.hpText.setText(`${Math.max(0, Math.ceil(enemy.hp))}`);

        if (enemy.hp <= 0 && enemy.isAlive)
        {
          killedIds.push(enemy.id);
          this.onEnemyKilled(enemy);
        }
      }
    }

    // Визуальный эффект приземления
    const impactCircle = this.scene.add
      .circle(endX, endY, damageRadius, ability.visuals.particleColor, 0.3)
      .setDepth(290);

    this.scene.tweens.add({
      targets: impactCircle,
      alpha: 0,
      scale: 1.4,
      duration: 400,
      onComplete: () => impactCircle.destroy(),
    });

    return { damageDealt: totalDamage, killedEnemyIds: killedIds };
  }

  private createDashTrail(startX: number, startY: number, endX: number, endY: number, color: number): void
  {
    const trailSteps = 8;
    const stepX = (endX - startX) / trailSteps;
    const stepY = (endY - startY) / trailSteps;

    for (let i = 0; i < trailSteps; i++)
    {
      const x = startX + stepX * i;
      const y = startY + stepY * i;
      const alpha = 0.6 - (i / trailSteps) * 0.5;

      const trailCircle = this.scene.add.circle(x, y, 14, color, alpha).setDepth(249);

      this.scene.tweens.add({
        targets: trailCircle,
        alpha: 0,
        scale: 0.3,
        duration: 300,
        delay: i * 20,
        onComplete: () => trailCircle.destroy(),
      });
    }
  }

  // AoE - всегда вокруг героя
  private castAoeAround(ability: ResolvedAbilityStats, hero: HeroRuntime): AbilityDamageResult
  {
    EventBus.emit('create_explosion', {
      x: hero.sprite.x,
      y: hero.sprite.y,
      radius: ability.aoeRadius,
      damage: ability.damage,
    });

    return { damageDealt: 0, killedEnemyIds: [] };
  }

  // Shield - всегда вокруг героя
  private castShield(ability: ResolvedAbilityStats, hero: HeroRuntime, enemies: BaseEnemyRuntime[]): AbilityDamageResult
  {
    const shield = this.scene.add
      .circle(hero.sprite.x, hero.sprite.y, 40, ability.visuals.particleColor, 0.3)
      .setStrokeStyle(3, ability.visuals.particleColorSecondary)
      .setDepth(hero.sprite.depth + 1);

    let shieldHp = ability.shieldHp;
    const originalTakeDamage = hero.takeDamage.bind(hero);

    hero.takeDamage = (damage: number): boolean =>
    {
      if (shieldHp > 0)
      {
        shieldHp -= damage;
        if (shieldHp <= 0) destroyShield();
        return false;
      }
      return originalTakeDamage(damage);
    };

    const destroyShield = (): void =>
    {
      hero.takeDamage = originalTakeDamage;
      shield.destroy();

      for (const enemy of enemies)
      {
        if (!enemy.isAlive) continue;
        const dist = Phaser.Math.Distance.Between(hero.sprite.x, hero.sprite.y, enemy.sprite.x, enemy.sprite.y);
        if (dist <= ability.aoeRadius)
        {
          const freezeDuration = ability.statusEffect.durationMs || 2000;
          const originalColor = enemy.sprite.fillColor;

          enemy.body.setVelocity(0, 0);
          enemy.sprite.setFillStyle(0x88ddff);

          this.scene.time.delayedCall(freezeDuration, () =>
          {
            if (enemy.sprite.active)
            {
              enemy.sprite.setFillStyle(originalColor);
            }
          });
        }
      }
    };

    const followHero = (): void =>
    {
      if (!shield.active) return;
      shield.setPosition(hero.sprite.x, hero.sprite.y);
      this.scene.time.delayedCall(16, followHero);
    };
    followHero();

    this.scene.time.delayedCall(ability.shieldDurationMs, destroyShield);

    return { damageDealt: 0, killedEnemyIds: [] };
  }

  private emitCooldowns(): void
  {
    if (this.ability1)
    {
      EventBus.emit('ability_cooldown', {
        slot: 'ability1',
        remainingMs: this.ability1CooldownLeftMs,
        totalMs: this.ability1.cooldownMs,
        progress: this.ability1CooldownLeftMs / this.ability1.cooldownMs,
        isReady: this.ability1CooldownLeftMs <= 0,
      });
    }

    if (this.ability2)
    {
      EventBus.emit('ability_cooldown', {
        slot: 'ability2',
        remainingMs: this.ability2CooldownLeftMs,
        totalMs: this.ability2.cooldownMs,
        progress: this.ability2CooldownLeftMs / this.ability2.cooldownMs,
        isReady: this.ability2CooldownLeftMs <= 0,
      });
    }
  }
}