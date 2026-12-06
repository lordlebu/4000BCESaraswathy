import { useEffect, useState } from 'react';
import { advanceSomaVigil, beginSomaVigil, mayBeginSomaVigil } from '../content/somaVigil';
import { SOMA_ATELIER, somaVigilHours } from '../content/somaVigilState';
import type { SomaVigilDialogue } from '../content/places';
import { DAY_MS } from '../game/dayNight';
import { EventBus } from '../game/EventBus';
import type { SomaScope } from './useSomaExpedition';
import { Artwork } from './Artwork';
import { plateFor } from './plates';
import { Modal } from './Modal';

export function useSomaVigil(scope: SomaScope, dialogue: SomaVigilDialogue | undefined,
  ready: boolean, map: string, poi: string | null) {
  const [vigil, setVigil] = useState(scope.vigil.current);
  const [invited, setInvited] = useState(false);
  const atAtelier = map === SOMA_ATELIER.map && poi === SOMA_ATELIER.poi;
  const active = !!vigil && vigil.stage !== 'dusk';
  const current = scope.latest.current;
  const canBegin = Boolean(ready && atAtelier && dialogue && (!scope.record.current || scope.record.current.phase === 'returned') &&
    mayBeginSomaVigil(vigil, current.progress, scope.flags.current, current.satchel, current.diaryEvents));
  const open = ready && atAtelier && (active || invited && (canBegin || vigil?.stage === 'dusk'));
  useEffect(() => {
    if (ready && atAtelier && active && vigil) EventBus.emitEvent('soma-vigil-clock', {
      travelled: scope.travelled.current, hour: somaVigilHours[vigil.stage], active: true
    });
  }, [ready, atAtelier, active, vigil, scope.travelled]);

  function stillAtAtelier() {
    const { fieldMapId, poiId } = scope.latest.current;
    return fieldMapId === SOMA_ATELIER.map && poiId === SOMA_ATELIER.poi;
  }

  function begin() {
    if (!canBegin || !stillAtAtelier()) return;
    EventBus.emitEvent('soma-vigil-dawn', { receive: dawn => {
      const current = scope.latest.current;
      const result = beginSomaVigil(scope.vigil.current, current.progress, scope.flags.current,
        current.satchel, current.diaryEvents, scope.travelled.current, dawn);
      if (!result) return;
      scope.vigil.current = result.vigil;
      scope.travelled.current = result.travelled;
      current.satchel = result.satchel;
      scope.onSatchel(result.satchel);
      scope.flush.current();
      setVigil(result.vigil);
    } });
  }

  function advance(next: 'noon' | 'dusk') {
    if (!stillAtAtelier()) return;
    const result = advanceSomaVigil(scope.vigil.current, next, scope.travelled.current,
      DAY_MS, scope.latest.current.diaryEvents);
    if (!result) return;
    scope.vigil.current = result.vigil;
    scope.travelled.current = result.travelled;
    if (result.diary !== scope.latest.current.diaryEvents) scope.onDiary([...result.diary]);
    scope.flush.current();
    setVigil(result.vigil);
    // A resumed vigil can reach dusk without the invitation having been opened in this session.
    if (next === 'dusk') {
      setInvited(true);
      EventBus.emitEvent('soma-vigil-clock', { travelled: result.travelled, hour: somaVigilHours.dusk, active: false });
    }
  }

  const close = () => setInvited(false);
  const shareNotes = () => setInvited(true);
  return {
    open,
    shareNotes: canBegin ? shareNotes : undefined,
    panel: open && (
      <Modal open label="The Three Pressings" onClose={active ? undefined : close} veilClassName="diary-veil activity-veil">
        <section className="diary expedition-prep soma-preparation">
          <h2>The Three Pressings</h2>
          <Artwork sources={[plateFor('soma')]} className="soma-botanical-plate" alt="Botanical study of Soma" />
          {vigil ? <>
            <p role="status">{vigil.stage === 'dawn' ? 'Dawn' : vigil.stage === 'noon' ? 'Noon' : 'Dusk'}</p>
            <p>{dialogue?.[vigil.stage]}</p>
            {vigil.stage === 'dawn' && <button className="offer" onClick={() => advance('noon')}>Keep watch until noon</button>}
            {vigil.stage === 'noon' && <button className="offer" onClick={() => advance('dusk')}>Keep watch until dusk</button>}
            {vigil.stage === 'dusk' && <button className="offer" onClick={close}>Return to the Atelier</button>}
          </> : <>
            <p>{dialogue?.introduction}</p>
            <p>{dialogue?.keeping}</p>
            <p>Ila will be at the bench at first light. Beginning commits the one specimen. You can reload to resume the vigil at its last pressing.</p>
            <button className="offer" onClick={begin}>Begin at dawn</button>
            <button className="offer" onClick={close}>Come back later</button>
          </>}
        </section>
      </Modal>
    )
  };
}
