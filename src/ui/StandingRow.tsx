import type { FieldNote } from '../content/journal';
import { speciesMark } from './SpeciesIcon';

export interface StandingRowProps {
  /** The animal on this tile, already written. */
  creature: FieldNote;
  /** What it is doing right now, or empty when there is nothing to say. */
  doing: string;
  /** What grows here. */
  flora: FieldNote;
}

export function StandingRow({ creature, doing, flora }: StandingRowProps) {
  const chips = [
    creature.name ? <Living key="creature" note={creature} doing={doing} /> : null,
    flora.name ? <Living key="flora" note={flora} /> : null,
  ].filter(Boolean);

  // Nothing on a bare tile is a real state -- open sea, a salt flat nothing grows on -- and an
  // empty row would be a strip of blank parchment in the place where the tile's content goes.
  // The surroundings line is still there at reading height to say what the ground is.
  if (chips.length === 0) return null;

  return (
    <ul className="standing-row" aria-label="On this ground">
      {chips}
    </ul>
  );
}

/** A creature or a plant: its mark, its name, and for an animal what it is doing. */
function Living({ note, doing }: { note: FieldNote; doing?: string }) {
  // **The routine is trimmed to its verb.** The written line is a sentence -- "The cliff swift is
  // feeding, and has not decided yet whether you matter" -- and a sentence in a chip is a
  // paragraph in a row. The sentence keeps its place in the notes at reading height; this wants
  // the one word that changes what the player can do.
  const verb = doing && note.name ? shortRoutine(doing, note.name) : null;

  return (
    <li className="standing">
      {/* The glyph, never `SpeciesIcon` -- that prefers a painted plate where one exists, and a
          plate is a control that owes the 44-pixel tap floor. See `speciesMark`. */}
      {note.species && (
        <span className="standing-mark" aria-hidden="true">
          {speciesMark(note.species)}
        </span>
      )}
      <span className="standing-name">{note.name}</span>
      {verb && <span className="standing-doing">{verb}</span>}
    </li>
  );
}

/**
 * The verb out of a routine sentence.
 *
 * `journal.ts` writes "The cliff swift is feeding, and has not decided yet whether you matter". The
 * useful half for a chip is "feeding". This takes the clause up to the first comma and drops the
 * subject, and falls back to the whole line rather than to nothing when the sentence is not that
 * shape -- a chip saying slightly too much is better than one that has silently stopped reporting
 * whether an animal is awake.
 */
function shortRoutine(doing: string, name: string): string {
  const clause = doing.split(',')[0]!.trim().replace(/\.$/, '');
  const lead = new RegExp(`^the\\s+${name}\\s+is\\s+`, 'i');
  const trimmed = clause.replace(lead, '');
  return trimmed === clause ? clause : trimmed;
}
