import type { ImmortalUnitId, UnitDef, UnitId } from '../core/types';

export const BASE_UNIT_IDS: UnitId[] = ['jian', 'fu', 'lei', 'bing', 'tong'];
export const IMMORTAL_UNIT_IDS: ImmortalUnitId[] = ['lv', 'li', 'he', 'zhong', 'zhang', 'han', 'lan', 'cao'];

export const UNIT_DEFS: Record<UnitId, UnitDef> = {
  jian: {
    id: 'jian',
    char: '剑',
    name: '青锋剑徒',
    title: '近战高频',
    isHero: false,
    role: '单体高攻速',
    range: 1.75,
    baseAtk: 14,
    baseSpeed: 1.32,
    bgColor: '#FCF9F0',
    fgColor: '#1A1714',
    borderColor: '#9C907C',
    icon: 'none',
    skillName: '快剑连斩',
    skillDesc: '高攻速挥砍近身海妖；与吕洞宾相邻时射程+1且获得30%暴击。',
    unlockRankIndex: 0
  },
  fu: {
    id: 'fu',
    char: '符',
    name: '镇海灵符',
    title: '直线穿透',
    isHero: false,
    role: '群体穿透',
    range: 2.7,
    baseAtk: 11,
    baseSpeed: 1.02,
    bgColor: '#FCF9F0',
    fgColor: '#1A1714',
    borderColor: '#9C907C',
    icon: 'none',
    skillName: '破浪符箓',
    skillDesc: '射出黄纸灵符，可穿透路径上最多 3 名海妖。',
    unlockRankIndex: 0
  },
  lei: {
    id: 'lei',
    char: '雷',
    name: '五雷法阵',
    title: '范围落雷',
    isHero: false,
    role: '必中AOE',
    range: 2.45,
    baseAtk: 13,
    baseSpeed: 0.86,
    bgColor: '#FCF9F0',
    fgColor: '#1A1714',
    borderColor: '#9C907C',
    icon: 'none',
    skillName: '墨云天雷',
    skillDesc: '降下落雷对半径 1.15 格内海妖造成 100% 范围伤害，无视迷雾闪避。',
    unlockRankIndex: 0
  },
  bing: {
    id: 'bing',
    char: '冰',
    name: '玄冰寒阵',
    title: '减速控场',
    isHero: false,
    role: '群体减速',
    range: 2.5,
    baseAtk: 8.5,
    baseSpeed: 1.06,
    bgColor: '#FCF9F0',
    fgColor: '#194A6B',
    borderColor: '#7DAAC2',
    icon: 'none',
    skillName: '寒潮凝霜',
    skillDesc: '命中使海妖移速降低 25%~48%（持续 2.5 秒），大幅延长火力输出窗口。',
    unlockRankIndex: 0
  },
  tong: {
    id: 'tong',
    char: '童',
    name: '炼丹道童',
    title: '经济产丹',
    isHero: false,
    role: '仙丹引擎',
    range: 0,
    baseAtk: 0,
    baseSpeed: 0,
    economyInterval: 7.2,
    baseDanYield: 2,
    bgColor: '#FFF7DF',
    fgColor: '#9A6B19',
    borderColor: '#C8A14B',
    icon: 'dan',
    skillName: '九转炼丹',
    skillDesc: '周期产出仙丹（Lv.1至5 每次产 2/4/9/19/40 丹）；与张果老相邻速度激增。',
    unlockRankIndex: 0
  },
  lv: {
    id: 'lv',
    char: '吕',
    name: '吕洞宾',
    title: '纯阳剑仙',
    isHero: true,
    role: '贯穿主C',
    range: 3.1,
    baseAtk: 22,
    baseSpeed: 1.16,
    bgColor: '#FFF2DF',
    fgColor: '#B0301E',
    borderColor: '#D47B2A',
    icon: 'sword',
    skillName: '纯阳飞剑',
    skillDesc: '每 3 次攻击发射贯穿飞剑，对沿线所有海妖造成 185% 伤害。',
    unlockRankIndex: 0
  },
  li: {
    id: 'li',
    char: '李',
    name: '铁拐李',
    title: '葫芦火仙',
    isHero: true,
    role: '灼烧吞妖',
    range: 2.35,
    baseAtk: 18,
    baseSpeed: 0.92,
    bgColor: '#FBE8E4',
    fgColor: '#8B261C',
    borderColor: '#C9442B',
    icon: 'gourd',
    skillName: '紫金三昧火',
    skillDesc: '喷吐火焰造成范围伤害与持续灼烧；血量低于 18% 的非 Boss 怪直接吸入葫芦化作 +2 仙丹！',
    unlockRankIndex: 0
  },
  he: {
    id: 'he',
    char: '何',
    name: '何仙姑',
    title: '青莲护舟',
    isHero: true,
    role: '攻速光环',
    range: 2.6,
    baseAtk: 13,
    baseSpeed: 1.02,
    bgColor: '#FDECF2',
    fgColor: '#A33362',
    borderColor: '#D66792',
    icon: 'lotus',
    skillName: '青莲灵阵',
    skillDesc: '为周围八格友军提供 +15%~35% 攻速光环；每 2 波若仙舟受伤自动修复 1 血。',
    unlockRankIndex: 0
  },
  zhong: {
    id: 'zhong',
    char: '钟',
    name: '汉钟离',
    title: '罡风大仙',
    isHero: true,
    role: '击退神控',
    range: 2.5,
    baseAtk: 16,
    baseSpeed: 0.82,
    bgColor: '#E8F5EC',
    fgColor: '#1F6B43',
    borderColor: '#3E9A68',
    icon: 'fan',
    skillName: '芭蕉罡风',
    skillDesc: '每 3.8 秒扇出狂风，将范围内海妖沿航道击退 1.15 格；遇灼烧触发火龙卷！',
    unlockRankIndex: 0
  },
  zhang: {
    id: 'zhang',
    char: '张',
    name: '张果老',
    title: '逆转财仙',
    isHero: true,
    role: '产丹点化',
    range: 2.2,
    baseAtk: 11,
    baseSpeed: 0.95,
    economyInterval: 7.5,
    baseDanYield: 4,
    bgColor: '#FBF2DC',
    fgColor: '#8C5E14',
    borderColor: '#D19A2C',
    icon: 'coin',
    skillName: '倒骑毛驴',
    skillDesc: '定期产 +4~36 仙丹；每波开始有概率把场上 1 个 Lv.1 基础字免费点化为 Lv.2！',
    unlockRankIndex: 1
  },
  han: {
    id: 'han',
    char: '韩',
    name: '韩湘子',
    title: '碧玉笛仙',
    isHero: true,
    role: '全屏眩晕',
    range: 99,
    baseAtk: 10,
    baseSpeed: 0.78,
    bgColor: '#E8F3F8',
    fgColor: '#1F5C7A',
    borderColor: '#4295B8',
    icon: 'flute',
    skillName: '碧玉仙笛',
    skillDesc: '每 4.8 秒吹奏全屏仙音，令全场海妖眩晕 0.8~1.4 秒并造成音律伤害。',
    unlockRankIndex: 2
  },
  lan: {
    id: 'lan',
    char: '蓝',
    name: '蓝采和',
    title: '花篮散仙',
    isHero: true,
    role: '群伤掉宝',
    range: 2.9,
    baseAtk: 15,
    baseSpeed: 1.12,
    bgColor: '#F3EAF9',
    fgColor: '#68308A',
    borderColor: '#9E5AC7',
    icon: 'flower',
    skillName: '天女散花',
    skillDesc: '抛洒漫天花瓣对多目标造成持续群伤；击杀海妖有 18% 概率额外掉 +1 丹。',
    unlockRankIndex: 3
  },
  cao: {
    id: 'cao',
    char: '曹',
    name: '曹国舅',
    title: '镇海判官',
    isHero: true,
    role: 'Boss杀手',
    range: 2.75,
    baseAtk: 25,
    baseSpeed: 0.92,
    bgColor: '#F4F0E4',
    fgColor: '#4D3F1E',
    borderColor: '#B59438',
    icon: 'jade',
    skillName: '阴阳玉板',
    skillDesc: '敲击玉板破甲（受伤害 +25%），对精英与东海 Boss 额外造成 +120% 伤害！',
    unlockRankIndex: 4
  }
};

