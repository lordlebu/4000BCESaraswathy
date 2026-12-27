const fs = require('node:fs');
const assert = require('node:assert/strict');

function verified(run, sha, repo, trigger) {
  return Boolean(run && run.event === 'push' && run.head_branch === 'main'
    && run.head_repository?.full_name === repo && run.head_sha === sha
    && run.status === 'completed' && run.conclusion === 'success'
    && Number.isSafeInteger(run.id) && (!trigger || String(run.id) === trigger));
}

if (require.main === module) {
  const { GITHUB_SHA, GITHUB_REPOSITORY, GITHUB_OUTPUT, TRIGGER } = process.env;
  const [run] = JSON.parse(fs.readFileSync(0, 'utf8')).workflow_runs;
  assert(verified(run, GITHUB_SHA, GITHUB_REPOSITORY, TRIGGER), 'No matching successful main push CI');
  fs.appendFileSync(GITHUB_OUTPUT, 'run=' + run.id + '\n');
}
module.exports = { verified };
