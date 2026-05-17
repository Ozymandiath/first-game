// ─────────────────────────────────────────────────────────────────────────────
// WAVE MODEL
// Динамические модели системы волн — runtime состояния которые создаются
// и изменяются во время боя.
//
// Чёткое разделение с mission.model.ts:
// mission.model.ts → WaveConfig      — СТАТИКА (загружается из JSON, не меняется)
// wave.model.ts    → WaveRuntimeState — ДИНАМИКА (создаётся в Phaser, меняется в бою)
//
// Жизненный цикл:
// 1. Angular: Mission компонент → EventBus.emit('start_mission', WaveManagerConfig)
// 2. Phaser: WaveManager получает конфиг → создаёт WaveRuntimeState
// 3. Phaser: WaveManager.startWave() → обновляет WaveRuntimeState
// 4. Phaser: враги умирают → WaveManager.onEnemyKilled() → обновляет ActiveEnemiesState
// 5. Phaser: все враги убиты → WaveManager.completeWave()
//    → EventBus.emit('wave_complete', WaveCompletionResult)
// 6. Angular: RunUpgradePickerComponent получает событие → показывает карточки
// 7. Angular: EventBus.emit('run_upgrade_selected', upgradeId)
// 8. Phaser: WaveManager.onUpgradeSelected() → startNextWave()
//
// Используется в: WaveManager.ts (Phaser), всех MissionScene (Phaser),
//                 MissionHudComponent, RunUpgradePickerComponent,
//                 VictoryComponent, DefeatComponent
// ─────────────────────────────────────────────────────────────────────────────

import { WaveConfig, EnemySpawnConfig, MissionReward } from './mission.model';
import { EnemyType } from './enemy.model';
import { ChapterId } from './chapter.model';
import { CompanionParams, RunUpgradeId, RunUpgradeState } from './run-upgrade.model';
import { ResolvedAbilityStats } from './ability.model';
import { WeaponId } from './player.model';

// ─────────────────────────────────────────────────────────────────────────────
// Статус текущей волны
// WaveManager.ts обновляет при каждом переходе состояния
// MissionHudComponent читает для отображения статуса
// ─────────────────────────────────────────────────────────────────────────────
export type WaveStatus =
  | 'waiting'      // Ожидание старта (начало миссии или после паузы между волнами)
  | 'spawning'     // Враги появляются (ещё не все заспавнились)
  | 'active'       // Все враги заспавнились, идёт бой
  | 'survival'     // Режим выживания — враги спавнятся по таймеру
  | 'completing'   // Последний враг убит, считаем паузу перед следующей волной
  | 'upgrade_pick' // Пауза — игрок выбирает усиление
  | 'completed'    // Волна завершена, ждём старта следующей
  | 'all_complete' // Все волны пройдены — миссия выиграна
  | 'failed';      // Провал (объект защиты уничтожен или HP = 0)

// ─────────────────────────────────────────────────────────────────────────────
// Статус отдельного врага в текущей волне
// ActiveEnemy.status — WaveManager трекает жизненный цикл каждого врага
// ─────────────────────────────────────────────────────────────────────────────
export type ActiveEnemyStatus =
  | 'pending'   // Ещё не заспавнился (ждёт своего spawnDelayMs)
  | 'alive'     // Жив, находится на арене
  | 'dying'     // Играет анимация смерти (не считается живым, но ещё есть на сцене)
  | 'dead';     // Мёртв, удалён со сцены

// ─────────────────────────────────────────────────────────────────────────────
// Трекинг одного активного врага в текущей волне
// WaveManager.ts создаёт запись при спавне, обновляет при смерти
// ─────────────────────────────────────────────────────────────────────────────
export interface ActiveEnemy
{
  // Уникальный ID экземпляра врага в текущей волне
  // Формат: '{enemyType}_{waveNumber}_{spawnIndex}' (например: 'shadow_wolf_1_3')
  instanceId: string;

  // Тип врага
  type: EnemyType;

  // Текущий статус
  status: ActiveEnemyStatus;

