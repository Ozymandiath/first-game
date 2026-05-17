import { Game, MissionRuntimeProfile } from '../Game';
import { WaveManagerConfig } from '../../../app/shared/models/wave.model';

export class Mission1Scene extends Game
{
  constructor()
  {
    super('Mission1Scene');
  }

  protected override getMissionRuntimeProfile(_config: WaveManagerConfig): MissionRuntimeProfile
  {
    return {
      title: 'Глава 1 • Миссия 1: Первый след',
      flavorText: 'Окраина леса. Базовое знакомство с волнами и автоатакой.',
      heroHpBonus: 3,
      heroDamageMultiplier: 1,
      enemySpeedMultiplier: 0.95
    };
  }
}