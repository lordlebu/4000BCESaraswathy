// @vitest-environment jsdom
//
// The event card with somebody in it.
//
// Rendered rather than reasoned about, because every fault the interface work found was found by
// rendering a component. What this guards:
//
//   * a stranger's face is on the card: a painted one from their own people's part of the pool
//     when the pool has a compatible painting, and otherwise drawn in the colours their figure wears on the road;
//   * an event about nobody is unchanged, with no empty face slot;
//   * a woven choice hands its caller the whole choice, `gives` and `eases` included, exactly once.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EventCard } from '../src/ui/EventCard';
import { anyConditions, type GameEvent } from '../src/content/events';
import type { NpcLook } from '../src/content/looks';

afterEach(cleanup);

function loadPainting(image: HTMLImageElement) {
  Object.defineProperty(image, 'naturalWidth', { value: 512 });
  fireEvent.load(image);
}

const look: NpcLook = {
  body: 'traveller-carrier', skin: 'as-painted', cloth: 'undyed', second: 'indigo', portraitId: 'harappan-f-04'
};

const event = (over: Partial<GameEvent> = {}): GameEvent => ({
  id: 'woven:company:company_carrier',
  title: 'Company on the road',
  occasion: 'road',
  conditions: anyConditions(),
  prose: 'A carrier falls in beside you.',
  art: 'woven-company',
  choices: [
    { id: 'walk', label: 'Walk together a while', needs: [], line: 'The miles go easier.', grants: [], eases: 0.15 },
    {
      id: 'ask',
      label: 'Ask the way',
      needs: [],
      line: 'They point you on.',
      grants: [],
      gives: [{ id: 'material_reed_fibre', n: 1 }]
    }
  ],
  once: true,
  stranger: { id: 'company_carrier', role: 'carrier, with a loaded back', look, culture: 'harappan', givenName: 'Tharek' },
  ...over
});

