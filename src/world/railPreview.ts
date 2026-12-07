import type { RailDirection } from '../content/railJourneyState';

const MINUTE_MS = 2_000 / 60; // 24 timetable hours play in 48 seconds here.
const END_MOTION_MS = 2_500;
const STATION_REVEAL_MS = 3_000;

interface PreviewEvent {
  event: 'arrival' | 'departure';
  station: { id: string };
  offset: number;
}

interface PreviewLeg {
  start: number;
  end: number;
  from: number;
  to: number;
}

export interface RailPreviewTimeline {
  firstMinute: number;
  duration: number;
  stations: readonly string[];
  direction: 1 | -1;
  legs: readonly PreviewLeg[];
}

export interface RailPreviewFrame {
  minute: number;
  route: number;
  /** Additional window travel while the player stays aboard a public service. */
  windowOffset?: number;
  direction: 1 | -1;
  phase: 'Parked' | 'Departing' | 'Travelling' | 'Approaching' | 'Station stop' | 'Arrived';
  station: string;
  /** Consist offset in units of offscreen distance from the marked door. */
  platformOffset: number;
  reduced: boolean;
}

export function railPreviewTimeline(
  events: readonly PreviewEvent[], stations: readonly string[], direction: RailDirection, origin: string
): RailPreviewTimeline | undefined {
  const index = events.findIndex(({ event, station }) => event === 'departure' && station.id === origin);
  if (index < 0) return;
  const remaining = events.slice(index);
  const first = remaining[0]!.offset;
  const legs = remaining.flatMap((event, i) => {
    const arrival = remaining[i + 1];
    if (event.event !== 'departure' || arrival?.event !== 'arrival') return [];
    return [{ start: (event.offset - first) * MINUTE_MS, end: (arrival.offset - first) * MINUTE_MS,
      from: stations.indexOf(event.station.id), to: stations.indexOf(arrival.station.id) }];
  });
  if (!legs.length || legs.some(leg => leg.from < 0 || leg.to < 0 || leg.end <= leg.start)) return;
  return { firstMinute: 360 + first, duration: (remaining.at(-1)!.offset - first) * MINUTE_MS,
    stations, direction: direction === 'outbound' ? 1 : -1, legs };
}

function easedDistance(time: number, duration: number) {
  const ramp = Math.min(END_MOTION_MS, duration / 2);
  const total = duration - ramp;
  if (time < ramp) return time * time / (2 * ramp * total);
  if (time > duration - ramp) return 1 - (duration - time) ** 2 / (2 * ramp * total);
  return (time - ramp / 2) / total;
}

const smooth = (x: number) => x * x * (3 - 2 * x);

export function railPreviewFrame(timeline: RailPreviewTimeline, elapsed: number, reduced = false): RailPreviewFrame {
  const at = Math.max(0, Math.min(timeline.duration, elapsed));
  const base = { minute: timeline.firstMinute + at / MINUTE_MS, direction: timeline.direction, reduced };
  for (const [i, leg] of timeline.legs.entries()) {
    if (at <= leg.start) {
      return { ...base, route: leg.from, phase: i === 0 ? 'Parked' : 'Station stop',
        station: timeline.stations[leg.from]!, platformOffset: 0 };
    }
    if (at < leg.end) {
      const time = at - leg.start;
      const duration = leg.end - leg.start;
      const route = leg.from + (leg.to - leg.from) * easedDistance(time, duration);
      const reveal = Math.min(STATION_REVEAL_MS, duration / 2);
      if (time <= reveal) {
        return { ...base, route, phase: 'Departing', station: timeline.stations[leg.from]!,
          platformOffset: timeline.direction * smooth(time / reveal) };
      }
      if (time >= duration - reveal) {
        return { ...base, route, phase: 'Approaching', station: timeline.stations[leg.to]!,
          platformOffset: -timeline.direction * smooth((duration - time) / reveal) };
      }
      return { ...base, route, phase: 'Travelling', station: timeline.stations[leg.from]!,
        platformOffset: timeline.direction };
    }
  }
  const station = timeline.legs.at(-1)!.to;
  return { ...base, route: station, phase: 'Arrived', station: timeline.stations[station]!, platformOffset: 0 };
}

export function railPreviewJumps(timeline: RailPreviewTimeline) {
  const finalMinute = timeline.firstMinute + timeline.duration / MINUTE_MS;
  const lighting = [['Daylight', 14 * 60], ['Dusk', 19 * 60], ['Night', 23 * 60], ['Dawn', 24 * 60 + 330]] as const;
  return [
    { label: 'Departure', elapsed: 0 },
    ...lighting.filter(([, at]) => at > timeline.firstMinute && at < finalMinute)
      .map(([label, at]) => ({ label, elapsed: (at - timeline.firstMinute) * MINUTE_MS })),
    { label: 'Arrival', elapsed: timeline.duration }
  ];
}

export function readRailPreviewElapsed(raw: string | null, runId: string, duration: number): number {
  try {
    const saved = raw && JSON.parse(raw);
    if (saved?.runId === runId && Number.isSafeInteger(saved.elapsed) && saved.elapsed >= 0 && saved.elapsed <= duration) {
      return saved.elapsed;
    }
  } catch {
    // A preview checkpoint cannot invalidate the boarded journey.
  }
  return 0;
}
