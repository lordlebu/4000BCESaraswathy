import { DiscoveryNotice, type DiscoveryNoticeProps } from './DiscoveryNotice';
import { type ReactNode } from 'react';
import { JournalPanel, type JournalPanelProps } from './JournalPanel';
import { PlacePanel, type PlacePanelProps } from './PlacePanel';
import { SkyDial } from './SkyDial';
import { StandingRow, type StandingRowProps } from './StandingRow';
import { PinnedRecipe, type PinnedRecipeProps } from './PinnedRecipe';
import type { TileAction } from './TileActions';
import { ActionDock } from './ActionDock';
import { PlaceTalk } from './PlacePeople';
import type { DockHeight } from './surface';

/**
 * What the handle says it will do next, which is never where the dock is now.
 *
 * Three steps: open, open further, away. The middle one earns its place -- at reading height the
 * dock shows about two thirds of a place, and somebody who wants the whole page has to be able to
 * ask for it.
 */
const HANDLE_LABEL: Record<DockHeight, string> = {
  peek: 'Open the field notes',
  read: 'Open the field notes further',
  full: 'Put the field notes away'
};

export interface HereProps {
  /** Whether the surface holds the screen at all. */
  open: boolean;
  /** The field notes: the dock's occupant when the traveller is not reading a place. */
  notes: JournalPanelProps;
  /** The place, which takes the slot while it is being read. */
  place: PlacePanelProps;
  location?: { id: string; name: string };
  activityStatus?: string;
  compactRail?: boolean;
  /** Canon, when a service is listening. Usually nothing at all. */
  canon?: ReactNode;
  /**
   * What is standing on this tile: the animal, the plant, the material.
   *
   * **Pinned beside the actions rather than written into the notes, and that is a correction made
   * by measuring.** It went in `JournalPanel` first, below the surroundings, which reads better and
   * does not work: the notes scroll, so at peek the body clipped it -- measured, one chip cut off
   * on a 390-pixel phone, two on a 360, and all three on a landscape one. The row exists because
   * the tile's contents were hidden behind a gesture; putting it somewhere it can be scrolled away
   * from would have been the same fault in a new place.
   *
   * So it sits where the rail sits, for the rail's own reason. What is here and what you can do
   * about it are both facts about the ground, they are both wanted at a glance, and neither may be
   * scrolled out of reach.
   */
  standing: StandingRowProps;
  /** The recipe the traveller pinned in the workshop, and what it still wants. See `PinnedRecipe`. */
  pinned?: PinnedRecipeProps;
  /**
   * The next step once the first morning is over and nothing is pinned: a line, and what pressing it
   * does when it can do something. See `content/guide.ts`.
   */
  guide?: { line: string; action: { label: string; onDo: () => void } | null } | null;
  /** The first morning's hint, which takes the pinned recipe's line while it lasts. See `content/coach.ts`. */
  coach?: string | null;
  discoveryNotice?: DiscoveryNoticeProps | null;
  coachAction?: { label: string; onDo: () => void } | null;
  /**
   * Everything that can be done on this tile.
   *
   * Below the occupant rather than inside it: the notes are prose about where you are, and these
   * are the things you can do about it. Mixing them is how taking a reed ended up inside the
   * satchel and unrolling the bedding inside the field notes.
   */
  actions: readonly TileAction[];
  /**
   * Where the day is, or null before the scene has said.
   *
   * **In the dock rather than in the control bar, and a measurement chose that.** The bar is 284
   * pixels of a 360-pixel phone with about fifty to spare, so a 44-pixel readout looked like it
   * fitted -- and measured, it took the bar to **96 pixels and two rows**, which is exactly what
   * the last plan spent a whole stage undoing. It would have been worse than that in play: the bar
   * grows a *Here* button at a point of interest and a *Workshop* button beside a bench, so the
   * screen it was measured on is the emptiest one there is.
   *
   * The dock's grip row is the other place a player looks to find out where and when they are, it
   * is present whatever the occupant, and it cannot be scrolled away from.
   */
  sky: { phase: number; weather?: string } | null;
  /** How much room the dock has. */
  height: DockHeight;
  /** Pull it open, or push it shut. */
  onHeight: () => void;
}

