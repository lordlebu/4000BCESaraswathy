import { acknowledge, passengerLanding, railPlatform } from '../content/interregional';
import { LocationCard } from './LocationCard';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { MERU_COACH_A, type RailAnchor, type RailInteriorPosition } from '../content/railJourneyState';
import { travelRailCheckpoints, leaveRailJourney, MERU_RAIL_SERVICE, railProgress, railTimetable, railwayService } from '../content/railway';
import { fieldMap } from '../content/places';
import { everySheet, frameOf } from '../game/characters';
import { exchangeWithRailVendor, railVendorOffers } from '../content/railVendor';
import { passengerArt } from '../content/railPassengers';
import { settleSomaRail } from '../content/somaRail';
import { somaStationObjective } from '../content/somaTransactions';
import { regionalExpedition, somaController } from '../content/somaExpedition';
import { MERU_MAP } from '../content/meru';
import { JourneyDial } from './SkyDial';
import { daylightName, duration } from '../game/worldTime';
import { DAY_MS, railDepartureOrigin } from '../game/dayNight';
import { planScene, somaSceneryFootprint } from '../game/scenePlan';
import { loadJourney, saveJourney, type Journey } from '../save';
import { worldFor } from '../world/bake';
import { RAIL_ARRIVAL_MS, railPreviewFrame, railPreviewTimeline, railPublicArrival,
  railPublicRide, type RailArrivalMotion } from '../world/railPreview';
import { memberDuty, EXPEDITION_DUTIES } from '../content/expeditionParty';
import { railAction } from './RailDock';
import { railStationLanding } from '../world/railStation';
import { somaGatheringSpots } from '../world/somaGathering';
import { RailCoach, RailExterior, type PassengerTurnover } from './RailCoach';
import { RailPlatform, publicRailMembers } from './RailStation';

const riderSheets = new Map(everySheet().map(sheet => [sheet.key, sheet]));
const service = railwayService(MERU_RAIL_SERVICE)!;
const names = Object.fromEntries(service.stations.map(s => [s.id, s.name]));
const ids = service.stations.map(s => s.id);

function hasRegionalFog(map?: string): map is keyof NonNullable<Journey['somaFog']> {
  return map === 'field_map_aravali' || map === 'field_map_meru_foothills' || map === 'field_map_narmada';
}

function verified(anchor: RailAnchor, seed: string) {
  const station = service.stations.find(s => s.id === anchor.id && s.map === anchor.map && s.poi === anchor.poi);
  const map = station && fieldMap(station.map);
  if (!map) return false;
  const built = worldFor(map, seed);
  const platform = railPlatform(anchor.map);
  return !!railStationLanding(anchor, built) && built.placed.some(p => p.poi.id === platform);
}

