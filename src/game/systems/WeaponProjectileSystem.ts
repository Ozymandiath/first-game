import Phaser from 'phaser';
import { EventBus } from '../EventBus';
import { BaseEnemyRuntime } from '../entities/enemies/BaseEnemyRuntime';
import { HeroRuntime } from '../entities/hero/HeroRuntime';
import { ResolvedWeaponStats } from '../../app/shared/models/weapon.model';
import { DamageNumber } from './DamageNumber';
import { BASE_PLAYER_STATS } from '../../app/shared/models/player.model';

interface ActiveProjectile
{
  sprite: Phaser.GameObjects.Arc;
  body: Phaser.Physics.Arcade.Body;
  vx: number;
  vy: number;
  damage: number;
  isCrit: boolean;
  impactBehavior: 'destroy' | 'pierce_one' | 'aoe_small' | 'bounce';
  aoeRadius: number;
  pierceCount: number;
  active: boolean;
  weaponId: string;
  glowTween: Phaser.Tweens.Tween | null;
}

interface ProjectileBounds
{
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export class WeaponProjectileSystem
{
  private readonly projectilePool: ActiveProjectile[] = [];
  private weaponStats: ResolvedWeaponStats | null = null;
  private projectileGroup: Phaser.Physics.Arcade.Group | null = null;

  private static readonly HIDE_X = -10000;
  private static readonly HIDE_Y = -10000;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly damageNumber: DamageNumber,
    private readonly onEnemyKilled: (enemy: BaseEnemyRuntime) => void
  ) {}

  setProjectileGroup(group: Phaser.Physics.Arcade.Group): void
  {
    this.projectileGroup = group;
  }

  setWeaponStats(stats: ResolvedWeaponStats): void
  {
    this.weaponStats = stats;
    console.log(`[WeaponProjectileSystem] Weapon: ${stats.weaponId} (${stats.projectileType}), base damage: ${stats.damage}`);
  }

  fireProjectile(
    hero: HeroRuntime,
    target: BaseEnemyRuntime,
    heroDamage: number,
    isCrit: boolean
  ): void
  {
    if (!this.weaponStats) return;

    const stats = this.weaponStats;

    // ═══════════════════════════════════════════════════════════════
    // FIX: Используем константу вместо хардкода
    // Рассчитываем финальный урон = урон_оружия + бонус_героя_из_апгрейдов
    // ═══════════════════════════════════════════════════════════════
    const baseHeroDamage = BASE_PLAYER_STATS.damage;
    const heroDamageBonus = Math.max(0, heroDamage - baseHeroDamage);
    const finalDamage = stats.damage + heroDamageBonus;

    const originX = hero.sprite.x;
    const originY = hero.sprite.y;

    const angle = Phaser.Math.Angle.Between(
      originX,
      originY,
      target.sprite.x,
      target.sprite.y
    );

    this.createMuzzleFlash(originX, originY, angle, stats.visuals.muzzleFlashColor);

    for (let i = 0; i < stats.projectilesPerShot; i++)
    {
      let shotAngle = angle;

      if (stats.projectilesPerShot > 1 && stats.spreadAngle > 0)
      {
        const offset = stats.spreadAngle * (Math.PI / 180) / 2;
        shotAngle = angle + (i === 0 ? offset : -offset);
      }

      this.spawnProjectile(originX, originY, shotAngle, finalDamage, isCrit, stats);
    }

    const runUpgradeSystem = (this.scene as any).runUpgradeSystem;
    if (runUpgradeSystem)
    {
      const mechanics = runUpgradeSystem.getState().activeMechanics;

      if (mechanics.double_shot)
      {
        const extraCount = mechanics.double_shot.totalExtraProjectiles;
        const spreadStep = 15;

        for (let i = 0; i < extraCount; i++)
        {
          const sign = i % 2 === 0 ? 1 : -1;
          const offsetAngle = angle + (Math.floor(i / 2) + 1) * spreadStep * (Math.PI / 180) * sign;
          this.spawnProjectile(originX, originY, offsetAngle, finalDamage, isCrit, stats);
        }
      }
    }
  }

