import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { Router } from '@angular/router';

import { TranslatePipe } from '../../core/pipes/translate.pipe';
import { AudioService } from '../../core/services/audio.service';
import { LocalizationService } from '../../core/services/localization.service';
import { GameLanguage, SettingsService } from '../../core/services/settings.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent {
  settings = this.settingsService.snapshot;
  saving = false;

  constructor(
    private readonly settingsService: SettingsService,
    private readonly localizationService: LocalizationService,
    private readonly audioService: AudioService,
    private readonly router: Router,
  ) {}

  async onLanguageChange(language: GameLanguage): Promise<void> {
    if (language === this.settings.language) return;
    this.settings = { ...this.settings, language };
    this.settingsService.setLanguage(language);
    await this.localizationService.setLanguage(language);
  }

  onSoundVolumeChange(value: number): void {
    this.settings = { ...this.settings, soundVolume: value };
    this.audioService.setSfxVolume(value);
  }

  onMusicVolumeChange(value: number): void {
    this.settings = { ...this.settings, musicVolume: value };
    this.audioService.setMusicVolume(value);
  }

  onAutoAttackChange(enabled: boolean): void {
    this.settings = { ...this.settings, autoAttack: enabled };
    this.settingsService.setAutoAttack(enabled);
  }

  async onBack(): Promise<void> {
    await this.router.navigate(['/menu']);
  }
}
