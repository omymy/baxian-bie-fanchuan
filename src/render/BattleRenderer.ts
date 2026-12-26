import { COMPLIANCE_FLAGS } from '../config/compliance';
import { MAP_DEFS } from '../config/maps';
import { SYNERGY_RULES } from '../config/synergies';
import { UNIT_DEFS } from '../config/units';
import { BoardState } from '../core/BoardState';
import { getEnemyGridPos } from '../core/CombatSystem';
import { GameEngine } from '../core/GameEngine';
import type { BenchItem, EnemyInstance, UnitInstance } from '../core/types';
import {
  ADFREE_TAB_RECT,
  ALTAR_RECT,
  BATTLE_DAN_Y,
  BATTLE_HINT_Y,
  BATTLE_HUD_BOTTOM,
  BATTLE_HUD_TOP,
  BATTLE_PROB_BTN_RECT,
  BATTLE_WEATHER_RECT,
  BENCH_SLOT_SIZE,
  BENCH_Y,
  benchSlotRect,
  BOARD_LEFT,
  BOT_BOARD_Y,
  CELL_H,
  CELL_W,
  cellCenter,
  cellRect,
  drawAdFreeTab,
  drawBoat,
  drawDanIcon,
  drawInkPanel,
  drawInkText,
  drawLotusIcon,
  drawMiniIcon,
  drawPaperFullBleed,
  drawSpawnVortex,
  drawWeChatCapsule,
  FONT_UI,
  LOGICAL_W,
  PAUSE_BTN_RECT,
  RECRUIT_BTN_RECT,
  type ScreenBleed,
  SPEED_BTN_RECT,
  THUNDER_AD_BTN_RECT,
  TOP_BOARD_Y,
  ZERO_BLEED
} from './InkArt';
import type { VfxSystem } from './VfxSystem';

export interface DragState {
  active: boolean;
  source:
    | { kind: 'bench'; idx: number; item: BenchItem }
    | { kind: 'board'; col: number; row: number; unit: UnitInstance }
    | null;
  x: number;
  y: number;
  overAltar: boolean;
}