  update(delta: number, bounds: ProjectileBounds): void
  {
    const step = delta / 1000;

    for (const proj of this.projectilePool)
    {
      if (!proj.active) continue;

      proj.sprite.x += proj.vx * step;
      proj.sprite.y += proj.vy * step;

      proj.body.x = proj.sprite.x - proj.body.halfWidth;
      proj.body.y = proj.sprite.y - proj.body.halfHeight;

      if (
        proj.sprite.x < bounds.minX - 50 ||
        proj.sprite.x > bounds.maxX + 50 ||
        proj.sprite.y < bounds.minY - 50 ||
        proj.sprite.y > bounds.maxY + 50
      )
      {
        this.deactivateProjectile(proj);
      }
    }
  }

  onProjectileHitEnemy(projectileSprite: Phaser.GameObjects.Arc, enemy: BaseEnemyRuntime): void
  {
    const proj = this.projectilePool.find(p => p.sprite === projectileSprite && p.active);
    if (!proj || !enemy.isAlive) return;

    switch (proj.impactBehavior)
    {
      case 'destroy':
        this.applyDamageToEnemy(enemy, proj.damage, proj.isCrit);
        this.deactivateProjectile(proj);
        break;

      case 'pierce_one':
        this.applyDamageToEnemy(enemy, proj.damage, proj.isCrit);
        proj.pierceCount += 1;
        if (proj.pierceCount >= 1)
        {
          this.deactivateProjectile(proj);
        }
        break;

      case 'aoe_small':
        this.createAoeExplosion(proj.sprite.x, proj.sprite.y, proj.aoeRadius, proj.damage);
        this.deactivateProjectile(proj);
        break;

      case 'bounce':
        this.applyDamageToEnemy(enemy, proj.damage, proj.isCrit);
        this.deactivateProjectile(proj);
        break;
    }
  }

  clear(): void
  {
    // ═══════════════════════════════════════════════════════════════
    // FIX: Сначала сохраняем ссылку на группу, затем обнуляем
    // Это предотвращает race condition при повторном вызове
    // ═══════════════════════════════════════════════════════════════
    const groupToCleanup = this.projectileGroup;
    this.projectileGroup = null;

    // Чистим пул без обращения к группе
    for (const proj of this.projectilePool)
    {
      this.destroyProjectileSafely(proj, groupToCleanup);
    }

    this.projectilePool.length = 0;
  }

  private spawnProjectile(
    x: number,
    y: number,
    angle: number,
    damage: number,
    isCrit: boolean,
    stats: ResolvedWeaponStats
  ): void
  {
    let proj = this.projectilePool.find(p => !p.active);

    if (!proj)
    {
      const sprite = this.scene.add.circle(x, y, 5, 0xffffff, 0.9).setDepth(230);
      this.scene.physics.add.existing(sprite);

      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.moves = false;
      body.enable = false;

      proj = {
        sprite,
        body,
        vx: 0,
        vy: 0,
        damage: 0,
        isCrit: false,
        impactBehavior: 'destroy',
        aoeRadius: 0,
        pierceCount: 0,
        active: false,
        weaponId: '',
        glowTween: null,
      };

      this.projectilePool.push(proj);
    }

    const color = isCrit
      ? 0xfde047
      : this.getProjectileColor(stats.projectileType);

    const radius = 5 * stats.visuals.projectileScale * (isCrit ? 1.3 : 1);
    const speed = stats.projectileSpeed;

    proj.sprite
      .setPosition(x, y)
      .setRadius(radius)
      .setFillStyle(color, isCrit ? 1.0 : 0.9)
      .setAlpha(1)
      .setVisible(true)
      .setActive(true);

    proj.vx = Math.cos(angle) * speed;
    proj.vy = Math.sin(angle) * speed;
    proj.damage = damage;
    proj.isCrit = isCrit;
    proj.impactBehavior = stats.impactBehavior;
    proj.aoeRadius = stats.aoeRadius;
    proj.pierceCount = 0;
    proj.active = true;
    proj.weaponId = stats.weaponId;

    proj.body.setCircle(radius);
    proj.body.enable = true;
    proj.body.stop();

    proj.body.x = proj.sprite.x - proj.body.halfWidth;
    proj.body.y = proj.sprite.y - proj.body.halfHeight;

    if (this.projectileGroup && !this.projectileGroup.contains(proj.sprite))
    {
      this.projectileGroup.add(proj.sprite);
    }

    if (proj.glowTween)
    {
      proj.glowTween.stop();
      proj.glowTween.remove();
      proj.glowTween = null;
    }

    if (isCrit)
    {
      proj.glowTween = this.scene.tweens.add({
        targets: proj.sprite,
        alpha: 0.6,
        duration: 100,
        yoyo: true,
        repeat: -1,
      });
    }
  }

