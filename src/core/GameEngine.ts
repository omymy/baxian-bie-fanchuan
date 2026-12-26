import { CHALLENGE_STAGES, MAP_DEFS } from '../config/maps';
import { RANK_DEFS } from '../config/monetization';
import { IMMORTAL_UNIT_IDS } from '../config/units';
import { getWaveConfig, type WaveConfig } from '../config/waves';
import { BoardState } from './BoardState';
import { onWaveStartPassives, spawnEnemyOnBoard, stepBoardCombat } from './CombatSystem';
import { OpponentAI } from './OpponentAI';
import type {
  EnemyId,
  GameMode,
  GameVfxEvent,
  ImmortalUnitId,
  LootItem,
  MapId
} from './types';

export interface MatchConfig {
  mode: GameMode;
  mapId: MapId;
  rankIndex: number;
  playerHeroes: ImmortalUnitId[];
  artifactBonuses: Record<ImmortalUnitId, { atkBonus: number; spdBonus: number }>;
  isTutorialMatch: boolean;
  challengeStage?: number;
  opponentName?: string;
  opponentWinRate?: string;
}

export interface MatchResult {
  won: boolean;
  surrendered: boolean;
  mode: GameMode;
  waveReached: number;
  durationSec: number;
  meritEarned: number;
  collectedLoot: LootItem[];
  dragonKingSlain: boolean;
  challengeStage?: number;
}

export type TutorialStep =
  | 'none'
  | 'click_recruit'
  | 'drag_lotus'
  | 'merge_jian'
  | 'place_lv_synergy'
  | 'done';

export class GameEngine {
  readonly config: MatchConfig;
  readonly playerBoard: BoardState;
  readonly opponentBoard: BoardState;
  readonly opponentAI: OpponentAI;
  readonly opponentName: string;
  readonly opponentWinRate: string;

  wave = 1;
  waveConfig: WaveConfig;
  static readonly INTRO_SAIL_DURATION = 5.8;
  static readonly TOTAL_PREP_DURATION = 11.2;
  introSailTimer = GameEngine.INTRO_SAIL_DURATION;
  prepTimer = GameEngine.TOTAL_PREP_DURATION; // 5.8s boat voyage + 5.4s deployment buffer (like 《赵云与阿斗》 0:02->0:14!)
  waveElapsed = 0;
  totalElapsed = 0;
  spawnedInWave = 0;
  spawnTimer = 0.8;
  bossSpawnedInWave = false;

  paused = false;
  speedMult: 1 | 2 = 1;
  finished = false;
  awaitingRevive = false;
  reviveUsed = false;
  lotusAdUsedThisMatch = false;
  freeRecruitAdUsedThisMatch = false;
  thunderAdUsedThisMatch = false;
  trialAllHeroesActive = false;

  dragonKingSlain = false;
  tutorialStep: TutorialStep = 'none';
  targetWaves = 0; // > 0 in Challenge mode

  private vfxQueue: GameVfxEvent[] = [];
  private onSound?: (sfx: string, level?: number) => void;
  private onFinishedCallback?: (res: MatchResult) => void;
  private onReviveOfferCallback?: () => void;

  constructor(
    config: MatchConfig,
    callbacks?: {
      onSound?: (sfx: string, level?: number) => void;
      onFinished?: (res: MatchResult) => void;
      onReviveOffer?: () => void;
    }
  ) {
    this.config = config;
    this.onSound = callbacks?.onSound;
    this.onFinishedCallback = callbacks?.onFinished;
    this.onReviveOfferCallback = callbacks?.onReviveOffer;

    const challenge = config.challengeStage
      ? CHALLENGE_STAGES.find(c => c.stage === config.challengeStage)
      : undefined;

    const startDan = challenge ? challenge.startDan : (config.isTutorialMatch ? 24 : 20);
    const boatHp = challenge ? challenge.boatHp : (config.mode === 'coop' ? 5 : 3);
    this.targetWaves = challenge ? challenge.targetWaves : 0;

    this.playerBoard = new BoardState(false, config.mapId, startDan, boatHp, config.artifactBonuses);
    this.opponentBoard = new BoardState(true, config.mapId, 20, config.mode === 'coop' ? 5 : 3);

    const rankDef = RANK_DEFS[Math.min(RANK_DEFS.length - 1, Math.max(0, config.rankIndex))];
    // Tutorial opponent is slightly gentler so player gets a thrilling first win
    const aiInterval = config.isTutorialMatch ? 3.1 : (config.mode === 'coop' ? 2.0 : rankDef.aiSpeedSec);
    const aiSkill = config.isTutorialMatch ? 0.38 : (config.mode === 'coop' ? 0.75 : rankDef.aiSkillLevel);
    const aiHeroes: ImmortalUnitId[] = IMMORTAL_UNIT_IDS.filter((_, idx) => idx <= Math.min(7, config.rankIndex + 3));
    this.opponentAI = new OpponentAI(aiInterval, aiSkill, aiHeroes);

    this.opponentName = config.opponentName ?? this.generateOpponentName(config.mode);
    this.opponentWinRate = config.opponentWinRate ?? `${(28 + config.rankIndex * 7 + Math.random() * 16).toFixed(1)}%`;

    this.waveConfig = getWaveConfig(1);
    if (config.isTutorialMatch) {
      this.tutorialStep = 'click_recruit';
    }
  }

