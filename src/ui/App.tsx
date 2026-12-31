import { adventures, type Tracking, type Thread } from '../content/adventures';
import { answer as commissionAnswer, account, assessment, prepareAscent, register } from '../content/meruCommission';
import { SOMA_FIELDWORK_RETURNED } from '../content/somaVigilState';
import { ARROWS, recover, prepare as prepareStock } from '../content/provisions';
import { closure, practiceOpen } from '../game/worldTime';

import { DAY_MS } from '../game/dayNight';
import { hasRoadArt } from '../game/expeditionVehicleArt';
import { acknowledge, depart, landed, passengerLanding, offers, servicePresent, unavailable, type Offer, type Passage } from '../content/interregional';
import { npc, roadBetween } from '../content/places';
import { vehicles } from '../content/making';
import { NarrativeCorners, NarrativePaper } from './NarrativePaper';
import { somaVigilResume } from '../content/somaVigilState';
import { SOMA_EXPEDITION } from '../content/expeditionDefinitions';
import { regionalExpedition, somaController, somaResumePlace, type ExpeditionRecord } from '../content/somaExpedition';
import type { SomaActions, SomaView } from './SomaSession';
import type { RegionalCrossing } from '../game/EventBus';
import { ASCENT_MAP, MERU_BASE_AT, MERU_BASE_CAMP, custodialGround, overnightAllowed, meruField, MERU_MAP, meruReviewSeed, meruVisit, surveyVisit } from '../content/meru';
import { expeditionLocksParty, underway } from '../content/expedition';
import { expeditionAt, journeyRoad, resolveExpedition } from '../content/expeditionDefinitions';
import { useExpedition } from './useExpedition';
import { rangeAtGate, rangeGateForMap } from '../content/archeryGround';
import type { RangeView } from '../world/archery';
import { RecoveryScreen } from './Fallback';
import { matchingTile, unexpectedEncounter } from './encounterContext';
import type { EncounterState } from '../content/encounterState';
import { bindNpcAppearances, rememberNpcAppearance } from '../content/npcAppearance';
import type { NpcLook } from '../content/looks';
import { partySize, changeExpeditionParty, type ExpeditionChange } from '../content/expeditionParty';
import { ENKIDU_ID, ENKIDU_STRANGER } from '../content/enkidu';
import { useDiscoveryNotices } from './useDiscoveryNotices';
// Layout and shared state. The map is a sibling, not a child — React never renders a tile.

import { useCallback, useEffect, useMemo, useReducer, useRef, useState, lazy, Suspense } from 'react';
import { EventBus, type GameToUi } from '../game/EventBus';
import { FrontDoor } from './FrontDoor';
import { SHELTER_LABEL } from './shelterLabels';
import type { TileAction } from './TileActions';
import type { Step } from '../content/making-chain';
import { diaryCount } from '../content/discoveryChanges';
const CommissionSheet = lazy(() => import('./CommissionSheet'));
const BowChallenge = lazy(()=>import('./BowChallenge'));
const WOUND = 'bow-injury';
const WaitCard = lazy(() => import('./WaitCard').then(m => ({default:m.WaitCard})));
const LocationCard = lazy(() => import('./LocationCard').then(m => ({default:m.LocationCard})));
const Conversation = lazy(() => import('./Conversation').then(({ Conversation }) => ({ default: Conversation })));
const Ending = lazy(() => import('./Ending').then(module => ({default: module.Ending})));
import { initialSurface, surfaceReducer } from './surface';
import { readShowing, writeShowing, type ReadingSize } from './preferences';
import { arrivalPoint, DEFAULT_FIELD_MAP, fieldMap, fieldMaps, poi } from '../content/places';
import { characterFor, walkers } from '../game/characters';
import { isGeneratedTraveller, travellerAttributes, travellersOn } from '../content/travellers';
import type { RecordTab } from './Records';
const ExpeditionPreparation = lazy(() => import('./ExpeditionControls').then(module => ({ default: module.ExpeditionPreparation })));
const SomaSession = lazy(() => import('./SomaSession').then(module => ({ default: module.SomaSession })));
const ExpeditionTravelControls = lazy(() => import('./ExpeditionControls').then(module => ({ default: module.ExpeditionTravelControls })));
const ArcheryControls = lazy(() => import('./ArcheryControls').then(module => ({ default: module.ArcheryControls })));
const RecordTabs = lazy(() => import('./Records'));
const GoalsPanel = lazy(() => import('./GoalsPanel').then(module => ({ default: module.GoalsPanel })));

import { met } from '../content/people';
import { freshSeed, meruReviewEnabled, rememberSeed } from './seed';
import { JourneySeed } from './journeySeed';
import { settlingRoad } from '../content/settlingRoad';
import { distinct, emptySatchel, remove as removeStock } from '../content/satchel';
import { offeredHere } from '../content/crafting';
import { standingLine } from '../content/gathering';
import { rideFrom } from '../content/vehicles';
import { canBoardAt, trackRoute } from '../world/crossing';
import { tileHash } from '../world/rng';
import { conditionOf, noNodes, takeableAt, type Nodes } from '../content/nodes';
import type { CanonStatus, Place } from './canonClient';
import { isPresent, routineFor } from '../content/routine';
import { creatureFor, floraFor } from '../content/species';
import { frillSign, frilled } from '../content/territory';
import { met as recordSpecies, type Collection, emptyCollection, metOnTile, size } from '../content/collection';
import { clearJourney, hasBegun, loadJourney, saveJourney, type Journey as SavedJourney } from '../save';
const Opening = lazy(() => import('./Opening').then(module => ({ default: module.Opening })));
import { bearingTo } from '../content/journal';
const Journey = lazy(() => import('./Journey').then(module => ({ default: module.Journey })));
import { coachLine, MORNING_GOAL } from '../content/coach';
import type { DiaryEventEntry } from '../content/diaryEvents';
import {
  advance,
  answer,
  hasSomethingNew,
  hear,
  isComplete,
  knowsQuestion,
  knowsRecipe,
  reasonToSpeak,
  restored,
  rungOf,
  type WorldMoment
} from '../journey';
import type { World } from '../world/types';
import { isAnimal, isWaterSpecies } from '../content/species';
import {
  GESTURE_VERB,
  blockedReason,
  gestureFor,
} from '../content/gestures';
import { shelterBuilt } from '../content/using';
import { useActivity, type Daybook } from './useActivity';
import { goalOf, wanting } from '../content/goals';
import { dayLines, leftOffLines, readingOf, tomorrowLine, type DayReading } from '../content/daybook';
import { useHappenings, type Latest } from './useHappenings';
import { useGuidance } from './useGuidance';
import { useSettling } from './useSettling';
import { useCrossing } from './useCrossing';
import { askAboutBoat, firstEvent, firstRide, lentFlag, lentVehicles, seenFlag } from '../content/firsts';
import { aboutTheRoad } from '../content/roadTalk';
import type { First } from '../content/places';
import { peopleAtPlaces, whoIsHere } from '../content/presence';
import {CAVE_POI,CAVE_REST_LABEL} from '../content/twinStories';
import { useRoadTalk } from './useRoadTalk';
import { type Bumped, whoSpeaksFirst } from '../content/bumping';
import { atCamp, campCanHost, encampmentOn, hospitalityFlag } from '../content/encampments';
import { rumourFor, rumoursOn } from '../content/rumours';
import { standingOn as howKnownOn, warmTo } from '../content/standing';
import { discoveries, offeredAt } from '../content/knowledge';
import {
  agreed as groundAgreed,
  homesteadOn,
  stagesBuilt,
  stateOf as homesteadState,
  type Holdings
} from '../content/homestead';
import type { Talk, Wanted } from '../content/happenings';
import { benchAt, type Station } from '../content/stations';
import { groundOf } from '../content/suppliable';

/**
 * How long after walking into a place somebody there may call out. Long enough for the arrival's own
 * beat -- the zoom, an approach, a card -- to have taken the moment if it was going to.
 */
const SPEAK_FIRST_AFTER_MS = 1500;


import { Modal } from './Modal';

/**
 * Which country to open on, for a link that wants to start somewhere other than Lothal.
 *
 * The same kind of hook as `?hour=` and `?at=`, and here for the same reason: looking at the
 * Narmada should not require travelling there first. An unknown id falls back to the default
 * rather than throwing — this is a convenience, and must never break the game for someone who
 * mistypes one.
 */
/**
 * The opening's prologue, for the title card: the map a journey begins on carries it (Lothal). The
 * title is the game's rather than a map's, so it is shown whatever map a returning player is on.
 */
const OPENING_PROLOGUE = fieldMaps.find((m) => m.prologue)?.prologue ?? null;

function fieldMapFromUrl(saved?: string): string {
  if (meruReviewEnabled() && new URLSearchParams(window.location.search).get('map') === ASCENT_MAP) return ASCENT_MAP;
  if (meruReviewEnabled() && fieldMap(MERU_MAP)) return MERU_MAP;
  const asked = new URLSearchParams(window.location.search).get('map')?.trim();
  if (asked && !meruField(asked) && fieldMap(asked)) return asked;
  // **Then the map the save was on**, so a reload without `?map=` no longer puts a traveller who
  // crossed to the Narmada back on Lothal. The address still wins: a link is a deliberate ask.
  return saved && !meruField(saved) && fieldMap(saved) ? saved : DEFAULT_FIELD_MAP;
}

/**
 * Which surface a records tab opens.
 *
 * One mapping rather than the ternary each strip carried. Three tabs make a chain of conditionals
 * that has to be edited in three places, which is the shape a fourth tab would get wrong -- and
 * the strips had already drifted into two copies of the same expression.
 */
function recordSurface(tab: RecordTab): 'progress' | 'goals' | 'collection' | 'people' {
  return tab === 'collection' ? 'collection' : tab === 'people' ? 'people' : tab === 'goals' ? 'goals' : 'progress';
}

/**
 * Who to walk as, for a link that wants somebody other than Varuna.
 *
 * The same hook as `?seed=`, `?map=`, `?at=` and `?hour=`, and here for the same reason: seeing
 * Guyuk should not require playing to her. An unknown id falls back rather than throwing --
 * `characterFor` handles that -- because this is a convenience and must never break the game for
 * somebody who mistypes one.
 */
function characterFromUrl(): string | null {
  const asked = new URLSearchParams(window.location.search).get('as')?.trim();
  // Null when nothing was asked for, so the save can win. Returning a default here instead made
  // the `??` below dead code and quietly pinned every journey to Varuna.
  return asked ? characterFor(asked).key : null;
}

type Arrival = GameToUi['tile-entered'];

const Progress = lazy(() => import('./Progress').then(module => ({ default: module.Progress })));
const RailStation = lazy(() => import('./RailStation'));
const CanonPanel = lazy(() =>
  import('./CanonPanel').then(module => ({ default: module.CanonPanel }))
);
const ShelterMark = lazy(() =>
  import('./ShelterMark').then(module => ({ default: module.ShelterMark }))
);
type FieldSession = typeof import('./fieldSession');

