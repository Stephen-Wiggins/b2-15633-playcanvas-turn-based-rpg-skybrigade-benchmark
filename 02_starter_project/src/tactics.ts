import { type Match, C } from './party_ledger';
import { dist } from './cannon';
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
    s.armor
  );
}
export const detail =
  '每次出手前可点蓝格移动两步。队友紧邻目标时自动追击 13 点，火力也能强化追击。震荡炮沿主轴击退两格，撞墙、箱子或其他单位追加 23 点，被撞者受 14 点。术法附加 2 层灼烧或电击，合计至多 3 层，敌人每次行动结束每层扣 6 HP 后减一层。战间补满并选择永久强化。第五战铁枭有齐射。';
export function special(s: Match) {
  return ['震荡炮', '击退 2 · 撞击 +23', ''];
}
export function tiles(s: Match, p: number) {
  return '';
}
export function rangeHint(s: Match) {
  return s.units.some(
    (u) =>
      u.id < 3 &&
      u.id !== s.actor &&
      u.hp &&
      dist(u.pos, s.units[s.target].pos) === 1,
  )
    ? '连携就绪 · '
    : '';
}
