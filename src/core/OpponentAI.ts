import { SYNERGY_RULES } from '../config/synergies';
import { UNIT_DEFS } from '../config/units';
import type { BoardState } from './BoardState';
import { getEnemyGridPos } from './CombatSystem';
import type { GridCoord, ImmortalUnitId, UnitId } from './types';

export interface AIDecisionEvents {
  onMerge?: (col: number, row: number, newLevel: number) => void;
  onExpand?: (col: number, row: number) => void;
  onNewSynergy?: (name: string, col: number, row: number) => void;
}

export class OpponentAI {
  // Wait ~3.1s during opening boat voyage + reef stumble, then briskly build defense before Wave 1 spawns (just like 0:07 in video!)
  private timer = 3.1;
  readonly decisionInterval: number;
  readonly skillLevel: number;
  readonly unlockedHeroes: ImmortalUnitId[];

  constructor(decisionInterval: number, skillLevel: number, unlockedHeroes: ImmortalUnitId[]) {
    this.decisionInterval = Math.max(0.6, decisionInterval);
    this.skillLevel = Math.max(0.2, Math.min(1.0, skillLevel));
    this.unlockedHeroes = unlockedHeroes;
  }

  update(board: BoardState, wave: number, dt: number, events?: AIDecisionEvents): void {
    this.timer -= dt;
    if (this.timer > 0) return;

    const combatUnits = board.units.filter(u => UNIT_DEFS[u.unitId].range > 0).length;
    const tongOnBoard = board.units.filter(u => u.unitId === 'tong').length;
    const maxTongAllowed = wave <= 3 ? 1 : 2;

    // Fast human-like opening in Wave 1 until 3 defenders are on board (guarantees 0% Wave 1-4 early wipe!),
    // then pace by rank skill (casual low-rank AI slows down under Wave 5+ pressure, high-rank stays sharp).
    if (wave === 1 && combatUnits < 3) {
      this.timer = Math.min(this.decisionInterval, 0.78 + Math.random() * 0.30);
    } else {
      const latePressureSlowdown = wave >= 5 ? 1 + (1 - this.skillLevel) * 0.75 : 1.0;
      this.timer = this.decisionInterval * latePressureSlowdown * (0.84 + Math.random() * 0.32);
    }

    // Casual low-rank AI occasionally hesitates on complex mid/late-game scaling (Wave 5+)
    if (wave >= 5 && combatUnits >= 3 && Math.random() > this.skillLevel + 0.26) {
      return;
    }

    const emptyCells = board.getEmptyUnlockedCells();
    const hasBenchCombat = board.bench.some(
      b => b !== null && b.kind === 'unit' && UNIT_DEFS[b.unitId].range > 0
    );

    // Priority 0 (Opening Defense Guard): Ensure at least 3 combat units on board BEFORE planting Lotus or Tong!
    if (combatUnits < 3) {
      if (!hasBenchCombat && board.dan >= board.getCurrentRecruitCost() && board.getEmptyBenchCount() >= 1) {
        board.recruit(this.unlockedHeroes, wave);
        return;
      }
      if (hasBenchCombat && emptyCells.length > 0) {
        const idx = this.pickBestBenchUnitIndex(board, true, tongOnBoard, maxTongAllowed);
        if (idx >= 0) {
          const item = board.bench[idx] as { kind: 'unit'; unitId: UnitId; level: number };
          const cell = this.pickBestPlacementCell(board, emptyCells, item.unitId);
          const res = board.applyBenchToBoard(idx, cell.col, cell.row);
          if (res.action === 'deploy') {
            if (res.newlyActivated?.[0]) events?.onNewSynergy?.(res.newlyActivated[0], cell.col, cell.row);
            return;
          }
        }
      }
    }

    // Priority 1: Use Lotus to expand board if we have one and room to expand
    const lotusIdx = board.bench.findIndex(b => b && b.kind === 'lotus');
    if (lotusIdx >= 0) {
      const expandable = board.getExpandableCells();
      if (expandable.length > 0) {
        const pick = this.pickBestExpandCell(board, expandable);
        if (board.applyBenchToBoard(lotusIdx, pick.col, pick.row).action === 'expand') {
          events?.onExpand?.(pick.col, pick.row);
          return;
        }
      } else {
        board.recycleUnit({ kind: 'bench', idx: lotusIdx });
      }
    }

    // Priority 2: Merge bench unit onto matching board unit (keeps unit count steady while boosting firepower!)
    for (let i = 0; i < board.bench.length; i++) {
      const item = board.bench[i];
      if (!item || item.kind !== 'unit' || item.level >= 5) continue;
      const match = board.units.find(u => u.unitId === item.unitId && u.level === item.level);
      if (match) {
        const res = board.applyBenchToBoard(i, match.col, match.row);
        if (res.action === 'merge' && res.mergedLevel) {
          events?.onMerge?.(match.col, match.row, res.mergedLevel);
          if (res.newlyActivated?.[0]) events?.onNewSynergy?.(res.newlyActivated[0], match.col, match.row);
          return;
        }
      }
    }

    // Priority 3: Merge identical units already on board (only when we won't drop below 3 combat defenders, or board is full)
    if (combatUnits >= 4 || emptyCells.length === 0) {
      for (let i = 0; i < board.units.length; i++) {
        for (let j = i + 1; j < board.units.length; j++) {
          const a = board.units[i];
          const b = board.units[j];
          if (a.unitId === b.unitId && a.level === b.level && a.level < 5) {
            if (combatUnits <= 3 && UNIT_DEFS[a.unitId].range > 0 && emptyCells.length > 0) continue;
            // Keep whichever of (a, b) sits in a higher-scoring tactical cell
            const scoreA = this.evaluateCellForUnit(board, { col: a.col, row: a.row }, a.unitId, true);
            const scoreB = this.evaluateCellForUnit(board, { col: b.col, row: b.row }, b.unitId, true);
            const [fromU, toU] = scoreA > scoreB ? [b, a] : [a, b];
            const res = board.applyBoardToBoard(fromU.col, fromU.row, toU.col, toU.row);
            if (res.action === 'merge' && res.mergedLevel) {
              events?.onMerge?.(toU.col, toU.row, res.mergedLevel);
              if (res.newlyActivated?.[0]) events?.onNewSynergy?.(res.newlyActivated[0], toU.col, toU.row);
              return;
            }
          }
        }
      }
    }

    // Priority 4: Deploy unit from bench onto best empty cell
    if (emptyCells.length > 0) {
      const bestBenchIdx = this.pickBestBenchUnitIndex(board, false, tongOnBoard, maxTongAllowed);
      if (bestBenchIdx >= 0) {
        const item = board.bench[bestBenchIdx] as { kind: 'unit'; unitId: UnitId; level: number };
        const cell = this.pickBestPlacementCell(board, emptyCells, item.unitId);
        const res = board.applyBenchToBoard(bestBenchIdx, cell.col, cell.row);
        if (res.action === 'deploy') {
          if (res.newlyActivated?.[0]) events?.onNewSynergy?.(res.newlyActivated[0], cell.col, cell.row);
          return;
        }
      }
    }

    // Priority 5: Merge identical items inside bench to free space
    for (let i = 0; i < 6; i++) {
      for (let j = i + 1; j < 6; j++) {
        const a = board.bench[i];
        const b = board.bench[j];
        if (a && b && a.kind === 'unit' && b.kind === 'unit' && a.unitId === b.unitId && a.level === b.level && a.level < 5) {
          board.applyBenchToBench(i, j);
          return;
        }
      }
    }

    // Priority 6: Recruit if affordable and bench has space
    const minFree = board.units.length < 5 ? 1 : 2;
    if (board.dan >= board.getCurrentRecruitCost() && board.getEmptyBenchCount() >= minFree) {
      board.recruit(this.unlockedHeroes, wave);
      return;
    }

    // Priority 6.5 (Human-like Micro Repositioning / "挪兵追砍" like 0:22 in 《赵云与阿斗》!):
    // If an enemy has marched past early defenders, move an idle out-of-range melee/mid-range unit to intercept!
    if (board.enemies.length > 0 && emptyCells.length > 0 && Math.random() < this.skillLevel + 0.15) {
      if (this.tryRepositionIdleDefender(board, emptyCells, events)) {
        return;
      }
    }

    // Priority 7: Recycle excess Tong or weakest Lv.1 non-hero if bench/board is clogged
    if (board.getEmptyBenchCount() === 0) {
      const excessTongBench = board.bench.findIndex(b => b && b.kind === 'unit' && b.unitId === 'tong' && tongOnBoard >= maxTongAllowed);
      if (excessTongBench >= 0) {
        board.recycleUnit({ kind: 'bench', idx: excessTongBench });
        return;
      }
      if (emptyCells.length === 0) {
        const trashIdx = board.bench.findIndex(b => b && b.kind === 'unit' && !UNIT_DEFS[b.unitId].isHero && b.level === 1);
        if (trashIdx >= 0) {
          board.recycleUnit({ kind: 'bench', idx: trashIdx });
        } else {
          const boardTrash = board.units.find(u => !UNIT_DEFS[u.unitId].isHero && u.level === 1);
          if (boardTrash) board.recycleUnit({ kind: 'board', col: boardTrash.col, row: boardTrash.row });
        }
      }
    }
  }

