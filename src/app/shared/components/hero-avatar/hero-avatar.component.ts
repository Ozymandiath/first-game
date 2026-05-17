import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { map } from 'rxjs';

import { TranslatePipe } from '../../../core/pipes/translate.pipe';
import { PlayerService } from '../../../core/services/player.service';

@Component({
  selector: 'app-hero-avatar',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  templateUrl: './hero-avatar.component.html',
  styleUrl: './hero-avatar.component.scss',
})
export class HeroAvatarComponent {
  readonly hero$ = this.playerService.player$.pipe(
    map(player => ({
      level: player.level,
      skinId: player.selectedSkinId,
    })),
  );

  constructor(private readonly playerService: PlayerService) {}
}
