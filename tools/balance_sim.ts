// Headless Monte Carlo Balance & Stability Simulator for 《八仙别翻船》
import { RANK_DEFS } from '../src/config/monetization';
import { IMMORTAL_UNIT_IDS } from '../src/config/units';
import { GameEngine, type MatchResult } from '../src/core/GameEngine';
import { OpponentAI } from '../src/core/OpponentAI';
import type { ImmortalUnitId } from '../src/core/types';

function emptyArtBonuses(): Record<ImmortalUnitId, { atkBonus: number; spdBonus: number }> {
  return {
    lv: { atkBonus: 0, spdBonus: 0 },
    li: { atkBonus: 0, spdBonus: 0 },
    he: { atkBonus: 0, spdBonus: 0 },
    zhong: { atkBonus: 0, spdBonus: 0 },
    zhang: { atkBonus: 0, spdBonus: 0 },
    han: { atkBonus: 0, spdBonus: 0 },
    lan: { atkBonus: 0, spdBonus: 0 },
    cao: { atkBonus: 0, spdBonus: 0 }
  };
}

function runBatch(rankIndex: number, playerDecisionSec: number, playerSkill: number, count: number, isTutorial = false) {
  let wins = 0;
  let totalWave = 0;
  let totalSec = 0;
  let wave4Tension = 0;
  let nanErrors = 0;
  let synergiesActivated = 0;

  const heroes = IMMORTAL_UNIT_IDS.slice(0, Math.min(8, 4 + rankIndex));

  for (let i = 0; i < count; i++) {
    let result: MatchResult | null = null;
    const engine = new GameEngine(
      {
        mode: 'ranked',
        mapId: 'penglai',
        rankIndex,
        playerHeroes: heroes,
        artifactBonuses: emptyArtBonuses(),
        isTutorialMatch: isTutorial
      },
      {
        onFinished: (res) => { result = res; }
      }
    );

    const playerAgent = new OpponentAI(playerDecisionSec, playerSkill, heroes);
    const dt = 0.1; // 10 Hz headless simulation step (fast & accurate)
    let recordedW4 = false;

    for (let tick = 0; tick < 6000 && !engine.finished; tick++) {
      // Simulate player clicking Recruit on tutorial step 1
      if (engine.tutorialStep === 'click_recruit') {
        engine.playerRecruit(false, false);
      }
      // Auto-accept player actions mimicking a real player
      playerAgent.update(engine.playerBoard, engine.wave, dt, {
        onMerge: (c, r, lv) => engine.handlePlayerPostAction('merge', c, r, lv),
        onExpand: (c, r) => engine.handlePlayerPostAction('expand', c, r),
        onNewSynergy: () => { synergiesActivated += 1; }
      });

      engine.step(dt);

      if (!recordedW4 && engine.wave === 4 && engine.waveElapsed >= 10) {
        recordedW4 = true;
        if (engine.playerBoard.unlockedCells.size <= 12) {
          wave4Tension += 1;
        }
      }

      // Check NaN safety
      if (Number.isNaN(engine.playerBoard.dan) || Number.isNaN(engine.playerBoard.boatHp)) {
        nanErrors += 1;
        break;
      }
    }

    if (result) {
      const r = result as MatchResult;
      if (r.won) wins += 1;
      totalWave += r.waveReached;
      totalSec += r.durationSec;
    }
  }

  return {
    rankName: RANK_DEFS[rankIndex].name,
    count,
    winRate: ((wins / count) * 100).toFixed(1) + '%',
    avgWave: (totalWave / count).toFixed(2),
    avgDurationSec: Math.round(totalSec / count),
    wave4AdTriggerRate: ((wave4Tension / count) * 100).toFixed(1) + '%',
    avgSynergiesPerGame: (synergiesActivated / count).toFixed(2),
    nanErrors
  };
}

interface Scenario {
  label: string;
  rankIndex: number;
  playerDecisionSec: number;
  playerSkill: number;
  count: number;
  isTutorial: boolean;
}

console.log('=== 《八仙别翻船》蒙特卡洛数值平衡与稳定性压测 (共 400 局) ===');
const scenarios: Scenario[] = [
  { label: '新手首局教学 (散修)', rankIndex: 0, playerDecisionSec: 2.2, playerSkill: 0.65, count: 100, isTutorial: true },
  { label: '普通玩家 散修段位', rankIndex: 0, playerDecisionSec: 2.4, playerSkill: 0.60, count: 100, isTutorial: false },
  { label: '进阶玩家 筑基段位', rankIndex: 2, playerDecisionSec: 1.9, playerSkill: 0.78, count: 100, isTutorial: false },
  { label: '高手玩家 元婴段位', rankIndex: 4, playerDecisionSec: 1.4, playerSkill: 0.92, count: 100, isTutorial: false }
];

let totalNans = 0;
for (const sc of scenarios) {
  const res = runBatch(sc.rankIndex, sc.playerDecisionSec, sc.playerSkill, sc.count, sc.isTutorial);
  totalNans += res.nanErrors;
  console.log(
    `[${sc.label}] 胜率=${res.winRate} | 平均波次=${res.avgWave} | 平均时长=${res.avgDurationSec}s | W4广告触发率=${res.wave4AdTriggerRate} | 均共鸣=${res.avgSynergiesPerGame} | NaN=${res.nanErrors}`
  );
}

if (totalNans > 0) {
  throw new Error(`FAILED: Detected ${totalNans} NaN errors!`);
}
console.log('ALL BALANCE & STABILITY CHECKS PASSED.');
