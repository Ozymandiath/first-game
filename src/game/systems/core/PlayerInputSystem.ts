import Phaser from 'phaser';
import { HeroRuntime } from '../../entities/hero/HeroRuntime';
import { VirtualJoystick } from '../VirtualJoystick';
import { DeviceDetector } from '../../utils/DeviceDetector';
import { AbilitySystem } from '../AbilitySystem';
import { ResolvedAbilityStats } from '../../../app/shared/models/ability.model';

export class PlayerInputSystem {
    private readonly keys: Partial<Record<'W' | 'A' | 'S' | 'D' | 'Q' | 'E', Phaser.Input.Keyboard.Key>> = {};
    private virtualJoystick: VirtualJoystick | null = null;
    private canvasMouseMoveListener: ((event: MouseEvent) => void) | null = null;
    
    private lastPointerX = 512;
    private lastPointerY = 384;
    private dashPreviewLine: Phaser.GameObjects.Graphics | null = null;

    private abilityKeyStates = {
        ability1: { isHeld: false, isReady: true, stats: null as ResolvedAbilityStats | null },
        ability2: { isHeld: false, isReady: true, stats: null as ResolvedAbilityStats | null },
    };

    constructor(
        private readonly scene: Phaser.Scene,
        private readonly arenaBounds: { minX: number; maxX: number; minY: number; maxY: number }
    ) {}

