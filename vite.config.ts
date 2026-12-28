/// <reference types="vitest/config" />
import { createRequire } from 'node:module';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves this repo from /<repo>/, so assets must resolve against that subpath.
// Local dev and any plain static host (Hostinger) want '/', so the subpath is opt-in via env.
// CI sets DEPLOY_BASE=/4000BCESaraswathy/ for the Pages build.
//
// The release build sets DEPLOY_BASE=./ instead. itch.io serves a game from inside an iframe at a
// path nobody chooses, so every asset has to resolve against the page rather than the site root;
// a relative base is the one value that works there, in a zip opened anywhere, and on Pages too.
const base = process.env.DEPLOY_BASE ?? '/';

// `tools/` is CommonJS and outside the type checker's reach, so it is required and typed here.
const requireTool = createRequire(import.meta.url);
const { cachedEncoder } = requireTool('./tools/png-cache.js') as {
  cachedEncoder: (directory: string) => (png: Buffer) => Buffer;
};
const { squeeze } = requireTool('./tools/squeeze-png.js') as {
  squeeze: (png: Buffer) => Buffer;
};

/**
 * Passes every PNG through `tools/squeeze-png.js` on its way into `dist/`.
 *
 * Lossless, and only in the build: the files in the repository are not touched, so no art changes
 * and git keeps no second copy of 240 binaries. See the tool for what it does and why it is safe.
 * A file keeps the name Vite gave it, which was hashed from the original bytes -- still one name
 * per painting, which is all a cache needs.
 */
function squeezePngs(): Plugin {
  return {
    name: 'south-of-tethys:squeeze-pngs',
    apply: 'build',
    generateBundle(_options, bundle) {
      const encode = process.env.CI ? squeeze : cachedEncoder('node_modules/.cache/field-diary-png');
      let before = 0;
      let after = 0;
      for (const [name, file] of Object.entries(bundle)) {
        if (file.type !== 'asset' || !name.endsWith('.png') || typeof file.source === 'string') continue;
        const original = Buffer.from(file.source);
        const squeezed = encode(original);
        before += original.length;
        after += squeezed.length;
        file.source = squeezed;
      }
      const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);
      this.info(`paintings: ${mb(before)} MB squeezed to ${mb(after)} MB, no pixel changed`);
    }
  };
}

export default defineConfig({
  base,
  plugins: [react(), squeezePngs()],
  test: {
    // Vitest owns test/ only. Without this it would also collect e2e/*.spec.ts and try to run
    // Playwright's browser tests in Node, where they cannot work.
    include: ['test/**/*.test.ts', 'test/**/*.test.tsx'],
    // Node by default, because everything under world/ and content/ is meant to run there and
    // a DOM would hide a stray browser dependency rather than catch it. The panel tests opt in
    // per file with `// @vitest-environment jsdom`, which keeps that boundary visible.
    environment: 'node',
    /**
     * Vitest's default is five seconds, which was never a budget anybody chose for this suite.
     *
     * Several tests here generate whole worlds -- `conversation.test.ts` lives six journeys
     * across six seeds, `night.test.ts` checks shelter is reachable from every tile of every
     * map -- and a field map costs about 30ms to build. In isolation each file finishes in
     * two or three seconds; run thirty-five files in parallel on a saturated machine and the
     * same tests intermittently cross five, and the suite goes red for no reason anybody can
     * act on. That happened three times in one afternoon, each time on a different file.
     *
     * Measured before raising: the cost per build is 30ms and was 30ms before the river
     * rewrite, so this is contention rather than a regression to fix. Twenty seconds is far
     * enough above the worst observed run (6.7s) to stop the noise, and far below anything
     * that would let a genuinely hung test pass unnoticed.
     */
    testTimeout: 20_000
  },
  server: {
    port: 4173,
    open: true
  },
  build: {
    outDir: 'dist',
    // Keep small sprite PNGs as cacheable files too. Inlining compressed pixel art
    // puts every image into the app's JS; avoiding it leaves room for panels to be
    // ready at boot instead of fetching their code on the player's first press.
    assetsInlineLimit: 0,
    // Phaser is ~1 MB minified and will always trip the default warning. Raise it so a real
    // regression in our own bundle size is still visible.
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      // Only the production Playwright build includes the renderer fixture.
      ...(process.env.PLAYWRIGHT_PRODUCTION_ART === "1" ? { input: ["index.html", "e2e/cart-review.html"] } : {}),
      output: {
        // Keep the engine in its own long-lived chunk; game code changes far more often, and a
        // returning player should not re-download 1 MB of Phaser because a journal string moved.
        manualChunks(id: string) {
          if (id.includes('node_modules/phaser')) return 'phaser';
          const path = id.replace(/\\/g, '/');
          // The save reader preloads these small shared modules. Keep one compression dictionary
          // for them while the expedition interface and its transaction code stay lazy.
          if (/\/src\/content\/(meru|expedition|expeditionDefinitions|expeditionCamp|somaExpedition)\.ts$/.test(path)) {
            return 'expedition-core';
          }
          // Keep the runtime adapter with the data it adapts. Route splitting can otherwise name
          // it as a second `canon-*` chunk and, worse, make the app budget count transformed canon
          // separately from the canon payload that owns it.
          if (path.endsWith('/src/content/canon.ts')) return 'canon';
          // Canon's data on the same footing, and for the same reason turned round: content
          // changes on its own schedule, so a canon release should not re-download the app and an
          // app fix should not re-download canon. It also gives the data a file of its own to
          // weigh -- `tools/check-bundle-size.js` budgets it as what the player downloads.
          // The making layer's data rides with it: it was canon's until 2 October 2026, and it is
          // data on the same schedule whoever owns it -- in the app chunk it would cost the app
          // budget 36 KB for the move alone.
          if (path.includes('/data/canon/') || path.includes('/data/making/')) return 'canon';
          return undefined;
        }
      }
    }
  }
});
