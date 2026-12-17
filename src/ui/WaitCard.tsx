import { placeCandidates } from './places';
import { npc, poi, roadBetween } from '../content/places';
import type { Offer } from '../content/interregional';
import { Artwork } from './Artwork';
import { bindingCandidates } from './visualBinding';
import { roadBinding } from './journeyArt';
import { Modal } from './Modal';
import { JourneyDial } from './SkyDial';

export function WaitCard({ offer, place, returned, error, minute, confirm, resume, leave }: {
  offer?: Offer; place: string; returned: boolean; error?: string; minute: number;
  confirm: () => void; resume: () => void; leave: () => void;
}) {
  const name = offer && npc(offer.organizer)?.name;
  const road = offer && roadBetween(offer.from, offer.to);
  const title = returned ? name + ' returns' : 'Waiting at ' + poi(place)?.name;
  return <Modal open label={title} onClose={resume}>
    <section key={title} className="opening journey folio folio-framed transition-paper notebook-settings wait-plate">
      <h2>{title}</h2>
      <JourneyDial minute={minute}/>
      <Artwork className="opening-plate" sources={[...placeCandidates(place), ...(road ? bindingCandidates(roadBinding(road)) : [])]} />
      <p>{returned ? name + ' has returned. You can check the preparations together.' :
        name ? name + ' is away. You can gather the party and check your supplies here until the keeper returns.' :
        'The archery ground is closed. Wait here until the first light of morning.'}</p>
      {error && <p role="alert">{error}</p>}
      <footer className="opening-foot">
        {!returned && <button className="offer folio-stone" onClick={confirm}>Wait for {name ?? 'first light'}</button>}
        {name && <button className="offer folio-stone" onClick={resume}>{returned ? 'Speak with ' + name : 'Continue preparing'}</button>}
        <button className="offer folio-stone" onClick={leave}>Leave</button>
      </footer>
    </section>
  </Modal>;
}
