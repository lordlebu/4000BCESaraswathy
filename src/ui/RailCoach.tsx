import { useEffect, useMemo, useRef, useState } from 'react';
import { MERU_COACH_A, MERU_COACH_B, type RailInteriorPosition, type RailJourney } from '../content/railJourneyState';
import { passengerArt } from '../content/railPassengers';
import { RailWalkingGame } from '../game/RailPlatformGame';
import type { GameToUi } from '../game/EventBus';
import type { RailWalkingSpace, StationMember } from '../game/scenes/RailPlatformScene';
import { EXTERIOR_HEIGHT, EXTERIOR_WIDTH, startRailExterior } from '../game/railExteriorView';
import { attachRailWindowView } from '../game/railWindowView';
import { coachLayout, canLeaveCoach, COACH_HEIGHT, COACH_WIDTH, COACH_ZOOM,
  crossCoachGangway, restoreCoachPosition, passengerExitPath } from '../world/railCoachLayout';
import { atStationCell } from '../world/railStationLayout';
import { type RailPreviewFrame } from '../world/railPreview';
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

export function RailExterior({ frameAt }: { frameAt: () => RailPreviewFrame }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => startRailExterior(canvas.current!, frameAt), [frameAt]);
  return <canvas ref={canvas} className="rail-exterior-animation" width={EXTERIOR_WIDTH} height={EXTERIOR_HEIGHT}
    aria-label="Animated train exterior" role="img" />;
}

export interface PassengerTurnover {
  action: 'stepped off' | 'boarded';
  passengers: RailJourney['manifest'];
  start: number;
}

export function RailCoach({ run, saved, members, canReturn, stationNames, onReturn, persistPosition, getFrame,
  outside, children, doorLabel, onboard, turnover }: {
  run: RailJourney; saved?: RailInteriorPosition; members: readonly StationMember[];
  canReturn: boolean; stationNames: Readonly<Record<string, string>>; onReturn: () => void;
  persistPosition: (next: RailInteriorPosition) => boolean; getFrame: () => RailPreviewFrame;
  onboard?: RailJourney['manifest']; turnover?: PassengerTurnover;
  outside: boolean; children?: React.ReactNode; doorLabel: string;
}) {
  const [entry, setEntry] = useState(() => restoreCoachPosition(run.runId, saved));
  const [arrivalSequence] = useState(turnover); // Only the freshly committed checkpoint animates.
  const [atMarker, setMarker] = useState<string>();
  const [trouble, setTrouble] = useState('');
  const position = useRef(entry);
  const persisted = useRef(saved);
  const latestFrame = useRef(getFrame);
  latestFrame.current = getFrame;
  const coach = entry.coachId;
  const other = coach === MERU_COACH_A ? MERU_COACH_B : MERU_COACH_A;
  const space = useMemo<RailWalkingSpace>(() => {
    const layout = coachLayout(coach);
    const seated = (onboard ?? []).flatMap(passenger => {
      const art = passengerArt(passenger.id);
      const at = passenger.place === undefined ? undefined : layout.places[passenger.place];
      return passenger.coachId === coach && at && art ? [{ id: passenger.id, at, art }] : [];
    });
    return {
      turnover: arrivalSequence?.passengers.flatMap((p, index) => {
        const art = passengerArt(p.id);
        if (!art || p.place === undefined) return [];
        const path = passengerExitPath(layout, coach, p.coachId, p.place);
        return path.length > 1 ? [{ id: p.id, art, start: arrivalSequence.start + index * 100,
          path: arrivalSequence.action === 'boarded' ? path.reverse() : path }] : [];
      }),
      passengerClearance: [layout.entry, layout.fromGangway, layout.gangway],
      seated, width: COACH_WIDTH, height: COACH_HEIGHT, zoom: COACH_ZOOM, art: art[coach], props: layout.props,
      windowView: { url: landscapes, attach: scene => attachRailWindowView(scene, coach, () => latestFrame.current()) },
      ground: layout.ground,
      markers: coach === MERU_COACH_A
        ? [{ id: 'gangway', at: layout.gangway }, { id: 'platform', at: layout.entry }]
        : [{ id: 'gangway', at: layout.gangway }]
    };
  }, [coach, onboard, arrivalSequence]);

  function persist(next: RailInteriorPosition) {
    if (!persistPosition(next)) {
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

  useEffect(() => {
    setEntry(position.current);
    setMarker(undefined);
  }, [outside]);

  return <div className="rail-coach-review">
    <h2>{outside ? stationNames[getFrame().station] : title[coach]}</h2>
    {outside ? <RailExterior frameAt={getFrame} /> : <>
      <RailWalkingGame key={coach} space={space} entry={entry.at} label={`${title[coach]} interior`}
        members={members} onWalk={walked} />
      <p id="rail-coach-controls">Click or tap the floor to walk. Use arrow keys or WASD when the map has focus.</p>
      <div className="rail-coach-actions">
        <button type="button" className="offer" disabled={atMarker !== 'gangway'} onClick={cross}>Enter {title[other]}</button>
        {coach === MERU_COACH_A && <button type="button" className="offer"
          disabled={!canReturn || atMarker !== 'platform'} onClick={leave}>{doorLabel}</button>}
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
    {children}
    {trouble && <p role="status">{trouble}</p>}
  </div>;
}
