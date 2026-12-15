import { placeCandidates } from './places';
import { stationArt } from '../game/railStationArt';
import type { Passage } from '../content/interregional';
import { fieldMap, npc, poi, roadBetween } from '../content/places';
import { Artwork } from './Artwork';
import { bindingCandidates } from './visualBinding';
import { roadBinding } from './journeyArt';
import { Modal } from './Modal';

export function LocationCard({ passage: p, error, onContinue }: {
  passage: Passage; error?: string; onContinue: () => void;
}) {
  const departing = p.phase === 'departure';
  const place = poi(p.phase === 'arrival' ? p.landing : p.origin)!;
  const road = roadBetween(p.from, p.to);
  const title = departing ? 'Setting out' : p.phase === 'return' ? 'Home again' : 'Arrival';
  return <Modal open label={title} onClose={onContinue}>
    <section className="opening journey folio folio-framed transition-paper notebook-settings">
      <h2>{title} · {place.name}</h2>
      {p.mode === 'rail' && <Artwork className="opening-plate" sources={[
        stationArt[place.fieldMap === 'field_map_aravali' ? 'rail-head' :
          place.fieldMap === 'field_map_narmada' ? 'plateau' : 'foothills'].ground
      ]} />}
      {road && p.mode !== 'rail' && <Artwork sources={[...placeCandidates(place.id), ...bindingCandidates(roadBinding(road))]} className="opening-plate" />}
      <p className="journey-where">{p.phase === 'return' ? fieldMap(p.from)?.name :
        fieldMap(p.from)?.name + ' → ' + fieldMap(p.to)?.name}</p>
      {departing && <p>{npc(p.organizer)?.name} · {p.mode === 'rail' ? 'Meru Passenger Railway' : road?.keeper.line}</p>}
      <p className="journey-arrival">{place.arrival}</p>
      {error && <p role="alert">{error}</p>}
      <footer className="opening-foot"><button autoFocus className="offer folio-stone" onClick={onContinue}>
        {departing ? 'Begin journey' : 'Continue'}</button></footer>
    </section>
  </Modal>;
}
