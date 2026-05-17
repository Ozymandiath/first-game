import Phaser from 'phaser';

export interface ArenaBuildResult {
  shadow: Phaser.GameObjects.Ellipse;
  ground: Phaser.GameObjects.Ellipse;
  ring: Phaser.GameObjects.Ellipse;
  canopy: Phaser.GameObjects.Rectangle;
  blockers: Phaser.GameObjects.Rectangle[];
  hazards: Phaser.GameObjects.Rectangle[];
}

// Строит 3/4 арену и миссионные элементы окружения.
export class ArenaBuilder {
  private currentArena: ArenaBuildResult | null = null;

  constructor(private readonly scene: Phaser.Scene) {}

  buildForMission(missionId: number): ArenaBuildResult {
    this.destroyCurrentArena();

    const palette = this.getMissionPalette(missionId);
    const shadow = this.scene.add.ellipse(512, 464, 880, 520, 0x020617, 0.55).setDepth(25);
    const ground = this.scene.add.ellipse(512, 440, 830, 470, palette.ground, 0.92).setDepth(30).setStrokeStyle(4, palette.stroke, 0.9);
    const ring = this.scene.add.ellipse(512, 440, 760, 410, palette.ring, 0.18).setDepth(31).setStrokeStyle(2, palette.ringStroke, 0.28);
    const canopy = this.scene.add.rectangle(512, 96, 1024, 190, 0x0b1220, 0.45).setDepth(320);

    const blockers: Phaser.GameObjects.Rectangle[] = [];
    const hazards: Phaser.GameObjects.Rectangle[] = [];

    if (missionId === 2) {
      blockers.push(this.scene.add.rectangle(330, 320, 100, 70, 0x334155, 0.45).setDepth(40));
      blockers.push(this.scene.add.rectangle(690, 510, 120, 80, 0x334155, 0.45).setDepth(40));
    }
    if (missionId === 4) {
      hazards.push(this.scene.add.rectangle(510, 360, 190, 32, 0x991b1b, 0.25).setDepth(36));
      hazards.push(this.scene.add.rectangle(420, 520, 150, 28, 0x991b1b, 0.25).setDepth(36));
    }

    this.currentArena = { shadow, ground, ring, canopy, blockers, hazards };
    return this.currentArena;
  }

  destroyCurrentArena(): void {
    if (!this.currentArena) return;
    this.currentArena.shadow.destroy();
    this.currentArena.ground.destroy();
    this.currentArena.ring.destroy();
    this.currentArena.canopy.destroy();
    for (const blocker of this.currentArena.blockers) blocker.destroy();
    for (const hazard of this.currentArena.hazards) hazard.destroy();
    this.currentArena = null;
  }

  private getMissionPalette(missionId: number): { ground: number; stroke: number; ring: number; ringStroke: number } {
    if (missionId === 2) return { ground: 0x1f3b4d, stroke: 0x4b6b80, ring: 0x3b82f6, ringStroke: 0xbfdbfe };
    if (missionId === 3) return { ground: 0x2f3f2a, stroke: 0x4f6848, ring: 0x65a30d, ringStroke: 0xd9f99d };
    if (missionId === 4) return { ground: 0x3a2f27, stroke: 0x7c2d12, ring: 0xb91c1c, ringStroke: 0xfca5a5 };
    if (missionId === 5) return { ground: 0x2e2548, stroke: 0x6d28d9, ring: 0xa855f7, ringStroke: 0xe9d5ff };
    if (missionId === 6) return { ground: 0x334155, stroke: 0x64748b, ring: 0xf59e0b, ringStroke: 0xfde68a };
    return { ground: 0x14532d, stroke: 0x355e3b, ring: 0x1f7a42, ringStroke: 0x86efac };
  }
}
