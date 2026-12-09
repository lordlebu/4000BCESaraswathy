import data from '../../data/npc-dialogue.json';
import campLifeData from '../../data/camp-life.json';
import { TWIN_MAP } from '../world/twinGeneration';
import type { BiomeId } from '../world/types';
import { tileHash } from '../world/rng';
import type { CampActivity, CampSlot } from './campLife';
import type { CaravanStage } from './elamiteCaravan';
import type { CampKind } from './encampments';
import type { Standing } from './standing';
import type { StrangerCulture } from './travellers';

const LABELS = data.labels;
type Topic = keyof typeof LABELS;

export interface AmbientTopic {
  id: Topic;
  label: string;
  line: string;
  historyKey: string;
  day: number;
  followUps?: readonly AmbientTopic[];
  discloses?: string;
}

type Context = {
  allowedLines?: readonly string[];
  map?: string;
  occupation?: string;
  familiar?: boolean;
  holds?: readonly string[];
  completed?: readonly string[];
  sharedMeal?: boolean;
  traits?: readonly string[];
  attributes?: { observation: number; endurance: number; craft: number };
  flags?: readonly string[];
  seen?: readonly string[];
  sharedNight?: boolean;
  culture?: StrangerCulture | null;
} & (
  | { road: true; culture: StrangerCulture | null; biome: BiomeId; standing: Standing; warm: boolean }
  | { road: false; kind: CampKind; slot: CampSlot; activity?: CampActivity; stage?: CaravanStage; elamite?: boolean; cook?: boolean }
);

interface Conditions {
  map?: string;
  speaker?: string;
  culture?: string;
  biomes?: readonly string[];
  familiar?: boolean;
  warm?: boolean;
  knownStanding?: boolean;
  occupation?: string;
  kind?: string;
  slot?: string;
  activity?: string;
  stage?: CaravanStage;
  held?: string;
  completed?: string;
  missing?: string;
  heard?: string;
  trait?: string;
  sharedMeal?: boolean;
  sharedNight?: boolean;
  flag?: string;
  withoutFlag?: string;
  seen?: string;
  disclosed?: string;
  undisclosed?: string;
  skilled?: 'observation' | 'endurance' | 'craft';
}

interface Line {
  id: string;
  topic: Topic;
  scope: 'road' | 'camp' | 'cook' | 'elamite' | 'resident' | 'regional';
  text: string;
  label?: string;
  when?: Conditions;
  priority?: number;
  cooldown?: number;
  discloses?: string;
}

const LINES: readonly Line[] = [
  ...data.lines as Line[],
  ...Object.entries(campLifeData.kinds).flatMap(([kind, entry]) =>
    Object.entries(entry.says).map(([slot, text]): Line => ({
      id: `welcome-${kind}-${slot}`, topic: 'camp', scope: 'camp', text: `“${text}”`, when: { kind, slot }
    })))
];

function fits(
  when: Conditions, context: Context, speaker: string, dateOf: (id: string) => number | undefined
): boolean {
  return (!when.map || when.map === context.map) &&
    (!when.speaker || `${context.map}:${when.speaker}` === speaker) &&
    (!when.culture || context.culture === when.culture) &&
    (!when.biomes || (context.road && when.biomes.includes(context.biome))) &&
    (when.familiar === undefined || when.familiar === (context.familiar !== false)) &&
    (!when.warm || (context.road && context.warm)) &&
    (!when.knownStanding || (context.road && context.standing !== 'stranger')) &&
    (!when.occupation || Boolean(context.occupation?.toLowerCase().includes(when.occupation))) &&
    (!when.kind || (!context.road && context.kind === when.kind)) &&
    (!when.slot || (!context.road && context.slot === when.slot)) &&
    (!when.stage || (!context.road && context.stage === when.stage)) &&
    (!when.activity || (!context.road && context.activity === when.activity)) &&
    (!when.held || Boolean(context.holds?.includes(when.held))) &&
    (!when.completed || Boolean(context.completed?.includes(when.completed))) &&
    (!when.missing || !context.holds?.includes(when.missing)) &&
    (!when.heard || dateOf(when.heard) !== undefined) &&
    (!when.trait || Boolean(context.traits?.includes(when.trait))) &&
    (!when.sharedMeal || context.sharedMeal === true) &&
    (!when.sharedNight || context.sharedNight === true) &&
    (!when.flag || Boolean(context.flags?.includes(when.flag))) &&
    (!when.withoutFlag || !context.flags?.includes(when.withoutFlag)) &&
    (!when.seen || Boolean(context.seen?.includes(when.seen))) &&
    (!when.disclosed || dateOf(`disclosed:${when.disclosed}`) !== undefined) &&
    (!when.undisclosed || dateOf(`disclosed:${when.undisclosed}`) === undefined) &&
    (!when.skilled || (context.attributes?.[when.skilled] ?? 0) >= 4);
}

