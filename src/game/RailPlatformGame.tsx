import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Phaser from 'phaser';
import { EventBus, type GameToUi } from './EventBus';
import { RailPlatformScene, type RailWalkingSpace, type StationMember } from './scenes/RailPlatformScene';
import { stationArt } from './railStationArt';
import { stationGround, stationLayout, STATION_HEIGHT, STATION_WIDTH } from '../world/railStationLayout';
import type { Point } from '../world/types';

export function RailPlatformGame({ minute, id, label, members, returnToPlatform, onBoarding, fullscreen, hidden, surroundings }: {
  minute?: number;
  id: string;
  label: string;
  members: readonly StationMember[];
  returnToPlatform: boolean;
  fullscreen?: boolean;
  hidden?: boolean;
  surroundings?: ReactNode;
  onBoarding: (atBoarding: boolean) => void;
}) {
  const station = useMemo(() => {
    const layout = stationLayout(id)!;
    const ground = stationGround(layout);
    const space: RailWalkingSpace = {
      minute, width: STATION_WIDTH, height: STATION_HEIGHT, zoom: fullscreen ? 3 : undefined, ground, props: layout.props,
      art: stationArt[layout.asset as keyof typeof stationArt], markers: [{ id: 'board', at: ground.boarding }]
    };
    return { space, entrance: ground.entrance, boarding: ground.boarding };
  }, [id, fullscreen, minute]);
  const last = useRef<{ id: string; at: Point } | undefined>(undefined);
  const initial = useMemo(() => last.current?.id === id ? last.current.at :
    returnToPlatform ? station.boarding : station.entrance, [hidden, id, returnToPlatform, station]);
  if (hidden) return null;
  return <RailWalkingGame space={station.space} entry={initial}
    label={label} members={members} surroundings={surroundings} onWalk={view => {
      if (view.settled) last.current = { id, at: view.at };
      onBoarding(view.marker === 'board');
    }} />;
}

export function RailWalkingGame({ space, entry, label, members, onWalk, surroundings, inert }: {
  space: RailWalkingSpace;
  entry: Point;
  surroundings?: ReactNode;
  inert?: boolean;
  label: string;
  members: readonly StationMember[];
  onWalk: (view: GameToUi['rail-platform-state']) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const onWalkRef = useRef(onWalk);
  useLayoutEffect(() => { onWalkRef.current = onWalk; }, [onWalk]);
  const generation = useRef(0);
  const reactId = useId();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(false);
    const node = host.current!;
    const surface = document.createElement('div');
    surface.className = 'rail-surface';
    const status = space.windowView ? document.createElement('p') : undefined;
    if (status) {
      status.className = 'rail-surface-status';
      status.setAttribute('role', 'status');
      status.textContent = 'Loading carriage…';
      surface.append(status);
    }
    node.prepend(surface);
    const session = `${reactId}:${++generation.current}`;
    const onPlatform = (view: GameToUi['rail-platform-state']) => {
      if (view.session !== session) return;
      node.dataset.at = `${view.at.x},${view.at.y}`;
      node.dataset.boarding = String(view.marker === 'board');
      node.dataset.members = view.members.join(',');
      node.dataset.settled = String(view.settled);
      node.dataset.viewTop = String(view.viewTop);
      node.dataset.viewLeft = String(view.viewLeft);
      node.dataset.zoom = String(view.zoom);
      // The scene first reports after it has subscribed to door commands.
      setReady(true);
      onWalkRef.current(view);
    };
    EventBus.onEvent('rail-platform-state', onPlatform);
    let game: Phaser.Game | undefined;
    const fitSurface = () => {
      const { clientWidth: width, clientHeight: height } = surface;
      if (game && width && height && (game.scale.width !== width || game.scale.height !== height)) {
        game.scale.resize(width, height);
      }
    };
    const start = () => {
      const { clientWidth: width, clientHeight: height } = surface;
      if (space.zoom && (!width || !height)) return;
      game = new Phaser.Game({
        type: Phaser.CANVAS,
        parent: surface,
        transparent: true,
        render: { pixelArt: true, antialias: false, roundPixels: true },
        // Phaser can reuse a station canvas with inline FIT dimensions from its pool.
        ...(space.zoom ? { canvasStyle: 'width: 100%; height: 100%; image-rendering: pixelated' } : {}),
        scale: space.zoom ? {
          mode: Phaser.Scale.NONE, width, height
        } : { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: space.width, height: space.height },
        input: { keyboard: { target: node }, touch: { capture: true } },
        scene: new RailPlatformScene({ space, entry, members, session, keyboardTarget: node,
          onFirstRender: status && (hasGround => {
            if (hasGround) status.remove();
            else status.textContent = 'Carriage artwork could not load.';
          })
        })
      });
    };
    start();
    // A wrapping dock can move the canvas without resizing it. Refresh its page
    // origin before Phaser translates this press into a walkable world cell.
    const focus = () => {
      if (game?.isBooted) game.scale.updateBounds();
      node.focus({ preventScroll: true });
    };
    node.addEventListener('pointerdown', focus, true);
    // Resizing clears the canvas. Do it inside the next game frame so the scene redraws before paint.
    const observer = space.zoom && new ResizeObserver(() => {
      if (!game) start();
      else {
        game.events.off(Phaser.Core.Events.PRE_STEP, fitSurface);
        game.events.once(Phaser.Core.Events.PRE_STEP, fitSurface);
      }
    });
    if (observer) observer.observe(surface);
    return () => {
      if (observer) observer.disconnect();
      EventBus.offEvent('rail-platform-state', onPlatform);
      node.removeEventListener('pointerdown', focus, true);
      game?.destroy(true);
      surface.remove();
      delete node.dataset.at;
      delete node.dataset.boarding;
      delete node.dataset.members;
      delete node.dataset.settled;
      delete node.dataset.viewLeft;
      delete node.dataset.zoom;
    };
  }, [space, entry, members, reactId]);

  const showMarkers = (space.zoom ?? 0) >= 3;
  const surfaceClass = space.cutaway ? 'rail-coach-surface rail-cutaway-surface' : space.windowView ? 'rail-coach-surface' : '';
  return <><div className="rail-stage folio-compact">{surroundings}<div ref={host} className={`rail-platform ${surfaceClass}`}
    role="application" aria-label={label} tabIndex={0} inert={inert} aria-describedby={space.windowView ? 'rail-coach-controls' : 'rail-platform-controls'}>
    {showMarkers && <div className="rail-markers">{[...space.markers].sort((a, b) => a.at.x - b.at.x).map(marker => {
      const button = <button key={marker.id} type="button" className="offer rail-marker" data-marker={marker.id} disabled={!ready}
        onClick={event => {
          event.stopPropagation();
          EventBus.emitEvent('walk-to-rail-door', { session: `${reactId}:${generation.current}`, marker: marker.id });
          host.current?.focus({ preventScroll: true });
        }}>{marker.id === 'gangway' ? 'Gangway' : 'Coach door'}</button>;
      return space.cutaway ? <div key={marker.id} className="rail-door-label" data-door-label={marker.id} hidden>
        <span className="rail-door-leader" aria-hidden="true" />{button}
      </div> : button;
    })}</div>}
    </div></div>
    {!showMarkers && space.markers.some(marker => marker.id === 'board') && <button type="button" className="offer folio-stone" disabled={!ready} onClick={() => {
      EventBus.emitEvent('walk-to-rail-door', { session: `${reactId}:${generation.current}` });
      host.current?.focus({ preventScroll: true });
    }}>Walk to coach door</button>}</>;
}
