import data from './skybrigade_pc.json';
export const C = data;
export type Unit = {
  id: number;
  name: string;
  hp: number;
  maxHp: number;
  mp: number;
  cd: number;
  scd: number;
  el: number;
  speed: number;
  atb: number;
  pos: number;
  shield: number;
  ap: number;
  dot: number;
  turns: number;
  enraged: boolean;
};
export type Match = {
  seed: number;
  phase: 'PLAY' | 'VICTORY' | 'DEFEAT' | 'SUPPLY';
  units: Unit[];
  actor: number;
  target: number;
  turn: number;
  tick: number;
  battle: number;
  log: string[];
  power: number;
  armor: number;
  charge: number;
  gauge: number;
  marked: number;
  events: { id: number; text: string; kind?: string }[];
};
export function squad(battle: number, armor: number): Unit[] {
  return C.hp.map((hp, id) => {
    const maxHp =
      hp +
      (id < 3
        ? armor
        : (battle - 1) * 24 + (id === 4 && battle === 5 ? 130 : 0));
    return {
      id,
      name: [...C.allies, ...C.enemies][id],
      hp: maxHp,
      maxHp,
      mp: 6,
      cd: 0,
      scd: 0,
      el: [0, 1, 2, 1, 2, 0][id],
      speed: C.speed[id],
      atb: 0,
      pos:
        id < 3
          ? C.cells[id][0] + C.cells[id][1] * 7
          : C.formations[battle - 1][id - 3],
      shield: 0,
      ap: 0,
      dot: 0,
      turns: 0,
      enraged: false,
    };
  });
}
export function note(s: Match, t: string) {
  s.log.unshift(t);
  s.log.length = Math.min(s.log.length, 48);
}
export function hit(s: Match, t: Unit, num: number, source: string) {
  if (!t.hp) return;
  const block = Math.min(t.shield, num);
  t.shield -= block;
  const n = Math.min(t.hp, num - block);
  t.hp -= n;
  const msg = (block ? '盾 −' + block + '  ' : '') + (n ? '−' + n : '');
  const kind = source.includes('坠边')
    ? 'edge'
    : source.includes('连锁')
      ? 'chain'
      : source.includes('碎片')
        ? 'shard'
        : source.includes('碰撞') || source.includes('冲击波')
          ? 'crash'
          : source.includes('震荡炮')
            ? 'cannon'
            : source.includes('齐射') || source.includes('锁定')
              ? 'volley'
              : source.includes('持续')
                ? 'dot'
                : source.includes('追击')
                  ? 'follow'
                  : source.includes('×')
                    ? 'crit'
                    : block && !n
                      ? 'shield'
                      : 'hit';
  const tag = source.includes('坠边')
    ? ' 坠边!'
    : source.includes('连锁')
      ? ' 连锁'
      : source.includes('碎片')
        ? ' 碎片'
        : source.includes('蓄势')
          ? ' 蓄势'
          : source.includes('×')
            ? ' 克制'
            : '';
  s.events.push({ id: t.id, text: msg + tag, kind });
  note(s, source + ' → ' + t.name + ' ' + msg);
  if (!t.hp) {
    if (t.id === 4) {
      s.charge = -1;
      s.marked = -1;
    }
    if (t.id === s.marked) s.marked = -1;
    t.atb = t.ap = t.dot = t.shield = 0;
    note(s, t.name + ' 退场');
  }
}
export function heal(s: Match, t: Unit, num: number) {
  if (!t.hp) return;
  let n = Math.min(t.maxHp - t.hp, num);
  t.hp += n;
  if (n) s.events.push({ id: t.id, text: '+' + n, kind: 'heal' });
}
export function verdict(s: Match) {
  if (!s.units.some((u) => u.hp && u.id < 3)) s.phase = 'DEFEAT';
  else if (!s.units.some((u) => u.hp && u.id >= 3))
    s.phase = s.battle < 5 ? 'SUPPLY' : 'VICTORY';
  if (s.phase !== 'PLAY') {
    s.actor = s.target = -1;
    return true;
  }
  return false;
}