  // Время спавна с начала волны (мс) — для отложенного спавна
  scheduledSpawnMs: number;

  // Фактическое время спавна (мс от начала миссии) — заполняется при спавне
  actualSpawnTimeMs: number | null;

  // Фактическое время смерти (мс от начала миссии) — заполняется при смерти
  deathTimeMs: number | null;

  // Монеты собранные с этого врага (заполняется при смерти)
  coinsDropped: number;

  // Ссылка на Phaser объект — используется только внутри Phaser
  // null до спавна и после смерти
  // Тип 'any' — избегаем импорта Phaser типов в Angular модели
  phaserRef: any | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Точка спавна врагов на арене
// ArenaBuilder.ts определяет точки при построении арены
// WaveManager.ts выбирает случайную точку при каждом спавне
// ─────────────────────────────────────────────────────────────────────────────
export type SpawnSide = 'top' | 'bottom' | 'left' | 'right' | 'portal';

export interface SpawnPoint
{
  // Координаты точки спавна (px в Phaser мировых координатах)
  x: number;
  y: number;

  // Сторона арены с которой появляется враг
  side: SpawnSide;

  // Для 'portal': ключ анимации портала (визуал появления)
  portalAnimKey?: string;

  // Вес точки при случайном выборе (выше = чаще выбирается)
  // Позволяет контролировать направление атак на конкретные стороны
  weight: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Состояние таймера волны выживания
// Только для волн с survivalTimeSec !== null (Миссия 4 — Ловушка)
// WaveManager.ts обновляет каждый тик, MissionHudComponent отображает
// ─────────────────────────────────────────────────────────────────────────────
export interface WaveTimerState
{
  // Общее время волны (мс)
  totalMs: number;

  // Прошедшее время (мс)
  elapsedMs: number;

  // Оставшееся время (мс) — totalMs - elapsedMs
  remainingMs: number;

  // Оставшееся время в секундах (для UI)
  remainingSeconds: number;

  // Прогресс 0..1 (для прогресс-бара в HUD)
  progress: number;

  // Предупреждение — последние 10 секунд
  isWarning: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// Состояние объекта защиты (Миссия 5 — Алтарь)
// Mission5Scene обновляет при каждом попадании в алтарь
// MissionHudComponent показывает отдельную полоску HP алтаря
// EventBus.emit('defense_object_damaged', DefenseObjectState)
// ─────────────────────────────────────────────────────────────────────────────
export interface DefenseObjectState
{
  // Текущее HP объекта
  currentHp: number;

  // Максимальное HP (из MissionData.defenseObject.maxHp)
  maxHp: number;

  // Прогресс 0..1 (для полоски HP в HUD)
  hpPercent: number;

  // Объект уничтожен — Mission5Scene немедленно вызывает onMissionFailed()
  isDestroyed: boolean;

  // Координаты объекта на арене (px) — для визуального эффекта урона
  x: number;
  y: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Статистика текущего забега — накапливается за всю миссию
// WaveManager обновляет, по завершении передаётся в MissionResult
// ─────────────────────────────────────────────────────────────────────────────
export interface RunStatistics
{
  // Общая статистика миссии
  totalEnemiesKilled: number;
  totalCoinsCollected: number;
  totalDamageTaken: number;     // Суммарный урон полученный героем
  totalDamageDealt: number;     // Суммарный урон нанесённый героем

  // Лучшая серия убийств подряд (без получения урона)
  bestKillStreak: number;
  currentKillStreak: number;    // Текущая серия

  // Время начала миссии (ms timestamp)
  missionStartTime: number;

  // Текущее время прохождения (секунды) — обновляется каждую секунду
  elapsedSeconds: number;

  // Статистика по каждому типу врагов
  enemyKillCounts: Partial<Record<EnemyType, number>>;

  // Использования способностей
  ability1Uses: number;
  ability2Uses: number;

