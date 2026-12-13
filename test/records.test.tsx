// @vitest-environment jsdom
//
// Two records, one door.
//
// The tab strip is small, and the interesting part is where it renders rather than what it
// draws: floating it over the panels was the first attempt and did not work, because both draw a
// full-screen veil at `z-index: 40` and anything positioned against the page sits underneath it.
// The second tab could not even be clicked. It goes into each panel's own `tabs` slot instead.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RecordTabs } from '../src/ui/Records';

afterEach(cleanup);

describe('the record tabs', () => {
  it('marks the one showing, and only that one', () => {
    render(<RecordTabs tab="collection" onTab={() => {}} journeyCount={2} metCount={9} peopleCount={0} />);
    const tabs = screen.getAllByRole('tab');
    // Diary, Goals, Met, People. Counted so an unreviewed surface fails loudly.
    expect(tabs).toHaveLength(4);
    expect(tabs.map(tab => tab.dataset.stone)).toEqual(['sandstone', 'sandstone', 'steatite', 'sandstone']);
    expect(tabs.filter((t) => t.getAttribute('aria-selected') === 'true')).toHaveLength(1);
    expect(screen.getByRole('tab', { name: /Met/ }).getAttribute('aria-selected')).toBe('true');
  });

  it('asks for the other one when pressed', () => {
    const onTab = vi.fn();
    render(<RecordTabs tab="journey" onTab={onTab} journeyCount={0} metCount={4} peopleCount={0} />);
    fireEvent.click(screen.getByRole('tab', { name: /Met/ }));
    expect(onTab).toHaveBeenCalledWith('collection');
  });

  it('still reports the tab you are already on, so a tab is not a toggle', () => {
    // `App` turns this into a `show` rather than a `toggle`, which is what keeps pressing the
    // current tab from closing the sheet underneath it.
    const onTab = vi.fn();
    render(<RecordTabs tab="journey" onTab={onTab} journeyCount={0} metCount={4} peopleCount={0} />);
    fireEvent.click(screen.getByRole('tab', { name: /Diary/ }));
    expect(onTab).toHaveBeenCalledWith('journey');
  });

  it('shows a count only when there is one', () => {
    // A badge reading "0" looks broken. An empty diary is a reason not to press it.
    const { container } = render(
      <RecordTabs tab="journey" onTab={() => {}} journeyCount={0} metCount={7} peopleCount={0} />
    );
    const counts = [...container.querySelectorAll('.records-count')].map((n) => n.textContent);
    expect(counts).toEqual(['7']);
  });
});

describe('the People tab', () => {
  it('asks for the people surface when pressed', () => {
    const onTab = vi.fn();
    render(<RecordTabs tab="journey" onTab={onTab} journeyCount={0} metCount={4} peopleCount={3} />);
    fireEvent.click(screen.getByRole('tab', { name: /People/ }));
    expect(onTab).toHaveBeenCalledWith('people');
  });

  it('counts the people met, and hides the badge at nobody', () => {
    const { container, unmount } = render(
      <RecordTabs tab="journey" onTab={() => {}} journeyCount={0} metCount={0} peopleCount={3} />
    );
    expect([...container.querySelectorAll('.records-count')].map((n) => n.textContent)).toEqual(['3']);
    unmount();

    const none = render(
      <RecordTabs tab="journey" onTab={() => {}} journeyCount={0} metCount={0} peopleCount={0} />
    );
    expect(none.container.querySelectorAll('.records-count')).toHaveLength(0);
  });
});
