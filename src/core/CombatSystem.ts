import { getBingSlowRatio, getUnitAtk, getUnitDanYield, getUnitSpeed, UNIT_DEFS } from '../config/units';
import { ENEMY_ARCHETYPES, rollBossLoot, type WaveConfig } from '../config/waves';
import { BoardState, nextUid } from './BoardState';
import type { EnemyId, EnemyInstance, GameVfxEvent, ImmortalUnitId, UnitInstance } from './types';

export interface CombatCallbacks {
  emitVfx: (ev: GameVfxEvent) => void;
  onSound?: (sfx: string, level?: number) => void;
  onDuelSend?: (fromIsTop: boolean, enemyId: EnemyId, label: string, fxCol: number, fxRow: number) => void;
  onBossKilled?: (isTop: boolean, bossId: EnemyId) => void;
}

export function getEnemyGridPos(board: BoardState, enemy: EnemyInstance): { col: number; row: number } {
  const maxIdx = board.path.length - 1;
  const clamped = Math.max(0, Math.min(maxIdx, enemy.pathPos));
  const i0 = Math.floor(clamped);
  const i1 = Math.min(maxIdx, i0 + 1);
  const frac = clamped - i0;
  const p0 = board.path[i0];
  const p1 = board.path[i1];
  return {
    col: p0.col + (p1.col - p0.col) * frac,
    row: p0.row + (p1.row - p0.row) * frac
  };
}

export function spawnEnemyOnBoard(
  board: BoardState,
  enemyId: EnemyId,
  waveBaseHp: number,
  isDuelSpawn = false
): EnemyInstance {
  const arch = ENEMY_ARCHETYPES[enemyId];
  const maxHp = Math.max(10, Math.round(waveBaseHp * arch.hpMult));
  const enemy: EnemyInstance = {
    uid: nextUid('e'),
    enemyId,
    char: arch.char,
    name: arch.name,
    isBoss: arch.isBoss,
    isDuelSpawn,
    hp: maxHp,
    maxHp,
    speed: arch.speed,
    armor: arch.armor,
    evasion: arch.evasion,
    pathPos: 0,
    rewardDan: arch.rewardDan,
    damageToBoat: arch.damageToBoat,
    hitFlash: 0,
    burnTimer: 0,
    burnDps: 0,
    slowTimer: 0,
    slowRatio: 0,
    stunTimer: 0,
    armorBreakTimer: 0,
    vulnTimer: 0,
    bossSkillTimer: 3.5,
    shieldTimer: arch.id === 'boss_xie' ? 2.5 : 0
  };
  board.enemies.push(enemy);
  return enemy;
}

export function onWaveStartPassives(
  board: BoardState,
  wave: number,
  cb: CombatCallbacks
): void {
  // He Xiangu: every 2 waves restores 1 shield or 1 HP if boat injured
  if (wave > 1 && wave % 2 === 0) {
    const hasHe = board.units.find(u => u.unitId === 'he');
    if (hasHe) {
      if (board.boatHp < board.maxBoatHp) {
        board.boatHp += 1;
        cb.emitVfx({
          type: 'float_text',
          isTop: board.isTop,
          x: hasHe.col,
          y: hasHe.row,
          text: '荷花护舟 +1血',
          color: '#FF9EC4'
        });
      } else if (board.boatShield < 2) {
        board.boatShield += 1;
        cb.emitVfx({
          type: 'float_text',
          isTop: board.isTop,
          x: hasHe.col,
          y: hasHe.row,
          text: '青莲护盾 +1',
          color: '#9EF5DC'
        });
      }
    }
  }

  // Zhang Guolao: chance to promote a random Lv.1 base unit to Lv.2 at wave start
  for (const z of board.units) {
    if (z.unitId !== 'zhang') continue;
    const chance = 0.18 + (z.level - 1) * 0.06;
    if (Math.random() < chance) {
      const lv1Basics = board.units.filter(u => !UNIT_DEFS[u.unitId].isHero && u.level === 1);
      if (lv1Basics.length > 0) {
        const pick = lv1Basics[Math.floor(Math.random() * lv1Basics.length)];
        pick.level = 2;
        pick.spawnPop = 1;
        board.recalcSynergies();
        cb.emitVfx({
          type: 'merge_burst',
          isTop: board.isTop,
          x: pick.col,
          y: pick.row,
          level: 2,
          color: '#FFE46B'
        });
        cb.emitVfx({
          type: 'float_text',
          isTop: board.isTop,
          x: pick.col,
          y: pick.row - 0.3,
          text: '张果老点化 Lv.2!',
          color: '#FFE46B'
        });
      }
    }
  }
}

