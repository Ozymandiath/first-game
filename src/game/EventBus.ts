// ─────────────────────────────────────────────────────────────────────────────
// EVENT BUS
// Типобезопасный singleton для коммуникации между Angular и Phaser.
//
// Архитектура:
// ┌─────────────────────┐    emit()    ┌─────────────────────┐
// │   Angular Layer     │ ──────────► │   Phaser Layer      │
// │  (компоненты,       │             │  (сцены, системы,   │
// │   сервисы)          │ ◄────────── │   игровые объекты)  │
// └─────────────────────┘    emit()   └─────────────────────┘
//
// Ключевые принципы:
// 1. НЕ импортирует Phaser — работает в Angular без зависимости от движка
// 2. Все события типизированы через EventBusEvents из wave.model.ts
// 3. Singleton — один экземпляр на всё приложение
// 4. Angular компоненты отписываются в ngOnDestroy во избежание утечек памяти
// 5. Phaser сцены отписываются в shutdown()
//
// Используется в:
//   Angular: phaser-game.component.ts, все Mission компоненты,
//            MissionHudComponent, RunUpgradePickerComponent,
//            VictoryComponent, DefeatComponent
//   Phaser:  WaveManager.ts, Hero.ts, BaseEnemy.ts, AncientGuardian.ts,
//            RunUpgradeSystem.ts, AbilitySystem.ts, CoinPickup.ts
// ─────────────────────────────────────────────────────────────────────────────

import { EventBusEvents } from '../app/shared/models/wave.model';

// ─────────────────────────────────────────────────────────────────────────────
// Типы для внутреннего использования
// ─────────────────────────────────────────────────────────────────────────────

// Тип callback-функции для конкретного события
type EventCallback<K extends keyof EventBusEvents> =
  EventBusEvents[K] extends void
    ? () => void
    : (data: EventBusEvents[K]) => void;

// Внутренняя структура хранения подписчиков
// Каждый ключ события → Set callback-функций
type EventListeners = {
  [K in keyof EventBusEvents]?: Set<EventCallback<K>>;
};

// ─────────────────────────────────────────────────────────────────────────────
// Типизированный EventBus класс
// ─────────────────────────────────────────────────────────────────────────────
class TypedEventBus {

  private listeners: EventListeners = {};

  // ─── Подписаться на событие ───────────────────────────────────────────────
  // Возвращает функцию отписки — удобно для Angular компонентов:
  // private unsub = EventBus.on('wave_complete', handler);
  // ngOnDestroy() { this.unsub(); }
  on<K extends keyof EventBusEvents>(
    event: K,
    callback: EventCallback<K>
  ): () => void {
    if (!this.listeners[event]) {
      this.listeners[event] = new Set() as EventListeners[K];
    }

    (this.listeners[event] as Set<EventCallback<K>>).add(callback);

    // Возвращаем функцию отписки
    return () => this.off(event, callback);
  }

  // ─── Подписаться один раз (автоматически отписывается после первого вызова)
  // Используется для одноразовых событий: загрузка сцены, завершение анимации
  once<K extends keyof EventBusEvents>(
    event: K,
    callback: EventCallback<K>
  ): () => void {
    const wrapper = ((data: EventBusEvents[K]) => {
      this.off(event, wrapper as EventCallback<K>);
      if (data !== undefined) {
        (callback as (data: EventBusEvents[K]) => void)(data);
      } else {
        (callback as () => void)();
      }
    }) as EventCallback<K>;

    return this.on(event, wrapper);
  }

  // ─── Отписаться от события ────────────────────────────────────────────────
  off<K extends keyof EventBusEvents>(
    event: K,
    callback?: EventCallback<K>
  ): void {
    const eventListeners = this.listeners[event] as Set<EventCallback<K>> | undefined;

    if (!eventListeners) return;

    if (callback) {
      // Удаляем конкретный callback
      eventListeners.delete(callback);

      // Если подписчиков не осталось — удаляем Set для экономии памяти
      if (eventListeners.size === 0) {
        delete this.listeners[event];
      }
    } else {
      // Без callback — удаляем ВСЕХ подписчиков этого события
      delete this.listeners[event];
    }
  }

  // ─── Отправить событие ────────────────────────────────────────────────────
  emit<K extends keyof EventBusEvents>(
    event: K,
    ...args: EventBusEvents[K] extends void ? [] : [EventBusEvents[K]]
  ): void {
    const eventListeners = this.listeners[event] as Set<EventCallback<K>> | undefined;

    if (!eventListeners || eventListeners.size === 0) return;

    const data = args[0] as EventBusEvents[K];

    // Итерируем по копии Set — на случай если callback отписывается изнутри
    for (const callback of [...eventListeners]) {
      try {
        if (data !== undefined) {
          (callback as (data: EventBusEvents[K]) => void)(data);
        } else {
          (callback as () => void)();
        }
      } catch (error) {
        console.error(
          `[EventBus] Error in handler for event "${String(event)}":`,
          error
        );
      }
    }
  }

  // ─── Проверить наличие подписчиков ────────────────────────────────────────
  // Используется для оптимизации: не эмитить события если никто не слушает
  hasListeners<K extends keyof EventBusEvents>(event: K): boolean {
    const eventListeners = this.listeners[event];
    return !!eventListeners && eventListeners.size > 0;
  }

