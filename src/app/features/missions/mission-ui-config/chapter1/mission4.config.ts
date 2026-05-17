import { CHAPTER1_DIALOGS } from './chapter1.dialogs';

import { MissionUiConfig } from '../mission-ui-config.types';

export const mission4UiConfig: MissionUiConfig = {
  sceneKey: 'Mission4Scene',

  introDialog: CHAPTER1_DIALOGS[4]?.intro ?? null,
  victoryOutroDialog: CHAPTER1_DIALOGS[4]?.outro ?? null,
  defeatObjective: 'Лес сомкнулся вокруг Мурлока. Попробуйте другой темп.',

  getWaveStartedObjective: (event) => `Усиленная волна ${event.waveNumber}/6: не дайте себя зажать корнями.`,
  getWaveCompletedObjective: (event) =>
    event.isLastWave ? 'Выдержка проверена. Алтарь обнаружен.' : 'Передышка короткая. Приготовьтесь.',

  getDialogSequence: (dialogKey) => CHAPTER1_DIALOGS[4]?.inGame?.[dialogKey] ?? null,
};

