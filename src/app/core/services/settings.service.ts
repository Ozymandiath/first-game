import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export type GameLanguage = 'ru' | 'en';

export interface GameSettings {
  soundVolume: number;
  musicVolume: number;
  language: GameLanguage;
  autoAttack: boolean;
}

const SETTINGS_STORAGE_KEY = 'murlok.settings.v1';

const DEFAULT_SETTINGS: GameSettings = {
  soundVolume: 80,
  musicVolume: 70,
  language: 'ru',
  autoAttack: true,
};

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly _settings$ = new BehaviorSubject<GameSettings>(this.loadFromStorage());

  readonly settings$: Observable<GameSettings> = this._settings$.asObservable();

  get snapshot(): GameSettings {
    return this._settings$.getValue();
  }

  update(patch: Partial<GameSettings>): void {
    const next: GameSettings = {
      ...this.snapshot,
      ...patch,
      soundVolume: this.normalizeVolume(patch.soundVolume ?? this.snapshot.soundVolume),
      musicVolume: this.normalizeVolume(patch.musicVolume ?? this.snapshot.musicVolume),
      language: (patch.language ?? this.snapshot.language) as GameLanguage,
    };
    this._settings$.next(next);
    this.persist(next);
  }

  setLanguage(language: GameLanguage): void {
    this.update({ language });
  }

  setSoundVolume(volume: number): void {
    this.update({ soundVolume: volume });
  }

  setMusicVolume(volume: number): void {
    this.update({ musicVolume: volume });
  }

  setAutoAttack(enabled: boolean): void {
    this.update({ autoAttack: enabled });
  }

  private normalizeVolume(value: number): number {
    return Math.min(100, Math.max(0, Math.round(value)));
  }

  private loadFromStorage(): GameSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return DEFAULT_SETTINGS;
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        soundVolume: this.normalizeVolume(parsed.soundVolume ?? DEFAULT_SETTINGS.soundVolume),
        musicVolume: this.normalizeVolume(parsed.musicVolume ?? DEFAULT_SETTINGS.musicVolume),
        language: parsed.language === 'en' ? 'en' : 'ru',
        autoAttack: parsed.autoAttack ?? DEFAULT_SETTINGS.autoAttack,
      };
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  private persist(settings: GameSettings): void {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  }
}
