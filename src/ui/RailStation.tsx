import { useState } from 'react';
import { EXPEDITION_WALKERS } from '../content/expeditionParty';
import { MERU_RAIL_SERVICE, railBoardingOptions, railwayService } from '../content/railway';
import type { RailDirection } from '../content/railJourneyState';
import { CHARACTERS } from '../game/characters';
import railHead from '../../assets/railway/rail-head.webp?no-inline';
import plateau from '../../assets/railway/plateau.webp?no-inline';
import foothills from '../../assets/railway/foothills.webp?no-inline';
import exterior from '../../assets/railway/passenger-train.webp?no-inline';
import { Modal } from './Modal';
import './railStation.css';

type Service = NonNullable<ReturnType<typeof railwayService>>;
type Station = Service['stations'][number];

const layouts = {
  station_aravali_rail_head: { art: railHead, entrance: [50, 83], waiting: [52, 65], platform: [71, 35] },
  station_narmada_plateau: { art: plateau, entrance: [41, 84], waiting: [47, 67], platform: [75, 34] },
  station_meru_foothills: { art: foothills, entrance: [90, 76], waiting: [50, 61], platform: [86, 35] }
} as const;

type Position = 'entrance' | 'waiting' | 'platform';
const stopLabel: Record<Position, string> = {
  entrance: 'Station entrance', waiting: 'Waiting area', platform: 'Boarding entrance'
};

export function railTime(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

function waitLabel(wait: number): string {
  if (!wait) return 'Departs now';
  return `Wait ${Math.floor(wait / 60) ? `${Math.floor(wait / 60)}h ` : ''}${wait % 60 ? `${wait % 60}m` : ''}`.trim();
}

export function RailPlatform({ service, station, partyNames, minute, onBoard, boardedHere = false }: {
  service: Service;
  station: Station;
  partyNames?: readonly string[];
  minute: number;
  onBoard?: (direction: RailDirection) => void;
  boardedHere?: boolean;
}) {
  const [position, setPosition] = useState<Position>(boardedHere ? 'platform' : 'entrance');
  const [trainOpen, showTrain] = useState(false);
  const layout = layouts[station.id as keyof typeof layouts];
  if (!layout) return <p role="status">This platform is unavailable.</p>;
  const [x, y] = layout[position];
  const options = railBoardingOptions(service, station, minute);
  return <>
    <p>{station.description}</p>
    <div className="rail-platform" data-position={position}>
      <img className="rail-plate" src={layout.art} width="288" height="271" alt={`${station.name} platform and approach`} />
      {EXPEDITION_WALKERS.map((id, i) => <span aria-hidden="true" key={id} className="rail-walker" style={{
        left: `${x + (i ? 5 : -5)}%`, top: `${y}%`, backgroundImage: `url("${CHARACTERS[id].url}")`
      }} />)}
    </div>
    <nav className="rail-locations" aria-label="Station locations">
      {(Object.keys(stopLabel) as Position[]).map(stop => <button key={stop} type="button" className="offer"
        aria-pressed={position === stop} onClick={() => setPosition(stop)}>{stopLabel[stop]}</button>)}
    </nav>
    <section className="rail-departures" aria-label="Departures">
      {onBoard && <p>{partyNames
        ? `Party · ${partyNames.join(', ')}`
        : 'Assemble Varuna and Mithra by boarding together.'}</p>}
      {options.map(option => {
        const destination = service.stations.find(stop => stop.id === option.destination.id)!;
        const arrival = option.minute + option.duration;
        return <div className="rail-departure" key={option.direction}>
          <p><strong>{destination.name}</strong> · {railTime(option.minute)}
            {onBoard && <> · {waitLabel(option.wait)}</>}
            <br /><small>Arrives {arrival >= 1440 ? 'next day ' : ''}{railTime(arrival % 1440)}</small></p>
          {onBoard && <button type="button" className="offer" disabled={position !== 'platform'}
            onClick={() => onBoard(option.direction)}>Board for {destination.name}</button>}
        </div>;
      })}
      {onBoard && position !== 'platform' && <p>Go to the boarding entrance to board.</p>}
    </section>
    <button type="button" className="offer" aria-expanded={trainOpen} onClick={() => showTrain(!trainOpen)}>
      {trainOpen ? 'Hide train exterior' : 'View train exterior'}
    </button>
    {trainOpen && <img className="rail-exterior" src={exterior} width="878" height="118"
      alt="Charcoal-fired locomotive coupled to two teak passenger coaches" />}
  </>;
}

export default function RailStation({ id, onClose, reviewHref }: {
  id: string;
  onClose: () => void;
  reviewHref?: string;
}) {
  const service = railwayService(MERU_RAIL_SERVICE);
  const station = service?.stations.find(stop => stop.id === id);
  return <Modal open label={station?.name ?? 'Passenger station'} onClose={onClose}>
    <section className="diary rail-station">
      <header><h2>{station?.name ?? 'Passenger station'}</h2>
        <button type="button" className="offer" onClick={onClose}>Leave station</button></header>
      {station && service && <RailPlatform service={service} station={station} minute={0} />}
      <p>Timetable preview</p>
      {reviewHref && <a href={reviewHref} className="offer">Open boarding review</a>}
    </section>
  </Modal>;
}
