// ─────────────────────────────────────────────────────────────────────────────
// ABILITY MODEL
// Модели данных активных способностей героя, уровней улучшений и реестр.
// Используется в: PlayerService, ShopService, ShopComponent,
//                 AbilitySystem.ts (Phaser), HeroAbility.ts (Phaser),
//                 MissionHudComponent (отображение кулдаунов)
//
// ВАЖНО: AbilityId и AbilitySlot импортируются из player.model — не переопределяем
// ─────────────────────────────────────────────────────────────────────────────

import { AbilityId, AbilitySlot } from './player.model';
import { StatusEffectConfig } from './status-effect.model';

// ─────────────────────────────────────────────────────────────────────────────
// Тип слота способности
// Определяет в какой слот может быть установлена способность
// ability1 — активная (короткий кулдаун 5-8 сек)
// ability2 — ультимативная (длинный кулдаун 20-30 сек)
// Phaser AbilitySystem читает это для правильного назначения кнопок
// ─────────────────────────────────────────────────────────────────────────────
export type AbilitySlotType = 'active' | 'ultimate';

// ─────────────────────────────────────────────────────────────────────────────
// Тип эффекта способности
// AbilitySystem.ts в Phaser создаёт нужный объект в зависимости от этого типа:
// 'projectile'   → создаёт FireballProjectile / IceSpikeProjectile
// 'dash'         → мгновенный рывок героя с уроном по пути
// 'aoe_around'   → взрыв вокруг героя (круговая волна)
// 'shield'       → буфер поглощения урона вокруг героя
// ─────────────────────────────────────────────────────────────────────────────
export type AbilityEffectType =
  | 'projectile'   // Снаряд летящий в направлении прицела
  | 'dash'         // Рывок героя вперёд с уроном
  | 'aoe_around'   // Мгновенный урон вокруг героя по радиусу
  | 'shield';      // Щит поглощающий входящий урон


// ─────────────────────────────────────────────────────────────────────────────
// Характеристики одного уровня улучшения способности
// AbilityData.upgradeLevels[0] — базовый уровень
// ─────────────────────────────────────────────────────────────────────────────
export interface AbilityUpgradeLevel {
  level: number;

  // Урон способности (0 для щита — там нет атакующего урона)
  damage: number;

  // Кулдаун в миллисекундах
  cooldownMs: number;

  // Для 'projectile': скорость снаряда в px/сек
  projectileSpeed?: number;

  // Для 'aoe_around' и взрывов: радиус области урона в px
  aoeRadius?: number;

  // Для 'dash': дистанция рывка в px
  dashDistance?: number;

  // Для 'shield': количество урона которое щит может поглотить
  shieldHp?: number;

  // Для 'shield': время действия щита в мс
  shieldDurationMs?: number;

  // Статус-эффект на этом уровне улучшения
  // Может усиливаться с уровнями: например burn с 10 до 15 урона/сек
  statusEffect: StatusEffectConfig;

  // Стоимость улучшения до этого уровня (0 для базового уровня)
  upgradeCost: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Визуальные данные способности
// Используются в MissionHudComponent, AbilitySystem.ts (Phaser)
// ─────────────────────────────────────────────────────────────────────────────
export interface AbilityVisuals {
  // Ключ иконки для HUD кнопок (в assets/images/abilities/)
  iconKey: string;

  // Ключ спрайта снаряда/эффекта в Phaser (если есть визуальный объект)
  effectSpriteKey?: string;

  // Ключ звука активации (в assets/audio/sfx/)
  activateSfxKey: string;

  // Ключ звука попадания/взрыва (в assets/audio/sfx/)
  impactSfxKey: string;

  // Основной цвет эффекта (hex) для партиклов Phaser
  particleColor: number;

  // Вторичный цвет эффекта (hex) для партиклов Phaser
  particleColorSecondary: number;

  // Масштаб спрайта снаряда/эффекта (1.0 = оригинальный размер)
  effectScale: number;

  // Цвет вспышки на герое при активации (кратковременное свечение)
  heroFlashColor: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// ГЛАВНАЯ МОДЕЛЬ СПОСОБНОСТИ
// Статичные данные — не меняются в игре
// Прогресс улучшений хранится в PlayerData.ownedAbilities (OwnedAbility)
// ─────────────────────────────────────────────────────────────────────────────
export interface AbilityData {
  id: AbilityId;

  // Ключи локализации
  nameKey: string;        // 'ability.fireball.name' → 'Огненный шар'
  descriptionKey: string; // 'ability.fireball.description'

