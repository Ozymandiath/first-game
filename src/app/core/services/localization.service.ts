import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

import { GameLanguage } from './settings.service';

type Dictionary = Record<string, unknown>;

@Injectable({ providedIn: 'root' })
export class LocalizationService {
  private readonly dictionaries = new Map<GameLanguage, Dictionary>();
  private readonly _language$ = new BehaviorSubject<GameLanguage>('ru');

  readonly language$: Observable<GameLanguage> = this._language$.asObservable();

  get language(): GameLanguage {
    return this._language$.getValue();
  }

  async initialize(language: GameLanguage = 'ru'): Promise<void> {
    await this.loadLanguage('ru');
    if (language !== 'ru') {
      await this.loadLanguage(language);
    }
    this._language$.next(language);
  }

  async setLanguage(language: GameLanguage): Promise<void> {
    await this.loadLanguage(language);
    this._language$.next(language);
  }

  translate(key: string, params?: Record<string, string | number>): string {
    const active = this.getValueByKey(this.dictionaries.get(this.language), key);
    const fallback = this.getValueByKey(this.dictionaries.get('ru'), key);
    const raw = active ?? fallback ?? key;
    return this.applyParams(raw, params);
  }

  t(key: string, params?: Record<string, string | number>): string {
    return this.translate(key, params);
  }

  private async loadLanguage(language: GameLanguage): Promise<void> {
    if (this.dictionaries.has(language)) return;

    const response = await fetch(`assets/i18n/${language}.json`);
    if (!response.ok) {
      throw new Error(`Cannot load locale: ${language}`);
    }
    const dictionary = (await response.json()) as Dictionary;
    this.dictionaries.set(language, dictionary);
  }

  private getValueByKey(dictionary: Dictionary | undefined, key: string): string | null {
    if (!dictionary) return null;
    const parts = key.split('.');
    let current: unknown = dictionary;
    for (const part of parts) {
      if (!current || typeof current !== 'object' || !(part in (current as Record<string, unknown>))) {
        return null;
      }
      current = (current as Record<string, unknown>)[part];
    }
    return typeof current === 'string' ? current : null;
  }

  private applyParams(template: string, params?: Record<string, string | number>): string {
    if (!params) return template;
    return template.replace(/\{\{(\w+)\}\}/g, (_m, key) => String(params[key] ?? `{{${key}}}`));
  }
}
