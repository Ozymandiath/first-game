import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ShopService }  from '../../core/services/shop.service';
import { PlayerService } from '../../core/services/player.service';
import { TranslatePipe } from '../../core/pipes/translate.pipe';
import {
  ShopCatalog,
  ShopTab,
  ShopOperationResult,
} from '../../shared/models/shop-item.model';
import { WeaponId, AbilityId, SkinId, AbilitySlot } from '../../shared/models/player.model';

@Component({
  selector: 'app-shop',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  templateUrl: './shop.component.html',
  styleUrl: './shop.component.scss',
})
export class ShopComponent implements OnInit {
  tab: ShopTab = 'weapons';
  catalog!: ShopCatalog;
  lastResult: ShopOperationResult | null = null;

  constructor(
    private readonly shopService:   ShopService,
    private readonly playerService: PlayerService,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    this.reload();
  }

  setTab(tab: ShopTab): void {
    this.tab = tab;
  }

  private reload(): void {
    this.catalog = this.shopService.buildCatalog();
  }

  buyWeapon(weaponId: WeaponId): void {
    const result = this.shopService.purchaseItem({ itemType: 'weapon', itemId: weaponId });
    this.lastResult = result;
    if (result.success) this.reload();
  }

  buyAbility(abilityId: AbilityId): void {
    const result = this.shopService.purchaseItem({ itemType: 'ability', itemId: abilityId });
    this.lastResult = result;
    if (result.success) this.reload();
  }

  buySkin(skinId: SkinId): void {
    const result = this.shopService.purchaseItem({ itemType: 'skin', itemId: skinId });
    this.lastResult = result;
    if (result.success) this.reload();
  }

  async onBack(): Promise<void> {
    await this.router.navigate(['/menu']);
  }
}