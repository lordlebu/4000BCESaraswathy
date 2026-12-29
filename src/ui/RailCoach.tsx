import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MERU_COACH_A, MERU_COACH_B, type RailInteriorPosition, type RailJourney } from '../content/railJourneyState';
import { railVendorOffers } from '../content/railVendor';
import { nameOf } from '../content/making';
import { affording, count, type Satchel } from '../content/satchel';
import type { Point } from '../world/types';
import { passengerArt } from '../content/railPassengers';
import { RailWalkingGame } from '../game/RailPlatformGame';
import type { GameToUi } from '../game/EventBus';
import type { RailWalkingSpace, StationMember } from '../game/scenes/RailPlatformScene';
import { EXTERIOR_HEIGHT, EXTERIOR_WIDTH, startRailExterior } from '../game/railExteriorView';
import { attachRailWindowView } from '../game/railWindowView';
import { RAIL_CUTAWAY_ZOOM } from '../game/railCutawayView';
import { railPreviewLight } from '../game/railExteriorScenery';
import { RailPassengerConversation } from './RailPassengerConversation';
import { RailSurroundings } from './RailSurroundings';
import { RailDock, railAction } from './RailDock';
import { TileActions, type TileAction } from './TileActions';
import { MenuSheet } from './MenuSheet';
import { coachLayout, canLeaveCoach, COACH_HEIGHT, COACH_WIDTH, COACH_ZOOM,
  type RailSeat, crossCoachGangway, restoreCoachPosition, passengerExitPath, nearbyCoachPlaces } from '../world/railCoachLayout';
import { atStationCell } from '../world/railStationLayout';
import { type RailPreviewFrame } from '../world/railPreview';
import aGround from '../../assets/railway/coach-a.webp?no-inline';
import aForeground from '../../assets/railway/coach-a-foreground.webp?no-inline';
import aFrames from '../../assets/railway/coach-a-window-frames.webp?no-inline';
import aPanes from '../../assets/railway/coach-a-window-mask.webp?no-inline';
import bGround from '../../assets/railway/coach-b.webp?no-inline';
import bForeground from '../../assets/railway/coach-b-foreground.webp?no-inline';
import bFrames from '../../assets/railway/coach-b-window-frames.webp?no-inline';
import bPanes from '../../assets/railway/coach-b-window-mask.webp?no-inline';
import landscapes from '../../assets/railway/window-landscapes.webp?no-inline';
import './railCoach.css';

const art = {
  [MERU_COACH_A]: { ground: aGround, foreground: aForeground, windowFrames: aFrames, windowMask: aPanes },
  [MERU_COACH_B]: { ground: bGround, foreground: bForeground, windowFrames: bFrames, windowMask: bPanes }
};
const title = { [MERU_COACH_A]: 'Coach A', [MERU_COACH_B]: 'Coach B' };

export function RailExterior({ frameAt }: { frameAt: () => RailPreviewFrame }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => startRailExterior(canvas.current!, frameAt), [frameAt]);
  return <canvas ref={canvas} className="rail-exterior-animation" width={EXTERIOR_WIDTH} height={EXTERIOR_HEIGHT}
    aria-label="Animated train exterior" role="img" />;
}

export interface PassengerTurnover {
  action: 'stepped off' | 'boarded';
  passengers: RailJourney['manifest'];
  start: number;
}

