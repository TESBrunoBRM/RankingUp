const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { inspectGif } = require('./lib/gif.cjs');
const root = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'apps/api/data/exercises.es-en.json'), 'utf8'));
const output = path.join(root, 'artifacts/exercise-media-audit');
fs.mkdirSync(output, { recursive: true });
const limit = Number(process.argv.find(arg => arg.startsWith('--limit='))?.split('=')[1] ?? data.length);
const base = 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/';
const rows = data.slice(0, limit), results = new Array(rows.length);
let next = 0, completed = 0;
async function worker() {
  while (next < rows.length) {
    const index = next++, row = rows[index];
    const result = { id: row.id, name: row.name, path: row.gif, ok: false };
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch(base + row.gif, { signal: AbortSignal.timeout(18000) });
        if (!response.ok) throw Error(`HTTP ${response.status}`);
        const bytes = Buffer.from(await response.arrayBuffer());
        if (bytes.length > 5 * 1024 * 1024) throw Error('GIF too large');
        Object.assign(result, inspectGif(bytes), { ok: true, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
        delete result.error;
        break;
      } catch (error) { result.error = error.message; }
    }
    results[index] = result;
    if (++completed % 100 === 0) console.log(`Checked ${completed}/${rows.length} animated GIFs`);
  }
}
Promise.all(Array.from({ length: 8 }, worker)).then(() => {
  const report = { checkedAt: new Date().toISOString(), base, total: results.length, passed: results.filter(row => row.ok).length,
    failed: results.filter(row => !row.ok).length, results };
  fs.writeFileSync(path.join(output, 'catalog.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ...report, results: report.results.filter(row => !row.ok) }, null, 2));
  if (report.failed) process.exitCode = 1;
});
