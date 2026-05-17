import { Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges } from "@angular/core";
import Phaser from "phaser";
import StartGame from "../game/main";
import { EventBus } from "../game/EventBus";

@Component({
    selector: 'phaser-game',
    template: '<div id="game-container"></div>',
    standalone: true,
    styles: [`
      :host {
        display: block;
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
      }
      #game-container {
        width: 100%;
        height: 100%;
      }
      #game-container canvas {
        display: block;
        margin: 0 auto;
      }
    `],
})
export class PhaserGame implements OnInit, OnDestroy, OnChanges
{
    @Input() activeScene?: string;
    @Output() currentSceneChange = new EventEmitter<string>();

    scene: Phaser.Scene | null = null;
    game: Phaser.Game | null = null;
    private unsubscribeSceneReady: (() => void) | null = null;
    private unsubscribeSwitchScene: (() => void) | null = null;
    private isSwitchingScene = false;
    private pendingSceneKey: string | null = null;

    ngOnInit()
    {
        this.game = StartGame('game-container');

        this.unsubscribeSceneReady = EventBus.on('current-scene-ready', (scene: Phaser.Scene) =>
        {
            this.scene = scene;
            this.currentSceneChange.emit(scene.scene.key);
            console.log(`[PhaserGame] Scene ready: ${scene.scene.key}`);
        });

        this.unsubscribeSwitchScene = EventBus.on('switch_scene', (sceneKey: string) =>
        {
            this.switchToScene(sceneKey);
        });
    }

    ngOnChanges(changes: SimpleChanges): void
    {
        if (!changes['activeScene']) return;
        const nextScene = changes['activeScene'].currentValue as string | undefined;
        if (!nextScene || !this.game || nextScene === this.scene?.scene.key) return;
        console.log(`[PhaserGame] ngOnChanges detected scene change to: ${nextScene}`);
        this.switchToScene(nextScene);
    }

    ngOnDestroy(): void
    {
        if (this.unsubscribeSceneReady) { this.unsubscribeSceneReady(); this.unsubscribeSceneReady = null; }
        if (this.unsubscribeSwitchScene) { this.unsubscribeSwitchScene(); this.unsubscribeSwitchScene = null; }
        this.destroyGame();
    }

    getScene<TScene extends Phaser.Scene = Phaser.Scene>(): TScene | null
    {
        return this.scene as TScene | null;
    }

    switchToScene(sceneKey: string): boolean
    {
        if (!this.game || !sceneKey)
        {
            console.warn(`[PhaserGame] Cannot switch scene: game not ready`);
            return false;
        }

        if (this.isSwitchingScene)
        {
            this.pendingSceneKey = sceneKey;
            return true;
        }

        this.isSwitchingScene = true;

        // ═══════════════════════════════════════════════════════════════
        // Показываем Preloader overlay
        // ═══════════════════════════════════════════════════════════════
        // EventBus.emit('show_loading', 'Переход...');

        const currentScenes = this.game.scene.getScenes(true)
            .filter(s => s.scene.key !== 'Preloader');

        const activeSceneKey = currentScenes.length > 0 ? currentScenes[0].scene.key : null;

        const startNewScene = () =>
        {
            console.log(`[PhaserGame] Starting scene: ${sceneKey}`);
            const finishSwitch = () =>
            {
                this.isSwitchingScene = false;
                const nextScene = this.pendingSceneKey;
                this.pendingSceneKey = null;
                if (nextScene && nextScene !== sceneKey)
                {
                    this.switchToScene(nextScene);
                }
            };

            const readyUnsub = EventBus.on('current-scene-ready', (scene: unknown) =>
            {
                const readyKey = (scene as { scene?: { key?: string } })?.scene?.key;
                if (readyKey !== sceneKey) return;
                readyUnsub();

                for (const s of currentScenes)
                {
                    if (s.scene.key === sceneKey) continue;
                    if (s.scene.isActive() || s.scene.isPaused())
                    {
                        this.game?.scene.stop(s.scene.key);
                    }
                }
                finishSwitch();
            });

            if (this.game!.scene.isActive(sceneKey) || this.game!.scene.isPaused(sceneKey))
            {
                this.game!.scene.wake(sceneKey);
                this.game!.scene.resume(sceneKey);
                return;
            }

            try
            {
                this.game!.scene.start(sceneKey);
            }
            catch (error)
            {
                readyUnsub();
                console.warn(`[PhaserGame] Failed to start ${sceneKey}`, error);
                finishSwitch();
            }
        };

        if (activeSceneKey === sceneKey)
        {
            // Рестарт
            const scene = this.game.scene.getScene(sceneKey);
            if (scene)
            {
                scene.events.once('shutdown', startNewScene);
                this.game.scene.stop(sceneKey);
            }
        }
        else
        {
            startNewScene();
        }

        return true;
    }

    destroyGame(): void
    {
        if (!this.game) return;
        console.log(`[PhaserGame] Destroying Phaser Game instance.`);
        this.game.scene.getScenes(true).forEach(s => s.scene.stop(s.scene.key));
        this.game.destroy(true);
        this.game = null;
        this.scene = null;
    }
}