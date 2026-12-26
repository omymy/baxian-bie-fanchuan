import { getMirroredTopCells, getMirroredTopPath, MAP_DEFS } from '../config/maps';
import {
  getDrawWeights,
  getRecruitCost,
  getRecycleRefund,
  UNIT_DEFS
} from '../config/units';
import { evaluateSynergies } from './SynergySystem';
import type {
  BenchItem,
  EnemyInstance,
  GridCoord,
  ImmortalUnitId,
  LootItem,
  MapId,
  SynergyLink,
  UnitId,
  UnitInstance
} from './types';

let uidSeq = 1;
export function nextUid(prefix: string): string {
  uidSeq += 1;
  return `${prefix}_${uidSeq}`;
}

export function cellKey(col: number, row: number): string {
  return `${col},${row}`;
}

export class BoardState {
  readonly isTop: boolean;
  readonly mapId: MapId;
  readonly path: GridCoord[];
  readonly blockedCells = new Set<string>();
  readonly unlockedCells = new Set<string>();

  dan: number;
  boatHp: number;
  maxBoatHp: number;
  boatShield = 0;
  boatHitTimer = 0;
  recruitCount = 0;
  noHeroStreak = 0;
  hasPulledTong = false;

  units: UnitInstance[] = [];
  enemies: EnemyInstance[] = [];
  bench: (BenchItem | null)[] = [null, null, null, null, null, null];
  loot: LootItem[] = [];

  synergyLinks: SynergyLink[] = [];
  activeSynergyNames: string[] = [];
  seenSynergies = new Set<string>();
  immortalCount = 0;
  eightImmortalsUltTriggered = false;

  totalKills = 0;
  totalDamage = 0;
  artifactBonuses: Record<ImmortalUnitId, { atkBonus: number; spdBonus: number }>;

  constructor(
    isTop: boolean,
    mapId: MapId,
    startDan = 20,
    boatHp = 3,
    artifactBonuses?: Record<ImmortalUnitId, { atkBonus: number; spdBonus: number }>
  ) {
    this.isTop = isTop;
    this.mapId = mapId;
    const def = MAP_DEFS[mapId];
    this.path = isTop ? getMirroredTopPath(def.bottomPath) : def.bottomPath.slice();
    const initCells = isTop ? getMirroredTopCells(def.initialUnlocked) : def.initialUnlocked;
    for (const c of initCells) {
      this.unlockedCells.add(cellKey(c.col, c.row));
    }
    if (def.blockedCells) {
      const blocked = isTop ? getMirroredTopCells(def.blockedCells) : def.blockedCells;
      for (const c of blocked) this.blockedCells.add(cellKey(c.col, c.row));
    }

    this.dan = startDan;
    this.boatHp = boatHp;
    this.maxBoatHp = boatHp;
    this.artifactBonuses = artifactBonuses ?? {
      lv: { atkBonus: 0, spdBonus: 0 },
      li: { atkBonus: 0, spdBonus: 0 },
      he: { atkBonus: 0, spdBonus: 0 },
      zhong: { atkBonus: 0, spdBonus: 0 },
      zhang: { atkBonus: 0, spdBonus: 0 },
      han: { atkBonus: 0, spdBonus: 0 },
      lan: { atkBonus: 0, spdBonus: 0 },
      cao: { atkBonus: 0, spdBonus: 0 }
    };
  }

  isInnerBuildable(col: number, row: number): boolean {
    if (col < 1 || col > 5) return false;
    // Top half inner rows are 0..3; bottom half inner rows are 1..4
    if (this.isTop) {
      if (row < 0 || row > 3) return false;
    } else {
      if (row < 1 || row > 4) return false;
    }
    return !this.blockedCells.has(cellKey(col, row));
  }

  isCellUnlocked(col: number, row: number): boolean {
    return this.unlockedCells.has(cellKey(col, row));
  }

  allCellsUnlocked(): boolean {
    return this.unlockedCells.size >= 20 - this.blockedCells.size;
  }

  canUnlockCell(col: number, row: number): boolean {
    if (!this.isInnerBuildable(col, row)) return false;
    if (this.isCellUnlocked(col, row)) return false;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    return dirs.some(([dc, dr]) => this.unlockedCells.has(cellKey(col + dc, row + dr)));
  }

