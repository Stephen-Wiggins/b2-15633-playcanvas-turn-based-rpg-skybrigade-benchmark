import { dist, push, follow, walk } from './cannon';
import { C, type Match, type Unit, hit, heal, note } from './party_ledger';
export const beats = (a: Unit, b: Unit) => (a.el + 1) % 3 === b.el;
export function damage(s: Match, a: Unit, b: Unit, magic: boolean) {
  return Math.floor(
    ((magic ? 32 : 19) + s.power) * (magic && beats(a, b) ? 1.5 : 1) * 1,
  );
}
export function can(s: Match, w: string) {
  if (s.phase !== 'PLAY' || s.actor >= 3) return false;
  const a = s.units[s.actor],
    b = s.units[s.target];
  if (!b || !b.hp || b.id < 3) return false;
  if (w === 'pass' || w === 'guard') return true;
  if (w === 'spell' && (a.mp < 3 || a.cd > 0)) return false;
  return ['basic', 'spell', 'special'].includes(w);
}
