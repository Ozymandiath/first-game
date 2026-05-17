// ─────────────────────────────────────────────────────────────────────────────
// CHAPTER MODEL
// Модель главы (региона) игры.
// Используется в: GameStateService, MissionService,
//                 WorldMapComponent, ChapterMapComponent
// ─────────────────────────────────────────────────────────────────────────────

import { MissionStatus } from "./mission.model";

// ─────────────────────────────────────────────────────────────────────────────
// Статус главы с точки зрения прогресса игрока
// ─────────────────────────────────────────────────────────────────────────────
export type ChapterStatus =
  | 'locked'      // Недоступна — предыдущая глава не пройдена
  | 'available'   // Доступна — можно играть
  | 'completed';  // Пройдена — босс побеждён, осколок собран

// ─────────────────────────────────────────────────────────────────────────────
// Идентификаторы всех глав игры
// Строгий тип — расширять при добавлении новых глав
// ─────────────────────────────────────────────────────────────────────────────
export type ChapterId = 1 | 2 | 3 | 4 | 5;

// ─────────────────────────────────────────────────────────────────────────────
// Тема региона — влияет на визуальный стиль карты и арен
// ─────────────────────────────────────────────────────────────────────────────
export type ChapterTheme =
  | 'forest'    // Глава 1 — Лес Теней
  | 'coastal'   // Глава 2 — Руины Маяка
  | 'volcanic'  // Глава 3 — Пепельные Горы
  | 'frozen'    // Глава 4 — Замёрзший Архив
  | 'abyss';    // Глава 5 — Сердце Бездны

// ─────────────────────────────────────────────────────────────────────────────
// Координаты региона на карте мира (в процентах от размера изображения карты)
// Позволяет позиционировать кликабельную зону поверх world_map.png
// независимо от разрешения экрана
// ─────────────────────────────────────────────────────────────────────────────
export interface WorldMapPosition {
  xPercent: number; // 0–100, отступ слева
  yPercent: number; // 0–100, отступ сверху
}

// ─────────────────────────────────────────────────────────────────────────────
// Награда за прохождение всей главы (финальная награда после босса)
// Выдаётся в VictoryComponent после финальной миссии
// ─────────────────────────────────────────────────────────────────────────────
export interface ChapterCompletionReward {
  coins: number;      // Бонусные монеты за завершение главы
  crystals: number;   // Бонусные кристаллы (редкая валюта)
  exp: number;        // Бонусный опыт
}

// ─────────────────────────────────────────────────────────────────────────────
// ГЛАВНАЯ МОДЕЛЬ ГЛАВЫ
// Статичные данные — не меняются в процессе игры
// Прогресс игрока по главе хранится в ChapterProgress (ниже)
// ─────────────────────────────────────────────────────────────────────────────
export interface ChapterData {
  id: ChapterId;

  // Ключи локализации для названия и описания
  nameKey: string;        // 'chapter.1.name' → 'Лес Теней'
  subtitleKey: string;    // 'chapter.1.subtitle' → 'Shadowgrove Forest'
  descriptionKey: string; // 'chapter.1.description' → краткое описание региона

  theme: ChapterTheme;

  // Порядковые номера миссий в этой главе (1-based, глобально уникальны внутри главы)
  // Связь с MissionData происходит через MissionService по паре (chapterId, missionId)
  missionIds: number[]; // Для Главы 1: [1, 2, 3, 4, 5, 6]

  // ID финальной миссии (босс) — выделяется особой иконкой на карте главы
  bossMissionId: number; // Для Главы 1: 6

  // Позиция на карте мира для кликабельной зоны
  worldMapPosition: WorldMapPosition;

  // Путь к изображению карты главы (в assets/images/maps/)
  // Пример: 'chapter1_map' → используется как ключ в Phaser Preloader
  mapImageKey: string;

  // Фоновая музыка карты главы (ключ из Phaser аудио)
  ambientMusicKey: string;

  // Награда за прохождение всей главы
  completionReward: ChapterCompletionReward;

  // Ключ локализации для имени осколка Сердца Мира в этом регионе
  // Пример: 'chapter.1.shard_name' → 'Осколок Леса'
  shardNameKey: string;

  // ID главы, которая открывается после прохождения этой
  // null для финальной главы
  unlocksChapterId: ChapterId | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// ПРОГРЕСС ИГРОКА ПО ГЛАВЕ
// Динамические данные — меняются по ходу игры
// Хранятся в SaveService и обновляются через GameStateService
// ─────────────────────────────────────────────────────────────────────────────
export interface ChapterProgress {
  chapterId: ChapterId;
  status: ChapterStatus;

  // Словарь прогресса по каждой миссии: { missionId: MissionStatus }
  missionStatuses: Record<number, MissionStatus>;

  // Собран ли осколок (true только после победы над боссом главы)
  shardCollected: boolean;

