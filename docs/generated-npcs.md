# Generated NPCs and dialogue

The Twin Cities valley is the reference for adding generated NPCs to a map. Define where people
are and what they do in the map and camp data. Provide their culture, an occupation and a compatible
wardrobe. Use the same generated person when drawing their figure, opening an event and
reconstructing them in Records. Canon retains named characters, progression and regional facts.

## Canonical naming convention

All procedural NPC given names are culturally specific and unisex by design. Road companions,
camp residents and the visiting cook draw from the existing pools for their peoples. Western
caravan residents draw from their existing Elamite role lists, whose names follow the same
unisex convention.

Keep the existing pools and deterministic allocation. The road roster uses the journey seed
and map-qualified NPC IDs. Ordinary camps use the camp ID and resident slot. The visiting cook
uses the journey seed and visit cycle, and the western caravan uses the seed, visit cycle and
role. Portrait gender and age describe the artwork. Every name in the relevant pool is eligible
regardless of those traits.

## Identity and appearance

- `src/content/npcFactory.ts` deals a whole roster together. Existing saved kits keep their
  priority. The roster uses as many distinct compatible watercolors as it can, then uses the
  least repeated ones for the remaining slots. Faces known from neighbouring roads and the
  previous camp weigh against a repeat when there is an alternative.
- A person's map-qualified ID and journey seed determine their profile. The profile is derived
  when conversation needs it. It includes
  the age and gender depicted in the art, two traits, background, motivation, language and
  internal attributes from 1 to 5. Attribute rolls are independent of culture and appearance.
- Temporary cave cooks return through the camp roster and use the same conversation cards.
  Western caravan roles retain their authored portrait and sprite pairs, with identities scoped
  to one visit. Camp hospitality, Enkidu, and canonical conversations keep their authored effects.

## Adding a topic

Add a uniquely identified line to `data/npc-dialogue.json` and give the topic a player-facing
label. A line can require a map, speaker, occupation, activity, familiarity, trait, known discovery,
completed discovery, prior spoken line, or a meal shared with the same person. The selector prioritizes timely context
and keeps the greeting or camp line easy to find. Stable line IDs preserve the cooldown and
follow-up progress between sessions.

The Twin Cities carrier first offers hearsay about the Reedwright’s Bank. Once the player has
observed the reeds, the carrier talks about that observation and can explain how Irekha cuts
the stems. The western caravan master remembers the meal only when the diary records that
the player ate with the same visitor. Road carriers on the other four maps respond to completed
field work specific to their region. Listening leaves progression unchanged. An authored
choice with an explicit grant goes through the usual choice resolver.

## Artwork

The reviewed bareheaded adult and elder walking sheets use the 26×40, 20-frame
NES JRPG layout. Their compact sources are under `assets/source/npcs/`. The watercolor
for the Kia elder woman is `kia-f-04`. The canvas loads the new sprite swatches with the
field session. The source paintings retain their original colours through crop and resize.

```sh
npm run build:sprite -- traveller-adult-m traveller-adult-f traveller-elder-m traveller-elder-f
node tools/build-plates.js --faces --only=kia-f-04
```

See the [art direction](art-direction.md), the [original portrait audit](npc-portrait-audit.md),
and the [crossing and Twin Cities tests](testing.md).
