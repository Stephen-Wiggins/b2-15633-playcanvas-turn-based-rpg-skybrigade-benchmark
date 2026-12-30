import { dist, push, follow, walk } from './cannon';
import { squad, type Match, note, verdict, hit, C } from './party_ledger';
import { next } from './turn_queue';
import { can, use } from './skill_matrix';
import { enemy } from './enemy_tactics';
export function create(seed: number): Match {
  const s: Match = {
    seed,
    units: squad(1, 0),
    phase: 'PLAY',
    turn: 0,
    actor: -1,
    target: -1,
    tick: 0,
    battle: 1,
    log: [],
    power: 0,
    armor: 0,
    gauge: 0,
    marked: -1,
    charge: -1,
    events: [],
  };
  next(s);
  return s;
}
export function play(s: Match, w: string, id = -1) {
  if (s.phase === 'SUPPLY') {
    if (w === 'power' || w === 'armor') {
      if (w === 'power') s.power += 4;
      else s.armor += 14;
      s.battle++;
      s.turn = 0;
      s.units = squad(s.battle, s.armor);
      s.phase = 'PLAY';
      s.events = [];
      next(s);
      note(s, '登舰 · ' + C.ports[s.battle - 1]);
      return true;
    }
    return false;
  }
  if (s.phase !== 'PLAY') return false;
  const a = s.units[s.actor];
  if (w === 'target') {
    if (!Number.isInteger(id)) return false;
    if (a.id >= 3 || id < 3 || !s.units[id]?.hp) return false;
    s.target = id;
    return true;
  }
  if (a.id >= 3 !== (w === 'ai')) return false;
  if (w === 'move' && a.id < 3) {
    if (!Number.isInteger(id) || !walk(s, a, id)) return false;
    s.events = [];
    return true;
  }
  if (w !== 'ai' && !can(s,w)) return false;
  s.events = [];
  if (w === 'ai') enemy(s);
  else if (!use(s, w)) return false;
  a.atb = a.hp ? Math.max(0, a.atb - 600) : 0;
  a.ap = 0;
  if (!verdict(s)) next(s);
  return true;
}
