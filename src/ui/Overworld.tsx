import { GoalsSection, type GoalRow } from './GoalsSection';
import { offers } from '../content/interregional';
// The travel layer: which country you are in, and what you can reach from it.
//
// This used to say a drawn map would be "the engine making up canon", and it was right at the
// time: canon stated the edges between field maps and nothing else -- no coordinates, no routes,
// no distances. Canon now holds coordinates, so drawing them is reading canon rather than
// inventing it, and the noun/verb line is intact. The geometry is worked out in
// `content/overworldMap.ts`, which is pure and tested; this file only paints it.
//
// **The list stays.** It is the accessible rendering -- `e2e/reachable.spec.ts` requires every
// control to be a 40px target at six viewport sizes, and an SVG node is not that. The drawing
// sits above it as orientation, and every place remains reachable by a real button underneath.

import type { LocationFacts } from '../content/directions';
import type { Point, World } from '../world/types';
import { band } from '../world/classify';
import { pointKey } from '../world/pathfind';
import { surveyVisit, EAST_TRAIL_CLUE, SCAR_CLUE, WEST_TRAIL_CLUE } from '../content/meru';
import { poi, fieldMap, fieldMaps, mayLeaveFrom, neighboursOf, poisOn } from '../content/places';
import { labelAnchor, nodeFor, overworldShape, viewBoxFor } from '../content/overworldMap';
import { discoveriesAt } from '../content/knowledge';
import { isComplete, rungOf, type Progress } from '../journey';
import { STANDING_WORDS, standingOn } from '../content/standing';
import { Modal } from './Modal';

/** A projection of the current journey. Only ink the parts of the bake
 * already seen. A pin follows the same predecessor chain as its step count. */
export type TrailSurvey = LocationFacts & {
  region?: string; ascent?: boolean; world: World; selected?: Point; flags: readonly string[];
};

export function TrailSketch({ trail }: { trail: TrailSurvey }) {
  const { world, seen, places, routes, flags, from } = trail;
  const ground = ['', '', '', '', '', ''];
  for (const row of world.tiles) for (const tile of row) {
    if (!seen.has(pointKey(tile))) continue;
    const layer = tile.track ? 5 : tile.road || tile.plank ? 3 :
      ['sea', 'river', 'wetland'].includes(tile.biome) ? 4 : band(tile.elevation);
    ground[layer] += `M${tile.x} ${tile.y}h1v1h-1Z`;
  }
  const line: string[] = [];
  let cursor: Point | null | undefined = trail.selected;
  while (cursor && seen.has(pointKey(cursor)) && routes.has(pointKey(cursor)) && line.length <= routes.size) {
    line.push(`${cursor.x + .5},${cursor.y + .5}`);
    cursor = routes.get(pointKey(cursor))?.previous;
  }
  const known = places.filter(p => seen.has(pointKey(p.at)));
  const visited = (id: string) => flags.includes(surveyVisit(id));
  return <section className="diary-section">
    <h3>{trail.region ? fieldMap(trail.region)?.name : trail.ascent ? 'Ascent' : 'Foothill'} survey</h3>
    <svg role="img" aria-label="Remembered ground. North is up. Your position is red and a selected path is blue."
      viewBox={`0 0 ${world.width} ${world.height}`} style={{ width: '100%', height: 'min(32dvh, 270px)', background: '#efe1bf' }}>
      {ground.map((d, i) => d && <path key={i} d={d} fill={['#adb584','#a99674','#70685e','#fae5a6','#699ba5','#754632'][i]} />)}
      {line.length > 1 && <polyline points={line.join(' ')} fill="none" stroke="#175773" strokeWidth=".45" />}
      {known.map(({ poiId, at }) => <circle key={poiId} cx={at.x + .5} cy={at.y + .5} r=".57" stroke="#463620"
        strokeWidth=".23" fill={visited(poiId) ? '#463620' : '#fff3ce'}><title>{poi(poiId)?.name}</title></circle>)}
      <circle cx={from.x + .5} cy={from.y + .5} r=".41" fill="#b02716" stroke="white" strokeWidth=".12"/>
    </svg>
    <p>Red marks your position. Filled circles mark visits. Pale tracks show the trails you have seen.</p>
    {known.filter(p => !routes.has(pointKey(p.at)) || pointKey(p.at) === pointKey(from)).map(({poiId, at}) =>
      <p key={poiId}>{poi(poiId)?.name} · {pointKey(at) === pointKey(from) ? 'Here' : 'No known route yet'}</p>)}
    {trail.region ? null : trail.ascent ? <p>The woodland path leads south. Keep the narrow passes in sight for the descent.</p> : <details><summary>Trail notes</summary>
      {!known.some(p => p.poiId === 'poi_meru_west_habitat') && <p>{WEST_TRAIL_CLUE}</p>}
      {!known.some(p => p.poiId === 'poi_meru_east_habitat') && <p>{EAST_TRAIL_CLUE}</p>}
      <p>{SCAR_CLUE}</p>
    </details>}
  </section>;
}

export interface OverworldProps {
  routes?: (destination: string) => React.ReactNode;
  current: string;
  progress: Progress;
  /** Strangers met, as the save keeps them -- one of the things a map knows you by. */
  met: readonly string[];
  /** The place the traveller stands in, or null. Travel is offered only at a cart point. */
  standingOn?: string | null;
  trail?: TrailSurvey;
  localRoutes?: readonly GoalRow[];
  open: boolean;
  onTravel: (fieldMapId: string) => void;
  onClose: () => void;
}

