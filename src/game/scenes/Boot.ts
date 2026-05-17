// game/scenes/Boot.ts
import { Scene } from 'phaser';

export class Boot extends Scene
{
  constructor()
  {
    super('Boot');
  }

  preload(): void
  {
    // ═══════════════════════════════════════════════════════════════
    // ЗАГРУЖАЕМ ТОЛЬКО АССЕТЫ ДЛЯ ЭКРАНА ЗАГРУЗКИ
    // Это должны быть ЛЁГКИЕ файлы (логотип, фон)
    // ═══════════════════════════════════════════════════════════════

    // Если у вас есть реальные файлы — раскомментируйте:
    // this.load.image('loading-logo', 'assets/ui/logo.png');
    // this.load.image('loading-bg', 'assets/ui/loading-bg.jpg');
    
    // Если используете кастомный шрифт для Preloader'а:
    // this.load.bitmapFont('loading-font', 'assets/fonts/loading.png', 'assets/fonts/loading.xml');

    console.log('[Boot] Loading Preloader assets...');
  }

  create(): void
  {
    console.log('[Boot] Creating fallback textures...');

    // ═══════════════════════════════════════════════════════════════
    // СОЗДАЁМ FALLBACK ТЕКСТУРЫ (если реальных файлов нет)
    // ═══════════════════════════════════════════════════════════════
    this.createFallbackTextures();

    // Сразу переходим в Preloader
    console.log('[Boot] Starting Preloader...');
    this.scene.start('Preloader');
  }

  private createFallbackTextures(): void
  {
    // ─── Фон для Preloader'а ─────────────────────────────────────
    if (!this.textures.exists('loading-bg'))
    {
      const bg = this.add.graphics();
      bg.fillGradientStyle(0x0f172a, 0x0f172a, 0x1e293b, 0x1e293b, 1);
      bg.fillRect(0, 0, 1024, 768);
      bg.generateTexture('loading-bg', 1024, 768);
      bg.destroy();
    }

    // ─── Логотип для Preloader'а ─────────────────────────────────
    if (!this.textures.exists('loading-logo'))
    {
      const logo = this.add.graphics();
      
      // Внешний круг
      logo.fillStyle(0x22c55e, 1);
      logo.fillCircle(210, 70, 55);
      
      // Внутренний круг
      logo.fillStyle(0x0b1020, 1);
      logo.fillCircle(210, 70, 45);
      
      // Акцент
      logo.fillStyle(0x22c55e, 1);
      logo.fillCircle(210, 70, 25);
      
      // Обводка
      logo.lineStyle(4, 0x064e3b, 1);
      logo.strokeCircle(210, 70, 55);
      
      logo.generateTexture('loading-logo', 420, 140);
      logo.destroy();
    }

    // ─── Фоновая текстура (для игры) ─────────────────────────────
    if (!this.textures.exists('background'))
    {
      const bg = this.add.graphics();
      bg.fillGradientStyle(0x0f172a, 0x1e293b, 0x1f2937, 0x111827, 1);
      bg.fillRect(0, 0, 1024, 768);
      bg.generateTexture('background', 1024, 768);
      bg.destroy();
    }

    // ─── Звезда (пример иконки) ───────────────────────────────────
    if (!this.textures.exists('star'))
    {
      const star = this.add.graphics();
      star.fillStyle(0xfacc15, 1);
      star.fillCircle(16, 16, 14);
      star.lineStyle(2, 0xf59e0b, 1);
      star.strokeCircle(16, 16, 14);
      star.generateTexture('star', 32, 32);
      star.destroy();
    }

    console.log('[Boot] Fallback textures created');
  }
}