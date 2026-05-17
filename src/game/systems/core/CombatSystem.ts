import Phaser from 'phaser';
import { HeroRuntime } from '../../entities/hero/HeroRuntime';
import { BaseEnemyRuntime } from '../../entities/enemies/BaseEnemyRuntime';
import { WeaponProjectileSystem } from '../WeaponProjectileSystem';
import { EventBus } from '../../EventBus';

export class CombatSystem {
    constructor(
        private readonly scene: Phaser.Scene,
        private readonly weaponProjectileSystem: WeaponProjectileSystem | null,
        private readonly onHeroDamaged: (amount: number) => void
    ) {}

    setupOverlaps(
        hero: HeroRuntime,
        enemyGroup: Phaser.Physics.Arcade.Group,
        projectileGroup: Phaser.Physics.Arcade.Group,
        getEnemies: () => BaseEnemyRuntime[]
    ): void {
        this.scene.physics.add.overlap(
            hero.sprite,
            enemyGroup,
            (obj1, obj2) => this.onHeroEnemyOverlap(obj1, obj2, hero, getEnemies()),
            undefined,
            this
        );

        this.scene.physics.add.overlap(
            projectileGroup,
            enemyGroup,
            (obj1, obj2) => this.onProjectileEnemyOverlap(obj1, obj2, getEnemies()),
            undefined,
            this
        );
    }

    updateHeroAttack(hero: HeroRuntime, enemies: BaseEnemyRuntime[]): void {
        if (!hero.canAttack() || !this.weaponProjectileSystem) return;

        let nearest: BaseEnemyRuntime | null = null;
        let minDist = Infinity;

        for (const e of enemies) {
            if (!e.isAlive) continue;
            
            const d = Phaser.Math.Distance.Between(
                hero.sprite.x,
                hero.sprite.y,
                e.sprite.x,
                e.sprite.y
            );

            if (hero.isEnemyInRange(e.sprite.x, e.sprite.y) && d < minDist) {
                minDist = d;
                nearest = e;
            }
        }

        if (!nearest) return;

        const { damage, isCrit } = hero.consumeAttack();
        this.weaponProjectileSystem.fireProjectile(hero, nearest, damage, isCrit);
    }

    emitEnemyProjectile(
        fromEnemy: BaseEnemyRuntime,
        hero: HeroRuntime | null,
        projectileGroup: Phaser.Physics.Arcade.Group | null,
        speed = 240
    ): void {
        if (!hero || !projectileGroup) return;

        const angle = Phaser.Math.Angle.Between(
            fromEnemy.sprite.x,
            fromEnemy.sprite.y,
            hero.sprite.x,
            hero.sprite.y
        );

        const sprite = this.scene.add.circle(fromEnemy.sprite.x, fromEnemy.sprite.y, 5, 0xef4444, 0.9).setDepth(230);
        this.scene.physics.add.existing(sprite);

        const body = sprite.body as Phaser.Physics.Arcade.Body;
        body.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);

        projectileGroup.add(sprite);

        this.scene.time.delayedCall(5000, () => {
            if (sprite.active) {
                sprite.destroy();
            }
        });
    }

    private onHeroEnemyOverlap(
        _obj1: unknown,
        obj2: unknown,
        hero: HeroRuntime,
        enemies: BaseEnemyRuntime[]
    ): void {
        const enemySprite = this.extractPhysicsSprite(obj2);
        if (!enemySprite) return;

        const enemy = enemies.find((e) => e.sprite === enemySprite);
        if (!enemy) return;

        const now = this.scene.time.now;
        const dist = Phaser.Math.Distance.Between(
            hero.sprite.x,
            hero.sprite.y,
            enemy.sprite.x,
            enemy.sprite.y
        );
        const threshold = hero.radius + enemy.getContactRange();

        if (dist > threshold || !enemy.isAlive || !enemy.canAttack(now)) return;

        enemy.triggerAttack(now);

        const enemyColor = enemy.sprite.fillColor;
        enemy.sprite.setFillStyle(0xff4444);

        this.scene.time.delayedCall(100, () => {
            if (enemy.sprite.active) {
                enemy.sprite.setFillStyle(enemyColor);
            }
        });

        const angle = Phaser.Math.Angle.Between(
            enemy.sprite.x,
            enemy.sprite.y,
            hero.sprite.x,
            hero.sprite.y
        );
        const dashDist = 15;

        this.scene.tweens.add({
            targets: enemy.sprite,
            x: enemy.sprite.x + Math.cos(angle) * dashDist,
            y: enemy.sprite.y + Math.sin(angle) * dashDist,
            duration: 80,
            yoyo: true,
            ease: 'Quad.easeOut',
        });

        this.onHeroDamaged(enemy.damage);
    }

    private onProjectileEnemyOverlap(
        obj1: unknown,
        obj2: unknown,
        enemies: BaseEnemyRuntime[]
    ): void {
        const projSprite = this.extractPhysicsSprite(obj1);
        const enemySprite = this.extractPhysicsSprite(obj2);

        if (!projSprite || !enemySprite || !this.weaponProjectileSystem) return;

        const enemy = enemies.find(e => e.sprite === enemySprite);
        if (!enemy) return;

        this.weaponProjectileSystem.onProjectileHitEnemy(
            projSprite as Phaser.GameObjects.Arc,
            enemy
        );
    }

    private extractPhysicsSprite(obj: unknown): Phaser.GameObjects.Arc | null {
        if (obj instanceof Phaser.GameObjects.Arc) return obj;
        if ((obj as any)?.gameObject instanceof Phaser.GameObjects.Arc) return (obj as any).gameObject;
        if ((obj as any)?.sprite instanceof Phaser.GameObjects.Arc) return (obj as any).sprite;
        return null;
    }
}