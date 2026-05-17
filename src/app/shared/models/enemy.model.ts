// ─────────────────────────────────────────────────────────────────────────────
// ENEMY MODEL
// Модели данных всех врагов игры, их характеристик, AI-поведения,
// конфигураций атак и боссовых фаз.
//
// Архитектура использования:
// 1. WaveManager.ts читает EnemySpawnConfig.enemyType из WaveConfig
// 2. EnemyFactory.ts получает enemyType → ищет в ENEMIES_DATA → создаёт
//    соответствующий класс (ShadowWolf, ShadowCrow и т.д.)
// 3. BaseEnemy.ts использует EnemyData для инициализации HP, урона, скорости
// 4. AncientGuardian.ts использует BOSS_PHASES_DATA для StateMachine фаз
// 5. CollisionManager.ts использует EnemyAttackConfig для расчёта урона
//
// Используется в: EnemyFactory.ts, BaseEnemy.ts, все классы врагов (Phaser),
//                 WaveManager.ts, CollisionManager.ts, chapter1_enemies.json
// ─────────────────────────────────────────────────────────────────────────────

import { ChapterId } from './chapter.model';
import { StatusEffectConfig } from './status-effect.model';

// ─────────────────────────────────────────────────────────────────────────────
// Идентификаторы всех врагов игры
// ВАЖНО: эти строки используются в WaveConfig.enemies[].enemyType
// При добавлении нового врага — добавить сюда и в ENEMIES_DATA
// ─────────────────────────────────────────────────────────────────────────────
export type EnemyType =
  // ── Глава 1: Лес Теней — базовые враги ──
  | 'shadow_wolf'           // Теневой волк — быстрый ближний боец
  | 'shadow_crow'           // Ворон-тень — очень быстрый, летит над препятствиями
  | 'shadow_villager'       // Теневой житель — средний, хаотичный AI
  | 'tree_guardian'         // Дерево-стражник — медленный, дальняя атака
  // ── Глава 1: Элитные версии (Миссия 4 — Ловушка) ──
  | 'shadow_wolf_elite'     // Теневой волк элита — +30% HP, +20% урон
  | 'shadow_villager_elite' // Теневой житель элита — +30% HP, +20% урон
  // ── Глава 1: Мини-босс и босс ──
  | 'corrupted_guardian'    // Искажённый Страж — мини-босс Миссии 3
  | 'ancient_guardian';     // Древний Страж — финальный босс Главы 1

// ─────────────────────────────────────────────────────────────────────────────
// Тип AI-поведения врага
// BaseEnemy.ts выбирает алгоритм движения/атаки на основе этого типа
// ─────────────────────────────────────────────────────────────────────────────
export type EnemyAIBehavior =
  | 'direct_chase'     // Прямое преследование героя по кратчайшему пути
  | 'zigzag_chase'     // Преследование с зигзагообразным движением (sin-волна)
  | 'panic_chase'      // Хаотичное движение: смена направления каждые N сек
  | 'stationary_range' // Стоит на месте, стреляет в сторону героя
  | 'charge_attack'    // Преследование + прыжок-атака при сближении
  | 'boss_phase';      // Управляется StateMachine босса (AncientGuardian)

// ─────────────────────────────────────────────────────────────────────────────
// Тип атаки врага
// ─────────────────────────────────────────────────────────────────────────────
export type EnemyAttackType =
  | 'melee'    // Ближняя: урон при контакте с героем
  | 'ranged'   // Дальняя: создаёт снаряд летящий к герою
  | 'aoe'      // Область: мгновенный урон в радиусе (топот корней)
  | 'charge';  // Рывок: ускоряется и наносит урон при столкновении

// ─────────────────────────────────────────────────────────────────────────────
// Тип снаряда врага (для дальних атак)
// CollisionManager.ts создаёт нужный снаряд в Phaser
// ─────────────────────────────────────────────────────────────────────────────
export type EnemyProjectileType =
  | 'seed'         // Семя-снаряд (TreeGuardian, AncientGuardian фаза 1)
  | 'dark_orb'     // Тёмный шар (CorruptedGuardian)
  | 'root_spike';  // Корневой шип (AncientGuardian фаза 2+)

// ─────────────────────────────────────────────────────────────────────────────
// Конфигурация одной атаки врага
// Враг может иметь несколько атак с разными кулдаунами
// ─────────────────────────────────────────────────────────────────────────────
export interface EnemyAttackConfig {
  // Уникальное имя атаки для идентификации в BaseEnemy
  attackId: string;

