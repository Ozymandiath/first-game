// game/scenes/Preloader.ts
import { Scene } from 'phaser';
import { EventBus } from '../EventBus';

export class Preloader extends Scene
{
  private background!: Phaser.GameObjects.Image;
  private progressBar!: Phaser.GameObjects.Graphics;
  private progressBox!: Phaser.GameObjects.Graphics;
  private loadingText!: Phaser.GameObjects.Text;
  private percentText!: Phaser.GameObjects.Text;
  private assetText!: Phaser.GameObjects.Text;
  private logo!: Phaser.GameObjects.Image;

  constructor()
  {
    super('Preloader');
  }

  init(): void
  {
    this.createLoadingUI();
  }

  preload(): void
  {
    this.load.on('progress', this.onProgress, this);
    this.load.on('fileprogress', this.onFileProgress, this);
    this.load.on('complete', this.onComplete, this);

    // Здесь загружайте реальные ассеты:
    // this.load.atlas('ui-atlas', 'assets/ui/ui.png', 'assets/ui/ui.json');
    // this.load.spritesheet('hero', 'assets/heroes/knight.png', { frameWidth: 64, frameHeight: 64 });

    if (this.load.totalToLoad === 0)
    {
      this.simulateLoading();
    }
  }

  create(): void
  {
    this.createAnimations();

    this.time.delayedCall(400, () =>
    {
      EventBus.emit('loading_progress', 100);
      this.hideUI(() => this.scene.start('Game'));
    });
  }

  private createLoadingUI(): void
  {
    const centerX = 512;
    const centerY = 384;

    this.background = this.add.image(centerX, centerY, 'loading-bg');
    this.logo = this.add.image(centerX, centerY - 100, 'loading-logo').setScale(0.5);

    this.loadingText = this.add.text(centerX, centerY + 40, 'ЗАГРУЗКА', {
      fontFamily: 'Arial',
      fontSize: 24,
      color: '#f0f9ff',
      stroke: '#0b1020',
      strokeThickness: 5,
    }).setOrigin(0.5);

    this.progressBox = this.add.graphics();
    this.progressBox.fillStyle(0x1e293b, 0.9);
    this.progressBox.fillRoundedRect(centerX - 200, centerY + 90, 400, 30, 8);
    this.progressBox.lineStyle(2, 0x475569, 1);
    this.progressBox.strokeRoundedRect(centerX - 200, centerY + 90, 400, 30, 8);

    this.progressBar = this.add.graphics();

    this.percentText = this.add.text(centerX, centerY + 105, '0%', {
      fontFamily: 'Arial',
      fontSize: 18,
      color: '#22c55e',
      stroke: '#0b1020',
      strokeThickness: 3,
    }).setOrigin(0.5);

    this.assetText = this.add.text(centerX, centerY + 145, '', {
      fontFamily: 'Arial',
      fontSize: 12,
      color: '#94a3b8',
    }).setOrigin(0.5);

    this.tweens.add({
      targets: this.loadingText,
      alpha: 0.5,
      duration: 700,
      yoyo: true,
      repeat: -1,
    });
  }

  private onProgress(progress: number): void
  {
    const percent = Math.round(progress * 100);

    this.progressBar.clear();
    this.progressBar.fillStyle(0x22c55e, 1);
    this.progressBar.fillRoundedRect(317, 479, 390 * progress, 20, 6);

    this.percentText.setText(`${percent}%`);
    EventBus.emit('loading_progress', percent);
  }

  private onFileProgress(file: Phaser.Loader.File): void
  {
    this.assetText.setText(`${file.key}`);
  }

  private onComplete(): void
  {
    this.assetText.setText('Готово!');
  }

  private createAnimations(): void
  {
    // Создавайте анимации здесь
  }

  private simulateLoading(): void
  {
    let fakeProgress = 0;
    const fakeFiles = ['ui', 'hero', 'enemies', 'fx', 'sounds'];
    let fileIndex = 0;

    const interval = setInterval(() =>
    {
      fakeProgress += 0.15;
      if (fileIndex < fakeFiles.length)
      {
        this.assetText.setText(fakeFiles[fileIndex]);
        fileIndex++;
      }
      this.onProgress(Math.min(fakeProgress, 1));
      if (fakeProgress >= 1)
      {
        clearInterval(interval);
        this.onComplete();
      }
    }, 150);
  }

  private hideUI(onHidden?: () => void): void
  {
    this.tweens.add({
      targets: [this.background, this.logo, this.loadingText, this.progressBox, this.progressBar, this.percentText, this.assetText],
      alpha: 0,
      duration: 300,
      onComplete: () =>
      {
        this.background.destroy();
        this.logo.destroy();
        this.loadingText.destroy();
        this.progressBox.destroy();
        this.progressBar.destroy();
        this.percentText.destroy();
        this.assetText.destroy();
        onHidden?.();
      },
    });
  }
}