export function stepBoardCombat(
  board: BoardState,
  waveCfg: WaveConfig,
  dt: number,
  cb: CombatCallbacks
): void {
  if (board.boatHitTimer > 0) board.boatHitTimer = Math.max(0, board.boatHitTimer - dt);

  const weatherSpdMult = waveCfg.weather === 'spirit_tide' ? 1.2 : 1.0;
  const weatherEnemySpdMult = waveCfg.weather === 'spirit_tide' ? 1.12 : 1.0;
  const weatherFogEvasion = waveCfg.weather === 'sea_fog' ? 0.15 : 0;

  // Check if Dragon King is alive (suppresses attack speed by 15% during roar)
  const hasDragonKing = board.enemies.some(e => e.enemyId === 'boss_longwang' && e.hp > 0);
  const dragonRoarMult = hasDragonKing ? 0.88 : 1.0;

  const dealDamage = (
    enemy: EnemyInstance,
    rawDmg: number,
    unit: UnitInstance | null,
    ignoreEvasion = false
  ): boolean => {
    if (enemy.hp <= 0) return false;
    const totalEva = ignoreEvasion ? 0 : Math.min(0.45, enemy.evasion + weatherFogEvasion);
    if (totalEva > 0 && Math.random() < totalEva) {
      if (!board.isTop) {
        const ep = getEnemyGridPos(board, enemy);
        cb.emitVfx({ type: 'float_text', isTop: false, x: ep.col, y: ep.row - 0.2, text: '闪避', color: '#D8E6F0' });
      }
      return false;
    }

    let effArmor = enemy.armor;
    if (enemy.shieldTimer > 0) effArmor += 0.30;
    if (enemy.armorBreakTimer > 0) effArmor = Math.max(-0.25, effArmor - 0.30);
    let dmg = rawDmg * (1 - Math.min(0.65, effArmor));
    if (enemy.vulnTimer > 0) dmg *= 1.22;

    // Crit check
    let isCrit = false;
    if (unit && unit.buffCritChance > 0 && Math.random() < unit.buffCritChance) {
      dmg *= 1.85;
      isCrit = true;
    }

    dmg = Math.max(1, dmg);
    enemy.hp -= dmg;
    enemy.hitFlash = 0.12;
    board.totalDamage += dmg;

    if (!board.isTop && isCrit) {
      const ep = getEnemyGridPos(board, enemy);
      cb.emitVfx({ type: 'float_text', isTop: false, x: ep.col, y: ep.row - 0.25, text: `暴击 ${Math.round(dmg)}`, color: '#FFE055' });
    }

    if (enemy.hp <= 0) {
      handleEnemyDeath(board, enemy, unit, waveCfg.wave, cb);
      return true;
    }
    return false;
  };

  // 1. Update Units (economy + attacks + skills)
  for (const u of board.units) {
    if (u.animTimer > 0) u.animTimer = Math.max(0, u.animTimer - dt);
    if (u.spawnPop > 0) u.spawnPop = Math.max(0, u.spawnPop - dt * 3.8);
    if (u.frozenTimer > 0) {
      u.frozenTimer = Math.max(0, u.frozenTimer - dt);
      continue;
    }

    const def = UNIT_DEFS[u.unitId];
    const artBonus = def.isHero ? board.artifactBonuses[u.unitId as ImmortalUnitId] : { atkBonus: 0, spdBonus: 0 };

    // Economy timer (`tong` & `zhang`)
    if (def.economyInterval) {
      u.skillTimer -= dt;
      if (u.skillTimer <= 0) {
        u.skillTimer = def.economyInterval * u.buffDanCooldownMult;
        let yieldAmt = getUnitDanYield(u.unitId, u.level);
        let doubled = false;
        if (u.buffDoubleDanChance > 0 && Math.random() < u.buffDoubleDanChance) {
          yieldAmt *= 2;
          doubled = true;
        }
        board.dan += yieldAmt;
        u.spawnPop = 0.6;
        if (!board.isTop) {
          cb.emitVfx({
            type: 'float_text',
            isTop: false,
            x: u.col,
            y: u.row - 0.35,
            text: doubled ? `暴击 +${yieldAmt}丹!` : `+${yieldAmt}丹`,
            color: doubled ? '#FFF066' : '#FFE599'
          });
        }
      }
      if (u.unitId === 'tong') continue; // pure economy
    }

    // Special periodic active skills: Zhongli gust & Han Xiangzi global flute
    if (u.unitId === 'zhong') {
      u.skillTimer -= dt;
    } else if (u.unitId === 'han') {
      u.skillTimer -= dt;
    }

    // Basic Attack
    const atkSpd = getUnitSpeed(u.unitId, u.level, artBonus.spdBonus) * u.buffAtkSpeedMult * weatherSpdMult * dragonRoarMult;
    u.attackCooldown -= dt;
    if (u.attackCooldown > 0) continue;

    const range = def.range + u.buffRangeBonus;
    const target = findFurthestEnemyInRange(board, u.col, u.row, range);
    if (!target) continue;

    u.attackCooldown = 1 / Math.max(0.25, atkSpd);
    u.attackCount += 1;
    u.animTimer = 0.22;

    const tp = getEnemyGridPos(board, target);
    u.animAngle = Math.atan2(tp.row - u.row, tp.col - u.col);
    const dmg = getUnitAtk(u.unitId, u.level, artBonus.atkBonus) * u.buffDamageMult;

    switch (u.unitId) {
      case 'jian': {
        cb.emitVfx({ type: 'slash', isTop: board.isTop, x: u.col, y: u.row, tx: tp.col, ty: tp.row, color: u.buffCritChance > 0 ? '#7CE0FF' : '#FFF4D2' });
        dealDamage(target, dmg, u);
        if (!board.isTop) cb.onSound?.('slash');
        break;
      }
      case 'fu': {
        cb.emitVfx({ type: 'beam', isTop: board.isTop, x: u.col, y: u.row, tx: tp.col, ty: tp.row, color: '#F5C431' });
        const pierced = getEnemiesNearPoint(board, tp.col, tp.row, 1.05).slice(0, 3);
        for (const e of pierced) dealDamage(e, dmg, u);
        if (!board.isTop) cb.onSound?.('slash');
        break;
      }
      case 'lei': {
        cb.emitVfx({ type: 'lightning', isTop: board.isTop, x: u.col, y: u.row, tx: tp.col, ty: tp.row, color: '#FFE45E' });
        const splash = getEnemiesNearPoint(board, tp.col, tp.row, 1.15);
        for (const e of splash) dealDamage(e, dmg, u, true); // ignores fog evasion
        if (!board.isTop) cb.onSound?.('thunder');
        break;
      }
      case 'bing': {
        cb.emitVfx({ type: 'frost', isTop: board.isTop, x: u.col, y: u.row, tx: tp.col, ty: tp.row, color: '#6CD4FF' });
        const slowRatio = getBingSlowRatio(u.level);
        const splash = getEnemiesNearPoint(board, tp.col, tp.row, 0.85);
        for (const e of splash) {
          e.slowTimer = Math.max(e.slowTimer, 2.5);
          e.slowRatio = Math.max(e.slowRatio, slowRatio);
          dealDamage(e, dmg, u);
        }
        break;
      }
      case 'lv': {
        const isBigSword = u.attackCount % 3 === 0;
        const mult = isBigSword ? 1.85 : 1.0;
        cb.emitVfx({
          type: 'beam',
          isTop: board.isTop,
          x: u.col,
          y: u.row,
          tx: tp.col,
          ty: tp.row,
          color: u.buffBurnSword ? '#FF7A2F' : '#FFF2A6'
        });
        const hits = isBigSword
          ? getEnemiesNearPoint(board, tp.col, tp.row, 1.55).slice(0, 5)
          : [target];
        for (const e of hits) {
          if (u.buffBurnSword) {
            e.burnTimer = Math.max(e.burnTimer, 3.0);
            e.burnDps = Math.max(e.burnDps, dmg * 0.32);
          }
          dealDamage(e, dmg * mult, u);
        }
        if (!board.isTop) cb.onSound?.(isBigSword ? 'sword_ult' : 'slash');
        break;
      }
      case 'li': {
        cb.emitVfx({ type: 'fire_cone', isTop: board.isTop, x: u.col, y: u.row, tx: tp.col, ty: tp.row, color: '#FF5E24' });
        const hits = getEnemiesNearPoint(board, tp.col, tp.row, 1.15);
        for (const e of hits) {
          e.burnTimer = Math.max(e.burnTimer, 3.5);
          e.burnDps = Math.max(e.burnDps, dmg * 0.35);
          dealDamage(e, dmg, u);
          // Execute low HP non-boss into gourd!
          if (e.hp > 0 && !e.isBoss && e.hp / e.maxHp <= 0.18) {
            e.hp = 0;
            board.dan += 2;
            handleEnemyDeath(board, e, u, waveCfg.wave, cb, '葫芦吞妖 +2丹');
          }
        }
        if (!board.isTop) cb.onSound?.('fire');
        break;
      }
      case 'he': {
        cb.emitVfx({ type: 'petals', isTop: board.isTop, x: u.col, y: u.row, tx: tp.col, ty: tp.row, color: '#F78EB5' });
        dealDamage(target, dmg, u);
        break;
      }
      case 'zhong': {
        const triggerGust = u.skillTimer <= 0;
        if (triggerGust) {
          u.skillTimer = 3.8;
          const hits = getEnemiesNearPoint(board, tp.col, tp.row, 1.5);
          let hasFireTornado = false;
          for (const e of hits) {
            const burningCombo = u.buffFireTornado && e.burnTimer > 0;
            const knock = burningCombo ? 1.65 : 1.15;
            e.pathPos = Math.max(0.15, e.pathPos - (e.isBoss ? knock * 0.35 : knock));
            if (burningCombo) {
              hasFireTornado = true;
              dealDamage(e, dmg * 2.1, u, true);
            } else {
              dealDamage(e, dmg * 1.15, u);
            }
          }
          cb.emitVfx({
            type: 'tornado',
            isTop: board.isTop,
            x: tp.col,
            y: tp.row,
            color: hasFireTornado ? '#FF6B2B' : '#52C49A'
          });
          if (!board.isTop) cb.onSound?.('wind');
        } else {
          cb.emitVfx({ type: 'slash', isTop: board.isTop, x: u.col, y: u.row, tx: tp.col, ty: tp.row, color: '#68CFA4' });
          dealDamage(target, dmg, u);
        }
        break;
      }
      case 'zhang': {
        cb.emitVfx({ type: 'beam', isTop: board.isTop, x: u.col, y: u.row, tx: tp.col, ty: tp.row, color: '#E8B838' });
        dealDamage(target, dmg, u);
        break;
      }
      case 'han': {
        if (u.skillTimer <= 0) {
          u.skillTimer = 4.8;
          const stunDur = 0.8 + (u.level - 1) * 0.15;
          cb.emitVfx({ type: 'flute_wave', isTop: board.isTop, x: u.col, y: u.row, color: '#58C4E0' });
          for (const e of board.enemies) {
            if (e.hp <= 0) continue;
            e.stunTimer = Math.max(e.stunTimer, e.isBoss ? stunDur * 0.45 : stunDur);
            if (u.buffVulnerability) e.vulnTimer = Math.max(e.vulnTimer, 4.0);
            dealDamage(e, dmg * 1.1, u, true);
          }
          if (!board.isTop) cb.onSound?.('flute');
        } else {
          cb.emitVfx({ type: 'beam', isTop: board.isTop, x: u.col, y: u.row, tx: tp.col, ty: tp.row, color: '#68D0E8' });
          if (u.buffVulnerability) target.vulnTimer = Math.max(target.vulnTimer, 3.0);
          dealDamage(target, dmg, u);
        }
        break;
      }
      case 'lan': {
        const targets = getEnemiesNearPoint(board, tp.col, tp.row, 1.45).slice(0, 3);
        cb.emitVfx({ type: 'petals', isTop: board.isTop, x: u.col, y: u.row, tx: tp.col, ty: tp.row, color: '#C77DFF' });
        for (const e of targets) dealDamage(e, dmg * 0.85, u);
        break;
      }
      case 'cao': {
        cb.emitVfx({ type: 'jade_strike', isTop: board.isTop, x: u.col, y: u.row, tx: tp.col, ty: tp.row, color: '#F0D578' });
        target.armorBreakTimer = Math.max(target.armorBreakTimer, 4.0);
        const bossMult = (target.isBoss || target.isDuelSpawn || target.enemyId === 'jiao') ? 2.2 : 1.0;
        dealDamage(target, dmg * bossMult, u, true);
        if (!board.isTop) cb.onSound?.('jade');
        break;
      }
    }
  }

  // 2. Update Enemies (DOT, movement, boss skills, boat impact)
  const pathEnd = board.path.length - 1;
  for (let i = board.enemies.length - 1; i >= 0; i--) {
    const e = board.enemies[i];
    if (e.hp <= 0) {
      board.enemies.splice(i, 1);
      continue;
    }

    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.shieldTimer > 0) e.shieldTimer = Math.max(0, e.shieldTimer - dt);
    if (e.armorBreakTimer > 0) e.armorBreakTimer = Math.max(0, e.armorBreakTimer - dt);
    if (e.vulnTimer > 0) e.vulnTimer = Math.max(0, e.vulnTimer - dt);

    // Burn DOT
    if (e.burnTimer > 0) {
      e.burnTimer = Math.max(0, e.burnTimer - dt);
      e.hp -= e.burnDps * dt;
      if (e.hp <= 0) {
        handleEnemyDeath(board, e, null, waveCfg.wave, cb);
        board.enemies.splice(i, 1);
        continue;
      }
    }

    // Boss special skills
    if (e.isBoss) {
      e.bossSkillTimer -= dt;
      if (e.bossSkillTimer <= 0) {
        if (e.enemyId === 'boss_aobing') {
          e.bossSkillTimer = 6.5;
          const activeUnits = board.units.filter(u => u.frozenTimer <= 0);
          if (activeUnits.length > 0) {
            const victim = activeUnits[Math.floor(Math.random() * activeUnits.length)];
            victim.frozenTimer = 3.2;
            cb.emitVfx({
              type: 'float_text',
              isTop: board.isTop,
              x: victim.col,
              y: victim.row - 0.3,
              text: '敖丙冰封!',
              color: '#8CE5FF'
            });
          }
        } else if (e.enemyId === 'boss_xie') {
          e.bossSkillTimer = 7.0;
          e.shieldTimer = 2.5;
        } else {
          e.bossSkillTimer = 8.0;
        }
      }
    }

    // Movement
    if (e.stunTimer > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - dt);
    } else {
      let spd = e.speed * weatherEnemySpdMult;
      if (e.slowTimer > 0) {
        e.slowTimer = Math.max(0, e.slowTimer - dt);
        spd *= (1 - e.slowRatio);
      }
      e.pathPos += spd * dt;
    }

    // Reached Immortal Boat!
    if (e.pathPos >= pathEnd) {
      board.enemies.splice(i, 1);
      if (board.boatShield > 0) {
        board.boatShield -= 1;
        cb.emitVfx({
          type: 'float_text',
          isTop: board.isTop,
          x: board.path[pathEnd].col,
          y: board.path[pathEnd].row - 0.3,
          text: '青莲抵挡!',
          color: '#9EF5DC'
        });
      } else {
        board.boatHp = Math.max(0, board.boatHp - e.damageToBoat);
        board.boatHitTimer = 0.75;
        cb.emitVfx({
          type: 'boat_hit',
          isTop: board.isTop,
          x: board.path[pathEnd].col,
          y: board.path[pathEnd].row
        });
        // Anti-snowball Comeback Dan Cushion (inspired by 《赵云与阿斗》's 20->25->30->40 hit subsidy!):
        // losing HP grants emergency Dan so the player can immediately Recruit & fight back!
        if (board.boatHp > 0) {
          const bonusDan = board.boatHp === 1 ? 10 : 6;
          board.dan += bonusDan;
          if (!board.isTop) {
            cb.emitVfx({
              type: 'float_text',
              isTop: false,
              x: board.path[pathEnd].col - 0.55,
              y: board.path[pathEnd].row - 0.55,
              text: `护舟急援 +${bonusDan}丹!`,
              color: '#FFE055'
            });
          }
        }
        if (!board.isTop) cb.onSound?.('boat_hit');
      }
    }
  }
}

