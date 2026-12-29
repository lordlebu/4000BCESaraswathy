import { depart, offers } from '../content/interregional';
import { somaRailTicket } from '../content/somaRail';
import { somaVigilResume } from '../content/somaVigilState';
import { useMemo, useState } from 'react';
import { rangePeople } from '../content/archeryPeople';
import { EXPEDITION_WALKERS, type ExpeditionParty } from '../content/expeditionParty';
import type { NpcAppearanceJournal } from '../content/npcAppearance';
import { DAY_MS, railDepartureOrigin, stationClockMinutes } from '../game/dayNight';
import { loadJourney, saveJourney } from '../save';
import { beginRailJourney, MERU_RAIL_SERVICE, railBoardingOptions, railwayService } from '../content/railway';
import type { RailDirection } from '../content/railJourneyState';
import { characterFor, CHARACTERS } from '../game/characters';
import { passengerTrainArt } from '../game/railStationArt';
import type { StationMember } from '../game/scenes/RailPlatformScene';
import { stationLayout } from '../world/railStationLayout';
import { Modal } from './Modal';
import { RailSurroundings } from './RailSurroundings';
import { RailDock, railAction } from './RailDock';
import { MenuSheet } from './MenuSheet';
import type { RailPreviewFrame } from '../world/railPreview';
import { RailPlatformGame } from '../game/RailPlatformGame';
import './railStation.css';

type Service = NonNullable<ReturnType<typeof railwayService>>;
type Station = Service['stations'][number];

export function railStationParty(seed: string, character: string | undefined, party?: ExpeditionParty,
  journal?: NpcAppearanceJournal): StationMember[] {
  const core = character === 'mithra' ? [...EXPEDITION_WALKERS].reverse() : EXPEDITION_WALKERS;
  const members: StationMember[] = core.map(id => ({ id, art: id, name: CHARACTERS[id].name }));
  if (party?.recruits.length) {
    const people = rangePeople(seed, undefined, journal);
    for (const recruit of party.recruits) {
      const person = people.find(({ profile }) => profile.key === recruit.id);
      if (person) members.push({ id: recruit.id, art: person.actor.art, name: person.actor.name, look: person.look });
    }
  }
  return members;
}

export function publicRailMembers(seed: string, character: string | undefined, party?: ExpeditionParty, journal?: NpcAppearanceJournal) {
  if (party) return railStationParty(seed, character, party, journal);
  const lead = characterFor(character);
  return [{ id: lead.key, art: lead.key, name: lead.name }];
}

import { JourneyDial } from './SkyDial';
import { daylightName, duration } from '../game/worldTime';

