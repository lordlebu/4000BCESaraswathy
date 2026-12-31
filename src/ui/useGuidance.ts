import { npc } from '../content/places';
// Gather live facts once; all gameplay decisions live in content/actionable.ts.
import { useEffect, useMemo, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { EventBus } from '../game/EventBus';
import { canStepOnto, routeCost, shallowsOf } from '../game/afloat';
import { routeDistances, pointKey } from '../world/pathfind';
import { ASCENT_MAP, meruField, MERU_MAP } from '../content/meru';
import { meruEdgeAllowed } from '../world/meruTraversal';
import { hasSomethingNew, type Progress } from '../journey';
import type { Bench, Knows } from '../content/crafting';
import type { CoachStep } from '../content/coach';
import { goalOf, stagePin, wantedNow } from '../content/goals';
import type { Nodes } from '../content/nodes';
import type { Satchel } from '../content/satchel';
import type { SettlingRoad } from '../content/settlingRoad';
import type { NearbyTraveller, Reported } from '../content/presence';
import { nextStep } from '../content/guide';
import { markerFor, placeDestination } from '../content/directions';
import { offers } from '../content/interregional';
import { departureSuggestions, recipeSuggestion, coachSuggestion, newsSuggestion, settlementSuggestion, knownPaths, explorationSuggestions, type Suggestion, type GuidanceFacts } from '../content/actionable';
import type { World } from '../world/types';
import type { GoalRow } from './GoalsSection';
import type { Latest } from './useHappenings';

export function useGuidance({
  world,
  footPassable, mapOpen, thread,
  arrival,
  pinned,
  setPinned,
  satchel,
  bench,
  nodes,
  homeTick,
  journeyFlags, surveyVisits,
  discovered,
  fieldPlaced,
  latest,
  fieldMapId,
  hints,
  coach,
  peopleOfMap,
  progress,
  road,
  navigation,
  seenRevision,
  reported,
  nearby,
  knows,
  onWorkshop,
  onPlace,
  onReveal
}: {
  world: World | null;
  footPassable?: (tile: import('../world/types').Tile) => boolean;
  mapOpen?: boolean;
  thread?: import('../content/adventures').Thread;
  arrival: { at: { x: number; y: number }; day: number } | null;
  pinned: string | null;
  setPinned: Dispatch<SetStateAction<string | null>>;
  satchel: Satchel;
  bench: Bench;
  nodes: Nodes;
  /** Bumped whenever the homestead's flags move. */
  homeTick: number;
  journeyFlags: MutableRefObject<string[]>;
  surveyVisits?: MutableRefObject<string[]>;
  /** The tiles the scene has revealed, as "x,y". */
  discovered: MutableRefObject<string[]>;
  fieldPlaced: MutableRefObject<{ poiId: string; at: { x: number; y: number } }[]>;
  latest: MutableRefObject<Latest>;
  fieldMapId: string;
  hints: boolean;
  /** The first morning's line while it lasts: the guide waits until it is gone. */
  coach: CoachStep | null;
  peopleOfMap: readonly string[];
  progress: Progress;
  road: SettlingRoad | null;
  navigation: { boat: boolean; afloat: boolean };
  seenRevision: number;
  reported: readonly Reported[];
  nearby: readonly NearbyTraveller[];
  knows: Knows;
  onWorkshop: (recipeId: string) => void;
  onPlace: (poiId: string) => void;
  onReveal: () => void;
}) {
  const [selection, setSelection] = useState<{ world: World; pin: string | null; id: string | null } | null>(null);
  const seen = useMemo(() => new Set(discovered.current), [world, seenRevision]);
  const shallow = useMemo(() => world ? shallowsOf(world) : new Set(), [world]);
  const x = arrival?.at.x, y = arrival?.at.y;
  const routes = useMemo(() => world && x !== undefined && y !== undefined
    ? routeDistances(world.tiles, world.width, world.height, { x, y },
      (tile) => seen.has(pointKey(tile)) && (footPassable?.(tile) ?? canStepOnto(tile, navigation.boat, shallow.has(tile))),
      (tile) => routeCost(tile, navigation.boat, navigation.afloat, shallow.has(tile)),
      fieldMapId === MERU_MAP ? meruEdgeAllowed : undefined) : new Map(),
    [world, x, y, seen, shallow, navigation.boat, navigation.afloat, fieldMapId, footPassable, mapOpen]);
  const facts: GuidanceFacts | null = world && arrival ? {
    world, mapId: fieldMapId, from: arrival.at, day: arrival.day, seen, routes,
    places: meruField(fieldMapId) ? fieldPlaced.current.filter(p => seen.has(pointKey(p.at))) : fieldPlaced.current,
    satchel, bench, nodes, flags: journeyFlags.current,
    progress, knows, reported, nearby, people: peopleOfMap, road
  } : null;
  // The expensive grid search above is shared; these only inspect candidate indexes and rules.
  const pinnedSuggestion = facts && pinned ? recipeSuggestion(pinned, facts) : null;
  const coaching = facts && coach ? coachSuggestion(coach, facts) : null;
  const settling = facts && fieldMapId !== ASCENT_MAP ? settlementSuggestion(facts) : null;
  const news = facts ? peopleOfMap.filter((id) => hasSomethingNew(progress, id) &&
    (fieldMapId !== ASCENT_MAP || facts.places.some(p => npc(id)?.foundAt.includes(p.poiId)))).map((id) => newsSuggestion(id, facts)) : [];
  const origins = useMemo(() => [...new Set(offers(fieldMapId).map(offer => offer.origin))], [fieldMapId]);
  const departures = facts ? departureSuggestions(facts, origins) : [];
  const exploration = facts ? explorationSuggestions(facts) : [];
  // Keep distant bearings in the notebook. The survey only draws reached ground.
  const marks = meruField(fieldMapId) ? journeyFlags.current : surveyVisits?.current ?? [];
  const paths = facts && (mapOpen || (selection?.world === world && selection.id)) ? (meruField(fieldMapId) ? exploration : knownPaths(facts, marks)) : [];
  const automatic = settling ?? news[0] ?? (meruField(fieldMapId) ? null : exploration[0] ?? null);
  const visibleCoach = hints ? coaching : null;
  const active = nextStep({ coach: visibleCoach, pinned: pinnedSuggestion, automatic: hints ? automatic : null });
  const suggestions = [coaching, pinnedSuggestion, settling, ...news, ...exploration, ...departures, ...(meruField(fieldMapId) ? [] : paths)].filter((s): s is Suggestion => s !== null);
  const target = facts && thread?.target ? placeDestination(thread.target, facts) : null;
  const objective = thread && target?.knowledge === 'known' && target.route !== 'here'
    ? { id: 'thread:' + thread.id + ':' + thread.target, target } : null;
  const selected = selection?.world === world && selection.pin === pinned ? selection.id : null;
  const automaticMarker = !thread && !visibleCoach && pinnedSuggestion?.target?.id.startsWith('source:') ? pinnedSuggestion.target : null;
  const marker = markerFor(selected, objective ? [...suggestions, objective] : suggestions, automaticMarker);
  const markKey = marker ? `${marker.id}:${pointKey(marker.at)}` : '';
  useEffect(() => {
    EventBus.emitEvent('source-mark', { at: marker?.at ?? null, id: marker?.id, label: marker?.label });
  }, [world, markKey]);
  // Once invalidated, a deliberate choice cannot spring back on a later day as a phantom marker.
  useEffect(() => {
    if (selected && selected !== 'hidden' && !marker) setSelection(world ? { world, pin: pinned, id: 'hidden' } : null);
  }, [world, pinned, selected, markKey]);

  useEffect(() => {
    const want = wantedNow([pinned, stagePin(fieldMapId)], satchel, bench, journeyFlags.current);
    latest.current.wanted = { ...want, carried: satchel };
  }, [pinned, fieldMapId, satchel, bench, homeTick]);

  const markerAction = (s: Pick<Suggestion, 'id' | 'target'>) => {
    if (!world || !s.target || s.target.knowledge !== 'known' || s.target.route !== 'reachable') return null;
    const marked = marker?.id === s.target.id;
    return { label: marked ? 'Hide marker' : 'Show me', onDo: () => {
      setSelection({ world, pin: pinned, id: marked ? 'hidden' : s.id });
      if (!marked) onReveal();
    } };
  };
  const directAction = (s: Suggestion) => !s.action ? null : {
    label: s.actionLabel ?? 'Open',
    onDo: () => {
      const a = s.action!;
      if (a.kind === 'pin') setPinned(a.pin);
      else if (a.kind === 'workshop') onWorkshop(a.recipeId);
      else onPlace(a.poiId);
    }
  };
  const present = (s: Suggestion | null) => s ? { line: s.line, action: markerAction(s) ?? directAction(s) } : null;
  const guide = !visibleCoach && !pinnedSuggestion && hints ? present(automatic) : null;
  const unique = [...new Map(suggestions.map(s => [s.id, s])).values()];
  const goalRows: GoalRow[] = unique.map((s) => ({
    group: s.reason === 'pin' || s.reason === 'settlement' ? 'prepare' : s.id.startsWith('depart:') ? 'travel' : 'local',
    id: s.id, line: s.line, action: markerAction(s) ?? directAction(s),
    ...(s.reason === 'pin' && pinned ? { pin: { on: true, label: goalOf(pinned)?.kind === 'stage' ? 'building stage' : 'recipe', toggle: () => setPinned(null) } } : {})
  }));
  return {
    finding: pinnedSuggestion ? { at: pinnedSuggestion.target?.at ?? null, where: pinnedSuggestion.where ?? pinnedSuggestion.line } : null,
    localRoutes: goalRows.filter(row => paths.some(path => path.id === row.id)),
    trail: mapOpen && facts ? {
      region: meruField(fieldMapId) ? undefined : fieldMapId,
      ascent: facts.mapId === ASCENT_MAP, world: facts.world, from: facts.from, seen, routes, places: facts.places, flags: marks,
      selected: marker?.at
    } : undefined,
    objectiveAction: objective && markerAction(objective), bearing: objective?.target.line,
    guide, goalRows, coachGuide: present(visibleCoach), pinAction: pinnedSuggestion ? markerAction(pinnedSuggestion) : null,
    nextLine: active?.line ?? null
  };
}
