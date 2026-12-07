import { useEffect, useMemo, useRef, useState } from 'react';
import { MERU_COACH_A, MERU_COACH_B, type RailInteriorPosition, type RailJourney } from '../content/railJourneyState';
import { railProgress } from '../content/railway';
import { RailWalkingGame } from '../game/RailPlatformGame';
import { DAY_MS } from '../game/dayNight';
import type { GameToUi } from '../game/EventBus';
import type { RailWalkingSpace, StationMember } from '../game/scenes/RailPlatformScene';
import { EXTERIOR_HEIGHT, EXTERIOR_WIDTH, startRailExterior } from '../game/railExteriorView';
import { attachRailWindowView } from '../game/railWindowView';
import { loadJourney, saveJourney } from '../save';
import { coachLayout, canLeaveCoach, COACH_HEIGHT, COACH_WIDTH, COACH_ZOOM,
  crossCoachGangway, restoreCoachPosition } from '../world/railCoachLayout';
import { atStationCell } from '../world/railStationLayout';
import { railPreviewJumps, type RailPreviewFrame, type RailPreviewTimeline } from '../world/railPreview';
import { railTime } from './RailStation';
import { useRailPreview } from './useRailPreview';
import aGround from '../../assets/railway/coach-a.webp?no-inline';
import aForeground from '../../assets/railway/coach-a-foreground.webp?no-inline';
import aFrames from '../../assets/railway/coach-a-window-frames.webp?no-inline';
import aPanes from '../../assets/railway/coach-a-window-mask.webp?no-inline';
import bGround from '../../assets/railway/coach-b.webp?no-inline';
import bForeground from '../../assets/railway/coach-b-foreground.webp?no-inline';
import bFrames from '../../assets/railway/coach-b-window-frames.webp?no-inline';
import bPanes from '../../assets/railway/coach-b-window-mask.webp?no-inline';
import landscapes from '../../assets/railway/window-landscapes.webp?no-inline';
import './railCoach.css';

const art = {
  [MERU_COACH_A]: { ground: aGround, foreground: aForeground, windowFrames: aFrames, windowMask: aPanes },
  [MERU_COACH_B]: { ground: bGround, foreground: bForeground, windowFrames: bFrames, windowMask: bPanes }
};
const title = { [MERU_COACH_A]: 'Coach A', [MERU_COACH_B]: 'Coach B' };
const scope = 'rail-review';

function RailExterior({ frameAt }: { frameAt: () => RailPreviewFrame }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => startRailExterior(canvas.current!, frameAt), [frameAt]);
  return <canvas ref={canvas} className="rail-exterior-animation" width={EXTERIOR_WIDTH} height={EXTERIOR_HEIGHT}
    aria-label="Animated train exterior" role="img" />;
}

