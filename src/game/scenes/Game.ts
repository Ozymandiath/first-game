// game/scenes/Game.ts

import { EventBus } from '../EventBus';
import { EnemyType } from '../../app/shared/models/enemy.model';
import { WaveManagerConfig } from '../../app/shared/models/wave.model';
import { BaseMissionScene } from './BaseMissionScene';
import { BaseEnemyRuntime } from '../entities/enemies/BaseEnemyRuntime';
import { EnemyFactory } from '../entities/enemies/EnemyFactory';
import { HeroRuntime, HeroStats } from '../entities/hero/HeroRuntime';
import { WaveManager } from '../systems/WaveManager';
import { RunUpgradeSystem } from '../systems/RunUpgradeSystem';
import { ArenaBuilder } from '../systems/ArenaBuilder';
import { DamageNumber } from '../systems/DamageNumber';
import { RunUpgradeId } from '../../app/shared/models/run-upgrade.model';
import { CompanionSprite } from '../entities/CompanionSprite';
import { LootDropSystem } from '../systems/LootDropSystem';
import { AbilitySystem } from '../systems/AbilitySystem';
import { WeaponProjectileSystem } from '../systems/WeaponProjectileSystem';
import { resolveWeaponStats } from '../../app/shared/models/weapon.model';

// Core Systems
import { PlayerInputSystem } from '../systems/core/PlayerInputSystem';
import { CombatSystem } from '../systems/core/CombatSystem';
import { MissionFlowSystem } from '../systems/core/MissionFlowSystem';
import { DeviceDetector } from '../utils/DeviceDetector';

export interface MissionRuntimeProfile {
    title: string;
    flavorText: string;
    heroHpBonus: number;
    heroDamageMultiplier: number;
    enemySpeedMultiplier: number;
}

export class Game extends BaseMissionScene {
    camera!: Phaser.Cameras.Scene2D.Camera;
    background!: Phaser.GameObjects.Image;

    protected runKills = 0;
    protected runDamageTaken = 0;
    protected runDamageDealt = 0;
    protected missionStartAt = 0;

    private enemiesPendingDestroy = 0;
    private arenaBounds = { minX: 110, maxX: 914, minY: 200, maxY: 680 };
    private readonly footOffsetY = 10;

    protected enemies: BaseEnemyRuntime[] = [];
    protected hero: HeroRuntime | null = null;
    protected enemyFactory: EnemyFactory | null = null;

    private enemyGroup: Phaser.Physics.Arcade.Group | null = null;
    private projectileGroup: Phaser.Physics.Arcade.Group | null = null;
    private runUpgradeSystem: RunUpgradeSystem | null = null;
    private enemySpeedMultiplier = 1;
    private arenaBuilder: ArenaBuilder | null = null;
    private damageNumber: DamageNumber | null = null;
    private companion: CompanionSprite | null = null;
    private lootDropSystem: LootDropSystem | null = null;
    private weaponProjectileSystem: WeaponProjectileSystem | null = null;
    private abilitySystem: AbilitySystem | null = null;

    // Core Systems
    private playerInputSystem!: PlayerInputSystem;
    private combatSystem!: CombatSystem;
    private missionFlowSystem!: MissionFlowSystem;

    // Expose waveManager for child scenes
    protected get waveManager(): WaveManager | null {
        return this.missionFlowSystem?.waveManager || null;
    }

    constructor(sceneKey = 'Game') {
        super(sceneKey);
    }

    override init(): void {
        super.init();
        this.events.once('shutdown', this.onGameShutdown, this);
    }

    private onGameShutdown(): void {
        console.log(`[${this.scene.key}] Game onGameShutdown`);
        this.cleanupMissionObjects();
    }

