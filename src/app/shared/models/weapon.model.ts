// ─────────────────────────────────────────────────────────────────────────────
// WEAPON MODEL
// Модели данных оружия, уровней улучшений и реестр всего оружия игры.
// Используется в: PlayerService, ShopService, ShopComponent,
//                 WeaponProjectileSystem.ts (Phaser)
//
// ВАЖНО: WeaponId импортируется из player.model — не переопределяем здесь
// ─────────────────────────────────────────────────────────────────────────────

import { WeaponId } from './player.model';

// ─────────────────────────────────────────────────────────────────────────────
// Тип снаряда для WeaponProjectileSystem в Phaser.
// ─────────────────────────────────────────────────────────────────────────────
export type ProjectileType =
  | 'bullet'     // Пистолет — быстрая одиночная пуля
  | 'magic_orb'  // Посох — медленный магический шар с небольшим AoE
  | 'pellet'     // Двустволка — дробь (два снаряда под углом)
  | 'arrow';     // Лук — очень быстрая стрела, пробивает первого врага

// ─────────────────────────────────────────────────────────────────────────────
// Поведение снаряда при попадании.
// ─────────────────────────────────────────────────────────────────────────────
export type ProjectileImpactBehavior =
  | 'destroy'      // Снаряд уничтожается при первом попадании (пуля, дробь)
  | 'pierce_one'   // Пробивает первого врага, уничтожается при попадании во второго (стрела)
  | 'aoe_small'    // Небольшой взрыв при попадании — урон по области (магический шар)
  | 'bounce';      // Рикошет (для будущих апгрейдов)

// ─────────────────────────────────────────────────────────────────────────────
// Статы одного уровня улучшения оружия
// WeaponData.upgradeLevels[0] — базовый уровень (без улучшений)
// WeaponData.upgradeLevels[1] — первое улучшение, и т.д.
// ─────────────────────────────────────────────────────────────────────────────
export interface WeaponUpgradeLevel {
  level: number;           // Уровень улучшения (0 = базовый)

  // Боевые характеристики на этом уровне
  damage: number;          // Урон одного снаряда
  attackSpeed: number;     // Атак в секунду (количество выстрелов/сек)
  projectileSpeed: number; // Скорость полёта снаряда в px/сек
  range: number;           // Дальность атаки в px (радиус автоприцеливания)

  // Для двустволки: угол разброса между двумя снарядами в градусах
  spreadAngle?: number;

  // Для магического шара: радиус AoE взрыва в px
  aoeRadius?: number;

  // Стоимость улучшения ДО этого уровня (0 для уровня 0 — базового)
  // Пример: upgradeLevels[1].upgradeCost = 200 — стоимость перехода с 0 на 1
  upgradeCost: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Визуальные данные оружия
// Используются в ShopComponent, HUD, Hero спрайтах
// ─────────────────────────────────────────────────────────────────────────────
export interface WeaponVisuals {
  // Ключ иконки для UI (в assets/images/weapons/)
  iconKey: string;

  // Ключ спрайта снаряда для Phaser (в assets/images/projectiles/)
  projectileKey: string;

  // Ключ звука выстрела (в assets/audio/sfx/)
  shootSfxKey: string;

  // Ключ звука попадания (в assets/audio/sfx/)
  hitSfxKey: string;

  // Масштаб снаряда в Phaser (1.0 = оригинальный размер)
  projectileScale: number;

  // Цвет вспышки при выстреле (hex) для партикл-эффекта
  muzzleFlashColor: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// ГЛАВНАЯ МОДЕЛЬ ОРУЖИЯ
// Статичные данные — не меняются в игре
// Прогресс улучшений хранится в PlayerData.ownedWeapons (OwnedWeapon)
// ─────────────────────────────────────────────────────────────────────────────
export interface WeaponData {
  id: WeaponId;

  // Ключи локализации
  nameKey: string;        // 'weapon.pistol.name' → 'Пистолет'
  descriptionKey: string; // 'weapon.pistol.description' → краткое описание

  // Характеристики снаряда
  projectileType: ProjectileType;
  impactBehavior: ProjectileImpactBehavior;

  // Количество снарядов за один выстрел
  // Пистолет: 1, Двустволка: 2
  projectilesPerShot: number;

