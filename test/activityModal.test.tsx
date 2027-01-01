// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ActivityModal, type ActivityModalProps } from '../src/ui/ActivityModal';

afterEach(cleanup);
function open(props: Partial<ActivityModalProps> = {}) {
  const onFinish = vi.fn(), onClose = vi.fn();
  render(<ActivityModal open variant="camp" pick={0} subject="Make camp for the night"
    onFinish={onFinish} onClose={onClose} {...props} />);
  return { onFinish, onClose };
}
describe('rest', () => {
  it('settles a rest, which promises nothing', () => {
    const { onFinish } = open({
      variant: 'camp',
      subject: 'Make camp for the night'
    });
    fireEvent.click(screen.getByRole('button', { name: /Stop for the night/ }));
    // A second press must not pay again.
    const again = screen.queryByRole('button', { name: /Stop for the night/ });
    if (again) fireEvent.click(again);

    expect(onFinish, 'a night with nothing in it settled more than once').toHaveBeenCalledTimes(1);
    // The card says how the night went. `attemptLine` has three sentences for a rest and nothing
    // could reach any of them.
    const prose = document.querySelector('.activity-prose')?.textContent ?? '';
    expect(prose.length, 'the card went blank when the night finished').toBeGreaterThan(10);
    // And it looks finished: no way left to do it again.
    expect(
      screen.queryByRole('button', { name: /Stop for the night/ }),
      'a settled night could still be slept again'
    ).toBeNull();
    // The way out says what pressing it does. "Put it in the satchel" puts no night anywhere.
    expect(screen.getByRole('button', { name: /Start the day/ })).toBeTruthy();
  });

  /**
   * A night is spent on the way out of the card whatever was pressed, so the escape hatch must not
   * offer to back out of one. Every other gesture keeps "Leave it", which does leave it.
   */
  it('does not offer to leave a night it is going to spend anyway', () => {
    open({ subject: 'Make camp for the night' });
    expect(screen.queryByRole('button', { name: /Leave it/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Sleep now/ })).toBeTruthy();
  });

  /** A night closes on the day's page, and only once it is over. `docs/a-place-to-stop.md`. */
  it('tells the day behind you once the night is over, and not before', () => {
    open({
      subject: 'Make camp for the night',
      dayPage: { lines: [{ kind: 'word', text: 'You learned the word kunda: a stepped tank.' }], tomorrow: 'Visit the dockyard.' }
    });
    expect(screen.queryByRole('region', { name: 'The day behind you' }), 'the page told the day before the night').toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Stop for the night/ }));
    const page = screen.getByRole('region', { name: 'The day behind you' });
    expect(page.textContent).toContain('You learned the word kunda');
    expect(page.textContent).toContain('Tomorrow');
    expect(page.textContent).toContain('Visit the dockyard.');
    expect(page.textContent).toContain('A good place to stop');
    // There is no house in this game: the page never sends anybody home.
    expect(page.textContent?.toLowerCase()).not.toContain('home');
  });

  it('says a quiet day plainly rather than inventing one', () => {
    open({ subject: 'Make camp for the night', dayPage: { lines: [], tomorrow: null } });
    fireEvent.click(screen.getByRole('button', { name: /Stop for the night/ }));
    const page = screen.getByRole('region', { name: 'The day behind you' });
    expect(page.textContent).toContain('A quiet day');
    expect(page.textContent).not.toContain('Tomorrow');
  });

  it('closes on Escape', () => {
    const { onClose } = open();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('commits and then closes on Enter', () => {
    const { onFinish, onClose } = open();
    fireEvent.keyDown(window, { code: 'Enter' });
    expect(onFinish).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { code: 'Enter' });
    expect(onClose).toHaveBeenCalled();
    expect(onFinish, 'a second Enter paid out again').toHaveBeenCalledTimes(1);
  });
});