function handleEnemyDeath(
  board: BoardState,
  enemy: EnemyInstance,
  killer: UnitInstance | null,
  wave: number,
  cb: CombatCallbacks,
  customText?: string
): void {
  board.totalKills += 1;
  let reward = enemy.rewardDan;

  // Lan Caihe bonus drops
  if (killer && killer.unitId === 'lan') {
    if (Math.random() < 0.18) reward += 1;
    if (killer.buffLootDropBonus && Math.random() < 0.12) {
      if (!board.allCellsUnlocked() && board.getEmptyBenchCount() > 0 && Math.random() < 0.45) {
        board.addBenchItem({ kind: 'lotus' });
        customText = '福禄掉填海莲!';
      } else {
        reward += 2;
      }
    }
  }

  board.dan += reward;
  const ep = getEnemyGridPos(board, enemy);
  cb.emitVfx({
    type: 'ink_splat',
    isTop: board.isTop,
    x: ep.col,
    y: ep.row
  });
  if (!board.isTop) {
    cb.emitVfx({
      type: 'float_text',
      isTop: false,
      x: ep.col,
      y: ep.row - 0.3,
      text: customText ?? `+${reward}丹`,
      color: enemy.isBoss ? '#FFE055' : '#FFF3C4'
    });
    cb.onSound?.('kill');
  }

  if (enemy.isBoss) {
    const loot = rollBossLoot(wave);
    board.loot.push(loot);
    cb.onBossKilled?.(board.isTop, enemy.enemyId);
    if (!board.isTop) {
      cb.emitVfx({
        type: 'float_text',
        isTop: false,
        x: ep.col,
        y: ep.row - 0.6,
        text: `掉落【${loot.name}】`,
        color: '#FFD95E'
      });
    }
  }
}

function findFurthestEnemyInRange(board: BoardState, col: number, row: number, range: number): EnemyInstance | null {
  let best: EnemyInstance | null = null;
  let bestPos = -1;
  for (const e of board.enemies) {
    if (e.hp <= 0) continue;
    if (range < 50) {
      const ep = getEnemyGridPos(board, e);
      const dist = Math.hypot(ep.col - col, ep.row - row);
      if (dist > range) continue;
    }
    if (e.pathPos > bestPos) {
      bestPos = e.pathPos;
      best = e;
    }
  }
  return best;
}

function getEnemiesNearPoint(board: BoardState, col: number, row: number, radius: number): EnemyInstance[] {
  const res: EnemyInstance[] = [];
  for (const e of board.enemies) {
    if (e.hp <= 0) continue;
    const ep = getEnemyGridPos(board, e);
    if (Math.hypot(ep.col - col, ep.row - row) <= radius) {
      res.push(e);
    }
  }
  return res;
}