  // Лучший результат прохождения главы (суммарное время всех миссий в секундах)
  bestCompletionTimeSec: number | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// РЕЕСТР ВСЕХ ГЛАВ — статичные данные игры
// GameStateService и WorldMapComponent читают отсюда
// Реальные тексты берутся через LocalizationService по ключам nameKey и т.д.
// ─────────────────────────────────────────────────────────────────────────────
export const CHAPTERS_DATA: Record<ChapterId, ChapterData> = {

  // ── Глава 1: Лес Теней ───────────────────────────────────────────────────
  1: {
    id: 1,
    nameKey:        'chapter.1.name',
    subtitleKey:    'chapter.1.subtitle',
    descriptionKey: 'chapter.1.description',
    theme:          'forest',
    missionIds:     [1, 2, 3, 4, 5, 6],
    bossMissionId:  6,
    worldMapPosition: { xPercent: 22, yPercent: 30 },
    mapImageKey:    'chapter1_map',
    ambientMusicKey:'chapter1_ambient',
    completionReward: {
      coins:    500,
      crystals: 5,
      exp:      300,
    },
    shardNameKey:    'chapter.1.shard_name',
    unlocksChapterId: 2,
  },

  // ── Глава 2: Руины Маяка (MVP: заблокирована, "Скоро...") ────────────────
  2: {
    id: 2,
    nameKey:        'chapter.2.name',
    subtitleKey:    'chapter.2.subtitle',
    descriptionKey: 'chapter.2.description',
    theme:          'coastal',
    missionIds:     [],       // Пусто до реализации
    bossMissionId:  0,
    worldMapPosition: { xPercent: 58, yPercent: 20 },
    mapImageKey:    'chapter2_map',
    ambientMusicKey:'chapter2_ambient',
    completionReward: {
      coins:    700,
      crystals: 7,
      exp:      450,
    },
    shardNameKey:    'chapter.2.shard_name',
    unlocksChapterId: 3,
  },

  // ── Глава 3: Пепельные Горы ──────────────────────────────────────────────
  3: {
    id: 3,
    nameKey:        'chapter.3.name',
    subtitleKey:    'chapter.3.subtitle',
    descriptionKey: 'chapter.3.description',
    theme:          'volcanic',
    missionIds:     [],
    bossMissionId:  0,
    worldMapPosition: { xPercent: 70, yPercent: 55 },
    mapImageKey:    'chapter3_map',
    ambientMusicKey:'chapter3_ambient',
    completionReward: {
      coins:    900,
      crystals: 9,
      exp:      600,
    },
    shardNameKey:    'chapter.3.shard_name',
    unlocksChapterId: 4,
  },

  // ── Глава 4: Замёрзший Архив ─────────────────────────────────────────────
  4: {
    id: 4,
    nameKey:        'chapter.4.name',
    subtitleKey:    'chapter.4.subtitle',
    descriptionKey: 'chapter.4.description',
    theme:          'frozen',
    missionIds:     [],
    bossMissionId:  0,
    worldMapPosition: { xPercent: 40, yPercent: 65 },
    mapImageKey:    'chapter4_map',
    ambientMusicKey:'chapter4_ambient',
    completionReward: {
      coins:    1100,
      crystals: 11,
      exp:      800,
    },
    shardNameKey:    'chapter.4.shard_name',
    unlocksChapterId: 5,
  },

  // ── Глава 5: Сердце Бездны (финальная) ───────────────────────────────────
  5: {
    id: 5,
    nameKey:        'chapter.5.name',
    subtitleKey:    'chapter.5.subtitle',
    descriptionKey: 'chapter.5.description',
    theme:          'abyss',
    missionIds:     [],
    bossMissionId:  0,
    worldMapPosition: { xPercent: 50, yPercent: 48 },
    mapImageKey:    'chapter5_map',
    ambientMusicKey:'chapter5_ambient',
    completionReward: {
      coins:    1500,
      crystals: 15,
      exp:      1000,
    },
    shardNameKey:    'chapter.5.shard_name',
    unlocksChapterId: null, // Финальная глава
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Создаёт начальный прогресс по всем главам для нового игрока
// Вызывается в SaveService при первом запуске
// Глава 1 — available, остальные locked
// ─────────────────────────────────────────────────────────────────────────────
export function createInitialChaptersProgress(): Record<ChapterId, ChapterProgress> {
  return {
    1: {
      chapterId: 1,
      status: 'available',
      missionStatuses: {
        1: 'available', // Первая миссия открыта сразу
        2: 'locked',
        3: 'locked',
        4: 'locked',
        5: 'locked',
        6: 'locked',
      },
      shardCollected:       false,
      bestCompletionTimeSec: null,
    },
    2: {
      chapterId: 2,
      status: 'locked',
      missionStatuses: {},
      shardCollected:       false,
      bestCompletionTimeSec: null,
    },
    3: {
      chapterId: 3,
      status: 'locked',
      missionStatuses: {},
      shardCollected:       false,
      bestCompletionTimeSec: null,
    },
    4: {
      chapterId: 4,
      status: 'locked',
      missionStatuses: {},
      shardCollected:       false,
      bestCompletionTimeSec: null,
    },
    5: {
      chapterId: 5,
      status: 'locked',
      missionStatuses: {},
      shardCollected:       false,
      bestCompletionTimeSec: null,
    },
  };
}