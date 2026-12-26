import type { EnemyId, ImmortalUnitId, LootItem, WeatherId } from '../core/types';

export interface EnemyArchetype {
  id: EnemyId;
  char: string;
  name: string;
  isBoss: boolean;
  hpMult: number;
  speed: number;
  armor: number;
  evasion: number;
  rewardDan: number;
  damageToBoat: number;
}

export const ENEMY_ARCHETYPES: Record<EnemyId, EnemyArchetype> = {
  xia: { id: 'xia', char: '虾', name: '虾兵', isBoss: false, hpMult: 1.0, speed: 0.78, armor: 0, evasion: 0, rewardDan: 1, damageToBoat: 1 },
  xie: { id: 'xie', char: '蟹', name: '横行蟹', isBoss: false, hpMult: 1.48, speed: 0.66, armor: 0.1, evasion: 0, rewardDan: 1, damageToBoat: 1 },
  yu: { id: 'yu', char: '鱼', name: '疾风鱼', isBoss: false, hpMult: 0.85, speed: 1.06, armor: 0, evasion: 0.05, rewardDan: 1, damageToBoat: 1 },
  yao: { id: 'yao', char: '妖', name: '海妖兵', isBoss: false, hpMult: 1.65, speed: 0.76, armor: 0.05, evasion: 0, rewardDan: 1, damageToBoat: 1 },
  gui: { id: 'gui', char: '龟', name: '重甲龟', isBoss: false, hpMult: 2.35, speed: 0.56, armor: 0.28, evasion: 0, rewardDan: 2, damageToBoat: 1 },
  lang: { id: 'lang', char: '浪', name: '怨浪妖', isBoss: false, hpMult: 1.25, speed: 1.15, armor: 0, evasion: 0.1, rewardDan: 2, damageToBoat: 1 },
  jiao: { id: 'jiao', char: '蛟', name: '黑水蛟', isBoss: false, hpMult: 2.75, speed: 0.82, armor: 0.18, evasion: 0, rewardDan: 3, damageToBoat: 1 },
  duel_crab: { id: 'duel_crab', char: '蟹', name: '闹海蟹', isBoss: false, hpMult: 1.35, speed: 0.92, armor: 0.08, evasion: 0, rewardDan: 2, damageToBoat: 1 },
  duel_turtle: { id: 'duel_turtle', char: '龟', name: '铁甲龟', isBoss: false, hpMult: 2.2, speed: 0.65, armor: 0.25, evasion: 0, rewardDan: 3, damageToBoat: 1 },
  duel_wave: { id: 'duel_wave', char: '浪', name: '斗法怨浪', isBoss: false, hpMult: 1.55, speed: 1.12, armor: 0.05, evasion: 0.08, rewardDan: 3, damageToBoat: 1 },
  boss_xie: { id: 'boss_xie', char: '将', name: '巨钳蟹将', isBoss: true, hpMult: 14.5, speed: 0.48, armor: 0.2, evasion: 0, rewardDan: 15, damageToBoat: 2 },
  boss_aobing: { id: 'boss_aobing', char: '丙', name: '龙太子敖丙', isBoss: true, hpMult: 19.0, speed: 0.52, armor: 0.18, evasion: 0.05, rewardDan: 25, damageToBoat: 2 },
  boss_longwang: { id: 'boss_longwang', char: '龙', name: '东海龙王', isBoss: true, hpMult: 26.0, speed: 0.46, armor: 0.25, evasion: 0.05, rewardDan: 50, damageToBoat: 2 }
};

export interface WaveConfig {
  wave: number;
  duration: number;
  spawnInterval: number;
  baseHp: number;
  count: number;
  pool: EnemyId[];
  boss?: EnemyId;
  weather: WeatherId;
  weatherLabel: string;
}

export const WEATHER_LABELS: Record<WeatherId, string> = {
  calm: '风平浪静',
  spirit_tide: '灵潮: 攻速+20%',
  sea_fog: '迷雾: 闪避+15%',
  dragon_fury: '龙王怒涛'
};

