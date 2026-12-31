// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { GoalsPanel } from '../src/ui/GoalsPanel';
import { Diary } from '../src/ui/Diary';
import { emptyProgress } from '../src/journey';

afterEach(cleanup);
const noop = () => {};
const current = { id: 'meru-soma', title: 'Fieldwork', line: 'Observe a habitat.', phase: 'Arrival',
  clues: ['discovery_meru_western_stalks'] };
const rows = Array.from({ length: 7 }, (_, i) => ({ id: String(i), line: 'Local lead ' + i }));

it('bounds nearby leads and retains the remaining rows in a closed disclosure', () => {
  render(<GoalsPanel open rows={rows} road={null} canEnd={false} onClose={noop} onEnding={noop} />);
  expect(screen.getByText('Local lead 2').closest('details')).toBeNull();
  expect(screen.getByText('Local lead 3').closest('details')?.open).toBe(false);
  fireEvent.click(screen.getByText(/More nearby clues/));
  expect(screen.getByText('Local lead 6').closest('details')?.open).toBe(true);
});

it('keeps pause and related history separate from activity actions', () => {
  const track = vi.fn(), onRelated = vi.fn();
  render(<GoalsPanel open rows={rows} road={null} canEnd={false} onClose={noop} onEnding={noop}
    journey={{ current, threads: [current], lock: undefined, paused: undefined }} track={track} onRelated={onRelated} />);
  expect(screen.getByText('Local lead 0').closest('details')?.open).toBe(false);
  fireEvent.click(screen.getByText('Related diary'));
  expect(onRelated).toHaveBeenCalledWith(current.id);
  expect(track).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Pause tracking'));
  expect(track).toHaveBeenCalledWith({ id: current.id, paused: true });
});

it('filters earned entries without removing unrelated notes from the archive', () => {
  const progress = emptyProgress();
  progress.rungs.discovery_meru_eastern_stalks = 0;
  const onContinue = vi.fn();
  const view = () => <Diary open progress={progress} onClose={noop} onAnswer={noop} onOpenKit={noop}
    guide={{ threads: [current], filter: current, onContinue, onAll: noop }} />;
  const { rerender } = render(view());
  expect(screen.getByText(/No diary entries recorded/)).toBeTruthy();
  progress.rungs.discovery_meru_western_stalks = 0;
  rerender(view());
  fireEvent.click(screen.getByText(/Continue this adventure/));
  expect(onContinue).toHaveBeenCalledWith(current);
  expect(Object.keys(progress.rungs)).toHaveLength(2);
});
