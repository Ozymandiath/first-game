import { EventBus } from '../../EventBus';
import { Scene } from 'phaser';

// Lazy-preloader главы 1. В текущем MVP отмечает готовность и возвращает управление Angular.
export class Chapter1Preloader extends Scene {
  private static loaded = false;

  constructor() {
    super('Chapter1Preloader');
  }

  create(): void {
    if (!Chapter1Preloader.loaded) {
      EventBus.emit('loading_progress', 30);
      EventBus.emit('loading_progress', 65);
      EventBus.emit('loading_progress', 100);
      Chapter1Preloader.loaded = true;
    }
    EventBus.emit('current-scene-ready', this);
  }
}