  // Количество выборов усилений
  upgradePickCount: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// ГЛАВНОЕ RUNTIME СОСТОЯНИЕ СИСТЕМЫ ВОЛН
// Создаётся WaveManager.ts при старте миссии
// Обновляется при каждом игровом событии
// Передаётся через EventBus при ключевых событиях
// ─────────────────────────────────────────────────────────────────────────────
export interface WaveRuntimeState
{
  // ── Прогресс волн ────────────────────────────────────────────────────────
  currentWaveIndex: number;    // Индекс текущей волны (0-based)
  currentWaveNumber: number;   // Номер текущей волны (1-based, для UI)
  totalWaves: number;          // Всего волн в миссии

  // Текущий статус
  status: WaveStatus;

  // ── Враги текущей волны ───────────────────────────────────────────────────
  activeEnemies: ActiveEnemy[];

  // Счётчики для быстрого доступа (без прохода по activeEnemies)
  enemiesAlive: number;        // Живых врагов на арене прямо сейчас
  enemiesPending: number;      // Ещё не заспавнились в этой волне
  enemiesKilledThisWave: number; // Убито в этой волне

  // ── Таймер паузы между волнами ────────────────────────────────────────────
  // null если нет активной паузы
  interWaveTimer: {
    remainingMs: number;
    totalMs: number;
  } | null;

  // ── Survival таймер (только для type === 'survival') ──────────────────────
  survivalTimer: WaveTimerState | null;

  // ── Объект защиты (только для type === 'defense') ─────────────────────────
  defenseObject: DefenseObjectState | null;

  // ── Статистика забега ─────────────────────────────────────────────────────
  statistics: RunStatistics;

  // ── Точки спавна ─────────────────────────────────────────────────────────
  spawnPoints: SpawnPoint[];

  // ── Флаги состояния ───────────────────────────────────────────────────────
  // Ожидаем выбора усиления от Angular (пауза игры)
  isWaitingForUpgradeSelection: boolean;

  // Босс-фаза активна (только для Mission6)
  isBossFightActive: boolean;

  // Благословение Миссии 5 применено
  blessingApplied: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// КОНФИГУРАЦИЯ WaveManager ДЛЯ ИНИЦИАЛИЗАЦИИ
// Angular → Phaser через EventBus.emit('start_mission', WaveManagerConfig)
// WaveManager.ts читает при создании
// ─────────────────────────────────────────────────────────────────────────────
export interface WaveManagerConfig
{
  // Идентификаторы миссии
  missionId: number;
  chapterId: ChapterId;

  // Все волны миссии (из MissionData.waves)
  waves: WaveConfig[];

  // Тип миссии — WaveManager выбирает логику завершения волны
  // 'combat'   → ждёт убийства всех врагов
  // 'defense'  → ждёт убийства + следит за HP объекта
  // 'survival' → таймер волны
  // 'boss'     → управляется BossScene напрямую
  missionType: 'combat' | 'defense' | 'survival' | 'boss';

  // Конфигурация объекта защиты (только для missionType === 'defense')
  defenseObjectConfig?: {
    nameKey: string;
    maxHp: number;
    x: number;  // Позиция на арене (px)
    y: number;
  };

  // Точки спавна для этой арены (строит ArenaBuilder при создании сцены)
  spawnPoints: SpawnPoint[];

  // Применять ли благословение Миссии 5 к герою при старте
  applyBlessing: boolean;

  // Масштабирующий фактор сложности (для повторных прохождений)
  // 1.0 = первое прохождение, 1.1 = +10% к HP врагов при реплее
  difficultyScale: number;

  // Награды миссии — WaveManager передаёт в MissionResult при победе
  reward: MissionReward;

  abilities?: {
    ability1: ResolvedAbilityStats | null;
    ability2: ResolvedAbilityStats | null;
  };

  // Статы игрока из Angular (мета-апгрейды + скин + оружие)
  playerStats?: {
    maxHp: number;
    damage: number;
    attackSpeed: number;
    critChance: number;
    critMultiplier: number;
    moveSpeed: number;
    coinRadius: number;
    coinMultiplier: number;
  };

