import { dist, push, follow, walk } from './cannon';
import { squad, type Match, note, verdict, hit, C } from './party_ledger';
import { next } from './turn_queue';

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
  if (w === 'target' && id >= 3 && s.units[id]?.hp) {
    s.target = id;
    return true;
  }
  // TODO: Validate actions, update resources, resolve effects and enemy turns, then judge the result.
  return false;
}
