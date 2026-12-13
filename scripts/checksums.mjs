import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
const dir = process.argv[2];
if (!dir) throw new Error('Usage: node scripts/checksums.mjs <artifact-directory>');
const lines = [];
async function scan(folder) {
  for (const e of await readdir(folder, { withFileTypes: true })) {
    const p = path.join(folder, e.name);
    if (e.isDirectory()) await scan(p);
    else if (e.name !== 'SHA256SUMS.txt')
      lines.push(
        `${createHash('sha256')
          .update(await readFile(p))
          .digest('hex')}  ${path.relative(dir, p).replaceAll('\\', '/')}`,
      );
  }
}
await scan(dir);
await writeFile(path.join(dir, 'SHA256SUMS.txt'), lines.sort().join('\n') + '\n');
console.log(`${lines.length} checksums written.`);
