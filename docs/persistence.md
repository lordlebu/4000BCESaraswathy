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

## Proposed continuity checks

The v22 decoder already checks passage consistency against transport and location.
These are targets for future convergence, not a schema change.

| Boundary | Evidence required after interruption and reload |
|---|---|
| Offer and preparation | Restore the same identities, party duties, equipment and partial load. Recheck capacity on change. Cancel restores only reserved supplies once. No repeated starter issue. |
| Boarding and movement | A declined or failed departure leaves a valid origin. Persist the accepted route, last safe stop, direction and elapsed world time. Preview frames do not advance it. |
| Activity or threat | Preserve the parent map, anchor or vehicle checkpoint and pending objective. Keep spent ammunition, injury, food and recovery. Restore supported activity state or exit safely without replaying rewards. |
| Arrival and return | Validate actual region and anchor before publishing completion. Apply time, refunds, facts, relationships and diary consequences once even on skip, retry or a reopened card. Keep fog and persistent world changes. |
| Invalid state | Reject incompatible presentation data without manufacturing a journey. Protect committed inventory and progress. Classify visible recovery in the [fallback register](fallback-register.md). |

Compare uninterrupted and interrupted runs with the same seed and actions. Check
the stored result and the next playable action. A successful load alone proves neither.
Keep version 22 and existing storage scopes unless a separate migration is approved.
