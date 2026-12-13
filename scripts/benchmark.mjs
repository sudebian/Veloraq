import { execute, registry } from '../dist-sdk/sdk/index.js';
import { writeFile, mkdir } from 'node:fs/promises';
const input = JSON.stringify(
  Array.from({ length: 5000 }, (_, id) => ({ id, name: `item-${id}`, active: true })),
);
const samples = [];
for (let i = 0; i < 25; i++) {
  const t = performance.now();
  await execute('json.format', input);
  samples.push(performance.now() - t);
}
samples.sort((a, b) => a - b);
const report = {
  date: new Date().toISOString(),
  platform: process.platform,
  arch: process.arch,
  node: process.version,
  actionCount: registry.length,
  operation: 'json.format',
  inputCharacters: input.length,
  iterations: samples.length,
  medianMs: samples[12],
  p95Ms: samples[23],
  scope: 'In-process Node engine only. Not desktop startup, idle memory, or UI latency.',
};
await mkdir('artifacts', { recursive: true });
await writeFile('artifacts/benchmark.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
