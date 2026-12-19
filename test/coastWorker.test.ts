import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

// The isolated art viewer deliberately never registers a worker. Exercise
// the production template against throwaway caches, including an unrelated app.
it('claims the new build, retires only old game caches and fetches the current shell first', async () => {
  const previous = 'south-of-tethys-old';
  const current = 'south-of-tethys-candidate';
  const names = new Set([previous, current, 'other-app']);
  const events = new Map<string, (event: unknown) => void>();
  const claim = vi.fn(() => expect(names.has(previous)).toBe(false));
  const skipWaiting = vi.fn();
  const scope = 'https://example.org/game/';
  const store = new Map<string, Response>();
  const cache = {
    match: async (request: Request) => store.get(request.url),
    put: (request: Request, response: Response) => store.set(request.url, response)
  };
  const fetch = vi.fn(async () => new Response('updated shell'));
  const worker = readFileSync(new URL('../tools/service-worker.js', import.meta.url), 'utf8');
  runInNewContext(worker.replace('__BUILD__', 'candidate'), {
    URL, fetch,
    self: {
      location: new URL(scope), registration: { scope }, clients: { claim }, skipWaiting,
      addEventListener: events.set.bind(events)
    },
    caches: {
      keys: async () => [...names], delete: async (key: string) => names.delete(key),
      open: async (key: string) => { expect(key).toBe(current); return cache; }
    }
  });
  events.get('install')!({});
  expect(skipWaiting).toHaveBeenCalledOnce();
  const active = new Promise(resolve => events.get('activate')!({ waitUntil: resolve }));
  await active;
  expect(claim).toHaveBeenCalledOnce();
  expect([...names]).toEqual([current, 'other-app']);
  const request = new Request(scope);
  store.set(scope, new Response('old shell'));
  const shell = () => new Promise<Response>(resolve => events.get('fetch')!({ request, respondWith: resolve }));
  expect(await (await shell()).text()).toBe('updated shell');
  fetch.mockRejectedValueOnce(new Error('offline'));
  expect(await (await shell()).text()).toBe('updated shell');
});
