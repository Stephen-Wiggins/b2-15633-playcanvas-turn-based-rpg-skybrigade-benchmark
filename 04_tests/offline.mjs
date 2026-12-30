import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const base = '03_reference_solution/dist/';
const read = (p) => fs.readFileSync(p, 'utf8');
const origin = read(base + 'index.html');
const js = read(base + origin.match(/src="\.\/(assets\/[^"]+\.js)"/)[1]);
const css = read(base + origin.match(/href="\.\/(assets\/[^"]+\.css)"/)[1]);
const html = origin
  .replace(/<link rel="stylesheet".*?>/, () => '<style>' + css + '</style>')
  .replace(
    /<script type="module".*?<\/script>/,
    () =>
      '<script type="module">\n/*\n' +
      read('LICENSE') +
      '\n' +
      read('docs/licenses/PlayCanvas.txt') +
      '\n*/\n' +
      js.replace(/<\/script/gi, '<\\/script') +
      '\n</script>',
  );
fs.writeFileSync('AetherTurn-06621.html', html);
