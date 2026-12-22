const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, rmSync, existsSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { classify, scope, passed } = require('./ci-scope');

test('only descriptions can join prose, gallery and documentation validation', () => {
  const files = ['README.md', 'docs/images/trip.gif', 'package.json', 'public/manifest.webmanifest'];
  const old = '{"description": "old"}';
  const read = () => [old, '{"description": "new"}'];
  assert.equal(classify(files, read), 'docs');
  assert.equal(classify([...files, 'test/docs.test.ts'], read), 'docs-test');
  for (const field of ['scripts', 'version', 'dependencies', 'scope', 'icons', 'display', 'start_url']) {
    assert.equal(classify(files, () => [old, '{"description": "new","' + field + '": "changed"}']), 'full');
  }
});

test('runtime, input, infrastructure, unknown or empty changes force full verification', () => {
  assert.equal(classify([]), 'full');
  for (const path of ['src/game.ts', 'src/ui/styles.css', 'assets/source/cart.png', 'assets/cart.png',
    'data/canon/index.json', 'public/help.md', 'docs/art-asks.json', 'test/save.test.ts', 'e2e/game.ts',
    '.github/workflows/ci.yml', 'package-lock.json', 'tools/build.js', 'unknown']) {
    assert.equal(classify(['README.md', path]), 'full');
  }
});

function sandbox(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'diary-ci-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  return cwd;
}

test('real Git diffs handle renames, earlier commits, missing history and mandatory runs', t => {
  const cwd = sandbox(t);
  const git = (...args) => execFileSync('git', args, { cwd });
  const commit = () => git('-c', 'user.name=CI', '-c', 'user.email=ci@example.invalid', 'commit', '-qm', 'fixture');
  git('init', '-q');
  writeFileSync(join(cwd, 'game.js'), 'runtime');
  git('add', '.');
  commit();
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  writeFileSync(join(cwd, 'README.md'), 'docs');
  git('add', '.');
  commit();
  const previous = process.cwd();
  process.chdir(cwd);
  try {
    assert.equal(scope('pull_request', '', 'HEAD^'), 'docs');
    assert.equal(scope('push', 'refs/heads/topic'), 'docs');
    assert.equal(scope('push', 'refs/heads/main'), 'full');
    assert.equal(scope('schedule', '', 'HEAD^'), 'full');
    assert.equal(scope('pull_request', '', 'missing'), 'full');
    git('mv', 'game.js', 'AGENTS.md');
    commit();
    git('rm', '-q', 'README.md');
    commit();
    assert.equal(scope('push', 'refs/heads/topic'), 'full');
  } finally {
    process.chdir(previous);
  }
});

test('the gate accepts only the exact results required by the profile', () => {
  for (const profile of ['docs', 'docs-test', 'full']) {
    const groups = Array(3).fill(profile === 'full' ? 'success' : 'skipped');
    assert.ok(passed(profile, 'success', 'success', groups));
    for (const bad of ['failure', 'cancelled', undefined, profile === 'full' ? 'skipped' : 'success']) {
      assert.ok(!passed(profile, 'success', 'success', [bad, ...groups.slice(1)]));
    }
    for (const bad of ['failure', 'cancelled', 'skipped', undefined]) {
      assert.ok(!passed(profile, bad, 'success', groups));
      assert.ok(!passed(profile, 'success', bad, groups));
    }
    assert.ok(!passed('', 'success', 'success', groups));
  }
});

test('container cache invalidates on lock and image changes and survives failed installs safely', t => {
  const cwd = sandbox(t);
  const env = { ...process.env, CI_IMAGE: 'image1', PATH: cwd + ':' + process.env.PATH };
  const install = () => execFileSync('bash', [resolve('tools/ci-install.sh')], { cwd, env, encoding: 'utf8' });
  writeFileSync(join(cwd, 'npm'), `#!/bin/bash
case $1 in
  --version) echo 11 ;;
  ls) exit 0 ;;
  ci) echo installing; mkdir -p node_modules/.bin; touch node_modules/.bin/playwright
      chmod +x node_modules/.bin/playwright; test -z "$FAIL_INSTALL" ;;
esac`, { mode: 0o755 });
  const lock = join(cwd, 'package-lock.json');
  writeFileSync(lock, 'a');
  assert.match(install(), /installing/);
  assert.doesNotMatch(install(), /installing/);
  writeFileSync(lock, 'b');
  assert.match(install(), /installing/);
  env.CI_IMAGE = 'image2';
  env.FAIL_INSTALL = '1';
  assert.throws(install);
  assert.ok(!existsSync(join(cwd, 'node_modules/.ci-local-ready')));
  delete env.FAIL_INSTALL;
  assert.match(install(), /installing/);
  rmSync(join(cwd, 'node_modules/.bin/playwright'));
  assert.match(install(), /installing/);
});

test('shards partition discovered files exactly once, including new specs', () => {
  const { plan } = require('./browser-shards');
  const weights = require('./browser-seconds.json');
  const files = [...Object.keys(weights), 'nested/brand-new.spec.ts'];
  const suites = files.map(file => ({file}));
  const groups = plan(suites, 8);
  assert.deepEqual(groups.flatMap(g => g.files).sort(), files.sort());
  assert.deepEqual(plan(suites.reverse(), 8), groups);
  assert.ok(groups.every(g => g.files.length));
  assert.throws(() => plan([...suites, suites[0]], 8));
  assert.throws(() => plan([{file:'bad>name'}], 1));
});
