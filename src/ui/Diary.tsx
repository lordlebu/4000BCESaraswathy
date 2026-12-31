// The diary. This is the progression system, not a readout of it.
//
// There are no experience points in this game, so a discovery climbing its ladder is what
// advancement means — and the diary is where that happens visibly. The one idea the whole
// panel is built around: **it keeps the crossings-out.** A new rung does not replace the
// reading below it, it is written underneath, and the superseded one stays on the page struck
// through. A player can see they thought the silver water was the moon, and that they were
// wrong, without anyone explaining how the game works.
//
// Presentation only. Every rule — whether a rung can advance, why it cannot, which readings
// of a question are open — is asked of `journey.ts`. Nothing here recomputes a ladder.

import { ManuscriptSpine, Ornament } from './Ornament';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  type Progress,
  blockedBy,
  disciplineProgress,
  entriesSoFar,
  isComplete,
  languagesKnown,
  openQuestions,
  rungOf
} from '../journey';
import { discoveries, discovery, vocabulary, word } from '../content/knowledge';
import { QuestionCard } from './Questions';
import { specimensIn } from './FieldKit';
import { Modal } from './Modal';
import type { ReadingSize } from './preferences';
import { NotebookMark } from './NotebookMark';
import { related, type Thread } from '../content/adventures';
import { projectDiaryEvents, type DiaryEventEntry, type DiaryEventRow } from '../content/diaryEvents';
import { art } from './art';
import { Artwork } from './Artwork';
import { fieldMap, poi } from '../content/places';

function memoryPicture(saved: DiaryEventEntry['art']): string | null {
  if (!saved) return null;
  const { collection, key, take } = saved;
  const picture = art(collection, key, take);
  // Older saves can point at a retired block-art happening with a painted edition.
  return picture ?? (collection === 'events' && key.startsWith('happening_')
    ? art(collection, `${key}-painted`, take)
    : null);
}

function MemoryArt({ entry }: { entry: DiaryEventEntry }) {
  return <Artwork sources={[memoryPicture(entry.art)]} className="activity-scene" />;
}

/** Canon's discipline ids, in the order a naturalist would keep them. */
const DISCIPLINE_ORDER = [
  'geography',
  'zoology',
  'botany',
  'archaeology',
  'evolution',
  'linguistics',
  'anomalies'
];

const DISCIPLINE_NAME: Record<string, string> = {
  geography: 'Geography',
  zoology: 'Fauna',
  botany: 'Flora',
  archaeology: 'Archaeology',
  evolution: 'Deep time',
  linguistics: 'Languages',
  anomalies: 'Anomalies'
};

const LANGUAGE_NAME: Record<string, string> = { kia: 'Kia', maru: 'Maru' };

/**
 * Why the next rung is out of reach, in words rather than ids.
 *
 * `blockedBy` returns what is missing; turning that into a sentence is presentation, so it
 * lives here. A rung waits only on understanding now (`docs/a-lighter-game.md`), so the reason is
 * always a word or another discovery.
 */
function whyBlocked(progress: Progress, id: string): string | null {
  const missing = blockedBy(progress, id);
  if (missing.length === 0) return null;

  const said: string[] = [];
  for (const req of missing) {
    if (req.startsWith('word_')) {
      said.push(`a word you do not have`);
    } else {
      said.push(`you must first understand ${discovery(req)?.name ?? 'something else'}`);
    }
  }
  // Sentence case, one line, no bullet list — this is a margin note, not a requirements table.
  return said.join('; ') + '.';
}

function Entry({ id, progress, targetRef }: { id: string; progress: Progress; targetRef?: RefObject<HTMLHeadingElement | null> }) {
  const d = discovery(id);
  const written = entriesSoFar(progress, id);
  if (!d || written.length === 0) return null;

  const done = isComplete(progress, id);
  const blocked = done ? null : whyBlocked(progress, id);

  return (
    <article className={`${done ? 'entry entry-done' : 'entry'}${targetRef ? ' discovery-updated' : ''}`} data-discovery={id}>
      <header className="entry-head">
        <h4 ref={targetRef} tabIndex={targetRef ? -1 : undefined}>{d.name}</h4>
        <span className="entry-rungs" aria-label={`${written.length} of ${d.rungs.length} understood`}>
          {written.length}/{d.rungs.length}
        </span>
      </header>

      {/* The crossings-out. Everything but the last line is a reading the player has since
          replaced, and it stays visible because being wrong earlier is the point. */}
      <ol className="revisions">
        {written.map((text, i) => (
          <li key={i} className={i === written.length - 1 ? 'reading' : 'reading struck'}>
            {text}
          </li>
        ))}
      </ol>

      {blocked && <p className="entry-blocked">{blocked}</p>}
    </article>
  );
}

