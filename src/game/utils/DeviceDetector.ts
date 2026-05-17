// game/utils/DeviceDetector.ts

/**
 * Определение типа устройства пользователя
 * Singleton утилита для всего проекта
 */
export class DeviceDetector
{
  private static _isMobile: boolean | null = null;
  private static _isTouch: boolean | null = null;
  private static _hasFinePointer: boolean | null = null;

  /**
   * Проверяет User Agent на наличие мобильных маркеров
   */
  static get isMobile(): boolean
  {
    if (this._isMobile === null)
    {
      this._isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
        navigator.userAgent
      );
    }
    return this._isMobile;
  }

  /**
   * Проверяет поддержку touch событий
   */
  static get isTouch(): boolean
  {
    if (this._isTouch === null)
    {
      this._isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    }
    return this._isTouch;
  }

  /**
   * Десктопное устройство (ни мобилка, ни тач)
   */
  static get isDesktop(): boolean
  {
    return !this.isMobile && !this.isTouch;
  }

  /**
   * Любое touch-устройство (мобилка или планшет)
   */
  static get isMobileOrTouch(): boolean
  {
    return this.isMobile || this.isTouch;
  }

  /**
   * Точное указывающее устройство (мышь/трекпад).
   * Используется для UI-подсказок и гибридных устройств.
   */
  static get hasFinePointer(): boolean
  {
    if (this._hasFinePointer === null)
    {
      this._hasFinePointer = typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: fine)').matches
        : false;
    }
    return this._hasFinePointer;
  }

  /**
   * true => интерфейс должен показывать touch-контролы как основной режим.
   */
  static get prefersTouchControls(): boolean
  {
    return this.isMobile || (this.isTouch && !this.hasFinePointer);
  }

  /**
   * Определяет ориентацию экрана
   */
  static get isPortrait(): boolean
  {
    return window.innerHeight > window.innerWidth;
  }

  static get isLandscape(): boolean
  {
    return window.innerWidth > window.innerHeight;
  }
}