// game/systems/VirtualJoystick.ts
import Phaser from 'phaser';
import { DeviceDetector } from '../utils/DeviceDetector';

export interface JoystickVector
{
  x: number;
  y: number;
}

export class VirtualJoystick
{
  private readonly enabled: boolean;
  private pointerId: number | null = null;
  private origin: Phaser.Math.Vector2 | null = null;
  private current: Phaser.Math.Vector2 | null = null;
  private readonly sceneUpdateListener: () => void;
  private readonly pointerDownHandler: (pointer: Phaser.Input.Pointer) => void;
  private readonly pointerMoveHandler: (pointer: Phaser.Input.Pointer) => void;
  private readonly pointerUpHandler: (pointer: Phaser.Input.Pointer) => void;
  private readonly pointerCancelHandler: (pointer: Phaser.Input.Pointer) => void;
  private readonly resizeHandler: () => void;

  private joystickBase: Phaser.GameObjects.Arc | null = null;
  private joystickKnob: Phaser.GameObjects.Arc | null = null;
  private innerGlow: Phaser.GameObjects.Arc | null = null;
  private readonly maxRadius = 70;

  private activationZone: Phaser.Geom.Rectangle;

  constructor(private readonly scene: Phaser.Scene)
  {
    this.enabled = DeviceDetector.prefersTouchControls;
    this.activationZone = new Phaser.Geom.Rectangle(0, 0, 0, 0);
    this.sceneUpdateListener = () =>
    {
      if (this.joystickKnob && this.innerGlow && this.innerGlow.visible)
      {
        this.innerGlow.setPosition(this.joystickKnob.x, this.joystickKnob.y);
      }
    };
    this.pointerDownHandler = (pointer) =>
    {
      if (this.pointerId !== null) return;
      if (!this.activationZone.contains(pointer.x, pointer.y)) return;

      this.pointerId = pointer.id;
      this.origin = new Phaser.Math.Vector2(pointer.x, pointer.y);
      this.current = this.origin.clone();

      if (this.joystickBase && this.joystickKnob && this.innerGlow)
      {
        this.joystickBase.setPosition(pointer.x, pointer.y).setVisible(true).setAlpha(0);
        this.joystickKnob.setPosition(pointer.x, pointer.y).setVisible(true).setAlpha(0);
        this.innerGlow.setPosition(pointer.x, pointer.y).setVisible(true).setAlpha(0);

        this.scene.tweens.add({
          targets: [this.joystickBase, this.joystickKnob, this.innerGlow],
          alpha: 1,
          duration: 100,
        });
      }
    };
    this.pointerMoveHandler = (pointer) =>
    {
      if (this.pointerId !== pointer.id || !this.origin) return;

      this.current = new Phaser.Math.Vector2(pointer.x, pointer.y);

      if (this.joystickKnob && this.joystickBase)
      {
        const delta = this.current.clone().subtract(this.origin);
        const distance = Math.min(delta.length(), this.maxRadius);
        const angle = Math.atan2(delta.y, delta.x);

        this.joystickKnob.setPosition(
          this.joystickBase.x + Math.cos(angle) * distance,
          this.joystickBase.y + Math.sin(angle) * distance
        );
      }
    };
    this.pointerUpHandler = (pointer) =>
    {
      if (this.pointerId !== pointer.id) return;
      this.reset();
    };
    this.pointerCancelHandler = (pointer) =>
    {
      if (this.pointerId !== pointer.id) return;
      this.reset();
    };
    this.resizeHandler = () => this.updateActivationZone();

    if (this.enabled)
    {
      this.updateActivationZone();
      this.createVisuals();
      this.setupListeners();
      console.log('[VirtualJoystick] Enabled');
    }
  }

  private createVisuals(): void
  {
    this.joystickBase = this.scene.add
      .circle(0, 0, this.maxRadius, 0x1e293b, 0.6)
      .setStrokeStyle(4, 0x475569, 0.9)
      .setDepth(9998)
      .setVisible(false)
      .setScrollFactor(0);

    this.joystickKnob = this.scene.add
      .circle(0, 0, 35, 0x22c55e, 0.85)
      .setStrokeStyle(4, 0x064e3b, 1)
      .setDepth(9999)
      .setVisible(false)
      .setScrollFactor(0);

    this.innerGlow = this.scene.add
      .circle(0, 0, 25, 0xffffff, 0.3)
      .setDepth(9999)
      .setVisible(false)
      .setScrollFactor(0);

    this.scene.events.on('update', this.sceneUpdateListener);
  }

  private setupListeners(): void
  {
    this.scene.input.on('pointerdown', this.pointerDownHandler);
    this.scene.input.on('pointermove', this.pointerMoveHandler);
    this.scene.input.on('pointerup', this.pointerUpHandler);
    this.scene.input.on('pointerupoutside', this.pointerUpHandler);
    this.scene.input.on('pointercancel', this.pointerCancelHandler);
    this.scene.scale.on('resize', this.resizeHandler);
  }

  private updateActivationZone(): void
  {
    const gameSize = this.scene.scale.gameSize;
    // Restrict joystick to the left half of the screen
    this.activationZone = new Phaser.Geom.Rectangle(0, 0, gameSize.width / 2, gameSize.height);
  }

  private reset(): void
  {
    this.pointerId = null;
    this.origin = null;
    this.current = null;

    if (this.joystickBase && this.joystickKnob && this.innerGlow)
    {
      this.scene.tweens.add({
        targets: [this.joystickBase, this.joystickKnob, this.innerGlow],
        alpha: 0,
        duration: 150,
        onComplete: () =>
        {
          this.joystickBase?.setVisible(false);
          this.joystickKnob?.setVisible(false);
          this.innerGlow?.setVisible(false);
        },
      });
    }
  }

  getVector(): JoystickVector
  {
    if (!this.enabled || !this.origin || !this.current)
    {
      return { x: 0, y: 0 };
    }

    const delta = this.current.clone().subtract(this.origin);
    const distance = Math.min(delta.length(), this.maxRadius);
    const normalized = delta.normalize();
    const strength = distance / this.maxRadius;

    return {
      x: Number.isFinite(normalized.x) ? normalized.x * strength : 0,
      y: Number.isFinite(normalized.y) ? normalized.y * strength : 0,
    };
  }

  isActive(): boolean
  {
    return this.enabled && this.pointerId !== null;
  }

  isEnabled(): boolean
  {
    return this.enabled;
  }

  destroy(): void
  {
    this.scene.input.off('pointerdown', this.pointerDownHandler);
    this.scene.input.off('pointermove', this.pointerMoveHandler);
    this.scene.input.off('pointerup', this.pointerUpHandler);
    this.scene.input.off('pointerupoutside', this.pointerUpHandler);
    this.scene.input.off('pointercancel', this.pointerCancelHandler);
    this.scene.scale.off('resize', this.resizeHandler);
    this.scene.events.off('update', this.sceneUpdateListener);

    this.joystickBase?.destroy();
    this.joystickKnob?.destroy();
    this.innerGlow?.destroy();
    this.reset();
  }
}