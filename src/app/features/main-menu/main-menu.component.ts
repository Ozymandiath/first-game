import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { combineLatest, map } from 'rxjs';

import { TranslatePipe } from '../../core/pipes/translate.pipe';
import { GameStateService } from '../../core/services/game-state.service';
import { PlayerService } from '../../core/services/player.service';
import { CurrencyDisplayComponent } from '../../shared/components/currency-display/currency-display.component';
import { HeroAvatarComponent } from '../../shared/components/hero-avatar/hero-avatar.component';

@Component({
  selector: 'app-main-menu',
  standalone: true,
  imports: [CommonModule, TranslatePipe, CurrencyDisplayComponent, HeroAvatarComponent],
  templateUrl: './main-menu.component.html',
  styleUrl: './main-menu.component.scss',
})
export class MainMenuComponent {
  readonly vm$ = combineLatest([
    this.playerService.player$,
    this.gameStateService.chapters$,
  ]).pipe(
    map(([player, chapters]) => {
      const chapter1 = chapters[1];
      const missionStatuses = chapter1?.missionStatuses ?? {};
      const hasAnyCompletedMission = Object.values(missionStatuses).includes('completed');
      const isNewPlayer =
        player.level === 1 &&
        player.exp === 0 &&
        player.coins === 0 &&
        player.crystals === 0 &&
        !hasAnyCompletedMission;

      return {
        isNewPlayer,
        playLabelKey: isNewPlayer ? 'ui.play' : 'ui.continue',
      };
    }),
  );

  constructor(
    private readonly router: Router,
    private readonly playerService: PlayerService,
    private readonly gameStateService: GameStateService,
  ) {}

  async onPlay(): Promise<void> {
    const player = this.playerService.snapshot;
    const chapter1 = this.gameStateService.getChapterProgress(1);
    const hasAnyCompletedMission = Object.values(chapter1.missionStatuses).includes('completed');
    const isNewPlayer =
      player.level === 1 &&
      player.exp === 0 &&
      player.coins === 0 &&
      player.crystals === 0 &&
      !hasAnyCompletedMission;

    if (isNewPlayer) {
      await this.router.navigate(['/cutscene', 'intro']);
      return;
    }

    await this.router.navigate(['/chapter', 1]);
  }

  async onOpenMap(): Promise<void> {
    await this.router.navigate(['/world-map']);
  }

  async onOpenUpgrades(): Promise<void> {
    await this.router.navigate(['/upgrades']);
  }

  async onOpenShop(): Promise<void> {
    await this.router.navigate(['/shop']);
  }

  async onOpenSettings(): Promise<void> {
    await this.router.navigate(['/settings']);
  }
}