  getExpandableCells(): GridCoord[] {
    const out: GridCoord[] = [];
    const rMin = this.isTop ? 0 : 1;
    const rMax = this.isTop ? 3 : 4;
    for (let r = rMin; r <= rMax; r++) {
      for (let c = 1; c <= 5; c++) {
        if (this.canUnlockCell(c, r)) out.push({ col: c, row: r });
      }
    }
    return out;
  }

  unlockCell(col: number, row: number): boolean {
    if (!this.canUnlockCell(col, row)) return false;
    this.unlockedCells.add(cellKey(col, row));
    return true;
  }

  getUnitAt(col: number, row: number): UnitInstance | undefined {
    return this.units.find(u => u.col === col && u.row === row);
  }

  getEmptyUnlockedCells(): GridCoord[] {
    const out: GridCoord[] = [];
    for (const key of this.unlockedCells) {
      const [c, r] = key.split(',').map(Number);
      if (!this.getUnitAt(c, r)) out.push({ col: c, row: r });
    }
    return out;
  }

  getEmptyBenchIndex(): number {
    return this.bench.findIndex(item => item === null);
  }

  getEmptyBenchCount(): number {
    return this.bench.filter(x => x === null).length;
  }

  addBenchItem(item: BenchItem): boolean {
    const idx = this.getEmptyBenchIndex();
    if (idx >= 0) {
      this.bench[idx] = item;
      return true;
    }
    // If bench full and item is a unit, allow auto-merging with matching bench unit!
    if (item.kind === 'unit' && item.level < 5) {
      const matchIdx = this.bench.findIndex(
        b => b && b.kind === 'unit' && b.unitId === item.unitId && b.level === item.level
      );
      if (matchIdx >= 0) {
        const target = this.bench[matchIdx] as Extract<BenchItem, { kind: 'unit' }>;
        target.level += 1;
        return true;
      }
    }
    return false;
  }

  getCurrentRecruitCost(): number {
    return getRecruitCost(this.recruitCount);
  }

  recruit(
    unlockedHeroes: ImmortalUnitId[],
    wave: number,
    options?: { free?: boolean; guaranteedHero?: boolean; tutorialFirstPull?: boolean }
  ): { ok: boolean; reason?: string; items: BenchItem[] } {
    const free = !!options?.free;
    const cost = this.getCurrentRecruitCost();
    if (!free && this.dan < cost) {
      return { ok: false, reason: '仙丹不足', items: [] };
    }
    if (this.getEmptyBenchCount() === 0) {
      return { ok: false, reason: '聚灵坛已满，请先布阵或合成', items: [] };
    }

    if (!free) {
      this.dan -= cost;
      this.recruitCount += 1;
    }

    const rolled: BenchItem[] = [];
    const countToRoll = Math.min(5, Math.max(1, this.getEmptyBenchCount()));

    if (options?.tutorialFirstPull) {
      const scripted: BenchItem[] = [
        { kind: 'unit', unitId: 'jian', level: 1 },
        { kind: 'unit', unitId: 'jian', level: 1 },
        { kind: 'unit', unitId: 'tong', level: 1 },
        { kind: 'lotus' },
        { kind: 'unit', unitId: 'lv', level: 1 }
      ];
      for (const it of scripted.slice(0, countToRoll)) {
        if (this.addBenchItem(it)) rolled.push(it);
      }
      this.hasPulledTong = true;
      this.noHeroStreak = 0;
      return { ok: true, items: rolled };
    }

    const weights = getDrawWeights(wave, this.allCellsUnlocked());
    const totalW = weights.baseW + weights.tongW + weights.lotusW + weights.heroW;
    const combatBasics: UnitId[] = ['jian', 'fu', 'lei', 'bing'];
    const heroPool: ImmortalUnitId[] = unlockedHeroes.length > 0 ? unlockedHeroes : ['lv', 'li', 'he', 'zhong'];

    let gotHeroThisPull = false;
    const forceHero = !!options?.guaranteedHero || this.noHeroStreak >= 2;

    for (let i = 0; i < countToRoll; i++) {
      let item: BenchItem;
      if (i === countToRoll - 1 && forceHero && !gotHeroThisPull) {
        const h = heroPool[Math.floor(Math.random() * heroPool.length)];
        item = { kind: 'unit', unitId: h, level: 1 };
        gotHeroThisPull = true;
      } else if (i === 0 && !this.hasPulledTong && this.recruitCount >= 2) {
        item = { kind: 'unit', unitId: 'tong', level: 1 };
        this.hasPulledTong = true;
      } else {
        const r = Math.random() * totalW;
        if (r < weights.baseW) {
          const u = combatBasics[Math.floor(Math.random() * combatBasics.length)];
          item = { kind: 'unit', unitId: u, level: 1 };
        } else if (r < weights.baseW + weights.tongW) {
          item = { kind: 'unit', unitId: 'tong', level: 1 };
          this.hasPulledTong = true;
        } else if (r < weights.baseW + weights.tongW + weights.lotusW) {
          item = { kind: 'lotus' };
        } else {
          const h = heroPool[Math.floor(Math.random() * heroPool.length)];
          item = { kind: 'unit', unitId: h, level: 1 };
          gotHeroThisPull = true;
        }
      }
      if (this.addBenchItem(item)) rolled.push(item);
    }

    if (gotHeroThisPull) this.noHeroStreak = 0;
    else this.noHeroStreak += 1;

    return { ok: true, items: rolled };
  }

