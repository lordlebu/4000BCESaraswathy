// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
vi.mock('../src/game/EventBus', () => ({ EventBus: { emitEvent: vi.fn() } }));
import { EventBus } from '../src/game/EventBus';
import { useGuidance } from '../src/ui/useGuidance';
import { buildFieldMap } from '../src/world/fieldMap';
import { fieldMap, fieldMaps } from '../src/content/places';
import { emptyProgress } from '../src/journey';
import { noNodes } from '../src/content/nodes';
import { COACH } from '../src/content/coach';
import { pointKey } from '../src/world/pathfind';
type Props = Parameters<typeof useGuidance>[0];
const built = buildFieldMap(fieldMaps.find(m => m.id === 'field_map_lothal')!, {});
function props(): Props {
  return {
    world: built.world, arrival: { at: built.world.start, day: 0 }, pinned: null, setPinned: vi.fn(),
    satchel: {}, bench: { kind: null, fieldMapId: 'field_map_lothal' }, nodes: noNodes(), homeTick: 0,
    journeyFlags: { current: [] }, discovered: { current: built.world.tiles.flat().map(pointKey) },
    fieldPlaced: { current: built.placed.map(p => ({ poiId: p.poi.id, at: p.at })) },
    latest: { current: {} } as Props['latest'], fieldMapId: 'field_map_lothal', hints: true,
    coach: COACH.find(s => s.id === 'knife')!, peopleOfMap: [], progress: emptyProgress(), road: null,
    navigation: { boat: false, afloat: false }, seenRevision: 0, reported: [], nearby: [], knows: () => true,
    onWorkshop: vi.fn(), onPlace: vi.fn(), onReveal: vi.fn()
  };
}
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const lastMark = () => vi.mocked(EventBus.emitEvent).mock.calls.filter(c => c[0] === 'source-mark').at(-1)?.[1];
it('keeps an explicit first-morning marker when Hints is turned off, then clears it when the need is met', () => {
  const initial = props();
  const { result, rerender } = renderHook(useGuidance, { initialProps: initial });
  expect(result.current.coachGuide?.action?.label).toBe('Show me');
  act(() => result.current.coachGuide!.action!.onDo());
  const marked = lastMark();
  expect(marked).toHaveProperty('at', expect.objectContaining({ x: expect.any(Number) }));
  rerender({ ...initial, hints: false });
  expect(result.current.coachGuide).toBeNull();
  expect(lastMark()).toEqual(marked);
  rerender({ ...initial, hints: false, satchel: { material_flint: 2 } });
  expect(lastMark()).toMatchObject({ at: null });
  rerender({ ...initial, hints: false });
  expect(lastMark()).toMatchObject({ at: null });
});
it('switches a selected marker off on map replacement and does not reveal unknown ground', () => {
  const initial = props();
  const { result, rerender } = renderHook(useGuidance, { initialProps: initial });
  act(() => result.current.coachGuide!.action!.onDo());
  rerender({ ...initial, world: { ...built.world }, discovered: { current: [] }, seenRevision: 1 });
  expect(lastMark()).toMatchObject({ at: null });
  expect(result.current.coachGuide?.action?.label).toBe('Open workshop');
});

it('keeps located foothill sites on the survey when the route closes and only marks known passable paths', () => {
  const map = fieldMap('field_map_meru_foothills')!;
  const { world, placed } = buildFieldMap(map, { seed: 'foot-survey' });
  const east = placed.find(p => p.poi.id === 'poi_meru_east_habitat')!;
  const initial: Props = {
    ...props(), world, fieldMapId: map.id, mapOpen: true, coach: null,
    arrival: { at: world.start, day: 0 }, fieldPlaced: { current: placed.map(p => ({ poiId: p.poi.id, at: p.at })) },
    discovered: { current: [pointKey(world.start)] }
  };
  const { result, rerender } = renderHook(useGuidance, { initialProps: initial });
  const step = () => result.current.goalRows.find(row => row.id === 'explore:' + east.poi.id);
  expect(result.current.trail?.places.map(p => p.poiId)).toEqual(['poi_meru_base_camp']);
  expect(step()).toBeUndefined();
  const seen = { ...initial, discovered: { current: world.tiles.flat().map(pointKey) }, seenRevision: 1 };
  rerender(seen);
  expect(step()?.line).toContain('Located');
  act(() => step()?.action?.onDo());
  expect(result.current.trail?.selected).toEqual(east.at);
  rerender({ ...seen, footPassable: tile => pointKey(tile) !== pointKey(east.at) });
  expect(result.current.trail?.places.some(p => p.poiId === east.poi.id)).toBe(true);
  expect(result.current.trail?.selected).toBeUndefined();
  expect(step()).toBeUndefined();
  rerender({ ...seen, journeyFlags: { current: ['meru:visited:' + east.poi.id] } });
  expect(step()?.line).toContain('Visited');
});

it('keeps a known coastal route after closing the survey without revealing unseen destinations', () => {
  const initial = { ...props(), mapOpen: true, coach: null };
  const { result, rerender } = renderHook(useGuidance, { initialProps: initial });
  const row = result.current.localRoutes.find(route => route.action);
  expect(row?.line).toContain('Located');
  act(() => row!.action!.onDo());
  const marked = lastMark();
  expect(marked).toMatchObject({ at: expect.any(Object) });
  rerender({ ...initial, mapOpen: false });
  expect(result.current.trail).toBeUndefined();
  expect(lastMark()).toEqual(marked);
  rerender({ ...initial, seenRevision: 1, discovered: { current: [] } });
  expect(result.current.localRoutes).toEqual([]);
  expect(lastMark()).toMatchObject({ at: null });
});
