// Invoke the existing npm scripts with isolated build environments on Linux and Windows.
const { execFileSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const assert = require('node:assert/strict');
const profile = process.argv[2];
const env = { ...process.env, DEPLOY_BASE: '/4000BCESaraswathy/' };
for (const key of ['PLAYWRIGHT_BASE_URL', 'PLAYWRIGHT_COAST', 'PLAYWRIGHT_CART_REVIEW', 'PLAYWRIGHT_PRODUCTION_ART']) {
  delete env[key];
}
function run(script, args = [], flags = {}) {
  execFileSync(process.execPath, [process.env.npm_execpath, 'run', script, '--', ...args],
    { stdio: 'inherit', env: { ...env, ...flags } });
}

function cart() {
  const flags = { PLAYWRIGHT_PRODUCTION_ART: '1', PLAYWRIGHT_CART_REVIEW: '1' };
  run('build', ['--outDir', 'dump/cart-review'], flags);
  assert(existsSync('dump/cart-review/e2e/cart-review.html'), 'Missing cart renderer fixture');
  run('test:e2e', ['cart-motion.spec.ts'], flags);
}

function visual() {
  run('build');
  assert(!existsSync('dist/e2e'), 'Renderer fixtures must never ship');
  run('check:size');
  run('test:e2e', ['--grep', '@production-art', '--grep-invert', 'cart-motion.spec.ts'],
    { PLAYWRIGHT_PRODUCTION_ART: '1' });
  cart();
  run('build:coast');
  run('test:e2e', ['coast-review.spec.ts', 'journey-review.spec.ts', '--grep', 'coast-review.spec.ts|dwarka to lothal'],
    { PLAYWRIGHT_COAST: '1' });
}

if (profile === 'cart') cart();
else if (profile === 'visual') visual();
else {
  assert(['full', 'release'].includes(profile));
  execFileSync(process.execPath, ['--test', 'tools/ci.test.cjs'], { stdio:'inherit' });
  execFileSync(process.execPath, ['tools/build-journey-art.js', '--check'], { stdio:'inherit' });
  for (const step of ['typecheck', 'test', 'check:data', 'build', 'check:size']) run(step, [], { DEPLOY_BASE:'/' });
  run('test:e2e', ['--grep-invert', '@production-art'], { DEPLOY_BASE:'/' });
  visual();
  if (profile === 'release') {
    run('build', [], { DEPLOY_BASE:'./' });
    run('check:size');
    require('./candidate').inventory('dist');
  }
}
