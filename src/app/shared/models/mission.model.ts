// ─────────────────────────────────────────────────────────────────────────────
// MISSION MODEL
// Модель миссии и всей связанной конфигурации.
// Используется в: MissionService, GameStateService,
//                 ChapterMapComponent, всех Mission компонентах,
//                 VictoryComponent, DefeatComponent
// ─────────────────────────────────────────────────────────────────────────────

import { ChapterId } from './chapter.model';
import { EnemyType } from './enemy.model';

// ─────────────────────────────────────────────────────────────────────────────
// Статус миссии с точки зрения прогресса игрока
// Синхронизирован с ChapterProgress.missionStatuses
// ─────────────────────────────────────────────────────────────────────────────
export type MissionStatus =
  | 'locked'     // Предыдущая миссия не пройдена
  | 'available'  // Доступна для прохождения
  | 'completed'; // Пройдена хотя бы один раз

// ─────────────────────────────────────────────────────────────────────────────
// Тип миссии — влияет на иконку на карте главы и логику победы
// ─────────────────────────────────────────────────────────────────────────────
export type MissionType =
  | 'combat'    // Стандартная боевая миссия — уничтожить все волны
  | 'defense'   // Защита объекта (Алтарь) — объект не должен быть уничтожен
  | 'survival'  // Выживание — продержаться N волн (Ловушка)
  | 'boss';     // Босс-миссия — многофазный бой

// ─────────────────────────────────────────────────────────────────────────────
// Тип арены — определяет какую Phaser сцену загружать
// и какой фон/тайлсет использовать
// ─────────────────────────────────────────────────────────────────────────────
export type ArenaType =
  | 'forest_edge'   // Окраина леса (Миссия 1)
  | 'village'       // Деревня (Миссия 2)
  | 'roots'         // Корневище (Миссия 3)
  | 'trap'          // Ловушка с динамическими корнями (Миссия 4)
  | 'altar'         // Алтарь — круглая арена с объектом защиты (Миссия 5)
  | 'boss_clearing';// Поляна босса (Миссия 6)

// ─────────────────────────────────────────────────────────────────────────────
// Конфигурация награды за прохождение миссии
// ─────────────────────────────────────────────────────────────────────────────
export interface MissionReward {
  coins: number;       // Монеты за первое прохождение
  exp: number;         // Опыт за первое прохождение
  // Множитель наград при повторном прохождении (50% = 0.5)
  repeatMultiplier: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Конфигурация одного спавна врага внутри волны
// Ссылается на тип врага по строковому id (EnemyType из enemy.model)
// Используем string здесь чтобы избежать circular dependency с enemy.model
// ─────────────────────────────────────────────────────────────────────────────
export interface EnemySpawnConfig {
  enemyType: EnemyType;  // 'shadow_wolf' | 'shadow_crow' | etc. — из enemy.model.ts
  count: number;      // Сколько врагов этого типа в этой волне
  // Задержка спавна этого типа относительно начала волны (мс)
  // Позволяет создавать волны с постепенным появлением разных врагов
  spawnDelayMs: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Конфигурация одной волны
// WaveManager в Phaser читает этот объект и управляет спавном
// ─────────────────────────────────────────────────────────────────────────────
export interface WaveConfig {
  waveNumber: number;          // Номер волны (1-based)
  enemies: EnemySpawnConfig[]; // Враги в этой волне

  // Особые флаги волны
  isBossWave: boolean;         // true — финальная волна с боссом
  isMinibossWave: boolean;     // true — волна с мини-боссом

  // Пауза перед следующей волной (мс) — после победы в этой волне
  pauseAfterMs: number;

  // Показывать ли экран выбора усиления после этой волны
  showUpgradePicker: boolean;

  // Для survival-миссий: таймер волны в секундах
  // null для обычных волн (завершается при уничтожении всех врагов)
  survivalTimeSec: number | null;

  // Триггер in-game диалога в начале волны
  // Ключ должен совпадать с ключом в MissionDialogs.inGame
  dialogTrigger?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Конфигурация объекта защиты (для миссий типа 'defense')
// Используется в Mission5Scene (Алтарь)
// ─────────────────────────────────────────────────────────────────────────────
export interface DefenseObjectConfig {
  // Ключ локализации для имени объекта (например: 'mission.altar.name')
  nameKey: string;
  maxHp: number;   // HP объекта защиты
  // При уничтожении объекта — немедленное поражение
  // Передаётся в Mission5Scene через EventBus('start_mission')
}

// ─────────────────────────────────────────────────────────────────────────────
// ГЛАВНАЯ МОДЕЛЬ ДАННЫХ МИССИИ
// Статичные данные — читаются из chapter1_missions.json
// через MissionService при старте приложения
// ─────────────────────────────────────────────────────────────────────────────
export interface MissionData {
  id: number;            // Порядковый номер миссии внутри главы (1-based)
  chapterId: ChapterId;  // К какой главе принадлежит

