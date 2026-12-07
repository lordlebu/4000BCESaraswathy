import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { changeExpeditionParty } from '../content/expeditionParty';
import { fieldMap } from '../content/places';
import { railServiceUnlocked, type RailAnchor, type RailDirection } from '../content/railJourneyState';
import { beginRailJourney, leaveRailJourney, MERU_RAIL_SERVICE, RAIL_DAWN_MINUTE, railProgress, railTimetable, railwayService,
  returnToBoardingPlatform } from '../content/railway';
import { DAY_MS } from '../game/dayNight';
import { decodeJourney, loadJourney, saveJourney, type Journey } from '../save';
import { journeyStorageKey, worldStorageKey } from '../storageKeys';
import { worldFor } from '../world/bake';
import { railStationLanding } from '../world/railStation';
import { railPreviewTimeline } from '../world/railPreview';
import { RailPlatform, railStationParty, railTime } from './RailStation';
import { railPreviewStorageKey } from './useRailPreview';

const scope = 'rail-review';
const RailCoachReview = lazy(() => import('./RailCoachReview'));
const service = railwayService(MERU_RAIL_SERVICE);
const stationIds = service?.stations.map(({ id }) => id) ?? [];
const stationNames = Object.fromEntries(service?.stations.map(({ id, name }) => [id, name]) ?? []);
const sameAnchor = (one: RailAnchor, other: RailAnchor) =>
  one.id === other.id && one.map === other.map && one.poi === other.poi;

const clockMinute = (journey: Journey) =>
  (RAIL_DAWN_MINUTE + Math.floor(journey.travelled / (DAY_MS / 1440))) % 1440;

