// ─────────────────────────────────────────────────────────────────────────────
// PLAYER MODEL
// ─────────────────────────────────────────────────────────────────────────────

export type WeaponId = 'pistol' | 'staff' | 'shotgun' | 'bow';
export type AbilityId = 'fireball' | 'ice_shield' | 'dash';
export type SkinId = 'default' | 'black_cat' | 'white_cat' | 'ninja_cat' | 'wizard_cat';
export type AbilitySlot = 'ability1' | 'ability2';

export interface PlayerStats {
  [key: string]: number;
  hp: number;
  maxHp: number;
  damage: number;
  attackSpeed: number;
  critChance: number;
  critMultiplier: number;
  moveSpeed: number;
  coinRadius: number;
  coinMultiplier: number;
}

export const BASE_PLAYER_STATS: Readonly<PlayerStats> = {
  hp:             100,
  maxHp:          100,
  damage:         15,
  attackSpeed:    1.0,
  critChance:     5,
  critMultiplier: 2.0,
  moveSpeed:      200,
  coinRadius:     80,
  coinMultiplier: 1.0,
};

export interface PlayerMetaUpgradeState {
  [upgradeId: string]: number;
}

export interface OwnedWeapon {
  id: WeaponId;
  upgradeLevel: number;
}

export interface OwnedAbility {
  id: AbilityId;
  upgradeLevel: number;
}

// skinUpgradeLevels — Partial, чтобы не требовать все ключи сразу
export interface PlayerData {
  level: number;
  exp: number;
  expToNextLevel: number;
  coins: number;
  crystals: number;
  selectedWeaponId: WeaponId;
  selectedAbilityIds: {
    ability1: AbilityId;
    ability2: AbilityId;
  };
  selectedSkinId: SkinId;
  ownedWeapons: OwnedWeapon[];
  ownedAbilities: OwnedAbility[];
  ownedSkins: SkinId[];
  skinUpgradeLevels: Partial<Record<SkinId, number>>; // Partial — не все скины куплены
  metaUpgrades: PlayerMetaUpgradeState;
  stats: PlayerStats;
  blessingActive: boolean;
}

export function createNewPlayer(): PlayerData {
  return {
    level:          1,
    exp:            0,
    expToNextLevel: 100,
    coins:          0,
    crystals:       0,
    selectedWeaponId: 'pistol',
    selectedAbilityIds: {
      ability1: 'fireball',
      ability2: 'dash',
    },
    selectedSkinId: 'default',
    ownedWeapons: [
      { id: 'pistol', upgradeLevel: 0 }
    ],
    ownedAbilities: [
      { id: 'fireball', upgradeLevel: 0 },
      { id: 'dash',     upgradeLevel: 0 }
    ],
    ownedSkins: ['default'],
    skinUpgradeLevels: {
      default: 0,
    },
    metaUpgrades: {},
    stats: { ...BASE_PLAYER_STATS },
    blessingActive: false,
  };
}

export function calcExpToNextLevel(level: number): number {
  return Math.floor(100 * level * 1.15);
}

export const MAX_PLAYER_LEVEL = 20;
export const MAX_CRIT_CHANCE  = 30;