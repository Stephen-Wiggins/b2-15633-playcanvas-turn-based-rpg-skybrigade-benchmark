import { C, type Match, type Unit, note, hit } from './party_ledger';
export const dist = (p: number, q: number) =>
  Math.abs((p % 7) - (q % 7)) + Math.abs(Math.floor(p / 7) - Math.floor(q / 7));
export function walk(s: Match, a: Unit, p: number) {
  if (
    a.ap < 1 ||
    p < 0 ||
    p >= 35 ||
    dist(p, a.pos) !== 1 ||
    C.blocks.includes(p) ||
    s.units.some((u) => u.hp && u.pos === p)
  )
    return false;
  a.ap--;
  a.pos = p;
  note(s, a.name + ' 换位至 ' + (p + 1) + ' 格');
  return true;
}
export function push(s: Match, a: Unit, b: Unit) {
  const x = (b.pos % 7) - (a.pos % 7),
    y = Math.floor(b.pos / 7) - Math.floor(a.pos / 7);
  const step = Math.abs(x) >= Math.abs(y) ? Math.sign(x) : 7 * Math.sign(y);
  hit(s, b, 15 + s.power, a.name + ' · 震荡炮');
  for (let i = 0; i < 2 && b.hp; i++) {
    let p = b.pos + step;
    const other = s.units.find((t) => t.hp && t.pos === p);
    if (
      other ||
      C.blocks.includes(p) ||
      p < 0 ||
      p >= 35 ||
      dist(b.pos, p) !== 1
    ) {
      hit(s, b, 23, '碰撞');
      if (other) hit(s, other, 14, '冲击波');
      break;
    }
    b.pos = p;
    note(s, b.name + ' 被击退至 ' + (p + 1) + ' 格');
  }
}
export function follow(s: Match, a: Unit, b: Unit) {
  const ally = s.units.find(
    (t) => t.id < 3 && t !== a && t.hp && dist(t.pos, b.pos) === 1,
  );
  if (ally && b.hp) hit(s, b, 13 + s.power, ally.name + ' · 追击 Follow-up');
}
