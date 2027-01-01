import type { CampTrip } from '../content/expeditionCamp';
import type { SomaFootCommand, SomaFootState, SomaFootView } from '../content/somaFoot';
import type { ActiveExpedition } from '../content/expedition';
import type { TravelCommand, TravelView } from '../world/expeditionTravel';
import type { RangeCommand, RangeView } from '../world/archery';
import type { ExpeditionParty } from '../content/expeditionParty';
// The one seam between React and Phaser.
//
// React owns the DOM chrome — journal, seed field, buttons. Phaser owns the canvas. Neither
// reaches into the other: React never holds a scene reference and pokes at sprites, and no scene
// ever calls `setState`. They pass messages here instead.
//
// This matters more than it looks. Phaser runs its own 60 fps loop; React re-renders on its own
// schedule. Letting either drive the other directly is how canvas apps end up re-mounting the game
// on every keystroke in a text input.

import type { Encampment } from '../content/encampments';
import type { Shelter } from './night';
import type { JournalEntry } from '../content/journal';
import type { Point, World } from '../world/types';
import type { TravellerState } from '../content/travellers';

export type RegionalArrival = {
  fieldMapId: string;
  arrivalPoi: string;
  characterId: string;
  discovered: string[];
  travelled: number;
};

export type RegionalCrossing = RegionalArrival & { revision: number; from: RegionalArrival };

/** Scene → React. */
export interface GameToUi {
  'local-challenge': import('./bowChallenge').BowSite | undefined;
  'rail-platform-state': { session: string; at: Point; settled: boolean; marker?: string; members: string[];
    viewLeft: number; viewTop: number; zoom: number };
  'soma-foot-status': SomaFootView;
  'soma-camp-complete': { revision: number; elapsed: number };
  'regional-arrival': { revision: number; map: string; poi: string; discovered: string[]; travelled: number } |
    { revision: number; failed: true };
  'expedition-status': TravelView;
  'expedition-visibility': { open: boolean; failed?: boolean };
  'expedition-checkpoint': { trip: ActiveExpedition; elapsed: number; session: number; members?: string[] };
  'archery-visibility': { open: boolean; faded?: boolean; failed?: boolean };
  'archery-status': RangeView;
  'archery-point-picked': undefined;
  'caravan-witnessed': { world: World; id: string; moment: 'arrival' | 'departure' };
  'beedu-sighted': { world: World; flightId: string };
  'beedu-nearby': {near:boolean; safe?:boolean};
  /** The scene's actual movement capabilities, for route-aware guidance. */
  'navigation-changed': { boat: boolean; afloat: boolean };
  /** A world was generated and the scene is drawing it. */
  /**
   * The map is drawn. `places` is where its points of interest landed, which only the scene knows;
   * React needs it to ask whether a homestead's ground has dry land near enough to build on.
   */
  'world-load-failed': undefined;
  'ride-active': boolean;
  'world-ready': { footPassable?: (tile: import('../world/types').Tile) => boolean; transport?: import('../content/interregional').TransportStand[]; seed: string; fieldMapId: string; world: World; places?: { poiId: string; at: Point }[]; railStation?: { id: string; at: Point } };
  /**
   * Who the scene is actually drawing.
   *
   * Reported by the scene rather than assumed by the UI, so the two cannot disagree. It exists
   * because a browser test could not otherwise tell "the picker changed the sprite" from "the
   * picker highlighted a button": comparing canvas pixels passed with the swap deliberately
   * removed, because the map animates on its own and any two screenshots differ.
   */
  'character-changed': { characterId: string };
  /** The player finished a step onto this tile. */
  'tile-entered': {
    world: World;
    fieldMapId: string;
    walked: boolean;
    at: Point;
    entry: JournalEntry;
    surroundings: string;
    hint: string;
    /**
     * Where there is still something to see, and where the nearest shelter is.
     *
     * Kept apart from `hint` rather than folded into it. `hint` is the arc of the whole journey
     * -- the landmark, named the same way from the first step to the last -- and this is a
     * quieter aside about the next hour. Empty string when there is nothing worth saying.
     */
    whereNext: string;
    /**
     * A mood line about how tired the traveller is, or null.
     *
     * Null both when the flag is off and when there is nothing worth saying, which is most of a
     * session. Never a warning: nothing bad happens, so a line implying otherwise would lie.
     */
    fatigue: string | null;
    /** A word about the fading light, or null while there is plenty. */
    dusk: string | null;
    /** The best shelter where the traveller stands: a roof, a camp, or his own bedroll. */
    shelter: Shelter;
    /** Whether stopping for the night would do anything. Only after dark. */
    canCamp: boolean;
    /** Number of fog-revealed tiles, including nearby ground and road sight. */
    discovered: number;
    atLandmark: boolean;
    /**
     * Which day of the journey this is, counting from nought.
     *
     * Sent for the same reason `moment-changed` exists: **the scene spends time when the
     * traveller walks, so it is the authority on how much has passed**, and React running its
     * own clock off the same formulas would be two clocks agreeing by luck.
     *
     * Resource nodes need it and nothing else did, which is why it was never carried before.
     * Regrowth is worked out from the day a node was drawn from rather than ticked, so this is
     * the whole of what the content layer needs to know about time.
     */
    day: number;
    /**
     * The same clock unrounded, in milliseconds, which is what the save has to keep.
     *
     * `day` is what the content layer reasons in and `travelled` is what survives a reload;
     * rounding the second to the first would lose most of a day on every boot, and a traveller
     * who reloaded often would find nodes regrowing far faster than they should.
     */
    travelled: number;
  };
  /** Fog state changed and should be persisted. */
  'journey-changed': { world: World; discovered: string[] };
  /** The player reached the landmark. Fires once per journey — this is the end of the session. */
  'landmark-reached': { title: string; body: string; closing: string };

