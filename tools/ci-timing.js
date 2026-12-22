// One Actions attempt, excluding the reporting job (still running) and queue time.
const { jobs } = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
const seconds = item => (Date.parse(item.completed_at) - Date.parse(item.started_at)) / 1000;
const done = jobs.filter(job => job.conclusion !== 'skipped' && Number.isFinite(seconds(job)));
console.log('### CI timings (seconds)\n');
console.log('|Job|Result|Seconds|Steps ≥1s|\n|---|---|---:|---|');
for (const job of done) {
  const steps = job.steps.filter(step => seconds(step) >= 1)
    .map(step => step.name.split('\n')[0].replaceAll('|', '/') + ': ' + seconds(step));
  console.log('|%s|%s|%s|%s|', job.name, job.conclusion, seconds(job), steps.join(' · '));
}
if (done.length) {
  const span = Math.max(...done.map(j => Date.parse(j.completed_at))) - Math.min(...done.map(j => Date.parse(j.started_at)));
  const total = done.reduce((sum, j) => sum + seconds(j), 0);
  console.log('\nElapsed %ds · summed runner time %ds (completed jobs this attempt, excluding gate and billing rounding).', span / 1000, total);
}
console.log('\nSkipped jobs:', jobs.filter(j => j.conclusion === 'skipped').map(j => j.name).join(', ') || 'none');