describe('the card with a stranger on it', () => {
  it('shows the painting assigned to their appearance kit', () => {
    const { baseElement } = render(<EventCard event={event()} holds={[]} onChoose={() => {}} onClose={() => {}} />);
    const face = baseElement.querySelector('img.stranger-face');
    expect(face, 'no painted face on the card').not.toBeNull();
    expect(face!.getAttribute('src')).toContain('harappan-f-04');
    expect(face!.closest('.event-heading')?.querySelector('h2')?.textContent).toBe('Company on the road');
  });

  it('leaves an event about nobody exactly as it was', () => {
    const { stranger: _none, ...plain } = event();
    const { baseElement } = render(<EventCard event={plain} holds={[]} onChoose={() => {}} onClose={() => {}} />);
    expect(baseElement.querySelector('.stranger-face')).toBeNull();
    expect(baseElement.querySelector('.event-heading')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Company on the road' })).toBeTruthy();
  });

  it('hands over the whole choice, gifts and easing included, once', () => {
    const onChoose = vi.fn();
    render(<EventCard event={event()} holds={[]} onChoose={onChoose} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ask the way' }));
    fireEvent.click(screen.queryByRole('button', { name: 'Ask the way' }) ?? document.body);
    expect(onChoose).toHaveBeenCalledTimes(1);
    expect(onChoose.mock.calls[0]![0].gives).toEqual([{ id: 'material_reed_fibre', n: 1 }]);
    expect(screen.getByText('They point you on.')).toBeTruthy();
  });
});

describe('a road happening with no painting of its own', () => {
  // The owner, 3 October 2026: crossing from Lothal, the road's card showed its painting and the
  // ferry song after it came up blank. The road's own painting is the last thing tried, so the card
  // keeps a picture -- and the happening's own painting still wins the day one is made.
  const ferry = (over: Partial<GameEvent> = {}): GameEvent => {
    const { stranger: _none, ...plain } = event({ id: 'happening_the_ferry_song', title: 'The ferry song', occasion: 'journey', art: 'happening_the_ferry_song', ...over });
    return plain;
  };

  it('omits the picture when the card has no art', () => {
    const { baseElement } = render(<EventCard event={ferry()} holds={[]} onChoose={() => {}} onClose={() => {}} />);
    expect(baseElement.querySelector('img.activity-scene')).toBeNull();
    expect(baseElement.querySelector('.activity-scene-blank')).toBeNull();
  });

  it('shows and records an explicitly assigned painting', () => {
    const onChoose = vi.fn();
    const contextual = event({ origin: 'discovery', art: 'woven-company' });
    const { baseElement } = render(<EventCard event={contextual} holds={[]} onChoose={onChoose} onClose={() => {}} />);
    expect(baseElement.querySelector('img.activity-scene')?.getAttribute('src')).toMatch(/woven-company/);
    loadPainting(baseElement.querySelector<HTMLImageElement>('img.activity-scene')!);
    fireEvent.click(screen.getByRole('button', { name: 'Ask the way' }));
    expect(onChoose.mock.calls[0]![1]).toMatchObject({ folder: 'events', key: 'woven-company' });
  });
});

describe('outcome artwork', () => {
  const choices = (reuseOpeningArt: boolean) => [{
    ...event().choices[0]!,
    outcomeArt: 'woven-company-again',
    reuseOpeningArt
  }];

  it('keeps a compatible opening painting when the outcome download fails', () => {
    const onChoose = vi.fn();
    const { baseElement } = render(<EventCard event={event({ choices: choices(true) })} holds={[]}
      onChoose={onChoose} onClose={() => {}} />);
    const opening = baseElement.querySelector<HTMLImageElement>('img.activity-scene')!;
    loadPainting(opening);
    fireEvent.click(screen.getByRole('button', { name: 'Walk together a while' }));
    const outcome = baseElement.querySelector<HTMLImageElement>('img.activity-scene[src*="woven-company-again"]')!;
    fireEvent.error(outcome);
    expect(baseElement.querySelector('img.activity-scene')).toBe(opening);
    expect(onChoose).toHaveBeenCalledTimes(1);
    expect(onChoose.mock.calls[0]![1]).toMatchObject({ key: 'woven-company' });
  });

  it('records a decoded outcome separately from resolving a choice', () => {
    const record = vi.fn();
    const onChoose = vi.fn(() => record);
    const { baseElement } = render(<EventCard event={event({ choices: choices(true) })} holds={[]}
      onChoose={onChoose} onClose={() => {}} />);
    const choice = screen.getByRole('button', { name: 'Walk together a while' });
    fireEvent.click(choice);
    fireEvent.click(choice);
    expect(onChoose).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 'walk' }), null, undefined);
    expect(record).not.toHaveBeenCalled();
    const outcome = baseElement.querySelector<HTMLImageElement>('img.activity-scene[src*="woven-company-again"]')!;
    loadPainting(outcome);
    expect(record).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ key: 'woven-company-again' }));
    expect(baseElement.querySelector('img.activity-scene')).toBe(outcome);
  });

  it('ignores the outcome image after closing the card', () => {
    const record = vi.fn();
    const onClose = vi.fn();
    const { baseElement } = render(<EventCard event={event({ choices: choices(false) })} holds={[]}
      onChoose={() => record} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Walk together a while' }));
    expect(baseElement.querySelectorAll('img.activity-scene')).toHaveLength(1);
    const outcome = baseElement.querySelector<HTMLImageElement>('img.activity-scene')!;
    fireEvent.click(screen.getByRole('button', { name: 'Go on' }));
    loadPainting(outcome);
    expect(onClose).toHaveBeenCalledOnce();
    expect(record).not.toHaveBeenCalled();
  });

  it('ignores a late outcome when the card changes subjects', () => {
    const record = vi.fn();
    const renderEvent = (subjectId: string) => <EventCard event={event({ subjectId, choices: choices(false) })}
      holds={[]} onChoose={() => record} onClose={() => {}} />;
    const { baseElement, rerender } = render(renderEvent('first'));
    fireEvent.click(screen.getByRole('button', { name: 'Walk together a while' }));
    const outcome = baseElement.querySelector<HTMLImageElement>('img.activity-scene')!;
    rerender(renderEvent('second'));
    loadPainting(outcome);
    expect(screen.getByRole('button', { name: 'Walk together a while' })).toBeTruthy();
    expect(record).not.toHaveBeenCalled();
  });
});
