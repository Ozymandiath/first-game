// ─────────────────────────────────────────────────────────────────────────────
// RUN UPGRADE MODEL
// Модели временных усилений внутри миссии (выбор из 3 карточек между волнами).
// Усиления действуют ТОЛЬКО в текущей миссии и сбрасываются по завершении.
//
// Архитектура:
// 1. WaveManager.ts завершает волну → EventBus.emit('wave_complete')
// 2. RunUpgradePickerComponent получает 3 случайных усиления из пула
//    (взвешенная случайность по редкости)
// 3. Игрок выбирает → EventBus.emit('run_upgrade_selected', RunUpgradeId)
// 4. RunUpgradeSystem.ts применяет эффект к Hero и обновляет RunUpgradeState
// 5. RunUpgradeState передаётся в Hero.ts/HeroWeapon.ts/AbilitySystem.ts
//    как мультипликаторы поверх базовых статов
//
// Используется в: RunUpgradeSystem.ts (Phaser), RunUpgradePickerComponent,
//                 WaveManager.ts, MissionHudComponent (отображение активных)
// ─────────────────────────────────────────────────────────────────────────────

import { PlayerStatKey } from './upgrade.model';

// ─────────────────────────────────────────────────────────────────────────────
// Идентификаторы всех временных усилений
// Строгий тип — при добавлении нового усиления добавляем сюда и в RUN_UPGRADES
// ─────────────────────────────────────────────────────────────────────────────
export type RunUpgradeId =
  // ── Stat-усиления (меняют характеристики героя) ──
  | 'run_damage_boost'         // +15% к урону базовой атаки
  | 'run_attack_speed_boost'   // +10% к скорости атаки
  | 'run_max_hp_boost'         // +1 к максимальному HP (и восстанавливает 1 HP)
  | 'run_move_speed_boost'     // +12% к скорости движения
  | 'run_coin_radius_boost'    // Увеличенный радиус подбора монет (+40px)
  | 'run_crit_chance_boost'    // +8% к шансу крит. удара (в рамках кап 30%)
  // ── Special-усиления (добавляют игровые механики) ──
  | 'run_double_shot'          // Дополнительный снаряд (+1 пуля за выстрел)
  | 'run_explosive_bullets'    // Взрывные пули (AoE при убийстве врага)
  | 'run_vampirism'            // Вампиризм (+1 HP при каждом убийстве)
  | 'run_companion';           // Дух-помощник (атакует ближайших врагов)

// ─────────────────────────────────────────────────────────────────────────────
// Редкость усиления — влияет на вес при случайном выборе
// common чаще всего, epic — редко
// ─────────────────────────────────────────────────────────────────────────────
export type RunUpgradeRarity =
  | 'common'   // Часто встречается (вес: 60)
  | 'rare'     // Средняя редкость (вес: 30)
  | 'epic';    // Редко (вес: 10)

// ─────────────────────────────────────────────────────────────────────────────
// Веса редкостей для взвешенного случайного выбора
// RunUpgradePickerComponent использует при генерации 3 карточек
// Итого: 60 + 30 + 10 = 100 → читается как процент
// ─────────────────────────────────────────────────────────────────────────────
export const RARITY_WEIGHTS: Record<RunUpgradeRarity, number> = {
  common: 60,
  rare: 30,
  epic: 10,
};

// ─────────────────────────────────────────────────────────────────────────────
// Тип эффекта усиления
// Определяет как RunUpgradeSystem.ts применяет усиление:
// 'stat'    → изменяет PlayerStats через мультипликатор/добавку
// 'special' → активирует отдельную игровую механику в Phaser
// ─────────────────────────────────────────────────────────────────────────────
export type RunUpgradeEffectType = 'stat' | 'special';

// ─────────────────────────────────────────────────────────────────────────────
// Конфигурация stat-эффекта
// RunUpgradeSystem.ts применяет к RunUpgradeState.statModifiers
// ─────────────────────────────────────────────────────────────────────────────
export interface RunUpgradeStatEffect
{
  effectType: 'stat';

  // Какой стат изменяется (ключ из PlayerStats)
  statKey: PlayerStatKey;

  // Тип изменения:
  // 'flat'    → statModifiers[statKey].flat += value
  // 'percent' → statModifiers[statKey].percent += value
  modifierType: 'flat' | 'percent';

  // Значение изменения (flat: абс. число, percent: %)
  value: number;

