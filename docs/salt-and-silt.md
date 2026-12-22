# Salt & Silt implementation ledger

Owner approved **64×48 Lothal and 48×48 North Dwarka**, all 18 anchors and artwork, compounds, soft fog, living scenery and the single coordinated reset. Both profiles and the 48-frame atlas became production defaults in journey v21. Alternative sizes remain survey fixtures. Starting on the settlement road keeps free walking clear of automatic conversations. Named arrivals still use the approved anchors.

## Review

Run `npm run build:coast` then `npm run preview:coast` to review the production bundle on port 4174. Vite writes it under ignored `dump/coast-review/`. No v22 mode registers a caching worker. Both this build and the dev server accept `?coastReview=on&map=field_map_lothal&at=poi_lothal_camp&seed=jambhudweepa-evening&hour=12&door=open&title=skip&events=off&firsts=off&chatter=off`. Use `field_map_dwarka` and `poi_tide_market` for the market. The opt-in uses a separate salt-review-v22 save namespace. An ordinary production build ignores the review parameter.

- Meru's mask receives the existing discovery and road states. Only changed cells and the neighbourhood of a move are repainted on arrival. The mask is released on scene shutdown.
- The survey frame carries the footprints of the firing yards, galleries, docks, raised dwellings, gate terraces and market ranges. Contiguous foundations share edges. POIs and crossings take precedence. Tall foreground sprites fade where they cover the player.
- CI runs the normal production-art suite separately. The coastal production check visits and reloads both maps, crosses both bridges, completes red rice and takes the Elephantbird from North Dwarka to Lothal. Its arrival check verifies the replacement scene, atlas, single fog mask and camp coordinate.