/** The review can explicitly copy a qualifying snapshot. All writes thereafter use the review key. */
export default function RailwayReview() {
  const query = new URLSearchParams(window.location.search);
  const seed = query.get('seed')?.trim() || 'railway-review';
  const [selected, selectStation] = useState(query.get('station'));
  const [journey, setJourney] = useState(() => loadJourney(seed, scope));
  const [status, setStatus] = useState('');
  const unlocked = railServiceUnlocked(journey.diaryEvents ?? []);
  const run = journey.railJourney;
  const stations = service?.stations ?? [];
  const station = (run ? stations.find(candidate => sameAnchor(candidate, run.lastStop)) ??
    stations.find(candidate => sameAnchor(candidate, run.origin)) :
    stations.find(candidate => candidate.id === selected)) ?? (!run ? stations[0] : undefined);
  const map = station ? fieldMap(station.map) : undefined;
  const [verifiedStation, verifyStation] = useState<string>();
  useEffect(() => {
    const landing = unlocked && station && map && railStationLanding(station, worldFor(map, seed, scope));
    verifyStation(landing && station ? station.id : undefined);
  }, [unlocked, station, map, seed]);
  const landing = !!station && station.id === verifiedStation;
  const progress = run && railProgress(journey, DAY_MS);
  const boarded = run && progress && run.checkpoint === 0;
  const timeline = useMemo(() => run && service &&
    railPreviewTimeline(railTimetable(service, run.direction), stationIds, run.direction, run.origin.id), [run]);
  const minute = clockMinute(journey);
  const [platformReturn, setPlatformReturn] = useState<string>();
  const party = journey.expeditionParty;
  const { characterId, npcAppearances } = journey;
  const members = useMemo(() => railStationParty(seed, characterId, party, npcAppearances),
    [seed, characterId, party, npcAppearances]);

  function commit(next: Journey) {
    if (!saveJourney(seed, next, scope)) {
      setStatus('The review save could not be written. The boarding state has not changed.');
      return false;
    }
    setJourney(next);
    setStatus('');
    return true;
  }

  function copyJourney() {
    try {
      const raw = localStorage.getItem(journeyStorageKey(seed));
      const saved = raw && decodeJourney(raw);
      if (saved && railServiceUnlocked(saved.diaryEvents ?? [])) {
        for (const stop of stations) {
          const bake = localStorage.getItem(worldStorageKey(seed, stop.map));
          const reviewKey = worldStorageKey(seed, stop.map, scope);
          if (bake && !localStorage.getItem(reviewKey)) localStorage.setItem(reviewKey, bake);
        }
        commit({ ...saved, railJourney: undefined });
        return;
      }
    } catch {
      // Review never repairs or erases the source save.
    }
    setStatus('This journey needs the saved Three Pressings entry before it can be copied.');
  }

  function board(direction: RailDirection) {
    if (!service || !station || !landing) return;
    const current = loadJourney(seed, scope);
    if (!railServiceUnlocked(current.diaryEvents ?? []) || current.travelled !== journey.travelled || current.railJourney) {
      setJourney(current);
      setStatus('The review save changed. Check the departure before boarding.');
      return;
    }
    const party = changeExpeditionParty(current.expeditionParty, { type: 'form' })!;
    const next = beginRailJourney(current, service, {
      runId: globalThis.crypto.randomUUID(), direction, boarding: station, localMinute: minute,
      passengers: [], expedition: { id: 'meru-soma', party }
    }, DAY_MS);
    if (next) commit({ ...current, ...next, expeditionParty: party });
    else setStatus('The whole party could not board this departure.');
  }

  function stepBack() {
    if (!run || !station || !landing) return;
    const current = loadJourney(seed, scope);
    const patch = boarded ? returnToBoardingPlatform(current, run.runId, station, DAY_MS) :
      leaveRailJourney(current, run.runId, anchor => sameAnchor(anchor, station), DAY_MS, true);
    if (!patch) {
      setJourney(current);
      setStatus('The saved checkpoint changed or has no verified platform.');
      return;
    }
    if (commit({ ...current, railJourney: patch.railJourney, railInterior: undefined, travelled: patch.travelled })) {
      try { localStorage.removeItem(railPreviewStorageKey(seed)); }
      catch { /* An old preview is ignored on the next boarding. */ }
      changeStation(station.id);
      setPlatformReturn(station.id);
    }
  }

  function changeStation(id: string) {
    selectStation(id);
    query.set('station', id);
    window.history.replaceState(null, '', `?${query}`);
  }

  return <main className="rail-review">
    <section className="diary rail-station">
      <header><h1>{boarded ? 'Carriage review' : station?.name ?? 'Railway review'}</h1>
        <a className="offer" href={`?${new URLSearchParams({ seed })}`}>Leave review</a></header>
      {!unlocked ? <>
        <p>Passenger service requires the saved Three Pressings Field Diary entry.</p>
        <button type="button" className="offer" onClick={copyJourney}>Copy journey for review</button>
      </> : run ? <>
        {boarded && timeline ? <>
          <p>Boarded at {station?.name} · {railTime(minute)}</p>
          <Suspense fallback={<p role="status">Opening the carriage…</p>}>
            <RailCoachReview key={run.runId} seed={seed} run={run} saved={journey.railInterior}
              members={members} canReturn={landing} timeline={timeline} stationNames={stationNames} onReturn={stepBack} />
          </Suspense>
        </> : <>
          <p>The saved checkpoint needs a verified platform before it can be cleared.</p>
          <button type="button" className="offer" disabled={!landing} onClick={stepBack}>Recover to platform</button>
        </>}
      </> : <>
        <label>Review station <select value={station?.id} onChange={event => changeStation(event.target.value)}>
          {stations.map(stop => <option key={stop.id} value={stop.id}>{stop.name}</option>)}
        </select></label>
        <p>Station clock · {railTime(minute)}</p>
        {service && station && landing ? <RailPlatform key={station.id} service={service} station={station}
          members={members} minute={minute} onBoard={board}
          boardedHere={platformReturn === station.id} /> : <p>There is no verified boarding approach here.</p>}
      </>}
      {status && <p role="status">{status}</p>}
    </section>
  </main>;
}