  createUnitInstance(unitId: UnitId, level: number, col: number, row: number): UnitInstance {
    return {
      uid: nextUid('u'),
      unitId,
      level,
      col,
      row,
      attackCooldown: 0.15,
      skillTimer: 1.5,
      attackCount: 0,
      animTimer: 0,
      animAngle: 0,
      spawnPop: 1,
      frozenTimer: 0,
      activeSynergies: [],
      buffAtkSpeedMult: 1,
      buffDamageMult: 1,
      buffRangeBonus: 0,
      buffCritChance: 0,
      buffBurnSword: false,
      buffFireTornado: false,
      buffVulnerability: false,
      buffDoubleDanChance: 0,
      buffLootDropBonus: false,
      buffDanCooldownMult: 1
    };
  }

  recalcSynergies(): { newlyActivated: string[]; triggerEightUlt: boolean } {
    const res = evaluateSynergies(this.units);
    this.synergyLinks = res.links;
    this.activeSynergyNames = res.activeNames;
    this.immortalCount = res.immortalCount;

    const newlyActivated: string[] = [];
    for (const name of res.activeNames) {
      if (!this.seenSynergies.has(name)) {
        this.seenSynergies.add(name);
        newlyActivated.push(name);
      }
    }
    let triggerEightUlt = false;
    if (res.eightImmortalsActive && !this.eightImmortalsUltTriggered) {
      this.eightImmortalsUltTriggered = true;
      triggerEightUlt = true;
    }
    return { newlyActivated, triggerEightUlt };
  }

  applyBenchToBoard(
    benchIdx: number,
    col: number,
    row: number
  ): {
    action: 'none' | 'expand' | 'deploy' | 'merge' | 'swap';
    mergedLevel?: number;
    newlyActivated?: string[];
    triggerEightUlt?: boolean;
  } {
    const item = this.bench[benchIdx];
    if (!item) return { action: 'none' };

    if (item.kind === 'lotus') {
      if (this.unlockCell(col, row)) {
        this.bench[benchIdx] = null;
        return { action: 'expand' };
      }
      return { action: 'none' };
    }

    if (!this.isCellUnlocked(col, row)) return { action: 'none' };
    const existing = this.getUnitAt(col, row);

    if (!existing) {
      const u = this.createUnitInstance(item.unitId, item.level, col, row);
      this.units.push(u);
      this.bench[benchIdx] = null;
      const syn = this.recalcSynergies();
      return { action: 'deploy', ...syn };
    }

    if (existing.unitId === item.unitId && existing.level === item.level && existing.level < 5) {
      existing.level += 1;
      existing.spawnPop = 1;
      this.bench[benchIdx] = null;
      const syn = this.recalcSynergies();
      return { action: 'merge', mergedLevel: existing.level, ...syn };
    }

    // Swap bench unit with board unit!
    const prevId = existing.unitId;
    const prevLv = existing.level;
    existing.unitId = item.unitId;
    existing.level = item.level;
    existing.spawnPop = 1;
    existing.attackCount = 0;
    existing.frozenTimer = 0;
    this.bench[benchIdx] = { kind: 'unit', unitId: prevId, level: prevLv };
    const syn = this.recalcSynergies();
    return { action: 'swap', ...syn };
  }

