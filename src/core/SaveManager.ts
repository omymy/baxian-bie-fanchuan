import {
  AD_SLOTS,
  ARTIFACT_DEFS,
  RANK_DEFS,
  STAMINA_COST_PER_GAME,
  STAMINA_REGEN_SEC
} from '../config/monetization';
import { IMMORTAL_UNIT_IDS, UNIT_DEFS } from '../config/units';
import type { IPlatform } from '../platform/IPlatform';
import type { AdSlotId, ImmortalUnitId, PlayerSave, RankDef } from './types';

const SAVE_KEY = 'baxian_bie_fanchuan_save_v1';

function todayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function emptyImmortalMap(): Record<ImmortalUnitId, number> {
  return { lv: 0, li: 0, he: 0, zhong: 0, zhang: 0, han: 0, lan: 0, cao: 0 };
}

export class SaveManager {
  data: PlayerSave;
  private platform: IPlatform;

  constructor(platform: IPlatform) {
    this.platform = platform;
    this.data = this.load();
    this.syncLoginAndStamina();
  }

  private createDefault(): PlayerSave {
    const today = todayStr();
    return {
      uid: String(108118400000 + Math.floor(Math.random() * 899999)),
      nickname: '本机仙师',
      privacyAccepted: false,
      tutorialDone: false,
      rankIndex: 0,
      stars: 1,
      winStreak: 0,
      totalWins: 0,
      totalGames: 0,
      meritCoins: 180,
      stamina: 25,
      maxStamina: 30,
      lastStaminaTs: Date.now(),
      firstLoginDate: today,
      loginDays: 1,
      lastLoginDate: today,
      earlyArtifactAds: 0,
      artifactsUnlocked: false,
      artifacts: emptyImmortalMap(),
      artifactShards: emptyImmortalMap(),
      unlockedHeroes: ['lv', 'li', 'he', 'zhong'],
      hiddenDragonSlain: false,
      dailyAdDate: today,
      dailyAdCounts: {},
      bestWave: 0,
      completedChallenges: [],
      settings: {
        showDamage: true,
        smoothMode: false,
        musicVol: 0.55,
        sfxVol: 0.78
      }
    };
  }

  private load(): PlayerSave {
    const def = this.createDefault();
    const raw = this.platform.getStorage(SAVE_KEY);
    if (!raw) return def;
    try {
      const parsed = JSON.parse(raw) as Partial<PlayerSave>;
      return {
        ...def,
        ...parsed,
        artifacts: { ...emptyImmortalMap(), ...(parsed.artifacts || {}) },
        artifactShards: { ...emptyImmortalMap(), ...(parsed.artifactShards || {}) },
        settings: { ...def.settings, ...(parsed.settings || {}) }
      };
    } catch {
      return def;
    }
  }

  save(): void {
    this.platform.setStorage(SAVE_KEY, JSON.stringify(this.data));
  }

  /** 设置页合规功能：彻底重置本地存档（保留隐私已同意状态） */
  resetLocalSave(): void {
    const privacy = this.data.privacyAccepted;
    this.platform.removeStorage(SAVE_KEY);
    this.data = this.createDefault();
    this.data.privacyAccepted = privacy;
    this.save();
  }

  syncLoginAndStamina(): void {
    const today = todayStr();
    if (this.data.lastLoginDate !== today) {
      this.data.loginDays += 1;
      this.data.lastLoginDate = today;
    }
    if (this.data.loginDays >= 3 || this.data.earlyArtifactAds >= 3) {
      this.data.artifactsUnlocked = true;
    }
    if (this.data.dailyAdDate !== today) {
      this.data.dailyAdDate = today;
      this.data.dailyAdCounts = {};
    }
    this.syncUnlockedHeroes();
    this.refreshStamina();
    this.save();
  }

  refreshStamina(): void {
    const now = Date.now();
    if (this.data.stamina >= this.data.maxStamina) {
      this.data.lastStaminaTs = now;
      return;
    }
    const elapsedSec = Math.max(0, Math.floor((now - this.data.lastStaminaTs) / 1000));
    const gained = Math.floor(elapsedSec / STAMINA_REGEN_SEC);
    if (gained > 0) {
      this.data.stamina = Math.min(this.data.maxStamina, this.data.stamina + gained);
      this.data.lastStaminaTs = this.data.stamina >= this.data.maxStamina
        ? now
        : this.data.lastStaminaTs + gained * STAMINA_REGEN_SEC * 1000;
      this.save();
    }
  }

