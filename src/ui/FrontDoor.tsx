// The way in.
//
// Until now the game had no front door: it resumed straight into wherever the traveller was
// standing, which is the right behaviour for coming back and a flat one for arriving. There was
// nowhere to *begin* — no moment of choosing, and nowhere for the traveller picker to live except
// wedged onto the map sheet beside the seed, where it only ever sat because there was nowhere
// better.
//
// **This exists because the save does, and the save is not going anywhere.** Dropping persistence
// was the other answer to the flat open, and it is not available: 169 discovery rungs across 31
// discoveries, 7 field questions and 8 words are the *whole* of progression — there are no
// experience points, `progress` is the only record that the traveller knows anything, and
// `Ending.tsx` is built entirely on it. Nobody climbs 169 rungs in one sitting, so a game that
// forgets is a game whose ending nobody reaches.
//
// So: keep the diary, and give it a cover.

import { useState } from 'react';
import { playableCharacters } from '../game/characters';
import { Modal } from './Modal';

export interface FrontDoorProps {
  /** Whether to show at all. False once the traveller is walking. */
  open: boolean;
  /** Whether there is a journey under this seed to go back to. */
  canContinue: boolean;
  resetNotice?: boolean;
  /** The seed the door opens onto, shown so a shared link explains itself. */
  seed: string;
  /** Who would be walking. */
  characterId: string;
  /** Who is in the roster, for the menu. Absent: everybody playable. */
  roster?: readonly string[];
  onChoose: (characterId: string) => void;
  /** Pick up where the traveller left off. Only offered when `canContinue`. */
  onContinue: () => void;
  /** Start a fresh walk under this seed, forgetting whatever was here. */
  onBegin: () => void;
  /**
   * Where the traveller left off, a line at a time (`leftOffLines` in `content/daybook.ts`). Shown
   * above "Go on walking", because there is no house to come back to: a returning player is told
   * where they are rather than shown it.
   */
  leftOff?: readonly string[];
}

export function FrontDoor({
  open,
  canContinue,
  resetNotice = false,
  seed,
  characterId,
  roster,
  onChoose,
  onContinue,
  onBegin,
  leftOff = []
}: FrontDoorProps) {
  /**
   * Starting over asks twice, and only starting over.
   *
   * The one irreversible thing on this screen. Everything else here is a choice you can change by
   * coming back; this throws away a diary that cannot be rebuilt, and 169 rungs is a long walk to
   * lose to a mis-click on a screen somebody is trying to get past.
   *
   * A second press rather than a modal, because a modal over a front door is a door with a door.
   */
  const [sure, setSure] = useState(false);

  if (!open) return null;

  return (
    // No `onClose`: a door is left by choosing something, not by backing out of it, so Escape
    // does nothing here. It takes the trap and the inerting all the same -- the control bar
    // renders behind this screen and was tabbable from it, which offered the keyboard a game
    // that had not started.
    <Modal open label="Begin" veilClassName="front-door folio folio-framed transition-paper notebook-settings">
      <div className="front-door-panel">
        <h1 className="front-door-title">Varuna&rsquo;s Field Diary</h1>
        <p className="front-door-line">
          A walk through the Saraswati country, and a notebook to keep it in.
        </p>

        {resetNotice && <p role="status" className="front-door-line">This release starts a new journey. Previous journeys were cleared.</p>}

        {/* The picker's proper home. On the map sheet it was a setting; here it is the question
            the screen exists to ask. */}
        <div className="front-door-who" role="radiogroup" aria-label="Who you are walking as">
          {playableCharacters(roster).map((who) => {
            const current = who.key === characterId;
            return (
              <button
                key={who.key}
                type="button"
                role="radio"
                aria-checked={current}
                className={current ? 'front-door-face is-on folio-stone' : 'front-door-face folio-stone'}
                data-stone={current ? 'steatite' : 'soapstone'}
                onClick={() => onChoose(who.key)}
              >
                <span
                  className="front-door-portrait"
                  style={{ backgroundImage: `url(${who.url})` }}
                  aria-hidden="true"
                />
                <span className="front-door-name">{who.name}</span>
              </button>
            );
          })}
        </div>

        {canContinue && leftOff.length > 0 && (
          <section className="front-door-left-off" aria-label="Where you left off">
            <h2 className="front-door-left-off-title">Where you left off</h2>
            {leftOff.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </section>
        )}

        <div className="front-door-ways">
          {canContinue && (
            <button type="button" className="front-door-go folio-stone" data-stone="lapis" onClick={onContinue}>
              Go on walking
            </button>
          )}
          <button
            type="button"
            className={canContinue ? 'front-door-fresh folio-stone' : 'front-door-go folio-stone'}
            data-stone={canContinue && !sure ? 'sandstone' : 'lapis'}
            onClick={() => (canContinue && !sure ? setSure(true) : onBegin())}
          >
            {canContinue ? (sure ? 'Yes — start over' : 'Start a new walk') : 'Set out'}
          </button>
        </div>

        {sure && (
          <p className="front-door-warning">
            The diary under this seed will be put aside — everything read, made and understood.
          </p>
        )}

        {/* The seed, because a link carries the whole world and somebody handed this one over. */}
        <p className="front-door-seed">
          <span aria-hidden="true">seed </span>
          <span className="front-door-seed-value">{seed}</span>
        </p>
      </div>
    </Modal>
  );
}
