// ─────────────────────────────────────────────────────────────────────────────
// ANCIENT GUARDIAN
// Phaser класс финального босса Главы 1 — Древний Страж.
// НЕ является Angular сервисом — создаётся в Mission6BossScene.

// StateMachine фаз:
// PHASE_1 (100% HP): стоит, корни из земли + семена-снаряды
// PHASE_2 (≤50% HP): начинает двигаться, шипы-зоны на арене
// PHASE_3 (≤20% HP): берсерк, призывает 2x CorruptedGuardian
//
// Взаимодействует с:
//   Mission6BossScene — создаёт и обновляет
//   EventBus          — эмитит boss_phase_changed, mission_victory
//   RunUpgradeSystem  — через EnemyKilledEvent при смерти призывников
//   CollisionManager  — регистрирует хитбокс для снарядов героя
// ─────────────────────────────────────────────────────────────────────────────
import Phaser from 'phaser';
import { EventBus } from '../../../EventBus';

import {
  EnemyType,
  BossPhaseConfig,
  BossData,
  getBossData,
  calculateDamageAfterDefense,
  getAttackConfig,
  isAttackAvailableInPhase,
} from '../../../../app/shared/models/enemy.model';

import {
  BossPhaseChangedEvent,
} from '../../../../app/shared/models/wave.model';

// ─────────────────────────────────────────────────────────────────────────────
// Тип фазы для внутренней StateMachine
// ─────────────────────────────────────────────────────────────────────────────
type BossPhaseNumber = 1 | 2 | 3;

export class AncientGuardian extends Phaser.GameObjects.Sprite {

  // Данные из реестра enemy.model
  private readonly bossData: BossData;

  // ── Состояние здоровья ───────────────────────────────────────────────────
  private currentHp:    number;
  private readonly maxHp: number;
  private isDead:       boolean = false;
  private isInvulnerable: boolean = false; // Во время фазовых переходов

  // ── StateMachine фаз ─────────────────────────────────────────────────────
  private currentPhaseNumber: BossPhaseNumber = 1;
  private currentPhase:       BossPhaseConfig;
  private isTransitioning:    boolean = false;

  // ── Кулдауны атак ────────────────────────────────────────────────────────
  // Словарь: attackId → время следующей атаки (мс, Phaser time)
  private attackCooldowns: Record<string, number> = {};

  // ── Дополнительно для фазы 2+ ────────────────────────────────────────────
  // Скорость движения (0 в фазе 1, >0 в фазах 2-3)
  private currentMoveSpeed: number = 0;

  // Ссылка на героя для преследования
  private heroRef: Phaser.GameObjects.Sprite | null = null;

