import { SoundManager } from './audio/SoundManager';
import { CHALLENGE_STAGES, MAP_DEFS } from './config/maps';
import { STAMINA_COST_PER_GAME } from './config/monetization';
import { IMMORTAL_UNIT_IDS } from './config/units';
import { GameEngine, type MatchResult } from './core/GameEngine';
import { SaveManager } from './core/SaveManager';
import type { AdSlotId, GameMode, ImmortalUnitId, MapId, ModalState, ScreenState, UnitId } from './core/types';
import { InputController, type PointerEventData } from './input/InputController';
import type { AdResult, IPlatform } from './platform/IPlatform';
import { BattleRenderer, type DragState } from './render/BattleRenderer';
import {
  ALTAR_RECT,
  BATTLE_PROB_BTN_RECT,
  BATTLE_WEATHER_RECT,
  benchSlotRect,
  drawInkPanel,
  FONT_UI,
  LOGICAL_H,
  LOGICAL_W,
  PAUSE_BTN_RECT,
  pointInRect,
  RECRUIT_BTN_RECT,
  type ScreenBleed,
  SPEED_BTN_RECT,
  THUNDER_AD_BTN_RECT,
  updateBattleLayout,
  ZERO_BLEED
} from './render/InkArt';
import { VfxSystem } from './render/VfxSystem';
import { HomeRenderer, type HitZone } from './ui/HomeRenderer';
import { ModalRenderer } from './ui/ModalRenderer';

export class GameApp {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private platform: IPlatform;
  readonly save: SaveManager;
  private sound = new SoundManager();
  private input: InputController;

  private homeRenderer = new HomeRenderer();
  private battleRenderer = new BattleRenderer();
  private modalRenderer = new ModalRenderer();
  private vfx = new VfxSystem();

  private screen: ScreenState = 'home';
  private modal: ModalState = 'none';
  private selectedMap: MapId = 'penglai';
  private codexTab: 'units' | 'synergies' = 'units';
  private inspectUnit: { unitId: UnitId; level: number; col?: number; row?: number; fromCodex?: boolean } | null = null;
  private confirmResetSave = false;

  private engine: GameEngine | null = null;
  private lastMode: GameMode = 'ranked';
  private lastChallengeStage?: number;
  private lastResult: MatchResult | null = null;
  private lastStarDelta = 0;
  private resultLootDoubled = false;
  private resultStarShielded = false;

  // Matching transition state (explicit AI opponents + seamless dual-banner curtain reveal)
  private matchTimer = 0;
  private battleCurtainTimer = 0;
  private matchOpponentName = '';
  private matchOpponentWinRate = '';
  private pendingTrialAllHeroes = false;

  private reviveCountdown = 6.0;

  private simAd: {
    slotId: AdSlotId;
    remaining: number;
    confirmAbort: boolean;
    resolve: (r: AdResult) => void;
    prevModal: ModalState;
  } | null = null;

  private drag: DragState = { active: false, source: null, x: 0, y: 0, overAltar: false };
  private activeHits: HitZone[] = [];

  private toast: { text: string; timer: number } | null = null;
  private time = 0;
  private lastFrameTs = 0;
  private rafId = 0;
  private wxScale = 1;
  private wxOffsetX = 0;
  private wxOffsetY = 0;
  private wxDpr = 1;
  private bleed: ScreenBleed = ZERO_BLEED;

  constructor(canvas: HTMLCanvasElement, platform: IPlatform) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.platform = platform;
    this.save = new SaveManager(platform);
    this.sound.setVolumes(this.save.data.settings.musicVol, this.save.data.settings.sfxVol);
    this.vfx.smoothMode = this.save.data.settings.smoothMode;

    this.modal = this.save.data.privacyAccepted ? 'notice' : 'privacy';