  // Максимальное количество стеков этого усиления
  // null = без ограничений (стекается бесконечно)
  maxStacks: number | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Тип специальной механики
// RunUpgradeSystem.ts читает это и активирует нужную систему в Phaser сцене
// ─────────────────────────────────────────────────────────────────────────────
export type SpecialMechanicType =
  | 'double_shot'        // +1 снаряд к каждому выстрелу HeroWeapon
  | 'explosive_bullets'  // При убийстве: AoE взрыв радиусом aoeRadius, урон aoeDamage
  | 'vampirism'          // При убийстве: восстановить healAmount HP герою
  | 'companion';         // Создать CompanionSprite атакующий ближайших врагов

// ─────────────────────────────────────────────────────────────────────────────
// Конфигурация special-эффекта
// RunUpgradeSystem.ts активирует соответствующую механику в Phaser
// ─────────────────────────────────────────────────────────────────────────────
export interface RunUpgradeSpecialEffect
{
  effectType: 'special';

  // Тип механики которую нужно активировать
  mechanicType: SpecialMechanicType;

  // Параметры механики (зависят от mechanicType)
  // double_shot: { extraProjectiles: number }
  // explosive_bullets: { aoeRadius: number, aoeDamage: number }
  // vampirism: { healAmount: number }
  // companion: { companionDamage: number, companionAttackSpeed: number }
  params: RunUpgradeSpecialParams;

  // Стекается ли механика при повторном выборе
  // double_shot: true (каждый выбор +1 снаряд)
  // vampirism: true (+1 HP за убийство каждый стек)
  // companion: false (второй дух не добавляется в MVP)
  stackable: boolean;

  // Максимальное количество стеков (null = без ограничений)
  maxStacks: number | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Параметры специальных механик — дискриминированное объединение
// ─────────────────────────────────────────────────────────────────────────────
export type RunUpgradeSpecialParams =
  | DoubleShotParams
  | ExplosiveBulletsParams
  | VampirismParams
  | CompanionParams;

export interface DoubleShotParams
{
  mechanicType: 'double_shot';
  extraProjectiles: number;  // Дополнительных снарядов за выстрел (обычно 1)
}

export interface ExplosiveBulletsParams
{
  mechanicType: 'explosive_bullets';
  aoeRadius: number;         // Радиус взрыва при убийстве (px)
  aoeDamage: number;         // Урон взрыва (не зависит от урона героя)
  stackAoeIncrease: number; // Прирост радиуса за каждый стек (+10)
  stackDmgIncrease: number; // Прирост урона за каждый стек (+5)
}

export interface VampirismParams
{
  mechanicType: 'vampirism';
  healAmount: number;        // HP восстанавливаемые при каждом убийстве
}

export interface CompanionParams
{
  mechanicType: 'companion';
  companionDamage: number;       // Урон духа-помощника за атаку
  companionAttackSpeed: number;  // Атак в секунду
  companionRange: number;        // Дальность атаки духа (px)
}

// ─────────────────────────────────────────────────────────────────────────────
// ГЛАВНАЯ МОДЕЛЬ ВРЕМЕННОГО УСИЛЕНИЯ
// Статичные данные — не меняются в процессе игры
// ─────────────────────────────────────────────────────────────────────────────
export interface RunUpgradeData
{
  id: RunUpgradeId;

  // Ключи локализации
  nameKey: string;        // 'run_upgrade.damage_boost.name' → 'Ярость'
  descriptionKey: string; // 'run_upgrade.damage_boost.description' → '+15% урона'

  // Ключ иконки в assets/images/ui/run_upgrades/
  iconKey: string;

  // Редкость — влияет на вес и цвет рамки карточки в UI
  rarity: RunUpgradeRarity;

  // Тип и конфигурация эффекта
  effect: RunUpgradeStatEffect | RunUpgradeSpecialEffect;

  // Описание стека для UI: что показывать если уже есть 1+ стеков
  // Пример: 'Стак 2: +30% к урону'
  stackDescriptionKey?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// СОСТОЯНИЕ АКТИВНЫХ УСИЛЕНИЙ В ТЕКУЩЕЙ МИССИИ
// Создаётся в начале миссии, обновляется при каждом выборе усиления
// Хранится в RunUpgradeSystem.ts (Phaser) и передаётся в Hero/HeroWeapon
//
// Это ЕДИНСТВЕННЫЙ источник правды о текущих бонусах миссии
// Phaser применяет эти модификаторы поверх базовых статов из PlayerData
// ─────────────────────────────────────────────────────────────────────────────
export interface RunUpgradeState
{

