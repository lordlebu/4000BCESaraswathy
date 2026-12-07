import { useState } from 'react';
import type { RailInteriorPosition, RailJourney } from '../content/railJourneyState';
import { railProgress } from '../content/railway';
import { DAY_MS } from '../game/dayNight';
import type { StationMember } from '../game/scenes/RailPlatformScene';
import { loadJourney, saveJourney } from '../save';
import { railPreviewJumps, type RailPreviewTimeline } from '../world/railPreview';
import { RailCoach } from './RailCoach';
import { railTime } from './RailStation';
import { useRailPreview } from './useRailPreview';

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
  const [outside, setOutside] = useState(false);
  const preview = useRailPreview(seed, run.runId, timeline);
  const { frame, getFrame } = preview;
  const clock = Math.floor(frame.minute);
  function persistPosition(next: RailInteriorPosition) {
    const current = loadJourney(seed, 'rail-review');
    return current.railJourney?.runId === run.runId && current.railJourney.checkpoint === 0 &&
      !!railProgress(current, DAY_MS) && saveJourney(seed, { ...current, railInterior: next }, 'rail-review');
  }
  return <RailCoach {...{ run, saved, members, canReturn, stationNames, onReturn, persistPosition, getFrame, outside }}
    doorLabel="Return to boarding platform">
    <details className="rail-animation-controls">
      <summary>Railway animation preview</summary>
      <p data-rail-phase={frame.phase} data-route={frame.route.toFixed(5)} data-rail-direction={frame.direction}>
        {frame.phase} · Day {Math.floor(clock / 1440) + 1} · {railTime(clock % 1440)}
      </p>
      <div className="rail-coach-actions">
        {!frame.reduced && <button type="button" className="offer" onClick={preview.toggle}>
          {preview.playing ? 'Pause preview' : frame.phase === 'Arrived' ? 'Replay preview' : 'Play preview'}
        </button>}
        <button type="button" className="offer" onClick={() => setOutside(!outside)}>{outside ? 'Coach view' : 'Platform view'}</button>
        <label>Jump to <select value="" onChange={event => preview.seek(Number(event.target.value))}>
          <option value="" disabled>Choose a moment</option>
          {railPreviewJumps(timeline).map(jump => <option key={jump.label} value={jump.elapsed}>{jump.label}</option>)}
        </select></label>
      </div>
      {frame.reduced && <p>Reduced motion is on. Choose a still preview above.</p>}
    </details>
  </RailCoach>;
}
