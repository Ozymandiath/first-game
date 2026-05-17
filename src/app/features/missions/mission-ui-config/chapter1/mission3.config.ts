import { CHAPTER1_DIALOGS } from './chapter1.dialogs';

import { MissionUiConfig } from '../mission-ui-config.types';

export const mission3UiConfig: MissionUiConfig = {
  sceneKey: 'Mission3Scene',

  introDialog: CHAPTER1_DIALOGS[3]?.intro ?? null,
  victoryOutroDialog: CHAPTER1_DIALOGS[3]?.outro ?? null,
  defeatObjective: 'Мини-босс оказался сильнее. Пересоберите билд.',

  getWaveStartedObjective: (event) =>
    event.waveNumber === 4
      ? 'Мини-босс на арене. Сосредоточьте огонь на Искажённом Страже.'
      : `Волна ${event.waveNumber}/4: удерживайте дистанцию от дальних атак.`,

  getWaveCompletedObjective: (event) =>
    event.isLastWave ? 'Путь вглубь леса открыт.' : 'Волна зачищена. Готовьтесь к следующей.',

  getDialogSequence: (dialogKey) => CHAPTER1_DIALOGS[3]?.inGame?.[dialogKey] ?? null,
};

