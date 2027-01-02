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

## Legacy journeys

Keep the existing journey version. Discard old material pins, spent node records, gear, provisions and expedition loads. Preserve observations, story flags, learned conversation outcomes, homes, relationships and custody. The Soma specimen is a single story token. Possession alone cannot establish permission. Reopen travel at the confirmed checkpoint. An old preparation is never proof of arrival.

## Proposed continuity checks

The v22 decoder already checks passage consistency against transport and location.
These are targets for future convergence, not a schema change.

| Boundary | Evidence required after interruption and reload |
|---|---|
| Offer and route | Restore identities and party duties. Recheck capacity on change. |
| Boarding and movement | A declined or failed departure leaves a valid origin. Persist the accepted route, last safe stop, direction and elapsed world time. Preview frames do not advance it. |
| Activity or threat | Preserve parent map, checkpoint, injury and objective. Restore safely without replaying rewards. |
| Arrival and return | Validate actual region and anchor before publishing completion. Apply time, refunds, facts, relationships and diary consequences once even on skip, retry or a reopened card. Keep fog and persistent world changes. |
| Invalid state | Reject incompatible presentation data without manufacturing a journey. Protect committed inventory and progress. Classify visible recovery in the [fallback register](fallback-register.md). |

Compare uninterrupted and interrupted runs with the same seed and actions. Check
the stored result and the next playable action. A successful load alone proves neither.
Keep version 22 and existing storage scopes unless a separate migration is approved.

## Meru passage

Keep v22. The optional commission field `foothills` records `accepted` or
`descended`. In these stages normal travel and the saved foothill walking
position control the landing. On the mountain, the original position and
validated decision log remain authoritative. Replaying the log confirms
exposure, permission, custody and descent limits. Only a confirmed return
and a separate filing at Base Camp can write the unique University report.

The watch borrows the walking position. A reload drops unfinished volleys
and restores the journey. Only a completed greeting enters the Diary.
