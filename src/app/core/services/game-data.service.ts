import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ChapterId } from '../../shared/models/chapter.model';
import { BossData, EnemyData, EnemyType, setBossRegistry, setEnemyRegistry } from '../../shared/models/enemy.model';
import { MissionData } from '../../shared/models/mission.model';

@Injectable({ providedIn: 'root' })
export class GameDataService {
  private readonly missionsByChapter = new Map<ChapterId, MissionData[]>();
  private initialized = false;

  constructor(private readonly http: HttpClient) {}

  async initialize(): Promise<void> {
    const [missions, enemyRegistry, bossRegistry] = await Promise.all([
      firstValueFrom(this.http.get<MissionData[]>('assets/data/missions/chapter1_missions.json')),
      firstValueFrom(this.http.get<Record<EnemyType, EnemyData>>('assets/data/enemies/chapter1_enemies.json')),
      firstValueFrom(this.http.get<Record<string, BossData>>('assets/data/enemies/bosses.json')),
    ]);

    this.missionsByChapter.set(1, missions);
    setEnemyRegistry(enemyRegistry);
    setBossRegistry(bossRegistry);
    this.initialized = true;
  }

  getMission(chapterId: ChapterId, missionId: number): MissionData | null {
    this.assertInitialized();
    return this.getMissions(chapterId).find((mission) => mission.id === missionId) ?? null;
  }

  getMissions(chapterId: ChapterId): MissionData[] {
    this.assertInitialized();
    return this.missionsByChapter.get(chapterId) ?? [];
  }

  private assertInitialized(): void {
    if (!this.initialized) {
      throw new Error('GameDataService не инициализирован. Вызовите initialize() через APP_INITIALIZER.');
    }
  }
}