export default function PublicRail({ seed, initialJourney }: { seed: string; initialJourney: Journey }) {
  const [journey, setJourney] = useState(initialJourney);
  const [error, setError] = useState('');
  const [turnover, setTurnover] = useState<PassengerTurnover>();
  useEffect(() => {
    if (!turnover) return;
    const timer = window.setTimeout(() => setTurnover(undefined), 2400);
    return () => window.clearTimeout(timer);
  }, [turnover]);
  const [montage, setMontage] = useState<{ sleep: boolean; inside: boolean; start: number;
    motion: RailArrivalMotion; arrivals?: PassengerTurnover }>();
  const [sceneryStop, setSceneryStop] = useState<{ runId: string; position: number }>();
  const [outside, setOutside] = useState(false);
  const revealArrival = useCallback(() => {
    if (montage?.arrivals) setTurnover({ ...montage.arrivals, start: performance.now() });
    setJourney(loadJourney(seed));
    setOutside(false);
    setMontage(undefined);
  }, [montage, seed]);
  useEffect(() => {
    if (!montage) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const end = window.setTimeout(revealArrival, RAIL_ARRIVAL_MS);
    const changed = () => { if (reduced.matches) revealArrival(); };
    reduced.addEventListener('change', changed);
    changed();
    return () => { window.clearTimeout(end); reduced.removeEventListener('change', changed); };
  }, [montage, revealArrival]);
  const run = journey.railJourney!;
  const progress = useMemo(() => railProgress(journey, DAY_MS), [journey]);
  const currentStation = service.stations.find(s => s.id === run.lastStop.id);
  const [members] = useState(() => publicRailMembers(seed, journey.characterId, journey.expeditionParty, journey.npcAppearances));
  const passengersVerified = members.every(member => run.manifest.some(passenger => passenger.id === member.id));
  const timeline = useMemo(() => {
    const active = railwayService(run.serviceId, run.serviceVersion);
    return active && railPreviewTimeline(railTimetable(active, run.direction), ids, run.direction, run.origin.id);
  }, [run.serviceId, run.serviceVersion, run.direction, run.origin.id]);
  const leg = timeline?.legs.find(l => ids[l.from] === run.lastStop.id);
  const target = journey.passage && timeline && railTimetable(progress?.service ?? service, run.direction).find(
    e => e.event === 'arrival' && e.station.map === journey.passage!.to)?.station;
  const reachedTarget = !!target && progress?.current.event === 'arrival' && target.id === currentStation?.id;
  const intermediate = !!target && target.id !== progress?.terminal.station.id;
  const moving = progress?.current.event === 'departure';
  const objective = !moving && progress && currentStation && (run.expeditionId?.startsWith('meru-soma/')
    ? reachedTarget ? 'Leave the platform here to complete the booked Soma leg.' : 'Stay aboard for Soma. Leaving early ends the booking.'
    : somaStationObjective(currentStation.id, journey));
  const start = useMemo(() => performance.now(), [run.runId, run.checkpoint]);
  const sceneryPosition = sceneryStop?.runId === run.runId ? sceneryStop.position : undefined;
  const visualRide = useCallback((reduced: boolean) => moving && timeline && leg
    ? railPublicRide(timeline, leg, performance.now() - start, reduced, sceneryPosition) : undefined,
  [moving, leg, timeline, start, sceneryPosition]);
  const frame = useCallback(() => {
    if (montage) return railPublicArrival(timeline!, montage.motion, performance.now() - montage.start);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stopped = timeline!.legs.find(l => ids[l.to] === run.lastStop.id)?.end ?? 0;
    return visualRide(reduced)?.frame ?? { ...railPreviewFrame(timeline!, stopped, reduced), sceneryPosition };
  }, [montage, timeline, visualRide, run.lastStop.id, sceneryPosition]);

  function update(change: (current: Journey) => Journey | undefined, refresh = true) {
    const current = loadJourney(seed);
    const saved = current.railJourney;
    if (!saved || saved.runId !== run.runId || saved.serviceId !== run.serviceId || saved.serviceVersion !== run.serviceVersion || saved.checkpoint !== run.checkpoint || saved.onPlatform !== run.onPlatform) {
      if (saved) setJourney(current);
      else window.location.reload();
      return false;
    }
    const next = change(current);
    if (!next || !saveJourney(seed, next)) {
      setError('Travel could not be saved. Check the station and try again.');
      return false;
    }
    setError('');
    if (!next.railJourney) {
      const url = new URL(window.location.href);
      url.searchParams.delete('map');
      url.searchParams.delete('at');
      window.history.replaceState(null, '', url);
      window.location.reload();
    } else if (refresh) setJourney(next);
    return true;
  }
  function advance(toTerminal = false, sleep = false) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reachedTarget) return;
    const ride = !toTerminal && !reduced ? visualRide(false) : undefined;
    const committed = update(current => {
      const patch = travelRailCheckpoints(current, run.runId, run.checkpoint, seed, anchor => verified(anchor, seed), DAY_MS, toTerminal && !intermediate);
      if (!patch) return;
      const advanced = { ...current, ...patch };
      return toTerminal ? landing(advanced) : advanced;
    }, !ride);
    if (!committed || toTerminal) return;
    let arrivals: PassengerTurnover | undefined;
    if (progress?.next?.station.id === 'station_narmada_plateau') {
      const event = progress.next;
      const manifest = loadJourney(seed).railJourney?.manifest ?? [];
      const leaving = event.event === 'arrival';
      const passengers = manifest.filter(p => passengerArt(p.id) && (leaving ? p.destination : p.boardAt) === event.station.id);
      if (passengers.length) arrivals = { action: leaving ? 'stepped off' : 'boarded', passengers, start: performance.now() };
    }
    if (ride && leg && timeline) {
      const motion = { from: ride.elapsed, to: leg.end, position: ride.frame.sceneryPosition, speed: ride.speed };
      setTurnover(undefined);
      setSceneryStop({ runId: run.runId, position: railPublicArrival(timeline, motion, RAIL_ARRIVAL_MS).sceneryPosition });
      // Hold the rendered departure checkpoint until arrival. The save already has the new checkpoint.
      setMontage({ sleep, inside: !sleep && !outside, start: performance.now(), motion, arrivals });
    } else setTurnover(arrivals);
  }
  function landing(current: Journey, recover = false) {
    const patch = leaveRailJourney(current, run.runId, anchor => verified(anchor, seed), DAY_MS, recover);
    if (!patch) return;
    const { map, id } = patch.arrival;
    const from = current.fieldMapId;
    const fog = hasRegionalFog(from)
      ? { ...current.somaFog, [from]: [...new Set([...(current.somaFog?.[from] ?? []), ...current.discovered])] }
      : current.somaFog;
    const settlement = recover ? undefined : settleSomaRail(current, patch.arrival, DAY_MS);
    if (!recover && current.railJourney?.expeditionId?.startsWith('meru-soma/') &&
        current.passage?.to === map && !settlement) return;
    let activeExpedition = settlement?.activeExpedition ?? current.activeExpedition;
    if (map === MERU_MAP && from !== map && regionalExpedition(activeExpedition) && activeExpedition.phase === 'arrived') {
      const built = worldFor(fieldMap(map)!, seed);
      const at = railStationLanding(patch.arrival, built)!;
      const controller = somaController(current.characterId ?? '');
      const companions = members.filter(member => member.id !== controller);
      const spots = somaGatheringSpots(built, patch.arrival.poi, at, somaSceneryFootprint(planScene(built)), companions.length);
      const foot = current.expeditionParty && spots.length === companions.length ? {
        controller, at, companions: companions.map(({ id }, i) => ({ id, at: spots[i]!, order: 'follow' as const }))
      } : undefined;
      if (settlement && !foot) return;
      activeExpedition = { ...activeExpedition, foot, footNeedsRecovery: undefined };
    }
    const outcome = passengerLanding(recover ? undefined : current.passage, map, railPlatform(map) ?? '',
      current.diaryEvents, patch.travelled, DAY_MS);
    if (!outcome) return;
    return { ...current, ...outcome, ...settlement, somaFog: fog, fieldMapId: map, railArrival: id, railWalkAt: undefined, railJourney: undefined, railInterior: undefined,
      activeExpedition, returnToArcheryEntrance: undefined, travelled: patch.travelled,
      railClockOrigin: current.railClockOrigin ?? (timeline ? railDepartureOrigin(timeline.firstMinute, run.departure) : 0),
      discovered: map === current.fieldMapId ? current.discovered : (hasRegionalFog(map) && fog?.[map]) || [] };
  }
  function land(recover = false) { update(current => landing(current, recover)); }
  function platform(onPlatform: boolean) {
    setMontage(undefined);
    update(current => {
      if (railProgress(current, DAY_MS)?.current.event !== 'arrival' || !verified(run.lastStop, seed)) return;
      return { ...current, railJourney: { ...current.railJourney!, onPlatform: onPlatform || undefined } };
    });
  }
  function trade(id: string, quotedSold: number) {
    const offer = railVendorOffers.find(candidate => candidate.id === id);
    return !!offer && update(current => exchangeWithRailVendor(current, offer, quotedSold, DAY_MS));
  }
  function persistPosition(next: RailInteriorPosition) {
    return update(current => ({ ...current, railInterior: next }), false);
  }

  const [rideMinute, setRideMinute] = useState<number>();
  useEffect(() => {
    if (!timeline || !progress || !passengersVerified || run.onPlatform) return;
    const tick = () => setRideMinute(Math.floor(frame().minute));
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [frame, timeline, !!progress, passengersVerified, run.onPlatform]);
  const dial = rideMinute !== undefined && !run.onPlatform && <JourneyDial minute={rideMinute}/>;
  if (montage && !montage.inside) return <main className="rail-play"><section className="diary rail-station rail-full">
    {dial}<h1>{montage.sleep ? 'Sleeping until the next station' : 'On the railway'}</h1><div className={montage.sleep ? 'rail-montage rail-sleep' : 'rail-montage'}><RailExterior frameAt={frame} /></div>
    <button autoFocus className="offer folio-stone" data-stone="slate" onClick={revealArrival}>Skip travel scene</button>
  </section></main>;

  const scheduleTime = (offset: number) => {
    const minute = timeline!.firstMinute % 1440 + offset;
    return `Day ${Math.floor(minute / 1440) + 1} · ${daylightName(minute)}`;
  };
  if (journey.passage?.phase === 'departure') return <LocationCard minute={timeline?.firstMinute} passage={journey.passage} error={error}
    onContinue={() => update(current => current.passage?.id === run.runId && current.passage.phase === 'departure'
      ? { ...current, passage: acknowledge(current.passage) } : undefined)} />;
  const end = progress && (intermediate && target ?
    progress.current.station.id === target.id ? progress.current : progress.next : progress.terminal);
  const remaining = end && progress && (end.offset - progress.current.offset) / 60;
  return <main className="rail-play"><section className="diary rail-station rail-full">
    <header className="rail-hud folio-compact">
      <h1>{moving ? 'Passenger train' : currentStation?.name ?? 'Passenger train'}</h1>
      {dial}
    </header>
    {turnover && <div key={turnover.action} className="rail-turnover" role="status">
      {turnover.passengers.map((passenger, index) => {
        const art = passengerArt(passenger.id)!;
        const sheet = riderSheets.get(art)!;
        return <span key={index} aria-hidden style={{ ...frameOf(art), backgroundImage: `url("${sheet.url}")` }} />;
      })}
      {turnover.passengers.length} passengers {turnover.action} at Narmada.
    </div>}
    {!progress || !timeline || !currentStation || !passengersVerified || (run.onPlatform && moving) ? <>
      <p>This journey needs a verified station to resume.</p>
      <button className="offer folio-stone" data-stone="lapis" onClick={() => land(true)}>Recover to station</button>
    </> : run.onPlatform ? <>
      <RailPlatform objective={objective || undefined} service={service} station={currentStation} members={members} minute={Math.floor((timeline.firstMinute + progress.current.offset) % 1440)} boardedHere onReboard={() => platform(false)} leaveRegion={() => land()} />
    </> : <>
      <RailCoach key={run.runId + run.checkpoint} satchel={journey.satchel} trade={trade} turnover={turnover} onboard={progress.onboard} run={run} saved={journey.railInterior} members={members} canReturn={!moving}
        doorLabel="Step onto platform" stationNames={names} onReturn={() => platform(true)} getFrame={frame}
        outside={outside} persistPosition={persistPosition} onSkipArrival={montage && revealArrival} journeyActions={[
          railAction('rail-view', outside ? 'Coach view' : 'View exterior', () => setOutside(!outside)),
          ...(progress.next && !reachedTarget ? [railAction('rail-next', moving ? 'Wait' : 'Depart', () => advance())] : [])
        ]} journeyMenu={close => <>
        <p>{service.name} · {duration((remaining ?? 0) * 60)} remaining</p>
        <p>{names[run.origin.id]} → {names[target?.id ?? progress.terminal.station.id]} · arrival {scheduleTime(end?.offset ?? progress.terminal.offset)}</p>
        {reachedTarget && <p>Walk to the coach door and leave the platform to finish your journey.</p>}
        {!moving && <p>{currentStation.description}</p>}
        {objective && <p>Soma · {objective}</p>}
        <progress aria-label="Journey progress" value={progress.current.offset} max={end?.offset ?? progress.terminal.offset} />
        {progress.next && !reachedTarget && <p>{progress.next.event === 'arrival' ? 'Arrive at' : 'Depart'} {names[progress.next.station.id]} · {scheduleTime(progress.next.offset)}</p>}
        <details><summary>Coach assignments</summary><ul>{members.map(({ id, name }) => {
          const assignment = run.manifest.find(passenger => passenger.id === id);
          const party = journey.expeditionParty;
          const duty = memberDuty(party, id);
          return assignment && <li key={id}>{name} · {assignment.coachId === MERU_COACH_A ? 'Coach A' : 'Coach B'}{duty && ` · ${EXPEDITION_DUTIES[duty]}`}</li>;
        })}</ul></details>
        <details><summary>Walking controls</summary>
          <p>Click or tap the floor to walk.<span className="rail-keyboard-hint"> Use arrow keys or WASD when the map has focus.</span> Walk beside seats, tables or passengers to interact.</p>
          {!moving && <p>To disembark, walk to the platform door in Coach A and step outside.</p>}
        </details>
        {moving && <button className="offer folio-stone" data-stone="lapis" onClick={() => { close(); advance(false, true); }}>Sleep until next station</button>}
        {progress.next && !reachedTarget && !intermediate && <details><summary>Express travel</summary>
          <button className="offer folio-stone" data-stone="lapis" onClick={() => { close(); advance(true); }}>Skip remaining journey to {names[progress.terminal.station.id]} ({duration((remaining ?? 0) * 60)})</button>
        </details>}
      </>} />
    </>}
    {error && <p role="status">{error}</p>}
    {error && progress && <button className="offer folio-stone" data-stone="lapis" onClick={() => land(true)}>Recover at last verified station</button>}
  </section></main>;
}
