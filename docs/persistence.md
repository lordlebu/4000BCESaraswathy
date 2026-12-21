# Journeys and world bakes

`src/storageKeys.ts` owns JOURNEY_VERSION. In v22, ordinary production startup calls
`resetOnce` before resolving the seed. It removes legacy game keys and older versioned
journeys, world bakes, last seed and rail-review data. There is no migration. The marker
is written after removal so interrupted cleanup can retry. Preserve display preferences,
unrelated site storage and current or newer saves. Never clear an entire shared origin.

A journey belongs to a seed. Bakes also distinguish the field map. Rail review uses its
own scope. Pages previews and coast review use separate prefixes and skip production
cleanup. A different host or profile cannot read another site's journey.

Trace reads and writes through `src/save.ts` and the boot snapshot in `src/ui/App.tsx`.
Change journey and bake contracts together only when authorized. Keep ordinary releases
on the existing version. Check retired fixtures, the second boot, denied storage and
preview isolation. See [publishing](publishing.md#installable) for worker retirement.
