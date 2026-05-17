import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

import {
  ChapterId,
  ChapterData,
  ChapterProgress,
  CHAPTERS_DATA,
  createInitialChaptersProgress,
} from '../../shared/models/chapter.model';
import { MissionStatus } from '../../shared/models/mission.model';

@Injectable({ providedIn: 'root' })
export class GameStateService {
  private readonly _chapters$ =
    new BehaviorSubject<Record<ChapterId, ChapterProgress>>(createInitialChaptersProgress());

  readonly chapters$: Observable<Record<ChapterId, ChapterProgress>> = this._chapters$.asObservable();

  get snapshot(): Record<ChapterId, ChapterProgress> {
    return this._chapters$.getValue();
  }

  initialize(saved: Record<ChapterId, ChapterProgress> | null): void {
    this._chapters$.next(saved ?? createInitialChaptersProgress());
  }

  getChapterProgress(chapterId: ChapterId): ChapterProgress {
    return this.snapshot[chapterId];
  }

  getAllChapterProgress(): Array<{
    chapterId: ChapterId;
    data: ChapterData;
    progress: ChapterProgress;
  }> {
    const chapterIds = Object.keys(CHAPTERS_DATA).map(Number) as ChapterId[];
    return chapterIds.map((chapterId) => ({
      chapterId,
      data: CHAPTERS_DATA[chapterId],
      progress: this.snapshot[chapterId],
    }));
  }

  isChapterAccessible(chapterId: ChapterId): boolean {
    const status = this.snapshot[chapterId]?.status;
    return status === 'available' || status === 'completed';
  }

  getChapterMissionStatuses(chapterId: ChapterId): Record<number, MissionStatus> {
    return this.snapshot[chapterId]?.missionStatuses ?? {};
  }

  isMissionAccessible(chapterId: ChapterId, missionId: number): boolean {
    const status = this.getMissionStatus(chapterId, missionId);
    return status === 'available' || status === 'completed';
  }

  getMissionStatus(chapterId: ChapterId, missionId: number): MissionStatus {
    return this.snapshot[chapterId]?.missionStatuses[missionId] ?? 'locked';
  }

  unlockChapter(chapterId: ChapterId): void {
    const current = this.snapshot;
    const chapter = current[chapterId];
    if (!chapter) return;
    if (chapter.status !== 'locked') return;

    const firstMissionId = CHAPTERS_DATA[chapterId].missionIds[0];
    const missionStatuses = { ...chapter.missionStatuses };
    if (firstMissionId) {
      missionStatuses[firstMissionId] = 'available';
    }

    this._chapters$.next({
      ...current,
      [chapterId]: {
        ...chapter,
        status: 'available',
        missionStatuses,
      },
    });
  }

  completeMission(chapterId: ChapterId, missionId: number): void {
    const current = this.snapshot;
    const chapter = current[chapterId];
    if (!chapter) return;

    const missionStatuses = {
      ...chapter.missionStatuses,
      [missionId]: 'completed' as MissionStatus,
    };

    const chapterData = CHAPTERS_DATA[chapterId];
    const missionIndex = chapterData.missionIds.indexOf(missionId);
    if (missionIndex >= 0 && missionIndex < chapterData.missionIds.length - 1) {
      const nextMissionId = chapterData.missionIds[missionIndex + 1];
      if (missionStatuses[nextMissionId] === 'locked') {
        missionStatuses[nextMissionId] = 'available';
      }
    }

    const isBossMission = missionId === chapterData.bossMissionId;
    const updatedChapter: ChapterProgress = {
      ...chapter,
      missionStatuses,
      status: isBossMission ? 'completed' : chapter.status,
      shardCollected: isBossMission ? true : chapter.shardCollected,
    };

    const nextState: Record<ChapterId, ChapterProgress> = {
      ...current,
      [chapterId]: updatedChapter,
    };

    if (isBossMission && chapterData.unlocksChapterId) {
      const nextChapterId = chapterData.unlocksChapterId;
      const nextChapter = nextState[nextChapterId];
      const nextMissionStatuses = { ...nextChapter.missionStatuses };
      const firstMissionId = CHAPTERS_DATA[nextChapterId].missionIds[0];
      if (firstMissionId && !nextMissionStatuses[firstMissionId]) {
        nextMissionStatuses[firstMissionId] = 'available';
      }
      nextState[nextChapterId] = {
        ...nextChapter,
        status: 'available',
        missionStatuses: nextMissionStatuses,
      };
    }

    this._chapters$.next(nextState);
  }
}