    create(): void {
        this.camera = this.cameras.main;
        this.camera.setBackgroundColor(0x0f172a);
        this.background = this.add.image(512, 384, 'background').setAlpha(0.2).setTint(0x1e293b);

        this.arenaBuilder = new ArenaBuilder(this);
        this.damageNumber = new DamageNumber(this);
        this.runUpgradeSystem = new RunUpgradeSystem(this);
        this.lootDropSystem = new LootDropSystem(this, this.arenaBounds);

        this.weaponProjectileSystem = new WeaponProjectileSystem(
            this,
            this.damageNumber,
            (enemy) => this.onEnemyKilled(enemy)
        );

        this.abilitySystem = new AbilitySystem(
            this,
            this.damageNumber,
            (enemy) => this.onEnemyKilled(enemy)
        );

        this.playerInputSystem = new PlayerInputSystem(this, this.arenaBounds);
        this.playerInputSystem.initialize();

        this.playerInputSystem.onAbilityCastRequest = (slot, targetX, targetY) => {
            if (!this.isMissionActive || !this.hero || !this.abilitySystem) return;
            
            // We need to check if stats exist and what effect type it is
            // But since PlayerInputSystem doesn't expose stats directly, we assume abilitySystem handles it.
            // Actually, let's just cast. The ability system will check validity.
            if (slot === 'ability1') {
                this.abilitySystem.castAbility1(this.hero, this.enemies, targetX, targetY);
            } else {
                this.abilitySystem.castAbility2(this.hero, this.enemies, targetX, targetY);
            }
        };

        this.combatSystem = new CombatSystem(
            this,
            this.weaponProjectileSystem,
            (amount) => this.damageHero(amount)
        );

        this.missionFlowSystem = new MissionFlowSystem(
            this,
            null,
            this.lootDropSystem,
            this.runUpgradeSystem,
            () => this.missionConfig,
            () => ({
                runKills: this.runKills,
                runDamageTaken: this.runDamageTaken,
                runDamageDealt: this.runDamageDealt,
                missionStartAt: this.missionStartAt
            }),
            {
                onWaveCompleted: (isLastWave) => this.onWaveCompleted(isLastWave),
                onVictory: () => this.onVictoryInternal()
            }
        );

        this.setupMissionRuntimeBridge();

        this.missionEvents?.on('ability_input_down', (slot) => this.playerInputSystem.onAbilityKeyDown(slot));
        this.missionEvents?.on('ability_input_up', (slot) => this.playerInputSystem.onAbilityKeyUp(slot));

        this.missionEvents?.on('abilities_initialized', (data) => {
            this.playerInputSystem.setAbilityStats('ability1', data.ability1);
            this.playerInputSystem.setAbilityStats('ability2', data.ability2);
        });

        this.missionEvents?.on('ability_cooldown', (data) => {
            this.playerInputSystem.setAbilityReady(data.slot, data.isReady);
        });

        this.missionEvents?.on('run_upgrade_selected', (upgradeId: string) => {
            if (!this.isMissionActive || !this.runUpgradeSystem) return;

            console.log('[Game] Applying upgrade:', upgradeId);
            this.runUpgradeSystem.applyUpgrade(upgradeId as RunUpgradeId);
            this.syncLootModifiersFromRunUpgrades();

            if (this.missionFlowSystem.waitingForNextWave) {
                this.missionFlowSystem.waitingForNextWave = false;
                this.missionFlowSystem.startIntermissionCountdown();
            }
        });

        this.missionEvents?.on('spawn_companion', (params) => {
            if (!this.hero || this.companion || !this.damageNumber) return;

            this.companion = new CompanionSprite(
                this,
                this.hero.sprite,
                params.companionDamage,
                params.companionAttackSpeed,
                params.companionRange,
                this.damageNumber,
                (enemy) => this.onEnemyKilled(enemy)
            );

            console.log('[Game] Companion spawned:', params);
        });

        this.missionEvents?.on('create_explosion', (data) => {
            if (!this.isMissionActive) return;

            const explosion = this.add.circle(data.x, data.y, data.radius, 0xf97316, 0.4).setDepth(290);
            this.tweens.add({
                targets: explosion,
                alpha: 0,
                scale: 1.3,
                duration: 300,
                onComplete: () => explosion.destroy(),
            });

            for (const enemy of this.enemies) {
                if (!enemy.isAlive) continue;

                const dist = Phaser.Math.Distance.Between(data.x, data.y, enemy.sprite.x, enemy.sprite.y);
                if (dist <= data.radius) {
                    enemy.hp -= data.damage;
                    this.damageNumber?.showExplosion(enemy.sprite.x, enemy.sprite.y - 18, data.damage);
                    enemy.hpText.setText(`${Math.max(0, Math.ceil(enemy.hp))}`);

                    if (enemy.hp <= 0 && enemy.isAlive) {
                        this.onEnemyKilled(enemy);
                    }
                }
            }
        });
    }