  private pickBestBenchUnitIndex(
    board: BoardState,
    combatOnly: boolean,
    tongOnBoard: number,
    maxTongAllowed: number
  ): number {
    let bestIdx = -1;
    let bestScore = -1;
    for (let i = 0; i < board.bench.length; i++) {
      const it = board.bench[i];
      if (!it || it.kind !== 'unit') continue;
      const def = UNIT_DEFS[it.unitId];
      if (combatOnly && def.range <= 0) continue;
      if (it.unitId === 'tong' && tongOnBoard >= maxTongAllowed) continue;
      const score = (def.isHero ? 34 : it.unitId === 'tong' ? 16 : 20) + it.level * 6;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  private pickBestExpandCell(board: BoardState, cells: GridCoord[]): GridCoord {
    // Prefer unlocking cells closest to the spawn lane & main road!
    return cells.reduce((best, cur) => {
      const scoreCur = this.roadProximityScore(board, cur);
      const scoreBest = this.roadProximityScore(board, best);
      return scoreCur > scoreBest ? cur : best;
    }, cells[0]);
  }

  private roadProximityScore(board: BoardState, c: GridCoord): number {
    let s = 0;
    const totalPath = board.path.length;
    for (let i = 0; i < totalPath; i++) {
      const p = board.path[i];
      const dist = Math.hypot(p.col - c.col, p.row - c.row);
      if (dist <= 2.3) {
        // Slightly favor spawn-half of road so enemies take fire immediately out of the gate!
        const earlyWeight = i < totalPath * 0.6 ? 1.35 : 1.0;
        s += (2.5 - dist) * earlyWeight;
      }
    }
    return s;
  }

  private evaluateCellForUnit(board: BoardState, c: GridCoord, unitId: UnitId, useSynergy: boolean): number {
    const def = UNIT_DEFS[unitId];

    // Economy Tong prefers tucked-away inner cells so prime road-adjacent slots stay open for attackers!
    if (def.range <= 0) {
      let score = -this.roadProximityScore(board, c) * 2.5;
      if (useSynergy) {
        for (const u of board.units) {
          if (u.unitId === 'zhang' && Math.abs(u.col - c.col) + Math.abs(u.row - c.row) === 1) {
            score += 65;
          }
        }
      }
      return score;
    }

    // Combat units MUST cover the road (never drop melee units into dead corners at any rank!)
    let coveredTiles = 0;
    let earlyLaneBonus = 0;
    const effRange = def.range >= 50 ? 6.0 : def.range;
    for (let i = 0; i < board.path.length; i++) {
      const p = board.path[i];
      const dist = Math.hypot(p.col - c.col, p.row - c.row);
      if (dist <= effRange + 0.05) {
        coveredTiles += 1;
        if (i <= 8) earlyLaneBonus += 2.2; // Guard spawn & front lane like 《赵云与阿斗》!
      }
    }

    let score = coveredTiles === 0 ? -500 : coveredTiles * 8 + earlyLaneBonus;

    // Higher-rank AI also actively seeks Eight-Immortal Cross-Synergies & He Xiangu aura
    if (useSynergy) {
      for (const u of board.units) {
        if (u.col === c.col && u.row === c.row) continue;
        const manhattan = Math.abs(u.col - c.col) + Math.abs(u.row - c.row);
        if (manhattan === 1) {
          for (const rule of SYNERGY_RULES) {
            if (
              (rule.pair[0] === unitId && rule.pair[1] === u.unitId) ||
              (rule.pair[1] === unitId && rule.pair[0] === u.unitId)
            ) {
              score += 55;
            }
          }
        }
        if (u.unitId === 'he' && Math.abs(u.col - c.col) <= 1 && Math.abs(u.row - c.row) <= 1) {
          score += 18;
        }
      }
    }
    return score;
  }

  private tryRepositionIdleDefender(
    board: BoardState,
    emptyCells: GridCoord[],
    events?: AIDecisionEvents
  ): boolean {
    // Find furthest living enemy along the path
    let leadEnemy = board.enemies[0];
    for (const e of board.enemies) {
      if (e.hp > 0 && e.pathPos > leadEnemy.pathPos) leadEnemy = e;
    }
    if (!leadEnemy || leadEnemy.hp <= 0 || leadEnemy.pathPos < 6.5) return false;
    const leadPos = getEnemyGridPos(board, leadEnemy);

    // Find a short/mid-range unit that currently cannot hit ANY living enemy
    const idleUnit = board.units.find(u => {
      const def = UNIT_DEFS[u.unitId];
      if (def.range <= 0 || def.range >= 3.3) return false;
      return !board.enemies.some(e => {
        if (e.hp <= 0) return false;
        const ep = getEnemyGridPos(board, e);
        return Math.hypot(ep.col - u.col, ep.row - u.row) <= def.range;
      });
    });
    if (!idleUnit) return false;

    const range = UNIT_DEFS[idleUnit.unitId].range;
    // Find an empty unlocked cell that CAN immediately hit the escaping leadEnemy!
    const interceptCell = emptyCells.find(
      c => Math.hypot(leadPos.col - c.col, leadPos.row - c.row) <= range - 0.1
    );
    if (!interceptCell) return false;

    const res = board.applyBoardToBoard(idleUnit.col, idleUnit.row, interceptCell.col, interceptCell.row);
    if (res.action === 'move') {
      if (res.newlyActivated?.[0]) {
        events?.onNewSynergy?.(res.newlyActivated[0], interceptCell.col, interceptCell.row);
      }
      return true;
    }
    return false;
  }

  private pickBestPlacementCell(board: BoardState, cells: GridCoord[], unitId: UnitId): GridCoord {
    const useSynergy = Math.random() < this.skillLevel;
    const jitterSpan = (1 - this.skillLevel) * 14;
    let best = cells[0];
    let bestScore = -9999;
    for (const c of cells) {
      const score = this.evaluateCellForUnit(board, c, unitId, useSynergy) + Math.random() * jitterSpan;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }
}