  private generateOpponentName(mode: GameMode): string {
    if (mode === 'coop') return '[AI] AI道友 · 东海助阵';
    if (mode === 'challenge') return '[AI] AI妖将 · 东海镇守';
    const names = [
      'AI仙师 · 蓬莱剑客',
      'AI仙师 · 崂山道童',
      'AI仙师 · 纯阳弟子',
      'AI仙师 · 碧波散人',
      'AI仙师 · 丹霞真人',
      'AI仙师 · 东海隐士'
    ];
    return names[Math.floor(Math.random() * names.length)];
  }

  getActiveHeroPool(): ImmortalUnitId[] {
    if (this.trialAllHeroesActive) return IMMORTAL_UNIT_IDS.slice();
    return this.config.playerHeroes.length > 0 ? this.config.playerHeroes : ['lv', 'li', 'he', 'zhong'];
  }

  drainVfx(): GameVfxEvent[] {
    if (this.vfxQueue.length === 0) return [];
    const copy = this.vfxQueue;
    this.vfxQueue = [];
    return copy;
  }

  emitVfx(ev: GameVfxEvent): void {
    this.vfxQueue.push(ev);
  }

  isBoardInDanger(board: BoardState): boolean {
    if (board.boatHp <= 0) return false;
    const dangerThreshold = board.path.length - 4.2;
    return board.enemies.some(e => e.hp > 0 && e.pathPos >= dangerThreshold);
  }

  /** Compute live boat position & reef-stumble state during the opening 5.8s voyage */
  getBoatIntroVisual(board: BoardState): {
    col: number;
    row: number;
    stumble: number;
    bubble: string | null;
  } {
    const endCoord = board.path[board.path.length - 1];
    if (this.introSailTimer <= 0) {
      return { col: endCoord.col, row: endCoord.row, stumble: 0, bubble: null };
    }
    const elapsed = GameEngine.INTRO_SAIL_DURATION - this.introSailTimer; // 0 .. 5.8
    const maxIdx = board.path.length - 1; // 14
    let pathPos = maxIdx;
    let stumble = 0;
    let bubble: string | null = null;

    if (elapsed < 2.2) {
      // Phase 1: Sail smoothly from Spawn Vortex (0) toward midpoint reef (7.0)
      pathPos = (elapsed / 2.2) * 7.0;
    } else if (elapsed < 3.3) {
      // Phase 2: Hit mid-route hidden reef wave! Boat wobbles & splashes + shouts plea!
      const t = (elapsed - 2.2) / 1.1;
      pathPos = 7.0 + t * 0.45;
      stumble = Math.sin(t * Math.PI);
      bubble = board.isTop ? '暗礁浪急！布阵！' : '护航！速请八仙！';
    } else {
      // Phase 3: Recover & sail briskly to final harbor (7.45 -> 14.0)
      const t = Math.min(1, (elapsed - 3.3) / (GameEngine.INTRO_SAIL_DURATION - 3.3));
      pathPos = 7.45 + t * (maxIdx - 7.45);
      if (elapsed < 4.5) {
        bubble = board.isTop ? '暗礁浪急！布阵！' : '护航！速请八仙！';
      }
    }

    const clamped = Math.max(0, Math.min(maxIdx, pathPos));
    const i0 = Math.floor(clamped);
    const i1 = Math.min(maxIdx, i0 + 1);
    const frac = clamped - i0;
    return {
      col: board.path[i0].col + (board.path[i1].col - board.path[i0].col) * frac,
      row: board.path[i0].row + (board.path[i1].row - board.path[i0].row) * frac,
      stumble,
      bubble
    };
  }