  private applyDamageToEnemy(enemy: BaseEnemyRuntime, damage: number, isCrit: boolean): void
  {
    enemy.hp -= damage;
    this.damageNumber.show(enemy.sprite.x, enemy.sprite.y - 18, damage, isCrit);
    enemy.hpText.setText(`${Math.max(0, Math.ceil(enemy.hp))}`);

    const game = this.scene as any;
    if (typeof game.runDamageDealt === 'number')
    {
      game.runDamageDealt += damage;
    }

    if (enemy.hp <= 0 && enemy.isAlive)
    {
      this.onEnemyKilled(enemy);
    }
  }

  private createAoeExplosion(x: number, y: number, radius: number, damage: number): void
  {
    const explosion = this.scene.add.circle(x, y, radius, 0x8844FF, 0.4).setDepth(290);
    this.scene.tweens.add({
      targets: explosion,
      alpha: 0,
      scale: 1.3,
      duration: 300,
      onComplete: () => explosion.destroy(),
    });

    EventBus.emit('create_explosion', { x, y, radius, damage });
  }

  private createMuzzleFlash(x: number, y: number, angle: number, color: number): void
  {
    const offsetX = Math.cos(angle) * 20;
    const offsetY = Math.sin(angle) * 20;

    const flash = this.scene.add
      .circle(x + offsetX, y + offsetY, 8, color, 0.7)
      .setDepth(240);

    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      scale: 1.5,
      duration: 150,
      onComplete: () => flash.destroy(),
    });
  }

  private deactivateProjectile(proj: ActiveProjectile): void
  {
    if (!proj.active) return;

    proj.active = false;
    proj.vx = 0;
    proj.vy = 0;

    if (proj.glowTween)
    {
      proj.glowTween.stop();
      proj.glowTween.remove();
      proj.glowTween = null;
    }

    proj.sprite
      .setVisible(false)
      .setActive(false)
      .setAlpha(1)
      .setPosition(WeaponProjectileSystem.HIDE_X, WeaponProjectileSystem.HIDE_Y);

    proj.body.stop();
    proj.body.enable = false;
    proj.body.x = WeaponProjectileSystem.HIDE_X;
    proj.body.y = WeaponProjectileSystem.HIDE_Y;

    if (this.projectileGroup && this.projectileGroup.contains(proj.sprite))
    {
      this.projectileGroup.remove(proj.sprite, false, false);
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // НОВЫЙ МЕТОД: Безопасное уничтожение снаряда при shutdown
  // Принимает группу как параметр, не использует this.projectileGroup
  // ═══════════════════════════════════════════════════════════════
  private destroyProjectileSafely(
    proj: ActiveProjectile,
    group: Phaser.Physics.Arcade.Group | null
  ): void
  {
    proj.active = false;
    proj.vx = 0;
    proj.vy = 0;

    if (proj.glowTween)
    {
      try
      {
        proj.glowTween.stop();
        proj.glowTween.remove();
      }
      catch {}
      proj.glowTween = null;
    }

    // Убираем из группы только если группа ещё существует
    if (group)
    {
      try
      {
        if (group.contains && group.contains(proj.sprite))
        {
          group.remove(proj.sprite, false, false);
        }
      }
      catch (e)
      {
        // Группа уже уничтожена Phaser — игнорируем
      }
    }

    proj.body.stop();
    proj.body.enable = false;
    proj.body.x = WeaponProjectileSystem.HIDE_X;
    proj.body.y = WeaponProjectileSystem.HIDE_Y;

    if (proj.sprite && proj.sprite.active)
    {
      try
      {
        proj.sprite.destroy();
      }
      catch {}
    }
  }

  private getProjectileColor(type: string): number
  {
    switch (type)
    {
      case 'bullet':    return 0xfb923c;
      case 'magic_orb': return 0x8844FF;
      case 'pellet':    return 0xFFAA44;
      case 'arrow':     return 0x44FF88;
      default:          return 0xffffff;
    }
  }
}