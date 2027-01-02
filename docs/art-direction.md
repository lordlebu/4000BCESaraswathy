# South of Tethys visual style guide

## Meru overworld direction

Apply the [owner brief](Meru-JRPG-Art-Transformation.md) to the entire walkable landscape.
Use the six route studies in 44021 for pacing and negative space and the six activity
studies in 44022 for scale. Keep an elevated orthographic view, level roof ridges,
short visible walls and constant scale across the screen. Avoid isometric grids,
front elevations and converging paths. Judge doors, steps and platforms against an
80-unit adult. Use consistent pixel clusters, upper-left light and short cast shadows
for the [proposed clearing](art-studies/meru/README.md).

Blend grass through thinner turf and worn earth, woodland through litter and low
shrubs, and alpine rock through cool, sparse plants. Break edges into irregular
pixel clusters. Preserve approved snow. The Meru entries below still document the
shipped art while replacement designs await selection. Watercolors remain separate.

This is the production authority for artwork, including code-drawn assets. Apply the owner's latest explicit decisions. Older prompts and delivery notes document provenance.

1. **Look first.** Identify the category, role, region and final display size. Open the actual approved images below and the character's existing art. Supply those files as visual references when generating. Reuse approved work.
2. **Make one sample.** Compare it side by side at native pixels and in its intended crop or world scale. Check identity, silhouette, pose, palette, pixel density and foot contact. Fix mismatches before expanding into studies.
3. **Review once.** Show one labeled comparison of changed designs. Wait for selection before a batch, animation sheet or production use. Keep accepted work unchanged. Technical checks and green CI cannot grant artistic approval.
4. **Deliver.** Retain native resolution, colours and alpha. Crop or resize only, without quantization or dithering. Verify the loaded asset at the real caller and on a small screen. Preserve earlier takes and the [art inventory](art-handover.md).

## Current element-by-element direction — 17 November 2026

Use each row only for its own category. Carry identities across categories without transferring rendering styles. Inspect the original file at full resolution.

### Overworld humanoids

Standard adults use 100% of protagonist standing height, Yamantaka 110% and Mirlepa 90%. Exclude transparent padding and retain each scale when seated.

![Varuna, original runtime frames](../assets/varuna-overworld.png)
![Mithra, original runtime frames](../assets/mithra-overworld.png)

**“nes jrpg sprite”** is the exact prompt phrase. The [Varuna](../assets/source/varuna-walking.png) and [Mithra](../assets/source/mithra-walking.png) originals define proportions. Match their large round heads, compact bodies, short limbs, expressive faces, warm dark contours and restrained pixel clusters. Check a shared baseline at 26 × 40 pixels and 52 × 80 world units on the walking map. Keep body dimensions and foot anchors fixed through idle, stride, aim and release. Expand weapon margins independently. Use nearest sampling and genuine directional views.

### Other map assets

| Category | Approved in-game reference | Keep |
|---|---|---|
| Wandering animals | <img src="../assets/source/twins/fauna/desert-fox-nes-jrpg.png" width="150" alt="Fox views"> | “nes jrpg sprite”, recognizable anatomy, four directions |
| Small vehicles | <img src="../assets/twins/tram-walk.png" width="150" alt="Ostrich tram"> | Same phrase, visible harness, wheels and stride |
| Cave props and shrubs | <img src="../assets/twins/cave-props-nes-jrpg.png" width="120" alt="Cave props"> <img src="../assets/twins/shrubs-nes-jrpg.png" width="90" alt="Shrubs"> | Same phrase, simple 32px states, established grass and covered clay lamps |
| Terrain and formations | <img src="../assets/twins/highland-ground-nes-jrpg.png" width="100" alt="Sage terrain"> <img src="../assets/meru/ascent.png" width="150" alt="Mountain sites"> | Simple NES clusters, muted sage highlands, sparse strata, visible water edges |
| Buildings and crossings | <img src="../assets/twins/rail-bridge-jrpg.png" width="130" alt="Rail bridge"> <img src="../assets/meru/passage.png" width="120" alt="Woodland passage"> | Keep approved building mixtures, lower road bridge and rail bridge shadow. Align entrances to walkable anchors |
| Railway | <img src="../assets/railway/passenger-train.webp" width="165" alt="Passenger train"> | Preserve native coach detail, gauge, undercarriage and fixed windows |
| Mountain flora | <img src="../assets/meru/blue-lotus.png" width="82" alt="Blue lotus"> <img src="../assets/meru/brahmakamalam.png" width="95" alt="Brahmakamalam"> | Blue lotus in shallows, Saussurea obvallata on moist rocky banks and alpine margins. Keep Soma distinct |
| Named exceptions | <img src="../assets/twins/beedu-nes.png" width="110" alt="Beedu"> <img src="../assets/source/twins/kang-bust-nes-jrpg.png" width="120" alt="Kang statue"> | Only Beedu retains small SNES creature styling. Kang's three plinth stages stay sandstone. Preserve Yamantaka's three heads |

