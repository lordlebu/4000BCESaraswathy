import { useEffect, useRef } from 'react';
import { startRailSurroundings } from '../game/railExteriorScenery';
import type { RailPreviewFrame } from '../world/railPreview';

export function RailSurroundings({ frameAt, coachOffset = 0 }: { frameAt: () => RailPreviewFrame; coachOffset?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef(frameAt);
  frame.current = frameAt;
  useEffect(() => startRailSurroundings(canvas.current!, () => frame.current(), coachOffset), [coachOffset]);
  return <canvas ref={canvas} className="rail-surroundings" height={190} aria-hidden="true" />;
}