  applyBoardToBoard(
    fromCol: number,
    fromRow: number,
    toCol: number,
    toRow: number
  ): {
    action: 'none' | 'move' | 'merge' | 'swap';
    mergedLevel?: number;
    newlyActivated?: string[];
    triggerEightUlt?: boolean;
  } {
    if (fromCol === toCol && fromRow === toRow) return { action: 'none' };
    if (!this.isCellUnlocked(toCol, toRow)) return { action: 'none' };
    const src = this.getUnitAt(fromCol, fromRow);
    if (!src) return { action: 'none' };
    const dst = this.getUnitAt(toCol, toRow);

    if (!dst) {
      src.col = toCol;
      src.row = toRow;
      src.spawnPop = 0.7;
      const syn = this.recalcSynergies();
      return { action: 'move', ...syn };
    }

    if (dst.unitId === src.unitId && dst.level === src.level && dst.level < 5) {
      dst.level += 1;
      dst.spawnPop = 1;
      this.units = this.units.filter(u => u.uid !== src.uid);
      const syn = this.recalcSynergies();
      return { action: 'merge', mergedLevel: dst.level, ...syn };
    }

    // Swap positions
    src.col = toCol;
    src.row = toRow;
    dst.col = fromCol;
    dst.row = fromRow;
    src.spawnPop = 0.6;
    dst.spawnPop = 0.6;
    const syn = this.recalcSynergies();
    return { action: 'swap', ...syn };
  }

  applyBenchToBench(fromIdx: number, toIdx: number): { action: 'none' | 'merge' | 'swap'; mergedLevel?: number } {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= 6 || toIdx >= 6) return { action: 'none' };
    const a = this.bench[fromIdx];
    const b = this.bench[toIdx];
    if (!a) return { action: 'none' };
    if (a.kind === 'unit' && b && b.kind === 'unit' && a.unitId === b.unitId && a.level === b.level && b.level < 5) {
      b.level += 1;
      this.bench[fromIdx] = null;
      return { action: 'merge', mergedLevel: b.level };
    }
    this.bench[toIdx] = a;
    this.bench[fromIdx] = b;
    return { action: 'swap' };
  }

  applyBoardToBench(col: number, row: number, benchIdx: number): boolean {
    if (benchIdx < 0 || benchIdx >= 6) return false;
    const src = this.getUnitAt(col, row);
    if (!src) return false;
    const target = this.bench[benchIdx];
    if (!target) {
      this.bench[benchIdx] = { kind: 'unit', unitId: src.unitId, level: src.level };
      this.units = this.units.filter(u => u.uid !== src.uid);
      this.recalcSynergies();
      return true;
    }
    if (target.kind === 'unit' && target.unitId === src.unitId && target.level === src.level && target.level < 5) {
      target.level += 1;
      this.units = this.units.filter(u => u.uid !== src.uid);
      this.recalcSynergies();
      return true;
    }
    return false;
  }

  recycleUnit(source: { kind: 'board'; col: number; row: number } | { kind: 'bench'; idx: number }): number {
    if (source.kind === 'board') {
      const u = this.getUnitAt(source.col, source.row);
      if (!u) return 0;
      const refund = getRecycleRefund(u.level, UNIT_DEFS[u.unitId].isHero);
      this.units = this.units.filter(x => x.uid !== u.uid);
      this.dan += refund;
      this.recalcSynergies();
      return refund;
    }
    const item = this.bench[source.idx];
    if (!item) return 0;
    const refund = item.kind === 'lotus' ? 3 : getRecycleRefund(item.level, UNIT_DEFS[item.unitId].isHero);
    this.bench[source.idx] = null;
    this.dan += refund;
    return refund;
  }

  upgradeRandomUnit(): UnitInstance | null {
    const eligible = this.units.filter(u => u.level < 5);
    if (eligible.length === 0) return null;
    // Prefer higher level units (>=2) for great ad satisfaction
    const high = eligible.filter(u => u.level >= 2);
    const pool = high.length > 0 ? high : eligible;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    chosen.level += 1;
    chosen.spawnPop = 1;
    this.recalcSynergies();
    return chosen;
  }
}
