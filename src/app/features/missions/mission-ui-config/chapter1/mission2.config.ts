import { CHAPTER1_DIALOGS } from './chapter1.dialogs';

import { MissionUiConfig } from '../mission-ui-config.types';

export const mission2UiConfig: MissionUiConfig = {
  sceneKey: 'Mission2Scene',

  introDialog: CHAPTER1_DIALOGS[2]?.intro ?? null,
  victoryOutroDialog: CHAPTER1_DIALOGS[2]?.outro ?? null,
  defeatObjective: 'Деревня потеряна. Перегруппируйтесь и попробуйте снова.',

  getWaveStartedObjective: (event) => `Волна ${event.waveNumber}/5: держите периметр деревни.`,
  getWaveCompletedObjective: (event) =>
    event.isLastWave
      ? 'Деревня зачищена. Ищите сведения о Страже.'
      : 'Соберите дроп и готовьтесь к следующей волне.',

  getDialogSequence: (dialogKey) => CHAPTER1_DIALOGS[2]?.inGame?.[dialogKey] ?? null,
};

