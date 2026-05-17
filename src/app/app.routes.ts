import { Routes } from '@angular/router';

import { ChapterMapComponent } from './features/chapter-map/chapter-map.component';
import { CutsceneComponent } from './features/cutscene/cutscene.component';
import { MainMenuComponent } from './features/main-menu/main-menu.component';
import { MissionBaseComponent } from './features/missions/mission-base/mission-base.component';
import { ShopComponent } from './features/shop/shop.component';
import { UpgradesComponent } from './features/upgrades/upgrades.component';
import { SettingsComponent } from './features/settings/settings.component';
import { WorldMapComponent } from './features/world-map/world-map.component';
import { VictoryComponent } from './features/victory/victory.component';
import { DefeatComponent } from './features/defeat/defeat.component';

export const routes: Routes = [
  { path: '', component: MainMenuComponent },
  { path: 'menu', component: MainMenuComponent },
  { path: 'world-map', component: WorldMapComponent },
  { path: 'chapter/:chapterId', component: ChapterMapComponent },
  { path: 'chapter/:chapterId/mission/:missionId', component: MissionBaseComponent },
  { path: 'shop', component: ShopComponent },
  { path: 'upgrades', component: UpgradesComponent },
  { path: 'settings', component: SettingsComponent },
  { path: 'cutscene/:id', component: CutsceneComponent },
  { path: 'victory', component: VictoryComponent },
  { path: 'defeat', component: DefeatComponent },
  { path: '**', redirectTo: '' },
];
