// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { enterMap, readEncounters, type EncounterState } from '../src/content/encounterState';
import { fieldMaps } from '../src/content/places';
import { EventBus, type GameToUi, type UiToGame } from '../src/game/EventBus';
import { useCrossing } from '../src/ui/useCrossing';
import { useHappenings, type Latest } from '../src/ui/useHappenings';
import { useRoadTalk } from '../src/ui/useRoadTalk';
import type { World } from '../src/world/types';

const home = 'field_map_lothal';
const twins = 'field_map_twins';
const plateau = 'field_map_narmada';
const at = { x: 2, y: 3 };
const seed = 'regional';
const world = { seed } as World;
const ref = <T,>(current: T) => ({ current });
const accept = (message: UiToGame['travel-to']) => { if (!message.regional) message.onDeparture(); };
afterEach(() => { EventBus.offEvent('travel-to', accept); cleanup(); vi.useRealTimers(); });

it('parks pending sightings across a rail or field landing and restores them once after reload', () => {
  const origin = enterMap(undefined, twins, at);
  origin.pending.push({ kind: 'beedu', id: 'twins:regional:1' });
  const second = enterMap(origin, home, at);
  second.pending.push({ kind: 'place', id: 'poi_harappa_court', at, returning: false });
  const loaded = readEncounters(JSON.parse(JSON.stringify(second)))!;
  expect(loaded.pending).toEqual([]);
  const back = enterMap(enterMap(loaded, plateau, at), twins, at);
  expect(back.pending).toEqual(origin.pending);
  expect(enterMap(back, twins, at)).toBe(back);
  expect(back.away).toBeUndefined();
});

it.each(fieldMaps.flatMap(map => map.neighbours.map(to => [map.id, to])))(
  'holds a skipped first crossing from %s to %s until its destination is ready', (from, to) => {
    const encounters = ref<EncounterState | undefined>(enterMap(undefined, from, at));
    const happens = ref(vi.fn(() => false));
    const journeyFlags = ref(['already-earned']);
    const crossing = ref(false);
    const latest = ref({ at, fieldMapId: from } as Latest);
    const { result, rerender } = renderHook(({ map, ready }) => useCrossing({
      seed, fieldMapId: map, ready, encounters, latest, happens, journeyFlags, crossing,
      discovered: ref([]), dispatch: vi.fn(), setFieldMapId: vi.fn()
    }), { initialProps: { map: from, ready: true } });
    // A rejected departure leaves the map, flags and queue alone.
    act(() => result.current.travel(to));
    expect(result.current.journey).toBeNull();
    expect(encounters.current?.road).toBeUndefined();
    expect(crossing.current).toBe(false);
    EventBus.onEvent('travel-to', accept);
    act(() => result.current.travel(to));
    expect(result.current.journey?.first).toBe(true);
    expect(result.current.canSpeak).toBe(false);
    rerender({ map: to, ready: false });
    act(() => result.current.stepDown());
    expect(result.current.canSpeak).toBe(false);
    expect(happens.current).not.toHaveBeenCalled();
    expect(journeyFlags.current).toEqual(['already-earned']);
    const landing = { x: 7, y: 9 };
    encounters.current = readEncounters(JSON.parse(JSON.stringify(enterMap(encounters.current, to, landing))));
    latest.current = { at: landing, fieldMapId: to } as Latest;
    rerender({ map: to, ready: true });
    expect(happens.current).toHaveBeenCalledExactlyOnceWith('journey', landing, null, expect.any(String), { cameFrom: from });
    expect(encounters.current?.road).toBeUndefined();
    expect(journeyFlags.current[0]).toBe('already-earned');
    act(() => result.current.travel(from));
    expect(result.current.journey?.first).toBe(false);
    expect(result.current.canSpeak).toBe(false);
    encounters.current = enterMap(encounters.current, from, at);
    rerender({ map: from, ready: true });
    act(() => result.current.stepDown());
    expect(happens.current).toHaveBeenCalledTimes(1);
    expect(result.current.canSpeak).toBe(true);
  });

it('defers a called speaker, keeping the request until the card can actually open', () => {
  const dispatch = vi.fn();
  const speakFirst = ref(vi.fn());
  const nearbyTravellers = [{ id: 'npc_thrali', npcId: 'npc_thrali', beside: true, steps: 1 }];
  const { result, rerender } = renderHook((blocked: boolean) => useRoadTalk({
    fieldMapId: home, world, arrival: { at, day: 0 }, fieldPlaced: ref([]), skyPhase: null,
    nearbyTravellers, cardOpen: blocked, cardOpenRef: ref(false), metStrangers: ref([]), seenEvents: ref([]),
    happens: ref(null), dispatch, talkFor: vi.fn(), bumpedNamed: () => [], speakFirst, talkToEnkidu: vi.fn()
  }), { initialProps: true });
  act(() => result.current.callTo.current('npc_thrali'));
  expect(dispatch).not.toHaveBeenCalled();
  rerender(false);
  expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: 'talk-to', npcId: 'npc_thrali' });
  rerender(false);
  expect(dispatch).toHaveBeenCalledTimes(1);
});

