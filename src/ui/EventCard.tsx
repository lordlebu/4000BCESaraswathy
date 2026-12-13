// Something that happened to you, on the card the activity already uses.
//
// **Deliberately the same furniture as `ActivityModal`, down to the class names.** A painting fills
// the top, a passage sits under it in the game's own voice, and the choices are plain full-width
// rows at the bottom. That is the composition the activity card settled on and it is exactly what
// an event wants -- so this reuses `.activity-card`, `.activity-scene`, `.activity-prose` and
// `.activity-choice` rather than growing a fourth set.
//
// The reuse is the point rather than a shortcut. Three surfaces in this interface turned out to be
// the same screen wearing different code -- the diary, a conversation and the activity card -- and
// `content/events.ts` was written before any event content precisely so the fourth one would not be
// written too. If an event ever needs something this card cannot do, the honest fix is to change
// the shared card, not to fork it.
//
// Event choices resolve the scene. Conversation topics can change the displayed line before
// the player takes one of those choices.
//
// Presentation only. What can happen, where, and what each choice grants are all
// `content/events.ts`.

import { Ornament } from './Ornament';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { type Choice, type GameEvent, choicesFor } from '../content/events';
import type { AmbientTopic } from '../content/npcDialogue';
import type { ArtSelection } from './art';
import { bindingCandidates, bindingRefs } from './visualBinding';
import { Artwork } from './Artwork';
import { eventArtBinding, outcomeArtBinding } from './eventArt';
import { ConversationWindow } from './ConversationWindow';
import { NarrativePaper, NarrativeDivider } from './NarrativePaper';
import { StrangerFace } from './StrangerFace';
import { ProfileButton } from './Profile';

export interface EventCardProps {
  event: GameEvent;
  /** Everything the player holds, for deciding which choices are real. */
  holds: readonly string[];
  /** Which painting, when there is more than one. Seeded by the caller — see `art.ts`. */
  pick?: number;
  /**
   * Strangers met, as the save keeps them. A face opens its portrait card by name only once the
   * name has been learned; until then it says what they are. Empty means nobody has been met.
   */
  met?: readonly string[];
  /** Called once, with the choice taken and the line it writes. */
  onChoose: (choice: Choice, art: ArtSelection | null, topic?: AmbientTopic) => RecordOutcomeArt | void;
  onClose: () => void;
  onTopicHeard?: (topic: AmbientTopic, selected?: boolean) => void;
}

export type RecordOutcomeArt = (art: ArtSelection) => void;

export function EventCard(props: EventCardProps) {
  return (
    <ConversationWindow label={props.event.title} onClose={props.onClose}>
      <EventCardBody key={`${props.event.id}:${props.event.subjectId ?? ''}:${props.event.art}`} {...props} framed />
    </ConversationWindow>
  );
}

