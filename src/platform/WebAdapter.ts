import type { AdSlotId } from '../core/types';
import type { AdResult, IPlatform, ShareResult } from './IPlatform';

const memStorage = new Map<string, string>();

export class WebAdapter implements IPlatform {
  readonly env = 'web' as const;

  getStorage(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return memStorage.get(key) ?? null;
    }
  }

  setStorage(key: string, value: string): void {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      memStorage.set(key, value);
    }
  }

  removeStorage(key: string): void {
    try {
      window.localStorage.removeItem(key);
    } catch {
      memStorage.delete(key);
    }
  }

  showRewardedAd(
    slotId: AdSlotId,
    onStartSimulatedAd?: (slotId: AdSlotId, resolve: (r: AdResult) => void) => void
  ): Promise<AdResult> {
    return new Promise((resolve) => {
      if (onStartSimulatedAd) {
        onStartSimulatedAd(slotId, resolve);
      } else {
        resolve({ completed: true });
      }
    });
  }

  async shareNeutral(title: string): Promise<ShareResult> {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(`【八仙别翻船】${title}`);
      } catch {
        // ignore clipboard denial
      }
    }
    return {
      invoked: true,
      message: '已生成分享文案，欢迎邀请好友一起体验！'
    };
  }

  reportFriendRankScore(): void {
    // Web preview stores local high score inside SaveManager
  }

  vibrateShort(type: 'light' | 'medium' | 'heavy' = 'light'): void {
    try {
      if (navigator.vibrate) {
        navigator.vibrate(type === 'heavy' ? 35 : type === 'medium' ? 18 : 10);
      }
    } catch {
      // ignore
    }
  }

  async copyText(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  onLifecycle(onHide: () => void, onShow: () => void): void {
    if (typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) onHide();
      else onShow();
    });
  }

  getViewportSize(): { width: number; height: number; dpr: number; safeTop: number } {
    return {
      width: window.innerWidth,
      height: window.innerHeight,
      dpr: Math.min(2, window.devicePixelRatio || 1),
      safeTop: 0
    };
  }
}
