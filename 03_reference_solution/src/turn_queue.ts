import { type Match, type Unit } from './party_ledger';
export function advance(units: Unit[]) {
  const live = units.filter((u) => u.hp > 0);
  const steps = Math.max(
    0,
    Math.min(...live.map((u) => Math.ceil((600 - u.atb) / u.speed))),
  );
  for (const u of live) u.atb += steps * u.speed;
  const actor = live.sort((a, b) => b.atb - a.atb || a.id - b.id)[0];
  return { steps, actor };
}
export function order(s: Match) {
  if (s.phase !== 'PLAY') return [];
  const copy = s.units.map((u) => ({ ...u })),
    out = [s.actor];
  const alive = copy.filter((u) => u.hp > 0).length;
  copy[s.actor].atb -= 600;
  // 行动条只列每名存活者一次：快者第二次出手不挤掉慢者（修重复名字 bug）。
  for (let i = 0; i < 40 && out.length < alive; i++) {
    const { actor } = advance(copy);
    if (!out.includes(actor.id)) out.push(actor.id);
    actor.atb -= 600;
  }
  return out;
}
export function next(s: Match) {
  const { actor: a, steps } = advance(s.units);
  s.tick += steps;
  s.actor = a.id;
  s.turn++;
  a.turns++;
  a.ap = 2;
  a.cd = Math.max(0, a.cd - 1);
  a.scd = Math.max(0, a.scd - 1);
  const enemy = s.units.slice(3).filter((u) => u.hp);
  s.target = enemy.find((u) => u.el === (a.el + 1) % 3)?.id ?? enemy[0].id;
}
