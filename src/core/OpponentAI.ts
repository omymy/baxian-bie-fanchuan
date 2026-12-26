import { SYNERGY_RULES } from '../config/synergies';
import { UNIT_DEFS } from '../config/units';
import type { BoardState } from './BoardState';
import type { GridCoord, ImmortalUnitId, UnitId } from './types';

export interface AIDecisionEvents {
  onMerge?: (col: number, row: number, newLevel: number) => void;
  onExpand?: (col: number, row: number) => void;
  onNewSynergy?: (name: string, col: number, row: number) => void;
}

export class OpponentAI {
  private timer = 1.6;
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
    // Slight human-like rhythm variance
    this.timer = this.decisionInterval * (0.78 + Math.random() * 0.44);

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

    // Priority 2: Merge bench unit onto matching board unit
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

    // Priority 3: Merge identical units already on board
    for (let i = 0; i < board.units.length; i++) {
      for (let j = i + 1; j < board.units.length; j++) {
        const a = board.units[i];
        const b = board.units[j];
        if (a.unitId === b.unitId && a.level === b.level && a.level < 5) {
          // Keep unit closer to action / higher synergy
          const res = board.applyBoardToBoard(a.col, a.row, b.col, b.row);
          if (res.action === 'merge' && res.mergedLevel) {
            events?.onMerge?.(b.col, b.row, res.mergedLevel);
            if (res.newlyActivated?.[0]) events?.onNewSynergy?.(res.newlyActivated[0], b.col, b.row);
            return;
          }
        }
      }
    }

    // Priority 4: Deploy unit from bench onto best empty cell (synergy-aware!)
    const emptyCells = board.getEmptyUnlockedCells();
    if (emptyCells.length > 0) {
      // Prioritize heroes and economy Tong first
      let bestBenchIdx = -1;
      let bestScore = -1;
      for (let i = 0; i < board.bench.length; i++) {
        const it = board.bench[i];
        if (!it || it.kind !== 'unit') continue;
        const score = (UNIT_DEFS[it.unitId].isHero ? 30 : it.unitId === 'tong' ? 22 : 10) + it.level * 5;
        if (score > bestScore) {
          bestScore = score;
          bestBenchIdx = i;
        }
      }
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

    // Priority 6: Recruit if affordable and bench has >= 2 empty slots (or >= 1 if low unit count)
    const minFree = board.units.length < 4 ? 1 : 2;
    if (board.dan >= board.getCurrentRecruitCost() && board.getEmptyBenchCount() >= minFree) {
      board.recruit(this.unlockedHeroes, wave);
      return;
    }

    // Priority 7: If completely board-full & bench-full, recycle weakest Lv.1 non-hero to stay unstuck
    if (emptyCells.length === 0 && board.getEmptyBenchCount() === 0) {
      const trashIdx = board.bench.findIndex(b => b && b.kind === 'unit' && !UNIT_DEFS[b.unitId].isHero && b.level === 1);
      if (trashIdx >= 0) {
        board.recycleUnit({ kind: 'bench', idx: trashIdx });
      } else {
        const boardTrash = board.units.find(u => !UNIT_DEFS[u.unitId].isHero && u.level === 1);
        if (boardTrash) board.recycleUnit({ kind: 'board', col: boardTrash.col, row: boardTrash.row });
      }
    }
  }

  private pickBestExpandCell(board: BoardState, cells: GridCoord[]): GridCoord {
    // Prefer cells adjacent to road (col 5 or row 3 on top board; col 1 or row 1 on bottom)
    return cells.reduce((best, cur) => {
      const scoreCur = board.isTop ? (cur.col + cur.row) : ((6 - cur.col) + (5 - cur.row));
      const scoreBest = board.isTop ? (best.col + best.row) : ((6 - best.col) + (5 - best.row));
      return scoreCur > scoreBest ? cur : best;
    }, cells[0]);
  }

  private pickBestPlacementCell(board: BoardState, cells: GridCoord[], unitId: UnitId): GridCoord {
    if (Math.random() > this.skillLevel) {
      return cells[Math.floor(Math.random() * cells.length)];
    }
    let best = cells[0];
    let bestScore = -999;
    for (const c of cells) {
      let score = 0;
      // Synergy bonus if orthogonally adjacent to a synergy partner!
      for (const u of board.units) {
        const d = Math.abs(u.col - c.col) + Math.abs(u.row - c.row);
        if (d === 1) {
          for (const rule of SYNERGY_RULES) {
            if (
              (rule.pair[0] === unitId && rule.pair[1] === u.unitId) ||
              (rule.pair[1] === unitId && rule.pair[0] === u.unitId)
            ) {
              score += 50;
            }
          }
        }
        if (u.unitId === 'he' && Math.abs(u.col - c.col) <= 1 && Math.abs(u.row - c.row) <= 1) {
          score += 18;
        }
      }
      // Put economy Tong slightly tucked away, combat units near lane edges
      const nearLane = board.isTop ? (c.col === 5 || c.row === 3 ? 8 : 0) : (c.col === 1 || c.row === 1 ? 8 : 0);
      score += unitId === 'tong' ? -nearLane : nearLane;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }
}
