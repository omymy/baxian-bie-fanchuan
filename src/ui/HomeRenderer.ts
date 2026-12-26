import { COMPLIANCE_FLAGS } from '../config/compliance';
import { MAP_DEFS } from '../config/maps';
import { ARTIFACT_DEFS, RANK_DEFS } from '../config/monetization';
import { IMMORTAL_UNIT_IDS } from '../config/units';
import type { MatchResult } from '../core/GameEngine';
import type { SaveManager } from '../core/SaveManager';
import type { MapId } from '../core/types';
import {
  ADFREE_TAB_RECT,
  drawAdFreeTab,
  drawBoat,
  drawCrossedSwordsVS,
  drawInkClouds,
  drawInkPanel,
  drawInkText,
  drawPaperFullBleed,
  drawPlayTriangle,
  drawStar,
  drawWeChatCapsule,
  FONT_UI,
  LOGICAL_H,
  LOGICAL_W,
  type Rect,
  type ScreenBleed,
  ZERO_BLEED
} from '../render/InkArt';

export interface HitZone {
  id: string;
  rect: Rect;
  payload?: unknown;
}

export class HomeRenderer {
  renderHome(
    ctx: CanvasRenderingContext2D,
    save: SaveManager,
    selectedMap: MapId,
    time: number,
    isWebPreview: boolean,
    bleed: ScreenBleed = ZERO_BLEED
  ): HitZone[] {
    const hits: HitZone[] = [];
    const data = save.data;
    const rankDef = save.getRankDef();

    // Responsive vertical flex shifts for tall 19.5:9 / 20:9 screens (0 on standard 16:9)
    const topShift = -Math.min(bleed.top * 0.52, 86);
    const titleShift = -Math.min(bleed.top * 0.26, 44);
    const islandShift = -Math.min(bleed.top * 0.04, 8);
    const mapPillShift = Math.min(bleed.bottom * 0.16, 26);
    const playBtnShift = Math.min(bleed.bottom * 0.36, 58);
    const navShift = Math.min(bleed.bottom * 0.64, 102);

    drawPaperFullBleed(ctx, bleed);

    // Distant misty Penglai mountains (extended horizontally for full bleed)
    ctx.save();
    const xL = -bleed.left;
    const xR = LOGICAL_W + bleed.right;
    ctx.fillStyle = 'rgba(130, 158, 148, 0.22)';
    ctx.beginPath();
    ctx.moveTo(xL, 620 + islandShift);
    ctx.quadraticCurveTo(110, 390 + islandShift, 240, 520 + islandShift);
    ctx.quadraticCurveTo(395, 310 + islandShift, 540, 480 + islandShift);
    ctx.quadraticCurveTo(645, 385 + islandShift, xR, 510 + islandShift);
    ctx.lineTo(xR, 835 + mapPillShift);
    ctx.lineTo(xL, 835 + mapPillShift);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(92, 128, 120, 0.18)';
    ctx.beginPath();
    ctx.moveTo(xL, 740 + islandShift);
    ctx.quadraticCurveTo(175, 535 + islandShift, 340, 635 + islandShift);
    ctx.quadraticCurveTo(525, 495 + islandShift, xR, 650 + islandShift);
    ctx.lineTo(xR, 850 + mapPillShift);
    ctx.lineTo(xL, 850 + mapPillShift);
    ctx.closePath();
    ctx.fill();

    // Animated flying ink cranes
    ctx.strokeStyle = 'rgba(72, 62, 50, 0.42)';
    ctx.lineWidth = 2.2;
    [[135, 445], [168, 425], [565, 455]].forEach(([gx, gy], idx) => {
      const fx = ((gx + time * 10 + idx * 40) % (LOGICAL_W + 60)) - 30;
      const flap = Math.sin(time * 5 + idx) * 4;
      ctx.beginPath();
      ctx.moveTo(fx - 12, gy + titleShift * 0.5 + flap);
      ctx.quadraticCurveTo(fx - 4, gy + titleShift * 0.5 - 8, fx, gy + titleShift * 0.5);
      ctx.quadraticCurveTo(fx + 4, gy + titleShift * 0.5 - 8, fx + 12, gy + titleShift * 0.5 + flap);
      ctx.stroke();
    });

    drawInkClouds(ctx, 0.7, bleed);
    ctx.restore();

    // Top-left Avatar
    drawInkPanel(ctx, 26, 34 + topShift, 68, 68, { fill: '#D9C7A7', lineWidth: 3.5, r: 12, seed: 11 });
    ctx.save();
    ctx.translate(60, 68 + topShift);
    ctx.fillStyle = '#F7DFC4'; ctx.beginPath(); ctx.arc(0, -2, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#231C16'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#2B2520'; ctx.beginPath(); ctx.arc(0, -18, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#E5B942'; ctx.fillRect(-5, -26, 10, 5);
    ctx.fillStyle = '#231C16'; ctx.fillRect(-7, -5, 4, 4); ctx.fillRect(3, -5, 4, 4);
    ctx.fillStyle = '#F7F5EE'; ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(0, 22); ctx.lineTo(10, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    // Merit Coins counter
    ctx.save();
    ctx.fillStyle = 'rgba(32, 24, 18, 0.78)';
    ctx.beginPath(); ctx.roundRect(126, 44 + topShift, 184, 46, 23); ctx.fill();
    ctx.strokeStyle = '#231C16'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#F5C431';
    ctx.beginPath(); ctx.arc(138, 67 + topShift, 24, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3.2; ctx.strokeStyle = '#231C16'; ctx.stroke();
    drawInkText(ctx, '仙', 138, 68 + topShift, 26, '#7A4608');
    ctx.fillStyle = '#FFE48A';
    ctx.font = `bold 24px ${FONT_UI}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(data.meritCoins.toLocaleString(), 230, 68 + topShift);
    ctx.restore();

    // Settings gear
    const gearRect: Rect = { x: 30, y: 118 + topShift, w: 60, h: 60 };
    hits.push({ id: 'open_settings', rect: gearRect });
    ctx.save();
    ctx.translate(60, 148 + topShift);
    ctx.fillStyle = '#7E888C'; ctx.strokeStyle = '#231C16'; ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      ctx.save(); ctx.rotate((i * Math.PI) / 4);
      ctx.fillRect(-6, -26, 12, 11); ctx.strokeRect(-6, -26, 12, 11);
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#EFE5CE'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    // Stamina bar (clickable across full bar & + button)
    const stamRect: Rect = { x: 118, y: 114 + topShift, w: 224, h: 64 };
    hits.push({ id: 'open_stamina', rect: stamRect });
    ctx.save();
    ctx.fillStyle = 'rgba(30, 23, 17, 0.8)';
    ctx.beginPath(); ctx.roundRect(128, 122 + topShift, 198, 46, 23); ctx.fill();
    ctx.strokeStyle = '#231C16'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#FFE03B'; ctx.strokeStyle = '#231C16'; ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(146, 118 + topShift); ctx.lineTo(126, 148 + topShift); ctx.lineTo(140, 148 + topShift);
    ctx.lineTo(132, 172 + topShift); ctx.lineTo(158, 140 + topShift); ctx.lineTo(144, 140 + topShift); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFF5CC';
    ctx.font = `bold 24px ${FONT_UI}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${data.stamina}/${data.maxStamina}`, 222, 146 + topShift);
    ctx.fillStyle = '#53B85A'; ctx.beginPath(); ctx.arc(308, 145 + topShift, 19, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#231C16'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#FFFFFF'; ctx.font = `bold 28px ${FONT_UI}`; ctx.fillText('+', 308, 146 + topShift);
    ctx.restore();

    // Notice stamp ("公告")
    const noticeRect: Rect = { x: 26, y: 204 + topShift * 0.72, w: 68, h: 52 };
    hits.push({ id: 'open_notice', rect: noticeRect });
    drawInkPanel(ctx, noticeRect.x, noticeRect.y, noticeRect.w, noticeRect.h, { fill: '#E8DCB8', lineWidth: 3.2, r: 8, seed: 22 });
    ctx.fillStyle = '#231C16'; ctx.font = `bold 21px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('公告', 60, noticeRect.y + 27);

    // Prominent Probability Disclosure stamp ("概率") right under Notice
    const probRect: Rect = { x: 26, y: 270 + topShift * 0.72, w: 68, h: 52 };
    hits.push({ id: 'open_probability', rect: probRect });
    drawInkPanel(ctx, probRect.x, probRect.y, probRect.w, probRect.h, { fill: '#F7E7B8', stroke: '#8E4B16', lineWidth: 3.2, r: 8, seed: 23 });
    ctx.fillStyle = '#7A2E0D'; ctx.font = `bold 20px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('概率', 60, probRect.y + 27);

    // Only show simulated capsule in web preview; real WeChat draws native capsule
    if (isWebPreview) {
      drawWeChatCapsule(ctx, 40);
    }

    // Main Title + East Sea Seal
    ctx.save();
    ctx.strokeStyle = 'rgba(155, 138, 110, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(60, 326 + titleShift); ctx.quadraticCurveTo(180, 304 + titleShift, 360, 326 + titleShift); ctx.quadraticCurveTo(540, 348 + titleShift, 660, 320 + titleShift);
    ctx.stroke();
    ctx.restore();

    drawInkPanel(ctx, 616, 214 + titleShift, 42, 74, { fill: '#B82E24', stroke: '#6E1812', lineWidth: 2, r: 6, shadow: false, seed: 30 });
    drawInkText(ctx, '东', 637, 234 + titleShift, 22, '#F7ECD8');
    drawInkText(ctx, '海', 637, 266 + titleShift, 22, '#F7ECD8');

    drawInkText(ctx, '八仙别翻船', LOGICAL_W / 2 - 12, 268 + titleShift, 92, '#8E251B', {
      strokeColor: '#FBF5E6',
      strokeWidth: 10
    });

    // Rank & Stars
    const rankSubtitle = data.rankIndex >= RANK_DEFS.length - 1
      ? `${rankDef.name} · ${data.stars}星`
      : `${rankDef.name} · ${data.stars}/${rankDef.maxStars}星`;
    drawInkText(ctx, rankSubtitle, LOGICAL_W / 2, 352 + titleShift * 0.85, 34, '#362D24', { strokeColor: '#FAF4E4', strokeWidth: 6 });
    const displayStars = Math.min(5, rankDef.maxStars);
    const starSpacing = 74;
    const starStartX = LOGICAL_W / 2 - ((displayStars - 1) * starSpacing) / 2;
    for (let i = 0; i < displayStars; i++) {
      const lit = data.rankIndex >= RANK_DEFS.length - 1 ? true : i < data.stars;
      drawStar(ctx, starStartX + i * starSpacing, 408 + titleShift * 0.85, 29, lit);
    }

    // Next-Rank Unlock Goal Pill (clear short-term motivation!)
    const nextRank = RANK_DEFS[data.rankIndex + 1];
    const starsNeeded = Math.max(1, rankDef.maxStars - data.stars);
    const goalText = nextRank
      ? `再赢 ${starsNeeded} 星升【${nextRank.name}】：${nextRank.unlockNote}`
      : '已登顶【大罗金仙】· 冲击东海好友榜最高波次！';
    const goalW = Math.min(520, Math.max(320, goalText.length * 16 + 40));
    const goalY = 442 + titleShift * 0.80;
    const goalRect: Rect = { x: (LOGICAL_W - goalW) / 2, y: goalY, w: goalW, h: 30 };
    hits.push({ id: 'open_codex', rect: goalRect });
    drawInkPanel(ctx, goalRect.x, goalRect.y, goalRect.w, goalRect.h, {
      fill: 'rgba(248, 238, 214, 0.90)',
      stroke: '#8E6B3E',
      lineWidth: 2,
      r: 15,
      shadow: false,
      seed: 39,
      jitter: 0.25
    });
    ctx.fillStyle = '#6B3410';
    ctx.font = `bold 14.5px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(goalText, LOGICAL_W / 2, goalY + 15.5, goalW - 24);

    // Centerpiece: Perspective Floating Sea Grid + Swaying Boat + Flying Sword + Gourd
    ctx.save();
    ctx.translate(LOGICAL_W / 2, 622 + islandShift);
    const wavePulse = 1 + Math.sin(time * 2.2) * 0.025;
    ctx.fillStyle = 'rgba(104, 158, 148, 0.48)';
    ctx.beginPath(); ctx.ellipse(0, 38, 272 * wavePulse, 108 * wavePulse, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.ellipse(0, 46, 232 * wavePulse, 84 * wavePulse, 0, 0, Math.PI * 2); ctx.stroke();

    ctx.fillStyle = '#F7F1E3'; ctx.strokeStyle = '#3A3128'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-162, -46); ctx.lineTo(162, -46); ctx.lineTo(216, 66); ctx.lineTo(-216, 66);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.strokeStyle = 'rgba(72, 60, 48, 0.55)'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-188, 10); ctx.lineTo(188, 10);
    ctx.moveTo(-54, -46); ctx.lineTo(-72, 66);
    ctx.moveTo(54, -46); ctx.lineTo(72, 66);
    ctx.stroke();

    ctx.fillStyle = '#D9C58D'; ctx.strokeStyle = '#2B2218'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-54, -46); ctx.lineTo(54, -46); ctx.lineTo(64, 10); ctx.lineTo(-64, 10);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    drawBoat(ctx, 2, -52, 3, 3, time, { scale: 1.54 });

    // Sword left
    ctx.save(); ctx.translate(-92, 34); ctx.rotate(-0.22 + Math.sin(time * 2) * 0.03);
    ctx.fillStyle = '#EAF3F7'; ctx.strokeStyle = '#1E1A16'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(0, -104); ctx.lineTo(11, -80); ctx.lineTo(8, 34); ctx.lineTo(-8, 34); ctx.lineTo(-11, -80); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#E5B43B'; ctx.fillRect(-19, 31, 38, 9); ctx.strokeRect(-19, 31, 38, 9);
    ctx.fillStyle = '#C9302C'; ctx.beginPath(); ctx.moveTo(13, 40); ctx.quadraticCurveTo(30, 58, 20, 80); ctx.lineTo(9, 70); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    // Gourd right
    ctx.save(); ctx.translate(104, 46); ctx.rotate(0.18 - Math.sin(time * 2.2) * 0.03);
    ctx.fillStyle = '#D88D2B'; ctx.strokeStyle = '#231A12'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(0, 15, 25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -17, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#C92F26'; ctx.fillRect(-14, -5, 28, 7); ctx.strokeRect(-14, -5, 28, 7);
    ctx.fillStyle = '#6E421B'; ctx.fillRect(-5, -39, 10, 9); ctx.strokeRect(-5, -39, 10, 9);
    ctx.restore();

    drawInkText(ctx, '八 仙 过 海 · 各 显 神 通', 0, 134, 28, '#6B4E2E', { strokeColor: '#F7F1E1', strokeWidth: 5 });
    ctx.restore();

    // Map / Challenge Pill Selector (pure CJK + crisp vector dropdown chevron)
    const mapPill: Rect = { x: 170, y: 766 + mapPillShift, w: 380, h: 48 };
    hits.push({ id: 'open_maps', rect: mapPill });
    drawInkPanel(ctx, mapPill.x, mapPill.y, mapPill.w, mapPill.h, {
      fill: '#EFE4C8',
      stroke: '#5C4A34',
      lineWidth: 2.8,
      r: 24,
      shadow: false,
      seed: 44
    });
    ctx.fillStyle = '#3B2D1F';
    ctx.font = `bold 19px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`当前海域：${MAP_DEFS[selectedMap].name}`, LOGICAL_W / 2 - 10, mapPill.y + 24);
    ctx.fillStyle = '#5C4A34';
    ctx.beginPath();
    ctx.moveTo(mapPill.x + mapPill.w - 38, mapPill.y + 20);
    ctx.lineTo(mapPill.x + mapPill.w - 24, mapPill.y + 20);
    ctx.lineTo(mapPill.x + mapPill.w - 31, mapPill.y + 29);
    ctx.closePath();
    ctx.fill();

    // 1.0.0 Compliance: Official Changwan Card UI disabled by default
    if (COMPLIANCE_FLAGS.ENABLE_CHANGWAN_UI) {
      drawAdFreeTab(ctx, false, ADFREE_TAB_RECT.y);
    }

    // MAIN START BUTTON ("开始渡海")
    const playBtn: Rect = { x: 158, y: 852 + playBtnShift, w: 378, h: 112 };
    hits.push({ id: 'start_ranked', rect: playBtn });
    drawInkPanel(ctx, playBtn.x, playBtn.y, playBtn.w, playBtn.h, {
      fill: '#B6463B',
      stroke: '#241B16',
      lineWidth: 5,
      r: 14,
      seed: 55
    });
    ctx.strokeStyle = 'rgba(255, 220, 175, 0.45)'; ctx.lineWidth = 2.4;
    ctx.strokeRect(playBtn.x + 10, playBtn.y + 10, playBtn.w - 20, playBtn.h - 20);
    drawInkText(ctx, '开始渡海', playBtn.x + playBtn.w / 2 - 22, playBtn.y + playBtn.h / 2 + 2, 48, '#FFF7E8', {
      strokeColor: '#36120D',
      strokeWidth: 6
    });
    ctx.save();
    ctx.translate(playBtn.x + playBtn.w - 60, playBtn.y + playBtn.h / 2);
    ctx.fillStyle = '#FFE03B'; ctx.strokeStyle = '#231C16'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(4, -22); ctx.lineTo(-14, 2); ctx.lineTo(-1, 2);
    ctx.lineTo(-8, 24); ctx.lineTo(16, -4); ctx.lineTo(3, -4); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // Right Branch: 同舟共济 (AI Co-op & Neutral Share Entry)
    const coopY = 858 + playBtnShift;
    const coopRect: Rect = { x: 584, y: coopY - 4, w: 96, h: 118 };
    hits.push({ id: 'open_coop', rect: coopRect });
    ctx.save();
    ctx.strokeStyle = '#3C281E'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(LOGICAL_W + bleed.right, coopY - 36); ctx.quadraticCurveTo(645, coopY - 40, 594, coopY - 14); ctx.stroke();
    [[620, coopY - 34], [662, coopY - 42], [690, coopY - 24]].forEach(([bx, by]) => {
      ctx.fillStyle = '#F28AA8'; ctx.strokeStyle = '#2B1D17'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFE58A'; ctx.beginPath(); ctx.arc(bx, by, 3.5, 0, Math.PI * 2); ctx.fill();
    });
    drawInkPanel(ctx, 588, coopY, 92, 114, { fill: '#E89EB0', stroke: '#231C16', lineWidth: 4, r: 10, seed: 61 });
    drawInkText(ctx, '同舟', 634, coopY + 34, 30, '#2B1519', { strokeColor: '#FFF0F4', strokeWidth: 3 });
    drawInkText(ctx, '共济', 634, coopY + 80, 30, '#2B1519', { strokeColor: '#FFF0F4', strokeWidth: 3 });
    ctx.restore();

    // Bottom Navigation: 好友榜 | 八仙图鉴 | 渡劫闯关 | 法宝阁
    const lbRect: Rect = { x: 34, y: 1034 + navShift, w: 122, h: 112 };
    hits.push({ id: 'open_leaderboard', rect: lbRect });
    ctx.save();
    ctx.translate(lbRect.x + lbRect.w / 2, lbRect.y + lbRect.h / 2);
    drawInkPanel(ctx, -56, -54, 112, 108, { fill: '#D9CDB8', lineWidth: 4, r: 12, seed: 71 });
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#231C16';
    ctx.fillStyle = '#E5B23E'; ctx.fillRect(-15, -8, 30, 44); ctx.strokeRect(-15, -8, 30, 44);
    ctx.fillStyle = '#B8B8C0'; ctx.fillRect(-43, 10, 28, 26); ctx.strokeRect(-43, 10, 28, 26);
    ctx.fillStyle = '#C98A55'; ctx.fillRect(15, 16, 28, 20); ctx.strokeRect(15, 16, 28, 20);
    ctx.fillStyle = '#231C16'; ctx.font = `bold 20px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.fillText('好友榜', 0, -28);
    ctx.fillText('1', 0, 20); ctx.fillText('2', -29, 29); ctx.fillText('3', 29, 32);
    ctx.restore();

    const codexRect: Rect = { x: 204, y: 1042 + navShift, w: 132, h: 98 };
    hits.push({ id: 'open_codex', rect: codexRect });
    drawInkPanel(ctx, codexRect.x, codexRect.y, codexRect.w, codexRect.h, { fill: '#EBD9B5', lineWidth: 4, r: 12, seed: 75 });
    drawInkText(ctx, '仙', codexRect.x + codexRect.w / 2, codexRect.y + 38, 44, '#9B2D1F');
    ctx.fillStyle = '#231C16'; ctx.font = `bold 19px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.fillText('八仙图鉴', codexRect.x + codexRect.w / 2, codexRect.y + 78);

    const chalRect: Rect = { x: 382, y: 1042 + navShift, w: 132, h: 98 };
    hits.push({ id: 'open_maps', rect: chalRect });
    drawInkPanel(ctx, chalRect.x, chalRect.y, chalRect.w, chalRect.h, { fill: '#D5E5DC', lineWidth: 4, r: 12, seed: 76 });
    drawInkText(ctx, '劫', chalRect.x + chalRect.w / 2, chalRect.y + 38, 44, '#1F5C4E');
    ctx.fillStyle = '#1E3830'; ctx.font = `bold 19px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.fillText('渡劫闯关', chalRect.x + chalRect.w / 2, chalRect.y + 78);

    const artRect: Rect = { x: 558, y: 1034 + navShift, w: 128, h: 126 };
    hits.push({ id: 'open_artifacts', rect: artRect });
    ctx.save();
    ctx.translate(622, 1094 + navShift);
    ctx.fillStyle = '#C97B35'; ctx.strokeStyle = '#231C16'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(-46, -34, 92, 76, 20); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9E5A1E';
    ctx.beginPath(); ctx.roundRect(-50, -44, 100, 32, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#F7C93B'; ctx.beginPath(); ctx.arc(0, -10, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    drawInkText(ctx, '法宝阁', 0, 62, 25, '#FFF5E0', { strokeColor: '#231C16', strokeWidth: 5 });
    const canUpgradeAnyArtifact = data.artifactsUnlocked && IMMORTAL_UNIT_IDS.some((id) => {
      const art = ARTIFACT_DEFS[id];
      const lv = data.artifacts[id] ?? 0;
      const cost = Math.round(art.baseCost * (1 + lv * 0.65));
      return lv < art.maxLevel && data.meritCoins >= cost;
    });

    if (!data.artifactsUnlocked) {
      ctx.fillStyle = '#D93B2B';
      ctx.beginPath(); ctx.roundRect(-62, -72, 124, 26, 13); ctx.fill();
      ctx.strokeStyle = '#FFF5E0'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; ctx.font = `bold 14px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`第3天解锁(${data.loginDays}/3)`, 0, -59);
    } else {
      ctx.fillStyle = canUpgradeAnyArtifact ? '#D9381E' : '#28A76E';
      ctx.beginPath(); ctx.roundRect(-48, -72, 96, 26, 13); ctx.fill();
      ctx.strokeStyle = '#FFF5E0'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; ctx.font = `bold 14px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(canUpgradeAnyArtifact ? '可升级!' : '法宝阁', 0, -59);
      if (canUpgradeAnyArtifact) {
        const dotR = 8 + Math.sin(time * 7) * 1.4;
        ctx.fillStyle = '#FF2E24';
        ctx.beginPath(); ctx.arc(46, -42, dotR, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.4; ctx.stroke();
      }
    }
    ctx.restore();

    // Subtle compliant health notice anchored safely near physical bottom
    ctx.fillStyle = 'rgba(245, 238, 222, 0.78)';
    ctx.font = `13px ${FONT_UI}`;
    ctx.textAlign = 'center';
    const noticeY = LOGICAL_H + bleed.bottom - 34;
    ctx.fillText('抵制不良游戏，拒绝盗版游戏 · 适度游戏益脑，沉迷游戏伤身 · 纯免费休闲塔防', LOGICAL_W / 2, noticeY);

    return hits;
  }

  renderMatching(
    ctx: CanvasRenderingContext2D,
    save: SaveManager,
    opponentName: string,
    opponentWinRate: string,
    progress: number,
    trialAllActive: boolean,
    bleed: ScreenBleed = ZERO_BLEED
  ): HitZone[] {
    const hits: HitZone[] = [];
    const x0 = -bleed.left;
    const fullW = LOGICAL_W + bleed.left + bleed.right;
    const topShift = -Math.min(bleed.top * 0.35, 56);
    const upperShift = -Math.min(bleed.top * 0.18, 28);
    const lowerShift = Math.min(bleed.bottom * 0.22, 36);
    const botShift = Math.min(bleed.bottom * 0.42, 68);

    // Seamless full-bleed split backdrop (ZERO top/bottom black bars!)
    ctx.fillStyle = '#B7C7DF';
    ctx.fillRect(x0, -bleed.top, fullW, LOGICAL_H / 2 + bleed.top);
    ctx.fillStyle = '#D8B0B5';
    ctx.fillRect(x0, LOGICAL_H / 2, fullW, LOGICAL_H / 2 + bleed.bottom);

    drawInkText(ctx, progress >= 0.45 ? 'AI 仙师已就位！' : '正在匹配 AI 仙师...', LOGICAL_W / 2, 128 + topShift, 52, '#9E241B', {
      strokeColor: '#FFF7E5',
      strokeWidth: 8
    });

    // Opponent Banner — explicitly marked [AI]
    drawInkPanel(ctx, 74, 294 + upperShift, LOGICAL_W - 148, 150, { fill: '#4E7AA8', stroke: '#1E1A16', lineWidth: 5, r: 16, seed: 201 });
    drawInkPanel(ctx, LOGICAL_W / 2 - 58, 274 + upperShift, 116, 34, { fill: '#231C16', stroke: '#FFE066', lineWidth: 2.5, r: 17, shadow: false });
    ctx.fillStyle = '#FFE48A'; ctx.font = `bold 16px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('[AI 对手]', LOGICAL_W / 2, 291 + upperShift);

    drawInkText(ctx, opponentName, LOGICAL_W / 2, 350 + upperShift, 32, '#FFF8E8', { strokeColor: '#1E2C3A', strokeWidth: 5 });
    ctx.fillStyle = '#FFE48A'; ctx.font = `bold 22px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.fillText(`AI 演练难度：${save.getRankDef().name}   ·   参考胜率 ${opponentWinRate}`, LOGICAL_W / 2, 404 + upperShift);

    // Pure Canvas 2D vector Crossed Swords + VS emblem (ZERO emoji tofu!)
    drawCrossedSwordsVS(ctx, LOGICAL_W / 2, LOGICAL_H / 2);

    // Player Banner (Bottom)
    drawInkPanel(ctx, 74, 760 + lowerShift, LOGICAL_W - 148, 136, { fill: '#B84A44', stroke: '#1E1A16', lineWidth: 5, r: 16, seed: 202 });
    drawInkText(ctx, save.data.nickname, LOGICAL_W / 2, 804 + lowerShift, 34, '#FFF8E8', { strokeColor: '#3A1512', strokeWidth: 5 });
    ctx.fillStyle = '#FFE48A'; ctx.font = `bold 22px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.fillText(`历史胜率：${save.getWinRateText()}   ·   ${save.getRankDef().name}`, LOGICAL_W / 2, 856 + lowerShift);

    // Optional Pre-match Rewarded Video Ad: Trial All 8 Immortals
    const trialRect: Rect = { x: 132, y: 966 + botShift, w: LOGICAL_W - 264, h: 74 };
    hits.push({ id: 'matching_trial_ad', rect: trialRect });
    drawInkPanel(ctx, trialRect.x, trialRect.y, trialRect.w, trialRect.h, {
      fill: trialAllActive ? '#48A868' : '#FFE478',
      stroke: '#231C16',
      lineWidth: 4,
      r: 37,
      seed: 209
    });
    if (!trialAllActive) {
      drawPlayTriangle(ctx, trialRect.x + 42, trialRect.y + 37, 9, '#7A2D0B');
    }
    ctx.fillStyle = trialAllActive ? '#FFFFFF' : '#7A2D0B';
    ctx.font = `bold 21px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      trialAllActive ? '已激活：本局随机招募池解锁全部八仙！' : '看激励视频：本局试用全部八仙',
      LOGICAL_W / 2 + (trialAllActive ? 0 : 10),
      trialRect.y + 37
    );

    ctx.fillStyle = '#362B24';
    ctx.font = `bold 20px ${FONT_UI}`;
    ctx.fillText('即将扬帆开战...', LOGICAL_W / 2, 1092 + botShift);

    return hits;
  }

  /** Seamless 0.52s curtain-open transition from Matching VS banners directly into live Battle! */
  renderMatchingCurtainOpen(
    ctx: CanvasRenderingContext2D,
    save: SaveManager,
    opponentName: string,
    opponentWinRate: string,
    t: number,
    bleed: ScreenBleed = ZERO_BLEED
  ): void {
    const ease = t * t * (3 - 2 * t);
    const x0 = -bleed.left;
    const fullW = LOGICAL_W + bleed.left + bleed.right;
    const upperShift = -Math.min(bleed.top * 0.18, 28);
    const lowerShift = Math.min(bleed.bottom * 0.22, 36);

    ctx.save();
    // Fading split backdrop revealing the live battlefield underneath
    ctx.globalAlpha = Math.max(0, (1 - ease) * 0.88);
    ctx.fillStyle = '#B7C7DF';
    ctx.fillRect(x0, -bleed.top, fullW, LOGICAL_H / 2 + bleed.top);
    ctx.fillStyle = '#D8B0B5';
    ctx.fillRect(x0, LOGICAL_H / 2, fullW, LOGICAL_H / 2 + bleed.bottom);
    ctx.restore();

    const slideDist = ease * (LOGICAL_W + 140);

    // Top Blue AI Banner slides LEFT off-screen
    ctx.save();
    ctx.translate(-slideDist, 0);
    drawInkPanel(ctx, 74, 294 + upperShift, LOGICAL_W - 148, 150, { fill: '#4E7AA8', stroke: '#1E1A16', lineWidth: 5, r: 16, seed: 201 });
    drawInkText(ctx, opponentName, LOGICAL_W / 2, 350 + upperShift, 32, '#FFF8E8', { strokeColor: '#1E2C3A', strokeWidth: 5 });
    ctx.fillStyle = '#FFE48A';
    ctx.font = `bold 22px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillText(`AI 演练难度：${save.getRankDef().name}   ·   参考胜率 ${opponentWinRate}`, LOGICAL_W / 2, 404 + upperShift);
    ctx.restore();

    // Bottom Red Player Banner slides RIGHT off-screen
    ctx.save();
    ctx.translate(slideDist, 0);
    drawInkPanel(ctx, 74, 760 + lowerShift, LOGICAL_W - 148, 136, { fill: '#B84A44', stroke: '#1E1A16', lineWidth: 5, r: 16, seed: 202 });
    drawInkText(ctx, save.data.nickname, LOGICAL_W / 2, 804 + lowerShift, 34, '#FFF8E8', { strokeColor: '#3A1512', strokeWidth: 5 });
    ctx.fillStyle = '#FFE48A';
    ctx.font = `bold 22px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillText(`历史胜率：${save.getWinRateText()}   ·   ${save.getRankDef().name}`, LOGICAL_W / 2, 856 + lowerShift);
    ctx.restore();

    // Center swords split apart & fade
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - ease * 1.35);
    ctx.translate(0, 0);
    drawCrossedSwordsVS(ctx, LOGICAL_W / 2, LOGICAL_H / 2);
    ctx.restore();
  }

  renderResult(
    ctx: CanvasRenderingContext2D,
    save: SaveManager,
    result: MatchResult,
    starDelta: number,
    lootDoubled: boolean,
    starShielded: boolean,
    time: number,
    bleed: ScreenBleed = ZERO_BLEED
  ): HitZone[] {
    const hits: HitZone[] = [];
    const topShift = -Math.min(bleed.top * 0.34, 54);
    const midShift = -Math.min(bleed.top * 0.08, 14);
    const botShift = Math.min(bleed.bottom * 0.44, 72);

    drawPaperFullBleed(ctx, bleed);
    ctx.fillStyle = result.won ? 'rgba(255, 240, 195, 0.45)' : 'rgba(130, 155, 168, 0.35)';
    ctx.fillRect(-bleed.left, -bleed.top, LOGICAL_W + bleed.left + bleed.right, LOGICAL_H + bleed.top + bleed.bottom);

    // Top Storm Cloud (Defeat) or Auspicious Golden Crest (Victory)
    const crestY = 114 + topShift;
    if (!result.won) {
      // Hand-drawn dark ink storm cloud header (like 0:39 in reference!)
      ctx.save();
      ctx.translate(LOGICAL_W / 2, crestY + 56);
      ctx.fillStyle = '#4B5A66';
      ctx.strokeStyle = '#1E2429';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(-115, 10, 42, Math.PI * 0.5, Math.PI * 1.65);
      ctx.arc(-48, -16, 52, Math.PI * 0.95, Math.PI * 1.95);
      ctx.arc(46, -18, 54, Math.PI * 1.05, Math.PI * 2.05);
      ctx.arc(118, 10, 42, Math.PI * 1.4, Math.PI * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      drawInkPanel(ctx, 160, crestY, LOGICAL_W - 320, 112, {
        fill: '#D94334',
        stroke: '#221B15',
        lineWidth: 5,
        r: 56,
        seed: 901
      });
    }
    drawInkText(ctx, result.won ? '渡海大胜！' : (result.surrendered ? '耻辱翻船' : '仙舟翻覆'), LOGICAL_W / 2, crestY + 58, 54, '#FFF7E0', {
      strokeColor: result.won ? '#2B1610' : '#1A2228',
      strokeWidth: 7
    });

    // Rank & Stars
    const rankDef = save.getRankDef();
    drawInkText(ctx, `${rankDef.name}  (${starDelta > 0 ? `+${starDelta}星` : starDelta < 0 ? `${starDelta}星` : starShielded ? '已保星' : '段位保护'})`, LOGICAL_W / 2, 278 + topShift * 0.75, 30, '#2E251D');
    const maxS = Math.min(5, rankDef.maxStars);
    const sx0 = LOGICAL_W / 2 - ((maxS - 1) * 66) / 2;
    for (let i = 0; i < maxS; i++) {
      drawStar(ctx, sx0 + i * 66, 336 + topShift * 0.75, 26, i < save.data.stars);
    }

    // Center Stage Mini-Diorama (Victory Golden Sea vs Defeat Wrecked Puddle + Smug Crab!)
    const stageY = 462 + midShift;
    if (!result.won) {
      ctx.save();
      ctx.translate(LOGICAL_W / 2, stageY);
      // Reef puddle & scattered dark pebbles
      ctx.fillStyle = 'rgba(125, 162, 175, 0.42)';
      ctx.beginPath();
      ctx.ellipse(-10, 22, 176, 54, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#687680';
      [[-135, 28, 12], [-90, 52, 9], [28, 58, 11], [126, 42, 10], [-115, -6, 8]].forEach(([px, py, pr]) => {
        ctx.beginPath();
        ctx.ellipse(px, py, pr, pr * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      // Fallen broken red boat pennant on the ground
      ctx.fillStyle = '#C93528';
      ctx.strokeStyle = '#231C16';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-98, 24);
      ctx.lineTo(-62, 16);
      ctx.lineTo(-70, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Capsized Immortal Boat
      drawBoat(ctx, LOGICAL_W / 2 - 18, stageY, 0, 3, time, { scale: 1.38 });

      // Smug bouncing Sea-Crab gloating beside the wrecked boat!
      const hop = Math.abs(Math.sin(time * 6.5)) * 10;
      ctx.save();
      ctx.translate(LOGICAL_W / 2 + 114, stageY + 18 - hop);
      ctx.fillStyle = 'rgba(30, 40, 46, 0.24)';
      ctx.beginPath();
      ctx.ellipse(0, 22 + hop, 24, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      drawInkText(ctx, '蟹', 0, 0, 54, '#1D1815', { strokeColor: '#FAF3E0', strokeWidth: 5 });
      drawInkPanel(ctx, -48, -60, 96, 32, { fill: '#FFFDF7', stroke: '#231C16', lineWidth: 2.2, r: 11, shadow: false, jitter: 0.3 });
      ctx.fillStyle = '#8E251B';
      ctx.font = `bold 16px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('翻船咯~', 0, -44);
      ctx.restore();
    } else {
      // Radiant auspicious golden aura behind victorious Immortal Boat
      ctx.save();
      ctx.translate(LOGICAL_W / 2, stageY);
      const g = ctx.createRadialGradient(0, 0, 12, 0, 0, 130);
      g.addColorStop(0, 'rgba(255, 225, 105, 0.65)');
      g.addColorStop(1, 'rgba(255, 225, 105, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 130, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawBoat(ctx, LOGICAL_W / 2, stageY, 3, 3, time, { scale: 1.48 });
    }

    // Summary Card
    const cardY = 566 + midShift * 0.4;
    drawInkPanel(ctx, 74, cardY, LOGICAL_W - 148, 302, { fill: '#F5ECDA', stroke: '#231C16', lineWidth: 4.5, r: 16, seed: 910 });
    ctx.fillStyle = '#2B221A';
    ctx.font = `bold 24px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.fillText(`坚持波次：第 ${result.waveReached} 波   ·   用时：${result.durationSec} 秒`, LOGICAL_W / 2, cardY + 50);

    const shownMerit = lootDoubled ? result.meritEarned * 2 : result.meritEarned;
    drawInkText(ctx, `获得功德币：+${shownMerit}`, LOGICAL_W / 2, cardY + 106, 34, '#9E5A12', { strokeColor: '#FFFDF5', strokeWidth: 4 });

    ctx.fillStyle = '#4A3E31';
    ctx.font = `bold 20px ${FONT_UI}`;
    const lootSummary = result.collectedLoot.length > 0
      ? `战利品：${result.collectedLoot.map(l => l.name).slice(0, 3).join('、')}`
      : (result.won ? '东海平定，无额外宝箱掉落' : '胜者通吃，本局未带出战利品');
    ctx.fillText(lootSummary, LOGICAL_W / 2, cardY + 162);

    if (result.dragonKingSlain) {
      drawInkText(ctx, '【斩杀东海龙王 · 隐藏成就已达成】', LOGICAL_W / 2, cardY + 208, 23, '#C92A2A');
    }

    // Rewarded Video Action inside result (or tactical tip when no ad button is needed)
    const showDoubleAd = result.won && result.meritEarned > 0 && !lootDoubled;
    const showShieldAd = !result.won && starDelta < 0 && !starShielded;
    if (showDoubleAd) {
      const adBtn: Rect = { x: 148, y: cardY + 228, w: LOGICAL_W - 296, h: 58 };
      hits.push({ id: 'result_double_loot_ad', rect: adBtn });
      drawInkPanel(ctx, adBtn.x, adBtn.y, adBtn.w, adBtn.h, { fill: '#FFE26A', stroke: '#C96D0E', lineWidth: 3.5, r: 29, seed: 920 });
      drawPlayTriangle(ctx, adBtn.x + 34, adBtn.y + 29, 8, '#7A2D0B');
      ctx.fillStyle = '#7A2D0B'; ctx.font = `bold 20px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`看激励视频：功德币双倍 (+${result.meritEarned})`, LOGICAL_W / 2 + 10, adBtn.y + 29);
    } else if (showShieldAd) {
      const adBtn: Rect = { x: 148, y: cardY + 228, w: LOGICAL_W - 296, h: 58 };
      hits.push({ id: 'result_star_shield_ad', rect: adBtn });
      drawInkPanel(ctx, adBtn.x, adBtn.y, adBtn.w, adBtn.h, { fill: '#FFE26A', stroke: '#C96D0E', lineWidth: 3.5, r: 29, seed: 921 });
      drawPlayTriangle(ctx, adBtn.x + 34, adBtn.y + 29, 8, '#7A2D0B');
      ctx.fillStyle = '#7A2D0B'; ctx.font = `bold 20px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('看激励视频：使用保星符返还段位星', LOGICAL_W / 2 + 10, adBtn.y + 29);
    } else {
      drawInkPanel(ctx, 114, cardY + 228, LOGICAL_W - 228, 48, { fill: '#EAE0C6', stroke: '#B09D78', lineWidth: 2, r: 12, shadow: false });
      ctx.fillStyle = '#6B4E2E'; ctx.font = `bold 16px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('渡海锦囊：拖拽相邻八仙触发【神通共鸣】，战力倍增！', LOGICAL_W / 2, cardY + 252);
    }

    // Bottom buttons: 返回大厅 | 再来一局
    const homeBtn: Rect = { x: 84, y: 922 + botShift, w: 254, h: 88 };
    const againBtn: Rect = { x: LOGICAL_W - 338, y: 922 + botShift, w: 254, h: 88 };
    hits.push({ id: 'result_home', rect: homeBtn });
    hits.push({ id: 'result_again', rect: againBtn });

    drawInkPanel(ctx, homeBtn.x, homeBtn.y, homeBtn.w, homeBtn.h, { fill: '#6E7F91', stroke: '#221B15', lineWidth: 4.5, r: 14, seed: 930 });
    drawInkText(ctx, '返回大厅', homeBtn.x + homeBtn.w / 2, homeBtn.y + 45, 34, '#FFF7E8', { strokeColor: '#1E2A36', strokeWidth: 4 });

    drawInkPanel(ctx, againBtn.x, againBtn.y, againBtn.w, againBtn.h, { fill: '#C2423D', stroke: '#221B15', lineWidth: 4.5, r: 14, seed: 931 });
    drawInkText(ctx, '再来一局', againBtn.x + againBtn.w / 2, againBtn.y + 45, 34, '#FFF7E8', { strokeColor: '#42120E', strokeWidth: 4 });

    // Neutral organic share button (ZERO reward — 100% compliant)
    const shareBtn: Rect = { x: 210, y: 1038 + botShift, w: 300, h: 58 };
    hits.push({ id: 'result_share_neutral', rect: shareBtn });
    drawInkPanel(ctx, shareBtn.x, shareBtn.y, shareBtn.w, shareBtn.h, { fill: '#EFE4C8', stroke: '#6E5C46', lineWidth: 3, r: 29, shadow: false, seed: 935 });
    ctx.fillStyle = '#3B2D1F'; ctx.font = `bold 20px ${FONT_UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('分享战绩给好友体验', LOGICAL_W / 2, shareBtn.y + 29);

    return hits;
  }
}
