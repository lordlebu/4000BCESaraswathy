// The React component that owns the Phaser game's lifecycle — and nothing else.
//
// It renders one empty div and never re-renders it. All communication goes through the EventBus,
// so a keystroke in the seed field cannot cause the game to tear down and rebuild.

import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { practiceOpen } from './worldTime';
import type { ExpeditionScene } from './scenes/ExpeditionScene';
import { WorldScene } from './scenes/WorldScene';
import { EventBus, type UiToGame } from './EventBus';
import { CHECK_MS, KEEP, describeStall, isStall, lateness, remember, type Stall } from './stall';

export interface PhaserGameProps {
  seed: string;
  discovered: string[];
  fieldMapId: string;
  /** Who is walking. Read once, like the seed: changing it must not rebuild the game. */
  characterId: string;
  /**
   * How far the journey has walked, from the save. **Handed back so a reload is the same day.**
   * The save kept it for exactly this and nothing passed it on, so every reload was day nought again:
   * the day count, the travellers' legs, the camps and the rumours all started over.
   */
  travelled?: number;
  /** The vehicles this journey has been lent, from the save's flags -- see `content/firsts.ts`. */
  lent?: string[];
  arrivalPoi?: string;
}

export function PhaserGame({ seed, discovered, fieldMapId, characterId, travelled = 0, lent = [], arrivalPoi }: PhaserGameProps) {
  const container = useRef<HTMLDivElement>(null);
  // Held in a ref, not state: changing it must never trigger a render.
  const game = useRef<Phaser.Game | null>(null);
  // The first journey's data has to reach `create()`, but must not restart the scene afterwards.
  const initial = useRef({ seed, discovered, fieldMapId, characterId, travelled, lent, arrivalPoi });

  useEffect(() => {
    const node = container.current;
    if (game.current || !node) return;

    // React StrictMode mounts, tears down and mounts again. Phaser appends its canvas during an
    // asynchronous boot step and defers its own teardown to a game-loop tick that never arrives
    // once the game is destroyed, so the two can interleave either way round:
    //
    //   * teardown after the canvas is appended — handled by removing that canvas below;
    //   * teardown *before* it is appended — the abandoned game still adds its canvas afterwards,
    //     which is why the container is also swept clean here, on the way in.
    //
    // Miss either and two maps end up stacked in the same box, both running, and every
    // `.map-surface canvas` query is ambiguous.
    node.replaceChildren();

    const instance = new Phaser.Game({
      type: Phaser.AUTO,
      parent: node,
      backgroundColor: '#1b1420',
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: '100%',
        height: '100%'
      },
      render: {
        // Linear filtering, stated rather than inherited.
        //
        // This is the default, so setting it changes nothing today — which is the point of writing
        // it down. The ground is painted now (`docs/art-brief.md`), and smooth is what painted art
        // wants when it is scaled. Under the previous pixel-art direction the correct value was the
        // opposite, and the fact that neither was ever declared is how the game shipped a 32-pixel
        // tile drawn at ~80 pixels through a filter nobody had chosen.
        //
        // If tiles ever look soft again, the bug is the source resolution (TILE_SIZE, and what
        // `tools/build-terrain.js` emitted), not this line.
        pixelArt: false,
        antialias: true,
        // Sprites land on whole pixels. Painted art is forgiving about this, but the figure is
        // still 26x40 pixel art walking over it, and a half-pixel offset is what makes a drawn
        // figure shimmer as it moves.
        roundPixels: true
      },
      // Nothing here moves under physics — the player steps between tiles on a tween.
      scene: [WorldScene]
    });
    game.current = instance;
    instance.scene.start('WorldScene', initial.current);

    // Mirror the camera's zoom onto the container. One attribute, written only when it moves:
    // it makes the zoom observable to a test without that test having to read pixels, and it
    // is the first thing worth looking at when the camera misbehaves.
    const onZoom = ({ zoom }: { zoom: number }) => node.setAttribute('data-zoom', String(zoom));
    EventBus.onEvent('zoom-changed', onZoom);

    let rangeLoading = false;
    let rangeOpen = false;
    let expeditionLoading = false;
    let expeditionOpen = false;
    let stationOpen = false;
    const canPractise = () => {
      const road = instance.scene.getScene('ExpeditionTravel') as ExpeditionScene | null;
      const world = instance.scene.getScene('WorldScene') as WorldScene;
      return practiceOpen(expeditionOpen && road ? road.clockMinute() : world.clockMinute());
    };
    const enterArchery = async ({ seed, party, practice }: UiToGame['enter-archery']) => {
      const world = instance.scene.getScene('WorldScene') as WorldScene;
      if (!canPractise() || stationOpen || rangeLoading || rangeOpen || expeditionLoading || (practice ? !expeditionOpen : expeditionOpen || !world.canEnterArchery())) return;
      rangeLoading = true;
      try {
        const { ArcheryScene } = await import('./scenes/ArcheryScene');
        const rangeId = practice ? 'lothal' : world.canEnterArchery();
        if (game.current !== instance || !rangeId || !canPractise()) return;
        if (!instance.scene.keys.ArcheryRange) instance.scene.add('ArcheryRange', ArcheryScene);
        world.clearArcheryInput();
        instance.scene.sleep(practice ? 'ExpeditionTravel' : 'WorldScene');
        rangeOpen = true;
        EventBus.emitEvent('archery-visibility', { open: true });
        instance.scene.start('ArcheryRange', { seed, rangeId, party, practice, canPractise });
      } catch (error) {
        console.error('[archery] could not open the range', error);
        if (game.current !== instance) return;
        rangeOpen = false;
        instance.scene.wake(expeditionOpen ? 'ExpeditionTravel' : 'WorldScene');
        EventBus.emitEvent('archery-visibility', { open: false, failed: true });
      } finally {
        rangeLoading = false;
      }
    };
    const exitArchery = (faded = false) => {
      if (!rangeOpen) return;
      instance.scene.stop('ArcheryRange');
      const world = instance.scene.getScene('WorldScene') as WorldScene;
      world.clearArcheryInput();
      instance.scene.wake(expeditionOpen ? 'ExpeditionTravel' : 'WorldScene');
      rangeOpen = false;
      EventBus.emitEvent('archery-visibility', { open: false, faded });
    };
    const closeAtNight = () => { if (rangeOpen && !canPractise()) exitArchery(true); };
    instance.events.on(Phaser.Core.Events.PRE_STEP, closeAtNight);
    const enterExpedition = async ({ seed, party, trip, session, travelled }: UiToGame['enter-expedition']) => {
      const world = instance.scene.getScene('WorldScene') as WorldScene;
      if (stationOpen || rangeLoading || expeditionLoading || expeditionOpen) return;
      if (!world.canEnterExpedition(trip)) {
        EventBus.emitEvent('expedition-visibility', { open: false, failed: true });
        return;
      }
      expeditionLoading = true;
      try {
        const { ExpeditionScene } = await import('./scenes/ExpeditionScene');
        if (game.current !== instance) return;
        if (!world.canEnterExpedition(trip)) {
          EventBus.emitEvent('expedition-visibility', { open: false, failed: true });
          return;
        }
        if (!instance.scene.keys.ExpeditionTravel) instance.scene.add('ExpeditionTravel', ExpeditionScene);
        world.clearArcheryInput();
        if (rangeOpen) {
          instance.scene.stop('ArcheryRange');
          rangeOpen = false;
          EventBus.emitEvent('archery-visibility', { open: false });
        } else instance.scene.sleep('WorldScene');
        expeditionOpen = true;
        EventBus.emitEvent('expedition-visibility', { open: true });
        instance.scene.start('ExpeditionTravel', { seed, party, trip, session, travelled, world: world.expeditionWorld(),
          phaseOrigin: () => world.expeditionPhaseOrigin() });
      } catch (error) {
        console.error('[expedition] could not open the road', error);
        if (game.current !== instance) return;
        if (expeditionOpen) instance.scene.wake('WorldScene');
        expeditionOpen = false;
        EventBus.emitEvent('expedition-visibility', { open: false, failed: true });
      } finally {
        expeditionLoading = false;
      }
    };
    const exitExpedition = ({ travelled }: UiToGame['exit-expedition']) => {
      if (!expeditionOpen) return;
      expeditionOpen = false;
      instance.scene.stop('ExpeditionTravel');
      const world = instance.scene.getScene('WorldScene') as WorldScene;
      world.finishExpedition(travelled);
      instance.scene.wake('WorldScene');
      EventBus.emitEvent('expedition-visibility', { open: false });
    };
    EventBus.onEvent('enter-expedition', enterExpedition);
    EventBus.onEvent('exit-expedition', exitExpedition);
    EventBus.onEvent('enter-archery', enterArchery);
    EventBus.onEvent('exit-archery', exitArchery);
    const showStation = ({ open }: UiToGame['rail-station-overlay']) => {
      if (open === stationOpen || rangeOpen || expeditionOpen) return;
      stationOpen = open;
      const world = instance.scene.getScene('WorldScene') as WorldScene;
      world.clearArcheryInput();
      if (open) instance.scene.sleep('WorldScene');
      else instance.scene.wake('WorldScene');
    };
    const readRailClock = ({ receive }: UiToGame['read-rail-clock']) => {
      if (rangeOpen || expeditionOpen || instance.scene.isActive('WorldScene')) {
        receive((instance.scene.getScene('WorldScene') as WorldScene).expeditionPhaseOrigin());
      }
    };
    EventBus.onEvent('read-rail-clock', readRailClock);
    EventBus.onEvent('rail-station-overlay', showStation);

    /**
     * Notice when the page stopped answering, because the report from play is a freeze nobody here
     * can reproduce -- see `stall.ts` for what was tried.
     *
     * Mounted beside the game rather than inside the scene: a stall is a whole-page event, and if
     * Phaser is the thing that wedged then a check living in its update loop is the one thing that
     * cannot report it.
     *
     * Three channels because the report comes from a phone, where only some of them are reachable:
     * a console line for remote devtools, `window.__stalls` for a spec or a paste, and
     * `localStorage` so it survives the reload that usually follows a freeze.
     */
    const stalls: { list: Stall[] } = { list: [] };
    const win = window as unknown as { __stalls?: Stall[] };
    win.__stalls = stalls.list;
    let due = performance.now() + CHECK_MS;
    const watchdog = window.setInterval(() => {
      const now = performance.now();
      const lateBy = lateness(due, now);
      due = now + CHECK_MS;
      if (!isStall(lateBy, document.visibilityState === 'hidden')) return;
      const walker = (window as unknown as { __walker?: () => unknown }).__walker?.() ?? null;
      const stall: Stall = { lateBy, at: now, walker };
      stalls.list = remember(stalls.list, stall, KEEP);
      win.__stalls = stalls.list;
      console.warn(`[stall] ${describeStall(stall)}`);
      // Wrapped: a private window raises on access rather than returning null, which is the same
      // hazard `preferences.ts` documents -- and a watchdog that throws is worse than none.
      try {
        window.localStorage.setItem('sot.stalls', JSON.stringify(stalls.list));
      } catch {
        /* no store, nothing to do */
      }
    }, CHECK_MS);

    return () => {
      window.clearInterval(watchdog);
      EventBus.offEvent('zoom-changed', onZoom);
      EventBus.offEvent('enter-archery', enterArchery);
      EventBus.offEvent('read-rail-clock', readRailClock);
      EventBus.offEvent('rail-station-overlay', showStation);
      EventBus.offEvent('exit-archery', exitArchery);
      instance.events.off(Phaser.Core.Events.PRE_STEP, closeAtNight);
      EventBus.offEvent('enter-expedition', enterExpedition);
      EventBus.offEvent('exit-expedition', exitExpedition);
      game.current = null;
      // Held before destroying: `destroy` clears the reference, and this is the one canvas we know
      // belongs to this game, so removing it cannot take a newer mount's canvas with it.
      const canvas = instance.canvas;
      instance.destroy(true);
      canvas?.remove();
    };
  }, []);

  return <div className="map-surface" ref={container} aria-label="Generated Jambhudweepa world map" />;
}