### Illustrations and interface

Use realistic watercolor, translucent pigment and loose fine ink on warm paper. Preserve age, anatomy, skin, costume, role and local material culture. Avoid anime facial conventions, cartoon proportions and invented lettering. Varuna is elderly with white hair and beard, blue mantle and jeweled gold crown. Mithra is in his twenties and wears a red Phrygian cap.

| Category | Approved reference | Composition |
|---|---|---|
| Environmental events | <img src="../src/ui/events/poi_kavik_tower-lower_courses.png" width="170" alt="The Lower Courses"> | Show the evidence and site first. Keep incidental figures small |
| Character events | <img src="../src/ui/events/meru-shelter.png" width="170" alt="Varuna and Mithra"> <img src="../src/ui/events/meru-marici.png" width="155" alt="Mariçi"> | Keep Mariçi’s distinctive flask. Natural facial planes and adult proportions. Protect the 4:3 action area |
| Portraits and faces | <img src="../src/ui/portraits/priest-kang-painted.png" width="105" alt="Priest Kang"> | Recognizable head and shoulders. Kang wears light indigo. Kia wear airy wraps and flowers |
| Existing portrait exceptions only | <img src="../src/ui/portraits/mirlepa-painted.png" width="86" alt="Mirlepa"> <img src="../src/ui/portraits/yamantaka-painted.png" width="86" alt="Yamantaka"> | Preserve these two approved stylizations only in their portraits |
| Activities and travel | <img src="../src/ui/scenes/rest-camp.png" width="110" alt="Camp"> <img src="../src/ui/events/journey-aravali-narmada.png" width="115" alt="Journey"> | Show the gesture or route. Keep generic actions compatible with every playable traveller |
| Place views | <img src="../src/ui/places/poi_station_meru_foothills-painted.png" width="175" alt="Meru station"> | Wide landscape with recognizable architecture and ecology |
| Notebook plates | <img src="../src/ui/plates/caravan-dromedary.png" width="118" alt="Dromedary"> | Natural-history anatomy and a few habitat strokes |
| Interface marks | <img src="../src/ui/marks/process-grinding.svg" width="56" alt="Quern"> | Use the existing [notebook symbols](../src/ui/notebook-marks.svg), stroke weight and geometry at UI size |

## Colour variety — owner update, 17 November 2026

Vary local hues and warm/cool contrast. Keep water, sky, foliage and cloth distinct. Reserve strong accents for the focal point. Preserve existing state-dependent lighting and fresh or repaired materials. Avoid a uniform sepia wash.

## Regional environment art standard

Follow drainage and elevation. Keep paths open. Size native frames by aspect ratio, anchor at the visible foot, separate contact shadows from fog and collision, and hide walking shadows in water or vehicles. Fade only overlapping foreground to 55% of native opacity, then restore it. Check depth, zoom, dusk and companions. Use smooth scaling for paintings.

See [placement](art-placement.md), [rendering](rendering.md), [UI](ui-design.md) and [historical decisions and provenance](https://github.com/lordlebu/4000BCESaraswathy/blob/624710fcdc41202e3d5025fe7403ed1e0cb869da/docs/art-direction.md). Historical prompts do not govern new work.
