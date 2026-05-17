import { Game } from '../Game';
import { EventBus } from '../../EventBus';
import { WaveManagerConfig } from '../../../app/shared/models/wave.model';
import { MissionRuntimeProfile } from '../Game';
import { chapter1RuntimeState } from '../../runtime/chapter1RuntimeState';

type BossPhaseState = 'PHASE_1' | 'PHASE_2' | 'PHASE_3';

// Phaser-сцена миссии 6 (босс) Главы 1.
export class Mission6BossScene extends Game {
  private currentPhase: BossPhaseState = 'PHASE_1';
  private phaseActionTick = 0;
  private hazardPulseTick = 0;

  constructor() {
    super('Mission6BossScene');
  }

  protected override getMissionRuntimeProfile(_config: WaveManagerConfig): MissionRuntimeProfile {
    return {
      title: 'Глава 1 • Миссия 6: Битва с Древним Стражем',
      flavorText: 'Босс-энкаунтер: фазы, высокий урон и минимум передышек.',
      heroHpBonus: 1,
      heroDamageMultiplier: 1.12,
      enemySpeedMultiplier: 1.15
    };
  }

  protected override onMissionStarted(): void {
    this.currentPhase = 'PHASE_1';
    this.phaseActionTick = 0;
    this.hazardPulseTick = 0;
    if (chapter1RuntimeState.blessingActive && this.hero) {
      this.hero.heal(4);
      EventBus.emit('hp_healed', { amount: 4, source: 'blessing' });
      chapter1RuntimeState.blessingActive = false;
    }
  }

  protected override onMissionTick(delta: number): void {
    const boss = this.enemies.find((enemy) => enemy.type === 'ancient_guardian');
    if (!boss) return;
    this.phaseActionTick += delta;
    this.hazardPulseTick += delta;
    const hpPercent = (boss.hp / boss.maxHp) * 100;
    
    if (this.currentPhase === 'PHASE_1' && hpPercent <= 50) {
      this.currentPhase = 'PHASE_2';
      EventBus.emit('boss_phase_changed', { bossType: 'ancient_guardian', newPhase: 2, hpPercent, dialogTrigger: 'boss_phase2' });
      EventBus.emit('dialog_trigger', 'boss_phase2');
      for (const enemy of this.enemies) enemy.speed = Math.floor(enemy.speed * 1.15);
      return;
    }
    if (this.currentPhase === 'PHASE_2' && hpPercent <= 20) {
      this.currentPhase = 'PHASE_3';
      EventBus.emit('boss_phase_changed', { bossType: 'ancient_guardian', newPhase: 3, hpPercent, dialogTrigger: 'boss_phase3' });
      EventBus.emit('dialog_trigger', 'boss_phase3');
      for (const enemy of this.enemies) enemy.speed = Math.floor(enemy.speed * 1.2);
      // Берсерк-фаза: мини-спавн сильных мобов.
      this.spawnEnemyAt('corrupted_guardian', 260, 300);
      this.spawnEnemyAt('corrupted_guardian', 760, 300);
    }

    if (this.currentPhase === 'PHASE_1' && this.phaseActionTick >= 2200) {
      this.phaseActionTick = 0;
      this.emitEnemyProjectile(boss, 260);
      this.spawnEnemyAt('shadow_wolf', Phaser.Math.Between(190, 840), 215);
    }

    if (this.currentPhase === 'PHASE_2' && this.phaseActionTick >= 1600 && this.hero) {
      this.phaseActionTick = 0;
      EventBus.emit('create_hazard_zones', {
        zoneType: 'spikes',
        damagePerSecond: 8,
        count: 2,
        radius: 80,
        placement: 'random',
        spriteKey: 'spike_warning',
        warningDurationMs: 700,
      });
      this.emitEnemyProjectile(boss, 320);
    }

    if (this.currentPhase === 'PHASE_3' && this.phaseActionTick >= 950 && this.hero) {
      this.phaseActionTick = 0;
      this.emitEnemyProjectile(boss, 360);
      this.emitEnemyProjectile(boss, 300);
    }

    if (this.currentPhase !== 'PHASE_1' && this.hazardPulseTick >= 1000 && this.hero) {
      this.hazardPulseTick = 0;
      const dist = Phaser.Math.Distance.Between(this.hero.sprite.x, this.hero.sprite.y, boss.sprite.x, boss.sprite.y);
      if (dist < 120) {
        this.damageHero(this.currentPhase === 'PHASE_3' ? 3 : 2);
      }
    }
  }
}
