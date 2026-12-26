import { GameApp } from './GameApp';
import { WeChatAdapter } from './platform/WeChatAdapter';
import { setCalliFontFamily } from './render/InkArt';

declare const wx: any;

/**
 * Polyfill CanvasRenderingContext2D.roundRect for older WeChat Mini Game iOS/Android base libraries
 */
function ensureRoundRectPolyfill(ctx: CanvasRenderingContext2D): void {
  const proto = Object.getPrototypeOf(ctx);
  if (typeof ctx.roundRect === 'function') return;

  const roundRectImpl = function (
    this: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    radii: number | number[] = 0
  ) {
    let tl = 0, tr = 0, br = 0, bl = 0;
    if (typeof radii === 'number') {
      tl = tr = br = bl = radii;
    } else if (Array.isArray(radii)) {
      if (radii.length === 1) tl = tr = br = bl = radii[0];
      else if (radii.length === 2) { tl = br = radii[0]; tr = bl = radii[1]; }
      else { tl = radii[0] || 0; tr = radii[1] || 0; br = radii[2] || 0; bl = radii[3] || 0; }
    }
    const maxR = Math.min(Math.abs(w) / 2, Math.abs(h) / 2);
    tl = Math.min(tl, maxR); tr = Math.min(tr, maxR);
    br = Math.min(br, maxR); bl = Math.min(bl, maxR);
    this.moveTo(x + tl, y);
    this.lineTo(x + w - tr, y);
    this.quadraticCurveTo(x + w, y, x + w, y + tr);
    this.lineTo(x + w, y + h - br);
    this.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    this.lineTo(x + bl, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - bl);
    this.lineTo(x, y + tl);
    this.quadraticCurveTo(x, y, x + tl, y);
    this.closePath();
  };

  if (proto && typeof proto === 'object') {
    proto.roundRect = roundRectImpl;
  } else {
    (ctx as any).roundRect = roundRectImpl;
  }
}

const canvas: HTMLCanvasElement = wx.createCanvas();
const ctx = canvas.getContext('2d');
if (ctx) {
  ensureRoundRectPolyfill(ctx);
}

// Load bundled SIL OFL LXGW ZhenKai subset font synchronously via WeChat native API
if (typeof wx.loadFont === 'function') {
  try {
    const loadedFamily = wx.loadFont('fonts/LXGWZhenKai-subset.ttf');
    if (loadedFamily) {
      setCalliFontFamily(loadedFamily);
    }
  } catch {
    // fallback gracefully to system font
  }
}

const app = new GameApp(canvas, new WeChatAdapter());
app.start();