  getNextStaminaSec(): number {
    if (this.data.stamina >= this.data.maxStamina) return 0;
    const elapsed = Math.floor((Date.now() - this.data.lastStaminaTs) / 1000);
    return Math.max(1, STAMINA_REGEN_SEC - (elapsed % STAMINA_REGEN_SEC));
  }

  consumeStamina(amount = STAMINA_COST_PER_GAME): boolean {
    this.refreshStamina();
    if (this.data.stamina < amount) return false;
    if (this.data.stamina >= this.data.maxStamina) {
      this.data.lastStaminaTs = Date.now();
    }
    this.data.stamina -= amount;
    this.save();
    return true;
  }

  addStamina(amount: number): void {
    this.data.stamina = Math.min(99, this.data.stamina + amount);
    this.save();
  }

  getRankDef(): RankDef {
    return RANK_DEFS[Math.min(RANK_DEFS.length - 1, Math.max(0, this.data.rankIndex))];
  }

  syncUnlockedHeroes(): void {
    for (const id of IMMORTAL_UNIT_IDS) {
      if (UNIT_DEFS[id].unlockRankIndex <= this.data.rankIndex && !this.data.unlockedHeroes.includes(id)) {
        this.data.unlockedHeroes.push(id);
      }
    }
  }

  recordMatchResult(won: boolean, bestWave: number, meritEarned: number, starShielded = false): { starDelta: number; rankChanged: number } {
    this.data.totalGames += 1;
    this.data.bestWave = Math.max(this.data.bestWave, bestWave);
    this.data.meritCoins += meritEarned;

    let starDelta = 0;
    let rankChanged = 0;
    const rankDef = this.getRankDef();

    if (won) {
      this.data.totalWins += 1;
      this.data.winStreak += 1;
      starDelta = this.data.winStreak >= 3 ? 2 : 1;
      this.data.stars += starDelta;
      if (this.data.rankIndex < RANK_DEFS.length - 1 && this.data.stars >= rankDef.maxStars) {
        this.data.stars -= rankDef.maxStars;
        this.data.rankIndex += 1;
        rankChanged = 1;
        this.syncUnlockedHeroes();
      }
    } else {
      this.data.winStreak = 0;
      if (!starShielded && this.data.rankIndex >= 2) {
        if (this.data.stars > 0) {
          this.data.stars -= 1;
          starDelta = -1;
        } else if (this.data.rankIndex > 2) {
          this.data.rankIndex -= 1;
          this.data.stars = RANK_DEFS[this.data.rankIndex].maxStars - 1;
          starDelta = -1;
          rankChanged = -1;
        }
      }
    }
    this.save();
    this.platform.reportFriendRankScore(this.data.bestWave, this.data.rankIndex, this.data.stars);
    return { starDelta, rankChanged };
  }

  canWatchAd(slotId: AdSlotId): boolean {
    this.syncLoginAndStamina();
    const count = this.data.dailyAdCounts[slotId] ?? 0;
    return count < AD_SLOTS[slotId].dailyLimit;
  }

  getRemainingAdCount(slotId: AdSlotId): number {
    const count = this.data.dailyAdCounts[slotId] ?? 0;
    return Math.max(0, AD_SLOTS[slotId].dailyLimit - count);
  }

  recordAdWatched(slotId: AdSlotId): void {
    this.syncLoginAndStamina();
    this.data.dailyAdCounts[slotId] = (this.data.dailyAdCounts[slotId] ?? 0) + 1;
    this.save();
  }

  getArtifactBonus(id: ImmortalUnitId): { atkBonus: number; spdBonus: number } {
    const lv = this.data.artifacts[id] ?? 0;
    const def = ARTIFACT_DEFS[id];
    return {
      atkBonus: lv * def.atkBonusPerLv,
      spdBonus: lv * def.spdBonusPerLv
    };
  }

  upgradeArtifact(id: ImmortalUnitId): { ok: boolean; reason?: string } {
    const def = ARTIFACT_DEFS[id];
    const lv = this.data.artifacts[id] ?? 0;
    if (lv >= def.maxLevel) return { ok: false, reason: '已达满级' };
    const cost = Math.round(def.baseCost * (1 + lv * 0.65));
    if (this.data.meritCoins < cost) return { ok: false, reason: `功德币不足（需 ${cost}）` };
    this.data.meritCoins -= cost;
    this.data.artifacts[id] = lv + 1;
    this.save();
    return { ok: true };
  }

  getWinRateText(): string {
    if (this.data.totalGames === 0) return '0.0%';
    return `${((this.data.totalWins / this.data.totalGames) * 100).toFixed(1)}%`;
  }
}