  type: EnemyAttackType;

  // Урон этой атаки
  damage: number;

  // Кулдаун между атаками в мс
  cooldownMs: number;

  // Для melee: дистанция при которой начинается атака (px)
  meleeRange?: number;

  // Для ranged: скорость снаряда (px/сек)
  projectileSpeed?: number;

  // Для ranged: тип снаряда
  projectileType?: EnemyProjectileType;

  // Для aoe: радиус области (px)
  aoeRadius?: number;

  // Для charge: дистанция заряда (px) и скорость во время заряда
  chargeDistance?: number;
  chargeSpeed?: number;

  // Статус-эффект накладываемый атакой (null = нет эффекта)
  statusEffect: StatusEffectConfig | null;

  // Ключ звукового эффекта атаки
  attackSfxKey: string;

  // Анимация атаки (ключ для Phaser AnimationManager)
  attackAnimKey: string;

  // Требует ли атака остановки врага на время анимации
  stopsMovement: boolean;

  // Длительность анимации атаки в мс (актуально если stopsMovement: true)
  attackDurationMs: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Конфигурация дропа при смерти врага
// CoinPickup создаётся в EnemyFactory при смерти
// ─────────────────────────────────────────────────────────────────────────────
export interface EnemyDropConfig {
  // Диапазон монет (случайное число в диапазоне)
  coinsMin: number;
  coinsMax: number;

  // Шанс выпадения сердечка восстановления HP (0–100%)
  heartDropChance: number;

  // Опыт игроку за убийство (не используется напрямую — суммируется в миссии)
  expReward: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Визуальные данные врага для Phaser
// ─────────────────────────────────────────────────────────────────────────────
export interface EnemyVisuals {
  // Ключ спрайт-атласа в Phaser (в assets/images/enemies/chapter1/)
  atlasKey: string;

  // Ключи анимаций
  idleAnimKey:  string;
  runAnimKey:   string;
  deathAnimKey: string;
  hurtAnimKey:  string;

  // Масштаб спрайта (1.0 = оригинальный размер)
  scale: number;

  // Размер хитбокса (px): [ширина, высота]
  hitboxSize: [number, number];

  // Цвет вспышки при получении урона (hex)
  hurtFlashColor: number;

  // Цвет частиц при смерти (hex)
  deathParticleColor: number;

  // Цвет полоски HP над врагом (hex)
  // null — не показывать полоску HP (для слабых врагов)
  hpBarColor: number | null;

  // Показывать ли имя врага над хитбоксом (только для боссов и мини-боссов)
  showNameTag: boolean;

  // Ключ локализации имени (если showNameTag: true)
  nameTagKey?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Конфигурация AI-поведения врага
// BaseEnemy.ts читает эти параметры для тонкой настройки поведения
// ─────────────────────────────────────────────────────────────────────────────
export interface EnemyAIConfig {
  behavior: EnemyAIBehavior;

  // Для 'zigzag_chase': амплитуда зигзага (px) и частота (радиан/сек)
  zigzagAmplitude?: number;
  zigzagFrequency?: number;

  // Для 'panic_chase': интервал смены направления (мс)
  panicChangeIntervalMs?: number;

  // Для 'panic_chase': шанс полной остановки при смене направления (0–100%)
  panicStopChance?: number;

  // Для 'charge_attack': дистанция при которой начинается прыжок (px)
  chargeActivationRange?: number;

  // Для 'charge_attack': кулдаун прыжка (мс)
  chargeCooldownMs?: number;

  // Дистанция агрессии: враг начинает двигаться когда герой в этом радиусе (px)
  // Для большинства врагов — весь экран (9999 = всегда активен)
  aggroRange: number;

  // Летит ли над препятствиями (crow)
  ignoresObstacles: boolean;

  // Может ли враг патрулировать в ожидании агрессии
  // false для MVP — все враги сразу атакуют
  canPatrol: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// ГЛАВНАЯ МОДЕЛЬ ВРАГА
// EnemyFactory.ts использует для создания конкретного экземпляра
// ─────────────────────────────────────────────────────────────────────────────
export interface EnemyData {
  type: EnemyType;

  // Ключи локализации (для nameTag над боссами)
  nameKey: string;

  // Принадлежность к главе (для lazy loading ассетов)
  chapterId: ChapterId;