  // ── Стат-модификаторы ─────────────────────────────────────────────────────
  // Для каждого стата храним накопленные flat и percent бонусы раздельно
  // Hero.ts применяет: finalStat = (baseStat + flat) * (1 + percent/100)
  statModifiers: {
    [K in PlayerStatKey]?: {
      flat: number;     // Суммарный flat бонус от всех stat-усилений
      percent: number;  // Суммарный percent бонус от всех stat-усилений
    };
  };

  // ── Активные специальные механики ────────────────────────────────────────
  // Словарь: mechanicType → параметры с учётом стеков
  activeMechanics: {
    double_shot?: { totalExtraProjectiles: number; stacks: number };
    explosive_bullets?: { aoeRadius: number; aoeDamage: number; stacks: number };
    vampirism?: { totalHealAmount: number; stacks: number };
    companion?: {
      companionDamage: number; companionAttackSpeed: number;
      companionRange: number; stacks: number
    };
  };

  // ── История выборов (для UI отображения активных усилений) ───────────────
  // Массив выбранных усилений в порядке выбора
  // MissionHudComponent показывает иконки последних 5-8 усилений
  selectedUpgrades: Array<{
    upgradeId: RunUpgradeId;
    stackNumber: number;  // Какой по счёту стек (1, 2, 3...)
  }>;

