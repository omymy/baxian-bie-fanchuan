export type BaseUnitId = 'jian' | 'fu' | 'lei' | 'bing' | 'tong';
export type ImmortalUnitId = 'lv' | 'li' | 'he' | 'zhong' | 'zhang' | 'han' | 'lan' | 'cao';
export type UnitId = BaseUnitId | ImmortalUnitId;

export type EnemyId =
  | 'xia'
  | 'xie'
  | 'yu'
  | 'yao'
  | 'gui'
  | 'lang'
  | 'jiao'
  | 'duel_crab'
  | 'duel_turtle'
  | 'duel_wave'
  | 'boss_xie'
  | 'boss_aobing'
  | 'boss_longwang';

export type MapId = 'penglai' | 'liusha' | 'miwu' | 'guixu' | 'longgong';
export type WeatherId = 'calm' | 'spirit_tide' | 'sea_fog' | 'dragon_fury';
export type GameMode = 'ranked' | 'coop' | 'challenge';

export type ScreenState =
  | 'home'
  | 'matching'
  | 'battle'
  | 'result';

export type ModalState =
  | 'none'
  | 'notice'
  | 'settings'
  | 'stamina'
  | 'probability'
  | 'leaderboard'
  | 'codex'
  | 'artifacts'
  | 'coop'
  | 'maps'
  | 'pause'
  | 'revive'
  | 'ad_player'
  | 'unit_info'
  | 'privacy';

export type AdSlotId =
  | 'stamina_refill'
  | 'bench_lotus_x2'
  | 'bench_free_recruit'
  | 'boat_revive'
  | 'trial_immortal'
  | 'thunder_upgrade'
  | 'double_loot'
  | 'star_shield'
  | 'artifact_forge'
  | 'unlock_artifact_early';

export type BenchItem =
  | { kind: 'unit'; unitId: UnitId; level: number }
  | { kind: 'lotus' };

export interface GridCoord {
  col: number; // 0..6
  row: number; // 0..4
}

export interface UnitDef {
  id: UnitId;
  char: string;
  name: string;
  title: string;
  isHero: boolean;
  role: string;
  range: number;          // in grid cells (0 = economy only, 99 = global)
  baseAtk: number;
  baseSpeed: number;      // attacks per second (or interval for economy)
  economyInterval?: number;
  baseDanYield?: number;
  bgColor: string;
  fgColor: string;
  borderColor: string;
  icon: 'sword' | 'gourd' | 'fan' | 'lotus' | 'flute' | 'coin' | 'flower' | 'jade' | 'dan' | 'none';
  skillName: string;
  skillDesc: string;
  unlockRankIndex: number; // 0 = initial
}

export interface UnitInstance {
  uid: string;
  unitId: UnitId;
  level: number;          // 1..5
  col: number;            // 1..5
  row: number;            // 1..4
  attackCooldown: number;
  skillTimer: number;
  attackCount: number;
  animTimer: number;      // > 0 when performing attack morph
  animAngle: number;
  spawnPop: number;       // 0..1 scale bounce on spawn/merge
  frozenTimer: number;    // Boss Ao Bing freeze debuff
  activeSynergies: string[];
  buffAtkSpeedMult: number;
  buffDamageMult: number;
  buffRangeBonus: number;
  buffCritChance: number;
  buffBurnSword: boolean;
  buffFireTornado: boolean;
  buffVulnerability: boolean;
  buffDoubleDanChance: number;
  buffLootDropBonus: boolean;
  buffDanCooldownMult: number;
}

export interface EnemyInstance {
  uid: string;
  enemyId: EnemyId;
  char: string;
  name: string;
  isBoss: boolean;
  isDuelSpawn: boolean;
  hp: number;
  maxHp: number;
  speed: number;          // cells per second
  armor: number;          // 0..0.5 damage reduction
  evasion: number;        // 0..0.3
  pathPos: number;        // float index along path [0 .. path.length - 1]
  rewardDan: number;
  damageToBoat: number;
  hitFlash: number;
  burnTimer: number;
  burnDps: number;
  slowTimer: number;
  slowRatio: number;
  stunTimer: number;
  armorBreakTimer: number;
  vulnTimer: number;
  bossSkillTimer: number;
  shieldTimer: number;
}

export interface SynergyLink {
  id: string;
  name: string;
  c1: number;
  r1: number;
  c2: number;
  r2: number;
  color: string;
}

export interface LootItem {
  id: string;
  name: string;
  rarity: 'green' | 'purple' | 'orange';
  tag: string;
  meritValue: number;
  artifactId?: ImmortalUnitId;
}

export interface GameVfxEvent {
  type:
    | 'slash'
    | 'beam'
    | 'lightning'
    | 'fire_cone'
    | 'tornado'
    | 'frost'
    | 'flute_wave'
    | 'petals'
    | 'jade_strike'
    | 'ink_splat'
    | 'merge_burst'
    | 'lotus_expand'
    | 'duel_arc'
    | 'float_text'
    | 'boat_hit'
    | 'eight_immortals_ult'
    | 'synergy_banner';
  isTop: boolean;
  x: number;
  y: number;
  tx?: number;
  ty?: number;
  text?: string;
  color?: string;
  level?: number;
}

export interface RankDef {
  index: number;
  name: string;
  maxStars: number;
  aiSpeedSec: number;
  aiSkillLevel: number;
  unlockNote?: string;
}

export interface ArtifactDef {
  id: ImmortalUnitId;
  name: string;
  ownerName: string;
  bonusDesc: string;
  atkBonusPerLv: number;
  spdBonusPerLv: number;
  maxLevel: number;
  baseCost: number;
}

export interface PlayerSave {
  uid: string;
  nickname: string;
  privacyAccepted: boolean;
  tutorialDone: boolean;
  rankIndex: number;       // 0..6
  stars: number;           // 0..maxStars (or infinite at rank 6)
  winStreak: number;
  totalWins: number;
  totalGames: number;
  meritCoins: number;      // 功德币（仅局内免费结算获得）
  stamina: number;         // max 30
  maxStamina: number;
  lastStaminaTs: number;
  firstLoginDate: string;  // YYYY-MM-DD
  loginDays: number;
  lastLoginDate: string;
  earlyArtifactAds: number;// 提前解锁法宝阁进度
  artifactsUnlocked: boolean;
  artifacts: Record<ImmortalUnitId, number>; // 0..10
  artifactShards: Record<ImmortalUnitId, number>;
  unlockedHeroes: ImmortalUnitId[];
  hiddenDragonSlain: boolean;
  dailyAdDate: string;
  dailyAdCounts: Partial<Record<AdSlotId, number>>;
  bestWave: number;
  completedChallenges: number[];
  settings: {
    showDamage: boolean;
    smoothMode: boolean;
    musicVol: number;
    sfxVol: number;
  };
}