    this.input = new InputController(canvas);
    this.bindInput();
    this.resize();

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('resize', () => this.resize());
    }
    this.platform.onLifecycle(
      () => {
        if (this.screen === 'battle' && this.engine && !this.engine.finished && this.modal === 'none') {
          this.engine.paused = true;
          this.modal = 'pause';
        }
      },
      () => {
        this.save.refreshStamina();
      }
    );
  }

  start(): void {
    this.lastFrameTs = Date.now();
    this.sound.setBgm('home');
    const loop = () => {
      const now = Date.now();
      const dt = Math.min(0.05, Math.max(0, (now - this.lastFrameTs) / 1000));
      this.lastFrameTs = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.rafId);
  }

  resize(): void {
    const vp = this.platform.getViewportSize();
    const aspect = LOGICAL_W / LOGICAL_H;

    if (this.platform.env === 'wechat') {
      // Full-bleed edge-to-edge layout: ZERO black bars on any 16:9 / 19.5:9 / 20:9 / iPad screen!
      this.wxDpr = vp.dpr;
      this.canvas.width = Math.round(vp.width * vp.dpr);
      this.canvas.height = Math.round(vp.height * vp.dpr);
      const scale = Math.min(vp.width / LOGICAL_W, vp.height / LOGICAL_H);
      this.wxScale = scale;

      const totalExtraX = Math.max(0, vp.width / scale - LOGICAL_W);
      const totalExtraY = Math.max(0, vp.height / scale - LOGICAL_H);
      const safeTopLogical = vp.safeTop / (scale || 1);

      // Push core 720x1280 layout cleanly below WeChat native capsule while centering nicely
      const bleedTop = totalExtraY > 0
        ? Math.min(totalExtraY, Math.max(safeTopLogical, totalExtraY * 0.48))
        : 0;
      const bleedBottom = Math.max(0, totalExtraY - bleedTop);
      const bleedSide = totalExtraX / 2;

      this.bleed = { top: bleedTop, bottom: bleedBottom, left: bleedSide, right: bleedSide };
      updateBattleLayout(this.bleed, safeTopLogical);
      this.wxOffsetX = bleedSide * scale;
      this.wxOffsetY = bleedTop * scale;
      this.input.setWeChatTransform({
        offsetX: this.wxOffsetX,
        offsetY: this.wxOffsetY,
        scale: this.wxScale
      });
      return;
    }

    this.bleed = ZERO_BLEED;
    updateBattleLayout(ZERO_BLEED, 0);

    let cssW = vp.width;
    let cssH = vp.height;
    if (vp.width / vp.height > aspect) {
      cssH = vp.height;
      cssW = Math.round(vp.height * aspect);
    } else {
      cssW = vp.width;
      cssH = Math.round(vp.width / aspect);
    }
    if (this.canvas.style) {
      this.canvas.style.width = `${cssW}px`;
      this.canvas.style.height = `${cssH}px`;
    }
    this.canvas.width = Math.round(LOGICAL_W * vp.dpr);
    this.canvas.height = Math.round(LOGICAL_H * vp.dpr);
    this.ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
  }

  showToast(text: string, duration = 2.0): void {
    this.toast = { text, timer: duration };
  }

  private bindInput(): void {
    this.input.onDown = (p) => {
      this.sound.unlock();
      if (this.screen === 'battle' && this.modal === 'none' && this.engine && !this.engine.paused) {
        this.tryStartDrag(p);
      }
    };

    this.input.onMove = (p, isDragging) => {
      if (this.drag.source) {
        this.drag.active = isDragging;
        this.drag.x = p.x;
        this.drag.y = p.y;
        this.drag.overAltar = pointInRect(p.x, p.y, ALTAR_RECT);
      }
    };

    this.input.onUp = (p, wasTap) => {
      if (this.drag.source) {
        if (this.drag.active && !wasTap) {
          this.finishDrag(p);
          return;
        }
        const src = this.drag.source;
        this.drag = { active: false, source: null, x: 0, y: 0, overAltar: false };
        if (src.kind === 'board') {
          this.inspectUnit = { unitId: src.unit.unitId, level: src.unit.level, col: src.col, row: src.row };
          this.modal = 'unit_info';
          this.sound.play('click');
          return;
        }
        if (src.kind === 'bench' && src.item.kind === 'unit') {
          this.inspectUnit = { unitId: src.item.unitId, level: src.item.level };
          this.modal = 'unit_info';
          this.sound.play('click');
          return;
        }
      }

      if (wasTap) {
        this.handleTap(p);
      }
    };
  }

  private tryStartDrag(p: PointerEventData): void {
    if (!this.engine) return;
    const board = this.engine.playerBoard;

    for (let i = 0; i < 6; i++) {
      const sr = benchSlotRect(i);
      if (pointInRect(p.x, p.y, sr)) {
        const item = board.bench[i];
        if (item) {
          this.drag = { active: false, source: { kind: 'bench', idx: i, item }, x: p.x, y: p.y, overAltar: false };
        }
        return;
      }
    }

    const cell = this.battleRenderer.screenToCell(false, p.x, p.y);
    if (cell) {
      const u = board.getUnitAt(cell.col, cell.row);
      if (u) {
        this.drag = { active: false, source: { kind: 'board', col: cell.col, row: cell.row, unit: u }, x: p.x, y: p.y, overAltar: false };
      }
    }
  }

  private finishDrag(p: PointerEventData): void {
    const src = this.drag.source;
    this.drag = { active: false, source: null, x: 0, y: 0, overAltar: false };
    if (!src || !this.engine) return;
    const board = this.engine.playerBoard;

    if (pointInRect(p.x, p.y, ALTAR_RECT)) {
      const refund = src.kind === 'board'
        ? board.recycleUnit({ kind: 'board', col: src.col, row: src.row })
        : board.recycleUnit({ kind: 'bench', idx: src.idx });
      if (refund > 0) {
        this.sound.play('kill');
        this.showToast(`化丹回收 +${refund} 仙丹`);
      }
      return;
    }

    const cell = this.battleRenderer.screenToCell(false, p.x, p.y);
    if (cell) {
      if (src.kind === 'bench') {
        const res = board.applyBenchToBoard(src.idx, cell.col, cell.row);
        if (res.action !== 'none') {
          this.platform.vibrateShort(res.action === 'merge' ? 'medium' : 'light');
          this.engine.handlePlayerPostAction(
            res.action,
            cell.col,
            cell.row,
            res.mergedLevel,
            res.newlyActivated,
            res.triggerEightUlt
          );
        } else if (src.item.kind === 'lotus') {
          this.showToast('请将填海莲拖到与白地相邻的青绿海面！');
        }
      } else {
        const res = board.applyBoardToBoard(src.col, src.row, cell.col, cell.row);
        if (res.action !== 'none') {
          this.platform.vibrateShort(res.action === 'merge' ? 'medium' : 'light');
          this.engine.handlePlayerPostAction(
            res.action,
            cell.col,
            cell.row,
            res.mergedLevel,
            res.newlyActivated,
            res.triggerEightUlt
          );
        }
      }
      return;
    }

    for (let i = 0; i < 6; i++) {
      if (pointInRect(p.x, p.y, benchSlotRect(i))) {
        if (src.kind === 'bench') {
          const res = board.applyBenchToBench(src.idx, i);
          if (res.action === 'merge') {
            this.sound.play('merge', res.mergedLevel ?? 2);
            this.platform.vibrateShort('medium');
          } else if (res.action === 'swap') {
            this.sound.play('place');
          }
        } else {
          if (board.applyBoardToBench(src.col, src.row, i)) {
            this.sound.play('place');
          }
        }
        return;
      }
    }
  }

  private handleTap(p: PointerEventData): void {
    if (this.modal !== 'none') {
      for (let i = this.activeHits.length - 1; i >= 0; i--) {
        const h = this.activeHits[i];
        if (pointInRect(p.x, p.y, h.rect)) {
          this.dispatchAction(h.id, h.payload);
          return;
        }
      }
      return;
    }

    if (this.screen === 'battle' && this.engine) {
      if (pointInRect(p.x, p.y, PAUSE_BTN_RECT)) {
        this.sound.play('click');
        this.engine.paused = true;
        this.modal = 'pause';
        return;
      }
      if (pointInRect(p.x, p.y, SPEED_BTN_RECT)) {
        this.sound.play('click');
        if (this.engine.tutorialStep !== 'none' && this.engine.tutorialStep !== 'done') {
          this.showToast('完成前 4 步新手引导后即可开启 ×2 倍速！');
        } else {
          const spd = this.engine.toggleSpeed();
          this.showToast(spd === 2 ? '已开启 ×2 二倍速畅刷！' : '已切回 ×1 常速微操');
        }
        return;
      }
      if (pointInRect(p.x, p.y, BATTLE_WEATHER_RECT)) {
        this.sound.play('click');
        this.showToast(`当前海域天象：${this.engine.waveConfig.weatherLabel}`);
        return;
      }
      if (pointInRect(p.x, p.y, BATTLE_PROB_BTN_RECT)) {
        this.sound.play('click');
        this.engine.paused = true;
        this.modal = 'probability';
        return;
      }
      if (pointInRect(p.x, p.y, RECRUIT_BTN_RECT)) {
        const res = this.engine.playerRecruit(false, false);
        if (!res.ok && res.reason) {
          this.showToast(res.reason);
        } else {
          this.platform.vibrateShort('light');
        }
        return;
      }
      const adOffer = this.engine.getBenchAdOffer();
      if (adOffer && pointInRect(p.x, p.y, benchSlotRect(5))) {
        this.triggerRewardedAd(adOffer, () => {
          if (adOffer === 'bench_lotus_x2') this.engine?.grantAdLotusX2();
          else this.engine?.grantAdFreeRecruit();
        });
        return;
      }
      if (this.engine.shouldShowThunderAd() && pointInRect(p.x, p.y, THUNDER_AD_BTN_RECT)) {
        this.triggerRewardedAd('thunder_upgrade', () => {
          this.engine?.grantAdThunderUpgrade();
        });
        return;
      }
      return;
    }

    for (let i = this.activeHits.length - 1; i >= 0; i--) {
      const h = this.activeHits[i];
      if (pointInRect(p.x, p.y, h.rect)) {
        this.dispatchAction(h.id, h.payload);
        return;
      }
    }
  }

  private dispatchAction(id: string, payload?: unknown): void {
    this.sound.play('click');
    if (id !== 'reset_local_save') {
      this.confirmResetSave = false;
    }

    switch (id) {
      case 'close_modal':
        if (this.modal === 'unit_info' && this.inspectUnit?.fromCodex) {
          this.inspectUnit = null;
          this.modal = 'codex';
          break;
        }
        this.inspectUnit = null;
        this.modal = 'none';
        if (this.screen === 'battle' && this.engine && !this.engine.awaitingRevive) {
          this.engine.paused = false;
        }
        break;
      case 'inspect_codex_unit':
        this.inspectUnit = { unitId: payload as UnitId, level: 1, fromCodex: true };
        this.modal = 'unit_info';
        break;
      case 'privacy_accept':
        this.save.data.privacyAccepted = true;
        this.save.save();
        this.modal = 'notice';
        break;
      case 'open_notice': this.modal = 'notice'; break;
      case 'open_privacy': this.modal = 'privacy'; break;
      case 'open_probability': this.modal = 'probability'; break;
      case 'open_settings': this.confirmResetSave = false; this.modal = 'settings'; break;
      case 'open_stamina': this.save.refreshStamina(); this.modal = 'stamina'; break;
      case 'open_leaderboard': this.modal = 'leaderboard'; break;
      case 'open_codex': this.modal = 'codex'; break;
      case 'open_artifacts': this.modal = 'artifacts'; break;
      case 'open_coop': this.modal = 'coop'; break;
      case 'open_maps': this.modal = 'maps'; break;

      case 'toggle_damage':
        this.save.data.settings.showDamage = !this.save.data.settings.showDamage;
        this.save.save();
        break;
      case 'toggle_smooth':
        this.save.data.settings.smoothMode = !this.save.data.settings.smoothMode;
        this.vfx.smoothMode = this.save.data.settings.smoothMode;
        this.save.save();
        break;
      case 'cycle_music': {
        const vals = [0, 0.25, 0.55, 0.85, 1.0];
        const cur = this.save.data.settings.musicVol;
        const next = vals.find(v => v > cur + 0.05) ?? 0;
        this.save.data.settings.musicVol = next;
        this.sound.setVolumes(next, this.save.data.settings.sfxVol);
        this.save.save();
        break;
      }
      case 'cycle_sfx': {
        const vals = [0, 0.3, 0.65, 1.0];
        const cur = this.save.data.settings.sfxVol;
        const next = vals.find(v => v > cur + 0.05) ?? 0;
        this.save.data.settings.sfxVol = next;
        this.sound.setVolumes(this.save.data.settings.musicVol, next);
        this.save.save();
        break;
      }
      case 'copy_uid':
        this.platform.copyText(this.save.data.uid).then(() => this.showToast('UID 已复制到剪贴板！'));
        break;
      case 'reset_tutorial':
        this.save.data.tutorialDone = false;
        this.save.save();
        this.modal = 'none';
        this.showToast('已重置！下一局将重新开启新手教学');
        break;
      case 'reset_local_save':
        if (!this.confirmResetSave) {
          this.confirmResetSave = true;
          this.showToast('再次点击按钮将永久清空本机存档！');
        } else {
          this.confirmResetSave = false;
          this.save.resetLocalSave();
          this.sound.setVolumes(this.save.data.settings.musicVol, this.save.data.settings.sfxVol);
          this.vfx.smoothMode = this.save.data.settings.smoothMode;
          this.selectedMap = 'penglai';
          this.modal = 'none';
          this.showToast('本地存档已重置为初始状态！');
        }
        break;

      case 'codex_tab_units': this.codexTab = 'units'; break;
      case 'codex_tab_synergies': this.codexTab = 'synergies'; break;

      case 'select_map':
        this.selectedMap = payload as MapId;
        this.showToast(`已切换海域：${MAP_DEFS[this.selectedMap].name}`);
        break;

      case 'start_ranked':
        this.beginMatchFlow('ranked');
        break;
      case 'start_coop':
        this.modal = 'none';
        this.beginMatchFlow('coop');
        break;
      case 'start_challenge':
        this.modal = 'none';
        this.beginMatchFlow('challenge', payload as number);
        break;

      case 'matching_trial_ad':
        if (!this.pendingTrialAllHeroes) {
          this.triggerRewardedAd('trial_immortal', () => {
            this.pendingTrialAllHeroes = true;
            this.showToast('本局随机招募池已解锁全部八仙！');
          });
        }
        break;

      case 'ad_stamina_refill':
        this.triggerRewardedAd('stamina_refill', () => {
          this.save.addStamina(10);
          this.showToast('体魄充盈！已获得 +10 体力');
        });
        break;

      // Neutral non-incentivized shares (ZERO rewards per 1.0.0 compliance)
      case 'coop_invite_share':
        this.platform.shareNeutral('水墨汉字合成塔防《八仙别翻船》，快来体验八仙神通共鸣！').then(res => {
          this.showToast(res.message);
        });
        break;
      case 'lb_share_neutral':
        this.platform.shareNeutral(`我在《八仙别翻船》最高坚守至第 ${this.save.data.bestWave} 波，快来好友榜切磋！`).then(res => {
          this.showToast(res.message);
        });
        break;
      case 'result_share_neutral':
        this.platform.shareNeutral(`刚在《八仙别翻船》坚持到第 ${this.lastResult?.waveReached ?? 1} 波，水墨汉字合成塔防超解压！`).then(res => {
          this.showToast(res.message);
        });
        break;

      case 'ad_unlock_artifact_early':
        this.triggerRewardedAd('unlock_artifact_early', () => {
          this.save.data.earlyArtifactAds += 1;
          if (this.save.data.earlyArtifactAds >= 3) {
            this.save.data.artifactsUnlocked = true;
            this.showToast('恭喜！八仙法宝阁已提前启封！');
          } else {
            this.showToast(`加速成功（${this.save.data.earlyArtifactAds}/3）`);
          }
          this.save.save();
        });
        break;

      case 'ad_artifact_forge':
        this.triggerRewardedAd('artifact_forge', () => {
          this.save.data.meritCoins += 120;
          this.save.save();
          this.showToast('铸宝赐福：获得 +120 功德币！');
        });
        break;

      case 'upgrade_artifact': {
        const res = this.save.upgradeArtifact(payload as ImmortalUnitId);
        if (res.ok) {
          this.sound.play('merge', 4);
          this.showToast('法宝锻造升级成功！');
        } else if (res.reason) {
          this.showToast(res.reason);
        }
        break;
      }

      case 'pause_resume':
        this.modal = 'none';
        if (this.engine) this.engine.paused = false;
        break;
      case 'pause_surrender':
        this.modal = 'none';
        this.engine?.surrender();
        break;

      case 'ad_boat_revive':
        this.triggerRewardedAd('boat_revive', () => {
          this.modal = 'none';
          this.engine?.grantAdBoatRevive();
        });
        break;
      case 'decline_revive':
        this.modal = 'none';
        this.engine?.declineRevive();
        break;

      case 'result_double_loot_ad':
        this.triggerRewardedAd('double_loot', () => {
          if (this.lastResult && !this.resultLootDoubled) {
            this.resultLootDoubled = true;
            this.save.data.meritCoins += this.lastResult.meritEarned;
            this.save.save();
            this.showToast(`双倍到账！额外获得 +${this.lastResult.meritEarned} 功德币`);
          }
        });
        break;
      case 'result_star_shield_ad':
        this.triggerRewardedAd('star_shield', () => {
          if (!this.resultStarShielded && this.lastStarDelta < 0) {
            this.resultStarShielded = true;
            this.save.data.stars += 1;
            this.lastStarDelta = 0;
            this.save.save();
            this.showToast('渡劫保星符生效，已返还段位星！');
          }
        });
        break;

      case 'result_home':
        this.screen = 'home';
        this.engine = null;
        this.sound.setBgm('home');
        break;
      case 'result_again':
        this.beginMatchFlow(this.lastMode, this.lastChallengeStage);
        break;

      case 'sim_ad_close':
        if (!this.simAd) break;
        if (this.simAd.remaining <= 0) {
          const done = this.simAd;
          this.simAd = null;
          this.modal = done.prevModal;
          done.resolve({ completed: true });
        } else {
          this.simAd.confirmAbort = true;
        }
        break;
      case 'sim_ad_continue':
        if (this.simAd) this.simAd.confirmAbort = false;
        break;
      case 'sim_ad_abort':
        if (this.simAd) {
          const ab = this.simAd;
          this.simAd = null;
          this.modal = ab.prevModal;
          ab.resolve({ completed: false, reason: '需完整观看激励视频才能领取奖励' });
        }
        break;
    }
  }

  private triggerRewardedAd(slotId: AdSlotId, onReward: () => void): void {
    if (!this.save.canWatchAd(slotId)) {
      this.showToast('该补给今日已达上限，明天再来哦~');
      return;
    }

    const wasBattle = this.screen === 'battle' && this.engine;
    if (wasBattle) this.engine!.paused = true;

    this.platform
      .showRewardedAd(slotId, (sId, resolve) => {
        this.simAd = {
          slotId: sId,
          remaining: 4.0,
          confirmAbort: false,
          resolve,
          prevModal: this.modal === 'ad_player' ? 'none' : this.modal
        };
        this.modal = 'ad_player';
      })
      .then((res) => {
        if (res.completed) {
          this.save.recordAdWatched(slotId);
          onReward();
        } else if (res.reason) {
          this.showToast(res.reason);
        }
        if (wasBattle && this.modal === 'none' && this.engine && !this.engine.awaitingRevive) {
          this.engine.paused = false;
        }
      });
  }

  private beginMatchFlow(mode: GameMode, challengeStage?: number): void {
    if (!this.save.consumeStamina(STAMINA_COST_PER_GAME)) {
      this.showToast('体力不足（每局需 5 体力），可等待恢复或观看激励视频补充！');
      this.modal = 'stamina';
      return;
    }
    this.lastMode = mode;
    this.lastChallengeStage = challengeStage;
    this.pendingTrialAllHeroes = false;

    if (mode === 'challenge') {
      this.launchBattle(mode, challengeStage);
      return;
    }

    // Explicit AI opponent naming (never impersonates real players)
    this.screen = 'matching';
    this.matchTimer = 1.8;
    this.sound.setBgm('none');
    this.sound.play('match_vs');
    const aiNames = [
      'AI仙师 · 蓬莱剑客',
      'AI仙师 · 崂山道童',
      'AI仙师 · 纯阳弟子',
      'AI仙师 · 碧波散人',
      'AI仙师 · 丹霞真人',
      'AI仙师 · 东海隐士'
    ];
    this.matchOpponentName = mode === 'coop'
      ? '[AI] AI道友 · 东海助阵'
      : aiNames[Math.floor(Math.random() * aiNames.length)];
    this.matchOpponentWinRate = `${(29 + this.save.data.rankIndex * 7 + Math.random() * 14).toFixed(1)}%`;
  }

  private launchBattle(mode: GameMode, challengeStage?: number): void {
    const stageDef = challengeStage ? CHALLENGE_STAGES.find(c => c.stage === challengeStage) : undefined;
    const mapId = stageDef ? stageDef.mapId : this.selectedMap;
    const artBonuses = {} as Record<ImmortalUnitId, { atkBonus: number; spdBonus: number }>;
    for (const id of IMMORTAL_UNIT_IDS) {
      artBonuses[id] = this.save.getArtifactBonus(id);
    }

    this.vfx.clear();
    this.drag = { active: false, source: null, x: 0, y: 0, overAltar: false };

    const isTut = mode === 'ranked' && !this.save.data.tutorialDone;
    this.engine = new GameEngine(
      {
        mode,
        mapId,
        rankIndex: this.save.data.rankIndex,
        playerHeroes: this.save.data.unlockedHeroes.slice(),
        artifactBonuses: artBonuses,
        isTutorialMatch: isTut,
        challengeStage,
        opponentName: this.matchOpponentName || undefined,
        opponentWinRate: this.matchOpponentWinRate || undefined
      },
      {
        onSound: (sfx, lv) => this.sound.play(sfx, lv),
        onReviveOffer: () => {
          this.reviveCountdown = 6.0;
          this.modal = 'revive';
        },
        onFinished: (res) => this.handleMatchFinished(res)
      }
    );

    if (this.pendingTrialAllHeroes) {
      this.engine.trialAllHeroesActive = true;
    }

    const fromMatching = this.screen === 'matching';
    this.screen = 'battle';
    this.battleCurtainTimer = fromMatching ? 0.52 : 0;
    this.sound.setBgm('battle');
  }

  private handleMatchFinished(res: MatchResult): void {
    this.lastResult = res;
    this.resultLootDoubled = false;
    this.resultStarShielded = false;
    if (!this.save.data.tutorialDone && res.mode === 'ranked') {
      this.save.data.tutorialDone = true;
    }
    if (res.dragonKingSlain) {
      this.save.data.hiddenDragonSlain = true;
    }
    if (res.won && res.challengeStage && !this.save.data.completedChallenges.includes(res.challengeStage)) {
      this.save.data.completedChallenges.push(res.challengeStage);
    }

    if (res.mode === 'ranked') {
      const delta = this.save.recordMatchResult(res.won, res.waveReached, res.meritEarned);
      this.lastStarDelta = delta.starDelta;
    } else {
      this.save.data.meritCoins += res.meritEarned;
      this.save.data.bestWave = Math.max(this.save.data.bestWave, res.waveReached);
      this.save.save();
      this.platform.reportFriendRankScore(this.save.data.bestWave, this.save.data.rankIndex, this.save.data.stars);
      this.lastStarDelta = 0;
    }

    this.modal = 'none';
    this.screen = 'result';
    this.sound.setBgm('home');
  }

  private update(dt: number): void {
    this.time += dt;
    this.save.refreshStamina();

    if (this.battleCurtainTimer > 0) {
      this.battleCurtainTimer = Math.max(0, this.battleCurtainTimer - dt);
    }

    if (this.toast) {
      this.toast.timer -= dt;
      if (this.toast.timer <= 0) this.toast = null;
    }

    if (this.simAd && !this.simAd.confirmAbort) {
      this.simAd.remaining = Math.max(0, this.simAd.remaining - dt);
    }

    if (this.screen === 'matching' && this.modal === 'none') {
      this.matchTimer -= dt;
      if (this.matchTimer <= 0) {
        this.launchBattle(this.lastMode, this.lastChallengeStage);
      }
    }

    if (this.modal === 'revive') {
      this.reviveCountdown -= dt;
      if (this.reviveCountdown <= 0) {
        this.modal = 'none';
        this.engine?.declineRevive();
      }
    }

    if (this.screen === 'battle' && this.engine) {
      this.engine.step(dt);
      const events = this.engine.drainVfx();
      this.vfx.ingest(events, this.save.data.settings.showDamage);
      this.vfx.update(dt);
      if (!this.engine.paused && !this.engine.finished) {
        this.sound.setBgm(this.engine.waveConfig.boss || this.engine.playerBoard.boatHp <= 1 ? 'boss' : 'battle');
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    const isWebPreview = this.platform.env === 'web';

    if (!isWebPreview) {
      // Full-bleed transform without black bars or hard clip!
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.setTransform(
        this.wxScale * this.wxDpr,
        0,
        0,
        this.wxScale * this.wxDpr,
        this.wxOffsetX * this.wxDpr,
        this.wxOffsetY * this.wxDpr
      );
    } else {
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
    }

    let screenHits: HitZone[] = [];

    if (this.screen === 'home') {
      screenHits = this.homeRenderer.renderHome(ctx, this.save, this.selectedMap, this.time, isWebPreview, this.bleed);
    } else if (this.screen === 'matching') {
      screenHits = this.homeRenderer.renderMatching(
        ctx,
        this.save,
        this.matchOpponentName,
        this.matchOpponentWinRate,
        1 - Math.max(0, this.matchTimer) / 1.8,
        this.pendingTrialAllHeroes,
        this.bleed
      );
    } else if (this.screen === 'battle' && this.engine) {
      this.battleRenderer.render(ctx, this.engine, this.vfx, this.drag, this.time, isWebPreview, this.bleed);
      if (this.battleCurtainTimer > 0) {
        this.homeRenderer.renderMatchingCurtainOpen(
          ctx,
          this.save,
          this.matchOpponentName,
          this.matchOpponentWinRate,
          1 - this.battleCurtainTimer / 0.52,
          this.bleed
        );
      }
    } else if (this.screen === 'result' && this.lastResult) {
      screenHits = this.homeRenderer.renderResult(
        ctx,
        this.save,
        this.lastResult,
        this.lastStarDelta,
        this.resultLootDoubled,
        this.resultStarShielded,
        this.time,
        this.bleed
      );
    }

    if (this.modal !== 'none') {
      const modalHits = this.modalRenderer.render(ctx, {
        modal: this.modal,
        save: this.save,
        engine: this.engine,
        selectedMap: this.selectedMap,
        codexTab: this.codexTab,
        inspectUnit: this.inspectUnit,
        reviveCountdown: this.reviveCountdown,
        confirmResetSave: this.confirmResetSave,
        isWebPreview,
        bleed: this.bleed,
        simAd: this.simAd
          ? { slotId: this.simAd.slotId, remaining: this.simAd.remaining, confirmAbort: this.simAd.confirmAbort }
          : null,
        time: this.time
      });
      this.activeHits = modalHits;
    } else {
      this.activeHits = screenHits;
    }

    if (this.toast) {
      const alpha = Math.min(1, this.toast.timer * 2.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      const tw = Math.min(620, Math.max(240, this.toast.text.length * 21 + 56));
      drawInkPanel(ctx, (LOGICAL_W - tw) / 2, 200, tw, 52, {
        fill: 'rgba(26, 20, 16, 0.92)',
        stroke: '#FFE066',
        lineWidth: 2.5,
        r: 26,
        shadow: true,
        jitter: 0.2
      });
      ctx.fillStyle = '#FFF7DF';
      ctx.font = `bold 20px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.toast.text, LOGICAL_W / 2, 226);
      ctx.restore();
    }
  }
}