export function App({ initialSeed, bootJourney, resetNotice }: {
  initialSeed: string;
  bootJourney: SavedJourney;
  resetNotice: boolean;
}) {
  const [fieldSession, setFieldSession] = useState<FieldSession | null>(null);
  const [fieldSessionFailed, setFieldSessionFailed] = useState(false);
  const {
    PhaserGame, Here, Controls, SatchelStrip, PersonPortrait, TravelParty, ConversationWindow,
    ActivityModal, CollectionPanel, EventCard, FieldKit,
    Negotiation, Overworld, PeoplePanel, SatchelPanel, WorkshopPanel, StrangerFace, hospitalityOffer, enkiduEncounter
  } = fieldSession ?? {};
  // Reuse the snapshot that selected this screen. Ref arguments run on every render.
  const initialJourney = useRef(bootJourney);
  const [archeryOpen, setArcheryOpen] = useState(false);
  const passage = useRef(initialJourney.current.passage);
  const [pending, setPending] = useState(passage.current);
  const clockOrigin = useRef(initialJourney.current.worldClockOrigin);
  const lastWait = useRef(initialJourney.current.lastWait);
  const [wait, setWait] = useState<{ id: string; place: string; offer?: Offer; returned?: boolean; error?: string }>();
  const [inquiry, setInquiry] = useState<Offer>();
  const [intended, setIntended] = useState<string>();
  const changePassage = useCallback((p?: Passage) => {
    passage.current = p;
    setPending(p);
  }, []);
  const finishRoad = useCallback((map: string, anchor: string, recovered: boolean) => {
    changePassage(recovered ? undefined : landed(passage.current, map, anchor));
  }, [changePassage]);
  const [stationOpen, setStationOpen] = useState<string>();
  const railClockOrigin = useRef(initialJourney.current.railClockOrigin);
  const leavingForTrain = useRef(false);
  const railWalkAt = useRef(initialJourney.current.railWalkAt);
  const railArrival = useRef(initialJourney.current.railArrival);
  const stationLanding = useRef<GameToUi['world-ready']['railStation']>(undefined);
  useEffect(() => {
    if (!stationOpen) return;
    EventBus.emitEvent('rail-station-overlay', { open: true });
    return () => { EventBus.emitEvent('rail-station-overlay', { open: false }); };
  }, [stationOpen]);
  const [archeryView, setArcheryView] = useState<RangeView | null>(null);
  const commission = useRef(initialJourney.current.commission);
  const [briefing, setBriefing] = useState(false);
  const expedition = useRef(initialJourney.current.expeditionParty);
  const activeExpedition = useRef<ExpeditionRecord | undefined>(initialJourney.current.activeExpedition);
  const [party, setParty] = useState(expedition.current);
  const returnToArchery = useRef(initialJourney.current.returnToArcheryEntrance);
  const flushJourney = useRef<() => boolean>(() => false);
  /** Where this map's places landed, from the scene's `world-ready`. See `settling`. */
  const fieldPlaced = useRef<{ poiId: string; at: { x: number; y: number } }[]>([]);
  // Every stranger an event has introduced the player to. Up here rather than with the other event
  // refs below, because the action rail reads it while rendering, to call somebody by name.
  const metStrangers = useRef<string[]>(initialJourney.current.met ?? []);
  // Which events have happened, when each last did, and the flags choices have left. Up here with
  // `metStrangers` because the road's talk reads them while rendering -- see `useRoadTalk`.
  const seenEvents = useRef<string[]>(initialJourney.current.seenEvents ?? []);
  /** When each event last happened, and the flags choices have left. See `Journey`. */
  const eventDays = useRef<Record<string, number>>(initialJourney.current.eventDays ?? {});
  const surveyVisits = useRef<string[]>(initialJourney.current.surveyVisits ?? []);
  const journeyFlags = useRef<string[]>(initialJourney.current.flags ?? []);
  /**
   * Whether a card is open, for the two things that must not open one over it: walking up to a camp,
   * and arriving beside somebody the player called to. Both used to call `setHappening` regardless,
   * and walking up to a camp's watch opened the watch's card and the camp's own in the same step --
   * one silently replacing the other. A ref for the bus handlers, a state for the effect to wait on.
   */
  const cardOpenRef = useRef(false);
  /** The landmark's page is up; see `useHappenings`. Set in the handler too, ahead of the render. */
  const pageOpenRef = useRef(false);
  const [cardOpen, setCardOpen] = useState(false);

  const [seed, setSeed] = useState(initialSeed);
  const encounters = useRef<EncounterState | undefined>(initialJourney.current.encounters);
  const npcAppearances = useRef(initialJourney.current.npcAppearances ?? {});
  bindNpcAppearances(seed, npcAppearances.current);
  const updateParty = useCallback((change: ExpeditionChange, look?: NpcLook) => {
    if (commission.current) return false;
    const trip = activeExpedition.current;
    if (regionalExpedition(trip) ? trip.phase !== 'returned' : expeditionLocksParty(trip)) return false;
    const next = changeExpeditionParty(expedition.current, change);
    if (next === expedition.current) return false;
    if (change.type === 'invite' && look) rememberNpcAppearance(npcAppearances.current, change.id, look);
    expedition.current = next;
    setParty(next);
    EventBus.emitEvent('archery-expedition-party', next);
    flushJourney.current();
    return true;
  }, []);
  // Who is walking. Part of the journey rather than a setting: a save belongs to a traveller, so
  // the URL only decides it when the save has nothing to say.
  const [characterId, setCharacterId] = useState(
    () => characterFromUrl() ?? characterFor(initialJourney.current.characterId).key
  );
  // Who the *scene* reports drawing, as distinct from who was asked for. They agree in practice;
  // keeping them separate is what lets a test tell a working picker from a highlighted button.
  const [drawn, setDrawn] = useState('');
  const scene = useRef<GameToUi['world-ready'] | null>(null);
  const activeSeed = useRef(seed);
  const [riding, setRiding] = useState(false);
  const [world, setWorld] = useState<World | null>(null);

  // What everybody else on the road is doing, as the scene last reported it. Held rather than
  // asked for, because only the scene can answer it -- `travellers-changed` says why -- and it
  // changes twice a day, so a listener costs less than a poll.
  const [travellerStatesReport, setTravellerStates] = useState<GameToUi['travellers-changed']>();
  const travellerStates = useMemo(() => travellerStatesReport?.world === world ? travellerStatesReport.travellers : [], [world, travellerStatesReport]);
  // Who is walking near the traveller, closest first -- the scene's answer, for the action rail.
  const [nearbyTravellersReport, setNearbyTravellers] = useState<GameToUi['travellers-nearby']>();
  const nearbyTravellers = useMemo(() => nearbyTravellersReport?.world === world ? nearbyTravellersReport.travellers : [], [world, nearbyTravellersReport]);
  const [arrival, setArrival] = useState<Arrival | null>(null);
  const [collection, setCollection] = useState<Collection>(initialJourney.current.collection);
  const [memory, setMemory] = useState('');
  const [diaryEvents, setDiaryEventState] = useState<DiaryEventEntry[]>(initialJourney.current.diaryEvents ?? []);
  const [arrivalPage, setArrivalPage] = useState<GameToUi['landmark-reached'] | null>(null);
  useEffect(() => {
    pageOpenRef.current = arrivalPage !== null;
  }, [arrivalPage]);
  /**
   * A first's card, open: Thrali lending the dugout, or the first ride on the line
   * (`content/firsts.ts`). `then` runs when the card closes, if its choice was taken -- the boat goes
   * into the kit, or the carriage sets off -- so closing it unanswered changes nothing.
   */
  const [firstCard, setFirstCard] = useState<{ first: First; title: string; verb: string; then: () => void } | null>(null);
  const firstTaken = useRef(false);
  /** Open a first's card, or with cards off, simply let it happen. Assigned below `setHomeFlags`. */
  const openFirst = useRef<(first: First, title: string, verb: string, then: () => void) => void>(() => {});
  /**
   * Whether a first shows its card. **Off under browser automation**, like the front door: every spec
   * that rides the line would otherwise meet a card it did not expect. `?firsts=on` asks for it back.
   * Off, a first still happens -- the boat is still lent, the carriage still runs -- just without
   * the card in between.
   */
  const [firstsShown] = useState(() => {
    const asked = new URLSearchParams(window.location.search).get('firsts');
    if (asked === 'on') return true;
    if (asked === 'off') return false;
    return !navigator.webdriver;
  });
  // Separate from `arrivalPage`, which the player can dismiss. Reaching the landmark is a fact
  // about the journey and belongs in the travel log even after the page is closed.
  const [reached, setReached] = useState(initialJourney.current.reached);

  // What the player knows. Every rule about changing it lives in `journey.ts`; this only holds
  // it and hands it to the save.
  const [journeyEpoch, setJourneyEpoch] = useState(0);
  const [targetDiscoveryId, setTargetDiscoveryId] = useState<string | null>(null);
  const recordsRef = useRef<HTMLButtonElement>(null);
  const [progress, setProgress] = useState(initialJourney.current.progress);
  useEffect(() => {
    if (world && restored(progress).includes('poi_eastern_field')) {
      EventBus.emitEvent('field-sown', undefined);
    }
    if (world?.twinRegion) EventBus.emitEvent('twin-knowledge', {completed: discoveries.filter(d=>isComplete(progress,d.id)).map(d=>d.id),flags:journeyFlags.current});
  }, [world, progress]);

  // What the traveller is carrying. Every rule about changing it lives in `content/satchel.ts`
  // and `content/crafting.ts`; this only holds it and hands it to the save, exactly as
  // `progress` does.
  const [challenge,setChallenge] = useState<GameToUi['local-challenge']>();
  useEffect(()=>{
    EventBus.onEvent('local-challenge',setChallenge);
    return ()=>{EventBus.offEvent('local-challenge',setChallenge);};
  },[]);
  const [satchel, setSatchel] = useState(initialJourney.current.satchel ?? emptySatchel());
  // The recipe pinned in the workshop, kept on screen in the dock -- see `PinnedRecipe`.
  const [tracking, setTracking] = useState<Tracking | undefined>(initialJourney.current.tracking);
  const [returningToGoals, setReturningToGoals] = useState(false);
  const [relatedId, setRelatedId] = useState<string>();
  const [pinned, setPinned] = useState<string | null>(initialJourney.current.pinned ?? null);
  /** The recipe the workshop opens at, when the pinned line was tapped. */
  const [workshopAt, setWorkshopAt] = useState<string | null>(null);
  // The crossing being told, while the next map builds behind it. See `Journey.tsx`.
  // While it is, an arrival the new map reports is held rather than shown over the cards, and
  // `stepDown` decides what comes first once the traveller is off the cart.
  const crossing = useRef(false);
  // The opening, while it plays over the map booting behind it. See `Opening.tsx`.
  const [opening, setOpening] = useState(false);
  const [showing] = useState(readShowing);
  // A screen preference shared by live notes and the portalled diary.
  const [readingSize, setReadingSize] = useState<ReadingSize>(showing.readingSize ?? 'compact');
  // The first morning's hints, on unless the player turned them off. See `content/coach.ts`.
  const [hints, setHints] = useState(showing.hints ?? true);
  // Where the traveller first stood this session, so the coach knows they have walked.
  const firstAt = useRef<string | null>(null);
  // What the traveller has drawn down. The one piece of world state a save has to hold, because
  // it is the only thing about a tile that cannot be recomputed from the seed.
  // Kept per field map -- see `nodesByMap` in `save.ts` for the bug a single record was.
  const [nodesByMap, setNodesByMap] = useState(initialJourney.current.nodesByMap ?? {});

  /**
   * Whether the front door is still closed.
   *
   * Opens once and never comes back -- there is no way to walk back out to it, because a door
   * you can reopen mid-walk is a menu, and this is the moment before the walk rather than a thing
   * you consult during it.
   *
   * **Two ways past it, and the second is the interesting one.**
   *
   * `?door=open` skips it, on the same principle as `?seed=`, `?at=` and `?hour=`: seeing
   * something should not require playing to it.
   *
   * And it is skipped under browser automation, which `navigator.webdriver` reports and no
   * ordinary browser sets. That is a real seam rather than a hack: **fifty-odd browser tests are
   * about the map and none of them is about this screen**, and making each click through a door
   * first would be ceremony that tests nothing. The specs that *are* about the door ask for it
   * back with `?door=shut`.
   *
   * The first attempt keyed the bypass to `?at=`, on the reasoning that a test with a starting
   * position wants to get on with it. **Ten spec files do not pass `?at=` and every one of them
   * broke** -- which is what a bypass inferred from an unrelated flag earns. A door should be
   * conditional on something that is actually about the door.
   */
  const [atTheDoor, setAtTheDoor] = useState(() => {
    const asked = new URLSearchParams(window.location.search).get('door');
    if (railArrival.current || asked === 'open') return false;
    if (asked === 'shut') return true;
    return !navigator.webdriver;
  });

  // Scene events can open a card on the first tile. Make its UI available before starting
  // Phaser so the first interaction can install its focus trap in the same React commit.
  useEffect(() => {
    if (atTheDoor) return;
    let active = true;
    import('./fieldSession').then(
      (session) => { if (active) setFieldSession(session); },
      () => { if (active) setFieldSessionFailed(true); }
    );
    return () => { active = false; };
  }, [atTheDoor]);

  /**
   * The title card, which comes before the door (the owner, 4 October 2026): *South of Tethys*, and
   * the name in Brahmi. A visit that has never walked goes on from it into the whole opening -- the
   * saying and the plates -- and reaches the door to choose who sets out; a returning one sees the
   * title alone and then the door. Wherever the door is skipped, so is this; `?title=skip` skips the
   * title alone, for the specs that are about the door.
   */
  const [titleUp, setTitleUp] = useState<'first' | 'only' | null>(() => {
    if (!atTheDoor) return null;
    const query = new URLSearchParams(window.location.search);
    if (query.get('title') === 'skip') return null;
    // The whole opening only where setting out would play it: the map a new walk starts on has one.
    const startsOn = fieldMapFromUrl(initialJourney.current.fieldMapId);
    const whole = !hasBegun(initialJourney.current) && query.get('opening') !== 'skip' && Boolean(fieldMap(startsOn)?.prologue);
    return whole ? 'first' : 'only';
  });
  /** Whether the whole opening has played this visit, so setting out does not play it twice. */
  const openingPlayed = useRef(false);

  // The scene owns the clock; this is only where the last reading is kept so the save can hand
  // it back on the next boot. A ref rather than state because nothing renders from it.
  const travelledRef = useRef(initialJourney.current.travelled ?? 0);

  /**
   * The current progress and satchel, readable synchronously.
   *
   * **Only for handlers that fire more than once in a tick.** A conversation now does: leaving a
   * place mid-exchange reports every line still to be said, one call each, and a handler reading
   * `progress` from its closure would hand all of them the same starting state — so only the last
   * would survive and the question somebody was giving you would vanish. React state is not
   * readable between two calls in the same tick; a ref is.
   *
   * Everything else should read the state directly. This is a workaround for a batching rule, not
   * a second copy of the truth, and it is kept in step immediately below.
   */
  const latest = useRef<Latest>({
    progress: initialJourney.current.progress,
    diaryEvents,
    journeyEpoch: 0,
    satchel: initialJourney.current.satchel ?? emptySatchel(),
    /**
     * What the night needs to know, for the same reason the rest of this ref exists.
     *
     * The bus subscription is registered once with an empty dependency list -- re-registering it on
     * every change would drop events in the gap -- so a handler reading `world` or `day` from the
     * closure would read whatever they were at boot. `null` and `0` are the honest starting values
     * and the effect below replaces them on the first commit.
     */
    world: null as World | null,
    fieldMapId: '',
    day: 0,
    /** Where the traveller is standing, for an event that fires from something other than a step. */
    at: null as { x: number; y: number } | null,
    /** The hour and the sky, for a woven event -- rain on the road needs to know it is raining. */
    moment: null as WorldMoment | null,
    /** The authored place being stood in, for the inspector to ask an arrival of. */
    poiId: null as string | null,
    /** What the traveller is working towards, for the events that turn something up. */
    wanted: null as Wanted | null
  });

  // Kept in step after every commit, so anything that changes progress or the satchel by another
  // route -- looking at something, crafting, gathering -- is visible to the next conversation.
  useEffect(() => {
    latest.current.progress = progress;
    latest.current.satchel = satchel;
  }, [progress, satchel]);

  // An image can load before React commits a new occurrence. Keep both writes in the same order.
  const setDiaryEvents = useCallback((entries: DiaryEventEntry[]) => {
    latest.current.diaryEvents = entries;
    setDiaryEventState(entries);
  }, []);


  // The three scales. `fieldMapId` is the country under foot; `poiId` is the authored place
  // being stood in, if any; a sub-location opens inside the place panel rather than here,
  // because going deeper into a ruin is not leaving it.
  // Read once, so the scene and React boot on the same map even if the address changes later.
  const somaVigil = useRef(initialJourney.current.somaVigil);
  const railJourney = useRef(initialJourney.current.railJourney);
  const bootExpedition = initialJourney.current.activeExpedition;
  const caravanOrigin = useRef(!regionalExpedition(bootExpedition) && underway(bootExpedition) && bootExpedition.caravan
    ? resolveExpedition(bootExpedition)?.definition.origin : undefined);
  // A completed foot return can retain the Rail-Head anchor during the later ascent.
  const bootSoma = useRef(commission.current || meruReviewEnabled() ? undefined : somaVigilResume(somaVigil.current) ??
    (railArrival.current ? undefined : somaResumePlace(bootExpedition)));
  const bootFieldMap = useRef((commission.current && ASCENT_MAP) || caravanOrigin.current?.map || (passage.current && initialJourney.current.fieldMapId) || bootSoma.current?.map || (railArrival.current && initialJourney.current.fieldMapId) || fieldMapFromUrl(initialJourney.current.fieldMapId));
  const bootSomaParty = bootSoma.current?.map === MERU_MAP || (bootFieldMap.current === MERU_MAP &&
    regionalExpedition(bootExpedition) && bootExpedition.phase === 'arrived');
  const [fieldMapId, setFieldMap] = useState(bootFieldMap.current);
  const committedMap = useRef(bootFieldMap.current);
  const setFieldMapId = useCallback((map: string) => {
    if (committedMap.current !== map) {
      railArrival.current = undefined;
      railWalkAt.current = undefined;
      // Soma commits after scene arrival. Ordinary roads request a new scene first.
      if (scene.current?.fieldMapId !== map) {
        scene.current = null;
        fieldPlaced.current = [];
        setWorld(null);
        setArrival(null);
      }
    }
    committedMap.current = map;
    setFieldMap(map);
  }, []);
  const somaInFlight = useRef<RegionalCrossing | undefined>(undefined);
  const discovered = useRef<string[]>(initialJourney.current.discovered);
  const expeditionTravel = useExpedition({ flags: journeyFlags.current, onFinish: finishRoad, onCommit: trip => {
    const o = offers(fieldMapId).find(r => r.origin === trip.origin && r.landing === trip.destination && r.vehicle === trip.vehicle);
    if (!o || reason(o)) {
      setMemory(o && reason(o) || 'Return to the organizer.');
      return false;
    }
    changePassage(depart(o, travelledRef.current, crypto.randomUUID()));
    return true;
  }, record: activeExpedition, party: expedition, crossing, inFlight: somaInFlight, discovered, characterId, setFieldMapId, latest, setSatchel,
    travelled: travelledRef, flush: flushJourney, places: fieldPlaced, seed, onFailure: setMemory, setDiaryEvents });

  // What this map has had drawn from it. Everything below reads `nodes` as before and never sees
  // another map's; `setNodes` writes back under the map that is under foot.
  const nodes = useMemo(() => nodesByMap[fieldMapId] ?? noNodes(), [nodesByMap, fieldMapId]);
  const setNodes = useCallback(
    (change: (n: Nodes) => Nodes) =>
      setNodesByMap((all) => ({ ...all, [fieldMapId]: change(all[fieldMapId] ?? noNodes()) })),
    [fieldMapId]
  );
  // The same arrangement for what the night handler reads. Separate effect because these change on
  // a different rhythm -- the world once per map, the day once per night -- and bundling them would
  // make the comment above untrue of half its own dependency list.
  useEffect(() => {
    latest.current.world = world;
    latest.current.fieldMapId = fieldMapId;
    latest.current.day = arrival?.day ?? 0;
    latest.current.at = arrival?.at ?? null;
  }, [world, fieldMapId, arrival?.day, arrival?.at]);
  const visited = useRef(new Set<string>());

  /**
   * One value decides what is on screen; the rules are in `surface.ts` and tested under Node.
   *
   * This replaced five independent booleans. They did not merely allow two panels to overlap —
   * they made overlap the *default*, since nothing consulted anything else before opening, and
   * the camera then measured whatever rectangles resulted. Two surfaces cannot collide here
   * because there is one slot to be in.
   *
   * `standingOn` stays a separate fact from whether `here` is open, exactly as it was: knowing
   * where the traveller is and knowing whether they are reading about it are different
   * questions, and conflating them would mean walking off a tile and back to reopen a panel
   * you had dismissed.
   */
  // **Seeded from what the player chose last time, not from the default every boot.**
  // The satchel strip has had an off switch for months and it forgot itself on every visit: the
  // flag lives in the reducer, and the reducer is pure. An option to stop looking at something that
  // comes back whenever the game is opened is not really an option, which is what was reported.
  // `preferences.ts` says why this is not in the save.
  const [ui, dispatch] = useReducer(surfaceReducer, initialSurface, (base) => {
    // Only the ribbon is the reducer's; `hints` is App's own state (see `coach`).
    const { satchelRibbon } = showing;
    return satchelRibbon === undefined ? base : { ...base, satchelRibbon };
  });
  const { surface, interrupts, standingOn, placeOpen, satchelRibbon, dockHeight, talkingTo } = ui;
  useEffect(() => {
    latest.current.poiId = standingOn;
  }, [standingOn]);

  // Things that happen: the card, asking whether anything happens on a night, an arrival, the road
  // or at a camp, story beats first, and what a choice does -- `useHappenings.ts`.
  const [examining, setExamining] = useState(false);
  const [soma, setSoma] = useState<SomaView>();
  const regionReady = Boolean(fieldSession && scene.current?.seed === seed && scene.current.fieldMapId === fieldMapId &&
    matchingTile(scene.current, arrival) && scene.current.world === world && encounters.current?.map === fieldMapId);
  const encountersBlocked = useRef(false);
  const activityBlocked = Boolean(briefing || inquiry || pending && pending.phase !== 'active' || !regionReady || riding || stationOpen || archeryOpen || soma?.encounterBlocked ||
    expeditionTravel.open || expeditionTravel.preparing || atTheDoor || titleUp || opening || arrivalPage || firstCard ||
    talkingTo || Object.values(interrupts).some(Boolean));
  const presentationBlocked = activityBlocked || (surface !== null && surface !== 'here');
  encountersBlocked.current = presentationBlocked || placeOpen || !!challenge;
  const { happening, setHappening, resolveEvent, happens, storyRef, card: eventCard } = useHappenings({
    fieldSession,
    latest,
    examining,
    blocked: encountersBlocked,
    scene,
    seenEvents,
    eventDays,
    journeyFlags,
    metStrangers,
    npcAppearances,
    encounters,
    fieldPlaced,
    cardOpenRef,
    pageOpenRef,
    setCardOpen,
    crossing,
    dispatch,
    progress,
    setProgress,
    setSatchel,
    setDiaryEvents,
    setMemory
  });

  // Written when it moves, rather than inside the reducer's case: the reducer is pure and tested
  // under Node, and a `localStorage` write in it would be both a side effect and a browser global
  // in the one file most carefully kept free of them.
  useEffect(() => {
    writeShowing({ satchelRibbon, hints, readingSize });
  }, [satchelRibbon, hints, readingSize]);

  // The scene owns the clock and says when it turns. React used to run its own timer off the
  // same formulas, which is two clocks agreeing by luck -- and they would have drifted the
  // moment walking started spending time, which it does.
  const [moment, setMoment] = useState<WorldMoment | null>(null);
  /**
   * Where the day is, for the dial.
   *
   * **Its own state rather than a field on `moment`**, because `WorldMoment` is handed to
   * `journey.ts` and is canon's vocabulary -- five words, no midday. See `sky-changed` in
   * `EventBus.ts`. `null` until the scene has said, which is the first half-second of a journey.
   */
  const [skyPhase, setSkyPhase] = useState<number | null>(null);

  // The fog set changes on every step, which is far too often to keep in React state — it would
  // re-render the whole panel each tile. The scene owns it; this ref only carries it to the save.
  const [seenRevision, setSeenRevision] = useState(0);
  const [navigation, setNavigation] = useState({ boat: false, afloat: false });


  const somaFog = useRef(initialJourney.current.somaFog);

  const somaActions = useRef<SomaActions | null>(null);

  useEffect(() => {
    const onWorldReady = (message: GameToUi['world-ready']) => {
      const { world: next, places, railStation, fieldMapId: map } = message;
      if (message.seed !== activeSeed.current || map !== (somaInFlight.current?.fieldMapId ?? committedMap.current)) {
        unexpectedEncounter('Stale world', map);
        return;
      }
      scene.current = message;
      setRiding(false);
      setArrival(null);
      fieldPlaced.current = places ?? [];
      stationLanding.current = railStation;
      if (!railStation) railClockOrigin.current = undefined;
      setWorld(next);
    };
    const onTileEntered = (payload: Arrival) => {
      if (!matchingTile(scene.current, payload)) return;
      if (payload.fieldMapId === ASCENT_MAP && commission.current) commission.current.at = payload.at;
      setArrival(payload);
      setMemory('');
      if (!somaInFlight.current) travelledRef.current = payload.travelled;
      if (payload.walked && railArrival.current && railArrival.current === stationLanding.current?.id &&
        committedMap.current === payload.fieldMapId) railWalkAt.current = payload.at;
      somaActions.current?.leftOrigin(payload);
      const gate = fieldPlaced.current.find(place => place.poiId === rangeGateForMap(payload.fieldMapId))?.at;
      if (returnToArchery.current && (!gate || payload.at.x !== gate.x || payload.at.y !== gate.y)) {
        returnToArchery.current = undefined;
        flushJourney.current();
      }
    };
    const onJourneyChanged = ({ world, discovered: tiles }: GameToUi['journey-changed']) => {
      if (world !== scene.current?.world) return;
      if (!somaInFlight.current) discovered.current = tiles;
      setSeenRevision((v) => v + 1);
    };

    const onLandmarkReached = (payload: GameToUi['landmark-reached']) => {
      pageOpenRef.current = true;
      setArrivalPage(payload);
      setReached(true);
    };

    // Arriving opens the place once; leaving closes it. Both rules now live in the reducer,
    // where they are tested — including the one this handler could not express before: leaving
    // must not close the album or the diary, which are not about the tile being left.
    const recordVisit = (flag: string) => {
      if (!journeyFlags.current.includes(flag)) journeyFlags.current = [...journeyFlags.current, flag];
    };
    const onStandingOn = ({ poiId: id, fieldMapId: map, world }: GameToUi['standing-on']) => {
      if (scene.current?.world !== world || scene.current.fieldMapId !== map || (id && poi(id)?.fieldMap !== map)) return;
      // Phaser can report an authored arrival before React has committed the incoming place panel.
      if (id) encountersBlocked.current = true;
      if (id && id !== 'poi_station_meru_foothills' && meruField(map) && !somaInFlight.current && !meruReviewEnabled()) {
        // Station entry and re-entry belong to the rail transaction. Keep its flags intact.
        const flag = meruVisit(id);
        recordVisit(flag);
      }
      // Ordinary survey marks must not change railway, dialogue or expedition flags.
      if (id && !meruField(map) && !somaInFlight.current && !meruReviewEnabled()) {
        const mark = surveyVisit(id);
        if (!surveyVisits.current.includes(mark)) surveyVisits.current = [...surveyVisits.current, mark];
      }
      dispatch({ type: 'standing-on', poiId: id, revisit: !!id && visited.current.has(id) });
    };
    const onMoment = (next: GameToUi['moment-changed']) => {
      latest.current.moment = next;
      setMoment(next);
    };
    const onSky = (next: GameToUi['sky-changed']) => setSkyPhase(next.phase);
    const onTravellers = (next: GameToUi['travellers-changed']) => setTravellerStates(next);
    const onNearby = (next: GameToUi['travellers-nearby']) => setNearbyTravellers(next);
    // Who the scene says it is drawing, which is the only authority on it. The picker sets its
    // own state optimistically; this is what corrects it if the scene ever disagreed.
    const onCharacter = ({ characterId: drawn }: GameToUi['character-changed']) => setDrawn(drawn);

    const onArchery = ({ open, failed, faded }: GameToUi['archery-visibility']) => {
      setArcheryOpen(open);
      if (!open) setArcheryView(null);
      if (faded) setMemory(closure);
      if (failed) setMemory('The archery ground could not open. Try again.');
      if (open && !(!regionalExpedition(activeExpedition.current) && activeExpedition.current?.caravan)) {
        railArrival.current = undefined;
        returnToArchery.current = true;
        flushJourney.current();
      }
    };
    EventBus.onEvent('archery-visibility', onArchery);
    EventBus.onEvent('archery-status', setArcheryView);
    EventBus.onEvent('navigation-changed', setNavigation);
    const onWorldFailed = () => setFieldSessionFailed(true);
    EventBus.onEvent('world-load-failed', onWorldFailed);
    const onRide = (active: boolean) => {
      if (active) encountersBlocked.current = true;
      setRiding(active);
    };
    EventBus.onEvent('ride-active', onRide);
    EventBus.onEvent('world-ready', onWorldReady);
    EventBus.onEvent('tile-entered', onTileEntered);
    EventBus.onEvent('journey-changed', onJourneyChanged);
    EventBus.onEvent('landmark-reached', onLandmarkReached);
    EventBus.onEvent('standing-on', onStandingOn);
    EventBus.onEvent('moment-changed', onMoment);
    EventBus.onEvent('sky-changed', onSky);
    EventBus.onEvent('travellers-changed', onTravellers);
    EventBus.onEvent('travellers-nearby', onNearby);
    EventBus.onEvent('character-changed', onCharacter);
    return () => {
      EventBus.offEvent('archery-visibility', onArchery);
      EventBus.offEvent('archery-status', setArcheryView);
      EventBus.offEvent('navigation-changed', setNavigation);
      EventBus.offEvent('world-load-failed', onWorldFailed);
      EventBus.offEvent('ride-active', onRide);
      EventBus.offEvent('world-ready', onWorldReady);
      EventBus.offEvent('tile-entered', onTileEntered);
      EventBus.offEvent('journey-changed', onJourneyChanged);
      EventBus.offEvent('landmark-reached', onLandmarkReached);
      EventBus.offEvent('standing-on', onStandingOn);
      EventBus.offEvent('moment-changed', onMoment);
      EventBus.offEvent('sky-changed', onSky);
      EventBus.offEvent('travellers-changed', onTravellers);
      EventBus.offEvent('travellers-nearby', onNearby);
      EventBus.offEvent('character-changed', onCharacter);
    };
  }, []);

  // Persist on a timer rather than on every step: walking writes to localStorage 4-5 times a
  // second otherwise, and the journey is not worth a synchronous write that often.
  const savedDiaryEvents = useRef(diaryEvents);
  useEffect(() => {
    const flush = () => {
      // A destination without its tile and clock is not a save checkpoint.
      if (encounters.current && committedMap.current !== encounters.current.map && !scene.current) return false;
      if (leavingForTrain.current || latest.current.journeyEpoch !== journeyEpoch) return false;
      EventBus.emitEvent('read-rail-clock', {
        receive: origin => {
          clockOrigin.current = origin;
          if (stationLanding.current) railClockOrigin.current = origin;
        }
      });
      return saveJourney(seed, {
        characterId,
        discovered: discovered.current,
        collection,
        reached,
        progress,
        satchel: latest.current.satchel,
        nodesByMap,
        fieldMapId: committedMap.current,
        commission: commission.current,
        somaFog: somaFog.current,
        somaVigil: somaVigil.current,
        passage: passage.current,
        railJourney: railJourney.current,
        railArrival: railArrival.current,
        railWalkAt: railArrival.current ? railWalkAt.current : undefined,
        worldClockOrigin: clockOrigin.current, lastWait: lastWait.current,
        railClockOrigin: railClockOrigin.current,
        returnToArcheryEntrance: returnToArchery.current,
        expeditionParty: expedition.current,
        activeExpedition: activeExpedition.current,
        // The scene owns the clock and reports it with each step; this is only where it is kept
        // so the next boot can hand it back. Nought until the first tile is entered.
        travelled: travelledRef.current,
        // Which events have already happened, so a `once` event does not come round again after a
        // reload. Unversioned: absent reads as none, which is true of every journey written before
        // there were events to have.
        seenEvents: seenEvents.current,
        diaryEvents: [...latest.current.diaryEvents],
        // Strangers you have met, so somebody on the road can know you the second time.
        met: metStrangers.current,
        npcAppearances: npcAppearances.current,
        encounters: encounters.current,
        // When each event last happened, and what earlier choices left behind.
        eventDays: eventDays.current,
        flags: journeyFlags.current,
        surveyVisits: surveyVisits.current,
        tracking, pinned: pinned ?? undefined
      });
    };
    flushJourney.current = flush;
    if (savedDiaryEvents.current !== diaryEvents) {
      savedDiaryEvents.current = diaryEvents;
      flush();
    }
    const timer = window.setInterval(flush, 3000);
    window.addEventListener('pagehide', flush);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [seed, journeyEpoch, characterId, collection, reached, progress, satchel, nodesByMap, fieldMapId, pinned, tracking, diaryEvents]);

  /**
   * What the person being talked to is, if they are also somebody who walks a circuit.
   *
   * **Null for everybody else, and most people are everybody else.** Fourteen of canon's seventeen
   * stand in one place; a card only says where somebody is headed when there is somewhere they are
   * headed. The traveller is matched on `npcId` rather than on name, because road company carry
   * none and two of them could otherwise answer to the same label.
   */
  const travellerTraits = useMemo(() => {
    if (!talkingTo) return null;
    const traveller = travellersOn(fieldMapId, seed).find((t) => t.npcId === talkingTo);
    if (!traveller) return null;
    const reported = travellerStates.find((t) => t.id === traveller.id);
    const traits = travellerAttributes(traveller, reported?.state ?? null);
    return traits.length > 0 ? traits : null;
  }, [talkingTo, fieldMapId, travellerStates, seed]);

  /**
   * Who is at the place being stood in, and where its other people have gone.
   *
   * Asked of `content/presence.ts` rather than read off canon's `found_at`, which lists everybody
   * who ever visits a place as if they were all there at once. Travellers are placed by what the
   * scene last reported, so this moves when they do.
   */
  /**
   * What the player holds that a holder could be answered with, and who on this map could help.
   *
   * Asked of the rules, never worked out here: a discovery is finished when `isComplete` says so,
   * and a person is helped when a finished discovery names them -- the fact the ending reads.
   */
  const holdings = useMemo<Holdings>(() => {
    const finished = discoveries.filter((d) => isComplete(progress, d.id));
    return {
      words: progress.words,
      finished: finished.map((d) => d.id),
      helped: [...new Set(finished.flatMap((d) => d.helps))],
      carried: satchel
    };
  }, [progress, satchel]);
  const peopleOfMap = useMemo(
    () => [
      ...new Set(
        (fieldMap(fieldMapId)?.pointsOfInterest ?? []).flatMap((p) => whoIsHere(p, fieldMapId, 0, []).here.map((n) => n.id))
      )
    ],
    [fieldMapId]
  );

  const presence = useMemo(
    () => (standingOn ? whoIsHere(standingOn, fieldMapId, arrival?.day ?? 0, travellerStates) : null),
    [standingOn, fieldMapId, arrival?.day, travellerStates]
  );
  const standingPlace = standingOn ? poi(standingOn) : null;

  const currentCreature = useMemo(() => {
    if (!world || !arrival) return null;
    const tile = world.tiles[arrival.at.y]?.[arrival.at.x];
    return tile ? creatureFor(tile, world.seed) : null;
  }, [world, arrival]);

  // Asked once. A canon service is optional and usually absent, so the panel stays hidden
  // rather than offering something that will fail.
  const [canon, setCanon] = useState<CanonStatus>({ lore: false, ask: false });
  useEffect(() => {
    let live = true;
    import('./canonClient').then(({ canonStatus }) => canonStatus()).then((status) => {
      if (live) setCanon(status);
    });
    return () => {
      live = false;
    };
  }, []);

  const place = useMemo<Place | null>(() => {
    if (!world || !arrival) return null;
    const tile = world.tiles[arrival.at.y]?.[arrival.at.x];
    if (!tile) return null;
    return {
      seed: world.seed,
      x: arrival.at.x,
      y: arrival.at.y,
      biome: tile.biome,
      creature: creatureFor(tile, world.seed)?.name ?? null,
      flora: floraFor(tile, world.seed)?.name ?? null,
      landmark: arrival.atLandmark ? world.landmark.name : null
    };
  }, [world, arrival]);

  const generate = useCallback((requested: string) => {
    if (meruField(committedMap.current) && !meruReviewEnabled()) {
      setMemory('Return to The Rail-Head before changing journeys.');
      return;
    }
    const next = meruReviewEnabled() ? meruReviewSeed(requested) : requested;
    const loaded = loadJourney(next);
    if (loaded.railJourney || loaded.railArrival) {
      flushJourney.current();
      const url = new URL(window.location.href);
      url.searchParams.set('seed', next);
      url.searchParams.delete('map');
      url.searchParams.delete('at');
      rememberSeed(next);
      window.location.assign(url);
      return;
    }
    // A new map is a deliberate fresh start, so it must not inherit fog the player already lifted.
    discovered.current = [];
    // The collection is trip-scoped: a new world is a new walk, not a continuing album.
    setCollection(emptyCollection());
    returnToArchery.current = loaded.returnToArcheryEntrance;
    expedition.current = loaded.expeditionParty;
    setParty(loaded.expeditionParty);
    expeditionTravel.reset(loaded.activeExpedition);
    setJourneyEpoch(++latest.current.journeyEpoch);
    setTargetDiscoveryId(null);
    setProgress(loaded.progress);
    // A new world is a new walk. What was in the satchel belonged to the old one.
    setSatchel(loaded.satchel);
    // And what it had drawn down. This was never reloaded either, so a new seed's reed beds stood
    // picked over wherever the old seed's had been.
    setNodesByMap(loaded.nodesByMap);
    setReturningToGoals(false);
    setTracking(loaded.tracking);
    setRelatedId(undefined);
    setPinned(loaded.pinned ?? null);
    // And so did the events and the people in them. These were never reloaded here, so a new seed
    // inherited the old one's `seen` list and saved it as its own.
    seenEvents.current = loaded.seenEvents ?? [];
    setDiaryEvents(loaded.diaryEvents ?? []);
    metStrangers.current = loaded.met ?? [];
    npcAppearances.current = loaded.npcAppearances ?? {};
    activeSeed.current = next;
    scene.current = null;
    setArrival(null);
    setWorld(null);
    fieldPlaced.current = [];
    dispatch({ type: 'standing-on', poiId: null });
    spokenFirst.current.clear();
    encounters.current = loaded.encounters;
    bindNpcAppearances(next, npcAppearances.current);
    eventDays.current = loaded.eventDays ?? {};
    journeyFlags.current = loaded.flags ?? [];
    surveyVisits.current = loaded.surveyVisits ?? [];
    commission.current = loaded.commission;
    somaFog.current = loaded.somaFog;
    somaVigil.current = loaded.somaVigil;
    clockOrigin.current = loaded.worldClockOrigin;
    lastWait.current = loaded.lastWait;
    setWait(undefined);
    railClockOrigin.current = loaded.railClockOrigin;
    changePassage(loaded.passage);
    setInquiry(undefined);
    railJourney.current = loaded.railJourney;
    railArrival.current = loaded.railArrival;
    railWalkAt.current = loaded.railWalkAt;
    somaInFlight.current = undefined;
    setSoma(undefined);
    // A new walk's day starts now, so its first night does not recount the old walk.
    morning.current = readingOf({
      progress: loaded.progress,
      collection: emptyCollection(),
      flags: journeyFlags.current,
      met: metStrangers.current
    });
    setMemory('');
    setArrivalPage(null);
    setReached(false);
    setSeed(next);
    rememberSeed(next);
    const url = new URL(window.location.href);
    url.searchParams.set('seed', next);
    window.history.replaceState(null, '', url);
    EventBus.emitEvent('new-journey', { seed: next });
  }, [setDiaryEvents, expeditionTravel.reset]);

  /**
   * Walk as somebody else.
   *
   * **No restart.** Every sheet is loaded and every character's animations exist, so the scene
   * swaps a texture and the journey carries on -- the walk, the fog and the satchel all survive
   * changing your mind about who is carrying them. Nothing about the game differs; only the
   * drawing does.
   *
   * The URL is updated too, so the link in the address bar keeps describing what is on screen,
   * exactly as changing the seed does.
   */
  const chooseCharacter = useCallback((next: string) => {
    if (meruField(committedMap.current) && !meruReviewEnabled()) return;
    setCharacterId(next);
    const url = new URL(window.location.href);
    url.searchParams.set('as', next);
    window.history.replaceState(null, '', url);
    EventBus.emitEvent('set-character', { characterId: next });
  }, []);

  /**
   * Whether the animal is actually here, rather than asleep or sheltering somewhere out of it.
   *
   * A sketch needs a subject. Refusing when the creature is not out is the point of the
   * routine system, and the journal says which hour to come back for.
   */
  const creatureIsOut = useMemo(
    () => Boolean(currentCreature) && isPresent(routineFor(currentCreature!, moment)),
    [currentCreature, moment]
  );

  /**
   * Meeting things is a consequence of being somewhere, not of pressing a button.
   *
   * The old "Observe creature" button appended a name to a list that nothing read -- the whole
   * mechanic was that the button then said something else. Standing on a tile with a creature
   * out is the encounter, so that is what gets recorded, and the starting tile seeds the album
   * so it is never empty on arrival.
   *
   * A creature only counts while it is actually out: `routineFor` decides that from the hour,
   * so a nocturnal animal met at noon was not met. The flora is always there to be seen.
   */
  useEffect(() => {
    if (!world || !arrival) return;
    const tile = world.tiles[arrival.at.y]?.[arrival.at.x];
    if (!tile) return;
    setCollection((previous) =>
      metOnTile(previous, {
        creature: creatureIsOut ? currentCreature : null,
        flora: floraFor(tile, world.seed)
      })
    );
  }, [world, arrival, currentCreature, creatureIsOut]);

  /** Resolve one discovery event. The rule for whether that is possible is `journey.ts`'s. */
  const look = useCallback(
    (discoveryId: string) => setProgress((p) => advance(p, discoveryId)),
    []
  );

  /**
   * Listen to someone, and take what the line gives — a word, a question, a lead, a recipe.
   *
   * Both halves of `hear` are applied, and that is why it returns both: a line can cost an
   * item, and a gift the player keeps is worse than one they never gave, because it looks
   * like it worked. `satchel` is in the dependency list rather than read through a ref
   * because paying with a stale one would spend something already spent.
   */
  /**
   * Hear one line, and take what it gives.
   *
   * **Updated from the previous state rather than from the captured one.** A conversation can now
   * report several lines in a single tick — leaving a place mid-exchange records everything that
   * was still to be said — and a handler that read `progress` from its closure gave each of those
   * calls the *same* starting state, so only the last one survived. Thrali would hand over his
   * question and the panel would drop it on the way out.
   *
   * The satchel is updated the same way and for the same reason, though only a line with a price
   * touches it.
   */
  const listen = useCallback((npcId: string, lineIndex: number) => {
    // Both halves come from one `hear`, so the price and what it bought cannot come apart. The
    // refs are what make a run of calls in a single tick each see the one before it: a state
    // setter's argument is not readable until React re-renders, and by then the rest of the
    // exchange has already been reported.
    const heard = hear(latest.current.progress, npcId, lineIndex, latest.current.satchel, journeyFlags.current);
    latest.current.progress = heard.progress;
    setProgress(heard.progress);
    if (heard.paid) {
      latest.current.satchel = heard.satchel;
      setSatchel(heard.satchel);
    }
  }, []);

  /**
   * Where the traveller stands, as far as making is concerned.
   *
   * A sited process -- firing, tanning, brewing -- wants a kind of place, and canon states the
   * kind on the point of interest. Off an authored place this is null, which `crafting.ts`
   * reads as open ground.
   */
  const protectedSite = custodialGround(fieldMapId, standingOn);
  const bench = useMemo(() => {
    const here = standingOn ? poi(standingOn) : null;
    // And the benches standing there, so a loom stands in for a loom frame (`benchStandsIn`).
    // And the map, for a recipe made on only some (`Recipe.madeOn`): kulfi sets on the Narmada.
    return benchAt(here, fieldMapId);
  }, [standingOn, fieldMapId]);

  // A camp still needs the local ground for its rest card when gathering is closed.
  const activityGround = useMemo(() => {
    if (!world || !arrival) return null;
    const tile = world.tiles[arrival.at.y]?.[arrival.at.x];
    return tile ? { at: tile, biome: tile.biome, seed: world.seed, placeId: standingOn } : null;
  }, [world, arrival, standingOn]);
  const underfoot = protectedSite ? null : activityGround;

  /**
   * What this ground still has to give, in the present tense.
   *
   * **Hoisted out of `tileActions` so the notes and the rail read one array.** The rail turns it
   * into a sentence (`standingLine`) and the standing row turns it into a chip apiece; computing
   * it twice would let the two disagree about what is on a tile, which is the exact shape of the
   * bug that once had the journal describing a crane while the sketch recorded an otter.
   */
  const standing = useMemo(
    () =>
      underfoot
        ? takeableAt(nodes, underfoot.seed, underfoot.at, underfoot.biome, arrival?.day ?? 0)
        : [],
    [underfoot, nodes, arrival?.day]
  );

  /** What the last bench job made, step by step, for the workshop to show. */
  const [lastMade, setLastMade] = useState<Step[]>([]);

  /**
   * What the traveller knew when this day began, for the page a night closes on
   * (`content/daybook.ts`). In memory only: a reload starts the day's page from the reload, which
   * costs no save bump and loses only a recap the diary already holds.
   */
  const morning = useRef<DayReading>(
    readingOf({
      progress: initialJourney.current.progress,
      collection: initialJourney.current.collection,
      flags: initialJourney.current.flags ?? [],
      met: initialJourney.current.met ?? []
    })
  );
  /** What the night's card asks of the day. Filled in below, once the guidance is known. */
  const daybook = useRef<Daybook | null>(null);

  // Taking, making, a night and using what is carried, and the card each opens: `useActivity.ts`.
  const { activity, card: activityCard, pickUp, startRest, makeHere, useCarried } = useActivity({
    underfoot: activityGround,
    day: arrival?.day ?? 0,
    fatigued: Boolean(arrival?.fatigue),
    nodes,
    setNodes,
    satchel,
    setSatchel,
    progress,
    setProgress,
    bench,
    currentCreature,
    moment,
    setMemory,
    setLastMade,
    happens,
    daybook
  });

  /**
   * Tell the scene what is pitched, whenever the satchel changes.
   *
   * A push rather than a pull: `night.shelterAt` ranks where you are standing and a tent is the
   * one input to it that is a fact about what you are carrying. The payload is the whole state, so
   * a stale value cannot survive a change -- see the event's own note in `EventBus.ts`.
   */
  useEffect(() => {
    EventBus.emitEvent('shelter-built', { built: shelterBuilt(satchel) });
  }, [satchel]);

  /**
   * Tell the scene who is at each place, for the pips at their doors.
   *
   * Pushed from here because whether somebody has something new to say is a question about the
   * diary, and the diary is React's. `world` is in the list so the first answer goes out once the
   * scene is listening, and again after every map change.
   */
  useEffect(() => {
    if (!world) return;
    EventBus.emitEvent('people-at-places', {
      places: peopleAtPlaces(fieldMapId, arrival?.day ?? 0, travellerStates, (id) =>
        hasSomethingNew(progress, id)
      ),
      talkAt: surface === 'here' && !talkingTo && presence?.here.length ? standingOn : null
    });
  }, [world, fieldMapId, arrival?.day, travellerStates, progress, surface, talkingTo, presence, standingOn]);

  /**
   * Everything that can be done on the tile under foot, in one list.
   *
   * Assembled here because this is the only place that already holds all three answers -- what
   * the ground offers, how tired the traveller is, and what the hour is doing. The panel renders
   * the list and decides nothing.
   *
   * **A blocked action keeps its row and states its reason.** That is the genre convention and
   * it is load-bearing rather than polite: a row reading "nothing here to take" teaches that
   * ground can hold things, where a vanished row teaches nothing at all. It is also the shape
   * the workshop will need in phase two, where the reason is "needs a settlement".
   */
  /**
   * What a stranger the player walked up to makes of them, for small talk.
   *
   * Asked of the rules rather than worked out here: how the map knows you is `standingOn`, whether
   * their people care is `warmTo`, and what they have heard is `rumoursOn`, picked by a seeded roll
   * on the tile and the day. A place counts as reached once visited this session or once anything
   * there has been looked at.
   */
  const talkFor = useCallback(
    (travellerId: string, at: { x: number; y: number }): Talk => {
      const facts = { finished: (id: string) => isComplete(progress, id), met: metStrangers.current };
      const { standing: known } = howKnownOn(fieldMapId, facts);
      const traveller = travellersOn(fieldMapId, world?.seed ?? '').find((t) => t.id === travellerId);
      const day = arrival?.day ?? 0;
      const places = fieldMap(fieldMapId)?.pointsOfInterest ?? [];
      const rumours = rumoursOn(fieldMapId, {
        reached: (poiId) =>
          visited.current.has(poiId) ||
          offeredAt(poiId, poi(poiId)?.discoveries ?? []).some((d) => rungOf(progress, d) >= 0),
        knowsQuestion: (id) => knowsQuestion(progress, id),
        hasNews: (npcId) => hasSomethingNew(progress, npcId),
        whereIs: (npcId) =>
          places.find((p) => whoIsHere(p, fieldMapId, day, travellerStates).here.some((n) => n.id === npcId)) ??
          null,
        flags: journeyFlags.current,
        camp: world ? encampmentOn(world, fieldMapId, fieldPlaced.current, day) : null
      });
      const seed = world?.seed ?? '';
      return {
        standing: known,
        warm: warmTo(traveller?.culture ?? null, known, facts),
        rumour: rumourFor(rumours, (salt) => tileHash(seed, at.x, at.y, `${salt}:${day}:${travellerId}`))
      };
    },
    [progress, fieldMapId, arrival?.day, travellerStates, world]
  );

  /**
   * Somebody speaking first, when the player bumps into them.
   *
   * The owner's brief: named people especially, and especially on a first meeting or when they want
   * something. Who has a reason is `reasonToSpeak`; who actually speaks, on a seeded chance and at
   * most once a day each, is `whoSpeaksFirst`. Never while anything else is on screen: a card, a
   * conversation, an activity or a dialog already has the moment.
   *
   * Kept in a ref and rebuilt each render, because the place check runs on a timer and must read
   * the state as it is when the timer fires, not as it was when it was set.
   */
  const spokenFirst = useRef(new Set<string>());
  /**
   * Whether anybody may speak first at all. **Off under browser automation, by the same reasoning
   * as the front door**: fifty-odd browser tests walk into places and choose somebody from the list,
   * and a person calling out a moment later would race every one of them. `?chatter=on` asks for it
   * back, and `e2e/speaks-first.spec.ts` does.
   */
  const [chatter] = useState(() => {
    const asked = new URLSearchParams(window.location.search).get('chatter');
    if (asked === 'on') return true;
    if (asked === 'off') return false;
    return !navigator.webdriver;
  });
  const readyForRoad = !presentationBlocked && !activity && !happening && !examining;
  const { journey, travel, stepDown, canSpeak } = useCrossing({
    seed, fieldMapId, setFieldMapId, journeyFlags, crossing, discovered, latest, happens, dispatch,
    encounters, ready: readyForRoad && !(pending && pending.phase === 'active' && pending.to === fieldMapId)
  });
  const atPassengerEntrance = !!arrival && arrival.fieldMapId === fieldMapId && stationLanding.current?.at.x === arrival.at.x &&
    stationLanding.current.at.y === arrival.at.y;
  const routes = useMemo(() => offers(fieldMapId), [fieldMapId]);
  function playableRoad(o: Offer) {
    return o.mode === 'overland' && hasRoadArt(o.vehicle) ? journeyRoad(o) : undefined;
  }
  const minute = ((skyPhase ?? 0) * 1440 + 360) % 1440;
  const dark = !practiceOpen(minute);
  const draftOffer = expeditionTravel.preparing && expeditionTravel.trip?.caravan
    ? routes.find(o => o.origin === expeditionTravel.trip?.origin && o.landing === expeditionTravel.trip.destination &&
        o.vehicle === expeditionTravel.trip.vehicle) : undefined;
  const preparingFor = inquiry ?? draftOffer ?? wait?.offer ??
    routes.find(o => o.organizer === talkingTo && o.origin === standingOn);
  const keeperHere = preparingFor && travellerStates.some(t => t.npcId === preparingFor.organizer &&
    t.state.resting && t.state.atPoi === preparingFor.origin);
  useEffect(() => {
    if (!preparingFor || !keeperHere || standingOn !== preparingFor.origin) return;
    EventBus.emitEvent('hold-organizer', { poi: preparingFor.origin, organizer: preparingFor.organizer });
    return () => { EventBus.emitEvent('hold-organizer', undefined); };
  }, [preparingFor, keeperHere, standingOn]);
  function reason(o?: Offer, preparing = false) {
    if (!o || o.from !== fieldMapId) return 'No departure from here.';
    const at = o.mode === 'rail' && atPassengerEntrance ? o.origin : standingOn;
    const people = at ? whoIsHere(at, fieldMapId, arrival?.day ?? 0, travellerStates).here : [];
    const movingKeeper = travellersOn(fieldMapId).some(t => t.npcId === o.organizer);
    const position = travellerStates.find(t => t.npcId === o.organizer)?.state;
    if (movingKeeper && at === o.origin && (!preparing || !position) && (!position?.resting || position.atPoi !== o.origin)) {
      return presence?.away.find(a => a.npc.id === o.organizer)?.says ??
        'Return when ' + npc(o.organizer)?.name + ' is at ' + poi(o.origin)?.name + '.';
    }
    const ready = servicePresent(o, arrival?.at, fieldPlaced.current, scene.current?.transport ?? [], stationLanding.current);
    const transport = vehicles.find(v => v.id === o.vehicle);
    if (o.mode === 'overland' && !playableRoad(o)) return 'This road has no usable transport.';
    const members = party ? partySize(party) : o.mode === 'overland' ? 2 : 1;
    const regional = activeExpedition.current;
    if (regionalExpedition(regional) && regional.phase !== 'returned' && o.mode !== 'rail')
      return 'Finish the Soma expedition before starting another journey.';
    const draft = expeditionTravel.trip;
    return unavailable(o, at, people.map(n => n.id), ready && (transport?.capacity ?? 0) >= members,
      !!passage.current || !!crossing.current || !regionReady || riding || !!somaVigilResume(somaVigil.current) ||
      !!draft && draft.phase !== 'returned' && (draft.phase !== 'preparing' || draft.vehicle !== o.vehicle || draft.destination !== o.landing), preparing && movingKeeper && !!position);
  }
  function waitButton(o?: Offer) {
    if (!o || !reason(o) || reason(o, true)) return null;
    return <button className="offer folio-stone" onClick={() =>
      setWait({ id: crypto.randomUUID(), offer: o, place: o.origin })}>Wait for {npc(o.organizer)?.name}</button>;
  }
  function advanceWait() {
    if (!wait || wait.returned || wait.id === lastWait.current || standingOn !== wait.place ||
        (wait.offer && reason(wait.offer, true))) return;
    EventBus.emitEvent('wait-at-place', {
      poi: wait.place, organizer: wait.offer?.organizer,
      commit: target => {
        if (lastWait.current === wait.id || target < travelledRef.current) return false;
        const before = [travelledRef.current, lastWait.current] as const;
        lastWait.current = wait.id;
        travelledRef.current = target;
        if (flushJourney.current()) return true;
        [travelledRef.current, lastWait.current] = before;
        return false;
      },
      result: ok => {
        if (!ok) setWait({ ...wait, error: 'Could not confirm the wait. Check your location and try again.' });
        else setWait(wait.offer ? { ...wait, returned: true, error: undefined } : undefined);
      }
    });
  }
  function inquire(o: Offer) {
    const why = reason(o, true);
    if (why) { setMemory(why); return; }
    dispatch({type:'close-interrupt', which:'overworld'});
    dispatch({type:'stop-talking'});
    setInquiry(o);
  }
  function routeButtons(list: Offer[]) {
    const destinations = new Map<string,Offer[]>();
    for (const o of list) {
      const key = [o.origin,o.organizer,o.to,o.mode].join('/');
      destinations.set(key,[...destinations.get(key) ?? [],o]);
    }
    return <div className="journey-options">{[...destinations].map(([key,options]) => {
      const o = options.find(route => !reason(route,true)) ?? options[0]!;
      const why = reason(o,true);
      return <div key={key}>
        <button type="button" data-stone="lapis" disabled={!!why} onClick={() => inquire(o)}>
          Travel · {fieldMap(o.to)?.name} · {options.map(route => vehicles.find(v => v.id === route.vehicle)?.name ?? 'Passenger train').join(' / ')}
        </button>
        <p>{npc(o.organizer)?.name} · {poi(o.origin)?.name} {why}</p>
      </div>;
    })}</div>;
  }
  const localRoads = inquiry?.mode === 'overland' ? routes.filter(o => o.mode === 'overland' &&
    o.origin === inquiry.origin && o.organizer === inquiry.organizer) : [];
  const services = localRoads.filter(o => o.to === inquiry?.to);
  const [loadingRoad, setLoadingRoad] = useState(false);
  const [roadLoadError, setRoadLoadError] = useState(false);
  const loadingRoadRef = useRef(false);
  async function confirm(o: Offer) {
    if (loadingRoadRef.current || reason(o, !!playableRoad(o))) return;
    if (o.mode !== 'overland') setInquiry(undefined);
    if (o.mode === 'rail') {
      setIntended(o.to);
      EventBus.emitEvent('read-rail-clock', {receive: origin => {
        railClockOrigin.current = origin;
        setStationOpen(stationLanding.current?.id);
      }});
    } else if (o.mode === 'overland') {
      const selected = playableRoad(o);
      if (!selected) return;
      if (!expedition.current) updateParty({type:'form'});
      loadingRoadRef.current = true;
      setLoadingRoad(true);
      setRoadLoadError(false);
      try {
        if (await expeditionTravel.prepare(selected.id)) setInquiry(undefined);
        else setRoadLoadError(true);
      } finally {
        loadingRoadRef.current = false;
        setLoadingRoad(false);
      }
    } else {
      changePassage(depart(o, travelledRef.current, crypto.randomUUID()));
      if (!flushJourney.current()) {
        changePassage();
        setInquiry(o);
        setMemory('Could not save departure.');
      }
    }
  }
  function continuePassage(p: Passage) {
    if (passage.current !== p) return;
    changePassage(acknowledge(p));
    if (!flushJourney.current()) {
      changePassage(p);
      setMemory('Could not save the journey.');
      return;
    }
    if (p.phase === 'departure' && p.mode === 'overland' && expeditionTravel.trip?.caravan && expeditionTravel.trip.phase === 'outbound') expeditionTravel.beginRoad();
  }
  useEffect(() => {
    if (!pending || pending.phase !== 'active' || (pending.mode !== 'maritime' && !(pending.mode === 'overland' && fieldMapId === pending.to && !expeditionTravel.trip)) ||
        !regionReady || crossing.current || journey || passage.current !== pending) return;
    if (fieldMapId === pending.from) travel(pending.to);
    else if (fieldMapId === pending.to && standingOn === pending.landing) {
      const outcome = passengerLanding(pending, fieldMapId, standingOn, latest.current.diaryEvents, travelledRef.current, DAY_MS);
      if (outcome?.passage?.phase !== 'arrival' || !outcome.diaryEvents) return;
      setDiaryEvents(outcome.diaryEvents);
      changePassage(outcome.passage);
      flushJourney.current();
    }
  }, [pending, regionReady, journey, fieldMapId, standingOn, travel, changePassage, setDiaryEvents]);
  const speakFirst = useRef<(near: readonly Bumped[]) => void>(() => {});
  speakFirst.current = (near) => {
    if (!chatter || !world || !arrival || !canSpeak || crossing.current || cardOpenRef.current ||
        pageOpenRef.current || encounters.current?.road) return;
    const day = arrival.day;
    const who = whoSpeaksFirst(
      near,
      day,
      spokenFirst.current,
      (salt) => (tileHash(world.seed, 0, 0, salt) % 10_000) / 10_000
    );
    if (!who) return;
    const remember = () => spokenFirst.current.add(`${who.key}@${day}`);
    if (who.npcId) {
      dispatch({ type: 'talk-to', npcId: who.npcId });
      if (who.reason === 'first') journeyFlags.current = [...journeyFlags.current, `spoke:${who.npcId}`];
      remember();
      return;
    }
    if (!who.travellerId) return;
    // A camp's leader calling you over opens what pressing their row would: the camp's welcome.
    if (campFolk.some((p) => p.id === who.travellerId)) {
      if (talkWith.current(who.travellerId, null)) remember();
      return;
    }
    const met = metStrangers.current.includes(who.key);
    if (happens.current?.('road', arrival.at, null, `spoke-first:${day}:${who.travellerId}`, {
      strangerId: who.travellerId,
      talk: met ? talkFor(who.travellerId, arrival.at) : null,
      force: { kind: met ? 'small-talk' : 'company', asked: true }
    })) remember();
  };

  /** Who has a reason to speak first, of the named people given. */
  const bumpedNamed = useCallback(
    (npcIds: readonly string[], travellerOf: (npcId: string) => string | null): Bumped[] =>
      npcIds.flatMap((npcId) => {
        const reason = reasonToSpeak(progress, npcId, satchel, journeyFlags.current.includes(`spoke:${npcId}`));
        return reason ? [{ key: npcId, npcId, travellerId: travellerOf(npcId), reason }] : [];
      }),
    [progress, satchel]
  );

  // Who the talk row is about, calling out to them, the camp's people, and who speaks first on the
  // road: all of it is `useRoadTalk`, which names what it needs from here.
  const talkToEnkidu = useCallback(() => {
    if (cardOpenRef.current || crossing.current || surface !== null && surface !== 'here') return false;
    if (!enkiduEncounter || fieldMapId !== 'field_map_twins') return false;
    cardOpenRef.current = true;
    setHappening({ event: enkiduEncounter(journeyFlags.current) });
    return true;
  }, [setHappening, surface, enkiduEncounter, fieldMapId]);

  const { talk, campFolk, talkWith, callTo } = useRoadTalk({
    skyPhase,
    nearbyTravellers,
    world,
    arrival,
    fieldMapId,
    fieldPlaced,
    metStrangers,
    seenEvents,
    happens,
    dispatch,
    talkFor,
    cardOpen: cardOpen || !canSpeak,
    cardOpenRef,
    bumpedNamed,
    speakFirst,
    talkToEnkidu
  });

  // Keep the greeting pause separate from transport and encounter readiness.
  const [greeting, setGreeting] = useState<{ world: World; place: string }>();
  useEffect(() => {
    setGreeting(undefined);
    if (!chatter || !world || !standingOn) return;
    const timer = window.setTimeout(() => setGreeting({ world, place: standingOn }), SPEAK_FIRST_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [standingOn, world, chatter]);
  useEffect(() => {
    if (!greeting || greeting.world !== world || greeting.place !== standingOn || !presence ||
        !canSpeak || cardOpenRef.current || encounters.current?.road) return;
    setGreeting(undefined);
    speakFirst.current(bumpedNamed(presence.here.map(n => n.id), () => null));
  }, [greeting, world, standingOn, presence, canSpeak, bumpedNamed]);

  const observeFrill = useCallback(() => {
    setCollection(previous => recordSpecies(previous, frilled, 'creature'));
  }, []);
  const invited = journeyFlags.current.includes(SOMA_FIELDWORK_RETURNED) && !diaryEvents.some(e => e.eventId === register);
  const commissionNotice = regionReady && invited && atPassengerEntrance && !meruReviewEnabled() &&
    (stationLanding.current?.id === 'station_narmada_plateau' || fieldMapId === MERU_MAP);
  const canCommission = regionReady && !meruReviewEnabled() && (fieldMapId === ASCENT_MAP ? !!commission.current :
    fieldMapId === MERU_MAP && standingOn === MERU_BASE_CAMP && invited && !pending && !railJourney.current && !somaVigil.current
    && (!activeExpedition.current || activeExpedition.current.phase === 'returned'));
  const takeCommission = (id: string) => {
    if (!canCommission || scene.current?.fieldMapId !== fieldMapId || somaInFlight.current) return;
    const old = commission.current;
    const before = latest.current;
    const pack = before.satchel, entries = before.diaryEvents;
    if (old && id !== 'return') {
      const next = commissionAnswer(old, id, before.progress.rungs);
      if (!next) return;
      commission.current = next;
      if (!flushJourney.current()) {
        commission.current = old;
        setMemory('Make room in the diary and try again.');
      } else {
        EventBus.emitEvent('ascent-bounds', assessment(next.log));
      }
      setBriefing(false);
      return;
    }
    const ready = old ? undefined : prepareAscent(expedition.current, pack);
    const report = old && account(old, entries, arrival?.day ?? 0);
    if (old ? !report : !ready || id !== 'depart') return;
    const field = old ? MERU_MAP : ASCENT_MAP;
    const station = railArrival.current, walked = railWalkAt.current;
    const seen = discovered.current, fog = somaFog.current;
    const restore = old ? fog?.field_map_meru_foothills ?? [] : [];
    const woodland = 'poi_meru_woodland';
    const shared = { characterId, travelled: travelledRef.current };
    EventBus.emitEvent('travel-to', { seed, fieldMapId: field,
      regional: { ...shared, fieldMapId: field, arrivalPoi: old ? MERU_BASE_CAMP : woodland,
        discovered: restore, revision: -1, from: { ...shared, fieldMapId, discovered: seen,
          arrivalPoi: old ? woodland : MERU_BASE_CAMP } },
      beforeCrossing: () => {
        // Commit the ration, location and custody together before retiring this scene.
        commission.current = ready?.trip;
        if (ready) {
          before.satchel = ready.pack;
          somaFog.current = { field_map_narmada: [], field_map_aravali: [], ...fog, field_map_meru_foothills: seen };
        }
        if (report) before.diaryEvents = [...entries, report];
        committedMap.current = field;
        discovered.current = restore;
        railArrival.current = old ? 'station_meru_foothills' : undefined;
        railWalkAt.current = old ? MERU_BASE_AT : undefined;
        if (!flushJourney.current()) {
          before.satchel = pack;
          before.diaryEvents = entries;
          commission.current = old;
          committedMap.current = fieldMapId;
          discovered.current = seen;
          somaFog.current = fog;
          railArrival.current = station;
          railWalkAt.current = walked;
          setMemory('Make room in the diary and try again.');
          setBriefing(false);
          return false;
        }
        setSatchel(before.satchel);
        if (report) {
          setDiaryEvents([...before.diaryEvents]);
          setArrivalPage({ title: report.title, body: report.prose, closing: report.outcome });
        }
        setBriefing(false);
        setFieldMapId(field);
        return true;
      } });
  };
  const tileActions = useMemo<TileAction[]>(() => {
    // What is left here and how much of it comes up, so the row can say both *before* the
    // player commits. The whole design rests on this being visible rather than rolled: a stand
    // somebody has been cutting reads as worked ground, and a good cut reads as two.
    const today = arrival?.day ?? 0;
    const left = standing;
    const takeable = underfoot
      ? standingLine(left, (m) =>
          conditionOf(nodes, underfoot.seed, underfoot.at, m, today) === 'picked-over'
        )
      : null;
    const shelter = arrival?.shelter ?? 'bedroll';

    // **The row says which gesture it is before you press it.** "Follow it" and "Cut and gather"
    // are different promises, and a player who cannot tell which one a tile is offering is back
    // in the position this whole layer exists to fix. The gesture comes from the first material
    // on offer, which is the one the modal will be about.
    const first = left[0]?.material ?? null;
    const gesture = first ? gestureFor(first, isAnimal, isWaterSpecies) : null;
    const routine = currentCreature ? routineFor(currentCreature, moment) : null;
    // A stalk is refused when the animal is only sign. `blockedReason` writes the sentence,
    // because the reason is the teaching -- it sends the player back at a better hour.
    const cannotStalk =
      gesture && first
        ? blockedReason(gesture, routine, currentCreature?.name ?? null)
        : null;

    // **Asked of the rule, never recomputed here.** `rideFrom` decides whether there is a line,
    // where it goes and which carriage runs it; this reads the answer and writes a sentence about
    // it. A panel that worked out the far station itself would be a second copy of `railSpan`.
    const tramClosed = Boolean(world?.twinRegion && moment?.timeOfDay === 'night');
    const ride = world && arrival && !tramClosed ? rideFrom(world, arrival.at) : null;
    // Why the row is *there* when it is refused, which is this panel's convention: a line you are
    // standing on but cannot board from teaches that the carriage calls at the islands.
    const onTheLine = Boolean(
      world && arrival && world.tiles[arrival.at.y]?.[arrival.at.x]?.track
    );
    const lineOnThisMap = Boolean(world && trackRoute(world).length > 0);
    const atTheFarEnd = Boolean(
      world && arrival && !ride && canBoardAt(world, arrival.at)
    );

    // Somebody on the road near enough to see: `talk`, above. The row only exists while somebody is
    // in view, and comes last so a chip that wraps on a small screen is this one rather than one of
    // the steady three.

    const speaker = talk && !talk.npcId
      ? campFolk.find(({ id }) => id === talk.travellerId) ??
        travellersOn(fieldMapId, world?.seed ?? '').filter(isGeneratedTraveller).find(({ id }) => id === talk.travellerId)
      : null;
    const talkFace = talk?.npcId === ENKIDU_ID ? ENKIDU_STRANGER
      : speaker?.look ? {
        id: `${fieldMapId}:${speaker.id}`, role: speaker.role, look: speaker.look,
        culture: speaker.culture, givenName: speaker.givenName
      } : null;
    const defaultRoad = expeditionAt(fieldMapId, standingOn);
    const departures = routes.filter(o => o.origin === standingOn && playableRoad(o));
    const usual = departures.find(o => playableRoad(o)?.id === defaultRoad?.id);
    const caravan = draftOffer?.origin === standingOn && draftOffer ? draftOffer
      : usual && !reason(usual,true) ? usual : departures.find(o => !reason(o,true)) ?? usual ?? departures[0];
    const canResume = underway(expeditionTravel.trip) &&
      expeditionAt(fieldMapId, standingOn, expeditionTravel.trip.id)?.id === expeditionTravel.trip.id;
    return [
      ...(canCommission ? [{ id: 'commission', label: 'University commission', mark: '✦',
        blocked: null, onDo: () => setBriefing(true) }] : []),
      ...(soma?.actions ?? []),
      ...(commissionNotice ? [{ id: 'commission-notice', label: 'University dispatch', mark: '✦', blocked: null,
        onDo: () => setArrivalPage({ title: 'A second commission',
          body: 'Does true Soma still grow above the foothills? Take the Meru train and walk north from the station to Base Camp. Open the University commission there.',
          closing: 'Bring a water skin and one prepared meal for each walker. Leave the Scar alone.' }) }] : []),
      ...(!presentationBlocked && !happening && !standingOn && !dark && world && arrival &&
        frillSign(fieldMapId,world.seed,world.tiles[arrival.at.y]![arrival.at.x]!) ? [{
        id:'observe-frill',label:'Observe Frilled Shringasaurus from a distance',mark:'◉',
        blocked:collection[frilled.id] ? 'Already in the collection.' : null,
        onDo:observeFrill
      }, {
        id:'frill',label:'Frilled Shringasaurus holding ground · Approach · Injury risk',mark:'⚠',blocked:null,
        onDo:()=>{if(!encountersBlocked.current)EventBus.emitEvent('field-challenge','territory');}
      }] : []),
      ...(regionReady && arrival && !standingOn && !riding && !dark && dockHeight!=='peek' && satchel[ARROWS] ? [{
        id:'bow-drill-field',label:'Face charging target',mark:'➶',blocked:null,
        onDo:()=>{EventBus.emitEvent('field-challenge',undefined);}
      }] : []),
      ...(journeyFlags.current.includes(WOUND) ? [{
        id:'recover-bow',label:'Recover with medicine or food',mark:'+',blocked:recover(satchel)?null:'Prepare food or medicine in Workshop.',
        onDo:()=>{
          const next=recover(latest.current.satchel);
          if(!next || !journeyFlags.current.includes(WOUND)) return;
          journeyFlags.current=journeyFlags.current.filter(f=>f!==WOUND);
          latest.current.satchel=next;
          setSatchel(next);
          flushJourney.current();
        }
      }] : []),
      ...(atPassengerEntrance || routes.some(o => o.mode === 'rail' && o.origin === standingOn) ? [{
        id: 'rail-station',
        label: 'Enter passenger station',
        mark: '🚂',
        blocked: reason(routes.find(o => o.mode === 'rail')!, true) ?? null,
        onDo: () => {
          const rail = routes.filter(o => o.mode === 'rail');
          const station = fieldMapId === 'field_map_aravali' ? rail.at(-1) : rail[0];
          if (station) inquire(station);
        }
      }] : []),
      ...(caravan && !canResume ? [{
        id: 'prepare-caravan', label: 'Travel from here', mark: '☀', blocked: reason(caravan, true) ?? null,
        onDo: () => inquire(caravan)
      }] : []),
      ...(rangeAtGate(fieldMapId, standingOn) || canResume ? [{
        id: 'archery-ground',
        label: canResume ? 'Resume expedition' : dark ? 'Wait for first light' : 'Enter Archery Ground',
        detail: !canResume && dark ? closure : undefined,
        mark: '➶',
        blocked: null,
        onDo: () => {
          if (canResume) void expeditionTravel.prepare();
          else if (dark && standingOn) setWait({ id: crypto.randomUUID(), place: standingOn });
          else EventBus.emitEvent('enter-archery', { seed, party: expedition.current });
        }
      }] : []),
      ...(!protectedSite && (!meruField(fieldMapId) || takeable) ? [{
        id: 'take',
        label: gesture ? GESTURE_VERB[gesture] : 'Take what is here',
        detail: takeable ?? undefined,
        mark: gesture === 'stalk' ? '🐾' : gesture === 'work' ? '⛏' : '❀',
        blocked: takeable ? cannotStalk : 'Nothing on this ground to take.',
        key: 'E',
        onDo: pickUp
      } satisfies TileAction] : []),
      // **The talk row stands in the rest row's place while resting is refused for the daylight.**
      // People walk only by day, and by day this row can only ever say "there is daylight left" --
      // both rows are about what the hour is for. Measured on a 360-pixel phone with a busy tile,
      // the rail has room for two chips, and a fourth row ran off the bottom of the screen.
      ...(!overnightAllowed(fieldMapId, standingOn) || talk && !arrival?.canCamp
        ? []
        : [
      {
        id: 'rest',
        label: standingOn===CAVE_POI?CAVE_REST_LABEL:SHELTER_LABEL[shelter] ?? 'Stop for the night',
        detail: arrival?.fatigue ?? undefined,
        mark: <Suspense fallback={null}><ShelterMark shelter={shelter} /></Suspense>,
        // `canCamp` is the rules layer's answer, not this panel's guess -- resting is refused
        // in daylight because a night passed at noon is not a night.
        blocked: arrival?.canCamp ? null : 'Not yet -- there is daylight left.',
        key: 'R',
        // Through the same modal as everything else. Nothing is won and nothing can go wrong, so
        // it settles on its own -- but it is the same shape of act, and the night should look like
        // one rather than happening between two frames.
        onDo: () => {
          const camp = shelter === 'camp' && world && arrival
            ? encampmentOn(world, fieldMapId, fieldPlaced.current, arrival.day) : null;
          if (hospitalityOffer && camp && world && arrival && atCamp(camp, arrival.at) && campCanHost(world, camp, arrival.day) &&
              !journeyFlags.current.includes(hospitalityFlag(camp))) {
            cardOpenRef.current = true;
            setHappening({ event: hospitalityOffer(camp, fieldMapId) });
            return;
          }
          startRest(shelter);
        }
      } satisfies TileAction
          ]),
      // The line is one map's furniture, so the row only exists where there is a line. Every other
      // row here is about ground that exists everywhere; this one would be a permanent "there is no
      // railway" on three maps out of four, which teaches nothing.
      ...(lineOnThisMap
        ? [
            {
              id: 'ride',
              label: ride ? `Ride the ${ride.vehicle.name.toLowerCase()}` : 'Ride the line',
              detail: tramClosed ? 'The ostrich rests at night. The road is open.' : ride
                ? `${ride.tiles} tiles of rail, at a quarter of the walking.`
                : undefined,
              mark: '🚋',
              blocked: ride
                ? null
                : atTheFarEnd
                  ? 'You are at the far station. The line runs the other way.'
                  : onTheLine
                    ? world?.twinRegion ? 'Board at either city platform.' : 'Out on the span. The carriage calls at the islands.'
                    : 'Not on the line.',
              key: 'B',
              onDo: () => {
                if (!ride) return;
                const go = () => EventBus.emitEvent('ride', { to: ride.to });
                const first = firstRide(fieldMapId, ride.vehicle.id, journeyFlags.current);
                if (first) openFirst.current(first, 'The line', 'Board', go);
                else go();
              }
            } satisfies TileAction
          ]
        : []),
      ...(talk
        ? [
            {
              id: 'talk',
              label: talk.label,
              detail: talk.detail ?? undefined,
              mark: talkFace && StrangerFace
                ? <StrangerFace stranger={talkFace} size={22} variant="action" />
                : talk.npcId || talk.atCamp ? '💬' : '👣',
              // Never greyed: anybody in view can be called to, and they wait while you walk up.
              blocked: null,
              key: 'T',
              onDo: () => callTo.current(talk.travellerId)
            } satisfies TileAction
          ]
        : [])
    ];
  }, [
    commissionNotice, canCommission, protectedSite, underfoot,
    standingOn,
    seed,
    arrival,
    nodes,
    standing,
    pickUp,
    currentCreature,
    moment,
    world,
    talk,
    campFolk,
    hospitalityOffer,
    StrangerFace,
    fieldMapId,
    startRest,
    setHappening,
    routes, dark, regionReady, travellerStates, standingOn, pending, riding, presence, atPassengerEntrance,
    expeditionTravel.trip?.phase,
    expeditionTravel.trip?.id,
    expeditionTravel.prepare,
    collection, observeFrill, soma?.actions, satchel, challenge, dockHeight, presentationBlocked, happening
  ]);

  /**
   * A key for each thing you can do here.
   *
   * **Driven off `tileActions` rather than beside it**, so a key and a tap can never come to mean
   * different things -- including the blocked case: a hotkey for an action whose row says "there is
   * daylight left" does nothing, exactly as pressing the greyed row does. A second list of what the
   * keys do would be a second copy of the rules, and this codebase has paid for that kind of copy
   * before.
   *
   * E and R, because W A S D are the walk and the arrows are captured for it. They are also the
   * genre's own keys -- E interacts nearly everywhere -- and this game has no other letter bound.
   *
   * `keyboardOwnedByUi()` in `WorldScene` guards the walk the same way: searching the
   * album for a plant with an "a" in it used to walk the traveller across the map. A hotkey on the
   * document has exactly that hazard, so the check is repeated here rather than assumed.
   */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
      // A modal is open: it owns the keyboard, and Space is its own. Acting on the map underneath
      // something the player is reading is how a stray press loses a run.
      if (document.getElementById('root')?.inert || activity || stationOpen || soma?.vigilOpen || archeryOpen ||
        expeditionTravel.open || expeditionTravel.preparing) return;

      const wanted =
        e.code === 'KeyE'
          ? 'take'
          : e.code === 'KeyR'
            ? 'rest'
            : e.code === 'KeyB'
              ? 'ride'
              : e.code === 'KeyT'
                ? 'talk'
                : null;
      if (!wanted) return;
      const action = tileActions.find((a) => a.id === wanted);
      if (!action || action.blocked) return;
      e.preventDefault();
      action.onDo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tileActions, activity, stationOpen, soma?.vigilOpen, archeryOpen, expeditionTravel.open, expeditionTravel.preparing]);

  /**
   * Whether the player has been shown how to make something.
   *
   * Composed here rather than inside the panel or inside `crafting.ts`: knowing is a fact
   * about the journey, making is a fact about the satchel, and this is the one place that
   * holds both. Memoised on `progress.recipes` rather than on `progress`, because the panel
   * re-filters 72 recipes with it and every step of the walk changes `progress`.
   */
  const knowsRecipeHere = useCallback(
    (recipeId: string) => knowsRecipe(progress, recipeId),
    [progress.recipes]
  );

  /**
   * Make a thing, and remember having made it.
   *
   * `journey.craft` returns both halves for the same reason `hear` does: the satchel loses the
   * object the moment it is given away, and the keepsake at the end is built from what was
   * made rather than from what is still carried.
   */
  /**
   * The rungs of the last thing made, for the workshop to print.
   *
   * Held here rather than in the panel because the panel is not the thing that made it -- and a
   * log that lived in the panel would vanish the moment it closed, which is exactly when a player
   * wants to reread what just happened.
   */

  /**
   * The bench the workshop was opened at, or null for the whole thing.
   *
   * Set by the place's station board and cleared when the workshop closes, so walking up to a kiln
   * and pressing it opens the kiln rather than eighty-three recipes. A filter and never a gate --
   * `crafting.canMake` still decides what can actually be made.
   */
  const [atStation, setAtStation] = useState<Station | null>(null);


  /**
   * The event the player is in the middle of, if any, every one they have already had, and every
   * stranger an event has introduced them to.
   *
   * Held in refs because the bus handlers read them, and written to the save with the rest of
   * the journey -- both in the what-you-know half, so they survive the ground moving.
   */
  /**
   * Settling: which ground is being talked about, and a tick that moves whenever the homestead's
   * flags do, so everything reading them renders again. The flags themselves live in
   * `journeyFlags` with the rest of the journey's, and are saved with it.
   */
  const [homeTick, setHomeTick] = useState(0);
  const setHomeFlags = useCallback((next: string[]) => {
    journeyFlags.current = next;
    setHomeTick((n) => n + 1);
  }, []);

  openFirst.current = (first, title, verb, then) => {
    const happen = () => {
      if (!journeyFlags.current.includes(seenFlag(first))) setHomeFlags([...journeyFlags.current, seenFlag(first)]);
      then();
    };
    if (!firstsShown) {
      happen();
      return;
    }
    firstTaken.current = false;
    setFirstCard({ first, title, verb, then: happen });
  };

  /**
   * Asking Thrali for the boat, when there is anything to ask: here, today, and not lent yet. The
   * rule is `askAboutBoat`; this only turns its answer into a row in the conversation.
   */
  const boatAsk =
    talkingTo && arrival
      ? askAboutBoat({ fieldMapId, npcId: talkingTo, poiId: standingOn, day: arrival.day, flags: journeyFlags.current })
      : null;
  const askForBoat = boatAsk
    ? {
        label: 'Ask about a boat',
        onAsk: (): string | null => {
          if (boatAsk.kind === 'not-yet') return boatAsk.line;
          const { vehicle } = boatAsk.first;
          openFirst.current(boatAsk.first, 'A boat lent', 'Take the dugout', () => {
            if (!journeyFlags.current.includes(lentFlag(vehicle))) setHomeFlags([...journeyFlags.current, lentFlag(vehicle)]);
            EventBus.emitEvent('boat-lent', { vehicle });
          });
          return null;
        }
      }
    : null;

  /**
   * Asking a road's keeper about the road: how this map is left, said by somebody on it. The owner's
   * ask of 3 October 2026; the words are composed in `content/roadTalk.ts` from canon's names.
   */
  const roadAnswer = talkingTo ? aboutTheRoad(fieldMapId, talkingTo) : null;
  const askAboutRoad = roadAnswer ? { label: 'Ask about the road', onAsk: () => roadAnswer.line, hint: roadAnswer.hint } : null;
  const askForBust = talkingTo === 'npc_priest_kang'
    && !journeyFlags.current.includes('story:storyline_twin_kang_bust:unveiling')
    ? {label:'Ask about making the bust', onAsk:()=>{
      dispatch({type:'stop-talking'});
      return storyRef.current?.('arriving',standingOn,'storyline_twin_kang_bust')
        ? null : 'The work continues at the earthen workshop; return to the courtyard when the makers are ready.';
    }} : null;
  const asks = [askForBoat, askAboutRoad, askForBust].filter((a): a is NonNullable<typeof a> => a !== null);

  // Who is walking: Varuna and Mithra, and whoever has joined since. Read from the flags each render,
  // because a joining is a flag a story card's choice sets. See `walkers` in characters.ts.
  const roster = walkers(journeyFlags.current);

  /**
   * **The morning a camp pitches, the notes say so.** "Smoke to the north-east this morning, out past
   * the Eastern Field." One line, once per camp, where every other outcome in this game is told --
   * never a pop-up, and never a claim that something was generated. The smoke itself is on the map.
   */
  useEffect(() => {
    if (!regionReady || !world || !arrival) return;
    const camp = encampmentOn(world, fieldMapId, fieldPlaced.current, arrival.day);
    if (!camp || camp.from !== arrival.day) return;
    const flag = `smoke:${camp.id}`;
    if (journeyFlags.current.includes(flag)) return;
    journeyFlags.current = [...journeyFlags.current, flag];
    const near = camp.near ? poi(camp.near)?.name.replace(/^The /, 'the ') : null;
    setMemory(`Smoke to the ${bearingTo(arrival.at, camp.at)} this morning${near ? `, out past ${near}` : ''}, where nobody lives.`);
    // Once a day is enough to ask: the camp pitches at a day's turn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regionReady, arrival?.day, world, fieldMapId]);

  /**
   * The homestead as the place you stand in sees it: what it says, and the one thing to do next.
   *
   * **In the place panel, not the action rail**, because it is about this place and the rail holds
   * two chips on a small phone. Every refusal is a sentence, as the rail's are: why a holder will
   * not hear you yet, what a stage is short of. Asked of `content/homestead.ts` throughout.
   */
  /**
   * This map's road to settling, for the diary's lead section and the one "next" line in the notes.
   * Read off the save like the place panel's view below; see `content/settlingRoad.ts`.
   */
  const road = useMemo(() => {
    void homeTick;
    const facts = { finished: (id: string) => isComplete(progress, id), met: metStrangers.current };
    return settlingRoad(fieldMapId, homesteadOn(fieldMapId), {
      standing: howKnownOn(fieldMapId, facts),
      state: homesteadState(fieldMapId, journeyFlags.current),
      helpedHere: peopleOfMap.filter((id) => holdings.helped.includes(id)).length,
      carried: satchel
    });
  }, [homeTick, progress, fieldMapId, peopleOfMap, holdings, satchel]);

  /**
   * The first morning's one line, or null: after the opening, until the knife is made. Read off the
   * save each time, like everything the coach knows; see `content/coach.ts`.
   */
  const coach = useMemo(() => {
    if (!journeyFlags.current.includes('coach:on') || journeyFlags.current.includes('coach:done')) return null;
    const here = arrival ? `${arrival.at.x},${arrival.at.y}` : null;
    if (here && firstAt.current === null) firstAt.current = here;
    return coachLine({
      moved: here !== null && firstAt.current !== null && here !== firstAt.current,
      knows: (id) => progress.recipes.includes(id),
      made: (id) => progress.made.includes(id),
      carried: (id) => satchel[id] ?? 0
    });
  }, [arrival, progress, satchel, opening]);

  // What to do next, and where: the pointer, the events' lean, the next step and the Goals --
  // `useGuidance.ts`.
  const journeyGuide = useMemo(() => adventures({
    map: fieldMapId, here: standingOn, flags: journeyFlags.current, progress, pack: satchel,
    trip: activeExpedition.current, party, commission: commission.current, vigil: somaVigil.current,
    invited, regrouped: soma?.regrouped,
    lock: riding || pending || stationOpen || activity || happening || soma?.encounterBlocked
      ? 'Finish the current activity before switching.' : undefined
  }, tracking), [fieldMapId, standingOn, journeyFlags.current, progress, satchel, activeExpedition.current,
    party, commission.current, arrival, somaVigil.current, invited, soma, riding, pending, stationOpen,
    activity, happening, tracking, journeyEpoch]);
  const { current: thread, threads, lock } = journeyGuide;
  const { finding, guide, goalRows, coachGuide, pinAction, nextLine, trail, localRoutes, objectiveAction, bearing } = useGuidance({
    thread,
    footPassable: scene.current?.footPassable,
    mapOpen: interrupts.overworld,
    world,
    arrival,
    pinned: protectedSite ? null : pinned,
    setPinned,
    satchel,
    bench,
    nodes,
    homeTick,
    surveyVisits,
    journeyFlags,
    discovered,
    fieldPlaced,
    latest,
    fieldMapId,
    // Keep optional contacts on the map without prompting an uphill detour during extraction.
    hints: hints && !(commission.current && assessment(commission.current.log).returning),
    coach,
    peopleOfMap,
    progress,
    road,
    navigation,
    seenRevision,
    reported: travellerStates,
    nearby: nearbyTravellers,
    knows: knowsRecipeHere,
    onWorkshop: (recipeId) => {
      if (protectedSite) return;
      setWorkshopAt(recipeId);
      dispatch({ type: 'open-interrupt', which: 'workshop' });
    },
    onPlace: () => {
      dispatch({ type: 'show', surface: 'here' });
      if (!placeOpen) dispatch({ type: 'toggle-place' });
    },
    onReveal: () => {
      if (surface === 'progress' || surface === 'goals') dispatch({ type: 'show', surface: 'here' });
    }
  });

  const changeRecord = (tab: RecordTab) => {
    setReturningToGoals(false);
    setRelatedId(undefined);
    dispatch({ type: 'show', surface: recordSurface(tab) });
  };
  const relatedThread = threads.find(t => t.id === relatedId);
  const showGoals = (t?: Thread) => {
    setReturningToGoals(!!relatedThread);
    if (t && !lock) setTracking({ id: t.id });
    setRelatedId(undefined);
    dispatch({ type: 'show', surface: 'goals' });
  };
  const recordsGuide = {
    threads, current: thread, filter: relatedThread, lock, onContinue: showGoals, onAll: () => setRelatedId(undefined)
  };
  const tile = tileActions.find(a => a.id === thread?.action && !a.blocked);
  const immediate = activityBlocked || activity || happening || examining || challenge ? null : tile ? { label: tile.label, onDo: () => {
    dispatch({ type: 'show', surface: 'here' });
    tile.onDo();
  } } : thread?.action === 'place' && thread.target === standingOn ? { label: 'Open place', onDo: () => {
    dispatch({ type: 'show', surface: 'here' });
    if (!placeOpen) dispatch({ type: 'toggle-place' });
  } } : objectiveAction;
  const primary = thread && hints && (!coach || lock) ? {
    line: thread.line, action: { label: 'Goals', onDo: () => showGoals() }
  } : null;
  const goalCount = goalRows.length + threads.length;

  // The page a night closes on, and the morning after it. Read when asked rather than kept as state:
  // the night's card asks once as it settles. `tomorrowLine` reads the same two answers the dock does.
  const knowledgeNow = () => ({ progress, collection, flags: journeyFlags.current, met: metStrangers.current });
  daybook.current = {
    page: () => {
      const goal = goalOf(pinned);
      const pinnedWants = goal ? wanting(goal, satchel, bench, journeyFlags.current) : null;
      return {
        lines: dayLines(morning.current, knowledgeNow()),
        tomorrow: primary?.line ?? nextLine ?? tomorrowLine(pinnedWants, null)
      };
    },
    nightOver: () => {
      morning.current = readingOf(knowledgeNow());
    }
  };

  // The morning is over when the knife is made: the coach stands down and Uma's mat is pinned, so
  // the dock carries on where the hints stop.
  useEffect(() => {
    if (coach !== null || !journeyFlags.current.includes('coach:on') || journeyFlags.current.includes('coach:done')) return;
    if (!progress.made.includes('recipe_flint_knife')) return;
    journeyFlags.current = [...journeyFlags.current, 'coach:done'];
    setPinned((p) => p ?? MORNING_GOAL);
  }, [coach, progress]);

  // Building at a ground, the negotiation and the settlement page -- `useSettling.ts`.
  const { settling, negotiation, settlement } = useSettling({
    standingOn,
    fieldMapId,
    world,
    fieldPlaced,
    journeyFlags,
    metStrangers,
    progress,
    satchel,
    setSatchel,
    holdings,
    peopleOfMap,
    pinned,
    setPinned,
    homeTick,
    setHomeFlags,
    setHappening,
    dispatch
  });

  // Tell the scene what stands, whenever it changes and whenever a map is drawn.
  useEffect(() => {
    void homeTick;
    if (!world) return;
    const homestead = homesteadOn(fieldMapId);
    const state = homesteadState(fieldMapId, journeyFlags.current);
    const ground = homestead?.grounds.find((g) => g.id === state.ground) ?? null;
    const standing = homestead && ground && groundAgreed(ground, state);
    EventBus.emitEvent('homestead-changed', {
      poiId: standing ? ground!.at : null,
      stage: standing ? stagesBuilt(homestead!, state) : 0
    });
  }, [world, fieldMapId, homeTick]);

  /** Settle a question. The player may be wrong, and nothing here tells them so. */
  const settle = useCallback(
    (questionId: string, index: number) => setProgress((p) => answer(p, questionId, index)),
    []
  );

  const replayOrigin = `${window.location.origin}${window.location.pathname}`;
  const replayUrl = world ? `${replayOrigin}?seed=${encodeURIComponent(world.seed)}` : null;

  const discoveriesFeedback = useDiscoveryNotices(progress, `${seed}:${journeyEpoch}`,
    Boolean(talkingTo || happening || activity || atTheDoor || titleUp || opening || arrivalPage || firstCard || Object.values(interrupts).some(Boolean)) || surface !== 'here');
  useEffect(()=>{latest.current.activityOpen=Boolean(activity);},[activity]);
  const notice = discoveriesFeedback.notice;
  const readDiscovery = () => {
    if (!notice) return;
    // Give the modal a lasting return target: the notice is acknowledged and disappears.
    recordsRef.current?.focus();
    setTargetDiscoveryId(notice.id);
    discoveriesFeedback.acknowledge(notice);
    dispatch({ type: 'show', surface: 'progress' });
  };

  // Tell the scene how much of the canvas the overlays are covering, so the camera can keep the
  // traveller somewhere they can be seen. React is the only side that knows this — it renders them.
  //
  // Measured rather than derived: the CSS already decides where the panels go, and re-implementing
  // those breakpoints here would be a second copy of the rules waiting to disagree with the first.
  // Only the field notes float over the map now. The travel log used to as well, in two
  // different shapes -- a side panel in landscape, a bottom sheet in portrait -- and telling
  // those apart by measuring its width, then deciding which edge it covered, was most of what
  // this effect did. Retiring the panel retires the arithmetic with it.
  // **The dock is what covers the bottom now, not the notes.** Measuring `.journal` was right when
  // it was the only thing down there; it is one of two occupants of a slot today, so standing in a
  // place would have reported nothing covering the map and let the camera centre the traveller
  // underneath the panel they were reading.
  // Keep Records over the same dock, including its camera inset and any exchange in progress.
  const fieldDockOpen = surface === 'here' || (surface !== null && ui.underRecords === 'here');
  const hasNotes = Boolean(arrival) && fieldDockOpen;
  useEffect(() => {
    const stage = document.querySelector('.stage');
    if (!stage) return;

    const report = () => {
      const bounds = stage.getBoundingClientRect();
      const notes = stage.querySelector('.field-dock')?.getBoundingClientRect();

      EventBus.emitEvent('viewport-insets', {
        right: 0,
        bottom: notes ? Math.round(bounds.bottom - notes.top) : 0
      });
    };

    report();
    const observer = new ResizeObserver(report);
    observer.observe(stage);
    const dock = stage.querySelector('.field-dock');
    if (dock) observer.observe(dock);
    window.addEventListener('orientationchange', report);

    // And again once the scene exists. Phaser boots asynchronously, so the first report can go out
    // before `WorldScene.create` has subscribed — the message is sent, nobody is listening, and the
    // camera spends the session behaving as though nothing were covering it.
    EventBus.onEvent('world-ready', report);

    return () => {
      observer.disconnect();
      window.removeEventListener('orientationchange', report);
      EventBus.offEvent('world-ready', report);
    };
    // Re-run when the notes appear or disappear, so the observer watches the current set.
  }, [hasNotes]);

  const exportJournal = useCallback(async (format: 'md' | 'png') => {
    if (!world) return;
    const { exportTravelLog } = await import('./exportJournal');
    await exportTravelLog(world, { discovered: arrival?.discovered ?? 0, collection, reachedLandmark: reached, progress },
      replayOrigin, format);
  }, [world, arrival?.discovered, collection, reached, progress, replayOrigin]);
  const exportText = () => { void exportJournal('md'); };
  const exportImage = () => { void exportJournal('png'); };

  if (fieldSessionFailed) return <RecoveryScreen seed={seed} />;

  return (
    // The stage is the viewport. The canvas fills it and everything else floats on top, which is
    // why nothing here scrolls and there is no page chrome left to scroll past.
    // `data-traveller` is who the *scene* says it is drawing, not who was asked for. It is a
    // readout rather than a control, and it exists because a browser test otherwise cannot tell a
    // working picker from a highlighted button -- see `e2e/travellers.spec.ts`.
    <JourneySeed.Provider value={seed}>
    <div className="stage notebook-settings" data-trail={fieldSession ? true : undefined} data-reading-size={readingSize} data-traveller={drawn} data-bow={challenge ? true : undefined} data-archery={archeryOpen || undefined} data-expedition={(!archeryOpen && expeditionTravel.open) || expeditionTravel.preparing || undefined}>
      {/* The scene mounts only once the door is open. Booting it behind the door and hiding it
          would spend a second of loading nobody asked for, and would make "start a new walk" a
          restart of something already running rather than a beginning. */}
      {!atTheDoor && PhaserGame && (
        <PhaserGame
          seed={seed}
          discovered={bootSoma.current && bootSoma.current.map !== initialJourney.current.fieldMapId
            ? initialJourney.current.somaFog?.[bootSoma.current.map] ?? [] : initialJourney.current.discovered}
          travelled={initialJourney.current.travelled}
          lent={lentVehicles(initialJourney.current.flags ?? [])}
          fieldMapId={bootFieldMap.current}
          characterId={bootSomaParty ? somaController(characterId) : characterId}
          arrivalPoi={caravanOrigin.current?.poi ?? bootSoma.current?.poi}
        />
      )}
      {challenge && <Suspense fallback={<p role="status">Preparing the bow…</p>}>
        <BowChallenge site={challenge} recorded={!!collection[frilled.id]}
          record={observeFrill} stock={satchel[ARROWS] ?? 0} injured={journeyFlags.current.includes(WOUND)}
          spend={()=>{
            const before=latest.current.satchel;
            if(!before[ARROWS]) return false;
            latest.current.satchel=removeStock(before,ARROWS);
            if(!flushJourney.current()){latest.current.satchel=before;return false;}
            setSatchel(latest.current.satchel);
            return true;
          }}
          hurt={()=>{
            if(!journeyFlags.current.includes(WOUND)){
              journeyFlags.current=[...journeyFlags.current,WOUND];
              flushJourney.current();
            }
          }}
          close={()=>{challenge.close();setChallenge(undefined);}} />
      </Suspense>}
      {archeryOpen && !expeditionTravel.preparing && <Suspense fallback={null}>
        <ArcheryControls roadside={expeditionTravel.open} view={archeryView} seed={seed} party={party} updateParty={updateParty}
          prepareExpedition={!expeditionTravel.open && expeditionAt(fieldMapId, standingOn) && !expeditionAt(fieldMapId, standingOn)?.corridor ? () => void expeditionTravel.prepare() : undefined} />
      </Suspense>}
      {expeditionTravel.preparing && expeditionTravel.trip && <Suspense fallback={<p role="status">Opening caravan preparation…</p>}>
        <ExpeditionPreparation waiting={waitButton(draftOffer)} blocked={!!draftOffer && !!reason(draftOffer)} expedition={expeditionTravel} satchel={satchel} party={party} seed={seed} />
      </Suspense>}
      {expeditionTravel.landingReady && <Modal open label="End of the road" onClose={() => expeditionTravel.reset(expeditionTravel.trip)}>
        <section className="diary menu-sheet folio-compact">
          <h2>{poi(expeditionTravel.trip!.destination)?.name}</h2>
          <button className="offer" onClick={expeditionTravel.arrive}>Enter {expeditionTravel.landingName}</button>
          <button className="offer" onClick={expeditionTravel.reviewRoad}>Review return route</button>
        </section>
      </Modal>}
      {expeditionTravel.open && !archeryOpen && <Suspense fallback={null}>
        <ExpeditionTravelControls observed={!!collection[frilled.id]} observe={observeFrill} minute={minute} onArrive={expeditionTravel.arrive} trip={expeditionTravel.trip} view={expeditionTravel.view} onRecover={expeditionTravel.recover} />
      </Suspense>}
      {wait && <Suspense fallback={null}><WaitCard place={wait.place} minute={minute} offer={wait.offer}
        returned={!!wait.returned} error={wait.error} confirm={advanceWait}
        leave={() => { setWait(undefined); setInquiry(undefined); expeditionTravel.leaveDraft(); }}
        resume={() => {
          setWait(undefined);
          if (wait.returned && wait.offer && !reason(wait.offer)) {
            setInquiry(undefined);
            if (draftOffer) expeditionTravel.leaveDraft();
            dispatch({ type: 'talk-to', npcId: wait.offer.organizer });
          }
        }} /></Suspense>}
      {inquiry && !wait && PersonPortrait && TravelParty && <Modal open label="Prepare journey" onClose={() => {
        if (loadingRoadRef.current) return;
        setRoadLoadError(false);
        setInquiry(undefined);
      }}>
        <section className="diary menu-sheet folio-compact journey-inquiry">
          <PersonPortrait person={npc(inquiry.organizer)!} size={80} />
          <h2>{npc(inquiry.organizer)?.name} · {poi(inquiry.origin)?.name}</h2>
          <p>{reason(inquiry) ? poi(inquiry.origin)?.arrival : inquiry.mode === 'rail'
            ? poi(inquiry.origin)?.arrival : roadBetween(inquiry.from, inquiry.to)?.keeper.line}</p>
          {inquiry.mode === 'rail' && <label>Destination <select value={inquiry.to}
            onChange={e => setInquiry(routes.find(o => o.mode === 'rail' && o.to === e.target.value))}>
            {routes.filter(o => o.mode === 'rail').map(o => <option key={o.to} value={o.to}>{poi(o.landing)?.name}</option>)}
          </select></label>}
          {localRoads.length > 0 && <label>Destination <select disabled={loadingRoad} value={inquiry.to}
            onChange={e => setInquiry(localRoads.find(o => o.to === e.target.value && !reason(o,true)))}>
            {[...new Set(localRoads.map(o => o.to))].map(to => <option key={to} value={to}
              disabled={!localRoads.some(o => o.to === to && !reason(o,true))}>{fieldMap(to)?.name}</option>)}
          </select></label>}
          {services.length > 1 && <fieldset><legend>Transport</legend>{services.map(o =>
            <label key={o.vehicle}><input type="radio" name="vehicle" checked={o.vehicle === inquiry.vehicle}
              disabled={loadingRoad || !!reason(o,true)} onChange={() => setInquiry(o)} />
              {o.vehicle === 'vehicle_ox_cart' ? 'Private Gorur Gari' : 'Public Elephantbird'} {reason(o,true)}</label>)}</fieldset>}
          <p>To {poi(inquiry.landing)?.name} · {fieldMap(inquiry.to)?.name}</p>
          <p>{playableRoad(inquiry) ? 'Bring a meal for each traveller, a water skin and a reed mat.' :
            inquiry.mode === 'rail' ? 'Check the timetable and walk to your coach door. Choose Soma boarding for a prepared expedition. Ordinary travel earns no expedition credit.' : 'Passenger service · no camping kit required.'}</p>
          <TravelParty seed={seed} party={party} update={updateParty} capacity={vehicles.find(v => v.id === inquiry.vehicle)?.capacity ?? 0}
            caravan={!!playableRoad(inquiry)} satchel={satchel} locked={expeditionLocksParty(expeditionTravel.trip) ||
              (regionalExpedition(activeExpedition.current) && activeExpedition.current.phase !== 'returned')} />
          <p>{reason(inquiry)}</p>{!loadingRoad && waitButton(inquiry)}
          {loadingRoad && <p role="status">Checking the caravan route and saved provisions…</p>}
          {!loadingRoad && roadLoadError && <p role="status">Could not open caravan preparation. Check that you are at the departure point and try again.</p>}
          <button className="offer" disabled={loadingRoad || !!reason(inquiry, !!playableRoad(inquiry))} onClick={() => confirm(inquiry)}>
            {inquiry.mode === 'rail' ? 'Walk to platform' : playableRoad(inquiry) ? 'Load caravan' : 'Confirm departure'}
          </button>
          <button className="offer" disabled={loadingRoad} onClick={() => { setRoadLoadError(false); setInquiry(undefined); }}>Back</button>
        </section>
      </Modal>}
      {pending && pending.phase !== 'active' && regionReady && !titleUp && !opening &&
        <Suspense fallback={null}><LocationCard minute={minute} passage={pending} now={travelledRef.current} onContinue={() => continuePassage(pending)} /></Suspense>}
      {stationOpen && <Suspense fallback={<Modal open label="Passenger station" onClose={() => setStationOpen(undefined)}>
        <p role="status">Opening the station…</p>
      </Modal>}>
        <RailStation somaState={{ activeExpedition: activeExpedition.current, flags: journeyFlags.current, progress,
          satchel, expeditionParty: party, somaVigil: somaVigil.current }} regrouped={!!soma?.regrouped} intended={intended} id={stationOpen} seed={seed} character={characterId} party={party} journal={npcAppearances.current}
          onClose={() => setStationOpen(undefined)}
          clockOrigin={railClockOrigin.current!} travelled={travelledRef.current} beforeBoard={() => stationLanding.current?.id === stationOpen &&
            routes.some(o => o.mode === 'rail' && o.to === intended && !reason(o)) && flushJourney.current()}
          onBoarded={() => { leavingForTrain.current = true; window.location.reload(); }}
          reviewHref={import.meta.env.DEV ? `?${new URLSearchParams({ rail: 'review', seed, station: stationOpen })}` : undefined} />
      </Suspense>}
      {!atTheDoor && (!world || !arrival) && <p role="status">Opening the map…</p>}

      {journey && fieldMap(journey.from) && fieldMap(journey.to) && (
        <Suspense fallback={<Modal open label="The road" onClose={stepDown}><p role="status">Taking the road…</p></Modal>}>
        <Journey
          from={fieldMap(journey.from)!}
          to={fieldMap(journey.to)!}
          road={journey.road}
          first={journey.first && !pending}
          roll={(salt) => tileHash(seed, 0, 0, `${journey.road.art}:${salt}`)}
          onDone={stepDown}
        />
        </Suspense>
      )}

      {opening && fieldMap(fieldMapId)?.prologue && (
        <Suspense fallback={null}>
          <Opening prologue={fieldMap(fieldMapId)!.prologue!} onDone={() => setOpening(false)} />
        </Suspense>
      )}

      {titleUp && OPENING_PROLOGUE && (
        <Suspense fallback={null}>
        <Opening
          prologue={titleUp === 'first' ? (fieldMap(bootFieldMap.current)?.prologue ?? OPENING_PROLOGUE) : OPENING_PROLOGUE}
          title={titleUp}
          onDone={() => {
            if (titleUp === 'first') openingPlayed.current = true;
            setTitleUp(null);
          }}
        />
        </Suspense>
      )}

      <FrontDoor
        open={atTheDoor && !(titleUp && OPENING_PROLOGUE)}
        canContinue={hasBegun(initialJourney.current)}
        resetNotice={resetNotice}
        seed={seed}
        characterId={characterId}
        roster={roster}
        onChoose={chooseCharacter}
        onContinue={() => setAtTheDoor(false)}
        leftOff={
          atTheDoor && hasBegun(initialJourney.current)
            ? leftOffLines({
                fieldMapId,
                pinned: (() => {
                  const goal = goalOf(initialJourney.current.pinned);
                  return goal ? wanting(goal, initialJourney.current.satchel, bench, initialJourney.current.flags ?? []) : null;
                })(),
                flags: initialJourney.current.flags ?? [],
                progress: initialJourney.current.progress
              })
            : []
        }
        onBegin={() => {
          // **Starting over clears the save first.** `generate` reloads whatever the seed has
          // stored, so on a seed already walked "start a new walk" kept the old progress, satchel
          // and flags -- the opposite of what the door's second press promises.
          // **A new walk is a new world** (the owner, 4 October 2026): starting over rolls a fresh
          // seed rather than wiping this one. Setting out for the first time keeps the seed the visit
          // arrived on -- a random one, or the one a shared link carried.
          if (meruField(committedMap.current) && !meruReviewEnabled()) {
            setAtTheDoor(false);
            setMemory('Return to The Rail-Head before starting another journey.');
            return;
          }
          const next = hasBegun(initialJourney.current) ? freshSeed() : seed;
          if (next !== seed) flushJourney.current();
          clearJourney(next);
          generate(next);
          // A new walk starts where the address asks, else on the opening map -- never on the map
          // the old walk ended on.
          const map = fieldMapFromUrl();
          caravanOrigin.current = undefined;
          bootSoma.current = undefined;
          bootFieldMap.current = map;
          setFieldMapId(map);
          const prologue = fieldMap(map)?.prologue ?? null;
          if (prologue) {
            // **Among the people, not on a tile the generator picked**: the opening ends at the
            // kilns, so the walk begins there. Written as `?at=`, which the scene reads as it boots.
            const url = new URL(window.location.href);
            const start = arrivalPoint(map);
            if (start && !url.searchParams.has('at')) url.searchParams.set('at', start);
            window.history.replaceState(null, '', url);
            journeyFlags.current = ['opening:seen', 'coach:on'];
            // Not twice in one visit: a first walk has just watched it, before the door.
            if (url.searchParams.get('opening') !== 'skip' && !openingPlayed.current) setOpening(true);
          }
          setAtTheDoor(false);
        }}
      />

      {/* The bar and the satchel strip stack together in the top-left. The strip is always on
          screen because every other decision is read against it -- see the note at the top of
          `SatchelStrip` -- and it flows under the bar rather than sitting at a fixed offset,
          because the bar wraps to two rows on a narrow phone. */}
      {/* The canvas is attached before Phaser reports the first tile. Controls that can open
          activities must wait for that tile so a click has a place to act on. */}
      <div className="controls-stack">
      {!atTheDoor && world && arrival && Controls && SatchelStrip && <>
      <Controls
        fieldMapId={fieldMapId}
        seed={seed}
        onGenerate={generate}
        characterId={characterId}
        onCharacter={chooseCharacter}
        metCount={size(collection)}
        diaryCount={diaryCount(progress)}
        recordsRef={recordsRef}
        recordsOpen={surface === 'progress' || surface === 'goals' || surface === 'collection' || surface === 'people'}
        // Opens on the journey, which is the one a player is more often coming back to -- the
        // album is browsed and the diary is worked. Toggling closes whichever is showing.
        onOpenRecords={() => {
          setTargetDiscoveryId(null);
          dispatch({
            type: 'toggle',
            surface: surface === 'collection' ? 'collection' : 'progress'
          });
        }}
        carryCount={distinct(satchel)}
        offeredHere={offeredHere(bench, knowsRecipeHere).length}
        onOpenWorkshop={protectedSite ? undefined : () => dispatch({ type: 'open-interrupt', which: 'workshop' })}
        onOpenOverworld={() =>
          dispatch({
            type: interrupts.overworld ? 'close-interrupt' : 'open-interrupt',
            which: 'overworld'
          })
        }
        notesOpen={surface === 'here'}
        onToggleNotes={() => dispatch({ type: 'toggle', surface: 'here' })}
        satchelRibbon={satchelRibbon}
        onToggleSatchelRibbon={() => dispatch({ type: 'toggle-satchel-ribbon' })}
        hints={hints}
        onToggleHints={() => setHints((h) => !h)}
        roster={roster}
        placeName={standingPlace?.name ?? null}
        placeOpen={placeOpen}
        onRecoverExpedition={soma?.recover ?? (
          expeditionTravel.trip?.phase === 'recovery' ? expeditionTravel.recover : undefined)}
        onTogglePlace={() => dispatch({ type: 'toggle-place' })}
      />
        {satchelRibbon && (!protectedSite || distinct(satchel) > 0) && (
          <SatchelStrip
            satchel={satchel}
            onOpen={() => dispatch({ type: 'open-interrupt', which: 'satchel' })}
            onHide={() => dispatch({ type: 'toggle-satchel-ribbon' })}
          />
        )}
      </>}
      {briefing && canCommission && <Suspense fallback={null}><CommissionSheet trip={commission.current}
        party={party} pack={satchel} rungs={progress.rungs} onClose={() => setBriefing(false)}
        form={() => updateParty({ type: 'form' })} choose={takeCommission} /></Suspense>}
      {fieldSession && !meruReviewEnabled() && (fieldMapId === MERU_MAP || fieldMapId === SOMA_EXPEDITION.origin.map) &&
        <Suspense fallback={null}><SomaSession key={journeyEpoch} actions={somaActions} report={setSoma}
          ready={!atTheDoor && !titleUp && Boolean(arrival)} satchel={satchel} party={party}
          world={world} map={fieldMapId} poi={standingOn} fieldVisible={surface === 'here' && !talkingTo}
          scope={{ record: activeExpedition, party: expedition, flags: journeyFlags, fog: somaFog, vigil: somaVigil, latest,
            discovered, travelled: travelledRef, flush: flushJourney, crossing, characterId, seed,
            inFlight: somaInFlight, onSatchel: setSatchel, onDiary: setDiaryEvents, onRegion: setFieldMapId,
            formParty: () => { updateParty({ type: 'form' }); }, onFailure: setMemory }} />
        </Suspense>}
      </div>

      {/* One door, three tabs. The panels are unchanged -- each keeps its own escape handling and
          focus behaviour, because they were right before this and consolidating surfaces is not a
          licence to rewrite them. The strip renders into each panel's own `tabs` slot rather than
          floating over it: both draw a full-screen veil, so anything positioned above the page
          sits underneath them. */}
      {surface === 'progress' && <Suspense fallback={<Modal open label="Field diary" onClose={() => dispatch({ type: 'close' })}>
        <p role="status">Opening diary…</p><button type="button" className="folio-stone" data-stone="slate" onClick={() => dispatch({ type: 'close' })}>Close</button>
      </Modal>}>
      <Progress
        readingSize={readingSize}
        onReadingSize={setReadingSize}
        roadNotes={arrival && world ? {
          hint: arrival.hint,
          whereNext: arrival.whereNext,
          atLandmark: arrival.atLandmark,
          revealed: arrival.discovered,
          total: world.width * world.height
        } : null}
        guide={recordsGuide}
        targetDiscoveryId={targetDiscoveryId}
        tabs={
          <Suspense fallback={null}><RecordTabs
            tab="journey"
            onTab={changeRecord}
            journeyCount={diaryCount(progress)}
            metCount={size(collection)}
            peopleCount={met(progress).length}
            goalCount={goalCount}
            onExportImage={exportImage}
            onExportText={exportText}
            replayUrl={replayUrl}
          /></Suspense>
        }
        progress={progress}
        diaryEvents={diaryEvents}
        open={surface === 'progress'}
        onClose={() => { setRelatedId(undefined); setTargetDiscoveryId(null); dispatch({ type: 'close' }); }}
        onAnswer={settle}
        onOpenKit={() => dispatch({ type: 'open-interrupt', which: 'kit' })}
      />
      </Suspense>}

      {surface === 'goals' && <Suspense fallback={<Modal open label="Goals" onClose={() => dispatch({ type: 'close' })}><p role="status">Opening goals…</p></Modal>}>
        <GoalsPanel
          open
          rows={goalRows}
          journey={journeyGuide} returning={returningToGoals} track={setTracking} immediate={immediate} bearing={bearing}
          onRelated={(id) => { setRelatedId(id); dispatch({ type: 'show', surface: 'progress' }); }}
          road={road}
          canEnd={discoveries.some((d) => isComplete(progress, d.id))}
          onEnding={() => dispatch({ type: 'open-interrupt', which: 'ending' })}
          onClose={() => dispatch({ type: 'close' })}
          tabs={<RecordTabs
            tab="goals"
            onTab={changeRecord}
            journeyCount={diaryCount(progress)} metCount={size(collection)} peopleCount={met(progress).length}
            goalCount={goalCount} onExportImage={exportImage} onExportText={exportText}
            replayUrl={replayUrl}
          />}
        />
      </Suspense>}

      {CollectionPanel && <CollectionPanel
        tabs={
          <Suspense fallback={null}><RecordTabs
            tab="collection"
            onTab={changeRecord}
            journeyCount={diaryCount(progress)}
            metCount={size(collection)}
            peopleCount={met(progress).length}
            goalCount={goalCount}
            onExportImage={exportImage}
            onExportText={exportText}
            replayUrl={replayUrl}
          /></Suspense>
        }
        collection={collection}
        open={surface === 'collection'}
        onClose={() => dispatch({ type: 'close' })}
        canAsk={canon.lore}
      />}

      {PeoplePanel && <PeoplePanel
        tabs={
          <Suspense fallback={null}><RecordTabs
            tab="people"
            onTab={changeRecord}
            journeyCount={diaryCount(progress)}
            metCount={size(collection)}
            peopleCount={met(progress).length}
            goalCount={goalCount}
            onExportImage={exportImage}
            onExportText={exportText}
            replayUrl={replayUrl}
          /></Suspense>
        }
        progress={progress}
        strangers={metStrangers.current}
        open={surface === 'people'}
        onClose={() => dispatch({ type: 'close' })}
      />}

      {FieldKit && <FieldKit
        progress={progress}
        open={interrupts.kit}
        onClose={() => dispatch({ type: 'close-interrupt', which: 'kit' })}
        canResearch={canon.lore}
      />}

      {SatchelPanel && <SatchelPanel
        satchel={satchel}
        onUse={useCarried} flags={journeyFlags.current}
        onPrepare={task => setSatchel(s => prepareStock(s,task,journeyFlags.current))}
        open={interrupts.satchel}
        onClose={() => dispatch({ type: 'close-interrupt', which: 'satchel' })}
      />}

      {WorkshopPanel && <WorkshopPanel
        onPrepare={task => setSatchel(s => prepareStock(s,task,journeyFlags.current))}
        satchel={satchel}
        bench={bench}
        knows={knowsRecipeHere}
        onMake={makeHere}
        lastMade={lastMade}
        made={progress.made}
        station={atStation}
        fieldMapId={fieldMapId}
        // What this ground gives, walked once per world and only when the workshop opens.
        ground={interrupts.workshop && world ? groundOf(world) : null}
        pinned={pinned}
        onPin={setPinned}
        focus={workshopAt}
        flags={journeyFlags.current}
        open={!protectedSite && interrupts.workshop}
        onClose={() => {
          setAtStation(null);
          setWorkshopAt(null);
          dispatch({ type: 'close-interrupt', which: 'workshop' });
        }}
      />}

      {/* The negotiation at a ground, while one is open: a new ground starts a new conversation. */}
      {Negotiation && negotiation && <Negotiation key={negotiation.ground.id} {...negotiation} />}

      {interrupts.ending && <Suspense fallback={<Modal open label="If you stopped here"
        onClose={() => dispatch({ type: 'close-interrupt', which: 'ending' })}><p role="status">Opening the last page…</p></Modal>}>
      <Ending
        progress={progress}
        settlement={settlement}
        open={interrupts.ending}
        onClose={() => dispatch({ type: 'close-interrupt', which: 'ending' })}
      />
      </Suspense>}

      {/* The activity, while one is running: `useActivity` hands over everything the card needs. */}
      {ActivityModal && activityCard && <ActivityModal {...activityCard} />}

      {/* Something that happened to you, as opposed to something you did. There are no events
          authored yet, so this never mounts -- the path is live so the first one needs no wiring.
          It sits beside the activity card because it *is* the activity card's furniture; see
          `EventCard.tsx` for why that reuse is the point rather than a shortcut. */}
      {/* **The landmark's page comes first.** A card can open on the very step that reaches the
          landmark -- the scene says where you stand, a camp beside it asks for its welcome, and
          only then says you have arrived -- and it sat on top of the journey's end. So a card waits
          while the page is up, and comes back when it is closed; `pageOpenRef` stops a new one. */}
      {EventCard && eventCard && !arrivalPage && <EventCard {...eventCard} />}
      {EventCard && firstCard && (
        <EventCard
          event={firstEvent(firstCard.first, firstCard.title, firstCard.verb)}
          holds={[]}
          onChoose={() => {
            firstTaken.current = true;
          }}
          onClose={() => {
            const card = firstCard;
            setFirstCard(null);
            if (firstTaken.current) card.then();
          }}
        />
      )}

      {Overworld && <Overworld
        current={fieldMapId}
        progress={progress}
        met={metStrangers.current}
        standingOn={standingOn}
        trail={trail}
        localRoutes={localRoutes.length ? localRoutes : undefined}
        open={interrupts.overworld}
        routes={destination => routeButtons(routes.filter(o => o.to === destination))}
        onTravel={destination => {
          const option = routes.find(o => o.to === destination && !reason(o, true));
          if (option) inquire(option);
        }}
        onClose={() => dispatch({ type: 'close-interrupt', which: 'overworld' })}
      />}

      {/* One surface, two layers: the notes are the floor, a place sits over them, and canon
          is a section inside the notes rather than a panel of its own. */}
      {talkingTo && ConversationWindow && <ConversationWindow label="Conversation" onClose={() => dispatch({ type: 'stop-talking' })}>
        <section className="activity-card"><NarrativePaper>
          <Suspense fallback={<p role="status">Opening conversation…</p>}>
            {routeButtons(routes.filter(o => o.organizer === talkingTo))}
            <Conversation key={talkingTo} npcId={talkingTo} flags={journeyFlags.current}
              progress={progress} satchel={satchel} traits={travellerTraits} onListen={listen}
              onClose={() => dispatch({ type: 'stop-talking' })} asks={asks}
              somaInvitation={soma?.invitation} shareSomaNotes={soma?.shareNotes ? () => {
                dispatch({ type: 'stop-talking' });
                soma.shareNotes?.();
              } : undefined} />
          </Suspense>
        </NarrativePaper></section>
      </ConversationWindow>}

      {Here && <Here
        open={fieldDockOpen}
        activityStatus={soma?.campStatus}
        compactRail={soma?.compactRail}
        location={standingPlace ? { id: standingPlace.id, name: standingPlace.name } : undefined}
        height={dockHeight}
        onHeight={() => dispatch({ type: 'dock-toggle' })}
        notes={{
          entry: arrival?.entry ?? null,
          surroundings: arrival?.surroundings ?? '',
          fatigue: arrival?.fatigue ?? null,
          dusk: arrival?.dusk ?? null,
          memory,
        }}
        sky={skyPhase === null ? null : { phase: skyPhase, weather: moment?.weather }}
        discoveryNotice={notice ? { change: notice, remaining: discoveriesFeedback.remaining, onRead: readDiscovery,
          onDismiss: () => { discoveriesFeedback.acknowledge(notice); recordsRef.current?.focus(); } } : null}
        coach={hints && !primary ? coachGuide?.line ?? coach?.line ?? null : null}
        coachAction={coachGuide?.action ?? null}
        guide={primary ?? guide}
        pinned={{
          recipeId: protectedSite || primary ? null : pinned,
          satchel,
          bench,
          flags: journeyFlags.current,
          where: finding?.where ?? null,
          markerAction: pinAction,
          // Tapping the line opens the workshop at it, where it can be changed or unpinned.
          onOpen: () => {
            setWorkshopAt(pinned);
            dispatch({ type: 'open-interrupt', which: 'workshop' });
          }
        }}
        standing={{
          creature: arrival?.entry?.creature ?? { name: null, note: '', species: null },
          doing: arrival?.entry?.doing ?? '',
          flora: arrival?.entry?.flora ?? { name: null, note: '', species: null },
          standing
        }}
        place={{
          poiId: placeOpen ? standingOn : null,
          presence,
          settling,
          progress,
          firstVisit: Boolean(standingOn) && !visited.current.has(standingOn!),
          updatedDiscoveries: discoveriesFeedback.pending.map(change => change.id),
          onLook: look,
          onResolveEvent: resolveEvent,
          hasSeenEvent: (id) => seenEvents.current.includes(id),
          onExamineOpen: setExamining,
          onTalkTo: (npcId: string) => dispatch({ type: 'talk-to', npcId }),
          /**
           * Walk up to a bench and open the workshop at it.
           *
           * **Null below reading height**, which makes the board a readout rather than a control:
           * a pressable mark owes the 44px touch floor where a readout owes 26, and the dock has
           * measured that difference in chips falling off a landscape phone. The board still says
           * what is here at every height -- what the height decides is whether it can be pressed.
           */
          onOpenStation:
            dockHeight === 'peek'
              ? null
              : (s: Station) => {
                  setAtStation(s);
                  dispatch({ type: 'open-interrupt', which: 'workshop' });
                },
          onClose: () => {
            if (standingOn) visited.current.add(standingOn);
            dispatch({ type: 'close-place' });
          }
        }}
        canon={canon.lore && place ? <Suspense fallback={null}>
          <CanonPanel place={place} status={canon} />
        </Suspense> : null}
        actions={tileActions}
      />}

      {/* The arrival still stops the world for a moment, but it can no longer sit below the map —
          there is no below. It comes to the middle, which is where you want to read it anyway. */}
      <Modal
        open={Boolean(arrivalPage)}
        label="A page of the journal"
        onClose={() => setArrivalPage(null)}
        veilClassName="arrival-veil"
      >
        {arrivalPage && (
          <section className="arrival folio folio-framed transition-paper notebook-settings" data-paper="fibre" aria-live="polite">
            <NarrativeCorners />
            <h2>{arrivalPage.title}</h2>
            <p>{arrivalPage.body}</p>
            <p className="arrival-closing">{arrivalPage.closing}</p>
            <div className="arrival-actions">
              <button type="button" className="folio-stone" data-stone="lapis" onClick={exportImage}>
                Keep this page
              </button>
              <button type="button" className="ghost folio-stone" data-stone="slate" onClick={() => setArrivalPage(null)}>
                Close the journal
              </button>
            </div>
          </section>
        )}
      </Modal>
    </div>
    </JourneySeed.Provider>
  );
}