  // ── Базовые характеристики ──────────────────────────────────────────────
  baseHp: number;          // Базовое максимальное HP
  damage: number;          // Базовый урон (используется в атаках)
  moveSpeed: number;       // Скорость движения (px/сек)
  defense: number;         // Снижение входящего урона в % (0 = нет защиты)

  // ── Классификация ───────────────────────────────────────────────────────
  isBoss: boolean;         // true для финального босса главы
  isMiniboss: boolean;     // true для мини-боссов
  isElite: boolean;        // true для усиленных версий врагов

  // Если это элитная версия — ссылка на базовый тип
  // EnemyFactory применяет модификаторы к базовым статам
  baseEnemyType?: EnemyType;

  // Модификаторы для элитных версий (множители к базовым статам)
  eliteModifiers?: {
    hpMultiplier:     number; // Множитель HP (1.3 = +30%)
    damageMultiplier: number; // Множитель урона
    speedMultiplier:  number; // Множитель скорости
    coinsMultiplier:  number; // Множитель монет за убийство
  };

  // ── AI конфигурация ─────────────────────────────────────────────────────
  aiConfig?: EnemyAIConfig;

  // ── Атаки ───────────────────────────────────────────────────────────────
  // Массив возможных атак — враг выбирает готовую (cooldown истёк)
  attacks?: EnemyAttackConfig[];

  // ── Дроп ────────────────────────────────────────────────────────────────
  drop: EnemyDropConfig;

  // ── Визуал ──────────────────────────────────────────────────────────────
  visuals?: EnemyVisuals;

  // ── Спавн параметры ─────────────────────────────────────────────────────
  // Минимальная волна на которой может появиться (1-based)
  // Проверяется в EnemyFactory — не создаёт врага раньше этой волны
  firstAppearanceWave?: number;

  // Время появления анимации спавна (мс)
  // Враг неуязвим в течение этого времени
  spawnInvulnerabilityMs?: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// КОНФИГУРАЦИЯ ФАЗЫ БОССА
// AncientGuardian.ts (StateMachine) использует для управления поведением
// по фазам в зависимости от текущего % HP
// ─────────────────────────────────────────────────────────────────────────────
export interface BossPhaseConfig {
  // Номер фазы (1, 2, 3)
  phase: number;

  // Порог HP в % при котором начинается фаза
  // Фаза 1: 100%, Фаза 2: 50%, Фаза 3: 20%
  hpThresholdPercent: number;

  // Модификатор скорости движения в этой фазе (множитель)
  // Фаза 1: 0 (стоит), Фаза 2: 1.0 (нормальная), Фаза 3: 1.5 (берсерк)
  moveSpeedMultiplier: number;

  // Модификатор урона атак в этой фазе
  damageMultiplier: number;

  // Модификатор кулдауна атак (меньше = чаще атакует)
  // Фаза 3: 0.6 = атаки на 40% быстрее
  cooldownMultiplier: number;

  // Атаки доступные в этой фазе
  availableAttackIds: string[];

  // Враги которых призывает босс при входе в фазу
  summonOnPhaseStart?: Array<{
    enemyType: EnemyType;
    count: number;
  }>;

  // Зоны опасности создаваемые в этой фазе
  // null = нет зон опасности
  hazardZones?: BossHazardZoneConfig | null;

  // Ключ EventBus события при входе в фазу
  // AncientGuardian.ts эмитирует, Mission6BossScene слушает
  phaseStartEventKey: string;

  // Ключ локализации реплики босса при входе в фазу
  // Используется для инициации dialog trigger в миссии
  phaseDialogTrigger: string;

  // Анимация перехода в фазу (ключ для Phaser AnimationManager)
  phaseTransitionAnimKey: string;

  // Длительность анимации перехода (мс) — босс неуязвим в это время
  phaseTransitionDurationMs: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Конфигурация опасной зоны босса
// Mission6BossScene создаёт физические зоны урона на арене
// ─────────────────────────────────────────────────────────────────────────────
export interface BossHazardZoneConfig {
  // Тип зоны
  zoneType: 'spikes' | 'dark_pool' | 'root_wall';

  // Урон в секунду при нахождении в зоне
  damagePerSecond: number;

  // Количество зон одновременно
  count: number;

  // Радиус каждой зоны (px)
  radius: number;

  // Как зоны размещаются: 'random' = случайно, 'fixed' = фиксированные позиции
  placement: 'random' | 'fixed';

  // Ключ спрайта зоны в Phaser
  spriteKey: string;