export function ambientTopics(
  speaker: string,
  context: Context,
  day: number,
  history: Readonly<Record<string, number>> = {},
  news?: { id: string; text: string }
): AmbientTopic[] {
  const key = (id: string) => `ambient:${speaker}:${id}`;
  const dateOf = (id: string) => history[key(id)];
  const topic = (id: Topic, line: string, historyKey: string): AmbientTopic => ({
    id, label: LABELS[id], line, historyKey, day
  });
  const scope = context.road ? 'road' : context.elamite ? 'elamite' : context.cook ? 'cook' : 'camp';
  const intro: Topic = context.road ? 'greeting' : 'camp';
  const age = (line: Line) => day - (dateOf(line.id) ?? -Infinity);
  const rank = (id: string, at = 0) => tileHash(speaker, at, 0, id);
  const applicable = (line: Line, heard: typeof dateOf) =>
    (!context.allowedLines || context.allowedLines.includes(line.id)) &&
    (line.scope === scope || line.scope === 'regional' || (line.scope === 'resident' && !context.road)) &&
    (line.topic !== 'greeting' || context.road || context.familiar !== false) &&
    (!line.when || fits(line.when, context, speaker, heard)) &&
    (line.topic === intro || age(line) === 0 || age(line) >= (line.cooldown ?? 3));

  // A parent reply is part of this conversation even before React writes its history.
  // Build children from the same catalogue and evidence as the opening topics.
  const reply = (line: Line, trail: readonly string[] = []): AmbientTopic => {
    const path = [...trail, line.id];
    const heard = (id: string) => path.includes(id) ? day : dateOf(id);
    const children = LINES.filter((child) => child.when?.heard === line.id &&
      !path.includes(child.id) && applicable(child, heard));
    return {
      ...topic(line.topic, line.text, key(line.id)),
      ...(line.label ? { label: line.label } : {}),
      ...(line.discloses ? { discloses: line.discloses } : {}),
      ...(children.length ? { followUps: children.map((child) => reply(child, path)) } : {})
    };
  };
  const available = LINES.filter((line) => applicable(line, dateOf));
  const priority = (line: Line) => line.priority ?? 0;
  const best = new Map<Topic, Line>();
  available.sort((a, b) =>
    priority(b) - priority(a) ||
    Number(age(b) === 0) - Number(age(a) === 0) ||
    Number(age(b) === Infinity) - Number(age(a) === Infinity) ||
    rank(a.id) - rank(b.id));
  for (const line of available) if (!best.has(line.topic)) best.set(line.topic, line);

  const ordered = [...best.values()].sort((a, b) =>
    Number(b.topic === intro) - Number(a.topic === intro) ||
    Number(priority(b) > 1) - Number(priority(a) > 1) ||
    rank(a.topic, day) - rank(b.topic, day));
  const pilot = context.map === TWIN_MAP &&
    (speaker.endsWith(':company_carrier') || (!context.road && context.occupation === 'caravan master'));
  const expanded = pilot || ordered.some((line) => priority(line) > 1);
  const options = news ? [topic('news', news.text, key(news.id))] : [];
  for (const line of ordered.slice(0, (expanded ? 5 : 3) - options.length)) {
    options.push(reply(line));
  }
  return options;
}
