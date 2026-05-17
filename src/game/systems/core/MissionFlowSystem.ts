import Phaser from 'phaser';
import { WaveManager } from '../WaveManager';
import { LootDropSystem } from '../LootDropSystem';
import { RunUpgradeSystem } from '../RunUpgradeSystem';
import { WaveManagerConfig } from '../../../app/shared/models/wave.model';
import { EventBus } from '../../EventBus';

export class MissionFlowSystem {
    private waveCompleting = false;
    private waveCompletionEmitted = false;
    private intermissionTimer: Phaser.Time.TimerEvent | null = null;
    private readonly intermissionDurationSec = 5;

    public waitingForNextWave = false;
    public pendingNextWaveNumber: number | null = null;

    constructor(
        private readonly scene: Phaser.Scene,
        public waveManager: WaveManager | null,
        private readonly lootDropSystem: LootDropSystem | null,
        private readonly runUpgradeSystem: RunUpgradeSystem | null,
        private readonly getMissionConfig: () => WaveManagerConfig | null,
        private readonly getRunStats: () => {
            runKills: number;
            runDamageTaken: number;
            runDamageDealt: number;
            missionStartAt: number;
        },
        private readonly callbacks: {
            onWaveCompleted: (isLastWave: boolean) => void;
            onVictory: () => void;
        }
    ) {}

    checkWaveCompletion(enemiesLength: number, enemiesPendingDestroy: number): void {
        if (!this.waveManager || this.waveCompleting || this.waveCompletionEmitted) return;

        const canComplete = this.waveManager.canCompleteWave(enemiesLength);
        const animsDone = enemiesPendingDestroy === 0;

        if (!canComplete || !animsDone) return;

        this.waveCompleting = true;
        this.finalizeWave();
    }

    private finalizeWave(): void {
        if (!this.waveManager || this.waveCompletionEmitted) {
            this.waveCompleting = false;
            return;
        }

        this.waveCompletionEmitted = true;
        const result = this.waveManager.completeCurrentWave(this.lootDropSystem?.getCollectedCoins() ?? 0);

        this.callbacks.onWaveCompleted(result.isLastWave);
        EventBus.emit('wave_complete', result);

        if (result.isLastWave) {
            // Delay victory slightly to allow final animations to finish
            this.scene.time.delayedCall(500, () => {
                this.emitVictory();
            });
        } else {
            this.scene.time.delayedCall(100, () => { this.waveCompletionEmitted = false; });

            if (result.shouldShowUpgradePicker) {
                this.waitingForNextWave = true;
                this.pendingNextWaveNumber = result.nextWaveNumber;
            } else {
                this.pendingNextWaveNumber = result.nextWaveNumber;
                this.startIntermissionCountdown();
            }
        }

        this.waveCompleting = false;
    }

    startIntermissionCountdown(): void {
        const nextWaveNumber = this.pendingNextWaveNumber;
        if (!nextWaveNumber || !this.waveManager) return;

        this.stopIntermissionCountdown();
        let secondsLeft = this.intermissionDurationSec;

        EventBus.emit('wave_intermission_tick', {
            nextWaveNumber,
            secondsLeft,
            totalSeconds: this.intermissionDurationSec,
        });

        this.intermissionTimer = this.scene.time.addEvent({
            delay: 1000,
            repeat: this.intermissionDurationSec - 1,
            callback: () => {
                if (!this.waveManager) {
                    this.stopIntermissionCountdown();
                    return;
                }

                secondsLeft -= 1;

                if (secondsLeft > 0) {
                    EventBus.emit('wave_intermission_tick', {
                        nextWaveNumber,
                        secondsLeft,
                        totalSeconds: this.intermissionDurationSec,
                    });
                    return;
                }

                this.stopIntermissionCountdown();
                this.pendingNextWaveNumber = null;
                this.waveManager.startNextWave();
            },
        });
    }

    stopIntermissionCountdown(): void {
        if (!this.intermissionTimer) return;
        try {
            this.intermissionTimer.remove(false);
        } catch { }
        this.intermissionTimer = null;
    }

    emitVictory(): void {
        const missionConfig = this.getMissionConfig();
        if (!missionConfig) return;

        const stats = this.getRunStats();

        EventBus.emit('mission_victory', {
            missionId: missionConfig.missionId,
            chapterId: missionConfig.chapterId,
            statistics: {
                totalEnemiesKilled: stats.runKills,
                totalCoinsCollected: this.lootDropSystem?.getCollectedCoins() ?? 0,
                totalDamageTaken: stats.runDamageTaken,
                totalDamageDealt: stats.runDamageDealt,
                bestKillStreak: stats.runKills,
                currentKillStreak: stats.runKills,
                missionStartTime: Date.now(),
                elapsedSeconds: Math.max(1, Math.floor((this.scene.time.now - stats.missionStartAt) / 1000)),
                enemyKillCounts: {},
                ability1Uses: 0,
                ability2Uses: 0,
                upgradePickCount: this.runUpgradeSystem?.getState().selectedUpgrades.length ?? 0,
            },
            coinsEarned: missionConfig.reward.coins,
            crystalsCollectedDuringRun: this.lootDropSystem?.getCollectedCrystals() ?? 0,
            expEarned: missionConfig.reward.exp,
            isFirstCompletion: true,
            blessingGranted: missionConfig.missionId === 5,
        });

        this.callbacks.onVictory();
    }

    emitDefeat(reason: 'hero_death' | 'defense_object_destroyed' = 'hero_death'): void {
        const missionConfig = this.getMissionConfig();
        if (!missionConfig) return;

        const stats = this.getRunStats();
        const wm = this.waveManager;
        const completed = wm ? Math.max(0, wm.getCurrentWaveIndex()) : 0;

        EventBus.emit('mission_defeat', {
            missionId: missionConfig.missionId,
            chapterId: missionConfig.chapterId,
            statistics: {
                totalEnemiesKilled: stats.runKills,
                totalCoinsCollected: this.lootDropSystem?.getCollectedCoins() ?? 0,
                totalDamageTaken: stats.runDamageTaken,
                totalDamageDealt: stats.runDamageDealt,
                bestKillStreak: Math.max(2, Math.floor(stats.runKills / 2)),
                currentKillStreak: 0,
                missionStartTime: Date.now(),
                elapsedSeconds: Math.max(1, Math.floor((this.scene.time.now - stats.missionStartAt) / 1000)),
                enemyKillCounts: {},
                ability1Uses: 0,
                ability2Uses: 0,
                upgradePickCount: 0,
            },
            wavesCompleted: completed,
            totalWaves: missionConfig.waves.length,
            reason,
            coinsCollectedDuringRun: this.lootDropSystem?.getCollectedCoins() ?? 0,
            crystalsCollectedDuringRun: this.lootDropSystem?.getCollectedCrystals() ?? 0,
            consolationExp: Math.floor(missionConfig.reward.exp * 0.3),
        });
    }

    reset(): void {
        this.waveCompleting = false;
        this.waveCompletionEmitted = false;
        this.waitingForNextWave = false;
        this.pendingNextWaveNumber = null;
        this.stopIntermissionCountdown();
        if (this.waveManager) {
            this.waveManager.dispose();
            this.waveManager = null;
        }
    }
}