  /** Should bench slot #6 show the dynamic golden rewarded video ad? */
  getBenchAdOffer(): 'bench_lotus_x2' | 'bench_free_recruit' | null {
    if (this.playerBoard.bench[5] !== null) return null;
    // Emergency Danger Rescue (just like 0:30 in 《赵云与阿斗》 when "危" lights up!):
    if (
      !this.freeRecruitAdUsedThisMatch &&
      (this.isBoardInDanger(this.playerBoard) || this.playerBoard.boatHp <= 1) &&
      this.playerBoard.enemies.length > 0
    ) {
      return 'bench_free_recruit';
    }
    if (
      !this.lotusAdUsedThisMatch &&
      this.wave >= 4 &&
      this.playerBoard.unlockedCells.size <= 12
    ) {
      return 'bench_lotus_x2';
    }
    if (
      !this.freeRecruitAdUsedThisMatch &&
      this.wave >= 6 &&
      this.playerBoard.dan < this.playerBoard.getCurrentRecruitCost()
    ) {
      return 'bench_free_recruit';
    }
    return null;
  }

  shouldShowThunderAd(): boolean {
    return !this.thunderAdUsedThisMatch && this.wave >= 8 && this.playerBoard.units.some(u => u.level < 5);
  }

  playerRecruit(free = false, guaranteedHero = false): { ok: boolean; reason?: string } {
    const isTut = this.tutorialStep === 'click_recruit';
    const res = this.playerBoard.recruit(this.getActiveHeroPool(), this.wave, {
      free,
      guaranteedHero,
      tutorialFirstPull: isTut
    });
    if (res.ok) {
      this.onSound?.('recruit');
      if (isTut) this.tutorialStep = 'drag_lotus';
    }
    return { ok: res.ok, reason: res.reason };
  }

  grantAdLotusX2(): void {
    this.lotusAdUsedThisMatch = true;
    this.playerBoard.addBenchItem({ kind: 'lotus' });
    this.playerBoard.addBenchItem({ kind: 'lotus' });
    this.onSound?.('merge', 3);
    this.emitVfx({ type: 'float_text', isTop: false, x: 3, y: 3, text: '获得 填海莲 ×2!', color: '#FFE46B' });
  }

  grantAdFreeRecruit(): void {
    this.freeRecruitAdUsedThisMatch = true;
    this.playerRecruit(true, true);
    this.emitVfx({ type: 'float_text', isTop: false, x: 3, y: 3, text: '仙缘赐福 · 免费随机招募!', color: '#FFE46B' });
  }

  grantAdThunderUpgrade(): void {
    this.thunderAdUsedThisMatch = true;
    const upgraded = this.playerBoard.upgradeRandomUnit();
    if (upgraded) {
      this.onSound?.('merge', upgraded.level);
      this.emitVfx({ type: 'merge_burst', isTop: false, x: upgraded.col, y: upgraded.row, level: upgraded.level, color: '#FFE46B' });
      this.emitVfx({ type: 'float_text', isTop: false, x: upgraded.col, y: upgraded.row - 0.35, text: `天雷点化 Lv.${upgraded.level}!`, color: '#FFE46B' });
      if (upgraded.level >= 3) this.triggerDuelAttack(false, upgraded.level, upgraded.col, upgraded.row);
    }
  }

  grantAdBoatRevive(): void {
    this.reviveUsed = true;
    this.awaitingRevive = false;
    this.paused = false;
    this.playerBoard.boatHp = Math.min(this.playerBoard.maxBoatHp, 2);
    this.playerBoard.boatShield = 1;
    // Clear all non-boss enemies on player side for exhilarating comeback!
    for (const e of this.playerBoard.enemies) {
      if (!e.isBoss) {
        this.emitVfx({ type: 'ink_splat', isTop: false, x: 3, y: 0.5 });
      }
    }
    this.playerBoard.enemies = this.playerBoard.enemies.filter(e => e.isBoss);
    for (const boss of this.playerBoard.enemies) {
      boss.pathPos = Math.max(1, boss.pathPos - 3);
    }
    this.onSound?.('synergy');
    this.emitVfx({ type: 'eight_immortals_ult', isTop: false, x: 3, y: 2, text: '仙舟续命 · 清屏翻盘!' });
  }