it('rejects a late tile and waits through travel, a pending road and an open card before an approach', () => {
  vi.useFakeTimers();
  const encounters = ref(enterMap(undefined, plateau, at));
  const seenEvents = ref(['old-event']);
  const crossing = ref(true);
  const cardOpenRef = ref(false);
  const dispatch = vi.fn();
  const fieldMapId = plateau;
  const visitor = vi.fn();
  EventBus.onEvent('approach', visitor);
  const props = {
    scene: ref({ world, fieldMapId, seed }), latest: ref({ fieldMapId, world, at } as Latest),
    encounters, seenEvents, crossing, cardOpenRef, dispatch, examining: false, blocked: ref(false),
    journeyFlags: ref([]), fieldPlaced: ref([{ poiId: 'poi_cloud_stair', at }]),
    pageOpenRef: ref(false), fieldSession: {}, setCardOpen: vi.fn()
  } as unknown as Parameters<typeof useHappenings>[0];
  renderHook(() => useHappenings(props));
  const tick = () => act(() => { vi.advanceTimersByTime(240); });
  act(() => {
    EventBus.emitEvent('tile-entered', { fieldMapId: twins, world: { seed }, at } as GameToUi['tile-entered']);
    EventBus.emitEvent('beedu-sighted', { world, flightId: 'regional:1' });
    EventBus.emitEvent('poi-reached', { world, fieldMapId, poiId: 'poi_cloud_stair' });
  });
  tick();
  expect(encounters.current.map).toBe(plateau);
  expect(encounters.current.pending).toHaveLength(1);
  crossing.current = false;
  encounters.current.road = { from: home, to: plateau };
  tick();
  delete encounters.current.road;
  cardOpenRef.current = true;
  tick();
  expect(dispatch).not.toHaveBeenCalled();
  expect(seenEvents.current).toEqual(['old-event']);
  cardOpenRef.current = false;
  tick();
  expect(visitor).toHaveBeenCalledTimes(1);
  EventBus.offEvent('approach', visitor);
  expect(readEncounters(JSON.parse(JSON.stringify(encounters.current)))?.pending[0]?.kind).toBe('place');
  const npcId = 'npc_asura_princess';
  act(() => { EventBus.emitEvent('approached', { world: { seed } as World, npcId }); });
  tick();
  expect(dispatch).not.toHaveBeenCalled();
  act(() => {
    EventBus.emitEvent('approached', { world, npcId });
    EventBus.emitEvent('approached', { world, npcId });
  });
  tick();
  expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: 'talk-to', npcId: 'npc_asura_princess' });
  expect(seenEvents.current).toEqual(['old-event', 'approach:npc_asura_princess']);
  expect(encounters.current.pending).toHaveLength(0);
});

it('retains a first road when evaluation is unavailable and settles it once after a real empty roll', () => {
  const fieldMapId = plateau;
  const visit = enterMap(undefined, fieldMapId, at);
  const road = { from: home, to: fieldMapId };
  visit.road = road;
  const happeningNow = vi.fn(() => null);
  const props = {
    scene: ref({ world, fieldMapId, seed }), latest: ref({ fieldMapId, world, at, day: 1,
      progress: { words: [], recipes: [], rungs: {} }, diaryEvents: [] }),
    encounters: ref(visit), crossing: ref(false), cardOpenRef: ref(false), pageOpenRef: ref(true),
    seenEvents: ref([]), journeyFlags: ref(['earned']), metStrangers: ref([]), eventDays: ref({}),
    setCardOpen: vi.fn(), blocked: ref(false), dispatch: vi.fn(),
    fieldSession: { happeningNow, surroundingsAt: () => null }
  } as unknown as Parameters<typeof useHappenings>[0];
  const discovered = ref<string[]>([]);
  const setFieldMapId = vi.fn();
  const { result, rerender } = renderHook((ready: boolean) => {
    const { happens } = useHappenings(props);
    return useCrossing({ ...props, ready, fieldMapId, seed, discovered, setFieldMapId, happens });
  }, { initialProps: true });

  // A landmark notification can set the ref before React commits the page.
  expect(happeningNow).not.toHaveBeenCalled();
  expect(visit.road).toEqual(road);
  expect(props.journeyFlags.current).toEqual(['earned']);
  expect(result.current.canSpeak).toBe(false);
  rerender(false);
  props.pageOpenRef.current = false;
  rerender(true);
  expect(happeningNow).toHaveBeenCalledOnce();
  expect(visit.road).toBeUndefined();
  expect(props.journeyFlags.current).toEqual(['earned', expect.stringMatching(/^road:/)]);
  expect(result.current.canSpeak).toBe(true);
  rerender(false);
  rerender(true);
  expect(happeningNow).toHaveBeenCalledOnce();
});