const LEVEL_ATK_MULT = [1, 1, 2.15, 4.65, 10.0, 22.0];
const LEVEL_SPD_MULT = [1, 1, 1.09, 1.19, 1.30, 1.44];
const TONG_DAN_BY_LEVEL = [0, 2, 4, 9, 19, 40];
const ZHANG_DAN_BY_LEVEL = [0, 4, 8, 16, 26, 42];
const BING_SLOW_BY_LEVEL = [0, 0.25, 0.30, 0.35, 0.40, 0.48];

export function getUnitAtk(id: UnitId, level: number, artifactBonus = 0): number {
  const def = UNIT_DEFS[id];
  const lv = Math.max(1, Math.min(5, level));
  return def.baseAtk * LEVEL_ATK_MULT[lv] * (1 + artifactBonus);
}

export function getUnitSpeed(id: UnitId, level: number, artifactBonus = 0): number {
  const def = UNIT_DEFS[id];
  const lv = Math.max(1, Math.min(5, level));
  return def.baseSpeed * LEVEL_SPD_MULT[lv] * (1 + artifactBonus);
}

export function getUnitDanYield(id: UnitId, level: number): number {
  const lv = Math.max(1, Math.min(5, level));
  if (id === 'tong') return TONG_DAN_BY_LEVEL[lv];
  if (id === 'zhang') return ZHANG_DAN_BY_LEVEL[lv];
  return 0;
}

