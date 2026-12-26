import { GameApp } from './GameApp';
import { WebAdapter } from './platform/WebAdapter';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
if (!canvas) {
  throw new Error('Canvas element #game-canvas not found');
}

const app = new GameApp(canvas, new WebAdapter());
if (typeof document !== 'undefined' && document.fonts && typeof document.fonts.load === 'function') {
  document.fonts.load('bold 48px "LXGWZhenKaiSub"').catch(() => {});
}
app.start();

// Expose clean debug hook on window for automated QA inspection
(window as unknown as { __BAXIAN_APP__?: GameApp }).__BAXIAN_APP__ = app;
