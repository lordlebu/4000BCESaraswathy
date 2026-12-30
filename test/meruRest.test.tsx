// @vitest-environment jsdom
import { sceneKey } from '../src/ui/scenes';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ASCENT_MAP } from '../src/content/meru';
import { noNodes } from '../src/content/nodes';
import { emptyProgress } from '../src/journey';
import { EventBus } from '../src/game/EventBus';
import { useActivity } from '../src/ui/useActivity';

vi.mock('../src/game/EventBus', () => ({ EventBus: { emitEvent: vi.fn() } }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('opens the alpine rest card in place, without allowing gathering or carrying rest into another site', () => {
  const { result, rerender } = renderHook((placeId: string) => useActivity({
    underfoot: { seed: 'meru-acceptance', at: { x: 12, y: 45 }, biome: 'hills', placeId },
    day: 1, fatigued: true, nodes: noNodes(), setNodes: vi.fn(), satchel: {}, setSatchel: vi.fn(),
    progress: emptyProgress(), setProgress: vi.fn(), bench: { kind: null, fieldMapId: ASCENT_MAP },
    currentCreature: null, moment: null, setMemory: vi.fn(), setLastMade: vi.fn(), happens: { current: null }
  }), { initialProps: 'poi_meru_alpine' });
  act(() => result.current.pickUp());
  expect(result.current.activity).toBeNull();
  act(() => result.current.startRest('bedroll'));
  expect(result.current.card?.placeId).toBe('poi_meru_alpine');
  act(() => result.current.card!.onClose());
  expect(EventBus.emitEvent).toHaveBeenCalledWith('camp', {});
  rerender('poi_meru_terrace');
  act(() => result.current.startRest('bedroll'));
  expect(result.current.activity).toBeNull();
  expect(result.current.card).toBeNull();
});

it('matches the rest illustration to the shelter and hour', () => {
  expect(sceneKey('rest', 'camp', 'midnight', 'snow', 'poi_meru_high_cave')).toBe('rest-windward-cave-midnight');
  expect(sceneKey('rest', 'camp', 'dawn', 'hills', 'poi_meru_alpine')).toBe('rest-bedroll-high-dawn');
  expect(sceneKey('rest', 'camp', 'midnight', 'plains', 'poi_meru_base_camp')).toBe('rest-tent');
});