    initialize(): void {
        this.virtualJoystick = new VirtualJoystick(this.scene);

        const canvas = this.scene.game.canvas;
        let lastUpdate = 0;
        const throttleMs = 16;

        this.canvasMouseMoveListener = (event: MouseEvent) => {
            const now = performance.now();
            if (now - lastUpdate < throttleMs) return;
            lastUpdate = now;

            const rect = canvas.getBoundingClientRect();
            const scaleX = canvas.width / rect.width;
            const scaleY = canvas.height / rect.height;
            const canvasX = (event.clientX - rect.left) * scaleX;
            const canvasY = (event.clientY - rect.top) * scaleY;
            this.setPointerFromCanvas(canvasX, canvasY);
        };

        window.addEventListener('mousemove', this.canvasMouseMoveListener);

        this.scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
            if (!pointer.isDown) return;
            this.setPointerFromCanvas(pointer.x, pointer.y);
        });

        if (this.scene.input.keyboard) {
            this.keys.W = this.scene.input.keyboard.addKey('W');
            this.keys.A = this.scene.input.keyboard.addKey('A');
            this.keys.S = this.scene.input.keyboard.addKey('S');
            this.keys.D = this.scene.input.keyboard.addKey('D');
            this.keys.Q = this.scene.input.keyboard.addKey('Q');
            this.keys.E = this.scene.input.keyboard.addKey('E');

            this.keys.Q.on('down', () => this.onAbilityKeyDown('ability1'));
            this.keys.Q.on('up', () => this.onAbilityKeyUp('ability1'));

            this.keys.E.on('down', () => this.onAbilityKeyDown('ability2'));
            this.keys.E.on('up', () => this.onAbilityKeyUp('ability2'));
        }

        this.createDashPreviewGraphics();
    }

    // Callbacks to hook into the main game logic
    public onAbilityCastRequest: ((slot: 'ability1' | 'ability2', targetX: number, targetY: number) => void) | null = null;

    update(hero: HeroRuntime | null): void {
        if (hero) {
            if (this.abilityKeyStates.ability1.isHeld && this.shouldShowDashPreview('ability1')) {
                this.updateDashPreview(hero, 'ability1');
            }

            if (this.abilityKeyStates.ability2.isHeld && this.shouldShowDashPreview('ability2')) {
                this.updateDashPreview(hero, 'ability2');
            }
        }
    }

    updateHeroMovement(hero: HeroRuntime | null): void {
        if (!hero) return;

        let vx = 0;
        let vy = 0;

        if (this.virtualJoystick?.isActive()) {
            const joystickVec = this.virtualJoystick.getVector();
            vx = joystickVec.x;
            vy = joystickVec.y;
        } else {
            if (this.keys.W?.isDown) vy -= 1;
            if (this.keys.S?.isDown) vy += 1;
            if (this.keys.A?.isDown) vx -= 1;
            if (this.keys.D?.isDown) vx += 1;
        }

        if (vx !== 0 || vy !== 0) {
            const len = Math.sqrt(vx * vx + vy * vy);
            const speed = hero.getMoveSpeed();
            hero.body.setVelocity((vx / len) * speed, (vy / len) * speed);
        } else {
            hero.body.setVelocity(0, 0);
        }
    }

    onAbilityKeyDown(slot: 'ability1' | 'ability2'): void {
        const state = this.abilityKeyStates[slot];
        state.isHeld = true;
    }

    onAbilityKeyUp(slot: 'ability1' | 'ability2'): void {
        const state = this.abilityKeyStates[slot];
        state.isHeld = false;

        this.hideDashPreview();

        if (!state.isReady || !state.stats) return;

        if (this.onAbilityCastRequest) {
            this.onAbilityCastRequest(slot, this.lastPointerX, this.lastPointerY);
        }
    }

    setAbilityStats(slot: 'ability1' | 'ability2', stats: ResolvedAbilityStats | null): void {
        this.abilityKeyStates[slot].stats = stats;
        this.abilityKeyStates[slot].isReady = true;
    }

    setAbilityReady(slot: 'ability1' | 'ability2', isReady: boolean): void {
        this.abilityKeyStates[slot].isReady = isReady;
        if (!isReady && this.abilityKeyStates[slot].isHeld) {
            this.hideDashPreview();
        }
    }

    private shouldShowDashPreview(slot: 'ability1' | 'ability2'): boolean {
        const state = this.abilityKeyStates[slot];
        return state.stats?.effectType === 'dash' && state.isReady;
    }

    private createDashPreviewGraphics(): void {
        if (this.dashPreviewLine) {
            this.dashPreviewLine.destroy();
        }
        this.dashPreviewLine = this.scene.add.graphics().setDepth(350).setVisible(false);
    }

    private updateDashPreview(hero: HeroRuntime, slot: 'ability1' | 'ability2'): void {
        if (!this.dashPreviewLine) return;

        const state = this.abilityKeyStates[slot];
        if (!state.isHeld || !state.isReady || !state.stats) return;

        this.dashPreviewLine.setVisible(true);

        const startX = hero.sprite.x;
        const startY = hero.sprite.y;
        const targetX = this.lastPointerX;
        const targetY = this.lastPointerY;

        const angle = Phaser.Math.Angle.Between(startX, startY, targetX, targetY);
        const distanceToCursor = Phaser.Math.Distance.Between(startX, startY, targetX, targetY);

        const maxDashDistance = state.stats.dashDistance || 300;
        const actualDashDistance = Math.min(distanceToCursor, maxDashDistance);

        let endX = startX + Math.cos(angle) * actualDashDistance;
        let endY = startY + Math.sin(angle) * actualDashDistance;

        endX = Phaser.Math.Clamp(endX, this.arenaBounds.minX, this.arenaBounds.maxX);
        endY = Phaser.Math.Clamp(endY, this.arenaBounds.minY, this.arenaBounds.maxY);

        this.dashPreviewLine.clear();
        this.dashPreviewLine.lineStyle(2, 0x44aaff, 0.6);

        const dashLength = 10;
        const gapLength = 8;
        const totalDistance = Phaser.Math.Distance.Between(startX, startY, endX, endY);
        const steps = Math.floor(totalDistance / (dashLength + gapLength));

        for (let i = 0; i < steps; i++) {
            const t1 = (i * (dashLength + gapLength)) / totalDistance;
            const t2 = ((i * (dashLength + gapLength)) + dashLength) / totalDistance;

            const x1 = startX + (endX - startX) * t1;
            const y1 = startY + (endY - startY) * t1;
            const x2 = startX + (endX - startX) * t2;
            const y2 = startY + (endY - startY) * t2;

            this.dashPreviewLine.lineBetween(x1, y1, x2, y2);
        }

        this.dashPreviewLine.fillStyle(0x44aaff, 0.5);
        this.dashPreviewLine.fillCircle(endX, endY, 8);
    }

    private hideDashPreview(): void {
        if (this.dashPreviewLine) {
            this.dashPreviewLine.clear();
            this.dashPreviewLine.setVisible(false);
        }
    }

    private setPointerFromCanvas(canvasX: number, canvasY: number): void {
        const cam = this.scene.cameras.main;
        const world = cam.getWorldPoint(canvasX, canvasY);
        this.lastPointerX = world.x;
        this.lastPointerY = world.y;
    }

    reset(): void {
        this.abilityKeyStates.ability1.isHeld = false;
        this.abilityKeyStates.ability2.isHeld = false;
        this.abilityKeyStates.ability1.stats = null;
        this.abilityKeyStates.ability2.stats = null;
        this.hideDashPreview();
    }

    destroy(): void {
        if (this.canvasMouseMoveListener) {
            window.removeEventListener('mousemove', this.canvasMouseMoveListener);
            this.canvasMouseMoveListener = null;
        }
        this.virtualJoystick?.destroy();
        this.virtualJoystick = null;
        if (this.dashPreviewLine) {
            this.dashPreviewLine.destroy();
            this.dashPreviewLine = null;
        }
    }
}