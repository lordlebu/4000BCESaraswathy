import { useCallback, useEffect, useRef, useState } from 'react';
import { journeyStorageKey } from '../storageKeys';
import { railPreviewFrame, readRailPreviewElapsed, type RailPreviewTimeline } from '../world/railPreview';

const CHECKPOINT_MS = 500;
const MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function railPreviewStorageKey(seed: string) {
  return `${journeyStorageKey(seed, 'rail-review')}:animation`;
}

export function useRailPreview(seed: string, runId: string, timeline: RailPreviewTimeline) {
  const key = railPreviewStorageKey(seed);
  const [elapsed, setElapsed] = useState(() => {
    try { return readRailPreviewElapsed(localStorage.getItem(key), runId, timeline.duration); }
    catch { return 0; }
  });
  const cursor = useRef(elapsed);
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(() => matchMedia(MOTION_QUERY).matches);
  const reducedMotion = useRef(reduced);

  const persist = useCallback(() => {
    try { localStorage.setItem(key, JSON.stringify({ runId, elapsed: Math.round(cursor.current) })); }
    catch { /* The preview remains playable when storage is unavailable. */ }
  }, [key, runId]);

  useEffect(() => {
    const preference = matchMedia(MOTION_QUERY);
    const changed = () => {
      reducedMotion.current = preference.matches;
      setReduced(preference.matches);
      if (preference.matches) {
        setPlaying(false);
        setElapsed(cursor.current);
        persist();
      }
    };
    preference.addEventListener('change', changed);
    window.addEventListener('pagehide', persist);
    return () => {
      window.removeEventListener('pagehide', persist);
      preference.removeEventListener('change', changed);
    };
  }, [persist]);

  useEffect(() => {
    if (!playing || reduced) return;
    let request: number;
    let last = performance.now();
    let checkpoint = last;
    function tick(now: number) {
      // Hidden or throttled review tabs resume their visual position, without catching up.
      cursor.current = Math.min(timeline.duration, cursor.current + Math.min(100, now - last));
      last = now;
      if (now - checkpoint >= CHECKPOINT_MS || cursor.current === timeline.duration) {
        persist();
        setElapsed(cursor.current);
        checkpoint = now;
      }
      if (cursor.current === timeline.duration) setPlaying(false);
      else request = requestAnimationFrame(tick);
    }
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [persist, playing, reduced, timeline.duration]);

  const getFrame = useCallback(() => railPreviewFrame(timeline, cursor.current, reducedMotion.current), [timeline]);
  function seek(next: number) {
    cursor.current = Math.round(next);
    setElapsed(cursor.current);
    setPlaying(false);
    persist();
  }
  function toggle() {
    if (playing) seek(cursor.current);
    else if (!reduced) {
      if (cursor.current >= timeline.duration) seek(0);
      setPlaying(true);
    }
  }
  return { frame: railPreviewFrame(timeline, elapsed, reduced), getFrame, playing, toggle, seek, persist };
}