export class BattleRenderer {
  render(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    vfx: VfxSystem,
    drag: DragState,
    time: number,
    isWebPreview: boolean,
    bleed: ScreenBleed = ZERO_BLEED
  ): void {
    ctx.save();
    if (vfx.shakeTimer > 0) {
      const mag = vfx.shakeMag * (vfx.shakeTimer / 0.4);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    drawPaperFullBleed(ctx, bleed);
    this.drawTopHUD(ctx, engine, isWebPreview, bleed);

    // 1. Top Half (AI Opponent or Challenge Lore Banner)
    if (engine.config.mode === 'challenge') {
      this.drawChallengeTopBanner(ctx, engine, time);
    } else {
      this.drawHalfBoard(ctx, engine, engine.opponentBoard, null, time);
    }

    // 2. Center Reef Divider
    this.drawCenterReefDivider(ctx, engine);

    // 3. Bottom Half (Player)
    this.drawHalfBoard(ctx, engine, engine.playerBoard, drag, time);

    // 4. Floating Active Synergy Strip on player open sea (right side)
    this.drawActiveSynergyBadges(ctx, engine.playerBoard);

    // 5. Live VFX Layer
    vfx.render(ctx);

    // 6. 1.0.0 Compliance: Official Changwan Card UI disabled by default
    if (COMPLIANCE_FLAGS.ENABLE_CHANGWAN_UI) {
      drawAdFreeTab(ctx, false, ADFREE_TAB_RECT.y);
    }

    // 7. Bottom Bench, Altar/Recycle Furnace, Recruit Button & Probability Disclosure Button
    this.drawBottomControls(ctx, engine, drag, time);

    // 8. Guided 60s Tutorial Hint Arrow
    if (engine.tutorialStep !== 'none' && engine.tutorialStep !== 'done') {
      this.drawTutorialOverlay(ctx, engine, time);
    }

    // 9. Dragged Ghost Item following pointer
    if (drag.active && drag.source) {
      this.drawDraggedGhost(ctx, drag);
    }

    ctx.restore();
  }

  private drawTopHUD(ctx: CanvasRenderingContext2D, engine: GameEngine, isWebPreview: boolean, bleed: ScreenBleed): void {
    ctx.fillStyle = '#ECE2CC';
    ctx.fillRect(-bleed.left, -bleed.top, LOGICAL_W + bleed.left + bleed.right, BATTLE_HUD_BOTTOM + bleed.top);

    const hudTop = BATTLE_HUD_TOP;
    // Decorative ink gulls
    ctx.strokeStyle = 'rgba(110, 95, 76, 0.35)';
    ctx.lineWidth = 2.2;
    [[148, hudTop + 26], [190, hudTop + 42], [510, hudTop + 32]].forEach(([gx, gy]) => {
      ctx.beginPath();
      ctx.moveTo(gx - 14, gy);
      ctx.quadraticCurveTo(gx - 5, gy - 9, gx, gy);
      ctx.quadraticCurveTo(gx + 5, gy - 9, gx + 14, gy);
      ctx.stroke();
    });

    // Pause Button
    drawInkPanel(ctx, PAUSE_BTN_RECT.x, PAUSE_BTN_RECT.y, PAUSE_BTN_RECT.w, PAUSE_BTN_RECT.h, {
      fill: '#E8DEC6',
      lineWidth: 3.4,
      r: 10,
      seed: 12,
      shadow: false
    });
    ctx.fillStyle = '#332B24';
    ctx.fillRect(PAUSE_BTN_RECT.x + 16, PAUSE_BTN_RECT.y + 14, 8, 26);
    ctx.fillRect(PAUSE_BTN_RECT.x + 30, PAUSE_BTN_RECT.y + 14, 8, 26);

    // 1x / 2x Speed Toggle Button right beside Pause
    const is2x = engine.speedMult === 2;
    drawInkPanel(ctx, SPEED_BTN_RECT.x, SPEED_BTN_RECT.y, SPEED_BTN_RECT.w, SPEED_BTN_RECT.h, {
      fill: is2x ? '#FFE066' : '#E8DEC6',
      stroke: is2x ? '#9E3B12' : '#231D18',
      lineWidth: 3.4,
      r: 10,
      seed: 15,
      shadow: false
    });
    drawInkText(ctx, is2x ? '×2' : '×1', SPEED_BTN_RECT.x + SPEED_BTN_RECT.w / 2, SPEED_BTN_RECT.y + 28, 26, is2x ? '#8E251B' : '#332B24');

    // Dan counter (neatly aligned under Pause + Speed)
    const danY = BATTLE_DAN_Y;
    ctx.fillStyle = '#241E19';
    ctx.beginPath();
    ctx.roundRect(18, danY, 134, 36, 18);
    ctx.fill();
    drawDanIcon(ctx, 36, danY + 18, 16);
    ctx.fillStyle = '#FFE994';
    ctx.font = `bold 24px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.floor(engine.playerBoard.dan)), 96, danY + 19);

    // Map & Wave title (centered safely beside WeChat capsule)
    const isPrep = engine.prepTimer > 0 && engine.tutorialStep !== 'click_recruit';
    const waveLabel = isPrep
      ? `备战布阵 · ${Math.ceil(engine.prepTimer)}秒`
      : engine.targetWaves > 0
        ? `第 ${engine.wave}/${engine.targetWaves} 波`
        : engine.waveConfig.boss
          ? `第 ${engine.wave} 波 · BOSS`
          : `第 ${engine.wave} 波`;
    drawInkText(ctx, engine.getMapName(), LOGICAL_W / 2, hudTop + 32, 32, '#362D24', { strokeColor: '#FAF4E4', strokeWidth: 5 });
    drawInkText(
      ctx,
      waveLabel,
      LOGICAL_W / 2,
      hudTop + 76,
      isPrep ? 30 : 34,
      isPrep ? '#9E3B12' : engine.waveConfig.boss ? '#B0281A' : '#1E1A16',
      {
        strokeColor: '#FAF4E4',
        strokeWidth: 5
      }
    );

    // Wave / Prep progress thin bar under wave title
    const prog = isPrep
      ? Math.max(0, Math.min(1, engine.prepTimer / GameEngine.TOTAL_PREP_DURATION))
      : Math.min(1, engine.waveElapsed / engine.waveConfig.duration);
    const barY = hudTop + 102;
    ctx.fillStyle = 'rgba(35, 28, 22, 0.22)';
    ctx.beginPath();
    ctx.roundRect(LOGICAL_W / 2 - 80, barY, 160, 8, 4);
    ctx.fill();
    ctx.fillStyle = isPrep ? '#E08A1E' : engine.waveConfig.boss ? '#D93B2B' : '#3C8C7E';
    ctx.beginPath();
    ctx.roundRect(LOGICAL_W / 2 - 80, barY, 160 * prog, 8, 4);
    ctx.fill();

    // Weather badge (positioned strictly below WeChat capsule)
    const weatherColor = engine.waveConfig.weather === 'dragon_fury'
      ? '#9E241B'
      : engine.waveConfig.weather === 'sea_fog'
        ? '#455A68'
        : '#2B6E68';
    const wr = BATTLE_WEATHER_RECT;
    drawInkPanel(ctx, wr.x, wr.y, wr.w, wr.h, {
      fill: weatherColor,
      stroke: '#1E1A16',
      lineWidth: 2.2,
      r: 15,
      shadow: false,
      seed: 88,
      jitter: 0.3
    });
    ctx.fillStyle = '#E8FFF8';
    ctx.font = `bold 14px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(engine.waveConfig.weatherLabel, wr.x + wr.w / 2, wr.y + wr.h / 2);

    // Hand-drawn coastal stone & sea-grass trim at HUD bottom
    ctx.strokeStyle = 'rgba(72, 58, 44, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, BATTLE_HUD_BOTTOM);
    ctx.lineTo(LOGICAL_W, BATTLE_HUD_BOTTOM);
    ctx.stroke();

    if (isWebPreview) {
      drawWeChatCapsule(ctx, 20);
    }
  }

  private drawChallengeTopBanner(ctx: CanvasRenderingContext2D, engine: GameEngine, time: number): void {
    const x = BOARD_LEFT;
    const y = TOP_BOARD_Y;
    const w = CELL_W * 7;
    const h = CELL_H * 5;
    drawInkPanel(ctx, x, y, w, h, { fill: '#E5DAC0', stroke: '#231C16', lineWidth: 4, r: 8, shadow: false, seed: 91 });

    // Atmospheric waves
    ctx.fillStyle = 'rgba(110, 158, 148, 0.25)';
    ctx.beginPath();
    ctx.ellipse(LOGICAL_W / 2, y + h * 0.68, 250, h * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    drawInkText(ctx, `东海渡劫 · 第 ${engine.config.challengeStage} 关`, LOGICAL_W / 2, y + h * 0.19, 44, '#8E251B', {
      strokeColor: '#FAF4E4',
      strokeWidth: 6
    });
    drawInkText(ctx, `坚守至第 ${engine.targetWaves} 波并清剿海妖即获胜！`, LOGICAL_W / 2, y + h * 0.32, 25, '#3A3128');

    // Progress stats
    const cardY = y + h * 0.41;
    const cardH = Math.min(126, h * 0.28);
    drawInkPanel(ctx, LOGICAL_W / 2 - 220, cardY, 440, cardH, {
      fill: '#F6EED9',
      stroke: '#8B795E',
      lineWidth: 2.5,
      r: 12,
      shadow: false,
      seed: 93
    });
    ctx.fillStyle = '#2B221A';
    ctx.font = `bold 22px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillText(`已击杀海妖：${engine.playerBoard.totalKills} 只`, LOGICAL_W / 2, cardY + cardH * 0.36);
    ctx.fillStyle = '#9E4B12';
    ctx.font = `bold 19px ${FONT_UI}`;
    ctx.fillText(`当前激活共鸣：${engine.playerBoard.activeSynergyNames.join(' · ') || '暂无（试着让八仙相邻！）'}`, LOGICAL_W / 2, cardY + cardH * 0.74, 412);

    // Swaying decorative boat icon
    drawBoat(ctx, LOGICAL_W / 2, y + h * 0.84, engine.playerBoard.boatHp, engine.playerBoard.maxBoatHp, time, { scale: 0.76 });
  }

  private drawCenterReefDivider(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const yMid = TOP_BOARD_Y + CELL_H * 5;
    const hGap = BOT_BOARD_Y - yMid;
    const boardW = CELL_W * 7;
    ctx.save();

    // Rich coastal reef stone & sea-channel gradient
    const g = ctx.createLinearGradient(0, yMid, 0, yMid + hGap);
    g.addColorStop(0, '#9E8D72');
    g.addColorStop(0.5, '#C7B699');
    g.addColorStop(1, '#9E8D72');
    ctx.fillStyle = g;
    ctx.fillRect(BOARD_LEFT, yMid, boardW, hGap);

    // Hand-drawn ink reef rocks & jade sea-grass clusters on left & right banks (Guochao charm!)
    const cy = yMid + hGap / 2;
    const rockPositions = [28, 64, 102, 136, LOGICAL_W - 136, LOGICAL_W - 100, LOGICAL_W - 62, LOGICAL_W - 28];
    rockPositions.forEach((rx, idx) => {
      // Reef pebble
      ctx.fillStyle = idx % 2 === 0 ? '#7D6F5A' : '#8F8068';
      ctx.strokeStyle = '#2B221B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(rx, cy + (idx % 2 === 0 ? 4 : -3), 13, 7.5, (idx % 3 - 1) * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Jade sea-grass / coral blade
      ctx.strokeStyle = idx % 3 === 0 ? '#3E7A6B' : '#4E6B48';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(rx - 5, cy + 6);
      ctx.quadraticCurveTo(rx - 10, cy - 8, rx - 7, cy - 12);
      ctx.moveTo(rx + 3, cy + 6);
      ctx.quadraticCurveTo(rx + 8, cy - 7, rx + 6, cy - 11);
      ctx.stroke();
    });

    const label = engine.config.mode === 'coop'
      ? `同舟共济 · ${engine.opponentName} (共享${engine.playerBoard.boatHp}血)`
      : engine.config.mode === 'challenge'
        ? `单人渡劫试炼 · 仙舟${engine.playerBoard.boatHp}血`
        : `[AI] ${engine.opponentName} (舟${engine.opponentBoard.boatHp}血 · 胜率${engine.opponentWinRate})`;

    const pillW = Math.min(452, label.length * 13.5 + 40);
    const pillH = 26;
    const pillY = yMid + (hGap - pillH) / 2;
    ctx.fillStyle = '#F5EAD2';
    ctx.strokeStyle = '#2B221B';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(LOGICAL_W / 2 - pillW / 2, pillY, pillW, pillH, 13);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#7D281E';
    ctx.font = `bold 13.5px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, LOGICAL_W / 2, yMid + hGap / 2);
    ctx.restore();
  }

  private drawHalfBoard(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    board: BoardState,
    drag: DragState | null,
    time: number
  ): void {
    const mapDef = MAP_DEFS[board.mapId];
    const draggingLotus = !board.isTop && drag?.active && drag.source?.kind === 'bench' && drag.source.item.kind === 'lotus';
    const draggingUnit = !board.isTop && drag?.active && drag.source
      ? (drag.source.kind === 'board'
        ? { unitId: drag.source.unit.unitId, level: drag.source.unit.level, uid: drag.source.unit.uid }
        : drag.source.item.kind === 'unit'
          ? { unitId: drag.source.item.unitId, level: drag.source.item.level, uid: '' }
          : null)
      : null;

    // Precompute live synergy partner cells while dragging a unit!
    const synergyPartnerCoords = new Set<string>();
    const synergySlotHints = new Map<string, string>(); // "col,row" -> synergy name
    if (draggingUnit) {
      for (const rule of SYNERGY_RULES) {
        let partnerId: string | null = null;
        if (rule.pair[0] === draggingUnit.unitId) partnerId = rule.pair[1];
        else if (rule.pair[1] === draggingUnit.unitId) partnerId = rule.pair[0];
        if (!partnerId) continue;

        for (const u of board.units) {
          if (u.uid === draggingUnit.uid || u.unitId !== partnerId) continue;
          synergyPartnerCoords.add(`${u.col},${u.row}`);
          const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
          for (const [dc, dr] of dirs) {
            const nc = u.col + dc;
            const nr = u.row + dr;
            if (!board.isCellUnlocked(nc, nr)) continue;
            const occ = board.getUnitAt(nc, nr);
            const canDrop = !occ || (occ.uid !== draggingUnit.uid && occ.unitId === draggingUnit.unitId && occ.level === draggingUnit.level && occ.level < 5);
            if (canDrop) {
              synergySlotHints.set(`${nc},${nr}`, rule.name);
            }
          }
        }
      }
    }

    // 1. Grid Tiles
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 7; col++) {
        const r = cellRect(board.isTop, col, row);
        const isRoad = board.isTop
          ? (col === 0 || col === 6 || row === 4)
          : (col === 0 || col === 6 || row === 0);

        if (isRoad) {
          ctx.fillStyle = mapDef.roadColor;
          ctx.fillRect(r.x, r.y, r.w, r.h);
          ctx.strokeStyle = 'rgba(105, 86, 62, 0.24)';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(r.x, r.y, r.w, r.h);
        } else if (board.isCellUnlocked(col, row)) {
          ctx.fillStyle = '#FCF9F0';
          ctx.fillRect(r.x, r.y, r.w, r.h);
          ctx.strokeStyle = '#9C907C';
          ctx.lineWidth = 2;
          ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);

          const synName = synergySlotHints.get(`${col},${row}`);
          if (synName && !board.getUnitAt(col, row)) {
            // Golden-cyan pulsing Synergy Landing Zone!
            const pulse = 0.45 + Math.sin(time * 9) * 0.22;
            ctx.fillStyle = `rgba(92, 230, 210, ${pulse * 0.45})`;
            ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
            ctx.strokeStyle = '#149E8E';
            ctx.lineWidth = 3.5;
            ctx.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
            ctx.fillStyle = '#0D5E54';
            ctx.font = `bold 13.5px ${FONT_UI}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('可共鸣!', r.x + r.w / 2, r.y + r.h / 2 - 10, r.w - 10);
            ctx.font = `bold 11.5px ${FONT_UI}`;
            ctx.fillText(synName, r.x + r.w / 2, r.y + r.h / 2 + 11, r.w - 10);
          } else if (draggingUnit && !board.getUnitAt(col, row)) {
            ctx.fillStyle = 'rgba(255, 240, 155, 0.32)';
            ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
            ctx.fillStyle = '#B89A42';
            ctx.font = `bold 24px ${FONT_UI}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('+', r.x + r.w / 2, r.y + r.h / 2);
          }
        } else {
          ctx.fillStyle = (row + col) % 2 === 0 ? mapDef.seaColorA : mapDef.seaColorB;
          ctx.fillRect(r.x, r.y, r.w, r.h);
          ctx.strokeStyle = 'rgba(42, 74, 68, 0.35)';
          ctx.lineWidth = 1.8;
          ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);

          // Subtle animated wave
          const waveShift = Math.sin(time * 2 + col * 0.9 + row * 1.2) * 4;
          const waveY = r.y + r.h * 0.52;
          const waveCx = r.x + r.w * 0.5 + waveShift;
          ctx.strokeStyle = 'rgba(220, 248, 242, 0.3)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(waveCx - 16, waveY);
          ctx.quadraticCurveTo(waveCx, waveY - 7, waveCx + 16, waveY);
          ctx.stroke();

          // Highlight expandable cells brightly when dragging a Lotus!
          if (draggingLotus && board.canUnlockCell(col, row)) {
            const pulse = 0.45 + Math.sin(time * 8) * 0.2;
            ctx.fillStyle = `rgba(166, 232, 126, ${pulse})`;
            ctx.fillRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
            ctx.strokeStyle = '#E6FF99';
            ctx.lineWidth = 3;
            ctx.strokeRect(r.x + 4, r.y + 4, r.w - 8, r.h - 8);
            ctx.fillStyle = '#1E4A2C';
            ctx.font = `bold 28px ${FONT_UI}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('+', r.x + r.w / 2, r.y + r.h / 2);
          }
        }
      }
    }

    // Directional marching flow chevrons along road (like 《赵云与阿斗》's clear path indicators)
    ctx.save();
    ctx.strokeStyle = 'rgba(115, 92, 66, 0.28)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let pi = 1; pi < board.path.length - 1; pi += 2) {
      const prevP = board.path[pi - 1];
      const nextP = board.path[pi + 1];
      const curP = board.path[pi];
      const cc = cellCenter(board.isTop, curP.col, curP.row);
      const ang = Math.atan2(nextP.row - prevP.row, nextP.col - prevP.col);
      ctx.save();
      ctx.translate(cc.x, cc.y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(-7, -9);
      ctx.lineTo(5, 0);
      ctx.lineTo(-7, 9);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Board outlines
    ctx.strokeStyle = '#231C16';
    ctx.lineWidth = 4;
    ctx.strokeRect(BOARD_LEFT, board.isTop ? TOP_BOARD_Y : BOT_BOARD_Y, CELL_W * 7, CELL_H * 5);
    ctx.strokeStyle = '#2A221B';
    ctx.lineWidth = 3;
    ctx.strokeRect(
      BOARD_LEFT + CELL_W,
      board.isTop ? TOP_BOARD_Y : BOT_BOARD_Y + CELL_H,
      CELL_W * 5,
      CELL_H * 4
    );

    // 2. Spawn Vortex & Immortal Boat (with opening voyage + reef stumble + "危" danger alert!)
    const spawnPos = cellCenter(board.isTop, board.path[0].col, board.path[0].row);
    drawSpawnVortex(ctx, spawnPos.x, spawnPos.y, time);

    const boatIntro = engine.getBoatIntroVisual(board);
    const boatPos = cellCenter(board.isTop, boatIntro.col, boatIntro.row);
    const cellScale = Math.min(1.16, Math.max(0.92, Math.min(CELL_W, CELL_H) / 80));
    const inDanger = engine.isBoardInDanger(board);
    drawBoat(ctx, boatPos.x, boatPos.y - 4, board.boatHp, board.maxBoatHp, time, {
      scale: cellScale,
      shield: board.boatShield,
      hitTimer: board.boatHitTimer,
      showBubble: !board.isTop || boatIntro.bubble !== null,
      customBubble: boatIntro.bubble,
      dangerAlert: inDanger,
      stumble: boatIntro.stumble,
      isTopBoard: board.isTop
    });

    // 3. Units on Board
    for (const u of board.units) {
      // Skip drawing original if currently dragging it
      if (!board.isTop && drag?.active && drag.source?.kind === 'board' && drag.source.unit.uid === u.uid) {
        continue;
      }
      const canMergeHighlight =
        !!draggingUnit &&
        draggingUnit.uid !== u.uid &&
        draggingUnit.unitId === u.unitId &&
        draggingUnit.level === u.level &&
        u.level < 5;
      const isSynergyPartner = synergyPartnerCoords.has(`${u.col},${u.row}`);
      this.drawUnit(ctx, board.isTop, u, canMergeHighlight, isSynergyPartner, time);
    }

    // 4. Synergy glowing border bridges
    for (const link of board.synergyLinks) {
      const p1 = cellCenter(board.isTop, link.c1, link.r1);
      const p2 = cellCenter(board.isTop, link.c2, link.r2);
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      const dx = (p2.x - p1.x) * 0.26;
      const dy = (p2.y - p1.y) * 0.26;
      ctx.save();
      ctx.shadowColor = link.color;
      ctx.shadowBlur = 10;
      ctx.strokeStyle = link.color;
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mx - dx, my - dy);
      ctx.lineTo(mx + dx, my + dy);
      ctx.stroke();
      ctx.fillStyle = '#FFFDF0';
      ctx.strokeStyle = link.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(mx, my - 6.5);
      ctx.lineTo(mx + 6.5, my);
      ctx.lineTo(mx, my + 6.5);
      ctx.lineTo(mx - 6.5, my);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 5. Enemies marching along road
    for (const e of board.enemies) {
      this.drawEnemy(ctx, board, e, time);
    }

    // 6. Show Attack Range Ring when hovering a board cell while dragging a combat unit
    if (draggingUnit && UNIT_DEFS[draggingUnit.unitId].range > 0 && UNIT_DEFS[draggingUnit.unitId].range < 50) {
      const hovered = this.screenToCell(false, drag!.x, drag!.y);
      if (hovered && board.isCellUnlocked(hovered.col, hovered.row)) {
        const c = cellCenter(false, hovered.col, hovered.row);
        const rad = UNIT_DEFS[draggingUnit.unitId].range * ((CELL_W + CELL_H) / 2);
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 224, 102, 0.78)';
        ctx.fillStyle = 'rgba(255, 224, 102, 0.12)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(c.x, c.y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawUnit(
    ctx: CanvasRenderingContext2D,
    isTop: boolean,
    u: UnitInstance,
    mergeHighlight: boolean,
    synergyPartnerHighlight: boolean,
    time: number
  ): void {
    const r = cellRect(isTop, u.col, u.row);
    const def = UNIT_DEFS[u.unitId];
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;

    ctx.save();
    // Base Hero vs Soldier card background
    if (def.isHero) {
      ctx.fillStyle = def.bgColor;
      ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
      ctx.strokeStyle = def.borderColor;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
    } else if (u.level >= 2) {
      ctx.fillStyle = u.level >= 5 ? '#FFF4D4' : u.level === 4 ? '#F8EEFF' : u.level === 3 ? '#EEF7FC' : '#F4FBF8';
      ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    }

    // 5-Tier Visual Evolution Frame (Lv.2 Jade -> Lv.3 Silver-Blue -> Lv.4 Amethyst-Gold -> Lv.5 Blazing Immortal Seal!)
    if (u.level === 2) {
      ctx.strokeStyle = '#2E8B78';
      ctx.lineWidth = 2.4;
      const cl = 11;
      ctx.beginPath();
      ctx.moveTo(r.x + 4, r.y + 4 + cl); ctx.lineTo(r.x + 4, r.y + 4); ctx.lineTo(r.x + 4 + cl, r.y + 4);
      ctx.moveTo(r.x + r.w - 4 - cl, r.y + 4); ctx.lineTo(r.x + r.w - 4, r.y + 4); ctx.lineTo(r.x + r.w - 4, r.y + 4 + cl);
      ctx.moveTo(r.x + 4, r.y + r.h - 4 - cl); ctx.lineTo(r.x + 4, r.y + r.h - 4); ctx.lineTo(r.x + 4 + cl, r.y + r.h - 4);
      ctx.moveTo(r.x + r.w - 4 - cl, r.y + r.h - 4); ctx.lineTo(r.x + r.w - 4, r.y + r.h - 4); ctx.lineTo(r.x + r.w - 4, r.y + r.h - 4 - cl);
      ctx.stroke();
    } else if (u.level === 3) {
      ctx.strokeStyle = '#2E77A8';
      ctx.lineWidth = 3;
      ctx.strokeRect(r.x + 3.5, r.y + 3.5, r.w - 7, r.h - 7);
      ctx.strokeStyle = 'rgba(92, 184, 230, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(r.x + 7, r.y + 7, r.w - 14, r.h - 14);
    } else if (u.level === 4) {
      const glow = 0.65 + Math.sin(time * 5) * 0.25;
      ctx.strokeStyle = `rgba(148, 56, 212, ${glow})`;
      ctx.lineWidth = 3.8;
      ctx.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
      ctx.strokeStyle = '#F2C037';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(r.x + 6.5, r.y + 6.5, r.w - 13, r.h - 13);
    } else if (u.level >= 5) {
      // Lv.5 Max-Tier Blazing Golden-Vermilion Immortal Seal + Rotating Halo!
      ctx.fillStyle = 'rgba(255, 215, 70, 0.22)';
      ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
      ctx.strokeStyle = '#D9381E';
      ctx.lineWidth = 4.2;
      ctx.strokeRect(r.x + 2.5, r.y + 2.5, r.w - 5, r.h - 5);
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12);

      // Rotating auspicious halo behind max-level character
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 1.4);
      ctx.strokeStyle = 'rgba(230, 155, 20, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(r.w, r.h) * 0.36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (synergyPartnerHighlight) {
      const pulse = 0.6 + Math.sin(time * 9) * 0.35;
      ctx.strokeStyle = `rgba(20, 175, 155, ${pulse})`;
      ctx.lineWidth = 4;
      ctx.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    }

    if (mergeHighlight) {
      const pulse = 0.55 + Math.sin(time * 10) * 0.35;
      ctx.fillStyle = `rgba(255, 224, 80, ${pulse * 0.4})`;
      ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
      ctx.strokeStyle = '#FFD028';
      ctx.lineWidth = 4;
      ctx.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
    }

    // Dynamic attack morph + spawn bounce
    const popScale = 1 + u.spawnPop * 0.22;
    const atkKick = u.animTimer > 0 ? Math.sin((u.animTimer / 0.22) * Math.PI) : 0;
    const rot = atkKick * (u.animAngle > 0 ? 0.28 : -0.28);
    const sx = popScale * (1 + atkKick * 0.14);
    const sy = popScale * (1 - atkKick * 0.08);

    const unitCharSize = Math.round(Math.min(CELL_W, CELL_H) * (def.isHero ? 0.6 : 0.56));
    drawInkText(ctx, def.char, cx - 2, cy + 1, unitCharSize, def.fgColor, {
      angle: rot,
      scaleX: sx,
      scaleY: sy,
      strokeColor: u.level >= 5 ? '#FFF4B8' : undefined,
      strokeWidth: u.level >= 5 ? 4 : undefined
    });

    // Level badge pill top-right + Star pips at bottom for Lv.2+
    const badgeBg = u.level >= 5 ? '#D9381E' : u.level === 4 ? '#7E2EB8' : u.level === 3 ? '#246B9E' : u.level === 2 ? '#237A68' : 'rgba(35,28,22,0.12)';
    if (u.level >= 2) {
      ctx.fillStyle = badgeBg;
      ctx.beginPath();
      ctx.roundRect(r.x + r.w - 25, r.y + 5, 20, 20, 6);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `bold 14px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(u.level), r.x + r.w - 15, r.y + 15.5);

      // Tiny star dots along bottom edge so tier stands out at a glance
      for (let si = 0; si < u.level; si++) {
        const dotX = cx - ((u.level - 1) * 8) / 2 + si * 8;
        ctx.fillStyle = u.level >= 4 ? '#F5B82E' : badgeBg;
        ctx.beginPath();
        ctx.arc(dotX, r.y + r.h - 8, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = def.isHero ? '#B0301E' : '#4A4035';
      ctx.font = `bold 17px ${FONT_UI}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('1', r.x + r.w - 7, r.y + 5);
    }

    drawMiniIcon(ctx, def.icon, r.x + 15, r.y + 16);

    // Ao Bing freeze overlay
    if (u.frozenTimer > 0) {
      ctx.fillStyle = 'rgba(110, 215, 255, 0.45)';
      ctx.fillRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
      drawInkText(ctx, '冻', cx, cy, 24, '#0D4B6E', { strokeColor: '#E5F9FF', strokeWidth: 4 });
    }
    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, board: BoardState, e: EnemyInstance, time: number): void {
    const gp = getEnemyGridPos(board, e);
    const p = cellCenter(board.isTop, gp.col, gp.row);
    const wobble = e.stunTimer > 0 ? 0 : Math.sin(time * 9 + e.pathPos * 4) * 3;
    const hitPop = e.hitFlash > 0 ? 1.13 : 1.0;

    ctx.save();
    ctx.translate(p.x, p.y + wobble);

    // Dark sea-monster water shadow base
    ctx.fillStyle = e.isBoss ? 'rgba(140, 28, 20, 0.28)' : 'rgba(28, 36, 40, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, e.isBoss ? 24 : 18, e.isBoss ? 32 : 20, e.isBoss ? 10 : 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (e.isBoss) {
      // Boss pulsing dragon-crimson aura ring
      ctx.strokeStyle = 'rgba(225, 65, 35, 0.7)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 22, 35 + Math.sin(time * 6) * 3, 12, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (e.isDuelSpawn) {
      const g = ctx.createRadialGradient(0, 0, 5, 0, 0, 32);
      g.addColorStop(0, 'rgba(130, 38, 175, 0.55)');
      g.addColorStop(1, 'rgba(130, 38, 175, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.slowTimer > 0) {
      ctx.fillStyle = 'rgba(110, 215, 255, 0.34)';
      ctx.strokeStyle = '#38AEE6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-22, -20, 44, 40, 8);
      ctx.fill();
      ctx.stroke();
    }
    if (e.burnTimer > 0) {
      ctx.fillStyle = 'rgba(255, 100, 24, 0.32)';
      ctx.beginPath();
      ctx.arc(0, -2, 24, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.shieldTimer > 0) {
      ctx.strokeStyle = '#FFE066';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();
    }

    const size = Math.round(Math.min(CELL_W, CELL_H) * (e.isBoss ? 0.68 : 0.48));
    drawInkText(ctx, e.char, 0, 2, size, e.hitFlash > 0 ? '#D92B1E' : '#181513', {
      strokeColor: e.hitFlash > 0 ? '#FFFDF5' : (e.isBoss ? '#F5C431' : '#EFE5CE'),
      strokeWidth: e.isBoss ? 6 : 3.5,
      scaleX: hitPop,
      scaleY: hitPop
    });

    if (e.stunTimer > 0) {
      ctx.fillStyle = '#FFE055';
      ctx.font = `bold 15px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.fillText('晕', 20, -18);
    }

    // HP bar
    const bw = e.isBoss ? 70 : 44;
    const bh = e.isBoss ? 9 : 6.5;
    const by = e.isBoss ? -38 : -27;
    ctx.fillStyle = '#2B221D';
    ctx.fillRect(-bw / 2 - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = e.isBoss ? '#E02424' : '#D93B34';
    ctx.fillRect(-bw / 2, by, bw * Math.max(0, Math.min(1, e.hp / e.maxHp)), bh);

    if (e.isBoss) {
      ctx.fillStyle = '#FFE48A';
      ctx.font = `bold 14px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.fillText(e.name, 0, by - 9);
    }
    ctx.restore();
  }

  private drawActiveSynergyBadges(ctx: CanvasRenderingContext2D, board: BoardState): void {
    const names = board.activeSynergyNames.slice(0, 5);
    if (names.length === 0) return;

    // Dedicated horizontal strip between Player Board bottom and Bench slots (x = 114..708) — NEVER covers board tiles!
    const stripLeft = 114;
    const stripRight = LOGICAL_W - 12;
    const stripW = stripRight - stripLeft;
    const boardBottom = BOT_BOARD_Y + CELL_H * 5;
    const pillH = 23;
    const by = Math.round(boardBottom + (BENCH_Y - boardBottom - pillH) / 2);

    const gap = 6;
    const pillW = Math.min(126, Math.floor((stripW - gap * (names.length - 1)) / names.length));
    const totalW = names.length * pillW + (names.length - 1) * gap;
    const startX = Math.round(stripLeft + (stripW - totalW) / 2);

    names.forEach((name, i) => {
      const rule = SYNERGY_RULES.find(r => r.name === name);
      const fill = rule ? rule.badgeBg : '#8E251B';
      const border = rule ? rule.badgeBorder : '#FFE066';
      const bx = startX + i * (pillW + gap);
      drawInkPanel(ctx, bx, by, pillW, pillH, {
        fill,
        stroke: border,
        lineWidth: 2,
        r: 11,
        shadow: false,
        seed: 420 + i,
        jitter: 0.25
      });
      ctx.fillStyle = '#FFFDF5';
      ctx.font = `bold ${names.length >= 5 ? 11.5 : 12.5}px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const text = names.length >= 4 ? name : `共鸣·${name}`;
      ctx.fillText(text, bx + pillW / 2, by + pillH / 2 + 0.5, pillW - 10);
    });
  }

  private drawBottomControls(ctx: CanvasRenderingContext2D, engine: GameEngine, drag: DragState, time: number): void {
    const board = engine.playerBoard;

    // Left Altar (becomes Red Recycle Furnace when dragging!)
    ctx.save();
    ctx.translate(ALTAR_RECT.x + ALTAR_RECT.w / 2, ALTAR_RECT.y + ALTAR_RECT.h / 2);
    if (drag.active) {
      const hoverScale = drag.overAltar ? 1.12 : 1.0;
      ctx.scale(hoverScale, hoverScale);
      drawInkPanel(ctx, -44, -44, 88, 88, {
        fill: drag.overAltar ? '#D93B2B' : '#9E3228',
        stroke: '#FFE066',
        lineWidth: 3.5,
        r: 12,
        shadow: false,
        seed: 350
      });
      drawInkText(ctx, '化丹', 0, -8, 28, '#FFF6DC');
      ctx.fillStyle = '#FFE894';
      ctx.font = `bold 14px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.fillText('拖此回收', 0, 24);
    } else {
      ctx.fillStyle = '#7A3D28';
      ctx.strokeStyle = '#1E1915';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-46, -16);
      ctx.lineTo(0, -46);
      ctx.lineTo(46, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4A433C';
      ctx.fillRect(-33, -16, 66, 54);
      ctx.strokeRect(-33, -16, 66, 54);
      drawInkText(ctx, '坛', 0, 13, 35, '#F5EBD4');
    }
    ctx.restore();

    // 6 Bench Slots
    const adOffer = engine.getBenchAdOffer();
    for (let i = 0; i < 6; i++) {
      const sr = benchSlotRect(i);
      const isAdSlot = i === 5 && adOffer !== null && board.bench[5] === null;

      if (isAdSlot) {
        const pulse = 1 + Math.sin(time * 6) * 0.03;
        ctx.save();
        ctx.translate(sr.x + sr.w / 2, sr.y + sr.h / 2);
        ctx.scale(pulse, pulse);
        drawInkPanel(ctx, -sr.w / 2, -sr.h / 2, sr.w, sr.h, {
          fill: '#FFE885',
          stroke: '#D98614',
          lineWidth: 4,
          r: 10,
          seed: 305
        });
        if (adOffer === 'bench_lotus_x2') {
          drawLotusIcon(ctx, 0, 2, 26, true);
          drawInkText(ctx, '×2', sr.w / 2 - 20, sr.h / 2 - 18, 26, '#B82E18', { strokeColor: '#FFF8D6', strokeWidth: 4 });
        } else {
          drawInkText(ctx, '仙', 0, 0, 38, '#B82E18', { strokeColor: '#FFF8D6', strokeWidth: 4 });
          ctx.fillStyle = '#8E251B';
          ctx.font = `bold 13px ${FONT_UI}`;
          ctx.textAlign = 'center';
          ctx.fillText('免费招募', 0, sr.h / 2 - 13);
        }
        // Video icon top-left
        ctx.fillStyle = '#FFFDF5';
        ctx.strokeStyle = '#C96D0E';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-sr.w / 2 + 4, -sr.h / 2 + 4, 28, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#D97B12';
        ctx.beginPath();
        ctx.moveTo(-sr.w / 2 + 14, -sr.h / 2 + 9);
        ctx.lineTo(-sr.w / 2 + 14, -sr.h / 2 + 19);
        ctx.lineTo(-sr.w / 2 + 24, -sr.h / 2 + 14);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        drawInkPanel(ctx, sr.x, sr.y, sr.w, sr.h, {
          fill: '#EFE8D8',
          stroke: '#4A4239',
          lineWidth: 3,
          r: 8,
          shadow: false,
          seed: 300 + i
        });
        const item = board.bench[i];
        const beingDragged = drag.active && drag.source?.kind === 'bench' && drag.source.idx === i;
        if (item && !beingDragged) {
          this.drawBenchItemInside(ctx, item, sr.x, sr.y, sr.w, sr.h);
        }
      }
    }

    // Recruit Big Button
    const cost = board.getCurrentRecruitCost();
    const canAfford = board.dan >= cost && board.getEmptyBenchCount() > 0;
    drawInkPanel(ctx, RECRUIT_BTN_RECT.x, RECRUIT_BTN_RECT.y, RECRUIT_BTN_RECT.w, RECRUIT_BTN_RECT.h, {
      fill: canAfford ? '#B64C34' : '#6A625B',
      stroke: '#231A15',
      lineWidth: 5,
      r: 14,
      seed: 399
    });
    ctx.strokeStyle = 'rgba(255, 224, 175, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(RECRUIT_BTN_RECT.x + 9, RECRUIT_BTN_RECT.y + 9, RECRUIT_BTN_RECT.w - 18, RECRUIT_BTN_RECT.h - 18);
    drawInkText(ctx, '请 仙', LOGICAL_W / 2, RECRUIT_BTN_RECT.y + 38, 40, canAfford ? '#FFF6E5' : '#D5CFC6', {
      strokeColor: '#3D140B',
      strokeWidth: 5
    });
    drawDanIcon(ctx, LOGICAL_W / 2 - 26, RECRUIT_BTN_RECT.y + 78, 13);
    ctx.fillStyle = canAfford ? '#FFE894' : '#CFC7BE';
    ctx.font = `bold 26px ${FONT_UI}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(cost), LOGICAL_W / 2 - 2, RECRUIT_BTN_RECT.y + 79);

    // Left of Recruit Button: Prominent Probability Disclosure ("概率公示")
    const pr = BATTLE_PROB_BTN_RECT;
    drawInkPanel(ctx, pr.x, pr.y, pr.w, pr.h, {
      fill: '#F3E5BE',
      stroke: '#6E4A1E',
      lineWidth: 3,
      r: 12,
      shadow: false,
      seed: 408
    });
    drawInkText(ctx, '概率公示', pr.x + pr.w / 2, pr.y + 24, 21, '#6B2C0D');
    ctx.fillStyle = '#5C4A34';
    ctx.font = `bold 12px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillText('随机招募规则', pr.x + pr.w / 2, pr.y + 50);

    // Optional Wave 8+ Thunder Upgrade Ad Button (right of Recruit button)
    if (engine.shouldShowThunderAd()) {
      const tr = THUNDER_AD_BTN_RECT;
      drawInkPanel(ctx, tr.x, tr.y, tr.w, tr.h, {
        fill: '#FFE57A',
        stroke: '#C96D0E',
        lineWidth: 3.5,
        r: 12,
        seed: 410
      });
      drawInkText(ctx, '天雷点化', tr.x + tr.w / 2, tr.y + 28, 22, '#8E251B');
      ctx.fillStyle = '#4A2C0A';
      ctx.font = `bold 13px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.fillText('看视频升1级', tr.x + tr.w / 2, tr.y + 60);
    }

    // Bottom hint text
    ctx.fillStyle = '#6E6150';
    ctx.font = `16px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillText('拖拽同级字牌二合一升级 · 相邻八仙激活神通共鸣 · 单击查看属性', LOGICAL_W / 2, BATTLE_HINT_Y);
  }

  private drawBenchItemInside(ctx: CanvasRenderingContext2D, item: BenchItem, x: number, y: number, w: number, h: number): void {
    if (item.kind === 'lotus') {
      drawLotusIcon(ctx, x + w / 2, y + h / 2 - 6, 24, false);
      ctx.fillStyle = '#2B5B44';
      ctx.font = `bold 14px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('填海莲', x + w / 2, y + h - 15);
    } else {
      const def = UNIT_DEFS[item.unitId];
      if (def.isHero) {
        ctx.fillStyle = def.bgColor;
        ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
      }
      drawInkText(ctx, def.char, x + w / 2, y + h / 2 + 2, 46, def.fgColor);
      ctx.fillStyle = def.isHero ? '#B0301E' : '#231C16';
      ctx.font = `bold 18px ${FONT_UI}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(String(item.level), x + w - 8, y + 6);
      drawMiniIcon(ctx, def.icon, x + 16, y + 17);
    }
  }

  private drawDraggedGhost(ctx: CanvasRenderingContext2D, drag: DragState): void {
    if (!drag.source) return;
    const size = 94;
    ctx.save();
    ctx.globalAlpha = 0.92;
    drawInkPanel(ctx, drag.x - size / 2, drag.y - size / 2, size, size, {
      fill: '#FFFBF0',
      stroke: '#E8A825',
      lineWidth: 4,
      r: 12,
      shadow: true,
      seed: 999
    });
    if (drag.source.kind === 'bench') {
      this.drawBenchItemInside(ctx, drag.source.item, drag.x - size / 2, drag.y - size / 2, size, size);
    } else {
      const u = drag.source.unit;
      this.drawBenchItemInside(ctx, { kind: 'unit', unitId: u.unitId, level: u.level }, drag.x - size / 2, drag.y - size / 2, size, size);
    }
    ctx.restore();
  }

  private drawTutorialOverlay(ctx: CanvasRenderingContext2D, engine: GameEngine, time: number): void {
    const bob = Math.sin(time * 6) * 8;
    let tip = '';
    let tx = LOGICAL_W / 2;
    let ty = RECRUIT_BTN_RECT.y - 36;

    if (engine.tutorialStep === 'click_recruit') {
      tip = '第 1 步：点击下方「请仙」随机招募八仙与兵种！';
      tx = LOGICAL_W / 2;
      ty = RECRUIT_BTN_RECT.y - 38;
    } else if (engine.tutorialStep === 'drag_lotus') {
      tip = '第 2 步：把备战席的「填海莲」拖到青绿海面扩地！';
      tx = LOGICAL_W / 2;
      ty = BENCH_Y - 34;
    } else if (engine.tutorialStep === 'merge_jian') {
      tip = '第 3 步：拖两个「剑」叠在一起二合一升到 Lv.2！';
      tx = LOGICAL_W / 2;
      ty = BENCH_Y - 34;
    } else if (engine.tutorialStep === 'place_lv_synergy') {
      tip = '第 4 步：把「吕洞宾」放到「剑」旁边激活【剑气凌霄】共鸣！';
      tx = LOGICAL_W / 2;
      ty = BENCH_Y - 34;
    }

    if (!tip) return;
    ctx.save();
    const w = Math.min(620, tip.length * 19 + 46);
    drawInkPanel(ctx, tx - w / 2, ty - 24 + bob * 0.5, w, 46, {
      fill: '#231A14',
      stroke: '#FFE066',
      lineWidth: 3,
      r: 23,
      shadow: true,
      seed: 601,
      jitter: 0.3
    });
    ctx.fillStyle = '#FFF5D0';
    ctx.font = `bold 18px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tip, tx, ty + bob * 0.5);
    ctx.restore();
  }

  screenToCell(isTop: boolean, px: number, py: number): { col: number; row: number } | null {
    const topY = isTop ? TOP_BOARD_Y : BOT_BOARD_Y;
    const col = Math.floor((px - BOARD_LEFT) / CELL_W);
    const row = Math.floor((py - topY) / CELL_H);
    if (col < 0 || col > 6 || row < 0 || row > 4) return null;
    return { col, row };
  }
}