/** What the player has done here, so a place they have worked reads differently from a new one. */
function standing(progress: Progress, fieldMapId: string): { seen: number; done: number; of: number } {
  const ids = poisOn(fieldMapId).flatMap((p) => discoveriesAt(p.id).map((d) => d.id));
  const unique = [...new Set(ids)];
  return {
    seen: unique.filter((id) => rungOf(progress, id) >= 0).length,
    done: unique.filter((id) => isComplete(progress, id)).length,
    of: unique.length
  };
}

/**
 * The continent, drawn.
 *
 * Orientation rather than navigation: nothing here is clickable, because the buttons below are
 * the way to travel and two ways to do one thing is two things to keep in step.
 *
 * The viewBox is fitted to the placed maps rather than set to canon's full 0-100 square. Four
 * maps never fill that square, and drawing it whole left a band of empty page below the
 * continent as tall as the continent itself.
 */
function OverworldSketch({ current, reachable }: { current: string; reachable: string[] }) {
  const shape = overworldShape();
  if (shape.nodes.length === 0) return null;

  const near = new Set(reachable);
  return (
    <section className="diary-section">
      <h3>The country</h3>
      <svg
        className="overworld-sketch"
        viewBox={viewBoxFor(shape)}
        role="img"
        aria-label="A sketch of the known world, with roads between the places you can walk to."
      >
        {shape.edges.map((e) => {
          const a = nodeFor(shape, e.from)!;
          const b = nodeFor(shape, e.to)!;
          return (
            <line
              key={`${e.from}|${e.to}`}
              className="overworld-road"
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
            />
          );
        })}
        {shape.nodes.map((n) => {
          const state =
            n.id === current ? 'overworld-here' : near.has(n.id) ? 'overworld-near' : 'overworld-far';
          return (
            <g key={n.id} className={state}>
              <circle className="overworld-dot" cx={n.x} cy={n.y} r={n.id === current ? 4 : 3} />
              {/* The outermost labels anchor inward, or the easternmost name runs off the
                  viewBox -- padding is in canon's units and a name's width is in glyphs. */}
              <text
                className="overworld-name"
                x={n.x}
                y={n.y - 6}
                textAnchor={labelAnchor(shape, n)}
              >
                {n.name}
              </text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}

export function Overworld({ routes, trail, localRoutes, current, progress, met, standingOn: at = null, open, onTravel, onClose }: OverworldProps) {
  if (!open) return null;

  const here = fieldMap(current);
  const reachable = neighboursOf(current);
  if (routes) for (const o of offers(current)) {
    const map = fieldMap(o.to);
    if (map && !reachable.includes(map)) reachable.push(map);
  }
  // The map can be read from anywhere; the cart only leaves from its own yard. See `mayLeaveFrom`.
  const leave = mayLeaveFrom(current, at);

  return (
    <Modal open label="Where to go" onClose={onClose}>
      <section className="diary diary-filling folio-compact">
        <header className="diary-head">
          <div>
            <h2>Where to go</h2>
            <p className="diary-sub">
              {here
                ? `You are on ${here.name}. ${STANDING_WORDS[standingOn(here.id, { finished: (id) => isComplete(progress, id), met }).standing]}.`
                : 'Nowhere in particular.'}
            </p>
          </div>
          <button type="button" className="diary-close" onClick={onClose}>
            Close
          </button>
        </header>

        {trail && <TrailSketch trail={trail} />}
        {localRoutes && <GoalsSection rows={localRoutes} heading="Known paths on foot" />}
        <OverworldSketch current={current} reachable={reachable.map((m) => m.id)} />

        <section className="diary-section">
          <h3>From here</h3>
          {!leave.ok && reachable.length > 0 && current !== 'field_map_aravali' && (
            <p className="muted overworld-cart">
              {/* Where, then what to do: the sheet was the only place either was said, and a player
                  who read "the cart leaves from" was left to guess that the Travel buttons wake up
                  there. Its keeper says so in person too -- "Ask about the road". */}
              {leave.why} Walk there and open this again to set out.
            </p>
          )}
          {localRoutes && reachable.length === 0 ? (
            <p>Walk back to Base Camp for the expedition return, or ask at the station about trains.</p>
          ) : reachable.length === 0 ? (
            <p className="muted">
              Nothing is authored beyond this place yet. The road exists; the country at the end
              of it has not been written.
            </p>
          ) : (
            reachable.map((m) => {
              const s = standing(progress, m.id);
              return (
                <div key={m.id} className="look">
                  <div className="look-text">
                    <h4>{m.name}</h4>
                    <p className="muted">
                      {m.scale === 'large' ? 'A wide country' : 'A small place'} ·{' '}
                      {s.seen === 0
                        ? 'you have not been'
                        : `${s.done} of ${s.of} understood`}
                      {/* How the map knows you, in words and never a number -- `standing.ts`. Only
                          once you have been: "a stranger here" says nothing about a map not seen. */}
                      {s.seen > 0 &&
                        ` · ${STANDING_WORDS[standingOn(m.id, { finished: (id) => isComplete(progress, id), met }).standing]}`}
                    </p>
                  </div>
                  {routes ? routes(m.id) : <button type="button" data-stone="lapis" onClick={() => onTravel(m.id)} disabled={!leave.ok}>
                    Travel
                  </button>}
                </div>
              );
            })
          )}
        </section>

        {/* Everywhere else canon knows about, including places not joined to this one. Shown
            rather than hidden: a naturalist knows the plateau exists before they can walk to it. */}
        {fieldMaps.length > reachable.length + 1 && (
          <section className="diary-section">
            <h3>Elsewhere</h3>
            {fieldMaps
              .filter((m) => m.id !== current && !reachable.some((r) => r.id === m.id))
              .map((m) => (
                <p key={m.id} className="muted">
                  {m.name} — no road from here.
                </p>
              ))}
          </section>
        )}
      </section>
    </Modal>
  );
}