- The shared field builder, scene, bridge logic, tile ownership, Meru patches, caravan interpolation and path mask drive the preview. The 48-frame district atlas preserves the first 16 frames and adds two regional sheets. All 18 POIs have distinct sprites with contact shadows. The Eastern Field sluice changes from frame 21 to 22 with the crop, including after reload. It adds no collision or yields. Rebuild the review atlas from the tracked source with `bash tools/build-coast-art.sh` (ImageMagick 6). Review the kiln precinct, dock, market, gate courts and seawalls in Phaser at normal zoom.
- `tools/coast-review.mjs` uses an optional external installation of `@napi-rs/canvas@1.2.1` via NODE_PATH. It writes the comparison sheet under ignored `dump/twin-city-art-review/` and checks fresh/reloaded pixels on both selected maps. These samples omit scene overlays and lighting. See the Playwright report attachments for in-engine checks after CI.
- SouthOfTethys [#207](https://github.com/lordlebu/SouthOfTethys/pull/207), head `93835441c0e1fe57527465d48867e476ee6a0d19`, proposes dry-harbour text at three sites. Official re-export matched the sibling lock. North Dwarka uses regional descriptions for its dry seabed, basalt, steppe and desert. Volcanic regions keep their original text.

## Survey

Run `COAST_REPORT=/tmp/coast.jsonl npx vitest run test/salt.test.ts`. Means over 20 seeds, measured to all other POIs from camp or market with the route solver and crossing costs. All five and eleven destinations reachable respectively. Cost is routing weight, not elapsed time.

| Profile | Steps | Cost | Wetland or desert tiles | RGBA MiB |
|---|---:|---:|---:|---:|
| Lothal pre-v21 | 30.0 | 38.2 | 618 | 9 |
| Lothal compact | 18.0 | 24.4 | 814 | 9 |
| Lothal expanded | 18.0 | 24.4 | 1206 | 12 |
| Dwarka pre-v21 | 24.9 | 26.0 | 281 | 9 |
| Dwarka compact | 17.8 | 18.6 | 974 | 9 |
| Dwarka expanded | 17.8 | 18.6 | 1603 | 16 |

The larger frames extend outer terrain without lengthening core routes. The selected delta has 205 river and 545 sea cells in one connected body. Dwarka has 56 contiguous channel cells, 359 basalt cells and no sea or wetland. One validation pass rejects invalid layouts through existing field-load recovery.

For jambhudweepa-evening the delta retains 1,463 legacy placements down from 4,683 before replacing six markers. The basin retains 345 before twelve replacements. The district layer grew from 184 to 193 images in the delta and 84 to 113 in the basin, with one shadow per image. The 512×384 atlas occupies 0.75 MiB in RGBA. Including terrain and mask gives 13.5 MiB in Lothal and 10.3125 MiB in Dwarka. Counts exclude tile and fog sprites. One mask replaces 3,072 and 2,304 fog images respectively. Raw texture sizes exclude GPU copies, canvas buffers and masks. The canvas harness checks texture disposal and reuse, one upload per bake, idempotent planting and identical pixels after reload. Mobile frame rates, GPU memory and sustained device performance remain unverified.

The district planner reserves existing roads and named sites. Only static scenery goes through the sheet filter. The two Caravan Ground kites keep their ropes, shadows and flight paths. The Sinauli wagon and Vasuki keep their independent circuits and encounter handlers. Travellers remain owned by TravellerView. Boats and the whale still belong to the Aravali strait. Lothal has no assigned wandering animal. The coastal browser checks read the live sprites at both entries and across the elephantbird arrival.

## Expedition pacing

In the field diary retry trace for PR run 50335814903, checkpoints 10 and 19 appeared about 49.6 and 86.7 seconds into the capture. The old accumulator dropped all elapsed time over 180 ms per draw. Carry fractional fixed ticks and short foreground stalls across draws, bound catch-up and discard hidden time. Stop stepping on segment restart. Composite static caravan ground once and avoid redundant depth and texture changes. The movement rules, travel costs and browser deadlines are unchanged. Both Elephantbird routes have simulated 400 ms frame comparisons against 60 Hz. The cancelled production-art job lacks equivalent trace evidence for its two timeouts.

## Release qualification

The field map determines habitat on both generation and reload. A shared seed cannot carry basin restrictions into Lothal. Shore residents must also occur on plains or desert in canon. Old timber and dried reed deposits preserve the original material locations without awarding living sightings. On jambhudweepa-evening all 57 previously available basin material kinds remain, including 20 mangrove pole locations. The channel and irrigated settlements retain aquatic life and cultivated crops. See `basinHabitat.test.ts` and the crafting reachability tests.

Before the atlas expansion, one software Chromium session with the isolated production review bundle at 1160×760 measured Phaser scene init through field setup. Each map opened fully explored at noon, switched seed via Generate map and returned to the first seed. New walks begin with local discovery. The settlements retained readable outer paths and buildings, so fog settings stayed unchanged.

| Map | Initial ms | Other seed ms | Return ms | Terrain + mask + atlas MiB |
|---|---:|---:|---:|---:|
| Lothal | 2336 | 910 | 1112 | 12 + 0.75 + 0.25 |
| North Dwarka | 2649 | 1005 | 1109 | 9 + 0.5625 + 0.25 |

Each entry reported one fog mask and stable texture dimensions. Sizes use RGBA source pixels. This small sample excludes browser startup, final paint, GPU residency and sustained device performance.

With the approved 48-frame atlas in the ordinary production build, one software Chromium run at 1160×760 measured initial entry and reload at 2788 and 1821 ms for live-lothal, 2549 and 1511 ms for live-dwarka. Both retained one mask and stable texture sizes. The worker controlled both reloads. These timings cover Phaser setup only.

For v22 see [persistence](persistence.md).

**Historical v21 checks.** In production, startup retired previous journeys, cached worlds and the last seed. The v21 persistence check retains reading preferences, newly saved travel and both regenerated maps on a second startup. The worker template test covers replacement, cache isolation, network-first shell refresh and offline reuse in a simulated worker. Lothal’s existing neem, tamarind and dhatura sources supply the ingredients needed to keep the six-seed crafting checks intact. Dwarka now supplies shilajit tonic ingredients.

Remaining gates include exact-head CI and verification of the official export after the owner merges canon #207. Real-device qualification is outstanding.
