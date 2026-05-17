import Phaser from 'phaser';

export class DamageNumber {
  constructor(private readonly scene: Phaser.Scene) {}

  show(x: number, y: number, amount: number, isCrit = false): void {
    const text = this.scene.add.text(x, y, `${Math.round(amount)}`, {
      fontFamily: 'Arial',
      fontSize: isCrit ? 22 : 16,
      color: isCrit ? '#fde047' : '#f87171',
      stroke: '#111827',
      strokeThickness: 3,
    }).setDepth(520);
    
    this.scene.tweens.add({
      targets: text,
      y: y - 22,
      alpha: 0,
      duration: 420,
      onComplete: () => text.destroy(),
    });
  }

  // Синий урон от компаньона
  showCompanion(x: number, y: number, amount: number): void {
    const text = this.scene.add.text(x, y, `${Math.round(amount)}`, {
      fontFamily: 'Arial',
      fontSize: 14,
      color: '#60a5fa', // Синий для компаньона
      stroke: '#1e3a8a',
      strokeThickness: 3,
    }).setDepth(520);
    
    this.scene.tweens.add({
      targets: text,
      y: y - 22,
      alpha: 0,
      duration: 420,
      onComplete: () => text.destroy(),
    });
  }

  // Зелёный урон от взрыва
  showExplosion(x: number, y: number, amount: number): void {
    const text = this.scene.add.text(x, y, `${Math.round(amount)}`, {
      fontFamily: 'Arial',
      fontSize: 15,
      color: '#f97316', // Оранжевый для взрыва
      stroke: '#7c2d12',
      strokeThickness: 3,
    }).setDepth(520);
    
    this.scene.tweens.add({
      targets: text,
      y: y - 22,
      alpha: 0,
      duration: 420,
      onComplete: () => text.destroy(),
    });
  }
}