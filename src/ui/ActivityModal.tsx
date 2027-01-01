import { Ornament } from './Ornament';
import { NarrativePaper } from './NarrativePaper';
import { useCallback, useEffect, useRef, useState } from 'react';
import { sceneCandidates } from './scenes';
import { Artwork } from './Artwork';
import { Modal } from './Modal';
import type { DayPage } from '../content/daybook';

export interface ActivityModalProps {
  open: boolean;
  variant: string;
  ground?: string | null;
  placeId?: string | null;
  pick: number;
  subject: string;
  dayPage?: DayPage | null;
  onFinish: () => void;
  onClose: () => void;
}

export function ActivityModal({ open, variant, ground, placeId, subject, pick,
  dayPage, onFinish, onClose }: ActivityModalProps) {
  const [done, setDone] = useState(false);
  const settled = useRef(false);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) {
      settled.current = false;
      setDone(false);
    }
  }, [open]);

  const commit = useCallback(() => {
    if (settled.current) return;
    settled.current = true;
    setDone(true);
    onFinish();
  }, [onFinish]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Enter' || e.defaultPrevented) return;
      if (e.repeat) { e.preventDefault(); return; }
      // A focused choice owns Enter, including cancellation and the short route.
      if (e.target instanceof HTMLButtonElement && e.target.closest('.activity-choices')) return;
      e.preventDefault();
      if (done) onClose();
      else commit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, done, commit, onClose]);

  useEffect(() => {
    if (done) closeRef.current?.focus();
  }, [done]);

  if (!open) return null;


  const pictures = sceneCandidates('rest', variant, pick, done ? 'dawn' : 'midnight', ground, placeId);
  return (
    <Modal
      open
      label="Stop for the night"
      onClose={onClose}
      veilClassName="diary-veil activity-veil"
      initialFocus={primaryRef}
    >
      {/* `data-told` once the day's page is showing, so a short screen can give it the room. */}
      <section className="activity-card" data-told={done && dayPage ? 'true' : undefined}>
        <Artwork sources={pictures} className="activity-scene" aria-hidden="true" frame={image => (
          <div className="activity-picture">
            {image}
          </div>
        )} />

        <NarrativePaper>
          <h2 className="activity-title">Stop for the night<Ornament kind="diamond" /></h2>
          <p className="activity-prose">

            {done ? 'You slept well, and woke before the light with the day already in order.' : subject}
          </p>
          {done && dayPage && (
            <section className="day-page" aria-label="The day behind you">
              <h3 className="day-page-title">The day behind you</h3>
              {dayPage.lines.length > 0 ? (
                <ul className="day-page-lines">
                  {dayPage.lines.map((l) => (
                    <li key={l.text} data-kind={l.kind}>
                      {l.text}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="day-page-quiet">A quiet day. The diary is no fuller, and none the worse for it.</p>
              )}
              {dayPage.tomorrow && (
                <p className="day-page-tomorrow">
                  <span className="day-page-label">Tomorrow</span> {dayPage.tomorrow}
                </p>
              )}
              <p className="day-page-kept">Your diary is kept. A good place to stop, if you want one.</p>
            </section>
          )}

          <div className="activity-choices">
            {!done && (
              <button ref={primaryRef} type="button" className="activity-choice primary folio-stone" data-stone="lapis" onClick={commit}>
                Stop for the night
                <kbd className="activity-key" aria-hidden="true">
                  ↵
                </kbd>
              </button>
            )}

            <button type="button" ref={closeRef} className="activity-choice folio-stone"
              data-stone="lapis" onClick={onClose}>
              {done ? 'Start the day' : 'Sleep now'}
            </button>
          </div>
        </NarrativePaper>
      </section>
    </Modal>
  );
}
