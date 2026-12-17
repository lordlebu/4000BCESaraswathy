# Journey scheduling and daylight

Based on the merged game #326 and canon #204. No canon or artwork changes.

- The first preparation gate allows an absent scheduled organizer at the correct staffed origin. The final check still requires the organizer and service. TravellerView resolves placed circuits, uses the same position for rendering and reporting, and holds a present organizer during preparation.
- Wait confirmation saves the absolute travel total and lastWait together before applying it. Cancelling the prompt does nothing. A reload restores the last saved cargo and clock and never replays a wait. worldClockOrigin is optional on legacy saves. Railway schedules retain their precise internal minutes.
- The original sky dial now appears on roads, stations, trains and cards. The road reads the world phase origin and passes the accumulated travel total through checkpoints. Archery ends at night. A clear halt permits a wait to dawn without using provisions. Existing workshop, commerce, gathering, exploration, rest and railway permissions remain intact.
- Local typecheck and 52 focused clock, dial and journey assertions passed. The PR records exact CI results. Production Playwright attachments are stored only by Actions.
