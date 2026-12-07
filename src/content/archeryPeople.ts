import { HARAPPA_RANGE, type RangeLayout } from '../world/archeryLayout';
import type { ActorSpec } from '../world/archery';
import { tileHash } from '../world/rng';
import { twinWorldSeed } from '../world/twinGeneration';
import { dealNpcRoster, npcProfile, npcWardrobe } from './npcFactory';
import { givenNames } from './places';
import type { NpcAppearanceJournal } from './npcAppearance';

export function rangePeople(seed: string, layout: RangeLayout = HARAPPA_RANGE, journal?: NpcAppearanceJournal) {
  const { culture, wardrobe } = layout.roster;
  const names = [...givenNames[culture]!];
  // Preserve the named rosters already shipped in Harappa and Lothal. New ranges
  // draw names independently, even when they share the same culture and journey seed.
  const rangeSeed = layout.id === 'harappa' ? twinWorldSeed(seed) : layout.id === 'lothal' ? seed : `${seed}:${layout.map}`;
  const briefs = ['instructor', 'trainee-1', 'trainee-2'].map((role, slot) => {
    const id = `archery-${role}`;
    const pick = tileHash(rangeSeed, slot, 0, 'archery-names') % names.length;
    const [givenName] = names.splice(pick, 1);
    return {
      id, givenName: givenName!, occupation: slot ? 'archery trainee' : 'archery instructor',
      culture, bodies: npcWardrobe(culture, wardrobe)
    };
  });
  return dealNpcRoster(layout.map, seed, briefs, [], journal).map((identity, slot) => {
    const id = briefs[slot]!.id;
    const profile = npcProfile(layout.map, seed, { ...identity, id });
    const actor: ActorSpec = {
      id, name: profile.name, art: identity.art, portraitId: identity.look.portraitId,
      spawn: slot ? layout.spawns.trainees[slot - 1]! : layout.spawns.instructor,
      controllable: false, equipment: slot ? 'practice-bow' : null,
      ...(slot > 0 && { training: { target: layout.traineeTargets[slot - 1]!, delay: slot + 1 } }),
      competency: 1 + tileHash(rangeSeed, slot, 0, `archery-competency:${id}`) % 5
    };
    return { actor, look: identity.look, profile };
  });
}

export const trainingDrills = (layout: RangeLayout) => [
  { title: 'Individual archery', beats: ['Select a target, prepare a shot, then release when your bow is ready. Recover before you draw again.'] },
  { title: 'Companion practice', beats: ['Select another archer and choose Practise. They take their own time between shots and stop when their quiver is empty.'] },
  { title: 'Group volley', beats: ['Select the group and assign a target. Ready bow prepares everyone. Fire gives them permission to release.', 'If someone reports a blocked shot, the ready archers can still release together.'] },
  { title: 'Crouching and cover', beats: [`Stand beside the ${layout.coverLabel} and compare aiming while upright and crouched. A crouch is slower and lowers the arrow.`] },
  { title: 'Repositioning', beats: ['Use Move here to give someone a clear position. Archers can also look for room when a practice shot is blocked.'] },
  { title: 'Ceasefire', beats: ['Give Ready bow, then use Global ceasefire before a release. The archers lower their bows even while you have no one selected.'] },
  { title: 'Regroup and withdraw', beats: [`Use Regroup to gather around you once, or Follow to keep the group nearby. Withdraw sends the selected archers to the ${layout.stations.find(station => station.id === 'entrance')!.name.toLowerCase()}.`] }
] as const;
