import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { map } from 'rxjs';

import { TranslatePipe } from '../../core/pipes/translate.pipe';
import { GameStateService } from '../../core/services/game-state.service';
import { ChapterId } from '../../shared/models/chapter.model';

@Component({
  selector: 'app-world-map',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  templateUrl: './world-map.component.html',
  styleUrl: './world-map.component.scss',
})
export class WorldMapComponent {
  readonly chapters$ = this.gameStateService.chapters$.pipe(
    map(() => this.gameStateService.getAllChapterProgress()),
  );

  constructor(
    private readonly gameStateService: GameStateService,
    private readonly router: Router,
  ) {}

  async onChapterClick(chapterId: ChapterId): Promise<void> {
    if (!this.gameStateService.isChapterAccessible(chapterId)) return;
    await this.router.navigate(['/chapter', chapterId]);
  }

  async onBack(): Promise<void> {
    await this.router.navigate(['/menu']);
  }
}
