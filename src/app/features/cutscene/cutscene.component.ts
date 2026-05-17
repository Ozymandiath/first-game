import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import { DialogBoxComponent } from '../../shared/components/dialog-box/dialog-box.component';
import { DialogSequence } from '../../shared/models/dialog.model';
import { ChapterId } from '../../shared/models/chapter.model';
import { AudioService } from '../../core/services/audio.service';
import { GameStateService } from '../../core/services/game-state.service';
import { TranslatePipe } from '../../core/pipes/translate.pipe';
import { CUTSCENES } from './cutscene.data';

@Component({
  selector: 'app-cutscene',
  standalone: true,
  imports: [CommonModule, TranslatePipe, DialogBoxComponent],
  templateUrl: './cutscene.component.html',
  styleUrl: './cutscene.component.scss',
})
export class CutsceneComponent implements OnInit, OnDestroy {
  @ViewChild(DialogBoxComponent) dialogBox?: DialogBoxComponent;

  sequence: DialogSequence | null = null;
  titleKey: string | undefined;
  background = 'radial-gradient(circle at top, #172036 0%, #070b12 100%)';

  private cutsceneId = 'intro';
  private autoplayTimer: number | null = null;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly audioService: AudioService,
    private readonly gameStateService: GameStateService,
  ) {}

  ngOnInit(): void {
    this.cutsceneId = this.route.snapshot.paramMap.get('id') ?? 'intro';
    const cutscene = CUTSCENES[this.cutsceneId] ?? CUTSCENES['intro'];
    this.titleKey = cutscene.titleKey;
    this.sequence = {
      id: cutscene.id,
      context: 'cutscene',
      lines: cutscene.lines,
      skippable: cutscene.skippable,
      autoPlayIntervalMs: cutscene.autoPlayIntervalMs ?? 3500,
      cutsceneBackground: cutscene.background,
      backgroundMusic: cutscene.music,
    };

    if (cutscene.music) {
      this.audioService.playMusic(cutscene.music);
    }

    if (cutscene.autoPlay) {
      // We don't need this setInterval anymore because DialogBoxComponent handles auto-advance
      // based on text length when context is 'cutscene' (which we'll add support for)
    }
  }

  ngOnDestroy(): void {
    if (this.autoplayTimer !== null) {
      window.clearInterval(this.autoplayTimer);
      this.autoplayTimer = null;
    }
  }

  async onCompleted(): Promise<void> {
    if (this.autoplayTimer !== null) {
      window.clearInterval(this.autoplayTimer);
      this.autoplayTimer = null;
    }

    const cutscene = CUTSCENES[this.cutsceneId] ?? CUTSCENES['intro'];
    const action = cutscene.onComplete;

    if (action.type === 'unlock_chapter' && action.chapterId) {
      this.gameStateService.unlockChapter(action.chapterId as ChapterId);
      await this.router.navigate(['/world-map']);
      return;
    }

    if (action.type === 'navigate_to_chapter' && action.chapterId) {
      await this.router.navigate(['/chapter', action.chapterId]);
      return;
    }

    if (action.type === 'navigate_to_map') {
      await this.router.navigate(['/world-map']);
      return;
    }

    if (action.type === 'navigate_to_menu') {
      await this.router.navigate(['/']);
      return;
    }

    await this.router.navigate(['/']);
  }
}
