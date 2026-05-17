import { ApplicationConfig, inject, provideAppInitializer, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, withHashLocation } from '@angular/router';

import { LocalizationService } from './core/services/localization.service';
import { routes } from './app.routes';
import { SaveService } from './core/services/save.service';
import { SettingsService } from './core/services/settings.service';
import { GameDataService } from './core/services/game-data.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(),
    provideRouter(routes, withHashLocation()),
    provideAppInitializer(async () => {
      const saveService = inject(SaveService);
      const settingsService = inject(SettingsService);
      const localizationService = inject(LocalizationService);
      const gameDataService = inject(GameDataService);

      saveService.load();
      await localizationService.initialize(settingsService.snapshot.language);
      await gameDataService.initialize();
    }),
  ],
};
