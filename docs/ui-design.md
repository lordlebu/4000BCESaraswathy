# Interface and camera

Keep the map visible while walking. Use the existing dock and action rail for
nearby actions. Put detail in the appropriate sheet. Preserve focus return, Escape,
touch targets, reading size and the measured map budget in `e2e/chrome-budget.spec.ts`.
Check portrait and landscape with real touch capability. Keep guidance inside known fog.
See [Records](diary-and-events.md) and [coach cutaway](transport.md#dynamic-train-cutaway).

## Direction for new work

Apply the [owner references](product-design.md). Keep exploration’s placement, portrait,
conversation, choice and Records patterns. Bring travel’s regional composition, nearby
guidance and clearly staged destinations into the scene behind them. Do not transplant
a coach dashboard onto the field. Show one useful next action, preserve an accessible
reason when blocked, and offer detail without taking over the scene. On return restore
the previous focus and reading position where still valid. Compare keyboard, touch,
portrait and landscape at the same location.

## Seamless UI integration

Use the contact sheet as a reference for visual hierarchy. Keep the scene prominent, with a compact
place and time header where the scene already has that context, a short action rail, and reading or
management surfaces opened on demand. Reuse `ActionDock`, `TileActions`, `MenuSheet` and its shared
`Modal`, and the existing conversation and event-card components where their behavior fits.

- **Settlement** keeps Talk, Here and Travel discoverable through existing entry points. Show a cue
  for an eligible speaker and open the exchange through the existing selection or call-out flow.
- **Conversation** opens the independent encounter window. The field dock keeps its current
  occupant and height beneath it. The speaker's portrait, beats, choices and services are in
  the window. Closing returns input to the scene. This supersedes the Stage 5 dock layout.
- **Expedition camp** gives current camp actions and party orders clear entry points. Use the camp
  phase and nearby companion to determine context, and keep cancellation and recovery reachable.
- **Soma foothills** uses the field dock for camp, fieldwork, live party orders and expedition
  details. Habitat observations still use the place's event card. Camp activities and the supply
  ledger open on demand, and the party sheet stays beside the scene while moving. Arrival opens
  onto Base Camp. Preparation, narrated crossings, checkpoint recovery and the vigil keep their
  dedicated screens for confirmation, recovery or staged narrative.
- **Archery range** keeps the actor and target selectors, shot and stance controls, movement inputs
  and Global ceasefire reachable during practice. Use the existing order surfaces for details.

Keep specialized controls within the existing viewport and dock budgets. Match ordinary
actions to the exploration hierarchy wherever their meaning is the same.
Keep required blocked actions discoverable at peek and their reasons available through the existing
read or detail surfaces. Preserve keyboard and touch input, the existing 44px target minimum,
modal focus entry and trap, Escape, focus restoration and background inertness. Keep scene input,
projection and camera behavior in Phaser and DOM presentation in React, using `EventBus` at the
boundary. Modal keys belong to the sheet. Live order sheets leave scene input available outside
their form controls. Railway booking, crossing cards and range training retain their own controls.
Verify the existing viewport floors and action reachability on desktop, portrait and landscape.

## Goals in Records

Keep a single next action in the dock. Show one current objective or up to three
nearby leads. Disclose the remaining opportunities, preparation and other travel
on request. Use standard manuscript controls and 44px targets. Related diary filters
the existing Diary. See [D16](decision-register.md#d16--adventure-guidance-in-records).