  selectedWeaponId?: WeaponId;
  selectedWeaponUpgradeLevel?: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// РЕЗУЛЬТАТ ЗАВЕРШЁННОЙ ВОЛНЫ
// WaveManager.ts создаёт и передаёт через EventBus при завершении волны
// RunUpgradePickerComponent получает для решения — показывать ли карточки
// ─────────────────────────────────────────────────────────────────────────────
export interface WaveCompletionResult
{
  // Какая волна завершена
  waveNumber: number;
  waveIndex: number;

  // Следующая волна (null если это была последняя)
  nextWaveNumber: number | null;

  // Статистика завершённой волны
  enemiesKilledThisWave: number;
  coinsCollectedThisWave: number;
  waveTimeSec: number;

  // Показывать ли экран выбора усиления
  // true если WaveConfig.showUpgradePicker === true для этой волны
  shouldShowUpgradePicker: boolean;

  // Время паузы перед следующей волной (мс)
  // 0 если shouldShowUpgradePicker === true (ждём выбора игрока)
  pauseBeforeNextWaveMs: number;

  // Все волны завершены
  isLastWave: boolean;

  // Текущее состояние run-апгрейдов (для генерации 3 карточек)
  currentRunUpgradeState: RunUpgradeState;
}

// ─────────────────────────────────────────────────────────────────────────────
// EventBus СОБЫТИЯ СИСТЕМЫ ВОЛН
// Все события типизированы — нет 'any' при emit/on
//
// Phaser → Angular:
//   'wave_started'              → WaveStartedEvent
//   'wave_complete'             → WaveCompletionResult
//   'mission_victory'           → MissionVictoryEvent
//   'mission_defeat'            → MissionDefeatEvent
//   'enemy_killed'              → EnemyKilledEvent
//   'defense_object_damaged'    → DefenseObjectState
//   'survival_timer_tick'       → WaveTimerState
//   'boss_phase_changed'        → BossPhaseChangedEvent
//   'dialog_trigger'            → string (ключ триггера)
//   'loading_progress'          → number (0..100)
//
// Angular → Phaser:
//   'start_mission'             → WaveManagerConfig
//   'run_upgrade_selected'      → string (RunUpgradeId)
//   'pause_game'                → void
//   'resume_game'               → void
//   'apply_blessing'            → void
//   'spawn_companion'           → CompanionParams (из run-upgrade.model)
// ─────────────────────────────────────────────────────────────────────────────

// Событие старта волны
export interface WaveStartedEvent
{
  waveNumber: number;
  totalWaves: number;
  waveConfig: WaveConfig;

  // Строка для отображения в HUD: "ВОЛНА 1/6"
  displayText: string;
}

// Событие убийства врага
// WaveManager.ts эмитирует при каждом убийстве
// RunUpgradeSystem.ts слушает для применения vampirism / explosive_bullets
export interface EnemyKilledEvent
{
  enemyType: EnemyType;
  instanceId: string;

  // Позиция смерти (px) — для спавна монет и партиклов
  x: number;
  y: number;

  // Монеты выпавшие из этого врага
  coinsDropped: number;

  // Выпало ли сердечко
  heartDropped: boolean;

  // Был ли это последний враг волны
  wasLastEnemy: boolean;

