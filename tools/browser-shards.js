// Playwright discovery owns membership. Historical seconds only affect ordering.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const seconds = require('./browser-seconds.json');

function plan(suites, count) {
  assert(Number.isInteger(count) && count > 0 && suites.length >= count);
  const files = suites.map(s => s.file);
  assert.equal(new Set(files).size, files.length);
  const weight = file => seconds[file] ?? 60;
  files.sort((a,b) => weight(b) - weight(a) || a.localeCompare(b, 'en'));
  const groups = Array.from({length: count}, () => ({ files: [], seconds: 0 }));
  for (const file of files) {
    // Playwright test-list reserves these delimiters for projects and titles.
    assert(/^[\w./-]+$/.test(file), 'Unsupported test-list path: ' + file);
    const next = groups.reduce((a,b) => a.seconds <= b.seconds ? a : b);
    next.files.push(file);
    next.seconds += weight(file);
  }
  return groups;
}

if (require.main === module) {
  const [inventory, index, count, output] = process.argv.slice(2);
  const report = JSON.parse(fs.readFileSync(inventory, 'utf8'));
  assert.deepEqual(report.errors, []);
  const groups = plan(report.suites, Number(count));
  console.log('Estimated test seconds before worker parallelism:', groups.map(g => g.seconds));
  const group = groups[Number(index) - 1];
  assert(group.files.length);
  fs.writeFileSync(output, group.files.join('\n') + '\n');
}
module.exports = { plan };