export function getBingSlowRatio(level: number): number {
  const lv = Math.max(1, Math.min(5, level));
  return BING_SLOW_BY_LEVEL[lv];
}

export function getRecruitCost(recruitCount: number): number {
  return Math.min(40, 10 + recruitCount * 2);
}

export function getRecycleRefund(level: number, isHero: boolean): number {
  const base = isHero ? 4 : 2;
  return base * Math.pow(2, Math.max(0, level - 1));
}

export function getDrawWeights(wave: number, allCellsUnlocked: boolean) {
  let baseW = 64, tongW = 12, lotusW = 16, heroW = 8;
  if (wave >= 3 && wave <= 5) {
    baseW = 54; tongW = 10; lotusW = 14; heroW = 22;
  } else if (wave >= 6 && wave <= 9) {
    baseW = 46; tongW = 8; lotusW = 12; heroW = 34;
  } else if (wave >= 10) {
    baseW = 40; tongW = 6; lotusW = 10; heroW = 44;
  }
  if (allCellsUnlocked) {
    heroW += lotusW;
    lotusW = 0;
  }
  return { baseW, tongW, lotusW, heroW };
}

export interface ProbabilityTierRow {
  waveLabel: string;
  basePct: string;
  tongPct: string;
  lotusPct: string;
  heroPct: string;
}

/** 直接基于 getDrawWeights 实时计算公示概率，确保 100% 与代码逻辑一致 */
export function getRecruitProbabilityTable(allCellsUnlocked = false): ProbabilityTierRow[] {
  const tiers: Array<{ label: string; sampleWave: number }> = [
    { label: '第 1~2 波', sampleWave: 1 },
    { label: '第 3~5 波', sampleWave: 3 },
    { label: '第 6~9 波', sampleWave: 6 },
    { label: '第 10+ 波', sampleWave: 10 }
  ];
  return tiers.map(({ label, sampleWave }) => {
    const w = getDrawWeights(sampleWave, allCellsUnlocked);
    const total = w.baseW + w.tongW + w.lotusW + w.heroW;
    const fmt = (v: number) => `${((v / total) * 100).toFixed(1)}%`;
    return {
      waveLabel: label,
      basePct: fmt(w.baseW),
      tongPct: fmt(w.tongW),
      lotusPct: fmt(w.lotusW),
      heroPct: fmt(w.heroW)
    };
  });
}
