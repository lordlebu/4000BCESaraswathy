import { useCallback, useEffect, useMemo, useState } from 'react';
import { MERU_COACH_A, type RailAnchor, type RailInteriorPosition } from '../content/railJourneyState';
import { travelRailCheckpoints, leaveRailJourney, MERU_RAIL_SERVICE, railProgress, railTimetable, railwayService } from '../content/railway';
import { fieldMap } from '../content/places';
import { everySheet, frameOf } from '../game/characters';
import { exchangeWithRailVendor, railVendorOffers } from '../content/railVendor';
import { passengerArt } from '../content/railPassengers';
import { regionalExpedition, somaController } from '../content/somaExpedition';
import { MERU_MAP } from '../content/meru';
import { DAY_MS, railDepartureOrigin } from '../game/dayNight';
import { planScene, somaSceneryFootprint } from '../game/scenePlan';
import { loadJourney, saveJourney, type Journey } from '../save';
import { worldFor } from '../world/bake';
import { railPreviewFrame, railPreviewTimeline } from '../world/railPreview';
import { EXPEDITION_DUTIES } from '../content/expeditionParty';
import { MenuSheet } from './MenuSheet';
import { railAction } from './RailDock';
import { railStationLanding } from '../world/railStation';
import { somaGatheringSpots } from '../world/somaGathering';
import { RailCoach, RailExterior, type PassengerTurnover } from './RailCoach';
import { RailPlatform, publicRailMembers, railTime } from './RailStation';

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
  return !!map && !!railStationLanding(anchor, worldFor(map, seed));
}

