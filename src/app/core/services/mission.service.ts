import { Injectable } from '@angular/core';
import { CHAPTERS_DATA, ChapterId } from '../../shared/models/chapter.model';
import
  {
    MissionData,
    MissionStatus,
    calculateDefeatRewards,
    calculateMissionCoinsReward,
    calculateMissionExpReward,
  } from '../../shared/models/mission.model';
import { WaveManagerConfig, createDefaultSpawnPoints } from '../../shared/models/wave.model';
import { GameStateService } from './game-state.service';
import { PlayerService } from './player.service';
import { GameDataService } from './game-data.service';

@Injectable({ providedIn: 'root' })
export class MissionService
{
  constructor(
    private readonly gameStateService: GameStateService,
    private readonly playerService: PlayerService,
    private readonly gameDataService: GameDataService,
  ) { }

  isValidChapterId(chapterId: number): chapterId is ChapterId
  {
    return [1, 2, 3, 4, 5].includes(chapterId);
  }

  getMissionData(chapterId: ChapterId, missionId: number): MissionData | null
  {
    return this.gameDataService.getMission(chapterId, missionId);
  }

  getMissionStatus(chapterId: ChapterId, missionId: number): MissionStatus
  {
    return this.gameStateService.getMissionStatus(chapterId, missionId);
  }

  canStartMission(chapterId: ChapterId, missionId: number): boolean
  {
    return this.gameStateService.isMissionAccessible(chapterId, missionId);
  }

  createWaveManagerConfig(mission: MissionData): WaveManagerConfig
  {
    const chapterProgress = this.gameStateService.getChapterProgress(mission.chapterId);
    const missionStatus = chapterProgress.missionStatuses[mission.id] ?? 'locked';
    const completionCount = missionStatus === 'completed' ? 1 : 0;
    const difficultyScale = Math.min(1 + completionCount * 0.05, 1.5);
    const playerPayload = this.playerService.getMissionPayload();
    const shouldApplyBlessing = mission.requiresBlessing && playerPayload.blessingActive;
    const payload = this.playerService.getMissionPayload();

    // Извлекаем оружие и абилки из payload
    const abilities = playerPayload.ability1Stats || playerPayload.ability2Stats
      ? {
        ability1: playerPayload.ability1Stats,
        ability2: playerPayload.ability2Stats,
      }
      : undefined;

    return {
      missionId: mission.id,
      chapterId: mission.chapterId,
      waves: mission.waves,
      missionType: mission.type,
      reward: mission.reward,
      applyBlessing: shouldApplyBlessing,
      difficultyScale,
      spawnPoints: createDefaultSpawnPoints(1024, 768),
      defenseObjectConfig: mission.defenseObject
        ? {
          nameKey: mission.defenseObject.nameKey,
          maxHp: mission.defenseObject.maxHp,
          x: 512,
          y: 384,
        }
        : undefined,
      abilities,

      // Передаём статы игрока (мета-апгрейды + скин + оружие)
      playerStats: {
        maxHp: playerPayload.stats.maxHp,
        damage: playerPayload.stats.damage,
        attackSpeed: playerPayload.stats.attackSpeed,
        critChance: playerPayload.stats.critChance,
        critMultiplier: playerPayload.stats.critMultiplier,
        moveSpeed: playerPayload.stats.moveSpeed,
        coinRadius: playerPayload.stats.coinRadius,
        coinMultiplier: playerPayload.stats.coinMultiplier,
      },
      selectedWeaponId: payload.weaponStats.weaponId,
      selectedWeaponUpgradeLevel: payload.weaponStats.upgradeLevel,
    };
  }

  computeVictoryRewards(chapterId: ChapterId, missionId: number):
    {
      coinsReward: number;
      expReward: number;
    }
  {
    const mission = this.getMissionData(chapterId, missionId);
    if (!mission) return { coinsReward: 0, expReward: 0 };

    const isFirstCompletion = this.getMissionStatus(chapterId, missionId) !== 'completed';
    return {
      coinsReward: calculateMissionCoinsReward(mission.reward, isFirstCompletion),
      expReward: calculateMissionExpReward(mission.reward, isFirstCompletion),
    };
  }

  computeDefeatExp(chapterId: ChapterId, missionId: number, wavesCompleted: number): number
  {
    const mission = this.getMissionData(chapterId, missionId);
    if (!mission) return 0;
    return calculateDefeatRewards(mission.reward, wavesCompleted, mission.waves.length).exp;
  }

  getChapterMissionIds(chapterId: ChapterId): number[]
  {
    return CHAPTERS_DATA[chapterId]?.missionIds ?? [];
  }
}