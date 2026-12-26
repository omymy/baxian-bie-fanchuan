import type { AdSlotId } from '../core/types';

export interface AdResult {
  completed: boolean;
  reason?: string;
}

export interface ShareResult {
  invoked: boolean;
  message: string;
}

export interface IPlatform {
  readonly env: 'web' | 'wechat';
  getStorage(key: string): string | null;
  setStorage(key: string, value: string): void;
  removeStorage(key: string): void;
  showRewardedAd(slotId: AdSlotId, onStartSimulatedAd?: (slotId: AdSlotId, resolve: (r: AdResult) => void) => void): Promise<AdResult>;
  /** 1.0.0 合规中性分享：仅唤起自然分享，严禁发放任何游戏内奖励 */
  shareNeutral(title: string, query?: string): Promise<ShareResult>;
  /** 微信好友榜开放数据域分数同步（不涉及地理位置） */
  reportFriendRankScore(bestWave: number, rankIndex: number, stars: number): void;
  vibrateShort(type?: 'light' | 'medium' | 'heavy'): void;
  copyText(text: string): Promise<boolean>;
  onLifecycle(onHide: () => void, onShow: () => void): void;
  getViewportSize(): { width: number; height: number; dpr: number; safeTop: number };
}
