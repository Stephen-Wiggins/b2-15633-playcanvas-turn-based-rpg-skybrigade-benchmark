import { dist, push, follow, walk, coverOf } from './cannon';
import { C, type Match, type Unit, hit, heal, note } from './party_ledger';
export const beats = (a: Unit, b: Unit) => (a.el + 1) % 3 === b.el;
// v2 舰队分工：焰炮重炮高盾、逐风轻攻高术法靠回复、潮汐均衡支援。
// basic/spell 为基础伤害（术法克制 ×1.5），shield/heal/mp 为坚守收益。
export const PROFILE = [
  {
    basic: 22,
    spell: 30,
    shield: 30,
    heal: 8,
    mp: 2,
    basicName: '甲板重炮',
    guardName: '装甲舱壁',
    role: '炮手',
  },
  {
    basic: 16,
    spell: 34,
    shield: 18,
    heal: 14,
    mp: 4,
    basicName: '疾风连射',
    guardName: '疾风规避',
    role: '斥候',
  },
  {
    basic: 18,
    spell: 28,
    shield: 26,
    heal: 12,
    mp: 3,
    basicName: '电弧步枪',
    guardName: '潮汐护盾',
    role: '支援',
  },
];
export const CANNON_MP = 2;
export function damage(s: Match, a: Unit, b: Unit, magic: boolean) {
  const p = PROFILE[a.id] ?? { basic: 19, spell: 32 };
  // 贴箱掩体 −6（震荡炮/碰撞无视掩体，逼玩家用地形杀破掩体）。
  return Math.max(
    4,
    Math.floor(
      ((magic ? p.spell : p.basic) + s.power) *
        (magic && beats(a, b) ? 1.5 : 1),
    ) - coverOf(b),
  );
}
export function use(s: Match, what: string) {
  const a = s.units[s.actor],
    b = s.units[s.target];
  if (!a || a.id >= 3 || !b?.hp || !can(s, what)) return false;
  const magic = what === 'spell';
  const p = PROFILE[a.id];
  if (what === 'pass') {
    note(s, a.name + ' 待机');
    return true;
  }
  if (what === 'guard') {
    a.shield = p.shield;
    a.mp = Math.min(6, a.mp + p.mp);
    heal(s, a, p.heal);
    note(
      s,
      a.name + ' ' + p.guardName + ' 盾 ' + p.shield + '，恢复体力与法力',
    );
    return true;
  }
  if (what === 'special') {
    a.mp -= CANNON_MP;
    a.scd = 3;
    push(s, a, b);
    follow(s, a, b);
    return true;
  }
  const n = damage(s, a, b, magic);
  if (magic) {
    a.mp -= 3;
    a.cd = 3;
  } else a.mp = Math.min(6, a.mp + 1);
  hit(
    s,
    b,
    n,
    a.name +
      ' · ' +
      (magic ? C.skills[a.id] + (beats(a, b) ? ' ×1.5' : '') : p.basicName),
  );
  if (magic && b.hp) {
    b.dot = Math.min(3, b.dot + 2);
    note(
      s,
      b.name + ' · ' + (a.id === 2 ? '电击' : '灼烧') + ' ' + b.dot + ' 层',
    );
  }
  follow(s, a, b);
  return true;
}
export function can(s: Match, w: string) {
  if (s.phase !== 'PLAY' || s.actor >= 3) return false;
  const a = s.units[s.actor],
    b = s.units[s.target];
  if (!b || !b.hp || b.id < 3) return false;
  if (w === 'pass' || w === 'guard') return true;
  if (w === 'spell' && (a.mp < 3 || a.cd > 0)) return false;
  if (w === 'special' && (a.mp < CANNON_MP || a.scd > 0)) return false;
  return ['basic', 'spell', 'special'].includes(w);
}
