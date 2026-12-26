import type { UnitDef } from '../core/types';

export const LOGICAL_W = 720;
export const LOGICAL_H = 1280;

export let FONT_CALLI = '"LXGWZhenKaiSub", "KaiTi", "STKaiti", "BiauKai", "FangSong", serif';
export const FONT_UI = '"Microsoft YaHei", "PingFang SC", sans-serif';

export function setCalliFontFamily(familyName: string): void {
  if (!familyName) return;
  FONT_CALLI = `"${familyName}", "KaiTi", "STKaiti", serif`;
}

// Shared dynamic battle layout (updated on resize via updateBattleLayout)
export let BOARD_LEFT = 4;
export let CELL_W = (LOGICAL_W - 8) / 7;
export let CELL_H = 85;
export let TOP_BOARD_Y = 126;
export let BOT_BOARD_Y = 590;

export let BATTLE_HUD_TOP = 8;
export let BATTLE_HUD_BOTTOM = 124;
export let BATTLE_DAN_Y = 76;
export let BATTLE_HINT_Y = 1260;

export let BENCH_Y = 1032;
export let BENCH_SLOT_SIZE = 92;
export const BENCH_GAP = 6;
export let BENCH_START_X = 114;

export const ALTAR_RECT = { x: 14, y: 1032, w: 92, h: 92 };
export const RECRUIT_BTN_RECT = { x: 217, y: 1140, w: 286, h: 98 };
export const PAUSE_BTN_RECT = { x: 18, y: 14, w: 54, h: 54 };
export const SPEED_BTN_RECT = { x: 80, y: 14, w: 68, h: 54 };
export const ADFREE_TAB_RECT = { x: LOGICAL_W - 56, y: 560, w: 58, h: 68 };
export const BATTLE_PROB_BTN_RECT = { x: 20, y: 1155, w: 124, h: 68 };
export const THUNDER_AD_BTN_RECT = { x: LOGICAL_W - 144, y: 1148, w: 124, h: 82 };
export const BATTLE_WEATHER_RECT = { x: LOGICAL_W - 172, y: 84, w: 156, h: 30 };

