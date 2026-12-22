// Runs before npm ci. Compare the entire contribution, never just the last push.
const { execFileSync } = require('node:child_process');
const { appendFileSync } = require('node:fs');
const { isDeepStrictEqual } = require('node:util');

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
const metadata = ['package.json', 'public/manifest.webmanifest'];

function descriptionOnly(before, after) {
  const a = JSON.parse(before);
  const b = JSON.parse(after);
  if (![a, b].every(obj => typeof obj?.description === 'string' && obj.description.trim())) return false;
  // Require a single unambiguous edit. Preserve scripts, ordering and all other bytes.
  const mask = text => text.replace('"description": ' + JSON.stringify(JSON.parse(text).description), '"description": ""');
  return a.description !== b.description && isDeepStrictEqual({ ...a, description: b.description }, b)
    && mask(before) === mask(after);
}

function classify(paths, read) {
  if (!paths.length) return 'full';
  let profile = 'docs';
  for (const path of paths) {
    if (/^(?:docs\/.*|README|CLAUDE|AGENTS|src\/(?:README|PLAYTEST)|\.claude\/skills\/session-craft\/SKILL)\.md$/.test(path)
      || /^docs\/(images|store-kit)\/.+\.(png|jpg|gif|webp)$/.test(path)) continue;
    if (metadata.includes(path) && descriptionOnly(...read(path))) continue;
    if (path === 'test/docs.test.ts' && read(path).every(text => text.trim())) {
      profile = 'docs-test';
      continue;
    }
    console.log('Full verification required for', JSON.stringify(path));
    return 'full';
  }
  return profile;
}

function scope(event, ref, base, head = 'HEAD') {
  if (event === 'push' && ref === 'refs/heads/main') return 'full';
  if (!['push', 'pull_request'].includes(event)) return 'full';
  try {
    // PR checkout is the prospective merge. Feature pushes compare from the fork point.
    const start = event === 'push' ? git('merge-base', 'origin/main', head) : base;
    const raw = git('diff', '--raw', '--no-renames', '-z', start, head, '--');
    const parts = raw.split('\0');
    const paths = [];
    for (let i = 0; i < parts.length - 1; i += 2) {
      if (!/^:(100644|000000) (100644|000000) [\da-f]+ [\da-f]+ [AMD]$/.test(parts[i])) return 'full';
      paths.push(parts[i + 1]);
    }
    return classify(paths, path => [start, head].map(rev => git('show', rev + ':' + path)));
  } catch (error) {
    console.log('Ambiguous comparison, running full verification:', error.message);
    return 'full';
  }
}

function passed(profile, scopeResult, check, groups) {
  const expected = profile === 'full' ? 'success' : 'skipped';
  return ['full', 'docs', 'docs-test'].includes(profile) && scopeResult === 'success'
    && check === 'success' && groups.length === 3 && groups.every(result => result === expected);
}

if (require.main === module) {
  const { GITHUB_EVENT_NAME, GITHUB_REF, BASE_SHA, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env;
  const profile = scope(GITHUB_EVENT_NAME, GITHUB_REF, BASE_SHA);
  const reason = {
    full: 'Mandatory run, empty diff or changes beyond the documentation allowlist',
    docs: 'Only documentation, promotional images or description edits',
    'docs-test': 'Documentation validation changed, including typecheck',
  }[profile];
  console.log(profile, reason);
  appendFileSync(GITHUB_OUTPUT, 'profile=' + profile + '\n');
  appendFileSync(GITHUB_STEP_SUMMARY, '**' + profile + '** — ' + reason + '\n');
}
module.exports = { classify, scope, passed };
