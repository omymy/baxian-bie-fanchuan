import { LOGICAL_H, LOGICAL_W } from '../render/InkArt';

export interface PointerEventData {
  x: number;
  y: number;
}

export interface ViewportTransform {
  offsetX: number;
  offsetY: number;
  scale: number;
}

export class InputController {
  private canvas: HTMLCanvasElement;
  private isDown = false;
  private startX = 0;
  private startY = 0;
  private hasMoved = false;
  private useWxTransform = false;
  private wxTransform: ViewportTransform = { offsetX: 0, offsetY: 0, scale: 1 };

  onDown?: (p: PointerEventData) => void;
  onMove?: (p: PointerEventData, isDragging: boolean) => void;
  onUp?: (p: PointerEventData, wasTap: boolean) => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.bindEvents();
  }

  setWeChatTransform(t: ViewportTransform): void {
    this.useWxTransform = true;
    this.wxTransform = t;
  }

  private toLogical(clientX: number, clientY: number): PointerEventData {
    if (this.useWxTransform) {
      const { offsetX, offsetY, scale } = this.wxTransform;
      return {
        x: (clientX - offsetX) / (scale || 1),
        y: (clientY - offsetY) / (scale || 1)
      };
    }
    if (typeof this.canvas.getBoundingClientRect === 'function') {
      const rect = this.canvas.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        return {
          x: ((clientX - rect.left) / rect.width) * LOGICAL_W,
          y: ((clientY - rect.top) / rect.height) * LOGICAL_H
        };
      }
    }
    const { offsetX, offsetY, scale } = this.wxTransform;
    return {
      x: (clientX - offsetX) / (scale || 1),
      y: (clientY - offsetY) / (scale || 1)
    };
  }

  private bindEvents(): void {
    const handleStart = (cx: number, cy: number) => {
      const p = this.toLogical(cx, cy);
      this.isDown = true;
      this.startX = p.x;
      this.startY = p.y;
      this.hasMoved = false;
      this.onDown?.(p);
    };

    const handleMove = (cx: number, cy: number) => {
      if (!this.isDown) return;
      const p = this.toLogical(cx, cy);
      if (Math.hypot(p.x - this.startX, p.y - this.startY) > 10) {
        this.hasMoved = true;
      }
      this.onMove?.(p, this.hasMoved);
    };

    const handleEnd = (cx: number, cy: number) => {
      if (!this.isDown) return;
      const p = this.toLogical(cx, cy);
      this.isDown = false;
      this.onUp?.(p, !this.hasMoved);
    };

    // WeChat Mini Game native touch events take priority in WeChat environment
    const wxObj = (globalThis as any).wx;
    if (wxObj && typeof wxObj.onTouchStart === 'function') {
      wxObj.onTouchStart((res: any) => {
        const t = res.touches?.[0];
        if (t) handleStart(t.clientX, t.clientY);
      });
      wxObj.onTouchMove((res: any) => {
        const t = res.touches?.[0];
        if (t) handleMove(t.clientX, t.clientY);
      });
      wxObj.onTouchEnd((res: any) => {
        const t = res.changedTouches?.[0];
        if (t) handleEnd(t.clientX, t.clientY);
      });
      wxObj.onTouchCancel?.((res: any) => {
        const t = res.changedTouches?.[0];
        if (t) handleEnd(t.clientX, t.clientY);
      });
      return;
    }

    // Standard Web Pointer Events (Desktop + Mobile Browser)
    if (typeof window !== 'undefined' && typeof this.canvas.addEventListener === 'function') {
      this.canvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.canvas.setPointerCapture?.(e.pointerId);
        handleStart(e.clientX, e.clientY);
      });
      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.isDown) return;
        e.preventDefault();
        handleMove(e.clientX, e.clientY);
      });
      const endFn = (e: PointerEvent) => {
        if (!this.isDown) return;
        e.preventDefault();
        handleEnd(e.clientX, e.clientY);
      };
      this.canvas.addEventListener('pointerup', endFn);
      this.canvas.addEventListener('pointercancel', endFn);
    }
  }
}
