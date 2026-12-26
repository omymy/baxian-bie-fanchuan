import type { GridCoord, MapId } from '../core/types';

export interface MapDef {
  id: MapId;
  name: string;
  subtitle: string;
  unlockRankIndex: number;
  seaColorA: string;
  seaColorB: string;
  roadColor: string;
  bossName: string;
  /** Bottom half-board path from spawn cave (0) to Immortal Boat (last) */
  bottomPath: GridCoord[];
  /** Bottom half-board initial unlocked buildable cells */
  initialUnlocked: GridCoord[];
  /** Optional blocked reef cells inside 5x4 inner area */
  blockedCells?: GridCoord[];
}

export interface ChallengeStageDef {
  stage: number;
  name: string;
  mapId: MapId;
  targetWaves: number;
  startDan: number;
  boatHp: number;
  rewardMerit: number;
  desc: string;
}

// Standard 15-cell U-perimeter path around the 5x4 buildable sea grid
const STANDARD_BOTTOM_PATH: GridCoord[] = [
  { col: 0, row: 4 }, // Spawn Vortex (bottom-left)
  { col: 0, row: 3 },
  { col: 0, row: 2 },
  { col: 0, row: 1 },
  { col: 0, row: 0 },
  { col: 1, row: 0 },
  { col: 2, row: 0 },
  { col: 3, row: 0 },
  { col: 4, row: 0 },
  { col: 5, row: 0 },
  { col: 6, row: 0 },
  { col: 6, row: 1 },
  { col: 6, row: 2 },
  { col: 6, row: 3 },
  { col: 6, row: 4 }  // Immortal Boat (bottom-right)
];

export const MAP_DEFS: Record<MapId, MapDef> = {
  penglai: {
    id: 'penglai',
    name: '东海 · 蓬莱湾',
    subtitle: '风平浪静 · 经典环湾航道',
    unlockRankIndex: 0,
    seaColorA: '#79ABA1',
    seaColorB: '#70A298',
    roadColor: '#D1C0A5',
    bossName: '巨钳蟹将',
    bottomPath: STANDARD_BOTTOM_PATH,
    initialUnlocked: [
      { col: 1, row: 1 }, { col: 2, row: 1 }, { col: 3, row: 1 },
      { col: 1, row: 2 }, { col: 2, row: 2 }, { col: 3, row: 2 }
    ]
  },
  liusha: {
    id: 'liusha',
    name: '流沙暗礁',
    subtitle: '中路高台 · 先攻压制',
    unlockRankIndex: 1,
    seaColorA: '#8CA58D',
    seaColorB: '#809A82',
    roadColor: '#D8C59E',
    bossName: '龙太子敖丙',
    bottomPath: STANDARD_BOTTOM_PATH,
    initialUnlocked: [
      { col: 2, row: 1 }, { col: 3, row: 1 }, { col: 4, row: 1 },
      { col: 2, row: 2 }, { col: 3, row: 2 }, { col: 4, row: 2 }
    ]
  },
  miwu: {
    id: 'miwu',
    name: '迷雾鬼海',
    subtitle: '海雾弥漫 · 雷法破迷',
    unlockRankIndex: 2,
    seaColorA: '#6E8E99',
    seaColorB: '#65848F',
    roadColor: '#C5BEAF',
    bossName: '龙太子敖丙',
    bottomPath: STANDARD_BOTTOM_PATH,
    initialUnlocked: [
      { col: 1, row: 1 }, { col: 2, row: 1 }, { col: 1, row: 2 },
      { col: 2, row: 2 }, { col: 3, row: 2 }, { col: 3, row: 3 }
    ]
  },
  guixu: {
    id: 'guixu',
    name: '归墟漩涡',
    subtitle: '双岸对称 · 极限合成',
    unlockRankIndex: 3,
    seaColorA: '#5D8794',
    seaColorB: '#537C89',
    roadColor: '#C7B8A1',
    bossName: '东海龙王',
    bottomPath: STANDARD_BOTTOM_PATH,
    initialUnlocked: [
      { col: 1, row: 1 }, { col: 1, row: 2 }, { col: 2, row: 2 },
      { col: 4, row: 2 }, { col: 5, row: 2 }, { col: 5, row: 1 }
    ]
  },
  longgong: {
    id: 'longgong',
    name: '水晶龙宫',
    subtitle: '终极决战 · 怒涛试炼',
    unlockRankIndex: 4,
    seaColorA: '#528A9B',
    seaColorB: '#497F90',
    roadColor: '#D4C8B4',
    bossName: '东海龙王',
    bottomPath: STANDARD_BOTTOM_PATH,
    initialUnlocked: [
      { col: 2, row: 1 }, { col: 3, row: 1 }, { col: 1, row: 2 },
      { col: 2, row: 2 }, { col: 3, row: 2 }, { col: 4, row: 2 }
    ]
  }
};

export const MAP_ORDER: MapId[] = ['penglai', 'liusha', 'miwu', 'guixu', 'longgong'];

export function getMirroredTopPath(bottomPath: GridCoord[]): GridCoord[] {
  // 180-degree central symmetry: (col, row) -> (6 - col, 4 - row)
  return bottomPath.map(p => ({ col: 6 - p.col, row: 4 - p.row }));
}

export function getMirroredTopCells(cells: GridCoord[]): GridCoord[] {
  return cells.map(p => ({ col: 6 - p.col, row: 4 - p.row }));
}

export const CHALLENGE_STAGES: ChallengeStageDef[] = [
  { stage: 1, name: '初入蓬莱', mapId: 'penglai', targetWaves: 5, startDan: 24, boatHp: 3, rewardMerit: 120, desc: '击退第5波巨钳蟹将即可通关！' },
  { stage: 2, name: '暗礁疾潮', mapId: 'liusha', targetWaves: 8, startDan: 22, boatHp: 3, rewardMerit: 220, desc: '善用寒冰与芭蕉扇稳守8波！' },
  { stage: 3, name: '迷雾破龙', mapId: 'miwu', targetWaves: 10, startDan: 22, boatHp: 3, rewardMerit: 350, desc: '迎战第10波龙太子敖丙！' },
  { stage: 4, name: '归墟孤舟', mapId: 'guixu', targetWaves: 12, startDan: 20, boatHp: 3, rewardMerit: 500, desc: '双岸起步，12波高强度试炼！' },
  { stage: 5, name: '直捣龙宫', mapId: 'longgong', targetWaves: 15, startDan: 25, boatHp: 4, rewardMerit: 880, desc: '正面斩杀第15波东海龙王！' }
];
