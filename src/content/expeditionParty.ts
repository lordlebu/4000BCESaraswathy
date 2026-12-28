import { RANGE_GATES } from './archeryGround';

export const EXPEDITION_DUTIES = {
  leadership: 'Leadership', scouting: 'Scouting', archery: 'Archery', supplies: 'Supply handling'
} as const;
export type ExpeditionDuty = keyof typeof EXPEDITION_DUTIES;

export const EXPEDITION_WALKERS = ['varuna', 'mithra'] as const;
type ExpeditionWalker = typeof EXPEDITION_WALKERS[number];

const harappa = RANGE_GATES.harappa.map;
export const EXPEDITION_TRAINEES = [
  { id: `${harappa}:archery-trainee-1`, actorId: 'archery-trainee-1' },
  { id: `${harappa}:archery-trainee-2`, actorId: 'archery-trainee-2' }
] as const;
type RecruitId = typeof EXPEDITION_TRAINEES[number]['id'];
export type ExpeditionMemberId = ExpeditionWalker | RecruitId;

interface Recruit { id: RecruitId; duty: ExpeditionDuty }
export interface ExpeditionParty {
  duties: Readonly<Record<ExpeditionWalker, ExpeditionDuty>>;
  recruits: readonly Recruit[];
}

/** Only a formed party has members. The caller owns admission before formation. */
export function partySize(party: ExpeditionParty): number {
  return EXPEDITION_WALKERS.length + party.recruits.length;
}

export function partyMembers(party: ExpeditionParty) {
  return [...EXPEDITION_WALKERS.map(id => ({ id, duty: party.duties[id] })), ...party.recruits];
}

export function memberDuty(party: ExpeditionParty | undefined, id: string) {
  return id === 'varuna' || id === 'mithra' ? party?.duties[id] : party?.recruits.find(r => r.id === id)?.duty;
}

export type ExpeditionChange =
  | { type: 'form' }
  | { type: 'invite' | 'dismiss'; id: RecruitId }
  | { type: 'assign'; id: ExpeditionMemberId; duty: ExpeditionDuty };

const defaultDuties = { varuna: 'leadership', mithra: 'scouting' } as const;
const isDuty = (value: unknown): value is ExpeditionDuty =>
  typeof value === 'string' && Object.hasOwn(EXPEDITION_DUTIES, value);
const record = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;

export function readExpeditionParty(value: unknown): ExpeditionParty | undefined {
  const party = record(value);
  const duties = record(party?.duties);
  if (!party || !duties || !Array.isArray(party.recruits)) return;

  const recruits = new Map<RecruitId, Recruit>();
  for (const entry of party.recruits) {
    const recruit = record(entry);
    const trainee = EXPEDITION_TRAINEES.find(({ id }) => id === recruit?.id);
    if (trainee && isDuty(recruit?.duty) && !recruits.has(trainee.id)) {
      recruits.set(trainee.id, { id: trainee.id, duty: recruit.duty });
      if (recruits.size === EXPEDITION_TRAINEES.length) break;
    }
  }
  return {
    duties: {
      varuna: isDuty(duties.varuna) ? duties.varuna : defaultDuties.varuna,
      mithra: isDuty(duties.mithra) ? duties.mithra : defaultDuties.mithra
    },
    recruits: [...recruits.values()]
  };
}

export function changeExpeditionParty(party: ExpeditionParty | undefined, change: ExpeditionChange) {
  if (change.type === 'form') return party ?? { duties: defaultDuties, recruits: [] };
  if (!party) return;
  const existing = party.recruits.find(({ id }) => id === change.id);
  switch (change.type) {
    case 'invite':
      if (existing || party.recruits.length >= EXPEDITION_TRAINEES.length ||
          !EXPEDITION_TRAINEES.some(({ id }) => id === change.id)) return party;
      return { ...party, recruits: [...party.recruits, { id: change.id, duty: 'archery' as const }] };
    case 'dismiss':
      return existing ? { ...party, recruits: party.recruits.filter(recruit => recruit !== existing) } : party;
    case 'assign':
      if (change.id === 'varuna' || change.id === 'mithra') {
        return { ...party, duties: { ...party.duties, [change.id]: change.duty } };
      }
      return existing ? {
        ...party, recruits: party.recruits.map(recruit => recruit === existing ? { ...recruit, duty: change.duty } : recruit)
      } : party;
  }
}
