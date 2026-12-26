import type { AdSlotId, ArtifactDef, ImmortalUnitId, RankDef } from '../core/types';

export const RANK_DEFS: RankDef[] = [
  { index: 0, name: '散修', maxStars: 3, aiSpeedSec: 2.7, aiSkillLevel: 0.42, unlockNote: '初始段位（失败不掉星）' },
  { index: 1, name: '炼气', maxStars: 4, aiSpeedSec: 2.3, aiSkillLevel: 0.56, unlockNote: '解锁张果老 + 流沙暗礁' },
  { index: 2, name: '筑基', maxStars: 5, aiSpeedSec: 1.9, aiSkillLevel: 0.70, unlockNote: '解锁韩湘子 + 同舟共济 + 迷雾鬼海' },
  { index: 3, name: '金丹', maxStars: 5, aiSpeedSec: 1.65, aiSkillLevel: 0.80, unlockNote: '解锁蓝采和 + 归墟漩涡' },
  { index: 4, name: '元婴', maxStars: 5, aiSpeedSec: 1.45, aiSkillLevel: 0.90, unlockNote: '解锁曹国舅 + 水晶龙宫' },
  { index: 5, name: '渡劫', maxStars: 5, aiSpeedSec: 1.25, aiSkillLevel: 0.96, unlockNote: '全海域高阶匹配' },
  { index: 6, name: '大罗金仙', maxStars: 99999, aiSpeedSec: 1.1, aiSkillLevel: 1.0, unlockNote: '冲击好友榜榜首 · 击杀龙王解锁隐藏称号' }
];

export const ARTIFACT_DEFS: Record<ImmortalUnitId, ArtifactDef> = {
  lv: { id: 'lv', name: '纯阳飞剑', ownerName: '吕洞宾', bonusDesc: '吕洞宾攻击/攻速提升', atkBonusPerLv: 0.05, spdBonusPerLv: 0.02, maxLevel: 10, baseCost: 80 },
  li: { id: 'li', name: '紫金宝葫芦', ownerName: '铁拐李', bonusDesc: '铁拐李灼烧/伤害提升', atkBonusPerLv: 0.05, spdBonusPerLv: 0.02, maxLevel: 10, baseCost: 80 },
  he: { id: 'he', name: '青莲宝灯', ownerName: '何仙姑', bonusDesc: '何仙姑攻击/灵阵加速', atkBonusPerLv: 0.04, spdBonusPerLv: 0.03, maxLevel: 10, baseCost: 80 },
  zhong: { id: 'zhong', name: '芭蕉神扇', ownerName: '汉钟离', bonusDesc: '汉钟离罡风伤害提升', atkBonusPerLv: 0.05, spdBonusPerLv: 0.02, maxLevel: 10, baseCost: 80 },
  zhang: { id: 'zhang', name: '通天渔鼓', ownerName: '张果老', bonusDesc: '张果老产丹与攻击提升', atkBonusPerLv: 0.05, spdBonusPerLv: 0.02, maxLevel: 10, baseCost: 90 },
  han: { id: 'han', name: '碧玉仙笛', ownerName: '韩湘子', bonusDesc: '韩湘子全屏音律强化', atkBonusPerLv: 0.05, spdBonusPerLv: 0.02, maxLevel: 10, baseCost: 90 },
  lan: { id: 'lan', name: '百花仙篮', ownerName: '蓝采和', bonusDesc: '蓝采和花瓣群伤强化', atkBonusPerLv: 0.05, spdBonusPerLv: 0.02, maxLevel: 10, baseCost: 100 },
  cao: { id: 'cao', name: '阴阳玉板', ownerName: '曹国舅', bonusDesc: '曹国舅对Boss破甲强化', atkBonusPerLv: 0.06, spdBonusPerLv: 0.02, maxLevel: 10, baseCost: 100 }
};

export interface AdSlotConfig {
  id: AdSlotId;
  title: string;
  rewardText: string;
  dailyLimit: number;
}

export const AD_SLOTS: Record<AdSlotId, AdSlotConfig> = {
  stamina_refill: { id: 'stamina_refill', title: '看视频补体力', rewardText: '立即获得 +10 体力', dailyLimit: 10 },
  bench_lotus_x2: { id: 'bench_lotus_x2', title: '紧急填海', rewardText: '立即获得 填海莲 ×2', dailyLimit: 20 },
  bench_free_recruit: { id: 'bench_free_recruit', title: '仙缘赐福', rewardText: '免费随机招募 5 次（保底出八仙）', dailyLimit: 15 },
  boat_revive: { id: 'boat_revive', title: '仙舟续命', rewardText: '仙舟恢复 2 血 + 清屏小怪翻盘！', dailyLimit: 10 },
  trial_immortal: { id: 'trial_immortal', title: '高阶仙人试用', rewardText: '本局解锁全八仙卡池！', dailyLimit: 3 },
  thunder_upgrade: { id: 'thunder_upgrade', title: '天雷点化', rewardText: '随机 1 名场上单位免费升 1 级', dailyLimit: 10 },
  double_loot: { id: 'double_loot', title: '战利品双倍带走', rewardText: '本局功德币与法宝奖励 ×2', dailyLimit: 5 },
  star_shield: { id: 'star_shield', title: '渡劫保星符', rewardText: '免除本局扣星，守住段位！', dailyLimit: 3 },
  artifact_forge: { id: 'artifact_forge', title: '免费铸宝', rewardText: '立即获得 120 功德币 + 随机法宝碎片', dailyLimit: 3 },
  unlock_artifact_early: { id: 'unlock_artifact_early', title: '加速开启法宝阁', rewardText: '提前解锁法宝阁（还差次数-1）', dailyLimit: 3 }
};

export const STAMINA_COST_PER_GAME = 5;
export const STAMINA_REGEN_SEC = 300; // 5 minutes per 1 stamina
