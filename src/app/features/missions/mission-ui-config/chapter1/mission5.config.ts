import { CHAPTER1_DIALOGS } from './chapter1.dialogs';

import { MissionUiConfig } from '../mission-ui-config.types';

export const mission5UiConfig: MissionUiConfig = {
  sceneKey: 'Mission5Scene',

  introDialog: CHAPTER1_DIALOGS[5]?.intro ?? null,
  victoryOutroDialog: CHAPTER1_DIALOGS[5]?.outro ?? null,
  defeatObjective: 'Алтарь пал. Нужна более жесткая оборона.',

  getWaveStartedObjective: (event) => `Оборона алтаря: волна ${event.waveNumber}/7.`,
  getWaveCompletedObjective: (event) =>
    event.isLastWave
      ? 'Благословение получено. Путь к финальному бою открыт.'
      : 'Позиция удержана. Готовьтесь к следующему штурму.',

  getDialogSequence: (dialogKey) => CHAPTER1_DIALOGS[5]?.inGame?.[dialogKey] ?? null,
};

