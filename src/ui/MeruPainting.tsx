import { art } from './art';

type Scene = 'entrance' | 'crossing' | 'shelter' | 'ridge' | 'cave' | 'mist' |
  'lake' | 'marici' | 'duel' | 'greeting' | 'custody' | 'report';

// Prose and controls remain complete if the painting cannot be fetched.
export function MeruPainting({ scene }: { scene: Scene }) {
  const url = art('events', 'meru-' + scene);
  return url ? <img key={url} className="meru-painting" alt="" src={url}
    width={704} height={528} decoding="async" onError={e => { e.currentTarget.hidden = true; }} /> : null;
}
