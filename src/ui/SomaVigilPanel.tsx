import { NarrativeCorners } from './NarrativePaper';
import { useEffect, useState } from 'react';
import { advanceSomaVigil, beginSomaVigil, mayBeginSomaVigil, recoverSomaVigil } from '../content/somaVigil';
import { SOMA_ATELIER, somaVigilHours } from '../content/somaVigilState';
import type { SomaVigilDialogue } from '../content/places';
import { DAY_MS } from '../game/dayNight';
import { EventBus } from '../game/EventBus';
import type { SomaScope } from './useSomaExpedition';
import { Artwork } from './Artwork';
import { plateFor } from './plates';
import { Modal } from './Modal';

function dawnWait(minutes: number) {
  if (minutes === 0) return 'no wait';
  if (minutes < 60) return `about ${minutes} in-game ${minutes === 1 ? 'minute' : 'minutes'} of waiting`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return `about ${hours} in-game ${hours === 1 ? 'hour' : 'hours'}${remainder ? ` and ${remainder} min` : ''} of waiting`;
}

export function useSomaVigil(scope: SomaScope, dialogue: SomaVigilDialogue | undefined,
  ready: boolean, map: string, poi: string | null) {
  const [vigil, setVigil] = useState(scope.vigil.current);
  const [invited, setInvited] = useState(false);
  const [schedule, setSchedule] = useState<{ dawn: number; travelled: number }>();
  const atAtelier = map === SOMA_ATELIER.map && poi === SOMA_ATELIER.poi;
  const active = !!vigil && vigil.stage !== 'dusk';
  const current = scope.latest.current;
  const canBegin = Boolean(ready && atAtelier && dialogue && (!scope.record.current || scope.record.current.phase === 'returned') &&
    mayBeginSomaVigil(vigil, current.progress, scope.flags.current, current.satchel, current.diaryEvents));
  const open = ready && atAtelier && (active || invited && (!!schedule && canBegin || vigil?.stage === 'dusk'));
  useEffect(() => {
    if (ready && atAtelier && vigil && vigil.stage !== 'dusk' && vigil.stage !== 'recovery') EventBus.emitEvent('soma-vigil-clock', {
      travelled: scope.travelled.current, hour: somaVigilHours[vigil.stage], active: true
    });
  }, [ready, atAtelier, vigil, scope.travelled]);

  function stillAtAtelier() {
    const { fieldMapId, poiId } = scope.latest.current;
    return fieldMapId === SOMA_ATELIER.map && poiId === SOMA_ATELIER.poi;
  }

  function begin() {
    if (!schedule || !canBegin || !stillAtAtelier()) return;
    EventBus.emitEvent('soma-vigil-dawn', { receive: (dawn, travelled) => {
      if (travelled !== scope.travelled.current || travelled !== schedule.travelled) {
        setSchedule({ dawn, travelled });
        return;
      }
      const current = scope.latest.current;
      const result = beginSomaVigil(scope.vigil.current, current.progress, scope.flags.current,
        current.satchel, current.diaryEvents, travelled, schedule.dawn, DAY_MS);
      if (!result) return;
      scope.vigil.current = result.vigil;
      scope.travelled.current = result.travelled;
      scope.flags.current = result.flags;
      current.satchel = result.satchel;
      scope.onSatchel(result.satchel);
      scope.flush.current();
      setVigil(result.vigil);
    } });
  }

  function recover() {
    if (!stillAtAtelier()) return;
    const restored = recoverSomaVigil(scope.vigil.current, scope.travelled.current);
    if (!restored) return;
    scope.vigil.current = restored;
    scope.flush.current();
    setVigil(restored);
  }

  function advance(next: 'noon' | 'dusk') {
    if (!stillAtAtelier()) return;
    const current = scope.latest.current;
    const result = advanceSomaVigil(scope.vigil.current, next, scope.travelled.current, DAY_MS, current.diaryEvents);
    if (!result) return;
    scope.vigil.current = result.vigil;
    scope.travelled.current = result.travelled;
    if (result.diary !== current.diaryEvents) {
      current.diaryEvents = result.diary;
      scope.onDiary([...result.diary]);
    }
    scope.flush.current();
    setVigil(result.vigil);
    // A resumed vigil can reach dusk without the invitation having been opened in this session.
    if (next === 'dusk') {
      setInvited(true);
      EventBus.emitEvent('soma-vigil-clock', { travelled: result.travelled, hour: somaVigilHours.dusk, active: false });
    }
  }

  const close = () => setInvited(false);
  const shareNotes = () => {
    EventBus.emitEvent('soma-vigil-dawn', { receive: (dawn, travelled) => {
      setSchedule({ dawn, travelled });
      setInvited(true);
    } });
  };
  return {
    open,
    shareNotes: canBegin ? shareNotes : undefined,
    panel: open && (
      <Modal open label="The Three Pressings" onClose={active ? undefined : close} veilClassName="diary-veil activity-veil">
        <section className="diary expedition-prep soma-preparation folio folio-framed transition-paper notebook-settings" data-paper="fibre">
          <NarrativeCorners />
          <h2>The Three Pressings</h2>
          <Artwork sources={[plateFor('soma')]} className="soma-botanical-plate" alt="Botanical study of Soma" />
          {vigil?.stage === 'recovery' ? <>
            <p role="status">Vigil recovery</p>
            <p>The saved pressing could not be restored. Ila can resume the vigil from {vigil.resume} using the specimen already committed. The journey clock will stay where it is.</p>
            <button className="offer folio-stone" data-stone="lapis" onClick={recover}>Resume the vigil</button>
          </> : vigil ? <>
            <p role="status">{vigil.stage === 'dawn' ? 'Dawn' : vigil.stage === 'noon' ? 'Noon' : 'Dusk'}</p>
            <p>{dialogue?.[vigil.stage]}</p>
            {vigil.stage === 'dawn' && <button className="offer folio-stone" data-stone="lapis" onClick={() => advance('noon')}>Keep watch until noon</button>}
            {vigil.stage === 'noon' && <button className="offer folio-stone" data-stone="lapis" onClick={() => advance('dusk')}>Keep watch until dusk</button>}
            {vigil.stage === 'dusk' && <button className="offer folio-stone" data-stone="slate" onClick={close}>Return to the Atelier</button>}
          </> : schedule && <>
            <p>{dialogue?.introduction}</p>
            <p>{dialogue?.keeping}</p>
            <p>Next dawn is at 6:00 a.m. Beginning commits the one specimen and includes {dawnWait(Math.ceil((schedule.dawn - schedule.travelled) * 1440 / DAY_MS))}. The vigil ends at 6:00 p.m. after another 12 in-game hours. You can reload to resume at the last pressing.</p>
            <button className="offer folio-stone" data-stone="lapis" onClick={begin}>Begin at dawn</button>
            <button className="offer folio-stone" data-stone="slate" onClick={close}>Come back later</button>
          </>}
        </section>
      </Modal>
    )
  };
}
