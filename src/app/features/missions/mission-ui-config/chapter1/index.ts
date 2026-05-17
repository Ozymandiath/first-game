import { MissionUiConfig } from '../mission-ui-config.types';

import { mission1UiConfig } from './mission1.config';
import { mission2UiConfig } from './mission2.config';
import { mission3UiConfig } from './mission3.config';
import { mission4UiConfig } from './mission4.config';
import { mission5UiConfig } from './mission5.config';
import { mission6UiConfig } from './mission6.config';

export const CHAPTER1_MISSION_UI_CONFIGS: Record<number, MissionUiConfig> = {
  1: mission1UiConfig,
  2: mission2UiConfig,
  3: mission3UiConfig,
  4: mission4UiConfig,
  5: mission5UiConfig,
  6: mission6UiConfig,
};