  // ─── Получить количество подписчиков события ─────────────────────────────
  // Используется в тестах и для отладки
  listenerCount<K extends keyof EventBusEvents>(event: K): number {
    return this.listeners[event]?.size ?? 0;
  }

  // ─── Очистить всех подписчиков конкретного события ───────────────────────
  // Phaser Mission сцены вызывают в shutdown() для своих событий
  removeAllListeners<K extends keyof EventBusEvents>(event?: K): void {
    if (event) {
      delete this.listeners[event];
    } else {
      this.listeners = {};
    }
  }

  // ─── Получить список всех активных событий ────────────────────────────────
  // Только для отладки в режиме разработки
  getActiveEvents(): Array<keyof EventBusEvents> {
    return Object.keys(this.listeners) as Array<keyof EventBusEvents>;
  }

  // ─── Отладочный вывод состояния ───────────────────────────────────────────
  // Вызывается из devtools или компонентов при isDev === true
  debug(): void {
    const events = this.getActiveEvents();
    if (events.length === 0) {
      console.log('[EventBus] No active listeners');
      return;
    }
    console.group('[EventBus] Active listeners:');
    for (const event of events) {
      console.log(`  "${String(event)}": ${this.listenerCount(event)} listener(s)`);
    }
    console.groupEnd();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SINGLETON ЭКЗЕМПЛЯР
// Экспортируется как именованный объект — не класс
// Весь проект использует именно этот объект:
//   import { EventBus } from '../EventBus';
//   EventBus.emit('wave_complete', result);
//   EventBus.on('wave_complete', handler);
// ─────────────────────────────────────────────────────────────────────────────
export const EventBus = new TypedEventBus();

// ─────────────────────────────────────────────────────────────────────────────
// Экспортируем тип для использования в других файлах
// Позволяет типизировать параметры функций принимающих EventBus
// ─────────────────────────────────────────────────────────────────────────────
export type { TypedEventBus };

// ─────────────────────────────────────────────────────────────────────────────
// ВСПОМОГАТЕЛЬНЫЙ КЛАСС для Angular компонентов
// Автоматически управляет подписками и отпиской в ngOnDestroy
//
// Использование в Angular компоненте:
//
// export class MissionHudComponent implements OnInit, OnDestroy {
//   private subscriptions = new EventBusSubscriptions();
//
//   ngOnInit() {
//     this.subscriptions.add(
//       EventBus.on('hp_changed', event => this.onHpChanged(event)),
//       EventBus.on('wave_started', event => this.onWaveStarted(event)),
//       EventBus.on('coin_collected', event => this.onCoinCollected(event))
//     );
//   }
//
//   ngOnDestroy() {
//     this.subscriptions.unsubscribeAll();
//   }
// }
// ─────────────────────────────────────────────────────────────────────────────
export class EventBusSubscriptions {

  // Массив функций отписки возвращённых EventBus.on()
  private unsubscribeFns: Array<() => void> = [];

  // Добавить одну или несколько подписок
  add(...unsubscribeFns: Array<() => void>): void {
    this.unsubscribeFns.push(...unsubscribeFns);
  }

  // Отписаться от всех добавленных подписок
  // Вызывается в ngOnDestroy() компонента
  unsubscribeAll(): void {
    for (const unsubscribe of this.unsubscribeFns) {
      unsubscribe();
    }
    this.unsubscribeFns = [];
  }

  // Количество активных подписок (для отладки)
  get count(): number {
    return this.unsubscribeFns.length;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// ВСПОМОГАТЕЛЬНЫЙ КЛАСС для Phaser сцен
// Phaser сцены имеют жизненный цикл create() → update() → shutdown()
// Этот класс привязывает подписки к жизненному циклу сцены автоматически
//
// Использование в Phaser сцене:
//
// export class Mission1Scene extends Phaser.Scene {
//   private eventBus = new SceneEventBus(this);
//
//   create() {
//     this.eventBus.on('run_upgrade_selected', id => this.onUpgradeSelected(id));
//     this.eventBus.on('pause_game', () => this.scene.pause());
//   }
//
//   // shutdown() вызывается Phaser автоматически — отписка происходит сама
// }
// ─────────────────────────────────────────────────────────────────────────────
export class SceneEventBus {

  private unsubscribeFns: Array<() => void> = [];
  private scene: { events: { once: (event: string, fn: () => void) => void } };

  constructor(scene: { events: { once: (event: string, fn: () => void) => void } }) {
    this.scene = scene;

    // Автоматически отписываемся при shutdown сцены
    // Phaser эмитирует 'shutdown' перед уничтожением сцены
    if (this.scene?.events?.once) {
      this.scene.events.once('shutdown', () => {
        this.unsubscribeAll();
      });
    }
  }

  // Подписаться на EventBus событие с автоматической отпиской при shutdown
  on<K extends keyof EventBusEvents>(
    event: K,
    callback: EventCallback<K>
  ): void {
    const unsubscribe = EventBus.on(event, callback);
    this.unsubscribeFns.push(unsubscribe);
  }

  // Явная отписка (если нужно раньше shutdown)
  unsubscribeAll(): void {
    for (const unsubscribe of this.unsubscribeFns) {
      unsubscribe();
    }
    this.unsubscribeFns = [];
  }

  get count(): number {
    return this.unsubscribeFns.length;
  }
}