  // Предупреждение перед появлением зоны (мс)
  // В это время показывается визуальный индикатор
  warningDurationMs: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Полные данные босса включая все фазы
// AncientGuardian.ts читает из BOSS_DATA при инициализации
// ─────────────────────────────────────────────────────────────────────────────
export interface BossData extends EnemyData {
  // Конфигурация всех фаз
  phases: BossPhaseConfig[];

  // HP полоска босса показывается вверху экрана (Mission6BossScene → EventBus → HUD)
  showBossHealthBar: boolean;

  // Ключ локализации имени для полоски HP
  bossHealthBarNameKey: string;

  // Финальная анимация смерти (особая для босса)
  bossDeathAnimKey: string;

  // Длительность финальной анимации смерти (мс)
  // В это время сцена ждёт перед отправкой 'mission_victory'
  bossDeathDurationMs: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// РЕЕСТР ВСЕХ ВРАГОВ ИГРЫ
// EnemyFactory.ts обращается сюда по EnemyType
// ─────────────────────────────────────────────────────────────────────────────
let runtimeEnemies: Partial<Record<EnemyType, EnemyData>> = {};
let runtimeBosses: Record<string, BossData> = {};

export function setEnemyRegistry(registry: Record<EnemyType, EnemyData>): void {
  runtimeEnemies = { ...registry };
}

export function setBossRegistry(registry: Record<string, BossData>): void {
  runtimeBosses = { ...registry };
}

// ─────────────────────────────────────────────────────────────────────────────
// Вспомогательные функции
// ─────────────────────────────────────────────────────────────────────────────

// Получить данные врага по типу
// EnemyFactory.ts вызывает для создания врага
export function getEnemyData(type: EnemyType): EnemyData {
  const data = runtimeEnemies[type];
  if (!data) {
    throw new Error(`[EnemyModel] Enemy type '${type}' not found in runtime enemy registry`);
  }
  return data;
}

// Получить данные босса по типу
// Mission6BossScene вызывает при инициализации
export function getBossData(type: EnemyType): BossData {
  const data = runtimeBosses[type];
  if (!data) {
    throw new Error(`[EnemyModel] Boss type '${type}' not found in runtime boss registry`);
  }
  return data;
}

// Рассчитать финальное HP с учётом всех модификаторов
// EnemyFactory вызывает при создании экземпляра врага
// scalingFactor — множитель сложности (растёт с номером волны)
export function calculateEnemyHp(
  enemyData: EnemyData,
  scalingFactor: number = 1.0
): number {
  return Math.floor(enemyData.baseHp * scalingFactor);
}

// Рассчитать урон с учётом защиты врага
// CollisionManager.ts вызывает при попадании снаряда в врага
// incomingDamage — урон от снаряда/способности героя
// Возвращает реальный урон который будет нанесён
export function calculateDamageAfterDefense(
  incomingDamage: number,
  enemyDefense: number
): number {
  const reduction = Math.min(enemyDefense, 50); // Кап защиты — 50%
  return Math.max(1, Math.floor(incomingDamage * (1 - reduction / 100)));
}

// Рассчитать случайный дроп монет из врага
// CoinPickup создаётся с этим значением
export function rollCoinDrop(drop: EnemyDropConfig): number {
  const range = drop.coinsMax - drop.coinsMin;
  return drop.coinsMin + Math.floor(Math.random() * (range + 1));
}

// Проверить — выпадает ли сердечко при смерти врага
// HeartPickup создаётся если функция вернула true
export function rollHeartDrop(drop: EnemyDropConfig): boolean {
  return Math.random() * 100 < drop.heartDropChance;
}


// Получить список всех врагов конкретной главы
// Chapter1Preloader использует для загрузки только нужных ассетов
export function getEnemiesByChapter(chapterId: ChapterId): EnemyData[] {
  return Object.values(runtimeEnemies).filter((enemy): enemy is EnemyData => Boolean(enemy)).filter(
    (enemy) => enemy.chapterId === chapterId
  );
}

// Получить конфигурацию атаки врага по ID
// BaseEnemy.ts вызывает при выборе атаки
export function getAttackConfig(
  enemyData: EnemyData,
  attackId: string
): EnemyAttackConfig | undefined {
  return enemyData.attacks?.find(a => a.attackId === attackId);
}

// Проверить доступность атаки в текущей фазе босса
// AncientGuardian.ts вызывает перед каждой атакой
export function isAttackAvailableInPhase(
  phase: BossPhaseConfig,
  attackId: string
): boolean {
  return phase.availableAttackIds.includes(attackId);
}