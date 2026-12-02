import { drawProgress, weaponAnchors, weaponGeometry } from '../src/game/archeryPresentation';
import { describe, expect, it } from 'vitest';
import { ArcheryRange, QUIVER, type ActorSpec, type RangeCommand } from '../src/world/archery';

import { rangePeople } from '../src/content/archeryPeople';
import { HARAPPA_RANGE, LOTHAL_RANGE } from '../src/world/archeryLayout';

const { cover: COVER, rack: RACK } = HARAPPA_RANGE;
const mithra = (range: ArcheryRange) => range.actors.find(actor => actor.id === 'mithra')!;
const mithraView = (range: ArcheryRange) => range.view().actors.find(actor => actor.id === 'mithra')!;

const tick = (range: ArcheryRange, frames = 1) => {
  for (let i = 0; i < frames; i++) range.step();
};
const send = (range: ArcheryRange, command: RangeCommand) => {
  range.command(command);
  tick(range);
};
const draw = (range: ArcheryRange) => {
  send(range, { type: 'prepare' });
  tick(range, 70);
};

describe('Twin Cities practice archery', () => {
  it('paces each shot through the full cycle and consumes only one arrow under repeated release', () => {
    const range = new ArcheryRange('shots');
    expect(range.player.phase).toBe('ready');
    send(range, { type: 'prepare' });
    expect(range.player.phase).toBe('nock');
    send(range, { type: 'release' });
    expect(range.player.ammunition).toBe(QUIVER);
    tick(range, 19);
    expect(range.player.phase).toBe('aim');
    tick(range, 20);
    expect(range.player.phase).toBe('draw');
    tick(range, 32);
    expect(range.view().canRelease).toBe(true);
    for (let i = 0; i < 6; i++) range.command({ type: 'release' });
    tick(range);
    expect(range.player.phase).toBe('release');
    expect(range.player.ammunition).toBe(QUIVER - 1);
    tick(range, 10);
    expect(range.player.phase).toBe('recover');
    send(range, { type: 'prepare' });
    send(range, { type: 'release' });
    tick(range, 40);
    expect(range.player.phase).toBe('ready');
    expect(range.player.ammunition).toBe(QUIVER - 1);
  });

  it.each([
    { type: 'move', vector: { x: 1, d: 0 } }, { type: 'move', vector: { x: 0, d: -1 } }, { type: 'stance' },
    { type: 'ceasefire' }
  ] as const)('cancels a pending release on the same tick as $type', interruption => {
    const range = new ArcheryRange('cancel');
    draw(range);
    expect(range.view().canRelease).toBe(true);
    range.command({ type: 'release' });
    range.command(interruption);
    tick(range);
    expect(range.player.ammunition).toBe(QUIVER);
    expect(range.arrows).toHaveLength(0);
  });

  it('normalizes diagonal movement and stops at the cover footprint', () => {
    const east = new ArcheryRange('movement');
    const diagonal = new ArcheryRange('movement');
    const start = { x: east.player.x, d: east.player.d };
    send(east, { type: 'move', vector: { x: 1, d: 0 } });
    send(diagonal, { type: 'move', vector: { x: 1, d: -1 } });
    tick(east, 10);
    tick(diagonal, 10);
    expect(diagonal.player.d).toBeLessThan(start.d);
    expect(Math.hypot(diagonal.player.x - start.x, diagonal.player.d - start.d)).toBeCloseTo(east.player.x - start.x);
    Object.assign(east.player, { x: COVER.min.x - 20, d: COVER.min.d + 6 });
    tick(east, 30);
    expect(east.player.x).toBeLessThan(COVER.min.x);
  });

  it.each([
    { target: 'north', facing: 'up', axis: 'd', sign: -1 },
    { target: 'south', facing: 'down', axis: 'd', sign: 1 },
    { target: 'west', facing: 'left', axis: 'x', sign: -1 },
    { target: 'east', facing: 'right', axis: 'x', sign: 1 }
  ] as const)('offsets the launch and flies toward the $target target', ({ target, facing, axis, sign }) => {
    const range = new ArcheryRange('cardinal');
    send(range, { type: 'target', target });
    draw(range);
    expect(range.player.facing).toBe(facing);
    send(range, { type: 'release' });
    const flight = range.arrows[0]!.flight;
    expect((flight.start[axis] - range.player[axis]) * sign).toBeGreaterThan(0);
    expect((flight.end[axis] - flight.start[axis]) * sign).toBeGreaterThan(0);
  });

  it('flies diagonally and can replay both a hit and an assisted miss', () => {
    const shoot = (seed: string) => {
      const range = new ArcheryRange(seed);
      Object.assign(range.player, { x: 112, d: 305 });
      draw(range);
      send(range, { type: 'release' });
      const flight = range.arrows[0]!.flight;
      expect(flight.start.d).toBeLessThan(range.player.d);
      expect(flight.end.d).toBeLessThan(flight.start.d);
      expect(flight.end.x).toBeGreaterThan(flight.start.x);
      tick(range, 95);
      return range.view().hits;
    };
    const results = Array.from({ length: 25 }, (_, i) => shoot(`aim-${i}`));
    expect(results).toContain(0);
    expect(results).toContain(1);
    expect(results).toEqual(Array.from({ length: 25 }, (_, i) => shoot(`aim-${i}`)));
  });

  it('blocks a shot with low cover when crouched and clears it when standing', () => {
    const range = new ArcheryRange('cover');
    Object.assign(range.player, { x: COVER.min.x - 11, d: COVER.min.d + 12 });
    send(range, { type: 'stance' });
    draw(range);
    expect(range.view().playerStatus).toBe('Blocked');
    send(range, { type: 'stance' });
    draw(range);
    expect(range.view().canRelease).toBe(true);
  });

  it('respects another archer in the aim path and lets autonomous practice reposition', () => {
    const range = new ArcheryRange('reposition');
    Object.assign(range.player, { x: 253, d: 256 });
    Object.assign(mithra(range), { x: 224, d: 256 });
    expect(mithraView(range).assignedTarget).toBeNull();
    send(range, { type: 'target', target: 'east' });
    send(range, { type: 'select', actorId: 'mithra' });
    send(range, { type: 'order', order: 'ready' });
    tick(range, 73);
    expect(mithraView(range).status).toBe('Blocked');
    expect(mithra(range).ammunition).toBe(QUIVER);
    send(range, { type: 'order', order: 'practise' });
    send(range, { type: 'select', actorId: 'mithra' });
    send(range, { type: 'target', target: 'north' });
    expect(mithraView(range).assignedTarget).toBe('east');
    tick(range, 145);
    expect(mithra(range).d).not.toBe(256);
    expect(mithra(range).ammunition).toBeLessThan(QUIVER);
    send(range, { type: 'ceasefire' });
    const left = mithra(range).ammunition;
    tick(range, 120);
    expect(mithra(range).ammunition).toBe(left);
    expect(mithraView(range).status).toBe('Ceasefire acknowledged');
    expect(mithraView(range).assignedTarget).toBeNull();
  });

  it('stops an airborne practice arrow harmlessly when a friendly walks into its path', () => {
    const range = new ArcheryRange('friendly-in-flight');
    draw(range);
    send(range, { type: 'release' });
    Object.assign(mithra(range), { x: 323, d: 256 });
    tick(range, 12);
    expect(range.arrows).toHaveLength(0);
    expect(range.impacts[0]?.kind).toBe('friendly');
    expect(range.view().result).toBe('A practice arrow dropped harmlessly.');
    expect(mithra(range).ammunition).toBe(QUIVER);
  });

  it('switches the controller without transferring gear, orders, ammunition or stale inputs', () => {
    const range = new ArcheryRange('control');
    const varuna = range.player;
    const companion = mithra(range);
    varuna.ammunition = 2;
    send(range, { type: 'select', actorId: companion.id });
    send(range, { type: 'order', order: 'ready' });
    draw(range);
    expect(companion.prepared).toBe(true);
    expect(range.view().canRelease).toBe(true);
    const before = { x: companion.x, d: companion.d };
    range.command({ type: 'release' });
    range.command({ type: 'move', vector: { x: 1, d: 0 } });
    range.command({ type: 'control', actorId: companion.id });
    tick(range, 3);
    expect(range.player).toBe(companion);
    expect(companion).toMatchObject({ ...before, equipment: 'practice-bow', ammunition: QUIVER, order: null, prepared: false });
    expect(varuna).toMatchObject({ ammunition: 2, order: null, prepared: false });
    expect(range.arrows).toHaveLength(0);
    send(range, { type: 'control', actorId: varuna.id });
    expect(range.player).toBe(varuna);
  });

  it('uses the rack footprint for walking while a high shot clears it', () => {
    const range = new ArcheryRange('rack-block');
    Object.assign(range.player, { x: RACK.x - 28, d: RACK.d });
    send(range, { type: 'move', vector: { x: 1, d: 0 } });
    tick(range, 35);
    expect(range.player.x).toBeLessThan(RACK.x - 16);
    expect(range.view().canReplenish).toBe(false);
    send(range, { type: 'move', vector: { x: 0, d: 0 } });
    send(range, { type: 'target', target: 'east' });
    draw(range);
    expect(range.view().canRelease).toBe(true);
  });

  it('prepares a group without releasing and fires ready archers together despite a blocked teammate', () => {
    const trainee = (id: string, x: number, d: number): ActorSpec => ({
      id, name: id, art: 'traveller-carrier', spawn: { x, d },
      controllable: false, equipment: 'practice-bow', competency: 3
    });
    const range = new ArcheryRange('volley', HARAPPA_RANGE, [trainee('clear', 425, 313), trainee('blocked', 180, 256)]);
    Object.assign(range.player, { x: 210, d: 256 });
    send(range, { type: 'select-group' });
    send(range, { type: 'assign-target', target: 'east' });
    send(range, { type: 'order', order: 'ready' });
    tick(range, 90);
    expect(range.actors.every(actor => actor.ammunition === QUIVER)).toBe(true);
    expect(range.view().actors.find(actor => actor.id === 'blocked')?.status).toBe('Blocked');
    send(range, { type: 'order', order: 'fire' });
    expect(range.arrows.map(arrow => arrow.owner)).toEqual(['mithra', 'clear']);
    expect(range.actors.find(actor => actor.id === 'blocked')?.ammunition).toBe(QUIVER);
    send(range, { type: 'select-group' });
    range.command({ type: 'order', order: 'fire' });
    range.command({ type: 'ceasefire' });
    tick(range, 180);
    expect(range.actors.map(actor => actor.ammunition)).toEqual([5, 4, 4, 5]);
    expect(range.actors.every(actor => !actor.prepared && actor.order === null)).toBe(true);
  });

  it('reserves distinct group positions, routes around scenery and supports hold, follow and withdrawal', () => {
    const roster = rangePeople('living-yard');
    expect(roster).toEqual(rangePeople('living-yard'));
    expect(new Set(roster.map(({ look }) => look.portraitId)).size).toBe(3);
    const range = new ArcheryRange('living-yard', HARAPPA_RANGE, roster.map(({ actor }) => actor));
    const crew = range.actors.filter(actor => actor.equipment && actor !== range.player);
    send(range, { type: 'select-group' });
    send(range, { type: 'move-here', point: { x: 405, d: 191 } });
    const destinations = crew.map(actor => actor.destination!);
    expect(new Set(destinations.map(point => `${point.x}:${point.d}`)).size).toBe(3);
    tick(range, 300);
    for (const [index, actor] of crew.entries()) expect(actor).toMatchObject({ ...destinations[index], order: null });
    send(range, { type: 'order', order: 'follow' });
    send(range, { type: 'move', vector: { x: -1, d: 0 } });
    tick(range, 27);
    send(range, { type: 'move', vector: { x: 0, d: 0 } });
    send(range, { type: 'order', order: 'hold' });
    expect(crew.every(actor => actor.order === null && actor.destination === null)).toBe(true);
    send(range, { type: 'order', order: 'withdraw' });
    tick(range, 360);
    expect(crew.every(actor => actor.d > 360 && actor.order === null)).toBe(true);
    for (const actor of crew) for (const other of range.actors) {
      if (actor !== other) expect(Math.hypot(actor.x - other.x, actor.d - other.d)).toBeGreaterThanOrEqual(18);
    }
  });

  it('blocks walking through a target stand without making the scoring face scenery', () => {
    const range = new ArcheryRange('stand');
    const target = HARAPPA_RANGE.targets[0];
    Object.assign(range.player, { x: target.x, d: target.d + 32 });
    send(range, { type: 'move', vector: { x: 0, d: -1 } });
    tick(range, 28);
    expect(range.player.d).toBeGreaterThan(target.d + 10);
    expect(range.player.d).toBeLessThan(target.d + 15);
    send(range, { type: 'move', vector: { x: 0, d: 0 } });
    send(range, { type: 'target', target: 'north' });
    draw(range);
    expect(range.view().canRelease).toBe(true);
    send(range, { type: 'release' });
    tick(range, 18);
    expect(range.impacts[0]?.kind).toBe('target');
  });

  it('lets a trainee practise, rest, visit the rack and return independently', () => {
    const spec = rangePeople('self-directed')[1]!.actor;
    const range = new ArcheryRange('self-directed', HARAPPA_RANGE, [spec]);
    const trainee = range.actors.find(actor => actor.id === spec.id)!;
    const state = () => range.view().actors.find(actor => actor.id === spec.id)!.status;

    for (let i = 0; i < 420 && trainee.shots < 2; i++) tick(range);
    expect(trainee.ammunition).toBe(QUIVER - 2);
    tick(range, 45);
    expect(state()).toBe('Resting');
    trainee.ammunition = 0;
    for (let i = 0; i < 240 && state() !== 'Fetching arrows'; i++) tick(range);
    expect(state()).toBe('Fetching arrows');
    for (let i = 0; i < 420 && trainee.ammunition === 0; i++) tick(range);
    expect(trainee.ammunition).toBe(QUIVER);
    expect(Math.hypot(trainee.x - RACK.x, trainee.d - RACK.d)).toBeLessThanOrEqual(RACK.radius);
    tick(range, 150);
    expect(trainee).toMatchObject(spec.spawn);
    expect(range.player.ammunition).toBe(QUIVER);
  });

  it('keeps player orders and ceasefire ahead of a trainee routine until explicitly resumed', () => {
    const spec = rangePeople('routine-override')[1]!.actor;
    const range = new ArcheryRange('routine-override', HARAPPA_RANGE, [spec]);
    const trainee = range.actors.find(actor => actor.id === spec.id)!;
    send(range, { type: 'select', actorId: trainee.id });
    send(range, { type: 'order', order: 'hold' });
    tick(range, 400);
    expect(trainee.shots).toBe(0);
    send(range, { type: 'resume-training' });
    for (let i = 0; i < 200 && !trainee.prepared; i++) tick(range);
    expect(trainee.prepared).toBe(true);
    send(range, { type: 'select', actorId: trainee.id });
    send(range, { type: 'ceasefire' });
    tick(range, 400);
    expect(trainee.shots).toBe(0);
    expect(trainee.prepared).toBe(false);
    expect(range.view().actors.find(actor => actor.id === spec.id)?.status).toBe('Ceasefire acknowledged');
  });

  it('only refills empty practice quivers at the rack', () => {
    const range = new ArcheryRange('rack');
    range.player.ammunition = 0;
    mithra(range).ammunition = 0;
    send(range, { type: 'replenish' });
    expect(range.view().arrows).toBe(0);
    Object.assign(range.player, RACK);
    send(range, { type: 'replenish' });
    expect(range.view().arrows).toBe(QUIVER);
    expect(mithraView(range).ammunition).toBe(QUIVER);
  });
});