export function RailCoach({ run, saved, members, canReturn, stationNames, onReturn, persistPosition, getFrame,
  outside, children, doorLabel, onboard, turnover, satchel, trade, journeyActions = [], journeyMenu, onSkipArrival }: {
  run: RailJourney; saved?: RailInteriorPosition; members: readonly StationMember[];
  canReturn: boolean; stationNames: Readonly<Record<string, string>>; onReturn: () => void;
  persistPosition: (next: RailInteriorPosition) => boolean; getFrame: () => RailPreviewFrame;
  satchel?: Satchel; trade?: (id: string, sold: number) => boolean;
  onboard?: RailJourney['manifest']; turnover?: PassengerTurnover;
  outside: boolean; children?: React.ReactNode; doorLabel: string; journeyActions?: readonly TileAction[];
  journeyMenu?: (close: () => void) => ReactNode;
  onSkipArrival?: () => void;
}) {
  const [entry, setEntry] = useState(() => restoreCoachPosition(run.runId, saved));
  const [arrivalSequence] = useState(turnover); // Only the freshly committed checkpoint animates.
  const [atMarker, setMarker] = useState<string>();
  const [standing, setStanding] = useState<Point>();
  const [sitting, setSitting] = useState<number>();
  const [activity, setActivity] = useState('');
  const [talkingTo, setTalkingTo] = useState<string>();
  const [journeyOpen, setJourneyOpen] = useState(false);
  const seatPose = useRef<RailSeat | undefined>(undefined);
  const [trouble, setTrouble] = useState('');
  const position = useRef(entry);
  const persisted = useRef(saved);
  const latestFrame = useRef(getFrame);
  latestFrame.current = getFrame;
  const coach = entry.coachId;
  const other = coach === MERU_COACH_A ? MERU_COACH_B : MERU_COACH_A;
  const layout = useMemo(() => coachLayout(coach), [coach]);
  const near = standing && onboard && nearbyCoachPlaces(layout, coach, standing, onboard, members[0]!.id, run.direction === 'outbound');
  const neighbour = near?.neighbour;
  const space = useMemo<RailWalkingSpace>(() => {
    const frameAt = () => latestFrame.current();
    const seated = (onboard ?? []).flatMap(passenger => {
      const art = passengerArt(passenger.id);
      const at = passenger.place === undefined ? undefined : layout.places[passenger.place];
      return passenger.coachId === coach && at && art ? [{ id: passenger.id, at, pose: layout.cushions[passenger.place!]!, art }] : [];
    });
    return {
      turnover: arrivalSequence?.passengers.flatMap((p, index) => {
        const art = passengerArt(p.id);
        if (!art || p.place === undefined) return [];
        const path = passengerExitPath(layout, coach, p.coachId, p.place);
        return path.length > 1 ? [{ id: p.id, art, start: arrivalSequence.start + index * 100,
          path: arrivalSequence.action === 'boarded' ? path.reverse() : path }] : [];
      }),
      tableTops: coach === MERU_COACH_B ? [55, 169] : undefined,
      sittingAt: onboard ? () => seatPose.current : undefined,
      passengerClearance: [layout.entry, layout.fromGangway, layout.gangway],
      seated, width: COACH_WIDTH, height: COACH_HEIGHT, zoom: onboard ? RAIL_CUTAWAY_ZOOM : COACH_ZOOM, art: art[coach], props: layout.props,
      cutaway: onboard ? { coach, frameAt } : undefined,
      windowView: { url: landscapes, attach: (scene, synchronizedFrame) =>
        attachRailWindowView(scene, coach, synchronizedFrame ?? frameAt, !!synchronizedFrame) },
      ground: layout.ground,
      markers: coach === MERU_COACH_A
        ? [{ id: 'gangway', at: layout.gangway }, { id: 'platform', at: layout.entry }]
        : [{ id: 'gangway', at: layout.gangway }]
    };
  }, [coach, layout, onboard, arrivalSequence]);

  function persist(next: RailInteriorPosition) {
    if (!persistPosition(next)) {
      setTrouble('The carriage position could not be saved.');
      return false;
    }
    setTrouble('');
    persisted.current = next;
    return true;
  }

  function walked({ at, settled, marker }: GameToUi['rail-platform-state']) {
    if (onSkipArrival) return;
    setMarker(marker);
    setStanding(settled ? at : undefined);
    if (!settled) {
      sit(undefined);
      return;
    }
    const next = { runId: run.runId, coachId: coach, at };
    position.current = next;
    if (persisted.current?.coachId !== coach || !atStationCell(persisted.current.at, at)) persist(next);
  }

  function cross() {
    const next = atMarker === 'gangway' && crossCoachGangway(position.current);
    if (!next || !persist(next)) return;
    sit(undefined);
    setStanding(undefined);
    position.current = next;
    setMarker(undefined);
    setEntry(next);
  }

  function sit(place?: number) {
    seatPose.current = place === undefined ? undefined : layout.cushions[place];
    setSitting(place);
    setActivity('');
    setTalkingTo(undefined);
  }

  function leave() {
    if (canReturn && atMarker === 'platform' && canLeaveCoach(position.current) && persist(position.current)) onReturn();
  }

  useEffect(() => {
    sit(undefined);
    setStanding(undefined);
    setEntry(position.current);
    setMarker(undefined);
  }, [outside]);

  const actions: TileAction[] = [];
  if (!outside) {
    if (atMarker === 'gangway' || !onboard) {
      actions.push(railAction('rail-cross', `Enter ${title[other]}`, cross, atMarker === 'gangway' ? null : 'Walk to the gangway.'));
    }
    if (coach === MERU_COACH_A && (canReturn || !onboard)) {
      actions.push(railAction('rail-platform', doorLabel, leave,
        canReturn && atMarker === 'platform' ? null : 'Available at the platform door when the train stops.'));
    }
    if (sitting !== undefined) {
      actions.push(railAction('rail-stand', 'Stand up', () => sit()));
      if (coach === MERU_COACH_A) actions.push(railAction('rail-rest', 'Rest here',
        () => setActivity('You rest on the bench as the journey continues.')));
    } else if (near?.seat !== undefined) {
      actions.push(railAction('rail-sit', coach === MERU_COACH_A ? 'Sit on bench' :
        near.seat < 8 ? 'Sit at dining table' : 'Take communal seat', () => sit(near.seat)));
    }
    if (near?.window) actions.push(railAction('rail-window', 'Look through window', () => {
      setActivity(canReturn ? `From the window you can see ${stationNames[run.lastStop.id]}.` :
        `The landscape passes in the ${railPreviewLight(getFrame().minute).sky.label} light on the line from ${stationNames[run.lastStop.id]}.`);
    }));
    if (near?.table && satchel) actions.push(railAction('rail-provisions', 'Check personal provisions', () => {
      const provisions = [...new Set([...affording(satchel, 'eat'), ...(count(satchel, 'item_water_skin') ? ['item_water_skin'] : [])])];
      setActivity(provisions.length ? provisions.map(id => `${nameOf(id)} × ${count(satchel, id)}`).join(' · ') : 'Your satchel holds no provisions.');
    }));
    if (neighbour) actions.push(railAction('rail-talk', neighbour.role === 'vendor' ? 'Speak to travelling vendor' :
      'Speak to fellow traveller', () => setTalkingTo(neighbour.id)));
  }

  const shortLabels: Readonly<Record<string, string>> = {
    'rail-cross': title[other], 'rail-platform': 'Platform', 'rail-stand': 'Stand', 'rail-sit': 'Sit', 'rail-talk': 'Talk'
  };
  const primary = onboard && actions.find(action => action.blocked === null && shortLabels[action.id]);
  const closeJourney = () => setJourneyOpen(false);
  const secondary = actions.filter(action => action !== primary).map(action => ({ ...action, onDo: () => {
    closeJourney();
    action.onDo();
  } }));
  const dockActions = onSkipArrival ? [railAction('rail-skip-arrival', 'Skip travel scene', onSkipArrival)] : journeyMenu ? [
    ...(primary ? [{ ...primary, label: shortLabels[primary.id]! }] : []),
    railAction('rail-journey', 'Journey', () => setJourneyOpen(true)), ...journeyActions
  ] : [...actions, ...journeyActions];

  return <div className="rail-coach-review">
    {!onboard && <h2>{outside ? 'Train exterior' : title[coach]}</h2>}
    {outside ? <div className="rail-stage"><RailSurroundings frameAt={getFrame} /><RailExterior frameAt={getFrame} /></div> :
      <RailWalkingGame key={coach} space={space} entry={entry.at} label={`${title[coach]} interior`} members={members}
        onWalk={walked} inert={!!onSkipArrival} />}
    {!outside && <p id="rail-coach-controls" className="rail-walking-help">Click or tap the floor to walk.<span className="rail-keyboard-hint"> Use arrow keys or WASD when the map has focus.</span></p>}
    <RailDock label={outside ? 'Train exterior' : title[coach]} actions={dockActions} compact={!!journeyMenu}>
      {(activity || trouble) && <span role="status">{trouble || activity}</span>}
    </RailDock>
    {journeyOpen && journeyMenu && <MenuSheet seal="elephant" title="Journey" onClose={closeJourney}>
      <TileActions stone="sandstone" actions={secondary} label="Nearby actions" />
      {journeyMenu(closeJourney)}
    </MenuSheet>}
    {children}
    {!outside && neighbour?.id === talkingTo && neighbour && <RailPassengerConversation passenger={neighbour}
      origin={stationNames[neighbour.boardAt]!} destination={stationNames[neighbour.destination]!} day={Math.floor(getFrame().minute / 1440)} onClose={() => setTalkingTo(undefined)}>
      {neighbour.role === 'vendor' && trade && satchel && run.vendorSales !== null && railVendorOffers.map(offer => {
        const sold = run.vendorSales?.[offer.id] ?? 0;
        return <button key={offer.id} className="activity-choice folio-stone" data-stone="lapis"
          disabled={sold >= offer.limit || count(satchel, offer.payment.id) < offer.payment.quantity}
          onClick={() => {
            if (trade(offer.id, sold)) {
              setEntry(position.current);
              setTalkingTo(undefined);
              setActivity(`Received ${offer.goods.quantity} × ${nameOf(offer.goods.id)}.`);
            }
          }}>Give {offer.payment.quantity} × {nameOf(offer.payment.id)} for {offer.goods.quantity} × {nameOf(offer.goods.id)} ({offer.limit - sold} left)</button>;
      })}
    </RailPassengerConversation>}
  </div>;
}
