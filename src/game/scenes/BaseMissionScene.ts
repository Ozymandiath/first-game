import { Scene } from 'phaser';
import { EventBus, SceneEventBus } from '../EventBus';
import { WaveManagerConfig } from '../../app/shared/models/wave.model';

export abstract class BaseMissionScene extends Scene
{
  protected missionEvents: SceneEventBus | null = null;
  protected missionConfig: WaveManagerConfig | null = null;
  protected isMissionActive = false;

  // Phaser lifecycle: вызывается при запуске сцены
  init(): void
  {
    this.events.once('shutdown', this.onSceneShutdown, this);
    this.events.once('destroy', this.onSceneDestroy, this);
  }

  protected setupMissionRuntimeBridge(): void
  {
    this.isMissionActive = false;
    this.missionEvents = new SceneEventBus(this);

    this.missionEvents.on('start_mission', this.handleStartMission);
    this.missionEvents.on('pause_game', this.handlePauseGame);
    this.missionEvents.on('resume_game', this.handleResumeGame);
    this.missionEvents.on('abort_mission', this.handleAbortMission);

    EventBus.emit('current-scene-ready', this);
  }

  protected handleStartMission = (config: WaveManagerConfig): void =>
  {
    if (this.isMissionActive)
    {
      this.isMissionActive = false;
      this.onMissionAbort();
    }
    this.missionConfig = config;
    this.isMissionActive = true;
    this.onMissionStart(config);
  };

  protected handlePauseGame = (): void => { this.scene.pause(); };

  protected handleResumeGame = (): void =>
  {
    if (this.scene.isPaused()) this.scene.resume();
  };

  protected handleAbortMission = (): void =>
  {
    if (!this.isMissionActive) return;
    this.isMissionActive = false;
    this.onMissionAbort();
  };

  // Обработчик Phaser события shutdown
  private onSceneShutdown(): void
  {
    console.log(`[${this.scene.key}] BaseMissionScene onSceneShutdown`);

    this.missionEvents?.unsubscribeAll();
    this.missionEvents = null;

    this.isMissionActive = false;
    this.missionConfig = null;
  }

  private onSceneDestroy(): void
  {
    console.log(`[${this.scene.key}] BaseMissionScene onSceneDestroy`);
  }

  protected onMissionAbort(): void
  {
    console.log(`[${this.scene.key}] BaseMissionScene onMissionAbort called.`);
  }
  protected abstract onMissionStart(config: WaveManagerConfig): void;
}