  // Текущий индекс волны (для WaveManager.checkWaveComplete)
  waveIndex: number;
}

// Событие победы в миссии
// WaveManager.ts эмитирует когда все волны завершены
// MissionComponent → навигирует на /victory
export interface MissionVictoryEvent
{
  missionId: number;
  chapterId: ChapterId;
  statistics: RunStatistics;
  coinsEarned: number;    // Монеты из наград (не коллект во время миссии)
  crystalsCollectedDuringRun: number;
  expEarned: number;
  isFirstCompletion: boolean;
  blessingGranted: boolean; // Миссия 5 — передаёт благословение
}

// Событие поражения
// MissionComponent → навигирует на /defeat
export interface MissionDefeatEvent
{
  missionId: number;
  chapterId: ChapterId;
  statistics: RunStatistics;
  wavesCompleted: number;
  totalWaves: number;
  reason:
  | 'hero_death'          // HP героя = 0
  | 'defense_object_destroyed'; // Алтарь уничтожен (Миссия 5)
  // Монеты собранные во время миссии — НЕ теряются при поражении
  coinsCollectedDuringRun: number;
  crystalsCollectedDuringRun: number;
  // Утешительный опыт (30% от полного)
  consolationExp: number;
}

// Событие смены фазы босса
// AncientGuardian.ts → Mission6BossScene → HUD обновляет полоску HP
export interface BossPhaseChangedEvent
{
  bossType: EnemyType;
  newPhase: number;      // 1, 2 или 3
  hpPercent: number;      // Текущий % HP босса (0..100)
  dialogTrigger: string;      // Ключ для показа реплики босса
}

// Событие изменения HP героя
// Hero.ts эмитирует при каждом изменении HP
// MissionHudComponent обновляет отображение сердечек
export interface HpChangedEvent
{
  currentHp: number;
  maxHp: number;
  delta: number;   // Положительный = лечение, отрицательный = урон
  isCritical: boolean;  // true если урон был критическим
}

// Событие изменения кулдауна способности
// AbilitySystem.ts эмитирует каждые 100мс пока идёт кулдаун
// MissionHudComponent обновляет таймеры кнопок
export interface AbilityCooldownEvent
{
  slot: 'ability1' | 'ability2';
  remainingMs: number;
  totalMs: number;
  // Прогресс 0..1 для прогресс-бара кулдауна
  progress: number;
  isReady: boolean;
}

export interface WaveIntermissionTickEvent
{
  nextWaveNumber: number;
  secondsLeft: number;
  totalSeconds: number;
}

// Событие сбора монеты
// CoinPickup.ts эмитирует при каждом подборе
// MissionHudComponent обновляет счётчик монет
export interface CoinCollectedEvent
{
  amount: number;
  totalInRun: number;  // Итого собрано за всю миссию
  x: number;  // Позиция подбора (для визуального эффекта)
  y: number;
}

export interface CrystalCollectedEvent
{
  amount: number;
  totalInRun: number;
  x: number;
  y: number;
}

export interface HpHealedEvent
{
  amount: number;
  source: 'vampirism' | 'heart_pickup' | 'blessing';
}

// ─────────────────────────────────────────────────────────────────────────────
// Реестр всех EventBus событий с их типами данных
// WaveManager.ts и Angular компоненты используют как справочник
// Не импортируется напрямую — только для документации и type-safety
// ─────────────────────────────────────────────────────────────────────────────
export interface EventBusEvents
{
  // Phaser scene lifecycle
  'current-scene-ready': any;
  'switch_scene': string;

  // Phaser → Angular
  'wave_started': WaveStartedEvent;
  'wave_complete': WaveCompletionResult;
  'mission_victory': MissionVictoryEvent;
  'mission_defeat': MissionDefeatEvent;
  'enemy_killed': EnemyKilledEvent;
  'defense_object_damaged': DefenseObjectState;
  'survival_timer_tick': WaveTimerState;
  'boss_phase_changed': BossPhaseChangedEvent;
  'dialog_trigger': string;
  'loading_progress': number;
  'hp_changed': HpChangedEvent;
  'abilities_initialized': {
    ability1: ResolvedAbilityStats | null;
    ability2: ResolvedAbilityStats | null;
  };
  'ability_cooldown': AbilityCooldownEvent;
  'wave_intermission_tick': WaveIntermissionTickEvent;
  'coin_collected': CoinCollectedEvent;
  'crystal_collected': CrystalCollectedEvent;
  'hp_healed': HpHealedEvent;

  // Angular → Phaser
  'start_mission': WaveManagerConfig;
  'run_upgrade_selected': RunUpgradeId | string
  'pause_game': void;
  'resume_game': void;
  'abort_mission': void;
  'apply_blessing': void;
  'spawn_companion': CompanionParams;

  // ── Phaser внутренние (Phaser → Phaser, Angular может слушать) ────────────

  // Angular → Phaser: ввод способностей
  'ability_input_down': 'ability1' | 'ability2';
  'ability_input_up': 'ability1' | 'ability2';