  /**
   * The hour and the sky, from the only thing that owns them.
   *
   * React used to run its own timer off the same formulas, which is two clocks agreeing by
   * luck. The scene spends time when the traveller walks, so it is the authority.
   */
  'moment-changed': { timeOfDay: string; weather: string };

  /**
   * Where the day is, in the engine's own words, for drawing it.
   *
   * **Separate from `moment-changed`, and the separation is the point.** That payload is a
   * `WorldMoment` handed straight to `journey.ts`, and it is deliberately in **canon's**
   * vocabulary: `dawn | morning | afternoon | evening | night`, five values, with noon folded into
   * afternoon because canon has no midday. A dial driven off it cannot tell noon from four in the
   * afternoon, and widening it to serve a picture is how two vocabularies quietly become one --
   * `momentAt`'s mapping table between them exists precisely to keep them apart.
   *
   * So the sky says its own thing. `label` is `dayNight.ts`'s wash label, six values including the
   * noon canon does not have; `phase` is where in the cycle it is, 0 at six in the morning.
   *
   * **Rounded to 1/48 of a day before it is sent.** The scene spends time continuously, so an
   * unrounded phase would be a new value every frame and a React render with it. A forty-eighth is
   * half an in-game hour -- about seventy-five real seconds -- which is fine enough to read as
   * movement and coarse enough that nothing renders for it more than once a minute or so.
   */
  'sky-changed': { phase: number; label: string };

  /**
   * The camera's zoom, whenever it changes.
   *
   * Reflected onto the map container as `data-zoom`. The e2e suite used to infer zoom from the
   * size of a PNG of the canvas, which turns out to be a hopeless instrument: a whole zoom step
   * moves that number by about 6%, and rendering variance between two screenshots on a
   * software rasteriser is the same size. Reporting the number directly makes the question
   * exact instead of statistical, and is worth knowing when debugging besides.
   */
  'zoom-changed': { zoom: number };

