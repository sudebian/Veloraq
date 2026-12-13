import { writeFile } from 'node:fs/promises';
const urls = {
  github: 'https://api.github.com/search/repositories?q=veloraq+in:name&per_page=5',
  npm: 'https://registry.npmjs.org/veloraq',
  crates: 'https://crates.io/api/v1/crates/veloraq',
};
const results = {
  checkedAt: new Date().toISOString(),
  name: 'Veloraq',
  provisional: true,
  uniquenessVerified: false,
  results: [],
};
for (const [service, url] of Object.entries(urls)) {
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': 'Veloraq-name-research/0.1.0' },
      signal: AbortSignal.timeout(15000),
    });
    const value = await r.json();
    results.results.push({
      service,
      url,
      status: r.status,
      totalCount: service === 'github' ? value.total_count : undefined,
      message:
        r.status === 404
          ? 'Exact package not found at time of check'
          : service === 'github'
            ? `${value.total_count ?? 'unknown'} repository search results`
            : 'Review response manually',
    });
  } catch (e) {
    results.results.push({ service, url, error: e.message });
  }
}
await writeFile('docs/name-research.json', JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify(results, null, 2));
