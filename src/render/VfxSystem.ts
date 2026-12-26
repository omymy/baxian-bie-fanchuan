import type { GameVfxEvent } from '../core/types';
import { BOT_BOARD_Y, CELL_H, cellCenter, drawInkPanel, drawInkText, FONT_UI, LOGICAL_W, TOP_BOARD_Y } from './InkArt';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface EffectObj {
  type: GameVfxEvent['type'];
  x: number;
  y: number;
  tx: number;
  ty: number;
  life: number;
  maxLife: number;
  color: string;
  text: string;
  level: number;
}

export class VfxSystem {
  private particles: Particle[] = [];
  private effects: EffectObj[] = [];
  private banners: Array<{ text: string; life: number; maxLife: number }> = [];
  shakeTimer = 0;
  shakeMag = 0;
  smoothMode = false;

  clear(): void {
    this.particles = [];
    this.effects = [];
    this.banners = [];
    this.shakeTimer = 0;
  }

  ingest(events: GameVfxEvent[], showDamageText: boolean): void {
    for (const ev of events) {
      const p0 = cellCenter(ev.isTop, ev.x, ev.y);
      const p1 = ev.tx !== undefined && ev.ty !== undefined
        ? cellCenter(ev.type === 'duel_arc' ? !ev.isTop : ev.isTop, ev.tx, ev.ty)
        : p0;

      if (ev.type === 'synergy_banner' && ev.text) {
        this.banners.push({ text: ev.text, life: 2.1, maxLife: 2.1 });
        continue;
      }

      if (ev.type === 'eight_immortals_ult') {
        this.banners.push({ text: ev.text ?? '八仙过海 · 各显神通！', life: 2.6, maxLife: 2.6 });
        this.shakeTimer = 0.45;
        this.shakeMag = 9;
        this.spawnBurst(LOGICAL_W / 2, BOT_BOARD_Y + CELL_H * 2.5, '#FFE45E', this.smoothMode ? 12 : 28);
        continue;
      }

      if (ev.type === 'boat_hit') {
        if (!ev.isTop) {
          this.shakeTimer = 0.35;
          this.shakeMag = 8;
        }
        this.spawnBurst(p0.x, p0.y, '#DF3B34', this.smoothMode ? 6 : 14);
        continue;
      }

      if (ev.type === 'ink_splat') {
        this.spawnBurst(p0.x, p0.y, '#191614', this.smoothMode ? 4 : 10);
        this.effects.push({
          type: 'ink_splat',
          x: p0.x,
          y: p0.y,
          tx: p0.x,
          ty: p0.y,
          life: 0.38,
          maxLife: 0.38,
          color: '#191614',
          text: '',
          level: 1
        });
        continue;
      }

      if (ev.type === 'merge_burst') {
        const lv = ev.level ?? 2;
        const burstCol = lv >= 5 ? '#FF5E3A' : lv === 4 ? '#E088FF' : (ev.color ?? '#FFD23F');
        this.spawnBurst(p0.x, p0.y, burstCol, this.smoothMode ? 6 + lv * 2 : 12 + lv * 5);
        this.effects.push({
          type: 'merge_burst',
          x: p0.x,
          y: p0.y,
          tx: p0.x,
          ty: p0.y,
          life: lv >= 4 ? 0.62 : 0.45,
          maxLife: lv >= 4 ? 0.62 : 0.45,
          color: burstCol,
          text: lv >= 5 ? '满级神通!' : `Lv.${lv}`,
          level: lv
        });
        continue;
      }

      if (ev.type === 'lotus_expand') {
        this.spawnBurst(p0.x, p0.y, '#9EF5DC', this.smoothMode ? 5 : 12);
        this.effects.push({
          type: 'lotus_expand',
          x: p0.x,
          y: p0.y,
          tx: p0.x,
          ty: p0.y,
          life: 0.42,
          maxLife: 0.42,
          color: '#7CE8C4',
          text: '',
          level: 1
        });
        continue;
      }

      if (ev.type === 'float_text') {
        if (!showDamageText && ev.text?.includes('暴击')) continue;
        this.effects.push({
          type: 'float_text',
          x: p0.x,
          y: p0.y,
          tx: p0.x,
          ty: p0.y - 36,
          life: 0.85,
          maxLife: 0.85,
          color: ev.color ?? '#FFF3C4',
          text: ev.text ?? '',
          level: 1
        });
        continue;
      }

      if (ev.type === 'duel_arc') {
        this.effects.push({
          type: 'duel_arc',
          x: p0.x,
          y: p0.y,
          tx: p1.x,
          ty: p1.y,
          life: 1.25,
          maxLife: 1.25,
          color: '#8E28C4',
          text: ev.text ?? '斗法！送出闹海蟹',
          level: 1
        });
        continue;
      }

      // Combat VFX (slash, beam, lightning, fire_cone, tornado, frost, flute_wave, petals, jade_strike)
      const dur = ev.type === 'tornado' || ev.type === 'flute_wave' ? 0.52 : 0.24;
      this.effects.push({
        type: ev.type,
        x: p0.x,
        y: p0.y,
        tx: p1.x,
        ty: p1.y,
        life: dur,
        maxLife: dur,
        color: ev.color ?? '#FFF2A6',
        text: ev.text ?? '',
        level: ev.level ?? 1
      });
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    const cap = this.smoothMode ? 80 : 220;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= cap) break;
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      const life = 0.25 + Math.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 5,
        life,
        maxLife: life,
        color
      });
    }
  }

  update(dt: number): void {
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.life -= dt;
      if (e.life <= 0) this.effects.splice(i, 1);
    }

    for (let i = this.banners.length - 1; i >= 0; i--) {
      this.banners[i].life -= dt;
      if (this.banners[i].life <= 0) this.banners.splice(i, 1);
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    // 1. Particles
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Active Effects
    for (const e of this.effects) {
      const t = 1 - e.life / e.maxLife; // 0 -> 1
      const alpha = Math.max(0, 1 - t);
      ctx.save();
      ctx.globalAlpha = alpha;

      switch (e.type) {
        case 'slash': {
          const ang = Math.atan2(e.ty - e.y, e.tx - e.x);
          ctx.translate(e.tx, e.ty);
          ctx.rotate(ang);
          ctx.strokeStyle = e.color;
          ctx.lineWidth = 6 * alpha + 2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, 26, -0.9, 0.9);
          ctx.stroke();
          break;
        }
        case 'beam': {
          ctx.strokeStyle = e.color;
          ctx.lineWidth = 8 * alpha + 2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.tx, e.ty);
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.5 * alpha;
          ctx.stroke();
          break;
        }
        case 'lightning': {
          const mx = (e.x + e.tx) / 2 + (Math.random() - 0.5) * 26;
          const my = (e.y + e.ty) / 2 + (Math.random() - 0.5) * 26;
          ctx.strokeStyle = '#1E1A16';
          ctx.lineWidth = 7;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(mx, my);
          ctx.lineTo(e.tx, e.ty);
          ctx.stroke();
          ctx.strokeStyle = '#FFE45E';
          ctx.lineWidth = 3.2;
          ctx.stroke();
          // Impact ring
          ctx.strokeStyle = '#FFE45E';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(e.tx, e.ty, 16 + t * 38, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'fire_cone': {
          const g = ctx.createRadialGradient(e.tx, e.ty, 4, e.tx, e.ty, 44);
          g.addColorStop(0, 'rgba(255, 225, 110, 0.9)');
          g.addColorStop(0.55, 'rgba(255, 94, 30, 0.72)');
          g.addColorStop(1, 'rgba(255, 60, 10, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(e.tx, e.ty, 22 + t * 28, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'tornado': {
          ctx.translate(e.x, e.y);
          for (let i = 0; i < 4; i++) {
            ctx.strokeStyle = i % 2 === 0 ? e.color : '#8FF5DC';
            ctx.lineWidth = 4 - i * 0.5;
            ctx.beginPath();
            ctx.ellipse(0, -i * 11 - t * 14, 36 - i * 5 + t * 12, 11, t * 4, 0, Math.PI * 2);
            ctx.stroke();
          }
          break;
        }
        case 'frost': {
          ctx.strokeStyle = '#6CD4FF';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.tx, e.ty);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(e.tx, e.ty, 14 + t * 28, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'flute_wave': {
          ctx.strokeStyle = '#58C4E0';
          ctx.lineWidth = 5 * alpha + 1;
          ctx.beginPath();
          ctx.arc(e.x, e.y, 24 + t * 290, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'petals':
        case 'jade_strike': {
          ctx.strokeStyle = e.color;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.tx, e.ty);
          ctx.stroke();
          ctx.fillStyle = e.color;
          ctx.beginPath();
          ctx.arc(e.tx, e.ty, 14 * alpha + 4, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'ink_splat': {
          ctx.fillStyle = '#181513';
          ctx.beginPath();
          ctx.arc(e.x, e.y, 12 + t * 14, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'merge_burst':
        case 'lotus_expand': {
          ctx.strokeStyle = e.color;
          ctx.lineWidth = (e.level >= 4 ? 7 : 5) * alpha + 1;
          ctx.beginPath();
          ctx.arc(e.x, e.y, 18 + t * (e.level >= 4 ? 64 : 48), 0, Math.PI * 2);
          ctx.stroke();
          if (e.level >= 4) {
            ctx.strokeStyle = '#FFF5B8';
            ctx.lineWidth = 3 * alpha + 1;
            ctx.beginPath();
            ctx.arc(e.x, e.y, 10 + t * 40, 0, Math.PI * 2);
            ctx.stroke();
          }
          if (e.text) {
            drawInkText(ctx, e.text, e.x, e.y - t * 38, e.level >= 4 ? 32 : 28, '#FFE566', { strokeColor: '#2B1A08', strokeWidth: 5 });
          }
          break;
        }
        case 'duel_arc': {
          const cx = (e.x + e.tx) / 2 + 120;
          const cy = (e.y + e.ty) / 2;
          ctx.globalAlpha = Math.min(1, alpha * 1.4);
          ctx.strokeStyle = 'rgba(118, 34, 178, 0.88)';
          ctx.lineWidth = 7;
          ctx.setLineDash([14, 10]);
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.quadraticCurveTo(cx, cy, e.tx, e.ty);
          ctx.stroke();
          ctx.setLineDash([]);

          // Moving ink orb along curve
          const p = Math.min(1, t * 1.35);
          const ox = (1 - p) * (1 - p) * e.x + 2 * (1 - p) * p * cx + p * p * e.tx;
          const oy = (1 - p) * (1 - p) * e.y + 2 * (1 - p) * p * cy + p * p * e.ty;
          ctx.fillStyle = '#3B1054';
          ctx.strokeStyle = '#E4AAFF';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(ox, oy, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          if (e.text) {
            ctx.globalAlpha = Math.min(1, alpha * 2.2);
            const bx = Math.max(120, Math.min(LOGICAL_W - 120, (e.x + e.tx) / 2 + 60));
            const by = (TOP_BOARD_Y + CELL_H * 5 + BOT_BOARD_Y) / 2;
            drawInkPanel(ctx, bx - 112, by - 18, 224, 36, {
              fill: '#230D30',
              stroke: '#F0C2FF',
              lineWidth: 2.5,
              r: 18,
              shadow: true,
              jitter: 0.3
            });
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `bold 16px ${FONT_UI}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(e.text, bx, by + 1);
          }
          break;
        }
        case 'float_text': {
          const py = e.y + (e.ty - e.y) * t;
          drawInkText(ctx, e.text, e.x, py, 22, e.color, { strokeColor: '#231C16', strokeWidth: 4 });
          break;
        }
      }
      ctx.restore();
    }

    // 3. Top Synergy / Boss / Ult Banners (dynamically anchored to center divider!)
    if (this.banners.length > 0) {
      const b = this.banners[this.banners.length - 1];
      const alpha = Math.min(1, b.life * 2.5);
      const bannerY = Math.round((TOP_BOARD_Y + CELL_H * 5 + BOT_BOARD_Y) / 2 - 23);
      ctx.save();
      ctx.globalAlpha = alpha;
      const bw = Math.min(580, Math.max(280, b.text.length * 24 + 54));
      drawInkPanel(ctx, (LOGICAL_W - bw) / 2, bannerY, bw, 46, {
        fill: '#8E251B',
        stroke: '#FFE07D',
        lineWidth: 3,
        r: 23,
        shadow: true,
        seed: 707,
        jitter: 0.4
      });
      drawInkText(ctx, b.text, LOGICAL_W / 2, bannerY + 24, 24, '#FFF8DF', { strokeColor: '#3A0E08', strokeWidth: 4 });
      ctx.restore();
    }
  }
}
