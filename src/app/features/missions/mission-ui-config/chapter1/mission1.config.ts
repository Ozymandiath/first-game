import { CHAPTER1_DIALOGS } from './chapter1.dialogs';

import { MissionUiConfig } from '../mission-ui-config.types';

export const mission1UiConfig: MissionUiConfig = {
  sceneKey: 'Mission1Scene',
  hintText: 'Первый след: зачисти 3 волны на окраине леса и найди следы осколка.',
  initialObjective: 'Войдите в лес и уничтожьте первую волну теневых зверей.',

  introDialog: CHAPTER1_DIALOGS[1]?.intro ?? null,
  victoryOutroDialog: CHAPTER1_DIALOGS[1]?.outro ?? null,
  defeatObjective: 'Отступление. Подготовьте билд и попробуйте снова.',

  getWaveStartedObjective: (event) => {
    if (event.waveNumber === 1) return 'Волна 1/3: удерживайте дистанцию и расчищайте окраину леса.';
    if (event.waveNumber === 2) return 'Волна 2/3: появились вороны-тени, не давайте им окружать Мурлока.';
    if (event.waveNumber === 3) return 'Волна 3/3: финальный нажим. Уничтожьте стаю и найдите след осколка.';
    return null;
  },

  getWaveCompletedObjective: (event) => {
    return event.isLastWave
      ? 'След осколка обнаружен. Подготовьтесь к возвращению на карту главы.'
      : 'Соберите дроп и приготовьтесь к следующей волне.';
  },
};

