import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const vite = await createServer({
  root,
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false },
  appType: 'custom'
});
try {
  const { artworkCoverage, diaryContentCoverage } = await vite.ssrLoadModule('/tools/diary-art-inventory.ts');
  if (process.argv.includes('--artwork')) {
    const { artworkErrors, artworkReport } = await vite.ssrLoadModule('/tools/artwork-integrity.ts');
    const requests = artworkCoverage();
    console.log(JSON.stringify(artworkReport(requests), null, 2));
    const errors = artworkErrors(requests);
    if (errors.length) {
      console.error(errors.join('\n'));
      process.exitCode = 1;
    }
  } else {
    console.log(JSON.stringify(diaryContentCoverage(), null, 2));
  }
} finally {
  await vite.close();
}