  /**
   * Where everybody else on the road has got to.
   *
   * **Sent only when one of them changes what they are doing**, not on the tick that moves them.
   * Travellers step about a hundred times a day; the answer to *where are you going* changes twice
   * -- at dawn when they set out and at dusk when they arrive -- so a payload per step would be a
   * React render a second to say the same three words. The scene compares the states it just built
   * against the last ones it sent and stays quiet when they match.
   *
   * It carries places rather than tiles on purpose: see `TravellerState`. React is the side that
   * turns this into the chips on somebody's card, and a tile coordinate is not something a person
   * would say about where they are headed.
   */
  'travellers-changed': {
    world: World;
    travellers: { id: string; npcId: string | null; state: TravellerState }[];
  };

  /**
   * Who is walking near the player, closest first, and who is close enough to talk to.
   *
   * Sent when it changes. Ids rather than tiles, for the same reason as `travellers-changed`: React
   * turns this into a row on the action rail, "Talk to Kunch", and needs to know who, not where.
   */
  'travellers-nearby': {
    world: World;
    travellers: {
      id: string;
      npcId: string | null;
      steps: number;
      beside: boolean;
      /** What somebody at a camp is doing this hour (`CampActivity`), so their card can say so. */
      doing?: string | null;
    }[];
  };

  /**
   * The player tapped somebody walking near them.
   *
   * **Tapping a person is choosing them**, which is how two people the same distance away are told
   * apart. The scene answers only *who was under the finger*; React decides what that means, the
   * same as pressing their row, so a tap and a press can never do two different things.
   */
  'traveller-tapped': { travellerId: string };

  /**
   * The player came alongside a wanderer: one tile off, diagonals included (`isAlongside`).
   *
   * Once per meeting, from `WandererView.reportBeside`. `vehicle` is set for a craft on its patrol --
   * the Sinauli wagon -- and null for an animal. React decides whether anything comes of it.
   */
  'wanderer-alongside': { world: World; id: string; vehicle: string | null; at: Point };

  /**
   * The traveller reached an authored place for the first time this journey.
   *
   * Separate from `standing-on` on purpose. That one is a *state* the UI depends on — it fires
   * on leaving as well as arriving, and re-fires when you walk back — so overloading it with
   * "and this is the first time" would make one message mean two things.
   */
  'poi-reached': { world: World; poiId: string; fieldMapId: string };

  /** Entering a previously visited valley place, without replaying its camera beat. */
  'poi-returned': { world: World; poiId: string; fieldMapId: string };

  /**
   * Somebody who came over has reached the traveller, and is standing beside them now.
   *
   * The scene says so because only the scene knows when the walk ends; React opens their
   * conversation on hearing it. See `content/visitors.ts`.
   */
  approached: { world: World; npcId: string };

  /**
   * A night passed. The clock has moved to first light.
   *
   * `at` is where he already was: he wakes where he stopped, and this event reports the position
   * rather than setting it. `rested` is false for a night on the bedroll -- it buys the hours, not
   * the sleep, which is what keeps a roof worth walking to.
   */
  'night-passed': {
    world: World;
    at: Point;
    hostedBy?: Encampment;
    campResidents?: string[];
    startDay?: number;
    hospitality?: string;
    shelter: Shelter;
    /**
     * Whether it counted as a real sleep, for the diary's wording.
     *
     * Deliberately still a boolean while `NightOutcome.restores` is a fraction: this is the
     * *diary's* question rather than the body's, and a bedroll answers it no while still clearing a
     * third of the walking. See `NightOutcome` for why both exist.
     */
    rested: boolean;
    entry: string;
  };

  /**
   * The authored place under the traveller's feet, or null when there is none.
   *
   * A state rather than an arrival event. The UI needs to know not just that you arrived
   * somewhere but that you are *still there*, so a panel you closed can be opened again
   * without walking off the tile and back on to re-trigger it.
   */
  'standing-on': { world: World; poiId: string | null; fieldMapId: string };
}

/**
 * React → Scene.
 *
 * Note what is *not* here: observing a creature. The journal and the observe button both call
 * `creatureFor` in the content layer, which is framework-free and importable from React directly.
 * Routing it through the scene would recreate the bug where the journal described a crane and the
 * sketch recorded an otter.
 */
