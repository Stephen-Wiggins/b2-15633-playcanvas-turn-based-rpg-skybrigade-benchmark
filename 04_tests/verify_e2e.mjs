import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const arg = (key, def) =>
  process.argv.includes(key)
    ? process.argv[process.argv.indexOf(key) + 1]
    : def;
const target = arg('--target', '03_reference_solution'),
  seed = Number(arg('--seed', 20261227)) >>> 0;
const req = createRequire(path.resolve(target, 'package.json'));
const { chromium } = req('playwright');
const { preview } = await import(
  pathToFileURL(path.resolve(target, 'node_modules/vite/dist/node/index.js'))
);
const site = process.argv.includes('--offline')
  ? null
  : await preview({
      root: path.resolve(target),
      preview: { host: '127.0.0.1', port: 0 },
    });
const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (fs.existsSync(mac) ? mac : undefined),
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
  ],
});
const touch = process.argv.includes('--touch');
const page = await browser.newPage({ viewport: { width: 1280, height: 720 },hasTouch:touch,isMobile:touch });
const testedMoves=[];
let centerChecks=0;
const errors = [],
  checks = {},
  route = [
    't3',
    'spell',
    'm17',
    'm18',
    't4',
    'special',
    't5',
    'spell',
    't4',
    'special',
    't3',
    'basic',
    'power',
    'm1',
    'm2',
    't3',
    'spell',
    'm23',
    'm30',
    't4',
    'spell',
    'm15',
    'm16',
    't5',
    'spell',
    'm3',
    'm4',
    't3',
    'special',
    'm31',
    'm32',
    't5',
    'special',
    't4',
    'basic',
    'power',
    'm1',
    't3',
    'spell',
    'm17',
    't4',
    'spell',
    't5',
    'spell',
    'm2',
    'm3',
    't4',
    'special',
    't3',
    'special',
    't5',
    'basic',
    'power',
    'm9',
    'm10',
    't3',
    'spell',
    't4',
    'spell',
    'm15',
    't5',
    'spell',
    'm11',
    'm12',
    't4',
    'special',
    'm9',
    'm2',
    't3',
    'special',
    'm16',
    'm23',
    't5',
    'special',
    'power',
    'm9',
    'm10',
    't3',
    'spell',
    'm23',
    'm30',
    't4',
    'spell',
    'm15',
    'm16',
    't5',
    'spell',
    'm11',
    't4',
    'special',
    'm31',
    't3',
    'special',
    'm17',
    'm18',
    't5',
    'special',
    'm12',
    't4',
    'basic',
    't4',
    'basic',
    't4',
    'basic',
  ];
