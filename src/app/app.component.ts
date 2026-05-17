import { Component, OnDestroy } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, Subscription } from 'rxjs';

import { EventBus } from '../game/EventBus';
import { PhaserGame } from './phaser-game.component';
import { LoadingScreenComponent } from './shared/components/loading-screen/loading-screen.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, PhaserGame, LoadingScreenComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  showLoading = false;
  showPhaser = false;

  private readonly phaserActiveRoutePrefixes = ['/mission', '/battle', '/game'];
  private readonly routerSub: Subscription;

  constructor(private readonly router: Router) {
    this.showPhaser = this.shouldShowPhaser(this.router.url);
    this.applyPhaserState(this.showPhaser);

    this.routerSub = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        const nextShowPhaser = this.shouldShowPhaser(event.urlAfterRedirects);
        if (nextShowPhaser !== this.showPhaser) {
          this.showPhaser = nextShowPhaser;
          this.applyPhaserState(nextShowPhaser);
        }
      });
  }

  ngOnDestroy(): void {
    this.routerSub.unsubscribe();
  }

  private shouldShowPhaser(url: string): boolean {
    const isMissionRoute = /^\/chapter\/\d+\/mission\/\d+/.test(url);
    return isMissionRoute || this.phaserActiveRoutePrefixes.some(prefix => url.startsWith(prefix));
  }

  private applyPhaserState(isVisible: boolean): void {
    if (isVisible) {
      EventBus.emit('resume_game');
      return;
    }
    EventBus.emit('pause_game');
  }
}