export default function PublicRail({ seed }: { seed: string }) {
  const [journey, setJourney] = useState(() => loadJourney(seed));
  const [error, setError] = useState('');
  const [turnover, setTurnover] = useState<PassengerTurnover>();
  useEffect(() => {
    if (!turnover) return;
    const timer = window.setTimeout(() => setTurnover(undefined), 2400);
    return () => window.clearTimeout(timer);
  }, [turnover]);
  const [montage, setMontage] = useState<{ sleep: boolean; start: number; from: number; to: number; offset: number; arrivals?: PassengerTurnover }>();
  const revealArrival = useCallback(() => {
    if (montage?.arrivals) setTurnover({ ...montage.arrivals, start: performance.now() });
    setMontage(undefined);
  }, [montage]);
  useEffect(() => {
    if (!montage) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const end = window.setTimeout(revealArrival, 6000);
    const changed = () => { if (reduced.matches) revealArrival(); };
    reduced.addEventListener('change', changed);
    changed();
    return () => { window.clearTimeout(end); reduced.removeEventListener('change', changed); };
  }, [montage, revealArrival]);
  const [outside, setOutside] = useState(false);
  const [journeyOpen, setJourneyOpen] = useState(false);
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
  const moving = progress?.current.event === 'departure';
  const start = useMemo(() => performance.now(), [run.runId, run.checkpoint]);
  const visualRide = useCallback((reduced: boolean) => {
    const rideTime = Math.max(0, performance.now() - start);
    // Approach the next stop visually while the player explores. Only their travel action commits arrival.
    const elapsed = moving && leg ? leg.start + (leg.end - leg.start) *
      (reduced ? .5 : .88 * (1 - Math.exp(-rideTime / 12000))) :
      timeline!.legs.find(l => ids[l.to] === run.lastStop.id)?.end ?? 0;
    const offset = moving && !reduced ? timeline!.direction * 70 * (1 - Math.exp(-rideTime / 60000)) : 0;
    return { elapsed, offset };
  }, [moving, leg, timeline, run.lastStop.id, start]);
  const frame = useCallback(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { elapsed, offset } = visualRide(reduced);
    return { ...railPreviewFrame(timeline!, elapsed, reduced), windowOffset: offset };
  }, [timeline, visualRide]);

  const montageFrame = useCallback(() => {
    const fraction = Math.min(1, (performance.now() - montage!.start) / 6000);
    return { ...railPreviewFrame(timeline!, montage!.from + fraction * (montage!.to - montage!.from),
      matchMedia('(prefers-reduced-motion: reduce)').matches), windowOffset: montage!.offset * (1 - fraction) ** 2 };
  }, [montage, timeline]);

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
    const ride = moving && leg && !toTerminal && !reduced ? visualRide(false) : undefined;
    const committed = update(current => {
      const patch = travelRailCheckpoints(current, run.runId, run.checkpoint, seed, anchor => verified(anchor, seed), DAY_MS, toTerminal);
      if (!patch) return;
      const advanced = { ...current, ...patch };
      return toTerminal ? landing(advanced) : advanced;
    });
    if (!committed || toTerminal) return;
    let arrivals: PassengerTurnover | undefined;
    if (progress?.next?.station.id === 'station_narmada_plateau') {
      const event = progress.next;
      const manifest = loadJourney(seed).railJourney?.manifest ?? [];
      const leaving = event.event === 'arrival';
      const passengers = manifest.filter(p => passengerArt(p.id) && (leaving ? p.destination : p.boardAt) === event.station.id);
      if (passengers.length) arrivals = { action: leaving ? 'stepped off' : 'boarded', passengers, start: performance.now() };
    }
    if (ride && leg) {
      setTurnover(undefined);
      setOutside(false);
      setMontage({ sleep, start: performance.now(), from: ride.elapsed, to: leg.end, offset: ride.offset, arrivals });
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
    let activeExpedition = current.activeExpedition;
    if (map === MERU_MAP && from !== map && regionalExpedition(activeExpedition) && activeExpedition.phase === 'arrived') {
      const built = worldFor(fieldMap(map)!, seed);
      const at = railStationLanding(patch.arrival, built)!;
      const controller = somaController(current.characterId ?? '');
      const companions = members.filter(member => member.id !== controller);
      const spots = somaGatheringSpots(built, patch.arrival.poi, at, somaSceneryFootprint(planScene(built)), companions.length);
      const foot = current.expeditionParty && spots.length === companions.length ? {
        controller, at, companions: companions.map(({ id }, i) => ({ id, at: spots[i]!, order: 'follow' as const }))
      } : undefined;
      activeExpedition = { ...activeExpedition, foot, footNeedsRecovery: undefined };
    }
    return { ...current, somaFog: fog, fieldMapId: map, railArrival: id, railWalkAt: undefined, railJourney: undefined, railInterior: undefined,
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

  if (montage) return <main className="rail-play"><section className="diary rail-station rail-full">
    <h1>{montage.sleep ? 'Sleeping until the next station' : 'On the railway'}</h1><div className={montage.sleep ? 'rail-montage rail-sleep' : 'rail-montage'}><RailExterior frameAt={montageFrame} /></div>
    <button autoFocus className="offer" onClick={revealArrival}>Skip travel scene</button>
  </section></main>;

  const scheduleTime = (offset: number) => {
    const minute = timeline!.firstMinute % 1440 + offset;
    return `Day ${Math.floor(minute / 1440) + 1} · ${railTime(minute % 1440)}`;
  };
  const remaining = progress && (progress.terminal.offset - progress.current.offset) / 60;
  return <main className="rail-play"><section className="diary rail-station rail-full">
    <header className="rail-hud">
      <h1>{moving ? 'Passenger train' : currentStation?.name ?? 'Passenger train'}</h1>
      {progress && timeline && <span>{scheduleTime(progress.current.offset)}</span>}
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
      <button className="offer" onClick={() => land(true)}>Recover to station</button>
    </> : run.onPlatform ? <>
      <RailPlatform service={service} station={currentStation} members={members} minute={Math.floor((timeline.firstMinute + progress.current.offset) % 1440)} boardedHere onReboard={() => platform(false)} leaveRegion={() => land()} />
    </> : <>
      <RailCoach key={run.runId + run.checkpoint} satchel={journey.satchel} trade={trade} turnover={turnover} onboard={progress.onboard} run={run} saved={journey.railInterior} members={members} canReturn={!moving}
        doorLabel="Step onto platform" stationNames={names} onReturn={() => platform(true)} getFrame={frame}
        outside={outside} persistPosition={persistPosition} journeyActions={[
          railAction('rail-journey', 'Journey', () => setJourneyOpen(true)),
          railAction('rail-view', outside ? 'Coach view' : 'View train exterior', () => setOutside(!outside)),
          ...(progress.next ? [railAction('rail-next', moving ? 'Wait until next station' :
            `Depart ${names[progress.next.station.id]} (+${(progress.next.offset - progress.current.offset) / 60}h)`, () => advance())] : [])
        ]} />
      {journeyOpen && <MenuSheet title="Journey" onClose={() => setJourneyOpen(false)}>
        <p>{service.name} · {remaining}h remaining</p>
        <p>{names[run.origin.id]} → {names[progress.terminal.station.id]} · arrival {scheduleTime(progress.terminal.offset)}</p>
        {!moving && <p>{currentStation.description}</p>}
        <progress aria-label="Journey progress" value={progress.current.offset} max={progress.terminal.offset} />
        {progress.next && <p>{progress.next.event === 'arrival' ? 'Arrive at' : 'Depart'} {names[progress.next.station.id]} · {scheduleTime(progress.next.offset)}</p>}
        <details><summary>Coach assignments</summary><ul>{members.map(({ id, name }) => {
          const assignment = run.manifest.find(passenger => passenger.id === id);
          const party = journey.expeditionParty;
          const duty = id === 'varuna' || id === 'mithra' ? party?.duties[id] : party?.recruits.find(recruit => recruit.id === id)?.duty;
          return assignment && <li key={id}>{name} · {assignment.coachId === MERU_COACH_A ? 'Coach A' : 'Coach B'}{duty && ` · ${EXPEDITION_DUTIES[duty]}`}</li>;
        })}</ul></details>
        <details><summary>Walking controls</summary>
          <p>Click or tap the floor to walk.<span className="rail-keyboard-hint"> Use arrow keys or WASD when the map has focus.</span> Walk beside seats, tables or passengers to interact.</p>
          {!moving && <p>To disembark, walk to the platform door in Coach A and step outside.</p>}
        </details>
        {moving && <button className="offer" onClick={() => { setJourneyOpen(false); advance(false, true); }}>Sleep until next station</button>}
        {progress.next && <details><summary>Express travel</summary>
          <button className="offer" onClick={() => { setJourneyOpen(false); advance(true); }}>Skip remaining journey to {names[progress.terminal.station.id]} (+{remaining}h)</button>
        </details>}
      </MenuSheet>}
    </>}
    {error && <p role="status">{error}</p>}
    {error && progress && <button className="offer" onClick={() => land(true)}>Recover at last verified station</button>}
  </section></main>;
}