export function getWaveConfig(wave: number): WaveConfig {
  // Smooth calibrated HP curve tested for exciting 3-4 min matches
  const baseHpTable = [
    0,
    24,   // W1
    38,   // W2
    60,   // W3
    94,   // W4 (Space tension -> Rewarded Ad Lotus x2 peak!)
    128,  // W5 Boss Crab
    185,  // W6
    255,  // W7
    355,  // W8
    485,  // W9
    645,  // W10 Boss Ao Bing
    860,  // W11
    1140, // W12
    1500, // W13
    1960, // W14
    2550  // W15 Boss Dragon King
  ];

  const baseHp = wave <= 15
    ? baseHpTable[wave]
    : Math.round(2750 * Math.pow(1.32, wave - 15));

  let weather: WeatherId = 'calm';
  let boss: EnemyId | undefined;
  if (wave % 5 === 0) {
    weather = 'dragon_fury';
    if (wave === 5) boss = 'boss_xie';
    else if (wave === 10) boss = 'boss_aobing';
    else boss = 'boss_longwang';
  } else if (wave % 6 === 3) {
    weather = 'spirit_tide';
  } else if (wave % 6 === 0) {
    weather = 'sea_fog';
  }

  let pool: EnemyId[] = ['xia'];
  if (wave === 2) pool = ['xia', 'xie'];
  else if (wave === 3) pool = ['xia', 'yu', 'xie'];
  else if (wave === 4) pool = ['xie', 'yao', 'yu'];
  else if (wave === 5) pool = ['xia', 'xie'];
  else if (wave <= 8) pool = ['yao', 'gui', 'yu', 'xie'];
  else if (wave <= 10) pool = ['yao', 'gui', 'lang'];
  else if (wave <= 14) pool = ['yao', 'gui', 'lang', 'jiao'];
  else pool = ['gui', 'lang', 'jiao', 'yao'];

  const count = boss
    ? Math.min(20, 8 + Math.floor(wave * 0.7))
    : Math.min(34, 7 + Math.floor(wave * 1.65));

  const duration = boss ? 28 : (wave <= 2 ? 17 : 21);
  const spawnInterval = Math.max(0.45, (duration - 4.5) / count);

  return {
    wave,
    duration,
    spawnInterval,
    baseHp,
    count,
    pool,
    boss,
    weather,
    weatherLabel: WEATHER_LABELS[weather]
  };
}

const LOOT_POOL: Array<{ name: string; rarity: 'green' | 'purple' | 'orange'; tag: string; meritValue: number; artifactId?: ImmortalUnitId }> = [
  { name: '东海珍珠 ×1', rarity: 'green', tag: '珍', meritValue: 55 },
  { name: '功德玉佩', rarity: 'green', tag: '珍', meritValue: 75 },
  { name: '龙鳞碎片 ×2', rarity: 'purple', tag: '紫', meritValue: 110, artifactId: 'li' },
  { name: '纯阳剑谱', rarity: 'orange', tag: '橙', meritValue: 160, artifactId: 'lv' },
  { name: '蟹将金钳', rarity: 'orange', tag: '橙', meritValue: 150, artifactId: 'zhong' },
  { name: '碧莲仙露', rarity: 'purple', tag: '紫', meritValue: 120, artifactId: 'he' },
  { name: '仙笛残卷', rarity: 'purple', tag: '紫', meritValue: 130, artifactId: 'han' },
  { name: '龙王宝珠', rarity: 'orange', tag: '橙', meritValue: 260, artifactId: 'cao' }
];

export function rollBossLoot(wave: number): LootItem {
  const candidates = wave >= 10
    ? LOOT_POOL.filter(l => l.rarity !== 'green')
    : LOOT_POOL;
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  return {
    id: `loot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ...pick
  };
}
