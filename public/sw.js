// Existing registrations check this URL on navigation. No fetch handler or new registrations.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    try {
      if (self.registration.scope === 'https://lordlebu.github.io/4000BCESaraswathy/') {
        const names = await caches.keys();
        await Promise.all(names.filter(name => /^south-of-tethys-[a-f0-9]{12}$/.test(name))
          .map(name => caches.delete(name)));
      }
    } finally {
      await self.registration.unregister();
    }
  })());
});
