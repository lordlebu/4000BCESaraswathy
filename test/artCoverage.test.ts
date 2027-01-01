import { describe, expect, it } from 'vitest';
import { events } from '../src/content/events';
import { MERU_MAP } from '../src/content/meru';
import { fieldMaps } from '../src/content/places';
import { artNames, artTakes } from '../src/ui/art';
import { campRules, eventArtBinding, eventArtCandidates } from '../src/ui/eventArt';
import { gatheringRules, nightRules } from '../src/ui/scenes';
import {
  bindingCandidates, contextualBinding, contextualRuleErrors, dedicated, pending, ref, shared, textOnly, type VisualRule
} from '../src/ui/visualBinding';
import { artworkBacklog, artworkErrors, artworkReport } from '../tools/artwork-integrity';
import { artworkCoverage } from '../tools/diary-art-inventory';

describe('artwork coverage through production resolvers', () => {
  it('resolves all twelve approved Meru paintings', () => {
    for (const scene of ['entrance', 'crossing', 'shelter', 'ridge', 'cave', 'mist',
      'lake', 'marici', 'duel', 'greeting', 'custody', 'report']) {
      expect(artTakes('events', 'meru-' + scene), scene).toHaveLength(1);
    }
  });

  it('validates the public maps, the Meru review and every authored happening', () => {
    const requests = artworkCoverage();
    expect(artworkErrors(requests)).toEqual([]);
    const report = artworkReport(requests);
    for (const map of fieldMaps) expect(report.some(row => row.map === map.id), map.id).toBe(true);
    const meru = report.filter(row => row.map === MERU_MAP && !row.subject.includes(':outcome:'));
    expect(meru.filter(row => row.subject.startsWith('place:'))).toHaveLength(7);
    expect(meru.filter(row => row.subject.startsWith('discovery:'))).toHaveLength(4);
    expect(meru.filter(row => row.state !== 'text-only')).toEqual([expect.objectContaining({
      subject: 'place:poi_station_meru_foothills', state: 'dedicated',
      assignment: 'places/poi_station_meru_foothills-painted',
    })]);
    for (const event of events) expect(report.some(row => row.subject === `event:${event.id}`), event.id).toBe(true);
    expect(report.filter(row => row.state === 'pending').map(row => row.subject)).toEqual(Object.keys(artworkBacklog));
    expect(report.filter(row => row.subject.startsWith('discovery:')).length).toBeGreaterThan(0);
    expect(report.filter(row => row.subject.startsWith('sub-location:')).length).toBeGreaterThan(0);
    expect(report.filter(row => row.subject.startsWith('plate:') && row.asset).map(row => row.asset?.key).sort())
      .toEqual(artNames('plates'));
  });

  it('binds all eight global camp night happenings to the reviewed painting for their camp', () => {
    const stories = events.filter(e => e.occasion === 'night' && e.conditions.camps.length > 0 && !e.conditions.fieldMaps.length);
    expect(stories).toHaveLength(8);
    const expected = {
      adventurers: 'woven-camp-meal-adventurers',
      drovers: 'woven-camp-meal-drovers',
      dacoits: 'woven-camp-meal-dacoits',
      pilgrims: 'woven-camp-meal-pilgrims'
    };
    for (const event of stories) {
      const key = expected[event.conditions.camps[0] as keyof typeof expected];
      expect(eventArtBinding(event), event.id).toMatchObject({ state: 'shared', art: { key } });
      expect(eventArtCandidates(event).map(art => art.key)).toEqual([key]);
    }
    const dacoitStories = stories.filter(event => event.conditions.camps.includes('dacoits'));
    expect(dacoitStories).toHaveLength(2);
    expect(dacoitStories.map(event => eventArtCandidates(event)[0]?.url))
      .toEqual(Array(2).fill(eventArtCandidates(dacoitStories[0]!)[0]?.url));
    const wrongCamp = { ...dacoitStories[0]!, conditions: { ...dacoitStories[0]!.conditions, camps: ['drovers'] } };
    expect(eventArtBinding(wrongCamp)).toBeUndefined();
  });

  it('keeps contextual precedence unambiguous and independent of rule order', () => {
    for (const rules of [gatheringRules, nightRules, campRules]) {
      expect(contextualRuleErrors(rules)).toEqual([]);
      expect(artworkErrors(rules.map(({ when, binding }) => ({
        subject: JSON.stringify(when), assignment: binding
      })), {})).toEqual([]);
    }
    const base = dedicated(ref('scenes', 'fish'));
    const variant = shared(ref('scenes', 'work-river'));
    const rules: VisualRule[] = [{ when: { action: 'fish' }, binding: base }, { when: { action: 'fish', ground: 'river' }, binding: variant }];
    const context = { action: 'fish', ground: 'river' };
    expect(contextualBinding(context, rules)).toBe(variant);
    expect(contextualBinding(context, [...rules].reverse())).toBe(variant);
    expect(contextualRuleErrors([...rules, rules[0]!])).toHaveLength(1);
    const ambiguous = [rules[0]!, { when: { ground: 'river' }, binding: variant }];
    expect(contextualRuleErrors(ambiguous)).toHaveLength(1);
    expect(contextualBinding(context, ambiguous)).toBeUndefined();
  });

  it('reports bad references, incompatible assignments, missing declarations, and unapproved gaps', () => {
    const fish = ref('scenes', 'fish');
    const absent = ref('scenes', 'missing-primary');
    expect(artworkErrors([
      { subject: 'missing state', assignment: undefined },
      { subject: 'missing art', assignment: dedicated(absent, fish) },
      { subject: 'duplicate art', assignment: shared(fish, fish) },
      { subject: 'wrong subject', assignment: shared(fish), compatible: ({ key }) => key === 'work' },
      { subject: 'untold gap', assignment: pending('untold gap') },
      { subject: 'required', assignment: textOnly('Compact.'), required: true }
    ], {})).toEqual([
      'missing state: unresolved visual request',
      'missing art: unknown artwork scenes/missing-primary',
      'duplicate art: duplicate artwork scenes/fish',
      'wrong subject: incompatible artwork scenes/fish',
      'untold gap: unapproved artwork gap untold gap',
      'required: requires an illustration or an approved gap'
    ]);
    expect(bindingCandidates(dedicated(absent, fish))).toEqual([]);
  });

  it('reports approvals that are unused or have been fulfilled', () => {
    const id = 'craft:process_twisting';
    const gap = artworkBacklog[id]!;
    expect(artworkErrors([], artworkBacklog)).toEqual([`${id}: stale backlog entry`]);
    expect(artworkErrors([{ subject: id, assignment: pending(id), required: true }], {
      [id]: { ...gap, completion: ref('scenes', 'fish') }
    })).toEqual([`${id}: stale backlog entry`]);
  });
});