  declineRevive(): void {
    this.awaitingRevive = false;
    this.finishMatch(false, false);
  }

  handlePlayerPostAction(
    action: 'expand' | 'deploy' | 'merge' | 'swap' | 'move',
    col: number,
    row: number,
    mergedLevel?: number,
    newlyActivated?: string[],
    triggerEightUlt?: boolean
  ): void {
    if (action === 'expand') {
      this.onSound?.('expand');
      this.emitVfx({ type: 'lotus_expand', isTop: false, x: col, y: row });
      if (this.tutorialStep === 'drag_lotus') this.tutorialStep = 'merge_jian';
    } else if (action === 'merge' && mergedLevel) {
      this.onSound?.('merge', mergedLevel);
      this.emitVfx({ type: 'merge_burst', isTop: false, x: col, y: row, level: mergedLevel });
      if (mergedLevel >= 3) {
        this.triggerDuelAttack(false, mergedLevel, col, row);
      }
      if (this.tutorialStep === 'merge_jian') this.tutorialStep = 'place_lv_synergy';
    } else if (action === 'deploy' || action === 'move' || action === 'swap') {
      this.onSound?.('place');
    }

    if (newlyActivated && newlyActivated.length > 0) {
      this.onSound?.('synergy');
      for (const name of newlyActivated) {
        this.emitVfx({ type: 'synergy_banner', isTop: false, x: col, y: row, text: `激活共鸣【${name}】` });
      }
      // First-time synergy also sends a duel wave in ranked mode!
      if (this.config.mode === 'ranked') {
        this.triggerDuelAttack(false, 3, col, row, '共鸣斗法！送出怨浪');
      }
      if (this.tutorialStep === 'place_lv_synergy') {
        this.tutorialStep = 'done';
      }
    }

    if (triggerEightUlt) {
      this.executeEightImmortalsUlt(this.playerBoard);
    }
  }

  private executeEightImmortalsUlt(board: BoardState): void {
    this.onSound?.('synergy');
    this.emitVfx({ type: 'eight_immortals_ult', isTop: board.isTop, x: 3, y: 2, text: '八仙过海 · 各显神通！' });
    for (const e of board.enemies) {
      e.hp -= e.isBoss ? e.maxHp * 0.45 : e.maxHp;
    }
  }

  private triggerDuelAttack(
    fromIsTop: boolean,
    level: number,
    fxCol: number,
    fxRow: number,
    customLabel?: string
  ): void {
    if (this.config.mode !== 'ranked') return;
    const targetBoard = fromIsTop ? this.playerBoard : this.opponentBoard;
    let enemyId: EnemyId = 'duel_crab';
    let label = customLabel ?? '斗法！送出闹海蟹';
    if (level >= 5) {
      enemyId = 'duel_wave';
      label = '五阶斗法！送出怨浪';
    } else if (level === 4) {
      enemyId = 'duel_turtle';
      label = '四阶斗法！送出铁甲龟';
    }
    spawnEnemyOnBoard(targetBoard, enemyId, this.waveConfig.baseHp, true);
    this.emitVfx({
      type: 'duel_arc',
      isTop: fromIsTop,
      x: fxCol,
      y: fxRow,
      tx: targetBoard.path[0].col,
      ty: targetBoard.path[0].row,
      text: label
    });
    if (!fromIsTop) this.onSound?.('duel');
  }

  toggleSpeed(): 1 | 2 {
    if (this.tutorialStep !== 'none' && this.tutorialStep !== 'done') {
      this.speedMult = 1;
      return 1;
    }
    this.speedMult = this.speedMult === 1 ? 2 : 1;
    return this.speedMult;
  }

  surrender(): void {
    if (this.finished) return;
    this.finishMatch(false, true);
  }

  step(dt: number): void {
    if (this.paused || this.finished || this.awaitingRevive) return;
    const baseDt = Math.min(0.05, dt);
    const passes = this.tutorialStep !== 'none' && this.tutorialStep !== 'done' ? 1 : this.speedMult;
    for (let i = 0; i < passes; i++) {
      if (this.paused || this.finished || this.awaitingRevive) break;
      this.stepSingle(baseDt);
    }
  }