page.setDefaultTimeout(30000);
if (!site) await page.context().setOffline(true);
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
const state = () => page.evaluate(() => window.__GAME_DEBUG__);
const click = async (key, n) => {
  const button=page
    .locator(
      (key === 'target' ? '#labels ' : '') +
        '[data-act="' +
        key +
        '"]' +
        (n === undefined ? '' : '[data-n="' + n + '"]'),
    );
  if (touch) await button.tap();
  else await button.click();
};
const settled = async () => {
  await page.waitForFunction(
    () => {
      let g = window.__GAME_DEBUG__;
      return g && (g.ready || g.phase !== 'PLAY');
    },
    null,
    { polling: 40, timeout: 20000 },
  );
  return state();
};
const shot = async (name) => {
  if (!touch && target.startsWith('03') && site)
    await page.screenshot({ path: 'docs/' + name + '.png' });
};
async function restart() {
  if ((await state()).phase === 'PLAY') await click('reset');
  await click('restart');
  const q = await settled();
  assert.deepEqual(q, start);
}
async function step(key) {
  if (key.startsWith('m')) {
    const dest=Number(key.slice(1));
    const before=await state();
    await click('move',dest);
    testedMoves.push([before.battle,dest]);
    assert.equal((await state()).units[before.actor].pos,dest);
  }
  else if (key.startsWith('t')) {
    const id = Number(key.slice(1));
    await click('target',id);
    assert.equal((await state()).target,id);
  }
  else await click(key);
  const q = await settled();
  assert(
    q.units.every(
      (u) =>
        u.hp >= 0 && u.hp <= u.maxHp && u.mp >= 0 && u.mp <= 6 && u.dot >= 0,
    ),
  );
  assert(q.order.every((i) => q.units[i].hp > 0));
  return q;
}
let start;
try {
  const url = site
    ? site.resolvedUrls.local[0]
    : pathToFileURL(
        path.resolve(fs.readdirSync('.').find((f) => f.endsWith('.html'))),
      ).href;
  await page.goto(url + '?seed=' + seed);
  start = await settled();
  assert.deepEqual(errors, []);
  assert.equal(start.actor, 0);
  assert.equal(start.units.length, 6);
  assert(
    await page.evaluate(
      () => !!document.querySelector('canvas').getContext('webgl2'),
    ),
  );
  await page.evaluate(() => {
    let s = window.__GAME_DEBUG__;
    s.units[0].hp = -1;
  });
  assert.deepEqual(await state(), start);
  await shot('opening');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  assert(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= 390 &&
        document.querySelector('footer').getBoundingClientRect().bottom <= 845,
    ),
  );
  await shot('mobile');
  const pick=page.locator('#roster [data-n="4"]');
  if (touch) await pick.tap(); else await pick.click();
  assert.equal((await state()).target, 4);
  if (!touch) await page.setViewportSize({ width: 1280, height: 720 });
  await click('fast');
  await click('target', 3);
  assert.equal((await state()).target, 3);
  await click('spell');
  const first = await state();
  assert.equal(
    first.units[3].hp,
    start.units[3].hp - 45,
    'MISSING_COMBAT: expected 30 × 1.5',
  );
  assert.equal(first.units[0].mp, 3);
  assert.equal(first.units[0].cd, 3);
  assert.equal(first.actor, 1);
  await settled();
  checks['REQ-01'] = '选敌、队列、焰炮燃烧弹克制伤害 45、扣蓝 3、初始冷却 3';
  assert.equal(new Set(start.order).size, start.order.length, 'queue duplicates');
  await restart();
  {
    const a = await step('special');
    assert.equal(a.units[0].mp, 4, 'cannon costs 2 MP');
    assert.equal(a.units[0].scd, 3, 'cannon cooldown set');
    assert.equal(a.units[3].pos, 12);
    assert.equal(a.units[3].hp, start.units[3].hp - 41);
    await restart();
    await page.keyboard.press('ArrowRight'); assert.equal((await settled()).units[0].pos,9);
    await click('move',10); await settled();
    const b = await step('guard');
    await click('target', 3);
    const c = await step('basic');
    assert(c.log.some((l) => l.includes('Follow-up')));
    await restart();
    const d = await step('spell');
    assert.equal(d.units[3].dot, 2);
    const e = await step('pass');
    assert.equal(e.units[3].hp, d.units[3].hp - 12);
    assert.equal(e.units[3].dot, 1);
    checks['REQ-02'] = '滑行一格蓄势撞箱 15 + 26，邻接追击，震荡炮耗 2 MP 冷却 3';
    checks['REQ-03'] = '两层状态在敌方行动后扣 12 并降至一层';
  }

  await restart();
  let q = start,
    seen = new Set(),
    cd = false,
    areas = false;
  for (const [i, key] of route.entries()) {
    const prev = q;
    if(prev.phase==='PLAY'){
      const hits=await page.evaluate(()=>{
        const buttons=[...document.querySelectorAll('#tiles .go, #labels button[data-act=target]')];
        const missed=[];
        for(const b of buttons){
          const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
          const el=document.elementFromPoint(x,y);
          if(el?.closest('button')!==b)missed.push([b.dataset.act,b.dataset.n,x,y,el?.outerHTML.slice(0,130),document.querySelector('#world').scrollLeft,document.querySelector('#tiles').style.transform]);
        }
        return {count:buttons.length,missed};
      });
      assert.deepEqual(hits.missed,[], 'Blocked center at step '+i+' '+hits.missed.join(','));
      centerChecks+=hits.count;
    }
    q = await step(key);
    if (q.phase === 'PLAY' && q.units[q.actor].cd) {
      assert(await page.locator('[data-act=spell]').isDisabled());
      cd = true;
    }
    if (q.charge >= 0) areas = true;
    if (prev.phase === 'SUPPLY') {
      assert.equal(q.battle,prev.battle+1);
      assert.equal(q.power,prev.power+(key==='power'?4:0));
      assert.equal(q.armor,prev.armor+(key==='armor'?14:0));
      assert(q.units.slice(0,3).every(u=>u.hp===u.maxHp && u.mp===6));
    }
    if (i === 3) await shot('combat');
    seen.add(q.battle);
  }
  assert(cd);
  assert.equal(q.phase, 'VICTORY');
  assert.equal(q.battle, 5);
  assert.equal(seen.size, 5);
  assert(testedMoves.some(([wave,cell])=>wave===4 && cell===11));
  assert(testedMoves.some(([wave,cell])=>wave===5 && cell===12));
  assert(q.units.slice(3).every((u) => u.hp === 0));
  assert(q.units.slice(0, 3).some((u) => u.hp > 0));
  await page.keyboard.press('1');
  assert.deepEqual(await state(), q);
  await shot('victory');
  const win = q.units.map((u) => u.hp);
  await restart();
  q = start;
  for (let i = 0; i < 55 && q.phase === 'PLAY'; i++) q = await step('pass', true);
  assert.equal(q.phase, 'DEFEAT');
  assert(q.units.slice(0, 3).every((u) => u.hp === 0));
  await shot('defeat');
  await restart();
  checks['REQ-04'] = '地形杀固定路线五战胜利（逐风阵亡险胜）、终局锁定、待机团灭及两次重开';
  assert.deepEqual(errors, []);
  checks['REQ-05'] =
    'SwiftShader WebGL2、移动端、快照隔离、重开与初态逐字段相同';
  const report = {
    source: site ? "vite preview" : "file:// (offline)",
    target,
    seed,
    checks,
    result: 'PASS',
    errors,
    win,
    browser: browser.version(),
    node: process.version,
    actions: route,
    controls: { mode: touch ? "touch" : "mouse", centerChecks, testedMoves },
  };
  console.log(JSON.stringify(report));
  const dest = arg('--report', null);
  if (dest) fs.writeFileSync(dest, JSON.stringify(report, null, 2));
} catch (e) {
  console.error(
    e.message,
    errors,
    JSON.stringify(await state().catch(() => null))?.slice(0, 1500),
  );
  process.exitCode = e.message.includes('MISSING_COMBAT') ? 1 : 2;
} finally {
  await browser.close();
  if (site) await site.close();
}
