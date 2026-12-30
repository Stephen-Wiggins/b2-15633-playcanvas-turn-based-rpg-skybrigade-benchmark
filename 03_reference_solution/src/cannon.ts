import { C, type Match, type Unit, note, hit } from './party_ledger';
export const dist = (p: number, q: number) =>
  Math.abs((p % 7) - (q % 7)) + Math.abs(Math.floor(p / 7) - Math.floor(q / 7));
// v3 地形杀：贴箱掩体减伤（普攻/术法/敌炮 −6），震荡炮与碰撞无视掩体。
export const coverOf = (u: Unit) =>
  C.blocks.some((p) => dist(u.pos, p) === 1) ? 6 : 0;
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
// 击退方向：沿攻击者到目标的主轴。
export function pushStep(a: Unit, b: Unit) {
  const x = (b.pos % 7) - (a.pos % 7),
    y = Math.floor(b.pos / 7) - Math.floor(a.pos / 7);
  return Math.abs(x) >= Math.abs(y) ? Math.sign(x) || 1 : 7 * Math.sign(y);
}
const offBoard = (from: number, p: number) =>
  p < 0 || p >= 35 || dist(from, p) !== 1;
export type PushPreview = {
  step: number;
  path: number[];
  crash: 'crate' | 'edge' | 'unit' | null;
  crashCell: number;
  crashDmg: number;
  chainId: number;
  chainDmg: number;
  shardIds: number[];
  total: number;
};
// 不改状态地预演一次震荡炮：路径、撞点类型、连锁与碎片收益，UI 与 AI 共用。
export function pushPreview(s: Match, a: Unit, b: Unit): PushPreview {
  const step = pushStep(a, b);
  const out: PushPreview = {
    step,
    path: [],
    crash: null,
    crashCell: -1,
    crashDmg: 0,
    chainId: -1,
    chainDmg: 0,
    shardIds: [],
    total: 15 + s.power,
  };
  let pos = b.pos;
  for (let i = 0; i < 2; i++) {
    const p = pos + step;
    const other = s.units.find((t) => t.hp && t.pos === p && t !== b);
    const momentum = i > 0 ? 6 : 0; // 先滑一格再撞 = 蓄势碰撞
    if (offBoard(pos, p)) {
      out.crash = 'edge';
      out.crashCell = pos;
      out.crashDmg = 28 + momentum;
      break;
    }
    if (C.blocks.includes(p)) {
      out.crash = 'crate';
      out.crashCell = p;
      out.crashDmg = 20 + momentum;
      out.shardIds = s.units
        .filter((t) => t.hp && t.id >= 3 && t !== b && dist(t.pos, p) === 1)
        .map((t) => t.id);
      break;
    }
    if (other) {
      out.crash = 'unit';
      out.crashCell = p;
      out.crashDmg = 20 + momentum;
      out.chainId = other.id;
      // 连锁：被撞者再被顶一格，顶不动则二次碰撞。
      const q = p + step;
      const third = !offBoard(p,q) && s.units.find(
        (t) => t.hp && t.pos === q && t !== b && t !== other,
      );
      out.chainDmg =
        (offBoard(p, q) || C.blocks.includes(q) || third ? 14 : 12) +
        (third ? 9 : 0);
      break;
    }
    pos = p;
    out.path.push(p);
  }
  out.total += out.crashDmg + out.chainDmg + out.shardIds.length * 7;
  return out;
}
export function push(s: Match, a: Unit, b: Unit) {
  const pv = pushPreview(s, a, b);
  const step = pv.step;
  hit(s, b, 15 + s.power, a.name + ' · 震荡炮');
  for (let i = 0; i < 2 && b.hp; i++) {
    const p = b.pos + step;
    const other = s.units.find((t) => t.hp && t.pos === p);
    const momentum = i > 0;
    if (offBoard(b.pos, p)) {
      hit(s, b, 28 + (momentum ? 6 : 0), momentum ? '蓄势坠边' : '坠边');
      note(s, b.name + ' 撞上船舷，险些坠入云海');
      break;
    }
    if (C.blocks.includes(p)) {
      hit(s, b, 20 + (momentum ? 6 : 0), momentum ? '蓄势碰撞' : '碰撞');
      for (const id of pv.shardIds)
        if (s.units[id].hp) hit(s, s.units[id], 7, '箱体碎片');
      break;
    }
    if (other) {
      hit(s, b, 20 + (momentum ? 6 : 0), momentum ? '蓄势碰撞' : '碰撞');
      if (other.hp) {
        const q = other.pos + step;
        const third = s.units.find(
          (t) => t.hp && t.pos === q && t !== other && t !== b,
        );
        if (offBoard(other.pos, q) || C.blocks.includes(q)) {
          hit(s, other, 14, '连锁碰撞');
        } else if (third) {
          hit(s, other, 14, '连锁碰撞');
          hit(s, third, 9, '连锁冲击');
        } else {
          hit(s, other, 12, '冲击波');
          other.pos = q;
          note(s, other.name + ' 被连锁顶退至 ' + (q + 1) + ' 格');
        }
      }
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
