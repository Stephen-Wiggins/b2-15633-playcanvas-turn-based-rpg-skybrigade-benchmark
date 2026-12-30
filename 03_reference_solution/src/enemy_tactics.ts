import { dist, coverOf } from './cannon';
import { C, type Match, type Unit, hit, note } from './party_ledger';
import { beats } from './skill_matrix';
// v3 敌方 AI：集火残血/克制优先、走位避击退线找掩体、旗舰低血变招。
// 压迫可解：齐射提前一回合预告（volleyNext），坚守/掩体/击退都能应对；
// 拖局有舰炮校准加压，不能靠坚守无限耗。
export const shotDamage = (s: Match, a: Unit, b: Unit) =>
  (a.id === 4 ? 19 : 14) +
  s.battle * 4 +
  (beats(a, b) ? 4 : 0) +
  ramp(s) -
  coverOf(b);
export const ramp = (s: Match) =>
  Math.min(12, Math.max(0, Math.floor((s.turn - 36) / 6)) * 2);
export const flagship = (s: Match) =>
  s.battle === 5 && s.units[4].hp ? s.units[4] : null;
// 铁枭下一次行动是否齐射（turns 为偶数时下一次出手 turns 变奇数触发）。
export const volleyNext = (s: Match) => {
  const f = flagship(s);
  return !!f && f.turns % 2 === 0;
};
export function intent(s: Match, a: Unit) {
  const live = s.units.slice(0, 3).filter((t) => t.hp);
  const score = (t: Unit) => {
    const eff = t.hp + t.shield;
    const kill = shotDamage(s, a, t) >= eff ? 70 : 0; // 能收割就收割
    return (
      kill +
      (beats(a, t) ? 30 : 0) -
      eff * 0.55 - // 集火残血
      (t.hp / t.maxHp) * 18 -
      dist(a.pos, t.pos) * 2 +
      ((s.seed + t.id * 7 + s.turn) % 3)
    );
  };
  return live.sort((x, y) => score(y) - score(x) || x.id - y.id)[0];
}
// 站位评分：理想射程 2 格、贴箱掩体、避开震荡炮击退线与队友追击圈。
function cellScore(s: Match, a: Unit, target: Unit, p: number) {
  let v = 0;
  const d = dist(p, target.pos);
  v -= Math.abs(d - 3) * 6;
  if (d > 4) v -= (d - 4) * 14; // 太远必须压上
  if (C.blocks.some((b) => dist(p, b) === 1)) v += 15; // 掩体
  const col = p % 7,
    row = Math.floor(p / 7);
  if (col === 0 || col === 6 || row === 0 || row === 4) v -= 7; // 船边坠边风险
  for (const ally of s.units.slice(0, 3)) {
    if (!ally.hp) continue;
    if (dist(p, ally.pos) === 1) v -= 34; // 贴身会被追击连携
    // 击退线：从该队友看过来，身后一格是箱/边/人则会被撞。
    const x = col - (ally.pos % 7),
      y = row - Math.floor(ally.pos / 7);
    const step =
      Math.abs(x) >= Math.abs(y) ? Math.sign(x) || 1 : 7 * Math.sign(y);
    const aligned = x === 0 || y === 0 ? 1.35 : 1;
    const ready = ally.mp >= 2 && ally.scd === 0 ? 1 : 0.45;
    const behind = p + step,
      behind2 = p + step * 2;
    const blocked = (from: number, q: number) =>
      q < 0 ||
      q >= 35 ||
      dist(from, q) !== 1 ||
      C.blocks.includes(q) ||
      s.units.some((t) => t.hp && t !== a && t.pos === q);
    if (blocked(p, behind)) v -= 42 * aligned * ready;
    else if (blocked(behind, behind2)) v -= 18 * aligned * ready;
  }
  for (const mate of s.units.slice(3))
    if (mate.hp && mate !== a && dist(p, mate.pos) === 1) v += 3; // 保持队形
  if (p === a.pos) v += 2; // 不无谓横跳
  return v;
}
function reposition(s: Match, a: Unit, target: Unit) {
  const cells = [a.pos];
  for (let p = 0; p < 35; p++)
    if (
      dist(a.pos, p) === 1 &&
      !C.blocks.includes(p) &&
      !s.units.some((t) => t.hp && t.pos === p)
    )
      cells.push(p);
  const best = cells
    .map((p) => ({ p, v: cellScore(s, a, target, p) }))
    .sort((x, y) => y.v - x.v || x.p - y.p)[0];
  if (best && best.p !== a.pos && best.v > cellScore(s, a, target, a.pos) + 1) {
    a.pos = best.p;
    note(s, a.name + ' 调整站位至 ' + (best.p + 1) + ' 格');
  }
}
export function enemy(s: Match) {
  const a = s.units[s.actor];
  // 旗舰低血变招：装甲展开一次，之后齐射更重、间歇锁定残血。
  if (s.battle === 5 && a.id === 4 && !a.enraged && a.hp <= a.maxHp * 0.45) {
    a.enraged = true;
    a.shield += 20;
    note(s, '铁枭装甲展开！齐射加重，开始锁定残血');
    s.events.push({ id: a.id, text: '装甲展开', kind: 'shield' });
  }
  const enraged = s.battle === 5 && a.id === 4 && a.enraged;
  const b = enraged
    ? s.units
        .slice(0, 3)
        .filter((t) => t.hp)
        .sort((x, y) => x.hp + x.shield - (y.hp + y.shield) || x.id - y.id)[0]
    : intent(s, a);
  reposition(s, a, b);
  if (s.battle === 5 && a.id === 4 && a.turns % 2 === 1) {
    for (const t of s.units.slice(0, 3))
      if (t.hp) hit(s, t, (enraged ? 27 : 25) + ramp(s), '旗舰齐射');
  } else if (enraged) {
    hit(
      s,
      b,
      Math.max(6, 27 + (beats(a, b) ? 4 : 0) + ramp(s) - coverOf(b)),
      a.name + ' · 绝境锁定',
    );
  } else {
    hit(s, b, Math.max(6, shotDamage(s, a, b)), a.name + ' · 火炮');
  }
  if (a.dot) {
    const n = 6 * a.dot;
    a.dot--;
    hit(s, a, n, '持续伤害');
  }
}