  // ── Флаг применения благословения ────────────────────────────────────────
  // Mission6BossScene передаёт через applyBlessing()
  // Снижает HP босса на 15% в начале боя (эффект благословения из M5)
  private blessingApplied: boolean = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
  ) {
    const data = getBossData('ancient_guardian');

    super(scene, x, y, data.visuals.atlasKey, data.visuals.idleAnimKey);

    this.bossData = data;
    this.maxHp    = data.baseHp;
    this.currentHp = data.baseHp;

    // Начальная фаза
    this.currentPhase = this.bossData.phases[0];

    // Настраиваем Phaser объект
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setScale(data.visuals.scale);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(data.visuals.hitboxSize[0], data.visuals.hitboxSize[1]);
    body.setImmovable(false); // Фаза 1 — стоит, но не immovable (иначе нельзя двигать в ф.2)
    body.setVelocity(0, 0);

    // Анимация появления + неуязвимость
    this.setInvulnerable(data.spawnInvulnerabilityMs);

    // Уведомляем HUD о появлении босса
    this.emitPhaseChanged();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // UPDATE — вызывается каждый кадр из Mission6BossScene.update()
  // ─────────────────────────────────────────────────────────────────────────
  override update(time: number, delta: number): void {
    if (this.isDead || this.isTransitioning) return;

    // Движение (только фазы 2 и 3)
    if (this.currentMoveSpeed > 0 && this.heroRef) {
      this.moveTowardsHero();
    }

    // Выбор и применение атаки
    this.tryAttack(time);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ПОЛУЧЕНИЕ УРОНА
  // CollisionManager.ts вызывает при попадании снаряда героя
  // ─────────────────────────────────────────────────────────────────────────
  takeDamage(incomingDamage: number, isCritical: boolean = false): void {
    if (this.isDead || this.isInvulnerable) return;

    const actualDamage = calculateDamageAfterDefense(
      incomingDamage,
      this.bossData.defense,
    );

    this.currentHp = Math.max(0, this.currentHp - actualDamage);

    // Визуальная реакция на урон
    this.scene.tweens.add({
      targets:  this,
      alpha:    0.5,
      duration: 80,
      yoyo:     true,
      onComplete: () => this.setTint(this.bossData.visuals.hurtFlashColor),
    });
    this.scene.time.delayedCall(160, () => this.clearTint());

    // Обновляем HP Bar через EventBus
    const hpPercent = (this.currentHp / this.maxHp) * 100;
    EventBus.emit('boss_hp_changed', {
      currentHp: this.currentHp,
      maxHp:     this.maxHp,
      hpPercent,
    });

    // Проверяем переход в новую фазу
    this.checkPhaseTransition(hpPercent);

    // Проверяем смерть
    if (this.currentHp <= 0) {
      this.die();
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ОПРЕДЕЛЕНИЕ ФАЗЫ ПО % HP
  // ─────────────────────────────────────────────────────────────────────────
  private getPhaseByHpPercent(hpPercent: number): BossPhaseConfig {
    // Сортируем фазы по убыванию порога
    const sortedPhases = [...this.bossData.phases].sort(
      (a, b) => b.hpThresholdPercent - a.hpThresholdPercent,
    );

    // Ищем последнюю фазу порог которой >= hpPercent
    // Пример: HP=45% → Фаза1(100%)✅ Фаза2(50%)✅ Фаза3(20%)❌ → активна Фаза2
    let activePhase = sortedPhases[sortedPhases.length - 1];
    for (const phase of sortedPhases) {
      if (hpPercent <= phase.hpThresholdPercent) {
        activePhase = phase;
      }
    }

    return activePhase;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ПРОВЕРКА И ВЫПОЛНЕНИЕ ПЕРЕХОДА ФАЗЫ
  // ─────────────────────────────────────────────────────────────────────────
  private checkPhaseTransition(hpPercent: number): void {
    const targetPhase = this.getPhaseByHpPercent(hpPercent);

    // Если фаза не изменилась — ничего не делаем
    if (targetPhase.phase === this.currentPhaseNumber) return;

    // Фазы могут только нарастать (1→2→3), не убывать
    if (targetPhase.phase <= this.currentPhaseNumber) return;

    this.transitionToPhase(targetPhase);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ПЕРЕХОД В НОВУЮ ФАЗУ
  // ─────────────────────────────────────────────────────────────────────────
  private transitionToPhase(newPhase: BossPhaseConfig): void {
    this.isTransitioning    = true;
    this.currentPhaseNumber = newPhase.phase as BossPhaseNumber;
    this.currentPhase       = newPhase;

    // Неуязвимость на время анимации перехода
    this.setInvulnerable(newPhase.phaseTransitionDurationMs);

    // Играем анимацию перехода
    this.play(newPhase.phaseTransitionAnimKey);

    // Обновляем скорость движения
    this.currentMoveSpeed = this.bossData.moveSpeed === 0
      ? 100 * newPhase.moveSpeedMultiplier // Базовая скорость 100 для движущихся фаз
      : this.bossData.moveSpeed * newPhase.moveSpeedMultiplier;

    // Создаём опасные зоны если есть в этой фазе
    if (newPhase.hazardZones) {
      EventBus.emit('create_hazard_zones', newPhase.hazardZones);
    }

    // Призываем врагов при входе в фазу
    if (newPhase.summonOnPhaseStart) {
      for (const summon of newPhase.summonOnPhaseStart) {
        EventBus.emit('boss_summon_enemies', {
          enemyType: summon.enemyType,
          count:     summon.count,
        });
      }
    }

    // Эмитим событие для HUD и диалогов
    this.emitPhaseChanged();

    // Запускаем диалог фазы
    EventBus.emit('dialog_trigger', newPhase.phaseDialogTrigger);

    // Завершаем переход после анимации
    this.scene.time.delayedCall(
      newPhase.phaseTransitionDurationMs,
      () => { this.isTransitioning = false; },
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ДВИЖЕНИЕ К ГЕРОЮ (Фазы 2 и 3)
  // ─────────────────────────────────────────────────────────────────────────
  private moveTowardsHero(): void {
    if (!this.heroRef || !this.body) return;

    const body = this.body as Phaser.Physics.Arcade.Body;
    const dx   = this.heroRef.x - this.x;
    const dy   = this.heroRef.y - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist > 0) {
      body.setVelocity(
        (dx / dist) * this.currentMoveSpeed,
        (dy / dist) * this.currentMoveSpeed,
      );
    }

    // Отражаем спрайт по горизонтали в зависимости от направления
    this.setFlipX(dx < 0);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ВЫБОР И ПРИМЕНЕНИЕ АТАКИ
  // ─────────────────────────────────────────────────────────────────────────
  private tryAttack(currentTime: number): void {
    for (const attackId of this.currentPhase.availableAttackIds) {
      // Проверяем кулдаун
      const nextAvailable = this.attackCooldowns[attackId] ?? 0;
      if (currentTime < nextAvailable) continue;

      const attackConfig = getAttackConfig(this.bossData, attackId);
      if (!attackConfig) continue;

      // Применяем модификатор кулдауна фазы
      const adjustedCooldown =
        attackConfig.cooldownMs * this.currentPhase.cooldownMultiplier;

      // Устанавливаем кулдаун
      this.attackCooldowns[attackId] = currentTime + adjustedCooldown;

      // Применяем модификатор урона фазы
      const adjustedDamage =
        attackConfig.damage * this.currentPhase.damageMultiplier;

      // Эмитим атаку — Mission6BossScene обрабатывает создание снарядов и AoE
      EventBus.emit('boss_attack', {
        attackId,
        attackType:    attackConfig.type,
        damage:        Math.floor(adjustedDamage),
        bossX:         this.x,
        bossY:         this.y,
        config:        attackConfig,
        statusEffect:  attackConfig.statusEffect,
      });

      // Стоим во время анимации если нужно
      if (attackConfig.stopsMovement) {
        const body = this.body as Phaser.Physics.Arcade.Body;
        body.setVelocity(0, 0);
        this.play(attackConfig.attackAnimKey);

        this.scene.time.delayedCall(
          attackConfig.attackDurationMs,
          () => { /* движение возобновляется автоматически в update() */ },
        );
      }

      // Для простоты: выполняем одну атаку за тик (первую готовую)
      break;
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ПРИМЕНЕНИЕ БЛАГОСЛОВЕНИЯ (из Миссии 5)
  // Mission6BossScene вызывает если PlayerData.blessingActive === true
  // ─────────────────────────────────────────────────────────────────────────
  applyBlessing(): void {
    if (this.blessingApplied) return;
    this.blessingApplied = true;

    // Благословение снижает начальное HP босса на 15%
    const blessingDamage = Math.floor(this.maxHp * 0.15);
    this.currentHp = Math.max(1, this.currentHp - blessingDamage);

    EventBus.emit('boss_hp_changed', {
      currentHp: this.currentHp,
      maxHp:     this.maxHp,
      hpPercent: (this.currentHp / this.maxHp) * 100,
    });

    // Визуальный эффект благословения на боссе
    this.scene.tweens.add({
      targets:  this,
      alpha:    0.3,
      duration: 500,
      yoyo:     true,
      repeat:   2,
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // СМЕРТЬ БОССА
  // ─────────────────────────────────────────────────────────────────────────
  private die(): void {
    if (this.isDead) return;
    this.isDead = true;

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    body.enable = false;

    // Финальная анимация смерти
    this.play(this.bossData.bossDeathAnimKey);

    // Ждём окончания анимации перед отправкой победы
    this.scene.time.delayedCall(
      this.bossData.bossDeathDurationMs,
      () => {
        // Спавним осколок Сердца Мира
        EventBus.emit('boss_defeated', {
          bossType: 'ancient_guardian' as EnemyType,
          x:        this.x,
          y:        this.y,
          drop:     this.bossData.drop,
        });
        this.destroy();
      },
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ВСПОМОГАТЕЛЬНЫЕ МЕТОДЫ
  // ─────────────────────────────────────────────────────────────────────────

  private setInvulnerable(durationMs: number): void {
    this.isInvulnerable = true;
    this.scene.time.delayedCall(
      durationMs,
      () => { this.isInvulnerable = false; },
    );
  }

  private emitPhaseChanged(): void {
    const hpPercent = (this.currentHp / this.maxHp) * 100;
    const event: BossPhaseChangedEvent = {
      bossType:      'ancient_guardian',
      newPhase:      this.currentPhaseNumber,
      hpPercent,
      dialogTrigger: this.currentPhase.phaseDialogTrigger,
    };
    EventBus.emit('boss_phase_changed', event);
  }

  // Устанавливает ссылку на героя — Mission6BossScene вызывает после создания
  setHeroRef(hero: Phaser.GameObjects.Sprite): void {
    this.heroRef = hero;
  }

  // Геттеры для Mission6BossScene
  getCurrentHp():    number           { return this.currentHp; }
  getMaxHp():        number           { return this.maxHp; }
  getHpPercent():    number           { return (this.currentHp / this.maxHp) * 100; }
  getCurrentPhase(): BossPhaseNumber  { return this.currentPhaseNumber; }
  isDefeated():      boolean          { return this.isDead; }
}