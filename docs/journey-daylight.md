# Journey scheduling and daylight

Based on the merged game #326 and canon #204. No canon or artwork changes.

- The first preparation gate allows an absent scheduled organizer at the correct staffed origin. The final check still requires the organizer and service. TravellerView resolves placed circuits, uses the same position for rendering and reporting, and holds a present organizer during preparation.
- Wait confirmation saves the absolute travel total and lastWait together before applying it. Cancelling the prompt does nothing. A reload restores the last saved cargo and clock and never replays a wait. worldClockOrigin is optional on legacy saves. Railway schedules retain their precise internal minutes.
- The original sky dial now appears on roads, stations, trains and cards. The road reads the world phase origin and passes the accumulated travel total through checkpoints. Archery ends at night. A clear halt permits a wait to dawn without using provisions. Existing workshop, commerce, gathering, exploration, rest and railway permissions remain intact.
- Local typecheck and 52 focused clock, dial and journey assertions passed. The PR records exact CI results. Production Playwright attachments are stored only by Actions.

### Production CI stabilization

- On run 50070082907 the reload trace shows Load caravan accepting the click before the preparation assertion fails. The old flow closed the dialog before lazy imports, route verification and panel loading. It had no visible pending state and stale route checks could return silently. The dialog now waits for validation, reports a recoverable failure, and leaves the restored draft untouched. The reload test checks the original draft, party, satchel and clock, plus the starter-supply and departure gates.
- The Aravali crossing reached checkpoint 27 of 29 before the whole-segment deadline, then passed on retry. The trace also recorded GPU readback warnings and multi-second stalls in the production workload. The simulation uses fixed steps and caps long frame gaps, so slow frames can stretch elapsed wall time. The corridor test now requires continuing persisted checkpoints under a no-progress deadline and retains its overall deadline, segment checks and settlement assertions. Lighting, simulation speed, geometry and approved art are unchanged.
