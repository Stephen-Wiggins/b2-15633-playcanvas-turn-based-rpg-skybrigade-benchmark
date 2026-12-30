import { type Match, C } from './party_ledger';
import { dist, pushPreview, coverOf } from './cannon';
import { volleyNext, ramp } from './enemy_tactics';
export function reachable(s: Match) {
  const a = s.units[s.actor],
    m = new Map<number, number>();
  if (a && a.id < 3 && a.ap)
    for (let p = 0; p < 35; p++)
      if (
        dist(a.pos, p) === 1 &&
        !C.blocks.includes(p) &&
        !s.units.some((u) => u.hp && u.pos === p)
      )
        m.set(p, 1);
  return m;
}
export function hint(s: Match) {
  return (
    C.ports[s.battle - 1] +
    ' ' +
    s.battle +
    '/5　移动 ' +
    (s.units[s.actor]?.ap || 0) +
    ' 格 · 火力 +' +
    s.power +
    ' / 装甲 +' +
    s.armor +
    (ramp(s) ? ' · 舰炮校准 +' + ramp(s) : '') +
    (volleyNext(s) ? ' · ⚠铁枭齐射充能' : '')
  );
}
export const detail =
  '每次出手前可点蓝格或方向键移动两步。队友紧邻目标时自动追击 13 点。贴箱站位是掩体：普攻、术法与单体敌炮 −6，旗舰齐射无视掩体，但震荡炮和碰撞无视掩体。震荡炮耗 2 MP、隔两个本人行动冷却，沿主轴击退两格：撞箱/撞人 +20（先滑一格再撞是蓄势 +26），撞船边坠边 +28（蓄势 +34），撞人会连锁顶退被撞者（顶不动再 +14，还能三段连锁），撞箱碎片溅射箱旁敌人各 7 点。按钮和橙格会预演击退路径与总收益。敌人会集火残血、避开击退线、贴箱找掩体。术法附加 2 层灼烧或电击（至多 3 层），敌人行动结束每层扣 6 HP 后减一层。战间补满并选永久强化。第五战铁枭齐射提前一回合预告，残血后装甲展开、齐射加重并锁定残血——提前坚守或贴箱。拖太久舰炮校准会让敌炮越来越重。';
export function special(s: Match) {
  const a = s.units[s.actor],
    b = s.units[s.target];
  const why =
    a && a.id < 3
      ? a.scd > 0
        ? '炮冷却中'
        : a.mp < 2
          ? '法力不足'
          : ''
      : '';
  let desc = '耗 2 MP · 击退 2';
  if (a && a.id < 3 && b?.hp) {
    const pv = pushPreview(s, a, b);
    desc =
      pv.crash === 'edge'
        ? '坠边 +' + pv.crashDmg + '! 总 ' + pv.total
        : pv.crash === 'crate'
          ? '撞箱 +' +
            pv.crashDmg +
            (pv.shardIds.length ? ' 碎片×' + pv.shardIds.length : '') +
            ' 总 ' +
            pv.total
          : pv.crash === 'unit'
            ? '连锁→' + s.units[pv.chainId].name + ' 总 ' + pv.total
            : '击退 2 · 总 ' + pv.total;
  }
  return ['震荡炮', desc, why];
}
// 击退预演格：橙色路径 + 红色撞点，收益一眼可见。
export function tiles(s: Match, p: number) {
  const a = s.units[s.actor],
    b = s.units[s.target];
  if (!a || a.id >= 3 || !b?.hp || s.phase !== 'PLAY') return '';
  const pv = pushPreview(s, a, b);
  if (pv.crash && p === pv.crashCell) return 'crash';
  if (pv.path.includes(p)) return 'push';
  return '';
}
export function rangeHint(s: Match) {
  const b = s.units[s.target];
  return (
    (s.units.some(
      (u) =>
        u.id < 3 &&
        u.id !== s.actor &&
        u.hp &&
        dist(u.pos, b.pos) === 1,
    )
      ? '连携就绪 · '
      : '') + (coverOf(b) ? '目标在掩体后 −6 · ' : '')
  );
}
