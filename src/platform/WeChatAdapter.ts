import type { AdSlotId } from '../core/types';
import type { AdResult, IPlatform, ShareResult } from './IPlatform';

declare const wx: any;

/**
 * 微信公众平台「流量主」正式激励视频广告单元 ID
 * 注意：1.0.0 首次提审前若尚未开通流量主，留空字符串 '' 可安全提示“暂未开放广告组件”，开通后填入真实 adunit-xxx 即可生效。
 */
const WX_REWARDED_AD_UNITS: Record<AdSlotId, string> = {
  stamina_refill: '',
  bench_lotus_x2: '',
  bench_free_recruit: '',
  boat_revive: '',
  trial_immortal: '',
  thunder_upgrade: '',
  double_loot: '',
  star_shield: '',
  artifact_forge: '',
  unlock_artifact_early: ''
};

export class WeChatAdapter implements IPlatform {
  readonly env = 'wechat' as const;
  private adCache = new Map<string, any>();

  constructor() {
    if (typeof wx !== 'undefined') {
      wx.showShareMenu?.({
        menus: ['shareAppMessage', 'shareTimeline']
      });
      wx.onShareAppMessage?.(() => ({
        title: '水墨汉字合成塔防《八仙别翻船》，快来东海排兵布阵！'
      }));
    }
  }

  getStorage(key: string): string | null {
    try {
      const v = wx.getStorageSync(key);
      return v ? String(v) : null;
    } catch {
      return null;
    }
  }

  setStorage(key: string, value: string): void {
    try {
      wx.setStorageSync(key, value);
    } catch {
      // ignore storage quota errors
    }
  }

  removeStorage(key: string): void {
    try {
      wx.removeStorageSync(key);
    } catch {
      // ignore
    }
  }

  showRewardedAd(slotId: AdSlotId): Promise<AdResult> {
    return new Promise((resolve) => {
      const adUnitId = WX_REWARDED_AD_UNITS[slotId];
      if (typeof wx === 'undefined' || !wx.createRewardedVideoAd || !adUnitId) {
        resolve({ completed: false, reason: '广告位筹备中，请等待自然恢复或稍后再试' });
        return;
      }

      let videoAd = this.adCache.get(adUnitId);
      if (!videoAd) {
        videoAd = wx.createRewardedVideoAd({ adUnitId });
        this.adCache.set(adUnitId, videoAd);
      }

      const handleClose = (res: { isEnded?: boolean } | undefined) => {
        videoAd.offClose(handleClose);
        videoAd.offError(handleError);
        const ended = !res || !!res.isEnded;
        resolve({
          completed: ended,
          reason: ended ? undefined : '需完整观看激励视频后才能获得本次补给'
        });
      };

      const handleError = () => {
        videoAd.offClose(handleClose);
        videoAd.offError(handleError);
        resolve({ completed: false, reason: '暂无可播放广告，请稍后再试' });
      };

      videoAd.onClose(handleClose);
      videoAd.onError(handleError);
      videoAd.show().catch(() => {
        videoAd.load().then(() => videoAd.show()).catch(() => handleError());
      });
    });
  }

  /** 中性自然分享：不检测群聊、不发放任何奖励（严防诱导分享） */
  shareNeutral(title: string, query = ''): Promise<ShareResult> {
    return new Promise((resolve) => {
      if (typeof wx !== 'undefined' && wx.shareAppMessage) {
        wx.shareAppMessage({ title, query });
        resolve({ invoked: true, message: '已唤起微信分享，欢迎邀请好友体验！' });
      } else {
        resolve({ invoked: false, message: '当前环境不支持转发分享' });
      }
    });
  }

  /** 微信好友榜开放数据域上报（仅上传最高波次与段位，不涉及地理位置） */
  reportFriendRankScore(bestWave: number, rankIndex: number, stars: number): void {
    if (typeof wx === 'undefined') return;
    try {
      wx.setUserCloudStorage?.({
        KVDataList: [
          { key: 'bestWave', value: String(bestWave) },
          { key: 'rankScore', value: String(rankIndex * 1000 + stars) }
        ]
      });
      wx.getOpenDataContext?.()?.postMessage?.({
        type: 'UPDATE_FRIEND_RANK',
        bestWave,
        rankIndex,
        stars
      });
    } catch {
      // ignore if open data context is not configured yet
    }
  }

  vibrateShort(type: 'light' | 'medium' | 'heavy' = 'light'): void {
    try {
      wx?.vibrateShort?.({ type });
    } catch {
      // ignore
    }
  }

  copyText(text: string): Promise<boolean> {
    return new Promise((resolve) => {
      if (typeof wx !== 'undefined' && wx.setClipboardData) {
        wx.setClipboardData({
          data: text,
          success: () => resolve(true),
          fail: () => resolve(false)
        });
      } else {
        resolve(false);
      }
    });
  }

  onLifecycle(onHide: () => void, onShow: () => void): void {
    if (typeof wx === 'undefined') return;
    wx.onHide?.(onHide);
    wx.onShow?.(onShow);
  }

  getViewportSize(): { width: number; height: number; dpr: number; safeTop: number } {
    if (typeof wx !== 'undefined') {
      const info = wx.getWindowInfo?.() || wx.getSystemInfoSync?.();
      const menuRect = wx.getMenuButtonBoundingClientRect?.();
      const safeTop = menuRect?.bottom
        ? Math.max(0, menuRect.bottom + 6)
        : (info?.safeArea?.top || info?.statusBarHeight || 0);
      if (info) {
        return {
          width: info.windowWidth || 375,
          height: info.windowHeight || 667,
          dpr: Math.min(2, info.pixelRatio || 2),
          safeTop
        };
      }
    }
    return { width: 375, height: 667, dpr: 2, safeTop: 0 };
  }
}