    override update(_time: number, delta: number): void {
        this.playerInputSystem?.update(this.hero);

        if (!this.isMissionActive || !this.missionConfig || !this.hero || !this.missionFlowSystem?.waveManager) return;

        this.playerInputSystem?.updateHeroMovement(this.hero);
        this.hero.tickAttackCooldown(delta);

        this.weaponProjectileSystem?.update(delta, this.arenaBounds);

        this.combatSystem?.updateHeroAttack(this.hero, this.enemies);
        this.updateEnemies(delta);
        this.lootDropSystem?.update(this.hero);

        if (this.companion) {
            this.companion.update(delta, this.enemies);
        }

        this.abilitySystem?.update(delta);

        this.missionFlowSystem?.checkWaveCompletion(this.enemies.length, this.enemiesPendingDestroy);
        this.onMissionTick(delta);

        if (this.hero) {
            this.updateActorDepth(this.hero.sprite, 250);
        }
    }

    protected override onMissionStart(config: WaveManagerConfig): void {
        console.log(`[${this.scene.key}] onMissionStart`);

        this.missionFlowSystem?.reset();

        if (!this.arenaBuilder) this.arenaBuilder = new ArenaBuilder(this);
        if (!this.damageNumber) this.damageNumber = new DamageNumber(this);
        if (!this.runUpgradeSystem) this.runUpgradeSystem = new RunUpgradeSystem(this);

        this.runUpgradeSystem.reset();

        const profile = this.getMissionRuntimeProfile(config);
        const ps = config.playerStats;

        this.runKills = 0;
        this.runDamageTaken = 0;
        this.runDamageDealt = 0;
        this.missionStartAt = this.time.now;
        this.enemiesPendingDestroy = 0;
        this.lootDropSystem?.resetRun();
        this.enemySpeedMultiplier = profile.enemySpeedMultiplier;

        const heroStats: HeroStats = ps
            ? {
                maxHp: Math.round(ps.maxHp + profile.heroHpBonus),
                damage: Math.round(ps.damage * profile.heroDamageMultiplier),
                attackCooldownMs: Math.round(500 / ps.attackSpeed),
                moveSpeed: Math.round(ps.moveSpeed),
                attackRange: 240,
                critChance: ps.critChance,
                critMultiplier: ps.critMultiplier,
                coinMultiplier: ps.coinMultiplier,
                coinRadius: Math.round(ps.coinRadius),
            }
            : {
                maxHp: 10 + Math.round(config.difficultyScale * 2) + profile.heroHpBonus,
                damage: Math.floor(18 * profile.heroDamageMultiplier),
                attackCooldownMs: 430,
                moveSpeed: 220,
                attackRange: 240,
                critChance: 5,
                critMultiplier: 2.0,
                coinMultiplier: 1.0,
                coinRadius: 80,
            };

        console.log(
            `[${this.scene.key}] HeroStats:`,
            `HP=${heroStats.maxHp}`,
            `DMG=${heroStats.damage}`,
            `SPD=${heroStats.moveSpeed}`,
            `CD=${heroStats.attackCooldownMs}ms`,
            `CRIT=${heroStats.critChance}%x${heroStats.critMultiplier}`,
            ps ? '(meta applied)' : '(fallback)',
        );

        this.applyPlayfieldBoundsForDevice();

        const spawnX = (this.arenaBounds.minX + this.arenaBounds.maxX) / 2;
        const spawnY = this.arenaBounds.maxY - 70;

        this.hero = new HeroRuntime(
            this, spawnX, spawnY, this.arenaBounds, this.footOffsetY, heroStats,
        );

        this.camera.stopFollow();
        this.camera.setScroll(0, 0);
        this.camera.setBounds(0, 0, 1024, 768);

        this.runUpgradeSystem.setHero(this.hero);
        this.syncLootModifiersFromRunUpgrades();
        this.updateActorDepth(this.hero.sprite, 250);

        this.enemyFactory = new EnemyFactory(this, this.arenaBounds, config.difficultyScale);
        this.enemyGroup = this.physics.add.group();
        this.projectileGroup = this.physics.add.group();

        this.weaponProjectileSystem?.setProjectileGroup(this.projectileGroup);

        this.combatSystem?.setupOverlaps(this.hero, this.enemyGroup, this.projectileGroup, () => this.enemies);

        const waveManager = new WaveManager(this, config, (enemyType: EnemyType) => {
            if (!this.isMissionActive || !this.enemyFactory || !this.enemyGroup) return;

            const enemy = this.enemyFactory.create(enemyType);
            enemy.speed = Math.floor(enemy.speed * this.enemySpeedMultiplier);
            enemy.nextAttackTime = this.time.now + 1200;
            this.ensureEnemySpawnDistance(enemy, 230);

            this.enemies.push(enemy);
            this.enemyGroup!.add(enemy.sprite);

            this.updateActorDepth(enemy.sprite, 220);
            enemy.hpText.setDepth(enemy.sprite.depth + 1);
            this.onEnemySpawned(enemy);
        });

        if (this.missionFlowSystem) {
            this.missionFlowSystem.waveManager = waveManager;
        }

        this.lootDropSystem?.configureForMission(config.chapterId, config.missionId);
        this.arenaBuilder?.buildForMission(config.missionId);

        if (this.weaponProjectileSystem && config.selectedWeaponId) {
            const weaponStats = resolveWeaponStats(
                config.selectedWeaponId,
                config.selectedWeaponUpgradeLevel ?? 0
            );
            this.weaponProjectileSystem.setWeaponStats(weaponStats);
        }

        if (config.abilities) {
            this.abilitySystem?.initialize(config.abilities);
        }

        EventBus.emit('hp_changed', {
            currentHp: this.hero.getHp(),
            maxHp: this.hero.getMaxHp(),
            delta: 0,
            isCritical: false,
        });

        this.onMissionStarted(config);

        this.time.delayedCall(700, () => {
            if (!this.isMissionActive || !this.missionFlowSystem?.waveManager) return;
            this.missionFlowSystem.waveManager.start();
        });
    }

