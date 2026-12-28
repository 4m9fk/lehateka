import { createHash } from 'node:crypto';
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dir = 'dist/lehoteka/browser';
const assets = readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && !['sw.js', '.nojekyll', '3rdpartylicenses.txt'].includes(entry.name))
  .map((entry) => entry.parentPath.slice(dir.length) + '/' + entry.name)
  .sort();
const worker = readFileSync('src/sw.js', 'utf8');
const hash = createHash('sha256').update(worker).update(JSON.stringify(assets));
for (const path of assets) hash.update(readFileSync(dir + path));
const version = hash.digest('hex').slice(0, 16);
writeFileSync(
  dir + '/sw.js',
  `const version = '${version}';\nconst assets = ${JSON.stringify(assets)};\n${worker}`,
);
copyFileSync('dist/lehoteka/3rdpartylicenses.txt', dir + '/3rdpartylicenses.txt');
writeFileSync(dir + '/.nojekyll', '');
