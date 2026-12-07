import { useCallback, useEffect, useMemo, useState } from 'react';
import type { RailAnchor, RailInteriorPosition } from '../content/railJourneyState';
import { advanceRailJourney, leaveRailJourney, MERU_RAIL_SERVICE, railProgress, railTimetable, railwayService } from '../content/railway';
import { fieldMap } from '../content/places';
import { everySheet, frameOf } from '../game/characters';
import { passengerArt } from '../content/railPassengers';
import { DAY_MS, railDepartureOrigin } from '../game/dayNight';
import { loadJourney, saveJourney, type Journey } from '../save';
import { worldFor } from '../world/bake';
import { railPreviewFrame, railPreviewTimeline } from '../world/railPreview';
import { railStationLanding } from '../world/railStation';
import { RailCoach } from './RailCoach';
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
  return !!map && !!railStationLanding(anchor, worldFor(map, seed));
}

export default function PublicRail({ seed }: { seed: string }) {
  const [journey, setJourney] = useState(() => loadJourney(seed));
  const [error, setError] = useState('');
  const [turnover, setTurnover] = useState<{ action: string; sheets: string[] }>();
  useEffect(() => {
    if (!turnover) return;
    const timer = window.setTimeout(() => setTurnover(undefined), 2400);
    return () => window.clearTimeout(timer);
  }, [turnover]);
  const [outside, setOutside] = useState(false);
  const run = journey.railJourney!;
  const progress = useMemo(() => railProgress(journey, DAY_MS), [journey]);
  const currentStation = service.stations.find(s => s.id === run.lastStop.id);
  const [members] = useState(() => publicRailMembers(seed, journey.characterId, journey.expeditionParty, journey.npcAppearances));
  const passengersVerified = members.every(member => run.manifest.some(passenger => passenger.id === member.id));
  const timeline = useMemo(() => railPreviewTimeline(railTimetable(service, run.direction), ids, run.direction, run.origin.id), [run.direction, run.origin.id]);
  const leg = timeline?.legs.find(l => ids[l.from] === run.lastStop.id);
  const moving = progress?.current.event === 'departure';
  const start = useMemo(() => performance.now(), [run.runId, run.checkpoint]);
  const frame = useCallback(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rideTime = Math.max(0, performance.now() - start);
    // Approach the next stop visually while the player explores. Only their travel action commits arrival.
    const elapsed = moving && leg ? leg.start + (leg.end - leg.start) *
      (reduced ? .5 : .96 * (1 - Math.exp(-rideTime / 12000))) :
      timeline!.legs.find(l => ids[l.to] === run.lastStop.id)?.end ?? 0;
    const view = railPreviewFrame(timeline!, elapsed, reduced);
    if (moving && !reduced) view.windowOffset = view.direction * rideTime / 100;
    return view;
  }, [moving, leg, timeline, run.lastStop.id, start]);

  function update(change: (current: Journey) => Journey | undefined, refresh = true) {
    const current = loadJourney(seed);
    const saved = current.railJourney;
    if (!saved || saved.runId !== run.runId || saved.checkpoint !== run.checkpoint || saved.onPlatform !== run.onPlatform) {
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
  function advance() {
    const committed = update(current => {
      const next = railProgress(current, DAY_MS)?.next;
      if (!next || current.railJourney?.onPlatform || !verified(next.station, seed)) return;
      const patch = advanceRailJourney(current, { passengerSeed: seed, runId: run.runId, checkpoint: run.checkpoint,
        arrival: next.event === 'arrival' ? next.station : undefined }, DAY_MS);
      return patch && { ...current, ...patch };
    });
    if (committed && progress?.next?.station.id === 'station_narmada_plateau') {
      const event = progress.next;
      const manifest = loadJourney(seed).railJourney?.manifest ?? [];
      const leaving = event.event === 'arrival';
      const sheets = manifest.flatMap(passenger => {
        const art = passengerArt(passenger.id);
        return art && (leaving ? passenger.destination : passenger.boardAt) === event.station.id ? [art] : [];
      });
      setTurnover(sheets.length ? { action: leaving ? 'stepped off' : 'boarded', sheets } : undefined);
    } else if (committed) setTurnover(undefined);
  }
  function land(recover = false) {
    update(current => {
      const patch = leaveRailJourney(current, run.runId, anchor => verified(anchor, seed), DAY_MS, recover);
      if (!patch) return;
      const { map, id } = patch.arrival;
      const from = current.fieldMapId;
      const fog = hasRegionalFog(from)
        ? { ...current.somaFog, [from]: [...new Set([...(current.somaFog?.[from] ?? []), ...current.discovered])] }
        : current.somaFog;
      return { ...current, somaFog: fog, fieldMapId: map, railArrival: id, railJourney: undefined, railInterior: undefined,
        returnToArcheryEntrance: undefined, travelled: patch.travelled,
        railClockOrigin: current.railClockOrigin ?? (timeline ? railDepartureOrigin(timeline.firstMinute, run.departure) : 0),
        discovered: map === current.fieldMapId ? current.discovered : (hasRegionalFog(map) && fog?.[map]) || [] };
    });
  }
  function platform(onPlatform: boolean) {
    update(current => {
      if (railProgress(current, DAY_MS)?.current.event !== 'arrival' || !verified(run.lastStop, seed)) return;
      return { ...current, railJourney: { ...current.railJourney!, onPlatform: onPlatform || undefined } };
    });
  }
  function persistPosition(next: RailInteriorPosition) {
    return update(current => ({ ...current, railInterior: next }), false);
  }

  return <main className="rail-review"><section className="diary rail-station">
    <h1>{moving ? 'Passenger train' : currentStation?.name ?? 'Passenger train'}</h1>
    {turnover && <div key={turnover.action} className="rail-turnover" role="status">
      {turnover.sheets.map((art, index) => {
        const sheet = riderSheets.get(art)!;
        return <span key={index} aria-hidden style={{ ...frameOf(art), backgroundImage: `url("${sheet.url}")` }} />;
      })}
      {turnover.sheets.length} passengers {turnover.action} at Narmada.
    </div>}
    {!progress || !timeline || !currentStation || !passengersVerified || (run.onPlatform && moving) ? <>
      <p>This journey needs a verified station to resume.</p>
      <button className="offer" onClick={() => land(true)}>Recover to station</button>
    </> : run.onPlatform ? <>
      <RailPlatform service={service} station={currentStation} members={members} boardedHere onReboard={() => platform(false)} />
      <p>Leave here to enter the region, or return to the marked door to reboard.</p>
      <button className="offer" onClick={() => land()}>Leave for {currentStation.name}</button>
    </> : <>
      <p>{moving ? `Next stop · ${names[progress.next!.station.id]}` : 'To disembark, walk to the platform door in Coach A and step outside.'}</p>
      <RailCoach key={run.runId + run.checkpoint} onboard={progress.onboard} run={run} saved={journey.railInterior} members={members} canReturn={!moving}
        doorLabel="Step onto platform" stationNames={names} onReturn={() => platform(true)} getFrame={frame}
        outside={outside} persistPosition={persistPosition} />
      <button className="offer" onClick={() => setOutside(!outside)}>{outside ? 'Coach view' : 'View train exterior'}</button>
      {progress.next && <button className="offer" onClick={advance}>
        {moving ? 'Continue to next stop' : 'Depart after the two-hour stop'}</button>}
    </>}
    {error && <p role="status">{error}</p>}
    {error && progress && <button className="offer" onClick={() => land(true)}>Recover at last verified station</button>}
  </section></main>;
}