  // RunUpgradeSystem → Hero.ts: статы обновились, пересчитай
  'run_stats_updated': RunUpgradeState;

  // RunUpgradeSystem → Mission*Scene: создать AoE взрыв в позиции
  'create_explosion': {
    x: number;
    y: number;
    radius: number;
    damage: number;
  };

  // AncientGuardian → Mission6BossScene: обновление HP полоски босса
  'boss_hp_changed': {
    currentHp: number;
    maxHp: number;
    hpPercent: number;
  };

  // AncientGuardian → Mission6BossScene: создать опасные зоны фазы
  'create_hazard_zones': import('./enemy.model').BossHazardZoneConfig;

  // AncientGuardian → Mission6BossScene: призвать врагов
  'boss_summon_enemies': {
    enemyType: import('./enemy.model').EnemyType;
    count: number;
  };

  // AncientGuardian → Mission6BossScene → Angular: босс побеждён
  'boss_defeated': {
    bossType: import('./enemy.model').EnemyType;
    x: number;
    y: number;
    drop: import('./enemy.model').EnemyDropConfig;
  };

  // AncientGuardian → Mission6BossScene: выполнить атаку
  'boss_attack': {
    attackId: string;
    attackType: import('./enemy.model').EnemyAttackType;
    damage: number;
    bossX: number;
    bossY: number;
    config: import('./enemy.model').EnemyAttackConfig;
    statusEffect: import('./status-effect.model').StatusEffectConfig | null;
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Вспомогательные функции
// ─────────────────────────────────────────────────────────────────────────────

// Создаёт начальное runtime состояние для новой миссии
// WaveManager.ts вызывает при получении 'start_mission'
export function createInitialWaveRuntimeState(
  config: WaveManagerConfig
): WaveRuntimeState
{
  return {
    currentWaveIndex: 0,
    currentWaveNumber: 1,
    totalWaves: config.waves.length,
    status: 'waiting',
    activeEnemies: [],
    enemiesAlive: 0,
    enemiesPending: 0,
    enemiesKilledThisWave: 0,
    interWaveTimer: null,
    survivalTimer: null,
    defenseObject: config.defenseObjectConfig
      ? {
        currentHp: config.defenseObjectConfig.maxHp,
        maxHp: config.defenseObjectConfig.maxHp,
        hpPercent: 1.0,
        isDestroyed: false,
        x: config.defenseObjectConfig.x,
        y: config.defenseObjectConfig.y,
      }
      : null,
    statistics: createInitialRunStatistics(),
    spawnPoints: config.spawnPoints,
    isWaitingForUpgradeSelection: false,
    isBossFightActive: config.missionType === 'boss',
    blessingApplied: false,
  };
}

// Создаёт начальную статистику забега
// Вызывается в createInitialWaveRuntimeState
export function createInitialRunStatistics(): RunStatistics
{
  return {
    totalEnemiesKilled: 0,
    totalCoinsCollected: 0,
    totalDamageTaken: 0,
    totalDamageDealt: 0,
    bestKillStreak: 0,
    currentKillStreak: 0,
    missionStartTime: Date.now(),
    elapsedSeconds: 0,
    enemyKillCounts: {},
    ability1Uses: 0,
    ability2Uses: 0,
    upgradePickCount: 0,
  };
}

// Создаёт ActiveEnemy при спавне
// WaveManager.ts вызывает для каждого врага в волне
export function createActiveEnemy(
  enemyType: EnemyType,
  waveNumber: number,
  spawnIndex: number,
  scheduledSpawnMs: number
): ActiveEnemy
{
  return {
    instanceId: `${enemyType}_${waveNumber}_${spawnIndex}`,
    type: enemyType,
    status: 'pending',
    scheduledSpawnMs,
    actualSpawnTimeMs: null,
    deathTimeMs: null,
    coinsDropped: 0,
    phaserRef: null,
  };
}

// Создаёт список ActiveEnemy для целой волны
// WaveManager.ts вызывает в начале каждой волны
export function createActiveEnemiesForWave(
  waveConfig: { waveNumber: number; enemies: EnemySpawnConfig[] }
): ActiveEnemy[]
{
  const enemies: ActiveEnemy[] = [];
  let spawnIndex = 0;

  for (const spawnConfig of waveConfig.enemies)
  {
    for (let i = 0; i < spawnConfig.count; i++)
    {
      enemies.push(
        createActiveEnemy(
          spawnConfig.enemyType as EnemyType,
          waveConfig.waveNumber,
          spawnIndex,
          spawnConfig.spawnDelayMs
        )
      );
      spawnIndex++;
    }
  }

  return enemies;
}

// Обновляет статус ActiveEnemy по instanceId (иммутабельно)
// WaveManager.ts вызывает при спавне / смерти врага
export function updateActiveEnemyStatus(
  enemies: ActiveEnemy[],
  instanceId: string,
  updates: Partial<ActiveEnemy>
): ActiveEnemy[]
{
  return enemies.map(enemy =>
    enemy.instanceId === instanceId
      ? { ...enemy, ...updates }
      : enemy
  );
}

// Подсчитывает живых врагов в массиве
// WaveManager.ts вызывает после каждого убийства
export function countAliveEnemies(enemies: ActiveEnemy[]): number
{
  return enemies.filter(e => e.status === 'alive').length;
}

// Подсчитывает ещё не заспавнившихся врагов
export function countPendingEnemies(enemies: ActiveEnemy[]): number
{
  return enemies.filter(e => e.status === 'pending').length;
}

// Проверяет — завершена ли волна (нет живых и pending врагов)
// WaveManager.ts вызывает после каждого убийства
export function isWaveCleared(enemies: ActiveEnemy[]): boolean
{
  return enemies.every(e => e.status === 'dead' || e.status === 'dying');
}

// Создаёт состояние таймера выживания
// WaveManager.ts вызывает при старте survival волны
export function createSurvivalTimer(totalSeconds: number): WaveTimerState
{
  const totalMs = totalSeconds * 1000;
  return {
    totalMs,
    elapsedMs: 0,
    remainingMs: totalMs,
    remainingSeconds: totalSeconds,
    progress: 0,
    isWarning: false,
  };
}

// Обновляет таймер выживания на каждом тике Phaser
// WaveManager.ts вызывает в update() сцены
// Возвращает обновлённый таймер или null если время вышло
export function tickSurvivalTimer(
  timer: WaveTimerState,
  deltaMsPhaser: number  // Phaser delta (мс прошедших с прошлого кадра)
): WaveTimerState & { isExpired: boolean }
{
  const elapsedMs = timer.elapsedMs + deltaMsPhaser;
  const remainingMs = Math.max(0, timer.totalMs - elapsedMs);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progress = Math.min(1, elapsedMs / timer.totalMs);
  const isExpired = remainingMs <= 0;

  return {
    totalMs: timer.totalMs,
    elapsedMs,
    remainingMs,
    remainingSeconds: remainingSec,
    progress,
    isWarning: remainingSec <= 10,
    isExpired,
  };
}

// Обновляет состояние объекта защиты при получении урона
// Mission5Scene.ts вызывает при попадании врага в алтарь
export function damageDefenseObject(
  state: DefenseObjectState,
  damage: number
): DefenseObjectState
{
  const newHp = Math.max(0, state.currentHp - damage);
  const hpPercent = state.maxHp > 0 ? newHp / state.maxHp : 0;
  const isDestroyed = newHp <= 0;

  return {
    ...state,
    currentHp: newHp,
    hpPercent,
    isDestroyed,
  };
}

// Обновляет статистику при убийстве врага
// WaveManager.ts вызывает при обработке EnemyKilledEvent
export function updateStatisticsOnKill(
  stats: RunStatistics,
  event: Pick<EnemyKilledEvent, 'enemyType' | 'coinsDropped'>
): RunStatistics
{
  const prevKillCount = stats.enemyKillCounts[event.enemyType] ?? 0;
  const newStreak = stats.currentKillStreak + 1;

  return {
    ...stats,
    totalEnemiesKilled: stats.totalEnemiesKilled + 1,
    totalCoinsCollected: stats.totalCoinsCollected + event.coinsDropped,
    currentKillStreak: newStreak,
    bestKillStreak: Math.max(stats.bestKillStreak, newStreak),
    enemyKillCounts: {
      ...stats.enemyKillCounts,
      [event.enemyType]: prevKillCount + 1,
    },
  };
}

// Обновляет статистику при получении урона героем
// Hero.ts (Phaser) вызывает при каждом попадании
export function updateStatisticsOnDamageTaken(
  stats: RunStatistics,
  damage: number
): RunStatistics
{
  return {
    ...stats,
    totalDamageTaken: stats.totalDamageTaken + damage,
    currentKillStreak: 0,  // Сброс серии при получении урона
  };
}

// Обновляет статистику при нанесении урона врагу
// BaseEnemy.ts (Phaser) вызывает при каждом попадании по врагу
export function updateStatisticsOnDamageDealt(
  stats: RunStatistics,
  damage: number
): RunStatistics
{
  return {
    ...stats,
    totalDamageDealt: stats.totalDamageDealt + damage,
  };
}

// Создаёт набор стандартных точек спавна для арены заданного размера
// ArenaBuilder.ts вызывает при построении арены
// width, height — размеры арены в px
export function createDefaultSpawnPoints(
  width: number,
  height: number,
  margin: number = 50  // Отступ от края (px)
): SpawnPoint[]
{
  return [
    // Верхняя сторона — 3 точки
    { x: width * 0.25, y: -margin, side: 'top', weight: 1 },
    { x: width * 0.50, y: -margin, side: 'top', weight: 1 },
    { x: width * 0.75, y: -margin, side: 'top', weight: 1 },
    // Нижняя сторона — 3 точки
    { x: width * 0.25, y: height + margin, side: 'bottom', weight: 1 },
    { x: width * 0.50, y: height + margin, side: 'bottom', weight: 1 },
    { x: width * 0.75, y: height + margin, side: 'bottom', weight: 1 },
    // Левая сторона — 2 точки
    { x: -margin, y: height * 0.33, side: 'left', weight: 1 },
    { x: -margin, y: height * 0.66, side: 'left', weight: 1 },
    // Правая сторона — 2 точки
    { x: width + margin, y: height * 0.33, side: 'right', weight: 1 },
    { x: width + margin, y: height * 0.66, side: 'right', weight: 1 },
  ];
}

// Выбирает случайную точку спавна с учётом весов
// WaveManager.ts вызывает для каждого врага
export function getRandomSpawnPoint(spawnPoints: SpawnPoint[]): SpawnPoint
{
  if (spawnPoints.length === 0)
  {
    // Fallback — центр арены (не должно происходить в нормальной игре)
    return { x: 400, y: 300, side: 'top', weight: 1 };
  }

  // Взвешенный случайный выбор
  const totalWeight = spawnPoints.reduce((sum, sp) => sum + sp.weight, 0);
  let random = Math.random() * totalWeight;

  for (const point of spawnPoints)
  {
    random -= point.weight;
    if (random <= 0)
    {
      return point;
    }
  }

  // Fallback — последняя точка
  return spawnPoints[spawnPoints.length - 1];
}

// Форматирует текст анонса волны для HUD
// WaveManager.ts использует при создании WaveStartedEvent
export function formatWaveDisplayText(
  waveNumber: number,
  totalWaves: number,
  isBossWave: boolean
): string
{
  if (isBossWave)
  {
    return `BOSS`;      // Локализация применяется в HUD компоненте
  }
  return `${waveNumber}/${totalWaves}`;
}

// Рассчитывает масштабирующий фактор сложности для повторного прохождения
// MissionService.ts вызывает при старте реплея
// completionCount — сколько раз уже пройдена миссия
export function calculateDifficultyScale(completionCount: number): number
{
  if (completionCount <= 0) return 1.0;          // Первое прохождение — без бонуса
  return Math.min(1.0 + completionCount * 0.05, 1.5); // +5% за каждый реплей, кап 1.5x
}