// Fails if a production build holds the made-up data or its switch (src/lib/madeUpSwitch.ts).
// Run after `next build`; CI builds with MADE_UP_DATA=1 set, to show that the switch does nothing there.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const FORBIDDEN = ['made-up-', 'MADE_UP_DATA', 'Cara Placeholder'];
// In every build: finding it shows that the search looks in the right files.
const EXPECTED = 'cluster-notebook denied this request';

const root = path.resolve(import.meta.dirname, '..', '.next');
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter(f => f.isFile())
  .map(f => path.join(f.parentPath, f.name))
  .filter(f => !f.endsWith('.map')) // never run; they quote the source, the switch's included
  .filter(f => !/^(cache|dev)[\\/]/.test(path.relative(root, f)));

const found = [];
let expectedSeen = false;
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  expectedSeen ||= text.includes(EXPECTED);
  for (const word of FORBIDDEN) if (text.includes(word)) found.push(`${path.relative(root, file)}: ${word}`);
}

if (!expectedSeen) {
  console.error(`check-build: "${EXPECTED}" is not in the build output, so this check can't be trusted. Was the app built?`);
  process.exit(2);
}
if (found.length) {
  console.error(`check-build: made-up data is in the production build:\n${found.join('\n')}`);
  process.exit(1);
}
console.log(`check-build: no made-up data in ${files.length} files`);
