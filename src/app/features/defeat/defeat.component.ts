import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { EventBus } from '../../../game/EventBus';
import { ChapterId } from '../../shared/models/chapter.model';
import { MissionDefeatEvent } from '../../shared/models/wave.model';

@Component({
  selector: 'app-defeat',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './defeat.component.html',
  styleUrl: './defeat.component.scss',
})
export class DefeatComponent implements OnInit, OnDestroy {
  lastDefeat: MissionDefeatEvent | null = null;
  private unsubscribe: (() => void) | null = null;

  constructor(
    private readonly router: Router,
    private readonly route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    const missionId = Number(qp.get('missionId'));
    const chapterId = Number(qp.get('chapterId'));
    if (!Number.isNaN(missionId) && !Number.isNaN(chapterId)) {
      this.lastDefeat = {
        missionId,
        chapterId: chapterId as ChapterId,
        statistics: {
          totalEnemiesKilled: 0,
          totalCoinsCollected: Number(qp.get('coins') ?? 0),
          totalDamageTaken: 0,
          totalDamageDealt: 0,
          bestKillStreak: 0,
          currentKillStreak: 0,
          missionStartTime: Date.now(),
          elapsedSeconds: 0,
          enemyKillCounts: {},
          ability1Uses: 0,
          ability2Uses: 0,
          upgradePickCount: 0,
        },
        wavesCompleted: Number(qp.get('wavesCompleted') ?? 0),
        totalWaves: Number(qp.get('totalWaves') ?? 0),
        reason: (qp.get('reason') as 'hero_death' | 'defense_object_destroyed') ?? 'hero_death',
        coinsCollectedDuringRun: Number(qp.get('coins') ?? 0),
        crystalsCollectedDuringRun: Number(qp.get('crystals') ?? 0),
        consolationExp: Number(qp.get('exp') ?? 0),
      };
    }
    this.unsubscribe = EventBus.on('mission_defeat', (event) => {
      this.lastDefeat = event;
    });
  }

  ngOnDestroy(): void {
    this.unsubscribe?.();
  }

  async onRetry(): Promise<void> {
    if (!this.lastDefeat) return;
    await this.router.navigate(['/chapter', this.lastDefeat.chapterId, 'mission', this.lastDefeat.missionId]);
  }

  async onBack(): Promise<void> {
    await this.router.navigate(['/chapter', 1]);
  }
}
