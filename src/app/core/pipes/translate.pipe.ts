import { ChangeDetectorRef, DestroyRef, Pipe, PipeTransform, inject } from '@angular/core';

import { LocalizationService } from '../services/localization.service';

@Pipe({
  name: 'translate',
  standalone: true,
  pure: false,
})
export class TranslatePipe implements PipeTransform {
  private readonly localizationService = inject(LocalizationService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  private readonly unsubscribe: () => void;

  constructor() {
    const subscription = this.localizationService.language$.subscribe(() => {
      this.cdr.markForCheck();
    });
    this.unsubscribe = () => subscription.unsubscribe();
    this.destroyRef.onDestroy(this.unsubscribe);
  }

  transform(key: string, params?: Record<string, string | number>): string {
    return this.localizationService.translate(key, params);
  }
}
