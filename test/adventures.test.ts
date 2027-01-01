import { describe, expect, it } from 'vitest';
import { adventures, related, type AdventureFacts } from '../src/content/adventures';
import { emptyProgress } from '../src/journey';
import { MERU_MAP, MERU_BASE_CAMP } from '../src/content/meru';
import { SOMA_ACCEPTED } from '../src/content/somaExpedition';
import { SOMA_COLLECTED, SOMA_PERMISSION, SOMA_SPECIMEN, somaHabitatNotes } from '../src/content/somaFieldwork';
import { SOMA_FIELDWORK_RETURNED } from '../src/content/somaVigilState';
import { beatFlag, storylines } from '../src/content/storylines';
import { decodeJourney, SAVE_VERSION } from '../src/save';

const facts = (): AdventureFacts => ({
  flags: [SOMA_ACCEPTED], progress: emptyProgress(), map: MERU_MAP, here: MERU_BASE_CAMP,
  pack: {}, invited: false, regrouped: true,
  trip: { id: 'meru-soma', kind: 'regional', phase: 'arrived', issued: true, revision: 1, cargo: {} }
});
describe('adventure guidance', () => {
  it('distinguishes passenger arrival from qualified work and cannot change it by tracking', () => {
    const f = { ...facts(), trip: undefined };
    const { current } = adventures(f);
    expect(current?.phase).toBe('Base Camp');
    expect(adventures(f, { id: current!.id, paused: true }).current).toBeUndefined();
    expect(adventures(f, { id: 'unknown' }).current).toEqual(current);
    expect(f.trip).toBeUndefined();
  });
  it.each(Object.entries(somaHabitatNotes))('requires the actual observation at %s', (site, note) => {
    const f = facts();
    f.here = site;
    expect(adventures(f).current?.action).toBe('place');
    f.progress.rungs[note] = 0;
    expect(adventures(f).current?.target).not.toBe(site);
    for (const id of Object.values(somaHabitatNotes)) f.progress.rungs[id] = 0;
    expect(adventures(f).current?.phase).toBe('Permission');
    f.flags = [SOMA_PERMISSION];
    expect(adventures(f).current?.phase).toBe('Collection');
    f.flags = [SOMA_PERMISSION, SOMA_COLLECTED];
    expect(adventures(f).current?.phase).toBe('Specimen missing');
    f.pack = { [SOMA_SPECIMEN]: 1 };
    expect(adventures({ ...f, regrouped: false }).current?.phase).toBe('Return');
    expect(adventures(f).current?.phase).toBe('Return');
  });
  it('preserves the vigil and replaces uphill directions during retreat', () => {
    const f = { ...facts(), trip: undefined, invited: true, flags: [SOMA_FIELDWORK_RETURNED] };
    expect(adventures({ ...f, vigil: { stage: 'dawn', dawn: 0 } }).current?.phase).toBe('Vigil');
    expect(adventures(f).current?.phase).toBe('University invitation');
    const retreat = adventures({ ...f, commission: { log: ['wet', 'rush'], at: { x: 12, y: 45 } } });
    expect(retreat.current?.phase).toContain('Retreat');
    expect(retreat.current?.line).toContain('south');
    expect(retreat.lock).toBeTruthy();
  });
  it.each(storylines)('requires earned beats for $id and retires completed arcs', arc => {
    const f = { ...facts(), trip: undefined, map: arc.fieldMapId, flags: [] as string[] };
    expect(adventures(f).threads.some(t => t.id === arc.id)).toBe(false);
    f.flags.push(beatFlag(arc, arc.beats[0]!));
    const t = adventures(f, { id: arc.id }).current!;
    expect(t.id).toBe(arc.id);
    expect(related(t, { eventId: f.flags[0]! } as Parameters<typeof related>[1])).toBe(true);
    f.flags = arc.beats.map(b => beatFlag(arc, b));
    expect(adventures(f).threads.some(t => t.id === arc.id)).toBe(false);
  });
  it('retains tracking, retires material pins and accepts historical snapshots', () => {
    const read = (tracking?: unknown) => decodeJourney(JSON.stringify({ version: SAVE_VERSION,
      discovered: [], progress: emptyProgress(), collection: {}, satchel: {}, nodesByMap: {},
      travelled: 0, pinned: 'recipe_root_tea', tracking }));
    expect(read()?.tracking).toBeUndefined();
    expect(read({ id: 4 })?.tracking).toBeUndefined();
    const tracking = { id: 'meru-soma', paused: true };
    expect(read(tracking)).toMatchObject({ tracking })
    expect(read(tracking)?.pinned).toBeUndefined();
  });
});