it('centres the nocked arrow on the string and draws it to the pose hand', () => {
  for (const art of ['varuna', 'mithra', 'archery:other-trainee']) {
    for (const facing of ['up', 'down', 'left', 'right'] as const) {
      for (const crouching of [false, true]) {
        const anchor = weaponAnchors(art, { facing, crouching }, true);
        const aimed = weaponGeometry(anchor, 1, 0, drawProgress({ phase: 'aim', age: 0 }));
        const drawn = weaponGeometry(anchor, 1, 0, drawProgress({ phase: 'draw', age: 1 }));
        expect(aimed.string).not.toEqual(drawn.string);
        expect(drawn.string[0]).toBeCloseTo(anchor.hand[0]);
        expect(drawn.string[1]).toBeCloseTo(anchor.hand[1]);
        expect(Math.hypot(drawn.tip[0] - drawn.string[0], drawn.tip[1] - drawn.string[1])).toBeCloseTo(22);
      }
    }
  }
});

it('uses Lothal spawn, targets, and cover through the shared archery simulation', () => {
  const range = new ArcheryRange('lothal-smoke', LOTHAL_RANGE);
  expect(range.view().rangeId).toBe('lothal');
  expect(range.player).toMatchObject(LOTHAL_RANGE.spawns.varuna);
  expect(range.layout.targets[0]?.name).toBe('North reed target');
  expect(range.layout.solids[0]?.bounds).toEqual(LOTHAL_RANGE.cover);
  range.command({ type: 'target', target: 'north' });
  range.command({ type: 'prepare' });
  for (let i = 0; i < 100; ++i) range.step();
  expect(range.view().canRelease).toBe(true);
  range.command({ type: 'release' });
  range.step();
  expect(range.arrows).toHaveLength(1);
  expect(range.arrows[0]!.flight.end.d).toBeLessThan(range.player.d);
});
