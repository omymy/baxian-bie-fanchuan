import type { UnitId } from '../core/types';

export interface SynergyRule {
  id: string;
  name: string;
  pair: [UnitId, UnitId];
  color: string;
  badgeBg: string;
  badgeBorder: string;
  shortDesc: string;
}

export const SYNERGY_RULES: SynergyRule[] = [
  {
    id: 'jian_huo',
    name: '剑火双绝',
    pair: ['lv', 'li'],
    color: '#F7C93B',
    badgeBg: '#B5301D',
    badgeBorder: '#FFD86B',
    shortDesc: '吕洞宾飞剑附带灼烧；铁拐李攻速+25%'
  },
  {
    id: 'feng_huo',
    name: '风助火势',
    pair: ['zhong', 'li'],
    color: '#FF6B35',
    badgeBg: '#C45318',
    badgeBorder: '#FFA94D',
    shortDesc: '芭蕉扇遇灼烧触发火龙卷爆伤，击退+40%'
  },
  {
    id: 'xian_yue',
    name: '仙乐护荷',
    pair: ['he', 'han'],
    color: '#4ECDC4',
    badgeBg: '#1D7068',
    badgeBorder: '#8FF5EC',
    shortDesc: '玉笛附带20%易伤；何仙姑光环攻速额外+20%'
  },
  {
    id: 'dian_shi',
    name: '点石成丹',
    pair: ['zhang', 'tong'],
    color: '#F2C037',
    badgeBg: '#8A5C12',
    badgeBorder: '#FFE58A',
    shortDesc: '道童产丹冷却-40%，25%概率产出双倍仙丹'
  },
  {
    id: 'fu_lu',
    name: '福禄天降',
    pair: ['lan', 'cao'],
    color: '#C77DFF',
    badgeBg: '#662C8A',
    badgeBorder: '#E5B8FF',
    shortDesc: '蓝采和击杀概率额外掉填海莲或+2丹；曹国舅攻速+20%'
  },
  {
    id: 'jian_qi',
    name: '剑气凌霄',
    pair: ['lv', 'jian'],
    color: '#5CC8FF',
    badgeBg: '#245F7D',
    badgeBorder: '#9EE6FF',
    shortDesc: '相邻青锋剑射程+1格且获得30%暴击率'
  }
];