    protected getMissionRuntimeProfile(_config: WaveManagerConfig): MissionRuntimeProfile {
        return {
            title: `Chapter ${this.missionConfig?.chapterId} • Mission ${this.missionConfig?.missionId}`,
            flavorText: '3/4 arena • WASD • autoattack',
            heroHpBonus: 0,
            heroDamageMultiplier: 1,
            enemySpeedMultiplier: 1,
        };
    }

    protected onMissionTick(_delta: number): void { }
    protected onEnemySpawned(_enemy: BaseEnemyRuntime): void { }
    protected onMissionStarted(_config: WaveManagerConfig): void { }
    protected onWaveCompleted(_isLastWave: boolean): void { }

    private syncLootModifiersFromRunUpgrades(): void {
        if (!this.runUpgradeSystem || !this.lootDropSystem || !this.hero) return;

        const state = this.runUpgradeSystem.getState();

        const runCoinRadiusBonus = state.statModifiers['coinRadius']?.flat ?? 0;
        this.lootDropSystem.setRuntimeCoinPickupBonus(runCoinRadiusBonus);

        const runCoinMultiplierBonus = state.statModifiers['coinMultiplier']?.flat ?? 0;
        const runCoinMultiplierPct = state.statModifiers['coinMultiplier']?.percent ?? 0;
        const metaCoinMultiplier = this.hero.getCoinMultiplier();

        const totalCoinMultiplier = (metaCoinMultiplier + runCoinMultiplierBonus)
            * (1 + runCoinMultiplierPct / 100);

        this.lootDropSystem.setCoinMultiplier(totalCoinMultiplier);
    }

