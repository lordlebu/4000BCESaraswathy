// Keep release evidence beside the archive, outside the deployed game.
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const sha256 = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const lock = 'data/canon/canon.lock.json';

function inventory(dir) {
  const files = fs.readdirSync(dir, {recursive:true}).sort();
  assert(files.includes('index.html'));
  assert(!files.includes('e2e'), 'Release artifacts cannot contain browser fixtures');
  const hashes = {};
  for (const file of files) {
    const name = path.join(dir, file);
    const stat = fs.lstatSync(name);
    if (stat.isDirectory()) continue;
    assert(stat.isFile(), 'Only regular files may ship');
    hashes[file] = sha256(name);
  }
  return hashes;
}

function identity() {
  const { GITHUB_SHA, CI_RUN, DEPLOY_BASE } = process.env;
  assert(/^[0-9a-f]{40}$/.test(GITHUB_SHA) && /^\d+$/.test(CI_RUN) && DEPLOY_BASE);
  const schema = fs.readFileSync('src/storageKeys.ts','utf8').match(/export const JOURNEY_VERSION = (\d+);/);
  assert(schema, 'Check the supported save version before shipping');
  return {
    commit: GITHUB_SHA, base: DEPLOY_BASE, packageVersion: require('../package.json').version,
    canonVersion: require('../data/canon/canon.lock.json').canon_version,
    canonLockSha256: sha256(lock), saveSchema: Number(schema[1]), ciRun: CI_RUN,
  };
}

if (require.main === module) {
  const [operation, archive] = process.argv.slice(2);
  const manifest = archive + '.json';
  if (operation === 'pack') {
    const assets = inventory('dist');
    assert(!fs.existsSync(archive));
    execFileSync('zip', ['-qr', path.resolve(archive), '.'], {cwd:'dist'});
    const tests = JSON.parse(process.env.TEST_RESULTS);
    assert(Object.keys(tests).length && Object.values(tests).every(v => v === 'success'));
    const record = { ...identity(), tests, assets, checksum: sha256(archive) };
    fs.writeFileSync(manifest, JSON.stringify(record, null, 2) + '\n');
  } else {
    assert.equal(operation, 'verify');
    const { tests, assets, checksum, ...meta } = JSON.parse(fs.readFileSync(manifest,'utf8'));
    assert.deepEqual(meta, identity());
    assert.deepEqual(tests, {check:'success', browser:'success', productionArt:'success', coast:'success'});
    assert.equal(sha256(archive), checksum);
    assert(!fs.existsSync('dist'));
    execFileSync('unzip', ['-q', archive, '-d', 'dist']);
    assert.deepEqual(inventory('dist'), assets);
  }
}
module.exports = { inventory };