export default function RailCoachReview({ seed, run, saved, members, canReturn, timeline, stationNames, onReturn }: {
  seed: string;
  run: RailJourney;
  saved?: RailInteriorPosition;
  members: readonly StationMember[];
  canReturn: boolean;
  timeline: RailPreviewTimeline;
  stationNames: Readonly<Record<string, string>>;
  onReturn: () => void;
}) {
  const [entry, setEntry] = useState(() => restoreCoachPosition(run.runId, saved));
  const [atMarker, setMarker] = useState<string>();
  const [trouble, setTrouble] = useState('');
  const [outside, setOutside] = useState(false);
  const preview = useRailPreview(seed, run.runId, timeline);
  const { getFrame, frame } = preview;
  const position = useRef(entry);
  const persisted = useRef(saved);
  const coach = entry.coachId;
  const other = coach === MERU_COACH_A ? MERU_COACH_B : MERU_COACH_A;
  const space = useMemo<RailWalkingSpace>(() => {
    const layout = coachLayout(coach);
    return {
      width: COACH_WIDTH, height: COACH_HEIGHT, zoom: COACH_ZOOM, art: art[coach], props: layout.props,
      windowView: { url: landscapes, attach: scene => attachRailWindowView(scene, coach, getFrame) },
      ground: layout.ground,
      markers: coach === MERU_COACH_A
        ? [{ id: 'gangway', at: layout.gangway }, { id: 'platform', at: layout.entry }]
        : [{ id: 'gangway', at: layout.gangway }]
    };
  }, [coach, getFrame]);

  function persist(next: RailInteriorPosition) {
    const current = loadJourney(seed, scope);
    if (current.railJourney?.runId !== run.runId || current.railJourney.checkpoint !== 0 ||
      !railProgress(current, DAY_MS) || !saveJourney(seed, { ...current, railInterior: next }, scope)) {
      setTrouble('The carriage position could not be saved.');
      return false;
    }
    setTrouble('');
    persisted.current = next;
    return true;
  }

  function walked({ at, settled, marker }: GameToUi['rail-platform-state']) {
    setMarker(marker);
    if (!settled) return;
    const next = { runId: run.runId, coachId: coach, at };
    position.current = next;
    if (persisted.current?.coachId !== coach || !atStationCell(persisted.current.at, at)) persist(next);
  }

  function cross() {
    const next = atMarker === 'gangway' && crossCoachGangway(position.current);
    if (!next || !persist(next)) return;
    preview.persist();
    position.current = next;
    setMarker(undefined);
    setEntry(next);
  }

  function leave() {
    if (canReturn && atMarker === 'platform' && canLeaveCoach(position.current) && persist(position.current)) onReturn();
  }

  function switchView() {
    setEntry(position.current);
    setMarker(undefined);
    setOutside(!outside);
  }

  const clock = Math.floor(frame.minute);
  return <div className="rail-coach-review">
    <h2>{outside ? stationNames[frame.station] : title[coach]}</h2>
    {outside ? <RailExterior frameAt={getFrame} /> : <>
      <RailWalkingGame key={coach} space={space} entry={entry.at} label={`${title[coach]} interior`}
        members={members} onWalk={walked} />
      <p id="rail-coach-controls">Click or tap the floor to walk. Use arrow keys or WASD when the map has focus.</p>
      <div className="rail-coach-actions">
        <button type="button" className="offer" disabled={atMarker !== 'gangway'} onClick={cross}>Enter {title[other]}</button>
        {coach === MERU_COACH_A && <button type="button" className="offer"
          disabled={!canReturn || atMarker !== 'platform'} onClick={leave}>Return to boarding platform</button>}
      </div>
      <details>
        <summary>Coach assignments</summary>
        <ul>{members.map(({ id, name }) => {
          const assigned = run.manifest.find(passenger => passenger.id === id)?.coachId;
          return assigned === MERU_COACH_A || assigned === MERU_COACH_B
            ? <li key={id}>{name} · {title[assigned]}</li> : null;
        })}</ul>
      </details>
    </>}
    <details className="rail-animation-controls">
      <summary>Railway animation preview</summary>
      <p data-rail-phase={frame.phase} data-route={frame.route.toFixed(5)} data-rail-direction={frame.direction}>
        {frame.phase} · Day {Math.floor(clock / 1440) + 1} · {railTime(clock % 1440)}
      </p>
      <div className="rail-coach-actions">
        {!frame.reduced && <button type="button" className="offer" onClick={preview.toggle}>
          {preview.playing ? 'Pause preview' : frame.phase === 'Arrived' ? 'Replay preview' : 'Play preview'}
        </button>}
        <button type="button" className="offer" onClick={switchView}>{outside ? 'Coach view' : 'Platform view'}</button>
        <label>Jump to <select value="" onChange={event => preview.seek(Number(event.target.value))}>
          <option value="" disabled>Choose a moment</option>
          {railPreviewJumps(timeline).map(jump => <option key={jump.label} value={jump.elapsed}>{jump.label}</option>)}
        </select></label>
      </div>
      {frame.reduced && <p>Reduced motion is on. Choose a still preview above.</p>}
    </details>
    {trouble && <p role="status">{trouble}</p>}
  </div>;
}
