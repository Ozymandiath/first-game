import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { EventBus } from '../../../game/EventBus';
import { ChapterId } from '../../shared/models/chapter.model';
import { MissionVictoryEvent } from '../../shared/models/wave.model';

@Component({
  selector: 'app-victory',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './victory.component.html',
  styleUrl: './victory.component.scss',
})
export class VictoryComponent implements OnInit, OnDestroy {
  lastVictory: MissionVictoryEvent | null = null;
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
      this.lastVictory = {
        missionId,
        chapterId: chapterId as ChapterId,
        statistics: {
          totalEnemiesKilled: Number(qp.get('kills') ?? 0),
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
        coinsEarned: Number(qp.get('coins') ?? 0),
        crystalsCollectedDuringRun: Number(qp.get('crystals') ?? 0),
        expEarned: Number(qp.get('exp') ?? 0),
        isFirstCompletion: false,
        blessingGranted: false,
      };
    }
    this.unsubscribe = EventBus.on('mission_victory', (event) => {
      this.lastVictory = event;
    });
  }

  ngOnDestroy(): void {
    this.unsubscribe?.();
  }

  async onBack(): Promise<void> {
    await this.router.navigate(['/chapter', 1]);
  }
}