export function updateBattleLayout(bleed: ScreenBleed, safeTopLogical = 0): void {
  const screenTop = -bleed.top;
  const screenBottom = LOGICAL_H + bleed.bottom;

  // 1. Top HUD: hug the status bar on left & center (level with WeChat capsule on right),
  //    just like 《赵云与阿斗》, reclaiming top empty space.
  BATTLE_HUD_TOP = safeTopLogical > 0
    ? screenTop + Math.max(12, safeTopLogical - 114)
    : screenTop + 8;

  PAUSE_BTN_RECT.x = 18;
  PAUSE_BTN_RECT.y = Math.round(BATTLE_HUD_TOP + 6);
  PAUSE_BTN_RECT.w = 54;
  PAUSE_BTN_RECT.h = 54;

  SPEED_BTN_RECT.x = 80;
  SPEED_BTN_RECT.y = PAUSE_BTN_RECT.y;
  SPEED_BTN_RECT.w = 68;
  SPEED_BTN_RECT.h = 54;

  BATTLE_DAN_Y = Math.round(BATTLE_HUD_TOP + 68);

  // Weather badge sits strictly below WeChat native capsule on the right
  BATTLE_WEATHER_RECT.x = LOGICAL_W - 172;
  BATTLE_WEATHER_RECT.w = 156;
  BATTLE_WEATHER_RECT.h = 30;
  BATTLE_WEATHER_RECT.y = Math.round(
    safeTopLogical > 0
      ? Math.max(BATTLE_HUD_TOP + 76, screenTop + safeTopLogical + 4)
      : BATTLE_HUD_TOP + 76
  );

  BATTLE_HUD_BOTTOM = Math.round(
    Math.max(BATTLE_HUD_TOP + 116, BATTLE_WEATHER_RECT.y + BATTLE_WEATHER_RECT.h + 6)
  );

  // 2. Bottom Controls: keep comfortable thumb-zone & bottom breathing room (like 《赵云与阿斗》)
  const bottomSafe = bleed.bottom > 0 ? Math.min(112, Math.max(24, bleed.bottom * 0.68)) : 16;
  BATTLE_HINT_Y = Math.round(screenBottom - bottomSafe);

  const recruitH = bleed.bottom > 40 ? 102 : 96;
  RECRUIT_BTN_RECT.x = 217;
  RECRUIT_BTN_RECT.w = 286;
  RECRUIT_BTN_RECT.h = recruitH;
  RECRUIT_BTN_RECT.y = Math.round(BATTLE_HINT_Y - 24 - recruitH);

  BATTLE_PROB_BTN_RECT.x = 20;
  BATTLE_PROB_BTN_RECT.w = 124;
  BATTLE_PROB_BTN_RECT.h = 68;
  BATTLE_PROB_BTN_RECT.y = Math.round(RECRUIT_BTN_RECT.y + (recruitH - 68) / 2);

  THUNDER_AD_BTN_RECT.x = LOGICAL_W - 144;
  THUNDER_AD_BTN_RECT.w = 124;
  THUNDER_AD_BTN_RECT.h = 82;
  THUNDER_AD_BTN_RECT.y = Math.round(RECRUIT_BTN_RECT.y + (recruitH - 82) / 2);

  BENCH_SLOT_SIZE = bleed.bottom > 40 ? 94 : 92;
  BENCH_START_X = 114;
  BENCH_Y = Math.round(RECRUIT_BTN_RECT.y - 18 - BENCH_SLOT_SIZE);

  ALTAR_RECT.x = 14;
  ALTAR_RECT.y = BENCH_Y;
  ALTAR_RECT.w = 92;
  ALTAR_RECT.h = BENCH_SLOT_SIZE;

  // 3. Battlefield: edge-to-edge horizontally, expand vertically to fill middle space!
  BOARD_LEFT = 4;
  CELL_W = (LOGICAL_W - BOARD_LEFT * 2) / 7;

  const boardAreaTop = BATTLE_HUD_BOTTOM + 4;
  // Reserve 34px above Bench (x=114..706) for the dedicated horizontal Active Synergy Strip (zero board overlap!)
  const boardAreaBottom = BENCH_Y - 34;
  const availH = Math.max(740, boardAreaBottom - boardAreaTop);
  const dividerH = bleed.top + bleed.bottom > 80 ? 40 : 36;
  const rawCellH = (availH - dividerH) / 10;
  CELL_H = Math.min(104, Math.max(72, rawCellH));

  const usedH = CELL_H * 10 + dividerH;
  const extraY = Math.max(0, availH - usedH);
  TOP_BOARD_Y = Math.round(boardAreaTop + extraY * 0.5);
  BOT_BOARD_Y = Math.round(TOP_BOARD_Y + CELL_H * 5 + dividerH);

  ADFREE_TAB_RECT.y = Math.round(TOP_BOARD_Y + CELL_H * 5 + dividerH / 2 - ADFREE_TAB_RECT.h / 2);
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ScreenBleed {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export const ZERO_BLEED: ScreenBleed = { top: 0, bottom: 0, left: 0, right: 0 };

export function pointInRect(px: number, py: number, r: Rect): boolean {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export function cellRect(isTop: boolean, col: number, row: number): Rect {
  return {
    x: BOARD_LEFT + col * CELL_W,
    y: (isTop ? TOP_BOARD_Y : BOT_BOARD_Y) + row * CELL_H,
    w: CELL_W,
    h: CELL_H
  };
}

export function cellCenter(isTop: boolean, col: number, row: number): { x: number; y: number } {
  const r = cellRect(isTop, col, row);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

export function benchSlotRect(idx: number): Rect {
  return {
    x: BENCH_START_X + idx * (BENCH_SLOT_SIZE + BENCH_GAP),
    y: BENCH_Y,
    w: BENCH_SLOT_SIZE,
    h: BENCH_SLOT_SIZE
  };
}

export function mulberry32(a: number): () => number {
  let state = a;
  return function () {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cachedPaper: HTMLCanvasElement | null = null;

function createOffscreenCanvas(w: number, h: number): HTMLCanvasElement {
  const wxObj = (globalThis as any).wx;
  const c: HTMLCanvasElement =
    wxObj && typeof wxObj.createCanvas === 'function'
      ? wxObj.createCanvas()
      : document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function getPaperCanvas(): HTMLCanvasElement {
  if (cachedPaper) return cachedPaper;
  const c = createOffscreenCanvas(LOGICAL_W, LOGICAL_H);
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(8888);

  const g = ctx.createRadialGradient(LOGICAL_W * 0.5, LOGICAL_H * 0.42, 80, LOGICAL_W * 0.5, LOGICAL_H * 0.5, LOGICAL_H * 0.75);
  g.addColorStop(0, '#F7F1E1');
  g.addColorStop(0.58, '#EFE5CE');
  g.addColorStop(1, '#DDD0B4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  for (let i = 0; i < 3600; i++) {
    const x = rng() * LOGICAL_W;
    const y = rng() * LOGICAL_H;
    const a = rng() * 0.042;
    ctx.fillStyle = rng() > 0.5 ? `rgba(92,74,48,${a})` : `rgba(255,252,244,${a * 1.35})`;
    ctx.fillRect(x, y, 1 + rng() * 2.4, 1 + rng() * 1.4);
  }
  for (let i = 0; i < 180; i++) {
    const x = rng() * LOGICAL_W;
    const y = rng() * LOGICAL_H;
    const len = 10 + rng() * 32;
    const ang = rng() * Math.PI * 2;
    ctx.strokeStyle = `rgba(125,104,76,${0.025 + rng() * 0.028})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  cachedPaper = c;
  return c;
}

export function inkRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r = 10,
  seed = 1,
  jitter = 1.0
): void {
  const rng = mulberry32(seed);
  const rad = Math.min(r, w / 2, h / 2);
  const step = 22;
  const wobbleEdge = (x1: number, y1: number, x2: number, y2: number) => {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(1, Math.floor(dist / step));
    const nx = -(y2 - y1) / (dist || 1);
    const ny = (x2 - x1) / (dist || 1);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const j = i === n ? 0 : (rng() - 0.5) * jitter;
      ctx.lineTo(x1 + (x2 - x1) * t + nx * j, y1 + (y2 - y1) * t + ny * j);
    }
  };
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  wobbleEdge(x + rad, y, x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  wobbleEdge(x + w, y + rad, x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  wobbleEdge(x + w - rad, y + h, x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  wobbleEdge(x, y + h - rad, x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function drawInkPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    fill?: string;
    stroke?: string;
    lineWidth?: number;
    r?: number;
    seed?: number;
    shadow?: boolean;
    jitter?: number;
  } = {}
): void {
  const {
    fill = '#F4ECDA',
    stroke = '#231D18',
    lineWidth = 4,
    r = 10,
    seed = 42,
    shadow = true,
    jitter = 1.0
  } = opts;
  ctx.save();
  if (shadow) {
    ctx.fillStyle = 'rgba(28, 22, 16, 0.22)';
    inkRectPath(ctx, x + 4, y + 6, w, h, r, seed + 7, jitter);
    ctx.fill();
  }
  inkRectPath(ctx, x, y, w, h, r, seed, jitter);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = stroke;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

export function drawPaperFullBleed(ctx: CanvasRenderingContext2D, bleed: ScreenBleed): void {
  const x = -bleed.left;
  const y = -bleed.top;
  const w = LOGICAL_W + bleed.left + bleed.right;
  const h = LOGICAL_H + bleed.top + bleed.bottom;
  ctx.drawImage(getPaperCanvas(), x, y, w, h);
}

export function drawInkClouds(ctx: CanvasRenderingContext2D, alpha = 0.68, bleed: ScreenBleed = ZERO_BLEED): void {
  ctx.save();
  const x = -bleed.left;
  const w = LOGICAL_W + bleed.left + bleed.right;
  const topY = -bleed.top;
  const topH = 240 + bleed.top;
  const topG = ctx.createLinearGradient(0, topY, 0, topY + topH);
  topG.addColorStop(0, `rgba(26, 22, 18, ${alpha})`);
  topG.addColorStop(0.55, `rgba(48, 40, 32, ${alpha * 0.4})`);
  topG.addColorStop(1, 'rgba(48, 40, 32, 0)');
  ctx.fillStyle = topG;
  ctx.fillRect(x, topY, w, topH);

  const botEdge = LOGICAL_H + bleed.bottom;
  const botH = 220 + bleed.bottom;
  const botG = ctx.createLinearGradient(0, botEdge, 0, botEdge - botH);
  botG.addColorStop(0, `rgba(24, 20, 16, ${alpha * 1.05})`);
  botG.addColorStop(0.55, `rgba(44, 37, 29, ${alpha * 0.45})`);
  botG.addColorStop(1, 'rgba(44, 37, 29, 0)');
  ctx.fillStyle = botG;
  ctx.fillRect(x, botEdge - botH, w, botH);
  ctx.restore();
}

/** Pure Canvas 2D vector crossed swords + VS emblem (zero Unicode emoji tofu!) */
export function drawCrossedSwordsVS(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  const drawSword = (rot: number) => {
    ctx.save();
    ctx.rotate(rot);
    // Blade
    ctx.fillStyle = '#E8F3F8';
    ctx.strokeStyle = '#231C16';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.lineTo(9, -38);
    ctx.lineTo(7, 24);
    ctx.lineTo(-7, 24);
    ctx.lineTo(-9, -38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Guard & Hilt
    ctx.fillStyle = '#E5B43B';
    ctx.fillRect(-16, 22, 32, 8);
    ctx.strokeRect(-16, 22, 32, 8);
    ctx.fillStyle = '#7A421D';
    ctx.fillRect(-5, 30, 10, 18);
    ctx.strokeRect(-5, 30, 10, 18);
    ctx.restore();
  };
  drawSword(-0.62);
  drawSword(0.62);
  drawInkText(ctx, 'VS', 0, 2, 56, '#9E241B', { strokeColor: '#FFF7E5', strokeWidth: 9 });
  ctx.restore();
}

/** Pure Canvas 2D vector checkmark (replaces Unicode U+2713) */
export function drawCheckmark(ctx: CanvasRenderingContext2D, cx: number, cy: number, size = 10, color = '#FFFFFF'): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.65, cy);
  ctx.lineTo(cx - size * 0.15, cy + size * 0.55);
  ctx.lineTo(cx + size * 0.7, cy - size * 0.55);
  ctx.stroke();
  ctx.restore();
}

/** Pure Canvas 2D vector small play triangle (replaces Unicode U+25B6) */
export function drawPlayTriangle(ctx: CanvasRenderingContext2D, cx: number, cy: number, size = 8, color = '#7A2D0B'): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.55, cy - size * 0.72);
  ctx.lineTo(cx - size * 0.55, cy + size * 0.72);
  ctx.lineTo(cx + size * 0.75, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawInkText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color = '#1A1714',
  opts: {
    strokeColor?: string;
    strokeWidth?: number;
    angle?: number;
    scaleX?: number;
    scaleY?: number;
    bold?: boolean;
    align?: CanvasTextAlign;
  } = {}
): void {
  ctx.save();
  ctx.translate(x, y);
  if (opts.angle) ctx.rotate(opts.angle);
  if (opts.scaleX || opts.scaleY) ctx.scale(opts.scaleX ?? 1, opts.scaleY ?? 1);
  ctx.font = `${opts.bold === false ? '' : 'bold '}${size}px ${FONT_CALLI}`;
  ctx.textAlign = opts.align ?? 'center';
  ctx.textBaseline = 'middle';
  if (opts.strokeColor && opts.strokeWidth) {
    ctx.strokeStyle = opts.strokeColor;
    ctx.lineWidth = opts.strokeWidth;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, 0, 0);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.globalAlpha *= 0.38;
  ctx.fillText(text, 0.7, 0.5);
  ctx.restore();
}

export function drawWeChatCapsule(ctx: CanvasRenderingContext2D, y = 36): void {
  ctx.save();
  const x = LOGICAL_W - 184;
  const w = 156;
  const h = 50;
  ctx.fillStyle = 'rgba(20, 18, 16, 0.34)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 25);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  [-13, 0, 13].forEach((dx, i) => {
    ctx.beginPath();
    ctx.arc(x + 40 + dx, y + h / 2, i === 1 ? 4.4 : 3.0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 11);
  ctx.lineTo(x + w / 2, y + h - 11);
  ctx.stroke();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x + w - 39, y + h / 2, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(x + w - 39, y + h / 2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawAdFreeTab(ctx: CanvasRenderingContext2D, active: boolean, y = ADFREE_TAB_RECT.y): void {
  ctx.save();
  const x = LOGICAL_W - 54;
  const w = 58;
  const h = 68;
  ctx.shadowColor = 'rgba(0,0,0,0.22)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = active ? '#FFF5D6' : '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, [30, 0, 0, 30]);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = active ? '#28A76E' : '#FF8C1A';
  ctx.beginPath();
  ctx.roundRect(x + 12, y + 18, 32, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold 19px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('免', x + 28, y + 35);
  ctx.restore();
}

export function drawHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, filled = true): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.35);
  ctx.bezierCurveTo(-size, -size * 0.35, -size * 0.65, -size * 1.1, 0, -size * 0.45);
  ctx.bezierCurveTo(size * 0.65, -size * 1.1, size, -size * 0.35, 0, size * 0.35);
  ctx.closePath();
  ctx.fillStyle = filled ? '#DF3B34' : '#6A625B';
  ctx.fill();
  ctx.lineWidth = 2.1;
  ctx.strokeStyle = '#1D1814';
  ctx.stroke();
  ctx.restore();
}

export function drawDanIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r = 16): void {
  ctx.save();
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, 1.5, cx, cy, r);
  g.addColorStop(0, '#FFFDF5');
  g.addColorStop(0.55, '#F5E4B8');
  g.addColorStop(1, '#C59F52');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.15, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#231D18';
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.32, cy - r * 0.28, r * 0.34, r * 0.18, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawLotusIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, s = 24, golden = false): void {
  ctx.save();
  ctx.translate(cx, cy);
  const petals = [-0.65, -0.32, 0, 0.32, 0.65];
  petals.forEach((ang, i) => {
    ctx.save();
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.38);
    ctx.quadraticCurveTo(-s * 0.34, -s * 0.05, 0, -s * 0.62 + Math.abs(i - 2) * s * 0.1);
    ctx.quadraticCurveTo(s * 0.34, -s * 0.05, 0, s * 0.38);
    ctx.fillStyle = golden
      ? (i === 2 ? '#FFE566' : '#FFB92E')
      : (i === 2 ? '#F495A8' : '#E36C86');
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#231C16';
    ctx.stroke();
    ctx.restore();
  });
  ctx.beginPath();
  ctx.ellipse(0, s * 0.36, s * 0.62, s * 0.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = golden ? '#D4AF37' : '#5AA67E';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#231C16';
  ctx.stroke();
  ctx.restore();
}

export function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, lit = true): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.48;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = lit ? '#F7C93B' : '#736C49';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#231D18';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

export function drawMiniIcon(ctx: CanvasRenderingContext2D, type: UnitDef['icon'], x: number, y: number): void {
  if (type === 'none') return;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#231C16';
  ctx.lineWidth = 1.6;
  if (type === 'sword') {
    ctx.rotate(-0.6);
    ctx.fillStyle = '#D9EDF7'; ctx.fillRect(-2.5, -10, 5, 16); ctx.strokeRect(-2.5, -10, 5, 16);
    ctx.fillStyle = '#F2C037'; ctx.fillRect(-6, 4, 12, 3);
  } else if (type === 'gourd') {
    ctx.fillStyle = '#E0922F';
    ctx.beginPath(); ctx.arc(0, 4, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -4, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (type === 'fan') {
    ctx.fillStyle = '#53B06B';
    ctx.beginPath(); ctx.ellipse(0, 0, 7.5, 5.5, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (type === 'dan' || type === 'coin') {
    ctx.fillStyle = '#FFE58A';
    ctx.beginPath(); ctx.arc(0, 0, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (type === 'lotus') {
    drawLotusIcon(ctx, 0, 0, 10, false);
  } else if (type === 'flute') {
    ctx.rotate(-0.45);
    ctx.fillStyle = '#55C7D8'; ctx.fillRect(-9, -2.5, 18, 5); ctx.strokeRect(-9, -2.5, 18, 5);
  } else if (type === 'flower') {
    ctx.fillStyle = '#C77DFF';
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (type === 'jade') {
    ctx.fillStyle = '#F0D578'; ctx.fillRect(-6, -7, 12, 14); ctx.strokeRect(-6, -7, 12, 14);
  }
  ctx.restore();
}

export function drawBoat(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hp: number,
  maxHp: number,
  time: number,
  opts: {
    scale?: number;
    shield?: number;
    hitTimer?: number;
    showBubble?: boolean;
    customBubble?: string | null;
    dangerAlert?: boolean;
    stumble?: number;
    isTopBoard?: boolean;
  } = {}
): void {
  const scale = opts.scale ?? 1;
  const hitTimer = opts.hitTimer ?? 0;
  const stumble = opts.stumble ?? 0;
  const panic = hp === 1;
  const capsized = hp <= 0;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Water ripples & auspicious foam clouds
  const rip = 1 + Math.sin(time * 3.5) * 0.08 + stumble * 0.25;
  ctx.fillStyle = 'rgba(225, 248, 244, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 26, 36 * rip, 11 * rip, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Reef-stumble comedy water splash droplets!
  if (stumble > 0.05) {
    ctx.fillStyle = '#E6FBFF';
    ctx.strokeStyle = '#2B6E78';
    ctx.lineWidth = 1.6;
    const sp = Math.sin(stumble * Math.PI);
    [[-34, -8], [35, -10], [-24, -24], [26, -22]].forEach(([dx, dy], idx) => {
      ctx.beginPath();
      ctx.arc(dx * (0.6 + sp * 0.65), dy * sp - idx * 2, 4.2 * sp + 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }

  if ((opts.shield ?? 0) > 0) {
    ctx.fillStyle = 'rgba(110, 245, 205, 0.16)';
    ctx.strokeStyle = 'rgba(110, 240, 200, 0.9)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.save();
  const stumbleHop = stumble > 0 ? -Math.sin(stumble * Math.PI) * 13 : 0;
  const bobY = Math.sin(time * (panic ? 9 : 3)) * (panic ? 3.5 : 2) + stumbleHop;
  ctx.translate(0, bobY);
  if (capsized) {
    ctx.rotate(Math.PI * 0.94);
  } else if (stumble > 0) {
    ctx.rotate(Math.sin(stumble * Math.PI * 3) * 0.48);
  } else if (hitTimer > 0) {
    ctx.rotate(Math.sin(time * 48) * 0.35);
  } else if (panic) {
    ctx.rotate(-0.18 + Math.sin(time * 10) * 0.12);
  } else {
    ctx.rotate(Math.sin(time * 2.4) * 0.06);
  }

  // Hand-drawn Guochao Wooden Immortal Boat Hull (翘首仙舟船身)
  ctx.fillStyle = hitTimer > 0 ? '#C93B2B' : '#8C522B';
  ctx.strokeStyle = '#1E1712';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-36, 8);
  ctx.quadraticCurveTo(-30, 27, -14, 27);
  ctx.lineTo(15, 27);
  ctx.quadraticCurveTo(31, 27, 37, 6);
  ctx.quadraticCurveTo(22, 14, 0, 14);
  ctx.quadraticCurveTo(-22, 14, -36, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden gunwale trim line
  ctx.strokeStyle = '#F2C55C';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-29, 14);
  ctx.quadraticCurveTo(0, 20, 30, 13);
  ctx.stroke();

  // Sail & pennant
  ctx.fillStyle = '#F7F1E2';
  ctx.strokeStyle = '#221B15';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(5, -36);
  ctx.quadraticCurveTo(30, -23, 20, -4);
  ctx.lineTo(5, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#D93B2B';
  ctx.beginPath();
  ctx.moveTo(5, -38);
  ctx.lineTo(-15, -32 + Math.sin(time * 8) * 2);
  ctx.lineTo(-9, -26);
  ctx.lineTo(5, -30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawInkText(ctx, '舟', 0, -2, 46, hitTimer > 0 ? '#C92A2A' : '#1C1713', { strokeColor: '#FAF5E8', strokeWidth: 4.5 });

  // Auspicious white foam curls at prow & stern
  ctx.fillStyle = '#FFFDF7';
  ctx.strokeStyle = '#3B6E68';
  ctx.lineWidth = 1.8;
  [[-24, 25, 7], [-14, 27, 5.5], [16, 27, 5.5], [26, 25, 7]].forEach(([wx, wy, wr]) => {
    ctx.beginPath();
    ctx.arc(wx, wy, wr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Panic sweat drops when at 1 HP (expressive charm like reference!)
  if (panic && !capsized) {
    const dropOff = (time * 3.5) % 1;
    ctx.fillStyle = '#6CD4FF';
    ctx.strokeStyle = '#1B3B4B';
    ctx.lineWidth = 1.5;
    [[-26, -18], [26, -14]].forEach(([sx, sy], idx) => {
      const dy = ((dropOff + idx * 0.5) % 1) * 10;
      ctx.beginPath();
      ctx.arc(sx, sy + dy, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }
  ctx.restore();

  // Hearts
  const spacing = maxHp > 3 ? 17 : 21;
  const startX = -((maxHp - 1) * spacing) / 2;
  for (let i = 0; i < maxHp; i++) {
    drawHeart(ctx, startX + i * spacing, -44, maxHp > 3 ? 8 : 9.5, i < hp);
  }

  // Pulsing crimson "危" (Danger!) warning character when enemies near the boat!
  if (opts.dangerAlert && !capsized) {
    const pulse = 1 + Math.sin(time * 12) * 0.15;
    const wx = opts.isTopBoard ? 44 : 0;
    const wy = opts.isTopBoard ? -14 : -78;
    drawInkText(ctx, '危', wx, wy, 40, '#D91E18', {
      strokeColor: '#FFF7E0',
      strokeWidth: 6,
      scaleX: pulse,
      scaleY: pulse
    });
  }

  // Expressive Comic Speech Bubble (opening reef stumble + low-HP desperate pleas!)
  let bubbleText: string | null = opts.customBubble ?? null;
  if (!bubbleText && opts.showBubble && !capsized) {
    if (panic) {
      bubbleText = Math.floor(time / 2.2) % 2 === 0 ? '我快撑不住啦' : '快去请仙护航';
    } else if (hp === 2 && hitTimer > 0) {
      bubbleText = '船板漏水啦！';
    } else if (opts.dangerAlert) {
      bubbleText = '海妖杀过来啦';
    }
  }

  if (bubbleText && !capsized) {
    ctx.save();
    const bw = Math.max(108, bubbleText.length * 16 + 24);
    const bh = 34;
    // Keep bubble cleanly inside screen AND away from the center [AI] reef divider!
    const dir = cx > LOGICAL_W * 0.62 ? -1 : cx < LOGICAL_W * 0.38 ? 1 : 0;
    const bx = dir === -1 ? -(bw / 2 + 22) : dir === 1 ? (bw / 2 + 22) : 0;
    const by = dir === 0 ? (opts.isTopBoard ? -52 : 52) : -38;

    ctx.translate(bx, by);
    drawInkPanel(ctx, -bw / 2, -bh / 2, bw, bh, {
      fill: '#FFFDF7',
      stroke: panic || opts.dangerAlert ? '#C9302C' : '#2B2218',
      lineWidth: 2.4,
      r: 12,
      shadow: true,
      seed: 99,
      jitter: 0.3
    });

    // Speech pointer triangle toward boat
    ctx.fillStyle = '#FFFDF7';
    ctx.strokeStyle = panic || opts.dangerAlert ? '#C9302C' : '#2B2218';
    ctx.lineWidth = 2.2;
    if (dir !== 0) {
      const tx = dir === -1 ? bw / 2 - 1 : -bw / 2 + 1;
      ctx.beginPath();
      ctx.moveTo(tx, -5);
      ctx.lineTo(tx - dir * 11, 5);
      ctx.lineTo(tx, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = panic || opts.dangerAlert ? '#C92A22' : '#2B2118';
    ctx.font = `bold 15px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bubbleText, 0, 1);
    ctx.restore();
  }
  ctx.restore();
}

export function drawSpawnVortex(ctx: CanvasRenderingContext2D, cx: number, cy: number, time: number): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer abyssal sea-demon reef crags
  ctx.fillStyle = '#282C34';
  ctx.strokeStyle = '#12100E';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-36, 26);
  ctx.lineTo(-40, -4);
  ctx.lineTo(-26, -26);
  ctx.lineTo(-10, -18);
  ctx.lineTo(0, -34);
  ctx.lineTo(12, -18);
  ctx.lineTo(26, -26);
  ctx.lineTo(39, -3);
  ctx.lineTo(36, 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing abyssal maelstrom pool
  const g = ctx.createRadialGradient(0, 5, 2, 0, 5, 24);
  g.addColorStop(0, '#5EEAD4');
  g.addColorStop(0.45, '#3B1D5E');
  g.addColorStop(1, '#0D0C12');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 5, 23, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dual counter-rotating spiral arms
  ctx.save();
  ctx.translate(0, 5);
  ctx.rotate(time * 2.8);
  ctx.strokeStyle = 'rgba(130, 240, 225, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 1.3);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(198, 138, 255, 0.75)';
  ctx.beginPath();
  ctx.arc(0, 0, 7, Math.PI * 0.9, Math.PI * 2.1);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

export function drawComicImmortalStaminaArt(ctx: CanvasRenderingContext2D, cx: number, cy: number, time: number): void {
  // Funny panda/immortal meme figure holding a huge gourd (viral charm like reference!)
  ctx.save();
  ctx.translate(cx, cy + Math.sin(time * 4) * 3);
  // Muscular ink body
  ctx.fillStyle = '#3E3A36';
  ctx.strokeStyle = '#1C1713';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(-34, -10, 68, 66, 18);
  ctx.fill();
  ctx.stroke();
  // Head (white meme face)
  ctx.fillStyle = '#FBF8F0';
  ctx.beginPath();
  ctx.arc(0, -28, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Daoist hair bun
  ctx.fillStyle = '#231C16';
  ctx.beginPath(); ctx.arc(0, -56, 10, 0, Math.PI * 2); ctx.fill();
  // Eyebrows & smirk
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-14, -34); ctx.lineTo(-4, -30);
  ctx.moveTo(14, -34); ctx.lineTo(4, -30);
  ctx.stroke();
  ctx.fillStyle = '#1C1713';
  ctx.beginPath(); ctx.arc(-9, -25, 3, 0, Math.PI * 2); ctx.arc(9, -25, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -16, 8, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();

  // Left flexing arm + right arm holding glowing gourd
  ctx.fillStyle = '#3E3A36';
  ctx.beginPath(); ctx.ellipse(-44, 14, 14, 22, 0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(44, 6, 14, 22, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Golden gourd in right hand
  ctx.save();
  ctx.translate(56, -18);
  ctx.rotate(0.25);
  ctx.fillStyle = '#E69A2E';
  ctx.beginPath(); ctx.arc(0, 12, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -10, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#D93B2B'; ctx.fillRect(-10, -2, 20, 5);
  ctx.restore();

  // Abs lines for comedy!
  ctx.strokeStyle = '#1C1713'; ctx.lineWidth = 2.2;
  ctx.strokeRect(-14, 10, 12, 11); ctx.strokeRect(2, 10, 12, 11);
  ctx.strokeRect(-14, 24, 12, 11); ctx.strokeRect(2, 24, 12, 11);
  ctx.restore();
}
