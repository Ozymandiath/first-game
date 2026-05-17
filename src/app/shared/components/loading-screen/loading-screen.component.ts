// app/core/components/loading-screen/loading-screen.component.ts
import { CommonModule } from '@angular/common';
import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { TranslatePipe } from '../../../core/pipes/translate.pipe';
import { EventBus } from '../../../../game/EventBus';

@Component({
  selector: 'app-loading-screen',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  templateUrl: './loading-screen.component.html',
  styleUrl: './loading-screen.component.scss',
})
export class LoadingScreenComponent implements OnInit, OnDestroy
{
  @Input() visible = true;

  progress = 0;
  currentTipIndex = 0;

  readonly tips = [
    'loading.tip_1',
    'loading.tip_2',
    'loading.tip_3',
    'loading.tip_4',
    'loading.tip_5',
    'loading.tip_6',
    'loading.tip_7',
    'loading.tip_8',
  ];

  private tipTimerId: number | null = null;
  private unsubscribeLoadingProgress: (() => void) | null = null;

  ngOnInit(): void
  {
    this.unsubscribeLoadingProgress = EventBus.on('loading_progress', (value) =>
    {
      this.progress = Math.max(0, Math.min(100, Math.round(value)));

      // Автоматически скрываем при 100%
      if (this.progress >= 100)
      {
        setTimeout(() =>
        {
          this.visible = false;
        }, 600);
      }
    });

    this.tipTimerId = window.setInterval(() =>
    {
      this.currentTipIndex = (this.currentTipIndex + 1) % this.tips.length;
    }, 5000);
  }

  ngOnDestroy(): void
  {
    if (this.unsubscribeLoadingProgress)
    {
      this.unsubscribeLoadingProgress();
      this.unsubscribeLoadingProgress = null;
    }
    if (this.tipTimerId !== null)
    {
      window.clearInterval(this.tipTimerId);
      this.tipTimerId = null;
    }
  }
}