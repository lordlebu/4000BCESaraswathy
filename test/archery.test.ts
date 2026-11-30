import { describe, expect, it } from 'vitest';
import { ArcheryRange, COVER, QUIVER, RACK, type RangeCommand } from '../src/world/archery';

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
    { type: 'order', order: 'ceasefire' }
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
    Object.assign(range.companion, { x: 224, d: 256 });
    expect(range.view().companionTarget).toBeNull();
    send(range, { type: 'target', target: 'east' });
    send(range, { type: 'select-mithra' });
    send(range, { type: 'order', order: 'ready' });
    tick(range, 73);
    expect(range.view().companionStatus).toBe('Blocked');
    expect(range.companion.ammunition).toBe(QUIVER);
    send(range, { type: 'order', order: 'practise' });
    send(range, { type: 'select-mithra' });
    send(range, { type: 'target', target: 'north' });
    expect(range.view().companionTarget).toBe('east');
    tick(range, 145);
    expect(range.companion.d).not.toBe(256);
    expect(range.companion.ammunition).toBeLessThan(QUIVER);
    send(range, { type: 'order', order: 'ceasefire' });
    const left = range.companion.ammunition;
    tick(range, 120);
    expect(range.companion.ammunition).toBe(left);
    expect(range.view().companionStatus).toBe('Ceasefire acknowledged');
    expect(range.view().companionTarget).toBeNull();
  });

  it('stops an airborne practice arrow harmlessly when a friendly walks into its path', () => {
    const range = new ArcheryRange('friendly-in-flight');
    draw(range);
    send(range, { type: 'release' });
    Object.assign(range.companion, { x: 323, d: 256 });
    tick(range, 12);
    expect(range.arrows).toHaveLength(0);
    expect(range.impacts[0]?.kind).toBe('friendly');
    expect(range.view().result).toBe('A practice arrow dropped harmlessly.');
    expect(range.companion.ammunition).toBe(QUIVER);
  });

  it('only refills empty practice quivers at the rack', () => {
    const range = new ArcheryRange('rack');
    range.player.ammunition = 0;
    range.companion.ammunition = 0;
    send(range, { type: 'replenish' });
    expect(range.view().arrows).toBe(0);
    Object.assign(range.player, RACK);
    send(range, { type: 'replenish' });
    expect(range.view().arrows).toBe(QUIVER);
    expect(range.view().companionArrows).toBe(QUIVER);
  });
});