export function Here({
  open,
  notes,
  place,
  location,
  activityStatus,
  compactRail,
  canon,
  standing,
  pinned,
  discoveryNotice = null,
  coach = null,
  coachAction = null,
  guide = null,
  sky,
  actions,
  height,
  onHeight
}: HereProps) {
  if (!open) return null;

  // The reducer has already decided all of this -- `talkingTo` and `poiId` carry it -- so the whole
  // of the arbitration on this side is picking one of three and rendering nothing else.
  const reading = place.poiId !== null;
  const people = place.presence?.here ?? [];

  return (
    <ActionDock label="Here" height={height} occupant={reading ? 'place' : 'notes'}
      className={compactRail ? 'field-dock field-dock-compact' : 'field-dock'}
      actions={actions}>
      {/* The grip row: a handle in the middle and the hour at the end.
          A grip, and a real control. The dock can be opened and shut by dragging on a touch screen,
          but a drag is not discoverable and is not available to a keyboard -- so the same thing is
          a button that says what it does. */}
      <div className="dock-head">
        {location && <div className="dock-place-context">
          {(!reading || height==='peek') && <strong>{location.name}</strong>}
          {reading && height === 'peek' && <button type="button" className="offer" onClick={place.onClose}>Leave</button>}
          {people.length > 0 && <PlaceTalk key={location.id} people={people} onTalk={place.onTalkTo} />}
        </div>}
        <button
          type="button"
          className="dock-handle"
          aria-label={HANDLE_LABEL[height]}
          aria-expanded={height !== 'peek'}
          onClick={onHeight}
        >
          {height==='peek' ? <span aria-hidden="true">More ▴</span> : <span className="dock-grip" aria-hidden="true" />}
        </button>

        {/* Riding the grip row costs the dock ten pixels rather than the control bar a whole second
            row, and it is here at every height and under every occupant -- the notes, a place, or
            somebody talking. The hour decides whether an animal can be approached and whether a
            night can be spent, so it has no business disappearing the moment a player stands
            somewhere. */}
        {sky && <SkyDial phase={sky.phase} weather={sky.weather} />}
      </div>

      <div className="dock-body">
        {reading ? (
          <PlacePanel key={place.poiId} {...place} />
        ) : (
          <JournalPanel {...notes}>{canon}</JournalPanel>
        )}
      </div>

      {/* **What is on this ground, at peek only.** The heights above say all of it at length in the
          notes, so the row would be the same facts twice -- `styles.css` owns that swap, because
          which of the two a height wants is a fact about the layout and `surface.ts` already owns
          how tall the dock is. */}
      <StandingRow {...standing} />
      {activityStatus && <p className="dock-activity-status" role="status">{activityStatus}</p>}

      {/* The pinned recipe, at every height: it is the reason the player is out gathering. */}
      {discoveryNotice ? <DiscoveryNotice {...discoveryNotice} /> : coach ? (
        coachAction ? <button type="button" className="coach-line guide-line" aria-label={`${coach} ${coachAction.label}`} onClick={coachAction.onDo}>
          <span className="guidance-copy">{coach}</span> <span className="guidance-verb">{coachAction.label}</span>
        </button> : <p className="coach-line" role="status">{coach}</p>
      ) : pinned?.recipeId ? (
        <PinnedRecipe {...pinned} />
      ) : guide && !reading ? (
        // Not while a place is open: the place is the next step, and on a landscape phone the line
        // took 29 of the 101 pixels the place reads through (`e2e/chrome-budget.spec.ts`).
        // **The next step, when nothing else is saying one.** A button when it can do the thing it
        // suggests -- pin the next stage -- so it owes the tap floor like the pinned line.
        guide.action ? (
          <button type="button" className="coach-line guide-line" aria-label={`${guide.line} ${guide.action.label}.`} onClick={guide.action.onDo}>
            <span className="guidance-copy">{guide.line}</span> <span className="guidance-verb">{guide.action.label}</span>
          </button>
        ) : (
          <p className="coach-line guide-line" role="status">
            {guide.line}
          </p>
        )
      ) : null}

    </ActionDock>
  );
}