  // Максимальный уровень улучшения (индекс последнего элемента в upgradeLevels)
  maxUpgradeLevel: number;

  // Статы по уровням улучшений
  // Индекс = уровень улучшения (0 = базовый, maxUpgradeLevel = максимум)
  upgradeLevels: WeaponUpgradeLevel[];

  // Стоимость покупки в магазине (монеты)
  // 0 для стартового оружия (пистолет — всегда в инвентаре)
  purchaseCost: number;

  // Доступно ли оружие с начала игры без покупки
  isStarterWeapon: boolean;

  // Визуальные данные
  visuals: WeaponVisuals;

  // Рекомендуемый уровень героя для покупки
  recommendedPlayerLevel: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Вспомогательный тип: текущие статы оружия с учётом уровня улучшения
// Возвращается PlayerService.getActiveWeaponStats()
// Используется WeaponProjectileSystem в Phaser для актуальных значений.
// ─────────────────────────────────────────────────────────────────────────────
export interface ResolvedWeaponStats {
  weaponId: WeaponId;
  upgradeLevel: number;
  damage: number;
  attackSpeed: number;
  projectileSpeed: number;
  range: number;
  projectilesPerShot: number;
  projectileType: ProjectileType;
  impactBehavior: ProjectileImpactBehavior;
  spreadAngle: number;   // 0 если не применимо
  aoeRadius: number;     // 0 если не применимо
  visuals: WeaponVisuals;
}

// ─────────────────────────────────────────────────────────────────────────────
// РЕЕСТР ВСЕГО ОРУЖИЯ ИГРЫ
// PlayerService, ShopService и HeroWeapon.ts обращаются сюда по WeaponId
// ─────────────────────────────────────────────────────────────────────────────
export const WEAPONS_DATA: Record<WeaponId, WeaponData> = {

  // ── Пистолет — стартовое оружие ────────────────────────────────────────
  pistol: {
    id:                  'pistol',
    nameKey:             'weapon.pistol.name',
    descriptionKey:      'weapon.pistol.description',
    projectileType:      'bullet',
    impactBehavior:      'destroy',
    projectilesPerShot:  1,
    maxUpgradeLevel:     4,
    purchaseCost:        0,
    isStarterWeapon:     true,
    recommendedPlayerLevel: 1,
    visuals: {
      iconKey:           'pistol',
      projectileKey:     'bullet',
      shootSfxKey:       'sfx/hero_attack',
      hitSfxKey:         'sfx/enemy_hit',
      projectileScale:   0.8,
      muzzleFlashColor:  0xFFFF88,
    },
    upgradeLevels: [
      {
        level:          0,
        damage:         12,
        attackSpeed:    2.0,   // 2 выстрела в секунду
        projectileSpeed: 500,
        range:          280,
        upgradeCost:    0,     // Базовый — бесплатно
      },
      {
        level:          1,
        damage:         15,
        attackSpeed:    2.2,
        projectileSpeed: 520,
        range:          290,
        upgradeCost:    150,
      },
      {
        level:          2,
        damage:         19,
        attackSpeed:    2.4,
        projectileSpeed: 540,
        range:          300,
        upgradeCost:    300,
      },
      {
        level:          3,
        damage:         24,
        attackSpeed:    2.6,
        projectileSpeed: 560,
        range:          315,
        upgradeCost:    550,
      },
      {
        level:          4,
        damage:         30,
        attackSpeed:    2.8,
        projectileSpeed: 580,
        range:          330,
        upgradeCost:    900,
      },
    ],
  },

  // ── Посох — медленный но мощный, покупается в магазине ─────────────────
  staff: {
    id:                  'staff',
    nameKey:             'weapon.staff.name',
    descriptionKey:      'weapon.staff.description',
    projectileType:      'magic_orb',
    impactBehavior:      'aoe_small',
    projectilesPerShot:  1,
    maxUpgradeLevel:     4,
    purchaseCost:        400,
    isStarterWeapon:     false,
    recommendedPlayerLevel: 3,
    visuals: {
      iconKey:           'staff',
      projectileKey:     'magic_orb',
      shootSfxKey:       'sfx/ability_fireball',
      hitSfxKey:         'sfx/enemy_hit',
      projectileScale:   1.2,
      muzzleFlashColor:  0x8844FF,
    },
    upgradeLevels: [
      {
        level:          0,
        damage:         35,
        attackSpeed:    0.8,   // Медленный — 0.8 выстрела/сек
        projectileSpeed: 280,
        range:          320,
        aoeRadius:      60,
        upgradeCost:    0,
      },
      {
        level:          1,
        damage:         44,
        attackSpeed:    0.9,
        projectileSpeed: 295,
        range:          330,
        aoeRadius:      65,
        upgradeCost:    200,
      },
      {
        level:          2,
        damage:         55,
        attackSpeed:    1.0,
        projectileSpeed: 310,
        range:          340,
        aoeRadius:      72,
        upgradeCost:    400,
      },
      {
        level:          3,
        damage:         68,
        attackSpeed:    1.1,
        projectileSpeed: 325,
        range:          355,
        aoeRadius:      80,
        upgradeCost:    700,
      },
      {
        level:          4,
        damage:         85,
        attackSpeed:    1.2,
        projectileSpeed: 340,
        range:          370,
        aoeRadius:      90,
        upgradeCost:    1100,
      },
    ],
  },

  // ── Двустволка — два снаряда под углом ─────────────────────────────────
  shotgun: {
    id:                  'shotgun',
    nameKey:             'weapon.shotgun.name',
    descriptionKey:      'weapon.shotgun.description',
    projectileType:      'pellet',
    impactBehavior:      'destroy',
    projectilesPerShot:  2,       // Всегда 2 снаряда за выстрел
    maxUpgradeLevel:     4,
    purchaseCost:        600,
    isStarterWeapon:     false,
    recommendedPlayerLevel: 5,
    visuals: {
      iconKey:           'shotgun',
      projectileKey:     'bullet',  // Тот же спрайт что и пуля, но меньше
      shootSfxKey:       'sfx/hero_attack',
      hitSfxKey:         'sfx/enemy_hit',
      projectileScale:   0.6,
      muzzleFlashColor:  0xFFAA44,
    },
    upgradeLevels: [
      {
        level:          0,
        damage:         18,        // Урон каждого снаряда (итого 36 если оба попадают)
        attackSpeed:    1.2,
        projectileSpeed: 420,
        range:          250,
        spreadAngle:    20,        // Угол между двумя снарядами в градусах
        upgradeCost:    0,
      },
      {
        level:          1,
        damage:         22,
        attackSpeed:    1.3,
        projectileSpeed: 435,
        range:          260,
        spreadAngle:    18,        // Угол немного уменьшается — точнее
        upgradeCost:    250,
      },
      {
        level:          2,
        damage:         27,
        attackSpeed:    1.4,
        projectileSpeed: 450,
        range:          270,
        spreadAngle:    16,
        upgradeCost:    480,
      },
      {
        level:          3,
        damage:         33,
        attackSpeed:    1.5,
        projectileSpeed: 465,
        range:          280,
        spreadAngle:    14,
        upgradeCost:    800,
      },
      {
        level:          4,
        damage:         40,
        attackSpeed:    1.6,
        projectileSpeed: 480,
        range:          290,
        spreadAngle:    12,
        upgradeCost:    1250,
      },
    ],
  },

  // ── Лук — быстрый, пробивает первого врага ─────────────────────────────
  bow: {
    id:                  'bow',
    nameKey:             'weapon.bow.name',
    descriptionKey:      'weapon.bow.description',
    projectileType:      'arrow',
    impactBehavior:      'pierce_one',
    projectilesPerShot:  1,
    maxUpgradeLevel:     4,
    purchaseCost:        500,
    isStarterWeapon:     false,
    recommendedPlayerLevel: 4,
    visuals: {
      iconKey:           'bow',
      projectileKey:     'arrow',
      shootSfxKey:       'sfx/hero_attack',
      hitSfxKey:         'sfx/enemy_hit',
      projectileScale:   1.0,
      muzzleFlashColor:  0x44FF88,
    },
    upgradeLevels: [
      {
        level:          0,
        damage:         20,
        attackSpeed:    1.5,
        projectileSpeed: 700,      // Очень быстрый снаряд
        range:          350,       // Большая дальность прицеливания
        upgradeCost:    0,
      },
      {
        level:          1,
        damage:         25,
        attackSpeed:    1.7,
        projectileSpeed: 730,
        range:          365,
        upgradeCost:    220,
      },
      {
        level:          2,
        damage:         31,
        attackSpeed:    1.9,
        projectileSpeed: 760,
        range:          380,
        upgradeCost:    430,
      },
      {
        level:          3,
        damage:         38,
        attackSpeed:    2.1,
        projectileSpeed: 790,
        range:          400,
        upgradeCost:    720,
      },
      {
        level:          4,
        damage:         47,
        attackSpeed:    2.3,
        projectileSpeed: 820,
        range:          420,
        upgradeCost:    1150,
      },
    ],
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Вспомогательные функции
// ─────────────────────────────────────────────────────────────────────────────

// Получить данные уровня улучшения оружия по id и уровню
// Используется в PlayerService.getActiveWeaponStats()
// и в ShopComponent для отображения текущих/следующих статов
export function getWeaponUpgradeLevel(
  weaponId: WeaponId,
  level: number
): WeaponUpgradeLevel {
  const weapon = WEAPONS_DATA[weaponId];
  // Защита от выхода за пределы массива
  const safeLevel = Math.min(level, weapon.maxUpgradeLevel);
  return weapon.upgradeLevels[safeLevel];
}

// Получить стоимость следующего улучшения оружия
// Возвращает null если оружие уже на максимальном уровне
export function getWeaponNextUpgradeCost(
  weaponId: WeaponId,
  currentLevel: number
): number | null {
  const weapon = WEAPONS_DATA[weaponId];
  if (currentLevel >= weapon.maxUpgradeLevel) {
    return null; // Максимальный уровень достигнут
  }
  return weapon.upgradeLevels[currentLevel + 1].upgradeCost;
}

// Собирает ResolvedWeaponStats из WeaponData и уровня улучшения
// Вызывается в PlayerService и передаётся в Phaser через EventBus
export function resolveWeaponStats(
  weaponId: WeaponId,
  upgradeLevel: number
): ResolvedWeaponStats {
  const weapon    = WEAPONS_DATA[weaponId];
  const levelData = getWeaponUpgradeLevel(weaponId, upgradeLevel);

  return {
    weaponId,
    upgradeLevel,
    damage:             levelData.damage,
    attackSpeed:        levelData.attackSpeed,
    projectileSpeed:    levelData.projectileSpeed,
    range:              levelData.range,
    projectilesPerShot: weapon.projectilesPerShot,
    projectileType:     weapon.projectileType,
    impactBehavior:     weapon.impactBehavior,
    spreadAngle:        levelData.spreadAngle   ?? 0,
    aoeRadius:          levelData.aoeRadius     ?? 0,
    visuals:            weapon.visuals,
  };
}

// Проверяет — владеет ли игрок оружием
// Принимает массив OwnedWeapon из PlayerData
export function isWeaponOwned(
  ownedWeapons: Array<{ id: WeaponId }>,
  weaponId: WeaponId
): boolean {
  return ownedWeapons.some(w => w.id === weaponId);
}

// Возвращает все оружия доступные для покупки в магазине
// (не стартовые и ещё не купленные игроком)
export function getWeaponsAvailableForPurchase(
  ownedWeapons: Array<{ id: WeaponId }>
): WeaponData[] {
  return Object.values(WEAPONS_DATA).filter(
    weapon =>
      !weapon.isStarterWeapon &&
      !isWeaponOwned(ownedWeapons, weapon.id)
  );
}

// Возвращает все купленные оружия с их текущими данными и уровнями
// Используется в ShopComponent для отображения раздела "Мои оружия"
export function getOwnedWeaponsData(
  ownedWeapons: Array<{ id: WeaponId; upgradeLevel: number }>
): Array<{ data: WeaponData; upgradeLevel: number; resolvedStats: ResolvedWeaponStats }> {
  return ownedWeapons.map(owned => ({
    data:          WEAPONS_DATA[owned.id],
    upgradeLevel:  owned.upgradeLevel,
    resolvedStats: resolveWeaponStats(owned.id, owned.upgradeLevel),
  }));
}