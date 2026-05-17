import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

import { EventBus } from '../../../game/EventBus';
import { SettingsService } from './settings.service';

@Injectable({ providedIn: 'root' })
export class AudioService {
  private readonly _currentMusic$ = new BehaviorSubject<string | null>(null);
  private readonly _isMusicPaused$ = new BehaviorSubject<boolean>(false);

  readonly currentMusic$: Observable<string | null> = this._currentMusic$.asObservable();
  readonly isMusicPaused$: Observable<boolean> = this._isMusicPaused$.asObservable();

  private musicVolume = 0.7;
  private sfxVolume = 0.8;

  constructor(private readonly settingsService: SettingsService) {
    const settings = this.settingsService.snapshot;
    this.musicVolume = settings.musicVolume / 100;
    this.sfxVolume = settings.soundVolume / 100;

    this.settingsService.settings$.subscribe(next => {
      this.musicVolume = next.musicVolume / 100;
      this.sfxVolume = next.soundVolume / 100;
    });

    EventBus.on('pause_game', () => this.pauseMusic());
    EventBus.on('resume_game', () => this.resumeMusic());
  }

  playMusic(trackKey: string): void {
    this._currentMusic$.next(trackKey);
    this._isMusicPaused$.next(false);
  }

  stopMusic(): void {
    this._currentMusic$.next(null);
    this._isMusicPaused$.next(false);
  }

  pauseMusic(): void {
    if (!this._currentMusic$.getValue()) return;
    this._isMusicPaused$.next(true);
  }

  resumeMusic(): void {
    if (!this._currentMusic$.getValue()) return;
    this._isMusicPaused$.next(false);
  }

  playSfx(_sfxKey: string): void {
    if (this.sfxVolume <= 0) return;
  }

  setMusicVolume(percent: number): void {
    this.settingsService.setMusicVolume(percent);
  }

  setSfxVolume(percent: number): void {
    this.settingsService.setSoundVolume(percent);
  }
}
