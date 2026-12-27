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

test('only the exact successful main push from this repository can supply a release', () => {
  const { verified } = require('./verified-main');
  const run = { id:42, event:'push', head_branch:'main', head_sha:'current',
    head_repository:{full_name:'owner/game'}, status:'completed', conclusion:'success' };
  const eligible = (changes, trigger='42') => verified({...run, ...changes}, 'current', 'owner/game', trigger);
  assert.ok(eligible({}));
  assert.ok(eligible({}, '')); // manual dispatch still needs main verification
  for (const changes of [{event:'pull_request'}, {event:'schedule'}, {head_branch:'topic'},
    {head_sha:'older'}, {head_repository:{full_name:'fork/game'}}, {status:'in_progress'},
    {conclusion:'failure'}, {conclusion:'cancelled'}, {conclusion:'skipped'}, {id:41}]) {
    assert.equal(eligible(changes), false);
  }
  assert.equal(verified(undefined, 'current', 'owner/game'), false);
});

test('candidate round trip rejects wrong commit, base, schema, failed results and tampering', t => {
  const { mkdirSync, readFileSync, symlinkSync, appendFileSync } = require('node:fs');
  const cwd = sandbox(t);
  symlinkSync(resolve('src'), join(cwd, 'src'));
  symlinkSync(resolve('data'), join(cwd, 'data'));
  const env = { ...process.env, GITHUB_SHA:'1'.repeat(40), CI_RUN:'123', DEPLOY_BASE:'/game/',
    TEST_RESULTS:JSON.stringify({check:'success',browser:'success',productionArt:'success',coast:'success'}) };
  const invoke = op => execFileSync(process.execPath, [resolve('tools/candidate.js'), op, 'pages.zip'],
    {cwd, env, stdio:'pipe'});
  mkdirSync(join(cwd, 'dist'));
  writeFileSync(join(cwd, 'dist/index.html'), 'fixture');
  invoke('pack');
  const dest = join(cwd, 'dist');
  rmSync(dest, {recursive:true});
  const file = join(cwd, 'pages.zip.json');
  const manifest = JSON.parse(readFileSync(file, 'utf8'));
  for (const changes of [{commit:'older'}, {base:'./'}, {saveSchema:-1}, {tests:{browser:'failure'}},
    {ciRun:'122'}, {canonLockSha256:'modified'}]) {
    writeFileSync(file, JSON.stringify({...manifest, ...changes}));
    assert.throws(() => invoke('verify'));
    assert.ok(!existsSync(dest));
  }
  writeFileSync(file, JSON.stringify(manifest));
  invoke('verify');
  assert.equal(readFileSync(join(dest, 'index.html'), 'utf8'), 'fixture');
  rmSync(dest, {recursive:true});
  appendFileSync(join(cwd, 'pages.zip'), 'modified');
  assert.throws(() => invoke('verify'));
  assert.ok(!existsSync(dest));
});

test('the cart review entry is forbidden in Pages and portable candidates', t => {
  const { mkdirSync } = require('node:fs');
  const { inventory } = require('./candidate');
  const dir = sandbox(t);
  writeFileSync(join(dir, 'index.html'), 'game');
  mkdirSync(join(dir, 'e2e'));
  writeFileSync(join(dir, 'e2e/cart-review.html'), 'review');
  assert.throws(() => inventory(dir), /browser fixtures/);
});