  private stepSingle(clampedDt: number): void {
    // Let the opening 5.8s boat voyage play smoothly even while Tutorial Step 1 awaits player's first Recruit click!
    if (this.introSailTimer > 0) {
      const prevSail = this.introSailTimer;
      this.introSailTimer = Math.max(0, this.introSailTimer - clampedDt);
      // Play a funny splash thud right when the boat hits the mid-way reef at elapsed = 2.2s!
      const prevElapsed = GameEngine.INTRO_SAIL_DURATION - prevSail;
      const curElapsed = GameEngine.INTRO_SAIL_DURATION - this.introSailTimer;
      if (prevElapsed < 2.22 && curElapsed >= 2.22) {
        this.onSound?.('expand');
      }
    }

    // Hold wave clock, spawning & opponent AI during step 1 of tutorial until player clicks "请仙"
    if (this.tutorialStep === 'click_recruit') {
      return;
    }

    this.totalElapsed += clampedDt;

    // Opening Deployment Phase (11.2s before Wave 1 spawns): both Player & AI deploy/merge freely!
    if (this.prepTimer > 0) {
      this.prepTimer = Math.max(0, this.prepTimer - clampedDt);
      for (const u of this.playerBoard.units) {
        if (u.spawnPop > 0) u.spawnPop = Math.max(0, u.spawnPop - clampedDt * 3.8);
      }
      for (const u of this.opponentBoard.units) {
        if (u.spawnPop > 0) u.spawnPop = Math.max(0, u.spawnPop - clampedDt * 3.8);
      }
      if (this.config.mode !== 'challenge') {
        this.opponentAI.update(this.opponentBoard, this.wave, clampedDt, {
          onMerge: (col, row, lv) => {
            this.emitVfx({ type: 'merge_burst', isTop: true, x: col, y: row, level: lv });
          },
          onExpand: (col, row) => {
            this.emitVfx({ type: 'lotus_expand', isTop: true, x: col, y: row });
          }
        });
      }
      if (this.prepTimer <= 0) {
        this.onSound?.('wave_start');
      }
      return;
    }

    this.waveElapsed += clampedDt;

    // 1. Spawn enemies synchronously on active boards
    this.spawnTimer -= clampedDt;
    if (this.spawnTimer <= 0 && this.spawnedInWave < this.waveConfig.count) {
      this.spawnTimer = this.waveConfig.spawnInterval;
      this.spawnedInWave += 1;
      const pool = this.waveConfig.pool;
      const eid = pool[Math.floor(Math.random() * pool.length)];
      spawnEnemyOnBoard(this.playerBoard, eid, this.waveConfig.baseHp, false);
      if (this.config.mode !== 'challenge') {
        spawnEnemyOnBoard(this.opponentBoard, eid, this.waveConfig.baseHp, false);
      }
    }

    // Spawn Wave Boss halfway through boss wave
    if (this.waveConfig.boss && !this.bossSpawnedInWave && this.waveElapsed >= 3.2) {
      this.bossSpawnedInWave = true;
      spawnEnemyOnBoard(this.playerBoard, this.waveConfig.boss, this.waveConfig.baseHp, false);
      if (this.config.mode !== 'challenge') {
        spawnEnemyOnBoard(this.opponentBoard, this.waveConfig.boss, this.waveConfig.baseHp, false);
      }
      this.onSound?.('boss_horn');
      this.emitVfx({
        type: 'synergy_banner',
        isTop: false,
        x: 3,
        y: 1,
        text: `东海警报 · ${this.waveConfig.boss === 'boss_longwang' ? '东海龙王' : this.waveConfig.boss === 'boss_aobing' ? '龙太子敖丙' : '巨钳蟹将'} 降临！`
      });
    }

    // 2. Step Opponent AI (Ranked / Co-op)
    if (this.config.mode !== 'challenge') {
      this.opponentAI.update(this.opponentBoard, this.wave, clampedDt, {
        onMerge: (col, row, lv) => {
          this.emitVfx({ type: 'merge_burst', isTop: true, x: col, y: row, level: lv });
          if (lv >= 3 && this.config.mode === 'ranked') {
            this.triggerDuelAttack(true, lv, col, row, 'AI对手斗法！来袭闹海蟹');
          }
        },
        onExpand: (col, row) => {
          this.emitVfx({ type: 'lotus_expand', isTop: true, x: col, y: row });
        }
      });
    }

    // 3. Step Combat on both boards
    const combatCb = {
      emitVfx: (ev: GameVfxEvent) => this.emitVfx(ev),
      onSound: this.onSound,
      onBossKilled: (isTop: boolean, bossId: EnemyId) => {
        if (!isTop && bossId === 'boss_longwang') {
          this.dragonKingSlain = true;
        }
      }
    };
    stepBoardCombat(this.playerBoard, this.waveConfig, clampedDt, combatCb);
    if (this.config.mode !== 'challenge') {
      stepBoardCombat(this.opponentBoard, this.waveConfig, clampedDt, combatCb);
    }

    // 4. Co-op shared HP sync
    if (this.config.mode === 'coop') {
      const minHp = Math.min(this.playerBoard.boatHp, this.opponentBoard.boatHp);
      this.playerBoard.boatHp = minHp;
      this.opponentBoard.boatHp = minHp;
    }

    // 5. Check Win / Defeat Conditions
    if (this.playerBoard.boatHp <= 0) {
      if (!this.reviveUsed && this.onReviveOfferCallback) {
        this.awaitingRevive = true;
        this.paused = true;
        this.onReviveOfferCallback();
        return;
      }
      this.finishMatch(false, false);
      return;
    }

    if (this.config.mode === 'ranked' && this.opponentBoard.boatHp <= 0) {
      this.finishMatch(true, false);
      return;
    }

    // 6. Wave advancement
    const waveAllSpawned = this.spawnedInWave >= this.waveConfig.count && (!this.waveConfig.boss || this.bossSpawnedInWave);
    const playerClear = this.playerBoard.enemies.length === 0;

    if (
      this.config.mode === 'challenge' &&
      this.targetWaves > 0 &&
      this.wave >= this.targetWaves &&
      waveAllSpawned &&
      playerClear
    ) {
      this.finishMatch(true, false);
      return;
    }

    if (
      this.config.mode === 'coop' &&
      this.wave >= 15 &&
      waveAllSpawned &&
      playerClear &&
      this.opponentBoard.enemies.length === 0
    ) {
      this.finishMatch(true, false);
      return;
    }

    const readyNext = this.waveElapsed >= this.waveConfig.duration || (waveAllSpawned && playerClear && (this.config.mode === 'challenge' || this.opponentBoard.enemies.length === 0));
    if (readyNext) {
      this.wave += 1;
      this.waveConfig = getWaveConfig(this.wave);
      this.waveElapsed = 0;
      this.spawnedInWave = 0;
      this.spawnTimer = 0.7;
      this.bossSpawnedInWave = false;
      this.onSound?.('wave_start');
      onWaveStartPassives(this.playerBoard, this.wave, combatCb);
      if (this.config.mode !== 'challenge') {
        onWaveStartPassives(this.opponentBoard, this.wave, combatCb);
      }
    }
  }

