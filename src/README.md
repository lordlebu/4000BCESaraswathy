# Source guide

Start at `main.tsx` for mount and `ui/App.tsx` for seed selection, boot state and the
active field session. React 19 owns the DOM, Records and accessible controls. Phaser 4
owns the canvas and camera under `game/`. Cross that boundary through EventBus.
Keep React out of scenes and scene references out of UI state.

## From canon to a walk

1. Change authored identities, locations and relationships in
   [SouthOfTethys](https://github.com/lordlebu/SouthOfTethys). Run
   `python utils/export_canon_bundle.py --apply` there against the matching game checkout.
2. Review the whole generated bundle and lock in `data/canon/` together. Never hand-edit
   them. Run `npm run check:data` here and compare with the upstream export. The local
   hashes alone cannot establish cross-repository agreement.
3. Adapt canon in `content/places.ts`. Game-owned recipes live in `data/making/`.
   Keep costs, timing, gates and calculations here. The historical bestiary is provenance.
4. Feed typed data into seeded generation under `world/`. Preserve RNG order, deterministic
   retries and authored anchors. Keep both content and generation independent of rendering.
5. Trace progression through `journey.ts`, the UI action and the resulting saved state.
   Test the real caller as well as the rule. A rendered scene alone cannot prove persistence.

See [storage](../docs/persistence.md), [rendering](../docs/rendering.md),
[testing](../docs/testing.md) and the [playtest route](PLAYTEST.md).
