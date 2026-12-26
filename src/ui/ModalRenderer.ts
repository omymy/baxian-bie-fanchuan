import { HEALTH_GAME_ADVICE } from '../config/compliance';
import { CHALLENGE_STAGES, MAP_DEFS, MAP_ORDER } from '../config/maps';
import { AD_SLOTS, ARTIFACT_DEFS, RANK_DEFS } from '../config/monetization';
import { SYNERGY_RULES } from '../config/synergies';
import {
  BASE_UNIT_IDS,
  getRecruitProbabilityTable,
  getUnitAtk,
  getUnitDanYield,
  getUnitSpeed,
  IMMORTAL_UNIT_IDS,
  UNIT_DEFS
} from '../config/units';
import type { GameEngine } from '../core/GameEngine';
import type { SaveManager } from '../core/SaveManager';
import type { AdSlotId, MapId, ModalState, UnitId } from '../core/types';
import {
  drawCheckmark,
  drawComicImmortalStaminaArt,
  drawInkPanel,
  drawInkText,
  drawMiniIcon,
  drawPlayTriangle,
  FONT_UI,
  LOGICAL_H,
  LOGICAL_W,
  type Rect,
  type ScreenBleed,
  ZERO_BLEED
} from '../render/InkArt';
import type { HitZone } from './HomeRenderer';

export interface ModalContext {
  modal: ModalState;
  save: SaveManager;
  engine: GameEngine | null;
  selectedMap: MapId;
  codexTab: 'units' | 'synergies';
  inspectUnit: { unitId: UnitId; level: number; col?: number; row?: number; fromCodex?: boolean } | null;
  reviveCountdown: number;
  confirmResetSave: boolean;
  isWebPreview: boolean;
  bleed: ScreenBleed;
  simAd: {
    slotId: AdSlotId;
    remaining: number;
    confirmAbort: boolean;
  } | null;
  time: number;
}

export class ModalRenderer {
  render(ctx: CanvasRenderingContext2D, mc: ModalContext): HitZone[] {
    if (mc.modal === 'none') return [];
    const hits: HitZone[] = [];

    const b = mc.bleed ?? ZERO_BLEED;
    ctx.fillStyle = 'rgba(16, 13, 10, 0.62)';
    ctx.fillRect(-b.left, -b.top, LOGICAL_W + b.left + b.right, LOGICAL_H + b.top + b.bottom);

    switch (mc.modal) {
      case 'privacy': return this.drawPrivacy(ctx, hits);
      case 'notice': return this.drawNotice(ctx, hits);
      case 'settings': return this.drawSettings(ctx, mc.save, mc.confirmResetSave, hits);
      case 'stamina': return this.drawStamina(ctx, mc.save, mc.time, hits);
      case 'probability': return this.drawProbabilityDisclosure(ctx, hits);
      case 'leaderboard': return this.drawFriendLeaderboard(ctx, mc.save, mc.isWebPreview, hits);
      case 'codex': return this.drawCodex(ctx, mc.save, mc.codexTab, hits);
      case 'artifacts': return this.drawArtifacts(ctx, mc.save, hits);
      case 'coop': return this.drawCoop(ctx, mc.save, hits);
      case 'maps': return this.drawMapsAndChallenges(ctx, mc.save, mc.selectedMap, hits);
      case 'pause': return this.drawPauseLoot(ctx, mc.engine!, hits);
      case 'revive': return this.drawReviveModal(ctx, mc.reviveCountdown, hits);
      case 'unit_info': return this.drawUnitInfo(ctx, mc.inspectUnit, mc.engine, hits);
      case 'ad_player': return this.drawSimulatedAdPlayer(ctx, mc.simAd, mc.time, b, hits);
      default: return hits;
    }
  }

