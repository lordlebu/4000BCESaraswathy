import { DAY_MS, phaseAt } from './dayNight';

const periods = [
  [0, 'Night'], [270, 'Before dawn'], [360, 'First light'], [480, 'Morning'],
  [660, 'High sun'], [840, 'Afternoon'], [1020, 'Evening'], [1140, 'Dusk'], [1260, 'Night']
] as const;

export function daylightName(minute: number) {
  const now = (((minute + 1e-8) % 1440) + 1440) % 1440;
  return periods.reduce<string>((name, [start, label]) => now >= start ? label : name, 'Night');
}

export function practiceOpen(minute: number) {
  const label = daylightName(minute);
  return label !== 'Night' && label !== 'Before dawn';
}

export const closure = 'The light has faded. The archery ground will reopen at first light.';

export function duration(minutes: number, startMinute?: number) {
  if (startMinute !== undefined && startMinute >= 1080 && minutes >= 300 &&
      startMinute + minutes >= 1440 && startMinute + minutes <= 1920) return 'overnight';
  if (minutes < 30) return 'a short while';
  if (minutes < 90) return 'about an hour';
  if (minutes < 300) return 'a few hours';
  if (minutes < 540) return 'several hours';
  if (minutes < 960) return 'half a day';
  if (minutes < 2160) return 'about a day';
  const days = Math.round(minutes / 1440);
  return (['', '', 'two', 'three', 'four', 'five', 'six', 'seven'][days] ?? days) + ' days';
}

// The leg changes at a travelled-day boundary. The stops within each leg
// change at routine hours, which need not align with that boundary.
export function nextVisit(travelled: number, origin: number, legs: number, hours: {out: number; in: number},
  present: (day: number, phase: number) => boolean) {
  const phase = phaseAt(travelled, origin);
  const day = Math.floor(travelled / DAY_MS);
  if (present(day, phase)) return 0;
  const candidates = new Set<number>();
  for (let i = 0; i <= legs + 1; i++) {
    candidates.add((day + i + 1) * DAY_MS - travelled);
    for (const boundary of [0, hours.out, hours.in]) candidates.add((i + boundary - phase) * DAY_MS);
  }
  for (const delta of [...candidates].sort((a, b) => a - b)) {
    if (delta <= 0) continue;
    const target = travelled + Math.ceil(delta) + 1;
    if (present(Math.floor(target / DAY_MS), phaseAt(target, origin))) return target - travelled;
  }
}
