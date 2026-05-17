import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import { TranslatePipe } from '../../core/pipes/translate.pipe';
import { GameStateService } from '../../core/services/game-state.service';
import { MissionService } from '../../core/services/mission.service';
import { CHAPTERS_DATA, ChapterId } from '../../shared/models/chapter.model';
import { MissionData, MissionStatus } from '../../shared/models/mission.model';

interface ChapterMissionVm {
  missionId: number;
  status: MissionStatus;
  data: MissionData | null;
  isBoss: boolean;
}

@Component({
  selector: 'app-chapter-map',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  templateUrl: './chapter-map.component.html',
  styleUrl: './chapter-map.component.scss',
})
export class ChapterMapComponent implements OnInit {
  chapterId: ChapterId = 1;
  missions: ChapterMissionVm[] = [];
  selectedMission: ChapterMissionVm | null = null;
  comingSoon = false;
  chapterNameKey = 'chapter.1.name';

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly gameStateService: GameStateService,
    private readonly missionService: MissionService,
  ) {}

  async ngOnInit(): Promise<void> {
    const rawChapterId = Number(this.route.snapshot.paramMap.get('chapterId'));
    if (![1, 2, 3, 4, 5].includes(rawChapterId)) {
      await this.router.navigate(['/world-map']);
      return;
    }

    this.chapterId = rawChapterId as ChapterId;
    if (!this.gameStateService.isChapterAccessible(this.chapterId)) {
      await this.router.navigate(['/world-map']);
      return;
    }

    const chapterData = CHAPTERS_DATA[this.chapterId];
    this.chapterNameKey = chapterData.nameKey;

    if (this.chapterId !== 1) {
      this.comingSoon = true;
      return;
    }

    const missionStatuses = this.gameStateService.getChapterMissionStatuses(this.chapterId);
    this.missions = chapterData.missionIds.map((missionId) => {
      const data = this.missionService.getMissionData(this.chapterId, missionId);
      return {
        missionId,
        status: missionStatuses[missionId] ?? 'locked',
        data,
        isBoss: missionId === chapterData.bossMissionId,
      };
    });

    this.selectedMission =
      this.missions.find((m) => m.status === 'available') ??
      this.missions.find((m) => m.status === 'completed') ??
      this.missions[0] ??
      null;
  }

  selectMission(mission: ChapterMissionVm): void {
    this.selectedMission = mission;
  }

  canStartMission(mission: ChapterMissionVm | null): boolean {
    if (!mission || !mission.data) return false;
    return mission.status === 'available' || mission.status === 'completed';
  }

  getMissionStatusLabelKey(status: MissionStatus): string {
    if (status === 'locked') return 'ui.locked';
    if (status === 'completed') return 'ui.completed';
    return 'ui.available';
  }

  async onStartMission(): Promise<void> {
    if (!this.selectedMission || !this.canStartMission(this.selectedMission)) return;
    await this.router.navigate(['/chapter', this.chapterId, 'mission', this.selectedMission.missionId]);
  }

  async onBack(): Promise<void> {
    await this.router.navigate(['/world-map']);
  }
}
