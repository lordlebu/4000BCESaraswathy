import { overnightAllowed } from '../content/meru';
import {CAVE_POI,CAVE_REST_LABEL} from '../content/twinStories';
import { useCallback, useState, type MutableRefObject } from 'react';
import { EventBus } from '../game/EventBus';
import { tileHash } from '../world/rng';
import type { BiomeId, Point } from '../world/types';
import type { ActivityModalProps } from './ActivityModal';
import { SHELTER_LABEL } from './shelterLabels';
import type { DayPage } from '../content/daybook';

/** What the night's card asks of the day: its page, and that it is over. */
export interface Daybook {
  page: () => DayPage;
  nightOver: () => void;
}
export interface Underfoot {
  placeId?: string|null;
  at: Point;
  biome: BiomeId;
  seed: string;
}

export function useActivity({ underfoot, fieldMapId, day, daybook }: {
  underfoot: Underfoot | null;
  fieldMapId: string;
  day: number;
  daybook?: MutableRefObject<Daybook | null>;
}) {
  const [activity, setActivity] = useState<string | null>(null);
  const [nightPage, setNightPage] = useState<DayPage | null>(null);
  const startRest = useCallback((shelter: string) => {
    if (underfoot && overnightAllowed(fieldMapId, underfoot.placeId)) setActivity(shelter);
  }, [underfoot, fieldMapId]);
  const card: ActivityModalProps | null = !activity || !underfoot ? null : {
    open: true, gesture: 'rest', promised: [],
    preparation: { wants: null, equipped: false, favourable: true },
    toolName: null, creatureId: null, creatureName: null,
    variant: activity, ground: underfoot.biome, placeId: underfoot.placeId,
    pick: tileHash(underfoot.seed, underfoot.at.x, underfoot.at.y, `take:${day}`),
    subject: underfoot.placeId === CAVE_POI ? CAVE_REST_LABEL : SHELTER_LABEL[activity] ?? 'Stop for the night',
    dayPage: nightPage,
    onFinish: () => setNightPage(daybook?.current?.page() ?? null),
    onClose: () => {
      setActivity(null);
      setNightPage(null);
      EventBus.emitEvent('camp', {});
      daybook?.current?.nightOver();
    }
  };
  return { activity, card, startRest };
}
