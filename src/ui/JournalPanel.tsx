// The field notes along the bottom of the screen: where you are, and what is here.
//
// The floor of the `Here` surface — what the traveller is looking at *right now*, on every
// step, authored place or bare tile. A place panel layers over these; the travel log, which is
// about the whole trip rather than this moment, is a separate thing entirely.
//
// Presentation only — every string arrives already written.

import type { ReactNode } from 'react';
import type { FieldNote, JournalEntry } from '../content/journal';
import { SpeciesIcon } from './SpeciesIcon';
import { plateFor } from './plates';
import { PlateButton } from './Specimen';

/**
 * A specimen label: what it is called, and what it is.
 *
 * A description list rather than two paragraphs, because that is precisely the shape of the
 * content — a term and its description — and it reads that way to a screen reader too. With
 * nothing to record there is no term, so the empty-handed line stands on its own.
 */
function Note({ note, kind }: { note: FieldNote; kind: 'creature' | 'flora' }) {
  if (!note.name) return <p className="note-empty">{note.note}</p>;

  // A painted plate if one exists for this animal, and a mark on the line if not.
  //
  // Two shapes rather than one, because they are not the same thing at different sizes. The mark
  // is punctuation beside a name -- it belongs on the line, at text height, and says no more than
  // "crocodile" or "grass". A plate is a picture and wants a block of its own, the way
  // `endgame.png` frames it.
  //
  // Canon holds 297 species and a plate is a session's work each, so the mark is the normal case
  // and the plate is the exception. Adding one takes no code: see `plates.ts`.
  // Creatures only. Plants are named with an emoji on the line -- see `SpeciesIcon` -- and that is
  // a decision about what a plant *is* in the notes, not a queue that has not reached them yet.
  // Reading `kind` here rather than relying on there being no flora plates keeps it that way: drop
  // `neem.png` into src/ui/plates/ and it still will not open a block in the field notes.
  //
  // **That makes the two panels deliberately asymmetric, and it is not a bug to fix.** The album
  // draws through `SpeciesIcon`, which prefers a plate for anything that has one -- so a painted
  // plant would be a thumbnail there, and openable, while these notes keep it as a mark on the
  // line. The notes are a page of prose with one picture pasted in; the album is a book of
  // pictures. If that ever changes it is a design decision about the notes, not a consequence of
  // somebody painting a neem.
  const plate = kind === 'creature' && note.species ? plateFor(note.species.id) : null;

  return (
    <dl className={plate ? 'note note-plated' : 'note'}>
      <dt>
        {!plate && note.species && <SpeciesIcon species={note.species} />}
        <span>{note.name}</span>
      </dt>
      <dd>
        {plate && note.species && (
          // Openable, like the one in the album: this is where a player *meets* the animal, so it
          // is the first place they would try to look closer at the painting. `PlateButton` owns
          // its own open state, which is what keeps a tapped picture out of `App`'s journey state.
          <PlateButton speciesId={note.species.id} name={note.name} variant="note" />
        )}
        {note.note}
      </dd>
    </dl>
  );
}

export interface JournalPanelProps {
  entry: JournalEntry | null;
  surroundings: string;
  /** How tired the traveller is, or null when there is nothing to say. */
  fatigue: string | null;
  /** A word about the fading light, or null while there is plenty. */
  dusk: string | null;
  memory: string;
  /**
   * Canon, when a service is listening.
   *
   * It sits here rather than in a panel of its own because it answers the same question these
   * notes do — what is here — only from the corpus instead of the bundle. It used to float
   * inside the travel log, which is about the whole trip and so was never where a reader would
   * look for it.
   */
  children?: ReactNode;
}

export function JournalPanel({
  entry,
  surroundings,
  fatigue,
  dusk,
  memory,
  children
}: JournalPanelProps) {
  if (!entry) {
    return (
      <section className="journal" aria-live="polite">
        <p className="muted">Unrolling the map…</p>
      </section>
    );
  }

  return (
    <section className="journal" aria-live="polite">
      <header className="journal-head">
        <div>
          {/* The dingbat is decorative and says so: the heading beside it already names the
              place, and a screen reader announcing "flower, Wetland at 28, 29" is worse. */}
          <h2>
            <span className="journal-mark" aria-hidden="true">
              &#10047;
            </span>
            {entry.title}
          </h2>
          <p className="journal-place">{entry.description}</p>
        </div>
      </header>

      <p className="surroundings">{surroundings}</p>

      {/* Side by side where there is room, stacked where there is not — see styles.css. */}
      <div className="journal-notes">
        <div>
          <h3>Creatures</h3>
          {/* Reserved height: this is the one line that changes on its own, and a panel that
              resizes as the day turns drags the camera with it. */}
          {entry.doing && <p className="doing">{entry.doing}</p>}
          {/* A lead rather than a record: it says what is here, and the satchel does the taking. */}
          {entry.underfoot && <p className="underfoot">{entry.underfoot}</p>}
          <Note note={entry.creature} kind="creature" />
        </div>
        <div>
          <h3>Growing here</h3>
          <Note note={entry.flora} kind="flora" />
        </div>
      </div>

      {memory && <p className="memory">{memory}</p>}

      {children}

      {/* Immediate walking conditions stay in the dock. Journey bearings and map coverage live
          in RoadNotes; the existing guidance rail owns the single next action. */}
      {(dusk || fatigue) && <footer className="journal-foot">
        {dusk && <p className="status-dusk">{dusk}</p>}
        {fatigue && <p className="status-tired">{fatigue}</p>}
        {/* The camp button moved to `TileActions`, and `shelter`, `canCamp` and `onCamp` went
            with it -- nothing here read them but the button. Resting is something you do to the
            tile you are standing on, so it belongs with taking and looking rather than at the
            foot of a page of prose. See the note at the top of that file. */}
      </footer>}
    </section>
  );
}
