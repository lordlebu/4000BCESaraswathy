import { useEffect, useId, useRef } from 'react';
import Phaser from 'phaser';
import { EventBus, type GameToUi } from '../game/EventBus';
import { RailPlatformScene, type StationMember } from '../game/scenes/RailPlatformScene';
import { STATION_HEIGHT, STATION_WIDTH } from '../world/railStationLayout';

export function RailPlatformGame({ id, label, members, returnToPlatform, onBoarding }: {
  id: string;
  label: string;
  members: readonly StationMember[];
  returnToPlatform: boolean;
  onBoarding: (atBoarding: boolean) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const generation = useRef(0);
  const reactId = useId();
  useEffect(() => {
    const node = host.current!;
    const surface = document.createElement('div');
    surface.className = 'rail-surface';
    node.replaceChildren(surface);
    const session = `${reactId}:${++generation.current}`;
    const onPlatform = (view: GameToUi['rail-platform-state']) => {
      if (view.session !== session) return;
      node.dataset.at = `${view.at.x},${view.at.y}`;
      node.dataset.boarding = String(view.boarding);
      node.dataset.members = view.members.join(',');
      onBoarding(view.boarding);
    };
    EventBus.onEvent('rail-platform-state', onPlatform);
    const focus = () => node.focus({ preventScroll: true });
    node.addEventListener('pointerdown', focus);
    const game = new Phaser.Game({
      type: Phaser.CANVAS,
      parent: surface,
      render: { pixelArt: true, antialias: false, roundPixels: true },
      scale: {
        mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: STATION_WIDTH, height: STATION_HEIGHT
      },
      input: { keyboard: { target: node }, touch: { capture: true } },
      scene: new RailPlatformScene({ id, members, returnToPlatform, session, keyboardTarget: node })
    });
    return () => {
      EventBus.offEvent('rail-platform-state', onPlatform);
      node.removeEventListener('pointerdown', focus);
      game.destroy(true);
      surface.remove();
      delete node.dataset.at;
      delete node.dataset.boarding;
      delete node.dataset.members;
    };
  }, [id, members, returnToPlatform, onBoarding, reactId]);

  return <div ref={host} className="rail-platform" role="application" aria-label={label} tabIndex={0}
    aria-describedby="rail-platform-controls" />;
}