export function railTime(minute: number): string {
  minute = Math.floor(minute);
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

function waitLabel(wait: number): string {
  wait = Math.ceil(wait);
  if (!wait) return 'Departs now';
  return `Wait ${Math.floor(wait / 60) ? `${Math.floor(wait / 60)}h ` : ''}${wait % 60 ? `${wait % 60}m` : ''}`.trim();
}

const dayLabel = (offset: number) => ['today', 'tomorrow', 'the day after tomorrow'][offset] ?? `in ${offset} days`;

function TrainExterior() {
  return <div className="rail-exterior" role="img" aria-label="Charcoal-fired locomotive coupled to two teak passenger coaches">
    <div className="rail-track-bed" style={{ backgroundImage: `url("${passengerTrainArt.groundTrack}")` }} />
    <img className="rail-locomotive" src={passengerTrainArt.locomotive} width="217" height="86" alt="" />
    <img className="rail-coach-first" src={passengerTrainArt.coach} width="264" height="79" alt="" />
    <img className="rail-coach-second" src={passengerTrainArt.coach} width="264" height="79" alt="" />
  </div>;
}

export function RailPlatform({ somaBoard, objective, intended, service, station, members, minute, onBoard, onReboard, publicBoarding = false, boardedHere = false, leaveRegion }: {
  somaBoard?: (direction: RailDirection) => void;
  objective?: string;
  intended?: string;
  service: Service;
  station: Station;
  members: readonly StationMember[];
  minute?: number;
  onBoard?: (direction: RailDirection) => void;
  boardedHere?: boolean;
  onReboard?: () => void;
  publicBoarding?: boolean;
  leaveRegion?: () => void;
}) {
  const [atBoarding, setAtBoarding] = useState(false);
  const [trainOpen, showTrain] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  if (!stationLayout(station.id)) return <p role="status">This platform is unavailable.</p>;
  const immersive = publicBoarding || !!onReboard;
  const options = railBoardingOptions(service, station, minute ?? 0).flatMap(option => {
    if (!intended) return [option];
    const stop = option.stops.find(s => s.event === 'arrival' && s.station.map === intended);
    return stop ? [{ ...option, destination: stop.station, duration: stop.offset,
      arrivalDay: option.departureDay + Math.floor((option.minute + stop.offset) / 1440) }] : [];
  });
  const backdrop = () => {
    const route = service.stations.findIndex(stop => stop.id === station.id);
    const frame: RailPreviewFrame = { minute: minute ?? 360, route, direction: 1,
      phase: 'Parked', station: station.id, platformOffset: 0, reduced: true };
    return <RailSurroundings still={station.id + frame.minute} frameAt={() => frame} />;
  };
  const exterior = () => showTrain(!trainOpen);
  const exteriorLabel = trainOpen ? 'Hide train exterior' : 'View train exterior';
  const waitingForDoor = atBoarding ? null : 'Walk to the marked coach door to board.';
  const controls = <p id="rail-platform-controls">Click or tap the ground to walk.<span className="rail-keyboard-hint"> Use arrow keys or WASD when the map has focus.</span></p>;
  const departures = <section className="rail-departures" aria-label="Departures">
    {minute !== undefined && !immersive && <p>Station clock · {railTime(minute)}</p>}
    <p>Party · {members.map(({ name }) => name).join(', ')}</p>
    {publicBoarding && <p>Ordinary boarding leaves Soma unchanged. {somaBoard
      ? 'Choose Soma boarding and leave at the booked endpoint to complete the leg. Getting off early ends the booking.'
      : 'For Soma boarding, prepare supplies at The Rail-Head or finish the observations, pack camp and regroup with the specimen in Meru.'}</p>}
    {objective && <p>Soma · {objective}</p>}
    {options.map(option => {
      const destination = service.stations.find(stop => stop.id === option.destination.id)!;
      const arrival = option.minute + option.duration;
      return <div className="rail-departure" key={option.direction}>
        <p><strong>{destination.name}</strong><br />
          Departs {minute === undefined ? 'daily' : dayLabel(option.departureDay)} at {immersive ? daylightName(option.minute) : railTime(option.minute)}
          {onBoard && <> · {immersive && option.wait ? 'Wait ' + duration(option.wait, minute) : waitLabel(option.wait)}</>}
          <br /><small>Arrives {minute === undefined ? 'the following day' : dayLabel(option.arrivalDay)} at {immersive ? daylightName(arrival) : railTime(arrival % 1440)}</small></p>
        {immersive && <details><summary>Itinerary</summary><p>Departs {dayLabel(option.departureDay)} at {railTime(option.minute)}</p><ol aria-label="Itinerary">{option.stops.map(stop =>
          <li key={stop.station.id + stop.event}>{stop.event === 'departure' ? 'Depart' : 'Arrive'} {service.stations.find(s => s.id === stop.station.id)?.name}
            {' · '}{dayLabel(option.departureDay + Math.floor((option.minute + stop.offset) / 1440))} {railTime((option.minute + stop.offset) % 1440)}</li>)}</ol></details>}
        {onBoard && !immersive && <button type="button" className="offer folio-stone" data-stone="lapis" disabled={!atBoarding}
          onClick={() => onBoard(option.direction)}>Board for {destination.name}</button>}
      </div>;
    })}
  </section>;
  return <>
    {immersive && minute !== undefined && <div className="road-clock"><JourneyDial minute={minute}/></div>}
    <RailPlatformGame minute={minute} hidden={trainOpen} fullscreen={immersive} id={station.id} label={`${station.name} platform and approach`} members={members}
      surroundings={immersive && backdrop()} returnToPlatform={boardedHere} onBoarding={setAtBoarding} />
    {trainOpen && <div className="rail-stage">{immersive && backdrop()}<TrainExterior /></div>}
    {immersive ? <>
      <div className="rail-walking-help">{!menuOpen && controls}</div>
      <RailDock label="Station" actions={[
        railAction('rail-departures', 'Departures', () => setMenuOpen(true)),
        railAction('rail-platform-exterior', exteriorLabel, exterior),
        ...(leaveRegion ? [railAction('rail-leave-region', `Leave for ${station.name}`, leaveRegion)] : []),
        ...(somaBoard ? options.map(option => railAction('rail-board-soma-' + option.direction,
          'Board for Soma · ' + service.stations.find(stop => stop.id === option.destination.id)!.name,
          () => somaBoard(option.direction), waitingForDoor)) : []),
        ...(onReboard ? [railAction('rail-reboard', 'Reboard train', onReboard, waitingForDoor)] :
          onBoard ? options.map(option => railAction(`rail-board-${option.direction}`,
            `Wait and board next train to ${service.stations.find(stop => stop.id === option.destination.id)!.name}`,
            () => onBoard(option.direction), waitingForDoor)) : [])
      ]}>{waitingForDoor ?? objective}</RailDock>
      {menuOpen && <MenuSheet seal="elephant" title="Station information" onClose={() => setMenuOpen(false)}>
        <p>{station.description}</p>
        {departures}
        {controls}
      </MenuSheet>}
    </> : <div className="rail-station-dock folio folio-ledger notebook-settings" data-paper="ruled">
      <details><summary>Station information</summary><p>{station.description}</p></details>
      {controls}
      {departures}
      {onBoard && waitingForDoor && <p>{waitingForDoor}</p>}
      <button type="button" className="offer folio-stone" aria-expanded={trainOpen} onClick={exterior}>{exteriorLabel}</button>
    </div>}
  </>;
}

export default function RailStation({ somaState, regrouped, intended, id, seed, character, party, journal, onClose, reviewHref, travelled, clockOrigin, beforeBoard, onBoarded }: {
  id: string;
  seed: string;
  character: string;
  party?: ExpeditionParty;
  journal: NpcAppearanceJournal;
  onClose: () => void;
  reviewHref?: string;
  travelled: number;
  clockOrigin: number;
  intended?: string;
  somaState?: Parameters<typeof somaRailTicket>[0];
  regrouped?: boolean;
  beforeBoard: () => boolean;
  onBoarded: () => void;
}) {
  const service = railwayService(MERU_RAIL_SERVICE);
  const station = service?.stations.find(stop => stop.id === id);
  const members = useMemo(() => publicRailMembers(seed, character, party, journal), [seed, character, party, journal]);
  const [error, setError] = useState('');
  const minute = stationClockMinutes(clockOrigin, travelled);
  const ticket = somaState && station && intended && somaRailTicket(somaState, station.map, intended, !!regrouped);
  function board(direction: RailDirection, forSoma = false) {
    if (!service || !station || !beforeBoard()) {
      setError('The current journey could not be saved.');
      return;
    }
    const current = loadJourney(seed);
    const option = railBoardingOptions(service, station, minute).find(o => o.direction === direction);
    if (!option || current.travelled !== travelled || current.fieldMapId !== station.map) {
      setError('The departure changed. Reopen the station to check the timetable.');
      return;
    }
    if (somaVigilResume(current.somaVigil)) {
      setError('The vigil is in progress. Resume it at the Quiet Atelier before departing.');
      return;
    }
    const destination = intended ? option.stops.find(e => e.event === 'arrival' && e.station.map === intended)?.station : option.destination;
    const offer = offers(station.map).find(o => o.mode === 'rail' && o.to === destination?.map);
    if (!destination || !offer || current.passage) {
      setError('Choose a service that calls at your destination.');
      return;
    }
    const booking = forSoma && somaRailTicket(current, station.map, destination.map, !!regrouped);
    if (forSoma && (!booking || booking !== ticket)) {
      setError('Soma preparation changed. Check the party, supplies and field notes before boarding.');
      return;
    }
    const party = current.expeditionParty;
    const patch = beginRailJourney(current, service, { passengerSeed: seed, runId: crypto.randomUUID(), direction, boarding: station, intendedStop: destination.id,
      localMinute: minute, expedition: party ? { id: booking || current.activeExpedition?.id || 'passenger-party', party } : undefined,
      passengers: party ? [] : [{ role: 'passenger', id: character, boardAt: station.id, destination: destination.id }]
    }, DAY_MS);
    if (!patch) {
      setError(current.railJourney ? 'This journey already has a boarded train. Reload to resume it.' :
        'The party could not be assigned places on this service. Your journey is still at the station.');
      return;
    }
    if (saveJourney(seed, { ...current, ...patch, passage: depart(offer, patch.travelled, patch.railJourney!.runId), railArrival: undefined, railWalkAt: undefined,
      railClockOrigin: railDepartureOrigin(option.minute, patch.travelled) })) onBoarded();
    else setError('Boarding could not be saved. You can retry at this door.');
  }
  return <Modal open label={station?.name ?? 'Passenger station'} onClose={onClose}>
    <section className="diary rail-station rail-full">
      <header className="rail-hud folio-compact"><h2>{station?.name ?? 'Passenger station'}</h2>
        <button type="button" className="offer" data-stone="slate" onClick={onClose}>Leave station</button></header>
      {station && service && <RailPlatform intended={intended} service={service} station={station} members={members} minute={minute} onBoard={board}
        somaBoard={ticket ? direction => board(direction, true) : undefined} publicBoarding />}
      {error && <p role="status">{error}</p>}
      {reviewHref && <a href={reviewHref} className="offer">Open boarding review</a>}
    </section>
  </Modal>;
}