  // Тип слота: в какой слот устанавливается
  // 'active'   → ability1 (Q на ПК, левая кнопка на мобильном)
  // 'ultimate' → ability2 (E на ПК, правая кнопка на мобильном)
  slotType: AbilitySlotType;

  // Тип эффекта — AbilitySystem.ts создаёт соответствующий объект в Phaser
  effectType: AbilityEffectType;

  // Максимальный уровень улучшения
  maxUpgradeLevel: number;

  // Данные по уровням улучшений
  upgradeLevels: AbilityUpgradeLevel[];

  // Стоимость первичной покупки в магазине (0 для стартовых)
  purchaseCost: number;

  // Доступна ли с начала игры без покупки
  isStarterAbility: boolean;

  // В каком слоте находится по умолчанию (для начального экипирования)
  defaultSlot: AbilitySlot;

  // Рекомендуемый уровень героя для покупки
  recommendedPlayerLevel: number;

  // Визуальные данные
  visuals: AbilityVisuals;
}

// ─────────────────────────────────────────────────────────────────────────────
// Вспомогательный тип: текущие данные способности с учётом уровня улучшения
// Возвращается PlayerService.getAbilityStats()
// Передаётся в AbilitySystem.ts через EventBus при старте миссии
// ─────────────────────────────────────────────────────────────────────────────
export interface ResolvedAbilityStats {
  abilityId: AbilityId;
  upgradeLevel: number;
  slotType: AbilitySlotType;
  effectType: AbilityEffectType;
  damage: number;
  cooldownMs: number;
  projectileSpeed: number;  // 0 если не применимо
  aoeRadius: number;        // 0 если не применимо
  dashDistance: number;     // 0 если не применимо
  shieldHp: number;         // 0 если не применимо
  shieldDurationMs: number; // 0 если не применимо
  statusEffect: StatusEffectConfig;
  visuals: AbilityVisuals;
}

// ─────────────────────────────────────────────────────────────────────────────
// РЕЕСТР ВСЕХ СПОСОБНОСТЕЙ ИГРЫ
// PlayerService, ShopService и AbilitySystem.ts обращаются сюда по AbilityId
// ─────────────────────────────────────────────────────────────────────────────
export const ABILITIES_DATA: Record<AbilityId, AbilityData> = {

  // ── Огненный шар — стартовая активная способность (slot: ability1) ─────
  fireball: {
    id:                    'fireball',
    nameKey:               'ability.fireball.name',
    descriptionKey:        'ability.fireball.description',
    slotType:              'active',
    effectType:            'projectile',
    maxUpgradeLevel:       4,
    purchaseCost:          0,
    isStarterAbility:      true,
    defaultSlot:           'ability1',
    recommendedPlayerLevel: 1,
    visuals: {
      iconKey:               'fireball_icon',
      effectSpriteKey:       'fireball',
      activateSfxKey:        'sfx/ability_fireball',
      impactSfxKey:          'sfx/enemy_hit',
      particleColor:         0xFF4400,
      particleColorSecondary: 0xFFAA00,
      effectScale:           1.2,
      heroFlashColor:        0xFF6600,
    },
    upgradeLevels: [
      {
        level:          0,
        damage:         45,
        cooldownMs:     6000,   // 6 сек базовый кулдаун
        projectileSpeed: 380,
        aoeRadius:      70,     // Взрыв при попадании
        upgradeCost:    0,
        statusEffect: {
          type:          'burn',
          durationMs:    2000,  // Горение 2 сек
          damagePerSecond: 8,
        },
      },
      {
        level:          1,
        damage:         58,
        cooldownMs:     5700,
        projectileSpeed: 395,
        aoeRadius:      78,
        upgradeCost:    180,
        statusEffect: {
          type:          'burn',
          durationMs:    2500,
          damagePerSecond: 10,
        },
      },
      {
        level:          2,
        damage:         74,
        cooldownMs:     5400,
        projectileSpeed: 410,
        aoeRadius:      88,
        upgradeCost:    360,
        statusEffect: {
          type:          'burn',
          durationMs:    3000,
          damagePerSecond: 13,
        },
      },
      {
        level:          3,
        damage:         93,
        cooldownMs:     5100,
        projectileSpeed: 425,
        aoeRadius:      100,
        upgradeCost:    620,
        statusEffect: {
          type:          'burn',
          durationMs:    3500,
          damagePerSecond: 16,
        },
      },
      {
        level:          4,
        damage:         116,
        cooldownMs:     4800,   // 4.8 сек на максимальном уровне
        projectileSpeed: 440,
        aoeRadius:      115,
        upgradeCost:    980,
        statusEffect: {
          type:          'burn',
          durationMs:    4000,
          damagePerSecond: 20,
        },
      },
    ],
  },

  // ── Рывок — стартовая ультимативная способность (slot: ability2) ───────
  // Герой мгновенно перемещается вперёд, нанося урон всем врагам по пути
  dash: {
    id:                    'dash',
    nameKey:               'ability.dash.name',
    descriptionKey:        'ability.dash.description',
    slotType:              'ultimate',
    effectType:            'dash',
    maxUpgradeLevel:       4,
    purchaseCost:          0,
    isStarterAbility:      true,
    defaultSlot:           'ability2',
    recommendedPlayerLevel: 1,
    visuals: {
      iconKey:               'dash_icon',
      effectSpriteKey:       undefined,        // Нет отдельного спрайта — эффект на герое
      activateSfxKey:        'sfx/hero_attack',
      impactSfxKey:          'sfx/enemy_hit',
      particleColor:         0x44AAFF,
      particleColorSecondary: 0xAADDFF,
      effectScale:           1.0,
      heroFlashColor:        0x66CCFF,
    },
    upgradeLevels: [
      {
        level:          0,
        damage:         30,          // Урон по врагам на пути рывка
        cooldownMs:     22000,       // 22 сек
        dashDistance:   280,         // px дистанция рывка
        upgradeCost:    0,
        statusEffect: {
          type:          'knockback',
          durationMs:    0,          // Мгновенный
          knockbackForce: 180,       // px отбрасывания врагов
        },
      },
      {
        level:          1,
        damage:         40,
        cooldownMs:     21000,
        dashDistance:   310,
        upgradeCost:    200,
        statusEffect: {
          type:          'knockback',
          durationMs:    0,
          knockbackForce: 210,
        },
      },
      {
        level:          2,
        damage:         52,
        cooldownMs:     20000,
        dashDistance:   340,
        upgradeCost:    400,
        statusEffect: {
          type:          'knockback',
          durationMs:    0,
          knockbackForce: 240,
        },
      },
      {
        level:          3,
        damage:         66,
        cooldownMs:     19000,
        dashDistance:   375,
        upgradeCost:    680,
        statusEffect: {
          type:          'knockback',
          durationMs:    0,
          knockbackForce: 275,
        },
      },
      {
        level:          4,
        damage:         82,
        cooldownMs:     18000,       // 18 сек на максимальном уровне
        dashDistance:   410,
        upgradeCost:    1050,
        statusEffect: {
          type:          'knockback',
          durationMs:    0,
          knockbackForce: 315,
        },
      },
    ],
  },

  // ── Ледяной щит — покупная ультимативная способность (slot: ability2) ──
  // Создаёт щит поглощающий урон. При разрушении — взрыв замораживает врагов
  ice_shield: {
    id:                    'ice_shield',
    nameKey:               'ability.ice_shield.name',
    descriptionKey:        'ability.ice_shield.description',
    slotType:              'ultimate',
    effectType:            'shield',
    maxUpgradeLevel:       4,
    purchaseCost:          700,
    isStarterAbility:      false,
    defaultSlot:           'ability2',
    recommendedPlayerLevel: 4,
    visuals: {
      iconKey:               'ice_shield_icon',
      effectSpriteKey:       undefined,        // Визуал — кольцо вокруг героя в Phaser
      activateSfxKey:        'sfx/ability_iceshield',
      impactSfxKey:          'sfx/enemy_hit',
      particleColor:         0x88DDFF,
      particleColorSecondary: 0xCCF4FF,
      effectScale:           1.0,
      heroFlashColor:        0x44CCFF,
    },
    upgradeLevels: [
      {
        level:          0,
        damage:         0,           // Щит не наносит урон сам по себе
        cooldownMs:     28000,       // 28 сек
        aoeRadius:      130,         // Радиус взрыва заморозки при разрушении щита
        shieldHp:       80,          // Щит поглощает 80 единиц урона
        shieldDurationMs: 8000,      // Щит активен максимум 8 сек
        upgradeCost:    0,
        statusEffect: {
          type:          'freeze',
          durationMs:    2000,       // Заморозка на 2 сек при разрушении
          damagePerSecond: 0,
        },
      },
      {
        level:          1,
        damage:         0,
        cooldownMs:     27000,
        aoeRadius:      145,
        shieldHp:       105,
        shieldDurationMs: 9000,
        upgradeCost:    280,
        statusEffect: {
          type:          'freeze',
          durationMs:    2500,
        },
      },
      {
        level:          2,
        damage:         0,
        cooldownMs:     26000,
        aoeRadius:      162,
        shieldHp:       135,
        shieldDurationMs: 10000,
        upgradeCost:    560,
        statusEffect: {
          type:          'freeze',
          durationMs:    3000,
        },
      },
      {
        level:          3,
        damage:         0,
        cooldownMs:     25000,
        aoeRadius:      182,
        shieldHp:       170,
        shieldDurationMs: 11000,
        upgradeCost:    920,
        statusEffect: {
          type:          'freeze',
          durationMs:    3500,
        },
      },
      {
        level:          4,
        damage:         0,
        cooldownMs:     24000,       // 24 сек на максимальном уровне
        aoeRadius:      205,
        shieldHp:       210,
        shieldDurationMs: 12000,
        upgradeCost:    1400,
        statusEffect: {
          type:          'freeze',
          durationMs:    4000,       // Заморозка на 4 сек на макс уровне
        },
      },
    ],
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Вспомогательные функции
// ─────────────────────────────────────────────────────────────────────────────

// Получить данные уровня улучшения способности
// Используется в PlayerService.getAbilityStats() и ShopComponent
export function getAbilityUpgradeLevel(
  abilityId: AbilityId,
  level: number
): AbilityUpgradeLevel {
  const ability   = ABILITIES_DATA[abilityId];
  const safeLevel = Math.min(level, ability.maxUpgradeLevel);
  return ability.upgradeLevels[safeLevel];
}

// Получить стоимость следующего улучшения способности
// Возвращает null если способность уже на максимальном уровне
export function getAbilityNextUpgradeCost(
  abilityId: AbilityId,
  currentLevel: number
): number | null {
  const ability = ABILITIES_DATA[abilityId];
  if (currentLevel >= ability.maxUpgradeLevel) {
    return null;
  }
  return ability.upgradeLevels[currentLevel + 1].upgradeCost;
}

// Собирает ResolvedAbilityStats из AbilityData и уровня улучшения
// Вызывается в PlayerService и передаётся в Phaser через EventBus
// при старте каждой миссии — AbilitySystem.ts читает это
export function resolveAbilityStats(
  abilityId: AbilityId,
  upgradeLevel: number
): ResolvedAbilityStats {
  const ability   = ABILITIES_DATA[abilityId];
  const levelData = getAbilityUpgradeLevel(abilityId, upgradeLevel);

  return {
    abilityId,
    upgradeLevel,
    slotType:        ability.slotType,
    effectType:      ability.effectType,
    damage:          levelData.damage,
    cooldownMs:      levelData.cooldownMs,
    projectileSpeed: levelData.projectileSpeed  ?? 0,
    aoeRadius:       levelData.aoeRadius         ?? 0,
    dashDistance:    levelData.dashDistance      ?? 0,
    shieldHp:        levelData.shieldHp          ?? 0,
    shieldDurationMs: levelData.shieldDurationMs ?? 0,
    statusEffect:    levelData.statusEffect,
    visuals:         ability.visuals,
  };
}

// Проверяет — владеет ли игрок способностью
// Принимает массив OwnedAbility из PlayerData
export function isAbilityOwned(
  ownedAbilities: Array<{ id: AbilityId }>,
  abilityId: AbilityId
): boolean {
  return ownedAbilities.some(a => a.id === abilityId);
}

// Возвращает все способности доступные для покупки в магазине
// (не стартовые и ещё не купленные игроком)
export function getAbilitiesAvailableForPurchase(
  ownedAbilities: Array<{ id: AbilityId }>
): AbilityData[] {
  return Object.values(ABILITIES_DATA).filter(
    ability =>
      !ability.isStarterAbility &&
      !isAbilityOwned(ownedAbilities, ability.id)
  );
}

// Возвращает все купленные способности указанного типа слота
// Используется в ShopComponent при отображении доступных замен для слота
export function getOwnedAbilitiesBySlot(
  ownedAbilities: Array<{ id: AbilityId; upgradeLevel: number }>,
  slotType: AbilitySlotType
): Array<{ data: AbilityData; upgradeLevel: number; resolvedStats: ResolvedAbilityStats }> {
  return ownedAbilities
    .filter(owned => ABILITIES_DATA[owned.id].slotType === slotType)
    .map(owned => ({
      data:          ABILITIES_DATA[owned.id],
      upgradeLevel:  owned.upgradeLevel,
      resolvedStats: resolveAbilityStats(owned.id, owned.upgradeLevel),
    }));
}

// Возвращает кулдаун способности в секундах (для отображения в HUD)
// MissionHudComponent использует для форматирования таймера кулдауна
export function getCooldownSeconds(
  abilityId: AbilityId,
  upgradeLevel: number
): number {
  const levelData = getAbilityUpgradeLevel(abilityId, upgradeLevel);
  return levelData.cooldownMs / 1000;
}