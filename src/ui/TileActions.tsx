// Everything you can do on the ground you are standing on, in one list.
//
// **This exists because the doing was scattered by accident of implementation.** Taking what is
// under foot lived inside the satchel, so picking up a reed meant opening your bag. Unrolling the
// bedding lived in the field notes. Looking closer lived in the place panel. Nothing decided that
// arrangement; it is where each one happened to land, and a player had to learn three different
// homes for three things that are all "act on this tile".
//
// The genre decides the shape. This is a clicker rather than an action game, so a mechanic cannot
// be discovered by walking into it -- there is no walking into anything. **If it is not written on
// screen with a button beside it, it does not exist.** That rules out context keys and proximity
// prompts, and rules in a plain list of labelled rows.
//
// Two conventions come straight from the idle games that solved this already. Every action is
// listed *at all times*, and an action you cannot take is greyed with the reason rather than
// hidden -- because a disabled row reading "needs a settlement" is how a player learns settlements
// do anything at all, and a hidden one teaches nothing. Kittens Game and A Dark Room both do this
// and neither ever removes a button.
//
// Presentation only, like every other panel here. Whether an action is possible is a question for
// `journey.ts`, `gathering.ts` and `crafting.ts`; this renders their answers and calls back.

import type { ReactNode } from 'react';

/** One thing that can be done here. */
export interface TileAction {
  id: string;
  /** Optional tone for an action on a compact rail. */
  stone?: 'lapis' | 'slate' | 'carnelian';
  /** What the button says. Says what happens, not what it is -- "Take what is here". */
  label: string;
  /** A line under the label: what is here, or what this would do. */
  detail?: string;
  /**
   * Why this cannot be done, or null when it can.
   *
   * A string rather than a boolean on purpose. The reason *is* the teaching -- "needs a
   * settlement" is content, "disabled" is not -- so a caller cannot block an action without
   * saying why.
   */
  blocked: string | null;
  /**
   * A mark for the row. Decorative; the label carries the meaning.
   *
   * A node rather than a string, so an action can bring a drawing where a character will not do.
   * Resting uses `ShelterMark`, because a roof, a lean-to and a rolled mat are three different
   * amounts of shelter and should look like it.
   */
  mark: ReactNode;
  /**
   * The key that does this, when there is one.
   *
   * **Shown, because this game's rule is that a thing not written on screen does not exist.** That
   * is stated at the top of this file for actions and it holds just as well for the keys that
   * trigger them: an unlabelled hotkey is a secret, and a secret is worth nothing to the player
   * who would most benefit from a shortcut.
   *
   * Hidden on a touch screen by CSS -- see `.tile-action-key` -- where there is no keyboard to
   * press and the hint would be noise.
   */
  key?: string;
  disclosure?: { expanded: boolean; controls?: string };
  onDo: () => void;
}

export interface TileActionsProps {
  actions: readonly TileAction[];
  /**
   * Which half of the split this is drawing.
   *
   * **`rail` is what you can do; `list` is what you cannot and why.** They are the same rows from
   * the same array, rendered in two places because they answer two questions and the answers want
   * different room: a verb is a target and reads as a chip, while a reason is a sentence and reads
   * as a line of prose.
   *
   * Measured, and that is why this exists rather than one column: as a list of rows with a mark, a
   * label, a detail and a reason apiece, two actions came to **164 pixels**, which on a landscape
   * phone left the dock's body 70 pixels of a 447-pixel place. The verbs were eating the writing.
   *
   * Nothing is filtered away by this -- `Here` renders both halves, always. See the header above:
   * a blocked row keeps its place and its reason, because the reason is the teaching.
   */
  variant?: 'rail' | 'list';
  stone?: 'sandstone' | 'lapis';
  /**
   * What this group is called: its heading, and its accessible name.
   *
   * One string for both, because two would be two things to keep in step and a heading that
   * disagreed with the name a screen reader reads is the worst of the pair.
   */
  label?: string;
}

export function TileActions({
  actions,
  variant = 'list',
  stone,
  label = 'Here'
}: TileActionsProps) {
  if (actions.length === 0) return null;

  return (
    <section className={`tile-actions tile-actions-${variant}`} aria-label={label}>
      <h3 className="tile-actions-head">{label}</h3>
      <ul className="tile-action-list">
        {actions.map((action) => (
          <Row stone={stone} key={action.id} action={action} />
        ))}
      </ul>
    </section>
  );
}

function Row({ action, stone }: { action: TileAction; stone?: TileActionsProps['stone'] }): ReactNode {
  const blocked = action.blocked !== null;
  return (
    <li data-action={action.id} className={blocked ? 'tile-action is-blocked' : 'tile-action'}>
      <button
        type="button"
        className={stone && 'folio-stone'}
        data-stone={stone ?? action.stone}
        onClick={action.onDo}
        title={action.blocked ?? action.label}
        disabled={blocked}
        aria-expanded={action.disclosure?.expanded}
        aria-controls={action.disclosure?.controls}
        // The reason reaches a screen reader as the accessible description rather than only as
        // grey text, because "why is this off" is exactly the thing a disabled control usually
        // fails to communicate.
        aria-describedby={blocked ? `${action.id}-why` : undefined}
      >
        <span className="tile-action-mark" aria-hidden="true">
          {action.mark}
        </span>
        <span className="tile-action-words">
          <span className="tile-action-label">{action.label}</span>
          {action.detail && <span className="tile-action-detail">{action.detail}</span>}
        </span>
        {action.key && (
          <kbd className="tile-action-key" aria-hidden="true">
            {action.key}
          </kbd>
        )}
      </button>
      {blocked && (
        <p className="tile-action-why" id={`${action.id}-why`}>
          {action.blocked}
        </p>
      )}
    </li>
  );
}