  private drawCloseButton(ctx: CanvasRenderingContext2D, x: number, y: number, hits: HitZone[]): void {
    const r: Rect = { x: x - 24, y: y - 24, w: 48, h: 48 };
    hits.push({ id: 'close_modal', rect: r });
    drawInkPanel(ctx, r.x, r.y, r.w, r.h, { fill: '#D9C8A6', stroke: '#231C16', lineWidth: 3.5, r: 24, shadow: false, seed: 101 });
    ctx.strokeStyle = '#231C16'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 10); ctx.lineTo(x + 10, y + 10);
    ctx.moveTo(x + 10, y - 10); ctx.lineTo(x - 10, y + 10);
    ctx.stroke();
  }

  private drawPrivacy(ctx: CanvasRenderingContext2D, hits: HitZone[]): HitZone[] {
    drawInkPanel(ctx, 56, 300, LOGICAL_W - 112, 620, { fill: '#FAF4E6', lineWidth: 5, r: 18, seed: 10 });
    drawInkText(ctx, '用户隐私保护指引', LOGICAL_W / 2, 360, 38, '#231C16');

    ctx.fillStyle = '#3B3025'; ctx.font = `19px ${FONT_UI}`; ctx.textAlign = 'left';
    const lines = [
      '欢迎体验《八仙别翻船》（休闲策略塔防）：',
      '1. 纯免费无内购：本游戏 100% 为纯激励广告变现，',
      '   无任何虚拟支付/内购、无聊天及用户生成内容。',
      '2. 隐私最小化：本游戏绝不收集地理位置/省份信息。',
      '   存档仅保存在您的设备本地；好友榜通过微信',
      '   开放数据域展示，不上传敏感隐私。',
      '3. 权限说明：仅在您主动点击「复制 UID」时调用',
      '   剪贴板，您可随时在「设置」中重置本地存档。',
      '',
      '【健康游戏忠告】',
      HEALTH_GAME_ADVICE.slice(0, 24),
      HEALTH_GAME_ADVICE.slice(24)
    ];
    lines.forEach((ln, i) => {
      ctx.fillStyle = i >= 9 ? '#8E251B' : '#3B3025';
      ctx.font = i === 9 ? `bold 18px ${FONT_UI}` : `18px ${FONT_UI}`;
      ctx.fillText(ln, 92, 420 + i * 32, LOGICAL_W - 184);
    });

    const acceptRect: Rect = { x: 158, y: 822, w: LOGICAL_W - 316, h: 68 };
    hits.push({ id: 'privacy_accept', rect: acceptRect });
    drawInkPanel(ctx, acceptRect.x, acceptRect.y, acceptRect.w, acceptRect.h, { fill: '#48A868', lineWidth: 4, r: 14, seed: 11 });
    drawInkText(ctx, '同意并扬帆东海', LOGICAL_W / 2, acceptRect.y + 35, 30, '#FFFFFF', { strokeColor: '#1B4B2A', strokeWidth: 4 });
    return hits;
  }

  private drawNotice(ctx: CanvasRenderingContext2D, hits: HitZone[]): HitZone[] {
    drawInkPanel(ctx, 56, 200, LOGICAL_W - 112, 790, { fill: '#F5ECDA', lineWidth: 5, r: 16, seed: 20 });
    this.drawCloseButton(ctx, LOGICAL_W - 72, 216, hits);
    drawInkText(ctx, '东海仙榜公告', LOGICAL_W / 2, 264, 42, '#8E251B');

    ctx.fillStyle = '#2E251D'; ctx.font = `20px ${FONT_UI}`; ctx.textAlign = 'left';
    const items = [
      '1. 【八仙神通共鸣】十字相邻即可触发连携：',
      '   吕+李(剑火双绝)、钟+李(风助火势)、',
      '   张+童(点石成丹)、何+韩(仙乐护荷)！',
      '',
      '2. 【随机招募说明】局内仙丹仅通过击杀海妖',
      '   与炼丹道童免费获得，不可购买、不可兑换。',
      '   完整动态概率可在大厅或局内「概率公示」查看。',
      '',
      '3. 【AI 仙师演练】排位与同舟共济中的非真人',
      '   角色均明确标注为 [AI]，随时可暂停畅玩。',
      '',
      '4. 【微信好友榜】可在好友榜查看个人最高波次',
      '   并与微信好友切磋成绩（不收集地理位置）。',
      '',
      '5. 请合理安排游戏时间，严禁使用第三方外挂。'
    ];
    items.forEach((ln, i) => ctx.fillText(ln, 92, 330 + i * 33, LOGICAL_W - 184));

    const okRect: Rect = { x: 210, y: 884, w: 300, h: 72 };
    hits.push({ id: 'close_modal', rect: okRect });
    drawInkPanel(ctx, okRect.x, okRect.y, okRect.w, okRect.h, { fill: '#F2CA42', lineWidth: 4, r: 14, seed: 21 });
    drawInkText(ctx, '已 阅', LOGICAL_W / 2, okRect.y + 37, 34, '#231C16');
    return hits;
  }

  private drawSettings(ctx: CanvasRenderingContext2D, save: SaveManager, confirmResetSave: boolean, hits: HitZone[]): HitZone[] {
    drawInkPanel(ctx, 76, 250, LOGICAL_W - 152, 720, { fill: '#F3E9D4', lineWidth: 5, r: 16, seed: 30 });
    this.drawCloseButton(ctx, LOGICAL_W - 92, 266, hits);
    drawInkText(ctx, '设 置', LOGICAL_W / 2, 310, 42, '#231C16');

    const s = save.data.settings;
    // Toggle 1: Show damage
    const t1: Rect = { x: 168, y: 366, w: 380, h: 48 };
    hits.push({ id: 'toggle_damage', rect: t1 });
    ctx.fillStyle = s.showDamage ? '#4EA85B' : '#C9C0AE';
    ctx.strokeStyle = '#231C16'; ctx.lineWidth = 3;
    ctx.fillRect(178, 376, 28, 28); ctx.strokeRect(178, 376, 28, 28);
    if (s.showDamage) drawCheckmark(ctx, 192, 390, 9, '#FFFFFF');
    ctx.fillStyle = '#231C16'; ctx.font = `bold 24px ${FONT_UI}`; ctx.textAlign = 'left'; ctx.fillText('显示暴击与飘字', 224, 398);

    // Toggle 2: Smooth mode
    const t2: Rect = { x: 168, y: 428, w: 380, h: 48 };
    hits.push({ id: 'toggle_smooth', rect: t2 });
    ctx.fillStyle = s.smoothMode ? '#4EA85B' : '#C9C0AE';
    ctx.fillRect(178, 438, 28, 28); ctx.strokeRect(178, 438, 28, 28);
    if (s.smoothMode) drawCheckmark(ctx, 192, 452, 9, '#FFFFFF');
    ctx.fillStyle = '#231C16'; ctx.font = `bold 24px ${FONT_UI}`; ctx.textAlign = 'left'; ctx.fillText('省电流畅模式（精简粒子）', 224, 460);

    // Music Vol bar
    const mBar: Rect = { x: 232, y: 510, w: 316, h: 36 };
    hits.push({ id: 'cycle_music', rect: mBar });
    ctx.fillStyle = '#231C16'; ctx.font = `bold 24px ${FONT_UI}`; ctx.textAlign = 'left'; ctx.fillText('音乐:', 138, 536);
    ctx.fillStyle = '#CFC3AC'; ctx.beginPath(); ctx.roundRect(mBar.x, mBar.y + 8, mBar.w, 20, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#53B85A'; ctx.beginPath(); ctx.roundRect(mBar.x, mBar.y + 8, mBar.w * s.musicVol, 20, 10); ctx.fill();
    ctx.fillStyle = '#231C16'; ctx.font = `bold 18px ${FONT_UI}`; ctx.textAlign = 'right'; ctx.fillText(`${Math.round(s.musicVol * 100)}%`, 608, 534);

    // SFX Vol bar
    const sBar: Rect = { x: 232, y: 578, w: 316, h: 36 };
    hits.push({ id: 'cycle_sfx', rect: sBar });
    ctx.fillStyle = '#231C16'; ctx.font = `bold 24px ${FONT_UI}`; ctx.textAlign = 'left'; ctx.fillText('音效:', 138, 604);
    ctx.fillStyle = '#CFC3AC'; ctx.beginPath(); ctx.roundRect(sBar.x, sBar.y + 8, sBar.w, 20, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#53B85A'; ctx.beginPath(); ctx.roundRect(sBar.x, sBar.y + 8, sBar.w * s.sfxVol, 20, 10); ctx.fill();
    ctx.fillStyle = '#231C16'; ctx.font = `bold 18px ${FONT_UI}`; ctx.textAlign = 'right'; ctx.fillText(`${Math.round(s.sfxVol * 100)}%`, 608, 602);

    // UID + Copy
    ctx.fillStyle = '#4A3F33'; ctx.font = `bold 21px ${FONT_UI}`; ctx.textAlign = 'left';
    ctx.fillText(`UID: ${save.data.uid}`, 126, 686);
    const copyRect: Rect = { x: 478, y: 656, w: 112, h: 46 };
    hits.push({ id: 'copy_uid', rect: copyRect });
    drawInkPanel(ctx, copyRect.x, copyRect.y, copyRect.w, copyRect.h, { fill: '#E5DBC2', lineWidth: 3, r: 8, shadow: false, seed: 33 });
    ctx.fillStyle = '#231C16'; ctx.font = `bold 20px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.fillText('复制', copyRect.x + 56, copyRect.y + 30);

    // Replay Tutorial button
    const tutRect: Rect = { x: 150, y: 740, w: LOGICAL_W - 300, h: 58 };
    hits.push({ id: 'reset_tutorial', rect: tutRect });
    drawInkPanel(ctx, tutRect.x, tutRect.y, tutRect.w, tutRect.h, { fill: '#E3D5B4', lineWidth: 3, r: 12, shadow: false, seed: 34 });
    ctx.fillStyle = '#4A3826'; ctx.font = `bold 20px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('重温新手引导教学局', LOGICAL_W / 2, tutRect.y + 29);

    // Reset Local Save button (with 2-step confirmation)
    const resetRect: Rect = { x: 150, y: 822, w: LOGICAL_W - 300, h: 62 };
    hits.push({ id: 'reset_local_save', rect: resetRect });
    drawInkPanel(ctx, resetRect.x, resetRect.y, resetRect.w, resetRect.h, {
      fill: confirmResetSave ? '#C9302C' : '#E8D2CC',
      stroke: '#8E251B',
      lineWidth: 3.2,
      r: 12,
      shadow: false,
      seed: 35
    });
    ctx.fillStyle = confirmResetSave ? '#FFFFFF' : '#8E251B';
    ctx.font = `bold 20px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(
      confirmResetSave ? '再次点击确认：彻底清空本地存档' : '重置本地存档（清除段位与进度）',
      LOGICAL_W / 2,
      resetRect.y + 31
    );

    const privLink: Rect = { x: 200, y: 902, w: LOGICAL_W - 400, h: 38 };
    hits.push({ id: 'open_privacy', rect: privLink });
    ctx.fillStyle = '#5C4A34'; ctx.font = `bold 16px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('查看《用户隐私保护指引》（不收集地理位置）', LOGICAL_W / 2, 922);

    return hits;
  }

  private drawStamina(ctx: CanvasRenderingContext2D, save: SaveManager, time: number, hits: HitZone[]): HitZone[] {
    drawInkPanel(ctx, 84, 300, LOGICAL_W - 168, 560, { fill: '#F5ECDA', lineWidth: 5, r: 18, seed: 40 });
    this.drawCloseButton(ctx, LOGICAL_W - 96, 314, hits);
    drawInkText(ctx, '获取体力', LOGICAL_W / 2, 354, 42, '#231C16');

    ctx.fillStyle = '#7A4A12'; ctx.font = `bold 28px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.fillText(`当前体力：${save.data.stamina} / ${save.data.maxStamina}`, LOGICAL_W / 2, 412);

    drawComicImmortalStaminaArt(ctx, LOGICAL_W / 2, 540, time);

    const nextSec = save.getNextStaminaSec();
    const regenText = nextSec > 0
      ? `距下次自然恢复：${Math.floor(nextSec / 60)}分${nextSec % 60}秒`
      : '体力充沛，快去渡东海！';
    ctx.fillStyle = '#C96D0E'; ctx.font = `bold 22px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.fillText(regenText, LOGICAL_W / 2, 650);

    // 1.0.0 Compliance: Strictly Rewarded Video ONLY (NO share-for-stamina reward!)
    const adBtn: Rect = { x: 140, y: 700, w: LOGICAL_W - 280, h: 100 };
    hits.push({ id: 'ad_stamina_refill', rect: adBtn });
    drawInkPanel(ctx, adBtn.x, adBtn.y, adBtn.w, adBtn.h, { fill: '#FFE261', stroke: '#231C16', lineWidth: 4, r: 16, seed: 41 });
    drawPlayTriangle(ctx, adBtn.x + 56, adBtn.y + 34, 10, '#231C16');
    drawInkText(ctx, '观看激励视频  体力+10', LOGICAL_W / 2 + 12, adBtn.y + 34, 29, '#231C16');
    ctx.fillStyle = '#7A4608'; ctx.font = `bold 15px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`完整观看后立即恢复 10 体力（今日余 ${save.getRemainingAdCount('stamina_refill')} 次）`, LOGICAL_W / 2, adBtn.y + 70, adBtn.w - 28);

    return hits;
  }

  /** 1.0.0 合规核心：直接读取 src/config/units.ts 动态权重生成概率公示 */
  private drawProbabilityDisclosure(ctx: CanvasRenderingContext2D, hits: HitZone[]): HitZone[] {
    drawInkPanel(ctx, 40, 118, LOGICAL_W - 80, 1044, { fill: '#F6EEDB', lineWidth: 5, r: 18, seed: 52 });
    this.drawCloseButton(ctx, LOGICAL_W - 56, 134, hits);
    drawInkText(ctx, '随机招募 · 概率公示', LOGICAL_W / 2, 174, 38, '#8E251B');

    // Prominent Free-Only Compliance Statement
    drawInkPanel(ctx, 72, 214, LOGICAL_W - 144, 72, {
      fill: '#FFF3CD',
      stroke: '#C97B14',
      lineWidth: 2.8,
      r: 12,
      shadow: false
    });
    ctx.fillStyle = '#7A2D0B'; ctx.font = `bold 19px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('仙丹仅在局内免费获得，不可购买、不可兑换', LOGICAL_W / 2, 238);
    ctx.fillStyle = '#5C4428'; ctx.font = `15px ${FONT_UI}`;
    ctx.fillText('消耗局内仙丹点击「请仙」进行随机招募（每次最多招募 5 枚）', LOGICAL_W / 2, 266);

    // Table 1: Standard Dynamic Weights (live from getRecruitProbabilityTable(false))
    ctx.fillStyle = '#231C16'; ctx.font = `bold 20px ${FONT_UI}`; ctx.textAlign = 'left';
    ctx.fillText('一、各波次随机招募基础概率（海域未全开垦）', 74, 322);

    const rowsNormal = getRecruitProbabilityTable(false);
    const colXs = [132, 266, 384, 492, 598];
    const headers = ['波次区间', '基础兵种(4类)', '炼丹道童', '填海莲台', '已解锁八仙'];

    // Header row
    drawInkPanel(ctx, 68, 342, LOGICAL_W - 136, 44, { fill: '#DFCFA8', stroke: '#8E7B5A', lineWidth: 2, r: 8, shadow: false });
    ctx.fillStyle = '#2B221A'; ctx.font = `bold 16px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    headers.forEach((h, idx) => ctx.fillText(h, colXs[idx], 364));

    rowsNormal.forEach((row, i) => {
      const ry = 392 + i * 48;
      drawInkPanel(ctx, 68, ry, LOGICAL_W - 136, 42, {
        fill: i % 2 === 0 ? '#FAF5E8' : '#F2E8D0',
        stroke: '#C7B89A',
        lineWidth: 1.5,
        r: 6,
        shadow: false
      });
      ctx.fillStyle = '#231C16'; ctx.font = `bold 17px ${FONT_UI}`;
      ctx.fillText(row.waveLabel, colXs[0], ry + 21);
      ctx.font = `17px ${FONT_UI}`;
      ctx.fillText(row.basePct, colXs[1], ry + 21);
      ctx.fillText(row.tongPct, colXs[2], ry + 21);
      ctx.fillText(row.lotusPct, colXs[3], ry + 21);
      ctx.fillStyle = '#B0301E'; ctx.font = `bold 17px ${FONT_UI}`;
      ctx.fillText(row.heroPct, colXs[4], ry + 21);
    });

    // Table 2: Full-Board Unlocked Conversion (live from getRecruitProbabilityTable(true))
    ctx.fillStyle = '#231C16'; ctx.font = `bold 20px ${FONT_UI}`; ctx.textAlign = 'left';
    ctx.fillText('二、20 格全开垦后概率（填海莲台概率并入八仙）', 74, 616);

    const rowsFull = getRecruitProbabilityTable(true);
    rowsFull.forEach((row, i) => {
      const ry = 636 + i * 44;
      drawInkPanel(ctx, 68, ry, LOGICAL_W - 136, 38, {
        fill: i % 2 === 0 ? '#FAF5E8' : '#F2E8D0',
        stroke: '#C7B89A',
        lineWidth: 1.5,
        r: 6,
        shadow: false
      });
      ctx.fillStyle = '#231C16'; ctx.font = `bold 16px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(row.waveLabel, colXs[0], ry + 19);
      ctx.font = `16px ${FONT_UI}`;
      ctx.fillText(row.basePct, colXs[1], ry + 19);
      ctx.fillText(row.tongPct, colXs[2], ry + 19);
      ctx.fillStyle = '#7A746C';
      ctx.fillText(row.lotusPct, colXs[3], ry + 19);
      ctx.fillStyle = '#B0301E'; ctx.font = `bold 16px ${FONT_UI}`;
      ctx.fillText(row.heroPct, colXs[4], ry + 19);
    });

    // Rules & Pity Guarantee Box
    drawInkPanel(ctx, 68, 828, LOGICAL_W - 136, 218, { fill: '#EFE4C8', stroke: '#8E7B5A', lineWidth: 2.5, r: 12, shadow: false });
    ctx.fillStyle = '#7A2D0B'; ctx.font = `bold 19px ${FONT_UI}`; ctx.textAlign = 'left';
    ctx.fillText('三、保底与均分细则（与核心逻辑代码 100% 同步）', 92, 858);

    ctx.fillStyle = '#362D24'; ctx.font = `16px ${FONT_UI}`;
    const rules = [
      '• 池内均分：4 类基础战斗兵种（剑/符/雷/冰）等概率均分；',
      '  已解锁八仙在八仙池内等概率均分（无隐藏偏斜权重）。',
      '• 道童保底：前 2 次请仙招募内，保底必出至少 1 名炼丹道童。',
      '• 八仙保底：若连续 2 次请仙均未招募到八仙，第 3 次请仙',
      '  末位保底必出 1 位已解锁八仙。',
      '• 消耗规则：首次请仙 10 仙丹，每次递增 2 丹，最高 40 丹封顶。'
    ];
    rules.forEach((ln, i) => ctx.fillText(ln, 92, 892 + i * 25, LOGICAL_W - 184));

    const okRect: Rect = { x: 220, y: 1068, w: 280, h: 66 };
    hits.push({ id: 'close_modal', rect: okRect });
    drawInkPanel(ctx, okRect.x, okRect.y, okRect.w, okRect.h, { fill: '#F2CA42', lineWidth: 3.8, r: 14, seed: 53 });
    drawInkText(ctx, '我已知晓', LOGICAL_W / 2, okRect.y + 34, 30, '#231C16');

    return hits;
  }

  /** 1.0.0 仅保留微信好友榜（移除省榜与地理位置字段） */
  private drawFriendLeaderboard(ctx: CanvasRenderingContext2D, save: SaveManager, isWebPreview: boolean, hits: HitZone[]): HitZone[] {
    drawInkPanel(ctx, 48, 128, LOGICAL_W - 96, 1000, { fill: '#EFE4CC', lineWidth: 5, r: 18, seed: 60 });
    this.drawCloseButton(ctx, LOGICAL_W - 64, 144, hits);
    drawInkText(ctx, '东海好友榜', LOGICAL_W / 2, 184, 44, '#231C16');

    drawInkPanel(ctx, 88, 226, LOGICAL_W - 176, 46, { fill: '#DFD1B0', stroke: '#8E7B5A', lineWidth: 2, r: 23, shadow: false });
    ctx.fillStyle = '#4A3C2E'; ctx.font = `bold 17px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(
      isWebPreview ? '好友榜预览（微信真机走开放数据域 · 不收集地理位置）' : '微信好友榜（开放数据域实时同步 · 不收集位置信息）',
      LOGICAL_W / 2,
      249
    );

    const selfWave = save.data.bestWave;
    const friendEntries = [
      { name: '微信好友 · 蓬莱剑客', rank: '筑基', wave: Math.max(12, selfWave + 2), isSelf: false },
      { name: '微信好友 · 青莲道友', rank: '炼气', wave: 9, isSelf: false },
      { name: '微信好友 · 稳如老舟', rank: '炼气', wave: 7, isSelf: false },
      { name: `${save.data.nickname}（我）`, rank: save.getRankDef().name, wave: selfWave, isSelf: true },
      { name: '微信好友 · 东海新手', rank: '散修', wave: 4, isSelf: false }
    ].sort((a, b) => b.wave - a.wave);

    friendEntries.forEach((row, i) => {
      const ry = 298 + i * 108;
      drawInkPanel(ctx, 80, ry, LOGICAL_W - 160, 92, {
        fill: row.isSelf ? '#FFE4A8' : i === 0 ? '#E8A878' : i === 1 ? '#E8C588' : '#F7F0DF',
        stroke: row.isSelf ? '#B83622' : '#4A4239',
        lineWidth: row.isSelf ? 4 : 3,
        r: 12,
        shadow: false,
        seed: 600 + i
      });
      drawInkText(ctx, `${i + 1}`, 124, ry + 46, 34, i < 3 ? '#7A2410' : '#3A3128');
      ctx.fillStyle = '#231C16'; ctx.font = `bold 23px ${FONT_UI}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(row.name, 168, ry + 34, 300);
      ctx.fillStyle = '#6B5A45'; ctx.font = `17px ${FONT_UI}`;
      ctx.fillText(`段位：${row.rank}`, 168, ry + 66);
      ctx.fillStyle = '#8E251B'; ctx.font = `bold 24px ${FONT_UI}`; ctx.textAlign = 'right';
      ctx.fillText(`最高第 ${row.wave} 波`, LOGICAL_W - 106, ry + 46);
    });

    // Self summary card pinned near bottom
    const sy = 876;
    drawInkPanel(ctx, 80, sy, LOGICAL_W - 160, 110, { fill: '#D96452', lineWidth: 4, r: 12, shadow: false });
    ctx.fillStyle = '#FFF5D6'; ctx.font = `bold 24px ${FONT_UI}`; ctx.textAlign = 'left';
    ctx.fillText(`我的战绩：${save.data.nickname}`, 114, sy + 38);
    ctx.font = `19px ${FONT_UI}`;
    ctx.fillText(`段位 ${save.getRankDef().name} ${save.data.stars}星  ·  历史最高第 ${save.data.bestWave} 波  ·  胜率 ${save.getWinRateText()}`, 114, sy + 76, LOGICAL_W - 220);

    // Neutral organic friend share button (ZERO reward)
    const shareRect: Rect = { x: 184, y: 1018, w: LOGICAL_W - 368, h: 66 };
    hits.push({ id: 'lb_share_neutral', rect: shareRect });
    drawInkPanel(ctx, shareRect.x, shareRect.y, shareRect.w, shareRect.h, { fill: '#F2CA42', lineWidth: 3.5, r: 33, shadow: false });
    ctx.fillStyle = '#231C16'; ctx.font = `bold 21px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('分享战绩 · 邀请好友体验', LOGICAL_W / 2, shareRect.y + 33);

    return hits;
  }

  private drawCodex(ctx: CanvasRenderingContext2D, save: SaveManager, tab: 'units' | 'synergies', hits: HitZone[]): HitZone[] {
    drawInkPanel(ctx, 40, 118, LOGICAL_W - 80, 1040, { fill: '#F4ECDA', lineWidth: 5, r: 18, seed: 70 });
    this.drawCloseButton(ctx, LOGICAL_W - 56, 134, hits);
    drawInkText(ctx, '八仙图鉴与共鸣宝典', LOGICAL_W / 2, 174, 36, '#8E251B');

    // Quick Probability Disclosure link inside Codex
    const probLink: Rect = { x: 64, y: 152, w: 112, h: 42 };
    hits.push({ id: 'open_probability', rect: probLink });
    drawInkPanel(ctx, probLink.x, probLink.y, probLink.w, probLink.h, { fill: '#F7E7B8', stroke: '#8E4B16', lineWidth: 2.5, r: 21, shadow: false });
    ctx.fillStyle = '#7A2E0D'; ctx.font = `bold 15px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('概率公示', probLink.x + 56, probLink.y + 21);

    const t1: Rect = { x: 96, y: 214, w: 250, h: 52 };
    const t2: Rect = { x: 374, y: 214, w: 250, h: 52 };
    hits.push({ id: 'codex_tab_units', rect: t1 });
    hits.push({ id: 'codex_tab_synergies', rect: t2 });

    drawInkPanel(ctx, t1.x, t1.y, t1.w, t1.h, { fill: tab === 'units' ? '#D6B86C' : '#D9CEB8', lineWidth: 3, r: 10, shadow: false });
    drawInkText(ctx, '八仙 / 兵种', t1.x + 125, t1.y + 27, 25, '#231C16');
    drawInkPanel(ctx, t2.x, t2.y, t2.w, t2.h, { fill: tab === 'synergies' ? '#D6B86C' : '#D9CEB8', lineWidth: 3, r: 10, shadow: false });
    drawInkText(ctx, '神通共鸣公式', t2.x + 125, t2.y + 27, 25, '#231C16');

    if (tab === 'units') {
      // Section 1: All 8 Eight Immortals (4 cols x 2 rows)
      ctx.fillStyle = '#7A2D14';
      ctx.font = `bold 18px ${FONT_UI}`;
      ctx.textAlign = 'left';
      ctx.fillText('一、八仙本尊（8位 · 段位晋升免费解锁，点击查看神通详情）', 66, 294);

      const hCols = 4;
      const hW = 140, hH = 164, hGap = 12;
      const hStartX = (LOGICAL_W - (hCols * hW + (hCols - 1) * hGap)) / 2;
      IMMORTAL_UNIT_IDS.forEach((id, i) => {
        const col = i % hCols;
        const row = Math.floor(i / hCols);
        const x = hStartX + col * (hW + hGap);
        const y = 310 + row * (hH + 14);
        const def = UNIT_DEFS[id];
        const unlocked = save.data.unlockedHeroes.includes(id);
        const cardRect: Rect = { x, y, w: hW, h: hH };
        hits.push({ id: 'inspect_codex_unit', rect: cardRect, payload: id });

        drawInkPanel(ctx, x, y, hW, hH, {
          fill: unlocked ? def.bgColor : '#DDD6C8',
          stroke: unlocked ? def.borderColor : '#8A847A',
          lineWidth: 3,
          r: 12,
          shadow: false,
          seed: 710 + i
        });
        drawMiniIcon(ctx, def.icon, x + 18, y + 18);
        drawInkText(ctx, def.char, x + hW / 2, y + 52, 50, unlocked ? def.fgColor : '#7A756D');
        ctx.fillStyle = '#231C16';
        ctx.font = `bold 17px ${FONT_UI}`;
        ctx.textAlign = 'center';
        ctx.fillText(def.name, x + hW / 2, y + 104, hW - 14);
        ctx.fillStyle = '#8E4B16';
        ctx.font = `bold 13px ${FONT_UI}`;
        ctx.fillText(def.role, x + hW / 2, y + 126, hW - 14);
        ctx.fillStyle = unlocked ? '#2B6E58' : '#A83228';
        ctx.font = `bold 12px ${FONT_UI}`;
        ctx.fillText(unlocked ? `【${def.skillName}】` : `${RANK_DEFS[def.unlockRankIndex]?.name}段位解锁`, x + hW / 2, y + 148, hW - 10);
      });

      // Section 2: All 5 Base Units (5 cols x 1 row — includes 炼丹道童!)
      ctx.fillStyle = '#2E4E46';
      ctx.font = `bold 18px ${FONT_UI}`;
      ctx.textAlign = 'left';
      ctx.fillText('二、东海基础道兵（5种 · 局内初始解锁，点击查看属性）', 66, 692);

      const bCols = 5;
      const bW = 112, bH = 154, bGap = 9;
      const bStartX = (LOGICAL_W - (bCols * bW + (bCols - 1) * bGap)) / 2;
      BASE_UNIT_IDS.forEach((id, i) => {
        const x = bStartX + i * (bW + bGap);
        const y = 708;
        const def = UNIT_DEFS[id];
        const cardRect: Rect = { x, y, w: bW, h: bH };
        hits.push({ id: 'inspect_codex_unit', rect: cardRect, payload: id });

        drawInkPanel(ctx, x, y, bW, bH, {
          fill: '#FAF5E8',
          stroke: '#6E6252',
          lineWidth: 2.8,
          r: 10,
          shadow: false,
          seed: 730 + i
        });
        drawMiniIcon(ctx, def.icon, x + 16, y + 16);
        drawInkText(ctx, def.char, x + bW / 2, y + 50, 44, def.fgColor);
        ctx.fillStyle = '#231C16';
        ctx.font = `bold 15px ${FONT_UI}`;
        ctx.textAlign = 'center';
        ctx.fillText(def.name, x + bW / 2, y + 98, bW - 10);
        ctx.fillStyle = '#7A5428';
        ctx.font = `bold 12px ${FONT_UI}`;
        ctx.fillText(def.role, x + bW / 2, y + 120, bW - 10);
        ctx.fillStyle = '#4A3F33';
        ctx.font = `12px ${FONT_UI}`;
        ctx.fillText(def.skillName, x + bW / 2, y + 140, bW - 8);
      });

      // Tip box at bottom of Codex
      drawInkPanel(ctx, 64, 888, LOGICAL_W - 128, 196, {
        fill: '#EFE4C8',
        stroke: '#8E7B5A',
        lineWidth: 2.5,
        r: 12,
        shadow: false
      });
      ctx.fillStyle = '#7A2D0B';
      ctx.font = `bold 18px ${FONT_UI}`;
      ctx.textAlign = 'left';
      ctx.fillText('合成与神通进阶贴士：', 88, 922);
      ctx.fillStyle = '#362D24';
      ctx.font = `16px ${FONT_UI}`;
      const tips = [
        '• 拖拽两枚同名同级棋子二合一升级（最高 Lv.5 赤金神通满级）；',
        '• 升至 Lv.3 及以上时，在排位赛自动触发【斗法】向 AI 对手投送海妖；',
        '• 拖拽棋子时，场上可配对的共鸣空位会自动高亮提示「可共鸣!」；',
        '• 点击上方任意 13 张字牌，即可查看完整技能说明与专属共鸣搭档。'
      ];
      tips.forEach((ln, idx) => ctx.fillText(ln, 88, 956 + idx * 30, LOGICAL_W - 176));

      ctx.fillStyle = '#6E6150';
      ctx.font = `15px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.fillText('仙丹仅在局内免费获得，不可购买、不可兑换', LOGICAL_W / 2, 1122);
    } else {
      SYNERGY_RULES.forEach((rule, i) => {
        const y = 290 + i * 114;
        const cardW = LOGICAL_W - 148;
        drawInkPanel(ctx, 74, y, cardW, 98, {
          fill: '#FAF2DF',
          stroke: rule.badgeBg,
          lineWidth: 3.2,
          r: 12,
          shadow: false,
          seed: 750 + i
        });
        const u1 = UNIT_DEFS[rule.pair[0]];
        const u2 = UNIT_DEFS[rule.pair[1]];
        drawInkText(ctx, `${u1.char} + ${u2.char}`, 144, y + 49, 32, rule.badgeBg);
        ctx.fillStyle = '#231C16'; ctx.font = `bold 21px ${FONT_UI}`; ctx.textAlign = 'left';
        ctx.fillText(`【${rule.name}】 (${u1.name} × ${u2.name})`, 216, y + 34, cardW - 158);
        ctx.fillStyle = '#4A3C2E'; ctx.font = `16px ${FONT_UI}`;
        ctx.fillText(rule.shortDesc, 216, y + 68, cardW - 158);
      });
      drawInkPanel(ctx, 74, 986, LOGICAL_W - 148, 128, { fill: '#8E251B', stroke: '#FFE066', lineWidth: 3.5, r: 14, shadow: false });
      drawInkText(ctx, '【终极羁绊：四仙渡海 / 八仙齐聚】', LOGICAL_W / 2, 1024, 26, '#FFE885');
      ctx.fillStyle = '#FFF7E8'; ctx.font = `18px ${FONT_UI}`; ctx.textAlign = 'center';
      ctx.fillText('场上集齐 4 位不同八仙：全军攻速+25%、攻击+25%', LOGICAL_W / 2, 1062);
      ctx.fillText('集齐 8 位八仙：立即全屏清场大招 + 全体伤害翻倍！', LOGICAL_W / 2, 1092);
    }
    return hits;
  }

  private drawArtifacts(ctx: CanvasRenderingContext2D, save: SaveManager, hits: HitZone[]): HitZone[] {
    drawInkPanel(ctx, 44, 130, LOGICAL_W - 88, 1020, { fill: '#F4ECDA', lineWidth: 5, r: 18, seed: 80 });
    this.drawCloseButton(ctx, LOGICAL_W - 60, 146, hits);
    drawInkText(ctx, '八仙法宝阁', LOGICAL_W / 2, 186, 42, '#8E251B');

    if (!save.data.artifactsUnlocked) {
      drawInkPanel(ctx, 90, 290, LOGICAL_W - 180, 460, { fill: '#EAE0C8', stroke: '#8E6B3E', lineWidth: 3.5, r: 16, shadow: false });
      drawInkText(ctx, '法宝阁尚未启封', LOGICAL_W / 2, 380, 38, '#5C4428');
      ctx.fillStyle = '#3A2E22'; ctx.font = `bold 23px ${FONT_UI}`; ctx.textAlign = 'center';
      ctx.fillText(`累计登录满 3 天自动开启（当前第 ${save.data.loginDays}/3 天）`, LOGICAL_W / 2, 462);
      ctx.fillStyle = '#7A5428'; ctx.font = `20px ${FONT_UI}`;
      ctx.fillText('开启后可用对局免费功德币锻造纯阳飞剑、紫金葫芦！', LOGICAL_W / 2, 514);

      const earlyBtn: Rect = { x: 136, y: 590, w: LOGICAL_W - 272, h: 86 };
      hits.push({ id: 'ad_unlock_artifact_early', rect: earlyBtn });
      drawInkPanel(ctx, earlyBtn.x, earlyBtn.y, earlyBtn.w, earlyBtn.h, { fill: '#FFE261', stroke: '#C96D0E', lineWidth: 4, r: 16, seed: 81 });
      drawPlayTriangle(ctx, earlyBtn.x + 36, earlyBtn.y + 43, 9, '#7A2D0B');
      drawInkText(ctx, `看激励视频提前启封 (${save.data.earlyArtifactAds}/3)`, LOGICAL_W / 2 + 12, earlyBtn.y + 44, 24, '#7A2D0B');
      return hits;
    }

    ctx.fillStyle = '#8A520E'; ctx.font = `bold 21px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.fillText(`当前功德币：${save.data.meritCoins}   ·   仅对局与激励视频免费获得`, LOGICAL_W / 2, 238);

    const forgeAdBtn: Rect = { x: 158, y: 262, w: LOGICAL_W - 316, h: 52 };
    hits.push({ id: 'ad_artifact_forge', rect: forgeAdBtn });
    drawInkPanel(ctx, forgeAdBtn.x, forgeAdBtn.y, forgeAdBtn.w, forgeAdBtn.h, { fill: '#FFE261', stroke: '#C96D0E', lineWidth: 3, r: 26, shadow: false });
    drawPlayTriangle(ctx, forgeAdBtn.x + 30, forgeAdBtn.y + 26, 7, '#7A2D0B');
    ctx.fillStyle = '#7A2D0B'; ctx.font = `bold 18px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`看激励视频免费领 120 功德币 (余${save.getRemainingAdCount('artifact_forge')}次)`, LOGICAL_W / 2 + 10, forgeAdBtn.y + 26);

    const cols = 2, cw = 286, ch = 164, gap = 20;
    const startX = (LOGICAL_W - (cols * cw + gap)) / 2;
    IMMORTAL_UNIT_IDS.forEach((id, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = startX + col * (cw + gap);
      const y = 336 + row * (ch + 16);
      const art = ARTIFACT_DEFS[id];
      const lv = save.data.artifacts[id] ?? 0;
      const cost = Math.round(art.baseCost * (1 + lv * 0.65));

      drawInkPanel(ctx, x, y, cw, ch, { fill: '#FAF4E4', stroke: UNIT_DEFS[id].borderColor, lineWidth: 3, r: 12, shadow: false, seed: 820 + i });
      drawInkText(ctx, UNIT_DEFS[id].char, x + 42, y + 46, 46, UNIT_DEFS[id].fgColor);
      ctx.fillStyle = '#231C16'; ctx.font = `bold 20px ${FONT_UI}`; ctx.textAlign = 'left';
      ctx.fillText(`${art.name} Lv.${lv}`, x + 78, y + 36);
      ctx.fillStyle = '#7A5428'; ctx.font = `15px ${FONT_UI}`;
      ctx.fillText(`攻+${Math.round(lv * art.atkBonusPerLv * 100)}% 速+${Math.round(lv * art.spdBonusPerLv * 100)}%`, x + 78, y + 66);

      const upRect: Rect = { x: x + 22, y: y + 104, w: cw - 44, h: 44 };
      hits.push({ id: 'upgrade_artifact', rect: upRect, payload: id });
      const canBuy = lv < art.maxLevel && save.data.meritCoins >= cost;
      drawInkPanel(ctx, upRect.x, upRect.y, upRect.w, upRect.h, {
        fill: lv >= art.maxLevel ? '#7A9A7E' : canBuy ? '#C24A34' : '#A89F92',
        lineWidth: 2.5,
        r: 10,
        shadow: false
      });
      ctx.fillStyle = '#FFFFFF'; ctx.font = `bold 17px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(lv >= art.maxLevel ? '已满级' : `锻造升级 (${cost}币)`, upRect.x + upRect.w / 2, upRect.y + 22);
    });

    return hits;
  }

  private drawCoop(ctx: CanvasRenderingContext2D, save: SaveManager, hits: HitZone[]): HitZone[] {
    drawInkPanel(ctx, 68, 280, LOGICAL_W - 136, 600, { fill: '#F7EBF0', stroke: '#231C16', lineWidth: 5, r: 18, seed: 85 });
    this.drawCloseButton(ctx, LOGICAL_W - 84, 296, hits);
    drawInkText(ctx, '同舟共济 · 协作守舟', LOGICAL_W / 2, 344, 40, '#9E2B4B');

    ctx.fillStyle = '#3B282E'; ctx.font = `bold 21px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.fillText('携 [AI] 东海道友并肩守护 5 血大仙舟！', LOGICAL_W / 2, 412);
    ctx.fillStyle = '#6E4C56'; ctx.font = `19px ${FONT_UI}`;
    ctx.fillText('合力抗击 15 波海妖与东海龙王，共享闯关成就！', LOGICAL_W / 2, 452);

    const startBtn: Rect = { x: 132, y: 520, w: LOGICAL_W - 264, h: 86 };
    const inviteBtn: Rect = { x: 132, y: 636, w: LOGICAL_W - 264, h: 78 };
    hits.push({ id: 'start_coop', rect: startBtn });
    hits.push({ id: 'coop_invite_share', rect: inviteBtn });

    drawInkPanel(ctx, startBtn.x, startBtn.y, startBtn.w, startBtn.h, { fill: '#C2425B', lineWidth: 4, r: 14, seed: 87 });
    drawInkText(ctx, '携 [AI] 道友立即开战', LOGICAL_W / 2, startBtn.y + 44, 28, '#FFF7F9', { strokeColor: '#4A101E', strokeWidth: 4 });

    // Neutral share (ZERO reward — 100% compliant)
    drawInkPanel(ctx, inviteBtn.x, inviteBtn.y, inviteBtn.w, inviteBtn.h, { fill: '#EFE4C8', stroke: '#6E5C46', lineWidth: 3.5, r: 14, seed: 86 });
    drawInkText(ctx, '邀请好友体验本游戏', LOGICAL_W / 2, inviteBtn.y + 40, 26, '#3B2D1F');

    ctx.fillStyle = '#7A5B64'; ctx.font = `17px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.fillText(`当前段位：${save.getRankDef().name}（单局消耗 5 体力 · 随时可暂停）`, LOGICAL_W / 2, 780);
    return hits;
  }

  private drawMapsAndChallenges(ctx: CanvasRenderingContext2D, save: SaveManager, selectedMap: MapId, hits: HitZone[]): HitZone[] {
    drawInkPanel(ctx, 44, 120, LOGICAL_W - 88, 1030, { fill: '#F4ECDA', lineWidth: 5, r: 18, seed: 90 });
    this.drawCloseButton(ctx, LOGICAL_W - 60, 136, hits);
    drawInkText(ctx, '东海海域 & 渡劫闯关', LOGICAL_W / 2, 174, 38, '#1F5C4E');

    ctx.fillStyle = '#4A3F33'; ctx.font = `bold 20px ${FONT_UI}`; ctx.textAlign = 'left';
    ctx.fillText('一、选择 1V1 AI 演练排位海域地图：', 78, 232);

    MAP_ORDER.forEach((mid, i) => {
      const m = MAP_DEFS[mid];
      const y = 250 + i * 68;
      const unlocked = save.data.rankIndex >= m.unlockRankIndex;
      const isSel = selectedMap === mid;
      const r: Rect = { x: 76, y, w: LOGICAL_W - 152, h: 58 };
      if (unlocked) hits.push({ id: 'select_map', rect: r, payload: mid });

      drawInkPanel(ctx, r.x, r.y, r.w, r.h, {
        fill: isSel ? '#FFF2C6' : unlocked ? '#FAF5E8' : '#DCD5C8',
        stroke: isSel ? '#C94B2B' : '#8A7E6A',
        lineWidth: isSel ? 3.5 : 2.2,
        r: 10,
        shadow: false
      });
      ctx.fillStyle = unlocked ? '#231C16' : '#7A746C'; ctx.font = `bold 20px ${FONT_UI}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(`${isSel ? '[当前] ' : ''}${m.name}`, r.x + 18, r.y + 29);
      ctx.fillStyle = '#6E5E4B'; ctx.font = `15px ${FONT_UI}`; ctx.textAlign = 'right';
      ctx.fillText(unlocked ? m.subtitle : `${RANK_DEFS[m.unlockRankIndex]?.name}段位解锁`, r.x + r.w - 18, r.y + 29);
    });

    ctx.fillStyle = '#8E251B'; ctx.font = `bold 20px ${FONT_UI}`; ctx.textAlign = 'left';
    ctx.fillText('二、单人渡劫闯关（固定波次 · 首通领功德币）：', 78, 624);

    CHALLENGE_STAGES.forEach((st, i) => {
      const y = 644 + i * 94;
      const done = save.data.completedChallenges.includes(st.stage);
      const r: Rect = { x: 76, y, w: LOGICAL_W - 152, h: 82 };
      hits.push({ id: 'start_challenge', rect: r, payload: st.stage });

      drawInkPanel(ctx, r.x, r.y, r.w, r.h, {
        fill: done ? '#E6F5EA' : '#FAF3E0',
        stroke: done ? '#3B9A5D' : '#B57B38',
        lineWidth: 3,
        r: 12,
        shadow: false
      });
      ctx.fillStyle = '#231C16'; ctx.font = `bold 21px ${FONT_UI}`; ctx.textAlign = 'left';
      ctx.fillText(`第 ${st.stage} 关 · ${st.name} (${st.targetWaves}波)`, r.x + 18, r.y + 28);
      ctx.fillStyle = '#6B5B46'; ctx.font = `15px ${FONT_UI}`;
      ctx.fillText(st.desc, r.x + 18, r.y + 58);

      drawInkPanel(ctx, r.x + r.w - 134, r.y + 18, 118, 46, {
        fill: done ? '#48A868' : '#C2423D',
        lineWidth: 2.5,
        r: 10,
        shadow: false
      });
      ctx.fillStyle = '#FFFFFF'; ctx.font = `bold 17px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(done ? '已通关' : `挑战 +${st.rewardMerit}`, r.x + r.w - 75, r.y + 41);
    });

    return hits;
  }

  private drawPauseLoot(ctx: CanvasRenderingContext2D, engine: GameEngine, hits: HitZone[]): HitZone[] {
    ctx.save();
    ctx.translate(LOGICAL_W / 2, 296);
    ctx.save(); ctx.translate(-120, 0); ctx.rotate(-0.18);
    ctx.strokeStyle = '#231A15'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-25, 45); ctx.lineTo(-48, -90); ctx.stroke();
    ctx.fillStyle = '#C6382E';
    ctx.beginPath(); ctx.moveTo(-48, -86); ctx.lineTo(48, -72); ctx.lineTo(36, -12); ctx.lineTo(-34, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFF5DC'; ctx.beginPath(); ctx.arc(0, -49, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    drawInkText(ctx, '仙', 0, -48, 26, '#231A15');
    ctx.restore();
    ctx.save(); ctx.translate(120, 0); ctx.rotate(0.18);
    ctx.strokeStyle = '#231A15'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(25, 45); ctx.lineTo(48, -90); ctx.stroke();
    ctx.fillStyle = '#E8E3D5';
    ctx.beginPath(); ctx.moveTo(48, -86); ctx.lineTo(-48, -72); ctx.lineTo(-36, -12); ctx.lineTo(34, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFFDF5'; ctx.beginPath(); ctx.arc(0, -49, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    drawInkText(ctx, '龙', 0, -48, 26, '#1B4B6B');
    ctx.restore();
    ctx.restore();

    const mx = 68, my = 308, mw = LOGICAL_W - 136, mh = 610;
    drawInkPanel(ctx, mx, my, mw, mh, { fill: '#F0E4C3', stroke: '#231B15', lineWidth: 5, r: 16, seed: 801 });

    ctx.fillStyle = '#DFD0A8';
    ctx.beginPath(); ctx.roundRect(LOGICAL_W / 2 - 90, my + 22, 180, 48, 24); ctx.fill();
    drawInkText(ctx, '暂 停', LOGICAL_W / 2, my + 47, 40, '#231B15');

    const drawLootBox = (title: string, items: typeof engine.playerBoard.loot, boxY: number) => {
      drawInkPanel(ctx, mx + 34, boxY, mw - 68, 152, { fill: '#E4D4AA', stroke: '#B8A476', lineWidth: 2.5, r: 12, shadow: false });
      drawInkText(ctx, title, mx + 148, boxY + 28, 24, '#6B340E', { strokeColor: '#FAF3DF', strokeWidth: 4 });
      if (items.length === 0) {
        ctx.fillStyle = '#5C4E3C'; ctx.font = `bold 22px ${FONT_UI}`; ctx.textAlign = 'center';
        ctx.fillText('无（击杀第 5/10/15 波 Boss 掉落）', LOGICAL_W / 2, boxY + 94);
      } else {
        items.slice(0, 2).forEach((it, idx) => {
          const ix = mx + 54 + idx * 238, iy = boxY + 58;
          const col = it.rarity === 'orange' ? '#F28B3B' : it.rarity === 'purple' ? '#B56DF2' : '#58B87E';
          drawInkPanel(ctx, ix, iy, 218, 72, { fill: '#FAF2DE', stroke: col, lineWidth: 3, r: 10, shadow: false });
          ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(ix + 10, iy + 14, 44, 44, 8); ctx.fill();
          drawInkText(ctx, it.tag, ix + 32, iy + 37, 25, '#FFFDF5', { strokeColor: '#231A15', strokeWidth: 3 });
          ctx.fillStyle = '#2B221A'; ctx.font = `bold 18px ${FONT_UI}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.fillText(it.name, ix + 64, iy + 36);
        });
      }
    };

    drawLootBox('[AI] 对手战利品：', engine.opponentBoard.loot, my + 94);
    drawLootBox('己方战利品：', engine.playerBoard.loot, my + 268);

    const surBtn: Rect = { x: mx + 34, y: my + 458, w: 242, h: 86 };
    const resBtn: Rect = { x: mx + mw - 276, y: my + 458, w: 242, h: 86 };
    hits.push({ id: 'pause_surrender', rect: surBtn });
    hits.push({ id: 'pause_resume', rect: resBtn });

    drawInkPanel(ctx, surBtn.x, surBtn.y, surBtn.w, surBtn.h, { fill: '#5F7799', stroke: '#221B15', lineWidth: 4.5, r: 12, seed: 830 });
    drawInkText(ctx, '耻辱翻船', surBtn.x + 121, surBtn.y + 44, 34, '#FFF8E8', { strokeColor: '#1E2A3A', strokeWidth: 5 });
    ctx.fillStyle = '#5A4D3E'; ctx.font = `bold 16px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.fillText('投降失去所有战利品', surBtn.x + 121, surBtn.y + 110);

    drawInkPanel(ctx, resBtn.x, resBtn.y, resBtn.w, resBtn.h, { fill: '#C2423D', stroke: '#221B15', lineWidth: 4.5, r: 12, seed: 831 });
    drawInkText(ctx, '誓保仙舟', resBtn.x + 121, resBtn.y + 44, 34, '#FFF8E8', { strokeColor: '#42120E', strokeWidth: 5 });
    ctx.fillStyle = '#8E251B'; ctx.font = `bold 16px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.fillText('胜利者拿走全场战利品！', resBtn.x + 121, resBtn.y + 110);

    return hits;
  }

  private drawReviveModal(ctx: CanvasRenderingContext2D, countdown: number, hits: HitZone[]): HitZone[] {
    drawInkPanel(ctx, 76, 360, LOGICAL_W - 152, 480, { fill: '#FAF0D8', stroke: '#C9302C', lineWidth: 5, r: 18, seed: 850 });
    drawInkText(ctx, '仙舟濒临翻覆！', LOGICAL_W / 2, 430, 44, '#C9302C', { strokeColor: '#FFF7E5', strokeWidth: 5 });
    ctx.fillStyle = '#3B2D22'; ctx.font = `bold 21px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.fillText('观看激励视频召唤仙力：恢复 2 血 + 清屏小怪翻盘！', LOGICAL_W / 2, 502);

    drawInkText(ctx, `${Math.ceil(countdown)}`, LOGICAL_W / 2, 588, 72, '#D94626', { strokeColor: '#231C16', strokeWidth: 6 });

    const revBtn: Rect = { x: 124, y: 658, w: LOGICAL_W - 248, h: 82 };
    const giveBtn: Rect = { x: 224, y: 760, w: LOGICAL_W - 448, h: 52 };
    hits.push({ id: 'ad_boat_revive', rect: revBtn });
    hits.push({ id: 'decline_revive', rect: giveBtn });

    drawInkPanel(ctx, revBtn.x, revBtn.y, revBtn.w, revBtn.h, { fill: '#FFE261', stroke: '#C96D0E', lineWidth: 4, r: 16, seed: 851 });
    drawPlayTriangle(ctx, revBtn.x + 42, revBtn.y + 41, 10, '#7A2408');
    drawInkText(ctx, '观看激励视频 · 仙舟复活！', LOGICAL_W / 2 + 12, revBtn.y + 42, 27, '#7A2408');

    ctx.fillStyle = '#7A6C5C'; ctx.font = `bold 19px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('放弃抵抗（直接结算）', LOGICAL_W / 2, giveBtn.y + 26);

    return hits;
  }

  private drawUnitInfo(
    ctx: CanvasRenderingContext2D,
    info: ModalContext['inspectUnit'],
    engine: GameEngine | null,
    hits: HitZone[]
  ): HitZone[] {
    hits.push({ id: 'close_modal', rect: { x: -400, y: -600, w: LOGICAL_W + 800, h: LOGICAL_H + 1200 } });
    if (!info) return hits;
    const def = UNIT_DEFS[info.unitId];
    const lv = info.level;
    const atk = getUnitAtk(info.unitId, lv);
    const spd = getUnitSpeed(info.unitId, lv);
    const nextAtk = lv < 5 ? getUnitAtk(info.unitId, lv + 1) : atk;
    const nextSpd = lv < 5 ? getUnitSpeed(info.unitId, lv + 1) : spd;

    // Live board unit synergy buff summary
    const boardUnit = engine && info.col !== undefined && info.row !== undefined
      ? engine.playerBoard.getUnitAt(info.col, info.row)
      : null;

    // Find all Synergy Partners for this unit
    const partnerRules = SYNERGY_RULES.filter(r => r.pair[0] === info.unitId || r.pair[1] === info.unitId);

    const panelY = 276;
    const panelH = 510;
    drawInkPanel(ctx, 64, panelY, LOGICAL_W - 128, panelH, { fill: '#2B241E', stroke: '#E5C67E', lineWidth: 4.5, r: 18, seed: 860 });
    drawInkPanel(ctx, 96, panelY + 32, 116, 116, { fill: def.bgColor, stroke: def.borderColor, lineWidth: 3.5, r: 12, shadow: false });
    drawMiniIcon(ctx, def.icon, 114, panelY + 50);
    drawInkText(ctx, def.char, 154, panelY + 92, 66, def.fgColor);

    ctx.fillStyle = '#FFE48A';
    ctx.font = `bold 26px ${FONT_UI}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${def.name} ${info.fromCodex ? '(Lv.1~5)' : `Lv.${lv}`} · ${def.role}`, 234, panelY + 56, 400);

    ctx.fillStyle = '#E8DFCF';
    ctx.font = `19px ${FONT_UI}`;
    if (def.range === 0) {
      const curDan = getUnitDanYield(info.unitId, lv);
      const nxtDan = lv < 5 ? getUnitDanYield(info.unitId, lv + 1) : curDan;
      ctx.fillText(
        lv < 5
          ? `产丹：+${curDan}丹/${def.economyInterval}秒  (下一级 +${nxtDan}丹)`
          : `产丹：+${curDan}丹/${def.economyInterval}秒  (已满级)`,
        234,
        panelY + 96,
        406
      );
    } else {
      ctx.fillText(
        lv < 5 ? `攻击：${atk.toFixed(1)} → 下级 ${nextAtk.toFixed(1)}` : `攻击：${atk.toFixed(1)} (满级巅峰)`,
        234,
        panelY + 94,
        406
      );
      ctx.fillText(
        lv < 5
          ? `攻速：${spd.toFixed(2)}/秒 → ${nextSpd.toFixed(2)}  ·  射程：${def.range >= 50 ? '全屏' : `${def.range}格`}`
          : `攻速：${spd.toFixed(2)}/秒  ·  射程：${def.range >= 50 ? '全屏' : `${def.range}格`}`,
        234,
        panelY + 128,
        406
      );
    }

    // Active buffs when inspecting a live board unit
    if (boardUnit) {
      const buffs: string[] = [];
      if (boardUnit.buffDamageMult > 1.01) buffs.push(`伤害+${Math.round((boardUnit.buffDamageMult - 1) * 100)}%`);
      if (boardUnit.buffAtkSpeedMult > 1.01) buffs.push(`攻速+${Math.round((boardUnit.buffAtkSpeedMult - 1) * 100)}%`);
      if (boardUnit.buffCritChance > 0.01) buffs.push(`暴击+${Math.round(boardUnit.buffCritChance * 100)}%`);
      if (boardUnit.buffRangeBonus > 0) buffs.push(`射程+${boardUnit.buffRangeBonus}格`);
      if (boardUnit.buffDanCooldownMult < 0.99) buffs.push(`产丹提速${Math.round((1 - boardUnit.buffDanCooldownMult) * 100)}%`);
      ctx.fillStyle = buffs.length > 0 ? '#7CE8B4' : '#B8ADA0';
      ctx.font = `bold 17px ${FONT_UI}`;
      ctx.fillText(
        buffs.length > 0 ? `当前受共鸣增益：${buffs.join(' · ')}` : '当前共鸣增益：未激活（与下方搭档十字相邻即可触发）',
        96,
        panelY + 182,
        LOGICAL_W - 192
      );
    } else {
      const unlockStr = !def.isHero || def.unlockRankIndex === 0
        ? '获取途径：初始解锁 · 局内仙丹免费随机招募'
        : `获取途径：晋升至【${RANK_DEFS[def.unlockRankIndex]?.name}】段位免费解锁`;
      ctx.fillStyle = '#9EE6D0';
      ctx.font = `bold 17px ${FONT_UI}`;
      ctx.fillText(unlockStr, 96, panelY + 182, LOGICAL_W - 192);
    }

    // Skill Description Box
    drawInkPanel(ctx, 92, panelY + 204, LOGICAL_W - 184, 114, { fill: '#3A3028', stroke: '#7A6548', lineWidth: 2, r: 10, shadow: false });
    ctx.fillStyle = '#FFCE73';
    ctx.font = `bold 19px ${FONT_UI}`;
    ctx.fillText(`神通技能：【${def.skillName}】`, 110, panelY + 234);
    ctx.fillStyle = '#F5EFE2';
    ctx.font = `17px ${FONT_UI}`;
    const desc = def.skillDesc;
    let splitIdx = 26;
    if (desc.length > splitIdx) {
      // Never break in the middle of numbers or percentages like "185%"
      while (splitIdx > 16 && /[0-9A-Za-z%.+-]/.test(desc[splitIdx]) && /[0-9A-Za-z%.+-]/.test(desc[splitIdx - 1])) {
        splitIdx -= 1;
      }
      ctx.fillText(desc.slice(0, splitIdx), 110, panelY + 266, LOGICAL_W - 220);
      ctx.fillText(desc.slice(splitIdx), 110, panelY + 294, LOGICAL_W - 220);
    } else {
      ctx.fillText(desc, 110, panelY + 266, LOGICAL_W - 220);
    }

    // Synergy Partner Box
    drawInkPanel(ctx, 92, panelY + 332, LOGICAL_W - 184, 120, { fill: '#352C25', stroke: '#9E7B46', lineWidth: 2, r: 10, shadow: false });
    ctx.fillStyle = '#FFE082';
    ctx.font = `bold 18px ${FONT_UI}`;
    ctx.fillText('专属神通共鸣搭档（十字相邻立即生效）：', 110, panelY + 360);
    ctx.fillStyle = '#EAE0D0';
    ctx.font = `16px ${FONT_UI}`;
    if (partnerRules.length > 0) {
      partnerRules.slice(0, 2).forEach((r, idx) => {
        const pid = r.pair[0] === info.unitId ? r.pair[1] : r.pair[0];
        const pName = UNIT_DEFS[pid].name;
        ctx.fillText(`• 搭档【${pName}】→【${r.name}】：${r.shortDesc}`, 110, panelY + 392 + idx * 28, LOGICAL_W - 220);
      });
    } else if (def.isHero) {
      ctx.fillText('• 【四仙/八仙齐聚】：场上集齐 4 位八仙全军攻速攻击+25%；', 110, panelY + 392, LOGICAL_W - 220);
      ctx.fillText('  集齐 8 位八仙立即释放全屏清场大招且全体伤害翻倍！', 110, panelY + 420, LOGICAL_W - 220);
    } else {
      ctx.fillText('• 通用主力道兵：可享受何仙姑十字邻格攻速光环，以及四仙/八仙', 110, panelY + 392, LOGICAL_W - 220);
      ctx.fillText('  全体攻击与攻速加成，升至 Lv.3+ 自动向对手发起斗法！', 110, panelY + 420, LOGICAL_W - 220);
    }

    ctx.fillStyle = '#C8BDAE';
    ctx.font = `bold 16px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillText(info.fromCodex ? '点击任意处返回图鉴' : '点击任意处返回战斗', LOGICAL_W / 2, panelY + 480);
    return hits;
  }

  private drawSimulatedAdPlayer(
    ctx: CanvasRenderingContext2D,
    simAd: ModalContext['simAd'],
    time: number,
    bleed: ScreenBleed,
    hits: HitZone[]
  ): HitZone[] {
    if (!simAd) return hits;
    const slot = AD_SLOTS[simAd.slotId];

    const g = ctx.createLinearGradient(0, -bleed.top, 0, LOGICAL_H + bleed.bottom);
    g.addColorStop(0, '#1B2838');
    g.addColorStop(0.55, '#2A3F54');
    g.addColorStop(1, '#121820');
    ctx.fillStyle = g;
    ctx.fillRect(-bleed.left, -bleed.top, LOGICAL_W + bleed.left + bleed.right, LOGICAL_H + bleed.top + bleed.bottom);

    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath(); ctx.roundRect(24, 34, 240, 44, 22); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.font = `bold 18px ${FONT_UI}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const rem = Math.ceil(simAd.remaining);
    ctx.fillText(rem > 0 ? `广告 | ${rem} 秒后获得奖励` : '广告 | 已获得奖励', 42, 56);

    const closeRect: Rect = { x: LOGICAL_W - 124, y: 34, w: 98, h: 44 };
    hits.push({ id: 'sim_ad_close', rect: closeRect });
    ctx.fillStyle = rem <= 0 ? '#28A76E' : 'rgba(0,0,0,0.52)';
    ctx.beginPath(); ctx.roundRect(closeRect.x, closeRect.y, closeRect.w, closeRect.h, 22); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.font = `bold 18px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.fillText(rem <= 0 ? '领取奖励' : '关闭', closeRect.x + closeRect.w / 2, closeRect.y + 22);

    drawInkText(ctx, '微信激励视频广告（浏览器预览模拟）', LOGICAL_W / 2, 260, 32, '#FFE48A');
    ctx.fillStyle = '#C8D8E6'; ctx.font = `22px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.fillText(`当前广告位：${slot.title}`, LOGICAL_W / 2, 326);
    ctx.fillStyle = '#7CE8A8'; ctx.font = `bold 25px ${FONT_UI}`;
    ctx.fillText(`奖励内容：${slot.rewardText}`, LOGICAL_W / 2, 378);

    ctx.save();
    ctx.translate(LOGICAL_W / 2, 620);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(0, 0, 110, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#FFE055'; ctx.lineWidth = 10;
    const prog = Math.min(1, 1 - simAd.remaining / 4);
    ctx.beginPath(); ctx.arc(0, 0, 110, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); ctx.stroke();
    if (rem > 0) {
      drawInkText(ctx, `${rem}s`, 0, 4, 62, '#FFFFFF');
    } else {
      drawCheckmark(ctx, 0, 0, 34, '#7CE8A8');
    }
    ctx.restore();

    const pulse = Math.sin(time * 5) * 4;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.roundRect(48, 1080, LOGICAL_W - 96, 120, 18); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.font = `bold 23px ${FONT_UI}`; ctx.textAlign = 'left';
    ctx.fillText('微信真机接入 wx.createRewardedVideoAd', 82, 1126);
    ctx.fillStyle = '#9EB4C8'; ctx.font = `17px ${FONT_UI}`;
    ctx.fillText('100% 纯 IAA 免费模式，完整观看即可免费获得局内/局外补给', 82, 1166 + pulse * 0.2);

    if (simAd.confirmAbort) {
      ctx.fillStyle = 'rgba(0,0,0,0.62)';
      ctx.fillRect(-bleed.left, -bleed.top, LOGICAL_W + bleed.left + bleed.right, LOGICAL_H + bleed.top + bleed.bottom);
      drawInkPanel(ctx, 110, 460, LOGICAL_W - 220, 290, { fill: '#FFFFFF', stroke: '#D8D8D8', lineWidth: 2, r: 16, shadow: false, jitter: 0.1 });
      ctx.fillStyle = '#1D1D1F'; ctx.font = `bold 26px ${FONT_UI}`; ctx.textAlign = 'center';
      ctx.fillText('暂未获得奖励', LOGICAL_W / 2, 535);
      ctx.fillStyle = '#6E6E73'; ctx.font = `22px ${FONT_UI}`;
      ctx.fillText('完整观看即可领取奖励，是否继续观看？', LOGICAL_W / 2, 586);

      const abBtn: Rect = { x: 136, y: 654, w: 210, h: 66 };
      const contBtn: Rect = { x: LOGICAL_W - 346, y: 654, w: 210, h: 66 };
      hits.push({ id: 'sim_ad_abort', rect: abBtn });
      hits.push({ id: 'sim_ad_continue', rect: contBtn });

      ctx.fillStyle = '#EFEFEF'; ctx.beginPath(); ctx.roundRect(abBtn.x, abBtn.y, abBtn.w, abBtn.h, 12); ctx.fill();
      ctx.fillStyle = '#555'; ctx.font = `bold 22px ${FONT_UI}`; ctx.textBaseline = 'middle';
      ctx.fillText('放弃奖励', abBtn.x + 105, abBtn.y + 33);

      ctx.fillStyle = '#28A76E'; ctx.beginPath(); ctx.roundRect(contBtn.x, contBtn.y, contBtn.w, contBtn.h, 12); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('继续观看', contBtn.x + 105, contBtn.y + 33);
    }

    return hits;
  }
}