  private finishMatch(won: boolean, surrendered: boolean): void {
    if (this.finished) return;
    this.finished = true;

    let collectedLoot: LootItem[] = [];
    let meritEarned = 0;

    if (won) {
      // Winner takes ALL loot (own + opponent)!
      collectedLoot = [...this.playerBoard.loot, ...this.opponentBoard.loot];
      const lootMerit = collectedLoot.reduce((s, l) => s + l.meritValue, 0);
      const challengeBonus = this.config.challengeStage
        ? (CHALLENGE_STAGES.find(c => c.stage === this.config.challengeStage)?.rewardMerit ?? 0)
        : 0;
      meritEarned = 45 + this.wave * 12 + lootMerit + challengeBonus;
      this.onSound?.('victory');
    } else if (!surrendered) {
      // Small consolation merit for fighting bravely
      meritEarned = Math.max(10, this.wave * 5);
      this.onSound?.('defeat');
    } else {
      // Surrendered ("耻辱翻船") gets zero loot!
      meritEarned = 0;
      this.onSound?.('defeat');
    }

    const result: MatchResult = {
      won,
      surrendered,
      mode: this.config.mode,
      waveReached: this.wave,
      durationSec: Math.round(this.totalElapsed),
      meritEarned,
      collectedLoot,
      dragonKingSlain: this.dragonKingSlain,
      challengeStage: this.config.challengeStage
    };
    this.onFinishedCallback?.(result);
  }

  getMapName(): string {
    return MAP_DEFS[this.config.mapId].name;
  }
}
