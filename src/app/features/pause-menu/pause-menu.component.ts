import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-pause-menu',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './pause-menu.component.html',
  styleUrl: './pause-menu.component.scss',
})
export class PauseMenuComponent
{
  @Input() visible = false;

  @Output() resumeClicked = new EventEmitter<void>();
  @Output() surrenderClicked = new EventEmitter<void>();

  resume(): void
  {
    this.resumeClicked.emit();
  }

  surrender(): void
  {
    this.surrenderClicked.emit();
  }
}