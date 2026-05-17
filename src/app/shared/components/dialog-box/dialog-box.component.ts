import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, OnDestroy, OnChanges, SimpleChanges, OnInit } from '@angular/core';

import { DialogLine, DialogSequence } from '../../models/dialog.model';
import { TranslatePipe } from '../../../core/pipes/translate.pipe';

@Component({
  selector: 'app-dialog-box',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  templateUrl: './dialog-box.component.html',
  styleUrl: './dialog-box.component.scss',
})
export class DialogBoxComponent implements OnInit, OnDestroy, OnChanges {
  @Input() sequence: DialogSequence | null = null;
  @Input() visible = true;
  @Output() completed = new EventEmitter<void>();

  currentIndex = 0;
  private autoAdvanceTimer: number | null = null;

  get currentLine(): DialogLine | null {
    return this.sequence?.lines[this.currentIndex] ?? null;
  }

  get canSkip(): boolean {
    return !!this.sequence?.skippable;
  }

  /** Только кат-сцены листаются сами; миссии — кнопка «Далее». */
  get isAutoAdvance(): boolean {
    if (!this.sequence) return false;
    return this.sequence.context === 'cutscene' || this.sequence.context === 'in_game';
  }

  ngOnInit(): void {
    this.setupAutoAdvance();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['sequence']) {
      this.currentIndex = 0;
    }
    if (changes['sequence'] || changes['visible']) {
      this.setupAutoAdvance();
    }
  }

  ngOnDestroy(): void {
    this.clearTimer();
  }

  private clearTimer(): void {
    if (this.autoAdvanceTimer !== null) {
      window.clearTimeout(this.autoAdvanceTimer);
      this.autoAdvanceTimer = null;
    }
  }

  private setupAutoAdvance(): void {
    this.clearTimer();

    if (!this.visible || !this.sequence || !this.currentLine || !this.isAutoAdvance) return;

    const delay = this.currentLine.delayMs
      ?? this.sequence.autoPlayIntervalMs
      ?? 3500;

    this.autoAdvanceTimer = window.setTimeout(() => {
      this.next();
    }, delay);
  }

  next(): void {
    if (!this.sequence) return;

    this.clearTimer();

    if (this.currentIndex >= this.sequence.lines.length - 1) {
      this.completed.emit();
      return;
    }
    this.currentIndex += 1;
    this.setupAutoAdvance();
  }

  skip(): void {
    if (!this.canSkip) return;
    this.clearTimer();
    this.completed.emit();
  }

  reset(): void {
    this.currentIndex = 0;
    this.setupAutoAdvance();
  }
}
