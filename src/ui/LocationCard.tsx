import { placeCandidates } from './places';
import { JourneyDial } from './SkyDial';
import { duration } from '../game/worldTime';
import { DAY_MS } from '../game/dayNight';
import type { Passage } from '../content/interregional';
import { fieldMap, npc, poi, roadBetween } from '../content/places';
import { Artwork } from './Artwork';
import { bindingCandidates } from './visualBinding';
import { roadBinding } from './journeyArt';
import { Modal } from './Modal';

export function LocationCard({ passage: p, now, error, onContinue, minute }: { minute?: number;
  passage: Passage; now?: number; error?: string; onContinue: () => void;
}) {
  const departing = p.phase === 'departure';
  const place = poi(p.phase === 'arrival' ? p.landing : p.origin)!;
  const road = roadBetween(p.from, p.to);
  const title = departing ? 'Setting out' : p.phase === 'return' ? 'Home again' : 'Arrival';
  return <Modal open label={title} onClose={onContinue}>
    <section className="opening journey folio folio-framed transition-paper notebook-settings">
      {minute !== undefined && <JourneyDial minute={minute} />}
      <h2>{title} · {place.name}</h2>
      {p.mode === 'rail' && <Artwork className="opening-plate" sources={placeCandidates(place.id)} />}
      {road && p.mode !== 'rail' && <Artwork sources={[...placeCandidates(place.id), ...bindingCandidates(roadBinding(road))]} className="opening-plate" />}
      <p className="journey-where">{p.phase === 'return' ? fieldMap(p.from)?.name :
        fieldMap(p.from)?.name + ' → ' + fieldMap(p.to)?.name}</p>
      {departing && <p>{npc(p.organizer)?.name} · {p.mode === 'rail' ? 'Meru Passenger Railway' : road?.keeper.line}</p>}
      {road && p.mode === 'overland' && p.phase !== 'return' && <p>{departing ? road.prose[0] : road.prose.at(-1)}</p>}
      <p className="journey-arrival">{place.arrival}</p>
      {!departing && now !== undefined && <p>Travel time · {duration(Math.max(0, now - p.started) * 1440 / DAY_MS)}</p>}
      {error && <p role="alert">{error}</p>}
      <footer className="opening-foot"><button autoFocus className="offer folio-stone" onClick={onContinue}>
        {departing ? 'Begin journey' : 'Continue'}</button></footer>
    </section>
  </Modal>;
}
