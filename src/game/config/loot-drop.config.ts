export interface LootDropBalanceConfig
{
  // Шанс выпадения монет при убийстве врага (0..100)
  // Если 0 — монеты никогда не дропаются.
  coinDropChancePercent: number;

  // Плоская прибавка к количеству выпавших монет.
  // Пример: +1 означает, что враг с дропом 1..2 будет давать 2..3 (до множителя).
  coinAmountFlatBonus: number;

  // Множитель количества монет.
  // Пример: 1.15 => +15% к выпавшим монетам.
  // Финальная формула: round((rolled + coinAmountFlatBonus) * coinAmountMultiplier)
  coinAmountMultiplier: number;

  // Множитель шанса выпадения сердца.
  // Пример: 0.8 => базовый шанс сердца уменьшается на 20%.
  heartDropChanceMultiplier: number;

  // Шанс выпадения кристалла при убийстве врага (0..100).
  crystalDropChancePercent: number;

  // Радиус автоподбора дропа вокруг героя (в пикселях).
  pickupRadius: number;
}

// Базовые значения по умолчанию для всех миссий.
const DEFAULT_LOOT_DROP_CONFIG: LootDropBalanceConfig = {
  coinDropChancePercent: 100,
  coinAmountFlatBonus: 0,
  coinAmountMultiplier: 1,
  heartDropChanceMultiplier: 1,
  crystalDropChancePercent: 2,
  pickupRadius: 26,
};

// Точечные правки баланса для миссий главы 1.
// Вписываем только отличающиеся значения от DEFAULT_LOOT_DROP_CONFIG.
const CHAPTER1_OVERRIDES: Partial<Record<number, Partial<LootDropBalanceConfig>>> = {
  1: { crystalDropChancePercent: 1.5, coinAmountFlatBonus: 0, coinAmountMultiplier: 1.0, heartDropChanceMultiplier: 1.0 },
  2: { crystalDropChancePercent: 1.8, coinAmountFlatBonus: 0, coinAmountMultiplier: 1.03, heartDropChanceMultiplier: 1.0 },
  3: { crystalDropChancePercent: 2.0, coinAmountFlatBonus: 0, coinAmountMultiplier: 1.05, heartDropChanceMultiplier: 0.95 },
  4: { crystalDropChancePercent: 2.2, coinAmountFlatBonus: 0, coinAmountMultiplier: 1.08, heartDropChanceMultiplier: 0.9 },
  5: { crystalDropChancePercent: 2.5, coinAmountFlatBonus: 1, coinAmountMultiplier: 1.1, heartDropChanceMultiplier: 0.85 },
  6: { crystalDropChancePercent: 3.0, coinAmountFlatBonus: 1, coinAmountMultiplier: 1.15, heartDropChanceMultiplier: 0.8 },
};

// Возвращает итоговый конфиг лута для конкретной миссии:
// 1) берём дефолт
// 2) накладываем миссионные override
// Зачем это нужно: логика дропа в системах не знает про главы/миссии,
// а баланс централизован в одном месте.
export function resolveLootDropConfig(chapterId: number, missionId: number): LootDropBalanceConfig
{
  const chapterOverrides = chapterId === 1 ? CHAPTER1_OVERRIDES[missionId] : undefined;
  return {
    ...DEFAULT_LOOT_DROP_CONFIG,
    ...chapterOverrides,
  };
}