export function EventCardBody({
  event, holds, pick = 0, met = [], onChoose, onClose, onTopicHeard, continuation = 'Go on', alternatives, children, framed = false
}: EventCardProps & { continuation?: string; alternatives?: ReactNode; children?: ReactNode; framed?: boolean }) {
  /**
   * The line the chosen option wrote, once one has been taken.
   *
   * An object rather than the bare string, for the reason `ActivityModal` records paying for: a
   * `string | null` doing duty as both *has it resolved* and *what does it say* stops latching the
   * moment some outcome is legitimately empty.
   */
  const [taken, setTaken] = useState<{ line: string; outcome: ArtSelection[]; keepOpening: boolean } | null>(null);
  const [outcomeShown, setOutcomeShown] = useState(false);
  const chosen = useRef(false);
  const openingShown = useRef<ArtSelection | null>(null);
  const recordArt = useRef<RecordOutcomeArt | null>(null);
  useLayoutEffect(() => () => { recordArt.current = null; }, []);
  const [branch, setBranch] = useState<AmbientTopic[]>([]);
  const topic = taken ? undefined : branch.at(-1) ?? event.topics?.find((reply) => !reply.discloses);
  const followUps = branch.length ? topic?.followUps : undefined;
  const visibleTopics = followUps ?? (branch.length > 1 ? [] : event.topics);
  useEffect(() => {
    if (topic && branch.length === 0 && !topic.discloses) onTopicHeard?.(topic);
  }, [topic, branch.length, onTopicHeard]);
  function selectTopic(selected: AmbientTopic) {
    setBranch(followUps && topic ? [...(branch.length ? branch : [topic]), selected] : [selected]);
    onTopicHeard?.(selected, true);
  }
  const nextButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (taken) nextButton.current?.focus();
  }, [taken]);

  const assigned = eventArtBinding(event);
  const opening = bindingCandidates(assigned, pick);
  function choose(choice: Choice) {
    if (chosen.current) return;
    chosen.current = true;
    const assignment = outcomeArtBinding(event, choice);
    const openingRef = bindingRefs(assigned)[0];
    const outcomeRef = bindingRefs(assignment)[0];
    const sameArt = openingRef?.folder === outcomeRef?.folder && openingRef?.key === outcomeRef?.key;
    const keepOpening = sameArt || choice.reuseOpeningArt === true;
    const outcome = sameArt ? [] : bindingCandidates(assignment, pick);
    setTaken({ line: choice.line, outcome, keepOpening });
    const record = onChoose(choice, keepOpening ? openingShown.current : null, topic);
    if (typeof record === 'function') recordArt.current = record;
  }

  const choices = choicesFor(event, holds);
  const Body = framed ? NarrativePaper : 'div';
  const choiceClass = framed ? 'activity-choice folio-stone' : 'activity-choice';

  return (
      <section className="activity-card">
        {(!taken || (taken.keepOpening && !outcomeShown)) && (
          <Artwork sources={opening} className="activity-scene" aria-hidden="true" onShown={url => {
            const selection = opening.find(art => art.url === url);
            if (!selection) return;
            openingShown.current = selection;
            recordArt.current?.(selection);
          }} />
        )}
        {taken && (
          <Artwork sources={taken.outcome} className="activity-scene" aria-hidden="true" waitForLoad onShown={url => {
            const selection = taken.outcome.find(art => art.url === url);
            if (!selection) return;
            setOutcomeShown(true);
            recordArt.current?.(selection);
          }} />
        )}

        <Body className={framed ? undefined : "activity-body"}>
          {/* The stranger this is about, beside the title, when it is about somebody. The painting
              above is the moment; this is who is in it -- the same person, in the same dyes, as
              the figure walking the map. */}
          {event.stranger ? (
            <div className="event-heading">
              {/* Pressed, the face opens at the size it was painted. By name only once you know it. */}
              <ProfileButton
                who={{ kind: 'stranger', key: event.stranger.id, known: met.includes(event.stranger.id) }}
                name={met.includes(event.stranger.id) ? event.stranger.givenName : event.stranger.role}
              >
                <StrangerFace stranger={event.stranger} size={40} />
              </ProfileButton>
              <h2 className="activity-title">{framed && <Ornament kind="bull" />}{event.title}</h2>
            </div>
          ) : (
            <h2 className="activity-title">{framed && <Ornament kind="bull" />}{event.title}</h2>
          )}
          <p className="activity-prose">{taken?.line || event.prose}</p>
          {framed && <NarrativeDivider />}

          {!taken && (topic || Boolean(visibleTopics?.length)) && (
            <div className="event-topics">
              <div className="event-topic-buttons" role="group" aria-label="Conversation topics">
                {visibleTopics?.map((reply) => (
                  <button key={reply.historyKey} type="button" className={choiceClass} data-stone={framed && reply === topic ? "steatite" : undefined} aria-pressed={reply === topic}
                    onClick={() => selectTopic(reply)}>
                    {reply.label}
                  </button>
                ))}
                {(followUps || branch.length > 1) && (
                  <button type="button" className={choiceClass} data-stone="slate" onClick={() => setBranch([])}>
                    Back to topics
                  </button>
                )}
              </div>
              <p className="event-topic-reply" aria-live="polite">{topic?.line}</p>
            </div>
          )}
          <div className="activity-choices">
            {taken ? (
              <button ref={nextButton} type="button" className={`${choiceClass} primary`} data-stone={framed ? "lapis" : undefined} onClick={() => {
                recordArt.current = null;
                onClose();
              }}>
                {continuation}
              </button>
            ) : (
              choices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  className={choiceClass}
                  onClick={() => choose(choice)}
                >
                  {choice.label}
                </button>
              ))
            )}
          </div>
          {!taken && alternatives}
          {children}
        </Body>
      </section>
  );
}
