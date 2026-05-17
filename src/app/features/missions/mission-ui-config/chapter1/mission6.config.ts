import { CHAPTER1_DIALOGS } from './chapter1.dialogs';

import { MissionUiConfig } from '../mission-ui-config.types';

export const mission6UiConfig: MissionUiConfig = {
  sceneKey: 'Mission6BossScene',

  introDialog: CHAPTER1_DIALOGS[6]?.intro ?? null,
  victoryOutroDialog: CHAPTER1_DIALOGS[6]?.outro ?? null,
  defeatObjective: 'Страж не пал. Используйте благословение и попробуйте снова.',

  getWaveStartedObjective: (event) => `Фаза ${event.waveNumber}: следите за атаками босса.`,
  getWaveCompletedObjective: (event) =>
    event.isLastWave ? 'Страж ослаблен. Завершайте бой.' : 'Фаза пройдена. Босс меняет поведение.',

  getDialogSequence: (dialogKey) => CHAPTER1_DIALOGS[6]?.inGame?.[dialogKey] ?? null,
};