export interface UiToGame {
  'valley-dialogue': boolean;
  'field-challenge': 'watch' | 'territory' | undefined;
  'enter-expedition': { seed: string; trip: ActiveExpedition; party: ExpeditionParty; session: number; travelled: number };
  'exit-expedition': { travelled: number };
  'expedition-command': TravelCommand;
  'expedition-inset': { top: number; bottom: number };
  'enter-archery': { practice?: boolean; seed: string; party?: ExpeditionParty };
  'exit-archery': undefined;
  'archery-command': RangeCommand;
  'archery-expedition-party': ExpeditionParty | undefined;
  'archery-layout': { top: number; bottom: number };
  'archery-pick-point': { enabled: boolean };
  'field-sown': undefined;
  'twin-knowledge': { completed: string[]; flags?: string[] };

  'new-journey': { seed: string };
  /**
   * Walk as somebody else, without restarting the journey.
   *
   * Every sheet is loaded and every character's animations are created at boot, so this is a
   * texture swap and a replayed animation rather than a scene restart -- which means the walk, the
   * fog and the satchel all survive changing your mind about who is carrying them.
   */
  'set-character': { characterId: string };
  /** Bed down for the night. Ignored unless standing at a camp after dark. */
  'camp': { hospitality?: string };
  /** Lay down a different field map. The overworld sends this. */
  'ascent-bounds': { north: number; south: number };
  'travel-to': { fieldMapId: string; seed: string } & (
    { regional: RegionalCrossing; beforeCrossing?: () => boolean } |
    { regional?: never; from: string; ride: number; onDeparture: () => void }
  );
  'soma-gathering': { poi: string; party: ExpeditionParty; foot?: SomaFootState; footNeedsRecovery?: true } | null;
  'soma-foot-command': SomaFootCommand;
  'soma-foot-camp': CampTrip | undefined;
  'soma-foot-time': { elapsed: number };
  'soma-vigil-dawn': { receive: (dawn: number, travelled: number) => void };
  'soma-vigil-clock': { travelled: number; hour: number; active: boolean };
  'walk-to-rail-door': { session: string; marker?: string };
  'wait-at-place': { poi: string; organizer?: string; commit: (target: number) => boolean; result: (ok: boolean) => void };
  'hold-organizer': { poi: string; organizer: string } | undefined;
  'read-rail-clock': { receive: (origin: number) => void };
  'rail-station-overlay': { open: boolean };
  'resume-journey': { seed: string; discovered: string[] };
  /**
   * How much of the canvas the overlays are covering, in CSS pixels.
   *
   * React owns the layout, so React is the only side that knows this — the scene would otherwise
   * have to query the DOM for panel class names and re-derive the CSS breakpoints, which is two
   * copies of the same rule waiting to disagree. The camera uses it to keep the traveller in the
   * part of the map you can actually see.
   */
  'viewport-insets': { right: number; bottom: number };
  /** Step the zoom in or out, or hand it back to the automatic fit. */
  zoom: { step: number | 'reset' };
  /**
   * Board the line and be carried to the far station.
   *
   * The destination rather than "ride": the rule that decides where a ride ends lives in
   * `content/vehicles.ts`, and a scene that recomputed it would be a second copy of it. React asks
   * the rule and sends the answer; the scene moves the traveller and charges the clock.
   *
   * Ignored unless the traveller is standing somewhere `canBoardAt` allows, which the scene
   * re-checks -- an event is a request, and the scene owns whether it is honoured.
   */
  ride: { to: { x: number; y: number } };
  /**
   * What the traveller has built to sleep under, whenever the satchel changes.
   *
   * **A push rather than a pull, because the satchel lives in React and the night lives in the
   * scene.** `night.shelterAt` ranks where you are standing, and a pitched tent is the one input
   * to it that is a fact about what you are carrying -- so the side that owns the satchel tells
   * the side that owns the clock, and neither reaches into the other. The scene re-reads nothing:
   * the payload is the whole state, so a stale value cannot survive a change.
   *
   * `content/using.ts` decides what counts. This carries its answer and holds no opinion.
   */
  'shelter-built': { built: 'tent' | null };
  /** Thrali has lent the boat (`content/firsts.ts`): it is in the kit from this step on. */
  'boat-lent': { vehicle: string };
  /**
   * Who is at each place on this map, for the pips drawn at its door.
   *
   * **Pushed from React because "has something new to say" is a question about the diary**, and the
   * diary lives in React. `peopleAtPlaces` in `content/presence.ts` builds it; the scene draws a pip
   * per person and holds no opinion about who. The whole state each time, so nothing stale survives.
   */
  'people-at-places': { places: { poiId: string; people: { npcId: string; fresh: boolean }[] }[]; talkAt?: string | null };
  /**
   * The homestead on this map: the place whose ground it stands beside, and how many of its stages
   * stand. Null place, or nought stages, draws nothing. React holds the journey's flags and asks
   * `content/homestead.ts`; the scene draws what it is told.
   */
  'homestead-changed': { poiId: string | null; stage: number };
  /**
   * Take some of the walking back out of the traveller's legs.
   *
   * Sent when a remedy or a meal is used. A fraction of the tiredness currently carried rather
   * than an absolute, because `fatigue.ts` measures in milliseconds of walking and React has no
   * business knowing that -- the scene owns `travelled` and `restedAt` and is the only thing that
   * can honour this correctly.
   *
   * **It can never do harm and never unblocks anything.** Fatigue is a pace between 1 and 1.6 and
   * `test/fatigue.test.ts` pins four invariants saying so, which is what makes this safe to expose
   * to an item at all.
   */
  ease: { by: number };

