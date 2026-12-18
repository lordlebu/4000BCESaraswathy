# Salt & Silt implementation ledger

Owner approved the numbered anchors in the review sheet and **64×48 Lothal, 48×48 North Dwarka**. The other sizes remain survey fixtures. Art and device performance remain open. Keep journey v20 and bake v4 until the coordinated release. The next journey bump retires the old journeys, world caches and last seed together.

## Review

Use the development server with `?coastReview=on&map=field_map_lothal&at=poi_lothal_camp&seed=jambhudweepa-evening&hour=12&door=open&title=skip&events=off&firsts=off&chatter=off`. Use `field_map_dwarka` and `poi_tide_market` for the market. Review journeys use a separate namespace. No production switch or new production art is enabled.

- The shared field builder, scene, bridge logic, tile ownership, Meru patches, caravan interpolation and path mask drive the preview. The 16-frame district atlas supplies raised architecture, ruins and ten replacement site markers with contact shadows. It adds no collision or yields. Rebuild the review atlas from the tracked source with `bash tools/build-coast-art.sh` (ImageMagick 6). Review the kiln precinct, dock, market, gate courts and seawalls in Phaser at normal zoom.
- `tools/coast-review.mjs` uses an optional external installation of `@napi-rs/canvas@1.2.1` via NODE_PATH. It writes the comparison sheet under ignored `dump/twin-city-art-review/` and checks fresh/reloaded pixels on both selected maps. These samples omit scene overlays and lighting. See the Playwright report attachments for in-engine checks after CI.
- SouthOfTethys [#207](https://github.com/lordlebu/SouthOfTethys/pull/207), head `93835441c0e1fe57527465d48867e476ee6a0d19`, proposes dry-harbour text at three sites. Official re-export matched the sibling lock. Review the shared warm, glowing lava journal description separately. The cold basalt drawing does not change that global text.

## Survey

Run `COAST_REPORT=/tmp/coast.jsonl npx vitest run test/salt.test.ts`. Means over 20 seeds, measured to all other POIs from camp or market with the route solver and crossing costs. All five and eleven destinations reachable respectively. Cost is routing weight, not elapsed time.

| Profile | Steps | Cost | Wetland or desert tiles | RGBA MiB |
|---|---:|---:|---:|---:|
| Lothal existing | 30.0 | 38.2 | 618 | 9 |
| Lothal compact | 18.0 | 24.4 | 814 | 9 |
| Lothal expanded | 18.0 | 24.4 | 1206 | 12 |
| Dwarka existing | 24.9 | 26.0 | 281 | 9 |
| Dwarka compact | 17.8 | 18.6 | 974 | 9 |
| Dwarka expanded | 17.8 | 18.6 | 1603 | 16 |

The larger frames extend outer terrain without lengthening core routes. The selected delta has 205 river and 545 sea cells in one connected body. Dwarka has 56 contiguous channel cells, 359 basalt cells and no sea or wetland. One validation pass rejects invalid layouts through existing field-load recovery.

For jambhudweepa-evening the delta retains 1,498 legacy placements down from 4,683, before replacing three markers and adding 144 regional sprites with shadows. The basin retains 345 before seven replacements and 81 regional sprites with shadows. These counts exclude tile and fog sprites. Raw texture sizes exclude GPU copies, canvas buffers and masks. One offline CPU sample measured 1,055 ms for the delta and 863 ms for the basin. The canvas harness checks texture disposal and reuse, one upload per bake, idempotent planting and identical pixels after reload. Mobile frame rates, GPU memory and sustained device performance remain unverified.

## Expedition pacing

In the field diary retry trace for PR run 50335814903, checkpoints 10 and 19 appeared about 49.6 and 86.7 seconds into the capture. The old accumulator dropped all elapsed time over 180 ms per draw. Carry fractional fixed ticks and short foreground stalls across draws, bound catch-up and discard hidden time. Stop stepping on segment restart. Composite static caravan ground once and avoid redundant depth and texture changes. The movement rules, travel costs and browser deadlines are unchanged. Both Elephantbird routes have simulated 400 ms frame comparisons against 60 Hz. The cancelled production-art job lacks equivalent trace evidence for its two timeouts.

**Not ready to merge.** Confirm representative art, finish any selected replacements, check performance and exact-head CI, enable both maps together and bump the journey version once. Verify the final canon export after owner merge.
