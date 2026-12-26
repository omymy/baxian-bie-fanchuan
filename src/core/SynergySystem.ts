import { SYNERGY_RULES } from '../config/synergies';
import { UNIT_DEFS } from '../config/units';
import type { SynergyLink, UnitInstance } from './types';

export interface SynergyEvaluation {
  links: SynergyLink[];
  activeNames: string[];
  immortalCount: number;
  fourImmortalsActive: boolean;
  eightImmortalsActive: boolean;
}

export function evaluateSynergies(units: UnitInstance[]): SynergyEvaluation {
  // 1. Reset buffs
  for (const u of units) {
    u.activeSynergies = [];
    u.buffAtkSpeedMult = 1;
    u.buffDamageMult = 1;
    u.buffRangeBonus = 0;
    u.buffCritChance = 0;
    u.buffBurnSword = false;
    u.buffFireTornado = false;
    u.buffVulnerability = false;
    u.buffDoubleDanChance = 0;
    u.buffLootDropBonus = false;
    u.buffDanCooldownMult = 1;
  }

  // 2. Count unique Eight Immortals on board
  const uniqueImmortals = new Set<string>();
  for (const u of units) {
    if (UNIT_DEFS[u.unitId].isHero) {
      uniqueImmortals.add(u.unitId);
    }
  }
  const immortalCount = uniqueImmortals.size;
  const fourImmortalsActive = immortalCount >= 4;
  const eightImmortalsActive = immortalCount >= 8;

  if (eightImmortalsActive) {
    for (const u of units) {
      u.buffDamageMult *= 2.0;
      u.buffAtkSpeedMult *= 1.35;
    }
  } else if (fourImmortalsActive) {
    for (const u of units) {
      u.buffDamageMult *= 1.25;
      u.buffAtkSpeedMult *= 1.25;
    }
  }

  // 3. Orthogonal adjacency synergies
  const links: SynergyLink[] = [];
  const activeNameSet = new Set<string>();
  const xianYueHeUnits = new Set<string>();

  for (let i = 0; i < units.length; i++) {
    for (let j = i + 1; j < units.length; j++) {
      const a = units[i];
      const b = units[j];
      const dist = Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
      if (dist !== 1) continue;

      for (const rule of SYNERGY_RULES) {
        const match =
          (a.unitId === rule.pair[0] && b.unitId === rule.pair[1]) ||
          (a.unitId === rule.pair[1] && b.unitId === rule.pair[0]);
        if (!match) continue;

        links.push({
          id: rule.id,
          name: rule.name,
          c1: a.col,
          r1: a.row,
          c2: b.col,
          r2: b.row,
          color: rule.color
        });
        activeNameSet.add(rule.name);
        if (!a.activeSynergies.includes(rule.name)) a.activeSynergies.push(rule.name);
        if (!b.activeSynergies.includes(rule.name)) b.activeSynergies.push(rule.name);

        const first = a.unitId === rule.pair[0] ? a : b;
        const second = a.unitId === rule.pair[0] ? b : a;

        switch (rule.id) {
          case 'jian_huo': // lv + li
            first.buffBurnSword = true;
            second.buffAtkSpeedMult *= 1.25;
            break;
          case 'feng_huo': // zhong + li
            first.buffFireTornado = true;
            second.buffDamageMult *= 1.2;
            break;
          case 'xian_yue': // he + han
            xianYueHeUnits.add(first.uid);
            second.buffVulnerability = true;
            break;
          case 'dian_shi': // zhang + tong
            second.buffDanCooldownMult *= 0.6;
            second.buffDoubleDanChance = Math.max(second.buffDoubleDanChance, 0.25);
            first.buffDanCooldownMult *= 0.78;
            break;
          case 'fu_lu': // lan + cao
            first.buffLootDropBonus = true;
            second.buffAtkSpeedMult *= 1.2;
            break;
          case 'jian_qi': // lv + jian
            second.buffRangeBonus = Math.max(second.buffRangeBonus, 1.0);
            second.buffCritChance = Math.max(second.buffCritChance, 0.30);
            break;
        }
      }
    }
  }

  // 4. He Xiangu 8-neighbor lotus speed aura
  for (const he of units) {
    if (he.unitId !== 'he') continue;
    const baseAura = 0.15 + (he.level - 1) * 0.05;
    const extra = xianYueHeUnits.has(he.uid) ? 0.20 : 0;
    const auraMult = 1 + baseAura + extra;
    for (const ally of units) {
      if (ally.uid === he.uid) continue;
      if (Math.abs(ally.col - he.col) <= 1 && Math.abs(ally.row - he.row) <= 1) {
        ally.buffAtkSpeedMult *= auraMult;
      }
    }
  }

  if (eightImmortalsActive) activeNameSet.add('八仙齐聚');
  else if (fourImmortalsActive) activeNameSet.add('四仙渡海');

  return {
    links,
    activeNames: Array.from(activeNameSet),
    immortalCount,
    fourImmortalsActive,
    eightImmortalsActive
  };
}