  /** Walk this person up to the traveller from a little way off, in this sheet. */
  approach: { npcId: string; sheet: string };

  /**
   * Call out to somebody on the road: they stop and wait, and the traveller walks up beside them.
   *
   * React sends who; the scene owns the rest -- holding them on their tile, walking the player over,
   * and letting them go on (`stillWaiting` in `content/travellers.ts`). React opens the conversation
   * when `travellers-nearby` reports them beside, which is the same signal a player walking up on
   * their own already gives.
   */
  hail: { travellerId: string };

  /**
   * Who the talk row means, so the map can mark them. Null when the row is gone.
   *
   * Pushed rather than worked out in the scene, because which person the row is about is
   * `talkTarget`'s answer and the choice the player made by tapping lives in React.
   */
  'talk-target': { travellerId: string | null };

  /**
   * The nearest seen tile holding something the pin wants, to mark on the map. Null to clear it.
   * `content/finding.ts` decides it; the scene only draws (`docs/satchel-and-hearth.md`, phase 7).
   */
  'source-mark': { at: { x: number; y: number } | null; id?: string; label?: string };
}

type Events = GameToUi & UiToGame;

type Handler = (payload: unknown) => void;

class TypedBus {
  private readonly handlers = new Map<string, Handler[]>();

  emit(event: string, payload: unknown): boolean {
    const listeners = this.handlers.get(event);
    if (!listeners?.length) return false;
    for (const listener of [...listeners]) listener(payload);
    return true;
  }

  on(event: string, handler: Handler): this {
    const listeners = this.handlers.get(event) ?? [];
    listeners.push(handler);
    this.handlers.set(event, listeners);
    return this;
  }

  off(event: string, handler: Handler): this {
    const listeners = this.handlers.get(event)?.filter((listener) => listener !== handler);
    if (listeners?.length) this.handlers.set(event, listeners);
    else this.handlers.delete(event);
    return this;
  }

  emitEvent<K extends keyof Events>(event: K, payload: Events[K]): boolean {
    return this.emit(event as string, payload);
  }

  onEvent<K extends keyof Events>(event: K, handler: (payload: Events[K]) => void): this {
    return this.on(event as string, handler as Handler);
  }

  offEvent<K extends keyof Events>(event: K, handler: (payload: Events[K]) => void): this {
    return this.off(event as string, handler as Handler);
  }
}

export const EventBus = new TypedBus();
