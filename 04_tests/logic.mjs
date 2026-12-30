import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from '../03_reference_solution/node_modules/vite/dist/node/index.js';
const root = fileURLToPath(
  new URL('../03_reference_solution/', import.meta.url),
);
const server = await createServer({
  root,
  server: { middlewareMode: true, hmr: { port: 24721 }, ws: false },
  appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const load = (n) => server.ssrLoadModule('/src/' + n + '.ts');
  const { create, play } = await load('game');
  const { advance, order } = await load('turn_queue');
  const { can, use, damage, PROFILE } = await load('skill_matrix');
  const { hit } = await load('party_ledger');
  const { pushPreview, coverOf } = await load('cannon');
  const { intent, volleyNext } = await load('enemy_tactics');
  const s = create(20261227),
    a = s.units[0];
  for (const u of s.units) {
    u.speed = 30;
    u.atb = 0;
  }
  assert.equal(advance([...s.units].reverse()).actor.id, 0);
  assert.deepEqual(order(s), [0, 1, 2, 3, 4, 5]);
  a.mp = 2;
  assert(!can(s, 'spell'));
  assert(!use(s, 'spell'));
  assert.equal(a.mp, 2);
  a.mp = 6;
  a.cd = 1;
  assert(!use(s, 'spell'));
  assert.equal(a.mp, 6);
  a.cd = 0;
  a.shield = 24;
  hit(s, a, 30, 'test');
  assert.equal(a.maxHp - a.hp, 6);
  assert.equal(a.shield, 0);
  hit(s, s.units[3], 500, 'test');
  assert(!order(s).includes(3));
  assert(!play(s, 'target', 3));
  const v = create(20261227);
  v.units[4].pos = 12;
  assert(use(v, 'special'));
  assert.equal(v.units[3].hp, 27); // 62 - 15 炮 - 20 连锁碰撞
  assert.equal(v.units[4].hp, 72);
  // v2: cannon costs MP and cools down, cannot spam collisions
  assert.equal(v.units[0].mp, 4);
  assert.equal(v.units[0].scd, 3); // v3 隔两个本人行动
  assert(!can(v, 'special'));
  v.units[0].scd = 0;
  v.units[0].mp = 1;
  assert(!can(v, 'special'));
  assert(!use(v, 'special'));
  assert.equal(v.units[0].mp, 1);
  // v2: differentiated fleet profiles, no homogenized 19/48/24
  assert.deepEqual(
    PROFILE.map((p) => [p.basic, p.spell, p.shield]),
    [
      [22, 30, 30],
      [16, 34, 18],
      [18, 28, 26],
    ],
  );
  const d = create(20261227);
  assert.equal(damage(d, d.units[0], d.units[3], false), 22);
  assert.equal(damage(d, d.units[0], d.units[3], true), 45);
  assert.equal(damage(d, d.units[1], d.units[4], true), 51);
  assert.equal(damage(d, d.units[2], d.units[5], true), 42);
  // v2: queue lists each living unit once
  const ord = order(create(20261227));
  assert.equal(new Set(ord).size, ord.length);
  assert.equal(ord.length, 6);
  const q = create(7);
  q.units[3].dot = 2;
  assert(use(q, 'spell'));
  assert.equal(q.units[3].dot, 3);
  q.phase = 'SUPPLY';
  assert(play(q, 'armor'));
  assert.equal(q.units[0].maxHp, 124); // v3 装甲补给 +14
  assert.equal(q.battle, 2);

  for (const seed of [20261226, 20261227, 1, 77]) {
    let state = create(seed);
    for (let t = 0; t < 120 && state.phase === 'PLAY'; t++) {
      assert(state.units[state.actor].hp);
      assert(play(state, state.actor >= 3 ? 'ai' : 'pass'));
    }
    assert.equal(state.phase, 'DEFEAT');
  }
  // v3 地形杀：坠边 / 蓄势 / 撞箱碎片 / 掩体
  const e = create(20261227);
  e.units[3].pos = 13 - 1; // 12, 右侧是箱 13
  e.units[5].pos = 20; // 箱 13 下方相邻，吃碎片
  let pv = pushPreview(e, e.units[0], e.units[3]);
  assert.equal(pv.crash, 'crate');
  assert.equal(pv.crashDmg, 20);
  assert.deepEqual(pv.shardIds, [5]);
  assert.equal(pv.total, 15 + 20 + 7);
  e.units[3].pos = 6; // 右上船边
  e.units[0].pos = 4;
  pv = pushPreview(e, e.units[0], e.units[3]);
  assert.equal(pv.crash, 'edge');
  assert.equal(pv.crashDmg, 28);
  e.units[3].pos = 5; // 先滑一格再坠边 = 蓄势 34
  pv = pushPreview(e, e.units[0], e.units[3]);
  assert.equal(pv.crashDmg, 34);
  assert.deepEqual(pv.path, [6]);
  e.units[3].pos = 12; // 贴箱掩体 -6，炮击无视
  assert.equal(coverOf(e.units[3]), 6);
  assert.equal(damage(e, e.units[0], e.units[3], true), 45 - 6);
  // v3 AI：集火残血优先于克制
  const g = create(20261227);
  g.units[0].hp = 20; // 焰炮残血，风盗克逐风但应先收割焰炮
  assert.equal(intent(g, g.units[3]).id, 0);
  // v3 旗舰：齐射预告 + 低血变招
  const f = create(20261227);
  f.battle = 5;
  assert(volleyNext(f));
  f.units[4].turns = 1;
  assert(!volleyNext(f));
  // v3 平衡：无脑流（纯普攻/术法优先/震荡炮优先/纯坚守）全部失败
  const spam = (choose) => {
    let st = create(20261227);
    for (let t2 = 0; t2 < 400 && st.phase !== 'VICTORY' && st.phase !== 'DEFEAT'; t2++) {
      if (st.phase === 'SUPPLY') play(st, 'power');
      else if (st.actor >= 3) play(st, 'ai');
      else play(st, choose(st));
    }
    return st;
  };
  assert.equal(spam(() => 'basic').phase, 'DEFEAT');
  assert.equal(spam((st) => (can(st, 'spell') ? 'spell' : 'basic')).phase, 'DEFEAT');
  assert.equal(
    spam((st) => (can(st, 'special') ? 'special' : can(st, 'spell') ? 'spell' : 'basic')).phase,
    'DEFEAT',
  );
  assert.equal(spam(() => 'guard').phase, 'DEFEAT');
  {
    const invalid=create(20261227);
    invalid.units[0].mp=0;
    invalid.events.push({id:0,text:'previous',kind:'shield'});
    const before=structuredClone(invalid);
    for(const [cmd,id] of [['spell',0],['move',-1],['move',1.5],['target',0],['unknown',0]]){
      assert.equal(play(invalid,cmd,id),false);
      assert.deepEqual(invalid,before);
    }
    const edge=create(3);
    // 18 → 19 → 20 is a chain at the right rail. Cell 21 is on the next row.
    [18,7,8,19,20,21].forEach((pos,id)=>{edge.units[id].pos=pos});
    const pv=pushPreview(edge,edge.units[0],edge.units[3]);
    assert.equal(pv.chainDmg,14);
    const untouched=edge.units[5].hp;
    edge.target=3;
    assert(use(edge,'special'));
    assert.equal(edge.units[5].hp,untouched);
    const last=create(3);
    last.actor=3;
    last.units.forEach(u=>{u.hp=u.id===0||u.id===3?1:0});
    last.units[3].dot=1;
    assert(play(last,'ai'));
    assert.equal(last.units[3].atb,0);
    assert.equal(last.phase,'DEFEAT');
  }
  console.log(
    'PASS · tie order, cooldown, MP, shield, elimination, cannon cost/cooldown, profiles, queue, terrain chain/edge/shard/cover, AI focus, volley telegraph, spam policies fail, four defeat seeds',
  );
} finally {
  await server.close();
}
