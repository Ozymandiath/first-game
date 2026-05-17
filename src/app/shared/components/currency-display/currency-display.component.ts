import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { map } from 'rxjs';

import { TranslatePipe } from '../../../core/pipes/translate.pipe';
import { PlayerService } from '../../../core/services/player.service';

@Component({
  selector: 'app-currency-display',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  templateUrl: './currency-display.component.html',
  styleUrl: './currency-display.component.scss',
})
export class CurrencyDisplayComponent {
  readonly currency$ = this.playerService.player$.pipe(
    map(player => ({
      coins: player.coins,
      crystals: player.crystals,
    })),
  );

  constructor(private readonly playerService: PlayerService) {}
}