    protected emitEnemyProjectile(fromEnemy: BaseEnemyRuntime, speed = 240): void {
        this.combatSystem?.emitEnemyProjectile(fromEnemy, this.hero, this.projectileGroup, speed);
    }

    private updateEnemies(delta: number): void {
        if (!this.hero) return;

        for (const e of this.enemies) {
            e.updateMovementTowards(this.hero.sprite.x, this.hero.sprite.y, delta);
            e.hpText.setPosition(e.sprite.x - 8, e.sprite.y - 28);
            this.updateActorDepth(e.sprite, 220);
            e.hpText.setDepth(e.sprite.depth + 1);
        }
    }

    private onEnemyKilled(enemy: BaseEnemyRuntime): void {
        if (!enemy.isAlive) return;

        enemy.isAlive = false;
        enemy.body.setVelocity(0, 0);
        enemy.body.enable = false;

        this.lootDropSystem?.spawnDropsForEnemy(enemy.type, enemy.sprite.x, enemy.sprite.y);
        this.runKills += 1;
        this.runUpgradeSystem?.onEnemyKilled(enemy);

        this.enemiesPendingDestroy += 1;

        this.tweens.add({
            targets: [enemy.sprite, enemy.hpText],
            alpha: 0,
            y: enemy.sprite.y - 20,
            duration: 250,
            onComplete: () => {
                enemy.destroy();
                this.enemies = this.enemies.filter((e) => e.id !== enemy.id);
                this.enemyGroup?.remove(enemy.sprite);
                this.enemiesPendingDestroy -= 1;
                this.missionFlowSystem?.checkWaveCompletion(this.enemies.length, this.enemiesPendingDestroy);
            },
        });
    }

    private onVictoryInternal(): void {
        if (!this.isMissionActive) return;
        this.isMissionActive = false;
        this.time.delayedCall(300, () => this.cleanupMissionObjects());
    }

    protected emitDefeat(reason: 'hero_death' | 'defense_object_destroyed' = 'hero_death'): void {
        if (!this.missionConfig || !this.isMissionActive) return;
        if (reason === 'hero_death' && this.hero && this.hero.getHp() > 0) return;

        this.isMissionActive = false;
        this.missionFlowSystem?.emitDefeat(reason);
        this.cleanupMissionObjects();
    }

    protected override onMissionAbort(): void {
        console.log(`[${this.scene.key}] Game.onMissionAbort`);
        this.cleanupMissionObjects();
    }

    protected clearAllEnemies(): void {
        for (const e of this.enemies) e.destroy();
        this.enemies = [];
        this.enemyGroup?.clear(true, true);
        this.enemiesPendingDestroy = 0;
    }

    protected spawnEnemyAt(type: EnemyType, x: number, y: number): void {
        if (!this.enemyFactory || !this.enemyGroup) return;

        const e = this.enemyFactory.createAt(type, x, y);
        e.speed = Math.floor(e.speed * this.enemySpeedMultiplier);
        e.nextAttackTime = this.time.now + 1200;

        this.ensureEnemySpawnDistance(e, 230);

        this.enemies.push(e);
        this.enemyGroup.add(e.sprite);

        this.updateActorDepth(e.sprite, 220);
        e.hpText.setDepth(e.sprite.depth + 1);
        this.onEnemySpawned(e);
    }

