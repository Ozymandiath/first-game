import { Injectable } from '@angular/core';
import { distinctUntilChanged, skip } from 'rxjs';

import { ChapterId, ChapterProgress } from '../../shared/models/chapter.model';
import { PlayerData } from '../../shared/models/player.model';
import { GameStateService } from './game-state.service';
import { PlayerService } from './player.service';

interface SaveDataV1 {
  version: 1;
  player: PlayerData;
  chapters: Record<ChapterId, ChapterProgress>;
}

const SAVE_STORAGE_KEY = 'murlok.save.v1';

@Injectable({ providedIn: 'root' })
export class SaveService {
  private initialized = false;

  constructor(
    private readonly playerService: PlayerService,
    private readonly gameStateService: GameStateService,
  ) {}

  load(): void {
    const data = this.readFromStorage();
    this.playerService.initialize(data?.player ?? null);
    this.gameStateService.initialize(data?.chapters ?? null);
    this.initialized = true;
    this.bindAutoSave();
  }

  saveNow(): void {
    if (!this.initialized) return;
    const payload: SaveDataV1 = {
      version: 1,
      player: this.playerService.snapshot,
      chapters: this.gameStateService.snapshot,
    };
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
  }

  clearAll(): void {
    localStorage.removeItem(SAVE_STORAGE_KEY);
    this.playerService.initialize(null);
    this.gameStateService.initialize(null);
    this.saveNow();
  }

  private bindAutoSave(): void {
    this.playerService.player$
      .pipe(skip(1), distinctUntilChanged())
      .subscribe(() => this.saveNow());

    this.gameStateService.chapters$
      .pipe(skip(1), distinctUntilChanged())
      .subscribe(() => this.saveNow());
  }

  private readFromStorage(): SaveDataV1 | null {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<SaveDataV1>;
      if (parsed.version !== 1 || !parsed.player || !parsed.chapters) {
        return null;
      }
      return parsed as SaveDataV1;
    } catch {
      return null;
    }
  }
}