  // ── Счётчик стеков по каждому усилению ───────────────────────────────────
  // stackCounts[upgradeId] → сколько раз выбрано
  stackCounts: Partial<Record<RunUpgradeId, number>>;
}

// ─────────────────────────────────────────────────────────────────────────────
// РЕЕСТР ВСЕХ ВРЕМЕННЫХ УСИЛЕНИЙ
// RunUpgradePickerComponent читает отсюда при генерации случайных карточек
// RunUpgradeSystem.ts читает отсюда при применении выбранного усиления
// ─────────────────────────────────────────────────────────────────────────────
export const RUN_UPGRADES: Record<RunUpgradeId, RunUpgradeData> = {

  // ════════════════════════════════════════════════════════════════════════════
  // STAT УСИЛЕНИЯ
  // ════════════════════════════════════════════════════════════════════════════

  // ── +15% к урону ───────────────────────────────────────────────────────────
  run_damage_boost: {
    id: 'run_damage_boost',
    nameKey: 'run_upgrade.run_damage_boost.name',
    descriptionKey: 'run_upgrade.run_damage_boost.description',
    iconKey: 'run_upgrade_damage',
    rarity: 'common',
    effect: {
      effectType: 'stat',
      statKey: 'damage',
      modifierType: 'percent',
      value: 15,          // +15% за каждый стек
      maxStacks: null,        // Стекается бесконечно
    },
    stackDescriptionKey: 'run_upgrade.run_damage_boost.stack_desc',
  },

  // ── +10% к скорости атаки ─────────────────────────────────────────────────
  run_attack_speed_boost: {
    id: 'run_attack_speed_boost',
    nameKey: 'run_upgrade.run_attack_speed.name',
    descriptionKey: 'run_upgrade.run_attack_speed.description',
    iconKey: 'run_upgrade_attack_speed',
    rarity: 'common',
    effect: {
      effectType: 'stat',
      statKey: 'attackSpeed',
      modifierType: 'percent',
      value: 10,          // +10% за каждый стек
      maxStacks: null,
    },
    stackDescriptionKey: 'run_upgrade.run_attack_speed.stack_desc',
  },

  // ── +1 к максимальному HP ─────────────────────────────────────────────────
  // Flat бонус — каждый выбор добавляет 1 maxHp и восстанавливает 1 HP
  // RunUpgradeSystem также делает EventBus.emit('hp_healed', 1)
  run_max_hp_boost: {
    id: 'run_max_hp_boost',
    nameKey: 'run_upgrade.run_max_hp.name',
    descriptionKey: 'run_upgrade.run_max_hp.description',
    iconKey: 'run_upgrade_hp',
    rarity: 'common',
    effect: {
      effectType: 'stat',
      statKey: 'maxHp',
      modifierType: 'flat',
      value: 1,           // +1 maxHp за каждый стек
      maxStacks: null,
    },
    stackDescriptionKey: 'run_upgrade.run_max_hp.stack_desc',
  },

  // ── +12% к скорости движения ──────────────────────────────────────────────
  run_move_speed_boost: {
    id: 'run_move_speed_boost',
    nameKey: 'run_upgrade.run_move_speed.name',
    descriptionKey: 'run_upgrade.run_move_speed.description',
    iconKey: 'run_upgrade_speed',
    rarity: 'common',
    effect: {
      effectType: 'stat',
      statKey: 'moveSpeed',
      modifierType: 'percent',
      value: 12,          // +12% за каждый стек
      maxStacks: null,
    },
    stackDescriptionKey: 'run_upgrade.run_move_speed.stack_desc',
  },

  // ── Увеличенный радиус подбора монет ─────────────────────────────────────
  run_coin_radius_boost: {
    id: 'run_coin_radius_boost',
    nameKey: 'run_upgrade.run_coin_radius.name',
    descriptionKey: 'run_upgrade.run_coin_radius.description',
    iconKey: 'run_upgrade_coin',
    rarity: 'common',
    effect: {
      effectType: 'stat',
      statKey: 'coinRadius',
      modifierType: 'flat',
      value: 40,          // +40px за каждый стек
      maxStacks: 5,           // Кап: 5 стеков (+200px итого)
    },
    stackDescriptionKey: 'run_upgrade.run_coin_radius.stack_desc',
  },

  // ── +8% к шансу критического удара ────────────────────────────────────────
  // Ограничен общим капом critChance = 30% (из player.model)
  // RunUpgradeSystem применяет, но Hero.ts читает финал с капом
  run_crit_chance_boost: {
    id: 'run_crit_chance_boost',
    nameKey: 'run_upgrade.run_crit_chance.name',
    descriptionKey: 'run_upgrade.run_crit_chance.description',
    iconKey: 'run_upgrade_crit',
    rarity: 'rare',
    effect: {
      effectType: 'stat',
      statKey: 'critChance',
      modifierType: 'flat',
      value: 8,           // +8% за каждый стек
      maxStacks: 3,           // Кап: 3 стека (максимум +24%, итого до 30% с учётом базы)
    },
    stackDescriptionKey: 'run_upgrade.run_crit_chance.stack_desc',
  },

  // ════════════════════════════════════════════════════════════════════════════
  // SPECIAL УСИЛЕНИЯ
  // ════════════════════════════════════════════════════════════════════════════

  // ── Дополнительный снаряд ─────────────────────────────────────────────────
  // HeroWeapon.ts добавляет projectilesPerShot += extraProjectiles
  // Стекается — каждый выбор +1 снаряд (до maxStacks)
  run_double_shot: {
    id: 'run_double_shot',
    nameKey: 'run_upgrade.run_double_shot.name',
    descriptionKey: 'run_upgrade.run_double_shot.description',
    iconKey: 'run_upgrade_double_shot',
    rarity: 'rare',
    effect: {
      effectType: 'special',
      mechanicType: 'double_shot',
      params: {
        mechanicType: 'double_shot',
        extraProjectiles: 1,  // +1 снаряд за выбор
      },
      stackable: true,
      maxStacks: 3,           // Максимум 4 снаряда (1 базовый + 3 от стеков)
    },
    stackDescriptionKey: 'run_upgrade.run_double_shot.stack_desc',
  },

  // ── Взрывные пули ─────────────────────────────────────────────────────────
  // При убийстве врага: небольшой AoE взрыв вокруг него
  // RunUpgradeSystem регистрирует обработчик 'enemy_killed' в Phaser
  // НЕ стекается — повторный выбор усиливает: aoeRadius +10, aoeDamage +5
  run_explosive_bullets: {
    id: 'run_explosive_bullets',
    nameKey: 'run_upgrade.run_explosive_bullets.name',
    descriptionKey: 'run_upgrade.run_explosive_bullets.description',
    iconKey: 'run_upgrade_explosive',
    rarity: 'epic',
    effect: {
      effectType: 'special',
      mechanicType: 'explosive_bullets',
      params: {
        mechanicType: 'explosive_bullets',
        aoeRadius: 80,
        aoeDamage: 20,
        stackAoeIncrease: 10,
        stackDmgIncrease: 5,
      },
      stackable: true,      // При повторном выборе: aoeRadius+10, aoeDamage+5
      maxStacks: 3,
    },
    stackDescriptionKey: 'run_upgrade.run_explosive_bullets.stack_desc',
  },

  // ── Вампиризм ─────────────────────────────────────────────────────────────
  // При каждом убийстве восстанавливает HP герою
  // RunUpgradeSystem регистрирует обработчик 'enemy_killed'
  // Hero.ts при получении heal проверяет maxHp (не превышать)
  run_vampirism: {
    id: 'run_vampirism',
    nameKey: 'run_upgrade.run_vampirism.name',
    descriptionKey: 'run_upgrade.run_vampirism.description',
    iconKey: 'run_upgrade_vampirism',
    rarity: 'rare',
    effect: {
      effectType: 'special',
      mechanicType: 'vampirism',
      params: {
        mechanicType: 'vampirism',
        healAmount: 1,    // +1 HP за убийство базово
      },
      stackable: true,      // Каждый стек +1 HP за убийство
      maxStacks: 3,         // Максимум 3 HP за убийство
    },
    stackDescriptionKey: 'run_upgrade.run_vampirism.stack_desc',
  },

  // ── Дух-помощник ─────────────────────────────────────────────────────────
  // Создаёт CompanionSprite который автоматически атакует ближайших врагов
  // RunUpgradeSystem.ts создаёт объект духа в Phaser сцене через
  // EventBus.emit('spawn_companion', CompanionParams)
  // В MVP — только 1 дух (stackable: false)
  run_companion: {
    id: 'run_companion',
    nameKey: 'run_upgrade.run_companion.name',
    descriptionKey: 'run_upgrade.run_companion.description',
    iconKey: 'run_upgrade_companion',
    rarity: 'epic',
    effect: {
      effectType: 'special',
      mechanicType: 'companion',
      params: {
        mechanicType: 'companion',
        companionDamage: 12,   // Урон духа за атаку
        companionAttackSpeed: 1.5,  // Атак в секунду
        companionRange: 200,  // Дальность атаки духа (px)
      },
      stackable: false,       // В MVP только 1 дух (повторный выбор невозможен)
      maxStacks: 1,
    },
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Создаёт начальное (пустое) состояние усилений для новой миссии
// Вызывается в RunUpgradeSystem.ts при старте каждой миссии
// ─────────────────────────────────────────────────────────────────────────────
export function createEmptyRunUpgradeState(): RunUpgradeState
{
  return {
    statModifiers: {},
    activeMechanics: {},
    selectedUpgrades: [],
    stackCounts: {},
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Вычисляет финальные статы героя с учётом RunUpgradeState
// Вызывается в Hero.ts (Phaser) при каждом изменении состояния усилений
//
// Принимает базовые статы (из PlayerData.stats после мета-апгрейдов)
// Возвращает финальные статы с применёнными run-бонусами
// ─────────────────────────────────────────────────────────────────────────────
export function applyRunUpgradeStatsToBase<T>(
  baseStats: T,
  statModifiers: RunUpgradeState['statModifiers'],
): T
{
  const result = { ...baseStats };

  for (const [statKey, modifier] of Object.entries(statModifiers))
  {
    const key = statKey as keyof T;
    if (result[key] === undefined) continue;
    if (!modifier) continue;

    const baseValue = result[key] as number;
    const flatBonus = modifier.flat ?? 0;
    const percentBonus = modifier.percent ?? 0;

    // attackCooldownMs — инвертированный стат:
    // больше attackSpeed → меньше кулдаун
    // Формула: newCooldown = baseCooldown / (1 + percent/100)
    if (statKey === 'attackCooldownMs')
    {
      const speedMultiplier = 1 + percentBonus / 100;
      (result[key] as number) = Math.round(baseValue / speedMultiplier) - flatBonus;
    } else
    {
      // Стандартная формула для всех остальных статов
      (result[key] as number) = (baseValue + flatBonus) * (1 + percentBonus / 100);
    }
  }

  return result;
}

// ─────────────────────────────────────────────────────────────────────────────
// Возвращает описание текущего стека усиления для UI карточки
// Показывается если upgrade уже выбран 1+ раз
// RunUpgradePickerComponent использует для отображения "Стак 2"
// ─────────────────────────────────────────────────────────────────────────────
export function getUpgradeStackInfo(
  state: RunUpgradeState,
  upgradeId: RunUpgradeId
): { hasStacks: boolean; currentStacks: number; maxStacks: number | null }
{
  const upgrade = RUN_UPGRADES[upgradeId];
  const currentStacks = state.stackCounts[upgradeId] ?? 0;
  const maxStacks = upgrade.effect.maxStacks;

  return {
    hasStacks: currentStacks > 0,
    currentStacks,
    maxStacks,
  };
}