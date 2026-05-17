// ─────────────────────────────────────────────────────────────────────────────
// STATUS EFFECT MODEL
// Общие типы статус-эффектов — используются и способностями героя (ability.model)
// и атаками врагов (enemy.model).
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// Тип статус-эффекта
// ─────────────────────────────────────────────────────────────────────────────
export type StatusEffectType =
  | 'none'       // Без дополнительного эффекта
  | 'burn'       // Горение — периодический урон в течение времени
  | 'freeze'     // Заморозка — цель останавливается на время
  | 'slow'       // Замедление — скорость цели снижается на множитель
  | 'knockback'; // Отбрасывание — цель отлетает от источника урона

// ─────────────────────────────────────────────────────────────────────────────
// Конфигурация статус-эффекта
// Используется в:
//   AbilityUpgradeLevel.statusEffect  — эффект способности героя на врагов
//   EnemyAttackConfig.statusEffect    — эффект атаки врага на героя
// ─────────────────────────────────────────────────────────────────────────────
export interface StatusEffectConfig {
  type: StatusEffectType;

  // Длительность эффекта в миллисекундах
  // 0 для мгновенных эффектов (knockback)
  durationMs: number;

  // Для 'burn': урон в секунду от горения
  damagePerSecond?: number;

  // Для 'slow': множитель скорости (0.5 = -50% скорости)
  slowMultiplier?: number;

  // Для 'knockback': сила отбрасывания в px
  knockbackForce?: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Активный статус-эффект на конкретном персонаже в Phaser
// BaseEnemy.ts и Hero.ts хранят массив activeStatusEffects
// AbilitySystem.ts и вражеские атаки создают эти объекты
// ─────────────────────────────────────────────────────────────────────────────
export interface ActiveStatusEffect {
  config: StatusEffectConfig;

  // Время начала эффекта (Phaser time.now в мс)
  startTimeMs: number;

  // Время окончания эффекта (startTimeMs + config.durationMs)
  endTimeMs: number;

  // Источник эффекта (для логики стекания и иммунитета)
  source: 'hero_ability' | 'enemy_attack';

  // Для 'burn': время последнего тика урона
  lastBurnTickMs?: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Проверяет — истёк ли эффект
// BaseEnemy.ts и Hero.ts вызывают в update() для очистки массива
// ─────────────────────────────────────────────────────────────────────────────
export function isStatusEffectExpired(
  effect: ActiveStatusEffect,
  currentTimeMs: number
): boolean {
  if (effect.config.durationMs === 0) return true; // Мгновенный — сразу истёк
  return currentTimeMs >= effect.endTimeMs;
}

// ─────────────────────────────────────────────────────────────────────────────
// Создаёт ActiveStatusEffect из конфига
// BaseEnemy.applyStatusEffect() и Hero.applyStatusEffect() вызывают
// ─────────────────────────────────────────────────────────────────────────────
export function createActiveStatusEffect(
  config: StatusEffectConfig,
  currentTimeMs: number,
  source: ActiveStatusEffect['source']
): ActiveStatusEffect {
  return {
    config,
    startTimeMs: currentTimeMs,
    endTimeMs:   currentTimeMs + config.durationMs,
    source,
    lastBurnTickMs: config.type === 'burn' ? currentTimeMs : undefined,
  };
}