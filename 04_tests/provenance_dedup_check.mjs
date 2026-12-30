import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = (p) => fs.readFileSync(p, 'utf8');
const hash = (a) => createHash('sha256').update(a).digest('hex');
const r = '03_reference_solution/',
  t = '02_starter_project/';
const name = fs.readdirSync(r + 'src').find((n) => n.endsWith('.json'));
const config = read(r + 'src/' + name);
assert.equal(read(t + 'src/' + name), config);
const rules = ['skill_matrix', 'enemy_tactics', 'game']
  .map((n) => read(r + 'src/' + n + '.ts'))
  .join('\n');
const peers = JSON.parse(read('04_tests/fingerprints.json'));
const mine = peers.find((p) => p.id === JSON.parse(config).id);
assert.equal(mine.config, hash(config));
assert.equal(mine.rules, hash(rules));
assert(new Set(peers.map((p) => p.config)).size === peers.length);
assert(new Set(peers.map((p) => p.rules)).size === peers.length);
for (const folder of [r, t]) {
  const lock = JSON.parse(read(folder + 'package-lock.json'));
  assert.equal(lock.packages['node_modules/playcanvas'].version, '2.25.0');
  for (const [pkg, v] of Object.entries(lock.packages)) {
    if (!pkg) continue;
    assert(!/AGPL|(^|\s)GPL/.test(v.license || ''), pkg);
    assert(
      /^https:\/\/registry\.npmjs\.org\//.test(v.resolved) && v.integrity,
      pkg,
    );
  }
  for (const file of fs.readdirSync(folder + 'src')) {
    const src = read(path.join(folder, 'src', file));
    assert(
      !/https?:\/\/|\/Users\/|Bearer\s+[a-zA-Z0-9]|ghp_[a-zA-Z0-9]|BEGIN PRIVATE KEY/.test(
        src,
      ),
      file,
    );
  }
}
assert(read('PROVENANCE_AND_LICENSE.md').includes('AI'));
for (const f of [
  'PlayCanvas.txt',
  'Vite.md',
  'WebXR-types.txt',
  'Playwright.txt',
  'TypeScript.txt',
])
  assert(read('docs/licenses/' + f).length > 500);
assert(
  read('AetherTurn-' + JSON.parse(config).number + '.html').includes(
    read('docs/licenses/PlayCanvas.txt'),
  ),
);
console.log(
  JSON.stringify({
    id: mine.id,
    checked: peers.map((p) => p.id),
    result: 'PASS',
    config: mine.config,
    rules: mine.rules,
  }),
);