  // Ключи локализации
  nameKey: string;        // 'mission.ch1_m1.name' → 'Первый след'
  descriptionKey: string; // 'mission.ch1_m1.description' → краткое описание

  type: MissionType;      // Влияет на логику победы в Phaser сцене
  arenaType: ArenaType;   // Какую сцену загружать в Phaser

  // Рекомендуемый уровень героя для этой миссии
  recommendedLevel: number;

  // Конфигурация волн — передаётся в WaveManager через EventBus
  waves: WaveConfig[];

  // Награда за прохождение
  reward: MissionReward;

  // Конфигурация объекта защиты (только для type === 'defense')
  defenseObject?: DefenseObjectConfig;

  // Ключ фонового изображения арены (в assets/images/backgrounds/chapter1/)
  // Phaser загружает это изображение в Chapter1Preloader
  backgroundKey: string;

  // Ключи аудио для этой миссии
  battleMusicKey: string; // Боевая музыка

  // Ключи ассетов тайлмапы (для ArenaBuilder в Phaser)
  tilemapKey: string;     // JSON тайлмап из Tiled

  // Применяется ли благословение с предыдущей миссии
  // true только для Миссии 6
  requiresBlessing: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// ПРОГРЕСС ИГРОКА ПО КОНКРЕТНОЙ МИССИИ
// Хранится в SaveService как часть ChapterProgress
// ─────────────────────────────────────────────────────────────────────────────
export interface MissionProgress {
  missionId: number;
  chapterId: ChapterId;
  status: MissionStatus;

  // Сколько раз пройдена (влияет на множитель наград)
  completionCount: number;

  // Лучшее время прохождения в секундах
  bestTimeSec: number | null;

  // Максимальное количество врагов убитых за одно прохождение
  bestEnemiesKilled: number;

  // Максимальное количество монет собранных за одно прохождение
  bestCoinsCollected: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Результат прохождения миссии — передаётся через EventBus
// от Phaser сцены в Angular (VictoryComponent / DefeatComponent)
// EventBus.emit('mission_victory', MissionResult)
// EventBus.emit('mission_defeat', MissionResult)
// ─────────────────────────────────────────────────────────────────────────────
export interface MissionResult {
  missionId: number;
  chapterId: ChapterId;
  success: boolean;

  // Статистика забега
  enemiesKilled: number;
  coinsCollected: number;    // Монеты собранные ВО ВРЕМЯ миссии (не теряются при поражении)
  timeSec: number;           // Время прохождения в секундах
  wavesCompleted: number;    // Сколько волн пройдено (для расчёта наград при поражении)
  totalWaves: number;        // Всего волн в миссии

  // Итоговые награды (рассчитываются в VictoryComponent / DefeatComponent)
  coinsEarned: number;       // Монеты из наград миссии (не коллект)
  expEarned: number;

  // Флаг первого прохождения (для полной награды vs repeatMultiplier)
  isFirstCompletion: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// Вспомогательные функции
// ─────────────────────────────────────────────────────────────────────────────

// Создаёт начальный прогресс по миссии
export function createInitialMissionProgress(
  missionId: number,
  chapterId: ChapterId,
  initialStatus: MissionStatus = 'locked'
): MissionProgress {
  return {
    missionId,
    chapterId,
    status: initialStatus,
    completionCount: 0,
    bestTimeSec: null,
    bestEnemiesKilled: 0,
    bestCoinsCollected: 0,
  };
}

// Рассчитывает итоговые монеты с учётом множителя повтора
export function calculateMissionCoinsReward(
  reward: MissionReward,
  isFirstCompletion: boolean
): number {
  if (isFirstCompletion) {
    return reward.coins;
  }
  return Math.floor(reward.coins * reward.repeatMultiplier);
}

// Рассчитывает итоговый опыт с учётом множителя повтора
export function calculateMissionExpReward(
  reward: MissionReward,
  isFirstCompletion: boolean
): number {
  if (isFirstCompletion) {
    return reward.exp;
  }
  return Math.floor(reward.exp * reward.repeatMultiplier);
}

// Рассчитывает награды при поражении (30% опыта, монеты сохраняются)
export function calculateDefeatRewards(
  reward: MissionReward,
  wavesCompleted: number,
  totalWaves: number
): { exp: number } {
  const waveRatio = totalWaves > 0 ? wavesCompleted / totalWaves : 0;
  return {
    exp: Math.floor(reward.exp * 0.3 * waveRatio),
  };
}