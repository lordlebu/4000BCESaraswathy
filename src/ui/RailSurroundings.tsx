import { useEffect, useRef } from 'react';
import { startRailSurroundings } from '../game/railExteriorScenery';
import type { RailPreviewFrame } from '../world/railPreview';

export function RailSurroundings({ frameAt, still }: { frameAt: () => RailPreviewFrame; still?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef(frameAt);
  frame.current = frameAt;
  useEffect(() => startRailSurroundings(canvas.current!, () => frame.current(), still !== undefined), [still]);
  return <canvas ref={canvas} className="rail-surroundings" height={190} aria-hidden="true" />;
}