export interface DiaryProps {
  readingSize?: ReadingSize;
  onReadingSize?: (size: ReadingSize) => void;
  leadSections?: readonly { id: string; label: string }[];
  targetDiscoveryId?: string | null;
  progress: Progress;
  guide?: DiaryGuide;
  diaryEvents?: readonly DiaryEventEntry[];
  open: boolean;
  onClose: () => void;
  onAnswer: (questionId: string, index: number) => void;
  onOpenKit: () => void;
  /**
   * Anything that belongs after the record, when this is being shown as the Progress surface.
   *
   * The travel log's export buttons and replay link live here rather than in a panel of their
   * own: taking a copy is something you do to a record you have just read.
   */
  footer?: ReactNode;
  /** Tabs, when this panel is one of two records behind one door. See `Records.tsx`. */
  tabs?: ReactNode;
  /** What leads the page, under the heading: this map's road to settling. See `SettlingSection`. */
  lead?: ReactNode;
}

function FullscreenButton() {
  const [active, setActive] = useState(() => Boolean(document.fullscreenElement));
  useEffect(() => {
    const sync = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen || !document.exitFullscreen) return null;

  const label = active ? 'Exit full screen' : 'Enter full screen';
  async function toggle() {
    try {
      // Include the modal portals outside #root, and keep the running canvas mounted.
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // A browser may decline the request. Only fullscreenchange changes the label.
    }
  }
  return <button type="button" className="folio-stone" data-stone="slate" aria-label={label} title={label} onClick={toggle}>
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path d={active ? 'M1 6H6V1 M12 1V6H17 M1 12H6V17 M12 17V12H17' : 'M2 7V2H7 M11 2H16V7 M2 11V16H7 M11 16H16V11'} />
    </svg>
  </button>;
}

export interface DiaryGuide {
  threads: readonly Thread[];
  current?: Thread;
  filter?: Thread;
  lock?: string;
  onContinue: (thread?: Thread) => void;
  onAll: () => void;
}

export function Diary({
  guide,
  readingSize = 'compact',
  onReadingSize,
  leadSections = [],
  targetDiscoveryId = null,
  progress,
  diaryEvents: archive = [],
  open,
  onClose,
  onAnswer,
  onOpenKit,
  footer,
  tabs,
  lead
}: DiaryProps) {
  const pageRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const targetRef = useRef<HTMLHeadingElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [memory, setEventMemory] = useState<DiaryEventRow | null>(null);
  const [visibleEventRows, setVisibleEventRows] = useState(5);

  // The sticky header may wrap at large text sizes. Measure its real height so section
  // shortcuts and focused discovery entries never land underneath it.
  useLayoutEffect(() => {
    if (!open) return;
    const page = pageRef.current;
    const header = headerRef.current;
    if (!page || !header) return;
    const measure = () => page.style.setProperty('--notebook-header-height', `${header.getBoundingClientRect().height + 8}px`);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(header);
    return () => observer?.disconnect();
  }, [open]);

  // Escape, the focus trap and putting focus back all live in `Modal` now. What is left here is
  // *where* focus starts, which is the one part that is this panel's own business: the way out,
  // because a diary is a book you opened rather than a form you are filling in.

  if (!open) return null;

  const filter = guide?.filter;
  const diaryEvents = filter ? archive.filter(e => related(filter, e)) : archive;
  const links = (matches: (thread: Thread) => boolean) => guide?.threads.filter(matches).map(t =>
    <button key={t.id} className="folio-stone continue-thread" disabled={!!guide.lock && t !== guide.current}
      onClick={() => guide.onContinue(t)}>Continue this adventure · {t.title}</button>);
  const noticed = discoveries.filter((d) => rungOf(progress, d.id) >= 0 && (!filter || filter.clues.includes(d.id)));
  const eventRows = projectDiaryEvents(diaryEvents);
  const shownEventRows = eventRows.slice(-visibleEventRows);
  const byDiscipline = disciplineProgress(progress);
  const languages = filter ? {} : languagesKnown(progress);
  const questions = filter ? [] : openQuestions(progress);
  const finished = noticed.filter((d) => isComplete(progress, d.id)).length;

  // Retain the density marker for existing callers; reading rhythm stays consistent.
  const density = noticed.length === 0 ? 'sparse' : noticed.length < 6 ? 'filling' : 'dense';

  // A diary is not empty because no discovery has been climbed. A question somebody asked you
  // is written down too, and so is a word. Checking only discoveries hid the whole page --
  // including the questions — from a player whose first act was to talk to someone.
  const written =
    diaryEvents.length > 0 || noticed.length > 0 || questions.length > 0 || Object.keys(languages).length > 0;

  const shortcuts = [
    ...(filter ? [] : leadSections),
    ...(diaryEvents.length ? [{ id: 'notebook-events', label: 'Journey events' }] : []),
    ...DISCIPLINE_ORDER.filter(k => noticed.some(d => d.discipline === k)).map(k => ({ id: `notebook-${k}`, label: DISCIPLINE_NAME[k]! })),
    ...(questions.length ? [{ id: 'notebook-questions', label: 'Questions' }] : []),
    ...(!filter && specimensIn(progress).length ? [{ id: 'notebook-kit', label: 'Field kit' }] : []),
    ...(Object.keys(languages).length ? [{ id: 'notebook-words', label: 'Words' }] : []),
    ...(footer ? [{ id: 'notebook-export', label: 'Take it with you' }] : [])
  ];

  return (
    <>
    <Modal open={!memory} label="Field diary" onClose={onClose} initialFocus={targetDiscoveryId && noticed.some(d => d.id === targetDiscoveryId) ? targetRef : closeRef}>
      <div className="records-layout">
        {tabs}
      <section ref={pageRef} className={`diary diary-${density} field-diary notebook-settings folio folio-bound`} data-paper="layered" data-reading-size={readingSize}>
        <ManuscriptSpine />
        <header ref={headerRef} className="diary-head notebook-header">
          <Ornament kind="double" />
          <div>
            <h2><NotebookMark /> Field Diary</h2>
            <p className="diary-sub">
              {noticed.length === 0
                ? (written ? 'Notes from the journey.' : 'No field observations yet.')
                : `${noticed.length} under way · ${finished} understood`}
            </p>
          </div>
          <div className="notebook-tools">
            {onReadingSize && <label className="notebook-size">Reading size
              <select className="folio-stone" data-stone="soapstone" value={readingSize} onChange={event => onReadingSize(event.target.value as ReadingSize)}>
                <option value="compact">Compact</option>
                <option value="comfortable">Comfortable</option>
                <option value="large">Large</option>
              </select>
            </label>}
            <FullscreenButton />
            <button type="button" ref={closeRef} className="diary-close folio-stone" data-stone="slate" onClick={onClose}>
              Close
            </button>
          </div>
        </header>

        {shortcuts.length > 0 && <nav className="notebook-shortcuts" aria-label="Diary sections">
          {shortcuts.map(({ id, label }) => <a key={id} href={`#${id}`} onClick={event => {
            event.preventDefault();
            const heading = pageRef.current?.querySelector<HTMLElement>(`#${id}`);
            heading?.focus({ preventScroll: true });
            heading?.scrollIntoView({ block: 'start', behavior: 'instant' });
          }}><NotebookMark kind="section" />{label}</a>)}
        </nav>}
        {filter ? <section className="diary-section adventure">
          <h3>Related diary · {filter.title}</h3>
          <button className="folio-stone" onClick={() => guide.onContinue()}>Back to Goals</button>
          <button className="folio-stone" onClick={guide.onAll}>Full diary</button>
        </section> : lead}

        {diaryEvents.length > 0 && (
          <section className="diary-section diary-events">
            <h3 id="notebook-events" tabIndex={-1}>Journey events</h3>
            {shownEventRows.map((row) => {
              const entry = row.latest;
              const place = entry.poiId ? poi(entry.poiId) : null;
              const where = place?.name ?? fieldMap(entry.fieldMapId)?.name ?? entry.fieldMapId;
              const repeat = row.entries.length > 1 ? ` · ${row.entries.length} entries` : '';
              return (
                <Fragment key={row.id}>
                  <article className="diary-event-entry">
                    <button type="button" className="diary-event-open" onClick={() => setEventMemory(row)}
                      aria-label={`View ${entry.title}, Day ${entry.day + 1}, ${where}${repeat}`}>
                      <span className="diary-event-line">
                        <strong>{entry.title}</strong><span className="muted"> · Day {entry.day + 1} · {where}{repeat}</span>
                      </span>
                    </button>
                  </article>
                  {entry.origin !== 'discovery' && links(t => related(t, entry))}
                </Fragment>
              );
            })}
            {eventRows.length > shownEventRows.length && <button type="button" className="ghost diary-events-earlier folio-stone" data-stone="sandstone"
              onClick={() => setVisibleEventRows((count) => count + 5)}>
              Show earlier ({eventRows.length - shownEventRows.length})
            </button>}
          </section>
        )}

        {!written ? (
          <p className="diary-empty">
            {filter ? 'No diary entries recorded for this adventure yet.' : 'Travel, speak, or examine a place to begin.'}
          </p>
        ) : (
          <>
            {/* The knowledge tree: disciplines, not stats. Counts rungs, because a
                half-understood thing is real progress and should look like it. */}
            <ul className="disciplines" hidden={!!filter || noticed.length === 0}>
              {DISCIPLINE_ORDER.filter((k) => byDiscipline[k]?.climbed).map((k) => {
                const { climbed, total } = byDiscipline[k]!;
                return (
                  <li key={k}>
                    <span className="disc-name">{DISCIPLINE_NAME[k] ?? k}</span>
                    <span
                      className="disc-bar"
                      role="img"
                      aria-label={`${climbed} of ${total} understood`}
                    >
                      <i style={{ width: `${Math.round((climbed / total) * 100)}%` }} />
                    </span>
                  </li>
                );
              })}
            </ul>

            {DISCIPLINE_ORDER.map((k) => {
              const here = noticed.filter((d) => d.discipline === k);
              if (here.length === 0) return null;
              return (
                <section key={k} className="diary-section">
                  <h3 id={`notebook-${k}`} tabIndex={-1}>{DISCIPLINE_NAME[k] ?? k}</h3>
                  {here.map((d) => (
                    <Fragment key={d.id}><Entry id={d.id} progress={progress} targetRef={d.id === targetDiscoveryId ? targetRef : undefined} />
                    {links(t => t.clues.includes(d.id))}</Fragment>
                  ))}
                </section>
              );
            })}

            {questions.length > 0 && (
              <section className="diary-section">
                <h3 id="notebook-questions" tabIndex={-1}>Open questions</h3>
                {questions.map((q) => (
                  <QuestionCard
                    key={q.id}
                    questionId={q.id}
                    progress={progress}
                    onAnswer={onAnswer}
                  />
                ))}
              </section>
            )}

            {/* The kit works on the subjects of discoveries you have noticed, so it appears
                as soon as there is one thing in it to examine. */}
            {!filter && specimensIn(progress).length > 0 && (
              <section className="diary-section">
                <h3 id="notebook-kit" tabIndex={-1}>Field kit</h3>
                <button type="button" className="ending-open folio-stone" data-stone="sandstone" onClick={onOpenKit}>
                  Examine what you have found
                </button>
              </section>
            )}

            {Object.keys(languages).length > 0 && (
              <section className="diary-section">
                <h3 id="notebook-words" tabIndex={-1}>Words</h3>
                {Object.entries(languages).map(([lang, count]) => (
                  <div key={lang} className="lexicon">
                    <h4>
                      {LANGUAGE_NAME[lang] ?? lang} <span className="muted">· {count}</span>
                    </h4>
                    <dl>
                      {vocabulary
                        .filter((w) => w.language === lang && progress.words.includes(w.id))
                        .map((w) => (
                          <div key={w.id} className="word">
                            <dt>{word(w.id)?.word}</dt>
                            <dd>
                              {w.gloss}
                              {w.literal && <em> — literally {w.literal}</em>}
                            </dd>
                          </div>
                        ))}
                    </dl>
                  </div>
                ))}
              </section>
            )}
          </>
        )}

        {footer}
      </section>
      </div>
    </Modal>
      {memory && <Modal open label={memory.latest.title} onClose={() => setEventMemory(null)}>
        <section className="activity-card event-memory">
          <MemoryArt entry={memory.latest} />
          <div className="activity-body folio folio-bound notebook-settings" data-paper="layered">
            <h2 className="activity-title">{memory.latest.title}</h2>
            {memory.entries.map((entry) => <div key={entry.id} className="event-memory-entry">
              {entry !== memory.latest && <MemoryArt entry={entry} />}
              <p className="muted">Day {entry.day + 1} · {entry.poiId ? poi(entry.poiId)?.name : fieldMap(entry.fieldMapId)?.name}</p>
              <p className="activity-prose">{entry.prose}</p>
              <p><strong>{entry.choiceLabel}</strong></p>
              <p>{entry.outcome}</p>
            </div>)}
            <button type="button" className="activity-choice primary folio-stone" data-stone="slate" onClick={() => setEventMemory(null)}>Back to diary</button>
          </div>
        </section>
      </Modal>}
    </>
  );
}

// Kept as an export for callers outside the panel; App uses the pure module directly.
export { diaryCount } from '../content/discoveryChanges';
