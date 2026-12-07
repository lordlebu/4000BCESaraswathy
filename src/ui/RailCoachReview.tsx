import { useMemo, useRef, useState } from 'react';
import { MERU_COACH_A, MERU_COACH_B, type RailInteriorPosition, type RailJourney } from '../content/railJourneyState';
import { railProgress } from '../content/railway';
import { RailWalkingGame } from '../game/RailPlatformGame';
import { DAY_MS } from '../game/dayNight';
import type { GameToUi } from '../game/EventBus';
import type { RailWalkingSpace, StationMember } from '../game/scenes/RailPlatformScene';
import { loadJourney, saveJourney } from '../save';
import { coachLayout, canLeaveCoach, COACH_HEIGHT, COACH_WIDTH, COACH_ZOOM,
  crossCoachGangway, restoreCoachPosition } from '../world/railCoachLayout';
import { atStationCell } from '../world/railStationLayout';
import aGround from '../../assets/railway/coach-a.webp?no-inline';
import aForeground from '../../assets/railway/coach-a-foreground.webp?no-inline';
import aFrames from '../../assets/railway/coach-a-window-frames.webp?no-inline';
import aPanes from '../../assets/railway/coach-a-window-mask.webp?no-inline';
import bGround from '../../assets/railway/coach-b.webp?no-inline';
import bForeground from '../../assets/railway/coach-b-foreground.webp?no-inline';
import bFrames from '../../assets/railway/coach-b-window-frames.webp?no-inline';
import bPanes from '../../assets/railway/coach-b-window-mask.webp?no-inline';
import './railCoach.css';

const art = {
  [MERU_COACH_A]: { ground: aGround, foreground: aForeground, windowFrames: aFrames, windowMask: aPanes },
  [MERU_COACH_B]: { ground: bGround, foreground: bForeground, windowFrames: bFrames, windowMask: bPanes }
};
const title = { [MERU_COACH_A]: 'Coach A', [MERU_COACH_B]: 'Coach B' };
const scope = 'rail-review';

export default function RailCoachReview({ seed, run, saved, members, canReturn, onReturn }: {
  seed: string;
  run: RailJourney;
  saved?: RailInteriorPosition;
  members: readonly StationMember[];
  canReturn: boolean;
  onReturn: () => void;
}) {
  const [entry, setEntry] = useState(() => restoreCoachPosition(run.runId, saved));
  const [atMarker, setMarker] = useState<string>();
  const [trouble, setTrouble] = useState('');
  const position = useRef(entry);
  const persisted = useRef(saved);
  const coach = entry.coachId;
  const other = coach === MERU_COACH_A ? MERU_COACH_B : MERU_COACH_A;
  const space = useMemo<RailWalkingSpace>(() => {
    const layout = coachLayout(coach);
    return {
      width: COACH_WIDTH, height: COACH_HEIGHT, zoom: COACH_ZOOM, art: art[coach], props: layout.props,
      ground: layout.ground,
      markers: coach === MERU_COACH_A
        ? [{ id: 'gangway', at: layout.gangway }, { id: 'platform', at: layout.entry }]
        : [{ id: 'gangway', at: layout.gangway }]
    };
  }, [coach]);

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
    position.current = next;
    setMarker(undefined);
    setEntry(next);
  }

  function leave() {
    if (canReturn && atMarker === 'platform' && canLeaveCoach(position.current) && persist(position.current)) onReturn();
  }

  return <div className="rail-coach-review">
    <h2>{title[coach]}</h2>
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
    {trouble && <p role="status">{trouble}</p>}
  </div>;
}
