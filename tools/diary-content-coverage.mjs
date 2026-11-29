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
  const { diaryContentCoverage } = await vite.ssrLoadModule('/tools/diary-art-inventory.ts');
  console.log(JSON.stringify(diaryContentCoverage(), null, 2));
} finally {
  await vite.close();
}
