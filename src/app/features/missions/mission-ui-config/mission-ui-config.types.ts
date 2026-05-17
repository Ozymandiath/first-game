import { DialogSequence } from '../../../shared/models/dialog.model';
import { MissionDefeatEvent, MissionVictoryEvent, WaveCompletionResult, WaveStartedEvent } from '../../../shared/models/wave.model';

export type MissionDialogResolver = (dialogKey: string) => DialogSequence | null;

export interface MissionUiConfig {
  /**
   * Phaser-сцена, которую нужно подготовить/включить под миссию.
   */
  sceneKey: string;

  /**
   * Текст подсказки (например, про управление) до старта.
   */
  hintText?: string;

  /**
   * Начальная цель (показывается сразу после загрузки UI).
   */
  initialObjective?: string;

  /**
   * Блокирующий интро-диалог до старта миссии.
   */
  introDialog?: DialogSequence | null;

  /**
   * Блокирующий outro-диалог при победе.
   *
   * Важно: может быть пропущен в некоторых переходах (например, если используется cutscene).
   */
  victoryOutroDialog?: DialogSequence | null;

  /**
   * Текст цели перед переходом на экран поражения (для предпросмотра UI).
   */
  defeatObjective?: string;

  getWaveStartedObjective?: (event: WaveStartedEvent) => string | null;
  getWaveCompletedObjective?: (event: WaveCompletionResult) => string | null;

  /**
   * Соответствие dialogKey -> DialogSequence (из CHAPTER1_DIALOGS[missionId].inGame).
   */
  getDialogSequence?: MissionDialogResolver;

  /**
   * Дополнительные действия перед навигацией на /victory (обычно только под доп. UI).
   * Если нужно, чтобы было 100% data-driven — оставь это пустым и используй victoryOutroDialog.
   */
  onMissionVictoryCustom?: (event: MissionVictoryEvent) => Promise<void> | void;

  onMissionDefeatCustom?: (event: MissionDefeatEvent) => Promise<void> | void;
}