    protected damageHero(amount: number): void {
        if (!this.hero || amount <= 0) return;

        const before = this.hero.getHp();
        const dead = this.hero.takeDamage(amount);
        this.runDamageTaken += amount;

        this.cameras.main.flash(300, 220, 38, 38, true);
        this.cameras.main.shake(150, 0.005, true);

        const txt = this.add.text(this.hero.sprite.x - 10, this.hero.sprite.y - 38, `-${amount}`, {
            fontFamily: 'Arial',
            fontSize: 14,
            color: '#fecaca',
            stroke: '#7f1d1d',
            strokeThickness: 2,
        }).setDepth(520);

        this.tweens.add({
            targets: txt,
            y: txt.y - 18,
            alpha: 0,
            duration: 320,
            onComplete: () => txt.destroy(),
        });

        EventBus.emit('hp_changed', {
            currentHp: this.hero.getHp(),
            maxHp: this.hero.getMaxHp(),
            delta: this.hero.getHp() - before,
            isCritical: amount >= 3,
        });

        if (dead) this.emitDefeat();
    }

    private ensureEnemySpawnDistance(enemy: BaseEnemyRuntime, minDist: number): void {
        if (!this.hero) return;

        const dx = enemy.sprite.x - this.hero.sprite.x;
        const dy = enemy.sprite.y - this.hero.sprite.y;
        const d = Math.sqrt(dx * dx + dy * dy);

        if (d >= minDist) return;

        const n = Math.max(1, d);
        const tx = Phaser.Math.Clamp(
            this.hero.sprite.x + (dx / n) * minDist,
            this.arenaBounds.minX,
            this.arenaBounds.maxX
        );
        const ty = Phaser.Math.Clamp(
            this.hero.sprite.y + (dy / n) * minDist,
            this.arenaBounds.minY,
            this.arenaBounds.maxY
        );

        enemy.sprite.setPosition(tx, ty);
        if (enemy.body) enemy.body.reset(tx, ty);
        enemy.hpText.setPosition(tx - 8, ty - 28);
    }

    private cleanupMissionObjects(): void {
        console.log(`[${this.scene.key}] cleanupMissionObjects`);

        this.missionFlowSystem?.reset();
        this.enemiesPendingDestroy = 0;

        this.abilitySystem?.initialize({ ability1: null, ability2: null });
        this.playerInputSystem?.reset();

        this.lootDropSystem?.clear();
        this.weaponProjectileSystem?.clear();

        for (const e of [...this.enemies]) {
            if (e.sprite?.active) e.destroy();
        }
        this.enemies = [];

        try {
            if (this.enemyGroup) {
                this.enemyGroup.clear(false, true);
                this.enemyGroup = null;
            }
        } catch (e) {
            console.warn('[Game] enemyGroup cleanup error:', e);
        }

        this.projectileGroup = null;

        if (this.hero?.sprite?.active) {
            this.hero.sprite.destroy();
        }
        this.hero = null;

        if (this.companion) {
            this.companion.destroy();
            this.companion = null;
        }

        this.enemyFactory = null;
        this.runUpgradeSystem?.reset();
        this.arenaBuilder?.destroyCurrentArena();
        
        this.playerInputSystem?.destroy();

        const remainingObjects = [...this.children.list];
        for (const obj of remainingObjects) {
            if (obj && obj !== this.background && obj.active) {
                try {
                    obj.destroy();
                } catch {}
            }
        }

        if (this.background?.active) {
            this.background.destroy();
            this.background = null as any;
        }
    }

    private updateActorDepth(actor: Phaser.GameObjects.Arc, baseDepth: number): void {
        actor.setDepth(baseDepth + Math.round((actor.y - this.arenaBounds.minY) * 0.2));
    }

    private applyPlayfieldBoundsForDevice(): void {
        if (DeviceDetector.isMobileOrTouch) {
            this.arenaBounds = { minX: 130, maxX: 894, minY: 230, maxY: 650 };
        } else {
            this.arenaBounds = { minX: 110, maxX: 914, minY: 200, maxY: 680 };
        }
    }
}