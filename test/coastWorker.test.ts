import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

const pages = 'https://lordlebu.github.io/4000BCESaraswathy/';
it.each([pages, pages + 'pr/123/'])('retires the caching worker safely at %s', async scope => {
  const old = 'south-of-tethys-012345abcdef';
  const names = new Set([old, 'south-of-tethys-unrelated', 'other-app']);
  const events = new Map<string, (event: unknown) => void>();
  const skipWaiting = vi.fn();
  const unregister = vi.fn();
  runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), {
    self: { registration: { scope, unregister }, skipWaiting, addEventListener: events.set.bind(events) },
    caches: { keys: async () => [...names], delete: async (key: string) => names.delete(key) }
  });
  for (const type of ['install', 'activate']) {
    await new Promise(resolve => events.get(type)!({ waitUntil: resolve }));
  }
  expect(skipWaiting).toHaveBeenCalledOnce();
  expect(unregister).toHaveBeenCalledOnce();
  expect(events.has('fetch')).toBe(false);
  expect(names.has(old)).toBe(scope !== pages);
  expect([...names]).toContain('other-app');
  expect([...names]).toContain('south-of-tethys-unrelated');
});
